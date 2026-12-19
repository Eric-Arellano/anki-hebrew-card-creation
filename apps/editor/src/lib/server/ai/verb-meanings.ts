// Claude's suggestions for a verb's meanings, each with the preposition it takes. Only the verb, the
// human's meanings and the picked entry's definitions go in the request.
//
// Claude answers the whole list, and says which of the human's lines each meaning keeps or splits,
// so the editor can show what changed and let the human take only part of it. It says which of the
// dictionary's definitions each meaning is drawn from too, so the editor offers below Claude's
// meanings only the definitions it left out.
// *Rejected: a Hebrew phrase under each meaning, because it never reaches the card and is noise on
// the hundredth one.*
// *Rejected: asking only for the prepositions of the human's lines, because the meanings worth
// adding are the ones a learner wouldn't think to write, like “to look after” for שמר.*

import type {
  SuggestedVerbMeaning,
  VerbMeaningSuggestions,
  VerbMeaningsRequest,
} from '@anki-hebrew/card/ai/requests.ts';
import { holdsEnglish, type Meaning, PREPOSITION_CHOICES } from '@anki-hebrew/card/meanings.ts';
import {
  askForStructured,
  type ClaudeMessages,
  type StructuredRequest,
} from '@anki-hebrew/claude/client.ts';
import { hasHebrewLetters } from '@anki-hebrew/hebrew/letters.ts';
import { z } from 'zod';
import { VERB_MEANING_PREPOSITION_HELP } from '#lib/field-help.ts';
import { isPlainLine } from './plain-text.ts';
import { REQUEST_SETTINGS } from './settings.ts';

const answerSchema = z.object({
  meanings: z.array(
    z.object({
      from: z.number().int().nullable(),
      definitions: z.array(z.number().int()),
      english: z.string(),
      preposition: z.enum(PREPOSITION_CHOICES),
      note: z.string().nullable(),
    }),
  ),
});

type Answer = z.infer<typeof answerSchema>;

/** A verb's meanings as every prompt shows them: numbered, each with its unpointed preposition. */
export function verbMeaningLines(meanings: readonly Meaning[]): string {
  return meanings
    .map(
      ({ english, preposition }, index) =>
        `${index + 1}. ${english} [${preposition ?? 'not chosen'}]`,
    )
    .join('\n');
}

const HELP = [
  VERB_MEANING_PREPOSITION_HELP.lead,
  ...VERB_MEANING_PREPOSITION_HELP.cases.map((line) => `- ${line}`),
].join('\n');

// What counts as a meaning's preposition. The review check quotes it too, so it holds the examples
// to the rules they were written by. Trials broke these without it: את for חשב, את for the language
// after מדבר, and ב for where you work.
export const PREPOSITION_RULES =
  '- A meaning’s preposition is the one that comes right after the verb in that meaning, before ' +
  'its object, as a native speaker in today’s Israel says it. A place you go to counts as an ' +
  'object: ללכת takes ל, from הלכתי לים. A place where it happens doesn’t, so “to work” in ' +
  'עובד בבנק takes none, unless the verb needs it, as גר needs ב.\n' +
  '- For a direct object it is את, even though את drops before an indefinite one: “to see” ' +
  'takes את, from ראיתי את הסרט, even though ראיתי סרט has none. A meaning takes את only where a ' +
  'native speaker would say it before a definite object, so the language after מדבר never does.\n' +
  '- An infinitive or a ש clause after the verb isn’t an object: “to want” takes את, from ' +
  'רוצה את הספר, even though רוצה לאכול has none.\n' +
  '- A meaning takes none only when it is said with no object after the verb, like “to sleep”, ' +
  'or “to go away, depart” in הוא כבר הלך. A meaning with a direct object never takes none, even ' +
  'when the object is left out: “to eat” takes את, though אני אוכל has no object.';

// Each rule here is one Claude broke in trials without it: the dictionary's every sense of עבד, and
// a None the human chose replaced where מ fits too.
const SYSTEM = [
  'You help someone learning Modern Hebrew write a flashcard for one verb. The card lists the ' +
    'verb’s English meanings, each with the preposition the verb takes in that meaning, and ' +
    'quizzes the learner on each preposition. This is the help they see when they choose one:\n\n' +
    HELP,
  `Prepositions:\n${PREPOSITION_RULES}`,
  'The learner’s lines, each ending in the preposition they chose, if any:\n' +
    '- Keep each of them, in order, with its wording, and set `from` to its number.\n' +
    '- Keep a preposition they chose unless the verb never takes it in that meaning. Where ' +
    'another would fit too, keep theirs.\n' +
    '- Keep a None they chose when the meaning is often said with no object after it. If a ' +
    'preposition also often follows it, don’t replace their None: add that as a meaning of its ' +
    'own, with English that names what follows, like “to go away from, leave (a place)” מ beside ' +
    'their “to go away, depart”.\n' +
    '- Split a line in place when its roles take different prepositions a beginner meets often, ' +
    'as “to talk” becomes “to talk with” עם and “to talk about” על. Give each part the line’s ' +
    'number in `from`.\n' +
    '- After them, add a meaning only when a different preposition gives it, and a beginner ' +
    'would meet it in everyday speech, like “to look after” על beside “to keep” את. Set `from` ' +
    'to null. Most verbs need none added, and never add more than two.\n' +
    '- With no lines yet, write the meanings a beginner would meet in everyday speech, from the ' +
    'dictionary’s definitions, most common first, and set `from` to null. Leave out a sense that ' +
    'is formal, literary, slang, religious, archaic or rare, even when the dictionary doesn’t ' +
    'mark it. Where the verb takes a different preposition for the person than for the thing, ' +
    'like לספר, give each its own line.\n' +
    '- Keep the card short: shades of one sense with the same preposition share a line, and most ' +
    'verbs need one to three lines.',
  'For each meaning:\n' +
    '- `definitions`: the numbers of the dictionary definitions this meaning is drawn from, or ' +
    'an empty list when it comes from none of them.\n' +
    '- `english`: as the deck writes it: English starting “to”, short, with commas between ' +
    'shades of one sense (“to walk, go”), and the English preposition when it tells roles apart ' +
    '(“to talk with”). No Hebrew.\n' +
    '- `note`: null, unless you changed a preposition the learner chose, or another preposition ' +
    'is as common in this meaning. Then say so in a few words of English, naming the Hebrew ' +
    'preposition.',
].join('\n\n');

export function verbMeaningsPrompt({
  word,
  pointed,
  meanings,
  dictionaryDefinitions,
  dictionaryPrepositions,
}: VerbMeaningsRequest): StructuredRequest<Answer> {
  const user = [
    `Verb: ${word}`,
    ...(pointed.trim() === '' ? [] : [`With niqqud: ${pointed}`]),
    ...(dictionaryDefinitions.length === 0
      ? []
      : [
          'Dictionary definitions:\n' +
            dictionaryDefinitions.map((gloss, index) => `${index + 1}. ${gloss}`).join('\n'),
        ]),
    ...(dictionaryPrepositions.length === 0
      ? []
      : [
          'Prepositions the dictionary names for the verb, though not for which meaning: ' +
            dictionaryPrepositions.join(', '),
        ]),
    meanings.length === 0
      ? 'The learner has written no lines yet.'
      : `The learner’s lines:\n${verbMeaningLines(meanings)}`,
  ].join('\n');
  return { system: SYSTEM, user, schema: answerSchema };
}

// Claude's 1-based number as an index among `count` items, or `undefined` where it names none.
function indexOf(number: number | null, count: number): number | undefined {
  return number !== null && number >= 1 && number <= count ? number - 1 : undefined;
}

function isSameMeaning(a: SuggestedVerbMeaning, b: SuggestedVerbMeaning): boolean {
  return holdsEnglish(a, b.english) && a.preposition === b.preposition;
}

// The editor checks a meaning while some row holds its English and preposition, so two meanings
// alike in both would be one checkbox twice. The first keeps its place, and is drawn from the
// definitions of both.
function withoutRepeats(meanings: readonly SuggestedVerbMeaning[]): SuggestedVerbMeaning[] {
  return meanings.flatMap((meaning, index) => {
    if (meanings.slice(0, index).some((earlier) => isSameMeaning(earlier, meaning))) return [];
    const alike = meanings.slice(index).filter((later) => isSameMeaning(later, meaning));
    return [
      {
        ...meaning,
        fromDefinitionIndices: [
          ...new Set(alike.flatMap(({ fromDefinitionIndices }) => fromDefinitionIndices)),
        ],
      },
    ];
  });
}

/**
 * What of `answer` passes the guards, with Claude's 1-based numbers turned into indices among the
 * request's rows and definitions. A meaning whose English fails is dropped; a note that fails is
 * left off.
 */
export function toVerbMeaningSuggestions(
  answer: Answer,
  { meanings: rows, dictionaryDefinitions }: VerbMeaningsRequest,
): VerbMeaningSuggestions {
  const meanings = answer.meanings.flatMap(
    ({ from, definitions, english, preposition, note }): SuggestedVerbMeaning[] => {
      if (!isPlainLine(english) || hasHebrewLetters(english)) return [];
      // A number that names none of the rows is a meaning Claude added.
      const fromRowIndex = indexOf(from, rows.length);
      const row = fromRowIndex === undefined ? undefined : rows[fromRowIndex];
      const named = definitions.flatMap((number) => {
        const index = indexOf(number, dictionaryDefinitions.length);
        return index === undefined ? [] : [index];
      });
      // A row that holds a definition word for word, as checking it fills one, brings that
      // definition into each meaning drawn from the row, whether or not Claude names it. Otherwise
      // the definition would be listed again below Claude's meanings, checked while the row holds it.
      const heldByRow = dictionaryDefinitions.flatMap((definition, index) =>
        row !== undefined && holdsEnglish(row, definition) ? [index] : [],
      );
      return [
        {
          english: english.trim(),
          preposition,
          ...(fromRowIndex === undefined ? {} : { fromRowIndex }),
          fromDefinitionIndices: [...new Set([...named, ...heldByRow])],
          ...(note !== null && isPlainLine(note) ? { note: note.trim() } : {}),
        },
      ];
    },
  );
  return { meanings: withoutRepeats(meanings) };
}

export async function suggestVerbMeanings(
  request: VerbMeaningsRequest,
  messages: ClaudeMessages,
): Promise<VerbMeaningSuggestions> {
  const answer = await askForStructured(verbMeaningsPrompt(request), messages, REQUEST_SETTINGS);
  return toVerbMeaningSuggestions(answer, request);
}
