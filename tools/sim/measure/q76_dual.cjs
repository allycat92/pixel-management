'use strict';
// Cross-check two concurrent recruits in an unmodified older browser save on the current playtest origin.
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const [base,input,widthArg='1280',out='out/dual']=process.argv.slice(2);
const width=Number(widthArg),raw=JSON.parse(fs.readFileSync(input,'utf8'));
const old=JSON.parse(raw.origins.flatMap(o=>o.localStorage).find(i=>i.name==='pixel-guild-save-v4').value);
const active=Object.keys(old.captains).filter(k=>old.captains[k].status==='pursuing');
assert(active.length>=2);
const storage={...raw,origins:raw.origins.map(x=>({...x,origin:new URL(base).origin}))};
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
 const ctx=await browser.newContext({viewport:{width,height:width===390?844:900},isMobile:width===390,hasTouch:width===390,storageState:storage});
 const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));
 await p.goto(base+(old.scoutRule?'?scout=1':''),{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>typeof Game!=='undefined'&&Game.state?.captains);
 const initial=await p.evaluate(()=>({day:Game.state.day,busy:Game.capBusy(),q:Game.capQueue()}));
 assert.equal(initial.day,old.day);assert.deepEqual(initial.busy,active);
 await p.locator('[data-tab=recruit]').click();
 const fold=p.locator('[data-fkey=cap-fold]');
 if(await fold.count()){
  await fold.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
  await p.screenshot({path:`${out}/dual-fold-${width}.jpg`,type:'jpeg',quality:72});
  if(!await fold.evaluate(e=>e.parentElement.open))await fold.press('Enter');
 }
 const cards={};
 for(const key of active){
  let card=p.locator(`[data-cap="${key}"]`).first();
  const tab=p.locator('.cap-filter button').filter({hasText:/진행|영입 중/}).first();
  if(!await card.isVisible()&&await tab.isVisible())await tab.click();
  await card.waitFor({state:'visible'});
  cards[key]=await card.innerText();
 }
 const result={width,initial,cards,errors};fs.writeFileSync(`${out}/dual-${width}.json`,JSON.stringify(result,null,2));
 if(!await fold.count()){
   const first=p.locator(`[data-cap="${active[0]}"]`).first();
   await first.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
   await p.screenshot({path:`${out}/dual-fold-${width}.jpg`,type:'jpeg',quality:72});
 }
 assert.deepEqual(errors,[]);console.log(initial);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
