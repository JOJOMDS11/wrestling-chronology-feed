#!/usr/bin/env python3
"""Enable source-free, notes-only updates for already-linked JOJO Oracle cards.

Fail-closed and idempotent. Creates timestamped backups, validates all Python
before replacing files, and does not access or migrate SQLite.
"""
import ast
import os
import shutil
import stat
import tempfile
import time
from pathlib import Path

ROOT = Path("/opt/jojo-okru-control")
NOTES_MARK = "# JOJO_NOTES_OPTIONAL_REFERENCE_FOR_RATINGS_ONLY_V1"
MANUAL_MARK = "# JOJO_MANUAL_RATINGS_ONLY_NO_CARD_MUTATION_V1"


def replace_once(source, old, new, label):
    count = source.count(old)
    if count != 1:
        raise RuntimeError("{}: esperado 1 trecho; encontrado {}".format(label, count))
    return source.replace(old, new, 1)


def patch_notes(source):
    if NOTES_MARK in source:
        return source, False
    source = replace_once(source, "def valid(m):\n", "def valid(m, allow_missing_refs=False):\n", "jojo_notes1929.valid assinatura")
    old = r"""        p=urlsplit(out[ref]);q=parse_qs(p.query)
        if p.scheme!='https' or not p.hostname or p.username or p.password:raise ValueError('Referência HTTPS obrigatória')
        if name=='cage' and (p.hostname not in ('cagematch.net','www.cagematch.net') or q.get('id')!=['111'] or not re.fullmatch(r'\d+',q.get('nr',[''])[0])):raise ValueError('Referência CAGEMATCH deve apontar à luta exata')
        out[name]=v
"""
    new = r"""        # JOJO_NOTES_OPTIONAL_REFERENCE_FOR_RATINGS_ONLY_V1
        if not out[ref] and allow_missing_refs:
            out.pop(ref,None)
        else:
            p=urlsplit(out[ref]);q=parse_qs(p.query)
            if p.scheme!='https' or not p.hostname or p.username or p.password:raise ValueError('Referência HTTPS obrigatória')
            if name=='cage' and (p.hostname not in ('cagematch.net','www.cagematch.net') or q.get('id')!=['111'] or not re.fullmatch(r'\d+',q.get('nr',[''])[0])):raise ValueError('Referência CAGEMATCH deve apontar à luta exata')
        out[name]=v
"""
    return replace_once(source, old, new, "jojo_notes1929.valid URL validation"), True


RATINGS_HELPER = r'''def approve_ratings_only(db,e,plan,now):
    """Save ratings against existing match IDs without touching card rows or card metadata."""
    if plan['event']!=e['id'] or plan['signature']!=card_signature(db,e['id']):
        raise ValueError('Card alterado; gere uma nova prévia')
    if plan.get('duplicates'):
        raise ValueError('Há registros duplicados no card; notas não foram aplicadas.')
    current=rows_for(db,e)
    notes.init_links(db)
    db.execute('SAVEPOINT apply_ratings_only30')
    try:
        saved_count=0
        for item in plan.get('changes',[]):
            ident=item.get('existing')
            if not ident:
                raise ValueError('Ainda não tem card vinculado a todas as lutas. Nenhuma nota foi aplicada.')
            row=db.execute('SELECT label FROM jc_matches WHERE id=? AND event_id=?',(ident,e['id'])).fetchone()
            if not row:
                raise ValueError('Luta do card não encontrada. Nenhuma nota foi aplicada.')
            label=row[0]
            rating=dict(item.get('ratings') or {})
            if not ('stars' in rating or 'cage' in rating):
                continue
            local=local_match(current,label)
            # Keep any exact fight references that were already recorded.
            for field,ref in (('stars','source'),('cage','cageSource')):
                if field in rating and not rating.get(ref) and local.get(ref):
                    rating[ref]=local[ref]
            rating=notes.valid(dict(rating,company=e['company'],date=e['date'],title=e['title'],label=label),
                               allow_missing_refs=True)
            rating.update(event_id=e['id'],match_id=ident,manualVerifiedAt=now)
            if 'cage' in rating:
                rating['cageImportedAt']=now
            key=digest([e['id'],ident,notes.participants(label),rating.get('source'),
                        rating.get('cageSource'),rating.get('stars'),rating.get('cage')])
            db.execute('INSERT OR IGNORE INTO jn1931_links VALUES(?,?,?)',(key,e['id'],as_json(rating)))
            saved_count+=1
        if saved_count==0:
            raise ValueError('Nenhuma nota WON ou CAGEMATCH válida foi recebida.')
        db.execute('RELEASE apply_ratings_only30')
        return saved_count
    except Exception:
        db.execute('ROLLBACK TO apply_ratings_only30')
        db.execute('RELEASE apply_ratings_only30')
        raise


'''


def patch_manual(source):
    if MANUAL_MARK in source:
        return source, False

    old_head = """def plan_card(db,e,body,now,ordered=False):
    from jojo_card_reconcile30 import side_key, topology, phase, RESULT
    source=community.url(body.get('source',''))
    if not source:
        raise ValueError('Informe uma fonte HTTPS para o card.')
"""
    new_head = """def plan_card(db,e,body,now,ordered=False):
    from jojo_card_reconcile30 import side_key, topology, phase, RESULT
    # JOJO_MANUAL_RATINGS_ONLY_NO_CARD_MUTATION_V1
    ratings_only=body.get('ratingsOnly') is True or body.get('mode')=='ratings_only'
    source=community.url(body.get('source',''))
    if not source and not ratings_only:
        raise ValueError('Informe uma fonte HTTPS para o card.')
"""
    source = replace_once(source, old_head, new_head, "jojo_manual_rc5.plan_card source gate")
    source = replace_once(source, "    full=body.get('complete') is True\n",
                          "    full=body.get('complete') is True and not ratings_only\n",
                          "jojo_manual_rc5.plan_card full-card flag")
    old_validation = "        rating=notes.valid(dict(raw,company=e['company'],date=e['date'],title=e['title'],label=label)) if 'stars' in raw or 'cage' in raw else {}\n"
    new_validation = "        rating=notes.valid(dict(raw,company=e['company'],date=e['date'],title=e['title'],label=label),allow_missing_refs=ratings_only) if 'stars' in raw or 'cage' in raw else {}\n"
    source = replace_once(source, old_validation, new_validation, "jojo_manual_rc5.plan_card notes.valid")

    old_topology = "    mapped,merges=topology(db,e,inputs,full)\n    changes=[]\n"
    new_topology = """    mapped,merges=topology(db,e,inputs,full)
    if ratings_only and (merges or any(not mapped.get(i) for i in range(len(inputs)))):
        raise ValueError('Ainda não tem card vinculado a todas as lutas. Nenhuma nota foi aplicada.')
    changes=[]
"""
    source = replace_once(source, old_topology, new_topology, "jojo_manual_rc5.plan_card topology")

    old_conflict = """        for name in ('stars','cage'):
            if name in rating and (name in saved and rating[name]!=saved[name] or saved.get(('won' if name=='stars' else 'cage')+'State')=='ambiguous'):
                raise ValueError('Nota existente diferente ou ambígua em '+label+'.')
        stip=item['stipulation']
        fill=bool(existing and stip and (not existing['stipulation'] or phase(stip) and not phase(existing['stipulation'])))
"""
    new_conflict = """        for name in ('stars','cage'):
            if not ratings_only and name in rating and (name in saved and rating[name]!=saved[name] or saved.get(('won' if name=='stars' else 'cage')+'State')=='ambiguous'):
                raise ValueError('Nota existente diferente ou ambígua em '+label+'.')
        stip='' if ratings_only else item['stipulation']
        fill=bool(not ratings_only and existing and stip and (not existing['stipulation'] or phase(stip) and not phase(existing['stipulation'])))
"""
    source = replace_once(source, old_conflict, new_conflict, "jojo_manual_rc5.plan_card conflict/card fields")

    old_change = """        changes.append(dict(label=item['label'],stipulation=stip,duration=item['duration'],
                            existing=existing['id'] if existing else None,fillStipulation=fill,ratings=rating,
                            action='add' if not existing else 'enrich' if fill else 'associate',
                            position=i if full or ordered else None,
                            reorder=bool(existing and (full or ordered) and existing['position']!=i)))
"""
    new_change = """        changes.append(dict(label=item['label'],stipulation=stip,duration=None if ratings_only else item['duration'],
                            existing=existing['id'] if existing else None,fillStipulation=fill,ratings=rating,
                            action='associate' if ratings_only else 'add' if not existing else 'enrich' if fill else 'associate',
                            position=None if ratings_only else i if full or ordered else None,
                            reorder=bool(not ratings_only and existing and (full or ordered) and existing['position']!=i)))
"""
    source = replace_once(source, old_change, new_change, "jojo_manual_rc5.plan_card changes")

    old_return = """    return dict(event=e['id'],source=source,reference=reference,state=state,changes=changes,duplicates=merges,
                version=(previous['version'] if previous else 0)+1,signature=card_signature(db,e['id']))
"""
    new_return = """    return dict(event=e['id'],source=source,reference=reference,state=state,changes=changes,duplicates=merges,
                version=(previous['version'] if previous else 0)+1,signature=card_signature(db,e['id']),
                ratingsOnly=ratings_only)
"""
    source = replace_once(source, old_return, new_return, "jojo_manual_rc5.plan_card return")

    source = replace_once(source, "def approve_card(db,e,plan,now):\n",
                          RATINGS_HELPER + "def approve_card(db,e,plan,now):\n",
                          "jojo_manual_rc5 approve_ratings_only helper insertion")
    source = replace_once(
        source,
        "def approve_card(db,e,plan,now):\n    from jojo_card_reconcile30 import init as reconcile_init,merge\n",
        "def approve_card(db,e,plan,now):\n    if plan.get('ratingsOnly'):\n        approve_ratings_only(db,e,plan,now)\n        return\n    from jojo_card_reconcile30 import init as reconcile_init,merge\n",
        "jojo_manual_rc5 approve_card ratings-only dispatch",
    )
    old_meta = """        approve_card(db,e,plan,now)
        import jojo_metadata_rc7 as meta
        if len([x for x in meta.catalog(db).values() if meta.event_key(x)==meta.event_key(e)])==1:
            meta.associate(db,e,meta.index_notes(db).get(meta.event_key(e),[]),0)
"""
    new_meta = """        approve_card(db,e,plan,now)
        if not plan.get('ratingsOnly'):
            import jojo_metadata_rc7 as meta
            if len([x for x in meta.catalog(db).values() if meta.event_key(x)==meta.event_key(e)])==1:
                meta.associate(db,e,meta.index_notes(db).get(meta.event_key(e),[]),0)
"""
    source = replace_once(source, old_meta, new_meta, "jojo_manual_rc5 request approve metadata side effect")
    return source, True


PATCHERS = (
    ("jojo_notes1929.py", patch_notes),
    ("jojo_manual_rc5.py", patch_manual),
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
    root = Path(os.environ.get("JOJO_ROOT", str(ROOT)))
    prepared = []
    # Prepare and parse every file before changing any of them.
    for name, patcher in PATCHERS:
        path = root / name
        if not path.is_file():
            raise SystemExit("Arquivo ausente; nenhum arquivo foi alterado: {}".format(path))
        original = path.read_text(encoding="utf-8")
        patched, changed = patcher(original)
        ast.parse(patched)
        prepared.append((path, patched, changed, path.stat()))

    changed_files = [item for item in prepared if item[2]]
    if not changed_files:
        print("Patch ratings-only sem HTTPS já aplicado; nada a alterar.")
        return

    stamp = time.strftime("%Y%m%d-%H%M%S")
    backups = []
    for path, patched, changed, original_stat in changed_files:
        backup = path.with_name(path.name + ".bak-ratings-only-no-reference-" + stamp)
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
    print("SQLite: não alterado; nenhuma migração executada")
    print("ratings_only: não exige fonte HTTPS e só grava notas em lutas já vinculadas")
    print("Card, participantes, estipulações, ordem e metadados do evento: preservados")
    print("Reinicie jojo-okru-control-api.service após validar o patch.")


if __name__ == "__main__":
    main()
