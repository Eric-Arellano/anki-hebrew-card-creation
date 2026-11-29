# What the editor says: help that helps, without the noise

## Context

I wrote every message in the editor for myself, while building it. They are accurate, but many
are written for an engineer who knows AnkiConnect, note types and why a save was refused. The
learner in `learner-onboarding.md` doesn't. The editor also already says a lot, and too much
help is its own way to overwhelm someone.

What the editor says falls into four kinds:
- **status**: whether Anki is reachable and whether Claude is on (`ConnectionStatus.svelte`,
  `ClaudeStatus.svelte`);
- **errors**: a request failing, or a save refused (`server/route-errors.ts`, `ankiStatusProblem`);
- **guidance**: what goes in a field (`field-help.ts`, with the part-of-speech and preposition
  help);
- **notices**: what Wiktionary filled in, what is already in the deck, what Claude found, and
  what a click costs.

## Decisions

- **Write for the classmate.** No word that someone new to Anki wouldn't know, unless the message
  teaches it: not AnkiConnect, `mod`, a route or a status code. Hebrew-learning terms such as
  niqqud, binyan and root are fine, since a class uses them.
- **A message says what happened, then what to do**, in plain words. An error the learner can do
  nothing about is the app's bug, and says so, with a way to report it.
- **Each state is said once, where it applies**: app-wide state in the header, a field's state at
  the field. That is how Claude being off already works.
- **Quiet when things are fine.** Normal states take little room or none. A message earns its room
  by changing what the learner does next.
- **Help needed every time stays visible; help needed once can fold away.** Which is which is
  decided by watching someone, not by my guess.
- **These rules go into `AGENTS.md`**, so new messages follow them after this plan is gone.
- **Errors and status wait for the add-on.** `anki-addon.md` changes which failures exist: no
  AnkiConnect to install, Anki closed while the editor is open, a refused key. Guidance and notices
  don't depend on that, so they go first.

## PR 1: The rules, and guidance that folds away

- Needs the first session under "Watching someone use it".
- Add the rules from Decisions to `AGENTS.md`, as a short section on what the editor says.
- Go through the guidance against the rules and the session's notes: trim it, reword it, and fold
  away what the session showed is needed once.

## PR 2: Notices, quiet when things are fine

- The Wiktionary notices, the deck check, Claude's findings and cost, and "Connected to Anki".
  Shorten or hide what doesn't change the learner's next step.

## PR 3: Errors and status, after the add-on

- Needs the add-on PR from `anki-addon.md`.
- Every error and status the editor can show, each saying what happened and what to do. Component
  tests cover each state's message.

## Verification

- `npm run lint && npm run check && npm test` for each PR.
- After each PR, a session like the first: the stops noted before are gone, and nothing new is
  read past.

## Watching someone use it

My partner makes five cards of their own choosing, first without Claude and then with it, while I
watch and say nothing. I note each place they stop, misread a message or skip one. Do this before
PR 1, and with a classmate before PR 3.

## Open

- **Open:** how a learner without a GitHub account reports a bug.
