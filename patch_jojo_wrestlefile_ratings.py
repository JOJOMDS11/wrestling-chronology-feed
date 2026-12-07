#!/usr/bin/env python3
"""Install the audited WrestleFile event-rating research action on the Oracle.

Only adds two community tasks and copies a standalone read-only scraper module.
No database schema, SQLite rows, CAGEMATCH queue, api.py, or approvals are changed.
"""
import argparse
import ast
import os
import shutil
import stat
import tempfile
from pathlib import Path

ROOT = Path('/opt/jojo-okru-control')
COMMUNITY_MARK = '# JOJO_WRESTLEFILE_SHOW_RATINGS_ROUTING_V1'
RATINGS_MARK = '# JOJO_WRESTLEFILE_SHOW_RATINGS_V1'


def replace_once(source, old, new, label):
    count = source.count(old)
    if count != 1:
        raise RuntimeError('{}: esperado exatamente 1 ponto; encontrado {}'.format(label, count))
    return source.replace(old, new, 1)


def patch_community(source):
    if COMMUNITY_MARK in source:
        return source, False
    old = "        if task in ('ratings_status','ratings_config','ratings_preview','ratings_approve','ratings_publish_approved','ratings_publish_plan','ratings_publish_event'):\n"
    new = (
        "        " + COMMUNITY_MARK + "\n"
        "        if task in ('ratings_status','ratings_config','ratings_preview','ratings_approve','ratings_publish_approved','ratings_publish_plan','ratings_publish_event','ratings_wrestlefile_scan','ratings_wrestlefile_last'):\n"
    )
    return replace_once(source, old, new, 'jojo_community.py dispatch Ratings'), True


RATINGS_HELPERS = r'''# JOJO_WRESTLEFILE_SHOW_RATINGS_V1
def wrestlefile_scan(body):
    """Read-only source discovery. Candidate scores are not imported automatically."""
    import wrestlefile_show_ratings
    return wrestlefile_show_ratings.scan(body.get('events'))


def wrestlefile_last(body=None):
    """Return the last 20-show audit batch, without querying the external source."""
    import wrestlefile_show_ratings
    return wrestlefile_show_ratings.last_scan()
'''


def patch_ratings(source):
    if RATINGS_MARK in source:
        return source, False
    end = '\n\ndef show_inbox(db,e,now):'
    if source.count(end) != 1:
        raise RuntimeError('jojo_ratings23.py: função show_inbox não encontrada exatamente uma vez')
    source = source.replace(end, '\n\n' + RATINGS_HELPERS.rstrip() + end, 1)
    old = "    elif task=='ratings_publish_event':return 200,publish_event(db,now,body)\n"
    new = (
        old
        + "    elif task=='ratings_wrestlefile_scan':return 200,wrestlefile_scan(body)\n"
        + "    elif task=='ratings_wrestlefile_last':return 200,wrestlefile_last(body)\n"
    )
    source = replace_once(source, old, new, 'jojo_ratings23.py dispatch WrestleFile')
    return source, True


def write_atomic(path, content, original_stat):
    fd, temporary = tempfile.mkstemp(prefix=path.name + '.', suffix='.tmp', dir=str(path.parent))
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as stream:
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
    parser = argparse.ArgumentParser(description='Instala pesquisa externa de notas gerais de shows.')
    parser.add_argument('--root', default=str(ROOT), help='Diretório dos módulos Oracle')
    parser.add_argument('--module-source', default=None, help='Arquivo wrestlefile_show_ratings.py baixado do GitHub')
    args = parser.parse_args()
    root = Path(args.root)
    module_source = Path(args.module_source) if args.module_source else Path(__file__).resolve().with_name('wrestlefile_show_ratings.py')
    if not module_source.is_file():
        raise SystemExit('Módulo WrestleFile ausente: {}'.format(module_source))
    module_content = module_source.read_text(encoding='utf-8')
    ast.parse(module_content)

    prepared = []
    for name, patcher in (('jojo_community.py', patch_community), ('jojo_ratings23.py', patch_ratings)):
        path = root / name
        if not path.is_file():
            raise SystemExit('Arquivo ausente; nenhum arquivo foi alterado: {}'.format(path))
        original = path.read_text(encoding='utf-8')
        updated, changed = patcher(original)
        ast.parse(updated)
        prepared.append((path, updated, changed, path.stat()))

    module_target = root / 'wrestlefile_show_ratings.py'
    module_old = module_target.read_text(encoding='utf-8') if module_target.is_file() else None
    module_changed = module_old != module_content
    changed_files = [item for item in prepared if item[2]]
    if not changed_files and not module_changed:
        print('Pesquisa WrestleFile já instalada; nada a alterar.')
        return

    stamp = __import__('time').strftime('%Y%m%d-%H%M%S')
    backups = []
    created_module = False
    try:
        for path, updated, changed, original_stat in changed_files:
            backup = path.with_name(path.name + '.bak-wrestlefile-ratings-' + stamp)
            shutil.copy2(str(path), str(backup))
            backups.append((path, backup))
        if module_changed and module_target.exists():
            backup = module_target.with_name(module_target.name + '.bak-wrestlefile-ratings-' + stamp)
            shutil.copy2(str(module_target), str(backup))
            backups.append((module_target, backup))

        for path, updated, changed, original_stat in changed_files:
            write_atomic(path, updated, original_stat)
        if module_changed:
            owner_stat = (root / 'jojo_community.py').stat()
            write_atomic(module_target, module_content, owner_stat)
            if module_old is None:
                created_module = True

        for path, updated, changed, original_stat in prepared:
            ast.parse(path.read_text(encoding='utf-8'))
        ast.parse(module_target.read_text(encoding='utf-8'))
    except Exception:
        for path, backup in backups:
            if backup.exists():
                shutil.copy2(str(backup), str(path))
        if created_module and module_target.exists():
            module_target.unlink()
        raise

    for path, backup in backups:
        print('Atualizado:', path)
        print('Backup:', backup)
    if module_changed:
        print('Módulo instalado:', module_target)
    print('Validação AST Python: OK')
    print('SQLite: não alterado; nenhuma migração executada')
    print('Aprovações WON/CAGEMATCH: preservadas')
    print('api.py: não alterado')
    print('Ações: ratings_wrestlefile_scan e ratings_wrestlefile_last')
    print('Pesquisa limitada a 20 shows; candidatos não são importados sem conferência administrativa.')


if __name__ == '__main__':
    main()
