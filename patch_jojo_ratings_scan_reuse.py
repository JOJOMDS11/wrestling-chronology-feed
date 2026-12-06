#!/usr/bin/env python3
"""Reuse one exact Ratings scan across a reviewed batch and direct publication.

Fail-closed/idempotent Oracle installer. Does not change SQLite data or grants.
Python 3.6 compatible.
"""
import ast
import os
import shutil
import stat
import tempfile
import time
from pathlib import Path

ROOT = Path("/opt/jojo-okru-control")
RATINGS_MARK = "# JOJO_RATINGS_SCAN_REUSE_V1"
PUBLISH_MARK = "# JOJO_RATINGS_SCAN_REUSE_REFRESH_V1"


def replace_once(source, old, new, label):
    count = source.count(old)
    if count != 1:
        raise RuntimeError("{}: esperado 1 trecho; encontrado {}".format(label, count))
    return source.replace(old, new, 1)


def patch_ratings(source):
    if RATINGS_MARK in source:
        return source, False

    # scan() used to JSON-decode every mass10_notes payload twice. Preview is
    # still one global identity scan, so decode once and reuse the parsed object.
    source = replace_once(
        source,
        "    raw=list(db.execute(q))\n",
        "    raw=[(event,mid,json.loads(payload),co,day,title,label)\\n"
        "         for event,mid,payload,co,day,title,label in db.execute(q)]\\n",
        "jojo_ratings23.py parse note payload once",
    )
    source = replace_once(
        source,
        "        for ev in json.loads(payload).get('evidence',[]):\n",
        "        for ev in payload.get('evidence',[]):\n",
        "jojo_ratings23.py reuse parsed payload for identity pass",
    )
    source = replace_once(
        source,
        "        p=json.loads(payload)\n",
        "        p=payload\n",
        "jojo_ratings23.py reuse parsed payload for candidate pass",
    )

    start = "def preview(db,source,field):\n"
    end = "\n\n# JOJO_RATINGS_DIRECT_PUBLISH_V1\n"
    if source.count(start) != 1 or source.count(end) != 1:
        raise RuntimeError("jojo_ratings23.py: bloco preview/direct-publish não encontrado")

    a = source.index(start)
    b = source.index(end, a)
    preview_block = r'''# JOJO_RATINGS_SCAN_REUSE_V1
def _preview_from_scan(db,source,field,items,counts):
    old={r[0] for r in db.execute('SELECT fingerprint FROM mega23_approval')}
    pending=sorted(set(items)-old)
    return dict(source=source,field=field,eligible=len(items),pending=len(pending),token=digest(pending),
                blocked={k[2]:v for k,v in counts.items() if k[2]!='eligible'},
                sample=[dict(event=items[k][0]['title'],date=items[k][0]['date'],label=items[k][0]['label'],score=items[k][0].get('stars',items[k][0].get('cage')),reference=items[k][0].get('cageSource') or items[k][0]['source']) for k in pending[:15]])


def preview(db,source,field):
    if source not in SOURCES or field not in FIELDS:raise ValueError('Fonte/campo inválido')
    items,counts=scan(db,source,field)
    return _preview_from_scan(db,source,field,items,counts)
'''
    source = source[:a] + preview_block.rstrip() + source[b:]

    source = replace_once(
        source,
        "def publish_approved(db,now,event_ids=None):\n",
        "def publish_approved(db,now,event_ids=None,scan_result=None):\n",
        "Ratings publish_approved signature",
    )
    old = """    import jojo_notes_publish14 as pub
    pub.init(db)
    results=[]
"""
    new = """    # One full identity/evidence scan for the entire publication batch.
    # Reusing this immutable result avoids rescanning every local note for each event.
    approved_items=scan_result[0] if scan_result is not None else scan(db)[0]
    grants={r[0]:r[1] for r in db.execute('SELECT fingerprint,document FROM mega23_approval')}
    rows_by_event=collections.defaultdict(list)
    for fp,(row,src,field_name) in approved_items.items():
        if fp in grants:
            rows_by_event[row['event_id']].append(dict(row,authorization=grants[fp]))
    import jojo_notes_publish14 as pub
    pub.init(db)
    results=[]
"""
    source = replace_once(source, old, new, "Ratings scan cache preparation")
    source = replace_once(
        source,
        "outcome=pub.refresh(db,eid,now,queue_on_busy=False)",
        "outcome=pub.refresh(db,eid,now,queue_on_busy=False,ratings_rows=rows_by_event.get(eid,[]))",
        "Ratings cached rows passed to publisher",
    )

    start = "def approve(db,body,now,admin):\n"
    end = "\n\ndef show_inbox(db,e,now):"
    if source.count(start) != 1 or source.count(end) != 1:
        raise RuntimeError("jojo_ratings23.py: bloco approve/show_inbox não encontrado")
    a = source.index(start)
    b = source.index(end, a)
    approve_block = r'''def approve(db,body,now,admin):
    source,field=body.get('source'),body.get('field')
    doc=body.get('document')
    if body.get('confirmed') is not True or not isinstance(doc,str) or not 16<=len(doc.strip())<=800:
        raise ValueError('Informe evidência documentada de permissão de reuso, não apenas a licença do código')
    if source not in SOURCES or field not in FIELDS:
        raise ValueError('Fonte/campo inválido')

    # Validate the supplied preview token from one scan, then reuse the exact same
    # validated rows for approval, direct publication and the refreshed preview.
    all_items,all_counts=scan(db)
    items={fp:value for fp,value in all_items.items() if value[1]==source and value[2]==field}
    counts={key:value for key,value in all_counts.items() if key[0]==source and key[1]==field}
    p=_preview_from_scan(db,source,field,items,counts)
    if p['token']!=body.get('token'):
        raise ValueError('Propostas mudaram. Atualize a prévia.')

    added=0
    event_ids=set()
    for fp,(row,src,f) in sorted(items.items()):
        if db.execute(
            'INSERT OR IGNORE INTO mega23_approval VALUES(?,?,?,?,?,?,?,?)',
            (fp,row['event_id'],row['match_id'],f,src,doc.strip(),now,str(admin))
        ).rowcount:
            added+=1
            event_ids.add(row['event_id'])
    publication=publish_approved(db,now,event_ids,scan_result=(all_items,all_counts))
    fresh=_preview_from_scan(db,source,field,items,counts)
    return dict(
        fresh,
        approvedNow=added,
        publishedNow=publication['linkedNow'],
        publishResults=publication['results'],
        publicationState=publication['state']
    )
'''
    source = source[:a] + approve_block.rstrip() + source[b:]
    ast.parse(source)
    return source, True


def patch_publisher(source):
    if PUBLISH_MARK in source:
        return source, False

    source = replace_once(
        source,
        "def process(db,idx,e,card,known,approved,refs,now):\n",
        "def process(db,idx,e,card,known,approved,refs,now,ratings_rows=None):\n",
        "jojo_notes_publish14.py process signature",
    )
    source = replace_once(
        source,
        "    extra=approved_rows(db,e)\n",
        "    extra=approved_rows(db,e) if ratings_rows is None else ratings_rows\n",
        "jojo_notes_publish14.py approved rows source",
    )
    source = replace_once(
        source,
        "def refresh(db,eid,now,queue_on_busy=True):\n",
        "def refresh(db,eid,now,queue_on_busy=True,ratings_rows=None):\n",
        "jojo_notes_publish14.py refresh signature",
    )
    source = replace_once(
        source,
        "            result=process(db,idx,e,card,known,approved,refs,now)\n",
        "            result=process(db,idx,e,card,known,approved,refs,now,ratings_rows=ratings_rows)\n",
        "jojo_notes_publish14.py cached rows forwarding",
    )
    source = source.replace(
        "def process(db,idx,e,card,known,approved,refs,now,ratings_rows=None):\n",
        "def process(db,idx,e,card,known,approved,refs,now,ratings_rows=None):\n    # JOJO_RATINGS_SCAN_REUSE_REFRESH_V1\n",
        1,
    )
    ast.parse(source)
    return source, True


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
    root = ROOT
    prepared = []
    for name, patcher in (
        ("jojo_ratings23.py", patch_ratings),
        ("jojo_notes_publish14.py", patch_publisher),
    ):
        path = root / name
        if not path.is_file():
            raise SystemExit("Arquivo ausente; nenhum arquivo foi alterado: {}".format(path))
        original = path.read_text(encoding="utf-8")
        patched, changed = patcher(original)
        ast.parse(patched)
        prepared.append((path, patched, changed, path.stat()))

    changed_files = [item for item in prepared if item[2]]
    if not changed_files:
        print("Patch de reutilização da varredura já aplicado; nada a alterar.")
        return

    stamp = time.strftime("%Y%m%d-%H%M%S")
    backups = []
    for path, patched, changed, original_stat in changed_files:
        backup = path.with_name(path.name + ".bak-ratings-scan-reuse-" + stamp)
        shutil.copy2(str(path), str(backup))
        backups.append((path, backup))

    try:
        for path, patched, changed, original_stat in changed_files:
            write_atomic(path, patched, original_stat)
        for path, patched, changed, original_stat in prepared:
            ast.parse(path.read_text(encoding="utf-8"))
    except Exception:
        for path, backup in backups:
            if backup.exists():
                shutil.copy2(str(backup), str(path))
        raise

    for path, backup in backups:
        print("Atualizado:", path)
        print("Backup:", backup)
    print("Validação AST Python: OK")
    print("SQLite: não alterado")
    print("Aprovações e referências de autorização: preservadas")
    print("Aprovação: uma varredura reutilizada na validação, publicação e prévia final")
    print("Publicação direta: uma varredura compartilhada entre todos os eventos do lote")
    print("Agora execute py_compile e reinicie jojo-okru-control-api.service.")


if __name__ == "__main__":
    main()
