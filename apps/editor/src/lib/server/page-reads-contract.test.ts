import contract from '@anki-hebrew/tests/contract/page-reads.json' with { type: 'json' };
import { describe, expect, test, vi } from 'vitest';
import { answerApi } from './api.ts';
import type { Settings } from './settings.ts';

type ContractCase = {
  name: string;
  request: { method: string; path: string; body?: Record<string, unknown> };
  expectedAnswer: { status: number; body: unknown };
};

const HOST = '127.0.0.1:3000';
const SETTINGS: Settings = {
  ankiUrl: 'http://127.0.0.1:8765',
  claude: { apiKey: undefined, baseURL: undefined },
  dictionaryDirectory: '/nonexistent',
  forvoDirectory: '/nonexistent',
};

describe('answerApi, by the contract for reads it shares with the add-on', () => {
  test.each(contract.cases as ContractCase[])('$name', async ({ request, expectedAnswer }) => {
    const reachesAnki = request.path === '/api/anki/read' && expectedAnswer.status === 200;
    const fetch = vi.fn<typeof globalThis.fetch>(async () => Response.json(expectedAnswer.body));
    vi.stubGlobal('fetch', fetch);

    const response = await answerApi(
      SETTINGS,
      new Request(`http://${HOST}${request.path}`, {
        method: request.method,
        headers: { host: HOST, origin: `http://${HOST}`, 'content-type': 'application/json' },
        body: request.body && JSON.stringify(request.body),
      }),
    );

    // SvelteKit's `error()` repeats the status in the body, which the page never reads.
    const { status: _, ...body } = await response.json();
    expect({ status: response.status, body }).toEqual(expectedAnswer);
    expect(fetch.mock.calls.map(([, init]) => JSON.parse(String(init?.body)))).toEqual(
      reachesAnki ? [{ ...request.body, version: 6 }] : [],
    );
  });
});
