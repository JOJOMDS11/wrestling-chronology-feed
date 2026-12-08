import {youkuSpec,youkuSource,biliSpec,biliSource,normalizedVideo,mountVideoSelector} from './video38.js?v=2026120401';
import {ratingImportBox} from './cage37.js?v=2026120242';
import {refreshLocal} from './web-notes-rc112.js?v=2026120242';
import {candidateHints,resolveCandidates,referenceCandidates,coverCandidates,eventKey,candidateEventReference} from './smart-match35.js?v=2026120236';
import {linkGroup,searchOptions,ratingQuery} from './free-search.js?v=2026120238';
import {syncEventNotes,syncEventText} from './cards-admin-rc7.js?v=20261208cagematchmanualimport1';
import {cageReference} from './cage2001.js?v=20261201auth17';
import {numericDates,eventName,stage,suggestEventKind,eventCompanies} from './identity1940.js?v=20116';
import {requestCage,cageJobText,watchCageJob} from './cage2001.js?v=20261201auth17';
import {renderEventRegistry} from './event-view1933.js?v=20261206playernotesupcoming1';
import {refreshAfterPartial} from './partial-index.js?v=20116';
import {ratingsFor,matchLabel,matchIdentity,openSync,suggestMatchRatings,rememberManualEvent} from './legend-sync.js?v=20261208cagematchmanualimport1';
import {dmPlayback,dmShared,dmSaveShared,dailymotionSpec} from './dailymotion.js?v=20116';
const PREFIX='community_critic_partial_';
const el=(tag,text='',cls='')=>{let x=document.createElement(tag);if(text)x.textContent=text;if(cls)x.className=cls;return x};
const button=(text,fn,cls='act secondary')=>{let b=el('button',text,cls);b.type='button';b.onclick=fn;return b};
const field=(box,label,node)=>{let l=el('label',label);node.setAttribute('aria-label',label);l.append(node);box.append(l);return node};
const link=(text,url)=>{let a=el('a',text,'act secondary');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a};
export function publicVideo(raw){raw=normalizedVideo(raw);const youku=youkuSpec(raw);if(youku)return youku.canonical;const bili=biliSpec(raw);if(bili)return bili.canonical;try{let u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash)return '';let h=u.hostname,p=u.pathname;
 if(['dailymotion.com','www.dailymotion.com'].includes(h)&&/^\/video\/[a-zA-Z0-9]+\/?$/.test(p)&&!u.search)return u.href;
 if(h==='dai.ly'&&/^\/[a-zA-Z0-9]+\/?$/.test(p)&&!u.search)return u.href;
 if(h==='geo.dailymotion.com'&&/^\/player\/[a-zA-Z0-9]+\.html$/.test(p)&&/^[a-zA-Z0-9]+$/.test(u.searchParams.get('video')||'')&&[...u.searchParams.keys()].join()==='video')return u.href;
 if(h==='ok.ru'&&/^\/video(?:embed)?\/\d{8,20}\/?$/.test(p)&&!u.search)return u.href;
 if(h==='www.bilibili.tv'&&/^\/en\/video\/\d{8,20}\/?$/.test(p)&&!u.search)return u.href;
 if(h==='archive.org'&&/^\/download\/[^?#]+\.(mp4|webm|m4v|ogv)$/i.test(p)&&!u.search)return u.href;
 if(h==='archive.org'&&/^\/(details|embed)\/[A-Za-z0-9_.-]+\/?$/.test(p)&&!u.search)return u.href;
 if(['youtube.com','www.youtube.com'].includes(h)&&p==='/watch'&&/^[\w-]{11}$/.test(u.searchParams.get('v')||'')&&[...u.searchParams.keys()].join()==='v')return u.href;
 if(h==='youtu.be'&&/^\/[\w-]{11}\/?$/.test(p)&&!u.search)return u.href;
 if(['youtube.com','www.youtube.com','www.youtube-nocookie.com'].includes(h)&&/^\/embed\/[\w-]{11}\/?$/.test(p)&&!u.search)return u.href;
 }catch{}return ''}
export function visibleMatches(rows,full){const priority=m=>/^(https:\/\/)(www\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\//.test(m.url)?0:m.url.includes('://archive.org/')?1:2;return rows.filter(m=>publicVideo(m.url)&&(!full||m.historic===true||(typeof m.stars==='number'&&m.stars>=4.5)||(typeof m.cage==='number'&&m.cage>=8))).sort((a,b)=>priority(a)-priority(b))}
const safePhoto=raw=>{try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}};
const matchNorm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function api(R,action,p={}){return R.jojoAccount(PREFIX+action,p)}
function dialog(id,title){let d=document.getElementById(id);if(!d){d=el('dialog','','jc-dialog');d.id=id;document.body.append(d)}d.replaceChildren();let header=el('header','','jc-head'),body=el('div','','jc-body');header.append(el('h2',title),button('Fechar',()=>d.close()));d.append(header,body);if(!d.open)d.showModal();return [d,body]}

export function dmVideoId(raw){const spec=dailymotionSpec(raw);return spec?new URL(spec.publicUrl).pathname.split('/').pop():''}
function dmEmbedFor(raw,player){const id=dmVideoId(raw);if(!id||!/^([a-zA-Z0-9]{1,40})$/.test(player))return '';return 'https://geo.dailymotion.com/player/'+player+'.html?video='+id}
export function mountDmTools(R,root,url,onPreview){const pane=el('details','','jc-panel jl32-dmtools');pane.append(el('summary','Dailymotion · player oficial'));const hint=el('p','Use o Player ID autorizado do Dailymotion Studio ou a URL do iframe fornecida pelo botão Compartilhar. Não altera o vídeo nem contorna restrições.','jc-note');const input=el('input');input.placeholder='Player ID ou URL https://geo.dailymotion.com/player/...';input.setAttribute('aria-label','Player ID ou embed Dailymotion');const status=el('p','','jc-note');status.setAttribute('role','status');const actions=el('div','','jl32-actions');const make=()=>{const raw=url.value.trim(),typed=input.value.trim();if(!dmVideoId(raw))throw Error('Informe um vídeo Dailymotion válido.');if(typed.startsWith('https://')){const spec=dailymotionSpec(typed);if(!spec||spec.page||dmVideoId(typed)!==dmVideoId(raw))throw Error('O embed precisa corresponder ao mesmo vídeo.');return spec.embed;}const embed=dmEmbedFor(raw,typed);if(!embed)throw Error('Informe um Player ID autorizado ou o embed oficial.');return embed};const run=fn=>async()=>{try{await fn()}catch(e){status.textContent=e.message}};actions.append(button('Gerar e usar embed',run(()=>{url.value=make();status.textContent='Embed oficial preenchido para este vídeo. Salve o vínculo para aplicar.'})),button('▶ Testar player',run(()=>onPreview(make()))),button('Salvar Player ID para todos',run(async()=>{const embed=make(),id=new URL(embed).pathname.split('/').pop().replace('.html','');if(!confirm('Confirma que tem autorização para utilizar este Player ID no JOJO Library?'))return;await dmSaveShared(R,id);status.textContent='Player ID salvo na Oracle.';input.value=id;})));pane.append(hint,input,actions,status);root.append(pane);const sync=()=>{pane.hidden=!dmVideoId(url.value);if(!pane.hidden)dmShared(R).then(id=>{if(!input.value)input.value=dailymotionSpec(url.value)?.playerId||id;}).catch(()=>{})};url.addEventListener('input',sync);sync();return pane}
export async function previewDmCandidate(R,c){if(!R.jojoIsAdmin()||!dmVideoId(c.url))return;const [d,body]=dialog('jl32DmPreview','Prévia Dailymotion · '+(c.title||'Candidato'));const url=el('input');url.value=c.url;url.type='url';field(body,'URL do vídeo',url);const area=el('div');const show=src=>{area.replaceChildren();const frame=el('iframe','','jl1921-player');frame.title=c.title||'Prévia';frame.allow='autoplay; fullscreen; picture-in-picture; web-share';frame.allowFullscreen=true;frame.src=src;area.append(frame)};mountDmTools(R,body,url,show).open=true;body.append(link('↗ Abrir no Dailymotion',c.url),area);d.onclose=()=>area.replaceChildren();const spec=await dmPlayback(R,c.url);if(d.open&&spec&&!spec.page)show(spec.embed);else if(d.open)area.textContent='Configure um Player ID autorizado acima para testar a reprodução incorporada.';}

export async function partialSpec(R,raw){
 const url=publicVideo(raw);if(!url)return null;let u=new URL(url),spec=null;const dm=dailymotionSpec(url);
 if(youkuSpec(url))spec={embed:youkuSpec(url).embed};
 else if(biliSpec(url))spec={embed:biliSpec(url).embed};
 else if(dm){spec=await dmPlayback(R,url);if(spec?.page)spec={needsDailymotion:true,publicUrl:spec.publicUrl};}
 else if(u.hostname==='ok.ru')spec={embed:'https://ok.ru/videoembed/'+u.pathname.split('/').filter(Boolean).pop()};
 else if(u.hostname==='archive.org'&&u.pathname.startsWith('/download/'))spec={native:url};
 else if(u.hostname==='archive.org')spec={embed:'https://archive.org/embed/'+u.pathname.split('/').filter(Boolean).pop()};
 else if(u.hostname==='www.bilibili.tv')spec={embed:R.bilibiliEmbedUrl({type:'bilibili',videoId:u.pathname.split('/').filter(Boolean).pop()})};
 else {const id=u.searchParams.get('v')||u.pathname.split('/').filter(Boolean).pop();if(/^[\w-]{11}$/.test(id))spec={embed:'https://www.youtube-nocookie.com/embed/'+id};}
 return spec;
}
export function partialWatchRecord(R,m,r){return {...m,id:m.critic?m.id:'p'+m.id,company:r._company||r.company,date:r.date,title:r.title,event_id:R.watchId(r),video_scope:'match',video_url:publicVideo(m.url),catalogue_partial:!m.critic,from_event:true};}
export async function play(R,m,r){
 const url=publicVideo(m.url),token=R.jojoMemberSession?.token;if(!url||!token||R.state.current!==r)return;
 const spec=await partialSpec(R,url),mod=await import('./watch-room.js?v=2026120242');if(R.state.current!==r||token!==R.jojoMemberSession?.token)return;
 const match=partialWatchRecord(R,m,r);R.close();mod.openWatch(R,match,spec,async()=>r);
}
export async function openPartialEditor(R,c={},event=null,after=()=>{}){
 if(!R.jojoIsAdmin())return;const [d,body]=dialog('jl1921Edit','Vincular luta individual');const token=R.jojoMemberSession?.token;const hints=candidateHints(c,event,R.codes);const runId=Symbol();d._smartRun=runId;let company=field(body,'Empresa',el('select')),date=field(body,'Data do evento',el('input')),choice=field(body,'Evento exato',el('select')),label=field(body,'Nome da luta',el('input')),url=field(body,'URL individual autorizada',el('input')),ref=field(body,'Referência histórica (HTTPS, se aplicável)',el('input')),critic=field(body,'Nota WON / CAGEMATCH cadastrada (opcional)',el('select')),historic=el('input'),verified=el('input');date.type='date';url.type=ref.type='url';for(let x of [historic,verified])x.type='checkbox';const photo=field(body,'Capa da luta (URL HTTPS)',el('input'));photo.type='url';photo.value=safePhoto(c.photo||c.thumbnail||c.thumbnailUrl||c.image)||'';const file=field(body,'Enviar capa (ImgBB)',el('input'));file.type='file';file.accept='image/jpeg,image/png,image/webp';const photoRights=el('input');photoRights.type='checkbox';field(body,'Tenho autorização para usar a capa',photoRights);const previews=el('div');body.append(previews);const cage=field(body,'Nota CAGEMATCH (0–10, opcional)',el('input'));cage.type='number';cage.min=0;cage.max=10;cage.step='.01';cage.value=c.cage??'';const cageRef=field(body,'Referência CAGEMATCH (HTTPS)',el('input'));cageRef.type='url';cageRef.value=c.cageSource||'';field(body,'Luta histórica (exige referência)',historic);field(body,'Confirmei que é a luta individual do evento correto e tenho autorização para compartilhar a fonte',verified);let msg=el('p','','jc-note');msg.setAttribute('role','status');body.append(msg);company.add(new Option('Selecione',''));for(let co of R.codes)company.add(new Option(R.names[co]||co,co));label.value=hints.label;let suggestedTitle=hints.title;const eventTitle=el('input');eventTitle.value=suggestedTitle;field(body,'Nome do show (quando ausente)',eventTitle);choice.parentElement.after(eventTitle.parentElement);const kind=el('select');kind.add(new Option('Show semanal','weekly'));kind.add(new Option('Evento especial / PPV','ppv'));kind.value=suggestEventKind(suggestedTitle);field(body,'Tipo do novo evento',kind);
 const eventRef=el('input');eventRef.type='url';eventRef.value=safePhoto(c.eventReference)||'';field(body,'Referência do evento (HTTPS)',eventRef);const eventRefStatus=el('p','','jc-note');let autoEventRef='',candidateRef='';const refCheck=el('input');refCheck.type='checkbox';field(body,'Conferi a referência do candidato e a data do novo evento',refCheck);refCheck.parentElement.hidden=true;const setEventRef=(value,source)=>{const u=safePhoto(value);if(!u||eventRef.value&&eventRef.value!==autoEventRef)return;if(eventRef.value===u&&autoEventRef===u&&!!candidateRef===(source==='candidate'))return;eventRef.value=u;autoEventRef=u;candidateRef=source==='candidate'?u:'';refCheck.checked=false;refCheck.parentElement.hidden=!candidateRef||!!choice.value;eventRefStatus.textContent=candidateRef?'Referência preenchida com a página do candidato (não é fonte oficial independente). Confira a data e o evento antes de salvar.':'Referência preenchida pelo catálogo/base de notas. Confira a fonte.';};eventRef.addEventListener('input',()=>{autoEventRef='';candidateRef='';refCheck.checked=false;refCheck.parentElement.hidden=true;eventRefStatus.textContent='Referência informada manualmente; confira a identidade.';});
 eventTitle.parentElement.after(kind.parentElement,eventRef.parentElement);
 const pendingEvent=()=>eventTitle.value.trim()&&company.value&&date.value?{title:eventTitle.value.trim(),_company:company.value,date:date.value}:null;url.value=c.url||'';ref.value=c.reference||'';historic.checked=c.historic===true;if(!event){company.value=hints.company;date.value=hints.date;}if(event){company.value=event._company||event.company;date.value=event.date;if(c.editable){company.disabled=true;date.disabled=true;choice.disabled=true;}}let rows=[],rated=[],generation=0,loading=false;
 const valid=()=>d.open&&d._smartRun===runId&&R.jojoIsAdmin()&&token===R.jojoMemberSession?.token;const dmArea=el('div');url.parentElement.after(dmArea);mountVideoSelector(R,dmArea,url);mountDmTools(R,dmArea,url,embed=>previewDmCandidate(R,{url:embed,title:label.value}));
 async function loadRated(){ratingInfo.textContent='Consultando notas da base disponível…';critic.replaceChildren(new Option('Sem nota externa',''));rated=[];let k=choice.value,identity=label.value,version=webVersion,r=rows.find(x=>R.watchId(x)===k)||pendingEvent();if(!r){ratingInfo.textContent='Selecione o evento para buscar notas.';return;}try{let found=await ratingsFor(R,r);if(k){try{const card=await R.jojoAccount('community_rc5_web_card_list',{id:k});const hits=(card.rows||[]).filter(x=>matchLabel(identity,x.label,r));if(hits.length===1){const x=hits[0],v=x.local||{};const hit={id:'card:'+x.id,label:x.label,date:r.date,title:r.title,company:r._company||r.company,event_id:k,externalOnly:true,stars:v.stars,source:v.source,cage:v.cage,cageSource:v.cageSource};const same=found.filter(y=>matchLabel(identity,y.label,r));if(!same.length&&(Number.isFinite(hit.stars)||Number.isFinite(hit.cage)))found.push(hit);else if(same.length===1){const y=same[0];if(!Number.isFinite(y.stars)&&Number.isFinite(hit.stars)&&safePhoto(hit.source)){y.stars=hit.stars;y.source=hit.source;}if(!Number.isFinite(y.cage)&&Number.isFinite(hit.cage)&&safePhoto(hit.cageSource)){y.cage=hit.cage;y.cageSource=hit.cageSource;}}}}catch{}}if(!valid()||version!==webVersion)return;if(!k&&!found.some(x=>matchLabel(label.value,x.label,r))){const matches=(await suggestMatchRatings(R,{company:company.value,date:date.value,label:label.value,event:null})).filter(m=>eventName(m.title)===eventName(eventTitle.value)&&stage(m.title)===stage(eventTitle.value));if(matches.length===1){suggestedTitle=matches[0].title;eventTitle.value=suggestedTitle;r=pendingEvent();found=matches;}}if(!valid()||choice.value!==k||label.value!==identity||version!==webVersion)return;rated=found.filter(x=>matchLabel(label.value,x.label,rows.find(z=>R.watchId(z)===choice.value)||pendingEvent()||{}));for(let x of rated)critic.add(new Option(x.date+' · '+x.title+' · '+x.label+' · '+[Number.isFinite(x.stars)?x.stars+'★ WON':'',Number.isFinite(x.cage)?x.cage+'/10 CAGEMATCH':''].filter(Boolean).join(' · '),x.id));const hits=rated.filter(x=>matchLabel(label.value,x.label,rows.find(z=>R.watchId(z)===choice.value)||pendingEvent()||{}));if(hits.length===1){critic.value=hits[0].id;applyRating(hits[0]);}else ratingInfo.textContent=hits.length?'Mais de uma correspondência; selecione a nota correta.':'Nenhuma nota exata encontrada na base disponível.';}catch(e){if(valid())ratingInfo.textContent='Notas indisponíveis: '+e.message}}
 function applyRating(x){if(!x||!matchLabel(label.value,x.label,rows.find(z=>R.watchId(z)===choice.value)||pendingEvent()||{})){critic.value='';ratingInfo.textContent='Nota incompatível com os participantes.';return;}if(!officialWON&&Number.isFinite(x.stars)&&safePhoto(x.source)&&(manualStars.value===''||Number(manualStars.value)===x.stars&&manualSource.value.trim()===x.source)){officialWON={label:x.label,stars:x.stars,source:x.source};manualStars.value=x.stars;manualSource.value=x.source;}const reference=safePhoto(x.source)||safePhoto(x.cageSource);if(x.eventReference)setEventRef(x.eventReference,'rating');if(reference&&!ref.value){ref.value=reference;historic.checked=Number(x.stars)>=4.5||Number(x.cage)>=8}if(Number.isFinite(x.cage)&&safePhoto(x.cageSource)&&(cage.value===''||Number(cage.value)===x.cage&&cageRef.value.trim()===x.cageSource)){cage.value=x.cage;cageRef.value=x.cageSource;officialCage={value:x.cage,source:x.cageSource}}ratingInfo.textContent=[Number.isFinite(x.stars)?x.stars+'★ WON':'',Number.isFinite(x.cage)?x.cage+'/10 CAGEMATCH':''].filter(Boolean).join(' · ');msg.textContent=historic.checked?'Nota e referência preenchidas. Luta qualificada como histórica. Confira as autorizações.':'Nota e referência preenchidas. Não atinge WON 4,5★ ou CAGEMATCH 8/10; histórico só com justificativa e referência.';}
 const ratingInfo=el('p','','jc-note');critic.parentElement.after(ratingInfo);let officialWON=null,officialCage=null,polls=[];
 const wonStatus=el('p','','jc-note'),cageStatus=el('p','','jc-note');
 wonStatus.setAttribute('role','status');cageStatus.setAttribute('role','status');
 const choices=el('div','','jl32-actions');
 const find=provider=>async()=>{const r=rows.find(z=>R.watchId(z)===choice.value)||pendingEvent();const status=provider==='won'?wonStatus:cageStatus;if(!label.value.trim()){status.textContent='Informe os participantes.';return;}const opts=searchOptions(r||{title:eventTitle.value,_company:company.value,date:date.value},label.value,'notes');const selected=opts[provider==='won'?0:1];if(selected)window.open(selected[1],'_blank','noopener,noreferrer');status.textContent='Confira a nota na pesquisa aberta e preencha nota e referência.';manual.open=true;};
 const findWon=button('WON · busca manual ↗',find('won')),findCage=button('CAGEMATCH · busca manual ↗',find('cage'));
 const manual=el('details','','jc-panel');manual.append(el('summary','Importação manual de notas'));
 const draftReference=field(manual,'Referência exata da luta ou evento CAGEMATCH',el('input'));draftReference.type='url';
 const editHint=el('small','Para digitar uma nota CAGEMATCH, use os campos de nota e referência e confirme a identidade aqui.');manual.append(editHint);
 const manualStars=field(manual,'WON (estrelas na escala original)',el('input'));manualStars.type='number';manualStars.step='any';manualStars.value=c.stars??'';
 const manualSource=field(manual,'Fonte HTTPS da nota WON',el('input'));manualSource.type='url';manualSource.value=c.reference||'';
 const manualConfirm=el('input');manualConfirm.type='checkbox';field(manual,'Conferi a identidade e as referências das notas',manualConfirm);
 const communityInfo=el('p','JOJO · clique em Buscar notas para consultar as avaliações da galera.','jc-note');
 const webInfo=el('p','','jc-note'),webLinks=el('div','','jl32-actions');webInfo.setAttribute('role','status');
 let webVersion=0;
 const searchWeb=button('🔎 Buscar notas agora · base + web',()=>priorityNotes(false));
 const autoWonMatches=()=>officialWON&&manualStars.value!==''&&Number(manualStars.value)===officialWON.stars&&manualSource.value.trim()===officialWON.source;
 ratingInfo.after(manualStars.parentElement,manualSource.parentElement,communityInfo,searchWeb,webInfo,webLinks);
 const external=button('Consultar CAGEMATCH / Matchguide ↗',()=>window.open('https://www.google.com/search?q='+encodeURIComponent(ratingQuery({title:rows.find(x=>R.watchId(x)===choice.value)?.title||eventTitle.value,date:date.value},label.value)),'_blank','noopener,noreferrer'));
 manual.append(external);ratingInfo.after(wonStatus,cageStatus,choices,manual);
 d.onclose=()=>{for(const stop of polls)stop();};
 const coverPreview=el('img','','smart34-cover');coverPreview.alt='Prévia da capa da luta';coverPreview.hidden=true;coverPreview.referrerPolicy='no-referrer';const coverStatus=el('p','','jc-note');function showCover(){const u=safePhoto(photo.value);coverPreview.hidden=!u;if(u){coverPreview.src=u;coverStatus.textContent='Confira se a imagem corresponde à luta e confirme a autorização.';}else{coverPreview.removeAttribute('src');coverStatus.textContent='Sem capa selecionada.';}}coverPreview.onerror=()=>{coverPreview.hidden=true;coverStatus.textContent='Não foi possível carregar a imagem. Use outro endereço ou faça upload.';};photo.addEventListener('input',()=>{photoRights.checked=false;showCover()});showCover();
 let photoSeq=0;const coverResults=el('div','','smart35-covers');
 const dmCover=button('Consultar miniatura do vídeo',()=>findCovers());
 const updateDmCover=()=>{dmCover.hidden=!coverCandidates(url.value).length;photoSeq++;};url.addEventListener('input',()=>{updateDmCover();verified.checked=false;coverResults.replaceChildren();});updateDmCover();
 async function findCovers({commons=false}={}){const seq=++photoSeq,original=photo.value,video=url.value,identity=label.value;coverResults.replaceChildren();coverStatus.textContent='Procurando imagens públicas da luta…';let candidates=coverCandidates(video);if(safePhoto(c.photo||c.thumbnail||c.thumbnailUrl||c.image))candidates.unshift({url:safePhoto(c.photo||c.thumbnail||c.thumbnailUrl||c.image),label:'Imagem do candidato'});const active=()=>valid()&&seq===photoSeq&&video===url.value&&identity===label.value;let accepted=0;
 const add=entry=>new Promise(ok=>{const u=safePhoto(entry.url);if(!u||!active()){ok(false);return;}const img=el('img');img.alt=entry.label;img.referrerPolicy='no-referrer';const card=el('div','','smart35-image');card.append(img,el('small',entry.label),button('Usar esta imagem',()=>{if(!active())return;photo.value=u;photoRights.checked=false;showCover();}));let done=false;const finish=success=>{if(done)return;done=true;clearTimeout(timer);if(success&&active()){coverResults.append(card);accepted++;if(!photo.value&&photo.value===original&&/^Miniatura do vídeo/.test(entry.label)){photo.value=u;photoRights.checked=false;showCover();}}ok(success)};const timer=setTimeout(()=>finish(false),6500);img.onload=()=>finish(img.naturalWidth>=80&&img.naturalHeight>=60);img.onerror=()=>finish(false);img.src=u;});
 await Promise.all(candidates.map(add));if(!active())return;
 if(!accepted&&dailymotionSpec(video)){try{const spec=dailymotionSpec(video),player=spec.playerId||await dmShared(R);if(player&&active()){const q=new URLSearchParams({url:spec.publicUrl,player}),ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),6500);let response;try{response=await fetch('https://www.dailymotion.com/services/oembed?'+q,{signal:ctrl.signal,credentials:'omit'});}finally{clearTimeout(timer)}if(response.ok){const data=await response.json();if(active())await add({url:data.thumbnail_url,label:'Miniatura do vídeo Dailymotion · oEmbed'});}}}catch{}}if(!active())return;
 if(commons&&!accepted&&label.value.trim()){try{const q=new URLSearchParams({action:'query',format:'json',origin:'*',generator:'search',gsrnamespace:'6',gsrlimit:'5',gsrsearch:label.value+' '+eventTitle.value,prop:'imageinfo',iiprop:'url',iiurlwidth:'320'});const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),6500);let response;try{response=await fetch('https://commons.wikimedia.org/w/api.php?'+q,{signal:ctrl.signal,credentials:'omit'});}finally{clearTimeout(timer)}if(response.ok){const data=await response.json();if(active())await Promise.all(Object.values(data.query?.pages||{}).map(p=>add({url:p.imageinfo?.[0]?.thumburl,label:'Wikimedia Commons · '+p.title+' (confira identidade e licença)'})));}}catch{}}
 if(active())coverStatus.textContent=accepted?'Imagens carregadas. Confira se correspondem à luta e se você pode utilizá-las.':'Nenhuma imagem pública carregou. Use os atalhos de pesquisa ou envie uma capa autorizada.';
 }
 const searchPhoto=button('🖼 Buscar imagens da luta',()=>{const r=rows.find(x=>R.watchId(x)===choice.value)||{title:eventTitle.value,_company:company.value,date:date.value};if(!label.value.trim()){coverStatus.textContent='Informe o nome da luta.';return;}previews.replaceChildren(linkGroup(r,label.value));findCovers({commons:true});});photo.parentElement.after(searchPhoto,coverPreview,coverStatus,coverResults,previews);const quick=el('div','','smart34-quick');quick.append(button('🔎 Identificar evento',()=>identify()),button('↻ Buscar notas agora',()=>priorityNotes()),findWon,findCage,button('🖼 Buscar capa',()=>{searchPhoto.click();photo.scrollIntoView({block:'center'})}));body.prepend(quick);

 body.append(button('Hospedar capa no ImgBB',async()=>{try{const f=file.files[0];if(!photoRights.checked||!f||f.size>2*1024*1024||!['image/jpeg','image/png','image/webp'].includes(f.type))throw Error('Escolha imagem autorizada de até 2 MB.');const key=R.jojoPromptMaster('Master Key para hospedar a imagem');if(!key)return;const image=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(String(reader.result).split(',')[1]);reader.onerror=no;reader.readAsDataURL(f)});const res=await fetch(R.state.eventEditApi+'/api/jojo-monitor/thumbnails/upload',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,rightsConfirmed:true,image})});const data=await res.json();if(!res.ok||!safePhoto(data.url))throw Error(data.message||'Upload falhou');if(valid()){photo.value=data.url;showCover();msg.textContent='Capa hospedada. Salve a luta.'}}catch(e){msg.textContent=e.message}}));critic.onchange=()=>applyRating(rated.find(x=>x.id===critic.value));const clearAuto=()=>{webVersion++;searchWeb.disabled=false;webInfo.textContent='';webLinks.replaceChildren();communityInfo.textContent='JOJO · identidade alterada; consulte novamente.';for(const stop of polls)stop();polls=[];officialWON=null;officialCage=null;manualStars.value='';manualSource.value='';manualConfirm.checked=false;draftReference.value='';wonStatus.textContent='';cageStatus.textContent='';critic.value='';rated=[];cage.value='';cageRef.value='';ref.value='';historic.checked=false;ratingInfo.textContent='Identidade alterada: busque notas novamente.'};label.addEventListener('input',clearAuto);choice.onchange=()=>{verified.checked=false;clearEventEvidence();const r=rows.find(x=>R.watchId(x)===choice.value);if(r){eventTitle.value=r.title;setEventRef(r.official_url||r.reference||r.eventReference,'catalogue');}else if(eventKey(eventTitle.value)===eventKey(hints.title)&&company.value===hints.company&&date.value===hints.date)setEventRef(candidateEventReference(c,hints),'candidate');for(const control of [kind,eventRef])control.parentElement.hidden=!!choice.value;eventRefStatus.hidden=!!choice.value;refCheck.parentElement.hidden=!!choice.value||!candidateRef;clearAuto();loadRated()};
 async function load(){
  const n=++generation;rows=[];choice.replaceChildren(new Option('Selecione o evento existente ou preencha um novo',''));
  if(!company.value||!date.value){loading=false;return}
  loading=true;msg.textContent='Consultando catálogo…';
  try{
   const when=date.value, co=company.value, proposed=eventTitle.value;
   const codes=[co,...eventCompanies(proposed,R.codes).filter(x=>x!==co)];
   const lists=await Promise.all(codes.map(async x=>(await R.jl162Rows(x)).filter(r=>r.date===when&&!R.jojoScheduleSuppressed(r)).map(r=>({...r,_company:x}))));
   if(!valid()||generation!==n)return;
   rows=[...new Map(lists.flat().map(r=>[R.watchId(r),r])).values()];
   for(const r of rows)choice.add(new Option(r.title+' · '+(R.names[r._company]||r._company)+' · '+r.date,R.watchId(r)));
   if(event&&event.date===when&&(event._company||event.company)===co)choice.value=R.watchId(event);
   if(!choice.value&&proposed.trim()){
    const hits=resolveCandidates({title:proposed,company:co,date:when,eventId:hints.date===when&&hints.company===co?hints.eventId:''},rows);
    if(hits.length===1)choice.value=R.watchId(hits[0]);
   }
   for(const control of [kind,eventRef])control.parentElement.hidden=!!choice.value;eventRefStatus.hidden=!!choice.value;refCheck.parentElement.hidden=!!choice.value||!candidateRef;
   msg.textContent=choice.value?'Evento existente identificado.':rows.length?'Selecione o evento correto ou informe os dados de um novo.':'Preencha a referência do evento para cadastrá-lo junto com a luta.';
   const chosen=rows.find(x=>R.watchId(x)===choice.value);if(chosen){eventTitle.value=chosen.title;kind.value=suggestEventKind(chosen.title);setEventRef(chosen.official_url||chosen.reference||chosen.eventReference,'catalogue');}await loadRated();
  }catch(e){if(valid())msg.textContent=e.message}
  finally{if(n===generation)loading=false}
 }
 const clearEventEvidence=()=>{eventRef.value='';autoEventRef='';candidateRef='';refCheck.checked=false;refCheck.parentElement.hidden=true;eventRefStatus.textContent='Identidade alterada: confira a referência.';verified.checked=false;};company.onchange=date.onchange=()=>{matchesBox.replaceChildren();identityStatus.textContent='Identidade alterada: confira o evento.';clearAuto();clearEventEvidence();identify()};
 eventTitle.onchange=()=>{matchesBox.replaceChildren();kind.value=suggestEventKind(eventTitle.value);clearAuto();clearEventEvidence();identify()};
 const matchesBox=el('div','','smart34-matches'),identityStatus=el('p','','jc-note');identityStatus.setAttribute('role','status');quick.after(identityStatus,matchesBox);let identifySeq=0,identifying=false;
 async function identify(){if(!valid())return;const seq=++identifySeq;identifying=true;matchesBox.replaceChildren();identityStatus.textContent='Procurando evento no catálogo…';const currentHints=!eventTitle.value&&label.value?candidateHints({title:label.value,url:url.value},null,R.codes):hints;const h={...currentHints,title:eventTitle.value||currentHints.title,company:company.value||currentHints.company,date:date.value||currentHints.date};if(!eventTitle.value&&h.title){eventTitle.value=h.title;kind.value=suggestEventKind(h.title);if(!company.value&&h.company)company.value=h.company;if(!date.value&&h.date)date.value=h.date;if(currentHints.label)label.value=currentHints.label;}if(eventTitle.value&&eventTitle.value!==hints.title){h.year=eventTitle.value.match(/\b(?:19|20)\d{2}\b/)?.[0]||'';h.eventId='';h.dates=[];}const snapshot=[company.value,date.value,eventTitle.value,label.value].join('|');try{const codes=h.company?[h.company]:R.codes;const lists=await Promise.allSettled(codes.map(async co=>(await R.jl162Rows(co)).filter(x=>!R.jojoScheduleSuppressed(x)).map(x=>({...x,_company:co}))));if(!valid()||seq!==identifySeq||snapshot!==[company.value,date.value,eventTitle.value,label.value].join('|'))return;const found=[...new Map(lists.flatMap(x=>x.status==='fulfilled'?x.value:[]).map(x=>[R.watchId(x),x])).values()];let hits=resolveCandidates(h,found);let refs=[];try{const resp=await fetch('./ppv_audit.json',{cache:'no-store'});if(resp.ok)refs=referenceCandidates(h,(await resp.json()).references||[]);}catch{}if(!valid()||seq!==identifySeq||snapshot!==[company.value,date.value,eventTitle.value,label.value].join('|'))return;
 if(hits.length>1&&new Set(hits.map(r=>r.date+'|'+eventKey(r.title)+'|'+stage(r.title))).size===1){const ids=new Set(refs.map(r=>r.eventId).filter(Boolean));const canonical=hits.filter(r=>ids.has(r.id));if(canonical.length===1)hits=canonical;}
 if(!hits.length)hits=refs.filter(r=>!r.eventId||!found.some(x=>x.id===r.eventId));
 const apply=async r=>{if(!valid()||seq!==identifySeq||[company.value,date.value,eventTitle.value,label.value].join('|')!==snapshot)return;if(date.value&&date.value!==r.date||company.value&&company.value!==r._company)clearAuto();company.value=r._company;date.value=r.date;eventTitle.value=r.title;kind.value=suggestEventKind(r.title);const matchingRef=refs.find(x=>x.eventId===r.id)||refs.find(x=>x.date===r.date&&x._company===r._company&&eventKey(x.title)===eventKey(r.title)&&stage(x.title)===stage(r.title));setEventRef(r.official_url||r.reference||r.eventReference||matchingRef?.official_url,'catalogue');await load();if(!valid())return;if(!r._referenceOnly&&rows.some(x=>R.watchId(x)===R.watchId(r))&&choice.value!==R.watchId(r)){choice.value=R.watchId(r);await loadRated();}identityStatus.textContent=r._referenceOnly?'Referência histórica encontrada: '+r.title+' · '+r.date+' · evento ainda não cadastrado; confirme a fonte.':'Evento identificado: '+r.title+' · '+r.date+' · confira antes de salvar.';matchesBox.replaceChildren();};
 if(hits.length===1&&lists.every(x=>x.status==='fulfilled'))await apply(hits[0]);else if(hits.length){identityStatus.textContent='Possíveis eventos: escolha a data/noite correta.';for(const r of hits.slice(0,30))matchesBox.append(button(r.title+' · '+r.date+' · '+r._company,()=>apply(r)));}else{identityStatus.textContent=lists.some(x=>x.status==='rejected')?'Catálogo parcialmente indisponível; confira manualmente.':h.date&&h.company&&h.title?'Empresa, data e nome extraídos do candidato. Evento não cadastrado: confira uma referência antes de salvar.':'Evento não identificado no catálogo ou auditoria. Confira os dados sugeridos.';if(h.date&&h.company){await load();if(!valid()||seq!==identifySeq)return;if(!choice.value&&h.title&&eventKey(eventTitle.value)===eventKey(currentHints.title)&&company.value===currentHints.company&&date.value===currentHints.date)setEventRef(candidateEventReference({...c,url:c.url||url.value},currentHints),'candidate');}const e={title:eventTitle.value,_company:company.value,date:date.value};if(e.title)matchesBox.append(linkGroup(e,'','card'));}
 }catch(e){if(valid()&&seq===identifySeq)identityStatus.textContent=e.message;}finally{if(seq===identifySeq)identifying=false;}}
 let priorityBusy=false;
 async function priorityNotes(auto=false){
  if(!valid()||priorityBusy)return;
  const k=choice.value,identity=label.value,version=webVersion;
  const active=()=>valid()&&choice.value===k&&label.value===identity&&webVersion===version;
  priorityBusy=true;searchWeb.disabled=true;webInfo.textContent='Consultando notas registradas…';
  try{
   await loadRated();if(!active())return;
   if(manualStars.value!==''&&cage.value!==''){webInfo.textContent='Notas encontradas na base.';return;}
   const r=rows.find(z=>R.watchId(z)===k)||pendingEvent();
   if(!r||!identity.trim()){webInfo.textContent='Confirme evento, data e participantes.';return;}
   if(auto){webInfo.textContent='Base local consultada. Clique em Buscar notas agora para pesquisar na web, ou importe um resultado local.';return;}
   const draft={company:r._company||r.company||company.value,date:r.date,title:r.title,kind:kind.value};
   let mid='';if(k){try{const card=await R.jojoAccount('community_rc5_web_card_list',{id:k});const hits=(card.rows||[]).filter(x=>matchLabel(identity,x.label,r));if(hits.length===1)mid=hits[0].id;}catch{}}
   if(!active())return;
   const id=mid?k:'preview:'+String(Date.now())+':'+Math.random().toString(36).slice(2);
   const data=await refreshLocal(R,id,'',msg=>{if(active())webInfo.textContent=msg;},mid?'matches':'preview',mid?{priority_match:mid}:{priority_match:identity,draft});
   if(!active())return;await loadRated();if(!active())return;
   const v=data.scan?.candidate||{};let n=0;
   if(manualStars.value===''&&Number.isFinite(v.stars?.value)&&safePhoto(v.stars.reference)){manualStars.value=v.stars.value;manualSource.value=v.stars.reference;n++;}
   if(cage.value===''&&Number.isFinite(v.cage?.value)&&safePhoto(v.cage.reference)){cage.value=v.cage.value;cageRef.value=v.cage.reference;n++;}
   if(n){manual.open=true;manualConfirm.checked=false;}
   webInfo.textContent=(data.scan?.message||data.scan?.state||'Consulta sem confirmação.')+' · '+(n?'Confira e confirme as propostas. ':'')+(manualStars.value===''?'WON ausente. ':'WON preenchido. ')+(cage.value===''?'CAGEMATCH ausente; use a captura local.':'CAGEMATCH preenchido.');
  }catch(e){if(active())webInfo.textContent='Consulta indisponível: '+e.message;}finally{priorityBusy=false;searchWeb.disabled=false;}
 }
 const localImport=el('div');
 function rebuildImport(){localImport.replaceChildren(ratingImportBox({event:{get title(){return eventTitle.value},get date(){return date.value}},label:()=>label.value,stars:manualStars,source:manualSource,cage,cageSource:cageRef,status:webInfo,valid,onFill:()=>{manual.open=true;manualConfirm.checked=false;officialWON=null;officialCage=null;}}));}
 rebuildImport();for(const x of [label,eventTitle,date,company,choice])x.addEventListener('change',rebuildImport);
 // The query link is rebuilt after automatic identity resolution too.
 localImport.addEventListener('pointerenter',()=>{const a=localImport.querySelector('a');if(a)a.href='https://www.google.com/search?q='+encodeURIComponent(ratingQuery({title:eventTitle.value,date:date.value},label.value));});

 const group=(title,items)=>{const section=el('section','','smart34-section');section.append(el('h3',title));for(const item of items)if(item)section.append(item);body.append(section);return section;};
 const photoUpload=[...body.children].find(x=>x.tagName==='BUTTON'&&x.textContent==='Hospedar capa no ImgBB');
 group('1 · Identidade da luta',[company.parentElement,date.parentElement,choice.parentElement,eventTitle.parentElement,kind.parentElement,eventRef.parentElement,eventRefStatus,refCheck.parentElement,label.parentElement]);
 group('2 · Vídeo individual',[url.parentElement,dmArea]);
 group('3 · Capa da luta',[photo.parentElement,dmCover,searchPhoto,coverPreview,coverStatus,coverResults,previews,file.parentElement,photoRights.parentElement,photoUpload]);
 group('4 · Notas e referências',[critic.parentElement,ratingInfo,wonStatus,cageStatus,choices,manualStars.parentElement,manualSource.parentElement,manual,communityInfo,searchWeb,webInfo,webLinks,localImport,cage.parentElement,cageRef.parentElement,ref.parentElement,historic.parentElement]);
 group('5 · Confirmar vínculo',[verified.parentElement,msg]);
 const save=button('Confirmar e salvar luta',async()=>{
  if(!valid())return;save.disabled=true;
  try{
   if(loading||identifying)throw Error('Aguarde a consulta ao catálogo.');
   let r=rows.find(x=>R.watchId(x)===choice.value);
   const proposal=pendingEvent();
   const chosen=label.value.trim(), video=publicVideo(url.value.trim());
   if(!chosen)throw Error('Informe o nome da luta.');
   if(!video)throw Error('Informe uma URL autorizada de vídeo individual.');
   if(!verified.checked)throw Error('Confirme a identidade da luta e a autorização da fonte.');
   if(photo.value&&(!safePhoto(photo.value)||!photoRights.checked))throw Error('Confirme a autorização da capa HTTPS.');
   if(historic.checked&&!safePhoto(ref.value.trim()))throw Error('Informe a referência histórica.');
   if(!r){
    if(!proposal)throw Error('Informe empresa, data e nome do novo evento.');
    if(rows.some(x=>eventName(x.title)===eventName(proposal.title)&&stage(x.title)===stage(proposal.title)))throw Error('Selecione explicitamente o evento correspondente no catálogo.');
    if(!safePhoto(eventRef.value.trim()))throw Error('Informe a referência HTTPS do novo evento.');if(candidateRef&&safePhoto(eventRef.value)===candidateRef&&!refCheck.checked)throw Error('Confira a referência do candidato e confirme a data do novo evento.');
   }
   const target=r||proposal, co=target._company||target.company;
   const picked=rated.find(x=>x.id===critic.value);
   if(critic.value&&(!picked||!matchLabel(chosen,picked.label,target)||picked.date!==target.date))throw Error('A nota selecionada não corresponde à luta e à data.');
   const stars=manualStars.value!==''&&(manualConfirm.checked||autoWonMatches()||c.editable&&Number(manualStars.value)===c.stars)?{stars:Number(manualStars.value),source:manualSource.value.trim(),label:chosen}:officialWON||picked;
   if(manualStars.value!==''&&!manualConfirm.checked&&!autoWonMatches()&&(!c.editable||Number(manualStars.value)!==c.stars||manualSource.value.trim()!==c.reference))throw Error('Confirme a verificação da nota WON manual.');
   if(cage.value!==''&&!manualConfirm.checked&&!(officialCage&&Number(cage.value)===officialCage.value&&cageRef.value.trim()===officialCage.source)&&!(c.editable&&Number(cage.value)===c.cage&&cageRef.value.trim()===c.cageSource))throw Error('Confirme a verificação da nota CAGEMATCH manual em Importação manual de notas.');
   if(stars&&Number.isFinite(stars.stars)&&!safePhoto(stars.source))throw Error('Informe a referência HTTPS da nota WON.');
   if(r)await R.jcCall('sync',{events:[R.jcMeta(r)]});
   if(!valid())return;
   const result=await api(R,'save',{
    event_id:r?R.watchId(r):null,newEvent:r?null:{company:co,title:target.title,date:target.date,kind:kind.value,reference:eventRef.value.trim()},
    id:c.editable?c.id:null,date:target.date,label:chosen,url:video,
    photo:photo.value.trim(),photoAuthorized:photoRights.checked,historic:historic.checked,reference:ref.value.trim(),
    critic_id:r&&picked?.event_id===R.watchId(r)&&!picked.externalOnly&&picked.stars>=4.5&&picked.label.trim().toLowerCase()===chosen.toLowerCase()?picked.id:null,
    cage:cage.value===''?null:Number(cage.value),cageSource:cageRef.value.trim(),manualCage:manualConfirm.checked,
    externalStars:Number.isFinite(stars?.stars)?stars.stars:null,externalStarsSource:stars?.source||'',
    ratingIdentity:stars?{label:chosen,date:target.date,company:co}:null,verifiedMatch:true,authorized:true
   });
   if(!valid())return;
   if(result.event)r=rememberManualEvent(R,result.event);
   if(!r)throw Error('A Oracle não confirmou o cadastro do evento.');
   d.close();after(r);refreshAfterPartial(R,r).catch(console.warn);
   if(result.metadata_queued){const old=document.getElementById('jl36Saved');old?.remove();const notice=el('div','Luta salva · evento na fila prioritária de card e notas.','jc-panel');notice.id='jl36Saved';notice.setAttribute('role','status');Object.assign(notice.style,{position:'fixed',bottom:'18px',right:'18px',zIndex:'10000',maxWidth:'min(420px,90vw)',background:'#292331',padding:'12px',boxShadow:'0 3px 15px #0008'});document.body.append(notice);setTimeout(()=>notice.remove(),5000);}
  }catch(e){if(valid())msg.textContent=e.message}
  finally{save.disabled=false}
 },'act primary');body.append(save);if(event)await load();else if(hints.title)await identify();else if(hints.date&&hints.company)await load();if(valid()&&c.url&&!c.editable&&label.value.trim()){if(!photo.value)searchPhoto.click();if((choice.value||pendingEvent())&&(manualStars.value===''||cage.value===''))priorityNotes(true);}}
export async function renderPartial(R,r){let root=R.$('jl1921Partial'),empty=R.$('stPlayerEmpty');if(!root||!empty)return;empty.closest('.screen')?.classList.remove('jl33-has-matches');const title=empty.querySelector('h2'),normal='Este evento ainda não está disponível na biblioteca.';if(title)title.textContent=normal;root.hidden=true;root.replaceChildren();let token=R.jojoMemberSession?.token;if(!token)return;let full=R.jlHasVideo(r);let anchor=R.$('jl35PartialAnchor');if(!anchor){anchor=el('span');anchor.id='jl35PartialAnchor';anchor.hidden=true;root.before(anchor);}anchor.after(root);let valid=()=>R.state.current===r&&token===R.jojoMemberSession?.token;try{const result=await api(R,'list',{event_id:R.watchId(r)});if(!valid())return;let all=result.rows||[],shown=visibleMatches(all,full);if(!full&&shown.length&&title){title.textContent='Show completo indisponível · lutas disponíveis abaixo';empty.closest('.screen')?.classList.add('jl33-has-matches');}const notes=result.ratings||[];for(const m of shown){const hits=notes.filter(n=>matchLabel(m.label,n.label,r));if(hits.length===1)m.label=hits[0].label;}root.hidden=false;if(!full&&shown.length){const meta=R.$('shade')?.querySelector('.st11-meta-actions');if(meta&&!meta.closest('.j20-viewer'))meta.after(root);}
 const grouped=new Map();for(const m of shown){const k=[...grouped.keys()].find(k=>matchLabel(m.label,grouped.get(k).label,r))||matchIdentity(m.label,r)||matchNorm(m.label);if(!grouped.has(k))grouped.set(k,{...m,alternates:[]});else if(grouped.get(k).url!==m.url){const first=grouped.get(k);first.alternates.push(m);if(!first.photo&&m.photo)first.photo=m.photo;if(!Number.isFinite(first.cage)&&Number.isFinite(m.cage)){first.cage=m.cage;first.cageSource=m.cageSource}if(!Number.isFinite(first.stars)&&Number.isFinite(m.stars)){first.stars=m.stars;first.reference=m.reference}}}
 const registry=el('div','','jl33-registry');root.append(registry);renderEventRegistry(R,registry,r,[...grouped.values()],notes,full,(m)=>{if(valid())play(R,m,r).catch(e=>alert(e.message))},()=>{if(valid())openSync(R,r,()=>renderPartial(R,r))},valid,async video=>{
  if(!valid()||!video?.editable||!video.id)throw Error('Esta luta não possui um vínculo editável.');
  await api(R,'remove',{event_id:R.watchId(r),id:video.id});
  await renderPartial(R,r);
  refreshAfterPartial(R,r).catch(console.warn);
 });
 if(R.jojoIsAdmin()){const smart=el('details','','jc-panel');smart.append(el('summary','Smart Match · acompanhamento automático'));const smartInfo=el('p','Consultando fila…','jc-note');smart.append(smartInfo);root.append(smart);const refreshSmart=async()=>{try{const x=await api(R,'smart_status',{event_id:R.watchId(r)});if(!valid())return;const terms={pending:'Pendente',complete:'Completo',partial:'Parcial',published:'Publicado',saved:'Salva',review:'Revisão necessária',not_found:'Fonte não encontrada',waiting_authorized:'Aguardando fonte autorizada',catalogue_cover:'Gerenciada pelo catálogo',local_missing:'Sem nota local',done:'Consultado',working:'Em andamento',error:'Erro',deferred:'Adiado',preserved:'Preservado',local_review:'Revisão local'};const tr=v=>terms[v]||String(v||'Pendente');smartInfo.textContent=x.queued?'Card: '+tr(x.card)+' ('+tr(x.card_job)+') · WON: '+tr(x.won)+' · CAGEMATCH geral: '+tr(x.show)+' · Capa: '+tr(x.cover):'Este evento ainda não está na fila Smart Match.';if(x.cover_proposal?.reference&&safePhoto(x.cover_proposal.reference)&&!smart.querySelector('a'))smart.append(link('Conferir imagem candidata · '+x.cover_proposal.license,x.cover_proposal.reference));}catch(e){if(valid())smartInfo.textContent='Fila indisponível: '+e.message;}};smart.append(button('Atualizar situação',refreshSmart));smart.addEventListener('toggle',()=>{if(smart.open)refreshSmart()});const admin=el('div','','jl32-actions jl32-admin');const syncInfo=el('p','','jc-note');const sync=button('🔎 Notas locais / pesquisas grátis',()=>openSync(R,r,()=>renderPartial(R,r)));admin.append(sync,syncInfo,button('Gerenciar card e notas',()=>openSync(R,r,()=>renderPartial(R,r))));admin.append(button('+ Vincular luta individual',()=>openPartialEditor(R,{},r,()=>renderPartial(R,r))));
 const removeShow=button('🗑 Excluir evento (show/PPV)',async()=>{
  if(!valid()||!confirm('Excluir “'+r.title+'” da Biblioteca para todos os membros? O evento some do catálogo, mas os registros de origem e históricos serão preservados. A administração poderá restaurá-lo.'))return;
  removeShow.disabled=true;
  try{
   const response=await fetch('https://jojovendas.vercel.app/api/library/catalog/hidden-events',{
    method:'POST',cache:'no-store',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},
    body:JSON.stringify({event_key:R.watchId(r),company:r._company||r.company||'',event_date:r.date||'',title:r.title||'',hidden:true})
   });
   const data=await response.json().catch(()=>({}));
   if(!response.ok||data.success!==true)throw Error(data.message||'A API não confirmou a exclusão do show.');
   r._hidden=true;
   R.close?.();
   await R.pick(R.state.company);
   const notice=document.createElement('p');notice.className='jc-note';notice.setAttribute('role','status');notice.textContent='Evento excluído da Biblioteca para todos os membros. Registros e histórico preservados.';
   document.body.append(notice);setTimeout(()=>notice.remove(),7000);
  }catch(error){if(valid())alert('Não foi possível excluir o show: '+error.message);removeShow.disabled=false;}
 },'act danger');
 registry.append(removeShow);
 const restorePanel=el('details','','jc-panel'),restoreInfo=el('p','','jc-note'),restoreRows=el('div');
 restorePanel.append(el('summary','Restaurar shows excluídos da Biblioteca'),restoreInfo,button('Carregar shows excluídos',async()=>{
  restoreInfo.textContent='Consultando shows excluídos…';restoreRows.replaceChildren();
  try{
   const response=await fetch('https://jojovendas.vercel.app/api/library/catalog/hidden-events',{cache:'no-store'});
   const data=await response.json().catch(()=>({}));
   if(!response.ok||data.success!==true)throw Error(data.message||'Não foi possível carregar a lista.');
   const items=data.events||[];restoreInfo.textContent=items.length+' show(s) excluído(s).';
   if(!items.length)restoreRows.append(el('p','Nenhum show excluído.','jc-note'));
   for(const item of items){
    const line=el('div','','reviewRow');
    line.append(el('span',[item.title,item.company,item.event_date].filter(Boolean).join(' · ')));
    line.append(button('Restaurar',async()=>{
     if(!confirm('Restaurar “'+item.title+'” na Biblioteca para todos os membros?'))return;
     try{
      const result=await fetch('https://jojovendas.vercel.app/api/library/catalog/hidden-events',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify({event_key:item.event_key,hidden:false})});
      const body=await result.json().catch(()=>({}));
      if(!result.ok||body.success!==true)throw Error(body.message||'Não foi possível restaurar o show.');
      line.remove();restoreInfo.textContent='Show restaurado. Atualizando catálogo…';await R.pick(R.state.company);
     }catch(error){alert('Falha ao restaurar show: '+error.message);}
    }));
    restoreRows.append(line);
   }
  }catch(error){restoreInfo.textContent=error.message;}
 }));
 restorePanel.append(restoreRows);
 root.append(admin,restorePanel);let managed=el('details','','jc-panel');managed.append(el('summary','Gerenciar lutas vinculadas · '+all.length));for(let m of all.filter(x=>x.editable)){let line=el('div','','reviewRow');line.append(el('span',m.label+(shown.includes(m)?'':' · oculta quando o show completo está disponível')),button('Editar',()=>openPartialEditor(R,m,r,()=>renderPartial(R,r))),button('Remover',async()=>{if(!confirm('Remover este vínculo de luta individual?'))return;try{await api(R,'remove',{event_id:R.watchId(r),id:m.id});renderPartial(R,r);refreshAfterPartial(R,r).catch(console.warn)}catch(e){alert(e.message)}}));managed.append(line)}root.append(managed)}
 }catch(e){if(valid()&&R.jojoIsAdmin()){root.hidden=false;root.append(el('p','Lutas individuais: '+e.message+' · confira a API Oracle.','jc-note'))}}}
async function candidateKeyHash(value){const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));return [...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join('');}
async function historicalCandidateKey(candidate){
 const url=publicVideo(candidate.url);if(!url)throw Error('URL de candidato inválida');
 // Stable identity is the canonical video URL, not the mutable title.
 return candidateKeyHash('JOJO-HISTORICAL-SOURCE-V2\n'+url);
}
async function legacyHistoricalCandidateKey(candidate){
 const title=String(candidate.title||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
 const url=publicVideo(candidate.url);if(!url)throw Error('URL de candidato inválida');
 return candidateKeyHash(title+'\n'+url);
}
async function detectAlreadyLinkedCandidates(R,candidates,token){
 const companyRows=new Map(),groups=new Map(),linked=new Set();
 for(const c of candidates){
  try{
   const hints=candidateHints(c,null,R.codes);
   if(!hints.company||!hints.date||!hints.title)continue;
   if(!companyRows.has(hints.company))companyRows.set(hints.company,await R.jl162Rows(hints.company));
   if(token!==R.jojoMemberSession?.token||!R.jojoIsAdmin())return linked;
   const hits=resolveCandidates(hints,companyRows.get(hints.company));
   if(hits.length!==1)continue;
   const event=hits[0],eventKey=String(event.id||R.watchId({...event,_company:hints.company}));
   if(!groups.has(eventKey))groups.set(eventKey,{event:{...event,_company:hints.company},company:hints.company,candidates:[]});
   groups.get(eventKey).candidates.push(c);
  }catch(_){}
 }
 for(const group of groups.values()){
  try{
   const eventId=R.watchId(group.event),known=[];
   for(const source of group.event.sources||[]){const url=source.url||R.jl164Url(source);if(url)known.push(url);}
   let partialRows=[];try{const partial=await R.jojoAccount('community_critic_partial_list',{event_id:eventId});partialRows=partial.rows||[];}catch(_){}
   for(const item of partialRows){if(item.url)known.push(item.url);}
   const keys=new Set(known.map(publicVideo).filter(Boolean));
   for(const c of group.candidates){const url=publicVideo(c.url);if(url&&keys.has(url))linked.add(c._jojoCandidateKey);}
  }catch(_){}
  if(token!==R.jojoMemberSession?.token||!R.jojoIsAdmin())return linked;
 }
 return linked;
}
export function installPartial(R){let root=R.$('jl1921Collector');if(!root||root.dataset.ready)return;root.dataset.ready='1';let body=R.$('jl1921Candidates'),status=R.$('jl1921Status'),search=R.$('jl1921Search'),filter=R.$('jl1921Scope');let all=[],page=0,doneKeys=new Set(),persistenceReady=false;function draw(){if(!R.jojoIsAdmin())return;body.replaceChildren();let q=search.value.toLowerCase().trim(),rows=all.filter(x=>(!q||(x.title+' '+x.origin).toLowerCase().includes(q))&&(!filter.value||x.scope===filter.value));let count=Math.max(1,Math.ceil(rows.length/25));page=Math.min(page,count-1);body.append(el('p',rows.length+' candidatos · página '+(page+1)+'/'+count+' · nenhum aprovado automaticamente','jc-note'));for(let c of rows.slice(page*25,page*25+25)){let row=el('div','','reviewRow jl1921-match');const linkBtn=link('↗ Conferir candidato',publicVideo(c.url));
const searchText=[String(c.title||''),String(c.origin||''),'wrestling match'].filter(Boolean).join(' ');
const googleCage=link('🔎 Google · nota CAGEMATCH','https://www.google.com/search?q='+encodeURIComponent(searchText+' CAGEMATCH match rating'));
const googleWon=link('🔎 Google · nota WON','https://www.google.com/search?q='+encodeURIComponent(searchText+' Wrestling Observer Newsletter star rating'));
const bindBtn=button('Vincular somente a luta',()=>openPartialEditor(R,c,null,()=>{status.textContent='Vínculo salvo na Oracle. Consulte o acompanhamento Smart Match no evento; fonte do show completo preservada.'}),'act primary');
const doneBtn=button('✓ Já adicionada',async()=>{if(!R.jojoIsAdmin()||doneBtn.disabled)return;if(!persistenceReady){status.textContent='A persistência ainda não está instalada na API Oracle. Aplique o patch backend complementar.';return;}if(!confirm('Marcar este vídeo como já adicionado? A fonte sairá da fila permanentemente, sem aprovar/publicar vídeo nem criar vínculo.'))return;doneBtn.disabled=true;try{await R.jojoAccount('historical_candidate_mark',{candidateKey:c._jojoCandidateKey});doneKeys.add(c._jojoCandidateKey);all=all.filter(x=>x._jojoCandidateKey!==c._jojoCandidateKey);status.textContent='Fonte marcada como já adicionada; não voltará a aparecer. Nenhum vínculo ou publicação foi criado.';draw()}catch(e){status.textContent='Não foi possível salvar: '+e.message;doneBtn.disabled=false;}});
const excludeBtn=button('✕ Excluir fonte definitivamente',async()=>{if(!R.jojoIsAdmin()||excludeBtn.disabled)return;if(!persistenceReady){status.textContent='A persistência Oracle ainda não está disponível; a exclusão não foi salva.';return;}if(!confirm('Excluir permanentemente este vídeo da coleta? A mesma URL não será importada novamente, mesmo que o título mude. Nenhum outro vídeo do perfil será excluído.'))return;excludeBtn.disabled=true;try{await R.jojoAccount('historical_candidate_mark',{candidateKey:c._jojoCandidateKey});doneKeys.add(c._jojoCandidateKey);all=all.filter(x=>x._jojoCandidateKey!==c._jojoCandidateKey);status.textContent='Fonte excluída permanentemente da fila. Outros vídeos do perfil continuam elegíveis.';draw()}catch(e){status.textContent='Não foi possível excluir: '+e.message;excludeBtn.disabled=false;}});
row.append(el('strong',c.title),el('small',(c.scope==='match'?'Possível luta individual':'Tipo não confirmado')+' · '+(c.origin||'')+(c.duration?' · '+Math.round(c.duration/60)+' min':'')),linkBtn,googleCage,googleWon,bindBtn,doneBtn,excludeBtn);body.append(row)}let nav=el('div','','reviewRow');let prev=button('Anterior',()=>{page--;draw()}),next=button('Próxima',()=>{page++;draw()});prev.disabled=page===0;next.disabled=page+1>=count;nav.append(prev,next);body.append(nav)}
 async function refresh(){if(!R.jojoIsAdmin())return;let token=R.jojoMemberSession?.token;status.textContent='Consultando o último relatório…';try{let res=await fetch('./historical_candidates.json',{cache:'no-store'});if(!res.ok)throw Error('Relatório indisponível');let data=await res.json();if(token!==R.jojoMemberSession?.token||!R.jojoIsAdmin())return;const candidates=(data.individualCandidates||[]).filter(x=>publicVideo(x.url));doneKeys=new Set();persistenceReady=false;try{const saved=await R.jojoAccount('historical_candidate_list');if(token!==R.jojoMemberSession?.token||!R.jojoIsAdmin())return;doneKeys=new Set((saved.keys||[]).filter(k=>/^[a-f0-9]{64}$/.test(k)));persistenceReady=true;}catch(e){console.warn('Persistência Já adicionada ainda não instalada:',e.message)}const keyed=[];for(const c of candidates){try{c._jojoCandidateKey=await historicalCandidateKey(c);c._jojoLegacyCandidateKey=await legacyHistoricalCandidateKey(c);keyed.push(c)}catch(e){console.warn('Chave de candidato ignorada',e.message)}}const linkedKeys=await detectAlreadyLinkedCandidates(R,keyed,token);all=keyed.filter(c=>!doneKeys.has(c._jojoCandidateKey)&&!doneKeys.has(c._jojoLegacyCandidateKey)&&!linkedKeys.has(c._jojoCandidateKey));page=0;status.textContent=(data.enabled===false?'Pausado':'Fila habilitada')+' · '+(data.progress?.processed||0)+'/'+(data.progress?.total||0)+' grupos · '+(data.generatedAt||'Ainda sem execução')+' · '+(doneKeys.size)+' marcadas como já adicionadas · '+linkedKeys.size+' já vinculadas detectadas'+(!persistenceReady?' · instale o complemento Oracle para salvar novos marcados':'')+(data.warnings?.length?' · '+data.warnings.join(' / '):'');draw()}catch(e){if(token===R.jojoMemberSession?.token)status.textContent=e.message}}
 R.$('jl1921Refresh').onclick=refresh;R.$('jl1921Manual').onclick=()=>openPartialEditor(R);search.oninput=filter.onchange=()=>{page=0;draw()};root.addEventListener('toggle',()=>{if(root.open)refresh()});}
