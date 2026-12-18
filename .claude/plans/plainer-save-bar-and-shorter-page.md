# A plainer save bar and a shorter page

## Context

A review of the editor's screenshots, after the warmer look landed, found the places a newcomer
still trips. None is large. Together they decide whether the first card feels simple.

- Most classmates will have no Claude key (`learner-onboarding.md`). For them the only button on
  every card is "Add without check", which names something they lack.
- For a new word, the step that guards ⌘↵ shows only itself: "Ready to add. Nothing goes into
  your deck until you click Add to deck." Nothing on screen says that one word makes several
  cards.
- With Claude on, a new word gets three buttons: Check and add, Add without check and Check only.
  The last two read alike to a newcomer, and in a narrow window the three stack into three rows of
  a sticky bar.
- After an add, Next word has focus but looks secondary beside a dimmed Check and save.
- ⌘↵ and ⌘V are written into the page, though Ctrl works too, and the add-on runs on Windows.
- The review of an edit gives each changed field four rows, so five fields fill its scroll box.
- The bar names fields by label, in "Still needed: image" and in Claude's findings, but the field
  is often a screen away. A narrow window's page is about 4,000px tall.
- Part of speech is a section of its own for one row of chips. Picking an entry in Word sets it,
  and Word's no-entry message points at it.
- Unusual variants shows the first variant's fields, help and image picker on every card, which
  is about 200px in a wide window and 400px in a narrow one. Most words have no variant.
- Notes repeats its section's title as its label, at half width. "⌘V pastes here", a status,
  wears the link colour. The preposition select shows "Choose…" at the Hebrew size.

## Decisions

- **Without Claude, the bar's buttons are Add and Save.** "Without check" means something only
  beside Check and add, and Claude being off is an offer, not a fault.
- **The review step for a new word names the cards it makes**, in place of its line today:
  "Adding ספר makes three cards: Reading, Production and Listening." A variant's card is named
  when its answer is filled, and a save that makes a card names it too. The names are the card
  types `ABOUT.md` and Anki use. `card-preview.md` later shows the cards themselves.
  - The rule lives with the note type in `packages/anki/`. A test reads the snapshot's front
    templates, so a template change that alters which cards a word makes fails it.
- **Check only shows only while editing a note.** There it checks a note with nothing to save,
  which Check and save can't do. For a new word, Check and add stops at the review with Claude's
  findings, and a fix made there can be checked again. Check only's one extra use for a new word
  is checking it before it's complete, and that costs a second check once it is.
  *Rejected: Check only on every word, because a newcomer has three buttons to tell apart on every
  card, for a use few will have.*
- **After an add or save, Next word is the primary button.** Focus already sits on it.
- **Shortcuts say ⌘ on a Mac and Ctrl elsewhere**, from the platform the page runs on.
- **An edit's review gives each field one row per side.** A field that was blank shows one Added
  row, and a field emptied shows one Removed row. Any other shows Before and After, each label
  beside its value.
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
- **"⌘V pastes here" loses the link colour**, since sky blue marks links and the primary button.
- **The preposition select shows "Choose…" at the meaning input's size**, and a preposition at
  the Hebrew size.

## PR 1: Plainer words and buttons in the save bar

- In `SaveBar.svelte`: the labels without Claude, Check only while editing, Next word as primary,
  and an edit's review rows.
- The cards a word makes, as a pure function beside `note-type.ts`. The review step names them,
  for a new word and for a save that makes one.
- The shortcut's modifier, from one function the save bar and `ImagesInput.svelte` share. The
  screenshots' browser runs on Linux, so `e2e/lib/test.ts` presents it as a Mac, keeping today's
  images. One new image shows the bar with Ctrl.
- Tests:
  - the cards function for each part of speech, with and without each variant's answer, and its
    rule against the snapshot's templates;
  - the bar's buttons with Claude on and off, for a new word and for an edit;
  - the review rows for a field added, emptied and changed;
  - the modifier for a Mac and for Windows.

## PR 2: A shorter page

- Part of speech into the Word section. The no-entry message in `DictionaryEntries.svelte` still
  points below, which holds within the section.
- Both variants behind their buttons, in `CardEditor.svelte`.
- Notes, "⌘V pastes here" and the preposition select, as decided.
- Tests: the first variant shown by a held note and by the plural hint, and "+ Add a variant"
  focusing its prompt. `page/empty.png` and `page/finished-card.png` show the shorter page.

## PR 3: Each field the save bar names links to it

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
- In `pnpm sandbox`, whose Claude replays recorded replies:
  - with Claude off, add a word and read the bar at each step;
  - with Claude on, add a word, then edit a sample and see Check only and the review rows;
  - add a word with a variant, and see the review name its card;
  - in a narrow window, click each name in Still needed and in Claude's findings.
- After PR 2, recapture the showcase with `/refresh-showcase`, since the hero and the editor's
  images in `ABOUT.md` change.
