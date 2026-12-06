import ast
import unittest

from patch_jojo_ratings_scan_reuse import patch_ratings, patch_publisher


RATINGS_SOURCE = """\
def scan(db):
    q='SELECT * FROM mass10_notes'
    raw=list(db.execute(q))
    for event,mid,payload,co,day,title,label in raw:
        for ev in json.loads(payload).get('evidence',[]):
            pass
    for event,mid,payload,co,day,title,label in raw:
        p=json.loads(payload)
        pass
    return {},{}


def preview(db,source,field):
    if source not in SOURCES or field not in FIELDS:raise ValueError('Fonte/campo inválido')
    items,counts=scan(db,source,field)
    old={r[0] for r in db.execute('SELECT fingerprint FROM mega23_approval')}
    pending=sorted(set(items)-old)
    return dict(source=source,field=field,eligible=len(items),pending=len(pending),token=digest(pending),
                blocked={k[2]:v for k,v in counts.items() if k[2]!='eligible'})

# JOJO_RATINGS_DIRECT_PUBLISH_V1
def publish_approved(db,now,event_ids=None):
    if event_ids is None:
        event_ids=[r[0] for r in db.execute('SELECT DISTINCT event_id FROM mega23_approval ORDER BY event_id')]
    import jojo_notes_publish14 as pub
    pub.init(db)
    results=[]
    for eid in event_ids:
        outcome=pub.refresh(db,eid,now,queue_on_busy=False)
        results.append(outcome)
    return dict(results=results)


def approve(db,body,now,admin):
    source,field=body.get('source'),body.get('field')
    p=preview(db,source,field)
    if p['token']!=body.get('token'):
        raise ValueError('Propostas mudaram. Atualize a prévia.')
    items,_=scan(db,source,field)
    added=0
    for fp,(row,src,f) in sorted(items.items()):
        if db.execute('INSERT OR IGNORE INTO mega23_approval VALUES(?,?,?,?,?,?,?,?)',(fp,row['event_id'],row['match_id'],f,src,doc.strip(),now,str(admin))).rowcount:
            added+=1
    return dict(preview(db,source,field),approvedNow=added)


def show_inbox(db,e,now):
    return False
"""


PUBLISHER_SOURCE = """\
def process(db,idx,e,card,known,approved,refs,now):
    from jojo_ratings23 import approved_rows
    extra=approved_rows(db,e)
    result=extra
    return result


def refresh(db,eid,now,queue_on_busy=True):
    with lock:
        with closing(index):
            result=process(db,idx,e,card,known,approved,refs,now)
            return result
"""


class RatingsScanReusePatchTests(unittest.TestCase):
    def test_approval_reuses_same_scan_for_validation_publish_and_final_preview(self):
        patched, changed = patch_ratings(RATINGS_SOURCE)
        self.assertTrue(changed)
        self.assertIn("raw=[(event,mid,json.loads(payload)", patched)
        self.assertIn("for ev in payload.get('evidence',[])", patched)
        self.assertIn("p=payload", patched)
        self.assertIn("all_items,all_counts=scan(db)", patched)
        self.assertIn("scan_result=(all_items,all_counts)", patched)
        self.assertIn("fresh=_preview_from_scan(db,source,field,items,counts)", patched)
        self.assertIn("rows_by_event[row['event_id']].append", patched)
        self.assertIn("ratings_rows=rows_by_event.get(eid,[])", patched)
        self.assertIn("if source not in SOURCES or field not in FIELDS", patched)
        ast.parse(patched)

        second, changed_again = patch_ratings(patched)
        self.assertFalse(changed_again)
        self.assertEqual(second, patched)

    def test_publisher_accepts_prevalidated_rows_without_rescanning(self):
        patched, changed = patch_publisher(PUBLISHER_SOURCE)
        self.assertTrue(changed)
        self.assertIn("def process(db,idx,e,card,known,approved,refs,now,ratings_rows=None):", patched)
        self.assertIn("extra=approved_rows(db,e) if ratings_rows is None else ratings_rows", patched)
        self.assertIn("def refresh(db,eid,now,queue_on_busy=True,ratings_rows=None):", patched)
        self.assertIn("ratings_rows=ratings_rows", patched)
        ast.parse(patched)

        second, changed_again = patch_publisher(patched)
        self.assertFalse(changed_again)
        self.assertEqual(second, patched)


if __name__ == "__main__":
    unittest.main()

# Regression coverage for preview, approval, and batch scan reuse.
