import ast
import unittest

from patch_jojo_ratings_direct_publish import (
    patch_community,
    patch_publisher,
    patch_ratings,
)


class DirectRatingsPatchTests(unittest.TestCase):
    def test_community_routes_publish_action(self):
        source = """def dispatch(task):
        if task in ('ratings_status','ratings_config','ratings_preview','ratings_approve'):
            return True
"""
        patched, changed = patch_community(source)
        self.assertTrue(changed)
        self.assertIn("ratings_publish_approved", patched)
        ast.parse(patched)
        second, changed_again = patch_community(patched)
        self.assertFalse(changed_again)
        self.assertEqual(second, patched)

    def test_publisher_has_non_queueing_immediate_mode(self):
        source = """def refresh(db,eid,now):
    init(db)
    event = None
    def queued():
        db.execute('INSERT OR IGNORE INTO mass14_requests VALUES(?,?)',(eid,now))
        return dict(state='queued',http_calls=0,serper_calls=0)
    if not mass.healthy():return queued()
    try:lock=(mass.STATE/'worker.lock').open('a')
    except OSError:return queued()
    with lock:
        try:fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        except BlockingIOError:return queued()
        with closing(mass.ro(mass.INDEX)) as idx:
            return process(db,idx,event,[],[],[],{},now)
"""
        patched, changed = patch_publisher(source)
        self.assertTrue(changed)
        self.assertIn("queue_on_busy=True", patched)
        self.assertIn("queue_on_busy:", patched)
        self.assertIn("worker_busy", patched)
        ast.parse(patched)
        second, changed_again = patch_publisher(patched)
        self.assertFalse(changed_again)
        self.assertEqual(second, patched)

    def test_approval_calls_publisher_and_preserves_old_approvals(self):
        source = """def approve(db,body,now,admin):
    source,field=body.get('source'),body.get('field')
    doc=body.get('document')
    p=preview(db,source,field)
    if p['token']!=body.get('token'):raise ValueError('changed')
    items,_=scan(db,source,field)
    added=0
    import jojo_notes_publish14 as pub
    pub.init(db)
    for fp,(row,src,f) in sorted(items.items()):
        if db.execute('INSERT OR IGNORE INTO mega23_approval VALUES(?,?,?,?,?,?,?,?)',(fp,row['event_id'],row['match_id'],f,src,doc.strip(),now,str(admin))).rowcount:
            db.execute('INSERT OR IGNORE INTO mass14_requests VALUES(?,?)',(row['event_id'],now));added+=1
    return dict(preview(db,source,field),approvedNow=added)


def show_inbox(db,e,now):
    return False


def request(db,task,body,now,admin):
    if task=='ratings_preview':return 200,preview(db,body.get('source'),body.get('field'))
    elif task=='ratings_approve':return 200,approve(db,body,now,admin)
    return 200,status(db)
"""
        patched, changed = patch_ratings(source)
        self.assertTrue(changed)
        self.assertIn("pub.refresh(db,eid,now,queue_on_busy=False)", patched)
        self.assertIn("ratings_publish_approved", patched)
        self.assertNotIn("INSERT OR IGNORE INTO mass14_requests", patched)
        self.assertLess(patched.index("added+=1"), patched.index("event_ids.add(row['event_id'])"))
        ast.parse(patched)
        second, changed_again = patch_ratings(patched)
        self.assertFalse(changed_again)
        self.assertEqual(second, patched)


if __name__ == "__main__":
    unittest.main()
