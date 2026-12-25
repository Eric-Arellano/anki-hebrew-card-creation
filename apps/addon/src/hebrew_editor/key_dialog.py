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
from .claude_key import (
    KeyCheck,
    KeyCheckFailure,
    check_key,
    parse_key,
    read_key,
    remove_key,
    save_key,
)

# Also the label of the Tools menu item that opens the dialog, which `ClaudeStatus.svelte` names. It
# says whose Claude this is, since the menu holds Anki's own items and other add-ons'.
KEY_DIALOG_TITLE = "Set up Claude for Hebrew card helper"
# What Anki files the dialog under among its open windows, so it keeps to one.
KEY_DIALOG_NAME = "hebrewCardHelperClaudeKey"
WIDTH = 460

# The credit is also the most that anyone who gets hold of the key can spend.
INTRODUCTION = """
<p>Claude is optional. With Claude, the card helper can suggest hints and check each word.
Anthropic, the company that makes Claude, charges a little for each click.</p>
<ol>
<li><a href="https://platform.claude.com/spending/billing">Buy credit</a> in the Claude Console.
Claude stops when the credit runs out, as long as you leave auto-reload off.</li>
<li><a href="https://platform.claude.com/settings/keys">Create a key</a>, and copy the key.</li>
<li>Paste the key here.</li>
</ol>
"""
CHECK_FAILURE_MESSAGES: dict[KeyCheckFailure, str] = {
    "refused": (
        "Anthropic refused the key you pasted. Copy the whole key from the Claude Console, then "
        "paste the key again."
    ),
    "unreachable": (
        "Anki can't reach Anthropic to check the key. Make sure you're online, then click "
        "“Save key” again."
    ),
    "unclear": "Anthropic couldn't check the key. Wait a minute, then click “Save key” again.",
}
NOT_A_KEY_MESSAGE = (
    "What you pasted isn't a key. Copy the whole key from the Claude Console, then paste the key "
    "here."
)


class KeyDialog(QDialog):
    # Anki closes the dialog with the profile, without asking.
    silentlyClose = True

    def __init__(self, user_files: Path, on_key_change: Callable[[], None]) -> None:
        """`on_key_change` is called each time a key is saved or removed."""
        super().__init__(aqt.mw)
        self._user_files = user_files
        self._on_key_change = on_key_change
        self._is_open = True
        self.setAttribute(Qt.WidgetAttribute.WA_DeleteOnClose)
        self.setWindowTitle(KEY_DIALOG_TITLE)
        self.setMinimumWidth(WIDTH)

        introduction = _wrapped_label(INTRODUCTION)
        introduction.setOpenExternalLinks(True)
        self.current_key = _wrapped_label()
        self.key_input = QLineEdit()
        self.key_input.setEchoMode(QLineEdit.EchoMode.Password)
        self.key_input.setPlaceholderText("Paste a key")
        self.key_input.setAccessibleName("Claude key")
        # What came of the last click.
        self.feedback = _wrapped_label()

        layout = QVBoxLayout(self)
        for widget in (introduction, self.current_key, self.key_input, self.feedback):
            layout.addWidget(widget)
        layout.addLayout(self._make_buttons())

        self._show_current_key()
        self.key_input.setFocus()
        self.show()

    def _make_buttons(self) -> QHBoxLayout:
        self.save_button = QPushButton("Save key")
        self.save_button.setDefault(True)
        self.remove_button = QPushButton("Remove key")
        close_button = QPushButton("Close")
        # Otherwise Enter in the input could press whichever was focused last.
        self.remove_button.setAutoDefault(False)
        close_button.setAutoDefault(False)
        qconnect(self.save_button.clicked, self._check_then_save)
        qconnect(self.remove_button.clicked, self._remove)
        qconnect(close_button.clicked, self.reject)

        buttons = QHBoxLayout()
        buttons.addWidget(self.remove_button)
        buttons.addStretch()
        buttons.addWidget(close_button)
        buttons.addWidget(self.save_button)
        return buttons

    # Every way of closing the dialog comes through here.
    def done(self, a0: int) -> None:
        self._is_open = False
        aqt.dialogs.markClosed(KEY_DIALOG_NAME)
        super().done(a0)

    def _show_current_key(self) -> None:
        key = read_key(self._user_files)
        # Enough to tell which of the Console's keys it is, and no more.
        self.current_key.setText(
            "The card helper has no Claude key yet."
            if key is None
            else f"The card helper uses the Claude key that ends in “{key[-4:]}”."
        )
        self.remove_button.setEnabled(key is not None)

    def _check_then_save(self) -> None:
        pasted = self.key_input.text()
        if not pasted.strip():
            self.feedback.setText("Paste a key first.")
            return
        key = parse_key(pasted)
        if key is None:
            self.feedback.setText(NOT_A_KEY_MESSAGE)
            return
        self._set_checking(True)
        self.feedback.setText("Checking the key with Anthropic…")
        run_in_background(
            lambda: check_key(key), lambda checked: self._save_if_accepted(key, checked)
        )

    def _save_if_accepted(self, key: str, checked: Future[KeyCheck]) -> None:
        # Closing the dialog cancels, and Qt has deleted its widgets by now.
        if not self._is_open:
            return
        self._set_checking(False)
        check = checked.result()
        if check != "accepted":
            self.feedback.setText(CHECK_FAILURE_MESSAGES[check])
            return
        replaces_another = read_key(self._user_files) not in (None, key)
        save_key(self._user_files, key)
        self.key_input.clear()
        self._show_current_key()
        self.feedback.setText(
            "The new key works. You can now delete the old key in the Claude Console."
            if replaces_another
            else "The key works, so Claude is on."
        )
        self._on_key_change()

    def _remove(self) -> None:
        remove_key(self._user_files)
        self._show_current_key()
        self.feedback.setText(
            "Claude is off. The key still works until you delete the key in the Claude Console."
        )
        self._on_key_change()

    def _set_checking(self, checking: bool) -> None:
        self.key_input.setEnabled(not checking)
        self.save_button.setEnabled(not checking)
        self.remove_button.setEnabled(not checking and read_key(self._user_files) is not None)


def _wrapped_label(text: str = "") -> QLabel:
    label = QLabel(text)
    label.setWordWrap(True)
    return label
