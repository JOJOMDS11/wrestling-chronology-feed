// Official Dailymotion Web SDK only. No extraction of media or private iframe access.
let library=null;
export function dmEmbedConfig(raw){
 try{const u=new URL(raw),m=u.pathname.match(/^\/player\/([A-Za-z0-9]{1,40})\.html$/),v=u.searchParams.get('video');
 if(u.origin!=='https://geo.dailymotion.com'||u.username||u.password||u.hash||!m||!/^[A-Za-z0-9]{1,40}$/.test(v||'')||u.searchParams.getAll('video').length!==1||[...u.searchParams.keys()].some(k=>k!=='video'))return null;
 return {player:m[1],video:v};}catch{return null}
}
export function deadline(p,ms=6000){let t;return Promise.race([Promise.resolve(p),new Promise((_,reject)=>{t=setTimeout(()=>reject(Error('O player não respondeu a tempo.')),ms)})]).finally(()=>clearTimeout(t))}
function loadLibrary(id){
 if(window.dailymotion?.createPlayer)return Promise.resolve(window.dailymotion);
 if(!library){let s=document.createElement('script');s.src='https://geo.dailymotion.com/libs/player/'+id+'.js';s.async=true;
 library=deadline(new Promise((resolve,reject)=>{s.onload=()=>window.dailymotion?.createPlayer?resolve(window.dailymotion):reject(Error('SDK indisponível.'));s.onerror=()=>reject(Error('SDK indisponível.'));document.body.append(s)}),12000).catch(e=>{s.remove();library=null;throw e});}
 return library;
}
export function dmPointAdapter(player,video){
 async function state(){const s=await deadline(player.getState());if(s?.videoId!==video)throw Error('O player está exibindo outro vídeo.');if(s.adIsPlaying||s.adPosition)throw Error('Aguarde o anúncio terminar.');if(s.playerError||s.playerIsCriticalPathReady===false||!Number.isFinite(s.videoTime)||s.videoTime<0||!Number.isFinite(s.videoDuration)||s.videoDuration<=0)throw Error('Aguarde o vídeo carregar.');return s;}
 return {measure:async()=>{const s=await state();return {position:s.videoTime,playing:s.videoIsPlaying===true&&s.videoIsBuffering!==true}},readPoint:async()=>{const s=await state();return s.videoTime},seek:async pos=>{const s=await state();if(pos>s.videoDuration)throw Error('Esse momento ultrapassa a duração do vídeo.');await deadline(player.seek(pos));}};
}
export function startDmPoint(config,mount,onReady,onError,onEnded){
 let disposed=false,instance=null;const dispose=()=>{disposed=true;try{if(instance?.destroy)Promise.resolve(instance.destroy()).catch(()=>{});}catch{}mount.remove();};
 (async()=>{try{const sdk=await loadLibrary(config.player);if(disposed)return;
 const job=Promise.resolve(sdk.createPlayer(mount.id,{video:config.video,player:config.player}));
 job.then(p=>{if(disposed)try{Promise.resolve(p.destroy?.()).catch(()=>{})}catch{}},()=>{});
 instance=await deadline(job,15000);if(disposed)return;
 if(typeof instance.getState!=='function'||typeof instance.seek!=='function')throw Error('SDK sem controle de tempo.');if(onEnded&&typeof instance.on==='function'&&sdk.events?.VIDEO_END)instance.on(sdk.events.VIDEO_END,state=>{if(!disposed&&(!state?.videoId||state.videoId===config.video))onEnded()});
 onReady(dmPointAdapter(instance,config.video));
 }catch(e){if(!disposed)onError(e)}})();return dispose;
}
export async function readSyncPoint(adapter){if(!adapter)throw Error('Este player não disponibiliza Sync Point automático.');let n=adapter.readPoint?await adapter.readPoint():adapter.sample?.()?.position;if(!Number.isFinite(n)||n<0||n>86400)throw Error('Aguarde o vídeo carregar antes de enviar o momento.');return Math.floor(n);}
