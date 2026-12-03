// Public video pages and official, explicitly supplied Dailymotion embeds only.
export function dailymotionSpec(raw){
 try{
  const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash)return null;
  const h=u.hostname,p=u.pathname;
  if(h==='geo.dailymotion.com'&&/^\/player\/[A-Za-z0-9]{1,40}\.html$/.test(p)&&/^[A-Za-z0-9]{1,64}$/.test(u.searchParams.get('video')||'')&&[...u.searchParams.keys()].every(k=>k==='video')&&u.searchParams.getAll('video').length===1)return {embed:u.href,playerId:p.split('/').pop().slice(0,-5),dailymotion:true,page:false,publicUrl:'https://www.dailymotion.com/video/'+u.searchParams.get('video')};
  const m=['dailymotion.com','www.dailymotion.com'].includes(h)?p.match(/^\/video\/([A-Za-z0-9]+)\/?$/):h==='dai.ly'?p.match(/^\/([A-Za-z0-9]+)\/?$/):null;
  if(!m||m[1].length>64||u.search)return null;const url='https://www.dailymotion.com/video/'+m[1];return {embed:url,dailymotion:true,page:true,publicUrl:url};
 }catch{return null}
}

let cached=null, pending=null;
export async function dmShared(rt,force=false){
 const token=rt.jojoMemberSession?.token;if(!token)return '';
 if(!force&&cached?.token===token&&Date.now()-cached.at<60000)return cached.id;
 if(!force&&pending?.token===token)return pending.job;
 const job=rt.jojoAccount('community_critic_dm_get').then(d=>{if(rt.jojoMemberSession?.token!==token)return '';const id=/^[A-Za-z0-9]{1,40}$/.test(d.player||'')?d.player:'';cached={token,id,at:Date.now()};return id}).catch(()=> '').finally(()=>{if(pending?.job===job)pending=null});pending={token,job};return job;
}
export async function dmSaveShared(rt,player){
 const token=rt.jojoMemberSession?.token;if(!token||!rt.jojoIsAdmin())throw Error('Somente Admin.');
 player=String(player||'').trim();if(player&&!/^[A-Za-z0-9]{1,40}$/.test(player))throw Error('Player ID inválido.');
 const d=await rt.jojoAccount('community_critic_dm_save',{player,authorized:true});if(rt.jojoMemberSession?.token!==token)throw Error('Sessão alterada.');cached={token,id:d.player||'',at:Date.now()};return cached.id;
}
export async function dmPlayback(rt,raw){
 const d=dailymotionSpec(raw);
 if(!d||!d.page)return d;
 const videoId=new URL(d.publicUrl).pathname.split('/').filter(Boolean).pop();
 const id=await dmShared(rt);
 // Prefer the site's configured Geo player, but keep ordinary Dailymotion
 // links inside the site's player when no shared player ID is configured.
 if(id)return dailymotionSpec('https://geo.dailymotion.com/player/'+id+'.html?video='+videoId);
 return {embed:'https://www.dailymotion.com/embed/video/'+videoId,dailymotion:true,page:false,publicUrl:d.publicUrl};
}
export function roomCode(raw){const s=String(raw||'').trim();if(/^[a-f0-9]{16}$/i.test(s))return s.toLowerCase();try{const u=new URL(s);if(u.origin!==location.origin||u.pathname!==location.pathname)return '';const code=new URLSearchParams(u.hash.slice(1)).get('jojoRoom')||u.searchParams.get('jojoRoom')||'';return /^[a-f0-9]{16}$/i.test(code)?code.toLowerCase():''}catch{return ''}}
