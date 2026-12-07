#!/usr/bin/env python3
"""Install the CAGEMATCH Statistics Top 100 PPV research actions on Oracle X3."""
import argparse
import ast
import os
import pwd
import shutil
import stat
import tempfile
from pathlib import Path

ROOT = Path('/opt/jojo-okru-control')
AUDIT_DIR = Path('/var/lib/jojo-okru-control')
COMMUNITY_MARK = '# JOJO_CAGEMATCH_STATS_ROUTING_V1'
RATINGS_HELPER_MARK = '# JOJO_CAGEMATCH_STATS_HELPERS_V1'
RATINGS_ROUTE_MARK = '# JOJO_CAGEMATCH_STATS_DISPATCH_V1'


def replace_once(source, old, new, label):
    count = source.count(old)
    if count != 1:
        raise RuntimeError('{}: esperado exatamente 1 ponto; encontrado {}'.format(label, count))
    return source.replace(old, new, 1)


def patch_community(source):
    if COMMUNITY_MARK in source:
        return source, False
    old = (
        "        if task in ('ratings_status','ratings_config','ratings_preview','ratings_approve',"
        "'ratings_publish_approved','ratings_publish_plan','ratings_publish_event',"
        "'ratings_wrestlefile_scan','ratings_wrestlefile_last'):\n"
    )
    new = (
        "        " + COMMUNITY_MARK + "\n"
        "        if task in ('ratings_status','ratings_config','ratings_preview','ratings_approve',"
        "'ratings_publish_approved','ratings_publish_plan','ratings_publish_event',"
        "'ratings_wrestlefile_scan','ratings_wrestlefile_last',"
        "'ratings_cagematch_stats_scan','ratings_cagematch_stats_last'):\n"
    )
    return replace_once(source, old, new, 'jojo_community.py dispatch Ratings'), True


RATINGS_HELPERS = r'''# JOJO_CAGEMATCH_STATS_HELPERS_V1
def cagematch_stats_scan(body):
    import cagematch_event_statistics
    return cagematch_event_statistics.scan(body.get('events'), records=body.get('records'))


def cagematch_stats_last(body=None):
    import cagematch_event_statistics
    return cagematch_event_statistics.last_scan()
'''


def patch_ratings(source):
    changed = False
    if RATINGS_HELPER_MARK not in source:
        end = '\n\ndef show_inbox(db,e,now):'
        if source.count(end) != 1:
            raise RuntimeError('jojo_ratings23.py: função show_inbox não encontrada exatamente uma vez')
        source = source.replace(end, '\n\n' + RATINGS_HELPERS.rstrip() + end, 1)
        changed = True
    if RATINGS_ROUTE_MARK not in source:
        anchor = "    elif task=='ratings_wrestlefile_last':return 200,wrestlefile_last(body)\n"
        additions = (
            "    " + RATINGS_ROUTE_MARK + "\n"
            "    elif task=='ratings_cagematch_stats_scan':return 200,cagematch_stats_scan(body)\n"
            "    elif task=='ratings_cagematch_stats_last':return 200,cagematch_stats_last(body)\n"
        )
        if source.count(anchor) == 1:
            source = source.replace(anchor, anchor + additions, 1)
        else:
            old_anchor = "    elif task=='ratings_publish_event':return 200,publish_event(db,now,body)\n"
            source = replace_once(source, old_anchor, old_anchor + additions, 'jojo_ratings23.py dispatch')
        changed = True
    return source, changed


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


def ensure_audit_dir():
    account = pwd.getpwnam('ubuntu')
    if not AUDIT_DIR.exists():
        os.makedirs(str(AUDIT_DIR), mode=0o750)
    os.chown(str(AUDIT_DIR), account.pw_uid, account.pw_gid)
    os.chmod(str(AUDIT_DIR), 0o750)
    if AUDIT_DIR.stat().st_uid != account.pw_uid:
        raise RuntimeError('Pasta de auditoria não pertence ao usuário ubuntu.')


def main():
    parser = argparse.ArgumentParser(description='Instala a leitura direta das estatísticas CAGEMATCH Top 100 PPVs.')
    parser.add_argument('--root', default=str(ROOT), help='Diretório dos módulos Oracle')
    parser.add_argument('--module-source', default=None, help='Arquivo cagematch_event_statistics.py')
    args = parser.parse_args()
    root = Path(args.root)
    module_source = Path(args.module_source) if args.module_source else Path(__file__).resolve().with_name('cagematch_event_statistics.py')
    if not module_source.is_file():
        raise SystemExit('Módulo CAGEMATCH ausente: {}'.format(module_source))
    module_content = module_source.read_text(encoding='utf-8')
    ast.parse(module_content)
    if not os.path.isdir(str(root)):
        raise SystemExit('Diretório Oracle não encontrado: {}'.format(root))
    ensure_audit_dir()

    prepared = []
    for name, patcher in (('jojo_community.py', patch_community), ('jojo_ratings23.py', patch_ratings)):
        path = root / name
        if not path.is_file():
            raise SystemExit('Arquivo ausente; nenhum módulo Oracle foi alterado: {}'.format(path))
        original = path.read_text(encoding='utf-8')
        updated, changed = patcher(original)
        ast.parse(updated)
        prepared.append((path, updated, changed, path.stat()))

    module_target = root / 'cagematch_event_statistics.py'
    module_old = module_target.read_text(encoding='utf-8') if module_target.is_file() else None
    module_changed = module_old != module_content
    changed_files = [item for item in prepared if item[2]]
    if not changed_files and not module_changed:
        print('Pesquisa CAGEMATCH Statistics já instalada; nada a alterar.')
        return

    stamp = __import__('time').strftime('%Y%m%d-%H%M%S')
    backups = []
    created_module = False
    try:
        for path, updated, changed, original_stat in changed_files:
            backup = path.with_name(path.name + '.bak-cagematch-stats-' + stamp)
            shutil.copy2(str(path), str(backup))
            backups.append((path, backup))
        if module_changed and module_target.exists():
            backup = module_target.with_name(module_target.name + '.bak-cagematch-stats-' + stamp)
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

    print('Módulo instalado:', module_target)
    for path, backup in backups:
        print('Atualizado:', path)
        print('Backup:', backup)
    print('Pasta da auditoria:', AUDIT_DIR, '(ubuntu:ubuntu, 0750)')
    print('Validação AST Python: OK')
    print('Ações: ratings_cagematch_stats_scan e ratings_cagematch_stats_last')
    print('Fonte: CAGEMATCH Statistics page=4; média da comunidade + votos')
    print('Limite: Top 100 PPVs; fora do índice não significa sem nota no CAGEMATCH.')
    print('Importação em lote na Library: uma confirmação para todas as correspondências seguras; ambiguidades separadas.')
    print('SQLite não alterado; api.py não alterado; aprovações existentes preservadas.')
    print('Reinicie com: sudo systemctl restart jojo-okru-control-api.service')


if __name__ == '__main__':
    main()
