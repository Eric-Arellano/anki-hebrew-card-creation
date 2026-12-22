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
  such as GitHub Releases, installs by double-clicking it if it holds a `manifest.json` with
  `package` and `name` ([docs](https://docs.ankiweb.net/addons/sharing)), but it has no listing to
  update from.
- **AnkiWeb's rules for add-ons** ([terms](https://ankiweb.net/account/terms), read 2026-12-15):
  - An add-on must be licensed under AGPL3 or a compatible license, or it is taken to be AGPL3.
    MIT is compatible. The terms give Anki's AGPL as the reason ("as add-ons extend the computer
    version"), so they cover the code, and the CC BY-SA index rides beside it as an aggregate.
  - Uploads go through the web page only. The terms permit no third-party API access, and Anki's
    staff have told authors that scripting the private upload endpoint breaks them.
  - An upload is limited to about 150 MB, compressed
    ([dae, 2024](https://forums.ankiweb.net/t/how-to-upload-big-addons-to-ankiweb/53471)).
  - A new AnkiWeb account waits an unpublished time before it may upload an add-on
    ([2025](https://forums.ankiweb.net/t/can-i-skip-the-add-on-new-account-waitlist/67912)), so
    the first upload is worth trying well before a release is due.
- **How an update reaches a learner** (`aqt/main.py`'s `maybe_check_for_addon_updates` and
  `aqt/addons.py`, in Anki 26.9.5). When a profile loads, Anki asks AnkiWeb for updates if a day
  has passed since it last asked or Anki itself was updated. It lists the updates in a dialog for
  the learner to accept, and asks them to restart Anki to finish. A learner can turn the check off
  in Preferences, or untick one add-on in that dialog, which Anki remembers. So an update usually
  arrives the first time a learner opens Anki a day after it is uploaded, and takes effect after
  the next restart.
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
- **kaikki.org's postprocessed Hebrew file is deprecated, but may never go.** Its page marks it
  "DEPRECATED, will be removed in the near future". That was in May 2025
  ([wiktextract#1178](https://github.com/tatuylonen/wiktextract/issues/1178)), and users there
  keep asking to keep it. The alternative is the raw extract on
  [kaikki.org/dictionary/rawdata.html](https://kaikki.org/dictionary/rawdata.html), for all
  languages together: 2.9 GB gzipped, filtered to `lang_code` `he` as it streams.
- **The two files hold the same Hebrew entries, and build the same index but for roots.** Compared
  on the 2026-10-01 dump, each has the same 18,182 entries, and the indexes built from them have
  the same keys. The difference is root categories that Wiktionary puts on a whole page:
  - kaikki.org assigns each to one entry on the page, by a scored guess (`"source": "w+disamb"`,
    4,403 of the file's 7,217 root categories);
  - the raw extract copies it onto every entry on the page, so פִּיצָה, "pizza", gets פ־צ־ה from
    the verb beside it. 50 entries without a `he-rootbox` gain a root that way, many of them wrong;
  - using a page's root only when all its entries share one etymology loses 90 roots that
    kaikki.org gets right, such as שָׁלוֹם's ש־ל־ם, and gains 2.

  Every field the index reads is in the raw extract, so kaikki.org's unnamed "other sources" don't
  reach the index; its own part is only where a page's root category lands. The parser's side of
  a move is in `packages/dictionary/src/source.ts`.
- **The index is 15 MB** (`data/hebrew.sqlite`), and 4 MB gzipped, far under AnkiWeb's limit.
- **A spike in Anki 26.9.5 on this Mac found no blocker in either place the editor might run**,
  a browser tab or Anki's webview. Its results are under "The spike". It also found:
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
- *Rejected: posting the site's home page as a demand test before the add-on, because the people
  who would want an add-on can't try today's setup, so a weak response would mean nothing.*
- **PRs 1–2 land in a row, after the reads and the dictionary lookups moved into the browser.**
  Each moves logic out of the server and adds a pass-through the Node server doesn't need, so a
  half-finished move leaves seams with no reason to exist. The screenshot tests cover every state
  of the editor, so they show that each move changed nothing on screen.
- **The add-on is the backend; the editor stays a web page.** The editor is the part that is hard
  to build, and a browser engine gives it Hebrew text input, pasting and dropping files for free.
- **The editor runs in an Anki window, in Anki's webview.** The menu item opens it, and the page
  calls Python through Anki's bridge.
  - A learner new to Anki has one app to keep track of. Closing the window hides it, so the menu
    item brings back the word in progress, and the window can't outlive Anki or its profile.
  - Every learner gets the same engine, Anki's Chromium, which is the one the tests run.
  - Nothing listens on a port, so no other site can reach the add-on's writes or the learner's
    Claude credit, and there is no request guard to port.
  - The cost is two transports: the bridge inside Anki, and HTTP in tests, the sandbox and under
    the Node server. One small function picks between them, so it is the only page code the tests
    don't reach. The other cost is the Anki internals the window leans on, listed under "The
    spike", which each Anki release can break.
- *Rejected: a browser tab served by the add-on, because it needs a port that any site can reach,
  leaves the learner's browser untested, and loses the draft-keeping window. Its one gain, sitting
  beside the tabs the editor opens, doesn't outweigh those.*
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
  the bridge and HTTP carry the same ones.

  The dictionary works the same way, through `POST /api/dictionary/entries`. It takes
  `{ lookupKeys }` or `{ defectiveKeys }`, and answers `{ rows, staleIndex }`: the
  `keys` rows filed under those keys, joined to their entries, as SQLite holds them. The SQL is
  in `packages/dictionary/src/local-index.ts`, which the add-on's Python copies. Everything a
  lookup makes of the rows is `lookUp` in `packages/dictionary/src/lookup.ts`, which takes a
  `QueryEntries` and runs in the browser over the route (`apps/editor/src/lib/api/dictionary.ts`)
  and in Node over `localIndex`, for the Forvo readings, Claude's homographs until they move,
  and the listening feed. A lookup asks the index a few times, once per depth of form-of
  targets, so the contract is the query, not the lookup. The add-on has no dictionary file to
  compare, so its `staleIndex` is always false.

  The reads already work this way, through `POST /api/anki/read`. It takes `{ action, params }`
  and answers with AnkiConnect's own envelope, so the sandbox's handlers can answer it as they
  are. A refusal from Anki is the envelope's `error`, and only Anki being closed is an HTTP
  error. Which actions count as reads is `READ_ACTIONS` in `packages/anki/src/client.ts`. That
  list is spelled out, not derived, so an action added to the allowlist stays off it until someone
  decides it is a read. The add-on refuses the same actions the route does.

  Everything the editor reads goes through it: the status check, the deck check, the
  same-meaning search, opening a note, and showing a note's stored images and recording, each
  in `apps/editor/src/lib/anki/`. Stored media comes back as `retrieveMediaFile`'s base64 and
  shows as a blob URL, so the add-on serves no media route. A blob URL takes the page's origin,
  so `lib/anki/media.ts` reads only the image and audio types the deck holds.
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
  the main thread through `mw.taskman`, one menu item, one dialog and one window. Each piece is something an Anki release can break.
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
  key, and no request anywhere answers with the key. In Anki, the SDK's `fetch` option carries
  the request over the bridge, so there is no port for another site to reach. Under the Node
  server, the SDK's `baseURL` is the pass-through, behind `request-guard.ts`.
- **The Claude pass-through forwards only what the app sends.** The guard in front of it keeps
  other sites out. These rules bound what the page itself, or a bug or script in it, can spend:
  - it forwards to a fixed `https://api.anthropic.com/v1/messages`, never a path built from the
    request, and follows no redirect;
  - it takes only `POST`, and only the models the app's settings name, with `max_tokens` no
    higher than the app asks for;
  - it forwards only `anthropic-version` and the content type, so a key, `authorization` or
    cookie from the page never reaches Anthropic beside the one it adds;
  - it answers with Anthropic's status, body and request id, and logs no header.

  These rules aren't temporary hardening for the Node server. PR 6's Python pass-through keeps the
  same list, and shared cases in `tests/contract/` hold both to it, as they do the write checks.
  The spend limit still bounds whatever gets past them.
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
  replace it. Once my real Anki runs the add-on from my checkout, PR 8 deletes the Node server.
- **Desktop only.** Learners review on their phones through AnkiWeb sync; cards are made on a
  computer.
- **CI tests the add-on on Windows, Linux and macOS**, so a change can't break a platform I
  can't run. An agent here runs only the Mac's share, and CI runs the rest. Standard runners
  cost nothing for a public repo. Anki publishes `aqt[qt]` on PyPI for all three, pinned to the
  Qt and WebEngine its own build ships, so the tests run the add-on in Anki's real code:
  - pytest for the handlers, the write checks and the contract cases;
  - a headless smoke test, with Qt's `offscreen` platform: the editor's window loads the built
    editor, the page calls Python over the bridge and gets an answer, and Downloads is found
    where Qt says it is.

  A person still checks what no runner has: a Hebrew voice, a Hebrew keyboard, dropping a file
  from Explorer, and installing from AnkiWeb.
- **CI builds releases, and the index is built once per dictionary refresh.** A refresh is rare
  and manual: a CI workflow downloads the 57 MB dictionary, builds `hebrew.sqlite`, and attaches
  it to a GitHub Release named for the dump date. A tag then makes CI build the editor, fetch that
  4 MB index, zip the `.ankiaddon`, and draft a GitHub Release with it. I publish the draft and,
  from PR 9, upload the same file to AnkiWeb by hand, since AnkiWeb allows nothing else.
- *Rejected: downloading the dictionary for each release, because a release would then change
  whenever kaikki.org does, and the index asset names the dump it was built from.*
- **The index stays built from kaikki.org's postprocessed file while it exists.** It gives 90
  entries a right root that the raw extract can't, and the parser reads it as it is. If kaikki.org
  removes it, the raw extract replaces it, at the cost of those roots, as `source.ts` says.
- *Rejected: moving to the raw extract now, because it loses roots, and a CI refresh would
  download 2.9 GB rather than 57 MB.*
- **Publish the add-on to AnkiWeb**, because that is how a classmate gets updates without me. A
  `.ankiaddon` on GitHub Releases is enough for my partner and a few testers, so the listing is
  its own PR, last.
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

## PR 1: Claude from the browser through a pass-through

- A route on the Node server forwards `POST /v1/messages` to `api.anthropic.com`, adding
  `ANTHROPIC_API_KEY` as `x-api-key`, keeps `request-guard.ts`, and follows the pass-through's
  rules under Decisions, with a shared case in `tests/contract/` for each. It is the only code that
  reaches Anthropic now, so rewrite the `AGENTS.md` rule naming `packages/claude/`.
- Move the rest of `server/ai/` into a browser-side `apps/editor/src/lib/ai/`, and name it in
  `AGENTS.md` § Where code goes. The SDK client gets the pass-through as its `baseURL`, a
  placeholder key and `dangerouslyAllowBrowser: true`, which the SDK demands in any browser.
  `homographs.ts` looks words up with `lookUp` over the browser's `dictionaryIndex`, as the
  editor already does.
- Add a CSP: `connect-src 'self'`.
- Point `apps/editor/evals/claude/` at the moved modules.
- Under `SANDBOX_URL`, the pass-through forwards to the sandbox's recorded
  replies instead, with its placeholder key, never mine.

## PR 2: A static build

- Build the editor as a single-page app with SvelteKit's static adapter. That adapter is a new
  dev dependency and needs approval.
- The Node backend shrinks to a small script that serves the build and the contract: the read
  pass-through, the dictionary query and the Claude pass-through.
  `vite dev` forwards `/api` to it.

## PR 3: The add-on opens the editor

- A Python package with a Tools menu item, “Hebrew card helper”, that opens the editor in an Anki
  window, as `AGENTS.md` names the app for learners. The add-on
  serves the static build through Anki's web exports, and runs the allowlisted reads on Anki's
  main thread.
- The window, as the spike found it needs to be:
  - an `AnkiWebPage` subclass that lets exactly the editor's own URL load, nothing under it or
    beside it;
  - a bridge handler that answers only this window's page, since it can add, save and spend
    Claude credit;
  - `allow_drops` set after each load;
  - Paste added to the right-click menu, through Anki's `webview_will_show_context_menu` hook;
  - ⌘W and closing hide it rather than destroy it, and the menu item shows it again;
  - it closes with its profile.
- The page's transport: the bridge when the page runs inside Anki, HTTP otherwise.
- The CI matrix under Decisions, with `aqt[qt]` as a dev dependency, pinned to the `anki`
  version beside it. That needs my approval, as any dependency does. If Anki's webview won't run
  without a main window, the smoke test starts Anki on a throwaway profile instead.
- The Python project, its tooling, and the handlers that work on a collection already exist, from
  the sandbox. The add-on supplies `mw.col` and the main thread to those same handlers, and
  the sandbox serves this contract over HTTP too, which is how `vite dev` in a browser reaches
  a backend. The sandbox keeps speaking AnkiConnect until PR 8, since the Node server's add and
  save routes, and the screenshot gate through them, still do.
- The script that installs my checkout's add-on into my real Anki, and the dev setup: the
  separate data folder and how `vite dev` reaches the add-on.
- Until PRs 4–6, the editor the add-on opens reads Anki but can't add, save, look a word up in
  Wiktionary or ask Claude. My real Anki keeps the Node server until then, so that is fine.

## PR 4: Adding and saving from the add-on

- The add and save requests, with the same checks as the Node routes: our note type, only known
  fields, and the `mod` check before a save.
- The draft, saved by the add-on to `user_files/` as the learner types and cleared on add or save,
  so a word in progress survives quitting Anki or a crash. Anki's webview storage can't hold it,
  since it doesn't survive a restart.
- The generated `note-type.json` and its staleness test, and the shared cases in
  `tests/contract/`, run by vitest against the Node routes and by pytest against the add-on.

## PR 5: Wiktionary and Forvo in the add-on

- The dictionary query by key, with `sqlite3` on the index. In the dev data folder, the add-on
  reads `data/hebrew.sqlite`; PR 7 bundles it.
- Listing and reading Forvo downloads. The listing runs off the main thread, through
  `mw.taskman.run_in_background`, since it needs no collection, and macOS's first-read prompt
  blocks whichever thread reads. A refused read is the listing's `unreadable` state, whose message
  names Anki under System Settings → Privacy & Security → Files & Folders, and says the learner can
  drop the mp3 onto the editor instead.

## PR 6: Claude in the add-on

- The Claude pass-through, which adds the key from `user_files/claude-key`, and passes the shared
  cases PR 1's does.
- The "Claude key…" menu item and its dialog, with the key check.
- The refused-key state in the editor, as under Decisions.
- The last step of the site's `/he/claude/`, which until now has whoever set up the editor add the
  key, becomes pasting it into the dialog.
- A spent prepaid balance as a `ClaudeAccess` variant too, like a reached spend limit. It is a 400
  `invalid_request_error` whose message starts "Your credit balance is too low to access the
  Anthropic API". A real body, request id included, is in the error log of
  [anthropics/claude-code#114296](https://github.com/anthropics/claude-code/issues/114296), from
  2026-12-05, to copy as a fixture. The same message has also come back for a funded key sent
  certain beta headers ([#111897](https://github.com/anthropics/claude-code/issues/111897)), so a
  test should pin the headers this app sends.

## PR 7: Packaging, licensing and the first GitHub release

- The release workflows under Decisions.
- A script builds the editor and zips the add-on into a `.ankiaddon`, with the index, the starter
  deck, a license file for the index, a `manifest.json` and no `__pycache__`. The license file
  names CC BY-SA 4.0, credits Wiktionary with a link, and gives the kaikki.org file it was built
  from and its dump date as the source.
- The add-on's own license is MIT, which AnkiWeb's terms accept.
- The editor shows the same credit.
- Give the file to my partner from GitHub Releases. Nothing updates it until PR 9, so each new
  version is a file to download and install by hand.
- Rewrite the README for developers only: learners start from the site.

## PR 8: Retire the Node server

- Once my real Anki runs the add-on from my checkout, delete the launch agent, `self-update` and
  the Node backend.
  Keep `build-index` and the evals. The contract cases stay, run by pytest only. The sandbox's
  AnkiConnect layer goes too, and `packages/anki/src/client.ts` keeps only the read actions, for
  my own AnkiConnect.
- Rewrite the `AGENTS.md` rules listed under Decisions. The anki-guard hook stays as it is, since
  `curl` still reaches my AnkiConnect.

## PR 9: List the add-on on AnkiWeb

- Check well before this PR that my AnkiWeb account may upload an add-on, since a new account
  waits.
- Upload the `.ankiaddon` from the latest GitHub Release as "Hebrew Card Helper". Anyone who
  installed from GitHub Releases installs the AnkiWeb copy once, in its place, to get updates.
- A release for a classmate waits for this listing, for "Set up Anki for me" in
  `anki-setup-and-template-sync.md` and for the guide in `learner-onboarding.md`.

## Verification

- `pnpm lint && pnpm check && pnpm test` and `pnpm test:screenshots` for each PR, and
  `just lint && just check && just test` from PR 3, which CI also runs on Windows and Linux. The
  screenshots show that PRs 1–2 change nothing on screen.

After PR 9, on a fresh macOS user account:

1. Install Anki, install the add-on from AnkiWeb and set up the deck from the editor.
2. Make a card without a Claude key. Then set a key
   from the Tools menu and make one with it. Confirm nothing the page receives contains the key.
3. Paste a mistyped key and confirm the dialog refuses it. Replace the key with a new one, revoke
   the old one in the Console, and confirm the next Claude click works without restarting Anki.
   Then confirm a revoked key that was already set makes the editor say it was refused.
4. Attach a Forvo download, edit an existing note and save it.
5. Upload a new version and confirm the update arrives.

## The spike

In Anki 26.9.5 (QtWebEngine 6.11.2, Chromium 140), before choosing the webview:
- **The editor runs in Anki's webview.** It runs both served through Anki's web exports and loaded
  from `vite dev` against the sandbox. The `vite dev` page gets the bridge too, with hot reload,
  so `vite dev` can reach the add-on in my real Anki.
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
- **The page's storage doesn't survive a restart.** Anki's webviews use an off-the-record
  profile, so localStorage and IndexedDB start empty each time Anki opens.
- **A browser tab's server would have worked too.** A `ThreadingHTTPServer` thread hands each
  read to the main thread through `mw.taskman.run_on_main` and waits on a future.
- **By hand, in Anki opened from the Finder:**
  - Clicking a link opens it in the default browser.
  - ⌘A, ⌘C, ⌘X, ⌘V and ⌘Z work; Anki's menus take none of them.
  - Right-click → Paste, added through the hook, pastes. ⌘W, wired to hide the window, hides it,
    and the menu item brings back the draft.
  - An image or an mp3 dropped from the Finder arrives as a `File`, but only with the view's
    `allow_drops` set. Anki's webview discards drops by default, and `load_url` turns
    `allow_drops` off again on every load, so the editor's window sets it after each load.
  - With Anki's Downloads permission reset (`tccutil reset SystemPolicyDownloadsFolder
    net.ankiweb.anki`), Anki's first read of `~/Downloads` made macOS ask. Anki froze, showing the
    spinning wheel, while the question was up, because the read ran on the main thread. Don't Allow
    made the read fail with `PermissionError`, `EPERM`.

## Open

- **Open:** who checks a release on Windows by hand, for what CI can't: whether Anki's webview
  lists a Hebrew voice, typing with a Hebrew keyboard, and dropping a file from Explorer. A
  classmate on Windows trying a GitHub Releases build would do. Known differences, which the
  code handles and CI covers:
  - Downloads is asked of Qt (`QStandardPaths`), not assumed to be `~/Downloads`;
  - the window's shortcuts use Qt's standard keys, so ⌘ on a Mac is Ctrl elsewhere;
  - `0600` on `user_files/claude-key` means nothing on Windows, where the user's own folder is
    what keeps other accounts out.
