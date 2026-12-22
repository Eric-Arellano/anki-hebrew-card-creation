// What the server reads from its environment, which `.env` at the repo's root adds to.
import { homedir } from 'node:os';
import { join } from 'node:path';
import { DICTIONARY_DIRECTORY } from '@anki-hebrew/dictionary/paths.ts';
import type { PassThroughTarget } from './claude-pass-through.ts';
import { parseSandboxUrl } from './sandbox-url.ts';

export type Settings = {
  ankiUrl: string;
  claude: PassThroughTarget;
  /** The folder holding the dictionary and its index. */
  dictionaryDirectory: string;
  /** The folder the browser saves downloads to, where Forvo pronunciations land. */
  forvoDirectory: string;
};

/** The settings in `env`, where a blank variable counts as unset. Throws on one that is wrong. */
export function readSettings(env: Readonly<Record<string, string | undefined>>): Settings {
  const sandboxUrl = parseSandboxUrl(env.SANDBOX_URL);
  return {
    // Card contents go wherever this points, so it may only point at this machine, which
    // `parseSandboxUrl` holds the sandbox's to.
    ankiUrl: sandboxUrl ?? 'http://127.0.0.1:8765',
    claude: claudeTarget(env, sandboxUrl),
    dictionaryDirectory: env.DICTIONARY_DIR || DICTIONARY_DIRECTORY,
    forvoDirectory: env.FORVO_DOWNLOADS || join(homedir(), 'Downloads'),
  };
}

// Under the sandbox, Claude's requests go to the sandbox, which replays recorded replies. The real
// key is never read there, so nothing done in the sandbox can bill it, even with the key in `.env`.
// `SANDBOX_CLAUDE=off` leaves the key out instead, as most learners run the editor.
function claudeTarget(
  env: Readonly<Record<string, string | undefined>>,
  sandboxUrl: string | undefined,
): PassThroughTarget {
  if (sandboxUrl === undefined) {
    return { apiKey: env.ANTHROPIC_API_KEY || undefined, baseURL: undefined };
  }
  const sandboxClaude = env.SANDBOX_CLAUDE || 'on';
  if (sandboxClaude !== 'on' && sandboxClaude !== 'off') {
    throw new Error(`SANDBOX_CLAUDE must be on or off, not ${sandboxClaude}`);
  }
  return {
    apiKey: sandboxClaude === 'off' ? undefined : 'sandbox-placeholder-key',
    baseURL: sandboxUrl,
  };
}
