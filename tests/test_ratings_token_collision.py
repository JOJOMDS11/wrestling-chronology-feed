#!/usr/bin/env python3
"""Regression tests for JOJO Ratings preview/member-session token separation."""
import ast
import importlib.util
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PATCHER = ROOT / "patch_jojo_ratings_token_collision.py"
CHAT = ROOT / "jojo_chat.py"

spec = importlib.util.spec_from_file_location("ratings_token_patcher", PATCHER)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

fixture = """def request(body):
    if True:
            action=body.get('action')
            row=session(db,body.get('token'),now)
            return row
"""
patched, changed = module.patch_source(fixture)
assert changed is True
ast.parse(patched)
assert "body.get('member_token')" in patched
assert "action == 'community_mega21_ratings_approve'" in patched
assert "else body.get('token')" in patched
assert "row=session(db,session_token,now)" in patched

again, changed_again = module.patch_source(patched)
assert changed_again is False
assert again == patched

try:
    module.patch_source("def request(body):\n    return None\n")
except RuntimeError:
    pass
else:
    raise AssertionError("Patcher must stop without a unique authentication anchor")

oracle = CHAT.read_text(encoding="utf-8")
assert module.MARKER in oracle
assert "row=session(db,session_token,now)" in oracle
assert "code, result = jojo_community.request(db,body,admin,now,mid)" in oracle
assert "community_member_list_visibility(result, admin)" in oracle
print("PASS: preview token and Oracle member session remain separate; patcher is idempotent.")
