import { PARTS_OF_SPEECH } from '@anki-hebrew/anki/note-type.ts';
import type { ClaudeMessages } from '@anki-hebrew/claude/client.ts';
import { type DictionaryPaths, dictionaryPaths } from '@anki-hebrew/dictionary/paths.ts';
import { error } from '@sveltejs/kit';
import { z } from 'zod';
import type { CheckRequest } from '#lib/api/ai.ts';
import { checkNote, fieldTexts } from '#lib/server/ai/check.ts';
import { claudeMessages } from '#lib/server/ai/claude.ts';
import { lookUpHomographs } from '#lib/server/ai/homographs.ts';
import {
  parseJsonBody,
  withAiErrorsAsHttpErrors,
  withDictionaryAs503,
} from '#lib/server/route-errors.ts';
import { DICTIONARY_DIR } from '$app/env/private';
import type { RequestHandler } from './$types';

const checkRequestBodySchema = z.strictObject({
  partOfSpeech: z.enum(PARTS_OF_SPEECH),
  fields: z.record(z.string(), z.string()),
}) satisfies z.ZodType<CheckRequest>;

export const POST: RequestHandler = ({ request }) =>
  _check(dictionaryPaths(DICTIONARY_DIR), request);

export async function _check(
  paths: DictionaryPaths,
  request: Request,
  messages: ClaudeMessages = claudeMessages(),
): Promise<Response> {
  const body = await parseJsonBody(
    request,
    checkRequestBodySchema,
    'The body must hold the part of speech, and fields mapping field keys to text',
  );
  const { word, wordPointed = '' } = fieldTexts(body);
  if (word === undefined) error(400, 'Type the word first.');

  const homographs = await withDictionaryAs503(() =>
    lookUpHomographs(paths, word, wordPointed, body.partOfSpeech),
  );
  return Response.json(await withAiErrorsAsHttpErrors(() => checkNote(body, homographs, messages)));
}
