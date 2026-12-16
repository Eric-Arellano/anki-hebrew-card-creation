Replies from the Anthropic API, saved as the SDK's `beta.messages.create` returned them:

- `suggest-sefer.json`: the suggestions for סֵפֶר, “book”, with its homographs from the fixture
  dictionary, captured on 2026-11-13.
- `check-kelev-planted.json`: the check of the כלב note from `tests/fixtures/anki/`, with a
  Production context that names the word, an example with feminine adjectives, and a wrong note
  planted in it, captured on 2026-11-14.
- `verb-meanings-lishmor.json`: the meanings for לִשְׁמֹר with the line “to keep, guard” and its
  Wiktionary definitions, which Claude split into “to keep” את and “to guard, look after” על,
  captured on 2026-11-26.

Error bodies, as the API answered with them:

- `spend-limit-reached.json`: the 400 for an organization at the monthly spend limit it set,
  captured on 2026-11-29.
- `spend-cap-reached.json`: the 429 for an organization past its tier's monthly cap, copied from
  [Anthropic's rate limits docs](https://platform.claude.com/docs/en/api/rate-limits#reaching-your-spend-cap)
  on 2026-11-29, since reaching it for real takes the tier's whole monthly spend.
- `invalid-api-key.json`: the 401 for an API key Anthropic refuses, captured on 2026-12-15 with a
  made-up key.
