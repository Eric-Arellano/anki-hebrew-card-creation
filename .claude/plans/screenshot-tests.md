# Screenshot tests

## Context

The editor is one page, with dozens of states, and most are hard to reach by hand: a homograph, a
duplicate, a verb's prepositions, Claude's findings, a spend limit, Anki unreachable. I see a state
only when I happen to reach it, and the only pictures are the ones `refresh-showcase` takes by
hand. A PR that changes how a state looks shows nothing of it in its diff.

Images committed beside the specs make a visual change part of the diff, give an agent a picture
to check its design work against, and fail CI when an image wasn't regenerated. The gate is in
place: `pnpm test:screenshots` runs the specs in `apps/editor/e2e/` against the sandbox Anki
(`apps/addon/src/hebrew_editor/sandbox/`), and CI's Screenshots job runs it on every PR. It covers
every state of the editor the sandbox reaches, a spec per section, with Claude on and off, and
each card of the starter deck's samples and of אמא as Anki renders it. What is left is the
showcase.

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
  empty and with a finished card. Every shot, of a section too, is taken in a window as tall as the
  page, so the sticky save bar rests at the bottom rather than over the section at the window's
  edge. `expectScreenshots` in `e2e/lib/screenshots.ts` takes either.
- **A spec reaches its state as I would**: it names the Anki it starts from with
  `test.use({ anki: { scenario } })`, or `'closed'`, the editor with `claude: 'off'` when it is
  the one most learners run, without a key, and with `dictionary` when the index is missing or
  older than its dictionary. What a learner does to their own Anki is a scenario that edits or
  renames as they might, on the starter deck's real notes: the fixtures stay real, and only the
  learner's typing is made up. Then it types and clicks through `e2e/lib/editor.ts`,
  whose steps wait for the deck search and Wiktionary's lookup to answer. Either blanks a line while
  it waits, and a shot taken then catches a page of another height. A new step that starts a search
  waits for it too.
- **A state is reached only with real replies.** Claude's states start from a `claude-*` scenario,
  asked as the reply was recorded, faults planted and all, since the check reports a finding only
  on a field that holds text.
  *Rejected: a shot of the sandbox's reply when no reply is queued, because Claude never says it.*
- **Each Playwright worker has its own sandbox Anki and built editor**, so specs run in parallel,
  and concurrent runs, in one worktree or several, share nothing but the container
  (`e2e/lib/test.ts`). The suite of 80 states runs in about 30 seconds warm.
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
- **Cards are rendered by Anki, then finished as its reviewer finishes them.** The sandbox's
  `/sandbox/card` (`apps/addon/src/hebrew_editor/sandbox/cards.py`) takes a card's text from
  Anki's renderer, then fills in what only the reviewer adds: the type-answer box, the comparison
  from Anki's `compare_answer`, and the play buttons. A template or Styling change in the starter
  deck changes the images. Cards are shot in light mode, at mobile width alone.
  *Rejected: desktop width for cards, because the Styling has no breakpoint, so a wide card is
  the narrow one with more room.*
  *Rejected: leaving the type-answer box and play buttons out, because the Production card's
  comparison and the Listening card are what a template change most often breaks.*
- **The starter deck's samples hold no recording**, so their cards show no play button and Anki
  makes them no Listening card. אמא, from the `two-examples` scenario, stands in for both, and
  its Production back compares a typed slip in agreement.
- **`pnpm test` stays vitest.** `pnpm test:screenshots` needs Docker and the sandbox, so it is
  its own script, and `pnpm screenshots:update` rewrites only the images that changed.

## PR 1: The showcase from the sandbox

- `refresh-showcase` takes its editor and card images in the sandbox, so it no longer needs a
  notes export, a GUI profile or my Anki quit. Its card images come from `/sandbox/card`, which
  retires the imitation in `render-cards.mjs`. They need ספר and עיר, which the sandbox doesn't
  hold yet, and the showcase's front-and-back pairing. Its Claude shots replay recorded replies; recording
  them for the showcase's words costs one call each, asked for first.
- The showcase's images stay in `.github/about/`, apart from the gate's. They are crops chosen to
  explain, not to guard.
- Its pictures become the sandbox's, from `tests/fixtures/media/`. Today `ABOUT.md` and the README
  show my own, which came from Google Images and aren't ours to publish. So this PR is wanted
  soon. The stand-ins have to look good there too, since the showcase shows off the real app.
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

## Follow-ups

What the shots show is wrong, for the UI PR that follows:
- Removing a row of examples or meanings marks the rows below it as changed, and names the last
  row as the one removed (`hints-and-examples/changes-to-a-note`).
- An English line that starts or ends in Hebrew runs right to left, punctuation and all: a note in
  the save review, and Claude's rewrites (`save/review-changes-with-claude-findings`).
- A deck note's meanings jumble their prepositions out of order (`word/same-root`).
- Claude's findings name a field by Anki's name, "Production context", not the editor's label.
- On mobile, editing a note without a part of speech squeezes Wiktionary's entries into a column
  beside the Wiktionary link (`word/mobile/editing-without-part-of-speech`), and the header's Anki
  dot drops to a line of its own under the spend-limit message.
- Past its tier's cap, the account can't raise the limit the header tells the learner to raise.
- Anki's setup problems and the dictionary's speak to a developer: a file path, `pnpm build-index`
  and `ANTHROPIC_API_KEY`, none with a next step a classmate can take (`header/anki-*`,
  `word/dictionary-*`, `meanings/claude-meanings-failed`).
- With Anki's setup broken, a finished card's save bar disables Check and add without saying why,
  and keeps Check only (`save/blocked-by-anki`).
- A Binyan Anki holds that no option offers says "isn't one of these" under a dropdown, which
  shows none of them until opened (`grammar/unoffered-binyan`).
