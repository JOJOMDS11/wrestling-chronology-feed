const E=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
const B=(text,fn)=>{const n=E('button',text,'act secondary');n.type='button';n.onclick=fn;return n;};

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
 if(input.length<10||input.length>100)throw new Error('A exportação precisa conter de 10 a 100 eventos do Top 100 PPVs.');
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
 if(records.length<10)throw new Error('A exportação não contém pelo menos 10 linhas válidas do CAGEMATCH.');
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
 return Math.max(coverage,dice*.85);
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
function isPpv(item,R){
 try{if(typeof R?.isPpv==='function'&&R.isPpv(item))return true;}catch{}
 return String([item.kind,item.type,item.show,item.title,item.description].join(' ')).toLowerCase().match(/\b(ppv|ple|pay per view|premium live event)\b/)!==null;
}
export function selectCagematchTop100Candidates(records,catalogRows,existingRows,codes,limit=20){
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
 const eligible=[],usedCagematch=new Set(),usedEvents=new Set();
 let alreadyRated=0,notInCatalog=0,ambiguous=0;
 for(const record of records){
  const cageId=String(record.cagematchEventId||'');
  if(!cageId||usedCagematch.has(cageId))continue;
  usedCagematch.add(cageId);
  const company=companyForRecord(record,codes);
  const date=toIsoDate(record.date);
  if(!company||!date){notInCatalog++;continue;}
  const local=grouped.get(company+'|'+date)||[];
  const ranked=local.map(item=>({item,score:titleScore(item.title,record.title,company)}))
   .filter(item=>item.score>=.45).sort((a,b)=>b.score-a.score);
  const exact=ranked.filter(item=>item.score>=.62);
  if(exact.length!==1){
   if(exact.length>1||ranked.length)ambiguous++;
   else notInCatalog++;
   continue;
  }
  const event=exact[0].item;
  const id=String(event.id||event.event_id||'');
  const key=ratedKey(event);
  if(ratedIds.has(id)||ratedKeys.has(key)||ratedCagematchIds.has(cageId)){alreadyRated++;continue;}
  const dedupeKey=company+'|'+date+'|'+cmNorm(event.title);
  if(usedEvents.has(dedupeKey)){alreadyRated++;continue;}
  usedEvents.add(dedupeKey);
  eligible.push({id,company,title:String(event.title),date});
 }
 return {events:eligible.slice(0,Math.max(1,Math.min(20,Number(limit)||20))),eligibleTotal:eligible.length,alreadyRated,notInCatalog,ambiguous,scanned:records.length};
}
async function loadCatalog(R,records,status){
 const codes=[...new Set(records.map(record=>companyForRecord(record,R.codes||[])).filter(Boolean))];
 if(!codes.length)throw new Error('Nenhuma empresa do Top 100 corresponde às empresas disponíveis no catálogo.');
 const catalog=[];
 for(let index=0;index<codes.length;index++){
  const code=codes[index];
  if(status)status.textContent='Conferindo o acervo '+(R.names?.[code]||code)+' ('+(index+1)+'/'+codes.length+')…';
  let rows=await R.fetchCompany(code);
  if(typeof R.mergeUpdates==='function')rows=R.mergeUpdates(code,rows);
  if(typeof R.mergeManualPpvs==='function')rows=R.mergeManualPpvs(code,rows);
  for(const item of Array.isArray(rows)?rows:[]){
   const normalized={...item,_company:item._company||item.company||code};
   if(isPpv(normalized,R))catalog.push(normalized);
  }
 }
 return catalog;
}
function importRows(found){
 const rows=[],seen=new Set();
 for(const item of found){
  const eventUrl=String(item?.sourceUrl||'');
  const eventId=String(item?.cagematchEventId||'');
  const eventKey=String(item?.event_id||'');
  if(!eventKey||!Number.isFinite(Number(item.score))||Number(item.score)<0||Number(item.score)>10||
   !Number.isFinite(Number(item.votes))||Number(item.votes)<0||!/^\d+$/.test(eventId)||
   !/^https:\/\/www\.cagematch\.net\/\?id=1&nr=\d+$/.test(eventUrl)||seen.has(eventId))continue;
  seen.add(eventId);
  rows.push({event_id:item.event_id,company:item.company,date:item.date,title:item.title,
   label:'CAGEMATCH · média da comunidade · '+item.votes+' votos',cage:Number(item.score),
   cageSource:eventUrl,cageVotes:Number(item.votes),cageChecked:true,provider:'CAGEMATCH',
   ratingType:'event',cagematchEventId:eventId});
 }
 return rows;
}
export function mountCagematchTop100(R,host){
 const panel=E('section','','jc-panel'),title=E('h4','Conferência do Top 100 CAGEMATCH'),hint=E('p',
  'O sistema procura cada PPV do arquivo no acervo, ignora os que já têm nota CAGEMATCH e prepara até 20 novos vínculos por rodada. Só correspondências únicas e de alta confiança entram na importação.',
  'jc-note'),file=E('input'),fileLabel=E('label','Arquivo JSON do Top 100 '),run=B('Conferir e importar próximos 20',execute),
  status=E('p','Selecione o JSON exportado do Top 100.','jc-note'),results=E('div');
 file.type='file';file.accept='.json,application/json';file.setAttribute('aria-label','Arquivo JSON do Top 100 CAGEMATCH');
 fileLabel.append(file);status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 run.disabled=true;file.addEventListener('change',()=>{run.disabled=!file.files?.length;results.replaceChildren();});
 panel.append(title,hint,fileLabel,run,status,results);host.append(panel);
 let busy=false;
 async function execute(){
  if(busy||!R.jojoIsAdmin?.())return;
  const selectedFile=file.files?.[0];
  if(!selectedFile){status.textContent='Selecione o JSON exportado do CAGEMATCH.';return;}
  busy=true;run.disabled=true;results.replaceChildren();
  try{
   const raw=JSON.parse(await selectedFile.text());
   const records=normalizeCagematchTop100(raw);
   status.textContent='Lendo notas CAGEMATCH já vinculadas e conferindo os '+records.length+' registros no catálogo…';
   const existing=await R.jojoAccount('community_rc9_ratings_rows');
   const catalog=await loadCatalog(R,records,status);
   const batch=selectCagematchTop100Candidates(records,catalog,existing.rows||[],R.codes||[],20);
   if(!batch.events.length){
    status.textContent='Top 100 conferido: '+batch.alreadyRated+' já tinham nota CAGEMATCH · '+batch.notInCatalog+' não estão no acervo · '+batch.ambiguous+' correspondência(s) ambígua(s). Não há novos PPVs seguros para importar.';
    if(batch.ambiguous)results.append(E('p','Os casos ambíguos foram pulados para não vincular nota ao evento errado.','jc-note'));
    return;
   }
   status.textContent='Enviando '+batch.events.length+' evento(s) encontrados no acervo para validação final do CAGEMATCH…';
   const checked=await R.jojoAccount('community_mega21_ratings_cagematch_stats_scan',{events:batch.events,records});
   const found=(checked.rows||[]).filter(item=>item.state==='found');
   const ambiguousRows=(checked.rows||[]).filter(item=>item.state==='review_required');
   const payload=importRows(found);
   results.replaceChildren();
   for(const item of found){
    const row=E('p',(item.title||item.event_id)+' · '+Number(item.score).toFixed(2)+'/10 · '+item.votes+' votos','jc-note');
    const link=E('a',' CAGEMATCH ↗');link.href=item.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';row.append(link);results.append(row);
   }
   for(const item of ambiguousRows)results.append(E('p',(item.title||item.event_id)+' · correspondência ambígua, não importada','jc-note'));
   if(!payload.length){
    status.textContent='Conferência concluída: 0 importadas · '+batch.alreadyRated+' já tinham nota · '+batch.notInCatalog+' fora do acervo · '+(batch.ambiguous+ambiguousRows.length)+' ambíguas. Nenhuma nota foi vinculada.';
    return;
   }
   if(!confirm('A conferência encontrou '+payload.length+' nota(s) CAGEMATCH com evento correspondente no acervo. Importar este lote agora?'+
    (batch.eligibleTotal>payload.length?' Ainda há outros '+(batch.eligibleTotal-payload.length)+' evento(s) elegíveis para os próximos lotes.':''))){status.textContent='A revisão foi cancelada; nenhuma nota foi importada.';return;}
   status.textContent='Publicando '+payload.length+' nota(s) CAGEMATCH nos eventos correspondentes…';
   const imported=await R.jojoAccount('community_notes1929_import',{rows:payload,authorized:true});
   const count=[imported?.importedNow,imported?.accepted,imported?.imported,imported?.count].find(value=>value!==undefined&&value!==null&&Number.isFinite(Number(value)));
   const actual=count===undefined?payload.length:Number(count);
   const remaining=Math.max(0,batch.eligibleTotal-payload.length);
   status.textContent='Lote concluído: '+actual+' nota(s) CAGEMATCH processada(s) · '+batch.alreadyRated+' já tinham nota e foram pulados · '+batch.notInCatalog+' não estão no acervo · '+(batch.ambiguous+ambiguousRows.length)+' ambíguas.'+
    (remaining?' Há até '+remaining+' PPV(s) elegíveis para as próximas rodadas. Selecione novamente “Conferir e importar próximos 20”.':' Este foi o último lote seguro encontrado nesta exportação.');
  }catch(error){status.textContent='Falha na conferência CAGEMATCH: '+(error?.message||String(error));}
  finally{busy=false;run.disabled=!file.files?.length;}
 }
 return {panel,run,status};
}
