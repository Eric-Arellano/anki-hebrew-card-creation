# The About page and starter deck

## Context

I find the app hard to describe out loud, and a friend, even an engineer, won't read code to work
out what it does. I want a link to send and a portfolio piece. This is the showcase half of PR 3
in `share-with-other-learners.md`, without the GitHub Pages site or the community post; that plan
stays on hold.

Readers often don't know Anki, and the deck's design is half the pitch: four card types, gender
through טוב agreement and colour, verbs as infinitive plus past with a preposition per meaning.
It must not overwhelm, so the reading is layered: a 30-second version, then optional depth.

### What was established

- The card templates and styling live only in Anki today (see `anki-note-type-sync.md`).
  `modelTemplates` gives Reading, Production, Listening, Variant 1 and Variant 2. `modelStyling`
  has:
  - the gender colours (`.g-m` blue, `.g-f` pink, `.g-mf` purple);
  - the `.prep` pills that Production blanks to "?";
  - the `.answer-shape` prompts ("type the noun + the form of טוב that agrees with it", "type the
    infinitive + its past for he").
- Anki exports a note type only along with a note, so the starter `.apkg` needs sample notes.
- Images from image search and Forvo audio aren't ours to redistribute. Screenshots may show
  them; the `.apkg` must not hold them.
- Forvo downloads need a paid Forvo account. Audio is optional, and any MP3 can be dropped in,
  but the docs should say so.
- `ffmpeg` is installed (not a project dependency).

## Decisions

- **`ABOUT.md` at the root is the pitch; the README stays a getting-started guide.** The README
  opens with two lines, one hero screenshot and a link to `ABOUT.md`.
- *Rejected: a GitHub Pages site, because the repo link already opens a readable page on a phone,
  and Pages adds a workflow and a second copy of the pitch to drift.*
- **`ABOUT.md` is layered, so a reader can stop after any section:**
  1. *In 30 seconds*: Anki in two sentences (flashcards that schedule themselves), what this
     project is (a deck design plus an editor that fills it in), and the hero image.
  2. *The cards*: one line and one image per card type:
     - Reading: unpointed Hebrew → meaning;
     - Production: English → type the Hebrew;
     - Listening: audio only;
     - Variants: your own cards for irregular forms.
  3. *The details*, each a short section that can be skipped:
     - gender: טוב agreement, the colours, and `mf` taking the masculine;
     - verbs: infinitive + past, because neither predicts the other, plus binyan, root and the
       preposition pills;
     - reading without niqqud;
     - hints that tell apart words with the same meaning.
  4. *The editor*, and what it does for you:
     - an offline Wiktionary lookup that fills only what it's sure of;
     - links to Wiktionary, Pealim, Forvo and image search;
     - the duplicate check;
     - pasting images and attaching Forvo downloads automatically;
     - editing existing notes, with a diff.
     Claude is optional. Forvo needs a paid account.
  5. *Try it*: the starter deck, and a link to the README.
  It carries intent, not mechanism: no field lists. It links to `src/lib/note-type.ts` for those.
- **README order:** pitch → Try it (starter deck) → Requirements → Setup and running → Keep it
  running → Claude → Sharing (another learner, your deck) → What it reads / sends → Licenses.
  Step 2 of "Setting up another learner's Anki" (export one note by hand) becomes "import the
  starter deck". The Forvo paid-account note goes in "What it reads on your machine".
- **Images go in `.github/about/`** as optimized PNGs, light mode, each with real alt text. No
  GIFs or video. Card shots put the front and back side by side, composed with `ffmpeg`.
- **Card images are rendered from Anki's own data**: `modelTemplates`, `modelStyling`,
  `notesInfo` and `retrieveMediaFile`, all allowlisted reads, filled into an HTML page in the
  scratchpad and screenshotted with Playwright. Anki renders cards as HTML too. The renderer is
  throwaway.
- **The starter deck is `starter-deck/Hebrew.apkg`.** It is exported with "Support older Anki
  versions" on, so a test can read it with `node:sqlite` alone. It holds:
  - the `Hebrew` deck, and the `Hebrew::Production` subdeck its Deck Override points at;
  - their deck presets ("Include deck presets" on), which spare a new learner Anki's settings
    screens and which `anki-note-type-sync.md`'s setup button relies on;
  - sample notes copied from my real deck: כלב, ללכת, and an adjective I pick, with Images and
    Audio cleared and no scheduling.
- **Everything is captured from a throwaway Anki profile** (`anki -b` in the scratchpad), so no
  other card of mine appears. My real Anki must be quit meanwhile, since both want port 8765.
- **Screenshots may go stale silently.** They're illustrative, so that's acceptable. A project
  skill, `.claude/skills/refresh-showcase/SKILL.md`, records how to recapture them: the demo
  profile, which words and states, the card renderer, the `ffmpeg` composition and the alt text.

## PR 1: About page, README restructure, screenshots and starter deck

Steps marked **(me)** are mine:
1. **(me)** In real Anki, select the sample notes and choose Notes › Export Notes, with media and
   without scheduling, into the scratchpad. Then quit Anki.
2. Create the demo profile, copy AnkiConnect (`addons21/2055492159`) into it and launch it.
   **(me)** Get through Anki's first-run dialog and File › Import the export.
3. Run `npm run dev` against it, with `FORVO_DOWNLOADS` pointed at a scratch folder holding one
   of the exported MP3s under a Forvo-style name. Drive the editor with Playwright through:
   - a noun with the dictionary-filled forms and gender;
   - the duplicate and same-meaning check;
   - a verb with Claude's meanings and prepositions;
   - the media section with an image and a Forvo clip;
   - the Claude check before saving.
   Ask before the first Claude call (a few cents in all), and before clicking Save changes, even
   in the demo profile.
4. Render the card images and compose them with `ffmpeg`.
5. In the demo profile, clear Images and Audio on the sample notes through the app's Save
   changes. **(me)** Export the `Hebrew` deck as `.apkg`, with no scheduling, no media, deck
   presets on and "Support older Anki versions" on. Check that the Deck Override survived. Before
   exporting, give the demo profile's presets the settings I'd want a new learner to start with.
6. Write `ABOUT.md`, restructure `README.md`, add the refresh skill.

## Verification

- `npm run lint && npm run check && npm test`.
- Push the branch and read `ABOUT.md` and `README.md` on GitHub, including on a phone:
  - images load and have alt text;
  - anchors work.
- Import `starter-deck/Hebrew.apkg` into a second fresh demo profile:
  - the note type matches;
  - Production cards land in `Hebrew::Production`;
  - there are no broken images;
  - the editor reports no field drift.
- `git status` and the diff: nothing from `data/`, and no home paths. Check the screenshots too:
  no file paths or other deck names visible.

## After it lands

Run `/plan-advance` on `share-with-other-learners.md`. Its PR 3 shrinks to the community post,
and the Pages site gets a *Rejected* line.
