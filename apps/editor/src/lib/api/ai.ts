// Our `/api/ai/` endpoints: the browser's one way to call each, and what the check takes and answers.

import type { FieldKey, FieldValues, PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import type {
  Suggestions,
  SuggestRequest,
  VerbMeaningSuggestions,
  VerbMeaningsRequest,
} from '@anki-hebrew/card/ai/requests.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { postJsonForReply, RouteError } from '#lib/api/http.ts';

// How a Claude route answers once Anthropic refuses because the account reached a spend limit,
// which no retry gets past.
export const SPEND_LIMIT_STATUS = 402;

/** Claude's access once a Claude route failed with `error`, or `undefined` when it is unchanged. */
export function accessAfterFailure(error: unknown): ClaudeAccess | undefined {
  const limit = error instanceof RouteError ? error.body.spendLimit : undefined;
  return limit === undefined ? undefined : { kind: 'spendLimit', limit };
}

export function fetchSuggestions(request: SuggestRequest): Promise<Suggestions> {
  return postJsonForReply('/api/ai/suggest', request);
}

export function fetchVerbMeaningSuggestions(
  request: VerbMeaningsRequest,
): Promise<VerbMeaningSuggestions> {
  return postJsonForReply('/api/ai/verb-meanings', request);
}

// The note's fields as Anki will hold them, as HTML. The server sends Claude only their text.
export type CheckRequest = { partOfSpeech: PartOfSpeech; fields: FieldValues };

// `rewrite` is plain text, which the human applies by hand.
export type Finding = { field: FieldKey; problem: string; rewrite?: string };

export type NoteCheck = { findings: Finding[] };

export function fetchNoteCheck(request: CheckRequest, signal?: AbortSignal): Promise<NoteCheck> {
  return postJsonForReply('/api/ai/check', request, signal);
}
