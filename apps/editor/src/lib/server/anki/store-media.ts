import type { AnkiClient } from '@anki-hebrew/anki/client.ts';
import { json } from '@sveltejs/kit';
import { z } from 'zod';
import { parseJsonBody, withAnkiErrorsAs502 } from '#lib/server/route-errors.ts';

// Card webviews load from the media folder, so a stored `.html` or `.svg` could run script there.
// These are the two kinds the editor sends: images re-encoded as JPEG, and MP3s as they came.
const STORABLE_FILENAME = /^[^/\\]+\.(jpg|mp3)$/;

const storeMediaRequestBodySchema = z.strictObject({
  filename: z.string().regex(STORABLE_FILENAME),
  // AnkiConnect's decoder skips invalid characters, so it would store garbage rather than refuse.
  data: z.base64().min(1),
});

// The bytes arrive as base64 inside JSON because `request-guard.ts` refuses anything else. A body over
// `MAX_BODY_BYTES` in `node-http.ts` fails in `request.json()`, so it gets the same 400, which says so.
export async function storeMedia(anki: AnkiClient, request: Request): Promise<Response> {
  const { filename, data } = await parseJsonBody(
    request,
    storeMediaRequestBodySchema,
    'filename must be a .jpg or .mp3 file name, and data its bytes in base64, under 8 MiB',
  );
  const storedFilename = await withAnkiErrorsAs502(() =>
    anki('storeMediaFile', { filename, data, deleteExisting: false }),
  );
  return json({ filename: storedFilename });
}
