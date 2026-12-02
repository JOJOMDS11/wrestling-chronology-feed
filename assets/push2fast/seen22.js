// Personal explicit watched status; never fabricates elapsed watch time.
export function seenButton(R,event_id,match_id='',initial=null){
 const b=document.createElement('button');b.type='button';b.className='act secondary mega22-seen';
 const session=R.jojoMemberSession?.token;let value=initial;
 const valid=()=>b.isConnected&&session===R.jojoMemberSession?.token;
 const paint=()=>{b.textContent=value===true?'✓ Já assisti':'Já assisti';b.setAttribute('aria-pressed',String(value===true));b.disabled=value===null||!session;};
 const call=extra=>R.jojoAccount('community_mega21_seen',{event_id,match_id,...extra});
 paint();
 if(initial===null&&session)Promise.resolve().then(()=>call({})).then(d=>{if(valid()){value=d.watched;paint();}}).catch(e=>{if(valid()){b.textContent='Já assisti · indisponível';b.title=e.message;}});
 b.onclick=async()=>{if(!valid()||value===null)return;b.disabled=true;try{const d=await call({enabled:!value});if(valid()){value=d.watched;b.title='Marcação salva na conta';paint();}}catch(e){if(valid()){b.title=e.message;alert('Não foi possível salvar: '+e.message);paint();}}};
 return b;
}
export function mountShowSeen(R,r){
 document.getElementById('mega22ShowSeen')?.remove();
 const anchor=R.$('jc1927Share')||R.$('jc1916CreateShow');if(!anchor||!R.jojoMemberSession?.token)return;
 const b=seenButton(R,R.watchId(r));b.id='mega22ShowSeen';b.style.cssText='width:100%;min-height:34px;margin-top:4px';anchor.after(b);
}
