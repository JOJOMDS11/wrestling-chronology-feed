// Always allow opening a card, including an empty card with admin queue controls.
export function configureCardButton(R,b,r){
 b.classList.add('jc1917-card');b.disabled=!r||!R.jojoMemberSession;
 const token=R.jojoMemberSession?.token;b.title='Ver card de lutas / disponibilidade';
 b.onclick=()=>{if(r&&!b.disabled&&R.jojoMemberSession?.token===token)R.jcOpenEvent(r,true)};return b;
}
