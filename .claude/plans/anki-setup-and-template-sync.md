# A learner's first word sets up Anki, and later ones keep it current

## Context

Setting up Anki is overwhelming, and this deck needs more than most: a note type, a `Hebrew` deck
with a `Hebrew::Production` subdeck, a Deck Override on each card type, presets, and FSRS. The
README does it by importing `starter-deck/Hebrew.apkg` and then working through Anki's settings by
hand.

After setup, the copies drift. My templates and Styling reach nobody else on their own, though the
code depends on them:
- `note-type.ts` says that changing what an `Answer` holds means changing the Styling's
  `.what-to-type`;
- Production grades `{{type:Answer}}` against what the app composes.

The add-on (`anki-addon.md`) runs inside Anki and already adds and saves words, so it can do all of
this itself. The starter deck then has no job left:
- the site's home page lets a visitor try the cards without Anki;
- its `Hebrew Production` preset is identical to Anki's default in every setting;
- its three samples are words the learner didn't choose, and would have to delete.

My own deck isn't a substitute. Its pictures and recordings aren't mine to publish, and each learner
wants different words. Sending it privately, as the site's `/he/sharing/` says, still has to work.

### What was established

Tried in throwaway collections on `anki` 26.9.5, 2026-12-24:

- **Code can build everything the starter deck brings**, from the snapshot in
  `packages/anki/src/note-type/`: the note type, both decks, their presets and each Deck Override.
  A word added afterwards puts its cards in the right decks.
- **None of it asks for a full sync.** The collection's schema time (`scm`) stays the same through
  creating the note type, changing a template, the Styling or an override, and turning FSRS on.
  Adding or removing a field or card type on an existing note type does change it.
- **A shared deck merges only when the note type, field and card type IDs all match.** Otherwise the
  import adds a second note type, `Hebrew+`, which the app can't see. My collection's note type
  still has the starter deck's ID, 1751684861154.
- **`col.models.add_dict` always picks a new ID.** `col.models.update(note_type,
  preserve_usn=True)`, which Anki marks deprecated, creates one under the ID it is given. It has
  three catches:
  - it keeps the `usn` and `mod` it is given, so set them to -1 and now, or Anki has nothing marked
    to sync;
  - it clears Anki's undo history, so the first word's Undo leaves the deck and note type behind;
  - it makes ours the note type Anki's Add window opens on, so the old one has to be set back.
- **An import that carries a newer note type breaks the Deck Overrides.** They then name the
  sender's decks, which don't exist here, and every card of a new word lands in Default. The
  README's setup has this problem today, each time I change a template and share my deck again.
- **One `update_dict` repairs the overrides and updates the templates**, and
  `merge_undo_entries` folds it into the add's own Undo.
- **An import leaves the presets of decks that exist alone.** Decks the import creates get Anki's
  default.
- **FSRS is off in a new collection**, where the `fsrs` config key is unset. It is one switch for
  every deck.
- **Recall is harder than recognition at every interval.** Of my reviews a day or more apart,
  Production passed 69–79% of the time and Reading 89–100%. FSRS parameters fitted to my own
  Production reviews barely beat Anki's defaults (log loss 0.512 against 0.520), so what a subdeck
  is worth lies in its settings.

## Decisions

- **There is no setup step.** The learner opens the card helper, makes a word, and clicks Add to
  deck. That click creates whatever Anki lacks, then adds the word. The review line above the button
  says so.
  - *Rejected: a "Set up Anki" button, because it asks a newcomer about things they don't know yet,
    before they have seen the app do anything.*
  - *Rejected: setting up when the window opens, because looking shouldn't change a collection.*
  - *Rejected: sample words, because the learner has to delete them, and because the first-run
    prompt in `learner-onboarding.md` would have to tell them from the learner's own.*
- **One function sets up and keeps current**, `set_up.py` in the add-on, run by every add and every
  save before they write. Each part does nothing when there is nothing to do, so a click that fails
  halfway is finished by the next one. A save needs it too, since it can make a variant's card.
- **Untouched templates update with the next add or save, unannounced.** The word the app composes
  and the card that shows it then always come from the same version. *Rejected: a notice with an
  Update button, because it asks a learner to decide about something they may not understand, and I
  would write what changed for every release.*
- **A template that matches no recorded version is left alone.** That protects my own edits, since I
  edit templates in Anki and my Anki runs the add-on from my checkout. `versions.json` already
  records every version, so it costs a lookup. Nothing tells a learner who customized a template
  that theirs is behind. *Rejected: a diff and a choice for them, until such a learner exists.*
- **Anki is where I edit templates; the repo is where they're recorded.** `pnpm snapshot-note-type`
  still copies them from my Anki.
- **The add-on reads the whole note type from its generated `note-type.json`**, which grows to hold
  the templates, the Styling, their versions, the IDs, and each field's direction and description.
  `note-type.test.ts` writes it and fails when it is stale, so a template changed without it can't
  land. That takes over from `tests/test_starter_deck.py`.
- **Every learner's note type has my collection's IDs**, so shared decks merge, mine to my partner's
  included. It is cheap now and hard to add once people have decks. The call it needs is deprecated,
  so a test that shares a deck between two collections says when an Anki update breaks it.
- **Learners get my two decks with my settings.** Everything else stays at Anki's defaults:

  | Deck                 | Preset              | Retention | New cards a day | Bury siblings |
  | -------------------- | ------------------- | --------- | --------------- | ------------- |
  | `Hebrew`             | `Hebrew`            | 90%       | 20              | new, review   |
  | `Hebrew::Production` | `Hebrew Production` | 85%       | 4               | new, review   |

  With FSRS on, 85% makes the gaps between reviews about 1.9 times as long as 90% does. Burying
  siblings gives a new word one card on its first day, Reading, and the others on later days.
  *Rejected: one deck, because retention and the daily limit belong to a deck, and recall needs its
  own.*
- **A deck gets its preset only when the add-on creates it.** A learner's own `Hebrew` deck keeps
  its options, and their words go in it.
- **An override is repaired only when it names no deck that exists.** One that names another deck
  was chosen, as mine were.
- **FSRS is turned on only when the `fsrs` key is unset and the collection has no reviews.** There
  is then no schedule to disturb. Anyone else keeps their setting, and the app says nothing about
  it.
- **A field or card type added later is never automated**, because Anki then asks for a full sync.

### When Anki isn't as the app expects

| Anki holds                                        | What the learner sees                                       |
| ------------------------------------------------- | ----------------------------------------------------------- |
| No note type of ours, with or without the deck    | Nothing until the review line                               |
| Our note type with no words, and no deck          | The same: the deck was deleted, so the add makes it again   |
| Our note type with words, and no deck             | Today's message: the deck was renamed, so rename it back    |
| Our note type under another name                  | The add refuses, and says to rename it back                 |
| Someone else's note type named `Hebrew`           | A message that asks them to rename theirs                   |
| Our note type with a field renamed                | Today's message                                             |

The page can't see a renamed note type, because its reads go by name. The add-on finds it by ID, and
the draft survives the refusal.

## PR 1: The first word sets up Anki

- Needs "Export my deck" under Steps for me.
- The IDs, directions and descriptions, read once from that export into `packages/anki/`, and the
  larger `note-type.json`.
- `set_up.py`, taking a `Collection`: the note type, the decks with their presets and overrides, and
  FSRS. `writes.add_note` calls it, and passes on what it changed, so Anki's deck list shows the new
  deck at once.
- The page stops treating a missing note type as a problem, as the table above has it.
  `ankiStatusProblem` no longer mentions a starter deck.
- The review line, on the first word: “This is your first word, so Anki will also make a deck named
  “Hebrew”.” With a `Hebrew` deck already there: “This word will go in the “Hebrew” deck you already
  have.”
- `just anki` starts on an empty collection, as a learner does.
- `AGENTS.md`'s first hard rule says that in the add-on, Add to deck and Save changes also set Anki
  up, and names `set_up.py`.
- Tests, in pytest alone, since the Node server never sets up:
  - an empty collection, one with a `Hebrew` deck of the learner's own, and each row of the table;
  - FSRS with no reviews, with reviews, and already chosen;
  - a second run changes nothing, and none of it changes `scm`;
  - two collections set up apart share a deck, and the words merge.

## PR 2: Later words keep Anki current

- `set_up.py` also updates each template and the Styling when they match an older version in
  `versions.json`, and repairs the overrides. `writes.save_note` calls it too. Its change joins the
  add's or save's Undo.
- The hash matches `hashPart` in `packages/anki/src/note-type-snapshot.ts`, line endings included. A
  test compares the two on the snapshot's own files. That file's comments name the editor as the
  reader of the versions, which is now the add-on.
- `/he/sharing/` says to make a word of your own before you add a deck someone sent you, since decks
  an import creates get Anki's default presets.
- Tests: a part that is current, behind and customized; an import with a newer note type, then an
  add whose cards land in the right decks; and an override that names another deck, left alone.

## PR 3: Delete the starter deck

- The sandbox sets itself up with `set_up.py`, so every test and screenshot runs on what a learner
  gets. It then seeds the three samples from a `notesInfo` fixture, read from the starter deck
  before it goes. They keep their note IDs, which the cases in `tests/contract/` and the scenarios
  name.
- Gone: `starter-deck/`, `just rebuild-starter-deck`, `sandbox/starter_deck.py` and
  `tests/test_starter_deck.py`.
- `just anki-screens` runs on the same samples. Its pictures change with the presets, so retake
  them, and correct `/he/studying/`: a new word brings one card a day, and Production has a limit of
  its own.
- The home page drops “Study sample cards”.
- The README drops "Set up Anki" and "Setting up another learner's Mac". The Node server, until it
  is retired, needs a collection that the add-on has set up.
- *Rejected: keeping `Hebrew.apkg` as a test fixture, because it would be a second copy of the
  templates to keep in step.*

## Verification

- `pnpm lint && pnpm check && pnpm test`, `just lint && just check && just test` and
  `pnpm test:screenshots` for each PR.
- In `just anki`, from an empty collection:
  1. Add a word. The `Hebrew` deck appears in the deck list with its subdeck, no dialog opens, and
     each preset holds the settings above.
  2. Study it. Only its Reading card comes up that day.
  3. Put an older version of a template in by hand, and add a word. The template is current again.
  4. Edit a template by hand, and add a word. The edit is still there.
- Import my own exported deck into a collection the add-on set up. It holds one note type, `Hebrew`,
  and a new word's cards land in the right decks.
- On a profile that syncs to a throwaway AnkiWeb account, the first word syncs with no question
  about uploading or downloading.

## Steps for me

- **Export my deck, before PR 1.** In Anki, File › Export, the `Hebrew` deck, without scheduling
  or media, into `data/`. This file is only for reading IDs from, once. It isn't the deck I send my
  partner, which has its media. The add-on needs my collection's field and card type IDs, which
  AnkiConnect doesn't give. The starter deck's may differ, for a field I added to each by hand.

## Open

- **Open:** how a new field or card type reaches learners. Anki asks for a full sync when one is
  added, and the app refuses to save while the fields disagree, so a release that needs one stops
  every learner until they add it. It also needs my collection's ID to keep sharing working. Decide
  with the first change that needs one.
