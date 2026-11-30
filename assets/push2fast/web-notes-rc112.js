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
 const google=()=>link('Conferir Google ↗','https://www.google.com/search?q='+encodeURIComponent([event.title,event.date,match.label,'WON rating CAGEMATCH'].join(' ')));
 const search=button('🔎 Buscar notas na Web',async()=>{if(!valid()||search.disabled)return;search.disabled=true;status.textContent='Buscando notas no Google…';links.replaceChildren();try{
  const res=await R.jojoAccount('community_rc5_web_notes',p);if(!valid())return;const j=res.community||{},w=res.web||{},l=res.local||{},v=w.state==='found'?{...l,...w,source:Number.isFinite(w.stars)?w.source:l.source}:l;
  jojo.textContent=j.state==='available'?(j.count?'JOJO · '+Number(j.average/2).toLocaleString('pt-BR')+'★ · '+j.count+' voto(s)':'JOJO · sem votos'):'JOJO · identidade não confirmada';
  if(Number.isFinite(v.stars)&&v.source){stars.value=v.stars;source.value=v.source;link('Fonte WON ↗',v.source);}
  if(Number.isFinite(v.cage)&&v.cageSource){cage.value=v.cage;cageSource.value=v.cageSource;link('Fonte CAGEMATCH ↗',v.cageSource);}
  for(const u of w.choices||[])link('Conferir candidato ↗',u);
  status.textContent=(w.state==='found'?'Preenchido: '+[Number.isFinite(v.stars)?'WON '+v.stars+'★':'',Number.isFinite(v.cage)?'CAGEMATCH '+v.cage+'/10':''].filter(Boolean).join(' · ')+'. Confira e salve.':w.message||'Nenhuma nota inequívoca encontrada. Confira data, fontes ou preencha manualmente.')+(w.cageSearchMessage?' CAGEMATCH: '+w.cageSearchMessage:'');
  if(w.snippet)status.title=w.snippet;
 }catch(e){if(valid())status.textContent=e.message;}finally{if(valid()){google();search.disabled=false;}}});
 const save=button('Confirmar e salvar notas',async()=>{if(!valid()||save.disabled)return;if(!confirm('Confirma as notas, a data e as referências desta luta?'))return;save.disabled=true;try{const v={...p,verified:true,stars:stars.value===''?null:Number(stars.value),source:source.value,cage:cage.value===''?null:Number(cage.value),cageSource:cageSource.value};const res=await R.jojoAccount('community_rc5_web_notes_save',v);if(!valid())return;if(!res.saved)throw Error('Salvamento não confirmado.');d.close();R.jcRefreshSummaries?.(true);await onSaved(res.rating);}catch(e){if(valid())status.textContent=e.message;}finally{save.disabled=false;}});
 body.append(jojo,search,links,status,save,button('Fechar',()=>d.close()));google();d.showModal();search.click();
}

// Same authorized index search for event overview; never substitute match averages.
export function bindShowSearch(R,event,score,reference,status){
 const b=document.createElement('button');b.type='button';b.className='act secondary';b.textContent='🔎 Buscar nota geral CAGEMATCH na Web';
 b.onclick=async()=>{if(b.disabled||!R.jojoIsAdmin())return;b.disabled=true;status.textContent='Buscando nota geral do show…';try{
  const r=await R.jojoAccount('community_rc5_web_show_notes',{id:event.id,reference:reference.value.trim()});
  if(!b.isConnected)return;
  if(r.state==='found'&&Number.isFinite(r.score)&&r.reference){score.value=r.score;reference.value=r.reference;status.textContent='Nota geral '+r.score+'/10 preenchida. Confira a referência e confirme o salvamento.';}
  else {if(r.state==='reference_only'&&r.reference)reference.value=r.reference;status.textContent=r.message||(r.state==='ambiguous'?'Referências ou notas divergentes. Revise manualmente.':'Nota geral não exibida no índice. Nenhuma nota inventada.');}
 }catch(e){if(b.isConnected)status.textContent=e.message;}finally{b.disabled=false;}};return b;
}

// Each request is bounded to one registered match; user confirms all found new values.
export async function searchCardNotes(R,id,host,valid,onSaved){
 const E=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;return n;};
 const status=E('p','Carregando lutas cadastradas…','jc-note'),list=E('ol'),stop=E('button','Parar busca','act secondary');stop.type='button';let halted=false;stop.onclick=()=>{halted=true;stop.disabled=true;};host.replaceChildren(status,stop,list);
 const data=await R.jojoAccount('community_rc5_web_card_list',{id});if(!valid())return;
 const rows=data.rows||[],event=data.event,changes=[];let done=0,won=0,cage=0,blocked=false;
 if(!rows.length){status.textContent='Sem lutas cadastradas. Use Buscar card primeiro.';stop.disabled=true;return;}
 const slots=rows.map(m=>{const li=E('li',m.label+' · aguardando');list.append(li);return li;});
 for(const [i,m] of rows.entries()){
  if(halted||!valid())break;
  status.textContent=`Buscando ${i+1}/${rows.length} · ${m.label}`;
  const li=slots[i];let d;
  try{d=await R.jojoAccount('community_rc5_web_card_one',{id,match_id:m.id});}
  catch(e){d={local:m.local||{},web:{state:'unavailable',message:e.message}};}
  if(!valid())return;
  const l=d.local||{},w=d.web||{},j=d.community||{},v={...l},patch={};
  if(w.state==='found')for(const [k,ref] of [['stars','source'],['cage','cageSource']])if(!Number.isFinite(l[k])&&Number.isFinite(w[k])&&w[ref]){patch[k]=w[k];patch[ref]=w[ref];v[k]=w[k];v[ref]=w[ref];}
  if(Number.isFinite(v.stars))won++;if(Number.isFinite(v.cage))cage++;
  const message=w.message||w.cageSearchMessage||((w.state==='ambiguous'||w.state==='date_mismatch')?'Revisão necessária':'');
  li.textContent=m.label+' · WON '+(Number.isFinite(v.stars)?v.stars+'★':'—')+' · CAGEMATCH '+(Number.isFinite(v.cage)?v.cage+'/10':'—')+' · JOJO '+(j.state==='available'?(j.count?Number(j.average/2).toLocaleString('pt-BR')+'★ ('+j.count+' votos)':'sem votos'):'—')+(message?' · '+message:'');
  for(const [k,ref] of [['WON','source'],['CAGEMATCH','cageSource']]){try{const u=new URL(v[ref]);if(u.protocol!=='https:')continue;const a=E('a',' '+k+' ↗');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';li.append(a);}catch{}}
  if(Object.keys(patch).length){const check=E('input');check.type='checkbox';check.checked=true;check.setAttribute('aria-label','Salvar novas notas de '+m.label);li.prepend(check);changes.push({check,payload:{id,event_id:id,date:event.date,company:event.company,title:event.title,label:m.label,match_id:m.id,verified:true,...patch}});}
  done++;
  if(/Limite diário|Serper HTTP|Serper não configurado|pesquisa Google indisponível/i.test(message)){blocked=true;break;}
 }
 stop.disabled=true;status.textContent=`${done}/${rows.length} lutas consultadas · ${won} WON · ${cage} CAGEMATCH · ${changes.length} com novas notas`+(blocked?' · Cota ou fonte indisponível, restantes não consultadas.':halted?' · Busca interrompida.':' · Confira antes de salvar.');
 if(changes.length){const save=E('button','Confirmar e salvar notas selecionadas','act primary');save.type='button';host.append(save);save.onclick=async()=>{if(save.disabled||!valid())return;const chosen=changes.filter(x=>x.check.checked);if(!chosen.length||!confirm('Confirma as notas e referências de '+chosen.length+' lutas?'))return;save.disabled=true;let n=0;for(const x of chosen){if(!valid())return;try{const r=await R.jojoAccount('community_rc5_web_notes_save',x.payload);if(!r.saved)throw Error('Salvamento não confirmado.');x.check.checked=false;x.check.disabled=true;n++;}catch(e){status.textContent=`${n}/${chosen.length} salvas. Falha: ${e.message}`;save.disabled=false;return;}}status.textContent=n+' lutas salvas. Notas anteriores e avaliações JOJO preservadas.';R.jcRefreshSummaries?.(true);try{await onSaved();}catch(e){status.textContent+=' · Não foi possível atualizar a tela: '+e.message;const refresh=E('button','Tentar atualizar card','act secondary');refresh.onclick=onSaved;host.append(refresh);}save.disabled=false;};}
}
