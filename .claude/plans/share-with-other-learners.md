# Sharing the app with other learners

## Context

**On hold (2026-11-29).** No work starts on this until I pick it back up. Even then, the add-on
waits until strangers show they want it (see the gate before PR 6).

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

So the order is: make the app pleasant for a learner without Claude or a terminal, show it
publicly cheaply, and build the add-on only if people ask for it.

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

- **Claude is optional, and the key is set once in the editor.** A learner without a key can do
  everything except the Claude buttons, which say why they are off. Running out of credit is a
  state the editor explains, not an error string.
- **Test demand before building the add-on**, with a landing page that shows real cards and a
  short recording, posted where Hebrew learners on Anki gather. Decide beforehand what response
  would make the add-on worth building.
- **No prefactors for the add-on until the gate.** PRs 6–10 make the app worse on their own, PR 9
  most of all, because it moves the key into the page. They don't make the add-on cheaper later,
  and an abandoned half-move leaves seams with no reason to exist.
- **The add-on is the backend; the editor stays a web page.** The editor is the part that is hard
  to build, and the browser gives it Hebrew text input, pasting and dropping files for free.
- **Reads go through one generic route; writes keep their own routes and checks.** The add-on
  serves a narrow contract and nothing more:
  - the allowlisted read actions, called by name,
  - the add and save requests, as the routes take them today,
  - a dictionary query by key,
  - the Forvo listing and file reads,
  - settings.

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
- **With the add-on, Claude is called from the browser with the learner's own key**, through the
  SDK's `dangerouslyAllowBrowser`. The add-on keeps the key in its config, which survives updates.
  The page's CSP allows connections only to itself and `api.anthropic.com`. Porting
  `request-guard.ts` is what stops a DNS-rebinding site from reading the key off the settings
  route, so the port must be exact.
- *Rejected: proxying learners' keys through a server of mine, because one compromised deploy
  would leak every learner's key.*
- **Development uses its own Anki data folder** (`anki -b <folder>`), with the add-on symlinked
  into that folder's `addons21/`. My real Anki runs the released add-on, like any learner's.
- **Desktop only.**
- **Publish the add-on to AnkiWeb**, since it exists only once strangers want it, and AnkiWeb is
  how they get updates. A `.ankiaddon` on GitHub Releases is enough to try a build with my partner
  before listing it.
- **When the add-on lands, rewrite these hard rules in `AGENTS.md`:**
  - the allowlist's home, now the add-on (with `server/anki/client.ts` and
    `.claude/hooks/anki-guard.sh` until the Node server goes);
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

## PR 1: Start and work without a Claude key

- The server starts with no `ANTHROPIC_API_KEY`. The Claude buttons are disabled and say why, the
  check before add and save is skipped and says so, and everything else works.
- The README stops calling the key required.

## PR 2: Set the Claude key once in the editor

- A settings screen where the learner pastes a key once, with a link to the Console and a note
  to set a spend limit there. Show it when there is no key, and keep it reachable afterwards, to
  replace the key.
- The page can set or clear the key but never read it back; the server only reports whether one
  is set. The server keeps it in a git-ignored file, and `ANTHROPIC_API_KEY` still wins if set.
- Rewrite the `AGENTS.md` rule that the key is only read from `ANTHROPIC_API_KEY`.
- **Open:** how this survives PR 9, where the page needs the key itself.

## PR 3: Say clearly when Claude runs out of credit

- Today a spent balance surfaces as Anthropic's own 400 message (`server/ai/client.ts`). Recognize
  a spent balance and a reached spend limit, and say plainly what happened, that adding and saving
  still work, and where to add credit, with a link.
- After that, the Claude buttons stay off until the page reloads or the key changes, rather than
  failing one click at a time.
- Use real error bodies from the API as fixtures, captured once with my permission.

## PR 4: Update automatically

- The launch agent also runs `npm run self-update` on a schedule, so my partner gets updates
  without me.

## PR 5: A landing page and a starter deck

- A static page on GitHub Pages with the pitch, real cards, a short recording of making one, a
  note that Claude is optional, and the Wiktionary credit. The GitHub Pages workflow is a CI change
  this PR owns.
- A starter `.apkg` with the note type and a `Hebrew::Production` deck and none of my cards. It
  may seem thin, but it is the only way to get the note type exactly.
- Post it in Hebrew-learner and Anki communities.

## Gate: build the add-on only if people ask

Continue to PR 6 only if the post meets the response I decided on beforehand. Otherwise, delete
PRs 6–13 from this plan.

## PR 6: An allowlisted pass-through for Anki reads

- A route on the Node server takes `{ action, params }`, refuses any action off the read
  allowlist, and forwards the rest to AnkiConnect. The read allowlist is today's allowlist without
  `addNote`, `updateNoteFields` and `storeMediaFile`. The add-on will answer the same request
  shape. The route keeps `request-guard.ts`.
- A browser-side client for it in `src/lib/anki/`, typed by the read allowlist.
- Move the status check onto it and delete `/api/anki/status`. A small first PR proves the seam.

## PR 7: The Anki reads in the browser

- Move what the `existing` and `same-meaning` routes do, and the reads of a note and of its
  media, into `src/lib/anki/`, calling the pass-through. Delete the routes they leave empty.
- The add and save routes stay as they are, with their checks. The add-on will mirror them.

## PR 8: Dictionary lookups through a query by key

- The server keeps only the SQL: one route that returns entry rows for a set of keys. That is the
  shape the add-on will answer with Python's `sqlite3`. The rest of `server/dictionary/lookup.ts`
  moves to the browser, and `/api/lookup` goes.
- `npm run build-index` stays a Node script.

## PR 9: Claude from the browser with the learner's key

- Move `server/ai/` into `src/lib/`. The client is built from the learner's key with
  `dangerouslyAllowBrowser: true`, and `homographs.ts` reads the dictionary through PR 8's query.
- The settings route from PR 2 now serves the key to the page.
- Add a CSP: `connect-src 'self' https://api.anthropic.com`.
- Point `evals/claude/` at the moved modules.

## PR 10: A static build

- Build the editor as a single-page app with SvelteKit's static adapter. That adapter is a new
  dev dependency and needs approval.
- The Node backend shrinks to a small script that serves the build and the contract from PRs 6–9.
  `vite dev` forwards `/api` to it.

## PR 11: The add-on

- A Python package with a Tools menu item that opens the editor in the default browser. It runs a
  `ThreadingHTTPServer` on `127.0.0.1` and, in it:
  - serves the static build;
  - runs the allowlisted reads on Anki's main thread;
  - answers the add and save requests with the same checks as the Node routes: our note type, only
    known fields, and the `mod` check before a save;
  - queries the bundled index with `sqlite3`;
  - lists and reads Forvo downloads;
  - keeps settings, the key among them, in the add-on's config;
  - ports `request-guard.ts`.
- Python tooling: uv, ruff, ty and pytest, plus `anki` from PyPI, so tests can open a real
  collection in a temp folder without the GUI. Each one is a dependency to approve.
- Document the dev setup: the separate data folder, the symlink, and Vite's proxy.

## PR 12: Packaging, licensing and the first AnkiWeb release

- A script builds the editor and zips the add-on into a `.ankiaddon`, with the index, a license
  file for the index and no `__pycache__`. The license file names CC BY-SA 4.0, credits
  Wiktionary with a link, and gives the kaikki.org extract and its dump date as the source.
- The editor shows the same credit.
- Settle the kaikki.org and AnkiWeb questions under Open before uploading.
- Try the file with my partner from GitHub Releases, then list it on AnkiWeb.
- Rewrite the README and the landing page around installing from AnkiWeb.

## PR 13: Retire the Node server

- After a few weeks on the add-on, delete the launch agent, `self-update` and the Node backend.
  Keep `build-index` and the evals.
- Rewrite the `AGENTS.md` rules listed under Decisions. Changing the anki-guard hook in
  `.claude/settings.json` belongs in this PR.

## Open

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

1. With no key, make a card; the Claude buttons explain why they're off.
2. Set a key in the editor, use a Claude button, and confirm the key is never sent back to the
   page.
3. With a workspace whose credit is spent, a Claude button explains it and links to billing, and
   adding still works.
4. Push a change and confirm the scheduled update installs it.

After the add-on, on a fresh macOS user account:

1. Install Anki, install the add-on from AnkiWeb and import the starter `.apkg`.
2. In Safari, make a card without a Claude key, then with one.
3. Attach a Forvo download, edit an existing note and save it.
4. Upload a new version and confirm the update arrives.
