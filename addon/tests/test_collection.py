import json

from anki.collection import Collection

from hebrew_editor.sandbox.collection import REPO_ROOT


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
