// Forwards the page's requests to Anthropic with the key added, so the key never reaches the page.
// `request-guard.ts` keeps other sites out. The rules here bound what the page itself, or a bug or
// script in it, can send and spend: only the request this app makes, only to one address. They
// are `tests/contract/claude-pass-through.json`, which the add-on's pass-through will keep too.
//
// It logs nothing, since a request holds the key and a learner's words.
import { PASS_THROUGH_ERROR_TYPE } from '@anki-hebrew/claude/client.ts';
import { z } from 'zod';
import { REQUEST_SETTINGS } from '#lib/ai/settings.ts';

const ANTHROPIC_ORIGIN = 'https://api.anthropic.com';

// Strict all the way down, because much of what else the API takes costs more: a web search tool, a
// dearer fallback model, a higher effort, an image.
const allowedBodySchema = z.strictObject({
  model: z.literal(REQUEST_SETTINGS.model),
  max_tokens: z.int().positive().max(REQUEST_SETTINGS.max_tokens),
  fallbacks: z.literal(REQUEST_SETTINGS.fallbacks),
  output_config: z.strictObject({
    effort: z.literal(REQUEST_SETTINGS.output_config.effort),
    format: z.strictObject({
      type: z.literal('json_schema'),
      schema: z.record(z.string(), z.unknown()),
    }),
  }),
  system: z.string(),
  messages: z.tuple([z.strictObject({ role: z.literal('user'), content: z.string() })]),
});

// The SDK in the page reads the last three to decide whether and when to try again.
const RESPONSE_HEADERS_FOR_PAGE = [
  'content-type',
  'request-id',
  'x-should-retry',
  'retry-after',
  'retry-after-ms',
];

export type PassThroughTarget = {
  apiKey: string | undefined;
  /** The sandbox's, which replays recorded replies, or `undefined` for Anthropic. */
  baseURL: string | undefined;
};

/** Anthropic's answer to `request`, or our own refusal in the shape of Anthropic's errors. */
export async function forwardToAnthropic(
  request: Request,
  { apiKey, baseURL = ANTHROPIC_ORIGIN }: PassThroughTarget,
): Promise<Response> {
  if (apiKey === undefined) return passThroughErrorResponse(400, 'No Claude key is set.');

  const parsedBody = allowedBodySchema.safeParse(await request.json().catch(() => undefined));
  const apiVersion = request.headers.get('anthropic-version');
  const requestedBetas = request.headers.get('anthropic-beta');
  if (
    !parsedBody.success ||
    apiVersion === null ||
    requestedBetas !== REQUEST_SETTINGS.betas.join(',')
  ) {
    return passThroughErrorResponse(400, 'This app sent Claude a request it doesn’t allow.');
  }

  let anthropicResponse: Response;
  try {
    anthropicResponse = await fetch(`${baseURL}/v1/messages`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'anthropic-version': apiVersion,
        'anthropic-beta': requestedBetas,
        'x-api-key': apiKey,
      },
      // What was checked, rather than the bytes that came, which another parser might read
      // differently.
      body: JSON.stringify(parsedBody.data),
      // A redirect followed would take the key along.
      redirect: 'manual',
      // The page gave up on the answer, so Claude can stop writing it.
      signal: request.signal,
    });
  } catch {
    return passThroughErrorResponse(502, 'Can’t reach api.anthropic.com. Are you online?');
  }
  return new Response(anthropicResponse.body, {
    status: anthropicResponse.status,
    headers: RESPONSE_HEADERS_FOR_PAGE.flatMap((name): [string, string][] => {
      const value = anthropicResponse.headers.get(name);
      return value === null ? [] : [[name, value]];
    }),
  });
}

function passThroughErrorResponse(status: number, message: string): Response {
  return Response.json(
    { type: 'error', error: { type: PASS_THROUGH_ERROR_TYPE, message } },
    { status },
  );
}
