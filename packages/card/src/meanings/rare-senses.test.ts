import { describe, expect, test } from 'vitest';
import { startingMeanings } from './rare-senses.ts';

describe('startingMeanings', () => {
  // Wiktionary's, for רחוב, לקח, צרפת, אבר, גולם and ארץ.
  test.each<[string, boolean]>([
    ['(Biblical) open square, market', false],
    ['(archaic) to take as a wife', false],
    ['(literary) pinion, wing', false],
    ['(Medieval, Modern Israeli) France', true],
    ['(colloquial) a fool, a clod, an oaf, an awkward person', true],
    ['(formal)Earth', true],
    ['to take (last or expend an amount of time)', true],
  ])('with “%s” beside an everyday meaning: %s', (meaning, expected) => {
    expect(startingMeanings(['street', meaning]).has(meaning)).toBe(expected);
  });

  test('is every meaning where all are rare', () => {
    const rare = ['(Biblical) darling, beloved', '(archaic) friend'];
    expect([...startingMeanings(rare)]).toEqual(rare);
  });
});
