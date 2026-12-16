---
name: refresh-showcase
description: Recapture the screenshots in `.github/about/` that ABOUT.md and the README show, from a throwaway Anki profile
---

The images in `.github/about/` go stale silently when the editor or the card templates change.
They are illustrative, so refresh them when they would mislead, not on every change. The starter
deck isn't exported here: `just rebuild-starter-deck` rebuilds it from the snapshot.

Everything is captured from a throwaway Anki profile, so no other card of the human's appears.
Steps marked **(human)** are theirs; wait for each. Work in your scratchpad, called `$S` below.

## Ask first

- **Claude calls cost money.** The shots below take four (about $0.04). Ask before the first.
- **Add without check, even in the demo profile.** Ask before clicking it.
- **The human's real Anki must be quit** while the demo runs: both want port 8765.

## 1. The sample notes

**(human)** In real Anki, Browse with `nid:1751686072898,1763328447550,1762227141403` (כלב, ללכת,
גדול; a `Word:` search once missed two), select the three notes, and choose Notes › Export Notes
with media and without scheduling. Then quit Anki.

## 2. The demo profile

```sh
mkdir -p "$S/anki-demo/addons21"
command cp -R ~/Library/Application\ Support/Anki2/addons21/2055492159 "$S/anki-demo/addons21/"
command rm -rf "$S/anki-demo/addons21/2055492159/__pycache__"
/Applications/Anki.app/Contents/MacOS/Anki -b "$S/anki-demo"   # in the background
```

**(human)** Get through the first-run dialog, File › Import the export, then follow the README's
[Try it](../../../README.md#try-it) steps 2 and 3. That tests them too. A notes export carries no
presets, so also give `Hebrew::Production` a preset of its own.

To check the Deck Override without asking, read a copy of the demo's `collection.anki2` (and its
`-wal`) with Python's `sqlite3`, registering a `unicase` collation: each `templates.config` blob
is protobuf, with the target deck ID in field 5.

## 3. The editor shots

```sh
mkdir -p "$S/forvo"
FORVO_DOWNLOADS="$S/forvo" pnpm dev --port 5180 --strictPort   # in the background
```

Drive it with Playwright at 1280 wide, saving into `.playwright-mcp/` (gitignored; Playwright may
write nowhere else). The app is dark only (`apps/editor/src/routes/layout.css`). Before a section shot, add
`[aria-label="Save"] { position: static !important; }`, or the sticky save bar covers it.

| Image                          | How                                                                                         |
| ------------------------------ | ------------------------------------------------------------------------------------------- |
| `hero`                         | 960×1000 viewport, top of page: חתול, choose "cat", type the meaning `cat`, blur            |
| `editor-lookup`                | Word section after typing ספר, before choosing                                              |
| `editor-noun-grammar`          | חתול: Grammar section once "cat" is chosen                                                  |
| `editor-verb-grammar`          | Grammar section for לעזוב once its entry is chosen                                          |
| `editor-duplicate`             | Word section after typing כלב                                                               |
| `editor-verb-meanings`         | לעזוב, choose its entry, Suggest meanings with Claude; Meanings section before Use these    |
| `editor-same-meaning-hint`     | Use these, change the first meaning to `to leave, depart, abandon, quit`, Suggest with Claude; Hints and examples section |
| `editor-claude-check`          | Change example 1's English to `She found her job.`, Check only; Save section                |
| `editor-media`                 | Put ללכת's and הלך's MP3s in `$S/forvo`, type ללכת without opening the note, attach the walking image, choose the הָלַךְ entry; Media section |
| `editor-edit-diff`             | Open גדול with Edit, reword the recall hint, add `בית גדול` as the reading hint; viewport crop of Hints and examples and the save bar |

The first Check only on that note found nothing, which shows little, hence the planted mistake.

## 4. The card images

Two cards need words the human's deck doesn't hold. Add them in the editor, with "No image for
this word" and Add without check (asking first):
- ספר, choosing "book", meaning `book`, reading hint `קראתי ספר`;
- עיר, choosing "city", meaning `city`.

Render the cards. Fetch `modelTemplates` and `modelStyling` for `Hebrew` and `notesInfo` for all
five notes into `templates.json`, `styling.json` and `notes.json` in one folder, and each image the notes name with `retrieveMediaFile` into
`.playwright-mcp/media/`. Then:

```sh
node .claude/skills/refresh-showcase/render-cards.mjs <that folder> .playwright-mcp/cards
```

Open each page from `file://` in a 944-wide viewport and screenshot `.pair`. The cards follow
their own stylesheet, which is light.

## 5. Encoding

```sh
ffmpeg -i <shot>.png [-vf crop=w:h:x:y] -compression_level 100 -pred mixed .github/about/<name>.png
```

Then reread each image's alt text in `ABOUT.md` and the README against what it now shows.
