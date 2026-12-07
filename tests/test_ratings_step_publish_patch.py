import ast
import unittest

from patch_jojo_ratings_step_publish import patch_community, patch_ratings


COMMUNITY = """\
def request(db,task,body,admin,now,mid):
    if admin:
        if task in ('ratings_status','ratings_config','ratings_preview','ratings_approve','ratings_publish_approved'):
            return ratings_request(db,task,body,now,admin)
"""

RATINGS = """\
def init(db):
    pass

def config(db,key):
    return (True,{})

class Ratings:
    @staticmethod
    def control(db):
        return (False,{})
ratings=Ratings()

def publish_approved(db,now,event_ids=None):
    return {'state':'done','eventsAttempted':1,'linkedNow':2,'results':[{'event_id':event_ids[0],'linkedNow':2}]}


def show_inbox(db,e,now):
    return False


def request(db,task,body,now,admin):
    if task=='ratings_approve':return 200,approve(db,body,now,admin)
    elif task=='ratings_publish_approved':return 200,publish_approved(db,now)
    return 200,status(db)
"""


class RatingsStepPublishPatchTests(unittest.TestCase):
    def test_community_routes_plan_and_single_event_actions(self):
        patched, changed = patch_community(COMMUNITY)
        self.assertTrue(changed)
        self.assertIn("'ratings_publish_plan'", patched)
        self.assertIn("'ratings_publish_event'", patched)
        ast.parse(patched)
        again, changed_again = patch_community(patched)
        self.assertFalse(changed_again)
        self.assertEqual(again, patched)

    def test_plan_returns_only_event_ids_and_approved_counts(self):
        patched, changed = patch_ratings(RATINGS)
        self.assertTrue(changed)
        self.assertIn("SELECT event_id,COUNT(*) FROM mega23_approval GROUP BY event_id ORDER BY event_id", patched)
        self.assertIn("notesTotal=sum(item['approved'] for item in events)", patched)
        self.assertIn("state='local_disabled'", patched)
        self.assertIn("state='paused'", patched)
        ast.parse(patched)
        again, changed_again = patch_ratings(patched)
        self.assertFalse(changed_again)
        self.assertEqual(again, patched)

    def test_single_event_endpoint_validates_and_reuses_idempotent_publisher(self):
        patched, _ = patch_ratings(RATINGS)
        self.assertIn("SELECT 1 FROM mega23_approval WHERE event_id=? LIMIT 1", patched)
        self.assertIn("return publish_approved(db,now,[event_id])", patched)
        self.assertIn("len(event_id)>240", patched)
        self.assertNotIn("CREATE TABLE", patched)
        ast.parse(patched)


if __name__ == "__main__":
    unittest.main()
