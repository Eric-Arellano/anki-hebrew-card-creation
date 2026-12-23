// `pnpm candidates:update`: writes what the lookup answers for the entries other packages' tests
// use, from the fixture dictionary.
import { mkdir, writeFile } from 'node:fs/promises';
import { lookUpFixtureCandidates } from '../src/testing/fixture-candidates.ts';

const file = new URL('../../../tests/fixtures/dictionary/candidates.json', import.meta.url);

const candidates = await lookUpFixtureCandidates();
await mkdir(new URL('.', file), { recursive: true });
await writeFile(file, `${JSON.stringify(candidates, null, 2)}\n`);
console.log(`Wrote ${candidates.length} entries.`);
