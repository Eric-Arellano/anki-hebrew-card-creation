import shutil
from pathlib import Path

import hebrew_editor
from hebrew_editor.claude_key import save_key
from hebrew_editor.dictionary import INDEX_FILENAME
from hebrew_editor.sandbox.collection import REPO_ROOT, starter_collection

PACKAGE = Path(hebrew_editor.__file__).parent
EDITOR = REPO_ROOT / "apps" / "editor"
EDITOR_BUILD = EDITOR / "build"
# Run from this checkout alone, and never shipped in the add-on.
DEV_ONLY = {"sandbox", "anki_screens", "dev_anki"}
# AnkiWeb names an add-on's folder for its number. It can't be `hebrew_editor` here: this process
# has already imported a package of that name, so Anki would take that one and never start the
# add-on.
ADDON_FOLDER = "1234567890"


def make_data_folder(base: Path) -> None:
    """A folder for `anki -b`, whose one profile holds the starter deck."""
    # Imported here, because importing `aqt` settles which Anki a launch would join, and the caller
    # chooses that first.
    from aqt.profiles import ProfileManager

    base.mkdir(parents=True)
    # Without these, Anki's first start stops at a dialog that asks for a language, and each start
    # asks AnkiWeb for updates.
    profiles = ProfileManager(base)
    profiles.setupMeta()
    # First, because Anki names the profile it makes in this language.
    profiles.setLang("en_US")
    profile = profiles.profiles()[0]
    profiles.load(profile)
    profiles.set_update_check(False)
    profiles.set_check_for_addon_updates(False)
    profiles.save()

    profile_folder = base / profile
    profile_folder.mkdir(exist_ok=True)
    starter_collection(profile_folder).close()


def install_addon(
    base: Path, *, with_build: bool = True, dictionary_index: Path | None = None
) -> None:
    """Put a copy of the add-on, with the built editor, in the data folder's add-ons. Without
    `dictionary_index`, the add-on can't look words up."""
    if with_build and not (EDITOR_BUILD / "index.html").is_file():
        raise FileNotFoundError("There is no built editor yet. Run `pnpm build` first.")
    addon = _addon_path(base)
    if addon.exists():
        _remove_last_install(addon)
    shutil.copytree(
        PACKAGE,
        addon,
        ignore=shutil.ignore_patterns("__pycache__", *DEV_ONLY),
        dirs_exist_ok=True,
    )
    if with_build:
        shutil.copytree(EDITOR_BUILD, addon / "web")
    if dictionary_index is not None:
        shutil.copyfile(dictionary_index, addon / INDEX_FILENAME)


def set_claude_key(base: Path, key: str) -> None:
    """Give the installed add-on `key`, as its key dialog would."""
    save_key(_addon_path(base) / "user_files", key)


def _addon_path(base: Path) -> Path:
    return base / "addons21" / ADDON_FOLDER


# Anki's own update keeps `user_files/` too.
def _remove_last_install(addon: Path) -> None:
    for path in addon.iterdir():
        if path.name == "user_files":
            continue
        if path.is_dir():
            shutil.rmtree(path)
        else:
            path.unlink()
