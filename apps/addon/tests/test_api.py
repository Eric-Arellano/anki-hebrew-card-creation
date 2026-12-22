import json
import re
from http import HTTPStatus

import pytest
from anki.collection import Collection

from hebrew_editor import ankiconnect, api
from hebrew_editor.sandbox.collection import REPO_ROOT

CONTRACT = json.loads((REPO_ROOT / "tests" / "contract" / "reads.json").read_text(encoding="utf-8"))


@pytest.mark.parametrize("case", CONTRACT["cases"], ids=lambda case: case["name"])
def test_answer_keeps_the_contract_it_shares_with_the_node_server(
    collection: Collection, case: dict
) -> None:
    request = case["request"]
    body = json.dumps(request["body"]).encode() if "body" in request else b""

    answer = api.answer(collection, request["method"], request["path"], body)

    assert {"status": answer.status, "body": answer.body} == case["expectedAnswer"]


@pytest.mark.parametrize("body", [b"", b"{", b'["version"]', b"\xff"])
def test_answer_refuses_a_read_whose_body_is_not_a_json_object(
    collection: Collection, body: bytes
) -> None:
    answer = api.answer(collection, "POST", "/api/anki/read", body)

    assert answer.status == HTTPStatus.BAD_REQUEST


def test_answer_reports_params_an_action_does_not_take_as_a_refusal(
    collection: Collection,
) -> None:
    body = json.dumps({"action": "version", "params": {"query": ""}}).encode()

    assert api.answer(collection, "POST", "/api/anki/read", body) == api.Answer(
        HTTPStatus.OK,
        {"result": None, "error": "version: got an unexpected keyword argument 'query'"},
    )


def test_read_actions_are_the_apps_read_allowlist() -> None:
    client = (REPO_ROOT / "packages/anki/src/client.ts").read_text(encoding="utf-8")
    match = re.search(r"const READ_ACTIONS = \[\n(.*?)\n\]", client, re.S)
    assert match is not None

    assert set(ankiconnect.READ_ACTIONS) == set(re.findall(r"'(\w+)'", match.group(1)))
