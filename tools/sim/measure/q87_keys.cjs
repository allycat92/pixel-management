'use strict';
// Additional own QA: keys only. No programmatic focus, no direct game method calls.
const {chromium}=require('playwright'),fs=require('node:fs');
const [url,out,dir]=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
const write=(n,v)=>fs.appendFileSync(out+'/'+n+'.jsonl',JSON.stringify(v)+'\n');
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 try{ for(const mode of ['tip','wait','starter-repeat']){
  const name={tip:'dispatch',wait:'external-start'}[mode],origin=new URL(url).origin;
  let storage=name?JSON.parse(fs.readFileSync(dir+'/'+name+'.json','utf8')):undefined;
  if(storage&&!storage.origins)storage={cookies:[],origins:[{origin,localStorage:[{name:'pixel-guild-save-v4',value:JSON.stringify(storage.save||storage)}]}]};
  if(storage)storage.origins=storage.origins.map(o=>({...o,origin}));
  const ctx=await b.newContext({viewport:{width:1280,height:900},storageState:storage});
  const p=await ctx.newPage();p.setDefaultTimeout(4500);
  p.on('pageerror',e=>write('error',{mode,error:e.message}));
  const modal=p.locator('#modal:not(.hidden)'),body=modal.locator('.modal-body');
  const bt=(n,scope=p)=>scope.getByRole('button',{name:n,exact:typeof n==='string'}).filter({visible:true}).first();
  const shot=n=>p.screenshot({path:out+'/'+n+'.jpg',type:'jpeg',quality:68});
  async function focusViaTab(l,label){
   await l.waitFor();for(let i=0;i<370;i++){if(await l.evaluate(e=>e===document.activeElement))return i;await p.keyboard.press('Tab');}
   throw Error('Not in tab order: '+label);
  }
  const enter=async(l,label)=>{await focusViaTab(l,label);await p.keyboard.press('Enter');};
  const state=()=>p.evaluate(()=>{
   const e=document.activeElement,m=document.querySelector('#modal:not(.hidden) .modal-body'),yes=m?.querySelector('button.guard.danger'),t=document.querySelector('.tap-tip'),r=t?.getBoundingClientRect();
   return {day:Game.state.day,modal:(m?.innerText||'').trim().slice(0,250),sticky:document.querySelector('#modal:not(.hidden)')?.dataset.sticky??null,
    focus:[e?.tagName,e?.id,e?.getAttribute('aria-label'),(e?.textContent??'').trim().slice(0,50)],wide:document.documentElement.scrollWidth-innerWidth,
    tip:t?.textContent?.slice(0,130)??null,tipBounds:r?[r.left,r.top,r.right,r.bottom]:null,expanded:e?.getAttribute('aria-expanded'),described:e?.getAttribute('aria-describedby'),
    picked:[...document.querySelectorAll('#modal:not(.hidden) .pick[aria-checked=true]')].map(x=>x.dataset.fkey),yes:yes?{arming:yes.classList.contains('arming'),disabled:yes.getAttribute('aria-disabled'),label:yes.textContent}:null};
  });
  try{
   await p.goto(url+(mode==='tip'?'?scout=1':''),{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>Game.state?.captains&&document.querySelector('#panel')?.children.length);
   if(mode==='tip'){
    await enter(p.locator('[data-tab=contracts]'),'의뢰');await enter(p.locator('[data-fkey=dispatch-263]'),'출격 준비');
    const q=body.locator('[data-fkey=co-77] .tip-q');await focusViaTab(q,'결속도 보기');await p.waitForTimeout(700);
    const byFocus=await state();await p.keyboard.press('Enter');await p.waitForTimeout(110);const byEnter=await state();await shot('keyboard-tip');
    await p.keyboard.press('Escape');const esc=await state();
    await p.keyboard.press('Space');await p.waitForTimeout(90);const bySpace=await state();
    await p.keyboard.press('Tab');const byTab=await state();
    write('tip',{byFocus,byEnter,esc,bySpace,byTab});
   } else if(mode==='wait'){
    await enter(p.locator('#menu-btn'),'메뉴');const n=bt('새 게임',body);await focusViaTab(n,'새 게임');
    const stamp=Date.now();await p.keyboard.press('Enter');const afterOpen=await state();
    const yes=body.locator('.modal-actions button.guard.danger');await focusViaTab(yes,'확인');
    const beforeFast=await state(),elapsed=Date.now()-stamp;
    await p.keyboard.press('Enter');const fast=await state();
    await shot('confirm-window');await p.waitForTimeout(410);
    const ready=await state();await p.keyboard.press('Enter');await p.waitForTimeout(90);
    write('wait',{afterOpen,beforeFast,elapsed,fast,ready,final:await state()});
   } else {
    const starter=bt('바렌과 시작한다',body);
    await p.keyboard.press('Escape');const esc=await state();await focusViaTab(starter,'바렌');
    await p.keyboard.press('Space');await p.waitForTimeout(68);const first=await state();
    await p.keyboard.press('Space');await p.waitForTimeout(110);const repeat=await state();
    await p.waitForTimeout(440);const hot=p.locator('#next-day');await focusViaTab(hot,'다음 날');await p.keyboard.press('Space');await p.waitForTimeout(90);
    write('starter',{esc,first,repeat,afterIntentional:await state()});await shot('starter-focus');
   }
  }catch(e){write('error',{mode,error:String(e),state:await state().catch(()=>null)});await shot('harness-'+mode).catch(()=>{});}
  finally{await ctx.close();}
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
