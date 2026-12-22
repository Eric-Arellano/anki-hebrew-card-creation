import { PARTS_OF_SPEECH } from '@anki-hebrew/anki/note-type.ts';
import type { SuggestRequest } from '@anki-hebrew/card/ai/requests.ts';
import { suggestRequestBlocker } from '@anki-hebrew/card/ai/suggest.ts';
import { PREPOSITION_CHOICES } from '@anki-hebrew/card/meanings.ts';
import type { ClaudeMessages } from '@anki-hebrew/claude/client.ts';
import { type DictionaryPaths, dictionaryPaths } from '@anki-hebrew/dictionary/paths.ts';
import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { claudeMessages } from '#lib/server/ai/claude.ts';
import { lookUpHomographs } from '#lib/server/ai/homographs.ts';
import { suggest } from '#lib/server/ai/suggest.ts';
import {
  parseJsonBody,
  withAiErrorsAsHttpErrors,
  withDictionaryAs503,
} from '#lib/server/route-errors.ts';
import { DICTIONARY_DIR } from '$app/env/private';
import type { RequestHandler } from './$types';

const suggestRequestBodySchema = z.strictObject({
  word: z.string(),
  pointed: z.string(),
  partOfSpeech: z.enum(PARTS_OF_SPEECH),
  meanings: z.array(
    z.strictObject({
      english: z.string().trim(),
      preposition: z.enum(PREPOSITION_CHOICES).optional(),
    }),
  ),
  forms: z.array(z.strictObject({ label: z.string(), form: z.string() })),
}) satisfies z.ZodType<SuggestRequest, unknown>;

export const POST: RequestHandler = ({ request }) =>
  _suggest(dictionaryPaths(DICTIONARY_DIR), request);

export async function _suggest(
  paths: DictionaryPaths,
  request: Request,
  messages: ClaudeMessages = claudeMessages(),
): Promise<Response> {
  const body = await parseJsonBody(
    request,
    suggestRequestBodySchema,
    'The body must hold the word, its pointed form, its part of speech, its meanings and its forms',
  );
  const word = body.word.trim();
  const meanings = body.meanings.filter(({ english }) => english !== '');
  const trimmed = { ...body, word, meanings };
  const blocker = suggestRequestBlocker(trimmed);
  if (blocker !== undefined) error(400, blocker);

  // Looked up here, because the editor stops looking up once an entry is picked.
  const homographs = await withDictionaryAs503(() =>
    lookUpHomographs(paths, word, body.pointed, body.partOfSpeech),
  );
  return Response.json(
    await withAiErrorsAsHttpErrors(() => suggest(trimmed, homographs, messages)),
  );
}
