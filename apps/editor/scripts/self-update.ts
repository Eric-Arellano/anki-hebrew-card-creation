// `pnpm run self-update`: pulls the latest code and rebuilds, run by hand or daily by launchd. Not
// `pnpm self-update`, which is pnpm's own command for updating pnpm itself. It does nothing unless
// `HEAD` differs from the commit the running build came from, so a quiet day costs one `git fetch`.
// Every step stops the whole run on failure, and the server is restarted only after all of them
// succeed: a broken git, a conflict or a failed build leaves the running app as it was. The build
// goes into `build-next/` and replaces `build/` only once it is complete, so a crash can't leave
// `build/` half-written for launchd to restart from. `git pull --ff-only` never merges or rewrites
// local work.
//
// The commit is recorded in `build/` last, after the restart succeeds. A run that fails anywhere
// before then, even after pulling, runs again the next day. One that fails after the swap leaves
// a build with no record, which the next run rebuilds and reindexes in full.
import { execFile } from 'node:child_process';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { needsIndexRebuild, planUpdate } from '#lib/server/self-update.ts';

const run = promisify(execFile);
const nextBuild = 'build-next';
const builtFrom = 'build/built-from';

async function output(command: string, args: string[]): Promise<string> {
  const { stdout } = await run(command, args);
  return stdout.trim();
}

async function step(
  label: string,
  command: string,
  args: string[],
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  console.log(`${label}...`);
  await run(command, args, { env });
}

/** The recorded commit, or null with no record or one git doesn't know, as after a rewritten
 * upstream. */
async function readBuiltFrom(): Promise<string | null> {
  try {
    const recorded = (await readFile(builtFrom, 'utf8')).trim();
    return await output('git', ['rev-parse', '--verify', '--quiet', `${recorded}^{commit}`]);
  } catch {
    return null;
  }
}

// A rebuild with HEAD already at upstream would otherwise build uncommitted edits and record HEAD
// as their source.
if ((await output('git', ['status', '--porcelain', '--untracked-files=no'])) !== '') {
  console.error('Stopped: this folder has local edits. Commit or discard them, then run again.');
  process.exit(1);
}

await run('git', ['fetch', '--quiet']);
if (
  (await output('git', ['rev-parse', 'HEAD'])) !==
  (await output('git', ['rev-parse', '@{upstream}']))
)
  await step('Pulling', 'git', ['pull', '--ff-only', '--quiet']);

const head = await output('git', ['rev-parse', 'HEAD']);
const update = planUpdate(await readBuiltFrom(), head);
if (update.kind === 'up-to-date') {
  console.log('Up to date.');
  process.exit(0);
}

const reindex =
  update.since === null ||
  needsIndexRebuild((await output('git', ['diff', '--name-only', update.since, head])).split('\n'));
await step('Installing', 'pnpm', ['install', '--frozen-lockfile']);
await rm(nextBuild, { recursive: true, force: true });
await step('Building', 'pnpm', ['run', 'build'], { ...process.env, BUILD_DIR: nextBuild });
if (reindex) await step('Reindexing', 'pnpm', ['--workspace-root', 'run', 'build-index']);
await rm('build', { recursive: true, force: true });
await rename(nextBuild, 'build');
await step('Restarting', 'pnpm', ['run', 'launch-agent', 'restart']);
await writeFile(builtFrom, `${head}\n`);
console.log('Updated.');
