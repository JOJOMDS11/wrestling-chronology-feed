from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_admin_source_manager_is_not_a_github_link():
    source = (ROOT / 'assets' / 'push2fast' / 'admin-panels.js').read_text(encoding='utf-8')
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    assert "'/api/jojo-monitor/sources/manage'" in source
    assert "action==='update'" in source
    assert "action==='set_enabled'" in source
    assert "action==='delete'" in source
    assert 'reviewSourceCancel' in html
    assert 'Salvar alterações' in source
    assert 'github.com/JOJOMDS11/wrestling-chronology-feed/blob/main/config/monitored_sources.json' not in source
    assert 'Youku' in html
