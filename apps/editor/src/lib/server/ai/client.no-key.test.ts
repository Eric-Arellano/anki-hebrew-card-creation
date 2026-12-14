import { describe, expect, test, vi } from 'vitest';
import { z } from 'zod';
import { AiError, askForStructured, claudeAccess } from './client.ts';

vi.mock('$app/env/private', () => ({ ANTHROPIC_API_KEY: undefined, SANDBOX_URL: undefined }));

describe('claudeAccess', () => {
  test('is off without a key', () => {
    expect(claudeAccess()).toEqual({ kind: 'noKey' });
  });
});

describe('askForStructured', () => {
  describe('without a key', () => {
    test('refuses before reaching Anthropic', async () => {
      const request = { system: '', user: 'ספר', schema: z.object({}) };
      await expect(askForStructured(request)).rejects.toThrow(new AiError('No Claude key is set.'));
    });
  });
});
