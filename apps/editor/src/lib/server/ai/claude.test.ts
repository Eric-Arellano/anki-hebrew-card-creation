import { describe, expect, test } from 'vitest';
import { claudeAccess } from './claude.ts';

describe('claudeAccess', () => {
  describe('with a key', () => {
    test('is ready', () => {
      expect(claudeAccess()).toEqual({ kind: 'ready' });
    });
  });
});
