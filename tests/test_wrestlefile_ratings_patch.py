import ast
import unittest

from patch_jojo_wrestlefile_ratings import patch_community, patch_ratings


COMMUNITY = """\
def route(task):
        if task in ('ratings_status','ratings_config','ratings_preview','ratings_approve','ratings_publish_approved','ratings_publish_plan','ratings_publish_event'):
            return True
"""
RATINGS = """\
def publish_event(db,now,body):
    return {}


def show_inbox(db,e,now):
    return False


def dispatch(db,now,task,body):
    if task == 'noop':
        return 200,{}
    elif task=='ratings_publish_event':return 200,publish_event(db,now,body)
"""


class WrestleFilePatchTests(unittest.TestCase):
    def test_community_allows_only_the_two_new_research_actions(self):
        patched, changed = patch_community(COMMUNITY)
        self.assertTrue(changed)
        self.assertIn("'ratings_wrestlefile_scan'", patched)
        self.assertIn("'ratings_wrestlefile_last'", patched)
        ast.parse(patched)
        again, changed_again = patch_community(patched)
        self.assertFalse(changed_again)
        self.assertEqual(again, patched)

    def test_ratings_dispatches_audited_scan_and_last_batch(self):
        patched, changed = patch_ratings(RATINGS)
        self.assertTrue(changed)
        self.assertIn('def wrestlefile_scan(body):', patched)
        self.assertIn('wrestlefile_show_ratings.scan(body.get(\\'events\\'))', patched)
        self.assertIn("elif task=='ratings_wrestlefile_scan':return 200,wrestlefile_scan(body)", patched)
        self.assertIn("elif task=='ratings_wrestlefile_last':return 200,wrestlefile_last(body)", patched)
        ast.parse(patched)
        again, changed_again = patch_ratings(patched)
        self.assertFalse(changed_again)
        self.assertEqual(again, patched)


if __name__ == '__main__':
    unittest.main()
