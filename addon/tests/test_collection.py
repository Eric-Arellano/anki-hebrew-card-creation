import json

import pytest
from anki.collection import Collection
from anki.notes import NoteId

from hebrew_editor.sandbox.collection import REPO_ROOT, saved_notes, seed_notes


def test_starter_collection_holds_the_starter_deck(collection: Collection) -> None:
    field_names = json.loads(
        (REPO_ROOT / "tests/fixtures/anki/model-field-names-hebrew.json").read_text()
    )
    note_type = collection.models.by_name("Hebrew")
    assert note_type is not None
    # The starter deck orders the fields its own way.
    assert sorted(field["name"] for field in note_type["flds"]) == sorted(field_names)

    note_ids = collection.find_notes('"deck:Hebrew" "note:Hebrew"')
    assert sorted(collection.get_note(note_id)["Word"] for note_id in note_ids) == [
        "גדול",
        "כלב",
        "ללכת",
    ]


def test_seed_notes_replaces_the_starter_decks_copy_of_a_note(collection: Collection) -> None:
    [saved] = saved_notes("notes-info-lalechet.json")

    assert seed_notes(collection, "notes-info-lalechet.json") == [saved["noteId"]]

    assert collection.find_notes('"Word:ללכת"') == [saved["noteId"]]
    assert dict(collection.get_note(NoteId(saved["noteId"])).items()) == {
        name: field["value"] for name, field in saved["fields"].items()
    }


def test_seed_notes_adds_a_note_the_starter_deck_lacks(collection: Collection) -> None:
    saved = saved_notes("notes-info-bayit.json")

    note_ids = seed_notes(collection, "notes-info-bayit.json")

    assert sorted(collection.find_notes('"note:Hebrew" "Word:*בית*"')) == sorted(note_ids)
    assert dict(collection.get_note(note_ids[0]).items()) == {
        # The fixture predates this field.
        "Answer pointed": "",
        **{name: field["value"] for name, field in saved[0]["fields"].items()},
    }


def test_seed_notes_refuses_a_field_the_note_type_lacks(collection: Collection) -> None:
    note_type = collection.models.by_name("Hebrew")
    assert note_type is not None
    collection.models.rename_field(
        note_type, collection.models.field_map(note_type)["Notes"][1], "Comments"
    )
    collection.models.update_dict(note_type)

    with pytest.raises(ValueError, match=r"Hebrew has no field \['Notes'\]"):
        seed_notes(collection, "notes-info-bayit.json")
