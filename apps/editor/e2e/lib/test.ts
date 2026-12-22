// The `test` every spec imports. Each worker has a sandbox Anki and an editor of its own, so specs
// run in parallel, and each test starts from the Anki its `anki` option names.
import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { test as base } from '@playwright/test';
import { type SandboxAnki, startSandboxAnki } from '../../scripts/sandbox-anki.ts';

const SERVE = fileURLToPath(new URL('../../scripts/serve.ts', import.meta.url));

type Anki =
  // The sandbox holding the starter deck alone, or the starter deck and a scenario's notes from
  // `tests/scenarios/`.
  | 'starter deck'
  | { scenario: string }
  // Nothing listening, as when Anki isn't open.
  | 'closed';

// Off, the editor runs as it does without a Claude key, as most learners run it.
type Claude = 'on' | 'off';

// The container's browser runs on Linux. Presented as a Mac, the editor writes its shortcuts with
// ⌘, as most of the images show them. `src/lib/shortcut.ts` reads only the system from it.
export const USER_AGENTS = {
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36',
  windows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36',
};

// The fixture dictionary in `tests/fixtures/kaikki/`, as `pnpm build-index` leaves it, or as a
// learner has it who downloaded it again since, or who never ran `pnpm build-index`.
export type Dictionary = 'indexed' | 'changed since indexed' | 'not indexed';

type EditorOptions = { anki: string; claude: Claude; dictionary: Dictionary };

type Editor = { url: string; process: ChildProcess };

export const test = base.extend<
  { anki: Anki; claude: Claude; dictionary: Dictionary },
  { sandbox: SandboxAnki; sandboxEditor: Editor }
>({
  anki: ['starter deck', { option: true }],
  claude: ['on', { option: true }],
  dictionary: ['indexed', { option: true }],
  userAgent: USER_AGENTS.mac,

  connectOptions: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright requires the destructuring.
    async ({}, use) => {
      await use({
        wsEndpoint: fromSetup('SCREENSHOTS_BROWSER'),
        // The browser reaches the host's loopback through this connection, so it asks for
        // 127.0.0.1 just as a learner's browser does.
        exposeNetwork: '<loopback>',
      });
    },
    { scope: 'worker' },
  ],

  sandbox: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright requires the destructuring.
    async ({}, use) => {
      const sandbox = await startSandboxAnki();
      try {
        await use(sandbox);
      } finally {
        await stop(sandbox.process);
      }
    },
    { scope: 'worker' },
  ],

  sandboxEditor: [
    async ({ sandbox }, use) => {
      const editor = await startEditor(sandbox.forvoDownloads, {
        anki: sandbox.url,
        claude: 'on',
        dictionary: 'indexed',
      });
      try {
        await use(editor);
      } finally {
        await stop(editor.process);
      }
    },
    { scope: 'worker' },
  ],

  // The editor the page opens at `/`, with the Anki behind it set up for this test.
  baseURL: async ({ anki, claude, dictionary, sandbox, sandboxEditor }, use) => {
    if (anki !== 'closed') {
      await reset(sandbox.url, anki === 'starter deck' ? undefined : anki.scenario);
    }
    if (anki !== 'closed' && claude === 'on' && dictionary === 'indexed') {
      await use(sandboxEditor.url);
      return;
    }
    const editor = await startEditor(sandbox.forvoDownloads, {
      // A port nothing listens on, and the same on every run, since the editor's message names
      // it. Never Anki's own, 8765, where it would reach the human's real Anki.
      anki: anki === 'closed' ? 'http://127.0.0.1:1' : sandbox.url,
      claude,
      dictionary,
    });
    try {
      await use(editor.url);
    } finally {
      await stop(editor.process);
    }
  },
});

/** The built editor, as `pnpm start` runs it, on a port of its own. */
async function startEditor(
  forvoDownloads: string,
  { anki, claude, dictionary }: EditorOptions,
): Promise<Editor> {
  const dictionaries: Record<Dictionary, string> = JSON.parse(
    fromSetup('SCREENSHOTS_DICTIONARIES'),
  );
  const child = spawn(process.execPath, [SERVE], {
    env: {
      ...process.env,
      PORT: '0',
      BUILD_DIR: fromSetup('SCREENSHOTS_EDITOR'),
      SANDBOX_URL: anki,
      DICTIONARY_DIR: dictionaries[dictionary],
      FORVO_DOWNLOADS: forvoDownloads,
      SANDBOX_CLAUDE: claude,
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  // Later lines are read and dropped, so the pipe never fills.
  const lines = createInterface({ input: child.stdout });
  const url = await new Promise<string>((resolve, reject) => {
    lines.on('line', (line) => {
      const url = /^Listening on (http:\S+)/.exec(line)?.[1];
      if (url !== undefined) resolve(url);
    });
    lines.once('close', () => reject(new Error('The editor stopped before it started serving.')));
  });
  return { url, process: child };
}

async function reset(sandboxUrl: string, scenario: string | undefined): Promise<void> {
  const response = await fetch(`${sandboxUrl}/sandbox/reset`, {
    method: 'POST',
    body: JSON.stringify({ scenario }),
  });
  if (!response.ok) throw new Error(`The sandbox didn't reset: ${await response.text()}`);
}

async function stop(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, 'exit');
  child.kill('SIGTERM');
  await exited;
}

function fromSetup(name: string): string {
  const value = process.env[name];
  if (value === undefined) throw new Error(`${name} is unset. Run the specs with pnpm.`);
  return value;
}
