import { buildFixtureIndex } from '@anki-hebrew/dictionary/testing/dictionary-index.ts';
import { isHttpError } from '@sveltejs/kit';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { _queryEntries } from './+server.ts';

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

describe('_queryEntries', () => {
  test('answers with the rows filed under the keys', async () => {
    const response = await _queryEntries(index, postRequest({ by: 'key', keys: ['ערים'] }));
    const { rows, staleIndex } = await response.json();
    expect({ staleIndex, words: rows.map(({ word }: { word: string }) => word) }).toEqual({
      staleIndex: false,
      words: ['עיר', 'ערים'],
    });
  });

  describe('with a body that is not a query', () => {
    test.each([
      { by: 'title', keys: ['ערים'] },
      { by: 'key', keys: 'ערים' },
      { by: 'key', keys: ['ערים'], limit: 1 },
    ])('answers 400 to %j', async (body) => {
      await expect(_queryEntries(index, postRequest(body))).rejects.toSatisfy((error) =>
        isHttpError(error, 400),
      );
    });
  });

  describe('without an index', () => {
    test('answers 503, with how to build one in its details', async () => {
      await expect(
        _queryEntries(
          { ...index, index: `${index.index}.missing` },
          postRequest({ by: 'key', keys: ['ערים'] }),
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
