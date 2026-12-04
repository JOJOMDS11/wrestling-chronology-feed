function E(tag,text='',cls=''){
  const n=document.createElement(tag);n.textContent=text;n.className=cls;return n;
}
function B(label,fn){
  const n=E('button',label,'act secondary');n.type='button';n.onclick=fn;return n;
}
function safeUrl(raw){
  try{
    const url=new URL(raw);
    return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&!url.search&&!url.hash&&
      ['archive.org','www.archive.org'].includes(url.hostname)&&
      /^\/download\/.+\.(mp4|m4v|webm|ogv)$/i.test(url.pathname)?url.href:'';
  }catch{return '';}
}
const allowed=video=>Number.isFinite(video.duration)&&video.duration>=2&&video.seekable.length>0;
const stamp=seconds=>new Date(seconds*1000).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});

export function createParty21(R){
  const call=(action,data={})=>R.jojoAccount('community_mega21_party_'+action,data);
  let panel,flag,generation=0;
  function publicPanel(){
    if(panel)return;
    panel=E('section','','jojoLivePlayer mega21-party');
    panel.setAttribute('aria-label','Watch Party');
    const screen=R.$('jojoLivePanel');
    screen.querySelector('.jojoLiveHead').after(panel);
    flag=E('span','','mega21-party-indicator');flag.hidden=true;
    R.$('jojoLiveTab').append(flag);
  }
  async function refresh(live){
    publicPanel();
    const epoch=++generation,token=R.jojoMemberSession?.token;
    // Leave the existing live state and player independent from Watch Party.
    const red=Boolean(live?.active&&live.current?.some(x=>!x.test&&!x.manualOff195&&x.start<=live.serverTime&&x.end>live.serverTime));
    R.$('jojoLiveTab').dataset.live21=red?'active':'idle';
    try{
      const d=await call('list');
      if(token!==R.jojoMemberSession?.token||generation!==epoch)return;
      const rows=(d.rows||[]).filter(x=>x.state!=='ended');
      const active=rows.some(x=>['paused','playing'].includes(x.state));
      flag.hidden=!active;
      flag.textContent=active?' · Watch Party':'';
      panel.replaceChildren(E('h2','Watch Party'));
      if(!rows.length)panel.append(E('p','Nenhuma sessão agendada.'));
      for(const p of rows){
        const row=E('div','','mega21-party-row');
        row.append(E('strong',p.title),E('small',p.state==='scheduled'?'Agendada · '+stamp(p.starts):'Sessão em andamento'));
        if(p.state!=='scheduled')row.append(B('Entrar na Watch Party',()=>open(p)));
        panel.append(row);
      }
    }catch(error){
      if(generation===epoch){flag.hidden=true;panel.replaceChildren(E('h2','Watch Party'),E('p','Agenda indisponível: '+error.message));}
    }
  }

  function open(initial){
    const d=E('dialog','','jc-dialog mega21-party-dialog'),body=E('div','','jc-body');
    const title=E('h2',initial.title),state=E('p','Conectando…','jc-note');
    state.setAttribute('role','status');
    const video=E('video');video.preload='metadata';video.playsInline=true;
    let timer,live=true,consent=false,url='',applying=false,latest=null,anchor=0;
    const join=B('Entrar e sincronizar com o host',()=>{
      consent=true;
      if(latest)apply(latest,anchor,true);
      join.hidden=true;
      syncButton.hidden=false;
    });
    const syncButton=B('↻ Sincronizar com o host',()=>{
      if(!latest){state.textContent='Aguardando a posição do host…';return;}
      consent=true;
      apply(latest,anchor,true);
      state.textContent='Posição sincronizada com o host.';
      syncButton.hidden=false;
    });
    syncButton.hidden=true;
    const volume=E('input');volume.type='range';volume.min='0';volume.max='1';volume.step='.05';
    volume.value='1';volume.setAttribute('aria-label','Volume');volume.oninput=()=>{video.volume=Number(volume.value)};
    const controls=E('div','','rc5-card-actions');
    controls.append(join,syncButton,volume,B('Sair',()=>d.close()));
    const chatWrap=E('section','','mega21-party-chat');
    chatWrap.append(E('h3','Chat compartilhado com JOJO Live'));
    const sharedChat=R.$('jojoLiveChatBody');
    const originalChatParent=sharedChat?.parentNode||null;
    const originalChatNext=sharedChat?.nextSibling||null;
    if(sharedChat){chatWrap.append(sharedChat);}else{chatWrap.append(E('p','Abra a aba Ao Vivo para carregar o chat da comunidade.'));}
    body.append(title,state,video,controls,chatWrap);
    d.append(body);document.body.append(d);
    d.addEventListener('close',()=>{
      live=false;clearTimeout(timer);video.pause();video.removeAttribute('src');video.load();
      if(sharedChat&&originalChatParent){
        if(originalChatNext&&originalChatNext.parentNode===originalChatParent)originalChatParent.insertBefore(sharedChat,originalChatNext);
        else originalChatParent.append(sharedChat);
      }
      d.remove();
    },{once:true});
    d.showModal();
    video.addEventListener('error',()=>{state.textContent='A gravação não abriu neste navegador.';join.hidden=false;});
    video.addEventListener('loadedmetadata',()=>{if(latest)apply(latest,anchor);});
    function apply(p,sampled,force=false){
      if(!live)return;
      title.textContent=p.title;
      if(p.state==='ended'){
        state.textContent='Watch Party encerrada.';
        join.hidden=true;syncButton.hidden=true;video.pause();return;
      }
      const next=safeUrl(p.url);
      if(next!==url){video.pause();url=next;if(url)video.src=url;}
      if(!next){
        state.textContent=p.state==='scheduled'?'Agendada · '+stamp(p.starts):'Fonte indisponível.';
        return;
      }
      state.textContent=p.state==='playing'?'Sessão em andamento':'Pausada pela administração';
      if(!video.readyState)return;
      if(!allowed(video)){
        state.textContent='Esta mídia não disponibiliza avanço sincronizado para o navegador.';
        join.hidden=true;syncButton.hidden=true;video.pause();return;
      }
      const elapsed=p.state==='playing'?Math.max(0,(performance.now()-sampled)/1000):0;
      const target=Math.min(video.duration-.15,p.position+elapsed);
      if(!video.seeking&&(force||Math.abs(video.currentTime-target)>(p.state==='playing'?1.6:.3)))video.currentTime=target;
      if(p.state!=='playing'){video.pause();return;}
      if(consent&&video.paused&&!applying){
        applying=true;
        video.play().then(()=>{join.hidden=true;}).catch(()=>{
          consent=false;join.hidden=false;state.textContent='O navegador aguarda seu clique para reproduzir.';
        }).finally(()=>{applying=false;});
      }
    }
    async function poll(){
      if(!live)return;
      try{
        const sent=performance.now(),out=await call('get',{id:initial.id});
        if(!live)return;
        latest=out.party;anchor=(sent+performance.now())/2;
        apply(latest,anchor);
        if(latest.state==='ended')return;
      }catch(error){if(live){video.pause();state.textContent='Sincronização temporariamente indisponível.'}}
      if(live)timer=setTimeout(poll,document.hidden?6000:3000);
    }
    poll();
  }

  function admin(){
    if(!R.jojoIsAdmin())return;
    const dialog=E('dialog','','jc-dialog mega21-party-dialog'),form=E('form','','jc-body');
    const title=E('input'),source=E('input'),cover=E('input'),starts=E('input'),sourceId=E('input');
    starts.type='datetime-local';source.type='url';cover.type='url';
    title.required=true;title.maxLength=150;source.required=true;
    const rights=E('input');rights.type='checkbox';rights.required=true;
    const status=E('p','','jc-note');status.setAttribute('role','status');
    const listing=E('div');const video=E('video');video.controls=true;video.playsInline=true;video.preload='metadata';
    const save=E('button','Salvar Watch Party','act primary');save.type='submit';save.disabled=true;
    const position=E('input');position.type='number';position.min='0';position.step='any';position.value='0';position.setAttribute('aria-label','Posição em segundos');
    let edited=null,verified=null;
    form.append(E('h2','Gerenciar Watch Party'),listing);
    const fields=[['Título',title],['Gravação direta HTTPS (Archive)',source],['ID de sala/fonte da Biblioteca (opcional)',sourceId],['Capa (opcional)',cover],['Horário local (opcional)',starts],['Confirmo os direitos de compartilhamento',rights]];
    for(const [name,input] of fields){const label=E('label',name,'jc-field');label.append(input);form.append(label);}
    function setChecking(){
      verified=null;save.disabled=true;
    }
    function preview(){
      setChecking();
      const url=safeUrl(source.value);
      if(url){video.src=url;status.textContent='Aguarde o carregamento e valide o player.';}
      else status.textContent='Informe um MP4/WebM direto e autorizado.';
    }
    const verify=B('Validar play, pausa e avanço',async()=>{
      const url=safeUrl(source.value);
      if(!url||video.src!==url||!allowed(video)){status.textContent='A mídia ainda não oferece duração e avanço verificáveis.';return;}
      try{
        await video.play();video.pause();
        const target=Math.min(video.duration-.2,Math.max(.4,video.duration/3));
        await new Promise((resolve,reject)=>{
          const fail=setTimeout(()=>{video.removeEventListener('seeked',done);reject(Error('Avanço não confirmado.'));},4000);
          function done(){clearTimeout(fail);Math.abs(video.currentTime-target)<.5?resolve():reject(Error('Avanço não confirmado.'));}
          video.addEventListener('seeked',done,{once:true});
          video.currentTime=target;
        });
        verified={url,duration:video.duration};save.disabled=false;
        status.textContent='Reprodução, pausa e avanço confirmados neste navegador.';
      }catch(error){status.textContent=error.message;setChecking();}
    });
    source.oninput=setChecking;
    form.append(B('Abrir preview',preview),verify,video,save,status,
      B('Nova sessão',()=>{edited=null;form.reset();video.removeAttribute('src');video.load();setChecking();}),
      B('Fechar',()=>dialog.close()));
    async function reload(){
      try{
        const data=await call('list');
        if(!dialog.open)return;
        listing.replaceChildren();
        for(const p of data.rows||[]){
          const row=E('div','','mega21-party-row'),text=E('strong',p.title+' · '+p.state);
          const select=B('Editar',()=>{
            edited=p;title.value=p.title;source.value=p.url||'';sourceId.value=p.source_id||'';cover.value=p.cover||'';
            starts.value='';rights.checked=false;preview();
          });
          const change=mode=>B({play:'Iniciar/retomar',pause:'Pausar',seek:'Avançar',end:'Encerrar'}[mode],async()=>{
            try{
              await call('control',{id:p.id,revision:p.revision,mode,position:Number(position.value)});
              status.textContent='Estado da sessão salvo.';await reload();await refresh(R.jojoLiveRemote);
            }catch(error){status.textContent=error.message;await reload();}
          });
          row.append(text,select,change('play'),change('pause'),change('seek'),change('end'));listing.append(row);
        }
        listing.append(position);
      }catch(error){status.textContent=error.message;}
    }
    form.onsubmit=async event=>{
      event.preventDefault();
      if(!verified||verified.url!==safeUrl(source.value))return;
      const start=starts.value?Math.floor(new Date(starts.value).getTime()/1000):Math.floor(Date.now()/1000);
      save.disabled=true;
      try{
        const res=await call('save',{...verified,id:edited?.id,revision:edited?.revision,
          title:title.value,cover:cover.value,source_id:sourceId.value.trim(),starts:start,authorized:rights.checked,tested:true});
        edited=res.party;status.textContent='Watch Party salva.';await reload();await refresh(R.jojoLiveRemote);
      }catch(error){status.textContent=error.message;}finally{save.disabled=false;}
    };
    dialog.append(form);document.body.append(dialog);
    dialog.addEventListener('close',()=>{video.pause();dialog.remove();},{once:true});dialog.showModal();reload();
  }

  return {open,refresh,admin};
}
