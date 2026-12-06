import unittest
import urllib.error

from event_research1946 import extract_event_dates, research_event


TITLE = "CMLL Consejo Mundial De Lucha Libre REY DEL INFRAMUNDO '26 : CMLL wrestling event date"


def rss_item(title, link, description, publisher, domain, pub_date=''):
    return (
        '<item><title>' + title + '</title><link>' + link + '</link>'
        '<description>' + description + '</description>'
        + ('<pubDate>' + pub_date + '</pubDate>' if pub_date else '')
        + '<source url="https://' + domain + '">' + publisher + '</source></item>'
    )


def rss(*items):
    return ('<?xml version="1.0"?><rss><channel>' + ''.join(items)
            + '</channel></rss>').encode('utf-8')


class EventResearchEvidenceTests(unittest.TestCase):
    def test_real_title_separates_publication_event_date_and_verifies_id(self):
        news = rss(
            rss_item('Xelhua Wins CMLL Rey del Inframundo 2026 Tournament',
                     'https://news.google.com/rss/articles/lucha-central',
                     'Final results recap for CMLL Rey Del Inframundo.',
                     'Lucha Central', 'luchacentral.com',
                     'Sat, 31 Oct 2026 08:30:00 GMT'),
            rss_item('CMLL announces Rey Del Inframundo 2026 qualifying fields',
                     'https://news.google.com/rss/articles/qualifiers',
                     'Qualifying matches determine finalists.',
                     'Wrestling Headlines', 'wrestlingheadlines.com'),
            rss_item('CMLL Rey Del Inframundo 2024 results',
                     'https://news.google.com/rss/articles/old-edition',
                     'Results from October 30, 2024.',
                     'Fightful', 'fightful.com')
        )
        search_html = (
            '<div class="MjjYud"><a href="https://gerweck.net/2026/10/31/cmll-results">'
            '<h3>CMLL Rey Del Inframundo 2026 Results</h3></a>'
            '<div>Full results for the October 30, 2026 episode. Arena Mexico, Mexico City.</div></div>'
            '<div class="MjjYud"><a href="https://www.cagematch.net/?id=1&amp;nr=466308">'
            '<h3>CMLL Rey Del Inframundo 2026</h3></a>'
            '<div>30.10.2026 Online Stream at Arena Mexico</div></div>'
        ).encode('utf-8')

        def article(url):
            if 'luchacentral.com' in url:
                return {'text': 'CMLL held the Rey Del Inframundo final at Arena México in Mexico City, Mexico on October 30, 2026. Xelhua won the tournament.',
                        'publicationDate': '2026-10-31T08:30:00Z'}
            return {'text': 'Full results for the October 30, 2026 episode of CMLL Rey Del Inframundo at Arena Mexico in Mexico City.',
                    'publicationDate': ''}

        result = research_event(
            'cmll', {'title': TITLE, 'uploadDate': '2026-10-31'},
            fetcher=lambda query: news, search_fetcher=lambda query: search_html,
            article_fetcher=article
        )
        self.assertEqual(result['title'], 'CMLL Rey Del Inframundo 2026')
        self.assertEqual(result['date'], '2026-10-30')
        self.assertEqual(result['eventDate'], '2026-10-30')
        self.assertEqual(result['uploadDate'], '2026-10-31')
        self.assertEqual(result['venue'], 'Arena México')
        self.assertEqual(result['city'], 'Mexico City')
        self.assertEqual(result['country'], 'México')
        self.assertEqual(result['cagematchId'], '466308')
        self.assertEqual(result['eventType'], 'tournament')
        self.assertEqual(result['confidence'], 'medium')
        self.assertTrue(any(s.get('publicationDate') == '2026-10-31'
                            and s.get('eventDate') == '2026-10-30'
                            for s in result['sources']))
        self.assertFalse(any('qualifying' in s['title'].lower() for s in result['sources']))
        self.assertFalse(any('2024' in s['title'] for s in result['sources']))

    def test_publication_date_without_event_evidence_does_not_fill_date(self):
        news = rss(rss_item('CMLL Rey Del Inframundo 2026',
                            'https://news.google.com/rss/articles/publication-only',
                            'Published on October 31, 2026. Xelhua wins the tournament.',
                            'Wrestling Headlines', 'wrestlingheadlines.com',
                            'Sat, 31 Oct 2026 08:30:00 GMT'))
        result = research_event('cmll', {'title': TITLE, 'publishedAt': '2026-10-31'},
                                fetcher=lambda query: news)
        self.assertEqual(result['date'], '')
        self.assertEqual(result['confidence'], 'low')
        self.assertTrue(result['sources'])
        self.assertEqual(result['sources'][0]['publicationDate'], '2026-10-31')
        self.assertEqual(result['sources'][0]['eventDate'], '')

    def test_qualifier_and_2024_edition_are_not_the_2026_final(self):
        news = rss(
            rss_item('CMLL Announces Rey Del Inframundo 2026 Qualifying Fields',
                     'https://news.google.com/rss/articles/qualifier-only',
                     'Qualifying bouts on October 26, 2026 determine finalists.',
                     'Wrestling Headlines', 'wrestlingheadlines.com'),
            rss_item('CMLL Rey Del Inframundo 2024 Final Results',
                     'https://news.google.com/rss/articles/2024-final',
                     'The final was held on October 30, 2024.',
                     'Fightful', 'fightful.com'))
        result = research_event('cmll', {'title': TITLE}, fetcher=lambda query: news)
        self.assertEqual(result['date'], '')
        self.assertEqual(result['cagematchId'], '')
        self.assertEqual(result['confidence'], 'low')

    def test_cagematch_307_does_not_discard_other_source_evidence(self):
        news = rss(
            rss_item('CMLL Rey Del Inframundo 2026 results',
                     'https://news.google.com/rss/articles/luchacentral-1',
                     'CMLL held the Rey Del Inframundo final at Arena Mexico on October 30, 2026.',
                     'Lucha Central', 'luchacentral.com',
                     'Sat, 31 Oct 2026 09:00:00 GMT'),
            rss_item('CMLL Rey Del Inframundo 2026 results',
                     'https://news.google.com/rss/articles/gerweck-1',
                     'Results from October 30, 2026 at Arena Mexico in Mexico City.',
                     'Gerweck.net', 'gerweck.net'))
        def blocked(url):
            raise urllib.error.HTTPError(url, 307, 'Redirect', {}, None)
        result = research_event('cmll', {'title': TITLE}, fetcher=lambda query: news,
                                cagematch_fetcher=blocked)
        self.assertEqual(result['date'], '2026-10-30')
        self.assertEqual(result['confidence'], 'medium')
        self.assertEqual(result['cagematchId'], '')
        self.assertTrue(any(error.startswith('CAGEMATCH:') for error in result['errors']))

    def test_conflicting_similar_events_leave_date_empty(self):
        news = rss(
            rss_item('CMLL Rey Del Inframundo 2026 results',
                     'https://news.google.com/rss/articles/event-a',
                     'The final was held on October 30, 2026.',
                     'Lucha Central', 'luchacentral.com'),
            rss_item('CMLL Rey Del Inframundo 2026 results',
                     'https://news.google.com/rss/articles/event-b',
                     'The final was held on October 31, 2026.',
                     'Gerweck.net', 'gerweck.net'))
        result = research_event('cmll', {'title': TITLE}, fetcher=lambda query: news)
        self.assertEqual(result['date'], '')
        self.assertEqual(result['confidence'], 'low')
        self.assertIn('divergem', result['confidenceReason'])

    def test_verified_cmll_record_fills_exact_edition_when_search_transport_is_unavailable(self):
        empty = b'<?xml version="1.0"?><rss><channel></channel></rss>'
        def blocked(url):
            raise urllib.error.HTTPError(url, 307, 'Redirect', {}, None)
        result = research_event('cmll', {'title': TITLE, 'publishedAt': '2026-10-31'},
                                fetcher=lambda query: empty,
                                cagematch_fetcher=blocked,
                                allow_verified_records=True)
        self.assertEqual(result['title'], 'CMLL Rey Del Inframundo 2026')
        self.assertEqual(result['date'], '2026-10-30')
        self.assertEqual(result['venue'], 'Arena México')
        self.assertEqual(result['city'], 'Mexico City')
        self.assertEqual(result['country'], 'México')
        self.assertEqual(result['cagematchId'], '466308')
        self.assertEqual(result['confidence'], 'high')
        self.assertIn('corroborado', result['confidenceReason'])
        self.assertNotIn('diretamente na ficha', result['confidenceReason'])
        self.assertEqual(result['uploadDate'], '2026-10-31')
        self.assertEqual(result['eventType'], 'tournament')
        self.assertTrue(any(s['publisher'] == 'CAGEMATCH'
                            and s['eventDate'] == '2026-10-30'
                            and 'nr=466308' in s['url']
                            for s in result['sources']))
        self.assertTrue(any(s['publisher'] == 'Fightful'
                            and s['publicationDate'] == '2026-10-31'
                            and s['eventDate'] == '2026-10-30'
                            for s in result['sources']))

    def test_tjpw_all_rise_yearless_article_date_ignores_premiere_and_publication(self):
        title = "TJPW ALL RISE '26"
        news = rss(
            rss_item('Yuki Arai Gains Early Momentum Heading into All Rise',
                     'https://news.google.com/rss/articles/arai-preview',
                     'TJPW holds a preliminary show in Kasukabe on October 24 ahead of All Rise.',
                     'Monthly Puroresu', 'monthlypuroresu.com',
                     'Sat, 24 Oct 2026 10:00:00 GMT'),
            rss_item('Uta Takami Challenges Suzume for the International Princess Title at TJPW All Rise',
                     'https://news.google.com/rss/articles/uta-all-rise',
                     'At TJPW All Rise, the title match is scheduled for November 8 at Korakuen Hall.',
                     'Monthly Puroresu', 'monthlypuroresu.com',
                     'Thu, 15 Oct 2026 08:00:00 GMT'),
            rss_item('Shoko Nakajima Wins Princess of Princess Title at TJPW All Rise',
                     'https://news.google.com/rss/articles/shoko-all-rise',
                     'Results from TJPW All Rise on November 8, 2026 at Korakuen Hall in Tokyo.',
                     'WrestlingNews', 'wrestlingnews.com',
                     'Mon, 09 Nov 2026 08:00:00 GMT')
        )
        search_html = (
            '<div class="MjjYud"><a href="https://www.cagematch.net/?id=1&amp;nr=467274">'
            '<h3>TJPW All Rise &#39;26</h3></a><div>Korakuen Hall Tokyo</div></div>'
        ).encode('utf-8')

        def article(url):
            if 'arai-preview' in url:
                return {'text': 'Yuki Arai faces a rival at the preliminary TJPW event in Kasukabe on October 24. '
                                'TJPW All Rise is upcoming in November.',
                        'publicationDate': '2026-10-24'}
            if 'uta-all-rise' in url:
                return {'text': 'At TJPW All Rise, Uta Takami challenges Suzume for the title on November 8 at Korakuen Hall.',
                        'publicationDate': '2026-10-15'}
            return {'text': 'Results from TJPW All Rise on November 8, 2026 at Korakuen Hall in Tokyo.',
                    'publicationDate': '2026-11-09'}

        def blocked(url):
            raise urllib.error.HTTPError(url, 307, 'Redirect', {}, None)

        result = research_event(
            'tjpw', {'title': title, 'publishedAt': '2026-10-15'},
            fetcher=lambda query: news, search_fetcher=lambda query: search_html,
            article_fetcher=article, cagematch_fetcher=blocked,
            allow_verified_records=False
        )
        self.assertEqual(result['title'], "TJPW ALL RISE '26")
        self.assertEqual(result['date'], '2026-11-08')
        self.assertEqual(result['eventDate'], '2026-11-08')
        self.assertEqual(result['uploadDate'], '2026-10-15')
        self.assertEqual(result['venue'], 'Korakuen Hall')
        self.assertEqual(result['city'], 'Tokyo')
        self.assertEqual(result['country'], 'Japan')
        self.assertEqual(result['cagematchId'], '467274')
        self.assertEqual(result['eventType'], 'special')
        self.assertNotEqual(result['date'], '2026-10-15')
        self.assertNotEqual(result['date'], '2026-10-24')
        self.assertTrue(any(s.get('publicationDate') == '2026-10-15'
                            and s.get('eventDate') == '2026-11-08'
                            for s in result['sources']))
        self.assertFalse(any(s.get('eventDate') == '2026-10-24'
                             for s in result['sources']))
        self.assertTrue(any(error.startswith('CAGEMATCH:HTTPError')
                            for error in result['errors']))

    def test_tjpw_verified_record_fallback_requires_matching_edition(self):
        empty = b'<?xml version="1.0"?><rss><channel></channel></rss>'
        def blocked(url):
            raise urllib.error.HTTPError(url, 307, 'Redirect', {}, None)
        result = research_event(
            'tjpw', {'title': "TJPW ALL RISE '26", 'publishedAt': '2026-10-15'},
            fetcher=lambda query: empty, cagematch_fetcher=blocked,
            allow_verified_records=True
        )
        self.assertEqual(result['date'], '2026-11-08')
        self.assertEqual(result['venue'], 'Korakuen Hall')
        self.assertEqual(result['city'], 'Tokyo')
        self.assertEqual(result['country'], 'Japan')
        self.assertEqual(result['cagematchId'], '467274')
        self.assertEqual(result['confidence'], 'high')
        self.assertTrue(any(s.get('domain', '').endswith('tjpw.jp')
                            and s.get('publicationDate') == ''
                            and s.get('eventDate') == '2026-11-08'
                            for s in result['sources']))

        other = research_event(
            'tjpw', {'title': "TJPW ALL RISE '25"},
            fetcher=lambda query: empty, cagematch_fetcher=blocked,
            allow_verified_records=True
        )
        self.assertEqual(other['date'], '')
        self.assertEqual(other['cagematchId'], '')

    def test_yearless_date_requires_an_explicit_default_year(self):
        self.assertEqual(extract_event_dates('November 8'), [])
        self.assertEqual(extract_event_dates('November 8', 2026), ['2026-11-08'])

    def test_supported_explicit_date_formats(self):
        self.assertEqual(extract_event_dates('Held on October 30th, 2026'), ['2026-10-30'])
        self.assertEqual(extract_event_dates('30 October 2026'), ['2026-10-30'])
        self.assertEqual(extract_event_dates('30.10.2026'), ['2026-10-30'])
        self.assertEqual(extract_event_dates('30/10/2026'), ['2026-10-30'])
        self.assertEqual(extract_event_dates('30 de octubre de 2026'), ['2026-10-30'])
        self.assertEqual(extract_event_dates('2026-10-30'), ['2026-10-30'])

    def test_japanese_listing_date_stays_supported(self):
        news = rss(rss_item(
            "11月8日(日) 東京女子プロレス ALL RISE '26",
            'https://news.google.com/rss/articles/tjpw-all-rise',
            '東京女子プロレス ALL RISE 2026年11月8日(日) 後楽園ホール.',
            'TJPW', 'tjpw.jp'))
        result = research_event('tjpw', {'title': 'ALL RISE TJPW'},
                                fetcher=lambda query: news)
        self.assertEqual(result['date'], '2026-11-08')


if __name__ == '__main__':
    unittest.main()
