import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { DictionaryLookup } from '#lib/api/dictionary.ts';
import { lookUp, withDictionary } from '#lib/server/dictionary/lookup.ts';
import { buildFixtureIndex } from '#tests/dictionary-index.ts';
import { spellingReadings } from './readings.ts';

let index: Awaited<ReturnType<typeof buildFixtureIndex>>;

beforeAll(async () => {
  index = await buildFixtureIndex();
});

afterAll(() => index.remove());

function lookupOf(word: string): DictionaryLookup {
  return withDictionary(index, (db, staleIndex) => lookUp(db, word, staleIndex));
}

describe('spellingReadings', () => {
  test('lists each reading of the spelling', () => {
    expect(spellingReadings(lookupOf('ספר'), 'ספר')).toEqual(['סֵפֶר', 'סַפָּר', 'סָפַר', 'סְפָר']);
  });

  test('lists entries read alike once', () => {
    expect(lookupOf('פרה').candidates.filter(({ pointed }) => pointed === 'פָּרָה')).toHaveLength(2);
    expect(spellingReadings(lookupOf('פרה'), 'פרה')).toEqual(['פָּרָה', 'פֶּרֶה']);
  });

  test('lists one reading for a spelling with one', () => {
    expect(spellingReadings(lookupOf('כלב'), 'כלב')).toEqual(['כֶּלֶב']);
  });

  describe('when the match is only possible', () => {
    test('finds none', () => {
      expect(spellingReadings({ ...lookupOf('ספר'), match: 'possible' }, 'ספר')).toEqual([]);
    });
  });
});
