import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { buildFixtureIndex } from '@anki-hebrew/dictionary/testing/dictionary-index.ts';
import { toLookupKey } from '@anki-hebrew/hebrew/normalize.ts';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import {
  coverageOf,
  formatCoverage,
  knownWords,
  type LemmaLookup,
  parseWordList,
} from './coverage.ts';
import { lemmaLookup } from './io/lemmas.ts';

let index: Awaited<ReturnType<typeof buildFixtureIndex>>;
let db: DatabaseSync;
let lemmasOf: LemmaLookup;

beforeAll(async () => {
  index = await buildFixtureIndex();
  db = new DatabaseSync(index.index, { readOnly: true });
  lemmasOf = lemmaLookup(db);
});

afterAll(() => {
  db.close();
  index.remove();
});

function coverage(text: string, deckWords: string[], wordsWithoutCards: string[] = []) {
  return coverageOf(text, lemmasOf, knownWords(deckWords, wordsWithoutCards, lemmasOf));
}

describe('coverageOf', () => {
  test('counts running words, and lists each unknown word once', () => {
    expect(coverage('כלב, כלב וחתול. חתול!', ['כלב'])).toEqual({
      words: 4,
      known: 2,
      unknown: ['וחתול', 'חתול'],
      unresolved: [],
    });
  });

  test('ignores niqqud and what is not Hebrew', () => {
    expect(coverage('The כֶּלֶב, 2 times.', ['כלב'])).toEqual({
      words: 1,
      known: 1,
      unknown: [],
      unresolved: [],
    });
  });

  describe('when a word is an inflected form', () => {
    test.each([
      ['כלבים', 'כלב'],
      ['ערים', 'עיר'],
      ['שולחנות', 'שולחן'],
      ['אמרתי', 'אמר'],
    ])('counts %s known from %s', (word, deckWord) => {
      expect(coverage(word, [deckWord]).known).toBe(1);
    });

    test('counts a conjugated verb known from the infinitive the deck holds', () => {
      expect(coverage('דיבר', ['לדבר']).known).toBe(1);
    });
  });

  describe('when a word carries a prefix', () => {
    test.each(['והכלבים', 'בערים', 'מהשולחן', 'שאמרתי'])('counts %s known', (word) => {
      expect(coverage(word, ['כלב', 'עיר', 'שולחן', 'אמר']).known).toBe(1);
    });

    test('does not mistake a stem letter for a prefix', () => {
      expect(coverage('שולחן', ['כלב'])).toEqual({
        words: 1,
        known: 0,
        unknown: ['שולחן'],
        unresolved: [],
      });
    });
  });

  describe('when the deck holds a phrase', () => {
    test('counts its words known, each with a prefix of its own', () => {
      expect(coverage('אמרתי לשדה התעופה', ['שדה תעופה'])).toEqual({
        words: 3,
        known: 2,
        unknown: ['אמרתי'],
        unresolved: [],
      });
    });

    test('counts its words known only together, in order', () => {
      expect(coverage('תעופה שדה', ['שדה תעופה']).known).toBe(0);
    });
  });

  describe('when a word is known without a card', () => {
    test('counts its forms and prefixed forms known', () => {
      expect(coverage('אמרו אמרתי ואמר', [], ['אמר']).known).toBe(3);
    });

    test('counts only itself, not every word its spelling may be', () => {
      expect(knownWords([], ['ספר'], lemmasOf).lemmas).toEqual(new Set(['ספר']));
    });
  });

  describe('when the dictionary lacks a word', () => {
    test('lists it apart, and never counts it known', () => {
      expect(coverage('מכונית', ['כלב'])).toEqual({
        words: 1,
        known: 0,
        unknown: [],
        unresolved: ['מכונית'],
      });
    });

    test('counts it known when the deck holds it as written', () => {
      expect(coverage('המכונית', ['מכונית']).known).toBe(1);
    });
  });

  test('scores a text with no Hebrew as no words', () => {
    expect(coverage('Hello.', ['כלב'])).toEqual({
      words: 0,
      known: 0,
      unknown: [],
      unresolved: [],
    });
  });
});

describe('knownWords', () => {
  test('holds each deck word and the lemmas it may be', () => {
    expect(knownWords(['לדבר', 'מכונית', ''], [], lemmasOf)).toEqual({
      lemmas: new Set(['לדבר', 'דיבר', 'מכונית']),
      phrases: [],
    });
  });

  test('holds a phrase as its words', () => {
    expect(knownWords(['בית־ספר', 'שדה&nbsp;תעופה'], [], lemmasOf).phrases).toEqual([
      ['בית', 'ספר'],
      ['שדה', 'תעופה'],
    ]);
  });
});

describe('formatCoverage', () => {
  test('gives the known share, then the words to learn', () => {
    expect(formatCoverage(coverage('כלב, כלב וחתול מכונית', ['כלב']))).toBe(
      ['Known: 50% (2 of 4 words)', 'Not in your deck: וחתול', 'Not in Wiktionary: מכונית'].join(
        '\n',
      ),
    );
  });

  test('leaves out an empty list', () => {
    expect(formatCoverage(coverage('כלב', ['כלב']))).toBe('Known: 100% (1 of 1 words)');
  });

  test('scores a text with no Hebrew as none known', () => {
    expect(formatCoverage(coverage('Hello.', ['כלב']))).toBe('Known: 0% (0 of 0 words)');
  });
});

describe('parseWordList', () => {
  test('takes a word a line, without comments or blank lines', () => {
    expect(parseWordList('# Pronouns\nאני\n  אתה  # you, m.\n\nעם\n')).toEqual([
      'אני',
      'אתה',
      'עם',
    ]);
  });

  test('reads the committed list as unpointed base words', () => {
    const words = parseWordList(
      readFileSync(new URL('../../../episodes/known-without-cards.txt', import.meta.url), 'utf8'),
    );

    expect(words.length).toBeGreaterThan(0);
    expect(words.filter((word) => toLookupKey(word) !== word)).toEqual([]);
  });
});
