import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

export type DictionaryPaths = { source: string; index: string };

/** Where the dictionary and its index sit in `directory`. */
export function dictionaryPaths(directory: string): DictionaryPaths {
  return {
    source: join(directory, 'kaikki.org-dictionary-Hebrew.jsonl'),
    index: join(directory, 'hebrew.sqlite'),
  };
}

// `data/` at the repo's root, relative to a package's directory two levels down, where pnpm runs its
// scripts: this package's `build-index` and the editor's server alike. The human downloads the
// source; the index is built from it by `pnpm build-index`. The server reads `DICTIONARY_DIR`
// instead, which defaults to the same folder.
export const DICTIONARY_DIRECTORY = '../../data';
export const DICTIONARY_PATHS = dictionaryPaths(DICTIONARY_DIRECTORY);

/** What tells one download of the source from the next, or `undefined` while there is none. */
export function sourceStamp(source: string): string | undefined {
  if (!existsSync(source)) return undefined;
  const { size, mtimeMs } = statSync(source);
  return `${size} ${mtimeMs}`;
}
