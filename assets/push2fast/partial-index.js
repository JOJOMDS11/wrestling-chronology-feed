// 1.9.32: authenticated availability index. Never changes full-show sources.
let cached=null;
export async function loadPartialIndex(R,force=false){
 const token=R.jojoMemberSession?.token;if(!token){cached=null;return new Map()}
 if(!force&&cached?.token===token&&Date.now()-cached.at<30000)return cached.promise;
 const entry={token,at:Date.now(),map:cached?.token===token?cached.map:new Map()};
 entry.promise=R.jojoAccount('community_critic_partial_index',{}).then(d=>{
  if(R.jojoMemberSession?.token!==token)return new Map();
  entry.map=new Map((d.rows||[]).filter(x=>typeof x.event_id==='string'&&x.count>0).map(x=>[x.event_id,x]));return entry.map;
 }).catch(e=>{entry.at=0;console.warn('Índice de lutas indisponível',e.message);return entry.map});cached=entry;return entry.promise;
}
export function partialInfo(R,r){return cached?.token===R.jojoMemberSession?.token?cached?.map.get(R.watchId(r)):undefined}
export function hasContent(R,r){return R.jlHasVideo(r)||!!partialInfo(R,r)?.count}
export function contentFits(R,r,mode){const i=partialInfo(R,r);return mode==='shows'?R.jlHasVideo(r):mode==='matches'?!!i?.count:mode==='legendary'?!!i?.legendary:true}
export function partialText(R,r){let n=partialInfo(R,r)?.count||0;return n?n+' '+(n===1?'luta disponível':'lutas disponíveis')+(!R.jlHasVideo(r)?' · Show completo indisponível':''):''}
export async function enrichPreview(R,rows){const map=await loadPartialIndex(R);const known=new Set(rows.map(r=>R.watchId(r)));const missing=new Set([...map.keys()].filter(k=>!known.has(k)).map(k=>k.split('|')[0]).filter(c=>R.codes.includes(c)));for(const c of missing){try{const all=await R.jl162Rows(c);for(const r of all){const row={...r,_company:c};const id=R.watchId(row);if(map.has(id)&&!known.has(id)){rows.push(row);known.add(id)}}}catch(e){console.warn('Catálogo parcial',c,e.message)}}return rows}
export async function refreshAfterPartial(R,r){await loadPartialIndex(R,true);if(!R.jojoMemberSession?.token)return;if(r&&partialInfo(R,r)&&!R.stAllRows.some(x=>R.watchId(x)===R.watchId(r)))R.stAllRows.push(r);if(R.stView==='library'&&R.state.rows.length)R.apply();else if(R.stView==='home')R.stRenderHome();}
