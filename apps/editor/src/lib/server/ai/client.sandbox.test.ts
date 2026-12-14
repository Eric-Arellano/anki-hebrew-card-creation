import { describe, expect, test, vi } from 'vitest';
import { z } from 'zod';
import { AiError, askForStructured, claudeAccess } from './client.ts';

vi.mock('$app/env/private', () => ({
  ANTHROPIC_API_KEY: 'sk-ant-real-key',
  SANDBOX_URL: 'http://127.0.0.1:53211',
}));

describe('claudeAccess', () => {
  describe('in the sandbox, with a key set', () => {
    test('is off', () => {
      expect(claudeAccess()).toEqual({ kind: 'noKey' });
    });
  });
});

describe('askForStructured', () => {
  describe('in the sandbox, with a key set', () => {
    test('refuses before reaching Anthropic', async () => {
      const request = { system: '', user: 'ספר', schema: z.object({}) };
      await expect(askForStructured(request)).rejects.toThrow(new AiError('No Claude key is set.'));
    });
  });
});
