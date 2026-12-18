import { toComparisonKey } from './normalize.ts';

// A geresh or gershayim between letters is part of the word, as in ג׳ירפה and צה״ל; anywhere else
// it is a quotation mark, which the comparison key folds to the same characters.
const HEBREW_WORD = /[א-ת]+(?:[׳״][א-ת]+)*/g;

/** The Hebrew words of `text`, unpointed, in order. A maqaf separates words, as a space does. */
export function hebrewWords(text: string): string[] {
  return toComparisonKey(text).match(HEBREW_WORD) ?? [];
}
