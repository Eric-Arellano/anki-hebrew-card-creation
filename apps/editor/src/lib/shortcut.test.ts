import { describe, expect, test } from 'vitest';
import { shortcutKeys } from './shortcut.ts';

const USER_AGENTS = {
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15',
  ipad: 'Mozilla/5.0 (iPad; CPU OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
  windows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36',
  linux:
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36',
};

describe('shortcutKeys', () => {
  describe.each(['mac', 'ipad'] as const)('on a %s', (device) => {
    test('writes ⌘', () => {
      expect(shortcutKeys('Enter', USER_AGENTS[device])).toBe('⌘↵');
      expect(shortcutKeys('V', USER_AGENTS[device])).toBe('⌘V');
    });
  });

  describe.each(['windows', 'linux'] as const)('on %s', (device) => {
    test('writes Ctrl', () => {
      expect(shortcutKeys('Enter', USER_AGENTS[device])).toBe('Ctrl+Enter');
      expect(shortcutKeys('V', USER_AGENTS[device])).toBe('Ctrl+V');
    });
  });
});
