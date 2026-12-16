# A Spanish add-on, from the same codebase as Hebrew

> **Draft idea, not a commitment.** This captures one conversation, scoped lightly on purpose.
> Nothing here starts until `anki-addon.md`, `anki-setup-and-template-sync.md` and
> `learner-onboarding.md` have landed, and the PRs below are a rough cut to redo then.

## Context

Three friends of mine are learning Spanish. They are AI-proficient and could adapt the app, but
they won't. They would use it if installing it were as easy as the Hebrew add-on will be.

Some of the app carries over to Spanish:
- the editor itself: Wiktionary lookup, the deck check, media, Claude's examples and hints, and
  adding a card with one click;
- gender, drilled through agreement on the Production card ("el/la + bueno/buena"), since
  exceptions like *la mano* and *el día* are what learners miss;
- a verb's meanings each carrying a preposition (*pensar en*, *soñar con*);
- Unusual variants, for irregular forms (*tener → tengo*);
- Listening.

Some of it doesn't carry over: niqqud, the homograph picker, root, binyan, the pairing of
infinitive and past tense, and right-to-left text. Spanish is spelled the way it sounds, so the
Reading card becomes plain recognition. For Spanish, the app is a good editor with a few smart
drills, not a deck that drills what Hebrew learners forget. Shared Spanish decks are also
plentiful, so the bar is higher.

## Decisions

- **One codebase, and one add-on per language.** Each add-on bundles only its own index, so a
  learner downloads a small file and makes no language choice at Set up. The `aqt` code is shared,
  so a fix to it covers both add-ons. Shipping it twice is my cost, not theirs.
  *Rejected: one add-on with several languages, because it bundles every index or downloads one,
  and adds a choice to the first screen.*
- **Curated languages only: ones I can check.** *Rejected: a generic any-language add-on, because
  it keeps only the language-neutral layer that many AnkiWeb add-ons already offer, and filling
  grammar for a language I can't read breaks "never guess" and real fixtures.* A plain
  fallback language (word, meanings, examples, media) could come later as one more module.
- **A language seam, built only once Spanish's cards are designed.** Each language supplies its
  text rules, note type, templates, starter deck, parts of speech with their inputs and checks,
  index builder, Claude prompts and field help. Everything else is shared. The test of the seam:
  Spanish arrives as a new package and a build target, with no `if (language === …)` in shared
  code.
- **Hebrew changes no behaviour** in the prefactor PRs.

## PR 1: Move Hebrew's note type behind a language

- `packages/anki/src/note-type.ts`'s deck, note type and fields become what the Hebrew language
  supplies, and so do the templates and starter deck.

## PR 2: Move Hebrew's parts of speech and checks behind a language

- `packages/card/`'s `parts-of-speech/`, `checks/` and the `CardInputs` union come from the
  language rather than from imports of `@anki-hebrew/hebrew`.

## PR 3: Move Hebrew's prompts, field help and index builder behind a language

- The Claude prompts, `field-help.ts` and the Hebrew parts of `packages/dictionary/`.

## PR 4: Build an add-on per language

- The packaging script from `anki-addon.md`'s "Packaging, licensing and the first AnkiWeb release"
  takes a language and names the add-on, its menu item and its bundled index for it.

## PR 5: The Spanish language package

- The note type and cards designed under "Before any code", with nouns, verbs and their
  prepositions, adjectives, and the plain parts of speech.
- Fixtures copied from the real kaikki.org Spanish extract.

## PR 6: The Spanish index

- Built from kaikki.org's Spanish JSONL, which is far larger than the Hebrew one, so streamed as
  the hard rules require.

## PR 7: The first Spanish release

- To my three friends from GitHub Releases, then AnkiWeb.

## Verification

- After each prefactor PR, the Hebrew add-on behaves exactly as before:
  `pnpm lint && pnpm check && pnpm test`, `pnpm test:screenshots` with no changed images, and
  `just lint && just check && just test`.
- The Spanish add-on runs in the sandbox with a Spanish starter deck.
- A friend makes a first card without my help.

## Before any code

1. Ask my friends what they forget most: gender, irregular verbs, prepositions, or just
   vocabulary. If the answer is just vocabulary, a shared deck may be enough and this plan stops.
2. Design the Spanish note type and cards by hand in Anki, and give my friends a starter deck.
   See which cards they actually study before building the editor for them.

## Open

- **Open:** whether the Spanish index fits in an add-on at a reasonable size, or needs trimming.
- **Open:** what to name the add-ons and the repo once it isn't only Hebrew.
- **Open:** whether the Reading card stays in Spanish at all, or Listening and Production suffice.
