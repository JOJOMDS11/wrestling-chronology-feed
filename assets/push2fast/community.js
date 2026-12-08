import {mountCardCapture} from './card-capture38.js?v=2026120242';
import {youkuSpec,youkuSource,biliSpec,biliSource,normalizedVideo,mountVideoSelector} from './video38.js?v=2026120239';
import {scoreBadge,scoreLevel} from './ratings30.js?v=2026120230';
import {mountShowRank} from './show-rank30.js?v=2026120232';
import {mountWrestlerSearch} from './explore21.js?v=20261206megapatch1';
import {linkGroup,searchOptions} from './free-search.js?v=2026120238';
import {openCardLink} from './rc116-link-match.js?v=2026120242';
import {openWebNotes,bindShowSearch,searchCardNotes} from './web-notes-rc112.js?v=2026120242';
import {ratingButton,ratingReveal} from './ratings-preference-rc9.js?v=20116';
import {syncEventNotes,syncEventText} from './cards-admin-rc7.js?v=20261208admincardpaste2';
import {queueWatchSample} from './watch-samples.js?v=20116';
import {partNumber} from './multipart1943.js?v=20116';
import {queueMatch} from './legend-sync.js?v=2026120242';
import {mountCardAdmin} from './card-admin-rc5.js?v=20261208cardnotesbutton3';
import {cageReference} from './cage2001.js?v=20261201auth17';
import {mergeRatings,filterRatings,sortRatings,cageRows} from './legend-ratings.js?v=20116';
import {dailymotionSpec,dmPlayback,dmShared,dmSaveShared,roomCode} from './dailymotion.js?v=20116';
import {dmToolParse} from './admin-tools.js?v=20116';
import {mountWatchParty} from './watchparty-ui.js?v=20261206hostsync1';
// JOJO PUSH 2 FAST — community
// Shared state is passed explicitly through the runtime; no globals or eval.
export function create_community(__jojoRuntime){
function jcButton(label,fn,cls='act'){let b=(0,__jojoRuntime.el)('button',cls,label);b.type='button';b.onclick=fn;return b}

function jcField(parent,label,tag='input',value=''){let l=(0,__jojoRuntime.el)('label','jc-field',label),i=(0,__jojoRuntime.el)(tag);if(tag==='input')i.type='text';i.value=value;l.append(i);parent.append(l);return i}

function jcSelect(parent,label,options,value=''){let i=(0,__jojoRuntime.jcField)(parent,label,'select');for(let [v,t] of options)i.add(new Option(t,v));i.setAttribute('aria-label',label);i.value=value;return i}

function jcCheck(parent,label,value=false){let l=(0,__jojoRuntime.el)('label','jc-check'),i=(0,__jojoRuntime.el)('input');i.type='checkbox';i.checked=value;l.append(i,document.createTextNode(label));parent.append(l);return i}

function jcDialog(id,title){let d=(0,__jojoRuntime.$)(id);if(!d){d=(0,__jojoRuntime.el)('dialog','jc-dialog');d.id=id;let h=(0,__jojoRuntime.el)('header','jc-head'),t=(0,__jojoRuntime.el)('h2','',title);t.id=id+'Title';d.setAttribute('aria-labelledby',t.id);h.append(t,(0,__jojoRuntime.jcButton)('✕ Fechar',()=>d.close()));let b=(0,__jojoRuntime.el)('div','jc-body');b.id=id+'Body';d.append(h,b);document.body.append(d)}if(id==='jcEvent')d.classList.add('j20-card-modal');if(!d.open)d.showModal();return (0,__jojoRuntime.$)(id+'Body')}

function jcError(box,e){box.append((0,__jojoRuntime.el)('p','jc-warn',e.message||'Não foi possível consultar a Oracle.'))}

function jcMeta(r){let co=r._company||r.company||__jojoRuntime.state.company;return {id:(0,__jojoRuntime.watchId)(r),title:String(r.title||''),company:co,date:String(r.date||''),kind:(0,__jojoRuntime.isPpv)(r)?'ppv':'weekly'}}

function jcFmt(n){return Number(n).toLocaleString('pt-BR',{maximumFractionDigits:2})}

function jcScore(r){return r&&r.count?'★ '+(0,__jojoRuntime.jcFmt)(r.average/2)+'/5 · '+(0,__jojoRuntime.jcFmt)(r.average)+'/10 · '+r.count+' avaliação(ões)':'Ainda sem avaliações'}

async function jcCall(a,p={}){let token=__jojoRuntime.jojoMemberSession?.token;if(!token)throw Error('Entre na sua conta.');let d=await (0,__jojoRuntime.jojoAccount)('community_'+a,p);if(token!==__jojoRuntime.jojoMemberSession?.token)throw Error('Sessão alterada.');return d}

function jcReviewControl(root,e,m=null){let rating=m?m.rating:e.rating,selected=rating.mine?.score??null;let row=(0,__jojoRuntime.el)('div','jc-rating');row.append((0,__jojoRuntime.el)('strong','jc-gold',(0,__jojoRuntime.jcScore)(rating)));let f=(0,__jojoRuntime.el)('div','jc-stars');let label=(0,__jojoRuntime.el)('small','',selected===null?'Sua nota: não avaliado':'Sua nota: '+(0,__jojoRuntime.jcFmt)(selected/2)+' estrelas');for(let n=1;n<=5;n++){let b=(0,__jojoRuntime.jcButton)(n<=((selected||0)/2)?'★':'☆',()=>{input.value=String(n*2);sync()},'jc-star');b.setAttribute('aria-label',n+' estrelas');f.append(b)}let input=(0,__jojoRuntime.el)('select');input.add(new Option('Sem nota',''));for(let n=0;n<=10;n++)input.add(new Option((0,__jojoRuntime.jcFmt)(n/2)+' ★ · '+n+'/10',String(n)));input.value=selected===null?'':String(selected);let sync=()=>{label.textContent=input.value===''?'Sua nota: não avaliado':'Sua nota: '+(0,__jojoRuntime.jcFmt)(Number(input.value)/2)+' estrelas';[...f.children].forEach((b,i)=>{let v=Number(input.value)/2;b.textContent=v>=i+1?'★':v>=i+.5?'◐':'☆';b.classList.toggle('on',v>i)})};input.setAttribute('aria-label',m?'Minha nota para '+m.label:'Minha nota para o show');input.onchange=sync;sync();row.append(f,label,input);let comment=null,spoiler=null;const commentArea=m?__jojoRuntime.el('details','jc-match-comment'):row;
 if(m){commentArea.append(__jojoRuntime.el('summary','',rating.mine?.comment?'+ Editar comentário':'+ Adicionar comentário'));row.append(commentArea)}
 comment=(0,__jojoRuntime.jcField)(commentArea,'Comentário opcional','textarea',rating.mine?.comment||'');comment.maxLength=700;
 spoiler=(0,__jojoRuntime.jcCheck)(commentArea,'Contém spoilers',rating.mine?.spoiler===1);
 const privateComment=m?jcCheck(commentArea,'Somente eu posso ler',rating.mine?.private===true||!rating.mine?.comment):null;
 let b=(0,__jojoRuntime.jcButton)('Salvar avaliação',async()=>{b.disabled=true;try{let d=await (0,__jojoRuntime.jcCall)('rating',{id:e.id,match:m?.id,score:input.value===''?null:Number(input.value),comment:comment?.value||'',spoiler:spoiler?.checked||false,...(m?{commentPrivate:privateComment.checked}:{})});(0,__jojoRuntime.jcShowEvent)(d);
 if(m&&__jojoRuntime.JC.event===e.id){[...__jojoRuntime.$('jcEventBody').querySelectorAll('.rc5-match')].find(x=>x.dataset.matchId===m.id)?.querySelector('.rc5-match-edit > summary')?.focus({preventScroll:true});}
 (0,__jojoRuntime.jcRefreshSummaries)(true)}catch(err){(0,__jojoRuntime.jcError)(row,err)}finally{b.disabled=false}},'act primary');row.append(b);root.append(row)}

async function jcOpenEvent(r,focusCard=false){let root=(0,__jojoRuntime.jcDialog)('jcEvent','Avaliações e card de lutas');root.replaceChildren((0,__jojoRuntime.el)('p','','Consultando a comunidade…'));let meta=typeof r==='string'?null:{...(0,__jojoRuntime.jcMeta)(r),official_url:r.official_url,images:__jojoRuntime.eventImage?.(r)||[]},id=typeof r==='string'?r:meta.id;__jojoRuntime.JC.meta=meta;__jojoRuntime.JC.event=id;try{if(meta&&(0,__jojoRuntime.jojoIsAdmin)())await (0,__jojoRuntime.jcCall)('sync',{events:[meta]});let d=await (0,__jojoRuntime.jcCall)('event',{id});if(__jojoRuntime.JC.event===id&&(0,__jojoRuntime.$)('jcEvent').open){(0,__jojoRuntime.jcShowEvent)(d);if(focusCard){root.scrollTop=0;__jojoRuntime.$('jcEvent').scrollTop=0;}}}catch(e){if(__jojoRuntime.JC.event===id){root.replaceChildren();(0,__jojoRuntime.jcError)(root,e);if(meta)root.append((0,__jojoRuntime.el)('p','','Se necessário, peça ao administrador para sincronizar o catálogo.'))}}}

async function rc116RefreshEvent(id){const R=__jojoRuntime;if(R.JC.event!==id||!R.$('jcEvent').open)return;const dialog=R.$('jcEvent'),root=R.$('jcEventBody'),scroll=root.scrollTop,outer=dialog.scrollTop,token=R.jojoMemberSession?.token;const data=await R.jcCall('event',{id});if(R.JC.event!==id||!dialog.open||token!==R.jojoMemberSession?.token)return;jcShowEvent(data);root.scrollTop=scroll;dialog.scrollTop=outer;R.jcRefreshSummaries?.(true);const current=R.state.current;if(current&&R.watchId(current)===id)R.stPlayerUpdate?.(current);}
function jcShowEvent(e){if(__jojoRuntime.JC.event!==e.id||!(0,__jojoRuntime.$)('jcEvent').open)return;let root=(0,__jojoRuntime.$)('jcEventBody');root.replaceChildren();let hero=(0,__jojoRuntime.el)('section','jc-panel jc-eventhero rc5-card-hero');
 const cover=__jojoRuntime.el('img','rc5-card-cover');cover.alt='';cover.decoding='async';
 const heading=__jojoRuntime.el('div','rc5-card-heading');hero.append(cover,heading);
 __jojoRuntime.jojoSetPoster?.(cover,__jojoRuntime.JC.meta?.images||[],e.title,e.company);
 if(!__jojoRuntime.JC.meta?.images?.length)cover.hidden=true;
 heading.append((0,__jojoRuntime.el)('small','jc-kicker',(__jojoRuntime.names[e.company]||e.company)+' · '+(__jojoRuntime.cardDateBR?.(e.date)||e.date)),(0,__jojoRuntime.el)('h2','',e.title));let fav=(0,__jojoRuntime.jcButton)('♡ Adicionar aos 4 favoritos',async()=>{fav.disabled=true;try{let p=await (0,__jojoRuntime.jcCall)('profile'),f=(p.profile.favorites||[]).map(x=>x.id);if(f.includes(e.id)){f=f.filter(x=>x!==e.id)}else{if(f.length>=4)throw Error('Você já tem quatro favoritos. Remova um no perfil.');f.push(e.id)}await (0,__jojoRuntime.jcCall)('profile_save',{...p.profile,favorites:f});fav.textContent=f.includes(e.id)?'♥ Nos favoritos':'♡ Adicionar aos 4 favoritos'}catch(err){(0,__jojoRuntime.jcError)(hero,err)}finally{fav.disabled=false}});
 const heroMetrics=__jojoRuntime.el('div','rc6-metrics');
 heroMetrics.append(scoreBadge('cage',e.cage?.score),scoreBadge('jojo',e.rating?.count?e.rating.average/2:null));heroMetrics.append(__jojoRuntime.el('span','',e.matches.length+' lutas'));if(e.cage?.reference){const ref=jc182Ref('Ver fonte ↗',e.cage.reference);ref.dataset.ratingValue='';heroMetrics.append(ref);}heading.append(heroMetrics,ratingButton());
 heading.append(fav);
 if(e.rating.count){let distribution=(0,__jojoRuntime.el)('details');distribution.dataset.ratingValue='';distribution.append((0,__jojoRuntime.el)('summary','','Distribuição das notas'));for(let n=10;n>=0;n--){let count=e.distribution?.[n]||0;if(!count)continue;let r=(0,__jojoRuntime.el)('div','jc-barline'),track=(0,__jojoRuntime.el)('div','jc-track'),bar=(0,__jojoRuntime.el)('i');bar.style.width=(count/e.rating.count*100)+'%';track.append(bar);r.append((0,__jojoRuntime.el)('small','',(0,__jojoRuntime.jcFmt)(n/2)+' ★ · '+count),track);distribution.append(r)}hero.append(distribution)}root.append(hero);const tabs=__jojoRuntime.el('nav','rc6-tabs');const cardTab=jcButton('Ver card',()=>switchView('card')),rateTab=jcButton('★ Avaliar show',()=>switchView('rate'));tabs.append(cardTab,rateTab);root.append(tabs);let c=(0,__jojoRuntime.el)('section','jc-panel');c.id='jc1916EventCard';c.append((0,__jojoRuntime.el)('h2','','Card de lutas'));
 const completeness=e.card?.state==='complete'?'Card completo':e.card?.state==='announced'?'Card anunciado':e.matches.length?'Card parcial / cobertura a confirmar':'Card ainda não cadastrado';
 const cardState=__jojoRuntime.el('p','jc-note',completeness+(e.matches.length?' · '+e.matches.length+' lutas':''));
 const cardSource=e.card?.source||e.matches[0]?.source;
 if(cardSource){try{const u=new URL(cardSource);if(u.protocol==='https:'){const source=__jojoRuntime.el('a','',u.hostname+' ↗');source.href=u.href;source.dataset.spoilerReference='';source.target='_blank';source.rel='noopener noreferrer';cardState.append(' · ',source);if(u.hostname==='en.wikipedia.org'){const license=__jojoRuntime.el('a','','CC BY-SA 4.0');license.href='https://creativecommons.org/licenses/by-sa/4.0/';license.target='_blank';license.rel='noopener noreferrer';cardState.append(' · Adaptado, sem resultados · ',license);}}}catch{}}
 c.append(cardState);if(__jojoRuntime.jojoIsAdmin()){
 const syncInfo=__jojoRuntime.el('p','jc-note'),sync=jcButton('Buscar notas das lutas (WON + CAGEMATCH)',async()=>{
  sync.disabled=true;
  try{
   const box=__jojoRuntime.el('section','jc-panel');syncInfo.replaceWith(box);
   await searchCardNotes(__jojoRuntime,e.id,box,()=>box.isConnected&&__jojoRuntime.$('jcEvent').open,()=>rc116RefreshEvent(e.id));
  }catch(err){if(syncInfo.isConnected)syncInfo.textContent=err.message;else c.append(__jojoRuntime.el('p','jc-note',err.message));}
  finally{sync.disabled=false;}
 });
 c.append(sync,syncInfo);
 const eventRow=()=>__jojoRuntime.state.rows.find(r=>__jojoRuntime.watchId(r)===e.id)||(__jojoRuntime.state.current&&__jojoRuntime.watchId(__jojoRuntime.state.current)===e.id?__jojoRuntime.state.current:null);
 c.append(jcButton('Corrigir data do evento',()=>{
  const r=eventRow();
  if(r){__jojoRuntime.$('jcEvent').close();__jojoRuntime.openEventEditor(r);}
  else syncInfo.textContent='Abra o evento pela biblioteca para corrigir a data.';
 }));
}let prefs=localStorage.getItem((0,__jojoRuntime.jojoPrivateKey)('jc_spoiler'))||'card';let mode=(0,__jojoRuntime.jcSelect)(c,'Preferência antisspoiler',[['hide','Ocultar card e comentários'],['card','Card sem resultados'],['full','Card + comentários (podem conter spoilers)']],prefs);let list=(0,__jojoRuntime.el)('div','jc-matches'),reviews=(0,__jojoRuntime.el)('section','jc-panel'),partialRows=[],partialPanel=(0,__jojoRuntime.el)('section','jc-panel jc-individual-sources');
const drawPartialSources=()=>{
 partialPanel.replaceChildren();
 if(mode.value==='hide'||!partialRows.length){partialPanel.hidden=true;return;}
 const norm=value=>String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const groups=new Map();
 for(const raw of partialRows){
  const label=String(raw.label||raw.match_label||raw.match||raw.title||('Luta individual '+String(raw.id||''))).trim();
  const key=norm(label)||String(raw.id||label);
  let group=groups.get(key);
  if(!group){group={label,sources:[],stars:raw.stars,cage:raw.cage};groups.set(key,group);}
  const variants=Array.isArray(raw.sources)&&raw.sources.length?raw.sources:[raw];
  for(const variant of variants){
   const url=String(variant.url||variant.video_url||variant.source_url||raw.url||raw.video_url||raw.source_url||'').trim();
   if(!url||!jc193VideoSpec(url))continue;
   if(!group.sources.some(item=>item.url===url))group.sources.push({...raw,...variant,url,sourceLabel:variant.label||variant.type||'Fonte '+(group.sources.length+1)});
  }
 }
 const entries=[...groups.values()];
 if(!entries.length){partialPanel.hidden=true;return;}
 partialPanel.hidden=false;
 partialPanel.append(__jojoRuntime.el('h3','','Lutas individuais deste show ('+entries.length+')'));
 partialPanel.append(__jojoRuntime.el('p','jc-note','Estas lutas podem ser assistidas separadamente. Quando houver mais de uma fonte, escolha outra sem trocar de luta ou de player.'));
 for(const group of entries){
  const article=__jojoRuntime.el('article','jc-individual-source-match');
  article.append(__jojoRuntime.el('strong','',group.label));
  const notes=[Number.isFinite(group.stars)?'WON '+group.stars+'★':'',Number.isFinite(group.cage)?'CAGEMATCH '+group.cage+'/10':''].filter(Boolean);
  if(notes.length)article.append(__jojoRuntime.el('small','jc-note',notes.join(' · ')));
  const openSource=source=>jc193OpenVideo({...source,id:source.critic?source.id:'p'+String(source.id||source.url),company:e.company,date:e.date,title:group.label,event_id:e.id,video_scope:'match',video_url:source.url,catalogue_partial:!source.critic,from_event:true,label:group.label});
  if(group.sources.length){
   article.append(jcButton('▶ Assistir luta',()=>openSource(group.sources[0]),'act primary'));
   if(group.sources.length>1){
    const alternatives=__jojoRuntime.el('details','jc-individual-source-variants');
    alternatives.append(__jojoRuntime.el('summary','','Outras fontes ('+(group.sources.length-1)+')'));
    for(const source of group.sources.slice(1))alternatives.append(jcButton('Usar '+source.sourceLabel,()=>openSource(source),'act secondary'));
    article.append(alternatives);
   }
  }else article.append(__jojoRuntime.el('small','jc-note','Luta cadastrada, mas ainda sem uma fonte de vídeo disponível.'));
  partialPanel.append(article);
 }
};let draw=()=>{localStorage.setItem((0,__jojoRuntime.jojoPrivateKey)('jc_spoiler'),mode.value);list.replaceChildren();drawPartialSources();reviews.replaceChildren((0,__jojoRuntime.el)('h3','','Resenhas da comunidade'));if(mode.value==='hide'){list.append((0,__jojoRuntime.el)('p','','Card oculto por sua preferência.'));reviews.append((0,__jojoRuntime.el)('p','','Comentários ocultos.'));return}if(!e.matches.length)list.append((0,__jojoRuntime.el)('p','','Card ainda não cadastrado. Você pode avaliar o show normalmente.'));for(const [i,m] of e.matches.entries()){
 const box=__jojoRuntime.el('article','jc-match rc5-match');box.dataset.matchId=m.id;
 const header=__jojoRuntime.el('div','rc5-match-row'), order=__jojoRuntime.el('span','rc5-match-order',String(i+1).padStart(2,'0'));
 order.setAttribute('aria-label','Luta '+(i+1));
 const title=__jojoRuntime.el('div','rc5-match-title');
 const duration=Number.isInteger(m.duration)?Math.floor(m.duration/60)+':'+String(m.duration%60).padStart(2,'0'):'';
 title.append(__jojoRuntime.el('h3','',m.label),__jojoRuntime.el('small','',[m.stipulation,duration].filter(Boolean).join(' · ')));if(m.legend){const legend=__jojoRuntime.el('small','','Luta lendária');legend.dataset.ratingValue='';title.append(legend);}
 const scores=__jojoRuntime.el('dl','rc5-match-scores');
 for(const [name,provider,value,suffix] of [
  ['WON','won',m.external?.stars,'★'],['CAGEMATCH','cage',m.external?.cage,'/10'],
  ['JOJO','jojo',m.rating?.count?m.rating.average/2:null,'/5'],['Minha','jojo',m.rating?.mine?.score==null?null:m.rating.mine.score/2,'/5']
 ]){
  const metric=__jojoRuntime.el('div'),score=__jojoRuntime.el('dd','rating30-value',
    Number.isFinite(value)?value.toLocaleString('pt-BR',{maximumFractionDigits:10})+suffix:'—');
  score.dataset.quality=scoreLevel(provider,value);
  metric.append(__jojoRuntime.el('dt','',name),score);scores.append(metric);
 }
 header.append(order,title,scores);box.append(header);const refs=__jojoRuntime.el('small','jc-note');refs.dataset.ratingValue='';for(const [label,url] of [['Fonte da nota WON ↗',m.external?.source],['Fonte CAGEMATCH ↗',m.external?.cageSource]]){try{const u=new URL(url);if(u.protocol==='https:'&&!u.username&&!u.password){if(refs.childNodes.length)refs.append(' · ');const link=jc182Ref(label,u.href);link.dataset.spoilerReference='';refs.append(link);}}catch{}}if(refs.childNodes.length)box.append(refs);if(m.external?.source==='https://en.wikipedia.org/wiki/List_of_professional_wrestling_matches_rated_5_or_more_stars_by_Dave_Meltzer'){const attr=__jojoRuntime.el('small','jc-note','WON reportada por '),a=__jojoRuntime.el('a','','Wikipedia · colaboradores'),lic=__jojoRuntime.el('a','','CC BY-SA 4.0');a.href=m.external.source;a.dataset.spoilerReference='';lic.href='https://creativecommons.org/licenses/by-sa/4.0/';for(const link of [a,lic]){link.target='_blank';link.rel='noopener noreferrer';}attr.append(a,' · ',lic);attr.dataset.ratingValue='';box.append(attr);}if(__jojoRuntime.jojoIsAdmin()){const actions=__jojoRuntime.el('div','rc116-match-actions');actions.append(jcButton('🔎 Buscar notas desta luta',()=>openWebNotes(__jojoRuntime,e,m,{matchId:m.id,onSaved:()=>rc116RefreshEvent(e.id)})),jcButton('🔗 Vincular luta individual',()=>openCardLink(__jojoRuntime,e,m,()=>rc116RefreshEvent(e.id))));box.append(actions);}
 const controls=__jojoRuntime.el('details','rc5-match-edit');
 controls.append(__jojoRuntime.el('summary','','Avaliar / comentar'));
 jcReviewControl(controls,e,m);
 let b=jcButton((e.motn===m.id?'✓ Minha luta da noite':'Votar como luta da noite')+' · '+m.votes,async()=>{
  b.disabled=true;try{jcShowEvent(await __jojoRuntime.jcCall('motn',{id:e.id,match:e.motn===m.id?null:m.id}));}
  catch(err){jcError(controls,err);}finally{b.disabled=false;}
 });
 controls.append(b);box.append(controls);
 const reactions=__jojoRuntime.el('details','rc5-match-reviews');
 if(m.reviews?.length){reactions.append(__jojoRuntime.el('summary','','Comentários · '+m.reviews.length));box.append(reactions);}
 for(const review of m.reviews||[]){
  const line=__jojoRuntime.el('div','jc-review');line.append(__jojoRuntime.el('strong','',review.name));
  if(review.spoiler&&mode.value!=='full'){const reveal=__jojoRuntime.jcButton('⚠ Revelar comentário com spoilers',()=>reveal.replaceWith(__jojoRuntime.el('p','',review.comment)));line.append(reveal)}
  else line.append(__jojoRuntime.el('p','',review.comment));
  reactions.append(line);
 }
 list.append(box)}for(let r of e.reviews){let b=(0,__jojoRuntime.el)('div','jc-review');const reviewer=__jojoRuntime.el('strong','',r.name),score=__jojoRuntime.el('span','',' · '+jcFmt(r.score/2)+' ★');score.dataset.ratingValue='';reviewer.append(score);b.append(reviewer);if(r.spoiler&&mode.value!=='full'){let reveal=(0,__jojoRuntime.jcButton)('⚠ Revelar comentário com spoilers',()=>reveal.replaceWith((0,__jojoRuntime.el)('p','',r.comment)));b.append(reveal)}else b.append((0,__jojoRuntime.el)('p','',r.comment));if((0,__jojoRuntime.jojoIsAdmin)())b.append((0,__jojoRuntime.jcButton)('Remover comentário',async()=>{if(!confirm('Remover comentário sem alterar a nota?'))return;try{(0,__jojoRuntime.jcShowEvent)(await (0,__jojoRuntime.jcCall)('review_clear',{id:e.id,member:r.member_id}))}catch(err){(0,__jojoRuntime.jcError)(b,err)}}));reviews.append(b)}if(!e.reviews.length)reviews.append((0,__jojoRuntime.el)('p','','Nenhum comentário ainda.'))};mode.onchange=draw;c.append(list,partialPanel);const adminPane=__jojoRuntime.el('section','rc6-admin');const adminTab=jcButton('Gerenciar card',()=>switchView('admin'));if(__jojoRuntime.jojoIsAdmin()){
 tabs.append(adminTab);const token=__jojoRuntime.jojoMemberSession?.token;
 mountCardAdmin(__jojoRuntime,adminPane,{...e,id:e.id,reference:e.cage?.reference||cageReference(__jojoRuntime.JC.meta||{})},{
  valid:()=>root.contains(adminPane)&&__jojoRuntime.JC.event===e.id&&__jojoRuntime.$('jcEvent').open&&token===__jojoRuntime.jojoMemberSession?.token,
  onSaved:()=>rc116RefreshEvent(e.id),
  onVideos:()=>queueMatch(__jojoRuntime,{...e,id:e.id.split('|').slice(1).join('|')}),
  onEdit:()=>jcEditCard(e),
  cardMatches:e.matches||[],initialSource:e.card?.source||e.matches?.[0]?.source||''
 });
 }root.append(c,reviews,adminPane);draw();
 __jojoRuntime.jojoAccount('community_critic_partial_list',{event_id:e.id}).then(data=>{if(!partialPanel.isConnected)return;partialRows=Array.isArray(data.rows)?data.rows:[];drawPartialSources();}).catch(()=>{if(!partialPanel.isConnected||mode.value==='hide')return;partialPanel.hidden=false;partialPanel.replaceChildren(__jojoRuntime.el('h3','','Lutas individuais deste show'),__jojoRuntime.el('p','jc-note','Não foi possível carregar a lista de lutas individuais neste momento.'));});
 const footer=__jojoRuntime.el('section','rc6-footer');footer.append(jcButton('★ Avaliar este card',()=>switchView('rate'),'act primary'));root.append(footer);
 const ratePanel=__jojoRuntime.el('section','rc6-rate-panel');const drafts=[];const status=__jojoRuntime.el('p','jc-note');status.setAttribute('role','status');
 const comments=jcCheck(ratePanel,'Ativar comentários das lutas',false);
 const makeRating=(m)=>{const mine=(m?m.rating:e.rating)?.mine||{},row=__jojoRuntime.el('article','rc6-rate-row');row.append(__jojoRuntime.el('strong','',m?m.label:'Minha nota geral para o show'));
 const line=__jojoRuntime.el('div','rc6-starline'),stars=__jojoRuntime.el('div','rc6-stars'),sel=__jojoRuntime.el('select');sel.setAttribute('aria-label',m?'Nota de '+m.label:'Nota geral do show');sel.add(new Option('Sem nota',''));for(let i=0;i<=10;i++)sel.add(new Option(jcFmt(i/2)+' ★',String(i)));sel.value=mine.score==null?'':String(mine.score);
 const paint=()=>{for(const [i,b] of [...stars.children].entries()){const n=sel.value===''?-1:Number(sel.value);b.textContent=n>=2*(i+1)?'★':n===2*i+1?'◐':'☆';b.setAttribute('aria-pressed',String(n===2*(i+1)));}};
 for(let i=1;i<=5;i++){const b=jcButton('☆',()=>{sel.value=String(Number(sel.value)===i*2?i*2-1:i*2);paint();},'rc6-star');b.setAttribute('aria-label',i+' estrelas (clique novamente para meia estrela)');stars.append(b);}sel.onchange=paint;paint();line.append(stars,sel);row.append(line);
 if(m){const ext=[Number.isFinite(m.external?.stars)?'WON '+jcFmt(m.external.stars)+'★':'',Number.isFinite(m.external?.cage)?'CAGE '+jcFmt(m.external.cage):''].filter(Boolean);if(ext.length)row.append(__jojoRuntime.el('small','rc6-external',ext.join(' · ')));}
 const detail=__jojoRuntime.el('details','rc6-comment');detail.append(__jojoRuntime.el('summary','','💬 Comentário opcional'));const comment=jcField(detail,'Seu comentário','textarea',mine.comment||'');comment.maxLength=700;const spoiler=jcCheck(detail,'Contém spoilers',!!mine.spoiler);const priv=m?jcCheck(detail,'Somente eu posso ler',mine.private===true||!mine.comment):null;row.append(detail);ratePanel.append(row);
 const read=()=>({match:m?.id||null,score:sel.value===''?null:Number(sel.value),comment:comment.value,spoiler:spoiler.checked,...(m?{commentPrivate:priv.checked}:{})});const original=JSON.stringify(read());drafts.push({read,original,detail,isMatch:!!m});};
 for(const m of e.matches)makeRating(m);makeRating(null);comments.onchange=()=>{for(const d of drafts)if(d.isMatch)d.detail.open=comments.checked;};
 const save=jcButton('Salvar avaliações',async()=>{if(save.disabled)return;const changed=drafts.filter(d=>JSON.stringify(d.read())!==d.original).map(d=>d.read());if(!changed.length){status.textContent='Nenhuma alteração para salvar.';return;}if(new TextEncoder().encode(JSON.stringify(changed)).length>15000){status.textContent='O conjunto de comentários é grande demais para uma requisição. Reduza os textos antes de salvar.';return;}if(changed.some(x=>x.score===null&&x.comment.trim())){status.textContent='Selecione uma nota antes de salvar um comentário.';return;}save.disabled=true;try{const updated=await jcCall('rating_batch',{id:e.id,ratings:changed});if(__jojoRuntime.JC.event===e.id&&__jojoRuntime.$('jcEvent').open){jcShowEvent(updated);__jojoRuntime.jcRefreshSummaries(true);__jojoRuntime.$('jcEventBody').prepend(__jojoRuntime.el('p','jc-note','Avaliações salvas.'));}}catch(err){status.textContent='Não foi possível confirmar o salvamento: '+err.message+' · reabra para conferir antes de repetir.';}finally{save.disabled=false;}},'act primary');ratePanel.append(status,save);root.append(ratePanel);
 function switchView(view){if(view==='rate'&&mode.value==='hide'){if(!confirm('Revelar os participantes para avaliar as lutas?'))return;}c.hidden=view!=='card';reviews.hidden=view!=='card';footer.hidden=view!=='card';ratePanel.hidden=view!=='rate';adminPane.hidden=view!=='admin';for(const [b,v] of [[cardTab,'card'],[rateTab,'rate'],[adminTab,'admin']])b.setAttribute('aria-pressed',String(view===v));if(view==='admin')adminPane.querySelector('details').open=true;root.scrollTop=0;}
 switchView('card');}


function jcEditCard(e,reference=''){let root=(0,__jojoRuntime.jcDialog)('jcCardEdit','Gerenciar card · '+e.title);root.replaceChildren((0,__jojoRuntime.el)('p','','Inclua apenas participantes e estipulações. Não cole vencedores ou resultados. IDs das lutas existentes são preservados.'));let ref=cageRows.find(m=>m.date===e.date&&m.company===e.company&&jc191Title(m.title)===jc191Title(e.title));root.append(jc182Ref(ref?'Consultar card no CAGEMATCH (pode conter spoilers)':'Pesquisar evento no CAGEMATCH (pode conter spoilers)',ref?.cageSource||'https://www.cagematch.net/?id=1&view=search'));let source=(0,__jojoRuntime.jcField)(root,'Fonte de referência HTTPS','input',reference||e.matches[0]?.source||'');let rows=(0,__jojoRuntime.el)('div','jc-editrows');root.append(rows);let add=m=>{let r=(0,__jojoRuntime.el)('div','jc-panel'),label=(0,__jojoRuntime.jcField)(r,'Participantes / título','input',m?.label||''),stip=(0,__jojoRuntime.jcField)(r,'Tipo de combate','input',m?.stipulation||''),legend=(0,__jojoRuntime.jcCheck)(r,'Luta lendária',m?.legend===1||m?.legend===true);r.jcRead=()=>({...(m?.id?{id:m.id}:{}),label:label.value,stipulation:stip.value,legend:legend.checked});if(m?.id)r.append((0,__jojoRuntime.jcButton)('📋 Notas da luta / extensão',()=>openWebNotes(__jojoRuntime,e,m,{matchId:m.id})));r.append((0,__jojoRuntime.jcButton)('Remover linha',()=>r.remove()));rows.append(r)};e.matches.forEach(add);mountCardCapture(__jojoRuntime,root,e,e.matches,{valid:()=>root.isConnected&&!!root.closest('dialog')?.open&&__jojoRuntime.jojoIsAdmin()});root.append((0,__jojoRuntime.jcButton)('＋ Adicionar luta',()=>add(null)));let area=(0,__jojoRuntime.jcField)(root,'Importar JSON de lutas (opcional)','textarea');area.placeholder='[{"label":"Lutador A vs. Lutador B","stipulation":"Singles Match"}]';root.append((0,__jojoRuntime.jcButton)('Pré-visualizar JSON',()=>{try{let a=JSON.parse(area.value);if(!Array.isArray(a)||a.length>60||a.some(x=>!x||typeof x.label!=='string'))throw Error('Lista inválida');for(let m of a){let old=e.matches.find(x=>x.label===m.label&&x.stipulation===(m.stipulation||''));if(old&&[...rows.children].some(x=>x.jcRead().id===old.id))continue;add({...m,id:old?.id})}area.value=''}catch(err){(0,__jojoRuntime.jcError)(root,err)}}));let save=(0,__jojoRuntime.jcButton)('Publicar card revisado',async()=>{save.disabled=true;try{let d=await (0,__jojoRuntime.jcCall)('card',{id:e.id,source:source.value,matches:[...rows.children].map(x=>x.jcRead())});(0,__jojoRuntime.$)('jcCardEdit').close();(0,__jojoRuntime.jcShowEvent)(d)}catch(err){(0,__jojoRuntime.jcError)(root,err)}finally{save.disabled=false}},'act primary');root.append(save)}

function badgeText(summary,kind=''){
 return [kind!=='jojo'&&Number.isFinite(summary?.cage)?'CAGE ★ '+jcFmt(summary.cage)+'/10':'',kind!=='cage'&&summary?.count?'★ '+jcFmt(summary.average/2)+' · '+summary.count:''].filter(Boolean).join(' · ');
}
function jcRatingBadge(parent,r){try{let m=(0,__jojoRuntime.jcMeta)(r);for(const kind of ['jojo','cage']){let b=(0,__jojoRuntime.el)('small',kind==='cage'?'jc-cage-photo':'jc-badge');b.dataset.jcEvent=m.id;b.dataset.jcKind=kind;let s=__jojoRuntime.JC.ratings.get(m.id);b.textContent=badgeText(s,kind);b.hidden=!b.textContent;parent.append(b)}}catch(e){}}

function jcRefreshSummaries(force=false){clearTimeout(__jojoRuntime.jcSummaryTimer);__jojoRuntime.jcSummaryTimer=setTimeout(async()=>{if(!__jojoRuntime.jojoMemberSession||document.hidden)return;let surface=__jojoRuntime.stView==='home'?(0,__jojoRuntime.$)('stHome'):__jojoRuntime.stView==='library'?(0,__jojoRuntime.$)('stCatalogue'):__jojoRuntime.stView==='list'?(0,__jojoRuntime.$)('stMyList'):null;let nodes=surface?[...surface.querySelectorAll('[data-jc-event]')].filter(n=>n.isConnected&&!n.closest('[hidden]:not([data-jc-event])')):[],ids=[...new Set(nodes.map(n=>n.dataset.jcEvent))],sig=ids.join('\n');if(!force&&sig===__jojoRuntime.JC.lastSummary){for(const n of nodes){const value=badgeText(__jojoRuntime.JC.ratings.get(n.dataset.jcEvent),n.dataset.jcKind);if(n.hidden===!!value)n.hidden=!value;if(n.textContent!==value)n.textContent=value;}return;}__jojoRuntime.JC.lastSummary=sig;try{for(let i=0;i<ids.length;i+=40){let chunk=ids.slice(i,i+40),d=await (0,__jojoRuntime.jcCall)('summaries',{ids:chunk});for(let k of chunk){if(d.ratings[k])__jojoRuntime.JC.ratings.set(k,d.ratings[k]);else __jojoRuntime.JC.ratings.delete(k)}}for(let n of nodes){let r=__jojoRuntime.JC.ratings.get(n.dataset.jcEvent);let value=badgeText(r,n.dataset.jcKind);if(n.hidden===!!value)n.hidden=!value;if(n.textContent!==value)n.textContent=value}}catch(e){__jojoRuntime.JC.lastSummary=''}},300)}

function jc182Ref(label,url){let a=(0,__jojoRuntime.el)('a','',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}

function jc182FindCritic(m,rows){let hits=rows.filter(r=>r.date===m.date&&m.match.test((0,__jojoRuntime.clean)(r.title||'')));let exact=hits.filter(r=>(0,__jojoRuntime.isPpv)(r));if(exact.length===1)return exact[0];return hits.length===1?hits[0]:null}

const jc191Wiki='List_of_professional_wrestling_matches_rated_5_or_more_stars_by_Dave_Meltzer';
const jc191Source='https://en.wikipedia.org/wiki/'+jc191Wiki;
const jc191El=(...args)=>__jojoRuntime.el(...args);
const jc191Call=(a,p)=>__jojoRuntime.jcCall(a,p);
const jc191Btn=(...args)=>__jojoRuntime.jcButton(...args);
const jc191Field=(...args)=>__jojoRuntime.jcField(...args);
const jc191Select=(...args)=>__jojoRuntime.jcSelect(...args);
function jc191Norm(s){return __jojoRuntime.clean(s).replace(/[^a-z0-9]+/g,' ').trim()}
function jc191Title(s){return jc191Norm(s).replace(/^(wwe|wwf|aew|njpw|nxt|tna|roh|wcw|ecw) /,'').replace(/\b(19|20)\d{2}\b/g,'').replace(/\s+/g,' ').trim()}
function jc191Company(s){let n=jc191Norm(s);return ({wwf:'wwe','wwf wwe':'wwe','world wrestling entertainment':'wwe','new japan pro wrestling':'njpw','all elite wrestling':'aew','ring of honor':'roh','impact wrestling':'tna'})[n]||s.trim().toLowerCase().slice(0,60)}
const jc191Catalog=new Map();
async function jc191Rows(co){if(!__jojoRuntime.codes.includes(co))return [];if(!jc191Catalog.has(co)){jc191Catalog.set(co,__jojoRuntime.jl162Rows(co).catch(e=>{jc191Catalog.delete(co);throw e}))}return jc191Catalog.get(co)}
function jc191Find(m,rows){if(m.event_id)return rows.find(r=>__jojoRuntime.watchId(r)===m.event_id)||null;let same=rows.filter(r=>r.date===m.date),title=jc191Title(m.title),orig=__jojoRuntime.jc182Critic.find(x=>x.date===m.date&&x.company===m.company&&jc191Norm(x.label)===jc191Norm(m.label));let exact=same.filter(r=>jc191Title(r.title)===title);if(exact.length===1)return exact[0];if(m.cageSource){let c=cageRows.find(x=>x.cageSource===m.cageSource),hits=c?same.filter(r=>jc191Title(r.title)===jc191Title(c.title)):[];if(hits.length===1)return hits[0]}if(orig)return __jojoRuntime.jc182FindCritic(orig,same);return null}
async function jc191Resolve(m){let co=m.event_id?m.event_id.split('|')[0]:m.company;try{return jc191Find(m,await jc191Rows(co))}catch(e){return null}}
function jc191Shuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
let jc191Previous='';const jc191Decks=new Map();
function jc191Take(all,filterKey){let ids=new Set(all.map(x=>x.id)),byId=new Map(all.map(x=>[x.id,x])),deck=(jc191Decks.get(filterKey)||[]).filter(id=>ids.has(id));if(!deck.length)deck=jc191Shuffle(all).map(x=>x.id);if(deck.length>1&&deck[0]===jc191Previous)deck.push(deck.shift());let take=deck.splice(0,12);jc191Decks.set(filterKey,deck);if(jc191Decks.size>40)jc191Decks.delete(jc191Decks.keys().next().value);jc191Previous=take[0]||'';return take.map(id=>byId.get(id))}
function jc193VideoSpec(raw){raw=normalizedVideo(raw);const youku=youkuSpec(raw);if(youku)return {embed:youku.embed};const bili=biliSpec(raw);if(bili)return {embed:bili.embed};try{let u=new URL(raw),h=u.hostname,p=u.pathname,m;if(u.protocol!=='https:'||u.username||u.password||u.hash)return null;let dm=dailymotionSpec(raw);if(dm)return dm;if(h==='ok.ru'&&(m=p.match(/^\/video(?:embed)?\/(\d{8,20})\/?$/)))return {embed:'https://ok.ru/videoembed/'+m[1]};if((h==='vimeo.com'||h==='www.vimeo.com'||h==='player.vimeo.com')&&(m=p.match(/\/(?:video\/)?(\d{6,14})(?:\/|$)/)))return {embed:'https://player.vimeo.com/video/'+m[1]};if(h==='www.bilibili.tv'&&(m=p.match(/^\/en\/video\/(\d{8,20})\/?$/)))return {embed:__jojoRuntime.bilibiliEmbedUrl({type:'bilibili',videoId:m[1]})};let y=['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','youtube-nocookie.com','www.youtube-nocookie.com'].includes(h)&&p==='/watch'?u.searchParams.get('v'):h==='youtu.be'?p.slice(1).replace(/\/$/,''):['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','youtube-nocookie.com','www.youtube-nocookie.com'].includes(h)?(p.match(/^\/(?:shorts|live|embed|v)\/([A-Za-z0-9_-]{11})\/?$/)||[])[1]:'';if(/^[A-Za-z0-9_-]{11}$/.test(y||''))return {embed:'https://www.youtube-nocookie.com/embed/'+y};if(['archive.org','www.archive.org'].includes(h)&&(m=p.match(/^\/(?:details|embed)\/([A-Za-z0-9_.-]+)\/?$/)))return {embed:'https://archive.org/embed/'+encodeURIComponent(m[1])};if(/\.(mp4|m4v|webm|ogv)$/i.test(p))return {native:u.href};return null}catch(e){return null}}
async function jc193OpenVideo(m,invite='',expected=null){let token=__jojoRuntime.jojoMemberSession?.token,view=__jojoRuntime.stView;try{let mod=await import('./watch-room.js?v=2026120242'),spec=jc193VideoSpec(m.video_url);if(spec?.dailymotion&&spec.page)spec=await dmPlayback(__jojoRuntime,m.video_url);if(m.catalogue_partial&&spec?.page)spec={needsDailymotion:true,publicUrl:spec.publicUrl};if(token!==__jojoRuntime.jojoMemberSession?.token||view!==__jojoRuntime.stView||(expected&&__jojoRuntime.state.current!==expected))return;if((m.catalogue_show||m.catalogue_partial)&&__jojoRuntime.state.current)__jojoRuntime.close();mod.openWatch(__jojoRuntime,m,spec,jc191Resolve,invite)}catch(e){alert('Não foi possível abrir a página da luta: '+e.message)}}
async function jc182Meltzer(root,filters,valid){
 jc191Catalog.clear();let data=await jc191Call('critic_list');let imported=[];try{imported=(await __jojoRuntime.jojoAccount('community_notes1929_ratings')).rows||[]}catch{};data={...data,rows:mergeRatings(mergeRatings(data.rows),imported)};if(!valid()||!root.isConnected)return;
 let companySelect=root.parentElement?.querySelector('.jc195-rank-company');if(companySelect){let names=new Set([...companySelect.options].map(o=>o.value));for(let c of [...new Set(data.rows.map(m=>m.company))].sort())for(let code of c.split('/').map(x=>x.trim()).filter(Boolean))if(!names.has(code)){companySelect.add(new Option(code.toUpperCase(),code));names.add(code);}}let pool=filterRatings(data.rows,filters);
 if(filters.videoOnly){const direct=m=>['match','show'].some(k=>Boolean(m['video_'+k]||(m.video_scope===k&&m.video_url)));const missing=pool.filter(m=>!direct(m));const cos=[...new Set(missing.map(m=>m.event_id?.split('|')[0]||m.company))];for(let i=0;i<cos.length;i+=3){await Promise.all(cos.slice(i,i+3).map(c=>jc191Rows(c).catch(()=>[])));if(!valid())return;}const playable=await Promise.all(missing.map(async m=>{const r=await jc191Resolve(m);return r&&__jojoRuntime.jlHasVideo(r)?m.id:null}));const ids=new Set(playable.filter(Boolean));pool=pool.filter(m=>direct(m)||ids.has(m.id));if(!valid())return;}
 root.replaceChildren();let header=jc191El('section','jc-panel');header.append(jc191El('h2','','Lutas lendárias'),jc191El('p','jc-note','Wrestling Observer Newsletter (Dave Meltzer) e CAGEMATCH (0–10). Notas independentes. CAGEMATCH: seleção inicial consultada em 29/11/2026, não atualização ao vivo.'));let controls=jc191El('div','jl182-audit-actions'),belt=jc191El('div','jc182-rail'),status=jc191El('small','jc-note');header.append(status,controls);root.append(header,belt);let showSeen=Boolean(jc197RankPrefs().showSeen),seq=0,page=0,randomOrder=null;
 const draw=async()=>{let gen=++seq,all=pool.filter(m=>showSeen||!m.watched);if(filters.sort==='random'){if(!randomOrder)randomOrder=sortRatings(pool,'random');const allowed=new Set(all);all=randomOrder.filter(m=>allowed.has(m));}else all=sortRatings(all,filters.sort);page=Math.min(page,Math.max(0,Math.ceil(all.length/12)-1));let items=all.slice(page*12,page*12+12);belt.replaceChildren();status.textContent=`${filters.videoOnly?'Somente com vídeo · ':''}${all.length} disponíveis · ${pool.filter(m=>m.watched).length} já assistidas · ${data.rows.length} no catálogo · página ${page+1}/${Math.max(1,Math.ceil(all.length/12))}`;if(!items.length){belt.append(jc191El('p','','Nenhuma luta neste filtro.'));return}let cards=items.map(m=>{let card=jc191El('article','jc182-critic-card'),im=jc191El('img');im.loading='lazy';im.alt='Arte do evento';__jojoRuntime.jojoSetPoster(im,m.photo?[m.photo]:[],m.title,m.company);card.append(im,jc191El('small','jc-kicker',m.company.toUpperCase()+' · '+__jojoRuntime.cardDateBR(m.date)),jc191El('h3','',m.label),jc191El('strong','jc-gold',Number.isFinite(m.stars)?__jojoRuntime.jcFmt(m.stars)+' ★ · WON':'WON · sem nota disponível'),jc191El('small','','Wrestling Observer Newsletter · Dave Meltzer'),jc191El('strong','',Number.isFinite(m.cage)?'CAGEMATCH '+__jojoRuntime.jcFmt(m.cage)+'/10 · '+m.cageVotes+' votos':'CAGEMATCH · sem nota cadastrada'),jc191El('small','',m.title));if(m.photo){let c=jc191El('small','jc182-credit');if(m.photoSource)c.append(__jojoRuntime.jc182Ref(m.credit||'Origem da foto',m.photoSource));else if(m.credit)c.append(document.createTextNode(m.credit));if(m.license)c.append(document.createTextNode(' · '),__jojoRuntime.jc182Ref('Licença',m.license));if(c.childNodes.length)card.append(c)}if(m.source)card.append(__jojoRuntime.jc182Ref('Fonte da nota WON',m.source));if(m.cageSource)card.append(__jojoRuntime.jc182Ref('CAGEMATCH · nota e card do evento (pode conter spoilers)',m.cageSource));let b=jc191Btn('Localizando show…',()=>{},'act primary');b.disabled=true;b.classList.add('jc193-show');let seen=jc191Btn(m.watched?'↩ Desmarcar':'✓ Já assisti',async()=>{seen.disabled=true;try{await jc191Call('critic_watch',{id:m.id,enabled:!m.watched});m.watched=!m.watched;await draw()}catch(e){__jojoRuntime.jcError(card,e);seen.disabled=false}});card.append(b);if(!m.externalOnly)card.append(seen);for(let scope of ['match','show']){let url=m['video_'+scope]??(m.video_scope===scope?m.video_url:'');if(!url)continue;let link=jc191Btn(scope==='show'?'▶ Assistir show completo':'▶ Assistir luta individual',()=>jc193OpenVideo({...m,video_url:url,video_scope:scope}),'act primary jc193-watch');card.insertBefore(link,b);b.classList.add('jc193-secondary')}if(__jojoRuntime.jojoIsAdmin()&&(!m.externalOnly||Number.isFinite(m.stars)))card.append(jc191Btn(m.externalOnly?'＋ Cadastrar nota / vincular show':'✏ Editar / vincular show',()=>jc191Edit(m.externalOnly?{...m,id:undefined}:m,()=>__jojoRuntime.jcRank())));belt.append(card);return {m,im,b,card}});
 // Only load catalogue metadata for visible sample; keep max three simultaneous company requests.
 for(let i=0;i<cards.length;i+=3){await Promise.all(cards.slice(i,i+3).map(async({m,im,b,card})=>{let r=await jc191Resolve(m);if(gen!==seq||!valid()||!b.isConnected)return;if(r&&(!filters.type||(__jojoRuntime.isPpv(r)?'ppv':'weekly')===filters.type)){b.textContent='Abrir show';b.disabled=false;b.onclick=()=>{__jojoRuntime.stNavigate('library');__jojoRuntime.stOpenRow(r)};__jojoRuntime.jojoSetPoster(im,[...(m.photo?[m.photo]:[]),...__jojoRuntime.eventImage(r)],m.title,m.company)}else{
 b.textContent=r?'Fora do tipo selecionado':m.video_url?'Sem vínculo na biblioteca':'Show não localizado';
 if(m.video_url)b.hidden=true;
 if(!r){
  const request=jc191Btn('📩 Pedir esta luta',async()=>{
   if(request.disabled)return;
   request.disabled=true;
   try{
    const details=[
     'Evento: '+String(m.title||'Não identificado'),
     'Luta: '+String(m.label||'Não identificada'),
     'Fonte WON: '+String(m.source||'Não informada'),
     'CAGEMATCH: '+String(m.cageSource||'Sem referência cadastrada'),
     'Solicitação criada pelo Explorar Wrestling.'
    ].join(' · ').slice(0,800);
    await jcCall('request_create',{requestType:'match',company:String(m.company||'').slice(0,60),eventDate:String(m.date||''),title:String(m.label||m.title||'Luta solicitada').slice(0,180),details});
    request.textContent='✓ Pedido enviado para análise';
    request.disabled=true;
   }catch(error){request.disabled=false;__jojoRuntime.jcError(card,error);}
  },'act primary jc193-request-match');
  card.append(request);
 }
}}));if(gen!==seq||!valid())return}}
 let refresh=jc191Btn('↻ Voltar ao início',()=>{page=0;draw()},'act primary'),seenBtn=jc191Btn(showSeen?'Ocultar já assistidas':'Ver já assistidas',()=>{showSeen=!showSeen;page=0;jc197SaveRank({showSeen});seenBtn.textContent=showSeen?'Ocultar já assistidas':'Ver já assistidas';draw()});controls.append(refresh,seenBtn,jc191Btn('Página anterior',()=>{if(page>0){page--;draw()}}),jc191Btn('Próxima página',()=>{if((page+1)*12<pool.filter(m=>showSeen||!m.watched).length){page++;draw()}}),jc191Btn('←',()=>belt.scrollBy({left:-330,behavior:'smooth'})),jc191Btn('→',()=>belt.scrollBy({left:330,behavior:'smooth'})),__jojoRuntime.jc182Ref('Ranking original CAGEMATCH','https://www.cagematch.net/?id=111&view=statistics'));await draw();
}
function jc196Url(raw,metadata=false){if(typeof raw!=='string'||!raw.trim())return '';try{let v=raw.trim();if(metadata&&/^http:\/\//i.test(v))v='https://'+v.slice(7);let u=new URL(v);if(u.protocol!=='https:'||u.username||u.password||u.port&&u.port!=='443'||!u.hostname.includes('.')||/[\s\\]/.test(v))return '';return u.href}catch(e){return ''}}
function jc192Photo(root,fields){
 let pane=jc191El('details','jc-panel');pane.append(jc191El('summary','','Foto da luta'),jc191El('p','jc-note','Use uma imagem ou vídeo que você pode publicar. Iframes externos não permitem capturar quadros diretamente.'));
 let rights=__jojoRuntime.jcCheck(pane,'Tenho autorização para publicar a imagem.'),file=jc191Field(pane,'Imagem ou vídeo local (MP4/WebM)');file.type='file';file.accept='image/jpeg,image/png,image/webp,video/mp4,video/webm';let video=jc191El('video'),preview=jc191El('img'),msg=jc191El('p','jc-note');video.controls=true;video.preload='metadata';video.hidden=true;preview.hidden=true;for(let e of [video,preview])e.style.cssText='max-width:100%;max-height:230px;object-fit:contain';let blob=null,objectUrl='';
 function clear(){video.pause();video.removeAttribute('src');video.load();if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl='';video.hidden=true;preview.hidden=true;preview.removeAttribute('src');blob=null}
 function show(b){if(!b||b.size>2*1024*1024)throw Error('Imagem de até 2 MB necessária');blob=b;preview.src=URL.createObjectURL(b);preview.hidden=false;let u=preview.src;preview.onload=()=>URL.revokeObjectURL(u);msg.textContent='Foto pronta. Informe crédito, página de origem e licença e envie.'}
 file.onchange=()=>{clear();let f=file.files[0];if(!f)return;try{if(f.type.startsWith('video/')){objectUrl=URL.createObjectURL(f);video.src=objectUrl;video.hidden=false;msg.textContent='Escolha o momento do vídeo e capture o quadro.'}else if(['image/jpeg','image/png','image/webp'].includes(f.type))show(f);else throw Error('Formato não aceito')}catch(e){msg.textContent=e.message}};
 let capture=jc191Btn('📸 Capturar quadro',()=>{try{if(!rights.checked)throw Error('Confirme autorização');let v=!video.hidden?video:[...document.querySelectorAll('#shade video')].find(x=>x.readyState>=2&&!x.paused)||document.querySelector('#shade video');if(!v||v.readyState<2||!v.videoWidth)throw Error('Selecione um vídeo local ou abra um vídeo nativo');let c=document.createElement('canvas');c.width=Math.min(v.videoWidth,1280);c.height=Math.round(v.videoHeight*c.width/v.videoWidth);c.getContext('2d').drawImage(v,0,0,c.width,c.height);c.toBlob(b=>{try{show(b)}catch(e){msg.textContent=e.message}},'image/jpeg',.86)}catch(e){msg.textContent='Captura indisponível: '+e.message+' — use uma imagem autorizada local.'}});
 let upload=jc191Btn('Enviar foto ao ImgBB',async()=>{upload.disabled=true;try{if(!rights.checked||!blob)throw Error('Confirme a autorização e escolha uma foto');let api=__jojoRuntime.state.eventEditApi;if(!api)throw Error('API Oracle indisponível');let key=__jojoRuntime.jojoPromptMaster('Master Key para hospedar a imagem');if(!key)return;let image=await new Promise((ok,no)=>{let r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=no;r.readAsDataURL(blob)});let res=await fetch(api+'/api/jojo-monitor/thumbnails/upload',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,rightsConfirmed:true,image})});let d=await res.json();if(!res.ok||!__jojoRuntime.https(d.url))throw Error(d.message||'Upload falhou');fields.photo.value=d.url;msg.textContent='Foto hospedada. Salve a luta para aplicar.'}catch(e){msg.textContent=e.message}finally{upload.disabled=false}});
 let results=jc191El('div','jc193-photo-results'),search=jc191Btn('🖼 Mostrar 3 buscas de fotos',()=>{if(!fields.label.value.trim()){results.textContent='Informe os participantes.';return;}results.replaceChildren(linkGroup({company:jc191Company(fields.company.value),title:fields.title.value,date:fields.date.value},fields.label.value));msg.textContent='Cole a URL da imagem autorizada e a referência nos campos existentes.';});let actions=jc191El('div','jc193-photo-actions');let choose=jc191Btn('📁 Enviar imagem / vídeo',()=>file.click());actions.append(search,capture,choose);file.parentElement.hidden=true;pane.open=true;pane.append(actions,results,video,preview,upload,msg);if(jc196Url(fields.photo.value)){preview.src=fields.photo.value;preview.referrerPolicy='no-referrer';preview.hidden=false}root.append(pane);__jojoRuntime.$('jc191Edit').addEventListener('close',clear,{once:true});return rights;
}
function jc1914DmTools(root,player,match,full){
 const R=__jojoRuntime, E=jc191El, B=jc191Btn, panel=E('details','jc-panel jc1914-dm-tools');panel.append(E('summary','','🛠 Dailymotion · gerar e testar embed'));
 const target=jc191Select(panel,'Vídeo para testar',[['match','Somente a luta'],['show','Show completo']],'match');
 const output=jc191Field(panel,'Embed gerado','input','');output.readOnly=true;
 const controls=E('div','jt198-actions'),status=E('p','jc-note'),preview=E('div','jt198-preview');preview.hidden=true;status.setAttribute('role','status');
 const chosen=()=>target.value==='show'?full:match;
 const stop=()=>{preview.replaceChildren();preview.hidden=true};
 const make=()=>{if(!R.jojoIsAdmin())throw Error('Somente Admin.');const x=dmToolParse(chosen().value,player.value);output.value=x.url;return x};
 const run=fn=>async()=>{try{await fn()}catch(e){status.textContent=e.message}};
 controls.append(B('Gerar embed',run(()=>{stop();make();status.textContent='Embed gerado.'})),B('▶ Testar player',run(()=>{stop();let x=make(),f=E('iframe');f.title='Prévia Dailymotion';f.src=x.url;f.allow='autoplay; fullscreen; picture-in-picture';f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';preview.append(f);preview.hidden=false;status.textContent='Confira a reprodução na prévia.'})),B('Usar embed neste vídeo',run(()=>{let x=make();chosen().value=x.url;status.textContent='Embed preenchido no campo selecionado. Salve a edição para aplicar.'})),B('Copiar embed',run(async()=>{let x=make();try{await navigator.clipboard.writeText(x.url);status.textContent='Embed copiado.'}catch{output.select();status.textContent='Copie o endereço selecionado.'}})),B('Salvar para todos os membros',run(async()=>{let id=player.value.trim();if(!confirm(id?'Confirma autorização para usar este Player ID no JOJO?':'Desativar o Player ID compartilhado?'))return;await dmSaveShared(R,id);status.textContent=id?'Player ID salvo na Oracle.':'Player ID compartilhado desativado.'}),'act primary'),B('Fechar prévia',stop));
 panel.append(controls,status,preview);root.append(panel);
 for(let f of [player,match,full,target])f.addEventListener(f===target?'change':'input',()=>{output.value='';stop()});panel.addEventListener('toggle',()=>{if(!panel.open)stop()});let dlg=R.$('jc191Edit');dlg.addEventListener('close',stop,{once:true});
}
function jc191Edit(m,done){if(!__jojoRuntime.jojoIsAdmin())return;let root=__jojoRuntime.jcDialog('jc191Edit','Editar luta / vincular show');root.replaceChildren();root.classList.add('jc193-edit');let fields={},meta=jc191El('div','jc193-meta'),photoMeta=jc191El('details','jc193-photo-meta');photoMeta.append(jc191El('summary','','Créditos, origem e licença da foto'));root.append(meta);for(let [k,t] of Object.entries({label:'Participantes',title:'Nome do evento',company:'Empresa (código ou nome)',date:'Data AAAA-MM-DD',stars:'Estrelas (4,5+)',source:'Fonte da nota HTTPS',photo:'Foto autorizada HTTPS',credit:'Crédito da foto',photoSource:'Página da foto',license:'Licença da foto'}))fields[k]=jc191Field(['photo','credit','photoSource','license'].includes(k)?photoMeta:meta,t,'input',String(m[k]??''));let match=jc191Field(root,'URL HTTPS · Somente a luta (opcional)','input',m.video_match??(m.video_scope==='match'?m.video_url||'':'')),full=jc191Field(root,'URL HTTPS · Show completo (opcional)','input',m.video_show??(m.video_scope==='show'?m.video_url||'':'')),rights=__jojoRuntime.jcCheck(root,'Autorização dos vídeos: confirmada ao salvar a edição.');rights.parentElement.hidden=true;let dmId=jc191Field(root,'Dailymotion Player ID (obtido no seu Studio)');try{dmId.value=localStorage.getItem(__jojoRuntime.jojoPrivateKey('jc197_dm_player'))||''}catch{};let initialDm=dmId.value;dmShared(__jojoRuntime).then(id=>{if(id&&dmId.value===initialDm)dmId.value=id});root.append(jc191El('small','jc-note','Dailymotion: ID do player é diferente do ID do vídeo. Informe seu Player ID uma vez ou cole a URL oficial geo.dailymotion.com. YouTube: link individual ou youtu.be.'),__jojoRuntime.jc182Ref('Abrir Dailymotion Studio','https://www.dailymotion.com/partner'),__jojoRuntime.jc182Ref('Como configurar o player','https://developers.dailymotion.com/docs/iframe-web'));let officialDm=raw=>{if(!raw||!dmId.value.trim())return raw;let u=new URL(raw),h=u.hostname,id=h==='dai.ly'?u.pathname.slice(1).replace(/\/$/,''):['dailymotion.com','www.dailymotion.com'].includes(h)?u.pathname.match(/^\/video\/([A-Za-z0-9]+)\/?$/)?.[1]:null;if(!id)return raw;let player=dmId.value.trim();if(!/^[A-Za-z0-9]+$/.test(player)||!/^[A-Za-z0-9]+$/.test(id)||u.protocol!=='https:'||u.username||u.password||u.hash)throw Error('Player ID ou vídeo Dailymotion inválido');return 'https://geo.dailymotion.com/player/'+player+'.html?video='+id};mountVideoSelector(__jojoRuntime,match.parentElement,match);mountVideoSelector(__jojoRuntime,full.parentElement,full);jc1914DmTools(root,dmId,match,full);let photoRights=jc192Photo(root,fields);root.append(photoMeta);let co=jc191Select(root,'Catálogo para vincular',[['','Escolha'],...__jojoRuntime.codes.map(x=>[x,__jojoRuntime.names[x]])],m.event_id?.split('|')[0]||m.company),sel=jc191Select(root,'Show na data exata',[['','Sem vínculo manual']]);let rows=[],gen=0;let load=async()=>{let n=++gen;sel.replaceChildren(new Option('Sem vínculo manual',''));try{rows=(await jc191Rows(co.value)).filter(r=>r.date===fields.date.value);if(n!==gen)return;for(let r of rows)sel.add(new Option(r.title+' · '+r.date,__jojoRuntime.watchId(r)));if(m.event_id)sel.value=m.event_id;if(!sel.value){let auto=jc191Find({...m,date:fields.date.value,company:co.value,title:fields.title.value,event_id:''},rows);if(auto)sel.value=__jojoRuntime.watchId(auto)}}catch(e){__jojoRuntime.jcError(root,e)}};co.onchange=fields.date.onchange=load;root.append(jc191Btn('Consultar shows da data',load));let save=jc191Btn('Salvar edição',async()=>{save.disabled=true;root.querySelectorAll(':scope > .jc-error').forEach(e=>e.remove());try{let row=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value.trim()]));for(let [k,label] of [['source','Fonte da nota'],['photo','Foto'],['photoSource','Página da foto'],['license','Licença da foto']]){if(['photoSource','license'].includes(k)&&/^(undefined|null|none)$/i.test(row[k]))row[k]='';if(!row[k])continue;let valid=jc196Url(row[k],k!=='photo');if(!valid)throw Error(label+': informe URL HTTPS pública absoluta ou deixe vazio se opcional.');row[k]=valid;}row.stars=Number(row.stars.replace(',','.'));row.company=jc191Company(row.company);row.event_id=sel.value;row.video_match=officialDm(normalizedVideo(match.value));row.video_show=officialDm(normalizedVideo(full.value));if(dmId.value.trim()){if(!/^[A-Za-z0-9]+$/.test(dmId.value.trim()))throw Error('Player ID inválido');try{localStorage.setItem(__jojoRuntime.jojoPrivateKey('jc197_dm_player'),dmId.value.trim())}catch{}}for(let k of ['match','show']){let u=row['video_'+k],old=m['video_'+k]??(m.video_scope===k?m.video_url||'':'');if(u&&!jc196Url(u))throw Error((k==='match'?'Somente a luta':'Show completo')+': informe URL HTTPS pública absoluta.');}if(row.event_id){let r=rows.find(x=>__jojoRuntime.watchId(x)===row.event_id);if(!r)throw Error('Selecione novamente o evento');await jc191Call('sync',{events:[__jojoRuntime.jcMeta(r)]})}await jc191Call('critic_save',{id:m.id,row,videoAuthorized:true,photoAuthorized:true});__jojoRuntime.$('jc191Edit').close();jc191Catalog.clear();done?.()}catch(e){__jojoRuntime.jcError(root,e)}finally{save.disabled=false}},'act primary');save.textContent='Salvar edição e confirmar autorização';root.append(jc191El('p','jc-note','Ao salvar, você confirma que possui autorização para publicar a foto e compartilhar os vídeos informados.'),save);load()}
function jc191WikiParse(html){let doc=new DOMParser().parseFromString(html,'text/html'),out=[];doc.querySelectorAll('sup,.reference,.sortkey').forEach(x=>x.remove());for(let table of doc.querySelectorAll('table.wikitable')){let grid=[],spans=[];for(let tr of table.rows){let a=[],i=0;let carry=()=>{while(spans[i]?.left>0){a[i]=spans[i].text;spans[i].left--;i++}};carry();for(let cell of tr.cells){carry();let text=cell.textContent.replace(/\s+/g,' ').trim();for(let j=0;j<cell.colSpan;j++){a[i]=text;if(cell.rowSpan>1)spans[i]={left:cell.rowSpan-1,text};i++}}carry();grid.push(a)}let h=grid.findIndex(r=>['Date','Match','Promotion','Event','Rating'].every(x=>r.includes(x)));if(h<0)continue;let idx=Object.fromEntries(grid[h].map((x,i)=>[x,i]));for(let r of grid.slice(h+1)){let date=new Date(r[idx.Date]||''),stars=Number(String(r[idx.Rating]||'').replace(/½/g,'.5').replace(/¼/g,'.25').replace(/¾/g,'.75').trim());if(!Number.isFinite(date.getTime())||!Number.isFinite(stars)||stars<5||stars>10||!r[idx.Match]||!r[idx.Event]||!r[idx.Promotion])continue;let label=r[idx.Match].replace(/\s+(?:defeated|versus)\s+/gi,' vs. ');if(!label.trim()||/\b(winner|defeats|won by)\b/i.test(label))continue;out.push({date:date.toISOString().slice(0,10),stars,label,title:r[idx.Event],company:jc191Company(r[idx.Promotion]),source:jc191Source})}}return out}
async function jc191Admin(){if(!__jojoRuntime.jojoIsAdmin())return;let root=__jojoRuntime.jcDialog('jc191Admin','Admin · Lutas lendárias / WON'),rows=[];root.replaceChildren();let imp=jc191El('details','jc-panel');imp.append(jc191El('summary','','Importar lutas 4,5★+'));let area=jc191Field(imp,'JSON autorizado (company, date, title, label, stars, source)','textarea');area.placeholder='[{"company":"wwe","date":"2025-04-19","title":"WrestleMania 41 Night 1","label":"A vs. B","stars":4.5,"source":"https://..."}]';let rights=__jojoRuntime.jcCheck(imp,'Confirmei a origem e autorização dos dados');let msg=jc191El('p','jc-note');let ingest=async()=>{if(!rights.checked)throw Error('Confirme a origem');let a=JSON.parse(area.value);if(!Array.isArray(a)||!a.length||a.length>3000)throw Error('Lista inválida (máximo 3000)');a=a.filter(x=>Number(x.stars)>=4.5).map(x=>({...x,company:jc191Company(x.company),stars:Number(x.stars)}));let total=0,batch=[];const flush=async()=>{if(!batch.length)return;let d=await jc191Call('critic_import',{rows:batch,authorized:true});total+=d.inserted;batch=[];msg.textContent=total+' novas lutas importadas'};for(let row of a){if(batch.length>=75||new TextEncoder().encode(JSON.stringify([...batch,row])).length>14000)await flush();batch.push(row)}await flush();await reload()};let wiki=jc191Btn('Buscar TODAS as lutas 5★+ · Wikipedia',async()=>{wiki.disabled=true;try{let url='https://en.wikipedia.org/w/api.php?'+new URLSearchParams({action:'parse',page:jc191Wiki,prop:'text',format:'json',formatversion:'2',origin:'*'});let d=await fetch(url).then(r=>{if(!r.ok)throw Error('Wikipedia indisponível');return r.json()});let a=jc191WikiParse(d.parse?.text||'');if(!a.length)throw Error('Nenhum registro reconhecido; formato da fonte pode ter mudado.');area.value=JSON.stringify(a,null,2);msg.textContent=a.length+' lutas para revisar. Fonte: Wikipedia (CC BY-SA; consultar histórico e referências). Confirme e importe.'}catch(e){__jojoRuntime.jcError(imp,e)}finally{wiki.disabled=false}});let ib=jc191Btn('Importar todas as lutas revisadas',async()=>{ib.disabled=true;try{await ingest()}catch(e){__jojoRuntime.jcError(imp,e)}finally{ib.disabled=false}},'act primary');imp.open=true;imp.append(wiki,ib,msg,__jojoRuntime.jc182Ref('Fonte Wikipedia',jc191Source),document.createTextNode(' · '),__jojoRuntime.jc182Ref('Licença CC BY-SA','https://creativecommons.org/licenses/by-sa/4.0/'));imp.append(jc191El('p','jc-note','Importação integral: o instalador 1.9.6 tenta coletar a Wikipedia na Oracle. ProFightDB/4,5★: consulte o relatório do importador; quando a fonte estiver indisponível, importe JSON autorizado.'));root.append(imp,jc191Btn('＋ Adicionar luta',()=>jc191Edit({},reload)));let bar=jc191El('div','jc-filters'),q=jc191Field(bar,'Pesquisar luta, evento ou data'),f=jc191Select(bar,'Vínculo',[['all','Todas'],['linked','Com show localizado'],['missing','Sem show localizado']],'all'),info=jc191El('p','jc-note'),list=jc191El('div'),pager=jc191El('div','jl182-audit-actions');root.append(bar,info,list,pager);let page=0,generation=0;const draw=async()=>{let g=++generation;list.replaceChildren(jc191El('p','','Conferindo vínculos…'));let found=rows.filter(m=>jc191Norm([m.label,m.title,m.date,m.company].join(' ')).includes(jc191Norm(q.value)));let mapped=[];for(let co of [...new Set(found.map(m=>m.event_id?.split('|')[0]||m.company))]){try{await jc191Rows(co)}catch(e){}}if(g!==generation)return;for(let m of found){let co=m.event_id?.split('|')[0]||m.company,r=null;try{r=jc191Find(m,await jc191Rows(co))}catch(e){}if(f.value==='linked'&&!r||f.value==='missing'&&r)continue;mapped.push({m,r})}if(g!==generation)return;page=Math.min(page,Math.max(0,Math.ceil(mapped.length/25)-1));info.textContent=`${rows.length} cadastradas · ${mapped.length} neste filtro · página ${page+1}`;list.replaceChildren();for(let {m,r} of mapped.slice(page*25,page*25+25)){let box=jc191El('div','jc-panel');box.append(jc191El('strong','',m.label+' · '+__jojoRuntime.jcFmt(m.stars)+'★'),jc191El('p','jc-note',m.company+' · '+m.title+' · '+m.date),jc191El('small',r?'jc-note':'jc-warn',r?'✓ Show: '+r.title:m.video_url?'✓ Vídeo '+(m.video_scope==='show'?'do show':'da luta')+' · sem vínculo':'⚠ Show não localizado'),jc191Btn('✏ Editar',()=>jc191Edit(m,reload)));list.append(box)}pager.replaceChildren(jc191Btn('← Anterior',()=>{if(page){page--;draw()}}),jc191Btn('Próxima →',()=>{if((page+1)*25<mapped.length){page++;draw()}}))};const reload=async()=>{try{rows=(await jc191Call('critic_list')).rows;await draw()}catch(e){__jojoRuntime.jcError(root,e)}};q.onchange=f.onchange=()=>{page=0;draw()};await reload()}

function jc197RankPrefs(){try{return JSON.parse(localStorage.getItem(__jojoRuntime.jojoPrivateKey("jc197_rank_filters"))||"{}")||{}}catch{return {}}}
function jc197SaveRank(p){try{localStorage.setItem(__jojoRuntime.jojoPrivateKey("jc197_rank_filters"),JSON.stringify({...jc197RankPrefs(),...p}))}catch{}}
// 1.9.13: both invite entry points use the same authenticated lookup.
function jc1913InviteForm(onOpen=()=>{}){
 const form=jc191El('form','jc1911-invite'),code=jc191El('input'),btn=jc191El('button','act primary','Entrar na sala'),msg=jc191El('small','jc-note');
 code.placeholder='Código ou convite da sala';code.setAttribute('aria-label','Código da sala');code.autocomplete='off';code.spellcheck=false;btn.type='submit';msg.setAttribute('role','status');form.append(code,btn,msg);
 form.onsubmit=async e=>{e.preventDefault();if(btn.disabled)return;const id=roomCode(code.value);if(!id){msg.textContent='Informe um código de sala válido (16 caracteres).';return}const session=__jojoRuntime.jojoMemberSession?.token,view=__jojoRuntime.stView;btn.disabled=true;msg.textContent='Procurando sala…';try{const d=await jc191Call('critic_room_lookup',{room:id});if(!form.isConnected||(form.closest('dialog')&&!form.closest('dialog').open)||!session||session!==__jojoRuntime.jojoMemberSession?.token||view!==__jojoRuntime.stView)return;onOpen();msg.textContent='';await jc193OpenVideo({...d.match,video_url:d.url,video_scope:d.scope},id)}catch(e){msg.textContent=e.message||'Não foi possível entrar na sala.'}finally{btn.disabled=false}};
 return form;
}
let jc1913InvitePollTimer=null,jc1913InvitePollBusy=false;
function jc1913SetInviteCount(count){
 const button=__jojoRuntime.$('jc1913HeaderJoin')||document.getElementById('jc1913HeaderJoin');
 if(!button)return;
 const pending=Math.max(0,Number(count)||0);
 button.textContent=pending?'Salas ('+pending+')':'Salas';
 button.classList.toggle('jwpm-has-pending-invites',pending>0);
 button.setAttribute('aria-label',pending?'Salas, '+pending+' convite(s) pendente(s)':'Salas');
 button.title=pending?pending+' convite(s) pendente(s) · abrir Watch Party':'Abrir a Watch Party para criar uma sala ou entrar com um código';
}
async function jc1913RefreshInviteCount(){
 const token=__jojoRuntime.jojoMemberSession?.token;
 if(!token||jc1913InvitePollBusy)return;
 jc1913InvitePollBusy=true;
 try{
  const data=await jcCall('jojo_watchparty_list');
  if(token!==__jojoRuntime.jojoMemberSession?.token)return;
  const rooms=Array.isArray(data?.rooms)?data.rooms:[];
  jc1913SetInviteCount(rooms.filter(item=>item&&item.invited).length);
 }finally{jc1913InvitePollBusy=false;}
}
function jc1913StartInvitePolling(){
 if(jc1913InvitePollTimer!==null)return;
 const refresh=()=>{if(!document.hidden)jc1913RefreshInviteCount().catch(()=>{});};
 refresh();
 jc1913InvitePollTimer=setInterval(refresh,15000);
 document.addEventListener('visibilitychange',refresh);
}
function jc1913HeaderInvite(){
 const nav=document.querySelector('.jojoTabs'),search=__jojoRuntime.$('stGlobalSearch');
 const refresh=__jojoRuntime.$('jojoRefresh1940');
 const right=refresh?.parentElement||document.querySelector('.st-header-right');
 if(!nav&&!right&&!search)return;
 let b=__jojoRuntime.$('jc1913HeaderJoin');
 if(!b)b=jc191Btn('Salas',jcOpenWatchPartyPage,'act');
 b.textContent='Salas';b.id='jc1913HeaderJoin';b.classList.add('j20-salas-button');b.title='Abrir a Watch Party para criar uma sala ou entrar com um código';
 if(nav){
  nav.querySelectorAll('button,a').forEach(item=>{
   if(item===b)return;
   const label=(item.textContent||'').replace(/\s+/g,' ').trim().replace(/^[^A-Za-zÀ-ÿ0-9]+/,'').toUpperCase();
   if(label==='SALAS')item.remove();
  });
 }
 if(right){
  if(refresh&&refresh.parentElement===right)refresh.after(b);
  else right.prepend(b);
 }else if(search)search.before(b);
}
function jcRank(){let root=(0,__jojoRuntime.$)('jcRankingPage');root.replaceChildren();let heading=(0,__jojoRuntime.el)('header','jc-ranking-head');heading.append((0,__jojoRuntime.el)('small','jc-kicker','JOJO COMMUNITY · RANKINGS'),(0,__jojoRuntime.el)('h1','','Explorar Wrestling'),(0,__jojoRuntime.el)('p','','Notas da comunidade JOJO e avaliações externas · filtre por empresa, ano e fonte.'));root.append(heading);let tabbar=(0,__jojoRuntime.el)('nav','jl182-audit-actions');tabbar.setAttribute('aria-label','Tipo de ranking');root.append(tabbar);let f=(0,__jojoRuntime.el)('section','jc-panel jc-filters'),year=(0,__jojoRuntime.jcField)(f,'Ano (vazio = todos)'),co=(0,__jojoRuntime.jcSelect)(f,'Empresa',[['','Todas'],...__jojoRuntime.codes.map(x=>[x,__jojoRuntime.names[x]])]),typ=(0,__jojoRuntime.jcSelect)(f,'Tipo',[['','Todos'],['ppv','PPVs'],['weekly','Semanais']]),kind=(0,__jojoRuntime.jcSelect)(f,'Ranking',[['events','Shows e PPVs'],['legendary','Lutas lendárias']],'events'),min=(0,__jojoRuntime.jcSelect)(f,'Mínimo de avaliações',[['1','1 ou mais'],['2','2 ou mais'],['3','3 ou mais'],['5','5 ou mais']],'1');year.maxLength=4;co.classList.add('jc195-rank-company');let prefs=jc197RankPrefs();if(prefs.kind==='meltzer'||prefs.kind==='matches')prefs.kind='legendary';year.value=/^\d{0,4}$/.test(prefs.year||'')?prefs.year||'':'';for(let [field,value] of [[typ,prefs.type],[kind,prefs.kind],[min,prefs.min]])if([...field.options].some(o=>o.value===value))field.value=value;if(typeof prefs.company==='string'&&prefs.company.length<=60){if(![...co.options].some(o=>o.value===prefs.company))co.add(new Option(prefs.company.toUpperCase(),prefs.company));co.value=prefs.company;}let videoOnly=jc191Select(f,'Somente com vídeo',[['on','Ativado'],['off','Desativado']],'on');let source=jc191Select(f,'Fonte',[['all','Todas as fontes'],['won','Wrestling Observer Newsletter'],['cage','CAGEMATCH'],['both','Ambas as notas'],['jojo','Comunidade JOJO · melhores lutas'],['jojoLegend','Comunidade JOJO · lendárias']],prefs.source||'all'),starMode=jc191Select(f,'Comparação de estrelas',[['exact','Nota exata'],['min','Nota mínima']],prefs.starMode||'exact'),stars=jc191Select(f,'Estrelas WON',[['','Todas · 4,5★+'],...Array.from({length:23},(_,i)=>{let n=4.5+i/4;return [String(n),jcFmt(n)+' ★']})],prefs.stars||''),cageMin=jc191Select(f,'Nota mínima CAGEMATCH',[['','Todas'],['8','8,0+'],['8.5','8,5+'],['9','9,0+'],['9.25','9,25+'],['9.5','9,5+'],['9.75','9,75+']],prefs.cageMin||''),sort=jc191Select(f,'Ordenar por',[['random','Aleatório (padrão)'],['won','Estrelas WON'],['cage','Nota CAGEMATCH'],['combined','Média combinada (WON limitado a 10)']],'random');let results=(0,__jojoRuntime.el)('div','jc-rank');let join=jc1913InviteForm(),legacy=document.createElement('section'),explore=document.createElement('section');explore.hidden=true;const shows=document.createElement('section');shows.hidden=true;legacy.append(f,join,results);root.append(legacy,explore,shows);const showRank=mountShowRank(__jojoRuntime,shows);ratingReveal(legacy);mountWrestlerSearch(__jojoRuntime,explore,jc193OpenVideo);let gen=0;let communityTab=(0,__jojoRuntime.jcButton)('⭐ Comunidade',()=>{kind.value='events';load()}),criticTab=(0,__jojoRuntime.jcButton)('🔥 Lutas lendárias',()=>{kind.value='legendary';load()});const wrestlerTab=jcButton('Lutadores',()=>{gen++;legacy.hidden=true;explore.hidden=false;shows.hidden=true;for(const b of [communityTab,criticTab,wrestlerTab,showTab]){b.setAttribute('aria-pressed',String(b===wrestlerTab));b.classList.toggle('primary',b===wrestlerTab);}});wrestlerTab.setAttribute('aria-pressed','false');const showTab=jcButton('Melhores shows',()=>{gen++;legacy.hidden=true;explore.hidden=true;shows.hidden=false;for(const b of [communityTab,criticTab,wrestlerTab,showTab]){b.setAttribute('aria-pressed',String(b===showTab));b.classList.toggle('primary',b===showTab);}showRank.load();});showTab.setAttribute('aria-pressed','false');tabbar.append(communityTab,criticTab,wrestlerTab,showTab);let load=async()=>{legacy.hidden=false;explore.hidden=true;shows.hidden=true;showTab.setAttribute('aria-pressed','false');showTab.classList.remove('primary');wrestlerTab.setAttribute('aria-pressed','false');wrestlerTab.classList.remove('primary');let n=++gen;let legendary=kind.value==='legendary',external=legendary&&!['jojo','jojoLegend'].includes(source.value);source.disabled=!legendary;for(let control of [starMode,stars,cageMin,sort])control.disabled=!external;if(!external&&co.value&&!__jojoRuntime.codes.includes(co.value))co.value='';jc197SaveRank({year:year.value,company:co.value,type:typ.value,kind:kind.value,min:min.value,videoOnly:videoOnly.value==='on',source:source.value,starMode:starMode.value,stars:stars.value,cageMin:cageMin.value,sort:sort.value});videoOnly.disabled=!external;communityTab.classList.toggle('primary',!legendary);criticTab.classList.toggle('primary',legendary);communityTab.setAttribute('aria-pressed',String(!legendary));criticTab.setAttribute('aria-pressed',String(legendary));results.replaceChildren((0,__jojoRuntime.el)('p','','Carregando ranking…'));try{typ.disabled=external;if(external){min.disabled=true;await (0,__jojoRuntime.jc182Meltzer)(results,{year:year.value,company:co.value,type:'',videoOnly:videoOnly.value==='on',source:source.value,starMode:starMode.value,stars:stars.value,cageMin:cageMin.value,sort:sort.value},()=>n===gen);return}min.disabled=false;if(co.value&&!__jojoRuntime.codes.includes(co.value))co.value='';let d=await (0,__jojoRuntime.jcCall)('rank',{kind:legendary&&source.value==='jojo'?'matches':kind.value,year:year.value,company:co.value,type:typ.value,minimum:Number(min.value)});if(n!==gen)return;results.replaceChildren();if(!d.rows.length)results.append((0,__jojoRuntime.el)('p','','Ainda não há avaliações suficientes para este filtro.'));let podium=(0,__jojoRuntime.el)('div','jc-podium-grid');let ranked=d.rows.filter(r=>r.count>0);if(ranked.length&&kind.value!=='legendary'){results.append(podium);ranked.slice(0,3).forEach((r,i)=>{let card=(0,__jojoRuntime.el)('article','jc-podium-card jc-place-'+(i+1));card.append((0,__jojoRuntime.el)('small','jc-kicker',['🥇 1º LUGAR','🥈 2º LUGAR','🥉 3º LUGAR'][i]),(0,__jojoRuntime.el)('h2','',r.label||r.title),(0,__jojoRuntime.el)('small','',(__jojoRuntime.names[r.company]||r.company)+' · '+r.date),(0,__jojoRuntime.el)('strong','jc-gold','★ '+(0,__jojoRuntime.jcFmt)(r.average/2)+' / 5'),(0,__jojoRuntime.el)('small','',''+r.count+' avaliação(ões)'),(0,__jojoRuntime.jcButton)('Ver evento e avaliações',()=>(0,__jojoRuntime.jcOpenEvent)(r.event_id||r.id)));podium.append(card)})}d.rows.forEach((r,i)=>{let row=(0,__jojoRuntime.el)('article','jc-rankrow '+(i<3?'jc-podium':''));let title=(0,__jojoRuntime.el)('div');title.append((0,__jojoRuntime.el)('small','jc-kicker',__jojoRuntime.names[r.company]+' · '+r.date),(0,__jojoRuntime.el)('h3','',r.label||r.title));if(r.label)title.append((0,__jojoRuntime.el)('small','',r.title));row.append((0,__jojoRuntime.el)('strong','jc-position',String(i+1).padStart(2,'0')),title,(0,__jojoRuntime.el)('strong','jc-gold',r.count?'★ '+(0,__jojoRuntime.jcFmt)(r.average/2)+' · '+r.count:'Sem notas'),(0,__jojoRuntime.jcButton)('Avaliar',()=>(0,__jojoRuntime.jcOpenEvent)(r.event_id||r.id)));results.append(row)})}catch(err){if(n===gen){results.replaceChildren();(0,__jojoRuntime.jcError)(results,err)}}};f.append((0,__jojoRuntime.jcButton)('Atualizar',load,'act primary'));for(let x of [co,typ,kind,min,videoOnly,source,starMode,stars,cageMin,sort])x.onchange=load;year.oninput=()=>jc197SaveRank({year:year.value});year.onchange=load;load();try{let invite=new URL(location.href).searchParams.get('jojoRoom');if(roomCode(invite)){code.value=invite;let u=new URL(location.href);u.searchParams.delete('jojoRoom');history.replaceState(null,'',u.href);joinMsg.textContent='Convite preenchido. Clique em Entrar na sala.'}}catch{}}

function jcProfileOpen(member=''){
 (0,__jojoRuntime.stNavigate)('profile');
 let root=(0,__jojoRuntime.$)('j20ProfileBody');
 root.replaceChildren();
 let bar=(0,__jojoRuntime.el)('div','jc-filters');
 let who=(0,__jojoRuntime.jcSelect)(bar,'Membro',[['','Meu perfil']],member);
 let period=(0,__jojoRuntime.jcSelect)(bar,'Período',[
  ['all','Todo o período'],
  [String(new Date().getFullYear()),'Este ano'],
  [new Date().toISOString().slice(0,7),'Este mês']
 ],'all');
 let body=(0,__jojoRuntime.el)('div');
 root.append(bar,body);
 let gen=0;
 const isAdmin=(0,__jojoRuntime.jojoIsAdmin)();
 const currentId=String(__jojoRuntime.jojoMember?.id??'');
 let load=async()=>{
  let n=++gen;
  body.replaceChildren((0,__jojoRuntime.el)('p','','Carregando perfil…'));
  try{
   let d=await (0,__jojoRuntime.jcCall)('profile',{member:who.value,period:period.value});
   if(n!==gen)return;
   body.replaceChildren();
   (0,__jojoRuntime.jcProfileDraw)(body,d,period.value,load);
  }catch(e){
   if(n===gen){body.replaceChildren();(0,__jojoRuntime.jcError)(body,e);}
  }
 };
 who.onchange=period.onchange=load;
 (0,__jojoRuntime.jcCall)('members').then(async d=>{
  if(!root.isConnected)return;
  const members=Array.isArray(d.members)?d.members:[];
  const visible=members.filter(m=>m&&m.active!==false&&(isAdmin||m.online===true));
  for(let m of visible){
   if(String(m.id)===currentId)continue;
   who.add(new Option(m.name+(m.online?' · online':isAdmin?' · offline':''),String(m.id)));
  }
  const allowed=!member||visible.some(m=>String(m.id)===String(member));
  who.value=allowed?String(member):'';
  await load();
  if(member&&!allowed&&!isAdmin){
   body.prepend((0,__jojoRuntime.el)('p','jc-note','Para membros, somente perfis de pessoas online aparecem na lista. O perfil offline não foi aberto.'));
  }
 }).catch(async e=>{
  if(!root.isConnected)return;
  if(member&&isAdmin){
   who.add(new Option('Membro',String(member)));
   who.value=String(member);
  }else who.value='';
  await load();
  if(!isAdmin)body.prepend((0,__jojoRuntime.el)('p','jc-note','Não foi possível atualizar a lista de membros online: '+(e.message||'falha de conexão')));
 });
}

function jcProfileDraw(root,d,period,reload){let p=d.profile||{},own=d.member.id===__jojoRuntime.jojoMember.id;let head=(0,__jojoRuntime.el)('section','jc-panel jc-profilehero');if(p.banner){let im=(0,__jojoRuntime.el)('img','jc-banner');im.src=p.banner;im.referrerPolicy='no-referrer';im.onerror=()=>im.remove();head.append(im)}let h=(0,__jojoRuntime.el)('div','jc-profileline');if(d.member.avatar)h.append((0,__jojoRuntime.jojoAvatarImage)(d.member.avatar,'jc-avatar'));let title=(0,__jojoRuntime.el)('div');title.append((0,__jojoRuntime.el)('h2','',d.member.name),(0,__jojoRuntime.el)('small','jc-kicker',d.member.online?'● Online':'Offline'));h.append(title);head.append(h);if(d.private){head.append((0,__jojoRuntime.el)('p','','Este membro mantém suas estatísticas privadas.'));root.append(head);return}head.append((0,__jojoRuntime.el)('p','',p.bio||'Sem biografia.'),(0,__jojoRuntime.el)('p','','Empresa favorita: '+(p.company||'—')+' · Lutadores: '+(p.wrestlers||'—')));let fav=(0,__jojoRuntime.el)('div','jc-favorites');for(let x of p.favorites||[]){let b=(0,__jojoRuntime.jcButton)(x.title+' · '+x.date,()=>(0,__jojoRuntime.jcOpenEvent)(x.id),'jc-fav');fav.append(b)}head.append((0,__jojoRuntime.el)('h3','','Quatro eventos favoritos'),fav);if(!(p.favorites||[]).length)head.append((0,__jojoRuntime.el)('small','','Adicione favoritos na área de avaliações de cada evento.'));if(own)head.append((0,__jojoRuntime.jcButton)('Editar perfil social',()=>(0,__jojoRuntime.jcProfileEdit)(p,reload)),(0,__jojoRuntime.jcButton)('Avatar e segurança',()=>{ (0,__jojoRuntime.jojoShowProfile)()}));root.append(head);let w=(0,__jojoRuntime.el)('section','jc-panel j20-wrapped');w.append((0,__jojoRuntime.el)('small','jc-kicker','RETROSPECTIVA · '+period),(0,__jojoRuntime.el)('h2','','JOJO Wrapped'));let grid=(0,__jojoRuntime.el)('div','jc-metrics');for(let [k,v] of [['Tempo registrado',(0,__jojoRuntime.jl17Duration)(d.seconds)],['Shows ≥ 1 min',d.shows],['PPVs ≥ 1 min',d.ppvs],['Avaliações de shows',d.reviews.length]]){let c=(0,__jojoRuntime.el)('div','jc-stat');c.append((0,__jojoRuntime.el)('small','',k),(0,__jojoRuntime.el)('strong','',v));grid.append(c)}w.append(grid,(0,__jojoRuntime.el)('p','jc-note','Tempo de reprodução registrado em players compatíveis, desde a ativação. Iframes sem acesso à posição e o tempo anterior não entram. Registros enviados pelo navegador, não prova de audiência.'));let cos=Object.entries(d.companies).sort((a,b)=>b[1]-a[1]);if(cos.length&&d.seconds>0){w.append((0,__jojoRuntime.el)('h3','','Empresa mais assistida: '+__jojoRuntime.names[cos[0][0]]));for(let [k,v] of cos){let r=(0,__jojoRuntime.el)('div','jc-barline'),bar=(0,__jojoRuntime.el)('i');bar.style.width=(v/d.seconds*100)+'%';let track=(0,__jojoRuntime.el)('div','jc-track');track.append(bar);r.append((0,__jojoRuntime.el)('small','',__jojoRuntime.names[k]+' · '+(0,__jojoRuntime.jl17Duration)(v)),track);w.append(r)}}else w.append((0,__jojoRuntime.el)('p','','Ainda não há tempo de reprodução mensurável neste período.'));let months=Object.entries(d.months).sort((a,b)=>b[1]-a[1]);if(months.length&&d.seconds>0)w.append((0,__jojoRuntime.el)('p','','Mês mais ativo: '+months[0][0]+' · '+(0,__jojoRuntime.jl17Duration)(months[0][1])));let best=[...d.reviews].sort((a,b)=>b.score-a.score),highlights=__jojoRuntime.el('div');highlights.append(__jojoRuntime.el('h3','','Seus eventos mais bem avaliados'));for(let r of best.slice(0,5))highlights.append(jcButton(r.title+' · '+jcFmt(r.score/2)+' ★',()=>jcOpenEvent(r.id)));if(!best.length)highlights.append(__jojoRuntime.el('p','','Sem avaliações neste período.'));ratingReveal(highlights);w.append(highlights);w.append((0,__jojoRuntime.jcButton)('Exportar resumo PNG',()=>(0,__jojoRuntime.jcExport)(d,period)));
 if(!own){
  const compare=__jojoRuntime.el('div','jc-panel jc-wrapped-compare');
  const button=__jojoRuntime.jcButton('Comparar com meu Wrapped',async()=>{
   button.disabled=true;
   try{
    const me=await __jojoRuntime.jcCall('profile',{period});
    if(!compare.isConnected)return;
    const table=__jojoRuntime.el('table','jl1917-table');
    const add=(tag,items)=>{const row=__jojoRuntime.el('tr');for(const item of items)row.append(__jojoRuntime.el(tag,'',String(item)));table.append(row)};
    add('th',['Métrica',me.member.name,d.member.name]);
    add('td',['Tempo registrado',__jojoRuntime.jl17Duration(me.seconds),__jojoRuntime.jl17Duration(d.seconds)]);
    add('td',['Shows ≥ 1 min',me.shows,d.shows]);
    add('td',['PPVs ≥ 1 min',me.ppvs,d.ppvs]);
    compare.replaceChildren(table);
   }catch(err){__jojoRuntime.jcError(compare,err)}
   finally{button.disabled=false}
  });
  compare.append(button);w.append(compare);
 }
 root.append(w);if(!own)return;let hist=(0,__jojoRuntime.el)('section','jc-panel j20-profile-history');hist.append((0,__jojoRuntime.el)('h3','','Histórico registrado'));for(let r of d.history.slice(0,20))hist.append((0,__jojoRuntime.jcButton)(r.title+' · '+(0,__jojoRuntime.jl17Duration)(r.seconds),()=>(0,__jojoRuntime.jcOpenEvent)(r.event_id)));if(!d.history.length)hist.append((0,__jojoRuntime.el)('p','','Sem histórico.'));root.append(hist);document.dispatchEvent(new CustomEvent('jojo20:profile',{detail:{root,d,period}}))}

function jcProfileEdit(p,reload){let root=(0,__jojoRuntime.jcDialog)('jcProfileEdit','Editar perfil social');root.replaceChildren();let bio=(0,__jojoRuntime.jcField)(root,'Biografia','textarea',p.bio||''),company=(0,__jojoRuntime.jcField)(root,'Empresa favorita','input',p.company||''),wrestlers=(0,__jojoRuntime.jcField)(root,'Lutadores favoritos','textarea',p.wrestlers||''),banner=(0,__jojoRuntime.jcField)(root,'Banner HTTPS (opcional)','input',p.banner||''),share=(0,__jojoRuntime.jcCheck)(root,'Compartilhar meu perfil e estatísticas com membros',p.share),favs=(0,__jojoRuntime.el)('div');let favorites=(p.favorites||[]).map(x=>({...x}));let draw=()=>{favs.replaceChildren();for(let x of favorites)favs.append((0,__jojoRuntime.jcButton)('Remover favorito: '+x.title,()=>{favorites=favorites.filter(y=>y.id!==x.id);draw()}))};draw();root.append(favs);let picker=(0,__jojoRuntime.el)('div','j20-favorite-picker'),search=(0,__jojoRuntime.el)('input'),matches=(0,__jojoRuntime.el)('div');search.placeholder='Pesquisar evento para adicionar aos favoritos';search.setAttribute('aria-label','Pesquisar eventos favoritos');const find=()=>{let q=search.value.trim().toLocaleLowerCase('pt-BR');matches.replaceChildren();if(q.length<3)return;let rows=__jojoRuntime.stAllRows.length?__jojoRuntime.stAllRows:__jojoRuntime.state.rows||[];for(let r of rows.filter(r=>[r.title,r.date].join(' ').toLocaleLowerCase('pt-BR').includes(q)).slice(0,15)){let meta=__jojoRuntime.jcMeta(r);let btn=__jojoRuntime.jcButton(r.title+' · '+r.date,async()=>{if(favorites.length>=4){alert('Remova um dos quatro favoritos primeiro.');return}if(favorites.some(x=>x.id===meta.id))return;try{if(__jojoRuntime.jojoIsAdmin())await __jojoRuntime.jcCall('sync',{events:[meta]});else await __jojoRuntime.jcCall('event',{id:meta.id});favorites.push(meta);draw();search.value='';matches.replaceChildren()}catch(e){__jojoRuntime.jcError(picker,e)}});matches.append(btn)}};search.oninput=find;picker.append(search,matches);root.append(picker);let b=(0,__jojoRuntime.jcButton)('Salvar perfil',async()=>{b.disabled=true;try{await (0,__jojoRuntime.jcCall)('profile_save',{bio:bio.value,company:company.value,wrestlers:wrestlers.value,banner:banner.value,share:share.checked,favorites:favorites.map(x=>x.id)});(0,__jojoRuntime.$)('jcProfileEdit').close();reload()}catch(e){(0,__jojoRuntime.jcError)(root,e)}finally{b.disabled=false}},'act primary');root.append(b)}

function jcExport(d,period){let c=(0,__jojoRuntime.el)('canvas');c.width=900;c.height=1200;let x=c.getContext('2d');x.fillStyle='#141219';x.fillRect(0,0,900,1200);x.fillStyle='#a078ff';x.fillRect(0,0,900,20);x.fillStyle='#e9c349';x.font='bold 60px sans-serif';x.fillText('JOJO WRAPPED',55,125);x.fillStyle='#e6e0eb';x.font='32px sans-serif';x.fillText(d.member.name.slice(0,35)+' · '+period,55,195);let entries=[['Tempo registrado',(0,__jojoRuntime.jl17Duration)(d.seconds)],['Shows',d.shows],['PPVs',d.ppvs],['Avaliações',d.reviews.length]];entries.forEach(([k,v],i)=>{x.fillStyle='#cbc3d5';x.font='26px sans-serif';x.fillText(k,55,300+i*185);x.fillStyle='#e9c349';x.font='bold 56px sans-serif';x.fillText(String(v),55,370+i*185)});x.fillStyle='#cbc3d5';x.font='22px sans-serif';x.fillText('Tempo registrado em players compatíveis.',55,1120);let a=(0,__jojoRuntime.el)('a');a.download='JOJO-Wrapped.png';a.href=c.toDataURL('image/png');a.click()}

async function jcSyncCatalogue(root){let b=(0,__jojoRuntime.$)('jcSyncButton');b.disabled=true;let status=(0,__jojoRuntime.$)('jcSyncStatus'),done=0,failed=[];try{for(let co of __jojoRuntime.codes){(0,__jojoRuntime.txt)(status,'Lendo '+__jojoRuntime.names[co]+'… '+done+' eventos sincronizados');try{let rows=await (0,__jojoRuntime.jl162Rows)(co),map=new Map();for(let r of rows){let m=(0,__jojoRuntime.jcMeta)(r);if(m.company===co&&m.id.startsWith(co+'|')&&m.id.length<=220&&m.title&&m.title.length<=220&&/^\d{4}-\d{2}-\d{2}$/.test(m.date))map.set(m.id,m)}let all=[...map.values()];for(let i=0;i<all.length;i+=20){await (0,__jojoRuntime.jcCall)('sync',{events:all.slice(i,i+20)});done+=Math.min(20,all.length-i);(0,__jojoRuntime.txt)(status,done+' eventos sincronizados · '+__jojoRuntime.names[co])}}catch(e){failed.push(__jojoRuntime.names[co]+': '+e.message)}}(0,__jojoRuntime.txt)(status,done+' eventos sincronizados.'+(failed.length?' Incompletos: '+failed.join(' · '):' Todas as empresas consultadas.'))}finally{b.disabled=false}}

function jcAdmin(){if(!(0,__jojoRuntime.jojoIsAdmin)())return;let root=(0,__jojoRuntime.jcDialog)('jcAdmin','Admin · Community Update');root.replaceChildren();let sync=(0,__jojoRuntime.el)('section','jc-panel');sync.append((0,__jojoRuntime.el)('h3','','Sincronizar catálogo para avaliações'),(0,__jojoRuntime.el)('p','','Importa somente IDs, nomes, empresas e datas. Não altera vídeos nem AutoMatch. Execute na primeira instalação e ao adicionar novos eventos.'));let b=(0,__jojoRuntime.jcButton)('↻ Sincronizar todos os eventos',()=>(0,__jojoRuntime.jcSyncCatalogue)(root),'act primary');b.id='jcSyncButton';let st=(0,__jojoRuntime.el)('p');st.id='jcSyncStatus';sync.append(b,st);root.append(sync);let imp=(0,__jojoRuntime.el)('section','jc-panel');imp.append((0,__jojoRuntime.el)('h3','','AutoMatch Cards · revisão de importação'),(0,__jojoRuntime.el)('p','','Importe um arquivo JSON de uma fonte de metadados autorizada. A comparação usa empresa, título e data exatos; nenhuma luta é publicada sem revisão.'));let area=(0,__jojoRuntime.jcField)(imp,'JSON de eventos com cards','textarea');area.placeholder='[{"company":"wwe","date":"YYYY-MM-DD","title":"Nome do evento","source":"https://...","matches":[{"label":"A vs. B","stipulation":"Singles Match"}]}]';let out=(0,__jojoRuntime.el)('div','jc-editrows');let compare=(0,__jojoRuntime.jcButton)('Comparar e revisar',async()=>{compare.disabled=true;out.replaceChildren();try{let rows=JSON.parse(area.value);if(!Array.isArray(rows)||rows.length>100)throw Error('Importe até 100 eventos por lote.');let byCo=new Map();for(let r of rows){if(!__jojoRuntime.codes.includes(r.company)||!Array.isArray(r.matches)||!r.title||!r.date||r.matches.some(x=>!x||typeof x.label!=='string')){out.append((0,__jojoRuntime.el)('p','jc-warn','Registro inválido ignorado.'));continue}if(!byCo.has(r.company))byCo.set(r.company,await (0,__jojoRuntime.jl162Rows)(r.company));let matches=byCo.get(r.company).filter(e=>e.date===r.date&&(0,__jojoRuntime.clean)(e.title)===(0,__jojoRuntime.clean)(r.title)),box=(0,__jojoRuntime.el)('div','jc-panel');box.append((0,__jojoRuntime.el)('strong','',r.title+' · '+r.date));if(matches.length!==1){box.append((0,__jojoRuntime.el)('p','jc-warn',matches.length?'Correspondência ambígua; use editor manual.':'Nenhuma correspondência exata.'));out.append(box);continue}let meta=(0,__jojoRuntime.jcMeta)(matches[0]);box.append((0,__jojoRuntime.el)('small','','Correspondência única · '+r.matches.length+' luta(s)'),(0,__jojoRuntime.jcButton)('Revisar card antes de publicar',async()=>{try{await (0,__jojoRuntime.jcCall)('sync',{events:[meta]});await (0,__jojoRuntime.jcOpenEvent)(meta.id);let e=await (0,__jojoRuntime.jcCall)('event',{id:meta.id});(0,__jojoRuntime.jcEditCard)(e);let ar=(0,__jojoRuntime.$)('jcCardEditBody').querySelector('textarea');ar.value=JSON.stringify(r.matches.map(x=>({label:x.label,stipulation:x.stipulation||'',legend:x.legend===true})),null,2);let source=(0,__jojoRuntime.$)('jcCardEditBody').querySelector('input');if(r.source)source.value=r.source}catch(err){(0,__jojoRuntime.jcError)(box,err)}}));out.append(box)}}catch(e){(0,__jojoRuntime.jcError)(out,e)}finally{compare.disabled=false}});imp.append(compare,out);root.append(imp);(0,__jojoRuntime.jc181CardsAdmin)(root);let gifs=(0,__jojoRuntime.el)('section','jc-panel');gifs.append((0,__jojoRuntime.el)('h3','','Catálogo gratuito de GIFs autorizados'));let label=(0,__jojoRuntime.jcField)(gifs,'Nome'),cat=(0,__jojoRuntime.jcSelect)(gifs,'Categoria',__jojoRuntime.jcGifCategories.map(x=>[x,x]),'WWE'),url=(0,__jojoRuntime.jcField)(gifs,'URL direta GIF/WebP'),kw=(0,__jojoRuntime.jcField)(gifs,'Palavras-chave'),rights=(0,__jojoRuntime.jcCheck)(gifs,'Tenho autorização para compartilhar esta imagem');let list=(0,__jojoRuntime.el)('div','jc-gif-admin');let load=async()=>{list.replaceChildren();try{let d=await (0,__jojoRuntime.jcCall)('gifs');for(let g of d.gifs){let row=(0,__jojoRuntime.el)('div','jc-rankrow');row.append((0,__jojoRuntime.el)('span','',g.label+' · '+g.category),(0,__jojoRuntime.jcButton)('Editar',()=>{label.value=g.label;cat.value=g.category;url.value=g.url;kw.value=g.keywords;rights.checked=false}),(0,__jojoRuntime.jcButton)('Remover',async()=>{try{await (0,__jojoRuntime.jcCall)('gif_remove',{id:g.id});load()}catch(e){(0,__jojoRuntime.jcError)(row,e)}}));list.append(row)}if(!d.gifs.length)list.append((0,__jojoRuntime.el)('p','','Nenhum GIF cadastrado.'))}catch(e){(0,__jojoRuntime.jcError)(list,e)}};let save=(0,__jojoRuntime.jcButton)('Cadastrar / atualizar GIF',async()=>{save.disabled=true;try{await (0,__jojoRuntime.jcCall)('gif_save',{label:label.value,category:cat.value,url:url.value,keywords:kw.value,authorized:rights.checked});label.value=url.value=kw.value='';rights.checked=false;load()}catch(e){(0,__jojoRuntime.jcError)(gifs,e)}finally{save.disabled=false}},'act primary');gifs.append(save,list);root.append(gifs);jc191GiphySettings(root);load()}

function jcGifMessage(g){let p=(0,__jojoRuntime.el)('div','jc-chatgif');let autoplay=localStorage.getItem((0,__jojoRuntime.jojoPrivateKey)('jc_gif_autoplay'))!=='off';let show=()=>{let im=(0,__jojoRuntime.el)('img');im.alt=g.label;im.loading='lazy';im.referrerPolicy='no-referrer';im.onerror=()=>im.replaceWith((0,__jojoRuntime.el)('span','','GIF indisponível'));im.src=g.url;p.replaceChildren(im,(0,__jojoRuntime.jcButton)('♡',async()=>{try{await (0,__jojoRuntime.jcCall)('gif_favorite',{id:g.id,enabled:true})}catch(e){(0,__jojoRuntime.jcError)(p,e)}}))};if(autoplay)show();else p.append((0,__jojoRuntime.jcButton)('▶ Mostrar GIF · '+g.label,show));return p}

function jc191GiphySettings(root){let pane=jc191El('details','jc-panel');pane.append(jc191El('summary','','GIFs automáticos · GIPHY (beta grátis)'),jc191El('p','jc-note','Configure uma única chave beta pública de aplicativo web. Não cadastre GIF por GIF. Até 100 consultas/hora; sem upgrade pago. A chave de cliente ficará acessível aos membros autenticados.'));pane.append(__jojoRuntime.jc182Ref('Criar chave beta no GIPHY','https://developers.giphy.com/dashboard/'));let key=jc191Field(pane,'Chave beta do aplicativo (vazio = desativar)');key.autocomplete='off';let feedback=jc191El('p','jc-note');pane.append(jc191Btn('Salvar configuração',async()=>{try{await jc191Call('giphy_config',{key:key.value.trim()});feedback.textContent=key.value?'Busca automática ativada.':'Busca desativada.';key.value=''}catch(e){__jojoRuntime.jcError(pane,e)}}),feedback);root.append(pane)}
async function jc191GiphyPicker(root){let pane=jc191El('section','jc-panel jc191-giphy');pane.append(__jojoRuntime.jc182Ref('Powered by GIPHY','https://giphy.com/'));root.prepend(pane);try{let {key}=await jc191Call('giphy_status');if(!key){pane.append(jc191El('p','jc-note','Busca online aguardando configuração gratuita pelo Admin. Catálogo local abaixo.'));return}let bar=jc191El('form','jc191-giphy-search'),input=jc191El('input');input.placeholder='Procurar GIFs…';input.setAttribute('aria-label','Procurar GIFs no GIPHY');let submit=jc191El('button','act primary','Buscar');submit.type='submit';bar.append(input,submit);let tags=jc191El('div','jl182-audit-actions'),grid=jc191El('div','jc-gifs jc191-giphy-grid'),preview=jc191El('div','jc193-gif-preview'),msg=jc191El('p','jc-note'),more=jc191Btn('Mais resultados',()=>search(query,offset+24));more.hidden=true;preview.hidden=true;pane.append(bar,tags,msg,grid,more,preview);let gen=0,query='',offset=0,chosen=null;const search=async(q,start=0)=>{let n=++gen;query=q.trim().slice(0,100)||'wrestling reactions';offset=start;input.value=query;submit.disabled=true;more.hidden=true;msg.textContent='Buscando…';if(!start)grid.replaceChildren();try{let params=new URLSearchParams({api_key:key,q:query,limit:'24',offset:String(offset),rating:'pg-13',lang:'en'});let res=await fetch('https://api.giphy.com/v1/gifs/search?'+params,{credentials:'omit',referrerPolicy:'no-referrer'});if(!res.ok)throw Error(res.status===429?'Limite gratuito atingido. Tente novamente mais tarde.':'GIPHY indisponível (HTTP '+res.status+').');let d=await res.json();if(n!==gen||!root.isConnected||!root.isConnected)return;let a=d.data||[];for(let g of a){let url=g.images?.fixed_height?.url||g.images?.original?.url,still=g.images?.fixed_height_still?.url;if(!url||!g.id)continue;let b=jc191Btn('',()=>{chosen=g;preview.replaceChildren(jc191El('strong','',g.title||'GIF'));preview.hidden=false;let im=jc191El('img');im.src=url;im.alt=g.title||'GIF';im.referrerPolicy='no-referrer';let send=jc191Btn('Enviar GIF',async()=>{if(chosen!==g)return;send.disabled=true;try{let d=await jc191Call('giphy_register',{gif_id:g.id,label:(g.title||'GIF').slice(0,75),url});if(await __jojoRuntime.jojoChatRequest('send_gif',null,d.id)){let k=__jojoRuntime.jojoPrivateKey('jc_gif_recent'),r=[];try{r=JSON.parse(localStorage.getItem(k)||'[]')}catch(e){}localStorage.setItem(k,JSON.stringify([d.id,...r.filter(x=>x!==d.id)].slice(0,30)));jc193CloseGif()}else throw Error('Não foi possível enviar; tente novamente.')}catch(e){__jojoRuntime.jcError(preview,e)}finally{send.disabled=false}},'act primary');preview.append(im,send);send.click()},'jc191-gif-tile');let im=jc191El('img');im.loading='lazy';im.referrerPolicy='no-referrer';im.alt=g.title||'GIF';if(localStorage.getItem(__jojoRuntime.jojoPrivateKey('jc_gif_autoplay'))==='off'){if(still){im.src=still;b.append(im)}else b.append(jc191El('span','',g.title||'GIF'))}else{im.src=url;b.append(im)};grid.append(b)}msg.textContent=a.length?'Escolha um GIF para pré-visualizar.':'Nenhum GIF encontrado.';more.hidden=!(a.length&&offset+a.length<(d.pagination?.total_count||0))}catch(e){if(n===gen)msg.textContent=e.message}finally{if(n===gen)submit.disabled=false}};bar.onsubmit=e=>{e.preventDefault();search(input.value)};for(let t of ['WWE','AEW','TNA','NJPW','WCW','ECW','Reações','Memes'])tags.append(jc191Btn('#'+t,()=>search(t==='Reações'?'wrestling reaction':t==='Memes'?'wrestling meme':t+' wrestling')));await search('wrestling reactions')}catch(e){__jojoRuntime.jcError(pane,e)}}
function jc193CloseGif(){let p=document.getElementById('jc193Gif');if(p){p.remove();}document.querySelector('.jc-gif-button')?.setAttribute('aria-expanded','false')}
async function jcGifPicker(){let form=__jojoRuntime.$('jojoLiveChatBody')?.querySelector('.jojoChatForm');if(!form)return;if(document.getElementById('jc193Gif')){jc193CloseGif();return}let panel=jc191El('div','jc193-gif-panel');panel.id='jc193Gif';let head=jc191El('div','jc193-gif-head');head.append(jc191El('strong','','GIFs'),jc191Btn('✕',jc193CloseGif));let root=jc191El('div','jc193-gif-content');panel.append(head,root);form.before(panel);panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();jc193CloseGif();form.querySelector('.jc-gif-button')?.focus()}});form.querySelector('.jc-gif-button')?.setAttribute('aria-expanded','true');root.replaceChildren((0,__jojoRuntime.el)('p','','Carregando catálogo…'));try{let d=await (0,__jojoRuntime.jcCall)('gifs');root.replaceChildren();let controls=(0,__jojoRuntime.el)('div','jc-filters'),q=(0,__jojoRuntime.jcField)(controls,'Procurar GIFs'),cat=(0,__jojoRuntime.jcSelect)(controls,'Categoria',[['','Todos'],['fav','Favoritos'],['recent','Recentes'],...__jojoRuntime.jcGifCategories.map(x=>[x,x])]),auto=(0,__jojoRuntime.jcCheck)(controls,'Reproduzir GIFs automaticamente',localStorage.getItem((0,__jojoRuntime.jojoPrivateKey)('jc_gif_autoplay'))!=='off');auto.onchange=()=>localStorage.setItem((0,__jojoRuntime.jojoPrivateKey)('jc_gif_autoplay'),auto.checked?'on':'off');let grid=(0,__jojoRuntime.el)('div','jc-gifs'),preview=(0,__jojoRuntime.el)('div','jc-panel');let local=jc191El('details','jc193-local-gif');local.append(jc191El('summary','','Favoritos, recentes e catálogo local'),controls,grid,preview);root.append(local);let recent=[];try{recent=JSON.parse(localStorage.getItem((0,__jojoRuntime.jojoPrivateKey)('jc_gif_recent'))||'[]')}catch(e){}let draw=()=>{grid.replaceChildren();let query=q.value.toLowerCase();let rows=d.gifs.filter(g=>(!cat.value||cat.value==='fav'&&d.favorites.includes(g.id)||cat.value==='recent'&&recent.includes(g.id)||cat.value===g.category)&&[g.label,g.keywords,g.category].join(' ').toLowerCase().includes(query));for(let g of rows){let box=(0,__jojoRuntime.el)('div','jc-gif'),b=(0,__jojoRuntime.jcButton)('',async()=>{if(b.disabled)return;b.disabled=true;try{if(await (0,__jojoRuntime.jojoChatRequest)('send_gif',null,g.id)){recent=[g.id,...recent.filter(x=>x!==g.id)].slice(0,30);localStorage.setItem((0,__jojoRuntime.jojoPrivateKey)('jc_gif_recent'),JSON.stringify(recent));jc193CloseGif()}}finally{b.disabled=false}});let im=(0,__jojoRuntime.el)('img');im.alt=g.label;im.referrerPolicy='no-referrer';im.loading='lazy';if(auto.checked){im.src=g.url;b.append(im)}b.append((0,__jojoRuntime.el)('span','',g.label));let f=(0,__jojoRuntime.jcButton)(d.favorites.includes(g.id)?'♥':'♡',async()=>{let enabled=!d.favorites.includes(g.id);try{await (0,__jojoRuntime.jcCall)('gif_favorite',{id:g.id,enabled});d.favorites=enabled?[...d.favorites,g.id]:d.favorites.filter(x=>x!==g.id);draw()}catch(e){(0,__jojoRuntime.jcError)(box,e)}});box.append(b,f);grid.append(box)}if(!rows.length)grid.append((0,__jojoRuntime.el)('p','','Nenhum GIF neste filtro. O administrador pode adicionar GIFs autorizados gratuitamente.'))};q.oninput=cat.onchange=draw;draw();if(root.isConnected)jc191GiphyPicker(root)}catch(e){root.replaceChildren();(0,__jojoRuntime.jcError)(root,e)}}

function jcAttachChat(){let form=(0,__jojoRuntime.$)('jojoLiveChatBody')?.querySelector('form');if(form&&!form.querySelector('.jc-gif-button')){let b=(0,__jojoRuntime.jcButton)('GIF',__jojoRuntime.jcGifPicker,'act jc-gif-button');b.setAttribute('aria-expanded','false');b.setAttribute('aria-label','GIF');form.insertBefore(b,form.lastElementChild)}}

function jcMeasure(){
 const R=__jojoRuntime;
 if(!R.jojoMember||!R.jojoMemberSession)return R.jcOriginalMeasure();
 const before=R.jl17WatchData().seconds,old=R.jl17WatchSample,result=R.jcOriginalMeasure();
 if(document.hidden||!old||!R.$('shade').classList.contains('show')||!R.state.current)return result;
 const key=R.watchId(R.state.current),delta=R.jl17WatchData().seconds-before;
 if(old.key===key)queueWatchSample(R,key,'show',partNumber(R.state.source)||0,delta);
 return result;
}

async function jcFlushWatch(){if(__jojoRuntime.JC.sending||!__jojoRuntime.jojoMemberSession||__jojoRuntime.JC.session!==__jojoRuntime.jojoMemberSession.token)return;let p=__jojoRuntime.JC.pending;if(!p){let entry=[...__jojoRuntime.JC.watch].find(x=>x[1]>=10);if(!entry)return;let sec=Math.min(45,Math.floor(entry[1]));__jojoRuntime.JC.watch.set(entry[0],entry[1]-sec);let nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');p=__jojoRuntime.JC.pending={id:entry[0],seconds:sec,nonce}}__jojoRuntime.JC.sending=true;try{await (0,__jojoRuntime.jcCall)('watch',p);__jojoRuntime.JC.pending=null}catch(e){if(e.status===400||e.status===403)__jojoRuntime.JC.pending=null}finally{__jojoRuntime.JC.sending=false}}

function jc181PlayerLayout(){
 let info=(0,__jojoRuntime.$)('videoInfo'),fold=(0,__jojoRuntime.el)('details','jc-technical st-admin-only');fold.id='jcTechFold';fold.append((0,__jojoRuntime.el)('summary','','⚙️ Ferramentas e detalhes técnicos (Admin)'));fold.addEventListener('toggle',()=>{if(fold.open&&(0,__jojoRuntime.jojoIsAdmin)())(0,__jojoRuntime.pfAdminInit)().then(()=>(0,__jojoRuntime.jojoRenderEventCandidates)()).catch(e=>console.error(e))});info.before(fold);let notes=document.querySelector('#shade .help');for(let x of [info,(0,__jojoRuntime.$)('jojoEventCandidates'),(0,__jojoRuntime.$)('debugSource'),(0,__jojoRuntime.$)('sourceDebug'),notes])if(x)fold.append(x);
 // Information about provider availability is distinct from technical debugging.
 let b=(0,__jojoRuntime.$)('jcEventOpen');b.classList.add('jc-review-cta');b.textContent='⭐ Avaliar show';let bar=__jojoRuntime.el('div','jc1917-cardbar'),card=__jojoRuntime.jcButton('📋 Ver card',()=>{},'act secondary');card.id='jc1917ViewCard';card.disabled=true;b.before(bar);bar.append(card,b);(0,__jojoRuntime.$)('findOtherSource').classList.add('jc-member-report');
}

async function jcReportSource(r){let root=__jojoRuntime.jcDialog('jcReportSource','Ajuda de reprodução');root.replaceChildren(__jojoRuntime.el('p','','Tente estas soluções sem sair do JOJO Library.'));const tips=__jojoRuntime.el('ol');for(const t of ['Pressione Play no player e aguarde o carregamento.','Recarregue o player abaixo. Se necessário, atualize a página com F5 ou Ctrl+F5.','Confira a conexão e desative o bloqueador apenas para este site se desejar.','Se houver outra fonte cadastrada, selecione-a abaixo.','Internet Archive: shows antigos ou longos podem demorar mais para carregar. Aguarde alguns instantes antes de trocar de fonte.'])tips.append(__jojoRuntime.el('li','',t));root.append(tips,__jojoRuntime.jcButton('↻ Recarregar player',()=>{if(__jojoRuntime.state.current===r&&__jojoRuntime.state.source){__jojoRuntime.changeSource(Number(__jojoRuntime.$('sourceChoice').value));__jojoRuntime.$('jcReportSource').close()}},'act primary'));for(let [i,src] of (r.sources||[]).entries()){root.append(__jojoRuntime.jcButton('Testar '+__jojoRuntime.sourceName(src)+' '+(i+1),()=>{if(__jojoRuntime.state.current!==r)return;let sel=__jojoRuntime.$('sourceChoice');sel.value=String(i);sel.dispatchEvent(new Event('change'));__jojoRuntime.$('jcReportSource').close()}))}let b=__jojoRuntime.jcButton('Enviar aviso ao Admin',async()=>{b.disabled=true;try{await __jojoRuntime.jcCall('source_report',{id:__jojoRuntime.jcMeta(r).id});root.append(__jojoRuntime.el('p','','Aviso enviado. Obrigado!'))}catch(e){__jojoRuntime.jcError(root,e);b.disabled=false}});root.append(b);}


function jc181CardsAdmin(root){const section=__jojoRuntime.el('section','jc-panel');section.append(__jojoRuntime.el('h3','','Cards de lutas'),jcButton('Abrir central de Cards',()=>__jojoRuntime.admin1938Show?.('cards')));root.append(section);}
async function jc1916CreateShow(button){
 const r=__jojoRuntime.state.current,src=__jojoRuntime.state.source;
 if(!r||!src||!__jojoRuntime.jojoMemberSession?.token){alert('Selecione uma fonte de vídeo primeiro.');return;}
 let url=src.type==='dailymotion'?(src.embedUrl||(dailymotionSpec(src.url)?src.url:__jojoRuntime.sourceUrl(src))):__jojoRuntime.sourceUrl(src);const dm=dailymotionSpec(url);if(dm?.page)url=dm.publicUrl;
 if(!jc193VideoSpec(url)){alert('Esta fonte não tem player compatível com salas. Selecione outra fonte.');return;}
 if(((src.type==='archive'&&Array.isArray(src.urls)&&src.urls.length>1)||(r.sources||[]).some(s=>Number(s.part)>0))&&!confirm('Este show tem várias partes. A sala começará com a fonte/parte atual. Continuar?'))return;
 button.disabled=true;
 try{
  jcOpenWatchPartyPage({prefillEvent:{row:r,source_url:url}});
 }catch(e){alert('Não foi possível abrir o novo modelo de sala: '+e.message)}
 finally{button.disabled=false;}
}

let watchPartyPage=null,watchPartyMount=null,watchPartyPlayer=null,watchPartyYoutubePlayer=null,watchPartyYoutubePromise=null,watchPartyYoutubeGeneration=0,watchPartyRoot=null,watchPartyOptions=null,watchPartyPendingEvent=null,watchPartyStageShell=null,watchPartyStage=null,watchPartyStageTitle=null,watchPartyStageActions=null,watchPartyStageNote=null;
function jcOpenWatchPartyPage(opts={}){
 const R=__jojoRuntime;
 if(opts?.prefillEvent) {
  if(watchPartyOptions) watchPartyOptions.prefillEvent=opts.prefillEvent;
  else watchPartyPendingEvent=opts.prefillEvent;
 }
 if(!R.jojoMemberSession){R.stNavigate('home');return;}
 if(!watchPartyPage){
  watchPartyPage=R.el('section','jwpm-page');watchPartyPage.id='jojoWatchPartyPage';watchPartyPage.hidden=true;
  const hero=R.el('header','jwpm-hero'),heroCopy=R.el('div');
  heroCopy.append(R.el('small','jc-kicker','JOJO LIBRARY · WATCH PARTY'),R.el('h1','','SALAS'),R.el('p','','Crie uma sala ou entre com o código de um amigo. Organize a fila e assista junto com seus amigos.'));
  hero.append(heroCopy);
  watchPartyStageShell=R.el('section','jwpm-stage-shell');watchPartyStageShell.hidden=true;watchPartyStageTitle=R.el('h2','jwpm-stage-title','Player compartilhado');
  watchPartyStage=R.el('div','jwpm-player');watchPartyStageActions=R.el('div','jwpm-stage-actions');watchPartyStageNote=R.el('p','jc-note','Selecione um item na fila para carregar o player aqui.');
  watchPartyStage.append(R.el('p','jc-note','Aguardando item da fila…'));watchPartyStageShell.append(watchPartyStageTitle,watchPartyStage,watchPartyStageActions,watchPartyStageNote);
  watchPartyRoot=R.el('div','jwpm-root');watchPartyPage.append(hero,watchPartyStageShell,watchPartyRoot);R.$('jojoLibraryPanel').append(watchPartyPage);
  function destroyPartyYoutube(){watchPartyYoutubeGeneration++;if(watchPartyYoutubePlayer){try{watchPartyYoutubePlayer.destroy()}catch{}watchPartyYoutubePlayer=null;}}
  function clearPartyPlayer(){destroyPartyYoutube();watchPartyPlayer=null;watchPartyStage.replaceChildren(R.el('p','jc-note','Aguardando item da fila…'));watchPartyStageActions.replaceChildren();watchPartyStageTitle.textContent='Player compartilhado';watchPartyStageNote.textContent='Selecione um item na fila para carregar o player aqui.';}
  function partyYoutubeId(url){const h=url.hostname.toLowerCase(),p=url.pathname;let id='';if(h==='youtu.be')id=p.split('/').filter(Boolean)[0]||'';else if(['youtube.com','www.youtube.com','m.youtube.com','youtube-nocookie.com','www.youtube-nocookie.com'].includes(h)){id=url.searchParams.get('v')||((p.match(/^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})/)||[])[1]||'');}return /^[A-Za-z0-9_-]{11}$/.test(id)?id:'';}
  function loadPartyYoutubeAPI(){if(window.YT?.Player)return Promise.resolve(window.YT);if(watchPartyYoutubePromise)return watchPartyYoutubePromise;watchPartyYoutubePromise=new Promise((resolve,reject)=>{let done=false;const finish=(error,value)=>{if(done)return;done=true;clearTimeout(timer);if(error)reject(error);else resolve(value)};const timer=setTimeout(()=>finish(Error('A API de incorporação do YouTube não respondeu.')),12000);const previous=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=()=>{try{if(typeof previous==='function')previous()}catch{}if(window.YT?.Player)finish(null,window.YT);else finish(Error('API do YouTube indisponível.'))};let script=document.querySelector('script[src*="youtube.com/iframe_api"]');if(!script){script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.async=true;script.onerror=()=>finish(Error('Não foi possível carregar a API do YouTube.'));document.head.append(script)}else script.addEventListener('error',()=>finish(Error('Não foi possível carregar a API do YouTube.')),{once:true});});return watchPartyYoutubePromise.catch(error=>{watchPartyYoutubePromise=null;throw error});}
  function ensureHostAddLinkButton(){
   const currentParty=watchPartyMount?.getParty?.();
   if(!(R.jojoIsAdmin()||currentParty?.isHost)||!watchPartyStageActions||!watchPartyMount?.openAddLink)return;
   if(watchPartyStageActions.querySelector('[data-jwpm-host-add-link]'))return;
   const button=R.jcButton('＋ Adicionar link',()=>watchPartyMount?.openAddLink?.(),'act primary jwpm-host-add-link');
   button.dataset.jwpmHostAddLink='1';
   watchPartyStageActions.prepend(button);
  }
  async function playPartyItem(item, playback = {}){
   const onEnded = typeof playback?.onEnded === 'function' ? playback.onEnded : () => {};
   destroyPartyYoutube();watchPartyPlayer=null;
   const generation=watchPartyYoutubeGeneration,raw=String(item?.source_url||'').trim();
   watchPartyStage.replaceChildren();watchPartyStageActions.replaceChildren();watchPartyStageTitle.textContent=item?.title||'Player compartilhado';
   if(!raw){watchPartyStage.append(R.el('p','jc-note','Este item não tem uma fonte HTTPS cadastrada. Remova-o da fila ou escolha outro item.'));watchPartyStageNote.textContent='O item permanece na fila, mas não pode ser reproduzido sem uma fonte.';ensureHostAddLinkButton();return;}
   let u;try{u=new URL(raw)}catch{watchPartyStage.append(R.el('p','jc-note','Endereço da fonte inválido.'));return;}
   const host=u.hostname.toLowerCase();
   if(u.protocol!=='https:'||u.username||u.password||host==='localhost'||host.endsWith('.localhost')||host.endsWith('.local')||host==='::1'||/^127\./.test(host)||/^10\./.test(host)||/^192\.168\./.test(host)||/^172\.(1[6-9]|2[0-9]|3[01])\./.test(host)){watchPartyStage.append(R.el('p','jc-note','A fonte precisa ser HTTPS pública, sem credenciais.'));return;}
   let spec=jc193VideoSpec(raw);
   if(spec?.dailymotion&&spec.page){
    try{spec=await dmPlayback(R,raw);}catch(error){watchPartyStageNote.textContent='Não foi possível obter o player oficial do Dailymotion: '+error.message;}
   }
   if(generation!==watchPartyYoutubeGeneration||!watchPartyStage.isConnected)return;
   const embed=spec?.embed||'',youtubeUrl=embed?new URL(embed):u;
   const youtubeId=embed?partyYoutubeId(youtubeUrl):'',direct=Boolean(spec?.native)||/\.(?:mp4|m4v|webm|ogv|m3u8)$/i.test(u.pathname);
   if(youtubeId){
    const frame=R.el('iframe','jwpm-youtube-player');
    frame.id='jwpm-youtube-player-'+Date.now()+'-'+generation;
    frame.title='YouTube · Watch Party';
    frame.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';
    frame.allowFullscreen=true;
    frame.referrerPolicy='strict-origin-when-cross-origin';
    const ytEmbed=new URL(embed);
    ytEmbed.searchParams.set('enablejsapi','1');
    ytEmbed.searchParams.set('origin',location.origin);
    ytEmbed.searchParams.set('playsinline','1');
    ytEmbed.searchParams.set('rel','0');
    frame.src=ytEmbed.href;
    watchPartyStage.append(frame);
    watchPartyStageNote.textContent='Carregando player oficial do YouTube…';
    loadPartyYoutubeAPI().then(YT=>{
     if(generation!==watchPartyYoutubeGeneration||!frame.isConnected)return;
     try{
      watchPartyYoutubePlayer=new YT.Player(frame.id,{events:{
       onReady:event=>{if(generation!==watchPartyYoutubeGeneration){try{event.target.destroy()}catch{};return;}watchPartyYoutubePlayer=event.target;watchPartyStageNote.textContent='YouTube pronto. A sincronização da sala está disponível pelo player oficial.';ensureHostAddLinkButton();},
       onStateChange:event=>{if(generation===watchPartyYoutubeGeneration&&event.data===YT.PlayerState.ENDED)onEnded();},
       onError:event=>{if(generation===watchPartyYoutubeGeneration)watchPartyStageNote.textContent=[101,150].includes(event.data)?'Este vídeo bloqueia a incorporação pelo titular. Use Abrir fonte no YouTube.':event.data===153?'O YouTube recusou a incorporação por falta de identificação da origem. Recarregue a página e tente novamente.':'O YouTube não conseguiu carregar este vídeo.';}
      }});
     }catch(error){watchPartyStageNote.textContent='O vídeo foi incorporado, mas o controle de sincronização não iniciou: '+error.message;ensureHostAddLinkButton();}
    }).catch(()=>{
     if(generation!==watchPartyYoutubeGeneration||!frame.isConnected)return;
     watchPartyStageNote.textContent='YouTube incorporado. A sincronização automática pode não estar disponível neste modo.';
     ensureHostAddLinkButton();
    });
   }else if(direct){
    const video=R.el('video','');video.controls=true;video.playsInline=true;video.preload='metadata';video.src=spec?.native||u.href;
    video.addEventListener('error',()=>{watchPartyStageNote.textContent='O navegador não conseguiu reproduzir este arquivo diretamente. Use Abrir fonte no fornecedor.'});
    video.addEventListener('ended',onEnded,{once:true});
    watchPartyStage.append(video);watchPartyPlayer=video;watchPartyStageNote.textContent='Player direto do fornecedor. Cada participante recebe o vídeo da origem; não há upload nem retransmissão pelo JOJO.';
   }else if(embed){
    const frame=R.el('iframe','');frame.title='Player oficial · Watch Party';frame.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';frame.loading='lazy';frame.src=embed;
    watchPartyStage.append(frame);watchPartyStageNote.textContent='Player oficial do fornecedor. Se o titular bloquear a incorporação, use Abrir fonte no fornecedor.';
   }else{
    watchPartyStage.append(R.el('p','jc-note','Este endereço não tem um player incorporável reconhecido. Use Abrir fonte no fornecedor ou peça ao administrador outra fonte.'));
    watchPartyStageNote.textContent='O JOJO não contorna bloqueios definidos pelo site de origem.';
   }
   const open=R.el('a','act secondary','↗ Abrir fonte no fornecedor');open.href=spec?.publicUrl||raw;open.target='_blank';open.rel='noopener noreferrer';open.referrerPolicy='no-referrer';watchPartyStageActions.append(open);
   ensureHostAddLinkButton();
  }
  watchPartyOptions={
   onPlayItem:async(item,_room,playback)=>playPartyItem(item,playback),
   onClearPlayer:clearPartyPlayer,
   canSync:()=>{const v=watchPartyPlayer,p=watchPartyYoutubePlayer;return !!(v&&v.readyState>=1&&Number.isFinite(v.currentTime))||!!(p&&p.getCurrentTime&&p.getPlayerState);},
   getPlaybackSample:async()=>{const v=watchPartyPlayer,p=watchPartyYoutubePlayer;if(v&&v.readyState>=2&&!v.seeking&&Number.isFinite(v.currentTime))return {position:v.currentTime,playing:!v.paused&&!v.ended};if(p&&p.getCurrentTime){const position=Number(p.getCurrentTime());if(Number.isFinite(position))return {position,playing:p.getPlayerState()===window.YT?.PlayerState?.PLAYING};}return null;},
   getSyncPoint:async()=>{const v=watchPartyPlayer,p=watchPartyYoutubePlayer;if(v&&v.readyState>=1&&Number.isFinite(v.currentTime))return Math.floor(v.currentTime);if(p&&p.getCurrentTime&&Number.isFinite(Number(p.getCurrentTime())))return Math.floor(p.getCurrentTime());throw Error('Este player não oferece leitura de posição.');},
   applyRemoteSync:async sample=>{const v=watchPartyPlayer,p=watchPartyYoutubePlayer;if(v&&v.readyState>=2){if(Math.abs(v.currentTime-sample.position)>2)v.currentTime=Math.min(sample.position,Number.isFinite(v.duration)?v.duration:sample.position);if(sample.playing&&v.paused)await v.play();else if(!sample.playing&&!v.paused)v.pause();return;}if(p&&p.seekTo){if(Math.abs(Number(p.getCurrentTime())-sample.position)>2)p.seekTo(Math.max(0,sample.position),true);if(sample.playing)p.playVideo();else p.pauseVideo();return;}throw Error('Carregue o vídeo e pressione Play uma vez para liberar a sincronização.');},
   onRoomState:({active})=>{if(watchPartyStageShell)watchPartyStageShell.hidden=!active;if(watchPartyPage)watchPartyPage.classList.toggle('is-room',!!active);if(active)ensureHostAddLinkButton();},
   onInviteCount:jc1913SetInviteCount,
   prefillEvent:watchPartyPendingEvent||null
  };
  watchPartyPendingEvent=null;
 }
 if(watchPartyOptions&&opts?.prefillEvent)watchPartyOptions.prefillEvent=opts.prefillEvent;
 if(!watchPartyMount)watchPartyMount=mountWatchParty(R,watchPartyRoot,watchPartyOptions);
 else if(opts?.prefillEvent)watchPartyMount.showList?.({leave:true});
 R.stNavigate('watchparty');
}
document.addEventListener('jojo:open-watchparty',jcOpenWatchPartyPage);
document.addEventListener('jojo:leave-watchparty',()=>{if(watchPartyMount){watchPartyMount.dispose({leave:true});watchPartyMount=null;}if(watchPartyOptions?.onClearPlayer)watchPartyOptions.onClearPlayer();watchPartyPlayer=null;});

function jcInit(){if((0,__jojoRuntime.$)('jcRankNav'))return;jc1913HeaderInvite();jc1913StartInvitePolling();let menu=__jojoRuntime.$('jc1916Meltzer');if(menu)menu.onclick=()=>{jc197SaveRank({kind:'legendary',source:'all',company:'',year:'',type:'',videoOnly:true});__jojoRuntime.stNavigate('ranking')};let createShow=jcButton('👥 Criar sala',()=>jc1916CreateShow(createShow),'act primary');createShow.id='jc1916CreateShow';__jojoRuntime.$('stPlayerSave').after(createShow);let nav=(0,__jojoRuntime.$)('stListTab').parentElement,b=(0,__jojoRuntime.jcButton)('⭐ Explorar',()=>(0,__jojoRuntime.stNavigate)('ranking'));b.id='jcRankNav';nav.insertBefore(b,(0,__jojoRuntime.$)('stListTab'));let rank=(0,__jojoRuntime.el)('section','jc-ranking-page');rank.id='jcRankingPage';rank.hidden=true;(0,__jojoRuntime.$)('jojoLibraryPanel').append(rank);(0,__jojoRuntime.$)('jojoAccountOpen').onclick=()=>(0,__jojoRuntime.jcProfileOpen)();let admin=(0,__jojoRuntime.jcButton)('⭐ Community · Cards e GIFs',__jojoRuntime.jcAdmin);admin.classList.add('st-admin-only');(0,__jojoRuntime.$)('stAdminTools').append(admin);let critic=jc191Btn('🔥 Lutas lendárias · notas externas',jc191Admin);critic.classList.add('st-admin-only');__jojoRuntime.$('stAdminTools').append(critic);let ev=(0,__jojoRuntime.jcButton)('⭐ Avaliar show / card de lutas',()=>__jojoRuntime.state.current&&(0,__jojoRuntime.jcOpenEvent)(__jojoRuntime.state.current),'act primary');ev.id='jcEventOpen';(0,__jojoRuntime.$)('videoInfo').before(ev);(0,__jojoRuntime.jc181PlayerLayout)();let section=(0,__jojoRuntime.$)('jl17Activity');if(section){section.hidden=true;section.style.display='none';let b=(0,__jojoRuntime.jcButton)('Abrir perfil social e JOJO Wrapped',()=>{(0,__jojoRuntime.$)('jojoProfile').close();(0,__jojoRuntime.jcProfileOpen)()},'act primary');b.classList.add('jc193-profile-link');section.after(b)}__jojoRuntime.jl17Measure=__jojoRuntime.jcMeasure;new MutationObserver(__jojoRuntime.jcAttachChat).observe((0,__jojoRuntime.$)('jojoLiveChatBody'),{childList:true,subtree:false});(0,__jojoRuntime.jcAttachChat)();setInterval(()=>{if(!document.hidden&&__jojoRuntime.jojoMemberSession)(0,__jojoRuntime.jcRefreshSummaries)(true)},60000);let root=(0,__jojoRuntime.$)('results');new MutationObserver(()=>(0,__jojoRuntime.jcRefreshSummaries)()).observe(root,{childList:true});new MutationObserver(records=>{if(records.some(x=>!x.target.matches?.('[data-jc-event]')&&!x.target.closest?.('.st11-countdown')))(0,__jojoRuntime.jcRefreshSummaries)()}).observe((0,__jojoRuntime.$)('stRails'),{childList:true,subtree:true});new MutationObserver(()=>(0,__jojoRuntime.jcRefreshSummaries)()).observe((0,__jojoRuntime.$)('stListRows'),{childList:true});(0,__jojoRuntime.jcRefreshSummaries)()}
return {
jcButton,
jcField,
jcSelect,
jcCheck,
jcDialog,
jcError,
jcMeta,
jcFmt,
jcScore,
jcCall,
jcReviewControl,
jcOpenEvent,
jcShowEvent,
jcEditCard,
jcRatingBadge,
jcRefreshSummaries,
jc182Ref,
jc182FindCritic,
jc182Meltzer,
jcRank,
jcProfileOpen,
jcProfileDraw,
jcProfileEdit,
jcExport,
jcSyncCatalogue,
jcAdmin,
jcGifMessage,
jcGifPicker,
jcAttachChat,
jcMeasure,
jcFlushWatch,
jc181PlayerLayout,
jcReportSource,
jc181CardsAdmin,
jc193OpenVideo,
jcOpenWatchPartyPage,
jcInit
};
}
