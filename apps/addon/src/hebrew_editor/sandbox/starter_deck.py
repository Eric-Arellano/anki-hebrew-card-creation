"""`just rebuild-starter-deck`: rewrites `starter-deck/Hebrew.apkg` with the card templates and
Styling of `pnpm snapshot-note-type`, so the deck learners import matches the snapshot. The notes,
fields and presets stay as the deck holds them."""

import argparse
import tempfile
from pathlib import Path

from anki.collection import Collection, DeckIdLimit, ExportAnkiPackageOptions
from anki.models import NotetypeDict

from hebrew_editor.sandbox.collection import (
    DECK,
    NOTE_TYPE,
    REPO_ROOT,
    STARTER_DECK,
    import_package,
)

SNAPSHOT = REPO_ROOT / "packages" / "anki" / "src" / "note-type"


def snapshot_part(file: str) -> str:
    # `newline=""`, since the snapshot is a byte-exact copy of what Anki stores.
    return (SNAPSHOT / file).read_text(encoding="utf-8", newline="")


def apply_snapshot(collection: Collection) -> None:
    note_type = _note_type(collection)
    card_types = {template["name"] for template in note_type["tmpls"]}
    snapshot_card_types = {
        path.name.removesuffix(".front.html") for path in SNAPSHOT.glob("*.front.html")
    }
    # Adding or removing a card type changes the schema, which makes Anki ask the learner for a
    # full sync, so the deck only ever gains one by hand.
    if card_types != snapshot_card_types:
        raise ValueError(
            f"{NOTE_TYPE}'s card types {sorted(card_types)} aren't the snapshot's "
            f"{sorted(snapshot_card_types)}. Add or remove the card type in Anki by hand."
        )
    for template in note_type["tmpls"]:
        template["qfmt"] = snapshot_part(f"{template['name']}.front.html")
        template["afmt"] = snapshot_part(f"{template['name']}.back.html")
    note_type["css"] = snapshot_part("styling.css")
    # Also makes the cards a template now has text for, like the Listening card of a note with no
    # recording once Listening speaks the word.
    collection.models.update_dict(note_type)


def rebuild(package: Path, out: Path) -> None:
    with tempfile.TemporaryDirectory() as folder:
        collection = Collection(str(Path(folder) / "collection.anki2"))
        try:
            import_package(collection, package)
            deck_id = collection.decks.id_for_name(DECK)
            if deck_id is None:
                raise ValueError(f"{package.name} has no deck {DECK}")
            apply_snapshot(collection)
            # A card the new templates made goes where its Deck Override sends it, but the import
            # left each override naming a deck of the exporting collection, so Anki falls back to
            # Default. Only Listening gains cards that way, and its override is `Hebrew`.
            collection.set_deck(
                collection.find_cards(f'"note:{NOTE_TYPE}" -"deck:{DECK}"'), deck_id
            )
            # As File > Export would write it with presets on, scheduling and media off, and
            # "Support older Anki versions" on. The Deck Override stays as the import left it,
            # since no import keeps it.
            collection.export_anki_package(
                out_path=str(out),
                options=ExportAnkiPackageOptions(
                    with_scheduling=False, with_deck_configs=True, with_media=False, legacy=True
                ),
                limit=DeckIdLimit(deck_id),
            )
        finally:
            collection.close()


def _note_type(collection: Collection) -> NotetypeDict:
    note_type = collection.models.by_name(NOTE_TYPE)
    if note_type is None:
        raise ValueError(f"the collection has no note type {NOTE_TYPE}")
    return note_type


def main() -> None:
    argparse.ArgumentParser(prog="rebuild-starter-deck", description=__doc__).parse_args()
    rebuild(STARTER_DECK, STARTER_DECK)
    print(f"Rebuilt {STARTER_DECK.relative_to(REPO_ROOT)} from the snapshot.")


if __name__ == "__main__":
    main()
