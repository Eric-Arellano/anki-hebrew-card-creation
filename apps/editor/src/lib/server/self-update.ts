// What `scripts/self-update.ts` decides from git's output, kept pure so it can be tested.

/** The dictionary index is rebuilt by streaming the whole dictionary, so only do it when the code
 * that builds or reads it changed. Git names each file from the repo's root. */
export function needsIndexRebuild(changedFiles: readonly string[]): boolean {
  return changedFiles.some(
    (file) =>
      file.startsWith('apps/editor/src/lib/server/dictionary/') ||
      file === 'apps/editor/scripts/build-index.ts',
  );
}
