import { appendFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { toDefectiveKey } from '@anki-hebrew/hebrew/normalize.ts';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { EntryQuery } from './entries.ts';
import { DictionaryUnavailableError, localIndex } from './local-index.ts';
import { buildFixtureIndex } from './testing/dictionary-index.ts';

let index: Awaited<ReturnType<typeof buildFixtureIndex>>;

beforeAll(async () => {
  index = await buildFixtureIndex();
});

afterAll(() => index.remove());

function kelevQuery(): EntryQuery {
  return { by: 'key', keys: ['כלב'] };
}

describe('localIndex', () => {
  test('answers with each row filed under the key, joined to its entry', async () => {
    const kelevRow = {
      key: 'כלב',
      defective_key: 'כלב',
      is_title: 1,
      id: 1,
      word: 'כלב',
      pos: 'noun',
      pointed: 'כֶּלֶב',
      is_lemma: 1,
      facts: expect.any(String),
    };
    // כַּלְבָּה is filed under כלב too, as the masculine it names.
    const kalbaRow = {
      ...kelevRow,
      is_title: 0,
      id: 54,
      word: 'כלבה',
      pointed: 'כַּלְבָּה',
    };
    expect(await localIndex(index)(kelevQuery())).toEqual({
      staleIndex: false,
      rows: [kelevRow, kalbaRow],
    });
  });

  test('answers for several keys at once, in the dictionary’s order', async () => {
    const { rows } = await localIndex(index)({ by: 'key', keys: ['כלב', 'חתול'] });
    expect(rows.map(({ key, word }) => [key, word])).toEqual([
      ['כלב', 'כלב'],
      ['חתול', 'חתול'],
      ['כלב', 'כלבה'],
      ['חתול', 'חתולה'],
    ]);
  });

  test('answers by the defective key, once for each key that files an entry', async () => {
    const { rows } = await localIndex(index)({
      by: 'defective_key',
      keys: [toDefectiveKey('שולחן')],
    });
    expect(rows.map(({ key, word }) => [key, word])).toEqual([
      ['שולחן', 'שולחן'],
      ['שלחן', 'שולחן'],
      ['שלחן', 'שלחן'],
    ]);
  });

  test('answers with no rows for a key nothing is filed under', async () => {
    expect((await localIndex(index)({ by: 'key', keys: ['זזזז'] })).rows).toEqual([]);
  });

  describe('without an index', () => {
    test('says how to build one', async () => {
      await expect(
        localIndex({ ...index, index: `${index.index}.missing` })(kelevQuery()),
      ).rejects.toThrow(
        new DictionaryUnavailableError("There's no dictionary index yet. Run pnpm build-index."),
      );
    });
  });

  describe('with an index built by older code', () => {
    test('says to rebuild it', async () => {
      const older = await buildFixtureIndex();
      const db = new DatabaseSync(older.index);
      db.prepare("UPDATE meta SET value = '0' WHERE name = 'schema_version'").run();
      db.close();
      await expect(localIndex(older)(kelevQuery())).rejects.toThrow(DictionaryUnavailableError);
      older.remove();
    });
  });

  describe('once the dictionary file changes', () => {
    test('marks the index stale', async () => {
      const changed = await buildFixtureIndex();
      appendFileSync(changed.source, '\n');
      expect((await localIndex(changed)(kelevQuery())).staleIndex).toBe(true);
      changed.remove();
    });
  });

  describe('once the dictionary file is deleted', () => {
    test('does not mark the index stale', async () => {
      const deleted = { ...index, source: `${index.source}.missing` };
      expect((await localIndex(deleted)(kelevQuery())).staleIndex).toBe(false);
    });
  });
});
