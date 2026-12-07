#!/usr/bin/env python3
"""Add per-show progress endpoints for the existing direct Ratings publisher.

The patch only changes Python routing/helpers. It does not migrate or write the
SQLite database; each event is published through the already-installed,
idempotent publish_approved() implementation.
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
COMMUNITY_MARK = "# JOJO_RATINGS_STEP_PUBLISH_ROUTING_V1"
RATINGS_MARK = "# JOJO_RATINGS_STEP_PUBLISH_V1"


def replace_once(source, old, new, label):
    count = source.count(old)
    if count != 1:
        raise RuntimeError(
            "{}: esperado exatamente 1 ponto; encontrado {}".format(label, count)
        )
    return source.replace(old, new, 1)


def patch_community(source):
    if COMMUNITY_MARK in source:
        return source, False
    old = "        if task in ('ratings_status','ratings_config','ratings_preview','ratings_approve','ratings_publish_approved'):\n"
    new = (
        "        " + COMMUNITY_MARK + "\n"
        "        if task in ('ratings_status','ratings_config','ratings_preview','ratings_approve','ratings_publish_approved','ratings_publish_plan','ratings_publish_event'):\n"
    )
    return replace_once(source, old, new, "jojo_community.py rota Ratings"), True


RATINGS_HELPERS = r'''# JOJO_RATINGS_STEP_PUBLISH_V1
def publish_plan(db):
    """Return only event IDs and approved-row counts for a safe sequential UI queue."""
    init(db)
    if not config(db,'local')[0]:
        return dict(state='local_disabled',events=[],eventsTotal=0,notesTotal=0)
    if ratings.control(db)[0]:
        return dict(state='paused',events=[],eventsTotal=0,notesTotal=0)
    rows=db.execute(
        'SELECT event_id,COUNT(*) FROM mega23_approval GROUP BY event_id ORDER BY event_id'
    ).fetchall()
    events=[dict(event_id=str(row[0]),approved=int(row[1] or 0)) for row in rows if row[0]]
    return dict(
        state='ready' if events else 'no_approved_rows',
        events=events,
        eventsTotal=len(events),
        notesTotal=sum(item['approved'] for item in events)
    )


def publish_event(db,now,body):
    """Publish one event from the previously returned plan; safe to retry."""
    event_id=body.get('event_id')
    if not isinstance(event_id,str) or not event_id.strip() or len(event_id)>240:
        raise ValueError('Show inválido para publicação.')
    event_id=event_id.strip()
    exists=db.execute(
        'SELECT 1 FROM mega23_approval WHERE event_id=? LIMIT 1',(event_id,)
    ).fetchone()
    if not exists:
        return dict(state='no_approved_rows',eventsAttempted=0,linkedNow=0,results=[])
    return publish_approved(db,now,[event_id])
'''


def patch_ratings(source):
    if RATINGS_MARK in source:
        return source, False
    end = "\n\ndef show_inbox(db,e,now):"
    if source.count(end) != 1:
        raise RuntimeError("jojo_ratings23.py: ponto show_inbox não encontrado exatamente uma vez")
    source = source.replace(end, "\n\n" + RATINGS_HELPERS.rstrip() + end, 1)
    old = "    elif task=='ratings_publish_approved':return 200,publish_approved(db,now)\n"
    new = (
        old
        + "    elif task=='ratings_publish_plan':return 200,publish_plan(db)\n"
        + "    elif task=='ratings_publish_event':return 200,publish_event(db,now,body)\n"
    )
    source = replace_once(source, old, new, "jojo_ratings23.py dispatcher")
    return source, True


PATCHERS = (
    ("jojo_community.py", patch_community),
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
    parser = argparse.ArgumentParser(
        description="Habilita publicação Ratings por show com progresso confirmado."
    )
    parser.add_argument("--root", default=str(ROOT), help="Diretório dos módulos Python da Oracle")
    args = parser.parse_args()
    root = Path(args.root)
    prepared = []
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
        print("Patch de publicação por show já aplicado; nada a alterar.")
        return

    stamp = time.strftime("%Y%m%d-%H%M%S")
    backups = []
    for path, original, patched, changed, original_stat in changed_files:
        backup = path.with_name(path.name + ".bak-ratings-step-publish-" + stamp)
        shutil.copy2(str(path), str(backup))
        backups.append((path, backup))

    try:
        for path, original, patched, changed, original_stat in changed_files:
            write_atomic(path, patched, original_stat)
        for path, original, patched, changed, original_stat in prepared:
            ast.parse((root / path.name).read_text(encoding="utf-8"))
    except Exception:
        for path, backup in backups:
            if backup.exists():
                shutil.copy2(str(backup), str(path))
        raise

    for path, backup in backups:
        print("Atualizado:", path)
        print("Backup:", backup)
    print("Validação AST Python: OK")
    print("SQLite: não alterado; nenhuma migração executada")
    print("Aprovações em mega23_approval: preservadas")
    print("Ações novas: community_mega21_ratings_publish_plan e community_mega21_ratings_publish_event")
    print("Cada show é publicado individualmente; a tela atualiza o progresso com resultados reais.")
    print("Reinicie jojo-okru-control-api.service após validar o py_compile.")


if __name__ == "__main__":
    main()
