import { AiError } from '@anki-hebrew/claude/client.ts';
import { z } from 'zod';

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** What only whoever set up the app can act on, for Copy details, if `error` carries any. */
export function errorDetails(error: unknown): string | undefined {
  if (error instanceof AiError) return error.details;
  return error instanceof RouteError ? error.body.details : undefined;
}

// The body SvelteKit's `error()` answers with, as `App.Error` types it, whose status is the reply's.
export type ErrorBody = Omit<App.Error, 'status'>;

const errorBodySchema = z.object({
  message: z.string(),
  details: z.string().optional(),
}) satisfies z.ZodType<ErrorBody>;

/** A route refused the request, with what SvelteKit answered and the status. */
export class RouteError extends Error {
  override name = 'RouteError';
  readonly status: number;
  readonly body: ErrorBody;

  constructor(body: ErrorBody, status: number) {
    super(body.message);
    this.status = status;
    this.body = body;
  }
}

async function failure(response: Response): Promise<RouteError> {
  const body = errorBodySchema.safeParse(await response.json().catch(() => undefined));
  return new RouteError(
    body.success ? body.data : { message: `The server answered ${response.status}` },
    response.status,
  );
}

export async function getJson<T>(path: string, fetch = globalThis.fetch): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) throw await failure(response);
  return (await response.json()) as T;
}

export async function getBlob(path: string): Promise<Blob> {
  const response = await fetch(path);
  if (!response.ok) throw await failure(response);
  return response.blob();
}

export async function postJsonForReply<T>(
  path: string,
  body: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) throw await failure(response);
  return (await response.json()) as T;
}
