from collections.abc import Callable
from dataclasses import dataclass
from http import HTTPStatus

from anki.collection import OpChanges


@dataclass(frozen=True)
class ApiResponse:
    status: HTTPStatus
    # Sent as JSON.
    body: object
    # What the request changed in the collection, which Anki's own windows must hear of.
    changes: OpChanges | None = None


class ApiError(Exception):
    """The request is refused, with a message the page shows."""

    def __init__(self, status: HTTPStatus, message: str) -> None:
        super().__init__(message)
        self.status = status
        self.message = message


def answer_or_refusal(answer: Callable[[], ApiResponse]) -> ApiResponse:
    """What `answer` returns, or the response that tells the page why it refused."""
    try:
        return answer()
    except ApiError as error:
        return ApiResponse(error.status, {"message": error.message})
