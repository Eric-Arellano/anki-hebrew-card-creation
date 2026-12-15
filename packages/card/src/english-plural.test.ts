import { describe, expect, test } from 'vitest';
import { englishPlural } from './english-plural.ts';

describe('englishPlural', () => {
  test.each([
    ['table', 'tables'],
    ['box', 'boxes'],
    ['church', 'churches'],
    ['city', 'cities'],
    ['day', 'days'],
    ['woman', 'women'],
    ['policeman', 'policemen'],
    ['human', 'humans'],
    ['knife', 'knives'],
    ['fish', 'fish'],
    ['Child', 'Children'],
    ['a door', 'doors'],
    ['school bus', 'school buses'],
    ['piece of cake', 'pieces of cake'],
  ])('makes %s %s', (meaning, plural) => {
    expect(englishPlural(meaning)).toBe(plural);
  });

  describe('for several synonyms', () => {
    test('makes each plural', () => {
      expect(englishPlural(' table, desk, ')).toBe('tables, desks');
    });
  });

  describe('for a meaning with a note', () => {
    test('leaves the note alone', () => {
      expect(englishPlural('car (formal register)')).toBe('cars (formal register)');
    });
  });
});
