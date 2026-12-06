import unittest

from event_research1946 import extract_event_dates, research_event


def rss_item(title, link, description, publisher, publisher_url):
    return (
        '<item><title>' + title + '</title>'
        '<link>' + link + '</link>'
        '<description>' + description + '</description>'
        '<source url="' + publisher_url + '">' + publisher + '</source></item>'
    )


class EventResearchTests(unittest.TestCase):
    def test_cmll_domingo_familiar_uses_spanish_program_name_and_independent_date(self):
        xml = (
            '<?xml version="1.0"?><rss><channel>'
            + rss_item(
                'CMLL Domingo Familiar Results (11/22/2026) - Arena Mexico',
                'https://news.google.com/rss/articles/fightful-cmll-domingo',
                'CMLL held Domingo Familiar at Arena México on November 22, 2026.',
                'Fightful', 'https://www.fightful.com'
            )
            + rss_item(
                'Domingo Familiar - 22 de noviembre de 2026',
                'https://news.google.com/rss/articles/cmll-domingo',
                'Domingo Familiar se celebrará en Arena México el 22 de noviembre de 2026.',
                'CMLL', 'https://cmll.com'
            )
            + '</channel></rss>'
        ).encode('utf-8')

        result = research_event(
            'cmll',
            {'title': 'Domingo Familiar 11 22 720p', 'publishedAt': '2026-11-23'},
            fetcher=lambda query: xml
        )

        self.assertEqual(result['date'], '2026-11-22')
        self.assertEqual(result['title'], 'CMLL Domingo Familiar')
        self.assertEqual(result['show'], 'Domingo Familiar')
        self.assertEqual(result['eventType'], 'full_show')
        self.assertEqual(result['category'], 'CMLL / Arena México')
        self.assertEqual(result['venue'], 'Arena México')
        self.assertEqual(result['confidence'], 'high')
        self.assertEqual(len(result['sources']), 2)
        self.assertTrue(any(item['official'] for item in result['sources']))

    def test_tjpw_all_rise_reads_japanese_official_event_date(self):
        xml = (
            '<?xml version="1.0"?><rss><channel>'
            + rss_item(
                '11月8日(日) 東京女子プロレス「ALL RISE \'26」',
                'https://news.google.com/rss/articles/tjpw-all-rise',
                '東京女子プロレス ALL RISE 2026年11月8日(日) 後楽園ホール.',
                'TJPW', 'https://www.tjpw.jp'
            )
            + '</channel></rss>'
        ).encode('utf-8')
        result = research_event(
            'tjpw',
            {'title': 'ALL RISE TJPW', 'publishedAt': '2026-10-01'},
            fetcher=lambda query: xml
        )
        self.assertEqual(result['date'], '2026-11-08')
        self.assertEqual(result['title'], "TJPW ALL RISE '26")
        self.assertEqual(result['eventType'], 'special')
        self.assertEqual(result['confidence'], 'high')
        self.assertEqual(result['venue'], 'Korakuen Hall')

    def test_noah_junior_grand_prix_canonicalizes_title_and_venue(self):
        xml = (
            '<?xml version="1.0"?><rss><channel>'
            + rss_item(
                '28.11.2026 NOAH Jr. Grand Prix 2 ~ Legacy Rise 2026',
                'https://news.google.com/rss/articles/noah-jr-grand-prix',
                'Pro Wrestling NOAH presents Jr. Grand Prix 2 - Legacy Rise at Korakuen Hall on 28 November 2026.',
                'Pro Wrestling NOAH', 'https://www.wrestling-noah.com'
            )
            + '</channel></rss>'
        ).encode('utf-8')
        result = research_event(
            'noah',
            {'title': 'NOAH JUNIOR GRAND PRIX 2 ~ LEGACY RISE ~ D1 PRO WRESTLING NOAH'},
            fetcher=lambda query: xml
        )
        self.assertEqual(result['date'], '2026-11-28')
        self.assertEqual(result['title'], 'NOAH Jr. Grand Prix 2 ~ Legacy Rise 2026')
        self.assertEqual(result['show'], 'NOAH Junior Grand Prix')
        self.assertEqual(result['eventType'], 'tournament')
        self.assertEqual(result['venue'], 'Korakuen Hall')
        self.assertEqual(result['confidence'], 'high')

    def test_upload_publication_date_is_never_used_as_event_date(self):
        xml = (
            '<?xml version="1.0"?><rss><channel>'
            + rss_item(
                'TJPW announces new programme',
                'https://news.google.com/rss/articles/tjpw-news',
                'The promotion shared a programme update.',
                'TJPW', 'https://www.tjpw.jp'
            )
            + '</channel></rss>'
        ).encode('utf-8')
        result = research_event(
            'tjpw',
            {'title': 'ALL RISE TJPW', 'publishedAt': '2026-11-08'},
            fetcher=lambda query: xml
        )
        self.assertEqual(result['date'], '')

    def test_multilingual_date_parser_handles_spanish_portuguese_and_japanese(self):
        self.assertEqual(extract_event_dates('CMLL el 22 de noviembre de 2026'), ['2026-11-22'])
        self.assertEqual(extract_event_dates('Show em 20 de novembro de 2026'), ['2026-11-20'])
        self.assertEqual(extract_event_dates('2026年11月8日(日)'), ['2026-11-08'])
        self.assertEqual(extract_event_dates('11/12/2026'), [])

    def test_no_search_results_never_fills_date_from_upload_timestamp(self):
        empty = b'<?xml version="1.0"?><rss><channel></channel></rss>'
        result = research_event(
            'cmll',
            {'title': 'Domingo Familiar 720p', 'publishedAt': '2026-11-22'},
            fetcher=lambda query: empty
        )
        self.assertEqual(result['date'], '')
        self.assertEqual(result['state'], 'not_found')
        self.assertTrue(result['googleSearchUrl'].startswith('https://www.google.com/search?'))


    def test_cmll_rey_del_inframundo_uses_direct_cagematch_event_record(self):
        empty_news = b'<?xml version="1.0"?><rss><channel></channel></rss>'
        listing = (
            '<html><table>'
            '<tr><td>60</td><td>30.10.2025</td><td>'
            '<a href="?id=1&amp;nr=455001">CMLL Rey Del Inframundo 2025</a>'
            '</td><td>Mexico City, Distrito Federal, Mexiko</td></tr>'
            '<tr><td>61</td><td>30.10.2026</td><td>'
            '<a href="?id=1&amp;nr=466308">CMLL Rey Del Inframundo 2026</a>'
            '</td><td>Mexico City, Distrito Federal, Mexiko</td></tr>'
            '</table></html>'
        ).encode('utf-8')
        detail = (
            '<html><body>'
            '<div>Name of the event:</div><div>CMLL Rey Del Inframundo 2026</div>'
            '<div>Date:</div><div>30.10.2026</div>'
            '<div>Promotion:</div><div>Consejo Mundial De Lucha Libre</div>'
            '<div>Type:</div><div>Online Stream</div>'
            '<div>Location:</div><div>Mexico City, Distrito Federal, Mexiko</div>'
            '<div>Arena:</div><div>Arena Mexico</div>'
            '<div>Attendance:</div><div>ca. 13.200</div>'
            '</body></html>'
        ).encode('utf-8')

        def cagematch_fetcher(url):
            if 'id=8' in url:
                return listing
            self.assertIn('id=1&nr=466308', url)
            return detail

        result = research_event(
            'cmll',
            {'title': "CMLL Consejo Mundial De Lucha Libre REY DEL INFRAMUNDO '26 : CMLL wrestling event date"},
            fetcher=lambda query: empty_news,
            cagematch_fetcher=cagematch_fetcher
        )

        self.assertEqual(result['date'], '2026-10-30')
        self.assertEqual(result['title'], 'CMLL Rey Del Inframundo 2026')
        self.assertEqual(result['venue'], 'Arena México')
        self.assertEqual(result['cagematchId'], '466308')
        self.assertEqual(result['confidence'], 'high')
        self.assertEqual(result['state'], 'found')
        self.assertIn('nr=466308', result['cagematchUrl'])
        self.assertEqual(result['sources'][0]['publisher'], 'CAGEMATCH')


    def test_cmll_rey_del_inframundo_prefers_event_day_over_article_publication_day(self):
        xml = (
            '<?xml version="1.0"?><rss><channel>'
            + rss_item(
                'CMLL Spectacular Friday Live Show: Dia de Muertos at Arena Mexico Quick Results (10/30/2026)',
                'https://news.google.com/rss/articles/cmll-lucha-central-1030',
                'CMLL held Rey Del Inframundo at Arena Mexico in Mexico City on October 30, 2026.',
                'Lucha Central', 'https://luchacentral.com'
            )
            + rss_item(
                '10/30/26 CMLL Viernes Espectacular / Dia de Muertos results',
                'https://news.google.com/rss/articles/cmll-gerweck-1030',
                'Arena Mexico, Mexico City - October 30, 2026. CMLL Rey Del Inframundo results.',
                'Gerweck.net', 'https://gerweck.net'
            )
            + rss_item(
                'CMLL Dia de Muertos Results (10/31/2026)',
                'https://news.google.com/rss/articles/cmll-fightful-1031',
                'Full results for the October 30, 2026 episode of CMLL Rey del Inframundo.',
                'Fightful', 'https://www.fightful.com'
            )
            + rss_item(
                'CMLL Dia de Muertos Results (10/27/2026)',
                'https://news.google.com/rss/articles/cmll-fightful-1027',
                'Results from the October 27, 2026 CMLL Arena Mexico show.',
                'Fightful', 'https://www.fightful.com'
            )
            + '</channel></rss>'
        ).encode('utf-8')

        queries = []
        result = research_event(
            'cmll',
            {'title': "CMLL Consejo Mundial De Lucha Libre REY DEL INFRAMUNDO '26 : CMLL wrestling event date"},
            fetcher=lambda query: (queries.append(query) or xml)
        )

        self.assertEqual(result['date'], '2026-10-30')
        self.assertEqual(result['title'], 'CMLL Rey Del Inframundo 2026')
        self.assertEqual(result['show'], 'Rey Del Inframundo')
        self.assertEqual(result['eventType'], 'tournament')
        self.assertEqual(result['venue'], 'Arena México')
        self.assertEqual(result['confidence'], 'medium')
        self.assertEqual(len(queries), 5)
        self.assertTrue(all('Rey Del Inframundo' in query for query in queries))
        self.assertEqual(result['cagematchId'], '')


if __name__ == '__main__':
    unittest.main()
