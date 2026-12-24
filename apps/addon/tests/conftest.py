import shutil
import subprocess
from collections.abc import Iterator
from pathlib import Path

import pytest
from anki.collection import Collection

from hebrew_editor.sandbox.collection import REPO_ROOT, starter_collection


@pytest.fixture
def collection(tmp_path: Path) -> Iterator[Collection]:
    collection = starter_collection(tmp_path)
    yield collection
    collection.close()


@pytest.fixture(scope="session")
def dictionary_index(tmp_path_factory: pytest.TempPathFactory) -> Path:
    """The index of the fixture dictionary, which only the TypeScript can build."""
    dictionary = REPO_ROOT / "tests" / "fixtures" / "kaikki" / "hebrew.jsonl"
    index = tmp_path_factory.mktemp("dictionary") / "hebrew.sqlite"
    node = shutil.which("node")
    assert node is not None
    script = """
      import { buildIndex } from './src/build.ts';
      const [source, index] = process.argv.slice(1);
      await buildIndex({ source, index });
    """
    subprocess.run(
        [node, "--input-type=module", "--eval", script, dictionary, index],
        cwd=REPO_ROOT / "packages" / "dictionary",
        check=True,
    )
    return index
