# The editor as an Anki add-on

## Context

The goal, in `learner-onboarding.md`, is that someone who isn't an engineer, like a classmate
from my shul's Hebrew class, can start using the app on their own. Setting up a learner today
takes git, Node, a dictionary download, a `.env`, AnkiConnect and a launch agent (the README's
"Setting up another learner's Anki"). I can do that on my partner's laptop. A classmate's I can't.

An Anki add-on installs the way Anki users install any add-on, and it replaces AnkiConnect, so it
is the one thing to install besides Anki. The editor is already a static page that runs only in the
browser and asks for everything through a narrow contract. What's left is to answer that contract
from Python inside Anki, give the add-on to my partner, then to a classmate. So far the add-on opens
the editor, reads the collection, adds and saves notes, and keeps the word in progress. It can't yet
look a word up in Wiktionary, list Forvo downloads or ask Claude. The lasting cost is upkeep: the
add-on leans on Anki's `aqt` internals, which can change with each release.

### Anki's webview

A spike in Anki 26.9.5 (QtWebEngine 6.11.2, Chromium 140) ran the editor in Anki's webview, both
from Anki's web exports and from `vite dev`, which gets the bridge too, with hot reload. The Mac's
Hebrew voices, typed niqqud, pasted images and mp3s, links and the usual shortcuts all work. What
the add-on has to handle:

- **Anki's page refuses any top-level URL but its own pages**, including `/_addons/`, and opens
  the URL in the default browser instead. That is also why the editor's links open there.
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
- **Anki lets the page's copy of `index.html` stay cached for an hour**, so a window reopened after a
  rebuild, without restarting Anki, can ask for scripts the rebuild deleted.
- **macOS opens a file named on Python's command line in Anki**, which then complains of its type.
  So `just anki` starts a module with `-m`, not a script.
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
    item brings back the word in progress, and the window can't outlive Anki or its profile. Anki
    also destroys the window before a full sync and as it quits, so the page has the add-on keep a
    draft in `user_files/`, which `draft.py` and `apps/editor/src/lib/api/draft.ts` hold. An update
    of the add-on drops it, since another build may not be able to show it.
  - Every learner gets the same engine, Anki's Chromium.
  - Nothing listens on a port, so no other site can reach the add-on's writes or the learner's
    Claude credit, and there is no request guard to port.
  - The cost is two transports: the bridge inside Anki, and HTTP in tests, the sandbox and under
    the Node server. `send` in `apps/editor/src/lib/api/http.ts` picks between them, and
    `test_window.py` runs the bridge in Anki itself.
- **The window loads only the editor's own URL, and only its page reaches the bridge handler**,
  since the bridge adds, saves and will spend Claude credit. `window.py` holds both limits, and a PR
  that adds to the bridge keeps them. Only `just anki-dev` changes that URL, by replacing
  `editor_url` from outside the add-on, so nothing that ships can.
- *Rejected: a browser tab served by the add-on, because it needs a port that any site can reach,
  leaves the learner's browser untested, and loses the draft-keeping window. Its one gain, sitting
  beside the tabs the editor opens, doesn't outweigh those.*
- **The add-on answers the contract in `apps/editor/src/lib/server/api.ts`, and nothing more.** That
  file lists every request the page makes, with the function that answers it. Requests and answers
  are JSON, so the bridge and HTTP carry the same ones. The one exception is a Forvo file, which is
  answered as bytes. `/api/draft` is the add-on's alone, since a browser tab has no window to outlive.
  What to read and what to make of it stays TypeScript, beside its tests.
  - Reads refuse whatever `READ_ACTIONS` leaves out, in `packages/anki/src/client.ts` and in its
    Python copy in `ankiconnect.py`, and answer in AnkiConnect's envelope.
  - The dictionary query copies the SQL in `packages/dictionary/src/local-index.ts`. The add-on has
    no dictionary file to compare, so its `staleIndex` is always false.
- **The write checks are in Python, in `writes.py`, rather than left to the page**, because they are
  what keep the collection safe. They match `add-note.ts`, `save-note.ts` and `store-media.ts` under
  `apps/editor/src/lib/server/anki/`.
- *Rejected: one pass-through for every action, because it moves the write checks into the page,
  where a bug could write to any note in the collection.*
- **The Python checks can't drift from the TypeScript.**
  - Python reads the note type's fields from a generated `note-type.json`, and a vitest test
    fails when it no longer matches `note-type.ts`.
  - The reads, the write checks and the Claude pass-through are each specified once, as shared cases
    in `tests/contract/`. Vitest runs them against the Node server and pytest against the add-on,
    until the Node server goes; then they stay the add-on's spec. The pass-through's have yet to run
    against the add-on.
- **The add-on touches as little of Anki as it can**: `mw.col`'s note, model and media calls, work
  on the main thread through `mw.taskman`, one window, one link in the top bar, and the Tools menu
  items and key dialog. Each piece is something an Anki release can break.
- **A link in Anki's top bar opens the card helper**, beside “Add”, “Browse” and “Sync”, as well as
  the Tools menu item. A learner opens it every time they make a word, and the “Add” already there
  leads to Anki's own form, with 20 raw fields. *Rejected: also opening the window by itself after
  the install, because the add-on would have to remember that it had, and the link is in sight
  anyway.*
- **A write tells Anki's own windows what it changed**, through the `changes` of its `ApiResponse`,
  which `window.py` passes to Anki. Otherwise Undo wouldn't offer it, and an open Browser could save
  its old copy of a note over the new one.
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
  - `vite dev` still hot-reloads, in a browser against the sandbox or in `just anki-dev`. No
    browser tab reaches my real deck.
  - Nothing replaces `self-update`, which no one uses. I pull and rebuild by hand.
- **The add-on imports its own modules relatively**, because AnkiWeb installs it in a folder named
  for its number. `apps/addon/tests/test_addon_imports.py` checks it.
- **Work on the add-on's Anki side uses `just anki`**, a second Anki on its own data folder, so a bug
  there never reaches my collection. `just anki-dev` is the same Anki with the editor hot-reloading.
- **One way to run the app.** The Node server stays only until my real Anki runs the add-on from my
  checkout. Then "Retire the Node server" deletes it.
- **Desktop only.** Learners review on their phones through AnkiWeb sync; cards are made on a
  computer.
- **CI tests the add-on on Windows and Linux**, so a change can't break a platform I can't run.
  `just test` on my Mac covers macOS. Standard runners cost nothing for a public repo. Anki
  publishes `aqt[qt]` on PyPI for all three platforms, pinned to the Qt and WebEngine its own
  build ships, so the tests run the add-on in Anki's real code:
  - pytest for the handlers, the write checks and the contract cases;
  - a headless smoke test in `apps/addon/tests/test_window.py`, with Qt's `offscreen` platform, which
    opens the built editor in Anki from the Tools menu.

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
  - the allowlist's home: the add-on's contract for the editor, including what
    `anki-setup-and-template-sync.md` has an add or a save set up, and `packages/anki/src/client.ts`
    and `.claude/hooks/anki-guard.sh`, reads only, for my own AnkiConnect;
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

## PR 1: Wiktionary and Forvo in the add-on

- The dictionary query by key, with `sqlite3` on the index. In the dev data folder, the add-on
  reads `data/hebrew.sqlite`; the packaging PR bundles it.
- Answers that come later, or as bytes. `bridge.answer_message` returns its answer at once, as JSON, so
  a request that runs off the main thread needs another way back, such as Qt's `runJavaScript`. The
  Claude pass-through uses it too.
- Listing and reading Forvo downloads. Both take a query, and the file is answered as bytes, so
  `api.answer_api_request`, which matches a whole path and answers JSON, grows to handle each. The listing runs off the main thread, through
  `mw.taskman.run_in_background`, since it needs no collection, and macOS's
  permission question blocks whichever thread reads. A refused read is the listing's `unreadable`
  state, whose message names Anki under System Settings → Privacy & Security → Files & Folders, and
  says the learner can drop the mp3 onto the editor instead. The smoke test checks that Downloads is
  found where Qt says it is.

## PR 2: Claude in the add-on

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

## PR 3: Open the card helper from Anki's top bar

- A “Hebrew card helper” link through `gui_hooks.top_toolbar_did_init_links` and the toolbar's
  `create_link`. It opens the window as the menu item does.
- `test_window.py` opens the editor from the link too.

## PR 4: Use the add-on in my own Anki, and under `pnpm dev`

The add-on now answers the whole contract, so what I use every day can move to it.

- The script under Decisions that builds the editor and symlinks this checkout's add-on into my
  real Anki. `user_files/`, with the draft and the Claude key, then sits in the checkout, so git has
  to ignore it, and `install_addon` in `dev_anki/data_folder.py` must not copy it.
- Reopening the window after a rebuild loads the new build, past Anki's cache of `index.html`.
- The sandbox serves the contract over HTTP, for `vite dev` in a browser to forward `/api/` to, in
  place of `devApi` in `apps/editor/vite.config.ts`. Any earlier, `pnpm dev` and `pnpm sandbox`
  would lose adding, saving, Wiktionary, Forvo or Claude. The sandbox keeps speaking AnkiConnect
  until the Node server goes, since the screenshot gate still runs through it.

## PR 5: Packaging, licensing and the first GitHub release

- Needs "The first word sets up Anki" and "Later words keep Anki current" from
  `anki-setup-and-template-sync.md`, since importing my deck breaks my partner's Deck Overrides.

- The release workflows under Decisions.
- A script builds the editor and zips the add-on into a `.ankiaddon`, with the index, a license file
  for the index, a `manifest.json`, and no `__pycache__` or `user_files/`. It leaves out the modules
  only this checkout runs, `DEV_ONLY` in `dev_anki/data_folder.py`, as `install_addon` beside it
  does. The license file names CC BY-SA 4.0, credits Wiktionary with a link, and gives the
  kaikki.org file it was built from and its dump date as the source.
- The add-on's own license is MIT, which AnkiWeb's terms accept.
- The editor shows the same credit.
- Give the file to my partner from GitHub Releases, for the first session in
  `learner-onboarding.md`. Nothing updates it until the AnkiWeb listing, so each new
  version is a file to download and install by hand.
- Rewrite the README for developers only: learners start from the site.

## PR 6: Retire the Node server

- Once my real Anki runs the add-on from my checkout, delete the launch agent, `self-update` and
  the Node backend: `scripts/serve.ts` and `src/lib/server/`.
  Keep `build-index` and the evals. The contract cases stay, run by pytest only. The sandbox's
  AnkiConnect layer goes too, and `packages/anki/src/client.ts` keeps only the read actions, for
  my own AnkiConnect.
- Rewrite the `AGENTS.md` rules listed under Decisions. The anki-guard hook stays as it is, since
  `curl` still reaches my AnkiConnect.

## PR 7: List the add-on on AnkiWeb

- Check well before this PR that my AnkiWeb account may upload an add-on, since a new account
  waits.
- Upload the `.ankiaddon` from the latest GitHub Release as "Hebrew Card Helper". Anyone who
  installed from GitHub Releases installs the AnkiWeb copy once, in its place, to get updates.
- A release for a classmate waits for this listing and for "Get started" in
  `learner-onboarding.md`.

## Verification

- `pnpm lint && pnpm check && pnpm test` and `pnpm test:screenshots` for each PR, and
  `just lint && just check && just test`, which CI runs on Linux and Windows.

After PR 7, on a fresh macOS user account:

1. Install Anki, and install the add-on from AnkiWeb.
2. Open the card helper from the top bar and make a word without a Claude key, which sets up the
   deck. Then set a key from the Tools menu and make one with it. Confirm nothing the page receives
   contains the key.
3. Paste a mistyped key and confirm the dialog refuses it. Replace the key with a new one, revoke
   the old one in the Console, and confirm the next Claude click works without restarting Anki.
   Then confirm a revoked key that was already set makes the editor say it was refused.
4. Attach a Forvo download, edit an existing note and save it.
5. Upload a new version and confirm the update arrives.

## Open

- **Open:** who checks a release on Windows by hand, for what CI can't: whether Anki's webview
  lists a Hebrew voice, typing with a Hebrew keyboard, and dropping a file from Explorer. A
  classmate on Windows trying a GitHub Releases build would do. Known differences, which the
  code handles and CI covers:
  - Downloads is asked of Qt (`QStandardPaths`), not assumed to be `~/Downloads`;
  - ⌘W, or Ctrl+W on Linux, closes the window through Anki's own shortcut, which Windows lacks, so
    Alt+F4 does there;
  - `0600` on `user_files/claude-key` means nothing on Windows, where the user's own folder is
    what keeps other accounts out.
