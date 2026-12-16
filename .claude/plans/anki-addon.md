# The editor as an Anki add-on

## Context

The goal, in `learner-onboarding.md`, is that someone who isn't an engineer, like a classmate
from my shul's Hebrew class, can start using the app on their own. Setting up a learner today
takes git, Node, a dictionary download, a `.env`, AnkiConnect and a launch agent (the README's
"Setting up another learner's Anki"). I can do that on my partner's laptop. A classmate's I can't.

An Anki add-on lets anyone install the editor the way Anki users install any add-on, and it
replaces AnkiConnect, so it is the one thing to install besides Anki. Its costs:
- a second language and test stack, which is fine;
- the write checks ported to Python, so the copy that guards a collection is the new one;
- coupling to Anki's `aqt` internals, which break add-ons between releases, so each Anki release
  is upkeep.

So the order is: move what the server does into the browser behind a narrow contract, build the
add-on, give it to my partner, then to a classmate.

### What was established

- **An idle server costs no battery.** The Node server neither polls nor watches files, so between
  requests it only holds memory.
- **Safari blocks an HTTPS page from calling `http://127.0.0.1`**, as mixed content. Chrome and
  Firefox exempt loopback; WebKit hasn't (bugs
  [171934](https://bugs.webkit.org/show_bug.cgi?id=171934),
  [173161](https://bugs.webkit.org/show_bug.cgi?id=173161),
  [279249](https://bugs.webkit.org/show_bug.cgi?id=279249)). So a hosted site can't reach a
  learner's local Anki in Safari. A page served *from* `127.0.0.1` calling `127.0.0.1`, which is
  today's setup, works in Safari. The add-on keeps the editor local, opened from Anki's Tools
  menu, not from a published website.
- **A proof of concept in Chrome 158** ran headless, with the page's port marked public through
  `--ip-address-space-overrides`. An HTTPS page reached AnkiConnect once local-network permission
  was granted, and failed before. AnkiConnect answers the private-network preflight, refuses
  origins outside `webCorsOriginList`, and its `requestPermission` action asks the human in an Anki
  dialog. `showDirectoryPicker` was present in Chrome; Safari has no equivalent. This only matters
  if the hosted-site idea comes back.
- **AnkiMobile runs no add-ons.** Beyond an `addnote` URL scheme, which carries text only, it has
  no API ([docs](https://docs.ankiweb.net/ankimobile/url-schemes)).
- **Add-on distribution.** An author uploads a `.ankiaddon` (a zip of the folder's contents, with
  no `__pycache__`) at [ankiweb.net/shared/addons](https://ankiweb.net/shared/addons). An update
  deletes the add-on's folder and keeps only its config and `user_files/`
  ([docs](https://docs.ankiweb.net/addons/addon-folders.md)). A `.ankiaddon` from anywhere else,
  such as GitHub Releases, installs by double-clicking it, but it has no listing to update from.
- **The dictionary's license.** Wiktionary's text is dual-licensed under CC BY-SA 4.0 and GFDL
  ([Wiktionary:Copyrights](https://en.wiktionary.org/wiki/Wiktionary:Copyrights)). kaikki.org
  states no license of its own. For academic use it asks for a citation of Ylonen's Wiktextract
  paper, and it asks everyone for a link. The index's `facts` and `pointed` columns are adapted
  from Wiktionary, so shipping the index means:
  - releasing it under CC BY-SA 4.0,
  - crediting Wiktionary's contributors with a link,
  - saying how it was changed,
  - adding no restrictions on reusing it.

  The MIT code shipped beside it is aggregated with it, not adapted from it, so it stays MIT.
- **The index is 18 MB** (`data/hebrew.sqlite`), before zipping.
- **A spike in Anki 26.9.5 on this Mac found no blocker in either place the editor might run.**
  Its results are under "Choosing where the editor runs". It also found:
  - Anki's Python ships `sqlite3`, so the add-on can query the index.
  - A second Anki runs beside my real one with `ANKI_SINGLE_INSTANCE_KEY` set and `-b` on its own
    data folder. Without the key, Anki hands the launch to the copy already running. A new data
    folder stops at a language dialog until its `prefs21.db` exists.

## Decisions

- **Claude is optional, and Claude being off is a state, not an error.** A learner without a key
  can do everything except ask Claude. Why Claude is off is a `ClaudeAccess` variant
  (`packages/claude/src/client.ts`), which `ClaudeStatus.svelte` says once in the header; the
  comments there and in `apps/editor/src/lib/api/ai.ts` carry how a reached spend limit becomes
  one. A refused key is one more variant, reached the same way, and its branch in
  `ClaudeStatus.svelte` names where the key is set.
- **Until the add-on, the key stays `ANTHROPIC_API_KEY` in `.env`.** Whoever installs the app
  already edits `.env` and the launch agent from a terminal, so a screen for the key would save
  nothing.
- *Rejected: a key settings screen in the editor before the add-on, because setup already needs a
  terminal, and the screen would be one more route that writes a secret.*
- **Build the add-on, without waiting for demand.** It is what lets a classmate use the app, and
  building it is cheap. The upkeep is what costs: Anki releases, and platforms I can't test.
  GitHub Releases keeps that small until strangers are involved.
- *Rejected: posting `ABOUT.md` as a demand test before the add-on, because the people who would
  want an add-on can't try today's setup, so a weak response would mean nothing.*
- **PRs 1–5 land in a row.** Each moves logic out of the server and adds a pass-through the Node
  server doesn't need, so a half-finished move leaves seams with no reason to exist. The screenshot
  tests cover every state of the editor, so they show that each move changed nothing on screen.
- **The add-on is the backend; the editor stays a web page.** The editor is the part that is hard
  to build, and a browser engine gives it Hebrew text input, pasting and dropping files for free.
  Whether that page runs in a browser tab or in Anki's own webview is open; see "Choosing where
  the editor runs".
- **Reads go through one generic request; writes keep their own requests and checks.** The add-on
  serves a narrow contract and nothing more:
  - the allowlisted read actions, called by name,
  - the add and save requests, as the routes take them today,
  - a dictionary query by key,
  - the Forvo listing and file reads,
  - a Claude pass-through that adds the key.

  The write checks are what keep the collection safe. A save changes only a note of our note
  type, only its known fields, and only if `mod` hasn't changed since the note loaded
  (`routes/api/anki/notes/[noteId]/+server.ts`). So the add-on ports those checks to Python rather
  than trusting the page. Everything else, meaning what to read and what to make of it, stays
  TypeScript under `apps/editor/src/lib/`, beside its tests. Until the add-on exists, the Node server serves
  the same contract, so the app works after every PR. Requests and answers are plain JSON, so
  either place the editor runs can carry them.
- *Rejected: one pass-through for every action, because it moves the write checks into the page,
  where a bug could write to any note in the collection.*
- **The Python checks can't drift from `note-type.ts`.**
  - Python reads the note type's fields from a generated `note-type.json`, and a vitest test
    fails when it no longer matches `note-type.ts`.
  - The write checks are specified once, as shared cases in `tests/contract/`: a request, the
    note as `notesInfo` returns it, and the expected answer. Vitest runs them against the Node
    routes and pytest against the add-on, until the Node server goes; then they stay the add-on's
    spec.
- **The add-on touches as little of Anki as it can**: `mw.col`'s note and model calls, work on
  the main thread through `mw.taskman`, one menu item, one dialog, and in the webview option one
  window. Each piece is something an Anki release can break.
- **The allowlist moves into the add-on, which has no way to delete.** Because the add-on calls
  the collection directly rather than going through AnkiConnect, no `deleteNotes` exists for
  anything to reach. That is a tighter guarantee than today's. A learner no longer installs
  AnkiConnect.
- **My own Anki keeps AnkiConnect beside the add-on.** The add-on replaces it for learners, not
  for the tools that read my collection from a terminal: `curl` when Claude Code reviews my
  scheduling, `pnpm snapshot-note-type` (`anki-setup-and-template-sync.md`) and the listening
  feed (`listening-feed.md`). So `packages/anki/src/client.ts` and `.claude/hooks/anki-guard.sh`
  stay, for reads alone, once the editor no longer writes through AnkiConnect.
- **The key never reaches the page.** The prompts and parsing move to the browser, but the
  request goes to a local pass-through that forwards only `POST /v1/messages` to
  `api.anthropic.com` and adds the `x-api-key` header itself. The page's SDK holds a placeholder
  key, and no request anywhere answers with the key.
  - In a browser tab, the SDK's `baseURL` is the pass-through, so the CSP can be
    `connect-src 'self'`. Porting `request-guard.ts` is what stops a DNS-rebinding site from
    spending the learner's credit through the pass-through, so the port must be exact.
  - In Anki's webview, the SDK's `fetch` option carries the request over Anki's bridge instead,
    and there is no port for another site to reach.
- *Rejected: serving the key to the page and calling `api.anthropic.com` from the browser, because
  any script or bug in the page could then read it, and a route would exist whose answer is the
  key.*
- *Rejected: proxying learners' keys through a server of mine, because one compromised deploy
  would leak every learner's key.*
- **In the add-on, the key is set from Anki, not from the editor.** A Tools menu item, "Claude
  key…", opens a Qt dialog with a password field. The dialog:
  - shows whether a key is set, by its last four characters only, so the learner can tell which
    Console key it is;
  - replaces the key with a pasted one, or clears it;
  - checks a pasted key before keeping it, with `GET /v1/models`, which costs nothing, so a typo
    shows in the dialog rather than on the first Claude click;
  - links to the Claude walkthrough from `learner-onboarding.md`, and says to set a spend limit,
    which is the real cap on a leaked key.

  With no key, `ClaudeStatus.svelte` says where that menu item is. The key never travels to or
  from the page, so nothing the page calls writes it either.
- **The add-on keeps the key in `user_files/claude-key`, mode `0600`.** `user_files/` survives
  updates, so the key is set once. The pass-through reads the file on each request, so a
  replacement takes effect on the next click without restarting Anki. Any process running as the
  learner can still read it; the spend limit is what bounds that.
- *Rejected: the add-on's config, because Anki's Config dialog shows it in plain text to anyone
  at the screen.*
- *Rejected: the macOS Keychain, because an item written through `security` is readable by any
  process of the same user anyway, and it is one more per-platform path.*
- **Rotating the key is replace-then-revoke.** The learner makes a new key in the Console, pastes
  it into the dialog, then revokes the old one. A key Anthropic refuses, revoked or mistyped, is a
  `ClaudeAccess` variant like a reached spend limit: the editor says the key was refused, names the menu
  item, and keeps Claude off until the page reloads.
- **My real Anki runs the add-on from my checkout, so a change reaches my deck without a
  release.** A script builds the editor and symlinks the repo's add-on into my real Anki's
  `addons21/`. After an editor change I rebuild and reopen the editor; after a Python change I
  restart Anki, which loads add-on code only at startup. The AnkiWeb copy isn't installed beside
  it, since Anki would load both. Releases are tried on a fresh macOS user account instead.
- **Work on the add-on's Anki side uses its own data folder** (`anki -b <folder>`), so a bug
  there never reaches my collection.
- **One way to run the app.** The Node server serves the same contract only until the add-on can
  replace it. Once my real Anki runs the add-on from my checkout, PR 11 deletes the Node server.
- **Desktop only.** Learners review on their phones through AnkiWeb sync; cards are made on a
  computer.
- **Publish the add-on to AnkiWeb**, because that is how a classmate gets updates without me. A
  `.ankiaddon` on GitHub Releases is enough to try a build with my partner before listing it.
- **My GitHub and AnkiWeb accounts can push code to learners' machines**, so both use 2FA.
- **When the add-on lands, rewrite these hard rules in `AGENTS.md`:**
  - the allowlist's home: the add-on's contract for the editor, including the setup and template
    writes from `anki-setup-and-template-sync.md`, and `packages/anki/src/client.ts` and
    `.claude/hooks/anki-guard.sh`, reads only, for my own AnkiConnect;
  - that the key is only read from `ANTHROPIC_API_KEY`, now also from the add-on's
    `user_files/claude-key`;
  - that Claude is reached only through `packages/claude/`, now from the pass-through, plus the
    dialog's key check;
  - "never download the dictionary", now that the index ships to learners;
  - the comment on `server/anki/connection.ts` that card contents may only go to this machine,
    which still holds, in-process.

  The rule that the app reaches no third-party site except `api.anthropic.com` still holds as
  written.
- *Rejected: a hosted site calling AnkiConnect, because Safari treats `http://127.0.0.1` from an
  HTTPS page as mixed content.*
- *Rejected: Tailscale to a server on my Mac, because I don't want it, and that server couldn't
  read a learner's Downloads.*
- *Rejected: a phone mode (a `.apkg` download, or AnkiMobile's `addnote` URL), because it loses
  the duplicate check, opening existing notes, and the Forvo watcher.*
- *Rejected: syncing through AnkiWeb from a server, because it would hold every learner's AnkiWeb
  login and a full copy of their collection.*
- *Rejected: a Safari Web Extension, because it needs an Xcode app and an App Store developer
  account.*

## PR 1: An allowlisted pass-through for Anki reads

- A route on the Node server takes `{ action, params }`, refuses any action off the read
  allowlist, and forwards the rest to AnkiConnect. The read allowlist is today's allowlist without
  `addNote`, `updateNoteFields` and `storeMediaFile`. The add-on will answer the same request
  shape. The route keeps `request-guard.ts`.
- A browser-side client for it in `packages/anki/src/`, typed by the read allowlist.
- Move the status check onto it and delete `/api/anki/status`. A small first PR proves the seam.

## PR 2: The Anki reads in the browser

- Move what the `existing` and `same-meaning` routes do, and the reads of a note and of its
  media, into the browser, calling the pass-through. They import `hebrew` and `card`, which
  `packages/anki` may not, so they go in a directory under `apps/editor/src/lib/` that
  `AGENTS.md` § Where code goes then names. Delete the routes they leave empty.
- The add and save routes stay as they are, with their checks. The add-on will mirror them.

## PR 3: Dictionary lookups through a query by key

- The server keeps only the SQL: one route that returns entry rows for a set of keys. That is the
  shape the add-on will answer with Python's `sqlite3`. The rest of
  `packages/dictionary/src/lookup.ts` takes those rows rather than the database, so it runs in the
  browser, and `/api/lookup` goes. The listening feed's coverage, which runs in Node, gets its
  rows from the same SQL.
- `pnpm build-index` stays a Node script.

## PR 4: Claude from the browser through a pass-through

- A route on the Node server forwards `POST /v1/messages` to `api.anthropic.com`, adding
  `ANTHROPIC_API_KEY` as `x-api-key`, and keeps `request-guard.ts`. It is the only code that
  reaches Anthropic now, so rewrite the `AGENTS.md` rule naming `packages/claude/`.
- Move the rest of `server/ai/` into a browser-side `apps/editor/src/lib/ai/`, and name it in
  `AGENTS.md` § Where code goes. The SDK client gets the pass-through as its `baseURL`, a
  placeholder key and `dangerouslyAllowBrowser: true`, which the SDK demands in any browser.
  `homographs.ts` reads the dictionary through PR 3's query.
- Add a CSP: `connect-src 'self'`.
- Point `apps/editor/evals/claude/` at the moved modules.
- Under `SANDBOX_URL`, the pass-through forwards to the sandbox's recorded
  replies instead, with its placeholder key, never mine.

## PR 5: A static build

- Build the editor as a single-page app with SvelteKit's static adapter. That adapter is a new
  dev dependency and needs approval.
- The Node backend shrinks to a small script that serves the build and the contract from PRs 1–4.
  `vite dev` forwards `/api` to it.

## PR 6: The add-on opens the editor

Needs the choice from "Choosing where the editor runs".

- A Python package with a Tools menu item that opens the editor, in the default browser or in an
  Anki window. The add-on serves the static build, from a `ThreadingHTTPServer` on `127.0.0.1`
  for a browser tab or through Anki's web exports for its webview, and runs the allowlisted reads
  on Anki's main thread.
- For a browser tab, port `request-guard.ts`, since any site the learner visits can send requests
  to that port.
- The Python project, its tooling, and the handlers that work on a collection already exist, from
  the sandbox. The add-on supplies `mw.col` and the main thread to those same handlers, and
  the sandbox serves this contract over HTTP too. That is how `vite dev` reaches a backend in
  either place the editor might run. The sandbox keeps speaking AnkiConnect until PR 11, since
  the Node server's add and save routes, and the screenshot gate through them, still do.
- The script that installs my checkout's add-on into my real Anki, and the dev setup: the
  separate data folder and how `vite dev` reaches the add-on.
- Until PRs 7–9, the editor the add-on opens reads Anki but can't add, save, look a word up in
  Wiktionary or ask Claude. My real Anki keeps the Node server until then, so that is fine.

## PR 7: Adding and saving from the add-on

- The add and save requests, with the same checks as the Node routes: our note type, only known
  fields, and the `mod` check before a save.
- The generated `note-type.json` and its staleness test, and the shared cases in
  `tests/contract/`, run by vitest against the Node routes and by pytest against the add-on.

## PR 8: Wiktionary and Forvo in the add-on

- The dictionary query by key, with `sqlite3` on the index. In the dev data folder, the add-on
  reads `data/hebrew.sqlite`; PR 10 bundles it.
- Listing and reading Forvo downloads.

## PR 9: Claude in the add-on

- The Claude pass-through, which adds the key from `user_files/claude-key`.
- The "Claude key…" menu item and its dialog, with the key check.
- The refused-key state in the editor, as under Decisions.

## PR 10: Packaging, licensing and the first AnkiWeb release

- A script builds the editor and zips the add-on into a `.ankiaddon`, with the index, the starter
  deck, a license file for the index and no `__pycache__`. The license file names CC BY-SA 4.0,
  credits Wiktionary with a link, and gives the kaikki.org extract and its dump date as the source.
- The editor shows the same credit.
- Settle the kaikki.org and AnkiWeb questions under Open before uploading.
- Try the file with my partner from GitHub Releases, then list it on AnkiWeb. A release for a
  classmate waits for "Set up Anki for me" in `anki-setup-and-template-sync.md` and the guide in
  `learner-onboarding.md`.
- Rewrite the README for developers only: learners start from `ABOUT.md`.

## PR 11: Retire the Node server

- Once my real Anki runs the add-on from my checkout, delete the launch agent, `self-update` and
  the Node backend.
  Keep `build-index` and the evals. The contract cases stay, run by pytest only. The sandbox's
  AnkiConnect layer goes too, and `packages/anki/src/client.ts` keeps only the read actions, for
  my own AnkiConnect.
- Rewrite the `AGENTS.md` rules listed under Decisions. The anki-guard hook stays as it is, since
  `curl` still reaches my AnkiConnect.

## Verification

- `pnpm lint && pnpm check && pnpm test` and `pnpm test:screenshots` for each PR, and
  `just lint && just check && just test` from PR 6. The screenshots show that PRs 1–5 change
  nothing on screen.

After the add-on, on a fresh macOS user account:

1. Install Anki, install the add-on from AnkiWeb and set up the deck from the editor.
2. Make a card without a Claude key, in Safari if the editor runs in a browser tab. Then set a key
   from the Tools menu and make one with it. Confirm nothing the page receives contains the key.
3. Paste a mistyped key and confirm the dialog refuses it. Replace the key with a new one, revoke
   the old one in the Console, and confirm the next Claude click works without restarting Anki.
   Then confirm a revoked key that was already set makes the editor say it was refused.
4. Attach a Forvo download, edit an existing note and save it.
5. Upload a new version and confirm the update arrives.

## Choosing where the editor runs

Both options serve the same page and the same contract, so PRs 1–5 don't depend on the choice.
Decide before PR 6. The spike below found both workable, so the choice is about upkeep.

- **A browser tab.** The Tools menu item opens the default browser at a `ThreadingHTTPServer` on
  `127.0.0.1`.
  - Gains: the editor is an ordinary tab, beside the dictionary and Forvo links it builds, and
    `vite dev` talks to the add-on the way it talks to the Node server today. The page has one
    transport, HTTP, so the tests and the sandbox use the same one learners do.
  - Costs: a port to choose, and to handle when it's taken; `request-guard.ts` ported exactly,
    since any site the learner visits can send requests to that port; and Anki can be closed while
    the tab stays open, which the editor has to explain.
- **Anki's webview.** The menu item opens an Anki window showing the editor, served through
  Anki's web exports, and the page calls Python through Anki's page-to-Python bridge.
  - Gains: no port and nothing another site can reach, so no request guard; the window closes
    with Anki; and a learner never has two apps to keep track of.
  - Costs: the editor lives in an Anki window. The page has two transports: the bridge inside
    Anki, and HTTP to the sandbox in tests and in a browser. So no test covers the one learners
    use.

The spike, in Anki 26.9.5 (QtWebEngine 6.11.2, Chromium 140):
- **The editor runs in Anki's webview.** It runs both served through Anki's web exports and loaded
  from `vite dev` against the sandbox. The `vite dev` page gets the bridge too, with hot reload,
  so `vite dev` can reach the add-on in my real Anki in either option.
- **Anki's page refuses any top-level URL but its own pages**, including `/_addons/`, and opens
  the URL in the default browser instead. Showing the editor takes a subclass of `AnkiWebPage`
  that lets its own URL through: one more internal that an Anki release can break. The same rule
  already sends the editor's links to the default browser, whether `target=_blank` or not.
- **The checks pass in the webview.**
  - `speechSynthesis` lists the Mac's Hebrew voices (Carmit), for the Listen button in
    `text-to-speech-fallback.md`.
  - Typed Hebrew with niqqud arrives NFC.
  - A pasted image arrives as a `File`, and so does an mp3 copied in the Finder.
  - The bridge carries 1 MB in about 20 ms. Fetch-shaped requests answered later from a thread,
    as a Claude call would be, resolve concurrently.
  - Anki's `evalWithCallback` waits for a message only Anki's own pages send. Qt's `runJavaScript`
    works.
- **A browser tab's server works.** A `ThreadingHTTPServer` thread hands each read to the main
  thread through `mw.taskman.run_on_main` and waits on a future. A taken port fails with
  `EADDRINUSE`.
- **By hand, in Anki opened from the Finder:**
  - Clicking a link opens it in the default browser.
  - An image or an mp3 dropped from the Finder arrives as a `File`, but only with the view's
    `allow_drops` set. Anki's webview discards drops by default, and `load_url` turns
    `allow_drops` off again on every load, so the editor's window sets it after each load.
  - Anki read `~/Downloads` with no prompt, likely because my Anki already had access. A learner's
    Mac may still ask, and a learner who clicks Don't Allow needs the editor to say what to do.

## Open

- **Open:** where the editor runs; see "Choosing where the editor runs".
- **Open:** a captured body for a spent prepaid balance, from an organization with no credit,
  which would let the editor recognize it too. Until then it shows Anthropic's own message, and
  Claude stays on (`packages/claude/src/client.ts`).
- **Open:** how often Anki checks AnkiWeb for add-on updates. The docs don't say, and forum
  reports disagree.
- **Open:** what macOS does the first time an Anki without access reads `~/Downloads`, on a
  fresh macOS user account.
- **Open:** for a browser tab, which port the add-on listens on, and what happens when that port
  is taken.
- **Open:** AnkiWeb's terms of service and size limit for add-ons. The terms page renders with
  JavaScript and couldn't be read.
- **Open:** kaikki.org's postprocessed file says it merges "additional data from other sources",
  without naming them. Either find out what they are, or build the index from the raw Wiktextract
  data.
- **Open:** where releases are built. Under today's rules CI can't fetch the dictionary, so
  releases may have to be built on my Mac.
- **Open:** Windows and Linux. The add-on should run on both if it is pure Python, but I can only
  test on a Mac. A classmate may well have Windows.
