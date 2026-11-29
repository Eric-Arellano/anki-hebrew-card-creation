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
- **One name for "note", "card" and "word"** is chosen in PR 2 and used from then on. Today the
  save bar says note ("Adding this note to the deck"), the plural hint says card ("a variant
  card"), and the button after a save says word ("Next word"). In Anki a note makes several cards,
  which a newcomer doesn't know.

## PR 1: Guidance as summaries

- A summary for each piece of guidance in `field-help.ts`, and the rest folded under it.
  `field-help.test.ts` checks each summary is one line. A component test covers the fold.
- The audit's fixes:
  - The field help is the editor's biggest block of text, and every card shows all of it: hints,
    examples, variants and notes. Hints and examples already open with a usable summary ("Use this
    if more than one Hebrew word could mean the English."). The examples that follow go in the
    fold.
  - A variant prompt's help does two jobs: what to write, then "Search images for the prompt, copy
    one, and paste it here." The image step belongs beside the images, where `ImagesInput` already
    says "or paste or drop one".
  - Notes' label says enough, so it gets no summary, only the example folded.
  - `PART_OF_SPEECH_HELP.verb` puts the pu'al and huf'al exception in the always-shown line. It
    goes in a fold.
  - `PrepositionHelp`: "Wiktionary suggests X for this verb, but not for which meaning" becomes
    "Wiktionary lists X for this verb, but doesn't say for which meaning."
  - `RootInput`: "Writes the root as ד־ב־ר." has no subject. Say "Saved as ד־ב־ר."
  - The audio box: "It plays after the word's, on every back." uses Anki's "back". Say "on the
    answer side" instead, or drop it.
  - Labels: "Past (he)" can read as Hebrew to a newcomer. Use "Past, he form", or whatever the
    class uses.
  - Pick the one name for note, card and word, and apply it to every label and message.

## PR 2: Notices, quiet when things are fine

- Shorten or hide what doesn't change the learner's next step. Claude's notices get the most care,
  since that is where a learner decides whether a click is worth its cost.
- The audit's fixes:
  - "Connected to Anki" and its Check again button take header room on every card. When
    connected, show only the dot, with the words as its tooltip, and offer Check again only with a
    problem.
  - "Still needed: Hebrew word without niqqud, English meaning, part of speech, Hebrew word with
    niqqud, image" greets an empty card with five items the asterisks already mark. Show it only
    once something is typed, or say "Fill in the starred fields" until then.
  - "Searching the deck…" and "Looking it up in the dictionary…" show as two lines for the same
    wait. Merge them into one.
  - "Not in the dictionary." is a dead end. Add the next step: choose a part of speech and fill
    in the rest.
  - The fuzzy heading "Start from Wiktionary: not in the dictionary as typed. Possible matches,
    spelled differently:" stacks two colons. Say "Not in the dictionary as typed. Is it one of
    these?"
  - Typing חפרן offered חַפָּר under the exact-match heading "which word is it?", which reads as
    if Wiktionary has the word. Check why the lookup calls that exact.
  - "Choose another" after a pick doesn't say that it undoes the fill. Name what it does.
  - A recording found in Downloads attaches without saying so, which surprises someone who
    forgot they downloaded it. Mark it "from Downloads".
  - The save bar's review step says "Adding this note to the deck." before anything is added. Say
    it is ready to add, and that the button adds it.
  - "Nothing to save: every field reads as Anki holds it." becomes "No changes to save."
  - The save review shows raw field HTML in `<code>`. Show the text as the card shows it.
  - Claude's verb meanings: "An unchecked meaning is left out. A meaning of yours stays as it was
    if you take nothing from it." is the worst-read message in the editor. Also "Claude's meanings
    are in, above, to edit as you like." and "its answer was set aside." Rewrite all three in
    plain sentences.
  - "Doesn't spell כלב, the word without niqqud." and the examples' "No form of כלב" are terse
    enough to puzzle. Give each a subject: "This doesn't match כלב…", "This example doesn't use
    כלב."
  - The Suggest and Suggest meanings buttons each show a line of explanation on every card. Keep
    the line short, or move it into the button's tooltip once Claude has been used.

## PR 3: Errors and status, after the add-on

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
  `refresh-showcase`'s demo profile, since the sandbox never calls Claude. It covers PR 2's Claude
  notices, which the audit read only from the code.
- **The walkthrough again, in the sandbox**, once PRs 1 and 2 are in and before my partner's
  session. At each step, ask whether a newcomer would know what to do next from what is on screen
  without opening anything.

## Watching someone use it

My partner's first session is short and has one job: one card, a word they choose, without
Claude. It comes once PR 1 and `learner-onboarding.md`'s PR 3 are in, so one sitting tests both.
I note which summaries they open: one opened often isn't enough on its own. Afterwards I ask one
question: what was confusing? They can stop whenever they like.

If they come back, the next session is a card with Claude, which is what I most hope they keep.
It shows whether the offer in the header and the cost notices make a key seem worth getting. A
classmate's session, after PR 3, is the first card on their own computer.
