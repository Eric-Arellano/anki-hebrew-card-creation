// Fills the editor's inputs from the dictionary entry the human picked, never the fields those
// inputs compose. An input the entry gives one value fills with it; one it gives several stays
// blank, with the values offered as choices; one it gives none stays blank.
//
// Editing a note, `prefillBlanks` fills only what the note leaves blank instead.
//
// Meanings gain a line for each of the entry's definitions, for the human to check. An entry's only
// definition starts checked while every row is blank, so what the human wrote is never added to.

import type { PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import type { DictionaryCandidate, DictionaryInfinitive } from '@anki-hebrew/dictionary/types.ts';
import { type Binyan, hasInfinitive } from '@anki-hebrew/hebrew/binyan.ts';
import type { Gender } from '@anki-hebrew/hebrew/gender.ts';
import { isSamePointedText, toDefectiveKey } from '@anki-hebrew/hebrew/normalize.ts';
import type { CardInputsDraft } from './inputs.ts';
import {
  isBlankMeaning,
  isOffered,
  type MeaningLine,
  withDefinitionsOffered,
  withLineChecked,
} from './meanings.ts';

// Each list holds two or more values, except where `prefillBlanks` offers the one value a note
// already holds differently.
export type PrefillChoices = {
  infinitives?: DictionaryInfinitive[];
  word?: string[];
  wordPointed?: string[];
  partOfSpeech?: PartOfSpeech[];
  gender?: Gender[];
  binyan?: Binyan[];
  past?: string[];
  unpointedPast?: string[];
  plural?: string[];
  feminine?: string[];
  masculinePlural?: string[];
  femininePlural?: string[];
  present?: string[];
  future?: string[];
  root?: string[];
};

export function prefillDraft(
  draft: CardInputsDraft,
  candidate: DictionaryCandidate,
): { draft: CardInputsDraft; choices: PrefillChoices } {
  const { draft: filled, choices } = prefillForms(draft, candidate);
  return { draft: { ...filled, meanings: prefillMeanings(draft.meanings, candidate) }, choices };
}

function prefillMeanings(
  meanings: readonly MeaningLine[],
  { definitions }: DictionaryCandidate,
): MeaningLine[] {
  const lines = withDefinitionsOffered(meanings, definitions);
  const [only, ...others] = lines.filter(isOffered);
  return only !== undefined && others.length === 0 && meanings.every(isBlankMeaning)
    ? withLineChecked(lines, only)
    : lines;
}

function prefillForms(
  draft: CardInputsDraft,
  candidate: DictionaryCandidate,
): { draft: CardInputsDraft; choices: PrefillChoices } {
  // The page title is the dictionary's own unpointed spelling, so `ערים` typed becomes `עיר`.
  const word = { word: candidate.title, wordPointed: candidate.pointed ?? '' };
  switch (candidate.partOfSpeech) {
    case 'noun': {
      const { gender, plurals, feminineSingulars, femininePlurals } = candidate.noun;
      return {
        draft: {
          ...draft,
          ...word,
          partOfSpeech: 'noun',
          root: onlyValue(candidate.roots),
          noun: {
            gender: gender?.gender,
            pluralOnly: gender?.pluralOnly ?? false,
            plural: onlyValue(plurals),
            feminine: onlyValue(feminineSingulars),
            femininePlural: onlyValue(femininePlurals),
          },
        },
        choices: {
          plural: choicesAmong(plurals),
          feminine: choicesAmong(feminineSingulars),
          femininePlural: choicesAmong(femininePlurals),
          root: choicesAmong(candidate.roots),
        },
      };
    }
    case 'verb': {
      // The deck's verbs go by their infinitive, while the dictionary's go by the past 3ms, which
      // the note quizzes beside it: the past can't predict the infinitive, `הָלַךְ` → `לָלֶכֶת`,
      // nor the infinitive the past. The infinitive is what “to speak” asks for and what follows
      // “I want”. A pu'al or huf'al has none, so it goes by its past, as a noun goes by its title.
      // *Rejected: the past 3ms as the word, because over a quarter share their spelling with
      // another entry, like `כתב` with the noun, where under 1% of infinitives do.*
      const { binyan, infinitives, presents, futures } = candidate.verb;
      const verbForms = {
        binyan,
        past: candidate.pointed ?? '',
        present: onlyValue(presents),
        future: onlyValue(futures),
      };
      const formChoices = {
        present: choicesAmong(presents),
        future: choicesAmong(futures),
        root: choicesAmong(candidate.roots),
      };
      if (!hasInfinitive(binyan)) {
        return {
          draft: {
            ...draft,
            ...word,
            partOfSpeech: 'verb',
            root: onlyValue(candidate.roots),
            verb: { ...verbForms, unpointedPast: '' },
          },
          choices: formChoices,
        };
      }
      const infinitive = infinitives.length === 1 ? infinitives[0] : undefined;
      return {
        draft: {
          ...draft,
          word: infinitive === undefined ? '' : unpointedInfinitive(infinitive, draft.word),
          wordPointed: infinitive?.pointed ?? '',
          partOfSpeech: 'verb',
          root: onlyValue(candidate.roots),
          // The title is the dictionary's own spelling of the past.
          verb: { ...verbForms, unpointedPast: candidate.title },
        },
        choices: { infinitives: choicesAmong(infinitives), ...formChoices },
      };
    }
    case 'adjective': {
      const { feminineSingulars, masculinePlurals, femininePlurals } = candidate.adjective;
      return {
        draft: {
          ...draft,
          ...word,
          partOfSpeech: 'adjective',
          root: onlyValue(candidate.roots),
          adjective: {
            feminine: onlyValue(feminineSingulars),
            masculinePlural: onlyValue(masculinePlurals),
            femininePlural: onlyValue(femininePlurals),
          },
        },
        choices: {
          feminine: choicesAmong(feminineSingulars),
          masculinePlural: choicesAmong(masculinePlurals),
          femininePlural: choicesAmong(femininePlurals),
          root: choicesAmong(candidate.roots),
        },
      };
    }
    case 'adverb':
    case 'preposition':
    case 'phrase':
    case 'other':
      return { draft: { ...draft, ...word, partOfSpeech: candidate.partOfSpeech }, choices: {} };
  }
}

/**
 * `prefillDraft` for a note being edited: an input the note already holds keeps its value, and
 * the entry's value, where it differs, becomes a choice beside it.
 */
export function prefillBlanks(
  draft: CardInputsDraft,
  candidate: DictionaryCandidate,
): { draft: CardInputsDraft; choices: PrefillChoices } {
  const { draft: filled, choices } = prefillDraft(draft, candidate);
  const offered: PrefillChoices = { ...choices };

  function keep<K extends OfferedKey>(
    key: K,
    held: OfferedValue<K> | undefined,
    fill: OfferedValue<K> | undefined,
  ): OfferedValue<K> | undefined {
    if (isBlank(held)) return fill;
    if (offered[key] === undefined && !isBlank(fill) && !isSamePointedText(held, fill)) {
      offered[key] = [fill] as PrefillChoices[K];
    }
    return held;
  }

  const byInfinitive = candidate.partOfSpeech === 'verb' && hasInfinitive(candidate.verb.binyan);
  const keepsGender = draft.noun.gender !== undefined;
  const next: CardInputsDraft = {
    ...filled,
    // A verb's word and pointed word are its infinitive, which is offered as a pair, unless it has
    // none.
    word:
      byInfinitive && !isBlank(draft.word)
        ? draft.word
        : (keep('word', draft.word, filled.word) ?? ''),
    wordPointed: byInfinitive
      ? keepInfinitive(draft.wordPointed, filled.wordPointed, candidate.verb.infinitives, offered)
      : (keep('wordPointed', draft.wordPointed, filled.wordPointed) ?? ''),
    partOfSpeech: keep('partOfSpeech', draft.partOfSpeech, filled.partOfSpeech),
    root: keep('root', draft.root, filled.root) ?? '',
    noun: {
      gender: keep('gender', draft.noun.gender, filled.noun.gender),
      pluralOnly: keepsGender ? draft.noun.pluralOnly : filled.noun.pluralOnly,
      plural: keep('plural', draft.noun.plural, filled.noun.plural) ?? '',
      feminine: keep('feminine', draft.noun.feminine, filled.noun.feminine) ?? '',
      femininePlural:
        keep('femininePlural', draft.noun.femininePlural, filled.noun.femininePlural) ?? '',
    },
    verb: {
      ...filled.verb,
      binyan: keep('binyan', draft.verb.binyan, filled.verb.binyan),
      past: keep('past', draft.verb.past, filled.verb.past) ?? '',
      unpointedPast:
        keep('unpointedPast', draft.verb.unpointedPast, filled.verb.unpointedPast) ?? '',
      present: keep('present', draft.verb.present, filled.verb.present) ?? '',
      future: keep('future', draft.verb.future, filled.verb.future) ?? '',
    },
    adjective: {
      feminine: keep('feminine', draft.adjective.feminine, filled.adjective.feminine) ?? '',
      masculinePlural:
        keep(
          'masculinePlural',
          draft.adjective.masculinePlural,
          filled.adjective.masculinePlural,
        ) ?? '',
      femininePlural:
        keep('femininePlural', draft.adjective.femininePlural, filled.adjective.femininePlural) ??
        '',
    },
  };
  return { draft: next, choices: offered };
}

type OfferedKey = Exclude<keyof PrefillChoices, 'infinitives'>;
type OfferedValue<K extends OfferedKey> = NonNullable<PrefillChoices[K]>[number];

function isBlank(value: string | undefined): value is undefined | '' {
  return value === undefined || value.trim() === '';
}

function keepInfinitive(
  held: string,
  fill: string,
  infinitives: readonly DictionaryInfinitive[],
  offered: PrefillChoices,
): string {
  if (isBlank(held)) return fill;
  if (
    offered.infinitives === undefined &&
    infinitives.length === 1 &&
    !infinitives.some((infinitive) => isSamePointedText(held, infinitive.pointed))
  ) {
    offered.infinitives = [...infinitives];
  }
  return held;
}

// Retyping keeps the entry while the word still spells it, ignoring ו and י, as when `אוירון` is
// written `אווירון`. Typing into a word the entry left blank, like an infinitive it gives only
// pointed, keeps it too.
export function stillSpellsEntry(word: string, filledWord: string): boolean {
  return filledWord === '' || toDefectiveKey(word) === toDefectiveKey(filledWord);
}

// The human's spelling stands in for one the dictionary lacks, so long as it is this infinitive.
function unpointedInfinitive({ pointed, unpointed }: DictionaryInfinitive, typed: string): string {
  if (unpointed !== undefined) return unpointed;
  return toDefectiveKey(typed) === toDefectiveKey(pointed) ? typed.trim() : '';
}

function onlyValue(values: readonly string[]): string {
  return values.length === 1 ? (values[0] ?? '') : '';
}

function choicesAmong<T>(values: readonly T[]): T[] | undefined {
  return values.length > 1 ? [...values] : undefined;
}
