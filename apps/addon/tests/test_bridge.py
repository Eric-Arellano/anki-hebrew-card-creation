import json

import pytest
from anki.collection import Collection

from hebrew_editor import bridge


def test_answer_message_answers_a_read_with_its_hebrew_intact(collection: Collection) -> None:
    body = json.dumps({"action": "findNotes", "params": {"query": "Word:כלב"}}, ensure_ascii=False)
    message = json.dumps({"method": "POST", "path": "/api/anki/read", "body": body})

    reply = bridge.answer_message(collection, message)

    assert reply == {
        "status": 200,
        "body": {"result": list(collection.find_notes("Word:כלב")), "error": None},
    }
    assert len(collection.find_notes("Word:כלב")) == 1


@pytest.mark.parametrize("message", ["domDone", "{}", '{"method": "GET", "path": "/", "body": 1}'])
def test_answer_message_answers_what_it_cannot_read_rather_than_raising(
    collection: Collection, message: str
) -> None:
    assert bridge.answer_message(collection, message)["status"] == 500
