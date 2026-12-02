import {scopedRatingPaste,parseRatingPaste,canonicalRatingRef} from './cage37.js?v=2026120242';
import {ratingQuery,googleURL} from './free-search.js?v=2026120242';
import {tableProposals,htmlRatingCapture} from './ratings-table41.js?v=2026120242';

const unique=values=>[...new Set(values.filter(Boolean))];
const hasRatingTable=raw=>{
 const text=String(raw||'');
 return /(?:luta|match|bout|fight)\s*\t[^\n]*(?:cagematch|matchguide)[^\n]*(?:\bwon\b|meltzer)/i.test(text)||
  /"(?:tables)"\s*:\s*\[/i.test(text);
};
function mergeItems(items){
 const merge=key=>unique(items.flatMap(item=>item[key]||[]));
 const won=merge('won'),cage=merge('cage'),wonRefs=merge('wonRefs'),cageRefs=merge('cageRefs'),eventRefs=merge('eventRefs');
 const votes=unique(items.map(item=>item.votes).filter(Number.isInteger));
 return {match:items[0].match,kind:'match',won,cage,wonRefs,cageRefs,eventRefs,refs:unique([...wonRefs,...cageRefs]),
  votes:votes.length===1?votes[0]:null,wonConflict:won.length>1||wonRefs.length>1,
  cageConflict:cage.length>1||cageRefs.length>1,
  conflict:won.length>1||cage.length>1||wonRefs.length>1||cageRefs.length>1,
  text:unique(items.map(item=>item.text)).join('\n').slice(0,3000)};
}
export function suggestions(raw,rows,event){
 const found=tableProposals(raw,rows,event,parseRatingPaste,canonicalRatingRef);
 const tableCapture=hasRatingTable(raw);
 const mapped=new Set(found.map(item=>String(item.match)));
 if(!tableCapture){
  for(const row of rows){
   if(mapped.has(String(row.id)))continue;
   const result=scopedRatingPaste(raw,event,row.label,'match','',false);
   if(result.conflict||result.won?.length>1||result.cage?.length>1)continue;
   if(result.won?.length||result.cage?.length)found.push({...result,match:String(row.id),kind:'match',
    wonRefs:result.wonRefs||[],cageRefs:result.cageRefs||result.refs||[],eventRefs:result.eventRefs||[],
    votes:null,text:(result.candidates||[]).map(item=>item.text).join('\n').slice(0,2400)});
  }
 }
 const grouped=new Map();
 for(const item of found){
  if(!grouped.has(String(item.match)))grouped.set(String(item.match),[]);
  grouped.get(String(item.match)).push(item);
 }
 return [...grouped.values()].map(mergeItems);
}
const E=(tag,value='')=>{const node=document.createElement(tag);node.textContent=value;return node;};
const field=(parent,name,node)=>{const label=E('label',name+' ');label.append(node);parent.append(label);return node;};
function score(parent,name,values,current){
 const select=E('select');select.add(new Option('— Não importar —',''));
 for(const value of values)select.add(new Option(String(value),String(value)));
 if(Number.isFinite(current)){
  select.replaceChildren(new Option('Preservar '+current,''));select.disabled=true;
 }else if(values.length===1)select.value=String(values[0]);
 return field(parent,name,select);
}
const sourceInput=(parent,name,value)=>{
 const input=E('input');input.type='url';input.maxLength=1000;input.value=value||'';input.placeholder='Cole o link exato desta fonte';
 return field(parent,name,input);
};
function publicUrl(value){
 try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password&&!url.port?url.href:'';}catch{return '';}
}
function refFor(value,kind,field){return canonicalRatingRef(value,kind,field);}

export function mountCardCapture(R,host,event,rows,{valid=()=>true,onSaved=()=>{}}={}){
 const box=E('details'),textarea=E('textarea'),message=E('p'),output=E('div');
 box.className='jc-panel';box.append(E('summary','Importar notas do show inteiro'));
 const tip=E('p','Cole a captura da extensão, uma tabela ou texto. Cada linha será associada a uma luta do card. WON e CAGEMATCH ficam com links separados; valores sem referência exata não serão salvos.');tip.className='jc-note';
 const search=E('a','Pesquisar notas do show');search.className='act secondary';search.href=googleURL(ratingQuery(event));search.target='_blank';search.rel='noopener noreferrer';
 textarea.rows=5;textarea.style.width='100%';textarea.setAttribute('aria-label','Captura do show inteiro');message.setAttribute('role','status');
 const button=(label,click)=>{const node=E('button',label);node.type='button';node.className='act secondary';node.onclick=click;return node;};
 let selection=[];
 function inspect(markup=''){
  if(!valid())return;
  const raw=markup&&textarea.value.trim()[0]!=='{'?htmlRatingCapture(textarea.value,markup):textarea.value;
  output.replaceChildren();selection=[];
  const found=suggestions(raw,rows,event);
  message.textContent=found.length?found.length+' luta(s) associada(s) à tabela. Revise notas e referências separadamente.':
   'Nenhuma luta foi associada com segurança. Confira o evento, a data e o card cadastrado.';
  for(const item of found){
   const row=rows.find(value=>String(value.id)===item.match);if(!row)continue;
   const line=E('section');line.className='jc-panel';
   line.append(E('strong',row.label));
   const existing=row.local||{};
   const won=score(line,'WON · estrelas',item.won,existing.stars);
   const cage=score(line,'CAGEMATCH · 0–10',item.cage,existing.cage);
   const wonDefault=item.wonRefs.length===1?item.wonRefs[0]:'';
   const cageDefault=item.cageRefs.length===1?item.cageRefs[0]:'';
   const wonSource=won.disabled||!item.won.length?null:sourceInput(line,'Referência WON (link próprio)',wonDefault);
   const cageSource=cage.disabled||!item.cage.length?null:sourceInput(line,'Referência CAGEMATCH (página da luta id=111)',cageDefault);
   if(Number.isInteger(item.votes))line.append(E('small',item.votes+' votos CAGEMATCH capturados'));
   const sourceSearches=E('div');sourceSearches.className='jl32-actions';
   const queryBase=[event.title,event.date,row.label].filter(Boolean).join(' ');
   const wonSearch=E('a','Buscar fonte WON ↗');wonSearch.href=googleURL('(site:wrestlingobserver.com OR site:f4wonline.com) '+queryBase+' wrestling observer rating');wonSearch.target='_blank';wonSearch.rel='noopener noreferrer';sourceSearches.append(wonSearch);
   const cageSearch=E('a','Buscar luta CAGEMATCH ↗');cageSearch.href=googleURL('site:cagematch.net/?id=111 '+queryBase);cageSearch.target='_blank';cageSearch.rel='noopener noreferrer';sourceSearches.append(cageSearch);
   if(item.eventRefs.length){for(const url of item.eventRefs.slice(0,3)){const link=E('a','Referência do evento ↗');link.href=url;link.target='_blank';link.rel='noopener noreferrer';sourceSearches.append(link);}}
   line.append(sourceSearches);
   const readyWon=!item.won.length||won.disabled||!!refFor(wonSource?.value||'', 'match','won');
   const readyCage=!item.cage.length||cage.disabled||!!refFor(cageSource?.value||'', 'match','cage');
   const check=E('input');check.type='checkbox';check.checked=!item.conflict&&Boolean(item.won.length||item.cage.length)&&readyWon&&readyCage;
   field(line,'Incluir após revisão',check);
   const detail=E('details');detail.append(E('summary','Evidência capturada'),E('p',item.text));line.append(detail);
   if(item.wonConflict||item.cageConflict)line.append(E('p','Há mais de um valor ou link possível para uma das fontes. Selecione manualmente após conferir.','jc-note'));
   if(item.won.length&&!item.wonRefs.length)line.append(E('p','WON: a nota foi lida, mas a captura não trouxe um link WON próprio. Cole a referência correta.','jc-note'));
   if(item.cage.length&&!item.cageRefs.length)line.append(E('p','CAGEMATCH: a nota foi lida, mas não foi capturado o link individual da luta. O link do evento não substitui id=111.','jc-note'));
   selection.push({item,row,won,cage,wonSource,cageSource,check});output.append(line);
  }
 }
 const save=button('Salvar notas selecionadas (somente campos faltantes)',async()=>{
  if(!valid()||save.disabled)return;
  const chosen=selection.filter(item=>item.check.checked);
  if(!chosen.length){message.textContent='Nenhuma nota selecionada para salvar.';return;}
  const requests=[];
  for(const item of chosen){
   const stars=item.won&&!item.won.disabled&&item.won.value!==''?Number(item.won.value):null;
   const cage=item.cage&&!item.cage.disabled&&item.cage.value!==''?Number(item.cage.value):null;
   const source=stars!==null?refFor(item.wonSource?.value||'','match','won'):'';
   const cageSource=cage!==null?refFor(item.cageSource?.value||'','match','cage'):'';
   if(stars===null&&cage===null||stars!==null&&!source||cage!==null&&!cageSource){
    message.textContent='Confira o link WON e o link CAGEMATCH individual de '+item.row.label+'.';
    (stars!==null&&!source?item.wonSource:item.cageSource)?.focus();return;
   }
   requests.push({item,stars,cage,source,cageSource});
  }
  if(!confirm('Confirma as notas e referências selecionadas? Valores já existentes serão preservados.'))return;
  save.disabled=true;let saved=0,skipped=0;const errors=[];
  try{
   for(const request of requests){
    if(!valid())break;
    const {item,stars,cage,source,cageSource}=request;
    try{
     const result=await R.jojoAccount('community_rc5_web_notes_save',{
      event_id:event.id,match_id:item.row.id,label:item.row.label,date:event.date,verified:true,missing_only:true,
      stars,source,cage,cageSource,cageVotes:Number.isInteger(item.item.votes)?item.item.votes:undefined
     });
     if(result.unchanged)skipped++;
     else if(result.saved) saved++;
     else throw Error('Salvamento não confirmado');
     item.check.checked=false;
    }catch(error){errors.push(item.row.label+' · '+error.message);}
   }
   message.textContent=saved+' luta(s) salva(s) · '+skipped+' preservada(s) · '+errors.length+' falha(s)'+(errors.length?' · '+errors.join(' | '):'');
   if(saved){R.jcRefreshSummaries?.(true);await onSaved();}
  }finally{save.disabled=false;}
 });
 textarea.addEventListener('paste',event=>{
  const plain=event.clipboardData?.getData('text/plain');
  if(plain){event.preventDefault();textarea.value=plain;inspect(event.clipboardData?.getData('text/html')||'');}
 });
 box.append(tip,search,textarea,button('Interpretar captura',()=>inspect()),message,output,save);host.append(box);return box;
}
