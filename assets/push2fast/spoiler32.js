// Guard external rating/card references, including dynamically mounted screens.
const WARNING = 'ATENÇÃO: ESTE LINK CONTÉM OU PODE CONTER SPOILERS!\n\nA página externa pode revelar vencedores, resultados e acontecimentos do show.\n\nDeseja continuar?';
export function isSpoilerReference(a){
  if(!a?.href)return false;
  let u;try{u=new URL(a.href)}catch{return false}
  if(u.protocol!=='https:'||u.username||u.password)return false;
  if(a.hasAttribute('data-spoiler-reference'))return true;
  const label=a.textContent.trim();
  if(/^(?:·\s*)?(?:(?:ver|conferir)\s+(?:a\s+)?(?:fonte|referência)|fonte\s+da\s+nota\s+WON\b|fonte\s+CAGEMATCH\b|fonte(?:\s+local)?\s*↗|CAGEMATCH\s*·\s*nota|(?:consultar|pesquisar|buscar).*(?:CAGEMATCH|WON))/i.test(label))return true;
  return /(^|\.)cagematch\.net$/i.test(u.hostname)||/\bspoilers\b/i.test(label);
}
export function installSpoilerGuard(isAdmin=()=>false){
  const guard=e=>{
    try{if(typeof isAdmin==='function'&&isAdmin())return;}catch{}
    const a=e.target?.closest?.('a[href]');
    if(!isSpoilerReference(a)||e.defaultPrevented)return;
    if(e.type==='auxclick'&&e.button!==1)return;
    if(!window.confirm(WARNING)){e.preventDefault();e.stopImmediatePropagation();}
  };
  document.addEventListener('click',guard,true);
  document.addEventListener('auxclick',guard,true);
}
