// The one module that reaches api.anthropic.com. Only a route answering the human's click, add or
// save calls it, and a request holds only the note's own text and part of speech, the
// dictionary's definitions of other entries spelled the same, and, for a verb's meanings, its own
// entry's definitions and prepositions.
import Anthropic, { type AnthropicError } from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import type { z } from 'zod';
import type { ClaudeAccess } from '#lib/api/ai.ts';
import { ANTHROPIC_API_KEY, SANDBOX_URL } from '$app/env/private';

// Opus, because Hebrew is where models are weakest. Medium effort, since a wrong card costs the
// learner far more than the under half a cent it adds. In `evals/claude/`, Opus at low skipped
// thinking on most calls, broke the prompt's rules, such as how many examples to write, and gave
// verbs wrong prepositions, like a ל for “to speak to”.
// `fallbacks: 'default'` reruns a refused request on the model Anthropic picks for that kind of
// refusal, rather than one we would have to keep current.
// *Rejected: high, because in the eval it caught no mistake that medium missed.*
const REQUEST_SETTINGS: Omit<
  Anthropic.Beta.MessageCreateParamsNonStreaming,
  'system' | 'messages'
> & { output_config: { effort: 'medium' } } = {
  model: 'claude-opus-5-5',
  output_config: { effort: 'medium' },
  betas: ['server-side-fallback-2026-07-01'],
  fallbacks: 'default',
  max_tokens: 16000,
};

/** What went wrong asking Claude, in words the editor can show as they are. */
export class AiError extends Error {
  override name = 'AiError';
}

/** Anthropic refused because the account reached a spend limit, so asking again won't help. */
export class SpendLimitError extends AiError {
  override name = 'SpendLimitError';
}

// The slice of the SDK's `client.beta.messages` this module uses, so a test can fake it.
export type ClaudeMessages = {
  create(
    params: Anthropic.Beta.MessageCreateParamsNonStreaming,
  ): Promise<Anthropic.Beta.BetaMessage>;
};

export type StructuredRequest<T> = {
  system: string;
  user: string;
  schema: z.ZodType<T>;
};

// Under the sandbox, the real key is never read, so nothing done there can bill it, even with the
// key in `.env`. Claude stays off there until the sandbox can replay recorded replies.
const API_KEY = SANDBOX_URL === undefined ? ANTHROPIC_API_KEY : undefined;

export function claudeAccess(): ClaudeAccess {
  return API_KEY === undefined ? { kind: 'noKey' } : { kind: 'ready' };
}

// The editor hides Claude without a key, so this refuses only a request sent around it.
function defaultMessages(): ClaudeMessages {
  if (API_KEY === undefined) throw new AiError('No Claude key is set.');
  return new Anthropic({ apiKey: API_KEY }).beta.messages;
}

/** Claude's answer to `user`, parsed against `schema`. */
export async function askForStructured<T>(
  { system, user, schema }: StructuredRequest<T>,
  messages: ClaudeMessages = defaultMessages(),
): Promise<T> {
  const format = betaZodOutputFormat(schema);
  const message = await withSdkErrorsAsAiErrors(() =>
    messages.create({
      ...REQUEST_SETTINGS,
      output_config: { ...REQUEST_SETTINGS.output_config, format },
      system,
      messages: [{ role: 'user', content: user }],
    }),
  );

  // Checked before parsing, because a refused or truncated answer is not valid JSON.
  if (message.stop_reason === 'refusal') throw new AiError('Claude declined to answer.');
  if (message.stop_reason === 'max_tokens') throw new AiError('Claude’s answer was cut off.');

  const text = message.content.find((block) => block.type === 'text')?.text;
  if (text === undefined) throw new AiError('Claude sent no answer.');
  try {
    return format.parse(text);
  } catch {
    throw new AiError('Claude sent an answer in the wrong shape.');
  }
}

async function withSdkErrorsAsAiErrors<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (cause) {
    if (!(cause instanceof Anthropic.AnthropicError)) throw cause;
    if (reachedSpendLimit(cause)) {
      throw new SpendLimitError('Claude reached the Anthropic account’s spend limit.', { cause });
    }
    throw new AiError(sdkErrorMessage(cause), { cause });
  }
}

// A tier's monthly cap and a contract's are 429s with their own error codes. A limit the account
// set itself is a 400 with no code, so only its message tells it apart; Anthropic documents that
// message as starting this way, for an organization's limit and a workspace's alike.
function reachedSpendLimit(error: AnthropicError): boolean {
  if (
    error instanceof Anthropic.EnforcedSpendLimitReachedError ||
    error instanceof Anthropic.ContractSpendLimitReachedError
  ) {
    return true;
  }
  return (
    error instanceof Anthropic.BadRequestError &&
    (error.apiMessage ?? '').startsWith('You have reached your specified')
  );
}

// Most specific first: the timeout and status classes all extend `APIError`.
function sdkErrorMessage(error: AnthropicError): string {
  if (error instanceof Anthropic.APIConnectionTimeoutError)
    return 'Claude took too long to answer.';
  if (error instanceof Anthropic.APIConnectionError) {
    return 'Can’t reach api.anthropic.com. Are you online?';
  }
  if (error instanceof Anthropic.AuthenticationError) {
    return 'Anthropic refused the API key. Check ANTHROPIC_API_KEY.';
  }
  if (error instanceof Anthropic.RateLimitError) {
    return 'Claude is rate limited. Try again in a minute.';
  }
  if (error instanceof Anthropic.InternalServerError) {
    return 'Claude is overloaded or down. Try again shortly.';
  }
  // A 400 is where a spent credit balance shows up, and Anthropic's own words say so best.
  if (error instanceof Anthropic.APIError) {
    return `Anthropic answered ${error.status}: ${error.apiMessage ?? error.message}`;
  }
  return error.message;
}
