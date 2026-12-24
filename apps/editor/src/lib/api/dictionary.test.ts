import { buildFixtureIndex } from '@anki-hebrew/dictionary/testing/dictionary-index.ts';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { queryEntries } from '#lib/server/dictionary-entries.ts';
import { fetchReadings } from './dictionary.ts';

let index: Awaited<ReturnType<typeof buildFixtureIndex>>;

beforeAll(async () => {
  index = await buildFixtureIndex();
});

afterAll(() => index.remove());

describe('fetchReadings', () => {
  test('answers with each way the index reads the spelling', async () => {
    vi.stubGlobal('fetch', (path: string, init: RequestInit) =>
      queryEntries(index, new Request(`http://127.0.0.1${path}`, init)),
    );
    expect(await fetchReadings('ספר')).toEqual(['סֵפֶר', 'סַפָּר', 'סָפַר', 'סְפָר']);
  });

  describe('without the dictionary', () => {
    test('answers with none', async () => {
      vi.stubGlobal('fetch', async () => Response.json({ message: 'No index' }, { status: 503 }));
      expect(await fetchReadings('ספר')).toEqual([]);
    });
  });

  describe('when the lookup fails', () => {
    test('rejects, so a lone download is not taken for the only reading', async () => {
      vi.stubGlobal('fetch', async () => Response.json({ message: 'Oops' }, { status: 500 }));
      await expect(fetchReadings('ספר')).rejects.toThrow('Oops');
    });
  });
});
