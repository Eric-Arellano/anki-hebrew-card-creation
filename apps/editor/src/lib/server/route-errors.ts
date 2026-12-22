import { AnkiError } from '@anki-hebrew/anki/client.ts';
import { DictionaryUnavailableError } from '@anki-hebrew/dictionary/local-index.ts';
import { error } from '@sveltejs/kit';
import type { z } from 'zod';

/** The request's JSON body as `schema` parses it, else a 400 that says `message`. */
export async function parseJsonBody<T>(
  request: Request,
  schema: z.ZodType<T>,
  message: string,
): Promise<T> {
  const parsedBody = schema.safeParse(await request.json().catch(() => undefined));
  if (!parsedBody.success) error(400, message);
  return parsedBody.data;
}

/** What `call` returns, or a 502 with Anki's failure when Anki fails. */
export async function withAnkiErrorsAs502<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (cause) {
    if (cause instanceof AnkiError) error(502, cause.message);
    throw cause;
  }
}

/** What `call` returns, or a 503 when there's no usable index, with how to build one in details. */
export async function withDictionaryAs503<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (cause) {
    if (cause instanceof DictionaryUnavailableError) {
      error(503, {
        message:
          "This app can't look words up in Wiktionary yet. Send the details to whoever set up the app for you.",
        details: cause.message,
      });
    }
    throw cause;
  }
}
