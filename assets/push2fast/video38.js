import {dailymotionSpec,dmPlayback} from './dailymotion.js?v=20116';
// Parse only an official provider URL; never insert supplied iframe markup.
export function extractVideo(raw){let s=String(raw||'').trim();if(/^<iframe\b/i.test(s)){const m=s.match(/^<iframe\b[^>]*?\bsrc\s*=\s*(["'])([^"']+)\1[^>]*>\s*<\/iframe>$/i);if(!m)return '';s=m[2].replace(/&amp;/gi,'&');}return s.startsWith('//')?'https:'+s:s;}
export function biliSpec(raw){try{const u=new URL(extractVideo(raw));if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash)return null;const h=u.hostname;let id='',p='1',aid='',cid='';const get=k=>{const x=u.searchParams.getAll(k);if(x.length>1)throw Error('duplicado');return x[0]||'';};if(['bilibili.com','www.bilibili.com'].includes(h)){const m=u.pathname.match(/^\/(?:en|pt)\/video\/(BV[A-Za-z0-9]{10}|av[1-9]\d{0,15})\/?$/);if(!m)return null;id=m[1];p=get('p')||'1';}else if(h==='player.bilibili.com'&&u.pathname==='/player.html'){id=get('bvid');aid=get('aid');cid=get('cid');p=get('p')||'1';if(!id&&aid)id='av'+aid;if(aid&&!/^[1-9]\d{0,15}$/.test(aid)||cid&&!/^[1-9]\d{0,15}$/.test(cid))return null;}else return null;if(!/^(?:BV[A-Za-z0-9]{10}|av[1-9]\d{0,15})$/.test(id)||!(/^[1-9]\d{0,3}$/.test(p)))return null;let params=new URLSearchParams({isOutside:'true'});params.set(id.startsWith('BV')?'bvid':'aid',id.startsWith('BV')?id:id.slice(2));if(aid&&id.startsWith('BV'))params.set('aid',aid);if(cid)params.set('cid',cid);params.set('p',p);params.set('autoplay','0');const embed='https://player.bilibili.com/player.html?'+params;return {id:id+(p==='1'?'':'_p'+p),publicUrl:'https://www.bilibili.com/video/'+id+'/'+(p==='1'?'':'?p='+p),embed,canonical:embed};}catch{return null}}
export function biliSource(s){return biliSpec(s?.url)||biliSpec(s?.embedUrl)||biliSpec('https://www.bilibili.com/video/'+String(s?.videoId||'').replace(/_p(\d+)$/,'/?p=$1'));}
export function youkuSpec(raw){try{const u=new URL(extractVideo(raw));if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash)return null;const h=u.hostname;let m=h==='v.youku.com'?u.pathname.match(/^\/v_show\/id_(X[A-Za-z0-9_-]{5,100}={0,2})\.html\/?$/):h==='player.youku.com'?u.pathname.match(/^\/embed\/(X[A-Za-z0-9_-]{5,100}={0,2})\/?$/):null;if(!m)return null;const id=m[1],embed='https://player.youku.com/embed/'+id;return {id,embed,canonical:embed,publicUrl:'https://v.youku.com/v_show/id_'+id+'.html'};}catch{return null}}
export function youkuSource(s){return youkuSpec(s?.url)||youkuSpec(s?.embedUrl)||youkuSpec('https://player.youku.com/embed/'+String(s?.videoId||''));}

export function vkSpec(raw){
 try{
  const u=new URL(extractVideo(raw));
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash)return null;
  const host=u.hostname.toLowerCase();
  if(!['vkvideo.ru','www.vkvideo.ru','vk.ru','www.vk.ru'].includes(host))return null;
  let oid='',id='',time='',autoplay=false;
  const one=(key)=>{const values=u.searchParams.getAll(key);if(values.length>1)throw Error('parâmetro duplicado');return values[0]||''};
  let m=u.pathname.match(/^\/video(-?\d+)_(\d+)\/?$/);
  if(m){oid=m[1];id=m[2];time=one('t');autoplay=one('autoplay')==='1';}
  else if(host.endsWith('vk.ru')&&u.pathname==='/video_ext.php'){
   oid=one('oid');id=one('id');time=one('t');autoplay=one('autoplay')==='1';
  }else return null;
  if(!/^-?\d{1,15}$/.test(oid)||!/^\d{1,20}$/.test(id))return null;
  if(time&&!/^(?=.{1,20}$)(?:\d{1,4}h)?(?:\d{1,2}m)?(?:\d{1,3}s)?$/.test(time))return null;
  if(time&&!/[hms]/.test(time))return null;
  const params=new URLSearchParams({oid,id,hd:'4'});
  if(time)params.set('t',time);
  if(autoplay)params.set('autoplay','1');
  const embed='https://vk.ru/video_ext.php?'+params.toString();
  return {id:oid+'_'+id,oid,videoId:id,embed,canonical:embed,publicUrl:'https://vkvideo.ru/video'+oid+'_'+id};
 }catch{return null}
}
export function vkSource(s){return vkSpec(s?.url)||vkSpec(s?.embedUrl)||vkSpec('https://vkvideo.ru/video'+String(s?.videoId||''));}
export function youtubeSpec(raw){
 try{
  const u=new URL(extractVideo(raw));
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash)return null;
  const host=u.hostname.toLowerCase();let id='';
  if(['youtube.com','www.youtube.com','m.youtube.com'].includes(host)&&u.pathname==='/watch'){
   const values=u.searchParams.getAll('v');if(values.length!==1)return null;id=values[0];
  }else if(['youtube.com','www.youtube.com','m.youtube.com','youtube-nocookie.com','www.youtube-nocookie.com'].includes(host)){
   const m=u.pathname.match(/^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})\/?$/);if(!m)return null;id=m[1];
  }else if(host==='youtu.be'){
   const m=u.pathname.match(/^\/([A-Za-z0-9_-]{11})\/?$/);if(!m||u.search)return null;id=m[1];
  }else return null;
  if(!/^[A-Za-z0-9_-]{11}$/.test(id))return null;
  return {id,canonical:'https://www.youtube.com/watch?v='+id,publicUrl:'https://www.youtube.com/watch?v='+id};
 }catch{return null}
}
export function normalizedVideo(raw){const s=extractVideo(raw),b=biliSpec(s),d=dailymotionSpec(s),v=vkSpec(s),y=youtubeSpec(s);return b?.canonical||youkuSpec(s)?.canonical||v?.canonical||d?.embed||y?.canonical||s;}
export function mountVideoSelector(R,root,input){input.type='text';input.placeholder='URL HTTPS ou código iframe oficial';input.maxLength=2500;const wrap=document.createElement('div'),sel=document.createElement('select'),msg=document.createElement('small'),preview=document.createElement('button'),area=document.createElement('div');for(const [v,t] of [['auto','Automático / outras fontes'],['dailymotion','Dailymotion'],['bilibili','Bilibili'],['youku','Youku'],['vk','VK Video']])sel.add(new Option(t,v));sel.setAttribute('aria-label','Plataforma do vídeo');preview.type='button';preview.className='act secondary';preview.textContent='Testar player incorporado';const sync=()=>{const raw=extractVideo(input.value);const b=biliSpec(raw),d=dailymotionSpec(raw),y=youkuSpec(raw),v=vkSpec(raw);if(y)sel.value='youku';else if(b)sel.value='bilibili';else if(d)sel.value='dailymotion';else if(v)sel.value='vk';msg.textContent=v?'VK Video · player oficial reconhecido':y?'Youku · player oficial reconhecido':b?'Bilibili.com · player oficial reconhecido':d?'Dailymotion · vídeo reconhecido':'';};input.addEventListener('input',sync);input.addEventListener('change',()=>{input.value=normalizedVideo(input.value);sync();});sel.onchange=()=>{input.placeholder=sel.value==='youku'?'Cole URL ou iframe Youku':sel.value==='bilibili'?'Cole URL BV/av ou iframe Bilibili':sel.value==='dailymotion'?'Cole URL ou iframe Dailymotion':'URL HTTPS';};preview.onclick=async()=>{area.replaceChildren();const raw=normalizedVideo(input.value),b=biliSpec(raw),d=dailymotionSpec(raw),y=youkuSpec(raw),v=vkSpec(raw);if(!b&&!d&&!y&&!v){msg.textContent='Informe um vídeo VK, Bilibili, Youku ou Dailymotion compatível.';return;}input.value=raw;input.dispatchEvent(new Event('input'));let src=v?.embed||y?.embed||b?.embed;if(d){const spec=await dmPlayback(R,raw);if(!spec||spec.page){msg.textContent='Configure o Player ID autorizado do Dailymotion.';return;}src=spec.embed;}if(!area.isConnected)return;const frame=document.createElement('iframe');frame.title='Prévia do player oficial';frame.style.cssText='width:100%;aspect-ratio:16/9;border:0';frame.allowFullscreen=true;frame.allow='autoplay; fullscreen; picture-in-picture';frame.src=src;area.append(frame);msg.textContent='Confira a reprodução e os direitos antes de salvar.';};const guide=document.createElement('details'),summary=document.createElement('summary'),tip=document.createElement('small');summary.textContent='Ajuda em português para players chineses';tip.textContent='播放 = reproduzir; 暂停 = pausar; 倍速 = velocidade; 清晰度 = qualidade; 全屏 = tela cheia; 自动 = automático. Os controles internos são definidos pelo provedor; o JOJO não pode traduzir diretamente o iframe.';guide.append(summary,tip);wrap.append(sel,preview,msg,area,guide);root.append(wrap);sync();return wrap;}
