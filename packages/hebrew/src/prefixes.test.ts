import { describe, expect, test } from 'vitest';
import { prefixSplits } from './prefixes.ts';

describe('prefixSplits', () => {
  test.each([
    ['והילד', ['/והילד', 'ו/הילד', 'וה/ילד']],
    ['בבית', ['/בבית', 'ב/בית']],
    ['מהבית', ['/מהבית', 'מ/הבית', 'מה/בית']],
    ['כשהילד', ['/כשהילד', 'כ/שהילד', 'כש/הילד', 'כשה/ילד']],
    ['ולכשתגיע', ['/ולכשתגיע', 'ו/לכשתגיע', 'ול/כשתגיע', 'ולכש/תגיע']],
  ])('splits %s', (word, expected) => {
    expect(prefixSplits(word).map(({ prefix, stem }) => `${prefix}/${stem}`)).toEqual(expected);
  });

  describe('when the prefix letters belong to the stem', () => {
    test.each([
      ['מכונית', ['/מכונית', 'מ/כונית']],
      ['שולחן', ['/שולחן', 'ש/ולחן']],
    ])('still offers %s whole, first', (word, expected) => {
      expect(prefixSplits(word).map(({ prefix, stem }) => `${prefix}/${stem}`)).toEqual(expected);
    });
  });

  describe('when the stem would be one letter', () => {
    test.each(['של', 'מה', 'לי', 'ו'])('leaves %s whole', (word) => {
      expect(prefixSplits(word)).toEqual([{ prefix: '', stem: word }]);
    });
  });
});
