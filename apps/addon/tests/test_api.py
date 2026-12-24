import json
import re
from http import HTTPStatus
from pathlib import Path

import pytest
from anki.collection import Collection

from hebrew_editor import ankiconnect, api
from hebrew_editor.api_response import ApiResponse
from hebrew_editor.sandbox.collection import REPO_ROOT

CONTRACTS = REPO_ROOT / "tests" / "contract"
PAGE_READS_CONTRACT = json.loads((CONTRACTS / "page-reads.json").read_text(encoding="utf-8"))
PAGE_FILES_CONTRACT = json.loads((CONTRACTS / "page-files.json").read_text(encoding="utf-8"))


@pytest.mark.parametrize("case", PAGE_READS_CONTRACT["cases"], ids=lambda case: case["name"])
def test_answer_with_collection_keeps_the_contract_it_shares_with_the_node_server(
    collection: Collection, tmp_path: Path, case: dict
) -> None:
    request = case["request"]
    body = json.dumps(request["body"]).encode() if "body" in request else b""

    response = api.answer_with_collection(
        collection, tmp_path, request["method"], request["path"], body
    )

    assert {"status": response.status, "body": response.body} == case["expectedAnswer"]


@pytest.mark.parametrize(
    "case",
    # The add-on doesn't answer the ones for Forvo yet.
    [
        case
        for case in PAGE_FILES_CONTRACT["cases"]
        if case["request"]["path"].startswith("/api/dictionary/")
    ],
    ids=lambda case: case["name"],
)
def test_answer_without_collection_keeps_the_contract_it_shares_with_the_node_server(
    dictionary_index: Path, case: dict
) -> None:
    request = case["request"]
    body = json.dumps(request["body"]).encode() if "body" in request else b""

    assert not api.needs_collection(request["path"])
    response = api.answer_without_collection(
        api.ReadOnlyFiles(dictionary_index),
        request["method"],
        request["path"],
        body,
    )

    assert {"status": response.status, "body": response.body} == case["expectedAnswer"]


def test_answer_without_collection_gives_a_refusals_details(tmp_path: Path) -> None:
    response = api.answer_without_collection(
        api.ReadOnlyFiles(tmp_path / "missing.sqlite"),
        "POST",
        "/api/dictionary/entries",
        b'{"lookupKeys": []}',
    )

    assert response == ApiResponse(
        HTTPStatus.SERVICE_UNAVAILABLE,
        {
            "message": "This app can't look words up in Wiktionary yet. "
            "Send the details to whoever set up the app for you.",
            "details": "The add-on has no dictionary index.",
        },
    )


@pytest.mark.parametrize("body", [b"", b"{", b'["version"]', b"\xff"])
def test_answer_with_collection_refuses_a_read_whose_body_is_not_a_json_object(
    collection: Collection, tmp_path: Path, body: bytes
) -> None:
    response = api.answer_with_collection(collection, tmp_path, "POST", "/api/anki/read", body)

    assert response.status == HTTPStatus.BAD_REQUEST


def test_answer_with_collection_reports_params_an_action_does_not_take_as_a_refusal(
    collection: Collection, tmp_path: Path
) -> None:
    body = json.dumps({"action": "version", "params": {"query": ""}}).encode()

    assert api.answer_with_collection(
        collection, tmp_path, "POST", "/api/anki/read", body
    ) == ApiResponse(
        HTTPStatus.OK,
        {"result": None, "error": "version: got an unexpected keyword argument 'query'"},
    )


def test_read_actions_are_the_apps_read_allowlist() -> None:
    client = (REPO_ROOT / "packages/anki/src/client.ts").read_text(encoding="utf-8")
    match = re.search(r"const READ_ACTIONS = \[\n(.*?)\n\]", client, re.S)
    assert match is not None

    assert set(ankiconnect.READ_ACTIONS) == set(re.findall(r"'(\w+)'", match.group(1)))


def ask_for_the_draft(collection: Collection, user_files: Path) -> ApiResponse:
    return api.answer_with_collection(collection, user_files, "GET", "/api/draft", b"")


def send_draft(collection: Collection, user_files: Path, body: bytes) -> ApiResponse:
    return api.answer_with_collection(collection, user_files, "POST", "/api/draft", body)


def test_answer_with_collection_keeps_the_draft_until_it_is_sent_null(
    collection: Collection, tmp_path: Path
) -> None:
    draft = {"word": "כֶּלֶב"}

    assert send_draft(collection, tmp_path, json.dumps(draft).encode()).status == HTTPStatus.OK
    assert ask_for_the_draft(collection, tmp_path) == ApiResponse(HTTPStatus.OK, draft)

    assert send_draft(collection, tmp_path, b"null").status == HTTPStatus.OK
    assert ask_for_the_draft(collection, tmp_path) == ApiResponse(HTTPStatus.OK, None)


def test_answer_with_collection_keeps_the_last_draft_when_sent_one_that_is_not_json(
    collection: Collection, tmp_path: Path
) -> None:
    send_draft(collection, tmp_path, b'"kelev"')

    assert send_draft(collection, tmp_path, b"{").status == HTTPStatus.BAD_REQUEST
    assert ask_for_the_draft(collection, tmp_path).body == "kelev"
