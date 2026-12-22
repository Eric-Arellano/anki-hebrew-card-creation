import inspect
import json
import mimetypes
import re
import shutil
from collections import deque
from collections.abc import Callable
from dataclasses import dataclass
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import cast
from urllib.parse import parse_qs, unquote, urlsplit

from anki.collection import Collection
from anki.notes import NoteId

from hebrew_editor import ankiconnect
from hebrew_editor.sandbox.cards import MEDIA_PATH, card_page
from hebrew_editor.sandbox.claude import NOTHING_QUEUED, ClaudeReply, read_reply
from hebrew_editor.sandbox.collection import (
    REPO_ROOT,
    TONE,
    NoteEdit,
    Renames,
    edit_notes,
    rename,
    seed_notes,
    starter_collection,
)

# A scenario is `tests/scenarios/<name>.json`. Its `notes` lists `notesInfo` fixtures in
# `tests/fixtures/anki/`, whose notes join the starter deck's. Its `claude` lists the replies from
# `tests/fixtures/claude/` that Claude's requests get, in order. Its `forvo` names the recordings
# the Forvo folder holds, each the tone in `tests/fixtures/media/`. Its `edit` types into notes'
# fields, each `{"id": ..., "fields": {...}}` as `updateNoteFields` takes it, and its `rename`
# renames decks, note types and the fields of the `Hebrew` note type, each `{"old": "new"}` under
# `decks`, `noteTypes` or `fields`. Both do what a learner may in Anki, to real notes, so a state
# that needs a learner's own typing is reached without a fixture no Anki returned. Its
# `description` says what state it reaches.
SCENARIOS = REPO_ROOT / "tests" / "scenarios"

# The allowlist. It is also spelled out in AGENTS.md, typed in `packages/anki/src/client.ts` and
# enforced on Bash by `.claude/hooks/anki-guard.sh`: change all four together. An action missing
# here is refused, as the guard would refuse it.
ACTIONS: dict[str, Callable[..., object]] = {
    "version": ankiconnect.version,
    "deckNames": ankiconnect.deck_names,
    "modelNames": ankiconnect.model_names,
    "modelFieldNames": ankiconnect.model_field_names,
    "modelFieldDescriptions": ankiconnect.model_field_descriptions,
    "modelTemplates": ankiconnect.model_templates,
    "modelStyling": ankiconnect.model_styling,
    "findNotes": ankiconnect.find_notes,
    "notesInfo": ankiconnect.notes_info,
    "addNote": ankiconnect.add_note,
    "updateNoteFields": ankiconnect.update_note_fields,
    "storeMediaFile": ankiconnect.store_media_file,
    "retrieveMediaFile": ankiconnect.retrieve_media_file,
}


def answer(collection: Collection, body: bytes) -> dict[str, object]:
    """AnkiConnect's reply to a request, which reports any failure in `error`."""
    try:
        return {"result": _perform(collection, json.loads(body)), "error": None}
    except Exception as error:
        return {"result": None, "error": str(error)}


def _perform(collection: Collection, request: object) -> object:
    if not isinstance(request, dict):
        raise ankiconnect.Refusal("the request must be a JSON object")
    if request.get("version") != 6:
        raise ankiconnect.Refusal("the sandbox speaks only version 6 of AnkiConnect")
    action = request.get("action")
    if action not in ACTIONS:
        raise ankiconnect.Refusal(f"{action} is not on the allowlist in AGENTS.md")
    params = request.get("params") or {}
    if not isinstance(params, dict):
        raise ankiconnect.Refusal("params must be an object")

    perform = ACTIONS[action]
    # Stricter than AnkiConnect, which ignores a param it doesn't know. That is what refuses
    # `storeMediaFile`'s `url` and `path`.
    try:
        bound = inspect.signature(perform).bind(collection, **params)
    except TypeError as error:
        raise ankiconnect.Refusal(f"{action}: {error}") from None
    return perform(*bound.args, **bound.kwargs)


@dataclass(frozen=True)
class Scenario:
    """What a scenario sets beside the notes it seeds."""

    claude_replies: list[ClaudeReply]
    forvo_downloads: list[str]


STARTER_DECK_ALONE = Scenario(claude_replies=[], forvo_downloads=[])


class Sandbox:
    """A collection in a folder of its own, Claude's replies to come, and a Forvo folder, all of
    which a reset replaces."""

    def __init__(self, scenario: str | None = None) -> None:
        # The editor reads the Forvo folder from its start, so the folder outlives each reset.
        # The sandbox makes it, rather than being handed one, because a reset empties it.
        self._forvo_folder = TemporaryDirectory(prefix="forvo-downloads-")
        self.forvo_downloads = Path(self._forvo_folder.name)
        self._folder, self.collection, loaded = _open(scenario)
        self._apply(loaded)

    def reset(self, scenario: str | None = None) -> None:
        # Opened first, so a scenario that fails to load leaves the sandbox as it was.
        folder, collection, loaded = _open(scenario)
        self._close_collection()
        self._folder, self.collection = folder, collection
        self._apply(loaded)

    def next_claude_reply(self) -> ClaudeReply:
        return self.claude_replies.popleft() if self.claude_replies else NOTHING_QUEUED

    def close(self) -> None:
        self._close_collection()
        self._forvo_folder.cleanup()

    def _apply(self, scenario: Scenario) -> None:
        self.claude_replies = deque(scenario.claude_replies)
        for path in self.forvo_downloads.iterdir():
            path.unlink()
        for filename in scenario.forvo_downloads:
            shutil.copyfile(TONE, self.forvo_downloads / filename)

    def _close_collection(self) -> None:
        self.collection.close()
        self._folder.cleanup()


def _open(scenario: str | None) -> tuple[TemporaryDirectory[str], Collection, Scenario]:
    folder = TemporaryDirectory(prefix="anki-sandbox-")
    collection = starter_collection(Path(folder.name))
    try:
        loaded = STARTER_DECK_ALONE if scenario is None else load_scenario(collection, scenario)
    except Exception:
        collection.close()
        folder.cleanup()
        raise
    return folder, collection, loaded


def load_scenario(collection: Collection, name: str) -> Scenario:
    """Seed the scenario's notes, and return the rest of what it sets."""
    if not re.fullmatch(r"[a-z0-9-]+", name):
        raise ValueError(f"a scenario's name is lowercase words and dashes, not {name!r}")
    path = SCENARIOS / f"{name}.json"
    if not path.is_file():
        raise ValueError(f"tests/scenarios/ has no scenario {name}")
    scenario = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(scenario, dict):
        raise ValueError(f"scenario {name} is not a JSON object")
    unknown_keys = scenario.keys() - {"description", "notes", "claude", "forvo", "edit", "rename"}
    if unknown_keys:
        raise ValueError(f"scenario {name} has unknown keys {sorted(unknown_keys)}")
    loaded = Scenario(
        claude_replies=[read_reply(entry) for entry in scenario.get("claude", [])],
        forvo_downloads=[_forvo_download(filename) for filename in scenario.get("forvo", [])],
    )
    edits = [_note_edit(entry) for entry in scenario.get("edit", [])]
    renames = _renames(scenario.get("rename", {}))
    for fixture in scenario.get("notes", []):
        seed_notes(collection, fixture)
    # After seeding, so an edit can change a fixture's note. Renames come last, since fixtures and
    # edits name the deck, the note type and its fields as the starter deck has them.
    edit_notes(collection, edits)
    rename(collection, renames)
    return loaded


def _note_edit(entry: object) -> NoteEdit:
    if not isinstance(entry, dict) or entry.keys() != {"id", "fields"}:
        raise ValueError(f'an edit is {{"id": ..., "fields": ...}}, not {entry!r}')
    note_id, fields = entry["id"], entry["fields"]
    if not isinstance(note_id, int) or not isinstance(fields, dict):
        raise ValueError(f"an edit's id is a number and its fields an object, not {entry!r}")
    if not all(isinstance(text, str) for pair in fields.items() for text in pair):
        raise ValueError(f"an edit's fields are each a name and its text, not {fields!r}")
    return NoteEdit(NoteId(note_id), fields)


def _renames(entry: object) -> Renames:
    if not isinstance(entry, dict) or not entry.keys() <= {"decks", "noteTypes", "fields"}:
        raise ValueError(f"a rename holds only decks, noteTypes and fields, not {entry!r}")
    for names in entry.values():
        if not isinstance(names, dict) or not all(
            isinstance(name, str) for pair in names.items() for name in pair
        ):
            raise ValueError(f'a rename is {{"old name": "new name"}}, not {names!r}')
    return Renames(
        decks=entry.get("decks", {}),
        note_types=entry.get("noteTypes", {}),
        fields=entry.get("fields", {}),
    )


def _forvo_download(filename: object) -> str:
    if not isinstance(filename, str) or Path(filename).name != filename:
        raise ValueError(f"a Forvo download is a file name, not {filename!r}")
    return filename


# Not `ThreadingHTTPServer`: one request at a time, because a collection is not safe to share
# between threads.
class SandboxServer(HTTPServer):
    """AnkiConnect's protocol at `/`, Claude's replies at `/v1/messages`, a reset to a scenario at
    `/sandbox/reset`, and a card as the reviewer shows it at `/sandbox/card`."""

    def __init__(self, sandbox: Sandbox, port: int = 0) -> None:
        super().__init__(("127.0.0.1", port), _Handler)
        self.sandbox = sandbox


class _Handler(BaseHTTPRequestHandler):
    # Only a failed request is logged: `pnpm sandbox` shares the terminal with `vite dev`, and
    # the editor sends several requests a keystroke.
    def log_request(self, code: int | str = "-", size: int | str = "-") -> None:
        if isinstance(code, HTTPStatus | int) and code >= HTTPStatus.BAD_REQUEST:
            super().log_request(code, size)

    @property
    def _sandbox(self) -> Sandbox:
        return cast(SandboxServer, self.server).sandbox

    def do_POST(self) -> None:
        body = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        # The SDK asks for `/v1/messages?beta=true`.
        match urlsplit(self.path).path:
            case "/":
                # AnkiConnect answers a refusal with a 200 too.
                self._reply(HTTPStatus.OK, answer(self._sandbox.collection, body))
            # The request is not read: the reply is the next one queued, whatever was asked.
            case "/v1/messages":
                reply = self._sandbox.next_claude_reply()
                self._send(reply.status, reply.body)
            case "/sandbox/reset":
                self._reset(body)
            case _:
                self._reply(HTTPStatus.NOT_FOUND, {"error": f"no route {self.path}"})

    def do_GET(self) -> None:
        url = urlsplit(self.path)
        if url.path == "/sandbox/card":
            self._card(parse_qs(url.query))
        elif url.path.startswith(MEDIA_PATH):
            self._media(unquote(url.path.removeprefix(MEDIA_PATH)))
        else:
            self._reply(HTTPStatus.NOT_FOUND, {"error": f"no route {self.path}"})

    # `?word=<word>&card=<card type>&side=front|back`, and `typed=` for what the learner typed.
    def _card(self, query: dict[str, list[str]]) -> None:
        try:
            word, card_type, side = (query.get(key, [""])[0] for key in ("word", "card", "side"))
            if side != "front" and side != "back":
                raise ValueError("side is front or back")
            page = card_page(
                self._sandbox.collection,
                word,
                card_type,
                side,
                query.get("typed", [""])[0],
            )
        except ValueError as error:
            self._reply(HTTPStatus.BAD_REQUEST, {"error": str(error)})
            return
        self._send(HTTPStatus.OK, page.encode(), "text/html; charset=utf-8")

    def _media(self, filename: str) -> None:
        folder = Path(self._sandbox.collection.media.dir())
        # A name alone, so a request never reads outside the media folder.
        path = folder / filename
        if Path(filename).name != filename or not path.is_file():
            self._reply(HTTPStatus.NOT_FOUND, {"error": f"no media file {filename}"})
            return
        content_type = mimetypes.guess_type(filename)[0] or "application/octet-stream"
        self._send(HTTPStatus.OK, path.read_bytes(), content_type)

    def _reset(self, body: bytes) -> None:
        try:
            request = json.loads(body or b"{}")
            if not isinstance(request, dict):
                raise ValueError("the body must be a JSON object")
            scenario = request.get("scenario")
            if scenario is not None and not isinstance(scenario, str):
                raise ValueError("scenario must be a name, or null for the starter deck alone")
            self._sandbox.reset(scenario)
        # An `OSError` is a fixture the scenario names that isn't there.
        except (ValueError, OSError) as error:
            self._reply(HTTPStatus.BAD_REQUEST, {"error": str(error)})
            return
        self._reply(HTTPStatus.OK, {"scenario": scenario})

    def _reply(self, status: HTTPStatus, body: dict[str, object]) -> None:
        self._send(status, json.dumps(body).encode())

    def _send(
        self, status: HTTPStatus, body: bytes, content_type: str = "application/json"
    ) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        # The SDK retries a 429 or a 5xx, which here would only take the next reply in the queue.
        self.send_header("x-should-retry", "false")
        self.end_headers()
        self.wfile.write(body)
