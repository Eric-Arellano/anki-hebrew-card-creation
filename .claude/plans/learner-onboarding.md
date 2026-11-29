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
covers what's left: words and pictures that carry a learner through each step without a call with
me, and the editor's first run. How the editor's messages read in general is
`editor-messages-and-help.md`.

## Decisions

- **The test is a learner I don't help.** A step is done when someone new gets through it with
  the guide alone while I watch and say nothing. A call with me is what overwhelmed them, so help
  I give doesn't count.
- **`ABOUT.md` is the learner's one page**: what it is, how to get started, how to study, and
  Claude. A link at its top jumps to "Get started". The README is for developers.
- *Rejected: a separate guide file, because a learner would need two links, and the steps would
  drift between the two.*
- **Anki's own manual covers Anki** — reviewing, the four answer buttons, syncing — and we link
  to it. `ABOUT.md` says only what is particular to this deck.
- **One action per numbered step, with a screenshot wherever the learner must find something on
  screen.** The screenshots come from `refresh-showcase`'s throwaway profile, so they are
  recaptured with the others.
- **Typing Hebrew is part of setup**, because Production asks for typed Hebrew. Get started says
  to add a Hebrew keyboard on the computer and the phone, linking each system's own instructions.
- **Most reviewing happens on the phone.** Get started says to install AnkiMobile (paid, iPhone)
  or AnkiDroid (free) and sync through a free AnkiWeb account. Cards are made on the computer.
- **The editor's first run comes from what is in Anki, not from a stored flag.** While the
  `Hebrew` notes are at most the starter deck's sample words, the editor offers a short "make
  your first card" prompt with a word to try. After the first add, it says where the card went
  and that it shows up when studying the `Hebrew` deck. With no flag, it can't get stuck on or off.
- **Claude's walkthrough lives in `ABOUT.md`'s Claude section**, and the add-on's key dialog links
  to it. It steps through making a Console account, adding a little credit, setting a spend limit,
  creating a key and pasting it into Tools › Claude key…. It says what a click costs
  (`CLAUDE_CALL_COST`) in terms a learner can budget with. It comes last, and the guide says the
  editor works without it.
- **Until the add-on, the guide isn't for classmates**, since today's setup runs through the
  README. Studying and the first run don't depend on the add-on, and my partner needs them now.

## PR 1: How to study the deck

- A "Studying" section in `ABOUT.md`: what a day looks like (new cards and reviews, within the
  presets' limits), the answer buttons by link to Anki's manual, a Hebrew keyboard for Production,
  and reviewing on the phone through sync.
- My partner is the first reader.

## PR 2: The first card, in the editor

- The first-run prompt and the message after the first add, as under Decisions, with component
  tests for: no notes, only sample notes, and a note of the learner's own.

## PR 3: Get started

- Needs the AnkiWeb listing from `anki-addon.md` and Set up from
  `anki-setup-and-template-sync.md`.
- "Get started" in `ABOUT.md`: install Anki, install the add-on by its code, open the editor from
  the Tools menu, click Set up, add a Hebrew keyboard, make a first card, install Anki on the phone
  and sync.
- The AnkiWeb listing is a short pitch and a link to "Get started", not a second copy of the
  steps.
- `refresh-showcase` captures the new screenshots. "Try it", which points at the README, goes.

## PR 4: The Claude walkthrough

- Needs the key dialog from `anki-addon.md`.
- The steps under Decisions, in `ABOUT.md`'s Claude section, at an anchor the dialog links to.
- **Open:** whether to screenshot the Console. Its pages change without notice, so words and links
  may age better.

## Verification

- After each PR, someone who hasn't seen that part does it alone from `ABOUT.md` while I watch and
  say nothing. Every place they stop becomes a fix before the next person. My partner for PRs 1–2;
  a classmate, on their own computer, for PRs 3–4.
- Once, the whole path: a classmate goes from the `ABOUT.md` link to a first review on their phone.

## Sharing it

Once a classmate has made it through alone, send `ABOUT.md` to the rest of the class. Posting it
where Hebrew learners on Anki gather is optional, and comes after.

## Open

- **Open:** Windows. The screenshots will be macOS, so the Windows steps may need words of their
  own where the two differ.
