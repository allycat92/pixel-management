'use strict';
// Reproduce pre-hire explanations and their click paths without hiring or editing a save.
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const [base,scoutInput,basicInput,out='out/recruit']=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const freshState=(input,base)=>{
 const source=JSON.parse(fs.readFileSync(input,'utf8'));
 return {...source,origins:source.origins.map(o=>({...o,origin:new URL(base).origin}))};
};
const shot=async(p,name)=>p.screenshot({path:`${out}/${name}.jpg`,type:'jpeg',quality:70,timeout:8000});
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 try{
 for(const width of [390,1280]) for(const [mode,input] of [['scout',scoutInput],['basic',basicInput]]){
  const mobile=width===390,ctx=await b.newContext({viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile,storageState:freshState(input,base)});
  const p=await ctx.newPage(),browserErrors=[];
  p.on('pageerror',e=>browserErrors.push(String(e)));
  const click=l=>mobile?l.tap({timeout:7000}):l.click({timeout:7000});
  await p.goto(base+(mode==='scout'?'?scout=1':''),{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>Game.state?.captains&&document.querySelector('#panel').hasChildNodes());
  await click(p.locator('[data-tab=recruit]'));
  const cs=mode==='scout'?'.card.prospect:not(.staff-card)':'.merc-card';
  const candidateCards=p.locator(cs).filter({has:p.locator('.trait[title]:not(.trait-hidden)')});
  const audit=await candidateCards.evaluateAll(cards=>cards.map(e=>[...e.querySelectorAll('.trait[title]:not(.trait-hidden)')].map(t=>({name:t.innerText,title:t.title,duplicate:e.innerText.replace(/\s+/g,' ').includes(t.title.replace(/\s+/g,' '))}))));
  const i=mode==='basic'?Math.max(0,audit.findIndex(c=>c.some(t=>!t.duplicate))):0;
  const choice=candidateCards.nth(i);
  const ix=mode==='basic'?Math.max(0,audit[i]?.findIndex(t=>!t.duplicate)??0):0;
  const target=choice.locator('.trait[title]:not(.trait-hidden)').nth(ix);
  await target.waitFor({state:'visible'});
  const full=await target.getAttribute('title');
  const card=async()=>choice.evaluate((e,title)=>({text:e.innerText,includes:e.innerText.replace(/\s+/g,' ').includes(title.replace(/\s+/g,' ')),
   traitText:e.querySelector('.trait-fx')?.innerText||'',help:e.querySelector('.prospect-note')?.innerText||'',open:e.querySelector('.prospect-head')?.getAttribute('aria-expanded')||null,
   matchingButtons:[...e.querySelectorAll('button,[role=button]')].map(x=>x.innerText),tip:[...document.querySelectorAll('[role=tooltip],[popover]:popover-open,.tooltip')].filter(x=>x.getClientRects().length).map(x=>x.innerText)}),full);
  const before=await card();
  await target.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
  if(mobile)await click(target);else await target.hover();await wait(mobile?280:850);
  const after=await card();
  await shot(p,`${mode}-recruit-${width}`);
  let held=null, afterHold=null;
  if(mobile){
   if(after.open==='true')await click(choice.locator('.prospect-head'));
   await target.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
   const r=await target.boundingBox(),x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2);
   assert(await target.evaluate((e,[x,y])=>e===document.elementFromPoint(x,y)||e.contains(document.elementFromPoint(x,y)),[x,y]));
   const d=await ctx.newCDPSession(p);
   await d.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await wait(830);held=await card();
   await d.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await wait(200);afterHold=await card();
  }
  let disclosure=null;
  if(mode==='scout'){
   const head=choice.locator('.prospect-head');
   if(await head.getAttribute('aria-expanded')!=='true')await click(head);
   disclosure=await card();
   assert(disclosure.traitText&&disclosure.help);
   if(mobile)await shot(p,'scout-recruit-390-open');
  }
  await click(p.locator('#menu-btn'));await wait(225);
  const checks=await p.evaluate(()=>[...document.querySelectorAll('#modal input[type=checkbox]')].map(x=>{
   const l=document.querySelector(`label[for="${x.id}"]`)||x.closest('label');
   const a=x.getBoundingClientRect(),b=l?.getBoundingClientRect();
   return {id:x.id,input:[a.width,a.height],label:b?[b.width,b.height]:null,text:l?.innerText};
  }));
  const record={mode,width,audit,day:await p.evaluate(()=>Game.state.day),trait:await target.innerText(),title:full,before,after,held,afterHold,disclosure,checks,browserErrors};
  fs.appendFileSync(`${out}/checks.jsonl`,JSON.stringify(record)+'\n');
  assert.deepEqual(browserErrors,[]);
  await ctx.close();
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
