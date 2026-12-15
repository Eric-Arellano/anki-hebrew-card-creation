import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildIndex } from '#lib/server/dictionary/build.ts';
import { type DictionaryPaths, dictionaryPaths } from '#lib/server/dictionary/paths.ts';

export const DICTIONARY_FIXTURE = fileURLToPath(
  new URL('../../../tests/fixtures/kaikki/hebrew.jsonl', import.meta.url),
);

/** An index built from the fixture dictionary, in a `directory` of its own laid out like `data/`. */
export async function buildFixtureIndex(): Promise<
  DictionaryPaths & { directory: string; remove: () => void }
> {
  const directory = mkdtempSync(join(tmpdir(), 'hebrew-index-'));
  const paths = dictionaryPaths(directory);
  copyFileSync(DICTIONARY_FIXTURE, paths.source);
  await buildIndex(paths);
  return { ...paths, directory, remove: () => rmSync(directory, { recursive: true }) };
}
