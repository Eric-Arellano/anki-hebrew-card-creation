// The one question a lookup asks the index, and what it makes of the answer. The index answers
// with its rows as SQLite holds them, so whatever holds the index answers the same way: the Node
// server through `local-index.ts`, and the add-on with Python's `sqlite3`.

import { toLookupKey } from '@anki-hebrew/hebrew/normalize.ts';
import type { EntryFacts } from './source.ts';

// The entries filed under any of these keys, as `toLookupKey` and `toDefectiveKey` build them.
export type EntryQuery = { lookupKeys: string[] } | { defectiveKeys: string[] };

// The `keys` column a key is filed under, lookup key or defective key.
export type KeyColumn = 'key' | 'defective_key';

// A row of the index's `keys` table the query matched, joined to the entry it files. An entry
// filed under several of the keys asked for comes once for each.
export type IndexRow = {
  key: string;
  defective_key: string;
  is_title: number;
  id: number;
  word: string;
  pos: string;
  pointed: string | null;
  is_lemma: number;
  // `EntryFacts` as JSON.
  facts: string;
};

export type IndexReply = {
  rows: IndexRow[];
  // The dictionary file changed after the index was built from it.
  staleIndex: boolean;
};

export type QueryEntries = (query: EntryQuery) => Promise<IndexReply>;

export type Entry = {
  id: number;
  word: string;
  pos: string;
  pointed: string | null;
  isLemma: boolean;
  facts: EntryFacts;
};

function toEntry(row: IndexRow): Entry {
  return {
    id: row.id,
    word: row.word,
    pos: row.pos,
    pointed: row.pointed,
    isLemma: row.is_lemma === 1,
    facts: JSON.parse(row.facts) as EntryFacts,
  };
}

/** Each entry `rows` hold once, in the order of its first row. */
function uniqueEntries(rows: readonly IndexRow[]): Entry[] {
  return rows
    .filter((row, index) => rows.findIndex((other) => other.id === row.id) === index)
    .map(toEntry);
}

/** The entries filed under `key`, those it is the title of first, then in the dictionary's order. */
export function entriesWithKey(rows: readonly IndexRow[], column: KeyColumn, key: string): Entry[] {
  const filed = rows.filter((row) => row[column] === key);
  const titled = new Set(filed.filter((row) => row.is_title === 1).map((row) => row.id));
  return uniqueEntries(filed).toSorted(
    (a, b) => Number(titled.has(b.id)) - Number(titled.has(a.id)) || a.id - b.id,
  );
}

/** The entries titled `title`, by the title's key, which a maqaf or a direction control changes. */
export function entriesTitled(rows: readonly IndexRow[], title: string): Entry[] {
  const key = toLookupKey(title);
  return uniqueEntries(rows.filter((row) => row.key === key && row.is_title === 1)).toSorted(
    (a, b) => a.id - b.id,
  );
}

/** The rows for `keys`, asked for together, or none without asking when there are no keys. */
export async function rowsFiledUnder(
  index: QueryEntries,
  column: KeyColumn,
  keys: readonly string[],
): Promise<IndexRow[]> {
  const asked = [...new Set(keys.filter((key) => key !== ''))];
  if (asked.length === 0) return [];
  return (await index(column === 'key' ? { lookupKeys: asked } : { defectiveKeys: asked })).rows;
}
