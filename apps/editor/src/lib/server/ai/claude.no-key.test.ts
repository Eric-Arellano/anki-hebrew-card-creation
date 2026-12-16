import { AiError, askForStructured } from '@anki-hebrew/claude/client.ts';
import { describe, expect, test, vi } from 'vitest';
import { z } from 'zod';
import { claudeAccess, claudeMessages } from './claude.ts';
import { REQUEST_SETTINGS } from './settings.ts';

vi.mock('$app/env/private', () => ({ ANTHROPIC_API_KEY: undefined, SANDBOX_URL: undefined }));

describe('claudeAccess', () => {
  describe('without a key', () => {
    test('is off', () => {
      expect(claudeAccess()).toEqual({ kind: 'noKey' });
    });
  });
});

describe('claudeMessages', () => {
  describe('without a key', () => {
    test('refuses before reaching Anthropic', async () => {
      const request = { system: '', user: 'ספר', schema: z.object({}) };
      await expect(askForStructured(request, claudeMessages(), REQUEST_SETTINGS)).rejects.toThrow(
        new AiError('No Claude key is set.'),
      );
    });
  });
});
