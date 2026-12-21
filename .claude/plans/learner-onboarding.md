# A learner gets from nothing to studying, on their own

## Context

A year ago I showed my deck to people from my shul's Hebrew class in a ten-minute call. They
were impressed and overwhelmed, and that was before gender colours or the editor. The goal for
the next year is that one of them, or someone like them, uses the app without me. One person
counts. This isn't Duolingo.

That learner is in a Hebrew class, may or may not know Anki, isn't an engineer, and has a laptop,
Mac or Windows, and a phone. They give up at the first step that asks them to understand something
they didn't come for.

Each step on the way is a place to give up:
1. hearing what it is and seeing what it does;
2. installing Anki, on the computer and on the phone;
3. installing the add-on;
4. setting up the deck;
5. making a first card;
6. studying: what to do each day, and typing Hebrew for Production;
7. Claude, if they want it.

`anki-addon.md` removes the terminal from step 3, and Set up in
`anki-setup-and-template-sync.md` removes the note type, decks and presets from step 4. This plan
covers what's left: help that carries a learner through each step without a call with me, and
messages in the editor that this learner can act on. The rules every message follows are
`AGENTS.md` § What the editor says.

The first learner is my partner, who isn't using the app yet. Their first card may be their only
one, so it has to go well before they see it. Their attention is the scarcest thing this plan
spends, so I find what I can on my own first, and a session with them confirms the fixes rather
than finding them.

### What the editor says

I wrote every message in the editor for myself, while building it. They are accurate, but many
were written for an engineer who knows AnkiConnect, note types and why a save was refused. Too
much help is also its own way to overwhelm someone. What the editor says falls into four kinds:
- **status**: whether Anki is reachable and whether Claude is on (`ConnectionStatus.svelte`,
  `ClaudeStatus.svelte`);
- **errors**: a request failing, or a save refused (`server/route-errors.ts`, `ankiStatusProblem`);
- **guidance**: what goes in a field (`field-help.ts`, with the part-of-speech and preposition
  help);
- **notices**: what Wiktionary filled in, what is already in the deck, what Claude found, and
  what a click costs.

An audit of every message against the rules, and a walkthrough of a noun (כלב), a verb (לדבר) and
a word Wiktionary lacks (קרינג'י), brought the guidance and notices in line. Most of what read
badly was AI phrasing, not jargon: passives, stacked clauses and subject-less fragments. The
errors and status are left, below.

## Decisions

- **The test is a learner I don't help.** A step is done when someone new gets through it alone
  while I watch and say nothing. A call with me is what overwhelmed them, so help I give doesn't
  count.
- **Help lives where the learner is when they need it.** Where they are decides the medium:
  - *Before installing* (steps 1–3), they have only a link, so it's a page of the site: the home
    page, the pitch, and then Get started. Get started ends at opening the editor from the Tools
    menu.
  - *In the editor* (steps 4–5), the editor itself shows them, in the moment: Set up, the first
    card, a missing Hebrew keyboard. No page repeats what the editor shows on screen.
  - *Away from the editor* (steps 6–7), they are in Anki, often on the phone, in their device's
    Settings, or in Anthropic's Console, and they come back to the steps later. Each task gets its
    own page of the site: `/studying/`, `/keyboard/`, `/voice/` and `/claude/`.
  - The site is `apps/docs/`, and its pages are Markdown in `apps/docs/src/content/docs/`.
    `apps/docs/astro.config.ts` lists the sidebar in the order a learner meets each page.
  - A page's URL is flat and named for the learner's task, since a short link pastes well into a
    class chat and the sidebar's groups give structure without nested paths.
- **Each step is written once**, and other pages link to it rather than restating it. That is what
  stops pages from drifting, so several files are fine.
- **Released code links to a page, never to an anchor inside one**, and those pages don't move
  once released code links to them. A renamed heading would break the link in every installed
  add-on. Until then, any URL may change: "Freeze the site's URLs" fixes them.
- **Help that released code links to is ours**, not Apple's, Microsoft's or Anthropic's. Their
  help pages move without notice, and a fix to one of ours reaches every learner at once, while a
  fix to the add-on waits for a release. So the editor's keyboard notice links to `/keyboard/`, and
  the Claude status and key dialog to `/claude/`, which link onward. A link to where the learner
  acts, such as "Raise the limit" to the Console's spend limits, isn't help and stays.
- *Rejected: one page for everything, because Studying is reread on the phone for weeks and the
  Claude steps are followed beside the Console, and buried under the showcase both are hard to find
  and to link to.*
- *Rejected: help pages as routes in the editor, because Studying is read on the phone, where the
  editor doesn't run, and a fix to a web page reaches learners at once, while one in the add-on
  waits for a release. The editor's interactive help works at the moment the learner acts, not on
  a page of its own.*
- **The editor nudges only while the learner is acting, and is quiet otherwise.** A nudge appears
  only when it changes what they do next. The whole list: Set up, the first-run prompt, the
  keyboard notice, the message after the first add, and the no-key Claude status. The "How this
  works" link is the only help that is always on screen. Anything not on that list, such as a
  tour, tips or a checklist, is noise.
- **Anki's own manual covers Anki** (reviewing, the four answer buttons, syncing), and we link to
  it. Likewise Apple's, Microsoft's and Google's pages cover their own settings where we can't
  show them. Our pages say only what is particular to this deck.
- **One action per numbered step, with a screenshot wherever the learner must find something on
  screen.** The editor's screenshots come from `pnpm showcase`, so they are recaptured with the
  others. Anki's own windows are outside the sandbox, so `just anki-screens` captures them from the
  desktop app on a scratch folder holding only the starter deck, never from my collection. A new
  picture of Anki is a step in `apps/addon/src/hebrew_editor/anki_screens/capture.py`. A phone's
  screens are taken by hand, on an iPhone.
- **The editor notices a missing Hebrew keyboard**, so Get started doesn't ask for one before the
  learner knows why. When the word box has Latin letters and no Hebrew ones (`hasLatinLetters`,
  `hasHebrewLetters` in `packages/hebrew/src/letters.ts`), the editor says that the box takes
  Hebrew and links to `/keyboard/`.
- **A Hebrew keyboard gets one page, for the computer and the phone.** The learner needs it in two
  places: the editor's word box, and a Production card, mostly on the phone. Written once, the
  editor's notice and Studying both link to it.
- **Most reviewing happens on the phone.** Studying says to install AnkiMobile (paid, iPhone) or
  AnkiDroid (free) and sync through a free AnkiWeb account. Cards are made on the computer.
- **The editor's first run comes from what is in Anki, not from a stored flag.** While the
  `Hebrew` note type holds no note besides the starter deck's three samples, the editor offers a
  short "make your first card" prompt with a word to try. After the first add, it says where the
  card went, that it shows up when studying the `Hebrew` deck, and links to Studying.
  - A returning learner or a power user with a card of their own never sees it, in any browser,
    and clearing site data can't bring it back.
  - A learner who hasn't made a card yet sees it on each visit, which is right, because they still
    need it.
  - It sits in the empty word box, the way a placeholder does, and gives way once they type, so
    there is nothing to dismiss and no state to keep.
  - The word to try isn't one of the samples, or the deck check would answer "already in your
    deck".
- *Rejected: a cookie or `localStorage` flag, because it lives in one browser, not with the
  learner. A power user would see the tutorial again after clearing data or switching between a tab
  and Anki's webview, and the flag could stick on or off.*
- **The samples are recognized by their note IDs**, which `tests/scenarios/typed-in-anki.json`
  lists. An import keeps
  them: the sandbox finds the starter deck's notes by the IDs in their fixtures, and a sandbox
  collection that already had a `Hebrew` deck kept them too.
- **Anyone can ask for the prompt again** through a small "How this works" link in the header. It
  brings back the first-run prompt for the current card, and links to Studying and the Claude
  page. That one link is all a power user sees, and it remembers nothing.
- **The path is a chain of links**, each step written once: the home page → Get started → the
  editor (Set up, first card) → the message after the first add → Studying → the phone. Claude
  branches off it: the key dialog and the no-key Claude status both link to `/claude/`. The
  keyboard and the voice branch off it too, from the editor's notice and from Studying.
- **The Claude page** steps through making a Console account, adding a little credit, setting a
  spend limit, creating a key and pasting it into Tools › Claude key…. It says what a click costs
  (`CLAUDE_CALL_COST`) in terms a learner can budget with, and that the editor works without
  Claude.
- **Claude being off stays one quiet line in the header**, because most learners won't add a key
  and the editor hides what Claude would do, so that line is the one place they learn what they
  are missing. The Claude page PR makes it link to `/claude/`.
- **Reporting a bug needs no account.** Copy details puts what went wrong on the clipboard, and
  the learner pastes it to whoever pointed them at the app, by whatever they already use.
- **Everything that doesn't need the add-on comes before it**: the pages, the keyboard notice, the
  first run and the freeze. I write them while working on other things, ahead of the add-on, and
  my partner can try them on the editor I set up on their laptop. Only Get started and the errors
  and status wait for the add-on.
- **A page says what is true when it lands, and the PR that changes that rewrites it.** Two
  passages name today's setup: `/claude/`'s last step, which "Claude in the add-on" in
  `anki-addon.md` rewrites, and the home page's "The card helper" and "Try it", which Get started
  rewrites.
- **Learners call the editor the card helper**, the name on its tab, since Anki's own Add and
  Browse windows are editors too. `AGENTS.md` § What the editor says holds the rule, and the add-on's
  Tools menu item takes the name. "Editor" stays the code's name and this plan's.
- **The home page is a pitch, and its headings carry it.** Starlight lists them under "On this
  page", so a reader skims by heading and needs no "skip this" or "optional reading" to steer
  them. A screenshot shows something the prose can't, and each one shows something no other
  picture on the page already shows. Steps belong on the task pages, and the home page links to
  them in a line, as with the voice.
- **Errors and status wait for the add-on.** `anki-addon.md` changes which failures exist: no
  AnkiConnect to install, Anki closed while the editor is open, a refused key.

## PR 1: A Hebrew keyboard

- `/keyboard/`: adding a Hebrew keyboard and switching to it, on a Mac and an iPhone in steps of
  our own, and on Windows and Android by a link to Microsoft's and Google's steps.
- Studying's "Type a Production answer" ends by telling the learner to add a Hebrew keyboard in
  their device's settings, with no steps. That line becomes a link to `/keyboard/`. The sidebar
  lists the page before "Study your deck", since the editor's notice can send a learner there
  before their first card.
- The page suggests the standard Israeli layout, the one Israeli keyboards print, on every device.
  *Rejected: the Mac's Hebrew – QWERTY, which puts each letter on the English key that sounds like
  it, because it exists only on a Mac, and a learner's phone and any Israeli keyboard use the
  standard one.*

## PR 2: A better Hebrew voice

- Every card reads the word aloud in the device's own Hebrew voice (`text-to-speech-fallback.md`),
  and the plain one sounds robotic. Finding the Enhanced voice in Settings took me a while, so it
  gets a page of its own: `/voice/`.
- One action per step, each with a screenshot:
  - on a Mac, System Settings › Accessibility › Spoken Content › System voice › Manage Voices…,
    then the Enhanced Carmit under Hebrew;
  - on an iPhone, Settings › Accessibility › VoiceOver › Speech › Voice, adding Hebrew under Rotor
    Languages first;
  - then restarting Anki.
- The home page's line on reading aloud, in "The cards", and Studying link to it, rather than
  restating the steps.
- **Open:** whether Windows and Android have a better Hebrew voice to point to.

## PR 3: The Claude page

- `/claude/`, with the steps under Decisions, up to creating a key.
- Until "Claude in the add-on" in `anki-addon.md`, the last step says that whoever set up the
  editor on the learner's computer adds the key there. That PR replaces it with Tools › Claude
  key….
- The no-key Claude status links to it, through `apps/editor/src/lib/site.ts`, which this PR
  creates. Code links to the site from one such module per app, so a URL change is one file. The home page's Claude section links to it too.
- **Open:** whether to screenshot the Console. Its pages change without notice, so words and links
  may age better.
- A learner who wants Claude but stops at the Console is what `claude-by-copy-paste.md` waits for.

## PR 4: The editor notices a missing Hebrew keyboard

- The keyboard notice from Decisions, linking to `/keyboard/`, with component tests for a Latin
  word, a Hebrew word, an empty box and mixed text.

## PR 5: The first card, in the editor

- The first-run prompt, the message after the first add and the "How this works" link, as under
  Decisions. Recognizing the samples is a pure function in `packages/anki/src/`, tested with the
  samples' notes as `notesInfo` returns them.
- Component tests for:
  - no notes, only the samples, and a note of the learner's own;
  - the prompt giving way once the learner types;
  - "How this works" bringing it back when the learner has notes of their own.

## PR 6: Freeze the site's URLs

- Lands after the pages above and before the add-on, so every link to the site that the add-on
  ships points at a settled URL. `anki-addon.md`'s "Packaging, licensing and the first AnkiWeb
  release" is the latest it can land.
- Settle together the repo's name, whether the site moves to a custom domain, and whether the
  Hebrew pages move under `/he/`. GitHub doesn't redirect a project site's URL when its repo is
  renamed, and its advice is a custom domain. Moving to `/he/` means moving
  `apps/docs/src/content/docs/` into `he/`. If Spanish comes, whether it gets `/es/` here or a site
  of its own is `spanish-addon.md`'s call. *Rejected: Starlight's i18n for the Spanish deck,
  because it serves translations of one set of pages, and the Spanish deck would have pages of its
  own.*
- From then on, a published URL never goes away. The docs package's `test` checks the built site
  against a committed list of published paths, and a moved page leaves an Astro redirect. A later
  page, such as Get started, adds its path to the list.

## PR 7: Errors and status, after the add-on

- Needs "Claude in the add-on" in `anki-addon.md`, the last of the add-on PRs that change which
  failures exist.
- Every error and status the editor can show, except the no-key Claude status, each saying what
  happened and what to do, and Copy details on those that are the app's bug. Component tests
  cover each state's message.
- The audit's fixes:
  - `ankiStatusProblem`'s drift message names `packages/anki/src/note-type.ts`. "Anki has no deck
    named Hebrew" says no next step. Set up from `anki-setup-and-template-sync.md` is likely that step.
  - AnkiConnect's own failures ("AnkiConnect answered 500 to addNote", "unexpected reply") and
    `http.ts`'s "The server answered 500" are the app's bugs, so they get Copy details.
  - The Downloads errors name a folder path, `FORVO_DOWNLOADS` and macOS settings. The stale index
    asks for `pnpm build-index`. The add-on decides what replaces each.
  - The route 400s ("word is required") only appear when the app has a bug, so they get Copy
    details too.

## PR 8: Get started

- Needs the AnkiWeb listing from `anki-addon.md` and Set up from
  `anki-setup-and-template-sync.md`.
- `/get-started/`: install Anki, install the add-on by its code, and open the editor from the
  Tools menu, which takes it from there. A link at the top of the home page leads to it.
- The home page's "The card helper" comes in line with the add-on: the card helper opens in an
  Anki window rather than a browser tab, and nothing else is installed. "Try it", which says
  setting up takes a terminal and points at the README, goes.
- The AnkiWeb listing is a short pitch and a link to the site, not a second copy of the steps.
- `pnpm showcase` captures the editor's new screenshots.

## Verification

- `pnpm lint && pnpm check && pnpm test` for every PR, since its `test` builds the site and checks
  its links. Each editor PR adds a screenshot of each state it adds, and each page's PR a look at
  `pnpm site` at a phone's width.
- After each PR, someone who hasn't seen that part does it alone while I watch and say nothing.
  Every place they stop becomes a fix before the next person. My partner, for everything before
  the add-on, on the editor I set up on their laptop; a classmate, on their own computer, for Get
  started and the Claude page.
- Once, the whole path: a classmate goes from a link to the site to a first review on their phone.

## Before anyone sees it

The audit's inventory and walkthrough ran against my real Anki, read-only, before the sandbox
landed. Two parts are left, both before my partner's first session:
- **A card with Claude.** It covers Claude's notices, which were rewritten from the code alone:
  the tooltips on the Suggest buttons, and the verb meanings' "Use these takes only the checked
  meanings." Run it in the sandbox, whose `claude-*` scenarios replay recorded replies, so it costs
  nothing. Only a word without a recorded reply needs the real API, which costs money: ask first.
- **The walkthrough again, in the sandbox.** At each step, ask whether a newcomer would know what
  to do next from what is on screen without opening anything.

## Watching someone use it

My partner's first session is short and has one job: one card, a word they choose, without
Claude. It comes once "The first card, in the editor" is in, so one sitting tests the keyboard
notice, the first card and the messages. It runs before the add-on, so what it finds can still
shape the add-on. I note which summaries they open: one opened often isn't enough on its own.
Afterwards I ask one question: what was confusing? They can stop whenever they like.

If they come back, the next session is a card with Claude, which is what I most hope they keep.
It shows whether the offer in the header and the cost notices make a key seem worth getting. A
classmate's first session, after Get started, is the first card on their own computer.

## Sharing it

Once a classmate has made it through alone, send the site to the rest of the class. Posting it
where Hebrew learners on Anki gather is optional, and comes after.

## Open

- **Open:** Studying's phone steps have no screenshots: installing the app, signing in to AnkiWeb
  and the first sync's choice to download. They are taken by hand on an iPhone.

- **Open:** Windows. The screenshots will be macOS and iPhone, so the Windows and Android steps may
  need words of their own where the two differ.
