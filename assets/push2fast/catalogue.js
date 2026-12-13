import {isSelective,configureSelectiveFilter} from './selective40.js?v=20261206selective404fix1';
import {youkuSpec,youkuSource,biliSpec,biliSource,vkSource,normalizedVideo,mountVideoSelector} from './video38.js?v=2026120401';
import {addCoverStatus} from './cover-status21.js?v=2026120122';
import {multipartLabel} from './multipart1943.js?v=20116';
import {displayEventTitle,stage,eventName} from './identity1940.js?v=20116';
import {loadPartialIndex,enrichPreview,partialInfo,hasContent,contentFits,partialText} from './partial-index.js?v=20116';
import {loadManualEvents} from './legend-sync.js?v=2026120242';
// JOJO PUSH 2 FAST — catalogue
// Shared state is passed explicitly through the runtime; no globals or eval.
export function create_catalogue(__jojoRuntime){
function setYearOptions(rows){var years={};rows.forEach(function(r){if(r.year)years[r.year]=1});var values=Object.keys(years).sort(function(a,b){return Number(a)-Number(b)}), y=(0,__jojoRuntime.$)('year'),rail=(0,__jojoRuntime.$)('yearRail');y.replaceChildren(new Option('Todos os anos',''));rail.replaceChildren();var allButton=(0,__jojoRuntime.el)('button','yearPill','Todos');allButton.type='button';allButton.dataset.year='';allButton.addEventListener('click',function(){(0,__jojoRuntime.selectYear)('')});rail.append(allButton);values.forEach(function(v){y.add(new Option(v,v));var b=(0,__jojoRuntime.el)('button','yearPill',v);b.type='button';b.dataset.year=v;b.addEventListener('click',function(){(0,__jojoRuntime.selectYear)(v)});rail.append(b)});(0,__jojoRuntime.updateYearRail)()}

function updateYearRail(){var current=(0,__jojoRuntime.$)('year').value;Array.prototype.forEach.call((0,__jojoRuntime.$)('yearRail').children,function(b){var selected=b.dataset.year===current;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',selected?'true':'false')})}

function selectYear(year){(0,__jojoRuntime.$)('year').value=year;(0,__jojoRuntime.apply)();var selected=(0,__jojoRuntime.$)('yearRail').querySelector('.selected');if(selected)selected.scrollIntoView({block:'nearest',inline:'center',behavior:'smooth'})}

function jojoScheduleSuppressed(r){return !!(r&&r.provisional&&!(r.sources||[]).length&&!((__jojoRuntime.state.approvedSources||{})[r.id]||[]).length&&!(((__jojoRuntime.state.eventEdits||{})[r.id]||{}).added||[]).length&&__jojoRuntime.jojoScheduleFix.suppressedForecasts.some(x=>(x.company===(r.company||r._company)||(['wwe','nxt'].includes(x.company)&&['wwe','nxt'].includes(r.company||r._company)&&String(x.show).toLowerCase()==='nxt'))&&x.date===r.date&&x.show.toLowerCase()===String(r.show||'').toLowerCase()))}

function jojoReconcileSchedule(rows){var out=(rows||[]).slice();__jojoRuntime.jojoScheduleFix.events.forEach(function(e){var old=out.find(r=>r.id===e.id)||out.find(r=>r.company===e.company&&r.date===e.date&&r.show===e.show);if(old){var i=out.indexOf(old),sources=[...(old.sources||[]),...(e.sources||[])],seen=new Set();sources=sources.filter(function(s){var k=(s.type||'')+'|'+(s.videoId||s.url||'');if(seen.has(k))return false;seen.add(k);return true});out[i]=Object.assign({},old,e,{sources:sources});}else out.push(Object.assign({},e));});return out}

async function jojoFetchSchedule(){const get=async path=>{try{let r=await fetch(path,{cache:'no-store'});return r.ok?await r.json():null}catch{return null}};let [d,seed]=await Promise.all([get('https://jojomds11.github.io/wrestling-chronology-feed/config/schedule_exceptions.json'),get('https://jojomds11.github.io/wrestling-chronology-feed/config/stardom_confirmed.json')]);if(d&&Array.isArray(d.events)&&Array.isArray(d.suppressedForecasts))__jojoRuntime.jojoScheduleFix=d;if(Array.isArray(seed?.events)){let events=__jojoRuntime.jojoScheduleFix.events;for(let e of seed.events){if(e.company==='stardom'&&!events.some(r=>r.id===e.id))events.push(e)}}}

async function jojoFetchCentralEvents(){
 try{
  const response=await fetch('https://jojovendas.vercel.app/api/library/events/catalog',{cache:'no-store'});
  if(!response.ok)return;const data=await response.json();if(!Array.isArray(data.events))return;
  for(const e of data.events){
   const id=String(e.event_id||''),date=String(e.event_date||'').slice(0,10),company=String(e.company||'').toLowerCase(),title=String(e.title||'').trim();
   if(!id||!title||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!__jojoRuntime.codes.includes(company))continue;
   const row={id,company,date,year:Number(date.slice(0,4)),title,show:e.show_name||'PPV',event_starts_at:e.event_starts_at||null,poster:e.poster_url||'',official_url:e.official_url||'',status:e.source_status==='video_available'?'video_found_unvalidated':(e.source_status||'reference'),provisional:false,sources:[]};
   const old=__jojoRuntime.state.updates.find(x=>String(x.id||'')===id);
   if(old){const status=(e.source_status==='video_available'&&(old.sources||[]).length)?'video_available':row.status;Object.assign(old,row,{status,poster:row.poster||old.poster||old.thumbnail||'',sources:old.sources||[]});}
   else __jojoRuntime.state.updates.push(row);
  }
 }catch(e){console.warn('[JOJO central events] API indisponível:',e.message);}
}
function fetchUpdates(){__jojoRuntime.state.jl182UpdatesFresh=false;return (0,__jojoRuntime.jojoFetchSchedule)().then(()=>fetch('./updates.json?t='+Date.now(),{cache:'no-store'}).then(function(r){if(!r.ok)throw Error('Sem arquivo de atualizações');return r.json()}).then(function(p){__jojoRuntime.state.jl182UpdatesFresh=Array.isArray(p.events);__jojoRuntime.state.updates=Array.isArray(p.events)?p.events.filter(function(x){return __jojoRuntime.codes.indexOf(x.company)>=0&&/^\d{4}-\d{2}-\d{2}$/.test(x.date||'')}):[]}).catch(function(){if(!Array.isArray(__jojoRuntime.state.updates))__jojoRuntime.state.updates=[]})).then(async()=>{__jojoRuntime.state.updates=(0,__jojoRuntime.jojoReconcileSchedule)(__jojoRuntime.state.updates);(0,__jojoRuntime.jojo12ConfirmNxt)(__jojoRuntime.state.updates);(0,__jojoRuntime.jojoSeedAgenda)();await jojoFetchCentralEvents()})}

function jojo12ConfirmNxt(rows){
 var date='2026-11-24',url='https://www.wwe.com/shows/wwenxt/2026-11-24';
 var matches=rows.filter(r=>['wwe','nxt'].includes(r.company)&&r.date===date&&!(0,__jojoRuntime.isPpv)(r)&&(0,__jojoRuntime.weeklyBucket)(r).split('|').pop()==='nxt');
 if(matches.length){matches.forEach(r=>{r.provisional=false;r.official_url=r.official_url||url;r.description=/previsão semanal|data futura/i.test(r.description||'')?'Episódio exibido em 24/11/2026.':r.description||'Episódio exibido em 24/11/2026.';r._jojoConfirmedNxt=true;});return;}
 rows.push({id:'auto:wwe:2026-11-24:nxt',company:'wwe',date:date,year:2026,show:'NXT',title:'WWE NXT — 24/11/2026',official_url:url,description:'Episódio exibido em 24/11/2026.',provisional:false,_jojoConfirmedNxt:true,sources:[]});
}

function isPpv(r){return /^(PPV|PLE|Weekly PPV|Premium Live Event)$/i.test(String(r.show||'').trim())}

function mergeUpdates(code,rows){var all=rows.filter(r=>!(0,__jojoRuntime.jojoScheduleSuppressed)(r)).map(function(r){return Object.assign({},r,{sources:(r.sources||[]).map(function(s){return Object.assign({},s)})})}),seen={};
 function sourceKey(s){return (s.type||'')+'|'+(s.videoId||s.url||'')}
 var byDate=new Map();all.forEach(function(r){seen[(r.date||'')+'|'+(0,__jojoRuntime.clean)(r.title)]=r; if(r.id)seen['id:'+r.id]=r;let bucket=byDate.get(r.date)||[];bucket.push(r);byDate.set(r.date,bucket)});
 __jojoRuntime.state.updates.forEach(function(update){if((0,__jojoRuntime.jojoScheduleSuppressed)(update))return;
   var isNxt=code==='nxt'&&update.company==='wwe'&&/\bnxt\b/i.test((update.show||'')+' '+(update.title||''));
   var isNxtForWwe=code==='wwe'&&update.company==='nxt'&&update._jojoConfirmedNxt===true;
   if(update.company!==code&&!isNxt&&!isNxtForWwe)return;
   var r=(isNxt||isNxtForWwe)?Object.assign({},update,{company:code,_company:code}):update;
   var k=r.date+'|'+(0,__jojoRuntime.clean)(r.title),existing=seen['id:'+r.id]||seen[k];
  if(!existing){var matches=(byDate.get(r.date)||[]).filter(function(x){return x.date===r.date&&(!stage(x.title)||!stage(r.title)||stage(x.title)===stage(r.title))&&((!(/torneio|turn[eê]|ppv|ple/i.test(String(r.show)))||eventName(x.title)===eventName(r.title))&&(x.show===r.show)||((r.provisional||(r._jojoConfirmedNxt&&!(0,__jojoRuntime.isPpv)(x)&&!(0,__jojoRuntime.isPpv)(r)))&&(0,__jojoRuntime.weeklyBucket)(x).split('|').pop()===(0,__jojoRuntime.weeklyBucket)(r).split('|').pop()))});if(matches.length===1)existing=matches[0]}
  if(existing){var known=new Set((existing.sources||[]).map(sourceKey));(r.sources||[]).forEach(function(src){if(!known.has(sourceKey(src))&&(existing.sources||[]).length<3){existing.sources=(existing.sources||[]).concat([src]);known.add(sourceKey(src))}});if((existing.sources||[]).length)existing.scheduled=false;if(r.title&&/grand slam|blood & guts|thanksgiving|especial dynamite & collision/i.test(r.title))existing.title=r.title;if(r.provisional===false&&r.official_url){existing.provisional=false;existing.official_url=r.official_url;if(r._jojoConfirmedNxt&&(!existing.description||/previsão semanal|data futura/i.test(existing.description)))existing.description=r.description;}if(!existing.thumbnail&&(r.thumbnail||r.poster))existing.thumbnail=r.thumbnail||r.poster;if(!existing.poster&&r.poster)existing.poster=r.poster;existing._needle=(0,__jojoRuntime.clean)([existing.title,existing.show,existing.description,existing.date].join(' '));return}
  var available=Array.isArray(r.sources)&&r.sources.length>0;
  var o=Object.assign({},r,{_company:code,show:r.show||'PPV',sources:available?r.sources:[],year:Number(r.date.slice(0,4)),scheduled:!available});
  o._needle=(0,__jojoRuntime.clean)([o.title,o.show,o.date].join(' '));all.push(o);seen[k]=o;let bucket=byDate.get(o.date)||[];bucket.push(o);byDate.set(o.date,bucket)
 });
 var combinedEvents=__jojoRuntime.state.updates.filter(function(e){return e.company===code&&Array.isArray(e.merge_event_ids)&&e.merge_event_ids.length});
 combinedEvents.forEach(function(master){
   var ids=new Set([String(master.id),...master.merge_event_ids.map(String)]);
   var members=all.filter(function(r){return ids.has(String(r.id))});
   if(!members.length)return;
   var base=members.find(function(r){return String(r.id)===String(master.id)})||Object.assign({},master);
   var sources=[],sourceSeen=new Set();
   members.forEach(function(r){(r.sources||[]).forEach(function(src){var key=sourceKey(src);if(!sourceSeen.has(key)){sourceSeen.add(key);sources.push(src)}})});
   base=Object.assign({},base,master,{_company:code,sources:sources,scheduled:!sources.length});
   base._needle=(0,__jojoRuntime.clean)([base.title,base.show,base.description,base.date].join(' '));
   all=all.filter(function(r){return !ids.has(String(r.id))});
   all.push(base);
 });
 return all}

function mergeManualPpvs(code,rows){
 var all=rows.slice(),seen=new Map();
 all.forEach(function(r){seen.set((r._company||r.company)+'|'+r.date+'|'+(0,__jojoRuntime.clean)(r.title),r)});
 Object.keys(__jojoRuntime.state.manualPpvs||{}).forEach(function(id){var r=__jojoRuntime.state.manualPpvs[id];if(!r||__jojoRuntime.codes.indexOf(r.company)<0||r.company!==code||!/^\d{4}-\d{2}-\d{2}$/.test(r.date||''))return;
  var k=r.company+'|'+r.date+'|'+(0,__jojoRuntime.clean)(r.title),existing=seen.get(k);
  if(existing){var keys=new Set((existing.sources||[]).map(__jojoRuntime.editSourceKey));(r.sources||[]).forEach(function(src){var sk=(0,__jojoRuntime.editSourceKey)(src);if(sk&&!keys.has(sk)){existing.sources.push(Object.assign({},src));keys.add(sk)}});existing.scheduled=!(existing.sources||[]).length;return}
  var newRow=Object.assign({},r,{_company:code,year:Number(r.date.slice(0,4)),show:r.show||'PPV',sources:(r.sources||[]).map(function(src){return Object.assign({},src)}),scheduled:!(r.sources||[]).length});
  newRow._needle=(0,__jojoRuntime.clean)([newRow.title,newRow.date,newRow.show].join(' '));all.push(newRow);seen.set(k,newRow)
 });return all;
}

function localISODate(offset){var d=new Date(),day=d.getFullYear()+'-'+d.getMonth()+'-'+d.getDate();if(day!==__jojoRuntime.pfLocalDay){__jojoRuntime.pfLocalDates.clear();__jojoRuntime.pfLocalDay=day}if(__jojoRuntime.pfLocalDates.has(offset))return __jojoRuntime.pfLocalDates.get(offset);d.setHours(12,0,0,0);d.setDate(d.getDate()+offset);let value=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');__jojoRuntime.pfLocalDates.set(offset,value);return value}

function weeklyBucket(r){var title=(0,__jojoRuntime.clean)(String(r.show||'')+' '+String(r.title||'')),company=r._company||r.company||'';var explicit=(0,__jojoRuntime.clean)(r.show).trim();if(['dynamite','collision'].includes(explicit))return company+'|'+explicit;
 if(/\bsmack\s*down\b/.test(title))return company+'|smackdown';
 if(/\braw\b/.test(title))return company+'|raw';
 if(/\bnxt\b/.test(title))return company+'|nxt';
 if(/\bdynamite\b/.test(title))return company+'|dynamite';
 if(/\bcollision\b/.test(title))return company+'|collision';
 if(/\bxplosion\b/.test(title))return company+'|xplosion';
 if(/\bimpact\b/.test(title))return company+'|impact';
 if(/\bhonorclub\b|\broh\b/.test(title))return company+'|honorclub';
 return company+'|'+(0,__jojoRuntime.clean)(r.show||r.title||'semanal').slice(0,35);
}

function nextWeeklyByShow(){var today=(0,__jojoRuntime.localISODate)(0),last=(0,__jojoRuntime.localISODate)(7),out={};
 (__jojoRuntime.state.rows||[]).forEach(function(r){if(!r.scheduled||(0,__jojoRuntime.isPpv)(r)||r.date<today||r.date>last)return;var key=(0,__jojoRuntime.weeklyBucket)(r);if(!out[key]||r.date<out[key])out[key]=r.date});return out;
}

function scheduledVisible(r,search,includeUpcoming){
 var today=(0,__jojoRuntime.localISODate)(0),date=String(r&&r.date||'');
 // Na grade da Biblioteca, só listar um show quando sua data já chegou.
 // A agenda separada de "Próximos eventos" pode continuar exibindo eventos futuros.
 if(!includeUpcoming&&/^\\d{4}-\\d{2}-\\d{2}$/.test(date)&&date>today)return false;
 if(isSelective(r._company))return true;if(['lucha','stardom'].includes(r._company))return true;if((0,__jojoRuntime.jojoScheduleSuppressed)(r))return false;if(!r.scheduled||partialInfo(__jojoRuntime,r)?.count)return true;
 var label=(0,__jojoRuntime.clean)((r.show||'')+' '+(r.title||''));
 if((0,__jojoRuntime.isPpv)(r))return r.date<=today||r.date.slice(0,7)===today.slice(0,7);
 if(r.date>today)return includeUpcoming&&r.date<=(0,__jojoRuntime.localISODate)(7)&&r.date===((__jojoRuntime.state.nextWeekly||{})[(0,__jojoRuntime.weeklyBucket)(r)]||'');
 if(search||(0,__jojoRuntime.$)('year').value||(0,__jojoRuntime.$)('showFilter').value)return true;
 // Não ocultar programas já exibidos, ainda sem vídeo, inclusive o histórico do semestre.
 if(r.date>=(0,__jojoRuntime.localISODate)(-155)&&/\\b(raw|smackdown|nxt)\\b/.test(label))return true;
 return r.date>=(0,__jojoRuntime.localISODate)(/xplosion/.test(label)?-65:-21);
}

function renderUpcoming(){var node=(0,__jojoRuntime.$)('upcomingPanel'),box=(0,__jojoRuntime.$)('upcomingCards');box.replaceChildren();
 var today=(0,__jojoRuntime.jojoLiveDate)(0),future=(0,__jojoRuntime.jojoLiveDate)(30),week=(0,__jojoRuntime.localISODate)(7),rows=__jojoRuntime.state.rows.filter(function(r){return r.date>=today && (r.scheduled||r.date>today) &&
  (__jojoRuntime.state.company==='all'||r._company===__jojoRuntime.state.company)&&(!(0,__jojoRuntime.$)('ppvOnly').checked||(0,__jojoRuntime.isPpv)(r)) &&
  (((0,__jojoRuntime.isPpv)(r)&&r.date<=future) ||
   (!(0,__jojoRuntime.isPpv)(r)&&r.date>=today&&r.date<=week&&(0,__jojoRuntime.scheduledVisible)(r,false,true)))});
 rows.sort(function(a,b){return (0,__jojoRuntime.chronology)(a,b)});rows=(0,__jojoRuntime.jl17DedupUpcoming)(rows).slice(0,12);
 node.hidden=!rows.length;rows.forEach(function(r){var b=(0,__jojoRuntime.el)('button','upcomingCard');b.type='button';
 var image=(0,__jojoRuntime.el)('img','thumb');image.alt='';image.loading='lazy';(0,__jojoRuntime.jl17UpcomingArt)(image,r);b.append(image,(0,__jojoRuntime.el)('strong','',r.title));var start=r.event_starts_at?new Date(r.event_starts_at):null,time=start&&!Number.isNaN(start.getTime())?new Intl.DateTimeFormat('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'}).format(start)+' BRT · ':'';var state=r.provisional?'Previsão semanal':(r.status==='video_found_unvalidated'?'Vídeo encontrado · não validado':(r.status==='video_available'||(r.sources||[]).length?'Vídeo reproduzível/cadastrado':(r.event_type==='special'||(0,__jojoRuntime.isPpv)(r)?'Evento especial · Aguardando vídeo':'Programação publicada · Aguardando vídeo')));b.append((0,__jojoRuntime.el)('small','',time+(0,__jojoRuntime.cardDateBR)(r.date)+' · '+__jojoRuntime.names[r._company]+' · '+state));b.addEventListener('click',function(){(0,__jojoRuntime.stOpenRow)(r)});box.append(b)});
}

function fetchCompany(code){if(__jojoRuntime.state.cache[code])return Promise.resolve(__jojoRuntime.state.cache[code]);if(__jojoRuntime.pfCatalogueJobs.has(code))return __jojoRuntime.pfCatalogueJobs.get(code);if(!__jojoRuntime.codes.includes(code))return Promise.reject(Error('Catálogo desconhecido'));if(isSelective(code))return Promise.resolve([]);if(code==='lucha'){__jojoRuntime.state.cache[code]=__jojoRuntime.jl16Catalogue.map(r=>Object.assign({},r,{_company:code,sources:[]}));return Promise.resolve(__jojoRuntime.state.cache[code]);}let job=(0,__jojoRuntime.pfLimited)(()=>(0,__jojoRuntime.pfReadJson)('./'+code+'.json',{timeout:120000})).then(x=>{if(!Array.isArray(x.catalogue?.episodes))throw Error('Arquivo de catálogo incompatível');__jojoRuntime.state.cache[code]=x.catalogue.episodes.map(r=>{r._company=code;return r});return __jojoRuntime.state.cache[code]}).finally(()=>__jojoRuntime.pfCatalogueJobs.delete(code));__jojoRuntime.pfCatalogueJobs.set(code,job);return job}

function showBucket(r){let key=[r._company,r.company,r.show,r.title,r.season].join('|'),hit=__jojoRuntime.pfShowCache.get(r);if(hit&&hit.key===key)return hit.value;let value=(0,__jojoRuntime.pfShowBucketRaw)(r);__jojoRuntime.pfShowCache.set(r,{key,value});return value}

function pfShowBucketRaw(r){
 if(r._company==='lucha'||r.company==='lucha')return 'Season '+r.season;
 if(r._company==='cmll'||r.company==='cmll')return r.show||'Outros / Especiais';
 if(r._company==='stardom'||r.company==='stardom')return /^(PPV|PLE)$/i.test(r.show||'')?'PPVs / PLEs':r.show||'Outros / Especiais';
 var n=(0,__jojoRuntime.clean)([r.show,r.title].join(' '));
 if((0,__jojoRuntime.isPpv)(r))return 'PPVs / PLEs';
 if(/^collision$/i.test(r.show||''))return 'Collision';if(/^dynamite$/i.test(r.show||''))return 'Dynamite';
 if(/smack[ -]?down/.test(n))return 'SmackDown';
 if(/\bnxt\b/.test(n))return 'NXT';
 if(/\braw\b/.test(n))return 'RAW';
 if(/main event/.test(n))return 'Main Event';
 if(/dynamite/.test(n))return 'Dynamite';
 if(/collision/.test(n))return 'Collision';
 if(/rampage/.test(n))return 'Rampage';
 if(/honorclub|ring of honor|\broh tv\b/.test(n))return 'HonorClub / ROH TV';
 if(/\bxplosion\b/.test(n))return 'Xplosion';
 if(/\bimpact\b/.test(n))return 'Impact';
 return 'Outros / Especiais';
}

function updateShowFilter(){
 var wrap=(0,__jojoRuntime.$)('showFilterWrap'),sel=(0,__jojoRuntime.$)('showFilter'),code=__jojoRuntime.state.company;
 wrap.hidden=!(code==='wwe'||code==='aew'||code==='lucha');sel.replaceChildren(new Option(code==='lucha'?'Todas as temporadas':'Todas as brands',''));
 if(code==='lucha'){[1,2,3,4].forEach(n=>sel.add(new Option('Season '+n,'Season '+n)));sel.value='';return;}
 if(wrap.hidden){sel.value='';return}
 var counts={};__jojoRuntime.state.rows.forEach(function(r){var k=(0,__jojoRuntime.showBucket)(r);counts[k]=(counts[k]||0)+1});
 var order=code==='wwe'?['RAW','SmackDown','NXT','Main Event','PPVs / PLEs','Outros / Especiais']:['Dynamite','Collision','Rampage','PPVs / PLEs','Outros / Especiais'];
 order.forEach(function(k){if(counts[k])sel.add(new Option(k+' ('+counts[k]+')',k))});sel.value='';
}

function jlVideoKey(code){return (0,__jojoRuntime.jojoPrivateKey)('jl_video_only_v2')}

function jlVideoOnly(code){if(!code)return false;var k=(0,__jojoRuntime.jlVideoKey)(code);try{var saved=localStorage.getItem(k);if(saved!==null)return saved==='1'}catch(e){}return __jojoRuntime.jlVideoPrefs[k]??(code!=='other'&&!isSelective(code))}

function jlHasVideo(r){return Array.isArray(r.sources)&&r.sources.some(function(s){if(!s||typeof s!=='object')return false;var id=String(s.videoId||'');if(s.type==='okru'&&/^\d+$/.test(id))return true;if(s.type==='youku'&&youkuSource(s))return true;if(s.type==='bilibili'&&(/^\d{8,20}$/.test(id)||biliSource(s)))return true;if(s.type==='youtube'&&/^[A-Za-z0-9_-]{11}$/.test(id))return true;if(s.type==='dailymotion'&&/^[A-Za-z0-9]+$/.test(id))return true;return [s.url].concat(Array.isArray(s.urls)?s.urls:[]).some(function(u){return typeof u==='string'&&/^https?:\/\//i.test(u)&&!!(0,__jojoRuntime.https)(u)})})}

function jlSyncVideoOnly(){var b=(0,__jojoRuntime.$)('jlVideoOnly'),active=(0,__jojoRuntime.jlVideoOnly)(__jojoRuntime.state.company);b.setAttribute('aria-pressed',String(active));(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jlVideoOnlyState'),active?'Ativado':'Desativado')}

function jlToggleVideoOnly(){if(!__jojoRuntime.state.company||(0,__jojoRuntime.$)('jlVideoOnly').disabled)return;var k=(0,__jojoRuntime.jlVideoKey)(__jojoRuntime.state.company),active=!(0,__jojoRuntime.jlVideoOnly)(__jojoRuntime.state.company);__jojoRuntime.jlVideoPrefs[k]=active;try{localStorage.setItem(k,active?'1':'0')}catch(e){}(0,__jojoRuntime.apply)()}

async function pick(code,preview=false){let gen=++__jojoRuntime.pfPickGeneration;try{if(__jojoRuntime.pfBootReady)await __jojoRuntime.pfBootReady;try{await loadManualEvents(__jojoRuntime)}catch(e){console.warn('Eventos manuais 1928 indisponíveis',e.message)}if(gen!==__jojoRuntime.pfPickGeneration)return;let isPreview=preview&&code==='all';if((0,__jojoRuntime.$)('jl16Coverage'))(0,__jojoRuntime.$)('jl16Coverage').hidden=true;__jojoRuntime.state.company=code;configureSelectiveFilter(__jojoRuntime,code==='other');__jojoRuntime.pfPreview=isPreview;(0,__jojoRuntime.$)('jlVideoOnly').disabled=true;(0,__jojoRuntime.jlSyncVideoOnly)();__jojoRuntime.jlVideoHidden=0;__jojoRuntime.state.rows=[];__jojoRuntime.state.filtered=[];__jojoRuntime.state.queue=[];__jojoRuntime.state.limit=80;if(!isPreview)(0,__jojoRuntime.saveCompany)(code);Array.prototype.forEach.call(__jojoRuntime.$companies.children,c=>{c.classList.toggle('active',c.dataset.company===code);c.setAttribute('aria-pressed',String(c.dataset.company===code))});__jojoRuntime.$results.replaceChildren((0,__jojoRuntime.el)('div','empty','Carregando '+__jojoRuntime.names[code]+'…'));(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('count'),'Carregando…');(0,__jojoRuntime.status)('Buscando '+__jojoRuntime.names[code]+' no seu GitHub…');let rows;if(code==='other'){rows=__jojoRuntime.codes.filter(isSelective).flatMap(c=>mergeManualPpvs(c,[]));}else if(isPreview){try{let index=await (0,__jojoRuntime.pfLoadHomeIndex)();rows=__jojoRuntime.codes.flatMap(c=>(0,__jojoRuntime.mergeManualPpvs)(c,(0,__jojoRuntime.mergeUpdates)(c,c==='lucha'?__jojoRuntime.jl16Catalogue.map(r=>({...r,_company:c,sources:[]})):index[c].map(r=>({...r,_company:c})))))}catch(e){if(gen!==__jojoRuntime.pfPickGeneration)return;return (0,__jojoRuntime.pick)('all',false)}}else if(code==='all'){let sets=await (0,__jojoRuntime.pfFullCatalogues)();rows=sets.flatMap((r,i)=>(0,__jojoRuntime.mergeManualPpvs)(__jojoRuntime.codes[i],(0,__jojoRuntime.mergeUpdates)(__jojoRuntime.codes[i],r)))}else rows=(0,__jojoRuntime.mergeManualPpvs)(code,(0,__jojoRuntime.mergeUpdates)(code,await (0,__jojoRuntime.fetchCompany)(code)));await loadPartialIndex(__jojoRuntime);if(isPreview)await enrichPreview(__jojoRuntime,rows);
 try{
  const hiddenResponse=await fetch('https://jojovendas.vercel.app/api/library/catalog/hidden-events',{cache:'no-store'});
  if(hiddenResponse.ok){
   const hiddenData=await hiddenResponse.json(),hiddenKeys=new Set((hiddenData.events||[]).map(item=>String(item.event_key||'')));
   rows=rows.filter(item=>!hiddenKeys.has(String((0,__jojoRuntime.watchId)(item))));
  }
 }catch(error){console.warn('[JOJO Library] Não foi possível consultar a lista de shows excluídos:',error.message)}
 if(gen!==__jojoRuntime.pfPickGeneration)return;__jojoRuntime.state.rows=rows;rows.forEach(__jojoRuntime.applyEventEditRow);rows.forEach(r=>{if(!r._needle)r._needle=(0,__jojoRuntime.clean)([r.title,r.show,r.description,r.date].join(' '))});if(code==='all'){__jojoRuntime.stAllRows=rows;__jojoRuntime.pfFullHome=!isPreview;}(0,__jojoRuntime.setYearOptions)(rows);(0,__jojoRuntime.$)('year').value='';(0,__jojoRuntime.$)('search').value='';(0,__jojoRuntime.updateShowFilter)();(0,__jojoRuntime.$)('jlVideoOnly').disabled=false;(0,__jojoRuntime.apply)();(0,__jojoRuntime.status)(__jojoRuntime.names[code]+': '+rows.length.toLocaleString('pt-BR')+(isPreview?' eventos na prévia rápida. Biblioteca completa disponível.':' eventos carregados.'));return rows}catch(err){if(gen!==__jojoRuntime.pfPickGeneration)return;__jojoRuntime.$results.replaceChildren((0,__jojoRuntime.el)('div','empty','Não foi possível carregar os eventos. '+err.message));(0,__jojoRuntime.status)('Falha no catálogo. Verifique se os arquivos JSON estão no GitHub Pages.');(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('count'),'Erro de carregamento');if(__jojoRuntime.stView==='home'){(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('stHeroDescription'),'Não foi possível carregar o catálogo.');(0,__jojoRuntime.$)('stRails').replaceChildren((0,__jojoRuntime.el)('p','empty','Catálogo indisponível.'));let retry=(0,__jojoRuntime.el)('button','act','Tentar novamente');retry.onclick=()=>(0,__jojoRuntime.pfHome)();(0,__jojoRuntime.$)('stRails').append(retry)}}}

function chronology(a,b){var x=String(a.date||''),y=String(b.date||'');return x.localeCompare(y)||String(a._company||'').localeCompare(String(b._company||''))||String(a.title||'').localeCompare(String(b.title||''))}

let jc1916Search={token:null,term:'',ids:new Set(),state:'',timer:null,at:0};
function jc1916CardIds(term){
 const token=__jojoRuntime.jojoMemberSession?.token, status=__jojoRuntime.$('jc1916SearchStatus');
 if(!term||term.length<2||!token){clearTimeout(jc1916Search.timer);jc1916Search={token,term,ids:new Set(),state:'',at:0};if(status)status.textContent='';return jc1916Search.ids;}
 const q=jc1916Search;
 if(q.token===token&&q.term===term&&(q.state==='loading'||Date.now()-q.at<60000)){if(status)status.textContent=q.state==='loading'?'Buscando também nos cards…':q.state;return q.ids;}
 clearTimeout(q.timer);const next={token,term,ids:new Set(),state:'loading',at:0};jc1916Search=next;if(status)status.textContent='Buscando também nos cards…';
 next.timer=setTimeout(async()=>{try{const data=await __jojoRuntime.jcCall('critic_card_search',{query:term.slice(0,100)});if(jc1916Search!==next||__jojoRuntime.jojoMemberSession?.token!==token)return;next.ids=new Set(data.ids||[]);next.state=next.ids.size+' eventos encontrados nos cards'+(data.truncated?' · busca limitada, refine o nome':'');}catch{if(jc1916Search!==next)return;next.state='Busca nos cards indisponível · resultados por título mantidos.';}next.at=Date.now();if(jc1916Search===next&&__jojoRuntime.clean(__jojoRuntime.$('search').value.trim())===term&&__jojoRuntime.stView==='library')apply();},300);
 return next.ids;
}
function apply(){if(!__jojoRuntime.state.company)return;__jojoRuntime.state.nextWeekly=(0,__jojoRuntime.nextWeeklyByShow)();if(__jojoRuntime.stView==='home'&&__jojoRuntime.pfPreview){(0,__jojoRuntime.stRenderHome)();(0,__jojoRuntime.renderUpcoming)();return;}var term=(0,__jojoRuntime.clean)((0,__jojoRuntime.$)('search').value.trim()),year=(0,__jojoRuntime.$)('year').value,cardIds=jc1916CardIds(term),promotion=__jojoRuntime.state.company==='other'&&__jojoRuntime.$('selective40Company')?.value;(0,__jojoRuntime.jlSyncVideoOnly)();var matches=__jojoRuntime.state.rows.filter(function(r){return !r._hidden&&(!promotion||promotion===r._company)&&(0,__jojoRuntime.scheduledVisible)(r,!!term)&&(!year||String(r.year)===year)&&(!(0,__jojoRuntime.$)('showFilter').value||(0,__jojoRuntime.showBucket)(r)===(0,__jojoRuntime.$)('showFilter').value)&&(!(0,__jojoRuntime.$)('ppvOnly').checked||(0,__jojoRuntime.isPpv)(r))&&contentFits(__jojoRuntime,r,document.getElementById('jlContentType')?.value||'all')&&(!term||r._needle.indexOf(term)>=0||cardIds.has(__jojoRuntime.watchId(r)))});__jojoRuntime.state.filtered=(0,__jojoRuntime.jlVideoOnly)(__jojoRuntime.state.company)?matches.filter(r=>hasContent(__jojoRuntime,r)):matches.slice();__jojoRuntime.jlVideoHidden=matches.length-__jojoRuntime.state.filtered.length;__jojoRuntime.state.queue=__jojoRuntime.state.filtered.slice().sort(__jojoRuntime.chronology);let pref=__jojoRuntime.jojoPrefs.priority,old=(0,__jojoRuntime.$)('order').value==='old',rank=new Map();if(pref)for(let r of __jojoRuntime.state.filtered)rank.set(r,(0,__jojoRuntime.jojoFavoriteRank)(r));__jojoRuntime.state.filtered.sort(function(a,b){let fav=pref&&__jojoRuntime.state.company!=='other'?rank.get(b)-rank.get(a):0;return fav||(old?(0,__jojoRuntime.chronology)(a,b):-(0,__jojoRuntime.chronology)(a,b))});__jojoRuntime.state.limit=24;__jojoRuntime.stPage=1;(0,__jojoRuntime.updateYearRail)();(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('timelineLabel'),year?'Ano '+year+' · '+__jojoRuntime.names[__jojoRuntime.state.company]:'Linha do tempo completa · '+__jojoRuntime.names[__jojoRuntime.state.company]);(0,__jojoRuntime.render)();(0,__jojoRuntime.renderUpcoming)();(0,__jojoRuntime.jl16DrawCoverage)()}

function sourceName(s){if(s.type==='archive')return 'Internet Archive'+(s.height?' · '+s.height+'p':'');if(s.type==='youtube')return 'YouTube';if(s.type==='okru')return 'OK.ru';if(s.type==='vk'||s.type==='vkvideo'||vkSource(s))return 'VK Video';if(s.type==='youku')return 'Youku';if(s.type==='bilibili')return 'Bilibili';if(s.type==='dailymotion')return 'Dailymotion';return s.label||s.type||'Fonte'}

function eventImage(r){
 var edit=(__jojoRuntime.state.eventEdits||{})[r.id]||{};var candidates=[edit.thumbnailUrl,r.thumbnail,r.poster,((__jojoRuntime.state.thumbByEvent||{})[r.id]||'')];
 (r.sources||[]).forEach(function(src){var fresh=(__jojoRuntime.state.thumbByVideo||{})[String(src.type||'okru')+':'+String(src.videoId||'')];if(fresh)candidates.push(fresh);if(src.thumbnail)candidates.push(src.thumbnail);if(src.thumbnailUrl)candidates.push(src.thumbnailUrl)});
 (r.sources||[]).forEach(function(src){if(src.type==='archive'){
   var id=(0,__jojoRuntime.archiveId)(src.url||'');if(id)candidates.push('https://archive.org/services/img/'+encodeURIComponent(id));
 }});
 var mirrors=__jojoRuntime.state.thumbMirrors||{};candidates=candidates.filter(function(x){return typeof x==='string'&&x.trim()}).flatMap(function(x){var mirror=mirrors[x.trim()];return mirror?[mirror,x]:[x]});
 return candidates.filter(function(x){return typeof x==='string'&&x.trim()&&/^https:\/\//i.test(x)&&!!(0,__jojoRuntime.https)(x)});
}

function cardDateBR(iso){var m=String(iso||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?m[3]+'/'+m[2]+'/'+m[1]:iso}

function render(){__jojoRuntime.stPage=Math.max(1,Math.min(__jojoRuntime.stPage,Math.ceil(__jojoRuntime.state.filtered.length/__jojoRuntime.state.limit)||1));var rows=__jojoRuntime.state.filtered.slice((__jojoRuntime.stPage-1)*__jojoRuntime.state.limit,__jojoRuntime.stPage*__jojoRuntime.state.limit),frag=document.createDocumentFragment();rows.forEach(function(r){var card=(0,__jojoRuntime.el)('button','event');card.type='button';card.setAttribute('aria-label','Abrir '+r.title);var img=(0,__jojoRuntime.el)('img','thumb');img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';var link=(0,__jojoRuntime.eventImage)(r);(0,__jojoRuntime.jojoSetPoster)(img,link,r.title,r._company);card.append(img);var bd=(0,__jojoRuntime.el)('div','eventBody');bd.append((0,__jojoRuntime.el)('div','eventMeta',[(0,__jojoRuntime.cardDateBR)(r.date),__jojoRuntime.names[r._company],r.show].filter(Boolean).join(' · ')));bd.append((0,__jojoRuntime.el)('div','eventTitle',displayEventTitle(r)||'Evento sem título'));var ss=r.sources||[];bd.append((0,__jojoRuntime.el)('div','eventTypes',r.status==='video_found_unvalidated'?'🟡 Vídeo encontrado · Não validado':r.scheduled?(r.provisional?'📅 Previsão semanal · Sem vídeo':r.date<(0,__jojoRuntime.jojoLiveDate)(0)?'📅 Já exibido · Aguardando vídeo':'📅 Programação publicada · Aguardando vídeo'):(ss.length?ss.map(__jojoRuntime.sourceName).filter(function(v,i,a){return a.indexOf(v)===i}).slice(0,2).join(' · '):'Aguardando vídeo')));
 var partsLabel=multipartLabel(ss);if(partsLabel)bd.append((0,__jojoRuntime.el)('div','eventTypes',partsLabel));
 var partial=partialText(__jojoRuntime,r);addCoverStatus(__jojoRuntime,card,img,r,!!partial);if(partial){if(!__jojoRuntime.jlHasVideo(r))bd.lastElementChild.textContent=partial;else bd.append((0,__jojoRuntime.el)('div','st-pending-tag',partial));}
 var hintCount=(__jojoRuntime.state.autoMatchHints||{})[r.id]||0;
 if(hintCount&&(!ss.length||r.scheduled)){
  var hint=(0,__jojoRuntime.el)('div','eventTypes','🎬 '+hintCount+' possível(is) vídeo(s) no AutoMatch · revisão pendente');
  hint.style.color='#caa6ff';bd.append(hint);
 }
 (0,__jojoRuntime.jcRatingBadge)(bd,r);card.append(bd);card.addEventListener('click',function(){(0,__jojoRuntime.open)(r)});var wrap=(0,__jojoRuntime.el)('div','jojoCardWrap');wrap.append(card);var save=(0,__jojoRuntime.el)('button','st-tile-save',(0,__jojoRuntime.stSaved)(r)?'✓':'+');save.type='button';save.setAttribute('aria-label','Alternar minha lista');save.onclick=()=>{(0,__jojoRuntime.stToggleSave)(r);save.textContent=(0,__jojoRuntime.stSaved)(r)?'✓':'+'};wrap.append(save);if((0,__jojoRuntime.jojoIsAdmin)()){var pencil=(0,__jojoRuntime.el)('button','jojoCardEdit1944','✎');pencil.type='button';pencil.title='Editar nome, data, capa e fontes';pencil.setAttribute('aria-label',pencil.title);pencil.onclick=()=>{if((0,__jojoRuntime.jojoIsAdmin)())(0,__jojoRuntime.openEventEditor)(r)};wrap.append(pencil);var magic=(0,__jojoRuntime.el)('button','jojoCardMagic','🪄 Buscar capa');magic.type='button';magic.hidden=img.dataset.jojoFallback!=='1';magic.onclick=function(){if(!(0,__jojoRuntime.jojoIsAdmin)())return;(0,__jojoRuntime.openEventEditor)(r);(0,__jojoRuntime.jojoMagicCover)(true)};img.addEventListener('jojo-poster-state',()=>{magic.hidden=img.dataset.jojoFallback!=='1'});wrap.append(magic)}frag.append(wrap)});__jojoRuntime.$results.replaceChildren(frag);(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('count'),__jojoRuntime.state.filtered.length.toLocaleString('pt-BR')+' resultados · '+rows.length.toLocaleString('pt-BR')+' exibidos'+((0,__jojoRuntime.jlVideoOnly)(__jojoRuntime.state.company)?' · '+__jojoRuntime.jlVideoHidden.toLocaleString('pt-BR')+' sem vídeo ocultados':''));(0,__jojoRuntime.$)('more').style.display='none';(0,__jojoRuntime.stRenderPager)();(0,__jojoRuntime.stRefreshViews)();if(!__jojoRuntime.state.filtered.length)__jojoRuntime.$results.append((0,__jojoRuntime.el)('div','empty',(0,__jojoRuntime.jlVideoOnly)(__jojoRuntime.state.company)?'Nenhum evento com vídeo cadastrado para estes filtros. Desative Somente com vídeo para ver todos.':'Nenhum evento encontrado. Tente outro ano ou termo.'))}

function jojoSeedAgenda(){var schedule=[['wwe',1,'RAW','Monday Night RAW','raw'],['wwe',2,'NXT','WWE NXT','nxt'],['wwe',5,'SmackDown','Friday Night SmackDown','smackdown'],['aew',3,'Dynamite','AEW Dynamite','dynamite'],['aew',6,'Collision','AEW Collision','collision'],['roh',4,'HonorClub','ROH on HonorClub','honorclub'],['tna',4,'Impact','TNA Impact','impact'],['tna',5,'Xplosion','TNA Xplosion','xplosion']];var added=[];for(var offset=-35;offset<=7;offset++){var date=(0,__jojoRuntime.jojoLiveDate)(offset),weekday=new Date(date+'T12:00:00Z').getUTCDay();schedule.forEach(function(x){if(x[1]!==weekday)return;if((0,__jojoRuntime.jojoScheduleSuppressed)({company:x[0],date:date,show:x[2],provisional:true,sources:[]}))return;if(__jojoRuntime.state.updates.some(function(r){return r.date===date&&(r.company===x[0]||(x[4]==='nxt'&&r.company==='nxt'))&&(0,__jojoRuntime.weeklyBucket)(r).split('|').pop()===x[4]}))return;var r={id:'auto:'+x[0]+':'+date+':'+x[4],company:x[0],date:date,title:x[3],show:x[2],year:Number(date.slice(0,4)),provisional:true,sources:[],description:'Previsão da grade semanal, sujeita a alterações. Ainda sem vídeo aprovado.'};added.push(r);__jojoRuntime.state.updates.push(r)})}return added.length}

let jojoThumbnailMirrorsPromise=null;
function jojoLoadMirrors(){if(jojoThumbnailMirrorsPromise)return jojoThumbnailMirrorsPromise;jojoThumbnailMirrorsPromise=fetch('https://jojomds11.github.io/wrestling-chronology-feed/config/thumbnail_cache.json',{cache:'no-store'}).then(r=>r.ok?r.json():{}).then(d=>{__jojoRuntime.state.thumbMirrors={};Object.entries(d.images||{}).forEach(function(kv){try{var u=new URL(kv[1]);if(u.protocol==='https:'&&u.hostname==='i.ibb.co')__jojoRuntime.state.thumbMirrors[kv[0]]=u.href}catch(e){}})}).catch(e=>{jojoThumbnailMirrorsPromise=null;console.warn('thumbnail_cache.json indisponível:',e.message)});return jojoThumbnailMirrorsPromise}

async function jl162Rows(company){try{await jojoLoadMirrors()}catch(e){}try{await loadManualEvents(__jojoRuntime)}catch(e){console.warn('Eventos manuais 1928 indisponíveis',e.message)}let rows=(0,__jojoRuntime.mergeManualPpvs)(company,(0,__jojoRuntime.mergeUpdates)(company,await (0,__jojoRuntime.fetchCompany)(company)));rows.forEach(__jojoRuntime.applyEventEditRow);return rows}
return {
setYearOptions,
updateYearRail,
selectYear,
jojoScheduleSuppressed,
jojoReconcileSchedule,
jojoFetchSchedule,
fetchUpdates,
jojo12ConfirmNxt,
isPpv,
mergeUpdates,
mergeManualPpvs,
localISODate,
weeklyBucket,
nextWeeklyByShow,
scheduledVisible,
renderUpcoming,
fetchCompany,
showBucket,
pfShowBucketRaw,
updateShowFilter,
jlVideoKey,
jlVideoOnly,
jlHasVideo,
jlSyncVideoOnly,
jlToggleVideoOnly,
pick,
chronology,
apply,
sourceName,
eventImage,
cardDateBR,
render,
jojoSeedAgenda,
jojoLoadMirrors,
jl162Rows
};
}
