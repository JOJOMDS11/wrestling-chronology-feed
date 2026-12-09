import {linkGroup,searchOptions} from './free-search.js?v=2026120238';
import {searchCardNotes,bindShowSearch} from './web-notes-rc112.js?v=2026120242';
import {requestCage,cageJobText,watchCageJob} from './cage2001.js?v=20261201auth17';

const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
const button=(label,click)=>{const b=el('button',label,'act secondary');b.type='button';b.onclick=click;return b;};
const field=(root,label,tag='input')=>{const l=el('label',label,'jc-field'),n=el(tag);l.append(n);root.append(l);return n;};
export function stripParticipantScoreMarkers(value){
 return String(value??'').replace(/[\u200b-\u200d\ufeff\u00a0]/g,' ')
  .replace(/\s+\(\d+\)(?=\s*(?:,|&|·|\bvs\.?\b|\band\b|$))/gi,'')
  .replace(/\s{2,}/g,' ').trim();
}

// Keep oversized multi-team labels within the preview field budget by removing
// only non-participant annotations; wrestlers, teams and roster names stay intact.
export function normalizeLongCardParticipantLabel(value){
 const original=stripParticipantScoreMarkers(value);
 if(original.length<=400)return {label:original,compacted:false};
 const label=stripParticipantScoreMarkers(original
  .replace(/\s*\(w\/[^)]*\)/gi,'')
  .replace(/\s+\(c\)(?=\s|$)/gi,'')
  .replace(/\s{2,}/g,' ')
  .trim());
 return {label,compacted:label!==original};
}
export function normalizeCardCandidateMatches(matches){
 return (Array.isArray(matches)?matches:[]).filter(item=>item&&typeof item==='object').map(item=>{
  const {duration,...rest}=item;
  return {...rest,label:stripParticipantScoreMarkers(item.label),
   ...(item.stipulation!==undefined?{stipulation:stripParticipantScoreMarkers(item.stipulation)}:{})};
 });
}


const wikiClean=value=>String(value??'').replace(/[\u200b-\u200d\ufeff\u00a0]/g,' ')
 .replace(/\[\s*\d+\s*\]/g,'').replace(/\[\s*[a-z]\s*\]/gi,'')
 .replace(/\s+/g,' ').trim();
const wikiResultToMatch=value=>wikiClean(value)
 .replace(/\s+(?:defeated|defeats?|def\.|beat|beats|won against)\s+/i,' vs. ')
 .replace(/\s+versus\s+/i,' vs. ')
 .replace(/\s{2,}/g,' ').trim();
const wikiMatchLike=value=>/\b(?:vs\.?|versus|defeated|defeats?|beat|beats)\b|\bdef\.(?=\s)/i.test(value)||
 /\b(?:royal rumble|battle royal|battle royale|triple threat|fatal four|four[- ]way|six[- ]man|eight[- ]man|ladder match|steel cage|hell in a cell|elimination chamber|money in the bank|tag team match|singles match|tornado tag|iron man match|gauntlet match|casket match|last man standing|tables match|tlc match)\b/i.test(value);
function wikiHeaderIndexes(headers){
 const cleanHeaders=headers.map(value=>wikiClean(value).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim());
 let match=cleanHeaders.findIndex(value=>/\b(matches?|bouts?|fights?|lutas?|combates?)\b/.test(value));
 let result=false;
 if(match<0){match=cleanHeaders.findIndex(value=>/\b(results?)\b/.test(value));result=match>=0;}
 const stipulation=cleanHeaders.findIndex(value=>/\b(stipulations?|match type|type|format)\b/.test(value));
 return {match,stipulation,result};
}
function wikiRowsToMatches(headers,rows){
 const indexes=wikiHeaderIndexes(headers);
 if(indexes.match<0)return [];
 const out=[];
 for(const row of rows){
  const cells=Array.isArray(row)?row:[];
  const label=wikiClean(cells[indexes.match]||'');
  if(!label||/^(?:match|matches|results?|stipulations?|time|times|date|winner)$/i.test(label))continue;
  if(!wikiMatchLike(label))continue;
  const stipulation=indexes.stipulation>=0?wikiClean(cells[indexes.stipulation]||''):'';
  const cleanLabel=indexes.result?wikiResultToMatch(label):label;
  if(!cleanLabel)continue;
  out.push({label:cleanLabel,...(stipulation?{stipulation}:{})});
 }
 return out;
}
function wikiParseHtmlTables(html){
 if(!html||typeof DOMParser!=='function')return [];
 try{
  const doc=new DOMParser().parseFromString(String(html),'text/html');
  for(const table of doc.querySelectorAll('table')){
   const rows=[...table.rows].map(row=>[...row.cells].map(cell=>wikiClean(cell.textContent)));
   if(!rows.length)continue;
   let headerIndex=rows.findIndex((row,index)=>[...table.rows[index].cells].some(cell=>cell.tagName==='TH')&&wikiHeaderIndexes(row).match>=0);
   if(headerIndex<0)continue;
   const matches=wikiRowsToMatches(rows[headerIndex],rows.slice(headerIndex+1));
   if(matches.length)return matches;
  }
 }catch{}
 return [];
}

function wikiMarkdownPlain(value){
 return String(value??'').replace(/\\\*/g,'*').replace(/\*\*(?=[A-Za-z])/g,'').replace(/(?<=[A-Za-z0-9.:])\*\*/g,'');
}
function wikiClipboardTextWithLinks(html){
 if(!html)return '';
 if(typeof DOMParser==='function'){
  try{
   const doc=new DOMParser().parseFromString(String(html),'text/html');
   for(const anchor of doc.querySelectorAll('a[href]')){
    const href=anchor.href||anchor.getAttribute('href')||'',label=String(anchor.textContent||'').trim();
    anchor.replaceWith(doc.createTextNode(label&&href?' ['+label+']('+href+') ':label+' '));
   }
   return String(doc.body.innerText||doc.body.textContent||'').trim();
  }catch{}
 }
 // Clipboard fallback preserves exact fight links in Node and plain-text environments.
 return String(html)
  .replace(/<a\b[^>]*href=(["'])(.*?)\1[^>]*>([\s\S]*?)<\/a>/gi,(_all,_quote,href,label)=>{
   const text=String(label).replace(/<[^>]+>/g,'').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').trim();
   const url=String(href).replace(/&amp;/gi,'&').replace(/&quot;/gi,'"');
   return text&&url?' ['+text+']('+url+') ':' '+text+' ';
  })
  .replace(/<\/(?:p|div|li|tr|td|th|h[1-6])\s*>/gi,'\n')
  .replace(/<br\s*\/?\s*>/gi,'\n')
  .replace(/<[^>]+>/g,' ')
  .replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>')
  .trim();
}
function parseWonStars(line){
 let plain=String(line??'').replace(/\\\*/g,'*').replace(/[\u200b-\u200d\ufeff]/g,'');
 // Remove Markdown emphasis wrappers, but preserve the asterisks that encode WON stars.
 plain=plain.replace(/\*\*(?=\s*(?:WON|Matchguide|CAGEMATCH)\b)/gi,'');
 plain=plain.replace(/\*\*(?=\s*(?:\]|\)|$))/g,'');
 const match=plain.match(/\bWON(?:\s+rating)?\s*[:–—|]?\s*(DUD|\*{1,10}|★{1,10})(?:\s*(1\/4|1\/2|3\/4|¼|½|¾))?/i);
 if(!match)return null;
 if(/^DUD$/i.test(match[1]))return 0;
 const base=match[1].length;
 const fraction=({'1/4':.25,'1/2':.5,'3/4':.75,'¼':.25,'½':.5,'¾':.75})[match[2]||'']||0;
 return Number((base+fraction).toFixed(2));
}

function cagematchParticipantIdentity(value){
 const raw=String(value??'').replace(/\\&/g,'&');
 const keys=new Set(),names=new Set();
 for(const match of raw.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/gi)){
  try{
   const before=raw.slice(0,match.index);
   const managerStart=before.toLowerCase().lastIndexOf('(w/');
   if(managerStart>before.lastIndexOf(')'))continue;
   const url=new URL(match[2].replace(/\\&/g,'&'));
   const nr=url.searchParams.get('nr')||'';
   if(!['www.cagematch.net','cagematch.net'].includes(url.hostname.toLowerCase())||url.searchParams.get('id')!=='2'||!/^\d+$/.test(nr))continue;
   keys.add('2:'+nr);
   const name=String(match[1]||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
   if(name)names.add(name);
  }catch{}
 }
 return {keys:[...keys].sort(),names:[...names].sort()};
}
function participantIdentity(match){
 const found=cagematchParticipantIdentity(match?.label||'');
 const keys=Array.isArray(match?._participantKeys)&&match._participantKeys.length?match._participantKeys:found.keys;
 const names=Array.isArray(match?._participantNames)&&match._participantNames.length?match._participantNames:found.names;
 return {keys:[...new Set(keys)].sort(),names:[...new Set(names)].sort()};
}
function normalizeCagematchPersonName(value){
 return String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
}
function sameCagematchParticipants(a,b){
 const left=participantIdentity(a),right=participantIdentity(b);
 if(left.keys.length&&right.keys.length)return left.keys.length===right.keys.length&&left.keys.every((key,index)=>key===right.keys[index]);
 if(left.names.length&&right.names.length&&left.names.length===right.names.length&&left.names.every((name,index)=>name===right.names[index]))return true;
 // The saved card has plain participant text; the pasted CAGEMATCH block also has person IDs.
 const cardText=' '+normalizeCagematchPersonName(a?.label||'')+' ';
 return right.names.length>0&&right.names.every(name=>{
  const normalized=normalizeCagematchPersonName(name);
  return normalized.length>=2&&cardText.includes(' '+normalized+' ');
 });
}
export function matchCagematchRatingsToCard(cardMatches,ratingMatches){
 const matches=normalizeCardCandidateMatches(cardMatches).map(item=>({...item}));
 let matched=0,unmatched=0,ambiguous=0;
 for(const note of Array.isArray(ratingMatches)?ratingMatches:[]){
  const indexes=matches.map((item,index)=>sameCagematchParticipants(item,note)?index:-1).filter(index=>index>=0);
  if(indexes.length!==1){if(indexes.length>1)ambiguous++;else unmatched++;continue;}
  const target=matches[indexes[0]];
  if(Number.isFinite(note.cage))target.cage=note.cage;
  if(Number.isFinite(note.cageVotes))target.cageVotes=note.cageVotes;
  if(note.cageSource)target.cageSource=note.cageSource;
  if(Number.isFinite(note.stars))target.stars=note.stars;
  if(note.source)target.source=note.source;
  else if(note.cageSource&&Number.isFinite(note.stars))target.source=note.cageSource;
  matched++;
 }
 return {matches,matched,unmatched,ambiguous};
}
function cagematchPasteUrls(value){
 return [...String(value??'').matchAll(/https?:\/\/[^\s"'<>]+/gi)]
  .map(match=>match[0].replace(/\\&/g,'&').replace(/[),.;]+$/,''))
  .filter(Boolean);
}
function cagematchWinnerLine(value){
 return /\b(?:defeats?|defeated|beats?|beat|won against)\b/i.test(String(value||''));
}
export function parseCagematchCardPaste(text,html=''){
 const plain=String(text??'').trim(),linked=wikiClipboardTextWithLinks(html).trim();
 const candidates=[...new Set([plain,linked].filter(Boolean))];
 let best=[],bestScore=-1;
 for(const candidate of candidates){
  const lines=candidate.replace(/\r/g,'').split('\n');
  const rows=[];let pendingStipulation='';
  for(const raw of lines){
   const trimmed=raw.trim();if(!trimmed)continue;
   if(/^---+\s*$/.test(trimmed)||/Matchguide\s+Rating|\bWON\s*:/i.test(trimmed))break;
   const cleaned=wikiClean(wikiMarkdownPlain(trimmed)
    .replace(/\[([^\]]+)\]\((?:https?:\/\/[^)]+)\)/g,'$1')
    .replace(/^:+\s*/,'').replace(/^[#*•▪‣–—-]+\s*/,'')).trim();
   if(!cleaned)continue;
   if(/\bmatch\b/i.test(cleaned)&&!/\b(?:vs\b|versus\b)/i.test(cleaned)&&!cagematchWinnerLine(cleaned)){
    pendingStipulation=cleaned;continue;
   }
   if(cagematchWinnerLine(cleaned)||!/\b(?:vs\b|versus\b)/i.test(cleaned))continue;
   const normalizedLabel=normalizeLongCardParticipantLabel(cleaned.replace(/\s+\(\d{1,2}:\d{2}(?::\d{2})?\)\s*$/,''));
   const label=normalizedLabel.label;
   if(!label)continue;
   const identity=cagematchParticipantIdentity(raw);
   rows.push({label,...(pendingStipulation?{stipulation:pendingStipulation}:{}),_participantKeys:identity.keys,_participantNames:identity.names,...(normalizedLabel.compacted?{_participantLabelCompacted:true}:{})});
   pendingStipulation='';
  }
  const unique=[],seen=new Set();
  for(const row of rows){
   const key=(row._participantKeys.join(',')||row.label.toLowerCase())+'|'+String(row.stipulation||'').toLowerCase();
   if(!seen.has(key)){seen.add(key);unique.push(row);}
  }
  const score=unique.length*10000+unique.reduce((sum,row)=>sum+row._participantKeys.length,0);
  if(score>bestScore){best=unique;bestScore=score;}
 }
 return best;
}
function cagematchPlainResultLabel(value){
 const plain=String(value??'').replace(/\\&/g,'&');
 return wikiResultToMatch(wikiClean(wikiMarkdownPlain(plain)
  .replace(/\[([^\]]+)\]\((?:https?:\/\/[^)]+)\)/g,'$1')
  .replace(/\s*[-–—|·]\s*TITLE\s+CHANGE(?:\s*!+)?\s*$/i,'')
  .replace(/\s+\(\d{1,2}:\d{2}(?::\d{2})?\)\s*$/,'')
  .replace(/\s+\(w\/[^)]*\)/gi,' ')
  .replace(/\s+\(c\)/gi,' ')));
}
function cagematchTextParticipantNames(value){
 const plain=wikiClean(wikiMarkdownPlain(String(value??'').replace(/\\&/g,'&')
  .replace(/\\\*/g,'*'))
  .replace(/\[([^\]]+)\]\((?:https?:\/\/[^)]+)\)/g,'$1')
  .replace(/\s*[-–—|·]\s*TITLE\s+CHANGE(?:\s*!+)?\s*$/i,'')
  .replace(/\s+\(\d{1,2}:\d{2}(?::\d{2})?\)\s*$/,'')
  .replace(/\s+\(w\/[^)]*\)/gi,' ')
  .replace(/\s+\(c\)/gi,' '));
 const sides=plain.split(/\s+(?:defeats?|defeated|beats?|beat|won against|vs\.?|versus)\s+/i);
 if(sides.length<2)return [];
 const names=sides.flatMap(side=>side.replace(/[()]/g,' ')
  .split(/\s*(?:&|,|\band\b)\s*/i))
  .map(name=>normalizeCagematchPersonName(name))
  .filter(name=>name.length>=2);
 return [...new Set(names)];
}
export function parseCagematchRatingPaste(text,html=''){
 const plain=String(text??'').trim(),linked=wikiClipboardTextWithLinks(html).trim();
 const candidates=[...new Set([plain,linked].filter(Boolean))];
 let best=[],bestScore=-1;
 for(const candidate of candidates){
  const lines=candidate.replace(/\r/g,'').replace(/\\&/g,'&').split('\n');
  const firstNote=lines.findIndex(value=>/Matchguide\s+Rating/i.test(value)||parseWonStars(value)!==null);
  const firstResult=lines.findIndex(value=>cagematchWinnerLine(value));
  const ratingsFollowResults=firstResult>=0&&firstNote>firstResult;
  const rows=[];let pending={};
  for(const raw of lines){
   const line=raw.trim();if(!line)continue;
   const guide=line.match(/Matchguide\s+Rating\s*:\s*(\d+(?:[.,]\d+)?)\s*(?:\/\s*10\s*)?based\s+on\s*(\d+)\s+votes?/i);
   const won=parseWonStars(line);
   if(guide||won!==null){
    const notes={};
    if(guide){
     notes.cage=Number(guide[1].replace(',','.'));
     notes.cageVotes=Number(guide[2]);
     const ref=cagematchMatchguideUrl(line);
     if(ref)notes.cageSource=ref;
    }
    if(won!==null){
     notes.stars=won;
     const ref=cagematchMatchguideUrl(line);
     if(ref)notes.source=ref;
     else if(pending.cageSource)notes.source=pending.cageSource;
    }
    // CAGEMATCH often prints the result first, then its rating. Other exports put the
    // rating first. Attach each note to the adjacent fight in either layout.
    if(ratingsFollowResults&&rows.length)Object.assign(rows[rows.length-1],notes);
    else Object.assign(pending,notes);
    continue;
   }
   if(/not eligible for the matchguide|match length\s*<\s*5\s*minutes?/i.test(line)){
    pending={};continue;
   }
   if(!cagematchWinnerLine(line))continue;
   const identity=cagematchParticipantIdentity(raw);
   const textNames=identity.names.length?identity.names:cagematchTextParticipantNames(raw);
   if(!identity.keys.length&&textNames.length<2)continue;
   const linkedNames=[...raw.matchAll(/\[([^\]]+)\]\((?:https?:\/\/[^)]+)\)/gi)].map(match=>match[1]);
   const label=linkedNames.length?linkedNames.join(' vs. '):cagematchPlainResultLabel(raw);
   rows.push({...pending,label,_participantKeys:identity.keys,_participantNames:textNames});
   pending={};
  }
  const rated=rows.filter(row=>Number.isFinite(row.cage)||Number.isFinite(row.stars));
  const notes=rated.reduce((sum,row)=>sum+Number.isFinite(row.cage)+Number.isFinite(row.stars),0);
  const exactRefs=rated.reduce((sum,row)=>sum+Number(Boolean(exactCagematchMatchReference(row.cageSource)||exactCagematchMatchReference(row.source))),0);
  // Prefer the rich clipboard representation when it carries individual id=111&nr= links.
  const score=rated.length*10000+exactRefs*1000+notes*100;
  if(score>bestScore){best=rated;bestScore=score;}
 }
 return best;
}
function cagematchParticipantIdentityFromRow(item){
 const identity=cagematchParticipantIdentity(item.label||'');
 return {
  _participantKeys:Array.isArray(item._participantKeys)&&item._participantKeys.length?item._participantKeys:identity.keys,
  _participantNames:Array.isArray(item._participantNames)&&item._participantNames.length?item._participantNames:identity.names
 };
}

function cagematchMatchguideUrl(line){
 const urls=[...String(line||'').matchAll(/(?:\]\(|href=["'])(https?:\/\/[^)'"]+)/gi)].map(match=>match[1].replace(/\\&/g,'&').replace(/&amp;/gi,'&'));
 for(const value of urls){
  try{const url=new URL(value);const nr=url.searchParams.get('nr')||'';if(url.protocol==='https:'&&['www.cagematch.net','cagematch.net'].includes(url.hostname.toLowerCase())&&url.searchParams.get('id')==='111'&&/^\d+$/.test(nr))return 'https://www.cagematch.net/?id=111&nr='+nr;}catch{}
 }
 return '';
}
function exactCagematchMatchReference(value){
 try{
  const url=new URL(String(value||'').trim());
  const nr=url.searchParams.get('nr')||'';
  if(url.protocol!=='https:'||!['www.cagematch.net','cagematch.net'].includes(url.hostname.toLowerCase())||url.username||url.password||url.searchParams.get('id')!=='111'||! /^\d+$/.test(nr))return '';
  return 'https://www.cagematch.net/?id=111&nr='+nr;
 }catch{return '';}
}
function stripTitleChangeMarker(value){
 return String(value??'')
  .replace(/\\\*/g,'*')
  .replace(/\*\*/g,'')
  .replace(/\s*(?:[-–—|·]\s*)?TITLE\s+CHANGE(?:\s*!+)?\s*$/i,'')
  .replace(/\s{2,}/g,' ').trim();
}
function cagematchResultLine(value){
 return /\b(?:defeats?|defeated|beats?|beat|versus|vs\.?|won against)\b/i.test(String(value||''));
}
function parseCagematchMatchguideText(enriched){
 if(!/Matchguide\s+Rating|\bWON\s*:/i.test(enriched))return [];
 const lines=enriched.replace(/\r/g,'').replace(/\\&/g,'&').split('\n')
  .map(value=>value.trim()).filter(value=>value&&!/^[:\s|]+$/.test(value));
 const out=[];
 let pendingNotes={},pendingStipulation='';
 const cleanHeading=value=>wikiClean(String(value||'')
  .replace(/\[([^\]]+)\]\((?:https?:\/\/[^)]+)\)/g,'$1')
  .replace(/^[#*•▪‣–—-]+\s*/,'')).trim();
 for(const raw of lines){
  const plain=wikiMarkdownPlain(raw).replace(/^:+\s*/,'').trim();
  if(!plain)continue;
  if(/not eligible for the matchguide|match length\s*<\s*5\s*minutes?/i.test(plain))continue;

  const guide=plain.match(/Matchguide\s+Rating\s*:\s*(\d+(?:[.,]\d+)?)\s*(?:\/\s*10\s*)?based\s+on\s*(\d+)\s+votes?/i);
  if(guide){
   pendingNotes.cage=Number(guide[1].replace(',','.'));
   pendingNotes.cageVotes=Number(guide[2]);
   const ref=cagematchMatchguideUrl(raw);
   if(ref){pendingNotes.cageSource=ref;}
   const stars=parseWonStars(raw);
   if(stars!==null){
    pendingNotes.stars=stars;
    if(ref)pendingNotes.source=ref;
    else if(!pendingNotes.source&&pendingNotes.cageSource)pendingNotes.source=pendingNotes.cageSource;
   }
   continue;
  }

  const won=parseWonStars(raw);
  if(won!==null){
   pendingNotes.stars=won;
   const wonRef=cagematchMatchguideUrl(raw);
   if(wonRef)pendingNotes.source=wonRef;
   else if(!pendingNotes.source&&pendingNotes.cageSource)pendingNotes.source=pendingNotes.cageSource;
   continue;
  }

  let candidate=stripTitleChangeMarker(cleanHeading(plain));
  if(!candidate)continue;

  // CAGEMATCH prints the stipulation as a heading and the actual participants
  // on the next line. Keep *all* headings ending in "Match" as stipulations,
  // including generic labels such as Singles Match and Tag Team Match.
  if(/\bmatch\b/i.test(candidate)&&!cagematchResultLine(candidate)){
   pendingStipulation=candidate;
   continue;
  }

  if(!cagematchResultLine(candidate)&&!wikiMatchLike(candidate))continue;
  const durationMatch=candidate.match(/\s+\((\d{1,2}):(\d{2})(?::(\d{2}))?\)\s*$/);
  if(durationMatch)candidate=candidate.slice(0,durationMatch.index).trim();
  candidate=stripTitleChangeMarker(candidate);
  if(!candidate||!wikiMatchLike(candidate))continue;

  const identity=cagematchParticipantIdentity(raw);
  const item={...pendingNotes,label:wikiResultToMatch(candidate),_participantKeys:identity.keys,_participantNames:identity.names};
  if(pendingStipulation)item.stipulation=pendingStipulation;
  out.push(item);
  pendingNotes={};
  pendingStipulation='';
 }
 const seen=new Set();
 return normalizeCardCandidateMatches(out).filter(item=>{
  const key=item.label.toLowerCase()+'|'+String(item.stipulation||'').toLowerCase()+'|'+String(item.cageSource||'')+'|'+String(item.cage??'');
  if(seen.has(key))return false;seen.add(key);return true;
 });
}
function parseCagematchMatchguidePaste(text,html=''){
 const plain=String(text??'').trim();
 const linked=wikiClipboardTextWithLinks(html).trim();
 const candidates=[...new Set([plain,linked].filter(Boolean))];
 let best=[],bestScore=-1;
 for(const candidate of candidates){
  const rows=parseCagematchMatchguideText(candidate);
  if(!rows.length)continue;
  const notes=rows.reduce((sum,row)=>sum+Number(Number.isFinite(row.cage))+Number(Number.isFinite(row.stars)),0);
  const refs=rows.reduce((sum,row)=>sum+Number(Boolean(row.cageSource))+Number(Boolean(row.source)),0);
  const stipulations=rows.reduce((sum,row)=>sum+Number(Boolean(row.stipulation)),0);
  const score=rows.length*10000+notes*100+refs*10+stipulations;
  if(score>bestScore){best=rows;bestScore=score;}
 }
 return best;
}
export function parseWikipediaCardPaste(text,html=''){
 const guideMatches=parseCagematchMatchguidePaste(text,html);
 if(guideMatches.length)return guideMatches;
 const fromHtml=wikiParseHtmlTables(html);
 if(fromHtml.length)return normalizeCardCandidateMatches(fromHtml);
 const lines=String(text??'').replace(/\r/g,'').split('\n').map(value=>value.trim()).filter(Boolean);
 for(let index=0;index<lines.length;index++){
  const line=lines[index];
  if(line.includes('\t')){
   const headers=line.split('\t').map(wikiClean);
   const next=lines.slice(index+1).filter(value=>value.includes('\t')).map(value=>value.split('\t').map(wikiClean));
   const matches=wikiRowsToMatches(headers,next);
   if(matches.length)return normalizeCardCandidateMatches(matches);
  }
  if(line.startsWith('|')){
   const headers=line.split('|').map(wikiClean).filter(Boolean);
   const next=lines.slice(index+1).filter(value=>value.startsWith('|')&&!/^\|[\s|:-]+\|?$/.test(value))
    .map(value=>value.split('|').map(wikiClean).filter(Boolean));
   const matches=wikiRowsToMatches(headers,next);
   if(matches.length)return normalizeCardCandidateMatches(matches);
  }
 }
 const out=[];
 for(const raw of lines){
  let line=wikiClean(raw)
   .replace(/^\s*(?:\d{1,3}[.)]\s*|[#*•▪‣–—-]\s*)/,'')
   .replace(/\s+\((?:\d{1,2}:\d{2}(?::\d{2})?|\d{1,2}\s*min(?:utes?)?)\)\s*$/i,'')
   .trim();
  if(!line||/^(?:match card|card of matches|results?|stipulations?|no\.?|match|matches|time|times)$/i.test(line))continue;
  if(!wikiMatchLike(line))continue;
  out.push({label:wikiResultToMatch(line)});
 }
 const seen=new Set();
 return normalizeCardCandidateMatches(out).filter(item=>{
  const key=item.label.toLowerCase()+'|'+String(item.stipulation||'').toLowerCase();
  if(seen.has(key))return false;seen.add(key);return true;
});
}

export function mountCardAdmin(R,root,event,{valid,ready=async()=>{},onSaved=()=>{},onVideos,onEdit,initial,initialMatches,initialSource,cardMatches=[],rumbleMode=false,quickReview=false}){
 const panel=el('details','','jc-panel rc5-card-admin');
 panel.append(el('summary',quickReview?'Prévia rápida do card':'Revisar card e notas'));
 const actions=el('div','','rc5-card-actions'), output=el('div','','rc5-card-output');
 const reference=field(panel,'Referência CAGEMATCH do evento (opcional)');
 reference.type='url';reference.placeholder='https://www.cagematch.net/?id=1&nr=…';
 reference.value=event.reference||'';
 const wiki=field(panel,'Artigo Wikipedia do evento (opcional para buscar card)');wiki.type='url';wiki.placeholder='https://en.wikipedia.org/wiki/…';
 const previous=el('div','','rc5-card-output');panel.append(previous,actions,output);root.append(panel);
 if(quickReview){reference.parentElement.hidden=true;wiki.parentElement.hidden=true;previous.hidden=true;actions.hidden=true;output.hidden=true;panel.open=true;}
 const active=()=>panel.isConnected&&valid();
 let prepared;
 const ensureReady=()=>prepared||(prepared=Promise.resolve().then(ready).catch(e=>{prepared=null;throw e;}));
 const jobs=new Map(),sections=new Map();
 const createStatus=(label)=>{
  const section=el('section','','rc5-stage'), status=el('p','Buscando…','jc-note'), rows=el('div');
  status.setAttribute('role','status');section.append(el('strong',label),status,rows);
  return {section,status,rows};
 };
 const importBox=el('details','','jc-panel rc5-manual-card');
 importBox.append(el('summary','Importação manual assistida · duas etapas'));
 let importStage='merge',stagedCardMatches=[],stagedMatchedNotes=0,stagedUnmatchedNotes=0;
 const linkedCardMatches=normalizeCardCandidateMatches(cardMatches);
 let sourceValue=event.cardSource||event.cagematchUrl||event.reference||event.cage?.reference||event.official_url||R.JC?.meta?.official_url||'';
 const cleanHttpsSource=value=>{
  try{const url=new URL(String(value||'').trim());if(url.protocol==='https:'&&!url.username&&!url.password)return url.href;}catch{}
  return '';
 };
 const selectedSource=(matches=[])=>{
  const clipboardLinks=[...cagematchPasteUrls(pasteInput?.value),...cagematchPasteUrls(notePasteInput?.value),
   ...cagematchPasteUrls(pasteClipboardHtml),...cagematchPasteUrls(notePasteClipboardHtml)];
  return [
   reference.value,sourceValue,wiki.value,event.cardSource,event.cagematchUrl,event.reference,
   event.cage?.reference,event.official_url,R.JC?.meta?.cagematchUrl,R.JC?.meta?.reference,
   R.JC?.meta?.cage?.reference,R.JC?.meta?.official_url,
   ...clipboardLinks,
   ...matches.flatMap(match=>[match.cageSource,match.source])
  ].map(cleanHttpsSource).find(Boolean)||'';
 };
 const input=field(importBox,'Participantes, estipulações e notas (JSON)','textarea');
 input.placeholder='[{"label":"A vs. B","stipulation":"Luta individual","cage":7.5,"cageVotes":100,"cageSource":"https://www.cagematch.net/?id=111&nr=123"}]';input.rows=7;
 const pasteInput=field(importBox,'1. Card original — cole sem resultados','textarea');pasteInput.rows=8;
 pasteInput.placeholder='Cole a primeira seção do CAGEMATCH: estipulações e participantes, sem a parte de resultados…';
 const pasteStatus=el('p','Etapa 1: cole o card original, sem vencedores ou resultados. Depois gere a prévia e salve.','jc-note');pasteStatus.setAttribute('role','status');
 let pasteClipboardHtml='',notePasteInput=null,notePasteClipboardHtml='';
 const notesBox=el('section','','jc-panel rc5-notes-import');notesBox.hidden=Boolean(quickReview);
 notesBox.append(el('strong','2. Aplicar notas ao card vinculado'));
 notePasteInput=field(notesBox,'Cole o bloco completo do CAGEMATCH (Matchguide + WON)','textarea');notePasteInput.rows=8;
 notePasteInput.placeholder='Cole tudo: Matchguide Rating, votos, WON, estipulação e linha dos participantes. Só as notas serão aplicadas ao card vinculado.';
 const notePasteStatus=el('p','Cole o bloco completo e clique em “Aplicar notas 2”. O resultado e o vencedor não serão importados.','jc-note');notePasteStatus.setAttribute('role','status');
 notePasteInput.addEventListener('paste',event=>{notePasteClipboardHtml=event.clipboardData?.getData('text/html')||'';notePasteStatus.textContent='Bloco colado. Clique em “Aplicar notas 2”.';});
 notePasteInput.addEventListener('input',()=>{if(!notePasteInput.value)notePasteClipboardHtml='';});
 const notesToggle=button('2. Adicionar notas WON / CAGEMATCH',()=>{
  notesBox.hidden=!notesBox.hidden;
  notesToggle.textContent=notesBox.hidden?'2. Adicionar notas WON / CAGEMATCH':'Ocultar Etapa 2 — notas WON / CAGEMATCH';
  if(!notesBox.hidden){importBox.open=true;notesBox.scrollIntoView({block:'nearest'});notePasteInput.focus();}
 });
 notesToggle.title='Abra a área separada para colar Matchguide Rating, votos, WON e links. A associação é liberada após salvar a Etapa 1.';
 notesToggle.hidden=true;
 pasteInput.addEventListener('paste',event=>{pasteClipboardHtml=event.clipboardData?.getData('text/html')||'';pasteStatus.textContent='Card colado. Clique em “Converter o card (sem resultados)”.';});
 pasteInput.addEventListener('input',()=>{if(!pasteInput.value)pasteClipboardHtml='';});
 const pasteConvert=button('Converter o card (sem resultados)',()=>{
  let matches=parseCagematchCardPaste(pasteInput.value,pasteClipboardHtml);
  const looksLikeResults=/Matchguide\s+Rating|\bWON\s*:|\b(?:defeats?|defeated|beats?|beat)\b/i.test(pasteInput.value);
  if(!matches.length&&!looksLikeResults){
   matches=parseWikipediaCardPaste(pasteInput.value,pasteClipboardHtml).map(item=>({label:item.label,...(item.stipulation?{stipulation:item.stipulation}:{})}));
  }
  if(!matches.length){
   if(looksLikeResults){
    // Move a results/ratings paste from Stage 1 into the dedicated Stage 2 field.
    notePasteInput.value=pasteInput.value;
    notePasteClipboardHtml=pasteClipboardHtml;
    notesBox.hidden=false;
    notesToggle.textContent='Ocultar Etapa 2 — notas WON / CAGEMATCH';
    pasteInput.value='';
    pasteClipboardHtml='';
    pasteStatus.textContent='Detectei que você colou resultados/notas. O texto foi transferido para a Etapa 2; o card original continua intacto.';
    notePasteStatus.textContent='Texto transferido para o campo de notas. Clique em “Aplicar notas 2”; o evento precisa ter um card vinculado.';
    notesBox.scrollIntoView({block:'nearest'});
   }else pasteStatus.textContent='Não reconheci lutas. Cole os tipos de luta e as linhas com participantes.';
   return;
  }
  stagedCardMatches=matches.map(item=>({...item}));
  fill(matches,selectedSource(matches),'card');
  const compacted=matches.filter(item=>item._participantLabelCompacted).length;
  pasteStatus.textContent=matches.length+' luta(s) reconhecidas na ordem original. Nenhum vencedor, resultado, duração ou nota foi importado. '+(compacted?compacted+' linha(s) longa(s): removidos apenas managers e a marcação (c), preservando todos os lutadores e equipes. ':'')+'Gere a prévia e salve o card.';
  input.scrollIntoView({block:'nearest'});
 });
 const noteConvert=button('Aplicar notas 2',async()=>{
  if(!active()||noteConvert.disabled)return;
  if(!linkedCardMatches.length){notePasteStatus.textContent='Ainda não tem card vinculado a este evento. Vincule e salve o card primeiro; depois clique em “Aplicar notas 2”.';return;}
  if(!notePasteInput.value.trim()){notePasteStatus.textContent='Cole o bloco completo do CAGEMATCH primeiro.';return;}
  const notes=parseCagematchRatingPaste(notePasteInput.value,notePasteClipboardHtml);
  if(!notes.length){notePasteStatus.textContent='Não encontrei notas Matchguide Rating / WON nesse bloco. Nenhuma alteração foi feita.';return;}
  const result=matchCagematchRatingsToCard(linkedCardMatches,notes);
  if(!result.matched){notePasteStatus.textContent='Não consegui associar as notas a nenhuma luta do card salvo pelos participantes. Nada foi alterado.';return;}
  noteConvert.disabled=true;
  previewBtn.hidden=true;
  notePasteStatus.textContent='Aplicando notas às '+result.matched+' luta(s)…';
  try{
   const sourceUrl=selectedSource(result.matches);
   if(!sourceUrl)throw Error('Este evento ainda não tem uma fonte HTTPS cadastrada. A referência do evento que já está no cadastro será usada automaticamente.');
   const matches=normalizeCardCandidateMatches(result.matches).map(item=>Object.fromEntries(
    ['label','stipulation','stars','source','cage','cageVotes','cageSource']
     .filter(key=>item[key]!==undefined).map(key=>[key,item[key]])
   ));
   const draft={id:event.id,source:sourceUrl,matches,complete:true,expected:matches.length,ratingsOnly:true,mode:'ratings_only'};
   await ensureReady();if(!active())return;
   // A Oracle validates a preview and approves it inside this same user click.
   const data=await R.jojoAccount('community_rc5_preview',draft);
   if(!active())return;
   if(!data?.token)throw Error('A Oracle não devolveu a confirmação temporária. Nenhuma nota foi salva.');
   if((data.changes||[]).some(item=>item.existing!==true||item.reorder))
    throw Error('A validação detectou alteração de participante ou posição. Por segurança, nenhuma nota foi salva.');
   await R.jojoAccount('community_rc5_approve',{...draft,preview:data.token,verified:true});
   if(!active())return;
   stagedMatchedNotes=result.matched;
   stagedUnmatchedNotes=result.unmatched+result.ambiguous;
   importStage='notes';
   sourceValue=sourceUrl;
   notePasteStatus.textContent=result.matched+' luta(s) atualizadas · '+result.unmatched+' sem correspondência · '+result.ambiguous+' ambígua(s). Notas WON, CAGEMATCH e votos salvos; card preservado.';
   preview.replaceChildren(
    el('strong','Notas WON / CAGEMATCH aplicadas com sucesso.'),
    el('p',result.matched+' luta(s) atualizadas. Participantes, ordem, estipulações e referências individuais existentes foram preservados.')
   );
   try{await onSaved();}catch{}
  }catch(error){
   if(active()){
    notePasteStatus.textContent='Não foi possível aplicar as notas: '+(error?.message||String(error));
    previewBtn.hidden=false;
   }
  }finally{
   if(active())noteConvert.disabled=false;
  }
 });
 notesBox.append(notePasteInput,noteConvert,notePasteStatus);
 const schema=el('details');schema.append(el('summary','Como funciona'),
  el('p','Cole o bloco completo e clique uma vez em “Aplicar notas 2”. O sistema valida e salva WON, CAGEMATCH e votos, sem mudar participantes, ordem ou estipulações. Referências individuais já existentes são preservadas; vencedores, resultados, duração e TITLE CHANGE nunca são gravados.'));
 const inlineEditor=el('section','','rc5-inline-match-editor');
 const preview=el('div','','rc5-preview');preview.setAttribute('aria-live','polite');
 const previewBtn=button('Gerar prévia do card',async()=>{
  if(previewBtn.disabled||!active())return;
  previewBtn.disabled=true;preview.textContent='Validando…';
  const stageAtPreview=importStage,isCardStage=stageAtPreview==='card',isNotesOnly=stageAtPreview==='notes';
  try{
   const parsedMatches=normalizeCardCandidateMatches(JSON.parse(input.value)).map(item=>{
    const normalizedLabel=normalizeLongCardParticipantLabel(item.label);
    return {...item,label:normalizedLabel.label};
   });
   const sourceUrl=selectedSource(parsedMatches);
   
   sourceValue=sourceUrl||sourceValue;
   const matches=parsedMatches.map(item=>{
    const {_participantKeys,_participantNames,...clean}=item;
    if(isCardStage){return {label:clean.label,...(clean.stipulation?{stipulation:clean.stipulation}:{})};}
    const match={...clean};
    if(isNotesOnly){
     const exactRef=exactCagematchMatchReference(match.cageSource)||exactCagematchMatchReference(match.source);
     if(exactRef){match.cageSource=exactRef;match.source=exactRef;}
     return match;
    }
    if(sourceUrl&&Number.isFinite(match.cage)&&!match.cageSource)match.cageSource=sourceUrl;
    if(sourceUrl&&Number.isFinite(match.stars)&&!match.source)match.source=match.cageSource||sourceUrl;
    return match;
   });
   // A revisão e o clique em “Aprovar e salvar” são a confirmação explícita de integralidade.
   const draft={id:event.id,source:sourceUrl,matches,complete:true,expected:matches.length,...(isNotesOnly?{ratingsOnly:true,mode:'ratings_only'}:{})};
   await ensureReady();if(!active())return;
   const data=await R.jojoAccount('community_rc5_preview',draft);
   if(!active())return;
   if(isNotesOnly&&(data.changes||[]).some(item=>item.existing!==true||item.reorder))throw Error('A prévia tentou criar ou reordenar lutas. Por segurança, a importação de notas foi bloqueada para preservar o card original.');
   const list=el('ol');
   if(quickReview){
    renderMatchEditor(draft.matches,list,true);
    if((data.duplicates||[]).length)list.append(el('li',(data.duplicates||[]).length+' registro(s) duplicado(s) serão consolidados; detalhes ocultos para evitar spoilers.'));
   }else if(rumbleMode){
    for(const item of draft.matches)list.append(el('li',item.label+(item.stipulation?' · '+item.stipulation:'')));
    if((data.duplicates||[]).length)list.append(el('li',(data.duplicates||[]).length+' registro(s) duplicado(s) serão consolidados; detalhes ocultos para evitar spoilers.'));
   }else{
    for(const [changeIndex,m] of (data.changes||[]).entries()){
     const rating=[Number.isFinite(m.ratings?.stars)?'WON '+m.ratings.stars+'★':'',Number.isFinite(m.ratings?.cage)?'CAGEMATCH '+m.ratings.cage+'/10':''].filter(Boolean).join(' · ');
     const item=el('li',isNotesOnly?m.label+' · atualizar somente '+(rating||'notas verificadas')+' · manter luta e posição':m.label+' · '+(m.existing?(m.fillStipulation?'completar estipulação':'preservar linha existente'):'adicionar')+(m.reorder?' · mover para posição '+(m.position+1):'')+(rating?' · '+rating:''));
     if(isNotesOnly){
      const sourceMatch=matches.find(match=>String(match.label||'').trim()===String(m.label||'').trim())||matches[changeIndex];
      const exactRef=exactCagematchMatchReference(sourceMatch?.cageSource)||exactCagematchMatchReference(sourceMatch?.source);
      if(exactRef){
       const link=el('a','↗ Referência CAGEMATCH desta luta');
       link.href=exactRef;link.target='_blank';link.rel='noopener noreferrer';
       item.append(document.createTextNode(' · '),link);
      }
     }
     list.append(item);
    }
    for(const item of data.duplicates||[])list.append(el('li','Consolidar '+item.alias+' → '+item.canonical+' · '+item.references+' referência(s) a preservar'));
   }
   const save=button(quickReview?'Confirmar e salvar card':isNotesOnly?'Salvar somente as notas':'Salvar card',async()=>{
    if(!active()||save.disabled)return;
    save.disabled=true;
    try{
     await R.jojoAccount('community_rc5_approve',{...draft,preview:data.token,verified:true});
     if(active()){
      if(isNotesOnly){
       preview.replaceChildren(el('strong','Notas WON / CAGEMATCH salvas. Participantes, ordem e estrutura do card foram preservados.'));
      }else if(!quickReview){
       stagedCardMatches=parsedMatches.map((item,index)=>{
        const original=stagedCardMatches[index],sameLabel=original&&String(original.label||'').trim()===String(item.label||'').trim();
        return {...item,...(sameLabel?{_participantKeys:original._participantKeys||[],_participantNames:original._participantNames||[]}: {})};
       });
       notesBox.hidden=false;
       notesToggle.textContent='Ocultar Etapa 2 — notas WON / CAGEMATCH';
       pasteStatus.textContent='Etapa 1 concluída: card salvo com '+matches.length+' lutas. Etapa 2 liberada para associar somente WON / CAGEMATCH.';
       notePasteStatus.textContent='Etapa 2 liberada. Cole a seção com Matchguide Rating, votos e WON; só as notas serão atualizadas.';
       preview.replaceChildren(el('strong','Card salvo. A etapa 1 terminou; o card original está preservado.'),el('p','A etapa 2 está liberada logo abaixo: cole agora a parte do CAGEMATCH com Matchguide Rating.'));
       notesBox.scrollIntoView({block:'nearest'});
      }else{
       preview.replaceChildren(el('strong','Card confirmado e salvo.'),el('p','Os dados revisados foram atualizados sem importar resultados ou vencedores.'));
      }
      await onSaved();
     }
    }catch(e){if(active()){preview.append(el('p',e.message,'jc-warn'));save.disabled=false;}}
   });
   const heading=isNotesOnly?('Prévia: notas para '+stagedMatchedNotes+' luta(s) · card original preservado'):({complete:'Card completo',announced:'Card anunciado',partial:'Card parcial'})[data.state]+' · '+data.changes.length+' lutas na prévia';
   preview.replaceChildren(el('strong',heading),list,save);
  }catch(e){if(active()){
   if(quickReview){preview.replaceChildren(el('p','Não foi possível preparar a prévia: '+(e?.message||String(e)),'jc-warn'),button('Tentar prévia novamente',()=>previewBtn.click()));}
   else preview.textContent=e.message;
  }}
  finally{previewBtn.disabled=false;}
 });
 importBox.addEventListener('input',()=>preview.replaceChildren());
 input.addEventListener('change',()=>{
  try{renderMatchEditor(normalizeCardCandidateMatches(JSON.parse(input.value)),inlineEditor,false);}
  catch{inlineEditor.replaceChildren();}
 });
 importBox.append(pasteInput,pasteConvert,pasteStatus,notesToggle,notesBox,schema,inlineEditor,previewBtn,preview);panel.append(importBox);
 if(quickReview){
  importBox.hidden=true;previewBtn.hidden=true;
  panel.append(el('strong','Confira e edite a prévia antes de confirmar o card'));
  if(!rumbleMode){
   const manualPaste=button('Adicionar / colar card e transformar em JSON',()=>{
    importBox.hidden=false;importBox.open=true;
    notesBox.hidden=true;
    previewBtn.hidden=false;
    manualPaste.hidden=true;
    pasteInput.focus();
   });
   manualPaste.title='Abra a colagem manual para converter o card em JSON editável e gerar uma nova prévia.';
   panel.append(manualPaste);
  }
  panel.append(preview);
 }

 function renderMatchEditor(matches,target,quick=false){
  target.replaceChildren();
  const list=target.tagName==='OL'?target:el('ol');
  if(target.tagName!=='OL'){
   const meta=[event.title||event.name,event.company||event._company,event.date].filter(Boolean).join(' · ');
   target.append(el('strong','Prévia final do card — confira lutas, estipulações e notas'));
   if(meta)target.append(el('p',meta,'jc-note'));
   target.append(list);
  }
  const wonLabel=value=>{
   if(!Number.isFinite(Number(value)))return '';
   const n=Number(value),whole=Math.floor(n+0.00001),fraction=Number((n-whole).toFixed(2));
   const suffix=fraction===.25?'¼':fraction===.5?'½':fraction===.75?'¾':fraction?(' '+fraction.toFixed(2)):'';
   return 'WON '+whole+suffix+'★';
  };
  normalizeCardCandidateMatches(matches).forEach((match,index)=>{
   const row=el('li'),card=el('div','','rc5-import-preview-match');
   card.append(el('strong',match.label));
   if(match.stipulation)card.append(el('div','Estipulação: '+match.stipulation,'jc-note'));
   const details=[
    Number.isFinite(match.cage)?'CAGEMATCH '+Number(match.cage).toFixed(2)+'/10'+(Number.isFinite(match.cageVotes)?' · '+match.cageVotes+' votos':''):'',
    wonLabel(match.stars),
   ].filter(Boolean);
   if(details.length)card.append(el('div',details.join(' · '),'rc5-import-preview-notes'));
   const fightReference=exactCagematchMatchReference(match.cageSource)||exactCagematchMatchReference(match.source);
   if(fightReference){
    const referenceLink=el('a','↗ Referência CAGEMATCH desta luta','jc-note');
    referenceLink.href=fightReference;referenceLink.target='_blank';referenceLink.rel='noopener noreferrer';
    card.append(referenceLink);
   }
   const line=card,edit=button('✎',()=>{
    const form=el('div','','rc5-inline-match-edit'),label=field(form,'Nome da luta'),stipulation=field(form,'Tipo / estipulação');
    const cage=field(form,'Nota CAGEMATCH (0–10)'),votes=field(form,'Votos CAGEMATCH'),stars=field(form,'Estrelas WON (até 10)');
    label.value=match.label;stipulation.value=match.stipulation||'';
    cage.type='number';cage.min=0;cage.max=10;cage.step='.01';cage.value=Number.isFinite(match.cage)?match.cage:'';
    votes.type='number';votes.min=0;votes.max=1000000;votes.step=1;votes.value=Number.isFinite(match.cageVotes)?match.cageVotes:'';
    stars.type='number';stars.min=0;stars.max=10;stars.step='.25';stars.value=Number.isFinite(match.stars)?match.stars:'';
    const save=button('Salvar edição',()=>{
     const updated={...matches[index],label:stripParticipantScoreMarkers(label.value),stipulation:stripParticipantScoreMarkers(stipulation.value)};
     if(!updated.stipulation)delete updated.stipulation;
     if(cage.value==='')delete updated.cage;else updated.cage=Number(cage.value);
     if(votes.value==='')delete updated.cageVotes;else updated.cageVotes=Math.max(0,Math.floor(Number(votes.value)));
     if(stars.value==='')delete updated.stars;else updated.stars=Number(stars.value);
     matches[index]=updated;
     input.value=JSON.stringify(normalizeCardCandidateMatches(matches).map(m=>Object.fromEntries(['label','stipulation','stars','source','cage','cageVotes','cageSource'].filter(k=>m[k]!==undefined).map(k=>[k,m[k]]))),null,2);
     renderMatchEditor(matches,target,quick);
     preview.replaceChildren(el('p','Alteração aplicada. Confira a prévia final antes de salvar.','jc-note'));
    });
    const cancel=button('Cancelar',()=>renderMatchEditor(matches,target,quick));
    form.append(save,cancel);row.append(form);
   });
   edit.setAttribute('aria-label','Editar luta '+(index+1));edit.title='Editar luta, estipulação e notas';
   row.append(line,edit);list.append(row);
  });
 }
 function fill(matches,url,stage='merge'){
  importBox.open=true;importStage=stage;
  previewBtn.textContent=stage==='card'?'Gerar prévia do card':stage==='notes'?'Gerar prévia das notas (sem alterar o card)':'Gerar prévia';
  sourceValue=stage==='notes'?'':(url||selectedSource(matches)||event.cagematchUrl||event.reference||event.cage?.reference||event.official_url||'');
  const normalized=normalizeCardCandidateMatches(matches);
  input.value=JSON.stringify(normalized.map(m=>Object.fromEntries(['label','stipulation','stars','source','cage','cageVotes','cageSource'].filter(k=>m[k]!==undefined).map(k=>[k,m[k]]))),null,2);
  renderMatchEditor(normalized,inlineEditor,false);
  preview.replaceChildren();if(!quickReview)input.focus();
 }
 function wikipediaSearchUrl(){
  const query=[event.title||event.name,event.company||event._company,event.date].filter(Boolean).join(' ')+' wrestling';
  return 'https://en.wikipedia.org/w/index.php?search='+encodeURIComponent(query);
 }
 function showWikipediaCardFallback(container){
  container.replaceChildren();
  if(rumbleMode){
   container.append(el('p','A revisão manual de Royal Rumble mantém os participantes ocultos. Use os rótulos genéricos do card para preservar a preferência antisspoiler.','jc-note'));
   return;
  }
  const box=el('section','','jc-panel'),heading=el('strong','Card não encontrado automaticamente — colar do CAGEMATCH ou Wikipedia');
  const note=el('p','Abra a página do evento no CAGEMATCH ou na Wikipedia, copie o trecho do card (incluindo Matchguide Rating, votos e WON quando aparecerem) e cole abaixo. A conversão apenas prepara o JSON: nada é publicado até você revisar e confirmar.','jc-note');
  const article=field(box,'URL do artigo Wikipedia que você consultou');article.type='url';article.value=wiki.value||'';
  const open=el('a','Pesquisar este evento na Wikipedia ↗','act secondary');open.target='_blank';open.rel='noopener noreferrer';
  const updateLink=()=>{const value=article.value.trim();let valid=false;try{const url=new URL(value);valid=url.protocol==='https:'&&/^[a-z]{2,3}\.wikipedia\.org$/i.test(url.hostname)&&url.pathname.startsWith('/wiki/');if(valid)open.href=url.href;}catch{}if(!valid)open.href=wikipediaSearchUrl();open.textContent=valid?'Abrir artigo na Wikipedia ↗':'Pesquisar este evento na Wikipedia ↗';};
  article.addEventListener('input',()=>{wiki.value=article.value.trim();updateLink();});
  const pasted=field(box,'Texto copiado da tabela ou lista de lutas','textarea');pasted.rows=8;pasted.placeholder='Cole aqui o conteúdo copiado do CAGEMATCH ou da Wikipedia…';
  const message=el('p','Aguardando o texto da Wikipedia.','jc-note');message.setAttribute('role','status');
  let clipboardHtml='';
  pasted.addEventListener('paste',event=>{
   clipboardHtml=event.clipboardData?.getData('text/html')||'';
   const plain=event.clipboardData?.getData('text/plain')||'';
   if(plain){event.preventDefault();pasted.value=plain;}
   message.textContent='Texto colado. Clique em “Converter para JSON editável”.';
  });
  const convert=button('Converter para JSON editável',()=>{
   const matches=parseWikipediaCardPaste(pasted.value,clipboardHtml);
   if(!matches.length){message.textContent='Não encontrei linhas de luta reconhecíveis. Copie a tabela/lista do card ou ajuste manualmente o JSON abaixo.';return;}
   const articleUrl=article.value.trim();
   if(articleUrl){wiki.value=articleUrl;sourceValue=cleanHttpsSource(articleUrl)||sourceValue;}
   stagedCardMatches=matches.map(item=>({...item}));
   fill(matches,articleUrl,'card');
   importBox.open=true;
   message.textContent=matches.length+' luta(s) convertidas. Edite o JSON ou use os lápis abaixo e depois clique em “Gerar prévia”.';
   input.scrollIntoView({block:'nearest'});
  });
  box.append(heading,note,open,article,pasted,el('p','Dica: a colagem CAGEMATCH também reconhece Matchguide Rating, votos, referência da luta e estrelas WON.','jc-note'),convert,message);
  updateLink();container.append(box);
 }
  function stage(kind,label,provider=''){
  const key=kind+'|'+provider;
  if(jobs.has(key))return jobs.get(key);
  sections.get(key)?.remove();
  const {section,status,rows}=createStatus(label);output.append(section);sections.set(key,section);
  const promise=new Promise(resolve=>{
   function draw(value){
    if(!active()){resolve();return;}
    const at=value.result||{};
    const pending=['queued','working'].includes(value.status);
    const found=(at.rows||[]).filter(m=>provider==='both'?(Number.isFinite(m.stars)||Number.isFinite(m.cage)):provider==='won'?Number.isFinite(m.stars):Number.isFinite(m.cage));
    status.textContent=kind==='guide'&&value.status==='done'?(found.length?`${found.filter(m=>Number.isFinite(m.stars)).length} WON · ${found.filter(m=>Number.isFinite(m.cage)).length} CAGEMATCH`:'Sem nota verificada'):cageJobText(value); if(kind==='event'&&value.status!=='done'&&Number.isFinite(at.score))status.textContent+=' · Nota disponível: '+at.score+'/10';
    if(!pending&&kind==='guide'&&value.status!=='done'&&at.providers?.won?.found)status.textContent='WON disponível · CAGEMATCH: '+(at.providers.cagematch?.message||'consulte o estado abaixo');
    rows.replaceChildren();
    if(!pending&&at.providers){
     const summary=el('div','','rc5-provider-summary');
     for(const [key,caption] of [['won','WON'],['cagematch','CAGEMATCH']]){
      const info=at.providers[key];if(!info)continue;
      summary.append(el('p',caption+' · '+(info.message||info.state),'jc-note'));
     }
     rows.append(summary);
    }
    if(kind==='card'&&at.source?.startsWith('https://en.wikipedia.org/wiki/'))wiki.value=at.source;
    if(kind==='card'&&!at.rows?.length&&!pending){
     showWikipediaCardFallback(rows);
    }
    if(kind==='card'&&at.rows?.length){
     status.textContent=(at.saved?'Card completo salvo e vinculado · ':'Card candidato · ')+at.rows.length+' lutas encontradas · '+(at.message||'Confira a cobertura');
     const list=el('ol');for(const m of at.rows)list.append(el('li',m.label+(m.stipulation?' · '+m.stipulation:'')));
     rows.append(list);
     if(at.evidence?.dropped?.length){const det=el('details');det.append(el('summary',at.evidence.dropped.length+' linhas não interpretadas (podem conter spoilers)'));for(const x of at.evidence.dropped)det.append(el('p',x.reason+' · '+(x.row||[]).join(' | ')));rows.append(det)}
     if(at.saved){rows.append(button('Atualizar card do show',onSaved));}
     else rows.append(button('Revisar e mesclar',()=>fill(at.rows,at.source)));
    }
    if(kind==='guide'&&found.length){
     const list=el('ol');
     for(const m of found)list.append(el('li',m.label+' · '+[Number.isFinite(m.stars)?'WON '+m.stars+'★':'',Number.isFinite(m.cage)?'CAGEMATCH '+m.cage+'/10':''].filter(Boolean).join(' · ')));
     rows.append(list);
     if(value.status==='done'||at.independentWon?.saved||at.providers?.won?.found)rows.append(button('Atualizar notas do show',onSaved));
     else rows.append(button('Revisar notas para importar',()=>fill(found,at.reference||selectedSource(found)||found[0].source||found[0].cageSource,'merge')));
    }
    if(at.choices?.length){
     for(const url of at.choices){
      const link=el('a','Conferir referência ↗','act secondary');link.href=url;link.target='_blank';link.rel='noopener noreferrer';
      rows.append(link,button('Consultar esta referência',()=>{reference.value=url;stage(kind,label,provider);}));
     }
    }
    if(!pending||(value.status==='queued'&&Number(value.nextAt||at.nextAt)*1000>Date.now())){
     resolve();
     if((kind==='event'&&Number.isFinite(at.score))||(kind==='guide'&&(value.status==='done'||at.independentWon?.saved)))R.jcRefreshSummaries?.(true);
    }
   }
   (async()=>{
    try{
     await ensureReady();
     if(!active()){resolve();return;}
     if(kind==='card'){
      let data=await R.jojoAccount('community_rc5_mass_cards_manual_card',{id:event.id,wiki:wiki.value.trim()});draw(data);
      const deadline=Date.now()+120000;
      while(active()&&data.status==='working'&&data.job&&Date.now()<deadline){await new Promise(r=>setTimeout(r,1500));data=await R.jojoAccount('community_rc5_mass_cards_manual_card',{id:event.id,card_job:data.job});draw(data);}
      if(data.status==='working'&&active())status.textContent='Consulta ainda em execução. Clique novamente para recuperar o resultado.';
      resolve();return;
     }
     const data=await requestCage(R,{id:event.id,kind,provider,reference:reference.value.trim()});
     draw(data);
     if(active()&&!(data.status==='queued'&&Number(data.nextAt||data.result?.nextAt)*1000>Date.now()))watchCageJob(R,data,active,draw,resolve);
    }catch(e){if(active())status.textContent=e.message;resolve();}
   })();
  }).finally(()=>jobs.delete(key));
  jobs.set(key,promise);return promise;
 }
 const general=async()=>{sections.get('web-show')?.remove();const box=el('section','','rc5-stage');sections.set('web-show',box);output.append(box);box.append(el('strong','Nota geral do show · CAGEMATCH'));const score=field(box,'Nota geral (0–10)');score.type='number';score.min=0;score.max=10;score.step='.01';const ref=field(box,'Referência exata do show');ref.type='url';ref.value=reference.value;const msg=el('p','','jc-note');const search=bindShowSearch(R,event,score,ref,msg);box.append(search,button('Salvar nota geral verificada',async()=>{if(!active()||score.value===''||!confirm('Confirma a nota geral e referência?'))return;try{await R.jojoAccount('community_sync1928_event_cage_set',{id:event.id,score:Number(score.value),reference:ref.value,verified:true});msg.textContent='Nota geral salva.';R.jcRefreshSummaries?.(true);await onSaved();}catch(e){msg.textContent=e.message;}}),msg);};
 const card=async()=>{await stage('card','Metadados do card');if(!syncing&&active()&&sections.get('card|')?.textContent.includes('Card completo salvo e vinculado'))await onSaved();};
 const matchNotes=async()=>{if(jobs.has('web-card'))return jobs.get('web-card');sections.get('web-card')?.remove();const box=el('section','','rc5-stage');output.append(box);sections.set('web-card',box);const promise=(async()=>{await ensureReady();if(active())await searchCardNotes(R,event.id,box,()=>active()&&box.isConnected,onSaved,reference.value.trim());})().catch(e=>{if(active())box.textContent=e.message;}).finally(()=>jobs.delete('web-card'));jobs.set('web-card',promise);return promise;};
 let syncing=false;
 if(quickReview){
  // A revisão rápida trabalha só com a prévia e o botão de confirmação abaixo.
 }else if(rumbleMode){
  actions.append(button('Buscar nota do show (CAGEMATCH)',general));
 }else{
  actions.append(button('Buscar notas das lutas (WON + CAGEMATCH)',matchNotes),button('Buscar card',card),button('Buscar nota do show (CAGEMATCH)',general),button('Consultar card e notas locais',async()=>{
   if(syncing)return;syncing=true;
   try{
    output.replaceChildren();
    // The public provider shares a clock. Keep stages visible when the second
    // request needs a later window, while the card and local data still resolve.
    await card();if(!active())return;
    await matchNotes();if(!active())return;
    await general();
   }finally{syncing=false;}
  }));
 }
 if(!quickReview&&onEdit)actions.append(button('Editar card existente',onEdit));
 if(!quickReview&&onVideos){
  const videos=button('Procurar vídeos das lutas no Garimpo',async()=>{
   if(videos.disabled)return;videos.disabled=true;
   const {section,status}=createStatus('Vídeos das lutas');output.append(section);
   try{await ensureReady();const r=await onVideos();if(active())status.textContent=r?.job?`${r.targets} lutas adicionadas ao lote #${r.job} · ${r.skipped||0} ambíguas ignoradas. Confira Garimpo > Fila (respeita a pausa global).`:'Busca adicionada à fila do Garimpo.';}
   catch(e){if(active())status.textContent=e.message;}
   finally{videos.disabled=false;}
  });
  actions.append(videos);
 }
 if(initialMatches?.length){
  fill(initialMatches,initialSource);
  if(initialSource?.startsWith('https://en.wikipedia.org/wiki/'))wiki.value=initialSource;
  if(quickReview){
   Promise.resolve().then(()=>{if(active())previewBtn.click();});
  }
 }
 let contextLoaded=false;
 async function loadContext(){
  if(quickReview||contextLoaded||!active())return;contextLoaded=true;
  try{await ensureReady();if(!active())return;const d=await R.jojoAccount('community_rc5_card_context',{id:event.id});if(!active())return;
   if(!wiki.value&&d.source?.startsWith('https://en.wikipedia.org/wiki/'))wiki.value=d.source;
   if(!reference.value&&d.reference)reference.value=d.reference;
   if(d.rows?.length&&d.status==='review'){
    if(rumbleMode)previous.replaceChildren(el('p','Já existe um card candidato anterior. Detalhes de participantes ocultados para evitar spoilers da Royal Rumble.','jc-note'));
    else previous.replaceChildren(el('p',d.rows.length+' lutas candidatas já encontradas pela Administração.'),button('Rever candidato encontrado',()=>fill(d.rows,d.source)));
   }
  }catch(e){contextLoaded=false;if(active())previous.textContent='Não foi possível recuperar a referência existente: '+e.message;}
 }
 panel.addEventListener('toggle',()=>{if(panel.open)loadContext();});
 if(panel.open)loadContext();
 if(initial==='card')card();
 return panel;
}

