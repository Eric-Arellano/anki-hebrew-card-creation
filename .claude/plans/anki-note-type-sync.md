# The app keeps Anki's note type in sync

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

The editor already blocks saving when Anki's fields and `note-type.ts` disagree
(`ankiStatusProblem` in `src/lib/api/anki.ts`, from `server/anki/status.ts`). That is the
dangerous divergence, because a save would write fields that don't exist. A template or styling
difference corrupts no note, but it makes cards ask or show the wrong thing.

So the app should set Anki up and keep the templates current. It must never overwrite a change
someone made on purpose, and never ask for a confirmation that isn't needed.

### What was established

- **AnkiConnect never prompts for calls from our server.** `requestPermission` only matters for
  browser origins outside its `webCorsOriginList`. So every prompt the learner sees is one of ours.
- **The actions:**
  - `importPackage` imports an `.apkg` from a path;
  - `updateModelTemplates` and `updateModelStyling` replace the content of existing card types
    and the CSS.
- **Adding or removing a card type or field changes the schema**, and Anki then asks for a full
  sync in a modal: exactly the confusing prompt to avoid.
- **AnkiConnect can't install itself**, so it stays the one manual step. The app can only detect
  that it's missing and say what to do.
- **The Deck Override never survives an import into another collection.** Tried in a demo profile
  (Anki 26.9.4) with File › Import of an exported notes package:
  - the import created `Hebrew` and `Hebrew::Production` with new deck IDs;
  - the Reading, Production and Listening cards landed in the deck they were exported from, but
    כלב's Variant 1 card, in `Hebrew::Production` in the export, landed in `Hebrew`;
  - each card type's override still named the exporting collection's deck IDs, which don't exist
    there.

  My own collection overrides every card type: Reading and Listening to `Hebrew`, Production and
  the variants to `Hebrew::Production`.
- **Open:** why the variant card landed in `Hebrew`. Importing the starter deck, a deck export, put
  it in `Hebrew::Production`.
- **`importPackage` runs the same importer as File › Import**: `col.import_anki_package`, with
  `merge_notetypes`, `with_scheduling` and `with_deck_configs` all on.
- **AnkiConnect's JSON-RPC API, at `/api/v1`, reads and sets the Deck Override**, which the legacy
  actions at `/` can't. `noteTypes.get` returns each card type's `deck`, and
  `noteTypes.editStructure` with an `updateTemplate` edit and a `deck` patch sets it.
- **FSRS is on or off for the whole collection**, in the `fsrs` config key, not in a preset, so
  importing the starter deck can't turn it on. Only the rest of a preset is per deck.
- **AnkiConnect reads FSRS but can't turn it on.** `collection.get` at `/api/v1` reports
  `scheduler: 'fsrs' | 'sm2'`; its preset updates keep whatever the collection has.
- **Presets come with an import only when asked for.** File › Import has "Import any deck
  presets", off by default; with it on, a fresh profile got `Hebrew::Production` on its own
  `Hebrew Production` preset. `importPackage` always passes `with_deck_configs`. A notes export
  (Notes › Export Notes) carries no presets at all.

## Decisions

- **Anki is where templates are edited; the repo is where they're recorded.** Editing in Anki
  keeps its live preview. `npm run snapshot-note-type` reads the templates and styling with
  `modelTemplates` and `modelStyling`, both allowlisted reads, and writes them into the repo to
  commit.
- **The snapshot is plain files, one per side**, in `src/lib/anki/note-type/`:
  `Reading.front.html`, `Reading.back.html`, …, and `styling.css`. That way diffs read like code.
  They are byte-exact copies of what Anki stores, so Biome must not format them: exclude the
  folder in `biome.json`.
- **Every released version of each part is remembered.** The snapshot also appends each part's
  SHA-256 to `src/lib/anki/note-type/versions.json`. Comparing Anki's live copy, part by part
  (each card side, and the CSS), gives one of three states:
  - *current*: it matches today's snapshot;
  - *behind*: it matches an older one, so nobody edited it and updating is safe;
  - *customized*: it matches none, so someone changed it on purpose.
- **The comparison is exact**, after normalizing line endings. Anything looser would need rules
  about which differences matter.
- **Nothing in Anki changes without a visible click.** That matches how notes work today.
  - Behind parts get a banner: what changed, and an Update button.
  - Customized parts get a diff and an explicit choice: keep mine, or take the new version.
  - *Rejected: updating behind parts automatically after a self-update, because cards that change
    overnight with no one asking are confusing.*
- **Template differences warn; they don't block.** Fields keep blocking, as today.
- **A card type added or removed is never automated**, because of Anki's full-sync modal. The
  editor names the card type, and the update notes say how to add it by hand.
- **Setting up is one button, offered only when Anki has no `Hebrew` note type.** "Set up Anki
  for me" lists what it will create (the note type, the decks, their presets, three sample notes)
  and imports `starter-deck/Hebrew.apkg` through `importPackage`. It's additive and runs once, so
  it needs no prompt per step.
- **The new writes follow `addNote`'s rule.** `importPackage`, `updateModelTemplates` and
  `updateModelStyling` are allowed from the app's buttons alone, never from `curl`. That changes
  the AGENTS.md hard rule, `server/anki/client.ts` and `.claude/hooks/anki-guard.sh` together. The
  "don't click without asking" rule gains Update and Set up.
- *Rejected: pushing templates from the repo into my own Anki with a script, because editing
  happens in Anki, and a script would be a write reachable from the terminal.*
- **The starter deck is checked against the snapshot in `npm test`.** That closes the loop:
  - I edit a template in Anki;
  - my editor marks it customized;
  - I run the snapshot;
  - the test fails until the `.apkg` is re-exported;
  - after my partner's daily self-update, their editor offers Update.

## PR 1: Snapshot the templates and styling into the repo

- `scripts/snapshot-note-type.ts` and an npm script for it. It uses `server/anki/client.ts`,
  which imports only `zod`, so Node runs it without Vite. It writes `src/lib/anki/note-type/` and
  appends to `versions.json`. It deletes files for card types that no longer exist.
- Commit the first snapshot. Exclude the folder in `biome.json`.
- Extend `note-type.ts`'s header: a field rename also means re-exporting the starter deck, and a
  template edit means running the snapshot.
- Test the pure part (reply → files and hashes) with a real `modelTemplates` reply saved in
  `tests/fixtures/anki/`, listed in that folder's README.

## PR 2: Show in the editor whether Anki's templates are current

- `getAnkiStatus` also calls `modelTemplates` and `modelStyling`, and classifies each part as
  current, behind or customized against the snapshot (imported with Vite's `?raw`) and
  `versions.json`. A card type missing from either side is its own state. The classification is a
  pure function in `src/lib/anki/`.
- A non-blocking notice beside the connection status. It is read-only here: it says which parts
  are behind or customized, and nothing is written yet.
- Tests through the fake AnkiConnect client for each state, and a component test for the notice.
- **Open:** if my partner customizes their styling on purpose, the notice nags forever. Wait and
  see before adding a way to dismiss it.

## PR 3: Test that the starter deck matches the snapshot

- Needs `starter-deck/Hebrew.apkg` from `about-page-and-starter-deck.md`.
- A first-party zip reader in `tests/` (central directory + `zlib.inflateRawSync`). The test opens
  the legacy `collection.anki21` with `node:sqlite`, reads `col.models` and the decks, and
  asserts:
  - the `Hebrew` model's field names equal `FIELD_NAMES`;
  - its templates and CSS equal the snapshot;
  - the deck tree is `Hebrew` and `Hebrew::Production`;
  - no note has anything in Images or Audio.
- **Open:** if Anki no longer offers the legacy export, the modern `collection.anki21b` needs
  zstd (`zlib.zstdDecompressSync`, in Node 24) and protobuf decoding for templates. Then check
  only fields and deck names, which are plain SQL tables.

## PR 4: Update templates with one click

- Allowlist `updateModelTemplates` and `updateModelStyling` for buttons only, and update the hard
  rule, `client.ts` and `anki-guard.sh` together.
- A route that updates only the parts the request names. It re-reads Anki first and refuses any
  part that isn't behind, unless the request says to replace a customized one. That way a stale
  page can't overwrite an edit made meanwhile, like the `mod` check on a save.
- The notice from PR 2 gains Update for behind parts, and, for customized ones, a diff with "Keep
  mine" and "Use the new version".
- **Open:** confirm in a demo profile that `updateModelTemplates` doesn't trigger Anki's full-sync
  modal.

## PR 5: Set up Anki with one button

- Allowlist `importPackage` for buttons only, with the same three files.
- When the status has no `Hebrew` note type, the editor offers "Set up Anki for me". It lists
  what will be created, then imports the starter deck from this checkout's
  `starter-deck/Hebrew.apkg`. The path is resolved at runtime, never hard-coded.
- Then the same click sets the Deck Override, which the import leaves pointing at the demo
  profile's decks: `Hebrew::Production` for Production and the variants, `Hebrew` for Reading and
  Listening. That needs a client for `/api/v1` beside the legacy one, and `noteTypes.editStructure`
  allowlisted for buttons only, limited to a `deck` patch on our note type's card types.
- The status also reads the overrides (`noteTypes.get`, a read) and warns, without blocking, when
  a recall card type's doesn't name `Hebrew::Production`. A collection set up by hand, like my
  partner's, can drift there too.
- **Open:** whether `noteTypes.editStructure` with only a `deck` patch triggers the full-sync
  modal. It shouldn't, since no card type or field is added or removed.
- When Anki can't be reached, say both likely causes in plain words: Anki isn't open, or
  AnkiConnect isn't installed (Tools › Add-ons › Get Add-ons, code `2055492159`).
- README: "Setting up another learner's Anki" steps 2–4 become the button.
- With FSRS off (`collection.get`), Set up says so and how to turn it on, since no call can.
- **Open:** how `importPackage` treats an existing `Hebrew` deck.

## Verification

- `npm run lint && npm run check && npm test` for each PR.
- `npm run snapshot-note-type` against my Anki writes no diff on a second run.
- In a demo profile:
  1. A fresh collection offers Set up, and afterwards cards land in the right decks with the
     presets, and a note added afterwards puts its Production card in `Hebrew::Production`.
  2. Swap in an older template: the editor offers Update, and after it the notice clears, with no
     full-sync modal.
  3. Hand-edit a template: the editor shows a diff and changes nothing until I choose.
  4. Adding a note still works throughout.

## Relation to `share-with-other-learners.md`

That plan's add-on would replace AnkiConnect with in-process calls. These buttons and their
checks are what it would port, like the add and save routes.
