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
 const save=button('Confirmar e salvar notas',async()=>{if(!valid()||save.disabled)return;if(!confirm('Confirma as notas, a data e as referências desta luta?'))return;save.disabled=true;try{const v={...p,verified:true,stars:stars.value===''?null:Number(stars.value),source:source.value,cage:cage.value===''?null:Number(cage.value),cageSource:cageSource.value};const res=await R.jojoAccount('community_rc5_web_notes_save',v);if(!valid())return;if(!res.saved)throw Error('Salvamento não confirmado.');d.close();await onSaved(res.rating);}catch(e){if(valid())status.textContent=e.message;}finally{save.disabled=false;}});
 body.append(jojo,search,links,status,save,button('Fechar',()=>d.close()));google();d.showModal();search.click();
}
