"""The add-on inside Anki desktop, headless, installed as a learner's Anki holds it."""

import json
import os
import time
from collections.abc import Callable, Iterator
from types import ModuleType
from typing import Any

import pytest

from hebrew_editor.dev_anki.data_folder import install_addon, make_data_folder

# AnkiWeb names an add-on's folder for its number.
ADDON_FOLDER = "1234567890"
TIMEOUT_SECONDS = 30


@pytest.fixture(scope="module")
def aqt(tmp_path_factory: pytest.TempPathFactory) -> Iterator[ModuleType]:
    """Anki, running on a data folder that holds the starter deck and the add-on."""
    # Set before the import, because `aqt` and Qt read them as they load.
    os.environ["QT_QPA_PLATFORM"] = "offscreen"
    # The offscreen window has no GPU surface, and Chromium fills the log with failures to get one.
    os.environ["QTWEBENGINE_CHROMIUM_FLAGS"] = "--disable-gpu"
    os.environ["ANKI_SINGLE_INSTANCE_KEY"] = f"hebrew-card-helper-test-{os.getpid()}"
    import aqt

    base = tmp_path_factory.mktemp("anki") / "base"
    make_data_folder(base)
    install_addon(base, ADDON_FOLDER)
    # Held here, since Qt stops when Python drops the app.
    app = aqt._run(["anki", "-b", str(base)], exec=False)
    assert app is not None
    wait_until(lambda: aqt.mw.state == "deckBrowser")
    yield aqt
    aqt.mw.unloadProfileAndExit()
    wait_until(lambda: aqt.mw.col is None)


@pytest.fixture
def window(aqt: ModuleType) -> Iterator[Any]:
    """The editor's window, once its page has read the collection."""
    window = open_from_tools_menu(aqt)
    wait_until(lambda: has_read_the_collection(window))
    yield window
    aqt.dialogs.closeAll(lambda: None)


def open_from_tools_menu(aqt: ModuleType) -> Any:
    [action] = [
        action
        for action in aqt.mw.form.menuTools.actions()
        if action.text() == "Hebrew card helper"
    ]
    action.trigger()
    return aqt.dialogs.getInstance("hebrewCardHelper")


def wait_until(is_done: Callable[[], object]) -> None:
    from aqt.qt import QApplication

    deadline = time.monotonic() + TIMEOUT_SECONDS
    while not is_done():
        assert time.monotonic() < deadline, f"nothing after {TIMEOUT_SECONDS} seconds"
        QApplication.processEvents()
        time.sleep(0.01)


def evaluate(window: Any, script: str) -> Any:
    results: list[object] = []
    window.web.page().runJavaScript(script, results.append)
    wait_until(lambda: results)
    return results[0]


def has_read_the_collection(window: Any) -> bool:
    # There is no body until the page starts to load.
    return evaluate(window, "!!document.body?.innerText.includes('Connected to Anki')")


def ask_over_the_bridge(window: Any, path: str) -> Any:
    """The add-on's answer to a GET, which comes after every message the page sent before it."""
    request = json.dumps(json.dumps({"method": "GET", "path": path, "body": ""}))
    evaluate(window, f"window.reply = undefined; pycmd({request}, (r) => (window.reply = r)); 0")
    wait_until(lambda: evaluate(window, "window.reply !== undefined"))
    return evaluate(window, "window.reply")


def test_the_bridge_answers_the_page(window: Any) -> None:
    reply = ask_over_the_bridge(window, "/api/claude/access")

    assert reply == {"status": 200, "body": {"kind": "noKey"}}


def test_the_menu_item_brings_back_a_window_already_open(aqt: ModuleType, window: Any) -> None:
    assert open_from_tools_menu(aqt) is window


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
