import json
from pathlib import Path

import pytest
from anki.collection import Collection, OpChanges

from hebrew_editor import bridge


def answer(collection: Collection, message: str) -> tuple[bridge.BridgeReply, list[OpChanges]]:
    """The reply to `message`, and what it told of having changed."""
    heard: list[OpChanges] = []
    # No message here reaches the add-on's files.
    reply = bridge.answer_message(collection, Path("/nonexistent"), message, on_change=heard.append)
    return reply, heard


def test_answer_message_answers_a_read_with_its_hebrew_intact(collection: Collection) -> None:
    body = json.dumps({"action": "findNotes", "params": {"query": "Word:כלב"}}, ensure_ascii=False)
    message = json.dumps({"method": "POST", "path": "/api/anki/read", "body": body})

    reply, heard = answer(collection, message)

    assert reply == {
        "status": 200,
        "body": {"result": list(collection.find_notes("Word:כלב")), "error": None},
    }
    assert len(collection.find_notes("Word:כלב")) == 1
    assert heard == []


def test_answer_message_tells_what_adding_a_note_changed(collection: Collection) -> None:
    body = json.dumps({"fields": {"Word": "דג"}, "allowDuplicate": False})

    reply, heard = answer(
        collection, json.dumps({"method": "POST", "path": "/api/anki/notes", "body": body})
    )

    assert reply["status"] == 200
    [changes] = heard
    assert changes.note


@pytest.mark.parametrize("message", ["domDone", "{}", '{"method": "GET", "path": "/", "body": 1}'])
def test_answer_message_answers_what_it_cannot_read_rather_than_raising(
    collection: Collection, message: str
) -> None:
    assert answer(collection, message)[0]["status"] == 500
