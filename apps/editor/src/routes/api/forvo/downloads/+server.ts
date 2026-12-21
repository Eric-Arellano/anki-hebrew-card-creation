import { DictionaryUnavailableError, localIndex } from '@anki-hebrew/dictionary/local-index.ts';
import { lookUp } from '@anki-hebrew/dictionary/lookup.ts';
import { type DictionaryPaths, dictionaryPaths } from '@anki-hebrew/dictionary/paths.ts';
import { spellingReadings } from '@anki-hebrew/dictionary/readings.ts';
import { error } from '@sveltejs/kit';
import type { ForvoDownloads } from '#lib/api/forvo.ts';
import { findForvoDownloads } from '#lib/server/forvo-downloads.ts';
import { DICTIONARY_DIR, FORVO_DOWNLOADS } from '$app/env/private';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url }) =>
  _findForvoDownloads(FORVO_DOWNLOADS, dictionaryPaths(DICTIONARY_DIR), url);

// Here rather than in a lookup of the editor's own, so the audio box asks once per spelling.
export async function _findForvoDownloads(
  directory: string,
  paths: DictionaryPaths,
  url: URL,
): Promise<Response> {
  const word = url.searchParams.get('word')?.trim();
  if (!word) error(400, 'word is required');
  const answer: ForvoDownloads = {
    ...(await findForvoDownloads(directory, word)),
    readings: await readingsOf(paths, word),
  };
  return Response.json(answer);
}

// Without the dictionary, nothing tells a download's reading apart, so a lone one attaches itself
// as before. The editor's word section says why the dictionary is missing.
async function readingsOf(paths: DictionaryPaths, word: string): Promise<string[]> {
  try {
    return spellingReadings(await lookUp(word, localIndex(paths)), word);
  } catch (cause) {
    if (cause instanceof DictionaryUnavailableError) return [];
    throw cause;
  }
}
