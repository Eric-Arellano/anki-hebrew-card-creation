// `npm run self-update`: pulls the latest code and rebuilds, run by hand or daily by launchd. It
// does nothing unless upstream has new commits, so a quiet day costs one `git fetch`. Every step
// stops the whole run on failure, and the server is restarted only after all of them succeed: a
// broken git, a conflict or a failed build leaves the running app as it was. `git pull --ff-only`
// never merges or rewrites local work.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { needsIndexRebuild } from '#lib/server/self-update.ts';

const run = promisify(execFile);

async function output(command: string, args: string[]): Promise<string> {
  const { stdout } = await run(command, args);
  return stdout.trim();
}

async function step(label: string, command: string, args: string[]): Promise<void> {
  console.log(`${label}...`);
  await run(command, args);
}

await run('git', ['fetch', '--quiet']);
const before = await output('git', ['rev-parse', 'HEAD']);
if (before === (await output('git', ['rev-parse', '@{upstream}']))) {
  console.log('Up to date.');
  process.exit(0);
}

await step('Pulling', 'git', ['pull', '--ff-only', '--quiet']);
const changed = (await output('git', ['diff', '--name-only', before, 'HEAD'])).split('\n');
await step('Installing', 'npm', ['ci']);
await step('Building', 'npm', ['run', 'build']);
if (needsIndexRebuild(changed)) await step('Reindexing', 'npm', ['run', 'build-index']);
await step('Restarting', 'npm', ['run', 'launch-agent', 'restart']);
console.log('Updated.');
