// Our `/api/forvo/` endpoints: what each answers, and the browser's one way to call each.
import { getBlob, getJson } from '#lib/api/http.ts';

/** A pronunciation in Downloads, and the name to store it under, without a browser's ` (1)`. */
export type ForvoDownload = { filename: string; storeAs: string };

export type ForvoListing =
  | { kind: 'found'; downloads: ForvoDownload[] }
  | { kind: 'unreadable'; message: string };

export type ForvoDownloads = ForvoListing & {
  // Each way Wiktionary reads the word aloud, pointed, since Forvo files them all under the word
  // without niqqud. None without the dictionary.
  readings: string[];
};

/** The pronunciations of `word` in Downloads, and the readings any of them may say. */
export function fetchForvoDownloads(word: string): Promise<ForvoDownloads> {
  return getJson(`/api/forvo/downloads?word=${encodeURIComponent(word)}`);
}

/** The bytes of the download Downloads holds as `filename`. */
export function fetchForvoBytes(filename: string): Promise<Blob> {
  return getBlob(`/api/forvo/downloads/file?filename=${encodeURIComponent(filename)}`);
}

/** The download's bytes, as a file named for storing. */
export async function fetchForvoDownload({ filename, storeAs }: ForvoDownload): Promise<File> {
  return new File([await fetchForvoBytes(filename)], storeAs, { type: 'audio/mpeg' });
}
