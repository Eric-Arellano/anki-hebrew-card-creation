import { describe, expect, test, vi } from 'vitest';
import { CLAUDE_TARGET, claudeAccess } from './claude.ts';

vi.mock('$app/env/private', () => ({
  ANTHROPIC_API_KEY: 'sk-ant-real-key',
  SANDBOX_URL: 'http://127.0.0.1:53211',
  SANDBOX_CLAUDE: 'off',
}));

describe('claudeAccess', () => {
  describe('in the sandbox with Claude off, with a key set', () => {
    test('is off, and the pass-through has no key to send', () => {
      expect(claudeAccess()).toEqual({ kind: 'noKey' });
      expect(CLAUDE_TARGET.apiKey).toBeUndefined();
    });
  });
});
