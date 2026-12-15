# Meanings from Wiktionary in a click, and Claude for prepositions

## Context

Picking a Wiktionary entry fills every input but Meanings. Its definitions show read-only in the
Word section, two sections above Meanings, so I copy or retype the ones I want. `prefill.ts` marks
this **Open:**.

Wiktionary's definitions are rarely card-ready as they stand. כלב's first one is "dog (the species
Canis familiaris (sometimes designated …)…)". לקחת has eight senses, each "to take (…)". הלך
includes "(colloquial)" and "(proscribed)" ones. So I keep some, trim them, and reorder them.

For a verb, Suggest meanings with Claude is a second way to fill the same rows. It works
differently from the definitions, and from somewhere else on the screen. A classmate who sees
both can't tell which to use, and most classmates won't have Claude at all.

## Decisions

- **Click a definition to add it.** The definitions move into Meanings, as a list above the rows.
  A click on one fills the first blank row with it, or adds a row. A ✓ marks a definition some row
  holds exactly, and a click on that one removes the row. The rows stay the record, and the list
  only reads them, so a row edited after adding shows its definition unmarked again.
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

## PR 1: Add Wiktionary's definitions to Meanings with a click

- Move the definitions list out of `DictionaryEntries.svelte` into a component under
  `components/meanings/`, shown in Meanings while a picked entry has definitions. Its header
  comment carries the rejected alternative above.
- A pure toggle in `packages/card/`: the meanings with a definition added or removed, and which
  definitions some row holds. NFC-normalize both sides before comparing, since a definition can
  hold Hebrew, like `[with לְ־ ‘for’]`.
- The list's one-line summary names the word and says to click the meanings the card should
  teach. It follows `AGENTS.md` § What the editor says.
- Tests: the toggle in a unit test, and a component test that picks a real entry from the
  fixtures, adds two definitions, and removes one.

## PR 2: Fill Meanings when Wiktionary has one definition

- `prefillDraft` fills `meanings` from an entry with exactly one definition, and `prefillBlanks`
  does so only while every row is blank. `undoPrefill` restores `meanings`.
- Replace the **Open:** in `prefill.ts` with the decision.
- Tests: one definition fills, several fill nothing, a note's meanings are kept, and Undo restores.

## PR 3: Claude chooses a verb's prepositions

- Rename the button, its tooltip, and the two messages that name it in
  `ClaudeVerbMeanings.svelte`. `verbMeaningsBlocker` asks for a meaning, and definitions alone
  no longer count.
- In the prompt in `server/ai/verb-meanings.ts`, drop the rule for writing meanings when there
  are no lines yet. Let Claude shorten a line copied from Wiktionary to the deck's style, like
  "to take (grasp with the hands)" to "to take". The `reworded` change already shows that.
- In `apps/editor/evals/claude/cases.ts`, turn each `blank` case into one whose lines are definitions added
  from the list, as written.
- Update ABOUT.md's Claude section and the README line that describes the feature. Also update
  the `editor-verb-meanings` row in `.claude/skills/refresh-showcase/SKILL.md`, and the button's
  name in `editor-messages-and-help.md`.

## Verification

- `pnpm lint && pnpm check && pnpm test` for each PR.
- In the running app, without clicking Add to deck: pick לקחת and add, mark and remove
  definitions. Pick a one-definition entry such as יפה (adjective) and see it fill, then Undo.
  Edit a note that already has meanings and see the ✓ marks.
- PR 3: `pnpm eval verb-meanings`, which bills the API key, so only after asking.
- After PR 3, recapture the showcase with `/refresh-showcase`.
