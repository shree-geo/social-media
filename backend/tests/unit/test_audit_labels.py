"""Every action we record has words for it on the Activity page, in both languages."""

import ast
import json
import re
from collections.abc import Iterator
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parents[2]
LOCALES = BACKEND.parent / "frontend" / "locales"
# Recorded without a business, so no business sees them.
OURS = {
    "PLAN_CREATED",
    "PLATFORM_SETTINGS_UPDATED",
    "PLATFORM_USER_CREATED",
    "WEBHOOK_EVENT_RETRIED",
}


def _codes(node: ast.AST) -> Iterator[str]:
    for part in ast.walk(node):
        if (
            isinstance(part, ast.Constant)
            and isinstance(part.value, str)
            and re.fullmatch(r"[A-Z]+(_[A-Z]+)*", part.value)
        ):
            yield part.value


def _recorded_actions() -> set[str]:
    found: set[str] = set()
    for file in (BACKEND / "app").rglob("*.py"):
        for node in ast.walk(ast.parse(file.read_text())):
            if isinstance(node, ast.Assign) and any(getattr(t, "id", None) == "action" for t in node.targets):
                found.update(_codes(node.value))
            if isinstance(node, ast.Call):
                name = getattr(node.func, "id", getattr(node.func, "attr", ""))
                if name == "_audit":
                    for arg in node.args:
                        found.update(_codes(arg))
                if name in {"record", "_audit"}:
                    for keyword in node.keywords:
                        if keyword.arg == "action" and not isinstance(keyword.value, ast.JoinedStr):
                            found.update(_codes(keyword.value))
    return found


@pytest.mark.skipif(not LOCALES.exists(), reason="the frontend is not beside the backend here")
@pytest.mark.parametrize("language", ["en", "ne"])
def test_every_recorded_action_has_a_label(language: str) -> None:
    labels = json.loads((LOCALES / language / "audit.json").read_text())["Audit"]["action"]
    actions = _recorded_actions()
    assert len(actions) > 40  # the search above still finds them
    assert sorted(actions - OURS - set(labels)) == []
