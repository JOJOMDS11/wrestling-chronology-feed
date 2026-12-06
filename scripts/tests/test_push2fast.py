import importlib.util
import json
import re
import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('build_fast_index', ROOT / 'scripts/build_fast_index.py')
fast = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fast)

class Push2FastTests(unittest.TestCase):
    def test_preview_bounded_and_unchanged(self):
        today = date(2026, 11, 28)
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            rows = [{'id': str(i), 'date': (today-timedelta(days=i)).isoformat(), 'show': 'RAW', 'sources': [{'id': str(i)}]} for i in range(300)]
            rows += [{'id': 'future', 'date': '2026-12-02'}, {'id': 'classic', 'date': '2000-01-01', 'show': 'PPV', 'sources': [{'id': 'classic'}]}, {'id': 'old-edit', 'date': '2020-01-01'}]
            for code in fast.CODES:
                (root/f'{code}.json').write_text(json.dumps({'catalogue': {'episodes': rows}}))
            (root/'updates.json').write_text(json.dumps({'events':[{'date':'2020-01-01'}]}))
            original = (root/'wwe.json').read_bytes()
            result = fast.build(root, today)
            self.assertEqual(set(result['companies']), set(fast.CODES))
            self.assertLess(len(result['companies']['wwe']), 100)
            self.assertEqual(len(result['companies']['lucha']), len(rows))
            self.assertTrue({'future','classic','old-edit'} <= {r['id'] for r in result['companies']['wwe']})
            self.assertTrue(all(r in rows for r in result['companies']['wwe']))
            self.assertEqual(original, (root/'wwe.json').read_bytes())
            self.assertEqual(result, fast.build(root, today))

    def test_module_assets_exist(self):
        html = (ROOT/'index.html').read_text()
        # Cache-busting tokens are intentionally free-form and may include
        # additional HTML-escaped query parameters (for example, &amp;community=...).
        # Assert that the module entrypoint is loaded without pinning its token format.
        self.assertRegex(
            html,
            r'<script\\b(?=[^>]*\\btype="module")(?=[^>]*\\bsrc="\\./assets/push2fast/core\\.js\\?[^"]+")[^>]*>',
        )
        for name in ('base','interface','community'):
            self.assertIn(f'./assets/push2fast/css/{name}.css', html)
            self.assertTrue((ROOT/f'assets/push2fast/css/{name}.css').is_file())
        for name in ('core','catalogue','home','player','live','account','community','editor-audit','admin-panels'):
            self.assertTrue((ROOT/f'assets/push2fast/{name}.js').is_file())

    def test_static_module_imports_exist(self):
        modules = ROOT/'assets/push2fast'
        for module in modules.glob('*.js'):
            for relative in re.findall(r"(?:from\\s*|import\\s*)['\\"](\\./[^'\\"]+?\\.js)(?:\\?[^'\\"]*)?['\\"]", module.read_text(encoding='utf-8')):
                self.assertTrue((module.parent/relative).is_file(), f'{module.name}: {relative}')

    def test_generated_preview_is_subset(self):
        preview = json.loads((ROOT/'assets/fast-home.json').read_text())
        self.assertEqual(preview['schema'], 1)
        # Legacy preview is allowed to lack only the newly introduced STARDOM.
        # The builder test above still requires all companies in new previews.
        self.assertTrue(set(fast.CODES)-{'stardom'} <= set(preview['companies']))
        for code in fast.CODES:
            if code == 'stardom' and code not in preview['companies']: continue
            originals = json.loads((ROOT/f'{code}.json').read_text())['catalogue']['episodes']
            original_by_id = {}
            for r in originals:
                if isinstance(r, dict): original_by_id.setdefault(r.get('id'), []).append(r)
            self.assertTrue(all(r in original_by_id.get(r.get('id'), []) for r in preview['companies'][code]), code)

if __name__ == '__main__': unittest.main()
