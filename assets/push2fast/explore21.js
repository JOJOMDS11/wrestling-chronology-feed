import {scoreBadge} from './ratings30.js?v=2026120230';
import {seenButton} from './seen22.js?v=2026120222';
function node(tag,text='',className=''){
  const element=document.createElement(tag);
  element.textContent=text;
  element.className=className;
  return element;
}
function button(text,run){
  const el=node('button',text,'act secondary');
  el.type='button';
  el.onclick=run;
  return el;
}

export function mountWrestlerSearch(R,host,playMatch){
  const form=node('form','','jc-panel mega21-search');
  const name=node('input'), year=node('input'), company=node('select'), order=node('select'), videos=node('input');
  name.type='search';name.minLength=2;name.maxLength=80;name.required=true;name.placeholder='Ex.: Will Ospreay';
  const wrapper=node('div','','wrestler-search30'),options=node('ul','','wrestler-suggestions30');
  options.id='jojoWrestlerOptions30';options.setAttribute('role','listbox');options.hidden=true;
  options.setAttribute('aria-label','Lutadores encontrados');
  name.setAttribute('role','combobox');name.setAttribute('aria-autocomplete','list');
  name.setAttribute('aria-controls',options.id);name.setAttribute('aria-expanded','false');
  name.autocomplete='off';wrapper.append(name,options);
  let selected='',suggestSeq=0,choices=[],highlight=-1;
  const dismiss=()=>{
    options.hidden=true;name.setAttribute('aria-expanded','false');
    name.removeAttribute('aria-activedescendant');highlight=-1;
  };
  const select=(index)=>{
    if(!choices[index])return;
    selected=choices[index].key;name.value=choices[index].name;
    submit.disabled=false;dismiss();name.focus();
    fetchRows();
  };
  const move=(index)=>{
    highlight=index;
    for(let i=0;i<options.children.length;i++)options.children[i].setAttribute('aria-selected',String(i===index));
    const active=options.children[index];
    name.setAttribute('aria-activedescendant',active.id);
    active.scrollIntoView({block:'nearest'});
  };
  const clearSelection=()=>{selected='';submit.disabled=true;};
  year.inputMode='numeric';year.pattern='[0-9]{4}';year.maxLength=4;
  videos.type='checkbox';videos.checked=true;
  const localKey=R.jojoPrivateKey('mega21_explore_video');
  try{videos.checked=localStorage.getItem(localKey)!=='false';}catch{}
  company.append(new Option('Todas',''),...R.codes.map(code=>new Option(R.names[code],code)));
  for(const [key,label] of [['recent','Recentes'],['old','Antigas'],['won','WON'],['cage','CAGEMATCH'],['jojo','JOJO']])
    order.append(new Option(label,key));
  for(const [text,input] of [['Lutador',name],['Ano (opcional)',year],['Companhia',company],['Ordenar por',order],['Somente com vídeo',videos]]){
    const label=node('label',text,'jc-field');
    label.append(input===name?wrapper:input);form.append(label);
  }
  const submit=node('button','Buscar lutas','act primary');submit.type='submit';
  form.append(submit);submit.disabled=true;
  const status=node('p','','jc-note'),rows=node('div','','jc-rank');
  status.setAttribute('role','status');
  const nav=node('nav','','rc6-pagination');
  const next=button('Próxima',()=>fetchRows(offset+25)),prev=button('Anterior',()=>fetchRows(Math.max(0,offset-25)));
  nav.append(prev,next);nav.hidden=true;
  host.append(form,status,rows,nav);
  const scoresHidden=()=>['hidden','pending'].includes(document.documentElement.dataset.ratings);
  let offset=0, request=0, timer=null;
  async function play(row){
    if(row.play){
      const response=await R.jojoAccount('community_mega21_explore_play',{id:row.play});
      await playMatch(response.match);
    }else{
      const events=await R.jl162Rows(row.company);
      const event=events.find(e=>R.watchId(e)===row.event_id);
      if(!event||!R.jlHasVideo(event))throw Error('Fonte atual indisponível na Biblioteca.');
      R.open(event);
    }
  }
  function paint(row){
    const entry=node('article','','jc-rankrow mega21-bout');
    const body=node('div','','mega22-bout-body');
    const img=node('img','','mega22-poster');img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';
    R.jojoSetPoster(img,[],row.title,row.company);entry.append(img);
    Promise.resolve(R.jl162Rows(row.company)).then(events=>{if(!entry.isConnected)return;const event=events.find(e=>R.watchId(e)===row.event_id);if(event)R.jojoSetPoster(img,R.eventImage(event),row.title,row.company);}).catch(()=>{});
    body.append(node('h3',row.label),node('p',[row.title,R.names[row.company],R.cardDateBR(row.date)].filter(Boolean).join(' · ')));
    if(row.stipulation)body.append(node('small',row.stipulation,'jc-note'));
    const score=node('p','','ratings30-inline');
    score.append(scoreBadge('won',row.stars),scoreBadge('cage',row.cage),scoreBadge('jojo',row.jojo));
    body.append(score);if(row.watched&&!row.manualWatched)body.append(node('small','Luta marcada no histórico anterior'));if(row.watchedShow)body.append(node('small','Show marcado como assistido'));if(row.match_id)body.append(seenButton(R,row.event_id,row.match_id,!!row.manualWatched));
    entry.append(body);
    if(row.play||row.hasShow){
      entry.append(button(row.play?'Assistir luta':'Assistir show',async()=>{
        try{await play(row)}catch(error){status.textContent=error.message;}
      }));
    }else entry.append(node('small','Sem vídeo disponível','jc-note'));
    entry.append(button('Ver card',()=>R.jcOpenEvent(row.event_id)));
    rows.append(entry);
  }
  async function fetchRows(target=0){
    if(!selected||!form.reportValidity())return;
    const id=++request,token=R.jojoMemberSession?.token;
    status.textContent='Consultando cards e lutas da biblioteca…';
    try{
      let timeoutId;
      const data=await Promise.race([
        R.jojoAccount('community_mega21_explore',{q:selected,exact:true,year:year.value,company:company.value,
          sort:scoresHidden()&&['won','cage','jojo'].includes(order.value)?'recent':order.value,videoOnly:videos.checked,offset:target}),
        new Promise((_,reject)=>{timeoutId=setTimeout(()=>reject(new Error('A consulta levou mais de 20 segundos. Confira a conexão com a API e tente novamente.')),20000);})
      ]).finally(()=>clearTimeout(timeoutId));
      if(id!==request||token!==R.jojoMemberSession?.token||!host.isConnected)return;
      offset=target;

      rows.replaceChildren();for(const row of data.rows||[])paint(row);
      status.textContent=data.total
        ?data.total+' lutas encontradas · página '+(Math.floor(offset/25)+1)
        :'Nenhuma luta corresponde aos filtros.';
      nav.hidden=data.total<=25;prev.disabled=offset===0;next.disabled=offset+25>=data.total;
    }catch(error){if(id===request&&host.isConnected){
        if(token!==R.jojoMemberSession?.token)status.textContent='Sua sessão mudou durante a consulta. Entre novamente e tente buscar as lutas.';
        else if(aborted(error))status.textContent='A consulta foi interrompida pelo navegador. Clique em “Buscar lutas” para tentar novamente.';
        else status.textContent=error?.message||'Não foi possível consultar as lutas. Tente novamente.';
      }}
  }
  form.onsubmit=event=>{event.preventDefault();fetchRows()};
  const aborted=error=>error?.name==='AbortError'||/^signal is aborted(?: without reason)?$/i.test(error?.message||'');
  name.oninput=()=>{
    clearTimeout(timer);clearSelection();++request;rows.replaceChildren();nav.hidden=true;
    const seq=++suggestSeq,query=name.value.trim(),token=R.jojoMemberSession?.token;
    dismiss();options.replaceChildren();choices=[];
    if(query.length<2){status.textContent='';return;}
    timer=setTimeout(async()=>{try{
      timer=null;
      const d=await R.jojoAccount('community_mega21_explore_suggest',{q:query});
      if(seq!==suggestSeq||!host.isConnected||host.hidden||token!==R.jojoMemberSession?.token)return;
      choices=(d.suggestions||[]).filter(item=>typeof item.name==='string'&&typeof item.key==='string'&&item.name.trim()).map(item=>({...item,name:item.name.replace(/^(?:(?:and|&)\s+)+/i,'').trim()})).filter(item=>item.name);
      options.replaceChildren(...choices.map((item,i)=>{
        const option=node('li',item.name);option.id=options.id+'-'+i;
        option.setAttribute('role','option');option.setAttribute('aria-selected','false');
        option.addEventListener('pointerdown',event=>event.preventDefault());
        option.onclick=()=>select(i);return option;
      }));
      if(choices.length&&document.activeElement===name){
        options.hidden=false;name.setAttribute('aria-expanded','true');
      }
      status.textContent=choices.length?'Escolha um lutador nas sugestões.':'Nenhum lutador nos cards atuais.';
    }catch(error){if(seq===suggestSeq&&host.isConnected&&!aborted(error))status.textContent=error.message;}},350);
  };
  name.onkeydown=event=>{
    if(event.key==='Escape'&&(!options.hidden||timer)){
      clearTimeout(timer);timer=null;++suggestSeq;dismiss();event.preventDefault();event.stopPropagation();return;
    }
    if(options.hidden&&choices.length&&['ArrowDown','ArrowUp'].includes(event.key)){
      options.hidden=false;name.setAttribute('aria-expanded','true');
    }
    if(options.hidden)return;
    if(['ArrowDown','ArrowUp'].includes(event.key)){
      event.preventDefault();
      move(highlight<0?(event.key==='ArrowDown'?0:choices.length-1):
        (highlight+(event.key==='ArrowDown'?1:-1)+choices.length)%choices.length);
    }else if(event.key==='Enter'&&highlight>=0){
      event.preventDefault();select(highlight);
    }else if(event.key==='Tab')dismiss();
  };
  name.addEventListener('blur',dismiss);
  videos.onchange=()=>{try{localStorage.setItem(localKey,String(videos.checked));}catch{};if(selected)fetchRows()};
  for(const input of [year,company,order])input.onchange=()=>{if(selected)fetchRows()};
  const apply=()=>{
    const hidden=scoresHidden();
    for(const option of order.options)if(['won','cage','jojo'].includes(option.value))option.disabled=hidden;
    if(hidden&&order.selectedOptions[0]?.disabled){
      order.value='recent';rows.replaceChildren();nav.hidden=true;
      if(selected)fetchRows();
    }
  };
  const observer=new MutationObserver(()=>{
    if(!host.isConnected){observer.disconnect();return;}
    apply();
  });
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-ratings']});
  apply();
}
