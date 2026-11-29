import { describe, expect, test } from 'vitest';
import { needsIndexRebuild } from './self-update.ts';

describe('needsIndexRebuild', () => {
  test('is true when the index builder or reader changed', () => {
    expect(needsIndexRebuild(['README.md', 'src/lib/server/dictionary/build.ts'])).toBe(true);
    expect(needsIndexRebuild(['scripts/build-index.ts'])).toBe(true);
  });

  test('is false for anything else, and for no change', () => {
    expect(needsIndexRebuild(['src/lib/card/fill.ts', 'package.json'])).toBe(false);
    expect(needsIndexRebuild([])).toBe(false);
  });
});
