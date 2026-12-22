# The editor as an Anki add-on

## Context

The goal, in `learner-onboarding.md`, is that someone who isn't an engineer, like a classmate
from my shul's Hebrew class, can start using the app on their own. Setting up a learner today
takes git, Node, a dictionary download, a `.env`, AnkiConnect and a launch agent (the README's
"Setting up another learner's Anki"). I can do that on my partner's laptop. A classmate's I can't.

An Anki add-on installs the way Anki users install any add-on, and it replaces AnkiConnect, so it
is the one thing to install besides Anki. The editor is already a static page that runs only in the
browser and asks for everything through a narrow contract. What's left is to answer that contract
from Python inside Anki, give the add-on to my partner, then to a classmate. The lasting cost is
upkeep: the add-on leans on Anki's `aqt` internals, which can change with each release.

### Anki's webview

A spike in Anki 26.9.5 (QtWebEngine 6.11.2, Chromium 140) ran the editor in Anki's webview, both
from Anki's web exports and from `vite dev`, which gets the bridge too, with hot reload. The Mac's
Hebrew voices, typed niqqud, pasted images and mp3s, links and the usual shortcuts all work. What
the add-on has to handle:

- **Anki's page refuses any top-level URL but its own pages**, including `/_addons/`, and opens
  the URL in the default browser instead. That is also why the editor's links open there.
- **Anki's webview discards drops**, and `load_url` turns `allow_drops` off again on every load.
- **The page's storage doesn't survive a restart.** Anki's webviews use an off-the-record
  profile, so localStorage and IndexedDB start empty each time Anki opens.
- **Anki's `evalWithCallback` waits for a message only Anki's own pages send.** Qt's
  `runJavaScript` works.
- **The bridge is fast enough**: 1 MB in about 20 ms. Fetch-shaped requests answered later from a
  thread, as a Claude call would be, resolve concurrently.
- **Reading `~/Downloads` can freeze Anki.** The first read makes macOS ask permission, and
  blocks its thread until the learner answers. Don't Allow makes the read fail with
  `PermissionError`. `tccutil reset SystemPolicyDownloadsFolder net.ankiweb.anki` brings the
  question back.
- **A second Anki runs beside my real one** with `ANKI_SINGLE_INSTANCE_KEY` set and `-b` on its own
  data folder. Without the key, Anki hands the launch to the copy already running. A new data
  folder stops at a language dialog until its `prefs21.db` exists.
- **Anki's Python ships `sqlite3`**, so the add-on can query the index.

### Distribution and licensing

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
- **The index is 15 MB** (`data/hebrew.sqlite`), and 4 MB gzipped, far under AnkiWeb's limit.

## Decisions

- **The editor runs in an Anki window, in Anki's webview.** The menu item opens it, and the page
  calls Python through Anki's bridge.
  - A learner new to Anki has one app to keep track of. Closing the window hides it, so the menu
    item brings back the word in progress, and the window can't outlive Anki or its profile.
  - Every learner gets the same engine, Anki's Chromium.
  - Nothing listens on a port, so no other site can reach the add-on's writes or the learner's
    Claude credit, and there is no request guard to port.
  - The cost is two transports: the bridge inside Anki, and HTTP in tests, the sandbox and under
    the Node server. One small function picks between them, so it is the only page code the tests
    don't reach.
- *Rejected: a browser tab served by the add-on, because it needs a port that any site can reach,
  leaves the learner's browser untested, and loses the draft-keeping window. Its one gain, sitting
  beside the tabs the editor opens, doesn't outweigh those.*
- **The add-on answers the contract in `apps/editor/src/lib/server/api.ts`, and nothing more.** That
  file lists every request the page makes, with the function that answers it. Requests and answers
  are JSON, so the bridge and HTTP carry the same ones. The one exception is a Forvo file, which is
  answered as bytes. What to read and what to make of it stays TypeScript, beside its tests.
  - Reads refuse whatever `READ_ACTIONS` in `packages/anki/src/client.ts` leaves out, and answer in
    AnkiConnect's envelope, so the sandbox's handlers can answer them as they are.
  - The dictionary query copies the SQL in `packages/dictionary/src/local-index.ts`. The add-on has
    no dictionary file to compare, so its `staleIndex` is always false.
- **The write checks are ported to Python rather than left to the page**, because they are what
  keep the collection safe. They are the ones in `add-note.ts`, `save-note.ts` and `store-media.ts`
  under `apps/editor/src/lib/server/anki/`.
- *Rejected: one pass-through for every action, because it moves the write checks into the page,
  where a bug could write to any note in the collection.*
- **The Python checks can't drift from the TypeScript.**
  - Python reads the note type's fields from a generated `note-type.json`, and a vitest test
    fails when it no longer matches `note-type.ts`.
  - The write checks are specified once, as shared cases in `tests/contract/`: a request, the
    note as `notesInfo` returns it, and the expected answer. Vitest runs them against the Node
    server and pytest against the add-on, until the Node server goes; then they stay the add-on's
    spec. The Claude pass-through's cases are there already.
- **The add-on touches as little of Anki as it can**: `mw.col`'s note, model and media calls, work
  on the main thread through `mw.taskman`, one window, and the Tools menu items and key dialog. Each
  piece is something an Anki release can break.
- **The allowlist moves into the add-on, which has no way to delete.** Because the add-on calls
  the collection directly rather than going through AnkiConnect, no `deleteNotes` exists for
  anything to reach.
- **My own Anki keeps AnkiConnect beside the add-on.** The add-on replaces it for learners, not
  for the tools that read my collection from a terminal: `curl` when Claude Code reviews my
  scheduling, `pnpm snapshot-note-type` (`anki-setup-and-template-sync.md`) and the listening
  feed (`listening-feed.md`). So `packages/anki/src/client.ts` and `.claude/hooks/anki-guard.sh`
  stay, for reads alone, once the editor no longer writes through AnkiConnect.
- **The key never reaches the page, in Anki either.** The add-on's pass-through adds it, under the
  rules in `tests/contract/claude-pass-through.json`, and logs nothing. The SDK's `fetch` option
  carries the request over the bridge, from `passThroughMessages` in
  `packages/claude/src/client.ts`.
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
  `ClaudeAccess` variant like a reached spend limit: the editor says the key was refused, names the
  menu item, and keeps Claude off until the page reloads.
- **My real Anki runs the add-on from my checkout, so a change reaches my deck without a
  release.** A script builds the editor and symlinks the repo's add-on into my real Anki's
  `addons21/`. After an editor change I rebuild and reopen the editor; after a Python change I
  restart Anki, which loads add-on code only at startup. The AnkiWeb copy isn't installed beside
  it, since Anki would load both. Releases are tried on a fresh macOS user account instead.
- **My own flow changes only when I choose.** Until "Retire the Node server", `pnpm dev`,
  `pnpm sandbox` and the launch agent work as they do today, and no PR migrates my deck. After it:
  - I open the editor from Anki's Tools menu, in a window rather than a browser tab.
  - `vite dev` still hot-reloads, in a browser against the sandbox or inside a separate Anki. No
    browser tab reaches my real deck.
- **The add-on imports its own modules relatively**, because AnkiWeb installs it in a folder named
  for its number. `apps/addon/tests/test_addon_imports.py` checks it.
- **Work on the add-on's Anki side uses its own data folder** (`anki -b <folder>`), so a bug
  there never reaches my collection.
- **One way to run the app.** The Node server stays only until my real Anki runs the add-on from my
  checkout. Then "Retire the Node server" deletes it.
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
  once it is listed, upload the same file to AnkiWeb by hand, since AnkiWeb allows nothing else.
- *Rejected: downloading the dictionary for each release, because a release would then change
  whenever kaikki.org does, and the index asset names the dump it was built from.*
- **The index stays built from kaikki.org's postprocessed file while it exists**, though its page
  marks it deprecated. `packages/dictionary/src/source.ts` has what a move to the raw extract would
  lose. A CI refresh would also download 2.9 GB rather than 57 MB.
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
  - that Claude is reached only through the Node server's pass-through, now the add-on's, plus the
    dialog's key check;
  - "never download the dictionary", now that the index ships to learners;
  - the comment on `ankiUrl` in `server/settings.ts` that card contents may only go to this
    machine, which still holds, in-process.

  The rule that the app reaches no third-party site except `api.anthropic.com` still holds as
  written.
- *Rejected: a hosted site calling AnkiConnect, because Safari treats `http://127.0.0.1` from an
  HTTPS page as mixed content.*
- *Rejected: a phone mode (a `.apkg` download, or AnkiMobile's `addnote` URL), because it loses
  the duplicate check, opening existing notes, and the Forvo watcher.*
- *Rejected: syncing through AnkiWeb from a server, because it would hold every learner's AnkiWeb
  login and a full copy of their collection.*

## PR 1: Answer the editor's reads in Python

A prefactor: nothing calls it but tests until the add-on's window does.

- A module beside `ankiconnect.py` that takes a request's method, path and body, and gives the
  answer's status and body. It knows nothing of HTTP or of Anki's window. It answers
  `POST /api/anki/read`, answers `GET /api/claude/access` with `noKey`, and refuses the rest with
  the Node server's 404.
- The read allowlist and the check of an action's params move out of `sandbox/server.py`, so the
  sandbox and the add-on share them.
- Shared cases for reads in `tests/contract/`, run by vitest against the Node server and by pytest
  against this module.

## PR 2: Run the Python tests on Windows and macOS

- CI runs the tests that already exist on all three platforms, so a path or encoding problem shows
  before any Qt code does. It needs no new dependency.

## PR 3: The add-on opens the editor

- A Tools menu item, “Hebrew card helper”, that opens the editor in an Anki window, as `AGENTS.md`
  names the app for learners. The add-on serves the static build through Anki's web exports, and
  answers from PR 1's module, with `mw.col`, on Anki's main thread.
- What keeps the window safe, which can't wait for a later PR:
  - an `AnkiWebPage` subclass that lets exactly the editor's own URL load, nothing under it or
    beside it;
  - a bridge handler that answers only this window's page, since it will add, save and spend
    Claude credit;
  - closing with its profile.
- The page's transport: the bridge when the page runs inside Anki, HTTP otherwise.
- The headless smoke test under Decisions, on all three platforms, with `aqt[qt]` as a dev
  dependency, pinned to the `anki` version beside it. That needs my approval, as any dependency
  does. If Anki's webview won't run without a main window, the smoke test starts Anki on a
  throwaway profile instead.
- A command that starts a second Anki on its own data folder with this checkout's add-on.
- Until PRs 5–7, the editor the add-on opens reads Anki but can't add, save, look a word up in
  Wiktionary or ask Claude. My real Anki keeps the Node server until then, so that is fine.

## PR 4: Keep the add-on's window open, and take pastes and drops

- ⌘W and closing hide the window rather than destroy it, and the menu item shows it again.
- `allow_drops` set after each load.
- Paste added to the right-click menu, through Anki's `webview_will_show_context_menu` hook.
- `vite dev` inside the separate Anki, for hot reload with the bridge. Only that dev command lets
  the window load the dev server's URL.

## PR 5: Adding and saving from the add-on

- The add, save and store-media requests, with the Node server's checks: our note type, only known
  fields, the `mod` check before a save, and only `.jpg` and `.mp3` files stored,
  never over an existing one.
- The draft, saved by the add-on to `user_files/` as the learner types and cleared on add or save,
  so a word in progress survives quitting Anki or a crash.
- The generated `note-type.json` and its staleness test, and the shared cases in
  `tests/contract/`, run by vitest against the Node server and by pytest against the add-on.

## PR 6: Wiktionary and Forvo in the add-on

- The dictionary query by key, with `sqlite3` on the index. In the dev data folder, the add-on
  reads `data/hebrew.sqlite`; the packaging PR bundles it.
- Listing and reading Forvo downloads. The listing runs off the main thread, through
  `mw.taskman.run_in_background`, since it needs no collection, and macOS's
  permission question blocks whichever thread reads. A refused read is the listing's `unreadable`
  state, whose message names Anki under System Settings → Privacy & Security → Files & Folders, and
  says the learner can drop the mp3 onto the editor instead.

## PR 7: Claude in the add-on

- `/api/claude/access`, from whether a key is set.
- The Claude pass-through, which adds the key from `user_files/claude-key`, and passes the shared
  cases the Node server's does.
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

## PR 8: Use the add-on in my own Anki, and under `pnpm dev`

The add-on now answers the whole contract, so what I use every day can move to it.

- The script under Decisions that builds the editor and symlinks this checkout's add-on into my
  real Anki.
- The sandbox serves the contract over HTTP, for `vite dev` in a browser to forward `/api/` to, in
  place of `devApi` in `apps/editor/vite.config.ts`. Any earlier, `pnpm dev` and `pnpm sandbox`
  would lose adding, saving, Wiktionary, Forvo or Claude. The sandbox keeps speaking AnkiConnect
  until the Node server goes, since the screenshot gate still runs through it.

## PR 9: Packaging, licensing and the first GitHub release

- The release workflows under Decisions.
- A script builds the editor and zips the add-on into a `.ankiaddon`, with the index, the starter
  deck, a license file for the index, a `manifest.json` and no `__pycache__`. It leaves out the
  modules only this checkout runs, `DEV_ONLY` in `apps/addon/tests/test_addon_imports.py`. The license file
  names CC BY-SA 4.0, credits Wiktionary with a link, and gives the kaikki.org file it was built
  from and its dump date as the source.
- The add-on's own license is MIT, which AnkiWeb's terms accept.
- The editor shows the same credit.
- Give the file to my partner from GitHub Releases. Nothing updates it until the AnkiWeb listing, so each new
  version is a file to download and install by hand.
- Rewrite the README for developers only: learners start from the site.

## PR 10: Retire the Node server

- Once my real Anki runs the add-on from my checkout, delete the launch agent, `self-update` and
  the Node backend: `scripts/serve.ts` and `src/lib/server/`.
  Keep `build-index` and the evals. The contract cases stay, run by pytest only. The sandbox's
  AnkiConnect layer goes too, and `packages/anki/src/client.ts` keeps only the read actions, for
  my own AnkiConnect.
- Rewrite the `AGENTS.md` rules listed under Decisions. The anki-guard hook stays as it is, since
  `curl` still reaches my AnkiConnect.

## PR 11: List the add-on on AnkiWeb

- Check well before this PR that my AnkiWeb account may upload an add-on, since a new account
  waits.
- Upload the `.ankiaddon` from the latest GitHub Release as "Hebrew Card Helper". Anyone who
  installed from GitHub Releases installs the AnkiWeb copy once, in its place, to get updates.
- A release for a classmate waits for this listing, for "Set up Anki with one button, in the
  add-on" in `anki-setup-and-template-sync.md` and for the guide in `learner-onboarding.md`.

## Verification

- `pnpm lint && pnpm check && pnpm test` and `pnpm test:screenshots` for each PR, and
  `just lint && just check && just test`, whose tests CI also runs on Windows and macOS from PR 2.

After PR 11, on a fresh macOS user account:

1. Install Anki, install the add-on from AnkiWeb and set up the deck from the editor.
2. Make a card without a Claude key. Then set a key
   from the Tools menu and make one with it. Confirm nothing the page receives contains the key.
3. Paste a mistyped key and confirm the dialog refuses it. Replace the key with a new one, revoke
   the old one in the Console, and confirm the next Claude click works without restarting Anki.
   Then confirm a revoked key that was already set makes the editor say it was refused.
4. Attach a Forvo download, edit an existing note and save it.
5. Upload a new version and confirm the update arrives.

## Open

- **Open:** how my real Anki gets each day's `main` once the launch agent and `self-update` go.
  Pulling and rebuilding by hand may be enough. Otherwise a daily job pulls and rebuilds, and the
  add-on's Python takes effect at Anki's next start. Decide before "Retire the Node server".
- **Open:** who checks a release on Windows by hand, for what CI can't: whether Anki's webview
  lists a Hebrew voice, typing with a Hebrew keyboard, and dropping a file from Explorer. A
  classmate on Windows trying a GitHub Releases build would do. Known differences, which the
  code handles and CI covers:
  - Downloads is asked of Qt (`QStandardPaths`), not assumed to be `~/Downloads`;
  - the window's shortcuts use Qt's standard keys, so ⌘ on a Mac is Ctrl elsewhere;
  - `0600` on `user_files/claude-key` means nothing on Windows, where the user's own folder is
    what keeps other accounts out.
