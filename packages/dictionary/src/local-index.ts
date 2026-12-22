// The index on this machine's disk, answering a lookup's query with SQL. It is all of a lookup that
// needs Node; the rest runs wherever the answer arrives.

import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { INDEX_SCHEMA_VERSION } from './build.ts';
import type { EntryQuery, IndexRow, KeyColumn, QueryEntries } from './entries.ts';
import { type DictionaryPaths, sourceStamp } from './paths.ts';

/** The index is missing or was built by older code; the message says how to fix it. */
export class DictionaryUnavailableError extends Error {
  override name = 'DictionaryUnavailableError';
}

const BUILD_COMMAND = 'pnpm build-index';

/** What `read` returns, given the index at `paths.index`, which it then closes. */
function withDictionary<T>(
  paths: DictionaryPaths,
  read: (db: DatabaseSync, staleIndex: boolean) => T,
): T {
  if (!existsSync(paths.index)) {
    throw new DictionaryUnavailableError(`There's no dictionary index yet. Run ${BUILD_COMMAND}.`);
  }
  const db = new DatabaseSync(paths.index, { readOnly: true });
  try {
    const meta = new Map(
      db
        .prepare('SELECT name, value FROM meta')
        .all()
        .map((row) => [String(row.name), String(row.value)]),
    );
    if (meta.get('schema_version') !== INDEX_SCHEMA_VERSION) {
      throw new DictionaryUnavailableError(
        `The dictionary index was built by an older version of this tool. Run ${BUILD_COMMAND}.`,
      );
    }
    // A missing source isn't stale: the human may have deleted the large file once indexed.
    const stamp = sourceStamp(paths.source);
    return read(db, stamp !== undefined && stamp !== meta.get('source_stamp'));
  } finally {
    db.close();
  }
}

// The query's kind of key picks one of two fixed statements, so no part of the request reaches the
// SQL but the keys, which are bound.
const SQL_BY_COLUMN: Record<KeyColumn, string> = {
  key: selectRowsSql('keys.key'),
  defective_key: selectRowsSql('keys.defective_key'),
};

function selectRowsSql(column: string): string {
  return `SELECT keys.key, keys.defective_key, keys.is_title, entries.*
    FROM keys JOIN entries ON entries.id = keys.entry_id
    WHERE ${column} IN (SELECT value FROM json_each(?))
    ORDER BY entries.id, keys.rowid`;
}

/** The index's rows for `query`. */
function queryEntries(db: DatabaseSync, query: EntryQuery): IndexRow[] {
  const [column, keys]: [KeyColumn, string[]] =
    'lookupKeys' in query ? ['key', query.lookupKeys] : ['defective_key', query.defectiveKeys];
  return db
    .prepare(SQL_BY_COLUMN[column])
    .all(JSON.stringify(keys))
    .map((row) => ({
      key: String(row.key),
      defective_key: String(row.defective_key),
      is_title: Number(row.is_title),
      id: Number(row.id),
      word: String(row.word),
      pos: String(row.pos),
      pointed: row.pointed === null ? null : String(row.pointed),
      is_lemma: Number(row.is_lemma),
      facts: String(row.facts),
    }));
}

/** The index at `paths`, opened for each query. Throws `DictionaryUnavailableError`. */
export function localIndex(paths: DictionaryPaths): QueryEntries {
  return async (query) =>
    withDictionary(paths, (db, staleIndex) => ({ rows: queryEntries(db, query), staleIndex }));
}
