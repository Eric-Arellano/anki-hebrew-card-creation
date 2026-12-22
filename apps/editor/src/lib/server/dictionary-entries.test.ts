import { buildFixtureIndex } from '@anki-hebrew/dictionary/testing/dictionary-index.ts';
import { isHttpError } from '@sveltejs/kit';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { queryEntries } from './dictionary-entries.ts';

let index: Awaited<ReturnType<typeof buildFixtureIndex>>;

beforeAll(async () => {
  index = await buildFixtureIndex();
});

afterAll(() => index.remove());

function postRequest(body: unknown) {
  return new Request('http://127.0.0.1:5173/api/dictionary/entries', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

describe('queryEntries', () => {
  test('answers with the rows filed under the keys', async () => {
    const response = await queryEntries(index, postRequest({ lookupKeys: ['ערים'] }));
    const { rows, staleIndex } = await response.json();
    expect({ staleIndex, words: rows.map(({ word }: { word: string }) => word) }).toEqual({
      staleIndex: false,
      words: ['עיר', 'ערים'],
    });
  });

  describe('with a body that is not a query', () => {
    test.each([
      { titles: ['ערים'] },
      { lookupKeys: 'ערים' },
      { lookupKeys: ['ערים'], defectiveKeys: ['ערמ'] },
    ])('answers 400 to %j', async (body) => {
      await expect(queryEntries(index, postRequest(body))).rejects.toSatisfy((error) =>
        isHttpError(error, 400),
      );
    });
  });

  describe('without an index', () => {
    test('answers 503, with how to build one in its details', async () => {
      await expect(
        queryEntries(
          { ...index, index: `${index.index}.missing` },
          postRequest({ lookupKeys: ['ערים'] }),
        ),
      ).rejects.toSatisfy(
        (error) =>
          isHttpError(error, 503) &&
          error.body.message ===
            "This app can't look words up in Wiktionary yet. Send the details to whoever set up the app for you." &&
          error.body.details === "There's no dictionary index yet. Run pnpm build-index.",
      );
    });
  });
});
