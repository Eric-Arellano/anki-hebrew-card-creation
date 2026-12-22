import contract from '@anki-hebrew/tests/contract/claude-pass-through.json' with { type: 'json' };
import invalidApiKey from '@anki-hebrew/tests/fixtures/claude/invalid-api-key.json' with {
  type: 'json',
};
import spendCapReached from '@anki-hebrew/tests/fixtures/claude/spend-cap-reached.json' with {
  type: 'json',
};
import suggestSefer from '@anki-hebrew/tests/fixtures/claude/suggest-sefer.json' with {
  type: 'json',
};
import { describe, expect, test, vi } from 'vitest';
import { forwardToAnthropic } from './claude-pass-through.ts';

type ContractCase = {
  name: string;
  apiKey?: null;
  request?: { headers?: Record<string, string>; body?: Record<string, unknown> };
  anthropicReply?:
    | 'unreachable'
    | { status: number; headers: Record<string, string>; bodyFixture: string | null };
  expectedAnswer: { status: number; headers?: Record<string, string>; error?: string };
};

const REPLY_FIXTURES: Record<string, unknown> = {
  'invalid-api-key.json': invalidApiKey,
  'spend-cap-reached.json': spendCapReached,
  'suggest-sefer.json': suggestSefer,
};

const SHARED_CASES = contract.cases as ContractCase[];

function pageRequest(headers: Record<string, string>, body: string): Request {
  return new Request('http://127.0.0.1:5173/api/claude/v1/messages', {
    method: 'POST',
    headers,
    body,
  });
}

function stubAnthropicFetch(anthropicReply: ContractCase['anthropicReply']) {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => {
    if (anthropicReply === undefined || anthropicReply === 'unreachable')
      throw new TypeError('fetch failed');
    const { status, headers, bodyFixture } = anthropicReply;
    return new Response(bodyFixture === null ? null : JSON.stringify(REPLY_FIXTURES[bodyFixture]), {
      status,
      headers,
    });
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

describe('forwardToAnthropic', () => {
  describe('by the contract it shares with the add-on', () => {
    test.each(SHARED_CASES)(
      '$name',
      async ({ apiKey, request, anthropicReply, expectedAnswer }) => {
        const fetch = stubAnthropicFetch(anthropicReply);
        const body = { ...contract.request.body, ...request?.body };
        const response = await forwardToAnthropic(
          pageRequest({ ...contract.request.headers, ...request?.headers }, JSON.stringify(body)),
          { apiKey: apiKey === null ? undefined : contract.apiKey, baseURL: undefined },
        );

        expect(response.status).toBe(expectedAnswer.status);
        if (expectedAnswer.error !== undefined) {
          expect(await response.json()).toEqual({
            type: 'error',
            error: { type: expectedAnswer.error, message: expect.any(String) },
          });
        } else {
          expect(Object.fromEntries(response.headers)).toEqual(expectedAnswer.headers);
          const bodyFixture =
            typeof anthropicReply === 'object' ? anthropicReply.bodyFixture : null;
          expect(await response.text()).toBe(
            bodyFixture === null ? '' : JSON.stringify(REPLY_FIXTURES[bodyFixture]),
          );
        }

        if (anthropicReply === undefined) {
          expect(fetch).not.toHaveBeenCalled();
          return;
        }
        expect(fetch).toHaveBeenCalledOnce();
        const [url, init] = fetch.mock.calls[0] ?? [];
        expect(url).toBe(contract.expectedForwarded.url);
        expect(init?.method).toBe('POST');
        expect(init?.redirect).toBe('manual');
        expect(Object.fromEntries(new Headers(init?.headers))).toEqual(
          contract.expectedForwarded.headers,
        );
        expect(JSON.parse(String(init?.body))).toEqual(body);
      },
    );
  });

  describe('when the body is not JSON', () => {
    test('refuses, sending nothing', async () => {
      const fetch = stubAnthropicFetch(undefined);
      const response = await forwardToAnthropic(pageRequest(contract.request.headers, '{'), {
        apiKey: contract.apiKey,
        baseURL: undefined,
      });
      expect(response.status).toBe(400);
      expect(fetch).not.toHaveBeenCalled();
    });
  });

  describe('when the page gives up', () => {
    test('has Anthropic stop too', async () => {
      const fetch = stubAnthropicFetch('unreachable');
      const controller = new AbortController();
      const request = new Request(
        pageRequest(contract.request.headers, JSON.stringify(contract.request.body)),
        { signal: controller.signal },
      );
      await forwardToAnthropic(request, { apiKey: contract.apiKey, baseURL: undefined });
      controller.abort();
      expect(fetch.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
    });
  });
});
