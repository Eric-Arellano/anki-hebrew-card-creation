# Maintainability pass on the TypeScript, after the meanings revamp and the site

## Context

The meanings revamp and the learner site moved a lot of code. This pass keeps the TypeScript and
Svelte healthy before more features land. Only PR 4 changes behaviour, and Python is left alone.

The structure held up. Every import boundary in `AGENTS.md` holds, and the names are good. What needs
work is a few files that grew to hold several subjects.

### Files that hold several subjects

| File | Lines | What it mixes |
| --- | --- | --- |
| `apps/editor/evals/claude/cases.ts` | 1130 | the cases for three different questions to Claude |
| `components/save/SaveBar.svelte` | 548 | saving, Claude's check, what blocks a save, the review, the buttons |
| `components/CardEditor.svelte` | 477 | the draft and its layout, plus picking an entry and showing variants |

## Decisions

- **Every PR but the last leaves the editor as it is.** The screenshots don't change. A PR that moves code
  changes no test beyond its imports and the file it sits in.
- **This plan lands before "Rename "verb meanings" to "meanings""** in `claude-suggests-meanings.md`,
  which then renames files in their final places. PR 3 touches the files it renames.
- **A test takes a dictionary entry from the lookup**, through `realEntry` in
  `packages/dictionary/src/testing/real-entries.ts`, and changes it only where no real entry has the
  case. `fixture-candidates.ts` beside it lists the entries to choose from.
- **A file is split by subject, not by length.** `prefill.ts`, `ai/verb-meanings.ts` in `card`, and
  `source.ts` are long, but each does one thing.
- **The Word section stays in `CardEditor`**, as decided on 2026-12-14. Its pick still feeds
  Meanings, Grammar and Hints, so as a component it would mostly pass props through.
- **State that outgrows a component goes in a `.svelte.ts` file.** Claude's check in the save bar is
  the first. Its rules are when to reuse an answer, when to abort, and when an answer is out of date.
  They decide what gets billed, and today only whole-page tests reach them.
  *Rejected: a component that owns the check, because the save bar's buttons and shortcut also wait
  for its answer.*
- **A Svelte file's header comment goes above every import, with a blank line after it.** Without the
  blank line, Biome takes the header for the next import's own comment and moves the two together.
  Write one only for what the code can't say.
- **Open:** whether to drop two rules in `packages/dictionary/src/source.ts` that no entry in the
  dictionary reaches, so no test on real data can check them. `asTemplateSpells` takes the longest of
  several spellings that fit a form, and never finds more than one. `isFormEntry` reads the second
  argument of a `head` template alone, and no other template's ever ends in "form".
- Considered, not done:
  - **Sharing the row pairing in `ExamplesInput` and `MeaningsInput`.** There are two copies of about
    ten lines, and `pairRows` already holds the hard part.
  - **Sharing the tests' `fetch` guard**, which `anki`, `claude` and the editor each have. The
    `tests/` package would need vitest as a dependency.
  - **Tidying `launch-agent.ts`, `self-update.ts` and the rest of `server/`.** "Retire the Node
    server" in `anki-addon.md` deletes them.
  - **One plain-text guard for Claude's output.** The two differ on `&` on purpose, as the last pass
    found.

## PR 1: Split the save bar

`SaveBar.svelte` keeps what a save is doing, the buttons and the shortcut. The rest moves out:

- **What blocks a save becomes one type**, with a case each for Anki being checked, a problem in
  Anki, an untouched card, inputs still needed, and nothing to save. Today the markup finds the last
  by comparing the message's text, and "Still needed" is written twice.
- **The sentences**, such as "three cards: Reading, Production, and Listening", go in a `src/lib/`
  file beside the blocker's, with unit tests.
- **Which cards a save adds** goes in `packages/anki/src/card-types.ts`, beside `cardsMadeBy`.
- **`save/SaveReview.svelte`** shows what a save will change and make. "The review step shows the
  cards" in `card-preview.md` builds on it.
- **`ai/note-check.svelte.ts`** holds Claude's check. Unit tests cover reusing an answer, aborting,
  and an answer that is out of date. `afterFailure` in `ai/ask.ts` already gives what a failed check
  shows, and any change in Claude's access.
- **Storing the attachments** goes in `api/anki.ts`, beside `storeMedia`.

## PR 2: Move `CardEditor`'s logic into `card`

`CardEditor` keeps the draft, the lookups and the layout. Two pieces of logic that only whole-page
tests reach become pure modules with unit tests:

- `packages/card/src/entry-pick.ts`: picking an entry, undoing the pick, and typing another word
  after it.
- `packages/card/src/variants.ts`: which fields a variant has, and how many variants a card already
  uses.

## PR 3: Split the evals by question

- `cases.ts` and the graders in `run.ts` become a folder each for the check, suggestions and verb
  meanings, holding `cases.ts` and `grade.ts`. The builders the cases share get a file.
- `run.ts` stays where it is and keeps the runner alone. `.claude/settings.json` asks before it runs
  by matching its path, and that guardrail must keep working.
- A grader takes Claude's answer rather than asking for it, so tests can grade the recorded replies in
  `tests/fixtures/claude/`. Until now, only a billed run could show a grader was wrong.

## PR 4: Tell Claude's check where Meanings come from

The prompt in `apps/editor/src/lib/ai/check.ts` says the learner "wrote the Meanings in their own
words". That is no longer true of Wiktionary's definitions, or of Claude's wording, so Claude may
judge either as the learner's mistake.

- Say that a meaning may be the learner's, Wiktionary's or Claude's.
- Add eval cases for clean notes whose Meanings are Wiktionary's definitions as they stand.
- Run `pnpm eval check` before and after, once I've said yes to the cost.

## Verification

- For each PR, run `pnpm lint && pnpm check && pnpm test`.
- For PRs 1 and 2, also run `pnpm test:screenshots`, which has to pass with no image rewritten,
  and run `svelte-autofixer` on each Svelte file written until it reports nothing.
- PR 1: in `pnpm sandbox`, add a word, edit it, check it, change it after the check, and save it.
- PR 3: `pnpm eval` with no arguments still prints its usage, which costs nothing. Ask before a billed
  run.
