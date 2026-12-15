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
import { ANTHROPIC_API_KEY, SANDBOX_URL } from '$app/env/private';

// Under the sandbox, the real key is never read, so nothing done there can bill it, even with the
// key in `.env`. Claude stays off there until the sandbox can replay recorded replies.
const API_KEY = SANDBOX_URL === undefined ? ANTHROPIC_API_KEY : undefined;

export function claudeAccess(): ClaudeAccess {
  return accessWith(API_KEY);
}

export function claudeMessages(): ClaudeMessages {
  return anthropicMessages(API_KEY);
}
