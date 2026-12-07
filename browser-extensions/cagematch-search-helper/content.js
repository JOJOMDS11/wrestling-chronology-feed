(() => {
 const norm=value=>String(value??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const labels=[...document.querySelectorAll('td,th,label,dt,strong,b,span,div')];
 function findLabel(text){
  const wanted=norm(text);
  return labels.find(node=>norm(node.innerText||node.textContent).replace(/\s+/g,' ')===wanted);
 }
 function rowFor(node){
  if(!node)return null;
  if(node.closest('tr'))return node.closest('tr');
  let current=node;
  for(let depth=0;current&&depth<4;depth++,current=current.parentElement){
   if(current.querySelectorAll('select').length)return current;
  }
  return node.parentElement;
 }
 function setSelect(select,value){
  const target=String(value),number=Number(value);
  const option=[...select.options].find(item=>String(item.value).trim()===target||String(item.textContent).trim()===target||
   (Number.isFinite(number)&&String(item.value).trim()!==''&&Number(item.value)===number)||
   (Number.isFinite(number)&&String(item.textContent).trim()!==''&&Number(item.textContent)===number));
  if(!option)return false;
  select.value=option.value;select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}));return true;
 }
 function fieldSelects(label){
  const node=findLabel(label),row=rowFor(node);
  if(!row)return [];
  let selects=[...row.querySelectorAll('select')];
  if(selects.length)return selects;
  let current=node;
  for(let depth=0;current&&depth<4;depth++,current=current.parentElement){
   selects=[...current.querySelectorAll('select')];
   if(selects.length)return selects;
  }
  return [];
 }
 function setDate(label,day,month,year){
  const selects=fieldSelects(label);
  if(selects.length<3)return false;
  const group=selects.slice(0,3);
  const daySelect=group[0],monthSelect=group[1],yearSelect=group[2];
  const okDay=setSelect(daySelect,day),okMonth=setSelect(monthSelect,month),okYear=setSelect(yearSelect,year);
  return okDay&&okMonth&&okYear;
 }
 function promotionSelect(company){
  const wanted=norm(company);
  const label=findLabel('Promotion:')||findLabel('Promotion');
  const row=rowFor(label);
  const nearby=row?[...row.querySelectorAll('select')]:[];
  const all=nearby.length?nearby:[...document.querySelectorAll('select')];
  const scored=all.map(select=>{
   const options=[...select.options].filter(option=>norm(option.textContent||option.label));
   const match=options.find(option=>norm(option.textContent||option.label)===wanted)||
    options.find(option=>norm(option.textContent||option.label).includes(wanted));
   return {select,match,score:match?((norm(match.textContent||match.label)===wanted)?100:50)+norm(match.textContent||match.label).length:0,count:options.length};
  }).filter(item=>item.match).sort((a,b)=>b.score-a.score||b.count-a.count);
  if(scored.length){const best=scored[0];setSelect(best.select,best.match.value);return best.match.textContent.trim();}
  // If the label markup varies, locate the select whose options contain the promotion name.
  const fallback=[...document.querySelectorAll('select')].map(select=>({
   select,options:[...select.options].filter(option=>norm(option.textContent||option.label).includes(wanted))
  })).filter(item=>item.options.length).sort((a,b)=>b.options.length-a.options.length)[0];
  if(fallback){setSelect(fallback.select,fallback.options[0].value);return fallback.options[0].textContent.trim();}
  return '';
 }
 function apply(payload){
  if(!/[?&]id=1(?:&|$)/.test(location.search)||!/[?&]view=search(?:&|$)/.test(location.search))
   return {ok:false,message:'Abra a pesquisa avançada de eventos do CAGEMATCH.'};
  const selected=promotionSelect(payload.promotion);
  const fromOk=setDate('Date (from):',1,1,payload.from);
  const tillOk=setDate('Date (till):',31,12,payload.to);
  if(!selected)return {ok:false,message:'Não localizei "'+payload.promotion+'" na lista Promotion. Confira o nome e tente novamente.'};
  if(!fromOk||!tillOk)return {ok:false,message:'Empresa selecionada ('+selected+'), mas não localizei os três campos de data. Atualize a página avançada e tente de novo.'};
  return {ok:true,message:'Preenchido: '+selected+' · 01/01/'+payload.from+' até 31/12/'+payload.to+'. Confira e clique em Search.'};
 }
 chrome.runtime.onMessage.addListener((message,sender,sendResponse)=>{
  if(message?.type!=='JOJO_CAGEMATCH_FILL_SEARCH')return false;
  try{sendResponse(apply(message));}catch(error){sendResponse({ok:false,message:error?.message||String(error)});}
  return false;
 });
})();
