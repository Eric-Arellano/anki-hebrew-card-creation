"""The add-on inside Anki desktop, headless, installed as a learner's Anki holds it."""

import json
import os
import shutil
import sys
import threading
import time
from collections.abc import Callable, Iterator
from pathlib import Path
from types import ModuleType
from typing import Any

import pytest

from hebrew_editor.dev_anki.data_folder import (
    ADDON_FOLDER,
    DEV_ONLY,
    install_addon,
    make_data_folder,
)
from hebrew_editor.dev_anki.dev_server import dev_server, load_editor_from
from hebrew_editor.packaging.addon_file import PACKAGE_NAME, write_addon_file
from hebrew_editor.sandbox.collection import MEDIA_FIXTURES, TONE

TIMEOUT_SECONDS = 30
# Where the word is typed.
FIRST_FIELD = "document.querySelector('input')"


@pytest.fixture(scope="module")
def downloads(tmp_path_factory: pytest.TempPathFactory) -> Path:
    """The folder that stands in for the real Downloads, which no test may read."""
    return tmp_path_factory.mktemp("downloads")


@pytest.fixture(scope="module")
def aqt(
    tmp_path_factory: pytest.TempPathFactory, dictionary_index: Path, downloads: Path
) -> Iterator[ModuleType]:
    """Anki, running on a data folder that holds the starter deck and the add-on."""
    # Set before the import, because `aqt` and Qt read them as they load.
    os.environ["QT_QPA_PLATFORM"] = "offscreen"
    # The offscreen window has no GPU surface, and Chromium fills the log with failures to get one.
    os.environ["QTWEBENGINE_CHROMIUM_FLAGS"] = "--disable-gpu"
    os.environ["ANKI_SINGLE_INSTANCE_KEY"] = f"hebrew-card-helper-test-{os.getpid()}"
    import aqt

    base = tmp_path_factory.mktemp("anki") / "base"
    make_data_folder(base)
    install_addon(base, dictionary_index=dictionary_index)
    # Held here, since Qt stops when Python drops the app.
    app = aqt._run(["anki", "-b", str(base)], exec=False)
    assert app is not None
    wait_until(lambda: aqt.mw.state == "deckBrowser")
    addon_window: Any = sys.modules[f"{ADDON_FOLDER}.window"]
    addon_window.downloads_folder = lambda: downloads
    yield aqt
    from aqt.qt import sip

    # Python can crash as it exits if any of Anki's web pages is still alive.
    aqt.mw.unloadProfileAndExit()
    wait_until(lambda: sip.isdeleted(aqt.mw))


@pytest.fixture
def window(aqt: ModuleType) -> Iterator[Any]:
    """The editor's window, once its page has read the collection, with no word in progress."""
    # The last test may have left one.
    shutil.rmtree(user_files(aqt), ignore_errors=True)
    window = open_from_tools_menu(aqt)
    wait_until(lambda: has_read_the_collection(window))
    yield window
    aqt.dialogs.closeAll(lambda: None)


def user_files(aqt: ModuleType) -> Path:
    return Path(aqt.mw.addonManager.addonsFolder(ADDON_FOLDER)) / "user_files"


def open_from_tools_menu(aqt: ModuleType) -> Any:
    [action] = [
        action
        for action in aqt.mw.form.menuTools.actions()
        if action.text() == "Hebrew card helper"
    ]
    action.trigger()
    return aqt.dialogs.getInstance("hebrewCardHelper")


def click_top_bar_link(aqt: ModuleType) -> None:
    link = "document.querySelector('.toolbar [aria-label=\"Hebrew card helper\"]')"
    toolbar = aqt.mw.toolbar.web
    wait_until(lambda: evaluate_in(toolbar, f"{link} !== null"))
    evaluate_in(toolbar, f"{link}.click(); 0")


def wait_until(is_done: Callable[[], object]) -> None:
    from PyQt6.QtTest import QTest

    deadline = time.monotonic() + TIMEOUT_SECONDS
    while not is_done():
        assert time.monotonic() < deadline, f"nothing after {TIMEOUT_SECONDS} seconds"
        # Unlike `processEvents`, this also destroys what Anki has passed to `deleteLater`.
        # PyQt's types miss that it is static.
        QTest.qWait(10)  # ty: ignore[missing-argument, invalid-argument-type]


def evaluate(window: Any, script: str) -> Any:
    return evaluate_in(window.web, script)


def evaluate_in(webview: Any, script: str) -> Any:
    results: list[object] = []
    webview.page().runJavaScript(script, results.append)
    wait_until(lambda: results)
    return results[0]


def has_read_the_collection(window: Any) -> bool:
    # There is no body until the page starts to load.
    return evaluate(window, "!!document.body?.innerText.includes('Connected to Anki')")


def ask_over_the_bridge(window: Any, path: str) -> Any:
    """The add-on's answer to a GET. For a path that needs the collection, it comes after every
    message the page sent before it."""
    request = json.dumps(json.dumps({"id": "test", "method": "GET", "path": path, "body": ""}))
    evaluate(
        window,
        f"""
        window.reply = undefined;
        window.receiveForPage ??= receiveAnkiReply;
        receiveAnkiReply = (id, reply) =>
          id === 'test' ? (window.reply = reply) : receiveForPage(id, reply);
        pycmd({request});
        0
        """,
    )
    wait_until(lambda: evaluate(window, "window.reply !== undefined"))
    return evaluate(window, "window.reply")


def test_the_bridge_answers_the_page(window: Any) -> None:
    reply = ask_over_the_bridge(window, "/api/claude/access")

    assert reply == {"status": 200, "body": {"kind": "noKey"}}


def type_word(window: Any, word: str) -> None:
    evaluate(
        window,
        f"""
        {FIRST_FIELD}.focus();
        document.execCommand('insertText', false, {json.dumps(word)});
        """,
    )


def typed_word(window: Any) -> str:
    return evaluate(window, f"{FIRST_FIELD}.value")


def test_closing_the_window_keeps_the_word_in_progress(aqt: ModuleType, window: Any) -> None:
    type_word(window, "כלב")

    window.close()
    assert not window.isVisible()

    assert open_from_tools_menu(aqt) is window
    assert window.isVisible()
    assert typed_word(window) == "כלב"


def kept_draft(aqt: ModuleType) -> str:
    file = user_files(aqt) / "drafts" / f"{aqt.mw.pm.name}.json"
    return file.read_text(encoding="utf-8") if file.exists() else ""


def test_a_word_in_progress_outlives_its_profiles_window(aqt: ModuleType, window: Any) -> None:
    type_word(window, "כֶּלֶב")
    wait_until(lambda: "כֶּלֶב" in kept_draft(aqt))

    # As a full sync and quitting Anki do.
    unloaded: list[bool] = []
    aqt.mw.unloadProfile(lambda: unloaded.append(True))
    wait_until(lambda: unloaded)
    aqt.mw.loadProfile()

    reopened = open_from_tools_menu(aqt)
    assert reopened is not window
    wait_until(lambda: has_read_the_collection(reopened))
    assert typed_word(reopened) == "כֶּלֶב"


def click(window: Any, name: str) -> None:
    """Click the button or choice of this name, once it can be clicked."""
    wait_until(
        lambda: evaluate(
            window,
            f"""
            (() => {{
              const named = [...document.querySelectorAll('button, label')].find((each) => {{
                const name = each.cloneNode(true);
                // The shortcut a button shows isn't part of its name.
                name.querySelectorAll('[aria-hidden]').forEach((hidden) => hidden.remove());
                return name.textContent.trim() === {json.dumps(name)};
              }});
              if (named === undefined || named.disabled) return false;
              named.click();
              return true;
            }})()
            """,
        )
    )


def type_into(window: Any, label: str, text: str) -> None:
    evaluate(
        window,
        f"""
        [...document.querySelectorAll('input')]
          .find((each) => [each.ariaLabel, each.labels[0]?.innerText]
            .some((name) => name?.startsWith({json.dumps(label)})))
          .focus();
        document.execCommand('selectAll');
        document.execCommand('insertText', false, {json.dumps(text)});
        """,
    )


def test_a_word_is_added_then_saved_and_anki_hears_of_both(aqt: ModuleType, window: Any) -> None:
    from aqt.operations import OpChanges

    heard: list[OpChanges] = []

    def hear(changes: OpChanges, _initiator: object) -> None:
        heard.append(changes)

    aqt.gui_hooks.operation_did_execute.append(hear)
    type_word(window, "דג")
    click(window, "Other")
    type_into(window, "Hebrew word, with niqqud", "דָּג")
    type_into(window, "English meaning", "fish")
    click(window, "No image for this word")
    wait_until(lambda: kept_draft(aqt))
    click(window, "Add")
    click(window, "Add to deck")
    wait_until(lambda: aqt.mw.col.find_notes("Word:דג"))
    wait_until(lambda: heard)

    [note_id] = aqt.mw.col.find_notes("Word:דג")
    assert aqt.mw.col.get_note(note_id)["Word pointed"] == "דָּג"
    assert "Add Note" in aqt.mw.form.actionUndo.text()
    wait_until(lambda: not kept_draft(aqt))

    heard.clear()
    type_into(window, "English meaning", "carp")
    click(window, "Save")
    click(window, "Save changes")
    wait_until(lambda: heard)
    assert "carp" in aqt.mw.col.get_note(note_id)["Meanings"]
    wait_until(lambda: not kept_draft(aqt))

    aqt.gui_hooks.operation_did_execute.remove(hear)
    aqt.mw.col.remove_notes([note_id])


def test_installing_the_addon_again_keeps_its_user_files(tmp_path: Path) -> None:
    install_addon(tmp_path, with_build=False)
    addon = tmp_path / "addons21" / ADDON_FOLDER
    (addon / "user_files").mkdir()
    (addon / "user_files" / "draft.json").write_text("{}", encoding="utf-8")
    (addon / "gone.py").touch()

    install_addon(tmp_path, with_build=False)

    assert (addon / "user_files" / "draft.json").exists()
    assert not (addon / "gone.py").exists()
    assert (addon / "note-type.json").exists()


def test_anki_installs_the_file_a_release_ships(
    aqt: ModuleType, tmp_path: Path, dictionary_index: Path
) -> None:
    from aqt.addons import InstallOk

    file = tmp_path / "hebrew-card-helper.ankiaddon"
    write_addon_file(file, version="0.1.0", dictionary_index=dictionary_index)

    addons = aqt.mw.addonManager
    assert addons.install(str(file)) == InstallOk(
        name="Hebrew card helper", conflicts=set(), compatible=True
    )
    assert addons.addon_meta(PACKAGE_NAME).human_version == "0.1.0"
    installed = Path(addons.addonsFolder(PACKAGE_NAME))
    shipped = {path.name for path in installed.iterdir()}
    assert shipped >= {"__init__.py", "hebrew.sqlite", "LICENSE", "LICENSE-dictionary.txt", "web"}
    assert shipped.isdisjoint({"__pycache__", "user_files", *DEV_ONLY})
    assert {"index.html", "licenses.md"} <= {path.name for path in (installed / "web").iterdir()}


def test_a_closed_window_answers_its_page_no_more(aqt: ModuleType, window: Any) -> None:
    web = window.web
    aqt.dialogs.closeAll(lambda: None)
    body = json.dumps({"fields": {"Word": "דג"}, "allowDuplicate": False})

    web.onBridgeCmd(
        json.dumps({"id": "a", "method": "POST", "path": "/api/anki/notes", "body": body})
    )

    assert aqt.mw.col.find_notes("Word:דג") == []


def test_an_answer_that_comes_after_the_window_closes_is_dropped(
    aqt: ModuleType, window: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    from aqt.qt import sip

    # Where Qt sends what a callback raises, as running a script on a deleted page would.
    raised: list[object] = []
    monkeypatch.setattr(sys, "excepthook", lambda *error: raised.append(error))
    may_answer = threading.Event()
    answered = threading.Event()
    dictionary: Any = sys.modules[f"{ADDON_FOLDER}.dictionary"]

    def answer_slowly(_index: Path, _query: object) -> object:
        may_answer.wait(TIMEOUT_SECONDS)
        answered.set()
        return {"rows": [], "staleIndex": False}

    monkeypatch.setattr(dictionary, "query_entries", answer_slowly)
    web = window.web
    web.onBridgeCmd(
        json.dumps({"id": "a", "method": "POST", "path": "/api/dictionary/entries", "body": ""})
    )
    aqt.dialogs.closeAll(lambda: None)
    wait_until(lambda: sip.isdeleted(web))

    may_answer.set()
    wait_until(answered.is_set)
    # Anki calls back on the main thread, in the order the tasks finished.
    called_back: list[object] = []
    aqt.mw.taskman.run_in_background(lambda: None, called_back.append, uses_collection=False)
    wait_until(lambda: called_back)

    assert raised == []


def test_a_word_is_looked_up_in_wiktionary(window: Any) -> None:
    # Not in the starter deck, whose own words show their niqqud without a lookup.
    type_word(window, "ספר")

    wait_until(lambda: evaluate(window, "document.body.innerText.includes('סֵפֶר')"))


def test_a_forvo_download_attaches_itself_once_the_learner_comes_back(
    aqt: ModuleType, window: Any, downloads: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    forvo: Any = sys.modules[f"{ADDON_FOLDER}.forvo"]
    list_downloads = forvo.list_downloads
    listings: list[Any] = []

    def list_and_record(folder: Path) -> Any:
        listings.append(list_downloads(folder))
        return listings[-1]

    monkeypatch.setattr(forvo, "list_downloads", list_and_record)
    type_word(window, "דג")
    wait_until(lambda: listings)
    assert listings == [{"kind": "listed", "filenames": []}]

    # As going to the browser and back does.
    aqt.mw.activateWindow()
    recording = downloads / "pronunciation_he_דג.mp3"
    shutil.copyfile(TONE, recording)
    try:
        window.activateWindow()
        player = "document.querySelector('audio[aria-label=\"Recording\"]')"
        wait_until(lambda: evaluate(window, f"!!{player}?.src.startsWith('blob:')"))
        assert evaluate(window, "document.body.innerText.includes('from Downloads')")
    finally:
        recording.unlink()


def test_downloads_is_found_where_qt_says(aqt: ModuleType) -> None:
    from aqt.qt import QStandardPaths

    # The add-on's own code, since the `aqt` fixture replaced the function.
    from hebrew_editor import window

    expected, *_ = QStandardPaths.standardLocations(
        QStandardPaths.StandardLocation.DownloadLocation
    )
    assert window.downloads_folder() == Path(expected)


@pytest.mark.skipif(sys.platform == "win32", reason="Anki leaves closing to Alt+F4 on Windows")
def test_the_close_shortcut_hides_the_window(aqt: ModuleType, window: Any) -> None:
    from aqt.qt import QKeySequence
    from PyQt6.QtTest import QTest

    window.activateWindow()
    QTest.keySequence(  # ty: ignore[no-matching-overload]
        window.web.focusProxy(), QKeySequence(QKeySequence.StandardKey.Close)
    )

    wait_until(lambda: not window.isVisible())
    assert aqt.dialogs.getInstance("hebrewCardHelper") is window


def test_the_menu_item_brings_back_a_window_already_open(aqt: ModuleType, window: Any) -> None:
    assert open_from_tools_menu(aqt) is window


def test_the_top_bar_link_opens_the_window(aqt: ModuleType) -> None:
    assert aqt.dialogs.getInstance("hebrewCardHelper") is None

    click_top_bar_link(aqt)

    wait_until(lambda: aqt.dialogs.getInstance("hebrewCardHelper"))
    opened = aqt.dialogs.getInstance("hebrewCardHelper")
    wait_until(lambda: has_read_the_collection(opened))
    aqt.dialogs.closeAll(lambda: None)


def test_the_top_bar_link_brings_back_a_closed_window(aqt: ModuleType, window: Any) -> None:
    window.close()

    click_top_bar_link(aqt)

    wait_until(window.isVisible)
    assert aqt.dialogs.getInstance("hebrewCardHelper") is window


def test_escape_leaves_the_window_open(aqt: ModuleType, window: Any) -> None:
    evaluate(window, "document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'}))")
    ask_over_the_bridge(window, "/api/claude/access")

    assert aqt.dialogs.getInstance("hebrewCardHelper") is window


def test_a_button_on_the_page_may_copy_to_the_clipboard(window: Any) -> None:
    from aqt.qt import QPoint, Qt
    from PyQt6.QtTest import QTest

    # A real click, since Chromium asks for permission otherwise. The offscreen platform has a
    # clipboard of its own, so this leaves the real one alone.
    evaluate(
        window,
        """
        const button = document.createElement('button');
        button.style = 'position: fixed; inset: 0; z-index: 999';
        button.onclick = () =>
          navigator.clipboard.writeText('כלב').then(() => (window.copied = true));
        document.body.append(button);
        """,
    )
    # PyQt's types miss that this is static.
    QTest.mouseClick(  # ty: ignore[no-matching-overload]
        window.web.focusProxy(), Qt.MouseButton.LeftButton, pos=QPoint(200, 200)
    )

    wait_until(lambda: evaluate(window, "window.copied === true"))


def test_a_right_click_can_paste_into_a_field(aqt: ModuleType, window: Any) -> None:
    from aqt.qt import QMenu, QPoint, Qt
    from PyQt6.QtTest import QTest

    # The offscreen platform has a clipboard of its own, so this leaves the real one alone.
    aqt.mw.app.clipboard().setText("כלב")
    x, y = evaluate(
        window,
        f"""
        const box = {FIRST_FIELD}.getBoundingClientRect();
        [box.x + box.width / 2, box.y + box.height / 2]
        """,
    )
    QTest.mouseClick(  # ty: ignore[no-matching-overload]
        window.web.focusProxy(), Qt.MouseButton.RightButton, pos=QPoint(int(x), int(y))
    )
    wait_until(lambda: window.web.findChildren(QMenu))
    [menu] = window.web.findChildren(QMenu)
    [paste] = [action for action in menu.actions() if action.text() == "Paste"]
    paste.trigger()
    menu.close()

    wait_until(lambda: typed_word(window) == "כלב")


def test_a_right_click_on_ankis_own_page_gains_no_paste(aqt: ModuleType) -> None:
    from aqt.qt import QMenu

    menu = QMenu()
    aqt.gui_hooks.webview_will_show_context_menu(aqt.mw.web, menu)

    assert menu.actions() == []


@pytest.mark.parametrize(
    ("file", "attached"),
    [
        (MEDIA_FIXTURES / "school.jpg", "img[alt='Attachment 1']"),
        (TONE, "audio[aria-label='Recording']"),
    ],
    ids=["picture", "recording"],
)
def test_a_dropped_file_is_attached(window: Any, file: Path, attached: str) -> None:
    drop(window, file)

    wait_until(lambda: evaluate(window, f'document.querySelector("{attached}") !== null'))


def test_a_dropped_recording_is_leveled(window: Any) -> None:
    """Anki's browser leaves out some audio formats, so this checks that it decodes an MP3."""
    # The page may not `fetch` a blob URL, so this reads the bytes as it makes one.
    evaluate(
        window,
        """const createObjectURL = URL.createObjectURL;
        URL.createObjectURL = (blob) => {
          blob.arrayBuffer().then((buffer) => (window.played = [...new Uint8Array(buffer)]));
          return createObjectURL(blob);
        }; 0""",
    )

    drop(window, TONE)

    wait_until(lambda: evaluate(window, "window.played !== undefined"))
    played = bytes(int(byte) for byte in evaluate(window, "window.played"))
    assert len(played) == TONE.stat().st_size
    assert played != TONE.read_bytes()


def drop(window: Any, file: Path) -> None:
    from aqt.qt import (
        QApplication,
        QDragEnterEvent,
        QDragMoveEvent,
        QDropEvent,
        QMimeData,
        QPoint,
        QPointF,
        Qt,
        QUrl,
    )

    files = QMimeData()
    files.setUrls([QUrl.fromLocalFile(str(file))])
    at = QPoint(200, 200)
    how = (Qt.DropAction.CopyAction, files, Qt.MouseButton.LeftButton)
    no_keys = Qt.KeyboardModifier.NoModifier

    evaluate(window, "addEventListener('dragover', () => (window.draggedOver = true)); 0")
    QApplication.sendEvent(window.web, QDragEnterEvent(at, *how, no_keys))
    QApplication.sendEvent(window.web, QDragMoveEvent(at, *how, no_keys))
    # Chromium drops only once the page has said it takes the drag.
    wait_until(lambda: evaluate(window, "window.draggedOver === true"))
    QApplication.sendEvent(window.web, QDropEvent(QPointF(at), *how, no_keys))


def test_the_window_stays_on_the_editor_when_its_page_is_sent_elsewhere(
    aqt: ModuleType, window: Any
) -> None:
    editor_url = window.web.url()
    refused: list[bool] = []
    window.web.loadFinished.connect(refused.append)

    # A file Anki would serve, beside the editor's page.
    evaluate(window, "location.href = 'fonts/OFL.txt'; 0")
    wait_until(lambda: refused)

    assert refused == [False]
    assert window.web.url() == editor_url


@pytest.mark.parametrize(
    "path",
    ["?a=1", "#a", "/a", "/../version.json", "/../../../../_anki/legacyPageData?id=1"],
)
def test_the_window_loads_no_url_under_or_beside_the_editors(window: Any, path: str) -> None:
    from aqt.qt import QUrl, QWebEnginePage

    url = QUrl(window.web.url().toString() + path)
    typed = QWebEnginePage.NavigationType.NavigationTypeTyped

    assert not window.web.page().acceptNavigationRequest(url, typed, True)


def test_the_window_loads_no_frame(window: Any) -> None:
    from aqt.qt import QWebEnginePage

    typed = QWebEnginePage.NavigationType.NavigationTypeTyped

    assert not window.web.page().acceptNavigationRequest(window.web.url(), typed, False)


def test_a_hidden_window_closes_with_its_profile_too(aqt: ModuleType, window: Any) -> None:
    window.close()
    done: list[bool] = []
    aqt.mw.closeAllWindows(lambda: done.append(True))

    assert done == [True]
    assert aqt.dialogs.getInstance("hebrewCardHelper") is None


def test_the_window_closes_with_its_profile_and_opens_with_the_next(
    aqt: ModuleType, window: Any
) -> None:
    unloaded: list[bool] = []
    aqt.mw.unloadProfile(lambda: unloaded.append(True))
    wait_until(lambda: unloaded)

    assert aqt.dialogs.getInstance("hebrewCardHelper") is None

    aqt.mw.loadProfile()
    reopened = open_from_tools_menu(aqt)
    wait_until(lambda: has_read_the_collection(reopened))


# Vite's launcher is a shell script, which Windows can't start.
@pytest.mark.skipif(sys.platform == "win32", reason="`just anki-dev` doesn't run on Windows")
def test_the_dev_server_replaces_the_built_editor(
    aqt: ModuleType, monkeypatch: pytest.MonkeyPatch
) -> None:
    from aqt.qt import QUrl, QWebEnginePage

    addon_window: Any = sys.modules[f"{ADDON_FOLDER}.window"]
    built_url = addon_window.editor_url()
    # So the built editor is back for the next test.
    monkeypatch.setattr(addon_window, "editor_url", addon_window.editor_url)

    with dev_server() as url:
        load_editor_from(url)
        window = open_from_tools_menu(aqt)
        wait_until(lambda: has_read_the_collection(window))

        typed = QWebEnginePage.NavigationType.NavigationTypeTyped
        assert window.web.url() == QUrl(url)
        assert not window.web.page().acceptNavigationRequest(built_url, typed, True)
        aqt.dialogs.closeAll(lambda: None)
