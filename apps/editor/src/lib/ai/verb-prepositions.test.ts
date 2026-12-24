import { describe, expect, test } from 'vitest';
import { verbMeaningLines } from './verb-prepositions.ts';

describe('verbMeaningLines', () => {
  test('numbers each meaning, ending in its preposition, none, or that none is chosen', () => {
    expect(
      verbMeaningLines([
        { english: 'to keep', preposition: 'את' },
        { english: 'to sleep', preposition: 'none' },
        { english: 'to guard' },
      ]),
    ).toBe('1. to keep [את]\n2. to sleep [none]\n3. to guard [not chosen]');
  });
});
