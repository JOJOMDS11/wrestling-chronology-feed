const LABELS={won:'WON',cage:'CAGEMATCH',jojo:'JOJO'};
const QUALITY=[9,8,7,6,5,4,2];
export function scoreLevel(source,score){
  if(!Number.isFinite(score))return 'empty';
  const normalized=source==='cage'?score:score*2;
  const index=QUALITY.findIndex(value=>normalized>=value);
  return index<0?'1':String(8-index);
}
export function scoreBadge(source,score){
  const badge=document.createElement('span');
  badge.className='rating30-value';
  badge.dataset.ratingValue='';
  badge.dataset.quality=scoreLevel(source,score);
  const suffix=source==='cage'?'/10':source==='jojo'?'/5':'★';
  badge.textContent=LABELS[source]+' '+(Number.isFinite(score)
    ?score.toLocaleString('pt-BR',{maximumFractionDigits:10})+suffix:'—');
  return badge;
}

