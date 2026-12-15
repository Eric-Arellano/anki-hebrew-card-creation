// `pnpm run self-update`: pulls the latest code and rebuilds, run by hand or daily by launchd. Not
// `pnpm self-update`, which is pnpm's own command for updating pnpm itself. It does nothing unless
// upstream has new commits, so a quiet day costs one `git fetch`. Every step stops the whole run on
// failure, and the server is restarted only after all of them succeed: a broken git, a conflict or
// a failed build leaves the running app as it was. The build goes into `build-next/` and replaces
// `build/` only once it is complete, so a crash can't leave `build/` half-written for launchd to
// restart from. `git pull --ff-only` never merges or rewrites local work.
import { execFile } from 'node:child_process';
import { rename, rm } from 'node:fs/promises';
import { promisify } from 'node:util';
import { needsIndexRebuild } from '#lib/server/self-update.ts';

const run = promisify(execFile);
const nextBuild = 'build-next';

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

await run('git', ['fetch', '--quiet']);
const before = await output('git', ['rev-parse', 'HEAD']);
if (before === (await output('git', ['rev-parse', '@{upstream}']))) {
  console.log('Up to date.');
  process.exit(0);
}

await step('Pulling', 'git', ['pull', '--ff-only', '--quiet']);
const changed = (await output('git', ['diff', '--name-only', before, 'HEAD'])).split('\n');
await step('Installing', 'pnpm', ['install', '--frozen-lockfile']);
await rm(nextBuild, { recursive: true, force: true });
await step('Building', 'pnpm', ['run', 'build'], { ...process.env, BUILD_DIR: nextBuild });
if (needsIndexRebuild(changed))
  await step('Reindexing', 'pnpm', ['--workspace-root', 'run', 'build-index']);
await rm('build', { recursive: true, force: true });
await rename(nextBuild, 'build');
await step('Restarting', 'pnpm', ['run', 'launch-agent', 'restart']);
console.log('Updated.');
