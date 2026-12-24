"""`just anki` and `just anki-dev`: open the second Anki. Its folder outlives it, so cards made
there are still there the next time. Delete the folder to start over."""

import os
import sys

from hebrew_editor.dev_anki.data_folder import install_addon, make_data_folder
from hebrew_editor.dev_anki.dev_server import dev_server, load_editor_from
from hebrew_editor.sandbox.collection import REPO_ROOT

DATA_FOLDER = REPO_ROOT / "apps" / "addon" / ".anki"
# As `pnpm build-index` leaves it.
DICTIONARY_INDEX = REPO_ROOT / "data" / "hebrew.sqlite"


def main() -> None:
    try:
        if sys.argv[1:] == ["--dev-server"]:
            with dev_server() as url:
                run_anki(url)
        else:
            run_anki()
    except (FileNotFoundError, ChildProcessError) as error:
        sys.exit(str(error))


def run_anki(dev_server_url: str | None = None) -> None:
    # Anki hands a launch to a copy already running under the same key, which would be my real one.
    # Keyed by the folder, so each worktree can run its own. `aqt` reads this as it is imported.
    os.environ["ANKI_SINGLE_INSTANCE_KEY"] = f"hebrew-card-helper-{DATA_FOLDER}"
    import aqt

    if not DATA_FOLDER.exists():
        make_data_folder(DATA_FOLDER)
    install_addon(
        DATA_FOLDER,
        with_build=dev_server_url is None,
        dictionary_index=DICTIONARY_INDEX if DICTIONARY_INDEX.exists() else None,
    )
    if dev_server_url is not None:
        aqt.gui_hooks.main_window_did_init.append(lambda: load_editor_from(dev_server_url))
    sys.argv = ["anki", "-b", str(DATA_FOLDER)]
    aqt.run()


if __name__ == "__main__":
    main()
