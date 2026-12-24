import { fetchClaudeAccess } from '#lib/api/claude.ts';
import { fetchWordInProgress } from '#lib/api/draft.ts';
import type { PageLoad } from './$types';

// One static page that runs only in the browser, so anything that serves files can serve it.
export const prerender = true;
export const ssr = false;

export const load: PageLoad = async ({ fetch }) => ({
  claude: await fetchClaudeAccess(fetch),
  restoredWord: await fetchWordInProgress(),
});
