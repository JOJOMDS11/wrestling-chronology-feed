import {collectRatingProposals} from './rating-context40.js?v=2026120242';
import {tableProposals,htmlRatingCapture} from './ratings-table41.js?v=2026120242';
import {ratingQuery} from './free-search.js?v=2026120242';

const uniq=values=>[...new Set(values.filter(Boolean))];
const numeric=value=>Number(String(value).replace(/\s/g,'').replace(',','.').replace('−','-'));
const htmlDecode=value=>String(value).replace(/&amp;|&#38;|&#x26;/gi,'&').replace(/&quot;|&#34;/gi,'"').replace(/&#39;|&apos;/gi,"'");
const CAGE_HOSTS=['www.cagematch.net','cagematch.net'];
const SEARCH_HOSTS=['google.com','www.google.com','google.com.br','www.google.com.br','bing.com','www.bing.com','search.yahoo.com','duckduckgo.com','www.duckduckgo.com'];
const TRACKING=/^(?:utm_.+|gclid|fbclid|ved|usg|ei|sa|source|opi|client|sxsrf|iflsig)$/i;
function unwrap(raw){
 let url=new URL(htmlDecode(raw),'https://www.google.com');
 if(SEARCH_HOSTS.includes(url.hostname)&&url.pathname==='/url'){
  const target=url.searchParams.get('q')||url.searchParams.get('url')||url.searchParams.get('uddg')||'';
  if(!target)throw Error('redirect');
  url=new URL(target);
 }
 return url;
}
function cleanArticleUrl(url){
 url.hash='';
 for(const key of [...url.searchParams.keys()])if(TRACKING.test(key))url.searchParams.delete(key);
 return url.href;
}
export function canonicalRatingRef(raw,kind='match',field='cage'){
 try{
  const u=unwrap(raw);
  if(u.protocol!=='https:'||u.username||u.password||(u.port&&u.port!=='443')||!u.hostname||u.hostname.endsWith('.local')||u.hostname==='localhost')return '';
  if(CAGE_HOSTS.includes(u.hostname)){
   const ids=u.searchParams.getAll('id'),numbers=u.searchParams.getAll('nr');
   if(ids.length!==1||numbers.length!==1||!/^[0-9]{1,10}$/.test(numbers[0]))return '';
   const id=ids[0];
   if(field==='event')return id==='1'?'https://www.cagematch.net/?id=1&nr='+numbers[0]:'';
   if(field==='won')return id==='111'?'https://www.cagematch.net/?id=111&nr='+numbers[0]:'';
   const expected=kind==='show'?'1':'111';
   return id===expected?'https://www.cagematch.net/?id='+expected+'&nr='+numbers[0]:'';
  }
  if(field!=='won'||SEARCH_HOSTS.includes(u.hostname))return '';
  if(!/^[a-z0-9.-]{4,250}$/i.test(u.hostname)||u.hostname.replace(/\./g,'').match(/^\d+$/))return '';
  if(!u.pathname||u.pathname==='/')return '';
  return cleanArticleUrl(u);
 }catch{return ''}
}
function wonToken(raw){
 const value=String(raw||'').trim().replace(/−/g,'-').replace(/★/g,'*');if(/^DUD$/i.test(value))return 0;
 const fraction={'¼':.25,'½':.5,'¾':.75,'1/4':.25,'1/2':.5,'3/4':.75};
 const hit=value.match(/^([+-]?)\s*(?:(\*+|\d+(?:[.,]\d+)?)(?:\s*(¼|½|¾|1\/4|1\/2|3\/4))?|(¼|½|¾|1\/4|1\/2|3\/4))$/);
 if(!hit)return null;
 const base=hit[2]?(hit[2][0]==='*'?hit[2].length:numeric(hit[2])):0;
 const result=(base+(fraction[hit[3]||hit[4]]||0))*(hit[1]==='-'?-1:1);
 return Number.isFinite(result)?result:null;
}
export function parseRatingPaste(raw,markup='',kind='match'){
 let text=String(raw||'').slice(0,300000),links=[],tables=[];
 try{
  const data=JSON.parse(text);
  if(data&&typeof data==='object'&&[1,2,4,5].includes(data.jojoRatingCapture)&&typeof data.text==='string'){
   text=data.text.slice(0,250000);
   links=Array.isArray(data.links)?data.links.slice(0,500).map(x=>typeof x==='string'?x:x?.url).filter(x=>typeof x==='string'):[];
   if(typeof data.page==='string')links.push(data.page);
   tables=Array.isArray(data.tables)?data.tables.slice(0,20):[];
   for(const table of tables)for(const row of table.rows||[])for(const item of row.links||[])if(item?.url)links.push(item.url);
   for(const block of data.blocks||[])for(const item of block.links||[])if(item?.url)links.push(item.url);
  }
 }catch{}
 for(const match of String(markup).slice(0,500000).matchAll(/\bhref\s*=\s*(?:"([^"]+)"|'([^']+)')/gi))links.push(match[1]||match[2]);
 for(const match of text.matchAll(/https:\/\/[^\s<>"'\])]+/gi))links.push(match[0].replace(/[.,;]+$/,''));
 const cageRefs=uniq(links.map(url=>canonicalRatingRef(url,kind,'cage')));
 const wonRefs=uniq(links.map(url=>canonicalRatingRef(url,kind,'won')));
 const eventRefs=uniq(links.map(url=>canonicalRatingRef(url,'show','event')));
 let clean=text.replace(/[\u200b\u200c\u200d\u2060\ufeff]/g,'').replace(/\*\*(?=WON|CAGEMATCH|Meltzer|Current Total Rating)/gi,'').replace(/[\t ]+/g,' ');
 const won=[];const addWon=value=>{const n=wonToken(value);if(n!==null)won.push(n)};
 if(kind==='match'){
  for(const match of clean.matchAll(/(?:\bWON(?:\s+rating)?|\bMeltzer(?:\s+star)?\s+rating)\s*(?:is\s+)?[:–—|]?\s*(?:\*\*(?=\d+[.,]\d+))?\s*(DUD|[+−-]?\s*(?:(?:[13]\/4|1\/2)(?!\d)|(?:\d+(?:[.,]\d+)?|[★*]+)\s*(?:[¼½¾]|[13]\/4|1\/2)?))/gi))addWon(match[1].trim());
  for(const match of clean.matchAll(/(?:WON(?:\s+rating)?|Meltzer(?:\s+star)?\s+rating)[^\n]{0,30}?\(\s*([+−-]?\d+(?:[.,]\d+)?)\s*\)/gi))addWon(match[1]);
  for(const match of clean.matchAll(/(?:\bWON|\bMeltzer|\bWrestling Observer Newsletter)[^\n.]{0,45}?\b([+−-]?\d+[.,]\d+)\s*(?:[- ]?star|estrelas?|★)/gi))addWon(match[1]);
  for(const match of clean.matchAll(/\b([+−-]?\d+[.,]\d+)\s*[- ]?star(?:s| rating)?\s*(?:\([^)]{0,30}\)\s*)?(?:Wrestling Observer Newsletter|WON|Meltzer)/gi))addWon(match[1]);
 }
 let weighted=[],labelled=[];const add=(target,value)=>{const n=numeric(value);if(Number.isFinite(n)&&n>=0&&n<=10)target.push(n)};
 for(const match of clean.matchAll(/\bCurrent Total Rating\s*(?:\(\?\))?\s*[:–—]\s*((?:10|[0-9])[.,]\d{1,2})\b/gi))add(weighted,match[1]);
 if(!weighted.length)for(const match of clean.matchAll(/(?<![\d.,])((?:10|[0-9])[.,]\d{1,2})\s*[.;]?\s+Current Total Rating\b(?!\s*[:–—])/gi))add(weighted,match[1]);
 for(const match of clean.matchAll(/\bCAGEMATCH(?:\s+(?:Matchguide|event|show|overall|rating|score|nota|evaluation))*\s*[:–—|]?\s*((?:10|[0-9])(?:[.,]\d{1,2})?)\s*\/\s*10\b/gi))add(labelled,match[1]);
 for(const match of clean.matchAll(/\b((?:10|[0-9])(?:[.,]\d{1,2})?)\s*\/\s*10\s+CAGEMATCH\b/gi))add(labelled,match[1]);
 if(kind==='show'&&(/\bMatchguide rating\b|\bMatch type:|\bFixture:|\bWON rating:/i.test(clean))){labelled=[];weighted=[];}
 const cage=uniq(weighted.length?weighted:labelled);
 return {won:uniq(won),cage,refs:cageRefs,cageRefs,wonRefs,eventRefs,tables,
  conflict:uniq(won).length>1||cage.length>1||cageRefs.length>1||wonRefs.length>1};
}
function captureHasMatchTable(raw){
 const text=String(raw||'');
 if(/(?:luta|match|bout|fight)\s*\t[^\n]*(?:cagematch|matchguide)[^\n]*(?:\bwon\b|meltzer)/i.test(text))return true;
 try{const data=JSON.parse(text);return Array.isArray(data?.tables)&&data.tables.some(table=>(table.rows||[]).some(row=>/cagematch|matchguide/i.test((row.cells||[]).join(' '))&&/\bwon\b|meltzer/i.test((row.cells||[]).join(' '))));}catch{return false;}
}
export function scopedRatingPaste(raw,event,label='',kind='match',markup='',includeTables=true){
 const text=String(raw||'');
 const capture=markup&&text.trim()[0]!=='{'?htmlRatingCapture(text,markup):text;
 const hasTable=kind==='match'&&captureHasMatchTable(capture);
 const legacy=hasTable?{won:[],cage:[],refs:[],wonRefs:[],cageRefs:[],eventRefs:[],conflict:false,candidates:[]}:
  collectRatingProposals(capture,event,label,kind,parseRatingPaste,canonicalRatingRef);
 if(!includeTables||!event?.date)return legacy;
 const rows=kind==='match'?[{label,id:'match'}]:[];
 const candidates=tableProposals(capture,rows,event,parseRatingPaste,canonicalRatingRef).filter(item=>item.kind===kind);
 if(!candidates.length)return legacy;
 const merge=key=>uniq([...(legacy[key]||[]),...candidates.flatMap(item=>item[key]||[])]);
 const won=merge('won'),cage=merge('cage'),wonRefs=merge('wonRefs'),cageRefs=merge('cageRefs'),eventRefs=merge('eventRefs');
 return {won,cage,wonRefs,cageRefs,eventRefs,refs:cageRefs,
  conflict:won.length>1||cage.length>1||wonRefs.length>1||cageRefs.length>1,
  candidates:[...(legacy.candidates||[]),...candidates]};
}
export function ratingImportBox({event,label='',kind='match',stars,source,cage,cageSource,status,valid=()=>true,onFill=()=>{}}){
 const currentLabel=()=>typeof label==='function'?label():label;
 const identity=()=>[event.title,event.date,currentLabel()].join('|');
 const E=(tag,value='')=>{const node=document.createElement(tag);node.textContent=value;return node;};
 const box=E('section');box.className='jc-panel cage37-import';
 const heading=E('strong','Importar pesquisa local · sem créditos');
 const tip=E('p','Abra a pesquisa ou use a extensão JOJO Capturar Notas. WON e CAGEMATCH usam referências separadas; a captura só preenche o que tiver associação segura.');tip.className='jc-note';
 const search=E('a','🔎 Abrir pesquisa Google ↗');search.className='act secondary';search.target='_blank';search.rel='noopener noreferrer';
 const updateSearch=()=>{search.href='https://www.google.com/search?q='+encodeURIComponent(ratingQuery(event,currentLabel(),kind));};updateSearch();
 const textarea=E('textarea');textarea.rows=3;textarea.placeholder='Ctrl+V · tabela, resultado ou captura JOJO';textarea.setAttribute('aria-label','Resultado da pesquisa copiado');textarea.style.width='100%';
 const output=E('div'),info=E('p','Nenhum dado importado.');info.className='jc-note';info.setAttribute('role','status');
 const actions=E('div');actions.className='jl32-actions';
 const button=(name,fn)=>{const node=E('button',name);node.type='button';node.className='act secondary';node.onclick=fn;return node;};
 const select=(name,values)=>{const labelNode=E('label',name+' '),node=E('select');node.setAttribute('aria-label',name);if(values.length!==1)node.add(new Option('Selecione…',''));for(const value of values)node.add(new Option(String(value),String(value)));labelNode.append(node);output.append(labelNode);return node;};
 let markup='';
 function inspect(){
  if(!valid())return;
  updateSearch();const captured=identity();
  const parsed=scopedRatingPaste(textarea.value,event,currentLabel(),kind,markup);
  output.replaceChildren();
  const wonSelect=kind==='match'?select('WON · estrelas',parsed.won):null;
  const wonRefSelect=kind==='match'?select('Referência WON',parsed.wonRefs||[]):null;
  const cageSelect=select('CAGEMATCH · 0–10',parsed.cage);
  const cageRefSelect=select(kind==='show'?'Referência CAGEMATCH do evento':'Referência CAGEMATCH da luta',parsed.cageRefs||parsed.refs||[]);
  const eventRefs=parsed.eventRefs||[];
  function apply(scoreSelect,refSelect,input,refInput,fieldName,fieldKind){
   if(!scoreSelect||!input||!refInput||scoreSelect.value==='')return {changed:0,warning:''};
   const value=Number(scoreSelect.value);
   const picked=refSelect?.value||canonicalRatingRef(refInput.value,kind,fieldKind);
   const ref=canonicalRatingRef(picked,kind,fieldKind);
   if(!ref)return {changed:0,warning:fieldName+': nota encontrada, mas falta o link exato da fonte.'};
   if(input.value!==''&&Number(input.value)!==value)return {changed:0,warning:fieldName+': o valor existente foi preservado.'};
   if(refInput.value&&canonicalRatingRef(refInput.value,kind,fieldKind)!==ref)return {changed:0,warning:fieldName+': a referência existente diverge; foi preservada.'};
   let changed=0;
   if(input.value===''){input.value=String(value);changed++;}
   if(!refInput.value){refInput.value=ref;changed++;}
   return {changed,warning:''};
  }
  const fill=()=>{
   if(!valid()||identity()!==captured)return;
   let changed=0;const warnings=[];
   if(kind==='match'){
    const result=apply(wonSelect,wonRefSelect,stars,source,'WON','won');changed+=result.changed;if(result.warning)warnings.push(result.warning);
   }
   const result=apply(cageSelect,cageRefSelect,cage,cageSource,'CAGEMATCH','cage');changed+=result.changed;if(result.warning)warnings.push(result.warning);
   info.textContent=(changed?'Campos preenchidos como proposta. Revise e confirme o salvamento.':'Nenhum campo pôde ser preenchido automaticamente.')+
    (warnings.length?' '+warnings.join(' '):'');
   if(eventRefs.length&&!parsed.cageRefs?.length&&kind==='match')info.textContent+=' O link do evento não substitui a referência individual da luta.';
   if(status)status.textContent=info.textContent;
   if(changed)onFill();
  };
  output.append(button('Preencher campos com referências correspondentes',fill));
  const found=(parsed.won?.length||0)+(parsed.cage?.length||0);
  const issues=[];
  if(kind==='match'&&parsed.won?.length&&!parsed.wonRefs?.length&&!existingWon)issues.push('WON sem link próprio');
  if(parsed.cage?.length&&!parsed.cageRefs?.length&&!existingCage)issues.push('CAGEMATCH sem link exato');
  if(parsed.conflict)issues.push('há valores ou referências divergentes');
  if(eventRefs.length&&kind==='match'&&!parsed.cageRefs?.length)issues.push('foi encontrado apenas o link do evento');
  info.textContent=found?found+' valor(es) identificado(s). '+(issues.length?issues.join('; ')+'.':'Confira as duas referências antes de salvar.'):'Nenhuma nota identificada para esta luta.';
  if(!parsed.conflict&&((parsed.won?.length===1&&(parsed.wonRefs?.length===1||existingWon))||(parsed.cage?.length===1&&(parsed.cageRefs?.length===1||existingCage))))fill();
 }
 textarea.addEventListener('paste',event=>{markup=event.clipboardData?.getData('text/html')||'';const plain=event.clipboardData?.getData('text/plain');if(plain){event.preventDefault();textarea.value=plain;inspect();}});
 textarea.addEventListener('input',()=>{markup='';});
 actions.append(button('📋 Colar captura da extensão',async()=>{try{textarea.value=await navigator.clipboard.readText();markup='';inspect();}catch{info.textContent='Use Ctrl+V no campo acima (leitura da área de transferência indisponível).';textarea.focus();}}),button('Interpretar texto colado',inspect));
 box.append(heading,tip,search,textarea,actions,info,output);return box;
}
