---
paths:
  - "apps/addon/**"
---

# Python

`apps/addon/` is the Python half of the tool: today the sandbox Anki
(`hebrew_editor/sandbox/`), later the add-on (`.claude/plans/anki-addon.md`). `AGENTS.md`
applies here too, apart from what is specific to TypeScript and Svelte.

- **Run the tools through the root `Justfile`**, which `just` lists, from anywhere in the repo:
  `just test -k notes_info -x`. Anything else is `uv run` from `apps/addon/`. `AGENTS.md` §
  Verifying a change has the full gate.
- **ty is the typechecker. Annotate new code.**
- **Name `encoding="utf-8"` on every text read and write.** Windows defaults to another encoding,
  which garbles Hebrew.
- **What works on a collection takes a `Collection`**, never Anki's running app, so the add-on can
  hand it `mw.col` later. What only the sandbox needs, such as making a collection or serving HTTP,
  goes in `hebrew_editor/sandbox/`.
- **`anki` is pinned to the version my Anki runs.** Bump it with Anki, not on its own.
- **Tests read the repo's fixtures** (`tests/fixtures/` at the root), which are real data, and
  open a fresh collection each through the `collection` fixture in `tests/conftest.py`. Name a test
  for its subject and situation, as a sentence: `test_add_note_refuses_a_duplicate`.
