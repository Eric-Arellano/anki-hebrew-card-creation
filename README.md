# Hebrew Card Helper

**New here? [The site](https://eric-arellano.github.io/anki-language-card-helper/he/) shows what
this does, with pictures.** This README is for running and changing the code.

A Hebrew Anki deck, and a card helper that fills in its cards. You type a word, and the card
helper looks it up offline, checks your deck for it, and adds it to Anki when you click.

![The editor with the noun חתול typed in and filled in from Wiktionary: its pointed spelling, root
and meaning.](apps/docs/src/assets/showcase/hero.png)

## Set up Anki

The starter deck holds the note type, the `Hebrew` deck and three sample notes, so you can see the
cards before you set up the editor. Set up Anki once:

1. In Anki desktop, choose File › Import and pick
   [`starter-deck/Hebrew.apkg`](starter-deck/Hebrew.apkg). Turn on "Import any deck presets",
   which is off by default, and click Import. The import brings:
   - the `Hebrew` note type;
   - the `Hebrew` deck and its `Hebrew::Production` subdeck;
   - the `Hebrew Production` preset, which schedules recall apart from recognition;
   - three sample notes, which you can keep or delete.
2. Turn on FSRS, Anki's newer scheduler. The import can't, because FSRS is a setting of the whole
   collection. Click the gear beside `Hebrew`, choose Options, turn on FSRS and click Save.
3. Tell each card type which deck its new cards go to. The import can't carry this setting either,
   because it names the deck by an ID that only the original collection has. Choose Tools › Manage
   Note Types, select `Hebrew` and click Cards. Then, for each of the five card types in the Card
   Type menu at the top, choose Options › Deck Override and pick its deck:

   | Card type                        | Deck                 | Because it asks you to…        |
   | -------------------------------- | -------------------- | ------------------------------ |
   | Reading, Listening               | `Hebrew`             | recognize the Hebrew           |
   | Production, Variant 1, Variant 2 | `Hebrew::Production` | recall the Hebrew from English |

   Give every card type a deck. Pick `Hebrew` itself, never `Default`, which is an unrelated deck
   Anki makes in every collection. Then click Save.

## Run the editor

You need:

- [Anki](https://apps.ankiweb.net/) desktop, set up as above, and open while you use the editor.
- The [AnkiConnect](https://ankiweb.net/shared/info/2055492159) add-on.
- [Node.js](https://nodejs.org/) 24 or newer, and [pnpm](https://pnpm.io/installation).
- The dictionary, an extract of English Wiktionary's Hebrew entries. On
  [kaikki.org's Hebrew page](https://kaikki.org/dictionary/Hebrew/), download the postprocessed
  JSONL, about 60 MB, and save it as `data/kaikki.org-dictionary-Hebrew.jsonl`.

Then index the dictionary, which takes a few seconds, and start the editor:

```sh
pnpm install
pnpm build-index
pnpm dev       # http://127.0.0.1:5173
```

Or build it once and run the build:

```sh
pnpm build
pnpm start     # http://127.0.0.1:3000
```

To pick up a newer Wiktionary, download the file again and rerun `pnpm build-index`. The editor
says when the index is older than the file.

The editor writes a note only when you click Add to deck or Save changes, and never deletes one.
Review and delete cards in Anki.

### Claude

Claude is optional. It suggests examples and hints. It shortens Wiktionary's meanings, and for a verb
it fills in their prepositions. It also checks a note before each add or save, and you can save past
what it finds. The suggestions and the check need the dictionary index. Without an Anthropic API key,
the editor hides Claude, and everything else works.

To turn Claude on, create a key in the [Claude Console](https://platform.claude.com/) and set a
monthly spend limit there. Put the key in a `.env` file at the top of this folder, which git
ignores, and restart the server:

```sh
ANTHROPIC_API_KEY=sk-ant-...
```

### Keep it running (macOS)

To have the built app start at login and come back if it crashes, install it as a launchd agent.
Clone this folder outside `~/Documents` and `~/Desktop`, which macOS guards and iCloud may sync.
Then:

```sh
pnpm build
pnpm launch-agent install
```

Bookmark `http://127.0.0.1:3000`. The log is `~/Library/Logs/local.anki-hebrew-card-creation.log`.

The agent checks for new code daily at 4 AM, or on wake if the Mac was asleep. To update right
away, run `pnpm run self-update`. It pulls, reinstalls, rebuilds, reindexes the dictionary when
the indexing code changed, and restarts the app. If git or the build fails, or you have local
edits, it stops and leaves the running app untouched, and tries again the next day.

- After you rebuild or edit `.env`, run `pnpm launch-agent restart`.
- After you upgrade Node or pnpm with something other than Homebrew, run `pnpm launch-agent
  install` again.
- If you installed the agent before it checked for updates, run `pnpm launch-agent install` again
  once to turn the check on.
- To stop it for good, run `pnpm launch-agent uninstall`.

### Setting up another learner's Mac

For someone else to make cards for their own deck on their own Mac:

1. Install Anki desktop and AnkiConnect, and add Anki to their Login Items, so it is open whenever
   the app is.
2. Set up their Anki as in [Set up Anki](#set-up-anki). To start them from your notes instead of
   the samples, have them import your deck as
   [the site's sharing page](https://eric-arellano.github.io/anki-language-card-helper/he/sharing/)
   says, then do steps 2 and 3.
3. Install Node and pnpm with Homebrew. Clone this folder, download the dictionary and set up
   `.env` as above, then follow [Keep it running](#keep-it-running-macos). Afterwards,
   `pnpm run self-update` is all an update takes.

If they want Claude, give them a key from its own workspace in the Claude Console. It keeps their
spend separate, with its own limit, and you can revoke it without touching yours.

A change to the note type, such as a new field, reaches them with your next shared deck, and their
editor needs the matching code. Push the code before you share the deck, so their daily update
has it.

## Develop

`AGENTS.md` holds the rules for changing the code. Before saying a change works, run:

```sh
pnpm lint && pnpm check && pnpm test
```

A change to the Python under `apps/addon/` also needs `just lint && just check && just test`,
which take [uv](https://docs.astral.sh/uv/). The tests open the last `pnpm build` in Anki.

### The sandbox

To work on the editor without touching your collection, run it against a sandbox Anki: Anki's own
engine on a throwaway copy of the starter deck, with a small test dictionary. It needs
[uv](https://docs.astral.sh/uv/), and neither Anki desktop nor the downloaded dictionary.

```sh
pnpm sandbox                 # the starter deck alone
pnpm sandbox same-meaning    # plus the notes a scenario in tests/scenarios/ names
```

Your own Anki may stay open beside it. Add to deck and Save changes land in the sandbox, and
Ctrl-C deletes it. The terminal shows how to start over from a scenario without restarting.

In the sandbox, Claude replays replies recorded from real calls, which a scenario such as
`claude-suggest-sefer` queues. Nothing bills your key, even with one in `.env`. To see the editor
as it is without a key, run `SANDBOX_CLAUDE=off pnpm sandbox`. The sandbox's pictures are from
Wikimedia Commons, and every recording is the same tone.

### The Anki add-on

The editor is moving into an Anki add-on. So far, the add-on can do everything but ask Claude. To try
it, open a second Anki that has it installed, with the dictionary index if you have built one:

```sh
pnpm build
just anki
```

Then choose Tools → Hebrew card helper. This Anki starts from the starter deck and keeps what you do
in `apps/addon/.anki/`. Delete that folder to start over. Your own Anki may stay open beside it.
After a change to the editor or the Python, quit it and run both commands again.

To see each change to the editor as you save it, run `just anki-dev` instead. It opens the same Anki
with the editor from a dev server, and needs no build. A change to the Python still needs a restart.

### Releasing the add-on

A release is one file, `hebrew-card-helper.ankiaddon`, which someone installs by opening it. To build
it from your checkout, which builds the editor and the dictionary index first, run:

```sh
just package    # apps/addon/dist/hebrew-card-helper.ankiaddon
```

To release what is on `main`, push a tag. CI builds the file and drafts a GitHub Release with it,
which you then publish on GitHub:

```sh
git fetch origin && git tag v0.1.0 origin/main && git push origin v0.1.0
```

Every release ships the dictionary that
[`dictionary-source.json`](apps/addon/src/hebrew_editor/packaging/dictionary-source.json) names, and
`just package` refuses any other. CI takes it from a GitHub Release of its own. To ship a newer one:

1. Download it into `data/`, as in [Run the editor](#run-the-editor).
2. Put the date of its Wiktionary dump, which kaikki.org's page gives, and its `shasum -a 256` in
   `dictionary-source.json`.
3. Upload it, with that date in place of this one, and then merge the change:

   ```sh
   gzip --keep data/kaikki.org-dictionary-Hebrew.jsonl
   gh release create dictionary-2026-10-01 data/kaikki.org-dictionary-Hebrew.jsonl.gz \
     --latest=false --title "Dictionary, 2026-10-01" \
     --notes "Hebrew entries of English Wiktionary (https://en.wiktionary.org/), by its contributors, under CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). Extracted by https://kaikki.org/dictionary/Hebrew/ from the 2026-10-01 dump."
   ```

### Screenshot tests

`apps/editor/e2e/__screenshots__/` holds an image of each state of the editor that the specs
beside it reach, and CI fails when the editor renders one differently. The failed run's
`screenshots` artifact then holds the images CI rendered, ready to commit, and `screenshot-diffs`
shows what changed.

To compare locally, you also need Docker, for the browser that takes them, and
[oxipng](https://github.com/oxipng/oxipng) to write an image (`brew install oxipng`):

```sh
pnpm test:screenshots      # compare
pnpm screenshots:update    # rewrite the images that changed, after a change you meant
```

The first run pulls Playwright's browser image, a couple of gigabytes, and leaves its container
running for the next.

### The note type

The editor is built for the `Hebrew` note type, which `packages/anki/src/note-type.ts` describes.
To adapt the editor, edit that file. After you edit a card template or the Styling in Anki, run
`pnpm snapshot-note-type` to record them in the repo.

### Claude's prompts

To see how Claude does after you change a prompt or its settings, run an eval. Each bills your
key, a dollar or two a run.

- `pnpm eval check` reviews a set of notes with mistakes planted in them.
- `pnpm eval meanings` grades how Claude improves the meanings of a set of words.
- `pnpm eval suggest` prints suggestions for you to read.

### The site

The site is for learners. Its pages are Markdown in `apps/docs/src/content/docs/`, built with
[Starlight](https://starlight.astro.build/), and each push to `main` publishes it to GitHub Pages.
To preview a change:

```sh
pnpm site      # http://localhost:4321/anki-language-card-helper/he/
```

`pnpm test` fails on a link within the site that leads nowhere. After you add a link to another
site, run `pnpm site:check-external-links` too.

`pnpm showcase` rewrites the pictures and cards in `apps/docs/src/assets/showcase/` from the
sandbox, and `just anki-screens` the pictures of Anki's own windows, from Anki desktop on a scratch
folder. Nothing compares them, so run them when they would mislead, as after an Anki update.

## Privacy and security

[The site's privacy page](https://eric-arellano.github.io/anki-language-card-helper/he/privacy/) says
what the editor reads and what it sends to Anthropic. Two more things matter to whoever runs it:

- **The server listens only on `127.0.0.1`.** Don't expose it. Anything that can reach it can
  change the notes in your collection, add new ones and add files to its media folder.
- **The editor reads your Downloads folder** for Forvo pronunciations, which take a paid Forvo
  account to download. To look in another folder, set `FORVO_DOWNLOADS` in `.env`. On macOS, the first look asks whether your terminal may read
  Downloads, or `node` when the app runs at login.

## Licenses

The code is [MIT](LICENSE). Wiktionary's content, including the dictionary extract, any test
fixtures taken from it and the forms in the starter deck's sample notes, is
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) and keeps that license. The editor
ships the Noto Sans and Noto Sans Hebrew fonts, under the
[SIL Open Font License](apps/editor/static/fonts/OFL.txt).
