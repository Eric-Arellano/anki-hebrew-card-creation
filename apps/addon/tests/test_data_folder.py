from pathlib import Path

from hebrew_editor.claude_key import read_key
from hebrew_editor.dev_anki.data_folder import ADDON_FOLDER, install_addon, set_claude_key


def test_the_key_set_for_the_dev_anki_survives_the_next_install(tmp_path: Path) -> None:
    install_addon(tmp_path, with_build=False)
    set_claude_key(tmp_path, "sk-ant-key")

    install_addon(tmp_path, with_build=False)

    assert read_key(tmp_path / "addons21" / ADDON_FOLDER / "user_files") == "sk-ant-key"
