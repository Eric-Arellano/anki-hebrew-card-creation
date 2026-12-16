// The `test` every spec imports. Each worker has a sandbox Anki and an editor of its own, so specs
// run in parallel, and each test starts from the Anki its `anki` option names.
import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { test as base } from '@playwright/test';
import { type SandboxAnki, startSandboxAnki } from '../../scripts/sandbox-anki.ts';

type Anki =
  // The sandbox holding the starter deck alone, or the starter deck and a scenario's notes from
  // `tests/scenarios/`.
  | 'starter deck'
  | { scenario: string }
  // Nothing listening, as when Anki isn't open.
  | 'closed';

// Off, the editor runs as it does without a Claude key, as most learners run it.
type Claude = 'on' | 'off';

type Editor = { url: string; process: ChildProcess };

export const test = base.extend<
  { anki: Anki; claude: Claude },
  { sandbox: SandboxAnki; sandboxEditor: Editor }
>({
  anki: ['starter deck', { option: true }],
  claude: ['on', { option: true }],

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
      const editor = await startEditor(sandbox.url, sandbox.forvoDownloads);
      try {
        await use(editor);
      } finally {
        await stop(editor.process);
      }
    },
    { scope: 'worker' },
  ],

  // The editor the page opens at `/`, with the Anki behind it set up for this test.
  baseURL: async ({ anki, claude, sandbox, sandboxEditor }, use) => {
    if (anki !== 'closed') {
      await reset(sandbox.url, anki === 'starter deck' ? undefined : anki.scenario);
    }
    if (anki !== 'closed' && claude === 'on') {
      await use(sandboxEditor.url);
      return;
    }
    // A port nothing listens on, and the same on every run, since the editor's message names it.
    // Never Anki's own, 8765, where it would reach the human's real Anki.
    const ankiUrl = anki === 'closed' ? 'http://127.0.0.1:1' : sandbox.url;
    const editor = await startEditor(ankiUrl, sandbox.forvoDownloads, claude);
    try {
      await use(editor.url);
    } finally {
      await stop(editor.process);
    }
  },
});

/** The built editor, as `pnpm start` runs it, on a port of its own. */
async function startEditor(
  sandboxUrl: string,
  forvoDownloads: string,
  claude: Claude = 'on',
): Promise<Editor> {
  const child = spawn(process.execPath, [fromSetup('SCREENSHOTS_EDITOR')], {
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: '0',
      BODY_SIZE_LIMIT: '8M',
      SANDBOX_URL: sandboxUrl,
      DICTIONARY_DIR: fromSetup('SCREENSHOTS_DICTIONARY'),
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
