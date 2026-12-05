// A catalogue group only. All persisted keys retain the actual promotion.
export const companyPrograms=Object.freeze({
  wwe:['RAW','SmackDown','NXT','Main Event','PPVs / PLEs','Outros / Especiais'],
  stardom:['Especial','New Blood','PPVs / Eventos especiais','Torneio','Turnê'],
  aew:['Dynamite','Collision','Rampage','PPVs / PLEs','Outros / Especiais'],
  roh:['ROH on HonorClub','Final Battle','PPVs / PLEs','Outros / Especiais'],
  cmll:['Arena México','Arena Coliseo','Programação especial','Torneios','PPVs / Eventos especiais']
});
export const selectiveCompanies=Object.freeze({
  noah:'NOAH',ajpw:'AJPW',marigold:'Marigold',ddt:'DDT',dragongate:'Dragon Gate',
  tjpw:'TJPW',sendaigirls:'Sendai Girls',seadlinnng:'SEAdLINNNG',bjw:'BJW',
  gleat:'GLEAT',marvelous:'Marvelous',basara:'BASARA',ganbare:'Ganbare',cmll:'CMLL'
});
export const isSelective=code=>Object.hasOwn(selectiveCompanies,code);

export function configureSelectiveFilter(R,group){
  let label=R.$('selective40Filter'),select=R.$('selective40Company');
  if(!label){
    label=document.createElement('label');label.id='selective40Filter';label.textContent='Companhia ';
    select=document.createElement('select');select.id='selective40Company';
    select.add(new Option('Todas deste acervo',''));
    for(const [code,name] of Object.entries(selectiveCompanies))select.add(new Option(name,code));
    select.onchange=()=>R.apply();label.append(select);
    R.$('companies').after(label);
  }
  label.hidden=!group;
}
