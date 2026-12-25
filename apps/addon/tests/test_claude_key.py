import stat
import sys
from pathlib import Path

import pytest

from hebrew_editor.claude_key import claude_access, keep_key, read_key, remove_key


def test_a_key_is_kept_until_it_is_replaced_or_removed(tmp_path: Path) -> None:
    user_files = tmp_path / "user_files"
    assert read_key(user_files) is None
    assert claude_access(user_files) == {"kind": "noKey"}

    keep_key(user_files, "sk-ant-first")
    keep_key(user_files, "sk-ant-second")
    assert read_key(user_files) == "sk-ant-second"
    assert claude_access(user_files) == {"kind": "ready"}
    assert [file.name for file in user_files.iterdir()] == ["claude-key"]

    remove_key(user_files)
    remove_key(user_files)
    assert read_key(user_files) is None


@pytest.mark.skipif(sys.platform == "win32", reason="Windows has no such modes")
def test_only_the_learners_account_may_read_the_key(tmp_path: Path) -> None:
    keep_key(tmp_path, "sk-ant-key")

    assert stat.S_IMODE((tmp_path / "claude-key").stat().st_mode) == 0o600


@pytest.mark.parametrize(
    ("text", "key"),
    [("sk-ant-key\n", "sk-ant-key"), ("", None), ("sk-ant\nkey", None), ("מפתח", None)],
)
def test_read_key_answers_only_what_could_be_a_key(
    tmp_path: Path, text: str, key: str | None
) -> None:
    (tmp_path / "claude-key").write_text(text, encoding="utf-8")

    assert read_key(tmp_path) == key
