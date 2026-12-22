# Maintainability pass on the TypeScript, after the meanings revamp and the site

## Context

The meanings revamp and the learner site moved a lot of code. This pass keeps the TypeScript and
Svelte healthy before more features land. Only PR 10 changes behaviour, and Python is left alone.

The structure held up. Every import boundary in `AGENTS.md` holds, the names are good, and one
export is dead. What needs work is a few files that grew to hold several subjects, a few patterns
copied three or more times, and tests that say less than they seem to.

### Files that hold several subjects

| File | Lines | What it mixes |
| --- | --- | --- |
| `apps/editor/evals/claude/cases.ts` | 1134 | the cases for three different questions to Claude |
| `components/CardEditor.harness.ts` | 584 | dictionary entries, a stub server, and what drives the page |
| `components/save/SaveBar.svelte` | 554 | saving, Claude's check, what blocks a save, the review, the buttons |
| `packages/card/src/meanings.ts` | 498 | a line, the list, Claude's wording, separating lines, Anki's HTML |
| `components/CardEditor.svelte` | 476 | the draft and its layout, plus picking an entry and showing variants |

### Test entries that aren't the lookup's

Five test files hold 14 hand-copied `DictionaryCandidate`s, most under a comment like "As the lookup
answers for the fixture dictionary". Compared with what `lookUp` answers, leaving out ids, four are
the same, nine differ, and one is a word the fixture leaves out, as its comment says. For example:

- דיבר has the preposition `עם` in `links.test.ts` and `ai/verb-meanings.test.ts`, and none in the
  lookup.
- כלב has no gender or forms in those two files, and is defined as "dog" where Wiktionary's
  definition runs to 24 words.
- גדול and ישראלי are each missing definitions.

### Rules no test checks

To measure the tests, each comparison, condition, `filter`, `trim` and sort in the packages was
broken in turn, in a scratch copy, and that package's own tests were run.

| Package | Breaks caught |
| --- | --- |
| `card` | 502 of 539 |
| `hebrew` | 54 of 66 |
| `dictionary` | 141 of 176 |
| `anki` | 45 of 47 |
| `claude` | 22 of 23 |

Some of the rest change nothing a test could see. PR 3 lists the ones that break a rule the code
documents.

## Decisions

- **Every PR but the last leaves the editor as it is.** The screenshots don't change. A PR that moves code
  changes no test beyond its imports and the file it sits in.
- **The tests come first**, so the later PRs move code that is already checked.
- **This plan lands before "Rename "verb meanings" to "meanings""** in `claude-suggests-meanings.md`,
  which then renames files in their final places. PRs 4, 5, 6 and 9 touch the files it renames.
- **A file is split by subject, not by length.** `prefill.ts`, `ai/verb-meanings.ts` in `card`, and
  `source.ts` are long, but each does one thing.
- **The Word section stays in `CardEditor`**, as decided on 2026-12-14. Its pick still feeds
  Meanings, Grammar and Hints, so as a component it would mostly pass props through.
- **State that outgrows a component goes in a `.svelte.ts` file.** Claude's check in the save bar is
  the first. Its rules are when to reuse an answer, when to abort, and when an answer is out of date.
  They decide what gets billed, and today only whole-page tests reach them.
  *Rejected: a component that owns the check, because the save bar's buttons and shortcut also wait
  for its answer.*
- Considered, not done:
  - **Sharing the row pairing in `ExamplesInput` and `MeaningsInput`.** There are two copies of about
    ten lines, and `pairRows` already holds the hard part.
  - **Sharing the tests' `fetch` guard**, which `anki`, `claude` and the editor each have. The
    `tests/` package would need vitest as a dependency.
  - **Tidying `launch-agent.ts`, `self-update.ts` and the rest of `server/`.** "Retire the Node
    server" in `anki-addon.md` deletes them.
  - **One plain-text guard for Claude's output.** The two differ on `&` on purpose, as the last pass
    found.

## PR 1: Let Biome sort the Svelte files' imports

`biome.json` turns `organizeImports` off for Svelte, and has since the first scaffold. Biome now
sorts all 22 files that are out of order.

- First put the header comments of `MeaningsInput.svelte` and `AudioInputs.svelte` above every import,
  with a blank line after them, as the `.ts` files have. Without the blank line, Biome takes a header
  for the next import's own comment and moves the two together.
- Delete the override, then run `pnpm format`.

## PR 2: Take the tests' dictionary entries from the lookup

- `tests/fixtures/dictionary/candidates.json` holds what `lookUp` answers for each entry the tests
  use. A script in `packages/dictionary/` writes it from the fixture dictionary, then formats it with
  Biome.
- A test in `dictionary` fails once the file no longer matches `lookUp`.
- The 14 copies go, and the tests read the file. Expectations change where a copy was wrong. A test
  that needs a verb with a preposition uses חיכה, which has one.
- Copy the line for הלך from `data/` into the fixture dictionary, so that its entry comes from the
  lookup too. Update the README beside the fixture.

## PR 3: Test the rules nothing checks

Each was confirmed by breaking it and seeing its package's tests pass. A test goes beside the
module, on real words. A dictionary rule that needs an entry the fixture lacks takes its line from
`data/`, found with `grep`. If no real entry reaches a rule, raise whether the rule should go.

- `card`:
  - `ai/verb-meanings.ts`: Claude's combined meaning takes in no definition when the line it lands
    on was edited, or has another preposition. A meaning already in the list is offered again only
    with another preposition.
  - `meanings.ts`: among the lines made from one definition, only the lines Claude worded compete to
    offer the swap.
  - `prefill.ts`: a note with a blank infinitive takes the entry's, and a note with a different one
    is offered it.
  - `checks/recording.ts`: a spelling with exactly two readings gets the caution. The file's own
    example, שקט, is one.
- `hebrew`, in `usage.ts`: ל־ק־ח drops its ל as a first נ drops, and a root that starts with another
  letter doesn't. Ranges found out of order are sorted, and touching ones are joined.
- `dictionary`:
  - `source-forms.ts`: only the rows with the infinitive's tags count as infinitives.
  - `source.ts`: of several template spellings that fit a form, the longest wins. A `head` template
    marks a form entry only by its own argument.
  - `readings.ts`: a spelling that only leaves out the title's ו or י is not a reading of it.

## PR 4: Split the component tests' harness

- `CardEditor.harness.ts` becomes `components/testing/`, named like the packages' `testing/`:
  - `stub-server.ts`: the mocks, the replies, and what the editor asked for;
  - `editor-page.ts`: what fills in, clicks and reads the page.
- Helpers that several test files each define move there:
  - picking an entry (three copies);
  - finding the save bar (three);
  - rendering without a key (two);
  - reading the meanings' inputs (two);
  - finding the audio widget (two);
  - the blank drop and the PNG (two).
- `CardEditor.test.ts` holds 39 tests on many topics. Its variants, and its notices about other words
  for the same English, become `CardEditor.variants.test.ts` and `CardEditor.same-meaning.test.ts`.

## PR 5: Split `meanings.ts` by subject

`packages/card/src/meanings.ts` becomes a folder. Every file but `rare-senses.ts` imports `line.ts`.
Beyond that, `list.ts` imports `rare-senses.ts` and `html.ts` imports a type from `complete.ts`, so
there is no cycle.

- `meanings/line.ts`: what a line is, its preposition, and whether it is on the card.
- `meanings/rare-senses.ts`: which meanings start checked.
- `meanings/list.ts`: offering, checking, moving and restoring lines.
- `meanings/claudes-wording.ts`: swapping wordings, what a line combines, and what is new from
  Claude.
- `meanings/separate.ts`: separating a line and combining it again.
- `meanings/complete.ts`: the filled meanings a card needs.
- `meanings/html.ts`: writing and reading Anki's field. The header about the field's format goes here.

The 604-line test splits the same way. `AGENTS.md` § Where code goes names the folder beside
`parts-of-speech/`.

## PR 6: Share what three or more places repeat

- **Splitting a field at its `<br>`s**, in four places, becomes a function in
  `packages/anki/src/html.ts`.
- **The button that looks like a link**, in five places, becomes `ui/LinkButton.svelte`.
- **Focusing an element as it appears**, in three components, becomes one function in `src/lib/`.
- **What to show and do when Claude fails**, in `SaveBar`, `MeaningsSection` and `SuggestButton`,
  becomes one function in `ai/ask.ts`. It gives the message, the details, and any change in Claude's
  access.
- **The type of a verb's suggested prepositions**, in three components, gets a name.
- **`PREPOSITION_RULES` and `verbMeaningLines`** leave `ai/verb-meanings.ts` for a module of their
  own, since the prompts for the check and for suggestions use them too.
- **`withRowMoved`** in `changed-from.ts` goes. Only its own test calls it.
- **Comments:** `check.ts` says the editor never fills Meanings from the dictionary, which it now does.
  Rewrap the ones that run far past the margin, in `claude-cost.ts`, `check-site-links.ts` and
  `browser-container.ts`.

## PR 7: Split the save bar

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
  and an answer that is out of date.
- **Storing the attachments** goes in `api/anki.ts`, beside `storeMedia`.

## PR 8: Move `CardEditor`'s logic into `card`

`CardEditor` keeps the draft, the lookups and the layout. Two pieces of logic that only whole-page
tests reach become pure modules with unit tests:

- `packages/card/src/entry-pick.ts`: picking an entry, undoing the pick, and typing another word
  after it.
- `packages/card/src/variants.ts`: which fields a variant has, and how many variants a card already
  uses.

## PR 9: Split the evals by question

- `cases.ts` and the graders in `run.ts` become a folder each for the check, suggestions and verb
  meanings, holding `cases.ts` and `grade.ts`. The builders the cases share get a file.
- `run.ts` stays where it is and keeps the runner alone. `.claude/settings.json` asks before it runs
  by matching its path, and that guardrail must keep working.
- A grader takes Claude's answer rather than asking for it, so tests can grade the recorded replies in
  `tests/fixtures/claude/`. Until now, only a billed run could show a grader was wrong.

## PR 10: Tell Claude's check where Meanings come from

The prompt in `apps/editor/src/lib/ai/check.ts` says the learner "wrote the Meanings in their own
words". That is no longer true of Wiktionary's definitions, or of Claude's wording, so Claude may
judge either as the learner's mistake.

- Say that a meaning may be the learner's, Wiktionary's or Claude's.
- Add eval cases for clean notes whose Meanings are Wiktionary's definitions as they stand.
- Run `pnpm eval check` before and after, once I've said yes to the cost.

## Verification

- For each PR, run `pnpm lint && pnpm check && pnpm test`.
- For PRs 1, 6, 7 and 8, also run `pnpm test:screenshots`, which has to pass with no image rewritten,
  and run `svelte-autofixer` on each Svelte file written until it reports nothing.
- PR 3: break each rule again, and see its new test fail.
- PRs 4 and 5: the number of tests is the same before and after.
- PR 7: in `pnpm sandbox`, add a word, edit it, check it, change it after the check, and save it.
- PR 9: `pnpm eval` with no arguments still prints its usage, which costs nothing. Ask before a billed
  run.
