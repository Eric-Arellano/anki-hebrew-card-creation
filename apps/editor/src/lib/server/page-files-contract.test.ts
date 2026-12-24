import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildFixtureIndex } from '@anki-hebrew/dictionary/testing/dictionary-index.ts';
import contract from '@anki-hebrew/tests/contract/page-files.json' with { type: 'json' };
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { answerApi } from './api.ts';

type ContractCase = {
  name: string;
  request: { method: string; path: string; body?: unknown };
  expectedAnswer: { status: number; body: unknown };
};

const HOST = '127.0.0.1:3000';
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
    const response = await answerApi(
      {
        ankiUrl: 'http://127.0.0.1:8765',
        claude: { apiKey: undefined, baseURL: undefined },
        dictionaryDirectory: index.directory,
        forvoDirectory: downloads,
      },
      new Request(`http://${HOST}${request.path}`, {
        method: request.method,
        headers: { host: HOST, origin: `http://${HOST}`, 'content-type': 'application/json' },
        body: request.body === undefined ? undefined : JSON.stringify(request.body),
      }),
    );

    // SvelteKit's `error()` repeats the status in the body, which the page never reads.
    const { status: _, ...body } = await response.json();
    expect({ status: response.status, body }).toEqual(expectedAnswer);
  });
});
