# Maintainability pass

## Context

The two verb plans (prepositions for each meaning, #118–#128, and the past beside the
infinitive, #122–#134) added a third Claude feature, Suggest meanings, and a second recording.
The three Claude features now share one naming scheme, one button and the same way of refusing
a request. What's left is in the verb's inputs: `CardInputs` nests a union inside a union for the
verb's meanings, and one of the verb component tests shadows a harness helper.

The rest held up. The last pass (#98–#108) left the layering and the tests in good shape, and
little of this pass is structural. No PR changes behaviour: a reviewer should read each as
"moved, renamed, merged or said more exactly", and nothing else.

## Decisions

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

## PR 1: One arm per part of speech in `CardInputs`, and a test helper that shadows none

- `CardInputs` in `card/inputs.ts` nests a union inside a union, so the verb's `VerbMeanings`
  and the rest's `Meanings` sit at different depths. Make it one arm per part of speech, each
  naming its own `meanings`, `root` where it has one, and its inputs. `completeInputs` becomes one
  `switch`, with the verb a case like the others rather than an early return before it.
- `CardEditor.verb-meanings.test.ts` defines its own `fillVerb(word, pointed, gloss)`, which
  shadows the harness's `fillVerb(binyan, root, past)` with a different signature. Rename it
  `typeVerb`.

## Verification

- `npm run lint && npm run check && npm test`, and `svelte-autofixer` on each Svelte file
  touched until it reports nothing. No test reaches the network, a real Anki or the real API.
- Before committing, read `git status` and the diff for secrets, absolute home paths and anything
  from `data/`.
