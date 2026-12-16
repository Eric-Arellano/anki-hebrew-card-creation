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
covers what's left: help that carries a learner through each step without a call with me. How the
editor's messages read in general is `AGENTS.md` § What the editor says, and
`editor-messages-and-help.md` brings the editor in line with it.

## Decisions

- **The test is a learner I don't help.** A step is done when someone new gets through it alone
  while I watch and say nothing. A call with me is what overwhelmed them, so help I give doesn't
  count.
- **Help lives where the learner is when they need it.** Where they are decides the medium:
  - *Before installing* (steps 1–3), they have only a link, so it's a web page: `ABOUT.md`, the
    pitch and then "Get started". Get started ends at opening the editor from the Tools menu.
  - *In the editor* (steps 4–5), the editor itself shows them, in the moment: Set up, the first
    card, a missing Hebrew keyboard. No page repeats what the editor shows on screen.
  - *Away from the editor* (steps 6–7), they are in Anki, often on the phone, or in Anthropic's
    Console, and they come back to the steps later. Each gets its own page: `guide/studying.md` and
    `guide/claude.md`.
- **Each step is written once**, and other pages link to it rather than restating it. That is what
  stops pages from drifting, so several files are fine.
- **Released code links to a file, never to an anchor inside one**, and those files don't move.
  The editor and the key dialog link to `main` on GitHub, so a renamed heading would break the
  link in every installed add-on.
- *Rejected: one page for everything, because Studying is reread on the phone for weeks and the
  Claude steps are followed beside the Console, and buried under the showcase both are hard to find
  and to link to.*
- *Rejected: help pages as routes in the editor, because Studying is read on the phone, where the
  editor doesn't run, and a fix to a web page reaches learners at once, while one in the add-on
  waits for a release. The editor's interactive help works at the moment the learner acts, not on
  a page of its own.*
- **The editor nudges only while the learner is acting, and is quiet otherwise.** A nudge appears
  only when it changes what they do next, following `AGENTS.md` § What the editor says. The whole
  list: Set up, the first-run prompt, the keyboard notice, the message after the first add, and the
  no-key Claude status. The "How this works" link is the only help that is always on screen.
  Anything not on that list, such as a tour, tips or a checklist, is noise.
- **Anki's own manual covers Anki** (reviewing, the four answer buttons, syncing), and we link to
  it. Our pages say only what is particular to this deck.
- **One action per numbered step, with a screenshot wherever the learner must find something on
  screen.** The screenshots come from `refresh-showcase`'s throwaway profile, so they are
  recaptured with the others.
- **The editor notices a missing Hebrew keyboard**, so Get started doesn't ask for one before the
  learner knows why. When the word box has Latin letters and no Hebrew ones (`hasLatinLetters`,
  `hasHebrewLetters` in `packages/hebrew/src/letters.ts`), the editor says that the box takes Hebrew and links
  to the Mac and Windows instructions for adding a Hebrew keyboard. Studying covers the phone's
  keyboard, since that is where Production is typed.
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
- **Anyone can ask for the prompt again** through a small "How this works" link in the header. It
  brings back the first-run prompt for the current card, and links to Studying and the Claude
  page. That one link is all a power user sees, and it remembers nothing.
- **Open:** how to recognize the samples. Their note IDs are fixed in the export (the
  `refresh-showcase` skill lists them). Use them if an import keeps them, and otherwise the
  samples' `Word` fields. Check in a fresh profile.
- **The path is a chain of links**, each step written once: `ABOUT.md` → Get started → the editor
  (Set up, first card) → the message after the first add → Studying → the phone. Claude branches
  off it: the key dialog and the no-key Claude status both link to `guide/claude.md`.
- **The Claude page** steps through making a Console account, adding a little credit, setting a
  spend limit, creating a key and pasting it into Tools › Claude key…. It says what a click costs
  (`CLAUDE_CALL_COST`) in terms a learner can budget with, and that the editor works without
  Claude.
- **Until the add-on, Get started isn't for classmates**, since today's setup runs through the
  README. Studying, the keyboard notice and the first run don't depend on the add-on, and my
  partner needs them now.

## PR 1: How to study the deck

- `guide/studying.md`: what a day looks like (new cards and reviews, within the presets' limits),
  the answer buttons by a link to Anki's manual, reviewing on the phone through sync, and a Hebrew
  keyboard on the phone for Production.
- `ABOUT.md` links to it.
- My partner is the first reader.

## PR 2: The editor notices a missing Hebrew keyboard

- The keyboard notice from Decisions, with component tests for a Latin word, a Hebrew word, an
  empty box and mixed text.

## PR 3: The first card, in the editor

- The first-run prompt, the message after the first add and the "How this works" link, as under
  Decisions. Recognizing the samples is a pure function in `packages/anki/src/`, tested with the
  samples' notes as `notesInfo` returns them.
- Component tests for:
  - no notes, only the samples, and a note of the learner's own;
  - the prompt giving way once the learner types;
  - "How this works" bringing it back when the learner has notes of their own.

## PR 4: Get started

- Needs the AnkiWeb listing from `anki-addon.md` and Set up from
  `anki-setup-and-template-sync.md`.
- "Get started" in `ABOUT.md`: install Anki, install the add-on by its code, and open the editor
  from the Tools menu, which takes it from there. A link at the top of `ABOUT.md` jumps to it.
- The AnkiWeb listing is a short pitch and a link to `ABOUT.md`, not a second copy of the steps.
- `refresh-showcase` captures the new screenshots. "Try it", which points at the README, goes.

## PR 5: The Claude page

- Needs the key dialog from `anki-addon.md`.
- `guide/claude.md`, with the steps under Decisions. The key dialog links to it, and the no-key
  Claude status becomes the offer in `editor-messages-and-help.md`'s Decisions, linking to it.
- **Open:** whether to screenshot the Console. Its pages change without notice, so words and links
  may age better.

## PR 6: A better Hebrew voice

- Every card reads the word aloud in the device's own Hebrew voice (`text-to-speech-fallback.md`),
  and the plain one sounds robotic. Finding the Enhanced voice in Settings took me a while, so it
  gets a page of its own: `guide/voice.md`.
- One action per step, each with a screenshot:
  - on a Mac, System Settings › Accessibility › Spoken Content › System voice › Manage Voices…,
    then the Enhanced Carmit under Hebrew;
  - on an iPhone, Settings › Accessibility › VoiceOver › Speech › Voice, adding Hebrew under Rotor
    Languages first;
  - then restarting Anki.
- `ABOUT.md`'s line on the Enhanced voice links to it, and so does Studying once it exists, rather
  than restating the steps.
- **Open:** the screenshots are of System Settings and the iPhone's Settings, which
  `refresh-showcase`'s Anki profile can't capture. Take them by hand.
- **Open:** whether Windows and Android have a better Hebrew voice to point to.

## Verification

- `pnpm lint && pnpm check && pnpm test` for PRs 2 and 3.
- After each PR, someone who hasn't seen that part does it alone while I watch and say nothing.
  Every place they stop becomes a fix before the next person. My partner for PRs 1–3; a classmate,
  on their own computer, for PRs 4–5. The sitting for PR 3 is the first session under "Watching
  someone use it" in `editor-messages-and-help.md`.
- Once, the whole path: a classmate goes from the `ABOUT.md` link to a first review on their phone.

## Sharing it

Once a classmate has made it through alone, send `ABOUT.md` to the rest of the class. Posting it
where Hebrew learners on Anki gather is optional, and comes after.

## Open

- **Open:** Windows. The screenshots will be macOS, so the Windows steps may need words of their
  own where the two differ.
