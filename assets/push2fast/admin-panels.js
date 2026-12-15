import {isSelective,companyPrograms} from './selective40.js?v=20261205reviewfix1';
import {youkuSpec,youkuSource,biliSpec,vkSpec,normalizedVideo} from './video38.js?v=20261206embednormalize1';
import {dailymotionSpec as manualDm38} from './dailymotion.js?v=20116';
import {linkGroup,searchOptions} from './free-search.js?v=2026120238';
import {cageControls} from './cage2001.js?v=20261201auth17';
import {detectPart} from './multipart1943.js?v=20116';
import {chooseEvent,namedMatch,stage,eventName,numericDates,displayEventTitle,normalized} from './identity1940.js?v=20116';
import {openPartialEditor} from './partial-matches.js?v=2026120242';
import {mountDmMonitor,isDmUrl} from './dm-monitor.js?v=2026120242';
import {mountAdminTools} from './admin-tools.js?v=20116';
import {mountManualVideoSearch} from './manual-video-search.js?v=20261215manual1';
import {detectCompany1946,detectCompanies1946,parseEventDate1946,normalizeVideoTitle1946,classifyVideo1946,findVerifiedEventHint1946,isNonShowContentTitle1946} from './video-review-matching1946.mjs?v=20261213qualityfix2';
// JOJO PUSH 2 FAST — admin-panels
// Shared state is passed explicitly through the runtime; no globals or eval.
export function create_admin_panels(__jojoRuntime){
function initMonitorManual(){
 var btn=(0,__jojoRuntime.$)('monitorManual'),info=(0,__jojoRuntime.$)('monitorManualInfo'),dialog=(0,__jojoRuntime.$)('monitorAuthDialog'),key=(0,__jojoRuntime.$)('monitorKey');
 var send=(0,__jojoRuntime.$)('monitorAuthSend'),feedback=(0,__jojoRuntime.$)('monitorAuthFeedback'),base='';
 function message(s){(0,__jojoRuntime.txt)(info,s)}
 function clock(sec){var m=Math.ceil(Math.max(0,Number(sec)||0)/60);return m>=60?Math.floor(m/60)+'h '+(m%60)+'min':m+'min'}
 function loadStatus(){
  if(!base){btn.disabled=true;message('API segura ainda não conectada. Configure o endereço HTTPS da Oracle.');return Promise.resolve()}
  return fetch(base+'/api/jojo-monitor/status',{cache:'no-store',credentials:'omit'}).then(function(r){if(!r.ok)throw Error('API indisponível');return r.json()}).then(function(d){
   var t='Automático: '+Number(d.autoEveryHours||2)+'h · Manuais: '+Number(d.usedToday||0)+'/3 hoje';
   if(d.running)t+=' · Verificação em andamento';
   else if(d.queued)t+=' · Na fila';
   else if(d.remainingToday===0)t+=' · Limite de hoje atingido';
   else if(d.cooldownSeconds>0)t+=' · Liberado em '+clock(d.cooldownSeconds);
   else t+=' · Pronto para solicitar';
   btn.disabled=!d.canRequest;message(t);
  }).catch(function(){btn.disabled=true;message('Oracle indisponível. A rotina automática continua independente do botão.')});
 }
 function refresh(){return fetch('https://jojomds11.github.io/wrestling-chronology-feed/config/monitor_api.json?t='+Date.now(),{cache:'no-store'}).then(function(r){if(!r.ok)throw Error('Configuração não encontrada');return r.json()}).then(function(d){
  var s=String(d.apiBase||'').trim().replace(/\/+$/,'');
  if(!/^https:\/\/[^/\s?#]+$/i.test(s))throw Error('Sem API HTTPS');
  base=s;return loadStatus();
 }).catch(function(){base='';btn.disabled=true;message('Atualização manual indisponível até configurar o HTTPS da Oracle.')});}
 btn.addEventListener('click',function(){if(btn.disabled||!base)return;(0,__jojoRuntime.txt)(feedback,'');key.value='';dialog.showModal();key.focus()});
 (0,__jojoRuntime.$)('monitorAuthCancel').addEventListener('click',function(){key.value='';dialog.close()});
 dialog.addEventListener('close',function(){key.value='';(0,__jojoRuntime.txt)(feedback,'')});
 (0,__jojoRuntime.$)('monitorAuthForm').addEventListener('submit',function(e){
  e.preventDefault();if(!base)return;var secret=key.value;send.disabled=true;(0,__jojoRuntime.txt)(feedback,'Solicitando à Oracle…');
  fetch(base+'/api/jojo-monitor/request',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',cache:'no-store',body:JSON.stringify({key:secret})})
  .then(function(r){return r.json().catch(function(){return {message:'Resposta inválida da Oracle'}}).then(function(d){return {ok:r.ok,status:r.status,data:d}})})
  .then(function(result){(0,__jojoRuntime.txt)(feedback,result.data.message||'Resposta recebida');key.value='';if(result.ok){dialog.close();message('Solicitação aceita. O monitor será executado pela Oracle.');setTimeout(function(){loadStatus();(0,__jojoRuntime.loadMonitorStatus)()},1800);setTimeout(function(){loadStatus();(0,__jojoRuntime.loadMonitorStatus)()},90000)}else{loadStatus()}})
  .catch(function(){key.value='';(0,__jojoRuntime.txt)(feedback,'Erro de conexão. Verifique o endereço HTTPS da Oracle.');loadStatus()})
  .finally(function(){send.disabled=false});
 });
 (0,__jojoRuntime.$)('monitorRefresh').addEventListener('click',refresh);
 let prev=__jojoRuntime.pfAdminRefresh;__jojoRuntime.pfAdminRefresh=()=>{if(prev)prev();return refresh()};
}

function initFillPhotos(){
 var btn=(0,__jojoRuntime.$)('fillPhotos');if(!btn)return;
 btn.addEventListener('click',function(){
  if(!__jojoRuntime.state.eventEditApi){alert('API Oracle ainda não conectada.');return}
  var k=(0,__jojoRuntime.jojoPromptMaster)('Master Key da Oracle para preencher fotos faltantes:');if(!k)return;
  btn.disabled=true;(0,__jojoRuntime.txt)(btn,'🖼 Procurando fotos…');
  Promise.all(__jojoRuntime.codes.map(function(code){return (0,__jojoRuntime.fetchCompany)(code).catch(function(){return []})})).then(function(groups){
   var all=[].concat.apply([],groups).concat(__jojoRuntime.state.updates||[]);
   Object.keys(__jojoRuntime.state.manualPpvs||{}).forEach(function(id){all.push(__jojoRuntime.state.manualPpvs[id])});
   var unique=new Map();all.forEach(function(r){if(r&&r.id&&!unique.has(r.id))unique.set(r.id,r)});
   var cache={};try{cache=JSON.parse(localStorage.getItem('jojo_am_thumbs')||'{}')||{}}catch(e){}
   var items=[],missing=0;
   unique.forEach(function(r){
    var edit=(__jojoRuntime.state.eventEdits||{})[r.id]||{};
    // Fontes ligadas pelo lápis ficam no overlay da Oracle, não no catálogo original.
    var removed=new Set(edit.removed||[]);
    var sources=(r.sources||[]).concat(edit.added||[]).filter(function(src){return !removed.has((0,__jojoRuntime.editSourceKey)(src))});
    if(!sources.length||edit.thumbnailUrl)return;
    var img='';
    for(var src of sources){
     img=(0,__jojoRuntime.https)(src.thumbnail||src.thumbnailUrl)||(0,__jojoRuntime.https)(cache[String(src.type||'okru')+':'+String(src.videoId||'')])||'';
     if(!img&&src.type==='archive'){
      var id=(0,__jojoRuntime.archiveId)(src.url||((src.urls||[])[0])||'');
      if(id&&/^[A-Za-z0-9_.-]{3,120}$/.test(id))img='https://archive.org/services/img/'+encodeURIComponent(id);
     }
     if(img)break;
    }
    if(!img)img=(0,__jojoRuntime.https)((__jojoRuntime.state.thumbByEvent||{})[r.id])||'';
    if(!img){missing++;return}
    var original=(0,__jojoRuntime.https)(r.thumbnail||r.poster)||'';
    // Already has a known non-derived cover; do not change it.
    if(original&&original!==img)return;
    items.push({eventId:r.id,thumbnailUrl:img});
   });
   if(!items.length)throw Error('Nenhuma miniatura disponível para preencher agora. '+missing+' evento(s) ainda precisam de imagem na fonte.');
   if(!confirm('Encontradas '+items.length+' fotos para tentar salvar. '+missing+' evento(s) ainda sem imagem. Confirmar?'))return null;
   var filled=0,failed=[];
   var chain=Promise.resolve();
   for(var i=0;i<items.length;i+=200){let batch=items.slice(i,i+200);chain=chain.then(function(){return fetch(__jojoRuntime.state.eventEditApi+'/api/jojo-monitor/thumbnails/fill',{method:'POST',cache:'no-store',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:k,items:batch})}).then(function(r){return r.json().then(function(d){if(!r.ok)throw Error(d.message||'Falha na Oracle');filled+=(d.filled||[]).length})}).catch(function(err){failed.push(err.message)})})}
   return chain.then(function(){return {filled:filled,missing:missing,failed:failed}});
  }).then(function(d){if(!d)return;return (0,__jojoRuntime.loadEventEdits)().then(function(){__jojoRuntime.state.rows.forEach(__jojoRuntime.applyEventEditRow);if(__jojoRuntime.state.company)(0,__jojoRuntime.apply)();alert('✅ '+d.filled+' foto(s) salvas na Oracle. '+d.missing+' evento(s) sem miniatura de fonte.'+(d.failed.length?' Falha: '+d.failed.join('; '):''))})})
  .catch(function(e){alert('🖼 Não foi possível preencher: '+e.message)})
  .finally(function(){btn.disabled=false;(0,__jojoRuntime.txt)(btn,'🖼 Preencher fotos')});
 });
}

function initAutoMatchSync(){
 var base='',btn=(0,__jojoRuntime.$)('amSyncNow'),statusEl=(0,__jojoRuntime.$)('amSyncStatus'),dlg=(0,__jojoRuntime.$)('amSyncDialog'),key=(0,__jojoRuntime.$)('amSyncKey'),feedback=(0,__jojoRuntime.$)('amSyncFeedback'),send=(0,__jojoRuntime.$)('amSyncSend');
 function ago(iso){if(!iso)return '—';var t=new Date(iso);return isNaN(t.getTime())?'—':t.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}
 function syncStatus(){
  if(!base)return;
  return fetch(base+'/api/jojo-monitor/sync/status',{cache:'no-store',credentials:'omit'}).then(function(r){if(!r.ok)throw Error('API indisponível');return r.json()}).then(function(d){
   var stage=d.status||'idle',labels={idle:'Nenhuma sincronização manual recente',queued:'⏳ Na fila do GitHub',in_progress:'⚙️ Executando no GitHub',success:'✅ Execução finalizada com sucesso',failure:'❌ GitHub informou falha',unknown:'⚠️ Sem confirmação do resultado no GitHub',dispatch_pending:'Verificando envio ao GitHub',confirmation_pending:'Aguardando confirmação do envio',dispatch_rejected:'Disparo recusado'};
   var text=(labels[stage]||stage)+' · Publicação automática: a cada 15 min';
   if(d.requestedAt)text+=' · Solicitado: '+ago(d.requestedAt);
   if(d.configured&&d.message)text+=' · '+d.message;
   if(stage==='success')text+=' · Links aprovados são publicados conforme validação do workflow';
   if(stage==='failure'&&d.conclusion)text+=' ('+d.conclusion+')';
   if(d.cooldownSeconds>0)text+=' · Disponível em '+Math.ceil(d.cooldownSeconds/60)+' min';
   if(!d.configured)text='⚠️ Falta configurar o token GitHub somente na Oracle. O automático continua funcionando.';
   btn.disabled=!d.canRequest;(0,__jojoRuntime.txt)(statusEl,text);
  }).catch(function(){btn.disabled=true;(0,__jojoRuntime.txt)(statusEl,'Não foi possível consultar a sincronização na Oracle. Publicação automática a cada 15 min.')})
 }
 (0,__jojoRuntime.pfMonitorConfig)().then(function(d){
  base=String(d.apiBase||'').replace(/\/+$/,'');if(!/^https:\/\/[^\/\s?#]+$/.test(base))throw Error();if((0,__jojoRuntime.pfAdminVisible)())return syncStatus()
 }).catch(function(){btn.disabled=true;(0,__jojoRuntime.txt)(statusEl,'API Oracle indisponível; sincronização automática independente.')});
 (0,__jojoRuntime.$)('amSyncRefresh').addEventListener('click',syncStatus);
 btn.addEventListener('click',function(){if(btn.disabled)return;key.value='';(0,__jojoRuntime.txt)(feedback,'');dlg.showModal();__jojoRuntime.jojoRefreshMasterSessionUI();(key.disabled?send:key).focus()});
 (0,__jojoRuntime.$)('amSyncCancel').addEventListener('click',function(){dlg.close()});
 dlg.addEventListener('close',function(){key.value='';(0,__jojoRuntime.txt)(feedback,'')});
 (0,__jojoRuntime.$)('amSyncForm').addEventListener('submit',function(e){
  e.preventDefault();if(!base||send.disabled)return;
  const wasAuthenticated=key.disabled;
  __jojoRuntime.jojoRefreshMasterSessionUI();
  if(wasAuthenticated&&!key.disabled){(0,__jojoRuntime.txt)(feedback,'Sessão expirada. Autentique-se novamente.');key.focus();return;}
  if(!key.disabled&&!key.value){key.reportValidity();return;}
  send.disabled=true;(0,__jojoRuntime.txt)(feedback,'Solicitando execução ao GitHub…');
  fetch(base+'/api/jojo-monitor/sync/request',{method:'POST',cache:'no-store',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:key.value})})
   .then(function(r){return r.json().then(function(d){return {ok:r.ok,status:r.status,data:d}})})
   .then(function(result){key.value='';(0,__jojoRuntime.txt)(feedback,result.data.message||'Resposta recebida');syncStatus();if(result.ok){dlg.close()}else if(result.status===401){__jojoRuntime.jojoRefreshMasterSessionUI();if(!key.disabled)key.focus();}})
   .catch(function(){key.value='';(0,__jojoRuntime.txt)(feedback,'Falha de conexão. Confira a API da Oracle.')})
   .finally(function(){send.disabled=false})
 });
 let prev=__jojoRuntime.pfAdminRefresh;__jojoRuntime.pfAdminRefresh=()=>{if(prev)prev();return syncStatus()};
 document.addEventListener('visibilitychange',function(){if((0,__jojoRuntime.pfAdminVisible)())syncStatus()});
 setInterval(function(){if((0,__jojoRuntime.pfAdminVisible)())syncStatus()},20000);
}

function initLinkHealth(){
 var base='',button=(0,__jojoRuntime.$)('linkHealthRun'),info=(0,__jojoRuntime.$)('linkHealthInfo'),stats=(0,__jojoRuntime.$)('linkHealthStats'),issues=(0,__jojoRuntime.$)('linkHealthIssues');
 var dlg=(0,__jojoRuntime.$)('linkHealthDialog'),key=(0,__jojoRuntime.$)('linkHealthKey'),feedback=(0,__jojoRuntime.$)('linkHealthFeedback'),send=(0,__jojoRuntime.$)('linkHealthSend');
 var healthTab='pending',healthPage=0,healthGeneration=0;
 function stat(label,value){var b=(0,__jojoRuntime.el)('div','linkHealthStat');b.append((0,__jojoRuntime.el)('strong','',value),document.createTextNode(label));return b}
 function date(s){if(!s)return 'Ainda não executado';var d=new Date(s);return isNaN(d.getTime())?'Data indisponível':d.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}
 function editHealth(box,sourceKey,isResolved){
  if(!sourceKey)return;
  var action=isResolved?'reopen':'resolve';
  var b=(0,__jojoRuntime.el)('button',isResolved?'linkReopen':'linkResolved',isResolved?'↩ Reabrir alerta':'✅ Marcar arrumado');b.type='button';
  b.title=isResolved?'Reabrir marcacao manual':'Somente arquiva o alerta manualmente; nao prova que o video funciona';
  b.addEventListener('click',function(){
   if(!isResolved&&!confirm('Voce conferiu ou corrigiu esta fonte? A marcacao e manual e NAO confirma reproducao automaticamente.'))return;
   var pass=(0,__jojoRuntime.jojoPromptMaster)('Master Key para '+(isResolved?'reabrir':'marcar como arrumado')+' esta fonte:');
   if(!pass)return;
   b.disabled=true;
   fetch(base+'/api/jojo-monitor/links/resolve',{method:'POST',cache:'no-store',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:pass,sourceKey:sourceKey,action:action})})
    .then(function(r){return r.json().then(function(d){if(!r.ok)throw Error(d.message||'Falha ao salvar');return d})})
    .then(function(){update()})
    .catch(function(e){alert('Nao foi possivel salvar na Oracle: '+e.message)})
    .finally(function(){b.disabled=false});
  });box.append(b)
 }
 function update(){
  if(!base)return;
  var generation=++healthGeneration;
  return fetch(base+'/api/jojo-monitor/links/status',{cache:'no-store',credentials:'omit'}).then(function(r){if(!r.ok)throw Error('Status indisponível');return r.json()}).then(function(d){
   if(generation!==healthGeneration)return;
   var manualResolved=d.manualResolutions||{};
   var c=d.counts||{},total=Number(d.totalSources||0),pending=Number(c.nao_verificado||0),checked=Math.max(0,total-pending),pct=total?Math.round(checked/total*100):0;
   var susp=Number(c.suspeito||0)+Number(c.provavelmente_indisponivel||0),restr=Number(c.acesso_restrito||0),okn=Number(c.pagina_acessivel||0),uncertain=Number(c.incerto||0),recent=Number(d.recent48h||0);
   function tone(box,cls){box.className='linkHealthStat '+cls;return box}
   stats.replaceChildren(stat('Fontes cadastradas',String(total)),tone(stat('HTTP 200 (reprodução NÃO testada)',String(okn)),'warn'),tone(stat('Sinais de falha',String(susp)),susp?'bad':''),tone(stat('Respostas incertas / timeout',String(uncertain)),uncertain?'warn':''),tone(stat('Acesso restrito',String(restr)),restr?'warn':''),tone(stat('Sem nenhuma consulta',String(pending)),pending?'warn':''),stat('Reavaliadas nas últimas 48h',String(recent)));
   var bar=(0,__jojoRuntime.el)('div','linkHealthBar'),fill=document.createElement('i');fill.style.width=pct+'%';bar.append(fill);bar.setAttribute('role','progressbar');bar.setAttribute('aria-valuenow',String(pct));bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');
   var lab=(0,__jojoRuntime.el)('div','linkHealthBarLabel');lab.append((0,__jojoRuntime.el)('span','','Histórico: '+checked.toLocaleString('pt-BR')+' de '+total.toLocaleString('pt-BR')+' fontes já consultadas ('+pct+'%); reprodução não avaliada'),(0,__jojoRuntime.el)('span','',pending?'Faltam '+pending.toLocaleString('pt-BR')+' · ~'+Math.max(1,Math.ceil(pending/Math.max(1,Number(d.batchSize)||360)))+' rodada(s)':'✅ Todas tiveram pelo menos uma tentativa de consulta; '+uncertain.toLocaleString('pt-BR')+' inconclusivas'));
   stats.append(bar,lab);
   button.disabled=!d.canRequest;
   var lines=(0,__jojoRuntime.el)('div','linkHealthLines');
   function line(k,v){var r=(0,__jojoRuntime.el)('div','');r.append((0,__jojoRuntime.el)('b','',k+': '),document.createTextNode(v));lines.append(r)}
   line('Última execução',date(d.checkedAt)+' · '+(d.batchSize||0)+' requisições nesta rodada');
   line('Último teste de página',date(d.lastProbeAt));
   if(!Number(d.batchSize||0))line('⚠️ Rodada sem testes','0 fontes testadas; os totais abaixo são registros históricos, NÃO verificações desta execução');
   line('Reprodução no player','0 fontes verificadas automaticamente; confirme no player ou use o lápis para corrigir');
   line('Situação',d.running?'⏳ Executando na Oracle':d.queued?'⏳ Na fila':'Parado, aguardando a próxima rodada');
   if(d.cooldownSeconds)line('Próxima verificação manual','em '+Math.ceil(d.cooldownSeconds/60)+' min');else if(!d.running&&!d.queued)line('Próxima verificação manual','disponível agora');
   if(d.error)line('⚠️ Aviso',String(d.error));
   if(d.catalogueFailures&&d.catalogueFailures.length)line('⚠️ Catálogos','alguns não puderam ser lidos ('+d.catalogueFailures.length+')');
   line('Resultado',susp+' sinais de falha; '+uncertain+' respostas inconclusivas. HTTP 200 jamais conta como vídeo funcionando.');
   var foot=(0,__jojoRuntime.el)('div','linkHealthNote','A checagem é da página, não da reprodução. Erros do player podem ocorrer com HTTP 200. Fontes suspeitas são sugeridas, nunca substituídas automaticamente.');
   info.replaceChildren(lines,foot);
   issues.replaceChildren();
   var tabs=(0,__jojoRuntime.el)('div','jojoStatusTabs'),pane=(0,__jojoRuntime.el)('div','jojoStatusPane'),nav=(0,__jojoRuntime.el)('div','jojoStatusTabs');
   var data={pending:[],done:[],reports:[]},buttons={},labels={pending:'⚠️ Pendentes',done:'✅ Concluídos',reports:'🚨 Relatos'};
   function choose(k){healthTab=k;healthPage=0;draw()}
   tabs.setAttribute('role','tablist');Object.keys(labels).forEach(function(k){var btn=(0,__jojoRuntime.el)('button','',labels[k]);btn.type='button';btn.setAttribute('role','tab');btn.onclick=function(){choose(k)};buttons[k]=btn;tabs.append(btn)});
   issues.append(tabs,pane,nav);
   function draw(){if(generation!==healthGeneration)return;Object.keys(labels).forEach(function(k){buttons[k].textContent=labels[k]+' ('+data[k].length+')';buttons[k].setAttribute('aria-selected',String(k===healthTab))});var rows=data[healthTab],pages=Math.max(1,Math.ceil(rows.length/15));healthPage=Math.min(healthPage,pages-1);pane.replaceChildren();nav.replaceChildren();if(healthTab==='reports')pane.append((0,__jojoRuntime.el)('p','linkHealthNote','Exibindo relatos manuais em aberto. Não é teste de reprodução.'));if(!rows.length)pane.append((0,__jojoRuntime.el)('p','jojoEmpty','Nenhum registro neste filtro.'));rows.slice(healthPage*15,(healthPage+1)*15).forEach(function(x){pane.append(x.render())});var prev=(0,__jojoRuntime.el)('button','','‹ Anterior'),next=(0,__jojoRuntime.el)('button','','Próxima ›');prev.type=next.type='button';prev.disabled=healthPage===0;next.disabled=healthPage>=pages-1;prev.onclick=function(){healthPage--;draw()};next.onclick=function(){healthPage++;draw()};nav.append(prev,(0,__jojoRuntime.el)('span','', (rows.length?healthPage*15+1:0)+'–'+Math.min(rows.length,(healthPage+1)*15)+' de '+rows.length+' · Página '+(healthPage+1)+'/'+pages+' · 15 por página'),next);if(Number(d.issueCount)>((d.issues||[]).length))pane.prepend((0,__jojoRuntime.el)('p','linkHealthNote','Relatório contém '+(d.issues||[]).length+' de '+d.issueCount+' alertas. Execute nova verificação para atualizar o relatório.'));}
   function renderIssue(issue){
    var event=issue.event||{},fixed=!!manualResolved[issue.sourceKey],card=(0,__jojoRuntime.el)('div','linkHealthIssue'+(fixed?' manuallyResolved':''));
    var name=event.title||'Evento sem identificação',company=(event.company||'').toUpperCase();
    card.append((0,__jojoRuntime.el)('strong','',(fixed?'✅ ARRUMADO · ':'')+company+' · '+name+' · '+(event.date||'')));
    var labels={suspeito:'⚠️ Indício de falha (404/410 ou mensagem de vídeo removido mesmo com 200)',provavelmente_indisponivel:'❌ Possível remoção após 3 verificações separadas',acesso_restrito:'🔒 Restrição regional ou de acesso; não é prova de remoção',incerto:'❔ Timeout/erro de rede: a reprodução NÃO foi confirmada'};
    card.append((0,__jojoRuntime.el)('small','',fixed?'Marcado manualmente como arrumado. O resultado automático anterior está preservado.':(labels[issue.state]||issue.state)));
    var a=(0,__jojoRuntime.el)('a','', '↗ Conferir fonte');a.href=issue.url;a.target='_blank';a.rel='noopener noreferrer';card.append(a);editHealth(card,issue.sourceKey,fixed);
    (issue.alternatives||[]).forEach(function(candidate){
      var row=(0,__jojoRuntime.el)('div','');row.append((0,__jojoRuntime.el)('small','hint','💡 Possível substituto: '+candidate.title+' · '+candidate.reason));
      var open=(0,__jojoRuntime.el)('a','','↗ Conferir alternativa');open.href=candidate.url;open.target='_blank';open.rel='noopener noreferrer';row.append(open);
      var review=(0,__jojoRuntime.el)('button','','🔎 Encontrar no AutoMatch');review.type='button';review.addEventListener('click',function(){
       (0,__jojoRuntime.$)('linkHealthPanel').open=false;
       (0,__jojoRuntime.$)('reviewSearch').value=candidate.title||candidate.videoId;
       (0,__jojoRuntime.$)('reviewRelevance').value='all';
       (0,__jojoRuntime.$)('reviewPlatform').value=candidate.platform;
       (0,__jojoRuntime.$)('reviewSearch').dispatchEvent(new Event('input',{bubbles:true}));
      });row.append(review);card.append(row)
    });
    return card;
   }
   (Array.isArray(d.issues)?d.issues:[]).forEach(function(issue){data[manualResolved[issue.sourceKey]?'done':'pending'].push({key:issue.sourceKey,render:function(){return renderIssue(issue)}})});draw();
   fetch('https://jojomds11.github.io/wrestling-chronology-feed/config/broken_sources.json?t='+Date.now(),{cache:'no-store'}).then(function(r){if(!r.ok)throw Error('Relatos indisponíveis');return r.json()}).then(function(doc){if(generation!==healthGeneration)return;var keys=Object.keys(doc.sources||{}).filter(function(k){return doc.sources[k]&&doc.sources[k].verifyManually});var unresolved=keys.filter(function(k){return !manualResolved[k]});var count=tone(stat('Relatos manuais em aberto',String(unresolved.length)),unresolved.length?'bad':'ok');count.setAttribute('role','button');count.tabIndex=0;count.style.cursor='pointer';count.onclick=function(){choose('reports')};count.onkeydown=function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();choose('reports')}};stats.append(count);
   keys.forEach(function(k){var fixed=!!manualResolved[k],rec=doc.sources[k];var entry={key:k,render:function(){var box=(0,__jojoRuntime.el)('div','linkHealthIssue'+(fixed?' manuallyResolved':''));box.append((0,__jojoRuntime.el)('strong','',(fixed?'✅ ARRUMADO · ':'⚠️ ')+k),(0,__jojoRuntime.el)('small','',fixed?'Marcado manualmente como arrumado. Reabra caso o erro volte.':String(rec.status||'Vídeo reportado como quebrado')));var link=k.split(':');if(link[0]==='okru'&&/^\d+$/.test(link[1])){var a=(0,__jojoRuntime.el)('a','','↗ Conferir no OK.ru');a.href='https://ok.ru/video/'+link[1];a.target='_blank';a.rel='noopener noreferrer';box.append(a)}editHealth(box,k,fixed);return box}};if(!fixed)data.reports.push(entry);var dest=data[fixed?'done':'pending'];if(!dest.some(function(x){return x.key===k}))dest.push(entry)});draw();}).catch(function(){if(generation===healthGeneration){buttons.reports.textContent='🚨 Relatos indisponíveis';buttons.reports.disabled=true}});
  }).catch(function(){if(generation!==healthGeneration)return;button.disabled=true;(0,__jojoRuntime.txt)(info,'Não foi possível consultar a saúde dos links na Oracle. Os vídeos não foram alterados.')})
 }
 (0,__jojoRuntime.pfMonitorConfig)().then(function(d){
  base=String(d.apiBase||'').replace(/\/+$/,'');if(!/^https:\/\/[^\/\s?#]+$/.test(base))throw Error();if((0,__jojoRuntime.pfAdminVisible)()&&(0,__jojoRuntime.$)('linkHealthPanel').open)return update();
 }).catch(function(){button.disabled=true;(0,__jojoRuntime.txt)(info,'API Oracle indisponível. O verificador automático é independente do site.')});
 (0,__jojoRuntime.$)('linkHealthRefresh').addEventListener('click',update);
 (0,__jojoRuntime.$)('linkHealthPanel').addEventListener('toggle',function(){if(this.open)update()});
 button.addEventListener('click',function(){if(button.disabled)return;key.value='';(0,__jojoRuntime.txt)(feedback,'');dlg.showModal();__jojoRuntime.jojoRefreshMasterSessionUI();(key.disabled?send:key).focus()});
 (0,__jojoRuntime.$)('linkHealthCancel').addEventListener('click',function(){dlg.close()});
 dlg.addEventListener('close',function(){key.value='';(0,__jojoRuntime.txt)(feedback,'')});
 (0,__jojoRuntime.$)('linkHealthForm').addEventListener('submit',function(e){
  e.preventDefault();if(!base||send.disabled)return;
  const wasAuthenticated=key.disabled;
  __jojoRuntime.jojoRefreshMasterSessionUI();
  if(wasAuthenticated&&!key.disabled){(0,__jojoRuntime.txt)(feedback,'Sessão expirada. Autentique-se novamente.');key.focus();return;}
  if(!key.disabled&&!key.value){key.reportValidity();return;}
  send.disabled=true;(0,__jojoRuntime.txt)(feedback,'Solicitando verificação…');
  fetch(base+'/api/jojo-monitor/links/request',{method:'POST',cache:'no-store',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:key.value})})
   .then(function(r){return r.json().then(function(data){return {ok:r.ok,data:data}})})
   .then(function(result){key.value='';(0,__jojoRuntime.txt)(feedback,result.data.message||'Resposta recebida');update();if(result.ok){dlg.close();setTimeout(update,1500);setTimeout(update,18000)}})
   .catch(function(){key.value='';(0,__jojoRuntime.txt)(feedback,'Falha na conexão com a Oracle.')})
   .finally(function(){send.disabled=false})
 });
 document.addEventListener('visibilitychange',function(){if((0,__jojoRuntime.pfAdminVisible)()&&(0,__jojoRuntime.$)('linkHealthPanel').open)update()});
 setInterval(function(){if((0,__jojoRuntime.pfAdminVisible)()&&(0,__jojoRuntime.$)('linkHealthPanel').open)update()},30000);
}

function am192CoverAudit(panel){
 const R=__jojoRuntime,E=(...a)=>R.el(...a),box=E('section','jc-panel');box.dataset.am191Pane='covers';let bar=E('div','jc-filters'),status=E('p','jc-note','Clique para verificar o acervo. Nenhuma foto será removida.'),list=E('div'),pager=E('div','jl182-audit-actions'),type=R.jcSelect(bar,'Tipo',[['missing','Sem foto cadastrada'],['with_video','Eventos com vídeo'],['without_video','Eventos sem vídeo'],['duplicate','Fotos repetidas em datas diferentes']],'missing'),co=R.jcSelect(bar,'Empresa',[['','Todas'],...R.codes.map(x=>[x,R.names[x]])]),q=R.jcField(bar,'Pesquisar show ou data'),year=R.jcSelect(bar,'Ano',[['','Todos'],...Array.from({length:100},(_,i)=>[String(new Date().getFullYear()-i),String(new Date().getFullYear()-i)])]),scan=R.jcButton('🔎 Verificar capas',run,'act primary');let rows=[],groups=[],page=0;
 function urlKey(u){try{let p=new URL(u);p.hash='';return p.href}catch(e){return ''}}
 function render(){list.replaceChildren();let match=r=>(!co.value||(r._company||r.company)===co.value)&&(!year.value||String(r.date).startsWith(year.value))&&R.clean([r.title,r.date].join(' ')).includes(R.clean(q.value));let all=type.value==='missing'?rows.filter(x=>!x.photo&&match(x.r)):type.value==='with_video'?rows.filter(x=>x.hasVideo&&match(x.r)):type.value==='without_video'?rows.filter(x=>!x.hasVideo&&match(x.r)):groups.filter(g=>g.items.some(x=>match(x.r)));let max=Math.max(0,Math.ceil(all.length/20)-1);page=Math.min(page,max);status.textContent=`${rows.length} eventos lidos · ${rows.filter(x=>!x.photo).length} sem foto · ${rows.filter(x=>x.hasVideo).length} com vídeo · ${rows.filter(x=>!x.hasVideo).length} sem vídeo · ${groups.length} URLs repetidas em datas diferentes · ${all.length} neste filtro. Capas oficiais repetidas podem ser intencionais.`;
 function event(x,parent){let r=x.r,line=E('div','ja38-cover-row');if(x.photo){let im=E('img');im.loading='lazy';im.src=x.photo;im.referrerPolicy='no-referrer';im.style.cssText='width:120px;max-height:75px;object-fit:contain';line.append(im)}else line.append(E('div','ja38-no-cover','Sem capa'));line.append(E('strong','',r.title+' · '+r.date+' · '+(R.names[r._company||r.company]||'')),E('small','',x.hasVideo?'🎬 Com vídeo':'Sem vídeo'),R.jcButton('✏ Editar evento',()=>{R.openEventEditor(r)}),R.jcButton('🖼 Escolher foto',()=>{R.openEventEditor(r);R.jojoMagicCover(false)}));line.append(linkGroup(r));parent.append(line)}
 for(let item of all.slice(page*20,page*20+20)){if(['missing','with_video','without_video'].includes(type.value))event(item,list);else{let group=E('details','jc-panel');group.append(E('summary','',`${item.items.length} eventos · ${new Set(item.items.map(x=>x.r.date)).size} datas`));for(let x of item.items)event(x,group);list.append(group)}}if(!all.length)list.append(E('p','','Nenhum item encontrado neste filtro.'));pager.replaceChildren(R.jcButton('← Anterior',()=>{if(page){page--;render()}}),E('span','',`${page+1}/${max+1}`),R.jcButton('Próxima →',()=>{if(page<max){page++;render()}}))}
 async function run(){if(!R.jojoIsAdmin())return;scan.disabled=true;status.textContent='Carregando catálogos e edições…';try{let token=R.jojoMemberSession?.token,out=[],failed=[];for(let i=0;i<R.codes.length;i+=3){let result=await Promise.allSettled(R.codes.slice(i,i+3).map(c=>R.jl162Rows(c)));for(let j=0;j<result.length;j++){let x=result[j];if(x.status==='fulfilled')out.push(...x.value);else failed.push(R.codes[i+j])}}if(!R.jojoIsAdmin()||token!==R.jojoMemberSession?.token)return;let seen=new Set(),map=new Map();rows=[];for(let r of out){let id=R.watchId(r);if(seen.has(id))continue;seen.add(id);let photo=R.eventImage(r)[0]||'',hasVideo=(R.editorBaseForEvent?.(r)||r.sources||[]).length>0,x={r,photo,hasVideo};rows.push(x);if(photo){let key=urlKey(photo);if(!key)continue;if(!map.has(key))map.set(key,[]);map.get(key).push(x)}}groups=[...map].filter(([k,items])=>new Set(items.map(x=>x.r.date)).size>1).map(([key,items])=>({key,items})).sort((a,b)=>b.items.length-a.items.length);page=0;render();if(failed.length)status.textContent+=' · Parcial: falha em '+failed.join(', ')}catch(e){status.textContent=e.message}finally{scan.disabled=false}}
 for(let v of [type,co,q,year])v.onchange=()=>{page=0;render()};q.oninput=()=>{page=0;render()};box.append(E('h3','','🖼 Auditoria de capas'),bar,scan,status,list,pager);panel.append(box);
}
function am191Organize(panel){
 if(!panel||panel.querySelector('.am193-review-tabs'))return;
 const paneFor=node=>{let id=node.id;if(['reviewSourcesPanel'].includes(id))return 'sources';if(['linkHealthPanel','jl16Review','jl162AuditFeedback','jl13NVReport','jl15NJPW','jl1918StardomAudit'].includes(id))return 'audit';if(node.classList.contains('amSyncBar'))return 'sync';if(node.querySelector('#reviewManualUrl,#archInput')||id==='archPanel')return 'manual';if(node.classList.contains('reviewHead')||node.tagName==='P'&&!id&&node.classList.contains('reviewHint'))return '';return 'candidates'};
 for(let node of [...panel.children]){let pane=paneFor(node);if(pane)node.dataset.am191Pane=pane}
 am192CoverAudit(panel);mountAdminTools(panel,__jojoRuntime);
 const pendingShows=document.createElement('section');pendingShows.id='am191PendingShows';pendingShows.className='jc-panel';pendingShows.dataset.am191Pane='pending-shows';pendingShows.hidden=true;panel.append(pendingShows);
 let tabs=document.createElement('nav');tabs.className='am193-review-tabs';tabs.setAttribute('aria-label','Áreas do AutoMatch');let defs=[['candidates','🎬 Candidatos'],['pending-shows','📋 Shows pendentes'],['manual','🔗 Vincular manual'],['sources','📡 Fontes'],['audit','🔎 Auditorias'],['covers','🖼 Capas'],['sync','🔄 Sincronização'],['tools','🛠 Tools']];
 const show=key=>{panel.dataset.am191Active=key;for(let node of panel.children){if(node.dataset.am191Pane)node.hidden=node.dataset.am191Pane!==key}for(let b of tabs.children){let active=b.dataset.key===key;b.setAttribute('aria-pressed',String(active));b.classList.toggle('primary',active)}if(key==='sources'){let d=panel.querySelector('#reviewSourcesPanel');if(d)d.open=true}if(key==='pending-shows'&&typeof panel.__jojoRenderPendingShows==='function')panel.__jojoRenderPendingShows()};
 for(let [k,label] of defs){let b=document.createElement('button');b.type='button';b.dataset.key=k;b.textContent=label;b.onclick=()=>show(k);tabs.append(b)}panel.querySelector('.reviewHead').after(tabs);show('candidates');new MutationObserver(()=>{if(panel.open)show('candidates')}).observe(panel,{attributes:true,attributeFilter:['open']});
}


 function reviewClassify1946(c,company){return classifyVideo1946(company?Object.assign({},c,{company:company}):c)}
 function initReviewPanel(){
 am191Organize(document.getElementById("reviewPanel"));
 const dmMonitor=mountDmMonitor(__jojoRuntime);
 var metaSelected=null,candidateLoadState='idle';
 var cfg='', candidates=[], approvedIds=new Set(), selectedCandidate=null, selectedId='', selectedPlatform='okru', selectedManualUrl='', DKEY='jojo_am_dismissed', AUTO_MS=300000;
 var TKEY='jojo_am_trash',PKEY='jojo_am_purged',THKEY='jojo_am_thumbs',trashMode=false,reviewKeySession='';
 function readJ(k,def){try{var v=JSON.parse(localStorage.getItem(k)||'null');return v&&typeof v==='object'?v:def}catch(e){return def}}
 var trash=readJ(TKEY,{});if(Array.isArray(trash))trash={};
 var purged=new Set((function(){var a=readJ(PKEY,[]);return Array.isArray(a)?a.map(String):[]})());
 try{var oldList=JSON.parse(localStorage.getItem(DKEY)||'[]');if(Array.isArray(oldList)){oldList.forEach(function(k){k=String(k);if(k.indexOf(':')<0)k='okru:'+k;if(!trash[k]&&!purged.has(k))trash[k]={ts:Date.now()}});localStorage.removeItem(DKEY)}}catch(e){}
 var legacyTrash=Object.assign({},trash),legacyPurged=new Set(purged);
 var reviewRevision=0,reviewReady=false,reviewWriting=false,reviewExcluded=new Set(),reviewSnapshot=readJ('jojo_am_shared_snapshot_182',{});
 function reviewCanonical(k){let p=String(k).indexOf(':');if(p<0)return String(k);let t=String(k).slice(0,p).toLowerCase();return ({'ok.ru':'okru','ok':'okru','bilibili.tv':'bilibili','internet archive':'archive'}[t]||t)+':'+String(k).slice(p+1).trim()}
 function reviewPersist(){try{localStorage.setItem('jojo_am_shared_snapshot_182',JSON.stringify({trash,purged:[...purged],excluded:[...reviewExcluded]}))}catch(e){}}
 if(reviewSnapshot.trash&&typeof reviewSnapshot.trash==='object'){trash=Object.assign({},reviewSnapshot.trash,legacyTrash);purged=new Set([...(Array.isArray(reviewSnapshot.purged)?reviewSnapshot.purged:[]),...legacyPurged]);reviewExcluded=new Set(Array.isArray(reviewSnapshot.excluded)?reviewSnapshot.excluded:[])}
 
 function hasLegacy(){return Object.keys(legacyTrash).length||legacyPurged.size}
 function showLegacyButton(){(0,__jojoRuntime.$)('reviewImportOld').hidden=!hasLegacy()}
 function setRemoteState(d){
  if(!d||!d.shared)return;
  trash=Object.fromEntries(Object.entries(Object.assign({},d.trash||{},legacyTrash)).map(([k,v])=>[reviewCanonical(k),v]));
  purged=new Set([].concat(Array.isArray(d.purged)?d.purged:[],Array.from(legacyPurged)).map(reviewCanonical));
  reviewReady=!reviewWriting;reviewPersist();showLegacyButton();render();(0,__jojoRuntime.jojoRenderEventCandidates)();if(panel.__jojoRenderPendingShows)panel.__jojoRenderPendingShows();
 }
 function refreshRemoteReview(){if(reviewWriting||!cfg||!(0,__jojoRuntime.jojoIsAdmin)())return Promise.resolve();let gen=++reviewRevision;return Promise.all([fetch(cfg+'/api/jojo-monitor/review/state',{cache:'no-store',credentials:'omit'}).then(r=>{if(!r.ok)throw Error('Lixeira compartilhada indisponível');return r.json()}),(0,__jojoRuntime.jcCall)('review_excluded')]).then(([d,x])=>{if(gen!==reviewRevision||reviewWriting||!(0,__jojoRuntime.jojoIsAdmin)())return;if(!d||!d.shared)throw Error('Estado compartilhado não confirmado');reviewExcluded=new Set((x.keys||[]).map(reviewCanonical));setRemoteState(d)}).catch(e=>{if(gen===reviewRevision){reviewReady=false;setMsg('⚠️ Revisão indisponível; candidatos ocultos para não ressuscitar descartes. '+e.message);render()}})}
 function adminKey(){return (0,__jojoRuntime.jojoPromptMaster)('Master Key da Oracle para alterar a lixeira compartilhada:')}
 function remoteAction(action,items){
  if(!cfg)return Promise.reject(Error('API Oracle não conectada'));
  var k=adminKey();if(!k)return Promise.reject(Error('Operação cancelada'));
  ++reviewRevision;return fetch(cfg+'/api/jojo-monitor/review/action',{method:'POST',cache:'no-store',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:k,action:action,items:items||[]})}).then(function(r){return r.json().then(function(d){if(!r.ok){if(r.status===401)reviewKeySession='';throw Error(d.message||'Falha na Oracle')}return d})}).then(function(d){setRemoteState(d);return d});
 }
 function asItem(c){return {key:candidateKey(c),t:String(c.title||'').slice(0,160),d:String(c.duration||''),th:/^https:\/\//.test(c.thumbnailUrl||'')?c.thumbnailUrl:''}}
 function migration(){
  if(!hasLegacy())return Promise.resolve();
  var list=Object.keys(legacyTrash).map(function(k){var t=legacyTrash[k];return {key:k,t:t.t||'',d:t.d||'',th:t.th||''}}),dead=Array.from(legacyPurged).map(function(k){return {key:k}});
  var job=Promise.resolve();
  for(var i=0;i<list.length;i+=200){let group=list.slice(i,i+200);job=job.then(function(){return remoteAction('import',group)})}
  for(var j=0;j<dead.length;j+=200){let group=dead.slice(j,j+200);job=job.then(function(){return remoteAction('purge',group)})}
  return job.then(function(){legacyTrash={};legacyPurged.clear();try{localStorage.removeItem(TKEY);localStorage.removeItem(PKEY)}catch(e){};showLegacyButton();return refreshRemoteReview()});
 }
 let reviewMutation=Promise.resolve();
 function changeReview(action,items){
  if(!(0,__jojoRuntime.jojoIsAdmin)())return Promise.resolve();
  const task=async()=>{reviewWriting=true;reviewReady=false;++reviewRevision;render();let d;try{await migration();let ids=action==='empty_trash'?trashKeys():((items||[]).map(x=>x.key));d=await remoteAction(action,items||[]);if(action==='purge'||action==='empty_trash'){ids=[...new Set([...ids,...(Array.isArray(d.purged)?d.purged:[])].map(reviewCanonical))];for(let i=0;i<ids.length;i+=200){let x=await (0,__jojoRuntime.jcCall)('review_exclude',{op:'purge',keys:ids.slice(i,i+200)});reviewExcluded=new Set(x.keys||[])}}else if(action==='restore_purged'){let x=await (0,__jojoRuntime.jcCall)('review_exclude',{op:'restore_all',keys:[]});reviewExcluded=new Set(x.keys||[])}reviewPersist()}finally{reviewWriting=false;await refreshRemoteReview()}return d};
  reviewMutation=reviewMutation.catch(()=>{}).then(task).catch(err=>{if(err.message!=='Operação cancelada'){reviewReady=false;render();alert('Não foi possível confirmar toda a operação na Oracle: '+err.message)}});return reviewMutation;
 }
 showLegacyButton();

 var dismissed={has:function(k){let c=reviewCanonical(k);return !!trash[k]||!!trash[c]||purged.has(k)||purged.has(c)||reviewExcluded.has(c)}};
 function trashKeys(){return Object.keys(trash).filter(k=>!reviewExcluded.has(reviewCanonical(k))&&!purged.has(reviewCanonical(k)))}
 function toTrash(c){trash[candidateKey(c)]={t:String(c.title||'').slice(0,160),d:String(c.duration||''),th:/^https:\/\//.test(c.thumbnailUrl||'')?c.thumbnailUrl:'',ts:Date.now()}}
 function thumbCache(){var o=readJ(THKEY,{});return Array.isArray(o)?{}:o}
 function candidateKey(c){return reviewCanonical(String(c.platform||c.type||'okru')+':'+String(c.videoId))}
 function linkedIds(){var ids=new Set();function visit(e){if(!e)return;(e.sources||[]).forEach(function(x){if(x&&x.videoId)ids.add(candidateKey(x))})} (__jojoRuntime.state.updates||[]).forEach(visit);(__jojoRuntime.stAllRows||[]).forEach(visit);(__jojoRuntime.state.rows||[]).forEach(visit);Object.keys(__jojoRuntime.state.cache||{}).forEach(function(k){var obj=__jojoRuntime.state.cache[k];(Array.isArray(obj)?obj:(obj&&obj.catalogue&&obj.catalogue.episodes||[])).forEach(visit)});for(const [id,e] of Object.entries(__jojoRuntime.state.eventEdits||{})){const removed=new Set(e.removed||[]);for(const x of e.added||[]){if(x.videoId&&!removed.has(__jojoRuntime.editSourceKey(x)))ids.add(candidateKey(x));}}return ids}

 document.addEventListener('jojo:rc11-event-saved',()=>{render();updateBadge();load(true)});
 function pendingList(){if(!reviewReady)return [];var linked=linkedIds(),showLinked=(0,__jojoRuntime.$)('reviewShowLinked')&&(0,__jojoRuntime.$)('reviewShowLinked').checked;return candidates.filter(function(c){var id=candidateKey(c);return !dismissed.has(id)&&(showLinked||(!approvedIds.has(id)&&!linked.has(id)))})}
 function unknown(c){return !c.title&&!c.duration}
 function updateBadge(){var n=pendingList().length,b=(0,__jojoRuntime.$)('autoMatchBadge');(0,__jojoRuntime.txt)(b,String(n));b.hidden=!n}
 var target38=null,page38=0,size38=25,selected38=new Map(),selectionOwner38=null;var panel=(0,__jojoRuntime.$)('reviewPanel'),grid=(0,__jojoRuntime.$)('reviewCandidates'),message=(0,__jojoRuntime.$)('reviewMessage'),dialog=(0,__jojoRuntime.$)('reviewDialog');
 function setMsg(s){(0,__jojoRuntime.txt)(message,s)}
 function sourceApiBase(){
  if(cfg)return Promise.resolve(String(cfg).replace(/\/+$/,''));
  return fetch('https://jojomds11.github.io/wrestling-chronology-feed/config/monitor_api.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('API indisponível');return r.json()}).then(c=>{
   const base=String(c.apiBase||'').replace(/\/+$/,'');if(!/^https:\/\/[^/\s?#]+$/i.test(base))throw Error('API HTTPS inválida');return base;
  });
 }
 function sourceKeyValue(){
  const input=(0,__jojoRuntime.$)('reviewSourceKey');
  let value=String(input?.value||__jojoRuntime.jojoMemberSession?.token||'').trim();
  if(!value&&!__jojoRuntime.jojoMemberSession?.token&&typeof __jojoRuntime.jojoPromptMaster==='function'){value=String(__jojoRuntime.jojoPromptMaster('Master Key da Oracle para gerenciar fontes:')||'').trim();if(input&&value)input.value=value;}
  return value;
 }
 function sourceField(id){return (0,__jojoRuntime.$)(id)}
 function sourceTags(id){return String(sourceField(id)?.value||'').split(/[,;\n]/).map(x=>x.trim()).filter(Boolean)}
 function manageSource(action,profile,enabled){
  return sourceApiBase().then(base=>{
   const body={key:sourceKeyValue(),action};
   if(profile?.id)body.id=profile.id;
   if(action==='add'||action==='update'){
    body.url=sourceField('reviewSourceUrl').value.trim();
    body.label=sourceField('reviewSourceLabel').value.trim();
    body.platform=sourceField('reviewSourcePlatform')?.value||'auto';
    body.permanentId=sourceField('reviewSourcePermanentId')?.value.trim()||'';
    body.companies=sourceTags('reviewSourceCompanies');
    body.categories=sourceTags('reviewSourceCategories');
    body.priority=sourceField('reviewSourcePriority')?.value||'medium';
    body.status=sourceField('reviewSourceStatus')?.value||'pending_verification';
    body.notes=sourceField('reviewSourceNotes')?.value.trim()||'';
   }
   if(action==='set_enabled')body.enabled=!!enabled;
   if(!body.key)throw Error('Entre na conta administradora ou informe a Master Key.');
   return fetch(base+'/api/jojo-monitor/sources/manage',{method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(r=>r.json().catch(()=>({message:'Resposta inválida da Oracle'})).then(d=>{if(!r.ok)throw Error(d.message||'Não foi possível alterar a fonte');return d;}));
  });
 }
 var sourceEditingId='';
 var monitoredProfileStates=new Map(),monitoredProfileLabels=new Map();
 function resetSourceForm(){
  sourceEditingId='';
  const ids=['reviewSourceId','reviewSourceUrl','reviewSourceLabel','reviewSourcePermanentId','reviewSourceCompanies','reviewSourceCategories','reviewSourceNotes'];
  ids.forEach(id=>{const el=sourceField(id);if(el)el.value='';});
  const platform=sourceField('reviewSourcePlatform'),priority=sourceField('reviewSourcePriority'),status=sourceField('reviewSourceStatus');
  if(platform)platform.value='auto';if(priority)priority.value='high';if(status)status.value='active';
  const submit=sourceField('reviewSourceSubmit'),cancel=sourceField('reviewSourceCancel'),key=sourceField('reviewSourceKey');
  if(submit)submit.textContent='Salvar fonte';if(cancel)cancel.hidden=true;
  if(key&&!__jojoRuntime.jojoMemberSession?.token)key.value='';
 }
 function loadReviewProfiles(){
  if(dmMonitor)dmMonitor.refresh().catch(e=>{const node=document.querySelector('#jl1924Dm [role="status"]');if(node)node.textContent=e.message});
  var links=sourceField('reviewSourcesLinks'),note=sourceField('reviewSourcesNote'),candidateFilter=sourceField('reviewProfile');
  return sourceApiBase().then(base=>fetch(base+'/api/jojo-monitor/sources?t='+Date.now(),{cache:'no-store',credentials:'omit'}).then(r=>r.json().then(d=>{if(!r.ok)throw Error(d.message||'Fontes indisponíveis');return d;}))).then(function(config){
   var profiles=(config.profiles||[]).filter(function(p){return p&&p.id&&/^https:\/\//.test(p.url||'');});
   monitoredProfileStates.clear();monitoredProfileLabels.clear();
   profiles.forEach(function(p){monitoredProfileStates.set(String(p.id),p.status||(p.enabled?'active':'paused'));monitoredProfileLabels.set(String(p.id),String(p.label||p.id));});
   var report=config.report||{},found=new Map(((report&&report.profiles)||[]).map(function(p){return [p.id,p]}));
   var oldCandidate=candidateFilter.value;
   candidateFilter.replaceChildren(new Option('Todos os perfis ativos',''));
   profiles.filter(p=>p.status==='active'||p.enabled).forEach(function(p){candidateFilter.add(new Option(p.label||p.id,p.id))});
   if(profiles.some(p=>p.id===oldCandidate&&(p.status==='active'||p.enabled)))candidateFilter.value=oldCandidate;
   function setFilter(id,values,first){
    var el=sourceField(id);if(!el)return;
    var selected=el.value;el.replaceChildren(new Option(first,''));
    Array.from(new Set(values.filter(Boolean))).sort().forEach(v=>el.add(new Option(v,v)));
    if(Array.from(el.options).some(o=>o.value===selected))el.value=selected;
   }
   setFilter('reviewSourceFilterPlatform',profiles.map(p=>({okru:'OK.ru',bilibili:'Bilibili',dailymotion:'Dailymotion',archive:'Internet Archive',youku:'Youku',other:'Outra'}[p.platform]||p.platform)),'Todas');
   setFilter('reviewSourceFilterCompany',profiles.flatMap(p=>Array.isArray(p.companies)?p.companies:[]),'Todas');
   setFilter('reviewSourceFilterCategory',profiles.flatMap(p=>Array.isArray(p.categories)?p.categories:[]),'Todas');
   var platformFilter=sourceField('reviewSourceFilterPlatform'),companyFilter=sourceField('reviewSourceFilterCompany'),categoryFilter=sourceField('reviewSourceFilterCategory'),statusFilter=sourceField('reviewSourceFilterStatus');
   var platformLabels={okru:'OK.ru',bilibili:'Bilibili',dailymotion:'Dailymotion',archive:'Internet Archive',youku:'Youku',other:'Outra'};
   var statusNames={active:'Ativa',paused:'Pausada',pending_verification:'Pendente de verificação',problem:'Problema na fonte',removed:'Removida'};
   var stateNames={lista_lida:'Leitura OK',lista_parcial:'Leitura parcial',acesso_restrito:'Acesso restrito',sessao_ou_acesso_restrito:'Acesso restrito',sem_links_visiveis:'Sem vídeos detectáveis',consulta_falhou:'Falha na leitura',limite_requisicoes:'Limite do provedor',url_invalida:'URL não reconhecida',coleta_archive_separada:'Adaptador Archive pendente',coleta_bilibili_pendente:'Adaptador Bilibili pendente',coleta_youku_pendente:'Adaptador Youku pendente',adaptador_pendente:'Adaptador pendente'};
   var selectedPlatform=platformFilter?.value||'',selectedCompany=companyFilter?.value||'',selectedCategory=categoryFilter?.value||'',selectedStatus=statusFilter?.value||'';
   var filtered=profiles.filter(function(p){
    var state=p.status||(p.enabled?'active':'paused');
    return (!selectedPlatform||(platformLabels[p.platform]||p.platform)===selectedPlatform)
      &&(!selectedCompany||(p.companies||[]).includes(selectedCompany))
      &&(!selectedCategory||(p.categories||[]).includes(selectedCategory))
      &&(selectedStatus?state===selectedStatus:state!=='removed');
   });
   links.replaceChildren();const make=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;e.className=cls;return e;};
   const wrap=make('div','','jf42-table-wrap'),table=make('table','','jf42-table'),head=make('thead'),tr=make('tr');
   ['Plataforma','Fonte / identificador','Companhias e categorias','Vídeos / lutas','Última publicação','Última verificação','Situação / coleta','Ações'].forEach(t=>tr.append(make('th',t)));
   head.append(tr);table.append(head);const body=make('tbody');
   filtered.forEach(function(p){
    const check=found.get(p.id)||p.observed||{},row=make('tr'),platform=make('span',platformLabels[p.platform]||p.platform,'jf42-platform jf42-'+p.platform);
    const label=make('div',p.label||p.id),permanent=make('small',p.permanentId?'ID: '+p.permanentId:'ID não confirmado','jf42-source-stat');label.append(permanent);
    const tagText=[...(p.companies||[]),...(p.categories||[])].join(' · ')||'—';
    const tags=make('span',tagText,'jf42-source-stat');
    const link=make('a',p.url.replace(/^https:\/\//,''));link.href=p.url;link.target='_blank';link.rel='noopener noreferrer';link.title=p.url;
    const stats=make('div','Total: '+(p.videoCount==null?'não disponível':((p.videoCountApproximate?'~':'')+String(p.videoCount)))+' · Analisados: '+(p.videosAnalyzed==null?'não disponível':String(p.videosAnalyzed))+' · Lutas: '+(p.matchesIdentified==null?'não disponível':String(p.matchesIdentified))+' · Vinculadas: '+(p.matchesLinked==null?'não disponível':String(p.matchesLinked)),'jf42-source-stat');
    const latest=make('span',p.latestPublication?new Date(p.latestPublication).toLocaleDateString('pt-BR'):'não disponível');
    const checkedValue=p.lastVerifiedAt||check.checkedAt||report.checkedAt;
    const checked=make('span',checkedValue?new Date(checkedValue).toLocaleString('pt-BR'):'não disponível');
    const status=p.status||(p.enabled?'active':'paused'),observed=status==='removed'?'Não será consultada':(check.state?stateNames[check.state]||check.state:'Aguardando leitura');
    const state=make('span',(statusNames[status]||status)+' · '+observed,'jf42-state jf42-status-'+status);
    const cells=[platform,label,tags,stats,latest,checked,state];
    cells.forEach(value=>{const td=make('td');td.append(value);row.append(td);});
    const actions=make('td'),actionWrap=make('div','','ja38-actions');
    const open=make('a','↗ Perfil','act secondary');open.href=p.url;open.target='_blank';open.rel='noopener noreferrer';actionWrap.append(open);
    if(p.adapterSupported&&(p.platform==='okru'||p.platform==='dailymotion'||p.platform==='youku')){
     const view=make('button','Consultar vídeos','act secondary');view.type='button';view.onclick=()=>__jojoRuntime.jf42Inspect?.(p.id);actionWrap.append(view);
    }
    if(status==='active'){
     const verify=make('button','Verificar','act secondary');verify.type='button';verify.onclick=()=>{
      verify.disabled=true;manageSource('verify',p).then(d=>{sourceField('reviewSourceFeedback').textContent='✓ '+d.message;loadReviewProfiles();})
       .catch(e=>sourceField('reviewSourceFeedback').textContent='⚠ '+e.message).finally(()=>{verify.disabled=false;});
     };actionWrap.append(verify);
    }
    if(/^[A-Za-z0-9_. \u00b7-]{3,120}$/.test(p.id)){
     const edit=make('button','Editar','act secondary');edit.type='button';edit.onclick=()=>{
      sourceEditingId=p.id;sourceField('reviewSourceId').value=p.id;sourceField('reviewSourceUrl').value=p.url;sourceField('reviewSourceLabel').value=p.label||p.id;
      sourceField('reviewSourcePlatform').value=p.platform||'auto';sourceField('reviewSourcePermanentId').value=p.permanentId||'';
      sourceField('reviewSourceCompanies').value=(p.companies||[]).join(', ');sourceField('reviewSourceCategories').value=(p.categories||[]).join(', ');
      sourceField('reviewSourcePriority').value=p.priority||'medium';sourceField('reviewSourceStatus').value=status==='removed'?'pending_verification':status;
      sourceField('reviewSourceNotes').value=p.notes||'';
      sourceField('reviewSourceSubmit').textContent='Salvar alterações';sourceField('reviewSourceCancel').hidden=false;
      sourceField('reviewSourceFeedback').textContent='Editando '+(p.label||p.id)+'. As alterações serão salvas na Oracle.';
      sourceField('reviewSourceAddForm').scrollIntoView({block:'center'});sourceField('reviewSourceUrl').focus();
     };actionWrap.append(edit);
     const toggle=make('button',status==='active'?'Pausar':'Ativar','act secondary');toggle.type='button';toggle.onclick=()=>{
      if(status==='removed'){sourceField('reviewSourceFeedback').textContent='Uma fonte removida é preservada no histórico. Cadastre-a novamente caso precise reintroduzi-la.';return;}
      toggle.disabled=true;manageSource('set_enabled',p,status!=='active').then(d=>{sourceField('reviewSourceFeedback').textContent='✓ '+d.message;resetSourceForm();loadReviewProfiles();})
       .catch(e=>sourceField('reviewSourceFeedback').textContent='⚠ '+e.message).finally(()=>{toggle.disabled=false;});
     };actionWrap.append(toggle);
     const del=make('button','Excluir','act secondary');del.type='button';del.onclick=()=>{
      if(!confirm('Excluir '+(p.label||p.id)+' da lista ativa? O registro histórico será preservado.'))return;
      del.disabled=true;manageSource('delete',p).then(d=>{sourceField('reviewSourceFeedback').textContent='✓ '+d.message;resetSourceForm();loadReviewProfiles();})
       .catch(e=>sourceField('reviewSourceFeedback').textContent='⚠ '+e.message).finally(()=>{del.disabled=false;});
     };actionWrap.append(del);
    }
    actions.append(actionWrap);row.append(actions);body.append(row);
   });
   table.append(body);wrap.append(table);links.append(wrap);
   const active=profiles.filter(p=>(p.status|| (p.enabled?'active':'paused'))==='active').length;
   (0,__jojoRuntime.txt)(note,active+' fonte(s) ativa(s) · '+profiles.length+' registro(s) no Oracle · '+filtered.length+' exibida(s). '+(report.checkedAt?'Última leitura: '+new Date(report.checkedAt).toLocaleString('pt-BR')+'. ':'Aguardando a primeira leitura. ')+'Estatísticas ausentes aparecem como “não disponível”; lutas e shows exigem revisão separada.');
   [platformFilter,companyFilter,categoryFilter,statusFilter].forEach(el=>{if(el&&!el.dataset.jf42Bound){el.dataset.jf42Bound='1';el.addEventListener('change',loadReviewProfiles);}});
  }).catch(function(error){
   (0,__jojoRuntime.txt)(note,'Não foi possível consultar as fontes persistidas na Oracle: '+error.message+'. A edição fica bloqueada até a API responder.');links.replaceChildren();
  });
 }
 __jojoRuntime.jf42ReloadProfiles=loadReviewProfiles;
 var newSourceForm=(0,__jojoRuntime.$)('reviewSourceAddForm');
 const sourceUrl=(0,__jojoRuntime.$)('reviewSourceUrl'),sourceKey=(0,__jojoRuntime.$)('reviewSourceKey'),sourceCancel=(0,__jojoRuntime.$)('reviewSourceCancel');
 if(sourceKey)sourceKey.required=!__jojoRuntime.jojoMemberSession?.token;
 if(sourceCancel)sourceCancel.addEventListener('click',resetSourceForm);
 if(newSourceForm)newSourceForm.addEventListener('submit',function(e){
  e.preventDefault();var submit=(0,__jojoRuntime.$)('reviewSourceSubmit'),feedback=(0,__jojoRuntime.$)('reviewSourceFeedback'),url=sourceUrl.value.trim(),label=(0,__jojoRuntime.$)('reviewSourceLabel').value.trim();
  submit.disabled=true;feedback.textContent=sourceEditingId?'Salvando alterações na fonte…':'Cadastrando fonte no monitor…';
  manageSource(sourceEditingId?'update':'add',{id:sourceEditingId||undefined}).then(function(d){feedback.textContent='✓ '+d.message;resetSourceForm();loadReviewProfiles();})
   .catch(function(err){feedback.textContent='⚠ '+err.message;if(!__jojoRuntime.jojoMemberSession?.token)sourceKey.value='';})
   .finally(function(){submit.disabled=false;});
 });
 function loadArchiveSuggestions(){return fetch('https://jojomds11.github.io/wrestling-chronology-feed/archive_candidates.json?t='+Date.now(),{cache:'no-store'})
  .then(function(r){if(!r.ok)throw Error('Sugestões do Internet Archive indisponíveis (HTTP '+r.status+').');return r.json()})
  .then(function(j){if(!Array.isArray(j.candidates))throw Error('Formato inválido em archive_candidates.json.');return j.candidates.filter(function(c){return c&&c.platform==='archive'&&/^a[0-9a-f]{32}$/.test(c.videoId||'')&&/^https:\/\/archive\.org\/download\//.test(c.url||'')})})}
 async function loadSubmittedCandidates(){
  if(!(0,__jojoRuntime.jojoIsAdmin)())throw Error('Apenas administradores podem consultar os candidatos enviados.');
  var current=await (0,__jojoRuntime.jojoAccount)('historical_submitted_candidate_list');
  if(!current.seeded){
   var response=await fetch('https://raw.githubusercontent.com/JOJOMDS11/wrestling-chronology-feed/main/config/submitted_candidates.json?t='+Date.now(),{cache:'no-store'});
   if(!response.ok)throw Error('Não foi possível migrar submitted_candidates.json (HTTP '+response.status+').');
   var legacy=await response.json();
   if(!Array.isArray(legacy.candidates))throw Error('Formato inválido em submitted_candidates.json.');
   await (0,__jojoRuntime.jojoAccount)('historical_submitted_candidate_seed',{candidates:legacy.candidates});
   current=await (0,__jojoRuntime.jojoAccount)('historical_submitted_candidate_list');
  }
  if(!Array.isArray(current.candidates))throw Error('A Oracle retornou uma lista inválida de candidatos enviados.');
  return current.candidates.filter(function(c){
   return c&&['okru','archive','bilibili','dailymotion','youku'].indexOf(c.platform)>=0&&
    typeof c.videoId==='string'&&typeof c.url==='string'&&c.submittedForReview===true;
  });
 }
 function initSubmittedCandidateForm(){
  var form=(0,__jojoRuntime.$)('reviewCandidateAddForm');
  if(!form||form.dataset.bound==='1')return;
  form.dataset.bound='1';
  form.addEventListener('submit',async function(event){
   event.preventDefault();
   if(!(0,__jojoRuntime.jojoIsAdmin)())return;
   var urlInput=(0,__jojoRuntime.$)('reviewCandidateUrl'),titleInput=(0,__jojoRuntime.$)('reviewCandidateTitle'),feedback=(0,__jojoRuntime.$)('reviewCandidateFeedback'),button=(0,__jojoRuntime.$)('reviewCandidateSubmit');
   var url=String(urlInput.value||'').trim(),title=String(titleInput.value||'').trim(),parsed,platform='',videoId='';
   try{parsed=new URL(url)}catch(e){feedback.textContent='Informe uma URL válida.';return}
   if(parsed.protocol!=='https:'||parsed.username||parsed.password){feedback.textContent='Use uma URL HTTPS pública.';return}
   var host=parsed.hostname.toLowerCase(),m;
   if((host==='ok.ru'||host==='www.ok.ru')&&(m=parsed.pathname.match(/^\/video\/(\d{8,20})\/?$/))){platform='okru';videoId=m[1];url='https://ok.ru/video/'+videoId;}
   else if((host==='archive.org'||host==='www.archive.org')&&(m=parsed.pathname.match(/^\/download\/([a-z0-9]{20,40})\/(.+)$/i))){platform='archive';videoId=m[1].toLowerCase();}
   else if(['bilibili.com','www.bilibili.com','bilibili.tv','www.bilibili.tv'].includes(host)&&(m=parsed.pathname.match(/\/video\/([A-Za-z0-9_-]+)/))){platform='bilibili';videoId=m[1];}
   else if((host==='dailymotion.com'||host==='www.dailymotion.com')&&(m=parsed.pathname.match(/^\/video\/([A-Za-z0-9]+)/))){platform='dailymotion';videoId=m[1];}
   else if(['youku.com','www.youku.com','v.youku.com'].includes(host)&&(m=parsed.pathname.match(/\/v_show\/id_([A-Za-z0-9=]+)/))){platform='youku';videoId=m[1];}
   else {feedback.textContent='Plataforma/URL ainda não suportada para candidato avulso.';return}
   if(title.length<3){feedback.textContent='Informe o título do vídeo.';return}
   button.disabled=true;feedback.textContent='Salvando candidato na Oracle…';
   try{
    var result=await (0,__jojoRuntime.jojoAccount)('historical_submitted_candidate_add',{platform:platform,videoId:videoId,url:url,title:title,videoKind:'unknown'});
    feedback.textContent=result.message||'Candidato salvo.';
    if(result.duplicate)feedback.textContent='Já cadastrado: '+result.message;
    urlInput.value='';titleInput.value='';
    await load(true);
   }catch(error){feedback.textContent='Falha ao salvar: '+error.message;}
   finally{button.disabled=false;}
  });
 }
 initSubmittedCandidateForm();
 function openCandidateMeta(c){
  metaSelected=c;
  (0,__jojoRuntime.txt)((0,__jojoRuntime.$)('candidateMetaSource'),(c.platform||'okru')+':'+c.videoId+' · Alteracoes apenas da ficha de revisao');
  (0,__jojoRuntime.$)('candidateMetaTitle').value=c.title||'Video '+c.videoId;
  (0,__jojoRuntime.$)('candidateMetaQuality').value=quality(c);
  (0,__jojoRuntime.$)('candidateMetaDuration').value=c.duration||'';
  (0,__jojoRuntime.$)('candidateMetaThumb').value=c.thumbnailUrl||'';
  (0,__jojoRuntime.$)('candidateMetaKey').value='';(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('candidateMetaFeedback'),'Nao altera o video, nao vincula e nao confirma reproducao.');
  (0,__jojoRuntime.$)('candidateMetaDialog').showModal();
 }
 (0,__jojoRuntime.$)('candidateMetaCancel').addEventListener('click',function(){(0,__jojoRuntime.$)('candidateMetaDialog').close()});
 (0,__jojoRuntime.$)('candidateMetaDialog').addEventListener('close',function(){(0,__jojoRuntime.$)('candidateMetaKey').value='';metaSelected=null});
 (0,__jojoRuntime.$)('candidateMetaForm').addEventListener('submit',function(e){
  e.preventDefault();if(!metaSelected||!cfg)return;
  var submit=(0,__jojoRuntime.$)('candidateMetaSave'),payload={candidateKey:candidateKey(metaSelected),title:(0,__jojoRuntime.$)('candidateMetaTitle').value.trim(),duration:(0,__jojoRuntime.$)('candidateMetaDuration').value.trim(),thumbnailUrl:(0,__jojoRuntime.$)('candidateMetaThumb').value.trim()};
  submit.disabled=true;
  (0,__jojoRuntime.txt)((0,__jojoRuntime.$)('candidateMetaFeedback'),'Salvando na Oracle...');
  var save=metaSelected.submittedForReview?
   (0,__jojoRuntime.jojoAccount)('historical_submitted_candidate_update',payload):
   fetch(cfg+'/api/jojo-monitor/review/metadata',{method:'POST',cache:'no-store',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:(0,__jojoRuntime.$)('candidateMetaKey').value,sourceKey:payload.candidateKey,title:payload.title,quality:(0,__jojoRuntime.$)('candidateMetaQuality').value,duration:payload.duration,thumbnailUrl:payload.thumbnailUrl})})
    .then(function(r){return r.json().then(function(d){if(!r.ok)throw Error(d.message||'Nao foi possivel editar');return d})});
  Promise.resolve(save).then(function(){(0,__jojoRuntime.$)('candidateMetaKey').value='';(0,__jojoRuntime.$)('candidateMetaDialog').close();return load(true)})
   .catch(function(err){(0,__jojoRuntime.$)('candidateMetaKey').value='';(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('candidateMetaFeedback'),err.message)})
   .finally(function(){submit.disabled=false});
 });

 var pfReviewJob=null;
 function load(silent){if(!(0,__jojoRuntime.jojoIsAdmin)())return Promise.resolve();if(pfReviewJob)return pfReviewJob;pfReviewJob=(0,__jojoRuntime.pfFullCatalogues)().then(()=>loadCore(silent)).catch(e=>{candidateLoadState='error';setMsg('Catálogo indisponível: '+e.message)}).finally(()=>{pfReviewJob=null});return pfReviewJob}
 __jojoRuntime.rc116AutoMatchCandidates=async()=>{if(!__jojoRuntime.jojoIsAdmin())throw Error('Apenas administradores');await load(true);if(!__jojoRuntime.jojoIsAdmin())throw Error('Sessão alterada');if(candidateLoadState!=='ok')throw Error('AutoMatch indisponível');return pendingList().slice();};
 function loadCore(silent){
  candidateLoadState='loading';
  if(!silent)setMsg('Consultando candidatos e aprovações na Oracle e Internet Archive…');
  return fetch('https://jojomds11.github.io/wrestling-chronology-feed/config/monitor_api.json?t='+Date.now(),{cache:'no-store'}).then(function(r){if(!r.ok)throw Error('Sem configuração');return r.json()}).then(function(conf){
   cfg=String(conf.apiBase||'').replace(/\/+$/,'');if(!/^https:\/\/[^/\s?#]+$/.test(cfg))throw Error('Endereço HTTPS não configurado');
   return loadReviewProfiles().then(()=>refreshRemoteReview()).then(()=>Promise.all([fetch(cfg+'/api/jojo-monitor/candidates',{cache:'no-store',credentials:'omit'}),fetch(cfg+'/api/jojo-monitor/approved',{cache:'no-store',credentials:'omit'}),loadArchiveSuggestions(),loadSubmittedCandidates(),fetch(cfg+'/api/jojo-monitor/review/metadata',{cache:'no-store',credentials:'omit'}).then(function(r){return r.ok?r.json():{items:{}}}).catch(function(){return {items:{}}})]));
  }).then(function(res){if(!res[0].ok||!res[1].ok)throw Error('API indisponível');return Promise.all([res[0].json(),res[1].json(),Promise.resolve(res[2]),Promise.resolve(res[3]),Promise.resolve(res[4])])}).then(function(data){
   var mergedCandidates=new Map();
   (Array.isArray(data[0].candidates)?data[0].candidates:[]).concat(data[2]||[],data[3]||[]).forEach(function(c){
    var origins=(c.sourceProfiles||[]).filter(Boolean).map(String);
    if(!origins.length&&c.origin)origins=[String(c.origin)];
    var activeOrigins=origins.filter(function(id){return monitoredProfileStates.get(id)!=='removed'});
    if(origins.length&&!activeOrigins.length&&!c.submittedForReview)return;
    if(c.sourceProfiles)c.sourceProfiles=activeOrigins;
    var k=candidateKey(c),prev=mergedCandidates.get(k);
    if(!prev){mergedCandidates.set(k,c);return}
    // Preserve the real Oracle title/thumbnail while adding an administrator's review hint.
    var hints=(prev.possibleEventIds||[]).concat(c.possibleEventIds||[]);
    prev.possibleEventIds=Array.from(new Set(hints));
    if(c.submittedForReview&&c.url==='https://ok.ru/video/'+c.videoId){prev.submittedForReview=true;prev.url=c.url}
    if((!prev.title||/^(смотреть|watch|video)$/i.test(prev.title))&&c.title)prev.title=c.title;
   });
   var metadata=(data[4]&&data[4].items)||{};
   candidates=Array.from(mergedCandidates.values()).map(function(c){var record=metadata[candidateKey(c)];if(record){c.title=record.title||c.title;c.manualQuality=record.quality;c.duration=record.duration||'';if(record.thumbnailUrl)c.thumbnailUrl=record.thumbnailUrl;}
    // Editorial clips and individual bouts must never be suggested as complete shows.
    var nonShowContent=isNonShowContentTitle1946([c.title,c.context].filter(Boolean).join(' '));
    var day=nonShowContent?'':reviewDateFromTitle(c.title),programme=nonShowContent?'':reviewSuggestedProgramme(c,detectedCompany(c));
    var suggestions=nonShowContent?[]:(__jojoRuntime.state.updates||[]).filter(function(e){return day&&programme&&e.date===day&&(0,__jojoRuntime.clean)(e.show||'')===(0,__jojoRuntime.clean)(programme)&&
      (e.company===detectedCompany(c)||(programme==='NXT'&&e.company==='wwe'));}).map(function(e){return e.id});
    c.possibleEventIds=nonShowContent?[]:Array.from(new Set((c.possibleEventIds||[]).concat(suggestions))).slice(0,8);
    return c});
   var quota=data[0];
   (0,__jojoRuntime.txt)((0,__jojoRuntime.$)('reviewLinkQuota'),Number.isFinite(Number(quota.linksDailyLimit))&&quota.linksDailyLimit!=null?'🔗 Vinculações hoje: '+Number(quota.linksUsedToday||0)+' / '+Number(quota.linksDailyLimit)+' · restam '+Number(quota.linksRemainingToday||0)+' (reset 00h Brasília)':'🔗 Limite de vinculações: consulte a Oracle após instalar a API atualizada.');
   approvedIds=new Set((data[1].approved||[]).map(candidateKey));
   __jojoRuntime.state.approvedSources=(0,__jojoRuntime.approvedSourcesByEvent)(data[1].approved||[]);__jojoRuntime.state.approvalsLive=true;
   if(__jojoRuntime.state.rows&&__jojoRuntime.state.rows.length){__jojoRuntime.state.rows.forEach(__jojoRuntime.applyEventEditRow);if(__jojoRuntime.stAllRows!==__jojoRuntime.state.rows)__jojoRuntime.stAllRows.forEach(__jojoRuntime.applyEventEditRow);if(__jojoRuntime.stView==='library'||__jojoRuntime.stView==='home')(0,__jojoRuntime.apply)()}
   // Suggestions are metadata only. No show is linked without manual approval.
   var hints={};var alreadyLinked=linkedIds();
   candidates.forEach(function(c){var key=candidateKey(c);if(approvedIds.has(key)||alreadyLinked.has(key)||dismissed.has(key))return;
    (c.possibleEventIds||[]).forEach(function(id){if(typeof id==='string')hints[id]=(hints[id]||0)+1});
   });
   __jojoRuntime.state.autoMatchHints=hints;candidateLoadState='ok';
   pendingShowCache=null;
   (0,__jojoRuntime.jojoRenderEventCandidates)();renderRecentShortcuts();
   applyThumbnailCandidates(candidates);render();renderPendingShows();return refreshRemoteReview();
  }).catch(function(err){candidateLoadState='error';(0,__jojoRuntime.jojoRenderEventCandidates)();if(!silent){setMsg('Não foi possível buscar os candidatos: '+err.message);grid.replaceChildren()}})
 }

 var jl164LoadJob=null;
 __jojoRuntime.jl164MonitorCandidates=async function(){if(!(0,__jojoRuntime.jojoIsAdmin)())return {items:[],error:true};if(candidateLoadState!=='ok'){if(!jl164LoadJob)jl164LoadJob=load(true).finally(()=>{jl164LoadJob=null});await jl164LoadJob;}let linked=linkedIdsForAudit();return {items:reviewReady?candidates.filter(c=>!dismissed.has(candidateKey(c))&&!approvedIds.has(candidateKey(c))&&!linked.has(candidateKey(c))):[],error:candidateLoadState!=='ok'||!reviewReady,excluded:reviewReady?[...new Set([...Object.keys(trash),...purged,...reviewExcluded,...approvedIds,...linked].map(reviewCanonical))]:[]}};
 function linkedIdsForAudit(){return linkedIds()}
 __jojoRuntime.jojoFindCoverCandidates=async function(r){if(candidateLoadState!=='ok')await load(true);return (0,__jojoRuntime.jojoCoverChoices)(r,reviewReady?candidates:[],(c,event)=>(0,__jojoRuntime.jojoEventMatch)(c,event,reviewDateFromTitle),c=>dismissed.has(candidateKey(c)))};
 __jojoRuntime.jojoRenderEventCandidates=function(){var panel=(0,__jojoRuntime.$)('jojoEventCandidates'),r=__jojoRuntime.state.current;panel.hidden=!r||!(0,__jojoRuntime.jojoIsAdmin)();if(panel.hidden||!(0,__jojoRuntime.$)('jcTechFold')?.open)return;if(candidateLoadState==='idle'){candidateLoadState='loading';load(true);}var rows=(0,__jojoRuntime.$)('jojoEventCandidatesRows');rows.replaceChildren();var linked=linkedIds(),matches=pendingList().filter(c=>!approvedIds.has(candidateKey(c))&&!linked.has(candidateKey(c))&&(r._company==='njpw'||r.company==='njpw'?(0,__jojoRuntime.jl164Match)(c,{date:r.date,title:r.title,catalogueIds:[r.id]},'njpw'):(0,__jojoRuntime.jojoEventMatch)(c,r,reviewDateFromTitle)));var info=matches.length?matches.length+' possível(is) correspondência(s), não confirmadas. Revise antes de vincular.':'Nenhuma correspondência nos dados carregados.';if(candidateLoadState==='error')info='Consulta falhou; lista anterior, se disponível. '+info;else if(candidateLoadState==='idle'||candidateLoadState==='loading')info='Lista ainda não atualizada. '+info;(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jojoEventCandidatesStatus'),info);matches.slice(0,12).forEach(c=>{var line=(0,__jojoRuntime.el)('div','reviewHint');line.style.cssText='display:flex;gap:10px;align-items:center;justify-content:space-between;padding:6px 0';line.append((0,__jojoRuntime.el)('span','',(c.platform||'okru')+' · '+(c.title||'Sem título identificado')));var b=(0,__jojoRuntime.el)('button','act','Revisar');b.type='button';b.onclick=()=>{if(!(0,__jojoRuntime.jojoIsAdmin)())return;var ev=__jojoRuntime.state.current;(0,__jojoRuntime.close)();openCandidate(Object.assign({},c,{possibleEventIds:[ev.id].concat(c.possibleEventIds||[])}),null,ev);};line.append(b);rows.append(line)})};
 (0,__jojoRuntime.$)('jojoEventCandidatesRefresh').onclick=function(){if(!(0,__jojoRuntime.jojoIsAdmin)())return;(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jojoEventCandidatesStatus'),'Consultando a lista existente na Oracle…');load(false).then(()=>(0,__jojoRuntime.jojoRenderEventCandidates)())};
 function renderRecentShortcuts(){
  var box=(0,__jojoRuntime.$)('reviewRecentShortcuts');if(!box)return;
  box.replaceChildren();
  const now=new Date(),parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now),get=k=>parts.find(x=>x.type===k)?.value,today=get('year')+'-'+get('month')+'-'+get('day'),from=new Date(Date.parse(today+'T12:00:00Z')-13*86400000).toISOString().slice(0,10);
  const R=__jojoRuntime,E=(tag,t='',cls='')=>{const x=document.createElement(tag);x.textContent=t;x.className=cls;return x};
  const id=e=>R.watchId({...e,_company:e._company||e.company});
  const shows=(R.state.updates||[]).filter(e=>e.date>=from&&e.date<today&&!R.jojoScheduleSuppressed(e)).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,200);
  const active=E('div','','ja38-flex'),co=E('select'),brand=E('select'),state=E('select'),list=E('div','','ja38-pending'),msg=E('p','','jc-note');
  state.append(new Option('Pendentes','pending'),new Option('Concluídos','done'),new Option('Todos','all'));
  co.add(new Option('Todas as companhias',''));for(const c of R.codes)co.add(new Option(R.names[c]||c,c));
  let status={},loading=true;
  function draw(){
   list.replaceChildren();
   for(const e of shows){
    const company=e._company||e.company,found=status[id(e)],video=R.jlHasVideo(e)||(R.state.approvedSources?.[e.id]||[]).length>0||(R.state.eventEdits?.[e.id]?.added||[]).length>0;
    const done=Boolean(found?.done||video);
    if(co.value&&company!==co.value||brand.value&&e.show!==brand.value||state.value==='pending'&&done||state.value==='done'&&!done)continue;
    const card=E('article','','ja38-pending-card');
    card.append(E('small',(R.names[company]||company||'')+' · '+R.cardDateBR(e.date)),E('strong',e.title||e.show));
    if(done)card.append(E('small',video||found?.state==='source_registered'?'Fonte cadastrada · reprodução a conferir':'Concluído manualmente'));
    const search=E('button','Buscar candidatos','act secondary');
    search.type='button';search.onclick=()=>{R.$('reviewProfile').value='';R.$('reviewPlatform').value='';R.$('reviewRelevance').value='all';target38=e;R.$('reviewSearch').value=e.show||e.title;page38=0;render();grid.scrollIntoView({block:'start'})};
    card.append(search);
    if(!video&&found?.state!=='source_registered'){
     const finish=E('button',done?'Reabrir':'Marcar resolvido','act secondary');
     finish.type='button';finish.disabled=loading;
     finish.onclick=async()=>{
      finish.disabled=true;
      try{
       const data=await R.jojoAccount('community_mega40_recent_set',{event_id:id(e),done:!done});
       if(!active.isConnected)return;
       delete status[id(e)];Object.assign(status,data.events);msg.textContent='Estado salvo na Oracle.';draw();
      }catch(error){msg.textContent=error.message;}
      finally{finish.disabled=false;}
     };
     card.append(finish);
    }
    list.append(card);
   }
   if(!list.children.length)list.append(E('p','Nenhum show neste filtro.'));
  }
  function filters(){
   brand.replaceChildren(new Option('Todos os programas',''));
   for(const key of [...new Set(shows.filter(e=>!co.value||(e._company||e.company)===co.value).map(e=>e.show).filter(Boolean))].sort())brand.add(new Option(key,key));
   draw();
  }
  active.append(E('h3','Shows recentes sem vídeo'),co,brand,state);box.append(active,msg,list);co.onchange=filters;brand.onchange=state.onchange=draw;filters();
  R.jojoAccount('community_mega40_recent',{events:shows.map(id)}).then(data=>{if(active.isConnected)status=data.events||{};})
   .catch(error=>{if(active.isConnected)msg.textContent=error.message;})
   .finally(()=>{loading=false;if(active.isConnected)draw();});

 }
 
 let pendingShowCache=null,pendingShowCacheJob=null;
 function pendingShowCategory(e){
  const label=__jojoRuntime.clean([e.event_type,e.show,e.title].join(' '));
  if(typeof __jojoRuntime.isPpv==='function'&&__jojoRuntime.isPpv(e))return 'ppv';
  if(/\b(?:special|especial|john cena classic|worlds collide)\b/.test(label))return 'special';
  if(/\b(?:tour|turn[eê]|tournament|torneio|grand prix|cup|league)\b/.test(label))return 'tour';
  return 'weekly';
 }
 function pendingShowUniverse(){
  if(pendingShowCache)return Promise.resolve(pendingShowCache);
  if(pendingShowCacheJob)return pendingShowCacheJob;
  if(typeof __jojoRuntime.pfFullCatalogues!=='function'||typeof __jojoRuntime.mergeUpdates!=='function')return Promise.reject(Error('Catálogos completos indisponíveis no runtime.'));
  pendingShowCacheJob=__jojoRuntime.pfFullCatalogues().then(groups=>{
   const rows=[];
   __jojoRuntime.codes.forEach((code,index)=>{
    const base=Array.isArray(groups[index])?groups[index]:[];
    const merged=__jojoRuntime.mergeManualPpvs(code,__jojoRuntime.mergeUpdates(code,base));
    merged.forEach(event=>{
     if(event&&event.id&&typeof __jojoRuntime.applyEventEditRow==='function')__jojoRuntime.applyEventEditRow(event);
     if(event&&event.id)rows.push(event);
    });
   });
   const unique=new Map();
   rows.forEach(event=>{
    const key=String(event.id||[event.company,event.date,event.title].join('|'));
    const old=unique.get(key);
    if(!old||(!(old.sources||[]).length&&(event.sources||[]).length))unique.set(key,event);
   });
   pendingShowCache=Array.from(unique.values());
   return pendingShowCache;
  }).finally(()=>{pendingShowCacheJob=null;});
  return pendingShowCacheJob;
 }
 function renderPendingShows(){
  const pane=panel.querySelector('#am191PendingShows');if(!pane)return;
  pane.replaceChildren();
  const R=__jojoRuntime,E=(tag,t='',cls='')=>{const x=document.createElement(tag);x.textContent=t;x.className=cls;return x;};
  const status=E('p','','jc-note');
  pane.append(E('h3','📋 Shows pendentes · catálogo completo'),status);
  if(!R.jojoIsAdmin()){status.textContent='Acesso exclusivo da administração.';return;}
  const filters=E('div','','ja38-flex'),company=E('select'),kind=E('select'),query=document.createElement('input');
  company.append(new Option('Todas as companhias',''));
  for(const code of R.codes)company.append(new Option(R.names[code]||code,code));
  kind.append(new Option('Todos os tipos',''),new Option('PPVs / PLEs','ppv'),new Option('Turnês / torneios','tour'),new Option('Especiais','special'),new Option('Semanais comuns','weekly'));
  query.type='search';query.placeholder='Pesquisar show, programa ou data';
  filters.append(company,kind,query);pane.append(filters);
  const list=E('div','','ja38-pending');pane.append(list);
  const from=typeof R.localISODate==='function'?R.localISODate(-60):new Date(Date.now()-60*86400000).toISOString().slice(0,10);
  const today=typeof R.localISODate==='function'?R.localISODate(0):new Date().toISOString().slice(0,10);
  const noTitle=c=>{const t=String(c.title||'').trim();return !t||/^[A-Za-z0-9_-]{12,32}$/.test(t)};
  const titleOf=c=>noTitle(c)?'Título não identificado · vídeo '+String(c.videoId||''):c.title;
  const hrefOf=c=>/^https:\/\//.test(c.url||'')?c.url:(c.platform==='bilibili'?'https://www.bilibili.tv/en/video/'+encodeURIComponent(c.videoId):c.platform==='archive'?(c.detail||'https://archive.org/details/'+encodeURIComponent(c.videoId)):c.platform==='dailymotion'?'https://www.dailymotion.com/video/'+encodeURIComponent(c.videoId):c.platform==='youku'?'https://v.youku.com/v_show/id_'+encodeURIComponent(c.videoId)+'.html':c.platform==='youtube'?'https://www.youtube.com/watch?v='+encodeURIComponent(c.videoId):'https://ok.ru/video/'+encodeURIComponent(c.videoId));
  const eventHasVideo=e=>{
   if(typeof R.applyEventEditRow==='function')R.applyEventEditRow(e);
   if(typeof R.jlHasVideo==='function'&&R.jlHasVideo(e))return true;
   const edit=(R.state.eventEdits||{})[e.id]||{},removed=new Set(Array.isArray(edit.removed)?edit.removed:[]);
   const key=x=>typeof R.editSourceKey==='function'?R.editSourceKey(x):String(x.type||'okru')+'|'+String(x.videoId||'');
   const added=(edit.added||[]).some(x=>x&&x.url&&!removed.has(key(x)));
   const approved=(R.state.approvedSources||{})[e.id]||[];
   return added||approved.some(x=>x&&!removed.has(key(x)));
  };
  let uniqueEvents=[],allCandidates=[],page=0,pageSize=50,ready=false;
  function suggestionsFor(e){
   if(candidateLoadState!=='ok')return [];
   return allCandidates.filter(c=>(c.possibleEventIds||[]).includes(e.id)||
    (typeof R.jojoEventMatch==='function'&&R.jojoEventMatch(c,e,reviewDateFromTitle(c.title))));
  }
  function draw(){
   list.replaceChildren();
   const filtered=uniqueEvents.filter(e=>{
    const co=e._company||e.company||'',category=pendingShowCategory(e);
    const text=R.clean([e.title,e.show,e.date,co,category].join(' '));
    return (!company.value||co===company.value)&&(!kind.value||category===kind.value)&&(!query.value||text.includes(R.clean(query.value)));
   });
   page=Math.min(page,Math.max(0,Math.ceil(filtered.length/pageSize)-1));
   status.textContent=filtered.length+' shows sem vídeo nos últimos 60 dias · '+allCandidates.length+' candidatos pendentes. A lista vem dos catálogos completos; sugestões não criam vínculos.';
   if(candidateLoadState!=='ok')status.textContent+=' · Sugestões AutoMatch indisponíveis nesta leitura.';
   if(!filtered.length)list.append(E('p','Nenhum show pendente neste filtro.'));
   for(const e of filtered.slice(page*pageSize,(page+1)*pageSize)){
    const co=e._company||e.company||'',matches=suggestionsFor(e),card=E('article','','ja38-pending-card');
    card.append(E('small',(R.names[co]||co.toUpperCase())+' · '+R.cardDateBR(e.date)+' · '+({ppv:'PPV / PLE',tour:'Turnê / torneio',special:'Especial',weekly:'Semanal'}[pendingShowCategory(e)])),E('strong',e.title||e.show||'Show sem título'));
    const edit=E('button','✏ Editar show','act secondary');edit.type='button';edit.onclick=()=>{if(R.jojoIsAdmin())R.openEventEditor(e)};
    const search=E('button','Buscar candidatos coletados','act secondary');search.type='button';search.onclick=()=>{
     target38=e;R.$('reviewProfile').value='';R.$('reviewPlatform').value='';R.$('reviewRelevance').value='all';
     R.$('reviewSearch').value=e.show||e.title||e.date;page38=0;
     const nav=panel.querySelector('.am193-review-tabs'),tab=nav&&Array.from(nav.children).find(x=>x.dataset.key==='candidates');if(tab)tab.click();
     render();grid.scrollIntoView({block:'start'});
    };
    card.append(edit,search);
    const manual=E('details','','jojoPendingManualSearch');
    manual.append(E('summary','🔎 Busca manual de vídeo'));
    mountManualVideoSearch(manual,{
     title:e.title||e.show||'',date:e.date||'',company:R.names[co]||co,
     heading:'Buscar este show em plataformas externas',
     addLabel:'Abrir editor com este vídeo',
     onAdd:url=>{
      if(typeof R.jl162OpenLink!=='function')throw Error('Editor de fontes indisponível.');
      R.jl162OpenLink(e,null,url);
      return 'Link preparado no editor. Confira a correspondência, confirme os direitos e salve manualmente.';
     }
    });
    card.append(manual);
    if(matches.length){
     card.append(E('small',matches.length+' candidato(s) coletado(s) sugerido(s) · correspondência por nome/data; confira o conteúdo antes de concluir.'));
     for(const c of matches.slice(0,8)){
      const row=E('div','','ja38-cover-row');
      if(c.thumbnailUrl){const im=document.createElement('img');im.loading='lazy';im.referrerPolicy='no-referrer';im.src=c.thumbnailUrl;im.alt='Miniatura do candidato';im.style.cssText='width:112px;max-height:70px;object-fit:cover;border-radius:8px';row.append(im);}
      const info=E('div','','reviewInfo');info.append(E('strong',titleOf(c)));
      const labels=(c.sourceProfiles||[]).map(id=>monitoredProfileLabels.get(String(id))||id);
      info.append(E('small',[c.platform||'OK.ru',c.duration?'⏱ '+c.duration:'Duração não identificada',c.publishedAt||'',labels.join(', ')].filter(Boolean).join(' · ')));
      if(c.context)info.append(E('small',String(c.context).slice(0,200)));
      const link=E('a','↗ Abrir vídeo','act secondary');link.href=hrefOf(c);link.target='_blank';link.rel='noopener noreferrer';
      const finish=E('button','Concluir','act primary');finish.type='button';finish.onclick=()=>{if(R.jojoIsAdmin())openCandidate(c,null,e)};
      row.append(info,link,finish);card.append(row);
     }
    }else card.append(E('small',candidateLoadState==='ok'?'Nenhuma correspondência segura nos candidatos coletados. Use a busca manual para pesquisar fora da Oracle.':'Aguardando candidatos do AutoMatch.'));
    list.append(card);
   }
   const pager=E('div','','ja38-pager');
   const prev=E('button','‹ Anterior','act secondary'),next=E('button','Próxima ›','act secondary');
   prev.type=next.type='button';prev.disabled=page===0;next.disabled=(page+1)*pageSize>=filtered.length;
   prev.onclick=()=>{page=Math.max(0,page-1);draw();};
   next.onclick=()=>{page++;draw();};
   pager.append(prev,E('span',(filtered.length?String(page*pageSize+1):'0')+'–'+Math.min(filtered.length,(page+1)*pageSize)+' de '+filtered.length),next);
   if(filtered.length>pageSize)list.append(pager);
   const unknown=allCandidates.filter(c=>noTitle(c)&&!(c.possibleEventIds||[]).length);
   if(unknown.length){
    const section=E('section','','jc-panel');section.append(E('h4','Vídeos sem título identificável · '+unknown.length),E('p','O OK.ru forneceu apenas códigos em vez do nome do show. Confira miniatura, duração e página de origem; a correspondência não é presumida.'));
    unknown.slice(0,40).forEach(c=>{
     const row=E('div','','ja38-cover-row');
     if(c.thumbnailUrl){const im=document.createElement('img');im.loading='lazy';im.referrerPolicy='no-referrer';im.src=c.thumbnailUrl;im.alt='Miniatura';im.style.cssText='width:96px;max-height:64px;object-fit:cover;border-radius:8px';row.append(im);}
     const info=E('div','','reviewInfo');info.append(E('strong',titleOf(c)),E('small',[(c.duration?'⏱ '+c.duration:''),(c.context||''),(c.sourceProfiles||[]).map(id=>monitoredProfileLabels.get(String(id))||id).join(', ')].filter(Boolean).join(' · ')));
     const link=E('a','↗ Abrir vídeo','act secondary');link.href=hrefOf(c);link.target='_blank';link.rel='noopener noreferrer';
     const finish=E('button','Identificar / concluir','act primary');finish.type='button';finish.onclick=()=>{if(R.jojoIsAdmin())openCandidate(c)};
     row.append(info,link,finish);section.append(row);
    });
    list.append(section);
   }
  }
  company.onchange=()=>{page=0;draw();};kind.onchange=()=>{page=0;draw();};query.oninput=()=>{page=0;draw();};
  status.textContent='Carregando todos os catálogos para montar a lista de shows…';
  pendingShowUniverse().then(rows=>{
   if(!pane.isConnected||!R.jojoIsAdmin())return;
   const filtered=rows.filter(e=>{
    const date=String(e.date||''),co=e._company||e.company||'';
    return /^\d{4}-\d{2}-\d{2}$/.test(date)&&date>=from&&date<=today&&
      !R.jojoScheduleSuppressed(e)&&!eventHasVideo(e);
   });
   uniqueEvents=Array.from(new Map(filtered.map(e=>[String(e.id||[e.company,e.date,e.title].join('|')),e])).values())
    .sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(a.title||'').localeCompare(String(b.title||'')));
   allCandidates=candidateLoadState==='ok'?pendingList().filter(c=>!approvedIds.has(candidateKey(c))&&!linkedIds().has(candidateKey(c))):[];
   ready=true;draw();
  }).catch(error=>{if(pane.isConnected)status.textContent='Não foi possível montar a lista de shows: '+error.message;});
 }
 panel.__jojoRenderPendingShows=renderPendingShows;

 function durationMinutes(c){
  // OK.ru appends "Playback will start..." directly after the timestamp.
  // Prefer the raw card context and accept both mm:ss and hh:mm:ss.
  var contextMatch=String(c.context||'').match(/(?<!\d)(?:(\d{1,2}):)?(\d{1,2}):([0-5]\d)(?!\d)/);
  if(contextMatch)return (Number(contextMatch[1]||0)*3600+Number(contextMatch[2])*60+Number(contextMatch[3]))/60;
  var v=String(c.duration||'').trim();if(!v)return 0;
  var p=v.split(':').map(Number);if(p.some(function(n){return !Number.isFinite(n)}))return 0;
  return p.reduce(function(t,n){return t*60+n},0)/60;
 }
 function quality(c){
  var name=(0,__jojoRuntime.clean)(String(c.title||''));
  // Strong negative evidence always wins, even over an old saved "best" override.
  var excluded=isNonShowContentTitle1946([name,c.context].filter(Boolean).join(' '));
  if(excluded)return 'extra';
  if(['extra','best','classic'].indexOf(c.manualQuality)>=0)return c.manualQuality;
  var m=durationMinutes(c),year=(name.match(/\b(20[0-3][0-9]|19[89][0-9])\b/)||[])[0];
  var archive=year&&Number(year)<2025;
  var titleShow=/(aew|wwe|wwf|raw|smackdown|dynamite|collision|nxt|rampage|full gear|wrestlemania|royal rumble|summerslam|survivor series|all in|all out|double or nothing|revolution|forbidden door|blood and guts|wrestledream|elimination chamber|backlash|money in the bank|payback|crown jewel|полн|полное шоу)/i.test(name);
  var suggested=(c.possibleEventIds||[]).length>0;
  // A date/company suggestion is not proof of a complete show: require a parsed runtime.
  var best=(m>=55 || (m>=28 && (suggested||titleShow))) && (titleShow||suggested);
  if(m>0&&m<24)best=false;
  if(archive&&best)return 'classic';
  if(best)return 'best';
  return 'extra';
 }
 function applyThumbnailCandidates(list){
  var cache=thumbCache(),byVideo=Object.assign({},cache),byEvent={},dirty=false;
  list.forEach(function(c){if(c.thumbnailUrl&&/^https:\/\//.test(c.thumbnailUrl)&&c.videoId){var k=String(c.platform||'okru')+':'+c.videoId;byVideo[k]=c.thumbnailUrl;if(cache[k]!==c.thumbnailUrl){cache[k]=c.thumbnailUrl;dirty=true}}});
  if(dirty){try{var ks=Object.keys(cache);if(ks.length>600)ks.slice(0,ks.length-600).forEach(function(k){delete cache[k]});localStorage.setItem(THKEY,JSON.stringify(cache))}catch(e){}}
  (__jojoRuntime.state.updates||[]).forEach(function(e){for(var src of (e.sources||[])){var key=String(src.type||'okru')+':'+String(src.videoId||'');var own=/^https:\/\//.test(src.thumbnail||'')?src.thumbnail:'';var url=own||byVideo[key];if(url){byEvent[e.id]=url;if(!e.thumbnail&&!e.poster)e.thumbnail=url;break}}});
  __jojoRuntime.state.thumbByEvent=byEvent;__jojoRuntime.state.thumbByVideo=byVideo;
  Object.keys(__jojoRuntime.state.cache||{}).forEach(function(k){var list=__jojoRuntime.state.cache[k],episodes=Array.isArray(list)?list:(list&&list.catalogue&&list.catalogue.episodes||[]);episodes.forEach(function(e){if(e.thumbnail||e.poster)return;for(var src of (e.sources||[])){var key=String(src.type||'okru')+':'+String(src.videoId||'');if(byVideo[key]){e.thumbnail=byVideo[key];break}}})});
  (0,__jojoRuntime.renderContinue)();if(__jojoRuntime.state.company&&__jojoRuntime.state.filtered.length&&['home','library'].includes(__jojoRuntime.stView))(0,__jojoRuntime.apply)();
 }
 function render(){
  if(selectionOwner38!==__jojoRuntime.jojoMemberSession?.token){selected38.clear();selectionOwner38=__jojoRuntime.jojoMemberSession?.token;page38=0}updateBadge();syncTrashUI();if(trashMode){renderTrash();return}if(!reviewReady){grid.replaceChildren((0,__jojoRuntime.el)('p','reviewHint','Aguardando confirmação da lixeira na Oracle. Nenhum descartado será reapresentado.'));return}
  grid.replaceChildren();var pending=pendingList(),linkedNow=linkedIds();
  var submitted=(0,__jojoRuntime.$)('reviewSubmitted'),priority=pending.filter(function(c){return c.submittedForReview===true});
  submitted.replaceChildren();submitted.hidden=!priority.length;
  if(priority.length){
   var candidate=priority[0];
   submitted.append((0,__jojoRuntime.el)('span','','📌 SmackDown 13/11/2026 · link OK.ru enviado por você, aguardando conferência (não aprovado).'));
   var btn=(0,__jojoRuntime.el)('button','','Conferir e vincular');btn.type='button';
   btn.addEventListener('click',function(){openCandidate(candidate)});submitted.append(btn);
  }
  var relevance=(0,__jojoRuntime.$)('reviewRelevance').value,profileFilter=(0,__jojoRuntime.$)('reviewProfile').value;var q=(0,__jojoRuntime.clean)(((0,__jojoRuntime.$)('reviewSearch').value||'').replace(/&/g,' and ').replace(/[^\p{L}\p{N}]+/gu,' ')).trim(),platform=(0,__jojoRuntime.$)('reviewPlatform').value;
  var stats={best:0,classic:0,extra:0};pending.forEach(function(c){stats[quality(c)]++});
  (0,__jojoRuntime.txt)((0,__jojoRuntime.$)('reviewQualityCounts'),'✅ '+stats.best+' prováveis · 📚 '+stats.classic+' antigos · 🗂 '+stats.extra+' outros');
  var recentCutoff=new Date(Date.now()-45*86400000).toISOString().slice(0,10);
  var visible=pending.filter(function(c){var text=(0,__jojoRuntime.clean)([c.title,c.duration,c.publishedAt,(c.sourceProfiles||[]).join(' '),c.videoId].join(' ').replace(/&/g,' and ').replace(/[^\p{L}\p{N}]+/gu,' '));var category=quality(c),episodeDate=reviewDateFromTitle(c.title),published=String(c.publishedAt||'').slice(0,10),recent=category==='best'&&(episodeDate>=recentCutoff||(!episodeDate&&published>=recentCutoff));return (!profileFilter||(c.sourceProfiles||[]).indexOf(profileFilter)>=0)&&(relevance==='all'||(relevance==='recent'&&recent)||relevance===category)&&(!platform||(c.platform||'okru')===platform)&&(!target38||__jojoRuntime.jojoEventMatch(c,target38,reviewDateFromTitle))&&(!q||target38||q.split(/\s+/).every(function(w){return text.indexOf(w)>=0}))});if(target38)visible.sort((a,b)=>Number(reviewDateFromTitle(b.title)===target38.date)-Number(reviewDateFromTitle(a.title)===target38.date));
  (0,__jojoRuntime.$)('reviewExternalSearch').href='https://www.google.com/search?q='+encodeURIComponent('site:bilibili.tv/en/video/ '+((0,__jojoRuntime.$)('reviewSearch').value||'AEW Dynamite'));

  setMsg(visible.length+' exibido(s) neste filtro · '+pending.length+' candidato(s) não revisados'+(trashKeys().length?' · '+trashKeys().length+' na lixeira':'')+' · Sem publicação automática');
  if(!visible.length)grid.append((0,__jojoRuntime.el)('p','reviewHint','Nenhum candidato encontrado neste filtro. Tente “Todos os candidatos” ou cole o link no campo “Vincular link manual” acima. A Oracle ainda pode estar lendo parcialmente os perfis OK.ru.'));
  page38=Math.min(page38,Math.max(0,Math.ceil(visible.length/size38)-1));
  if(visible.length){const head=(0,__jojoRuntime.el)('div','ja38-candidate-header');for(const t of ['Mídia','Informações do vídeo','Correspondência sugerida','Ações'])head.append((0,__jojoRuntime.el)('span','',t));grid.append(head)}
  visible.slice().sort(function(a,b){return String(b.publishedAt||'').localeCompare(String(a.publishedAt||''))}).slice(page38*size38,(page38+1)*size38).forEach(function(c){
   var card=(0,__jojoRuntime.el)('div','reviewCard ja38-candidate'),info=(0,__jojoRuntime.el)('div','reviewInfo'),im=(0,__jojoRuntime.el)('img','');
   im.alt='Miniatura do vídeo';im.loading='lazy';im.referrerPolicy='no-referrer';
   (0,__jojoRuntime.jojoSetPoster)(im,c.thumbnailUrl,c.title||('Vídeo '+c.videoId),c.platform==='archive'?'ARCHIVE':c.platform==='bilibili'?'BILIBILI':'OK.RU');
   info.append((0,__jojoRuntime.el)('span','reviewQuality '+(quality(c)==='best'?'best':quality(c)==='extra'?'extra':''),quality(c)==='best'?'✅ Possível show completo':quality(c)==='classic'?'📚 Arquivo antigo':'🗂 Revisão secundária'));
   var opaqueTitle=!c.title||/^[A-Za-z0-9_-]{12,32}$/.test(String(c.title).trim());
   info.append((0,__jojoRuntime.el)('strong','',(c.platform==='archive'?'🟪 Internet Archive · ':c.platform==='bilibili'?'🟦 Bilibili · ':'🟠 OK.ru · ')+(opaqueTitle?'Título não identificado · vídeo '+c.videoId:c.title)));
   info.append((0,__jojoRuntime.el)('small','',[(c.duration?'⏱ '+c.duration:''),(c.publishedAt||''),(c.sourceProfiles||[]).map(function(id){return monitoredProfileLabels.get(String(id))||id}).join(', ')].filter(Boolean).join(' · ')||'Duração ou origem não identificada'));
   if(c.context)info.append((0,__jojoRuntime.el)('small','',String(c.context).slice(0,240)));
   if(c.platform==='archive')info.append((0,__jojoRuntime.el)('small','','⚠ Metadados do Archive: confira vídeo, direitos e correspondência antes de aprovar.'));
   if(c.platform==='bilibili')info.append((0,__jojoRuntime.el)('small','','🟦 Link encontrado · reprodução no JOJO não confirmada. Alguns vídeos exigem Premium ou acesso externo.'));
   var match=(0,__jojoRuntime.el)('div','ja38-match');match.append((0,__jojoRuntime.el)('strong','','Revisão necessária'));if((c.possibleEventIds||[]).length){var hints=(c.possibleEventIds||[]).map(function(id){var e=(__jojoRuntime.state.updates||[]).find(function(x){return x.id===id});return e?(e.date+' '+e.title):''}).filter(Boolean);if(hints.length){match.replaceChildren((0,__jojoRuntime.el)('strong','',hints.slice(0,2).join(' / ')),(0,__jojoRuntime.el)('small','','Sugestão por nome e data · conferir'))}}
   var a=(0,__jojoRuntime.el)('a','','↗ Conferir no '+(c.platform==='archive'?'Internet Archive':c.platform==='bilibili'?'Bilibili':'OK.ru'));a.href=c.platform==='archive'?c.detail:c.platform==='bilibili'?'https://www.bilibili.tv/en/video/'+encodeURIComponent(c.videoId):'https://ok.ru/video/'+encodeURIComponent(c.videoId);a.target='_blank';a.rel='noopener noreferrer';a.textContent='Conferir';a.className='act secondary';
   var row=(0,__jojoRuntime.el)('div','reviewRow');
   var isLinked=linkedNow.has(candidateKey(c))||approvedIds.has(candidateKey(c));var b=(0,__jojoRuntime.el)('button','',isLinked?'✓ Já vinculado':detectPart(c.title)?'Revisar luta':'Concluir / revisar');b.type='button';b.disabled=isLinked;if(!isLinked)b.addEventListener('click',function(){openCandidate(c)});
   var x=(0,__jojoRuntime.el)('button','reviewDismiss','🗑 Lixeira');x.type='button';x.title='Dispensar para todos os navegadores pela Oracle';x.addEventListener('click',function(){changeReview('trash',[asItem(c)])});
   var edit=(0,__jojoRuntime.el)('button','','✏️ Editar revisão');edit.type='button';edit.title='Editar o título, duração, miniatura e classificação sem aprovar a fonte';edit.addEventListener('click',function(){openCandidateMeta(c)});
   b.className='act primary';edit.textContent='Editar';x.textContent='Lixeira';row.append(a,b);if(!isLinked){const partial=(0,__jojoRuntime.el)('button','act secondary','Vincular luta');partial.type='button';partial.onclick=()=>{if(!__jojoRuntime.jojoIsAdmin())return;openPartialEditor(__jojoRuntime,{...c,title:c.title,url:a.href,thumbnail:c.thumbnailUrl||c.thumbnail},null,()=>load(true));};row.append(partial)}row.append(edit,x);if(c.submittedForReview===true){const remove=(0,__jojoRuntime.el)('button','act secondary','Excluir envio');remove.type='button';remove.title='Excluir somente o candidato submetido; não apaga vídeos do coletor nem vínculos.';remove.onclick=async()=>{if(!confirm('Excluir este candidato enviado?'))return;remove.disabled=true;try{await (0,__jojoRuntime.jojoAccount)('historical_submitted_candidate_delete',{candidateKey:candidateKey(c)});await load(true)}catch(error){setMsg('Não foi possível excluir o candidato: '+error.message)}finally{remove.disabled=false}};row.append(remove)}const media=(0,__jojoRuntime.el)('div','ja38-media');const ck=document.createElement('input');ck.type='checkbox';ck.setAttribute('aria-label','Selecionar '+(c.title||c.videoId));ck.checked=selected38.has(candidateKey(c));ck.onchange=()=>{if(ck.checked)selected38.set(candidateKey(c),asItem(c));else selected38.delete(candidateKey(c));};media.append(ck,im);card.append(media,info,match,row);grid.append(card)
  })
  var pager=(0,__jojoRuntime.el)('div','ja38-pager');const button=(t,fn)=>{const b=(0,__jojoRuntime.el)('button','act secondary',t);b.type='button';b.onclick=fn;return b};const prev=button('Anterior',()=>{page38--;render()}),next=button('Próxima',()=>{page38++;render()});prev.disabled=page38===0;next.disabled=(page38+1)*size38>=visible.length;const size=document.createElement('select');for(const n of [25,50,100])size.add(new Option(n+' por página',n));size.value=size38;size.onchange=()=>{size38=Number(size.value);page38=0;render()};pager.append(button('Selecionar visíveis',()=>grid.querySelectorAll('input[type=checkbox]').forEach(c=>{c.checked=true;c.dispatchEvent(new Event('change'))})),button('Enviar selecionados à lixeira',()=>{if(selected38.size&&confirm('Enviar '+selected38.size+' candidatos selecionados à lixeira?')){const chosen=[...selected38.values()];if(chosen.length>200){alert('Selecione até 200 por vez.');return}changeReview('trash',chosen);selected38.clear()}}),prev,(0,__jojoRuntime.el)('span','',`${page38+1}/${Math.max(1,Math.ceil(visible.length/size38))} · ${visible.length} candidatos`),next,size);grid.append(pager);

 }
 function syncTrashUI(){var n=trashKeys().length;(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('reviewTrashCount'),String(n));panel.classList.toggle('amTrash',trashMode);(0,__jojoRuntime.$)('reviewTrashBar').hidden=!trashMode}
 function renderTrash(){
  grid.replaceChildren();var keys=trashKeys().sort(function(a,b){return (trash[b].ts||0)-(trash[a].ts||0)});
  (0,__jojoRuntime.txt)((0,__jojoRuntime.$)('reviewTrashInfo'),(keys.length?'🗑 '+keys.length+' item(ns) na lixeira':'🗑 Lixeira vazia')+(new Set([...purged,...reviewExcluded]).size?' · '+new Set([...purged,...reviewExcluded]).size+' excluído(s) de vez':'')+' · Compartilhado pela Oracle'+(hasLegacy()?' · há descartes locais a importar':''));
  if(!keys.length)grid.append((0,__jojoRuntime.el)('p','reviewHint','Nada aqui. Os candidatos que você mandar para a lixeira aparecem nesta lista.'));
  keys.slice(0,150).forEach(function(k){
   var t=trash[k],parts=k.split(':'),platform=parts[0]||'okru',vid=parts[1]||'';
   var card=(0,__jojoRuntime.el)('div','reviewCard'),info=(0,__jojoRuntime.el)('div','reviewInfo'),im=(0,__jojoRuntime.el)('img','');
   im.alt='Miniatura do vídeo';im.loading='lazy';im.referrerPolicy='no-referrer';
   var cached=(thumbCache()[k]||'');(0,__jojoRuntime.jojoSetPoster)(im,t.th||cached,t.t||('Vídeo '+vid),platform==='archive'?'ARCHIVE':platform==='bilibili'?'BILIBILI':'OK.RU');
   info.append((0,__jojoRuntime.el)('strong','',(platform==='archive'?'🟪 Internet Archive · ':platform==='bilibili'?'🟦 Bilibili · ':'🟠 OK.ru · ')+(t.t||'Vídeo '+vid)));
   info.append((0,__jojoRuntime.el)('small','trashMeta',[(t.d?'⏱ '+t.d:''),(t.ts?'Na lixeira desde '+new Date(t.ts).toLocaleDateString('pt-BR'):'')].filter(Boolean).join(' · ')));
   var a=(0,__jojoRuntime.el)('a','','↗ Conferir');a.href=platform==='archive'?'https://archive.org/':platform==='bilibili'?'https://www.bilibili.tv/en/video/'+encodeURIComponent(vid):'https://ok.ru/video/'+encodeURIComponent(vid);a.target='_blank';a.rel='noopener noreferrer';info.append(a);
   var row=(0,__jojoRuntime.el)('div','reviewRow');
   var r=(0,__jojoRuntime.el)('button','reviewRestoreBtn','↩ Restaurar');r.type='button';r.addEventListener('click',function(){changeReview('restore',[{key:k}])});
   var d=(0,__jojoRuntime.el)('button','danger','🧨 Excluir de vez');d.type='button';d.title='Some da lista e não volta, mesmo que a Oracle encontre de novo';d.addEventListener('click',function(){if(confirm('Excluir definitivamente este candidato das sugestões? O episódio e as fontes já cadastradas não serão alterados.'))changeReview('purge',[{key:k}])});
   row.append(r,d);info.append(row);card.append(im,info);grid.append(card)
  })
 }
 function openTrash(on){trashMode=!!on;render();var top=panel.querySelector('.reviewHead');if(top&&top.scrollIntoView)top.scrollIntoView({block:'start'})}
 var reviewEvents=[],allReviewCandidates=[],reviewRequest=0,reviewLoading=false;
  function installReviewCreate1946(){
    const R=__jojoRuntime,help=R.$('reviewEventHelp');if(!help||R.$('reviewCreateEvent'))return;
   let currentHint=null,currentResearch=null;
    const button=document.createElement('button');button.id='reviewCreateEvent';button.type='button';button.className='act secondary';button.textContent='+ Criar evento na cronologia usando estes dados';button.hidden=true;help.after(button);
    const dlg=document.createElement('dialog');dlg.id='reviewCreateEventDialog';dlg.className='reviewDialog';
    dlg.innerHTML='<form id="reviewCreateEventForm" class="reviewForm"><h3>＋ Preparar evento na cronologia</h3><p class="reviewHint">Revise os campos. O evento será criado sem fonte; a aprovação do vídeo continua separada.</p><label>Nome do evento<input id="reviewCreateTitle" maxlength="180" required></label><label>Data do evento<input id="reviewCreateDate" type="date" required></label><label>Programa / série<input id="reviewCreateShow" maxlength="80" required></label><label>Local / arena (se identificado)<input id="reviewCreateVenue" maxlength="140"></label><label>Tipo de conteúdo<select id="reviewCreateType"><option value="uncertain">Tipo incerto — revisar</option><option value="full_show">Show completo</option><option value="ppv">PPV</option><option value="special">Especial</option><option value="tournament">Torneio</option><option value="match">Luta individual</option><option value="match_compilation">Compilação de lutas</option><option value="highlights">Destaques</option><option value="interview">Entrevista</option></select></label><label>Aliases (separados por |)<input id="reviewCreateAliases" maxlength="600"></label><label>Categoria<input id="reviewCreateCategory" maxlength="60" value="unclassified"></label><label>Descrição (opcional)<textarea id="reviewCreateDescription" maxlength="2000"></textarea></label><label>Miniatura original do vídeo<input id="reviewCreateThumb" maxlength="700" type="url"></label><label>ID CAGEMATCH (se identificado)<input id="reviewCreateCagematch" maxlength="12" inputmode="numeric"></label><button id="reviewCreateResearch" type="button" class="act secondary">🔎 Pesquisar no Google e preencher</button><p class="reviewHint" id="reviewCreateResearchConfidence"></p><div id="reviewCreateResearchSources" class="reviewResearchSources"></div><p class="reviewHint" id="reviewCreateFeedback"></p><div class="reviewBtns"><button id="reviewCreateCancel" type="button">Cancelar</button><button id="reviewCreateSave" type="submit">Criar evento para revisão</button></div></form>';
    document.body.append(dlg);
    button.addEventListener('click',function(){
     const c=selectedCandidate||{},company=R.$('reviewCompany').value;currentHint=findVerifiedEventHint1946(c,company);const hint=currentHint,date=(hint&&hint.date)||reviewCandidateDate1946(c)||'';
     let title=reviewTitle1945(c.title||'').replace(/\b(?:cmll|stardom|aew|njpw|roh|wwe|wcw|ecw|tna)\b/ig,' ').replace(/\b\d{1,2}[-/.]\d{1,2}[-/.](?:\d{2}|\d{4})\b/g,' ').replace(/\b(?:19|20)\d{2}\b/g,' ').replace(/[:|]+/g,' ').replace(/[._]+/g,' ').replace(/\s+/g,' ').trim();
     currentResearch=null;
     R.$('reviewCreateResearchConfidence').textContent='';
     R.$('reviewCreateResearchSources').replaceChildren();
     R.$('reviewCreateTitle').value=(hint&&hint.title)||title||'Evento a identificar';R.$('reviewCreateDate').value=date;
     R.$('reviewCreateShow').value=(hint&&hint.show)||reviewSuggestedProgramme(c,company)||title||'Outros / Especiais';
     R.$('reviewCreateVenue').value=(hint&&hint.venue)||'';
     R.$('reviewCreateType').value=(hint&&hint.eventType)||reviewClassify1946(c,company);
     R.$('reviewCreateAliases').value=hint?hint.aliases.join('|'):(/path of thunder/i.test(title)?'PATHOF THUNDER|PATHBOF THUNDER|Path of Thunder 2026':(/arena coliseo/i.test(title)?'Sábado de Coliseo|Sábado de Arena Coliseo':''));
     R.$('reviewCreateCategory').value=(hint&&hint.category)||'unclassified';R.$('reviewCreateCagematch').value=(hint&&hint.cagematchId)||'';R.$('reviewCreateDescription').value=String((hint&&hint.description)||c.description||'').slice(0,2000);R.$('reviewCreateThumb').value=String(c.thumbnailUrl||'');
     R.$('reviewCreateFeedback').textContent=reviewCandidateDateConflict1946(c)?'Conflito entre a data do título e o metadado do evento. Confira a data correta antes de salvar.':(hint?'Evento e data conferidos em fontes de CMLL/NJPW e CAGEMATCH; revise os campos antes de salvar.':(date?'Data extraída do título/metadado do evento; confirme antes de salvar.':'Data do evento não foi confirmada. Informe-a manualmente.'));
     dlg.showModal();
    });
    R.$('reviewCreateCancel').addEventListener('click',()=>dlg.close());
    R.$('reviewCreateResearch').addEventListener('click',async function(){
     const c=selectedCandidate||{},company=R.$('reviewCompany').value,key=R.$('reviewKey').value.trim();
     const researchButton=R.$('reviewCreateResearch'),feedback=R.$('reviewCreateFeedback'),confidence=R.$('reviewCreateResearchConfidence'),sources=R.$('reviewCreateResearchSources');
     if(!key||!company){feedback.textContent='Informe a Master Key e selecione a companhia antes da pesquisa.';return;}
     if(!cfg){feedback.textContent='API Oracle não configurada; a pesquisa não foi executada.';return;}
     researchButton.disabled=true;researchButton.textContent='Pesquisando no Google…';confidence.textContent='Consultando resultados indexados, fontes oficiais e datas de realização…';sources.replaceChildren();
     try{
      const sourceMetadata={platform:selectedPlatform,videoId:selectedId,url:selectedManualUrl||R.jl164Url(c)||'',title:c.title||'',profile:c.profileName||c.author||c.uploader||c.origin||'',publishedAt:c.publishedAt||c.uploadDate||c.publicationDate||'',duration:c.duration||c.durationText||'',description:c.description||''};
      const response=await fetch(cfg+'/api/jojo-monitor/events/research',{method:'POST',cache:'no-store',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,company,sourceMetadata})});
      const result=await response.json();
      if(!response.ok)throw Error(result.message||'Pesquisa não concluída');
      currentResearch=result;
      if(result.title)R.$('reviewCreateTitle').value=result.title;
      if(result.date&&['high','medium'].includes(result.confidence))R.$('reviewCreateDate').value=result.date;
      if(result.show)R.$('reviewCreateShow').value=result.show;
      if(result.venue)R.$('reviewCreateVenue').value=result.venue;
      if(result.eventType&&result.eventType!=='uncertain')R.$('reviewCreateType').value=result.eventType;
      if(result.category)R.$('reviewCreateCategory').value=result.category;
      if(Array.isArray(result.aliases)&&result.aliases.length)R.$('reviewCreateAliases').value=result.aliases.join('|');
      if(result.description&&!R.$('reviewCreateDescription').value.trim())R.$('reviewCreateDescription').value=String(result.description).slice(0,2000);
      if(result.cagematchId)R.$('reviewCreateCagematch').value=result.cagematchId;
      const labels={high:'ALTA',medium:'MÉDIA',low:'BAIXA'};
      confidence.textContent='Confiança '+(labels[result.confidence]||'BAIXA')+' · '+(result.confidenceReason||result.message||'Confira as fontes');
      const addLink=(label,url,description)=>{
       if(!url)return;
       try{const parsed=new URL(url);if(!['https:','http:'].includes(parsed.protocol))return;}catch{return;}
       const line=document.createElement('p'),anchor=document.createElement('a');anchor.href=url;anchor.target='_blank';anchor.rel='noopener noreferrer';anchor.textContent=label+' ↗';line.append(anchor);
       if(description){const small=document.createElement('small');small.textContent=' · '+description;line.append(small);}
       sources.append(line);
      };
      (result.sources||[]).forEach(item=>{
       const label=(item.official?'★ Fonte oficial · ':'')+(item.publisher||item.domain||'Resultado Google')+' — '+(item.title||'Abrir resultado');
       addLink(label,item.url,item.snippet||'');
      });
      addLink('Abrir pesquisa completa no Google',result.googleSearchUrl,'pesquisa geral');
      addLink('Pesquisar referência no CAGEMATCH',result.cagematchSearchUrl,'conferir ID do evento');
      if(!result.date)feedback.textContent='A pesquisa não confirmou uma data de realização. A data de publicação do vídeo não será usada como data do show; procure a data nas fontes ou deixe para revisão manual.';
      else feedback.textContent='Sugestões preenchidas. Confira nome, data, programa e fontes antes de criar o evento.';
     }catch(error){
      confidence.textContent='Pesquisa não concluída.';
      feedback.textContent=error.message+' Abra os links de pesquisa e preencha apenas o que conseguir confirmar.';
     }finally{researchButton.disabled=false;researchButton.textContent='🔎 Pesquisar no Google e preencher';}
    });
    R.$('reviewCreateEventForm').addEventListener('submit',function(ev){
     ev.preventDefault();const key=R.$('reviewKey').value.trim(),company=R.$('reviewCompany').value,c=selectedCandidate||{},save=R.$('reviewCreateSave'),hint=currentHint;
     if(!key||!company){R.$('reviewCreateFeedback').textContent='Informe a Master Key na janela principal e selecione a companhia.';return;}
     if(reviewClassify1946(c,company)==='match'||R.$('reviewCreateType').value==='match'){R.$('reviewCreateFeedback').textContent='Luta individual: não será criada como evento completo.';return;}
     if(!R.$('reviewCreateDate').value){R.$('reviewCreateFeedback').textContent='A data precisa ser revisada antes da criação.';return;}
     if(!cfg){R.$('reviewCreateFeedback').textContent='API Oracle não configurada; o evento não foi salvo.';return;}
     const url=selectedManualUrl||R.jl164Url(c)||'';
     const body={key:key,identificationReviewed:true,company:company,title:R.$('reviewCreateTitle').value.trim(),date:R.$('reviewCreateDate').value,show:R.$('reviewCreateShow').value.trim(),venue:R.$('reviewCreateVenue').value.trim(),eventType:R.$('reviewCreateType').value,cagematchId:R.$('reviewCreateCagematch').value.trim(),cagematchUrl:hint?hint.cagematchUrl:(currentResearch&&currentResearch.cagematchUrl)||'',aliases:R.$('reviewCreateAliases').value.split('|').map(x=>x.trim()).filter(Boolean),category:R.$('reviewCreateCategory').value.trim(),description:R.$('reviewCreateDescription').value,sourceThumbnail:R.$('reviewCreateThumb').value.trim(),researchConfidence:currentResearch&&currentResearch.confidence||'',researchSources:currentResearch&&Array.isArray(currentResearch.sources)?currentResearch.sources:[],sourceMetadata:{platform:selectedPlatform,videoId:selectedId,url:url,title:c.title||'',profile:c.profileName||c.author||c.uploader||c.origin||'',publishedAt:c.publishedAt||c.uploadDate||c.publicationDate||'',duration:c.duration||c.durationText||'',description:c.description||''}};
     save.disabled=true;R.$('reviewCreateFeedback').textContent='Salvando cadastro na Oracle…';
     fetch(cfg+'/api/jojo-monitor/events/create',{method:'POST',cache:'no-store',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
      .then(r=>r.json().then(data=>({ok:r.ok,data:data,status:r.status})))
      .then(result=>{
       if(!result.ok&&!(result.status===409&&result.data.event))throw Error(result.data.message||'Falha ao criar evento');
       const event=result.data.event;if(!event||!event.id)throw Error('Oracle não retornou o evento criado');
       R.state.manualPpvs[event.id]=event;reviewEvents=reviewListForCompany(company,true);updateReviewShows();updateReviewEvents(event);
       R.$('reviewEvent').value=event.id;R.$('reviewRights').checked=false;reviewSelection1945();
       R.$('reviewEventHelp').dataset.base=result.data.message||'Evento preparado. Confira e aprove o vínculo separadamente.';
       R.$('reviewEventHelp').textContent=R.$('reviewEventHelp').dataset.base;dlg.close();button.hidden=true;
      })
      .catch(e=>{R.$('reviewCreateFeedback').textContent='Não foi possível salvar: '+e.message})
      .finally(()=>{save.disabled=false});
    });
   }
  
  installReviewCreate1946();
 function detectedCompany(c){return detectCompany1946(c)}
 // V7: // V7: // V7: título e DATA DO EPISÓDIO são a referência do vínculo; data da gravação ou upload pode diferir.
 function reviewDateFromTitle(title){return parseEventDate1946(title)}
 function reviewSuggestedProgramme(c,company){
  var t=(0,__jojoRuntime.clean)(c.title||'').replace(/[._-]+/g,' ');
  if(/\bxplosion\b/.test(t)&&company==='tna')return 'Xplosion';
  if(/\brampage\b/.test(t)&&company==='aew')return 'Rampage';
  if(/collision/.test(t))return 'Collision';
  if(/dynamite/.test(t))return 'Dynamite';
  if(/smack[ -]?down/.test(t))return 'SmackDown';
  if(/\bnxt\b/.test(t)&&!/take\s*over|stand and deliver|deadline|battleground|vengeance day|great american bash|no mercy|halloween havoc|new year.s evil|roadblock/.test(t))return 'NXT';
  if(/\braw\b/.test(t))return 'RAW';
  if(/honorclub|ring of honor|\broh\b/.test(t)&&company==='roh')return 'HonorClub / ROH TV';
  if(/impact/.test(t)&&company==='tna')return 'Impact';
  if(/lucha kingdom/.test(t)&&company==='cmll')return 'PPVs / Eventos especiais';
  if(/arena coliseo/.test(t)&&company==='cmll')return 'Arena Coliseo';
  if(/arena mexico|arena méxico/.test(t)&&company==='cmll')return 'Arena México';
  if(/domingo familiar|sunday family/.test(t)&&company==='cmll')return 'Domingo Familiar';
  if(/viernes espectacular|spectacular friday/.test(t)&&company==='cmll')return 'Viernes Espectacular';
  if(/sabados? de coliseo|sábados? de coliseo/.test(t)&&company==='cmll')return 'Arena Coliseo';
  if(/all rise/.test(t)&&company==='tjpw')return 'TJPW';
  if(/junior grand prix|jr\.? grand prix|legacy rise/.test(t)&&company==='noah')return 'NOAH Junior Grand Prix';
  if(/new blood/.test(t)&&company==='stardom')return 'New Blood';
  if(/final battle/.test(t)&&company==='roh')return 'Final Battle';
  if(/path of thunder/.test(reviewTitle1945(t))&&company==='stardom')return 'PPVs / Eventos especiais';
  if(company==='aew'&&/\b(full gear|revolution|double or nothing|all out|all in|worlds end|wrestledream|forbidden door|dynasty|all in london)\b/.test(t))return 'PPVs / PLEs';
  if(/grand slam/.test(t)&&company==='aew')return 'Outros / Especiais';
  return '';
 }
 function reviewIdentity(e,company){
  var group=(0,__jojoRuntime.showBucket)(e), co=(group==='NXT'?'nxt':company),dt=e.date||'';
  // Eventos especiais e PPVs diferentes podem ocorrer na mesma data; não juntá-los.
  return co+'|'+dt+'|'+((group==='PPVs / PLEs'||group==='Outros / Especiais'||stage(e.title)||/torneio|turn[eê]/i.test(group))?group+'|'+eventName(e.title)+'|'+stage(e.title):group);
 }
 function reviewListForCompany(code,includeFull=false){
  var unique=new Map(),byId=new Map();
  function sourceKey(src){return String(src.type||'')+'|'+String(src.videoId||src.url||'')}
  function add(e,fromUpdates){
   if(!e||!e.id||!/^\d{4}-\d{2}-\d{2}$/.test(e.date||''))return;
   if(includeFull){e=Object.assign({},e,{_company:e._company||e.company||code,sources:(e.sources||[]).map(x=>({...x}))});(0,__jojoRuntime.applyEventEditRow)(e)}
   if((0,__jojoRuntime.jojoScheduleSuppressed)(e))return;
   var key=reviewIdentity(e,code),old=byId.get(e.id)||unique.get(key);
   if(!old){var clone=Object.assign({},e,{sources:(e.sources||[]).slice(),_reviewUpdate:!!fromUpdates,_reviewIds:[e.id]});unique.set(key,clone);byId.set(clone.id,clone);return}
   byId.set(e.id,old);if(!old._reviewIds.includes(e.id))old._reviewIds.push(e.id);
   var seen=new Set((old.sources||[]).map(sourceKey));(e.sources||[]).forEach(function(src){var sk=sourceKey(src);if(sk&&!seen.has(sk)){old.sources.push(src);seen.add(sk)}});
   // Preferir o ID já publicado em updates.json, sem perder fontes do catálogo histórico.
   if(fromUpdates&&!old._reviewUpdate){old.id=e.id;old._reviewUpdate=true}
   if((!old.title||/^(collision|dynamite|raw|smackdown)$/i.test(old.title))&&/grand slam|blood.?guts|thanksgiving|especial dynamite & collision/i.test(e.title||''))old.title=e.title;
  }
  (__jojoRuntime.state.updates||[]).filter(function(e){return e.company===code||(code==='nxt'&&e.company==='wwe'&&/\bnxt\b/i.test((e.show||'')+' '+(e.title||'')))}).forEach(function(e){add(e,true)});
  var catalog=__jojoRuntime.state.cache[code]||[];if(!Array.isArray(catalog))catalog=(catalog.catalogue&&catalog.catalogue.episodes)||[];
  catalog.forEach(function(e){add(e,false)});
  if(code==='wwe'){
   var nxt=__jojoRuntime.state.cache.nxt||[];if(!Array.isArray(nxt))nxt=(nxt.catalogue&&nxt.catalogue.episodes)||[];
   nxt.forEach(function(e){add(Object.assign({},e,{_company:'nxt'}),false)});
  }
  if(includeFull)Object.values(__jojoRuntime.state.manualPpvs||{}).filter(e=>e.company===code||(code==='nxt'&&e.company==='wwe'&&/\bnxt\b/i.test(e.show||''))).forEach(e=>add(e,false));
  return Array.from(unique.values()).filter(function(e){return includeFull||detectPart(selectedCandidate?.title)||(e.sources||[]).length<3}).sort(function(a,b){return String(b.date).localeCompare(String(a.date))});
 }
 // Matching is only a suggestion. Never infer an event from upload date or auto-publish.
 function reviewTitle1945(title){return normalizeVideoTitle1946(title)}
 function reviewCandidateDateConflict1946(c){
  if(!c)return null;
  const titleDate=reviewDateFromTitle(c.title),raw=c.eventDate||c.event_date||c.showDate||c.show_date||'',metadataDate=reviewDateFromTitle(raw);
  return titleDate&&metadataDate&&titleDate!==metadataDate?{titleDate:titleDate,metadataDate:metadataDate}:null;
 }
 function reviewCandidateDate1946(c){
  if(!c)return '';
  if(reviewCandidateDateConflict1946(c))return '';
  const titleDate=reviewDateFromTitle(c.title);if(titleDate)return titleDate;
  const raw=c.eventDate||c.event_date||c.showDate||c.show_date||'';
  const metadataDate=reviewDateFromTitle(raw);if(metadataDate)return metadataDate;
  const verifiedHint=findVerifiedEventHint1946(c);
  return verifiedHint?verifiedHint.date:'';
 }

 function reviewFind1945(c,rows,company){
  if(!c||reviewCandidateDateConflict1946(c))return null;
  const verifiedHint=findVerifiedEventHint1946(c,company);
  if(verifiedHint){
   const verified=rows.find(e=>e.id===verifiedHint.id&&e.date===verifiedHint.date)||
    rows.find(e=>e.date===verifiedHint.date&&[e.title,e.show].concat(Array.isArray(e.aliases)?e.aliases:[]).some(name=>/lucha kingdom/i.test(String(name||''))));
   if(verified)return Object.assign({},verified,{_reviewMatchConfidence:'Alta',_reviewMatchScore:100,_reviewMatchReason:'Evento e data confirmados por CMLL/NJPW e CAGEMATCH'});
  }
  const title=reviewTitle1945(c.title),t=normalized(title),date=reviewCandidateDate1946(c),year=t.match(/\b((?:19|20)\d{2})\b/)?.[1]||'',programme=reviewSuggestedProgramme(c,company);
  const options={date,dates:date?[date]:[],programme,bucket:__jojoRuntime.showBucket,hints:c.possibleEventIds||[]};
  const eligible=(!date&&year)?rows.filter(e=>String(e.date||'').startsWith(year+'-')):rows;
  const exact=chooseEvent(title,eligible,options);if(exact)return Object.assign({},exact,{_reviewMatchConfidence:'Alta',_reviewMatchScore:100,_reviewMatchReason:'Nome do evento e ano/data compatíveis'});
  const rawName=eventName(title),target=normalized(rawName||title).split(/\s+/).filter(x=>x.length>2);
  if(!target.length)return null;
  const scored=rows.map(function(e){
   if(date&&e.date!==date)return null;
   if(!date&&year&&!String(e.date||'').startsWith(year+'-'))return null;
   const names=[e.title,e.show].concat(Array.isArray(e.aliases)?e.aliases:[]).filter(Boolean).map(x=>normalized(eventName(String(x))||String(x)));
   let nameScore=0;
   names.forEach(function(n){
    if(!n)return;
    if(n===normalized(rawName)||n.includes(normalized(rawName))||normalized(rawName).includes(n))nameScore=Math.max(nameScore,1);
    const tokens=n.split(/\s+/).filter(x=>x.length>2),hits=target.filter(x=>tokens.includes(x)).length;
    if(target.length&&hits/target.length>nameScore)nameScore=hits/target.length;
   });
   if(nameScore<0.55)return null;
   let score=nameScore>=0.95?55:Math.round(nameScore*45);
   if(date&&e.date===date)score+=45;
   else if(year&&String(e.date||'').startsWith(year+'-'))score+=8;
   if(programme&&__jojoRuntime.showBucket(e)===programme)score+=5;
   return {event:e,score:score};
  }).filter(Boolean).sort((a,b)=>b.score-a.score);
  if(!scored.length)return null;
  if(scored[0].score>=75&&(scored.length===1||scored[0].score-scored[1].score>=12))return Object.assign({},scored[0].event,{_reviewMatchConfidence:scored[0].score>=90?'Alta':'Provável',_reviewMatchScore:scored[0].score,_reviewMatchReason:'Companhia, data/ano e nome/alias compatíveis'});
  return null;
}
 function reviewMatchSearch1945(e,search){
  if(!search)return true;
  const ds=numericDates(search);if(ds.length&&/^[\d.\/-]+$/.test(search.trim()))return ds.includes(e.date);
  const n=normalized([e.title,e.show,e.date].join(' '));return normalized(search).split(' ').every(w=>n.includes(w));
 }
 function reviewDuplicate1945(e){
  if(!e||!selectedCandidate)return false;
  const url=selectedManualUrl||__jojoRuntime.jl164Url(selectedCandidate),k=url&&__jojoRuntime.editKeyForUrl(url),id=String(selectedId);
  return (e.sources||[]).some(src=>((src.type||src.platform)===selectedPlatform&&(String(src.videoId||'')===id||(src.videoIds||[]).map(String).includes(id)))||(k&&__jojoRuntime.editKeyForUrl(__jojoRuntime.editSourceUrl(src))===k));
 }
 function activeApprovalCount(row){
  if(!row)return 0;
  const R=__jojoRuntime,removed=new Set(R.state.eventEdits?.[row.id]?.removed||[]);
  const keys=(R.state.approvedSources?.[row.id]||[]).map(R.editSourceKey).filter(key=>key&&!removed.has(key));
  return new Set(keys).size;
 }
 let cageRefresh2001=null;
 function reviewSelection1945(){
  const R=__jojoRuntime,sel=R.$('reviewEvent'),row=reviewEvents.find(e=>e.id===sel.value),btn=R.$('reviewApprove'),msg=R.$('reviewEventHelp');
  if(reviewLoading){btn.disabled=true;return}
  if(!cageRefresh2001)cageRefresh2001=cageControls(R,msg.parentElement,()=>reviewEvents.find(e=>e.id===R.$('reviewEvent').value),()=>selectedCandidate?.title||'',()=>dialog.open&&R.jojoIsAdmin());cageRefresh2001();
  const part=detectPart(selectedCandidate?.title),duplicate=reviewDuplicate1945(row),full=!!row&&!part&&activeApprovalCount(row)>=5;
  btn.disabled=!row||duplicate||full;btn.textContent=part?'Conferir parte e vincular':'Aprovar vínculo';
  const status=duplicate?'Esta fonte já está cadastrada neste evento.':full?'Evento encontrado com 5 aprovações ativas no AutoMatch. Gerencie os vínculos no editor da Biblioteca.':row?'Evento selecionado: '+row.date+' · '+displayEventTitle(row)+'. Confira antes de aprovar.':'';
  msg.textContent=msg.dataset.base||'';if(status)msg.textContent+=' '+status;
 }
 function updateReviewEvents(preferred){
  var R=__jojoRuntime,company=R.$('reviewCompany').value,search=R.$('reviewEventSearch').value.trim(),show=R.$('reviewShow').value,sel=R.$('reviewEvent'),old=sel.value;
  if(reviewLoading)return;
  var rows=reviewEvents.filter(e=>(!show||R.showBucket(e)===show)&&reviewMatchSearch1945(e,search));
  var auto=preferred&&preferred.id?preferred:reviewFind1945(selectedCandidate,rows,company),total=rows.length;rows=rows.slice(0,500);
  if(auto&&!rows.some(e=>e.id===auto.id))rows.unshift(auto);
  var prior=reviewEvents.find(e=>e.id===old);if(prior&&!rows.some(e=>e.id===old)&&(!show||R.showBucket(prior)===show)&&reviewMatchSearch1945(prior,search))rows.unshift(prior);
  sel.replaceChildren(new Option('Selecione o show…',''));
  rows.forEach(e=>sel.add(new Option(e.date+' · '+(R.names[e._company||e.company||company]||company.toUpperCase())+' · '+displayEventTitle(e)+' ('+(e.sources||[]).length+' fonte(s)'+(reviewDuplicate1945(e)?' · já vinculada':!detectPart(selectedCandidate?.title)&&activeApprovalCount(e)>=5?' · limite atingido':'')+')',e.id)));
  if(rows.some(e=>e.id===old))sel.value=old;else if(auto)sel.value=auto.id;
  if(old!==sel.value)R.$('reviewRights').checked=false;
  var help=total?total+' evento(s) encontrados na cronologia completa'+(total>500?' · refine a busca para visualizar os primeiros 500':'')+'.':'Nenhum evento correspondente encontrado na cronologia completa.';if(auto)help+=' Melhor correspondência sugerida: '+auto.date+' · '+displayEventTitle(auto)+' · confiança '+(auto._reviewMatchConfidence||'Alta')+(auto._reviewMatchReason?' ('+auto._reviewMatchReason+')':'')+'. Confira antes de aprovar.';
  if(!sel.value&&selectedCandidate){const hint=findVerifiedEventHint1946(selectedCandidate,company);if(hint)help+=' Evento externo conferido no CAGEMATCH: '+hint.title+' · '+hint.date+' · ID '+hint.cagematchId+'. O cadastro local será criado somente após sua revisão.';help+=' Você pode preparar um novo cadastro, sem aprovar a fonte automaticamente.';}
  R.$('reviewEventHelp').dataset.base=help;reviewSelection1945();
  var create=R.$('reviewCreateEvent');if(create)create.hidden=!!sel.value||!selectedCandidate;
}
 function updateReviewShows(){
  var R=__jojoRuntime,v=R.$('reviewShow').value,sel=R.$('reviewShow'),counts={};
  reviewEvents.forEach(function(e){var k=R.showBucket(e);counts[k]=(counts[k]||0)+1});
  var presets=companyPrograms||{};
  sel.replaceChildren(new Option('Todos os programas',''));
  [...new Set([...(presets[R.$('reviewCompany').value]||[]),...Object.keys(counts).sort()])].forEach(function(k){sel.add(new Option(k+(counts[k]?' ('+counts[k]+')':''),k))});
  if([...sel.options].some(x=>x.value===v))sel.value=v;
}
 function changeReviewCompany(code,autoProgramme,targetEvent,initial=false){
  const R=__jojoRuntime,request=++reviewRequest,candidate=selectedCandidate;reviewLoading=true;reviewEvents=[];
  R.$('reviewApprove').disabled=true;R.$('reviewEvent').replaceChildren(new Option('Atualizando calendário de '+(R.names[code]||code)+'…',''));
  R.$('reviewEventHelp').textContent='Carregando catálogo e atualizações…';
  var needed=code==='wwe'?['wwe','nxt']:[code];
  return Promise.all([R.fetchUpdates(),R.loadEventEdits()].concat(needed.map(R.fetchCompany))).then(function(){
   if(request!==reviewRequest||R.$('reviewCompany').value!==code||selectedCandidate!==candidate||!dialog.open)return;
   reviewEvents=reviewListForCompany(code,true);updateReviewShows();
   const target=targetEvent&&reviewEvents.find(e=>e.id===targetEvent.id||e._reviewIds?.includes(targetEvent.id));
   const auto=target||(initial?reviewFind1945(candidate,reviewEvents,code):null),programme=auto?R.showBucket(auto):autoProgramme;
   if(programme&&[...R.$('reviewShow').options].some(x=>x.value===programme))R.$('reviewShow').value=programme;
   if(initial&&auto){R.$('reviewEventSearch').value=auto.date;R.$('reviewOlder').checked=auto.date<new Date(Date.now()-(code==='roh'?540:180)*86400000).toISOString().slice(0,10);}
   else if(initial){const day=reviewDateFromTitle(candidate.title);if(day&&reviewEvents.some(e=>e.date===day)){R.$('reviewEventSearch').value=day;const show=R.$('reviewShow');if(show.value&&!reviewEvents.some(e=>e.date===day&&R.showBucket(e)===show.value))show.value='';}else if(!day){const year=normalized(reviewTitle1945(candidate.title)).match(/\b((?:19|20)\d{2})\b/)?.[1];if(year){R.$('reviewOlder').checked=true;R.$('reviewEventSearch').value=year;}}}
   reviewLoading=false;updateReviewEvents(auto);
  }).catch(function(err){if(request!==reviewRequest)return;reviewLoading=false;R.$('reviewEventHelp').textContent='Falha ao atualizar calendário: '+err.message;R.$('reviewApprove').disabled=true})
 }
 function openCandidate(c,manualUrl,targetEvent){
  selectedCandidate=c;selectedId=String(c.videoId);selectedPlatform=c.platform||'okru';selectedManualUrl=manualUrl||__jojoRuntime.jl164Url(c)||'';
  (0,__jojoRuntime.txt)((0,__jojoRuntime.$)('reviewSummary'),(selectedPlatform==='archive'?'Internet Archive':selectedPlatform==='bilibili'?'Bilibili':selectedPlatform.toUpperCase())+' · Vídeo '+selectedId+' · '+(c.title||'Sem título identificado'));
  var autoInfo=document.getElementById('reviewAutoIdentification');if(!autoInfo){autoInfo=document.createElement('div');autoInfo.id='reviewAutoIdentification';autoInfo.className='reviewHint';(0,__jojoRuntime.$)('reviewSummary').after(autoInfo)}
  var autoCompany=detectedCompany(c),autoCompanies=detectCompanies1946(c),dateConflict=reviewCandidateDateConflict1946(c),autoDate=reviewCandidateDate1946(c),autoType=reviewClassify1946(c);
  var pub=c.publishedAt||c.uploadDate||c.publicationDate||'',profile=c.profileName||c.author||c.uploader||c.origin||'não identificado',duration=c.duration||c.durationText||'não informada';
  autoInfo.textContent='Identificação automática · Companhias: '+(autoCompanies.length?autoCompanies.map(function(code){return __jojoRuntime.names[code]||code.toUpperCase()}).join(' + '):(autoCompany?(__jojoRuntime.names[autoCompany]||autoCompany.toUpperCase()):'pendente'))+' · Data do evento: '+(dateConflict?('CONFLITO: título '+dateConflict.titleDate+' × metadado '+dateConflict.metadataDate):(autoDate||'pendente / ambígua'))+' · Tipo: '+autoType.replace(/_/g,' ')+' · Perfil: '+profile+' · Publicação do vídeo: '+(pub||'não informada')+' · Duração: '+duration+' · Cronologia local: '+reviewEvents.length+' eventos';
  if(/^https:\/\//i.test(c.thumbnailUrl||'')){var preview=document.createElement('img');preview.src=c.thumbnailUrl;preview.alt='Miniatura original do vídeo';preview.loading='lazy';preview.referrerPolicy='no-referrer';preview.style.cssText='display:block;max-width:180px;max-height:100px;object-fit:cover;border-radius:8px;margin-top:8px';autoInfo.append(preview)}
  var olderLabel=(0,__jojoRuntime.$)('reviewOlder')?.closest('label');if(olderLabel)olderLabel.hidden=true;
  var sel=(0,__jojoRuntime.$)('reviewCompany');sel.replaceChildren();__jojoRuntime.codes.forEach(function(k){sel.add(new Option(__jojoRuntime.names[k],k))});
  sel.value=targetEvent?(targetEvent._company||targetEvent.company||detectedCompany(c)):detectedCompany(c);(0,__jojoRuntime.$)('reviewShow').value='';(0,__jojoRuntime.$)('reviewEventSearch').value=targetEvent?targetEvent.date:reviewCandidateDate1946(c);(0,__jojoRuntime.$)('reviewOlder').checked=(sel.value==='roh'||(!reviewDateFromTitle(c.title)&&(numericDates(c.title).length||/\b(?:19|20)\d{2}\b/.test(c.title||''))));
  (0,__jojoRuntime.$)('reviewKey').value='';(0,__jojoRuntime.$)('reviewThumbUrl').value=/^https:\/\//.test(c.thumbnailUrl||'')?c.thumbnailUrl:'';(0,__jojoRuntime.$)('reviewRights').checked=false;(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('reviewFeedback'),'');
  if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
  if(sel.value)changeReviewCompany(sel.value,targetEvent?(0,__jojoRuntime.showBucket)(targetEvent):reviewSuggestedProgramme(c,sel.value),targetEvent,true);else{reviewLoading=false;(0,__jojoRuntime.$)('reviewEvent').replaceChildren(new Option('Selecione uma companhia primeiro',''));(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('reviewEventHelp'),'Companhia não identificada com segurança. Escolha a empresa correta; o sistema não presumirá WWE.');}
 }
 (0,__jojoRuntime.$)('reviewCompany').addEventListener('change',function(){(0,__jojoRuntime.$)('reviewShow').value='';if(this.value)changeReviewCompany(this.value);else{reviewEvents=[];(0,__jojoRuntime.$)('reviewEvent').replaceChildren(new Option('Selecione uma companhia',''));updateReviewShows();updateReviewEvents()}});
 (0,__jojoRuntime.$)('reviewEvent').addEventListener('change',()=>{__jojoRuntime.$('reviewRights').checked=false;reviewSelection1945()});
 (0,__jojoRuntime.$)('reviewShow').addEventListener('change',updateReviewEvents);
 (0,__jojoRuntime.$)('reviewEventSearch').addEventListener('input',updateReviewEvents);
 (0,__jojoRuntime.$)('reviewOlder').addEventListener('change',updateReviewEvents);
 (0,__jojoRuntime.$)('reviewReload').addEventListener('click',function(){load()});
 (0,__jojoRuntime.$)('reviewSearch').addEventListener('input',function(){target38=null;if(this.value.trim())(0,__jojoRuntime.$)('reviewRelevance').value='all';render()});(0,__jojoRuntime.$)('reviewPlatform').addEventListener('change',render);(0,__jojoRuntime.$)('reviewShowLinked').addEventListener('change',render);(0,__jojoRuntime.$)('reviewProfile').addEventListener('change',render);(0,__jojoRuntime.$)('reviewRelevance').addEventListener('change',render);
 (0,__jojoRuntime.$)('autoMatchOpen').addEventListener('click',function(){if(typeof panel.showModal==='function'){if(!panel.open)panel.showModal()}else panel.setAttribute('open','');load()});
 (0,__jojoRuntime.$)('reviewClose').addEventListener('click',function(){panel.close()});
 // Fechar somente pelo botão ou Escape; cliques no backdrop não descartam a revisão.
(0,__jojoRuntime.$)('reviewDismissUnknown').addEventListener('click',function(){changeReview('trash',pendingList().filter(unknown).slice(0,200).map(asItem))});
 (0,__jojoRuntime.$)('reviewDismissAll').addEventListener('click',function(){var l=pendingList();if(!l.length||!confirm('Enviar '+l.length+' candidato(s) à lixeira compartilhada da Oracle?'))return;changeReview('trash',l.slice(0,200).map(asItem))});
 (0,__jojoRuntime.$)('reviewTrashBtn').addEventListener('click',function(){openTrash(true)});(0,__jojoRuntime.$)('reviewImportOld').addEventListener('click',function(){if(hasLegacy()&&confirm('Importar os descartes antigos deste navegador para a Oracle e sincronizar com seus outros aparelhos?'))migration().catch(function(err){if(err.message!=='Operação cancelada')alert(err.message)})});
 (0,__jojoRuntime.$)('reviewTrashBack').addEventListener('click',function(){openTrash(false)});
 (0,__jojoRuntime.$)('reviewTrashRestoreAll').addEventListener('click',function(){if(trashKeys().length&&confirm('Restaurar todos os candidatos da lixeira compartilhada?'))changeReview('restore_all',[])});
 (0,__jojoRuntime.$)('reviewTrashEmpty').addEventListener('click',function(){var n=trashKeys().length;if(n&&confirm('Arquivar '+n+' dispensados de todos os navegadores? Recuperação continua possível.'))changeReview('empty_trash',[])});
 (0,__jojoRuntime.$)('reviewUnpurge').addEventListener('click',function(){if((purged.size||reviewExcluded.size)&&confirm('Recuperar explicitamente os candidatos excluídos? Eles voltarão a aparecer se forem encontrados novamente.'))changeReview('restore_purged',[])});
 setInterval(function(){if(!document.hidden&&(0,__jojoRuntime.jojoIsAdmin)()&&panel.open)load(true)},AUTO_MS);
 document.addEventListener('visibilitychange',function(){if(!document.hidden&&(0,__jojoRuntime.jojoIsAdmin)()&&panel.open)load(true)});
 (0,__jojoRuntime.$)('reviewManualAdd').addEventListener('click',function(){
   var url=normalizedVideo((0,__jojoRuntime.$)('reviewManualUrl').value);if(youkuSpec(url)||biliSpec(url)||vkSpec(url)||manualDm38(url)){setMsg('Para VK Video, Youku, Bilibili.com ou Dailymotion: abra o evento exato na Biblioteca e use Editar / + Adicionar URL. O editor aceita link e iframe oficial.');return;}var ok=url.match(/^https:\/\/(?:www\.)?ok\.ru\/video\/([0-9]{8,20})\/?(?:\?.*)?$/i);
   var bili=url.match(/^https:\/\/(?:www\.)?bilibili\.tv\/en\/video\/([0-9]{8,20})\/?(?:\?.*)?$/i);
   var arc=url.match(/^https:\/\/archive\.org\/download\/([a-zA-Z0-9_.-]{3,120})\/([^?#]{1,300}\.(?:mp4|m4v|webm|ogv))$/i);
   if(arc){var clean=url.replace(/ /g,'%20');crypto.subtle.digest('SHA-256',new TextEncoder().encode(clean)).then(function(b){var id='a'+Array.from(new Uint8Array(b)).map(function(x){return ('0'+x.toString(16)).slice(-2)}).join('').slice(0,32);openCandidate({videoId:id,platform:'archive',title:'Link do Internet Archive informado manualmente'},clean)});return}
   if(!ok&&!bili){setMsg('Aceitamos ok.ru/video/ID, bilibili.tv/en/video/ID ou archive.org/download/ITEM/ARQUIVO.mp4');return}
   var platform=bili?'bilibili':'okru',id=(bili||ok)[1],canonical=platform==='bilibili'?'https://www.bilibili.tv/en/video/'+id:'https://ok.ru/video/'+id;
   openCandidate({videoId:id,platform:platform,title:'Link informado manualmente'},canonical);
 });

 var ARCH=[[/smack[ ._-]?down/i,'wwe','SmackDown','Friday Night SmackDown'],[/(^|[^a-z0-9])raw([^a-z0-9]|$)/i,'wwe','RAW','Monday Night RAW'],[/(^|[^a-z0-9])nxt([^a-z0-9]|$)/i,'nxt','NXT','NXT'],[/dynamite/i,'aew','Dynamite','AEW Dynamite'],[/collision/i,'aew','Collision','AEW Collision'],[/rampage/i,'aew','Rampage','AEW Rampage'],[/(^|[^a-z0-9])(tna|impact)([^a-z0-9]|$)/i,'tna','Impact','TNA Impact'],[/honor.?club|ring.of.honor|(^|[^a-z0-9])roh([^a-z0-9]|$)/i,'roh','HonorClub','ROH HonorClub']];
 var ARCH_SKIP=/sample|trailer|teaser|b[-. _]?roll|promo|preview|highlights?|recap|clip/i,archItems=[],archBusy=false;
 function archMsg(v){(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('archMsg'),v)}
 function archEnc(v){return encodeURIComponent(v).replace(/[!'()*]/g,function(c){return '%'+c.charCodeAt(0).toString(16).toUpperCase()})}
 function archFileUrl(id,f){return 'https://archive.org/download/'+archEnc(id)+'/'+String(f).split('/').map(archEnc).join('/')}
 function archHash(u){return crypto.subtle.digest('SHA-256',new TextEncoder().encode(u)).then(function(b){return 'a'+Array.from(new Uint8Array(b)).map(function(x){return ('0'+x.toString(16)).slice(-2)}).join('').slice(0,32)})}
 function archRank(n){n=n.toLowerCase();var r={mp4:30,m4v:20,webm:10}[n.split('.').pop()]||0;if(/h[ ._-]?265|hevc|x265/.test(n))r-=12;else if(/h[ ._-]?264|x264|avc/.test(n))r+=12;if(n.indexOf('1080')>=0)r+=6;else if(n.indexOf('720')>=0)r+=4;else if(n.indexOf('480')>=0)r+=2;return r}
 function archShow(t){for(var i=0;i<ARCH.length;i++)if(ARCH[i][0].test(t))return ARCH[i];return null}
 function archPause(ms){return new Promise(function(r){setTimeout(r,ms)})}
 function archJson(u){return fetch(u,{cache:'no-store',credentials:'omit'}).then(function(r){if(!r.ok)throw Error('Archive HTTP '+r.status);return r.json()})}
 function archIds(input){
  var v=String(input||'').trim(),m=v.match(/^https:\/\/(?:www\.)?archive\.org\/(?:details|download|embed)\/([a-zA-Z0-9_.-]{3,120})/i);
  if(m)return Promise.resolve([m[1]]);
  if(/^[a-zA-Z0-9_.-]{3,120}$/.test(v)&&/\d/.test(v))return Promise.resolve([v]);
  if(v.length<3)return Promise.reject(Error('Informe um identificador, link ou uploader'));
  var q=v.replace(/"/g,''),query='mediatype:movies AND (uploader:"'+q+'" OR creator:"'+q+'" OR title:("'+q+'"))';
  return archJson('https://archive.org/advancedsearch.php?'+['q='+encodeURIComponent(query),'fl[]=identifier','rows=12','output=json','sort[]='+encodeURIComponent('publicdate desc')].join('&')).then(function(d){return ((d.response||{}).docs||[]).map(function(x){return String(x.identifier||'')}).filter(function(x){return /^[a-zA-Z0-9_.-]{3,120}$/.test(x)})});
 }
 function archScan(ids){
  var best={},n=0;
  return ids.slice(0,10).reduce(function(chain,id){return chain.then(function(){return archPause(400)}).then(function(){return archJson('https://archive.org/metadata/'+archEnc(id))}).then(function(info){
   n++;if(!info||info.is_dark||!info.metadata)return;
   var title=String(info.metadata.title||'');
   (info.files||[]).slice(0,800).forEach(function(f){
    var name=String(f.name||'');if(!/\.(mp4|m4v|webm|ogv)$/i.test(name)||name.length>240||ARCH_SKIP.test(name))return;
    var day=reviewDateFromTitle(name)||reviewDateFromTitle(title),sh=archShow(title+' '+name);if(!day||!sh)return;
    if(f.length&&Number(f.length)<1500)return;
    var k=sh[1]+'|'+day+'|'+sh[2],r=archRank(name);
    if(!best[k]||best[k].rank<r)best[k]={rank:r,id:id,name:name,day:day,company:sh[1],show:sh[2],title:sh[3],size:Number(f.size)||0,url:archFileUrl(id,name)};
   });
  }).catch(function(){})},Promise.resolve()).then(function(){return {scanned:n,items:Object.keys(best).map(function(k){return best[k]}).sort(function(a,b){return a.day<b.day?1:-1})}});
 }
 function archEvents(items){
  var companies=Array.from(new Set(items.map(function(i){return i.company})));
  return (0,__jojoRuntime.fetchUpdates)().then(function(){return Promise.all(companies.map(__jojoRuntime.fetchCompany))}).then(function(){
   var byCo={};companies.forEach(function(c){byCo[c]=reviewListForCompany(c)});
   items.forEach(function(it){var sh=archShow(it.show);it.event=(byCo[it.company]||[]).filter(function(e){return e.date===it.day&&sh&&sh[0].test((e.show||'')+' '+(e.title||''))})[0]||null});
  });
 }
 function archRender(){
  var box=(0,__jojoRuntime.$)('archRows');box.replaceChildren();
  archItems.forEach(function(it,i){
   var e=it.event,have=e&&(e.sources||[]).some(function(x){return x&&(x.type==='archive'&&x.url===it.url)}),full=e&&activeApprovalCount(e)>=5;
   var row=(0,__jojoRuntime.el)('label','archRow'),cb=(0,__jojoRuntime.el)('input');cb.type='checkbox';cb.dataset.i=i;cb.checked=!have&&!full&&!(e&&(e.sources||[]).length);cb.disabled=!!(have||full);
   var info=(0,__jojoRuntime.el)('div');info.append((0,__jojoRuntime.el)('div','',it.day.split('-').reverse().join('/')+' · '+it.show+' · '+(have?'já vinculado':full?'5 aprovações ativas':e?(e.sources||[]).length?'evento já tem fonte, vincula como extra':'vincular ao evento existente':'criar evento novo e vincular')+(it.size?' · '+Math.round(it.size/1e6)+' MB':'')));
   info.append((0,__jojoRuntime.el)('small','',it.id+'/'+it.name));row.append(cb,info);box.append(row);
  });
  (0,__jojoRuntime.$)('archLink').disabled=!archItems.length;
 }
 (0,__jojoRuntime.$)('archGo').addEventListener('click',function(){
  if(archBusy)return;archBusy=true;(0,__jojoRuntime.$)('archPanel').hidden=false;(0,__jojoRuntime.$)('archRows').replaceChildren();(0,__jojoRuntime.$)('archLink').disabled=true;archMsg('Consultando o Internet Archive (somente metadados)…');
  archIds((0,__jojoRuntime.$)('archInput').value).then(function(ids){if(!ids.length)throw Error('Nenhum item encontrado');archMsg('Lendo '+Math.min(ids.length,10)+' item(ns)…');return archScan(ids)}).then(function(res){archItems=res.items;return archEvents(archItems).then(function(){archMsg(res.scanned+' item(ns) lido(s) · '+archItems.length+' episódio(s) reconhecido(s). Revise antes de vincular.');archRender()})}).catch(function(err){archMsg('⚠ '+err.message)}).finally(function(){archBusy=false});
 });
 (0,__jojoRuntime.$)('archLink').addEventListener('click',function(){
  var picked=Array.prototype.filter.call((0,__jojoRuntime.$)('archRows').querySelectorAll('input[type=checkbox]'),function(c){return c.checked}).map(function(c){return archItems[Number(c.dataset.i)]});
  if(!picked.length){archMsg('Selecione ao menos um episódio.');return}
  if(!(0,__jojoRuntime.$)('archRights').checked){archMsg('Confirme a autorização antes de vincular.');return}
  var k=(0,__jojoRuntime.jojoPromptMaster)('Master Key da Oracle para vincular os vídeos do Archive:');if(!k)return;
  var btn=(0,__jojoRuntime.$)('archLink'),ok=0,fail=[];btn.disabled=true;
  picked.reduce(function(chain,it){return chain.then(function(){
   var thumb='https://archive.org/services/img/'+archEnc(it.id),req;
   if(it.event){req=archHash(it.url).then(function(id){return fetch(cfg+'/api/jojo-monitor/approve',{method:'POST',cache:'no-store',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:k,videoId:id,platform:'archive',eventId:it.event.id,rightsConfirmed:true,manualUrl:it.url,thumbnailUrl:thumb})})})}
   else{req=fetch(cfg+'/api/jojo-monitor/ppvs/create',{method:'POST',cache:'no-store',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:k,company:it.company,date:it.day,title:it.title,show:it.show,sources:[it.url],thumbnailUrl:thumb,rightsConfirmed:true})})}
   return req.then(function(r){return r.json().then(function(d){if(!r.ok)throw Error(d.message||'Falha');if(d.event){__jojoRuntime.state.manualPpvs[d.event.id]=d.event}ok++})}).catch(function(e){fail.push(it.day+' '+it.show+': '+e.message)}).then(function(){return archPause(300)});
  })},Promise.resolve()).then(function(){archMsg(ok+' vinculado(s)'+(fail.length?' · '+fail.length+' falha(s): '+fail.join(' | '):'')+'. Vínculos aprovados entram no site após a próxima sincronização.');if(typeof window.render==='function')window.render();archEvents(archItems).then(archRender)}).finally(function(){btn.disabled=false});
 });
 (0,__jojoRuntime.$)('reviewCancel').addEventListener('click',function(){dialog.close()});
 (0,__jojoRuntime.$)('reviewForm').addEventListener('submit',function(ev){ev.preventDefault();
  var eventId=(0,__jojoRuntime.$)('reviewEvent').value,key=(0,__jojoRuntime.$)('reviewKey').value,rights=(0,__jojoRuntime.$)('reviewRights').checked,btn=(0,__jojoRuntime.$)('reviewApprove');
  const target=reviewEvents.find(e=>e.id===eventId);if(reviewLoading||!target||!eventId||!key||!rights||reviewDuplicate1945(target)||(!detectPart(selectedCandidate?.title)&&activeApprovalCount(target)>=5))return;
  const part=detectPart(selectedCandidate?.title);if(part){const R=__jojoRuntime,r=reviewEvents.find(e=>e.id===eventId),url=selectedManualUrl||R.jl164Url(selectedCandidate);if(!r||!url){R.txt(R.$('reviewFeedback'),'Não foi possível identificar o evento ou a URL.');return}const co=r._company||r.company||R.$('reviewCompany').value,thumb=R.$('reviewThumbUrl').value.trim();dialog.close();R.jl162OpenLink({...r,_company:co},null,url);const row=R.eventEditor?.rows.find(x=>R.editKeyForUrl(x.link.value.trim())===R.editKeyForUrl(url));if(row){row.partField.value=String(part.part);row.totalField.value=String(part.total||0);if(thumb)row.thumbField.value=thumb;R.$('eventEditKey').value=key;R.$('eventEditRights').checked=false;R.txt(R.$('eventEditFeedback'),'Parte '+part.part+' sugerida pelo título. Confira a ordem e confirme a autorização novamente.')}return}
  btn.disabled=true;(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('reviewFeedback'),'Registrando sua aprovação…');
  fetch(cfg+'/api/jojo-monitor/approve',{method:'POST',cache:'no-store',credentials:'omit',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({key:key,videoId:selectedId,platform:selectedPlatform,eventId:eventId,rightsConfirmed:rights,manualUrl:selectedManualUrl,thumbnailUrl:(0,__jojoRuntime.$)('reviewThumbUrl').value.trim()})})
   .then(function(r){return r.json().then(function(data){return {ok:r.ok,data:data}})})
   .then(function(result){(0,__jojoRuntime.$)('reviewKey').value='';(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('reviewFeedback'),result.data.message||'Resposta recebida');
      if(result.ok){setTimeout(function(){dialog.close();(0,__jojoRuntime.loadEventEdits)().then(function(){if(__jojoRuntime.state.company)return (0,__jojoRuntime.pick)(__jojoRuntime.state.company)}).then(function(){return load()})},450)}})
   .catch(function(){(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('reviewFeedback'),'Falha de conexão. Confira o HTTPS da Oracle.')})
   .finally(function(){btn.disabled=false})
 });
 // Candidate discovery is loaded only on explicit review.
}

function loadMonitorStatus(){
 var info=(0,__jojoRuntime.$)('monitorMeta'),box=(0,__jojoRuntime.$)('monitorProfiles');
 (0,__jojoRuntime.txt)(info,'Consultando o relatório mais recente da Oracle…');
 var fallback=function(){return fetch('https://jojomds11.github.io/wrestling-chronology-feed/source_monitor_status.json?t='+Date.now(),{cache:'no-store'}).then(function(r){if(!r.ok)throw Error('Relatório público indisponível');return r.json()}).then(function(d){d.origin='github';return d})};
 var fetchLive=function(){return fetch('https://jojomds11.github.io/wrestling-chronology-feed/config/monitor_api.json?t='+Date.now(),{cache:'no-store'}).then(function(r){if(!r.ok)throw Error('Configuração ausente');return r.json()}).then(function(conf){
  var base=String(conf.apiBase||'').trim().replace(/\/+$/,'');if(!/^https:\/\/[^\/\s?#]+$/i.test(base))throw Error('API não configurada');
  return fetch(base+'/api/jojo-monitor/sources',{cache:'no-store',credentials:'omit'}).then(function(r){if(!r.ok)throw Error('Oracle sem configuração de fontes');return r.json()}).then(function(data){const report=data.report||{};report.origin='oracle';return report});
 })};
 return fetchLive().catch(fallback).then(function(report){
  var c=report.counts||{},profiles=Array.isArray(report.profiles)?report.profiles:[];
  var source=report.origin==='oracle'?'Oracle (ao vivo)':'GitHub (último relatório publicado)';
  var message=report.checkedAt?'Última verificação: '+new Date(report.checkedAt).toLocaleString('pt-BR'):'Aguardando primeira verificação';
  message+=' · Fonte: '+source;
  message+=' · '+Number(c.candidatesPendingReview||0)+' candidato(s) para revisão';
  message+=' · '+Number(c.linksUnavailable||0)+' link(s) sinalizado(s) como indisponível(is)';
  if(report.origin==='oracle')message+=' · Consulta sem publicação automática';if(report.checkedAt&&Date.now()-Date.parse(report.checkedAt)>3*3600000)message+=' · ⚠ Relatório desatualizado: confira o serviço e a sessão da Oracle';
  if(report.phase==='perfis_lidos')message+=' · Perfis salvos; verificação de links em andamento ou interrompida';if(report.attempt&&report.attempt.at)message+=' · Última tentativa: '+new Date(report.attempt.at).toLocaleString('pt-BR')+' ('+report.attempt.state+(report.attempt.errorType?' / '+report.attempt.errorType:'')+')';(0,__jojoRuntime.txt)(info,message);(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('monitorFoldTip'),Number(c.candidatesPendingReview||0)+' candidatos · '+profiles.length+' perfis · '+(report.checkedAt?new Date(report.checkedAt).toLocaleDateString('pt-BR'):'sem leitura'));box.replaceChildren();
  var labels={lista_lida:'Leitura concluída',lista_parcial:'Leitura parcial (poucos links visíveis)',acesso_restrito:'Acesso restrito no provedor',sessao_ou_acesso_restrito:'Sessão ou acesso restrito',sem_links_visiveis:'Nenhum link detectável',consulta_falhou:'Consulta falhou',limite_requisicoes:'Limite de consultas',pagina_indisponivel:'Página indisponível',aguardando_primeira_execucao:'Aguardando primeira execução',url_invalida:'Configuração não reconhecida',coleta_archive_separada:'Busca de metadados via GitHub',coleta_oracle_pendente:'Aguardando robô Oracle'};
  profiles.forEach(function(p){var a=document.createElement('a'),url=(0,__jojoRuntime.https)(p.url);if(!url)return;
   a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.className='monitorProfile';
   (0,__jojoRuntime.txt)(a,(p.label||p.id||'Perfil')+' · '+(labels[p.state]||p.state||'Aguardando')+(p.found==null?'':' · '+Number(p.found)+' link(s)'));box.append(a);
  });
 }).catch(function(){(0,__jojoRuntime.txt)(info,'Nenhum relatório disponível na Oracle ou no GitHub.');box.replaceChildren()});
}

function initPpvAudit(){
 var dlg=(0,__jojoRuntime.$)('ppvAuditDialog'),stats=(0,__jojoRuntime.$)('ppvAuditStats'),rowsEl=(0,__jojoRuntime.$)('ppvAuditItems'),notice=(0,__jojoRuntime.$)('ppvAuditNotice');
 var coverageBody=(0,__jojoRuntime.$)('ppvAuditCoverageBody'),coverageShowAll=false,coverageFilter='all',coverageDetails=null,coverageSort=null,coverageAsc=true;
 var company=(0,__jojoRuntime.$)('ppvAuditCompany'),year=(0,__jojoRuntime.$)('ppvAuditYear'),report=null,base='',ppvResolved={},ppvTab='pending',ppvSearch='',ppvStatus='all',ppvPages={pending:1,done:1},missingTarget=null;
 __jojoRuntime.codes.forEach(function(c){company.add(new Option(__jojoRuntime.names[c]||c.toUpperCase(),c))});
 function refKey(it){
  var label=String(it.title||'').normalize('NFKC').trim().toLowerCase(),h=2166136261;
  for(var i=0;i<label.length;i++){h^=label.charCodeAt(i);h=Math.imul(h,16777619)}
  return String(it.company||'').toLowerCase()+'|'+String(it.date||'')+'|'+('00000000'+(h>>>0).toString(16)).slice(-8);
 }
 function getBase(){
  if(base)return Promise.resolve(base);
  return fetch('https://jojomds11.github.io/wrestling-chronology-feed/config/monitor_api.json?t='+Date.now(),{cache:'no-store'}).then(function(r){if(!r.ok)throw Error('API indisponivel');return r.json()}).then(function(x){var url=String(x.apiBase||'').replace(/\/+$/,'');if(!/^https:\/\/[^\/\s?#]+$/.test(url))throw Error('API Oracle sem endereco HTTPS');base=url;return url});
 }
 function refreshResolved(){
  return getBase().then(function(url){return fetch(url+'/api/jojo-monitor/ppvs/resolved',{cache:'no-store',credentials:'omit'})}).then(function(r){if(!r.ok)throw Error('Estado da Oracle indisponivel');return r.json()}).then(function(x){ppvResolved=x.resolved||{};render()}).catch(function(e){(0,__jojoRuntime.txt)(notice,(notice.textContent||'')+' · ⚠️ Marcacoes manuais indisponiveis: '+e.message)});
 }
 function changeResolved(it,isResolved,button){
  if(!isResolved&&!confirm('Marcar este PPV como resolvido manualmente? Isso NAO comprova que existe video ou que ele reproduz.'))return;
  var secret=(0,__jojoRuntime.jojoPromptMaster)('Master Key para '+(isResolved?'reabrir':'marcar resolvido')+' este PPV:');if(!secret)return;
  button.disabled=true;
  getBase().then(function(url){return fetch(url+'/api/jojo-monitor/ppvs/resolve',{method:'POST',cache:'no-store',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:secret,referenceKey:refKey(it),action:isResolved?'reopen':'resolve'})})})
  .then(function(r){return r.json().then(function(x){if(!r.ok)throw Error(x.message||'Erro ao salvar');return x})})
  .then(function(){return refreshResolved()}).catch(function(e){alert('Nao foi possivel salvar: '+e.message)})
  .finally(function(){button.disabled=false});
 }
 function manualForReference(it){
  var label=(0,__jojoRuntime.clean)(it.title||'');
  return Object.keys(__jojoRuntime.state.manualPpvs||{}).map(function(k){return __jojoRuntime.state.manualPpvs[k]}).find(function(r){return r&&r.company===it.company&&r.date===it.date&&(0,__jojoRuntime.clean)(r.title)===label})||null;
 }
 function auditEffective(it){
  var found=it.state==='missing'?manualForReference(it):null;
  if(!found)return it;
  return Object.assign({},it,{state:(found.sources||[]).length?'with_sources':'without_video',registeredManually:true});
 }
 function openMissingCreate(it){
  if(!(0,__jojoRuntime.jojoIsAdmin)())return;missingTarget=it;
  (0,__jojoRuntime.txt)((0,__jojoRuntime.$)('ppvMissingCreateTitle'),it.title+' · '+(0,__jojoRuntime.cardDateBR)(it.date)+' · '+(__jojoRuntime.names[it.company]||it.company));
  (0,__jojoRuntime.$)('ppvMissingCreateUrls').value='';(0,__jojoRuntime.$)('ppvMissingCreateThumb').value='';(0,__jojoRuntime.$)('ppvMissingCreateKey').value='';(0,__jojoRuntime.$)('ppvMissingCreateRights').checked=false;
  (0,__jojoRuntime.$)('ppvMissingCreatePhotoResults')?.replaceChildren();
  (0,__jojoRuntime.$)('ppvMissingCreateSearchPhotos').disabled=false;
  (0,__jojoRuntime.txt)((0,__jojoRuntime.$)('ppvMissingCreateFeedback'),'');(0,__jojoRuntime.$)('ppvMissingCreateDialog').showModal();(0,__jojoRuntime.$)('ppvMissingCreateUrls').focus();
 }
 __jojoRuntime.jl162CreateMissing=openMissingCreate;
 function renderCoverage(){
  if(!coverageBody||!report)return;
  coverageBody.replaceChildren();
  const selective=Object.values(__jojoRuntime.state.manualPpvs||{}).filter(row=>isSelective(row.company));
  const selectiveVideos=selective.filter(row=>(row.sources||[]).length).length;
  coverageBody.append(__jojoRuntime.el('p','ppvCoverageIntro',
    'Outras companhias · '+selective.length+' eventos selecionados · '+selectiveVideos+
    ' com fonte no cadastro manual · cobertura integral não se aplica.'));
  var all=report.coverageByCompanyYear;
  if(Array.isArray(all))all=all.map(function(x){
   var created=(report.references||[]).filter(function(it){return it.company===x.company&&String(it.year)===String(x.year)&&it.state==='missing'&&manualForReference(it)}).length;
   return created?Object.assign({},x,{missing:Math.max(0,Number(x.missing||0)-created),matched:Number(x.matched||0)+created,cataloguePpvs:Number(x.cataloguePpvs||0)+created}):x
  });
  if(!Array.isArray(all)){
   coverageBody.append((0,__jojoRuntime.el)('p','ppvCoverageIntro','⚠️ Este relatório ainda não possui cobertura por brand/ano. Execute o workflow “Atualizar agenda oficial” e publique o novo ppv_audit.json.'));
   return
  }
  var companies=report.companyCoverage||{},selected=company.value,yy=year.value;
  var controls=(0,__jojoRuntime.el)('div','ppvCoverageControls');controls.style.cssText='display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0';
  var filter=(0,__jojoRuntime.el)('select','');filter.setAttribute('aria-label','Filtrar cobertura da auditoria');
  [['all','Todos os estados'],['missing','🚨 Faltando'],['without_video','🟡 Sem vídeo'],['not_audited','⚠️ Não auditados'],['partial','📚 Referência parcial'],['complete','Sem faltas apontadas']].forEach(function(a){filter.add(new Option(a[1],a[0]))});filter.value=coverageFilter;
  filter.addEventListener('change',function(){coverageFilter=this.value;coverageShowAll=false;coverageDetails=null;renderCoverage()});
  var copy=(0,__jojoRuntime.el)('button','ppvCoverageMore','📋 Copiar relatório');copy.type='button';copy.addEventListener('click',function(){
   var filtered=filteredCoverageRows();var lines=['Auditoria PPVs — relatório parcial','Brand\tAno\tNa base\tReferências\tComparados\tFaltando\tSem vídeo\tEstado'];
   filtered.forEach(function(x){lines.push([String(x.company).toUpperCase(),x.year,x.cataloguePpvs||0,x.references||0,x.matched||0,x.missing||0,x.withoutVideo||0,x.coverage||'not_audited'].join('\t'))});
   lines.push('','Eventos ausentes identificados nas referências (revisão necessária):');
   (report.references||[]).map(auditEffective).filter(function(x){return x.state==='missing'&&filtered.some(function(r){return r.company===x.company&&String(r.year)===String(x.year)})}).forEach(function(x){lines.push([String(x.company).toUpperCase(),x.date,x.title,x.official_url||''].join('\t'))});
   var content=lines.join('\n');var result=window.GenUI&&GenUI.copy?Promise.resolve(GenUI.copy(content)):navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(content):Promise.reject(Error('Copie manualmente usando um navegador HTTPS'));
   result.then(function(){copy.textContent='✅ Copiado';setTimeout(function(){copy.textContent='📋 Copiar relatório'},1800)}).catch(function(){var box=(0,__jojoRuntime.el)('textarea','');box.value=content;box.style.cssText='width:100%;height:180px';controls.after(box);box.select();try{document.execCommand('copy');box.remove();copy.textContent='✅ Copiado'}catch(e){copy.textContent='Selecione e copie o texto abaixo'}})
  });controls.append(filter,copy);coverageBody.append(controls);
  function filteredCoverageRows(){return all.filter(function(x){return (!selected||x.company===selected)&&(!yy||String(x.year)===yy)&&(
   coverageFilter==='all'||coverageFilter==='missing'&&Number(x.missing)>0||coverageFilter==='without_video'&&Number(x.withoutVideo)>0||coverageFilter==='not_audited'&&(!x.wikipediaRowsInYear||x.coverage==='not_audited'||x.coverage==='curated_only')||coverageFilter==='partial'&&String(x.coverage).indexOf('partial')>=0||coverageFilter==='complete'&&Number(x.missing)===0&&Number(x.wikipediaRowsInYear)>0
  )})}
  var source=(0,__jojoRuntime.el)('p','ppvCoverageIntro','Fontes históricas por brand: ');
  var parts=__jojoRuntime.codes.filter(function(c){return !selected||c===selected}).map(function(c){
   var info=companies[c]||{},label=info.sourceStatus==='updated'?'consultada':info.sourceStatus==='cached'?'cache (desatualizado)':'indisponível';
   return (__jojoRuntime.names[c]||c.toUpperCase())+': '+Number(info.sourceCount||0)+' registros · '+label
  });source.textContent+=parts.join('  |  ');coverageBody.append(source);
  var list=filteredCoverageRows().sort(function(a,b){
   if(coverageSort){let x=a[coverageSort],y=b[coverageSort],v=typeof x==='number'&&typeof y==='number'?x-y:String(x??'').localeCompare(String(y??''),'pt-BR',{numeric:true});return coverageAsc?v:-v;}
   var zeroA=a.wikipediaRowsInYear===0?1:0,zeroB=b.wikipediaRowsInYear===0?1:0;
   if(zeroA!==zeroB)return zeroB-zeroA;
   return b.year-a.year || __jojoRuntime.codes.indexOf(a.company)-__jojoRuntime.codes.indexOf(b.company)
  });
  if(!list.length){coverageBody.append((0,__jojoRuntime.el)('p','ppvCoverageIntro','Nenhum registro corresponde ao filtro escolhido.'));return}
  var shown=(coverageShowAll||selected&&yy)?list:list.slice(0,30);
  var wrap=(0,__jojoRuntime.el)('div','ppvCoverageScroll'),table=(0,__jojoRuntime.el)('table','ppvCoverageTable'),thead=(0,__jojoRuntime.el)('thead',''),head=(0,__jojoRuntime.el)('tr','');
  ['Brand','Ano','Na base','Referências','Comparados','Faltando','Sem vídeo','Estado da referência'].forEach(function(k,i){let key=['company','year','cataloguePpvs','references','matched','missing','withoutVideo','coverage'][i],th=(0,__jojoRuntime.el)('th',''),b=(0,__jojoRuntime.el)('button','act secondary',k+(coverageSort===key?(coverageAsc?' ↑':' ↓'):' ↕'));b.type='button';b.onclick=()=>{coverageAsc=coverageSort===key?!coverageAsc:true;coverageSort=key;renderCoverage()};th.append(b);head.append(th)});thead.append(head);table.append(thead);
  var tbody=(0,__jojoRuntime.el)('tbody','');
  shown.forEach(function(x){var tr=(0,__jojoRuntime.el)('tr','');
   var status=x.coverage==='partial'?'Parcial · Wikipédia consultada':x.coverage==='cached_partial'?'Parcial · cache':x.coverage==='curated_only'?'Apenas referências manuais':'Não auditado';
   var vals=[__jojoRuntime.names[x.company]||String(x.company).toUpperCase(),x.year,x.cataloguePpvs||0,x.references||0,x.matched||0,x.missing||0,x.withoutVideo||0,status];
   vals.forEach(function(v,i){var cell=(0,__jojoRuntime.el)('td',i===7?(x.coverage==='partial'?'ppvCoverageGood':'ppvCoverageWarn'):'',String(v));
    if((i===5||i===6)&&Number(v)>0){var detail=(0,__jojoRuntime.el)('button','ppvCoverageMissing',String(v)+' ▾');detail.type='button';detail.onclick=()=>{company.value=x.company;year.value=String(x.year);ppvStatus=i===5?'missing':'without_video';ppvSearch='';ppvTab='pending';ppvPages.pending=1;const sel=(0,__jojoRuntime.$)('ppvAuditStatus');if(sel)sel.value=ppvStatus;(0,__jojoRuntime.$)('ppvAuditSearch').value='';render();rowsEl.scrollIntoView({block:'start',behavior:'smooth'})};cell.replaceChildren(detail)}tr.append(cell)});tbody.append(tr);
  });table.append(tbody);wrap.append(table);coverageBody.append(wrap);
  if(list.length>30&&!coverageShowAll&&!(selected&&yy)){var btn=(0,__jojoRuntime.el)('button','ppvCoverageMore','Ver todas as '+list.length+' linhas por brand/ano');btn.type='button';btn.addEventListener('click',function(){coverageShowAll=true;renderCoverage()});coverageBody.append(btn)}
  var noRef=list.filter(function(x){return !x.wikipediaRowsInYear}).length;
  coverageBody.append((0,__jojoRuntime.el)('p','ppvCoverageFoot',String(noRef)+' de '+list.length+' combinações não possuem referência histórica da Wikipédia para aquele ano. “0 faltando” nesses anos NÃO significa catálogo completo. Uma página consultada tampouco garante que a Wikipédia liste todos os eventos.'))
 }
 function render(){
  if(!report)return;
  var selected=company.value,yy=year.value,items=(report.references||[]).filter(function(x){return (!selected||x.company===selected)&&(!yy||String(x.year)===yy)}).map(auditEffective);
  var missing=items.filter(function(x){return x.state==='missing'}),empty=items.filter(function(x){return x.state==='without_video'}),ready=items.filter(function(x){return x.state==='with_sources'}),future=items.filter(function(x){return x.state==='upcoming'});
  stats.replaceChildren();renderCoverage();
  function metric(n,label){var span=(0,__jojoRuntime.el)('span','');span.append((0,__jojoRuntime.el)('b','',String(n)),document.createTextNode(label));stats.append(span)}
  var yearRows=report.years||{},totalCatalogue=0;Object.keys(yearRows).forEach(function(k){if(!yy||k===yy){if(!selected)totalCatalogue+=Number(yearRows[k].cataloguePpvs||0);else totalCatalogue+=Number((yearRows[k].companies||{})[selected]||0)}});
  totalCatalogue+=(report.references||[]).filter(function(it){return it.state==='missing'&&(!selected||it.company===selected)&&(!yy||String(it.year)===yy)&&manualForReference(it)}).length;
  metric(totalCatalogue,'PPVs registrados na base');metric(items.length,'Referências localizadas (parcial)');metric(missing.length,'Ausentes identificados nas referências');metric(empty.length,'Sem vídeo cadastrado');metric(ready.length,'Com fontes (reprodução não garantida)');metric(future.length,'Futuros (não ausentes)');
  var last=report.checkedAt?new Date(report.checkedAt).toLocaleString('pt-BR'):'sem data';
  var wikiState=report.wikipediaSources||{},wikiKeys=Object.keys(wikiState),wikiOk=wikiKeys.filter(function(k){return wikiState[k].status==='updated'||wikiState[k].status==='cached'}),wikiFailed=wikiKeys.filter(function(k){return wikiState[k].status==='unavailable'});(0,__jojoRuntime.txt)(notice,'Auditoria gerada em '+last+'. '+(report.notice||'Cobertura parcial das referências oficiais.')+' Wikipédias consultadas: '+wikiOk.length+'/'+wikiKeys.length+(wikiFailed.length?' · sem dados: '+wikiFailed.join(', ').toUpperCase():'')+(wikiKeys.length===0?' · Wikipédia ainda não importada; rode a auditoria oficial uma vez':'')+'. Vídeos encontrados aguardam aprovação manual.');
  rowsEl.replaceChildren();
  items.sort(function(a,b){var rank={missing:0,without_video:1,with_sources:2,upcoming:3};return rank[a.state]-rank[b.state]||b.date.localeCompare(a.date)});
  var active=items.filter(function(it){return (ppvStatus==='all'||it.state===ppvStatus)&&(!ppvSearch||(0,__jojoRuntime.clean)([it.title,it.date,it.company].join(' ')).indexOf((0,__jojoRuntime.clean)(ppvSearch))>=0)});
  var pending=active.filter(function(it){return !ppvResolved[refKey(it)]}),doneList=active.filter(function(it){return !!ppvResolved[refKey(it)]});
  var tabBar=(0,__jojoRuntime.el)('div','jojoStatusTabs'),pendingTab=(0,__jojoRuntime.el)('button','','⚠️ Pendentes ('+pending.length+')'),doneTab=(0,__jojoRuntime.el)('button','jojoDoneTab','✅ Concluídos ('+doneList.length+')');
  tabBar.setAttribute('role','tablist');pendingTab.type=doneTab.type='button';pendingTab.setAttribute('role','tab');doneTab.setAttribute('role','tab');
  var pendingPane=(0,__jojoRuntime.el)('div','jojoStatusPane'),donePane=(0,__jojoRuntime.el)('div','jojoStatusPane');
  function selectPpvTab(next){ppvTab=next;render()}
  pendingTab.addEventListener('click',function(){selectPpvTab('pending')});doneTab.addEventListener('click',function(){selectPpvTab('done')});
  tabBar.append(pendingTab,doneTab);rowsEl.append(tabBar,pendingPane,donePane);
  pendingTab.setAttribute('aria-selected',String(ppvTab==='pending'));doneTab.setAttribute('aria-selected',String(ppvTab==='done'));
  pendingPane.hidden=ppvTab!=='pending';donePane.hidden=ppvTab!=='done';
  function renderPage(pane,collection,tab){
   if(!collection.length){pane.append((0,__jojoRuntime.el)('p','jojoEmpty',tab==='pending'?'Nenhum PPV pendente neste filtro.':'Nenhum PPV concluído neste filtro.'));return}
   var totalPages=Math.ceil(collection.length/10);ppvPages[tab]=Math.max(1,Math.min(totalPages,ppvPages[tab]||1));var current=ppvPages[tab];
   collection.slice((current-1)*10,current*10).forEach(function(it){
    var row=(0,__jojoRuntime.el)('div','ppvAuditRow '+(it.state==='missing'?'missing':it.state==='without_video'?'noVideo':''));var group=(0,__jojoRuntime.el)('div','');
    var labels={missing:'🚨 AUSENTE do catálogo',without_video:'🟡 Cadastrado · sem vídeo',with_sources:'✅ Cadastrado · fonte ainda sem reprodução confirmada',upcoming:'📅 Futuro · aguardar evento'};
    var done=!!ppvResolved[refKey(it)];if(done)row.classList.add('manuallyResolved');
    group.append((0,__jojoRuntime.el)('strong','',it.title),(0,__jojoRuntime.el)('small','',(0,__jojoRuntime.cardDateBR)(it.date)+' · '+(__jojoRuntime.names[it.company]||it.company.toUpperCase())+' · '+labels[it.state]));
    if(it.registeredManually)group.append((0,__jojoRuntime.el)('small','','✏️ Cadastrado manualmente na Oracle'));
    if(done)group.append((0,__jojoRuntime.el)('small','','✅ Marcado resolvido manualmente · reprodução não verificada'));row.append(group);
    var buttons=(0,__jojoRuntime.el)('div','');
    if(it.official_url){var a=(0,__jojoRuntime.el)('a','',it.referenceType==='wikipedia'?'↗ Referência: Wikipédia':'↗ Site oficial');a.href=it.official_url;a.target='_blank';a.rel='noopener noreferrer';a.style.cssText='display:inline-block;color:#f4ddff;margin:0 8px 8px 0;font-size:12px';buttons.append(a)}
    if(it.state==='missing'){var pencil=(0,__jojoRuntime.el)('button','ppvAuditPencil','✏️ Adicionar show');pencil.type='button';pencil.title='Cadastrar o show com nome, data e empresa pré-preenchidos';pencil.addEventListener('click',function(){openMissingCreate(it)});buttons.append(pencil)}
    else if(it.registeredManually){var openCard=(0,__jojoRuntime.el)('button','ppvAuditPencil','✏️ Abrir no catálogo');openCard.type='button';openCard.addEventListener('click',function(){dlg.close();(0,__jojoRuntime.pick)(it.company).then(function(){var item=__jojoRuntime.state.rows.find(function(r){return r.date===it.date&&(0,__jojoRuntime.clean)(r.title)===(0,__jojoRuntime.clean)(it.title)});if(item)(0,__jojoRuntime.open)(item)})});buttons.append(openCard)}
    if(it.state==='without_video'){let link=(0,__jojoRuntime.el)('button','act primary','Vincular show');link.type='button';link.onclick=async()=>{try{let list=await __jojoRuntime.jl162Rows(it.company),hits=list.filter(r=>r.date===it.date&&(0,__jojoRuntime.clean)(r.title)===(0,__jojoRuntime.clean)(it.title));if(hits.length!==1)throw Error('Evento não identificado de forma única. Abra o Acervo e selecione o evento exato.');__jojoRuntime.jl162OpenLink(hits[0]);}catch(e){alert(e.message)}};buttons.append(link)}
    var search=(0,__jojoRuntime.el)('button','','🔎 Procurar vídeo');search.type='button';search.addEventListener('click',function(){dlg.close();(0,__jojoRuntime.$)('reviewSearch').value=it.title+' '+it.date;(0,__jojoRuntime.$)('reviewRelevance').value='all';(0,__jojoRuntime.$)('reviewPlatform').value='';(0,__jojoRuntime.$)('autoMatchOpen').click();(0,__jojoRuntime.$)('reviewSearch').dispatchEvent(new Event('input',{bubbles:true}))});buttons.append(search);
    if(it.state!=='upcoming'){var green=(0,__jojoRuntime.el)('button',done?'ppvAuditReopen':'ppvAuditResolve',done?'↩ Reabrir':'✅ Arrumado');green.type='button';green.title=done?'Reabrir a pendencia':'Marcacao manual, sem confirmar reproducao';green.addEventListener('click',function(){changeResolved(it,done,green)});buttons.append(green)}
    row.append(buttons);pane.append(row)
   });
   var nav=(0,__jojoRuntime.el)('div','ppvAuditPages'),prev=(0,__jojoRuntime.el)('button','','← Anterior'),next=(0,__jojoRuntime.el)('button','','Próxima →');prev.type=next.type='button';prev.disabled=current===1;next.disabled=current===totalPages;
   prev.addEventListener('click',function(){ppvPages[tab]--;render()});next.addEventListener('click',function(){ppvPages[tab]++;render()});
   nav.append(prev,(0,__jojoRuntime.el)('small','','Página '+current+' de '+totalPages+' · '+collection.length+' itens · 20 por página'),next);pane.append(nav)
  }
  renderPage(pendingPane,pending,'pending');renderPage(donePane,doneList,'done');
 }
 function load(){(0,__jojoRuntime.txt)(notice,'Consultando última auditoria publicada…');return fetch('./ppv_audit.json?t='+Date.now(),{cache:'no-store'}).then(function(r){if(!r.ok)throw Error('Auditoria ainda não publicada no site');return r.json()}).then(function(data){report=data;var old=year.value,all=Object.keys(data.years||{}).sort().reverse();year.replaceChildren(new Option('Todos os anos',''));all.forEach(function(y){year.add(new Option(y,y))});if(all.indexOf(old)>=0)year.value=old;render()}).catch(function(e){report=null;stats.replaceChildren();rowsEl.replaceChildren();(0,__jojoRuntime.txt)(notice,'⚠️ '+e.message+'. Publique ppv_audit.json junto com o patch ou rode a ação diária no GitHub.')})}
 (0,__jojoRuntime.$)('ppvAuditOpen').addEventListener('click',function(){ppvTab='pending';dlg.showModal();load();refreshResolved()});
 (0,__jojoRuntime.$)('ppvAuditClose').addEventListener('click',function(){dlg.close()});
 (0,__jojoRuntime.$)('ppvAuditRefresh').addEventListener('click',load);
 company.addEventListener('change',function(){ppvPages={pending:1,done:1};render()});year.addEventListener('change',function(){ppvPages={pending:1,done:1};render()});
 (0,__jojoRuntime.$)('ppvAuditSearch').addEventListener('input',function(){ppvSearch=this.value.trim();ppvPages={pending:1,done:1};render()});
 (0,__jojoRuntime.$)('ppvAuditStatus').addEventListener('change',function(){ppvStatus=this.value;ppvPages={pending:1,done:1};render()});
 var createDlg=(0,__jojoRuntime.$)('ppvMissingCreateDialog');
 (0,__jojoRuntime.$)('ppvMissingCreateCancel').addEventListener('click',function(){createDlg.close()});
 createDlg.addEventListener('close',function(){missingTarget=null;(0,__jojoRuntime.$)('ppvMissingCreateKey').value='';if(__jojoRuntime.jl162CreateBack){__jojoRuntime.jl162CreateBack=false;if((0,__jojoRuntime.jojoIsAdmin)()&&!(0,__jojoRuntime.$)('reviewPanel').open)(0,__jojoRuntime.$)('reviewPanel').showModal();(0,__jojoRuntime.jl15Refresh)()}});
 (0,__jojoRuntime.$)('ppvMissingCreateSearchPhotos').addEventListener('click',function(){
  var it=missingTarget,button=(0,__jojoRuntime.$)('ppvMissingCreateSearchPhotos'),box=(0,__jojoRuntime.$)('ppvMissingCreatePhotoResults');
  if(!it||button.disabled)return;
  button.disabled=true;box.replaceChildren((0,__jojoRuntime.el)('p','ppvAuditNote','Pesquisando capas no Wikimedia Commons e Openverse…'));
  Promise.resolve((0,__jojoRuntime.stSearchImages)({title:it.title,show:it.title,date:it.date,year:String(it.date||'').slice(0,4),company:it.company,_company:it.company}))
   .then(function(items){
    box.replaceChildren();
    var photos=(Array.isArray(items)?items:[]).filter(function(item){return item&&(0,__jojoRuntime.https)(item.url)&&(0,__jojoRuntime.https)(item.reference)&&String(item.label||'').trim()}).slice(0,12);
    if(!photos.length){box.append((0,__jojoRuntime.el)('p','ppvAuditNote','Nenhuma capa licenciada foi encontrada para esta referência. Você ainda pode colar uma miniatura HTTPS ou enviar sua própria imagem.'));return}
    photos.forEach(function(item){
     var card=(0,__jojoRuntime.el)('article','ppvMissingPhotoCandidate'),img=document.createElement('img');
     img.src=(0,__jojoRuntime.https)(item.url);img.alt='Prévia de '+String(item.label||'capa').slice(0,120);img.loading='lazy';img.referrerPolicy='no-referrer';
     var meta=(0,__jojoRuntime.el)('small','',item.label);
     var choose=(0,__jojoRuntime.el)('button','act secondary','Usar esta capa');choose.type='button';choose.addEventListener('click',function(){
      (0,__jojoRuntime.$)('ppvMissingCreateThumb').value=(0,__jojoRuntime.https)(item.url);
      (0,__jojoRuntime.txt)((0,__jojoRuntime.$)('ppvMissingCreateFeedback'),'Capa selecionada. Confira a origem/licença antes de cadastrar.');
     });
     var source=(0,__jojoRuntime.el)('a','act','Ver origem/licença ↗');source.href=(0,__jojoRuntime.https)(item.reference);source.target='_blank';source.rel='noopener noreferrer';
     card.append(img,meta,choose,source);box.append(card);
    });
   })
   .catch(function(error){box.replaceChildren((0,__jojoRuntime.el)('p','ppvAuditNote','Falha na pesquisa de capas: '+(error.message||'erro desconhecido')));})
   .finally(function(){button.disabled=false});
 });
 (0,__jojoRuntime.$)('ppvMissingCreateForm').addEventListener('submit',function(e){e.preventDefault();var it=missingTarget;if(!it)return;
  var rawUrls=(0,__jojoRuntime.$)('ppvMissingCreateUrls').value.split(/\r?\n/).map(function(x){return x.trim()}).filter(Boolean),urls=rawUrls.map(function(url){return normalizedVideo(url)}),thumb=(0,__jojoRuntime.$)('ppvMissingCreateThumb').value.trim();
  if(urls.length<1||urls.length>6){(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('ppvMissingCreateFeedback'),'Informe de 1 a 6 links ou códigos iframe oficiais (um por linha, até seis).');return}
  if(urls.some(function(url){return !url||!(0,__jojoRuntime.editKeyForUrl)(url)})){(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('ppvMissingCreateFeedback'),'Link ou embed não reconhecido. Use HTTPS ou o código iframe oficial de OK.ru, Archive, YouTube, Bilibili, Youku ou Dailymotion.');return}
  if(new Set(urls.map(function(url){return (0,__jojoRuntime.editKeyForUrl)(url)})).size!==urls.length){(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('ppvMissingCreateFeedback'),'A mesma fonte aparece mais de uma vez.');return}
  if(thumb&&!(0,__jojoRuntime.https)(thumb)){(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('ppvMissingCreateFeedback'),'A miniatura precisa usar HTTPS.');return}
  var key=(0,__jojoRuntime.$)('ppvMissingCreateKey').value,save=(0,__jojoRuntime.$)('ppvMissingCreateSave');save.disabled=true;(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('ppvMissingCreateFeedback'),'Salvando show na Oracle…');
  getBase().then(function(url){return fetch(url+'/api/jojo-monitor/ppvs/create',{method:'POST',cache:'no-store',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:key,company:it.company,date:it.date,title:it.title,sources:urls,thumbnailUrl:thumb,rightsConfirmed:(0,__jojoRuntime.$)('ppvMissingCreateRights').checked})})})
   .then(function(resp){return resp.json().then(function(data){if(!resp.ok)throw Error(data.message||'Erro ao cadastrar');return data})})
   .then(function(data){if(!data.event)throw Error('API não confirmou o cadastro');__jojoRuntime.state.manualPpvs[data.event.id]=data.event;if(__jojoRuntime.jl162CreateBack){(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jl162AuditFeedback'),'✅ Show cadastrado na Oracle: '+data.event.title);if(__jojoRuntime.state.company==='njpw'||__jojoRuntime.state.company==='all')(0,__jojoRuntime.pick)(__jojoRuntime.state.company);}createDlg.close();render();(0,__jojoRuntime.txt)(notice,'✅ '+data.event.title+' foi salvo na Oracle e já pode ser aberto na cronologia. O vídeo ainda precisa ser conferido no player.')})
   .catch(function(err){(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('ppvMissingCreateFeedback'),'⚠️ '+err.message)})
   .finally(function(){save.disabled=false})
 });
 var sub=(0,__jojoRuntime.$)('ppvAuditRunDialog'),key=(0,__jojoRuntime.$)('ppvAuditKey'),feedback=(0,__jojoRuntime.$)('ppvAuditRunFeedback'),send=(0,__jojoRuntime.$)('ppvAuditRunSend');
 (0,__jojoRuntime.$)('ppvAuditRun').addEventListener('click',function(){key.value='';(0,__jojoRuntime.txt)(feedback,'');sub.showModal();key.focus()});
 (0,__jojoRuntime.$)('ppvAuditRunCancel').addEventListener('click',function(){sub.close()});
 sub.addEventListener('close',function(){key.value=''});
 (0,__jojoRuntime.$)('ppvAuditRunForm').addEventListener('submit',function(e){e.preventDefault();send.disabled=true;(0,__jojoRuntime.txt)(feedback,'Solicitando auditoria…');
  var secret=key.value;key.value='';
  Promise.resolve().then(function(){return base?base:fetch('https://jojomds11.github.io/wrestling-chronology-feed/config/monitor_api.json?t='+Date.now(),{cache:'no-store'}).then(function(r){return r.json()}).then(function(d){base=String(d.apiBase||'').replace(/\/+$/,'');if(!/^https:\/\/[^\/\s?#]+$/.test(base))throw Error('API Oracle sem endereço HTTPS');return base})})
   .then(function(endpoint){return fetch(endpoint+'/api/jojo-monitor/ppvs/request',{method:'POST',cache:'no-store',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:secret})})})
   .then(function(r){return r.json().then(function(x){if(!r.ok)throw Error(x.message||'Auditoria recusada');return x})})
   .then(function(x){(0,__jojoRuntime.txt)(feedback,x.message||'Solicitação aceita');setTimeout(function(){sub.close();(0,__jojoRuntime.txt)(notice,'Auditoria solicitada; os resultados serão atualizados no GitHub após a execução. Use ↻ Conferir dados publicados.')},1500)})
   .catch(function(ex){(0,__jojoRuntime.txt)(feedback,'⚠️ '+ex.message)})
   .finally(function(){send.disabled=false})
 })
}

function initRecentLinksAudit(){
 var fold=(0,__jojoRuntime.$)('recentLinksFold'),list=(0,__jojoRuntime.$)('recentLinksItems'),meta=(0,__jojoRuntime.$)('recentLinksMeta'),tip=(0,__jojoRuntime.$)('recentLinksTip');
 if(!fold||!list)return;
 var rows=[],pending=[],tab='linked',loaded=false,busy=false,incomplete='';let marks={};const markKey=x=>JSON.stringify([x.eventId,x.url,x.at]);const storage=()=>__jojoRuntime.jojoPrivateKey('ja38_recent_review');function readMarks(){try{return JSON.parse(localStorage.getItem(storage())||'{}')||{}}catch{return {}}}const doneBtn=(0,__jojoRuntime.el)('button','act secondary','Concluídos');doneBtn.type='button';(0,__jojoRuntime.$)('recentLinksPending').after(doneBtn);doneBtn.onclick=()=>{tab='done';render()};
 function srcKey(s){return String(s&&((s.type||s.platform))||'')+'|'+String(s&&(s.videoId||s.url)||'')}
 function sourceUrlSafe(s){
  var t=String(s.type||s.platform||'').toLowerCase(),id=String(s.videoId||'');
  if(t==='okru'&&/^\d{8,20}$/.test(id))return 'https://ok.ru/video/'+id;
  if(t==='bilibili'&&/^\d{8,20}$/.test(id))return 'https://www.bilibili.tv/en/video/'+id;
  if(t==='archive'&&/^https:\/\/archive\.org\/download\//.test(String(s.url||'')))return String(s.url);
  return (0,__jojoRuntime.https)(s.url||'')||'';
 }
 function eventFor(id,manual){
  var found=(__jojoRuntime.state.updates||[]).find(function(e){return e.id===id});
  if(!found)Object.keys(__jojoRuntime.state.cache||{}).some(function(code){var arr=__jojoRuntime.state.cache[code]||[];found=arr.find(function(e){return e.id===id});return !!found});
  if(!found&&manual&&manual[id])found=manual[id];
  if(found)return {title:found.title||found.show||id,date:found.date||'',company:found._company||found.company||'',show:found.show||'',found:true};
  var parts=String(id).match(/^(?:auto:)?(wwe|aew|nxt|tna|roh|njpw|ecw|wcw|stardom|lucha):(\d{4}-\d{2}-\d{2}):([^:]+)/i);
  return parts?{title:parts[3].replace(/[-_]/g,' '),date:parts[2],company:parts[1].toLowerCase(),show:parts[3],found:false}:
     {title:id,date:'',company:'',show:'',found:false};
 }
 function since(ts){var n=Date.parse(ts||'');return Number.isFinite(n)?new Date(n).toLocaleString('pt-BR'): 'Data de inclusão não registrada'}
 function makeCard(item,discovered){
  var card=(0,__jojoRuntime.el)('article','recentLinksCard'),tag=discovered?'📡 Descoberto · não vinculado':item.kind==='approved'?'✅ Aprovado pelo AutoMatch':'✏️ Fonte no editor';
  card.append((0,__jojoRuntime.el)('strong','',tag));
  var e=item.event||{},dest=discovered?'Destino: nenhum show cadastrado':('Destino: '+(__jojoRuntime.names[e.company]||String(e.company||'').toUpperCase()||'Empresa não localizada')+' · '+(e.show||e.title||'')+(e.show&&e.title&&(0,__jojoRuntime.clean)(e.show)!==(0,__jojoRuntime.clean)(e.title)?' — '+e.title:'')+(e.date?' · '+(0,__jojoRuntime.cardDateBR)(e.date):''));
  card.append((0,__jojoRuntime.el)('div','recentLinksDestination',dest));
  if(!discovered&&!e.found)card.append((0,__jojoRuntime.el)('small','recentLinksWarning','⚠️ ID de evento ainda não localizado no catálogo carregado; confira antes de editar.'));
  if(item.title)card.append((0,__jojoRuntime.el)('small','','Vídeo: '+item.title));
  if(item.url)card.append((0,__jojoRuntime.el)('small','','URL: '+item.url));
  if(!discovered)card.append((0,__jojoRuntime.el)('small','','Evento: '+item.eventId));
  var platform={okru:'OK.ru',bilibili:'Bilibili',archive:'Internet Archive',youtube:'YouTube',dailymotion:'Dailymotion'}[item.platform]||item.platform||'Fonte';
  card.append((0,__jojoRuntime.el)('small','',platform+' · '+(item.kind==='approved'?'Aprovado: ':item.kind==='manual'?'Última edição do registro: ':item.firstSeenAt?'Primeira observação: ':'Publicado: ')+since(item.at)));
  if(discovered)card.append((0,__jojoRuntime.el)('small','','Possível(is) show(s): '+((item.possibleEventIds||[]).slice(0,3).map(function(id){var ev=eventFor(id);return (ev.show||ev.title)+(ev.date?' '+(0,__jojoRuntime.cardDateBR)(ev.date):'')}).join(' · ')||'Nenhuma correspondência confirmada')));
  if(item.hiddenByEditor)card.append((0,__jojoRuntime.el)('small','recentLinksWarning','⚠️ Esta fonte está removida no editor do evento; a aprovação original permanece no histórico.'));
  var acts=(0,__jojoRuntime.el)('div','recentLinksActions');
  if(item.url){var a=(0,__jojoRuntime.el)('a','','↗ Conferir vídeo');a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';acts.append(a);
   var cp=(0,__jojoRuntime.el)('button','','📋 Copiar link');cp.type='button';cp.addEventListener('click',function(){
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(item.url).then(function(){cp.textContent='✓ Copiado'}).catch(function(){window.prompt('Copie o link:',item.url)});
    else window.prompt('Copie o link:',item.url);
   });acts.append(cp);
  }
  if(!discovered&&item.url){var play=(0,__jojoRuntime.el)('button','act','▶ Assistir no player');play.type='button';play.onclick=async()=>{try{const code=e.company;if(!__jojoRuntime.codes.includes(code))throw Error('Empresa não reconhecida');const rs=await __jojoRuntime.jl162Rows(code);const r=rs.find(x=>x.id===item.eventId);if(!r)throw Error('Evento não encontrado no catálogo');const targetKey=__jojoRuntime.editKeyForUrl(item.url);if(!targetKey)throw Error('Fonte não reconhecida');const idx=(r.sources||[]).findIndex(s=>__jojoRuntime.editKeyForUrl(__jojoRuntime.editSourceUrl(s))===targetKey);if(idx<0)throw Error('Fonte ainda não publicada ou removida. Confira o vínculo primeiro.');__jojoRuntime.open({...r,_company:r._company||code},false,{sourceIndex:idx});const viewer=__jojoRuntime.$('shade').querySelector('.viewer');const old=viewer.querySelector('.ja39-review-player');old?.remove();const review=(0,__jojoRuntime.el)('button','act primary ja39-review-player','Tudo certo ✓');review.onclick=()=>{if(!__jojoRuntime.jojoIsAdmin())return;marks=readMarks();marks[markKey(item)]=Date.now();try{localStorage.setItem(storage(),JSON.stringify(marks));render();review.remove();__jojoRuntime.close()}catch(e){alert('Não foi possível salvar a revisão.')}};viewer.prepend(review)}catch(e){alert(e.message)}};acts.append(play)}
  if(!discovered){var openBtn=(0,__jojoRuntime.el)('button','','✏️ Abrir show e editar');openBtn.type='button';openBtn.addEventListener('click',function(){
   var code=(e.company==='nxt'?'nxt':e.company);if(__jojoRuntime.codes.indexOf(code)<0){alert('Empresa não reconhecida: confira o ID '+item.eventId);return}
   openBtn.disabled=true;
   (0,__jojoRuntime.pick)(code).then(function(){
    var r=(__jojoRuntime.state.rows||[]).find(function(x){return x.id===item.eventId});
    if(!r){alert('Não encontrei este ID de evento no catálogo. O vínculo continua listado para conferência: '+item.eventId);return}
    fold.open=false;(0,__jojoRuntime.open)(r);(0,__jojoRuntime.openEventEditor)();
   }).catch(function(){alert('Não foi possível carregar o show. Tente novamente.')}).finally(function(){openBtn.disabled=false});
  });acts.append(openBtn)}
  else{var search=(0,__jojoRuntime.el)('button','','🎬 Revisar no AutoMatch');search.type='button';search.addEventListener('click',function(){fold.open=false;(0,__jojoRuntime.$)('reviewSearch').value=item.title||item.videoId||'';(0,__jojoRuntime.$)('reviewRelevance').value='all';(0,__jojoRuntime.$)('reviewPlatform').value=item.platform||'';(0,__jojoRuntime.$)('autoMatchOpen').click();(0,__jojoRuntime.$)('reviewSearch').dispatchEvent(new Event('input',{bubbles:true}))});acts.append(search)}
  if(!discovered){const mark=(0,__jojoRuntime.el)('button','act primary',marks[markKey(item)]?'Reabrir revisão':'Tudo certo ✓');mark.type='button';mark.onclick=()=>{if(!__jojoRuntime.jojoIsAdmin())return;marks=readMarks();if(marks[markKey(item)])delete marks[markKey(item)];else marks[markKey(item)]=Date.now();try{localStorage.setItem(storage(),JSON.stringify(marks))}catch(e){alert('Não foi possível salvar neste navegador.');return}render()};acts.append(mark)}card.append(acts);return card;
 }
 function render(){
  marks=readMarks();doneBtn.setAttribute('aria-pressed',String(tab==='done'));list.replaceChildren();(0,__jojoRuntime.$)('recentLinksLinked').setAttribute('aria-selected',String(tab==='linked'));
  (0,__jojoRuntime.$)('recentLinksLinked').setAttribute('aria-pressed',String(tab==='linked'));
  (0,__jojoRuntime.$)('recentLinksPending').setAttribute('aria-selected',String(tab==='pending'));
  (0,__jojoRuntime.$)('recentLinksPending').setAttribute('aria-pressed',String(tab==='pending'));
  var query=(0,__jojoRuntime.clean)((0,__jojoRuntime.$)('recentLinksSearch').value||''),items=tab==='pending'?pending:rows.filter(x=>tab==='done'?!!marks[markKey(x)]:!marks[markKey(x)]);
  var filtered=items.filter(function(x){return !query||(0,__jojoRuntime.clean)([x.title,x.eventId,x.event&&x.event.title,x.event&&x.event.show,x.event&&x.event.date,x.platform,x.videoId].join(' ')).indexOf(query)>=0});
  (0,__jojoRuntime.txt)(meta,(tab==='done'?'Concluídos (neste navegador): ':tab==='linked'?'Links a revisar: ':'Candidatos descobertos (sem vínculo): ')+items.length+' · '+filtered.length+' no filtro · Ordem: registros mais recentes primeiro'+(incomplete?' · ⚠️ Consulta parcial: '+incomplete:''));
  if(!filtered.length)list.append((0,__jojoRuntime.el)('p','recentLinksNote',loaded?'Nada encontrado nesta lista. Tente limpar a busca.':'Ainda não foi possível consultar a Oracle.'));
  filtered.slice(0,60).forEach(function(x){list.append(makeCard(x,tab==='pending'))});
  if(filtered.length>60)list.append((0,__jojoRuntime.el)('small','recentLinksNote','Exibindo os primeiros 60 registros. Use a busca para localizar um vídeo específico.'));
 }
 function load(){if(busy)return Promise.resolve();busy=true;(0,__jojoRuntime.txt)(meta,'Consultando aprovações, editor e descobertas…');
  return fetch('https://jojomds11.github.io/wrestling-chronology-feed/config/monitor_api.json?t='+Date.now(),{cache:'no-store'}).then(function(r){if(!r.ok)throw Error('Configuração da Oracle ausente');return r.json()}).then(function(conf){
   var base=String(conf.apiBase||'').replace(/\/+$/,'');if(!/^https:\/\/[^\s\/?#]+$/.test(base))throw Error('Endereço HTTPS da Oracle inválido');
   function json(path,fallback){return fetch(base+'/api/jojo-monitor/'+path,{cache:'no-store',credentials:'omit'}).then(function(r){if(!r.ok)throw Error('HTTP '+r.status);return r.json()}).catch(function(){return fallback})}
   return Promise.all([json('approved',null),json('event-edits',null),json('candidates',null)]);
  }).then(function(data){
   var approvals=data[0]&&Array.isArray(data[0].approved)?data[0].approved:[];
   var edits=data[1]&&data[1].events&&typeof data[1].events==='object'?data[1].events:null;
   var manualEvents=data[1]&&data[1].manualEvents||{};
   incomplete=[!data[0]?'aprovações':null,!data[1]?'edições':null,!data[2]?'candidatos':null].filter(Boolean).join(', ');
   if(!edits)edits=__jojoRuntime.state.eventEdits||{};
   rows=[];
   approvals.forEach(function(a){if(!a||!a.eventId||!a.videoId)return;var id=String(a.eventId),ed=edits[id]||{},type=String(a.platform||'okru'),key=type+'|'+a.videoId;
    rows.push({kind:'approved',eventId:id,event:eventFor(id,manualEvents),platform:type,videoId:String(a.videoId),url:sourceUrlSafe(Object.assign({type:type},a)),at:a.approvedAt||'',hiddenByEditor:(ed.removed||[]).indexOf(key)>=0,title:''});
   });
   Object.keys(edits).forEach(function(id){var e=edits[id];if(!e||!Array.isArray(e.added))return;e.added.forEach(function(s){if(!s)return;var key=srcKey(s),url=sourceUrlSafe(s);if(!key||!url)return;
    // A manual source already in the approval queue is shown once, with its approval timestamp.
    if(rows.some(function(x){return x.eventId===id&&x.platform===String(s.type||s.platform||'')&&x.videoId===String(s.videoId||'')}))return;
    rows.push({kind:'manual',eventId:id,event:eventFor(id,manualEvents),platform:String(s.type||s.platform||''),videoId:String(s.videoId||''),url:url,at:e.updatedAt||'',title:''});
   })});
   // PPVs criados pelo administrador: fonte inicial fica em manualEvents, não em edits[].added.
   Object.keys(manualEvents).forEach(function(id){var e=manualEvents[id];if(!e||!Array.isArray(e.sources))return;
    e.sources.forEach(function(src){var url=sourceUrlSafe(src);if(!url)return;var platform=String(src.type||src.platform||'');
     if(rows.some(function(x){return x.eventId===id&&x.url===url}))return;
     rows.push({kind:'manual',eventId:id,event:eventFor(id,manualEvents),platform:platform,videoId:String(src.videoId||''),url:url,at:e.createdAt||'',title:''});
    });
   });
   rows.sort(function(a,b){return String(b.at||'').localeCompare(String(a.at||''))||a.eventId.localeCompare(b.eventId)});
   pending=((data[2]&&Array.isArray(data[2].candidates))?data[2].candidates:[]).filter(function(c){return c&&c.videoId&&sourceUrlSafe(c)}).map(function(c){return {platform:c.platform||'okru',videoId:c.videoId,title:c.title||'',url:sourceUrlSafe(c),at:c.firstSeenAt||c.publishedAt||'',firstSeenAt:!!c.firstSeenAt,possibleEventIds:c.possibleEventIds||[]}}).sort(function(a,b){return String(b.at||'').localeCompare(String(a.at||''))});
   loaded=true;(0,__jojoRuntime.txt)(tip,rows.length+' adicionados · '+pending.length+' descobertos');render();
  }).catch(function(err){
   (0,__jojoRuntime.txt)(meta,'⚠️ Sem resposta da Oracle: '+err.message+'. Os registros não foram alterados.');
   if(!loaded){list.replaceChildren((0,__jojoRuntime.el)('p','recentLinksNote','Abra a Oracle ou atualize esta aba para consultar os registros.'))}
  }).finally(function(){busy=false})
 }
 fold.addEventListener('toggle',function(){if(fold.open&&(0,__jojoRuntime.jojoIsAdmin)())(0,__jojoRuntime.pfFullCatalogues)().then(load).catch(e=>(0,__jojoRuntime.txt)(meta,e.message))});
 (0,__jojoRuntime.$)('recentLinksRefresh').addEventListener('click',load);
 (0,__jojoRuntime.$)('recentLinksSearch').addEventListener('input',render);
 (0,__jojoRuntime.$)('recentLinksLinked').addEventListener('click',function(){tab='linked';render()});
 (0,__jojoRuntime.$)('recentLinksPending').addEventListener('click',function(){tab='pending';render()});
 document.addEventListener('visibilitychange',function(){if((0,__jojoRuntime.pfAdminVisible)()&&fold.open)load()});
}
return {
initMonitorManual,
initFillPhotos,
initAutoMatchSync,
initLinkHealth,
initReviewPanel,
loadMonitorStatus,
initPpvAudit,
initRecentLinksAudit
};
}
