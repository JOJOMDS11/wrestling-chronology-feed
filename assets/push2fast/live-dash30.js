const library=new URL('../vendor/dashjs-5.2.1/dash.mediaplayer.min.js',import.meta.url);
let pending;
function loadDash(){
  if(!pending){
    pending=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=library.href;
      script.onload=()=>{
        if(typeof globalThis.dashjs?.MediaPlayer==='function')resolve(globalThis.dashjs);
        else reject(Error('Biblioteca DASH indisponível.'));
      };
      script.onerror=()=>reject(Error('Falha ao carregar o player DASH.'));
      document.head.append(script);
    }).catch(error=>{pending=null;throw error;});
  }
  return pending;
}

export function attachDash(video,url,onReady,onError){
  let player,closed=false,reported=false,ready=false;
  const fail=message=>{
    if(closed||reported)return;
    reported=true;
    onError(message);
  };
  const timeout=setTimeout(()=>fail('Tempo limite para iniciar DASH.'),25000);
  loadDash().then(dash=>{
    if(closed||reported)return;
    if(!globalThis.MediaSource)throw Error('DASH indisponível neste navegador.');
    player=dash.MediaPlayer().create();
    player.updateSettings({streaming:{retryAttempts:{MPD:1,MediaSegment:1,InitializationSegment:1}}});
    player.on(dash.MediaPlayer.events.STREAM_INITIALIZED,()=>{
      if(closed||reported||ready)return;
      ready=true;clearTimeout(timeout);onReady();
    });
    player.on(dash.MediaPlayer.events.ERROR,()=>{
      clearTimeout(timeout);
      fail('Falha na fonte DASH. Confira disponibilidade e permissão ou selecione outro servidor.');
    });
    player.initialize(video,url,false);
  }).catch(error=>{clearTimeout(timeout);fail(error.message);});
  return ()=>{
    closed=true;clearTimeout(timeout);
    if(player)player.reset();
  };
}

