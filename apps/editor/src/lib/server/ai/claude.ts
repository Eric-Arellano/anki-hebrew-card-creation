// The editor's way to Claude. Only a route answering the human's click, add or save asks through
// it, and a request holds only the note's own text and part of speech, the dictionary's
// definitions of other entries spelled the same, and, for a verb's meanings, its own entry's
// definitions and prepositions. Only routes import this module, since it reads SvelteKit's env, so
// the prompts beside it run under plain Node in `evals/claude/`.
import {
  claudeAccess as accessWith,
  anthropicMessages,
  type ClaudeAccess,
  type ClaudeMessages,
} from '@anki-hebrew/claude/client.ts';
import { ANTHROPIC_API_KEY, SANDBOX_CLAUDE, SANDBOX_URL } from '$app/env/private';

// Under the sandbox, Claude's requests go to the sandbox, which replays recorded replies. The real
// key is never read there, so nothing done in the sandbox can bill it, even with the key in `.env`.
// The placeholder must stay a string: the SDK reads `ANTHROPIC_API_KEY` itself when given no key.
// `SANDBOX_CLAUDE=off` leaves the key out instead, as most learners run the editor.
export const CLAUDE_TARGET =
  SANDBOX_URL === undefined
    ? { apiKey: ANTHROPIC_API_KEY, baseURL: undefined }
    : {
        apiKey: SANDBOX_CLAUDE === 'off' ? undefined : 'sandbox-placeholder-key',
        baseURL: SANDBOX_URL,
      };

export function claudeAccess(): ClaudeAccess {
  return accessWith(CLAUDE_TARGET.apiKey);
}

export function claudeMessages(): ClaudeMessages {
  return anthropicMessages(CLAUDE_TARGET.apiKey, CLAUDE_TARGET.baseURL);
}
