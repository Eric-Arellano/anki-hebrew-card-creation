from collections.abc import Callable, Iterator
from pathlib import Path

import pytest
from anki.collection import Collection

from hebrew_editor import api
from hebrew_editor.api_response import ApiResponse, answer_or_refusal
from hebrew_editor.sandbox.collection import starter_collection


@pytest.fixture
def collection(tmp_path: Path) -> Iterator[Collection]:
    collection = starter_collection(tmp_path)
    yield collection
    collection.close()


@pytest.fixture
def files(tmp_path: Path) -> api.AddonFiles:
    """None of these exist until a test puts them there."""
    return api.AddonFiles(user_files=tmp_path / "user_files")


@pytest.fixture
def ask(collection: Collection, files: api.AddonFiles) -> Callable[[str, str, bytes], ApiResponse]:
    """Answers a method, path and body."""

    def ask(method: str, path: str, body: bytes) -> ApiResponse:
        return answer_or_refusal(lambda: api.route(files, method, path, body).answer(collection))

    return ask
