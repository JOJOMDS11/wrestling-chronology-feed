#!/usr/bin/env python3
# Patch local Oracle monitor/API to enrich AutoMatch suggestions.
# No database writes, no source permissions, no candidate deletion, no Docker restart.
from __future__ import print_function
import datetime
import os
import shutil
import subprocess
import sys
import urllib.request

API_PATH = '/opt/jojo-okru-control/api.py'
MONITOR_PATH = '/home/ubuntu/jojo-setup/JOJO_ORACLE_OKRU_MONITOR_V2/monitor.py'
MONITOR_URL = (
    'https://raw.githubusercontent.com/JOJOMDS11/wrestling-chronology-feed/'
    '689ef3bdf21d646b108d745f28b52816df212f2d/monitor.py'
)
SERVICE = 'jojo-okru-control-api.service'


def read_text(path):
    with open(path, 'r') as handle:
        return handle.read()


def write_atomic(path, value):
    temp = path + '.jojo-autmatch-review.tmp'
    with open(temp, 'w') as handle:
        handle.write(value)
    os.chmod(temp, os.stat(path).st_mode & 0o777)
    os.replace(temp, path)


def fail(message):
    raise RuntimeError(message)


def main():
    if os.geteuid() != 0:
        fail('Execute com sudo: sudo python3 /tmp/apply_oracle_automatch_review.py')
    if not os.path.isfile(API_PATH) or not os.path.isfile(MONITOR_PATH):
        fail('Não encontrei api.py ou monitor.py nos caminhos esperados; nada foi alterado.')

    api_old = read_text(API_PATH)
    monitor_old = read_text(MONITOR_PATH)

    # Fetch the exact reviewed monitor version committed to the repository.
    request = urllib.request.Request(
        MONITOR_URL, headers={'User-Agent': 'JOJO-Oracle-AutoMatch-Patch/1.0'})
    with urllib.request.urlopen(request, timeout=30) as response:
        monitor_new = response.read().decode('utf-8')

    if 'def evaluate_video_cards(page):' not in monitor_new or 'thumbnailUrl' not in monitor_new:
        fail('O monitor baixado não passou na verificação de integridade; nada foi alterado.')
    if 'def evaluate_video_cards(page):' not in monitor_old:
        fail('O monitor local não parece ser a versão esperada; nada foi alterado.')

    # Expose only safe descriptive context from the existing candidate record.
    api_new = api_old
    context_field = "'context': str(item.get('context', ''))[:320],"
    payload_needle = "'title': title, 'duration': str(item.get('duration', ''))[:25],"
    if context_field not in api_new:
        count = api_new.count(payload_needle)
        if count < 1:
            fail('Não encontrei o formato esperado da resposta /candidates; nada foi alterado.')
        api_new = api_new.replace(
            payload_needle,
            "'title': title, 'duration': str(item.get('duration', ''))[:25],\n"
            "                                 " + context_field,
        )

    # Hide OK.ru alphanumeric card tokens as titles; the candidate remains available
    # by video ID, thumbnail, duration and original video URL for manual inspection.
    title_needle = "title = str(item.get('title', ''))[:220]\n"
    token_guard = "if re.fullmatch(r'[A-Za-z0-9_-]{12,32}', title.strip()):\n                        title = ''\n"
    if token_guard not in api_new:
        count = api_new.count(title_needle)
        if count < 1:
            fail('Não encontrei o campo de título esperado no /candidates; nada foi alterado.')
        api_new = api_new.replace(title_needle, title_needle + "                    " + token_guard)

    # Syntax-check both replacements before creating backups or replacing live files.
    compile(api_new, API_PATH, 'exec')
    compile(monitor_new, MONITOR_PATH, 'exec')

    stamp = datetime.datetime.utcnow().strftime('%Y%m%d-%H%M%S')
    api_backup = '/root/api.py.before-automatch-review-' + stamp
    monitor_backup = '/root/monitor.py.before-automatch-review-' + stamp
    shutil.copy2(API_PATH, api_backup)
    shutil.copy2(MONITOR_PATH, monitor_backup)

    write_atomic(MONITOR_PATH, monitor_new)
    write_atomic(API_PATH, api_new)

    try:
        subprocess.check_call(['systemctl', 'restart', SERVICE])
        active = subprocess.check_output(['systemctl', 'is-active', SERVICE]).decode('utf-8').strip()
    except Exception:
        # Restore both originals if the API fails to restart.
        shutil.copy2(api_backup, API_PATH)
        shutil.copy2(monitor_backup, MONITOR_PATH)
        subprocess.call(['systemctl', 'restart', SERVICE])
        fail('A API não reiniciou; arquivos originais restaurados.')

    if active != 'active':
        shutil.copy2(api_backup, API_PATH)
        shutil.copy2(monitor_backup, MONITOR_PATH)
        subprocess.call(['systemctl', 'restart', SERVICE])
        fail('A API não ficou ativa; arquivos originais restaurados.')

    print('PATCH ORACLE APLICADO.')
    print('API:', active)
    print('Monitor atualizado para a versão revisada do GitHub.')
    print('Candidatos antigos foram preservados; nada foi apagado ou aprovado.')
    print('O Docker não foi reiniciado; a próxima coleta usará o monitor atualizado.')
    print('BACKUP API:', api_backup)
    print('BACKUP MONITOR:', monitor_backup)


if __name__ == '__main__':
    try:
        main()
    except Exception as exc:
        print('ERRO:', str(exc))
        sys.exit(1)
