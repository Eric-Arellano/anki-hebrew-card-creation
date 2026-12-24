"""The dialog that sets, replaces or removes the learner's Claude key. The key is typed here rather
than in the page, so nothing the page can call reads or writes it."""

from collections.abc import Callable
from concurrent.futures import Future
from pathlib import Path

import aqt
from aqt.qt import (
    QDialog,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QPushButton,
    Qt,
    QVBoxLayout,
    qconnect,
)

from .background import run_in_background
from .claude_key import KeyCheck, check_key, keep_key, parse_key, read_key, remove_key

MENU_LABEL = "Claude key…"
# What Anki files the dialog under among its open windows, so it keeps to one.
DIALOG_KEY = "hebrewCardHelperClaudeKey"
WIDTH = 460

INTRODUCTION = """
<p>Claude is optional. With a key, Claude can suggest hints and check each word. Anthropic, the
company that makes Claude, charges the key's account for each click.</p>
<p>Create a key in the <a href="https://platform.claude.com/settings/keys">Claude Console</a>. Then
<a href="https://platform.claude.com/settings/spend-limits">set a spend limit</a>, which is the most
that anyone who gets hold of the key can spend.</p>
"""
# What the dialog says of a key it doesn't keep.
NOT_KEPT: dict[KeyCheck, str] = {
    "refused": "Anthropic refused the key you pasted. Copy the whole key from the Claude Console, "
    "then paste the key again.",
    "unreachable": "Anki can't reach Anthropic to check the key. Make sure you're online, then "
    "click “Save key” again.",
    "unclear": "Anthropic couldn't check the key. Wait a minute, then click “Save key” again.",
}


class KeyDialog(QDialog):
    # Anki closes the dialog with the profile, without asking.
    silentlyClose = True

    def __init__(self, user_files: Path, on_change: Callable[[], None]) -> None:
        """`on_change` is called each time a key is kept or removed."""
        super().__init__(aqt.mw)
        self._user_files = user_files
        self._on_change = on_change
        self._is_open = True
        self.setAttribute(Qt.WidgetAttribute.WA_DeleteOnClose)
        self.setWindowTitle("Claude key")
        self.setMinimumWidth(WIDTH)

        introduction = _wrapped_label(INTRODUCTION)
        introduction.setOpenExternalLinks(True)
        self.status = _wrapped_label()
        self.input = QLineEdit()
        self.input.setEchoMode(QLineEdit.EchoMode.Password)
        self.input.setPlaceholderText("Paste a key")
        self.input.setAccessibleName("Claude key")
        self.message = _wrapped_label()

        self.save_button = QPushButton("Save key")
        self.save_button.setDefault(True)
        self.remove_button = QPushButton("Remove key")
        close_button = QPushButton("Close")
        # Otherwise Enter in the input could press whichever was focused last.
        self.remove_button.setAutoDefault(False)
        close_button.setAutoDefault(False)
        qconnect(self.save_button.clicked, self._check_then_keep)
        qconnect(self.remove_button.clicked, self._remove)
        qconnect(close_button.clicked, self.reject)

        buttons = QHBoxLayout()
        buttons.addWidget(self.remove_button)
        buttons.addStretch()
        buttons.addWidget(close_button)
        buttons.addWidget(self.save_button)
        layout = QVBoxLayout(self)
        for widget in (introduction, self.status, self.input, self.message):
            layout.addWidget(widget)
        layout.addLayout(buttons)

        self._show_status()
        self.input.setFocus()
        self.show()

    # Every way of closing the dialog comes through here.
    def done(self, a0: int) -> None:
        self._is_open = False
        aqt.dialogs.markClosed(DIALOG_KEY)
        super().done(a0)

    def _show_status(self) -> None:
        key = read_key(self._user_files)
        # Enough to tell which of the Console's keys it is, and no more.
        self.status.setText(
            "The card helper has no key yet."
            if key is None
            else f"The card helper uses the key that ends in “{key[-4:]}”."
        )
        self.remove_button.setEnabled(key is not None)

    def _check_then_keep(self) -> None:
        key = parse_key(self.input.text())
        if key is None:
            self.message.setText(
                "What you pasted isn't a key. Copy the whole key from the Claude Console, then "
                "paste the key here."
                if self.input.text().strip()
                else "Paste a key first."
            )
            return
        self._set_checking(True)
        self.message.setText("Checking the key with Anthropic…")
        run_in_background(lambda: check_key(key), lambda checked: self._on_checked(key, checked))

    def _on_checked(self, key: str, checked: Future[KeyCheck]) -> None:
        # Closing the dialog cancels, and Qt has deleted its widgets by now.
        if not self._is_open:
            return
        self._set_checking(False)
        result = checked.result()
        if result != "accepted":
            self.message.setText(NOT_KEPT[result])
            return
        replaced = read_key(self._user_files) not in (None, key)
        keep_key(self._user_files, key)
        self.input.clear()
        self._show_status()
        self.message.setText(
            "The new key works. You can now delete the old key in the Claude Console."
            if replaced
            else "The key works, so Claude is on."
        )
        self._on_change()

    def _remove(self) -> None:
        remove_key(self._user_files)
        self._show_status()
        self.message.setText(
            "Claude is off. The key still works until you delete the key in the Claude Console."
        )
        self._on_change()

    def _set_checking(self, checking: bool) -> None:
        self.input.setEnabled(not checking)
        self.save_button.setEnabled(not checking)
        self.remove_button.setEnabled(not checking and read_key(self._user_files) is not None)


def _wrapped_label(text: str = "") -> QLabel:
    label = QLabel(text)
    label.setWordWrap(True)
    return label
