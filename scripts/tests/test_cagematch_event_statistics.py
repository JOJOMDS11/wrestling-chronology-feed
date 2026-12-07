import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

import cagematch_event_statistics as stats


FIXTURE = b"""
<html><body><table>
<tr><th>#</th><th>Date</th><th>Title</th><th>Card</th><th>Rating</th><th>Votes</th></tr>
<tr><td>1</td><td>25.05.2025</td><td>
<a href="/?id=8&amp;nr=2287">All Elite Wrestling</a>
<a href="/?id=1&amp;nr=419674">AEW Double Or Nothing 2025</a></td>
<td><a href="/?id=1&amp;nr=419674&amp;page=2">Card</a></td><td>9.48</td><td>605</td></tr>
<tr><td>2</td><td>01.03.2025</td><td>
<a href="/?id=8&amp;nr=1">World Wrestling Entertainment</a>
<a href="/?id=1&amp;nr=410001">WWE Elimination Chamber 2025</a></td>
<td><a href="/?id=1&amp;nr=410001&amp;page=2">Card</a></td><td>8.91</td><td>658</td></tr>
<tr><td>3</td><td>27.04.2025</td><td>
<a href="/?id=8&amp;nr=745">World Wonder Ring Stardom</a>
<a href="/?id=1&amp;nr=424252">Stardom All-Star Grand Queendom 2025</a></td>
<td><a href="/?id=1&amp;nr=424252&amp;page=2">Card</a></td><td>9.59</td><td>231</td></tr>
<tr><td>4</td><td>25.05.2025</td><td>
<a href="/?id=8&amp;nr=2287">All Elite Wrestling</a>
<a href="/?id=1&amp;nr=419675">AEW Collision Special 2025</a></td>
<td></td><td>7.10</td><td>100</td></tr>
<tr><td>5</td><td>10.01.2025</td><td><a href="/?id=1&amp;nr=410010">Another Event 10</a></td><td></td><td>7.00</td><td>10</td></tr>
<tr><td>6</td><td>11.01.2025</td><td><a href="/?id=1&amp;nr=410011">Another Event 11</a></td><td></td><td>7.00</td><td>10</td></tr>
<tr><td>7</td><td>12.01.2025</td><td><a href="/?id=1&amp;nr=410012">Another Event 12</a></td><td></td><td>7.00</td><td>10</td></tr>
<tr><td>8</td><td>13.01.2025</td><td><a href="/?id=1&amp;nr=410013">Another Event 13</a></td><td></td><td>7.00</td><td>10</td></tr>
<tr><td>9</td><td>14.01.2025</td><td><a href="/?id=1&amp;nr=410014">Another Event 14</a></td><td></td><td>7.00</td><td>10</td></tr>
<tr><td>10</td><td>15.01.2025</td><td><a href="/?id=1&amp;nr=410015">Another Event 15</a></td><td></td><td>7.00</td><td>10</td></tr>
<tr><td>11</td><td>16.01.2025</td><td><a href="/?id=1&amp;nr=410016">Another Event 16</a></td><td></td><td>7.00</td><td>10</td></tr>
<tr><td>12</td><td>17.01.2025</td><td><a href="/?id=1&amp;nr=410017">Another Event 17</a></td><td></td><td>7.00</td><td>10</td></tr>
<tr><td>13</td><td>18.01.2025</td><td><a href="/?id=1&amp;nr=410018">Another Event 18</a></td><td></td><td>7.00</td><td>10</td></tr>
<tr><td>14</td><td>19.01.2025</td><td><a href="/?id=1&amp;nr=410019">Another Event 19</a></td><td></td><td>7.00</td><td>10</td></tr>
</table></body></html>
"""


class CagematchStatisticsTests(unittest.TestCase):
    def test_parse_statistics_rows(self):
        rows = stats.parse_statistics_page(FIXTURE)
        self.assertEqual(len(rows), 14)
        self.assertEqual(rows[0]['cagematchEventId'], '419674')
        self.assertEqual(rows[0]['promotion'], 'All Elite Wrestling')
        self.assertEqual(rows[0]['date'], '25.05.2025')
        self.assertEqual(rows[0]['rating'], 9.48)
        self.assertEqual(rows[0]['votes'], 605)

    def test_exact_match_preserves_community_rating_and_votes(self):
        rows = stats.parse_statistics_page(FIXTURE)
        candidates = [{
            'id': 'local-aew-1', 'company': 'aew',
            'title': 'Double Or Nothing 2025', 'date': '2025-05-25'
        }]
        out = stats.match_events(candidates, rows)
        self.assertEqual(out[0]['state'], 'found')
        self.assertEqual(out[0]['score'], 9.48)
        self.assertEqual(out[0]['votes'], 605)
        self.assertEqual(out[0]['cagematchEventId'], '419674')

    def test_company_prevents_false_match(self):
        rows = stats.parse_statistics_page(FIXTURE)
        candidates = [{
            'id': 'local-wwe-1', 'company': 'wwe',
            'title': 'Double Or Nothing 2025', 'date': '2025-05-25'
        }]
        out = stats.match_events(candidates, rows)
        self.assertEqual(out[0]['state'], 'not_in_top100')

    def test_outside_top100_is_not_reported_as_unrated(self):
        rows = stats.parse_statistics_page(FIXTURE)
        candidates = [{
            'id': 'local-aew-2', 'company': 'aew',
            'title': 'Revolution 2025', 'date': '2025-03-09'
        }]
        out = stats.match_events(candidates, rows)
        self.assertEqual(out[0]['state'], 'not_in_top100')
        self.assertIn('não significa', out[0]['reason'])


    def test_browser_export_records_are_normalised(self):
        parsed = stats.parse_statistics_page(FIXTURE)
        rows = stats.normalise_browser_records(parsed)
        self.assertEqual(len(rows), 14)
        self.assertEqual(rows[0]['cagematchEventId'], '419674')
        self.assertEqual(rows[0]['rating'], 9.48)
        self.assertEqual(rows[0]['votes'], 605)

    def test_scan_matches_browser_export_without_oracle_network(self):
        parsed = stats.parse_statistics_page(FIXTURE)
        candidates = [{
            'id': 'local-aew-1', 'company': 'aew',
            'title': 'Double Or Nothing 2025', 'date': '2025-05-25'
        }]
        out = stats.scan(candidates, records=parsed)
        self.assertEqual(out['state'], 'done')
        self.assertEqual(out['counts']['found'], 1)
        self.assertEqual(out['rows'][0]['score'], 9.48)
        self.assertEqual(out['rows'][0]['votes'], 605)

    def test_scan_without_browser_export_does_not_fetch_from_oracle(self):
        candidates = [{
            'id': 'local-aew-1', 'company': 'aew',
            'title': 'Double Or Nothing 2025', 'date': '2025-05-25'
        }]
        out = stats.scan(candidates)
        self.assertEqual(out['state'], 'unavailable')
        self.assertIn('exportação JSON', out['error'])

    def test_browser_export_discards_non_event_ids(self):
        rows = stats.parse_statistics_page(FIXTURE)
        rows[0]['cagematchEventId'] = 'javascript:alert(1)'
        normalised = stats.normalise_browser_records(rows)
        self.assertEqual(len(normalised), 13)
        self.assertTrue(all(row['cagematchEventId'].isdigit() for row in normalised))

    def test_sucuri_response_is_rejected(self):
        with self.assertRaises(RuntimeError):
            stats.parse_statistics_page(b'<html><title>Sucuri Website Firewall</title></html>')


if __name__ == '__main__':
    unittest.main()
