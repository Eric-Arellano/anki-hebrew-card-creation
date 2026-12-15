# A sandbox Anki to develop and test against

## Context

Anything that runs the whole editor today runs it against my real Anki. That makes three things
harder than they should be:
- An agent working on the editor has to ask before each Add to deck or Save changes, and each
  Claude click costs money, so it rarely sees the states that come after them.
- Many states are hard to reach on purpose: a duplicate, a homograph, a spend limit, Anki's fields
  disagreeing with `note-type.ts`. Reaching one means finding or making the right note in my
  collection.
- `refresh-showcase` needs a notes export from my Anki, a throwaway GUI profile, and my real Anki
  quit, because both want port 8765.

Unit tests don't have this problem: they fake AnkiConnect and Claude in-process
(`packages/anki/src/testing/fake-anki.ts`, `packages/claude/src/testing/fake-claude.ts`). The whole app now runs without my Anki,
Claude included. What's left is open below.

### What was established

- **The `anki` package on PyPI is Anki's own engine without its window.** It opens a collection in
  a temporary folder and searches, adds and saves with the same code Anki runs. It opens no window
  and no port of its own, so it can run beside my real Anki.
- **`anki-addon.md` PR 6 already planned this toolchain**: uv, ruff, ty, pytest, and `anki`, so
  tests can open a real collection without the GUI. All five were approved for this plan on
  2026-11-29, and `just` runs them since.
- **The sandbox Anki exists, in `apps/addon/`.** `anki` is pinned to 26.9.4, the version my Anki runs,
  on Python 3.13, which Anki bundles. The wheel opens a collection on CI's Linux runner as on my
  Mac. `just sandbox [scenario]` (or `uv run --project addon sandbox`) serves it on a free loopback
  port, or `--port`, and prints its URL as the first line on stdout.
- **`pnpm sandbox [scenario]` runs the whole editor against it** (`apps/editor/scripts/sandbox.ts`), with
  the fixture dictionary and an empty Forvo folder, and prints how to reset and which scenarios
  there are. Ctrl-C, or either half exiting, stops both and deletes all three. The scenarios so far
  are `bayit`, `same-meaning` and `two-examples`, plus one per recorded Claude reply
  (`claude-*`), and a pytest loads each one in the folder.
- **The sandbox replays Claude** at `/v1/messages` (`sandbox/claude.py`), and under `SANDBOX_URL`
  the editor sends Claude's requests there with a placeholder key and reports Claude as ready
  (`apps/editor/src/lib/server/ai/claude.ts`). The real SDK, pointed at a running sandbox, turns
  the replayed 429 into a `SpendLimitError` as it would the API's.
- **The starter deck's note type sends new cards to Default.** Its templates' deck overrides name
  the deck IDs of my collection, which the import replaces, so a card added after importing it
  lands in Default. A learner's Anki does the same, so the sandbox shows it rather than hiding
  it. Fixing the deck is outside this plan.
- **The starter deck holds three of my notes under their own IDs** (כלב, גדול, ללכת). Seeding a
  fixture of one replaces the starter deck's copy, since my Anki never holds two. Its note type
  orders the fields differently from mine, so `notesInfo`'s `order` differs from the fixtures'.

## Decisions

- **The sandbox is the real Anki engine on a throwaway collection, and only Claude is faked.**
  Searches, the duplicate check and writes then behave as they do in Anki, because they are Anki.
- *Rejected: a fake AnkiConnect in TypeScript, because it would reimplement Anki's search, and a
  fake that matched more loosely than Anki would show states my Anki never reaches.*
- *Rejected: a GUI demo profile for agents, because it needs a human through first run, and its
  AnkiConnect wants the port my real Anki holds.*
- **It speaks AnkiConnect's protocol for now**, at version 6, so today's server talks to it
  unchanged. It implements only the allowlisted actions, so an action off the list fails here as
  it would at the guard. `storeMediaFile` takes only `data`, never a `url` or `path`, so the sandbox
  reaches nothing either.
- **The handlers take a collection, not Anki's running app** (`hebrew_editor/ankiconnect.py`).
  Inside Anki, `mw.col` will supply the collection; here, a temporary one does. So
  `anki-addon.md`'s PR 6 reuses them, and only the AnkiConnect-shaped layer on top changes with the
  migration.
- **The collection is the starter deck plus real notes.** A reset imports
  `starter-deck/Hebrew.apkg` into a fresh collection, which brings the note type, the decks, their
  presets and the three sample notes, then adds the notes a scenario names from
  `tests/fixtures/anki/`. A state is reached through what the collection holds, not by faking an
  answer: a duplicate is a real note, and fields that disagree with `note-type.ts` are a note type
  edited in the sandbox.
- **A scenario is a JSON file in `tests/scenarios/`**, naming the fixture notes to add and anything
  else about the state, such as Anki being unreachable or Claude's replies. Specs and
  `pnpm sandbox` pick one by name. `POST /sandbox/reset` with `{"scenario": "<name>"}`, or `{}`
  for the starter deck alone, starts over from it. A scenario holds a `description`, the
  `notes` fixtures to seed and the `claude` replies to queue, and `load_scenario` (`sandbox/server.py`) refuses a key it doesn't
  know, so each new kind of state is a key added there.
- **Claude is replayed from `tests/fixtures/claude/`**, because a real call costs money and never
  answers the same way twice. The sandbox also answers `POST /v1/messages`, in order, from a queue
  of recorded replies and error bodies, each `{"status": ..., "reply": "<fixture>.json"}` in the
  scenario's `claude`. A spec fills the queue by resetting to a scenario. An empty queue answers
  with a 400 saying so, never a made-up reply. Every reply forbids a retry (`x-should-retry:
  false`), since the SDK would otherwise retry a 429 or a 5xx and take the next reply queued.
- *Rejected: choosing a reply by reading the request, because it would tie the sandbox to each
  prompt's wording.*
- **A state that needs a reply we haven't recorded costs one real call**, asked for first, and the
  reply joins the fixtures README like the others.
- **One switch, `SANDBOX_URL`, sends both Anki and Claude to the sandbox**, and `apps/editor/src/env.ts`
  accepts only a loopback origin (`parseSandboxUrl`). While it is set, the server never reads
  `ANTHROPIC_API_KEY` (`CLAUDE` in `apps/editor/src/lib/server/ai/claude.ts`), and sends a
  placeholder key instead. A test with `fetch` mocked holds that no request carries the real key.
  Separate switches could send my real key to whatever Claude URL was set.
- **The dictionary and Forvo stay files the server reads.** `pnpm sandbox` builds the fixture
  index (`packages/dictionary/src/testing/dictionary-index.ts`, laid out like `data/`) and points `DICTIONARY_DIR` at it and
  `FORVO_DOWNLOADS` at a scratch folder. A
  state whose word the fixture dictionary lacks adds that word's lines to
  `tests/fixtures/kaikki/hebrew.jsonl`, copied from the real dictionary with `grep`.
- **The port is picked free on each run**, so each worktree can run a sandbox of its own. A port
  other than 8765 is outside `anki-guard.sh` on purpose.
- **In the sandbox, writes and Claude need no asking.** It holds nothing of mine, and its Claude
  costs nothing. `AGENTS.md`'s rules on writes and on Claude say so, and both still bind my real
  Anki and the real API as written.

## Verification

- `pnpm lint && pnpm check && pnpm test` and `just lint && just check && just test`.
- With my real Anki open, `pnpm sandbox` runs beside it. Add to deck and Save changes land in
  the sandbox, and a `findNotes` against my Anki doesn't find the note. Not yet run with my Anki
  open.
- In the sandbox, a Claude click answers with the recorded reply, and the Console shows no
  request. Clicked for `claude-suggest-sefer` and `claude-spend-limit`.

## Relation to other plans

- `screenshot-tests.md` runs against the sandbox, Claude's states included.
- `anki-addon.md`: PR 4's pass-through forwards to the sandbox under `SANDBOX_URL`, and PR 6 reuses
  the handlers. The sandbox then serves the add-on's contract over HTTP, which is how `vite dev`
  reaches it in either place the editor might run, and PR 8 removes its AnkiConnect layer.
- `editor-messages-and-help.md`'s inventory and walkthrough can run here without asking, the card
  with Claude included.

## Open

- **Open:** whether anything on screen depends on a note's ID or `mod`. If so, seed fixture notes
  with their own, so a screenshot doesn't change from run to run. The starter deck's notes keep
  theirs through the import.
- **Open:** images and audio for the media states. They have to be files we may publish, such as
  photos and recordings I made, since fixtures are real data and the repo is public.
