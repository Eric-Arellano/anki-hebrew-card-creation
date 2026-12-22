// The key Claude is asked with, and where. Only the pass-through sends it.
import { claudeAccess as accessWith, type ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { ANTHROPIC_API_KEY, SANDBOX_CLAUDE, SANDBOX_URL } from '$app/env/private';
import type { PassThroughTarget } from './claude-pass-through.ts';

// Under the sandbox, Claude's requests go to the sandbox, which replays recorded replies. The real
// key is never read there, so nothing done in the sandbox can bill it, even with the key in `.env`.
// `SANDBOX_CLAUDE=off` leaves the key out instead, as most learners run the editor.
export const CLAUDE_TARGET: PassThroughTarget =
  SANDBOX_URL === undefined
    ? { apiKey: ANTHROPIC_API_KEY, baseURL: undefined }
    : {
        apiKey: SANDBOX_CLAUDE === 'off' ? undefined : 'sandbox-placeholder-key',
        baseURL: SANDBOX_URL,
      };

export function claudeAccess(): ClaudeAccess {
  return accessWith(CLAUDE_TARGET.apiKey);
}
