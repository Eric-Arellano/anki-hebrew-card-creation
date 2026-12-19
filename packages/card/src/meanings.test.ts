import { GOVERNED_PREPOSITIONS } from '@anki-hebrew/hebrew/preposition.ts';
import { describe, expect, test } from 'vitest';
import {
  completeVerbMeanings,
  holdsDefinition,
  holdsMeaning,
  type Meaning,
  meaningsFromHtml,
  meaningsToAnkiFieldHtml,
  prepositionLabel,
  withDefinitionToggled,
  withMeaningToggled,
} from './meanings.ts';

const LISHMOR_HTML =
  '1. to keep, save <span class="prep"><bdi lang="he">אֶת</bdi></span>' +
  '<br>2. to guard, look after <span class="prep"><bdi lang="he">עַל</bdi></span>';

describe('meaningsToAnkiFieldHtml', () => {
  describe('for a meaning with no preposition chosen', () => {
    test('writes the English alone, escaped', () => {
      expect(meaningsToAnkiFieldHtml([{ english: 'fish & chips' }])).toBe('fish &amp; chips');
    });
  });

  describe('for a meaning that takes a preposition', () => {
    test('ends it in a pill of the pointed preposition', () => {
      expect(meaningsToAnkiFieldHtml([{ english: 'to help', preposition: 'ל' }])).toBe(
        'to help <span class="prep"><bdi lang="he">לְ־</bdi></span>',
      );
    });
  });

  describe('for a meaning that takes none', () => {
    test('ends it in an empty marker', () => {
      expect(meaningsToAnkiFieldHtml([{ english: 'to go', preposition: 'none' }])).toBe(
        'to go<span class="no-prep"></span>',
      );
    });
  });

  describe('for several meanings', () => {
    test('numbers them, each with its own preposition', () => {
      expect(
        meaningsToAnkiFieldHtml([
          { english: 'to keep, save', preposition: 'את' },
          { english: 'to guard, look after', preposition: 'על' },
        ]),
      ).toBe(LISHMOR_HTML);
    });
  });
});

describe('meaningsFromHtml', () => {
  test.each<[string, Meaning[]]>([
    ['one meaning with none', [{ english: 'to go', preposition: 'none' }]],
    ['one meaning with one', [{ english: 'to wait', preposition: 'ל' }]],
    [
      'several meanings',
      [
        { english: 'to talk with', preposition: 'עם' },
        { english: 'to talk about', preposition: 'על' },
        { english: 'to speak', preposition: 'none' },
      ],
    ],
    ['English with its own parentheses', [{ english: '(computing) to save', preposition: 'את' }]],
    ['a meaning with nothing chosen', [{ english: 'fish & chips' }]],
  ])('reads back %s as composition wrote it', (_, meanings) => {
    const [first, ...rest] = meanings;
    if (first === undefined) throw new Error('No meanings');
    expect(meaningsFromHtml(meaningsToAnkiFieldHtml([first, ...rest]))).toStrictEqual(meanings);
  });

  test.each(GOVERNED_PREPOSITIONS)('reads back %s', (preposition) => {
    expect(meaningsFromHtml(meaningsToAnkiFieldHtml([{ english: 'x', preposition }]))).toEqual([
      { english: 'x', preposition },
    ]);
  });

  describe('with a pill whose marks are in another order', () => {
    test('still reads its preposition', () => {
      // בּ then ְ, where NFC puts the sheva first.
      const html = 'to believe <span class="prep"><bdi lang="he">בְּ־</bdi></span>';
      expect(meaningsFromHtml(html)).toEqual([{ english: 'to believe', preposition: 'ב' }]);
    });
  });

  describe('with a pill no chip offers', () => {
    test('leaves it in the English, unchosen', () => {
      expect(
        meaningsFromHtml('to turn <span class="prep"><bdi lang="he">אֶל</bdi></span>'),
      ).toStrictEqual([{ english: 'to turn אֶל' }]);
    });
  });
});

describe('completeVerbMeanings', () => {
  describe('while a filled meaning’s preposition is unchosen', () => {
    test('returns nothing', () => {
      expect(
        completeVerbMeanings([{ english: 'to keep', preposition: 'את' }, { english: 'to guard' }]),
      ).toBeUndefined();
    });
  });

  describe('while every meaning is blank', () => {
    test('returns nothing', () => {
      expect(completeVerbMeanings([{ english: ' ', preposition: 'את' }])).toBeUndefined();
    });
  });
});

describe('prepositionLabel', () => {
  test('points a preposition', () => {
    expect(prepositionLabel('את')).toBe('אֶת');
  });

  test('names the choice of none', () => {
    expect(prepositionLabel('none')).toBe('None');
  });
});

// Wiktionary's definitions, as the dictionary gives them for חִכָּה, אָמַר and דַּבֵּר.
const TO_WAIT = 'to wait, wait for [with לְ־ ‘for’]';
const TO_SAY = 'to say, tell';
const SPEAK_IMPERATIVE = 'Masculine singular imperative of דיבר / דִּבֵּר (dibér)';

describe('withMeaningToggled', () => {
  describe('while no row holds the meaning', () => {
    test('fills the first blank row, keeping its preposition', () => {
      expect(
        withMeaningToggled(
          [{ english: 'to tell' }, { english: ' ', preposition: 'ל' }, { english: '' }],
          TO_WAIT,
        ),
      ).toEqual([{ english: 'to tell' }, { english: TO_WAIT, preposition: 'ל' }, { english: '' }]);
    });

    test('adds a row when none is blank', () => {
      expect(withMeaningToggled([{ english: 'to tell', preposition: 'את' }], TO_SAY)).toEqual([
        { english: 'to tell', preposition: 'את' },
        { english: TO_SAY },
      ]);
    });
  });

  describe('while a row holds the meaning', () => {
    test('removes each row that holds it', () => {
      expect(
        withMeaningToggled(
          [{ english: TO_SAY }, { english: 'to mean' }, { english: ` ${TO_SAY} ` }],
          TO_SAY,
        ),
      ).toEqual([{ english: 'to mean' }]);
    });

    test('leaves one blank row when it was the only one', () => {
      expect(withMeaningToggled([{ english: TO_SAY, preposition: 'את' }], TO_SAY)).toEqual([
        { english: '' },
      ]);
    });
  });
});

describe('holdsMeaning', () => {
  test('ignores the spaces around a row', () => {
    expect(holdsMeaning([{ english: `  ${TO_SAY} ` }], TO_SAY)).toBe(true);
  });

  test('compares the Hebrew in a meaning after NFC', () => {
    // דִּבֵּר with each dagesh before its vowel, the order NFC reverses.
    const typed = 'Masculine singular imperative of דיבר / ד\u05BC\u05B4ב\u05BC\u05B5ר (dibér)';
    expect(holdsMeaning([{ english: typed }], SPEAK_IMPERATIVE)).toBe(true);
  });

  test('tells a row edited after adding from the meaning', () => {
    expect(holdsMeaning([{ english: 'to say' }], TO_SAY)).toBe(false);
  });
});

describe('holdsDefinition', () => {
  test('holds a definition a row holds word for word', () => {
    expect(holdsDefinition([{ english: TO_SAY }], TO_SAY, [])).toBe(true);
  });

  test('holds a definition a row holds a meaning drawn from', () => {
    expect(holdsDefinition([{ english: 'to say', preposition: 'את' }], TO_SAY, ['to say'])).toBe(
      true,
    );
  });

  test('tells a row that holds neither', () => {
    expect(holdsDefinition([{ english: 'to tell' }], TO_SAY, ['to say'])).toBe(false);
  });
});

describe('withDefinitionToggled', () => {
  describe('while no row holds it', () => {
    test('adds the definition as written, not what is drawn from it', () => {
      expect(withDefinitionToggled([{ english: '' }], TO_SAY, ['to say'])).toEqual([
        { english: TO_SAY },
      ]);
    });
  });

  describe('while a row holds what is drawn from it', () => {
    test('removes each row that holds the definition or a meaning drawn from it', () => {
      expect(
        withDefinitionToggled(
          [
            { english: 'to say', preposition: 'את' },
            { english: 'to mean', preposition: 'את' },
            { english: TO_SAY },
          ],
          TO_SAY,
          ['to say', 'to tell'],
        ),
      ).toEqual([{ english: 'to mean', preposition: 'את' }]);
    });

    test('leaves one blank row when they were the only ones', () => {
      expect(withDefinitionToggled([{ english: 'to say' }], TO_SAY, ['to say'])).toEqual([
        { english: '' },
      ]);
    });
  });
});
