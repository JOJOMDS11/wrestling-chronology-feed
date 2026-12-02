import {eventName,stage,numericDates,eventCompanies} from './identity1940.js?v=20116';
const text=s=>String(s||'').replace(/\s+/g,' ').trim();
const roman=s=>{const v={I:1,V:5,X:10,L:50,C:100};let n=0;for(let i=0;i<s.length;i++)n+=(v[s[i]]||0)<(v[s[i+1]]||0)?-v[s[i]]:v[s[i]];return n;};
const numbered=s=>text(s).replace(/\b(Wrestle Kingdom|WrestleMania|SummerSlam|Starrcade|SuperBrawl|Bound For Glory)\s+([IVXLCDM]+)\b/gi,(a,b,c)=>/^[IVXLCDM]+$/.test(c)&&roman(c)>0&&roman(c)<100?b+' '+roman(c):a);
export const eventKey=s=>eventName(numbered(s).replace(/\b(?:\d{4}[.\/-]\d{1,2}[.\/-]\d{1,2}|\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4})\b/g,' ').replace(/\(\s*\)/g,'').trim().replace(/\b(?:in|at)\s+(?:the\s+)?Tokyo Dome\s*$/i,'')).replace(/\b(?:in|at) tokyo dome$/,'').trim();
const yearOf=s=>text(s).match(/\b((?:19|20)\d{2})\b/)?.[1]||'';
const matchLike=s=>/\s+(?:vs\.?|versus)\s+/i.test(s);
export function candidateHints(c={},event=null,codes=[]){
 const raw=text(c.title||c.label),given=text(c.eventTitle||c.showTitle||c.target?.title),tail=raw.match(/\s*\(([^()]+)\)\s*$/)?.[1]||'';
 const plausible=tail&&!matchLike(tail)&&(/\b(?:Wrestle Kingdom|WrestleMania|Tokyo Dome|Grand Slam|Double or Nothing|Collision|Dynamite|RAW|SmackDown|NXT|PPV|G1 Climax|New Beginning|Final Power Hall|STARDOM|Survivor Series|SummerSlam|Royal Rumble)\b/i.test(tail)||eventCompanies(tail,codes).length>0||yearOf(tail)&&/[a-z]{3}/i.test(tail));
 const colon=raw.match(/\s+-\s+[^:]+(?:Match|Championship)\s*:\s*(.+)$/i)?.[1]||'';
 const title=text(event?.title||given||(plausible?tail:colon));
 let label=text(c.label||raw);if(!c.editable&&plausible&&label.endsWith('('+tail+')'))label=text(label.slice(0,-tail.length-2));
 if(!c.editable&&colon&&label===raw)label=text(raw.split(/\s+-\s+/)[0]);
 const co=text(event?._company||event?.company||c.company||c.target?.company).toLowerCase();
 const inferred=eventCompanies(title||raw,codes);let company=codes.includes(co)?co:inferred.length===1?inferred[0]:'';
 if(!company){const prefix=text(title||raw).match(/^(WWE|WWF|WCW|ECW|TNA|ROH|NJPW|NXT|AEW|STARDOM|LUCHA UNDERGROUND)\b/i)?.[1]?.toLowerCase();const alias=prefix==='wwf'?'wwe':prefix==='lucha underground'?'lucha':prefix;if(codes.includes(alias))company=alias;}
 const dates=numericDates(raw),explicit=event?.date||c.date||c.target?.date;
 return {title,label,company,date:/^\d{4}-\d{2}-\d{2}$/.test(explicit||'')?explicit:dates.length===1?dates[0]:'',year:yearOf(title)||yearOf(raw),eventId:event?.id||c.eventId||c.targetId||c.target?.id||'',raw};
}
export function resolveCandidates(h,rows){
 const key=eventKey(h.title),requestedStage=stage(h.title),year=h.year||'';
 const filtered=rows.filter(r=>r.date&&(!h.company||(r._company||r.company)===h.company)&&(!h.date||r.date===h.date)&&(!year||r.date.startsWith(year)));
 const id=String(h.eventId||'');if(id){const exact=filtered.filter(r=>r.id===id||((r._company||r.company)+'|'+r.id)===id);if(exact.length===1)return exact;}
 if(!key)return [];
 const hits=filtered.filter(r=>{const k=eventKey(r.title);return k===key&&(!requestedStage||stage(r.title)===requestedStage);});
 // A missing night may produce several candidates. Never select a night by ranking.
 return hits;
}
