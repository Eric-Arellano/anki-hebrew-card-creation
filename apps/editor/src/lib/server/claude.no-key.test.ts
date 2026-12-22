import { describe, expect, test, vi } from 'vitest';
import { claudeAccess } from './claude.ts';

vi.mock('$app/env/private', () => ({ ANTHROPIC_API_KEY: undefined, SANDBOX_URL: undefined }));

describe('claudeAccess', () => {
  describe('without a key', () => {
    test('is off', () => {
      expect(claudeAccess()).toEqual({ kind: 'noKey' });
    });
  });
});
