// Asks Claude for a structured answer, and says what went wrong in the editor's words. The caller
// passes in where to ask and the request settings.
import Anthropic, { type AnthropicError } from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import type { z } from 'zod';

// Whose spend limit an account reached: one it set itself, which it can raise, or one Anthropic
// sets, by the account's usage tier each month or by its contract.
export type SpendLimit = 'own' | 'tier' | 'contract';

// Whether the editor can ask Claude. When it can't, it hides what would ask.
export type ClaudeAccess = { kind: 'ready' } | { kind: 'noKey' } | ClaudeOff;

// Why Claude can't be asked any more, as a reply from Anthropic told it. Asking again won't help.
export type ClaudeOff = { kind: 'spendLimit'; limit: SpendLimit };

// The error type of an answer the editor's pass-through gives itself, rather than Anthropic. Its
// message is already in words the editor can show.
export const PASS_THROUGH_ERROR_TYPE = 'pass_through_error';

// Everything but the prompt, such as the model and the effort.
export type RequestSettings = Omit<
  Anthropic.Beta.MessageCreateParamsNonStreaming,
  'system' | 'messages'
>;

/** What went wrong asking Claude, in words the editor can show as they are. */
export class AiError extends Error {
  override name = 'AiError';
  // For whoever set up the app, when only they can fix it.
  readonly details: string | undefined;

  constructor(message: string, options?: ErrorOptions & { details?: string }) {
    super(message, options);
    this.details = options?.details;
  }
}

/** Claude can't be asked any more, for the reason in `access`. */
export class ClaudeOffError extends AiError {
  override name = 'ClaudeOffError';
  readonly access: ClaudeOff;

  constructor(access: ClaudeOff, options?: ErrorOptions) {
    super('Claude reached the Anthropic account’s spend limit.', options);
    this.access = access;
  }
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

export function claudeAccess(apiKey: string | undefined): ClaudeAccess {
  return apiKey === undefined ? { kind: 'noKey' } : { kind: 'ready' };
}

/**
 * Claude, asked through the pass-through at `baseURL`, until `signal` aborts. The SDK demands a key
 * and an opt-in in a browser, but the key here is a placeholder: the pass-through adds the real one.
 */
export function passThroughMessages(baseURL: string, signal?: AbortSignal): ClaudeMessages {
  const { messages } = new Anthropic({
    apiKey: 'placeholder',
    baseURL,
    dangerouslyAllowBrowser: true,
  }).beta;
  return { create: (params) => messages.create(params, { signal }) };
}

/** Claude's answer to `user`, parsed against `schema`. */
export async function askForStructured<T>(
  { system, user, schema }: StructuredRequest<T>,
  messages: ClaudeMessages,
  settings: RequestSettings,
): Promise<T> {
  const format = betaZodOutputFormat(schema);
  const message = await withSdkErrorsAsAiErrors(() =>
    messages.create({
      ...settings,
      output_config: { ...settings.output_config, format },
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
    const off = whyClaudeIsOff(cause);
    if (off !== undefined) throw new ClaudeOffError(off, { cause });
    // The learner was handed the key, so only whoever set up the app can replace it.
    if (cause instanceof Anthropic.AuthenticationError) {
      throw new AiError(
        'Anthropic refused the key this app uses for Claude. Send the details to whoever set up the app for you.',
        { cause, details: `Anthropic refused ANTHROPIC_API_KEY: ${cause.message}` },
      );
    }
    throw new AiError(sdkErrorMessage(cause), { cause });
  }
}

// A tier's monthly cap and a contract's are 429s with their own error codes. A limit the account
// set itself is a 400 with no code, so only its message tells it apart; Anthropic documents that
// message as starting this way, for an organization's limit and a workspace's alike.
function whyClaudeIsOff(error: AnthropicError): ClaudeOff | undefined {
  if (error instanceof Anthropic.EnforcedSpendLimitReachedError) {
    return { kind: 'spendLimit', limit: 'tier' };
  }
  if (error instanceof Anthropic.ContractSpendLimitReachedError) {
    return { kind: 'spendLimit', limit: 'contract' };
  }
  const own =
    error instanceof Anthropic.BadRequestError &&
    (error.apiMessage ?? '').startsWith('You have reached your specified');
  return own ? { kind: 'spendLimit', limit: 'own' } : undefined;
}

// Widened, since the SDK types only the types Anthropic answers with.
function isFromPassThrough({ type }: { type: string | null }): boolean {
  return type === PASS_THROUGH_ERROR_TYPE;
}

// Most specific first: the timeout and status classes all extend `APIError`.
function sdkErrorMessage(error: AnthropicError): string {
  if (error instanceof Anthropic.APIError && isFromPassThrough(error)) {
    return error.apiMessage ?? error.message;
  }
  if (error instanceof Anthropic.APIConnectionTimeoutError)
    return 'Claude took too long to answer.';
  // The page reaches only our own server, which answers for itself when it can't reach Anthropic.
  if (error instanceof Anthropic.APIConnectionError) {
    return 'Can’t reach the card helper. Wait a minute, then try again.';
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
