import contract from '@anki-hebrew/tests/contract/page-reads.json' with { type: 'json' };
import { describe, expect, test, vi } from 'vitest';
import { answerFromNodeServer, type ContractAnswer } from './testing/contract.ts';

type ContractCase = {
  name: string;
  request: { method: string; path: string; body?: Record<string, unknown> };
  expectedAnswer: ContractAnswer;
};

describe('answerApi, by the contract for reads it shares with the add-on', () => {
  test.each(contract.cases as ContractCase[])('$name', async ({ request, expectedAnswer }) => {
    const reachesAnki = request.path === '/api/anki/read' && expectedAnswer.status === 200;
    const fetch = vi.fn<typeof globalThis.fetch>(async () => Response.json(expectedAnswer.body));
    vi.stubGlobal('fetch', fetch);

    expect(await answerFromNodeServer(request)).toEqual(expectedAnswer);
    expect(fetch.mock.calls.map(([, init]) => JSON.parse(String(init?.body)))).toEqual(
      reachesAnki ? [{ ...request.body, version: 6 }] : [],
    );
  });
});
