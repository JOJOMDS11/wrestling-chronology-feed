import datetime as dt,sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from agenda1918 import wwe_archive,weekly_suppressions,stardom_rows,merge_rows
class AgendaTests(unittest.TestCase):
 def test_shift(self):
  h=''.join('<a href="/shows/wwenxt/2026-11-'+str(d)+'">Show</a>' for d in (4,10,17))+ '<a href="/shows/wwenxt/2026-10-27">Show</a>'
  r=wwe_archive(h,'wwenxt',dt.date(2026,11,29));self.assertEqual(len(r),4);self.assertEqual(weekly_suppressions(r,'wwenxt',dt.date(2026,11,29))[0]['date'],'2026-11-03');self.assertTrue(all(not x['sources'] for x in r))
 def test_no_false_cancel(self):
  h='<a href="/shows/wwenxt/2026-11-4">Show</a>';r=wwe_archive(h,'wwenxt',dt.date(2026,11,29));self.assertFalse(weekly_suppressions(r,'wwenxt',dt.date(2026,11,29)))
 def test_stardom(self):
  h='<article><p>2026.12.29 tue</p><h2>STARDOM DREAM QUEENDOM 2026</h2><a href="/en/schedule/20261229-ryogoku/">Details</a></article><article><p>2026.12.26 sat</p><h2>STARDOM FES 2026</h2></article>'
  r=stardom_rows(h,'https://wwr-stardom.com/en/schedule/?ym=202612');self.assertEqual(len(r),1);self.assertEqual(r[0]['show'],'PPV');self.assertEqual(r[0]['date'],'2026-12-29')
 def test_preserve_sources(self):
  old={'id':'a','company':'stardom','date':'2026-11-29','title':'Final','sources':[{'type':'okru','videoId':'123'}]};new={**old,'sources':[]};self.assertEqual(merge_rows([old],[new])[0]['sources'],old['sources'])
if __name__=='__main__':unittest.main()
