// Asks Claude from the page. Only the human's click, add or save asks, and a request holds only the
// note's own text and part of speech, the dictionary's definitions of other entries spelled the
// same, and, for a verb's meanings, its own entry's definitions and prepositions.
import type {
  Suggestions,
  SuggestRequest,
  VerbMeaningSuggestions,
  VerbMeaningsRequest,
} from '@anki-hebrew/card/ai/requests.ts';
import {
  type ClaudeAccess,
  type ClaudeMessages,
  passThroughMessages,
  SpendLimitError,
} from '@anki-hebrew/claude/client.ts';
import { dictionaryIndex } from '#lib/api/dictionary.ts';
import { errorDetails, errorMessage } from '#lib/api/http.ts';
import { type CheckRequest, checkNote, fieldTexts, type NoteCheck } from './check.ts';
import { lookUpHomographs } from './homographs.ts';
import { suggest } from './suggest.ts';
import { suggestVerbMeanings } from './verb-meanings.ts';

// Our pass-through, `server/claude-pass-through.ts`, which holds the key.
function claudeThroughOurServer(signal?: AbortSignal): ClaudeMessages {
  return passThroughMessages(`${location.origin}/api/claude`, signal);
}

export async function askForSuggestions(request: SuggestRequest): Promise<Suggestions> {
  // Looked up here, because the editor stops looking up once an entry is picked.
  const homographs = await lookUpHomographs(
    dictionaryIndex,
    request.word,
    request.pointed,
    request.partOfSpeech,
  );
  return suggest(request, homographs, claudeThroughOurServer());
}

export function askForVerbMeanings(request: VerbMeaningsRequest): Promise<VerbMeaningSuggestions> {
  return suggestVerbMeanings(request, claudeThroughOurServer());
}

export async function askForNoteCheck(
  request: CheckRequest,
  signal?: AbortSignal,
): Promise<NoteCheck> {
  const { word = '', wordPointed = '' } = fieldTexts(request);
  const homographs = await lookUpHomographs(
    dictionaryIndex,
    word,
    wordPointed,
    request.partOfSpeech,
  );
  return checkNote(request, homographs, claudeThroughOurServer(signal));
}

/** What to show once asking failed with `error`, and Claude's access, if the failure changed it. */
export function afterFailure(error: unknown): {
  failed: { kind: 'failed'; message: string; details: string | undefined };
  access: ClaudeAccess | undefined;
} {
  return {
    failed: { kind: 'failed', message: errorMessage(error), details: errorDetails(error) },
    access:
      error instanceof SpendLimitError ? { kind: 'spendLimit', limit: error.limit } : undefined,
  };
}
