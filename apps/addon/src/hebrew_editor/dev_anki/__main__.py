"""`just anki`: opens the second Anki. Its folder outlives it, so cards made there are still there
the next time. Delete the folder to start over."""

import os
import sys

from hebrew_editor.dev_anki.data_folder import install_addon, make_data_folder
from hebrew_editor.sandbox.collection import REPO_ROOT

DATA_FOLDER = REPO_ROOT / "apps" / "addon" / ".anki"


def main() -> None:
    # Anki hands a launch to a copy already running under the same key, which would be my real one.
    # Keyed by the folder, so each worktree can run its own. `aqt` reads this as it is imported.
    os.environ["ANKI_SINGLE_INSTANCE_KEY"] = f"hebrew-card-helper-{DATA_FOLDER}"
    import aqt

    if not DATA_FOLDER.exists():
        make_data_folder(DATA_FOLDER)
    try:
        install_addon(DATA_FOLDER, "hebrew_editor")
    except FileNotFoundError as error:
        sys.exit(str(error))
    sys.argv = ["anki", "-b", str(DATA_FOLDER)]
    aqt.run()


if __name__ == "__main__":
    main()
