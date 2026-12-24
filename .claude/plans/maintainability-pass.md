# Maintainability pass on the TypeScript, after the meanings revamp and the site

## Context

The meanings revamp and the learner site moved a lot of code. This pass keeps the TypeScript and
Svelte healthy before more features land. Python is left alone.

The structure held up. Every import boundary in `AGENTS.md` holds, and the names are good. What's
left is two of the prompts, which tell Claude things that aren't true of the note, or that don't
apply to it.

## Decisions

- **A prompt change is graded before and after**, by the graders in `apps/editor/evals/claude/`. Both
  PRs change the check's prompt, so the run after PR 1 is also the one before PR 2.
- **A prompt holds nothing about another part of speech.** A line for one part of speech is a piece of
  its own, added only for that one, as the verb rules in `ai/check.ts` are. An example that every
  part of speech reads is fine where the rule is about them all.
- **A test takes a dictionary entry from the lookup**, through `realEntry` in
  `packages/dictionary/src/testing/real-entries.ts`, and changes it only where no real entry has the
  case. `fixture-candidates.ts` beside it lists the entries to choose from.
- **A file is split by subject, not by length.** `prefill.ts`, `ai/verb-meanings.ts` in `card`, and
  `source.ts` are long, but each does one thing.
- **The Word section stays in `CardEditor`**, as decided on 2026-12-14. Its pick still feeds
  Meanings, Grammar and Hints, so as a component it would mostly pass props through.
- **A Svelte file's header comment goes above every import, with a blank line after it.** Without the
  blank line, Biome takes the header for the next import's own comment and moves the two together.
  Write one only for what the code can't say.
- **Open:** whether to drop two rules in `packages/dictionary/src/source.ts` that no entry in the
  dictionary reaches, so no test on real data can check them. `asTemplateSpells` takes the longest of
  several spellings that fit a form, and never finds more than one. `isFormEntry` reads the second
  argument of a `head` template alone, and no other template's ever ends in "form".
- Considered, not done:
  - **Sharing the row pairing in `ExamplesInput` and `MeaningsInput`.** There are two copies of about
    ten lines, and `pairRows` already holds the hard part.
  - **Sharing the tests' `fetch` guard**, which `anki`, `claude` and the editor each have. The
    `tests/` package would need vitest as a dependency.
  - **Tidying `launch-agent.ts`, `self-update.ts` and the rest of `server/`.** "Retire the Node
    server" in `anki-addon.md` deletes them.
  - **One plain-text guard for Claude's output.** The two differ on `&` on purpose, as the last pass
    found.

## PR 1: Tell Claude's check where Meanings come from

The prompt in `apps/editor/src/lib/ai/check.ts` says the learner "wrote the Meanings in their own
words". That is no longer true of Wiktionary's definitions, or of Claude's wording, so Claude may
judge either as the learner's mistake.

- Say that a meaning may be the learner's, Wiktionary's or Claude's.
- Add eval cases for clean notes whose Meanings are Wiktionary's definitions as they stand.
- Run `pnpm eval check` before and after, once I've said yes to the cost.

## PR 2: Leave other parts of speech out of the check and suggestions prompts

A noun's prompt still carries lines that only a verb or another part of speech needs.

- In `ai/check.ts`, every note reads about the טוֹב after a noun and the past after a verb, and that
  its Gender and Binyan may be wrong. Send each only for a part of speech that has it.
- In `ai/suggest.ts`, every word reads that a second sentence may use it "as the subject rather than
  the object, or with an infinitive after it". Give each part of speech its own, beside `OTHER_FORMS`.
- The Production context rules take their examples from a verb and a noun. Keep an example only if it
  helps a word of any part of speech.
- Test that a noun's prompt names no binyan or infinitive.
- Run `pnpm eval check` and `pnpm eval suggest` before and after, once I've said yes to the cost.

## Verification

- For each PR, run `pnpm lint && pnpm check && pnpm test`.
- Ask before a billed `pnpm eval` run. A grader's own tests in `apps/editor/evals/` cost nothing.
