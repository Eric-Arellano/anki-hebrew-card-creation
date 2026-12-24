"""The page's requests as they arrive over Anki's bridge, which `apps/editor/src/lib/api/bridge.ts`
sends, and the answers it waits for."""

import base64
import json
import logging
from collections.abc import Callable
from concurrent.futures import Future
from http import HTTPStatus

from anki.collection import Collection, OpChanges

from . import api
from .api_response import ApiResponse, FileBody, answer_or_refusal

logger = logging.getLogger(__name__)

# Runs the first on another thread, then calls the second on this one.
type RunInBackground = Callable[
    [Callable[[], ApiResponse], Callable[[Future[ApiResponse]], None]], None
]


def answer_message(
    collection: Collection,
    files: api.AddonFiles,
    message: str,
    *,
    run_in_background: RunInBackground,
    run_script: Callable[[str], None],
    on_change: Callable[[OpChanges], None],
) -> None:
    """Answer `message`, the JSON of a request's id, method, path and body, by having the page run a
    script. That happens before this returns, unless the answer runs in the background. `on_change`
    hears what the request changed in the collection, if anything."""
    try:
        request = json.loads(message)
        request_id, method, path = request["id"], request["method"], request["path"]
        body = request["body"].encode()
    # Without an id, no request is waiting for an answer.
    except Exception:
        logger.exception("Failed to read the page's message")
        return

    def reply(answer: Callable[[], ApiResponse]) -> None:
        # The page would wait for good if this raised.
        try:
            response = answer_or_refusal(answer)
            if response.changes is not None:
                on_change(response.changes)
            script = _reply_script(request_id, response)
        except Exception:
            logger.exception("Failed to answer the page")
            error = ApiResponse(HTTPStatus.INTERNAL_SERVER_ERROR, {"message": "Internal Error"})
            script = _reply_script(request_id, error)
        run_script(script)

    match api.route(files, method, path, body):
        case api.OnMainThread(answer_from):
            reply(lambda: answer_from(collection))
        case api.InBackground(answer):
            run_in_background(answer, lambda done: reply(done.result))


def _reply_script(request_id: str, response: ApiResponse) -> str:
    if isinstance(response.body, FileBody):
        content = base64.b64encode(response.body.content).decode("ascii")
        payload = {"base64": content, "type": response.body.content_type}
    else:
        payload = {"body": response.body}
    reply = {"status": response.status, **payload}
    return f"receiveAnkiReply({json.dumps(request_id)}, {json.dumps(reply)})"
