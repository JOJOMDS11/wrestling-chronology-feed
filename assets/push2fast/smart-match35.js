import {eventName,stage,numericDates,eventCompanies} from './identity1940.js?v=20116';
const text=s=>String(s||'').replace(/\s+/g,' ').trim();
const roman=s=>{const v={I:1,V:5,X:10,L:50,C:100,D:500,M:1000};let n=0;for(let i=0;i<s.length;i++)n+=(v[s[i]]||0)<(v[s[i+1]]||0)?-v[s[i]]:v[s[i]];return n;};
const numbered=s=>text(s).replace(/\b(Wrestle Kingdom|WrestleMania|SummerSlam|Starrcade|SuperBrawl|Bound For Glory)\s+([IVXLCDM]+)\b/gi,(a,b,c)=>roman(c.toUpperCase())>0&&roman(c.toUpperCase())<100?b+' '+roman(c.toUpperCase()):a);
const dateRx=/\b(?:\d{4}[.\/-]\d{1,2}[.\/-]\d{1,2}|\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4})\b/g;
export const eventKey=s=>eventName(numbered(s).replace(dateRx,' ').replace(/\(\s*\)/g,'').replace(/\b(?:in|at)\s+(?:the\s+)?Tokyo Dome\s*$/i,'')).replace(/\b(?:in|at) tokyo dome$/,'').trim();
const yearOf=s=>text(s).match(/\b((?:19|20)\d{2})\b/)?.[1]||'';
const matchLike=s=>/\s+(?:vs\.?|versus)\s+/i.test(s);
const brands='WWE|WWF|WCW|ECW|TNA|ROH|NJPW|NXT|AEW|STARDOM|LUCHA UNDERGROUND';
const families='Wrestle Kingdom|WrestleMania|Full Gear|World Tag League|G1 Climax|Best of the Super Juniors|New Japan Cup|New Beginning(?: In [A-Za-z]+)?|Double or Nothing|All In|All Out|Revolution|Dynasty|Worlds End|Forbidden Door|Grand Slam|Final Power Hall|Royal Rumble|Survivor Series|SummerSlam|Backlash|Starrcade|SuperBrawl|Bound For Glory|Slammiversary|Dynamite|Collision|SmackDown|RAW';
const eventPattern=new RegExp('(?:\\b(?:'+brands+')\\s+)?\\b(?:'+families+')(?:\\s+(?:[IVXLCDM]+|\\d{1,4}))?(?:\\s+(?:19|20)\\d{2})?(?:\\s*[-–—]?\\s*(?:Night|Day|Round)\\s+\\d+)?(?:\\s+In Tokyo Dome)?\\b','gi');
function cleanLabel(s){return text(s.replace(/\(c\)/gi,'').replace(/\s+[-–—]\s+(?:Six Man Tag Team Match|World Tag League.*|.*(?:Championship|Match))\s*$/i,'').replace(/\s+(?:Texas Deathmatch For The|(?:AEW|IWGP|WWE|NJPW|TNA|ROH)\s+(?:World\s+)?(?:National|Trios|Tag Team|Heavyweight|Women's|International|Continental|World)\s+Championships?).*$/i,'').replace(/\s+vs\.?\s+/gi,' vs ').replace(/^[\s:–—-]+|[\s:–—-]+$/g,''));}
export function candidateHints(c={},event=null,codes=[]){
 const raw=text(c.title||c.label),given=text(c.eventTitle||c.showTitle||c.target?.title),withoutDate=text(raw.replace(dateRx,' ').replace(/\(\s*\)/g,''));
 const tail=withoutDate.match(/\s*\(([^()]+)\)\s*$/)?.[1]||'';
 const colon=withoutDate.match(/:\s*((?:NJPW|AEW|WWE|WCW|ECW|TNA|ROH|NXT|STARDOM)\b.*)$/i)?.[1]||'';
 const mentions=[...withoutDate.matchAll(eventPattern)].map(x=>x[0]);
 const plausible=tail&&!matchLike(tail)&&(mentions.some(x=>tail.toLowerCase().includes(x.toLowerCase()))||eventCompanies(tail,codes).length);
 const anchored=mentions.filter(x=>new RegExp('^(?:'+brands+')\\b','i').test(x));
 const best=anchored.length?anchored[anchored.length-1]:mentions[mentions.length-1];
 const title=text(event?.title||given||colon||(plausible?tail:best));
 let label=text(c.label||raw);if(!c.editable&&(!c.label||text(c.label)===raw)){if(colon)label=withoutDate.slice(0,withoutDate.lastIndexOf(colon)).replace(/:\s*$/,'');else if(plausible)label=withoutDate.slice(0,withoutDate.lastIndexOf('('+tail+')'));else if(best)label=withoutDate.replace(best,'');label=cleanLabel(label);if(!matchLike(label))label=text(c.label||raw);}
 const co=text(event?._company||event?.company||c.company||c.target?.company).toLowerCase();
 const inferred=eventCompanies(title||raw,codes);let company=codes.includes(co)?co:inferred.length===1?inferred[0]:'';
 if(!company){const prefix=text(title||raw).match(new RegExp('\\b('+brands+')\\b','i'))?.[1]?.toLowerCase();const alias=prefix==='wwf'?'wwe':prefix==='lucha underground'?'lucha':prefix;if(codes.includes(alias))company=alias;}
 const dates=numericDates(raw),explicit=event?.date||c.date||c.target?.date;
 return {title,label,company,date:/^\d{4}-\d{2}-\d{2}$/.test(explicit||'')?explicit:dates.length===1?dates[0]:'',dates,year:yearOf(title)||yearOf(raw),eventId:event?.id||c.eventId||c.targetId||c.target?.id||'',raw};
}
export function resolveCandidates(h,rows){
 const key=eventKey(h.title),requestedStage=stage(h.title),year=h.year||'';
 const filtered=rows.filter(r=>r.date&&(!h.company||(r._company||r.company)===h.company)&&(!h.date||r.date===h.date)&&(!h.date&&h.dates?.length? h.dates.includes(r.date):true)&&(!year||r.date.startsWith(year))&&!r.provisional);
 const id=String(h.eventId||'');if(id){const exact=filtered.filter(r=>r.id===id||((r._company||r.company)+'|'+r.id)===id);if(exact.length===1)return exact;}
 if(!key)return [];
 return filtered.filter(r=>{const k=eventKey(r.title);return k===key&&(!requestedStage||stage(r.title)===requestedStage);});
}
export function referenceCandidates(h,refs){return resolveCandidates(h,refs.filter(r=>r.official_url&&/^https:\/\//i.test(r.official_url)).map(r=>({...r,_company:r.company,_referenceOnly:true})));}
export function coverCandidates(raw){try{const u=new URL(raw);if(u.protocol!=='https:')return [];let id;if(['www.dailymotion.com','dailymotion.com','dai.ly','geo.dailymotion.com'].includes(u.hostname)){id=u.hostname==='geo.dailymotion.com'?u.searchParams.get('video'):u.pathname.split('/').filter(Boolean).pop();if(/^[a-z0-9]+$/i.test(id||''))return [{url:'https://www.dailymotion.com/thumbnail/video/'+id,label:'Miniatura do vídeo Dailymotion'}];}if(['youtube.com','www.youtube.com','youtu.be','www.youtube-nocookie.com'].includes(u.hostname)){id=u.searchParams.get('v')||u.pathname.split('/').filter(Boolean).pop();if(/^[\w-]{11}$/.test(id||''))return [{url:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg',label:'Miniatura do vídeo YouTube'}];}if(u.hostname==='archive.org'){id=u.pathname.split('/')[2];if(/^[\w.-]+$/.test(id||''))return [{url:'https://archive.org/services/img/'+id,label:'Imagem do item Internet Archive (confira se é da luta)'}];}}catch{}return [];}

// Candidate URL is evidence of the supplied metadata, never an independently verified official page.
export function candidateEventReference(c,h){
 if(!h.company||!h.title||!h.date||!h.raw)return '';
 const dates=numericDates(h.raw);if(dates.length!==1||dates[0]!==h.date)return '';
 if(!eventKey(h.title)||!eventKey(h.raw).includes(eventKey(h.title)))return '';
 try{const u=new URL(c.url||'');if(u.protocol!=='https:'||u.username||u.password||u.port)return '';
 if(u.hostname==='geo.dailymotion.com'){const id=u.searchParams.get('video');return /^[a-z0-9]+$/i.test(id||'')?'https://www.dailymotion.com/video/'+id:'';}
 if(['www.dailymotion.com','dailymotion.com'].includes(u.hostname)&&/^\/video\/[a-z0-9]+\/?$/i.test(u.pathname))return u.origin+u.pathname;
 if(u.hostname==='dai.ly'&&/^\/[a-z0-9]+\/?$/i.test(u.pathname))return u.origin+u.pathname;
 if(u.hostname==='archive.org'&&/^\/(?:details|download)\/[\w.-]+(?:\/|$)/.test(u.pathname))return 'https://archive.org/details/'+u.pathname.split('/')[2];
 if(['www.youtube.com','youtube.com','youtu.be'].includes(u.hostname)){const id=u.hostname==='youtu.be'?u.pathname.slice(1):u.searchParams.get('v');return /^[\w-]{11}$/.test(id||'')?'https://www.youtube.com/watch?v='+id:'';}
 }catch{}return '';
}
