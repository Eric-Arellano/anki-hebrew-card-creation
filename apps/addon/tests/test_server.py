import json
import os
import re
import signal
import subprocess
import sys
import threading
import urllib.error
import urllib.request
from collections.abc import Iterator
from pathlib import Path

import pytest
from anki.collection import Collection

from hebrew_editor.sandbox.collection import REPO_ROOT
from hebrew_editor.sandbox.server import (
    ACTIONS,
    SCENARIOS,
    Sandbox,
    SandboxServer,
    answer,
    load_scenario,
)

BAYIT_QUERY = '"note:Hebrew" "Word:*בית*"'


def ankiconnect_request(action: str, **params: object) -> bytes:
    return json.dumps({"action": action, "version": 6, "params": params}).encode()


def test_actions_are_the_apps_allowlist() -> None:
    client = (REPO_ROOT / "apps/editor/src/lib/server/anki/client.ts").read_text()
    match = re.search(r"const resultSchemaByAllowedAction = \{\n(.*?)\n\};", client, re.S)
    assert match is not None

    assert set(ACTIONS) == set(re.findall(r"^  (\w+):", match.group(1), re.M))


def test_answer_performs_an_allowlisted_action(collection: Collection) -> None:
    assert answer(collection, ankiconnect_request("version")) == {"result": 6, "error": None}


def test_answer_reports_a_refusal_as_ankiconnect_does(collection: Collection) -> None:
    assert answer(collection, ankiconnect_request("modelFieldNames", modelName="Hebrew 2")) == {
        "result": None,
        "error": "model was not found: Hebrew 2",
    }


def test_answer_refuses_an_action_off_the_allowlist(collection: Collection) -> None:
    note_ids = list(collection.find_notes(""))

    assert answer(collection, ankiconnect_request("deleteNotes", notes=note_ids)) == {
        "result": None,
        "error": "deleteNotes is not on the allowlist in AGENTS.md",
    }
    assert list(collection.find_notes("")) == note_ids


@pytest.mark.parametrize("source", ["url", "path"])
def test_answer_refuses_store_media_file_from_a_url_or_path_even_beside_data(
    collection: Collection, source: str
) -> None:
    request = ankiconnect_request(
        "storeMediaFile",
        filename="dag.jpg",
        data="ZGFn",
        deleteExisting=False,
        **{source: "dag.jpg"},
    )

    assert answer(collection, request) == {
        "result": None,
        "error": f"storeMediaFile: got an unexpected keyword argument '{source}'",
    }


def test_answer_refuses_another_version_of_ankiconnect(collection: Collection) -> None:
    request = json.dumps({"action": "version", "version": 5}).encode()

    assert answer(collection, request) == {
        "result": None,
        "error": "the sandbox speaks only version 6 of AnkiConnect",
    }


@pytest.mark.parametrize("scenario", sorted(path.stem for path in SCENARIOS.glob("*.json")))
def test_load_scenario_loads_each_scenario_in_the_repo(
    collection: Collection, scenario: str
) -> None:
    notes_before = len(collection.find_notes(""))

    load_scenario(collection, scenario)

    assert len(collection.find_notes("")) > notes_before


def test_sandbox_reset_discards_a_note_added_since() -> None:
    sandbox = Sandbox()
    try:
        answer(
            sandbox.collection,
            ankiconnect_request(
                "addNote",
                note={"deckName": "Hebrew", "modelName": "Hebrew", "fields": {"Word": "דג"}},
            ),
        )
        assert len(sandbox.collection.find_notes('"Word:דג"')) == 1

        sandbox.reset()

        assert sandbox.collection.find_notes('"Word:דג"') == []
    finally:
        sandbox.close()


def test_sandbox_reset_keeps_the_collection_when_a_scenario_fails() -> None:
    sandbox = Sandbox("bayit")
    try:
        with pytest.raises(ValueError, match="tests/scenarios/ has no scenario missing"):
            sandbox.reset("missing")

        assert len(sandbox.collection.find_notes(BAYIT_QUERY)) == 5
    finally:
        sandbox.close()


@pytest.fixture
def sandbox_url() -> Iterator[str]:
    sandbox = Sandbox()
    server = SandboxServer(sandbox)
    thread = threading.Thread(target=server.serve_forever)
    thread.start()
    yield f"http://127.0.0.1:{server.server_port}"
    server.shutdown()
    thread.join()
    server.server_close()
    sandbox.close()


def post(url: str, body: bytes) -> tuple[int, object]:
    request = urllib.request.Request(url, data=body, method="POST")
    try:
        with urllib.request.urlopen(request) as response:
            return response.status, json.load(response)
    except urllib.error.HTTPError as error:
        return error.code, json.load(error)


def test_server_answers_ankiconnect(sandbox_url: str) -> None:
    assert post(sandbox_url + "/", ankiconnect_request("findNotes", query=BAYIT_QUERY)) == (
        200,
        {"result": [], "error": None},
    )


def test_server_resets_to_a_scenario(sandbox_url: str) -> None:
    assert post(sandbox_url + "/sandbox/reset", b'{"scenario": "bayit"}') == (
        200,
        {"scenario": "bayit"},
    )

    status, reply = post(sandbox_url + "/", ankiconnect_request("findNotes", query=BAYIT_QUERY))
    assert status == 200
    assert isinstance(reply, dict)
    assert len(reply["result"]) == 5


def test_server_refuses_a_reset_to_a_missing_scenario(sandbox_url: str) -> None:
    assert post(sandbox_url + "/sandbox/reset", b'{"scenario": "missing"}') == (
        400,
        {"error": "tests/scenarios/ has no scenario missing"},
    )


def test_server_refuses_a_reset_to_a_scenario_that_is_not_a_name(sandbox_url: str) -> None:
    assert post(sandbox_url + "/sandbox/reset", b'{"scenario": 5}') == (
        400,
        {"error": "scenario must be a name, or null for the starter deck alone"},
    )


def test_main_removes_the_collection_when_stopped(tmp_path: Path) -> None:
    process = subprocess.Popen(
        [sys.executable, "-m", "hebrew_editor.sandbox"],
        env={**os.environ, "TMPDIR": str(tmp_path)},
        stdout=subprocess.PIPE,
        text=True,
    )
    try:
        assert process.stdout is not None
        assert re.fullmatch(r"http://127\.0\.0\.1:\d+\n", process.stdout.readline())
        assert len(list(tmp_path.iterdir())) == 1

        process.send_signal(signal.SIGTERM)

        assert process.wait(timeout=10) == 0
        assert list(tmp_path.iterdir()) == []
    finally:
        process.kill()


def test_main_reports_a_missing_scenario_in_one_line() -> None:
    result = subprocess.run(
        [sys.executable, "-m", "hebrew_editor.sandbox", "missing"],
        capture_output=True,
        text=True,
        timeout=30,
    )

    assert result.returncode == 2
    assert result.stdout == ""
    assert result.stderr.endswith("sandbox: error: tests/scenarios/ has no scenario missing\n")
    assert "Traceback" not in result.stderr
