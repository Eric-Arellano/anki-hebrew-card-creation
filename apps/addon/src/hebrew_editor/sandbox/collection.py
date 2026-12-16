import json
import re
import shutil
from dataclasses import dataclass, field
from pathlib import Path

from anki.collection import Collection, ImportAnkiPackageOptions, ImportAnkiPackageRequest
from anki.errors import NotFoundError
from anki.notes import NoteId

from hebrew_editor.ankiconnect import NoteInfo

# From src/hebrew_editor/sandbox/ up to the repo, which an editable install leaves in place.
REPO_ROOT = Path(__file__).resolve().parents[5]
STARTER_DECK = REPO_ROOT / "starter-deck" / "Hebrew.apkg"
ANKI_FIXTURES = REPO_ROOT / "tests" / "fixtures" / "anki"
# A picture for each a fixture note names, under that name, and a tone for every recording. They
# stand in for mine, which aren't ours to publish: its README says where each comes from.
MEDIA_FIXTURES = REPO_ROOT / "tests" / "fixtures" / "media"
TONE = MEDIA_FIXTURES / "tone.mp3"
SOUND_TAG = re.compile(r"\[sound:([^\]]+)\]")
# The deck the editor adds to, `DECK` in `packages/anki/src/note-type.ts`. A card still goes where
# its template's deck override sends it.
DECK = "Hebrew"
# The note type the editor adds with, `NOTE_TYPE` in the same file.
NOTE_TYPE = "Hebrew"


def starter_collection(folder: Path) -> Collection:
    """A new collection in `folder`, holding what the starter deck brings and every picture
    fixture."""
    # Anki gives the imported decks new IDs, but the note type's deck overrides keep naming the old
    # ones, so a card added afterwards lands in Default. A learner who imports the deck gets the
    # same.
    collection = Collection(str(folder / "collection.anki2"))
    import_package(collection, STARTER_DECK)
    # All of them, whatever the scenario seeds: a file no note names changes nothing on screen.
    # Copied rather than passed to `write_data`, which lowercases the name. A note names
    # `Porcupine-fish-Diodon-hystox.jpg` as my Mac's case-insensitive folder kept it, and on Linux
    # the lowercased file would leave that note's image broken.
    media_folder = Path(collection.media.dir())
    for path in picture_fixtures():
        shutil.copyfile(path, media_folder / path.name)
    return collection


def import_package(collection: Collection, package: Path) -> None:
    collection.import_anki_package(
        ImportAnkiPackageRequest(
            package_path=str(package),
            # With their presets, as when a learner imports the deck.
            options=ImportAnkiPackageOptions(with_deck_configs=True),
        )
    )


def picture_fixtures() -> list[Path]:
    not_pictures = {MEDIA_FIXTURES / "README.md", TONE}
    return sorted(path for path in MEDIA_FIXTURES.iterdir() if path not in not_pictures)


def seed_notes(collection: Collection, fixture: str) -> list[NoteId]:
    """Put the notes of a `notesInfo` fixture in `tests/fixtures/anki/` into the collection."""
    return [_seed_note(collection, fixture, saved) for saved in saved_notes(fixture)]


def saved_notes(fixture: str) -> list[NoteInfo]:
    return json.loads((ANKI_FIXTURES / fixture).read_text())


def _seed_note(collection: Collection, fixture: str, saved: NoteInfo) -> NoteId:
    note_type = collection.models.by_name(saved["modelName"])
    if note_type is None:
        raise ValueError(f"{fixture}: the collection has no note type {saved['modelName']}")

    # The starter deck's notes are mine, exported with their IDs, so a fixture of one is the same
    # note as my Anki holds it. It replaces the starter deck's copy, since my Anki never holds two.
    try:
        note = collection.get_note(NoteId(saved["noteId"]))
    except NotFoundError:
        note = collection.new_note(note_type)
    if note.mid != note_type["id"]:
        raise ValueError(f"{fixture}: note {saved['noteId']} has another note type here")

    field_names = note.keys()
    unknown_fields = saved["fields"].keys() - set(field_names)
    if unknown_fields:
        raise ValueError(f"{fixture}: {saved['modelName']} has no field {sorted(unknown_fields)}")
    # A field the fixture predates stays blank.
    for name in field_names:
        note[name] = saved["fields"][name]["value"] if name in saved["fields"] else ""
    note.tags = saved["tags"]
    # Copied for the same reason `starter_collection` copies the pictures.
    for filename in SOUND_TAG.findall(" ".join(note.values())):
        shutil.copyfile(TONE, Path(collection.media.dir()) / filename)

    if note.id:
        collection.update_note(note)
        return note.id
    deck_id = collection.decks.id_for_name(DECK)
    if deck_id is None:
        raise ValueError(f"the collection has no deck {DECK}")
    collection.add_note(note, deck_id)
    return note.id


@dataclass(frozen=True)
class NoteEdit:
    """What a learner typed into a note's fields in Anki, as `updateNoteFields` takes it."""

    id: NoteId
    fields: dict[str, str]


def edit_notes(collection: Collection, edits: list[NoteEdit]) -> None:
    """Write each edit's fields into its note, as a learner may in Anki's own editor."""
    for edit in edits:
        try:
            note = collection.get_note(edit.id)
        except NotFoundError:
            raise ValueError(f"the collection has no note {edit.id}") from None
        unknown_fields = edit.fields.keys() - set(note.keys())
        if unknown_fields:
            raise ValueError(f"note {edit.id} has no field {sorted(unknown_fields)}")
        for name, value in edit.fields.items():
            note[name] = value
        collection.update_note(note)


@dataclass(frozen=True)
class Renames:
    """Each old name to its new one: of decks, of note types, and of the fields of `NOTE_TYPE`."""

    decks: dict[str, str] = field(default_factory=dict)
    note_types: dict[str, str] = field(default_factory=dict)
    fields: dict[str, str] = field(default_factory=dict)


def rename(collection: Collection, renames: Renames) -> None:
    """Rename what a learner may rename in Anki, which the editor then can't find."""
    # Fields first, while the note type still has the name they are looked up by.
    if renames.fields:
        note_type = collection.models.by_name(NOTE_TYPE)
        if note_type is None:
            raise ValueError(f"the collection has no note type {NOTE_TYPE}")
        by_name = collection.models.field_map(note_type)
        for old, new in renames.fields.items():
            if old not in by_name:
                raise ValueError(f"{NOTE_TYPE} has no field {old}")
            collection.models.rename_field(note_type, by_name[old][1], new)
        collection.models.update_dict(note_type)
    for old, new in renames.note_types.items():
        note_type = collection.models.by_name(old)
        if note_type is None:
            raise ValueError(f"the collection has no note type {old}")
        note_type["name"] = new
        collection.models.update_dict(note_type)
    for old, new in renames.decks.items():
        deck_id = collection.decks.id_for_name(old)
        if deck_id is None:
            raise ValueError(f"the collection has no deck {old}")
        collection.decks.rename(deck_id, new)
