#!/usr/bin/env python3
"""Build a bounded, derived home-page preview. Full catalogues remain authoritative."""
import argparse
import json
from pathlib import Path
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
CODES = ('wwe','wcw','ecw','tna','roh','njpw','nxt','aew','lucha','stardom')
PPV = {'ppv','ple','weekly ppv','premium live event'}


def build(root=ROOT, today=None):
    today = today or datetime.now(ZoneInfo("America/Sao_Paulo")).date()
    recent = (today - timedelta(days=35)).isoformat()
    old = '2015-01-01'
    companies = {}
    updates_path = root / "updates.json"
    updates = json.loads(updates_path.read_text(encoding="utf-8")).get("events", []) if updates_path.exists() else []
    update_dates = {r.get("date") for r in updates if isinstance(r, dict)}
    for code in CODES:
        rows = json.loads((root / f'{code}.json').read_text(encoding='utf-8'))['catalogue']['episodes']
        if not isinstance(rows, list):
            raise ValueError(f'Invalid catalogue {code}')
        valid = [r for r in rows if isinstance(r, dict) and r.get('id') and isinstance(r.get('date'),str)]
        ordered = sorted(valid, key=lambda r: (r['date'], str(r.get('title',''))), reverse=True)
        playable = [r for r in ordered if r.get('sources')]
        # All recent/future rows, plus bounded older examples. Include the whole Lucha series.
        chosen = valid if code == 'lucha' else ([r for r in ordered if r['date'] >= recent] + playable[:72] + [r for r in playable if r['date'] < old and str(r.get('show','')).strip().lower() in PPV][:36])
        selected_dates = {r["date"] for r in chosen} | update_dates
        selected = [r for r in valid if r["date"] in selected_dates]
        # Keep canonical records intact; the preview never adds or changes sources.
        companies[code] = sorted(selected, key=lambda r:(r['date'],str(r['id'])))
    return {'schema':1,'companies':companies}


def main():
    p=argparse.ArgumentParser(); p.add_argument('--root',type=Path,default=ROOT); p.add_argument('--today',type=date.fromisoformat)
    a=p.parse_args(); data=build(a.root,a.today); target=a.root/'assets'/'fast-home.json'; target.parent.mkdir(exist_ok=True)
    encoded=json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n'
    if not target.exists() or target.read_text(encoding='utf-8') != encoded:
        tmp=target.with_suffix('.tmp');tmp.write_text(encoded,encoding='utf-8');tmp.replace(target)
    print('PUSH 2 FAST:',sum(map(len,data['companies'].values())), 'preview records,',target.stat().st_size,'bytes')

if __name__=='__main__': main()
