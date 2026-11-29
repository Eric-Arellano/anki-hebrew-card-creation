# Anki Hebrew Card Creation

A local helper for making Hebrew Anki cards. You type a word, and it does the rote part: lookup
links, the pointed forms, the plural and gender fields, and a check for whether the word is
already in your deck. Paste, drop or pick images and MP3 recordings, and it stores them in Anki
when you click Add to deck. Open a note already in the deck and it saves your changes to it when
you click Save changes, after showing what will change. It writes a note only when you click, and
never deletes one; review and delete cards in Anki.

It is built for my own deck and note type, which `src/lib/note-type.ts` describes. To adapt it,
edit that file.

## Requirements

- [Anki](https://apps.ankiweb.net/) desktop, running while you use the tool.
- The [AnkiConnect](https://ankiweb.net/shared/info/2055492159) add-on.
- [Node.js](https://nodejs.org/) 24 or newer.
- Optionally, an Anthropic API key, set up as in [Claude](#claude).

## Setup and running

Download the dictionary, an extract of English Wiktionary's Hebrew entries: on
[kaikki.org's Hebrew page](https://kaikki.org/dictionary/Hebrew/), download the postprocessed
JSONL (about 60 MB) and save it as `data/kaikki.org-dictionary-Hebrew.jsonl`. Then index it, which
takes a few seconds; lookups fail until you do:

```sh
npm install
npm run build-index
npm run dev      # http://127.0.0.1:5173
```

Or build it once and run that:

```sh
npm run build
npm start        # http://127.0.0.1:3000
```

To pick up a newer Wiktionary, download the file again and rerun `npm run build-index`. The editor
says when the index is older than the file.

### Keep it running (macOS)

To have the built app start at login and come back if it crashes, without a terminal open, install
it as a launchd agent. Clone this folder outside `~/Documents` and `~/Desktop`, which macOS guards
and iCloud may sync. Then:

```sh
npm run build
npm run launch-agent install
```

Bookmark `http://127.0.0.1:3000`. Anki desktop must be open to add cards. The log is
`~/Library/Logs/local.anki-hebrew-card-creation.log`.

The agent also checks for new code daily at 4 AM, or on wake if the Mac was asleep, and does
nothing when there is none. To update right away, run `npm run self-update`. It pulls, reinstalls,
rebuilds, reindexes the dictionary when the indexing code changed, and restarts the app. It stops,
leaving the running app untouched, if git or the build fails or you have local edits. Run
`npm run launch-agent install` again once to turn on the daily check.

After you rebuild or edit `.env`, run `npm run launch-agent restart`. To stop it for good, run
`npm run launch-agent uninstall`. If you upgrade Node with something other than Homebrew or the
official installer, run `install` again.

### Setting up another learner's Anki

For someone else to make cards for their own deck on their own Mac:

1. Install Anki desktop and AnkiConnect on their Mac, and add Anki to their Login Items, so it
   is open whenever the app is.
2. Give them the note type in an `.apkg`, from the original Mac, so it matches
   `src/lib/note-type.ts` exactly rather than being recreated by hand. Either export the whole
   deck as in [Sharing your deck](#sharing-your-deck), or, for a fresh start, select one `Hebrew`
   note in Anki's browser and choose Notes › Export Notes with scheduling left out.
3. On their Mac, import the `.apkg` with File › Import. If it held only a sample note, delete it.
4. Create a `Hebrew::Production` deck if the import didn't. In Tools › Manage Note Types ›
   `Hebrew` › Cards, check that each recall card type's Deck Override points at *their*
   `Hebrew::Production`; an override may not survive the import.
5. Clone this folder, download the dictionary and set up `.env` as above, then follow
   [Keep it running](#keep-it-running-macos). Install Node with Homebrew or the official
   installer. Afterwards, `npm run self-update` is all an update takes.

If they want Claude, a key from its own workspace in the Claude Console keeps their spend separate,
with its own limit, and lets you revoke it without touching yours.

### Sharing your deck

Another learner can start from your notes, drop the ones they don't want, add their own, and keep
getting your new ones. Anki matches each imported note to one already in the collection by a
hidden ID, so a re-import adds your new notes and updates your edits, and never touches their own
notes or their reviews.

**To share,** in Anki choose File › Export, pick Anki Deck Package (`.apkg`) and the `Hebrew`
deck, turn off "Include scheduling information", and keep "Include media" on. Send the file
however is easy, such as a shared iCloud Drive folder. Export the whole deck each time; there's no
need to track what they already have.

**To receive,** double-click the file and click Import, with "Update notes" set to "if newer".

**Suspend notes you don't want, rather than deleting them.** A deleted note comes back with the
next import, because Anki sees it as new; a suspended one stays suspended. In Browse, select the
notes and choose Cards › Toggle Suspend (⌘J).

A few things to know:

- **Edits to the sharer's notes** are replaced when the sharer later edits the same note. If you
  change their notes and want to keep your versions, set "Update notes" to "never": you'll still
  get new notes, but not their fixes to old ones.
- **A word you both make** arrives as a second note, since Anki matches by ID, not by word. The
  editor's check for existing notes shows both; suspend one.
- **A change to the note type**, such as a new field, comes with the import, and the app needs the
  matching code. Push the code change before sharing the deck, so the daily update has it.

### Claude

Claude suggests examples and hints, and a verb's meanings with their prepositions. It also checks
a note before each add or save, which you can save past. The suggested examples and hints and the
check need the dictionary index too.

Claude is optional. Without an Anthropic API key, the editor hides it and adds and saves notes
without the check; everything else works. To turn it on, create a key in the
[Claude Console](https://platform.claude.com/), set a monthly spend limit there, and put the key in
a `.env` file at the top of this folder, which git ignores:

```sh
ANTHROPIC_API_KEY=sk-ant-...
```

Restart the server to pick it up.

To see how Claude does after changing a prompt or its settings, `npm run eval -- check` reviews a
set of notes with mistakes planted in them, `npm run eval -- verb-meanings` grades the
prepositions it suggests for a set of verbs, and `npm run eval -- suggest` prints suggestions to
read. Each bills your key, a dollar or two a run.

The server only listens on `127.0.0.1`. Don't expose it: anything that can reach it can change the
notes in your collection, add new ones and add files to its media folder.

## What it reads on your machine

- **The dictionary** you saved in `data/`, and the index built from it.
- **Your Downloads folder, for Forvo pronunciations.** Download a word's MP3 from Forvo, come back
  to the tab, and the editor attaches it. It lists the folder's names, reads only the files that
  look like Forvo downloads, and never writes there. Set `FORVO_DOWNLOADS` in `.env` to look in
  another folder. On macOS, the first look asks whether your terminal may read Downloads, or `node` when it
  runs at login. If you'd rather not allow it, choose or drop the MP3 instead.

## What it sends over the network

- **To AnkiConnect, on your machine:** read-only queries about your decks, note types and notes,
  and reads of their images and audio, plus the calls that add a note, save an edited one and store
  images and audio in your media folder.
- **To Anthropic, only when you ask for suggestions, a check or a save:** the word you're editing,
  its part of speech and its fields' text, and the dictionary's definitions of other entries
  spelled the same. Suggesting a verb's meanings also sends its own entry's definitions and the
  prepositions it names. Images, audio and the rest of your deck stay on your machine.
- **To other third-party sites:** nothing. Links to Wiktionary, Pealim, Forvo and image search are
  only opened when you click them.

## Licenses

The code is [MIT](LICENSE). Wiktionary's content, including the dictionary extract and any test
fixtures taken from it, is [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) and
keeps that license.
