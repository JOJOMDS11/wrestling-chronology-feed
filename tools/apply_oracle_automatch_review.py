#!/usr/bin/env python3
# Apply the reviewed manual-only AutoMatch collector integration on the Oracle.
# No database writes, no permission grants, no candidate deletion and no SQL.
from __future__ import print_function
import datetime
import os
import re
import shutil
import stat
import subprocess
import sys
import urllib.request

API_PATH = '/opt/jojo-okru-control/api.py'
MONITOR_PATH = '/home/ubuntu/jojo-setup/JOJO_ORACLE_OKRU_MONITOR_V2/monitor.py'
SOURCES_PATH = '/var/lib/jojo-okru-control/monitored_sources.json'
SESSION_DIR = '/home/ubuntu/.jojo-okru'
AUTH_PATH = SESSION_DIR + '/okru_state.json'
DROPIN_PATH = '/etc/systemd/system/jojo-okru-docker.service.d/zz-final.conf'
MONITOR_URL = (
    'https://raw.githubusercontent.com/JOJOMDS11/wrestling-chronology-feed/'
    '689ef3bdf21d646b108d745f28b52816df212f2d/monitor.py'
)
API_SERVICE = 'jojo-okru-control-api.service'
DOCKER_SERVICE = 'jojo-okru-docker.service'


def read_text(path):
    with open(path, 'r') as handle:
        return handle.read()


def write_atomic(path, value):
    temp = path + '.jojo-autmatch-review.tmp'
    with open(temp, 'w') as handle:
        handle.write(value)
    os.chmod(temp, stat.S_IMODE(os.stat(path).st_mode) if os.path.exists(path) else 0o644)
    os.replace(temp, path)


def can_access(st, uid, gid, requested):
    mode = stat.S_IMODE(st.st_mode)
    if uid == st.st_uid:
        bits = (mode >> 6) & 7
    elif gid == st.st_gid:
        bits = (mode >> 3) & 7
    else:
        bits = mode & 7
    return (bits & requested) == requested


def fail(message):
    raise RuntimeError(message)


def main():
    if os.geteuid() != 0:
        fail('Execute com sudo: sudo python3 /tmp/apply_oracle_automatch_review.py')
    for path in (API_PATH, MONITOR_PATH, SOURCES_PATH, AUTH_PATH, SESSION_DIR, DROPIN_PATH):
        if not os.path.exists(path):
            fail('Arquivo/pasta esperado não encontrado: ' + path + '. Nada foi alterado.')

    api_old = read_text(API_PATH)
    monitor_old = read_text(MONITOR_PATH)
    dropin_old = read_text(DROPIN_PATH)

    # The monitor reads the same Oracle-owned list that the website edits.
    source_stat = os.stat(SOURCES_PATH)
    run_uid, run_gid = source_stat.st_uid, source_stat.st_gid
    if not can_access(source_stat, run_uid, run_gid, 4):
        fail('O dono do arquivo Oracle não consegue ler monitored_sources.json; nada foi alterado.')
    if not can_access(os.stat(AUTH_PATH), run_uid, run_gid, 4):
        fail('O usuário do arquivo de fontes não consegue ler okru_state.json; nada foi alterado.')
    if not can_access(os.stat(SESSION_DIR), run_uid, run_gid, 3):
        fail('O usuário do arquivo de fontes não consegue usar a pasta de sessão; nada foi alterado.')

    request = urllib.request.Request(
        MONITOR_URL, headers={'User-Agent': 'JOJO-Oracle-AutoMatch-Patch/2.0'})
    with urllib.request.urlopen(request, timeout=30) as response:
        monitor_new = response.read().decode('utf-8')

    if ('def evaluate_video_cards(page):' not in monitor_new or
            'thumbnailUrl' not in monitor_new or
            'Algumas páginas do OK.ru exibem apenas um código opaco' not in monitor_new):
        fail('O monitor baixado não passou na verificação de integridade; nada foi alterado.')
    if 'def evaluate_video_cards(page):' not in monitor_old:
        fail('O monitor local não parece ser a versão esperada; nada foi alterado.')

    # Expose the descriptive card context and blank opaque card codes in /candidates.
    api_new = api_old
    payload_needle = "'title': title, 'duration': str(item.get('duration', ''))[:25],"
    context_field = "'context': str(item.get('context', ''))[:320],"
    if context_field not in api_new:
        if payload_needle not in api_new:
            fail('Não encontrei o formato esperado da resposta /candidates; nada foi alterado.')
        api_new = api_new.replace(
            payload_needle,
            payload_needle + "\n" + "                                 " + context_field
        )

    title_needle = "title = str(item.get('title', ''))[:220]\n"
    token_guard = (
        "                    if re.fullmatch(r'[A-Za-z0-9_-]{12,32}', title.strip()):\n"
        "                        title = ''\n"
    )
    if token_guard not in api_new:
        if title_needle not in api_new:
            fail('Não encontrei o campo de título esperado no /candidates; nada foi alterado.')
        api_new = api_new.replace(title_needle, title_needle + token_guard)

    # Mount the Oracle-managed source file read-only inside /sessao. The Docker
    # process runs as the file owner so mode-0600 configuration and OK.ru state
    # stay private; every next collection reads the same file the website edits.
    exec_lines = [line for line in dropin_old.splitlines() if line.startswith('ExecStart=/usr/bin/docker run ')]
    if len(exec_lines) != 1:
        fail('Não encontrei uma única linha ExecStart Docker em zz-final.conf; nada foi alterado.')
    exec_line = exec_lines[0]
    if 'python monitor.py --once' not in exec_line:
        fail('O serviço não está no modo --once esperado; nada foi alterado.')
    if '-e JOJO_MONITORED_SOURCES_FILE=/sessao/monitored_sources.json' not in exec_line:
        exec_line = exec_line.replace(
            '-e OKRU_AUTH_STATE=/sessao/okru_state.json',
            '-e OKRU_AUTH_STATE=/sessao/okru_state.json '
            '-e JOJO_MONITORED_SOURCES_FILE=/sessao/monitored_sources.json'
        )
    mount = '-v ' + SOURCES_PATH + ':/sessao/monitored_sources.json:ro'
    if mount not in exec_line:
        exec_line = exec_line.replace(
            '-v ' + SESSION_DIR + ':/sessao',
            '-v ' + SESSION_DIR + ':/sessao ' + mount
        )
    if '--user 1001:1001' in exec_line:
        exec_line = exec_line.replace('--user 1001:1001', '--user ' + str(run_uid) + ':' + str(run_gid))
    elif not re.search(r'--user\s+' + re.escape(str(run_uid)) + r':' + re.escape(str(run_gid)) + r'(?:\s|$)', exec_line):
        fail('A linha Docker tem um usuário diferente e não reconhecido; nada foi alterado.')
    if ('JOJO_MONITORED_SOURCES_FILE=/sessao/monitored_sources.json' not in exec_line or
            mount not in exec_line or
            ('--user ' + str(run_uid) + ':' + str(run_gid)) not in exec_line):
        fail('Não consegui montar a lista persistente com segurança; nada foi alterado.')
    dropin_new = dropin_old.replace(exec_lines[0], exec_line, 1)

    # Compile all Python files before backing up or changing live files.
    compile(api_new, API_PATH, 'exec')
    compile(monitor_new, MONITOR_PATH, 'exec')

    stamp = datetime.datetime.utcnow().strftime('%Y%m%d-%H%M%S')
    backups = {
        API_PATH: '/root/api.py.before-automatch-review-' + stamp,
        MONITOR_PATH: '/root/monitor.py.before-automatch-review-' + stamp,
        DROPIN_PATH: '/root/zz-final.conf.before-automatch-review-' + stamp
    }
    for path, backup in backups.items():
        shutil.copy2(path, backup)

    try:
        write_atomic(MONITOR_PATH, monitor_new)
        write_atomic(API_PATH, api_new)
        write_atomic(DROPIN_PATH, dropin_new)
        subprocess.check_call(['systemctl', 'daemon-reload'])
        subprocess.check_call(['systemd-analyze', 'verify', '/etc/systemd/system/jojo-okru-docker.service'])
        subprocess.check_call(['systemctl', 'restart', API_SERVICE])
        active = subprocess.check_output(['systemctl', 'is-active', API_SERVICE]).decode('utf-8').strip()
        if active != 'active':
            fail('A API não ficou ativa após o reinício.')
        effective = subprocess.check_output([
            'systemctl', 'show', DOCKER_SERVICE, '--no-pager', '-p', 'ExecStart'
        ]).decode('utf-8')
        if (SOURCES_PATH + ':/sessao/monitored_sources.json:ro') not in effective:
            fail('A montagem da lista Oracle não apareceu no ExecStart efetivo.')
    except Exception:
        for path, backup in backups.items():
            shutil.copy2(backup, path)
        subprocess.call(['systemctl', 'daemon-reload'])
        subprocess.call(['systemctl', 'restart', API_SERVICE])
        raise

    try:
        running = subprocess.check_output([
            'docker', 'ps', '--filter', 'name=jojo-okru-scan', '--format', '{{.Names}}'
        ]).decode('utf-8').strip()
    except Exception:
        running = ''

    print('PATCH ORACLE APLICADO COM SUCESSO.')
    print('API:', active)
    print('Monitor local atualizado com miniatura, contexto e identificação de títulos opacos.')
    print('Docker agora lê:', SOURCES_PATH, 'em modo somente leitura.')
    print('Próxima coleta já usará a lista de fontes cadastrada pelo site.')
    print('Vinculação automática permanece DESLIGADA; só a sua aprovação manual publica.')
    print('Container ativo agora:', running or 'não; a próxima execução do timer usará a nova configuração.')
    for path, backup in backups.items():
        print('BACKUP:', path, '->', backup)


if __name__ == '__main__':
    try:
        main()
    except Exception as exc:
        print('ERRO:', str(exc))
        sys.exit(1)
