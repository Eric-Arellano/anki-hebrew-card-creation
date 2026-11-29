# What the editor says: help that helps, without the noise

## Context

I wrote every message in the editor for myself, while building it. They are accurate, but many
are written for an engineer who knows AnkiConnect, note types and why a save was refused. The
learner in `learner-onboarding.md` doesn't. The editor also already says a lot, and too much
help is its own way to overwhelm someone.

The first learner is my partner, and nothing says they will stick with it. Their first card may
be their only one, so it has to go well before they see it. Their attention is the scarcest thing
this plan spends. I find what I can on my own first, and a session with them confirms the fixes
rather than finding them.

What the editor says falls into four kinds:
- **status**: whether Anki is reachable and whether Claude is on (`ConnectionStatus.svelte`,
  `ClaudeStatus.svelte`);
- **errors**: a request failing, or a save refused (`server/route-errors.ts`, `ankiStatusProblem`);
- **guidance**: what goes in a field (`field-help.ts`, with the part-of-speech and preposition
  help);
- **notices**: what Wiktionary filled in, what is already in the deck, what Claude found, and
  what a click costs.

`learner-onboarding.md` owns the nudges, such as the first-run prompt and the keyboard notice, and
"How this works". This plan owns everything else the editor says.

The rules every message follows are in `AGENTS.md` § What the editor says. An audit of every
message against them, and a walkthrough of a noun (כלב), a verb (לדבר) and a word Wiktionary lacks
(קרינג'י), found the fixes listed under each PR below. Most of the rules held up. The walkthrough
added three: plain sentences with a named subject, one name for each thing, and no summary for a
field whose label already says enough. Most of what reads badly is AI phrasing, not jargon:
passives, stacked clauses and subject-less fragments.

## Decisions

- **Reporting a bug needs no account.** Copy details puts what went wrong on the clipboard, and
  the learner pastes it to whoever pointed them at the app, by whatever they already use.
- **Claude being off stays one quiet line in the header**, because most learners won't add a key
  and the editor hides what Claude would do, so that line is the one place they learn what they
  are missing. It links to the Claude page, so `learner-onboarding.md`'s Claude page PR changes it.
- *Rejected: guidance open on a first card, because a first card is when someone is least
  oriented, and a paragraph on why before they know what is noise at the wrong level.*
- **Every section shows on every card.** Folding is for guidance, not fields: Media matters on
  every card, and a first word like כלב already wants a variant.
- **Errors and status wait for the add-on.** `anki-addon.md` changes which failures exist: no
  AnkiConnect to install, Anki closed while the editor is open, a refused key. Guidance and notices
  don't depend on that, so they go first.
- **"Word" is what the learner makes, and "card" is only what Anki quizzes them on.** A newcomer
  doesn't know a note makes several cards, and a power user would be misled by "card" for a note,
  so "note" never appears in what the editor says: "Related words", "Without audio, Anki makes no
  Listening card for this word". The inputs say "Hebrew word" even for a phrase, since a class
  calls its vocabulary words and the Phrase part of speech says when it is one.
  *Rejected: "card" everywhere, because a power user reads it as one of Anki's cards.*
- **What a click on Suggest with Claude or Suggest meanings with Claude does is its tooltip**, not
  a line on every card. The line under each button stays blank until Claude answers.
- **The editor calls the dictionary Wiktionary**, everywhere, since that is the name on its link.
- **Guidance is a summary with its example folded**, and Claude's prompts read both through
  `guidanceText`, so a rewording of the help reaches Claude too. The editor's verb labels name
  the forms "for “he”", but the Forms field Anki shows still says "past (he)".

## PR 1: A possessed form isn't the word

- Typing חפרן offers חַפָּר under "Which חפרן do you mean?", which reads as if Wiktionary has the
  word. It doesn't: the index files every declension form as a key, and חַפָּרָן, "their (f.)
  digger", loses its niqqud to חפרן. A possessed form is rarely what a learner types, and its
  suffixes (־י, ־ו, ־ן, ־ם) collide with real words, so it is the likeliest false match.
- Leave possessed forms out of the keys `source.ts` collects, and bump `INDEX_SCHEMA_VERSION` so
  the index is rebuilt. Plurals, construct forms and verb forms still find their lemma.
- **Open:** whether a possessed form should still find its lemma as a possible match rather than
  not at all. Check the dictionary for how often a typed word matches only through one.

## PR 2: Errors and status, after the add-on

- Needs the add-on PR from `anki-addon.md`.
- Every error and status the editor can show, except the no-key Claude status, each saying what
  happened and what to do, and Copy details on those that are the app's bug. Component tests
  cover each state's message.
- The audit's fixes:
  - `ankiStatusProblem`'s drift message names `src/lib/note-type.ts`. "Anki has no deck named
    Hebrew" says no next step. Set up from `anki-setup-and-template-sync.md` is likely that step.
  - AnkiConnect's own failures ("AnkiConnect answered 500 to addNote", "unexpected reply") and
    `http.ts`'s "The server answered 500" are the app's bugs, so they get Copy details.
  - The Downloads errors name a folder path, `FORVO_DOWNLOADS` and macOS settings. The stale index
    asks for `npm run build-index`. The add-on decides what replaces each.
  - The route 400s ("word is required") only appear when the app has a bug, so they get Copy
    details too.

## Verification

- `npm run lint && npm run check && npm test` for each PR.
- Sessions follow `learner-onboarding.md`'s test of a learner I don't help, as under "Watching
  someone use it".

## Before anyone sees it

The audit's inventory and walkthrough above ran against my real Anki, read-only, before the
sandbox from `dev-sandbox.md` landed. Two parts are left:
- **A card with Claude.** It needs the real API, so it costs money: ask first. Run it in
  `refresh-showcase`'s demo profile, since the sandbox never calls Claude. It covers Claude's
  notices, which were rewritten from the code alone: the tooltips on the Suggest buttons, and the
  verb meanings' "Use these takes only the checked meanings."
- **The walkthrough again, in the sandbox**, before my partner's session. At each step, ask whether a newcomer would know what to do next from what is on screen
  without opening anything.

## Watching someone use it

My partner's first session is short and has one job: one card, a word they choose, without
Claude. It comes once `learner-onboarding.md`'s PR 3 is in, so one sitting tests both.
I note which summaries they open: one opened often isn't enough on its own. Afterwards I ask one
question: what was confusing? They can stop whenever they like.

If they come back, the next session is a card with Claude, which is what I most hope they keep.
It shows whether the offer in the header and the cost notices make a key seem worth getting. A
classmate's session, after PR 2, is the first card on their own computer.
