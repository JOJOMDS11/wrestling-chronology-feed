// Pure browser links: no fetch, no Serper, no automatic opening.
const brands={wwe:'WWE',nxt:'NXT',aew:'AEW',njpw:'NJPW',roh:'ROH',tna:'TNA',wcw:'WCW',ecw:'ECW',stardom:'STARDOM',lucha:'Lucha Underground'};
const official={wwe:'wwe.com',nxt:'wwe.com',aew:'allelitewrestling.com',njpw:'njpw1972.com',roh:'rohwrestling.com',tna:'tnawrestling.com',stardom:'wwr-stardom.com'};
const clean=x=>String(x||'').replace(/\s+/g,' ').trim();
export function eventQuery(e={},label=''){const co=clean(e._company||e.company),title=clean(e.title||e.event||e.show),brand=brands[co.toLowerCase()]||co;return [brand&& !title.toLowerCase().startsWith(brand.toLowerCase()+' ')&&title.toLowerCase()!==brand.toLowerCase()?brand:'',title,clean(e.date),clean(label)].filter(Boolean).join(' ');}
export function googleURL(q,images=false){return 'https://www.google.com/search?'+(images?'tbm=isch&':'')+'q='+encodeURIComponent(q);}
export function searchOptions(e={},label='',kind='photo'){const q=eventQuery(e,label),co=clean(e._company||e.company).toLowerCase(),site=official[co];if(!q)return [];
 if(kind==='photo')return [['Google Imagens · '+(label?'luta':'capa'),googleURL(q+(label?' wrestling match photo':' poster'),true)],['Google Imagens · fotos do evento',googleURL(q+' '+(label?'match action':'event photos'),true)],['Google Imagens · '+(site?'fonte oficial':'arte / miniatura'),googleURL((site?'site:'+site+' ':'')+q+(label?' wrestling photos':' key art'),true)]];
 if(kind==='card')return [['Wikipedia · card do show',googleURL('site:en.wikipedia.org '+q+' wrestling')],['Google · match card',googleURL(q+' match card')],['Google · card oficial',googleURL((site?'site:'+site+' ':'')+q+' match card')]];
 if(kind==='show')return [['CAGEMATCH · nota geral',googleURL('site:cagematch.net '+q+' event rating')],['CAGEMATCH · ratings do show',googleURL('site:cagematch.net '+q+' ratings valid votes')],['Google · conferir evento',googleURL(q+' CAGEMATCH event rating')]];
 return [['WON · Dave Meltzer',googleURL(q+' Dave Meltzer WON star rating')],['CAGEMATCH · nota da luta',googleURL('site:cagematch.net '+q+' match rating')],['WON + CAGEMATCH',googleURL(q+' WON rating CAGEMATCH')]];
}
export function linkGroup(e,label='',kind='photo'){const box=document.createElement('div');box.className='jojo-free-search';box.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin:8px 0';for(const [text,url] of searchOptions(e,label,kind)){const a=document.createElement('a');a.className='act secondary';a.textContent=text+' ↗';a.href=url;a.target='_blank';a.rel='noopener noreferrer';box.append(a)}return box;}
