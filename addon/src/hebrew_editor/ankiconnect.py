"""AnkiConnect's allowlisted actions, done on a collection the way AnkiConnect 6 does them.

Each takes the request's params as keywords, named as AnkiConnect names them. A refusal raises
with AnkiConnect's own message, because the editor's server tells some refusals apart by their
text.
"""

import base64
import unicodedata
from pathlib import Path
from typing import TypedDict

from anki.collection import Collection
from anki.errors import NotFoundError
from anki.models import NotetypeDict
from anki.notes import NoteId

# AnkiConnect names the Anki profile a note belongs to, and a collection opened outside Anki has
# none. This is the name Anki gives a first profile, which the fixtures were saved from.
PROFILE = "User 1"


class Refusal(Exception):
    """AnkiConnect would answer with this error."""


class FieldInfo(TypedDict):
    value: str
    # The field's place in its note type.
    order: int


class NoteInfo(TypedDict):
    noteId: int
    profile: str
    tags: list[str]
    fields: dict[str, FieldInfo]
    modelName: str
    # Seconds since the epoch.
    mod: int
    cards: list[int]


def version(collection: Collection) -> int:
    return 6


def deck_names(collection: Collection) -> list[str]:
    return [deck.name for deck in collection.decks.all_names_and_ids()]


def model_names(collection: Collection) -> list[str]:
    return [note_type.name for note_type in collection.models.all_names_and_ids()]


def model_field_names(collection: Collection, modelName: str) -> list[str]:
    return [field["name"] for field in _note_type(collection, modelName)["flds"]]


def model_field_descriptions(collection: Collection, modelName: str) -> list[str]:
    return [field["description"] for field in _note_type(collection, modelName)["flds"]]


def model_templates(collection: Collection, modelName: str) -> dict[str, dict[str, str]]:
    return {
        template["name"]: {"Front": template["qfmt"], "Back": template["afmt"]}
        for template in _note_type(collection, modelName)["tmpls"]
    }


def model_styling(collection: Collection, modelName: str) -> dict[str, str]:
    return {"css": _note_type(collection, modelName)["css"]}


def find_notes(collection: Collection, query: str | None = None) -> list[int]:
    return [] if query is None else list(collection.find_notes(query))


def notes_info(
    collection: Collection, notes: list[int] | None = None, query: str | None = None
) -> list[NoteInfo | dict[str, object]]:
    if query is not None:
        notes = find_notes(collection, query)
    if notes is None:
        raise Refusal('Must provide either "notes" or a "query"')
    # A note that isn't there answers `{}`, so the answers line up with the IDs asked for.
    return [_note_info(collection, note_id) or {} for note_id in notes]


def retrieve_media_file(collection: Collection, filename: str) -> str | bool:
    path = Path(collection.media.dir()) / _media_name(filename)
    if not path.is_file():
        return False
    return base64.b64encode(path.read_bytes()).decode("ascii")


# Anki stores a media file's name in NFC, and AnkiConnect normalizes a name it is given the same
# way, so pointed Hebrew whose marks come in another order still finds the file.
def _media_name(filename: str) -> str:
    return unicodedata.normalize("NFC", Path(filename).name)


def _note_type(collection: Collection, name: str) -> NotetypeDict:
    note_type = collection.models.by_name(name)
    if note_type is None:
        raise Refusal(f"model was not found: {name}")
    return note_type


def _note_info(collection: Collection, note_id: int) -> NoteInfo | None:
    try:
        note = collection.get_note(NoteId(note_id))
    except NotFoundError:
        return None
    note_type = note.note_type()
    assert note_type is not None
    return {
        "noteId": note.id,
        "profile": PROFILE,
        "tags": note.tags,
        "fields": {
            field["name"]: {"value": note.fields[order], "order": order}
            for order, field in enumerate(note_type["flds"])
        },
        "modelName": note_type["name"],
        "mod": note.mod,
        "cards": list(note.card_ids()),
    }
