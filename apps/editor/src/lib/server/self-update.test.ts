import { describe, expect, test } from 'vitest';
import { needsIndexRebuild, planUpdate } from './self-update.ts';

describe('planUpdate', () => {
  test('does nothing when the running build came from HEAD', () => {
    expect(planUpdate('abc123', 'abc123')).toEqual({ kind: 'up-to-date' });
  });

  test('rebuilds from the recorded commit when HEAD moved past it', () => {
    expect(planUpdate('abc123', 'def456')).toEqual({ kind: 'rebuild', since: 'abc123' });
  });

  test('rebuilds and reindexes when there is no record', () => {
    expect(planUpdate(null, 'def456')).toEqual({ kind: 'rebuild', since: null });
  });
});

describe('needsIndexRebuild', () => {
  test('is true when the index builder or reader changed', () => {
    expect(needsIndexRebuild(['README.md', 'packages/dictionary/src/build.ts'])).toBe(true);
    expect(needsIndexRebuild(['packages/dictionary/scripts/build-index.ts'])).toBe(true);
  });

  test('is true when the Hebrew text functions that build keys and roots changed', () => {
    expect(needsIndexRebuild(['packages/hebrew/src/normalize.ts'])).toBe(true);
  });

  test('is false for anything else, and for no change', () => {
    expect(needsIndexRebuild(['apps/editor/src/lib/card/fill.ts', 'package.json'])).toBe(false);
    expect(needsIndexRebuild([])).toBe(false);
  });
});
