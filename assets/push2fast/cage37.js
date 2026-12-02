import {collectRatingProposals} from './rating-context40.js?v=2026120240';
import {ratingQuery} from './free-search.js?v=2026120238';
// Local, user-initiated import. No network, no automatic publication, no invented URLs.
const uniq=a=>[...new Set(a)];
const numeric=s=>Number(String(s).replace(/\s/g,'').replace(',','.').replace('−','-'));
const htmlDecode=s=>String(s).replace(/&amp;|&#38;|&#x26;/gi,'&').replace(/&quot;|&#34;/gi,'"').replace(/&#39;|&apos;/gi,"'");
export function canonicalRatingRef(raw,kind){
 try{
  let u=new URL(htmlDecode(raw), 'https://www.google.com');
  if(['google.com','www.google.com','www.google.com.br','google.com.br'].includes(u.hostname)&&u.pathname==='/url')u=new URL(u.searchParams.get('q')||u.searchParams.get('url')||'');
  if(u.protocol!=='https:'||!['www.cagematch.net','cagematch.net'].includes(u.hostname)||u.username||u.password||(u.port&&u.port!=='443'))return '';
  let id=kind==='show'?'1':'111',n=u.searchParams.getAll('nr');
  if(u.searchParams.getAll('id').length!==1||u.searchParams.get('id')!==id||n.length!==1||!/^\d{1,10}$/.test(n[0]))return '';
  return 'https://www.cagematch.net/?id='+id+'&nr='+n[0];
 }catch{return ''}
}
function wonToken(raw){
 const s=raw.trim().replace(/−/g,'-').replace(/★/g,'*');if(/^DUD$/i.test(s))return 0;
 const fraction={'¼':.25,'½':.5,'¾':.75,'1/4':.25,'1/2':.5,'3/4':.75};
 const hit=s.match(/^([+-]?)\s*(?:(\*+|\d+(?:[.,]\d+)?)(?:\s*(¼|½|¾|1\/4|1\/2|3\/4))?|(¼|½|¾|1\/4|1\/2|3\/4))$/);
 if(!hit)return null;const base=hit[2]?(hit[2][0]==='*'?hit[2].length:numeric(hit[2])):0;
 const n=(base+(fraction[hit[3]||hit[4]]||0))*(hit[1]==='-'?-1:1);return Number.isFinite(n)?n:null;
}
export function parseRatingPaste(raw,markup='',kind='match'){
 let text=String(raw||'').slice(0,300000),links=[];
 try{const d=JSON.parse(text);if([1,2,4].includes(d?.jojoRatingCapture)&&typeof d.text==='string'&&Array.isArray(d.links)){text=d.text.slice(0,250000);links=d.links.slice(0,500).map(x=>typeof x==='string'?x:x.url).filter(x=>typeof x==='string');if(typeof d.page==='string')links.push(d.page);}}catch{}
 for(const m of String(markup).slice(0,500000).matchAll(/\bhref\s*=\s*(?:"([^"]+)"|'([^']+)')/gi))links.push(m[1]||m[2]);
 for(const m of text.matchAll(/https:\/\/[^\s<>"'\])]+/gi))links.push(m[0].replace(/[.,;]+$/,''));
 const refs=uniq(links.map(x=>canonicalRatingRef(x,kind)).filter(Boolean));
 let clean=text.replace(/[\u200b\u200c\u200d\u2060\ufeff]/g,'').replace(/\*\*(?=WON|CAGEMATCH|Meltzer|Current Total Rating)/gi,'').replace(/[\t ]+/g,' ');
 const won=[];const addWon=v=>{let n=wonToken(v);if(n!==null)won.push(n)};
 if(kind==='match'){
  // Labelled tokens only: no arbitrary decimals, times or votes.
  for(const m of clean.matchAll(/(?:\bWON(?:\s+rating)?|\bMeltzer(?:\s+star)?\s+rating)\s*(?:is\s+)?[:–—|]?\s*(?:\*\*(?=\d+[.,]\d+))?\s*(DUD|[+−-]?\s*(?:(?:[13]\/4|1\/2)(?!\d)|(?:\d+(?:[.,]\d+)?|[★*]+)\s*(?:[¼½¾]|[13]\/4|1\/2)?))/gi))addWon(m[1].trim());
  // Avoid treating Markdown ** as stars; if explicit parenthetic numeric equivalent exists use it.
  for(const m of clean.matchAll(/(?:WON(?:\s+rating)?|Meltzer(?:\s+star)?\s+rating)[^\n]{0,30}?\(\s*([+−-]?\d+(?:[.,]\d+)?)\s*\)/gi))addWon(m[1]);
  for(const m of clean.matchAll(/(?:\bWON|\bMeltzer|\bWrestling Observer Newsletter)[^\n.]{0,45}?\b([+−-]?\d+[.,]\d+)\s*(?:[- ]?star|estrelas?|★)/gi))addWon(m[1]);
  for(const m of clean.matchAll(/\b([+−-]?\d+[.,]\d+)\s*[- ]?star(?:s| rating)?\s*(?:\([^)]{0,30}\)\s*)?(?:Wrestling Observer Newsletter|WON|Meltzer)/gi))addWon(m[1]);
 }
 let weighted=[],labelled=[];const add=(a,s)=>{let n=numeric(s);if(Number.isFinite(n)&&n>=0&&n<=10)a.push(n)};
 for(const m of clean.matchAll(/\bCurrent Total Rating\s*(?:\(\?\))?\s*[:–—]\s*((?:10|[0-9])[.,]\d{1,2})\b/gi))add(weighted,m[1]);
 if(!weighted.length)for(const m of clean.matchAll(/(?<![\d.,])((?:10|[0-9])[.,]\d{1,2})\s*[.;]?\s+Current Total Rating\b(?!\s*[:–—])/gi))add(weighted,m[1]);
 for(const m of clean.matchAll(/\bCAGEMATCH(?:\s+(?:Matchguide|event|show|overall|rating|score|nota|evaluation))*\s*[:–—|]?\s*((?:10|[0-9])(?:[.,]\d{1,2})?)\s*\/\s*10\b/gi))add(labelled,m[1]);
 for(const m of clean.matchAll(/\b((?:10|[0-9])(?:[.,]\d{1,2})?)\s*\/\s*10\s+CAGEMATCH\b/gi))add(labelled,m[1]);

 // On a mixed result the show score needs an explicit event context, not a match score.
 if(kind==='show'&&(/\bMatchguide rating\b|\bMatch type:|\bFixture:|\bWON rating:/i.test(clean))){labelled=[];weighted=[];}
 return {won:uniq(won),cage:uniq(weighted.length?weighted:labelled),refs};
}
export function scopedRatingPaste(raw,event,label='',kind='match',markup=''){
 const text=String(raw||'');
 if(markup&&!text.startsWith('{')){
  const links=[...markup.slice(0,500000).matchAll(/\\bhref\\s*=\\s*(?:"([^"]+)"|'([^']+)')/gi)].map(m=>m[1]||m[2]);
  return collectRatingProposals(JSON.stringify({text,links}),event,label,kind,parseRatingPaste,canonicalRatingRef);
 }
 return collectRatingProposals(text,event,label,kind,parseRatingPaste,canonicalRatingRef);
}
export function ratingImportBox({event,label='',kind='match',stars,source,cage,cageSource,status,valid=()=>true,onFill=()=>{}}){
 const currentLabel=()=>typeof label==='function'?label():label;const identity=()=>[event.title,event.date,currentLabel()].join('|');
 const E=(t,v='')=>{let n=document.createElement(t);n.textContent=v;return n};const b=E('section');b.className='jc-panel cage37-import';
 const h=E('strong','Importar pesquisa local · sem créditos'),tip=E('p','Abra a pesquisa, copie o resultado com os links (ou use a extensão JOJO Capturar Notas) e cole abaixo. As notas ficam como proposta até sua confirmação.');tip.className='jc-note';
 const a=E('a','🔎 Abrir pesquisa Google ↗');a.className='act secondary';a.target='_blank';a.rel='noopener noreferrer';a.href='https://www.google.com/search?q='+encodeURIComponent(ratingQuery(event,currentLabel(),kind));
 a.addEventListener('click',()=>{a.href='https://www.google.com/search?q='+encodeURIComponent(ratingQuery(event,currentLabel(),kind));});
 const t=E('textarea');t.rows=3;t.placeholder='Ctrl+V · resultado copiado, página CAGEMATCH ou captura JOJO';t.setAttribute('aria-label','Resultado da pesquisa copiado');t.style.width='100%';
 let markup='',parsed=null;const output=E('div'),info=E('p','Nenhum dado importado.');info.className='jc-note';info.setAttribute('role','status');const controls=E('div');controls.className='jl32-actions';
 function button(name,fn){const n=E('button',name);n.type='button';n.className='act secondary';n.onclick=fn;return n}
 const select=(name,values)=>{const l=E('label',name+' '),s=E('select');s.setAttribute('aria-label',name);if(values.length!==1)s.add(new Option('Selecione…',''));for(const v of values)s.add(new Option(String(v),String(v)));l.append(s);output.append(l);return s;};
 function inspect(){
  if(!valid())return;
  const captured=identity();
  parsed=scopedRatingPaste(t.value,event,currentLabel(),kind,markup);
  output.replaceChildren();
  const w=kind==='match'?select('WON',parsed.won):null,c=select('CAGEMATCH',parsed.cage),r=select('Referência exata',parsed.refs);
  function fill(){
   if(!valid()||identity()!==captured)return;
   if(!r.value){info.textContent='A captura não confirmou um link para esta identidade. Confira a fonte manualmente.';return;}
   let changed=0;const differences=[];
   for(const [selected,input,refInput,name] of [[w,stars,source,'WON'],[c,cage,cageSource,'CAGEMATCH']]){
    if(!selected||selected.value===''||!input||!refInput)continue;
    if(input.value!==''&&Number(input.value)!==Number(selected.value)){
     differences.push(name+' '+input.value+' → '+selected.value);continue;
    }
    if(refInput.value&&canonicalRatingRef(refInput.value,kind)!==r.value){
     differences.push(name+' · referência anterior');continue;
    }
    if(input.value===''||!refInput.value){input.value=selected.value;refInput.value=r.value;changed++;}
   }
   info.textContent=(changed?'Propostas preenchidas. Revise e confirme o salvamento.':'Nenhum campo vazio foi preenchido.')+
    (differences.length?' Divergências para revisar: '+differences.join(' · '):'');
   if(status)status.textContent=info.textContent;
   if(changed)onFill();
  }
  const conflicts=parsed.conflict||!parsed.refs.length;
  output.append(button('Preencher campos selecionados',fill));
  info.textContent=conflicts?'A captura não trouxe uma associação única. Confira data, luta e referência.':'Confira os dados antes de salvar.';
  if(!conflicts&&(parsed.won.length===1||parsed.cage.length===1))fill();
 }
 t.addEventListener('paste',ev=>{markup=ev.clipboardData?.getData('text/html')||'';const plain=ev.clipboardData?.getData('text/plain');if(plain){ev.preventDefault();t.value=plain;inspect();}});t.addEventListener('input',()=>{markup='';});
 controls.append(button('📋 Colar captura da extensão',async()=>{try{t.value=await navigator.clipboard.readText();markup='';inspect();}catch{info.textContent='Use Ctrl+V no campo acima (permissão de leitura da área de transferência indisponível).';t.focus();}}),button('Interpretar texto colado',inspect));b.append(h,tip,a,t,controls,info,output);return b;
}
