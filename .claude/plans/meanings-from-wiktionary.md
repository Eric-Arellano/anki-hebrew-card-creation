# Meanings from Wiktionary in a click, and Claude for prepositions

## Context

Picking a Wiktionary entry fills every input but Meanings. Its definitions show in Meanings
instead, each with a checkbox, in `components/meanings/WiktionaryMeanings.svelte`. Checking one
fills a row with it and unchecking removes it, through `withMeaningToggled` and `holdsMeaning` in
`packages/card/src/meanings.ts`. Even an entry with a single definition waits for that check, which
`prefill.ts` marks **Open:**.

Wiktionary's definitions are rarely card-ready as they stand. כלב's first one is "dog (the species
Canis familiaris (sometimes designated …)…)". לקחת has eight senses, each "to take (…)". הלך
includes "(colloquial)" and "(proscribed)" ones. So I keep some, trim them, and reorder them.

For a verb, Suggest meanings with Claude is a second way to fill the same rows. It works
differently from the definitions, and from somewhere else on the screen. A classmate who sees
both can't tell which to use, and most classmates won't have Claude at all.

## Decisions

- **Check a definition to add it.** The definitions sit in Meanings as checkboxes above the rows.
  Checking one fills the first blank row with it, or adds a row. A definition is checked while
  some row holds it exactly, after trimming and NFC, and unchecking it removes every such row. The
  rows stay the record, and the checkboxes only read them, so a row edited after adding leaves its
  definition unchecked.
  *Rejected: filling a row for every definition, with or without a button, because לקחת gives
  eight rows, each asking for a preposition, and a newcomer keeps them all. A card with eight
  meanings is hard to recall, and it costs review time every day.*
- **An entry with one definition fills Meanings**, the way every other input already works with
  a single value. Editing a note, it fills Meanings only while every row is blank.
- **Undo and choose another returns Meanings to what it held before the pick**, as it does every
  input the entry filled, since one entry's definitions are wrong for another.
- **The Word section keeps the entry's headline**, the Wiktionary link and Undo. Before a pick,
  each candidate still shows its first definition, to tell entries apart.
- **Wiktionary gives a verb its meanings, and Claude chooses their prepositions.** The button
  becomes "Choose prepositions with Claude" and waits until a meaning exists. Claude still splits
  a meaning or adds one where the preposition differs, and still reads the entry's definitions to
  find those. Its proposals keep their checkboxes and Use these.
  *Rejected: Claude's own list of meanings beside Wiktionary's, because it was the bigger change,
  and two lists to choose from is the confusion this plan removes.*

## PR 1: Fill Meanings when Wiktionary has one definition

- `prefillDraft` fills `meanings` from an entry with exactly one definition, and `prefillBlanks`
  does so only while every row is blank. `undoPrefill` restores `meanings`.
- Replace the **Open:** in `prefill.ts` with the decision.
- Tests: one definition fills, several fill nothing, a note's meanings are kept, and Undo restores.

## PR 2: Claude chooses a verb's prepositions

- Rename the button, its tooltip, and the two messages that name it in
  `ClaudeVerbMeanings.svelte`. `verbMeaningsBlocker` asks for a meaning, and definitions alone
  no longer count.
- In the prompt in `server/ai/verb-meanings.ts`, drop the rule for writing meanings when there
  are no lines yet. Let Claude shorten a line copied from Wiktionary to the deck's style, like
  "to take (grasp with the hands)" to "to take". The `reworded` change already shows that.
- In `apps/editor/evals/claude/cases.ts`, turn each `blank` case into one whose lines are definitions
  checked in the list, as written.
- Update the Claude section of the site's home page and the README line that describes the
  feature. Also update the `editor-verb-meanings` test in `apps/editor/e2e/showcase.ts`.

## Verification

- `pnpm lint && pnpm check && pnpm test` for each PR, with a screenshot of each state it adds.
- In `pnpm sandbox`: pick a one-definition entry such as יפה (adjective) and see it fill and its
  definition checked, then Undo.
- PR 2: `pnpm eval verb-meanings`, which bills the API key, so only after asking.
- After PR 2, recapture the showcase with `/refresh-showcase`.
