"""The add-on's answers to the page's requests under `/api/`, as `apps/editor/src/lib/server/api.ts`
lists them. It knows nothing of how a request arrives. The cases in `tests/contract/` hold it to
what the Node server answers.
"""

import json
from dataclasses import dataclass
from http import HTTPStatus

from anki.collection import Collection

from . import ankiconnect


@dataclass(frozen=True)
class ApiResponse:
    status: HTTPStatus
    # Sent as JSON.
    body: object


def answer_api_request(collection: Collection, method: str, path: str, body: bytes) -> ApiResponse:
    match method, path:
        case "POST", "/api/anki/read":
            return _answer_anki_read(collection, body)
        # No key can be set yet.
        case "GET", "/api/claude/access":
            return ApiResponse(HTTPStatus.OK, {"kind": "noKey"})
        case _:
            return _error_response(HTTPStatus.NOT_FOUND, "Not found")


# The reply is AnkiConnect's envelope, so a refusal is its `error` rather than an HTTP error.
def _answer_anki_read(collection: Collection, body: bytes) -> ApiResponse:
    try:
        request = json.loads(body)
    except ValueError:
        request = None
    match request:
        case {"action": str(action), **rest} if rest.keys() <= {"params"}:
            pass
        case _:
            return _error_response(HTTPStatus.BAD_REQUEST, "The body must be { action, params }")
    if action not in ankiconnect.READ_ACTIONS:
        return _error_response(
            HTTPStatus.FORBIDDEN, f"{action} is not a read this app may ask Anki for"
        )

    try:
        result = ankiconnect.run_action(
            collection, ankiconnect.READ_ACTIONS, action, rest.get("params")
        )
    # AnkiConnect reports any failure in `error`, such as a search Anki can't parse.
    except Exception as error:
        return ApiResponse(HTTPStatus.OK, {"result": None, "error": str(error)})
    return ApiResponse(HTTPStatus.OK, {"result": result, "error": None})


def _error_response(status: HTTPStatus, message: str) -> ApiResponse:
    return ApiResponse(status, {"message": message})
