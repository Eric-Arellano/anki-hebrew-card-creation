// Finds the pronunciations the human downloaded from Forvo. It reads one directory and never
// writes to it, and it serves only a name from that directory's own listing, so no request path
// ever reaches the filesystem.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ForvoListing } from '#lib/api/forvo.ts';
import { FORVO_FILENAME, forvoDownloadOf } from '#lib/media/forvo-filename.ts';

type Listing = { kind: 'listed'; filenames: string[] } | { kind: 'unreadable'; message: string };

async function forvoFilenamesIn(directory: string): Promise<Listing> {
  try {
    const filenames = await readdir(directory);
    return { kind: 'listed', filenames: filenames.filter((name) => FORVO_FILENAME.test(name)) };
  } catch (cause) {
    const code = (cause as NodeJS.ErrnoException).code;
    // macOS asks before a process reads Downloads, and refuses quietly once denied.
    if (code === 'EPERM' || code === 'EACCES') {
      return {
        kind: 'unreadable',
        message: `The app can't read ${directory}. In System Settings, open Privacy & Security, then Files and Folders, and allow your terminal. If the app runs at login, allow node instead.`,
      };
    }
    if (code === 'ENOENT') {
      return {
        kind: 'unreadable',
        message: `${directory} doesn't exist. Set FORVO_DOWNLOADS to where your browser saves downloads.`,
      };
    }
    throw cause;
  }
}

/** The downloads of `word` in `directory`, in name order. */
export async function findForvoDownloads(directory: string, word: string): Promise<ForvoListing> {
  const listing = await forvoFilenamesIn(directory);
  if (listing.kind === 'unreadable') return listing;
  return {
    kind: 'found',
    downloads: listing.filenames.toSorted().flatMap((name) => forvoDownloadOf(name, word) ?? []),
  };
}

export type ForvoFile =
  | { kind: 'read'; bytes: Uint8Array<ArrayBuffer> }
  | { kind: 'not-listed' }
  | { kind: 'unreadable'; message: string };

/** The bytes of `filename`, only if `directory` lists it as a Forvo download. */
export async function readForvoDownload(directory: string, filename: string): Promise<ForvoFile> {
  const listing = await forvoFilenamesIn(directory);
  if (listing.kind === 'unreadable') return listing;
  if (!listing.filenames.includes(filename)) return { kind: 'not-listed' };
  return { kind: 'read', bytes: await readFile(join(directory, filename)) };
}
