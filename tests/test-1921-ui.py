"""Isolated Chromium test of the partial-match viewer; simulated authenticated API."""
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]/'assets/push2fast'
html='''<!doctype html><div id="stPlayerEmpty"><h2></h2></div><section id="jl1921Partial" hidden></section><script type="module">
import {renderPartial} from '/partial-matches.js';
const r={id:'a',title:'Test Event',sources:[]};
const rows=[{label:'Ordinary',url:'https://www.dailymotion.com/video/xabc'},{label:'Rated',url:'https://www.dailymotion.com/video/xdef',stars:4.5},{label:'Historic',url:'https://ok.ru/video/123456789',historic:true}];
const R={state:{current:r},jojoMemberSession:{token:'test'},$:id=>document.getElementById(id),jlHasVideo:r=>r.sources.length>0,watchId:()=> 'njpw|a',jojoAccount:async()=>({rows}),jojoIsAdmin:()=>false};
window.testRender=async full=>{r.sources=full?[{type:'okru'}]:[];await renderPartial(R,r)};
await window.testRender(false);document.body.dataset.ready='1';</script>'''
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 page=browser.new_page()
 def handle(route):
  path=route.request.url.split('?',1)[0].rsplit('/',1)[-1]
  if path.endswith('.js') and (root/path).is_file():route.fulfill(status=200,content_type='text/javascript',body=(root/path).read_text())
  else:route.fulfill(status=200,content_type='text/html',body=html)
 page.set_content('<div id="stPlayerEmpty"><h2></h2></div><section id="jl1921Partial" hidden></section>')
 source=(root/'partial-matches.js').read_text().split('\n',1)[1].replace('export function ','function ').replace('export async function ','async function ')
 fixture=html.split("import {renderPartial} from '/partial-matches.js';",1)[1].split('</script>',1)[0]
 page.evaluate('(async()=>{'+source+'\n'+fixture+'})()');page.wait_for_selector('body[data-ready="1"]',state='attached')
 assert page.locator('#jl1921Partial .jl1921-match').count()==3
 assert 'não temos o show completo' in page.locator('#stPlayerEmpty h2').inner_text()
 page.evaluate('window.testRender(true)');assert page.locator('#jl1921Partial .jl1921-match').count()==2
 assert 'Ordinary' not in page.locator('#jl1921Partial').inner_text()
 browser.close();print('PASS: 3 lutas sem show, 2 com show, aviso e filtro corretos')
