import { askForStructured } from '@anki-hebrew/claude/client.ts';
import suggestSefer from '@anki-hebrew/tests/fixtures/claude/suggest-sefer.json' with {
  type: 'json',
};
import { afterEach, describe, expect, test, vi } from 'vitest';
import { z } from 'zod';
import { claudeAccess, claudeMessages } from './claude.ts';
import { REQUEST_SETTINGS } from './settings.ts';

const REAL_KEY = 'sk-ant-real-key';

vi.mock('$app/env/private', () => ({
  ANTHROPIC_API_KEY: 'sk-ant-real-key',
  SANDBOX_URL: 'http://127.0.0.1:53211',
  SANDBOX_CLAUDE: 'on',
}));

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('claudeAccess', () => {
  describe('in the sandbox, with a key set', () => {
    test('is ready', () => {
      expect(claudeAccess()).toEqual({ kind: 'ready' });
    });
  });
});

describe('claudeMessages', () => {
  describe('in the sandbox, with a key set', () => {
    test('asks the sandbox, and no request carries the key', async () => {
      // The SDK reads the environment too, so the key is there as well.
      vi.stubEnv('ANTHROPIC_API_KEY', REAL_KEY);
      const fetch = vi.fn(async () => Response.json(suggestSefer));
      vi.stubGlobal('fetch', fetch);
      const request = { system: '', user: 'ספר', schema: z.object({}) };

      await askForStructured(request, claudeMessages(), REQUEST_SETTINGS);

      expect(fetch).toHaveBeenCalledOnce();
      const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
      expect(new URL(url).origin).toBe('http://127.0.0.1:53211');
      expect(JSON.stringify([url, [...new Headers(init.headers)], init.body])).not.toContain(
        REAL_KEY,
      );
    });
  });
});
