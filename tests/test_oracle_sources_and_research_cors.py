import ast
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = (ROOT / "api.py").read_text(encoding="utf-8")
TREE = ast.parse(SOURCE, filename="api.py")


def load_tag_helpers():
    assignments = {}
    functions = {}
    for node in TREE.body:
        if isinstance(node, ast.Assign):
            for target in node.targets:
                if isinstance(target, ast.Name) and target.id in {
                    "MONITOR_SOURCE_COMPANIES", "MONITOR_SOURCE_CATEGORIES"
                }:
                    assignments[target.id] = node
        elif isinstance(node, ast.FunctionDef) and node.name in {
            "_safe_source_tags", "_safe_source_tags_for_display"
        }:
            functions[node.name] = node

    required = {
        "MONITOR_SOURCE_COMPANIES", "MONITOR_SOURCE_CATEGORIES"
    }
    if set(assignments) != required or set(functions) != {
        "_safe_source_tags", "_safe_source_tags_for_display"
    }:
        raise AssertionError("Oracle source-tag helpers not found")

    nodes = [assignments["MONITOR_SOURCE_COMPANIES"],
             assignments["MONITOR_SOURCE_CATEGORIES"],
             functions["_safe_source_tags"],
             functions["_safe_source_tags_for_display"]]
    namespace = {"re": re}
    module = ast.Module(body=nodes, type_ignores=[])
    exec(compile(module, "api.py", "exec"), namespace)
    return namespace


class OracleSourceAndResearchRegressionTests(unittest.TestCase):
    def test_existing_indies_profile_tag_does_not_break_source_listing(self):
        helpers = load_tag_helpers()
        allowed = helpers["MONITOR_SOURCE_COMPANIES"]
        self.assertIn("Indies", allowed)
        self.assertEqual(
            helpers["_safe_source_tags_for_display"](
                ["WWE", "Indies"], allowed, "companhias"
            ),
            ["WWE", "Indies"],
        )

    def test_unknown_legacy_tags_are_safely_bucketed_not_http_503(self):
        helpers = load_tag_helpers()
        self.assertEqual(
            helpers["_safe_source_tags_for_display"](
                ["WWE", "A promotion added years ago"],
                helpers["MONITOR_SOURCE_COMPANIES"],
                "companhias",
            ),
            ["WWE", "Outras companhias"],
        )
        self.assertEqual(
            helpers["_safe_source_tags_for_display"](
                ["WWE", "Old category"],
                helpers["MONITOR_SOURCE_CATEGORIES"],
                "categorias",
            ),
            ["WWE", "Conteúdo misto"],
        )

    def test_events_research_is_allowed_by_preflight_on_active_handler(self):
        handlers = [
            node for node in TREE.body
            if isinstance(node, ast.ClassDef) and node.name == "Handler"
        ]
        self.assertTrue(handlers, "Oracle HTTP Handler not found")
        options = [
            node for node in handlers[-1].body
            if isinstance(node, ast.FunctionDef) and node.name == "do_OPTIONS"
        ]
        self.assertEqual(len(options), 1)
        source = ast.unparse(options[0])
        self.assertIn("/api/jojo-monitor/events/research", source)

    def test_video_review_frontend_can_build_bvid_canonical_url(self):
        js = (ROOT / "assets" / "push2fast" / "editor-audit.js").read_text(
            encoding="utf-8"
        )
        helper = next(
            line for line in js.splitlines()
            if line.startswith("function jl164Url(c){")
        )
        self.assertIn("biliSource(c)?.publicUrl", helper)


if __name__ == "__main__":
    unittest.main()
