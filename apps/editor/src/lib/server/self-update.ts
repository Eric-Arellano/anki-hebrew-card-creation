// What `scripts/self-update.ts` decides from git's output, kept pure so it can be tested.

export type Update =
  | { readonly kind: 'up-to-date' }
  /** `since` is the commit the running build came from, or null to reindex regardless. */
  | { readonly kind: 'rebuild'; readonly since: string | null };

/** `built` is the commit recorded once a run finished, or null with no record or one git doesn't
 * know. Comparing it with `HEAD`, not `HEAD` with upstream, is what makes a run that failed after
 * pulling run again the next day, diffing from the last build so no reindex is skipped. */
export function planUpdate(built: string | null, head: string): Update {
  if (built === head) return { kind: 'up-to-date' };
  return { kind: 'rebuild', since: built };
}

/** The dictionary index is rebuilt by streaming the whole dictionary, so only do it when the code
 * that builds or reads it changed. That includes `packages/hebrew/src/`, whose functions build the
 * index's keys and roots. Git names each file from the repo's root. */
export function needsIndexRebuild(changedFiles: readonly string[]): boolean {
  return changedFiles.some(
    (file) =>
      file.startsWith('packages/dictionary/src/') ||
      file.startsWith('packages/hebrew/src/') ||
      file === 'packages/dictionary/scripts/build-index.ts',
  );
}
