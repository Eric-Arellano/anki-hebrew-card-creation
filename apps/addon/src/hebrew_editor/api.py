"""The add-on's answers to the page's requests under `/api/`, as `apps/editor/src/lib/server/api.ts`
lists them, and to the ones for the draft, which only the add-on keeps. It knows nothing of how a
request arrives. The cases in `tests/contract/` hold it to what the Node server answers.
"""

import json
import re
from collections.abc import Callable
from dataclasses import dataclass
from http import HTTPStatus
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from anki.collection import Collection

from . import ankiconnect, dictionary, forvo, writes
from .api_response import ApiError, ApiResponse, FileBody
from .draft import draft_file, read_draft, write_draft

NOTE_PATH = re.compile(r"/api/anki/notes/([^/]+)")


@dataclass(frozen=True)
class ReadOnlyFiles:
    """What `answer_without_collection` reads."""

    dictionary_index: Path
    # The learner's folder, which is never written to.
    downloads: Path


def needs_collection(path: str) -> bool:
    """Whether `path` is for `answer_with_collection`, which must run on Anki's main thread. Any
    other is for `answer_without_collection`, which may block and so must run off it."""
    return not path.startswith(("/api/dictionary/", "/api/forvo/"))


def answer_with_collection(
    collection: Collection, user_files: Path, method: str, path: str, body: bytes
) -> ApiResponse:
    """`user_files` is the add-on's folder of that name, which its updates leave alone."""
    return _or_refusal(lambda: _route_with_collection(collection, user_files, method, path, body))


def answer_without_collection(
    files: ReadOnlyFiles, method: str, path_and_query: str, body: bytes
) -> ApiResponse:
    return _or_refusal(lambda: _route_without_collection(files, method, path_and_query, body))


def _or_refusal(answer: Callable[[], ApiResponse]) -> ApiResponse:
    try:
        return answer()
    except ApiError as error:
        details = {} if error.details is None else {"details": error.details}
        return ApiResponse(error.status, {"message": error.message, **details})


def _route_without_collection(
    files: ReadOnlyFiles, method: str, path_and_query: str, body: bytes
) -> ApiResponse:
    url = urlsplit(path_and_query)
    match method, url.path:
        case "POST", "/api/dictionary/entries":
            reply = dictionary.query_entries(files.dictionary_index, _parse_json(body))
            return ApiResponse(HTTPStatus.OK, reply)
        case "GET", "/api/forvo/downloads":
            return ApiResponse(HTTPStatus.OK, forvo.list_downloads(files.downloads))
        case "GET", "/api/forvo/downloads/file":
            filename = parse_qs(url.query).get("filename", [None])[0]
            if filename is None:
                raise ApiError(HTTPStatus.BAD_REQUEST, "filename is required")
            content = forvo.read_download(files.downloads, filename)
            return ApiResponse(HTTPStatus.OK, FileBody(content, "audio/mpeg"))
    raise ApiError(HTTPStatus.NOT_FOUND, "Not found")


def _route_with_collection(
    collection: Collection, user_files: Path, method: str, path: str, body: bytes
) -> ApiResponse:
    match method, path:
        case "POST", "/api/anki/read":
            return _answer_anki_read(collection, _parse_json(body))
        case "POST", "/api/anki/notes":
            return writes.add_note(collection, _parse_json(body))
        case "POST", "/api/anki/media":
            return writes.store_media(collection, _parse_json(body))
        case "GET", "/api/draft":
            return ApiResponse(HTTPStatus.OK, read_draft(draft_file(user_files, collection)))
        case "POST", "/api/draft":
            write_draft(draft_file(user_files, collection), _parse_draft(body))
            return ApiResponse(HTTPStatus.OK, None)
        # No key can be set yet.
        case "GET", "/api/claude/access":
            return ApiResponse(HTTPStatus.OK, {"kind": "noKey"})
    note_path = NOTE_PATH.fullmatch(path)
    if method == "POST" and note_path is not None:
        return writes.save_note(collection, note_path[1], _parse_json(body))
    raise ApiError(HTTPStatus.NOT_FOUND, "Not found")


# Text that isn't JSON is `None`, which every write and read refuses as the wrong shape.
def _parse_json(body: bytes) -> object:
    try:
        return json.loads(body)
    except ValueError:
        return None


# Refused rather than read as `None`, which would drop the last draft.
def _parse_draft(body: bytes) -> object:
    try:
        return json.loads(body)
    except ValueError:
        raise ApiError(HTTPStatus.BAD_REQUEST, "The body must be JSON") from None


# The reply is AnkiConnect's envelope, so a refusal is its `error` rather than an HTTP error.
def _answer_anki_read(collection: Collection, request: object) -> ApiResponse:
    match request:
        case {"action": str(action), **rest} if rest.keys() <= {"params"}:
            pass
        case _:
            raise ApiError(HTTPStatus.BAD_REQUEST, "The body must be { action, params }")
    if action not in ankiconnect.READ_ACTIONS:
        raise ApiError(HTTPStatus.FORBIDDEN, f"{action} is not a read this app may ask Anki for")

    try:
        result = ankiconnect.run_action(
            collection, ankiconnect.READ_ACTIONS, action, rest.get("params")
        )
    # AnkiConnect reports any failure in `error`, such as a search Anki can't parse.
    except Exception as error:
        return ApiResponse(HTTPStatus.OK, {"result": None, "error": str(error)})
    return ApiResponse(HTTPStatus.OK, {"result": result, "error": None})
