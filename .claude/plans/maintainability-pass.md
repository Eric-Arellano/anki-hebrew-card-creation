# Maintainability pass

## Context

A sprint of structural work just landed. The pnpm monorepo (#193–#200) moved every file into
`apps/` and `packages/`, and the sandbox Anki (#176–#203) gave the editor a throwaway collection
with recorded Claude replies. Next come the rest of `screenshot-tests.md`, then
`text-to-speech-fallback.md` and `meanings-from-wiktionary.md`. Before those start, this pass
looked for bugs the earlier work missed, and for drift the moves left.

The structure held up:
- Every boundary in AGENTS.md holds. No browser code imports `server/`, and `anki`, `claude` and
  `hebrew` import none of ours.
- No export is dead.
- The tests cover the editor broadly.

So this pass adds tests only where a bug shows the suite missed something. Three editor bugs,
and a self-update that never retried a failed run, are already fixed that way, each with a test
that failed before its fix.

### Drift the moves left

- `packages/anki/src/client.ts` names `addon/src/hebrew_editor/sandbox/server.py`, which is now
  under `apps/`.
- `apps/editor/src/lib/media/attach.ts` holds an orphaned doc comment, "The form a recording
  says…". It was left behind when `RecordedForm` moved to `packages/card/src/attachments.ts`.
- `self-update.test.ts` gives `apps/editor/src/lib/card/fill.ts` as an unrelated file, a path that
  doesn't exist.
- `screenshot-tests.md` says `ppnpm` three times, and `listening-feed.md` once. An npm → pnpm
  replace ran twice.
- `editor-messages-and-help.md` names `apps/editor/src/lib/note-type.ts`, now
  `packages/anki/src/note-type.ts`. It also says the sandbox never calls Claude, which #202 made
  untrue. Its "A card with Claude" step can now walk Claude's notices through the recorded replies,
  and needs the real API only for a word without a recording.
- `learner-onboarding.md` names `hebrew/letters.ts`, now `packages/hebrew/src/letters.ts`.
- The index stores keys that `packages/hebrew/src/normalize.ts` builds (`toLookupKey`,
  `toDefectiveKey`) and roots that `formatRoot` writes. `needsIndexRebuild` now reindexes when
  `packages/hebrew/src/` changes, but every past change to those functions also bumped
  `INDEX_SCHEMA_VERSION`, which lives in `packages/dictionary`, and nothing beside the key
  functions says to bump it.

## Decisions

- **Dependabot updates the Python project too, except `anki`.** Until now it covered only npm and
  GitHub Actions, so pytest, ruff and ty never moved. `anki` stays pinned by hand, because
  `pyproject.toml` pins it to the Anki version I run. Decided on 2026-12-14.
- **No migration for launch-agent installs from before #193.** None exists, so the README gets no
  one-time step. Decided on 2026-12-14.
- Considered, not done:
  - **One plain-text guard for Claude's output.** `isOneLineWithoutTags` in `check.ts` and
    `isPlainLine` in `plain-text.ts` differ on `&` on purpose: a check's rewrite is only shown,
    never saved as HTML.
  - **Guarding `AudioInput`'s auto-attach from Downloads against a file attached by hand
    mid-fetch.** The window is one local fetch.
  - **Messages that name a file, AnkiConnect or `ANTHROPIC_API_KEY`.** Those belong to
    `editor-messages-and-help.md`, `anki-addon.md` and `learner-onboarding.md`.
  - **More tests across the board.** Coverage is broad, and each gap this pass found gets its test
    with its fix.

## PR 1: What the moves left behind

A reviewer reads every change here as moved, or said more exactly, except the Dependabot entry.

- **Comments:**
  - fix the sandbox path in `client.ts`;
  - delete the orphaned comment in `attach.ts`;
  - give a real path as the unrelated file in `self-update.test.ts`;
  - on `toLookupKey`, and in `INDEX_SCHEMA_VERSION`'s comment, say that a change to how
    `packages/hebrew` builds a key or a root means bumping the version.
- **Plans:**
  - change `ppnpm` to `pnpm`;
  - fix the paths in `editor-messages-and-help.md` and `learner-onboarding.md`;
  - change `editor-messages-and-help.md`'s "A card with Claude" step to use the sandbox's recorded
    replies, with the real API only for a word without one.
- **`screenshot-tests.md` gains an Open:** Dependabot bumps `@playwright/test` but not the
  gate's container digest, which is pinned to that version. Either Dependabot ignores the
  package, or a check fails when the two disagree.
- **Dependabot:** a weekly `uv` entry in `.github/dependabot.yml` for `/apps/addon`, with its minor
  and patch updates grouped, as the npm entry groups them, and `anki` ignored.

## Verification

- For each PR, run `pnpm lint && pnpm check && pnpm test`, and run `svelte-autofixer` on each
  Svelte file touched until it reports nothing.
- PR 1: `git grep` for `ppnpm`, `apps/editor/src/lib/note-type.ts` and `` `addon/src`` finds
  nothing. After merging, the repo's Dependabot page lists `/apps/addon` under uv.
- Before each commit, read `git status` and the diff for secrets, absolute home paths and anything
  from `data/`.
