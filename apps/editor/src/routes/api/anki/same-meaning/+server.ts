import type { AnkiClient } from '@anki-hebrew/anki/client.ts';
import { error } from '@sveltejs/kit';
import { anki } from '#lib/server/anki/connection.ts';
import { findSameMeaningNotes } from '#lib/server/anki/same-meaning-notes.ts';
import { withAnkiErrorsAs502 } from '#lib/server/route-errors.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url }) => _findSameMeaning(anki, url);

export async function _findSameMeaning(anki: AnkiClient, url: URL): Promise<Response> {
  const meanings = url.searchParams.getAll('meaning');
  if (meanings.length === 0) error(400, 'meaning is required');
  const words = url.searchParams.getAll('word');
  return Response.json(
    await withAnkiErrorsAs502(() => findSameMeaningNotes(anki, meanings, words)),
  );
}
