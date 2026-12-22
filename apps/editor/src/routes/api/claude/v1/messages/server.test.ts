import contract from '@anki-hebrew/tests/contract/claude-pass-through.json' with { type: 'json' };
import suggestSefer from '@anki-hebrew/tests/fixtures/claude/suggest-sefer.json' with {
  type: 'json',
};
import { describe, expect, test, vi } from 'vitest';
import { POST } from './+server.ts';

const REAL_KEY = 'sk-ant-real-key';

vi.mock('$app/env/private', () => ({
  ANTHROPIC_API_KEY: 'sk-ant-real-key',
  SANDBOX_URL: 'http://127.0.0.1:53211',
  SANDBOX_CLAUDE: 'on',
}));

describe('POST', () => {
  describe('in the sandbox, with a key set', () => {
    test('asks the sandbox, and no request carries the key', async () => {
      const fetch = vi.fn<typeof globalThis.fetch>(async () => Response.json(suggestSefer));
      vi.stubGlobal('fetch', fetch);
      const request = new Request('http://127.0.0.1:5173/api/claude/v1/messages', {
        method: 'POST',
        headers: contract.request.headers,
        body: JSON.stringify(contract.request.body),
      });

      const response = await POST({ request } as Parameters<typeof POST>[0]);

      expect(await response.json()).toEqual(suggestSefer);
      expect(fetch).toHaveBeenCalledOnce();
      const [url, init] = fetch.mock.calls[0] ?? [];
      expect(url).toBe('http://127.0.0.1:53211/v1/messages');
      expect(JSON.stringify([[...new Headers(init?.headers)], init?.body])).not.toContain(REAL_KEY);
    });
  });
});
