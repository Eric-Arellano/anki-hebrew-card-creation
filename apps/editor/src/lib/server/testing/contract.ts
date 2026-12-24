// What the tests of `tests/contract/` share. Each case is a request the page makes, and the answer
// both backends owe it.

import { answerApi } from '../api.ts';
import type { Settings } from '../settings.ts';

export type ContractRequest = { method: string; path: string; body?: unknown };
export type ContractAnswer = { status: number; body: unknown };

const HOST = '127.0.0.1:3000';
const SETTINGS: Settings = {
  ankiUrl: 'http://127.0.0.1:8765',
  claude: { apiKey: undefined, baseURL: undefined },
  dictionaryDirectory: '/nonexistent',
  forvoDirectory: '/nonexistent',
};

/** What the Node server answers `request`, which it takes to come from its own page. */
export async function answerFromNodeServer(
  { method, path, body }: ContractRequest,
  settings: Partial<Settings> = {},
): Promise<ContractAnswer> {
  const response = await answerApi(
    { ...SETTINGS, ...settings },
    new Request(`http://${HOST}${path}`, {
      method,
      headers: { host: HOST, origin: `http://${HOST}`, 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
  // SvelteKit's `error()` repeats the status in the body, which the page never reads.
  const { status: _, ...answer } = await response.json();
  return { status: response.status, body: answer };
}
