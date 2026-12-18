import type { DatabaseSync } from 'node:sqlite';
import { lookUp } from '@anki-hebrew/dictionary/lookup.ts';
import { toLookupKey } from '@anki-hebrew/hebrew/normalize.ts';
import type { LemmaLookup } from '../coverage.ts';

/** The dictionary's lemmas for a word, through the open index `db`, each word looked up once. */
export function lemmaLookup(db: DatabaseSync): LemmaLookup {
  const lemmasByWord = new Map<string, readonly string[]>();
  return (word) => {
    const cached = lemmasByWord.get(word);
    if (cached !== undefined) return cached;
    // A possible match only ignores ו and י, which would let a typo count as a known word.
    const { match, candidates } = lookUp(db, word, false);
    const lemmas =
      match === 'exact' ? [...new Set(candidates.map(({ title }) => toLookupKey(title)))] : [];
    lemmasByWord.set(word, lemmas);
    return lemmas;
  };
}
