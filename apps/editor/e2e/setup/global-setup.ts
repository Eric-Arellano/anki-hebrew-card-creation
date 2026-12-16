// What every worker shares: the browser container, the editor built once, and the fixture
// dictionary's index. Each lands in a folder of its own, so concurrent runs never share one. The
// workers read where through the environment, which they inherit from this process.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFile, mkdir, mkdtemp, rm, utimes } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { dictionaryPaths } from '@anki-hebrew/dictionary/paths.ts';
import { buildFixtureIndex } from '@anki-hebrew/dictionary/testing/dictionary-index.ts';
import type { Dictionary } from '../lib/test.ts';
import { startBrowserContainer } from './browser-container.ts';
import { withLock } from './lock.ts';

const run = promisify(execFile);
const EDITOR = fileURLToPath(new URL('../..', import.meta.url));

export default async function globalSetup(): Promise<() => Promise<void>> {
  const [browser, build, index] = await Promise.all([
    startBrowserContainer(),
    buildEditor(),
    buildFixtureIndex(),
  ]);
  process.env.SCREENSHOTS_BROWSER = browser;
  process.env.SCREENSHOTS_EDITOR = build;
  process.env.SCREENSHOTS_DICTIONARIES = JSON.stringify(await dictionaries(index.directory));
  return async () => {
    await rm(build, { recursive: true, force: true });
    index.remove();
  };
}

/** A folder laid out like `data/` for each `Dictionary`, inside `indexed` so its removal takes all. */
async function dictionaries(indexed: string): Promise<Record<Dictionary, string>> {
  const changed = join(indexed, 'changed');
  const notIndexed = join(indexed, 'not-indexed');
  await Promise.all([mkdir(changed), mkdir(notIndexed)]);
  const [from, to] = [dictionaryPaths(indexed), dictionaryPaths(changed)];
  await Promise.all([copyFile(from.source, to.source), copyFile(from.index, to.index)]);
  // The index notes the source's size and time, so a source with another time is a new download.
  await utimes(to.source, 0, 0);
  return { indexed, 'changed since indexed': changed, 'not indexed': notIndexed };
}

/** The production build, as a learner runs it. */
async function buildEditor(): Promise<string> {
  // In the worktree, since the build finds a dependency by walking up to the root's `node_modules`
  // (`publicHoistPattern` in `pnpm-workspace.yaml`).
  const build = await mkdtemp(join(EDITOR, '.svelte-kit', 'screenshots-'));
  // Every build in a worktree passes through its `.svelte-kit/output`, so two at once would mix.
  const worktree = createHash('sha256').update(EDITOR).digest('hex').slice(0, 12);
  await withLock(`anki-hebrew-editor-build-${worktree}.lock`, async () => {
    try {
      await run('vite', ['build'], { cwd: EDITOR, env: { ...process.env, BUILD_DIR: build } });
    } catch (error) {
      const { stdout, stderr } = error as { stdout?: string; stderr?: string };
      throw new Error(`The editor didn't build.\n${stdout ?? ''}${stderr ?? ''}`);
    }
  });
  return build;
}
