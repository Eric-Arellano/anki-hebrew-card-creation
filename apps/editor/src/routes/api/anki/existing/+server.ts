import type { AnkiClient } from '@anki-hebrew/anki/client.ts';
import { formatRoot } from '@anki-hebrew/hebrew/root.ts';
import { error } from '@sveltejs/kit';
import { anki } from '#lib/server/anki/connection.ts';
import { findExistingNotes } from '#lib/server/anki/existing-notes.ts';
import { withAnkiErrorsAs502 } from '#lib/server/route-errors.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url }) => _findExisting(anki, url);

export async function _findExisting(anki: AnkiClient, url: URL): Promise<Response> {
  const words = url.searchParams.getAll('word');
  if (words.length === 0) error(400, 'word is required');
  const typedRoot = url.searchParams.get('root');
  const root = typedRoot === null ? undefined : formatRoot(typedRoot);
  if (typedRoot !== null && root === undefined) error(400, `${typedRoot} is not a root`);
  return Response.json(await withAnkiErrorsAs502(() => findExistingNotes(anki, words, root)));
}
