"""The page's requests as they arrive over Anki's bridge, which `apps/editor/src/lib/api/bridge.ts`
sends, and the answers it waits for."""

import json
import logging
from collections.abc import Callable
from http import HTTPStatus

from anki.collection import Collection, OpChanges

from . import api
from .api_response import ApiResponse, answer_or_refusal

logger = logging.getLogger(__name__)


def answer_message(
    collection: Collection,
    files: api.AddonFiles,
    message: str,
    *,
    run_script: Callable[[str], None],
    on_change: Callable[[OpChanges], None],
) -> None:
    """Answer `message`, the JSON of a request's id, method, path and body, by having the page run a
    script. `on_change` hears what the request changed in the collection, if anything."""
    try:
        request = json.loads(message)
        request_id, method, path = request["id"], request["method"], request["path"]
        body = request["body"].encode()
    # Without an id, no request is waiting for an answer.
    except Exception:
        logger.exception("Failed to read the page's message")
        return

    # The page would wait for good if this raised.
    try:
        response = answer_or_refusal(
            lambda: api.route(files, method, path, body).answer(collection)
        )
        if response.changes is not None:
            on_change(response.changes)
        script = _reply_script(request_id, response)
    except Exception:
        logger.exception("Failed to answer the page")
        error = ApiResponse(HTTPStatus.INTERNAL_SERVER_ERROR, {"message": "Internal Error"})
        script = _reply_script(request_id, error)
    run_script(script)


def _reply_script(request_id: str, response: ApiResponse) -> str:
    reply = {"status": response.status, "body": response.body}
    return f"receiveAnkiReply({json.dumps(request_id)}, {json.dumps(reply)})"
