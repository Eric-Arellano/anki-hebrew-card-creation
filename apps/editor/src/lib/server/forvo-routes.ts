import { DictionaryUnavailableError, localIndex } from '@anki-hebrew/dictionary/local-index.ts';
import { lookUp } from '@anki-hebrew/dictionary/lookup.ts';
import type { DictionaryPaths } from '@anki-hebrew/dictionary/paths.ts';
import { spellingReadings } from '@anki-hebrew/dictionary/readings.ts';
import { error } from '@sveltejs/kit';
import type { ForvoDownloads } from '#lib/api/forvo.ts';
import { findForvoDownloads, readForvoDownload } from '#lib/server/forvo-downloads.ts';

// Here rather than in a lookup of the editor's own, so the audio box asks once per spelling.
export async function listForvoDownloads(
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

export async function sendForvoDownload(directory: string, url: URL): Promise<Response> {
  const filename = url.searchParams.get('filename');
  if (filename === null) error(400, 'filename is required');
  const file = await readForvoDownload(directory, filename);
  if (file.kind === 'unreadable') error(503, file.message);
  if (file.kind === 'not-listed') error(404, `${filename} is not a Forvo download`);
  return new Response(file.bytes, {
    headers: {
      'Content-Type': 'audio/mpeg',
      'X-Content-Type-Options': 'nosniff',
      // A GET passes the request guard, so this keeps another site's page from playing the file,
      // and from learning which words the human has downloaded.
      'Cross-Origin-Resource-Policy': 'same-origin',
      'Cache-Control': 'no-store',
    },
  });
}
