import json
import re
from collections.abc import Callable
from http import HTTPStatus

import pytest

from hebrew_editor import ankiconnect
from hebrew_editor.api_response import ApiResponse
from hebrew_editor.sandbox.collection import REPO_ROOT

PAGE_READS_CONTRACT = json.loads(
    (REPO_ROOT / "tests" / "contract" / "page-reads.json").read_text(encoding="utf-8")
)


@pytest.mark.parametrize("case", PAGE_READS_CONTRACT["cases"], ids=lambda case: case["name"])
def test_reads_keep_the_contract_they_share_with_the_node_server(
    ask: Callable[[str, str, bytes], ApiResponse], case: dict
) -> None:
    request = case["request"]
    body = json.dumps(request["body"]).encode() if "body" in request else b""

    response = ask(request["method"], request["path"], body)

    assert {"status": response.status, "body": response.body} == case["expectedAnswer"]


@pytest.mark.parametrize("body", [b"", b"{", b'["version"]', b"\xff"])
def test_a_read_whose_body_is_not_a_json_object_is_refused(
    ask: Callable[[str, str, bytes], ApiResponse], body: bytes
) -> None:
    response = ask("POST", "/api/anki/read", body)

    assert response.status == HTTPStatus.BAD_REQUEST


def test_a_read_reports_params_its_action_does_not_take(
    ask: Callable[[str, str, bytes], ApiResponse],
) -> None:
    body = json.dumps({"action": "version", "params": {"query": ""}}).encode()

    assert ask("POST", "/api/anki/read", body) == ApiResponse(
        HTTPStatus.OK,
        {"result": None, "error": "version: got an unexpected keyword argument 'query'"},
    )


def test_an_unknown_request_is_not_found(ask: Callable[[str, str, bytes], ApiResponse]) -> None:
    for method, path in [("GET", "/api/unknown"), ("GET", "/api/anki/read")]:
        assert ask(method, path, b"") == ApiResponse(HTTPStatus.NOT_FOUND, {"message": "Not found"})


def test_read_actions_are_the_apps_read_allowlist() -> None:
    client = (REPO_ROOT / "packages/anki/src/client.ts").read_text(encoding="utf-8")
    match = re.search(r"const READ_ACTIONS = \[\n(.*?)\n\]", client, re.S)
    assert match is not None

    assert set(ankiconnect.READ_ACTIONS) == set(re.findall(r"'(\w+)'", match.group(1)))


def test_the_draft_is_kept_until_the_page_sends_null(
    ask: Callable[[str, str, bytes], ApiResponse],
) -> None:
    draft = {"word": "כֶּלֶב"}

    assert ask("POST", "/api/draft", json.dumps(draft).encode()).status == HTTPStatus.OK
    assert ask("GET", "/api/draft", b"") == ApiResponse(HTTPStatus.OK, draft)

    assert ask("POST", "/api/draft", b"null").status == HTTPStatus.OK
    assert ask("GET", "/api/draft", b"") == ApiResponse(HTTPStatus.OK, None)


def test_the_last_draft_is_kept_when_the_next_is_not_json(
    ask: Callable[[str, str, bytes], ApiResponse],
) -> None:
    ask("POST", "/api/draft", b'"kelev"')

    assert ask("POST", "/api/draft", b"{").status == HTTPStatus.BAD_REQUEST
    assert ask("GET", "/api/draft", b"").body == "kelev"
