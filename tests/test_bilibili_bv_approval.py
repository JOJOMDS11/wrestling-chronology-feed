import ast
import importlib.util
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def load_api_source_helpers():
    """Load only the pure validators from api.py without starting the Oracle API."""
    source = (ROOT / 'api.py').read_text(encoding='utf-8')
    tree = ast.parse(source, filename='api.py')
    wanted = {'valid_source', 'canonical_url', 'approval_manual_url'}
    functions = [node for node in tree.body
                 if isinstance(node, ast.FunctionDef) and node.name in wanted]
    if {node.name for node in functions} != wanted:
        raise AssertionError('API source validation helpers were not found')
    namespace = {'re': re}
    module = ast.Module(body=functions, type_ignores=[])
    exec(compile(module, 'api.py', 'exec'), namespace)
    return namespace


def load_sync_module():
    path = ROOT / '.github' / 'scripts' / 'jojo_sync.py'
    spec = importlib.util.spec_from_file_location('jojo_sync_bv_test', path)
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


API = load_api_source_helpers()
SYNC = load_sync_module()


class BilibiliBVApprovalTests(unittest.TestCase):
    def test_api_accepts_standard_bvid_and_av_ids(self):
        self.assertTrue(API['valid_source']('bilibili', 'BV14v411y7v6'))
        self.assertTrue(API['valid_source']('bilibili', 'av123456'))
        self.assertTrue(API['valid_source']('bilibili', 'BV14v411y7v6_p2'))

    def test_api_keeps_legacy_numeric_bilibili_ids(self):
        self.assertTrue(API['valid_source']('bilibili', '123456789012'))
        self.assertTrue(API['valid_source']('okru', '123456789012'))

    def test_api_rejects_malformed_bilibili_ids(self):
        self.assertFalse(API['valid_source']('bilibili', 'BV14v411y7v'))
        self.assertFalse(API['valid_source']('bilibili', 'BV14v411y7v6_p0'))
        self.assertFalse(API['valid_source']('bilibili', 'not-a-video-id'))

    def test_approval_derives_bilibili_url_from_validated_id(self):
        derive = API['approval_manual_url']
        self.assertEqual(derive('bilibili', 'BV14v411y7v6', ''),
                         'https://www.bilibili.com/video/BV14v411y7v6/')
        self.assertEqual(derive('bilibili', 'BV14v411y7v6', 'https://example.invalid/'),
                         'https://www.bilibili.com/video/BV14v411y7v6/')
        self.assertEqual(derive('okru', '123456789012', ''), '')

    def test_api_builds_canonical_bvid_url_and_part(self):
        canonical = API['canonical_url']
        self.assertEqual(
            canonical('bilibili', 'BV14v411y7v6'),
            'https://www.bilibili.com/video/BV14v411y7v6/')
        self.assertEqual(
            canonical('bilibili', 'BV14v411y7v6_p2'),
            'https://www.bilibili.com/video/BV14v411y7v6/?p=2')
        self.assertEqual(
            canonical('bilibili', '123456789012'),
            'https://www.bilibili.tv/en/video/123456789012')

    def test_sync_keeps_bvid_in_source_key_and_published_source(self):
        video_id = 'BV14v411y7v6'
        self.assertEqual(
            SYNC.source_key({'type': 'bilibili', 'videoId': video_id}),
            ('bilibili', video_id))
        source = SYNC.approved_source({
            'platform': 'bilibili',
            'videoId': video_id,
            'thumbnailUrl': 'https://pic.bstarstatic.com/cover.jpg',
        })
        self.assertIsNotNone(source)
        self.assertEqual(
            source['url'],
            'https://www.bilibili.com/video/BV14v411y7v6/')
        self.assertEqual(source['videoId'], video_id)
        self.assertIn('thumbnail', source)

    def test_sync_keeps_bilibili_parts_and_legacy_ids(self):
        part = SYNC.approved_source({
            'platform': 'bilibili',
            'videoId': 'BV14v411y7v6_p2',
        })
        legacy = SYNC.approved_source({
            'platform': 'bilibili',
            'videoId': '123456789012',
        })
        self.assertEqual(
            part['url'],
            'https://www.bilibili.com/video/BV14v411y7v6/?p=2')
        self.assertEqual(
            legacy['url'],
            'https://www.bilibili.tv/en/video/123456789012')


if __name__ == '__main__':
    unittest.main()
