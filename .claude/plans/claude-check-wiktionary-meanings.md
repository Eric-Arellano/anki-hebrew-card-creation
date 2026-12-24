# Tell Claude's check that a meaning may not be the learner's own wording

## Context

Before a card is saved, Claude checks it for mistakes, through the prompt in
`apps/editor/src/lib/ai/check.ts`. The prompt says the learner "wrote the Meanings in their own words".
That is often untrue. Wiktionary's definitions start checked, and "Improve with Claude" rewords them
for every part of speech. So Claude may judge a dictionary's wording as a learner's mistake, which is
a false alarm.

## Decisions

- **The prompt says whose words a meaning may be, not whose each one is.** The saved field doesn't
  record that, and a meaning is right or wrong whoever wrote it.
- **The rules for what counts as a mistake stay as they are.** A definition with a real problem, like a
  bare "bank", is still worth a finding.
- *Rejected: dropping the prompt's few lines about other parts of speech, like the past shown after a
  verb, from a noun's prompt. They are true, and no eval shows them causing a wrong finding.*

## PR 1: Say that a meaning may be Wiktionary's or Claude's

- In `systemPrompt`, say that a meaning may be in the learner's words, Wiktionary's or Claude's, and
  that the learner chose each one.
- Add clean notes to `apps/editor/evals/claude/check/cases.ts` whose Meanings are Wiktionary's
  definitions word for word, for a noun, a verb and an adjective. Include כלב, for its long definition.
  Put "Wiktionary's wording" in each name, so `EVAL_ONLY` can run them alone.

## Verification

- Run `pnpm lint && pnpm check && pnpm test`.
- Ask first, since each call costs money. Then run `pnpm eval check medium 2` before and after the
  prompt change. The new notes should get no findings, and no planted mistake should newly be missed.
