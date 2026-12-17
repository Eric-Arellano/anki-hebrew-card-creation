# What the screenshots show is wrong

## Context

The screenshot gate (`apps/editor/e2e/`) put every state of the editor the sandbox reaches in
front of me at once, and some of them are wrong in ways I'd never reach by hand. Each item below
names the gate image that shows it, as `<spec>/<name>`, or `<spec>/mobile/<name>` for the narrow
width. A fix changes that image, so the PR's diff shows the fix: run `pnpm screenshots:update` and
look at each image it rewrote.

What is left is a field named two ways, which breaks AGENTS.md's "What the editor says", and
layouts that break in a narrow window or on a card.

## Decisions

- **Each PR is one kind of fault**, so a reviewer checks one rule across several images rather
  than several rules across one.
- **Mixed-direction text is isolated where it is shown, never rewritten.** The Hebrew text rules
  say pointed text is displayed as its source has it, so a fix wraps it in `<bdi>` or sets `dir`
  rather than reordering or adding marks to the text itself. Which fields hold English, and so
  read left to right even when a line starts with a Hebrew word, is `ENGLISH_FIELDS` in
  `note-type.ts`; the editor's `FieldLine.svelte` shows a field's line by it.
- **Open:** whether the card template's forms line (Narrow windows and the cards' forms) is a
  template fix or a Styling one. Either goes through `pnpm snapshot-note-type` and
  `just rebuild-starter-deck`, so a learner gets it from the starter deck.

## PR 1: One name for each field

- Claude's findings name a field by Anki's name, "Production context", not the editor's label,
  "Hint for remembering the Hebrew" (`save/claude-findings`).
- A Binyan Anki holds that no option offers says "isn't one of these" under a dropdown, which
  shows none of them until opened (`grammar/unoffered-binyan`).
- The save review names each changed field by Anki's name too, such as "Production context", and
  shows fields the editor has no input for, such as "Answer pointed" (`save/review-changes`).
  `fieldKeyNamed` in `note-type.ts` takes an Anki name to the field's key.

## PR 2: Narrow windows and the cards' forms

- On mobile, editing a note without a part of speech squeezes Wiktionary's entries into a column
  beside the Wiktionary link (`word/mobile/editing-without-part-of-speech`), and the header's Anki
  dot drops to a line of its own under the spend-limit message
  (`header/mobile/claude-spend-limit`, `header/mobile/claude-spend-cap`).
- A card's forms line puts its label after the word, as `כַּלְבָּה :f` rather than `f: כַּלְבָּה`
  (`cards/mobile/kelev-reading-back`, and `.github/about/card-reading.png`).

## Verification

- `pnpm lint && pnpm check && pnpm test` and `pnpm test:screenshots` for each PR, with each image
  it rewrote looked at.
- PR 2's forms line: `just lint && just check && just test` too, and `pnpm showcase`, since the
  showcase's cards show it.
