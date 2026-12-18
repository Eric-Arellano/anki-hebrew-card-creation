import { describe, expect, test } from 'vitest';
import { hebrewWords } from './words.ts';

describe('hebrewWords', () => {
  test.each([
    ['אֲנִי הוֹלֶכֶת הַבַּיְתָה.', ['אני', 'הולכת', 'הביתה']],
    ['בֵּית־סֵפֶר', ['בית', 'ספר']],
    ['ג\'ירפה ב-צה"ל', ['ג׳ירפה', 'ב', 'צה״ל']],
    ['"שלום", היא אמרה', ['שלום', 'היא', 'אמרה']],
    ['Hello, עולם 2', ['עולם']],
    ['', []],
  ])('finds the words of %s', (text, expected) => {
    expect(hebrewWords(text)).toEqual(expected);
  });
});
