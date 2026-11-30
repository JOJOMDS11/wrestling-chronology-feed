const buffers=new WeakMap();
export function messageNonce(){return Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')}
export function queueWatchSample(rt,event,scope,part,seconds,at=Date.now()){
 const token=rt.jojoMemberSession?.token;
 if(!token||!event||!Number.isFinite(seconds)||seconds<=0||seconds>5)return;
 let data=buffers.get(rt);
 if(!data||data.token!==token){if(data)clearInterval(data.timer);data={token,items:new Map(),pending:null,busy:false};data.timer=setInterval(()=>flush(rt,data),10000);buffers.set(rt,data)}
 const key=event+'|'+scope+'|'+part;
 let item=data.items.get(key);
 if(!item){item={id:event,scope,part,slots:new Set(),remainder:0};data.items.set(key,item)}
 item.remainder+=seconds;
 const end=Math.floor(at/1000)-1, count=Math.floor(item.remainder);
 item.remainder-=count;
 for(let i=0;i<count;i++)item.slots.add(end-i);
}
async function flush(rt,data){
 if(data.token!==rt.jojoMemberSession?.token){clearInterval(data.timer);return}
 if(data.busy)return;
 if(!data.pending){
  const min=Math.floor(Date.now()/1000)-160;
  for(const [key,item] of data.items){
   const slots=[...item.slots].filter(t=>t>=min).sort((a,b)=>a-b).slice(0,45);
   for(const t of item.slots)if(t<min||slots.includes(t))item.slots.delete(t);
   if(!item.slots.size&&!slots.length)data.items.delete(key);
   if(!slots.length)continue;
   data.pending={id:item.id,scope:item.scope,part:item.part,seconds:slots.length,slots,nonce:messageNonce()};break;
  }
 }
 if(!data.pending)return;
 data.busy=true;
 try{await rt.jcCall('watch',data.pending);data.pending=null}
 catch(error){if([400,403,404].includes(error.status)||Date.now()/1000-data.pending.slots.at(-1)>160)data.pending=null}
 finally{data.busy=false}
}
