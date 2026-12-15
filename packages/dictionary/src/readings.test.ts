import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { lookUp, withDictionary } from './lookup.ts';
import { spellingReadings } from './readings.ts';
import { buildFixtureIndex } from './testing/dictionary-index.ts';
import type { DictionaryLookup } from './types.ts';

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
