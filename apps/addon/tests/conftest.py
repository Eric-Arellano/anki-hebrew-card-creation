import shutil
import subprocess
from collections.abc import Callable, Iterator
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
def run_in_dictionary_package() -> Callable[..., str]:
    """Runs a script in `packages/dictionary` with these arguments, and returns what it prints.
    Arguments are ASCII, since Windows would pass Hebrew on in another encoding."""
    node = shutil.which("node")
    assert node is not None

    def run(script: str, *arguments: str | Path) -> str:
        return subprocess.run(
            [node, "--input-type=module", "--eval", script, *arguments],
            cwd=REPO_ROOT / "packages" / "dictionary",
            check=True,
            stdout=subprocess.PIPE,
            encoding="utf-8",
        ).stdout

    return run


@pytest.fixture(scope="session")
def dictionary_index(
    tmp_path_factory: pytest.TempPathFactory, run_in_dictionary_package: Callable[..., str]
) -> Path:
    """The index of the fixture dictionary, which only the TypeScript can build."""
    dictionary = REPO_ROOT / "tests" / "fixtures" / "kaikki" / "hebrew.jsonl"
    index = tmp_path_factory.mktemp("dictionary") / "hebrew.sqlite"
    script = """
      import { buildIndex } from './src/build.ts';
      const [source, index] = process.argv.slice(1);
      await buildIndex({ source, index });
    """
    run_in_dictionary_package(script, dictionary, index)
    return index
