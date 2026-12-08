const E=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
const B=(text,fn)=>{const n=E('button',text,'act secondary');n.type='button';n.onclick=fn;return n;};

export const CAGEMATCH_MIN_EVENT_VOTES=25;

const COMPANY_ALIASES={
 wwe:['wwe','wwf','world wrestling entertainment','world wrestling federation'],
 nxt:['nxt'],
 wcw:['wcw','world championship wrestling'],
 ecw:['ecw','extreme championship wrestling'],
 tna:['tna','impact wrestling','total nonstop action'],
 njpw:['njpw','new japan pro wrestling','new japan'],
 aew:['aew','all elite wrestling'],
 stardom:['stardom','world wonder ring stardom'],
 noah:['noah','pro wrestling noah','prowrestling noah'],
 ajpw:['ajpw','all japan pro wrestling','all japan'],
 roh:['roh','ring of honor'],
 nwa:['nwa','national wrestling alliance'],
 aaa:['aaa','lucha libre aaa','lucha libre triple a'],
 ddt:['ddt','ddt pro wrestling'],
 cmll:['cmll','consejo mundial de lucha libre'],
 dragongate:['dragon gate','dragongate'],
 tjpw:['tjpw','tokyo joshi pro wrestling'],
 gcw:['gcw','game changer wrestling'],
 wxw:['wxw','westside xtreme wrestling'],
 mlw:['mlw','major league wrestling'],
 ovw:['ovw','ohio valley wrestling'],
 lucha:['lucha underground'],
 pwg:['pwg','pro wrestling guerrilla']
};
const STOP_WORDS=new Set(['the','and','of','for','at','in','on','a','an','wrestling','event','show','ppv','ple','premium','live','pay','per','view','special','final','night','day']);
const clean=value=>String(value??'').replace(/[\u200b-\u200d\ufeff\u00a0]/g,' ').replace(/\s+/g,' ').trim();
const norm=value=>clean(value).toLowerCase().replace(/&/g,' and ').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const cmNorm=value=>norm(value).replace(/\b(?:19|20)\d{2}\b/g,' ').replace(/\s+/g,' ').trim();
function toEuropeanDate(value){
 const raw=clean(value);
 let match=raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
 if(match)return match[3]+'.'+match[2]+'.'+match[1];
 match=raw.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
 if(!match)return '';
 const day=Number(match[1]),month=Number(match[2]),year=Number(match[3]);
 const date=new Date(Date.UTC(year,month-1,day));
 return date.getUTCFullYear()===year&&date.getUTCMonth()===month-1&&date.getUTCDate()===day?raw:'';
}
function toIsoDate(value){
 const match=clean(value).match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
 return match?match[3]+'-'+match[2]+'-'+match[1]:'';
}
export function normalizeCagematchTop100(raw){
 const input=Array.isArray(raw)?raw:raw?.records;
 if(!Array.isArray(input))throw new Error('O JSON não contém a lista de eventos do CAGEMATCH.');
 if(!input.length||input.length>100)throw new Error('A exportação precisa conter de 1 a 100 registros das estatísticas CAGEMATCH.');
 const seen=new Set(),records=[];
 for(const item of input){
  if(!item||typeof item!=='object')continue;
  const id=clean(item.cagematchEventId||item.eventId||item.event_id);
  const title=clean(item.title||item.label);
  const promotion=clean(item.promotion||item.company);
  const date=toEuropeanDate(item.date);
  const rating=Number(String(item.rating??'').replace(',','.'));
  const votes=Number(item.votes);
  if(!/^\d+$/.test(id)||!title||!date||!Number.isFinite(rating)||rating<0||rating>10||!Number.isInteger(votes)||votes<0||seen.has(id))continue;
  seen.add(id);
  records.push({cagematchEventId:id,title,promotion,date,rating:Number(rating.toFixed(2)),votes,sourceUrl:'https://www.cagematch.net/?id=1&nr='+id});
 }
 if(!records.length)throw new Error('A exportação não contém nenhuma linha válida das estatísticas CAGEMATCH.');
 return records;
}
function aliasesFor(company){return COMPANY_ALIASES[company]||[company];}
function companyForRecord(record,codes){
 const title=' '+norm(record.title||'')+' ';
 // CAGEMATCH may credit NXT events to WWE. The explicit NXT brand in the event
 // title takes precedence over the parent promotion for catalogue lookup.
 if(codes.includes('nxt')&&title.includes(' nxt '))return 'nxt';
 const haystack=' '+norm((record.promotion||'')+' '+(record.title||''))+' ';
 const matches=[];
 for(const code of codes){
  for(const alias of aliasesFor(String(code).toLowerCase())){
   const phrase=norm(alias);
   if(phrase&&haystack.includes(' '+phrase+' '))matches.push({code:String(code).toLowerCase(),length:phrase.length});
  }
 }
 matches.sort((a,b)=>b.length-a.length);
 return matches[0]?.code||'';
}
function tokens(value,company){
 let text=' '+cmNorm(value)+' ';
 for(const alias of aliasesFor(company)){
  const phrase=norm(alias);
  if(phrase)text=text.replace(' '+phrase+' ',' ');
 }
 return text.trim().split(/\s+/).filter(token=>token&&!STOP_WORDS.has(token));
}
function titleScore(expected,found,company){
 const left=tokens(expected,company),right=tokens(found,company);
 if(!left.length||!right.length)return 0;
 const rightSet=new Set(right),intersection=new Set(left.filter(token=>rightSet.has(token))).size;
 const coverage=intersection/left.length;
 const dice=(2*intersection)/(left.length+right.length);
 const reverseCoverage=intersection/right.length;
 return Math.max(coverage,reverseCoverage,dice*.85);
}
function ratedKey(item){
 const company=String(item.company||item._company||'').toLowerCase();
 const date=String(item.date||'').slice(0,10);
 return [company,date,cmNorm(item.title||item.label)].join('|');
}
function isCagematchEventRating(item){
 if(item?.ratingType!=='event')return false;
 return [item.provider,item.source,item.sourceName,item.ratingSource,item.label,item.cageSource,item.sourceUrl,item.url]
  .some(value=>String(value||'').toLowerCase().includes('cagematch'));
}
function hasSavedCagematchEventRating(item){
 const cage=item?.cage;
 const rawScore=cage&&typeof cage==='object'?cage.score:(cage??item?.cageScore);
 const score=rawScore==null||rawScore===''?NaN:Number(rawScore);
 const reference=String(cage&&typeof cage==='object'?(cage.reference||cage.source||''):(item?.cageReference||item?.cagematchUrl||'')).trim();
 if(!Number.isFinite(score)||!reference)return false;
 try{
  const url=new URL(reference);
  return url.protocol==='https:'&&['www.cagematch.net','cagematch.net'].includes(url.hostname.toLowerCase())&&
   url.searchParams.get('id')==='1'&&/^\d+$/.test(url.searchParams.get('nr')||'');
 }catch{return false;}
}

function cagematchStatsListName(raw){
 const name=clean(raw?.list||'');
 if(name&&!/^(?:wrestlers|cagematch|cagematch statistics|top lists?)$/i.test(name))return name;
 try{
  const page=new URL(String(raw?.pageUrl||'')).searchParams.get('page');
  if(page)return 'CAGEMATCH Statistics · page '+page;
 }catch{}
 return 'CAGEMATCH Statistics';
}
function top100ProgressKey(listName){
 const slug=norm(listName||'Top 100 - only Pay Per Views').replace(/\s+/g,'-').slice(0,90)||'top-100';
 return 'jojo_cagematch_top100_saved_v1_'+slug;
}
export function loadCagematchTop100SavedIds(listName,storage=globalThis.localStorage){
 try{
  const saved=JSON.parse(storage?.getItem(top100ProgressKey(listName))||'{}')?.saved||{};
  return new Set(Object.keys(saved).filter(id=>/^\d+$/.test(id)));
 }catch{return new Set();}
}
export function rememberCagematchTop100Saved(listName,item,storage=globalThis.localStorage){
 const id=String(item?.cagematchEventId||'');
 if(!/^\d+$/.test(id)||!storage?.getItem||!storage?.setItem)return false;
 try{
  const key=top100ProgressKey(listName),data=JSON.parse(storage?.getItem(key)||'{}');
  data.version=1;data.list=String(listName||'Top 100 - only Pay Per Views');
  data.saved=data.saved&&typeof data.saved==='object'?data.saved:{};
  data.saved[id]={eventId:String(item.event_id||''),company:String(item.company||''),date:String(item.date||''),
   title:String(item.title||''),score:Number(item.score),votes:Number(item.votes),savedAt:new Date().toISOString()};
  storage?.setItem(key,JSON.stringify(data));return true;
 }catch{return false;}
}

function isPpv(item,R){
 try{if(typeof R?.isPpv==='function'&&R.isPpv(item))return true;}catch{}
 return String([item.kind,item.type,item.show,item.title,item.description].join(' ')).toLowerCase().match(/\b(ppv|ple|pay per view|premium live event)\b/)!==null;
}

const PAGE_FOUR_PREVIOUSLY_SAVED_IDS=new Set([
 '97751','120240','2196','66471','381208','458185','85354','369565','2390','356443',
 '392376','97756','49360','440700','2850','401915','374482','2326','2341','374493'
]);
export function seedPreviouslySavedPageFourBatch(raw,records,storage=globalThis.localStorage){
 const listName=String(raw?.list||raw?.source||'');
 if(listName!=='Top 100 - only Pay Per Views'||!/[?&]page=4(?:&|$)/.test(String(raw?.pageUrl||'')))return loadCagematchTop100SavedIds(listName,storage);
 const byId=new Map((records||[]).map(item=>[String(item.cagematchEventId),item]));
 for(const id of PAGE_FOUR_PREVIOUSLY_SAVED_IDS){
  const item=byId.get(id);if(!item)continue;
  rememberCagematchTop100Saved(listName,{
   cagematchEventId:id,title:item.title,date:toIsoDate(item.date),
   score:item.rating,votes:item.votes
  },storage);
 }
 return loadCagematchTop100SavedIds(listName,storage);
}


function top100MissingKey(listName){
 const slug=norm(listName||'Top 100 - only Pay Per Views').replace(/\s+/g,'-').slice(0,90)||'top-100';
 return 'jojo_cagematch_top100_missing_v1_'+slug;
}
export function loadCagematchTop100Missing(listName,storage=globalThis.localStorage){
 try{
  const data=JSON.parse(storage?.getItem(top100MissingKey(listName))||'{}');
  return Array.isArray(data.items)?data.items:[];
 }catch{return [];}
}
export function saveCagematchTop100Missing(listName,items,storage=globalThis.localStorage){
 if(!storage?.getItem||!storage?.setItem)return false;
 try{
  const previous=loadCagematchTop100Missing(listName,storage);
  const clean=[...previous,...(Array.isArray(items)?items:[])].filter(item=>/^\d+$/.test(String(item?.cagematchEventId||'')));
  const unique=new Map(clean.map(item=>[String(item.cagematchEventId),{
   cagematchEventId:String(item.cagematchEventId),title:String(item.title||''),
   promotion:String(item.promotion||''),company:String(item.company||''),
   date:String(item.date||''),rating:Number(item.rating),votes:Number(item.votes),
   sourceUrl:String(item.sourceUrl||''),reason:String(item.reason||'')
  }]));
  storage.setItem(top100MissingKey(listName),JSON.stringify({
   version:1,list:String(listName||'Top 100 - only Pay Per Views'),
   updatedAt:new Date().toISOString(),items:[...unique.values()]
  }));
  return true;
 }catch{return false;}
}

export function selectCagematchTop100Candidates(records,catalogRows,existingRows,codes,limit=20,watchIdFn=null,savedCagematchIds=new Set()){
 const ratedRows=(existingRows||[]).filter(isCagematchEventRating);
 const ratedIds=new Set(),ratedKeys=new Set(),ratedCagematchIds=new Set();
 for(const item of ratedRows){
  const id=String(item.event_id||item.id||'');if(id)ratedIds.add(id);
  const key=ratedKey(item);if(key)ratedKeys.add(key);
  const cageId=String(item.cagematchEventId||'');if(cageId)ratedCagematchIds.add(cageId);
 }
 const grouped=new Map();
 for(const item of catalogRows||[]){
  const company=String(item._company||item.company||'').toLowerCase();
  const date=String(item.date||'').slice(0,10);
  if(!company||!date||!item.title)continue;
  if(!grouped.has(company+'|'+date))grouped.set(company+'|'+date,[]);
  grouped.get(company+'|'+date).push({...item,_company:company,date});
 }
 const eligible=[],missingEvents=[],usedCagematch=new Set(),usedEvents=new Set();
 let alreadyRated=0,notInCatalog=0,ambiguous=0,lowVotes=0;
 const markMissing=(record,company,reason)=>missingEvents.push({
  cagematchEventId:String(record.cagematchEventId||''),title:String(record.title||''),
  promotion:String(record.promotion||''),company:String(company||''),date:toIsoDate(record.date),
  rating:Number(record.rating),votes:Number(record.votes),sourceUrl:String(record.sourceUrl||''),reason
 });
 for(const record of records){
  const cageId=String(record.cagematchEventId||'');
  if(!cageId||usedCagematch.has(cageId))continue;
  usedCagematch.add(cageId);
  if(!Number.isInteger(Number(record.votes))||Number(record.votes)<CAGEMATCH_MIN_EVENT_VOTES){lowVotes++;continue;}
  if(savedCagematchIds?.has?.(cageId)){alreadyRated++;continue;}
  const company=companyForRecord(record,codes);
  const date=toIsoDate(record.date);
  if(!company||!date){notInCatalog++;markMissing(record,company,!company?'Empresa não mapeada no catálogo':'Data não reconhecida');continue;}
  const local=grouped.get(company+'|'+date)||[];
  if(!local.length){notInCatalog++;markMissing(record,company,'Nenhum evento da empresa nesta data no acervo');continue;}
  const ranked=local.map(item=>({item,score:titleScore(item.title,record.title,company)}))
   .filter(item=>item.score>=.45).sort((a,b)=>b.score-a.score);
  const exact=ranked.filter(item=>item.score>=.62);
  if(exact.length!==1){
   if(exact.length>1||ranked.length)ambiguous++;
   else {notInCatalog++;markMissing(record,company,'Não foi encontrado título correspondente no acervo nesta data');}
   continue;
  }
  const event=exact[0].item;
  const id=String(typeof watchIdFn==='function'?watchIdFn(event):(event.id||event.event_id||''));
  if(!id)continue;
  const key=ratedKey(event);
  if(ratedIds.has(id)||ratedKeys.has(key)||ratedCagematchIds.has(cageId)||hasSavedCagematchEventRating(event)){alreadyRated++;continue;}
  const dedupeKey=company+'|'+date+'|'+cmNorm(event.title);
  if(usedEvents.has(dedupeKey)){alreadyRated++;continue;}
  usedEvents.add(dedupeKey);
  eligible.push({id,company,title:String(event.title),date,cagematchEventId:cageId,sourceTitle:record.title,sourceDate:record.date});
 }
 const cap=Math.max(1,Math.min(20,Number(limit)||20));
 return {events:eligible.slice(0,cap),allEvents:eligible,missingEvents,eligibleTotal:eligible.length,alreadyRated,notInCatalog,ambiguous,lowVotes,scanned:records.length};
}
async function loadCatalog(R,records,status){
 const codes=[...new Set(records.map(record=>companyForRecord(record,R.codes||[])).filter(Boolean))];
 if(!codes.length)throw new Error('Nenhuma empresa das estatísticas corresponde às empresas disponíveis no catálogo.');
 let completed=0;
 const groups=await Promise.all(codes.map(async code=>{
  const name=R.names?.[code]||code;
  if(status)status.textContent='Carregando catálogo '+name+'…';
  try{
   let rows=await R.fetchCompany(code);
   if(typeof R.mergeUpdates==='function')rows=R.mergeUpdates(code,rows);
   if(typeof R.mergeManualPpvs==='function')rows=R.mergeManualPpvs(code,rows);
   // Keep the actual catalogue company; weekly shows, tournaments and specials are valid matches too.
   return (Array.isArray(rows)?rows:[]).map(item=>({...item,_company:item._company||item.company||code}));
  }catch(error){
   throw new Error('Falha ao carregar o catálogo de '+name+': '+(error?.message||String(error))+' Nenhuma nota foi importada.');
  }finally{
   completed++;
   if(status)status.textContent='Catálogos carregados: '+completed+'/'+codes.length+'…';
  }
 }));
 return groups.flat();
}
export async function syncCagematchEventThenSave(R,event,item){
 if(!event||!R?.jcMeta||!R?.jcCall||!R?.jojoAccount)throw new Error('Evento não localizado para sincronizar com a Oracle.');
 const meta=R.jcMeta(event);
 if(!meta?.id||meta.id!==R.watchId(event))throw new Error('ID canônico do evento inválido; nota não enviada.');
 await R.jcCall('sync',{events:[meta]});
 return R.jojoAccount('community_sync1928_event_cage_set',{
  id:meta.id,score:item.score,reference:item.sourceUrl,verified:true,
  votes:item.votes,cageVotes:item.votes,provider:'CAGEMATCH',cagematchEventId:item.cagematchEventId
 });
}

export async function filterPreviouslySavedCagematchEvents(R,candidates,listName,savedIds=new Set(),limit=20,storage=globalThis.localStorage){
 const selected=[],known=new Set(savedIds||[]);let remoteSaved=0,checked=0;
 for(const item of candidates||[]){
  const cageId=String(item.cagematchEventId||'');
  if(!cageId||known.has(cageId))continue;
  let detail=null;
  try{detail=await R.jcCall('event',{id:item.id});}
  catch(error){
   const message=String(error?.message||error||'');
   if(!/evento não sincronizado|evento não encontrado|event not found|not synchronized/i.test(message))throw error;
  }
  checked++;
  const eventDetail=detail?.event||detail;
  if(eventDetail&&hasSavedCagematchEventRating(eventDetail)){
   known.add(cageId);remoteSaved++;
   rememberCagematchTop100Saved(listName,{cagematchEventId:cageId,event_id:item.id,
    company:item.company,date:item.date,title:item.title,score:eventDetail.cage?.score,votes:eventDetail.cage?.votes},storage);
   continue;
  }
  selected.push(item);
  if(selected.length>=Math.max(1,Math.min(20,Number(limit)||20)))break;
 }
 return {events:selected,remoteSaved,checked,savedIds:known};
}

export function prepareCagematchEventApprovals(found){
 const rows=[],seen=new Set();
 for(const item of Array.isArray(found)?found:[]){
  const eventUrl=String(item?.sourceUrl||'').trim();
  const eventId=String(item?.cagematchEventId||'');
  const eventKey=String(item?.event_id||'').trim();
  const score=Number(item?.score),votes=Number(item?.votes);
  let validUrl=false;
  try{
   const url=new URL(eventUrl);
   validUrl=url.protocol==='https:'&&['www.cagematch.net','cagematch.net'].includes(url.hostname.toLowerCase())&&
    url.searchParams.get('id')==='1'&&url.searchParams.get('nr')===eventId&&!url.hash;
  }catch{}
  if(!eventKey||!/^[0-9]+$/.test(eventId)||!validUrl||!Number.isFinite(score)||score<0||score>10||
   !Number.isInteger(votes)||votes<0||seen.has(eventId))continue;
  seen.add(eventId);
  rows.push({event_id:eventKey,company:String(item.company||''),date:String(item.date||''),title:String(item.title||item.matchedTitle||''),
   score,votes,cagematchEventId:eventId,sourceUrl:eventUrl});
 }
 return rows;
}
export function mountCagematchTop100(R,host){
 const panel=E('section','','jc-panel'),title=E('h4','Conferência de estatísticas CAGEMATCH'),hint=E('p',
  'Compara empresa, data e título com o acervo, incluindo semanais, torneios e especiais. Notas já salvas são puladas; os shows ausentes ficam em uma aba própria. A importação automática exige pelo menos 25 votos; amostras menores permanecem no JSON e não são importadas.',
  'jc-note'),tabs=E('nav','','rc6-tabs'),scanTab=B('Conferir e aprovar',()=>activate('scan')),
  missingTab=B('Fora do acervo (0)',()=>activate('missing')),
  scanPane=E('div'),missingPane=E('section'),file=E('input'),fileLabel=E('label','Arquivo JSON de estatísticas CAGEMATCH '),
  run=B('Conferir próximos 20 shows',execute),status=E('p','Selecione o JSON exportado das estatísticas do CAGEMATCH.','jc-note'),results=E('div');
 file.type='file';file.accept='.json,application/json';file.setAttribute('aria-label','Arquivo JSON do Top 100 CAGEMATCH');
 fileLabel.append(file);status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 tabs.append(scanTab,missingTab);scanPane.append(fileLabel,run,status,results);
 panel.append(title,hint,tabs,scanPane,missingPane);host.append(panel);
 const defaultListName='CAGEMATCH Statistics',lastListStorageKey='jojo_cagematch_stats_last_list_v1';
 let initialListName=defaultListName;
 try{initialListName=localStorage.getItem(lastListStorageKey)||defaultListName}catch{}
 let missingRows=loadCagematchTop100Missing(initialListName),activeTab='scan';
 function drawMissing(){
  missingTab.textContent='Fora do acervo ('+missingRows.length+')';
  missingPane.replaceChildren(E('h4','Shows que não existem no acervo'));
  if(!missingRows.length){missingPane.append(E('p','Nenhum show fora do acervo foi identificado no último JSON conferido.','jc-note'));return;}
  missingPane.append(E('p',missingRows.length+' show(s) guardados para cadastro posterior. As notas, votos, datas e referências CAGEMATCH foram preservadas.','jc-note'));
  const list=E('div');
  for(const item of missingRows){
   const row=E('article','','jc-panel'),name=E('strong',item.title),meta=E('p',[
    item.company?item.company.toUpperCase():'Empresa não mapeada',item.date,
    Number.isFinite(item.rating)?item.rating.toFixed(2)+'/10':'Nota indisponível',
    Number.isFinite(item.votes)?item.votes+' votos':''
   ].filter(Boolean).join(' · '),'jc-note');
   row.append(name,meta,E('p',item.reason||'Não encontrado no acervo.','jc-note'));
   if(item.sourceUrl){const link=E('a','Abrir no CAGEMATCH ↗');link.href=item.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';row.append(link);}
   list.append(row);
  }
  missingPane.append(list);
 }
 function activate(which){
  activeTab=which;scanPane.hidden=which!=='scan';missingPane.hidden=which!=='missing';
  scanTab.setAttribute('aria-pressed',String(which==='scan'));
  missingTab.setAttribute('aria-pressed',String(which==='missing'));
 }
 drawMissing();activate('scan');
 run.disabled=true;file.addEventListener('change',()=>{run.disabled=!file.files?.length;results.replaceChildren();status.textContent='Arquivo selecionado. Clique em “Conferir próximos 20 shows”.';});
 let busy=false;
 async function publishBatch(rows,summary,approve,catalogRows,listName){
  if(busy||!R.jojoIsAdmin?.())return;
  busy=true;approve.disabled=true;run.disabled=true;
  let saved=0,failed=0,progressWarning=false;
  const log=results.querySelector('[data-cagematch-approval-log]');
  for(let index=0;index<rows.length;index++){
   const item=rows[index];
   status.textContent='Salvando nota geral CAGEMATCH '+(index+1)+'/'+rows.length+': '+item.title+'…';
   try{
    const event=(catalogRows||[]).find(row=>String(R.watchId(row))===String(item.event_id));
    if(!event)throw new Error('Evento não localizado no catálogo para sincronização.');
    await syncCagematchEventThenSave(R,event,item);
    saved++;
    if(!rememberCagematchTop100Saved(listName,item))progressWarning=true;
    const line=E('p',item.title+' · '+item.company.toUpperCase()+' · '+item.date+' · '+item.score.toFixed(2)+'/10 · '+item.votes+' votos · salva','jc-note');
    line.dataset.cagematchResult='saved';log?.append(line);
   }catch(error){
    failed++;
    const line=E('p',item.title+' · falhou: '+(error?.message||String(error)),'jc-note');
    line.dataset.cagematchResult='failed';log?.append(line);
   }
  }
  R.jcRefreshSummaries?.(true);
  const remaining=Math.max(0,summary.eligibleTotal-saved);
  status.textContent='Lote finalizado: '+saved+' nota(s) geral(is) CAGEMATCH salva(s) · '+failed+' falha(s) · '+summary.alreadyRated+' já tinham nota e foram pulados · '+summary.notInCatalog+' não estão no acervo · '+(summary.lowVotes||0)+' com menos de '+CAGEMATCH_MIN_EVENT_VOTES+' votos (não importados) · '+(summary.ambiguous+summary.scanAmbiguous)+' ambiguidades ignoradas · '+summary.unavailable+' validações indisponíveis.'+(summary.missingPersistenceWarning?' AVISO: a aba Fora do acervo não pôde ser salva neste navegador.':'')+(progressWarning?' AVISO: o progresso não pôde ser salvo neste navegador; o próximo lote consultará a Oracle novamente.':'')+
   (remaining?' Há até '+remaining+' eventos ainda elegíveis; clique em “Conferir próximos 20 shows” para continuar.':' Top 100 esgotado para esta lista: não há mais eventos seguros para conferir.');
  approve.remove();
  busy=false;run.disabled=!file.files?.length;
 }
 async function execute(){
  if(busy||!R.jojoIsAdmin?.())return;
  const selectedFile=file.files?.[0];
  if(!selectedFile){status.textContent='Selecione o JSON exportado do CAGEMATCH.';return;}
  busy=true;run.disabled=true;results.replaceChildren();
  try{
   const raw=JSON.parse(await selectedFile.text());
   const records=normalizeCagematchTop100(raw);
   const listName=cagematchStatsListName(raw);
   try{localStorage.setItem(lastListStorageKey,listName)}catch{}
   missingRows=loadCagematchTop100Missing(listName);
   drawMissing();
   missingTab.textContent='Fora do acervo ('+missingRows.length+')';
   const savedIds=seedPreviouslySavedPageFourBatch(raw,records);
   status.textContent='Progresso desta lista: '+savedIds.size+' IDs CAGEMATCH já salvos neste navegador. Conferindo '+records.length+' registros…';
   const existing=await R.jojoAccount('community_rc9_ratings_rows');
   const catalog=await loadCatalog(R,records,status);
   const batch=selectCagematchTop100Candidates(records,catalog,existing.rows||[],R.codes||[],20,R.watchId,savedIds);
   
   const missingStored=saveCagematchTop100Missing(listName,batch.missingEvents);
   missingRows=loadCagematchTop100Missing(listName);
   drawMissing();
   missingTab.textContent='Fora do acervo ('+missingRows.length+')';
   batch.missingPersistenceWarning=!missingStored;
   status.textContent='Conferindo a Oracle para pular shows que já receberam nota geral, inclusive em rodadas anteriores…';
   const next=await filterPreviouslySavedCagematchEvents(R,batch.allEvents,listName,savedIds,20);
   batch.events=next.events;batch.remoteAlreadyRated=next.remoteSaved;batch.alreadyRated+=next.remoteSaved;
   batch.eligibleTotal=Math.max(0,batch.allEvents.length-next.remoteSaved);
   if(!batch.events.length){
    status.textContent='Estatísticas CAGEMATCH conferidas: '+batch.alreadyRated+' já tinham nota geral CAGEMATCH · '+batch.notInCatalog+' não estão no acervo · '+batch.ambiguous+' correspondência(s) ambígua(s). Não há novos PPVs seguros para importar.'+(batch.missingPersistenceWarning?' AVISO: a aba Fora do acervo não pôde ser salva neste navegador.':'');
    if(batch.ambiguous)results.append(E('p','Os casos ambíguos foram pulados para não vincular nota ao evento errado.','jc-note'));
    return;
   }
   status.textContent='Validando os '+batch.events.length+' eventos candidatos com as linhas das estatísticas…';
   const scanEvents=batch.events.map(({cagematchEventId,sourceTitle,sourceDate,...event})=>event);
   const checked=await R.jojoAccount('community_mega21_ratings_cagematch_stats_scan',{events:scanEvents,records});
   const found=(checked.rows||[]).filter(item=>item.state==='found');
   const ambiguousRows=(checked.rows||[]).filter(item=>item.state==='review_required');
   const unavailable=(checked.rows||[]).filter(item=>item.state==='unavailable'||item.state==='invalid_event');
   const payload=prepareCagematchEventApprovals(found);
   batch.scanAmbiguous=ambiguousRows.length;batch.unavailable=unavailable.length;
   const list=E('div','','jc-cagematch-approval-list');
   for(const item of payload){
    const row=E('p',item.title+' · '+item.company.toUpperCase()+' · '+item.date+' · '+item.score.toFixed(2)+'/10 · '+item.votes+' votos','jc-note');
    const link=E('a',' CAGEMATCH ↗');link.href=item.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';row.append(link);
    list.append(row);
   }
   for(const item of ambiguousRows)list.append(E('p',(item.title||item.event_id)+' · correspondência ambígua, não importada','jc-note'));
   for(const item of unavailable)list.append(E('p',(item.title||item.event_id)+' · validação indisponível: '+(item.reason||'erro do CAGEMATCH'),'jc-note'));
   results.replaceChildren();
   if(payload.length){
    const log=E('div');log.dataset.cagematchApprovalLog='1';
    const approve=B('Aprovar e importar todos os shows ('+payload.length+')',()=>publishBatch(payload,batch,approve,catalog,listName));
    approve.classList.add('primary');approve.style.width='100%';
    results.append(E('strong',payload.length+' shows prontos para aprovação'),list,approve,log);
    status.textContent='Conferência concluída: '+payload.length+' notas gerais prontas. Revise a lista e clique em “Aprovar e importar todos os shows”. Nenhuma nota foi salva ainda.';
   }else{
    results.append(list);
    status.textContent='Conferência concluída: nenhuma correspondência segura para salvar · '+batch.alreadyRated+' já tinham nota geral · '+batch.notInCatalog+' fora do acervo · '+batch.lowVotes+' abaixo de '+CAGEMATCH_MIN_EVENT_VOTES+' votos · '+(batch.ambiguous+ambiguousRows.length)+' ambiguidades · '+unavailable.length+' indisponíveis.'+(batch.missingPersistenceWarning?' AVISO: a aba Fora do acervo não pôde ser salva neste navegador.':'');
   }
  }catch(error){status.textContent='Falha na conferência CAGEMATCH: '+(error?.message||String(error));}
  finally{busy=false;run.disabled=!file.files?.length;}
 }
 return {panel,run,status};
}
