export function addCoverStatus(R,card,img,event,hasPartial){
  const tag=document.createElement('span');
  tag.className='mega21-cover-status';
  const update=()=>{
    const company=event._company||event.company||'';
    const full=R.jlHasVideo(event);
    const label=full?'':hasPartial?'Lutas disponíveis':event.provisional||event.scheduled&&event.date>=R.jojoLiveDate(0)
      ?'Aguardando vídeo':'Sem vídeo disponível';
    tag.replaceChildren();
    if(label)tag.append(document.createTextNode(label));
    if(img.dataset.jojoFallback==='1'&&company){
      const logo=document.createElement('span');logo.className='mega21-cover-company';
      logo.textContent=R.names[company]||company.toUpperCase();
      if(typeof R.rc82CompanyLogo==='function')R.rc82CompanyLogo(company,logo);
      tag.prepend(logo);
    }
    tag.hidden=!tag.childNodes.length;
  };
  const frame=document.createElement('span');frame.className='mega21-cover-frame';
  img.replaceWith(frame);frame.append(img,tag);
  img.addEventListener('jojo-poster-state',update);
  update();
}
