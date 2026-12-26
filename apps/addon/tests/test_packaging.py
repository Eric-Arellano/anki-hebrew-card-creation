import pytest

from hebrew_editor.packaging.dictionary_source import require_source
from hebrew_editor.sandbox.collection import REPO_ROOT


def test_require_source_refuses_another_dictionary() -> None:
    another = REPO_ROOT / "tests" / "fixtures" / "kaikki" / "hebrew.jsonl"

    with pytest.raises(ValueError, match="isn't the dictionary"):
        require_source(another)
