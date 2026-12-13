'use strict';
const fs=require('node:fs'),{chromium}=require('playwright');
const [base,input,out]=process.argv.slice(2),raw=JSON.parse(fs.readFileSync(input,'utf8')),origin=new URL(base).origin;
fs.mkdirSync(out,{recursive:true});
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
try{for(const w of [360,390,414,1280]){
 const m=w<641,c=await b.newContext({viewport:{width:w,height:w===360?780:m?844:900},isMobile:m,hasTouch:m,storageState:{...raw,origins:raw.origins.map(o=>({...o,origin}))}});
 const p=await c.newPage();p.setDefaultTimeout(10000);p.on('pageerror',e=>fs.appendFileSync(out+'/errors.txt',e.message+'\n'));await p.goto(base,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>Game.state?.day===225);
 const tab=p.locator('[data-tab=shop]');if(m)await tab.tap();else await tab.click();
 await p.evaluate(async()=>{await Promise.all([document.fonts.load('16px Galmuri11'),document.fonts.load('bold 16px Galmuri11')]);await document.fonts.ready;});
 const label=p.locator('.item-name').filter({hasText:'그레이모의 잿빛 모피'}).first(),row=p.locator('.item-row').filter({has:label});
 await p.waitForFunction(()=>[...document.querySelectorAll('.item-name')].some(e=>e.textContent.includes('그레이모의 잿빛 모피')&&e.getBoundingClientRect().width>0));
 await label.evaluate(e=>e.closest('.item-row').scrollIntoView({block:'center',behavior:'instant'}));
 await p.waitForTimeout(280);
 const v=await label.evaluate(e=>{const r=e.closest('.item-row'),grow=r.querySelector('.grow'),y=d=>[d?.getBoundingClientRect().width,d?.getBoundingClientRect().height,d?.clientWidth,d?.scrollWidth];
  return {viewport:innerWidth,item:y(e),column:y(grow),row:y(r),buttons:[...r.querySelectorAll('button')].map(x=>({kind:x.textContent,y:x.offsetTop,w:x.offsetWidth,tx:x.getBoundingClientRect().top}))};});
 fs.appendFileSync(out+'/widths.jsonl',JSON.stringify(v)+'\n');
 if([360,390,414,1280].includes(w)){
  await row.evaluate(e=>e.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));await p.waitForTimeout(160);
  await p.screenshot({path:out+'/shop-row-'+w+'.jpg',type:'jpeg',quality:73});
 }
 await c.close();
}}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
