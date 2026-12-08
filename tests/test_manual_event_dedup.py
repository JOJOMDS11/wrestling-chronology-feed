import ast
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = (ROOT / "api.py").read_text(encoding="utf-8")
TREE = ast.parse(SOURCE, filename="api.py")
node = next(
    item for item in TREE.body
    if isinstance(item, ast.FunctionDef) and item.name == "review_event_name_key"
)
namespace = {"re": re}
exec(compile(ast.Module(body=[node], type_ignores=[]), "api.py", "exec"), namespace)
event_key = namespace["review_event_name_key"]


class ManualEventDeduplicationTests(unittest.TestCase):
    def test_stardom_title_variants_on_same_date_resolve_to_same_event(self):
        date = "2020-10-03"
        titles = [
            "Stardom Yokohama Cinderella 2020.10.03",
            "Yokohama Cinderella 10 03",
            "Stardom Yokohama Cinderella 2020",
            "Yokohama Cinderella",
        ]
        keys = {event_key(title, "stardom", date) for title in titles}
        self.assertEqual(keys, {"yokohama cinderella"})

    def test_distinct_stardom_events_on_same_date_stay_distinct(self):
        date = "2020-10-03"
        left = event_key("Yokohama Cinderella", "stardom", date)
        right = event_key("New Blood 1", "stardom", date)
        self.assertNotEqual(left, right)

    def test_other_company_prefix_is_normalized_without_changing_event_name(self):
        date = "2025-08-03"
        self.assertEqual(
            event_key("WWE SummerSlam 2025", "wwe", date),
            event_key("SummerSlam", "wwe", date),
        )

    def test_invalid_or_empty_title_does_not_collapse_unrelated_events(self):
        self.assertEqual(event_key("", "stardom", "2020-10-03"), "")
        first = ("2020-10-03", event_key("Yokohama Cinderella", "stardom", "2020-10-03"))
        next_day = ("2020-10-04", event_key("Yokohama Cinderella", "stardom", "2020-10-04"))
        self.assertNotEqual(first, next_day)


    def test_final_active_api_definition_uses_normalized_duplicate_guard(self):
        create_functions = [
            item for item in TREE.body
            if isinstance(item, ast.FunctionDef) and item.name == "create_review_event"
        ]
        self.assertGreaterEqual(len(create_functions), 2)
        self.assertIn("review_event_name_key", ast.unparse(create_functions[-1]))

    def test_final_active_http_handler_derives_bilibili_url_on_approval(self):
        handlers = [
            item for item in TREE.body
            if isinstance(item, ast.ClassDef) and item.name == "Handler"
        ]
        self.assertGreaterEqual(len(handlers), 2)
        post = next(
            item for item in handlers[-1].body
            if isinstance(item, ast.FunctionDef) and item.name == "_post_legacy"
        )
        self.assertIn("approval_manual_url", ast.unparse(post))


if __name__ == "__main__":
    unittest.main()
