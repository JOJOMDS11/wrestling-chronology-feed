import ast
import importlib.util
import tempfile
import unittest
from pathlib import Path

import wrestlefile_show_ratings as wf


INDEX = b'''<html><body>
<a href="/events/wrestle-kingdom-2017/">Jan 4, 2017 Wrestle Kingdom 11 (2017) PPV WRESTLEGRADE A</a>
</body></html>'''
DETAIL = b'''<html><body>
<h1>Wrestle Kingdom 11: Okada-Omega Redefines the Tokyo Dome Main Event</h1>
PROMOTION New Japan Pro-Wrestling DATE January 4, 2017
THE WRESTLEGRADE A9.2 / 10 FINAL EVENT SCORE
WRESTLEFILE EDITORIAL. Viewing basis not established.
</body></html>'''
MATCH_ONLY = b'''<html><body>
<h1>Wrestle Kingdom 11</h1>
PROMOTION New Japan Pro-Wrestling DATE January 4, 2017
Kazuchika Okada vs Kenny Omega A+ 10.0 / 10
</body></html>'''


class WrestleFileDiscoveryTests(unittest.TestCase):
    def setUp(self):
        wf.INDEX_CACHE.clear()
        wf.DETAIL_CACHE.clear()
        self.old_audit = wf.AUDIT_FILE
        self.tmp = tempfile.TemporaryDirectory()
        wf.AUDIT_FILE = Path(self.tmp.name) / 'audit.json'

    def tearDown(self):
        wf.AUDIT_FILE = self.old_audit
        self.tmp.cleanup()
        wf.INDEX_CACHE.clear()
        wf.DETAIL_CACHE.clear()

    def fetcher(self, detail=DETAIL):
        def fetch(url):
            if '/eras/2010s/2017/' in url:
                return INDEX
            if '/events/wrestle-kingdom-2017/' in url:
                return detail
            raise AssertionError('URL inesperada: ' + url)
        return fetch

    def event(self, **overrides):
        value = {'id': 'njpw:2017-01-04:ppv:wrestlekingdom112017',
                 'company': 'njpw', 'title': 'Wrestle Kingdom 11', 'date': '2017-01-04'}
        value.update(overrides)
        return value

    def test_finds_full_event_score_and_keeps_editorial_provenance(self):
        result = wf.find_event(self.event(), fetcher=self.fetcher())
        self.assertEqual(result['state'], 'found')
        self.assertEqual(result['score'], 9.2)
        self.assertEqual(result['grade'], 'A')
        self.assertIsNone(result['votes'])
        self.assertEqual(result['ratingType'], 'event_editorial')
        self.assertEqual(result['sourceUrl'], 'https://wrestlefile.com/events/wrestle-kingdom-2017/')
        self.assertIn('Viewing basis not established', result['viewingBasis'])

    def test_mismatched_company_cannot_be_accepted(self):
        result = wf.find_event(self.event(company='wwe'), fetcher=self.fetcher())
        self.assertNotEqual(result['state'], 'found')
        self.assertIn(result['state'], ('review_required', 'not_found'))

    def test_wrong_date_cannot_be_accepted(self):
        result = wf.find_event(self.event(date='2017-01-05'), fetcher=self.fetcher())
        self.assertNotEqual(result['state'], 'found')

    def test_a_match_grade_is_not_mistaken_for_a_full_event_grade(self):
        result = wf.find_event(self.event(), fetcher=self.fetcher(MATCH_ONLY))
        self.assertNotEqual(result['state'], 'found')
        self.assertIsNone(result.get('score'))

    def test_scan_audits_results_and_caps_batch_at_twenty(self):
        out = wf.scan([self.event()], fetcher=self.fetcher())
        self.assertEqual(out['processed'], 1)
        self.assertEqual(out['counts'], {'found': 1})
        self.assertEqual(wf.last_scan()['rows'][0]['score'], 9.2)
        with self.assertRaises(ValueError):
            wf.scan([self.event()] * 21, fetcher=self.fetcher())


if __name__ == '__main__':
    unittest.main()
