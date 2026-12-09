// JOJO Library Admin — PPV catalog and JOJO WATCH event management.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const VENDAS = 'https://jojovendas.vercel.app';
  const root = $('jojoPpvAdminManager');
  const nav = $('jojoPpvAdminNav');
  if (!root || !nav) return;
  const PAGE_SIZE = 5, MEMBER_PAGE_SIZE = 10;
  const EVENT_METADATA_BASE = 'https://raw.githubusercontent.com/JOJOMDS11/wrestling-chronology-feed/main/';
  let eventMetadataCatalogPromise = null;
  let state = { events: [], products: [], grants: [], purchases: [], sessions: [] }, page = 1, editEventId = '', editProductId = '', members = [], memberPage = 1, selectedGrantMember = null, pendingProductEventTitle = '', pendingProductEventSelectId = 'jojoPpvProductEvent';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function token() {
    // account.js writes the authenticated member session to sessionStorage
    // and deliberately removes the localStorage copy. Keep localStorage only
    // as a compatibility fallback for older sessions.
    for (const store of [window.sessionStorage, window.localStorage]) {
      try {
        const s = JSON.parse(store.getItem('jojo_member_session_v2') || 'null');
        if (s && Number(s.expiresAt) > Date.now() && /^jm1_[A-Za-z0-9_-]{43}$/.test(s.token || '')) return s.token;
      } catch (_) {}
    }
    return '';
  }
  async function request(path, options={}) {
    const value=token(); if(!value) throw Error('Sua sessão JOJO Library expirou. Entre novamente.');
    const headers={...(options.headers||{}),Authorization:`Bearer ${value}`};
    if(options.body) headers['Content-Type']='application/json';
    const response=await fetch(`${VENDAS}${path}`,{...options,headers,mode:'cors',cache:'no-store'});
    const data=await response.json().catch(()=>({success:false,message:'Resposta inválida da JOJOVendas.'}));
    if(!response.ok||!data.success) throw Error(data.message||`Erro HTTP ${response.status}`);
    return data;
  }
  function dateTime(v) { if(!v)return '—';const m=String(v).match(/^(\d{4})-(\d{2})-(\d{2})$/);const d=m?new Date(Number(m[1]),Number(m[2])-1,Number(m[3]),12):new Date(v);return Number.isNaN(d.getTime())?'—':(m?d.toLocaleDateString('pt-BR'):d.toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'})); }
  function eventSearchText(e){return [e.title,e.company,e.show_name,e.event_date,e.event_type,e.official_url].join(' ').toLocaleLowerCase('pt-BR');}
  function fillEventSelect(select,searchId,entries,selected=''){
    if(!select)return;const q=($(searchId)?.value||'').trim().toLocaleLowerCase('pt-BR');
    let rows=entries.filter(e=>!q||eventSearchText(e).includes(q));
    const current=entries.find(e=>String(e.event_id)===String(selected));
    if(current&&!rows.some(e=>e.event_id===current.event_id))rows=[current,...rows];
    select.replaceChildren(new Option(rows.length?'Selecione o evento':'Nenhum evento corresponde à pesquisa',''));
    rows.forEach(e=>select.add(new Option(eventScheduleText(e),e.event_id)));
    if(rows.some(e=>String(e.event_id)===String(selected)))select.value=selected;
  }
  function prepareEventSearch(selectId,searchId,entriesFn,after){
    const select=$(selectId);if(!select)return null;let input=$(searchId);
    if(!input){input=document.createElement('input');input.id=searchId;input.type='search';input.className='jojo-ppv-event-search';input.placeholder='Pesquisar por nome, companhia, marca ou data…';input.setAttribute('aria-label',input.placeholder);input.autocomplete='off';input.style.cssText='width:100%;margin:0 0 7px;padding:9px;border:1px solid #665477;border-radius:7px;background:#211b2b;color:#fff';select.parentElement.insertBefore(input,select);}
    const actionId=searchId+'CreateEvent';
    const syncCreateAction=()=>{
      const query=String(input.value||'').trim();
      const matches=query.length>=2&&entriesFn().some(e=>eventSearchText(e).includes(query.toLocaleLowerCase('pt-BR')));
      let action=$(actionId);
      if(['jojoPpvProductEvent','jojoPpvEditEvent'].includes(selectId)&&query.length>=2&&!matches){
        if(!action){action=document.createElement('button');action.type='button';action.id=actionId;action.className='jojo-ppv-create-event-from-search';select.insertAdjacentElement('afterend',action);}
        action.textContent='＋ Cadastrar evento novo: '+query;
        action.onclick=()=>{
          pendingProductEventTitle=query;
          pendingProductEventSelectId=selectId;
          openEventDialog(null);
          $('jojoPpvCompany').value='';
          $('jojoPpvShow').value='';
          $('jojoPpvTitle').value=query;
          $('jojoPpvEventFeedback').textContent='O nome foi preenchido. Informe empresa, show/brand, data e horário de Brasília e salve o evento.';
        };
      }else action?.remove();
    };
    if(input.dataset.bound!=='1'){
      input.dataset.bound='1';
      input.addEventListener('input',()=>{const keep=select.value;fillEventSelect(select,searchId,entriesFn(),keep);after?.();syncCreateAction();});
    }
    syncCreateAction();
    return input;
  }
  function httpsUrl(value){try{const u=new URL(String(value||''));return u.protocol==='https:'?u.href:''}catch(_){return ''}}
  function defaultBrandArtwork(company,show){
    const brand=String(company||'').trim().toLowerCase(),name=String(show||'').trim().toLowerCase();
    if(brand==='wwe'&&/raw/.test(name))return 'https://commons.wikimedia.org/wiki/Special:FilePath/WWE_RAW_Logo_2025.svg';
    if(brand==='wwe'&&/smackdown/.test(name))return 'https://commons.wikimedia.org/wiki/Special:FilePath/WWE_SmackDown_%282024%29_Logo.svg';
    if(brand==='wwe'&&/nxt/.test(name))return 'https://commons.wikimedia.org/wiki/Special:FilePath/WWE_NXT_2024_Logo.svg';
    if(brand==='tna'&&/(impact|tna)/.test(name))return 'https://commons.wikimedia.org/wiki/Special:FilePath/TNA_Wrestling_%282024%29_Logo.svg';
    if(brand==='aew'&&/dynamite/.test(name))return 'https://commons.wikimedia.org/wiki/Special:FilePath/AEW_Dynamite_logo_%28simplified%29.jpg';
    if(brand==='aew'&&/collision/.test(name))return 'https://commons.wikimedia.org/wiki/Special:FilePath/All_Elite_Wrestling_logo_2024.svg';
    if(brand==='roh'&&/(honorclub|roh)/.test(name))return 'https://commons.wikimedia.org/wiki/Special:FilePath/RING_OF_HONOR_WRESTLING_HONOR_CLUB_TV_LOGO.jpg';
    return '';
  }
  function syncEventBrandArtwork(){
    const input=$('jojoPpvPoster');if(!input)return;
    const suggested=defaultBrandArtwork($('jojoPpvCompany')?.value,$('jojoPpvShow')?.value);
    const current=String(input.value||'').trim(),automatic=String(input.dataset.autoBrandArtwork||'');
    if(current&&current!==automatic)return;
    input.value=suggested;input.dataset.autoBrandArtwork=suggested;updateEventCoverPreview();
  }
  function syncOfferImageFromEvent(event){
    const input=$('jojoPpvImage');if(!input)return;
    const current=String(input.value||'').trim(),automatic=String(input.dataset.autoImageUrl||'');
    const manuallyEdited=input.dataset.manualImage==='true';
    if(current&&manuallyEdited&&current!==automatic)return;
    const suggested=httpsUrl(event?.poster_url||event?.event_poster_url||defaultBrandArtwork(event?.company,event?.show_name)||'');
    input.value=suggested;input.dataset.autoImageUrl=suggested;input.dataset.manualImage='false';
  }

  function toInput(v) { if(!v)return '';const d=new Date(v);if(Number.isNaN(d.getTime()))return '';const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d);const x=Object.fromEntries(parts.map(p=>[p.type,p.value]));return `${x.year}-${x.month}-${x.day}T${x.hour}:${x.minute}`; }
  function fromInput(v) { if(!v)return null;const m=String(v).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);if(!m)throw Error('Data/hora inválida.');return new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00-03:00`).toISOString(); }
  function eventDateInput(event){const date=String(event?.event_date||'').slice(0,10);if(/^\d{4}-\d{2}-\d{2}$/.test(date))return date;return event?.event_starts_at?toInput(event.event_starts_at).slice(0,10):'';}
  function eventTimeInput(event){return event?.event_starts_at?toInput(event.event_starts_at).slice(11,16):'';}
  function setOfferEventDateTime(prefix,event){const date=$(prefix+'Date'),time=$(prefix+'Time');if(date)date.value=eventDateInput(event);if(time)time.value=eventTimeInput(event);}
  function status(message, bad=false) { const el=$('jojoPpvAdminStatus'); if(el){el.textContent=message;el.dataset.error=bad?'true':'false';} }
  function buildOfferInboxDraft(){
    const name=(String($('jojoPpvProductName')?.value||'').trim()||'Nova oferta JOJO Library').slice(0,180);
    const billing=String($('jojoPpvBilling')?.value||'single');
    const subscription=billing==='subscription';
    const eventId=String($('jojoPpvProductEvent')?.value||'');
    const selectedEvent=state.events.find(item=>String(item.event_id)===eventId);
    const company=String(selectedEvent?.company||'').trim().slice(0,60);
    const show=String(selectedEvent?.show_name||'').trim().slice(0,100);
    const eventTitle=String(selectedEvent?.title||selectedEvent?.event_title||'').trim().slice(0,180);
    const date=String($('jojoPpvProductEventDate')?.value||'');
    const time=String($('jojoPpvProductEventTime')?.value||'');
    let schedule='Data e horário ainda não informados';
    if(date&&time){
      const parsed=new Date(date+'T'+time+':00-03:00');
      if(!Number.isNaN(parsed.getTime()))schedule=parsed.toLocaleString('pt-BR',{dateStyle:'full',timeStyle:'short',timeZone:'America/Sao_Paulo'})+' (Brasília)';
    }else if(date){
      const parsed=new Date(date+'T12:00:00-03:00');
      if(!Number.isNaN(parsed.getTime()))schedule=parsed.toLocaleDateString('pt-BR',{dateStyle:'long',timeZone:'America/Sao_Paulo'});
    }
    const rawPrice=String($('jojoPpvPrice')?.value||'').trim();
    const price=Number(rawPrice.replace(/\s/g,'').replace(',','.'));
    const priceLabel=rawPrice&&Number.isFinite(price)
      ?new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(price)
      :'Preço ainda não informado';
    const days=String($('jojoPpvDays')?.value||'').trim();
    const months=String($('jojoPpvMonths')?.value||'1').trim();
    const validity=subscription
      ?(months?months+' '+(months==='1'?'mês':'meses'):'Duração a confirmar')
      :(days?days+' '+(days==='1'?'dia':'dias'):'Sem expiração');
    let description=String($('jojoPpvProductDescription')?.value||'').trim().slice(0,500)
      ||(subscription?'Confira na Loja os eventos incluídos neste plano.':(eventTitle?'Acesso individual ao evento '+eventTitle+'.':'Acesso individual conforme os detalhes da oferta na Loja.'));
    const title=Array.from(('🛍️ Nova oferta: '+name).trim()).slice(0,100).join('');
    const makeBody=(descriptionText)=>[
      'A JOJO Library publicou uma nova '+(subscription?'assinatura':'oferta de compra única')+'.',
      '',
      '🛍️ OFERTA: '+name,
      '💳 TIPO: '+(subscription?'Assinatura':'Compra única'),
      ...(!subscription&&eventTitle?['🎟️ EVENTO: '+eventTitle]:[]),
      ...(!subscription&&company?['🏢 EMPRESA: '+company.toUpperCase()]:[]),
      ...(!subscription&&show?['📺 SHOW / MARCA: '+show]:[]),
      ...(!subscription?['📅 DATA E HORÁRIO (BRASÍLIA): '+schedule]:[]),
      '💰 PREÇO: '+priceLabel+(rawPrice&&price===0?' · GRATUITO':''),
      '⌛ VALIDADE: '+validity,
      '📦 O QUE VOCÊ RECEBE: '+descriptionText,
      '',
      'Acesse a aba Loja da JOJO Library para conferir os detalhes e contratar esta oferta.'
    ].join('\n');
    let body=makeBody(description);
    if(Array.from(body).length>1150){
      const fixedLength=Array.from(makeBody('')).length;
      const labelLength=Array.from('📦 O QUE VOCÊ RECEBE: ').length;
      const available=Math.max(40,1150-fixedLength+labelLength-1);
      description=Array.from(description).slice(0,available).join('').trimEnd()+'…';
      body=makeBody(description);
    }
    body=Array.from(body).slice(0,1200).join('');
    return {title,body};
  }
  function refreshInboxComposerDraft(formId, force=false){
    const wrap=$(formId)?.querySelector('[data-jojo-inbox-composer]');
    if(!wrap)return;
    const title=wrap.querySelector('[data-inbox-title]');
    const body=wrap.querySelector('[data-inbox-body]');
    if(!title||!body)return;
    const draft=buildOfferInboxDraft();
    const syncField=(field,value)=>{
      const previous=String(field.dataset.inboxGenerated||field.dataset.inboxDefault||'');
      const current=String(field.value||'');
      if(force||!current||current===previous||current===String(field.dataset.inboxDefault||''))field.value=value;
      field.dataset.inboxGenerated=value;
    };
    syncField(title,draft.title);
    syncField(body,draft.body);
  }

  function installInboxComposer(formId, key, titleDefault, bodyDefault, forcedMember=false){
    const form=$(formId);if(!form||form.querySelector('[data-jojo-inbox-composer]'))return;
    const wrap=document.createElement('section');wrap.className='jojoPpvInboxOptions';wrap.dataset.jojoInboxComposer=key;
    wrap.style.cssText='margin:14px 0;padding:12px;border:1px solid #665477;border-radius:10px;background:#171321;color:#fff;display:grid;gap:9px';
    const toggleLabel=document.createElement('label'),toggle=document.createElement('input');toggle.type='checkbox';toggle.dataset.inboxEnabled='1';toggleLabel.append(toggle,document.createTextNode(' Enviar também uma mensagem interna na caixa de entrada'));
    const fields=document.createElement('div');fields.hidden=true;fields.style.cssText='display:grid;gap:8px';
    const title=document.createElement('input');title.type='text';title.maxLength=100;title.placeholder='Título da mensagem';title.value=titleDefault;title.dataset.inboxTitle='1';title.dataset.inboxDefault=titleDefault;title.style.cssText='width:100%;padding:9px;border:1px solid #665477;border-radius:7px;background:#211b2b;color:#fff';
    const body=document.createElement('textarea');body.maxLength=1200;body.rows=3;body.value=bodyDefault;body.dataset.inboxBody='1';body.dataset.inboxDefault=bodyDefault;body.placeholder='Texto que aparecerá na caixa de mensagens';body.style.cssText=title.style.cssText;
    const type=document.createElement('select');type.dataset.inboxTarget='1';type.style.cssText=title.style.cssText;
    [['all','Todos os membros ativos'],['favorite_company','Quem favoritou uma empresa'],['members','Escolher membros manualmente'],['subscription_plan','Assinatura específica (futuro)']].forEach(([value,label])=>{const option=new Option(label,value);if(value==='subscription_plan')option.disabled=true;type.add(option)});
    const company=document.createElement('select');company.dataset.inboxCompany='1';company.style.cssText=title.style.cssText;
    [['aew','AEW'],['wwe','WWE'],['tna','TNA'],['njpw','NJPW'],['roh','ROH'],['stardom','STARDOM'],['other','Outras']].forEach(([value,label])=>company.add(new Option(label,value)));
    const companyLabel=document.createElement('label');companyLabel.textContent='Empresa favorita';companyLabel.append(company);
    const targetLabel=document.createElement('label');targetLabel.textContent=forcedMember?'Destinatário: membro que recebeu a cortesia':'Destinatários';targetLabel.append(type);
    const recipientPicker=document.createElement('div');recipientPicker.className='jojo-ppv-recipient-picker';recipientPicker.hidden=true;
    const recipientButton=document.createElement('button');recipientButton.type='button';recipientButton.className='jojo-ppv-recipient-open';recipientButton.textContent='Escolher membros';
    const recipientSummary=document.createElement('small');recipientSummary.className='jojo-ppv-recipient-summary';recipientSummary.textContent='Nenhum membro selecionado';
    recipientPicker.append(recipientButton,recipientSummary);
    const recipientDialog=document.createElement('dialog');recipientDialog.className='jojo-ppv-recipient-dialog';
    const dialogHeader=document.createElement('div');dialogHeader.className='jojo-ppv-recipient-head';
    const dialogTitle=document.createElement('strong');dialogTitle.textContent='Escolher destinatários';
    const dialogClose=document.createElement('button');dialogClose.type='button';dialogClose.className='jojo-ppv-recipient-close';dialogClose.textContent='✕';dialogClose.setAttribute('aria-label','Fechar seleção de membros');
    dialogHeader.append(dialogTitle,dialogClose);
    const recipientSearch=document.createElement('input');recipientSearch.type='search';recipientSearch.className='jojo-ppv-recipient-search';recipientSearch.placeholder='Pesquisar por nome ou ID…';recipientSearch.setAttribute('aria-label','Pesquisar membros');
    const recipientStatus=document.createElement('p');recipientStatus.className='jojo-ppv-recipient-status';recipientStatus.textContent='Carregue a lista de membros.';
    const recipientTools=document.createElement('div');recipientTools.className='jojo-ppv-recipient-tools';
    const selectFiltered=document.createElement('button');selectFiltered.type='button';selectFiltered.textContent='Selecionar filtrados';
    const clearSelected=document.createElement('button');clearSelected.type='button';clearSelected.textContent='Limpar seleção';
    const refreshRecipients=document.createElement('button');refreshRecipients.type='button';refreshRecipients.textContent='↻ Atualizar lista';
    recipientTools.append(selectFiltered,clearSelected,refreshRecipients);
    const recipientRows=document.createElement('div');recipientRows.className='jojo-ppv-recipient-rows';
    const dialogFooter=document.createElement('div');dialogFooter.className='jojo-ppv-recipient-footer';
    const recipientCount=document.createElement('small');recipientCount.textContent='0 selecionados';
    const recipientCancel=document.createElement('button');recipientCancel.type='button';recipientCancel.textContent='Cancelar';
    const recipientApply=document.createElement('button');recipientApply.type='button';recipientApply.className='is-primary';recipientApply.textContent='Aplicar seleção';
    dialogFooter.append(recipientCount,recipientCancel,recipientApply);
    recipientDialog.append(dialogHeader,recipientSearch,recipientStatus,recipientTools,recipientRows,dialogFooter);
    let selectedRecipientIds=new Set(),workingRecipientIds=new Set();
    const filteredRecipientMembers=()=>{
      const query=String(recipientSearch.value||'').trim().toLocaleLowerCase('pt-BR');
      return members.filter(member=>member&&member.active!==false&&(!query||String(member.name||'').toLocaleLowerCase('pt-BR').includes(query)||String(member.id||'').toLocaleLowerCase('pt-BR').includes(query)));
    };
    const updateRecipientSummary=()=>{
      const selected=members.filter(member=>selectedRecipientIds.has(String(member.id)));
      recipientButton.textContent=selectedRecipientIds.size?'Escolher membros ('+selectedRecipientIds.size+')':'Escolher membros';
      recipientSummary.textContent=selectedRecipientIds.size
        ?selectedRecipientIds.size+' membro(s) selecionado(s): '+selected.slice(0,3).map(member=>member.name||'Membro').join(', ')+(selectedRecipientIds.size>3?'…':'')
        :'Nenhum membro selecionado';
      wrap._getInboxRecipientIds=()=>Array.from(selectedRecipientIds);
    };
    const renderRecipientMembers=()=>{
      const visible=filteredRecipientMembers();recipientRows.replaceChildren();
      if(!visible.length){const empty=document.createElement('p');empty.className='jojo-ppv-recipient-empty';empty.textContent=members.length?'Nenhum membro corresponde à pesquisa.':'Nenhum membro ativo encontrado.';recipientRows.append(empty);}
      visible.forEach(member=>{
        const id=String(member.id||'');if(!id)return;
        const row=document.createElement('label');row.className='jojo-ppv-recipient-row';
        const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=workingRecipientIds.has(id);
        checkbox.addEventListener('change',()=>{
          if(checkbox.checked){
            if(workingRecipientIds.size>=300){checkbox.checked=false;recipientStatus.textContent='O limite desta seleção é de 300 membros por mensagem.';return;}
            workingRecipientIds.add(id);
          }else workingRecipientIds.delete(id);
          recipientCount.textContent=workingRecipientIds.size+' selecionado(s)';
        });
        const detail=document.createElement('span');detail.className='jojo-ppv-recipient-detail';
        const name=document.createElement('strong');name.textContent=member.name||'Membro';
        const meta=document.createElement('small');meta.textContent=String(member.role||'member')+' · '+id+(member.online?' · Online':'');
        detail.append(name,meta);row.append(checkbox,detail);recipientRows.append(row);
      });
      recipientCount.textContent=workingRecipientIds.size+' selecionado(s)';
    };
    const loadRecipientMembers=async()=>{
      recipientStatus.textContent='Carregando membros ativos…';recipientRows.replaceChildren();
      try{
        const data=await request('/api/library/ppv-admin/members');
        members=Array.isArray(data.members)?data.members.filter(member=>member&&member.active!==false):[];
        const valid=new Set(members.map(member=>String(member.id)));
        selectedRecipientIds=new Set(Array.from(selectedRecipientIds).filter(id=>valid.has(id)));
        workingRecipientIds=new Set(Array.from(workingRecipientIds).filter(id=>valid.has(id)));
        recipientStatus.textContent=members.length+' membro(s) ativo(s) disponível(is).';
        renderRecipientMembers();updateRecipientSummary();
      }catch(error){recipientStatus.textContent=error.message;}
    };
    recipientButton.addEventListener('click',async()=>{
      workingRecipientIds=new Set(selectedRecipientIds);recipientSearch.value='';
      if(typeof recipientDialog.showModal==='function')recipientDialog.showModal();else recipientDialog.setAttribute('open','');
      await loadRecipientMembers();
    });
    dialogClose.addEventListener('click',()=>recipientDialog.close());
    recipientCancel.addEventListener('click',()=>recipientDialog.close());
    recipientDialog.addEventListener('click',event=>{if(event.target===recipientDialog)recipientDialog.close();});
    recipientSearch.addEventListener('input',renderRecipientMembers);
    selectFiltered.addEventListener('click',()=>{
      for(const member of filteredRecipientMembers()){
        const id=String(member.id||'');if(!id||workingRecipientIds.has(id))continue;
        if(workingRecipientIds.size>=300)break;
        workingRecipientIds.add(id);
      }
      recipientStatus.textContent=workingRecipientIds.size>=300?'Limite de 300 membros por mensagem.':members.length+' membro(s) ativo(s) disponível(is).';
      renderRecipientMembers();
    });
    clearSelected.addEventListener('click',()=>{workingRecipientIds.clear();renderRecipientMembers();});
    refreshRecipients.addEventListener('click',loadRecipientMembers);
    recipientApply.addEventListener('click',()=>{
      selectedRecipientIds=new Set(workingRecipientIds);updateRecipientSummary();recipientDialog.close();
    });
    if(forcedMember){type.replaceChildren(new Option('Somente o membro selecionado','member'));type.disabled=true;}
    fields.append(targetLabel,companyLabel,recipientPicker,title,body);
    if(key==='product'){
      const generate=document.createElement('button');
      generate.type='button';generate.textContent='↻ Gerar mensagem com os dados atuais';
      generate.style.cssText='justify-self:start;padding:8px 11px;border:1px solid #806b42;border-radius:7px;background:#30263d;color:#f3d78c;font-weight:700;cursor:pointer';
      generate.addEventListener('click',()=>refreshInboxComposerDraft(formId,true));
      fields.append(generate);
    }
    const sync=()=>{
      fields.hidden=!toggle.checked;companyLabel.hidden=type.value!=='favorite_company';
      recipientPicker.hidden=type.value!=='members';
      if(toggle.checked&&key==='product')refreshInboxComposerDraft(formId);
    };
    toggle.addEventListener('change',sync);type.addEventListener('change',sync);
    form.addEventListener('submit',event=>{
      if(toggle.checked&&type.value==='members'&&!selectedRecipientIds.size){
        event.preventDefault();event.stopImmediatePropagation();
        status('Selecione pelo menos um membro para receber a mensagem.',true);recipientButton.focus();
      }
    },true);
    wrap.append(toggleLabel,fields,recipientDialog);
    updateRecipientSummary();
    const submit=form.querySelector('[type=submit]');
    const actionRow=submit?.closest('.dialog-actions');
    if(actionRow?.parentNode===form)form.insertBefore(wrap,actionRow);
    else if(submit?.parentNode)submit.parentNode.insertBefore(wrap,submit);
    else form.append(wrap);
  }
  async function sendOptionalInbox(formId, kind, fallbackTitle, fallbackBody, forcedMemberId=''){
    const wrap=$(formId)?.querySelector('[data-jojo-inbox-composer]');if(!wrap?.querySelector('[data-inbox-enabled]')?.checked)return '';
    try{
      if(typeof window.__jojoInboxSend!=='function')throw Error('A caixa de mensagens da JOJO Library ainda não terminou de carregar.');
      const target=wrap.querySelector('[data-inbox-target]'),company=wrap.querySelector('[data-inbox-company]');
      let smartTitle=fallbackTitle,smartBody=fallbackBody,actionUrl='',actionLabel='';
      if(kind==='event'){
        const eventTitle=$('jojoPpvTitle')?.value.trim()||fallbackTitle;
        const eventCompany=$('jojoPpvCompany')?.value.trim()||'Empresa não informada';
        const eventShow=$('jojoPpvShow')?.value.trim();
        const eventDate=$('jojoPpvDate')?.value||'';
        const eventTime=$('jojoPpvStarts')?.value||'';
        const eventType=$('jojoPpvEventType')?.selectedOptions?.[0]?.textContent||'Evento';
        const hasOffer=$('jojoPpvCreateOffer')?.checked===true;
        const price=$('jojoPpvEventOfferPrice')?.value;
        const dateLabel=eventDate?new Date(eventDate+'T12:00:00').toLocaleDateString('pt-BR'):'Data a confirmar';
        const timeLabel=eventTime?new Date(eventTime).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):'Horário a confirmar';
        smartTitle='Novo evento na JOJO Library: '+eventTitle;
        smartBody='A JOJO Library cadastrou um novo evento!\nEvento: '+eventTitle+'\nEmpresa: '+eventCompany+
          (eventShow?'\nShow / marca: '+eventShow:'')+'\nTipo: '+eventType+'\nData: '+dateLabel+
          '\nHorário (Brasília): '+timeLabel+
          (hasOffer?'\nOferta de compra avulsa: R$ '+String(price||'0,00').replace('.',',')+'.':'\nConsulte a disponibilidade de acesso na biblioteca.')+
          '\nAbra a JOJO Library para ver os detalhes do evento.';
        actionUrl='https://jojomds11.github.io/wrestling-chronology-feed/';
        actionLabel=hasOffer?'Ver evento e comprar':'Ver evento na JOJO Library';
      }
      if(kind==='offer'){
        const draft=buildOfferInboxDraft();
        smartTitle=draft.title;
        smartBody=draft.body;
        actionUrl='https://jojomds11.github.io/wrestling-chronology-feed/';
        actionLabel='Abrir Loja da JOJO Library';
      }
      if(kind==='grant'){
        const grantEventId=String($('jojoPpvGrantEvent')?.value||'');
        const grantEvent=state.events.find(e=>String(e.event_id)===grantEventId);
        const eventTitle=String(grantEvent?.title||'evento selecionado').trim();
        const eventCompany=String(grantEvent?.company||'Empresa não informada').trim();
        const eventShow=String(grantEvent?.show_name||'').trim();
        const scheduleValue=grantEvent?.event_starts_at||grantEvent?.event_date||'';
        const scheduleLabel=scheduleValue?dateTime(scheduleValue):'A confirmar';
        const typeLabel=grantEvent?(eventKind(grantEvent)==='ppv'?'PPV / Premium Live Event':eventKind(grantEvent)==='special'?'Especial':'Show semanal'):'Evento';
        const memberName=String(selectedGrantMember?.name||'').trim();
        smartTitle=('🎟️ Acesso liberado: '+eventTitle).slice(0,100);
        smartBody=[
          memberName?'Olá, '+memberName+'!':'Olá!',
          '',
          'A administração liberou uma cortesia para você na JOJO Library.',
          '',
          '🎟️ EVENTO: '+eventTitle,
          '🏢 EMPRESA: '+eventCompany,
          ...(eventShow?['📺 SHOW / MARCA: '+eventShow]:[]),
          '🏷️ TIPO: '+typeLabel,
          '📅 DATA E HORÁRIO (BRASÍLIA): '+scheduleLabel,
          '⌛ VALIDADE: Sem expiração',
          '',
          'O acesso já está vinculado à sua conta. Entre na JOJO Library com este mesmo login e abra o evento para assistir.'
        ].join('\n');
        const watchUrl=httpsUrl(grantEvent?.watch_url);
        actionUrl=watchUrl||'https://jojomds11.github.io/wrestling-chronology-feed/';
        actionLabel=watchUrl?'Abrir transmissão':'Ver evento na JOJO Library';
      }
      const titleField=wrap.querySelector('[data-inbox-title]');
      const bodyField=wrap.querySelector('[data-inbox-body]');
      const titleValue=String(titleField?.value||'').trim();
      const bodyValue=String(bodyField?.value||'').trim();
      const titleIsCustom=!!titleValue&&titleValue!==String(titleField?.dataset.inboxGenerated||titleField?.dataset.inboxDefault||'');
      const bodyIsCustom=!!bodyValue&&bodyValue!==String(bodyField?.dataset.inboxGenerated||bodyField?.dataset.inboxDefault||'');
      const finalTitle=Array.from(String(titleIsCustom?titleValue:smartTitle||'').trim()).slice(0,100).join('');
      const finalBody=Array.from(String(bodyIsCustom?bodyValue:smartBody||'').replace(/\r\n?/g,'\n').trim()).slice(0,1200).join('');
      if(!finalTitle||!finalBody)throw Error('A mensagem está vazia. Revise o título e o texto antes de enviar.');
      const targetType=forcedMemberId?'member':(target?.value||'all');
      const selectedMemberIds=targetType==='members'?(wrap._getInboxRecipientIds?.()||[]):[];
      if(targetType==='members'&&!selectedMemberIds.length)throw Error('Escolha pelo menos um membro no seletor de destinatários.');
      const result=await window.__jojoInboxSend({title:finalTitle,
        body:finalBody,kind,action_url:actionUrl,action_label:actionLabel,
        target_type:targetType,
        target_value:forcedMemberId||((targetType==='favorite_company')?company?.value||'aew':''),
        target_ids:targetType==='members'?selectedMemberIds:undefined});
      return ' Mensagem interna enviada para '+Number(result.recipients||0)+' membro(s).';
    }catch(error){return ' Atenção: '+error.message+' A operação principal foi salva, mas a mensagem não foi enviada.';}
  }

  function openAdmin(){
    if (!token()) { status('Entre novamente na JOJO Library para administrar PPVs.',true); return; }
    root.hidden=false; root.scrollIntoView({behavior:'smooth',block:'start'}); load();
  }
  nav.addEventListener('click', event => { event.preventDefault(); event.stopImmediatePropagation(); openAdmin(); }, true);
  document.addEventListener('jojo:admin-ppv-open', openAdmin);
  document.querySelectorAll('[data-st-admin]:not(#jojoPpvAdminNav)').forEach(button=>button.addEventListener('click',()=>{root.hidden=true;},true));
  $('jojoPpvAdminRefresh')?.addEventListener('click',load);
  $('jojoPpvAdminSync')?.addEventListener('click',async()=>{
    const b=$('jojoPpvAdminSync');b.disabled=true;status('Importando eventos da JOJO Library…');
    try{const d=await request('/api/library/ppv-admin/sync',{method:'POST',body:'{}'});status(`${d.imported} evento(s) importado(s). ${d.note||''}`);await load()}
    catch(e){status(e.message,true)}finally{b.disabled=false}
  });
  $('jojoPpvNewEvent')?.addEventListener('click',()=>openEventDialog(null));
  $('jojoPpvCoverSearch')?.addEventListener('click',searchEventCovers);
  $('jojoPpvLookupEvent')?.addEventListener('click',searchEventMetadata);
  $('jojoPpvCreateOffer')?.addEventListener('change',syncEventOfferFields);
  $('jojoPpvPoster')?.addEventListener('input',()=>{
    const input=$('jojoPpvPoster');
    if(input&&String(input.value||'').trim()!==String(input.dataset.autoBrandArtwork||''))input.dataset.autoBrandArtwork='';
    updateEventCoverPreview();
  });
  $('jojoPpvWikipedia')?.addEventListener('change',()=>{const url=httpsUrl($('jojoPpvWikipedia').value);if(url)$('jojoPpvWikipedia').value=url;});

  $('jojoPpvProductEventCoverageToggle')?.addEventListener('click',()=>{
    const button=$('jojoPpvProductEventCoverageToggle'),panel=$('jojoPpvProductEventCoveragePanel');
    if(!button||!panel)return;
    panel.hidden=!panel.hidden;
    const expanded=!panel.hidden;
    button.setAttribute('aria-expanded',String(expanded));
    button.textContent=expanded?'− Ocultar assinaturas':'＋ Assinaturas que podem assistir este show';
  });
  $('jojoPpvEventSubscriptionsToggle')?.addEventListener('click',()=>{
    const button=$('jojoPpvEventSubscriptionsToggle'),panel=$('jojoPpvEventSubscriptionsWrap');
    if(!button||!panel)return;
    panel.hidden=!panel.hidden;
    const expanded=!panel.hidden;
    button.setAttribute('aria-expanded',String(expanded));
    button.textContent=expanded?'− Ocultar assinaturas':'＋ Assinaturas que cobrem este evento';
  });
  $('jojoPpvEventCancel')?.addEventListener('click',()=> $('jojoPpvEventDialog').close());
  $('jojoPpvEventDialog')?.addEventListener('close',()=>{editEventId='';$('jojoPpvEventForm')?.reset();if(pendingProductEventTitle){pendingProductEventTitle='';pendingProductEventSelectId='jojoPpvProductEvent';}});
  ['jojoPpvCompany','jojoPpvShow','jojoPpvEventType'].forEach(id=>{
    $(id)?.addEventListener('input',()=>{syncEventBrandArtwork();renderEventSubscriptionPicker(null,false);});
    $(id)?.addEventListener('change',()=>{syncEventBrandArtwork();renderEventSubscriptionPicker(null,false);});
  });
  installInboxComposer('jojoPpvEventForm','event','Novo evento JOJO Library','Um novo evento foi adicionado à programação. Confira a aba PPVs em destaque.');
  $('jojoPpvEventForm')?.addEventListener('submit',async event=>{
    event.preventDefault();const b=event.submitter||event.target.querySelector('[type=submit]');if(b)b.disabled=true;
    try{
      if(!$('jojoPpvCompany').value.trim())throw Error('Digite a empresa do evento.');
      if(!$('jojoPpvTitle').value.trim())throw Error('Digite o nome do evento.');
      if(!$('jojoPpvDate').value||!$('jojoPpvStarts').value)throw Error('Informe a data e o horário de Brasília do evento. A busca automática não inventa horários ausentes.');
      const companyKey=$('jojoPpvCompany').value.trim().toLowerCase(),showKey=$('jojoPpvShow').value.trim().toLowerCase();
      const weeklyDay=companyKey==='wwe'&&/^(?:nxt)$/i.test(showKey)?2:companyKey==='wwe'&&/^(?:raw|monday night raw)$/i.test(showKey)?1:companyKey==='wwe'&&/smackdown/i.test(showKey)?5:companyKey==='aew'&&/dynamite/i.test(showKey)?3:companyKey==='aew'&&/collision/i.test(showKey)?6:null;
      if($('jojoPpvEventType').value==='weekly'&&weeklyDay!==null){
        const [year,month,day]=$('jojoPpvDate').value.split('-').map(Number),selectedDay=new Date(year,month-1,day,12).getDay();
        if(selectedDay!==weeklyDay){
          const expected=['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'][weeklyDay];
          if(!confirm('Atenção: '+$('jojoPpvShow').value+' normalmente acontece '+expected+'. A data selecionada não corresponde ao dia habitual. Confirma que deseja salvar mesmo assim?'))throw Error('Confira a data do evento antes de salvar.');
        }
      }
      const payload={event_id:editEventId||null,company:$('jojoPpvCompany').value,show_name:$('jojoPpvShow').value,
        title:$('jojoPpvTitle').value,event_date:$('jojoPpvDate').value,event_starts_at:fromInput($('jojoPpvStarts').value),
        poster_url:$('jojoPpvPoster').value,official_url:$('jojoPpvOfficial').value,wikipedia_url:$('jojoPpvWikipedia')?.value||'',publish_at:fromInput($('jojoPpvPublish').value),
        access_open_at:fromInput($('jojoPpvOpen').value),access_close_at:fromInput($('jojoPpvClose').value),
        event_type:$('jojoPpvEventType').value,
        featured:$('jojoPpvFeatured').checked,display_order:Number($('jojoPpvOrder').value||0)};
      const d=await request('/api/library/ppv-admin/events/save',{method:'POST',body:JSON.stringify(payload)});
      const saved=d.event;
      if(!saved?.event_id)throw Error('A API não retornou o identificador do evento salvo.');
      editEventId=saved.event_id;
      const subscriptionLinks=[...($('jojoPpvEventSubscriptions')?.querySelectorAll('[data-event-subscription]')||[])]
        .filter(input=>input.checked!==(input.dataset.initialChecked==='true'))
        .map(input=>({product_id:input.dataset.eventSubscription,include:input.checked}));
      if(subscriptionLinks.length)await request('/api/library/ppv-admin/events/coverage',{method:'POST',body:JSON.stringify({event_id:saved.event_id,subscriptions:subscriptionLinks})});
      let createdEventOffer=false,createdFreeEventOffer=false;
      if($('jojoPpvCreateOffer')?.checked){
        const rawPrice=String($('jojoPpvEventOfferPrice').value||'').trim();
        if(!rawPrice)throw Error('Evento salvo. Informe o preço. Use 0,00 para liberar gratuitamente.');
        const price=Number(rawPrice.replace(/\\s/g,'').replace(',','.'));
        if(!Number.isFinite(price)||price<0)throw Error('Evento salvo. O preço não pode ser negativo. R$ 0,00 é permitido.');
        const eventDate=String(saved.event_date||payload.event_date).slice(0,10);
        const eventStartsAt=saved.event_starts_at||payload.event_starts_at;
        await request('/api/library/ppv-admin/products/save',{method:'POST',body:JSON.stringify({
          name:saved.title,description:$('jojoPpvEventOfferDescription').value.trim()||'Acesso individual a '+saved.title+'.',
          billing_type:'single',scope_type:'event',event_id:saved.event_id,event_date:eventDate,event_starts_at:eventStartsAt,
          scope_key:saved.event_id,price_brl:price,access_days:null,access_months:null,image_url:saved.poster_url||payload.poster_url||null
        })});
        createdEventOffer=true;createdFreeEventOffer=price===0;
      }
      const inboxNote=await sendOptionalInbox('jojoPpvEventForm','event','Novo evento: '+saved.title,'O evento '+saved.title+' foi adicionado à programação JOJO Library.');
      const shouldSelectCreatedEvent=!!pendingProductEventTitle;
      pendingProductEventTitle='';
      $('jojoPpvEventDialog').close();await load();
      if(shouldSelectCreatedEvent){
        const targetId=pendingProductEventSelectId||'jojoPpvProductEvent';
        const searchId=targetId==='jojoPpvEditEvent'?'jojoPpvEditEventSearch':'jojoPpvProductEventSearch';
        const select=$(targetId),search=$(searchId);
        if(search){search.value='';search.dispatchEvent(new Event('input',{bubbles:true}));}
        const selected=state.events.find(e=>String(e.event_id)===String(saved.event_id));
        if(selected){fillEventSelect(select,searchId,[...futureEvents(),selected],saved.event_id);select.value=saved.event_id;setOfferEventDateTime(targetId,selected);if(targetId==='jojoPpvProductEvent'){syncOfferImageFromEvent(selected);renderOfferEventCoverage(selected,false);updateProductPreview();}}
        pendingProductEventSelectId='jojoPpvProductEvent';
      }
      const baseStatus=createdEventOffer
        ? (createdFreeEventOffer?'Evento salvo e oferta gratuita criada. Qualquer membro ativo da JOJO Library poderá liberar o acesso sem PIX. Configure/inicie a transmissão separadamente.':'Evento salvo e oferta criada. Configure/inicie a transmissão separadamente.')
        : (saved.watch_url?'Evento salvo. Link reservado: '+saved.watch_url:'Evento salvo. Configure JOJO_WATCH_URL no backend para gerar o endereço do Watch.');
      status(baseStatus+inboxNote,inboxNote.startsWith(' Atenção:'));
    }catch(e){$('jojoPpvEventFeedback').textContent=e.message}finally{if(b)b.disabled=false}
  });
  $('jojoPpvGrantCancel')?.addEventListener('click',()=> $('jojoPpvGrantDialog').close());
  $('jojoPpvGrantForm')?.addEventListener('submit',async event=>{
    event.preventDefault();const b=event.submitter;b.disabled=true;
    try{
      if(!selectedGrantMember)throw Error('Selecione um membro da lista.');
      const sendNotification=$('jojoPpvGrantSendNotice')?.checked===true;
      const grantResult=await request('/api/library/ppv-admin/grants/create',{method:'POST',body:JSON.stringify({
        member_id:selectedGrantMember.id,member_name:selectedGrantMember.name,
        event_id:$('jojoPpvGrantEvent').value,valid_until:null,note:'Cortesia administrativa concedida pelo painel JOJO Library',
        send_notification:sendNotification
      })});
      $('jojoPpvGrantDialog').close();await load();
      const notificationStatus=!sendNotification
        ?' Nenhuma mensagem foi enviada, conforme sua escolha.'
        :(grantResult.notification_sent
          ?' A mensagem detalhada foi enviada para a caixa de entrada do membro.'
          :' A cortesia foi concedida, mas o envio da mensagem não foi confirmado.');
      status('Acesso concedido a '+selectedGrantMember.name+'.'+notificationStatus);
    }catch(e){$('jojoPpvGrantFeedback').textContent=e.message}finally{b.disabled=false}
  });
  $('jojoPpvAuditFilter')?.addEventListener('change',renderGrants);
  $('jojoPpvAuditSearch')?.addEventListener('input',renderGrants);
  $('jojoPpvMembersRefresh')?.addEventListener('click',loadMembers);
  $('jojoPpvMemberSearch')?.addEventListener('input',()=>{memberPage=1;renderMembers()});
  $('jojoPpvMemberPrev')?.addEventListener('click',()=>{memberPage=Math.max(1,memberPage-1);renderMembers()});
  $('jojoPpvMemberNext')?.addEventListener('click',()=>{memberPage=Math.min(Math.ceil(filteredMembers().length/MEMBER_PAGE_SIZE),memberPage+1);renderMembers()});
  $('jojoPpvMembersRows')?.addEventListener('click',event=>{
    const b=event.target.closest('[data-grant-member]');if(!b)return;
    selectedGrantMember=members.find(m=>String(m.id)===b.dataset.grantMember);if(!selectedGrantMember)return;
    $('jojoPpvGrantMemberLabel').textContent=`${selectedGrantMember.name} · ${selectedGrantMember.id}`;
    $('jojoPpvGrantFeedback').textContent='';$('jojoPpvGrantEvent').value='';
    if($('jojoPpvGrantSendNotice'))$('jojoPpvGrantSendNotice').checked=false;
    $('jojoPpvGrantDialog').showModal();
  });
  function syncNewProductMode(){
    const billing=$('jojoPpvBilling');
    if(!billing)return;
    const subscription=billing.value==='subscription';
    $('jojoPpvEventWrap').hidden=subscription;
    const offerCoverageWrap=$('jojoPpvProductEventCoverageWrap');
    if(offerCoverageWrap)offerCoverageWrap.hidden=subscription;
    const customEventWrap=$('jojoPpvCreateEventFromOfferWrap');
    if(customEventWrap)customEventWrap.hidden=subscription;
    $('jojoPpvEventDateWrap').hidden=subscription;
    $('jojoPpvProductEvent').required=!subscription;
    $('jojoPpvProductEventDate').required=!subscription;
    $('jojoPpvProductEventTime').required=!subscription;
    $('jojoPpvDaysWrap').hidden=subscription;
    $('jojoPpvMonthsWrap').hidden=!subscription;
    $('jojoPpvMonths').required=subscription;
    $('jojoPpvProductDescription').required=subscription;
    $('jojoPpvScopeScheduleHelp').textContent=subscription
      ? 'Crie seu plano de assinatura aqui. Depois, ao cadastrar ou editar cada evento, escolha os planos ativos que liberam aquele evento. Nenhuma empresa, show ou categoria é escolhida na criação do plano.'
      : 'Compra única: selecione um evento, digite um nome na busca ou use “Criar evento personalizado”. Depois abra “Assinaturas que podem assistir este show” e marque Bronze, Prata, Ouro ou os planos ativos que você criou.';
    const selectedEvent=state.events.find(e=>String(e.event_id)===String($('jojoPpvProductEvent')?.value));
    if(!subscription)syncOfferImageFromEvent(selectedEvent);
    renderOfferEventCoverage(selectedEvent,true);
    updateProductPreview();
  }
  $('jojoPpvBilling')?.addEventListener('change',syncNewProductMode);
  syncNewProductMode();

  installInboxComposer('jojoPpvProductForm','product','Nova oferta JOJO Library','Uma nova oferta foi publicada na JOJO Library. Confira a aba Loja.');
  refreshInboxComposerDraft('jojoPpvProductForm');
  $('jojoPpvProductForm')?.addEventListener('submit',async event=>{
    const form=event.currentTarget;
    event.preventDefault();const b=event.submitter;if(b)b.disabled=true;
    try{
      syncNewProductMode();
      const billing=$('jojoPpvBilling').value;
      const scope=billing==='subscription'?'custom':'event';
      const rawPrice=String($('jojoPpvPrice').value||'').trim();
      if(!rawPrice)throw Error('Informe o preço. Use R$ 0,00 para liberar gratuitamente.');
      const price=Number(rawPrice.replace(/\s/g,'').replace(',','.'));
      if(!Number.isFinite(price)||price<0)throw Error('O preço não pode ser negativo. R$ 0,00 é permitido e cria acesso gratuito.');
      const months=Number($('jojoPpvMonths').value||1);
      if(billing==='subscription'){
        if(!Number.isInteger(months)||months<1||months>120)throw Error('A duração da assinatura deve ser de 1 a 120 meses.');
        if(!$('jojoPpvProductDescription').value.trim())throw Error('Explique o que o comprador vai receber nesta assinatura.');
      }
      const eventDate=scope==='event'?String($('jojoPpvProductEventDate').value||'').trim():'';
      const eventTime=scope==='event'?String($('jojoPpvProductEventTime').value||'').trim():'';
      if(scope==='event'&&!$('jojoPpvProductEvent').value)throw Error('Selecione um evento ou digite o nome na busca para cadastrar um novo.');
      if(scope==='event'&&!/^\d{4}-\d{2}-\d{2}$/.test(eventDate))throw Error('Escolha a data do evento no calendário.');
      if(scope==='event'&&!/^\d{2}:\d{2}$/.test(eventTime))throw Error('Escolha o horário de início em Brasília.');
      const eventStartsAt=scope==='event'?fromInput(eventDate+'T'+eventTime):null;
      await request('/api/library/ppv-admin/products/save',{method:'POST',body:JSON.stringify({
        name:$('jojoPpvProductName').value.trim(),description:$('jojoPpvProductDescription').value.trim(),
        billing_type:billing,scope_type:scope,event_id:scope==='event'?$('jojoPpvProductEvent').value:null,
        event_date:scope==='event'?eventDate:null,event_starts_at:eventStartsAt,
        scope_key:billing==='subscription'?'coverage:events':null,
        coverage_rules:[],
        image_url:httpsUrl($('jojoPpvImage')?.value||'')||(
          scope==='event'?state.events.find(item=>String(item.event_id)===String($('jojoPpvProductEvent').value))?.poster_url||null:null
        ),
        price_brl:price,access_days:billing==='subscription'?null:($('jojoPpvDays').value||null),
        access_months:billing==='subscription'?months:null
      })});
      if(scope==='event')await saveOfferEventCoverage($('jojoPpvProductEvent').value);
      const inboxNote=await sendOptionalInbox('jojoPpvProductForm','offer','Nova oferta: '+$('jojoPpvProductName').value.trim(),'A oferta '+$('jojoPpvProductName').value.trim()+' está disponível na JOJO Library.');
      form.reset();const offerImage=$('jojoPpvImage');if(offerImage){offerImage.dataset.autoImageUrl='';offerImage.dataset.manualImage='false';}syncNewProductMode();await load();
      const baseStatus=price===0
        ? (billing==='subscription'?'Plano de assinatura gratuito criado. Vincule-o aos shows no cadastro de cada evento.':'Oferta gratuita criada. Qualquer membro ativo da JOJO Library poderá liberar o acesso sem PIX.')
        : (billing==='subscription'?'Assinatura criada. Agora cadastre os eventos e marque este plano nas assinaturas ativas.':'Oferta criada e vinculada à programação.');
      status(baseStatus+inboxNote,inboxNote.startsWith(' Atenção:'));
    }catch(e){status(e.message,true)}finally{if(b)b.disabled=false}
  });
  ['jojoPpvProductName','jojoPpvBilling','jojoPpvProductEvent','jojoPpvProductEventDate','jojoPpvProductEventTime','jojoPpvPrice','jojoPpvDays','jojoPpvMonths','jojoPpvProductDescription','jojoPpvImage'].forEach(id=>{
    $(id)?.addEventListener('input',()=>{updateProductPreview();refreshInboxComposerDraft('jojoPpvProductForm');});
    $(id)?.addEventListener('change',()=>{updateProductPreview();refreshInboxComposerDraft('jojoPpvProductForm');});
  });
  $('jojoPpvImage')?.addEventListener('input',()=>{
    const input=$('jojoPpvImage');
    if(input&&String(input.value||'').trim()!==String(input.dataset.autoImageUrl||''))input.dataset.manualImage='true';
  });
  $('jojoPpvProductEvent')?.addEventListener('change',()=>{
    const e=state.events.find(x=>String(x.event_id)===String($('jojoPpvProductEvent').value));
    syncOfferImageFromEvent(e);
    setOfferEventDateTime('jojoPpvProductEvent',e);
    renderOfferEventCoverage(e,false);
    updateProductPreview();refreshInboxComposerDraft('jojoPpvProductForm');
  });

  $('jojoPpvEventsRows')?.addEventListener('click',async event=>{
    const end=event.target.closest('[data-end-event]');if(end){if(!confirm('Encerrar esta transmissão agora? O evento e o player ficarão encerrados para os espectadores.'))return;end.disabled=true;try{await request('/api/library/ppv-admin/events/control',{method:'POST',body:JSON.stringify({event_id:end.dataset.endEvent,action:'end'})});await load();status('Evento encerrado manualmente.')}catch(e){status(e.message,true);end.disabled=false}return;}
    const del=event.target.closest('[data-delete-event]');if(del){const item=state.events.find(x=>x.event_id===del.dataset.deleteEvent);if(!item)return;if(!confirm(`Excluir “${item.title}” da programação?\n\nO evento será arquivado, a venda e o Watch serão desativados, mas compras, cortesias e histórico serão preservados.`))return;del.disabled=true;try{await request('/api/library/ppv-admin/events/delete',{method:'POST',body:JSON.stringify({event_id:item.event_id})});await load();status('Evento excluído da programação. Histórico preservado.')}catch(e){status(e.message,true);del.disabled=false}return;}
    const edit=event.target.closest('[data-edit-event]');if(edit){openEventDialog(state.events.find(x=>x.event_id===edit.dataset.editEvent));return;}
    const copy=event.target.closest('[data-copy-watch]');if(copy){const item=state.events.find(x=>x.event_id===copy.dataset.copyWatch);if(!item?.watch_url)return status('Configure JOJO_WATCH_URL no backend para gerar o link.',true);try{await navigator.clipboard.writeText(item.watch_url);status('Link privado copiado. O endereço não substitui a autenticação.')}catch(_){status(item.watch_url)}return;}
    const configure=event.target.closest('[data-configure-watch]'),startNow=event.target.closest('[data-start-watch]'),legacy=event.target.closest('[data-open-watch]');
    const watchButton=configure||startNow||legacy;
    if(watchButton){const eventId=watchButton.dataset.configureWatch||watchButton.dataset.startWatch||watchButton.dataset.openWatch;watchButton.disabled=true;try{const d=await request('/api/library/ppv-admin/watch-ticket',{method:'POST',body:JSON.stringify({event_id:eventId})});if(!d.url)throw Error('Não foi possível gerar o acesso administrativo ao Watch.');const target=new URL(d.url);if(startNow)target.searchParams.set('configure','start');else target.searchParams.set('configure','edit');location.href=target.toString();}catch(e){status(e.message,true);watchButton.disabled=false}return;}
    const rotate=event.target.closest('[data-rotate-watch]');if(rotate){if(!confirm('Renovar este link invalidará o endereço anterior. Continuar?'))return;rotate.disabled=true;try{const d=await request('/api/library/ppv-admin/watch/rotate',{method:'POST',body:JSON.stringify({event_id:rotate.dataset.rotateWatch})});status(d.watch_url?`Novo link criado: ${d.watch_url}`:'Configure JOJO_WATCH_URL no backend.');await load()}catch(e){status(e.message,true)}finally{rotate.disabled=false}}
  });
  function syncEditMode(){
    const billing=$('jojoPpvEditBilling')?.value||'single',single=billing==='single',subscription=!single;
    const event=$('jojoPpvEditEvent'),date=$('jojoPpvEditEventDate'),time=$('jojoPpvEditEventTime');
    $('jojoPpvEditEventWrap').hidden=!single;
    $('jojoPpvEditEventDateWrap').hidden=!single;
    $('jojoPpvEditDaysWrap').hidden=!single;
    $('jojoPpvEditMonthsWrap').hidden=!subscription;
    if(event)event.required=single;
    if(date)date.required=single;
    if(time)time.required=single;
    $('jojoPpvEditMonths').required=subscription;
    $('jojoPpvEditDescription').required=subscription;
  }
  function openProductDialog(product){
    if(!product||product.id==null)return;
    editProductId=String(product.id);
    const event=state.events.find(item=>String(item.event_id)===String(product.event_id))||null;
    const billing=product.billing_type==='subscription'?'subscription':'single';
    $('jojoPpvEditName').value=product.name||'';
    $('jojoPpvEditBilling').value=billing;
    fillEventSelect($('jojoPpvEditEvent'),'',[...state.events],String(product.event_id||''));
    $('jojoPpvEditEvent').value=String(product.event_id||'');
    $('jojoPpvEditEventDate').value=String(product.event_date||event?.event_date||'').slice(0,10);
    $('jojoPpvEditEventTime').value=product.event_starts_at?toInput(product.event_starts_at).slice(11,16):(event?.event_starts_at?toInput(event.event_starts_at).slice(11,16):'');
    $('jojoPpvEditPrice').value=(Number(product.price_cents||0)/100).toFixed(2);
    $('jojoPpvEditDays').value=product.access_days||'';
    $('jojoPpvEditMonths').value=product.access_months||Math.max(1,Math.ceil(Number(product.access_days||30)/30));
    $('jojoPpvEditImage').value=httpsUrl(product.image_url||event?.poster_url||event?.event_poster_url||'');
    $('jojoPpvEditDescription').value=product.description||'';
    $('jojoPpvProductEditFeedback').textContent='';
    syncEditMode();
    const dialog=$('jojoPpvProductDialog');
    if(dialog&&!dialog.open)dialog.showModal();
  }
  $('jojoPpvEditBilling')?.addEventListener('change',syncEditMode);
  $('jojoPpvEditEvent')?.addEventListener('change',()=>{
    const event=state.events.find(item=>String(item.event_id)===String($('jojoPpvEditEvent').value));
    if(event){$('jojoPpvEditEventDate').value=eventDateInput(event);$('jojoPpvEditEventTime').value=eventTimeInput(event);}
  });
  $('jojoPpvProductsRows')?.addEventListener('click',async event=>{
    const del=event.target.closest('[data-delete-product]');if(del){const p=state.products.find(x=>x.id===del.dataset.deleteProduct);if(!p)return;if(!confirm(`Excluir a oferta “${p.name}”?

Ela sairá do catálogo e não poderá receber novas compras. O histórico de pedidos e acessos será preservado.`))return;del.disabled=true;try{await request('/api/library/ppv-admin/products/delete',{method:'POST',body:JSON.stringify({product_id:p.id})});await load();status('Oferta excluída do catálogo. Histórico preservado.')}catch(e){status(e.message,true);del.disabled=false}return;}
    const toggle=event.target.closest('[data-toggle-product]');if(toggle){toggle.disabled=true;try{await request('/api/library/ppv-admin/products/toggle',{method:'POST',body:JSON.stringify({product_id:toggle.dataset.toggleProduct})});await load()}catch(e){status(e.message,true)}finally{toggle.disabled=false}return;}
    const edit=event.target.closest('[data-edit-product]');if(edit){const p=state.products.find(x=>x.id===edit.dataset.editProduct);if(p)openProductDialog(p)}
  });
  $('jojoPpvProductEditCancel')?.addEventListener('click',()=> $('jojoPpvProductDialog').close());
  $('jojoPpvProductEditForm')?.addEventListener('submit',async event=>{
    event.preventDefault();const b=event.submitter;b.disabled=true;
    try{
      syncEditMode('init');
      const billing=$('jojoPpvEditBilling').value;
      const original=state.products.find(p=>String(p.id)===String(editProductId));
      const scope=billing==='single'?'event':'custom';
      const scopeKey=billing==='single'?null:'coverage:events';
      const coverageRules=billing==='subscription'&&original?.billing_type==='subscription'
        ? productCoverageRules(original).filter(rule=>['event','exclude_event'].includes(rule?.type)) : [];
      const months=Number($('jojoPpvEditMonths').value||1);
      if(billing==='subscription'){
        if(!Number.isInteger(months)||months<1||months>120)throw Error('A duração da assinatura deve ser de 1 a 120 meses.');
        if(!$('jojoPpvEditDescription').value.trim())throw Error('Explique o que o comprador vai receber nesta assinatura.');
      }
      if(billing==='single'&&!$('jojoPpvEditEvent').value)throw Error('Selecione o evento para a compra única.');
      const selectedEvent=billing==='single'?state.events.find(e=>String(e.event_id)===$('jojoPpvEditEvent').value):null;
      const eventDate=billing==='single'?String($('jojoPpvEditEventDate').value||'').trim():'';
      const eventTime=billing==='single'?String($('jojoPpvEditEventTime').value||'').trim():'';
      if(billing==='single'&&!/^\d{4}-\d{2}-\d{2}$/.test(eventDate))throw Error('Escolha a data do evento no calendário.');
      if(billing==='single'&&!/^\d{2}:\d{2}$/.test(eventTime))throw Error('Escolha o horário de início em Brasília.');
      const eventStartsAt=billing==='single'?fromInput(eventDate+'T'+eventTime):null;
      const rawPrice=String($('jojoPpvEditPrice').value||'').trim();
      if(!rawPrice)throw Error('Informe o preço. Use R$ 0,00 para liberar gratuitamente.');
      const price=Number(rawPrice.replace(/\s/g,'').replace(',','.'));
      if(!Number.isFinite(price)||price<0)throw Error('O preço não pode ser negativo. R$ 0,00 é permitido.');
      await request('/api/library/ppv-admin/products/save',{method:'POST',body:JSON.stringify({
        product_id:editProductId,name:$('jojoPpvEditName').value.trim(),description:$('jojoPpvEditDescription').value.trim(),
        billing_type:billing,scope_type:scope,event_id:billing==='single'?$('jojoPpvEditEvent').value:null,
        event_date:billing==='single'?eventDate:null,event_starts_at:eventStartsAt,scope_key:scopeKey,coverage_rules:coverageRules,
        image_url:httpsUrl($('jojoPpvEditImage').value)||null,price_brl:price,
        access_days:billing==='subscription'?null:($('jojoPpvEditDays').value||null),
        access_months:billing==='subscription'?months:null
      })});
      $('jojoPpvProductDialog').close();await load();status('Oferta atualizada.');
    }catch(e){$('jojoPpvProductEditFeedback').textContent=e.message}finally{b.disabled=false}
  });
  $('jojoPpvProductDialog')?.addEventListener('close',()=>{editProductId='';$('jojoPpvProductEditForm')?.reset()});

  $('jojoPpvGrantsRows')?.addEventListener('click',async event=>{const b=event.target.closest('[data-revoke-grant]');if(!b)return;if(!confirm('Revogar este acesso PPV? O histórico será preservado.'))return;try{await request('/api/library/ppv-admin/grants/revoke',{method:'POST',body:JSON.stringify({grant_id:b.dataset.revokeGrant})});await load();status('Acesso revogado.')}catch(e){status(e.message,true)}});
  $('jojoPpvSessionsRows')?.addEventListener('click',async event=>{const b=event.target.closest('[data-revoke-session]');if(!b)return;if(!confirm('Encerrar esta sessão JOJO WATCH? O usuário precisará abrir o evento novamente.'))return;b.disabled=true;try{await request('/api/library/ppv-admin/sessions/revoke',{method:'POST',body:JSON.stringify({session_id:b.dataset.revokeSession})});await load();status('Sessão encerrada.')}catch(e){status(e.message,true);b.disabled=false}});
  $('jojoPpvEventPrev')?.addEventListener('click',()=>{page=Math.max(1,page-1);renderEvents()});
  $('jojoPpvEventNext')?.addEventListener('click',()=>{page=Math.min(Math.ceil(administrableEvents().length/PAGE_SIZE),page+1);renderEvents()});

  function companyKey(e){return String(e.company||'').trim().toLowerCase();}
  function groupKey(e){return `${companyKey(e)}:${String(e.show_name||'').trim().toLowerCase()}`;}

  function coverageKey(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();}
  function eventKind(e){
    const explicit=coverageKey(e?.event_type||e?.event_kind||'');
    if(['ppv','ple','premium live event'].includes(explicit))return 'ppv';
    if(['special','especial'].includes(explicit))return 'special';
    const text=coverageKey([e?.show_name,e?.title].join(' '));
    if(/\b(ppv|pay per view|premium live event|ple)\b/.test(text))return 'ppv';
    if(/\b(special|especial|especiais)\b/.test(text))return 'special';
    return 'weekly';
  }
  function productCoverageRules(p){return Array.isArray(p?.coverage_rules)?p.coverage_rules:[];}
  function coverageMatchesEvent(e,rules){
    const company=coverageKey(e?.company),show=coverageKey(e?.show_name),kind=eventKind(e),id=String(e?.event_id||'');
    const list=Array.isArray(rules)?rules:[];
    if(list.some(r=>r?.type==='exclude_event'&&String(r.event_id)===id))return false;
    return list.some(r=>{
      if(r?.type==='company')return company===coverageKey(r.company||r.value);
      if(r?.type==='show')return company===coverageKey(r.company)&&show===coverageKey(r.show_name||r.show);
      if(r?.type==='event_kind')return kind===String(r.event_type||r.value)&&(!r.company||company===coverageKey(r.company));
      if(r?.type==='event')return id===String(r.event_id);
      return false;
    });
  }
  function productCoversEvent(p,e){
    const rules=productCoverageRules(p),eventId=String(e?.event_id||'');
    if(rules.some(r=>r?.type==='exclude_event'&&String(r.event_id)===eventId))return false;
    if(rules.some(r=>r?.type==='event'&&String(r.event_id)===eventId))return true;
    const hasBroad=rules.some(r=>['company','show','event_kind'].includes(r?.type));
    if(hasBroad)return coverageMatchesEvent(e,rules);
    const company=coverageKey(e?.company),show=coverageKey(e?.show_name),scope=String(p?.scope_type||''),key=coverageKey(p?.scope_key);
    if(scope==='event')return String(p.event_id||'')===eventId;
    if(scope==='company')return key===company;
    if(scope==='show'||scope==='team')return key===coverageKey(String(e?.company||'')+':'+String(e?.show_name||''))||key===show;
    return false;
  }
  function renderOfferEventCoverage(event,preserve=true){
    const root=$('jojoPpvProductEventCoverage');if(!root)return;
    const previous=new Map([...root.querySelectorAll('[data-offer-event-subscription]')].map(input=>[input.dataset.offerEventSubscription,{checked:input.checked,initial:input.dataset.initialChecked}]));
    const button=$('jojoPpvProductEventCoverageToggle');
    if(!event){
      root.innerHTML='<p class="jojo-ppv-admin-empty">Selecione um evento primeiro para escolher quais assinaturas podem assistir.</p>';
      if(button)button.disabled=true;
      return;
    }
    if(button)button.disabled=false;
    const plans=state.products.filter(p=>p.billing_type==='subscription'&&p.active===true&&!p.deleted_at);
    if(!plans.length){root.innerHTML='<p class="jojo-ppv-admin-empty">Nenhuma assinatura ativa criada. Crie primeiro Bronze, Prata ou Ouro em “Ofertas e assinaturas”; depois volte aqui para selecionar os planos que cobrem este evento.</p>';return;}
    root.innerHTML=plans.map(p=>{
      const initial=productCoversEvent(p,event),saved=previous.get(String(p.id));
      const checked=preserve&&saved?saved.checked:initial;
      const baseline=preserve&&saved?saved.initial:String(initial);
      const months=Math.max(1,Number(p.access_months||1));
      const detail=months+' '+(months===1?'mês':'meses')+' · '+(Number(p.price_cents)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
      return '<label class="jojo-ppv-coverage-option"><input type="checkbox" data-offer-event-subscription="'+esc(p.id)+'" data-initial-checked="'+esc(baseline)+'" '+(checked?'checked':'')+'><span><b>'+esc(p.name)+'</b><small>'+esc(detail)+'</small></span></label>';
    }).join('');
  }
  async function saveOfferEventCoverage(eventId){
    const root=$('jojoPpvProductEventCoverage');if(!root||!eventId)return;
    const subscriptions=[...root.querySelectorAll('[data-offer-event-subscription]')]
      .filter(input=>input.checked!==(input.dataset.initialChecked==='true'))
      .map(input=>({product_id:input.dataset.offerEventSubscription,include:input.checked}));
    if(subscriptions.length)await request('/api/library/ppv-admin/events/coverage',{method:'POST',body:JSON.stringify({event_id:eventId,subscriptions})});
  }
  function renderEventSubscriptionPicker(item,preserve=true){
    const root=$('jojoPpvEventSubscriptions');if(!root)return;
    const existing=new Map([...root.querySelectorAll('[data-event-subscription]')].map(input=>[input.dataset.eventSubscription,{checked:input.checked,initial:input.dataset.initialChecked}]));
    const event=item||{event_id:editEventId,company:$('jojoPpvCompany')?.value,show_name:$('jojoPpvShow')?.value,title:$('jojoPpvTitle')?.value,event_type:$('jojoPpvEventType')?.value};
    const offers=state.products.filter(p=>p.billing_type==='subscription'&&p.active===true&&!p.deleted_at);
    if(!offers.length){root.innerHTML='<p class="jojo-ppv-admin-empty">Nenhum plano ativo criado ainda. Crie primeiro uma assinatura em “Ofertas e assinaturas”; depois ela aparecerá aqui para você marcar este evento.</p>';return;}
    root.innerHTML=offers.map(p=>{
      const initial=productCoversEvent(p,event);
      const saved=existing.get(String(p.id));
      const checked=preserve&&saved?saved.checked:initial;
      const baseline=preserve&&saved?saved.initial:String(initial);
      const months=Math.max(1,Number(p.access_months||1));
      const detail=months+' '+(months===1?'mês':'meses')+' · '+(Number(p.price_cents)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
      return '<label class="jojo-ppv-coverage-option"><input type="checkbox" data-event-subscription="'+esc(p.id)+'" data-initial-checked="'+esc(baseline)+'" '+(checked?'checked':'')+'><span><b>'+esc(p.name)+'</b><small>'+esc(detail)+'</small></span></label>';
    }).join('');
  }
  function eventScheduleText(e){return `${dateTime(e.event_starts_at||e.event_date)} · ${e.title}`;}
  function matchingGroupEvents(key){return futureEvents().filter(e=>groupKey(e)===String(key||'').toLowerCase()).sort((a,b)=>new Date(a.event_starts_at||a.event_date)-new Date(b.event_starts_at||b.event_date));}
  function matchingCompanyEvents(key){return futureEvents().filter(e=>companyKey(e)===String(key||'').toLowerCase()).sort((a,b)=>new Date(a.event_starts_at||a.event_date)-new Date(b.event_starts_at||b.event_date));}
  function updateProductPreview(){
    if(!$('jojoPpvPreviewName'))return;
    const billing=$('jojoPpvBilling')?.value||'single';
    const subscription=billing==='subscription';
    const event=subscription?null:state.events.find(e=>e.event_id===$('jojoPpvProductEvent')?.value);
    const price=Number(String($('jojoPpvPrice')?.value||'0').replace(/\s/g,'').replace(',','.'));
    const days=$('jojoPpvDays')?.value,months=$('jojoPpvMonths')?.value||'1';
    const description=$('jojoPpvProductDescription')?.value.trim();
    const automatic=subscription
      ? 'Plano de assinatura. Depois de criar, selecione este plano nos eventos que ele deve liberar.'
      : (event?'Compra única: acesso ao evento '+event.title+', com início em '+eventScheduleText(event)+'.':'Selecione um evento para ver o que será liberado.');
    $('jojoPpvPreviewName').textContent=$('jojoPpvProductName').value.trim()||'Nome da oferta';
    $('jojoPpvPreviewDescription').textContent=description||automatic;
    $('jojoPpvPreviewBilling').textContent=subscription?'ASSINATURA':'COMPRA ÚNICA';
    $('jojoPpvPreviewScope').textContent=subscription?'PLANO VINCULADO A EVENTOS':'EVENTO INDIVIDUAL';
    $('jojoPpvPreviewTarget').textContent=subscription?'Eventos escolhidos no cadastro de cada show':(event?event.title:'Selecione um evento');
    $('jojoPpvPreviewPrice').textContent=Number.isFinite(price)?price.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):'R$ 0,00';
    $('jojoPpvPreviewValidity').textContent=subscription?'Duração: '+months+' mês(es) · '+(Number(months)*30)+' dias':(days?'Validade: '+days+' dia(s)':'Sem expiração');
    const poster=$('jojoPpvPreviewPoster');if(poster){const url=httpsUrl($('jojoPpvImage')?.value||event?.poster_url||event?.event_poster_url||defaultBrandArtwork(event?.company,event?.show_name)||'');poster.hidden=!url;poster.style.display=url?'block':'none';if(url){poster.src=url;poster.onerror=()=>{poster.hidden=true;poster.style.display='none';};}else poster.removeAttribute('src');}
    const schedule=$('jojoPpvPreviewSchedule');
    if(schedule){
      schedule.textContent=subscription
        ? 'Nenhum evento é incluído automaticamente. Ao cadastrar/editar um evento, marque as assinaturas ativas que devem liberar aquele show.'
        : (event?'Programação do evento: '+eventScheduleText(event):'A programação e o horário vêm do evento selecionado.');
    }
  }
  function filteredMembers(){const q=$('jojoPpvMemberSearch')?.value.trim().toLocaleLowerCase('pt-BR')||'';return members.filter(m=>!q||String(m.name||'').toLocaleLowerCase('pt-BR').includes(q)||String(m.id||'').toLocaleLowerCase('pt-BR').includes(q));}
  function renderMembers(){
    const rows=$('jojoPpvMembersRows');if(!rows)return;const list=filteredMembers(),max=Math.max(1,Math.ceil(list.length/MEMBER_PAGE_SIZE));memberPage=Math.min(memberPage,max);const part=list.slice((memberPage-1)*MEMBER_PAGE_SIZE,memberPage*MEMBER_PAGE_SIZE);rows.replaceChildren();
    if(!part.length){rows.innerHTML='<p class="jojo-ppv-admin-empty">Nenhum membro encontrado.</p>';}
    part.forEach(m=>{const item=document.createElement('article');item.className='jojo-ppv-member-row';const avatar=m.avatar&&/^https:\/\//i.test(m.avatar)?`<img src="${esc(m.avatar)}" alt="" loading="lazy">`:'<span class="jojo-ppv-member-initial">'+esc(String(m.name||'?').slice(0,1).toUpperCase())+'</span>';item.innerHTML=`<div class="jojo-ppv-member-avatar">${avatar}</div><div class="jojo-ppv-member-main"><strong>${esc(m.name||'Membro')}</strong><small>${esc(m.id)} · ${esc(m.role||'member')}${m.online?' · Online':''}</small></div><button type="button" data-grant-member="${esc(m.id)}">Conceder acesso</button>`;rows.append(item)});
    $('jojoPpvMemberPageLabel').textContent=`Página ${memberPage} de ${max} · ${list.length} membros`;$('jojoPpvMemberPrev').disabled=memberPage<=1;$('jojoPpvMemberNext').disabled=memberPage>=max;
  }
  async function loadMembers(){const label=$('jojoPpvMembersStatus');if(label)label.textContent='Carregando membros JOJO Library…';const button=$('jojoPpvMembersRefresh');if(button)button.disabled=true;try{const d=await request('/api/library/ppv-admin/members');members=Array.isArray(d.members)?d.members:[];memberPage=1;renderMembers();if(label)label.textContent=`${members.length} membro(s) disponível(is) para concessão de acesso.`;}catch(e){if(label)label.textContent=e.message;}finally{if(button)button.disabled=false}}

  function syncEventOfferFields(){
    const enabled=$('jojoPpvCreateOffer')?.checked===true;
    const fields=$('jojoPpvEventOfferFields');if(fields)fields.hidden=!enabled;
    const price=$('jojoPpvEventOfferPrice');if(price)price.required=enabled;
    const help=$('jojoPpvEventOfferHelp');
    if(help)help.textContent='Cria somente uma compra avulsa vinculada a este evento. Assinaturas são criadas separadamente em “Ofertas e assinaturas” e vinculadas aqui pelo botão de cobertura.';
  }
  function updateEventCoverPreview(){
    const input=$('jojoPpvPoster'),results=$('jojoPpvCoverResults');if(!input||!results)return;
    const url=httpsUrl(input.value);let preview=results.querySelector('[data-cover-preview]');
    if(!url){preview?.remove();return;}
    if(!preview){preview=document.createElement('img');preview.dataset.coverPreview='1';preview.alt='Prévia da capa selecionada';preview.style.cssText='display:block;max-width:240px;max-height:150px;object-fit:contain;margin:8px 0;border-radius:8px';results.prepend(preview);}
    preview.src=url;preview.onerror=()=>{preview.remove();};
  }
  function renderCoverResults(items,message){
    const root=$('jojoPpvCoverResults');if(!root)return;root.replaceChildren();
    if(message){const p=document.createElement('p');p.textContent=message;root.append(p);}
    for(const item of items){
      const card=document.createElement('article');card.style.cssText='display:grid;grid-template-columns:100px minmax(0,1fr);gap:10px;align-items:center;padding:9px;margin:8px 0;border:1px solid #59476d;border-radius:8px;background:#211b2b';
      const img=document.createElement('img');img.src=item.preview||item.url;img.alt='';img.loading='lazy';img.style.cssText='width:100px;height:76px;object-fit:contain;background:#100d18;border-radius:5px';
      const info=document.createElement('div'),title=document.createElement('strong'),meta=document.createElement('small'),source=document.createElement('a'),choose=document.createElement('button');
      title.textContent=item.title||'Imagem';meta.textContent=[item.author,item.license].filter(Boolean).join(' · ')||'Licença/autoria não identificada; confira a página de origem.';
      source.textContent='Origem da imagem ↗';source.href=item.source||item.url;source.target='_blank';source.rel='noopener noreferrer';source.style.display='block';
      choose.type='button';choose.textContent='Usar esta capa';choose.addEventListener('click',()=>{$('jojoPpvPoster').value=item.url;updateEventCoverPreview();});
      info.append(title,meta,source,choose);card.append(img,info);root.append(card);
    }
  }
  async function searchEventCovers(){
    const button=$('jojoPpvCoverSearch'),title=$('jojoPpvTitle')?.value.trim(),wiki=httpsUrl($('jojoPpvWikipedia')?.value);
    if(!title&&!wiki)return renderCoverResults([],'Informe o nome do evento ou uma página da Wikipedia.');
    if(button)button.disabled=true;renderCoverResults([],'Buscando imagens na Wikimedia Commons…');
    const items=[];
    try{
      if(wiki){
        try{
          const u=new URL(wiki);if(!/^[a-z]{2,3}\.wikipedia\.org$/i.test(u.hostname)||!u.pathname.startsWith('/wiki/'))throw Error('URL Wikipedia inválida.');
          const page=decodeURIComponent(u.pathname.slice(6).replace(/_/g,' '));
          const api='https://'+u.hostname+'/w/api.php?action=query&titles='+encodeURIComponent(page)+'&prop=pageimages&format=json&pithumbsize=900&origin=*';
          const response=await fetch(api,{cache:'no-store'}),data=await response.json(),pages=Object.values(data.query?.pages||{});
          const image=pages.find(x=>x.thumbnail?.source)?.thumbnail?.source;
          if(image)items.push({url:image,preview:image,title:'Imagem principal da Wikipedia',source:wiki,author:'Wikipedia',license:'Verifique a licença na página de origem.'});
        }catch(e){console.warn('[PPV cover] Wikipedia:',e.message);}
      }
      const query=title||decodeURIComponent(new URL(wiki).pathname.slice(6).replace(/_/g,' '));
      const api='https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch='+encodeURIComponent(query+' filetype:bitmap')+'&gsrnamespace=6&gsrlimit=12&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=640&format=json&origin=*';
      const response=await fetch(api,{cache:'no-store'});if(!response.ok)throw Error('Wikimedia Commons indisponível.');const data=await response.json();
      for(const page of Object.values(data.query?.pages||{})){
        const info=page.imageinfo?.[0];if(!info?.url)continue;
        const meta=info.extmetadata||{},artist=String(meta.Artist?.value||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
        const license=String(meta.LicenseShortName?.value||meta.UsageTerms?.value||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
        items.push({url:info.url,preview:info.thumburl||info.url,title:page.title.replace(/^File:/,''),source:'https://commons.wikimedia.org/wiki/'+encodeURIComponent(page.title.replace(/ /g,'_')),author:artist,license});
      }
      renderCoverResults(items,items.length?'Selecione uma imagem. Confira autoria e licença antes de salvar.':'Nenhuma imagem encontrada. Tente outro nome ou informe uma URL HTTPS.');
    }catch(e){renderCoverResults(items,'Busca indisponível: '+e.message);}
    finally{if(button)button.disabled=false;}
  }
  function normalizeMetadataText(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();}
  async function loadEventMetadataCatalog(){
    if(!eventMetadataCatalogPromise){
      const files=['updates.json','config/schedule_exceptions.json','config/ppv_wikipedia_reference.json'];
      eventMetadataCatalogPromise=Promise.all(files.map(async file=>{
        const response=await fetch(EVENT_METADATA_BASE+file,{mode:'cors',credentials:'omit',cache:'force-cache'});
        if(!response.ok)throw Error('Catálogo '+file+' indisponível (HTTP '+response.status+').');
        const data=await response.json();return Array.isArray(data.events)?data.events:[];
      })).then(groups=>groups.flat()).catch(error=>{eventMetadataCatalogPromise=null;throw error;});
    }
    return eventMetadataCatalogPromise;
  }
  function metadataPoster(item){
    const sources=Array.isArray(item.sources)?item.sources:[];
    const source=sources.find(x=>httpsUrl(x.thumbnail||x.poster_url||x.poster));
    return httpsUrl(item.poster_url||item.poster||item.thumbnail||item.cover_url||item.card_url||source?.thumbnail||source?.poster_url||'');
  }
  function applyEventMetadata(item){
    $('jojoPpvCompany').value=String(item.company||'other').toLowerCase();
    $('jojoPpvShow').value=String(item.show||item.brand||'');
    $('jojoPpvTitle').value=String(item.title||item.name||'');
    const date=String(item.event_date||item.date||'').slice(0,10);
    if(/^\d{4}-\d{2}-\d{2}$/.test(date))$('jojoPpvDate').value=date;
    const start=item.event_starts_at||item.start_at||item.event_start||item.starts_at||'';
    if(start&&Number.isFinite(new Date(start).getTime()))$('jojoPpvStarts').value=toInput(start);
    const poster=metadataPoster(item);if(poster)$('jojoPpvPoster').value=poster;
    const official=httpsUrl(item.official_url||'');if(official)$('jojoPpvOfficial').value=official;
    const wiki=String(item.wikipedia_url||item.referenceUrl||item.reference_url||'');
    if(httpsUrl(wiki)&&/^[a-z]{2,3}\.wikipedia\.org$/i.test(new URL(wiki).hostname))$('jojoPpvWikipedia').value=wiki;
    updateEventCoverPreview();
    $('jojoPpvEventFeedback').textContent=start?'Dados encontrados. Confira os campos antes de salvar.':'Dados encontrados. A fonte não informa o horário; preencha o horário de Brasília antes de salvar.';
  }
  function renderEventMetadataMatches(rows,message){
    const root=$('jojoPpvEventLookupResults');if(!root)return;root.replaceChildren();
    if(message){const p=document.createElement('p');p.className='jojo-ppv-admin-help';p.textContent=message;root.append(p);}
    rows.forEach(item=>{
      const button=document.createElement('button');button.type='button';button.className='jojo-ppv-meta-choice';
      const when=String(item.event_date||item.date||'').slice(0,10);
      button.textContent=[item.company||'',item.title||item.name||'',when].filter(Boolean).join(' · ');
      button.addEventListener('click',()=>{applyEventMetadata(item);root.replaceChildren();});root.append(button);
    });
  }
  async function searchEventMetadata(){
    const button=$('jojoPpvLookupEvent'),query=String($('jojoPpvTitle')?.value||'').trim();
    if(query.length<3)return renderEventMetadataMatches([],'Digite pelo menos 3 caracteres do nome do show/PPV.');
    if(button)button.disabled=true;renderEventMetadataMatches([],'Buscando no catálogo atual e nas referências históricas…');
    try{
      const rows=await loadEventMetadataCatalog(),q=normalizeMetadataText(query),tokens=q.split(' ').filter(Boolean),matches=[];
      for(const item of rows){
        const title=normalizeMetadataText(item.title||item.name),show=normalizeMetadataText(item.show||item.brand),company=normalizeMetadataText(item.company),date=String(item.date||item.event_date||'').slice(0,10);
        const hay=[title,show,company,date].join(' ');let score=0;
        if(title===q)score=120;else if(title.startsWith(q))score=95;else if(title.includes(q))score=75;else if(tokens.every(token=>hay.includes(token)))score=45;
        if(score)matches.push({item,score,completeness:[item.official_url,item.thumbnail,item.poster,item.event_starts_at,item.referenceUrl].filter(Boolean).length});
      }
      matches.sort((a,b)=>b.score-a.score||b.completeness-a.completeness);
      const unique=new Map();
      for(const match of matches){const item=match.item,key=[String(item.company||''),String(item.date||item.event_date||''),normalizeMetadataText(item.title||item.name)].join('|');if(!unique.has(key))unique.set(key,item);}
      const result=[...unique.values()].slice(0,12);
      renderEventMetadataMatches(result,result.length?'Escolha o evento correto para preencher empresa, brand, data, capa e links. O horário não é inventado; confira antes de salvar.':'Nenhum evento correspondente. Tente parte do nome ou use a busca de capa.');
    }catch(error){renderEventMetadataMatches([],'Não foi possível consultar os catálogos: '+error.message);}
    finally{if(button)button.disabled=false;}
  }
  function mountBrandShortcuts(){
    const company=$('jojoPpvCompany'),show=$('jojoPpvShow'),title=$('jojoPpvTitle');
    if(!company||!show||!title||$('jojoPpvBrandShortcuts'))return;
    const wrap=document.createElement('div');wrap.id='jojoPpvBrandShortcuts';wrap.className='jojo-ppv-brand-shortcuts wide';
    const heading=document.createElement('strong');heading.textContent='Atalhos rápidos · logos das marcas';wrap.append(heading);
    const presets=[
      ['RAW','WWE','Monday Night RAW','Monday Night RAW','https://commons.wikimedia.org/wiki/Special:FilePath/WWE_RAW_Logo_2025.svg'],
      ['SMACKDOWN','WWE','Friday Night SmackDown','Friday Night SmackDown','https://commons.wikimedia.org/wiki/Special:FilePath/WWE_SmackDown_%282024%29_Logo.svg'],
      ['NXT','WWE','WWE NXT','WWE NXT','https://commons.wikimedia.org/wiki/Special:FilePath/WWE_NXT_2024_Logo.svg'],
      ['TNA','TNA','TNA iMPACT!','TNA iMPACT!','https://commons.wikimedia.org/wiki/Special:FilePath/TNA_Wrestling_%282024%29_Logo.svg'],
      ['DYNAMITE','AEW','AEW Dynamite','AEW Dynamite','https://commons.wikimedia.org/wiki/Special:FilePath/AEW_Dynamite_logo_%28simplified%29.jpg'],
      ['COLLISION','AEW','AEW Collision','AEW Collision','https://commons.wikimedia.org/wiki/Special:FilePath/All_Elite_Wrestling_logo_2024.svg'],
      ['ROH','ROH','ROH HonorClub','ROH HonorClub','https://commons.wikimedia.org/wiki/Special:FilePath/RING_OF_HONOR_WRESTLING_HONOR_CLUB_TV_LOGO.jpg']
    ];
    for(const [mark,brand,brandShow,eventTitle,logo] of presets){
      const button=document.createElement('button');button.type='button';button.className='jojo-ppv-brand-preset';button.setAttribute('aria-label','Usar '+brandShow);
      const image=document.createElement('img');image.src=logo;image.alt=brandShow;image.loading='lazy';image.referrerPolicy='no-referrer';
      image.onerror=()=>{image.hidden=true;button.classList.add('jojo-ppv-brand-fallback')};
      const label=document.createElement('span');label.textContent=mark;
      button.append(image,label);
      button.addEventListener('click',()=>{
        company.value=brand;show.value=brandShow;title.value=eventTitle;
        $('jojoPpvEventType').value='weekly';
        const poster=$('jojoPpvPoster');if(poster){poster.value=logo;poster.dataset.autoBrandArtwork=logo;updateEventCoverPreview();}
        [company,show,title].forEach(input=>input.dispatchEvent(new Event('input',{bubbles:true})));
        button.parentElement.querySelectorAll('button').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
      });
      wrap.append(button);
    }
    const showLabel=show.closest('label');
    (showLabel||company.closest('label'))?.insertAdjacentElement('afterend',wrap);
  }
  function openEventDialog(item){
    mountBrandShortcuts();
    editEventId=item?.event_id||'';$('jojoPpvEventDialogTitle').textContent=item?'Editar evento':'Cadastrar evento';
    $('jojoPpvCompany').value=item?.company||'';$('jojoPpvShow').value=item?.show_name||'';$('jojoPpvTitle').value=item?.title||'';
    $('jojoPpvEventType').value=['weekly','ppv','special'].includes(item?.event_type)?item.event_type:'weekly';
    $('jojoPpvDate').value=item?.event_date?String(item.event_date).slice(0,10):'';$('jojoPpvStarts').value=toInput(item?.event_starts_at);
    $('jojoPpvPoster').value=item?.poster_url||'';$('jojoPpvPoster').dataset.autoBrandArtwork='';$('jojoPpvWikipedia').value=item?.wikipedia_url||'';$('jojoPpvOfficial').value=item?.official_url||'';$('jojoPpvCoverResults')?.replaceChildren();$('jojoPpvEventLookupResults')?.replaceChildren();if(!item?.poster_url)syncEventBrandArtwork();updateEventCoverPreview();
    $('jojoPpvPublish').value=toInput(item?.publish_at);$('jojoPpvOpen').value=toInput(item?.access_open_at);
    $('jojoPpvClose').value=toInput(item?.access_close_at);$('jojoPpvFeatured').checked=item?.featured===true;
    $('jojoPpvOrder').value=item?.display_order??0;$('jojoPpvEventFeedback').textContent='';
    $('jojoPpvCreateOffer').checked=false;$('jojoPpvCreateOfferWrap').hidden=!!item;$('jojoPpvEventOfferFields').hidden=true;
    $('jojoPpvEventOfferPrice').value='1.00';$('jojoPpvEventOfferDescription').value='';syncEventOfferFields();
    const subscriptionsPanel=$('jojoPpvEventSubscriptionsWrap'),subscriptionsButton=$('jojoPpvEventSubscriptionsToggle');
    if(subscriptionsPanel)subscriptionsPanel.hidden=true;
    if(subscriptionsButton){subscriptionsButton.textContent='＋ Assinaturas que cobrem este evento';subscriptionsButton.setAttribute('aria-expanded','false');}
    renderEventSubscriptionPicker(item,false);
    $('jojoPpvEventDialog').showModal();
  }
  $('jojoPpvCreateEventFromOffer')?.addEventListener('click',()=>{
    const typed=String($('jojoPpvProductEventSearch')?.value||'').trim();
    pendingProductEventTitle=typed||'__CUSTOM_EVENT__';
    pendingProductEventSelectId='jojoPpvProductEvent';
    openEventDialog(null);
    if(typed)$('jojoPpvTitle').value=typed;
    $('jojoPpvEventFeedback').textContent='Preencha livremente a empresa, o show/brand ou confronto, o nome do evento, a data e o horário de Brasília.';
    $('jojoPpvCompany').focus();
  });
  function futureEvents(){
    const now=Date.now();
    const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now));
    const events=state.events.filter(e=>{
      if(e.archived_at||e.watch_ended_at)return false;
      const close=e.access_close_at?new Date(e.access_close_at).getTime():NaN;
      if(Number.isFinite(close)&&close<=now)return false;
      if(e.watch_enabled&&(!Number.isFinite(close)||close>now))return true;
      const starts=e.event_starts_at?new Date(e.event_starts_at).getTime():NaN;
      if(Number.isFinite(starts))return starts>=now;
      const date=String(e.event_date||'').slice(0,10);
      return /^\d{4}-\d{2}-\d{2}$/.test(date)&&date>=today;
    });
    const eventStamp=e=>{
      const starts=e.event_starts_at?Date.parse(e.event_starts_at):NaN;
      if(Number.isFinite(starts))return starts;
      const date=String(e.event_date||'').slice(0,10);
      return /^\d{4}-\d{2}-\d{2}$/.test(date)?Date.parse(date+'T00:00:00-03:00'):Number.MAX_SAFE_INTEGER;
    };
    // Strict chronological order: the soonest upcoming show always comes first.
    return events.sort((a,b)=>eventStamp(a)-eventStamp(b)||
      String(a.title||'').localeCompare(String(b.title||''),'pt-BR'));
  }
  function administrableEvents(){
    const now=Date.now(), recentStart=now-24*60*60*1000;
    const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now));
    const events=state.events.filter(e=>{
      if(e.archived_at||e.watch_ended_at)return false;
      const close=e.access_close_at?new Date(e.access_close_at).getTime():NaN;
      if(Number.isFinite(close)&&close<=now)return false;
      if(e.watch_enabled&&(!Number.isFinite(close)||close>now))return true;
      const starts=e.event_starts_at?new Date(e.event_starts_at).getTime():NaN;
      if(Number.isFinite(starts))return starts>=recentStart;
      const date=String(e.event_date||'').slice(0,10);
      return /^\d{4}-\d{2}-\d{2}$/.test(date)&&date>=today;
    });
    const eventStamp=e=>{
      const starts=e.event_starts_at?Date.parse(e.event_starts_at):NaN;
      if(Number.isFinite(starts))return starts;
      const date=String(e.event_date||'').slice(0,10);
      return /^\d{4}-\d{2}-\d{2}$/.test(date)?Date.parse(date+'T00:00:00-03:00'):Number.MAX_SAFE_INTEGER;
    };
    // The catalog can contain an auto-imported and a manually created copy of the same show.
    // Keep the copy with an active offer so management and manual grants target the correct event_id.
    const unique=new Map();
    for(const event of events){
      const starts=eventStamp(event);
      const identity=[companyKey(event),coverageKey(event.title),Number.isFinite(starts)?String(starts):String(event.event_date||'')].join('|');
      const previous=unique.get(identity);
      const score=item=>(Number(item.product_count)||0)*100+(item.watch_enabled?10:0)+(item.watch_url?1:0);
      if(!previous||score(event)>score(previous))unique.set(identity,event);
    }
    return [...unique.values()].sort((a,b)=>eventStamp(a)-eventStamp(b)||
      String(a.title||'').localeCompare(String(b.title||''),'pt-BR'));
  }
  function fillSelects(){
    const entries=futureEvents();
    prepareEventSearch('jojoPpvProductEvent','jojoPpvProductEventSearch',futureEvents,()=>{const chosen=state.events.find(e=>String(e.event_id)===String($('jojoPpvProductEvent').value));setOfferEventDateTime('jojoPpvProductEvent',chosen);renderOfferEventCoverage(chosen,false);updateProductPreview();});
    const select=$('jojoPpvProductEvent'),old=select.value;
    fillEventSelect(select,'jojoPpvProductEventSearch',entries,old);
    const chosen=state.events.find(e=>e.event_id===select.value);
    if(chosen&&!$('jojoPpvProductEventDate').value)setOfferEventDateTime('jojoPpvProductEvent',chosen);
    const activeOffers=state.products.filter(p=>p.active===true&&!p.deleted_at);
    const now=Date.now();
    const grantEntries=administrableEvents().filter(e=>activeOffers.some(p=>productCoversEvent(p,e)));
    const grant=$('jojoPpvGrantEvent');
    if(grant){
      prepareEventSearch('jojoPpvGrantEvent','jojoPpvGrantEventSearch',()=>{const active=state.products.filter(p=>p.active===true&&!p.deleted_at);return administrableEvents().filter(e=>active.some(p=>productCoversEvent(p,e)));},()=>{});
      const oldGrant=grant.value;
      fillEventSelect(grant,'jojoPpvGrantEventSearch',grantEntries,oldGrant);
    }
    updateProductPreview();
  }
  function renderEvents(){
    const manageable=administrableEvents();const rows=$('jojoPpvEventsRows'),max=Math.max(1,Math.ceil(manageable.length/PAGE_SIZE));page=Math.min(page,max);
    const part=manageable.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE);
    rows.innerHTML=part.length?'':'<p class="jojo-ppv-admin-empty">Nenhum evento futuro ou iniciado recentemente cadastrado. Importe novidades ou cadastre manualmente.</p>';
    part.forEach(e=>{
      const article=document.createElement('article');article.className='jojo-ppv-admin-event';
      const autoEnded=!!e.watch_ended_at||(e.access_close_at&&new Date(e.access_close_at).getTime()<=Date.now());
      const live=!!e.watch_enabled&&!autoEnded;
      article.innerHTML=`<div class="jojo-ppv-admin-event-image">${e.poster_url?`<img src="${esc(e.poster_url)}" alt="" loading="lazy">`:'🎟️'}</div><div class="jojo-ppv-admin-event-main"><strong>${esc(e.title)}</strong><small>${esc(e.company)} · ${esc(eventScheduleText(e))} · ${eventKind(e)==='ppv'?'PPV':eventKind(e)==='special'?'Especial':'Show semanal'} · ${e.featured?'⭐ Destaque':'Sem destaque'}</small><small>Publicação: ${e.publish_at?esc(dateTime(e.publish_at)):'Imediata'} · Venda: ${e.sale_enabled?'Publicada':'Rascunho'} · ${Number(e.product_count)||0} oferta(s)</small><small>${e.access_close_at?'Encerramento Brasília: '+esc(dateTime(e.access_close_at)):(e.watch_url?'Link Watch configurado':'Link Watch pendente de domínio-base')}</small></div><span class="jojo-ppv-live-state ${live?'is-live':''}">${autoEnded?'■ ENCERRADO':live?'● AO VIVO':'○ OFFLINE'}</span><div class="jojo-ppv-admin-actions"><button type="button" data-edit-event="${esc(e.event_id)}">Editar</button><button type="button" data-configure-watch="${esc(e.event_id)}" ${e.watch_url?'':'disabled'}>Configurar transmissão</button><button type="button" data-start-watch="${esc(e.event_id)}" ${e.watch_url?'':'disabled'}>${live?'Abrir transmissão':'▶ Iniciar agora'}</button><button type="button" data-end-event="${esc(e.event_id)}" ${live?'':'disabled'}>Encerrar</button><button type="button" data-copy-watch="${esc(e.event_id)}" ${e.watch_url?'':'disabled'}>Copiar link</button><button type="button" data-rotate-watch="${esc(e.event_id)}">Gerar / renovar link</button><button type="button" data-delete-event="${esc(e.event_id)}">Excluir evento</button></div>`;
      rows.append(article);
    });
    $('jojoPpvEventPageLabel').textContent=`Página ${page} de ${max} · ${manageable.length} eventos na programação (inclui iniciados nas últimas 24h)`;
    $('jojoPpvEventPrev').disabled=page<=1;$('jojoPpvEventNext').disabled=page>=max;
  }
  function productCoverageLabel(p){
    const rules=productCoverageRules(p);
    const labels=rules.map(r=>{
      if(r.type==='company')return String(r.company||'').toUpperCase()+' · todos os shows';
      if(r.type==='show')return String(r.company||'').toUpperCase()+' · '+String(r.show_name||r.show||'');
      if(r.type==='event_kind')return (r.company?String(r.company).toUpperCase()+' · ':'')+({weekly:'Shows semanais',ppv:'PPVs / Premium Live Events',special:'Especiais'}[r.event_type]||r.event_type);
      if(r.type==='event'){const e=state.events.find(item=>String(item.event_id)===String(r.event_id));return e?e.title:'Evento específico vinculado';}
      if(r.type==='exclude_event'){const e=state.events.find(item=>String(item.event_id)===String(r.event_id));return 'Exclui '+(e?e.title:'um evento');}
      return '';
    }).filter(Boolean);
    if(labels.length)return labels.join(' + ');
    if(p.scope_type==='company'&&p.scope_key)return String(p.scope_key).toUpperCase()+' · todos os shows';
    if(['show','team'].includes(p.scope_type)&&p.scope_key)return String(p.scope_key);
    return 'Nenhum evento associado ainda';
  }
  function renderProducts(){
    const rows=$('jojoPpvProductsRows');if(!rows)return;
    rows.innerHTML=state.products.length?'':'<p class="jojo-ppv-admin-empty">Nenhuma oferta criada.</p>';
    state.products.forEach(p=>{
      const event=state.events.find(item=>String(item.event_id)===String(p.event_id));
      const image=httpsUrl(p.image_url||p.event_poster_url||p.poster_url||event?.poster_url||event?.event_poster_url||'');
      const article=document.createElement('article');article.className='jojo-ppv-admin-row';
      article.innerHTML=`<div>${image?`<img src="${esc(image)}" alt="" style="width:64px;height:42px;object-fit:contain;background:#100d18;border-radius:6px;vertical-align:middle;margin-right:8px" onerror="this.remove()">`:''}<strong>${esc(p.name)}</strong><small>${esc(p.event_title||(p.scope_type==='custom'?productCoverageLabel(p):p.scope_type+': '+p.scope_key))} · ${(Number(p.price_cents)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})} · ${p.billing_type==='subscription'?Math.max(1,Number(p.access_months||Math.ceil(Number(p.access_days||30)/30)))+' mês(es)':p.access_days?esc(p.access_days)+' dias':'Sem expiração'}</small></div><span class="${p.active?'is-active':'is-paused'}">${p.active?'Ativa':'Pausada'}</span><div class="jojo-ppv-admin-actions"><button type="button" data-edit-product="${esc(p.id)}">Editar</button><button type="button" data-toggle-product="${esc(p.id)}">${p.active?'Pausar':'Ativar'}</button><button type="button" data-delete-product="${esc(p.id)}">Excluir</button></div>`;
      rows.append(article);
    });
  }
  function auditCoverageRules(item){return Array.isArray(item?.entitlement_coverage_rules)&&item.entitlement_coverage_rules.length?item.entitlement_coverage_rules:(Array.isArray(item?.coverage_rules)?item.coverage_rules:[]);}
  function auditMatchesKind(item,kind){
    const rules=auditCoverageRules(item).filter(r=>r?.type!=='exclude_event');
    if(rules.some(r=>r.type==='event_kind'&&r.event_type===kind))return true;
    if(rules.some(r=>r.type==='company'))return true;
    if(rules.some(r=>r.type==='show'))return kind==='weekly';
    if(item.scope_type==='company')return true;
    if(item.scope_type==='show'||item.scope_type==='team')return kind==='weekly';
    return eventKind(item)===kind;
  }
  function auditCoverageText(item){
    const rules=auditCoverageRules(item);
    const labels=rules.map(r=>{
      if(r.type==='company')return String(r.company||'').toUpperCase()+' · todos';
      if(r.type==='show')return String(r.company||'').toUpperCase()+' · '+String(r.show_name||r.show||'');
      if(r.type==='event_kind')return (r.company?String(r.company).toUpperCase()+' · ':'')+({weekly:'Shows semanais',ppv:'PPVs',special:'Especiais'}[r.event_type]||r.event_type);
      if(r.type==='event')return 'Evento específico '+r.event_id;
      if(r.type==='exclude_event')return 'Exclui '+r.event_id;
      return '';
    }).filter(Boolean);
    return labels.join(' + ')||String(item.scope_type||'')+': '+String(item.scope_key||'');
  }
  function renderGrants(){
    const rows=$('jojoPpvGrantsRows');if(!rows)return;
    const filter=$('jojoPpvAuditFilter')?.value||'all';
    const query=String($('jojoPpvAuditSearch')?.value||'').trim().toLocaleLowerCase('pt-BR');
    const purchases=(state.purchases||[]).map(item=>({...item,_auditType:'purchase'}));
    const grants=(state.grants||[]).map(item=>({...item,_auditType:'access'}));
    const currentGrants=grants.filter(g=>g.event_ended!==true);
    let items=filter==='purchases'?purchases:filter==='access'?currentGrants.filter(g=>g.status==='active'&&(!g.valid_until||new Date(g.valid_until).getTime()>Date.now())):
      filter==='manual'?currentGrants.filter(g=>g.source==='manual'):
      filter==='ppv'?purchases.concat(currentGrants).filter(item=>auditMatchesKind(item,'ppv')):
      filter==='weekly'?purchases.concat(currentGrants).filter(item=>auditMatchesKind(item,'weekly')):
      purchases.concat(currentGrants);
    if(query)items=items.filter(item=>[item.member_name,item.member_id,item.customer_email,item.event_title,item.product_name,item.scope_key,item.payment_id,item.order_id,item.id,item.source,item.note].join(' ').toLocaleLowerCase('pt-BR').includes(query));
    items.sort((x,y)=>new Date(y.paid_at||y.purchased_at||y.created_at||0)-new Date(x.paid_at||x.purchased_at||x.created_at||0));
    rows.innerHTML=items.length?'':'<p class="jojo-ppv-admin-empty">Nenhum registro corresponde ao filtro.</p>';
    items.forEach(item=>{
      const article=document.createElement('article');article.className='jojo-ppv-admin-row jojo-ppv-audit-card';
      if(item._auditType==='purchase'){
        const statusMap={paid:'Pagamento confirmado',pending:'PIX pendente',expired:'PIX expirado',failed:'Pagamento falhou'};
        const amount=Number(item.price_brl||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
        const bought=item.paid_at||item.purchased_at;
        const accessExpired=item.valid_until&&new Date(item.valid_until).getTime()<=Date.now();
        const accessLabel=item.access_status==='active'?(accessExpired?'Acesso expirado':'Acesso concedido'):item.access_status==='revoked'?'Acesso revogado':'Sem acesso entregue';
        const eventLabel=[item.company,item.show_name,item.event_title].filter(Boolean).join(' · ')||item.scope_key||'Assinatura geral';
        article.innerHTML='<div><strong>'+esc(item.member_name||item.member_id||'Membro sem identificação')+'</strong><small>'+esc(eventLabel)+' · '+esc(item.product_name||'Oferta removida')+'</small><small>'+esc(item.member_id||'')+' · '+esc(item.customer_email||'')+'</small><small>Compra: '+esc(dateTime(bought))+' · '+esc(amount)+'</small></div><span class="'+(item.order_status==='paid'?'is-active':'is-paused')+'">'+esc(statusMap[item.order_status]||item.order_status||'Pedido')+'</span><div class="jojo-ppv-admin-actions"><span>'+esc(accessLabel)+'</span></div><details class="jojo-ppv-audit-details"><summary>Ficha completa</summary><p>Pedido: '+esc(item.order_id||'—')+'</p><p>Pagamento Mercado Pago: '+esc(item.payment_id||'—')+'</p><p>Produto: '+esc(item.product_name||'—')+' · '+esc(item.billing_type||'—')+'</p><p>Evento / cobertura: '+esc(eventLabel)+'</p><p>Cobertura contratada: '+esc(auditCoverageText(item))+'</p><p>Tipo: '+esc(auditMatchesKind(item,'ppv')?'PPV / assinatura inclui PPV':auditMatchesKind(item,'weekly')?'Show semanal / assinatura inclui shows':'Especial')+'</p><p>Pagamento: '+esc(item.order_status||'—')+' · confirmado em '+esc(dateTime(item.paid_at))+'</p><p>Acesso: '+esc(accessLabel)+' · válido até '+esc(item.valid_until?dateTime(item.valid_until):'sem validade configurada')+'</p><p>ID do membro: '+esc(item.member_id||'—')+'</p><p>E-mail de recibo: '+esc(item.customer_email||'—')+'</p></details>';
      }else{
        const expired=item.valid_until&&new Date(item.valid_until).getTime()<=Date.now();
        const status=item.status==='revoked'?'Revogado':expired?'Expirado':'Ativo';
        const eventLabel=item.event_title||item.scope_key||'Cobertura da assinatura';
        article.innerHTML='<div><strong>'+esc(item.member_name||item.member_id||'Membro')+'</strong><small>'+esc(eventLabel)+' · '+esc(item.member_id||'')+'</small><small>'+esc(item.source==='manual'?'Cortesia / autorização manual':'Acesso de compra')+' · concedido em '+esc(dateTime(item.created_at||item.valid_from))+'</small></div><span class="'+(status==='Ativo'?'is-active':'is-paused')+'">'+esc(status)+'</span><div class="jojo-ppv-admin-actions">'+(item.status==='active'&&!expired?'<button type="button" data-revoke-grant="'+esc(item.id)+'">Revogar acesso</button>':'')+'</div><details class="jojo-ppv-audit-details"><summary>Ficha completa</summary><p>Autorização: '+esc(item.id||'—')+'</p><p>Origem: '+esc(item.source||'—')+' · Responsável: '+esc(item.created_by||'sistema')+'</p><p>Evento: '+esc(eventLabel)+'</p><p>Validade: '+esc(item.valid_until?dateTime(item.valid_until):'sem validade definida')+'</p><p>Observação: '+esc(item.note||'—')+'</p><p>Produto: '+esc(item.product_name||'—')+'</p><p>Cobertura: '+esc(auditCoverageText(item))+'</p></details>';
      }
      rows.append(article);
    });
  }
  function renderSessions(){
    const rows=$('jojoPpvSessionsRows');if(!rows)return;
    const active=state.sessions;rows.innerHTML=active.length?'':'<p class="jojo-ppv-admin-empty">Nenhuma sessão ativa no momento.</p>';
    active.forEach(item=>{
      const article=document.createElement('article');article.className='jojo-ppv-admin-row';
      const created=item.created_at?new Date(item.created_at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'—';
      const expires=item.expires_at?new Date(item.expires_at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'—';
      const type=item.is_admin?'Sessão administrativa':'Visualização';
      article.innerHTML=`<div><strong>${esc(item.member_name||item.member_id)}</strong><small>${esc(item.event_title||'Sessão PPV geral')} · ${esc(item.member_id)} · ${type}</small><small>Início: ${esc(created)} · Expira: ${esc(expires)}</small></div><span class="${item.is_admin?'is-paused':'is-active'}">${item.is_admin?'Admin':'Ativa'}</span><div class="jojo-ppv-admin-actions"><button type="button" data-revoke-session="${esc(item.session_id)}">Encerrar sessão</button></div>`;
      rows.append(article);
    });
  }
  async function repairKnownNxtDate(data){
    const events=Array.isArray(data?.events)?data.events:[];
    const products=(Array.isArray(data?.products)?data.products:[]).filter(p=>!p.deleted_at);
    const normal=value=>String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
    const event=events.find(item=>normal(item.company)==='wwe'&&
      (normal(item.show_name)==='nxt'||normal(item.title)==='wwe nxt')&&
      normal(item.event_type)==='weekly'&&eventDateInput(item)==='2026-12-07'&&eventTimeInput(item)==='21:00');
    if(!event)return '';
    const date='2026-12-08',time='22:00',startsAt=fromInput(date+'T'+time);
    try{
      const saved=await request('/api/library/ppv-admin/events/save',{method:'POST',body:JSON.stringify({
        event_id:event.event_id,company:event.company,show_name:event.show_name,title:event.title,
        event_date:date,event_starts_at:startsAt,poster_url:event.poster_url||'',
        official_url:event.official_url||'',wikipedia_url:event.wikipedia_url||'',
        publish_at:event.publish_at||null,access_open_at:event.access_open_at||null,
        access_close_at:event.access_close_at||null,event_type:event.event_type||'weekly',
        featured:event.featured===true,display_order:Number(event.display_order||0)
      })});
      Object.assign(event,saved.event||{event_date:date,event_starts_at:startsAt});
      let updatedOffers=0,offerErrors=0;
      for(const product of products.filter(p=>String(p.event_id)===String(event.event_id)&&p.billing_type==='single')){
        if(eventDateInput(product)===date&&eventTimeInput(product)===time)continue;
        try{
          await request('/api/library/ppv-admin/products/save',{method:'POST',body:JSON.stringify({
            product_id:product.id,name:product.name,description:product.description||'',
            billing_type:'single',scope_type:'event',event_id:event.event_id,
            event_date:date,event_starts_at:startsAt,scope_key:product.scope_key||event.event_id,
            coverage_rules:Array.isArray(product.coverage_rules)?product.coverage_rules:[],
            image_url:product.image_url||null,price_brl:Number(product.price_cents||0)/100,
            access_days:product.access_days||null,access_months:null
          })});
          product.event_date=date;product.event_starts_at=startsAt;updatedOffers++;
        }catch(error){offerErrors++;console.error('[JOJO NXT date repair] offer',product.id,error);}
      }
      return 'NXT corrigido para terça-feira, 08/12/2026 às 22:00 (Brasília)'+
        (updatedOffers?' · '+updatedOffers+' oferta(s) vinculada(s) atualizada(s)':'')+
        (offerErrors?' · '+offerErrors+' oferta(s) precisam de conferência':'');
    }catch(error){
      console.error('[JOJO NXT date repair]',error);
      return 'Não foi possível corrigir automaticamente o NXT: '+error.message;
    }
  }
  async function load(){
    status('Carregando administração PPV…');
    try{const data=await request('/api/library/ppv-admin/dashboard');const repairNote=await repairKnownNxtDate(data);state={events:data.events||[],products:(data.products||[]).filter(p=>!p.deleted_at),grants:data.grants||[],purchases:data.purchases||[],sessions:data.sessions||[]};
      $('jojoPpvMetricEvents').textContent=administrableEvents().length;$('jojoPpvMetricProducts').textContent=state.products.length;$('jojoPpvMetricAccess').textContent=state.grants.filter(x=>x.event_ended!==true&&x.status==='active'&&(!x.valid_until||new Date(x.valid_until).getTime()>Date.now())).length;
      renderEvents();renderProducts();renderGrants();renderSessions();fillSelects();status((repairNote?repairNote+' · ':'')+`Administração carregada · ${administrableEvents().length} evento(s) na programação (inclui iniciados nas últimas 24h), ${state.products.length} oferta(s), ${state.sessions.filter(s=>s.is_admin!==true).length} sessão(ões) de visualização + ${state.sessions.filter(s=>s.is_admin===true).length} sessão(ões) administrativa(s).`);loadMembers();
    }catch(e){status(e.message,true);$('jojoPpvEventsRows').innerHTML=`<p class="jojo-ppv-admin-error">${esc(e.message)}</p>`}
  }
})();
