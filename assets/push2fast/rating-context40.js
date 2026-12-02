const MONTHS='january february march april may june july august september october november december'.split(' ');
const PT='janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro'.split(' ');
const MONTH=[...MONTHS,...PT].join('|');
const norm=value=>String(value||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const UNIQUE=values=>[...new Set(values)];
const trimText=value=>String(value||'').split(/\n(?=\s*(?:User Comments|Comments by users|Latest comments|Rating by Year|Rating History|Statistics by Year|Comentários de usuários)\b)/i)[0].slice(0,250000);
const matchRef=value=>typeof value==='string'?value:value?.url;
const identityTitle=value=>norm(value).replace(/^(?:stardom|njpw|wwe|wwf|aew|nxt|roh|tna|wcw|ecw)\s+/,'').replace(/ (?:19|20)\d\d$/,'');
const includes=(text,phrase)=>(' '+text+' ').includes(' '+phrase+' ');
const iso=(y,m,d)=>[String(y),String(m).padStart(2,'0'),String(d).padStart(2,'0')].join('-');

export function datesIn(text){
 const dates=[];
 for(const m of String(text).matchAll(/\b((?:19|20)\d{2})-(\d\d)-(\d\d)\b/g))dates.push(iso(m[1],m[2],m[3]));
 for(const m of String(text).matchAll(/\b(\d{1,2})[./](\d{1,2})[./]((?:19|20)\d{2})\b/g))if(+m[2]<=12&&+m[1]<=31)dates.push(iso(m[3],m[2],m[1]));
 const clean=String(text).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
 const month=m=>(MONTHS.includes(m)?MONTHS.indexOf(m):PT.indexOf(m))+1;
 for(const m of clean.matchAll(new RegExp('\\b('+MONTH+')\\s+(\\d{1,2}),?\\s+((?:19|20)\\d{2})\\b','g')))dates.push(iso(m[3],month(m[1]),m[2]));
 for(const m of clean.matchAll(new RegExp('\\b(\\d{1,2})\\s+(?:de\\s+)?('+MONTH+')\\s+(?:de\\s+)?((?:19|20)\\d{2})\\b','g')))dates.push(iso(m[3],month(m[2]),m[1]));
 return UNIQUE(dates);
}
function sides(label){
 return String(label).split(/\s+(?:vs\.?|versus|contra)\s+/i).map(side=>{
  const full=side.match(/^.+?\(([^()]+)\)$/);
  const cleaned=(full&&/[,&]|\band\b/i.test(full[1])?full[1]:side).replace(/\s*\((?:c|w\/[^()]*|with [^()]*)\)/gi,'');
  return cleaned.split(/\s*&\s*|,\s*(?:and\s+)?|\s+and\s+/i).map(norm).filter(Boolean);
 }).filter(side=>side.length);
}
function blocks(raw){
 let data;
 try{data=JSON.parse(raw);}catch{data={text:raw};}
 if(!data||typeof data!=='object')data={text:raw};
 const links=Array.isArray(data.links)?data.links.slice(0,150):[];
 const result=[];
 for(const b of Array.isArray(data.blocks)?data.blocks.slice(0,100):[]){
  if(typeof b?.text==='string'&&b.text.trim())result.push({text:trimText(b.text),links:Array.isArray(b.links)?b.links.slice(0,20):[]});
 }
 const text=trimText(typeof data.text==='string'?data.text:raw);
 if(text&&(!result.length||datesIn(text).length===1)){
  const groups=text.split(/\n\s*\n+|\n(?=\s*https:\/\/(?:www\.)?cagematch\.net\/\?id=)/i);
  for(const segment of groups){
   if(!segment.trim())continue;
   result.push({text:segment,links:groups.length===1?[...links,data.page].filter(Boolean):[]});
  }
  if(groups.length>1&&datesIn(text).length===1)result.push({text,links:[...links,data.page].filter(Boolean)});
 }
 // Titles are independent identity evidence only. Scores are read from the associated text.
 return {blocks:result,links,page:data.page||''};
}
function sameIdentity(text,event,label,kind){
 const days=datesIn(text);
 if(!event?.date||days.length!==1||days[0]!==event.date)return false;
 const key=identityTitle(event.title);
 const content=norm(text);
 if(!key||!includes(content,key))return false;
 const league=norm(event.company||event._company);
 const companyAliases={stardom:['stardom','world wonder ring stardom'],njpw:['njpw','new japan pro wrestling'],aew:['aew','all elite wrestling'],wwe:['wwe','world wrestling entertainment'],roh:['roh','ring of honor']};
 const explicit=String(text).match(/(?:^|\n)\s*(?:Promotion|Company|Empresa):\s*([^\n|]{1,120})/i);
 if(explicit&&league&&!(companyAliases[league]||[league]).some(value=>includes(norm(explicit[1]),value)))return false;
 if(kind==='show')return !/\b(?:Matchguide|Match type:|Fixture:|WON rating:)\b/i.test(text);
 const teams=sides(label);
 return teams.length>=2&&teams.every(side=>side.every(name=>name.length>=2&&includes(content,name)));
}
function inText(text){
 return [...text.matchAll(/https:\/\/[^\s<>"'\])]+/gi)].map(m=>m[0].replace(/[.,;]+$/,''));
}

export function collectRatingProposals(raw,event,label,kind,parse,canonical){
 const capture=blocks(String(raw||'').slice(0,300000));
 const candidates=[];
 const identities=(items)=>items.map(x=>typeof x==='object'&&x?String(x.title||'')+' '+String(x.context||''):'' );
 const refsFor=(items,field)=>UNIQUE(items.map(x=>canonical(matchRef(x)||'',kind,field)).filter(Boolean));
 for(const block of capture.blocks){
  const sources=[...block.links,...inText(block.text)];
  const cageRefs=refsFor(sources,'cage');
  const wonRefs=refsFor(sources,'won');
  const eventRefs=refsFor(sources,'event');
  // A single field cannot be attributed to multiple competing pages.
  if(cageRefs.length>1||wonRefs.length>1)continue;
  const context=[block.text,...identities(block.links)].join('\n');
  const exact=sameIdentity(context,event,label,kind);
  if(!exact)continue;
  // Whole-card snippets are retained only as a review proposal. The card-table
  // parser below performs the one-row-to-one-match association before saving.
  const found=parse(block.text,'',kind);
  if(found.won.length||found.cage.length){
   candidates.push({ref:cageRefs[0]||'',refs:cageRefs,wonRefs,cageRefs,eventRefs,
    won:found.won,cage:found.cage,votes:null,text:block.text.slice(0,3500)});
  }
 }
 const refs=UNIQUE(candidates.flatMap(c=>c.cageRefs||[]));
 const wonRefs=UNIQUE(candidates.flatMap(c=>c.wonRefs||[]));
 const eventRefs=UNIQUE(candidates.flatMap(c=>c.eventRefs||[]));
 const won=UNIQUE(candidates.flatMap(c=>c.won)),cage=UNIQUE(candidates.flatMap(c=>c.cage));
 return {refs,wonRefs,cageRefs:refs,eventRefs,won,cage,
  conflict:won.length>1||cage.length>1||refs.length>1||wonRefs.length>1,candidates};
}
