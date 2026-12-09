#!/usr/bin/env python3
"""Private membership and chat. Python 3.6+, no third-party dependencies."""
import base64, binascii, hashlib, hmac, ipaddress, json, os, re, secrets, sqlite3, sys, time
from pathlib import Path
from urllib.parse import urlsplit
import jojo_live_agenda as agenda
import jojo_live_nv as nv
DIR=Path(os.environ.get('JOJO_CTL_DIR','/var/lib/jojo-okru-control'))
DB=DIR/'live_chat.sqlite3'
TTL=7*86400
CHAT_TTL=86400
LIMIT=100
LOGIN_WINDOW=300
LOGIN_FAILURES=20
AVATAR_MAX=12000

def custom_valid(value):
    return isinstance(value,str) and 12<=len(value)<=128 and re.fullmatch(r'[!-~]+',value) is not None

def code_key():
    path=DIR/'member_code_key'
    if not path.exists():
        fd=os.open(str(path),os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
        with os.fdopen(fd,'wb') as f: f.write(secrets.token_bytes(32))
    key=path.read_bytes()
    if len(key)!=32: raise OSError('Chave de códigos inválida')
    return key

def custom_hash(code):
    return 'v2:'+hmac.new(code_key(),code.encode('ascii'),hashlib.sha256).hexdigest()

def find_code(db,code):
    if not custom_valid(code): return None
    return db.execute('SELECT * FROM members WHERE code_hash IN (?,?)',(digest(code),custom_hash(code))).fetchone()

def choose_code(db,requested=None):
    if requested is None or requested=='':
        code=fresh('jc1_')
    else:
        if not custom_valid(requested): raise ValueError('Código: 12 a 128 caracteres ASCII, sem espaços. Use uma senha forte.')
        code=requested
    if find_code(db,code): raise ValueError('Código já utilizado. Escolha outro.')
    return code,custom_hash(code)


def digest(value): return hashlib.sha256(value.encode('ascii')).hexdigest()
def fresh(prefix): return prefix+secrets.token_urlsafe(32)
def valid_token(value,prefix): return isinstance(value,str) and re.fullmatch(prefix+r'[A-Za-z0-9_-]{43}',value) is not None

def connect():
    fd=os.open(str(DB),os.O_CREAT|os.O_RDWR,0o600); os.close(fd)
    db=sqlite3.connect(str(DB),timeout=5); db.row_factory=sqlite3.Row
    db.execute('PRAGMA foreign_keys=ON')
    db.execute('CREATE TABLE IF NOT EXISTS members(id TEXT PRIMARY KEY,name TEXT NOT NULL,role TEXT NOT NULL,code_hash TEXT UNIQUE NOT NULL,active INTEGER NOT NULL DEFAULT 1,avatar TEXT NOT NULL DEFAULT \'\',seen INTEGER NOT NULL DEFAULT 0)')
    db.execute('CREATE TABLE IF NOT EXISTS member_sessions(hash TEXT PRIMARY KEY,member_id TEXT NOT NULL REFERENCES members(id),expires INTEGER NOT NULL)')
    db.execute('CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,text TEXT NOT NULL,at INTEGER NOT NULL)')
    if 'member_id' not in [r[1] for r in db.execute('PRAGMA table_info(messages)')]: db.execute('ALTER TABLE messages ADD COLUMN member_id TEXT')
    db.execute('CREATE TABLE IF NOT EXISTS member_login_failures(at INTEGER NOT NULL)')
    db.execute('CREATE TABLE IF NOT EXISTS member_login_failures_ip(at INTEGER NOT NULL,ip TEXT NOT NULL)')
    db.execute('CREATE INDEX IF NOT EXISTS member_login_failures_ip_idx ON member_login_failures_ip(ip,at)')
    db.execute('CREATE TABLE IF NOT EXISTS rc9_member_preferences(member_id TEXT PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE, hide_ratings INTEGER NOT NULL CHECK (hide_ratings IN (0,1)))')
    # JOJO_MEMBER_MEGA_PATCH_V1 — additive schema; existing member IDs and sessions are preserved.
    member_columns = [r[1] for r in db.execute('PRAGMA table_info(members)')]
    if 'member_elite' not in member_columns:
        db.execute('ALTER TABLE members ADD COLUMN member_elite INTEGER NOT NULL DEFAULT 0')
    db.execute("CREATE TABLE IF NOT EXISTS member_referral_codes(owner_id TEXT PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE, code TEXT NOT NULL UNIQUE, slots_total INTEGER NOT NULL CHECK(slots_total BETWEEN 1 AND 100), slots_used INTEGER NOT NULL DEFAULT 0 CHECK(slots_used >= 0 AND slots_used <= slots_total), active INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL)")
    db.execute("CREATE TABLE IF NOT EXISTS member_referral_uses(id INTEGER PRIMARY KEY AUTOINCREMENT, owner_id TEXT NOT NULL REFERENCES members(id), member_id TEXT NOT NULL UNIQUE REFERENCES members(id) ON DELETE CASCADE, created_at INTEGER NOT NULL)")
    db.execute("CREATE TABLE IF NOT EXISTS member_requests(id TEXT PRIMARY KEY, member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE, member_name TEXT NOT NULL, request_type TEXT NOT NULL CHECK(request_type IN ('show','ppv','match')), company TEXT NOT NULL DEFAULT '', title TEXT NOT NULL, event_date TEXT NOT NULL DEFAULT '', details TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','processing','completed','declined')), admin_note TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)")
    db.execute('CREATE INDEX IF NOT EXISTS member_requests_status_created_idx ON member_requests(status, created_at DESC)')
    db.execute("""CREATE TABLE IF NOT EXISTS member_bug_reports(
        id TEXT PRIMARY KEY,
        member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
        member_name TEXT NOT NULL,
        title TEXT NOT NULL,
        area TEXT NOT NULL,
        details TEXT NOT NULL,
        screenshot_url TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','reviewing','resolved','wont_fix')),
        admin_note TEXT NOT NULL DEFAULT '',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
    )""")
    db.execute('CREATE INDEX IF NOT EXISTS member_bug_reports_status_created_idx ON member_bug_reports(status, created_at DESC)')
    # JOJO_AUTOMATCH_ALREADY_ADDED_V1 — anotações de revisão, sem aprovar/publicar candidatos.
    db.execute('CREATE TABLE IF NOT EXISTS historical_candidate_done(candidate_key TEXT PRIMARY KEY CHECK(length(candidate_key)=64), member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE, created_at INTEGER NOT NULL)')
    db.execute('CREATE INDEX IF NOT EXISTS historical_candidate_done_created_idx ON historical_candidate_done(created_at DESC)')
    # JOJO_HISTORICAL_SUBMISSIONS_V1 — persistent, admin-only manual submissions.
    db.execute("""CREATE TABLE IF NOT EXISTS historical_submitted_candidates(
        candidate_key TEXT PRIMARY KEY,
        platform TEXT NOT NULL,
        video_id TEXT NOT NULL,
        url TEXT NOT NULL,
        title TEXT NOT NULL,
        duration TEXT NOT NULL DEFAULT '',
        thumbnail_url TEXT NOT NULL DEFAULT '',
        source_profiles TEXT NOT NULL DEFAULT '[]',
        possible_event_ids TEXT NOT NULL DEFAULT '[]',
        video_kind TEXT NOT NULL DEFAULT 'unknown',
        review TEXT NOT NULL DEFAULT 'pendente',
        note TEXT NOT NULL DEFAULT '',
        submitted_by TEXT NOT NULL REFERENCES members(id),
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        UNIQUE(platform,video_id)
    )""")
    db.execute('CREATE INDEX IF NOT EXISTS historical_submitted_candidates_updated_idx ON historical_submitted_candidates(updated_at DESC)')
    db.execute('CREATE TABLE IF NOT EXISTS historical_submitted_seed(id INTEGER PRIMARY KEY CHECK(id=1), seeded_at INTEGER NOT NULL)')
    # JOJO INBOX V1 — internal notifications shared by the website and TV.
    db.execute("""CREATE TABLE IF NOT EXISTS member_preferences_state(
        member_id TEXT PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE,
        updated_at INTEGER NOT NULL
    )""")
    db.execute("""CREATE TABLE IF NOT EXISTS member_favorite_companies(
        member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
        company_code TEXT NOT NULL,
        PRIMARY KEY(member_id, company_code)
    )""")
    db.execute("""CREATE TABLE IF NOT EXISTS member_favorite_shows(
        member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
        show_code TEXT NOT NULL,
        PRIMARY KEY(member_id, show_code)
    )""")
    db.execute("""CREATE TABLE IF NOT EXISTS member_inbox_messages(
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        kind TEXT NOT NULL DEFAULT 'general',
        target_type TEXT NOT NULL,
        target_value TEXT NOT NULL DEFAULT '',
        sender_id TEXT REFERENCES members(id) ON DELETE SET NULL,
        created_at INTEGER NOT NULL,
        external_ref TEXT UNIQUE,
        action_url TEXT NOT NULL DEFAULT '',
        action_label TEXT NOT NULL DEFAULT '',
        withdrawn_at INTEGER
    )""")
    db.execute("""CREATE TABLE IF NOT EXISTS member_inbox_recipients(
        message_id TEXT NOT NULL REFERENCES member_inbox_messages(id) ON DELETE CASCADE,
        member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
        delivered_at INTEGER NOT NULL,
        read_at INTEGER,
        deleted_at INTEGER,
        PRIMARY KEY(message_id, member_id)
    )""")
    # Safe in-place migration for existing Oracle databases; no manual SQL required.
    for table, columns in {
        'member_inbox_messages': {'action_url': "TEXT NOT NULL DEFAULT ''", 'action_label': "TEXT NOT NULL DEFAULT ''", 'withdrawn_at': 'INTEGER'},
        'member_inbox_recipients': {'deleted_at': 'INTEGER'}
    }.items():
        existing = {row['name'] for row in db.execute('PRAGMA table_info('+table+')').fetchall()}
        for column, declaration in columns.items():
            if column not in existing:
                db.execute('ALTER TABLE '+table+' ADD COLUMN '+column+' '+declaration)
    db.execute('CREATE INDEX IF NOT EXISTS member_inbox_recipient_unread_idx ON member_inbox_recipients(member_id, read_at, delivered_at DESC)')
    db.execute('CREATE INDEX IF NOT EXISTS member_inbox_message_created_idx ON member_inbox_messages(created_at DESC)')

    db.commit(); return db


def inbox_clean_text(value, limit, label):
    if not isinstance(value, str):
        raise ValueError(label + ' inválido')
    value = value.strip()
    if not 1 <= len(value) <= limit or any(ord(ch) < 32 and ch not in '\n\t' for ch in value):
        raise ValueError(label + ' deve ter de 1 a %d caracteres' % limit)
    return value


def inbox_code_list(values, limit=24):
    if not isinstance(values, list) or len(values) > limit:
        raise ValueError('Lista de favoritos inválida')
    result = []
    for value in values:
        if not isinstance(value, str):
            continue
        code = re.sub(r'[^a-z0-9_-]', '', value.strip().lower())[:40]
        if code and code not in result:
            result.append(code)
    return result


def inbox_create_message(db, title, body, kind, target_type, target_value, sender_id, now, external_ref=None, action_url='', action_label='', target_ids=None):
    if external_ref:
        previous = db.execute('SELECT id FROM member_inbox_messages WHERE external_ref=?', (external_ref,)).fetchone()
        if previous:
            count = db.execute('SELECT COUNT(*) FROM member_inbox_recipients WHERE message_id=?', (previous['id'],)).fetchone()[0]
            return {'id': previous['id'], 'recipients': int(count), 'already': True}

    if target_type == 'all':
        targets = db.execute('SELECT id FROM members WHERE active=1 ORDER BY id').fetchall()
    elif target_type == 'member':
        member = db.execute('SELECT id FROM members WHERE id=? AND active=1', (target_value,)).fetchone()
        targets = [member] if member else []
    elif target_type == 'members':
        if not isinstance(target_ids, list) or not 1 <= len(target_ids) <= 300:
            raise ValueError('Escolha de 1 a 300 membros para a mensagem.')
        normalized_ids = []
        seen_ids = set()
        for member_id in target_ids:
            if not isinstance(member_id, str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,80}', member_id):
                raise ValueError('A seleção contém um ID de membro inválido.')
            if member_id not in seen_ids:
                seen_ids.add(member_id)
                normalized_ids.append(member_id)
        if not normalized_ids:
            raise ValueError('Escolha pelo menos um membro para receber a mensagem.')
        placeholders = ','.join('?' for _ in normalized_ids)
        targets = db.execute(
            'SELECT id FROM members WHERE active=1 AND id IN (' + placeholders + ') ORDER BY id',
            tuple(normalized_ids)
        ).fetchall()
        if len(targets) != len(normalized_ids):
            raise ValueError('Um ou mais membros selecionados não estão mais ativos. Atualize a lista e tente novamente.')
        target_value = json.dumps([target['id'] for target in targets], separators=(',', ':'))
    elif target_type == 'favorite_company':
        targets = db.execute("""SELECT DISTINCT m.id FROM members m
            JOIN member_favorite_companies f ON f.member_id=m.id
            WHERE m.active=1 AND lower(f.company_code)=lower(?)
            ORDER BY m.id""", (target_value,)).fetchall()
    elif target_type == 'subscription_plan':
        raise ValueError('O filtro de assinaturas ficará disponível quando os planos e os vínculos ativos forem conectados à conta JOJO.')
    else:
        raise ValueError('Filtro de destinatários inválido')

    if not targets:
        raise ValueError('Nenhum membro ativo corresponde a esse filtro.')
    ident = secrets.token_hex(16)
    db.execute("""INSERT INTO member_inbox_messages
        (id,title,body,kind,target_type,target_value,sender_id,created_at,external_ref,action_url,action_label)
        VALUES(?,?,?,?,?,?,?,?,?,?,?)""",
        (ident, title, body, kind, target_type, target_value or '', sender_id, now, external_ref, action_url, action_label))
    db.executemany("""INSERT INTO member_inbox_recipients(message_id,member_id,delivered_at)
        VALUES(?,?,?)""", [(ident, target['id'], now) for target in targets])
    return {'id': ident, 'recipients': len(targets), 'already': False}


def inbox_service_send(body):
    if not isinstance(body, dict):
        return 400, {'message': 'Pedido inválido'}
    member_id = body.get('member_id')
    if not isinstance(member_id, str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,80}', member_id):
        return 400, {'message': 'Membro inválido'}
    try:
        title = inbox_clean_text(body.get('title'), 100, 'Título')
        text = inbox_clean_text(body.get('body'), 1200, 'Mensagem')
        external_ref = body.get('external_ref')
        if external_ref is not None:
            if not isinstance(external_ref, str) or not re.fullmatch(r'[A-Za-z0-9:_-]{1,120}', external_ref):
                raise ValueError('Referência de mensagem inválida')
        kind = body.get('kind', 'sale')
        if kind not in ('sale', 'access', 'offer', 'event', 'general'):
            raise ValueError('Tipo de mensagem inválido')
        action_url = body.get('action_url', '')
        action_label = body.get('action_label', '')
        if action_url:
            if not isinstance(action_url, str) or len(action_url) > 1000 or not action_url.startswith('https://'):
                raise ValueError('Link de ação inválido')
            parsed = urlsplit(action_url)
            if not parsed.hostname or parsed.username or parsed.password:
                raise ValueError('Link de ação inválido')
            action_label = inbox_clean_text(action_label or 'Abrir', 40, 'Texto do botão')
        else:
            action_url = ''
            action_label = ''
        now = int(time.time())
        db = connect()
        try:
            with db:
                db.execute('BEGIN IMMEDIATE')
                result = inbox_create_message(db, title, text, kind, 'member', member_id, None, now, external_ref, action_url, action_label)
                return 200, {'success': True, **result}
        finally:
            db.close()
    except ValueError as exc:
        return 400, {'message': str(exc)}
    except (OSError, sqlite3.Error):
        return 503, {'message': 'Caixa de mensagens temporariamente indisponível'}


def public(row,now): return dict(id=row['id'],name=row['name'],role=row['role'],avatar=row['avatar'],active=bool(row['active']),online=bool(row['active'] and row['seen']>=now-90),elite=bool(row['member_elite']))
def rating_preference(db,member):
    row=db.execute('SELECT hide_ratings FROM rc9_member_preferences WHERE member_id=?',(member,)).fetchone()
    return bool(row[0]) if row else None

def session(db,token,now):
    if not valid_token(token,'jm1_'): return None
    return db.execute('SELECT m.*,s.expires FROM member_sessions s JOIN members m ON m.id=s.member_id WHERE s.hash=? AND s.expires>? AND m.active=1',(digest(token),now)).fetchone()
def is_admin(token):
    try:
        with connect() as db:
            row=session(db,token,int(time.time())); return bool(row and row['role'] in ('owner','admin'))
    except (OSError,sqlite3.Error): return False
    finally:
        if 'db' in locals(): db.close()
def name_value(value):
    if not isinstance(value,str): raise ValueError('Nome inválido')
    value=' '.join(value.split())
    if not 1<=len(value)<=40 or any(ord(c)<32 or ord(c)==127 for c in value): raise ValueError('Nome deve ter de 1 a 40 caracteres')
    return value
def avatar_value(value):
    if value=='': return value
    if not isinstance(value,str) or len(value)>AVATAR_MAX+32: raise ValueError('Foto inválida')
    prefix='data:image/jpeg;base64,'
    if value.startswith(prefix):
        encoded=value[len(prefix):]
        if len(encoded)>AVATAR_MAX: raise ValueError('Foto acima do limite')
        try: raw=base64.b64decode(encoded,validate=True)
        except (ValueError,binascii.Error): raise ValueError('Foto inválida')
        if not raw.startswith(b'\xff\xd8\xff') or not raw.endswith(b'\xff\xd9'): raise ValueError('Foto JPEG inválida')
        return prefix+base64.b64encode(raw).decode('ascii')
    if len(value)>1500 or any(ord(c)<=32 or ord(c)==127 for c in value): raise ValueError('URL inválida')
    u=urlsplit(value)
    if u.scheme!='https' or not u.hostname or u.username is not None or u.password is not None or '\\' in value or u.port not in (None,443): raise ValueError('Use uma URL HTTPS de imagem pública')
    host=u.hostname.rstrip('.').lower()
    try:
        ip=ipaddress.ip_address(host)
    except ValueError:
        if '.' not in host or host.endswith(('.local','.localhost','.internal','.home.arpa')): raise ValueError('Use uma URL de imagem pública')
    else:
        if not ip.is_global: raise ValueError('Use uma URL de imagem pública')
    return value

def unique_name(db,name,except_id=None):
    for item in db.execute('SELECT id,name FROM members WHERE active=1'):
        if item['id']!=except_id and item['name'].casefold()==name.casefold(): raise ValueError('Já existe um membro com esse nome')
    return name

def create_member(db,name,role,requested=None):
    name=unique_name(db,name)
    if db.execute('SELECT COUNT(*) FROM members').fetchone()[0]>=200: raise ValueError('Limite de 200 contas atingido')
    code,code_hash=choose_code(db,requested); mid=secrets.token_hex(12)
    db.execute('INSERT INTO members(id,name,role,code_hash) VALUES(?,?,?,?)',(mid,name,role,code_hash))
    return mid,code

def bootstrap(rotate=False):
    db=connect()
    try:
        with db:
            db.execute('BEGIN IMMEDIATE'); row=db.execute("SELECT id FROM members WHERE role='owner'").fetchone()
            if row:
                if not rotate: print('Administrador já existe. Use rotate-owner para revogar suas sessões e emitir novo código.'); return
                code,code_hash=choose_code(db); db.execute('UPDATE members SET code_hash=?,active=1 WHERE id=?',(code_hash,row['id'])); db.execute('DELETE FROM member_sessions WHERE member_id=?',(row['id'],))
            else: _,code=create_member(db,'Jojo','owner')
        print('Código privado de Jojo: '+code); print('Guarde em privado. Os códigos antigos do chat não são aceitos nesta versão.')
    finally: db.close()

# JOJO 1.9.4: preserve schedule identity and metadata, not media availability.
def live_key1940(title,date):
    import unicodedata
    title=''.join(c for c in unicodedata.normalize('NFKD',str(title or '')) if not unicodedata.combining(c))
    return str(date)+'|'+re.sub(r'[^\w]+|_+',' ',title.lower()).strip()

def jl194_windows(data,now):
    cache=agenda.load_cache()
    nv_cache=nv.read_cache(now)
    automatic=nv.merge(agenda.calendar_windows(cache,now),nv_cache.get('events',[])) if data.get('autoCalendar',True) else []
    ignored=set(data.get('ignoredAuto',[]))
    automatic=[w for w in automatic if w['id'] not in ignored]
    manual=[w for w in data['windows'] if w['end']+data['after']*60>=now-86400]
    automatic=[w for w in automatic if not any(m['title'].casefold()==w['title'].casefold() and agenda.date_at(m['start'])==agenda.date_at(w['start']) for m in manual)]
    rows={w['id']:dict(w) for w in manual+automatic}
    archive=data.get('eventArchive194',{})
    for ident,end in data.get('endOverrides194',{}).items():
        w=rows.get(ident)
        if w is None and ident not in ignored and end>now:
            old=archive.get(ident)
            if old and (not old.get('automatic') or data.get('autoCalendar',True)):
                w=rows[ident]=dict(old)
        if w is not None and end>w['start'] and end<=w['start']+86400:
            w['end']=max(w['end'],end)
            w['extended194']=True
    for ident,w in rows.items():
        if ident in data.get('manualOff195',[]):w['manualOff195']=True
        if ident in data.get('noBroadcastIds1940',[]) or live_key1940(w.get('title'),agenda.date_at(w['start']).isoformat()) in data.get('noBroadcast1940',[]):w['manualOff195']=True;w['noBroadcast1940']=True
    from jojo_sessions21 import merge_manual
    merge_manual(data,rows,now,jl175_event_tag)
    # JOJO_EVENT_EDIT_V1 — metadata overrides keep the original event ID and source tag.
    overrides=data.get('eventOverrides194',{})
    for ident,patch in overrides.items():
        event=rows.get(ident)
        if not event or not isinstance(patch,dict): continue
        if isinstance(patch.get('title'),str): event['title']=patch['title']
        if isinstance(patch.get('company'),str): event['company']=patch['company']
        if type(patch.get('start')) is int and type(patch.get('end')) is int:
            event['start']=patch['start']; event['end']=patch['end']
            event['eventDate']=agenda.date_at(patch['start']).isoformat()
            event['date']=event['eventDate']
        if isinstance(patch.get('show'),str): event['show']=patch['show']
    return sorted(rows.values(),key=lambda w:w['start'])

def jl194_save_archive(data,windows):
    tags={s.get('category','').lower() for s in data['sources']}
    archive=data.setdefault('eventArchive194',{})
    changed=False
    for w in windows:
        if w.get('manualOverride21') or jl175_event_tag(w['id']).lower() not in tags:continue
        item={k:w[k] for k in ('id','title','start','end','automatic','estimated','eventDate','company','show','source','publishedStart','extended194') if k in w}
        if archive.get(w['id'])!=item:
            archive[w['id']]=item;changed=True
    return changed

def live_request(db,body,admin,now):
    action=body['action']
    db.execute('CREATE TABLE IF NOT EXISTS jojo_live_state(id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL)')
    row=db.execute('SELECT data FROM jojo_live_state WHERE id=1').fetchone()
    data=json.loads(row[0]) if row else {'mode':'auto','before':30,'after':60,'windows':[],'sources':[]}
    def textval(key,limit):
        val=body.get(key)
        if not isinstance(val,str) or not 1<=len(val.strip())<=limit or any(ord(c)<32 for c in val): raise ValueError('Campo inválido: '+key)
        return val.strip()
    data.setdefault('ignoredAuto',[])
    data.setdefault('autoCalendar',True)
    data.setdefault('testUntil',0)
    if action!='live_state':
        if not admin: return 403,{'message':'Apenas administradores'}
        if action=='live_settings':
            mode=body.get('mode'); before=body.get('before'); after=body.get('after')
            if mode not in ('auto','on','off') or before not in (15,30,60) or after not in (15,30,60,120): raise ValueError('Configuração inválida')
            data.update(mode=mode,before=before,after=after)
            if type(body.get('autoCalendar')) is bool:data['autoCalendar']=body['autoCalendar']
        elif action=='live_test':
            if data['mode']!='auto':raise ValueError('Selecione agenda automática antes do teste')
            data['testUntil']=now+300
        elif action=='live_test_stop':
            data['testUntil']=0
        elif action=='live_restore_auto':
            data['ignoredAuto']=[]
        elif action=='live_broadcast1940':
            import datetime
            title=textval('title',300); date=textval('date',10); enabled=body.get('enabled'); ident=body.get('id','')
            if not re.fullmatch(r'\d{4}-\d{2}-\d{2}',date) or type(enabled) is not bool or not isinstance(ident,str) or len(ident)>220:raise ValueError('Evento inválido')
            datetime.datetime.strptime(date,'%Y-%m-%d')
            key=live_key1940(title,date); keys=set(data.get('noBroadcast1940',[])); ids=set(data.get('noBroadcastIds1940',[]))
            if enabled:keys.discard(key);ids.discard(ident)
            else:
                if (len(keys)>=2000 and key not in keys) or (ident and len(ids)>=2000 and ident not in ids):raise ValueError('Limite de exclusões')
                keys.add(key)
                if ident:ids.add(ident)
            data['noBroadcast1940']=sorted(keys);data['noBroadcastIds1940']=sorted(ids)
        elif action=='live_manual21':
            from jojo_sessions21 import manual_action
            manual_action(data,body,now,jl194_windows(data,now),jl175_event_tag)
        elif action=='live_toggle195':
            ident=body.get('id'); enabled=body.get('enabled')
            if not isinstance(ident,str) or type(enabled) is not bool:raise ValueError('Controle inválido')
            windows=jl194_windows(data,now)
            w=next((x for x in windows if x['id']==ident),None)
            if not w:w=data.get('eventArchive194',{}).get(ident)
            if not w or ident in data.get('ignoredAuto',[]):raise ValueError('Evento não localizado')
            off=data.setdefault('manualOff195',[])
            if enabled:
                if body.get('authorized') is not True:raise ValueError('Confirme autorização para o período adicional')
                if data['mode']=='off':raise ValueError('Ao Vivo global desligado')
                if not w['start']<=now<w['start']+86400:raise ValueError('Controle manual disponível nas primeiras 24 horas do evento')
                end=w['start']+86400
                data.setdefault('endOverrides194',{})[ident]=end
                data.setdefault('eventArchive194',{})[ident]=dict(w,end=end,extended194=True)
                if ident in off:off.remove(ident)
            elif ident not in off:off.append(ident)
        elif action=='live_extend_window194':
            if body.get('authorized') is not True: raise ValueError('Confirme a autorização da fonte para o período adicional')
            ident=body.get('id'); minutes=body.get('minutes')
            if not isinstance(ident,str) or type(minutes) is not int or minutes not in (30,60,120): raise ValueError('Extensão inválida')
            if data['mode']=='off':raise ValueError('Ao Vivo desligado manualmente. Ajuste o modo antes de prorrogar.')
            windows=jl194_windows(data,now)
            w=next((x for x in windows if x['id']==ident),None)
            if not w and ident not in data.get('ignoredAuto',[]):
                old=data.get('eventArchive194',{}).get(ident)
                if old and old.get('automatic') and data.get('autoCalendar',True):w=dict(old)
            if not w or not w['start']<=now<w['start']+86400:raise ValueError('Somente eventos iniciados nas últimas 24 horas podem ser prorrogados')
            end=max(now,w['end'])+minutes*60
            if end>w['start']+86400:raise ValueError('Limite de 24 horas por evento')
            jl194_save_archive(data,windows)
            data.setdefault('endOverrides194',{})[ident]=end
            if ident in data.get('manualOff195',[]):data['manualOff195'].remove(ident)
            # Retain metadata for an extension even when the automatic cache rolls forward.
            data.setdefault('eventArchive194',{})[ident]=dict(w,end=end,extended194=True)
        elif action=='live_event_update':
            ident=body.get('id')
            if not isinstance(ident,str) or not 1<=len(ident)<=220: raise ValueError('ID do evento inválido')
            title=textval('title',120)
            company=body.get('company','')
            if not isinstance(company,str) or len(company.strip())>60 or any(ord(ch)<32 for ch in company): raise ValueError('Companhia inválida')
            start=body.get('start'); end=body.get('end')
            if type(start) is not int or type(end) is not int or not (now-366*86400<=start<end<=now+366*86400) or end-start>24*3600: raise ValueError('Data ou horário inválido; a duração máxima é 24 horas')
            windows=jl194_windows(data,now)
            event=next((w for w in windows if str(w.get('id'))==ident),None)
            if event is None:
                archived=data.get('eventArchive194',{}).get(ident)
                tagged={s.get('category','').lower() for s in data.get('sources',[])}
                if archived and jl175_event_tag(ident).lower() in tagged: event=archived
            if event is None: raise ValueError('Evento não encontrado na Agenda. Atualize a grade e tente novamente.')
            patch={'title':title,'company':company.strip(),'start':start,'end':end}
            data.setdefault('eventOverrides194',{})[ident]=patch
            for item in data.get('windows',[]):
                if str(item.get('id'))==ident: item.update(title=title,start=start,end=end)
            archive=data.setdefault('eventArchive194',{})
            if ident in archive: archive[ident].update(patch)
        elif action=='live_window':
            start=body.get('start'); end=body.get('end'); title=textval('title',120)
            if type(start) is not int or type(end) is not int or not (now-86400<=start<end<=now+366*86400) or end-start>24*3600: raise ValueError('Horário inválido')
            data['windows']=[w for w in data['windows'] if w['end']+data['after']*60>=now-7*86400 and not (w['title']==title and w['start']==start)]
            if len(data['windows'])>=100: raise ValueError('Limite de 100 eventos')
            data['windows'].append({'id':secrets.token_hex(8),'title':title,'start':start,'end':end})
        elif action in ('live_source','live_source_edit'):
            if body.get('authorized') is not True: raise ValueError('Confirme permissão de compartilhamento')
            category=textval('category',80); label=textval('label',100); url=textval('url',1500)
            player=body.get('player','external')
            if player not in ('external','iframe','hls','mp4','dash'): raise ValueError('Tipo de player inválido')
            u=urlsplit(url)
            if u.scheme!='https' or not u.hostname or u.username is not None or u.password is not None or '\\' in url or u.port not in (None,443) or any(c.isspace() for c in url): raise ValueError('Use URL HTTPS pública')
            host=u.hostname.rstrip('.').lower()
            try: ip=ipaddress.ip_address(host)
            except ValueError:
                if '.' not in host or host.endswith(('.local','.localhost','.internal','.home.arpa')): raise ValueError('URL pública necessária')
            else:
                if not ip.is_global: raise ValueError('URL pública necessária')
            if u.fragment or (u.query and player != 'iframe'): raise ValueError('Use página pública estável, sem parâmetros ou fragmentos')
            if player=='hls' and not u.path.lower().endswith('.m3u8'): raise ValueError('Informe uma playlist HLS pública .m3u8')
            if player=='mp4' and not u.path.lower().endswith('.mp4'): raise ValueError('Informe um arquivo MP4 público .mp4')
            if player=='dash' and not u.path.lower().endswith('.mpd'): raise ValueError('Informe um manifesto DASH público .mpd')
            existing=None
            if action=='live_source_edit':
                ident=textval('id',100)
                existing=next((s for s in data['sources'] if s['id']==ident),None)
                if existing is None: raise ValueError('Fonte não encontrada; atualize a lista')
                if re.fullmatch(r'JL-EVENT-[0-9a-f]{16}',existing['category'],re.I) or re.fullmatch(r'JL-EVENT-[0-9a-f]{16}',category,re.I): raise ValueError('Edite somente fontes gerais neste formulário')
            if existing is None and len(data['sources'])>=300: raise ValueError('Limite de 300 fontes')
            if any(s is not existing and s['category']==category and s['url']==url for s in data['sources']): raise ValueError('Fonte já cadastrada')
            if existing is None:
                data['sources'].append({'id':secrets.token_hex(8),'category':category,'label':label,'url':url,'player':player})
            else:
                existing.update(category=category,label=label,url=url,player=player)
        elif action=='live_delete':
            kind=body.get('kind')
            if kind not in ('windows','sources'): raise ValueError('Tipo inválido')
            ident=body.get('id')
            if kind=='windows' and isinstance(ident,str):data.get('endOverrides194',{}).pop(ident,None)
            if kind=='windows' and isinstance(ident,str) and re.fullmatch(r'auto-[a-f0-9]{20}',ident):
                if ident not in data['ignoredAuto']:
                    if len(data['ignoredAuto'])>=1000:raise ValueError('Limite de exceções; restaure a agenda')
                    data['ignoredAuto'].append(ident)
            else:data[kind]=[item for item in data[kind] if item['id']!=ident]
        else: return 400,{'message':'Ação inválida'}
        db.execute('INSERT OR REPLACE INTO jojo_live_state VALUES(1,?)',(json.dumps(data,ensure_ascii=False),))
    cache=agenda.load_cache()
    nv_cache=nv.read_cache(now)
    windows=jl194_windows(data,now)
    # Archive only on authenticated admin requests; no extra writes if unchanged.
    if admin and jl194_save_archive(data,windows):
        db.execute('INSERT OR REPLACE INTO jojo_live_state VALUES(1,?)',(json.dumps(data,ensure_ascii=False),))
    current=[w for w in windows if not w.get('manualOff195') and w['start']-(0 if w.get('manualOverride21') else data['before']*60)<=now<w['end']+(0 if w.get('manualOverride21') else data['after']*60)]
    if data['testUntil']>now:current.append({'id':'test','title':'TESTE JOJO LIVE (5 min)','start':data['testUntil']-300,'end':data['testUntil'],'test':True})
    active=data['mode']=='on' or (data['mode']=='auto' and bool(current))
    if admin:
        known={w['id'] for w in windows}
        tags={s.get('category','').lower() for s in data['sources']}
        # Archived rows are visible to administrators only, never active by archive alone.
        windows=windows+[dict(w,archived194=True) for ident,w in data.get('eventArchive194',{}).items() if ident not in known and jl175_event_tag(ident).lower() in tags]
        # Apply the same metadata overrides to archived rows exposed only to admins.
        for event in windows:
            patch=data.get('eventOverrides194',{}).get(str(event.get('id')),{})
            if not isinstance(patch,dict): continue
            if isinstance(patch.get('title'),str): event['title']=patch['title']
            if isinstance(patch.get('company'),str): event['company']=patch['company']
            if type(patch.get('start')) is int and type(patch.get('end')) is int:
                event['start']=patch['start']; event['end']=patch['end']
                event['eventDate']=agenda.date_at(patch['start']).isoformat(); event['date']=event['eventDate']

    sources=[dict(s) if active or admin else {k:v for k,v in s.items() if k!='url'} for s in data['sources']]
    try:
        from jojo_live_collector import public_health
        collector_health=public_health(data['sources'],now)
    except Exception:
        collector_health={'updatedAt':None,'running':False,'sources':{}}
    return 200,{'collectorHealth':collector_health,'active':active,'mode':data['mode'],'before':data['before'],'after':data['after'],'windows':windows,'sources':sources,'current':current,'serverTime':now,'sourceIntegration':'public_schedule','nvEvents':nv_cache.get('events',[]),'nvSyncedAt':nv_cache.get('syncedAt'),'admin':admin,'autoCalendar':data['autoCalendar'],'calendarSyncedAt':(cache or {}).get('syncedAt'),'calendarGeneratedAt':(cache or {}).get('catalogGeneratedAt'),'ignoredAutoCount':len(data['ignoredAuto']),'testUntil':data['testUntil'],'noBroadcast1940':data.get('noBroadcast1940',[]),'noBroadcastIds1940':data.get('noBroadcastIds1940',[])}

# JOJO 1.7.5: feedback from authenticated members; no network/media inspection.
def jl175_event_tag(event_id):
    a,b=2166136261,5381
    raw=str(event_id).encode('utf-16-le','surrogatepass')
    for i in range(0,len(raw),2):
        c=raw[i]+256*raw[i+1]
        a=((a^c)*16777619)&0xffffffff
        b=((b*33)^c)&0xffffffff
    return 'JL-EVENT-%08x%08x'%(a,b)

def jl175_revision(source):
    return hashlib.sha256(json.dumps([source['id'],source.get('url',''),source.get('player',''),source.get('category','')],ensure_ascii=False,separators=(',',':')).encode('utf-8')).hexdigest()[:32]

def jl175_live(db,body,admin,now,mid):
    voting=body.get('action')=='live_vote'
    code,state=live_request(db,{'action':'live_state'} if voting else body,admin,now)
    if code!=200: return code,state
    db.execute('CREATE TABLE IF NOT EXISTS jojo_live_votes(source_id TEXT NOT NULL, revision TEXT NOT NULL, member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE, vote INTEGER NOT NULL CHECK(vote IN (-1,1)), PRIMARY KEY(source_id,member_id))')
    # Compare against persisted records, not the redacted response outside the event.
    row=db.execute('SELECT data FROM jojo_live_state WHERE id=1').fetchone()
    saved=json.loads(row[0]).get('sources',[]) if row else []
    revisions={s['id']:jl175_revision(s) for s in saved}
    for old in db.execute('SELECT DISTINCT source_id,revision FROM jojo_live_votes').fetchall():
        if revisions.get(old[0])!=old[1]:
            db.execute('DELETE FROM jojo_live_votes WHERE source_id=? AND revision=?',(old[0],old[1]))
    tags={jl175_event_tag(w['id']).lower() for w in state.get('windows',[]) if w.get('start',0)<=now<w.get('end',0) and not w.get('test') and not w.get('archived194') and not w.get('manualOff195')}
    eligible={s['id']:s for s in state.get('sources',[]) if state.get('active') and s.get('url') and s.get('player') in ('hls','iframe','mp4','dash') and s.get('category','').lower() in tags}
    if voting:
        ident=body.get('id'); value=body.get('vote'); revision=body.get('revision')
        if not isinstance(ident,str) or type(value) is not int or value not in (-1,0,1): return 400,{'message':'Voto inválido'}
        if ident not in eligible or revision!=revisions.get(ident): return 409,{'message':'Servidor alterado ou fora do horário. Atualize a lista.'}
        if value==0: db.execute('DELETE FROM jojo_live_votes WHERE source_id=? AND member_id=?',(ident,mid))
        else: db.execute('INSERT OR REPLACE INTO jojo_live_votes(source_id,revision,member_id,vote) VALUES(?,?,?,?)',(ident,revision,mid,value))
    counts={}
    for r in db.execute('SELECT v.source_id,SUM(CASE WHEN v.vote=1 THEN 1 ELSE 0 END),SUM(CASE WHEN v.vote=-1 THEN 1 ELSE 0 END),MAX(CASE WHEN v.member_id=? THEN v.vote ELSE 0 END),MIN(CASE WHEN v.member_id=? THEN v.vote ELSE 0 END) FROM jojo_live_votes v JOIN members m ON m.id=v.member_id WHERE m.active=1 GROUP BY v.source_id',(mid,mid)):
        counts[r[0]]=(r[1],r[2],r[3] or r[4])
    state['sourceVotes']={ident:{'revision':revisions[ident],'up':counts.get(ident,(0,0,0))[0],'down':counts.get(ident,(0,0,0))[1],'mine':counts.get(ident,(0,0,0))[2]} for ident in eligible}
    if voting: return 200,{'id':ident,'rating':state['sourceVotes'][ident]}
    return code,state

# JOJO 1.7.7: member access isolation for the private catalogue.
def jl177_member_live(db,body,admin,now,mid):
    action=body.get('action')
    if not admin and action in ('live_state','live_vote'):
        # Account-wide, not session-wide; separate budgets for reads and votes.
        db.execute('CREATE TABLE IF NOT EXISTS jojo_live_access_budget(member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE, action TEXT NOT NULL, bucket INTEGER NOT NULL, hits INTEGER NOT NULL, PRIMARY KEY(member_id,action))')
        bucket=now//60
        limit=60 if action=='live_state' else 30
        old=db.execute('SELECT bucket,hits FROM jojo_live_access_budget WHERE member_id=? AND action=?',(mid,action)).fetchone()
        hits=old[1] if old and old[0]==bucket else 0
        if hits>=limit:
            return 429,{'message':'Muitas consultas ao Ao Vivo. Aguarde alguns segundos.','retryAfter':60-now%60}
        db.execute('INSERT OR REPLACE INTO jojo_live_access_budget VALUES(?,?,?,?)',(mid,action,bucket,hits+1))
    code,state=jl175_live(db,body,admin,now,mid)
    if code!=200 or admin or action!='live_state': return code,state
    # Authoritative time window, not a client-provided event or role.
    tags={jl175_event_tag(w['id']).lower() for w in state.get('windows',[]) if w.get('start',0)<=now<w.get('end',0) and not w.get('test') and not w.get('archived194') and not w.get('manualOff195')} if state.get('active') else set()
    # Keep the playable source transparent to the viewer. Do not expose unrelated
    # general catalogue entries, past/future events or administrator test sources.
    state['sources']=[s for s in state.get('sources',[]) if s.get('category','').lower() in tags]
    ids={s['id'] for s in state['sources']}
    state['sourceVotes']={k:v for k,v in state.get('sourceVotes',{}).items() if k in ids}
    return code,state

# JOJO_MEMBER_MEGA_PATCH_V1 helpers

def referral_info(db, member_id):
    row = db.execute('SELECT code,slots_total,slots_used,active FROM member_referral_codes WHERE owner_id=?', (member_id,)).fetchone()
    if not row or not row['active']:
        return None
    total = int(row['slots_total'])
    used = int(row['slots_used'])
    created = db.execute(
        'SELECT m.name,m.active,u.created_at FROM member_referral_uses u '
        'JOIN members m ON m.id=u.member_id WHERE u.owner_id=? ORDER BY u.created_at ASC,u.id ASC',
        (member_id,)
    ).fetchall()
    return {
        'code': row['code'],
        'total': total,
        'used': used,
        'remaining': max(0, total-used),
        'createdAccounts': [
            {'name': item['name'], 'active': bool(item['active']), 'createdAt': int(item['created_at'])}
            for item in created
        ]
    }


def create_referral_code(db, member_id, slots, now):
    if type(slots) is not int or not 1 <= slots <= 100:
        raise ValueError('A quantidade de vagas deve ser de 1 a 100')
    old = db.execute('SELECT code FROM member_referral_codes WHERE owner_id=?', (member_id,)).fetchone()
    if old:
        raise ValueError('Este membro já possui um código de referência')
    code = 'JR1_' + secrets.token_urlsafe(24)
    db.execute('INSERT INTO member_referral_codes(owner_id,code,slots_total,slots_used,active,created_at) VALUES(?,?,?,0,1,?)',
               (member_id, code, slots, now))
    return code


def grant_referral_slots(db, member_id, slots, now):
    if type(slots) is not int or not 1 <= slots <= 100:
        raise ValueError('A quantidade de vagas adicionais deve ser de 1 a 100')
    member = db.execute('SELECT role,member_elite,active FROM members WHERE id=?', (member_id,)).fetchone()
    if not member:
        raise ValueError('Membro não encontrado')
    if member['role'] != 'member' or not bool(member['member_elite']):
        raise ValueError('Somente membros Elite podem receber convites')
    if not member['active']:
        raise ValueError('Reative o membro antes de conceder convites')
    old = db.execute('SELECT slots_total,slots_used,active FROM member_referral_codes WHERE owner_id=?', (member_id,)).fetchone()
    if old:
        total = int(old['slots_total']) + slots
        if total > 100:
            raise ValueError('O limite acumulado é de 100 convites por membro')
        changed = db.execute('UPDATE member_referral_codes SET slots_total=?,active=1 WHERE owner_id=?',
                             (total, member_id))
        if changed.rowcount != 1:
            raise ValueError('Não foi possível atualizar as vagas deste membro')
    else:
        create_referral_code(db, member_id, slots, now)
    info = referral_info(db, member_id)
    if not info:
        raise ValueError('Não foi possível ativar o código de referência')
    return info


def community_member_list_visibility(payload, admin):
    """Only admins may see active members who are currently offline."""
    if admin or not isinstance(payload, dict):
        return payload
    result = dict(payload)
    members = result.get('members')
    if isinstance(members, list):
        result['members'] = [
            member for member in members
            if isinstance(member, dict)
            and member.get('active') is not False
            and member.get('online') is True
        ]
    return result


def community_profile_is_visible(db, target_id, member_id, admin, now):
    """Members/Elite may open only their own profile or an online profile."""
    if admin or not target_id or str(target_id) == str(member_id):
        return True
    target = db.execute('SELECT active,seen FROM members WHERE id=?', (str(target_id),)).fetchone()
    return bool(target and target['active'] and int(target['seen'] or 0) >= now - 90)


def admin_public(row, now, db):
    data = public(row, now)
    data['elite'] = bool(row['member_elite'])
    ref = db.execute('SELECT slots_total,slots_used,active FROM member_referral_codes WHERE owner_id=?', (row['id'],)).fetchone()
    if ref:
        created = db.execute(
            'SELECT m.id,m.name,m.active,u.created_at FROM member_referral_uses u '
            'JOIN members m ON m.id=u.member_id WHERE u.owner_id=? ORDER BY u.created_at ASC,u.id ASC',
            (row['id'],)
        ).fetchall()
        data['referral'] = {
            'total': int(ref['slots_total']),
            'used': int(ref['slots_used']),
            'remaining': max(0, int(ref['slots_total'])-int(ref['slots_used'])),
            'active': bool(ref['active']),
            'createdAccounts': [
                {'id': item['id'], 'name': item['name'], 'active': bool(item['active']), 'createdAt': int(item['created_at'])}
                for item in created
            ]
        }
    else:
        data['referral'] = None
    return data

def register_member(db, body, client_ip, now):
    db.execute('DELETE FROM member_login_failures_ip WHERE at<=?', (now-LOGIN_WINDOW,))
    failures = db.execute('SELECT COUNT(*) FROM member_login_failures_ip WHERE ip=?', (client_ip,)).fetchone()[0]
    if failures >= LOGIN_FAILURES:
        return 429, {'message': 'Muitas tentativas de convite. Aguarde 5 minutos.'}
    referral = body.get('referralCode') or body.get('referral') or ''
    if not isinstance(referral, str):
        referral = ''
    referral = referral.strip()
    invite = db.execute('SELECT c.owner_id,c.slots_total,c.slots_used,m.active AS owner_active '
                        'FROM member_referral_codes c JOIN members m ON m.id=c.owner_id '
                        'WHERE c.code=? AND c.active=1', (referral,)).fetchone()
    if not invite or not invite['owner_active'] or int(invite['slots_used']) >= int(invite['slots_total']):
        db.execute('INSERT INTO member_login_failures_ip(at,ip) VALUES(?,?)', (now, client_ip))
        return 403, {'message': 'Código de referência inválido, desativado ou sem vagas.'}
    savepoint = 'jojo_referral_register'
    db.execute('SAVEPOINT ' + savepoint)
    try:
        name = name_value(body.get('name'))
        login_code = body.get('code')
        if not custom_valid(login_code):
            raise ValueError('Crie um código de acesso com 12 a 128 caracteres, sem espaços.')
        member_id, unused_code = create_member(db, name, 'member', login_code)
        changed = db.execute('UPDATE member_referral_codes SET slots_used=slots_used+1 '
                             'WHERE owner_id=? AND active=1 AND slots_used<slots_total', (invite['owner_id'],))
        if changed.rowcount != 1:
            raise ValueError('As vagas deste convite acabaram. Peça outro código.')
        db.execute('INSERT INTO member_referral_uses(owner_id,member_id,created_at) VALUES(?,?,?)',
                   (invite['owner_id'], member_id, now))
        token = fresh('jm1_')
        db.execute('DELETE FROM member_sessions WHERE member_id=?', (member_id,))
        db.execute('INSERT INTO member_sessions(hash,member_id,expires) VALUES(?,?,?)',
                   (digest(token), member_id, now+TTL))
        db.execute('UPDATE members SET seen=? WHERE id=?', (now, member_id))
        db.execute('DELETE FROM member_login_failures_ip WHERE ip=?', (client_ip,))
        member = db.execute('SELECT * FROM members WHERE id=?', (member_id,)).fetchone()
        db.execute('RELEASE SAVEPOINT ' + savepoint)
        return 201, {'token': token, 'expiresAt': (now+TTL)*1000,
                     'member': public(member, now), 'hideRatings': rating_preference(db, member_id),
                     'message': 'Conta criada pelo convite. Guarde seu código de acesso.'}
    except ValueError as exc:
        db.execute('ROLLBACK TO SAVEPOINT ' + savepoint)
        db.execute('RELEASE SAVEPOINT ' + savepoint)
        return 400, {'message': str(exc)[:160]}


def member_request_action(db, body, admin, now, member_id, member_name):
    action = body.get('action')
    if action == 'community_request_create':
        kind = body.get('requestType')
        if kind not in ('show', 'ppv', 'match'):
            return 400, {'message': 'Escolha show, PPV ou luta individual.'}
        title = body.get('title')
        if not isinstance(title, str) or not 3 <= len(title.strip()) <= 180 or any(ord(c) < 32 for c in title):
            return 400, {'message': 'Informe o nome do show ou da luta (3 a 180 caracteres).'}
        company = body.get('company', '')
        if not isinstance(company, str) or len(company) > 60 or any(ord(c) < 32 for c in company):
            return 400, {'message': 'Companhia inválida.'}
        event_date = body.get('eventDate', '')
        if not isinstance(event_date, str) or (event_date and not re.fullmatch(r'\d{4}-\d{2}-\d{2}', event_date)):
            return 400, {'message': 'Data inválida.'}
        if event_date:
            try:
                if dt.datetime.strptime(event_date, '%Y-%m-%d').date().isoformat() != event_date:
                    raise ValueError()
            except ValueError:
                return 400, {'message': 'Data inválida.'}
        details = body.get('details', '')
        if not isinstance(details, str) or len(details) > 800 or any(ord(c) < 9 for c in details):
            return 400, {'message': 'Detalhes acima do limite de 800 caracteres.'}
        pending = db.execute("SELECT COUNT(*) FROM member_requests WHERE member_id=? AND status IN ('pending','processing')", (member_id,)).fetchone()[0]
        if pending >= 20:
            return 429, {'message': 'Você já possui 20 pedidos aguardando análise.'}
        ident = secrets.token_hex(12)
        db.execute('INSERT INTO member_requests(id,member_id,member_name,request_type,company,title,event_date,details,status,created_at,updated_at) '
                   'VALUES(?,?,?,?,?,?,?,? ,\'pending\',?,?)',
                   (ident, member_id, member_name, kind, company.strip(), title.strip(), event_date, details.strip(), now, now))
        return 201, {'message': 'Pedido enviado para a Administração.', 'id': ident}
    if action == 'community_request_mine':
        rows = db.execute('SELECT id,request_type,company,title,event_date,details,status,admin_note,created_at,updated_at '
                          'FROM member_requests WHERE member_id=? ORDER BY created_at DESC LIMIT 50', (member_id,)).fetchall()
        return 200, {'requests': [dict(r) for r in rows]}
    if action == 'community_request_list':
        if not admin:
            return 403, {'message': 'Apenas administradores.'}
        rows = db.execute('SELECT id,member_id,member_name,request_type,company,title,event_date,details,status,admin_note,created_at,updated_at '
                          'FROM member_requests ORDER BY CASE status WHEN \'pending\' THEN 0 WHEN \'processing\' THEN 1 ELSE 2 END, created_at DESC LIMIT 300').fetchall()
        return 200, {'requests': [dict(r) for r in rows]}
    if action == 'community_request_update':
        if not admin:
            return 403, {'message': 'Apenas administradores.'}
        ident = body.get('id')
        status = body.get('status')
        note = body.get('adminNote', '')
        if not isinstance(ident, str) or not re.fullmatch(r'[a-f0-9]{24}', ident):
            return 400, {'message': 'Pedido inválido.'}
        if status not in ('pending', 'processing', 'completed', 'declined'):
            return 400, {'message': 'Status inválido.'}
        if not isinstance(note, str) or len(note) > 500 or any(ord(c) < 9 for c in note):
            return 400, {'message': 'Observação acima de 500 caracteres.'}
        changed = db.execute('UPDATE member_requests SET status=?,admin_note=?,updated_at=? WHERE id=?',
                             (status, note.strip(), now, ident))
        if changed.rowcount != 1:
            return 404, {'message': 'Pedido não encontrado.'}
        return 200, {'message': 'Pedido atualizado.'}
    if action == 'community_bug_report_create':
        title = body.get('title')
        if not isinstance(title, str) or not 3 <= len(title.strip()) <= 120 or any(ord(c) < 32 for c in title):
            return 400, {'message': 'Informe um resumo do problema (3 a 120 caracteres).'}
        area = body.get('area')
        allowed_areas = ('Biblioteca', 'Pedidos', 'Minha lista', 'Perfil/conta', 'Ao Vivo/player', 'Comunidade', 'Outro')
        if area not in allowed_areas:
            return 400, {'message': 'Selecione onde o problema aconteceu.'}
        details = body.get('details')
        if not isinstance(details, str) or not 15 <= len(details.strip()) <= 2000 or any(ord(c) < 9 for c in details):
            return 400, {'message': 'Descreva o problema (15 a 2.000 caracteres).'}
        screenshot_url = body.get('screenshotUrl', '')
        if not isinstance(screenshot_url, str) or len(screenshot_url) > 1800:
            return 400, {'message': 'Link da captura inválido.'}
        screenshot_url = screenshot_url.strip()
        if screenshot_url:
            try:
                screenshot = urlsplit(screenshot_url)
                if screenshot.scheme != 'https' or not screenshot.hostname or screenshot.username or screenshot.password:
                    raise ValueError()
            except (TypeError, ValueError):
                return 400, {'message': 'A captura deve usar um link HTTPS público válido.'}
        pending = db.execute("SELECT COUNT(*) FROM member_bug_reports WHERE member_id=? AND status IN ('open','reviewing')", (member_id,)).fetchone()[0]
        if pending >= 10:
            return 429, {'message': 'Você já possui 10 relatos aguardando análise.'}
        ident = secrets.token_hex(12)
        db.execute('INSERT INTO member_bug_reports(id,member_id,member_name,title,area,details,screenshot_url,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,\'open\',?,?)',
                   (ident, member_id, member_name, title.strip(), area, details.strip(), screenshot_url, now, now))
        return 201, {'message': 'Relato enviado para a Administração. Obrigado por ajudar a melhorar a JOJO Library.', 'id': ident}
    if action == 'community_bug_report_mine':
        rows = db.execute('SELECT id,title,area,details,screenshot_url,status,admin_note,created_at,updated_at FROM member_bug_reports WHERE member_id=? ORDER BY created_at DESC LIMIT 50', (member_id,)).fetchall()
        return 200, {'reports': [dict(r) for r in rows]}
    if action == 'community_bug_report_list':
        if not admin:
            return 403, {'message': 'Apenas administradores.'}
        rows = db.execute("SELECT id,member_id,member_name,title,area,details,screenshot_url,status,admin_note,created_at,updated_at FROM member_bug_reports ORDER BY CASE status WHEN 'open' THEN 0 WHEN 'reviewing' THEN 1 ELSE 2 END, created_at DESC LIMIT 300").fetchall()
        return 200, {'reports': [dict(r) for r in rows]}
    if action == 'community_bug_report_update':
        if not admin:
            return 403, {'message': 'Apenas administradores.'}
        ident = body.get('id')
        status = body.get('status')
        note = body.get('adminNote', '')
        if not isinstance(ident, str) or not re.fullmatch(r'[a-f0-9]{24}', ident):
            return 400, {'message': 'Relato de bug inválido.'}
        if status not in ('open', 'reviewing', 'resolved', 'wont_fix'):
            return 400, {'message': 'Status do relato inválido.'}
        if not isinstance(note, str) or len(note) > 500 or any(ord(c) < 9 for c in note):
            return 400, {'message': 'Observação acima de 500 caracteres.'}
        changed = db.execute('UPDATE member_bug_reports SET status=?,admin_note=?,updated_at=? WHERE id=?',
                             (status, note.strip(), now, ident))
        if changed.rowcount != 1:
            return 404, {'message': 'Relato de bug não encontrado.'}
        return 200, {'message': 'Relato atualizado.'}
    return 400, {'message': 'Ação de pedidos inválida.'}




def historical_submitted_candidate_validate(item):
    if not isinstance(item, dict):
        raise ValueError('Candidato inválido.')
    platform = item.get('platform')
    video_id = str(item.get('videoId') or '').strip()
    url = item.get('url')
    title = item.get('title')
    allowed = ('okru', 'archive', 'bilibili', 'dailymotion', 'youku')
    if platform not in allowed:
        raise ValueError('Plataforma não suportada.')
    if not isinstance(video_id, str) or not re.fullmatch(r'[A-Za-z0-9_-]{3,80}', video_id):
        raise ValueError('ID do vídeo inválido.')
    if not isinstance(url, str) or len(url) > 1800 or any(ord(c) <= 32 for c in url):
        raise ValueError('URL inválida.')
    parsed = urlsplit(url)
    if parsed.scheme != 'https' or not parsed.hostname or parsed.username is not None or parsed.password is not None or parsed.port not in (None, 443) or parsed.fragment:
        raise ValueError('Use uma URL HTTPS pública.')
    host = parsed.hostname.lower().rstrip('.')
    path = parsed.path or '/'
    valid_url = False
    if platform == 'okru':
        valid_url = host in ('ok.ru', 'www.ok.ru') and path == '/video/' + video_id
        if not re.fullmatch(r'\d{8,20}', video_id):
            valid_url = False
    elif platform == 'archive':
        valid_url = host in ('archive.org', 'www.archive.org') and path.startswith('/download/') and len(path.split('/')) >= 4
        if not re.fullmatch(r'[a-z0-9]{20,40}', video_id):
            valid_url = False
    elif platform == 'bilibili':
        valid_url = host in ('bilibili.com', 'www.bilibili.com', 'bilibili.tv', 'www.bilibili.tv') and ('/video/' in path or '/en/video/' in path)
    elif platform == 'dailymotion':
        valid_url = host in ('dailymotion.com', 'www.dailymotion.com') and path.startswith('/video/')
    elif platform == 'youku':
        valid_url = host in ('youku.com', 'www.youku.com', 'v.youku.com') and ('/v_show/' in path or '/video/' in path)
    if not valid_url:
        raise ValueError('A URL não corresponde à plataforma e ao ID informados.')
    title = ' '.join(title.split()) if isinstance(title, str) else ''
    if not 3 <= len(title) <= 240 or any(ord(c) < 32 for c in title):
        raise ValueError('Título deve ter de 3 a 240 caracteres.')
    duration = item.get('duration', '')
    if not isinstance(duration, str) or len(duration) > 32 or any(ord(c) < 32 for c in duration):
        raise ValueError('Duração inválida.')
    thumbnail = item.get('thumbnailUrl', '')
    if not isinstance(thumbnail, str) or len(thumbnail) > 1200:
        raise ValueError('Miniatura inválida.')
    if thumbnail:
        thumb = urlsplit(thumbnail)
        if thumb.scheme != 'https' or not thumb.hostname or thumb.username is not None or thumb.password is not None or thumb.port not in (None,443):
            raise ValueError('Miniatura precisa usar HTTPS.')
    profiles = item.get('sourceProfiles', [])
    event_ids = item.get('possibleEventIds', [])
    if not isinstance(profiles, list) or len(profiles) > 20 or any(not isinstance(x,str) or len(x)>160 for x in profiles):
        raise ValueError('Lista de fontes inválida.')
    if not isinstance(event_ids, list) or len(event_ids) > 20 or any(not isinstance(x,str) or len(x)>220 for x in event_ids):
        raise ValueError('Lista de eventos sugeridos inválida.')
    kind = item.get('videoKind', 'unknown')
    if kind not in ('unknown', 'match_candidate', 'full_show_candidate', 'clip', 'trailer'):
        kind = 'unknown'
    note = item.get('note', '')
    if not isinstance(note, str) or len(note) > 800 or any(ord(c) < 9 for c in note):
        raise ValueError('Observação inválida.')
    candidate_key = platform + ':' + video_id
    return {
        'candidate_key': candidate_key,
        'platform': platform,
        'video_id': video_id,
        'url': url,
        'title': title,
        'duration': duration,
        'thumbnail_url': thumbnail,
        'source_profiles': json.dumps(list(dict.fromkeys(profiles)), ensure_ascii=False),
        'possible_event_ids': json.dumps(list(dict.fromkeys(event_ids)), ensure_ascii=False),
        'video_kind': kind,
        'review': 'pendente',
        'note': note
    }


def historical_submitted_candidate_public(row):
    return {
        'candidateKey': row['candidate_key'],
        'platform': row['platform'],
        'videoId': row['video_id'],
        'url': row['url'],
        'title': row['title'],
        'duration': row['duration'],
        'thumbnailUrl': row['thumbnail_url'],
        'sourceProfiles': json.loads(row['source_profiles'] or '[]'),
        'possibleEventIds': json.loads(row['possible_event_ids'] or '[]'),
        'videoKind': row['video_kind'],
        'review': row['review'],
        'note': row['note'],
        'submittedForReview': True,
        'submittedAt': int(row['created_at'])
    }


def historical_submitted_candidate_action(db, body, admin, now, member_id):
    action = body.get('action')
    if not admin:
        return 403, {'message': 'Apenas administradores.'}
    if action == 'historical_submitted_candidate_list':
        rows = db.execute('SELECT * FROM historical_submitted_candidates ORDER BY updated_at DESC, created_at DESC LIMIT 500').fetchall()
        seeded = db.execute('SELECT 1 FROM historical_submitted_seed WHERE id=1').fetchone() is not None
        return 200, {'candidates': [historical_submitted_candidate_public(r) for r in rows], 'seeded': seeded}
    if action == 'historical_submitted_candidate_seed':
        seeded = db.execute('SELECT 1 FROM historical_submitted_seed WHERE id=1').fetchone()
        if seeded:
            return 200, {'seeded': True, 'inserted': 0, 'message': 'Carga inicial já realizada.'}
        rows = body.get('candidates', [])
        if not isinstance(rows, list) or len(rows) > 200:
            return 400, {'message': 'Carga inicial inválida.'}
        inserted = 0
        for item in rows:
            normalized = historical_submitted_candidate_validate(item)
            changed = db.execute(
                'INSERT OR IGNORE INTO historical_submitted_candidates(candidate_key,platform,video_id,url,title,duration,thumbnail_url,source_profiles,possible_event_ids,video_kind,review,note,submitted_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                (normalized['candidate_key'], normalized['platform'], normalized['video_id'], normalized['url'], normalized['title'], normalized['duration'], normalized['thumbnail_url'], normalized['source_profiles'], normalized['possible_event_ids'], normalized['video_kind'], 'pendente', normalized['note'], member_id, now, now))
            inserted += changed.rowcount
        db.execute('INSERT INTO historical_submitted_seed(id,seeded_at) VALUES(1,?)', (now,))
        return 200, {'seeded': True, 'inserted': inserted, 'message': 'Candidatos antigos migrados para o banco persistente.'}
    if action == 'historical_submitted_candidate_add':
        try:
            normalized = historical_submitted_candidate_validate(body)
        except ValueError as exc:
            return 400, {'message': str(exc)}
        changed = db.execute(
            'INSERT OR IGNORE INTO historical_submitted_candidates(candidate_key,platform,video_id,url,title,duration,thumbnail_url,source_profiles,possible_event_ids,video_kind,review,note,submitted_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
            (normalized['candidate_key'], normalized['platform'], normalized['video_id'], normalized['url'], normalized['title'], normalized['duration'], normalized['thumbnail_url'], normalized['source_profiles'], normalized['possible_event_ids'], normalized['video_kind'], 'pendente', normalized['note'], member_id, now, now))
        row = db.execute('SELECT * FROM historical_submitted_candidates WHERE candidate_key=?', (normalized['candidate_key'],)).fetchone()
        return (201 if changed.rowcount else 200), {'candidate': historical_submitted_candidate_public(row), 'duplicate': not bool(changed.rowcount), 'message': 'Candidato salvo.' if changed.rowcount else 'Este vídeo já estava cadastrado.'}
    if action == 'historical_submitted_candidate_update':
        key = body.get('candidateKey')
        if not isinstance(key, str) or not re.fullmatch(r'(okru|archive|bilibili|dailymotion|youku):[A-Za-z0-9_-]{3,80}', key):
            return 400, {'message': 'Identificador de candidato inválido.'}
        old = db.execute('SELECT * FROM historical_submitted_candidates WHERE candidate_key=?', (key,)).fetchone()
        if not old:
            return 404, {'message': 'Candidato não encontrado.'}
        payload = {
            'platform': old['platform'], 'videoId': old['video_id'], 'url': old['url'],
            'title': body.get('title', old['title']),
            'duration': body.get('duration', old['duration']),
            'thumbnailUrl': body.get('thumbnailUrl', old['thumbnail_url']),
            'sourceProfiles': json.loads(old['source_profiles'] or '[]'),
            'possibleEventIds': json.loads(old['possible_event_ids'] or '[]'),
            'videoKind': old['video_kind'], 'note': body.get('note', old['note'])
        }
        try:
            normalized = historical_submitted_candidate_validate(payload)
        except ValueError as exc:
            return 400, {'message': str(exc)}
        db.execute('UPDATE historical_submitted_candidates SET title=?,duration=?,thumbnail_url=?,note=?,updated_at=? WHERE candidate_key=?',
                   (normalized['title'], normalized['duration'], normalized['thumbnail_url'], normalized['note'], now, key))
        row = db.execute('SELECT * FROM historical_submitted_candidates WHERE candidate_key=?', (key,)).fetchone()
        return 200, {'candidate': historical_submitted_candidate_public(row), 'message': 'Candidato atualizado.'}
    if action == 'historical_submitted_candidate_delete':
        key = body.get('candidateKey')
        if not isinstance(key, str) or not re.fullmatch(r'(okru|archive|bilibili|dailymotion|youku):[A-Za-z0-9_-]{3,80}', key):
            return 400, {'message': 'Identificador de candidato inválido.'}
        changed = db.execute('DELETE FROM historical_submitted_candidates WHERE candidate_key=?', (key,))
        if not changed.rowcount:
            return 404, {'message': 'Candidato não encontrado.'}
        return 200, {'deleted': True, 'message': 'Candidato excluído.'}
    return 400, {'message': 'Ação de candidatos enviados inválida.'}

def delete_member_data(db, member_id):
    # Remove non-FK chat records first, then every restrictive FK that points to this member.
    db.execute('DELETE FROM messages WHERE member_id=?', (member_id,))
    tables = db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").fetchall()
    for item in tables:
        table = item[0]
        quoted_table = '"' + table.replace('"', '""') + '"'
        for fk in db.execute('PRAGMA foreign_key_list(' + quoted_table + ')').fetchall():
            if fk[2] != 'members':
                continue
            if str(fk[6]).upper() in ('CASCADE', 'SET NULL'):
                continue
            column = '"' + str(fk[3]).replace('"', '""') + '"'
            db.execute('DELETE FROM ' + quoted_table + ' WHERE ' + column + '=?', (member_id,))
    db.execute('DELETE FROM members WHERE id=?', (member_id,))


def request(body,client_ip='local'):
    # JOJO NV AUTO 1.4
    if isinstance(body,dict) and body.get("action")=="nv_recent_review":
        import jojo_nv_review
        return jojo_nv_review.request(body)
    # JOJO STITCH 1.1 COVER SEARCH
    if isinstance(body,dict) and body.get("action")=="cover_search":
        import jojo_cover_search
        return jojo_cover_search.request(body)
    if not isinstance(body,dict): return 400,{'message':'Pedido inválido'}
    action=body.get('action'); now=int(time.time()); db=connect()
    try:
        with db:
            db.execute('BEGIN IMMEDIATE'); db.execute('DELETE FROM member_sessions WHERE expires<=?',(now,))
            if action=='register':
                return register_member(db,body,client_ip,now)
            if action=='login':
                db.execute('DELETE FROM member_login_failures_ip WHERE at<=?',(now-LOGIN_WINDOW,))
                if db.execute('SELECT COUNT(*) FROM member_login_failures_ip WHERE ip=?',(client_ip,)).fetchone()[0]>=LOGIN_FAILURES: return 429,{'message':'Muitas tentativas. Aguarde 5 minutos.'}
                row=find_code(db,body.get('code'))
                if not row or not row['active']:
                    db.execute('INSERT INTO member_login_failures_ip VALUES(?,?)',(now,client_ip))
                    return 403,{'message':'Código inválido ou revogado'}
                # Cada login cria uma sessão independente: PC, TV e outros dispositivos podem
                # permanecer conectados simultaneamente. Logout, troca de código,
                # revogação do membro e expiração continuam invalidando sessões normalmente.
                token=fresh('jm1_'); db.execute('INSERT INTO member_sessions VALUES(?,?,?)',(digest(token),row['id'],now+TTL)); db.execute('UPDATE members SET seen=? WHERE id=?',(now,row['id']))
                return 200,{'token':token,'expiresAt':(now+TTL)*1000,'member':public(dict(row,seen=now),now),'hideRatings':rating_preference(db,row['id'])}
            # JOJO_RATINGS_PREVIEW_TOKEN_SEPARATION_V1
            # Ratings approval carries two credentials: member_token authenticates
            # the JOJO account; token remains the temporary ratings-preview grant.
            session_token = (
                body.get('member_token')
                if action == 'community_mega21_ratings_approve'
                else body.get('token')
            )
            row=session(db,session_token,now)
            if not row: return 403,{'message':'Sessão inválida ou expirada'}
            mid=row['id']; admin=row['role'] in ('owner','admin')
            # JOJO_AUTOMATCH_ALREADY_ADDED_V1 — somente administradores podem listar/marcar.
            if action in ('historical_candidate_list','historical_candidate_mark'):
                if not admin: return 403,{'message':'Apenas administradores.'}
                if action=='historical_candidate_list':
                    keys=[r['candidate_key'] for r in db.execute('SELECT candidate_key FROM historical_candidate_done ORDER BY created_at DESC').fetchall()]
                    return 200,{'keys':keys}
                key=body.get('candidateKey')
                if not isinstance(key,str) or not re.fullmatch(r'[a-f0-9]{64}',key):
                    return 400,{'message':'Identificador de candidato inválido.'}
                db.execute('INSERT OR IGNORE INTO historical_candidate_done(candidate_key,member_id,created_at) VALUES(?,?,?)',(key,mid,now))
                return 200,{'marked':True}

            db.execute('UPDATE members SET seen=? WHERE id=?',(now,mid))
            if isinstance(action,str) and action.startswith('live_'): return jl177_member_live(db,body,admin,now,mid)
            if isinstance(action, str) and action.startswith('historical_submitted_candidate_'):
                return historical_submitted_candidate_action(db, body, admin, now, mid)
            # JOJO WATCH PARTY ROOM-HOST EXTERNAL LINKS 2026-12-06
            # External-link permission is enforced against room.host_id in jojo_watchparty.queue_add.
            # JOJO COMMUNITY 1.8
            if action in ('community_request_create','community_request_mine','community_request_list','community_request_update','community_bug_report_create','community_bug_report_mine','community_bug_report_list','community_bug_report_update'):
                return member_request_action(db,body,admin,now,mid,row['name'])
            if isinstance(action,str) and action.startswith('community_'):
                import jojo_community
                if action == 'community_profile' and not community_profile_is_visible(
                    db, body.get('member'), mid, admin, now
                ):
                    return 403, {'message': 'Membros podem visualizar somente perfis online.'}
                code, result = jojo_community.request(db,body,admin,now,mid)
                if action == 'community_members' and code == 200:
                    result = community_member_list_visibility(result, admin)
                return code, result
            if action=='logout': db.execute('DELETE FROM member_sessions WHERE hash=?',(digest(body['token']),)); return 200,{}
            if action=='me': return 200,{'member':public(dict(row,seen=now),now),'hideRatings':rating_preference(db,row['id']),'expiresAt':row['expires']*1000}
            if action=='referral_info': return 200,{'referral':referral_info(db,mid)}
            if action == 'member_preferences_save':
                companies = inbox_code_list(body.get('companies', []))
                shows = inbox_code_list(body.get('shows', []))
                db.execute('DELETE FROM member_favorite_companies WHERE member_id=?', (mid,))
                db.execute('DELETE FROM member_favorite_shows WHERE member_id=?', (mid,))
                db.executemany('INSERT INTO member_favorite_companies(member_id,company_code) VALUES(?,?)',
                    [(mid, code) for code in companies])
                db.executemany('INSERT INTO member_favorite_shows(member_id,show_code) VALUES(?,?)',
                    [(mid, code) for code in shows])
                db.execute('INSERT OR REPLACE INTO member_preferences_state(member_id,updated_at) VALUES(?,?)', (mid, now))
                return 200, {'success': True, 'companies': companies, 'shows': shows}
            if action == 'member_preferences_get':
                saved = db.execute('SELECT 1 FROM member_preferences_state WHERE member_id=?', (mid,)).fetchone() is not None
                companies = [r['company_code'] for r in db.execute(
                    'SELECT company_code FROM member_favorite_companies WHERE member_id=? ORDER BY company_code', (mid,))]
                shows = [r['show_code'] for r in db.execute(
                    'SELECT show_code FROM member_favorite_shows WHERE member_id=? ORDER BY show_code', (mid,))]
                return 200, {'success': True, 'saved': saved, 'companies': companies, 'shows': shows}
            if action == 'inbox_list':
                limit = body.get('limit', 60)
                if type(limit) is not int or limit < 1 or limit > 100:
                    limit = 60
                rows = db.execute("""SELECT x.id,x.title,x.body,x.kind,x.created_at,r.read_at,x.action_url,x.action_label
                    FROM member_inbox_recipients r
                    JOIN member_inbox_messages x ON x.id=r.message_id
                    WHERE r.member_id=? AND r.deleted_at IS NULL AND x.withdrawn_at IS NULL
                    ORDER BY x.created_at DESC,x.id DESC LIMIT ?""", (mid, limit)).fetchall()
                unread = db.execute('SELECT COUNT(*) FROM member_inbox_recipients r JOIN member_inbox_messages x ON x.id=r.message_id WHERE r.member_id=? AND r.read_at IS NULL AND r.deleted_at IS NULL AND x.withdrawn_at IS NULL', (mid,)).fetchone()[0]
                return 200, {'success': True, 'messages': [dict(item) for item in rows], 'unread_count': int(unread)}
            if action == 'inbox_sent':
                if not admin:
                    return 403, {'message': 'Apenas administradores podem consultar mensagens enviadas'}
                rows = db.execute("""SELECT x.id,x.title,x.body,x.kind,x.created_at,x.withdrawn_at,x.action_url,x.action_label,
                    COUNT(r.member_id) AS recipients,
                    SUM(CASE WHEN r.read_at IS NOT NULL THEN 1 ELSE 0 END) AS read_count
                    FROM member_inbox_messages x LEFT JOIN member_inbox_recipients r ON r.message_id=x.id
                    WHERE x.sender_id=? OR x.sender_id IS NULL GROUP BY x.id ORDER BY x.created_at DESC,x.id DESC LIMIT 100""", (mid,)).fetchall()
                return 200, {'success': True, 'messages': [dict(item) for item in rows]}
            if action == 'inbox_delete':
                ids = body.get('ids', [])
                if not isinstance(ids, list) or not ids or len(ids) > 100 or any(not isinstance(x, str) or not re.fullmatch(r'[a-f0-9]{32}', x) for x in ids):
                    raise ValueError('Selecione mensagens válidas')
                changed = 0
                for ident in set(ids):
                    changed += db.execute('DELETE FROM member_inbox_recipients WHERE member_id=? AND message_id=?', (mid, ident)).rowcount
                unread = db.execute('SELECT COUNT(*) FROM member_inbox_recipients r JOIN member_inbox_messages x ON x.id=r.message_id WHERE r.member_id=? AND r.read_at IS NULL AND r.deleted_at IS NULL AND x.withdrawn_at IS NULL', (mid,)).fetchone()[0]
                return 200, {'success': True, 'deleted': int(changed), 'unread_count': int(unread)}
            if action == 'inbox_withdraw':
                if not admin:
                    return 403, {'message': 'Apenas administradores podem cancelar mensagens'}
                ident = body.get('id')
                if not isinstance(ident, str) or not re.fullmatch(r'[a-f0-9]{32}', ident):
                    raise ValueError('Mensagem inválida')
                changed = db.execute('UPDATE member_inbox_messages SET withdrawn_at=? WHERE id=? AND (sender_id=? OR sender_id IS NULL) AND withdrawn_at IS NULL', (now, ident, mid)).rowcount
                if not changed:
                    raise ValueError('Mensagem não encontrada ou já cancelada')
                return 200, {'success': True, 'withdrawn': True}
            if action == 'inbox_mark_read':
                ids = body.get('ids', [])
                if body.get('mark_all') is True:
                    changed = db.execute('UPDATE member_inbox_recipients SET read_at=? WHERE member_id=? AND read_at IS NULL', (now, mid)).rowcount
                else:
                    if not isinstance(ids, list) or len(ids) > 100 or any(not isinstance(x, str) or not re.fullmatch(r'[a-f0-9]{32}', x) for x in ids):
                        raise ValueError('Lista de mensagens inválida')
                    changed = 0
                    for ident in set(ids):
                        changed += db.execute('UPDATE member_inbox_recipients SET read_at=? WHERE member_id=? AND message_id=? AND read_at IS NULL', (now, mid, ident)).rowcount
                unread = db.execute('SELECT COUNT(*) FROM member_inbox_recipients WHERE member_id=? AND read_at IS NULL', (mid,)).fetchone()[0]
                return 200, {'success': True, 'marked': int(changed), 'unread_count': int(unread)}
            if action == 'inbox_send':
                if not admin:
                    return 403, {'message': 'Apenas administradores podem enviar mensagens'}
                title = inbox_clean_text(body.get('title'), 100, 'Título')
                text = inbox_clean_text(body.get('body'), 1200, 'Mensagem')
                target_type = body.get('target_type', 'all')
                target_value = body.get('target_value', '')
                target_ids = None
                if target_type == 'member':
                    if not isinstance(target_value, str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,80}', target_value):
                        raise ValueError('Selecione um membro válido')
                elif target_type == 'members':
                    supplied_ids = body.get('target_ids')
                    if not isinstance(supplied_ids, list) or not 1 <= len(supplied_ids) <= 300:
                        raise ValueError('Escolha de 1 a 300 membros para a mensagem.')
                    target_ids = []
                    for member_id in supplied_ids:
                        if not isinstance(member_id, str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,80}', member_id):
                            raise ValueError('A seleção contém um ID de membro inválido.')
                        if member_id not in target_ids:
                            target_ids.append(member_id)
                elif target_type == 'favorite_company':
                    if not isinstance(target_value, str) or not re.fullmatch(r'[a-z0-9_-]{1,40}', target_value.lower()):
                        raise ValueError('Selecione uma empresa favorita válida')
                    target_value = target_value.lower()
                elif target_type == 'subscription_plan':
                    raise ValueError('O filtro de assinaturas ficará disponível quando os vínculos de assinatura estiverem ativos.')
                elif target_type == 'all':
                    target_value = ''
                else:
                    raise ValueError('Filtro de destinatários inválido')
                kind = body.get('kind', 'general')
                if kind not in ('general', 'access', 'offer', 'event', 'grant', 'sale'):
                    raise ValueError('Tipo de mensagem inválido')
                action_url = body.get('action_url', '')
                action_label = body.get('action_label', '')
                if action_url:
                    parsed = urlsplit(action_url) if isinstance(action_url, str) and len(action_url) <= 1000 else None
                    if not parsed or parsed.scheme != 'https' or not parsed.hostname or parsed.username or parsed.password:
                        raise ValueError('Link do botão inválido; use um endereço HTTPS.')
                    action_label = inbox_clean_text(action_label or 'Abrir', 40, 'Texto do botão')
                else:
                    action_url = ''
                    action_label = ''
                result = inbox_create_message(db, title, text, kind, target_type, target_value, mid, now, None, action_url, action_label, target_ids=target_ids)
                return 200, {'success': True, **result}

            if action=='change_code':
                old=find_code(db,body.get('currentCode'))
                if not old or old['id']!=mid: return 403,{'message':'Código atual incorreto'}
                requested=body.get('code')
                if not custom_valid(requested): raise ValueError('Código: 12 a 128 caracteres ASCII, sem espaços')
                _,code_hash=choose_code(db,requested)
                db.execute('UPDATE members SET code_hash=? WHERE id=?',(code_hash,mid))
                db.execute('DELETE FROM member_sessions WHERE member_id=?',(mid,))
                token=fresh('jm1_'); db.execute('INSERT INTO member_sessions VALUES(?,?,?)',(digest(token),mid,now+TTL))
                return 200,{'token':token,'expiresAt':(now+TTL)*1000,'member':public(dict(row,seen=now),now),'hideRatings':rating_preference(db,row['id'])}
            if action=='profile':
                db.execute('UPDATE members SET name=?,avatar=? WHERE id=?',(unique_name(db,name_value(body.get('name')),mid),avatar_value(body.get('avatar','')),mid))
                return 200,{'member':public(db.execute('SELECT * FROM members WHERE id=?',(mid,)).fetchone(),now),'referral':referral_info(db,mid)}
            if action in ('list','create','edit','revoke','rotate','grant_referrals','imgbb_status','imgbb_set','delete'):
                if not admin: return 403,{'message':'Apenas administradores'}
                if action=='list': return 200,{'members':[admin_public(r,now,db) for r in db.execute('SELECT * FROM members ORDER BY role DESC,name COLLATE NOCASE')]}
                if action.startswith('imgbb_'):
                    path=DIR/'imgbb_api_key'
                    if action=='imgbb_set':
                        key=body.get('key','')
                        if not isinstance(key,str) or not re.fullmatch(r'[A-Za-z0-9_-]{20,128}',key): raise ValueError('Chave ImgBB inválida')
                        temp=DIR/('imgbb-'+secrets.token_hex(8)+'.tmp'); fd=os.open(str(temp),os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600)
                        try:
                            with os.fdopen(fd,'w') as f: f.write(key+'\n')
                            os.replace(str(temp),str(path))
                        finally:
                            if temp.exists(): temp.unlink()
                    return 200,{'configured':bool(os.environ.get('IMGBB_API_KEY') or path.is_file()),'environmentOverride':bool(os.environ.get('IMGBB_API_KEY'))}
                if action=='create':
                    role=body.get('role','member')
                    if role not in ('member','admin') or (role=='admin' and row['role']!='owner'): return 403,{'message':'Permissão insuficiente'}
                    elite=body.get('elite',False); slots=body.get('referralSlots',0)
                    if type(elite) is not bool or (elite and role!='member'): return 400,{'message':'MEMBRO ELITE só pode ser uma categoria de membro normal.'}
                    if type(slots) is not int or not 0<=slots<=100: return 400,{'message':'Defina de 0 a 100 vagas de referência.'}
                    if slots and role!='member': return 400,{'message':'Códigos de referência são atribuídos apenas a membros normais.'}
                    ident,code=create_member(db,name_value(body.get('name')),role,body.get('code'))
                    db.execute('UPDATE members SET member_elite=? WHERE id=?',(1 if elite else 0,ident))
                    referral_code=create_referral_code(db,ident,slots,now) if slots else ''
                    return 200,{'id':ident,'code':code,'referralCode':referral_code}
                target=db.execute('SELECT * FROM members WHERE id=?',(body.get('id'),)).fetchone()
                if not target: return 404,{'message':'Membro não encontrado'}
                if target['role']=='owner' or target['id']==mid or (target['role']=='admin' and row['role']!='owner'): return 403,{'message':'Conta protegida'}
                if action=='delete':
                    delete_member_data(db,target['id'])
                    return 200,{'message':'Membro excluído. As contas criadas por ele permanecem ativas.'}
                if action=='grant_referrals':
                    referral=grant_referral_slots(db,target['id'],body.get('slots'),now)
                    referral.pop('code',None)
                    return 200,{'message':'Convites adicionados. As vagas utilizadas e as contas criadas foram preservadas.','referral':referral}
                if action=='edit':
                    role=body.get('role',target['role'])
                    if role not in ('member','admin') or (role=='admin' and row['role']!='owner'): return 403,{'message':'Permissão insuficiente'}
                    elite=body.get('elite',bool(target['member_elite']))
                    if type(elite) is not bool or (elite and role!='member'): return 400,{'message':'MEMBRO ELITE só pode ser uma categoria de membro normal.'}
                    db.execute('UPDATE members SET name=?,role=?,member_elite=? WHERE id=?',(unique_name(db,name_value(body.get('name')),target['id']),role,1 if elite else 0,target['id'])); return 200,{}
                if action=='revoke': db.execute('UPDATE members SET active=0 WHERE id=?',(target['id'],))
                else:
                    unique_name(db,target['name'],target['id']); code,code_hash=choose_code(db,body.get('code')); db.execute('UPDATE members SET code_hash=?,active=1 WHERE id=?',(code_hash,target['id']))
                db.execute('DELETE FROM member_sessions WHERE member_id=?',(target['id'],))
                return 200,{'code':code} if action=='rotate' else {}
            if action not in ('read','send','delete','send_gif'): return 400,{'message':'Ação inválida'}
            db.execute('DELETE FROM messages WHERE at<=?',(now-CHAT_TTL,))
            if action=='send_gif':
                import jojo_community
                code,data=jojo_community.send_gif(db,body,mid,now,row['name'],LIMIT)
                if code!=200:return code,data
            if action=='send':
                text=body.get('text');
                if not isinstance(text,str) or not 1<=len(text.strip())<=500: raise ValueError('Digite de 1 a 500 caracteres')
                last=db.execute('SELECT MAX(at) FROM messages WHERE member_id=?',(mid,)).fetchone()[0]
                if last is not None and now-last<2: return 429,{'message':'Aguarde dois segundos entre mensagens'}
                db.execute('INSERT INTO messages(name,text,at,member_id) VALUES(?,?,?,?)',(row['name'],text.strip(),now,mid))
                db.execute('DELETE FROM messages WHERE id NOT IN (SELECT id FROM messages ORDER BY id DESC LIMIT ?)',(LIMIT,))
            if action=='delete':
                if not admin: return 403,{'message':'Apenas administradores'}
                db.execute('DELETE FROM messages WHERE id=?',(body.get('id'),))
            rows=db.execute('SELECT messages.id,COALESCE(members.name,messages.name) AS name,text,at,COALESCE(members.avatar,\'\') AS avatar FROM messages LEFT JOIN members ON members.id=messages.member_id ORDER BY messages.id DESC LIMIT ?',(LIMIT,)).fetchall()
            online=[public(r,now) for r in db.execute('SELECT * FROM members WHERE active=1 AND seen>=? ORDER BY name',(now-90,))]
            messages=[dict(r) for r in reversed(rows)]
            try:
                import jojo_community
                jojo_community.enrich(db,messages)
            except Exception as exc:
                # Optional message enrichment must never take down the public chat.
                print('[JOJO CHAT] enrichment skipped: '+type(exc).__name__, file=sys.stderr)
            result={'name':row['name'],'messages':messages,'online':online}
            if body.get('compactAvatars') is True:
                avatars={}
                for message in messages:
                    avatar=message.pop('avatar','')
                    if avatar:
                        key=hashlib.sha256(avatar.encode('utf-8')).hexdigest()[:32]; avatars[key]=avatar; message['avatarKey']=key
                for member in online: member.pop('avatar',None)
                result['avatars']=avatars
            return 200,result
    except (ValueError,TypeError,UnicodeError) as e: return 400,{'message':str(e)[:120]}
    finally: db.close()

def ppv_service_authorized(handler):
    try:
        secret = Path('/etc/jojo-ppv-service.key').read_text().strip()
    except (OSError, UnicodeError):
        return False

    if not re.fullmatch(r'[0-9a-f]{64}', secret):
        return False

    supplied = handler.headers.get('Authorization', '')
    return hmac.compare_digest(supplied, 'Bearer ' + secret)


def handle(handler):
    service = ppv_service_authorized(handler)

    if not service and not handler.origin_ok():
        return handler.respond(403, {'message': 'Origem não autorizada'})

    try:
        size = int(handler.headers.get('Content-Length', '-1'))
        content_type = handler.headers.get('Content-Type', '').split(';')[0].strip().lower()
        # Read up to 512 KiB so the 100-row CAGEMATCH JSON export can be analysed.
        # All other member actions retain their original 16 KiB request ceiling.
        if not 1 <= size <= 524288 or content_type != 'application/json':
            raise ValueError()
        raw_body = handler.rfile.read(size)
        if len(raw_body) != size:
            raise ValueError()
        body = json.loads(raw_body.decode('utf-8'))
        action = body.get('action') if isinstance(body, dict) else ''
        max_size = 524288 if isinstance(action, str) and action.endswith('ratings_cagematch_stats_scan') else 16384
        if size > max_size:
            raise ValueError()
    except (ValueError, TypeError, UnicodeError, OSError):
        return handler.respond(400, {'message': 'Pedido inválido'})

    if service and isinstance(body, dict) and body.get('action') == 'inbox_system_send':
        code, data = inbox_service_send(body)
        return handler.respond(code, data)

    if service and (not isinstance(body, dict) or body.get('action') not in ('me', 'list', 'inbox_list', 'inbox_mark_read', 'member_preferences_get', 'member_preferences_save')):
        return handler.respond(403, {'message': 'Ação não permitida para o serviço PPV'})

    try:
        code, data = request(body, handler.client_ip() if hasattr(handler, 'client_ip') else handler.client_address[0])
    except (OSError, sqlite3.Error):
        return handler.respond(503, {'message': 'Serviço temporariamente indisponível'})
    except Exception as exc:
        # Return JSON/CORS instead of abruptly closing the socket and producing
        # a browser-level "Failed to fetch" for an application exception.
        print('[JOJO CHAT] request failed: '+type(exc).__name__, file=sys.stderr)
        return handler.respond(500, {'message': 'Falha interna ao processar o chat. Tente novamente.'})

    return handler.respond(code, data)

if __name__=='__main__':
    if sys.argv[1:] not in (['bootstrap'],['rotate-owner']): raise SystemExit('Uso: jojo_chat.py bootstrap | rotate-owner')
    bootstrap(sys.argv[1]=='rotate-owner')
