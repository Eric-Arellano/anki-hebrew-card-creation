// Our `/api/forvo/` endpoints: what each answers, and the browser's one way to call each.
import { getBlob, getJson } from '#lib/api/http.ts';
import { forvoDownloadOf } from '#lib/media/forvo-filename.ts';

type Unreadable = { kind: 'unreadable'; message: string };

/** The name of every Forvo download in Downloads, whatever its word, in name order. */
export type ForvoFilenames = { kind: 'listed'; filenames: string[] } | Unreadable;

/** A pronunciation in Downloads, and the name to store it under, without a browser's ` (1)`. */
export type ForvoDownload = { filename: string; storeAs: string };

export type ForvoListing = { kind: 'found'; downloads: ForvoDownload[] } | Unreadable;

/** The pronunciations of `word` in Downloads, in name order. */
export async function fetchForvoDownloads(word: string): Promise<ForvoListing> {
  const listing = await getJson<ForvoFilenames>('/api/forvo/downloads');
  if (listing.kind === 'unreadable') return listing;
  return {
    kind: 'found',
    downloads: listing.filenames.flatMap((filename) => forvoDownloadOf(filename, word) ?? []),
  };
}

/** The bytes of the download Downloads holds as `filename`. */
export function fetchForvoBytes(filename: string): Promise<Blob> {
  return getBlob(`/api/forvo/downloads/file?filename=${encodeURIComponent(filename)}`);
}

/** The download's bytes, as a file named for storing. */
export async function fetchForvoDownload({ filename, storeAs }: ForvoDownload): Promise<File> {
  return new File([await fetchForvoBytes(filename)], storeAs, { type: 'audio/mpeg' });
}
