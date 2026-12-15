import type { VerbMeaningsRequest } from '@anki-hebrew/card/claude-requests.ts';
import { PREPOSITION_CHOICES } from '@anki-hebrew/card/meanings.ts';
import { verbMeaningsBlocker } from '@anki-hebrew/card/verb-meaning-suggestions.ts';
import type { ClaudeMessages } from '@anki-hebrew/claude/client.ts';
import { GOVERNED_PREPOSITIONS } from '@anki-hebrew/hebrew/preposition.ts';
import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { claudeMessages } from '#lib/server/ai/claude.ts';
import { suggestVerbMeanings } from '#lib/server/ai/verb-meanings.ts';
import { parseJsonBody, withAiErrorsAsHttpErrors } from '#lib/server/route-errors.ts';
import type { RequestHandler } from './$types';

// A blank meaning is refused rather than dropped, since Claude's answer points at the meanings by
// their place in the list.
const verbMeaningsRequestSchema = z.strictObject({
  word: z.string().trim(),
  pointed: z.string().trim(),
  meanings: z.array(
    z.strictObject({
      english: z.string().trim().min(1),
      preposition: z.enum(PREPOSITION_CHOICES).optional(),
    }),
  ),
  dictionaryDefinitions: z.array(z.string()),
  dictionaryPrepositions: z.array(z.enum(GOVERNED_PREPOSITIONS)),
}) satisfies z.ZodType<VerbMeaningsRequest, unknown>;

export const POST: RequestHandler = ({ request }) => _suggestVerbMeanings(request);

export async function _suggestVerbMeanings(
  request: Request,
  messages: ClaudeMessages = claudeMessages(),
): Promise<Response> {
  const body = await parseJsonBody(
    request,
    verbMeaningsRequestSchema,
    'The body must hold the verb, its pointed form, its meanings, none blank, and its dictionary definitions and prepositions',
  );
  const blocker = verbMeaningsBlocker(body);
  if (blocker !== undefined) error(400, blocker);
  return Response.json(await withAiErrorsAsHttpErrors(() => suggestVerbMeanings(body, messages)));
}
