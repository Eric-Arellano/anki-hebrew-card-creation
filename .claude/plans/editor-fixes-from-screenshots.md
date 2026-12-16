# What the screenshots show is wrong

## Context

The screenshot gate (`apps/editor/e2e/`) put every state of the editor the sandbox reaches in
front of me at once, and some of them are wrong in ways I'd never reach by hand. Each item below
names the gate image that shows it, as `<spec>/<name>`, or `<spec>/mobile/<name>` for the narrow
width. A fix changes that image, so the PR's diff shows the fix: run `pnpm screenshots:update` and
look at each image it rewrote.

Most of these break AGENTS.md's "What the editor says": messages that speak to a developer, a
field named two ways, a state that disables a button without saying why.

## Decisions

- **Each PR is one kind of fault**, so a reviewer checks one rule across several images rather
  than several rules across one.
- **Mixed-direction text is isolated where it is shown, never rewritten.** The Hebrew text rules
  say pointed text is displayed as its source has it, so a fix wraps it in `<bdi>` or `dir="auto"`
  rather than reordering or adding marks to the text itself.
- **A message the learner can't act on is the app's bug**, which says so and offers Copy details,
  as AGENTS.md has it. A setup problem the learner *can* fix names the step in their words: no
  file path, `pnpm build-index` or `ANTHROPIC_API_KEY`.
- **Open:** whether the card template's forms line (PR 5) is a template fix or a Styling one.
  Either goes through `pnpm snapshot-note-type` and `just rebuild-starter-deck`, so a learner gets
  it from the starter deck.

## PR 1: Removing a row names the row removed

Removing a row of meanings or examples from a note marks every row below it as changed, and names
the last row as the one removed (`hints-and-examples/changes-to-a-note`,
`meanings/changes-to-a-note`). The comparison should pair rows by what they hold, so removing row
1 shows row 1 removed and the rest unchanged.

## PR 2: Mixed Hebrew and English reads in order

- An English line that starts or ends in Hebrew runs right to left, punctuation and all: a note
  in the save review, and Claude's rewrites (`save/review-changes-with-claude-findings`,
  `save/claude-findings`).
- A deck note's meanings jumble their prepositions out of order (`word/same-root`).

## PR 3: Setup problems say what to do

- Anki's setup problems and the dictionary's speak to a developer: a file path,
  `pnpm build-index` and `ANTHROPIC_API_KEY`, none with a next step a classmate can take
  (`header/anki-*`, `word/dictionary-*`, `meanings/claude-meanings-failed`).
- With Anki's setup broken, a finished card's save bar disables Check and add without saying why,
  and keeps Check only (`save/blocked-by-anki`).
- Past its tier's cap, the account can't raise the limit the header tells the learner to raise
  (`header/claude-spend-limit`, and the `claude-spend-cap` scenario).

## PR 4: One name for each field

- Claude's findings name a field by Anki's name, "Production context", not the editor's label,
  "Hint for remembering the Hebrew" (`save/claude-findings`).
- A Binyan Anki holds that no option offers says "isn't one of these" under a dropdown, which
  shows none of them until opened (`grammar/unoffered-binyan`).

## PR 5: Narrow windows and the cards' forms

- On mobile, editing a note without a part of speech squeezes Wiktionary's entries into a column
  beside the Wiktionary link (`word/mobile/editing-without-part-of-speech`), and the header's Anki
  dot drops to a line of its own under the spend-limit message
  (`header/mobile/claude-spend-limit`).
- A card's forms line puts its label after the word, as `כַּלְבָּה :f` rather than `f: כַּלְבָּה`
  (`cards/mobile/kelev-reading-back`, and `.github/about/card-reading.png`).

## Verification

- `pnpm lint && pnpm check && pnpm test` and `pnpm test:screenshots` for each PR, with each image
  it rewrote looked at.
- PR 5's forms line: `just lint && just check && just test` too, and `pnpm showcase`, since the
  showcase's cards show it.
