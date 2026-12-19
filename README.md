# Anki Hebrew Card Creation

**New here? [The site](https://eric-arellano.github.io/anki-hebrew-card-creation/) shows what
this does, with pictures.** This README is for running and changing the code.

A Hebrew Anki deck, and a local editor that fills in its cards: type a word, and it looks it up
offline, checks your deck for it, and adds the note to Anki when you click.

![The editor with the noun חתול typed in and filled in from Wiktionary: its pointed spelling, root
and meaning.](apps/docs/src/assets/showcase/hero.png)

## Try it

The starter deck holds the note type, the `Hebrew` deck and three sample notes, so you can see the
cards before setting up the editor. Set up Anki once:

1. In Anki desktop, choose File › Import and pick
   [`starter-deck/Hebrew.apkg`](starter-deck/Hebrew.apkg). Turn on "Import any deck presets",
   which is off by default, and click Import. It brings the note type, the `Hebrew` deck and its
   `Hebrew::Production` subdeck, the sample notes, and the `Hebrew Production` preset, which
   schedules recall apart from recognition. Keep the sample notes or delete them.
2. Turn on FSRS, Anki's newer scheduler. It is a setting of the whole collection, so the import
   can't bring it. Click the gear beside `Hebrew`, choose Options, turn on FSRS and click Save.
3. Tell each card type which deck its new cards go to. The import can't carry this setting,
   because it names the deck by an ID that only the original collection has. Choose Tools › Manage
   Note Types, select `Hebrew` and click Cards. Then, for each of the five card types in the Card
   Type menu at the top, choose Options › Deck Override and pick its deck:

   | Card type                        | Deck                 | Because it asks you to…        |
   | -------------------------------- | -------------------- | ------------------------------ |
   | Reading, Listening               | `Hebrew`             | recognize the Hebrew           |
   | Production, Variant 1, Variant 2 | `Hebrew::Production` | recall the Hebrew from English |

   Every card type gets a deck; none is left off. Pick `Hebrew` itself, never `Default`, which is
   an unrelated deck Anki makes in every collection. Then click Save.

The editor is built for this note type, which `packages/anki/src/note-type.ts` describes. To
adapt it, edit that file. After you edit a card template or the Styling in Anki, run
`pnpm snapshot-note-type` to record them in the repo.

## Requirements

- [Anki](https://apps.ankiweb.net/) desktop, running while you use the tool, set up as in
  [Try it](#try-it).
- The [AnkiConnect](https://ankiweb.net/shared/info/2055492159) add-on.
- [Node.js](https://nodejs.org/) 24 or newer, and [pnpm](https://pnpm.io/installation).
- Optionally, an Anthropic API key, set up as in [Claude](#claude).

## Setup and running

Download the dictionary, an extract of English Wiktionary's Hebrew entries: on
[kaikki.org's Hebrew page](https://kaikki.org/dictionary/Hebrew/), download the postprocessed
JSONL (about 60 MB) and save it as `data/kaikki.org-dictionary-Hebrew.jsonl`. Then index it, which
takes a few seconds; lookups fail until you do:

```sh
pnpm install
pnpm build-index
pnpm dev       # http://127.0.0.1:5173
```

Or build it once and run that:

```sh
pnpm build
pnpm start     # http://127.0.0.1:3000
```

To pick up a newer Wiktionary, download the file again and rerun `pnpm build-index`. The editor
says when the index is older than the file.

It writes a note only when you click Add to deck or Save changes, and never deletes one; review
and delete cards in Anki.

### Try it without your Anki

To work on the editor without touching your collection, run it against a sandbox Anki: Anki's own
engine on a throwaway copy of the starter deck, with a small test dictionary. It needs
[uv](https://docs.astral.sh/uv/), and neither Anki desktop nor the downloaded dictionary.

```sh
pnpm sandbox                 # the starter deck alone
pnpm sandbox same-meaning    # plus the notes a scenario in tests/scenarios/ names
```

Your own Anki may stay open beside it. Add to deck and Save changes land in the sandbox, and Ctrl-C
deletes it. The terminal shows how to start over from a scenario without restarting. In the
sandbox, Claude answers with replies recorded from real calls, which a scenario such as
`claude-suggest-sefer` queues, so nothing bills your key, even with one in `.env`.
`SANDBOX_CLAUDE=off pnpm sandbox` shows the editor as it is without a key. Its pictures are
from Wikimedia Commons, and every recording is the same tone.

### Screenshot tests

`apps/editor/e2e/__screenshots__/` holds an image of each state of the editor the specs beside it
reach, and CI fails when the editor renders one differently. The failed run's `screenshots`
artifact then holds the images CI rendered, ready to commit, and `screenshot-diffs` shows what
changed. To compare locally you need Docker too, for the browser that takes them:

```sh
pnpm test:screenshots      # compare
pnpm screenshots:update    # rewrite the images that changed, after a change you meant
```

The first run pulls Playwright's browser image, a couple of gigabytes, and leaves its container
running for the next. Writing an image needs [oxipng](https://github.com/oxipng/oxipng) too, which
compresses it (`brew install oxipng`).

`pnpm showcase` rewrites the pictures in `apps/docs/src/assets/showcase/` that the site shows,
from the same sandbox. Nothing compares them, so run it when they would mislead.

### The site

The site's pages are Markdown in `apps/docs/src/content/docs/`, built with
[Starlight](https://starlight.astro.build/). Each push to `main` publishes it to GitHub Pages. To
preview a change:

```sh
pnpm site      # http://localhost:4321/anki-hebrew-card-creation/
```

`pnpm test` fails on a link within the site that leads nowhere. `pnpm site:check-external-links`
also checks the links to other sites, so run it after adding one.

### Keep it running (macOS)

To have the built app start at login and come back if it crashes, without a terminal open, install
it as a launchd agent. Clone this folder outside `~/Documents` and `~/Desktop`, which macOS guards
and iCloud may sync. Then:

```sh
pnpm build
pnpm launch-agent install
```

Bookmark `http://127.0.0.1:3000`. Anki desktop must be open to add cards. The log is
`~/Library/Logs/local.anki-hebrew-card-creation.log`.

The agent also checks for new code daily at 4 AM, or on wake if the Mac was asleep, and does
nothing when there is none. To update right away, run `pnpm run self-update`. It pulls, reinstalls,
rebuilds, reindexes the dictionary when the indexing code changed, and restarts the app. It stops,
leaving the running app untouched, if git or the build fails or you have local edits. An update
that stops runs again the next day. Run
`pnpm launch-agent install` again once to turn on the daily check.

After you rebuild or edit `.env`, run `pnpm launch-agent restart`. To stop it for good, run
`pnpm launch-agent uninstall`. If you upgrade Node or pnpm with something other than Homebrew,
run `install` again.

## Claude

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

To see how Claude does after changing a prompt or its settings, `pnpm eval check` reviews a set
of notes with mistakes planted in them, `pnpm eval verb-meanings` grades the prepositions it
suggests for a set of verbs, and `pnpm eval suggest` prints suggestions to read. Each bills your
key, a dollar or two a run.

The server only listens on `127.0.0.1`. Don't expose it: anything that can reach it can change the
notes in your collection, add new ones and add files to its media folder.

## Sharing

### Setting up another learner's Anki

For someone else to make cards for their own deck on their own Mac:

1. Install Anki desktop and AnkiConnect on their Mac, and add Anki to their Login Items, so it
   is open whenever the app is.
2. Set up their Anki as in [Try it](#try-it). To start them from your notes instead of the sample
   ones, import your deck as in [Sharing your deck](#sharing-your-deck), then do steps 2 and 3.
3. Clone this folder, download the dictionary and set up `.env` as above, then follow
   [Keep it running](#keep-it-running-macos). Install Node and pnpm with Homebrew. Afterwards,
   `pnpm run self-update` is all an update takes.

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

## What it reads on your machine

- **The dictionary** you saved in `data/`, and the index built from it.
- **Your Downloads folder, for Forvo pronunciations.** Download a word's MP3 from Forvo, come back
  to the tab, and the editor attaches it. Downloading from Forvo needs a paid Forvo account; audio
  is optional, and any MP3 works. The editor lists the folder's names,
  reads only the files that look like Forvo downloads, and never writes there. Set
  `FORVO_DOWNLOADS` in `.env` to look in another folder. On macOS, the first look asks whether your
  terminal may read Downloads, or `node` when it runs at login. If you'd rather not allow it,
  choose or drop the MP3 instead.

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

The code is [MIT](LICENSE). Wiktionary's content, including the dictionary extract, any test
fixtures taken from it and the forms in the starter deck's sample notes, is
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) and keeps that license. The editor
ships the Noto Sans and Noto Sans Hebrew fonts, under the
[SIL Open Font License](apps/editor/static/fonts/OFL.txt).
