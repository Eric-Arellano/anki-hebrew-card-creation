# Maintainability pass

## Context

The two verb plans (prepositions for each meaning, #118–#128, and the past beside the
infinitive, #122–#134) added a third Claude feature, Suggest meanings, and a second recording.
Each was built beside the two features already there, so the code now has two names for the same
kind of function, two copies of the Claude button, and a rule the suggest route re-implements
instead of sharing, as the verb-meanings route already does. The docs that say what reaches
Anthropic don't mention the new request. One rule about reading `Audio` was written with a
narrower predicate than the two places that write it.

The rest held up. The last pass (#98–#108) left the layering and the tests in good shape, and
little of this pass is structural. Only PR 1 changes behaviour: a reviewer should read every other
PR as "moved, renamed, merged or said more exactly", and nothing else.

## Decisions

- **One name per kind of function across the three Claude features.** Each `server/ai/` module
  builds its `StructuredRequest` with a function named `…Prompt`, as `verbMeaningsPrompt` already
  is. `checkRequest` reads as a builder of the browser's `CheckRequest`, which it takes as
  input, and the check route's test has a local `checkRequest` that builds a `Request`.
- **A request's own blocker lives in `card/`, and its route refuses with it.**
  `verbMeaningsBlocker` already works this way. Suggest gets a `suggestRequestBlocker`, so the
  rule that a verb's meanings all need a preposition is written once.
- **The Claude button is one component.** `SuggestButton` and `ClaudeVerbMeanings` repeat the same
  violet button and spinner, class for class, and a fourth Claude feature would copy it again.
  The status lines underneath differ in what they say, so they stay in each component.
- Considered, not done:
  - **Moving `labeledForms` and `wordUsage` out of `parts-of-speech/forms.ts`.** The last pass put
    them there on purpose, beside the other `Forms` parser. Their import of `CardInputsDraft` is
    type-only, so it creates no runtime cycle.
  - **Renaming Suggest with Claude (`Suggestions`, `SuggestButton`, `/api/ai/suggest`) to name
    hints and examples.** The churn is wide, a route URL included, and `SUGGESTED_HINTS` already
    says what it fills.
  - **One spelling-warning component** for the pointed word (`GrammarInputs`) and the past
    (`VerbInputs`). Two copies whose messages point opposite ways read better written out.
  - **Sharing `readNote`'s `NoteInfo` → `LoadedNote` conversion with `tests/real-notes.ts`.** That
    would pull `server/` modules into the component tests, and with them the Anthropic SDK by way
    of `route-errors.ts`.
  - **Moving `verbMeaningLines` and `PREPOSITION_RULES` out of `verb-meanings.ts`.** They were
    written for that prompt, and the other two prompts quote them on purpose: "by the same rules
    the examples were written by".
  - **Splitting `card/prefill.ts` per part of speech.** It is still one switch, and the verb arm
    has settled.

## PR 1: A verb without an infinitive reads `Audio` as one recording

`draftFromNote` reads two recordings for any verb (`recordingsFrom(sounds, isVerb)` in
`card/from-note.ts`), while `stillNeeded` and `noteFields` count a past's recording only when the
binyan has an infinitive (`holdsVerbPast` in `card/inputs.ts`). So a pu'al verb whose `Audio`
names two recordings loads the second into a box the editor never shows, and the next save drops
it, with only the review's before and after to say so. That breaks the file's own rule: "a field
naming more than the note has forms for fills none".

- Build `inputs` first, then pass `holdsVerbPast(inputs)` to `recordingsFrom`, so one predicate
  decides in all three places. Rename its parameter `withVerbPast`, the name `to-note.ts` uses.
- Test in `card/from-note.test.ts`, under "for Audio naming two recordings": a pu'al verb attaches
  none.

## PR 2: The Claude features, named and guarded alike

- **Prompt builders:** `suggestionRequest` → `suggestPrompt` (`server/ai/suggest.ts`), and
  `checkRequest` → `checkPrompt` (`server/ai/check.ts`). Update their tests' `describe`s.
- **`suggestRequestBlocker(request: SuggestRequest)`** in `card/suggestions.ts` holds the request's
  own rules: the word and a meaning, then a preposition on each of a verb's meanings.
  - `suggestBlocker` takes the request and `{ edits, examples }`, and adds only the
    "examples and both hints are filled" rule. In `CardEditor.svelte`, build the request once and
    pass it to both.
  - `routes/api/ai/suggest/+server.ts` refuses with `suggestRequestBlocker({ ...body, word,
    meanings })`, after its trim and filter, as the verb-meanings route does with
    `verbMeaningsBlocker`. `CHOOSE_PREPOSITIONS` stops being exported.
  - Move the request-level cases in `card/suggestions.test.ts` under `suggestRequestBlocker`.
- **`components/ui/ClaudeButton.svelte`**: the violet button with its spinner, taking the label,
  `busy`, `disabled`, `describedBy` and `onclick`. `fields/SuggestButton.svelte` and
  `grammar/ClaudeVerbMeanings.svelte` use it. Accessible names stay the same, so the DOM tests
  shouldn't change. `save/ClaudeCheck.svelte`'s spinner isn't on a button and is styled
  differently, so it stays.
- **`prepositionLabel(choice: PrepositionChoice)`** beside `PREPOSITION_CHOICES` in
  `card/meanings.ts`: `None`, or the pointed preposition. It replaces the `OPTIONS` mapping in
  `VerbMeaningPrepositions.svelte` and the local `prepositionLabel` in `ClaudeVerbMeanings.svelte`.
- **`changesAnyMeaning(proposed)`** in `card/verb-meaning-suggestions.ts`, with a unit test.
  `ClaudeVerbMeanings.svelte` computes it twice today, as `offersChanges` and its negation
  `keepsAll`.
- After the renames, `git grep` for `suggestionRequest`, `checkRequest(` and `CHOOSE_PREPOSITIONS`
  across `src/`, `tests/` and `evals/` finds only the route test's own local helper, if anything.

## PR 3: One arm per part of speech in `CardInputs`, and a test helper that shadows none

- `CardInputs` in `card/inputs.ts` nests a union inside a union, so the verb's `VerbMeanings`
  and the rest's `Meanings` sit at different depths. Make it one arm per part of speech, each
  naming its own `meanings`, `root` where it has one, and its inputs. `completeInputs` becomes one
  `switch`, with the verb a case like the others rather than an early return before it.
- `CardEditor.verb-meanings.test.ts` defines its own `fillVerb(word, pointed, gloss)`, which
  shadows the harness's `fillVerb(binyan, root, past)` with a different signature. Rename it
  `typeVerb`.

## Verification

- Each PR: `npm run lint && npm run check && npm test`, and `svelte-autofixer` on each Svelte file
  touched until it reports nothing. No test reaches the network, a real Anki or the real API.
- PR 1: the new test fails before the change and passes after it.
- PR 2: by hand under `npm run dev`, a noun shows Suggest with Claude and a verb shows Suggest
  meanings with Claude, both as before, with the button disabled and its blocker shown until the
  inputs allow asking. Don't click either button, or Check and add, since each calls Claude.
- Before each commit, read `git status` and the diff for secrets, absolute home paths and anything
  from `data/`.
