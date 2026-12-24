import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The bytes of a picture or recording in `tests/fixtures/media/`. */
export function fixtureMedia(filename: string): Uint8Array<ArrayBuffer> {
  // Not a URL beside this file, because jsdom's `URL` isn't one Node reads from.
  return new Uint8Array(
    readFileSync(join(import.meta.dirname, '../../../tests/fixtures/media', filename)),
  );
}
