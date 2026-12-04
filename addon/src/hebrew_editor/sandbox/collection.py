from pathlib import Path

from anki.collection import Collection, ImportAnkiPackageOptions, ImportAnkiPackageRequest

# From src/hebrew_editor/sandbox/ up to the repo, which an editable install leaves in place.
REPO_ROOT = Path(__file__).resolve().parents[4]
STARTER_DECK = REPO_ROOT / "starter-deck" / "Hebrew.apkg"


def starter_collection(folder: Path) -> Collection:
    """A new collection in `folder`, holding what the starter deck brings."""
    collection = Collection(str(folder / "collection.anki2"))
    collection.import_anki_package(
        ImportAnkiPackageRequest(
            package_path=str(STARTER_DECK),
            # With their presets, as when a learner imports the deck.
            options=ImportAnkiPackageOptions(with_deck_configs=True),
        )
    )
    return collection
