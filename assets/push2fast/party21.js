function E(tag,text='',cls=''){
  const n=document.createElement(tag);n.textContent=text;n.className=cls;return n;
}
function B(label,fn,cls=''){
  const n=E('button',label,'act secondary '+cls);n.type='button';n.onclick=fn;return n;
}
function liveNow(data){
  if(!data?.active)return [];
  const now=Number(data.serverTime||0);
  return (Array.isArray(data.current)?data.current:[])
    .filter(event=>event&&!event.test&&!event.manualOff195&&
      Number(event.start)<=now&&Number(event.end)>now);
}
function nextBroadcast(data){
  const now=Number(data?.serverTime||0);
  return (Array.isArray(data?.windows)?data.windows:[])
    .filter(event=>event&&!event.test&&!event.manualOff195&&Number(event.start)>now)
    .sort((a,b)=>Number(a.start)-Number(b.start))[0]||null;
}
function inviteUrl(event){
  const url=new URL(window.location.href);
  url.searchParams.set('jojo_live_party',String(event.id));
  url.hash='jojoLivePanel';
  return url.href;
}
async function copyInvite(event,status){
  const url=inviteUrl(event);
  try{
    if(navigator.clipboard?.writeText){
      await navigator.clipboard.writeText(url);
      status.textContent='Convite copiado. Envie o link para quem vai assistir com você.';
    }else{
      throw new Error('clipboard indisponível');
    }
  }catch(_){
    status.textContent='Copie o link abaixo e compartilhe:';
    let input=status.parentElement?.querySelector('[data-live-party-link]');
    if(!input){
      input=E('input');input.type='url';input.readOnly=true;
      input.setAttribute('data-live-party-link','');
      input.setAttribute('aria-label','Link de convite da Watch Party');
      status.after(input);
    }
    input.value=url;input.focus();input.select();
  }
}
function focusBroadcast(R){
  R.jojoLiveSwitch(true);
  const target=R.$('jojoLiveScreen')||R.$('jojoLivePanel');
  target?.scrollIntoView({behavior:'smooth',block:'center'});
}

export function createParty21(R){
  let panel=null,flag=null,inviteHandled=false,lastEventId='';
  function publicPanel(){
    if(panel)return;
    panel=E('section','','jojoLivePlayer mega21-party mega21-live-party');
    panel.setAttribute('aria-label','Watch Party da transmissão ao vivo');
    const root=R.$('jojoLivePanel');
    const grid=root?.querySelector('.jojoLiveGrid');
    if(grid)grid.after(panel);
    else root?.querySelector('.jojoLiveHead')?.after(panel);
    flag=E('span','','mega21-party-indicator');
    flag.hidden=true;
    R.$('jojoLiveTab')?.append(flag);
  }
  function render(data){
    publicPanel();
    const live=liveNow(data);
    const current=live[0]||null;
    const requestedId=new URLSearchParams(window.location.search).get('jojo_live_party')||'';
    const requested=requestedId
      ? [...(data?.windows||[]),...(data?.current||[])].find(event=>String(event.id)===requestedId)
      : null;
    const selected=requested||current;
    const scheduled=requested&&!live.some(event=>String(event.id)===requestedId);
    panel.replaceChildren(E('h2','Watch Party · AO VIVO'));
    R.$('jojoLiveTab').dataset.live21=current?'active':'idle';
    flag.hidden=!current&&!requested;
    flag.textContent=current?' · Watch Party':requested?' · Convite Watch Party':'';
    if(!selected){
      panel.append(
        E('p','A Watch Party usa a transmissão pública desta aba. Ela fica disponível quando um evento entrar ao vivo.'),
        E('small','O chat compartilhado continua ao lado do player, sem criar uma sala separada.')
      );
      return;
    }
    const card=E('div','','mega21-party-row');
    card.append(
      E('strong',selected.title||'Transmissão JOJO Live'),
      E('small',scheduled
        ? 'Convite recebido · aguardando o início da transmissão'
        : 'Transmissão em andamento · mesmo player e chat da aba AO VIVO')
    );
    panel.append(card);
    const status=E('p',scheduled
      ? 'O link já está preparado. A opção de assistir será liberada quando este evento entrar no ar.'
      : 'Todos acompanham o sinal ao vivo neste player. O atraso pode variar conforme a rede e o provedor.','jc-note');
    status.setAttribute('role','status');
    panel.append(status);
    const actions=E('div','','rc5-card-actions');
    if(!scheduled)actions.append(B('▶ Entrar na transmissão',()=>focusBroadcast(R),'primary'));
    actions.append(B('Copiar convite',()=>copyInvite(selected,status),'primary'));
    panel.append(actions);
    if(requestedId&&!inviteHandled){
      inviteHandled=true;
      R.jojoLiveSwitch(true);
      if(requestedId===String(current?.id||'')){
        status.textContent='Você entrou pelo convite. A transmissão e o chat público estão na própria aba AO VIVO.';
      }
      panel.scrollIntoView({behavior:'smooth',block:'center'});
    }
    lastEventId=String(current?.id||selected.id||'');
  }
  function refresh(data){
    render(data||R.jojoLiveRemote||null);
  }
  function admin(){
    if(!R.jojoIsAdmin())return;
    const data=R.jojoLiveRemote||null;
    const current=liveNow(data)[0]||null;
    const selected=current||nextBroadcast(data);
    const dialog=E('dialog','','jc-dialog mega21-party-dialog');
    const body=E('div','','jc-body');
    const title=E('h2','Watch Party da transmissão AO VIVO');
    const intro=E('p','Compartilhe a transmissão que já está na aba AO VIVO. O convite abre o mesmo player e o chat público; não cria uma sala na aba SALAS nem abre uma gravação separada.','jc-note');
    const event=E('strong',selected?.title||'Nenhuma transmissão ativa ou agendada');
    const state=E('p',current
      ? 'AO VIVO agora'
      : selected?'Agendada · o link poderá ser usado quando a transmissão começar'
      :'Aguardando evento na programação.','jc-note');
    state.setAttribute('role','status');
    const link=E('input');
    link.type='url';link.readOnly=true;link.setAttribute('aria-label','Link de convite');
    const actions=E('div','','rc5-card-actions');
    const share=B('Copiar convite',async()=>{
      if(!selected)return;
      link.value=inviteUrl(selected);
      await copyInvite(selected,state);
      if(!state.textContent.includes('copiado')){link.hidden=false;link.focus();link.select();}
    },'primary');
    share.disabled=!selected;
    const open=B('Abrir aba AO VIVO',()=>{dialog.close();focusBroadcast(R);},'primary');
    const close=B('Fechar',()=>dialog.close());
    actions.append(share,open,close);
    body.append(title,intro,event,state,link,actions);
    dialog.append(body);document.body.append(dialog);
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    dialog.showModal();
    if(selected){link.value=inviteUrl(selected);link.hidden=true;}
  }
  return {refresh,admin};
}
