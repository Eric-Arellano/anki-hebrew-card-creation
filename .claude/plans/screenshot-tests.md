# Screenshot tests

## Context

The editor is one page, with dozens of states, and most are hard to reach by hand: a homograph, a
duplicate, a verb's prepositions, Claude's findings, a spend limit, Anki unreachable. I see a state
only when I happen to reach it, and the only pictures are the ones `refresh-showcase` takes by
hand. A PR that changes how a state looks shows nothing of it in its diff.

Images committed beside the specs make a visual change part of the diff, give an agent a picture
to check its design work against, and fail CI when an image wasn't regenerated. The gate is in
place: `pnpm test:screenshots` runs the specs in `apps/editor/e2e/` against the sandbox Anki
(`apps/addon/src/hebrew_editor/sandbox/`), and CI's Screenshots job runs it on every PR. So far it
covers the empty editor, a lookup's choices, a word already in the deck, and Anki unreachable.

## Decisions

- **A gate, not a gallery.** CI fails when what the editor renders differs from the committed
  image by any pixel: `threshold: 0` and `maxDiffPixels: 0`, since any tolerance lets a real change
  pass and the image drift. A gallery nothing enforces goes stale.
- **The browser runs in a pinned container**: Playwright's own image, pinned by its linux/arm64
  digest to the `@playwright/test` version, so my Mac and CI's arm runner rasterize alike. The
  specs and the app stay on the host, and the browser reaches the editor through the Playwright
  connection (`exposeNetwork`), so it asks for 127.0.0.1, the only Host the editor accepts. One
  container, named for its Playwright version, serves every run on the machine from any worktree
  (`apps/editor/e2e/setup/browser-container.ts`).
- **Open:** Dependabot bumps `@playwright/test` but not the container's digest, which is pinned to
  that version, so its PR fails to connect. Either Dependabot ignores the package, or a check fails
  when the two versions disagree.
- *Rejected: `host.docker.internal`, because the editor refuses that Host.*
- *Rejected: comparing in the host browser, because macOS and Linux render text differently, so
  CI could never match an image made on my Mac.*
- **One file per shot, with no platform suffix**, so a shot taken outside the container fails
  instead of landing beside the real one: `e2e/__screenshots__/<spec>/<name>.png`, and
  `<spec>/mobile/<name>.png`. Locally a new shot is written on its first run; in CI a missing one
  fails.
- **Every state of the editor, at desktop and mobile width.** The editor is one route, so the unit
  is a state. Desktop is 1280 wide and mobile 390. The editor never runs on a phone, since
  AnkiMobile runs no add-ons, so mobile width guards a narrow Anki window or browser tab.
- *Rejected: a tablet width, because the layout changes only at `sm:` (640px), so a tablet shot is
  the desktop layout, narrower. Add it if a bug ever shows between the two.*
- **A state's shot is the section it concerns, and a few are the whole page.** A full-page shot
  changes whenever anything above the state grows, so with every state full-page, a PR would
  change every image and the diff would stop pointing at what changed. The whole page is captured
  empty and with a finished card, in a window as tall as the page, so the sticky save bar rests at
  the bottom. `expectScreenshots` in `e2e/lib/screenshots.ts` takes either.
- **A spec reaches its state as I would**: it names the Anki it starts from with
  `test.use({ anki: { scenario } })`, or `'closed'`, then types and clicks.
- **Each Playwright worker has its own sandbox Anki and built editor**, so specs run in parallel,
  and concurrent runs, in one worktree or several, share nothing but the container
  (`e2e/lib/test.ts`). The suite of four states runs in about 4 seconds warm.
- *Rejected: one shared sandbox with specs run one at a time, because concurrent sessions and
  worktrees have to run the suite at once.*
- **One theme.** The editor is dark only (`apps/editor/src/routes/layout.css`).
- **Ordinary PNGs in git, compressed by `oxipng`**, approved on 2026-12-14. Only an image a run
  wrote, in the worker that wrote it, so a run that writes nothing pays nothing (`compress` in
  `e2e/lib/screenshots.ts`). CI installs `oxipng` only when the gate fails, to regenerate the
  images as an artifact to download and commit.
- *Rejected: `--opt max` over the whole folder at teardown, as foodservice-insights does, because
  on these images `max` took three times as long as `--opt 4` to save nothing more.*
- *Rejected: Git LFS, for its bandwidth quotas and the setup it adds to every CI checkout.*
- **`pnpm test` stays vitest.** `pnpm test:screenshots` needs Docker and the sandbox, so it is
  its own script, and `pnpm screenshots:update` rewrites only the images that changed.

## PR 1: Every state

- The states with Claude start from a `claude-*` scenario, which queues the recorded reply
  (`tests/scenarios/`).
- The whole page with a finished card.
- A spec per section of the editor, `e2e/<section>.screenshot.ts` as `word` and `header` already
  are, grouped as `apps/editor/src/lib/components/` is: the word, grammar,
  meanings, hints and examples, media, saving, and the header's statuses. The audit fixes under
  each PR of `editor-messages-and-help.md` name the states whose messages change, so each of those
  gets a screenshot.
- A state no fixture note reaches gets one, read from my Anki with `notesInfo` and listed in the
  fixtures README.
- `anki-addon.md`'s PRs 1–5 start after this one.

## PR 2: Cards, rendered by Anki

- The sandbox renders each card type of the sample notes with Anki's own renderer, the card's
  question and answer with the note type's CSS, and a spec captures the front and back at both
  widths, since cards are studied on a phone. That replaces the imitation in `refresh-showcase`'s
  `render-cards.mjs`, and a template change in the starter deck changes the images.
- **Open:** the comparison for `{{type:Answer}}` and the play buttons come from Anki's reviewer,
  not its renderer. Either the sandbox fills them in as the reviewer does, or the shots leave them
  out.

## PR 3: The showcase from the sandbox

- `refresh-showcase` takes its editor and card images in the sandbox, so it no longer needs a
  notes export, a GUI profile or my Anki quit. Its Claude shots replay recorded replies; recording
  them for the showcase's words costs one call each, asked for first.
- The showcase's images stay in `.github/about/`, apart from the gate's. They are crops chosen to
  explain, not to guard.
- Its pictures become the sandbox's, from `tests/fixtures/media/`. Today `ABOUT.md` and the README
  show my own, which came from Google Images and aren't ours to publish. So this PR is wanted
  soon, and need not wait for PR 1 where the showcase's states don't depend on it. The stand-ins
  have to look good there too, since the showcase shows off the real app.
- **Open:** whether the starter deck should ship pictures for its three notes, from
  `tests/fixtures/media/`, now that the repo holds pictures it may publish. A card needs no
  picture, but I lean towards it. It needs no recordings, since a card reads a word without one
  aloud (`text-to-speech-fallback.md`).
- **Open:** whether the sandbox can export the starter deck too, with Anki's own package export,
  which would take the GUI out of the skill entirely.

## Verification

- `pnpm lint && pnpm check && pnpm test` and `pnpm test:screenshots` for each PR.
- `pnpm test:screenshots --repeat-each=10` passes, so each new state renders the same every time.
- A PR whose images weren't updated fails in CI.
