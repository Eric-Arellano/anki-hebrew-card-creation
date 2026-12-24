import type { AnkiReadClient } from '@anki-hebrew/anki/client.ts';
import { fromBase64 } from '#lib/api/base64.ts';

// The kinds of file the deck's notes hold, under whatever case their extensions came in. The media
// folder can hold anything, and a blob URL takes this page's origin, so an SVG or HTML file opened
// from one could script the routes that write to Anki. So nothing else is read, and each file gets
// the type its extension names rather than one sniffed from its bytes. A Map, not an object
// literal, so `a.constructor` can't find something on the prototype.
const CONTENT_TYPE_BY_EXTENSION: ReadonlyMap<string, string> = new Map([
  ['jpg', 'image/jpeg'],
  ['jpeg', 'image/jpeg'],
  ['png', 'image/png'],
  ['webp', 'image/webp'],
  ['mp3', 'audio/mpeg'],
]);

const SHOWABLE_FILENAME = /^[^/\\]+\.([a-z0-9]+)$/i;

function contentTypeOf(filename: string): string | undefined {
  const extension = filename.match(SHOWABLE_FILENAME)?.[1]?.toLowerCase();
  return extension === undefined ? undefined : CONTENT_TYPE_BY_EXTENSION.get(extension);
}

/**
 * The file in Anki's media folder named `filename`, or `undefined` when the folder has none, or
 * when it isn't an image or recording the editor shows.
 */
export async function readStoredMedia(
  anki: AnkiReadClient,
  filename: string,
): Promise<Blob | undefined> {
  const type = contentTypeOf(filename);
  if (type === undefined) return undefined;
  const data = await anki('retrieveMediaFile', { filename });
  if (data === false) return undefined;
  return fromBase64(data, type);
}
