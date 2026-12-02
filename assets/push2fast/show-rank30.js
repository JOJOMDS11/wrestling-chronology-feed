import {loadPartialIndex} from './partial-index.js?v=20116';
import {scoreBadge} from './ratings30.js?v=2026120230';
import {ratingButton} from './ratings-preference-rc9.js?v=20116';
function make(tag,text='',cls=''){
  const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;
}
function button(text,action){
  const e=make('button',text,'act secondary');e.type='button';e.onclick=action;return e;
}
function picker(form,text,options){
  const label=make('label',text,'jc-field'),select=make('select');
  select.replaceChildren(...options.map(([key,value])=>new Option(value,key)));
  label.append(select);form.append(label);return select;
}
export function mountShowRank(R,root){
  const filter=make('div','','jc-panel jc-filters'),rows=make('div','','jc-rank');
  const source=picker(filter,'Fonte da nota',[['cage','CAGEMATCH'],['jojo','Comunidade JOJO']]);
  const year=picker(filter,'Ano',[['','All Time']]);
  const company=picker(filter,'Empresa',[['','Todas'],...R.codes.map(c=>[c,R.names[c]])]);
  const type=picker(filter,'Tipo',[['','Todos'],['ppv','PPV / PLE'],['weekly','Semanal']]);
  const videoLabel=make('label','Somente com vídeo','jc-field'),video=make('input');
  video.type='checkbox';videoLabel.append(video);filter.append(videoLabel,ratingButton());
  const message=make('p','','jc-note');message.setAttribute('role','status');
  const pager=make('nav','','rc6-pagination');
  const prev=button('Anterior',()=>load(offset-15)),next=button('Próxima',()=>load(offset+15));
  pager.append(prev,next);pager.hidden=true;root.append(filter,message,rows,pager);
  let offset=0,seq=0;
  const blocked=()=>['hidden','pending'].includes(document.documentElement.dataset.ratings);
  const catalogue=new Map();
  let partial=new Map();
  const show=e=>{
    if(!catalogue.has(e.company)){
      catalogue.set(e.company,Promise.resolve(R.jl162Rows(e.company)).catch(error=>{catalogue.delete(e.company);throw error}));
    }
    return catalogue.get(e.company).then(all=>all.find(r=>R.watchId(r)===e.id));
  };
  function paint(item,index){
    const card=make('article','','jc-rankrow show-rank30');
    const position=make('span',String(index+1)+'.','show-rank31-position');
    const image=make('img','','show-rank31-poster');image.width=64;image.height=88;image.alt='';image.loading='lazy';image.referrerPolicy='no-referrer';
    R.jojoSetPoster(image,[],item.title,item.company);

    const text=make('div');
    text.append(make('h3',item.title),make('p',R.names[item.company]+' · '+R.cardDateBR(item.date)),
      scoreBadge(source.value,item.score));
    if(Number.isInteger(item.votes))text.append(make('small',' · '+item.votes+' voto(s)'));
    if(item.reference){
      const link=make('a','Ver fonte ↗');
      link.href=item.reference;link.dataset.spoilerReference='';link.target='_blank';link.rel='noopener noreferrer';
      text.append(document.createTextNode(' · '),link);
    }
    const actions=make('div','','show-rank31-actions');
    card.append(position,image,text,actions);
    const details=button('Ver card',()=>R.jcOpenEvent(item.id));actions.append(details);rows.append(card);
    const play=button('Assistir show',async()=>{
      try{
        const event=await show(item);
        if(!event)throw Error('Evento indisponível na Biblioteca');
        if(!R.jlHasVideo(event)&&!partial.get(item.id)?.count&&!item.hasMatches)throw Error('Nenhuma fonte atual vinculada');
        R.open(event);
      }catch(e){message.textContent=e.message;}
    });
    const update=(full,matches)=>{
      play.textContent=full?'Assistir show':'Assistir lutas';
      if(full||matches){if(!play.isConnected)actions.insertBefore(play,details);}
      else play.remove();
    };
    update(item.hasVideo,item.hasMatches||partial.get(item.id)?.count);
    show(item).then(event=>{
      if(!event||!card.isConnected)return;
      R.jojoSetPoster(image,R.eventImage(event),item.title,item.company);
      update(R.jlHasVideo(event),item.hasMatches||partial.get(item.id)?.count);
    }).catch(()=>{});
  }
  async function load(target=0){
    const serial=++seq,token=R.jojoMemberSession?.token;
    if(root.hidden||!root.isConnected)return;
    if(blocked()){
      rows.replaceChildren();pager.hidden=true;message.textContent='Notas ocultas nas suas preferências.';return;
    }
    message.textContent='Consultando avaliações de shows…';
    try{
      catalogue.clear();
      const result=await R.jojoAccount('community_mega30_show_rank',{
        source:source.value,year:year.value,company:company.value,kind:type.value,videoOnly:video.checked,offset:Math.max(0,target)});
      if(seq!==serial||root.hidden||!root.isConnected||token!==R.jojoMemberSession?.token||blocked())return;
      if(result.hidden){rows.replaceChildren();pager.hidden=true;message.textContent='Notas ocultas nas suas preferências.';return;}
      const chosen=year.value;
      year.replaceChildren(new Option('All Time',''),...(result.years||[]).map(n=>new Option(n,n)));
      if([...year.options].some(o=>o.value===chosen))year.value=chosen;
      partial=await loadPartialIndex(R);
      if(seq!==serial||root.hidden||!root.isConnected||token!==R.jojoMemberSession?.token||blocked())return;
      offset=result.offset;
      rows.replaceChildren();
      result.rows.forEach((row,i)=>paint(row,offset+i));
      message.textContent=result.total
        ?result.total+' shows neste filtro · página '+(offset/15+1)+' · '+result.rated+' com nota desta fonte no catálogo'
        :'Nenhuma nota geral encontrada para estes filtros.';
      prev.disabled=offset===0;next.disabled=offset+15>=result.total;pager.hidden=result.total<=15;
    }catch(error){
      if(seq===serial&&root.isConnected&&!root.hidden&&error?.name!=='AbortError')message.textContent=error.message;
    }
  }
  for(const item of [source,year,company,type,video])item.onchange=()=>load();
  const observer=new MutationObserver(()=>{
    if(!root.isConnected){observer.disconnect();return;}
    if(!root.hidden)load();
  });
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-ratings']});
  return {load};
}

