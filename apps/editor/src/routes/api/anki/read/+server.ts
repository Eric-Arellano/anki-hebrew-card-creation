import { type AnkiClient, AnkiRefusal, isReadAction } from '@anki-hebrew/anki/client.ts';
import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { anki } from '#lib/server/anki/connection.ts';
import { parseJsonBody, withAnkiErrorsAs502 } from '#lib/server/route-errors.ts';
import type { RequestHandler } from './$types';

// The browser's reads of Anki, called by name. The add-on will answer the same request, so the
// reply is AnkiConnect's own envelope: a refusal is its `error`, and only Anki being closed or
// answering nonsense is an HTTP error.
const readRequestBodySchema = z.strictObject({
  action: z.string(),
  params: z.unknown().optional(),
});

export const POST: RequestHandler = ({ request }) => _forwardReadToAnki(anki, request);

export async function _forwardReadToAnki(anki: AnkiClient, request: Request): Promise<Response> {
  const { action, params } = await parseJsonBody(
    request,
    readRequestBodySchema,
    'The body must be { action, params }',
  );
  if (!isReadAction(action)) error(403, `${action} is not a read this app may ask Anki for`);

  // The params reach AnkiConnect unchecked. That is safe because no read action writes, and
  // `retrieveMediaFile` keeps only the last part of a path, so no params reach past the collection
  // and its media folder.
  const ankiWithUncheckedParams = anki as (action: string, params: unknown) => Promise<unknown>;
  return json(
    await withAnkiErrorsAs502(async () => {
      try {
        return { result: await ankiWithUncheckedParams(action, params), error: null };
      } catch (cause) {
        if (cause instanceof AnkiRefusal) return { result: null, error: cause.reason };
        throw cause;
      }
    }),
  );
}
