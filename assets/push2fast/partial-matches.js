import {syncEventNotes,syncEventText} from './cards-admin-rc7.js?v=20261201mass10';
import {cageReference} from './cage2001.js?v=20116';
import {numericDates,eventName,stage,suggestEventKind,eventCompanies} from './identity1940.js?v=20116';
import {requestCage,cageJobText,watchCageJob} from './cage2001.js?v=20116';
import {renderEventRegistry} from './event-view1933.js?v=20116';
import {refreshAfterPartial} from './partial-index.js?v=20116';
import {ratingsFor,matchLabel,matchIdentity,openSync,suggestMatchRatings,rememberManualEvent} from './legend-sync.js?v=20116';
import {dmPlayback,dmShared,dmSaveShared,dailymotionSpec} from './dailymotion.js?v=20116';
const PREFIX='community_critic_partial_';
const el=(tag,text='',cls='')=>{let x=document.createElement(tag);if(text)x.textContent=text;if(cls)x.className=cls;return x};
const button=(text,fn,cls='act secondary')=>{let b=el('button',text,cls);b.type='button';b.onclick=fn;return b};
const field=(box,label,node)=>{let l=el('label',label);node.setAttribute('aria-label',label);l.append(node);box.append(l);return node};
const link=(text,url)=>{let a=el('a',text,'act secondary');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a};
export function publicVideo(raw){try{let u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash)return '';let h=u.hostname,p=u.pathname;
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
 if(dm){spec=await dmPlayback(R,url);if(spec?.page)spec={needsDailymotion:true,publicUrl:spec.publicUrl};}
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
 const spec=await partialSpec(R,url),mod=await import('./watch-room.js?v=20261201mass10');if(R.state.current!==r||token!==R.jojoMemberSession?.token)return;
 const match=partialWatchRecord(R,m,r);R.close();mod.openWatch(R,match,spec,async()=>r);
}
export async function openPartialEditor(R,c={},event=null,after=()=>{}){
 if(!R.jojoIsAdmin())return;const [d,body]=dialog('jl1921Edit','Vincular luta individual');const token=R.jojoMemberSession?.token;let company=field(body,'Empresa',el('select')),date=field(body,'Data do evento',el('input')),choice=field(body,'Evento exato',el('select')),label=field(body,'Nome da luta',el('input')),url=field(body,'URL individual autorizada',el('input')),ref=field(body,'Referência histórica (HTTPS, se aplicável)',el('input')),critic=field(body,'Nota WON / CAGEMATCH cadastrada (opcional)',el('select')),historic=el('input'),verified=el('input');date.type='date';url.type=ref.type='url';for(let x of [historic,verified])x.type='checkbox';const photo=field(body,'Capa da luta (URL HTTPS)',el('input'));photo.type='url';photo.value=c.photo||safePhoto(c.thumbnail)||'';const file=field(body,'Enviar capa (ImgBB)',el('input'));file.type='file';file.accept='image/jpeg,image/png,image/webp';const photoRights=el('input');photoRights.type='checkbox';field(body,'Tenho autorização para usar a capa',photoRights);const previews=el('div');body.append(previews);const cage=field(body,'Nota CAGEMATCH (0–10, opcional)',el('input'));cage.type='number';cage.min=0;cage.max=10;cage.step='.01';cage.value=c.cage??'';const cageRef=field(body,'Referência CAGEMATCH (HTTPS)',el('input'));cageRef.type='url';cageRef.value=c.cageSource||'';field(body,'Luta histórica (exige referência)',historic);field(body,'Confirmei que é a luta individual do evento correto e tenho autorização para compartilhar a fonte',verified);let msg=el('p','','jc-note');msg.setAttribute('role','status');body.append(msg);company.add(new Option('Selecione',''));for(let co of R.codes)company.add(new Option(R.names[co]||co,co));label.value=c.label||c.title||'';const tail=label.value.match(/\s+\(([^()]+)\)\s*$/);let suggestedTitle=event?.title||(tail&&/\b(?:19|20)\d{2}\b/.test(tail[1])?tail[1]:'')||c.eventTitle||'';const eventTitle=el('input');eventTitle.value=suggestedTitle;field(body,'Nome do show (quando ausente)',eventTitle);choice.parentElement.after(eventTitle.parentElement);const kind=el('select');kind.add(new Option('Show semanal','weekly'));kind.add(new Option('Evento especial / PPV','ppv'));kind.value=suggestEventKind(suggestedTitle);field(body,'Tipo do novo evento',kind);
 const eventRef=el('input');eventRef.type='url';eventRef.value=c.eventReference||'';field(body,'Referência do evento (HTTPS)',eventRef);
 eventTitle.parentElement.after(kind.parentElement,eventRef.parentElement);
 const pendingEvent=()=>eventTitle.value.trim()&&company.value&&date.value?{title:eventTitle.value.trim(),_company:company.value,date:date.value}:null;url.value=c.url||'';ref.value=c.reference||'';historic.checked=c.historic===true;const dates=numericDates(c.title||'');if(dates.length===1)date.value=dates[0];const candidates=eventCompanies(suggestedTitle||c.title,R.codes);if(!event){company.value=c.company||candidates[0]||'';date.value=c.date||date.value;}if(event){company.value=event._company||event.company;date.value=event.date;if(c.editable){company.disabled=true;date.disabled=true;choice.disabled=true;}}let rows=[],rated=[],generation=0,loading=false;
 const valid=()=>d.open&&R.jojoIsAdmin()&&token===R.jojoMemberSession?.token;const dmArea=el('div');url.parentElement.after(dmArea);mountDmTools(R,dmArea,url,embed=>previewDmCandidate(R,{url:embed,title:label.value}));
 async function loadRated(){ratingInfo.textContent='Consultando notas da base disponível…';critic.replaceChildren(new Option('Sem nota externa',''));rated=[];let k=choice.value,identity=label.value,r=rows.find(x=>R.watchId(x)===k)||pendingEvent();if(!r){ratingInfo.textContent='Selecione o evento para buscar notas.';return;}try{let found=await ratingsFor(R,r);if(!k&&!found.some(x=>matchLabel(label.value,x.label,r))){const matches=(await suggestMatchRatings(R,{company:company.value,date:date.value,label:label.value,event:null})).filter(m=>eventName(m.title)===eventName(eventTitle.value)&&stage(m.title)===stage(eventTitle.value));if(matches.length===1){suggestedTitle=matches[0].title;eventTitle.value=suggestedTitle;r=pendingEvent();found=matches;}}if(!valid()||choice.value!==k||label.value!==identity)return;rated=found.filter(x=>matchLabel(label.value,x.label,rows.find(z=>R.watchId(z)===choice.value)||pendingEvent()||{}));for(let x of rated)critic.add(new Option(x.date+' · '+x.title+' · '+x.label+' · '+[Number.isFinite(x.stars)?x.stars+'★ WON':'',Number.isFinite(x.cage)?x.cage+'/10 CAGEMATCH':''].filter(Boolean).join(' · '),x.id));const hits=rated.filter(x=>matchLabel(label.value,x.label,rows.find(z=>R.watchId(z)===choice.value)||pendingEvent()||{}));if(hits.length===1){critic.value=hits[0].id;applyRating(hits[0]);}else ratingInfo.textContent=hits.length?'Mais de uma correspondência; selecione a nota correta.':'Nenhuma nota exata encontrada na base disponível.';}catch(e){if(valid())ratingInfo.textContent='Notas indisponíveis: '+e.message}}
 function applyRating(x){if(!x||!matchLabel(label.value,x.label,rows.find(z=>R.watchId(z)===choice.value)||pendingEvent()||{})){critic.value='';ratingInfo.textContent='Nota incompatível com os participantes.';return;}if(!officialWON&&Number.isFinite(x.stars)&&safePhoto(x.source)){officialWON={label:x.label,stars:x.stars,source:x.source};manualStars.value=x.stars;manualSource.value=x.source;}const reference=safePhoto(x.source)||safePhoto(x.cageSource);if(!eventRef.value&&x.eventReference)eventRef.value=safePhoto(x.eventReference);if(reference&&!ref.value){ref.value=reference;historic.checked=Number(x.stars)>=4.5||Number(x.cage)>=8}if(!cage.value&&Number.isFinite(x.cage)&&safePhoto(x.cageSource)){cage.value=x.cage;cageRef.value=x.cageSource}ratingInfo.textContent=[Number.isFinite(x.stars)?x.stars+'★ WON':'',Number.isFinite(x.cage)?x.cage+'/10 CAGEMATCH':''].filter(Boolean).join(' · ');msg.textContent=historic.checked?'Nota e referência preenchidas. Luta qualificada como histórica. Confira as autorizações.':'Nota e referência preenchidas. Não atinge WON 4,5★ ou CAGEMATCH 8/10; histórico só com justificativa e referência.';}
 const ratingInfo=el('p','','jc-note');critic.parentElement.after(ratingInfo);let officialWON=null,polls=[];
 const wonStatus=el('p','','jc-note'),cageStatus=el('p','','jc-note');
 wonStatus.setAttribute('role','status');cageStatus.setAttribute('role','status');
 const choices=el('div','','jl32-actions');
 const find=provider=>async()=>{
  const status=provider==='won'?wonStatus:cageStatus, btn=provider==='won'?findWon:findCage;
  const r=rows.find(z=>R.watchId(z)===choice.value)||pendingEvent();
  if(!r||!label.value.trim()){status.textContent='Informe empresa, evento, data e participantes.';return;}
  btn.disabled=true;status.textContent='Buscando…';choices.replaceChildren();
  const state=[company.value,date.value,label.value,choice.value,eventTitle.value].join('|');
  const still=()=>valid()&&ratingInfo.isConnected&&state===[company.value,date.value,label.value,choice.value,eventTitle.value].join('|');
  const render=(job)=>{
   if(!still())return;
   const data=job.result||{};
   if(provider==='won'&&Number.isFinite(data.stars)&&safePhoto(data.source)){
    officialWON={label:data.label||label.value,stars:data.stars,source:data.source};manualStars.value=data.stars;manualSource.value=data.source;manualConfirm.checked=false;if(data.stars>=4.5){historic.checked=true;if(!ref.value)ref.value=data.source;}
    status.textContent='Encontrada · WON '+data.stars+'★';
   }else if(provider==='cage'&&Number.isFinite(data.cage)&&/https:\/\/(?:www\.)?cagematch\.net\/\?id=111&nr=\d+/.test(data.cageSource||'')){
    if(!cage.value){cage.value=data.cage;cageRef.value=data.cageSource;}if(data.cage>=8){historic.checked=true;if(!ref.value)ref.value=data.cageSource;}
    status.textContent='Encontrada · CAGEMATCH '+data.cage+'/10';
   }else if(job.status==='done'){
    status.textContent=data[provider+'State']==='ambiguous'?'Ambígua · confira as referências':'Sem nota verificada';
   }else status.textContent=cageJobText(job);
   if(data.choices?.length){
    choices.replaceChildren();
    for(const u of data.choices){if(!/^https:\/\/www\.cagematch\.net\/\?id=(?:1|111)&nr=\d+$/.test(u))continue;
     choices.append(link('Conferir referência ↗',u),button('Usar esta referência',()=>{draftReference.value=u;btn.click();}));
    }
   }
  };
  try{
   const p={kind:'match',company:r._company||r.company||company.value,date:r.date,title:r.title,label:label.value.trim(),provider,
    reference:draftReference.value.trim()||cageRef.value.trim()||cageReference(r)||(/cagematch\.net/.test(eventRef.value)?eventRef.value:'')};
   const selected=rows.find(z=>R.watchId(z)===choice.value);if(selected){await R.jcCall('sync',{events:[R.jcMeta(selected)]});if(!still())return;p.event_id=R.watchId(selected);}const job=await requestCage(R,p);
   if(!still())return;
   render(job);
   if(['queued','working'].includes(job.status)){polls.push(watchCageJob(R,job,still,render,()=>{btn.disabled=false;}));return;}
  }catch(e){if(still())status.textContent=e.message;}
  finally{if(!still()||!['Buscando…'].includes(status.textContent))btn.disabled=false;}
 };
 const findWon=button('Buscar nota WON',find('won')),findCage=button('Buscar nota CAGEMATCH',find('cage'));
 const manual=el('details','','jc-panel');manual.append(el('summary','Importação manual de notas'));
 const draftReference=field(manual,'Referência exata da luta ou evento CAGEMATCH',el('input'));draftReference.type='url';
 const editHint=el('small','Para digitar uma nota CAGEMATCH, use os campos de nota e referência e confirme a identidade aqui.');manual.append(editHint);
 const manualStars=field(manual,'WON (estrelas na escala original)',el('input'));manualStars.type='number';manualStars.step='any';manualStars.value=c.stars??'';
 const manualSource=field(manual,'Fonte HTTPS da nota WON',el('input'));manualSource.type='url';manualSource.value=c.reference||'';
 const manualConfirm=el('input');manualConfirm.type='checkbox';field(manual,'Conferi a identidade e as referências das notas',manualConfirm);
 const communityInfo=el('p','JOJO · clique em Buscar notas para consultar as avaliações da galera.','jc-note');
 const webInfo=el('p','','jc-note'),webLinks=el('div','','jl32-actions');webInfo.setAttribute('role','status');
 let webVersion=0;
 const searchWeb=button('🔎 Buscar notas na Web · WON + CAGEMATCH + JOJO',async()=>{
  const r=rows.find(z=>R.watchId(z)===choice.value)||pendingEvent();
  if(!r||!label.value.trim()){webInfo.textContent='Informe empresa, evento, data e participantes.';return;}
  const version=++webVersion,key=[company.value,date.value,label.value,choice.value,eventTitle.value].join('|');
  const still=()=>valid()&&version===webVersion&&key===[company.value,date.value,label.value,choice.value,eventTitle.value].join('|');
  searchWeb.disabled=true;webInfo.textContent='Pesquisando no Google (Serper) e consultando as notas JOJO…';webLinks.replaceChildren();
  try{
   const selected=rows.find(z=>R.watchId(z)===choice.value),p={company:r._company||r.company,date:r.date,title:r.title,label:label.value.trim()};
   if(selected){await R.jcCall('sync',{events:[R.jcMeta(selected)]});if(!still())return;p.event_id=R.watchId(selected);}
   const result=await R.jojoAccount('community_rc5_web_notes',p);if(!still())return;
   const j=result.community||{},web=result.web||{},local=result.local||{};
   communityInfo.textContent=j.state==='available'?(j.count?'⭐ JOJO '+Number(j.average).toLocaleString('pt-BR')+'/10 · '+j.count+' avaliação(ões)':'JOJO · ainda sem avaliações desta luta'):j.state==='ambiguous'?'JOJO · identidade ambígua; avaliações não combinadas.':'JOJO · evento ainda não cadastrado.';
   const data=web.state==='found'?{...local,...web,source:Number.isFinite(web.stars)?web.source:local.source}:local;
   const notes=[];
   if(Number.isFinite(data.stars)&&safePhoto(data.source)){
    officialWON={label:label.value,stars:data.stars,source:data.source};manualStars.value=data.stars;manualSource.value=data.source;manualConfirm.checked=false;
    if(data.stars>=4.5){historic.checked=true;if(!ref.value)ref.value=data.source;}
    notes.push('WON '+data.stars+'★');webLinks.append(link('Fonte WON ↗',data.source));
   }
   if(Number.isFinite(data.cage)&&safePhoto(data.cageSource)){
    cage.value=data.cage;cageRef.value=data.cageSource;if(data.cage>=8){historic.checked=true;if(!ref.value)ref.value=data.cageSource;}
    notes.push('CAGEMATCH '+data.cage+'/10');webLinks.append(link('Fonte CAGEMATCH ↗',data.cageSource));
   }
   if(web.state==='found'&&web.snippet){webInfo.title=web.snippet;webLinks.append(el('small','Evidência indexada pelo Google; confira a página original antes de salvar.'));}
   for(const u of web.choices||[])if(safePhoto(u))webLinks.append(link('Conferir candidato ↗',u));
   webLinks.append(link('Ver pesquisa no Google ↗','https://www.google.com/search?q='+encodeURIComponent(result.query||[p.label,p.title,p.date,'WON rating'].join(' '))));
   webInfo.textContent=(notes.length?'Preenchido: '+notes.join(' · ')+'. ':'')+(web.state==='found'?'Resultado indexado: confira evento e fontes.':web.message||({ambiguous:'Resultados ambíguos; nenhuma nota nova da Web aplicada.',not_found:'Nenhuma nota inequívoca no índice; dados locais preservados.',unavailable:'Pesquisa indisponível.'}[web.state]||'Sem resultado.'))+(web.cageSearchMessage?' CAGEMATCH: '+web.cageSearchMessage:'');
  }catch(e){if(still())webInfo.textContent=e.message;}
  finally{if(version===webVersion)searchWeb.disabled=false;}
 });
 const autoWonMatches=()=>officialWON&&manualStars.value!==''&&Number(manualStars.value)===officialWON.stars&&manualSource.value.trim()===officialWON.source;
 ratingInfo.after(manualStars.parentElement,manualSource.parentElement,communityInfo,searchWeb,webInfo,webLinks);
 const external=button('Consultar CAGEMATCH / Matchguide ↗',()=>window.open('https://www.google.com/search?q='+encodeURIComponent('site:cagematch.net '+label.value+' '+date.value+' '+(rows.find(x=>R.watchId(x)===choice.value)?.title||eventTitle.value)),'_blank','noopener,noreferrer'));
 manual.append(external);ratingInfo.after(wonStatus,cageStatus,choices,manual);
 d.onclose=()=>{for(const stop of polls)stop();};
 const searchPhoto=button('🔎 Buscar capa da luta',async()=>{if(!label.value.trim()){msg.textContent='Informe o nome da luta.';return}searchPhoto.disabled=true;previews.replaceChildren();msg.textContent='Buscando imagens…';try{const r=rows.find(x=>R.watchId(x)===choice.value),q=[label.value,r?.title,company.value,date.value].filter(Boolean).join(' ');const cleanLabel=label.value.split(/\s+[-–—]\s+/)[0].split(':')[0].trim();const people=cleanLabel.split(/\s+(?:vs\.?|versus|contra)\s+/i).map(x=>x.trim()).filter(Boolean);const exactQuery=people.map(x=>'\"'+x.replace(/\"/g,'')+'\"').join(' ')+' '+(r?.title||eventTitle.value)+' '+date.value;let images=[],photoErrors=[];for(const query of [exactQuery+' wrestling match photo',cleanLabel+' '+date.value+' wrestling']){try{const data=await R.jojoAccount('cover_search',{query});images.push(...(data.images||[]))}catch(err){photoErrors.push(err.message)}}if(images.length<3&&R.stSearchImages){try{images.push(...await R.stSearchImages({title:q,date:date.value,_company:company.value}))}catch{}}if(!valid())return;const seen=new Set();const photoNorm=x=>String(x||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();const rank=o=>{const title=photoNorm(o.title||o.label);return people.length>=2&&people.every(n=>title.includes(photoNorm(n)))?2:/\bvs\b|\bversus\b/.test(title)?-1:0;};images.sort((a,b)=>rank(b)-rank(a));const exact=el('div','','rc6-photo-exact'),fallback=el('details','','jc-panel');fallback.append(el('summary','Outras imagens do evento · não confirmadas para esta luta'));previews.append(exact,fallback);let verified=0;for(const o of images){if(rank(o)<0)continue;const u=safePhoto(o.url);if(!u||seen.has(u)||/\b(ebay|topps|amazon|theme song|trading card)\b/i.test([o.title,o.label,o.reference].join(' ')))continue;seen.add(u);const img=el('img');img.src=u;img.loading='lazy';img.referrerPolicy='no-referrer';img.style.cssText='max-width:150px;max-height:100px';const card=el('div','','jc-panel');card.append(img,el('small',o.title||o.label||'Imagem para revisão'),button('Usar esta capa',()=>{photo.value=u;photoRights.checked=false;msg.textContent='Confirme a autorização da capa.'}),...(safePhoto(o.reference)?[link('Origem',safePhoto(o.reference))]:[]));if(rank(o)===2){exact.append(card);verified++;}else fallback.append(card);if(seen.size>=6)break}fallback.hidden=fallback.children.length===1;msg.textContent=seen.size?(verified?verified+' imagem(ns) com participantes no título. Confira a origem.':'Somente imagens não confirmadas para esta luta. Confira a seção abaixo.'):(photoErrors.length?'Busca de capas: '+[...new Set(photoErrors)].join(' · '):'Nenhuma capa localizada. Tente Google Imagens ou envie arquivo.')}catch(e){msg.textContent=e.message}finally{searchPhoto.disabled=false}});const google=button('Google Imagens ↗',()=>window.open('https://www.google.com/search?tbm=isch&q='+encodeURIComponent([label.value,rows.find(x=>R.watchId(x)===choice.value)?.title,date.value].filter(Boolean).join(' ')),'_blank','noopener,noreferrer'));photo.parentElement.after(searchPhoto,google,previews);const quick=el('div','','reviewRow');quick.append(button('🔎 Buscar notas na Web',()=>searchWeb.click()),findWon,findCage,button('🖼 Buscar imagem agora',()=>{searchPhoto.click();photo.scrollIntoView({block:'center'})}));body.prepend(quick);
 body.append(button('Hospedar capa no ImgBB',async()=>{try{const f=file.files[0];if(!photoRights.checked||!f||f.size>2*1024*1024||!['image/jpeg','image/png','image/webp'].includes(f.type))throw Error('Escolha imagem autorizada de até 2 MB.');const key=R.jojoPromptMaster('Master Key para hospedar a imagem');if(!key)return;const image=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(String(reader.result).split(',')[1]);reader.onerror=no;reader.readAsDataURL(f)});const res=await fetch(R.state.eventEditApi+'/api/jojo-monitor/thumbnails/upload',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,rightsConfirmed:true,image})});const data=await res.json();if(!res.ok||!safePhoto(data.url))throw Error(data.message||'Upload falhou');if(valid()){photo.value=data.url;msg.textContent='Capa hospedada. Salve a luta.'}}catch(e){msg.textContent=e.message}}));critic.onchange=()=>applyRating(rated.find(x=>x.id===critic.value));const clearAuto=()=>{webVersion++;searchWeb.disabled=false;webInfo.textContent='';webLinks.replaceChildren();communityInfo.textContent='JOJO · identidade alterada; consulte novamente.';for(const stop of polls)stop();polls=[];officialWON=null;manualStars.value='';manualSource.value='';manualConfirm.checked=false;draftReference.value='';wonStatus.textContent='';cageStatus.textContent='';critic.value='';rated=[];cage.value='';cageRef.value='';ref.value='';historic.checked=false;ratingInfo.textContent='Identidade alterada: busque notas novamente.'};label.addEventListener('input',clearAuto);choice.onchange=()=>{for(const control of [kind,eventRef])control.parentElement.hidden=!!choice.value;clearAuto();loadRated()};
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
   if(event&&event.date===when)choice.value=R.watchId(event);
   if(!choice.value&&proposed.trim()){
    const hits=rows.filter(r=>eventName(r.title)===eventName(proposed)&&stage(r.title)===stage(proposed));
    if(hits.length===1)choice.value=R.watchId(hits[0]);
   }
   for(const control of [kind,eventRef])control.parentElement.hidden=!!choice.value;
   msg.textContent=choice.value?'Evento existente identificado.':rows.length?'Selecione o evento correto ou informe os dados de um novo.':'Preencha a referência do evento para cadastrá-lo junto com a luta.';
   await loadRated();
  }catch(e){if(valid())msg.textContent=e.message}
  finally{if(n===generation)loading=false}
 }
 company.onchange=date.onchange=()=>{clearAuto();load()};
 eventTitle.onchange=()=>{kind.value=suggestEventKind(eventTitle.value);clearAuto();load()};
 const save=button('Confirmar e salvar luta',async()=>{
  if(!valid())return;save.disabled=true;
  try{
   if(loading)throw Error('Aguarde a consulta ao catálogo.');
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
    if(!safePhoto(eventRef.value.trim()))throw Error('Informe a referência HTTPS do novo evento.');
   }
   const target=r||proposal, co=target._company||target.company;
   const picked=rated.find(x=>x.id===critic.value);
   if(critic.value&&(!picked||!matchLabel(chosen,picked.label,target)||picked.date!==target.date))throw Error('A nota selecionada não corresponde à luta e à data.');
   const stars=manualStars.value!==''&&(manualConfirm.checked||autoWonMatches()||c.editable&&Number(manualStars.value)===c.stars)?{stars:Number(manualStars.value),source:manualSource.value.trim(),label:chosen}:officialWON||picked;
   if(manualStars.value!==''&&!manualConfirm.checked&&!autoWonMatches()&&(!c.editable||Number(manualStars.value)!==c.stars||manualSource.value.trim()!==c.reference))throw Error('Confirme a verificação da nota WON manual.');
   if(stars&&Number.isFinite(stars.stars)&&!safePhoto(stars.source))throw Error('Informe a referência HTTPS da nota WON.');
   if(r)await R.jcCall('sync',{events:[R.jcMeta(r)]});
   if(!valid())return;
   const result=await api(R,'save',{
    event_id:r?R.watchId(r):null,newEvent:r?null:{company:co,title:target.title,date:target.date,kind:kind.value,reference:eventRef.value.trim()},
    id:c.editable?c.id:null,date:target.date,label:chosen,url:video,
    photo:photo.value.trim(),photoAuthorized:photoRights.checked,historic:historic.checked,reference:ref.value.trim(),
    critic_id:r&&picked?.event_id===R.watchId(r)&&!picked.externalOnly&&picked.stars>=4.5?picked.id:null,
    cage:cage.value===''?null:Number(cage.value),cageSource:cageRef.value.trim(),manualCage:manualConfirm.checked,
    externalStars:Number.isFinite(stars?.stars)?stars.stars:null,externalStarsSource:stars?.source||'',
    ratingIdentity:stars?{label:chosen,date:target.date,company:co}:null,verifiedMatch:true,authorized:true
   });
   if(!valid())return;
   if(result.event)r=rememberManualEvent(R,result.event);
   if(!r)throw Error('A Oracle não confirmou o cadastro do evento.');
   d.close();after(r);refreshAfterPartial(R,r).catch(console.warn);
  }catch(e){if(valid())msg.textContent=e.message}
  finally{save.disabled=false}
 },'act primary');body.append(save);await load();if(valid()&&c.url&&!c.editable&&!c.photo&&label.value.trim())searchPhoto.click();}
export async function renderPartial(R,r){let root=R.$('jl1921Partial'),empty=R.$('stPlayerEmpty');if(!root||!empty)return;empty.closest('.screen')?.classList.remove('jl33-has-matches');const title=empty.querySelector('h2'),normal='Este evento ainda não está disponível na biblioteca.';if(title)title.textContent=normal;root.hidden=true;root.replaceChildren();let token=R.jojoMemberSession?.token;if(!token)return;let full=R.jlHasVideo(r);let anchor=R.$('jl35PartialAnchor');if(!anchor){anchor=el('span');anchor.id='jl35PartialAnchor';anchor.hidden=true;root.before(anchor);}anchor.after(root);let valid=()=>R.state.current===r&&token===R.jojoMemberSession?.token;try{const result=await api(R,'list',{event_id:R.watchId(r)});if(!valid())return;let all=result.rows||[],shown=visibleMatches(all,full);if(!full&&shown.length&&title){title.textContent='Show completo indisponível · lutas disponíveis abaixo';empty.closest('.screen')?.classList.add('jl33-has-matches');}const notes=result.ratings||[];for(const m of shown){const hits=notes.filter(n=>matchLabel(m.label,n.label,r));if(hits.length===1)m.label=hits[0].label;}root.hidden=false;if(!full&&shown.length){const meta=R.$('shade')?.querySelector('.st11-meta-actions');if(meta&&!meta.closest('.j20-viewer'))meta.after(root);}
 const grouped=new Map();for(const m of shown){const k=[...grouped.keys()].find(k=>matchLabel(m.label,grouped.get(k).label,r))||matchIdentity(m.label,r)||matchNorm(m.label);if(!grouped.has(k))grouped.set(k,{...m,alternates:[]});else if(grouped.get(k).url!==m.url){const first=grouped.get(k);first.alternates.push(m);if(!first.photo&&m.photo)first.photo=m.photo;if(!Number.isFinite(first.cage)&&Number.isFinite(m.cage)){first.cage=m.cage;first.cageSource=m.cageSource}if(!Number.isFinite(first.stars)&&Number.isFinite(m.stars)){first.stars=m.stars;first.reference=m.reference}}}
 const registry=el('div','','jl33-registry');root.append(registry);renderEventRegistry(R,registry,r,[...grouped.values()],notes,full,(m)=>{if(valid())play(R,m,r).catch(e=>alert(e.message))},()=>{if(valid())openSync(R,r,()=>renderPartial(R,r))},valid);
 if(R.jojoIsAdmin()){const admin=el('div','','jl32-actions jl32-admin');const syncInfo=el('p','','jc-note');const sync=button('🔄 Sincronizar notas WON e CAGEMATCH',async()=>{sync.disabled=true;syncInfo.textContent='Consultando as fontes separadamente…';try{await R.jcCall('sync',{events:[R.jcMeta(r)]});syncInfo.textContent=syncEventText(await syncEventNotes(R,R.watchId(r)));admin.append(button('Atualizar card e notas',()=>renderPartial(R,r)))}catch(e){syncInfo.textContent=e.message}finally{sync.disabled=false}});admin.append(sync,syncInfo,button('Gerenciar card e notas',()=>openSync(R,r,()=>renderPartial(R,r))));admin.append(button('+ Vincular luta individual',()=>openPartialEditor(R,{},r,()=>renderPartial(R,r))));root.append(admin);let managed=el('details','','jc-panel');managed.append(el('summary','Gerenciar lutas vinculadas · '+all.length));for(let m of all.filter(x=>x.editable)){let line=el('div','','reviewRow');line.append(el('span',m.label+(shown.includes(m)?'':' · oculta quando o show completo está disponível')),button('Editar',()=>openPartialEditor(R,m,r,()=>renderPartial(R,r))),button('Remover',async()=>{if(!confirm('Remover este vínculo de luta individual?'))return;try{await api(R,'remove',{event_id:R.watchId(r),id:m.id});renderPartial(R,r);refreshAfterPartial(R,r).catch(console.warn)}catch(e){alert(e.message)}}));managed.append(line)}root.append(managed)}
 }catch(e){if(valid()&&R.jojoIsAdmin()){root.hidden=false;root.append(el('p','Lutas individuais: '+e.message+' · confira a API Oracle.','jc-note'))}}}
export function installPartial(R){let root=R.$('jl1921Collector');if(!root||root.dataset.ready)return;root.dataset.ready='1';let body=R.$('jl1921Candidates'),status=R.$('jl1921Status'),search=R.$('jl1921Search'),filter=R.$('jl1921Scope');let all=[],page=0;function draw(){if(!R.jojoIsAdmin())return;body.replaceChildren();let q=search.value.toLowerCase().trim(),rows=all.filter(x=>(!q||(x.title+' '+x.origin).toLowerCase().includes(q))&&(!filter.value||x.scope===filter.value));let count=Math.max(1,Math.ceil(rows.length/25));page=Math.min(page,count-1);body.append(el('p',rows.length+' candidatos · página '+(page+1)+'/'+count+' · nenhum aprovado automaticamente','jc-note'));for(let c of rows.slice(page*25,page*25+25)){let row=el('div','','reviewRow jl1921-match');row.append(el('strong',c.title),el('small',(c.scope==='match'?'Possível luta individual':'Tipo não confirmado')+' · '+(c.origin||'')+(c.duration?' · '+Math.round(c.duration/60)+' min':'')),link('↗ Conferir candidato',publicVideo(c.url)),button('Vincular somente a luta',()=>openPartialEditor(R,c, null,()=>{status.textContent='Vínculo salvo na Oracle. A fonte do show completo não foi alterada.'}),'act primary'));body.append(row)}let nav=el('div','','reviewRow');let prev=button('Anterior',()=>{page--;draw()}),next=button('Próxima',()=>{page++;draw()});prev.disabled=page===0;next.disabled=page+1>=count;nav.append(prev,next);body.append(nav)}
 async function refresh(){if(!R.jojoIsAdmin())return;let token=R.jojoMemberSession?.token;status.textContent='Consultando o último relatório…';try{let res=await fetch('./historical_candidates.json',{cache:'no-store'});if(!res.ok)throw Error('Relatório indisponível');let data=await res.json();if(token!==R.jojoMemberSession?.token||!R.jojoIsAdmin())return;all=(data.individualCandidates||[]).filter(x=>publicVideo(x.url));page=0;status.textContent=(data.enabled===false?'Pausado':'Fila habilitada')+' · '+(data.progress?.processed||0)+'/'+(data.progress?.total||0)+' grupos · '+(data.generatedAt||'Ainda sem execução')+(data.warnings?.length?' · '+data.warnings.join(' / '):'');draw()}catch(e){if(token===R.jojoMemberSession?.token)status.textContent=e.message}}
 R.$('jl1921Refresh').onclick=refresh;R.$('jl1921Manual').onclick=()=>openPartialEditor(R);search.oninput=filter.onchange=()=>{page=0;draw()};root.addEventListener('toggle',()=>{if(root.open)refresh()});}
