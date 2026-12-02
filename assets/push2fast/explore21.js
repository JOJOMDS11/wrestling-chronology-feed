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
  const options=node('select');options.setAttribute('aria-label','Selecione o lutador');options.hidden=true;
  let selected='',suggestSeq=0;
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
    label.append(input);form.append(label);
  }
  const submit=node('button','Buscar lutas','act primary');submit.type='submit';
  form.append(options,submit);submit.disabled=true;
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
    const score=node('p',[['WON',row.stars,'★'],['CAGEMATCH',row.cage,'/10'],['JOJO',row.jojo,'/5']]
      .map(([label,value,suffix])=>label+' '+(Number.isFinite(value)?Number(value).toLocaleString('pt-BR',{maximumFractionDigits:8})+suffix:'—')).join(' · '),'jc-gold');
    score.dataset.ratingValue='';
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
      const data=await R.jojoAccount('community_mega21_explore',{q:selected,exact:true,year:year.value,company:company.value,
        sort:scoresHidden()&&['won','cage','jojo'].includes(order.value)?'recent':order.value,videoOnly:videos.checked,offset:target});
      if(id!==request||token!==R.jojoMemberSession?.token||!host.isConnected)return;
      offset=target;

      rows.replaceChildren();for(const row of data.rows||[])paint(row);
      status.textContent=data.total
        ?data.total+' lutas encontradas · página '+(Math.floor(offset/25)+1)
        :'Nenhuma luta corresponde aos filtros.';
      nav.hidden=data.total<=25;prev.disabled=offset===0;next.disabled=offset+25>=data.total;
    }catch(error){if(id===request&&host.isConnected)status.textContent=error.message;}
  }
  form.onsubmit=event=>{event.preventDefault();fetchRows()};
  name.oninput=()=>{
    clearTimeout(timer);clearSelection();++request;rows.replaceChildren();nav.hidden=true;
    const seq=++suggestSeq,query=name.value.trim();options.hidden=true;options.replaceChildren();
    if(query.length<2)return;
    timer=setTimeout(async()=>{try{
      const d=await R.jojoAccount('community_mega21_explore_suggest',{q:query});
      if(seq!==suggestSeq||!host.isConnected)return;
      options.replaceChildren(new Option('Selecione o lutador…',''),...(d.suggestions||[]).map(x=>new Option(x.name,x.key)));
      options.hidden=false;status.textContent=d.suggestions?.length?'Selecione o nome completo na lista.':'Nenhum lutador nos cards atuais.';
    }catch(e){if(seq===suggestSeq)status.textContent=e.message;}},350);
  };
  options.onchange=()=>{selected=options.value;submit.disabled=!selected;};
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
