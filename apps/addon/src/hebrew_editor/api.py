"""The add-on's answers to the page's requests under `/api/`, as `apps/editor/src/lib/server/api.ts`
lists them. It knows nothing of how a request arrives. The cases in `tests/contract/` hold it to
what the Node server answers.
"""

import json
import re
from http import HTTPStatus

from anki.collection import Collection

from . import ankiconnect, writes
from .api_response import ApiError, ApiResponse

NOTE_PATH = re.compile(r"/api/anki/notes/([^/]+)")


def answer_api_request(collection: Collection, method: str, path: str, body: bytes) -> ApiResponse:
    try:
        return _route(collection, method, path, body)
    except ApiError as error:
        return ApiResponse(error.status, {"message": error.message})


def _route(collection: Collection, method: str, path: str, body: bytes) -> ApiResponse:
    match method, path:
        case "POST", "/api/anki/read":
            return _answer_anki_read(collection, _parse_json(body))
        case "POST", "/api/anki/notes":
            return writes.add_note(collection, _parse_json(body))
        case "POST", "/api/anki/media":
            return writes.store_media(collection, _parse_json(body))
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
