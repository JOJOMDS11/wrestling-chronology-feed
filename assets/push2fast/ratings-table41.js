import {datesIn} from './rating-context40.js?v=2026120242';

const norm=value=>String(value||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const unique=values=>[...new Set(values.filter(Boolean))];
const clean=value=>String(value||'').replace(/[\u200b\u200c\u200d\u2060\ufeff]/g,'').replace(/\s+/g,' ').trim();
const edition=value=>norm(value).replace(/^(?:stardom|njpw|wwe|wwf|aew|nxt|roh|tna|wcw|ecw)\s+/,'').replace(/\s+(?:19|20)\d{2}$/,'');
const includes=(text,phrase)=>!!phrase&&(' '+norm(text)+' ').includes(' '+norm(phrase)+' ');

function columns(headers){
 const h=headers.map(norm);
 const find=re=>h.findIndex(x=>re.test(x));
 return {
  match:find(/\b(luta|match|bout|fight|card)\b/),
  cage:find(/cagematch|matchguide|match guide/),
  won:find(/\bwon\b|meltzer|observer newsletter/),
  votes:find(/votes|votos/)
 };
}
function exactEdition(context,event){
 const text=String(context||'');
 const dates=datesIn(text);
 if(!event?.date||dates.length!==1||dates[0]!==event.date)return false;
 const key=edition(event.title);
 if(!key||!includes(text,key))return false;
 const company=norm(event.company||event._company);
 const aliases={stardom:['stardom','world wonder ring stardom'],njpw:['njpw','new japan pro wrestling','新日本プロレス'],aew:['aew','all elite wrestling'],wwe:['wwe','world wrestling entertainment','wwf'],roh:['roh','ring of honor'],tna:['tna','impact wrestling'],nxt:['nxt','wwe'],wcw:['wcw'],ecw:['ecw']};
 if(company){
  const expected=aliases[company]||[company];
  const found=expected.some(alias=>includes(text,alias));
  if(!found&&/\b(?:promotion|company|empresa)\s*:/i.test(text))return false;
 }
 return true;
}
function sides(label){
 let value=clean(label);
 value=value.split(/\s+[–—]\s+/).pop()||value;
 value=value.replace(/\([^)]*\)/g,' ').replace(/\b(?:championship|title|match|bout|fight|cagematch|matchguide|won|rating)\b/gi,' ');
 return value.split(/\s+(?:vs\.?|versus|v\.)\s+/i).map(x=>norm(x).trim()).filter(Boolean);
}
function participantKey(side){
 let value=norm(side);
 const aliases={
  'ftr':['dax harwood','cash wheeler'],
  'house of black':['malakai black','brody king','buddy matthews'],
  'the acclaimed':['max caster','anthony bowens'],
  'blackpool combat club':['jon moxley','bryan danielson','claudio castagnoli','wheeler yuta'],
  'the elite':['kenny omega','matt jackson','nick jackson'],
  'best friends':['chuck taylor','trent beretta','orange cassidy'],
  'dark order':['evil uno','alex reynolds','john silver'],
  'jericho appreciation society':['chris jericho','sammy guevara','daniel garcia','angelo parker','matt menard']
 };
 for(const [alias,members] of Object.entries(aliases))if(value.includes(norm(alias))){value=value.replace(norm(alias),' ')+' '+members.join(' ');}
 return value.replace(/\b(?:the|and|with|versus|vs)\b/g,' ').split(/\s+/).filter(Boolean).sort().join(' ');
}
function sameMatch(rowLabel,match){
 const a=clean(rowLabel),b=clean(match?.label||match?.match||'');
 if(!a||!b)return false;
 const an=norm(a),bn=norm(b);
 if(an===bn)return true;
 const aSides=sides(a),bSides=sides(b);
 if(aSides.length>=2&&bSides.length>=2){
  return aSides.length===bSides.length&&aSides.map(participantKey).sort().every((side,index)=>side===bSides.map(participantKey).sort()[index]);
 }
 const types=['blackjack battle royale','battle royal','battle royale','anarchy in the arena','casino battle royale','ladder match','royal rumble'];
 for(const type of types){
  if(an.includes(type)&&bn.includes(type))return true;
  if(an.includes(type)&&norm(match?.stipulation||'').includes(type))return true;
 }
 const stip=norm(match?.stipulation||'');
 return !!stip&&types.some(type=>an.includes(type)&&stip.includes(type));
}
function numericCell(value){
 const text=clean(value);
 if(!text||/não elegível|nao elegivel|not eligible|—|^-$|n\/a/i.test(text))return null;
 const m=text.match(/(?<![\d.,])(?:10|[0-9])(?:[.,]\d{1,2})?(?![\d.,])/);
 if(!m)return null;
 const n=Number(m[0].replace(',','.'));
 return Number.isFinite(n)&&n>=0&&n<=10?n:null;
}
function voteCount(value){
 const text=clean(value);
 const m=text.match(/(?:\(\s*([\d.,]+)\s*(?:votes?|votos)\s*\)|\b([\d.,]+)\s*(?:votes?|votos)\b)/i);
 if(!m)return null;
 const n=Number((m[1]||m[2]).replace(/[.,](?=\d{3}\b)/g,'').replace(',','.'));
 return Number.isSafeInteger(n)&&n>=0?n:null;
}
function wonValues(value,parse){
 if(!clean(value)||/^(?:—|-|n\/a)$/i.test(clean(value)))return [];
 const parsed=parse('WON rating: '+clean(value),'','match');
 return unique(parsed.won||[]);
}
function asUrl(item){return typeof item==='string'?item:String(item?.url||'');}
function rowReferences(row,cols,kind,canonical){
 const wonRefs=[],cageRefs=[],eventRefs=[];
 for(const item of row.links||[]){
  const url=asUrl(item),col=Number.isInteger(item?.col)?item.col:-1;
  const cage=canonical(url,kind,'cage');
  const won=canonical(url,kind,'won');
  const event=canonical(url,'show','event');
  if(col===cols.cage){if(cage)cageRefs.push(cage);if(event)eventRefs.push(event);}
  else if(col===cols.won){if(won)wonRefs.push(won);if(event)eventRefs.push(event);}
  else if(col<0){
   if(cage)cageRefs.push(cage);
   else if(event)eventRefs.push(event);
   if(won&&!cage)wonRefs.push(won);
  }else{
   if(cage)cageRefs.push(cage);
   else if(event)eventRefs.push(event);
  }
 }
 return {wonRefs:unique(wonRefs),cageRefs:unique(cageRefs),eventRefs:unique(eventRefs)};
}
function textTables(text){
 const lines=String(text||'').replace(/\r/g,'').split('\n');
 const found=[];
 for(let i=0;i<lines.length;i++){
  const line=lines[i];
  if(!line.includes('\t')||!/(?:luta|match|bout|fight)/i.test(line)||!/cagematch|matchguide/i.test(line)||!/(?:\bwon\b|meltzer|observer)/i.test(line))continue;
  const headers=line.split('\t').map(clean),cols=columns(headers);
  if(cols.match<0||cols.cage<0||cols.won<0)continue;
  const rows=[{cells:headers,links:[],header:true}];
  for(let j=i+1;j<lines.length&&rows.length<100;j++){
   const value=lines[j];
   if(!value.trim())break;
   if(!value.includes('\t'))break;
   const cells=value.split('\t').map(clean);
   if(cells.length<Math.max(cols.match,cols.cage,cols.won)+1)break;
   rows.push({cells,links:[],header:false});
  }
  if(rows.length>1){
   found.push({context:lines.slice(Math.max(0,i-12),i).join('\n').slice(-5000),rows});
   i+=rows.length-1;
  }
 }
 return found;
}
function parseCapture(raw){
 let data={text:String(raw||''),links:[],tables:[]};
 try{
  const value=JSON.parse(String(raw||''));
  if(value&&typeof value==='object')data={...data,...value};
 }catch{}
 const tables=Array.isArray(data.tables)?data.tables.slice(0,20):[];
 const plain=textTables(data.text||'');
 return {data,text:String(data.text||''),links:Array.isArray(data.links)?data.links:[],tables:[...tables,...plain]};
}

export function tableProposals(raw,rows,event,parse,canonical){
 const capture=parseCapture(raw),proposals=[];
 const scopedEventRefs=unique((capture.data.blocks||[]).filter(block=>exactEdition(block.text,event)).flatMap(block=>(block.links||[]).map(link=>canonical(asUrl(link),'show','event'))));
 for(const table of capture.tables){
  const tableRows=Array.isArray(table.rows)?table.rows:[];
  if(!tableRows.length)continue;
  const header=tableRows.find(row=>row.header)||tableRows[0];
  const cols=columns((header.cells||[]).map(clean));
  if(cols.match<0||cols.cage<0&&cols.won<0)continue;
  const context=String(table.context||'');
  if(!exactEdition(context,event))continue;
  for(const row of tableRows){
   if(row===header||row.header)continue;
   const cells=(row.cells||[]).map(clean);
   const label=cells[cols.match]||'';
   if(!label)continue;
   const matches=(rows||[]).filter(match=>sameMatch(label,match));
   if(matches.length!==1)continue;
   const match=matches[0];
   const won=cols.won>=0?wonValues(cells[cols.won],parse):[];
   const cage=cols.cage>=0?[numericCell(cells[cols.cage])].filter(Number.isFinite):[];
   const votes=cols.votes>=0?voteCount(cells[cols.votes]):voteCount(cells[cols.cage]);
   if(!won.length&&!cage.length)continue;
   const refs=rowReferences(row,cols,'match',canonical);
   const eventRefs=unique([...refs.eventRefs,...scopedEventRefs]);
   const refsLegacy=unique([...refs.cageRefs,...refs.wonRefs]);
   proposals.push({match:String(match.id),kind:'match',label:match.label,won,cage,
    wonRefs:refs.wonRefs,cageRefs:refs.cageRefs,eventRefs,refs:refsLegacy,
    votes,text:cells.join(' | ').slice(0,2400),wonConflict:won.length>1||refs.wonRefs.length>1,
    cageConflict:cage.length>1||refs.cageRefs.length>1,
    conflict:won.length>1||cage.length>1||refs.wonRefs.length>1||refs.cageRefs.length>1});
  }
 }
 return proposals;
}

export function htmlRatingCapture(text,markup){
 const doc=new DOMParser().parseFromString(String(markup||'').slice(0,500000),'text/html');
 const links=node=>[...node.querySelectorAll('a[href]')].slice(0,150).map(a=>({url:a.href,title:clean(a.textContent).slice(0,250)}));
 const tables=[...doc.querySelectorAll('table,[role="table"],[role="grid"]')].slice(0,16).map(table=>{
  const rows=[...table.querySelectorAll('tr,[role="row"]')].slice(0,100).map(row=>{
   const cells=[...row.children].filter(node=>node.matches('td,th,[role="cell"],[role="columnheader"],[role="rowheader"],[role="gridcell"]'));
   const visible=cells.filter(node=>node.getClientRects().length);
   return {cells:visible.slice(0,14).map(node=>clean(node.textContent).slice(0,500)),
    links:visible.slice(0,14).flatMap((node,col)=>[...node.querySelectorAll('a[href]')].map(a=>({url:a.href,title:clean(a.textContent).slice(0,250),col}))).slice(0,30),
    header:visible.length>0&&visible.every(node=>node.matches('th,[role="columnheader"]'))};
  }).filter(row=>row.cells.length>=2);
  const before=[];
  for(let node=table,depth=0;node&&depth<4;node=node.parentElement,depth++){
   for(let prev=node.previousElementSibling,n=0;prev&&n<4;prev=prev.previousElementSibling,n++){
    if(prev.matches('table,[role="table"],[role="grid"]')||prev.querySelector('table,[role="table"],[role="grid"]'))break;
    const value=clean(prev.innerText||'');if(value.length<2500)before.unshift(value);
   }
  }
  const parent=table.closest('section,article,[role="main"]')||table.parentElement;
  const parentText=String(parent?.innerText||'').split(/\r?\n/).map(line=>clean(line)).filter(Boolean).slice(0,8).join('\n').slice(0,1800);
  const headings=[...doc.querySelectorAll('h1,h2,h3')].filter(h=>h.compareDocumentPosition(table)&Node.DOCUMENT_POSITION_FOLLOWING).slice(-2).map(h=>clean(h.textContent));
  return {context:[...headings,...before,parentText,clean(table.querySelector('caption')?.textContent||'')].filter(Boolean).join('\n').slice(0,7000),rows};
 });
 return JSON.stringify({jojoRatingCapture:5,text:String(text||'').slice(0,250000),tables,links:links(doc)});
}
