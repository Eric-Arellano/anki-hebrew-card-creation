// `pnpm sandbox [scenario]`: the editor against a throwaway Anki, with the fixture dictionary and
// the sandbox's own Forvo folder, so it can add and save notes without touching the human's
// collection.
// Each run picks its own ports, so every worktree can run one. Stopping it, or either half
// exiting, stops the other and deletes everything it made, the sandbox's collection included.
import { type ChildProcess, spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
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

const [sandboxUrl, forvoDownloads] = await firstTwoLines(sandbox);
if (sandboxUrl === undefined || forvoDownloads === undefined) {
  // The sandbox already said why on stderr, such as a scenario that doesn't exist.
  console.error('The sandbox Anki stopped before it started serving.');
  process.exit(1);
}

const index = await buildFixtureIndex();

const scenarios = readdirSync('../../tests/scenarios')
  .filter((name) => name.endsWith('.json'))
  .map((name) => name.slice(0, -'.json'.length));
const resetBody = scenario ? `{"scenario": "${scenario}"}` : '{}';
console.log(`
Sandbox Anki at ${sandboxUrl}, holding ${scenario ? `scenario ${scenario}` : 'the starter deck alone'}.
  It is a throwaway collection. Your own Anki is untouched and may stay open.
  The dictionary is the test fixture's, a few dozen words. Pictures and recordings are
  stand-ins, and each recording is a tone. Forvo downloads are read from this folder, which
  the scenario fills:
  ${forvoDownloads}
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
  // SIGTERM is what has the sandbox delete its collection and its Forvo folder.
  for (const child of [sandbox, editor]) {
    if (child.exitCode === null) child.kill('SIGTERM');
  }
  index.remove();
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

// The sandbox prints its URL, then its Forvo folder. Any later line is read and dropped, so the
// pipe never fills.
function firstTwoLines(child: ChildProcess): Promise<(string | undefined)[]> {
  const { stdout } = child;
  if (stdout === null) return Promise.resolve([]);
  return new Promise((resolve) => {
    const read: string[] = [];
    const lines = createInterface({ input: stdout });
    lines.on('line', (line) => {
      read.push(line);
      if (read.length === 2) resolve(read);
    });
    lines.once('close', () => resolve(read));
  });
}
