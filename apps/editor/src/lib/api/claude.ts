// Our `/api/claude/access` endpoint. Claude's own requests go through `ai/ask.ts`.
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { getJson } from '#lib/api/http.ts';

/** Whether Claude can be asked, as the page opens. `load`'s `fetch` is the one SvelteKit wants. */
export function fetchClaudeAccess(fetch: typeof globalThis.fetch): Promise<ClaudeAccess> {
  return getJson('/api/claude/access', fetch);
}
