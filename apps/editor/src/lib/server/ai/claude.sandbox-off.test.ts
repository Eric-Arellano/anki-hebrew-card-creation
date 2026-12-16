import { askForStructured } from '@anki-hebrew/claude/client.ts';
import { describe, expect, test, vi } from 'vitest';
import { z } from 'zod';
import { claudeAccess, claudeMessages } from './claude.ts';
import { REQUEST_SETTINGS } from './settings.ts';

vi.mock('$app/env/private', () => ({
  ANTHROPIC_API_KEY: 'sk-ant-real-key',
  SANDBOX_URL: 'http://127.0.0.1:53211',
  SANDBOX_CLAUDE: 'off',
}));

describe('claudeAccess', () => {
  describe('in the sandbox with Claude off, with a key set', () => {
    test('has no key', () => {
      expect(claudeAccess()).toEqual({ kind: 'noKey' });
    });
  });
});

describe('claudeMessages', () => {
  describe('in the sandbox with Claude off, with a key set', () => {
    test('fails without sending anything', async () => {
      const fetch = vi.fn();
      vi.stubGlobal('fetch', fetch);
      const request = { system: '', user: 'ספר', schema: z.object({}) };

      await expect(askForStructured(request, claudeMessages(), REQUEST_SETTINGS)).rejects.toThrow(
        'No Claude key is set.',
      );
      expect(fetch).not.toHaveBeenCalled();
    });
  });
});
