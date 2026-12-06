#!/usr/bin/env python3
"""JOJO Ratings: publish approved evidence synchronously, one event at a time.

Fail-closed installer for the Oracle Library server. It preserves the existing
approval rows and does not modify the SQLite database.
"""
import argparse
import ast
import os
import shutil
import stat
import tempfile
import time
from pathlib import Path

ROOT = Path("/opt/jojo-okru-control")
COMMUNITY_MARK = "# JOJO_RATINGS_DIRECT_PUBLISH_ROUTING_V1"
PUBLISH_MARK = "# JOJO_RATINGS_DIRECT_PUBLISH_REFRESH_V1"
RATINGS_MARK = "# JOJO_RATINGS_DIRECT_PUBLISH_V1"


def replace_once(source, old, new, label):
    count = source.count(old)
    if count != 1:
        raise RuntimeError(
            "{}: esperado exatamente 1 ponto de patch; encontrado {}".format(label, count)
        )
    return source.replace(old, new, 1)


def patch_community(source):
    if COMMUNITY_MARK in source:
        return source, False
    old = "        if task in ('ratings_status','ratings_config','ratings_preview','ratings_approve'):\n"
    new = (
        "        " + COMMUNITY_MARK + "\n"
        "        if task in ('ratings_status','ratings_config','ratings_preview','ratings_approve','ratings_publish_approved'):\n"
    )
    return replace_once(source, old, new, "jojo_community.py"), True


def patch_publisher(source):
    if PUBLISH_MARK in source:
        return source, False
    source = replace_once(
        source,
        "def refresh(db,eid,now):\n",
        "def refresh(db,eid,now,queue_on_busy=True):\n",
        "jojo_notes_publish14.py assinatura",
    )
    old = """    def queued():
        db.execute('INSERT OR IGNORE INTO mass14_requests VALUES(?,?)',(eid,now))
        return dict(state='queued',http_calls=0,serper_calls=0)
    if not mass.healthy():return queued()
    try:lock=(mass.STATE/'worker.lock').open('a')
    except OSError:return queued()
    with lock:
        try:fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        except BlockingIOError:return queued()
"""
    new = """    # JOJO_RATINGS_DIRECT_PUBLISH_REFRESH_V1
    def deferred(reason):
        if queue_on_busy:
            db.execute('INSERT OR IGNORE INTO mass14_requests VALUES(?,?)',(eid,now))
            return dict(state='queued',reason=reason,http_calls=0,serper_calls=0)
        return dict(state=reason,http_calls=0,serper_calls=0)
    if not mass.healthy():return deferred('index_unhealthy')
    try:lock=(mass.STATE/'worker.lock').open('a')
    except OSError:return deferred('worker_lock_unavailable')
    with lock:
        try:fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        except BlockingIOError:return deferred('worker_busy')
"""
    return replace_once(source, old, new, "jojo_notes_publish14.py bloqueio"), True


RATINGS_HELPERS = r'''# JOJO_RATINGS_DIRECT_PUBLISH_V1
def _ratings23_linked_fields(db,eid):
    """Read back actual Ratings-origin links; never infer success from a queue row."""
    found=set()
    if not exists(db,'jn1931_links'):
        return found
    for key,raw in db.execute('SELECT k,data FROM jn1931_links WHERE event_id=?',(eid,)):
        try:
            note=json.loads(raw)
        except (TypeError,ValueError):
            continue
        if not str(note.get('provider') or '').startswith('ratings23:'):
            continue
        mid=str(note.get('match_id') or '')
        if not mid:
            continue
        if type(note.get('stars')) in (int,float):
            found.add((mid,'won'))
        if type(note.get('cage')) in (int,float):
            found.add((mid,'cage'))
    return found


def publish_approved(db,now,event_ids=None):
    """Publish already-authorized Ratings rows synchronously, never enqueue a new job."""
    init(db)
    if not config(db,'local')[0]:
        return dict(state='local_disabled',eventsAttempted=0,linkedNow=0,results=[])
    if ratings.control(db)[0]:
        return dict(state='paused',eventsAttempted=0,linkedNow=0,results=[])
    if event_ids is None:
        event_ids=[r[0] for r in db.execute(
            'SELECT DISTINCT event_id FROM mega23_approval ORDER BY event_id'
        )]
    ids=sorted(set(str(eid) for eid in event_ids if eid))
    if not ids:
        return dict(state='no_approved_rows',eventsAttempted=0,linkedNow=0,results=[])
    import jojo_notes_publish14 as pub
    pub.init(db)
    results=[]
    total_linked=0
    for eid in ids:
        before=_ratings23_linked_fields(db,eid)
        # Remove the old async request for this event. The approval itself remains
        # in mega23_approval and is the durable source of truth.
        db.execute('DELETE FROM mass14_requests WHERE event_id=?',(eid,))
        try:
            outcome=pub.refresh(db,eid,now,queue_on_busy=False)
        except Exception as exc:
            outcome=dict(state='error',error=type(exc).__name__)
        after=_ratings23_linked_fields(db,eid)
        new_fields=after-before
        newly_linked=len(new_fields)
        total_linked+=newly_linked
        state=outcome.get('state','unknown')
        if state=='done':
            state='published' if newly_linked else 'no_new_link'
        item=dict(
            event_id=eid,
            state=state,
            linkedNow=newly_linked,
            eligible=int(outcome.get('ratings23_eligible') or 0)
        )
        for key in ('linked_won','linked_cage','already_linked_won',
                    'already_linked_cage','conflicts_won','conflicts_cage',
                    'reference_review_won','reference_review_cage',
                    'ambiguous_match','ratings23_eligible'):
            if key in outcome:
                item[key]=outcome[key]
        if outcome.get('error'):
            item['error']=outcome['error']
        if outcome.get('reason'):
            item['reason']=outcome['reason']
        results.append(item)
    return dict(
        state='done' if all(x['state'] in ('published','no_new_link') for x in results) else 'partial',
        eventsAttempted=len(results),
        linkedNow=total_linked,
        results=results
    )


def approve(db,body,now,admin):
    source,field=body.get('source'),body.get('field')
    doc=body.get('document')
    if body.get('confirmed') is not True or not isinstance(doc,str) or not 16<=len(doc.strip())<=800:
        raise ValueError('Informe evidência documentada de permissão de reuso, não apenas a licença do código')
    p=preview(db,source,field)
    if p['token']!=body.get('token'):
        raise ValueError('Propostas mudaram. Atualize a prévia.')
    items,_=scan(db,source,field)
    added=0
    event_ids=set()
    for fp,(row,src,f) in sorted(items.items()):
        if db.execute(
            'INSERT OR IGNORE INTO mega23_approval VALUES(?,?,?,?,?,?,?,?)',
            (fp,row['event_id'],row['match_id'],f,src,doc.strip(),now,str(admin))
        ).rowcount:
            added+=1
            event_ids.add(row['event_id'])
    publication=publish_approved(db,now,event_ids)
    fresh=preview(db,source,field)
    return dict(
        fresh,
        approvedNow=added,
        publishedNow=publication['linkedNow'],
        publishResults=publication['results'],
        publicationState=publication['state']
    )
'''


def patch_ratings(source):
    if RATINGS_MARK in source:
        return source, False
    start = "def approve(db,body,now,admin):\n"
    end = "\n\ndef show_inbox(db,e,now):"
    if source.count(start) != 1 or source.count(end) != 1:
        raise RuntimeError("jojo_ratings23.py: bloco approve/show_inbox não encontrado exatamente uma vez")
    a = source.index(start)
    b = source.index(end, a)
    source = source[:a] + RATINGS_HELPERS.rstrip() + source[b:]
    old = "    elif task=='ratings_approve':return 200,approve(db,body,now,admin)\n"
    new = (
        "    elif task=='ratings_approve':return 200,approve(db,body,now,admin)\n"
        "    elif task=='ratings_publish_approved':return 200,publish_approved(db,now)\n"
    )
    source = replace_once(source, old, new, "jojo_ratings23.py dispatcher")
    return source, True


PATCHERS = (
    ("jojo_community.py", patch_community),
    ("jojo_notes_publish14.py", patch_publisher),
    ("jojo_ratings23.py", patch_ratings),
)


def write_atomic(path, content, original_stat):
    fd, temporary = tempfile.mkstemp(prefix=path.name + ".", suffix=".tmp", dir=str(path.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as stream:
            stream.write(content)
            stream.flush()
            os.fsync(stream.fileno())
        os.chmod(temporary, stat.S_IMODE(original_stat.st_mode))
        os.chown(temporary, original_stat.st_uid, original_stat.st_gid)
        os.replace(temporary, str(path))
        directory_fd = os.open(str(path.parent), os.O_RDONLY)
        try:
            os.fsync(directory_fd)
        finally:
            os.close(directory_fd)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)


def main():
    parser = argparse.ArgumentParser(description="Ativa publicação direta de Ratings na Oracle JOJO Library.")
    parser.add_argument("--root", default=str(ROOT), help="Diretório dos módulos Python da Oracle")
    args = parser.parse_args()
    root = Path(args.root)
    prepared = []
    # Validate every target before changing any file.
    for name, patcher in PATCHERS:
        path = root / name
        if not path.is_file():
            raise SystemExit("Arquivo ausente; nenhum arquivo foi alterado: {}".format(path))
        original = path.read_text(encoding="utf-8")
        patched, changed = patcher(original)
        ast.parse(patched)
        prepared.append((path, original, patched, changed, path.stat()))
    changed_files = [item for item in prepared if item[3]]
    if not changed_files:
        print("Patch já aplicado nos três módulos; nada a alterar.")
        return
    stamp = time.strftime("%Y%m%d-%H%M%S")
    backups = []
    for path, original, patched, changed, original_stat in changed_files:
        backup = path.with_name(path.name + ".bak-ratings-direct-" + stamp)
        shutil.copy2(str(path), str(backup))
        backups.append((path, backup))
    try:
        for path, original, patched, changed, original_stat in changed_files:
            write_atomic(path, patched, original_stat)
        for path, original, patched, changed, original_stat in prepared:
            ast.parse((root / path.name).read_text(encoding="utf-8"))
    except Exception:
        # Restore every target already replaced; keep backups for manual recovery too.
        for path, backup in backups:
            if backup.exists():
                shutil.copy2(str(backup), str(path))
        raise
    for path, backup in backups:
        print("Atualizado:", path)
        print("Backup:", backup)
    print("Validação AST Python: OK")
    print("SQLite: não alterado")
    print("Aprovações existentes em mega23_approval: preservadas")
    print("Ação nova: community_mega21_ratings_publish_approved")
    print("Publicação direta: uma rodada por evento; sem criar nova entrada na fila")
    print("Agora execute py_compile e reinicie jojo-okru-control-api.service.")


if __name__ == "__main__":
    main()
