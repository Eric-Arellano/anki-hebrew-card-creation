"""The learner's Claude key, kept in a file of `user_files/`, which the add-on's updates leave
alone. Only the learner's own account may read the file. On Windows, their user folder is what sees
to that. The key never goes to the page.
"""

import os
import re
import tempfile
from pathlib import Path
from typing import Literal, TypedDict

FILENAME = "claude-key"
# What an HTTP header may hold. Python refuses to send anything else, with an error that quotes it.
SENDABLE = re.compile(r"[!-~]+")


class ClaudeAccess(TypedDict):
    """What of `ClaudeAccess` in `packages/claude/src/client.ts` the key alone settles."""

    kind: Literal["ready", "noKey"]


def parse_key(text: str) -> str | None:
    """The key in `text`, or `None` if no key could look like that."""
    key = text.strip()
    return key if SENDABLE.fullmatch(key) else None


def read_key(user_files: Path) -> str | None:
    try:
        return parse_key((user_files / FILENAME).read_text(encoding="utf-8"))
    except FileNotFoundError:
        return None


def keep_key(user_files: Path, key: str) -> None:
    """Keep `key` in place of the last one."""
    user_files.mkdir(parents=True, exist_ok=True)
    # Made readable by this account alone, then swapped in, so the key is never in a file others may
    # read, nor half in one.
    descriptor, partial = tempfile.mkstemp(dir=user_files, prefix=FILENAME)
    with os.fdopen(descriptor, "w", encoding="utf-8") as file:
        file.write(key)
    Path(partial).replace(user_files / FILENAME)


def remove_key(user_files: Path) -> None:
    (user_files / FILENAME).unlink(missing_ok=True)


def claude_access(user_files: Path) -> ClaudeAccess:
    return {"kind": "noKey" if read_key(user_files) is None else "ready"}
