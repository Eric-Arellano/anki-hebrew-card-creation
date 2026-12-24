import json
import re
from pathlib import Path

import pytest
from anki.collection import Collection, OpChanges

from hebrew_editor import bridge
from hebrew_editor.api import AddonFiles


class Page:
    """The page's end of the bridge, and what it and Anki hear."""

    def __init__(self, collection: Collection) -> None:
        self.collection = collection
        self.replies: dict[str, dict] = {}
        self.changes: list[OpChanges] = []

    def send(self, message: str) -> None:
        bridge.answer_message(
            self.collection,
            # No message here reaches the add-on's own files.
            AddonFiles(user_files=Path("/nonexistent")),
            message,
            run_script=self._run_script,
            on_change=self.changes.append,
        )

    def ask(self, method: str, path: str, body: str = "") -> None:
        """Send a request whose id is its path."""
        self.send(json.dumps({"id": path, "method": method, "path": path, "body": body}))

    def _run_script(self, script: str) -> None:
        call = re.fullmatch(r"receiveAnkiReply\((.*)\)", script)
        assert call is not None
        request_id, reply = json.loads(f"[{call[1]}]")
        self.replies[request_id] = reply


@pytest.fixture
def page(collection: Collection) -> Page:
    return Page(collection)


def test_answer_message_answers_a_read_with_its_hebrew_intact(page: Page) -> None:
    body = json.dumps({"action": "findNotes", "params": {"query": "Word:כלב"}}, ensure_ascii=False)
    page.ask("POST", "/api/anki/read", body)

    found = list(page.collection.find_notes("Word:כלב"))
    assert len(found) == 1
    assert page.replies == {
        "/api/anki/read": {"status": 200, "body": {"result": found, "error": None}}
    }
    assert page.changes == []


def test_answer_message_tells_what_adding_a_note_changed(page: Page) -> None:
    page.ask(
        "POST",
        "/api/anki/notes",
        json.dumps({"fields": {"Word": "דג"}, "allowDuplicate": False}),
    )

    assert page.replies["/api/anki/notes"]["status"] == 200
    [changes] = page.changes
    assert changes.note


@pytest.mark.parametrize(
    "message", ["domDone", "{}", '{"id": "a", "method": "GET", "path": "/", "body": 1}']
)
def test_answer_message_ignores_what_it_cannot_read(page: Page, message: str) -> None:
    page.send(message)

    assert page.replies == {}
