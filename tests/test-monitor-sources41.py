import importlib.util
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('monitor_sources41', ROOT / 'scripts' / 'monitor_sources.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


def test_youku_profile_reader_and_candidate_metadata():
    html = '''<a href="https://v.youku.com/v_show/id_XMTIzNDU2Nzg5MA==.html?spm=profile" title="AEW 2026.07.12 Collision #152 Full Show">221:32</a>'''
    config = {'profiles': [{'id': 'youku-japan-pw', 'platform': 'youku',
                           'url': 'https://www.youku.com/profile/index/?uid=UMTgyNDc4MjM5Ng==',
                           'label': 'Youku · Japan PW', 'enabled': True}]}
    updates = {'events': [{'id': 'aew:2026-07-12:collision', 'company': 'aew', 'date': '2026-07-12',
                           'title': 'AEW Collision #152'}]}
    report, candidates = module.monitor(config, updates, {'candidates': []}, {'links': {}},
                                        fetcher=lambda url: (200, html), timestamp='2026-07-13T12:00:00Z')
    assert report['profiles'][0]['state'] == 'lista_lida'
    assert len(candidates['candidates']) == 1
    item = candidates['candidates'][0]
    assert item['platform'] == 'youku'
    assert item['videoId'] == 'XMTIzNDU2Nzg5MA=='
    assert item['duration'] == '221:32'
    assert item['sourceProfiles'] == ['youku-japan-pw']
    assert item['possibleEventIds'] == ['aew:2026-07-12:collision']
    assert item['review'] == 'pendente'


def test_invalid_youku_profile_url_is_not_fetched():
    config = {'profiles': [{'id': 'bad-youku', 'platform': 'youku',
                           'url': 'http://www.youku.com/profile/index/?uid=UMTgyNDc4MjM5Ng==',
                           'label': 'bad', 'enabled': True}]}
    report, candidates = module.monitor(config, {'events': []}, {'candidates': []}, {'links': {}},
                                        fetcher=lambda url: (_ for _ in ()).throw(AssertionError('should not fetch')))
    assert report['profiles'][0]['state'] == 'url_invalida'
    assert candidates['candidates'] == []
