// JOJO 1.9.8 — ferramentas administrativas; carregado com AutoMatch.
// Apenas formatos oficiais de incorporação. Não extrai URLs de mídia.
import {dmShared,dmSaveShared} from './dailymotion.js?v=20110';
export function dmToolParse(raw, player='') {
  const text=String(raw||'').trim();
  const valid=v=>/^[A-Za-z0-9]{1,40}$/.test(v);
  let u;
  try {u=new URL(text)} catch {throw new Error('Cole a URL HTTPS individual do vídeo ou do embed oficial.');}
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash)throw new Error('Use uma URL HTTPS oficial do Dailymotion.');
  let id='',p=String(player||'').trim(),m;
  if(u.hostname==='geo.dailymotion.com'&&(m=u.pathname.match(/^\/player\/([A-Za-z0-9]+)\.html$/))){p=m[1];id=u.searchParams.get('video')||'';}
  else if(['dailymotion.com','www.dailymotion.com'].includes(u.hostname)&&(m=u.pathname.match(/^\/(?:embed\/)?video\/([A-Za-z0-9]+)\/?$/)))id=m[1];
  else if(u.hostname==='dai.ly'&&(m=u.pathname.match(/^\/([A-Za-z0-9]+)\/?$/)))id=m[1];
  else throw new Error('Formato não reconhecido. Use dailymotion.com/video/ID, dai.ly/ID ou geo.dailymotion.com/player/ID.html?video=ID.');
  if(!valid(id))throw new Error('ID do vídeo inválido.');
  if(!valid(p))throw new Error('Informe o Player ID oficial obtido no seu Dailymotion Studio.');
  return {id,player:p,url:'https://geo.dailymotion.com/player/'+p+'.html?video='+id};
}
export function mountAdminTools(panel,R){
  const E=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
  const box=E('section','jc-panel jt198-tools');box.dataset.am191Pane='tools';
  const archive=E('section','jt198-card'),dm=E('section','jt198-card');
  archive.append(E('h3','','📦 Internet Archive'),E('p','jc-note','Ferramenta existente de consulta e revisão. Use somente materiais que você tem autorização para compartilhar. Nenhum vínculo é aprovado sem confirmação.'));
  const input=panel.querySelector('#archInput'),results=panel.querySelector('#archPanel');
  if(input&&results){const wrapper=input.closest('.archBox');if(wrapper){delete wrapper.dataset.am191Pane;archive.append(wrapper)}delete results.dataset.am191Pane;archive.append(results);}
  else archive.append(E('p','jc-note','Ferramenta indisponível nesta versão do HTML.'));
  dm.append(E('h3','','▶ Dailymotion · configurar player'),E('p','jc-note','1. Abra o Studio, entre em Players e copie seu Player ID. 2. Cole um vídeo autorizado. 3. Gere e teste o embed oficial.'));
  const links=E('div','jt198-actions');for(const [label,url] of [['Abrir Dailymotion Studio','https://www.dailymotion.com/partner'],['Documentação oficial','https://developers.dailymotion.com/docs/iframe-web']]){const a=E('a','act secondary',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';links.append(a)}dm.append(links);
  const field=(label,placeholder)=>{const l=E('label','jt198-field',label),i=E('input');i.type='text';i.placeholder=placeholder;i.autocomplete='off';l.append(i);dm.append(l);return i};
  const player=field('Player ID do Studio','ID do seu player'),video=field('URL do vídeo ou embed oficial','https://www.dailymotion.com/video/...');
  const msg=E('p','jc-note');msg.setAttribute('role','status');const output=field('Embed gerado','Aparece depois de gerar');output.readOnly=true;
  const controls=E('div','jt198-actions'),stage=E('div','jt198-preview');stage.hidden=true;
  const key=()=>R.jojoPrivateKey('jc197_dm_player');
  const authorized=()=>R.jojoIsAdmin();
  let sharedLoaded="";
  function stop(){stage.replaceChildren();stage.hidden=true;}
  function restore(){if(!authorized()||sharedLoaded===key())return;sharedLoaded=key();try{player.value=localStorage.getItem(key())||''}catch{player.value=''};let initial=player.value;dmShared(R,true).then(id=>{if(authorized()&&id&&player.value===initial)player.value=id})}
  function make(){if(!authorized())throw Error('Acesso exclusivo do administrador.');const x=dmToolParse(video.value,player.value);player.value=x.player;output.value=x.url;return x;}
  function run(fn){try{fn()}catch(e){msg.textContent=e.message;}}
  function button(label,fn){const b=E('button','act secondary',label);b.type='button';b.onclick=()=>run(fn);controls.append(b);return b;}
  button('Salvar Player ID',()=>{if(!authorized())throw Error('Acesso exclusivo do administrador.');const p=player.value.trim();if(!/^[A-Za-z0-9]{1,40}$/.test(p))throw Error('Informe um Player ID válido do Studio.');localStorage.setItem(key(),p);msg.textContent='Player ID salvo neste navegador e reutilizado no editor de lutas.';});
  const globalSave=E('button','act primary','Salvar para todos os membros');globalSave.type='button';globalSave.onclick=async()=>{if(!authorized())return;let id=player.value.trim();if(!confirm(id?'Confirma que possui autorização para utilizar este Player ID no JOJO?':'Desativar o Player ID compartilhado?'))return;globalSave.disabled=true;try{await dmSaveShared(R,id);msg.textContent=id?'Player ID compartilhado salvo na Oracle.':'Player compartilhado desativado.'}catch(e){msg.textContent=e.message}finally{globalSave.disabled=false}};controls.append(globalSave);
  button('Gerar embed',()=>{stop();make();msg.textContent='Endereço gerado. A reprodução depende da configuração do player e da autorização do vídeo.';});
  button('Testar player',()=>{stop();const x=make(),f=E('iframe');f.title='Prévia Dailymotion';f.src=x.url;f.allow='autoplay; fullscreen; picture-in-picture; web-share';f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';stage.append(f);stage.hidden=false;msg.textContent='Prévia aberta. Confira a reprodução manualmente; o navegador não confirma erros internos do iframe.';});
  const copy=button('Copiar embed',()=>{const x=make();if(!navigator.clipboard?.writeText){output.select();msg.textContent='Selecione e copie o endereço gerado.';return;}navigator.clipboard.writeText(x.url).then(()=>msg.textContent='Embed copiado.').catch(()=>{output.select();msg.textContent='Copie o endereço selecionado manualmente.';});});
  button('Fechar prévia',()=>{stop();msg.textContent='Prévia encerrada.'});
  video.addEventListener('input',()=>{output.value='';stop()});player.addEventListener('input',()=>{output.value='';stop()});
  dm.append(controls,msg,stage);box.append(archive,dm);panel.append(box);
  panel.addEventListener('close',stop);new MutationObserver(()=>{if(!panel.open||panel.dataset.am191Active!=='tools'||!authorized())stop();else restore()}).observe(panel,{attributes:true,attributeFilter:['open','data-am191-active']});
  return box;
}
