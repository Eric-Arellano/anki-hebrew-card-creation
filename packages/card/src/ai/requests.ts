// What the editor's routes asking Claude for suggestions take and answer with, which the card's
// code builds and reads.

import type { FieldKey, PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import type { GovernedPreposition } from '@anki-hebrew/hebrew/preposition.ts';
import type { Example } from '../examples.ts';
import type { Meaning, PrepositionChoice } from '../meanings.ts';
import type { LabeledForm } from '../parts-of-speech/forms.ts';

// The fields the dictionary can't fill, which Claude suggests, are the examples and these hints.
export const SUGGESTED_HINTS = [
  'productionContext',
  'readingContext',
] as const satisfies readonly FieldKey[];

// `pointed` may be blank, and then no Reading context is suggested, since nothing tells the note's
// own entry from its homographs. Only a verb's meanings carry a preposition, and every one of them
// does.
export type SuggestRequest = {
  word: string;
  pointed: string;
  partOfSpeech: PartOfSpeech;
  meanings: Meaning[];
  forms: LabeledForm[];
};

// Examples a row each, and a hint as its textarea holds it. A field is missing where Claude had
// nothing for it, or what it wrote failed a guard.
export type Suggestions = { examples?: Example[] } & Partial<
  Record<(typeof SUGGESTED_HINTS)[number], string>
>;

export type VerbMeaningsRequest = {
  word: string;
  pointed: string;
  /** The human's rows so far, each with English, which an answer's `fromRowIndex` points into. */
  meanings: Meaning[];
  /**
   * The picked entry's definitions, as the editor lists them, which an answer's
   * `fromDefinitionIndices` point into. Empty when no entry is picked.
   */
  dictionaryDefinitions: string[];
  /** The prepositions the picked entry names for the whole verb, not for any one meaning. */
  dictionaryPrepositions: GovernedPreposition[];
};

export type SuggestedVerbMeaning = {
  english: string;
  preposition: PrepositionChoice;
  /** The index of the request's row this keeps or splits, or absent for one Claude added. */
  fromRowIndex?: number;
  /**
   * The indices of the request's `dictionaryDefinitions` this is drawn from, each once: those
   * Claude names, and any its row holds word for word.
   */
  fromDefinitionIndices: number[];
  /** Why Claude overrode the human's preposition, or which other one fits as well. */
  note?: string;
};

export type VerbMeaningSuggestions = { meanings: SuggestedVerbMeaning[] };
