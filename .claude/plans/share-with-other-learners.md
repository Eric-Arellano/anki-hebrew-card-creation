# Sharing the app with other learners

## Context

The add-on waits until strangers show they want it (see the gate before PR 3).

My partner is about to start using the app, and it might help other Hebrew learners too. The deck
alone isn't enough: making cards without the app was so tedious that I stopped. Setting up another
learner today takes git, Node, a dictionary download, a `.env` and a launch agent (the README's
"Setting up another learner's Anki"). I can do that once on my partner's Mac. A stranger who isn't
an engineer can't.

An Anki add-on would let anyone install the editor the way Anki users install any add-on. It costs
more than it saves for the two of us, though:
- it adds a second language and test stack;
- it ports the write checks to Python, so the copy that guards a collection is the new one;
- it ties the app to Anki's `aqt` internals, which break add-ons between releases.

So the order is: make the app pleasant for a learner without Claude, show it publicly cheaply,
and build the add-on only if people ask for it.

### What was established

- **An idle server costs no battery.** The Node server neither polls nor watches files, so between
  requests it only holds memory.
- **Safari blocks an HTTPS page from calling `http://127.0.0.1`**, as mixed content. Chrome and
  Firefox exempt loopback; WebKit hasn't (bugs
  [171934](https://bugs.webkit.org/show_bug.cgi?id=171934),
  [173161](https://bugs.webkit.org/show_bug.cgi?id=173161),
  [279249](https://bugs.webkit.org/show_bug.cgi?id=279249)). So a hosted site can't reach a
  learner's local Anki in Safari. A page served *from* `127.0.0.1` calling `127.0.0.1`, which is
  today's setup, works in Safari. The add-on keeps that setup: the editor still runs locally,
  opened from Anki's Tools menu, not from a published website.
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

### Who would use it

Hebrew learners already on Anki who will take on this note type. People with an existing Hebrew
deck won't move it, so the market is new learners and people willing to start fresh. The note
type is a bigger barrier than installing the add-on. Claude has to stay optional, because a
Console account with billing is real friction. I'm skeptical many people will try a tool like
this, which is why demand gets tested before the add-on is built.

## Decisions

- **Claude is optional.** A learner without a key can do everything except ask Claude. Reaching
  a spend limit is a state the editor explains, not an error string.
- **Until the add-on, the key stays `ANTHROPIC_API_KEY` in `.env`.** Whoever installs the app
  already edits `.env` and the launch agent from a terminal, so a screen for the key would save
  nothing.
- *Rejected: a key settings screen in the editor before the add-on, because setup already needs a
  terminal, and the screen would be one more route that writes a secret.*
- **When Claude is off, the editor hides what would ask it and says why once, in the header**
  (`ClaudeStatus.svelte`), rather than disabling each button with its own reason. The save bar
  then offers only "Add without check". Whether Claude is on is a `ClaudeAccess` union
  (`src/lib/api/ai.ts`): the server's `claudeAccess()` reports it through the page's load, and
  `+page.svelte` holds it above the per-card `{#key}`, so a state the browser learns, such as a
  reached spend limit, lasts until the page reloads. A new reason Claude is off is a new variant
  there and a new branch in `ClaudeStatus.svelte`, which is also where the key setting is reached.
- **A Claude route answers a reason Claude is off with its own status** (`SPEND_LIMIT_STATUS`, a
  402, in `src/lib/api/ai.ts`), and `accessAfterFailure` turns that into the new access. The
  server raises it as a `SpendLimitError` (`server/ai/client.ts`) for the tier's and a contract's
  spend caps, which carry error codes, and for a limit the account set, which is a 400 told apart
  only by the message prefix Anthropic documents for it. A refused key will need the same path.
- **A spent prepaid balance still shows Anthropic's own message**, and Claude stays on. It is a
  400 with no error code, and its wording isn't documented, so recognizing it would mean
  guessing.
- **A Claude button shows its cost as dollars with a tilde**, such as `~$0.02`: a learner
  anywhere reads a dollar amount, and the tilde says it is an estimate.
- *Rejected: `~2¢`, because the cent sign is less familiar outside the US; and a range such as
  `1–3¢`, because it is wider for little more meaning.*
- **Test demand before building the add-on**, with a landing page that shows real cards and a
  short recording, posted where Hebrew learners on Anki gather. Decide beforehand what response
  would make the add-on worth building.
- **No prefactors for the add-on until the gate.** PRs 3–7 make the app worse on their own: they
  move logic out of the server and add pass-throughs it doesn't need. They don't make the add-on
  cheaper later, and an abandoned half-move leaves seams with no reason to exist.
- **The add-on is the backend; the editor stays a web page.** The editor is the part that is hard
  to build, and the browser gives it Hebrew text input, pasting and dropping files for free.
- **Reads go through one generic route; writes keep their own routes and checks.** The add-on
  serves a narrow contract and nothing more:
  - the allowlisted read actions, called by name,
  - the add and save requests, as the routes take them today,
  - a dictionary query by key,
  - the Forvo listing and file reads,
  - a Claude pass-through that adds the key.

  The write routes are what keep the collection safe. A save changes only a note of our note
  type, only its known fields, and only if `mod` hasn't changed since the note loaded
  (`routes/api/anki/notes/[noteId]/+server.ts`). So the add-on ports those checks to Python rather
  than trusting the page. Everything else, meaning what to read and what to make of it, stays
  TypeScript under `src/lib/`, beside its tests. Until the add-on exists, the Node server serves
  the same contract, so the app works after every PR.
- *Rejected: one pass-through for every action, because it moves the write routes' checks into
  the page, where a bug could write to any note in the collection.*
- **The allowlist moves into the add-on, which has no way to delete.** Because the add-on calls
  the collection directly rather than going through AnkiConnect, no `deleteNotes` exists for
  anything to reach. That is a tighter guarantee than today's.
- **The key never reaches the page.** The prompts and parsing move to the browser, but the
  request goes to a local pass-through that forwards only `POST /v1/messages` to
  `api.anthropic.com` and adds the `x-api-key` header itself. The page's SDK points its `baseURL`
  at the pass-through and holds a placeholder key, so the CSP can be `connect-src 'self'`, and no
  route anywhere answers with the key. Porting `request-guard.ts` is what stops a DNS-rebinding
  site from spending the learner's credit through the pass-through, so the port must be exact.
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
  - links to the Console and says to set a spend limit there, which is the real cap on a leaked
    key.

  With no key, `ClaudeStatus.svelte` says where that menu item is. The key never travels over
  HTTP, so the add-on's server has no route that writes it either.
- **The add-on keeps the key in `user_files/claude-key`, mode `0600`.** `user_files/` survives
  updates, so the key is set once. The pass-through reads the file on each request, so a
  replacement takes effect on the next click without restarting Anki.
- *Rejected: the add-on's config, because Anki's Config dialog shows it in plain text to anyone
  at the screen.*
- *Rejected: the macOS Keychain, because an item written through `security` is readable by any
  process of the same user anyway, and it is one more per-platform path.*
- **Rotating the key is replace-then-revoke.** The learner makes a new key in the Console, pastes
  it into the dialog, then revokes the old one. A key Anthropic refuses, revoked or mistyped, is a
  `ClaudeAccess` variant like a reached spend limit: the editor says the key was refused, names the menu
  item, and keeps Claude off until the page reloads.
- **Development uses its own Anki data folder** (`anki -b <folder>`), with the add-on symlinked
  into that folder's `addons21/`. My real Anki runs the released add-on, like any learner's.
- **Desktop only.**
- **Publish the add-on to AnkiWeb**, since it exists only once strangers want it, and AnkiWeb is
  how they get updates. A `.ankiaddon` on GitHub Releases is enough to try a build with my partner
  before listing it.
- **When the add-on lands, rewrite these hard rules in `AGENTS.md`:**
  - the allowlist's home, now the add-on (with `server/anki/client.ts` and
    `.claude/hooks/anki-guard.sh` until the Node server goes);
  - that the key is only read from `ANTHROPIC_API_KEY`, now also from the add-on's
    `user_files/claude-key`;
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

## PR 1: Show what each Claude action costs

- Beside each Claude button (Suggest with Claude, Suggest meanings with Claude, and Check and
  add or Check and save, which run the check), a short estimate of one call, such as `~$0.02`.
- The estimates come from the eval's measured cost per call at the app's effort, and live in one
  file with the date they were measured, to re-measure when the model, effort or prompts change.

## PR 2: A landing page and a starter deck

- A static page on GitHub Pages with the pitch, real cards, a short recording of making one, a
  note that Claude is optional, and the Wiktionary credit. The GitHub Pages workflow is a CI change
  this PR owns.
- A starter `.apkg` with the note type and a `Hebrew::Production` deck and none of my cards. It
  may seem thin, but it is the only way to get the note type exactly.
- Post it in Hebrew-learner and Anki communities.

## Gate: build the add-on only if people ask

Continue to PR 3 only if the post meets the response I decided on beforehand. Otherwise, delete
PRs 3–10 from this plan.

## PR 3: An allowlisted pass-through for Anki reads

- A route on the Node server takes `{ action, params }`, refuses any action off the read
  allowlist, and forwards the rest to AnkiConnect. The read allowlist is today's allowlist without
  `addNote`, `updateNoteFields` and `storeMediaFile`. The add-on will answer the same request
  shape. The route keeps `request-guard.ts`.
- A browser-side client for it in `src/lib/anki/`, typed by the read allowlist.
- Move the status check onto it and delete `/api/anki/status`. A small first PR proves the seam.

## PR 4: The Anki reads in the browser

- Move what the `existing` and `same-meaning` routes do, and the reads of a note and of its
  media, into `src/lib/anki/`, calling the pass-through. Delete the routes they leave empty.
- The add and save routes stay as they are, with their checks. The add-on will mirror them.

## PR 5: Dictionary lookups through a query by key

- The server keeps only the SQL: one route that returns entry rows for a set of keys. That is the
  shape the add-on will answer with Python's `sqlite3`. The rest of `server/dictionary/lookup.ts`
  moves to the browser, and `/api/lookup` goes.
- `npm run build-index` stays a Node script.

## PR 6: Claude from the browser through a pass-through

- A route on the Node server forwards `POST /v1/messages` to `api.anthropic.com`, adding
  `ANTHROPIC_API_KEY` as `x-api-key`, and keeps `request-guard.ts`. It is the only code that
  reaches Anthropic now, so rewrite the `AGENTS.md` rule naming `src/lib/server/ai/`.
- Move the rest of `server/ai/` into `src/lib/`. The SDK client gets the pass-through as its
  `baseURL`, a placeholder key and `dangerouslyAllowBrowser: true`, which the SDK demands in any
  browser. `homographs.ts` reads the dictionary through PR 5's query.
- Add a CSP: `connect-src 'self'`.
- Point `evals/claude/` at the moved modules.

## PR 7: A static build

- Build the editor as a single-page app with SvelteKit's static adapter. That adapter is a new
  dev dependency and needs approval.
- The Node backend shrinks to a small script that serves the build and the contract from PRs 3–6.
  `vite dev` forwards `/api` to it.

## PR 8: The add-on

- A Python package with a Tools menu item that opens the editor in the default browser. It runs a
  `ThreadingHTTPServer` on `127.0.0.1` and, in it:
  - serves the static build;
  - runs the allowlisted reads on Anki's main thread;
  - answers the add and save requests with the same checks as the Node routes: our note type, only
    known fields, and the `mod` check before a save;
  - queries the bundled index with `sqlite3`;
  - lists and reads Forvo downloads;
  - forwards the Claude pass-through with the key from `user_files/claude-key`;
  - ports `request-guard.ts`.
- The "Claude key…" menu item and its dialog, and the refused-key state in the editor.
- Python tooling: uv, ruff, ty and pytest, plus `anki` from PyPI, so tests can open a real
  collection in a temp folder without the GUI. Each one is a dependency to approve.
- Document the dev setup: the separate data folder, the symlink, and Vite's proxy.

## PR 9: Packaging, licensing and the first AnkiWeb release

- A script builds the editor and zips the add-on into a `.ankiaddon`, with the index, a license
  file for the index and no `__pycache__`. The license file names CC BY-SA 4.0, credits
  Wiktionary with a link, and gives the kaikki.org extract and its dump date as the source.
- The editor shows the same credit.
- Settle the kaikki.org and AnkiWeb questions under Open before uploading.
- Try the file with my partner from GitHub Releases, then list it on AnkiWeb.
- Rewrite the README and the landing page around installing from AnkiWeb.

## PR 10: Retire the Node server

- After a few weeks on the add-on, delete the launch agent, `self-update` and the Node backend.
  Keep `build-index` and the evals.
- Rewrite the `AGENTS.md` rules listed under Decisions. Changing the anki-guard hook in
  `.claude/settings.json` belongs in this PR.

## Open

- **Open:** a captured body for a spent prepaid balance, from an organization with no credit,
  which would let the editor recognize it too.
- **Open:** what response to the landing page would justify the add-on.
- **Open:** how often Anki checks AnkiWeb for add-on updates. The docs don't say, and forum
  reports disagree.
- **Open:** whether the dev Anki and my real Anki can run at the same time.
- **Open:** which port the add-on listens on, and what happens when that port is taken.
- **Open:** AnkiWeb's terms of service and size limit for add-ons. The terms page renders with
  JavaScript and couldn't be read.
- **Open:** kaikki.org's postprocessed file says it merges "additional data from other sources",
  without naming them. Either find out what they are, or build the index from the raw Wiktextract
  data.
- **Open:** where releases are built. Under today's rules CI can't fetch the dictionary, so
  releases may have to be built on my Mac.
- **Open:** Windows and Linux. The add-on should run on both if it is pure Python, but I can only
  test on a Mac.

## Verification

Before the gate, on my partner's Mac:

1. With the organization at a spend limit, a Claude click explains it once in the header and
   links to the spend limits, and adding still works.
2. Push a change and confirm the scheduled update installs it.

After the add-on, on a fresh macOS user account:

1. Install Anki, install the add-on from AnkiWeb and import the starter `.apkg`.
2. In Safari, make a card without a Claude key, then set one from the Tools menu and make one
   with it. Confirm no response from the add-on's server contains the key.
3. Replace the key with a new one, revoke the old one in the Console, and confirm the next Claude
   click works without restarting Anki. Then paste a revoked key and confirm the editor says it
   was refused.
4. Attach a Forvo download, edit an existing note and save it.
5. Upload a new version and confirm the update arrives.
