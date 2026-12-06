import {bindShowSearch} from './web-notes-rc112.js?v=2026120242';
import {scoreBadge} from './ratings30.js?v=2026120230';
import {ratingButton} from './ratings-preference-rc9.js?v=20116';
import {matchIdentity} from './legend-sync.js?v=2026120242';
// Render only approved catalogue data. No demo scores, results or portraits.
export function renderEventRegistry(R,root,r,available,ratings,full,onPlay,onSearch,valid,onRemove=()=>{}){
 const E=(tag,c='',t='')=>{let n=document.createElement(tag);n.className=c;n.textContent=t;return n},B=(t,fn,c='act')=>{let b=E('button',c,t);b.type='button';b.onclick=fn;return b};
 const norm=s=>matchIdentity(s,r)||String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().split(/\s+vs\.?\s+/).map(x=>x.replace(/[^\p{L}\p{N}]+/gu,' ').trim()).sort().join('|');
 const scores=m=>{
  const line=E('span','ratings30-inline');
  line.append(scoreBadge('won',m.stars),scoreBadge('cage',m.cage));
  return line;
 };
 const picture=(m,c)=>{let box=E('div',c);try{let u=new URL(m.photo);if(u.protocol==='https:'&&!u.username&&!u.password){let img=E('img');img.src=u.href;img.alt='';img.referrerPolicy='no-referrer';img.loading='lazy';box.append(img)}}catch{}return box};
 if(r.date&&r.title){const er=E('div','jl35-event-cage'),out=E('span','jl33-rating','CAGEMATCH · evento: consultando…');er.append(out,ratingButton());root.append(er);const token=R.jojoMemberSession?.token;let current=null;const call=(action,params={})=>R.jojoAccount('community_sync1928_'+action,{id:R.watchId(r),...params});function paint(v){current=v;out.replaceChildren();out.append(document.createTextNode('Nota geral · '),scoreBadge('cage',v?.score));if(v){if(Number.isFinite(v.checked))out.append(' · Atualizado '+new Date(v.checked*1000).toLocaleDateString('pt-BR'));let a=E('a','','Ver referência ↗');a.href=v.reference;a.target='_blank';a.rel='noopener noreferrer';out.append(' · ',a)}}call('event_cage_get').then(d=>{if(valid())paint(d.rating)}).catch(()=>{if(valid())out.textContent='CAGEMATCH · evento: indisponível'});if(R.jojoIsAdmin())er.append(B('Editar nota do show',()=>{let d=E('dialog','jc-dialog');document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});let body=E('div','jc-body');d.append(body);let score=E('input'),ref=E('input');score.type='number';score.min='0';score.max='10';score.step='0.01';score.value=current?.score??'';ref.type='url';ref.value=current?.reference||'';ref.placeholder='https://www.cagematch.net/?id=1&nr=...';let a=E('a','','Buscar evento no CAGEMATCH ↗');a.href='https://www.google.com/search?q='+encodeURIComponent('site:cagematch.net '+r.title+' '+r.date);a.target='_blank';a.rel='noopener noreferrer';let msg=E('p','jc-note');const save=B('Salvar nota confirmada',async()=>{try{if(!valid()||token!==R.jojoMemberSession?.token||score.value==='')throw Error('Informe a nota real do evento');await R.jcCall('sync',{events:[R.jcMeta(r)]});if(!valid())throw Error('Sessão alterada');let x=await call('event_cage_set',{score:Number(score.value),reference:ref.value,verified:true});if(valid())paint(x.rating);d.close()}catch(e){msg.textContent=e.message}},'act primary');body.append(E('h3','','CAGEMATCH · avaliação do evento'),E('p','jc-note','Não utilize a avaliação de uma luta. Confira a página específica do evento.'),a,E('label','','Nota do evento (0–10)'),score,E('label','','Referência exata'),ref,bindShowSearch(R,{...r,id:R.watchId(r)},score,ref,msg),msg,save,B('Fechar',()=>d.close()));d.showModal()}));}
 if(!full&&available.length){const m=available[0],hero=picture(m,'jl33-faceoff');let scrim=E('div','jl33-faceoff-body'),teams=String(m.label).split(/\s+vs\.?\s+/i);scrim.append(E('small','jl33-kicker','COMBATE INDIVIDUAL DISPONÍVEL'));let names=E('div','jl33-faceoff-names');if(teams.length===2)names.append(E('h2','',teams[0]),E('b','jl33-vs','VS'),E('h2','',teams[1]));else names.append(E('h2','',m.label));const note=scores(m);scrim.append(names,note,B('▶ Assistir combate',()=>{if(confirm('Você será redirecionado para o player desta luta individual. Deseja continuar?'))onPlay(m)},'act primary'));hero.append(scrim);root.append(hero);}
 const disclosure=E('details','rc11-card-disclosure');
 const summary=E('summary','','Lutas individuais vinculadas ('+available.length+')');
 disclosure.append(summary);
 root.append(disclosure);
 if(!available.length){
  disclosure.classList.add('no-individual30');
  summary.setAttribute('aria-disabled','true');
  summary.addEventListener('click',event=>event.preventDefault());
  return;
 }
 const list=E('div','jl33-list');
 disclosure.append(list);
 for(const video of available){
  const matching=ratings.filter(m=>m.match_id&&m.match_id===video.match_id||norm(m.label)===norm(video.label));
  const external=matching.length===1?matching[0]:{};
  const m={...external,...video,stars:video.stars??external.stars,cage:video.cage??external.cage};
  const row=E('article','jl33-match-row'),thumb=picture(m,'jl33-row-thumb');
  const body=E('div','jl33-row-info'),actions=E('div','jl33-row-actions');
  if(!thumb.childElementCount)thumb.append(E('span','','▶'));
  body.append(E('strong','',m.label));
  if(m.stipulation)body.append(E('small','jc-note',m.stipulation));
  actions.append(scores(m),B('▶ Assistir luta',()=>{if(valid())onPlay(video)},'act primary'));
  if(R.jojoIsAdmin()&&video.editable===true){
   actions.append(B('🗑 Excluir luta',async()=>{
    if(!valid()||!confirm('Excluir esta luta individual vinculada ao show? Esta ação remove o vínculo do card da biblioteca.'))return;
    const removeButton=actions.querySelector('[data-remove-match="'+String(video.id).replace(/["\\]/g,'')+'"]');
    if(removeButton)removeButton.disabled=true;
    try{await onRemove(video);}
    catch(error){if(valid())alert('Não foi possível excluir a luta: '+(error?.message||error));if(removeButton)removeButton.disabled=false;}
   },'act danger'));
   actions.lastElementChild.dataset.removeMatch=String(video.id);
  }
  row.append(thumb,body,actions);list.append(row);
 }
}
