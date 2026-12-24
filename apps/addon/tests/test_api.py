import json
import re
from http import HTTPStatus

import pytest
from anki.collection import Collection

from hebrew_editor import ankiconnect, api
from hebrew_editor.api_response import ApiResponse
from hebrew_editor.sandbox.collection import REPO_ROOT

PAGE_READS_CONTRACT = json.loads(
    (REPO_ROOT / "tests" / "contract" / "page-reads.json").read_text(encoding="utf-8")
)


@pytest.mark.parametrize("case", PAGE_READS_CONTRACT["cases"], ids=lambda case: case["name"])
def test_answer_api_request_keeps_the_contract_it_shares_with_the_node_server(
    collection: Collection, case: dict
) -> None:
    request = case["request"]
    body = json.dumps(request["body"]).encode() if "body" in request else b""

    response = api.answer_api_request(collection, request["method"], request["path"], body)

    assert {"status": response.status, "body": response.body} == case["expectedAnswer"]


@pytest.mark.parametrize("body", [b"", b"{", b'["version"]', b"\xff"])
def test_answer_api_request_refuses_a_read_whose_body_is_not_a_json_object(
    collection: Collection, body: bytes
) -> None:
    response = api.answer_api_request(collection, "POST", "/api/anki/read", body)

    assert response.status == HTTPStatus.BAD_REQUEST


def test_answer_api_request_reports_params_an_action_does_not_take_as_a_refusal(
    collection: Collection,
) -> None:
    body = json.dumps({"action": "version", "params": {"query": ""}}).encode()

    assert api.answer_api_request(collection, "POST", "/api/anki/read", body) == ApiResponse(
        HTTPStatus.OK,
        {"result": None, "error": "version: got an unexpected keyword argument 'query'"},
    )


def test_read_actions_are_the_apps_read_allowlist() -> None:
    client = (REPO_ROOT / "packages/anki/src/client.ts").read_text(encoding="utf-8")
    match = re.search(r"const READ_ACTIONS = \[\n(.*?)\n\]", client, re.S)
    assert match is not None

    assert set(ankiconnect.READ_ACTIONS) == set(re.findall(r"'(\w+)'", match.group(1)))
