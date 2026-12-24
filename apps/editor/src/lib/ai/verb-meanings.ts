// Claude's suggestions for a verb's meanings, each with the preposition it takes. Only the verb, the
// human's meanings and the picked entry's definitions go in the request.
//
// Claude answers about every definition, since which ones to learn is the learner's choice. It says
// which of the human's lines and which definitions each meaning comes from, so the editor can
// improve each line in place.
// *Rejected: a Hebrew phrase under each meaning, because it never reaches the card and is noise on
// the hundredth one.*
// *Rejected: asking only for the prepositions of the human's lines, because the meanings worth
// adding are the ones a learner wouldn't think to write, like “to look after” for שמר.*

import type {
  DefinitionAsked,
  SuggestedVerbMeaning,
  VerbMeaningSuggestions,
  VerbMeaningsRequest,
} from '@anki-hebrew/card/ai/requests.ts';
import {
  holdsEnglish,
  type Meaning,
  PREPOSITION_CHOICES,
} from '@anki-hebrew/card/meanings/line.ts';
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
      separately: z.array(z.object({ definition: z.number().int(), english: z.string() })),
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

// Trials set these rules. Without them Claude kept the two “to sit” definitions of ישב apart, combined
// “to eat” with “to devour”, and replaced a None the human chose where מ fits too.
const SYSTEM = [
  'You help someone learning Modern Hebrew write a flashcard for one verb. The card lists the ' +
    'verb’s English meanings, each with the preposition the verb takes in that meaning, and ' +
    'quizzes the learner on each preposition. You improve a list of meanings, and the learner ' +
    'then chooses which go on the card. This is the help they see when they choose a ' +
    `preposition:\n\n${HELP}`,
  `Prepositions:\n${PREPOSITION_RULES}`,
  'The dictionary’s definitions:\n' +
    '- Cover every definition, however rare, since the learner decides what to learn. Each ' +
    'one’s number goes in the `definitions` of at least one meaning. Skip only a definition ' +
    'marked as covered, which is there to tell you about the verb.\n' +
    '- List the meanings a beginner would meet in everyday speech first, most common first, then ' +
    'the uncommon ones.\n' +
    '- Start an uncommon meaning with a short label, such as “(formal)”, “(literary)”, ' +
    '“(slang)”, “(archaic)” or “(Biblical)”. Keep the dictionary’s label, or add one where it ' +
    'gives none. An everyday meaning has no label, so drop others, like “(transitive)” and ' +
    '“(computing)”.\n' +
    '- Make several meanings of a definition when its roles take different prepositions a ' +
    'beginner meets often, as “to talk” becomes “to talk with” עם and “to talk about” על. Where ' +
    'the verb takes a different preposition for the person than for the thing, like לספר, give ' +
    'each its own meaning.\n' +
    '- Where the learner chose a preposition for a definition, give one of its meanings that ' +
    'preposition, unless the verb never takes it in that meaning.\n' +
    '- Combine definitions into one meaning when learning one is learning the others: the same ' +
    'act with the same preposition, told apart only by the circumstances, like “to find by ' +
    'chance” and “to find by searching”, or by being in a position and getting into it, like ' +
    '“to be lying down” and “to lie down”. Definitions stay apart when they are done to ' +
    'different kinds of things, like “to run (a race)” and “to run (a program)”, or say more or ' +
    'less than each other, like “to break” and “to shatter”.\n' +
    '- A definition that says the same as one of the learner’s lines still gets a meaning of its ' +
    'own, with a null `from`, even in the same words.',
  'The learner’s lines, each ending in the preposition they chose, if any:\n' +
    '- Keep each of them, in order, before the dictionary’s, with its exact wording, and set ' +
    '`from` to its number.\n' +
    '- Keep a preposition they chose unless the verb never takes it in that meaning. Where ' +
    'another would fit too, keep theirs.\n' +
    '- Keep a None they chose when the meaning is often said with no object after it.\n' +
    '- When a beginner often meets the line’s meaning with another preposition too, add a ' +
    'meaning for that preposition, with the line’s number in `from` and English that names what ' +
    'follows, like “to go away from, leave (a place)” מ beside their “to go away, depart”. Never ' +
    'add one with the line’s own preposition.',
  'Add a meaning that neither the dictionary nor the learner has only when another preposition ' +
    'gives the verb a different sense that a beginner would meet in everyday speech, like “to ' +
    'look after” על beside “to keep” את. A preposition that only says with whom, where or how it ' +
    'happens doesn’t count, nor does a slang or formal sense. Set its `from` to null and its ' +
    '`definitions` to an empty list. Most verbs need none added.',
  'For each meaning:\n' +
    '- `from`: the number of the learner’s line it is about, or null.\n' +
    '- `definitions`: the numbers of the dictionary definitions it is drawn from, always an ' +
    'empty list when `from` has a number.\n' +
    '- `english`: for one of the learner’s lines, its exact wording. Otherwise, as the deck ' +
    'writes it: English starting “to” after any label, short, with commas between shades of one ' +
    'sense (“to walk, go”). Add a few words in parentheses only when they tell the meaning from ' +
    'the verb’s others (“to run (a program)”), and the English preposition when it tells roles ' +
    'apart (“to talk with”). No Hebrew.\n' +
    '- `separately`: an empty list, unless the meaning combines definitions. Then, for each ' +
    'definition, its number and the short English it would have as a meaning of its own, worded ' +
    'to tell it from the others.\n' +
    '- `note`: null, unless a preposition the learner chose is wrong here, or another preposition ' +
    'is as common in this meaning. Then say why in a few words of English, naming the Hebrew ' +
    'preposition. The learner’s choice stays on their card, so don’t say you changed it.',
].join('\n\n');

function definitionLine(definition: DefinitionAsked, index: number): string {
  const line = `${index + 1}. ${definition.english}`;
  if (definition.isCovered) return `${line} — covered`;
  if (definition.preposition === undefined) return line;
  return `${line} — the learner chose ${definition.preposition}`;
}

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
      : [`Dictionary definitions:\n${dictionaryDefinitions.map(definitionLine).join('\n')}`]),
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

function isEnglishLine(text: string): boolean {
  return isPlainLine(text) && !hasHebrewLetters(text);
}

function isSameMeaning(a: SuggestedVerbMeaning, b: SuggestedVerbMeaning): boolean {
  return (
    holdsEnglish(a, b.english) &&
    a.preposition === b.preposition &&
    a.fromRowIndex === b.fromRowIndex
  );
}

// Two meanings alike in both English and preposition would be one checkbox twice. The first keeps its
// place, and is drawn from the definitions of both. One of the human's rows stays apart, since a
// definition that says the same has a line of its own.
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

// A short wording for each definition a meaning combines, where Claude gave a usable one.
function separateWordings(
  separately: Answer['meanings'][number]['separately'],
  combined: readonly number[],
): NonNullable<SuggestedVerbMeaning['separately']> {
  if (combined.length < 2) return [];
  return separately.flatMap(({ definition, english }) => {
    const definitionIndex = combined.find((index) => index === definition - 1);
    return definitionIndex === undefined || !isEnglishLine(english)
      ? []
      : [{ definitionIndex, english: english.trim() }];
  });
}

/**
 * What of `answer` passes the guards, with Claude's 1-based numbers turned into indices among the
 * request's rows and definitions. A meaning whose English fails is dropped, and so is one only from
 * definitions that are covered. A note or a separate wording that fails is left off. A meaning
 * Claude gives both a row and a definition becomes one for each, since each has a line.
 */
export function toVerbMeaningSuggestions(
  answer: Answer,
  { meanings: rows, dictionaryDefinitions }: VerbMeaningsRequest,
): VerbMeaningSuggestions {
  const meanings = answer.meanings.flatMap(
    ({ from, definitions, english, separately, preposition, note }): SuggestedVerbMeaning[] => {
      if (!isEnglishLine(english)) return [];
      const fromRowIndex = indexOf(from, rows.length);
      const fromDefinitionIndices = [...new Set(definitions)].flatMap((number) => {
        const index = indexOf(number, dictionaryDefinitions.length);
        return index === undefined || dictionaryDefinitions[index]?.isCovered ? [] : [index];
      });
      const meaning = {
        english: english.trim(),
        preposition,
        ...(note !== null && isPlainLine(note) ? { note: note.trim() } : {}),
      };
      const onRow =
        fromRowIndex === undefined ? [] : [{ ...meaning, fromRowIndex, fromDefinitionIndices: [] }];
      const isFromNone = fromDefinitionIndices.length === 0;
      if (isFromNone && (onRow.length > 0 || definitions.length > 0)) return onRow;
      const alone = separateWordings(separately, fromDefinitionIndices);
      return [
        ...onRow,
        { ...meaning, fromDefinitionIndices, ...(alone.length > 0 && { separately: alone }) },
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
