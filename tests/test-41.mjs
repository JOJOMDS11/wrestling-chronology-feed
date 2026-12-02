import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {suggestions} from '../assets/push2fast/card-capture38.js';
import {canonicalRatingRef,scopedRatingPaste} from '../assets/push2fast/cage37.js';

const event={title:'AEW Double or Nothing 2023',date:'2023-05-28',company:'aew'};
const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/aew-double-or-nothing-2023-capture.json',import.meta.url),'utf8'));
const labels=fixture.text.split('\n').filter(line=>line.includes('\t')).slice(1).map(line=>line.split('\t')[0]);
const rows=labels.map((label,index)=>({id:'match-'+(index+1),label}));

test('captura real do usuário: associa as linhas, notas WON, CAGEMATCH e votos',()=>{
 const found=suggestions(JSON.stringify(fixture),rows,event);
 assert.equal(found.length,9);
 const byId=Object.fromEntries(found.map(item=>[item.match,item]));
 assert.equal(byId['match-1'].won[0],4.25);
 assert.equal(byId['match-1'].cage[0],7.10);
 assert.equal(byId['match-1'].votes,533);
 assert.equal(byId['match-2'].won[0],3.25);
 assert.equal(byId['match-2'].cage[0],3.54);
 assert.equal(byId['match-3'].won[0],4.00);
 assert.equal(byId['match-4'].cage[0],6.69);
 assert.equal(byId['match-5'].won[0],1.25);
 assert.deepEqual(byId['match-5'].cage,[]); // CAGEMATCH marks it not eligible.
 assert.equal(byId['match-6'].cage[0],5.67);
 assert.equal(byId['match-9'].cage[0],8.80);
 assert.equal(byId['match-10'].won[0],5.00);
 assert.equal(byId['match-10'].cage[0],8.73);
 for(const item of found){
  assert.deepEqual(item.wonRefs,[]);
  assert.deepEqual(item.cageRefs,[]); // The copied page only had event links, not match id=111 links.
  assert.deepEqual(item.eventRefs,['https://www.cagematch.net/?id=1&nr=361921']);
 }
});

test('mantém referências WON e CAGEMATCH separadas por coluna',()=>{
 const capture={jojoRatingCapture:5,text:'AEW Double or Nothing 2023\nMay 28, 2023',links:[],tables:[{
  context:'AEW Double or Nothing 2023\nMay 28, 2023',rows:[
   {cells:['Luta','CAGEMATCH Matchguide Rating','WON (Dave Meltzer)'],header:true,links:[]},
   {cells:['Unsanctioned Match – Adam Cole vs. Chris Jericho','3.54 (552 votos)','***1/4'],links:[
    {url:'https://www.cagematch.net/?id=111&nr=987654',title:'CAGEMATCH match page',col:1},
    {url:'https://www.f4wonline.com/news/aew/aew-double-or-nothing-2023-results',title:'WON article',col:2}
   ]}
  ]
 }]};
 const found=suggestions(JSON.stringify(capture),[{id:'m1',label:'Unsanctioned Match – Adam Cole vs. Chris Jericho'}],event);
 assert.equal(found.length,1);
 assert.deepEqual(found[0].cageRefs,['https://www.cagematch.net/?id=111&nr=987654']);
 assert.deepEqual(found[0].wonRefs,['https://www.f4wonline.com/news/aew/aew-double-or-nothing-2023-results']);
 assert.notEqual(found[0].cageRefs[0],found[0].wonRefs[0]);
 assert.equal(found[0].cage[0],3.54);
 assert.equal(found[0].won[0],3.25);
});

test('não transforma link do evento id=1 em referência individual da luta',()=>{
 const capture={jojoRatingCapture:5,text:'AEW Double or Nothing 2023\nMay 28, 2023',links:[],tables:[{
  context:'AEW Double or Nothing 2023\nMay 28, 2023',rows:[
   {cells:['Luta','CAGEMATCH Matchguide Rating','WON'],header:true,links:[]},
   {cells:['Adam Cole vs. Chris Jericho','3.54 (552 votos)','***1/4'],links:[
    {url:'https://www.cagematch.net/?id=1&nr=361921',col:1}
   ]}
  ]
 }]};
 const found=suggestions(JSON.stringify(capture),[{id:'m1',label:'Adam Cole vs. Chris Jericho'}],event);
 assert.equal(found.length,1);
 assert.deepEqual(found[0].cageRefs,[]);
 assert.deepEqual(found[0].wonRefs,[]);
 assert.deepEqual(found[0].eventRefs,['https://www.cagematch.net/?id=1&nr=361921']);
});

test('recusa associação ambígua quando o card contém a mesma luta duas vezes',()=>{
 const capture={jojoRatingCapture:5,text:'AEW Double or Nothing 2023\nMay 28, 2023',tables:[{
  context:'AEW Double or Nothing 2023\nMay 28, 2023',rows:[
   {cells:['Luta','CAGEMATCH Matchguide Rating','WON'],header:true},
   {cells:['Adam Cole vs. Chris Jericho','3.54 (552 votos)','***1/4']}
  ]
 }]};
 const found=suggestions(JSON.stringify(capture),[
  {id:'m1',label:'Adam Cole vs. Chris Jericho'},
  {id:'m2',label:'Unsanctioned Match – Adam Cole vs. Chris Jericho'}
 ],event);
 assert.equal(found.length,0);
});

test('valida cada tipo de referência com regras próprias',()=>{
 assert.equal(canonicalRatingRef('https://www.cagematch.net/?id=1&nr=361921','match','cage'),'');
 assert.equal(canonicalRatingRef('https://www.cagematch.net/?id=1&nr=361921','match','won'),'');
 assert.equal(canonicalRatingRef('https://www.cagematch.net/?id=111&nr=987654','match','cage'),'https://www.cagematch.net/?id=111&nr=987654');
 assert.equal(canonicalRatingRef('https://www.cagematch.net/?id=111&nr=987654','match','won'),'https://www.cagematch.net/?id=111&nr=987654');
 assert.equal(canonicalRatingRef('https://www.f4wonline.com/news/aew/story?utm_source=google','match','won'),'https://www.f4wonline.com/news/aew/story');
 assert.equal(canonicalRatingRef('http://www.f4wonline.com/news/aew/story','match','won'),'');
});

test('normaliza nomes de equipes sem misturar lutas diferentes',()=>{
 const capture={jojoRatingCapture:5,text:'AEW Double or Nothing 2023\nMay 28, 2023',tables:[{
  context:'AEW Double or Nothing 2023\nMay 28, 2023',rows:[
   {cells:['Luta','CAGEMATCH Matchguide Rating','WON'],header:true},
   {cells:['AEW World Tag Team Title – FTR vs. Jay Lethal & Jeff Jarrett','7.10 (533 votes)','***1/4']},
   {cells:['House of Black vs. The Acclaimed & Billy Gunn','8.80 (765 votes)','****3/4']}
  ]
 }]};
 const found=suggestions(JSON.stringify(capture),[
  {id:'ftr',label:'Dax Harwood & Cash Wheeler vs. Jay Lethal & Jeff Jarrett'},
  {id:'hob',label:'Malakai Black, Brody King & Buddy Matthews vs. Max Caster, Anthony Bowens & Billy Gunn'}
 ],event);
 assert.deepEqual(found.map(x=>x.match).sort(),['ftr','hob']);
});

test('captura completa colada no formulário individual não mistura notas das outras lutas',()=>{
 const item=scopedRatingPaste(JSON.stringify(fixture),event,labels[0],'match');
 assert.deepEqual(item.won,[4.25]);
 assert.deepEqual(item.cage,[7.10]);
 assert.deepEqual(item.wonRefs,[]);
 assert.deepEqual(item.cageRefs,[]);
 assert.equal(item.conflict,false);
});
