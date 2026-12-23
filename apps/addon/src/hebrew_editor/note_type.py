"""The deck and note type the editor makes cards for, from `packages/anki/src/note-type.ts`."""

import json
from pathlib import Path

# `note-type.test.ts` writes the JSON from `note-type.ts`, and fails once the two differ.
_NOTE_TYPE = json.loads((Path(__file__).parent / "note-type.json").read_text(encoding="utf-8"))

DECK: str = _NOTE_TYPE["deck"]
NOTE_TYPE: str = _NOTE_TYPE["noteType"]
TAGS: list[str] = _NOTE_TYPE["tags"]
FIELD_NAMES: list[str] = _NOTE_TYPE["fieldNames"]
