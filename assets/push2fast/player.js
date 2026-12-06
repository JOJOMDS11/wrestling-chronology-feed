import {youkuSpec,youkuSource,biliSpec,biliSource,vkSpec,vkSource,normalizedVideo,mountVideoSelector} from './video38.js?v=2026120401';
import {mountShowSeen} from './seen22.js?v=2026120222';
import {queueWatchSample} from './watch-samples.js?v=20116';
import {dmEmbedConfig,startDmPoint} from './dm-sync-point.js?v=20116';
import {partNumber,partTotal,coverage,choosePart,initialSource,sourceIdentity} from './multipart1943.js?v=20116';
import {renderPartial} from './partial-matches.js?v=20261206playernotesupcoming1';
import {configureCardButton} from './card-button.js?v=20116';
import {dailymotionSpec,dmPlayback} from './dailymotion.js?v=20117';
// JOJO PUSH 2 FAST — player
// Shared state is passed explicitly through the runtime; no globals or eval.
export function create_player(__jojoRuntime){
function formatSeconds(v){var n=Math.max(0,Math.floor(Number(v)||0)),h=Math.floor(n/3600),m=Math.floor(n%3600/60),sec=n%60;return h?h+':'+String(m).padStart(2,'0')+':'+String(sec).padStart(2,'0'):m+':'+String(sec).padStart(2,'0')}

function saveWatch(){var r=__jojoRuntime.state.current,s=__jojoRuntime.state.source;if(!r||!s||!(r.sources||[]).length)return;var code=r._company||r.company||__jojoRuntime.state.company;if(__jojoRuntime.codes.indexOf(code)<0)return;
 var key=(0,__jojoRuntime.watchId)(r),rows=(0,__jojoRuntime.loadWatch)(),old=rows.find(function(x){return x.key===key}),native=s.type==='archive',video=(0,__jojoRuntime.$)('video'),idx=Math.max(0,r.sources.indexOf(s));
 var t=native&&Number.isFinite(video.currentTime)?Math.max(0,video.currentTime):externalPosition;
 if(native&&__jojoRuntime.state.resumeSeconds>t)t=__jojoRuntime.state.resumeSeconds;
 if(old&&native&&(!old.sourceKey?old.sourceIndex===idx:old.sourceKey===sourceIdentity(s))&&old.partIndex===__jojoRuntime.state.partIndex&&t<1)t=old.seconds||0;
 var duration=native&&Number.isFinite(video.duration)&&video.duration>0?video.duration:Number(s.duration)||0;
 var rec={key:key,company:code,id:r.id||'',title:String(r.title||'Evento').slice(0,160),date:r.date||'',show:r.show||'',poster:(0,__jojoRuntime.https)(r.thumbnail||r.poster||((__jojoRuntime.state.thumbByEvent||{})[r.id]||''))||'',sourceIndex:idx,sourceKey:sourceIdentity(s),eventPart:partNumber(s),partIndex:__jojoRuntime.state.partIndex,seconds:native?Math.round(t):0,duration:duration,provider:s.type||'',updatedAt:Date.now()};
 (0,__jojoRuntime.storeWatch)([rec].concat(rows.filter(function(x){return x.key!==key})));__jojoRuntime.state.lastWatchSave=Date.now();}

function renderContinue(){var panel=(0,__jojoRuntime.$)('continuePanel'),box=(0,__jojoRuntime.$)('continueItems'),rows=(0,__jojoRuntime.loadWatch)();if(!panel||!box)return;panel.hidden=!rows.length;box.replaceChildren();rows.slice(0,12).forEach(function(x){var tile=(0,__jojoRuntime.el)('div','continueTile'),b=(0,__jojoRuntime.el)('button','continueOpen');b.type='button';b.setAttribute('aria-label','Abrir '+x.title);var img=(0,__jojoRuntime.el)('img','continueThumb');img.alt='';img.loading='lazy';(0,__jojoRuntime.jojoSetPoster)(img,x.poster||((__jojoRuntime.state.thumbByEvent||{})[x.id]||''),x.title,x.company);b.append(img);var body=(0,__jojoRuntime.el)('div','continueBody');body.append((0,__jojoRuntime.el)('span','continueMeta',(__jojoRuntime.names[x.company]||x.company)+' · '+(x.date||'')));body.append((0,__jojoRuntime.el)('span','continueTitle',x.title));var msg=x.provider==='archive'?(x.seconds>0?'Retomar em '+(0,__jojoRuntime.formatSeconds)(x.seconds):'Continuar MP4'):'Reabrir '+(x.provider==='okru'?'OK.ru':x.provider||'vídeo')+' · minuto não sincronizado';body.append((0,__jojoRuntime.el)('span','continueState',(x.eventPart?'Parte '+x.eventPart+' · ':'')+msg));var bar=(0,__jojoRuntime.el)('span','continueProgress');var fill=(0,__jojoRuntime.el)('span');fill.style.width=x.provider==='archive'&&x.duration>0?Math.min(100,Math.round(100*x.seconds/x.duration))+'%':'0%';bar.append(fill);body.append(bar);b.append(body);b.addEventListener('click',function(){(0,__jojoRuntime.pick)(x.company).then(function(){if(__jojoRuntime.state.company!==x.company)return;var r=__jojoRuntime.state.rows.find(function(y){return (0,__jojoRuntime.watchId)(y)===x.key});if(!r){(0,__jojoRuntime.status)('Este evento não está mais no catálogo.');return}(0,__jojoRuntime.open)(r,false,x)})});tile.append(b);var remove=(0,__jojoRuntime.el)('button','continueRemove','✕');remove.type='button';remove.setAttribute('aria-label','Remover '+x.title+' do histórico');remove.addEventListener('click',function(){(0,__jojoRuntime.removeWatch)(x.key)});tile.append(remove);box.append(tile)})}

function reportedBroken(s){if(!s)return null;return (__jojoRuntime.state.brokenSources||{})[(s.type||'okru')+':'+(s.videoId||'')]||null}

function updateSourceDebug(){var r=__jojoRuntime.state.current,s=__jojoRuntime.state.source,box=(0,__jojoRuntime.$)('sourceDebug'),info=(0,__jojoRuntime.$)('sourceDebugText'),a=(0,__jojoRuntime.$)('sourceDebugOpen');
 if(!r||!s){box.hidden=true;return}box.hidden=false;
 var flag=(0,__jojoRuntime.reportedBroken)(s),url=(0,__jojoRuntime.sourceUrl)(s)||'',parts=[
 'Evento: '+(r.id||r.title)+' · '+r.date+' · '+r.show,
 'Fonte: '+(0,__jojoRuntime.sourceName)(s),'ID: '+String(s.videoId||'(não informado)'),
 'Perfil de origem: '+String(s.owner||s.origin||'(não informado)'),
 'Título original: '+String(s.title||'(não informado)'),
 'Duração (segundos): '+String(s.duration||'(não informada)'),
 'URL: '+url,'Player: '+(s.type==='okru'&&(0,__jojoRuntime.okruVideoId)(s)?'https://ok.ru/videoembed/'+(0,__jojoRuntime.okruVideoId)(s):'(conforme fonte)'),
 'Situação: '+(flag?flag.status+' · relato '+flag.reportedAt:'Reprodução não verificada; HTTP 200 não é garantia'),
 s.type==='bilibili'?'Bilibili: player oficial quando disponível; reprodução depende do provedor.':'' ];
 (0,__jojoRuntime.txt)(info,parts.join('\n'));a.href=(0,__jojoRuntime.archivedetail)(s)||url||'#';a.hidden=!url;
}

function loadBrokenSources(){fetch('https://jojomds11.github.io/wrestling-chronology-feed/config/broken_sources.json?t='+Date.now(),{cache:'no-store'})
 .then(function(r){return r.ok?r.json():null}).then(function(x){__jojoRuntime.state.brokenSources=(x&&x.sources)||{};(0,__jojoRuntime.updateSourceDebug)()}).catch(function(error){console.warn('broken_sources.json indisponível:',error.message)})}

function okruVideoId(s){if(!s)return '';var id=String(s.videoId||'');if(/^\d{5,25}$/.test(id))return id;try{var u=new URL(String(s.url||''));if(!/(^|\.)ok\.ru$/.test(u.hostname))return '';var m=u.pathname.match(/^\/video(?:embed)?\/(\d{5,25})(?:\/|$)/);return m?m[1]:''}catch(e){return ''}}

function sourceUrl(s){if(!s)return '';const vk=vkSource(s);if(vk)return vk.publicUrl;if(s.type==='youku')return youkuSource(s)?.publicUrl||'';if(s.type==='bilibili'&&biliSource(s))return biliSource(s).publicUrl;if(s.type==='archive')return (0,__jojoRuntime.https)((Array.isArray(s.urls)&&s.urls.length?s.urls[__jojoRuntime.state.partIndex]||s.urls[0]:s.url));if(s.type==='youtube'&&/^[A-Za-z0-9_-]{11}$/.test(s.videoId||''))return 'https://www.youtube.com/watch?v='+s.videoId;if(s.type==='dailymotion'&&/^[A-Za-z0-9]+$/.test(s.videoId||''))return 'https://www.dailymotion.com/video/'+s.videoId;if(s.type==='okru'&&/^[0-9]+$/.test(s.videoId||''))return 'https://ok.ru/video/'+s.videoId;if(s.type==='bilibili'&&/^[0-9]{8,20}$/.test(String(s.videoId||'')))return 'https://www.bilibili.tv/en/video/'+s.videoId;return (0,__jojoRuntime.https)(s.url)}

function bilibiliEmbedUrl(s){
 if(!s||s.type!=='bilibili')return '';const spec=biliSource(s);if(spec)return spec.embed;
 var id=String(s.videoId||'');
 if(!/^[0-9]{8,20}$/.test(id))return '';
 return 'https://www.bilibili.tv/en/video/'+id;
}

function mountLanguageHelp(source){
 const info=__jojoRuntime.$('videoInfo');
 let help=__jojoRuntime.$('jojo40PlayerHelp');
 if(!help){
  help=document.createElement('details');help.id='jojo40PlayerHelp';
  const title=document.createElement('summary');title.textContent='Controles do player em português';
  const text=document.createElement('p');
  text.textContent='播放 Reproduzir · 暂停 Pausar · 倍速 Velocidade · 清晰度 Qualidade · 全屏 Tela cheia';
  help.append(title,text);info.after(help);
 }
 help.hidden=!biliSource(source)&&!youkuSource(source);
 if(help.hidden)help.open=false;
}

function bilibiliNotice(s){
 var box=(0,__jojoRuntime.$)('bilibiliNotice'),a=(0,__jojoRuntime.$)('bilibiliExternal'),url=(0,__jojoRuntime.bilibiliEmbedUrl)(s);
 box.hidden=!url;
 if(url){a.href=biliSource(s)?.publicUrl||url;a.setAttribute('aria-label','Assistir ao vídeo no Bilibili (abre outra aba)')}
 else a.removeAttribute('href');
}

function archiveId(url){try{var u=new URL(url);if(!/(^|\.)archive\.org$/.test(u.hostname))return '';var m=u.pathname.match(/^\/(?:download|details|embed)\/([^/]+)/);return m?decodeURIComponent(m[1]):''}catch(e){return ''}}

function archivedetail(s){var id=(0,__jojoRuntime.archiveId)((0,__jojoRuntime.sourceUrl)(s));return id?'https://archive.org/details/'+encodeURIComponent(id):(0,__jojoRuntime.sourceUrl)(s)}

function playDirect(){clearExternal();var s=__jojoRuntime.state.source,video=(0,__jojoRuntime.$)('video'),embed=(0,__jojoRuntime.$)('embed');embed.style.display='none';embed.src='about:blank';video.style.display='block';video.pause();video.removeAttribute('src');video.load();if(!s)return;var url=(0,__jojoRuntime.sourceUrl)(s);if(!url){(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('videoInfo'),'Esta fonte não contém um link válido.');return}if(s.type!=='archive'){(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('videoInfo'),'Fonte '+(0,__jojoRuntime.sourceName)(s)+': use Abrir fonte para reproduzir.');return}if(!/^https:\/\/archive\.org\/download\/[^?#]+\.(?:mp4|m4v|webm|ogv)$/i.test(url)){(0,__jojoRuntime.playEmbed)();return}(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('videoInfo'),'Abrindo o MP4 diretamente do Internet Archive…');video.src=url;video.load();var p=video.play();if(p&&typeof p.catch==='function')p.catch(function(){(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('videoInfo'),'Toque no ▶ do vídeo. Se não carregar, use Player do Archive ou Abrir fonte.')})}

let dmPlayGeneration=0,stopExternal=()=>{},externalPosition=0;
function clearExternal(){
 dmPlayGeneration++;stopExternal();stopExternal=()=>{};externalPosition=0;
}
function observeExternal(source,read,valid,dispose){
 const R=__jojoRuntime, r=R.state.current, key=R.watchId(r);
 let busy=false,previous=null,registered=false;
 const check=R.jojoIsAdmin()?R.jcCall('sync',{events:[R.jcMeta(r)]}):R.jcCall('event',{id:key});
 check.then(()=>{registered=true}).catch(()=>{});
 const timer=setInterval(async()=>{
  if(!valid()||document.hidden){previous=null;return}
  if(busy)return;
  busy=true;
  try{
   const sample=await read();
   if(!valid()||!Number.isFinite(sample?.position)){previous=null;return}
   externalPosition=sample.position;
   if(!sample.playing){previous=null;return}
   const now=performance.now(),old=previous;previous={at:now,position:sample.position};
   if(!old||!registered)return;
   const wall=(now-old.at)/1000,delta=sample.position-old.position;
   if(wall>0&&wall<=5&&delta>0&&delta<=wall*2+.6)queueWatchSample(R,key,'show',partNumber(source)||0,Math.min(wall,delta));
  }catch{previous=null}
  finally{busy=false}
 },2000);
 return ()=>{clearInterval(timer);dispose?.()};
}
function connectExternal(source,embed,href,generation){
 const valid=()=>generation===dmPlayGeneration&&__jojoRuntime.state.source===source&&!!__jojoRuntime.state.current;
 const end=()=>{if(valid())onVideoEnded()};
 let disposed=false,close=()=>{};
 stopExternal=()=>{disposed=true;close()};
 if(source.type==='youtube'){
  import('./watch-room.js?v=2026120242').then(mod=>mod.youtubeAPI()).then(YT=>{
   if(disposed||!valid())return;
    const instance=new YT.Player(embed,{events:{onReady:()=>{
    if(!valid())return;
    const resume=__jojoRuntime.state.resumeSeconds;if(resume>0)instance.seekTo(resume,true);
    const stopSampling=observeExternal(source,()=>({position:instance.getCurrentTime(),playing:instance.getPlayerState()===1}),valid);
   const stopPlayer=close;close=()=>{stopSampling();stopPlayer()};
   },onStateChange:e=>{if(e.data===YT.PlayerState.ENDED)end()}}});
   close=()=>{
    if(embed.isConnected){
     const replacement=embed.cloneNode(false);replacement.src='about:blank';
     embed.before(replacement);embed.removeAttribute('id');
    }
    try{instance.destroy()}catch{}
   };
  }).catch(()=>{});
 }else if(source.type==='dailymotion'){
  const config=dmEmbedConfig(href);if(!config)return;
  const mount=document.createElement('div');mount.className='j20-dm-sdk';mount.id='j20DmPlayer';mount.hidden=true;embed.after(mount);
  const dispose=startDmPoint(config,mount,adapter=>{
   if(!valid())return;
   embed.style.display='none';embed.src='about:blank';mount.hidden=false;
   const resume=__jojoRuntime.state.resumeSeconds;if(resume>0)adapter.seek(resume).catch(()=>{});
   close=observeExternal(source,adapter.measure,valid,dispose);
  },()=>{dispose()},end);
  close=dispose;
 }
}
async function playEmbed(){clearExternal();const gen=dmPlayGeneration;var s=__jojoRuntime.state.source,video=(0,__jojoRuntime.$)('video'),embed=(0,__jojoRuntime.$)('embed');if(!s)return;video.pause();video.removeAttribute('src');video.load();video.style.display='none';embed.style.display='block';var u=(0,__jojoRuntime.sourceUrl)(s),id=(0,__jojoRuntime.archiveId)(u),src='';if(s.type==='archive'&&id){src='https://archive.org/embed/'+encodeURIComponent(id)}else if(s.type==='okru'&&(0,__jojoRuntime.okruVideoId)(s)){src='https://ok.ru/videoembed/'+(0,__jojoRuntime.okruVideoId)(s)}else if(s.type==='youtube'&&/^[A-Za-z0-9_-]{11}$/.test(s.videoId||'')){src='https://www.youtube-nocookie.com/embed/'+s.videoId+'?enablejsapi=1&origin='+encodeURIComponent(location.origin)+'&playsinline=1'}else if(s.type==='dailymotion'){const dm=await dmPlayback(__jojoRuntime,s.embedUrl||(dailymotionSpec(s.url)?s.url:u));if(gen!==dmPlayGeneration||__jojoRuntime.state.source!==s||!__jojoRuntime.state.current)return;src=dm&&!dm.page?dm.embed:''}else if(s.type==='youku'){src=youkuSource(s)?.embed||''}else if(s.type==='bilibili'){src=(0,__jojoRuntime.bilibiliEmbedUrl)(s)}else if(vkSource(s)){src=vkSource(s)?.embed||''}if(!src){embed.style.display='none';video.style.display='block';(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('videoInfo'),'Sem player incorporado para esta fonte. Use Abrir fonte.');return}embed.src=src;connectExternal(s,embed,src,gen);(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('videoInfo'),s.type==='dailymotion'?'Tentando abrir o Dailymotion dentro do JOJO. A página ou o embed podem ser bloqueados pelo fornecedor.':s.type==='youku'?'Player oficial Youku. Os controles internos podem estar em chinês. Se não reproduzir, use Abrir no Youku.':s.type==='bilibili'?'Tentando abrir Bilibili dentro do JOJO. Se o fornecedor bloquear a incorporação, use Assistir no Bilibili.':vkSource(s)?'Tentando abrir o player oficial VK Video. A disponibilidade depende das permissões de incorporação do vídeo.':s.type==='okru'?'Abrindo o OK.ru. Se aparecer “Video has not been found”, use “Vídeo não abre? Ajuda” — a fonte pode ter sido removida.':'Tentando o player incorporado do provedor…');(0,__jojoRuntime.saveWatch)()}

function selectPartSource(i,resume){if(i<0)return;const R=__jojoRuntime;if(R.state.current&&R.state.source)saveWatch();changeSource(i,resume);st11PlayerChips();st11SyncControls()}
function renderEventParts(){const R=__jojoRuntime,r=R.state.current,s=R.state.source,box=R.$('jojoEventParts1943');if(!box)return;box.replaceChildren();box.hidden=true;if(!r||!s)return;const c=coverage(r.sources),archiveParts=Array.isArray(s.urls)?s.urls:[];if(!c.numbers.length&&archiveParts.length<2)return;box.hidden=false;const title=R.el('strong','','Partes do evento'),row=R.el('div','jojo-parts-row');box.append(title,row);const current=partNumber(s);function button(label,active,disabled,fn){const b=R.el('button','',label);b.type='button';b.disabled=disabled;b.setAttribute('aria-pressed',String(active));b.onclick=fn;row.append(b)}if(c.numbers.length){if(c.hasFull)button('Show inteiro',current===0,false,()=>selectPartSource(choosePart(r.sources,0,s.type,reportedBroken)));for(let n=1;n<=c.total;n++){const i=choosePart(r.sources,n,s.type,reportedBroken);button('Parte '+n+(i<0?' · faltando':''),current===n,i<0,()=>selectPartSource(i))}const msg=c.missing.length?'Partes faltando: '+c.missing.join(', ')+'. ':'';box.append(R.el('small','muted',msg+(c.declared?'Total informado: '+c.total+'. ':'Total de partes não confirmado. ')+'Nos players externos, avance manualmente quando a reprodução terminar.'));if(current&&c.groups.has(current+1)){const b=R.el('button','primary','Próxima parte ▶');b.type='button';b.onclick=()=>selectPartSource(choosePart(r.sources,current+1,s.type,reportedBroken));box.append(b)}}if(archiveParts.length>1){const arow=R.el('div','jojo-parts-row');box.append(arow);archiveParts.forEach((url,i)=>{const b=R.el('button','','Arquivo '+(i+1));b.type='button';b.setAttribute('aria-pressed',String(i===R.state.partIndex));b.onclick=()=>selectPartSource(r.sources.indexOf(s),{partIndex:i,seconds:0});arow.append(b)})}}
function changeSource(index,resume){dmPlayGeneration++;var list=__jojoRuntime.state.current&&__jojoRuntime.state.current.sources||[],s=list[Number(index)];if(!s)return;const video=__jojoRuntime.$('video');__jojoRuntime.state.source=null;video.pause();video.removeAttribute('src');video.load();__jojoRuntime.$('embed').src='about:blank';__jojoRuntime.state.source=s;__jojoRuntime.state.partIndex=resume&&s.type==='archive'?Math.max(0,Math.min(Math.max(0,(s.urls||[]).length-1),Number(resume.partIndex)||0)):0;const opt=__jojoRuntime.$('sourceChoice');opt.replaceChildren();const group=coverage(list).groups.get(partNumber(s))||[];for(const i of group)opt.add(new Option(__jojoRuntime.sourceName(list[i])+(list[i].label?' — '+list[i].label:''),String(i)));opt.value=String(index);renderEventParts();__jojoRuntime.state.resumeSeconds=resume&&s.type==='archive'?Math.max(0,Number(resume.seconds)||0):0;
 var url=(0,__jojoRuntime.sourceUrl)(s),a=(0,__jojoRuntime.$)('sourceLink');a.href=(0,__jojoRuntime.archivedetail)(s)||url||'#';a.style.display=url?'inline-flex':'none';(0,__jojoRuntime.txt)(a,vkSource(s)?'▶ Abrir no VK Video':s.type==='okru'?'↗ Abrir no OK.ru':s.type==='youku'?'▶ Abrir no Youku':s.type==='bilibili'?'▶ Assistir no Bilibili':s.type==='dailymotion'?'▶ Abrir no Dailymotion':s.type==='archive'?'↗ Abrir no Internet Archive':s.type==='youtube'?'↗ Abrir no YouTube':'↗ Abrir fonte');a.classList.toggle('primary',['bilibili','dailymotion','youku'].includes(s.type));a.classList.toggle('secondary',!['bilibili','dailymotion','youku'].includes(s.type));(0,__jojoRuntime.bilibiliNotice)(s);mountLanguageHelp(s);(0,__jojoRuntime.$)('playEmbed').textContent=(vkSource(s)||['bilibili','dailymotion','youku'].includes(s.type))?'▣ Tentar no JOJO':'▣ Player incorporado';var directArchive=s.type==='archive'&&/\/download\/[^?#]+\.(?:mp4|m4v|webm|ogv)$/i.test(url);(0,__jojoRuntime.$)('playDirect').style.display=directArchive?'inline-flex':'none';(0,__jojoRuntime.$)('playEmbed').style.display=(vkSource(s)||['archive','youtube','okru','bilibili','dailymotion','youku'].includes(s.type))?'inline-flex':'none';(0,__jojoRuntime.$)('vlcBtn').style.display=directArchive?'inline-flex':'none';
 (0,__jojoRuntime.updateSourceDebug)();if(s.type!=='archive')saveWatch();if(s.type==='archive')(/\/download\/[^?#]+\.(?:mp4|m4v|webm|ogv)$/i.test(url)?(0,__jojoRuntime.playDirect)():(0,__jojoRuntime.playEmbed)());else if((0,__jojoRuntime.reportedBroken)(s)){var v=(0,__jojoRuntime.$)('video'),e=(0,__jojoRuntime.$)('embed');v.pause();v.removeAttribute('src');v.load();v.style.display='block';e.src='about:blank';e.style.display='none';(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('videoInfo'),'⚠ Fonte sinalizada como indisponível: '+(0,__jojoRuntime.reportedBroken)(s).status+'. Use a ajuda de reprodução ou teste outra fonte cadastrada. O botão Player incorporado permite tentar manualmente.')}else if(vkSource(s)||['youtube','okru','bilibili','dailymotion','youku'].includes(s.type))(0,__jojoRuntime.playEmbed)();else{var v=(0,__jojoRuntime.$)('video');v.pause();v.removeAttribute('src');v.load();(0,__jojoRuntime.$)('embed').src='about:blank';v.style.display='block';(0,__jojoRuntime.$)('embed').style.display='none';if(s.type==='dailymotion')v.style.display='none';(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('videoInfo'),s.type==='dailymotion'?'Assista pelo botão Abrir no Dailymotion.':'Use Abrir fonte para tentar reproduzir no site original.');(0,__jojoRuntime.saveWatch)()}}

function queueIndex(){if(!__jojoRuntime.state.current)return -1;return __jojoRuntime.state.queue.indexOf(__jojoRuntime.state.current)}

function updateEpisodeNav(){var i=(0,__jojoRuntime.queueIndex)(),prev=i>0?__jojoRuntime.state.queue[i-1]:null,next=i>=0?__jojoRuntime.state.queue[i+1]:null;(0,__jojoRuntime.$)('prevEvent').disabled=!prev;(0,__jojoRuntime.$)('nextEvent').disabled=!next;(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('upNext'),next?'A seguir: '+next.date+' · '+__jojoRuntime.names[next._company]+' · '+next.title:'Fim da cronologia selecionada')}

function switchEvent(direction,onlyPlayable){var i=(0,__jojoRuntime.queueIndex)();if(i<0)return false;for(var j=i+direction;j>=0&&j<__jojoRuntime.state.queue.length;j+=direction){var r=__jojoRuntime.state.queue[j];if(onlyPlayable&&!(r.sources||[]).some(function(s){return !!(0,__jojoRuntime.sourceUrl)(s)}))continue;(0,__jojoRuntime.open)(r,true);return true}return false}

function onVideoEnded(){var s=__jojoRuntime.state.source;if(!__jojoRuntime.state.current||!s)return;var parts=Array.isArray(s.urls)?s.urls:[];if(__jojoRuntime.state.partIndex+1<parts.length){selectPartSource(__jojoRuntime.state.current.sources.indexOf(s),{partIndex:__jojoRuntime.state.partIndex+1,seconds:0});return}const n=partNumber(s),c=coverage(__jojoRuntime.state.current.sources);if(n){const i=choosePart(__jojoRuntime.state.current.sources,n+1,s.type,reportedBroken);if(i>=0&&!reportedBroken(__jojoRuntime.state.current.sources[i])){selectPartSource(i);return}if(n<c.total||!c.declared||c.missing.length){__jojoRuntime.txt(__jojoRuntime.$('videoInfo'),'Parte concluída. O evento tem partes faltando ou total não confirmado; escolha outra parte manualmente.');return}}var key=(0,__jojoRuntime.watchId)(__jojoRuntime.state.current);(0,__jojoRuntime.removeWatch)(key);__jojoRuntime.state.resumeSeconds=0;if(__jojoRuntime.state.autoNext){if(!(0,__jojoRuntime.switchEvent)(1,true))(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('videoInfo'),'Fim dos eventos reproduzíveis desta seleção.')}else{(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('videoInfo'),'O evento terminou. Autoplay desativado.');(0,__jojoRuntime.updateEpisodeNav)()}}

function open(r,advancing,resume){document.querySelector('.ja39-review-player')?.remove();if(__jojoRuntime.state.current&&__jojoRuntime.state.source)(0,__jojoRuntime.saveWatch)();clearExternal();if(!advancing)__jojoRuntime.state.lastFocus=document.activeElement;
 var v=(0,__jojoRuntime.$)('video');v.pause();v.removeAttribute('src');v.load();(0,__jojoRuntime.$)('embed').src='about:blank';(0,__jojoRuntime.bilibiliNotice)(null);__jojoRuntime.state.current=r;__jojoRuntime.state.source=null;__jojoRuntime.state.partIndex=0;__jojoRuntime.state.resumeSeconds=0;(0,__jojoRuntime.$)('sourceDebug').open=false;(0,__jojoRuntime.$)('sourceDebug').hidden=true;(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('videoTitle'),r.title||'Evento');(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('videoSubtitle'),[__jojoRuntime.names[r._company||__jojoRuntime.state.company],r.date,r.show].filter(Boolean).join(' · '));(0,__jojoRuntime.remember)(r.id||r.title);
 var opt=(0,__jojoRuntime.$)('sourceChoice');opt.replaceChildren();var list=r.sources||[];(0,__jojoRuntime.$)('noVideoAdd').hidden=!!list.length;list.forEach(function(s,i){opt.add(new Option((0,__jojoRuntime.sourceName)(s)+(s.label?' — '+s.label:''),String(i)))});(0,__jojoRuntime.$)('shade').classList.add('show');(0,__jojoRuntime.$)('shade').setAttribute('aria-hidden','false');document.body.style.overflow='hidden';(0,__jojoRuntime.updateEpisodeNav)();
 if(!list.length){(0,__jojoRuntime.$)('video').style.display='none';(0,__jojoRuntime.$)('embed').style.display='none'}else{(0,__jojoRuntime.$)('video').style.display='block'}
 if(list.length){var idx=initialSource(list,resume,reportedBroken);if(resume?.sourceKey&&sourceIdentity(list[idx])!==resume.sourceKey)resume=null;opt.value=String(idx);(0,__jojoRuntime.changeSource)(idx,resume)}else{(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('videoInfo'),r.scheduled?(r.provisional?'Data semanal prevista, sem confirmação de transmissão ou vídeo. Confira a programação oficial.':'Evento anunciado oficialmente. Ainda não há vídeo cadastrado; use o site oficial para detalhes.'):'Esse evento não tem fontes de vídeo cadastradas.');(0,__jojoRuntime.$)('playDirect').style.display='none';(0,__jojoRuntime.$)('playEmbed').style.display='none';(0,__jojoRuntime.$)('vlcBtn').style.display='none';var a=(0,__jojoRuntime.$)('sourceLink');var isAewCollision=String(r._company||r.company||'').toLowerCase()==='aew'&&/collision/i.test([r.title,r.show,r.show_name].join(' '));var official=isAewCollision?'':(0,__jojoRuntime.https)(r.official_url);a.href=official||'#';a.style.display=official?'inline-flex':'none';(0,__jojoRuntime.txt)(a,'↗ Informações oficiais')}
 (0,__jojoRuntime.stPlayerUpdate)(r);mountShowSeen(__jojoRuntime,r);renderPartial(__jojoRuntime,r);let cardButton=__jojoRuntime.$('jc1917ViewCard');if(cardButton)configureCardButton(__jojoRuntime,cardButton,r);if((0,__jojoRuntime.$)('jcTechFold')?.open)(0,__jojoRuntime.jojoRenderEventCandidates)();if(!advancing)(0,__jojoRuntime.$)('close').focus()}

function close(){document.querySelector('.ja39-review-player')?.remove();if(__jojoRuntime.state.current&&__jojoRuntime.state.source)(0,__jojoRuntime.saveWatch)();clearExternal();(0,__jojoRuntime.bilibiliNotice)(null);var v=(0,__jojoRuntime.$)('video');v.pause();v.removeAttribute('src');v.load();(0,__jojoRuntime.$)('embed').src='about:blank';(0,__jojoRuntime.$)('shade').classList.remove('show');(0,__jojoRuntime.$)('shade').setAttribute('aria-hidden','true');document.body.style.overflow='';__jojoRuntime.state.current=null;__jojoRuntime.state.source=null;__jojoRuntime.state.partIndex=0;__jojoRuntime.state.resumeSeconds=0;if(__jojoRuntime.state.lastFocus&&__jojoRuntime.state.lastFocus.isConnected)__jojoRuntime.state.lastFocus.focus()}

function vlc(){var s=__jojoRuntime.state.source,u=(0,__jojoRuntime.sourceUrl)(s);if(!u||s.type!=='archive')return;try{var parsed=new URL(u);var fallback=encodeURIComponent(u);location.href='intent://'+parsed.host+parsed.pathname+parsed.search+'#Intent;scheme=https;package=org.videolan.vlc;S.browser_fallback_url='+fallback+';end'}catch(e){(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('videoInfo'),'Não foi possível abrir o VLC; use Abrir fonte.') }}

function isTyping(node){return node&&['INPUT','TEXTAREA','SELECT'].indexOf(node.tagName)>=0}

function spatial(e){if(!(0,__jojoRuntime.$)('gate').hidden)return;if(['ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].indexOf(e.key)<0)return;if((0,__jojoRuntime.isTyping)(document.activeElement)||document.activeElement&&document.activeElement.tagName==='VIDEO')return;var root=(0,__jojoRuntime.$)('shade').classList.contains('show')?(0,__jojoRuntime.$)('shade'):document.body;var focusable=Array.prototype.slice.call(root.querySelectorAll('button,a[href],select,input')).filter(function(x){return x.offsetParent!==null&&!x.disabled});if(!focusable.length)return;var active=document.activeElement;if(!active||focusable.indexOf(active)<0){focusable[0].focus();e.preventDefault();return}var r=active.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,best=null,score=1e12;focusable.forEach(function(x){if(x===active)return;var z=x.getBoundingClientRect(),dx=z.left+z.width/2-cx,dy=z.top+z.height/2-cy,forward=e.key==='ArrowRight'?dx>8:e.key==='ArrowLeft'?dx< -8:e.key==='ArrowDown'?dy>8:dy< -8;if(!forward)return;var primary=e.key==='ArrowRight'||e.key==='ArrowLeft'?Math.abs(dx):Math.abs(dy);var secondary=e.key==='ArrowRight'||e.key==='ArrowLeft'?Math.abs(dy):Math.abs(dx);var s=primary+secondary*2.8;if(s<score){score=s;best=x}});if(best){e.preventDefault();best.focus();best.scrollIntoView({block:'nearest',inline:'nearest',behavior:'smooth'})}}

function stPlayerUpdate(r){
 const venue=String(r.venue||r.arena||r.event_venue||'').trim(),location=String(r.location||r.city||'').trim(),venueNode=__jojoRuntime.$('st11Venue');
 if(venueNode){venueNode.textContent=[venue,location].filter(Boolean).join(' · ');venueNode.hidden=!venueNode.textContent;}
 const rawDescription=String(r.description||r.summary||r.event_description||'').trim();
 const genericDescription=/previsão semanal|data futura|grade semanal/i.test(rawDescription)||/^(?:[a-z0-9_-]+[._ -]){1,}20\d{2}[._-]\d{2}[._-]\d{2}\.?$/i.test(rawDescription);
 const description=genericDescription?'':rawDescription,descriptionNode=__jojoRuntime.$('st11Description');
 if(descriptionNode){descriptionNode.textContent=description;descriptionNode.hidden=!description;}
 const viewer=__jojoRuntime.$('shade').querySelector('.viewer'),meta=viewer.querySelector('.st11-meta-actions'),screen=viewer.querySelector('.screen');if(meta&&screen&&!viewer.classList.contains('j20-viewer')&&meta.nextElementSibling!==screen)screen.before(meta);viewer.dataset.design=(r.sources||[]).some(s=>Number(s.part)>0||(Array.isArray(s.urls)&&s.urls.length>1))?'parts-a':(r.sources||[]).length?'show-b':'partial-b';document.dispatchEvent(new CustomEvent('jojo20:event',{detail:r}));viewer.classList.add('jl33-event');viewer.classList.toggle('jl33-partial-event',!(r.sources||[]).length);if((0,__jojoRuntime.$)('jcTechFold'))(0,__jojoRuntime.$)('jcTechFold').open=false;(0,__jojoRuntime.st11PlayerChips)();let missing=!(r.sources||[]).length;const room=__jojoRuntime.$('jc1916CreateShow');if(room)room.hidden=missing;(0,__jojoRuntime.$)('stPlayerEmpty').parentElement.classList.toggle('jl13-no-video',missing);(0,__jojoRuntime.$)('stPlayerEmpty').hidden=!missing;(0,__jojoRuntime.$)('stPlayerTrusted').hidden=!(missing||(r.sources||[]).every(s=>!!(0,__jojoRuntime.reportedBroken)(s)));if(!(0,__jojoRuntime.$)('stPlayerTrusted').hidden)(0,__jojoRuntime.stPlayerTrusted)();if(missing){(0,__jojoRuntime.jojoSetPoster)((0,__jojoRuntime.$)('stPlayerPoster'),(0,__jojoRuntime.eventImage)(r),r.title,r._company);(0,__jojoRuntime.stPlayerTrusted)()}let related=(0,__jojoRuntime.$)('stRelated');related.replaceChildren();__jojoRuntime.state.rows.filter(x=>x.id!==r.id&&x._company===r._company&&x.show===r.show).sort((a,b)=>Math.abs(new Date(a.date)-new Date(r.date))-Math.abs(new Date(b.date)-new Date(r.date))).slice(0,6).forEach(x=>related.append((0,__jojoRuntime.stTile)(x,false)));(0,__jojoRuntime.stSaveLabels)()}

function st11Fmt(seconds){if(!Number.isFinite(seconds))return '--:--';seconds=Math.max(0,Math.floor(seconds));let h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=seconds%60;return (h?h+':':'')+[m,s].map(n=>String(n).padStart(2,'0')).join(':')}

function st11SyncControls(){let v=(0,__jojoRuntime.$)('video'),r=__jojoRuntime.state.current,native=!!(r&&v.style.display!=='none'&&v.getAttribute('src'));(0,__jojoRuntime.$)('st11Controls').hidden=!native;(0,__jojoRuntime.$)('st11CenterPlay').hidden=!native||!v.paused;(0,__jojoRuntime.$)('st11StageLabel').hidden=!native;let resume=__jojoRuntime.state.resumeSeconds;(0,__jojoRuntime.$)('st11Resume').hidden=!native||!v.paused||!(resume>0);if(resume>0)(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('st11Resume'),'↻ Retomar reprodução ('+(0,__jojoRuntime.st11Fmt)(resume)+')');(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('st11Play'),v.paused?'▶':'Ⅱ');(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('st11Mute'),v.muted?'🔇':'🔊');(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('st11Time'),(0,__jojoRuntime.st11Fmt)(v.currentTime)+' / '+(0,__jojoRuntime.st11Fmt)(v.duration));(0,__jojoRuntime.$)('st11Seek').disabled=!Number.isFinite(v.duration)||v.duration<=0;(0,__jojoRuntime.$)('st11Seek').value=Number.isFinite(v.duration)&&v.duration>0?Math.round(v.currentTime/v.duration*1000):0;(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('st11Resolution'),v.videoHeight?v.videoHeight+'p':'');}

function st11PlayerChips(){let r=__jojoRuntime.state.current,box=(0,__jojoRuntime.$)('st11SourceChips'),sel=(0,__jojoRuntime.$)('sourceChoice');box.replaceChildren();(r?.sources||[]).forEach((src,i)=>{if(partNumber(src)!==partNumber(__jojoRuntime.state.source))return;let b=(0,__jojoRuntime.el)('button','',(0,__jojoRuntime.sourceName)(src)+(src.label?' · '+src.label:''));b.type='button';b.setAttribute('aria-pressed',String(String(i)===sel.value));b.onclick=()=>{sel.value=String(i);sel.dispatchEvent(new Event('change'));(0,__jojoRuntime.st11PlayerChips)();(0,__jojoRuntime.st11SyncControls)()};box.append(b)});renderEventParts();let note=document.getElementById('j20ArchiveNote');if(note)note.hidden=__jojoRuntime.state.source?.type!=='archive';if(!box.children.length)box.append((0,__jojoRuntime.el)('small','muted','Nenhuma fonte cadastrada'));if(r){let poster=(0,__jojoRuntime.eventImage)(r)[0];if(poster)(0,__jojoRuntime.$)('video').poster=poster;else (0,__jojoRuntime.$)('video').removeAttribute('poster');(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('st11StageLabel'),[__jojoRuntime.names[r._company],r.title].filter(Boolean).join(' · '));(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('st11Description'),__jojoRuntime.jlHasVideo(r)&&/sem vídeo completo confirmado/i.test(r.description||'')?'Fonte de vídeo vinculada; reprodução não confirmada.':r.description||'');}(0,__jojoRuntime.st11SyncControls)()}

function st11Init(){let v=(0,__jojoRuntime.$)('video');v.controls=false;let toggle=()=>{if(v.paused)v.play().catch(()=>{v.controls=true});else v.pause()};(0,__jojoRuntime.$)('st11Play').onclick=(0,__jojoRuntime.$)('st11CenterPlay').onclick=toggle;(0,__jojoRuntime.$)('st11Mute').onclick=()=>{v.muted=!v.muted;(0,__jojoRuntime.st11SyncControls)()};(0,__jojoRuntime.$)('st11Seek').oninput=()=>{if(Number.isFinite(v.duration))v.currentTime=v.duration*Number((0,__jojoRuntime.$)('st11Seek').value)/1000};(0,__jojoRuntime.$)('st11Full').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen?.();else if(v.requestFullscreen)v.requestFullscreen().catch(()=>{});else if(v.webkitEnterFullscreen)v.webkitEnterFullscreen()};(0,__jojoRuntime.$)('st11Resume').onclick=()=>{if(__jojoRuntime.state.resumeSeconds>0)v.currentTime=__jojoRuntime.state.resumeSeconds;v.play().catch(()=>{});};['loadedmetadata','durationchange','timeupdate','play','pause','volumechange','emptied','error'].forEach(e=>v.addEventListener(e,__jojoRuntime.st11SyncControls));(0,__jojoRuntime.$)('sourceChoice').addEventListener('change',()=>{(0,__jojoRuntime.st11PlayerChips)();(0,__jojoRuntime.st11SyncControls)()});['playDirect','playEmbed'].forEach(id=>(0,__jojoRuntime.$)(id).addEventListener('click',()=>setTimeout(__jojoRuntime.st11SyncControls,0)));document.addEventListener('fullscreenchange',()=>{v.controls=!!document.fullscreenElement});setInterval(()=>{if(!(0,__jojoRuntime.$)('jojoLivePanel').hidden)document.querySelectorAll('.st11-countdown').forEach(__jojoRuntime.st11Countdown)},1000)}
return {
formatSeconds,
saveWatch,
renderContinue,
reportedBroken,
updateSourceDebug,
loadBrokenSources,
okruVideoId,
sourceUrl,
bilibiliEmbedUrl,
bilibiliNotice,
archiveId,
archivedetail,
playDirect,
playEmbed,
changeSource,
queueIndex,
updateEpisodeNav,
switchEvent,
onVideoEnded,
open,
close,
vlc,
isTyping,
spatial,
stPlayerUpdate,
st11Fmt,
st11SyncControls,
st11PlayerChips,
st11Init
};
}
