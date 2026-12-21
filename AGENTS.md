# Agent guide

How we want code written here, and the rules this project can't afford to have broken.

**The code is the source of truth.** Commands are defined in [`package.json`](package.json); the
layout is the filesystem; the note type lives in `packages/anki/src/note-type.ts`, and each
format in the module that uses it. The README orients someone getting started and can lag
behind — when it disagrees with the code, the code wins and the README is a bug to fix.

## Hard rules

This tool talks to my real Anki collection and is published openly. Each rule below guards one of
those two facts.

- **Call only the allowlisted AnkiConnect actions**: `version`, `deckNames`, `modelNames`,
  `modelFieldNames`, `modelFieldDescriptions`, `modelTemplates`, `modelStyling`, `findNotes`,
  `notesInfo`, `retrieveMediaFile`, and `storeMediaFile` — from code and from `curl` alike — and `addNote` and
  `updateNoteFields` from the app's buttons alone, never from `curl`. To review my scheduling,
  `curl` alone may also call `getDeckConfig`, `findCards`, `cardsInfo` and `getReviewsOfCards`,
  which only read. Nothing here deletes a note, and a note is written only when I click Add to deck
  or Save changes. `.claude/hooks/anki-guard.sh` enforces this list on `curl`, and
  `packages/anki/src/client.ts` holds the app's part of it, as the sandbox's
  `apps/addon/src/hebrew_editor/sandbox/server.py` does, so a change to it changes them too.
- **Don't call `storeMediaFile`, or click Add to deck or Save changes in a running app, against my
  real Anki without asking.** `storeMediaFile` writes into my media folder, Add to deck adds a note,
  and Save changes edits one. The sandbox Anki that `pnpm sandbox` starts holds nothing of
  mine, so there any of them needs no asking.
- **The app never reaches a third-party site, except `api.anthropic.com`.** No module calls `fetch`
  on an outside host; the tool only builds links I click. The one exception is Claude, reached only
  through `packages/claude/`, from the editor's `apps/editor/src/lib/server/ai/`, and only when I
  click a button, Add to deck or Save changes. No test reaches the network, a real Anki or the real Anthropic API.
  The site loads nothing from another host either: no analytics, font service or embed.
- **Don't call Claude against the real API without asking**, whether by clicking in a running app
  or from a script. Every call costs money. The sandbox's Claude replays recorded replies, so
  there a click needs no asking.
- **Never download the dictionary, and never load it whole.** I put the kaikki.org JSONL in
  `data/`. It is large, so stream it with `grep`, `head` or `readline`.
- **Follow the Hebrew text rules.** Build keys through `packages/hebrew/`, never by ad hoc string
  edits. Display pointed text exactly as its source has it, and NFC-normalize both sides before
  comparing. Never derive the unpointed `Word` field from the pointed one.
- **Never guess.** Missing or ambiguous data leaves a field blank or shows choices.
- **Ask before adding a dependency**, including a dev dependency. Prefer the standard library,
  then first-party code when it is simple to write, because supply-chain security is a pain.
- **Svelte 5 runes only.** Most Svelte in training data is Svelte 4, so look an API up with the
  Svelte MCP server rather than recalling it, and run `svelte-autofixer` on each Svelte file you
  write until it reports nothing.
- **No secrets, and no absolute home paths**, in code, config or fixtures. AnkiConnect is called
  without an API key, and the Anthropic key is only read from `ANTHROPIC_API_KEY`.

## Claude Code plans

`.claude/plans/` holds a plan per multi-step feature currently in flight — the design, the
decisions behind it, and the PRs it breaks into. Each is named for its feature, so `ls` the
directory before starting a change and read one only when its name covers what you were asked
to do.

A plan is where the work was headed, not a spec. Where the code has since moved on, the code
wins — say so rather than following the plan into a design it already abandoned.

Plans are deleted, not archived. `/plan-advance` folds each landed PR back into its plan, and
the PR that lands the last one removes the file, so a plan here is always unfinished work.
`/plan-adopt` brings a plan mode plan in from `~/.claude/plans`, using a name that will route
correctly.

Write a plan in the one shape `/plan-advance` edits by heading: `# Title`, `## Context`,
`## Decisions`, then a top-level `## PR N: <title>` for each PR in landing order, each able to land
alone, then `## Verification`. Anything else, such as steps for me to do or follow-ups, gets its
own `##` section after the PRs. One feature per file: a plan that would hold several becomes
several plans. Name another plan's PR by its title, never its number, since `/plan-advance`
renumbers what's left.

## Verifying a change

Run `pnpm lint && pnpm check && pnpm test` before saying a change works, however narrow the
change. `svelte-kit sync` is inlined into `check` and `test` on purpose: it has to run first, and
pnpm runs `prepare` only on install. A change under `apps/addon/` also needs
`just lint && just check && just test`. A change to what the editor shows also needs
`pnpm test:screenshots`; after one you meant, run `pnpm screenshots:update` and look at each image
it rewrote. A change to the site also needs a look at `pnpm site`, at a phone's width too.

A change that typechecks but has not been run is not verified. Report what you actually ran; if
something is failing or you skipped a step, say so. A test that fails and then passes unchanged
is a flake: name it in your report, but don't stop to fix it unless asked.

Before committing, read `git status` and the diff for secrets, absolute home paths and anything
from `data/`.

## General development principles

Context beats dogma: sometimes DRY is right, sometimes WET. Beyond that, the defaults we want
differ from an agent's defaults:

- **Solve it the simplest way.** Future needs are hard to predict; simple code is the easiest
  to refactor, so no premature generalization.
- **Keep the abstraction level a reader can hold**, about seven things at once: helper
  functions, whitespace, data structures.
- **Immutable by default**, and `map`/`filter`/`reduce` over an unconstrained `for` loop when
  they read better.
- **Make illegal states unrepresentable**: algebraic data types and `gender: 'm' | 'f' | 'mf'`,
  not `gender: string`.
- **Composition over inheritance; classes are often overkill**, and keep class-level state
  minimal.
- **Early returns**, so the main logic is not nested. **Extract pure functions** from impure
  ones; they are what tests reach easily.
- **Use `async`/`await`**, not promise chains.
- **Anything the editor's `scripts/` imports stays clear of `$app/*`**, because Node runs those
  files directly, without Vite. `#lib/….ts` is fine there: it is a subpath import in the editor's
  `package.json`, which Node resolves itself.
- Don't bind a local that only renames something already named; inline the access instead. A
  local that names a computed value, or adds meaning, is fine. Tests get more slack for
  arrange-step locals.

### Where code goes

A package under `packages/` is shared by the apps, and its `package.json` lists the packages it
imports:

- `hebrew` knows Hebrew text, and nothing of Anki or the editor. It is pure: its `check` fails on a
  `fetch`, the DOM or a `node:` import.
- `anki` is Anki's own formats, our note type and the allowlisted AnkiConnect client. It imports
  none of ours.
- `dictionary` builds the Wiktionary index and looks words up in it. It imports `hebrew`, and
  `anki` for the part of speech.
- `claude` asks Claude for a structured answer. It imports none of ours, and the caller passes in
  the key and the request settings.
- `card` turns the editor's inputs into fields and back, and fills them from the dictionary and
  from Claude's answers. A part of speech's own inputs go in `parts-of-speech/`, what Claude is
  asked and how its answers fill the inputs in `ai/`, and what only advises the human, never
  filling a field, in `checks/`. It imports `hebrew`, `anki` and
  `dictionary`, and is pure like `hebrew`.

A directory under `apps/editor/src/lib/` says what its files may touch, so put a module where its
imports allow:

- `media/` is what the browser does with an attachment before it is stored.
- `api/` is the browser's calls to our routes, and the types those routes answer with.
- `anki/` is what the browser makes of Anki's reads, which it asks for by name through
  `api/anki.ts`'s `readOnlyAnki`. The add-on will answer the same reads.
- `server/` is whatever reaches AnkiConnect, Anthropic or the disk. Nothing the browser loads
  imports it.
- The top-level `src/lib/*.ts` files are pure editor copy and config with no narrower home, which
  the server's prompts may read too (`field-help.ts`).
- A component wires these together. Logic worth a unit test moves out into one of them.
- `components/` is grouped by the section of the editor a component renders, with `ui/` for
  widgets no section owns. A section of one component stays beside `CardEditor`.

`apps/docs/` is the learner site, published to GitHub Pages: what the app is and how to use it,
for the classmate in § What the editor says. Its pages are Markdown in `src/content/docs/`, and a
page becomes `.mdx` only to use a Starlight component, such as Steps. The pictures `pnpm showcase`
writes are in `src/assets/showcase/`. A picture of Anki's own windows, which `just anki-screens`
writes, and a picture taken by hand go in `src/assets/`, in a folder named for its page.
Developers read the README instead.

### Comments

Prefer self-documenting code: a good name beats a comment explaining a bad one. What survives
that is worth a great deal, because it is what the code cannot say — a security invariant, a
subtle edge case, a quirk of Anki or of the Wiktionary data. Write those, and give them the room
they need.

The test is whether a reader could recover the fact from the code, the types, or the test name.
If not, write it. If so, the comment is a second copy of something that will drift.

- **Put it on the thing it explains** — the line, or the file header when it holds across the
  file. Not in a doc comment one level up.
- **Do not narrate the design of a function whose signature already shows it.** The shape to
  avoid is a summary line, a blank `*`, then a paragraph of rationale. Keep the summary; drop
  the paragraph.
- **Do not restate the test name above the test**, and skip prose that only reassures the
  reader.

### Docs

Our worry is not too few docs; it is docs that quietly stop being true.

- **A decision that one file enacts is documented on that file**, in a comment. Ask which file
  someone would have to edit to reverse the decision, and put the reasoning there.
- **The README covers what someone runs**, not how the build is wired.
- **Say it once, and briefly.** Never restate in prose what the code already states — no
  schemas, file trees or config values. Name the file that holds the fact instead.
- **Docs carry intent; code carries mechanism.** If a refactor that changes no behaviour would
  force you to edit a doc, that doc is describing mechanism — fix the doc.
- **Record rejected alternatives as one-liners** (`*Rejected: X because Y.*`), but only when
  someone is likely to relitigate the decision. **Mark anything unresolved `**Open:**`** so it
  is greppable.

### Testing philosophy

- We deeply value tests to make it easier for us to maintain and extend the tool. Whenever
  adding new functionality, you should generally add tests.
- Keep tests fast and independent. Put the logic worth testing in pure functions, and test
  server code through a fake AnkiConnect client, a fake `ClaudeMessages` and a mocked `fetch`.
- Don't re-test something that already carries its own guarantee — the standard library, a
  dependency, or a leaf module with its own exhaustive tests. Test the integration point
  instead: does *this* code call it correctly and handle the edges it exposes.
- **Fixtures are real data**: Anki notes as AnkiConnect returned them, and JSONL lines copied
  from the dictionary. Never invent one. A state that needs what a learner typed or renamed in
  Anki is a sandbox scenario's `edit` or `rename` of a real note, not a made-up fixture.
- Prefer `toEqual` over `toMatchObject`: a full equality check catches an unexpected field a
  partial match would silently let through. Fall back to a partial match only when the full
  value is noisy or irrelevant to what the test is checking.
- Cover the edge cases the source code actually branches on — empty/null/boundary inputs, error
  paths — not just the happy path.
- **The top-level `describe` names the subject**: the exported symbol or the component. **A
  nested `describe` names the situation**, so the path reads as a sentence. Never spell the
  group into the test title; two levels is the working depth.

## What the editor says

The editor is for a classmate in a Hebrew class who may never have used Anki, and who will make
their hundredth card with the same screen as their first. Every message, label and piece of help
follows these rules, and so does every page of the site.

- **Write for the classmate.** Use no word someone new to Anki wouldn't know, unless the message
  teaches it: not AnkiConnect, `mod`, a route, a status code, a file path or an environment
  variable. Hebrew-learning terms such as niqqud, binyan and root are fine, since a class uses
  them.
- **Write plain sentences.** One idea per sentence, in the active voice, with a named subject:
  you, Claude, Anki or Wiktionary. Lead with the point. Avoid chains of commas, stacked colons and
  clauses tacked on at the end. Read it aloud, and if you would say it differently, write that. A
  label or a status may be a fragment, like "Not in the deck yet.", but an instruction may not.
- **Name what a pronoun points at.** A message is read alone, so "it", "this" and "that" open
  no message and never stand for something only the screen shows. Name the word, the field or
  the button instead: "Wiktionary has no entry for כלב", not "Wiktionary doesn't have it".
- **Give each thing one name**, the same everywhere, and name a control by its exact label in
  curly quotes, so a label never reads as part of the sentence: The “Use these” button takes only
  the meanings you check. Quote a deck, field or menu named in Anki the same way. A
  word is what the learner makes, even a phrase, and a card is what Anki quizzes them on. "Note"
  never appears, since a newcomer doesn't know a note makes several cards, and calling the note a
  card would mislead a power user. The dictionary is Wiktionary, the name on its link. The app is
  the card helper, the name on its tab, since Anki has editors of its own. "Editor" is the code's
  name only.
- **Say what happened, then what to do.** A message that leaves the learner stuck names the next
  step. An error the learner can do nothing about is the app's bug. It says so, and offers Copy
  details for them to paste to whoever pointed them at the app.
- **Say each state once, where it applies**: app-wide state in the header, a field's state at the
  field.
- **Stay quiet when things are fine.** A normal state takes little room or none. A message earns
  its room by changing what the learner does next, and text on every card must still be worth
  reading on the hundredth.
- **Guidance is a one-line summary, with the rest folded under it**, for everyone, every time.
  `PrepositionHelp.svelte`'s `<details>` is the pattern. The summary is enough on its own to fill
  the field, and the fold doesn't repeat it. A field whose label already says enough gets no
  summary. Only guidance folds: every section shows on every card.
- **Claude being off is an offer, not a fault**: one quiet line in the header, saying what Claude
  would do for a card and roughly what it costs.

## PRs and sizing changes

- We squash-merge PRs, so a PR can have as many commits as you want; it is the atomic unit of
  change.
- Keep PRs as small and focused as feasible. Smaller PRs are easier to review, easier to
  understand later, and better for `git bisect`.
- Use "prefactor" PRs where you can: they refactor the code in anticipation of a feature without
  adding it yet.

## Off limits

- Do not touch CI unless that is the task.
- Do not change the guardrails in `.claude/settings.json` unless that is the task.
- Do not commit secrets or anything from `data/`.
