# Claude suggests meanings for every word, in the one list to choose from

## Context

This plan starts from `main` after "Fill Meanings when Wiktionary has one definition" (#247). Picking
a Wiktionary entry shows its definitions as checkboxes at the top of Meanings
(`components/meanings/WiktionaryMeanings.svelte`). Checking one fills a row, unchecking removes it,
and the rows stay the record. An entry with one definition fills the row on its own.

That work was meant to end the copying and pasting of English meanings, and it does. But the lines
still need editing, and the learner still has to judge which senses matter. Wiktionary gives "dog
(the species Canis familiaris (sometimes designated …)…)", "To want." and "to look at [with
בְּ־]". It gives לקחת eight senses, each "to take (…)", some archaic without saying so. A newcomer
can't tell which of those to keep.

Claude already does that work, but only for verbs and in a second list. Suggest meanings with Claude
sits below the rows and shows its own checkboxes. They act differently from Wiktionary's: they only
mark what Use these will apply. So a verb's Meanings section can show two lists that both offer
meanings, each with checkboxes that behave differently. Nouns, adjectives and the rest get nothing
from Claude.

"Have Claude choose a verb's prepositions" (the second commit of PR #248) tried to fix this by
having Claude only choose prepositions. It left the learner to edit lines and choose senses, the
part Claude is best at. It also left a definition unchecked once Claude shortened its row. That
commit is abandoned for this plan.

## Decisions

- **One list to choose from, and one way to choose.** Meanings opens with a box of meanings to
  choose from. Checking one fills a row and unchecking removes it. That holds for every part of
  speech, with Claude or without. Whatever the box lists, its checkboxes act the same way.
  *Rejected: Claude's list beside Wiktionary's, because it is the confusion on `main`.*
  *Rejected: Use these for Claude's list, because then one section has two kinds of checkbox.*
- **Without Claude, the box is Wiktionary's definitions as written, as it is today.** The learner
  edits a line in its row. The How many? fold stays. Nothing in Meanings says that Claude exists.
  The header's line about Claude is the only offer, as `AGENTS.md` § What the editor says asks.
- **With Claude, every part of speech gets Suggest meanings with Claude, inside the box.** Claude's
  answer replaces the list in place. The legend becomes "Claude's meanings of כלב. Check the ones
  your card should teach." Two toggle buttons above the list, "Claude's meanings" and
  "Wiktionary's meanings", switch between the two lists. Both lists read the same rows. Only one
  list shows at a time, so the section never offers two lists at once.
  *Rejected: asking Claude as soon as an entry is picked, because Claude is asked only when the
  learner clicks a Claude button that shows the cost, and picks are often undone.*
- **Claude writes card-ready meanings from the picked entry's definitions and the learner's
  rows.** These are the rules `server/ai/verb-meanings.ts` already gives for verbs:
  - English in the deck's style, short, with commas between shades of one sense;
  - everyday senses first, leaving out formal, archaic, slang and rare ones even where Wiktionary
    doesn't mark them;
  - shades of one sense share a line, and most words need one to three lines.

  A verb's meaning also carries its preposition. A note shows only where Claude changed the
  learner's preposition, or another one fits as well.
  *Rejected: a Hebrew phrase under each meaning, as verbs have on `main`, because it never reaches
  the card and is noise on the hundredth one. Suggest with Claude writes the card's examples, and
  the note covers a preposition Claude overrides.*
- **Claude doesn't write meanings for a word Wiktionary lacks.** With no entry picked, Claude
  reviews only the rows the learner typed, since anything more would be a guess. Until there is
  an entry or a row, the button is disabled with "Pick the word's Wiktionary entry, or type a
  meaning, first."
- **A Claude meaning drawn from one of the learner's rows takes that row's place when checked, and
  unchecking it puts the row back.** One rule covers each way Claude changes a row:
  - an edited definition, as when "To want." becomes "to want";
  - a new preposition;
  - a split, whose parts take the row's place in order. The row comes back once no part is
    checked.

  A Claude meaning is checked while some row holds its English and, for a verb, its preposition.
  So lines Claude would keep show checked from the start. A tag names what checking replaces:
  "Instead of your “to keep, guard”" or "You chose עַל". If the learner edits the row after
  Claude answers, checking the meaning adds a row instead.
  *Rejected: only adding rows, because an edited or split row would leave the original behind as
  a duplicate for the learner to find and remove.*
- **Claude's answer lasts as long as the entry.** Undo and choose another, or retyping another
  word, drops the answer along with the rest the entry filled. Editing rows never makes it stale,
  since its checkboxes keep reading the rows. That removes today's "You changed the meanings…"
  messages. Clicking the button again replaces the list.
- **Every verb row keeps its preposition select and the Which preposition? help.** A Claude
  meaning puts its preposition in the select. Without Claude, the learner chooses, as today.
- **One route and one prompt for every part of speech.** `verb-meanings` becomes `meanings`,
  carrying the part of speech, and the prompt adds the preposition rules only for a verb.
- **The two lists always agree.** Claude says which of Wiktionary's definitions each of its
  meanings came from. A definition is checked while some row holds it word for word, or holds a
  Claude meaning drawn from it. Unchecking it removes those rows. Otherwise "to take" in a row
  would leave "to take (grasp with the hands)" unchecked in Wiktionary's list, and checking it
  there would add the same meaning twice.
  *Rejected: hiding Wiktionary's list once Claude answers, because a learner who wants a sense
  Claude left out would have to type it.*

## PR 1: Check Claude's verb meanings in the list to choose from

- Move what `ClaudeVerbMeanings.svelte` shows into the box `WiktionaryMeanings.svelte` draws:
  - the button, then the two toggle buttons once Claude has answered;
  - checkboxes that act at once;
  - no Use these or Dismiss, and none of the messages about stale answers.

  The status line beside the button keeps the asking, failure and Copy details states.
- In `packages/card/src/ai/verb-meanings.ts`, replace `verbMeaningsAfterUse` with pure functions:
  whether the rows hold a proposed meaning, and the rows with it toggled by the replace-in-place
  rule above. Test each change kind: a kept line, an edited line, a new preposition, a split
  checked part by part and unchecked, a row edited after the answer, and an added meaning.
- Claude's answer gives each meaning the numbers of the definitions it came from, and drops
  `usage`. Wiktionary's checkboxes read those numbers, by the rule above, through pure functions
  beside `holdsMeaning` in `packages/card/src/meanings.ts`, tested the same way.
- `CardEditor.verb-meanings.test.ts` covers the flow, including Undo and choose another dropping
  the answer. Update the screenshots in `e2e/meanings.screenshot.ts` and the `editor-verb-meanings`
  showcase test, and the README line and the site home page's text that describe the feature.

## PR 2: Claude suggests meanings for every part of speech

- Rename the route, request type, server module and component from verb meanings to meanings, and
  add the part of speech to the request. For every word that isn't a verb, the prompt leaves out
  the prepositions.
- The button shows for every part of speech once Claude is ready.
- Add noun and adjective cases to `apps/editor/evals/claude/cases.ts`, with Wiktionary's real
  definitions: כלב, לקחת's many senses as a verb against a noun with several, and one whose
  definition is already short. Grade that Claude's lines are short and leave out a marked archaic
  sense, not only that a keyword appears.
- Add a sandbox scenario beside `tests/scenarios/claude-verb-meanings-lishmor.json` for a noun.
  Its reply has to be recorded from the real API.
- Update the Claude section of the site's home page, the README's Claude section, and the site's `/privacy/` list of what goes to
  Anthropic.

## Verification

- `pnpm lint && pnpm check && pnpm test` and `pnpm test:screenshots` for each PR, with a screenshot
  of each state it adds.
- In `pnpm sandbox`, without a key: a verb and a noun show only Wiktionary's list, and Meanings
  never mentions Claude.
- In `pnpm sandbox` with the lishmor scenario: check a meaning that splits "to keep, guard",
  uncheck both parts, and see the row return. Then switch to Wiktionary's list, see the
  definitions those parts came from checked, and uncheck one.
- `pnpm eval verb-meanings` (`meanings` after PR 2), only after asking, since it bills the API key.
- After PR 2, recapture the showcase with `/refresh-showcase`.

## Before PR 1

- Close PR #248, whose first commit landed as #247. Its "Fix button style" commit, `text-left` on
  `ClaudeButton.svelte`, is worth carrying into PR 1.
