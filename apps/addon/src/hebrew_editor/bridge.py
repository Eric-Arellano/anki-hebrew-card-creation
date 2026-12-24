"""The page's requests as they arrive over Anki's bridge, which `apps/editor/src/lib/api/bridge.ts`
sends."""

import json
import logging
from collections.abc import Callable
from http import HTTPStatus
from pathlib import Path
from typing import TypedDict

from anki.collection import Collection, OpChanges

from . import api

logger = logging.getLogger(__name__)


class BridgeReply(TypedDict):
    status: int
    body: object


def answer_message(
    collection: Collection,
    user_files: Path,
    message: str,
    on_change: Callable[[OpChanges], None],
) -> BridgeReply:
    """The answer to `message`, the JSON of a request's method, path and body. `on_change` hears
    what the request changed in the collection, if anything."""
    # The bridge sends nothing back when this raises, which would leave the page waiting for good.
    try:
        request = json.loads(message)
        response = api.answer_api_request(
            collection, user_files, request["method"], request["path"], request["body"].encode()
        )
        if response.changes is not None:
            on_change(response.changes)
    except Exception:
        logger.exception("Failed to answer the page")
        return {"status": HTTPStatus.INTERNAL_SERVER_ERROR, "body": {"message": "Internal Error"}}
    return {"status": response.status, "body": response.body}
