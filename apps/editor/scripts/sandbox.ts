// `pnpm sandbox [scenario]`: the editor against a throwaway Anki, with the fixture dictionary and
// an empty Forvo folder, so it can add and save notes without touching the human's collection.
// Each run picks its own ports, so every worktree can run one. Stopping it, or either half
// exiting, stops the other and deletes everything it made, the sandbox's collection included.
import { type ChildProcess, spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { buildFixtureIndex } from '@anki-hebrew/dictionary/testing/dictionary-index.ts';

const scenario = process.argv[2];

const sandbox = spawn('uv', ['run', '--project', '../addon', 'sandbox', ...process.argv.slice(2)], {
  // uv uses apps/addon/.venv whatever virtualenv the shell has active, and warns about the one it
  // ignores. The sandbox's own errors pass straight through.
  env: { ...process.env, VIRTUAL_ENV: '' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
sandbox.on('error', (error: NodeJS.ErrnoException) => {
  console.error(
    error.code === 'ENOENT'
      ? 'pnpm sandbox needs uv, which runs the sandbox Anki: https://docs.astral.sh/uv/'
      : `Couldn't start the sandbox Anki: ${error.message}`,
  );
  process.exit(1);
});

const sandboxUrl = await firstLine(sandbox);
if (sandboxUrl === undefined) {
  // The sandbox already said why on stderr, such as a scenario that doesn't exist.
  console.error('The sandbox Anki stopped before it started serving.');
  process.exit(1);
}

const index = await buildFixtureIndex();
const forvoDownloads = mkdtempSync(join(tmpdir(), 'forvo-downloads-'));

const scenarios = readdirSync('../../tests/scenarios')
  .filter((name) => name.endsWith('.json'))
  .map((name) => name.slice(0, -'.json'.length));
const resetBody = scenario ? `{"scenario": "${scenario}"}` : '{}';
console.log(`
Sandbox Anki at ${sandboxUrl}, holding ${scenario ? `scenario ${scenario}` : 'the starter deck alone'}.
  It is a throwaway collection. Your own Anki is untouched and may stay open.
  The dictionary is the test fixture's, a few dozen words, and Forvo downloads are read from
  ${forvoDownloads}.
  Claude answers with the replies the scenario queues, recorded from real calls, so nothing
  bills your key.

  Start over:  curl -X POST ${sandboxUrl}/sandbox/reset -d '${resetBody}'
  Scenarios:   ${scenarios.join(', ')}, in tests/scenarios/
  Stop:        Ctrl-C, which deletes the collection.
`);

const editor = spawn('vite', ['dev'], {
  env: {
    ...process.env,
    SANDBOX_URL: sandboxUrl,
    DICTIONARY_DIR: index.directory,
    FORVO_DOWNLOADS: forvoDownloads,
  },
  stdio: 'inherit',
});

let stopping = false;
function stop(exitCode: number) {
  if (stopping) return;
  stopping = true;
  // SIGTERM is what has the sandbox delete its collection.
  for (const child of [sandbox, editor]) {
    if (child.exitCode === null) child.kill('SIGTERM');
  }
  index.remove();
  rmSync(forvoDownloads, { recursive: true });
  process.exitCode = exitCode;
}

sandbox.on('exit', (code) => {
  if (!stopping) console.error('The sandbox Anki stopped, so the editor stops too.');
  stop(code ?? 1);
});
editor.on('exit', (code) => stop(code ?? 0));
// Ctrl-C reaches both children too, since they share the terminal's process group.
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

// The sandbox prints its URL first. Any later line is read and dropped, so the pipe never fills.
function firstLine(child: ChildProcess): Promise<string | undefined> {
  const { stdout } = child;
  if (stdout === null) return Promise.resolve(undefined);
  return new Promise((resolve) => {
    const lines = createInterface({ input: stdout });
    lines.once('line', resolve);
    lines.once('close', () => resolve(undefined));
  });
}
