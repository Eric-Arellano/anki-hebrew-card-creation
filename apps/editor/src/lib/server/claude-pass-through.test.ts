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
import { passThrough } from './claude-pass-through.ts';

type Case = {
  name: string;
  apiKey?: null;
  request?: { headers?: Record<string, string>; body?: Record<string, unknown> };
  anthropic?:
    | 'unreachable'
    | { status: number; headers: Record<string, string>; reply: string | null };
  answer: { status: number; headers?: Record<string, string>; error?: string };
};

const REPLIES: Record<string, unknown> = {
  'invalid-api-key.json': invalidApiKey,
  'spend-cap-reached.json': spendCapReached,
  'suggest-sefer.json': suggestSefer,
};

const SHARED_CASES = contract.cases as Case[];

function pageRequest(headers: Record<string, string>, body: string): Request {
  return new Request('http://127.0.0.1:5173/api/claude/v1/messages', {
    method: 'POST',
    headers,
    body,
  });
}

function anthropicAnswering(anthropic: Case['anthropic']) {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => {
    if (anthropic === undefined || anthropic === 'unreachable') throw new TypeError('fetch failed');
    const { status, headers, reply } = anthropic;
    return new Response(reply === null ? null : JSON.stringify(REPLIES[reply]), {
      status,
      headers,
    });
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

describe('passThrough', () => {
  describe('by the contract it shares with the add-on', () => {
    test.each(SHARED_CASES)('$name', async ({ apiKey, request, anthropic, answer }) => {
      const fetch = anthropicAnswering(anthropic);
      const body = { ...contract.request.body, ...request?.body };
      const response = await passThrough(
        pageRequest({ ...contract.request.headers, ...request?.headers }, JSON.stringify(body)),
        { apiKey: apiKey === null ? undefined : contract.apiKey, baseURL: undefined },
      );

      expect(response.status).toBe(answer.status);
      if (answer.error !== undefined) {
        expect(await response.json()).toEqual({
          type: 'error',
          error: { type: answer.error, message: expect.any(String) },
        });
      } else {
        expect(Object.fromEntries(response.headers)).toEqual(answer.headers);
        const reply = typeof anthropic === 'object' ? anthropic.reply : null;
        expect(await response.text()).toBe(reply === null ? '' : JSON.stringify(REPLIES[reply]));
      }

      if (anthropic === undefined) {
        expect(fetch).not.toHaveBeenCalled();
        return;
      }
      expect(fetch).toHaveBeenCalledOnce();
      const [url, init] = fetch.mock.calls[0] ?? [];
      expect(url).toBe(contract.forwarded.url);
      expect(init?.method).toBe('POST');
      expect(init?.redirect).toBe('manual');
      expect(Object.fromEntries(new Headers(init?.headers))).toEqual(contract.forwarded.headers);
      expect(JSON.parse(String(init?.body))).toEqual(body);
    });
  });

  describe('when the body is not JSON', () => {
    test('refuses, sending nothing', async () => {
      const fetch = anthropicAnswering(undefined);
      const response = await passThrough(pageRequest(contract.request.headers, '{'), {
        apiKey: contract.apiKey,
        baseURL: undefined,
      });
      expect(response.status).toBe(400);
      expect(fetch).not.toHaveBeenCalled();
    });
  });

  describe('when the page gives up', () => {
    test('has Anthropic stop too', async () => {
      const fetch = anthropicAnswering('unreachable');
      const controller = new AbortController();
      const request = new Request(
        pageRequest(contract.request.headers, JSON.stringify(contract.request.body)),
        { signal: controller.signal },
      );
      await passThrough(request, { apiKey: contract.apiKey, baseURL: undefined });
      controller.abort();
      expect(fetch.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
    });
  });
});
