from collections.abc import Iterator
from pathlib import Path

import pytest
from anki.collection import Collection

from hebrew_editor.sandbox.collection import starter_collection


@pytest.fixture
def collection(tmp_path: Path) -> Iterator[Collection]:
    collection = starter_collection(tmp_path)
    yield collection
    collection.close()
