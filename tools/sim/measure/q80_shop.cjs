'use strict';
const fs=require('node:fs'),{chromium}=require('playwright');
const [before,after,input,out]=process.argv.slice(2),raw=JSON.parse(fs.readFileSync(input,'utf8'));
const delay=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
try{for(const [name,base] of [['before',before],['after',after]])for(const w of [390,1280]){
 const m=w===390,ctx=await b.newContext({viewport:{width:w,height:m?844:900},hasTouch:m,isMobile:m,storageState:{...raw,origins:raw.origins.map(x=>({...x,origin:new URL(base).origin}))}});
 const p=await ctx.newPage();p.setDefaultTimeout(7000);await p.goto(base,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>Game.state?.day===225);
 const tap=l=>m?l.tap():l.click();
 await tap(p.locator('[data-tab=shop]'));
 const capture=async(mode)=>{
  const x=await p.evaluate(()=>({gold:Game.state.gold,scroll:document.documentElement.scrollWidth,note:document.querySelector('.refine-note')?.innerText??null,items:[...document.querySelectorAll('.item-row')].map(e=>{
   const r=e.getBoundingClientRect(),n=e.querySelector('.item-name'),q=n?.getBoundingClientRect();
   return [n?.innerText??'',r.width,+r.height.toFixed(1),q&&+q.width.toFixed(1),q&&+q.height.toFixed(1)];
  }).filter(t=>t[0])}));
  console.log(JSON.stringify({name,w,mode,...x}));return x;
 };
 const item=p.locator('.item-name').filter({hasText:'그레이모'}).first();
 if(await item.count()){
  await item.scrollIntoViewIfNeeded();await p.screenshot({path:out+'/'+name+'-'+w+'.jpg',type:'jpeg',quality:68});
 }
 const first=await capture('list');
 if(name==='after'){
  const l=p.locator('.refine-btn:enabled').first();
  await l.scrollIntoViewIfNeeded();
  const pos=await l.boundingBox(),xy=[Math.floor(pos.x+30),Math.floor(pos.y+pos.height/2)];
  const press=()=>m?p.touchscreen.tap(...xy):p.mouse.click(...xy);
  await press();await press();
  const rapid=await capture('rapid physical double');
  await delay(450);
  await tap(p.locator('.refine-open .refine-btn'));
  const paid=await capture('deliberate confirmation');
  if(first.gold!==rapid.gold||rapid.gold-paid.gold!==800)process.exitCode=1;
 }
 await ctx.close();
}}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
