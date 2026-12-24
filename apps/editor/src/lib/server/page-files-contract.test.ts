import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildFixtureIndex } from '@anki-hebrew/dictionary/testing/dictionary-index.ts';
import contract from '@anki-hebrew/tests/contract/page-files.json' with { type: 'json' };
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import {
  answerFromNodeServer,
  type ContractAnswer,
  type ContractRequest,
} from './testing/contract.ts';

type ContractCase = {
  name: string;
  request: ContractRequest;
  expectedAnswer: ContractAnswer;
};

let index: Awaited<ReturnType<typeof buildFixtureIndex>>;
let downloads: string;

beforeAll(async () => {
  index = await buildFixtureIndex();
  downloads = await mkdtemp(join(tmpdir(), 'downloads-'));
  await Promise.all(contract.downloads.map((name) => writeFile(join(downloads, name), '')));
});

afterAll(async () => {
  index.remove();
  await rm(downloads, { recursive: true });
});

describe('answerApi, by the contract for files it shares with the add-on', () => {
  test.each(contract.cases as ContractCase[])('$name', async ({ request, expectedAnswer }) => {
    const folders = { dictionaryDirectory: index.directory, forvoDirectory: downloads };
    expect(await answerFromNodeServer(request, folders)).toEqual(expectedAnswer);
  });
});
