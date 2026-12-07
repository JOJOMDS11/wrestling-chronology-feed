const $=id=>document.getElementById(id);
const status=$('status'),button=$('apply');
const isCagematch=url=>{try{return ['www.cagematch.net','cagematch.net'].includes(new URL(url).hostname);}catch{return false;}};
function waitForTab(tabId){
 return new Promise((resolve,reject)=>{
  let finished=false;
  const timer=setTimeout(()=>{if(!finished){finished=true;chrome.tabs.onUpdated.removeListener(listener);reject(new Error('O CAGEMATCH demorou para carregar.'));}},15000);
  const listener=(id,change,tab)=>{
   if(id===tabId&&change.status==='complete'){
    finished=true;clearTimeout(timer);chrome.tabs.onUpdated.removeListener(listener);resolve(tab||{id:tabId});
   }
  };
  chrome.tabs.onUpdated.addListener(listener);
  chrome.tabs.get(tabId,tab=>{if(chrome.runtime.lastError)return;if(tab?.status==='complete'){finished=true;clearTimeout(timer);chrome.tabs.onUpdated.removeListener(listener);resolve(tab);}});
 });
}
async function sendWhenReady(tabId,payload){
 for(let attempt=0;attempt<12;attempt++){
  try{return await chrome.tabs.sendMessage(tabId,payload);}
  catch(error){await new Promise(resolve=>setTimeout(resolve,250));}
 }
 throw new Error('Não consegui conectar ao formulário do CAGEMATCH. Recarregue a página e tente novamente.');
}
button.addEventListener('click',async()=>{
 const promotion=$('promotion').value.trim();
 const from=Number($('from').value),to=Number($('to').value);
 if(!promotion){status.textContent='Digite o nome da empresa (Promotion).';$('promotion').focus();return;}
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<1900||to>2100||from>to){status.textContent='Informe um intervalo de anos válido.';return;}
 button.disabled=true;status.textContent='Abrindo a pesquisa avançada…';
 try{
  const [active]=await chrome.tabs.query({active:true,currentWindow:true});
  const target='https://www.cagematch.net/?id=1&view=search';
  let tab=active;
  if(!tab?.id||!isCagematch(tab.url)||!/[?&]id=1(?:&|$)/.test(tab.url||'')||!/[?&]view=search(?:&|$)/.test(tab.url||'')){
   tab=await chrome.tabs.create({url:target,active:true});
   await waitForTab(tab.id);
  }else if(tab.status!=='complete'){
   await waitForTab(tab.id);
  }
  const result=await sendWhenReady(tab.id,{type:'JOJO_CAGEMATCH_FILL_SEARCH',promotion,from,to});
  if(!result?.ok)throw new Error(result?.message||'Não foi possível preencher o formulário.');
  status.textContent=result.message;
 }catch(error){status.textContent=error?.message||String(error);}
 finally{button.disabled=false;}
});
