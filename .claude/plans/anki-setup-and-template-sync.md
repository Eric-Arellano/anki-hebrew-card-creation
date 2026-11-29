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

The editor already blocks saving when Anki's fields and `note-type.ts` disagree
(`ankiStatusProblem` in `src/lib/api/anki.ts`, from `server/anki/status.ts`). That is the
dangerous divergence, because a save would write fields that don't exist. A template or styling
difference corrupts no note, but it makes cards ask or show the wrong thing.

So the app should set Anki up and keep the templates current. It must never overwrite a change
someone made on purpose, and never ask for a confirmation that isn't needed.

Everything here goes through AnkiConnect, so it needs nothing from `anki-addon.md` and makes
setup easier for learners on the Node install now. When the add-on replaces AnkiConnect, it
carries these calls over with the rest.

### What was established

- **AnkiConnect never prompts for calls from our server.** `requestPermission` only matters for
  browser origins outside its `webCorsOriginList`. So every prompt the learner sees is one of ours.
- **Adding or removing a card type or field changes the schema**, and Anki then asks for a full
  sync in a modal: exactly the confusing prompt to avoid.
- **AnkiConnect can't install itself**, so installing it stays a manual step until the add-on
  replaces it.
- **AnkiConnect has writes for templates, Styling and import**: `updateModelTemplates`,
  `updateModelStyling` and `importPackage`. **Open:** whether anything sets a card type's Deck
  Override. None of its documented model actions does.
- **Help text lives in the Styling as well as the templates.** The Production front's hint is a
  `content:` on `.answer-shape.pos-…::after`.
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
- **File › Import, and AnkiConnect's `importPackage`, run `col.import_anki_package`**, with
  `merge_notetypes`, `with_scheduling` and `with_deck_configs` all on.
- **FSRS is on or off for the whole collection**, in the `fsrs` config key, not in a preset, so
  importing the starter deck can't turn it on. Only the rest of a preset is per deck.
- **Presets come with an import only when asked for.** File › Import has "Import any deck
  presets", off by default; with it on, a fresh profile got `Hebrew::Production` on its own
  `Hebrew Production` preset. A notes export (Notes › Export Notes) carries no presets at all.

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
  SHA-256 to `src/lib/anki/note-type/versions.json`, keyed by the part's file name.
  `hashPart` in `src/lib/anki/note-type-snapshot.ts` uses Web Crypto, so the browser hashes
  Anki's live copy the same way. A card type that no longer exists keeps its versions. Comparing Anki's live copy, part by part
  (each card side, and the CSS), gives one of three states:
  - *current*: it matches today's snapshot;
  - *behind*: it matches an older one, so nobody edited it and updating is safe;
  - *customized*: it matches none, so someone changed it on purpose.
- **Hashes compare exactly**, after normalizing line endings. They decide only whether a part is
  current or behind, where an exact match is the point.
- **A customized part that keeps the key pieces is fine.** Someone who raises the font size or
  rewords a hint should pay nothing for it. The key pieces are derived from today's snapshot,
  never listed by hand:
  - a card side keeps every `{{…}}` tag, since the tags put fields on the card, and
    `{{type:Answer}}` grades Production;
  - the Styling keeps every selector, since its classes are what the templates and the editor's
    HTML use (`answer-shape`, `prep`, `g-m`). The declarations under them may change, `content:`
    hints included.

  So a part matching no version is *customized* when it keeps them and *incompatible* when it
  drops one. A newer snapshot that adds a tag or a selector turns an old customized copy
  incompatible, which is how a customized copy learns it needs the update.
  *Rejected: markers written into Anki's templates and Styling, because someone would have to add
  them by hand and keep them through every edit, and derived pieces need neither.*
- **Nothing in Anki changes without a visible click.** That matches how notes work today.
  - Behind parts get a banner: what changed, and an Update button.
  - Customized parts get nothing: they work.
  - Incompatible parts name what's missing, with a diff and an explicit choice: keep mine, or take
    the new version.
  - *Rejected: updating behind parts automatically after an update, because cards that change
    overnight with no one asking are confusing.*
- **Template differences warn; they don't block.** Fields keep blocking, as today.
- **A card type added or removed is never automated**, because of Anki's full-sync modal. The
  editor names the card type, and the update notes say how to add it by hand.
- **Setting up is one button, offered only when Anki has no `Hebrew` note type.** "Set up Anki
  for me" lists what it will create (the note type, the decks, their presets, three sample notes)
  and imports `starter-deck/Hebrew.apkg`. It's additive and runs once, so it needs no prompt per
  step.
- **Update and Set up are writes reached from the editor's buttons alone**, like Add to deck and
  Save changes. Each PR that adds one puts its action on the allowlist as button-only, never from
  `curl`: `client.ts`, `anki-guard.sh` (which denies it) and `AGENTS.md` change together.
- *Rejected: building Update and Set up only in the add-on, because setup should get easier for
  learners on the Node install now, and the add-on can carry two requests over like the rest.*
- *Rejected: pushing templates from the repo into my own Anki with a script, because editing
  happens in Anki, and a script would be a write reachable from the terminal.*
- **With FSRS off, Set up says how to turn it on rather than turning it on**, because it changes
  scheduling for every deck in the learner's collection, not just Hebrew.
- **The starter deck is checked against the snapshot in `npm test`.** That closes the loop:
  - I edit a template in Anki;
  - my editor marks it customized;
  - I run the snapshot;
  - the test fails until the `.apkg` is re-exported;
  - once an update reaches my partner, their editor offers Update.

## PR 1: Show in the editor whether Anki's templates are current

- The status also reads `modelTemplates` and `modelStyling`, and classifies each part as
  current, behind, customized or incompatible against the snapshot (imported with Vite's `?raw`)
  and `versions.json`. A card type missing from either side is its own state. The classification,
  and the key pieces it derives (each side's `{{…}}` tags, the Styling's selectors), are pure
  functions in `src/lib/anki/`, so they move to the browser with the other reads.
- The Styling's selectors come from a first-party scan: drop comments, then take what comes before
  each `{`, splitting on commas. **Open:** whether `@media` blocks, which the Styling doesn't use
  yet, need more than skipping at-rules.
- A non-blocking notice beside the connection status. It is read-only here: it says which parts
  are behind or incompatible, naming what each incompatible part is missing, and nothing is
  written yet.
- Tests through the fake AnkiConnect client for each state, starting from the real replies in
  `tests/fixtures/anki/model-templates-hebrew.json` and `model-styling-hebrew.json`, and a
  component test for the notice.
- **Open:** if my partner drops a key piece on purpose, the notice nags forever. Wait and see
  before adding a way to dismiss it.

## PR 2: Test that the starter deck matches the snapshot

- Needs `starter-deck/Hebrew.apkg`, which is in.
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
- **Open:** once `dev-sandbox.md` lands, whether a pytest that imports the `.apkg` into a sandbox
  collection and reads it through `anki` itself is simpler than the zip reader. It would make the
  Open above moot.

## PR 3: Update templates with one click

- A route that updates only the parts it names, with `updateModelTemplates` and
  `updateModelStyling`, both new to the allowlist as button-only writes. It re-reads the note type
  first, hashes each part against `versions.json`, and refuses any part that isn't behind, unless
  the request says to replace an incompatible one. That way a stale page can't overwrite an edit
  made meanwhile, like the `mod` check on a save. Tests through the fake AnkiConnect client.
- `updateModelTemplates` takes both sides of the card types it names, so updating one side sends
  the other as Anki has it now.
- The notice from PR 1 gains Update for behind parts, and, for incompatible ones, a diff with
  "Keep mine" and "Use the new version".
- **Open:** confirm in a throwaway profile that updating a template's text doesn't trigger Anki's
  full-sync modal. Once `dev-sandbox.md` lands, a pytest there can likely settle it by comparing
  the collection's schema time before and after the update.

## PR 4: Set up Anki with one button

- When the status has no `Hebrew` note type, the editor offers "Set up Anki for me". It lists
  what will be created, then the server imports `starter-deck/Hebrew.apkg` with `importPackage`,
  new to the allowlist as a button-only write. The path is resolved from the repo's folder, never
  hard-coded.
- The import leaves each card type's Deck Override pointing at the demo profile's decks. The
  status reads the overrides and warns, without blocking, when a recall card type's doesn't name
  `Hebrew::Production`. A collection set up by hand, like my partner's, can drift there too.
- If no AnkiConnect action sets an override (see Context), the warning walks the learner through
  setting it for Production and the variants in Anki, and clears as each one is done. Otherwise
  the same click sets them, limited to our note type's card types and to the deck alone.
- With FSRS off, Set up says so and how to turn it on.
- README: "Setting up another learner's Anki" becomes installing AnkiConnect and clicking the
  button.
- **Open:** AnkiConnect documents `importPackage`'s path as relative to the media folder. Check
  that an absolute path works.
- **Open:** which read gives the overrides. `findModelsByName` likely returns each template's
  `did`, and `deckNamesAndIds` names it; both would join the allowlist as reads.
- **Open:** whether moving a new note's recall cards with `changeDeck` after `addNote` is simpler
  than any Deck Override. It would make the override, and the steps to set it, moot.
- **Open:** how the import treats an existing `Hebrew` deck.

## Verification

- `npm run lint && npm run check && npm test` for each PR.
- In a throwaway Anki profile, or the sandbox from `dev-sandbox.md` once it lands:
  1. A fresh collection offers Set up, and afterwards cards land in the right decks with the
     presets, and a note added afterwards puts its Production card in `Hebrew::Production`.
  2. Swap in an older template: the editor offers Update, and after it the notice clears, with no
     full-sync modal.
  3. Raise the font size in the Styling: the editor says nothing.
  4. Delete a `{{…}}` tag from a template: the editor shows a diff and changes nothing until I
     choose.
  5. Adding a note still works throughout.

## Relation to `anki-addon.md`

This plan needs nothing from that one, and lands in any order with it. When the add-on replaces
AnkiConnect, it carries over Update and Set up, and ships the starter deck, the snapshot and
`versions.json`. Its first release to a classmate waits for PR 4.
