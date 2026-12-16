# Setting up Anki, and keeping its templates in sync

## Context

Setting up Anki is overwhelming. I found that with a much simpler Spanish deck before this app.
This deck needs more:
- a note type;
- a deck and a `Hebrew::Production` subdeck;
- a Deck Override on the recall card types;
- presets.

After setup, the copies drift. My card templates and styling live only in my collection, with no
history, review or backup. My partner gets them through the shared deck, and learners would get
them through the starter deck. Nothing notices when the copies diverge, though the code depends
on them:
- `note-type.ts` says that changing what an `Answer` holds means changing the Styling's
  `.answer-shape`;
- Production grades `{{type:Answer}}` against what the app composes.

The starter deck has already drifted: my templates read a word aloud when it has no recording
(`text-to-speech-fallback.md`), and `starter-deck/Hebrew.apkg`'s templates have no `{{tts}}` tag.

The editor already blocks saving when Anki's fields and `note-type.ts` disagree
(`ankiStatusProblem` in `apps/editor/src/lib/api/anki.ts`, from `server/anki/status.ts`). That is the
dangerous divergence, because a save would write fields that don't exist. A template or styling
difference corrupts no note, but it makes cards ask or show the wrong thing.

So the app should set Anki up and keep the templates current. It must never overwrite a change
someone made on purpose, and never ask for a confirmation that isn't needed.

The add-on in `anki-addon.md` replaces AnkiConnect with in-process calls. So what only reads my
Anki or the repo lands now: the snapshot, and the starter deck rebuilt from it. What the editor
shows or writes is built once, in the add-on.

### What was established

- **AnkiConnect never prompts for calls from our server.** `requestPermission` only matters for
  browser origins outside its `webCorsOriginList`. So every prompt the learner sees is one of ours.
- **Adding or removing a card type or field changes the schema**, and Anki then asks for a full
  sync in a modal: exactly the confusing prompt to avoid.
- **Changing a template's text, the Styling or a Deck Override doesn't.** In a sandbox collection
  (`anki` 26.09.4) that imported the starter deck, `col.models.update_dict` left the collection's
  schema time (`scm`) unchanged for each. In that dict, a card type's Deck Override is its
  template's `did`.
- **AnkiConnect can't install itself.** The add-on removes it from a learner's setup, so
  installing the add-on is the one manual step.
- **The Deck Override never survives an import into another collection.** Tried in a demo profile
  (Anki 26.9.4) with File › Import of an exported notes package:
  - the import created `Hebrew` and `Hebrew::Production` with new deck IDs;
  - the Reading, Production and Listening cards landed in the deck they were exported from, but
    כלב's Variant 1 card, in `Hebrew::Production` in the export, landed in `Hebrew`;
  - each card type's override still named the exporting collection's deck IDs, which don't exist
    there. Importing the starter deck into a sandbox collection does the same.

  My own collection overrides every card type: Reading and Listening to `Hebrew`, Production and
  the variants to `Hebrew::Production`.
- **Open:** why the variant card landed in `Hebrew`. Importing the starter deck, a deck export, put
  it in `Hebrew::Production`.
- **The import keeps the sample notes' IDs, and merges into a `Hebrew` deck that exists.** In a
  sandbox collection that already had a `Hebrew` deck holding a note of another type, the import
  added the samples and `Hebrew::Production` under it, and left that note where it was.
- **File › Import, and AnkiConnect's `importPackage`, run `col.import_anki_package`**, with
  `merge_notetypes`, `with_scheduling` and `with_deck_configs` all on.
- **FSRS is on or off for the whole collection**, in the `fsrs` config key, not in a preset, so
  importing the starter deck can't turn it on. Only the rest of a preset is per deck.
- **Presets come with an import only when asked for.** File › Import has "Import any deck
  presets", off by default; with it on, a fresh profile got `Hebrew::Production` on its own
  `Hebrew Production` preset. A notes export (Notes › Export Notes) carries no presets at all.

## Decisions

- **Anki is where templates are edited; the repo is where they're recorded.** Editing in Anki
  keeps its live preview. `pnpm snapshot-note-type` reads the templates and styling with
  `modelTemplates` and `modelStyling`, both allowlisted reads, and writes them into the repo to
  commit.
- **The snapshot is plain files, one per side**, in `packages/anki/src/note-type/`:
  `Reading.front.html`, `Reading.back.html`, …, and `styling.css`. That way diffs read like code.
  They are byte-exact copies of what Anki stores, so Biome must not format them: exclude the
  folder in `biome.json`.
- **Every released version of each part is remembered.** The snapshot also appends each part's
  SHA-256 to `packages/anki/src/note-type/versions.json`. Comparing Anki's live copy, part by part
  (each card side, and the CSS), gives one of three states:
  - *current*: it matches today's snapshot;
  - *behind*: it matches an older one, so nobody edited it and updating is safe;
  - *customized*: it matches none, so someone changed it on purpose.
- **The comparison is exact**, after normalizing line endings. Anything looser would need rules
  about which differences matter.
- **The starter deck is rebuilt from the snapshot in the sandbox, never exported by hand.** A
  script imports `starter-deck/Hebrew.apkg` into a sandbox collection, replaces the note type's
  templates and Styling with the snapshot's, and exports it with Anki's own package export:
  presets on, scheduling and media off. The notes, fields and presets stay as the deck holds them.
  Re-exporting then needs no GUI profile, no quitting my Anki and no human at each step.
  *Rejected: re-exporting from `refresh-showcase`'s demo profile, because it is a mechanical copy
  of the snapshot that needs a GUI, my Anki quit and a human at each step.*
- **The starter deck is checked against the snapshot in `just test`.** A pytest imports it as the
  sandbox does (`starter_collection` in `apps/addon/src/hebrew_editor/sandbox/collection.py`).
  That closes the loop:
  - I edit a template in Anki;
  - I run the snapshot, then the rebuild;
  - the test fails if I forget the rebuild;
  - once the add-on reaches a learner, their editor offers Update.

  *Rejected: a first-party zip reader in `pnpm test`, because the sandbox already reads the
  package through Anki itself, whichever export format Anki writes.*
- **Nothing in Anki changes without a visible click.** That matches how notes work today.
  - Behind parts get a notice: what changed, and an Update button.
  - Customized parts get a diff and an explicit choice: keep mine, or take the new version.
  - *Rejected: updating behind parts automatically after an update, because cards that change
    overnight with no one asking are confusing.*
- **The template status appears only with Update, in the add-on.** A notice offers a click to act
  on, or it doesn't appear, since a message earns its room by changing what the learner does
  next. Nobody else uses the app yet, so there is no in-between state to serve. Until then, the
  snapshot's diff tells me when my own Anki has drifted.
  *Rejected: a read-only notice before the add-on, because it would name a problem that only a
  later release lets the learner fix.*
- **Template differences warn; they don't block.** Fields keep blocking, as today.
- **A card type added or removed is never automated**, because of Anki's full-sync modal. The
  editor names the card type, and the update notes say how to add it by hand.
- **Setting up is one button, offered only when Anki has no `Hebrew` note type.** "Set up Anki
  for me" lists what it will create (the note type, the decks, their presets, three sample notes)
  and imports the starter deck the add-on ships. It's additive and runs once, so it needs no
  prompt per step. A learner who already has a deck named `Hebrew` gets the samples in it.
- **Update and Set up are add-on requests**, reached from the editor's buttons alone, like add and
  save, each with its own Python check.
- *Rejected: building Update and Set up against AnkiConnect first, because the add-on replaces
  AnkiConnect, so both writes and their checks would be written twice, and the Deck Override would
  need a second client for AnkiConnect's `/api/v1`.*
- *Rejected: pushing templates from the repo into my own Anki with a script, because editing
  happens in Anki, and a script would be a write reachable from the terminal.*
- **With FSRS off, Set up says how to turn it on rather than turning it on**, because it changes
  scheduling for every deck in the learner's collection, not just Hebrew.

## PR 1: Snapshot the templates and styling into the repo

- `apps/editor/scripts/snapshot-note-type.ts` and a package script for it. It uses `packages/anki/src/client.ts`,
  which imports only `zod`, so Node runs it without Vite. It writes `packages/anki/src/note-type/` and
  appends to `versions.json`. It deletes files for card types that no longer exist.
- Commit the first snapshot. Exclude the folder in `biome.json`.
- A `README.md` in that folder, which the snapshot leaves alone, holds the templates' own
  decisions, such as why each card type speaks `Word pointed` and names the Enhanced Carmit
  (`text-to-speech-fallback.md`). The templates are byte-exact copies of Anki's, so they have no
  room for a comment of ours.
- Extend `note-type.ts`'s header: a template edit means running the snapshot and then the starter
  deck's rebuild, and a field rename means changing the starter deck too.
- Test the pure part (reply → files and hashes) with a real `modelTemplates` reply saved in
  `tests/fixtures/anki/`, listed in that folder's README.
- A first attempt, from before the monorepo, is on the `snapshot-note-type` branch.

## PR 2: Rebuild the starter deck from the snapshot

- The rebuild from Decisions: a script in the add-on's Python project, beside the sandbox, and a
  `just` recipe for it.
- The rebuilt deck is the first with the `{{tts}}` templates. Its three samples have no recording,
  so each gains the Listening card the silent templates left out.
- The pytest from Decisions, in `apps/addon/tests/`, asserts:
  - the `Hebrew` note type's templates and Styling equal the snapshot;
  - the deck tree is `Hebrew` and `Hebrew::Production`;
  - the deck holds the three sample notes, and no field names a picture or a recording.

  The fields need no assertion of their own. The editor refuses to save when they drift from
  `note-type.ts`, and the screenshot gate runs the editor against the sandbox, which starts from
  this deck.
- `refresh-showcase` drops its export step and points at the script.
- The rebuild leaves the Deck Override as the import left it. No export can carry it, so Set up
  fixes it.

## PR 3: Update templates with one click, in the add-on

- Needs "Adding and saving from the add-on" in `anki-addon.md`, which ships the snapshot and
  `versions.json`.
- The status also reads `modelTemplates` and `modelStyling`, and classifies each part as current,
  behind or customized against the snapshot (imported with Vite's `?raw`) and `versions.json`. A
  card type missing from either side is its own state. The classification is a pure function in
  `packages/anki/src/`.
- A non-blocking notice beside the connection status, shown only while some part is behind. It
  says what changed, and offers Update. A customized part shows nothing until PR 4.
- An add-on request that updates only the parts it names, through `col.models`. It re-reads the
  note type first, hashes each part against `versions.json`, and refuses any part that isn't
  behind. That way a stale page can't overwrite an edit made meanwhile, like the `mod` check on a
  save. The check gets shared cases in `tests/contract/`.
- Tests for each state's classification, a component test for the notice, and the request's
  contract cases.

## PR 4: Choose for a customized template

- A customized part shows in the notice as a diff against the snapshot, with "Keep mine" and "Use
  the new version". The update request replaces a customized part only when it says to.
- **Open:** whether "Keep mine" is remembered. If not, someone who customized their Styling on
  purpose sees the notice on every visit. Wait and see before remembering it.

## PR 5: Set up Anki with one button, in the add-on

- When the status has no `Hebrew` note type, the editor offers "Set up Anki for me". It lists
  what will be created, then the add-on imports its bundled starter deck with
  `col.import_anki_package`. The path is resolved from the add-on's folder, never hard-coded.
- The same click sets each card type's Deck Override, its template's `did`: `Hebrew::Production`
  for Production and the variants, `Hebrew` for Reading and Listening. Limited to our note type's
  card types, and to the deck alone.
- The status also reads the overrides. When a recall card type's doesn't name
  `Hebrew::Production`, which a collection set up by hand can drift to, the notice offers to set
  them, without blocking.
- With FSRS off, Set up says so and how to turn it on.
- README: "Setting up another learner's Anki" becomes installing the add-on and clicking the
  button.

## Verification

- `pnpm lint && pnpm check && pnpm test` for each PR, and `just lint && just check && just test`
  for those that touch the add-on. A screenshot of each state of the notice and of Set up.
- `pnpm snapshot-note-type` against my Anki writes no diff on a second run.
- After PR 2, a fresh profile that imports the starter deck reads each sample's word aloud on
  each card type, and each sample has a Listening card.
- In the add-on's dev data folder:
  1. A fresh collection offers Set up, and afterwards cards land in the right decks with the
     presets, and a note added afterwards puts its Production card in `Hebrew::Production`.
  2. Swap in an older template: the editor offers Update, and after it the notice clears, with no
     full-sync modal.
  3. Hand-edit a template: the editor shows a diff and changes nothing until I choose.
  4. Adding a note still works throughout.

## Relation to `anki-addon.md`

PRs 1–2 land now, in any order with that plan's PRs. PRs 3–5 land after its "Adding and saving
from the add-on", and its first release to a classmate waits for PR 5.
