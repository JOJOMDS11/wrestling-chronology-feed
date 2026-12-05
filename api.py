#!/usr/bin/env python3
"""Local-only control API for JOJO OK.ru monitor.

Run unprivileged behind HTTPS reverse proxy. No GitHub / OK.ru credentials
are accessed here. Writes a trigger file consumed by a root-owned systemd.path.
Compatible with Ubuntu 18.04's stdlib Python 3.6+.
"""
import base64
import binascii
import datetime as dt
import hashlib
import hmac
from http.server import BaseHTTPRequestHandler, HTTPServer
from jojo_lanes1937 import BoundedHTTPServer, lane
import json
import ipaddress
import tempfile
import sqlite3
from urllib.parse import urlsplit, unquote, urlencode, parse_qs
import os
import re
import secrets
from pathlib import Path
import subprocess
import time
import threading
import urllib.request
import urllib.error

DIR = Path(os.environ.get('JOJO_CTL_DIR', '/var/lib/jojo-okru-control'))
ORIGINS = tuple(x.strip().rstrip('/') for x in os.environ.get('JOJO_ALLOWED_ORIGIN', 'https://jojomds11.github.io').split(',') if x.strip())
HOST = '127.0.0.1'
PORT = int(os.environ.get('JOJO_API_PORT', '8765'))
PASSWORD_FILE = DIR / 'password.json'
STATE_FILE = DIR / 'state.json'
TRIGGER_FILE = DIR / 'trigger'
MONITOR_REPORT = Path(os.environ.get('JOJO_MONITOR_REPORT', '/home/ubuntu/.jojo-okru/source_monitor_status.json'))
CANDIDATES_FILE = MONITOR_REPORT.with_name('video_candidates.json')
APPROVAL_FILE = DIR / 'approved.json'
LINK_DAILY_LIMIT = 60  # Temporário: vinculações de vídeos a eventos/PPVs
COOLDOWN = 90 * 60
DAILY_LIMIT = 3
LOCK_SECONDS = 15 * 60
MAX_IP_FAILURES = 5
MAX_GLOBAL_FAILURES = 30
BR_TZ = dt.timezone(dt.timedelta(hours=-3))
SYNC_FILE = DIR / 'github_sync.json'
GITHUB_TOKEN_FILE = Path(os.environ.get('JOJO_GITHUB_TOKEN_FILE', str(DIR / 'github_token')))
GITHUB_REPO = 'JOJOMDS11/wrestling-chronology-feed'
GITHUB_WORKFLOW = 'jojo-automatch.yml'
SYNC_COOLDOWN = 120
SYNC_LOCK = threading.RLock()
REVIEW_FILE = DIR / 'review_state.json'
HEALTH_REPORT = DIR / 'link_health.json'
HEALTH_TRIGGER = DIR / 'link_health.trigger'
HEALTH_MANUAL_COOLDOWN = 15 * 60
HEALTH_MANUAL_DAILY_LIMIT = 4
EVENT_EDITS_FILE = DIR / 'event_edits.json'
EVENT_EDITS_AUDIT = DIR / 'event_edits_audit.jsonl'
PPV_AUDIT_REQUEST_FILE = DIR / 'ppv_audit_request.json'
PPV_AUDIT_WORKFLOW = 'update-ppvs.yml'
PPV_AUDIT_COOLDOWN = 10 * 60
# Marcacoes manuais de alertas e metadados de revisao; nenhum video e alterado.
HEALTH_RESOLUTIONS_FILE = DIR / 'link_health_resolutions.json'
PPV_RESOLUTIONS_FILE = DIR / 'ppv_audit_resolutions.json'
REVIEW_METADATA_FILE = DIR / 'review_metadata.json'
# Admin session contains only a SHA-256 digest of an unpredictable bearer.
# The browser stores the short-lived bearer in sessionStorage, NEVER the password.
ADMIN_SESSIONS_FILE = DIR / 'admin_sessions.json'
ADMIN_SESSION_TTL = 12 * 60 * 60
ADMIN_SESSION_ABSOLUTE_MAX = 24 * 60 * 60



def valid_source(platform, video_id):
    if platform == 'archive':
        return bool(re.fullmatch(r'a[0-9a-f]{32}', video_id))
    if platform in ('okru','bilibili'):
        return bool(re.fullmatch(r'[0-9]{8,20}', video_id))
    if platform == 'youku':
        return bool(re.fullmatch(r'X[A-Za-z0-9_-]{5,100}={0,2}', video_id))
    if platform == 'dailymotion':
        return bool(re.fullmatch(r'[A-Za-z0-9]{5,30}', video_id))
    return False


def valid_archive_url(url, video_id):
    """Strict canonical read-only Archive download URL; bound to its opaque ID."""
    if not valid_source('archive', video_id) or not isinstance(url, str) or len(url) > 500:
        return False
    try:
        parsed = urlsplit(url)
        path = unquote(parsed.path)
        if parsed.scheme != 'https' or parsed.netloc != 'archive.org' or parsed.query or parsed.fragment:
            return False
        if not re.fullmatch(r'/download/[a-zA-Z0-9_.-]{3,120}/[^?#]{1,300}\.(?:mp4|m4v|webm|ogv)', path, re.I):
            return False
        if any(x in ('', '.', '..') for x in path.split('/')[2:]):
            return False
        return video_id == 'a' + hashlib.sha256(url.encode('utf-8')).hexdigest()[:32]
    except (TypeError, ValueError):
        return False


def canonical_url(platform, video_id):
    if not valid_source(platform, video_id):
        return ''
    if platform == 'okru':
        return 'https://ok.ru/video/' + video_id
    if platform == 'bilibili':
        return 'https://www.bilibili.tv/en/video/' + video_id
    if platform == 'youku':
        return 'https://v.youku.com/v_show/id_' + video_id + '.html'
    if platform == 'dailymotion':
        return 'https://www.dailymotion.com/video/' + video_id
    return ''


def allowed_thumbnail(url):
    """Only accept direct HTTPS image hosts used by enabled providers."""
    if not isinstance(url, str) or len(url) > 700 or not url:
        return ''
    try:
        parsed = urlsplit(url)
        trusted = ('iv.okcdn.ru', 'pic.bstarstatic.com', 'archive.org', 'i.ibb.co', 'r1.ykimg.com', 'vthumb.ykimg.com', 'img.alicdn.com', 's1.dmcdn.net', 's2.dmcdn.net')
        if parsed.scheme != 'https' or parsed.netloc not in trusted or not parsed.path or parsed.username or parsed.password:
            return ''
        return url
    except (ValueError, TypeError):
        return ''


def platform_of(obj):
    # Existing approvals and candidates do not have a platform field.
    return str(obj.get('platform') or 'okru') if isinstance(obj, dict) else 'okru'



def candidate_thumbs():
    """Map (platform, videoId) -> https thumbnail from the monitor's candidate file."""
    out = {}
    try:
        raw = read_json(CANDIDATES_FILE, {'candidates': []})
        for item in raw.get('candidates', []) if isinstance(raw, dict) else []:
            if not isinstance(item, dict):
                continue
            img = str(item.get('thumbnailUrl') or '')[:700]
            if img.startswith('https://'):
                out[(platform_of(item), str(item.get('videoId', '')))] = img
    except (OSError, TypeError, ValueError):
        pass
    return out


# Candidate-key formats accepted by the persistent submitted-candidate review store.
REVIEW_KEY_PATTERN = re.compile(r'^(?:okru:[0-9]{8,20}|bilibili:[A-Za-z0-9_-]{3,80}|dailymotion:[A-Za-z0-9]{5,30}|archive:a[0-9a-f]{32}|youku:[A-Za-z0-9_=-]{5,80})$')


def review_state():
    raw = read_json(REVIEW_FILE, {})
    if not isinstance(raw, dict):
        raw = {}
    trash = raw.get('trash') if isinstance(raw.get('trash'), dict) else {}
    purged = raw.get('purged') if isinstance(raw.get('purged'), list) else []
    safe_trash = {}
    for key, value in trash.items():
        if REVIEW_KEY_PATTERN.fullmatch(key) and isinstance(value, dict):
            safe_trash[key] = {
                't': str(value.get('t', ''))[:160],
                'd': str(value.get('d', ''))[:25],
                'ts': int(value.get('ts', 0) or 0),
                'th': str(value.get('th', ''))[:700] if str(value.get('th', '')).startswith('https://') else ''
            }
    safe_purged = list(dict.fromkeys(k for k in purged if isinstance(k, str) and REVIEW_KEY_PATTERN.fullmatch(k)))
    return {'schemaVersion': 1, 'trash': safe_trash, 'purged': safe_purged, 'shared': True}


def change_review_state(now, body, ip):
    key = body.get('key', '')
    if not isinstance(key, str) or not 1 <= len(key) <= 128:
        return 400, {'message': 'Master Key inválida'}
    st = load_state(now)
    failures = st.get('failed', [])
    if (len(failures) >= MAX_GLOBAL_FAILURES or sum(x.get('ip') == ip for x in failures) >= MAX_IP_FAILURES) and not verified_admin_session(key):
        return 429, {'message': 'Muitas tentativas; aguarde alguns minutos'}
    if not verify(key):
        failures.append({'at': now, 'ip': ip})
        st['failed'] = failures
        write_json(STATE_FILE, st)
        return 401, {'message': 'Master Key incorreta'}
    st['failed'] = []
    write_json(STATE_FILE, st)
    action = str(body.get('action', ''))
    if action not in ('trash', 'restore', 'purge', 'restore_all', 'empty_trash', 'restore_purged', 'import'):
        return 400, {'message': 'Ação inválida'}
    items = body.get('items', [])
    if not isinstance(items, list) or len(items) > 250:
        return 400, {'message': 'Lote inválido (máximo 250)'}
    current = review_state()
    trash, purged = current['trash'], set(current['purged'])
    if action in ('trash', 'restore', 'purge', 'import'):
        for item in items:
            if not isinstance(item, dict):
                continue
            k = str(item.get('key', ''))
            if not REVIEW_KEY_PATTERN.fullmatch(k):
                continue
            if action in ('trash', 'import'):
                if k not in purged:
                    trash[k] = {
                        't': str(item.get('t', ''))[:160],
                        'd': str(item.get('d', ''))[:25],
                        'th': str(item.get('th', ''))[:700] if str(item.get('th', '')).startswith('https://') else '',
                        'ts': int(now * 1000),
                    }
            elif action == 'restore':
                trash.pop(k, None)
                purged.discard(k)
            else:
                trash.pop(k, None)
                purged.add(k)
    elif action == 'restore_all':
        trash.clear()
    elif action == 'empty_trash':
        purged.update(trash.keys())
        trash.clear()
    elif action == 'restore_purged':
        purged.clear()
    current = {'schemaVersion': 1, 'trash': trash, 'purged': sorted(purged)}
    try:
        write_json(REVIEW_FILE, current)
        current['shared'] = True
        return 200, current
    except OSError:
        return 503, {'message': 'Não foi possível salvar revisão na Oracle'}


def now_ms():
    return int(time.time())


def iso_utc(epoch):
    return dt.datetime.fromtimestamp(epoch, dt.timezone.utc).isoformat().replace('+00:00', 'Z')


def approval_day(value):
    try:return day_brazil(dt.datetime.strptime(str(value),'%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=dt.timezone.utc).timestamp())
    except ValueError:return ''

def day_brazil(epoch):
    return dt.datetime.fromtimestamp(epoch, BR_TZ).date().isoformat()


def read_json(path, fallback):
    try:
        with path.open('r', encoding='utf-8') as f:
            return json.load(f)
    except FileNotFoundError:
        return fallback


def write_json(path, data):
    # Atomic private update: 0600 and same filesystem.
    fd, tmp = tempfile.mkstemp(prefix=path.name+'.', suffix='.tmp', dir=str(path.parent))
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False)
            f.write('\n'); f.flush(); os.fsync(f.fileno())
        os.replace(tmp, str(path))
    finally:
        if os.path.exists(tmp):os.unlink(tmp)


def load_state(now):
    raw = read_json(STATE_FILE, {})
    day = day_brazil(now)
    if raw.get('day') != day:
        raw['day'], raw['count'] = day, 0
    raw['failed'] = [f for f in raw.get('failed', [])
                     if isinstance(f, dict) and now - int(f.get('at', 0)) < LOCK_SECONDS]
    return raw


def running():
    try:
        value = subprocess.check_output(
            ['/bin/systemctl', 'show', '-p', 'ActiveState', '--value', 'jojo-okru-docker.service'],
            stderr=subprocess.DEVNULL, timeout=2).decode().strip()
        return value in ('active', 'activating', 'reloading')
    except (OSError, subprocess.SubprocessError):
        # Fail closed if systemd cannot be queried.
        return True


def _password_version():
    try:
        return hashlib.sha256(PASSWORD_FILE.read_bytes()).hexdigest()
    except OSError:
        return ''


def _session_digest(token):
    return hashlib.sha256(token.encode('ascii')).hexdigest()


def _session_records(now):
    try:
        raw = read_json(ADMIN_SESSIONS_FILE, {'sessions': {}})
        items = raw.get('sessions', {}) if isinstance(raw, dict) else {}
        if not isinstance(items, dict):
            return {}
        version = _password_version()
        return {key: value for key, value in items.items()
                if isinstance(value, dict) and int(value.get('expiresAt', 0)) > now
                and int(value.get('createdAt', 0)) + ADMIN_SESSION_ABSOLUTE_MAX > now
                and value.get('passwordVersion') == version}
    except (OSError, ValueError, TypeError):
        return {}


def verify_session(token):
    if not isinstance(token, str) or not re.fullmatch(r'js1_[A-Za-z0-9_-]{40,90}', token):
        return False
    item = _session_records(int(time.time())).get(_session_digest(token))
    return bool(item)


def monitor_attempt():
    try:
        data=read_json(MONITOR_REPORT.with_name('monitor_attempt.json'), {})
        if not isinstance(data, dict): return {}
        return {k:str(data.get(k,''))[:80] for k in ('state','at','errorType')}
    except (OSError,ValueError,TypeError): return {}


def verified_admin_session(secret):
    return isinstance(secret,str) and secret.startswith(('jm1_','js1_')) and verify(secret)

def verify(secret):
    if not isinstance(secret, str):
        return False
    if secret.startswith('jm1_'):
        import jojo_chat
        return jojo_chat.is_admin(secret)
    if secret.startswith('js1_'):
        return verify_session(secret)
    return verify_master(secret)


def verify_master(secret):
    try:
        creds = read_json(PASSWORD_FILE, {})
        salt = bytes.fromhex(creds['salt'])
        target = bytes.fromhex(creds['hash'])
        n = int(creds['iterations'])
        if not (150000 <= n <= 2000000):
            return False
        candidate = hashlib.pbkdf2_hmac('sha256', secret.encode('utf-8'), salt, n)
        return hmac.compare_digest(target, candidate)
    except (KeyError, ValueError, TypeError, UnicodeError, OSError):
        return False


def status_payload(state, now):
    last = int(state.get('lastAt', 0) or 0)
    remain = max(0, COOLDOWN - (now - last)) if last else 0
    active = running()
    queued = TRIGGER_FILE.exists()
    used = int(state.get('count', 0) or 0)
    return {'autoEveryHours': 2, 'dailyLimit': DAILY_LIMIT,
            'usedToday': used, 'remainingToday': max(0, DAILY_LIMIT - used),
            'cooldownSeconds': remain, 'running': active, 'queued': queued,
            'lastManualAt': iso_utc(last) if last else None,
            'canRequest': used < DAILY_LIMIT and not remain and not active and not queued}



def github_token():
    # Token is never included in API responses or server logs.
    try:
        return GITHUB_TOKEN_FILE.read_text(encoding='utf-8').strip()
    except OSError:
        return ''


def github_request(path, token, method='GET', body=None):
    url = 'https://api.github.com/repos/' + GITHUB_REPO + path
    headers = {'Accept': 'application/vnd.github+json', 'User-Agent': 'JOJO-Library-Sync/1',
               'X-GitHub-Api-Version': '2022-11-28', 'Authorization': 'Bearer ' + token}
    if body is not None:
        headers['Content-Type'] = 'application/json'
    request = urllib.request.Request(url, data=body, headers=headers, method=method)
    with urllib.request.urlopen(request, timeout=8) as response:
        data = response.read(300000)
        return response.status, json.loads(data.decode('utf-8')) if data else {}


def workflow_runs(token):
    _, data = github_request('/actions/workflows/' + GITHUB_WORKFLOW + '/runs?event=workflow_dispatch&per_page=12', token)
    return data.get('workflow_runs', []) if isinstance(data, dict) else []


def read_sync_state():
    raw = read_json(SYNC_FILE, {})
    return raw if isinstance(raw, dict) else {}


def sync_status(now, refresh=True):
    if not refresh or not SYNC_LOCK.acquire(False):
        return _sync_status(now, False)
    try:
        return _sync_status(now, True)
    finally:
        SYNC_LOCK.release()


def _sync_status(now, refresh):
    state = read_sync_state()
    phase = state.get('status', 'idle')
    token = github_token()
    if refresh and token and phase in ('queued', 'in_progress', 'dispatch_pending', 'confirmation_pending'):
        try:
            found = None
            for run in workflow_runs(token):
                if not isinstance(run, dict):
                    continue
                rid = int(run.get('id') or 0)
                if state.get('runId') and rid == int(state['runId']):
                    found = run
                    break
                # GitHub dispatch returns HTTP 204 without a run ID. The workflow
                # uses a unique run-name marker, so other simultaneous runs cannot
                # be mistaken for this administrator's request.
                if not state.get('runId') and state.get('requestId') and str(run.get('display_title') or '') == 'JOJO Sync ' + state['requestId']:
                    found = run
                    break
            if found:
                state['runId'] = int(found['id'])
                phase = str(found.get('status') or 'queued')
                if phase == 'completed':
                    phase = 'success' if found.get('conclusion') == 'success' else 'failure'
                    state['conclusion'] = str(found.get('conclusion') or 'unknown')[:40]
                    state['completedAt'] = iso_utc(now)
                else:
                    phase = 'in_progress' if phase == 'in_progress' else 'queued'
                state['status'] = phase
                state.pop('githubError',None)
                write_json(SYNC_FILE, state)
        except urllib.error.HTTPError as exc:
            state['githubError']=github_error(exc.code)
            write_json(SYNC_FILE,state)
        except (OSError, ValueError, TypeError, urllib.error.URLError, KeyError):
            state['githubError']='Falha na consulta ao status do GitHub.'
            write_json(SYNC_FILE,state)
    latest = int(state.get('requestedEpoch') or 0)
    if refresh and latest and now - latest > 1800 and state.get('status') in ('queued', 'in_progress'):
        # Do not report success or block manual dispatch forever if GitHub data is unavailable.
        state['status'] = 'unknown'
        write_json(SYNC_FILE, state)
    cooldown = max(0, SYNC_COOLDOWN - (now - latest)) if latest else 0
    return {'configured': bool(token), 'status': state.get('status', 'idle'),
            'cooldownSeconds': cooldown, 'runId': state.get('runId'),
            'requestedAt': state.get('requestedAt'), 'completedAt': state.get('completedAt'),
            'conclusion': state.get('conclusion'), 'autoEveryMinutes': 60,
            'canRequest': bool(token) and not cooldown and state.get('status') not in ('queued', 'in_progress', 'dispatch_pending', 'confirmation_pending'),
            'requestId':state.get('requestId'),
            'message': 'Token GitHub não configurado na Oracle' if not token else state.get('githubError','')}


def ppv_audit_status(now):
    """Daily official programme runs independently. Only manual requests use Master Key."""
    state=read_json(PPV_AUDIT_REQUEST_FILE,{})
    if not isinstance(state,dict):state={}
    last=int(state.get('requestedEpoch') or 0)
    cooldown=max(0,PPV_AUDIT_COOLDOWN-(now-last)) if last else 0
    return {'configured':bool(github_token()),'requestedAt':state.get('requestedAt'),
            'cooldownSeconds':cooldown,'canRequest':bool(github_token()) and not cooldown,
            'autoEveryHours':24,'lastResult':'solicitado' if last else 'ainda não solicitado'}


def ppv_audit_dispatch(now):
    token=github_token()
    if not token:return 503,{'message':'Token GitHub indisponível na Oracle.'}
    st=ppv_audit_status(now)
    if st['cooldownSeconds']:
        return 429,{'message':'Aguarde 10 minutos entre auditorias manuais.'}
    try:
        github_request('/actions/workflows/'+PPV_AUDIT_WORKFLOW+'/dispatches',token,
                       method='POST',body=json.dumps({'ref':'main'}).encode('utf-8'))
    except urllib.error.HTTPError as exc:
        if exc.code in (401,403):return 503,{'message':'Token sem permissão Actions: Read and write.'}
        if exc.code==404:return 503,{'message':'Workflow de auditoria não encontrado no branch main.'}
        return 503,{'message':'GitHub recusou auditoria (HTTP '+str(exc.code)+').' }
    except (OSError,ValueError,urllib.error.URLError):
        return 503,{'message':'Não foi possível solicitar a auditoria ao GitHub.'}
    st={'requestedEpoch':now,'requestedAt':iso_utc(now)}
    write_json(PPV_AUDIT_REQUEST_FILE,st)
    return 202,{'message':'Auditoria solicitada no GitHub. Os resultados serão publicados após conclusão; nenhum vídeo foi aprovado.','requestedAt':st['requestedAt']}


def github_error(code):
    reasons={401:'Autenticação recusada',403:'Permissão ou acesso recusado',404:'Workflow ou repositório indisponível',
             422:'O GitHub rejeitou o branch ou os parâmetros',429:'Limite de solicitações atingido'}
    return 'GitHub HTTP {} · {}'.format(code,reasons.get(code,'Resposta inesperada'))


def sync_dispatch(now):
    if not SYNC_LOCK.acquire(False):
        return 409,{'message':'Existe uma sincronização em andamento.'}
    try:
        return _sync_dispatch(now)
    finally:
        SYNC_LOCK.release()


def _sync_dispatch(now):
    token=github_token()
    if not token:
        return 503,{'message':'Configure o token GitHub na Oracle antes de sincronizar.'}
    state=read_sync_state()
    active=('queued','in_progress','dispatch_pending','confirmation_pending')
    if state.get('status') in active:
        _sync_status(now,True)
        state=read_sync_state()
        if state.get('status') in active:
            return 409,{'message':'Sincronização em andamento ou aguardando confirmação pelo GitHub.',
                        'requestId':state.get('requestId')}
    last=int(state.get('requestedEpoch') or 0)
    if last and now-last<SYNC_COOLDOWN:
        return 429,{'message':'Aguarde 2 minutos entre sincronizações.',
                    'retryAfterSeconds':SYNC_COOLDOWN-(now-last)}
    request_id=secrets.token_hex(10)
    state=dict(status='dispatch_pending',requestedEpoch=now,requestedAt=iso_utc(now),requestId=request_id,
               runId=None,completedAt=None,conclusion=None)
    write_json(SYNC_FILE,state)
    try:
        code,payload=github_request('/actions/workflows/'+GITHUB_WORKFLOW+'/dispatches',token,
                                    method='POST',body=json.dumps({'ref':'main','inputs':{'request_id':request_id}}).encode('utf-8'))
    except urllib.error.HTTPError as exc:
        state['status']='dispatch_rejected' if exc.code<500 else 'confirmation_pending'
        state['githubError']=github_error(exc.code)
        write_json(SYNC_FILE,state)
        return 503,{'message':state['githubError'],'githubStatus':exc.code,'requestId':request_id}
    except (OSError, ValueError, TypeError, urllib.error.URLError):
        code=0
        payload={}
    if code not in (200,202,204):
        state['status']='confirmation_pending'
        state['githubError']='Aceite não confirmado. A Oracle consultará o GitHub pelo ID antes de permitir outro disparo.'
        write_json(SYNC_FILE,state)
        return 503,{'message':state['githubError'],'requestId':request_id}
    run_id=payload.get('workflow_run_id') if isinstance(payload,dict) else None
    state.update(status='queued',runId=run_id if type(run_id) is int and run_id>0 else None)
    write_json(SYNC_FILE,state)
    return 202,{'message':'GitHub aceitou o disparo. A execução está na fila.',
                'requestedAt':state['requestedAt'],'requestId':request_id}


def health_running():
    try:
        value = subprocess.check_output(
            ['/bin/systemctl','show','-p','ActiveState','--value','jojo-link-health.service'],
            stderr=subprocess.DEVNULL, timeout=2).decode().strip()
        return value in ('active','activating','reloading')
    except (OSError,subprocess.SubprocessError):
        return False




def _authenticated_edit(now, body, ip):
    """Verifica Master Key e usa a mesma protecao contra tentativas dos demais edits."""
    key = body.get('key')
    if not isinstance(key, str) or not 1 <= len(key) <= 128:
        return 400, {'message': 'Master Key invalida'}
    st = load_state(now)
    fails = st.get('failed', [])
    if (len(fails) >= MAX_GLOBAL_FAILURES or sum(x.get('ip') == ip for x in fails) >= MAX_IP_FAILURES) and not verified_admin_session(key):
        return 429, {'message': 'Muitas tentativas; aguarde alguns minutos'}
    if not verify(key):
        fails.append({'at': now, 'ip': ip})
        st['failed'] = fails
        write_json(STATE_FILE, st)
        return 401, {'message': 'Master Key incorreta'}
    st['failed'] = []
    write_json(STATE_FILE, st)
    return None


def health_resolutions():
    data = read_json(HEALTH_RESOLUTIONS_FILE, {'schemaVersion': 1, 'resolved': {}})
    records = data.get('resolved', {}) if isinstance(data, dict) else {}
    if not isinstance(records, dict):
        records = {}
    valid = {k: v for k, v in records.items()
             if isinstance(k, str) and REVIEW_KEY_PATTERN.fullmatch(k)
             and isinstance(v, dict)}
    return {'schemaVersion': 1, 'resolved': valid}


def change_health_resolution(now, body, ip):
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    source = body.get('sourceKey', '')
    action = body.get('action', '')
    if not isinstance(source, str) or not REVIEW_KEY_PATTERN.fullmatch(source):
        return 400, {'message': 'Identificador da fonte invalido'}
    if action not in ('resolve', 'reopen'):
        return 400, {'message': 'Acao invalida'}
    data = health_resolutions()
    if action == 'resolve':
        if source not in data['resolved'] and len(data['resolved']) >= 2000:
            return 409, {'message': 'Limite de marcacoes administrativas atingido'}
        data['resolved'][source] = {'resolvedAt': iso_utc(now),
                                   'note': 'Resolvido manualmente (reproducao nao verificada pelo monitor)'}
    else:
        data['resolved'].pop(source, None)
    try:
        write_json(HEALTH_RESOLUTIONS_FILE, data)
        return 200, {'message': 'Marcado como arrumado (manualmente)' if action == 'resolve' else 'Alerta reaberto',
                     'sourceKey': source, 'resolved': action == 'resolve'}
    except OSError:
        return 503, {'message': 'Nao foi possivel salvar o estado na Oracle'}


def ppv_resolutions():
    data = read_json(PPV_RESOLUTIONS_FILE, {'schemaVersion': 1, 'resolved': {}})
    records = data.get('resolved', {}) if isinstance(data, dict) else {}
    if not isinstance(records, dict):
        records = {}
    valid = {k: v for k, v in records.items()
             if isinstance(k, str) and re.fullmatch(r'[a-z0-9]{2,12}\|\d{4}-\d{2}-\d{2}\|[a-f0-9]{8}', k)
             and isinstance(v, dict)}
    return {'schemaVersion': 1, 'resolved': valid}


def change_ppv_resolution(now, body, ip):
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    ref = body.get('referenceKey', '')
    action = body.get('action', '')
    if not isinstance(ref, str) or not re.fullmatch(r'[a-z0-9]{2,12}\|\d{4}-\d{2}-\d{2}\|[a-f0-9]{8}', ref):
        return 400, {'message': 'Referencia de PPV invalida'}
    if action not in ('resolve', 'reopen'):
        return 400, {'message': 'Acao invalida'}
    data = ppv_resolutions()
    if action == 'resolve':
        if ref not in data['resolved'] and len(data['resolved']) >= 5000:
            return 409, {'message': 'Limite de marcacoes atingido'}
        data['resolved'][ref] = {'resolvedAt': iso_utc(now),
                                 'note': 'Resolvido manualmente, sem verificacao de reproducao'}
    else:
        data['resolved'].pop(ref, None)
    try:
        write_json(PPV_RESOLUTIONS_FILE, data)
        return 200, {'message': 'PPV marcado como resolvido' if action == 'resolve' else 'PPV reaberto',
                     'referenceKey': ref, 'resolved': action == 'resolve'}
    except OSError:
        return 503, {'message': 'Falha ao salvar na Oracle'}


def review_metadata():
    data = read_json(REVIEW_METADATA_FILE, {'schemaVersion': 1, 'items': {}})
    records = data.get('items') if isinstance(data, dict) else {}
    if not isinstance(records, dict):
        records = {}
    return {'schemaVersion': 1, 'items': {
        k: v for k, v in records.items()
        if isinstance(k, str) and REVIEW_KEY_PATTERN.fullmatch(k) and isinstance(v, dict)
    }}


def change_review_metadata(now, body, ip):
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    source = body.get('sourceKey', '')
    if not isinstance(source, str) or not REVIEW_KEY_PATTERN.fullmatch(source):
        return 400, {'message': 'Fonte invalida'}
    title = body.get('title', '')
    if not isinstance(title, str) or not 1 <= len(title.strip()) <= 220 or any(ord(c) < 32 for c in title):
        return 400, {'message': 'Titulo invalido (1 a 220 caracteres)'}
    level = body.get('quality', 'extra')
    if level not in ('extra', 'best', 'classic'):
        return 400, {'message': 'Categoria de revisao invalida'}
    duration = body.get('duration', '')
    if not isinstance(duration, str) or (duration and not re.fullmatch(r'[0-9]{1,3}:[0-5][0-9](?::[0-5][0-9])?', duration)):
        return 400, {'message': 'Duracao invalida. Use MM:SS ou HH:MM:SS'}
    thumb = body.get('thumbnailUrl', '')
    if not isinstance(thumb, str) or (thumb and not allowed_thumbnail(thumb)):
        return 400, {'message': 'Miniatura HTTPS fora da lista de provedores permitidos'}
    data = review_metadata()
    if source not in data['items'] and len(data['items']) >= 2000:
        return 409, {'message': 'Limite de edicoes administrativas atingido'}
    item = {'title': title.strip(), 'quality': level, 'duration': duration,
            'thumbnailUrl': thumb, 'updatedAt': iso_utc(now)}
    data['items'][source] = item
    try:
        write_json(REVIEW_METADATA_FILE, data)
        return 200, {'message': 'Revisao editada na Oracle. Nao aprovou nem vinculou o video.',
                     'sourceKey': source, 'metadata': item}
    except OSError:
        return 503, {'message': 'Nao foi possivel gravar a revisao na Oracle'}

def health_status(now):
    raw = read_json(HEALTH_REPORT,{})
    if not isinstance(raw,dict):
        raw = {}
    state = load_state(now)
    last = int(state.get('healthLastAt',0) or 0)
    wait = max(0, HEALTH_MANUAL_COOLDOWN - (now - last)) if last else 0
    used = int(state.get('healthUsed',0) or 0) if state.get('healthDay') == day_brazil(now) else 0
    active = health_running()
    queued = HEALTH_TRIGGER.exists()
    resolutions = health_resolutions()['resolved']
    issues=[]
    for issue in (raw.get('issues') or []):
        if not isinstance(issue,dict):
            continue
        kind=str(issue.get('platform',''))
        vid=str(issue.get('sourceKey','')).split(':')[-1]
        if not valid_source(kind,vid):
            continue
        event=issue.get('event') if isinstance(issue.get('event'),dict) else {}
        alternatives=[]
        for item in (issue.get('alternatives') or [])[:3]:
            if not isinstance(item,dict):
                continue
            pk=str(item.get('platform',''));pv=str(item.get('videoId',''))
            if valid_source(pk,pv):
                alternatives.append({'platform':pk,'videoId':pv,'url':canonical_url(pk,pv),
                                     'title':str(item.get('title',''))[:180],
                                     'reason':str(item.get('reason',''))[:70]})
        source_key = kind + ':' + vid
        issues.append({'platform':kind,'sourceKey':source_key,'resolvedManually':source_key in resolutions,
                       'url':canonical_url(kind,vid),
                       'state':str(issue.get('state',''))[:40],
                       'httpCode':issue.get('httpCode'),
                       'lastCheckedAt':str(issue.get('lastCheckedAt',''))[:45],
                       'consecutiveNotFound':int(issue.get('consecutiveNotFound') or 0),
                       'event':{'id':str(event.get('id',''))[:180],
                                'company':str(event.get('company',''))[:14],
                                'title':str(event.get('title',''))[:130],
                                'date':str(event.get('date',''))[:10]},
                       'alternatives':alternatives})
    now_epoch = int(time.time())
    recent = [v for v in (raw.get('records') or {}).values() if isinstance(v,dict) and int(v.get('lastEpoch') or 0) >= now_epoch - 48*3600]
    return {'configured':True,'hasReport':bool(raw.get('checkedAt')),
            'checkedAt':raw.get('checkedAt'),'lastProbeAt':raw.get('lastProbeAt'),'recent48h':len(recent),
            'playbackVerified':0,'runStartedAt':raw.get('runStartedAt'),
            'running':active,'queued':queued,'batchSize':int(raw.get('batchSize') or 0),
            'totalSources':int(raw.get('totalSources') or 0),
            'counts':raw.get('counts') if isinstance(raw.get('counts'),dict) else {},
            'issueCount':int(raw.get('issueCount') or 0),'issues':issues,
            'manualResolutions':resolutions, 'manualResolutionCount':len(resolutions),
            'catalogueFailures':(raw.get('catalogueFailures') or [])[:10],
            'error':str(raw.get('error') or '')[:250],
            'cooldownSeconds':wait,'manualRemainingToday':max(0,HEALTH_MANUAL_DAILY_LIMIT-used),
            'canRequest':not (active or queued or wait or used>=HEALTH_MANUAL_DAILY_LIMIT),
            'automatedReplacement':False,'autoEveryHours':12,
            'note':'HTTP 200 indica página acessível; não garante reprodução do vídeo.'}


def health_request(now, key, ip='health'):
    state = load_state(now)
    fails=state.get('failed',[])
    if (len(fails)>=MAX_GLOBAL_FAILURES or sum(f.get('ip')==ip for f in fails)>=MAX_IP_FAILURES) and not verified_admin_session(key):
        return 429,{'message':'Muitas tentativas. Aguarde 15 minutos.'}
    if not verify(key):
        fails.append({'at':now,'ip':ip})
        state['failed']=fails
        write_json(STATE_FILE,state)
        return 401,{'message':'Master Key incorreta'}
    state['failed']=[]
    if state.get('healthDay')!=day_brazil(now):
        state['healthDay'],state['healthUsed']=day_brazil(now),0
    last=int(state.get('healthLastAt') or 0)
    if health_running() or HEALTH_TRIGGER.exists():
        return 409,{'message':'Uma checagem de links já está em andamento ou na fila.'}
    if int(state['healthUsed'])>=HEALTH_MANUAL_DAILY_LIMIT:
        return 429,{'message':'Limite de quatro verificações manuais por dia.'}
    if last and now-last<HEALTH_MANUAL_COOLDOWN:
        return 429,{'message':'Aguarde 15 minutos entre verificações de links.',
                    'retryAfterSeconds':HEALTH_MANUAL_COOLDOWN-(now-last)}
    try:
        fd=os.open(str(HEALTH_TRIGGER),os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
        with os.fdopen(fd,'w') as out:
            out.write(iso_utc(now)+'\n')
    except FileExistsError:
        return 409,{'message':'Verificação já solicitada'}
    except OSError:
        return 503,{'message':'Não foi possível agendar a verificação.'}
    state['healthLastAt']=now
    state['healthUsed']=int(state['healthUsed'])+1
    write_json(STATE_FILE,state)
    return 202,{'message':'Verificação solicitada à Oracle. Consulte o status para ver os resultados.',
                'requestedAt':iso_utc(now)}



# Manual player editor: explicit admin-only changes; never generated by the monitor.
# Kept separately from approved.json so later approval-sync cannot resurrect a
# removed source or silently replace a human-curated thumbnail.
EDIT_EVENT_ID = re.compile(r'^[A-Za-z0-9:_-]{8,180}$')
EDIT_SOURCE_KEY = re.compile(r'^(?:archive|okru|bilibili|youtube|dailymotion|youku|vk)\|[^\x00-\x1f]{1,650}$')


def editor_thumbnail(url):
    """An administrator-selected HTTPS image URL. Never fetched by the API."""
    if not url:
        return ''
    if not isinstance(url, str) or len(url) > 700:
        raise ValueError('Miniatura inválida')
    try:
        parsed = urlsplit(url)
        host = (parsed.hostname or '').lower()
        if (parsed.scheme != 'https' or not host or parsed.username or parsed.password
                or host in ('localhost', 'localhost.localdomain')
                or host.endswith(('.local', '.internal', '.localhost'))
                or not re.fullmatch(r'[a-z0-9.-]{4,250}', host)
                or host.replace('.', '').isdigit()
                or not parsed.path):
            raise ValueError('Miniatura precisa ser uma URL pública HTTPS')
    except (TypeError, ValueError):
        raise ValueError('Miniatura precisa ser uma URL pública HTTPS')
    return url


def editor_source_key(src):
    if not isinstance(src, dict):
        return ''
    kind = str(src.get('type') or src.get('platform') or '')
    token = str(src.get('videoId') or '')
    if kind == 'archive':
        token = token or str(src.get('url') or '')
    return kind + '|' + token if kind in ('archive', 'okru', 'bilibili', 'youtube', 'dailymotion', 'youku', 'vk') and token else ''


def editor_part(raw):
    part, total = raw.get('part', 0), raw.get('partTotal', 0)
    if type(part) is not int or type(total) is not int or not 0 <= part <= 99 or not 0 <= total <= 99 or (total and (not part or total < part)):
        raise ValueError('Numeração de partes inválida')
    return {'part': part, 'partTotal': total}


def parse_editor_source(raw):
    """Allowlisted video provider URLs only; no arbitrary embeds or javascript."""
    if not isinstance(raw, dict):
        raise ValueError('Fonte inválida')
    link = str(raw.get('url') or '').strip()
    if not 1 <= len(link) <= 650:
        raise ValueError('URL da fonte inválida')
    try:
        u = urlsplit(link)
        host, path = (u.hostname or '').lower(), unquote(u.path)
        if u.scheme != 'https' or u.username or u.password or u.fragment:
            raise ValueError()
    except ValueError:
        raise ValueError('Informe uma URL HTTPS do OK.ru, Bilibili, YouTube, Dailymotion, Youku ou Archive')
    from jojo_video38 import bili_spec, youku_spec
    bili = bili_spec(link)
    youku = youku_spec(link)
    kind, vid = '', ''
    if host == 'vk.ru' and path == '/video_ext.php':
        from urllib.parse import parse_qsl, urlencode
        try:
            if u.port is not None or not u.query:
                raise ValueError()
            pairs = parse_qsl(u.query, keep_blank_values=True, strict_parsing=True)
            params = dict(pairs)
            allowed = {'oid', 'id', 'hd', 't', 'autoplay'}
            if (len(params) != len(pairs) or
                    not {'oid', 'id'} <= set(params) or
                    not set(params) <= allowed):
                raise ValueError()
            oid, video_id = params['oid'], params['id']
            if not re.fullmatch(r'-?[0-9]{1,20}', oid):
                raise ValueError()
            if not re.fullmatch(r'[0-9]{1,20}', video_id):
                raise ValueError()
            if 'hd' in params and params['hd'] not in ('1', '2', '3', '4'):
                raise ValueError()
            if 't' in params and (
                    not re.fullmatch(r'(?:[0-9]{1,4}h)?(?:[0-9]{1,2}m)?(?:[0-9]{1,2}s)?', params['t'])
                    or not re.search(r'[hms]', params['t'])):
                raise ValueError()
            if 'autoplay' in params and params['autoplay'] not in ('0', '1'):
                raise ValueError()
            ordered = [('oid', oid), ('id', video_id)]
            ordered.extend((k, params[k]) for k in ('hd', 't', 'autoplay') if k in params)
            kind, vid = 'vk', oid + '_' + video_id
            link = 'https://vk.ru/video_ext.php?' + urlencode(ordered)
        except (TypeError, ValueError):
            kind, vid = '', ''
    elif youku:
        kind, vid, link = 'youku', youku['id'], youku['url']
    elif bili:
        kind, vid, link = 'bilibili', bili['id'], bili['url']
    elif host == 'ok.ru' and not u.query:
        m = re.fullmatch(r'/video(?:embed)?/([0-9]{8,20})/?', path)
        if m:
            kind, vid = 'okru', m.group(1)
            link = 'https://ok.ru/video/' + vid
    elif host == 'www.bilibili.tv' and not u.query:
        m = re.fullmatch(r'/en/video/([0-9]{8,20})/?', path)
        if m:
            kind, vid = 'bilibili', m.group(1)
            link = 'https://www.bilibili.tv/en/video/' + vid
    elif host in ('www.youtube.com', 'youtube.com') and path == '/watch':
        from urllib.parse import parse_qs
        values = parse_qs(u.query).get('v') or []
        if len(values) == 1 and re.fullmatch(r'[A-Za-z0-9_-]{11}', values[0]):
            kind, vid = 'youtube', values[0]
            link = 'https://www.youtube.com/watch?v=' + vid
    elif host == 'youtu.be' and not u.query:
        m = re.fullmatch(r'/([A-Za-z0-9_-]{11})/?', path)
        if m:
            kind, vid = 'youtube', m.group(1)
            link = 'https://www.youtube.com/watch?v=' + vid
    elif host == 'www.dailymotion.com' and not u.query:
        m = re.fullmatch(r'/video/([a-zA-Z0-9]+)/?', path)
        if m:
            kind, vid = 'dailymotion', m.group(1)
            link = 'https://www.dailymotion.com/video/' + vid
    elif host in ('archive.org', 'www.archive.org'):
        # Manual event editor accepts Archive item pages AND real video files.
        # A /details page is a landing page, never a direct MP4; use /embed.
        # Do not relax valid_archive_url(), which protects the approval flow.
        from urllib.parse import parse_qs, quote
        params = parse_qs(u.query, keep_blank_values=True)
        allow_start = (set(params) <= {'start'} and
                       (not params or (len(params['start']) == 1 and
                        re.fullmatch(r'[0-9]{1,7}(?:[.][0-9]{1,3})?', params['start'][0]))))
        m = re.fullmatch(r'/(?:details|embed)/([a-zA-Z0-9_.-]{3,120})/?', path)
        if m and '..' not in m.group(1) and allow_start:
            link = 'https://archive.org/embed/' + m.group(1)
            vid = 'a' + hashlib.sha256(link.encode('utf-8')).hexdigest()[:32]
            kind = 'archive'
        else:
            # Real video files under /download/<item>/<filename>.mp4.
            link = 'https://archive.org' + u.path if host == 'www.archive.org' else link
            vid = 'a' + hashlib.sha256(link.encode('utf-8')).hexdigest()[:32]
            if valid_archive_url(link, vid):
                kind = 'archive'
    if not kind:
        raise ValueError('URL de vídeo não reconhecida ou não permitida')
    result = {'type': kind, 'videoId': vid, 'url': link, 'label': 'Adição manual · VK Video' if kind == 'vk' else 'Adição manual · ' + kind}
    if 'part' in raw or 'partTotal' in raw:
        result.update(editor_part(raw))
    thumb = editor_thumbnail(raw.get('thumbnailUrl') or '')
    if thumb:
        result['thumbnail'] = thumb
    return result


def editor_entries():
    data = read_json(EVENT_EDITS_FILE, {'schemaVersion': 1, 'events': {}})
    if not isinstance(data, dict) or not isinstance(data.get('events'), dict):
        raise ValueError('Banco de edições inválido')
    return data


def edit_event(now, body, ip):
    key = body.get('key')
    if not isinstance(key, str) or not 1 <= len(key) <= 128:
        return 400, {'message': 'Master Key inválida'}
    state = load_state(now)
    fails = state.get('failed', [])
    if (len(fails) >= MAX_GLOBAL_FAILURES or sum(x.get('ip') == ip for x in fails) >= MAX_IP_FAILURES) and not verified_admin_session(key):
        return 429, {'message': 'Muitas tentativas, aguarde 15 minutos'}
    if not verify(key):
        fails.append({'ip': ip, 'at': now})
        state['failed'] = fails
        write_json(STATE_FILE, state)
        return 401, {'message': 'Master Key incorreta'}
    state['failed'] = []
    write_json(STATE_FILE, state)
    if body.get('rightsConfirmed') is not True:
        return 400, {'message': 'Confirme a autorização e a correspondência das fontes'}
    try:
        eid = str(body.get('eventId') or '')
        if not EDIT_EVENT_ID.fullmatch(eid):
            raise ValueError('Evento inválido')
        removed, added, thumbs = body.get('removed'), body.get('added'), body.get('sourceThumbnails')
        if not isinstance(removed, list) or len(removed) > 80 or not isinstance(added, list) or len(added) > 40:
            raise ValueError('Lista de fontes inválida')
        if not isinstance(thumbs, dict) or len(thumbs) > 80:
            raise ValueError('Miniaturas das fontes inválidas')
        for value in removed:
            if not isinstance(value, str) or not EDIT_SOURCE_KEY.fullmatch(value):
                raise ValueError('Referência para remoção inválida')
        if len(set(removed)) != len(removed):
            raise ValueError('Referência para remoção duplicada')
        parsed = [parse_editor_source(x) for x in added]
        if len({editor_source_key(x) for x in parsed}) != len(parsed):
            raise ValueError('Link repetido no mesmo evento')
        thumbnails = {}
        for skey, value in thumbs.items():
            if not isinstance(skey, str) or not EDIT_SOURCE_KEY.fullmatch(skey):
                raise ValueError('Fonte da miniatura inválida')
            image = editor_thumbnail(value)
            if image:
                thumbnails[skey] = image
        poster = editor_thumbnail(body.get('thumbnailUrl') or '')
        current = editor_entries()
        events = current['events']
        if eid not in events and len(events) >= 2500:
            raise ValueError('Limite de registros administrativos atingido')
        old = events.get(eid, {})
        prev = int(old.get('revision', 0) or 0)
        if body.get('expectedRevision') != prev:
            return 409, {'message': 'O evento foi editado em outra sessão. Reabra o lápis antes de salvar.'}
        source_parts = body.get('sourceParts', old.get('sourceParts', {}))
        if not isinstance(source_parts, dict) or len(source_parts) > 80:
            raise ValueError('Lista de partes inválida')
        checked_parts = {}
        for skey, meta in source_parts.items():
            if not isinstance(skey, str) or not EDIT_SOURCE_KEY.fullmatch(skey) or not isinstance(meta, dict):
                raise ValueError('Referência de parte inválida')
            checked_parts[skey] = editor_part(meta)
        source_embeds = body.get('sourceEmbeds', old.get('sourceEmbeds', {}))
        if not isinstance(source_embeds, dict) or len(source_embeds) > 80:
            raise ValueError('Lista de embeds inválida')
        checked_embeds = {}
        for skey, embed in source_embeds.items():
            match = re.fullmatch(r'https://geo\.dailymotion\.com/player/[A-Za-z0-9]{1,40}\.html\?video=([A-Za-z0-9]{1,64})', embed or '') if isinstance(embed, str) else None
            if skey in removed:
                continue
            if not match or skey != 'dailymotion|' + match[1]:
                raise ValueError('Embed Dailymotion incompatível com o vídeo')
            checked_embeds[skey] = embed
        old_added = {editor_source_key(x): x for x in old.get('added', [])}
        for src in parsed:
            previous = old_added.get(editor_source_key(src), {})
            if 'part' not in src and 'part' in previous:
                src.update(editor_part(previous))
        # Optional metadata overrides; old clients cannot erase them by omission.
        metadata = {}
        for field in ('eventTitle', 'eventDate'):
            value = body.get(field, old.get(field))
            if value is None:
                if field in body:
                    raise ValueError('Identificação do evento inválida')
                continue
            if not isinstance(value, str):
                raise ValueError('Identificação do evento inválida')
            if field == 'eventTitle':
                value = value.strip()
                if not 2 <= len(value) <= 200 or any(ord(c) < 32 or ord(c) == 127 for c in value):
                    raise ValueError('Nome do evento inválido')
            else:
                if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', value):
                    raise ValueError('Data do evento inválida')
                try:
                    parsed_date = dt.datetime.strptime(value, '%Y-%m-%d').date()
                except ValueError:
                    raise ValueError('Data do evento inválida')
                if parsed_date.isoformat() != value:
                    raise ValueError('Data do evento inválida')
            metadata[field] = value
        new_row = {'revision': prev + 1, 'removed': removed,
                   'added': parsed, 'sourceThumbnails': thumbnails, 'sourceParts': checked_parts, 'sourceEmbeds': checked_embeds,
                   'thumbnailUrl': poster, 'updatedAt': iso_utc(now)}
        new_row.update(metadata)
        events[eid] = new_row
        write_json(EVENT_EDITS_FILE, current)
        if parsed:
            from jojo_notes_sync21 import source_committed
            source_committed(eid,now)
        # Append-only, no secrets, for recovering mistaken source removals.
        audit = {'at': iso_utc(now), 'eventId': eid, 'revision': prev + 1,
                 'removed': removed, 'added': [editor_source_key(x) for x in parsed], 'sourceParts': checked_parts, 'addedParts': {editor_source_key(x): editor_part(x) for x in parsed}}
        audit['metadata'] = metadata
        fd = os.open(str(EVENT_EDITS_AUDIT), os.O_CREAT | os.O_WRONLY | os.O_APPEND, 0o600)
        with os.fdopen(fd, 'a', encoding='utf-8') as f:
            f.write(json.dumps(audit, ensure_ascii=False) + '\n')
        return 200, {'message': 'Edição salva na Oracle. O site aplica as fontes ao abrir.',
                     'eventId': eid, 'event': new_row}
    except (ValueError, TypeError, OSError) as exc:
        if isinstance(exc, OSError):
            return 503, {'message': 'Falha ao salvar alterações na Oracle'}
        return 400, {'message': str(exc)[:160]}


# Manual PPV cards registered from an audited missing reference. The event lives
# in the same persistent Oracle document as the editable source overlays.
MANUAL_PPV_COMPANIES = frozenset(('wwe', 'wcw', 'ecw', 'tna', 'roh', 'njpw', 'nxt', 'aew'))
MANUAL_SHOWS = frozenset(('PPV', 'RAW', 'SmackDown', 'NXT', 'Dynamite', 'Collision', 'Rampage', 'Impact', 'HonorClub'))



def upload_thumbnail(now, body, ip):
    """Admin-only user-provided image upload. API key never leaves Oracle."""
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    if body.get('rightsConfirmed') is not True:
        return 400, {'message': 'Confirme a autorização para publicar a imagem'}
    try:
        image = body.get('image', '')
        if not isinstance(image, str) or len(image) > 2_796_204:
            raise ValueError()
        raw = base64.b64decode(image, validate=True)
        if not 12 <= len(raw) <= 2 * 1024 * 1024:
            raise ValueError()
        if not (raw.startswith(b'\xff\xd8\xff') or raw.startswith(b'\x89PNG\r\n\x1a\n') or (raw[:4] == b'RIFF' and raw[8:12] == b'WEBP')):
            raise ValueError()
    except (ValueError, TypeError, binascii.Error):
        return 400, {'message': 'Envie uma imagem JPG, PNG ou WebP de até 2 MB'}
    try:
        key = (os.environ.get('IMGBB_API_KEY') or (DIR / 'imgbb_api_key').read_text(encoding='utf-8')).strip()
    except OSError:
        key = ''
    if not key:
        return 503, {'message': 'ImgBB ainda não configurado na Oracle'}
    digest = hashlib.sha256(raw).hexdigest()
    cache_path = DIR / 'imgbb_uploads.json'
    cache = read_json(cache_path, {})
    if not isinstance(cache, dict):
        cache = {}
    saved = cache.get(digest, '')
    if saved and allowed_thumbnail(saved) and urlsplit(saved).hostname == 'i.ibb.co':
        return 200, {'url': saved, 'cached': True}
    try:
        req = urllib.request.Request('https://api.imgbb.com/1/upload', data=urlencode({'key': key, 'image': image}).encode('ascii'), headers={'Content-Type': 'application/x-www-form-urlencoded'}, method='POST')
        with urllib.request.urlopen(req, timeout=25) as response:
            result = json.loads(response.read(128000).decode('utf-8'))
        url = result.get('data', {}).get('url', '')
        if not result.get('success') or not allowed_thumbnail(url) or urlsplit(url).hostname != 'i.ibb.co':
            raise ValueError()
        cache[digest] = url
        write_json(cache_path, dict(list(cache.items())[-1000:]))
        return 200, {'url': url}
    except (OSError, ValueError, TypeError, AttributeError):
        return 502, {'message': 'ImgBB não confirmou o envio. Confira a chave e tente novamente.'}


def fill_thumbnails(now, body, ip):
    """Fill missing event posters from image URLs the site already knows. Never overwrites."""
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    items = body.get('items')
    if not isinstance(items, list) or not 1 <= len(items) <= 200:
        return 400, {'message': 'Lista de fotos inválida'}
    try:
        current = editor_entries()
        events = current['events']
        filled = []
        for item in items:
            if not isinstance(item, dict):
                raise ValueError('Item inválido')
            eid = str(item.get('eventId') or '')
            if not EDIT_EVENT_ID.fullmatch(eid):
                raise ValueError('Evento inválido')
            image = editor_thumbnail(item.get('thumbnailUrl') or '')
            if not image:
                continue
            row = events.get(eid)
            if row and row.get('thumbnailUrl'):
                continue
            if row is None:
                if len(events) >= 2500:
                    raise ValueError('Limite de registros administrativos atingido')
                row = {'revision': 0, 'removed': [], 'added': [], 'sourceThumbnails': {}}
                events[eid] = row
            row['thumbnailUrl'] = image
            row['revision'] = int(row.get('revision', 0) or 0) + 1
            row['updatedAt'] = iso_utc(now)
            filled.append(eid)
        if filled:
            write_json(EVENT_EDITS_FILE, current)
    except (ValueError, TypeError) as exc:
        return 400, {'message': str(exc)}
    return 200, {'filled': filled}



REVIEW_EVENT_COMPANIES = frozenset((
    'wwe', 'wcw', 'ecw', 'tna', 'roh', 'njpw', 'nxt', 'aew', 'lucha',
    'stardom', 'noah', 'ajpw', 'marigold', 'ddt', 'dragongate', 'tjpw',
    'sendaigirls', 'seadlinnng', 'bjw', 'gleat', 'marvelous', 'basara',
    'ganbare', 'cmll'
))


def create_review_event(now, body, ip):
    """Create a normal chronology row in the existing manualEvents overlay.
    No video is approved here; source approval remains a separate operation.
    """
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    if body.get('identificationReviewed') is not True:
        return 400, {'message': 'Revise os dados identificados antes de criar o evento'}
    try:
        company = str(body.get('company') or '').strip().lower()
        if company not in REVIEW_EVENT_COMPANIES:
            raise ValueError('Companhia inválida ou não cadastrada')
        title = body.get('title')
        if not isinstance(title, str) or not 2 <= len(title.strip()) <= 180 or any(ord(c) < 32 for c in title):
            raise ValueError('Nome do evento inválido')
        title = title.strip()
        date = body.get('date')
        if not isinstance(date, str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', date):
            raise ValueError('Data do evento pendente ou inválida')
        parsed_date = dt.datetime.strptime(date, '%Y-%m-%d').date()
        if parsed_date.isoformat() != date:
            raise ValueError('Data do evento inválida')
        show = body.get('show', 'Outros / Especiais')
        if not isinstance(show, str) or not 1 <= len(show.strip()) <= 80 or any(ord(c) < 32 for c in show):
            raise ValueError('Programa inválido')
        show = show.strip()
        event_type = str(body.get('eventType') or 'uncertain')
        allowed_types = {'full_show', 'ppv', 'special', 'tournament', 'match', 'match_compilation', 'highlights', 'interview', 'uncertain'}
        if event_type not in allowed_types:
            raise ValueError('Tipo de conteúdo inválido')
        if event_type == 'match':
            raise ValueError('Luta individual não pode ser cadastrada como evento completo')
        category = str(body.get('category') or 'unclassified')[:60]
        description = body.get('description') or ''
        if not isinstance(description, str) or len(description) > 2000:
            raise ValueError('Descrição inválida')
        aliases = body.get('aliases') or []
        if not isinstance(aliases, list) or len(aliases) > 12:
            raise ValueError('Lista de aliases inválida')
        clean_aliases = []
        for alias in aliases:
            if not isinstance(alias, str) or not 2 <= len(alias.strip()) <= 120 or any(ord(c) < 32 for c in alias):
                raise ValueError('Alias inválido')
            value = alias.strip()
            if value.casefold() != title.casefold() and value.casefold() not in [x.casefold() for x in clean_aliases]:
                clean_aliases.append(value)
        thumb = editor_thumbnail(body.get('sourceThumbnail') or '')
        if not thumb:
            thumb = ''
        source_meta = body.get('sourceMetadata') or {}
        if not isinstance(source_meta, dict):
            raise ValueError('Metadados da fonte inválidos')
        cagematch_id = str(body.get('cagematchId') or '').strip()
        if cagematch_id and not re.fullmatch(r'\d{1,12}', cagematch_id):
            raise ValueError('ID CAGEMATCH inválido')
        cagematch_url = str(body.get('cagematchUrl') or '').strip()
        if cagematch_url and (urlsplit(cagematch_url).hostname or '').lower() not in {'cagematch.net', 'www.cagematch.net'}:
            raise ValueError('URL CAGEMATCH inválida')
        source_meta = {
            'platform': str(source_meta.get('platform') or '')[:30],
            'videoId': str(source_meta.get('videoId') or '')[:80],
            'url': str(source_meta.get('url') or '')[:650],
            'title': str(source_meta.get('title') or '')[:220],
            'profile': str(source_meta.get('profile') or '')[:180],
            'publishedAt': str(source_meta.get('publishedAt') or '')[:80],
            'duration': str(source_meta.get('duration') or '')[:40],
            'description': str(source_meta.get('description') or '')[:1200]
        }
        canonical_title = re.sub(r'[^a-z0-9]+', '-', title.casefold()).strip('-')
        canonical = (company + '|' + date + '|' + canonical_title).encode('utf-8')
        event_id = 'manual:' + company + ':' + date + ':' + hashlib.sha256(canonical).hexdigest()[:16]
        doc = editor_entries()
        manual = doc.setdefault('manualEvents', {})
        if not isinstance(manual, dict):
            raise ValueError('Cadastro manual inválido')
        existing = manual.get(event_id)
        if existing:
            return 200, {'message': 'Evento já estava cadastrado; nenhum duplicado foi criado', 'event': existing, 'duplicate': True}
        alias_set = {x.casefold() for x in clean_aliases + [title]}
        for row in manual.values():
            if not isinstance(row, dict) or row.get('company') != company or row.get('date') != date:
                continue
            names = {str(row.get('title') or '').casefold()}
            names.update(str(x).casefold() for x in row.get('aliases', []) if isinstance(x, str))
            if alias_set & names:
                return 409, {'message': 'Já existe um evento manual com este nome ou alias nesta data', 'event': row}
        if len(manual) >= 2500:
            raise ValueError('Limite de eventos manuais atingido')
        record = {
            'id': event_id, 'company': company, 'date': date, 'year': parsed_date.year,
            'title': title, 'aliases': clean_aliases, 'show': show, 'category': category,
            'eventType': event_type, 'description': description, 'cagematchId': cagematch_id, 'cagematchUrl': cagematch_url, 'sources': [],
            'thumbnail': thumb, 'sourceThumbnail': thumb,
            'thumbnailSource': 'video_source' if thumb else '',
            'scheduled': False, 'manual': True, 'identificationStatus': 'pending_review',
            'sourceMetadata': source_meta, 'createdAt': iso_utc(now)
        }
        manual[event_id] = record
        write_json(EVENT_EDITS_FILE, doc)
        fd = os.open(str(EVENT_EDITS_AUDIT), os.O_CREAT | os.O_WRONLY | os.O_APPEND, 0o600)
        with os.fdopen(fd, 'a', encoding='utf-8') as f:
            f.write(json.dumps({'at': iso_utc(now), 'action': 'review_event_create',
                                'eventId': event_id, 'company': company, 'date': date,
                                'source': source_meta, 'cagematchId': cagematch_id}, ensure_ascii=False) + '\n')
        return 201, {'message': 'Evento criado na cronologia da Oracle; a fonte ainda precisa de aprovação separada', 'event': record}
    except (ValueError, TypeError, OSError) as exc:
        if isinstance(exc, OSError):
            return 503, {'message': 'Não foi possível gravar o evento na Oracle'}
        return 400, {'message': str(exc)[:180]}



def create_missing_ppv(now, body, ip):
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    if body.get('rightsConfirmed') is not True:
        return 400, {'message': 'Confirme que a gravação corresponde ao show e você pode compartilhar o link'}
    try:
        company = body.get('company')
        title = body.get('title')
        date = body.get('date')
        if not isinstance(company, str) or company not in MANUAL_PPV_COMPANIES:
            raise ValueError('Brand inválida')
        if not isinstance(title, str) or not (2 <= len(title.strip()) <= 160) or any(ord(c) < 32 for c in title):
            raise ValueError('Nome do show inválido')
        title = title.strip()
        show = body.get('show', 'PPV')
        if not isinstance(show, str) or show not in MANUAL_SHOWS:
            raise ValueError('Programa inválido')
        if not isinstance(date, str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', date):
            raise ValueError('Data do show inválida')
        try:
            parsed_date = dt.datetime.strptime(date, "%Y-%m-%d").date()
        except ValueError:
            raise ValueError('Data do show inválida')
        if parsed_date.isoformat() != date:
            raise ValueError('Data do show inválida')
        sources = body.get('sources')
        if not isinstance(sources, list) or not 1 <= len(sources) <= 6:
            raise ValueError('Adicione de 1 a 6 URLs de vídeo')
        parsed = [parse_editor_source({'url': url}) for url in sources]
        if len({editor_source_key(x) for x in parsed}) != len(parsed):
            raise ValueError('A mesma fonte não pode ser adicionada duas vezes')
        poster = editor_thumbnail(body.get('thumbnailUrl') or '')
        existing_doc = editor_entries()
        manual = existing_doc.setdefault('manualEvents', {})
        if not isinstance(manual, dict):
            raise ValueError('Cadastro manual inválido')
        canonical = (company + '|' + date + '|' + title.casefold()).encode('utf-8')
        event_id = 'manual:' + company + ':' + date + ':' + hashlib.sha256(canonical).hexdigest()[:16]
        # Never overwrite previously edited events, even when the same request is retried.
        if event_id in manual or any(isinstance(x, dict) and x.get('company') == company
                                     and x.get('date') == date and str(x.get('title', '')).casefold() == title.casefold()
                                     for x in manual.values()):
            return 409, {'message': 'Show já cadastrado manualmente. Abra-o na cronologia para editar as fontes.'}
        if len(manual) >= 2500:
            raise ValueError('Limite de cadastros manuais atingido')
        record = {'id': event_id, 'company': company, 'date': date, 'year': parsed_date.year,
                  'title': title, 'show': show, 'sources': parsed, 'thumbnail': poster,
                  'scheduled': False, 'manual': True, 'createdAt': iso_utc(now)}
        manual[event_id] = record
        write_json(EVENT_EDITS_FILE, existing_doc)
        fd = os.open(str(EVENT_EDITS_AUDIT), os.O_CREAT | os.O_WRONLY | os.O_APPEND, 0o600)
        with os.fdopen(fd, 'a', encoding='utf-8') as f:
            f.write(json.dumps({'at': iso_utc(now), 'action': 'manual_ppv_create',
                                'eventId': event_id, 'sourceKeys': [editor_source_key(x) for x in parsed]},
                               ensure_ascii=False) + '\n')
        return 201, {'message': 'Show cadastrado na Oracle. Abra-o na cronologia para editar as fontes.',
                     'event': record}
    except (ValueError, TypeError, OSError) as exc:
        if isinstance(exc, OSError):
            return 503, {'message': 'Não foi possível gravar o cadastro na Oracle'}
        return 400, {'message': str(exc)[:180]}



# JOJO HISTORICAL SOURCE MANAGER V2 — durable Oracle storage (no GitHub writes).
MONITORED_SOURCES_FILE = Path(os.environ.get('JOJO_MONITORED_SOURCES_FILE', str(DIR / 'monitored_sources.json')))
MONITORED_SOURCES_SEED_FILE = Path(os.environ.get('JOJO_MONITORED_SOURCES_SEED_FILE', str(DIR / 'monitored_sources.seed.json')))
MONITOR_SOURCE_LIMIT = 150
MONITOR_SOURCE_STATUSES = ('active', 'paused', 'pending_verification', 'problem', 'removed')
MONITOR_SOURCE_PRIORITIES = ('maximum', 'high', 'medium', 'low')
MONITOR_SOURCE_COMPANIES = ('WWE', 'WWE Divas', 'NXT', 'Stardom', 'TJPW', 'Joshi Wrestling', 'TNA', 'AEW', 'NJPW', 'WCW', 'ECW', 'Outras companhias')
MONITOR_SOURCE_CATEGORIES = ('WWE', 'WWE Divas', 'Wrestling feminino', 'Stardom', 'TJPW', 'Joshi Wrestling', 'TNA', 'AEW', 'NJPW', 'WCW', 'ECW', 'Outras companhias', 'Lutas históricas', 'Lutas avulsas', 'Conteúdo misto')


def _safe_source_tags(raw, allowed, field):
    if raw is None or raw == '':
        return []
    values = raw if isinstance(raw, list) else re.split(r'[,;\n]', str(raw))
    if not isinstance(values, list) or len(values) > 20:
        raise ValueError('Lista de ' + field + ' inválida')
    result = []
    lookup = {x.casefold(): x for x in allowed}
    for value in values:
        if not isinstance(value, str) or len(value) > 60 or any(ord(c) < 32 for c in value):
            raise ValueError('Item inválido em ' + field)
        clean = value.strip()
        canonical = lookup.get(clean.casefold())
        if clean and not canonical:
            raise ValueError('Valor não permitido em ' + field + ': ' + clean[:40])
        if canonical and canonical not in result:
            result.append(canonical)
    return result


def _monitor_source_details(raw, platform_hint='auto'):
    if not isinstance(raw, str) or not 1 <= len(raw.strip()) <= 700 or re.search(r'[\s\\]', raw.strip()):
        raise ValueError('Endereço da fonte inválido')
    parsed = urlsplit(raw.strip())
    try:
        port = parsed.port
    except ValueError:
        raise ValueError('Porta da URL inválida')
    if parsed.scheme != 'https' or parsed.username or parsed.password or parsed.fragment or port not in (None, 443):
        raise ValueError('Use uma URL HTTPS pública sem credenciais')
    host = (parsed.hostname or '').lower().rstrip('.')
    path = parsed.path.rstrip('/') or '/'
    hint = str(platform_hint or 'auto').lower()
    platform = ''
    permanent_id = ''
    source_type = 'profile'
    canonical = ''

    if host in ('ok.ru', 'www.ok.ru'):
        # Supports numeric profile/group IDs and the public OK.ru username form.
        path = re.sub(r'/video/all$', '/video', path)
        match = re.fullmatch(r'/(?:profile|group)/([0-9]{6,20})/video', path)
        slug = re.fullmatch(r'/([A-Za-z0-9_-]{3,80})/video', path)
        if match:
            permanent_id = match.group(1)
        elif slug:
            permanent_id = slug.group(1)
        else:
            raise ValueError('URL OK.ru precisa apontar para /perfil-ou-grupo/video')
        if parsed.query:
            raise ValueError('URL de perfil OK.ru não deve conter parâmetros')
        platform, canonical = 'okru', 'https://ok.ru' + path

    elif host in ('www.bilibili.tv', 'bilibili.tv') and re.fullmatch(r'/en/space/[0-9]{6,20}', path) and not parsed.query:
        platform, permanent_id = 'bilibili', path.rsplit('/', 1)[-1]
        canonical = 'https://www.bilibili.tv' + path

    elif host == 'space.bilibili.com' and re.fullmatch(r'/[0-9]{6,20}', path) and not parsed.query:
        platform, permanent_id = 'bilibili', path.strip('/')
        canonical = 'https://space.bilibili.com/' + permanent_id

    elif host == 'search.bilibili.com' and path == '/all':
        qs = parse_qs(parsed.query, keep_blank_values=True)
        if set(qs) != {'keyword'} or len(qs.get('keyword', [])) != 1 or not 2 <= len(qs['keyword'][0]) <= 100:
            raise ValueError('Pesquisa Bilibili inválida')
        platform, source_type = 'bilibili', 'discovery'
        canonical = 'https://search.bilibili.com/all?keyword=' + urlencode({'keyword': qs['keyword'][0]}).split('=', 1)[1]

    elif host in ('dailymotion.com', 'www.dailymotion.com'):
        match = re.fullmatch(r'/(?:user|profile)/([A-Za-z0-9_-]{3,80})', path)
        if not match or parsed.query:
            raise ValueError('Use a URL pública de perfil Dailymotion /user/nome')
        platform, permanent_id = 'dailymotion', match.group(1)
        canonical = 'https://www.dailymotion.com/user/' + permanent_id

    elif host in ('archive.org', 'www.archive.org'):
        user_match = re.fullmatch(r'/details/@([A-Za-z0-9_.-]{3,100})', path)
        item_match = re.fullmatch(r'/details/([A-Za-z0-9_.-]{3,120})', path)
        if user_match and not parsed.query:
            platform, permanent_id = 'archive', '@' + user_match.group(1)
            canonical = 'https://archive.org' + path
        elif item_match and '..' not in path and not parsed.query:
            platform, permanent_id = 'archive', item_match.group(1)
            canonical = 'https://archive.org' + path
        elif path == '/search':
            qs = parse_qs(parsed.query, keep_blank_values=True)
            if not set(qs).issubset({'query', 'sort'}) or 'query' not in qs or len(qs['query']) != 1 or not 1 <= len(qs['query'][0]) <= 200:
                raise ValueError('Pesquisa do Internet Archive inválida')
            sort = qs.get('sort', ['-addeddate'])[0]
            if sort not in ('-addeddate', 'titleSorter'):
                raise ValueError('Ordenação Archive inválida')
            platform, source_type = 'archive', 'discovery'
            canonical = 'https://archive.org/search?' + urlencode({'query': qs['query'][0], 'sort': sort})
        else:
            raise ValueError('Use um perfil @, item ou pesquisa do Internet Archive')
    elif hint in ('auto', 'other'):
        # Store an unknown public HTTPS source as pending only. It is never crawled
        # until a dedicated adapter exists and an administrator verifies it.
        if not host or host in ('localhost', 'localhost.localdomain') or host.endswith(('.local', '.internal', '.localhost')):
            raise ValueError('Host da fonte inválido')
        try:
            address = ipaddress.ip_address(host)
            if address.is_private or address.is_loopback or address.is_link_local or address.is_reserved or address.is_multicast:
                raise ValueError('Endereço IP privado não permitido')
        except ValueError as exc:
            if str(exc) == 'Endereço IP privado não permitido':
                raise
        platform, source_type = 'other', 'pending_adapter'
        canonical = 'https://' + host + path + (('?' + parsed.query) if parsed.query else '')
    else:
        raise ValueError('Plataforma não corresponde à URL informada')

    if hint not in ('', 'auto', platform):
        raise ValueError('A URL pertence à plataforma ' + platform)
    return {'platform': platform, 'url': canonical, 'permanentId': permanent_id or None, 'sourceType': source_type}


def _monitor_source_permanent_id(details, supplied):
    value = str(supplied or '').strip()
    original = details.get('permanentId')
    if value:
        if not re.fullmatch(r'@?[A-Za-z0-9_.-]{3,120}', value):
            raise ValueError('Identificador permanente inválido')
        if original and value.lstrip('@') != str(original).lstrip('@'):
            raise ValueError('O identificador informado não corresponde à URL')
        return value
    return original


def _monitor_source_url(raw):
    details = _monitor_source_details(raw)
    return details['platform'], details['url']


def _seed_monitor_sources():
    # One-time, read-only import of the existing public source list. All future
    # modifications are stored atomically under JOJO_CTL_DIR on the Oracle host.
    if MONITORED_SOURCES_FILE.exists():
        doc = read_json(MONITORED_SOURCES_FILE, None)
        if isinstance(doc, dict) and isinstance(doc.get('profiles'), list):
            return doc
        raise ValueError('Arquivo persistente de fontes inválido')
    doc = None
    if MONITORED_SOURCES_SEED_FILE.exists():
        doc = read_json(MONITORED_SOURCES_SEED_FILE, None)
    if not isinstance(doc, dict) or not isinstance(doc.get('profiles'), list):
        token = github_token()
        if token:
            _, response = github_request('/contents/config/monitored_sources.json?ref=main', token)
            if not isinstance(response, dict) or response.get('encoding') != 'base64':
                raise ValueError('Lista inicial de fontes indisponível')
            import base64
            doc = json.loads(base64.b64decode(response.get('content', '')).decode('utf-8'))
    if not isinstance(doc, dict) or not isinstance(doc.get('profiles'), list):
        raise ValueError('Não foi possível inicializar fontes na Oracle; envie o seed do pacote')
    doc.setdefault('schemaVersion', 2)
    DIR.mkdir(parents=True, exist_ok=True)
    write_json(MONITORED_SOURCES_FILE, doc)
    return doc


def _read_monitor_sources_doc(token=None):
    doc = _seed_monitor_sources()
    if not isinstance(doc, dict) or not isinstance(doc.get('profiles'), list):
        raise ValueError('Configuração de fontes inválida')
    return None, doc


def _write_monitor_sources_doc(token, sha, doc, message=''):
    if not isinstance(doc, dict) or not isinstance(doc.get('profiles'), list):
        raise ValueError('Configuração de fontes inválida')
    DIR.mkdir(parents=True, exist_ok=True)
    write_json(MONITORED_SOURCES_FILE, doc)
    return True


def _monitor_safe_profile(item):
    if not isinstance(item, dict):
        return None
    try:
        detail = _monitor_source_details(str(item.get('url') or ''), item.get('platform') or 'auto')
    except ValueError:
        return None
    status = str(item.get('status') or ('active' if item.get('enabled') is True else 'paused'))
    if status not in MONITOR_SOURCE_STATUSES:
        status = 'pending_verification'
    return {
        'id': str(item.get('id') or '')[:100],
        'platform': detail['platform'],
        'url': detail['url'],
        'label': str(item.get('label') or item.get('id') or detail.get('permanentId') or detail['platform'])[:90],
        'enabled': status == 'active',
        'status': status,
        'sourceType': str(item.get('sourceType') or detail['sourceType']),
        'adapterSupported': detail['platform'] in ('okru', 'dailymotion', 'youku'),
        'permanentId': item.get('permanentId') or detail['permanentId'],
        'companies': _safe_source_tags(item.get('companies'), MONITOR_SOURCE_COMPANIES, 'companhias'),
        'categories': _safe_source_tags(item.get('categories'), MONITOR_SOURCE_CATEGORIES, 'categorias'),
        'priority': item.get('priority') if item.get('priority') in MONITOR_SOURCE_PRIORITIES else 'medium',
        'notes': str(item.get('notes') or item.get('note') or '')[:800],
        'videoCount': item.get('videoCount') if type(item.get('videoCount')) is int and item.get('videoCount') >= 0 else None,
        'videoCountApproximate': item.get('videoCountApproximate') is True,
        'videosAnalyzed': item.get('videosAnalyzed') if type(item.get('videosAnalyzed')) is int and item.get('videosAnalyzed') >= 0 else None,
        'matchesIdentified': item.get('matchesIdentified') if type(item.get('matchesIdentified')) is int and item.get('matchesIdentified') >= 0 else None,
        'matchesLinked': item.get('matchesLinked') if type(item.get('matchesLinked')) is int and item.get('matchesLinked') >= 0 else None,
        'latestPublication': item.get('latestPublication') if isinstance(item.get('latestPublication'), str) else None,
        'lastVerifiedAt': item.get('lastVerifiedAt') if isinstance(item.get('lastVerifiedAt'), str) else None
    }


def monitor_sources_payload():
    try:
        _, doc = _read_monitor_sources_doc()
        report = read_json(MONITOR_REPORT, {})
        if not isinstance(report, dict):
            report = {}
        report_by_id = {str(x.get('id')): x for x in (report.get('profiles') or []) if isinstance(x, dict)}
        profiles = []
        for raw in doc.get('profiles', [])[:MONITOR_SOURCE_LIMIT]:
            item = _monitor_safe_profile(raw)
            if not item:
                continue
            observed = report_by_id.get(item['id'], {})
            item['observed'] = {
                'state': observed.get('state') if isinstance(observed.get('state'), str) else None,
                'found': observed.get('found') if type(observed.get('found')) is int else None,
                'checkedAt': observed.get('checkedAt') or report.get('checkedAt')
            }
            profiles.append(item)
        safe_report = {
            'checkedAt': report.get('checkedAt'),
            'profiles': report.get('profiles', [])[:MONITOR_SOURCE_LIMIT] if isinstance(report.get('profiles'), list) else [],
            'counts': report.get('counts') if isinstance(report.get('counts'), dict) else {}
        }
        return 200, {'schemaVersion': 2, 'profiles': profiles, 'report': safe_report, 'maxProfiles': MONITOR_SOURCE_LIMIT,
                     'persistence': 'oracle-local'}
    except (urllib.error.HTTPError, urllib.error.URLError, OSError, ValueError, KeyError, TypeError, json.JSONDecodeError):
        return 503, {'message': 'Não foi possível ler as fontes persistidas na Oracle; tente novamente'}


def manage_monitor_source(now, body, ip):
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    action = str(body.get('action') or '')
    if action not in ('add', 'update', 'set_enabled', 'set_status', 'delete', 'verify'):
        return 400, {'message': 'Ação de fonte inválida'}
    try:
        _, doc = _read_monitor_sources_doc()
        sources = doc['profiles']
        if action == 'add':
            details = _monitor_source_details(body.get('url'), body.get('platform') or 'auto')
            label = str(body.get('label') or '').strip()
            if not label:
                label = details.get('permanentId') or details['platform'].upper() + ' · fonte'
            if not 3 <= len(label) <= 90 or any(ord(char) < 32 for char in label):
                raise ValueError('Nome da fonte inválido (3 a 90 caracteres)')
            permanent_id = _monitor_source_permanent_id(details, body.get('permanentId'))
            status = str(body.get('status') or ('pending_verification' if details['sourceType'] != 'profile' or details['platform'] not in ('okru', 'dailymotion') else 'active'))
            if details['sourceType'] != 'profile' or details['platform'] not in ('okru', 'dailymotion', 'youku'):
                status = 'pending_verification'
            if status not in MONITOR_SOURCE_STATUSES or status == 'removed':
                raise ValueError('Estado inicial da fonte inválido')
            if len(sources) >= MONITOR_SOURCE_LIMIT:
                return 409, {'message': 'Limite de ' + str(MONITOR_SOURCE_LIMIT) + ' fontes monitoradas atingido'}
            canonical = details['url'].rstrip('/')
            for item in sources:
                if not isinstance(item, dict) or item.get('status') == 'removed':
                    continue
                old = _monitor_source_details(str(item.get('url') or ''), item.get('platform') or 'auto')
                if old['url'].rstrip('/') == canonical or (permanent_id and old['platform'] == details['platform'] and str(old.get('permanentId') or '').lstrip('@') == permanent_id.lstrip('@')):
                    return 409, {'message': 'Essa fonte já está cadastrada', 'duplicate': True, 'sourceId': item.get('id')}
            entry = {
                'id': 'source-' + hashlib.sha256((details['platform'] + '|' + canonical).encode('utf-8')).hexdigest()[:18],
                'platform': details['platform'], 'url': details['url'], 'label': label,
                'permanentId': permanent_id, 'sourceType': details['sourceType'],
                'enabled': status == 'active', 'status': status,
                'companies': _safe_source_tags(body.get('companies'), MONITOR_SOURCE_COMPANIES, 'companhias'),
                'categories': _safe_source_tags(body.get('categories'), MONITOR_SOURCE_CATEGORIES, 'categorias'),
                'priority': str(body.get('priority') or 'medium'),
                'notes': str(body.get('notes') or '')[:800],
                'createdAt': iso_utc(now), 'updatedAt': iso_utc(now),
                'videoCount': None, 'videosAnalyzed': None, 'matchesIdentified': None, 'matchesLinked': None,
                'latestPublication': None, 'lastVerifiedAt': None
            }
            if entry['priority'] not in MONITOR_SOURCE_PRIORITIES:
                raise ValueError('Prioridade inválida')
            sources.append(entry)
            code, message = 201, 'Fonte salva permanentemente na Oracle. A coleta respeitará o adaptador e o estado da fonte.'
        else:
            ident = str(body.get('id') or '')
            if not re.fullmatch(r'[A-Za-z0-9_. \u00b7-]{3,120}', ident):
                raise ValueError('Identificador da fonte inválido')
            index = next((i for i, item in enumerate(sources) if isinstance(item, dict) and str(item.get('id') or '') == ident), -1)
            if index < 0:
                return 404, {'message': 'Fonte não encontrada'}
            entry = sources[index]
            if action == 'delete':
                entry['enabled'] = False
                entry['status'] = 'removed'
                entry['removedAt'] = iso_utc(now)
                code, message = 200, 'Fonte removida da lista ativa; histórico e candidatos foram preservados.'
            elif action == 'verify':
                if entry.get('status') != 'active' or entry.get('platform') not in ('okru', 'dailymotion', 'youku'):
                    return 409, {'message': 'A verificação automática deste adaptador ainda não está disponível; a fonte continua salva como pendente.'}
                if running() or TRIGGER_FILE.exists():
                    return 409, {'message': 'O coletor já está em execução ou aguardando na fila.'}
                try:
                    fd = os.open(str(TRIGGER_FILE), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
                    with os.fdopen(fd, 'w') as trigger:
                        trigger.write(iso_utc(now) + '\n')
                except FileExistsError:
                    return 409, {'message': 'Uma verificação já foi solicitada.'}
                except OSError:
                    return 503, {'message': 'Não foi possível iniciar a verificação na Oracle.'}
                code, message = 202, 'Verificação do coletor solicitada. Os resultados aparecerão após a próxima leitura.'
            elif action == 'set_enabled':
                enabled = body.get('enabled')
                if type(enabled) is not bool:
                    raise ValueError('Informe se a fonte ficará ativa')
                if enabled and entry.get('platform') not in ('okru', 'dailymotion', 'youku'):
                    return 409, {'message': 'Este adaptador ainda não coleta esta plataforma. A fonte permanece salva como pendente de verificação.'}
                entry['enabled'] = enabled
                entry['status'] = 'active' if enabled else 'paused'
                code, message = 200, 'Fonte ativada.' if enabled else 'Fonte pausada.'
            elif action == 'set_status':
                status = str(body.get('status') or '')
                if status not in MONITOR_SOURCE_STATUSES:
                    raise ValueError('Estado da fonte inválido')
                if status == 'active' and entry.get('platform') not in ('okru', 'dailymotion'):
                    return 409, {'message': 'Este adaptador ainda não coleta esta plataforma. Mantenha a fonte pendente.'}
                entry['status'] = status
                entry['enabled'] = status == 'active'
                code, message = 200, 'Estado da fonte atualizado.'
            else:
                details = _monitor_source_details(body.get('url'), body.get('platform') or entry.get('platform') or 'auto')
                label = str(body.get('label') or '').strip()
                if not 3 <= len(label) <= 90 or any(ord(char) < 32 for char in label):
                    raise ValueError('Nome da fonte inválido (3 a 90 caracteres)')
                permanent_id = _monitor_source_permanent_id(details, body.get('permanentId'))
                canonical = details['url'].rstrip('/')
                for other_index, item in enumerate(sources):
                    if other_index == index or not isinstance(item, dict) or item.get('status') == 'removed':
                        continue
                    other = _monitor_source_details(str(item.get('url') or ''), item.get('platform') or 'auto')
                    if other['url'].rstrip('/') == canonical or (permanent_id and other['platform'] == details['platform'] and str(other.get('permanentId') or '').lstrip('@') == permanent_id.lstrip('@')):
                        return 409, {'message': 'Essa URL/identificador já pertence a outra fonte', 'duplicate': True}
                entry.update(platform=details['platform'], url=details['url'], label=label,
                             permanentId=permanent_id, sourceType=details['sourceType'],
                             companies=_safe_source_tags(body.get('companies'), MONITOR_SOURCE_COMPANIES, 'companhias'),
                             categories=_safe_source_tags(body.get('categories'), MONITOR_SOURCE_CATEGORIES, 'categorias'),
                             priority=str(body.get('priority') or entry.get('priority') or 'medium'),
                             notes=str(body.get('notes') if body.get('notes') is not None else entry.get('notes') or '')[:800],
                             updatedAt=iso_utc(now))
                if entry['priority'] not in MONITOR_SOURCE_PRIORITIES:
                    raise ValueError('Prioridade inválida')
                status = str(body.get('status') or entry.get('status') or 'pending_verification')
                if details['sourceType'] != 'profile' or details['platform'] not in ('okru', 'dailymotion', 'youku'):
                    status = 'pending_verification'
                if status not in MONITOR_SOURCE_STATUSES or status == 'removed':
                    raise ValueError('Estado da fonte inválido')
                entry['status'] = status
                entry['enabled'] = status == 'active'
                code, message = 200, 'Fonte atualizada na Oracle.'
        doc['schemaVersion'] = 2
        doc['updatedAt'] = iso_utc(now)
        _write_monitor_sources_doc(None, None, doc, 'Oracle persistent source manager')
        output = _monitor_safe_profile(entry)
        return code, {'message': message, 'source': output, 'persistence': 'oracle-local'}
    except ValueError as exc:
        return 400, {'message': str(exc)[:180]}
    except (urllib.error.HTTPError, urllib.error.URLError, OSError, KeyError, TypeError, json.JSONDecodeError):
        return 503, {'message': 'Oracle não conseguiu confirmar a alteração da fonte. Confira a conexão e tente novamente.'}


def register_monitor_source(now, body, ip):
    # Backward-compatible route; this still writes only to Oracle-local storage.
    payload = dict(body) if isinstance(body, dict) else {}
    payload['action'] = 'add'
    return manage_monitor_source(now, payload, ip)


# Read-only public metadata. The target host is hardcoded, and output is bounded.
_ARCHIVE_ID = re.compile(r'^[A-Za-z0-9_.-]{3,120}$')
_ARCHIVE_NAME = re.compile(r'\.(?:mp4|m4v|webm|ogv)$', re.I)
def archive_item_metadata(identifier):
    if not _ARCHIVE_ID.fullmatch(identifier) or '..' in identifier:
        raise ValueError('Identificador Archive inválido')
    url = 'https://archive.org/metadata/' + identifier
    req = urllib.request.Request(url, headers={'User-Agent': 'JOJOLibrary-Metadata/1.0', 'Accept': 'application/json'})
    with urllib.request.urlopen(req, timeout=8) as response:
        raw = response.read(2_000_001)
    if len(raw) > 2_000_000:
        raise ValueError('Metadados acima do limite')
    doc = json.loads(raw.decode('utf-8'))
    if str(doc.get('is_dark', '')).lower() in ('true', '1'):
        raise ValueError('Arquivo não está disponível para leitura pública')
    files = []
    for item in (doc.get('files') or [])[:1200]:
        name = str(item.get('name') or '')
        if not 1 <= len(name) <= 240 or not _ARCHIVE_NAME.search(name):
            continue
        # Accept subfolders, never traversal or ambiguous names.
        if any(part in ('', '.', '..') for part in name.split('/')):
            continue
        files.append({'name': name, 'size': str(item.get('size') or '')[:24],
                      'length': str(item.get('length') or '')[:24],
                      'source': str(item.get('source') or '')[:20]})
        if len(files) >= 140:
            break
    meta = doc.get('metadata') or {}
    return {'identifier': identifier, 'title': str(meta.get('title') or '')[:220],
            'files': files, 'detail': 'https://archive.org/details/' + identifier,
            'thumbnailUrl': 'https://archive.org/services/img/' + identifier}


def archive_search_metadata(query):
    # Metadata search results only; clips are never automatically linked.
    if not isinstance(query, str) or not 3 <= len(query.strip()) <= 100 or any(ord(c) < 32 for c in query):
        raise ValueError('Busca: informe entre 3 e 100 caracteres')
    from urllib.parse import urlencode
    terms = re.findall(r'[A-Za-z0-9À-ÿ]+', query)[:9]
    if not terms:
        raise ValueError('Busca sem termos reconhecidos')
    # Terms quoted to prevent arbitrary Archive query operators.
    q = ' AND '.join('title:"' + t + '"' for t in terms[:2]) + ' AND mediatype:movies'
    url = 'https://archive.org/advancedsearch.php?' + urlencode({'q': q, 'output': 'json', 'rows': 12,
                                 'fl[]': ['identifier', 'title', 'publicdate'], 'sort[]': 'publicdate desc'}, doseq=True)
    req = urllib.request.Request(url, headers={'User-Agent': 'JOJOLibrary-Metadata/1.0', 'Accept': 'application/json'})
    with urllib.request.urlopen(req, timeout=8) as response:
        raw = response.read(500_001)
    if len(raw) > 500_000:
        raise ValueError('Busca Archive acima do limite')
    doc = json.loads(raw.decode('utf-8'))
    result = []
    for it in (doc.get('response', {}).get('docs') or [])[:12]:
        identifier = str(it.get('identifier') or '')
        if _ARCHIVE_ID.fullmatch(identifier) and '..' not in identifier:
            result.append({'identifier': identifier, 'title': str(it.get('title') or identifier)[:160]})
    return {'items': result}


class Handler(BaseHTTPRequestHandler):
    server_version = 'JOJO-Control'
    sys_version = ''

    def setup(self):
        super().setup()
        self.connection.settimeout(8)

    def log_message(self, fmt, *args):
        # No user-submitted material, passwords, headers or query strings in logs.
        pass

    def client_ip(self):
        peer=self.client_address[0]
        if os.environ.get('JOJO_TRUST_LOCAL_PROXY')=='1' and ipaddress.ip_address(peer).is_loopback:
            forwarded=self.headers.get('X-Forwarded-For','').split(',')[-1].strip()
            try:return str(ipaddress.ip_address(forwarded))
            except ValueError:pass
        return peer

    def read_authorized(self, admin=True):
        auth=self.headers.get('Authorization','')
        if not auth.startswith('Bearer '):return False
        token=auth[7:]
        if token.startswith('js1_'):return verify_session(token)
        if not token.startswith('jm1_'):return False
        import jojo_chat
        if admin:return jojo_chat.is_admin(token)
        try:
            db=jojo_chat.connect()
            try:return bool(jojo_chat.session(db,token,int(time.time())))
            finally:db.close()
        except (OSError,ValueError,sqlite3.Error):return False

    def origin_ok(self):
        return self.headers.get('Origin', '').rstrip('/') in ORIGINS

    def respond(self, code, payload):
        data = json.dumps(payload, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store, private')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'no-referrer')
        if self.origin_ok():
            self.send_header('Access-Control-Allow-Origin', self.headers.get('Origin', '').rstrip('/'))
            self.send_header('Vary', 'Origin')
            self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
            self.send_header('Access-Control-Max-Age', '300')
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self):
        route=urlsplit(self.path).path
        if route in {'/api/jojo-monitor/'+x for x in ('archive/item','archive/search','review/metadata','review/state','links/status','candidates','report','ppvs/resolved','ppvs/status','sync/status','status','event-edits','sources')}:
            return self.respond(200 if self.origin_ok() else 403,{})
        # JOJO_PRIVATE_CHAT_V1
        if self.path == "/api/jojo-monitor/live/chat":
            return self.respond(200 if self.origin_ok() else 403, {})
        if self.path not in ('/api/jojo-monitor/request', '/api/jojo-monitor/approve', '/api/jojo-monitor/sync/request', '/api/jojo-monitor/links/request', '/api/jojo-monitor/review/action', '/api/jojo-monitor/event/edit', '/api/jojo-monitor/ppvs/request', '/api/jojo-monitor/links/resolve', '/api/jojo-monitor/review/metadata', '/api/jojo-monitor/ppvs/resolve', '/api/jojo-monitor/auth/session', '/api/jojo-monitor/auth/logout', '/api/jojo-monitor/ppvs/create', '/api/jojo-monitor/events/create', '/api/jojo-monitor/thumbnails/fill', '/api/jojo-monitor/thumbnails/upload', '/api/jojo-monitor/sources/add', '/api/jojo-monitor/sources/manage') or not self.origin_ok():
            return self.respond(403, {'message': 'Origem não autorizada'})
        self.respond(200, {})

    def do_GET(self):
        route=urlsplit(self.path).path
        # Only read-only paths may execute independently. Archive throttle and
        # sync/status mutate state and stay in the serialized legacy lane.
        if route in {'/api/jojo-monitor/'+x for x in ('approved','event-edits','trusted-sources','review/state','review/metadata','candidates','report','ppvs/status','ppvs/resolved','links/status','status','sources')}:
            return self._get_legacy()
        with lane(DIR,'admin'):return self._get_legacy()

    def _get_legacy(self):
        route=urlsplit(self.path).path
        private={'/api/jojo-monitor/'+x for x in ('archive/item','archive/search','review/metadata','review/state','links/status','candidates','report','ppvs/resolved','ppvs/status','sync/status','status')}
        if route in private and not self.read_authorized():return self.respond(403,{'message':'Sessão administrativa necessária'})
        if self.path.startswith('/api/jojo-monitor/archive/item?') or self.path.startswith('/api/jojo-monitor/archive/search?'):
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            # Keep a cooldown per IP to protect the small Oracle API service.
            now = time.monotonic()
            old = getattr(self.server, 'last_archive_lookup', {})
            old = {ip: t for ip, t in old.items() if now - t < 8}
            ip = self.client_ip()
            if now - old.get(ip, -100) < 1.5:
                return self.respond(429, {'message': 'Aguarde um instante para consultar o Archive novamente.'})
            old[ip] = now
            self.server.last_archive_lookup = old
            from urllib.parse import parse_qs
            parts = urlsplit(self.path)
            qs = parse_qs(parts.query)
            try:
                if parts.path == '/api/jojo-monitor/archive/item' and set(qs) == {'identifier'}:
                    return self.respond(200, archive_item_metadata(qs['identifier'][0]))
                if parts.path == '/api/jojo-monitor/archive/search' and set(qs) == {'query'}:
                    return self.respond(200, archive_search_metadata(qs['query'][0]))
                return self.respond(400, {'message': 'Parâmetros inválidos'})
            except (ValueError, TypeError):
                return self.respond(400, {'message': 'Identificador ou consulta Archive inválidos'})
            except (urllib.error.HTTPError, urllib.error.URLError, OSError, KeyError, json.JSONDecodeError):
                return self.respond(503, {'message': 'Internet Archive não respondeu à consulta de metadados'})
        if route == '/api/jojo-monitor/sources':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            code, data = monitor_sources_payload()
            return self.respond(code, data)
        if route == '/api/jojo-monitor/trusted-sources':
            from contextlib import closing
            from jojo_chat import DB as community_db
            from jojo_sources40 import public
            try:
                with closing(sqlite3.connect(community_db.resolve().as_uri()+'?mode=ro',uri=True,timeout=5)) as q:
                    return self.respond(200,public(q))
            except (OSError,sqlite3.Error):
                return self.respond(503,{'message':'Catálogo de fontes temporariamente indisponível'})
        if self.path == '/api/jojo-monitor/event-edits':
            # Public read-only overlay, as with /approved. Master Key is required to edit.
            try:
                return self.respond(200, editor_entries())
            except (OSError, ValueError):
                return self.respond(503, {'message': 'Edições temporariamente indisponíveis'})
        if self.path == '/api/jojo-monitor/review/metadata':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem nao autorizada'})
            return self.respond(200, review_metadata())
        if self.path == '/api/jojo-monitor/review/state':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            return self.respond(200, review_state())
        if self.path == '/api/jojo-monitor/ppvs/resolved':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem nao autorizada'})
            return self.respond(200, ppv_resolutions())
        if self.path == '/api/jojo-monitor/ppvs/status':
            if not self.origin_ok():
                return self.respond(403,{'message':'Origem não autorizada'})
            return self.respond(200,ppv_audit_status(now_ms()))
        if self.path == '/api/jojo-monitor/links/status':
            if not self.origin_ok():
                return self.respond(403,{'message':'Origem não autorizada'})
            return self.respond(200,health_status(now_ms()))
        if self.path == '/api/jojo-monitor/sync/status':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            return self.respond(200, sync_status(now_ms()))
        if self.path == '/api/jojo-monitor/candidates':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                raw = read_json(CANDIDATES_FILE, {'candidates': []})
                if not isinstance(raw, dict) or CANDIDATES_FILE.stat().st_size > 6_000_000:
                    raise ValueError('Arquivo indisponível')
                entries = raw.get('candidates', [])
                if not isinstance(entries, list):
                    raise ValueError('Formato inválido')
                safe = []
                for item in entries:
                    if not isinstance(item, dict):
                        continue
                    # Fonte removida do AutoMatch: descartar candidatos exclusivos,
                    # preservando os que tambem pertencem a outros perfis.
                    group = 'okru-group-57754900103204'
                    origins = item.get('sourceProfiles') or ([item.get('origin')] if item.get('origin') else [])
                    origins = [str(x) for x in origins if x]
                    if (str(item.get('origin') or '') == group or group in origins) and not any(x != group for x in origins) and not item.get('submittedForReview'):
                        continue
                    vid = str(item.get('videoId', ''))
                    platform = platform_of(item)
                    if not valid_source(platform, vid):
                        continue
                    title = str(item.get('title', ''))[:220]
                    image = str(item.get('thumbnailUrl', ''))[:700]
                    if not image.startswith('https://'):
                        image = ''
                    safe.append({'videoId': vid, 'platform': platform,
                                 'sourceKey': platform + ':' + vid, 'url': canonical_url(platform, vid),
                                 'title': title, 'duration': str(item.get('duration', ''))[:25],
                                 'publishedAt': str(item.get('publishedAt', ''))[:40],
                                 'lastSeenAt': str(item.get('lastSeenAt', ''))[:40],
                                 'firstSeenAt': str(item.get('firstSeenAt', ''))[:40],
                                 'thumbnailUrl': image,
                                 'review': str(item.get('review', 'pendente'))[:25],
                                 'sourceProfiles': [str(x)[:70] for x in origins if x != group][:10],
                                 'possibleEventIds': [str(x)[:180] for x in (item.get('possibleEventIds') or [])[:8]]})
                approvals = read_json(APPROVAL_FILE, {'approved': []}).get('approved', [])
                used = {(platform_of(x), str(x.get('videoId', ''))) for x in approvals if isinstance(x, dict)}
                safe = [x for x in safe if (x['platform'], x['videoId']) not in used]
                # Take the freshest observations, not the last 150 by ID/platform.
                safe.sort(key=lambda x: (x.get('lastSeenAt') or x.get('firstSeenAt') or x.get('publishedAt') or '',
                                         x.get('videoId') or ''), reverse=True)
                now = now_ms()
                st = load_state(now)
                used_links = int(st.get('reviewCount', 0) or 0) if st.get('reviewDay') == day_brazil(now) else 0
                return self.respond(200, {'candidates': safe, 'total': len(safe),
                                          'manualReviewRequired': True,
                                          'linksDailyLimit': LINK_DAILY_LIMIT,
                                          'linksUsedToday': used_links,
                                          'linksRemainingToday': max(0, LINK_DAILY_LIMIT - used_links)})
            except (OSError, TypeError, ValueError, json.JSONDecodeError):
                return self.respond(503, {'message': 'Candidatos locais indisponíveis'})
        if self.path == '/api/jojo-monitor/approved':
            # Public machine-readable queue contains only approved IDs, never secrets.
            try:
                rows = read_json(APPROVAL_FILE, {'approved': []}).get('approved', [])
                thumbs = candidate_thumbs()
                approved = []
                for x in rows:
                    if not isinstance(x, dict) or not valid_source(platform_of(x), str(x.get('videoId', ''))):
                        continue
                    row = {'videoId': str(x['videoId']), 'platform': platform_of(x),
                           'eventId': str(x['eventId']), 'approvedAt': str(x.get('approvedAt', ''))}
                    if platform_of(x)=='archive':
                        link=str(x.get('url') or '')
                        if not valid_archive_url(link, str(x['videoId'])):continue
                        row['url']=link
                    img = str(x.get('thumbnailUrl') or '') or thumbs.get((platform_of(x), str(x['videoId'])), '')
                    if img.startswith('https://'):
                        row['thumbnailUrl'] = img[:700]
                    approved.append(row)
                return self.respond(200, {'schemaVersion': 1, 'approved': approved[-5000:]})
            except (OSError, TypeError, ValueError, KeyError):
                return self.respond(503, {'message': 'Fila indisponível'})
        if self.path == '/api/jojo-monitor/report':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                # The public endpoint intentionally exposes ONLY non-sensitive
                # monitor metadata. Never expose session, candidates or link health.
                if MONITOR_REPORT.stat().st_size > 2_000_000:
                    raise ValueError('Relatório acima do limite')
                report = read_json(MONITOR_REPORT, None)
                if not isinstance(report, dict):
                    raise ValueError('Relatório inválido')
                profiles = []
                for item in (report.get('profiles') or [])[:30]:
                    if not isinstance(item, dict):
                        continue
                    profiles.append({key: item.get(key) for key in ('id', 'label', 'url', 'state', 'found')})
                counts = report.get('counts') if isinstance(report.get('counts'), dict) else {}
                safe_counts = {key: counts.get(key, 0) for key in
                               ('profilesConfigured', 'profilesReadable', 'candidatesPendingReview',
                                'linksUnavailable', 'newCandidates')}
                return self.respond(200, {'checkedAt': report.get('checkedAt'),
                                          'profiles': profiles, 'counts': safe_counts,
                                          'origin': 'oracle', 'publishMode': 'dry-run',
                                          'phase': report.get('phase'), 'attempt': monitor_attempt()})
            except (OSError, ValueError, TypeError, json.JSONDecodeError):
                return self.respond(503, {'message': 'Relatório local indisponível'})
        if self.path != '/api/jojo-monitor/status':
            return self.respond(404, {'message': 'Rota não encontrada'})
        if not self.origin_ok():
            return self.respond(403, {'message': 'Origem não autorizada'})
        now = now_ms()
        self.respond(200, status_payload(load_state(now), now))

    def do_POST(self):
        with lane(DIR,'community' if self.path=='/api/jojo-monitor/live/chat' else 'admin'):
            return self._post_legacy()

    def _post_legacy(self):
        # JOJO_PRIVATE_CHAT_V1
        if self.path == "/api/jojo-monitor/live/chat":
            import jojo_chat
            return jojo_chat.handle(self)
        if self.path == '/api/jojo-monitor/thumbnails/upload':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 2_800_000 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, UnicodeError):
                return self.respond(400, {'message': 'Imagem inválida'})
            code, result = upload_thumbnail(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path == '/api/jojo-monitor/sources/add':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 2200 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            code, result = register_monitor_source(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path == '/api/jojo-monitor/sources/manage':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 2200 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido de fonte inválido'})
            code, result = manage_monitor_source(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path in ('/api/jojo-monitor/auth/session', '/api/jojo-monitor/auth/logout'):
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 512 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                data = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(data, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            now = int(time.time())
            if self.path.endswith('/logout'):
                token = data.get('token', '')
                if isinstance(token, str) and re.fullmatch(r'js1_[A-Za-z0-9_-]{40,90}', token):
                    records = _session_records(now)
                    records.pop(_session_digest(token), None)
                    write_json(ADMIN_SESSIONS_FILE, {'schemaVersion': 1, 'sessions': records})
                return self.respond(200, {'message': 'Sessão encerrada'})
            secret = data.get('key', '')
            if not isinstance(secret, str) or not 1 <= len(secret) <= 128 or secret.startswith('js1_'):
                return self.respond(400, {'message': 'Master Key inválida'})
            state = load_state(now)
            failures = state.get('failed', [])
            ip = self.client_ip()
            if len(failures) >= MAX_GLOBAL_FAILURES or sum(x.get('ip') == ip for x in failures) >= MAX_IP_FAILURES:
                return self.respond(429, {'message': 'Muitas tentativas. Aguarde alguns minutos'})
            if not verify_master(secret):
                failures.append({'at': now, 'ip': ip})
                state['failed'] = failures
                write_json(STATE_FILE, state)
                return self.respond(401, {'message': 'Master Key incorreta'})
            state['failed'] = []
            write_json(STATE_FILE, state)
            token = 'js1_' + secrets.token_urlsafe(36)
            expiry = now + ADMIN_SESSION_TTL
            sessions = _session_records(now)
            sessions[_session_digest(token)] = {'createdAt': now, 'expiresAt': expiry,
                'passwordVersion': _password_version()}
            # Avoid unlimited accumulation on active accounts.
            if len(sessions) > 48:
                sessions = dict(sorted(sessions.items(), key=lambda x: x[1]['createdAt'])[-48:])
            write_json(ADMIN_SESSIONS_FILE, {'schemaVersion': 1, 'sessions': sessions})
            return self.respond(200, {'sessionToken': token, 'expiresAt': expiry * 1000,
                                      'message': 'Master Key autenticada nesta sessão'})
        if self.path in ('/api/jojo-monitor/links/resolve', '/api/jojo-monitor/review/metadata', '/api/jojo-monitor/ppvs/resolve'):
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem nao autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 2200 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido invalido'})
            if self.path.endswith('/links/resolve'):
                code, result = change_health_resolution(now_ms(), body, self.client_ip())
            elif self.path.endswith('/ppvs/resolve'):
                code, result = change_ppv_resolution(now_ms(), body, self.client_ip())
            else:
                code, result = change_review_metadata(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path == '/api/jojo-monitor/events/create':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 12000 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            code, result = create_review_event(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path == '/api/jojo-monitor/ppvs/create':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 10000 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            code, result = create_missing_ppv(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path == '/api/jojo-monitor/thumbnails/fill':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 60000 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            code, result = fill_thumbnails(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path == '/api/jojo-monitor/event/edit':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 35000 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            status, result = edit_event(now_ms(), body, self.client_ip())
            return self.respond(status, result)
        if self.path == '/api/jojo-monitor/review/action':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 48_000 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, UnicodeError, TypeError, AttributeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            ip = self.client_ip()
            status, payload = change_review_state(now_ms(), body, ip)
            return self.respond(status, payload)
        if self.path == '/api/jojo-monitor/ppvs/request':
            if not self.origin_ok():
                return self.respond(403,{'message':'Origem não autorizada'})
            try:
                size=int(self.headers.get('Content-Length','-1'))
                if not 1<=size<=512 or self.headers.get('Content-Type','').split(';')[0].strip().lower()!='application/json':
                    raise ValueError()
                data=json.loads(self.rfile.read(size).decode('utf-8'))
                key=data.get('key')
                if not isinstance(key,str) or not 1<=len(key)<=128:raise ValueError()
            except (ValueError,TypeError,AttributeError,UnicodeError):
                return self.respond(400,{'message':'Pedido inválido'})
            now=now_ms()
            state=load_state(now)
            attempts=state.get('failed',[])
            if (len(attempts)>=MAX_GLOBAL_FAILURES or sum(x.get('ip')==self.client_ip() for x in attempts)>=MAX_IP_FAILURES) and not verified_admin_session(key):
                return self.respond(429,{'message':'Muitas tentativas; aguarde 15 minutos.'})
            if not verify(key):
                attempts.append({'at':now,'ip':self.client_ip()})
                state['failed']=attempts
                write_json(STATE_FILE,state)
                return self.respond(401,{'message':'Master Key incorreta'})
            state['failed']=[]
            write_json(STATE_FILE,state)
            code,payload=ppv_audit_dispatch(now)
            return self.respond(code,payload)
        if self.path == '/api/jojo-monitor/links/request':
            if not self.origin_ok():
                return self.respond(403,{'message':'Origem não autorizada'})
            try:
                length=int(self.headers.get('Content-Length','-1'))
                if not 1<=length<=512 or self.headers.get('Content-Type','').split(';')[0].strip().lower()!='application/json':
                    raise ValueError()
                obj=json.loads(self.rfile.read(length).decode('utf-8'))
                key=obj.get('key','')
                if not isinstance(key,str) or not 1<=len(key)<=128:
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400,{'message':'Pedido inválido'})
            code,payload=health_request(now_ms(),key,self.client_ip())
            return self.respond(code,payload)
        if self.path == '/api/jojo-monitor/sync/request':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 512 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                key = body.get('key', '')
                if not isinstance(key, str) or not 1 <= len(key) <= 128:
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            now = now_ms()
            state = load_state(now)
            # Existing global failed-attempt protection, shared with other Master Key requests.
            fails = state.get('failed', [])
            if len(fails) >= MAX_GLOBAL_FAILURES and not verified_admin_session(key):
                return self.respond(429, {'message': 'Muitas tentativas. Aguarde 15 minutos.'})
            if not verify(key):
                if key.startswith(('jm1_','js1_')):
                    return self.respond(401, {'message': 'Sessão administrativa expirada. Autentique-se novamente.'})
                fails.append({'at': now, 'ip': self.client_ip()})
                state['failed'] = fails
                write_json(STATE_FILE, state)
                return self.respond(401, {'message': 'Master Key incorreta'})
            state['failed'] = []
            write_json(STATE_FILE, state)
            code, payload = sync_dispatch(now)
            return self.respond(code, payload)
        if self.path == '/api/jojo-monitor/approve':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
            except ValueError:
                length = -1
            if not (1 <= length <= 1500) or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                return self.respond(400, {'message': 'Pedido inválido'})
            try:
                obj = json.loads(self.rfile.read(length).decode('utf-8'))
                key = obj.get('key', '')
                video_id = str(obj.get('videoId', ''))
                platform = str(obj.get('platform') or 'okru').lower()
                event_id = str(obj.get('eventId', ''))
                consent = obj.get('rightsConfirmed') is True
                manual_url = str(obj.get('manualUrl', '') or '')
                manual_thumb = str(obj.get('thumbnailUrl', '') or '')
                if not isinstance(key, str) or not 1 <= len(key) <= 128:
                    raise ValueError('Chave inválida')
                if not valid_source(platform, video_id):
                    raise ValueError('Vídeo inválido')
                if platform == 'archive' and not valid_archive_url(manual_url, video_id):
                    raise ValueError('URL do Internet Archive inválida ou não corresponde ao identificador')
                if not re.fullmatch(r'[A-Za-z0-9:_-]{8,180}', event_id) or not consent:
                    raise ValueError('Confirmação necessária')
            except (ValueError, TypeError, KeyError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Dados ou confirmação inválidos'})
            now = now_ms()
            state = load_state(now)
            ip = self.client_ip()
            fails = state.get('failed', [])
            if (sum(f.get('ip') == ip for f in fails) >= MAX_IP_FAILURES or len(fails) >= MAX_GLOBAL_FAILURES) and not verified_admin_session(key):
                return self.respond(429, {'message': 'Muitas tentativas. Tente novamente em 15 minutos.'})
            if not verify(key):
                fails.append({'at': now, 'ip': ip})
                state['failed'] = fails
                write_json(STATE_FILE, state)
                return self.respond(401, {'message': 'Master Key incorreta'})
            if state.get('reviewDay') != day_brazil(now):
                state['reviewDay'], state['reviewCount'] = day_brazil(now), 0
            try:
                existing_approvals=read_json(APPROVAL_FILE, {'approved': []}).get('approved', [])
                todays=sum(1 for a in existing_approvals if isinstance(a,dict) and approval_day(a.get('approvedAt'))==day_brazil(now))
                state['reviewCount']=max(todays,int(state.get('reviewCount',0)))
            except (OSError, ValueError, TypeError, AttributeError):
                return self.respond(503, {'message':'Não foi possível conferir a cota de aprovações'})
            if int(state.get('reviewCount', 0)) >= LINK_DAILY_LIMIT:
                return self.respond(429, {'message': 'Limite de 60 vinculações de vídeos por dia'})
            try:
                candidates = read_json(CANDIDATES_FILE, {'candidates': []}).get('candidates', [])
                from jojo_garimpo1922 import possible_part
                if any(platform_of(c) == platform and str(c.get('videoId', '')) == video_id and possible_part(c) for c in candidates if isinstance(c, dict)):
                    return self.respond(409, {'message': 'Possível parte de evento: use o editor de fontes numeradas.'})
                if not any(platform_of(c) == platform and str(c.get('videoId', '')) == video_id
                           for c in candidates if isinstance(c, dict)):
                    # Archive candidates come from GitHub's metadata-only feed, not Oracle's OK.ru scan.
                    if platform != 'archive' and manual_url != canonical_url(platform, video_id):
                        return self.respond(404, {'message': 'Candidato não encontrado. Informe o link manual canônico do provedor.'})
                old = read_json(APPROVAL_FILE, {'approved': []})
                approved = old.get('approved', [])
                if not isinstance(approved, list):
                    raise ValueError('Fila inválida')
                duplicate = next((x for x in approved if isinstance(x, dict)
                                  and platform_of(x) == platform and str(x.get('videoId')) == video_id), None)
                if duplicate:
                    if str(duplicate.get('eventId') or '') == event_id:
                        return self.respond(200, {'message': 'Esta fonte já está vinculada a este evento; nenhuma duplicação foi criada.',
                                                  'alreadyApproved': True, 'eventId': event_id})
                    return self.respond(409, {'message': 'Esta fonte já tem aprovação registrada em outro evento',
                                              'alreadyApproved': True, 'eventId': duplicate.get('eventId')})
                # The editor keeps tombstones separately from the approval ledger.
                # Count only approvals still active on this exact event. Never erase
                # the ledger: daily quota, duplicate checks and history depend on it.
                edit = editor_entries()['events'].get(event_id, {})
                removed = edit.get('removed', [])
                if not isinstance(removed, list) or any(not isinstance(k, str) for k in removed):
                    raise ValueError('Remoções inválidas')
                removed = set(removed)
                active_keys = {platform_of(x) + '|' + str(x.get('videoId', ''))
                               for x in approved if isinstance(x, dict)
                               and x.get('eventId') == event_id
                               and valid_source(platform_of(x), str(x.get('videoId', '')))} - removed
                if platform + '|' + video_id in removed:
                    return self.respond(409, {'message': 'Fonte removida deste evento. Use o editor para restaurar.'})
                if len(active_keys) >= 5:
                    return self.respond(409, {'message': 'Limite de 5 fontes aprovadas ativas por evento'})
                record = {'eventId': event_id, 'videoId': video_id, 'platform': platform,
                          'approvedAt': iso_utc(now)}
                if platform == 'archive':
                    record['url']=manual_url
                    record['thumbnailUrl']='https://archive.org/services/img/'+manual_url.split('/')[4]
                thumb = allowed_thumbnail(candidate_thumbs().get((platform, video_id))) or allowed_thumbnail(manual_thumb) or record.get('thumbnailUrl')
                if thumb:
                    record['thumbnailUrl'] = thumb
                approved.append(record)
                write_json(APPROVAL_FILE, {'schemaVersion': 1, 'approved': approved[-5000:]})
                from jojo_notes_sync21 import source_committed
                source_committed(event_id,now)
                state['reviewCount'] = int(state.get('reviewCount', 0)) + 1
                state['failed'] = []
                try:
                    write_json(STATE_FILE, state)
                except OSError:
                    # Approval is already durable; the next request recomputes the daily count.
                    pass
                return self.respond(202, {'message': 'Aprovação recebida. GitHub Actions publicará após validação.',
                                          'approvedAt': iso_utc(now)})
            except (OSError, TypeError, ValueError):
                return self.respond(503, {'message': 'Não foi possível registrar a aprovação'})
        if self.path != '/api/jojo-monitor/request':
            return self.respond(404, {'message': 'Rota não encontrada'})
        if not self.origin_ok():
            return self.respond(403, {'message': 'Origem não autorizada'})
        try:
            length = int(self.headers.get('Content-Length', '-1'))
        except ValueError:
            length = -1
        if not (1 <= length <= 512) or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
            return self.respond(400, {'message': 'Pedido inválido'})
        try:
            obj = json.loads(self.rfile.read(length).decode('utf-8'))
            secret = obj.get('key', '')
            if not isinstance(secret, str) or not (1 <= len(secret) <= 128):
                raise ValueError()
        except (ValueError, UnicodeError, AttributeError, TypeError):
            return self.respond(400, {'message': 'Pedido inválido'})
        now = now_ms()
        state = load_state(now)
        # Remote address is always 127.0.0.1 behind Caddy. Caddy sanitizes XFF;
        # keep a global failure ceiling as defense against forged or varied IPs.
        ip = self.client_ip()
        fails = state.get('failed', [])
        ip_fails = sum(f.get('ip') == ip for f in fails)
        if (ip_fails >= MAX_IP_FAILURES or len(fails) >= MAX_GLOBAL_FAILURES) and not verified_admin_session(secret):
            return self.respond(429, {'message': 'Muitas tentativas. Tente novamente em 15 minutos.'})
        if not verify(secret):
            fails.append({'at': now, 'ip': ip})
            state['failed'] = fails
            write_json(STATE_FILE, state)
            return self.respond(401, {'message': 'Chave incorreta'})
        current = status_payload(state, now)
        if current['running'] or current['queued']:
            return self.respond(409, {'message': 'Já existe uma verificação em andamento ou na fila'})
        if current['remainingToday'] == 0:
            return self.respond(429, {'message': 'Limite de 3 atualizações manuais atingido hoje'})
        if current['cooldownSeconds']:
            return self.respond(429, {'message': 'Aguarde o intervalo entre solicitações',
                                      'retryAfterSeconds': current['cooldownSeconds']})
        try:
            fd = os.open(str(TRIGGER_FILE), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            with os.fdopen(fd, 'w') as out:
                out.write(iso_utc(now) + '\n')
        except FileExistsError:
            return self.respond(409, {'message': 'Verificação já solicitada'})
        except OSError:
            return self.respond(503, {'message': 'Não foi possível agendar o monitor'})
        state['day'] = day_brazil(now)
        state['count'] = int(state.get('count', 0) or 0) + 1
        state['lastAt'] = now
        state['failed'] = []
        write_json(STATE_FILE, state)
        self.respond(202, {'message': 'Solicitação aceita. Monitor será iniciado pela Oracle.',
                           'usedToday': state['count'], 'dailyLimit': DAILY_LIMIT})


def main():
    if not PASSWORD_FILE.is_file():
        raise SystemExit('Configure a chave privada com set_password.py antes de iniciar a API.')
    if not ORIGINS or any(not origin.startswith('https://') for origin in ORIGINS):
        raise SystemExit('JOJO_ALLOWED_ORIGIN deve usar HTTPS.')
    server=BoundedHTTPServer if os.environ.get("JOJO_API_CONCURRENT","0")=="1" else HTTPServer
    server((HOST, PORT), Handler).serve_forever(poll_interval=0.5)


if __name__ == '__main__':
    main())


def review_state():
    raw = read_json(REVIEW_FILE, {})
    if not isinstance(raw, dict):
        raw = {}
    trash = raw.get('trash') if isinstance(raw.get('trash'), dict) else {}
    purged = raw.get('purged') if isinstance(raw.get('purged'), list) else []
    safe_trash = {}
    for key, value in trash.items():
        if REVIEW_KEY_PATTERN.fullmatch(key) and isinstance(value, dict):
            safe_trash[key] = {
                't': str(value.get('t', ''))[:160],
                'd': str(value.get('d', ''))[:25],
                'ts': int(value.get('ts', 0) or 0),
                'th': str(value.get('th', ''))[:700] if str(value.get('th', '')).startswith('https://') else ''
            }
    safe_purged = list(dict.fromkeys(k for k in purged if isinstance(k, str) and REVIEW_KEY_PATTERN.fullmatch(k)))
    return {'schemaVersion': 1, 'trash': safe_trash, 'purged': safe_purged, 'shared': True}


def change_review_state(now, body, ip):
    key = body.get('key', '')
    if not isinstance(key, str) or not 1 <= len(key) <= 128:
        return 400, {'message': 'Master Key inválida'}
    st = load_state(now)
    failures = st.get('failed', [])
    if (len(failures) >= MAX_GLOBAL_FAILURES or sum(x.get('ip') == ip for x in failures) >= MAX_IP_FAILURES) and not verified_admin_session(key):
        return 429, {'message': 'Muitas tentativas; aguarde alguns minutos'}
    if not verify(key):
        failures.append({'at': now, 'ip': ip})
        st['failed'] = failures
        write_json(STATE_FILE, st)
        return 401, {'message': 'Master Key incorreta'}
    st['failed'] = []
    write_json(STATE_FILE, st)
    action = str(body.get('action', ''))
    if action not in ('trash', 'restore', 'purge', 'restore_all', 'empty_trash', 'restore_purged', 'import'):
        return 400, {'message': 'Ação inválida'}
    items = body.get('items', [])
    if not isinstance(items, list) or len(items) > 250:
        return 400, {'message': 'Lote inválido (máximo 250)'}
    current = review_state()
    trash, purged = current['trash'], set(current['purged'])
    if action in ('trash', 'restore', 'purge', 'import'):
        for item in items:
            if not isinstance(item, dict):
                continue
            k = str(item.get('key', ''))
            if not REVIEW_KEY_PATTERN.fullmatch(k):
                continue
            if action in ('trash', 'import'):
                if k not in purged:
                    trash[k] = {
                        't': str(item.get('t', ''))[:160],
                        'd': str(item.get('d', ''))[:25],
                        'th': str(item.get('th', ''))[:700] if str(item.get('th', '')).startswith('https://') else '',
                        'ts': int(now * 1000),
                    }
            elif action == 'restore':
                trash.pop(k, None)
                purged.discard(k)
            else:
                trash.pop(k, None)
                purged.add(k)
    elif action == 'restore_all':
        trash.clear()
    elif action == 'empty_trash':
        purged.update(trash.keys())
        trash.clear()
    elif action == 'restore_purged':
        purged.clear()
    current = {'schemaVersion': 1, 'trash': trash, 'purged': sorted(purged)}
    try:
        write_json(REVIEW_FILE, current)
        current['shared'] = True
        return 200, current
    except OSError:
        return 503, {'message': 'Não foi possível salvar revisão na Oracle'}


def now_ms():
    return int(time.time())


def iso_utc(epoch):
    return dt.datetime.fromtimestamp(epoch, dt.timezone.utc).isoformat().replace('+00:00', 'Z')


def approval_day(value):
    try:return day_brazil(dt.datetime.strptime(str(value),'%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=dt.timezone.utc).timestamp())
    except ValueError:return ''

def day_brazil(epoch):
    return dt.datetime.fromtimestamp(epoch, BR_TZ).date().isoformat()


def read_json(path, fallback):
    try:
        with path.open('r', encoding='utf-8') as f:
            return json.load(f)
    except FileNotFoundError:
        return fallback


def write_json(path, data):
    # Atomic private update: 0600 and same filesystem.
    fd, tmp = tempfile.mkstemp(prefix=path.name+'.', suffix='.tmp', dir=str(path.parent))
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False)
            f.write('\n'); f.flush(); os.fsync(f.fileno())
        os.replace(tmp, str(path))
    finally:
        if os.path.exists(tmp):os.unlink(tmp)


def load_state(now):
    raw = read_json(STATE_FILE, {})
    day = day_brazil(now)
    if raw.get('day') != day:
        raw['day'], raw['count'] = day, 0
    raw['failed'] = [f for f in raw.get('failed', [])
                     if isinstance(f, dict) and now - int(f.get('at', 0)) < LOCK_SECONDS]
    return raw


def running():
    try:
        value = subprocess.check_output(
            ['/bin/systemctl', 'show', '-p', 'ActiveState', '--value', 'jojo-okru-docker.service'],
            stderr=subprocess.DEVNULL, timeout=2).decode().strip()
        return value in ('active', 'activating', 'reloading')
    except (OSError, subprocess.SubprocessError):
        # Fail closed if systemd cannot be queried.
        return True


def _password_version():
    try:
        return hashlib.sha256(PASSWORD_FILE.read_bytes()).hexdigest()
    except OSError:
        return ''


def _session_digest(token):
    return hashlib.sha256(token.encode('ascii')).hexdigest()


def _session_records(now):
    try:
        raw = read_json(ADMIN_SESSIONS_FILE, {'sessions': {}})
        items = raw.get('sessions', {}) if isinstance(raw, dict) else {}
        if not isinstance(items, dict):
            return {}
        version = _password_version()
        return {key: value for key, value in items.items()
                if isinstance(value, dict) and int(value.get('expiresAt', 0)) > now
                and int(value.get('createdAt', 0)) + ADMIN_SESSION_ABSOLUTE_MAX > now
                and value.get('passwordVersion') == version}
    except (OSError, ValueError, TypeError):
        return {}


def verify_session(token):
    if not isinstance(token, str) or not re.fullmatch(r'js1_[A-Za-z0-9_-]{40,90}', token):
        return False
    item = _session_records(int(time.time())).get(_session_digest(token))
    return bool(item)


def monitor_attempt():
    try:
        data=read_json(MONITOR_REPORT.with_name('monitor_attempt.json'), {})
        if not isinstance(data, dict): return {}
        return {k:str(data.get(k,''))[:80] for k in ('state','at','errorType')}
    except (OSError,ValueError,TypeError): return {}


def verified_admin_session(secret):
    return isinstance(secret,str) and secret.startswith(('jm1_','js1_')) and verify(secret)

def verify(secret):
    if not isinstance(secret, str):
        return False
    if secret.startswith('jm1_'):
        import jojo_chat
        return jojo_chat.is_admin(secret)
    if secret.startswith('js1_'):
        return verify_session(secret)
    return verify_master(secret)


def verify_master(secret):
    try:
        creds = read_json(PASSWORD_FILE, {})
        salt = bytes.fromhex(creds['salt'])
        target = bytes.fromhex(creds['hash'])
        n = int(creds['iterations'])
        if not (150000 <= n <= 2000000):
            return False
        candidate = hashlib.pbkdf2_hmac('sha256', secret.encode('utf-8'), salt, n)
        return hmac.compare_digest(target, candidate)
    except (KeyError, ValueError, TypeError, UnicodeError, OSError):
        return False


def status_payload(state, now):
    last = int(state.get('lastAt', 0) or 0)
    remain = max(0, COOLDOWN - (now - last)) if last else 0
    active = running()
    queued = TRIGGER_FILE.exists()
    used = int(state.get('count', 0) or 0)
    return {'autoEveryHours': 2, 'dailyLimit': DAILY_LIMIT,
            'usedToday': used, 'remainingToday': max(0, DAILY_LIMIT - used),
            'cooldownSeconds': remain, 'running': active, 'queued': queued,
            'lastManualAt': iso_utc(last) if last else None,
            'canRequest': used < DAILY_LIMIT and not remain and not active and not queued}



def github_token():
    # Token is never included in API responses or server logs.
    try:
        return GITHUB_TOKEN_FILE.read_text(encoding='utf-8').strip()
    except OSError:
        return ''


def github_request(path, token, method='GET', body=None):
    url = 'https://api.github.com/repos/' + GITHUB_REPO + path
    headers = {'Accept': 'application/vnd.github+json', 'User-Agent': 'JOJO-Library-Sync/1',
               'X-GitHub-Api-Version': '2022-11-28', 'Authorization': 'Bearer ' + token}
    if body is not None:
        headers['Content-Type'] = 'application/json'
    request = urllib.request.Request(url, data=body, headers=headers, method=method)
    with urllib.request.urlopen(request, timeout=8) as response:
        data = response.read(300000)
        return response.status, json.loads(data.decode('utf-8')) if data else {}


def workflow_runs(token):
    _, data = github_request('/actions/workflows/' + GITHUB_WORKFLOW + '/runs?event=workflow_dispatch&per_page=12', token)
    return data.get('workflow_runs', []) if isinstance(data, dict) else []


def read_sync_state():
    raw = read_json(SYNC_FILE, {})
    return raw if isinstance(raw, dict) else {}


def sync_status(now, refresh=True):
    if not refresh or not SYNC_LOCK.acquire(False):
        return _sync_status(now, False)
    try:
        return _sync_status(now, True)
    finally:
        SYNC_LOCK.release()


def _sync_status(now, refresh):
    state = read_sync_state()
    phase = state.get('status', 'idle')
    token = github_token()
    if refresh and token and phase in ('queued', 'in_progress', 'dispatch_pending', 'confirmation_pending'):
        try:
            found = None
            for run in workflow_runs(token):
                if not isinstance(run, dict):
                    continue
                rid = int(run.get('id') or 0)
                if state.get('runId') and rid == int(state['runId']):
                    found = run
                    break
                # GitHub dispatch returns HTTP 204 without a run ID. The workflow
                # uses a unique run-name marker, so other simultaneous runs cannot
                # be mistaken for this administrator's request.
                if not state.get('runId') and state.get('requestId') and str(run.get('display_title') or '') == 'JOJO Sync ' + state['requestId']:
                    found = run
                    break
            if found:
                state['runId'] = int(found['id'])
                phase = str(found.get('status') or 'queued')
                if phase == 'completed':
                    phase = 'success' if found.get('conclusion') == 'success' else 'failure'
                    state['conclusion'] = str(found.get('conclusion') or 'unknown')[:40]
                    state['completedAt'] = iso_utc(now)
                else:
                    phase = 'in_progress' if phase == 'in_progress' else 'queued'
                state['status'] = phase
                state.pop('githubError',None)
                write_json(SYNC_FILE, state)
        except urllib.error.HTTPError as exc:
            state['githubError']=github_error(exc.code)
            write_json(SYNC_FILE,state)
        except (OSError, ValueError, TypeError, urllib.error.URLError, KeyError):
            state['githubError']='Falha na consulta ao status do GitHub.'
            write_json(SYNC_FILE,state)
    latest = int(state.get('requestedEpoch') or 0)
    if refresh and latest and now - latest > 1800 and state.get('status') in ('queued', 'in_progress'):
        # Do not report success or block manual dispatch forever if GitHub data is unavailable.
        state['status'] = 'unknown'
        write_json(SYNC_FILE, state)
    cooldown = max(0, SYNC_COOLDOWN - (now - latest)) if latest else 0
    return {'configured': bool(token), 'status': state.get('status', 'idle'),
            'cooldownSeconds': cooldown, 'runId': state.get('runId'),
            'requestedAt': state.get('requestedAt'), 'completedAt': state.get('completedAt'),
            'conclusion': state.get('conclusion'), 'autoEveryMinutes': 60,
            'canRequest': bool(token) and not cooldown and state.get('status') not in ('queued', 'in_progress', 'dispatch_pending', 'confirmation_pending'),
            'requestId':state.get('requestId'),
            'message': 'Token GitHub não configurado na Oracle' if not token else state.get('githubError','')}


def ppv_audit_status(now):
    """Daily official programme runs independently. Only manual requests use Master Key."""
    state=read_json(PPV_AUDIT_REQUEST_FILE,{})
    if not isinstance(state,dict):state={}
    last=int(state.get('requestedEpoch') or 0)
    cooldown=max(0,PPV_AUDIT_COOLDOWN-(now-last)) if last else 0
    return {'configured':bool(github_token()),'requestedAt':state.get('requestedAt'),
            'cooldownSeconds':cooldown,'canRequest':bool(github_token()) and not cooldown,
            'autoEveryHours':24,'lastResult':'solicitado' if last else 'ainda não solicitado'}


def ppv_audit_dispatch(now):
    token=github_token()
    if not token:return 503,{'message':'Token GitHub indisponível na Oracle.'}
    st=ppv_audit_status(now)
    if st['cooldownSeconds']:
        return 429,{'message':'Aguarde 10 minutos entre auditorias manuais.'}
    try:
        github_request('/actions/workflows/'+PPV_AUDIT_WORKFLOW+'/dispatches',token,
                       method='POST',body=json.dumps({'ref':'main'}).encode('utf-8'))
    except urllib.error.HTTPError as exc:
        if exc.code in (401,403):return 503,{'message':'Token sem permissão Actions: Read and write.'}
        if exc.code==404:return 503,{'message':'Workflow de auditoria não encontrado no branch main.'}
        return 503,{'message':'GitHub recusou auditoria (HTTP '+str(exc.code)+').' }
    except (OSError,ValueError,urllib.error.URLError):
        return 503,{'message':'Não foi possível solicitar a auditoria ao GitHub.'}
    st={'requestedEpoch':now,'requestedAt':iso_utc(now)}
    write_json(PPV_AUDIT_REQUEST_FILE,st)
    return 202,{'message':'Auditoria solicitada no GitHub. Os resultados serão publicados após conclusão; nenhum vídeo foi aprovado.','requestedAt':st['requestedAt']}


def github_error(code):
    reasons={401:'Autenticação recusada',403:'Permissão ou acesso recusado',404:'Workflow ou repositório indisponível',
             422:'O GitHub rejeitou o branch ou os parâmetros',429:'Limite de solicitações atingido'}
    return 'GitHub HTTP {} · {}'.format(code,reasons.get(code,'Resposta inesperada'))


def sync_dispatch(now):
    if not SYNC_LOCK.acquire(False):
        return 409,{'message':'Existe uma sincronização em andamento.'}
    try:
        return _sync_dispatch(now)
    finally:
        SYNC_LOCK.release()


def _sync_dispatch(now):
    token=github_token()
    if not token:
        return 503,{'message':'Configure o token GitHub na Oracle antes de sincronizar.'}
    state=read_sync_state()
    active=('queued','in_progress','dispatch_pending','confirmation_pending')
    if state.get('status') in active:
        _sync_status(now,True)
        state=read_sync_state()
        if state.get('status') in active:
            return 409,{'message':'Sincronização em andamento ou aguardando confirmação pelo GitHub.',
                        'requestId':state.get('requestId')}
    last=int(state.get('requestedEpoch') or 0)
    if last and now-last<SYNC_COOLDOWN:
        return 429,{'message':'Aguarde 2 minutos entre sincronizações.',
                    'retryAfterSeconds':SYNC_COOLDOWN-(now-last)}
    request_id=secrets.token_hex(10)
    state=dict(status='dispatch_pending',requestedEpoch=now,requestedAt=iso_utc(now),requestId=request_id,
               runId=None,completedAt=None,conclusion=None)
    write_json(SYNC_FILE,state)
    try:
        code,payload=github_request('/actions/workflows/'+GITHUB_WORKFLOW+'/dispatches',token,
                                    method='POST',body=json.dumps({'ref':'main','inputs':{'request_id':request_id}}).encode('utf-8'))
    except urllib.error.HTTPError as exc:
        state['status']='dispatch_rejected' if exc.code<500 else 'confirmation_pending'
        state['githubError']=github_error(exc.code)
        write_json(SYNC_FILE,state)
        return 503,{'message':state['githubError'],'githubStatus':exc.code,'requestId':request_id}
    except (OSError, ValueError, TypeError, urllib.error.URLError):
        code=0
        payload={}
    if code not in (200,202,204):
        state['status']='confirmation_pending'
        state['githubError']='Aceite não confirmado. A Oracle consultará o GitHub pelo ID antes de permitir outro disparo.'
        write_json(SYNC_FILE,state)
        return 503,{'message':state['githubError'],'requestId':request_id}
    run_id=payload.get('workflow_run_id') if isinstance(payload,dict) else None
    state.update(status='queued',runId=run_id if type(run_id) is int and run_id>0 else None)
    write_json(SYNC_FILE,state)
    return 202,{'message':'GitHub aceitou o disparo. A execução está na fila.',
                'requestedAt':state['requestedAt'],'requestId':request_id}


def health_running():
    try:
        value = subprocess.check_output(
            ['/bin/systemctl','show','-p','ActiveState','--value','jojo-link-health.service'],
            stderr=subprocess.DEVNULL, timeout=2).decode().strip()
        return value in ('active','activating','reloading')
    except (OSError,subprocess.SubprocessError):
        return False




def _authenticated_edit(now, body, ip):
    """Verifica Master Key e usa a mesma protecao contra tentativas dos demais edits."""
    key = body.get('key')
    if not isinstance(key, str) or not 1 <= len(key) <= 128:
        return 400, {'message': 'Master Key invalida'}
    st = load_state(now)
    fails = st.get('failed', [])
    if (len(fails) >= MAX_GLOBAL_FAILURES or sum(x.get('ip') == ip for x in fails) >= MAX_IP_FAILURES) and not verified_admin_session(key):
        return 429, {'message': 'Muitas tentativas; aguarde alguns minutos'}
    if not verify(key):
        fails.append({'at': now, 'ip': ip})
        st['failed'] = fails
        write_json(STATE_FILE, st)
        return 401, {'message': 'Master Key incorreta'}
    st['failed'] = []
    write_json(STATE_FILE, st)
    return None


def health_resolutions():
    data = read_json(HEALTH_RESOLUTIONS_FILE, {'schemaVersion': 1, 'resolved': {}})
    records = data.get('resolved', {}) if isinstance(data, dict) else {}
    if not isinstance(records, dict):
        records = {}
    valid = {k: v for k, v in records.items()
             if isinstance(k, str) and REVIEW_KEY_PATTERN.fullmatch(k)
             and isinstance(v, dict)}
    return {'schemaVersion': 1, 'resolved': valid}


def change_health_resolution(now, body, ip):
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    source = body.get('sourceKey', '')
    action = body.get('action', '')
    if not isinstance(source, str) or not REVIEW_KEY_PATTERN.fullmatch(source):
        return 400, {'message': 'Identificador da fonte invalido'}
    if action not in ('resolve', 'reopen'):
        return 400, {'message': 'Acao invalida'}
    data = health_resolutions()
    if action == 'resolve':
        if source not in data['resolved'] and len(data['resolved']) >= 2000:
            return 409, {'message': 'Limite de marcacoes administrativas atingido'}
        data['resolved'][source] = {'resolvedAt': iso_utc(now),
                                   'note': 'Resolvido manualmente (reproducao nao verificada pelo monitor)'}
    else:
        data['resolved'].pop(source, None)
    try:
        write_json(HEALTH_RESOLUTIONS_FILE, data)
        return 200, {'message': 'Marcado como arrumado (manualmente)' if action == 'resolve' else 'Alerta reaberto',
                     'sourceKey': source, 'resolved': action == 'resolve'}
    except OSError:
        return 503, {'message': 'Nao foi possivel salvar o estado na Oracle'}


def ppv_resolutions():
    data = read_json(PPV_RESOLUTIONS_FILE, {'schemaVersion': 1, 'resolved': {}})
    records = data.get('resolved', {}) if isinstance(data, dict) else {}
    if not isinstance(records, dict):
        records = {}
    valid = {k: v for k, v in records.items()
             if isinstance(k, str) and re.fullmatch(r'[a-z0-9]{2,12}\|\d{4}-\d{2}-\d{2}\|[a-f0-9]{8}', k)
             and isinstance(v, dict)}
    return {'schemaVersion': 1, 'resolved': valid}


def change_ppv_resolution(now, body, ip):
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    ref = body.get('referenceKey', '')
    action = body.get('action', '')
    if not isinstance(ref, str) or not re.fullmatch(r'[a-z0-9]{2,12}\|\d{4}-\d{2}-\d{2}\|[a-f0-9]{8}', ref):
        return 400, {'message': 'Referencia de PPV invalida'}
    if action not in ('resolve', 'reopen'):
        return 400, {'message': 'Acao invalida'}
    data = ppv_resolutions()
    if action == 'resolve':
        if ref not in data['resolved'] and len(data['resolved']) >= 5000:
            return 409, {'message': 'Limite de marcacoes atingido'}
        data['resolved'][ref] = {'resolvedAt': iso_utc(now),
                                 'note': 'Resolvido manualmente, sem verificacao de reproducao'}
    else:
        data['resolved'].pop(ref, None)
    try:
        write_json(PPV_RESOLUTIONS_FILE, data)
        return 200, {'message': 'PPV marcado como resolvido' if action == 'resolve' else 'PPV reaberto',
                     'referenceKey': ref, 'resolved': action == 'resolve'}
    except OSError:
        return 503, {'message': 'Falha ao salvar na Oracle'}


def review_metadata():
    data = read_json(REVIEW_METADATA_FILE, {'schemaVersion': 1, 'items': {}})
    records = data.get('items') if isinstance(data, dict) else {}
    if not isinstance(records, dict):
        records = {}
    return {'schemaVersion': 1, 'items': {
        k: v for k, v in records.items()
        if isinstance(k, str) and REVIEW_KEY_PATTERN.fullmatch(k) and isinstance(v, dict)
    }}


def change_review_metadata(now, body, ip):
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    source = body.get('sourceKey', '')
    if not isinstance(source, str) or not REVIEW_KEY_PATTERN.fullmatch(source):
        return 400, {'message': 'Fonte invalida'}
    title = body.get('title', '')
    if not isinstance(title, str) or not 1 <= len(title.strip()) <= 220 or any(ord(c) < 32 for c in title):
        return 400, {'message': 'Titulo invalido (1 a 220 caracteres)'}
    level = body.get('quality', 'extra')
    if level not in ('extra', 'best', 'classic'):
        return 400, {'message': 'Categoria de revisao invalida'}
    duration = body.get('duration', '')
    if not isinstance(duration, str) or (duration and not re.fullmatch(r'[0-9]{1,3}:[0-5][0-9](?::[0-5][0-9])?', duration)):
        return 400, {'message': 'Duracao invalida. Use MM:SS ou HH:MM:SS'}
    thumb = body.get('thumbnailUrl', '')
    if not isinstance(thumb, str) or (thumb and not allowed_thumbnail(thumb)):
        return 400, {'message': 'Miniatura HTTPS fora da lista de provedores permitidos'}
    data = review_metadata()
    if source not in data['items'] and len(data['items']) >= 2000:
        return 409, {'message': 'Limite de edicoes administrativas atingido'}
    item = {'title': title.strip(), 'quality': level, 'duration': duration,
            'thumbnailUrl': thumb, 'updatedAt': iso_utc(now)}
    data['items'][source] = item
    try:
        write_json(REVIEW_METADATA_FILE, data)
        return 200, {'message': 'Revisao editada na Oracle. Nao aprovou nem vinculou o video.',
                     'sourceKey': source, 'metadata': item}
    except OSError:
        return 503, {'message': 'Nao foi possivel gravar a revisao na Oracle'}

def health_status(now):
    raw = read_json(HEALTH_REPORT,{})
    if not isinstance(raw,dict):
        raw = {}
    state = load_state(now)
    last = int(state.get('healthLastAt',0) or 0)
    wait = max(0, HEALTH_MANUAL_COOLDOWN - (now - last)) if last else 0
    used = int(state.get('healthUsed',0) or 0) if state.get('healthDay') == day_brazil(now) else 0
    active = health_running()
    queued = HEALTH_TRIGGER.exists()
    resolutions = health_resolutions()['resolved']
    issues=[]
    for issue in (raw.get('issues') or []):
        if not isinstance(issue,dict):
            continue
        kind=str(issue.get('platform',''))
        vid=str(issue.get('sourceKey','')).split(':')[-1]
        if not valid_source(kind,vid):
            continue
        event=issue.get('event') if isinstance(issue.get('event'),dict) else {}
        alternatives=[]
        for item in (issue.get('alternatives') or [])[:3]:
            if not isinstance(item,dict):
                continue
            pk=str(item.get('platform',''));pv=str(item.get('videoId',''))
            if valid_source(pk,pv):
                alternatives.append({'platform':pk,'videoId':pv,'url':canonical_url(pk,pv),
                                     'title':str(item.get('title',''))[:180],
                                     'reason':str(item.get('reason',''))[:70]})
        source_key = kind + ':' + vid
        issues.append({'platform':kind,'sourceKey':source_key,'resolvedManually':source_key in resolutions,
                       'url':canonical_url(kind,vid),
                       'state':str(issue.get('state',''))[:40],
                       'httpCode':issue.get('httpCode'),
                       'lastCheckedAt':str(issue.get('lastCheckedAt',''))[:45],
                       'consecutiveNotFound':int(issue.get('consecutiveNotFound') or 0),
                       'event':{'id':str(event.get('id',''))[:180],
                                'company':str(event.get('company',''))[:14],
                                'title':str(event.get('title',''))[:130],
                                'date':str(event.get('date',''))[:10]},
                       'alternatives':alternatives})
    now_epoch = int(time.time())
    recent = [v for v in (raw.get('records') or {}).values() if isinstance(v,dict) and int(v.get('lastEpoch') or 0) >= now_epoch - 48*3600]
    return {'configured':True,'hasReport':bool(raw.get('checkedAt')),
            'checkedAt':raw.get('checkedAt'),'lastProbeAt':raw.get('lastProbeAt'),'recent48h':len(recent),
            'playbackVerified':0,'runStartedAt':raw.get('runStartedAt'),
            'running':active,'queued':queued,'batchSize':int(raw.get('batchSize') or 0),
            'totalSources':int(raw.get('totalSources') or 0),
            'counts':raw.get('counts') if isinstance(raw.get('counts'),dict) else {},
            'issueCount':int(raw.get('issueCount') or 0),'issues':issues,
            'manualResolutions':resolutions, 'manualResolutionCount':len(resolutions),
            'catalogueFailures':(raw.get('catalogueFailures') or [])[:10],
            'error':str(raw.get('error') or '')[:250],
            'cooldownSeconds':wait,'manualRemainingToday':max(0,HEALTH_MANUAL_DAILY_LIMIT-used),
            'canRequest':not (active or queued or wait or used>=HEALTH_MANUAL_DAILY_LIMIT),
            'automatedReplacement':False,'autoEveryHours':12,
            'note':'HTTP 200 indica página acessível; não garante reprodução do vídeo.'}


def health_request(now, key, ip='health'):
    state = load_state(now)
    fails=state.get('failed',[])
    if (len(fails)>=MAX_GLOBAL_FAILURES or sum(f.get('ip')==ip for f in fails)>=MAX_IP_FAILURES) and not verified_admin_session(key):
        return 429,{'message':'Muitas tentativas. Aguarde 15 minutos.'}
    if not verify(key):
        fails.append({'at':now,'ip':ip})
        state['failed']=fails
        write_json(STATE_FILE,state)
        return 401,{'message':'Master Key incorreta'}
    state['failed']=[]
    if state.get('healthDay')!=day_brazil(now):
        state['healthDay'],state['healthUsed']=day_brazil(now),0
    last=int(state.get('healthLastAt') or 0)
    if health_running() or HEALTH_TRIGGER.exists():
        return 409,{'message':'Uma checagem de links já está em andamento ou na fila.'}
    if int(state['healthUsed'])>=HEALTH_MANUAL_DAILY_LIMIT:
        return 429,{'message':'Limite de quatro verificações manuais por dia.'}
    if last and now-last<HEALTH_MANUAL_COOLDOWN:
        return 429,{'message':'Aguarde 15 minutos entre verificações de links.',
                    'retryAfterSeconds':HEALTH_MANUAL_COOLDOWN-(now-last)}
    try:
        fd=os.open(str(HEALTH_TRIGGER),os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
        with os.fdopen(fd,'w') as out:
            out.write(iso_utc(now)+'\n')
    except FileExistsError:
        return 409,{'message':'Verificação já solicitada'}
    except OSError:
        return 503,{'message':'Não foi possível agendar a verificação.'}
    state['healthLastAt']=now
    state['healthUsed']=int(state['healthUsed'])+1
    write_json(STATE_FILE,state)
    return 202,{'message':'Verificação solicitada à Oracle. Consulte o status para ver os resultados.',
                'requestedAt':iso_utc(now)}



# Manual player editor: explicit admin-only changes; never generated by the monitor.
# Kept separately from approved.json so later approval-sync cannot resurrect a
# removed source or silently replace a human-curated thumbnail.
EDIT_EVENT_ID = re.compile(r'^[A-Za-z0-9:_-]{8,180}$')
EDIT_SOURCE_KEY = re.compile(r'^(?:archive|okru|bilibili|youtube|dailymotion|youku|vk)\|[^\x00-\x1f]{1,650}$')


def editor_thumbnail(url):
    """An administrator-selected HTTPS image URL. Never fetched by the API."""
    if not url:
        return ''
    if not isinstance(url, str) or len(url) > 700:
        raise ValueError('Miniatura inválida')
    try:
        parsed = urlsplit(url)
        host = (parsed.hostname or '').lower()
        if (parsed.scheme != 'https' or not host or parsed.username or parsed.password
                or host in ('localhost', 'localhost.localdomain')
                or host.endswith(('.local', '.internal', '.localhost'))
                or not re.fullmatch(r'[a-z0-9.-]{4,250}', host)
                or host.replace('.', '').isdigit()
                or not parsed.path):
            raise ValueError('Miniatura precisa ser uma URL pública HTTPS')
    except (TypeError, ValueError):
        raise ValueError('Miniatura precisa ser uma URL pública HTTPS')
    return url


def editor_source_key(src):
    if not isinstance(src, dict):
        return ''
    kind = str(src.get('type') or src.get('platform') or '')
    token = str(src.get('videoId') or '')
    if kind == 'archive':
        token = token or str(src.get('url') or '')
    return kind + '|' + token if kind in ('archive', 'okru', 'bilibili', 'youtube', 'dailymotion', 'youku', 'vk') and token else ''


def editor_part(raw):
    part, total = raw.get('part', 0), raw.get('partTotal', 0)
    if type(part) is not int or type(total) is not int or not 0 <= part <= 99 or not 0 <= total <= 99 or (total and (not part or total < part)):
        raise ValueError('Numeração de partes inválida')
    return {'part': part, 'partTotal': total}


def parse_editor_source(raw):
    """Allowlisted video provider URLs only; no arbitrary embeds or javascript."""
    if not isinstance(raw, dict):
        raise ValueError('Fonte inválida')
    link = str(raw.get('url') or '').strip()
    if not 1 <= len(link) <= 650:
        raise ValueError('URL da fonte inválida')
    try:
        u = urlsplit(link)
        host, path = (u.hostname or '').lower(), unquote(u.path)
        if u.scheme != 'https' or u.username or u.password or u.fragment:
            raise ValueError()
    except ValueError:
        raise ValueError('Informe uma URL HTTPS do OK.ru, Bilibili, YouTube, Dailymotion, Youku ou Archive')
    from jojo_video38 import bili_spec, youku_spec
    bili = bili_spec(link)
    youku = youku_spec(link)
    kind, vid = '', ''
    if host == 'vk.ru' and path == '/video_ext.php':
        from urllib.parse import parse_qsl, urlencode
        try:
            if u.port is not None or not u.query:
                raise ValueError()
            pairs = parse_qsl(u.query, keep_blank_values=True, strict_parsing=True)
            params = dict(pairs)
            allowed = {'oid', 'id', 'hd', 't', 'autoplay'}
            if (len(params) != len(pairs) or
                    not {'oid', 'id'} <= set(params) or
                    not set(params) <= allowed):
                raise ValueError()
            oid, video_id = params['oid'], params['id']
            if not re.fullmatch(r'-?[0-9]{1,20}', oid):
                raise ValueError()
            if not re.fullmatch(r'[0-9]{1,20}', video_id):
                raise ValueError()
            if 'hd' in params and params['hd'] not in ('1', '2', '3', '4'):
                raise ValueError()
            if 't' in params and (
                    not re.fullmatch(r'(?:[0-9]{1,4}h)?(?:[0-9]{1,2}m)?(?:[0-9]{1,2}s)?', params['t'])
                    or not re.search(r'[hms]', params['t'])):
                raise ValueError()
            if 'autoplay' in params and params['autoplay'] not in ('0', '1'):
                raise ValueError()
            ordered = [('oid', oid), ('id', video_id)]
            ordered.extend((k, params[k]) for k in ('hd', 't', 'autoplay') if k in params)
            kind, vid = 'vk', oid + '_' + video_id
            link = 'https://vk.ru/video_ext.php?' + urlencode(ordered)
        except (TypeError, ValueError):
            kind, vid = '', ''
    elif youku:
        kind, vid, link = 'youku', youku['id'], youku['url']
    elif bili:
        kind, vid, link = 'bilibili', bili['id'], bili['url']
    elif host == 'ok.ru' and not u.query:
        m = re.fullmatch(r'/video(?:embed)?/([0-9]{8,20})/?', path)
        if m:
            kind, vid = 'okru', m.group(1)
            link = 'https://ok.ru/video/' + vid
    elif host == 'www.bilibili.tv' and not u.query:
        m = re.fullmatch(r'/en/video/([0-9]{8,20})/?', path)
        if m:
            kind, vid = 'bilibili', m.group(1)
            link = 'https://www.bilibili.tv/en/video/' + vid
    elif host in ('www.youtube.com', 'youtube.com') and path == '/watch':
        from urllib.parse import parse_qs
        values = parse_qs(u.query).get('v') or []
        if len(values) == 1 and re.fullmatch(r'[A-Za-z0-9_-]{11}', values[0]):
            kind, vid = 'youtube', values[0]
            link = 'https://www.youtube.com/watch?v=' + vid
    elif host == 'youtu.be' and not u.query:
        m = re.fullmatch(r'/([A-Za-z0-9_-]{11})/?', path)
        if m:
            kind, vid = 'youtube', m.group(1)
            link = 'https://www.youtube.com/watch?v=' + vid
    elif host == 'www.dailymotion.com' and not u.query:
        m = re.fullmatch(r'/video/([a-zA-Z0-9]+)/?', path)
        if m:
            kind, vid = 'dailymotion', m.group(1)
            link = 'https://www.dailymotion.com/video/' + vid
    elif host in ('archive.org', 'www.archive.org'):
        # Manual event editor accepts Archive item pages AND real video files.
        # A /details page is a landing page, never a direct MP4; use /embed.
        # Do not relax valid_archive_url(), which protects the approval flow.
        from urllib.parse import parse_qs, quote
        params = parse_qs(u.query, keep_blank_values=True)
        allow_start = (set(params) <= {'start'} and
                       (not params or (len(params['start']) == 1 and
                        re.fullmatch(r'[0-9]{1,7}(?:[.][0-9]{1,3})?', params['start'][0]))))
        m = re.fullmatch(r'/(?:details|embed)/([a-zA-Z0-9_.-]{3,120})/?', path)
        if m and '..' not in m.group(1) and allow_start:
            link = 'https://archive.org/embed/' + m.group(1)
            vid = 'a' + hashlib.sha256(link.encode('utf-8')).hexdigest()[:32]
            kind = 'archive'
        else:
            # Real video files under /download/<item>/<filename>.mp4.
            link = 'https://archive.org' + u.path if host == 'www.archive.org' else link
            vid = 'a' + hashlib.sha256(link.encode('utf-8')).hexdigest()[:32]
            if valid_archive_url(link, vid):
                kind = 'archive'
    if not kind:
        raise ValueError('URL de vídeo não reconhecida ou não permitida')
    result = {'type': kind, 'videoId': vid, 'url': link, 'label': 'Adição manual · VK Video' if kind == 'vk' else 'Adição manual · ' + kind}
    if 'part' in raw or 'partTotal' in raw:
        result.update(editor_part(raw))
    thumb = editor_thumbnail(raw.get('thumbnailUrl') or '')
    if thumb:
        result['thumbnail'] = thumb
    return result


def editor_entries():
    data = read_json(EVENT_EDITS_FILE, {'schemaVersion': 1, 'events': {}})
    if not isinstance(data, dict) or not isinstance(data.get('events'), dict):
        raise ValueError('Banco de edições inválido')
    return data


def edit_event(now, body, ip):
    key = body.get('key')
    if not isinstance(key, str) or not 1 <= len(key) <= 128:
        return 400, {'message': 'Master Key inválida'}
    state = load_state(now)
    fails = state.get('failed', [])
    if (len(fails) >= MAX_GLOBAL_FAILURES or sum(x.get('ip') == ip for x in fails) >= MAX_IP_FAILURES) and not verified_admin_session(key):
        return 429, {'message': 'Muitas tentativas, aguarde 15 minutos'}
    if not verify(key):
        fails.append({'ip': ip, 'at': now})
        state['failed'] = fails
        write_json(STATE_FILE, state)
        return 401, {'message': 'Master Key incorreta'}
    state['failed'] = []
    write_json(STATE_FILE, state)
    if body.get('rightsConfirmed') is not True:
        return 400, {'message': 'Confirme a autorização e a correspondência das fontes'}
    try:
        eid = str(body.get('eventId') or '')
        if not EDIT_EVENT_ID.fullmatch(eid):
            raise ValueError('Evento inválido')
        removed, added, thumbs = body.get('removed'), body.get('added'), body.get('sourceThumbnails')
        if not isinstance(removed, list) or len(removed) > 80 or not isinstance(added, list) or len(added) > 40:
            raise ValueError('Lista de fontes inválida')
        if not isinstance(thumbs, dict) or len(thumbs) > 80:
            raise ValueError('Miniaturas das fontes inválidas')
        for value in removed:
            if not isinstance(value, str) or not EDIT_SOURCE_KEY.fullmatch(value):
                raise ValueError('Referência para remoção inválida')
        if len(set(removed)) != len(removed):
            raise ValueError('Referência para remoção duplicada')
        parsed = [parse_editor_source(x) for x in added]
        if len({editor_source_key(x) for x in parsed}) != len(parsed):
            raise ValueError('Link repetido no mesmo evento')
        thumbnails = {}
        for skey, value in thumbs.items():
            if not isinstance(skey, str) or not EDIT_SOURCE_KEY.fullmatch(skey):
                raise ValueError('Fonte da miniatura inválida')
            image = editor_thumbnail(value)
            if image:
                thumbnails[skey] = image
        poster = editor_thumbnail(body.get('thumbnailUrl') or '')
        current = editor_entries()
        events = current['events']
        if eid not in events and len(events) >= 2500:
            raise ValueError('Limite de registros administrativos atingido')
        old = events.get(eid, {})
        prev = int(old.get('revision', 0) or 0)
        if body.get('expectedRevision') != prev:
            return 409, {'message': 'O evento foi editado em outra sessão. Reabra o lápis antes de salvar.'}
        source_parts = body.get('sourceParts', old.get('sourceParts', {}))
        if not isinstance(source_parts, dict) or len(source_parts) > 80:
            raise ValueError('Lista de partes inválida')
        checked_parts = {}
        for skey, meta in source_parts.items():
            if not isinstance(skey, str) or not EDIT_SOURCE_KEY.fullmatch(skey) or not isinstance(meta, dict):
                raise ValueError('Referência de parte inválida')
            checked_parts[skey] = editor_part(meta)
        source_embeds = body.get('sourceEmbeds', old.get('sourceEmbeds', {}))
        if not isinstance(source_embeds, dict) or len(source_embeds) > 80:
            raise ValueError('Lista de embeds inválida')
        checked_embeds = {}
        for skey, embed in source_embeds.items():
            match = re.fullmatch(r'https://geo\.dailymotion\.com/player/[A-Za-z0-9]{1,40}\.html\?video=([A-Za-z0-9]{1,64})', embed or '') if isinstance(embed, str) else None
            if skey in removed:
                continue
            if not match or skey != 'dailymotion|' + match[1]:
                raise ValueError('Embed Dailymotion incompatível com o vídeo')
            checked_embeds[skey] = embed
        old_added = {editor_source_key(x): x for x in old.get('added', [])}
        for src in parsed:
            previous = old_added.get(editor_source_key(src), {})
            if 'part' not in src and 'part' in previous:
                src.update(editor_part(previous))
        # Optional metadata overrides; old clients cannot erase them by omission.
        metadata = {}
        for field in ('eventTitle', 'eventDate'):
            value = body.get(field, old.get(field))
            if value is None:
                if field in body:
                    raise ValueError('Identificação do evento inválida')
                continue
            if not isinstance(value, str):
                raise ValueError('Identificação do evento inválida')
            if field == 'eventTitle':
                value = value.strip()
                if not 2 <= len(value) <= 200 or any(ord(c) < 32 or ord(c) == 127 for c in value):
                    raise ValueError('Nome do evento inválido')
            else:
                if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', value):
                    raise ValueError('Data do evento inválida')
                try:
                    parsed_date = dt.datetime.strptime(value, '%Y-%m-%d').date()
                except ValueError:
                    raise ValueError('Data do evento inválida')
                if parsed_date.isoformat() != value:
                    raise ValueError('Data do evento inválida')
            metadata[field] = value
        new_row = {'revision': prev + 1, 'removed': removed,
                   'added': parsed, 'sourceThumbnails': thumbnails, 'sourceParts': checked_parts, 'sourceEmbeds': checked_embeds,
                   'thumbnailUrl': poster, 'updatedAt': iso_utc(now)}
        new_row.update(metadata)
        events[eid] = new_row
        write_json(EVENT_EDITS_FILE, current)
        if parsed:
            from jojo_notes_sync21 import source_committed
            source_committed(eid,now)
        # Append-only, no secrets, for recovering mistaken source removals.
        audit = {'at': iso_utc(now), 'eventId': eid, 'revision': prev + 1,
                 'removed': removed, 'added': [editor_source_key(x) for x in parsed], 'sourceParts': checked_parts, 'addedParts': {editor_source_key(x): editor_part(x) for x in parsed}}
        audit['metadata'] = metadata
        fd = os.open(str(EVENT_EDITS_AUDIT), os.O_CREAT | os.O_WRONLY | os.O_APPEND, 0o600)
        with os.fdopen(fd, 'a', encoding='utf-8') as f:
            f.write(json.dumps(audit, ensure_ascii=False) + '\n')
        return 200, {'message': 'Edição salva na Oracle. O site aplica as fontes ao abrir.',
                     'eventId': eid, 'event': new_row}
    except (ValueError, TypeError, OSError) as exc:
        if isinstance(exc, OSError):
            return 503, {'message': 'Falha ao salvar alterações na Oracle'}
        return 400, {'message': str(exc)[:160]}


# Manual PPV cards registered from an audited missing reference. The event lives
# in the same persistent Oracle document as the editable source overlays.
MANUAL_PPV_COMPANIES = frozenset(('wwe', 'wcw', 'ecw', 'tna', 'roh', 'njpw', 'nxt', 'aew'))
MANUAL_SHOWS = frozenset(('PPV', 'RAW', 'SmackDown', 'NXT', 'Dynamite', 'Collision', 'Rampage', 'Impact', 'HonorClub'))



def upload_thumbnail(now, body, ip):
    """Admin-only user-provided image upload. API key never leaves Oracle."""
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    if body.get('rightsConfirmed') is not True:
        return 400, {'message': 'Confirme a autorização para publicar a imagem'}
    try:
        image = body.get('image', '')
        if not isinstance(image, str) or len(image) > 2_796_204:
            raise ValueError()
        raw = base64.b64decode(image, validate=True)
        if not 12 <= len(raw) <= 2 * 1024 * 1024:
            raise ValueError()
        if not (raw.startswith(b'\xff\xd8\xff') or raw.startswith(b'\x89PNG\r\n\x1a\n') or (raw[:4] == b'RIFF' and raw[8:12] == b'WEBP')):
            raise ValueError()
    except (ValueError, TypeError, binascii.Error):
        return 400, {'message': 'Envie uma imagem JPG, PNG ou WebP de até 2 MB'}
    try:
        key = (os.environ.get('IMGBB_API_KEY') or (DIR / 'imgbb_api_key').read_text(encoding='utf-8')).strip()
    except OSError:
        key = ''
    if not key:
        return 503, {'message': 'ImgBB ainda não configurado na Oracle'}
    digest = hashlib.sha256(raw).hexdigest()
    cache_path = DIR / 'imgbb_uploads.json'
    cache = read_json(cache_path, {})
    if not isinstance(cache, dict):
        cache = {}
    saved = cache.get(digest, '')
    if saved and allowed_thumbnail(saved) and urlsplit(saved).hostname == 'i.ibb.co':
        return 200, {'url': saved, 'cached': True}
    try:
        req = urllib.request.Request('https://api.imgbb.com/1/upload', data=urlencode({'key': key, 'image': image}).encode('ascii'), headers={'Content-Type': 'application/x-www-form-urlencoded'}, method='POST')
        with urllib.request.urlopen(req, timeout=25) as response:
            result = json.loads(response.read(128000).decode('utf-8'))
        url = result.get('data', {}).get('url', '')
        if not result.get('success') or not allowed_thumbnail(url) or urlsplit(url).hostname != 'i.ibb.co':
            raise ValueError()
        cache[digest] = url
        write_json(cache_path, dict(list(cache.items())[-1000:]))
        return 200, {'url': url}
    except (OSError, ValueError, TypeError, AttributeError):
        return 502, {'message': 'ImgBB não confirmou o envio. Confira a chave e tente novamente.'}


def fill_thumbnails(now, body, ip):
    """Fill missing event posters from image URLs the site already knows. Never overwrites."""
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    items = body.get('items')
    if not isinstance(items, list) or not 1 <= len(items) <= 200:
        return 400, {'message': 'Lista de fotos inválida'}
    try:
        current = editor_entries()
        events = current['events']
        filled = []
        for item in items:
            if not isinstance(item, dict):
                raise ValueError('Item inválido')
            eid = str(item.get('eventId') or '')
            if not EDIT_EVENT_ID.fullmatch(eid):
                raise ValueError('Evento inválido')
            image = editor_thumbnail(item.get('thumbnailUrl') or '')
            if not image:
                continue
            row = events.get(eid)
            if row and row.get('thumbnailUrl'):
                continue
            if row is None:
                if len(events) >= 2500:
                    raise ValueError('Limite de registros administrativos atingido')
                row = {'revision': 0, 'removed': [], 'added': [], 'sourceThumbnails': {}}
                events[eid] = row
            row['thumbnailUrl'] = image
            row['revision'] = int(row.get('revision', 0) or 0) + 1
            row['updatedAt'] = iso_utc(now)
            filled.append(eid)
        if filled:
            write_json(EVENT_EDITS_FILE, current)
    except (ValueError, TypeError) as exc:
        return 400, {'message': str(exc)}
    return 200, {'filled': filled}



REVIEW_EVENT_COMPANIES = frozenset((
    'wwe', 'wcw', 'ecw', 'tna', 'roh', 'njpw', 'nxt', 'aew', 'lucha',
    'stardom', 'noah', 'ajpw', 'marigold', 'ddt', 'dragongate', 'tjpw',
    'sendaigirls', 'seadlinnng', 'bjw', 'gleat', 'marvelous', 'basara',
    'ganbare', 'cmll'
))


def create_review_event(now, body, ip):
    """Create a normal chronology row in the existing manualEvents overlay.
    No video is approved here; source approval remains a separate operation.
    """
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    if body.get('identificationReviewed') is not True:
        return 400, {'message': 'Revise os dados identificados antes de criar o evento'}
    try:
        company = str(body.get('company') or '').strip().lower()
        if company not in REVIEW_EVENT_COMPANIES:
            raise ValueError('Companhia inválida ou não cadastrada')
        title = body.get('title')
        if not isinstance(title, str) or not 2 <= len(title.strip()) <= 180 or any(ord(c) < 32 for c in title):
            raise ValueError('Nome do evento inválido')
        title = title.strip()
        date = body.get('date')
        if not isinstance(date, str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', date):
            raise ValueError('Data do evento pendente ou inválida')
        parsed_date = dt.datetime.strptime(date, '%Y-%m-%d').date()
        if parsed_date.isoformat() != date:
            raise ValueError('Data do evento inválida')
        show = body.get('show', 'Outros / Especiais')
        if not isinstance(show, str) or not 1 <= len(show.strip()) <= 80 or any(ord(c) < 32 for c in show):
            raise ValueError('Programa inválido')
        show = show.strip()
        event_type = str(body.get('eventType') or 'uncertain')
        allowed_types = {'full_show', 'ppv', 'special', 'tournament', 'match', 'match_compilation', 'highlights', 'interview', 'uncertain'}
        if event_type not in allowed_types:
            raise ValueError('Tipo de conteúdo inválido')
        if event_type == 'match':
            raise ValueError('Luta individual não pode ser cadastrada como evento completo')
        category = str(body.get('category') or 'unclassified')[:60]
        description = body.get('description') or ''
        if not isinstance(description, str) or len(description) > 2000:
            raise ValueError('Descrição inválida')
        aliases = body.get('aliases') or []
        if not isinstance(aliases, list) or len(aliases) > 12:
            raise ValueError('Lista de aliases inválida')
        clean_aliases = []
        for alias in aliases:
            if not isinstance(alias, str) or not 2 <= len(alias.strip()) <= 120 or any(ord(c) < 32 for c in alias):
                raise ValueError('Alias inválido')
            value = alias.strip()
            if value.casefold() != title.casefold() and value.casefold() not in [x.casefold() for x in clean_aliases]:
                clean_aliases.append(value)
        thumb = editor_thumbnail(body.get('sourceThumbnail') or '')
        if not thumb:
            thumb = ''
        source_meta = body.get('sourceMetadata') or {}
        if not isinstance(source_meta, dict):
            raise ValueError('Metadados da fonte inválidos')
        cagematch_id = str(body.get('cagematchId') or '').strip()
        if cagematch_id and not re.fullmatch(r'\d{1,12}', cagematch_id):
            raise ValueError('ID CAGEMATCH inválido')
        cagematch_url = str(body.get('cagematchUrl') or '').strip()
        if cagematch_url and (urlsplit(cagematch_url).hostname or '').lower() not in {'cagematch.net', 'www.cagematch.net'}:
            raise ValueError('URL CAGEMATCH inválida')
        source_meta = {
            'platform': str(source_meta.get('platform') or '')[:30],
            'videoId': str(source_meta.get('videoId') or '')[:80],
            'url': str(source_meta.get('url') or '')[:650],
            'title': str(source_meta.get('title') or '')[:220],
            'profile': str(source_meta.get('profile') or '')[:180],
            'publishedAt': str(source_meta.get('publishedAt') or '')[:80],
            'duration': str(source_meta.get('duration') or '')[:40],
            'description': str(source_meta.get('description') or '')[:1200]
        }
        canonical_title = re.sub(r'[^a-z0-9]+', '-', title.casefold()).strip('-')
        canonical = (company + '|' + date + '|' + canonical_title).encode('utf-8')
        event_id = 'manual:' + company + ':' + date + ':' + hashlib.sha256(canonical).hexdigest()[:16]
        doc = editor_entries()
        manual = doc.setdefault('manualEvents', {})
        if not isinstance(manual, dict):
            raise ValueError('Cadastro manual inválido')
        existing = manual.get(event_id)
        if existing:
            return 200, {'message': 'Evento já estava cadastrado; nenhum duplicado foi criado', 'event': existing, 'duplicate': True}
        alias_set = {x.casefold() for x in clean_aliases + [title]}
        for row in manual.values():
            if not isinstance(row, dict) or row.get('company') != company or row.get('date') != date:
                continue
            names = {str(row.get('title') or '').casefold()}
            names.update(str(x).casefold() for x in row.get('aliases', []) if isinstance(x, str))
            if alias_set & names:
                return 409, {'message': 'Já existe um evento manual com este nome ou alias nesta data', 'event': row}
        if len(manual) >= 2500:
            raise ValueError('Limite de eventos manuais atingido')
        record = {
            'id': event_id, 'company': company, 'date': date, 'year': parsed_date.year,
            'title': title, 'aliases': clean_aliases, 'show': show, 'category': category,
            'eventType': event_type, 'description': description, 'cagematchId': cagematch_id, 'cagematchUrl': cagematch_url, 'sources': [],
            'thumbnail': thumb, 'sourceThumbnail': thumb,
            'thumbnailSource': 'video_source' if thumb else '',
            'scheduled': False, 'manual': True, 'identificationStatus': 'pending_review',
            'sourceMetadata': source_meta, 'createdAt': iso_utc(now)
        }
        manual[event_id] = record
        write_json(EVENT_EDITS_FILE, doc)
        fd = os.open(str(EVENT_EDITS_AUDIT), os.O_CREAT | os.O_WRONLY | os.O_APPEND, 0o600)
        with os.fdopen(fd, 'a', encoding='utf-8') as f:
            f.write(json.dumps({'at': iso_utc(now), 'action': 'review_event_create',
                                'eventId': event_id, 'company': company, 'date': date,
                                'source': source_meta, 'cagematchId': cagematch_id}, ensure_ascii=False) + '\n')
        return 201, {'message': 'Evento criado na cronologia da Oracle; a fonte ainda precisa de aprovação separada', 'event': record}
    except (ValueError, TypeError, OSError) as exc:
        if isinstance(exc, OSError):
            return 503, {'message': 'Não foi possível gravar o evento na Oracle'}
        return 400, {'message': str(exc)[:180]}



def create_missing_ppv(now, body, ip):
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    if body.get('rightsConfirmed') is not True:
        return 400, {'message': 'Confirme que a gravação corresponde ao show e você pode compartilhar o link'}
    try:
        company = body.get('company')
        title = body.get('title')
        date = body.get('date')
        if not isinstance(company, str) or company not in MANUAL_PPV_COMPANIES:
            raise ValueError('Brand inválida')
        if not isinstance(title, str) or not (2 <= len(title.strip()) <= 160) or any(ord(c) < 32 for c in title):
            raise ValueError('Nome do show inválido')
        title = title.strip()
        show = body.get('show', 'PPV')
        if not isinstance(show, str) or show not in MANUAL_SHOWS:
            raise ValueError('Programa inválido')
        if not isinstance(date, str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', date):
            raise ValueError('Data do show inválida')
        try:
            parsed_date = dt.datetime.strptime(date, "%Y-%m-%d").date()
        except ValueError:
            raise ValueError('Data do show inválida')
        if parsed_date.isoformat() != date:
            raise ValueError('Data do show inválida')
        sources = body.get('sources')
        if not isinstance(sources, list) or not 1 <= len(sources) <= 6:
            raise ValueError('Adicione de 1 a 6 URLs de vídeo')
        parsed = [parse_editor_source({'url': url}) for url in sources]
        if len({editor_source_key(x) for x in parsed}) != len(parsed):
            raise ValueError('A mesma fonte não pode ser adicionada duas vezes')
        poster = editor_thumbnail(body.get('thumbnailUrl') or '')
        existing_doc = editor_entries()
        manual = existing_doc.setdefault('manualEvents', {})
        if not isinstance(manual, dict):
            raise ValueError('Cadastro manual inválido')
        canonical = (company + '|' + date + '|' + title.casefold()).encode('utf-8')
        event_id = 'manual:' + company + ':' + date + ':' + hashlib.sha256(canonical).hexdigest()[:16]
        # Never overwrite previously edited events, even when the same request is retried.
        if event_id in manual or any(isinstance(x, dict) and x.get('company') == company
                                     and x.get('date') == date and str(x.get('title', '')).casefold() == title.casefold()
                                     for x in manual.values()):
            return 409, {'message': 'Show já cadastrado manualmente. Abra-o na cronologia para editar as fontes.'}
        if len(manual) >= 2500:
            raise ValueError('Limite de cadastros manuais atingido')
        record = {'id': event_id, 'company': company, 'date': date, 'year': parsed_date.year,
                  'title': title, 'show': show, 'sources': parsed, 'thumbnail': poster,
                  'scheduled': False, 'manual': True, 'createdAt': iso_utc(now)}
        manual[event_id] = record
        write_json(EVENT_EDITS_FILE, existing_doc)
        fd = os.open(str(EVENT_EDITS_AUDIT), os.O_CREAT | os.O_WRONLY | os.O_APPEND, 0o600)
        with os.fdopen(fd, 'a', encoding='utf-8') as f:
            f.write(json.dumps({'at': iso_utc(now), 'action': 'manual_ppv_create',
                                'eventId': event_id, 'sourceKeys': [editor_source_key(x) for x in parsed]},
                               ensure_ascii=False) + '\n')
        return 201, {'message': 'Show cadastrado na Oracle. Abra-o na cronologia para editar as fontes.',
                     'event': record}
    except (ValueError, TypeError, OSError) as exc:
        if isinstance(exc, OSError):
            return 503, {'message': 'Não foi possível gravar o cadastro na Oracle'}
        return 400, {'message': str(exc)[:180]}



# JOJO HISTORICAL SOURCE MANAGER V2 — durable Oracle storage (no GitHub writes).
MONITORED_SOURCES_FILE = Path(os.environ.get('JOJO_MONITORED_SOURCES_FILE', str(DIR / 'monitored_sources.json')))
MONITORED_SOURCES_SEED_FILE = Path(os.environ.get('JOJO_MONITORED_SOURCES_SEED_FILE', str(DIR / 'monitored_sources.seed.json')))
MONITOR_SOURCE_LIMIT = 150
MONITOR_SOURCE_STATUSES = ('active', 'paused', 'pending_verification', 'problem', 'removed')
MONITOR_SOURCE_PRIORITIES = ('maximum', 'high', 'medium', 'low')
MONITOR_SOURCE_COMPANIES = ('WWE', 'WWE Divas', 'NXT', 'Stardom', 'TJPW', 'Joshi Wrestling', 'TNA', 'AEW', 'NJPW', 'WCW', 'ECW', 'Outras companhias')
MONITOR_SOURCE_CATEGORIES = ('WWE', 'WWE Divas', 'Wrestling feminino', 'Stardom', 'TJPW', 'Joshi Wrestling', 'TNA', 'AEW', 'NJPW', 'WCW', 'ECW', 'Outras companhias', 'Lutas históricas', 'Lutas avulsas', 'Conteúdo misto')


def _safe_source_tags(raw, allowed, field):
    if raw is None or raw == '':
        return []
    values = raw if isinstance(raw, list) else re.split(r'[,;\n]', str(raw))
    if not isinstance(values, list) or len(values) > 20:
        raise ValueError('Lista de ' + field + ' inválida')
    result = []
    lookup = {x.casefold(): x for x in allowed}
    for value in values:
        if not isinstance(value, str) or len(value) > 60 or any(ord(c) < 32 for c in value):
            raise ValueError('Item inválido em ' + field)
        clean = value.strip()
        canonical = lookup.get(clean.casefold())
        if clean and not canonical:
            raise ValueError('Valor não permitido em ' + field + ': ' + clean[:40])
        if canonical and canonical not in result:
            result.append(canonical)
    return result


# JOJO HISTORICAL SOURCE MANAGER V2 — durable Oracle storage (no GitHub writes).
MONITORED_SOURCES_FILE = Path(os.environ.get('JOJO_MONITORED_SOURCES_FILE', str(DIR / 'monitored_sources.json')))
MONITORED_SOURCES_SEED_FILE = Path(os.environ.get('JOJO_MONITORED_SOURCES_SEED_FILE', str(DIR / 'monitored_sources.seed.json')))
MONITOR_SOURCE_LIMIT = 150
MONITOR_SOURCE_STATUSES = ('active', 'paused', 'pending_verification', 'problem', 'removed')
MONITOR_SOURCE_PRIORITIES = ('maximum', 'high', 'medium', 'low')
MONITOR_SOURCE_COMPANIES = ('WWE', 'WWE Divas', 'NXT', 'Stardom', 'TJPW', 'Joshi Wrestling', 'TNA', 'AEW', 'NJPW', 'WCW', 'ECW', 'Outras companhias')
MONITOR_SOURCE_CATEGORIES = ('WWE', 'WWE Divas', 'Wrestling feminino', 'Stardom', 'TJPW', 'Joshi Wrestling', 'TNA', 'AEW', 'NJPW', 'WCW', 'ECW', 'Outras companhias', 'Lutas históricas', 'Lutas avulsas', 'Conteúdo misto')


def _safe_source_tags(raw, allowed, field):
    if raw is None or raw == '':
        return []
    values = raw if isinstance(raw, list) else re.split(r'[,;\n]', str(raw))
    if not isinstance(values, list) or len(values) > 20:
        raise ValueError('Lista de ' + field + ' inválida')
    result = []
    lookup = {x.casefold(): x for x in allowed}
    for value in values:
        if not isinstance(value, str) or len(value) > 60 or any(ord(c) < 32 for c in value):
            raise ValueError('Item inválido em ' + field)
        clean = value.strip()
        canonical = lookup.get(clean.casefold())
        if clean and not canonical:
            raise ValueError('Valor não permitido em ' + field + ': ' + clean[:40])
        if canonical and canonical not in result:
            result.append(canonical)
    return result


def _monitor_source_details(raw, platform_hint='auto'):
    if not isinstance(raw, str) or not 1 <= len(raw.strip()) <= 700 or re.search(r'[\s\\]', raw.strip()):
        raise ValueError('Endereço da fonte inválido')
    parsed = urlsplit(raw.strip())
    try:
        port = parsed.port
    except ValueError:
        raise ValueError('Porta da URL inválida')
    if parsed.scheme != 'https' or parsed.username or parsed.password or parsed.fragment or port not in (None, 443):
        raise ValueError('Use uma URL HTTPS pública sem credenciais')
    host = (parsed.hostname or '').lower().rstrip('.')
    path = parsed.path.rstrip('/') or '/'
    hint = str(platform_hint or 'auto').lower()
    platform = ''
    permanent_id = ''
    source_type = 'profile'
    canonical = ''

    if host in ('ok.ru', 'www.ok.ru'):
        # Supports numeric profile/group IDs and the public OK.ru username form.
        path = re.sub(r'/video/all$', '/video', path)
        match = re.fullmatch(r'/(?:profile|group)/([0-9]{6,20})/video', path)
        slug = re.fullmatch(r'/([A-Za-z0-9_-]{3,80})/video', path)
        if match:
            permanent_id = match.group(1)
        elif slug:
            permanent_id = slug.group(1)
        else:
            raise ValueError('URL OK.ru precisa apontar para /perfil-ou-grupo/video')
        if parsed.query:
            raise ValueError('URL de perfil OK.ru não deve conter parâmetros')
        platform, canonical = 'okru', 'https://ok.ru' + path

    elif host in ('www.bilibili.tv', 'bilibili.tv') and re.fullmatch(r'/en/space/[0-9]{6,20}', path) and not parsed.query:
        platform, permanent_id = 'bilibili', path.rsplit('/', 1)[-1]
        canonical = 'https://www.bilibili.tv' + path

    elif host == 'space.bilibili.com' and re.fullmatch(r'/[0-9]{6,20}', path) and not parsed.query:
        platform, permanent_id = 'bilibili', path.strip('/')
        canonical = 'https://space.bilibili.com/' + permanent_id

    elif host == 'search.bilibili.com' and path == '/all':
        qs = parse_qs(parsed.query, keep_blank_values=True)
        if set(qs) != {'keyword'} or len(qs.get('keyword', [])) != 1 or not 2 <= len(qs['keyword'][0]) <= 100:
            raise ValueError('Pesquisa Bilibili inválida')
        platform, source_type = 'bilibili', 'discovery'
        canonical = 'https://search.bilibili.com/all?keyword=' + urlencode({'keyword': qs['keyword'][0]}).split('=', 1)[1]

    elif host in ('dailymotion.com', 'www.dailymotion.com'):
        match = re.fullmatch(r'/(?:user|profile)/([A-Za-z0-9_-]{3,80})', path)
        if not match or parsed.query:
            raise ValueError('Use a URL pública de perfil Dailymotion /user/nome')
        platform, permanent_id = 'dailymotion', match.group(1)
        canonical = 'https://www.dailymotion.com/user/' + permanent_id

    elif host in ('archive.org', 'www.archive.org'):
        user_match = re.fullmatch(r'/details/@([A-Za-z0-9_.-]{3,100})', path)
        item_match = re.fullmatch(r'/details/([A-Za-z0-9_.-]{3,120})', path)
        if user_match and not parsed.query:
            platform, permanent_id = 'archive', '@' + user_match.group(1)
            canonical = 'https://archive.org' + path
        elif item_match and '..' not in path and not parsed.query:
            platform, permanent_id = 'archive', item_match.group(1)
            canonical = 'https://archive.org' + path
        elif path == '/search':
            qs = parse_qs(parsed.query, keep_blank_values=True)
            if not set(qs).issubset({'query', 'sort'}) or 'query' not in qs or len(qs['query']) != 1 or not 1 <= len(qs['query'][0]) <= 200:
                raise ValueError('Pesquisa do Internet Archive inválida')
            sort = qs.get('sort', ['-addeddate'])[0]
            if sort not in ('-addeddate', 'titleSorter'):
                raise ValueError('Ordenação Archive inválida')
            platform, source_type = 'archive', 'discovery'
            canonical = 'https://archive.org/search?' + urlencode({'query': qs['query'][0], 'sort': sort})
        else:
            raise ValueError('Use um perfil @, item ou pesquisa do Internet Archive')
    elif hint in ('auto', 'other'):
        # Store an unknown public HTTPS source as pending only. It is never crawled
        # until a dedicated adapter exists and an administrator verifies it.
        if not host or host in ('localhost', 'localhost.localdomain') or host.endswith(('.local', '.internal', '.localhost')):
            raise ValueError('Host da fonte inválido')
        try:
            address = ipaddress.ip_address(host)
            if address.is_private or address.is_loopback or address.is_link_local or address.is_reserved or address.is_multicast:
                raise ValueError('Endereço IP privado não permitido')
        except ValueError as exc:
            if str(exc) == 'Endereço IP privado não permitido':
                raise
        platform, source_type = 'other', 'pending_adapter'
        canonical = 'https://' + host + path + (('?' + parsed.query) if parsed.query else '')
    else:
        raise ValueError('Plataforma não corresponde à URL informada')

    if hint not in ('', 'auto', platform):
        raise ValueError('A URL pertence à plataforma ' + platform)
    return {'platform': platform, 'url': canonical, 'permanentId': permanent_id or None, 'sourceType': source_type}


def _monitor_source_permanent_id(details, supplied):
    value = str(supplied or '').strip()
    original = details.get('permanentId')
    if value:
        if not re.fullmatch(r'@?[A-Za-z0-9_.-]{3,120}', value):
            raise ValueError('Identificador permanente inválido')
        if original and value.lstrip('@') != str(original).lstrip('@'):
            raise ValueError('O identificador informado não corresponde à URL')
        return value
    return original


def _monitor_source_url(raw):
    details = _monitor_source_details(raw)
    return details['platform'], details['url']


def _seed_monitor_sources():
    # One-time, read-only import of the existing public source list. All future
    # modifications are stored atomically under JOJO_CTL_DIR on the Oracle host.
    if MONITORED_SOURCES_FILE.exists():
        doc = read_json(MONITORED_SOURCES_FILE, None)
        if isinstance(doc, dict) and isinstance(doc.get('profiles'), list):
            return doc
        raise ValueError('Arquivo persistente de fontes inválido')
    doc = None
    if MONITORED_SOURCES_SEED_FILE.exists():
        doc = read_json(MONITORED_SOURCES_SEED_FILE, None)
    if not isinstance(doc, dict) or not isinstance(doc.get('profiles'), list):
        token = github_token()
        if token:
            _, response = github_request('/contents/config/monitored_sources.json?ref=main', token)
            if not isinstance(response, dict) or response.get('encoding') != 'base64':
                raise ValueError('Lista inicial de fontes indisponível')
            import base64
            doc = json.loads(base64.b64decode(response.get('content', '')).decode('utf-8'))
    if not isinstance(doc, dict) or not isinstance(doc.get('profiles'), list):
        raise ValueError('Não foi possível inicializar fontes na Oracle; envie o seed do pacote')
    doc.setdefault('schemaVersion', 2)
    DIR.mkdir(parents=True, exist_ok=True)
    write_json(MONITORED_SOURCES_FILE, doc)
    return doc


def _read_monitor_sources_doc(token=None):
    doc = _seed_monitor_sources()
    if not isinstance(doc, dict) or not isinstance(doc.get('profiles'), list):
        raise ValueError('Configuração de fontes inválida')
    return None, doc


def _write_monitor_sources_doc(token, sha, doc, message=''):
    if not isinstance(doc, dict) or not isinstance(doc.get('profiles'), list):
        raise ValueError('Configuração de fontes inválida')
    DIR.mkdir(parents=True, exist_ok=True)
    write_json(MONITORED_SOURCES_FILE, doc)
    return True


def _monitor_safe_profile(item):
    if not isinstance(item, dict):
        return None
    try:
        detail = _monitor_source_details(str(item.get('url') or ''), item.get('platform') or 'auto')
    except ValueError:
        return None
    status = str(item.get('status') or ('active' if item.get('enabled') is True else 'paused'))
    if status not in MONITOR_SOURCE_STATUSES:
        status = 'pending_verification'
    return {
        'id': str(item.get('id') or '')[:100],
        'platform': detail['platform'],
        'url': detail['url'],
        'label': str(item.get('label') or item.get('id') or detail.get('permanentId') or detail['platform'])[:90],
        'enabled': status == 'active',
        'status': status,
        'sourceType': str(item.get('sourceType') or detail['sourceType']),
        'adapterSupported': detail['platform'] in ('okru', 'dailymotion', 'youku'),
        'permanentId': item.get('permanentId') or detail['permanentId'],
        'companies': _safe_source_tags(item.get('companies'), MONITOR_SOURCE_COMPANIES, 'companhias'),
        'categories': _safe_source_tags(item.get('categories'), MONITOR_SOURCE_CATEGORIES, 'categorias'),
        'priority': item.get('priority') if item.get('priority') in MONITOR_SOURCE_PRIORITIES else 'medium',
        'notes': str(item.get('notes') or item.get('note') or '')[:800],
        'videoCount': item.get('videoCount') if type(item.get('videoCount')) is int and item.get('videoCount') >= 0 else None,
        'videoCountApproximate': item.get('videoCountApproximate') is True,
        'videosAnalyzed': item.get('videosAnalyzed') if type(item.get('videosAnalyzed')) is int and item.get('videosAnalyzed') >= 0 else None,
        'matchesIdentified': item.get('matchesIdentified') if type(item.get('matchesIdentified')) is int and item.get('matchesIdentified') >= 0 else None,
        'matchesLinked': item.get('matchesLinked') if type(item.get('matchesLinked')) is int and item.get('matchesLinked') >= 0 else None,
        'latestPublication': item.get('latestPublication') if isinstance(item.get('latestPublication'), str) else None,
        'lastVerifiedAt': item.get('lastVerifiedAt') if isinstance(item.get('lastVerifiedAt'), str) else None
    }


def monitor_sources_payload():
    try:
        _, doc = _read_monitor_sources_doc()
        report = read_json(MONITOR_REPORT, {})
        if not isinstance(report, dict):
            report = {}
        report_by_id = {str(x.get('id')): x for x in (report.get('profiles') or []) if isinstance(x, dict)}
        profiles = []
        for raw in doc.get('profiles', [])[:MONITOR_SOURCE_LIMIT]:
            item = _monitor_safe_profile(raw)
            if not item:
                continue
            observed = report_by_id.get(item['id'], {})
            item['observed'] = {
                'state': observed.get('state') if isinstance(observed.get('state'), str) else None,
                'found': observed.get('found') if type(observed.get('found')) is int else None,
                'checkedAt': observed.get('checkedAt') or report.get('checkedAt')
            }
            profiles.append(item)
        safe_report = {
            'checkedAt': report.get('checkedAt'),
            'profiles': report.get('profiles', [])[:MONITOR_SOURCE_LIMIT] if isinstance(report.get('profiles'), list) else [],
            'counts': report.get('counts') if isinstance(report.get('counts'), dict) else {}
        }
        return 200, {'schemaVersion': 2, 'profiles': profiles, 'report': safe_report, 'maxProfiles': MONITOR_SOURCE_LIMIT,
                     'persistence': 'oracle-local'}
    except (urllib.error.HTTPError, urllib.error.URLError, OSError, ValueError, KeyError, TypeError, json.JSONDecodeError):
        return 503, {'message': 'Não foi possível ler as fontes persistidas na Oracle; tente novamente'}


def manage_monitor_source(now, body, ip):
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    action = str(body.get('action') or '')
    if action not in ('add', 'update', 'set_enabled', 'set_status', 'delete', 'verify'):
        return 400, {'message': 'Ação de fonte inválida'}
    try:
        _, doc = _read_monitor_sources_doc()
        sources = doc['profiles']
        if action == 'add':
            details = _monitor_source_details(body.get('url'), body.get('platform') or 'auto')
            label = str(body.get('label') or '').strip()
            if not label:
                label = details.get('permanentId') or details['platform'].upper() + ' · fonte'
            if not 3 <= len(label) <= 90 or any(ord(char) < 32 for char in label):
                raise ValueError('Nome da fonte inválido (3 a 90 caracteres)')
            permanent_id = _monitor_source_permanent_id(details, body.get('permanentId'))
            status = str(body.get('status') or ('pending_verification' if details['sourceType'] != 'profile' or details['platform'] not in ('okru', 'dailymotion') else 'active'))
            if details['sourceType'] != 'profile' or details['platform'] not in ('okru', 'dailymotion', 'youku'):
                status = 'pending_verification'
            if status not in MONITOR_SOURCE_STATUSES or status == 'removed':
                raise ValueError('Estado inicial da fonte inválido')
            if len(sources) >= MONITOR_SOURCE_LIMIT:
                return 409, {'message': 'Limite de ' + str(MONITOR_SOURCE_LIMIT) + ' fontes monitoradas atingido'}
            canonical = details['url'].rstrip('/')
            for item in sources:
                if not isinstance(item, dict) or item.get('status') == 'removed':
                    continue
                old = _monitor_source_details(str(item.get('url') or ''), item.get('platform') or 'auto')
                if old['url'].rstrip('/') == canonical or (permanent_id and old['platform'] == details['platform'] and str(old.get('permanentId') or '').lstrip('@') == permanent_id.lstrip('@')):
                    return 409, {'message': 'Essa fonte já está cadastrada', 'duplicate': True, 'sourceId': item.get('id')}
            entry = {
                'id': 'source-' + hashlib.sha256((details['platform'] + '|' + canonical).encode('utf-8')).hexdigest()[:18],
                'platform': details['platform'], 'url': details['url'], 'label': label,
                'permanentId': permanent_id, 'sourceType': details['sourceType'],
                'enabled': status == 'active', 'status': status,
                'companies': _safe_source_tags(body.get('companies'), MONITOR_SOURCE_COMPANIES, 'companhias'),
                'categories': _safe_source_tags(body.get('categories'), MONITOR_SOURCE_CATEGORIES, 'categorias'),
                'priority': str(body.get('priority') or 'medium'),
                'notes': str(body.get('notes') or '')[:800],
                'createdAt': iso_utc(now), 'updatedAt': iso_utc(now),
                'videoCount': None, 'videosAnalyzed': None, 'matchesIdentified': None, 'matchesLinked': None,
                'latestPublication': None, 'lastVerifiedAt': None
            }
            if entry['priority'] not in MONITOR_SOURCE_PRIORITIES:
                raise ValueError('Prioridade inválida')
            sources.append(entry)
            code, message = 201, 'Fonte salva permanentemente na Oracle. A coleta respeitará o adaptador e o estado da fonte.'
        else:
            ident = str(body.get('id') or '')
            if not re.fullmatch(r'[A-Za-z0-9_. \u00b7-]{3,120}', ident):
                raise ValueError('Identificador da fonte inválido')
            index = next((i for i, item in enumerate(sources) if isinstance(item, dict) and str(item.get('id') or '') == ident), -1)
            if index < 0:
                return 404, {'message': 'Fonte não encontrada'}
            entry = sources[index]
            if action == 'delete':
                entry['enabled'] = False
                entry['status'] = 'removed'
                entry['removedAt'] = iso_utc(now)
                code, message = 200, 'Fonte removida da lista ativa; histórico e candidatos foram preservados.'
            elif action == 'verify':
                if entry.get('status') != 'active' or entry.get('platform') not in ('okru', 'dailymotion'):
                    return 409, {'message': 'A verificação automática deste adaptador ainda não está disponível; a fonte continua salva como pendente.'}
                if running() or TRIGGER_FILE.exists():
                    return 409, {'message': 'O coletor já está em execução ou aguardando na fila.'}
                try:
                    fd = os.open(str(TRIGGER_FILE), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
                    with os.fdopen(fd, 'w') as trigger:
                        trigger.write(iso_utc(now) + '\n')
                except FileExistsError:
                    return 409, {'message': 'Uma verificação já foi solicitada.'}
                except OSError:
                    return 503, {'message': 'Não foi possível iniciar a verificação na Oracle.'}
                code, message = 202, 'Verificação do coletor solicitada. Os resultados aparecerão após a próxima leitura.'
            elif action == 'set_enabled':
                enabled = body.get('enabled')
                if type(enabled) is not bool:
                    raise ValueError('Informe se a fonte ficará ativa')
                if enabled and entry.get('platform') not in ('okru', 'dailymotion'):
                    return 409, {'message': 'Este adaptador ainda não coleta esta plataforma. A fonte permanece salva como pendente de verificação.'}
                entry['enabled'] = enabled
                entry['status'] = 'active' if enabled else 'paused'
                code, message = 200, 'Fonte ativada.' if enabled else 'Fonte pausada.'
            elif action == 'set_status':
                status = str(body.get('status') or '')
                if status not in MONITOR_SOURCE_STATUSES:
                    raise ValueError('Estado da fonte inválido')
                if status == 'active' and entry.get('platform') not in ('okru', 'dailymotion'):
                    return 409, {'message': 'Este adaptador ainda não coleta esta plataforma. Mantenha a fonte pendente.'}
                entry['status'] = status
                entry['enabled'] = status == 'active'
                code, message = 200, 'Estado da fonte atualizado.'
            else:
                details = _monitor_source_details(body.get('url'), body.get('platform') or entry.get('platform') or 'auto')
                label = str(body.get('label') or '').strip()
                if not 3 <= len(label) <= 90 or any(ord(char) < 32 for char in label):
                    raise ValueError('Nome da fonte inválido (3 a 90 caracteres)')
                permanent_id = _monitor_source_permanent_id(details, body.get('permanentId'))
                canonical = details['url'].rstrip('/')
                for other_index, item in enumerate(sources):
                    if other_index == index or not isinstance(item, dict) or item.get('status') == 'removed':
                        continue
                    other = _monitor_source_details(str(item.get('url') or ''), item.get('platform') or 'auto')
                    if other['url'].rstrip('/') == canonical or (permanent_id and other['platform'] == details['platform'] and str(other.get('permanentId') or '').lstrip('@') == permanent_id.lstrip('@')):
                        return 409, {'message': 'Essa URL/identificador já pertence a outra fonte', 'duplicate': True}
                entry.update(platform=details['platform'], url=details['url'], label=label,
                             permanentId=permanent_id, sourceType=details['sourceType'],
                             companies=_safe_source_tags(body.get('companies'), MONITOR_SOURCE_COMPANIES, 'companhias'),
                             categories=_safe_source_tags(body.get('categories'), MONITOR_SOURCE_CATEGORIES, 'categorias'),
                             priority=str(body.get('priority') or entry.get('priority') or 'medium'),
                             notes=str(body.get('notes') if body.get('notes') is not None else entry.get('notes') or '')[:800],
                             updatedAt=iso_utc(now))
                if entry['priority'] not in MONITOR_SOURCE_PRIORITIES:
                    raise ValueError('Prioridade inválida')
                status = str(body.get('status') or entry.get('status') or 'pending_verification')
                if details['sourceType'] != 'profile' or details['platform'] not in ('okru', 'dailymotion', 'youku'):
                    status = 'pending_verification'
                if status not in MONITOR_SOURCE_STATUSES or status == 'removed':
                    raise ValueError('Estado da fonte inválido')
                entry['status'] = status
                entry['enabled'] = status == 'active'
                code, message = 200, 'Fonte atualizada na Oracle.'
        doc['schemaVersion'] = 2
        doc['updatedAt'] = iso_utc(now)
        _write_monitor_sources_doc(None, None, doc, 'Oracle persistent source manager')
        output = _monitor_safe_profile(entry)
        return code, {'message': message, 'source': output, 'persistence': 'oracle-local'}
    except ValueError as exc:
        return 400, {'message': str(exc)[:180]}
    except (urllib.error.HTTPError, urllib.error.URLError, OSError, KeyError, TypeError, json.JSONDecodeError):
        return 503, {'message': 'Oracle não conseguiu confirmar a alteração da fonte. Confira a conexão e tente novamente.'}


def register_monitor_source(now, body, ip):
    # Backward-compatible route; this still writes only to Oracle-local storage.
    payload = dict(body) if isinstance(body, dict) else {}
    payload['action'] = 'add'
    return manage_monitor_source(now, payload, ip)




# Read-only public metadata. The target host is hardcoded, and output is bounded.
_ARCHIVE_ID = re.compile(r'^[A-Za-z0-9_.-]{3,120}$')
_ARCHIVE_NAME = re.compile(r'\.(?:mp4|m4v|webm|ogv)$', re.I)
def archive_item_metadata(identifier):
    if not _ARCHIVE_ID.fullmatch(identifier) or '..' in identifier:
        raise ValueError('Identificador Archive inválido')
    url = 'https://archive.org/metadata/' + identifier
    req = urllib.request.Request(url, headers={'User-Agent': 'JOJOLibrary-Metadata/1.0', 'Accept': 'application/json'})
    with urllib.request.urlopen(req, timeout=8) as response:
        raw = response.read(2_000_001)
    if len(raw) > 2_000_000:
        raise ValueError('Metadados acima do limite')
    doc = json.loads(raw.decode('utf-8'))
    if str(doc.get('is_dark', '')).lower() in ('true', '1'):
        raise ValueError('Arquivo não está disponível para leitura pública')
    files = []
    for item in (doc.get('files') or [])[:1200]:
        name = str(item.get('name') or '')
        if not 1 <= len(name) <= 240 or not _ARCHIVE_NAME.search(name):
            continue
        # Accept subfolders, never traversal or ambiguous names.
        if any(part in ('', '.', '..') for part in name.split('/')):
            continue
        files.append({'name': name, 'size': str(item.get('size') or '')[:24],
                      'length': str(item.get('length') or '')[:24],
                      'source': str(item.get('source') or '')[:20]})
        if len(files) >= 140:
            break
    meta = doc.get('metadata') or {}
    return {'identifier': identifier, 'title': str(meta.get('title') or '')[:220],
            'files': files, 'detail': 'https://archive.org/details/' + identifier,
            'thumbnailUrl': 'https://archive.org/services/img/' + identifier}


def archive_search_metadata(query):
    # Metadata search results only; clips are never automatically linked.
    if not isinstance(query, str) or not 3 <= len(query.strip()) <= 100 or any(ord(c) < 32 for c in query):
        raise ValueError('Busca: informe entre 3 e 100 caracteres')
    from urllib.parse import urlencode
    terms = re.findall(r'[A-Za-z0-9À-ÿ]+', query)[:9]
    if not terms:
        raise ValueError('Busca sem termos reconhecidos')
    # Terms quoted to prevent arbitrary Archive query operators.
    q = ' AND '.join('title:"' + t + '"' for t in terms[:2]) + ' AND mediatype:movies'
    url = 'https://archive.org/advancedsearch.php?' + urlencode({'q': q, 'output': 'json', 'rows': 12,
                                 'fl[]': ['identifier', 'title', 'publicdate'], 'sort[]': 'publicdate desc'}, doseq=True)
    req = urllib.request.Request(url, headers={'User-Agent': 'JOJOLibrary-Metadata/1.0', 'Accept': 'application/json'})
    with urllib.request.urlopen(req, timeout=8) as response:
        raw = response.read(500_001)
    if len(raw) > 500_000:
        raise ValueError('Busca Archive acima do limite')
    doc = json.loads(raw.decode('utf-8'))
    result = []
    for it in (doc.get('response', {}).get('docs') or [])[:12]:
        identifier = str(it.get('identifier') or '')
        if _ARCHIVE_ID.fullmatch(identifier) and '..' not in identifier:
            result.append({'identifier': identifier, 'title': str(it.get('title') or identifier)[:160]})
    return {'items': result}


class Handler(BaseHTTPRequestHandler):
    server_version = 'JOJO-Control'
    sys_version = ''

    def setup(self):
        super().setup()
        self.connection.settimeout(8)

    def log_message(self, fmt, *args):
        # No user-submitted material, passwords, headers or query strings in logs.
        pass

    def client_ip(self):
        peer=self.client_address[0]
        if os.environ.get('JOJO_TRUST_LOCAL_PROXY')=='1' and ipaddress.ip_address(peer).is_loopback:
            forwarded=self.headers.get('X-Forwarded-For','').split(',')[-1].strip()
            try:return str(ipaddress.ip_address(forwarded))
            except ValueError:pass
        return peer

    def read_authorized(self, admin=True):
        auth=self.headers.get('Authorization','')
        if not auth.startswith('Bearer '):return False
        token=auth[7:]
        if token.startswith('js1_'):return verify_session(token)
        if not token.startswith('jm1_'):return False
        import jojo_chat
        if admin:return jojo_chat.is_admin(token)
        try:
            db=jojo_chat.connect()
            try:return bool(jojo_chat.session(db,token,int(time.time())))
            finally:db.close()
        except (OSError,ValueError,sqlite3.Error):return False

    def origin_ok(self):
        return self.headers.get('Origin', '').rstrip('/') in ORIGINS

    def respond(self, code, payload):
        data = json.dumps(payload, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store, private')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'no-referrer')
        if self.origin_ok():
            self.send_header('Access-Control-Allow-Origin', self.headers.get('Origin', '').rstrip('/'))
            self.send_header('Vary', 'Origin')
            self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
            self.send_header('Access-Control-Max-Age', '300')
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self):
        route=urlsplit(self.path).path
        if route in {'/api/jojo-monitor/'+x for x in ('archive/item','archive/search','review/metadata','review/state','links/status','candidates','report','ppvs/resolved','ppvs/status','sync/status','status','event-edits','sources')}:
            return self.respond(200 if self.origin_ok() else 403,{})
        # JOJO_PRIVATE_CHAT_V1
        if self.path == "/api/jojo-monitor/live/chat":
            return self.respond(200 if self.origin_ok() else 403, {})
        if self.path not in ('/api/jojo-monitor/request', '/api/jojo-monitor/approve', '/api/jojo-monitor/sync/request', '/api/jojo-monitor/links/request', '/api/jojo-monitor/review/action', '/api/jojo-monitor/event/edit', '/api/jojo-monitor/ppvs/request', '/api/jojo-monitor/links/resolve', '/api/jojo-monitor/review/metadata', '/api/jojo-monitor/ppvs/resolve', '/api/jojo-monitor/auth/session', '/api/jojo-monitor/auth/logout', '/api/jojo-monitor/ppvs/create', '/api/jojo-monitor/events/create', '/api/jojo-monitor/thumbnails/fill', '/api/jojo-monitor/thumbnails/upload', '/api/jojo-monitor/sources/add', '/api/jojo-monitor/sources/manage') or not self.origin_ok():
            return self.respond(403, {'message': 'Origem não autorizada'})
        self.respond(200, {})

    def do_GET(self):
        route=urlsplit(self.path).path
        # Only read-only paths may execute independently. Archive throttle and
        # sync/status mutate state and stay in the serialized legacy lane.
        if route in {'/api/jojo-monitor/'+x for x in ('approved','event-edits','trusted-sources','review/state','review/metadata','candidates','report','ppvs/status','ppvs/resolved','links/status','status','sources')}:
            return self._get_legacy()
        with lane(DIR,'admin'):return self._get_legacy()

    def _get_legacy(self):
        route=urlsplit(self.path).path
        private={'/api/jojo-monitor/'+x for x in ('archive/item','archive/search','review/metadata','review/state','links/status','candidates','report','ppvs/resolved','ppvs/status','sync/status','status')}
        if route in private and not self.read_authorized():return self.respond(403,{'message':'Sessão administrativa necessária'})
        if self.path.startswith('/api/jojo-monitor/archive/item?') or self.path.startswith('/api/jojo-monitor/archive/search?'):
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            # Keep a cooldown per IP to protect the small Oracle API service.
            now = time.monotonic()
            old = getattr(self.server, 'last_archive_lookup', {})
            old = {ip: t for ip, t in old.items() if now - t < 8}
            ip = self.client_ip()
            if now - old.get(ip, -100) < 1.5:
                return self.respond(429, {'message': 'Aguarde um instante para consultar o Archive novamente.'})
            old[ip] = now
            self.server.last_archive_lookup = old
            from urllib.parse import parse_qs
            parts = urlsplit(self.path)
            qs = parse_qs(parts.query)
            try:
                if parts.path == '/api/jojo-monitor/archive/item' and set(qs) == {'identifier'}:
                    return self.respond(200, archive_item_metadata(qs['identifier'][0]))
                if parts.path == '/api/jojo-monitor/archive/search' and set(qs) == {'query'}:
                    return self.respond(200, archive_search_metadata(qs['query'][0]))
                return self.respond(400, {'message': 'Parâmetros inválidos'})
            except (ValueError, TypeError):
                return self.respond(400, {'message': 'Identificador ou consulta Archive inválidos'})
            except (urllib.error.HTTPError, urllib.error.URLError, OSError, KeyError, json.JSONDecodeError):
                return self.respond(503, {'message': 'Internet Archive não respondeu à consulta de metadados'})
        if route == '/api/jojo-monitor/sources':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            code, data = monitor_sources_payload()
            return self.respond(code, data)
        if route == '/api/jojo-monitor/trusted-sources':
            from contextlib import closing
            from jojo_chat import DB as community_db
            from jojo_sources40 import public
            try:
                with closing(sqlite3.connect(community_db.resolve().as_uri()+'?mode=ro',uri=True,timeout=5)) as q:
                    return self.respond(200,public(q))
            except (OSError,sqlite3.Error):
                return self.respond(503,{'message':'Catálogo de fontes temporariamente indisponível'})
        if self.path == '/api/jojo-monitor/event-edits':
            # Public read-only overlay, as with /approved. Master Key is required to edit.
            try:
                return self.respond(200, editor_entries())
            except (OSError, ValueError):
                return self.respond(503, {'message': 'Edições temporariamente indisponíveis'})
        if self.path == '/api/jojo-monitor/review/metadata':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem nao autorizada'})
            return self.respond(200, review_metadata())
        if self.path == '/api/jojo-monitor/review/state':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            return self.respond(200, review_state())
        if self.path == '/api/jojo-monitor/ppvs/resolved':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem nao autorizada'})
            return self.respond(200, ppv_resolutions())
        if self.path == '/api/jojo-monitor/ppvs/status':
            if not self.origin_ok():
                return self.respond(403,{'message':'Origem não autorizada'})
            return self.respond(200,ppv_audit_status(now_ms()))
        if self.path == '/api/jojo-monitor/links/status':
            if not self.origin_ok():
                return self.respond(403,{'message':'Origem não autorizada'})
            return self.respond(200,health_status(now_ms()))
        if self.path == '/api/jojo-monitor/sync/status':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            return self.respond(200, sync_status(now_ms()))
        if self.path == '/api/jojo-monitor/candidates':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                raw = read_json(CANDIDATES_FILE, {'candidates': []})
                if not isinstance(raw, dict) or CANDIDATES_FILE.stat().st_size > 6_000_000:
                    raise ValueError('Arquivo indisponível')
                entries = raw.get('candidates', [])
                if not isinstance(entries, list):
                    raise ValueError('Formato inválido')
                safe = []
                for item in entries:
                    if not isinstance(item, dict):
                        continue
                    # Fonte removida do AutoMatch: descartar candidatos exclusivos,
                    # preservando os que tambem pertencem a outros perfis.
                    group = 'okru-group-57754900103204'
                    origins = item.get('sourceProfiles') or ([item.get('origin')] if item.get('origin') else [])
                    origins = [str(x) for x in origins if x]
                    if (str(item.get('origin') or '') == group or group in origins) and not any(x != group for x in origins) and not item.get('submittedForReview'):
                        continue
                    vid = str(item.get('videoId', ''))
                    platform = platform_of(item)
                    if not valid_source(platform, vid):
                        continue
                    title = str(item.get('title', ''))[:220]
                    image = str(item.get('thumbnailUrl', ''))[:700]
                    if not image.startswith('https://'):
                        image = ''
                    safe.append({'videoId': vid, 'platform': platform,
                                 'sourceKey': platform + ':' + vid, 'url': canonical_url(platform, vid),
                                 'title': title, 'duration': str(item.get('duration', ''))[:25],
                                 'publishedAt': str(item.get('publishedAt', ''))[:40],
                                 'lastSeenAt': str(item.get('lastSeenAt', ''))[:40],
                                 'firstSeenAt': str(item.get('firstSeenAt', ''))[:40],
                                 'thumbnailUrl': image,
                                 'review': str(item.get('review', 'pendente'))[:25],
                                 'sourceProfiles': [str(x)[:70] for x in origins if x != group][:10],
                                 'possibleEventIds': [str(x)[:180] for x in (item.get('possibleEventIds') or [])[:8]]})
                approvals = read_json(APPROVAL_FILE, {'approved': []}).get('approved', [])
                used = {(platform_of(x), str(x.get('videoId', ''))) for x in approvals if isinstance(x, dict)}
                safe = [x for x in safe if (x['platform'], x['videoId']) not in used]
                # Take the freshest observations, not the last 150 by ID/platform.
                safe.sort(key=lambda x: (x.get('lastSeenAt') or x.get('firstSeenAt') or x.get('publishedAt') or '',
                                         x.get('videoId') or ''), reverse=True)
                now = now_ms()
                st = load_state(now)
                used_links = int(st.get('reviewCount', 0) or 0) if st.get('reviewDay') == day_brazil(now) else 0
                return self.respond(200, {'candidates': safe, 'total': len(safe),
                                          'manualReviewRequired': True,
                                          'linksDailyLimit': LINK_DAILY_LIMIT,
                                          'linksUsedToday': used_links,
                                          'linksRemainingToday': max(0, LINK_DAILY_LIMIT - used_links)})
            except (OSError, TypeError, ValueError, json.JSONDecodeError):
                return self.respond(503, {'message': 'Candidatos locais indisponíveis'})
        if self.path == '/api/jojo-monitor/approved':
            # Public machine-readable queue contains only approved IDs, never secrets.
            try:
                rows = read_json(APPROVAL_FILE, {'approved': []}).get('approved', [])
                thumbs = candidate_thumbs()
                approved = []
                for x in rows:
                    if not isinstance(x, dict) or not valid_source(platform_of(x), str(x.get('videoId', ''))):
                        continue
                    row = {'videoId': str(x['videoId']), 'platform': platform_of(x),
                           'eventId': str(x['eventId']), 'approvedAt': str(x.get('approvedAt', ''))}
                    if platform_of(x)=='archive':
                        link=str(x.get('url') or '')
                        if not valid_archive_url(link, str(x['videoId'])):continue
                        row['url']=link
                    img = str(x.get('thumbnailUrl') or '') or thumbs.get((platform_of(x), str(x['videoId'])), '')
                    if img.startswith('https://'):
                        row['thumbnailUrl'] = img[:700]
                    approved.append(row)
                return self.respond(200, {'schemaVersion': 1, 'approved': approved[-5000:]})
            except (OSError, TypeError, ValueError, KeyError):
                return self.respond(503, {'message': 'Fila indisponível'})
        if self.path == '/api/jojo-monitor/report':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                # The public endpoint intentionally exposes ONLY non-sensitive
                # monitor metadata. Never expose session, candidates or link health.
                if MONITOR_REPORT.stat().st_size > 2_000_000:
                    raise ValueError('Relatório acima do limite')
                report = read_json(MONITOR_REPORT, None)
                if not isinstance(report, dict):
                    raise ValueError('Relatório inválido')
                profiles = []
                for item in (report.get('profiles') or [])[:30]:
                    if not isinstance(item, dict):
                        continue
                    profiles.append({key: item.get(key) for key in ('id', 'label', 'url', 'state', 'found')})
                counts = report.get('counts') if isinstance(report.get('counts'), dict) else {}
                safe_counts = {key: counts.get(key, 0) for key in
                               ('profilesConfigured', 'profilesReadable', 'candidatesPendingReview',
                                'linksUnavailable', 'newCandidates')}
                return self.respond(200, {'checkedAt': report.get('checkedAt'),
                                          'profiles': profiles, 'counts': safe_counts,
                                          'origin': 'oracle', 'publishMode': 'dry-run',
                                          'phase': report.get('phase'), 'attempt': monitor_attempt()})
            except (OSError, ValueError, TypeError, json.JSONDecodeError):
                return self.respond(503, {'message': 'Relatório local indisponível'})
        if self.path != '/api/jojo-monitor/status':
            return self.respond(404, {'message': 'Rota não encontrada'})
        if not self.origin_ok():
            return self.respond(403, {'message': 'Origem não autorizada'})
        now = now_ms()
        self.respond(200, status_payload(load_state(now), now))

    def do_POST(self):
        with lane(DIR,'community' if self.path=='/api/jojo-monitor/live/chat' else 'admin'):
            return self._post_legacy()

    def _post_legacy(self):
        # JOJO_PRIVATE_CHAT_V1
        if self.path == "/api/jojo-monitor/live/chat":
            import jojo_chat
            return jojo_chat.handle(self)
        if self.path == '/api/jojo-monitor/thumbnails/upload':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 2_800_000 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, UnicodeError):
                return self.respond(400, {'message': 'Imagem inválida'})
            code, result = upload_thumbnail(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path == '/api/jojo-monitor/sources/add':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 2200 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            code, result = register_monitor_source(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path == '/api/jojo-monitor/sources/manage':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 2200 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido de fonte inválido'})
            code, result = manage_monitor_source(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path in ('/api/jojo-monitor/auth/session', '/api/jojo-monitor/auth/logout'):
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 512 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                data = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(data, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            now = int(time.time())
            if self.path.endswith('/logout'):
                token = data.get('token', '')
                if isinstance(token, str) and re.fullmatch(r'js1_[A-Za-z0-9_-]{40,90}', token):
                    records = _session_records(now)
                    records.pop(_session_digest(token), None)
                    write_json(ADMIN_SESSIONS_FILE, {'schemaVersion': 1, 'sessions': records})
                return self.respond(200, {'message': 'Sessão encerrada'})
            secret = data.get('key', '')
            if not isinstance(secret, str) or not 1 <= len(secret) <= 128 or secret.startswith('js1_'):
                return self.respond(400, {'message': 'Master Key inválida'})
            state = load_state(now)
            failures = state.get('failed', [])
            ip = self.client_ip()
            if len(failures) >= MAX_GLOBAL_FAILURES or sum(x.get('ip') == ip for x in failures) >= MAX_IP_FAILURES:
                return self.respond(429, {'message': 'Muitas tentativas. Aguarde alguns minutos'})
            if not verify_master(secret):
                failures.append({'at': now, 'ip': ip})
                state['failed'] = failures
                write_json(STATE_FILE, state)
                return self.respond(401, {'message': 'Master Key incorreta'})
            state['failed'] = []
            write_json(STATE_FILE, state)
            token = 'js1_' + secrets.token_urlsafe(36)
            expiry = now + ADMIN_SESSION_TTL
            sessions = _session_records(now)
            sessions[_session_digest(token)] = {'createdAt': now, 'expiresAt': expiry,
                'passwordVersion': _password_version()}
            # Avoid unlimited accumulation on active accounts.
            if len(sessions) > 48:
                sessions = dict(sorted(sessions.items(), key=lambda x: x[1]['createdAt'])[-48:])
            write_json(ADMIN_SESSIONS_FILE, {'schemaVersion': 1, 'sessions': sessions})
            return self.respond(200, {'sessionToken': token, 'expiresAt': expiry * 1000,
                                      'message': 'Master Key autenticada nesta sessão'})
        if self.path in ('/api/jojo-monitor/links/resolve', '/api/jojo-monitor/review/metadata', '/api/jojo-monitor/ppvs/resolve'):
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem nao autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 2200 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido invalido'})
            if self.path.endswith('/links/resolve'):
                code, result = change_health_resolution(now_ms(), body, self.client_ip())
            elif self.path.endswith('/ppvs/resolve'):
                code, result = change_ppv_resolution(now_ms(), body, self.client_ip())
            else:
                code, result = change_review_metadata(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path == '/api/jojo-monitor/events/create':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 12000 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            code, result = create_review_event(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path == '/api/jojo-monitor/ppvs/create':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 10000 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            code, result = create_missing_ppv(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path == '/api/jojo-monitor/thumbnails/fill':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 60000 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            code, result = fill_thumbnails(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path == '/api/jojo-monitor/event/edit':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 35000 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            status, result = edit_event(now_ms(), body, self.client_ip())
            return self.respond(status, result)
        if self.path == '/api/jojo-monitor/review/action':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 48_000 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, UnicodeError, TypeError, AttributeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            ip = self.client_ip()
            status, payload = change_review_state(now_ms(), body, ip)
            return self.respond(status, payload)
        if self.path == '/api/jojo-monitor/ppvs/request':
            if not self.origin_ok():
                return self.respond(403,{'message':'Origem não autorizada'})
            try:
                size=int(self.headers.get('Content-Length','-1'))
                if not 1<=size<=512 or self.headers.get('Content-Type','').split(';')[0].strip().lower()!='application/json':
                    raise ValueError()
                data=json.loads(self.rfile.read(size).decode('utf-8'))
                key=data.get('key')
                if not isinstance(key,str) or not 1<=len(key)<=128:raise ValueError()
            except (ValueError,TypeError,AttributeError,UnicodeError):
                return self.respond(400,{'message':'Pedido inválido'})
            now=now_ms()
            state=load_state(now)
            attempts=state.get('failed',[])
            if (len(attempts)>=MAX_GLOBAL_FAILURES or sum(x.get('ip')==self.client_ip() for x in attempts)>=MAX_IP_FAILURES) and not verified_admin_session(key):
                return self.respond(429,{'message':'Muitas tentativas; aguarde 15 minutos.'})
            if not verify(key):
                attempts.append({'at':now,'ip':self.client_ip()})
                state['failed']=attempts
                write_json(STATE_FILE,state)
                return self.respond(401,{'message':'Master Key incorreta'})
            state['failed']=[]
            write_json(STATE_FILE,state)
            code,payload=ppv_audit_dispatch(now)
            return self.respond(code,payload)
        if self.path == '/api/jojo-monitor/links/request':
            if not self.origin_ok():
                return self.respond(403,{'message':'Origem não autorizada'})
            try:
                length=int(self.headers.get('Content-Length','-1'))
                if not 1<=length<=512 or self.headers.get('Content-Type','').split(';')[0].strip().lower()!='application/json':
                    raise ValueError()
                obj=json.loads(self.rfile.read(length).decode('utf-8'))
                key=obj.get('key','')
                if not isinstance(key,str) or not 1<=len(key)<=128:
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400,{'message':'Pedido inválido'})
            code,payload=health_request(now_ms(),key,self.client_ip())
            return self.respond(code,payload)
        if self.path == '/api/jojo-monitor/sync/request':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 512 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                key = body.get('key', '')
                if not isinstance(key, str) or not 1 <= len(key) <= 128:
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            now = now_ms()
            state = load_state(now)
            # Existing global failed-attempt protection, shared with other Master Key requests.
            fails = state.get('failed', [])
            if len(fails) >= MAX_GLOBAL_FAILURES and not verified_admin_session(key):
                return self.respond(429, {'message': 'Muitas tentativas. Aguarde 15 minutos.'})
            if not verify(key):
                if key.startswith(('jm1_','js1_')):
                    return self.respond(401, {'message': 'Sessão administrativa expirada. Autentique-se novamente.'})
                fails.append({'at': now, 'ip': self.client_ip()})
                state['failed'] = fails
                write_json(STATE_FILE, state)
                return self.respond(401, {'message': 'Master Key incorreta'})
            state['failed'] = []
            write_json(STATE_FILE, state)
            code, payload = sync_dispatch(now)
            return self.respond(code, payload)
        if self.path == '/api/jojo-monitor/approve':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
            except ValueError:
                length = -1
            if not (1 <= length <= 1500) or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                return self.respond(400, {'message': 'Pedido inválido'})
            try:
                obj = json.loads(self.rfile.read(length).decode('utf-8'))
                key = obj.get('key', '')
                video_id = str(obj.get('videoId', ''))
                platform = str(obj.get('platform') or 'okru').lower()
                event_id = str(obj.get('eventId', ''))
                consent = obj.get('rightsConfirmed') is True
                manual_url = str(obj.get('manualUrl', '') or '')
                manual_thumb = str(obj.get('thumbnailUrl', '') or '')
                if not isinstance(key, str) or not 1 <= len(key) <= 128:
                    raise ValueError('Chave inválida')
                if not valid_source(platform, video_id):
                    raise ValueError('Vídeo inválido')
                if platform == 'archive' and not valid_archive_url(manual_url, video_id):
                    raise ValueError('URL do Internet Archive inválida ou não corresponde ao identificador')
                if not re.fullmatch(r'[A-Za-z0-9:_-]{8,180}', event_id) or not consent:
                    raise ValueError('Confirmação necessária')
            except (ValueError, TypeError, KeyError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Dados ou confirmação inválidos'})
            now = now_ms()
            state = load_state(now)
            ip = self.client_ip()
            fails = state.get('failed', [])
            if (sum(f.get('ip') == ip for f in fails) >= MAX_IP_FAILURES or len(fails) >= MAX_GLOBAL_FAILURES) and not verified_admin_session(key):
                return self.respond(429, {'message': 'Muitas tentativas. Tente novamente em 15 minutos.'})
            if not verify(key):
                fails.append({'at': now, 'ip': ip})
                state['failed'] = fails
                write_json(STATE_FILE, state)
                return self.respond(401, {'message': 'Master Key incorreta'})
            if state.get('reviewDay') != day_brazil(now):
                state['reviewDay'], state['reviewCount'] = day_brazil(now), 0
            try:
                existing_approvals=read_json(APPROVAL_FILE, {'approved': []}).get('approved', [])
                todays=sum(1 for a in existing_approvals if isinstance(a,dict) and approval_day(a.get('approvedAt'))==day_brazil(now))
                state['reviewCount']=max(todays,int(state.get('reviewCount',0)))
            except (OSError, ValueError, TypeError, AttributeError):
                return self.respond(503, {'message':'Não foi possível conferir a cota de aprovações'})
            if int(state.get('reviewCount', 0)) >= LINK_DAILY_LIMIT:
                return self.respond(429, {'message': 'Limite de 60 vinculações de vídeos por dia'})
            try:
                candidates = read_json(CANDIDATES_FILE, {'candidates': []}).get('candidates', [])
                from jojo_garimpo1922 import possible_part
                if any(platform_of(c) == platform and str(c.get('videoId', '')) == video_id and possible_part(c) for c in candidates if isinstance(c, dict)):
                    return self.respond(409, {'message': 'Possível parte de evento: use o editor de fontes numeradas.'})
                if not any(platform_of(c) == platform and str(c.get('videoId', '')) == video_id
                           for c in candidates if isinstance(c, dict)):
                    # Archive candidates come from GitHub's metadata-only feed, not Oracle's OK.ru scan.
                    if platform != 'archive' and manual_url != canonical_url(platform, video_id):
                        return self.respond(404, {'message': 'Candidato não encontrado. Informe o link manual canônico do provedor.'})
                old = read_json(APPROVAL_FILE, {'approved': []})
                approved = old.get('approved', [])
                if not isinstance(approved, list):
                    raise ValueError('Fila inválida')
                duplicate = next((x for x in approved if isinstance(x, dict)
                                  and platform_of(x) == platform and str(x.get('videoId')) == video_id), None)
                if duplicate:
                    if str(duplicate.get('eventId') or '') == event_id:
                        return self.respond(200, {'message': 'Esta fonte já está vinculada a este evento; nenhuma duplicação foi criada.',
                                                  'alreadyApproved': True, 'eventId': event_id})
                    return self.respond(409, {'message': 'Esta fonte já tem aprovação registrada em outro evento',
                                              'alreadyApproved': True, 'eventId': duplicate.get('eventId')})
                # The editor keeps tombstones separately from the approval ledger.
                # Count only approvals still active on this exact event. Never erase
                # the ledger: daily quota, duplicate checks and history depend on it.
                edit = editor_entries()['events'].get(event_id, {})
                removed = edit.get('removed', [])
                if not isinstance(removed, list) or any(not isinstance(k, str) for k in removed):
                    raise ValueError('Remoções inválidas')
                removed = set(removed)
                active_keys = {platform_of(x) + '|' + str(x.get('videoId', ''))
                               for x in approved if isinstance(x, dict)
                               and x.get('eventId') == event_id
                               and valid_source(platform_of(x), str(x.get('videoId', '')))} - removed
                if platform + '|' + video_id in removed:
                    return self.respond(409, {'message': 'Fonte removida deste evento. Use o editor para restaurar.'})
                if len(active_keys) >= 5:
                    return self.respond(409, {'message': 'Limite de 5 fontes aprovadas ativas por evento'})
                record = {'eventId': event_id, 'videoId': video_id, 'platform': platform,
                          'approvedAt': iso_utc(now)}
                if platform == 'archive':
                    record['url']=manual_url
                    record['thumbnailUrl']='https://archive.org/services/img/'+manual_url.split('/')[4]
                thumb = allowed_thumbnail(candidate_thumbs().get((platform, video_id))) or allowed_thumbnail(manual_thumb) or record.get('thumbnailUrl')
                if thumb:
                    record['thumbnailUrl'] = thumb
                approved.append(record)
                write_json(APPROVAL_FILE, {'schemaVersion': 1, 'approved': approved[-5000:]})
                from jojo_notes_sync21 import source_committed
                source_committed(event_id,now)
                state['reviewCount'] = int(state.get('reviewCount', 0)) + 1
                state['failed'] = []
                try:
                    write_json(STATE_FILE, state)
                except OSError:
                    # Approval is already durable; the next request recomputes the daily count.
                    pass
                return self.respond(202, {'message': 'Aprovação recebida. GitHub Actions publicará após validação.',
                                          'approvedAt': iso_utc(now)})
            except (OSError, TypeError, ValueError):
                return self.respond(503, {'message': 'Não foi possível registrar a aprovação'})
        if self.path != '/api/jojo-monitor/request':
            return self.respond(404, {'message': 'Rota não encontrada'})
        if not self.origin_ok():
            return self.respond(403, {'message': 'Origem não autorizada'})
        try:
            length = int(self.headers.get('Content-Length', '-1'))
        except ValueError:
            length = -1
        if not (1 <= length <= 512) or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
            return self.respond(400, {'message': 'Pedido inválido'})
        try:
            obj = json.loads(self.rfile.read(length).decode('utf-8'))
            secret = obj.get('key', '')
            if not isinstance(secret, str) or not (1 <= len(secret) <= 128):
                raise ValueError()
        except (ValueError, UnicodeError, AttributeError, TypeError):
            return self.respond(400, {'message': 'Pedido inválido'})
        now = now_ms()
        state = load_state(now)
        # Remote address is always 127.0.0.1 behind Caddy. Caddy sanitizes XFF;
        # keep a global failure ceiling as defense against forged or varied IPs.
        ip = self.client_ip()
        fails = state.get('failed', [])
        ip_fails = sum(f.get('ip') == ip for f in fails)
        if (ip_fails >= MAX_IP_FAILURES or len(fails) >= MAX_GLOBAL_FAILURES) and not verified_admin_session(secret):
            return self.respond(429, {'message': 'Muitas tentativas. Tente novamente em 15 minutos.'})
        if not verify(secret):
            fails.append({'at': now, 'ip': ip})
            state['failed'] = fails
            write_json(STATE_FILE, state)
            return self.respond(401, {'message': 'Chave incorreta'})
        current = status_payload(state, now)
        if current['running'] or current['queued']:
            return self.respond(409, {'message': 'Já existe uma verificação em andamento ou na fila'})
        if current['remainingToday'] == 0:
            return self.respond(429, {'message': 'Limite de 3 atualizações manuais atingido hoje'})
        if current['cooldownSeconds']:
            return self.respond(429, {'message': 'Aguarde o intervalo entre solicitações',
                                      'retryAfterSeconds': current['cooldownSeconds']})
        try:
            fd = os.open(str(TRIGGER_FILE), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            with os.fdopen(fd, 'w') as out:
                out.write(iso_utc(now) + '\n')
        except FileExistsError:
            return self.respond(409, {'message': 'Verificação já solicitada'})
        except OSError:
            return self.respond(503, {'message': 'Não foi possível agendar o monitor'})
        state['day'] = day_brazil(now)
        state['count'] = int(state.get('count', 0) or 0) + 1
        state['lastAt'] = now
        state['failed'] = []
        write_json(STATE_FILE, state)
        self.respond(202, {'message': 'Solicitação aceita. Monitor será iniciado pela Oracle.',
                           'usedToday': state['count'], 'dailyLimit': DAILY_LIMIT})


def main():
    if not PASSWORD_FILE.is_file():
        raise SystemExit('Configure a chave privada com set_password.py antes de iniciar a API.')
    if not ORIGINS or any(not origin.startswith('https://') for origin in ORIGINS):
        raise SystemExit('JOJO_ALLOWED_ORIGIN deve usar HTTPS.')
    server=BoundedHTTPServer if os.environ.get("JOJO_API_CONCURRENT","0")=="1" else HTTPServer
    server((HOST, PORT), Handler).serve_forever(poll_interval=0.5)


if __name__ == '__main__':
    main())


def review_state():
    raw = read_json(REVIEW_FILE, {})
    if not isinstance(raw, dict):
        raw = {}
    trash = raw.get('trash') if isinstance(raw.get('trash'), dict) else {}
    purged = raw.get('purged') if isinstance(raw.get('purged'), list) else []
    safe_trash = {}
    for key, value in trash.items():
        if REVIEW_KEY_PATTERN.fullmatch(key) and isinstance(value, dict):
            safe_trash[key] = {
                't': str(value.get('t', ''))[:160],
                'd': str(value.get('d', ''))[:25],
                'ts': int(value.get('ts', 0) or 0),
                'th': str(value.get('th', ''))[:700] if str(value.get('th', '')).startswith('https://') else ''
            }
    safe_purged = list(dict.fromkeys(k for k in purged if isinstance(k, str) and REVIEW_KEY_PATTERN.fullmatch(k)))
    return {'schemaVersion': 1, 'trash': safe_trash, 'purged': safe_purged, 'shared': True}


def change_review_state(now, body, ip):
    key = body.get('key', '')
    if not isinstance(key, str) or not 1 <= len(key) <= 128:
        return 400, {'message': 'Master Key inválida'}
    st = load_state(now)
    failures = st.get('failed', [])
    if (len(failures) >= MAX_GLOBAL_FAILURES or sum(x.get('ip') == ip for x in failures) >= MAX_IP_FAILURES) and not verified_admin_session(key):
        return 429, {'message': 'Muitas tentativas; aguarde alguns minutos'}
    if not verify(key):
        failures.append({'at': now, 'ip': ip})
        st['failed'] = failures
        write_json(STATE_FILE, st)
        return 401, {'message': 'Master Key incorreta'}
    st['failed'] = []
    write_json(STATE_FILE, st)
    action = str(body.get('action', ''))
    if action not in ('trash', 'restore', 'purge', 'restore_all', 'empty_trash', 'restore_purged', 'import'):
        return 400, {'message': 'Ação inválida'}
    items = body.get('items', [])
    if not isinstance(items, list) or len(items) > 250:
        return 400, {'message': 'Lote inválido (máximo 250)'}
    current = review_state()
    trash, purged = current['trash'], set(current['purged'])
    if action in ('trash', 'restore', 'purge', 'import'):
        for item in items:
            if not isinstance(item, dict):
                continue
            k = str(item.get('key', ''))
            if not REVIEW_KEY_PATTERN.fullmatch(k):
                continue
            if action in ('trash', 'import'):
                if k not in purged:
                    trash[k] = {
                        't': str(item.get('t', ''))[:160],
                        'd': str(item.get('d', ''))[:25],
                        'th': str(item.get('th', ''))[:700] if str(item.get('th', '')).startswith('https://') else '',
                        'ts': int(now * 1000),
                    }
            elif action == 'restore':
                trash.pop(k, None)
                purged.discard(k)
            else:
                trash.pop(k, None)
                purged.add(k)
    elif action == 'restore_all':
        trash.clear()
    elif action == 'empty_trash':
        purged.update(trash.keys())
        trash.clear()
    elif action == 'restore_purged':
        purged.clear()
    current = {'schemaVersion': 1, 'trash': trash, 'purged': sorted(purged)}
    try:
        write_json(REVIEW_FILE, current)
        current['shared'] = True
        return 200, current
    except OSError:
        return 503, {'message': 'Não foi possível salvar revisão na Oracle'}


def now_ms():
    return int(time.time())


def iso_utc(epoch):
    return dt.datetime.fromtimestamp(epoch, dt.timezone.utc).isoformat().replace('+00:00', 'Z')


def approval_day(value):
    try:return day_brazil(dt.datetime.strptime(str(value),'%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=dt.timezone.utc).timestamp())
    except ValueError:return ''

def day_brazil(epoch):
    return dt.datetime.fromtimestamp(epoch, BR_TZ).date().isoformat()


def read_json(path, fallback):
    try:
        with path.open('r', encoding='utf-8') as f:
            return json.load(f)
    except FileNotFoundError:
        return fallback


def write_json(path, data):
    # Atomic private update: 0600 and same filesystem.
    fd, tmp = tempfile.mkstemp(prefix=path.name+'.', suffix='.tmp', dir=str(path.parent))
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False)
            f.write('\n'); f.flush(); os.fsync(f.fileno())
        os.replace(tmp, str(path))
    finally:
        if os.path.exists(tmp):os.unlink(tmp)


def load_state(now):
    raw = read_json(STATE_FILE, {})
    day = day_brazil(now)
    if raw.get('day') != day:
        raw['day'], raw['count'] = day, 0
    raw['failed'] = [f for f in raw.get('failed', [])
                     if isinstance(f, dict) and now - int(f.get('at', 0)) < LOCK_SECONDS]
    return raw


def running():
    try:
        value = subprocess.check_output(
            ['/bin/systemctl', 'show', '-p', 'ActiveState', '--value', 'jojo-okru-docker.service'],
            stderr=subprocess.DEVNULL, timeout=2).decode().strip()
        return value in ('active', 'activating', 'reloading')
    except (OSError, subprocess.SubprocessError):
        # Fail closed if systemd cannot be queried.
        return True


def _password_version():
    try:
        return hashlib.sha256(PASSWORD_FILE.read_bytes()).hexdigest()
    except OSError:
        return ''


def _session_digest(token):
    return hashlib.sha256(token.encode('ascii')).hexdigest()


def _session_records(now):
    try:
        raw = read_json(ADMIN_SESSIONS_FILE, {'sessions': {}})
        items = raw.get('sessions', {}) if isinstance(raw, dict) else {}
        if not isinstance(items, dict):
            return {}
        version = _password_version()
        return {key: value for key, value in items.items()
                if isinstance(value, dict) and int(value.get('expiresAt', 0)) > now
                and int(value.get('createdAt', 0)) + ADMIN_SESSION_ABSOLUTE_MAX > now
                and value.get('passwordVersion') == version}
    except (OSError, ValueError, TypeError):
        return {}


def verify_session(token):
    if not isinstance(token, str) or not re.fullmatch(r'js1_[A-Za-z0-9_-]{40,90}', token):
        return False
    item = _session_records(int(time.time())).get(_session_digest(token))
    return bool(item)


def monitor_attempt():
    try:
        data=read_json(MONITOR_REPORT.with_name('monitor_attempt.json'), {})
        if not isinstance(data, dict): return {}
        return {k:str(data.get(k,''))[:80] for k in ('state','at','errorType')}
    except (OSError,ValueError,TypeError): return {}


def verified_admin_session(secret):
    return isinstance(secret,str) and secret.startswith(('jm1_','js1_')) and verify(secret)

def verify(secret):
    if not isinstance(secret, str):
        return False
    if secret.startswith('jm1_'):
        import jojo_chat
        return jojo_chat.is_admin(secret)
    if secret.startswith('js1_'):
        return verify_session(secret)
    return verify_master(secret)


def verify_master(secret):
    try:
        creds = read_json(PASSWORD_FILE, {})
        salt = bytes.fromhex(creds['salt'])
        target = bytes.fromhex(creds['hash'])
        n = int(creds['iterations'])
        if not (150000 <= n <= 2000000):
            return False
        candidate = hashlib.pbkdf2_hmac('sha256', secret.encode('utf-8'), salt, n)
        return hmac.compare_digest(target, candidate)
    except (KeyError, ValueError, TypeError, UnicodeError, OSError):
        return False


def status_payload(state, now):
    last = int(state.get('lastAt', 0) or 0)
    remain = max(0, COOLDOWN - (now - last)) if last else 0
    active = running()
    queued = TRIGGER_FILE.exists()
    used = int(state.get('count', 0) or 0)
    return {'autoEveryHours': 2, 'dailyLimit': DAILY_LIMIT,
            'usedToday': used, 'remainingToday': max(0, DAILY_LIMIT - used),
            'cooldownSeconds': remain, 'running': active, 'queued': queued,
            'lastManualAt': iso_utc(last) if last else None,
            'canRequest': used < DAILY_LIMIT and not remain and not active and not queued}



def github_token():
    # Token is never included in API responses or server logs.
    try:
        return GITHUB_TOKEN_FILE.read_text(encoding='utf-8').strip()
    except OSError:
        return ''


def github_request(path, token, method='GET', body=None):
    url = 'https://api.github.com/repos/' + GITHUB_REPO + path
    headers = {'Accept': 'application/vnd.github+json', 'User-Agent': 'JOJO-Library-Sync/1',
               'X-GitHub-Api-Version': '2022-11-28', 'Authorization': 'Bearer ' + token}
    if body is not None:
        headers['Content-Type'] = 'application/json'
    request = urllib.request.Request(url, data=body, headers=headers, method=method)
    with urllib.request.urlopen(request, timeout=8) as response:
        data = response.read(300000)
        return response.status, json.loads(data.decode('utf-8')) if data else {}


def workflow_runs(token):
    _, data = github_request('/actions/workflows/' + GITHUB_WORKFLOW + '/runs?event=workflow_dispatch&per_page=12', token)
    return data.get('workflow_runs', []) if isinstance(data, dict) else []


def read_sync_state():
    raw = read_json(SYNC_FILE, {})
    return raw if isinstance(raw, dict) else {}


def sync_status(now, refresh=True):
    if not refresh or not SYNC_LOCK.acquire(False):
        return _sync_status(now, False)
    try:
        return _sync_status(now, True)
    finally:
        SYNC_LOCK.release()


def _sync_status(now, refresh):
    state = read_sync_state()
    phase = state.get('status', 'idle')
    token = github_token()
    if refresh and token and phase in ('queued', 'in_progress', 'dispatch_pending', 'confirmation_pending'):
        try:
            found = None
            for run in workflow_runs(token):
                if not isinstance(run, dict):
                    continue
                rid = int(run.get('id') or 0)
                if state.get('runId') and rid == int(state['runId']):
                    found = run
                    break
                # GitHub dispatch returns HTTP 204 without a run ID. The workflow
                # uses a unique run-name marker, so other simultaneous runs cannot
                # be mistaken for this administrator's request.
                if not state.get('runId') and state.get('requestId') and str(run.get('display_title') or '') == 'JOJO Sync ' + state['requestId']:
                    found = run
                    break
            if found:
                state['runId'] = int(found['id'])
                phase = str(found.get('status') or 'queued')
                if phase == 'completed':
                    phase = 'success' if found.get('conclusion') == 'success' else 'failure'
                    state['conclusion'] = str(found.get('conclusion') or 'unknown')[:40]
                    state['completedAt'] = iso_utc(now)
                else:
                    phase = 'in_progress' if phase == 'in_progress' else 'queued'
                state['status'] = phase
                state.pop('githubError',None)
                write_json(SYNC_FILE, state)
        except urllib.error.HTTPError as exc:
            state['githubError']=github_error(exc.code)
            write_json(SYNC_FILE,state)
        except (OSError, ValueError, TypeError, urllib.error.URLError, KeyError):
            state['githubError']='Falha na consulta ao status do GitHub.'
            write_json(SYNC_FILE,state)
    latest = int(state.get('requestedEpoch') or 0)
    if refresh and latest and now - latest > 1800 and state.get('status') in ('queued', 'in_progress'):
        # Do not report success or block manual dispatch forever if GitHub data is unavailable.
        state['status'] = 'unknown'
        write_json(SYNC_FILE, state)
    cooldown = max(0, SYNC_COOLDOWN - (now - latest)) if latest else 0
    return {'configured': bool(token), 'status': state.get('status', 'idle'),
            'cooldownSeconds': cooldown, 'runId': state.get('runId'),
            'requestedAt': state.get('requestedAt'), 'completedAt': state.get('completedAt'),
            'conclusion': state.get('conclusion'), 'autoEveryMinutes': 60,
            'canRequest': bool(token) and not cooldown and state.get('status') not in ('queued', 'in_progress', 'dispatch_pending', 'confirmation_pending'),
            'requestId':state.get('requestId'),
            'message': 'Token GitHub não configurado na Oracle' if not token else state.get('githubError','')}


def ppv_audit_status(now):
    """Daily official programme runs independently. Only manual requests use Master Key."""
    state=read_json(PPV_AUDIT_REQUEST_FILE,{})
    if not isinstance(state,dict):state={}
    last=int(state.get('requestedEpoch') or 0)
    cooldown=max(0,PPV_AUDIT_COOLDOWN-(now-last)) if last else 0
    return {'configured':bool(github_token()),'requestedAt':state.get('requestedAt'),
            'cooldownSeconds':cooldown,'canRequest':bool(github_token()) and not cooldown,
            'autoEveryHours':24,'lastResult':'solicitado' if last else 'ainda não solicitado'}


def ppv_audit_dispatch(now):
    token=github_token()
    if not token:return 503,{'message':'Token GitHub indisponível na Oracle.'}
    st=ppv_audit_status(now)
    if st['cooldownSeconds']:
        return 429,{'message':'Aguarde 10 minutos entre auditorias manuais.'}
    try:
        github_request('/actions/workflows/'+PPV_AUDIT_WORKFLOW+'/dispatches',token,
                       method='POST',body=json.dumps({'ref':'main'}).encode('utf-8'))
    except urllib.error.HTTPError as exc:
        if exc.code in (401,403):return 503,{'message':'Token sem permissão Actions: Read and write.'}
        if exc.code==404:return 503,{'message':'Workflow de auditoria não encontrado no branch main.'}
        return 503,{'message':'GitHub recusou auditoria (HTTP '+str(exc.code)+').' }
    except (OSError,ValueError,urllib.error.URLError):
        return 503,{'message':'Não foi possível solicitar a auditoria ao GitHub.'}
    st={'requestedEpoch':now,'requestedAt':iso_utc(now)}
    write_json(PPV_AUDIT_REQUEST_FILE,st)
    return 202,{'message':'Auditoria solicitada no GitHub. Os resultados serão publicados após conclusão; nenhum vídeo foi aprovado.','requestedAt':st['requestedAt']}


def github_error(code):
    reasons={401:'Autenticação recusada',403:'Permissão ou acesso recusado',404:'Workflow ou repositório indisponível',
             422:'O GitHub rejeitou o branch ou os parâmetros',429:'Limite de solicitações atingido'}
    return 'GitHub HTTP {} · {}'.format(code,reasons.get(code,'Resposta inesperada'))


def sync_dispatch(now):
    if not SYNC_LOCK.acquire(False):
        return 409,{'message':'Existe uma sincronização em andamento.'}
    try:
        return _sync_dispatch(now)
    finally:
        SYNC_LOCK.release()


def _sync_dispatch(now):
    token=github_token()
    if not token:
        return 503,{'message':'Configure o token GitHub na Oracle antes de sincronizar.'}
    state=read_sync_state()
    active=('queued','in_progress','dispatch_pending','confirmation_pending')
    if state.get('status') in active:
        _sync_status(now,True)
        state=read_sync_state()
        if state.get('status') in active:
            return 409,{'message':'Sincronização em andamento ou aguardando confirmação pelo GitHub.',
                        'requestId':state.get('requestId')}
    last=int(state.get('requestedEpoch') or 0)
    if last and now-last<SYNC_COOLDOWN:
        return 429,{'message':'Aguarde 2 minutos entre sincronizações.',
                    'retryAfterSeconds':SYNC_COOLDOWN-(now-last)}
    request_id=secrets.token_hex(10)
    state=dict(status='dispatch_pending',requestedEpoch=now,requestedAt=iso_utc(now),requestId=request_id,
               runId=None,completedAt=None,conclusion=None)
    write_json(SYNC_FILE,state)
    try:
        code,payload=github_request('/actions/workflows/'+GITHUB_WORKFLOW+'/dispatches',token,
                                    method='POST',body=json.dumps({'ref':'main','inputs':{'request_id':request_id}}).encode('utf-8'))
    except urllib.error.HTTPError as exc:
        state['status']='dispatch_rejected' if exc.code<500 else 'confirmation_pending'
        state['githubError']=github_error(exc.code)
        write_json(SYNC_FILE,state)
        return 503,{'message':state['githubError'],'githubStatus':exc.code,'requestId':request_id}
    except (OSError, ValueError, TypeError, urllib.error.URLError):
        code=0
        payload={}
    if code not in (200,202,204):
        state['status']='confirmation_pending'
        state['githubError']='Aceite não confirmado. A Oracle consultará o GitHub pelo ID antes de permitir outro disparo.'
        write_json(SYNC_FILE,state)
        return 503,{'message':state['githubError'],'requestId':request_id}
    run_id=payload.get('workflow_run_id') if isinstance(payload,dict) else None
    state.update(status='queued',runId=run_id if type(run_id) is int and run_id>0 else None)
    write_json(SYNC_FILE,state)
    return 202,{'message':'GitHub aceitou o disparo. A execução está na fila.',
                'requestedAt':state['requestedAt'],'requestId':request_id}


def health_running():
    try:
        value = subprocess.check_output(
            ['/bin/systemctl','show','-p','ActiveState','--value','jojo-link-health.service'],
            stderr=subprocess.DEVNULL, timeout=2).decode().strip()
        return value in ('active','activating','reloading')
    except (OSError,subprocess.SubprocessError):
        return False




def _authenticated_edit(now, body, ip):
    """Verifica Master Key e usa a mesma protecao contra tentativas dos demais edits."""
    key = body.get('key')
    if not isinstance(key, str) or not 1 <= len(key) <= 128:
        return 400, {'message': 'Master Key invalida'}
    st = load_state(now)
    fails = st.get('failed', [])
    if (len(fails) >= MAX_GLOBAL_FAILURES or sum(x.get('ip') == ip for x in fails) >= MAX_IP_FAILURES) and not verified_admin_session(key):
        return 429, {'message': 'Muitas tentativas; aguarde alguns minutos'}
    if not verify(key):
        fails.append({'at': now, 'ip': ip})
        st['failed'] = fails
        write_json(STATE_FILE, st)
        return 401, {'message': 'Master Key incorreta'}
    st['failed'] = []
    write_json(STATE_FILE, st)
    return None


def health_resolutions():
    data = read_json(HEALTH_RESOLUTIONS_FILE, {'schemaVersion': 1, 'resolved': {}})
    records = data.get('resolved', {}) if isinstance(data, dict) else {}
    if not isinstance(records, dict):
        records = {}
    valid = {k: v for k, v in records.items()
             if isinstance(k, str) and REVIEW_KEY_PATTERN.fullmatch(k)
             and isinstance(v, dict)}
    return {'schemaVersion': 1, 'resolved': valid}


def change_health_resolution(now, body, ip):
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    source = body.get('sourceKey', '')
    action = body.get('action', '')
    if not isinstance(source, str) or not REVIEW_KEY_PATTERN.fullmatch(source):
        return 400, {'message': 'Identificador da fonte invalido'}
    if action not in ('resolve', 'reopen'):
        return 400, {'message': 'Acao invalida'}
    data = health_resolutions()
    if action == 'resolve':
        if source not in data['resolved'] and len(data['resolved']) >= 2000:
            return 409, {'message': 'Limite de marcacoes administrativas atingido'}
        data['resolved'][source] = {'resolvedAt': iso_utc(now),
                                   'note': 'Resolvido manualmente (reproducao nao verificada pelo monitor)'}
    else:
        data['resolved'].pop(source, None)
    try:
        write_json(HEALTH_RESOLUTIONS_FILE, data)
        return 200, {'message': 'Marcado como arrumado (manualmente)' if action == 'resolve' else 'Alerta reaberto',
                     'sourceKey': source, 'resolved': action == 'resolve'}
    except OSError:
        return 503, {'message': 'Nao foi possivel salvar o estado na Oracle'}


def ppv_resolutions():
    data = read_json(PPV_RESOLUTIONS_FILE, {'schemaVersion': 1, 'resolved': {}})
    records = data.get('resolved', {}) if isinstance(data, dict) else {}
    if not isinstance(records, dict):
        records = {}
    valid = {k: v for k, v in records.items()
             if isinstance(k, str) and re.fullmatch(r'[a-z0-9]{2,12}\|\d{4}-\d{2}-\d{2}\|[a-f0-9]{8}', k)
             and isinstance(v, dict)}
    return {'schemaVersion': 1, 'resolved': valid}


def change_ppv_resolution(now, body, ip):
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    ref = body.get('referenceKey', '')
    action = body.get('action', '')
    if not isinstance(ref, str) or not re.fullmatch(r'[a-z0-9]{2,12}\|\d{4}-\d{2}-\d{2}\|[a-f0-9]{8}', ref):
        return 400, {'message': 'Referencia de PPV invalida'}
    if action not in ('resolve', 'reopen'):
        return 400, {'message': 'Acao invalida'}
    data = ppv_resolutions()
    if action == 'resolve':
        if ref not in data['resolved'] and len(data['resolved']) >= 5000:
            return 409, {'message': 'Limite de marcacoes atingido'}
        data['resolved'][ref] = {'resolvedAt': iso_utc(now),
                                 'note': 'Resolvido manualmente, sem verificacao de reproducao'}
    else:
        data['resolved'].pop(ref, None)
    try:
        write_json(PPV_RESOLUTIONS_FILE, data)
        return 200, {'message': 'PPV marcado como resolvido' if action == 'resolve' else 'PPV reaberto',
                     'referenceKey': ref, 'resolved': action == 'resolve'}
    except OSError:
        return 503, {'message': 'Falha ao salvar na Oracle'}


def review_metadata():
    data = read_json(REVIEW_METADATA_FILE, {'schemaVersion': 1, 'items': {}})
    records = data.get('items') if isinstance(data, dict) else {}
    if not isinstance(records, dict):
        records = {}
    return {'schemaVersion': 1, 'items': {
        k: v for k, v in records.items()
        if isinstance(k, str) and REVIEW_KEY_PATTERN.fullmatch(k) and isinstance(v, dict)
    }}


def change_review_metadata(now, body, ip):
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    source = body.get('sourceKey', '')
    if not isinstance(source, str) or not REVIEW_KEY_PATTERN.fullmatch(source):
        return 400, {'message': 'Fonte invalida'}
    title = body.get('title', '')
    if not isinstance(title, str) or not 1 <= len(title.strip()) <= 220 or any(ord(c) < 32 for c in title):
        return 400, {'message': 'Titulo invalido (1 a 220 caracteres)'}
    level = body.get('quality', 'extra')
    if level not in ('extra', 'best', 'classic'):
        return 400, {'message': 'Categoria de revisao invalida'}
    duration = body.get('duration', '')
    if not isinstance(duration, str) or (duration and not re.fullmatch(r'[0-9]{1,3}:[0-5][0-9](?::[0-5][0-9])?', duration)):
        return 400, {'message': 'Duracao invalida. Use MM:SS ou HH:MM:SS'}
    thumb = body.get('thumbnailUrl', '')
    if not isinstance(thumb, str) or (thumb and not allowed_thumbnail(thumb)):
        return 400, {'message': 'Miniatura HTTPS fora da lista de provedores permitidos'}
    data = review_metadata()
    if source not in data['items'] and len(data['items']) >= 2000:
        return 409, {'message': 'Limite de edicoes administrativas atingido'}
    item = {'title': title.strip(), 'quality': level, 'duration': duration,
            'thumbnailUrl': thumb, 'updatedAt': iso_utc(now)}
    data['items'][source] = item
    try:
        write_json(REVIEW_METADATA_FILE, data)
        return 200, {'message': 'Revisao editada na Oracle. Nao aprovou nem vinculou o video.',
                     'sourceKey': source, 'metadata': item}
    except OSError:
        return 503, {'message': 'Nao foi possivel gravar a revisao na Oracle'}

def health_status(now):
    raw = read_json(HEALTH_REPORT,{})
    if not isinstance(raw,dict):
        raw = {}
    state = load_state(now)
    last = int(state.get('healthLastAt',0) or 0)
    wait = max(0, HEALTH_MANUAL_COOLDOWN - (now - last)) if last else 0
    used = int(state.get('healthUsed',0) or 0) if state.get('healthDay') == day_brazil(now) else 0
    active = health_running()
    queued = HEALTH_TRIGGER.exists()
    resolutions = health_resolutions()['resolved']
    issues=[]
    for issue in (raw.get('issues') or []):
        if not isinstance(issue,dict):
            continue
        kind=str(issue.get('platform',''))
        vid=str(issue.get('sourceKey','')).split(':')[-1]
        if not valid_source(kind,vid):
            continue
        event=issue.get('event') if isinstance(issue.get('event'),dict) else {}
        alternatives=[]
        for item in (issue.get('alternatives') or [])[:3]:
            if not isinstance(item,dict):
                continue
            pk=str(item.get('platform',''));pv=str(item.get('videoId',''))
            if valid_source(pk,pv):
                alternatives.append({'platform':pk,'videoId':pv,'url':canonical_url(pk,pv),
                                     'title':str(item.get('title',''))[:180],
                                     'reason':str(item.get('reason',''))[:70]})
        source_key = kind + ':' + vid
        issues.append({'platform':kind,'sourceKey':source_key,'resolvedManually':source_key in resolutions,
                       'url':canonical_url(kind,vid),
                       'state':str(issue.get('state',''))[:40],
                       'httpCode':issue.get('httpCode'),
                       'lastCheckedAt':str(issue.get('lastCheckedAt',''))[:45],
                       'consecutiveNotFound':int(issue.get('consecutiveNotFound') or 0),
                       'event':{'id':str(event.get('id',''))[:180],
                                'company':str(event.get('company',''))[:14],
                                'title':str(event.get('title',''))[:130],
                                'date':str(event.get('date',''))[:10]},
                       'alternatives':alternatives})
    now_epoch = int(time.time())
    recent = [v for v in (raw.get('records') or {}).values() if isinstance(v,dict) and int(v.get('lastEpoch') or 0) >= now_epoch - 48*3600]
    return {'configured':True,'hasReport':bool(raw.get('checkedAt')),
            'checkedAt':raw.get('checkedAt'),'lastProbeAt':raw.get('lastProbeAt'),'recent48h':len(recent),
            'playbackVerified':0,'runStartedAt':raw.get('runStartedAt'),
            'running':active,'queued':queued,'batchSize':int(raw.get('batchSize') or 0),
            'totalSources':int(raw.get('totalSources') or 0),
            'counts':raw.get('counts') if isinstance(raw.get('counts'),dict) else {},
            'issueCount':int(raw.get('issueCount') or 0),'issues':issues,
            'manualResolutions':resolutions, 'manualResolutionCount':len(resolutions),
            'catalogueFailures':(raw.get('catalogueFailures') or [])[:10],
            'error':str(raw.get('error') or '')[:250],
            'cooldownSeconds':wait,'manualRemainingToday':max(0,HEALTH_MANUAL_DAILY_LIMIT-used),
            'canRequest':not (active or queued or wait or used>=HEALTH_MANUAL_DAILY_LIMIT),
            'automatedReplacement':False,'autoEveryHours':12,
            'note':'HTTP 200 indica página acessível; não garante reprodução do vídeo.'}


def health_request(now, key, ip='health'):
    state = load_state(now)
    fails=state.get('failed',[])
    if (len(fails)>=MAX_GLOBAL_FAILURES or sum(f.get('ip')==ip for f in fails)>=MAX_IP_FAILURES) and not verified_admin_session(key):
        return 429,{'message':'Muitas tentativas. Aguarde 15 minutos.'}
    if not verify(key):
        fails.append({'at':now,'ip':ip})
        state['failed']=fails
        write_json(STATE_FILE,state)
        return 401,{'message':'Master Key incorreta'}
    state['failed']=[]
    if state.get('healthDay')!=day_brazil(now):
        state['healthDay'],state['healthUsed']=day_brazil(now),0
    last=int(state.get('healthLastAt') or 0)
    if health_running() or HEALTH_TRIGGER.exists():
        return 409,{'message':'Uma checagem de links já está em andamento ou na fila.'}
    if int(state['healthUsed'])>=HEALTH_MANUAL_DAILY_LIMIT:
        return 429,{'message':'Limite de quatro verificações manuais por dia.'}
    if last and now-last<HEALTH_MANUAL_COOLDOWN:
        return 429,{'message':'Aguarde 15 minutos entre verificações de links.',
                    'retryAfterSeconds':HEALTH_MANUAL_COOLDOWN-(now-last)}
    try:
        fd=os.open(str(HEALTH_TRIGGER),os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
        with os.fdopen(fd,'w') as out:
            out.write(iso_utc(now)+'\n')
    except FileExistsError:
        return 409,{'message':'Verificação já solicitada'}
    except OSError:
        return 503,{'message':'Não foi possível agendar a verificação.'}
    state['healthLastAt']=now
    state['healthUsed']=int(state['healthUsed'])+1
    write_json(STATE_FILE,state)
    return 202,{'message':'Verificação solicitada à Oracle. Consulte o status para ver os resultados.',
                'requestedAt':iso_utc(now)}



# Manual player editor: explicit admin-only changes; never generated by the monitor.
# Kept separately from approved.json so later approval-sync cannot resurrect a
# removed source or silently replace a human-curated thumbnail.
EDIT_EVENT_ID = re.compile(r'^[A-Za-z0-9:_-]{8,180}$')
EDIT_SOURCE_KEY = re.compile(r'^(?:archive|okru|bilibili|youtube|dailymotion|youku|vk)\|[^\x00-\x1f]{1,650}$')


def editor_thumbnail(url):
    """An administrator-selected HTTPS image URL. Never fetched by the API."""
    if not url:
        return ''
    if not isinstance(url, str) or len(url) > 700:
        raise ValueError('Miniatura inválida')
    try:
        parsed = urlsplit(url)
        host = (parsed.hostname or '').lower()
        if (parsed.scheme != 'https' or not host or parsed.username or parsed.password
                or host in ('localhost', 'localhost.localdomain')
                or host.endswith(('.local', '.internal', '.localhost'))
                or not re.fullmatch(r'[a-z0-9.-]{4,250}', host)
                or host.replace('.', '').isdigit()
                or not parsed.path):
            raise ValueError('Miniatura precisa ser uma URL pública HTTPS')
    except (TypeError, ValueError):
        raise ValueError('Miniatura precisa ser uma URL pública HTTPS')
    return url


def editor_source_key(src):
    if not isinstance(src, dict):
        return ''
    kind = str(src.get('type') or src.get('platform') or '')
    token = str(src.get('videoId') or '')
    if kind == 'archive':
        token = token or str(src.get('url') or '')
    return kind + '|' + token if kind in ('archive', 'okru', 'bilibili', 'youtube', 'dailymotion', 'youku', 'vk') and token else ''


def editor_part(raw):
    part, total = raw.get('part', 0), raw.get('partTotal', 0)
    if type(part) is not int or type(total) is not int or not 0 <= part <= 99 or not 0 <= total <= 99 or (total and (not part or total < part)):
        raise ValueError('Numeração de partes inválida')
    return {'part': part, 'partTotal': total}


def parse_editor_source(raw):
    """Allowlisted video provider URLs only; no arbitrary embeds or javascript."""
    if not isinstance(raw, dict):
        raise ValueError('Fonte inválida')
    link = str(raw.get('url') or '').strip()
    if not 1 <= len(link) <= 650:
        raise ValueError('URL da fonte inválida')
    try:
        u = urlsplit(link)
        host, path = (u.hostname or '').lower(), unquote(u.path)
        if u.scheme != 'https' or u.username or u.password or u.fragment:
            raise ValueError()
    except ValueError:
        raise ValueError('Informe uma URL HTTPS do OK.ru, Bilibili, YouTube, Dailymotion, Youku ou Archive')
    from jojo_video38 import bili_spec, youku_spec
    bili = bili_spec(link)
    youku = youku_spec(link)
    kind, vid = '', ''
    if host == 'vk.ru' and path == '/video_ext.php':
        from urllib.parse import parse_qsl, urlencode
        try:
            if u.port is not None or not u.query:
                raise ValueError()
            pairs = parse_qsl(u.query, keep_blank_values=True, strict_parsing=True)
            params = dict(pairs)
            allowed = {'oid', 'id', 'hd', 't', 'autoplay'}
            if (len(params) != len(pairs) or
                    not {'oid', 'id'} <= set(params) or
                    not set(params) <= allowed):
                raise ValueError()
            oid, video_id = params['oid'], params['id']
            if not re.fullmatch(r'-?[0-9]{1,20}', oid):
                raise ValueError()
            if not re.fullmatch(r'[0-9]{1,20}', video_id):
                raise ValueError()
            if 'hd' in params and params['hd'] not in ('1', '2', '3', '4'):
                raise ValueError()
            if 't' in params and (
                    not re.fullmatch(r'(?:[0-9]{1,4}h)?(?:[0-9]{1,2}m)?(?:[0-9]{1,2}s)?', params['t'])
                    or not re.search(r'[hms]', params['t'])):
                raise ValueError()
            if 'autoplay' in params and params['autoplay'] not in ('0', '1'):
                raise ValueError()
            ordered = [('oid', oid), ('id', video_id)]
            ordered.extend((k, params[k]) for k in ('hd', 't', 'autoplay') if k in params)
            kind, vid = 'vk', oid + '_' + video_id
            link = 'https://vk.ru/video_ext.php?' + urlencode(ordered)
        except (TypeError, ValueError):
            kind, vid = '', ''
    elif youku:
        kind, vid, link = 'youku', youku['id'], youku['url']
    elif bili:
        kind, vid, link = 'bilibili', bili['id'], bili['url']
    elif host == 'ok.ru' and not u.query:
        m = re.fullmatch(r'/video(?:embed)?/([0-9]{8,20})/?', path)
        if m:
            kind, vid = 'okru', m.group(1)
            link = 'https://ok.ru/video/' + vid
    elif host == 'www.bilibili.tv' and not u.query:
        m = re.fullmatch(r'/en/video/([0-9]{8,20})/?', path)
        if m:
            kind, vid = 'bilibili', m.group(1)
            link = 'https://www.bilibili.tv/en/video/' + vid
    elif host in ('www.youtube.com', 'youtube.com') and path == '/watch':
        from urllib.parse import parse_qs
        values = parse_qs(u.query).get('v') or []
        if len(values) == 1 and re.fullmatch(r'[A-Za-z0-9_-]{11}', values[0]):
            kind, vid = 'youtube', values[0]
            link = 'https://www.youtube.com/watch?v=' + vid
    elif host == 'youtu.be' and not u.query:
        m = re.fullmatch(r'/([A-Za-z0-9_-]{11})/?', path)
        if m:
            kind, vid = 'youtube', m.group(1)
            link = 'https://www.youtube.com/watch?v=' + vid
    elif host == 'www.dailymotion.com' and not u.query:
        m = re.fullmatch(r'/video/([a-zA-Z0-9]+)/?', path)
        if m:
            kind, vid = 'dailymotion', m.group(1)
            link = 'https://www.dailymotion.com/video/' + vid
    elif host in ('archive.org', 'www.archive.org'):
        # Manual event editor accepts Archive item pages AND real video files.
        # A /details page is a landing page, never a direct MP4; use /embed.
        # Do not relax valid_archive_url(), which protects the approval flow.
        from urllib.parse import parse_qs, quote
        params = parse_qs(u.query, keep_blank_values=True)
        allow_start = (set(params) <= {'start'} and
                       (not params or (len(params['start']) == 1 and
                        re.fullmatch(r'[0-9]{1,7}(?:[.][0-9]{1,3})?', params['start'][0]))))
        m = re.fullmatch(r'/(?:details|embed)/([a-zA-Z0-9_.-]{3,120})/?', path)
        if m and '..' not in m.group(1) and allow_start:
            link = 'https://archive.org/embed/' + m.group(1)
            vid = 'a' + hashlib.sha256(link.encode('utf-8')).hexdigest()[:32]
            kind = 'archive'
        else:
            # Real video files under /download/<item>/<filename>.mp4.
            link = 'https://archive.org' + u.path if host == 'www.archive.org' else link
            vid = 'a' + hashlib.sha256(link.encode('utf-8')).hexdigest()[:32]
            if valid_archive_url(link, vid):
                kind = 'archive'
    if not kind:
        raise ValueError('URL de vídeo não reconhecida ou não permitida')
    result = {'type': kind, 'videoId': vid, 'url': link, 'label': 'Adição manual · VK Video' if kind == 'vk' else 'Adição manual · ' + kind}
    if 'part' in raw or 'partTotal' in raw:
        result.update(editor_part(raw))
    thumb = editor_thumbnail(raw.get('thumbnailUrl') or '')
    if thumb:
        result['thumbnail'] = thumb
    return result


def editor_entries():
    data = read_json(EVENT_EDITS_FILE, {'schemaVersion': 1, 'events': {}})
    if not isinstance(data, dict) or not isinstance(data.get('events'), dict):
        raise ValueError('Banco de edições inválido')
    return data


def edit_event(now, body, ip):
    key = body.get('key')
    if not isinstance(key, str) or not 1 <= len(key) <= 128:
        return 400, {'message': 'Master Key inválida'}
    state = load_state(now)
    fails = state.get('failed', [])
    if (len(fails) >= MAX_GLOBAL_FAILURES or sum(x.get('ip') == ip for x in fails) >= MAX_IP_FAILURES) and not verified_admin_session(key):
        return 429, {'message': 'Muitas tentativas, aguarde 15 minutos'}
    if not verify(key):
        fails.append({'ip': ip, 'at': now})
        state['failed'] = fails
        write_json(STATE_FILE, state)
        return 401, {'message': 'Master Key incorreta'}
    state['failed'] = []
    write_json(STATE_FILE, state)
    if body.get('rightsConfirmed') is not True:
        return 400, {'message': 'Confirme a autorização e a correspondência das fontes'}
    try:
        eid = str(body.get('eventId') or '')
        if not EDIT_EVENT_ID.fullmatch(eid):
            raise ValueError('Evento inválido')
        removed, added, thumbs = body.get('removed'), body.get('added'), body.get('sourceThumbnails')
        if not isinstance(removed, list) or len(removed) > 80 or not isinstance(added, list) or len(added) > 40:
            raise ValueError('Lista de fontes inválida')
        if not isinstance(thumbs, dict) or len(thumbs) > 80:
            raise ValueError('Miniaturas das fontes inválidas')
        for value in removed:
            if not isinstance(value, str) or not EDIT_SOURCE_KEY.fullmatch(value):
                raise ValueError('Referência para remoção inválida')
        if len(set(removed)) != len(removed):
            raise ValueError('Referência para remoção duplicada')
        parsed = [parse_editor_source(x) for x in added]
        if len({editor_source_key(x) for x in parsed}) != len(parsed):
            raise ValueError('Link repetido no mesmo evento')
        thumbnails = {}
        for skey, value in thumbs.items():
            if not isinstance(skey, str) or not EDIT_SOURCE_KEY.fullmatch(skey):
                raise ValueError('Fonte da miniatura inválida')
            image = editor_thumbnail(value)
            if image:
                thumbnails[skey] = image
        poster = editor_thumbnail(body.get('thumbnailUrl') or '')
        current = editor_entries()
        events = current['events']
        if eid not in events and len(events) >= 2500:
            raise ValueError('Limite de registros administrativos atingido')
        old = events.get(eid, {})
        prev = int(old.get('revision', 0) or 0)
        if body.get('expectedRevision') != prev:
            return 409, {'message': 'O evento foi editado em outra sessão. Reabra o lápis antes de salvar.'}
        source_parts = body.get('sourceParts', old.get('sourceParts', {}))
        if not isinstance(source_parts, dict) or len(source_parts) > 80:
            raise ValueError('Lista de partes inválida')
        checked_parts = {}
        for skey, meta in source_parts.items():
            if not isinstance(skey, str) or not EDIT_SOURCE_KEY.fullmatch(skey) or not isinstance(meta, dict):
                raise ValueError('Referência de parte inválida')
            checked_parts[skey] = editor_part(meta)
        source_embeds = body.get('sourceEmbeds', old.get('sourceEmbeds', {}))
        if not isinstance(source_embeds, dict) or len(source_embeds) > 80:
            raise ValueError('Lista de embeds inválida')
        checked_embeds = {}
        for skey, embed in source_embeds.items():
            match = re.fullmatch(r'https://geo\.dailymotion\.com/player/[A-Za-z0-9]{1,40}\.html\?video=([A-Za-z0-9]{1,64})', embed or '') if isinstance(embed, str) else None
            if skey in removed:
                continue
            if not match or skey != 'dailymotion|' + match[1]:
                raise ValueError('Embed Dailymotion incompatível com o vídeo')
            checked_embeds[skey] = embed
        old_added = {editor_source_key(x): x for x in old.get('added', [])}
        for src in parsed:
            previous = old_added.get(editor_source_key(src), {})
            if 'part' not in src and 'part' in previous:
                src.update(editor_part(previous))
        # Optional metadata overrides; old clients cannot erase them by omission.
        metadata = {}
        for field in ('eventTitle', 'eventDate'):
            value = body.get(field, old.get(field))
            if value is None:
                if field in body:
                    raise ValueError('Identificação do evento inválida')
                continue
            if not isinstance(value, str):
                raise ValueError('Identificação do evento inválida')
            if field == 'eventTitle':
                value = value.strip()
                if not 2 <= len(value) <= 200 or any(ord(c) < 32 or ord(c) == 127 for c in value):
                    raise ValueError('Nome do evento inválido')
            else:
                if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', value):
                    raise ValueError('Data do evento inválida')
                try:
                    parsed_date = dt.datetime.strptime(value, '%Y-%m-%d').date()
                except ValueError:
                    raise ValueError('Data do evento inválida')
                if parsed_date.isoformat() != value:
                    raise ValueError('Data do evento inválida')
            metadata[field] = value
        new_row = {'revision': prev + 1, 'removed': removed,
                   'added': parsed, 'sourceThumbnails': thumbnails, 'sourceParts': checked_parts, 'sourceEmbeds': checked_embeds,
                   'thumbnailUrl': poster, 'updatedAt': iso_utc(now)}
        new_row.update(metadata)
        events[eid] = new_row
        write_json(EVENT_EDITS_FILE, current)
        if parsed:
            from jojo_notes_sync21 import source_committed
            source_committed(eid,now)
        # Append-only, no secrets, for recovering mistaken source removals.
        audit = {'at': iso_utc(now), 'eventId': eid, 'revision': prev + 1,
                 'removed': removed, 'added': [editor_source_key(x) for x in parsed], 'sourceParts': checked_parts, 'addedParts': {editor_source_key(x): editor_part(x) for x in parsed}}
        audit['metadata'] = metadata
        fd = os.open(str(EVENT_EDITS_AUDIT), os.O_CREAT | os.O_WRONLY | os.O_APPEND, 0o600)
        with os.fdopen(fd, 'a', encoding='utf-8') as f:
            f.write(json.dumps(audit, ensure_ascii=False) + '\n')
        return 200, {'message': 'Edição salva na Oracle. O site aplica as fontes ao abrir.',
                     'eventId': eid, 'event': new_row}
    except (ValueError, TypeError, OSError) as exc:
        if isinstance(exc, OSError):
            return 503, {'message': 'Falha ao salvar alterações na Oracle'}
        return 400, {'message': str(exc)[:160]}


# Manual PPV cards registered from an audited missing reference. The event lives
# in the same persistent Oracle document as the editable source overlays.
MANUAL_PPV_COMPANIES = frozenset(('wwe', 'wcw', 'ecw', 'tna', 'roh', 'njpw', 'nxt', 'aew'))
MANUAL_SHOWS = frozenset(('PPV', 'RAW', 'SmackDown', 'NXT', 'Dynamite', 'Collision', 'Rampage', 'Impact', 'HonorClub'))



def upload_thumbnail(now, body, ip):
    """Admin-only user-provided image upload. API key never leaves Oracle."""
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    if body.get('rightsConfirmed') is not True:
        return 400, {'message': 'Confirme a autorização para publicar a imagem'}
    try:
        image = body.get('image', '')
        if not isinstance(image, str) or len(image) > 2_796_204:
            raise ValueError()
        raw = base64.b64decode(image, validate=True)
        if not 12 <= len(raw) <= 2 * 1024 * 1024:
            raise ValueError()
        if not (raw.startswith(b'\xff\xd8\xff') or raw.startswith(b'\x89PNG\r\n\x1a\n') or (raw[:4] == b'RIFF' and raw[8:12] == b'WEBP')):
            raise ValueError()
    except (ValueError, TypeError, binascii.Error):
        return 400, {'message': 'Envie uma imagem JPG, PNG ou WebP de até 2 MB'}
    try:
        key = (os.environ.get('IMGBB_API_KEY') or (DIR / 'imgbb_api_key').read_text(encoding='utf-8')).strip()
    except OSError:
        key = ''
    if not key:
        return 503, {'message': 'ImgBB ainda não configurado na Oracle'}
    digest = hashlib.sha256(raw).hexdigest()
    cache_path = DIR / 'imgbb_uploads.json'
    cache = read_json(cache_path, {})
    if not isinstance(cache, dict):
        cache = {}
    saved = cache.get(digest, '')
    if saved and allowed_thumbnail(saved) and urlsplit(saved).hostname == 'i.ibb.co':
        return 200, {'url': saved, 'cached': True}
    try:
        req = urllib.request.Request('https://api.imgbb.com/1/upload', data=urlencode({'key': key, 'image': image}).encode('ascii'), headers={'Content-Type': 'application/x-www-form-urlencoded'}, method='POST')
        with urllib.request.urlopen(req, timeout=25) as response:
            result = json.loads(response.read(128000).decode('utf-8'))
        url = result.get('data', {}).get('url', '')
        if not result.get('success') or not allowed_thumbnail(url) or urlsplit(url).hostname != 'i.ibb.co':
            raise ValueError()
        cache[digest] = url
        write_json(cache_path, dict(list(cache.items())[-1000:]))
        return 200, {'url': url}
    except (OSError, ValueError, TypeError, AttributeError):
        return 502, {'message': 'ImgBB não confirmou o envio. Confira a chave e tente novamente.'}


def fill_thumbnails(now, body, ip):
    """Fill missing event posters from image URLs the site already knows. Never overwrites."""
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    items = body.get('items')
    if not isinstance(items, list) or not 1 <= len(items) <= 200:
        return 400, {'message': 'Lista de fotos inválida'}
    try:
        current = editor_entries()
        events = current['events']
        filled = []
        for item in items:
            if not isinstance(item, dict):
                raise ValueError('Item inválido')
            eid = str(item.get('eventId') or '')
            if not EDIT_EVENT_ID.fullmatch(eid):
                raise ValueError('Evento inválido')
            image = editor_thumbnail(item.get('thumbnailUrl') or '')
            if not image:
                continue
            row = events.get(eid)
            if row and row.get('thumbnailUrl'):
                continue
            if row is None:
                if len(events) >= 2500:
                    raise ValueError('Limite de registros administrativos atingido')
                row = {'revision': 0, 'removed': [], 'added': [], 'sourceThumbnails': {}}
                events[eid] = row
            row['thumbnailUrl'] = image
            row['revision'] = int(row.get('revision', 0) or 0) + 1
            row['updatedAt'] = iso_utc(now)
            filled.append(eid)
        if filled:
            write_json(EVENT_EDITS_FILE, current)
    except (ValueError, TypeError) as exc:
        return 400, {'message': str(exc)}
    return 200, {'filled': filled}



REVIEW_EVENT_COMPANIES = frozenset((
    'wwe', 'wcw', 'ecw', 'tna', 'roh', 'njpw', 'nxt', 'aew', 'lucha',
    'stardom', 'noah', 'ajpw', 'marigold', 'ddt', 'dragongate', 'tjpw',
    'sendaigirls', 'seadlinnng', 'bjw', 'gleat', 'marvelous', 'basara',
    'ganbare', 'cmll'
))


def create_review_event(now, body, ip):
    """Create a normal chronology row in the existing manualEvents overlay.
    No video is approved here; source approval remains a separate operation.
    """
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    if body.get('identificationReviewed') is not True:
        return 400, {'message': 'Revise os dados identificados antes de criar o evento'}
    try:
        company = str(body.get('company') or '').strip().lower()
        if company not in REVIEW_EVENT_COMPANIES:
            raise ValueError('Companhia inválida ou não cadastrada')
        title = body.get('title')
        if not isinstance(title, str) or not 2 <= len(title.strip()) <= 180 or any(ord(c) < 32 for c in title):
            raise ValueError('Nome do evento inválido')
        title = title.strip()
        date = body.get('date')
        if not isinstance(date, str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', date):
            raise ValueError('Data do evento pendente ou inválida')
        parsed_date = dt.datetime.strptime(date, '%Y-%m-%d').date()
        if parsed_date.isoformat() != date:
            raise ValueError('Data do evento inválida')
        show = body.get('show', 'Outros / Especiais')
        if not isinstance(show, str) or not 1 <= len(show.strip()) <= 80 or any(ord(c) < 32 for c in show):
            raise ValueError('Programa inválido')
        show = show.strip()
        event_type = str(body.get('eventType') or 'uncertain')
        allowed_types = {'full_show', 'ppv', 'special', 'tournament', 'match', 'match_compilation', 'highlights', 'interview', 'uncertain'}
        if event_type not in allowed_types:
            raise ValueError('Tipo de conteúdo inválido')
        if event_type == 'match':
            raise ValueError('Luta individual não pode ser cadastrada como evento completo')
        category = str(body.get('category') or 'unclassified')[:60]
        description = body.get('description') or ''
        if not isinstance(description, str) or len(description) > 2000:
            raise ValueError('Descrição inválida')
        aliases = body.get('aliases') or []
        if not isinstance(aliases, list) or len(aliases) > 12:
            raise ValueError('Lista de aliases inválida')
        clean_aliases = []
        for alias in aliases:
            if not isinstance(alias, str) or not 2 <= len(alias.strip()) <= 120 or any(ord(c) < 32 for c in alias):
                raise ValueError('Alias inválido')
            value = alias.strip()
            if value.casefold() != title.casefold() and value.casefold() not in [x.casefold() for x in clean_aliases]:
                clean_aliases.append(value)
        thumb = editor_thumbnail(body.get('sourceThumbnail') or '')
        if not thumb:
            thumb = ''
        source_meta = body.get('sourceMetadata') or {}
        if not isinstance(source_meta, dict):
            raise ValueError('Metadados da fonte inválidos')
        cagematch_id = str(body.get('cagematchId') or '').strip()
        if cagematch_id and not re.fullmatch(r'\d{1,12}', cagematch_id):
            raise ValueError('ID CAGEMATCH inválido')
        cagematch_url = str(body.get('cagematchUrl') or '').strip()
        if cagematch_url and (urlsplit(cagematch_url).hostname or '').lower() not in {'cagematch.net', 'www.cagematch.net'}:
            raise ValueError('URL CAGEMATCH inválida')
        source_meta = {
            'platform': str(source_meta.get('platform') or '')[:30],
            'videoId': str(source_meta.get('videoId') or '')[:80],
            'url': str(source_meta.get('url') or '')[:650],
            'title': str(source_meta.get('title') or '')[:220],
            'profile': str(source_meta.get('profile') or '')[:180],
            'publishedAt': str(source_meta.get('publishedAt') or '')[:80],
            'duration': str(source_meta.get('duration') or '')[:40],
            'description': str(source_meta.get('description') or '')[:1200]
        }
        canonical_title = re.sub(r'[^a-z0-9]+', '-', title.casefold()).strip('-')
        canonical = (company + '|' + date + '|' + canonical_title).encode('utf-8')
        event_id = 'manual:' + company + ':' + date + ':' + hashlib.sha256(canonical).hexdigest()[:16]
        doc = editor_entries()
        manual = doc.setdefault('manualEvents', {})
        if not isinstance(manual, dict):
            raise ValueError('Cadastro manual inválido')
        existing = manual.get(event_id)
        if existing:
            return 200, {'message': 'Evento já estava cadastrado; nenhum duplicado foi criado', 'event': existing, 'duplicate': True}
        alias_set = {x.casefold() for x in clean_aliases + [title]}
        for row in manual.values():
            if not isinstance(row, dict) or row.get('company') != company or row.get('date') != date:
                continue
            names = {str(row.get('title') or '').casefold()}
            names.update(str(x).casefold() for x in row.get('aliases', []) if isinstance(x, str))
            if alias_set & names:
                return 409, {'message': 'Já existe um evento manual com este nome ou alias nesta data', 'event': row}
        if len(manual) >= 2500:
            raise ValueError('Limite de eventos manuais atingido')
        record = {
            'id': event_id, 'company': company, 'date': date, 'year': parsed_date.year,
            'title': title, 'aliases': clean_aliases, 'show': show, 'category': category,
            'eventType': event_type, 'description': description, 'cagematchId': cagematch_id, 'cagematchUrl': cagematch_url, 'sources': [],
            'thumbnail': thumb, 'sourceThumbnail': thumb,
            'thumbnailSource': 'video_source' if thumb else '',
            'scheduled': False, 'manual': True, 'identificationStatus': 'pending_review',
            'sourceMetadata': source_meta, 'createdAt': iso_utc(now)
        }
        manual[event_id] = record
        write_json(EVENT_EDITS_FILE, doc)
        fd = os.open(str(EVENT_EDITS_AUDIT), os.O_CREAT | os.O_WRONLY | os.O_APPEND, 0o600)
        with os.fdopen(fd, 'a', encoding='utf-8') as f:
            f.write(json.dumps({'at': iso_utc(now), 'action': 'review_event_create',
                                'eventId': event_id, 'company': company, 'date': date,
                                'source': source_meta, 'cagematchId': cagematch_id}, ensure_ascii=False) + '\n')
        return 201, {'message': 'Evento criado na cronologia da Oracle; a fonte ainda precisa de aprovação separada', 'event': record}
    except (ValueError, TypeError, OSError) as exc:
        if isinstance(exc, OSError):
            return 503, {'message': 'Não foi possível gravar o evento na Oracle'}
        return 400, {'message': str(exc)[:180]}



def create_missing_ppv(now, body, ip):
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    if body.get('rightsConfirmed') is not True:
        return 400, {'message': 'Confirme que a gravação corresponde ao show e você pode compartilhar o link'}
    try:
        company = body.get('company')
        title = body.get('title')
        date = body.get('date')
        if not isinstance(company, str) or company not in MANUAL_PPV_COMPANIES:
            raise ValueError('Brand inválida')
        if not isinstance(title, str) or not (2 <= len(title.strip()) <= 160) or any(ord(c) < 32 for c in title):
            raise ValueError('Nome do show inválido')
        title = title.strip()
        show = body.get('show', 'PPV')
        if not isinstance(show, str) or show not in MANUAL_SHOWS:
            raise ValueError('Programa inválido')
        if not isinstance(date, str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', date):
            raise ValueError('Data do show inválida')
        try:
            parsed_date = dt.datetime.strptime(date, "%Y-%m-%d").date()
        except ValueError:
            raise ValueError('Data do show inválida')
        if parsed_date.isoformat() != date:
            raise ValueError('Data do show inválida')
        sources = body.get('sources')
        if not isinstance(sources, list) or not 1 <= len(sources) <= 6:
            raise ValueError('Adicione de 1 a 6 URLs de vídeo')
        parsed = [parse_editor_source({'url': url}) for url in sources]
        if len({editor_source_key(x) for x in parsed}) != len(parsed):
            raise ValueError('A mesma fonte não pode ser adicionada duas vezes')
        poster = editor_thumbnail(body.get('thumbnailUrl') or '')
        existing_doc = editor_entries()
        manual = existing_doc.setdefault('manualEvents', {})
        if not isinstance(manual, dict):
            raise ValueError('Cadastro manual inválido')
        canonical = (company + '|' + date + '|' + title.casefold()).encode('utf-8')
        event_id = 'manual:' + company + ':' + date + ':' + hashlib.sha256(canonical).hexdigest()[:16]
        # Never overwrite previously edited events, even when the same request is retried.
        if event_id in manual or any(isinstance(x, dict) and x.get('company') == company
                                     and x.get('date') == date and str(x.get('title', '')).casefold() == title.casefold()
                                     for x in manual.values()):
            return 409, {'message': 'Show já cadastrado manualmente. Abra-o na cronologia para editar as fontes.'}
        if len(manual) >= 2500:
            raise ValueError('Limite de cadastros manuais atingido')
        record = {'id': event_id, 'company': company, 'date': date, 'year': parsed_date.year,
                  'title': title, 'show': show, 'sources': parsed, 'thumbnail': poster,
                  'scheduled': False, 'manual': True, 'createdAt': iso_utc(now)}
        manual[event_id] = record
        write_json(EVENT_EDITS_FILE, existing_doc)
        fd = os.open(str(EVENT_EDITS_AUDIT), os.O_CREAT | os.O_WRONLY | os.O_APPEND, 0o600)
        with os.fdopen(fd, 'a', encoding='utf-8') as f:
            f.write(json.dumps({'at': iso_utc(now), 'action': 'manual_ppv_create',
                                'eventId': event_id, 'sourceKeys': [editor_source_key(x) for x in parsed]},
                               ensure_ascii=False) + '\n')
        return 201, {'message': 'Show cadastrado na Oracle. Abra-o na cronologia para editar as fontes.',
                     'event': record}
    except (ValueError, TypeError, OSError) as exc:
        if isinstance(exc, OSError):
            return 503, {'message': 'Não foi possível gravar o cadastro na Oracle'}
        return 400, {'message': str(exc)[:180]}



# JOJO HISTORICAL SOURCE MANAGER V2 — durable Oracle storage (no GitHub writes).
MONITORED_SOURCES_FILE = Path(os.environ.get('JOJO_MONITORED_SOURCES_FILE', str(DIR / 'monitored_sources.json')))
MONITORED_SOURCES_SEED_FILE = Path(os.environ.get('JOJO_MONITORED_SOURCES_SEED_FILE', str(DIR / 'monitored_sources.seed.json')))
MONITOR_SOURCE_LIMIT = 150
MONITOR_SOURCE_STATUSES = ('active', 'paused', 'pending_verification', 'problem', 'removed')
MONITOR_SOURCE_PRIORITIES = ('maximum', 'high', 'medium', 'low')
MONITOR_SOURCE_COMPANIES = ('WWE', 'WWE Divas', 'NXT', 'Stardom', 'TJPW', 'Joshi Wrestling', 'TNA', 'AEW', 'NJPW', 'WCW', 'ECW', 'Outras companhias')
MONITOR_SOURCE_CATEGORIES = ('WWE', 'WWE Divas', 'Wrestling feminino', 'Stardom', 'TJPW', 'Joshi Wrestling', 'TNA', 'AEW', 'NJPW', 'WCW', 'ECW', 'Outras companhias', 'Lutas históricas', 'Lutas avulsas', 'Conteúdo misto')


def _safe_source_tags(raw, allowed, field):
    if raw is None or raw == '':
        return []
    values = raw if isinstance(raw, list) else re.split(r'[,;\n]', str(raw))
    if not isinstance(values, list) or len(values) > 20:
        raise ValueError('Lista de ' + field + ' inválida')
    result = []
    lookup = {x.casefold(): x for x in allowed}
    for value in values:
        if not isinstance(value, str) or len(value) > 60 or any(ord(c) < 32 for c in value):
            raise ValueError('Item inválido em ' + field)
        clean = value.strip()
        canonical = lookup.get(clean.casefold())
        if clean and not canonical:
            raise ValueError('Valor não permitido em ' + field + ': ' + clean[:40])
        if canonical and canonical not in result:
            result.append(canonical)
    return result


def _monitor_source_details(raw, platform_hint='auto'):
    if not isinstance(raw, str) or not 1 <= len(raw.strip()) <= 700 or re.search(r'[\s\\]', raw.strip()):
        raise ValueError('Endereço da fonte inválido')
    parsed = urlsplit(raw.strip())
    try:
        port = parsed.port
    except ValueError:
        raise ValueError('Porta da URL inválida')
    if parsed.scheme != 'https' or parsed.username or parsed.password or parsed.fragment or port not in (None, 443):
        raise ValueError('Use uma URL HTTPS pública sem credenciais')
    host = (parsed.hostname or '').lower().rstrip('.')
    path = parsed.path.rstrip('/') or '/'
    hint = str(platform_hint or 'auto').lower()
    platform = ''
    permanent_id = ''
    source_type = 'profile'
    canonical = ''

    if host in ('ok.ru', 'www.ok.ru'):
        # Supports numeric profile/group IDs and the public OK.ru username form.
        path = re.sub(r'/video/all$', '/video', path)
        match = re.fullmatch(r'/(?:profile|group)/([0-9]{6,20})/video', path)
        slug = re.fullmatch(r'/([A-Za-z0-9_-]{3,80})/video', path)
        if match:
            permanent_id = match.group(1)
        elif slug:
            permanent_id = slug.group(1)
        else:
            raise ValueError('URL OK.ru precisa apontar para /perfil-ou-grupo/video')
        if parsed.query:
            raise ValueError('URL de perfil OK.ru não deve conter parâmetros')
        platform, canonical = 'okru', 'https://ok.ru' + path

    elif host in ('www.bilibili.tv', 'bilibili.tv') and re.fullmatch(r'/en/space/[0-9]{6,20}', path) and not parsed.query:
        platform, permanent_id = 'bilibili', path.rsplit('/', 1)[-1]
        canonical = 'https://www.bilibili.tv' + path

    elif host == 'space.bilibili.com' and re.fullmatch(r'/[0-9]{6,20}', path) and not parsed.query:
        platform, permanent_id = 'bilibili', path.strip('/')
        canonical = 'https://space.bilibili.com/' + permanent_id

    elif host == 'search.bilibili.com' and path == '/all':
        qs = parse_qs(parsed.query, keep_blank_values=True)
        if set(qs) != {'keyword'} or len(qs.get('keyword', [])) != 1 or not 2 <= len(qs['keyword'][0]) <= 100:
            raise ValueError('Pesquisa Bilibili inválida')
        platform, source_type = 'bilibili', 'discovery'
        canonical = 'https://search.bilibili.com/all?keyword=' + urlencode({'keyword': qs['keyword'][0]}).split('=', 1)[1]

    elif host in ('dailymotion.com', 'www.dailymotion.com'):
        match = re.fullmatch(r'/(?:user|profile)/([A-Za-z0-9_-]{3,80})', path)
        if not match or parsed.query:
            raise ValueError('Use a URL pública de perfil Dailymotion /user/nome')
        platform, permanent_id = 'dailymotion', match.group(1)
        canonical = 'https://www.dailymotion.com/user/' + permanent_id

    elif host in ('archive.org', 'www.archive.org'):
        user_match = re.fullmatch(r'/details/@([A-Za-z0-9_.-]{3,100})', path)
        item_match = re.fullmatch(r'/details/([A-Za-z0-9_.-]{3,120})', path)
        if user_match and not parsed.query:
            platform, permanent_id = 'archive', '@' + user_match.group(1)
            canonical = 'https://archive.org' + path
        elif item_match and '..' not in path and not parsed.query:
            platform, permanent_id = 'archive', item_match.group(1)
            canonical = 'https://archive.org' + path
        elif path == '/search':
            qs = parse_qs(parsed.query, keep_blank_values=True)
            if not set(qs).issubset({'query', 'sort'}) or 'query' not in qs or len(qs['query']) != 1 or not 1 <= len(qs['query'][0]) <= 200:
                raise ValueError('Pesquisa do Internet Archive inválida')
            sort = qs.get('sort', ['-addeddate'])[0]
            if sort not in ('-addeddate', 'titleSorter'):
                raise ValueError('Ordenação Archive inválida')
            platform, source_type = 'archive', 'discovery'
            canonical = 'https://archive.org/search?' + urlencode({'query': qs['query'][0], 'sort': sort})
        else:
            raise ValueError('Use um perfil @, item ou pesquisa do Internet Archive')
    elif hint in ('auto', 'other'):
        # Store an unknown public HTTPS source as pending only. It is never crawled
        # until a dedicated adapter exists and an administrator verifies it.
        if not host or host in ('localhost', 'localhost.localdomain') or host.endswith(('.local', '.internal', '.localhost')):
            raise ValueError('Host da fonte inválido')
        try:
            address = ipaddress.ip_address(host)
            if address.is_private or address.is_loopback or address.is_link_local or address.is_reserved or address.is_multicast:
                raise ValueError('Endereço IP privado não permitido')
        except ValueError as exc:
            if str(exc) == 'Endereço IP privado não permitido':
                raise
        platform, source_type = 'other', 'pending_adapter'
        canonical = 'https://' + host + path + (('?' + parsed.query) if parsed.query else '')
    else:
        raise ValueError('Plataforma não corresponde à URL informada')

    if hint not in ('', 'auto', platform):
        raise ValueError('A URL pertence à plataforma ' + platform)
    return {'platform': platform, 'url': canonical, 'permanentId': permanent_id or None, 'sourceType': source_type}


def _monitor_source_permanent_id(details, supplied):
    value = str(supplied or '').strip()
    original = details.get('permanentId')
    if value:
        if not re.fullmatch(r'@?[A-Za-z0-9_.-]{3,120}', value):
            raise ValueError('Identificador permanente inválido')
        if original and value.lstrip('@') != str(original).lstrip('@'):
            raise ValueError('O identificador informado não corresponde à URL')
        return value
    return original


def _monitor_source_url(raw):
    details = _monitor_source_details(raw)
    return details['platform'], details['url']


def _seed_monitor_sources():
    # One-time, read-only import of the existing public source list. All future
    # modifications are stored atomically under JOJO_CTL_DIR on the Oracle host.
    if MONITORED_SOURCES_FILE.exists():
        doc = read_json(MONITORED_SOURCES_FILE, None)
        if isinstance(doc, dict) and isinstance(doc.get('profiles'), list):
            return doc
        raise ValueError('Arquivo persistente de fontes inválido')
    doc = None
    if MONITORED_SOURCES_SEED_FILE.exists():
        doc = read_json(MONITORED_SOURCES_SEED_FILE, None)
    if not isinstance(doc, dict) or not isinstance(doc.get('profiles'), list):
        token = github_token()
        if token:
            _, response = github_request('/contents/config/monitored_sources.json?ref=main', token)
            if not isinstance(response, dict) or response.get('encoding') != 'base64':
                raise ValueError('Lista inicial de fontes indisponível')
            import base64
            doc = json.loads(base64.b64decode(response.get('content', '')).decode('utf-8'))
    if not isinstance(doc, dict) or not isinstance(doc.get('profiles'), list):
        raise ValueError('Não foi possível inicializar fontes na Oracle; envie o seed do pacote')
    doc.setdefault('schemaVersion', 2)
    DIR.mkdir(parents=True, exist_ok=True)
    write_json(MONITORED_SOURCES_FILE, doc)
    return doc


def _read_monitor_sources_doc(token=None):
    doc = _seed_monitor_sources()
    if not isinstance(doc, dict) or not isinstance(doc.get('profiles'), list):
        raise ValueError('Configuração de fontes inválida')
    return None, doc


def _write_monitor_sources_doc(token, sha, doc, message=''):
    if not isinstance(doc, dict) or not isinstance(doc.get('profiles'), list):
        raise ValueError('Configuração de fontes inválida')
    DIR.mkdir(parents=True, exist_ok=True)
    write_json(MONITORED_SOURCES_FILE, doc)
    return True


def _monitor_safe_profile(item):
    if not isinstance(item, dict):
        return None
    try:
        detail = _monitor_source_details(str(item.get('url') or ''), item.get('platform') or 'auto')
    except ValueError:
        return None
    status = str(item.get('status') or ('active' if item.get('enabled') is True else 'paused'))
    if status not in MONITOR_SOURCE_STATUSES:
        status = 'pending_verification'
    return {
        'id': str(item.get('id') or '')[:100],
        'platform': detail['platform'],
        'url': detail['url'],
        'label': str(item.get('label') or item.get('id') or detail.get('permanentId') or detail['platform'])[:90],
        'enabled': status == 'active',
        'status': status,
        'sourceType': str(item.get('sourceType') or detail['sourceType']),
        'adapterSupported': detail['platform'] in ('okru', 'dailymotion', 'youku'),
        'permanentId': item.get('permanentId') or detail['permanentId'],
        'companies': _safe_source_tags(item.get('companies'), MONITOR_SOURCE_COMPANIES, 'companhias'),
        'categories': _safe_source_tags(item.get('categories'), MONITOR_SOURCE_CATEGORIES, 'categorias'),
        'priority': item.get('priority') if item.get('priority') in MONITOR_SOURCE_PRIORITIES else 'medium',
        'notes': str(item.get('notes') or item.get('note') or '')[:800],
        'videoCount': item.get('videoCount') if type(item.get('videoCount')) is int and item.get('videoCount') >= 0 else None,
        'videoCountApproximate': item.get('videoCountApproximate') is True,
        'videosAnalyzed': item.get('videosAnalyzed') if type(item.get('videosAnalyzed')) is int and item.get('videosAnalyzed') >= 0 else None,
        'matchesIdentified': item.get('matchesIdentified') if type(item.get('matchesIdentified')) is int and item.get('matchesIdentified') >= 0 else None,
        'matchesLinked': item.get('matchesLinked') if type(item.get('matchesLinked')) is int and item.get('matchesLinked') >= 0 else None,
        'latestPublication': item.get('latestPublication') if isinstance(item.get('latestPublication'), str) else None,
        'lastVerifiedAt': item.get('lastVerifiedAt') if isinstance(item.get('lastVerifiedAt'), str) else None
    }


def monitor_sources_payload():
    try:
        _, doc = _read_monitor_sources_doc()
        report = read_json(MONITOR_REPORT, {})
        if not isinstance(report, dict):
            report = {}
        report_by_id = {str(x.get('id')): x for x in (report.get('profiles') or []) if isinstance(x, dict)}
        profiles = []
        for raw in doc.get('profiles', [])[:MONITOR_SOURCE_LIMIT]:
            item = _monitor_safe_profile(raw)
            if not item:
                continue
            observed = report_by_id.get(item['id'], {})
            item['observed'] = {
                'state': observed.get('state') if isinstance(observed.get('state'), str) else None,
                'found': observed.get('found') if type(observed.get('found')) is int else None,
                'checkedAt': observed.get('checkedAt') or report.get('checkedAt')
            }
            profiles.append(item)
        safe_report = {
            'checkedAt': report.get('checkedAt'),
            'profiles': report.get('profiles', [])[:MONITOR_SOURCE_LIMIT] if isinstance(report.get('profiles'), list) else [],
            'counts': report.get('counts') if isinstance(report.get('counts'), dict) else {}
        }
        return 200, {'schemaVersion': 2, 'profiles': profiles, 'report': safe_report, 'maxProfiles': MONITOR_SOURCE_LIMIT,
                     'persistence': 'oracle-local'}
    except (urllib.error.HTTPError, urllib.error.URLError, OSError, ValueError, KeyError, TypeError, json.JSONDecodeError):
        return 503, {'message': 'Não foi possível ler as fontes persistidas na Oracle; tente novamente'}


def manage_monitor_source(now, body, ip):
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    action = str(body.get('action') or '')
    if action not in ('add', 'update', 'set_enabled', 'set_status', 'delete', 'verify'):
        return 400, {'message': 'Ação de fonte inválida'}
    try:
        _, doc = _read_monitor_sources_doc()
        sources = doc['profiles']
        if action == 'add':
            details = _monitor_source_details(body.get('url'), body.get('platform') or 'auto')
            label = str(body.get('label') or '').strip()
            if not label:
                label = details.get('permanentId') or details['platform'].upper() + ' · fonte'
            if not 3 <= len(label) <= 90 or any(ord(char) < 32 for char in label):
                raise ValueError('Nome da fonte inválido (3 a 90 caracteres)')
            permanent_id = _monitor_source_permanent_id(details, body.get('permanentId'))
            status = str(body.get('status') or ('pending_verification' if details['sourceType'] != 'profile' or details['platform'] not in ('okru', 'dailymotion') else 'active'))
            if details['sourceType'] != 'profile' or details['platform'] not in ('okru', 'dailymotion', 'youku'):
                status = 'pending_verification'
            if status not in MONITOR_SOURCE_STATUSES or status == 'removed':
                raise ValueError('Estado inicial da fonte inválido')
            if len(sources) >= MONITOR_SOURCE_LIMIT:
                return 409, {'message': 'Limite de ' + str(MONITOR_SOURCE_LIMIT) + ' fontes monitoradas atingido'}
            canonical = details['url'].rstrip('/')
            for item in sources:
                if not isinstance(item, dict) or item.get('status') == 'removed':
                    continue
                old = _monitor_source_details(str(item.get('url') or ''), item.get('platform') or 'auto')
                if old['url'].rstrip('/') == canonical or (permanent_id and old['platform'] == details['platform'] and str(old.get('permanentId') or '').lstrip('@') == permanent_id.lstrip('@')):
                    return 409, {'message': 'Essa fonte já está cadastrada', 'duplicate': True, 'sourceId': item.get('id')}
            entry = {
                'id': 'source-' + hashlib.sha256((details['platform'] + '|' + canonical).encode('utf-8')).hexdigest()[:18],
                'platform': details['platform'], 'url': details['url'], 'label': label,
                'permanentId': permanent_id, 'sourceType': details['sourceType'],
                'enabled': status == 'active', 'status': status,
                'companies': _safe_source_tags(body.get('companies'), MONITOR_SOURCE_COMPANIES, 'companhias'),
                'categories': _safe_source_tags(body.get('categories'), MONITOR_SOURCE_CATEGORIES, 'categorias'),
                'priority': str(body.get('priority') or 'medium'),
                'notes': str(body.get('notes') or '')[:800],
                'createdAt': iso_utc(now), 'updatedAt': iso_utc(now),
                'videoCount': None, 'videosAnalyzed': None, 'matchesIdentified': None, 'matchesLinked': None,
                'latestPublication': None, 'lastVerifiedAt': None
            }
            if entry['priority'] not in MONITOR_SOURCE_PRIORITIES:
                raise ValueError('Prioridade inválida')
            sources.append(entry)
            code, message = 201, 'Fonte salva permanentemente na Oracle. A coleta respeitará o adaptador e o estado da fonte.'
        else:
            ident = str(body.get('id') or '')
            if not re.fullmatch(r'[A-Za-z0-9_. \u00b7-]{3,120}', ident):
                raise ValueError('Identificador da fonte inválido')
            index = next((i for i, item in enumerate(sources) if isinstance(item, dict) and str(item.get('id') or '') == ident), -1)
            if index < 0:
                return 404, {'message': 'Fonte não encontrada'}
            entry = sources[index]
            if action == 'delete':
                entry['enabled'] = False
                entry['status'] = 'removed'
                entry['removedAt'] = iso_utc(now)
                code, message = 200, 'Fonte removida da lista ativa; histórico e candidatos foram preservados.'
            elif action == 'verify':
                if entry.get('status') != 'active' or entry.get('platform') not in ('okru', 'dailymotion', 'youku'):
                    return 409, {'message': 'A verificação automática deste adaptador ainda não está disponível; a fonte continua salva como pendente.'}
                if running() or TRIGGER_FILE.exists():
                    return 409, {'message': 'O coletor já está em execução ou aguardando na fila.'}
                try:
                    fd = os.open(str(TRIGGER_FILE), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
                    with os.fdopen(fd, 'w') as trigger:
                        trigger.write(iso_utc(now) + '\n')
                except FileExistsError:
                    return 409, {'message': 'Uma verificação já foi solicitada.'}
                except OSError:
                    return 503, {'message': 'Não foi possível iniciar a verificação na Oracle.'}
                code, message = 202, 'Verificação do coletor solicitada. Os resultados aparecerão após a próxima leitura.'
            elif action == 'set_enabled':
                enabled = body.get('enabled')
                if type(enabled) is not bool:
                    raise ValueError('Informe se a fonte ficará ativa')
                if enabled and entry.get('platform') not in ('okru', 'dailymotion', 'youku'):
                    return 409, {'message': 'Este adaptador ainda não coleta esta plataforma. A fonte permanece salva como pendente de verificação.'}
                entry['enabled'] = enabled
                entry['status'] = 'active' if enabled else 'paused'
                code, message = 200, 'Fonte ativada.' if enabled else 'Fonte pausada.'
            elif action == 'set_status':
                status = str(body.get('status') or '')
                if status not in MONITOR_SOURCE_STATUSES:
                    raise ValueError('Estado da fonte inválido')
                if status == 'active' and entry.get('platform') not in ('okru', 'dailymotion'):
                    return 409, {'message': 'Este adaptador ainda não coleta esta plataforma. Mantenha a fonte pendente.'}
                entry['status'] = status
                entry['enabled'] = status == 'active'
                code, message = 200, 'Estado da fonte atualizado.'
            else:
                details = _monitor_source_details(body.get('url'), body.get('platform') or entry.get('platform') or 'auto')
                label = str(body.get('label') or '').strip()
                if not 3 <= len(label) <= 90 or any(ord(char) < 32 for char in label):
                    raise ValueError('Nome da fonte inválido (3 a 90 caracteres)')
                permanent_id = _monitor_source_permanent_id(details, body.get('permanentId'))
                canonical = details['url'].rstrip('/')
                for other_index, item in enumerate(sources):
                    if other_index == index or not isinstance(item, dict) or item.get('status') == 'removed':
                        continue
                    other = _monitor_source_details(str(item.get('url') or ''), item.get('platform') or 'auto')
                    if other['url'].rstrip('/') == canonical or (permanent_id and other['platform'] == details['platform'] and str(other.get('permanentId') or '').lstrip('@') == permanent_id.lstrip('@')):
                        return 409, {'message': 'Essa URL/identificador já pertence a outra fonte', 'duplicate': True}
                entry.update(platform=details['platform'], url=details['url'], label=label,
                             permanentId=permanent_id, sourceType=details['sourceType'],
                             companies=_safe_source_tags(body.get('companies'), MONITOR_SOURCE_COMPANIES, 'companhias'),
                             categories=_safe_source_tags(body.get('categories'), MONITOR_SOURCE_CATEGORIES, 'categorias'),
                             priority=str(body.get('priority') or entry.get('priority') or 'medium'),
                             notes=str(body.get('notes') if body.get('notes') is not None else entry.get('notes') or '')[:800],
                             updatedAt=iso_utc(now))
                if entry['priority'] not in MONITOR_SOURCE_PRIORITIES:
                    raise ValueError('Prioridade inválida')
                status = str(body.get('status') or entry.get('status') or 'pending_verification')
                if details['sourceType'] != 'profile' or details['platform'] not in ('okru', 'dailymotion', 'youku'):
                    status = 'pending_verification'
                if status not in MONITOR_SOURCE_STATUSES or status == 'removed':
                    raise ValueError('Estado da fonte inválido')
                entry['status'] = status
                entry['enabled'] = status == 'active'
                code, message = 200, 'Fonte atualizada na Oracle.'
        doc['schemaVersion'] = 2
        doc['updatedAt'] = iso_utc(now)
        _write_monitor_sources_doc(None, None, doc, 'Oracle persistent source manager')
        output = _monitor_safe_profile(entry)
        return code, {'message': message, 'source': output, 'persistence': 'oracle-local'}
    except ValueError as exc:
        return 400, {'message': str(exc)[:180]}
    except (urllib.error.HTTPError, urllib.error.URLError, OSError, KeyError, TypeError, json.JSONDecodeError):
        return 503, {'message': 'Oracle não conseguiu confirmar a alteração da fonte. Confira a conexão e tente novamente.'}


def register_monitor_source(now, body, ip):
    # Backward-compatible route; this still writes only to Oracle-local storage.
    payload = dict(body) if isinstance(body, dict) else {}
    payload['action'] = 'add'
    return manage_monitor_source(now, payload, ip)


# Read-only public metadata. The target host is hardcoded, and output is bounded.
_ARCHIVE_ID = re.compile(r'^[A-Za-z0-9_.-]{3,120}$')
_ARCHIVE_NAME = re.compile(r'\.(?:mp4|m4v|webm|ogv)$', re.I)
def archive_item_metadata(identifier):
    if not _ARCHIVE_ID.fullmatch(identifier) or '..' in identifier:
        raise ValueError('Identificador Archive inválido')
    url = 'https://archive.org/metadata/' + identifier
    req = urllib.request.Request(url, headers={'User-Agent': 'JOJOLibrary-Metadata/1.0', 'Accept': 'application/json'})
    with urllib.request.urlopen(req, timeout=8) as response:
        raw = response.read(2_000_001)
    if len(raw) > 2_000_000:
        raise ValueError('Metadados acima do limite')
    doc = json.loads(raw.decode('utf-8'))
    if str(doc.get('is_dark', '')).lower() in ('true', '1'):
        raise ValueError('Arquivo não está disponível para leitura pública')
    files = []
    for item in (doc.get('files') or [])[:1200]:
        name = str(item.get('name') or '')
        if not 1 <= len(name) <= 240 or not _ARCHIVE_NAME.search(name):
            continue
        # Accept subfolders, never traversal or ambiguous names.
        if any(part in ('', '.', '..') for part in name.split('/')):
            continue
        files.append({'name': name, 'size': str(item.get('size') or '')[:24],
                      'length': str(item.get('length') or '')[:24],
                      'source': str(item.get('source') or '')[:20]})
        if len(files) >= 140:
            break
    meta = doc.get('metadata') or {}
    return {'identifier': identifier, 'title': str(meta.get('title') or '')[:220],
            'files': files, 'detail': 'https://archive.org/details/' + identifier,
            'thumbnailUrl': 'https://archive.org/services/img/' + identifier}


def archive_search_metadata(query):
    # Metadata search results only; clips are never automatically linked.
    if not isinstance(query, str) or not 3 <= len(query.strip()) <= 100 or any(ord(c) < 32 for c in query):
        raise ValueError('Busca: informe entre 3 e 100 caracteres')
    from urllib.parse import urlencode
    terms = re.findall(r'[A-Za-z0-9À-ÿ]+', query)[:9]
    if not terms:
        raise ValueError('Busca sem termos reconhecidos')
    # Terms quoted to prevent arbitrary Archive query operators.
    q = ' AND '.join('title:"' + t + '"' for t in terms[:2]) + ' AND mediatype:movies'
    url = 'https://archive.org/advancedsearch.php?' + urlencode({'q': q, 'output': 'json', 'rows': 12,
                                 'fl[]': ['identifier', 'title', 'publicdate'], 'sort[]': 'publicdate desc'}, doseq=True)
    req = urllib.request.Request(url, headers={'User-Agent': 'JOJOLibrary-Metadata/1.0', 'Accept': 'application/json'})
    with urllib.request.urlopen(req, timeout=8) as response:
        raw = response.read(500_001)
    if len(raw) > 500_000:
        raise ValueError('Busca Archive acima do limite')
    doc = json.loads(raw.decode('utf-8'))
    result = []
    for it in (doc.get('response', {}).get('docs') or [])[:12]:
        identifier = str(it.get('identifier') or '')
        if _ARCHIVE_ID.fullmatch(identifier) and '..' not in identifier:
            result.append({'identifier': identifier, 'title': str(it.get('title') or identifier)[:160]})
    return {'items': result}


class Handler(BaseHTTPRequestHandler):
    server_version = 'JOJO-Control'
    sys_version = ''

    def setup(self):
        super().setup()
        self.connection.settimeout(8)

    def log_message(self, fmt, *args):
        # No user-submitted material, passwords, headers or query strings in logs.
        pass

    def client_ip(self):
        peer=self.client_address[0]
        if os.environ.get('JOJO_TRUST_LOCAL_PROXY')=='1' and ipaddress.ip_address(peer).is_loopback:
            forwarded=self.headers.get('X-Forwarded-For','').split(',')[-1].strip()
            try:return str(ipaddress.ip_address(forwarded))
            except ValueError:pass
        return peer

    def read_authorized(self, admin=True):
        auth=self.headers.get('Authorization','')
        if not auth.startswith('Bearer '):return False
        token=auth[7:]
        if token.startswith('js1_'):return verify_session(token)
        if not token.startswith('jm1_'):return False
        import jojo_chat
        if admin:return jojo_chat.is_admin(token)
        try:
            db=jojo_chat.connect()
            try:return bool(jojo_chat.session(db,token,int(time.time())))
            finally:db.close()
        except (OSError,ValueError,sqlite3.Error):return False

    def origin_ok(self):
        return self.headers.get('Origin', '').rstrip('/') in ORIGINS

    def respond(self, code, payload):
        data = json.dumps(payload, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store, private')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'no-referrer')
        if self.origin_ok():
            self.send_header('Access-Control-Allow-Origin', self.headers.get('Origin', '').rstrip('/'))
            self.send_header('Vary', 'Origin')
            self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
            self.send_header('Access-Control-Max-Age', '300')
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self):
        route=urlsplit(self.path).path
        if route in {'/api/jojo-monitor/'+x for x in ('archive/item','archive/search','review/metadata','review/state','links/status','candidates','report','ppvs/resolved','ppvs/status','sync/status','status','event-edits','sources')}:
            return self.respond(200 if self.origin_ok() else 403,{})
        # JOJO_PRIVATE_CHAT_V1
        if self.path == "/api/jojo-monitor/live/chat":
            return self.respond(200 if self.origin_ok() else 403, {})
        if self.path not in ('/api/jojo-monitor/request', '/api/jojo-monitor/approve', '/api/jojo-monitor/sync/request', '/api/jojo-monitor/links/request', '/api/jojo-monitor/review/action', '/api/jojo-monitor/event/edit', '/api/jojo-monitor/ppvs/request', '/api/jojo-monitor/links/resolve', '/api/jojo-monitor/review/metadata', '/api/jojo-monitor/ppvs/resolve', '/api/jojo-monitor/auth/session', '/api/jojo-monitor/auth/logout', '/api/jojo-monitor/ppvs/create', '/api/jojo-monitor/events/create', '/api/jojo-monitor/thumbnails/fill', '/api/jojo-monitor/thumbnails/upload', '/api/jojo-monitor/sources/add', '/api/jojo-monitor/sources/manage') or not self.origin_ok():
            return self.respond(403, {'message': 'Origem não autorizada'})
        self.respond(200, {})

    def do_GET(self):
        route=urlsplit(self.path).path
        # Only read-only paths may execute independently. Archive throttle and
        # sync/status mutate state and stay in the serialized legacy lane.
        if route in {'/api/jojo-monitor/'+x for x in ('approved','event-edits','trusted-sources','review/state','review/metadata','candidates','report','ppvs/status','ppvs/resolved','links/status','status','sources')}:
            return self._get_legacy()
        with lane(DIR,'admin'):return self._get_legacy()

    def _get_legacy(self):
        route=urlsplit(self.path).path
        private={'/api/jojo-monitor/'+x for x in ('archive/item','archive/search','review/metadata','review/state','links/status','candidates','report','ppvs/resolved','ppvs/status','sync/status','status')}
        if route in private and not self.read_authorized():return self.respond(403,{'message':'Sessão administrativa necessária'})
        if self.path.startswith('/api/jojo-monitor/archive/item?') or self.path.startswith('/api/jojo-monitor/archive/search?'):
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            # Keep a cooldown per IP to protect the small Oracle API service.
            now = time.monotonic()
            old = getattr(self.server, 'last_archive_lookup', {})
            old = {ip: t for ip, t in old.items() if now - t < 8}
            ip = self.client_ip()
            if now - old.get(ip, -100) < 1.5:
                return self.respond(429, {'message': 'Aguarde um instante para consultar o Archive novamente.'})
            old[ip] = now
            self.server.last_archive_lookup = old
            from urllib.parse import parse_qs
            parts = urlsplit(self.path)
            qs = parse_qs(parts.query)
            try:
                if parts.path == '/api/jojo-monitor/archive/item' and set(qs) == {'identifier'}:
                    return self.respond(200, archive_item_metadata(qs['identifier'][0]))
                if parts.path == '/api/jojo-monitor/archive/search' and set(qs) == {'query'}:
                    return self.respond(200, archive_search_metadata(qs['query'][0]))
                return self.respond(400, {'message': 'Parâmetros inválidos'})
            except (ValueError, TypeError):
                return self.respond(400, {'message': 'Identificador ou consulta Archive inválidos'})
            except (urllib.error.HTTPError, urllib.error.URLError, OSError, KeyError, json.JSONDecodeError):
                return self.respond(503, {'message': 'Internet Archive não respondeu à consulta de metadados'})
        if route == '/api/jojo-monitor/sources':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            code, data = monitor_sources_payload()
            return self.respond(code, data)
        if route == '/api/jojo-monitor/trusted-sources':
            from contextlib import closing
            from jojo_chat import DB as community_db
            from jojo_sources40 import public
            try:
                with closing(sqlite3.connect(community_db.resolve().as_uri()+'?mode=ro',uri=True,timeout=5)) as q:
                    return self.respond(200,public(q))
            except (OSError,sqlite3.Error):
                return self.respond(503,{'message':'Catálogo de fontes temporariamente indisponível'})
        if self.path == '/api/jojo-monitor/event-edits':
            # Public read-only overlay, as with /approved. Master Key is required to edit.
            try:
                return self.respond(200, editor_entries())
            except (OSError, ValueError):
                return self.respond(503, {'message': 'Edições temporariamente indisponíveis'})
        if self.path == '/api/jojo-monitor/review/metadata':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem nao autorizada'})
            return self.respond(200, review_metadata())
        if self.path == '/api/jojo-monitor/review/state':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            return self.respond(200, review_state())
        if self.path == '/api/jojo-monitor/ppvs/resolved':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem nao autorizada'})
            return self.respond(200, ppv_resolutions())
        if self.path == '/api/jojo-monitor/ppvs/status':
            if not self.origin_ok():
                return self.respond(403,{'message':'Origem não autorizada'})
            return self.respond(200,ppv_audit_status(now_ms()))
        if self.path == '/api/jojo-monitor/links/status':
            if not self.origin_ok():
                return self.respond(403,{'message':'Origem não autorizada'})
            return self.respond(200,health_status(now_ms()))
        if self.path == '/api/jojo-monitor/sync/status':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            return self.respond(200, sync_status(now_ms()))
        if self.path == '/api/jojo-monitor/candidates':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                raw = read_json(CANDIDATES_FILE, {'candidates': []})
                if not isinstance(raw, dict) or CANDIDATES_FILE.stat().st_size > 6_000_000:
                    raise ValueError('Arquivo indisponível')
                entries = raw.get('candidates', [])
                if not isinstance(entries, list):
                    raise ValueError('Formato inválido')
                safe = []
                for item in entries:
                    if not isinstance(item, dict):
                        continue
                    # Fonte removida do AutoMatch: descartar candidatos exclusivos,
                    # preservando os que tambem pertencem a outros perfis.
                    group = 'okru-group-57754900103204'
                    origins = item.get('sourceProfiles') or ([item.get('origin')] if item.get('origin') else [])
                    origins = [str(x) for x in origins if x]
                    if (str(item.get('origin') or '') == group or group in origins) and not any(x != group for x in origins) and not item.get('submittedForReview'):
                        continue
                    vid = str(item.get('videoId', ''))
                    platform = platform_of(item)
                    if not valid_source(platform, vid):
                        continue
                    title = str(item.get('title', ''))[:220]
                    image = str(item.get('thumbnailUrl', ''))[:700]
                    if not image.startswith('https://'):
                        image = ''
                    safe.append({'videoId': vid, 'platform': platform,
                                 'sourceKey': platform + ':' + vid, 'url': canonical_url(platform, vid),
                                 'title': title, 'duration': str(item.get('duration', ''))[:25],
                                 'publishedAt': str(item.get('publishedAt', ''))[:40],
                                 'lastSeenAt': str(item.get('lastSeenAt', ''))[:40],
                                 'firstSeenAt': str(item.get('firstSeenAt', ''))[:40],
                                 'thumbnailUrl': image,
                                 'review': str(item.get('review', 'pendente'))[:25],
                                 'sourceProfiles': [str(x)[:70] for x in origins if x != group][:10],
                                 'possibleEventIds': [str(x)[:180] for x in (item.get('possibleEventIds') or [])[:8]]})
                approvals = read_json(APPROVAL_FILE, {'approved': []}).get('approved', [])
                used = {(platform_of(x), str(x.get('videoId', ''))) for x in approvals if isinstance(x, dict)}
                safe = [x for x in safe if (x['platform'], x['videoId']) not in used]
                # Take the freshest observations, not the last 150 by ID/platform.
                safe.sort(key=lambda x: (x.get('lastSeenAt') or x.get('firstSeenAt') or x.get('publishedAt') or '',
                                         x.get('videoId') or ''), reverse=True)
                now = now_ms()
                st = load_state(now)
                used_links = int(st.get('reviewCount', 0) or 0) if st.get('reviewDay') == day_brazil(now) else 0
                return self.respond(200, {'candidates': safe, 'total': len(safe),
                                          'manualReviewRequired': True,
                                          'linksDailyLimit': LINK_DAILY_LIMIT,
                                          'linksUsedToday': used_links,
                                          'linksRemainingToday': max(0, LINK_DAILY_LIMIT - used_links)})
            except (OSError, TypeError, ValueError, json.JSONDecodeError):
                return self.respond(503, {'message': 'Candidatos locais indisponíveis'})
        if self.path == '/api/jojo-monitor/approved':
            # Public machine-readable queue contains only approved IDs, never secrets.
            try:
                rows = read_json(APPROVAL_FILE, {'approved': []}).get('approved', [])
                thumbs = candidate_thumbs()
                approved = []
                for x in rows:
                    if not isinstance(x, dict) or not valid_source(platform_of(x), str(x.get('videoId', ''))):
                        continue
                    row = {'videoId': str(x['videoId']), 'platform': platform_of(x),
                           'eventId': str(x['eventId']), 'approvedAt': str(x.get('approvedAt', ''))}
                    if platform_of(x)=='archive':
                        link=str(x.get('url') or '')
                        if not valid_archive_url(link, str(x['videoId'])):continue
                        row['url']=link
                    img = str(x.get('thumbnailUrl') or '') or thumbs.get((platform_of(x), str(x['videoId'])), '')
                    if img.startswith('https://'):
                        row['thumbnailUrl'] = img[:700]
                    approved.append(row)
                return self.respond(200, {'schemaVersion': 1, 'approved': approved[-5000:]})
            except (OSError, TypeError, ValueError, KeyError):
                return self.respond(503, {'message': 'Fila indisponível'})
        if self.path == '/api/jojo-monitor/report':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                # The public endpoint intentionally exposes ONLY non-sensitive
                # monitor metadata. Never expose session, candidates or link health.
                if MONITOR_REPORT.stat().st_size > 2_000_000:
                    raise ValueError('Relatório acima do limite')
                report = read_json(MONITOR_REPORT, None)
                if not isinstance(report, dict):
                    raise ValueError('Relatório inválido')
                profiles = []
                for item in (report.get('profiles') or [])[:30]:
                    if not isinstance(item, dict):
                        continue
                    profiles.append({key: item.get(key) for key in ('id', 'label', 'url', 'state', 'found')})
                counts = report.get('counts') if isinstance(report.get('counts'), dict) else {}
                safe_counts = {key: counts.get(key, 0) for key in
                               ('profilesConfigured', 'profilesReadable', 'candidatesPendingReview',
                                'linksUnavailable', 'newCandidates')}
                return self.respond(200, {'checkedAt': report.get('checkedAt'),
                                          'profiles': profiles, 'counts': safe_counts,
                                          'origin': 'oracle', 'publishMode': 'dry-run',
                                          'phase': report.get('phase'), 'attempt': monitor_attempt()})
            except (OSError, ValueError, TypeError, json.JSONDecodeError):
                return self.respond(503, {'message': 'Relatório local indisponível'})
        if self.path != '/api/jojo-monitor/status':
            return self.respond(404, {'message': 'Rota não encontrada'})
        if not self.origin_ok():
            return self.respond(403, {'message': 'Origem não autorizada'})
        now = now_ms()
        self.respond(200, status_payload(load_state(now), now))

    def do_POST(self):
        with lane(DIR,'community' if self.path=='/api/jojo-monitor/live/chat' else 'admin'):
            return self._post_legacy()

    def _post_legacy(self):
        # JOJO_PRIVATE_CHAT_V1
        if self.path == "/api/jojo-monitor/live/chat":
            import jojo_chat
            return jojo_chat.handle(self)
        if self.path == '/api/jojo-monitor/thumbnails/upload':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 2_800_000 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, UnicodeError):
                return self.respond(400, {'message': 'Imagem inválida'})
            code, result = upload_thumbnail(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path == '/api/jojo-monitor/sources/add':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 2200 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            code, result = register_monitor_source(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path == '/api/jojo-monitor/sources/manage':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 2200 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido de fonte inválido'})
            code, result = manage_monitor_source(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path in ('/api/jojo-monitor/auth/session', '/api/jojo-monitor/auth/logout'):
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 512 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                data = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(data, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            now = int(time.time())
            if self.path.endswith('/logout'):
                token = data.get('token', '')
                if isinstance(token, str) and re.fullmatch(r'js1_[A-Za-z0-9_-]{40,90}', token):
                    records = _session_records(now)
                    records.pop(_session_digest(token), None)
                    write_json(ADMIN_SESSIONS_FILE, {'schemaVersion': 1, 'sessions': records})
                return self.respond(200, {'message': 'Sessão encerrada'})
            secret = data.get('key', '')
            if not isinstance(secret, str) or not 1 <= len(secret) <= 128 or secret.startswith('js1_'):
                return self.respond(400, {'message': 'Master Key inválida'})
            state = load_state(now)
            failures = state.get('failed', [])
            ip = self.client_ip()
            if len(failures) >= MAX_GLOBAL_FAILURES or sum(x.get('ip') == ip for x in failures) >= MAX_IP_FAILURES:
                return self.respond(429, {'message': 'Muitas tentativas. Aguarde alguns minutos'})
            if not verify_master(secret):
                failures.append({'at': now, 'ip': ip})
                state['failed'] = failures
                write_json(STATE_FILE, state)
                return self.respond(401, {'message': 'Master Key incorreta'})
            state['failed'] = []
            write_json(STATE_FILE, state)
            token = 'js1_' + secrets.token_urlsafe(36)
            expiry = now + ADMIN_SESSION_TTL
            sessions = _session_records(now)
            sessions[_session_digest(token)] = {'createdAt': now, 'expiresAt': expiry,
                'passwordVersion': _password_version()}
            # Avoid unlimited accumulation on active accounts.
            if len(sessions) > 48:
                sessions = dict(sorted(sessions.items(), key=lambda x: x[1]['createdAt'])[-48:])
            write_json(ADMIN_SESSIONS_FILE, {'schemaVersion': 1, 'sessions': sessions})
            return self.respond(200, {'sessionToken': token, 'expiresAt': expiry * 1000,
                                      'message': 'Master Key autenticada nesta sessão'})
        if self.path in ('/api/jojo-monitor/links/resolve', '/api/jojo-monitor/review/metadata', '/api/jojo-monitor/ppvs/resolve'):
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem nao autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 2200 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido invalido'})
            if self.path.endswith('/links/resolve'):
                code, result = change_health_resolution(now_ms(), body, self.client_ip())
            elif self.path.endswith('/ppvs/resolve'):
                code, result = change_ppv_resolution(now_ms(), body, self.client_ip())
            else:
                code, result = change_review_metadata(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path == '/api/jojo-monitor/events/create':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 12000 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            code, result = create_review_event(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path == '/api/jojo-monitor/ppvs/create':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 10000 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            code, result = create_missing_ppv(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path == '/api/jojo-monitor/thumbnails/fill':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 60000 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            code, result = fill_thumbnails(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path == '/api/jojo-monitor/event/edit':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 35000 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            status, result = edit_event(now_ms(), body, self.client_ip())
            return self.respond(status, result)
        if self.path == '/api/jojo-monitor/review/action':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 48_000 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, UnicodeError, TypeError, AttributeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            ip = self.client_ip()
            status, payload = change_review_state(now_ms(), body, ip)
            return self.respond(status, payload)
        if self.path == '/api/jojo-monitor/ppvs/request':
            if not self.origin_ok():
                return self.respond(403,{'message':'Origem não autorizada'})
            try:
                size=int(self.headers.get('Content-Length','-1'))
                if not 1<=size<=512 or self.headers.get('Content-Type','').split(';')[0].strip().lower()!='application/json':
                    raise ValueError()
                data=json.loads(self.rfile.read(size).decode('utf-8'))
                key=data.get('key')
                if not isinstance(key,str) or not 1<=len(key)<=128:raise ValueError()
            except (ValueError,TypeError,AttributeError,UnicodeError):
                return self.respond(400,{'message':'Pedido inválido'})
            now=now_ms()
            state=load_state(now)
            attempts=state.get('failed',[])
            if (len(attempts)>=MAX_GLOBAL_FAILURES or sum(x.get('ip')==self.client_ip() for x in attempts)>=MAX_IP_FAILURES) and not verified_admin_session(key):
                return self.respond(429,{'message':'Muitas tentativas; aguarde 15 minutos.'})
            if not verify(key):
                attempts.append({'at':now,'ip':self.client_ip()})
                state['failed']=attempts
                write_json(STATE_FILE,state)
                return self.respond(401,{'message':'Master Key incorreta'})
            state['failed']=[]
            write_json(STATE_FILE,state)
            code,payload=ppv_audit_dispatch(now)
            return self.respond(code,payload)
        if self.path == '/api/jojo-monitor/links/request':
            if not self.origin_ok():
                return self.respond(403,{'message':'Origem não autorizada'})
            try:
                length=int(self.headers.get('Content-Length','-1'))
                if not 1<=length<=512 or self.headers.get('Content-Type','').split(';')[0].strip().lower()!='application/json':
                    raise ValueError()
                obj=json.loads(self.rfile.read(length).decode('utf-8'))
                key=obj.get('key','')
                if not isinstance(key,str) or not 1<=len(key)<=128:
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400,{'message':'Pedido inválido'})
            code,payload=health_request(now_ms(),key,self.client_ip())
            return self.respond(code,payload)
        if self.path == '/api/jojo-monitor/sync/request':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 512 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                key = body.get('key', '')
                if not isinstance(key, str) or not 1 <= len(key) <= 128:
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            now = now_ms()
            state = load_state(now)
            # Existing global failed-attempt protection, shared with other Master Key requests.
            fails = state.get('failed', [])
            if len(fails) >= MAX_GLOBAL_FAILURES and not verified_admin_session(key):
                return self.respond(429, {'message': 'Muitas tentativas. Aguarde 15 minutos.'})
            if not verify(key):
                if key.startswith(('jm1_','js1_')):
                    return self.respond(401, {'message': 'Sessão administrativa expirada. Autentique-se novamente.'})
                fails.append({'at': now, 'ip': self.client_ip()})
                state['failed'] = fails
                write_json(STATE_FILE, state)
                return self.respond(401, {'message': 'Master Key incorreta'})
            state['failed'] = []
            write_json(STATE_FILE, state)
            code, payload = sync_dispatch(now)
            return self.respond(code, payload)
        if self.path == '/api/jojo-monitor/approve':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
            except ValueError:
                length = -1
            if not (1 <= length <= 1500) or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                return self.respond(400, {'message': 'Pedido inválido'})
            try:
                obj = json.loads(self.rfile.read(length).decode('utf-8'))
                key = obj.get('key', '')
                video_id = str(obj.get('videoId', ''))
                platform = str(obj.get('platform') or 'okru').lower()
                event_id = str(obj.get('eventId', ''))
                consent = obj.get('rightsConfirmed') is True
                manual_url = str(obj.get('manualUrl', '') or '')
                manual_thumb = str(obj.get('thumbnailUrl', '') or '')
                if not isinstance(key, str) or not 1 <= len(key) <= 128:
                    raise ValueError('Chave inválida')
                if not valid_source(platform, video_id):
                    raise ValueError('Vídeo inválido')
                if platform == 'archive' and not valid_archive_url(manual_url, video_id):
                    raise ValueError('URL do Internet Archive inválida ou não corresponde ao identificador')
                if not re.fullmatch(r'[A-Za-z0-9:_-]{8,180}', event_id) or not consent:
                    raise ValueError('Confirmação necessária')
            except (ValueError, TypeError, KeyError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Dados ou confirmação inválidos'})
            now = now_ms()
            state = load_state(now)
            ip = self.client_ip()
            fails = state.get('failed', [])
            if (sum(f.get('ip') == ip for f in fails) >= MAX_IP_FAILURES or len(fails) >= MAX_GLOBAL_FAILURES) and not verified_admin_session(key):
                return self.respond(429, {'message': 'Muitas tentativas. Tente novamente em 15 minutos.'})
            if not verify(key):
                fails.append({'at': now, 'ip': ip})
                state['failed'] = fails
                write_json(STATE_FILE, state)
                return self.respond(401, {'message': 'Master Key incorreta'})
            if state.get('reviewDay') != day_brazil(now):
                state['reviewDay'], state['reviewCount'] = day_brazil(now), 0
            try:
                existing_approvals=read_json(APPROVAL_FILE, {'approved': []}).get('approved', [])
                todays=sum(1 for a in existing_approvals if isinstance(a,dict) and approval_day(a.get('approvedAt'))==day_brazil(now))
                state['reviewCount']=max(todays,int(state.get('reviewCount',0)))
            except (OSError, ValueError, TypeError, AttributeError):
                return self.respond(503, {'message':'Não foi possível conferir a cota de aprovações'})
            if int(state.get('reviewCount', 0)) >= LINK_DAILY_LIMIT:
                return self.respond(429, {'message': 'Limite de 60 vinculações de vídeos por dia'})
            try:
                candidates = read_json(CANDIDATES_FILE, {'candidates': []}).get('candidates', [])
                from jojo_garimpo1922 import possible_part
                if any(platform_of(c) == platform and str(c.get('videoId', '')) == video_id and possible_part(c) for c in candidates if isinstance(c, dict)):
                    return self.respond(409, {'message': 'Possível parte de evento: use o editor de fontes numeradas.'})
                if not any(platform_of(c) == platform and str(c.get('videoId', '')) == video_id
                           for c in candidates if isinstance(c, dict)):
                    # Archive candidates come from GitHub's metadata-only feed, not Oracle's OK.ru scan.
                    if platform != 'archive' and manual_url != canonical_url(platform, video_id):
                        return self.respond(404, {'message': 'Candidato não encontrado. Informe o link manual canônico do provedor.'})
                old = read_json(APPROVAL_FILE, {'approved': []})
                approved = old.get('approved', [])
                if not isinstance(approved, list):
                    raise ValueError('Fila inválida')
                duplicate = next((x for x in approved if isinstance(x, dict)
                                  and platform_of(x) == platform and str(x.get('videoId')) == video_id), None)
                if duplicate:
                    if str(duplicate.get('eventId') or '') == event_id:
                        return self.respond(200, {'message': 'Esta fonte já está vinculada a este evento; nenhuma duplicação foi criada.',
                                                  'alreadyApproved': True, 'eventId': event_id})
                    return self.respond(409, {'message': 'Esta fonte já tem aprovação registrada em outro evento',
                                              'alreadyApproved': True, 'eventId': duplicate.get('eventId')})
                # The editor keeps tombstones separately from the approval ledger.
                # Count only approvals still active on this exact event. Never erase
                # the ledger: daily quota, duplicate checks and history depend on it.
                edit = editor_entries()['events'].get(event_id, {})
                removed = edit.get('removed', [])
                if not isinstance(removed, list) or any(not isinstance(k, str) for k in removed):
                    raise ValueError('Remoções inválidas')
                removed = set(removed)
                active_keys = {platform_of(x) + '|' + str(x.get('videoId', ''))
                               for x in approved if isinstance(x, dict)
                               and x.get('eventId') == event_id
                               and valid_source(platform_of(x), str(x.get('videoId', '')))} - removed
                if platform + '|' + video_id in removed:
                    return self.respond(409, {'message': 'Fonte removida deste evento. Use o editor para restaurar.'})
                if len(active_keys) >= 5:
                    return self.respond(409, {'message': 'Limite de 5 fontes aprovadas ativas por evento'})
                record = {'eventId': event_id, 'videoId': video_id, 'platform': platform,
                          'approvedAt': iso_utc(now)}
                if platform == 'archive':
                    record['url']=manual_url
                    record['thumbnailUrl']='https://archive.org/services/img/'+manual_url.split('/')[4]
                thumb = allowed_thumbnail(candidate_thumbs().get((platform, video_id))) or allowed_thumbnail(manual_thumb) or record.get('thumbnailUrl')
                if thumb:
                    record['thumbnailUrl'] = thumb
                approved.append(record)
                write_json(APPROVAL_FILE, {'schemaVersion': 1, 'approved': approved[-5000:]})
                from jojo_notes_sync21 import source_committed
                source_committed(event_id,now)
                state['reviewCount'] = int(state.get('reviewCount', 0)) + 1
                state['failed'] = []
                try:
                    write_json(STATE_FILE, state)
                except OSError:
                    # Approval is already durable; the next request recomputes the daily count.
                    pass
                return self.respond(202, {'message': 'Aprovação recebida. GitHub Actions publicará após validação.',
                                          'approvedAt': iso_utc(now)})
            except (OSError, TypeError, ValueError):
                return self.respond(503, {'message': 'Não foi possível registrar a aprovação'})
        if self.path != '/api/jojo-monitor/request':
            return self.respond(404, {'message': 'Rota não encontrada'})
        if not self.origin_ok():
            return self.respond(403, {'message': 'Origem não autorizada'})
        try:
            length = int(self.headers.get('Content-Length', '-1'))
        except ValueError:
            length = -1
        if not (1 <= length <= 512) or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
            return self.respond(400, {'message': 'Pedido inválido'})
        try:
            obj = json.loads(self.rfile.read(length).decode('utf-8'))
            secret = obj.get('key', '')
            if not isinstance(secret, str) or not (1 <= len(secret) <= 128):
                raise ValueError()
        except (ValueError, UnicodeError, AttributeError, TypeError):
            return self.respond(400, {'message': 'Pedido inválido'})
        now = now_ms()
        state = load_state(now)
        # Remote address is always 127.0.0.1 behind Caddy. Caddy sanitizes XFF;
        # keep a global failure ceiling as defense against forged or varied IPs.
        ip = self.client_ip()
        fails = state.get('failed', [])
        ip_fails = sum(f.get('ip') == ip for f in fails)
        if (ip_fails >= MAX_IP_FAILURES or len(fails) >= MAX_GLOBAL_FAILURES) and not verified_admin_session(secret):
            return self.respond(429, {'message': 'Muitas tentativas. Tente novamente em 15 minutos.'})
        if not verify(secret):
            fails.append({'at': now, 'ip': ip})
            state['failed'] = fails
            write_json(STATE_FILE, state)
            return self.respond(401, {'message': 'Chave incorreta'})
        current = status_payload(state, now)
        if current['running'] or current['queued']:
            return self.respond(409, {'message': 'Já existe uma verificação em andamento ou na fila'})
        if current['remainingToday'] == 0:
            return self.respond(429, {'message': 'Limite de 3 atualizações manuais atingido hoje'})
        if current['cooldownSeconds']:
            return self.respond(429, {'message': 'Aguarde o intervalo entre solicitações',
                                      'retryAfterSeconds': current['cooldownSeconds']})
        try:
            fd = os.open(str(TRIGGER_FILE), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            with os.fdopen(fd, 'w') as out:
                out.write(iso_utc(now) + '\n')
        except FileExistsError:
            return self.respond(409, {'message': 'Verificação já solicitada'})
        except OSError:
            return self.respond(503, {'message': 'Não foi possível agendar o monitor'})
        state['day'] = day_brazil(now)
        state['count'] = int(state.get('count', 0) or 0) + 1
        state['lastAt'] = now
        state['failed'] = []
        write_json(STATE_FILE, state)
        self.respond(202, {'message': 'Solicitação aceita. Monitor será iniciado pela Oracle.',
                           'usedToday': state['count'], 'dailyLimit': DAILY_LIMIT})


def main():
    if not PASSWORD_FILE.is_file():
        raise SystemExit('Configure a chave privada com set_password.py antes de iniciar a API.')
    if not ORIGINS or any(not origin.startswith('https://') for origin in ORIGINS):
        raise SystemExit('JOJO_ALLOWED_ORIGIN deve usar HTTPS.')
    server=BoundedHTTPServer if os.environ.get("JOJO_API_CONCURRENT","0")=="1" else HTTPServer
    server((HOST, PORT), Handler).serve_forever(poll_interval=0.5)


if __name__ == '__main__':
    main())


def review_state():
    raw = read_json(REVIEW_FILE, {})
    if not isinstance(raw, dict):
        raw = {}
    trash = raw.get('trash') if isinstance(raw.get('trash'), dict) else {}
    purged = raw.get('purged') if isinstance(raw.get('purged'), list) else []
    safe_trash = {}
    for key, value in trash.items():
        if REVIEW_KEY_PATTERN.fullmatch(key) and isinstance(value, dict):
            safe_trash[key] = {
                't': str(value.get('t', ''))[:160],
                'd': str(value.get('d', ''))[:25],
                'ts': int(value.get('ts', 0) or 0),
                'th': str(value.get('th', ''))[:700] if str(value.get('th', '')).startswith('https://') else ''
            }
    safe_purged = list(dict.fromkeys(k for k in purged if isinstance(k, str) and REVIEW_KEY_PATTERN.fullmatch(k)))
    return {'schemaVersion': 1, 'trash': safe_trash, 'purged': safe_purged, 'shared': True}


def change_review_state(now, body, ip):
    key = body.get('key', '')
    if not isinstance(key, str) or not 1 <= len(key) <= 128:
        return 400, {'message': 'Master Key inválida'}
    st = load_state(now)
    failures = st.get('failed', [])
    if (len(failures) >= MAX_GLOBAL_FAILURES or sum(x.get('ip') == ip for x in failures) >= MAX_IP_FAILURES) and not verified_admin_session(key):
        return 429, {'message': 'Muitas tentativas; aguarde alguns minutos'}
    if not verify(key):
        failures.append({'at': now, 'ip': ip})
        st['failed'] = failures
        write_json(STATE_FILE, st)
        return 401, {'message': 'Master Key incorreta'}
    st['failed'] = []
    write_json(STATE_FILE, st)
    action = str(body.get('action', ''))
    if action not in ('trash', 'restore', 'purge', 'restore_all', 'empty_trash', 'restore_purged', 'import'):
        return 400, {'message': 'Ação inválida'}
    items = body.get('items', [])
    if not isinstance(items, list) or len(items) > 250:
        return 400, {'message': 'Lote inválido (máximo 250)'}
    current = review_state()
    trash, purged = current['trash'], set(current['purged'])
    if action in ('trash', 'restore', 'purge', 'import'):
        for item in items:
            if not isinstance(item, dict):
                continue
            k = str(item.get('key', ''))
            if not REVIEW_KEY_PATTERN.fullmatch(k):
                continue
            if action in ('trash', 'import'):
                if k not in purged:
                    trash[k] = {
                        't': str(item.get('t', ''))[:160],
                        'd': str(item.get('d', ''))[:25],
                        'th': str(item.get('th', ''))[:700] if str(item.get('th', '')).startswith('https://') else '',
                        'ts': int(now * 1000),
                    }
            elif action == 'restore':
                trash.pop(k, None)
                purged.discard(k)
            else:
                trash.pop(k, None)
                purged.add(k)
    elif action == 'restore_all':
        trash.clear()
    elif action == 'empty_trash':
        purged.update(trash.keys())
        trash.clear()
    elif action == 'restore_purged':
        purged.clear()
    current = {'schemaVersion': 1, 'trash': trash, 'purged': sorted(purged)}
    try:
        write_json(REVIEW_FILE, current)
        current['shared'] = True
        return 200, current
    except OSError:
        return 503, {'message': 'Não foi possível salvar revisão na Oracle'}


def now_ms():
    return int(time.time())


def iso_utc(epoch):
    return dt.datetime.fromtimestamp(epoch, dt.timezone.utc).isoformat().replace('+00:00', 'Z')


def approval_day(value):
    try:return day_brazil(dt.datetime.strptime(str(value),'%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=dt.timezone.utc).timestamp())
    except ValueError:return ''

def day_brazil(epoch):
    return dt.datetime.fromtimestamp(epoch, BR_TZ).date().isoformat()


def read_json(path, fallback):
    try:
        with path.open('r', encoding='utf-8') as f:
            return json.load(f)
    except FileNotFoundError:
        return fallback


def write_json(path, data):
    # Atomic private update: 0600 and same filesystem.
    fd, tmp = tempfile.mkstemp(prefix=path.name+'.', suffix='.tmp', dir=str(path.parent))
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False)
            f.write('\n'); f.flush(); os.fsync(f.fileno())
        os.replace(tmp, str(path))
    finally:
        if os.path.exists(tmp):os.unlink(tmp)


def load_state(now):
    raw = read_json(STATE_FILE, {})
    day = day_brazil(now)
    if raw.get('day') != day:
        raw['day'], raw['count'] = day, 0
    raw['failed'] = [f for f in raw.get('failed', [])
                     if isinstance(f, dict) and now - int(f.get('at', 0)) < LOCK_SECONDS]
    return raw


def running():
    try:
        value = subprocess.check_output(
            ['/bin/systemctl', 'show', '-p', 'ActiveState', '--value', 'jojo-okru-docker.service'],
            stderr=subprocess.DEVNULL, timeout=2).decode().strip()
        return value in ('active', 'activating', 'reloading')
    except (OSError, subprocess.SubprocessError):
        # Fail closed if systemd cannot be queried.
        return True


def _password_version():
    try:
        return hashlib.sha256(PASSWORD_FILE.read_bytes()).hexdigest()
    except OSError:
        return ''


def _session_digest(token):
    return hashlib.sha256(token.encode('ascii')).hexdigest()


def _session_records(now):
    try:
        raw = read_json(ADMIN_SESSIONS_FILE, {'sessions': {}})
        items = raw.get('sessions', {}) if isinstance(raw, dict) else {}
        if not isinstance(items, dict):
            return {}
        version = _password_version()
        return {key: value for key, value in items.items()
                if isinstance(value, dict) and int(value.get('expiresAt', 0)) > now
                and int(value.get('createdAt', 0)) + ADMIN_SESSION_ABSOLUTE_MAX > now
                and value.get('passwordVersion') == version}
    except (OSError, ValueError, TypeError):
        return {}


def verify_session(token):
    if not isinstance(token, str) or not re.fullmatch(r'js1_[A-Za-z0-9_-]{40,90}', token):
        return False
    item = _session_records(int(time.time())).get(_session_digest(token))
    return bool(item)


def monitor_attempt():
    try:
        data=read_json(MONITOR_REPORT.with_name('monitor_attempt.json'), {})
        if not isinstance(data, dict): return {}
        return {k:str(data.get(k,''))[:80] for k in ('state','at','errorType')}
    except (OSError,ValueError,TypeError): return {}


def verified_admin_session(secret):
    return isinstance(secret,str) and secret.startswith(('jm1_','js1_')) and verify(secret)

def verify(secret):
    if not isinstance(secret, str):
        return False
    if secret.startswith('jm1_'):
        import jojo_chat
        return jojo_chat.is_admin(secret)
    if secret.startswith('js1_'):
        return verify_session(secret)
    return verify_master(secret)


def verify_master(secret):
    try:
        creds = read_json(PASSWORD_FILE, {})
        salt = bytes.fromhex(creds['salt'])
        target = bytes.fromhex(creds['hash'])
        n = int(creds['iterations'])
        if not (150000 <= n <= 2000000):
            return False
        candidate = hashlib.pbkdf2_hmac('sha256', secret.encode('utf-8'), salt, n)
        return hmac.compare_digest(target, candidate)
    except (KeyError, ValueError, TypeError, UnicodeError, OSError):
        return False


def status_payload(state, now):
    last = int(state.get('lastAt', 0) or 0)
    remain = max(0, COOLDOWN - (now - last)) if last else 0
    active = running()
    queued = TRIGGER_FILE.exists()
    used = int(state.get('count', 0) or 0)
    return {'autoEveryHours': 2, 'dailyLimit': DAILY_LIMIT,
            'usedToday': used, 'remainingToday': max(0, DAILY_LIMIT - used),
            'cooldownSeconds': remain, 'running': active, 'queued': queued,
            'lastManualAt': iso_utc(last) if last else None,
            'canRequest': used < DAILY_LIMIT and not remain and not active and not queued}



def github_token():
    # Token is never included in API responses or server logs.
    try:
        return GITHUB_TOKEN_FILE.read_text(encoding='utf-8').strip()
    except OSError:
        return ''


def github_request(path, token, method='GET', body=None):
    url = 'https://api.github.com/repos/' + GITHUB_REPO + path
    headers = {'Accept': 'application/vnd.github+json', 'User-Agent': 'JOJO-Library-Sync/1',
               'X-GitHub-Api-Version': '2022-11-28', 'Authorization': 'Bearer ' + token}
    if body is not None:
        headers['Content-Type'] = 'application/json'
    request = urllib.request.Request(url, data=body, headers=headers, method=method)
    with urllib.request.urlopen(request, timeout=8) as response:
        data = response.read(300000)
        return response.status, json.loads(data.decode('utf-8')) if data else {}


def workflow_runs(token):
    _, data = github_request('/actions/workflows/' + GITHUB_WORKFLOW + '/runs?event=workflow_dispatch&per_page=12', token)
    return data.get('workflow_runs', []) if isinstance(data, dict) else []


def read_sync_state():
    raw = read_json(SYNC_FILE, {})
    return raw if isinstance(raw, dict) else {}


def sync_status(now, refresh=True):
    if not refresh or not SYNC_LOCK.acquire(False):
        return _sync_status(now, False)
    try:
        return _sync_status(now, True)
    finally:
        SYNC_LOCK.release()


def _sync_status(now, refresh):
    state = read_sync_state()
    phase = state.get('status', 'idle')
    token = github_token()
    if refresh and token and phase in ('queued', 'in_progress', 'dispatch_pending', 'confirmation_pending'):
        try:
            found = None
            for run in workflow_runs(token):
                if not isinstance(run, dict):
                    continue
                rid = int(run.get('id') or 0)
                if state.get('runId') and rid == int(state['runId']):
                    found = run
                    break
                # GitHub dispatch returns HTTP 204 without a run ID. The workflow
                # uses a unique run-name marker, so other simultaneous runs cannot
                # be mistaken for this administrator's request.
                if not state.get('runId') and state.get('requestId') and str(run.get('display_title') or '') == 'JOJO Sync ' + state['requestId']:
                    found = run
                    break
            if found:
                state['runId'] = int(found['id'])
                phase = str(found.get('status') or 'queued')
                if phase == 'completed':
                    phase = 'success' if found.get('conclusion') == 'success' else 'failure'
                    state['conclusion'] = str(found.get('conclusion') or 'unknown')[:40]
                    state['completedAt'] = iso_utc(now)
                else:
                    phase = 'in_progress' if phase == 'in_progress' else 'queued'
                state['status'] = phase
                state.pop('githubError',None)
                write_json(SYNC_FILE, state)
        except urllib.error.HTTPError as exc:
            state['githubError']=github_error(exc.code)
            write_json(SYNC_FILE,state)
        except (OSError, ValueError, TypeError, urllib.error.URLError, KeyError):
            state['githubError']='Falha na consulta ao status do GitHub.'
            write_json(SYNC_FILE,state)
    latest = int(state.get('requestedEpoch') or 0)
    if refresh and latest and now - latest > 1800 and state.get('status') in ('queued', 'in_progress'):
        # Do not report success or block manual dispatch forever if GitHub data is unavailable.
        state['status'] = 'unknown'
        write_json(SYNC_FILE, state)
    cooldown = max(0, SYNC_COOLDOWN - (now - latest)) if latest else 0
    return {'configured': bool(token), 'status': state.get('status', 'idle'),
            'cooldownSeconds': cooldown, 'runId': state.get('runId'),
            'requestedAt': state.get('requestedAt'), 'completedAt': state.get('completedAt'),
            'conclusion': state.get('conclusion'), 'autoEveryMinutes': 60,
            'canRequest': bool(token) and not cooldown and state.get('status') not in ('queued', 'in_progress', 'dispatch_pending', 'confirmation_pending'),
            'requestId':state.get('requestId'),
            'message': 'Token GitHub não configurado na Oracle' if not token else state.get('githubError','')}


def ppv_audit_status(now):
    """Daily official programme runs independently. Only manual requests use Master Key."""
    state=read_json(PPV_AUDIT_REQUEST_FILE,{})
    if not isinstance(state,dict):state={}
    last=int(state.get('requestedEpoch') or 0)
    cooldown=max(0,PPV_AUDIT_COOLDOWN-(now-last)) if last else 0
    return {'configured':bool(github_token()),'requestedAt':state.get('requestedAt'),
            'cooldownSeconds':cooldown,'canRequest':bool(github_token()) and not cooldown,
            'autoEveryHours':24,'lastResult':'solicitado' if last else 'ainda não solicitado'}


def ppv_audit_dispatch(now):
    token=github_token()
    if not token:return 503,{'message':'Token GitHub indisponível na Oracle.'}
    st=ppv_audit_status(now)
    if st['cooldownSeconds']:
        return 429,{'message':'Aguarde 10 minutos entre auditorias manuais.'}
    try:
        github_request('/actions/workflows/'+PPV_AUDIT_WORKFLOW+'/dispatches',token,
                       method='POST',body=json.dumps({'ref':'main'}).encode('utf-8'))
    except urllib.error.HTTPError as exc:
        if exc.code in (401,403):return 503,{'message':'Token sem permissão Actions: Read and write.'}
        if exc.code==404:return 503,{'message':'Workflow de auditoria não encontrado no branch main.'}
        return 503,{'message':'GitHub recusou auditoria (HTTP '+str(exc.code)+').' }
    except (OSError,ValueError,urllib.error.URLError):
        return 503,{'message':'Não foi possível solicitar a auditoria ao GitHub.'}
    st={'requestedEpoch':now,'requestedAt':iso_utc(now)}
    write_json(PPV_AUDIT_REQUEST_FILE,st)
    return 202,{'message':'Auditoria solicitada no GitHub. Os resultados serão publicados após conclusão; nenhum vídeo foi aprovado.','requestedAt':st['requestedAt']}


def github_error(code):
    reasons={401:'Autenticação recusada',403:'Permissão ou acesso recusado',404:'Workflow ou repositório indisponível',
             422:'O GitHub rejeitou o branch ou os parâmetros',429:'Limite de solicitações atingido'}
    return 'GitHub HTTP {} · {}'.format(code,reasons.get(code,'Resposta inesperada'))


def sync_dispatch(now):
    if not SYNC_LOCK.acquire(False):
        return 409,{'message':'Existe uma sincronização em andamento.'}
    try:
        return _sync_dispatch(now)
    finally:
        SYNC_LOCK.release()


def _sync_dispatch(now):
    token=github_token()
    if not token:
        return 503,{'message':'Configure o token GitHub na Oracle antes de sincronizar.'}
    state=read_sync_state()
    active=('queued','in_progress','dispatch_pending','confirmation_pending')
    if state.get('status') in active:
        _sync_status(now,True)
        state=read_sync_state()
        if state.get('status') in active:
            return 409,{'message':'Sincronização em andamento ou aguardando confirmação pelo GitHub.',
                        'requestId':state.get('requestId')}
    last=int(state.get('requestedEpoch') or 0)
    if last and now-last<SYNC_COOLDOWN:
        return 429,{'message':'Aguarde 2 minutos entre sincronizações.',
                    'retryAfterSeconds':SYNC_COOLDOWN-(now-last)}
    request_id=secrets.token_hex(10)
    state=dict(status='dispatch_pending',requestedEpoch=now,requestedAt=iso_utc(now),requestId=request_id,
               runId=None,completedAt=None,conclusion=None)
    write_json(SYNC_FILE,state)
    try:
        code,payload=github_request('/actions/workflows/'+GITHUB_WORKFLOW+'/dispatches',token,
                                    method='POST',body=json.dumps({'ref':'main','inputs':{'request_id':request_id}}).encode('utf-8'))
    except urllib.error.HTTPError as exc:
        state['status']='dispatch_rejected' if exc.code<500 else 'confirmation_pending'
        state['githubError']=github_error(exc.code)
        write_json(SYNC_FILE,state)
        return 503,{'message':state['githubError'],'githubStatus':exc.code,'requestId':request_id}
    except (OSError, ValueError, TypeError, urllib.error.URLError):
        code=0
        payload={}
    if code not in (200,202,204):
        state['status']='confirmation_pending'
        state['githubError']='Aceite não confirmado. A Oracle consultará o GitHub pelo ID antes de permitir outro disparo.'
        write_json(SYNC_FILE,state)
        return 503,{'message':state['githubError'],'requestId':request_id}
    run_id=payload.get('workflow_run_id') if isinstance(payload,dict) else None
    state.update(status='queued',runId=run_id if type(run_id) is int and run_id>0 else None)
    write_json(SYNC_FILE,state)
    return 202,{'message':'GitHub aceitou o disparo. A execução está na fila.',
                'requestedAt':state['requestedAt'],'requestId':request_id}


def health_running():
    try:
        value = subprocess.check_output(
            ['/bin/systemctl','show','-p','ActiveState','--value','jojo-link-health.service'],
            stderr=subprocess.DEVNULL, timeout=2).decode().strip()
        return value in ('active','activating','reloading')
    except (OSError,subprocess.SubprocessError):
        return False




def _authenticated_edit(now, body, ip):
    """Verifica Master Key e usa a mesma protecao contra tentativas dos demais edits."""
    key = body.get('key')
    if not isinstance(key, str) or not 1 <= len(key) <= 128:
        return 400, {'message': 'Master Key invalida'}
    st = load_state(now)
    fails = st.get('failed', [])
    if (len(fails) >= MAX_GLOBAL_FAILURES or sum(x.get('ip') == ip for x in fails) >= MAX_IP_FAILURES) and not verified_admin_session(key):
        return 429, {'message': 'Muitas tentativas; aguarde alguns minutos'}
    if not verify(key):
        fails.append({'at': now, 'ip': ip})
        st['failed'] = fails
        write_json(STATE_FILE, st)
        return 401, {'message': 'Master Key incorreta'}
    st['failed'] = []
    write_json(STATE_FILE, st)
    return None


def health_resolutions():
    data = read_json(HEALTH_RESOLUTIONS_FILE, {'schemaVersion': 1, 'resolved': {}})
    records = data.get('resolved', {}) if isinstance(data, dict) else {}
    if not isinstance(records, dict):
        records = {}
    valid = {k: v for k, v in records.items()
             if isinstance(k, str) and REVIEW_KEY_PATTERN.fullmatch(k)
             and isinstance(v, dict)}
    return {'schemaVersion': 1, 'resolved': valid}


def change_health_resolution(now, body, ip):
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    source = body.get('sourceKey', '')
    action = body.get('action', '')
    if not isinstance(source, str) or not REVIEW_KEY_PATTERN.fullmatch(source):
        return 400, {'message': 'Identificador da fonte invalido'}
    if action not in ('resolve', 'reopen'):
        return 400, {'message': 'Acao invalida'}
    data = health_resolutions()
    if action == 'resolve':
        if source not in data['resolved'] and len(data['resolved']) >= 2000:
            return 409, {'message': 'Limite de marcacoes administrativas atingido'}
        data['resolved'][source] = {'resolvedAt': iso_utc(now),
                                   'note': 'Resolvido manualmente (reproducao nao verificada pelo monitor)'}
    else:
        data['resolved'].pop(source, None)
    try:
        write_json(HEALTH_RESOLUTIONS_FILE, data)
        return 200, {'message': 'Marcado como arrumado (manualmente)' if action == 'resolve' else 'Alerta reaberto',
                     'sourceKey': source, 'resolved': action == 'resolve'}
    except OSError:
        return 503, {'message': 'Nao foi possivel salvar o estado na Oracle'}


def ppv_resolutions():
    data = read_json(PPV_RESOLUTIONS_FILE, {'schemaVersion': 1, 'resolved': {}})
    records = data.get('resolved', {}) if isinstance(data, dict) else {}
    if not isinstance(records, dict):
        records = {}
    valid = {k: v for k, v in records.items()
             if isinstance(k, str) and re.fullmatch(r'[a-z0-9]{2,12}\|\d{4}-\d{2}-\d{2}\|[a-f0-9]{8}', k)
             and isinstance(v, dict)}
    return {'schemaVersion': 1, 'resolved': valid}


def change_ppv_resolution(now, body, ip):
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    ref = body.get('referenceKey', '')
    action = body.get('action', '')
    if not isinstance(ref, str) or not re.fullmatch(r'[a-z0-9]{2,12}\|\d{4}-\d{2}-\d{2}\|[a-f0-9]{8}', ref):
        return 400, {'message': 'Referencia de PPV invalida'}
    if action not in ('resolve', 'reopen'):
        return 400, {'message': 'Acao invalida'}
    data = ppv_resolutions()
    if action == 'resolve':
        if ref not in data['resolved'] and len(data['resolved']) >= 5000:
            return 409, {'message': 'Limite de marcacoes atingido'}
        data['resolved'][ref] = {'resolvedAt': iso_utc(now),
                                 'note': 'Resolvido manualmente, sem verificacao de reproducao'}
    else:
        data['resolved'].pop(ref, None)
    try:
        write_json(PPV_RESOLUTIONS_FILE, data)
        return 200, {'message': 'PPV marcado como resolvido' if action == 'resolve' else 'PPV reaberto',
                     'referenceKey': ref, 'resolved': action == 'resolve'}
    except OSError:
        return 503, {'message': 'Falha ao salvar na Oracle'}


def review_metadata():
    data = read_json(REVIEW_METADATA_FILE, {'schemaVersion': 1, 'items': {}})
    records = data.get('items') if isinstance(data, dict) else {}
    if not isinstance(records, dict):
        records = {}
    return {'schemaVersion': 1, 'items': {
        k: v for k, v in records.items()
        if isinstance(k, str) and REVIEW_KEY_PATTERN.fullmatch(k) and isinstance(v, dict)
    }}


def change_review_metadata(now, body, ip):
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    source = body.get('sourceKey', '')
    if not isinstance(source, str) or not REVIEW_KEY_PATTERN.fullmatch(source):
        return 400, {'message': 'Fonte invalida'}
    title = body.get('title', '')
    if not isinstance(title, str) or not 1 <= len(title.strip()) <= 220 or any(ord(c) < 32 for c in title):
        return 400, {'message': 'Titulo invalido (1 a 220 caracteres)'}
    level = body.get('quality', 'extra')
    if level not in ('extra', 'best', 'classic'):
        return 400, {'message': 'Categoria de revisao invalida'}
    duration = body.get('duration', '')
    if not isinstance(duration, str) or (duration and not re.fullmatch(r'[0-9]{1,3}:[0-5][0-9](?::[0-5][0-9])?', duration)):
        return 400, {'message': 'Duracao invalida. Use MM:SS ou HH:MM:SS'}
    thumb = body.get('thumbnailUrl', '')
    if not isinstance(thumb, str) or (thumb and not allowed_thumbnail(thumb)):
        return 400, {'message': 'Miniatura HTTPS fora da lista de provedores permitidos'}
    data = review_metadata()
    if source not in data['items'] and len(data['items']) >= 2000:
        return 409, {'message': 'Limite de edicoes administrativas atingido'}
    item = {'title': title.strip(), 'quality': level, 'duration': duration,
            'thumbnailUrl': thumb, 'updatedAt': iso_utc(now)}
    data['items'][source] = item
    try:
        write_json(REVIEW_METADATA_FILE, data)
        return 200, {'message': 'Revisao editada na Oracle. Nao aprovou nem vinculou o video.',
                     'sourceKey': source, 'metadata': item}
    except OSError:
        return 503, {'message': 'Nao foi possivel gravar a revisao na Oracle'}

def health_status(now):
    raw = read_json(HEALTH_REPORT,{})
    if not isinstance(raw,dict):
        raw = {}
    state = load_state(now)
    last = int(state.get('healthLastAt',0) or 0)
    wait = max(0, HEALTH_MANUAL_COOLDOWN - (now - last)) if last else 0
    used = int(state.get('healthUsed',0) or 0) if state.get('healthDay') == day_brazil(now) else 0
    active = health_running()
    queued = HEALTH_TRIGGER.exists()
    resolutions = health_resolutions()['resolved']
    issues=[]
    for issue in (raw.get('issues') or []):
        if not isinstance(issue,dict):
            continue
        kind=str(issue.get('platform',''))
        vid=str(issue.get('sourceKey','')).split(':')[-1]
        if not valid_source(kind,vid):
            continue
        event=issue.get('event') if isinstance(issue.get('event'),dict) else {}
        alternatives=[]
        for item in (issue.get('alternatives') or [])[:3]:
            if not isinstance(item,dict):
                continue
            pk=str(item.get('platform',''));pv=str(item.get('videoId',''))
            if valid_source(pk,pv):
                alternatives.append({'platform':pk,'videoId':pv,'url':canonical_url(pk,pv),
                                     'title':str(item.get('title',''))[:180],
                                     'reason':str(item.get('reason',''))[:70]})
        source_key = kind + ':' + vid
        issues.append({'platform':kind,'sourceKey':source_key,'resolvedManually':source_key in resolutions,
                       'url':canonical_url(kind,vid),
                       'state':str(issue.get('state',''))[:40],
                       'httpCode':issue.get('httpCode'),
                       'lastCheckedAt':str(issue.get('lastCheckedAt',''))[:45],
                       'consecutiveNotFound':int(issue.get('consecutiveNotFound') or 0),
                       'event':{'id':str(event.get('id',''))[:180],
                                'company':str(event.get('company',''))[:14],
                                'title':str(event.get('title',''))[:130],
                                'date':str(event.get('date',''))[:10]},
                       'alternatives':alternatives})
    now_epoch = int(time.time())
    recent = [v for v in (raw.get('records') or {}).values() if isinstance(v,dict) and int(v.get('lastEpoch') or 0) >= now_epoch - 48*3600]
    return {'configured':True,'hasReport':bool(raw.get('checkedAt')),
            'checkedAt':raw.get('checkedAt'),'lastProbeAt':raw.get('lastProbeAt'),'recent48h':len(recent),
            'playbackVerified':0,'runStartedAt':raw.get('runStartedAt'),
            'running':active,'queued':queued,'batchSize':int(raw.get('batchSize') or 0),
            'totalSources':int(raw.get('totalSources') or 0),
            'counts':raw.get('counts') if isinstance(raw.get('counts'),dict) else {},
            'issueCount':int(raw.get('issueCount') or 0),'issues':issues,
            'manualResolutions':resolutions, 'manualResolutionCount':len(resolutions),
            'catalogueFailures':(raw.get('catalogueFailures') or [])[:10],
            'error':str(raw.get('error') or '')[:250],
            'cooldownSeconds':wait,'manualRemainingToday':max(0,HEALTH_MANUAL_DAILY_LIMIT-used),
            'canRequest':not (active or queued or wait or used>=HEALTH_MANUAL_DAILY_LIMIT),
            'automatedReplacement':False,'autoEveryHours':12,
            'note':'HTTP 200 indica página acessível; não garante reprodução do vídeo.'}


def health_request(now, key, ip='health'):
    state = load_state(now)
    fails=state.get('failed',[])
    if (len(fails)>=MAX_GLOBAL_FAILURES or sum(f.get('ip')==ip for f in fails)>=MAX_IP_FAILURES) and not verified_admin_session(key):
        return 429,{'message':'Muitas tentativas. Aguarde 15 minutos.'}
    if not verify(key):
        fails.append({'at':now,'ip':ip})
        state['failed']=fails
        write_json(STATE_FILE,state)
        return 401,{'message':'Master Key incorreta'}
    state['failed']=[]
    if state.get('healthDay')!=day_brazil(now):
        state['healthDay'],state['healthUsed']=day_brazil(now),0
    last=int(state.get('healthLastAt') or 0)
    if health_running() or HEALTH_TRIGGER.exists():
        return 409,{'message':'Uma checagem de links já está em andamento ou na fila.'}
    if int(state['healthUsed'])>=HEALTH_MANUAL_DAILY_LIMIT:
        return 429,{'message':'Limite de quatro verificações manuais por dia.'}
    if last and now-last<HEALTH_MANUAL_COOLDOWN:
        return 429,{'message':'Aguarde 15 minutos entre verificações de links.',
                    'retryAfterSeconds':HEALTH_MANUAL_COOLDOWN-(now-last)}
    try:
        fd=os.open(str(HEALTH_TRIGGER),os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
        with os.fdopen(fd,'w') as out:
            out.write(iso_utc(now)+'\n')
    except FileExistsError:
        return 409,{'message':'Verificação já solicitada'}
    except OSError:
        return 503,{'message':'Não foi possível agendar a verificação.'}
    state['healthLastAt']=now
    state['healthUsed']=int(state['healthUsed'])+1
    write_json(STATE_FILE,state)
    return 202,{'message':'Verificação solicitada à Oracle. Consulte o status para ver os resultados.',
                'requestedAt':iso_utc(now)}



# Manual player editor: explicit admin-only changes; never generated by the monitor.
# Kept separately from approved.json so later approval-sync cannot resurrect a
# removed source or silently replace a human-curated thumbnail.
EDIT_EVENT_ID = re.compile(r'^[A-Za-z0-9:_-]{8,180}$')
EDIT_SOURCE_KEY = re.compile(r'^(?:archive|okru|bilibili|youtube|dailymotion|youku|vk)\|[^\x00-\x1f]{1,650}$')


def editor_thumbnail(url):
    """An administrator-selected HTTPS image URL. Never fetched by the API."""
    if not url:
        return ''
    if not isinstance(url, str) or len(url) > 700:
        raise ValueError('Miniatura inválida')
    try:
        parsed = urlsplit(url)
        host = (parsed.hostname or '').lower()
        if (parsed.scheme != 'https' or not host or parsed.username or parsed.password
                or host in ('localhost', 'localhost.localdomain')
                or host.endswith(('.local', '.internal', '.localhost'))
                or not re.fullmatch(r'[a-z0-9.-]{4,250}', host)
                or host.replace('.', '').isdigit()
                or not parsed.path):
            raise ValueError('Miniatura precisa ser uma URL pública HTTPS')
    except (TypeError, ValueError):
        raise ValueError('Miniatura precisa ser uma URL pública HTTPS')
    return url


def editor_source_key(src):
    if not isinstance(src, dict):
        return ''
    kind = str(src.get('type') or src.get('platform') or '')
    token = str(src.get('videoId') or '')
    if kind == 'archive':
        token = token or str(src.get('url') or '')
    return kind + '|' + token if kind in ('archive', 'okru', 'bilibili', 'youtube', 'dailymotion', 'youku', 'vk') and token else ''


def editor_part(raw):
    part, total = raw.get('part', 0), raw.get('partTotal', 0)
    if type(part) is not int or type(total) is not int or not 0 <= part <= 99 or not 0 <= total <= 99 or (total and (not part or total < part)):
        raise ValueError('Numeração de partes inválida')
    return {'part': part, 'partTotal': total}


def parse_editor_source(raw):
    """Allowlisted video provider URLs only; no arbitrary embeds or javascript."""
    if not isinstance(raw, dict):
        raise ValueError('Fonte inválida')
    link = str(raw.get('url') or '').strip()
    if not 1 <= len(link) <= 650:
        raise ValueError('URL da fonte inválida')
    try:
        u = urlsplit(link)
        host, path = (u.hostname or '').lower(), unquote(u.path)
        if u.scheme != 'https' or u.username or u.password or u.fragment:
            raise ValueError()
    except ValueError:
        raise ValueError('Informe uma URL HTTPS do OK.ru, Bilibili, YouTube, Dailymotion, Youku ou Archive')
    from jojo_video38 import bili_spec, youku_spec
    bili = bili_spec(link)
    youku = youku_spec(link)
    kind, vid = '', ''
    if host == 'vk.ru' and path == '/video_ext.php':
        from urllib.parse import parse_qsl, urlencode
        try:
            if u.port is not None or not u.query:
                raise ValueError()
            pairs = parse_qsl(u.query, keep_blank_values=True, strict_parsing=True)
            params = dict(pairs)
            allowed = {'oid', 'id', 'hd', 't', 'autoplay'}
            if (len(params) != len(pairs) or
                    not {'oid', 'id'} <= set(params) or
                    not set(params) <= allowed):
                raise ValueError()
            oid, video_id = params['oid'], params['id']
            if not re.fullmatch(r'-?[0-9]{1,20}', oid):
                raise ValueError()
            if not re.fullmatch(r'[0-9]{1,20}', video_id):
                raise ValueError()
            if 'hd' in params and params['hd'] not in ('1', '2', '3', '4'):
                raise ValueError()
            if 't' in params and (
                    not re.fullmatch(r'(?:[0-9]{1,4}h)?(?:[0-9]{1,2}m)?(?:[0-9]{1,2}s)?', params['t'])
                    or not re.search(r'[hms]', params['t'])):
                raise ValueError()
            if 'autoplay' in params and params['autoplay'] not in ('0', '1'):
                raise ValueError()
            ordered = [('oid', oid), ('id', video_id)]
            ordered.extend((k, params[k]) for k in ('hd', 't', 'autoplay') if k in params)
            kind, vid = 'vk', oid + '_' + video_id
            link = 'https://vk.ru/video_ext.php?' + urlencode(ordered)
        except (TypeError, ValueError):
            kind, vid = '', ''
    elif youku:
        kind, vid, link = 'youku', youku['id'], youku['url']
    elif bili:
        kind, vid, link = 'bilibili', bili['id'], bili['url']
    elif host == 'ok.ru' and not u.query:
        m = re.fullmatch(r'/video(?:embed)?/([0-9]{8,20})/?', path)
        if m:
            kind, vid = 'okru', m.group(1)
            link = 'https://ok.ru/video/' + vid
    elif host == 'www.bilibili.tv' and not u.query:
        m = re.fullmatch(r'/en/video/([0-9]{8,20})/?', path)
        if m:
            kind, vid = 'bilibili', m.group(1)
            link = 'https://www.bilibili.tv/en/video/' + vid
    elif host in ('www.youtube.com', 'youtube.com') and path == '/watch':
        from urllib.parse import parse_qs
        values = parse_qs(u.query).get('v') or []
        if len(values) == 1 and re.fullmatch(r'[A-Za-z0-9_-]{11}', values[0]):
            kind, vid = 'youtube', values[0]
            link = 'https://www.youtube.com/watch?v=' + vid
    elif host == 'youtu.be' and not u.query:
        m = re.fullmatch(r'/([A-Za-z0-9_-]{11})/?', path)
        if m:
            kind, vid = 'youtube', m.group(1)
            link = 'https://www.youtube.com/watch?v=' + vid
    elif host == 'www.dailymotion.com' and not u.query:
        m = re.fullmatch(r'/video/([a-zA-Z0-9]+)/?', path)
        if m:
            kind, vid = 'dailymotion', m.group(1)
            link = 'https://www.dailymotion.com/video/' + vid
    elif host in ('archive.org', 'www.archive.org'):
        # Manual event editor accepts Archive item pages AND real video files.
        # A /details page is a landing page, never a direct MP4; use /embed.
        # Do not relax valid_archive_url(), which protects the approval flow.
        from urllib.parse import parse_qs, quote
        params = parse_qs(u.query, keep_blank_values=True)
        allow_start = (set(params) <= {'start'} and
                       (not params or (len(params['start']) == 1 and
                        re.fullmatch(r'[0-9]{1,7}(?:[.][0-9]{1,3})?', params['start'][0]))))
        m = re.fullmatch(r'/(?:details|embed)/([a-zA-Z0-9_.-]{3,120})/?', path)
        if m and '..' not in m.group(1) and allow_start:
            link = 'https://archive.org/embed/' + m.group(1)
            vid = 'a' + hashlib.sha256(link.encode('utf-8')).hexdigest()[:32]
            kind = 'archive'
        else:
            # Real video files under /download/<item>/<filename>.mp4.
            link = 'https://archive.org' + u.path if host == 'www.archive.org' else link
            vid = 'a' + hashlib.sha256(link.encode('utf-8')).hexdigest()[:32]
            if valid_archive_url(link, vid):
                kind = 'archive'
    if not kind:
        raise ValueError('URL de vídeo não reconhecida ou não permitida')
    result = {'type': kind, 'videoId': vid, 'url': link, 'label': 'Adição manual · VK Video' if kind == 'vk' else 'Adição manual · ' + kind}
    if 'part' in raw or 'partTotal' in raw:
        result.update(editor_part(raw))
    thumb = editor_thumbnail(raw.get('thumbnailUrl') or '')
    if thumb:
        result['thumbnail'] = thumb
    return result


def editor_entries():
    data = read_json(EVENT_EDITS_FILE, {'schemaVersion': 1, 'events': {}})
    if not isinstance(data, dict) or not isinstance(data.get('events'), dict):
        raise ValueError('Banco de edições inválido')
    return data


def edit_event(now, body, ip):
    key = body.get('key')
    if not isinstance(key, str) or not 1 <= len(key) <= 128:
        return 400, {'message': 'Master Key inválida'}
    state = load_state(now)
    fails = state.get('failed', [])
    if (len(fails) >= MAX_GLOBAL_FAILURES or sum(x.get('ip') == ip for x in fails) >= MAX_IP_FAILURES) and not verified_admin_session(key):
        return 429, {'message': 'Muitas tentativas, aguarde 15 minutos'}
    if not verify(key):
        fails.append({'ip': ip, 'at': now})
        state['failed'] = fails
        write_json(STATE_FILE, state)
        return 401, {'message': 'Master Key incorreta'}
    state['failed'] = []
    write_json(STATE_FILE, state)
    if body.get('rightsConfirmed') is not True:
        return 400, {'message': 'Confirme a autorização e a correspondência das fontes'}
    try:
        eid = str(body.get('eventId') or '')
        if not EDIT_EVENT_ID.fullmatch(eid):
            raise ValueError('Evento inválido')
        removed, added, thumbs = body.get('removed'), body.get('added'), body.get('sourceThumbnails')
        if not isinstance(removed, list) or len(removed) > 80 or not isinstance(added, list) or len(added) > 40:
            raise ValueError('Lista de fontes inválida')
        if not isinstance(thumbs, dict) or len(thumbs) > 80:
            raise ValueError('Miniaturas das fontes inválidas')
        for value in removed:
            if not isinstance(value, str) or not EDIT_SOURCE_KEY.fullmatch(value):
                raise ValueError('Referência para remoção inválida')
        if len(set(removed)) != len(removed):
            raise ValueError('Referência para remoção duplicada')
        parsed = [parse_editor_source(x) for x in added]
        if len({editor_source_key(x) for x in parsed}) != len(parsed):
            raise ValueError('Link repetido no mesmo evento')
        thumbnails = {}
        for skey, value in thumbs.items():
            if not isinstance(skey, str) or not EDIT_SOURCE_KEY.fullmatch(skey):
                raise ValueError('Fonte da miniatura inválida')
            image = editor_thumbnail(value)
            if image:
                thumbnails[skey] = image
        poster = editor_thumbnail(body.get('thumbnailUrl') or '')
        current = editor_entries()
        events = current['events']
        if eid not in events and len(events) >= 2500:
            raise ValueError('Limite de registros administrativos atingido')
        old = events.get(eid, {})
        prev = int(old.get('revision', 0) or 0)
        if body.get('expectedRevision') != prev:
            return 409, {'message': 'O evento foi editado em outra sessão. Reabra o lápis antes de salvar.'}
        source_parts = body.get('sourceParts', old.get('sourceParts', {}))
        if not isinstance(source_parts, dict) or len(source_parts) > 80:
            raise ValueError('Lista de partes inválida')
        checked_parts = {}
        for skey, meta in source_parts.items():
            if not isinstance(skey, str) or not EDIT_SOURCE_KEY.fullmatch(skey) or not isinstance(meta, dict):
                raise ValueError('Referência de parte inválida')
            checked_parts[skey] = editor_part(meta)
        source_embeds = body.get('sourceEmbeds', old.get('sourceEmbeds', {}))
        if not isinstance(source_embeds, dict) or len(source_embeds) > 80:
            raise ValueError('Lista de embeds inválida')
        checked_embeds = {}
        for skey, embed in source_embeds.items():
            match = re.fullmatch(r'https://geo\.dailymotion\.com/player/[A-Za-z0-9]{1,40}\.html\?video=([A-Za-z0-9]{1,64})', embed or '') if isinstance(embed, str) else None
            if skey in removed:
                continue
            if not match or skey != 'dailymotion|' + match[1]:
                raise ValueError('Embed Dailymotion incompatível com o vídeo')
            checked_embeds[skey] = embed
        old_added = {editor_source_key(x): x for x in old.get('added', [])}
        for src in parsed:
            previous = old_added.get(editor_source_key(src), {})
            if 'part' not in src and 'part' in previous:
                src.update(editor_part(previous))
        # Optional metadata overrides; old clients cannot erase them by omission.
        metadata = {}
        for field in ('eventTitle', 'eventDate'):
            value = body.get(field, old.get(field))
            if value is None:
                if field in body:
                    raise ValueError('Identificação do evento inválida')
                continue
            if not isinstance(value, str):
                raise ValueError('Identificação do evento inválida')
            if field == 'eventTitle':
                value = value.strip()
                if not 2 <= len(value) <= 200 or any(ord(c) < 32 or ord(c) == 127 for c in value):
                    raise ValueError('Nome do evento inválido')
            else:
                if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', value):
                    raise ValueError('Data do evento inválida')
                try:
                    parsed_date = dt.datetime.strptime(value, '%Y-%m-%d').date()
                except ValueError:
                    raise ValueError('Data do evento inválida')
                if parsed_date.isoformat() != value:
                    raise ValueError('Data do evento inválida')
            metadata[field] = value
        new_row = {'revision': prev + 1, 'removed': removed,
                   'added': parsed, 'sourceThumbnails': thumbnails, 'sourceParts': checked_parts, 'sourceEmbeds': checked_embeds,
                   'thumbnailUrl': poster, 'updatedAt': iso_utc(now)}
        new_row.update(metadata)
        events[eid] = new_row
        write_json(EVENT_EDITS_FILE, current)
        if parsed:
            from jojo_notes_sync21 import source_committed
            source_committed(eid,now)
        # Append-only, no secrets, for recovering mistaken source removals.
        audit = {'at': iso_utc(now), 'eventId': eid, 'revision': prev + 1,
                 'removed': removed, 'added': [editor_source_key(x) for x in parsed], 'sourceParts': checked_parts, 'addedParts': {editor_source_key(x): editor_part(x) for x in parsed}}
        audit['metadata'] = metadata
        fd = os.open(str(EVENT_EDITS_AUDIT), os.O_CREAT | os.O_WRONLY | os.O_APPEND, 0o600)
        with os.fdopen(fd, 'a', encoding='utf-8') as f:
            f.write(json.dumps(audit, ensure_ascii=False) + '\n')
        return 200, {'message': 'Edição salva na Oracle. O site aplica as fontes ao abrir.',
                     'eventId': eid, 'event': new_row}
    except (ValueError, TypeError, OSError) as exc:
        if isinstance(exc, OSError):
            return 503, {'message': 'Falha ao salvar alterações na Oracle'}
        return 400, {'message': str(exc)[:160]}


# Manual PPV cards registered from an audited missing reference. The event lives
# in the same persistent Oracle document as the editable source overlays.
MANUAL_PPV_COMPANIES = frozenset(('wwe', 'wcw', 'ecw', 'tna', 'roh', 'njpw', 'nxt', 'aew'))
MANUAL_SHOWS = frozenset(('PPV', 'RAW', 'SmackDown', 'NXT', 'Dynamite', 'Collision', 'Rampage', 'Impact', 'HonorClub'))



def upload_thumbnail(now, body, ip):
    """Admin-only user-provided image upload. API key never leaves Oracle."""
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    if body.get('rightsConfirmed') is not True:
        return 400, {'message': 'Confirme a autorização para publicar a imagem'}
    try:
        image = body.get('image', '')
        if not isinstance(image, str) or len(image) > 2_796_204:
            raise ValueError()
        raw = base64.b64decode(image, validate=True)
        if not 12 <= len(raw) <= 2 * 1024 * 1024:
            raise ValueError()
        if not (raw.startswith(b'\xff\xd8\xff') or raw.startswith(b'\x89PNG\r\n\x1a\n') or (raw[:4] == b'RIFF' and raw[8:12] == b'WEBP')):
            raise ValueError()
    except (ValueError, TypeError, binascii.Error):
        return 400, {'message': 'Envie uma imagem JPG, PNG ou WebP de até 2 MB'}
    try:
        key = (os.environ.get('IMGBB_API_KEY') or (DIR / 'imgbb_api_key').read_text(encoding='utf-8')).strip()
    except OSError:
        key = ''
    if not key:
        return 503, {'message': 'ImgBB ainda não configurado na Oracle'}
    digest = hashlib.sha256(raw).hexdigest()
    cache_path = DIR / 'imgbb_uploads.json'
    cache = read_json(cache_path, {})
    if not isinstance(cache, dict):
        cache = {}
    saved = cache.get(digest, '')
    if saved and allowed_thumbnail(saved) and urlsplit(saved).hostname == 'i.ibb.co':
        return 200, {'url': saved, 'cached': True}
    try:
        req = urllib.request.Request('https://api.imgbb.com/1/upload', data=urlencode({'key': key, 'image': image}).encode('ascii'), headers={'Content-Type': 'application/x-www-form-urlencoded'}, method='POST')
        with urllib.request.urlopen(req, timeout=25) as response:
            result = json.loads(response.read(128000).decode('utf-8'))
        url = result.get('data', {}).get('url', '')
        if not result.get('success') or not allowed_thumbnail(url) or urlsplit(url).hostname != 'i.ibb.co':
            raise ValueError()
        cache[digest] = url
        write_json(cache_path, dict(list(cache.items())[-1000:]))
        return 200, {'url': url}
    except (OSError, ValueError, TypeError, AttributeError):
        return 502, {'message': 'ImgBB não confirmou o envio. Confira a chave e tente novamente.'}


def fill_thumbnails(now, body, ip):
    """Fill missing event posters from image URLs the site already knows. Never overwrites."""
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    items = body.get('items')
    if not isinstance(items, list) or not 1 <= len(items) <= 200:
        return 400, {'message': 'Lista de fotos inválida'}
    try:
        current = editor_entries()
        events = current['events']
        filled = []
        for item in items:
            if not isinstance(item, dict):
                raise ValueError('Item inválido')
            eid = str(item.get('eventId') or '')
            if not EDIT_EVENT_ID.fullmatch(eid):
                raise ValueError('Evento inválido')
            image = editor_thumbnail(item.get('thumbnailUrl') or '')
            if not image:
                continue
            row = events.get(eid)
            if row and row.get('thumbnailUrl'):
                continue
            if row is None:
                if len(events) >= 2500:
                    raise ValueError('Limite de registros administrativos atingido')
                row = {'revision': 0, 'removed': [], 'added': [], 'sourceThumbnails': {}}
                events[eid] = row
            row['thumbnailUrl'] = image
            row['revision'] = int(row.get('revision', 0) or 0) + 1
            row['updatedAt'] = iso_utc(now)
            filled.append(eid)
        if filled:
            write_json(EVENT_EDITS_FILE, current)
    except (ValueError, TypeError) as exc:
        return 400, {'message': str(exc)}
    return 200, {'filled': filled}



REVIEW_EVENT_COMPANIES = frozenset((
    'wwe', 'wcw', 'ecw', 'tna', 'roh', 'njpw', 'nxt', 'aew', 'lucha',
    'stardom', 'noah', 'ajpw', 'marigold', 'ddt', 'dragongate', 'tjpw',
    'sendaigirls', 'seadlinnng', 'bjw', 'gleat', 'marvelous', 'basara',
    'ganbare', 'cmll'
))


def create_review_event(now, body, ip):
    """Create a normal chronology row in the existing manualEvents overlay.
    No video is approved here; source approval remains a separate operation.
    """
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    if body.get('identificationReviewed') is not True:
        return 400, {'message': 'Revise os dados identificados antes de criar o evento'}
    try:
        company = str(body.get('company') or '').strip().lower()
        if company not in REVIEW_EVENT_COMPANIES:
            raise ValueError('Companhia inválida ou não cadastrada')
        title = body.get('title')
        if not isinstance(title, str) or not 2 <= len(title.strip()) <= 180 or any(ord(c) < 32 for c in title):
            raise ValueError('Nome do evento inválido')
        title = title.strip()
        date = body.get('date')
        if not isinstance(date, str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', date):
            raise ValueError('Data do evento pendente ou inválida')
        parsed_date = dt.datetime.strptime(date, '%Y-%m-%d').date()
        if parsed_date.isoformat() != date:
            raise ValueError('Data do evento inválida')
        show = body.get('show', 'Outros / Especiais')
        if not isinstance(show, str) or not 1 <= len(show.strip()) <= 80 or any(ord(c) < 32 for c in show):
            raise ValueError('Programa inválido')
        show = show.strip()
        event_type = str(body.get('eventType') or 'uncertain')
        allowed_types = {'full_show', 'ppv', 'special', 'tournament', 'match', 'match_compilation', 'highlights', 'interview', 'uncertain'}
        if event_type not in allowed_types:
            raise ValueError('Tipo de conteúdo inválido')
        if event_type == 'match':
            raise ValueError('Luta individual não pode ser cadastrada como evento completo')
        category = str(body.get('category') or 'unclassified')[:60]
        description = body.get('description') or ''
        if not isinstance(description, str) or len(description) > 2000:
            raise ValueError('Descrição inválida')
        aliases = body.get('aliases') or []
        if not isinstance(aliases, list) or len(aliases) > 12:
            raise ValueError('Lista de aliases inválida')
        clean_aliases = []
        for alias in aliases:
            if not isinstance(alias, str) or not 2 <= len(alias.strip()) <= 120 or any(ord(c) < 32 for c in alias):
                raise ValueError('Alias inválido')
            value = alias.strip()
            if value.casefold() != title.casefold() and value.casefold() not in [x.casefold() for x in clean_aliases]:
                clean_aliases.append(value)
        thumb = editor_thumbnail(body.get('sourceThumbnail') or '')
        if not thumb:
            thumb = ''
        source_meta = body.get('sourceMetadata') or {}
        if not isinstance(source_meta, dict):
            raise ValueError('Metadados da fonte inválidos')
        cagematch_id = str(body.get('cagematchId') or '').strip()
        if cagematch_id and not re.fullmatch(r'\d{1,12}', cagematch_id):
            raise ValueError('ID CAGEMATCH inválido')
        cagematch_url = str(body.get('cagematchUrl') or '').strip()
        if cagematch_url and (urlsplit(cagematch_url).hostname or '').lower() not in {'cagematch.net', 'www.cagematch.net'}:
            raise ValueError('URL CAGEMATCH inválida')
        source_meta = {
            'platform': str(source_meta.get('platform') or '')[:30],
            'videoId': str(source_meta.get('videoId') or '')[:80],
            'url': str(source_meta.get('url') or '')[:650],
            'title': str(source_meta.get('title') or '')[:220],
            'profile': str(source_meta.get('profile') or '')[:180],
            'publishedAt': str(source_meta.get('publishedAt') or '')[:80],
            'duration': str(source_meta.get('duration') or '')[:40],
            'description': str(source_meta.get('description') or '')[:1200]
        }
        canonical_title = re.sub(r'[^a-z0-9]+', '-', title.casefold()).strip('-')
        canonical = (company + '|' + date + '|' + canonical_title).encode('utf-8')
        event_id = 'manual:' + company + ':' + date + ':' + hashlib.sha256(canonical).hexdigest()[:16]
        doc = editor_entries()
        manual = doc.setdefault('manualEvents', {})
        if not isinstance(manual, dict):
            raise ValueError('Cadastro manual inválido')
        existing = manual.get(event_id)
        if existing:
            return 200, {'message': 'Evento já estava cadastrado; nenhum duplicado foi criado', 'event': existing, 'duplicate': True}
        alias_set = {x.casefold() for x in clean_aliases + [title]}
        for row in manual.values():
            if not isinstance(row, dict) or row.get('company') != company or row.get('date') != date:
                continue
            names = {str(row.get('title') or '').casefold()}
            names.update(str(x).casefold() for x in row.get('aliases', []) if isinstance(x, str))
            if alias_set & names:
                return 409, {'message': 'Já existe um evento manual com este nome ou alias nesta data', 'event': row}
        if len(manual) >= 2500:
            raise ValueError('Limite de eventos manuais atingido')
        record = {
            'id': event_id, 'company': company, 'date': date, 'year': parsed_date.year,
            'title': title, 'aliases': clean_aliases, 'show': show, 'category': category,
            'eventType': event_type, 'description': description, 'cagematchId': cagematch_id, 'cagematchUrl': cagematch_url, 'sources': [],
            'thumbnail': thumb, 'sourceThumbnail': thumb,
            'thumbnailSource': 'video_source' if thumb else '',
            'scheduled': False, 'manual': True, 'identificationStatus': 'pending_review',
            'sourceMetadata': source_meta, 'createdAt': iso_utc(now)
        }
        manual[event_id] = record
        write_json(EVENT_EDITS_FILE, doc)
        fd = os.open(str(EVENT_EDITS_AUDIT), os.O_CREAT | os.O_WRONLY | os.O_APPEND, 0o600)
        with os.fdopen(fd, 'a', encoding='utf-8') as f:
            f.write(json.dumps({'at': iso_utc(now), 'action': 'review_event_create',
                                'eventId': event_id, 'company': company, 'date': date,
                                'source': source_meta, 'cagematchId': cagematch_id}, ensure_ascii=False) + '\n')
        return 201, {'message': 'Evento criado na cronologia da Oracle; a fonte ainda precisa de aprovação separada', 'event': record}
    except (ValueError, TypeError, OSError) as exc:
        if isinstance(exc, OSError):
            return 503, {'message': 'Não foi possível gravar o evento na Oracle'}
        return 400, {'message': str(exc)[:180]}



def create_missing_ppv(now, body, ip):
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    if body.get('rightsConfirmed') is not True:
        return 400, {'message': 'Confirme que a gravação corresponde ao show e você pode compartilhar o link'}
    try:
        company = body.get('company')
        title = body.get('title')
        date = body.get('date')
        if not isinstance(company, str) or company not in MANUAL_PPV_COMPANIES:
            raise ValueError('Brand inválida')
        if not isinstance(title, str) or not (2 <= len(title.strip()) <= 160) or any(ord(c) < 32 for c in title):
            raise ValueError('Nome do show inválido')
        title = title.strip()
        show = body.get('show', 'PPV')
        if not isinstance(show, str) or show not in MANUAL_SHOWS:
            raise ValueError('Programa inválido')
        if not isinstance(date, str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', date):
            raise ValueError('Data do show inválida')
        try:
            parsed_date = dt.datetime.strptime(date, "%Y-%m-%d").date()
        except ValueError:
            raise ValueError('Data do show inválida')
        if parsed_date.isoformat() != date:
            raise ValueError('Data do show inválida')
        sources = body.get('sources')
        if not isinstance(sources, list) or not 1 <= len(sources) <= 6:
            raise ValueError('Adicione de 1 a 6 URLs de vídeo')
        parsed = [parse_editor_source({'url': url}) for url in sources]
        if len({editor_source_key(x) for x in parsed}) != len(parsed):
            raise ValueError('A mesma fonte não pode ser adicionada duas vezes')
        poster = editor_thumbnail(body.get('thumbnailUrl') or '')
        existing_doc = editor_entries()
        manual = existing_doc.setdefault('manualEvents', {})
        if not isinstance(manual, dict):
            raise ValueError('Cadastro manual inválido')
        canonical = (company + '|' + date + '|' + title.casefold()).encode('utf-8')
        event_id = 'manual:' + company + ':' + date + ':' + hashlib.sha256(canonical).hexdigest()[:16]
        # Never overwrite previously edited events, even when the same request is retried.
        if event_id in manual or any(isinstance(x, dict) and x.get('company') == company
                                     and x.get('date') == date and str(x.get('title', '')).casefold() == title.casefold()
                                     for x in manual.values()):
            return 409, {'message': 'Show já cadastrado manualmente. Abra-o na cronologia para editar as fontes.'}
        if len(manual) >= 2500:
            raise ValueError('Limite de cadastros manuais atingido')
        record = {'id': event_id, 'company': company, 'date': date, 'year': parsed_date.year,
                  'title': title, 'show': show, 'sources': parsed, 'thumbnail': poster,
                  'scheduled': False, 'manual': True, 'createdAt': iso_utc(now)}
        manual[event_id] = record
        write_json(EVENT_EDITS_FILE, existing_doc)
        fd = os.open(str(EVENT_EDITS_AUDIT), os.O_CREAT | os.O_WRONLY | os.O_APPEND, 0o600)
        with os.fdopen(fd, 'a', encoding='utf-8') as f:
            f.write(json.dumps({'at': iso_utc(now), 'action': 'manual_ppv_create',
                                'eventId': event_id, 'sourceKeys': [editor_source_key(x) for x in parsed]},
                               ensure_ascii=False) + '\n')
        return 201, {'message': 'Show cadastrado na Oracle. Abra-o na cronologia para editar as fontes.',
                     'event': record}
    except (ValueError, TypeError, OSError) as exc:
        if isinstance(exc, OSError):
            return 503, {'message': 'Não foi possível gravar o cadastro na Oracle'}
        return 400, {'message': str(exc)[:180]}



# JOJO HISTORICAL SOURCE MANAGER V2 — durable Oracle storage (no GitHub writes).
MONITORED_SOURCES_FILE = Path(os.environ.get('JOJO_MONITORED_SOURCES_FILE', str(DIR / 'monitored_sources.json')))
MONITORED_SOURCES_SEED_FILE = Path(os.environ.get('JOJO_MONITORED_SOURCES_SEED_FILE', str(DIR / 'monitored_sources.seed.json')))
MONITOR_SOURCE_LIMIT = 150
MONITOR_SOURCE_STATUSES = ('active', 'paused', 'pending_verification', 'problem', 'removed')
MONITOR_SOURCE_PRIORITIES = ('maximum', 'high', 'medium', 'low')
MONITOR_SOURCE_COMPANIES = ('WWE', 'WWE Divas', 'NXT', 'Stardom', 'TJPW', 'Joshi Wrestling', 'TNA', 'AEW', 'NJPW', 'WCW', 'ECW', 'Outras companhias')
MONITOR_SOURCE_CATEGORIES = ('WWE', 'WWE Divas', 'Wrestling feminino', 'Stardom', 'TJPW', 'Joshi Wrestling', 'TNA', 'AEW', 'NJPW', 'WCW', 'ECW', 'Outras companhias', 'Lutas históricas', 'Lutas avulsas', 'Conteúdo misto')


def _safe_source_tags(raw, allowed, field):
    if raw is None or raw == '':
        return []
    values = raw if isinstance(raw, list) else re.split(r'[,;\n]', str(raw))
    if not isinstance(values, list) or len(values) > 20:
        raise ValueError('Lista de ' + field + ' inválida')
    result = []
    lookup = {x.casefold(): x for x in allowed}
    for value in values:
        if not isinstance(value, str) or len(value) > 60 or any(ord(c) < 32 for c in value):
            raise ValueError('Item inválido em ' + field)
        clean = value.strip()
        canonical = lookup.get(clean.casefold())
        if clean and not canonical:
            raise ValueError('Valor não permitido em ' + field + ': ' + clean[:40])
        if canonical and canonical not in result:
            result.append(canonical)
    return result


# JOJO HISTORICAL SOURCE MANAGER V2 — durable Oracle storage (no GitHub writes).
MONITORED_SOURCES_FILE = Path(os.environ.get('JOJO_MONITORED_SOURCES_FILE', str(DIR / 'monitored_sources.json')))
MONITORED_SOURCES_SEED_FILE = Path(os.environ.get('JOJO_MONITORED_SOURCES_SEED_FILE', str(DIR / 'monitored_sources.seed.json')))
MONITOR_SOURCE_LIMIT = 150
MONITOR_SOURCE_STATUSES = ('active', 'paused', 'pending_verification', 'problem', 'removed')
MONITOR_SOURCE_PRIORITIES = ('maximum', 'high', 'medium', 'low')
MONITOR_SOURCE_COMPANIES = ('WWE', 'WWE Divas', 'NXT', 'Stardom', 'TJPW', 'Joshi Wrestling', 'TNA', 'AEW', 'NJPW', 'WCW', 'ECW', 'Outras companhias')
MONITOR_SOURCE_CATEGORIES = ('WWE', 'WWE Divas', 'Wrestling feminino', 'Stardom', 'TJPW', 'Joshi Wrestling', 'TNA', 'AEW', 'NJPW', 'WCW', 'ECW', 'Outras companhias', 'Lutas históricas', 'Lutas avulsas', 'Conteúdo misto')


def _safe_source_tags(raw, allowed, field):
    if raw is None or raw == '':
        return []
    values = raw if isinstance(raw, list) else re.split(r'[,;\n]', str(raw))
    if not isinstance(values, list) or len(values) > 20:
        raise ValueError('Lista de ' + field + ' inválida')
    result = []
    lookup = {x.casefold(): x for x in allowed}
    for value in values:
        if not isinstance(value, str) or len(value) > 60 or any(ord(c) < 32 for c in value):
            raise ValueError('Item inválido em ' + field)
        clean = value.strip()
        canonical = lookup.get(clean.casefold())
        if clean and not canonical:
            raise ValueError('Valor não permitido em ' + field + ': ' + clean[:40])
        if canonical and canonical not in result:
            result.append(canonical)
    return result


def _monitor_source_details(raw, platform_hint='auto'):
    if not isinstance(raw, str) or not 1 <= len(raw.strip()) <= 700 or re.search(r'[\s\\]', raw.strip()):
        raise ValueError('Endereço da fonte inválido')
    parsed = urlsplit(raw.strip())
    try:
        port = parsed.port
    except ValueError:
        raise ValueError('Porta da URL inválida')
    if parsed.scheme != 'https' or parsed.username or parsed.password or parsed.fragment or port not in (None, 443):
        raise ValueError('Use uma URL HTTPS pública sem credenciais')
    host = (parsed.hostname or '').lower().rstrip('.')
    path = parsed.path.rstrip('/') or '/'
    hint = str(platform_hint or 'auto').lower()
    platform = ''
    permanent_id = ''
    source_type = 'profile'
    canonical = ''

    if host in ('ok.ru', 'www.ok.ru'):
        # Supports numeric profile/group IDs and the public OK.ru username form.
        path = re.sub(r'/video/all$', '/video', path)
        match = re.fullmatch(r'/(?:profile|group)/([0-9]{6,20})/video', path)
        slug = re.fullmatch(r'/([A-Za-z0-9_-]{3,80})/video', path)
        if match:
            permanent_id = match.group(1)
        elif slug:
            permanent_id = slug.group(1)
        else:
            raise ValueError('URL OK.ru precisa apontar para /perfil-ou-grupo/video')
        if parsed.query:
            raise ValueError('URL de perfil OK.ru não deve conter parâmetros')
        platform, canonical = 'okru', 'https://ok.ru' + path

    elif host in ('www.bilibili.tv', 'bilibili.tv') and re.fullmatch(r'/en/space/[0-9]{6,20}', path) and not parsed.query:
        platform, permanent_id = 'bilibili', path.rsplit('/', 1)[-1]
        canonical = 'https://www.bilibili.tv' + path

    elif host == 'space.bilibili.com' and re.fullmatch(r'/[0-9]{6,20}', path) and not parsed.query:
        platform, permanent_id = 'bilibili', path.strip('/')
        canonical = 'https://space.bilibili.com/' + permanent_id

    elif host == 'search.bilibili.com' and path == '/all':
        qs = parse_qs(parsed.query, keep_blank_values=True)
        if set(qs) != {'keyword'} or len(qs.get('keyword', [])) != 1 or not 2 <= len(qs['keyword'][0]) <= 100:
            raise ValueError('Pesquisa Bilibili inválida')
        platform, source_type = 'bilibili', 'discovery'
        canonical = 'https://search.bilibili.com/all?keyword=' + urlencode({'keyword': qs['keyword'][0]}).split('=', 1)[1]

    elif host in ('dailymotion.com', 'www.dailymotion.com'):
        match = re.fullmatch(r'/(?:user|profile)/([A-Za-z0-9_-]{3,80})', path)
        if not match or parsed.query:
            raise ValueError('Use a URL pública de perfil Dailymotion /user/nome')
        platform, permanent_id = 'dailymotion', match.group(1)
        canonical = 'https://www.dailymotion.com/user/' + permanent_id

    elif host in ('archive.org', 'www.archive.org'):
        user_match = re.fullmatch(r'/details/@([A-Za-z0-9_.-]{3,100})', path)
        item_match = re.fullmatch(r'/details/([A-Za-z0-9_.-]{3,120})', path)
        if user_match and not parsed.query:
            platform, permanent_id = 'archive', '@' + user_match.group(1)
            canonical = 'https://archive.org' + path
        elif item_match and '..' not in path and not parsed.query:
            platform, permanent_id = 'archive', item_match.group(1)
            canonical = 'https://archive.org' + path
        elif path == '/search':
            qs = parse_qs(parsed.query, keep_blank_values=True)
            if not set(qs).issubset({'query', 'sort'}) or 'query' not in qs or len(qs['query']) != 1 or not 1 <= len(qs['query'][0]) <= 200:
                raise ValueError('Pesquisa do Internet Archive inválida')
            sort = qs.get('sort', ['-addeddate'])[0]
            if sort not in ('-addeddate', 'titleSorter'):
                raise ValueError('Ordenação Archive inválida')
            platform, source_type = 'archive', 'discovery'
            canonical = 'https://archive.org/search?' + urlencode({'query': qs['query'][0], 'sort': sort})
        else:
            raise ValueError('Use um perfil @, item ou pesquisa do Internet Archive')
    elif hint in ('auto', 'other'):
        # Store an unknown public HTTPS source as pending only. It is never crawled
        # until a dedicated adapter exists and an administrator verifies it.
        if not host or host in ('localhost', 'localhost.localdomain') or host.endswith(('.local', '.internal', '.localhost')):
            raise ValueError('Host da fonte inválido')
        try:
            address = ipaddress.ip_address(host)
            if address.is_private or address.is_loopback or address.is_link_local or address.is_reserved or address.is_multicast:
                raise ValueError('Endereço IP privado não permitido')
        except ValueError as exc:
            if str(exc) == 'Endereço IP privado não permitido':
                raise
        platform, source_type = 'other', 'pending_adapter'
        canonical = 'https://' + host + path + (('?' + parsed.query) if parsed.query else '')
    else:
        raise ValueError('Plataforma não corresponde à URL informada')

    if hint not in ('', 'auto', platform):
        raise ValueError('A URL pertence à plataforma ' + platform)
    return {'platform': platform, 'url': canonical, 'permanentId': permanent_id or None, 'sourceType': source_type}


def _monitor_source_permanent_id(details, supplied):
    value = str(supplied or '').strip()
    original = details.get('permanentId')
    if value:
        if not re.fullmatch(r'@?[A-Za-z0-9_.-]{3,120}', value):
            raise ValueError('Identificador permanente inválido')
        if original and value.lstrip('@') != str(original).lstrip('@'):
            raise ValueError('O identificador informado não corresponde à URL')
        return value
    return original


def _monitor_source_url(raw):
    details = _monitor_source_details(raw)
    return details['platform'], details['url']


def _seed_monitor_sources():
    # One-time, read-only import of the existing public source list. All future
    # modifications are stored atomically under JOJO_CTL_DIR on the Oracle host.
    if MONITORED_SOURCES_FILE.exists():
        doc = read_json(MONITORED_SOURCES_FILE, None)
        if isinstance(doc, dict) and isinstance(doc.get('profiles'), list):
            return doc
        raise ValueError('Arquivo persistente de fontes inválido')
    doc = None
    if MONITORED_SOURCES_SEED_FILE.exists():
        doc = read_json(MONITORED_SOURCES_SEED_FILE, None)
    if not isinstance(doc, dict) or not isinstance(doc.get('profiles'), list):
        token = github_token()
        if token:
            _, response = github_request('/contents/config/monitored_sources.json?ref=main', token)
            if not isinstance(response, dict) or response.get('encoding') != 'base64':
                raise ValueError('Lista inicial de fontes indisponível')
            import base64
            doc = json.loads(base64.b64decode(response.get('content', '')).decode('utf-8'))
    if not isinstance(doc, dict) or not isinstance(doc.get('profiles'), list):
        raise ValueError('Não foi possível inicializar fontes na Oracle; envie o seed do pacote')
    doc.setdefault('schemaVersion', 2)
    DIR.mkdir(parents=True, exist_ok=True)
    write_json(MONITORED_SOURCES_FILE, doc)
    return doc


def _read_monitor_sources_doc(token=None):
    doc = _seed_monitor_sources()
    if not isinstance(doc, dict) or not isinstance(doc.get('profiles'), list):
        raise ValueError('Configuração de fontes inválida')
    return None, doc


def _write_monitor_sources_doc(token, sha, doc, message=''):
    if not isinstance(doc, dict) or not isinstance(doc.get('profiles'), list):
        raise ValueError('Configuração de fontes inválida')
    DIR.mkdir(parents=True, exist_ok=True)
    write_json(MONITORED_SOURCES_FILE, doc)
    return True


def _monitor_safe_profile(item):
    if not isinstance(item, dict):
        return None
    try:
        detail = _monitor_source_details(str(item.get('url') or ''), item.get('platform') or 'auto')
    except ValueError:
        return None
    status = str(item.get('status') or ('active' if item.get('enabled') is True else 'paused'))
    if status not in MONITOR_SOURCE_STATUSES:
        status = 'pending_verification'
    return {
        'id': str(item.get('id') or '')[:100],
        'platform': detail['platform'],
        'url': detail['url'],
        'label': str(item.get('label') or item.get('id') or detail.get('permanentId') or detail['platform'])[:90],
        'enabled': status == 'active',
        'status': status,
        'sourceType': str(item.get('sourceType') or detail['sourceType']),
        'adapterSupported': detail['platform'] in ('okru', 'dailymotion', 'youku'),
        'permanentId': item.get('permanentId') or detail['permanentId'],
        'companies': _safe_source_tags(item.get('companies'), MONITOR_SOURCE_COMPANIES, 'companhias'),
        'categories': _safe_source_tags(item.get('categories'), MONITOR_SOURCE_CATEGORIES, 'categorias'),
        'priority': item.get('priority') if item.get('priority') in MONITOR_SOURCE_PRIORITIES else 'medium',
        'notes': str(item.get('notes') or item.get('note') or '')[:800],
        'videoCount': item.get('videoCount') if type(item.get('videoCount')) is int and item.get('videoCount') >= 0 else None,
        'videoCountApproximate': item.get('videoCountApproximate') is True,
        'videosAnalyzed': item.get('videosAnalyzed') if type(item.get('videosAnalyzed')) is int and item.get('videosAnalyzed') >= 0 else None,
        'matchesIdentified': item.get('matchesIdentified') if type(item.get('matchesIdentified')) is int and item.get('matchesIdentified') >= 0 else None,
        'matchesLinked': item.get('matchesLinked') if type(item.get('matchesLinked')) is int and item.get('matchesLinked') >= 0 else None,
        'latestPublication': item.get('latestPublication') if isinstance(item.get('latestPublication'), str) else None,
        'lastVerifiedAt': item.get('lastVerifiedAt') if isinstance(item.get('lastVerifiedAt'), str) else None
    }


def monitor_sources_payload():
    try:
        _, doc = _read_monitor_sources_doc()
        report = read_json(MONITOR_REPORT, {})
        if not isinstance(report, dict):
            report = {}
        report_by_id = {str(x.get('id')): x for x in (report.get('profiles') or []) if isinstance(x, dict)}
        profiles = []
        for raw in doc.get('profiles', [])[:MONITOR_SOURCE_LIMIT]:
            item = _monitor_safe_profile(raw)
            if not item:
                continue
            observed = report_by_id.get(item['id'], {})
            item['observed'] = {
                'state': observed.get('state') if isinstance(observed.get('state'), str) else None,
                'found': observed.get('found') if type(observed.get('found')) is int else None,
                'checkedAt': observed.get('checkedAt') or report.get('checkedAt')
            }
            profiles.append(item)
        safe_report = {
            'checkedAt': report.get('checkedAt'),
            'profiles': report.get('profiles', [])[:MONITOR_SOURCE_LIMIT] if isinstance(report.get('profiles'), list) else [],
            'counts': report.get('counts') if isinstance(report.get('counts'), dict) else {}
        }
        return 200, {'schemaVersion': 2, 'profiles': profiles, 'report': safe_report, 'maxProfiles': MONITOR_SOURCE_LIMIT,
                     'persistence': 'oracle-local'}
    except (urllib.error.HTTPError, urllib.error.URLError, OSError, ValueError, KeyError, TypeError, json.JSONDecodeError):
        return 503, {'message': 'Não foi possível ler as fontes persistidas na Oracle; tente novamente'}


def manage_monitor_source(now, body, ip):
    error = _authenticated_edit(now, body, ip)
    if error:
        return error
    action = str(body.get('action') or '')
    if action not in ('add', 'update', 'set_enabled', 'set_status', 'delete', 'verify'):
        return 400, {'message': 'Ação de fonte inválida'}
    try:
        _, doc = _read_monitor_sources_doc()
        sources = doc['profiles']
        if action == 'add':
            details = _monitor_source_details(body.get('url'), body.get('platform') or 'auto')
            label = str(body.get('label') or '').strip()
            if not label:
                label = details.get('permanentId') or details['platform'].upper() + ' · fonte'
            if not 3 <= len(label) <= 90 or any(ord(char) < 32 for char in label):
                raise ValueError('Nome da fonte inválido (3 a 90 caracteres)')
            permanent_id = _monitor_source_permanent_id(details, body.get('permanentId'))
            status = str(body.get('status') or ('pending_verification' if details['sourceType'] != 'profile' or details['platform'] not in ('okru', 'dailymotion') else 'active'))
            if details['sourceType'] != 'profile' or details['platform'] not in ('okru', 'dailymotion', 'youku'):
                status = 'pending_verification'
            if status not in MONITOR_SOURCE_STATUSES or status == 'removed':
                raise ValueError('Estado inicial da fonte inválido')
            if len(sources) >= MONITOR_SOURCE_LIMIT:
                return 409, {'message': 'Limite de ' + str(MONITOR_SOURCE_LIMIT) + ' fontes monitoradas atingido'}
            canonical = details['url'].rstrip('/')
            for item in sources:
                if not isinstance(item, dict) or item.get('status') == 'removed':
                    continue
                old = _monitor_source_details(str(item.get('url') or ''), item.get('platform') or 'auto')
                if old['url'].rstrip('/') == canonical or (permanent_id and old['platform'] == details['platform'] and str(old.get('permanentId') or '').lstrip('@') == permanent_id.lstrip('@')):
                    return 409, {'message': 'Essa fonte já está cadastrada', 'duplicate': True, 'sourceId': item.get('id')}
            entry = {
                'id': 'source-' + hashlib.sha256((details['platform'] + '|' + canonical).encode('utf-8')).hexdigest()[:18],
                'platform': details['platform'], 'url': details['url'], 'label': label,
                'permanentId': permanent_id, 'sourceType': details['sourceType'],
                'enabled': status == 'active', 'status': status,
                'companies': _safe_source_tags(body.get('companies'), MONITOR_SOURCE_COMPANIES, 'companhias'),
                'categories': _safe_source_tags(body.get('categories'), MONITOR_SOURCE_CATEGORIES, 'categorias'),
                'priority': str(body.get('priority') or 'medium'),
                'notes': str(body.get('notes') or '')[:800],
                'createdAt': iso_utc(now), 'updatedAt': iso_utc(now),
                'videoCount': None, 'videosAnalyzed': None, 'matchesIdentified': None, 'matchesLinked': None,
                'latestPublication': None, 'lastVerifiedAt': None
            }
            if entry['priority'] not in MONITOR_SOURCE_PRIORITIES:
                raise ValueError('Prioridade inválida')
            sources.append(entry)
            code, message = 201, 'Fonte salva permanentemente na Oracle. A coleta respeitará o adaptador e o estado da fonte.'
        else:
            ident = str(body.get('id') or '')
            if not re.fullmatch(r'[A-Za-z0-9_. \u00b7-]{3,120}', ident):
                raise ValueError('Identificador da fonte inválido')
            index = next((i for i, item in enumerate(sources) if isinstance(item, dict) and str(item.get('id') or '') == ident), -1)
            if index < 0:
                return 404, {'message': 'Fonte não encontrada'}
            entry = sources[index]
            if action == 'delete':
                entry['enabled'] = False
                entry['status'] = 'removed'
                entry['removedAt'] = iso_utc(now)
                code, message = 200, 'Fonte removida da lista ativa; histórico e candidatos foram preservados.'
            elif action == 'verify':
                if entry.get('status') != 'active' or entry.get('platform') not in ('okru', 'dailymotion'):
                    return 409, {'message': 'A verificação automática deste adaptador ainda não está disponível; a fonte continua salva como pendente.'}
                if running() or TRIGGER_FILE.exists():
                    return 409, {'message': 'O coletor já está em execução ou aguardando na fila.'}
                try:
                    fd = os.open(str(TRIGGER_FILE), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
                    with os.fdopen(fd, 'w') as trigger:
                        trigger.write(iso_utc(now) + '\n')
                except FileExistsError:
                    return 409, {'message': 'Uma verificação já foi solicitada.'}
                except OSError:
                    return 503, {'message': 'Não foi possível iniciar a verificação na Oracle.'}
                code, message = 202, 'Verificação do coletor solicitada. Os resultados aparecerão após a próxima leitura.'
            elif action == 'set_enabled':
                enabled = body.get('enabled')
                if type(enabled) is not bool:
                    raise ValueError('Informe se a fonte ficará ativa')
                if enabled and entry.get('platform') not in ('okru', 'dailymotion'):
                    return 409, {'message': 'Este adaptador ainda não coleta esta plataforma. A fonte permanece salva como pendente de verificação.'}
                entry['enabled'] = enabled
                entry['status'] = 'active' if enabled else 'paused'
                code, message = 200, 'Fonte ativada.' if enabled else 'Fonte pausada.'
            elif action == 'set_status':
                status = str(body.get('status') or '')
                if status not in MONITOR_SOURCE_STATUSES:
                    raise ValueError('Estado da fonte inválido')
                if status == 'active' and entry.get('platform') not in ('okru', 'dailymotion'):
                    return 409, {'message': 'Este adaptador ainda não coleta esta plataforma. Mantenha a fonte pendente.'}
                entry['status'] = status
                entry['enabled'] = status == 'active'
                code, message = 200, 'Estado da fonte atualizado.'
            else:
                details = _monitor_source_details(body.get('url'), body.get('platform') or entry.get('platform') or 'auto')
                label = str(body.get('label') or '').strip()
                if not 3 <= len(label) <= 90 or any(ord(char) < 32 for char in label):
                    raise ValueError('Nome da fonte inválido (3 a 90 caracteres)')
                permanent_id = _monitor_source_permanent_id(details, body.get('permanentId'))
                canonical = details['url'].rstrip('/')
                for other_index, item in enumerate(sources):
                    if other_index == index or not isinstance(item, dict) or item.get('status') == 'removed':
                        continue
                    other = _monitor_source_details(str(item.get('url') or ''), item.get('platform') or 'auto')
                    if other['url'].rstrip('/') == canonical or (permanent_id and other['platform'] == details['platform'] and str(other.get('permanentId') or '').lstrip('@') == permanent_id.lstrip('@')):
                        return 409, {'message': 'Essa URL/identificador já pertence a outra fonte', 'duplicate': True}
                entry.update(platform=details['platform'], url=details['url'], label=label,
                             permanentId=permanent_id, sourceType=details['sourceType'],
                             companies=_safe_source_tags(body.get('companies'), MONITOR_SOURCE_COMPANIES, 'companhias'),
                             categories=_safe_source_tags(body.get('categories'), MONITOR_SOURCE_CATEGORIES, 'categorias'),
                             priority=str(body.get('priority') or entry.get('priority') or 'medium'),
                             notes=str(body.get('notes') if body.get('notes') is not None else entry.get('notes') or '')[:800],
                             updatedAt=iso_utc(now))
                if entry['priority'] not in MONITOR_SOURCE_PRIORITIES:
                    raise ValueError('Prioridade inválida')
                status = str(body.get('status') or entry.get('status') or 'pending_verification')
                if details['sourceType'] != 'profile' or details['platform'] not in ('okru', 'dailymotion', 'youku'):
                    status = 'pending_verification'
                if status not in MONITOR_SOURCE_STATUSES or status == 'removed':
                    raise ValueError('Estado da fonte inválido')
                entry['status'] = status
                entry['enabled'] = status == 'active'
                code, message = 200, 'Fonte atualizada na Oracle.'
        doc['schemaVersion'] = 2
        doc['updatedAt'] = iso_utc(now)
        _write_monitor_sources_doc(None, None, doc, 'Oracle persistent source manager')
        output = _monitor_safe_profile(entry)
        return code, {'message': message, 'source': output, 'persistence': 'oracle-local'}
    except ValueError as exc:
        return 400, {'message': str(exc)[:180]}
    except (urllib.error.HTTPError, urllib.error.URLError, OSError, KeyError, TypeError, json.JSONDecodeError):
        return 503, {'message': 'Oracle não conseguiu confirmar a alteração da fonte. Confira a conexão e tente novamente.'}


def register_monitor_source(now, body, ip):
    # Backward-compatible route; this still writes only to Oracle-local storage.
    payload = dict(body) if isinstance(body, dict) else {}
    payload['action'] = 'add'
    return manage_monitor_source(now, payload, ip)




# Read-only public metadata. The target host is hardcoded, and output is bounded.
_ARCHIVE_ID = re.compile(r'^[A-Za-z0-9_.-]{3,120}$')
_ARCHIVE_NAME = re.compile(r'\.(?:mp4|m4v|webm|ogv)$', re.I)
def archive_item_metadata(identifier):
    if not _ARCHIVE_ID.fullmatch(identifier) or '..' in identifier:
        raise ValueError('Identificador Archive inválido')
    url = 'https://archive.org/metadata/' + identifier
    req = urllib.request.Request(url, headers={'User-Agent': 'JOJOLibrary-Metadata/1.0', 'Accept': 'application/json'})
    with urllib.request.urlopen(req, timeout=8) as response:
        raw = response.read(2_000_001)
    if len(raw) > 2_000_000:
        raise ValueError('Metadados acima do limite')
    doc = json.loads(raw.decode('utf-8'))
    if str(doc.get('is_dark', '')).lower() in ('true', '1'):
        raise ValueError('Arquivo não está disponível para leitura pública')
    files = []
    for item in (doc.get('files') or [])[:1200]:
        name = str(item.get('name') or '')
        if not 1 <= len(name) <= 240 or not _ARCHIVE_NAME.search(name):
            continue
        # Accept subfolders, never traversal or ambiguous names.
        if any(part in ('', '.', '..') for part in name.split('/')):
            continue
        files.append({'name': name, 'size': str(item.get('size') or '')[:24],
                      'length': str(item.get('length') or '')[:24],
                      'source': str(item.get('source') or '')[:20]})
        if len(files) >= 140:
            break
    meta = doc.get('metadata') or {}
    return {'identifier': identifier, 'title': str(meta.get('title') or '')[:220],
            'files': files, 'detail': 'https://archive.org/details/' + identifier,
            'thumbnailUrl': 'https://archive.org/services/img/' + identifier}


def archive_search_metadata(query):
    # Metadata search results only; clips are never automatically linked.
    if not isinstance(query, str) or not 3 <= len(query.strip()) <= 100 or any(ord(c) < 32 for c in query):
        raise ValueError('Busca: informe entre 3 e 100 caracteres')
    from urllib.parse import urlencode
    terms = re.findall(r'[A-Za-z0-9À-ÿ]+', query)[:9]
    if not terms:
        raise ValueError('Busca sem termos reconhecidos')
    # Terms quoted to prevent arbitrary Archive query operators.
    q = ' AND '.join('title:"' + t + '"' for t in terms[:2]) + ' AND mediatype:movies'
    url = 'https://archive.org/advancedsearch.php?' + urlencode({'q': q, 'output': 'json', 'rows': 12,
                                 'fl[]': ['identifier', 'title', 'publicdate'], 'sort[]': 'publicdate desc'}, doseq=True)
    req = urllib.request.Request(url, headers={'User-Agent': 'JOJOLibrary-Metadata/1.0', 'Accept': 'application/json'})
    with urllib.request.urlopen(req, timeout=8) as response:
        raw = response.read(500_001)
    if len(raw) > 500_000:
        raise ValueError('Busca Archive acima do limite')
    doc = json.loads(raw.decode('utf-8'))
    result = []
    for it in (doc.get('response', {}).get('docs') or [])[:12]:
        identifier = str(it.get('identifier') or '')
        if _ARCHIVE_ID.fullmatch(identifier) and '..' not in identifier:
            result.append({'identifier': identifier, 'title': str(it.get('title') or identifier)[:160]})
    return {'items': result}


class Handler(BaseHTTPRequestHandler):
    server_version = 'JOJO-Control'
    sys_version = ''

    def setup(self):
        super().setup()
        self.connection.settimeout(8)

    def log_message(self, fmt, *args):
        # No user-submitted material, passwords, headers or query strings in logs.
        pass

    def client_ip(self):
        peer=self.client_address[0]
        if os.environ.get('JOJO_TRUST_LOCAL_PROXY')=='1' and ipaddress.ip_address(peer).is_loopback:
            forwarded=self.headers.get('X-Forwarded-For','').split(',')[-1].strip()
            try:return str(ipaddress.ip_address(forwarded))
            except ValueError:pass
        return peer

    def read_authorized(self, admin=True):
        auth=self.headers.get('Authorization','')
        if not auth.startswith('Bearer '):return False
        token=auth[7:]
        if token.startswith('js1_'):return verify_session(token)
        if not token.startswith('jm1_'):return False
        import jojo_chat
        if admin:return jojo_chat.is_admin(token)
        try:
            db=jojo_chat.connect()
            try:return bool(jojo_chat.session(db,token,int(time.time())))
            finally:db.close()
        except (OSError,ValueError,sqlite3.Error):return False

    def origin_ok(self):
        return self.headers.get('Origin', '').rstrip('/') in ORIGINS

    def respond(self, code, payload):
        data = json.dumps(payload, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store, private')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'no-referrer')
        if self.origin_ok():
            self.send_header('Access-Control-Allow-Origin', self.headers.get('Origin', '').rstrip('/'))
            self.send_header('Vary', 'Origin')
            self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
            self.send_header('Access-Control-Max-Age', '300')
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self):
        route=urlsplit(self.path).path
        if route in {'/api/jojo-monitor/'+x for x in ('archive/item','archive/search','review/metadata','review/state','links/status','candidates','report','ppvs/resolved','ppvs/status','sync/status','status','event-edits','sources')}:
            return self.respond(200 if self.origin_ok() else 403,{})
        # JOJO_PRIVATE_CHAT_V1
        if self.path == "/api/jojo-monitor/live/chat":
            return self.respond(200 if self.origin_ok() else 403, {})
        if self.path not in ('/api/jojo-monitor/request', '/api/jojo-monitor/approve', '/api/jojo-monitor/sync/request', '/api/jojo-monitor/links/request', '/api/jojo-monitor/review/action', '/api/jojo-monitor/event/edit', '/api/jojo-monitor/ppvs/request', '/api/jojo-monitor/links/resolve', '/api/jojo-monitor/review/metadata', '/api/jojo-monitor/ppvs/resolve', '/api/jojo-monitor/auth/session', '/api/jojo-monitor/auth/logout', '/api/jojo-monitor/ppvs/create', '/api/jojo-monitor/events/create', '/api/jojo-monitor/thumbnails/fill', '/api/jojo-monitor/thumbnails/upload', '/api/jojo-monitor/sources/add', '/api/jojo-monitor/sources/manage') or not self.origin_ok():
            return self.respond(403, {'message': 'Origem não autorizada'})
        self.respond(200, {})

    def do_GET(self):
        route=urlsplit(self.path).path
        # Only read-only paths may execute independently. Archive throttle and
        # sync/status mutate state and stay in the serialized legacy lane.
        if route in {'/api/jojo-monitor/'+x for x in ('approved','event-edits','trusted-sources','review/state','review/metadata','candidates','report','ppvs/status','ppvs/resolved','links/status','status','sources')}:
            return self._get_legacy()
        with lane(DIR,'admin'):return self._get_legacy()

    def _get_legacy(self):
        route=urlsplit(self.path).path
        private={'/api/jojo-monitor/'+x for x in ('archive/item','archive/search','review/metadata','review/state','links/status','candidates','report','ppvs/resolved','ppvs/status','sync/status','status')}
        if route in private and not self.read_authorized():return self.respond(403,{'message':'Sessão administrativa necessária'})
        if self.path.startswith('/api/jojo-monitor/archive/item?') or self.path.startswith('/api/jojo-monitor/archive/search?'):
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            # Keep a cooldown per IP to protect the small Oracle API service.
            now = time.monotonic()
            old = getattr(self.server, 'last_archive_lookup', {})
            old = {ip: t for ip, t in old.items() if now - t < 8}
            ip = self.client_ip()
            if now - old.get(ip, -100) < 1.5:
                return self.respond(429, {'message': 'Aguarde um instante para consultar o Archive novamente.'})
            old[ip] = now
            self.server.last_archive_lookup = old
            from urllib.parse import parse_qs
            parts = urlsplit(self.path)
            qs = parse_qs(parts.query)
            try:
                if parts.path == '/api/jojo-monitor/archive/item' and set(qs) == {'identifier'}:
                    return self.respond(200, archive_item_metadata(qs['identifier'][0]))
                if parts.path == '/api/jojo-monitor/archive/search' and set(qs) == {'query'}:
                    return self.respond(200, archive_search_metadata(qs['query'][0]))
                return self.respond(400, {'message': 'Parâmetros inválidos'})
            except (ValueError, TypeError):
                return self.respond(400, {'message': 'Identificador ou consulta Archive inválidos'})
            except (urllib.error.HTTPError, urllib.error.URLError, OSError, KeyError, json.JSONDecodeError):
                return self.respond(503, {'message': 'Internet Archive não respondeu à consulta de metadados'})
        if route == '/api/jojo-monitor/sources':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            code, data = monitor_sources_payload()
            return self.respond(code, data)
        if route == '/api/jojo-monitor/trusted-sources':
            from contextlib import closing
            from jojo_chat import DB as community_db
            from jojo_sources40 import public
            try:
                with closing(sqlite3.connect(community_db.resolve().as_uri()+'?mode=ro',uri=True,timeout=5)) as q:
                    return self.respond(200,public(q))
            except (OSError,sqlite3.Error):
                return self.respond(503,{'message':'Catálogo de fontes temporariamente indisponível'})
        if self.path == '/api/jojo-monitor/event-edits':
            # Public read-only overlay, as with /approved. Master Key is required to edit.
            try:
                return self.respond(200, editor_entries())
            except (OSError, ValueError):
                return self.respond(503, {'message': 'Edições temporariamente indisponíveis'})
        if self.path == '/api/jojo-monitor/review/metadata':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem nao autorizada'})
            return self.respond(200, review_metadata())
        if self.path == '/api/jojo-monitor/review/state':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            return self.respond(200, review_state())
        if self.path == '/api/jojo-monitor/ppvs/resolved':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem nao autorizada'})
            return self.respond(200, ppv_resolutions())
        if self.path == '/api/jojo-monitor/ppvs/status':
            if not self.origin_ok():
                return self.respond(403,{'message':'Origem não autorizada'})
            return self.respond(200,ppv_audit_status(now_ms()))
        if self.path == '/api/jojo-monitor/links/status':
            if not self.origin_ok():
                return self.respond(403,{'message':'Origem não autorizada'})
            return self.respond(200,health_status(now_ms()))
        if self.path == '/api/jojo-monitor/sync/status':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            return self.respond(200, sync_status(now_ms()))
        if self.path == '/api/jojo-monitor/candidates':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                raw = read_json(CANDIDATES_FILE, {'candidates': []})
                if not isinstance(raw, dict) or CANDIDATES_FILE.stat().st_size > 6_000_000:
                    raise ValueError('Arquivo indisponível')
                entries = raw.get('candidates', [])
                if not isinstance(entries, list):
                    raise ValueError('Formato inválido')
                safe = []
                for item in entries:
                    if not isinstance(item, dict):
                        continue
                    # Fonte removida do AutoMatch: descartar candidatos exclusivos,
                    # preservando os que tambem pertencem a outros perfis.
                    group = 'okru-group-57754900103204'
                    origins = item.get('sourceProfiles') or ([item.get('origin')] if item.get('origin') else [])
                    origins = [str(x) for x in origins if x]
                    if (str(item.get('origin') or '') == group or group in origins) and not any(x != group for x in origins) and not item.get('submittedForReview'):
                        continue
                    vid = str(item.get('videoId', ''))
                    platform = platform_of(item)
                    if not valid_source(platform, vid):
                        continue
                    title = str(item.get('title', ''))[:220]
                    image = str(item.get('thumbnailUrl', ''))[:700]
                    if not image.startswith('https://'):
                        image = ''
                    safe.append({'videoId': vid, 'platform': platform,
                                 'sourceKey': platform + ':' + vid, 'url': canonical_url(platform, vid),
                                 'title': title, 'duration': str(item.get('duration', ''))[:25],
                                 'publishedAt': str(item.get('publishedAt', ''))[:40],
                                 'lastSeenAt': str(item.get('lastSeenAt', ''))[:40],
                                 'firstSeenAt': str(item.get('firstSeenAt', ''))[:40],
                                 'thumbnailUrl': image,
                                 'review': str(item.get('review', 'pendente'))[:25],
                                 'sourceProfiles': [str(x)[:70] for x in origins if x != group][:10],
                                 'possibleEventIds': [str(x)[:180] for x in (item.get('possibleEventIds') or [])[:8]]})
                approvals = read_json(APPROVAL_FILE, {'approved': []}).get('approved', [])
                used = {(platform_of(x), str(x.get('videoId', ''))) for x in approvals if isinstance(x, dict)}
                safe = [x for x in safe if (x['platform'], x['videoId']) not in used]
                # Take the freshest observations, not the last 150 by ID/platform.
                safe.sort(key=lambda x: (x.get('lastSeenAt') or x.get('firstSeenAt') or x.get('publishedAt') or '',
                                         x.get('videoId') or ''), reverse=True)
                now = now_ms()
                st = load_state(now)
                used_links = int(st.get('reviewCount', 0) or 0) if st.get('reviewDay') == day_brazil(now) else 0
                return self.respond(200, {'candidates': safe, 'total': len(safe),
                                          'manualReviewRequired': True,
                                          'linksDailyLimit': LINK_DAILY_LIMIT,
                                          'linksUsedToday': used_links,
                                          'linksRemainingToday': max(0, LINK_DAILY_LIMIT - used_links)})
            except (OSError, TypeError, ValueError, json.JSONDecodeError):
                return self.respond(503, {'message': 'Candidatos locais indisponíveis'})
        if self.path == '/api/jojo-monitor/approved':
            # Public machine-readable queue contains only approved IDs, never secrets.
            try:
                rows = read_json(APPROVAL_FILE, {'approved': []}).get('approved', [])
                thumbs = candidate_thumbs()
                approved = []
                for x in rows:
                    if not isinstance(x, dict) or not valid_source(platform_of(x), str(x.get('videoId', ''))):
                        continue
                    row = {'videoId': str(x['videoId']), 'platform': platform_of(x),
                           'eventId': str(x['eventId']), 'approvedAt': str(x.get('approvedAt', ''))}
                    if platform_of(x)=='archive':
                        link=str(x.get('url') or '')
                        if not valid_archive_url(link, str(x['videoId'])):continue
                        row['url']=link
                    img = str(x.get('thumbnailUrl') or '') or thumbs.get((platform_of(x), str(x['videoId'])), '')
                    if img.startswith('https://'):
                        row['thumbnailUrl'] = img[:700]
                    approved.append(row)
                return self.respond(200, {'schemaVersion': 1, 'approved': approved[-5000:]})
            except (OSError, TypeError, ValueError, KeyError):
                return self.respond(503, {'message': 'Fila indisponível'})
        if self.path == '/api/jojo-monitor/report':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                # The public endpoint intentionally exposes ONLY non-sensitive
                # monitor metadata. Never expose session, candidates or link health.
                if MONITOR_REPORT.stat().st_size > 2_000_000:
                    raise ValueError('Relatório acima do limite')
                report = read_json(MONITOR_REPORT, None)
                if not isinstance(report, dict):
                    raise ValueError('Relatório inválido')
                profiles = []
                for item in (report.get('profiles') or [])[:30]:
                    if not isinstance(item, dict):
                        continue
                    profiles.append({key: item.get(key) for key in ('id', 'label', 'url', 'state', 'found')})
                counts = report.get('counts') if isinstance(report.get('counts'), dict) else {}
                safe_counts = {key: counts.get(key, 0) for key in
                               ('profilesConfigured', 'profilesReadable', 'candidatesPendingReview',
                                'linksUnavailable', 'newCandidates')}
                return self.respond(200, {'checkedAt': report.get('checkedAt'),
                                          'profiles': profiles, 'counts': safe_counts,
                                          'origin': 'oracle', 'publishMode': 'dry-run',
                                          'phase': report.get('phase'), 'attempt': monitor_attempt()})
            except (OSError, ValueError, TypeError, json.JSONDecodeError):
                return self.respond(503, {'message': 'Relatório local indisponível'})
        if self.path != '/api/jojo-monitor/status':
            return self.respond(404, {'message': 'Rota não encontrada'})
        if not self.origin_ok():
            return self.respond(403, {'message': 'Origem não autorizada'})
        now = now_ms()
        self.respond(200, status_payload(load_state(now), now))

    def do_POST(self):
        with lane(DIR,'community' if self.path=='/api/jojo-monitor/live/chat' else 'admin'):
            return self._post_legacy()

    def _post_legacy(self):
        # JOJO_PRIVATE_CHAT_V1
        if self.path == "/api/jojo-monitor/live/chat":
            import jojo_chat
            return jojo_chat.handle(self)
        if self.path == '/api/jojo-monitor/thumbnails/upload':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 2_800_000 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, UnicodeError):
                return self.respond(400, {'message': 'Imagem inválida'})
            code, result = upload_thumbnail(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path == '/api/jojo-monitor/sources/add':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 2200 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            code, result = register_monitor_source(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path == '/api/jojo-monitor/sources/manage':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 2200 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido de fonte inválido'})
            code, result = manage_monitor_source(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path in ('/api/jojo-monitor/auth/session', '/api/jojo-monitor/auth/logout'):
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 512 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                data = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(data, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            now = int(time.time())
            if self.path.endswith('/logout'):
                token = data.get('token', '')
                if isinstance(token, str) and re.fullmatch(r'js1_[A-Za-z0-9_-]{40,90}', token):
                    records = _session_records(now)
                    records.pop(_session_digest(token), None)
                    write_json(ADMIN_SESSIONS_FILE, {'schemaVersion': 1, 'sessions': records})
                return self.respond(200, {'message': 'Sessão encerrada'})
            secret = data.get('key', '')
            if not isinstance(secret, str) or not 1 <= len(secret) <= 128 or secret.startswith('js1_'):
                return self.respond(400, {'message': 'Master Key inválida'})
            state = load_state(now)
            failures = state.get('failed', [])
            ip = self.client_ip()
            if len(failures) >= MAX_GLOBAL_FAILURES or sum(x.get('ip') == ip for x in failures) >= MAX_IP_FAILURES:
                return self.respond(429, {'message': 'Muitas tentativas. Aguarde alguns minutos'})
            if not verify_master(secret):
                failures.append({'at': now, 'ip': ip})
                state['failed'] = failures
                write_json(STATE_FILE, state)
                return self.respond(401, {'message': 'Master Key incorreta'})
            state['failed'] = []
            write_json(STATE_FILE, state)
            token = 'js1_' + secrets.token_urlsafe(36)
            expiry = now + ADMIN_SESSION_TTL
            sessions = _session_records(now)
            sessions[_session_digest(token)] = {'createdAt': now, 'expiresAt': expiry,
                'passwordVersion': _password_version()}
            # Avoid unlimited accumulation on active accounts.
            if len(sessions) > 48:
                sessions = dict(sorted(sessions.items(), key=lambda x: x[1]['createdAt'])[-48:])
            write_json(ADMIN_SESSIONS_FILE, {'schemaVersion': 1, 'sessions': sessions})
            return self.respond(200, {'sessionToken': token, 'expiresAt': expiry * 1000,
                                      'message': 'Master Key autenticada nesta sessão'})
        if self.path in ('/api/jojo-monitor/links/resolve', '/api/jojo-monitor/review/metadata', '/api/jojo-monitor/ppvs/resolve'):
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem nao autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 2200 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido invalido'})
            if self.path.endswith('/links/resolve'):
                code, result = change_health_resolution(now_ms(), body, self.client_ip())
            elif self.path.endswith('/ppvs/resolve'):
                code, result = change_ppv_resolution(now_ms(), body, self.client_ip())
            else:
                code, result = change_review_metadata(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path == '/api/jojo-monitor/events/create':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 12000 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            code, result = create_review_event(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path == '/api/jojo-monitor/ppvs/create':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 10000 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            code, result = create_missing_ppv(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path == '/api/jojo-monitor/thumbnails/fill':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 60000 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            code, result = fill_thumbnails(now_ms(), body, self.client_ip())
            return self.respond(code, result)
        if self.path == '/api/jojo-monitor/event/edit':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 35000 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            status, result = edit_event(now_ms(), body, self.client_ip())
            return self.respond(status, result)
        if self.path == '/api/jojo-monitor/review/action':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 48_000 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, UnicodeError, TypeError, AttributeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            ip = self.client_ip()
            status, payload = change_review_state(now_ms(), body, ip)
            return self.respond(status, payload)
        if self.path == '/api/jojo-monitor/ppvs/request':
            if not self.origin_ok():
                return self.respond(403,{'message':'Origem não autorizada'})
            try:
                size=int(self.headers.get('Content-Length','-1'))
                if not 1<=size<=512 or self.headers.get('Content-Type','').split(';')[0].strip().lower()!='application/json':
                    raise ValueError()
                data=json.loads(self.rfile.read(size).decode('utf-8'))
                key=data.get('key')
                if not isinstance(key,str) or not 1<=len(key)<=128:raise ValueError()
            except (ValueError,TypeError,AttributeError,UnicodeError):
                return self.respond(400,{'message':'Pedido inválido'})
            now=now_ms()
            state=load_state(now)
            attempts=state.get('failed',[])
            if (len(attempts)>=MAX_GLOBAL_FAILURES or sum(x.get('ip')==self.client_ip() for x in attempts)>=MAX_IP_FAILURES) and not verified_admin_session(key):
                return self.respond(429,{'message':'Muitas tentativas; aguarde 15 minutos.'})
            if not verify(key):
                attempts.append({'at':now,'ip':self.client_ip()})
                state['failed']=attempts
                write_json(STATE_FILE,state)
                return self.respond(401,{'message':'Master Key incorreta'})
            state['failed']=[]
            write_json(STATE_FILE,state)
            code,payload=ppv_audit_dispatch(now)
            return self.respond(code,payload)
        if self.path == '/api/jojo-monitor/links/request':
            if not self.origin_ok():
                return self.respond(403,{'message':'Origem não autorizada'})
            try:
                length=int(self.headers.get('Content-Length','-1'))
                if not 1<=length<=512 or self.headers.get('Content-Type','').split(';')[0].strip().lower()!='application/json':
                    raise ValueError()
                obj=json.loads(self.rfile.read(length).decode('utf-8'))
                key=obj.get('key','')
                if not isinstance(key,str) or not 1<=len(key)<=128:
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400,{'message':'Pedido inválido'})
            code,payload=health_request(now_ms(),key,self.client_ip())
            return self.respond(code,payload)
        if self.path == '/api/jojo-monitor/sync/request':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
                if not 1 <= length <= 512 or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    raise ValueError()
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                key = body.get('key', '')
                if not isinstance(key, str) or not 1 <= len(key) <= 128:
                    raise ValueError()
            except (ValueError, TypeError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Pedido inválido'})
            now = now_ms()
            state = load_state(now)
            # Existing global failed-attempt protection, shared with other Master Key requests.
            fails = state.get('failed', [])
            if len(fails) >= MAX_GLOBAL_FAILURES and not verified_admin_session(key):
                return self.respond(429, {'message': 'Muitas tentativas. Aguarde 15 minutos.'})
            if not verify(key):
                if key.startswith(('jm1_','js1_')):
                    return self.respond(401, {'message': 'Sessão administrativa expirada. Autentique-se novamente.'})
                fails.append({'at': now, 'ip': self.client_ip()})
                state['failed'] = fails
                write_json(STATE_FILE, state)
                return self.respond(401, {'message': 'Master Key incorreta'})
            state['failed'] = []
            write_json(STATE_FILE, state)
            code, payload = sync_dispatch(now)
            return self.respond(code, payload)
        if self.path == '/api/jojo-monitor/approve':
            if not self.origin_ok():
                return self.respond(403, {'message': 'Origem não autorizada'})
            try:
                length = int(self.headers.get('Content-Length', '-1'))
            except ValueError:
                length = -1
            if not (1 <= length <= 1500) or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                return self.respond(400, {'message': 'Pedido inválido'})
            try:
                obj = json.loads(self.rfile.read(length).decode('utf-8'))
                key = obj.get('key', '')
                video_id = str(obj.get('videoId', ''))
                platform = str(obj.get('platform') or 'okru').lower()
                event_id = str(obj.get('eventId', ''))
                consent = obj.get('rightsConfirmed') is True
                manual_url = str(obj.get('manualUrl', '') or '')
                manual_thumb = str(obj.get('thumbnailUrl', '') or '')
                if not isinstance(key, str) or not 1 <= len(key) <= 128:
                    raise ValueError('Chave inválida')
                if not valid_source(platform, video_id):
                    raise ValueError('Vídeo inválido')
                if platform == 'archive' and not valid_archive_url(manual_url, video_id):
                    raise ValueError('URL do Internet Archive inválida ou não corresponde ao identificador')
                if not re.fullmatch(r'[A-Za-z0-9:_-]{8,180}', event_id) or not consent:
                    raise ValueError('Confirmação necessária')
            except (ValueError, TypeError, KeyError, AttributeError, UnicodeError):
                return self.respond(400, {'message': 'Dados ou confirmação inválidos'})
            now = now_ms()
            state = load_state(now)
            ip = self.client_ip()
            fails = state.get('failed', [])
            if (sum(f.get('ip') == ip for f in fails) >= MAX_IP_FAILURES or len(fails) >= MAX_GLOBAL_FAILURES) and not verified_admin_session(key):
                return self.respond(429, {'message': 'Muitas tentativas. Tente novamente em 15 minutos.'})
            if not verify(key):
                fails.append({'at': now, 'ip': ip})
                state['failed'] = fails
                write_json(STATE_FILE, state)
                return self.respond(401, {'message': 'Master Key incorreta'})
            if state.get('reviewDay') != day_brazil(now):
                state['reviewDay'], state['reviewCount'] = day_brazil(now), 0
            try:
                existing_approvals=read_json(APPROVAL_FILE, {'approved': []}).get('approved', [])
                todays=sum(1 for a in existing_approvals if isinstance(a,dict) and approval_day(a.get('approvedAt'))==day_brazil(now))
                state['reviewCount']=max(todays,int(state.get('reviewCount',0)))
            except (OSError, ValueError, TypeError, AttributeError):
                return self.respond(503, {'message':'Não foi possível conferir a cota de aprovações'})
            if int(state.get('reviewCount', 0)) >= LINK_DAILY_LIMIT:
                return self.respond(429, {'message': 'Limite de 60 vinculações de vídeos por dia'})
            try:
                candidates = read_json(CANDIDATES_FILE, {'candidates': []}).get('candidates', [])
                from jojo_garimpo1922 import possible_part
                if any(platform_of(c) == platform and str(c.get('videoId', '')) == video_id and possible_part(c) for c in candidates if isinstance(c, dict)):
                    return self.respond(409, {'message': 'Possível parte de evento: use o editor de fontes numeradas.'})
                if not any(platform_of(c) == platform and str(c.get('videoId', '')) == video_id
                           for c in candidates if isinstance(c, dict)):
                    # Archive candidates come from GitHub's metadata-only feed, not Oracle's OK.ru scan.
                    if platform != 'archive' and manual_url != canonical_url(platform, video_id):
                        return self.respond(404, {'message': 'Candidato não encontrado. Informe o link manual canônico do provedor.'})
                old = read_json(APPROVAL_FILE, {'approved': []})
                approved = old.get('approved', [])
                if not isinstance(approved, list):
                    raise ValueError('Fila inválida')
                duplicate = next((x for x in approved if isinstance(x, dict)
                                  and platform_of(x) == platform and str(x.get('videoId')) == video_id), None)
                if duplicate:
                    if str(duplicate.get('eventId') or '') == event_id:
                        return self.respond(200, {'message': 'Esta fonte já está vinculada a este evento; nenhuma duplicação foi criada.',
                                                  'alreadyApproved': True, 'eventId': event_id})
                    return self.respond(409, {'message': 'Esta fonte já tem aprovação registrada em outro evento',
                                              'alreadyApproved': True, 'eventId': duplicate.get('eventId')})
                # The editor keeps tombstones separately from the approval ledger.
                # Count only approvals still active on this exact event. Never erase
                # the ledger: daily quota, duplicate checks and history depend on it.
                edit = editor_entries()['events'].get(event_id, {})
                removed = edit.get('removed', [])
                if not isinstance(removed, list) or any(not isinstance(k, str) for k in removed):
                    raise ValueError('Remoções inválidas')
                removed = set(removed)
                active_keys = {platform_of(x) + '|' + str(x.get('videoId', ''))
                               for x in approved if isinstance(x, dict)
                               and x.get('eventId') == event_id
                               and valid_source(platform_of(x), str(x.get('videoId', '')))} - removed
                if platform + '|' + video_id in removed:
                    return self.respond(409, {'message': 'Fonte removida deste evento. Use o editor para restaurar.'})
                if len(active_keys) >= 5:
                    return self.respond(409, {'message': 'Limite de 5 fontes aprovadas ativas por evento'})
                record = {'eventId': event_id, 'videoId': video_id, 'platform': platform,
                          'approvedAt': iso_utc(now)}
                if platform == 'archive':
                    record['url']=manual_url
                    record['thumbnailUrl']='https://archive.org/services/img/'+manual_url.split('/')[4]
                thumb = allowed_thumbnail(candidate_thumbs().get((platform, video_id))) or allowed_thumbnail(manual_thumb) or record.get('thumbnailUrl')
                if thumb:
                    record['thumbnailUrl'] = thumb
                approved.append(record)
                write_json(APPROVAL_FILE, {'schemaVersion': 1, 'approved': approved[-5000:]})
                from jojo_notes_sync21 import source_committed
                source_committed(event_id,now)
                state['reviewCount'] = int(state.get('reviewCount', 0)) + 1
                state['failed'] = []
                try:
                    write_json(STATE_FILE, state)
                except OSError:
                    # Approval is already durable; the next request recomputes the daily count.
                    pass
                return self.respond(202, {'message': 'Aprovação recebida. GitHub Actions publicará após validação.',
                                          'approvedAt': iso_utc(now)})
            except (OSError, TypeError, ValueError):
                return self.respond(503, {'message': 'Não foi possível registrar a aprovação'})
        if self.path != '/api/jojo-monitor/request':
            return self.respond(404, {'message': 'Rota não encontrada'})
        if not self.origin_ok():
            return self.respond(403, {'message': 'Origem não autorizada'})
        try:
            length = int(self.headers.get('Content-Length', '-1'))
        except ValueError:
            length = -1
        if not (1 <= length <= 512) or self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
            return self.respond(400, {'message': 'Pedido inválido'})
        try:
            obj = json.loads(self.rfile.read(length).decode('utf-8'))
            secret = obj.get('key', '')
            if not isinstance(secret, str) or not (1 <= len(secret) <= 128):
                raise ValueError()
        except (ValueError, UnicodeError, AttributeError, TypeError):
            return self.respond(400, {'message': 'Pedido inválido'})
        now = now_ms()
        state = load_state(now)
        # Remote address is always 127.0.0.1 behind Caddy. Caddy sanitizes XFF;
        # keep a global failure ceiling as defense against forged or varied IPs.
        ip = self.client_ip()
        fails = state.get('failed', [])
        ip_fails = sum(f.get('ip') == ip for f in fails)
        if (ip_fails >= MAX_IP_FAILURES or len(fails) >= MAX_GLOBAL_FAILURES) and not verified_admin_session(secret):
            return self.respond(429, {'message': 'Muitas tentativas. Tente novamente em 15 minutos.'})
        if not verify(secret):
            fails.append({'at': now, 'ip': ip})
            state['failed'] = fails
            write_json(STATE_FILE, state)
            return self.respond(401, {'message': 'Chave incorreta'})
        current = status_payload(state, now)
        if current['running'] or current['queued']:
            return self.respond(409, {'message': 'Já existe uma verificação em andamento ou na fila'})
        if current['remainingToday'] == 0:
            return self.respond(429, {'message': 'Limite de 3 atualizações manuais atingido hoje'})
        if current['cooldownSeconds']:
            return self.respond(429, {'message': 'Aguarde o intervalo entre solicitações',
                                      'retryAfterSeconds': current['cooldownSeconds']})
        try:
            fd = os.open(str(TRIGGER_FILE), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            with os.fdopen(fd, 'w') as out:
                out.write(iso_utc(now) + '\n')
        except FileExistsError:
            return self.respond(409, {'message': 'Verificação já solicitada'})
        except OSError:
            return self.respond(503, {'message': 'Não foi possível agendar o monitor'})
        state['day'] = day_brazil(now)
        state['count'] = int(state.get('count', 0) or 0) + 1
        state['lastAt'] = now
        state['failed'] = []
        write_json(STATE_FILE, state)
        self.respond(202, {'message': 'Solicitação aceita. Monitor será iniciado pela Oracle.',
                           'usedToday': state['count'], 'dailyLimit': DAILY_LIMIT})


def main():
    if not PASSWORD_FILE.is_file():
        raise SystemExit('Configure a chave privada com set_password.py antes de iniciar a API.')
    if not ORIGINS or any(not origin.startswith('https://') for origin in ORIGINS):
        raise SystemExit('JOJO_ALLOWED_ORIGIN deve usar HTTPS.')
    server=BoundedHTTPServer if os.environ.get("JOJO_API_CONCURRENT","0")=="1" else HTTPServer
    server((HOST, PORT), Handler).serve_forever(poll_interval=0.5)


if __name__ == '__main__':
    main()