import type { EntryQuery } from '@anki-hebrew/dictionary/entries.ts';
import { localIndex } from '@anki-hebrew/dictionary/local-index.ts';
import { type DictionaryPaths, dictionaryPaths } from '@anki-hebrew/dictionary/paths.ts';
import { json } from '@sveltejs/kit';
import { z } from 'zod';
import { parseJsonBody, withDictionaryAs503 } from '#lib/server/route-errors.ts';
import { DICTIONARY_DIR } from '$app/env/private';
import type { RequestHandler } from './$types';

// The browser's one question of the index, whose rows it looks words up in. The add-on will answer
// the same request from its own copy of the index, so the reply is the rows as SQLite holds them.
const entryQuerySchema = z.union([
  z.strictObject({ lookupKeys: z.array(z.string()) }),
  z.strictObject({ defectiveKeys: z.array(z.string()) }),
]) satisfies z.ZodType<EntryQuery>;

export const POST: RequestHandler = ({ request }) =>
  _queryEntries(dictionaryPaths(DICTIONARY_DIR), request);

export async function _queryEntries(paths: DictionaryPaths, request: Request): Promise<Response> {
  const query = await parseJsonBody(
    request,
    entryQuerySchema,
    'The body must be { lookupKeys } or { defectiveKeys }',
  );
  return json(await withDictionaryAs503(() => localIndex(paths)(query)));
}
