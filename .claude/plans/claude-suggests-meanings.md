# Claude suggests meanings for every word, in the one list to choose from

## Context

Picking a Wiktionary entry shows its definitions as checkboxes at the top of Meanings. Checking one
fills a row, unchecking removes it, and the rows stay the record. An entry with one definition
fills the row on its own.

That ends the copying and pasting of English meanings. But the lines still need editing, and the learner still has to judge which senses matter. Wiktionary gives "dog
(the species Canis familiaris (sometimes designated …)…)", "To want." and "to look at [with
בְּ־]". It gives לקחת eight senses, each "to take (…)", some archaic without saying so. A newcomer
can't tell which of those to keep.

For a verb, Claude now does that work in the same box. `components/meanings/MeaningChoices.svelte`
draws the box: Wiktionary's list (`WiktionaryMeanings.svelte`) until Claude answers, then Claude's
(`ClaudeVerbMeanings.svelte`) with the definitions it left out below. Suggest meanings with Claude
sits at its foot until Claude answers. Every checkbox acts at once on the rows, through the pure functions in
`packages/card/src/ai/verb-meanings.ts` and `packages/card/src/meanings.ts`. Nouns, adjectives
and the rest still get nothing from Claude, which is what's left.

## Decisions

- **One list to choose from, and one way to choose.** Meanings opens with a box of meanings to
  choose from. Checking one fills a row and unchecking removes it. That holds for every part of
  speech, with Claude or without. Whatever the box lists, its checkboxes act the same way.
  *Rejected: Claude's list beside Wiktionary's, because it is the confusion on `main`.*
  *Rejected: Use these for Claude's list, because then one section has two kinds of checkbox.*
- **Without Claude, the box is Wiktionary's definitions as written, as it is today.** The learner
  edits a line in its row. Nothing in Meanings says that Claude exists.
  The header's line about Claude is the only offer, as `AGENTS.md` § What the editor says asks.
- **With Claude, every part of speech gets Suggest meanings with Claude, inside the box.** Claude's
  answer replaces the list in place. The legend becomes "Claude's meanings of כלב. Check the ones
  your card should teach." Below it, under "Wiktionary's meanings Claude left out", come the
  definitions none of Claude's meanings is drawn from, checked as written.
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
  Claude answers, checking the meaning adds a row instead, and unchecking it removes only that
  row: the answer records which rows sent a check has replaced (`replaced` in
  `VerbMeaningsAnswer`), since the rows alone can't tell. A row already holding the meaning's
  English with another preposition, or none, takes Claude's rather than gaining a duplicate.
  *Rejected: only adding rows, because an edited or split row would leave the original behind as
  a duplicate for the learner to find and remove.*
- **Claude's answer lasts as long as the entry.** Undo and choose another, or retyping another
  word, drops the answer along with the rest the entry filled. `MeaningsSection.svelte` keys the
  box on the picked entry, or on the word while none is picked. Editing rows never makes it stale,
  since its checkboxes keep reading the rows. That removes today's "You changed the meanings…"
  messages. The button goes once Claude answers, since asking again about the same entry gives
  much the same list, and stays after a failed call to try again.
  *Rejected: offering the button again once a row holds English Claude hasn't seen, because
  shortening one of Claude's lines would bring it back.*
- **No advice on how many meanings to check.** The legend asks for the ones the card should teach,
  and checking a line shows at once what it does.
  *Rejected: a How many? fold under the list, because it was noise on every card.*
- **Every verb row keeps its preposition select and the Which preposition? help.** A Claude
  meaning puts its preposition in the select. Without Claude, the learner chooses, as today.
- **One route and one prompt for every part of speech.** `verb-meanings` becomes `meanings`,
  carrying the part of speech, and the prompt adds the preposition rules only for a verb.
- **Each of Wiktionary's lines shows in one place, and each checkbox checks only its own words.**
  Claude says which of Wiktionary's definitions each of its meanings came from, and only the
  definitions none came from are listed below Claude's. A definition Claude merged into a meaning,
  or split by preposition, is in that meaning, so a learner who wants its own wording types it.
  Wiktionary's lines and a card's rarely match one to one. In trials on 2026-12-19, Claude merged
  פגש's three "To meet" definitions, and לקחת's seven "to take (…)", into one meaning each. It
  split שחק's one "to play" into three by preposition, and left out עבד's "to worship" and its
  slang sense.
  *Rejected: pills switching between Claude's list and Wiktionary's whole list, a definition checked
  while a row held a Claude meaning drawn from it, because checking one line then checked another.*
  *Rejected: hiding Wiktionary's list once Claude answers, because a learner who wants a sense
  Claude left out would have to type it.*
  *Rejected: Claude rewording each definition in place, one line for one, because it can't split
  שחק's "to play" by preposition.*

## PR 1: Claude suggests meanings for every part of speech

- Rename the route, request and answer types, server module, `ClaudeVerbMeanings.svelte` and the
  pure functions from verb meanings to meanings, and add the part of speech to the request. For
  every word that isn't a verb, the prompt leaves out the prepositions and the English “to”, and a
  meaning carries no preposition, so a row holds it by its English alone.
- `verbMeaningsRequest` sends the definitions of a verb entry only; send any picked entry's.
- The button shows for every part of speech once Claude is ready: `CardEditor.svelte` gates it on
  `prepositions` today.
- Add noun and adjective cases to `apps/editor/evals/claude/cases.ts`, with Wiktionary's real
  definitions: כלב, לקחת's many senses as a verb against a noun with several, and one whose
  definition is already short. Grade that Claude's lines are short and leave out a marked archaic
  sense, not only that a keyword appears.
- Add a sandbox scenario beside `tests/scenarios/claude-verb-meanings-amar.json` for a noun, with
  screenshots of its list in `e2e/meanings.screenshot.ts`. Its reply has to be recorded from the
  real API, like `tests/fixtures/claude/verb-meanings-amar.json`.
- Update the Claude section of the site's home page, the README's Claude section, and the site's `/privacy/` list of what goes to
  Anthropic.

## Verification

- `pnpm lint && pnpm check && pnpm test` and `pnpm test:screenshots`, with a screenshot of each
  state it adds.
- In `pnpm sandbox`, without a key: a verb and a noun show only Wiktionary's list, and Meanings
  never mentions Claude.
- In `pnpm sandbox` with the noun's scenario: check Claude's meanings, and see below them only the
  definitions Claude left out.
- `pnpm eval meanings`, only after asking, since it bills the API key.
- Recapture the showcase with `/refresh-showcase`.
