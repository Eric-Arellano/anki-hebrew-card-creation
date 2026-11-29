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
"How this works". This plan owns the rules their words follow, and everything else the editor
says.

## Decisions

- **Write for the classmate.** No word that someone new to Anki wouldn't know, unless the message
  teaches it: not AnkiConnect, `mod`, a route or a status code. Hebrew-learning terms such as
  niqqud, binyan and root are fine, since a class uses them.
- **A message says what happened, then what to do**, in plain words. An error the learner can do
  nothing about is the app's bug, and says so, with a Copy details button. The learner pastes it
  to whoever pointed them at the app, by whatever they already use, so reporting needs no account.
- **Each state is said once, where it applies**: app-wide state in the header, a field's state at
  the field. That is how Claude being off already works.
- **Quiet when things are fine.** Normal states take little room or none. A message earns its room
  by changing what the learner does next.
- **Claude being off reads as an offer, not a fault.** Most learners won't add a key, and the
  editor hides what Claude would do, so the no-key status is the one place they learn what they
  are missing. It says in a line what Claude does for a card and roughly what that costs, and
  links to the Claude page. It stays one quiet line in the header. `learner-onboarding.md`'s Claude
  page PR changes it, since that PR makes the page it links to.
- **Guidance is a summary, always shown, with the rest folded under it.** The summary is one short
  line that is enough on its own to fill the field. The explanation and examples open with a
  click, for everyone, every time, so it is the same editor on the first card and the hundredth.
  The summary is written for its job, not cut from the first sentence, and what is folded doesn't
  repeat it. `PrepositionHelp.svelte`'s `<details>` is the pattern.
- *Rejected: guidance open on a first card, because a first card is when someone is least
  oriented, and a paragraph on why before they know what is noise at the wrong level.*
- **Every section shows on every card.** Folding is for guidance, not fields: Media matters on
  every card, and a first word like כלב already wants a variant.
- **These rules go into `AGENTS.md`**, so new messages follow them after this plan is gone.
- **Errors and status wait for the add-on.** `anki-addon.md` changes which failures exist: no
  AnkiConnect to install, Anki closed while the editor is open, a refused key. Guidance and notices
  don't depend on that, so they go first.

## PR 1: The rules

- Add the rules from Decisions to `AGENTS.md`, as a short section on what the editor says. Nothing
  else, so it lands now.

## PR 2: Guidance as summaries

- Needs the audit under "Before anyone sees it".
- A summary for each piece of guidance in `field-help.ts`, and the rest folded under it, reworded
  where the audit found it reads past the learner.
- `field-help.test.ts` checks each summary is one line. A component test covers the fold.

## PR 3: Notices, quiet when things are fine

- Needs the audit.
- The Wiktionary notices, the deck check, Claude's findings and cost, and "Connected to Anki".
  Shorten or hide what doesn't change the learner's next step. Claude's notices get the most care,
  since that is where a learner decides whether a click is worth its cost.

## PR 4: Errors and status, after the add-on

- Needs the add-on PR from `anki-addon.md`.
- Every error and status the editor can show, except the no-key Claude status, each saying what
  happened and what to do, and Copy details on those that are the app's bug. Component tests
  cover each state's message.

## Verification

- `npm run lint && npm run check && npm test` for each PR.
- Sessions follow `learner-onboarding.md`'s test of a learner I don't help, as under "Watching
  someone use it".

## Before anyone sees it

Claude does this before PRs 2 and 3, in the sandbox from `dev-sandbox.md` once it lands, and
otherwise in `refresh-showcase`'s demo profile:
- **Inventory.** Every message the editor can show, by kind, with where it appears and the state
  that triggers it. Each is marked against the rules: keep, reword, summarize or remove.
- **Walkthrough.** Make cards as someone in a Hebrew class who has never seen Anki: a noun from a
  Wiktionary entry, a verb, a word Wiktionary lacks, and then one with Claude. At each step, ask
  whether they would know what to do next from what is on screen without opening anything, find
  the control, and understand what the editor says back. Each "no" becomes a fix in PRs 2–3.
- In the demo profile, ask before adding a note. The card with Claude needs the real API, which the
  sandbox never calls, so it runs in the demo profile either way; ask before it, since it costs
  money.

## Watching someone use it

My partner's first session is short and has one job: one card, a word they choose, without
Claude. It comes once PR 2 and `learner-onboarding.md`'s PR 3 are in, so one sitting tests both.
I note which summaries they open: one opened often isn't enough on its own. Afterwards I ask one
question: what was confusing? They can stop whenever they like.

If they come back, the next session is a card with Claude, which is what I most hope they keep.
It shows whether the offer in the header and the cost notices make a key seem worth getting. A
classmate's session, after PR 4, is the first card on their own computer.
