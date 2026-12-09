'use strict';
// Load exactly the captured browser storage state of a naturally reached ending, on a disposable origin.
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const [base,input,out='out/ending-check']=process.argv.slice(2);
if(!base||!input)throw Error('Usage: node q75_ending.cjs http://127.0.0.1:8751 captured-storage.json out/ending-check');
const raw=JSON.parse(fs.readFileSync(input,'utf8'));
const storage={...raw,origins:raw.origins.map(o=>({...o,origin:base}))};
const saved=JSON.parse(storage.origins.flatMap(o=>o.localStorage).find(i=>i.name==='pixel-guild-save-v4').value);
assert(saved.over&&saved.reportSlot?.item?.special==='ending');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
 for(const w of [1280,390]){
  const ctx=await b.newContext({viewport:{width:w,height:w===390?844:900},isMobile:w===390,hasTouch:w===390,storageState:storage});
  const p=await ctx.newPage(), errors=[];
  p.setDefaultTimeout(14000);p.on('pageerror',e=>errors.push(String(e)));
  const modal=p.locator('#modal:not(.hidden)'),body=modal.locator('.modal-body'),title=body.locator('.ending-title');
  const wait=()=>title.waitFor({state:'visible'});
  const show=()=>body.evaluate(e=>{
    const r=e.getBoundingClientRect(),s=Game.state;
    return {day:s.day,over:s.over,ending:s.ending,slot:s.reportSlot.item.special,text:e.innerText,
      art:[...e.querySelectorAll('img')].map(x=>[x.getAttribute('src'),x.complete&&x.naturalWidth>0]),
      buttons:[...e.querySelectorAll('.modal-actions button')].map(x=>x.textContent),nextDisabled:document.querySelector('#next-day').disabled,
      bodyWidth:e.clientWidth,scrollWidth:e.scrollWidth,scrollHeight:e.scrollHeight,height:r.height,width:innerWidth,root:document.documentElement.scrollWidth};
  });
  await p.goto(base+(saved.scoutRule?'/?scout=1':'/'),{waitUntil:'domcontentloaded'});await wait();
  await p.waitForFunction(()=>[...document.querySelectorAll('#modal img.event-art')].every(x=>x.complete&&x.naturalWidth>0),null,{timeout:8000});
  const stable=({height,...x})=>x; // Ignore transient modal slide transform during first paint.
  const initial=await show();
  assert.equal(initial.day,saved.day);assert.equal(initial.over,saved.over);
  await p.screenshot({path:`${out}/ending-${w}.jpg`,type:'jpeg',quality:70});
  if(initial.scrollHeight>initial.height+2){
    await body.evaluate(e=>e.scrollTop=e.scrollHeight);
    await p.screenshot({path:`${out}/ending-${w}-bottom.jpg`,type:'jpeg',quality:70});
  }
  await p.keyboard.press('Escape');assert(await title.isVisible());
  await p.reload({waitUntil:'domcontentloaded'});await wait();
  await p.waitForFunction(()=>[...document.querySelectorAll('#modal img.event-art')].every(x=>x.complete&&x.naturalWidth>0),null,{timeout:8000});
  const reload=await show();assert.deepEqual(stable(reload),stable(initial));
  assert(initial.root===w&&initial.scrollWidth<=initial.bodyWidth+2);
  assert.deepEqual(initial.buttons,['새 게임']);assert(initial.nextDisabled);
  const next=body.getByRole('button',{name:'새 게임',exact:true});
  if(w===390)await next.tap();else await next.click();
  await body.getByRole('button',{name:/시작한다/}).first().waitFor({state:'visible'});
  const restarted=await p.evaluate(()=>({day:Game.state.day,over:Game.state.over,hasEnding:!!Game.state.ending,slot:Game.state.reportSlot?.item?.special}));
  assert.equal(restarted.day,1);assert.equal(restarted.over,null);assert.equal(restarted.slot,'starter');assert.equal(restarted.hasEnding,false);
  const rec={w,initial,reload,restarted,errors};fs.appendFileSync(`${out}/results.jsonl`,JSON.stringify(rec)+'\n');
  assert.deepEqual(errors,[]);console.log(w,'PASS',initial.over,initial.day);
  await ctx.close();
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
