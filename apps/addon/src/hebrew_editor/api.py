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
class Answer:
    status: HTTPStatus
    # Sent as JSON.
    body: object


def answer(collection: Collection, method: str, path: str, body: bytes) -> Answer:
    match method, path:
        case "POST", "/api/anki/read":
            return _read(collection, body)
        # No key can be set yet.
        case "GET", "/api/claude/access":
            return Answer(HTTPStatus.OK, {"kind": "noKey"})
        case _:
            return _error(HTTPStatus.NOT_FOUND, "Not found")


# The reply is AnkiConnect's envelope, so a refusal is its `error` rather than an HTTP error.
def _read(collection: Collection, body: bytes) -> Answer:
    try:
        request = json.loads(body)
    except ValueError:
        request = None
    match request:
        case {"action": str(action), **rest} if rest.keys() <= {"params"}:
            pass
        case _:
            return _error(HTTPStatus.BAD_REQUEST, "The body must be { action, params }")
    if action not in ankiconnect.READ_ACTIONS:
        return _error(HTTPStatus.FORBIDDEN, f"{action} is not a read this app may ask Anki for")

    try:
        result = ankiconnect.perform(
            collection, ankiconnect.READ_ACTIONS, action, rest.get("params")
        )
    # AnkiConnect reports any failure in `error`, such as a search Anki can't parse.
    except Exception as error:
        return Answer(HTTPStatus.OK, {"result": None, "error": str(error)})
    return Answer(HTTPStatus.OK, {"result": result, "error": None})


def _error(status: HTTPStatus, message: str) -> Answer:
    return Answer(status, {"message": message})
