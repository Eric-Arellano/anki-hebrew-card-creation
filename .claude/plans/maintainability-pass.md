# Maintainability pass

## Context

A sprint of structural work just landed. The pnpm monorepo (#193–#200) moved every file into
`apps/` and `packages/`, and the sandbox Anki (#176–#203) gave the editor a throwaway collection
with recorded Claude replies. Next come `screenshot-tests.md`, then `text-to-speech-fallback.md`
and `meanings-from-wiktionary.md`. Before those start, this pass looked for bugs the earlier work
missed, and for drift the moves left.

The structure held up:
- Every boundary in AGENTS.md holds. No browser code imports `server/`, and `anki`, `claude` and
  `hebrew` import none of ours.
- No export is dead.
- The tests cover the editor broadly.

So this pass adds tests only where a bug shows the suite missed something.

### Bugs found

- **Suggest meanings with Claude says Claude answered before it was asked.** In
  `ClaudeVerbMeanings.svelte`, the status line's last branch, `{:else if !offersChanges}`, is also
  true while `status` is `idle`. On every verb with a word and a meaning or a picked entry, and
  after Dismiss, the line under the button reads "Claude would keep the meanings and prepositions
  as they are, with a note." #121 had an `idle` branch with a line of help. #165 moved that help
  into the tooltip and dropped the branch. No test covers the idle state once nothing blocks the
  button.
- **Opening a note whose Images names one file twice breaks the editor.** `splitImages` keeps a
  repeated name, and `ImagesInput.svelte` keys its `{#each}` by `image.filename`. Svelte 5.59
  throws `each_key_duplicate` on a repeated key in production builds, not only in dev. Anki's own
  editor can leave one pasted image twice in a field. A variant prompt's images go through the
  same component.
- **Choosing a verb meaning's preposition restarts the same-meaning search.** `sameMeaningSearch`
  in `CardEditor.svelte` reads `meanings.length` synchronously. `meanings` is a new array whenever
  any meaning changes, its preposition included. So the "Your deck has other words for this
  English" notice vanishes for the 300 ms pause and a request, and Anki gets the same search
  again. `DeckCheck.svelte` already avoids this by reading only its query string synchronously.
- **`pnpm run self-update` never retries a run that failed after pulling.**
  `scripts/self-update.ts` compares `HEAD` with `@{upstream}`. If the install, build or reindex
  fails, for example on a 4 AM network blip, `HEAD` is already at upstream. The next day's run
  says "Up to date.", and the app stays on its old build until another commit lands. That later
  run diffs only the new commits, so a reindex the failed commits needed is skipped for good, and
  lookups then fail with "Run pnpm build-index", which a learner can't act on.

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
  `toDefectiveKey`) and roots that `formatRoot` writes. `needsIndexRebuild` watches only
  `packages/dictionary/`. Every past change to those functions bumped `INDEX_SCHEMA_VERSION`, but
  that constant now lives in another package, and nothing beside the key functions says to bump
  it.
- `ClaudeStatus.svelte` and `ConnectionStatus.svelte` are the header's two components, but they
  sit beside `CardEditor`. AGENTS.md keeps only a section of one component there.

## Decisions

- **Fix a bug before the screenshot gate captures it.** PR 1 lands before `screenshot-tests.md`
  commits its first images. Otherwise the gate records the wrong Suggest meanings line as correct.
- **A loaded note keeps a repeated image.** `from-note.ts` loads every value "as the note holds
  it, right or wrong". So `ImagesInput` keys each image by identity, as `MeaningsInput` and
  `ExamplesInput` key their rows.
  *Rejected: dropping the repeat in `draftFromNote`, because the next save would then change
  Images without the human touching it.*
- **Self-update compares upstream with the commit the running build came from**, not with `HEAD`.
  That commit is recorded in `build/` only once a run finishes, restart included. A failed run
  then runs again the next day, and the changed files are diffed from that commit, so no reindex
  is skipped. With no record, as on the first run after this lands, it builds and reindexes.
- **`needsIndexRebuild` watches `packages/hebrew/src/` too**, since its functions shape the
  index's keys and roots. A reindex takes a few seconds, and that package rarely changes.
- **The header gets a folder**, `components/header/`, as AGENTS.md's rule asks. It also lines the
  folders up with `screenshot-tests.md`'s spec for each section.
- **The card's Claude modules get a folder, `packages/card/src/ai/`.** It is named like the
  editor's `server/ai/`, and each file is named for the feature it serves: `requests.ts`,
  `suggest.ts` and `verb-meanings.ts`. Decided on 2026-12-14.
- **`CardEditor` keeps the draft and the session state.** The header, Meanings and Media become
  section components of their own. Decided on 2026-12-14.
  - The Word section stays. Its pick feeds Meanings, Grammar and Hints, so as a component it would
    mostly pass props through.
  - Grammar and the field-group sections already render through `GrammarInputs` and `FieldGroup`.
  - It lands before `meanings-from-wiktionary.md`, whose definitions list goes in the Meanings
    section.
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

## PR 1: Three editor bugs the tests missed

Each fix lands with a test that fails before it.

- **Suggest meanings:** in `ClaudeVerbMeanings.svelte`, the last branch becomes
  `{:else if status.kind === 'proposed' && !offersChanges}`, so nothing shows under the button
  until Claude answers. The test goes in `CardEditor.verb-meanings.test.ts`: with a verb, a
  meaning and nothing blocking, the status line is blank, and blank again after Dismiss.
- **Repeated image:** in `ImagesInput.svelte`, use `{#each images as image, index (image)}`. The
  test goes in `CardEditor.images.test.ts`: open `kelevNote({ Images: … })` naming one file
  twice. The editor shows both images, and removing one leaves the other.
- **Same-meaning search:** `sameMeaningSearch` in `CardEditor.svelte` reads only
  `sameMeaningQuery` and a `hasMeaning` boolean synchronously. The test goes in
  `CardEditor.test.ts`, beside the same-meaning tests there: once a same-meaning note is found
  for a verb's meaning, choosing a preposition keeps the notice on screen, with no second request
  to `/api/anki/same-meaning`.

## PR 2: Self-update retries a failed run

- A pure function in `apps/editor/src/lib/server/self-update.ts` decides what to do, from the
  recorded commit, `HEAD` and upstream:
  - nothing, when the recorded commit is upstream;
  - otherwise, whether to pull (only when `HEAD` is behind), and which range to diff for
    `needsIndexRebuild`;
  - a full reindex when there is no record, or the recorded commit isn't in git's history, as
    after a rewritten upstream.
- `scripts/self-update.ts` follows that decision. As its last step, after the restart succeeds, it
  writes `HEAD` into `build/`. A run that fails before the swap leaves the old build and its
  record. A run that fails after the swap leaves a build with no record, which the next run
  rebuilds.
- `needsIndexRebuild` also matches `packages/hebrew/src/`.
- README's "Keep it running" says a failed update runs again the next day.
- Tests: the decision function's cases, and `needsIndexRebuild` for a change in `packages/hebrew`.

## PR 3: The card's Claude modules in a folder of their own

A pure move: a reviewer reads every change as moved or renamed.

- In `packages/card/src/`, `claude-requests.ts` becomes `ai/requests.ts`, `suggestions.ts`
  becomes `ai/suggest.ts`, and `verb-meaning-suggestions.ts` becomes `ai/verb-meanings.ts`. Each
  test moves with its file.
- Update the importers, about 20 across `apps/editor/` and `packages/card/`, `evals/` included.
- AGENTS.md's "Where code goes" names `ai/` for `card`, beside `parts-of-speech/` and `checks/`:
  what Claude is asked, and how its answers fill the inputs.
- After the move, `git grep` for `claude-requests`, `verb-meaning-suggestions` and
  `card/suggestions` finds nothing.

## PR 4: `CardEditor`'s sections as components

- `CardEditor.svelte` keeps the draft, the picked entry, the lookups and the save wiring. It lays
  out the sections in order.
- `header/Header.svelte`: the title, Start a new word, and the statuses.
  `ClaudeStatus.svelte` and `ConnectionStatus.svelte` move into `header/` beside it.
- `meanings/MeaningsSection.svelte`: `PrepositionHelp`, `MeaningsInput` and `ClaudeVerbMeanings`.
  It takes the bindable meanings, the held ones, the prepositions, the verb-meanings request
  while Claude is ready, and `onclaudeoff`.
- `media/MediaSection.svelte`: Images with its search links and No image, and `AudioInputs`. It
  takes the bindable media, the held media, the meanings, and the word's and the past's
  spellings.
- Each section component renders its own `Section`, title included.
- The tests don't change. No test imports these components; all of them drive `CardEditor`.

## PR 5: What the moves left behind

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
- **`screenshot-tests.md` gains:**
  - an **Open:** for its PR 1. Dependabot bumps `@playwright/test` but not the container's
    digest, which is pinned to that version. Either Dependabot ignores the package, or a check
    fails when the two disagree.
  - a note that it starts after this plan's PR 1.
- **Dependabot:** a weekly `uv` entry in `.github/dependabot.yml` for `/apps/addon`, with its minor
  and patch updates grouped, as the npm entry groups them, and `anki` ignored.

## Verification

- For each PR, run `pnpm lint && pnpm check && pnpm test`, and run `svelte-autofixer` on each
  Svelte file touched until it reports nothing.
- PR 1: each new test fails before its fix and passes after. Then check by hand in the sandbox:
  - `pnpm sandbox claude-verb-meanings-lishmor`: a verb with a meaning shows nothing under Suggest
    meanings with Claude. Click it, then Dismiss, and the line is blank again.
  - `pnpm sandbox same-meaning`: choose Verb and give it the meaning "car". Then choose a
    preposition, and the notice about מכונית and אוטו stays on screen.
- PR 2: in a scratch clone with `data/` linked in and no launch agent installed, run
  `pnpm run self-update` twice. The first run fails at Restarting, since nothing is installed. The
  second run builds again rather than printing "Up to date."
- PR 3: the tests pass with no change beyond their imports, and `pnpm build` bundles the moved
  modules.
- PR 4: the `CardEditor.*.test.ts` files pass unchanged. In `pnpm sandbox`, the header, Meanings
  and Media look and behave as before, at desktop and phone widths.
- PR 5: `git grep` for `ppnpm`, `apps/editor/src/lib/note-type.ts` and `` `addon/src`` finds
  nothing. After merging, the repo's Dependabot page lists `/apps/addon` under uv.
- Before each commit, read `git status` and the diff for secrets, absolute home paths and anything
  from `data/`.
