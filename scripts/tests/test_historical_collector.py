import json,sys,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import historical_collector as h
class HistoricalTests(unittest.TestCase):
 def row(self,**kw):return dict({'id':None,'empresa':'njpw','data':'2000-01-01','titulo':'Test Event','tipo':'ref','ausente':True,'com_fonte':None,'candidatos':[]},**kw)
 def test_seed_null_id_future_and_duplicates(self):
  d=h.seed({'cutoff':'2026-11-29','generatedAt':'now','rows':[self.row(),self.row(),self.row(data='2026-12-01'),self.row(divergencia=True)]});self.assertEqual(len(d['targets']),1);self.assertTrue(d['targets'][0]['id'].startswith('ref|'))
 def test_individual_urls_only(self):
  for u in ['https://ok.ru/profile/123/video','https://wrestlingnv.com/s/Raw','https://evil.example/video/123456789','https://ok.ru:bad/video/123456789']:
   self.assertIsNone(h.video({'url':u,'title':'Test Event'}))
  self.assertEqual(h.video({'url':'https://www.bilibili.tv/en/video/4799378383182336','title':'Test Event'})['platform'],'bilibili')
 def test_match(self):
  t={'title':'Power Struggle','date':'2018-11-03','company':'njpw'};self.assertTrue(h.same(t,{'title':'NJPW Power Struggle 2018-11-03'}));self.assertFalse(h.same(t,{'title':'NJPW Power Struggle 2018-11-04'}));self.assertFalse(h.same(t,{'title':'NJPW Power Struggle'}))
 def test_nv_only_visible_metadata(self):
  x=h.nv_parse('<script>RAW 2020-01-01</script><a href="https://bad.example/video">RAW 02/11/2020</a><iframe>RAW 2020-01-03</iframe>','RAW','2026-11-29');self.assertEqual(len(x),1);self.assertEqual(x[0]['date'],'2020-11-02');self.assertNotIn('url',x[0]);self.assertTrue(x[0]['reference'].endswith('/s/Raw'))
 def test_queue_and_no_source_mutation(self):
  with tempfile.TemporaryDirectory() as d:
   r=Path(d);h.write(r/'config/historical_targets.json',{'targets':[{'id':'1','company':'njpw','date':'2000-01-01','title':'Test Event'},{'id':'2','company':'njpw','date':'2001-01-01','title':'Another Event'}]});h.write(r/'video_candidates.json',{'candidates':[{'title':'NJPW Test Event 2000-01-01','url':'https://ok.ru/video/123456789'}]});before=(r/'video_candidates.json').read_bytes();a=h.run(r);b=h.run(r);self.assertEqual(a['progress']['processed'],1);self.assertEqual(b['progress']['processed'],2);self.assertEqual(len(a['matches'][0]['candidates']),1);self.assertEqual(before,(r/'video_candidates.json').read_bytes())
 def test_nv_block_pauses(self):
  with tempfile.TemporaryDirectory() as d:
   r=Path(d);h.write(r/'config/historical_targets.json',{'targets':[]});h.write(r/'config/historical_collector.json',{'nvPublicAuthorized':True,'nvPublicCategories':['RAW']});
   with patch.object(h,'nv_public',side_effect=PermissionError) as f:
    a=h.run(r,True);b=h.run(r,True);self.assertEqual(f.call_count,1);self.assertGreater(a['nvPauseUntil'],0);self.assertFalse(b['references'])

class LuchaEpisodeTests(unittest.TestCase):
 def test_episode_identifier_formats(self):
  self.assertEqual(h.lucha_episode_key('S04E21 · Ultima Lucha Cuatro - Part 1'),(4,21))
  self.assertEqual(h.lucha_episode_key('Lucha Underground 4x21 - Ultima Lucha Cuatro Part 1'),(4,21))
  self.assertEqual(h.lucha_episode_key('Lucha Underground Season 4 Episode 21'),(4,21))
  self.assertIsNone(h.lucha_episode_key('Lucha Underground Ultima Lucha Cuatro'))
 def test_episode_queries_are_specific_and_other_companies_unchanged(self):
  self.assertEqual(len(h.historical_search_queries({'company':'lucha','title':'S04E21 · Ultima Lucha Cuatro','date':'2018-10-31'})),3)
  self.assertIn('S04E21',h.historical_search_queries({'company':'lucha','title':'S04E21','date':'2018-10-31'})[0])
  self.assertEqual(h.historical_search_queries({'company':'njpw','title':'Power Struggle','date':'2018-11-03'}),['NJPW Power Struggle 2018-11-03'])
 def test_lucha_match_uses_episode_numbers(self):
  target={'company':'lucha','title':'S04E21 · Ultima Lucha Cuatro - Part 1','date':'2018-10-31'}
  self.assertTrue(h.same(target,{'title':'Lucha Underground 4x21 - Ultima Lucha Cuatro Part 1'}))
  self.assertTrue(h.same(target,{'title':'Lucha Underground Season 4 Episode 21 - Ultima Lucha Cuatro'}))
  self.assertFalse(h.same(target,{'title':'Lucha Underground 4x20 - Seven to Survive'}))
  self.assertFalse(h.same(target,{'title':'Lucha Underground 4x21 - Ultima Lucha Cuatro Part 1 2018-11-07'}))

class ScopeTests(unittest.TestCase):
 def test_profile_search_and_separation(self):
  with tempfile.TemporaryDirectory() as d:
   r=Path(d);t={'id':'a','company':'njpw','date':'2000-01-01','title':'Test Event'};h.write(r/'config/historical_targets.json',{'targets':[t]});h.write(r/'config/historical_collector.json',{'dailymotionProfiles':['braunnnie'],'dailymotionSearch':True});
   match={'title':'NJPW Test Event 2000-01-01 A vs. B','url':'https://www.dailymotion.com/video/xabc','duration':2000};full={'title':'NJPW Test Event 2000-01-01 full show','url':'https://www.dailymotion.com/video/xdef'};unknown={'title':'NJPW Test Event 2000-01-01','url':'https://www.dailymotion.com/video/xghi'}
   with patch.object(h,'daily',return_value=([match,full,unknown],True)) as prof,patch.object(h,'daily_search',return_value=[match,full]) as search:
    a=h.run(r,True);self.assertEqual(prof.call_count,1);self.assertEqual(search.call_count,1);self.assertEqual([x['url'] for x in a['matches'][0]['candidates']],[full['url']]);self.assertEqual({x['url'] for x in a['individualCandidates']},{match['url'],unknown['url']});self.assertEqual(a['dailyPages']['braunnnie'],2);h.run(r,True);self.assertEqual(search.call_count,1)
 def test_pause(self):
  with tempfile.TemporaryDirectory() as d:
   r=Path(d);h.write(r/'config/historical_targets.json',{'targets':[]});h.write(r/'config/historical_collector.json',{'dailymotionProfiles':['braunnnie'],'enabled':True});
   with patch.object(h,'daily',side_effect=PermissionError) as f:
    a=h.run(r,True);b=h.run(r,True);self.assertEqual(f.call_count,1);self.assertGreater(a['dailyPauseUntil'],0);self.assertEqual(a['dailyPauseUntil'],b['dailyPauseUntil'])
 def test_disabled(self):
  with tempfile.TemporaryDirectory() as d:
   r=Path(d);h.write(r/'config/historical_targets.json',{'targets':[{'id':'a','company':'njpw','date':'2000-01-01','title':'Test Event'}]});h.write(r/'config/historical_collector.json',{'dailymotionProfiles':['braunnnie'],'enabled':False});
   with patch.object(h,'daily') as f:
    a=h.run(r,True);f.assert_not_called();self.assertEqual(a['progress']['processed'],0);self.assertFalse(a['enabled'])
