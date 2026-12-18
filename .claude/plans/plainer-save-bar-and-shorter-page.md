# A plainer save bar and a shorter page

## Context

A review of the editor's screenshots, after the warmer look landed, found the places a newcomer
still trips. None is large. Together they decide whether the first card feels simple. The save
bar's own words and buttons are fixed. What remains is the page's length and finding a field the
bar names.

- The bar names fields by label, in "Still needed: image" and in Claude's findings, but the field
  is often a screen away. A narrow window's page is about 4,000px tall.
- Part of speech is a section of its own for one row of chips. Picking an entry in Word sets it,
  and Word's no-entry message points at it.
- Unusual variants shows the first variant's fields, help and image picker on every card, which
  is about 200px in a wide window and 400px in a narrow one. Most words have no variant.
- Notes repeats its section's title as its label, at half width. The paste hint ("⌘V pastes
  here", or Ctrl+V off a Mac, from `src/lib/shortcut.ts`) is a status but wears the link colour.
  The preposition select shows "Choose…" at the Hebrew size.

## Decisions

- **Each field the bar names links to it.** A click scrolls the field to the middle of the
  screen, where the sticky bar can't cover it, and focuses it. That holds for Still needed and for
  Claude's findings. Every input the bar can name takes its id from one place, so a renamed input
  can't silently break a link.
  *Rejected: a "Use this" button on Claude's rewrites, because a rewrite is only the part that's
  wrong, so applying it means guessing where it goes. `server/ai/check.ts` leaves it to the
  human.*
- **Part of speech moves into the Word section**, under Wiktionary's entries. #144 gave it a
  section to put it before Meanings, and it still is. In Word, the chips get their visible,
  starred legend back.
  *Rejected: keeping its own section, because it holds one row of chips, for the same choice that
  picking an entry makes.*
- **Unusual variants shows its description and "+ Add a variant" until a variant is wanted.** The
  second variant already waits behind "+ Another variant", and the first now does too, for the
  same reason: most words use neither. Whatever writes into a variant shows it for good, as
  today: a held note, typing, or the plural hint. The section itself still shows on every card.
- **Notes' label is for screen readers only**, since the section's title says it, and a group of
  one field spans the section.
- **The paste hint loses the link colour**, since sky blue marks links and the primary button.
- **The preposition select shows "Choose…" at the meaning input's size**, and a preposition at
  the Hebrew size.

## PR 1: A shorter page

- Part of speech into the Word section. The no-entry message in `DictionaryEntries.svelte` still
  points below, which holds within the section.
- Both variants behind their buttons, in `CardEditor.svelte`.
- Notes, the paste hint and the preposition select, as decided.
- Tests: the first variant shown by a held note and by the plural hint, and "+ Add a variant"
  focusing its prompt. `page/empty.png` and `page/finished-card.png` show the shorter page.

## PR 2: Each field the save bar names links to it

- `stillNeeded` in `packages/card/src/draft.ts` returns each input it names, not a display
  string, and the bar renders each as a link.
- `ClaudeCheck.svelte` renders each finding's field name as a link.
- Every input either can name gets an id, since only FieldGroup's fields have one today.
- Tests: `stillNeeded`'s inputs, and a component test that clicks a name for each kind of input
  (text, chips, a meaning row, images, audio) and for a Claude finding, and sees its field
  focused.

## Verification

- `pnpm lint && pnpm check && pnpm test` and `pnpm test:screenshots` for each PR. After
  `pnpm screenshots:update`, look at each image it rewrote.
- In `pnpm sandbox`, whose Claude replays recorded replies, in a narrow window, click each name in
  Still needed and in Claude's findings.
- After "A shorter page", recapture the showcase with `/refresh-showcase`, since the hero and the
  editor's images in `ABOUT.md` change.
