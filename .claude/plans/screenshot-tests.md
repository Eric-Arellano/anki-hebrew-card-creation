# Screenshot tests

## Context

The editor is one page, with dozens of states, and most are hard to reach by hand: a homograph, a
duplicate, a verb's prepositions, Claude's findings, a spend limit, Anki unreachable. I see a state
only when I happen to reach it, and the only pictures are the ones `refresh-showcase` takes by
hand. A PR that changes how a state looks shows nothing of it in its diff.

Images committed beside the specs make a visual change part of the diff, give an agent a picture
to check its design work against, and fail CI when an image wasn't regenerated. They run against
the sandbox Anki that `pnpm sandbox` runs (`apps/addon/src/hebrew_editor/sandbox/`).

## Decisions

- **A gate, not a gallery.** CI fails when what the editor renders differs from the committed
  image by any pixel: `threshold: 0` and `maxDiffPixels: 0`, since any tolerance lets a real change
  pass and the image drift. A gallery nothing enforces goes stale.
- **The browser runs in a pinned container**: Playwright's own image, pinned by digest to the
  `@playwright/test` version, so my Mac and CI rasterize alike. The specs and the app stay on the
  host, and the specs connect to the container's browser.
- *Rejected: comparing in the host browser, because macOS and Linux render text differently, so
  CI could never match an image made on my Mac.*
- **One file per shot, with no platform suffix**, so a shot taken outside the container fails
  instead of landing beside the real one. Locally a new shot is written on its first run; in CI a
  missing one fails.
- **Every state of the editor, at desktop and mobile width.** The editor is one route, so the unit
  is a state. Desktop is 1280 wide and mobile 390. The editor never runs on a phone, since
  AnkiMobile runs no add-ons, so mobile width guards a narrow Anki window or browser tab.
- *Rejected: a tablet width, because the layout changes only at `sm:` (640px), so a tablet shot is
  the desktop layout, narrower. Add it if a bug ever shows between the two.*
- **A state's shot is the section it concerns, and a few are the whole page.** A full-page shot
  changes whenever anything above the state grows, so with every state full-page, a PR would
  change every image and the diff would stop pointing at what changed. The whole page is captured
  empty and with a finished card.
- **A spec reaches its state as I would**: it resets the sandbox to a scenario, then types and
  clicks. Specs run one at a time, because they share one sandbox.
- *Rejected: a sandbox per Playwright worker, until the suite is slow enough to need it.*
- **One theme.** The editor is dark only (`apps/editor/src/routes/layout.css`).
- **Ordinary PNGs in git, compressed with `oxipng`.** `oxipng` is a dependency to approve.
- *Rejected: Git LFS, for its bandwidth quotas and the setup it adds to every CI checkout.*
- **`pnpm test` stays vitest.** `ppnpm test:screenshots` needs Docker and the sandbox, so it is
  its own script. It is run before saying a change to what the editor shows works, and CI runs it
  on every PR. `pnpm screenshots:update` rewrites the images after an intended change.
- **`@playwright/test` and the container image were approved on 2026-11-29.**
- **The editor ships Noto Sans Hebrew (OFL)**, which `--font-hebrew` already names first. Without
  it the container has neither that face nor Arial Hebrew, which macOS falls back to, so the shots
  would render a face no learner sees. Shipping it makes the container, macOS, Windows and Anki's
  webview all render the same one. Decided on 2026-11-29.

## PR 1: The gate

- Noto Sans Hebrew in `static/` with its license, loaded by `layout.css`. It changes what learners
  see, so it lands before the first image, or as a prefactor PR of its own.
- `@playwright/test`, `playwright.config.ts`, and the container, started once and reused across
  local runs. Specs in `e2e/`, named `*.screenshot.ts`, and images in `e2e/__screenshots__/`,
  nested like the specs.
- The first states, none needing Claude: the empty editor, a lookup's choices, a duplicate, and
  Anki unreachable.
- A CI job with Python for the sandbox and Docker for the browser.
- `AGENTS.md`'s "Verifying a change" gains `ppnpm test:screenshots` for changes to what the
  editor shows, and the README gains both scripts.

## PR 2: Every state

- The states with Claude reset to a `claude-*` scenario, which queues the recorded reply
  (`tests/scenarios/`).
- A spec per section of the editor, grouped as `apps/editor/src/lib/components/` is: the word, grammar,
  meanings, hints and examples, media, saving, and the header's statuses. The audit fixes under
  each PR of `editor-messages-and-help.md` name the states whose messages change, so each of those
  gets a screenshot.
- A state no fixture note reaches gets one, read from my Anki with `notesInfo` and listed in the
  fixtures README.
- `anki-addon.md`'s PRs 1–5 start after this one.

## PR 3: Cards, rendered by Anki

- The sandbox renders each card type of the sample notes with Anki's own renderer, the card's
  question and answer with the note type's CSS, and a spec captures the front and back at both
  widths, since cards are studied on a phone. That replaces the imitation in `refresh-showcase`'s
  `render-cards.mjs`, and a template change in the starter deck changes the images.
- **Open:** the comparison for `{{type:Answer}}` and the play buttons come from Anki's reviewer,
  not its renderer. Either the sandbox fills them in as the reviewer does, or the shots leave them
  out.

## PR 4: The showcase from the sandbox

- `refresh-showcase` takes its editor and card images in the sandbox, so it no longer needs a
  notes export, a GUI profile or my Anki quit. Its Claude shots replay recorded replies; recording
  them for the showcase's words costs one call each, asked for first.
- The showcase's images stay in `.github/about/`, apart from the gate's. They are crops chosen to
  explain, not to guard.
- Its pictures become the sandbox's, from `tests/fixtures/media/`. Today `ABOUT.md` and the README
  show my own, which came from Google Images and aren't ours to publish. So this PR is wanted
  soon, and need not wait for PR 2 where the showcase's states don't depend on it. The stand-ins
  have to look good there too, since the showcase shows off the real app.
- **Open:** whether the starter deck should ship pictures for its three notes, from
  `tests/fixtures/media/`, now that the repo holds pictures it may publish. A card needs no
  picture, but I lean towards it. It needs no recordings, since a card reads a word without one
  aloud (`text-to-speech-fallback.md`).
- **Open:** whether the sandbox can export the starter deck too, with Anki's own package export,
  which would take the GUI out of the skill entirely.

## Verification

- `pnpm lint && pnpm check && pnpm test` and `ppnpm test:screenshots` for each PR.
- Two runs with no change in between write no image.
- A colour changed in one section's component fails that section's images alone, at both widths,
  and `pnpm screenshots:update` rewrites only those.
- A PR whose images weren't updated fails in CI.
