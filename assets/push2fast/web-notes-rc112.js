import {mountCardCapture} from './card-capture38.js?v=2026120238';
import {ratingImportBox} from './cage37.js?v=2026120238';
import {matchIdentity} from './legend-sync.js?v=2026120238';
import {linkGroup,searchOptions} from './free-search.js?v=2026120238';
// This is a dedicated immediate admin job, not the background notes queue.
export const refreshLocal=async(R,id,reference='',notify=()=>{},mode='matches',extra={})=>{
 let data=await R.jojoAccount('community_rc5_mass_cards_detail',{id,priority_notes:true,priority_mode:mode,reference,...extra});
 const deadline=Date.now()+150000;
 while(data.scan?.state==='working'&&data.scan?.job&&Date.now()<deadline){
  notify('Pesquisa prioritária em andamento · bases locais e fontes externas disponíveis…');
  await new Promise(resolve=>setTimeout(resolve,1500));
  data=await R.jojoAccount('community_rc5_mass_cards_detail',{id,priority_job:data.scan.job});
 }
 return data;
};
const stateText=s=>({done:'Pesquisa prioritária concluída',working:'Pesquisa ainda em execução',busy:'Outra pesquisa em andamento',expired:'Consulta expirada',error:'Erro na consulta prioritária',changed:'Card alterado; repita a consulta',queued:'Robô ocupado: show priorizado na próxima rodada de notas',paused:'Robô de notas pausado',missing_event:'Evento não cadastrado',missing_card:'Sem card cadastrado',not_realized:'Evento ainda não realizado',index_missing:'Índice local indisponível',ambiguous_event:'Evento duplicado: revisão necessária'}[s]||'Consulta sem confirmação do servidor');
const manualLinks=(event,label,kind)=>{const d=document.createElement('details'),t=document.createElement('summary');t.textContent='Pesquisa manual alternativa (Google)';d.append(t,linkGroup(event,label,kind));return d;};
const proposalText=p=>['won','cage'].filter(k=>Number.isFinite(p?.fields?.[k]?.value)).map(k=>k.toUpperCase()+' '+p.fields[k].value+' · '+(p.fields[k].state==='snapshot_review'?'divergência de snapshots':'candidata')).join(' | ');
const evidenceBox=p=>{const d=document.createElement('details'),h=document.createElement('summary');h.textContent='Evidências locais · não publicadas';d.append(h);for(const ev of p?.evidence||[]){const a=document.createElement('p');a.textContent=[ev.source,Number.isFinite(ev.won)?'WON '+ev.won:'',Number.isFinite(ev.cage)?'CAGEMATCH '+ev.cage:'',ev.rating_type==='unknown'?'tipo não confirmado: '+ev.rating_raw:'',ev.observed_at?'observado '+ev.observed_at:'data da coleta não registrada'].filter(Boolean).join(' · ');try{const u=new URL(ev.reference||ev.source_url);if(u.protocol==='https:'){const link=document.createElement('a');link.href=u.href;link.target='_blank';link.rel='noopener noreferrer';link.textContent=' · Fonte ↗';a.append(link)}}catch{}d.append(a)}return d;};
// Existing registered fights only. Search and confirmation do not create a card or a video link.
export function openWebNotes(R,event,match,{watchId,matchId,onSaved=()=>{}}={}){
 if(!R.jojoIsAdmin())return;
 const session=R.jojoMemberSession?.token,E=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
 const d=E('dialog','jc-dialog'),body=E('div','jc-body');d.append(body);document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});
 const valid=()=>d.open&&session===R.jojoMemberSession?.token&&R.jojoIsAdmin();
 const button=(label,fn)=>{const b=E('button','act secondary',label);b.type='button';b.onclick=fn;return b;};
 const field=(label,type,value)=>{const l=E('label','jc-field',label),n=E('input');n.type=type;n.value=value??'';l.append(n);body.append(l);return n;};
 body.append(E('h2','','Notas desta luta'),E('p','',match.label),E('p','jc-note',event.title+' · '+event.date));
 const stars=field('WON · estrelas','number',match.stars??match.external?.stars),source=field('Referência WON HTTPS','url',match.source||match.reference||match.external?.source),cage=field('CAGEMATCH · 0–10','number',match.cage??match.external?.cage),cageSource=field('Referência exata CAGEMATCH','url',match.cageSource||match.external?.cageSource);stars.step='any';cage.step='.01';cage.min=0;cage.max=10;
 const jojo=E('p','jc-note','JOJO · consultando comunidade…'),status=E('p','jc-note'),links=E('div','jl32-actions');status.setAttribute('role','status');
 const p={event_id:event.id,date:event.date,company:event.company,title:event.title,label:match.label,...(watchId?{watch_id:watchId}:{match_id:matchId})};
 const link=(label,url)=>{try{const u=new URL(url);if(u.protocol!=='https:')return;const a=E('a','act secondary',label);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';links.append(a);}catch{}};
 const search=button('↻ Buscar e preencher notas agora',async()=>{if(!valid()||search.disabled)return;search.disabled=true;status.textContent='Buscando notas agora, sem esperar os robôs…';try{const scan=await refreshLocal(R,event.id,'',msg=>{if(valid())status.textContent=msg;},'matches',matchId?{priority_match:matchId}:{});const d=await R.jojoAccount('community_rc5_web_card_list',{id:event.id});if(!valid())return;const rows=d.rows||[],m=rows.find(x=>x.id===matchId)||(!matchId&&rows.filter(x=>x.label===match.label).length===1?rows.find(x=>x.label===match.label):null);if(!m||!matchIdentity(m.label,event)||rows.filter(x=>matchIdentity(x.label,event)===matchIdentity(m.label,event)).length!==1){status.textContent='Identidade ausente ou repetida: revise manualmente.';return;}const v=m.local||{};if(stars.value===''&&Number.isFinite(v.stars)&&v.source){stars.value=v.stars;source.value=v.source;}if(cage.value===''&&Number.isFinite(v.cage)&&v.cageSource){cage.value=v.cage;cageSource.value=v.cageSource;}const proposal=(scan.notes||[]).find(x=>x.match_id===m.id);let provisional=0;for(const [key,input,refInput] of [['won',stars,source],['cage',cage,cageSource]]){if(input.value!==''||proposal?.fields?.[key]?.state!=='candidate_review')continue;const value=proposal.fields[key].value;if(!Number.isFinite(value))continue;const refs=new Set();for(const ev of proposal.evidence||[]){if(ev.source!=='cache'||ev.event_confirmed!==true||ev[key]!==value)continue;try{const u=new URL(ev.reference);if(u.protocol==='https:'&&['www.cagematch.net','cagematch.net'].includes(u.hostname)&&!u.username&&!u.password&&u.searchParams.get('id')==='111'&&/^\d+$/.test(u.searchParams.get('nr')||''))refs.add('https://www.cagematch.net/?id=111&nr='+u.searchParams.get('nr'));}catch{}}if(refs.size===1){input.value=value;refInput.value=[...refs][0];provisional++;}}status.textContent=(provisional?`${provisional} valor(es) provisório(s) preenchido(s); confira a referência antes de salvar. `:'')+stateText(scan.scan?.state)+(proposalText(proposal)?' · '+proposalText(proposal)+' (revisão de fonte)':'')+' · '+(scan.scan?.message||'')+'. Notas verificadas são vinculadas automaticamente; fontes pendentes não são salvas.';if(proposal){links.querySelector('.mass14-evidence')?.remove();const ev=evidenceBox(proposal);ev.className='mass14-evidence';links.append(ev);}R.jcRefreshSummaries?.(true);}catch(e){if(valid())status.textContent=e.message;}finally{search.disabled=false;}});
 const save=button('Confirmar e salvar notas',async()=>{if(!valid()||save.disabled)return;if(!confirm('Confirma as notas, a data e as referências desta luta?'))return;save.disabled=true;try{const v={...p,verified:true,stars:stars.value===''?null:Number(stars.value),source:source.value,cage:cage.value===''?null:Number(cage.value),cageSource:cageSource.value};const res=await R.jojoAccount('community_rc5_web_notes_save',v);if(!valid())return;if(!res.saved)throw Error('Salvamento não confirmado.');d.close();R.jcRefreshSummaries?.(true);await onSaved(res.rating);}catch(e){if(valid())status.textContent=e.message;}finally{save.disabled=false;}});
 jojo.textContent=match.rating&&Number.isFinite(match.rating.average)&&match.rating.count?'JOJO · '+Number(match.rating.average/2).toLocaleString('pt-BR')+'★ · '+match.rating.count+' voto(s)':'Avaliações JOJO preservadas; veja os votos no card.';links.append(manualLinks(event,match.label,'notes'));body.append(jojo,search,links,status,ratingImportBox({event,label:match.label,stars,source,cage,cageSource,status,valid}),save,button('Fechar',()=>d.close()));d.showModal();
}

// Same authorized index search for event overview; never substitute match averages.
export function bindShowSearch(R,event,score,reference,status){
 const box=document.createElement('div'),b=document.createElement('button');b.type='button';b.className='act secondary';b.textContent='↻ Buscar e preencher nota geral';
 b.onclick=async()=>{if(!R.jojoIsAdmin()||b.disabled)return;b.disabled=true;status.textContent='Consultando notas do show agora…';try{const scan=await refreshLocal(R,event.id,reference.value,msg=>{if(b.isConnected)status.textContent=msg;},'show');const d=await R.jojoAccount('community_sync1928_event_cage_get',{id:event.id});if(!b.isConnected)return;const candidate=scan.scan?.candidate_show,v=candidate||d.rating;if(v&&Number.isFinite(v.score)&&v.reference){if(candidate||score.value==='')score.value=v.score;if(candidate||!reference.value)reference.value=v.reference;status.textContent=(candidate?'Nota encontrada no índice web · confira antes de salvar.':'Nota geral da base carregada.')+' '+(scan.scan?.message||'');R.jcRefreshSummaries?.(true);}else status.textContent=stateText(scan.scan?.state)+' · '+(scan.scan?.message||'Sem nota geral disponível.')+' · Não usamos média das lutas.';}catch(e){if(b.isConnected)status.textContent=e.message;}finally{b.disabled=false;}};box.append(b,ratingImportBox({event,kind:'show',cage:score,cageSource:reference,status,valid:()=>box.isConnected&&R.jojoIsAdmin()}),manualLinks(event,'','show'));return box;
}

// Each request is bounded to one registered match; user confirms all found new values.
export async function searchCardNotes(R,id,host,valid,onSaved,reference=''){
 const E=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;return n;};
 const status=E('p','Buscando avaliações deste show agora · sem fila dos robôs…','jc-note');host.replaceChildren(status);
 const scan=await refreshLocal(R,id,reference,msg=>{if(valid())status.textContent=msg;});if(!valid())return;
 const data=await R.jojoAccount('community_rc5_web_card_list',{id});if(!valid())return;
 const rows=data.rows||[],event=data.event,list=E('ol');const proposals=scan.notes||[];let won=0,cage=0,proposed=0;
 for(const m of rows){const key=matchIdentity(m.label,event),repeated=!key||rows.filter(x=>matchIdentity(x.label,event)===key).length!==1,v=repeated?{}:(m.local||{});if(Number.isFinite(v.stars))won++;if(Number.isFinite(v.cage))cage++;const li=E('li',m.label+' · WON '+(Number.isFinite(v.stars)?v.stars+'★':'—')+' · CAGEMATCH '+(Number.isFinite(v.cage)?v.cage+'/10':'—')+(repeated?' · participantes repetidos: revisão manual':''));const proposal=proposals.find(x=>x.match_id===m.id);if(proposal&&!repeated&&proposalText(proposal)){proposed++;li.append(E('p','Evidência encontrada: '+proposalText(proposal)+' · valores pendentes não são gravados','jc-note'),evidenceBox(proposal));}li.append(manualLinks(event,m.label,'notes'));const b=E('button','Conferir / salvar manualmente','act secondary');b.type='button';b.onclick=()=>openWebNotes(R,event,{...m,...v},{matchId:m.id,onSaved});li.append(b);list.append(li);}
 const x=scan.scan||{};status.textContent=rows.length?`${stateText(x.state)} · ${rows.length} lutas · ${won} WON · ${cage} CAGEMATCH disponíveis na base oficial · ${x.linked_won||0} novas WON vinculadas · ${x.linked_cage||0} novas CAGEMATCH vinculadas · ${proposed} lutas com evidências · ${x.http_calls??0} consultas externas (${x.tavily_calls??0} de pesquisa web) · 0 Serper · ${x.message||''}`:'Sem lutas cadastradas. Busque o card primeiro.';
 const checks=x.matches||[];
 if(checks.length){
  const detail=E('details'),header=E('summary',checks.length+' lutas consultadas'),list=E('ul');
  detail.append(header,list);
  for(const row of checks){
   const item=E('li',row.label+' · '+Object.entries(row.fields).map(([key,f])=>
    key.toUpperCase()+' '+({available:'disponível',unavailable:'sem evidência',conflict:'em revisão'}[f.state]||f.state)).join(' · '));
   list.append(item);
   for(const source of [...new Set(Object.values(row.fields).flatMap(f=>f.references||[]))]){
    try{
     const url=new URL(source);if(url.protocol!=='https:'||url.username||url.password)continue;
     const link=E('a',' Fonte ↗');link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';item.append(link);
    }catch{}
   }
  }
  host.append(detail);
 }
 if(['working','busy','expired','error','changed'].includes(x.state)){const retry=E('button','↻ Consultar novamente','act secondary');retry.type='button';retry.onclick=()=>searchCardNotes(R,id,host,valid,onSaved,reference).catch(e=>{status.textContent=e.message;});host.append(retry);}
 if((x.linked_won||0)+(x.linked_cage||0)+(x.linked_show||0)>0){R.jcRefreshSummaries?.(true);const reload=E('button','Atualizar card com as notas salvas','act secondary');reload.type='button';reload.onclick=onSaved;host.append(reload);}
 const batch=E('section','','jc-panel');batch.append(E('h3','Confirmar notas encontradas em lote'));host.append(batch);
 try{
  const preview=await R.jojoAccount('community_rc5_mass_cards_batch_preview',{id});if(!valid())return;
  if(!preview.rows?.length){batch.append(E('p','Nenhuma nota adicional elegível para confirmação em lote.','jc-note'));}
  else{
   batch.append(E('p',`${preview.rows.length} avaliações propostas · confira evento, valores e fontes. Dados de bases locais são snapshots, não consulta atual ao CAGEMATCH.`,'jc-note'));
   const selected=[];const all=E('button','Selecionar todas','act secondary');all.type='button';batch.append(all);
   for(const row of preview.rows){const line=E('label','','jc-field'),c=E('input');c.type='checkbox';c.checked=true;selected.push({c,row});line.append(c,document.createTextNode(` ${row.label} · ${row.type.toUpperCase()} ${row.value} · ${row.source} · ${row.observed_at||'data de coleta não registrada'} `));const a=E('a','Fonte ↗');a.href=row.reference;a.target='_blank';a.rel='noopener noreferrer';line.append(a);batch.append(line);}
   all.onclick=()=>selected.forEach(x=>x.c.checked=true);
   const auth=E('label','','jc-field'),check=E('input');check.type='checkbox';auth.append(check,document.createTextNode(' Conferi o evento, os valores selecionados e a permissão para reutilizar as fontes.'));batch.append(auth);
   const save=E('button','Confirmar e salvar todas as selecionadas','act primary');save.type='button';batch.append(save);
   save.onclick=async()=>{if(!valid()||save.disabled)return;const chosen=selected.filter(x=>x.c.checked).map(x=>({match_id:x.row.match_id,type:x.row.type}));if(!preview.preview_token){status.textContent='Atualização da Oracle pendente. Atualize o site após instalar o Hotfix 1.7.';return;}if(!check.checked||!chosen.length){status.textContent='Selecione as notas e confirme as fontes.';return;}save.disabled=true;try{const result=await R.jojoAccount('community_rc5_mass_cards_batch_approve',{id,preview_token:preview.preview_token,selected:chosen,verified:true,authorized:true});if(!valid())return;status.textContent=`Salvas: ${result.won||0} WON e ${result.cage||0} CAGEMATCH (snapshots confirmados).`;R.jcRefreshSummaries?.(true);await onSaved();}catch(e){if(valid())status.textContent=e.message;}finally{save.disabled=false;}};
  }
 }catch(e){if(valid())batch.append(E('p',e.message,'jc-note'));}
 host.append(list,manualLinks(event,'','notes'));mountCardCapture(R,host,event,rows,{valid,onSaved});
}
