import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeCagematchTop100, selectCagematchTop100Candidates, prepareCagematchEventApprovals, syncCagematchEventThenSave, loadCagematchTop100SavedIds, rememberCagematchTop100Saved, filterPreviouslySavedCagematchEvents, seedPreviouslySavedPageFourBatch, loadCagematchTop100Missing, saveCagematchTop100Missing, CAGEMATCH_MIN_EVENT_VOTES } from '../assets/push2fast/cagematch-top100.js';
import { normalizeCardCandidateMatches, parseWikipediaCardPaste, parseCagematchCardPaste, parseCagematchRatingPaste, matchCagematchRatingsToCard } from '../assets/push2fast/card-admin-rc5.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('CAGEMATCH export accepts statistics pages with 1–100 records and normalizes their dates', () => {
  const records = Array.from({length:10},(_,i)=>({
    cagematchEventId:String(1000+i),title:'PPV Event '+i,promotion:'WWE',
    date:'01.01.2025',rating:'8,25',votes:'1500'
  }));
  records.push({...records[0],title:'duplicate'});
  const normalized = normalizeCagematchTop100({source:'CAGEMATCH',records});
  assert.equal(normalized.length,10);
  assert.equal(normalized[0].date,'01.01.2025');
  assert.equal(normalized[0].rating,8.25);
  assert.equal(normalized[0].sourceUrl,'https://www.cagematch.net/?id=1&nr=1000');
});

test('CAGEMATCH statistics export accepts a single valid record from a short category page', () => {
  const normalized = normalizeCagematchTop100({
    source:'CAGEMATCH',
    list:'Wrestlers',
    pageUrl:'https://www.cagematch.net/?id=1&view=statistics&page=10',
    records:[{
      cagematchEventId:'161446',title:'Lucha Underground #3.20 - All Night Long',
      promotion:'Lucha Underground',date:'24.04.2016',rating:9.29,votes:54
    }]
  });
  assert.equal(normalized.length,1);
  assert.equal(normalized[0].cagematchEventId,'161446');
  assert.equal(normalized[0].rating,9.29);
});

test('Statistics from Lucha Underground are matched to the Lucha catalogue', () => {
  const records=[{
    cagematchEventId:'161446',title:'Lucha Underground #3.20 - All Night Long',
    promotion:'Lucha Underground',date:'24.04.2016',rating:9.29,votes:54
  }];
  const catalogue=[{
    id:'lucha:s03e20',company:'lucha',_company:'lucha',
    title:'Lucha Underground #3.20 - All Night Long',date:'2016-04-24'
  }];
  const result=selectCagematchTop100Candidates(records,catalogue,[],['lucha'],20);
  assert.deepEqual(result.events.map(item=>item.id),['lucha:s03e20']);
});

test('Top 100 matching searches the Library first and skips only existing CAGEMATCH event notes', () => {
  const records = [
    {cagematchEventId:'11',title:'Royal Rumble',promotion:'WWE',date:'31.01.2026',rating:8.2,votes:5000},
    {cagematchEventId:'12',title:'Royal Rumble',promotion:'WWE',date:'01.02.2025',rating:8.1,votes:4000},
    {cagematchEventId:'13',title:'WrestleMania 41',promotion:'WWE',date:'01.01.2025',rating:8.7,votes:3000}
  ];
  const catalogue = [
    {id:'rr26',company:'wwe',title:'Royal Rumble',date:'2026-01-31',kind:'ppv'},
    {id:'rr25',company:'wwe',title:'Royal Rumble',date:'2025-02-01',kind:'ppv'},
    {id:'wm41',company:'wwe',title:'WrestleMania 41',date:'2025-01-01',kind:'ppv'}
  ];
  const existing = [
    {event_id:'rr26',company:'wwe',title:'Royal Rumble',date:'2026-01-31',ratingType:'event',provider:'WON',stars:4.5,source:'https://example.com/won'},
    {event_id:'rr25',company:'wwe',title:'Royal Rumble',date:'2025-02-01',ratingType:'event',provider:'CAGEMATCH',cage:8.1,cageSource:'https://www.cagematch.net/?id=1&nr=12',cagematchEventId:'12'}
  ];
  const result = selectCagematchTop100Candidates(records,catalogue,existing,['wwe'],20);
  assert.deepEqual(result.events.map(item=>item.id),['rr26','wm41']);
  assert.equal(result.alreadyRated,1);
  assert.equal(result.notInCatalog,0);
  assert.equal(result.ambiguous,0);
});

test('Top 100 skips an event that already carries a saved event-level CAGEMATCH rating', () => {
  const records = [{cagematchEventId:'91',title:'Bound for Glory',promotion:'TNA',date:'11.10.2025',rating:8.4,votes:900}];
  const catalogue = [{
    id:'bfg-25',company:'tna',title:'Bound for Glory',date:'2025-10-11',kind:'ppv',
    cage:{score:8.4,reference:'https://www.cagematch.net/?id=1&nr=91'}
  }];
  const result = selectCagematchTop100Candidates(records,catalogue,[],['tna'],20);
  assert.deepEqual(result.events,[]);
  assert.equal(result.alreadyRated,1);
});

test('Top 100 resolves NXT-labelled events to the NXT sub-catalogue even when CAGEMATCH credits WWE', () => {
  const records = [{cagematchEventId:'77',title:'NXT TakeOver Toronto',promotion:'World Wrestling Entertainment',date:'01.01.2025',rating:8.4,votes:900}];
  const catalogue = [{id:'nxt-1',company:'nxt',title:'NXT TakeOver Toronto',date:'2025-01-01',kind:'ppv'}];
  const result = selectCagematchTop100Candidates(records,catalogue,[],['wwe','nxt'],20);
  assert.deepEqual(result.events.map(item=>item.id),['nxt-1']);
});

test('Top 100 batches cap each round at 20 and report all remaining candidates', () => {
  const records = Array.from({length:25},(_,i)=>({
    cagematchEventId:String(2000+i),title:'Event '+i,promotion:'WWE',
    date:'01.01.2025',rating:8,votes:100
  }));
  const catalogue = records.map((record,i)=>({
    id:'event-'+i,company:'wwe',title:record.title,date:'2025-01-01',kind:'ppv'
  }));
  const result = selectCagematchTop100Candidates(records,catalogue,[],['wwe'],20);
  assert.equal(result.events.length,20);
  assert.equal(result.eligibleTotal,25);
});

test('Top 100 uses canonical company|event IDs when selecting catalog records', () => {
  const records = [{cagematchEventId:'901',title:'Wrestle Kingdom 9',promotion:'NJPW',date:'04.01.2015',rating:9.66,votes:283}];
  const catalogue = [{id:'wk9',company:'njpw',_company:'njpw',title:'Wrestle Kingdom 9',date:'2015-01-04',kind:'ppv'}];
  const result = selectCagematchTop100Candidates(records,catalogue,[],['njpw'],20,row=>row._company+'|'+row.id);
  assert.deepEqual(result.events.map(item=>item.id),['njpw|wk9']);
});

test('CAGEMATCH event note syncs the canonical event before saving its general rating', async () => {
  const calls=[];
  const event={id:'rr26',_company:'wwe',company:'wwe',title:'Royal Rumble',date:'2026-01-31'};
  const R={
    watchId:row=>row._company+'|'+row.id,
    jcMeta:row=>({id:'wwe|rr26',title:row.title,company:row._company,date:row.date,kind:'ppv'}),
    jcCall:async(action,payload)=>{calls.push({action,payload});return {accepted:1};},
    jojoAccount:async(action,payload)=>{calls.push({action,payload});return {saved:true};}
  };
  const item={score:8.9,votes:4200,cagematchEventId:'12345',sourceUrl:'https://www.cagematch.net/?id=1&nr=12345'};
  await syncCagematchEventThenSave(R,event,item);
  assert.deepEqual(calls.map(call=>call.action),['sync','community_sync1928_event_cage_set']);
  assert.deepEqual(calls[0].payload.events[0],{
    id:'wwe|rr26',title:'Royal Rumble',company:'wwe',date:'2026-01-31',kind:'ppv'
  });
  assert.equal(calls[1].payload.id,'wwe|rr26');
  assert.equal(calls[1].payload.score,8.9);
  assert.equal(calls[1].payload.reference,item.sourceUrl);
  assert.equal(calls[1].payload.votes,4200);
});

test('Top 100 event approvals accept event-level CAGEMATCH URLs and reject fight-only/mismatched URLs', () => {
  const approved = prepareCagematchEventApprovals([
    {event_id:'library-1',company:'wwe',date:'2025-01-01',title:'Royal Rumble',score:8.9,votes:1200,
     cagematchEventId:'12345',sourceUrl:'https://www.cagematch.net/?id=1&nr=12345'},
    {event_id:'library-2',company:'wwe',date:'2025-01-02',title:'Wrong source',score:8.1,votes:50,
     cagematchEventId:'22222',sourceUrl:'https://www.cagematch.net/?id=111&nr=22222'},
    {event_id:'library-3',company:'wwe',date:'2025-01-03',title:'Mismatched id',score:8.1,votes:50,
     cagematchEventId:'33333',sourceUrl:'https://www.cagematch.net/?id=1&nr=99999'}
  ]);
  assert.equal(approved.length,1);
  assert.equal(approved[0].event_id,'library-1');
  assert.equal(approved[0].score,8.9);
  assert.equal(approved[0].votes,1200);
  assert.equal(approved[0].sourceUrl,'https://www.cagematch.net/?id=1&nr=12345');
});

test('Top 100 persists saved CAGEMATCH IDs by list name across repeated uploads', () => {
  const values = new Map();
  const storage = {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); }
  };
  const list = 'Top 100 - only Pay Per Views';
  assert.deepEqual([...loadCagematchTop100SavedIds(list,storage)],[]);
  assert.equal(rememberCagematchTop100Saved(list,{
    cagematchEventId:'401915',event_id:'aew|allin25',company:'aew',
    date:'2025-07-12',title:'All In',score:9.11,votes:693
  },storage),true);
  assert.deepEqual([...loadCagematchTop100SavedIds(list,storage)],['401915']);
  assert.deepEqual([...loadCagematchTop100SavedIds('Different CAGEMATCH list',storage)],[]);
});

test('Top 100 page 4 resumes after the 20 shows already confirmed in the previous run', () => {
  const values = new Map();
  const storage = {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); }
  };
  const ids = ['97751','120240','2196','66471','381208','458185','85354','369565','2390','356443',
    '392376','97756','49360','440700','2850','401915','374482','2326','2341','374493'];
  const records = ids.map((id,index)=>({
    cagematchEventId:id,title:'Previously saved show '+index,promotion:'WWE',
    date:'01.01.2000',rating:9,votes:100
  }));
  const saved = seedPreviouslySavedPageFourBatch({
    source:'CAGEMATCH',list:'Top 100 - only Pay Per Views',
    pageUrl:'https://www.cagematch.net/?id=1&view=statistics&page=4'
  },records,storage);
  assert.equal(saved.size,20);
  assert.ok(ids.every(id=>saved.has(id)));
});

test('Top 100 detects two All In shows as separate events by company, exact date and CAGEMATCH ID', () => {
  const records = [
    {cagematchEventId:'401915',title:'AEW All In Texas',promotion:'All Elite Wrestling',date:'12.07.2025',rating:9.11,votes:693},
    {cagematchEventId:'374482',title:'AEW All In London 2024',promotion:'All Elite Wrestling',date:'25.08.2024',rating:9.11,votes:720}
  ];
  const catalogue = [
    {id:'allin-texas',company:'aew',_company:'aew',title:'All In',date:'2025-07-12',kind:'ppv'},
    {id:'allin-london',company:'aew',_company:'aew',title:'All In',date:'2024-08-25',kind:'ppv'}
  ];
  const result = selectCagematchTop100Candidates(records,catalogue,[],['aew'],20,row=>row._company+'|'+row.id);
  assert.deepEqual(result.allEvents.map(item=>item.id),['aew|allin-texas','aew|allin-london']);
  assert.deepEqual(result.allEvents.map(item=>item.cagematchEventId),['401915','374482']);
  assert.deepEqual(result.allEvents.map(item=>item.date),['2025-07-12','2024-08-25']);
});

test('Top 100 checks Oracle event ratings and advances past the previous 20 saved shows', async () => {
  const values = new Map();
  const storage = {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); }
  };
  const candidates = Array.from({length:23},(_,i)=>({
    id:'wwe|event-'+(i+1),company:'wwe',title:'Event '+(i+1),date:'2025-01-01',
    cagematchEventId:String(5000+i)
  }));
  const R = {
    jcCall: async (action,{id}) => {
      assert.equal(action,'event');
      const index=Number(id.split('-').at(-1));
      if(index<=20)return {id,cage:{score:8.5,reference:'https://www.cagematch.net/?id=1&nr='+String(5000+index-1)}};
      throw new Error('Evento não sincronizado');
    }
  };
  const result = await filterPreviouslySavedCagematchEvents(R,candidates,'Top 100 - only Pay Per Views',new Set(),20,storage);
  assert.equal(result.remoteSaved,20);
  assert.deepEqual(result.events.map(item=>item.cagematchEventId),['5020','5021','5022']);
  assert.equal(loadCagematchTop100SavedIds('Top 100 - only Pay Per Views',storage).size,20);
});

test('Spoiler links skip the confirmation only for administrators', () => {
  const spoiler = read('../assets/push2fast/spoiler32.js');
  const core = read('../assets/push2fast/core.js');
  assert.match(spoiler,/installSpoilerGuard\(isAdmin=\(\)=>false\)/);
  assert.match(spoiler,/typeof isAdmin==='function'&&isAdmin\(\)/);
  assert.match(core,/installSpoilerGuard\(\(\)=>jojoIsAdmin\(\)\)/);
  assert.doesNotMatch(core,/^installSpoilerGuard\(\);/m);
});

test('Top 100 returns missing CAGEMATCH events with the full identity, rating, votes and source', () => {
  const records = [
    {cagematchEventId:'1001',title:'WWE SummerSlam 2013',promotion:'World Wrestling Entertainment',date:'18.08.2013',rating:8.73,votes:277,sourceUrl:'https://www.cagematch.net/?id=1&nr=1001'},
    {cagematchEventId:'1002',title:'WWE Backlash 2007',promotion:'World Wrestling Entertainment',date:'29.04.2007',rating:8.6,votes:209,sourceUrl:'https://www.cagematch.net/?id=1&nr=1002'}
  ];
  const catalogue = [{id:'ss13',company:'wwe',_company:'wwe',title:'SummerSlam',date:'2013-08-18',kind:'ppv'}];
  const result = selectCagematchTop100Candidates(records,catalogue,[],['wwe'],20);
  assert.equal(result.notInCatalog,1);
  assert.deepEqual(result.missingEvents.map(item=>item.cagematchEventId),['1002']);
  assert.deepEqual(result.missingEvents[0],{
    cagematchEventId:'1002',title:'WWE Backlash 2007',promotion:'World Wrestling Entertainment',
    company:'wwe',date:'2007-04-29',rating:8.6,votes:209,
    sourceUrl:'https://www.cagematch.net/?id=1&nr=1002',
    reason:'Nenhum evento da empresa nesta data no acervo'
  });
});

test('CAGEMATCH event imports use a 25-vote minimum while preserving low-vote records in the source data', () => {
  assert.equal(CAGEMATCH_MIN_EVENT_VOTES, 25);
  const records = [
    {cagematchEventId:'8001',title:'Low Vote Special',promotion:'WWE',date:'01.01.2025',rating:9.1,votes:8},
    {cagematchEventId:'8002',title:'Qualified Special',promotion:'WWE',date:'02.01.2025',rating:8.8,votes:25}
  ];
  const catalogue = [
    {id:'low',company:'wwe',_company:'wwe',title:'Low Vote Special',date:'2025-01-01',kind:'special'},
    {id:'qualified',company:'wwe',_company:'wwe',title:'Qualified Special',date:'2025-01-02',kind:'special'}
  ];
  const result = selectCagematchTop100Candidates(records,catalogue,[],['wwe'],20);
  assert.deepEqual(result.events.map(item=>item.id),['qualified']);
  assert.equal(result.lowVotes,1);
  assert.equal(result.scanned,2);
});

test('CAGEMATCH missing-event tabs accumulate records across separate statistics uploads', () => {
  const values = new Map();
  const storage = {getItem(key){return values.has(key)?values.get(key):null;},setItem(key,value){values.set(key,String(value));}};
  const list='Top 100 - 2010s';
  const first={cagematchEventId:'5001',title:'First absent',company:'njpw',date:'2010-01-01',rating:8.5,votes:100};
  const second={cagematchEventId:'5002',title:'Second absent',company:'aew',date:'2011-01-01',rating:8.4,votes:90};
  assert.equal(saveCagematchTop100Missing(list,[first],storage),true);
  assert.equal(saveCagematchTop100Missing(list,[second],storage),true);
  assert.deepEqual(loadCagematchTop100Missing(list,storage).map(item=>item.cagematchEventId),['5001','5002']);
});

test('Top 100 missing shows are saved and loaded under their own list tab', () => {
  const values = new Map();
  const storage = {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); }
  };
  const rows = [
    {cagematchEventId:'392',title:'Heat Wave',promotion:'ECW',company:'ecw',date:'1998-08-02',rating:8.95,votes:128,sourceUrl:'https://www.cagematch.net/?id=1&nr=392',reason:'Not found'}
  ];
  assert.equal(saveCagematchTop100Missing('Top 100 - only Pay Per Views',rows,storage),true);
  assert.deepEqual(loadCagematchTop100Missing('Top 100 - only Pay Per Views',storage),rows);
  assert.deepEqual(loadCagematchTop100Missing('Other list',storage),[]);
});

test('Card candidate normalization removes ranking scores after participants but preserves team names', () => {
  const raw='Divine Dominion (Lena Kross and Megan Bayne) vs. Sisters of Sin (Julia Hart and Skye Blue) · Tag team match';
  const scored='Darby Allin (2), Samoa Joe (2), Adam Copeland (2), Kazuchika Okada (1), Ricochet (1), Mike Bailey (0), and Konosuke Takeshita (0) vs. Will Ospreay (3) · Clockwork Carnage match';
  const normalized=normalizeCardCandidateMatches([{label:raw},{label:scored}]);
  assert.equal(normalized[0].label,raw);
  assert.equal(normalized[1].label,'Darby Allin, Samoa Joe, Adam Copeland, Kazuchika Okada, Ricochet, Mike Bailey, and Konosuke Takeshita vs. Will Ospreay · Clockwork Carnage match');
});

test('Card review has a pencil editor and publishes the edited canonical match payload', () => {
  const editor=read('../assets/push2fast/card-admin-rc5.js');
  const cards=read('../assets/push2fast/cards-admin-rc7.js');
  assert.match(editor,/button\('✎'/);
  assert.match(editor,/Nome da luta/);
  assert.match(editor,/Tipo \/ estipulação/);
  assert.match(editor,/const updated=\{\.\.\.matches\[index\],label:stripParticipantScoreMarkers/);
  assert.match(editor,/community_rc5_approve',\{\.\.\.draft,preview:data\.token,verified:true\}/);
  assert.match(editor,/normalizeCardCandidateMatches\(JSON\.parse\(input\.value\)\)/);
  assert.doesNotMatch(editor,/panel\.append\(E\(/);
  assert.match(cards,/normalizeRoyalRumbleMatches\(e,normalizeCardCandidateMatches\(d\.matches\|\|\[\]\)\)/);
});

test('Wikipedia copied result tables are converted to neutral editable card rows', () => {
  const pasted = [
    'No.\tResults\tStipulations\tTimes',
    '1\tKatsuyori Shibata defeated Tomohiro Ishii\tSingles match\t15:42',
    '2\tKota Ibushi vs. Hiroshi Tanahashi\tG1 Climax match\t18:20'
  ].join('\n');
  assert.deepEqual(parseWikipediaCardPaste(pasted), [
    {label:'Katsuyori Shibata vs. Tomohiro Ishii',stipulation:'Singles match'},
    {label:'Kota Ibushi vs. Hiroshi Tanahashi',stipulation:'G1 Climax match'}
  ]);
});

test('Wikipedia copied numbered match lists are converted and duplicate lines removed', () => {
  const pasted = [
    '1. Katsuyori Shibata vs. Tomohiro Ishii — Singles match',
    '2. Hiroshi Tanahashi defeated Kazuchika Okada',
    '3. Katsuyori Shibata vs. Tomohiro Ishii — Singles match'
  ].join('\n');
  const rows = parseWikipediaCardPaste(pasted);
  assert.equal(rows.length,2);
  assert.equal(rows[0].label,'Katsuyori Shibata vs. Tomohiro Ishii — Singles match');
  assert.equal(rows[1].label,'Hiroshi Tanahashi vs. Kazuchika Okada');
});

test('Wikipedia fallback provides the article link, paste converter and raw JSON editor', () => {
  const editor = read('../assets/push2fast/card-admin-rc5.js');
  assert.match(editor,/showWikipediaCardFallback\(rows\)/);
  assert.match(editor,/Pesquisar este evento na Wikipedia/);
  assert.match(editor,/Texto copiado da tabela ou lista de lutas/);
  assert.match(editor,/Converter para JSON editável/);
  assert.match(editor,/1\. Card original — cole sem resultados/);
  assert.match(editor,/Converter o card \(sem resultados\)/);
  assert.match(editor,/parseWikipediaCardPaste\(pasteInput\.value,pasteClipboardHtml\)/);
  assert.match(editor,/parseWikipediaCardPaste\(pasted\.value,clipboardHtml\)/);
  assert.match(editor,/input\.value=JSON\.stringify/);
  assert.match(editor,/inlineEditor=el\('section'/);
  assert.match(editor,/Importação manual assistida/);
});

test('CAGEMATCH Matchguide paste keeps ratings and source links without retaining fight duration', () => {
  const pasted = [
    '**Matchguide Rating: 5.38 based on 25 votes.** [source](https://www.cagematch.net/?id=111\\&nr=28218)',
    '**G1 Climax 2013 Block B Match**',
    '[Toru Yano](https://www.cagematch.net/?id=2\\&nr=1298) [2] defeats [Yujiro Takahashi](https://www.cagematch.net/?id=2\\&nr=1621) [6] (7:04)',
    ':::: **Matchguide Rating: 6.60 based on 47 votes.** [source](https://www.cagematch.net/?id=111\\&nr=5721) :: **WON: \\*\\*\\*1/2 ::::**',
    '**G1 Climax 2013 Block B Match**',
    '[Karl Anderson](https://www.cagematch.net/?id=2\\&nr=2571) [6] defeats [Hiroyoshi Tenzan](https://www.cagematch.net/?id=2\\&nr=671) [2] (9:55)',
    '**Matchguide Rating: 6.24 based on 45 votes.** [source](https://www.cagematch.net/?id=111\\&nr=5722)',
    '**G1 Climax 2013 Block B Match**',
    '[Shelton Benjamin](https://www.cagematch.net/?id=2\\&nr=823) [4] defeats [Yuji Nagata](https://www.cagematch.net/?id=2\\&nr=952) [4] (8:17)'
  ].join('\n::::\n');
  const rows = parseWikipediaCardPaste(pasted);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].label, 'Toru Yano vs. Yujiro Takahashi');
  assert.equal(rows[0].stipulation, 'G1 Climax 2013 Block B Match');
  assert.equal(rows[0].duration, undefined);
  assert.equal(rows[0].cage, 5.38);
  assert.equal(rows[0].cageVotes, 25);
  assert.equal(rows[0].cageSource, 'https://www.cagematch.net/?id=111&nr=28218');
  assert.equal(rows[1].cage, 6.6);
  assert.equal(rows[1].cageVotes, 47);
  assert.equal(rows[1].stars, 3.5);
  assert.equal(rows[1].source, 'https://www.cagematch.net/?id=111&nr=5721');
  assert.equal(rows[2].cage, 6.24);
  assert.equal(rows[2].cageVotes, 45);
});

test('manual CAGEMATCH card import uses approval as confirmation without asking for a checkbox or match count', () => {
  const editor = read('../assets/push2fast/card-admin-rc5.js');
  assert.doesNotMatch(editor, /Conferi que a fonte contém o card integral/);
  assert.doesNotMatch(editor, /Total de lutas confirmado pela fonte/);
  assert.match(editor, /const draft=\{id:event\.id,source:sourceUrl,matches,complete:true,expected:matches\.length,\.\.\.\(isNotesOnly/);
  assert.match(editor, /Salvar card/);
  assert.match(editor, /Salvar somente as notas/);
  assert.match(editor, /community_rc5_approve/);
  assert.doesNotMatch(editor, /Fonte HTTPS conferida|durationLabel|Duração /);
  assert.match(editor, /selectedSource\(parsedMatches\)/);
  assert.match(editor, /pasteInput\?\.value/);
  assert.match(editor, /match\.cageSource=sourceUrl/);
  assert.match(editor, /match\.source=match\.cageSource\|\|sourceUrl/);
  assert.match(editor, /const \{duration,...rest\}=item/);
});

test('Royal Rumble curator hides participant rows and keeps the approval flow explicit', () => {
  const cards = read('../assets/push2fast/cards-admin-rc7.js');
  const editor = read('../assets/push2fast/card-admin-rc5.js');
  assert.match(cards,/normalizeRoyalRumbleMatches/);
  assert.match(cards,/B\('Revisar card'/);
  assert.match(cards,/mountCardAdmin\(R,inspector/);
  assert.match(cards,/quickReview:true/);
  assert.doesNotMatch(cards,/showModal\(|document\.body\.append\(dialog/);
  assert.match(cards,/card-admin-rc5\.js\?v=20261208cardnotesbutton1/);
  assert.match(cards,/initialMatches:matches,initialSource:d\.source,rumbleMode:isRumble/);
  assert.match(cards,/nomes de participantes e linhas com spoilers foram ocultados/);
  assert.match(cards,/Detalhes de participantes ocultados para evitar spoilers da Royal Rumble/);
  assert.match(cards,/Men's Royal Rumble Match \(30-Man\)/);
  assert.match(cards,/Women's Royal Rumble Match \(30-Woman\)/);
  assert.match(cards,/if\(e\.status==='review'\)type\.append\(B\('Conferir'/);
  assert.match(editor,/rumbleMode=false/);
  assert.match(editor,/quickReview=false/);
  assert.match(editor,/Confirmar e salvar card/);
  assert.match(editor,/if\(rumbleMode\)/);
  assert.match(editor,/detalhes ocultos para evitar spoilers/i);
  assert.match(editor,/Detalhes de participantes ocultados para evitar spoilers da Royal Rumble/);
});


test('event card view keeps only note lookup and date correction; management actions stay in manager tab', () => {
  const community = read('../assets/push2fast/community.js');
  const editor = read('../assets/push2fast/card-admin-rc5.js');
  const view = community.slice(community.indexOf('function jcShowEvent'), community.indexOf('function jcEditCard'));
  assert.ok(view.includes('Buscar notas das lutas (WON + CAGEMATCH)'));
  assert.ok(view.includes('Corrigir data do evento'));
  assert.ok(view.includes('Gerenciar card'));
  assert.equal(view.includes('Atualizar card / notas'), false);
  assert.equal(view.includes('Registrar nota geral CAGEMATCH'), false);
  assert.ok(view.includes("switchView('admin')"));
  for (const label of [
    'Buscar notas das lutas (WON + CAGEMATCH)',
    'Buscar card',
    'Buscar nota do show (CAGEMATCH)',
    'Consultar card e notas locais',
    'Editar card existente',
    'Procurar vídeos das lutas no Garimpo',
    'Importação manual assistida'
  ]) assert.ok(editor.includes(label), 'missing manager action: ' + label);
});

test('manual preview resolves source from event CAGEMATCH metadata or pasted HTTPS links', () => {
  const editor = read('../assets/push2fast/card-admin-rc5.js');
  assert.ok(editor.includes('event.cage?.reference'));
  assert.ok(editor.includes('event.official_url'));
  assert.ok(editor.includes('R.JC?.meta?.official_url'));
  assert.ok(editor.includes('selectedSource(parsedMatches)'));
  assert.ok(editor.includes('clipboardLinks'));
  assert.ok(editor.includes('source:sourceUrl'));
});


test('CAGEMATCH first paste saves only the neutral card in its original order', () => {
  const pasted = [
    '**[TNA X-Division Title](https://www.cagematch.net/?id=5\\&nr=181) Ultimate X Match**',
    '[Kenny King](https://www.cagematch.net/?id=2\\&nr=2975\\&name=Kenny+King) (c) vs. [Chris Sabin](https://www.cagematch.net/?id=2\\&nr=266\\&name=Chris+Sabin) vs. [Suicide](https://www.cagematch.net/?id=2\\&nr=847\\&name=Suicide)',
    '**Singles Match**',
    '[Kurt Angle](https://www.cagematch.net/?id=2\\&nr=540\\&name=Kurt+Angle) vs. [AJ Styles](https://www.cagematch.net/?id=2\\&nr=801\\&name=AJ+Styles)'
  ].join('\n');
  const rows = parseCagematchCardPaste(pasted);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].label, 'Kenny King (c) vs. Chris Sabin vs. Suicide');
  assert.equal(rows[0].stipulation, 'TNA X-Division Title Ultimate X Match');
  assert.equal(rows[1].label, 'Kurt Angle vs. AJ Styles');
  for (const row of rows) {
    assert.equal(row.cage, undefined);
    assert.equal(row.stars, undefined);
    assert.equal(row.duration, undefined);
    assert.ok(Array.isArray(row._participantKeys));
    assert.equal(/defeats|defeated|TITLE CHANGE/i.test(row.label), false);
  }
});

test('CAGEMATCH second paste matches by wrestler IDs and updates ratings only, never winners or order', () => {
  const card = [
    '**[TNA X-Division Title](https://www.cagematch.net/?id=5\\&nr=181) Ultimate X Match**',
    '[Kenny King](https://www.cagematch.net/?id=2\\&nr=2975) (c) vs. [Chris Sabin](https://www.cagematch.net/?id=2\\&nr=266) vs. [Suicide](https://www.cagematch.net/?id=2\\&nr=847)'
  ].join('\n');
  const results = [
    ':::: [**Matchguide Rating: 6.89 based on 37 votes.**](https://www.cagematch.net/?id=111\\&nr=5599) :: **WON: \\*\\*\\*1/4 ::::**',
    '**[TNA X-Division Title](https://www.cagematch.net/?id=5\\&nr=181) Ultimate X Match**',
    '[Chris Sabin](https://www.cagematch.net/?id=2\\&nr=266) defeats [Kenny King](https://www.cagematch.net/?id=2\\&nr=2975) and [Suicide](https://www.cagematch.net/?id=2\\&nr=847) (13:38) - **TITLE CHANGE !!!**'
  ].join('\n');
  const cardRows = parseCagematchCardPaste(card);
  const ratingRows = parseCagematchRatingPaste(results);
  assert.equal(ratingRows.length, 1);
  assert.deepEqual(ratingRows[0]._participantKeys, cardRows[0]._participantKeys);
  const merged = matchCagematchRatingsToCard(cardRows, ratingRows);
  assert.equal(merged.matched, 1);
  assert.equal(merged.unmatched, 0);
  assert.equal(merged.matches[0].label, 'Kenny King (c) vs. Chris Sabin vs. Suicide');
  assert.equal(merged.matches[0].cage, 6.89);
  assert.equal(merged.matches[0].cageVotes, 37);
  assert.equal(merged.matches[0].stars, 3.25);
  assert.equal(/defeats|defeated|TITLE CHANGE|13:38/i.test(merged.matches[0].label), false);
});

test('ratings-only CAGEMATCH matching refuses ambiguous and unmatched fights instead of adding card rows', () => {
  const card = [{label:'A vs. B',_participantKeys:['2:1','2:2']}];
  const notes = [
    {label:'B defeats A',_participantKeys:['2:1','2:2'],cage:7.1},
    {label:'C defeats D',_participantKeys:['2:3','2:4'],cage:6.2}
  ];
  const result = matchCagematchRatingsToCard(card,notes);
  assert.equal(result.matches.length,1);
  assert.equal(result.matched,1);
  assert.equal(result.unmatched,1);
  assert.equal(result.matches[0].label,'A vs. B');
  assert.equal(result.matches[0].cage,7.1);
});

test('manual CAGEMATCH UI lets Apply Notes 2 update only an already-linked card', () => {
  const editor = read('../assets/push2fast/card-admin-rc5.js');
  assert.ok(editor.includes('1. Card original — cole sem resultados'));
  assert.ok(editor.includes('2. Aplicar notas ao card vinculado'));
  assert.ok(editor.includes('parseCagematchCardPaste(pasteInput.value,pasteClipboardHtml)'));
  assert.ok(editor.includes('parseCagematchRatingPaste(notePasteInput.value,notePasteClipboardHtml)'));
  assert.ok(editor.includes('matchCagematchRatingsToCard(linkedCardMatches,notes)'));
  assert.ok(editor.includes('Ainda não tem card vinculado a este evento'));
  assert.ok(editor.includes('ratingsOnly:true'));
  assert.ok(editor.includes('Salvar somente as notas'));
  assert.ok(editor.includes('Participantes, ordem e estrutura do card foram preservados'));
});


test('CAGEMATCH four-way result matches the saved four-team card despite winner-first order', () => {
  const card = [
    '**[TNA World Tag Team Title](https://www.cagematch.net/?id=5\\&nr=558) Four Way Elimination Match**',
    '[Chavo Guerrero](https://www.cagematch.net/?id=2\\&nr=895) & [Hernandez](https://www.cagematch.net/?id=2\\&nr=1084) (c) vs. [Austin Aries](https://www.cagematch.net/?id=2\\&nr=666) & [Bobby Roode](https://www.cagematch.net/?id=2\\&nr=880) vs. [Gunner](https://www.cagematch.net/?id=2\\&nr=5639) & [James Storm](https://www.cagematch.net/?id=2\\&nr=914) vs. [Bad Influence](https://www.cagematch.net/?id=28\\&nr=4692) ([Christopher Daniels](https://www.cagematch.net/?id=2\\&nr=452) & [Kazarian](https://www.cagematch.net/?id=2\\&nr=892))'
  ].join('\n');
  const result = [
    '**Matchguide Rating: 6.14 based on 34 votes.** [source](https://www.cagematch.net/?id=111\\&nr=5600)',
    '**TNA World Tag Team Title Four Way Elimination Match**',
    '[Gunner](https://www.cagematch.net/?id=2\\&nr=5639) & [James Storm](https://www.cagematch.net/?id=2\\&nr=914) defeat [Chavo Guerrero](https://www.cagematch.net/?id=2\\&nr=895) & [Hernandez](https://www.cagematch.net/?id=2\\&nr=1084) and [Bad Influence](https://www.cagematch.net/?id=28\\&nr=4692) ([Christopher Daniels](https://www.cagematch.net/?id=2\\&nr=452) & [Kazarian](https://www.cagematch.net/?id=2\\&nr=892)) and [Austin Aries](https://www.cagematch.net/?id=2\\&nr=666) & [Bobby Roode](https://www.cagematch.net/?id=2\\&nr=880) (16:42) - TITLE CHANGE'
  ].join('\n');
  const cardRows = parseCagematchCardPaste(card);
  const ratingRows = parseCagematchRatingPaste(result);
  assert.equal(cardRows.length,1);
  assert.equal(ratingRows.length,1);
  const merged = matchCagematchRatingsToCard(cardRows,ratingRows);
  assert.equal(merged.matched,1);
  assert.equal(merged.matches[0].label,cardRows[0].label);
  assert.equal(merged.matches[0].cage,6.14);
});


test('admin card candidate review opens manual paste and editable JSON before reconfirming', () => {
  const editor = read('../assets/push2fast/card-admin-rc5.js');
  assert.ok(editor.includes('Adicionar / colar card e transformar em JSON'));
  assert.ok(editor.includes('importBox.hidden=false;importBox.open=true;'));
  assert.ok(editor.includes('previewBtn.hidden=false;'));
  assert.match(editor,/if\(quickReview\)\{[\s\S]*?if\(!rumbleMode\)\{[\s\S]*?Adicionar \/ colar card e transformar em JSON/);
});


test('oversized AEW trios card labels keep every wrestler while removing only managers and champion flags', () => {
  const card = [
    'AEW World Trios Title Trios Roulette Royale Match',
    "Adam Page & Brodido (Bandido & Brody King) (c) vs. Swerve Strickland & The New Level (Austin Creed & Kofi) (w/Prince Nana) vs. Bang Bang Gang (Austin Gunn, Colten Gunn & Jay White) vs. The Conglomeration (Kyle O\'Reilly, Orange Cassidy & Roderick Strong) vs. Death Riders (Claudio Castagnoli, PAC & Wheeler Yuta) (w/Marina Shafir) vs. The Demand (Bishop Kaun, Ricochet & Toa Liona) vs. The Dogs (Clark Connors, David Finlay & Gabe Kidd)"
  ].join('\n');
  const rows = parseCagematchCardPaste(card);
  assert.equal(rows.length,1);
  assert.ok(rows[0].label.length<=400);
  assert.equal(rows[0].label.includes('(c)'),false);
  assert.equal(rows[0].label.includes('Prince Nana'),false);
  assert.equal(rows[0].label.includes('Marina Shafir'),false);
  for (const name of ["Adam Page","Bandido","Brody King","Swerve Strickland","Austin Creed","Kofi","Austin Gunn","Colten Gunn","Jay White","Kyle O'Reilly","Orange Cassidy","Roderick Strong","Claudio Castagnoli","PAC","Wheeler Yuta","Bishop Kaun","Ricochet","Toa Liona","Clark Connors","David Finlay","Gabe Kidd"]) {
    assert.ok(rows[0].label.includes(name), 'missing participant: '+name);
  }
  assert.equal(rows[0]._participantLabelCompacted,true);
  assert.equal(rows[0].stipulation,'AEW World Trios Title Trios Roulette Royale Match');
});

test('CAGEMATCH participant identity excludes managers from w/ annotations', () => {
  const card = [
    '**Trios Match**',
    '[Wrestler A](https://www.cagematch.net/?id=2\\&nr=1001) & [Wrestler B](https://www.cagematch.net/?id=2\\&nr=1002) vs. [Wrestler C](https://www.cagematch.net/?id=2\\&nr=1003) (w/[Manager X](https://www.cagematch.net/?id=2\\&nr=1999))'
  ].join('\n');
  const rows = parseCagematchCardPaste(card);
  assert.equal(rows.length,1);
  assert.deepEqual(rows[0]._participantKeys,['2:1001','2:1002','2:1003']);
  assert.equal(rows[0]._participantNames.includes('manager x'),false);
});


test('manual card importer exposes Apply Notes 2 and routes result paste into the notes field', () => {
  const editor = read('../assets/push2fast/card-admin-rc5.js');
  assert.ok(editor.includes("button('Aplicar notas 2'"));
  assert.match(editor,/notePasteInput\.value=pasteInput\.value/);
  assert.match(editor,/notesToggle\.textContent='Ocultar Etapa 2/);
  assert.match(editor,/importBox\.append\(pasteInput,pasteConvert,pasteStatus,notesToggle,notesBox/);
  assert.match(editor,/notesBox\.hidden=Boolean\(quickReview\)/);
  assert.match(editor,/linkedCardMatches=normalizeCardCandidateMatches\(cardMatches\)/);
});
