"""The last step of `just package`, which first builds the editor and the index this zips."""

import sys

from hebrew_editor.dev_anki.data_folder import DICTIONARY_INDEX
from hebrew_editor.packaging.addon_file import write_addon_file
from hebrew_editor.packaging.dictionary_source import require_source
from hebrew_editor.sandbox.collection import REPO_ROOT

DICTIONARY = REPO_ROOT / "data" / "kaikki.org-dictionary-Hebrew.jsonl"
# Without the version, so a link to the latest release's file never changes.
ADDON_FILE = REPO_ROOT / "apps" / "addon" / "dist" / "hebrew-card-helper.ankiaddon"


def main() -> None:
    [version] = sys.argv[1:]
    try:
        require_source(DICTIONARY)
    except ValueError as error:
        sys.exit(str(error))
    write_addon_file(ADDON_FILE, version=version, dictionary_index=DICTIONARY_INDEX)
    print(f"Wrote {ADDON_FILE.relative_to(REPO_ROOT)}")


if __name__ == "__main__":
    main()
