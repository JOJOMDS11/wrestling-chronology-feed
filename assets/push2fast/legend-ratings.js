// Curated public rating snapshots. No automated requests to CAGEMATCH.
// Scores and vote counts from the public Top Lists, consulted 2026-11-29.
const seed = [
 [8470,'roh','2017-05-12','ROH/NJPW War Of The Worlds 2017 - Tag 3','Jay White vs. Will Ospreay',4.5,8.62,139],
 [8034,'njpw','2017-01-04','Wrestle Kingdom 11','Kazuchika Okada vs. Kenny Omega',6,9.80,1683],
 [9450,'njpw','2018-06-09','Dominion 2018 in Osaka-jo Hall','Kazuchika Okada vs. Kenny Omega',7,9.78,1247],
 [8320,'njpw','2017-04-09','Sakura Genesis 2017','Katsuyori Shibata vs. Kazuchika Okada',5,9.77,1196],
 [66018,'njpw','2023-01-04','Wrestle Kingdom 17 — Night 1','Kenny Omega vs. Will Ospreay',6.25,9.73,1567],
 [23171,'nxt','2020-10-29','NXT UK #116','Ilja Dragunov vs. WALTER',5,9.69,1104],
 [1773,'tna','2005-09-11','Unbreakable 2005','AJ Styles vs. Christopher Daniels vs. Samoa Joe',5,9.67,1027],
 [91333,'aew','2024-04-21','Dynasty 2024','Bryan Danielson vs. Will Ospreay',6.5,9.66,1587],
 [3546,'wwe','2009-04-05','WrestleMania 25','Shawn Michaels vs. The Undertaker',4.75,9.63,1404],
 [1506,'roh','2005-10-01','Joe Vs. Kobashi','Kenta Kobashi vs. Samoa Joe',5,9.67,916],
 [114246,'stardom','2025-04-27','All-Star Grand Queendom 2025','Saya Kamitani vs. Tam Nakano',5.25,9.54,592],
 [114254,'stardom','2025-04-27','All-Star Grand Queendom 2025','Sayaka Kurara vs. Thekla',null,5.45,142],
 [7101,'stardom','2015-12-23','Year-End Climax 2015','Io Shirai vs. Meiko Satomura',null,9.55,270]
];
export const cageRows = seed.map(([nr,company,date,title,label,stars,cage,cageVotes])=>({id:'cage:'+nr,company,date,title,label,stars,cage,cageVotes,cageSource:'https://www.cagematch.net/?id=111&nr='+nr,cageChecked:'2026-11-29',source:stars==null?'':'https://www.cagematch.net/?id=111&nr='+nr,externalOnly:true}));
const norm=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const company=s=>({wwf:'wwe','world wrestling entertainment':'wwe','new japan pro wrestling':'njpw','world wonder ring stardom':'stardom','all elite wrestling':'aew','ring of honor':'roh'})[norm(s)]||norm(s);
const participantKey=s=>String(s||'').split(/\s+vs\.?\s+/i).map(norm).sort().join('|');
const titleKey=s=>norm(s).replace(/^(?:(?:wwe|wwf|njpw|aew|tna|roh|stardom|nxt|wcw|ecw) )+/,'').replace(/\b(?:tag|day|night|dia|noite) 0*(\d+)\b/g,'day $1').replace(/\b(19|20)\d{2}\b/g,'').replace(/\s+/g,' ').trim();
const cageRef=s=>{try{const u=new URL(s);return u.protocol==='https:'&&['www.cagematch.net','cagematch.net'].includes(u.hostname)&&u.searchParams.get('id')==='111'?u.searchParams.get('nr'):null}catch{return null}};
export function mergeRatings(existing, additions=cageRows){
 const out=(existing||[]).map(m=>({...m}));
 for(const c of additions){
  const hits=out.filter(m=>m.date===c.date&&participantKey(m.label)===participantKey(c.label)&&(company(m.company)===company(c.company)||(c.company==='nxt'&&company(m.company)==='wwe'&&/nxt uk/i.test(m.title))));
  const exact=hits.filter(m=>titleKey(m.title)===titleKey(c.title));
  const m=exact.length===1?exact[0]:null;
  if(m){if(c.eventReference)m.eventReference=c.eventReference;if(c.event_id&&!m.event_id)m.event_id=c.event_id;if(Number.isFinite(c.cage)&&(!cageRef(m.cageSource)||!cageRef(c.cageSource)||cageRef(m.cageSource)===cageRef(c.cageSource))&&(!m.cageImportedAt||(c.cageImportedAt||0)>=m.cageImportedAt))Object.assign(m,{cage:c.cage,cageVotes:c.cageVotes,cageSource:c.cageSource,cageChecked:c.cageChecked,cageImportedAt:c.cageImportedAt});if(!Number.isFinite(m.stars)&&Number.isFinite(c.stars)){m.stars=c.stars;m.source=c.source;}}
  else if(exact.length===0)out.push({...c}); // Ambiguity: do not attach to an arbitrary record.
 }
 return out;
}
export function filterRatings(rows,f={}){return rows.filter(m=>{
 const won=typeof m.stars==='number'&&m.stars>=4.5,cage=typeof m.cage==='number'&&m.cage>=8;
 if(!won&&!cage)return false;
 if(f.source==='won'&&!won||f.source==='cage'&&!cage||f.source==='both'&&(!won||!cage))return false;
 if(f.stars&&(!won||(f.starMode==='min'?m.stars<Number(f.stars):m.stars!==Number(f.stars))))return false;
 if(f.cageMin&&(!cage||m.cage<Number(f.cageMin)))return false;
 if(f.year&&!m.date.startsWith(f.year))return false;
 if(f.company&&!String(m.company).toLowerCase().split('/').map(x=>x.trim()).includes(f.company.toLowerCase()))return false;
 return true;
 });}
export function sortRatings(rows,sort){if(sort==='random'){const out=[...rows];for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;}const metric=(m)=>sort==='cage'?(m.cage??-1):sort==='combined'?(Number.isFinite(m.stars)&&Number.isFinite(m.cage)?(m.stars/5*10+m.cage)/2:-1):(m.stars??-1);return [...rows].sort((a,b)=>metric(b)-metric(a)||String(a.id).localeCompare(String(b.id)));}
