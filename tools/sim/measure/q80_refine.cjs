'use strict';
// State-gated examples, using unchanged real QA saves. Only ordinary in-game purchases in disposable copies.
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const [base,save20,save120,save225,out='out/edges']=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 try{
 for(const width of [390,1280]){
  const mobile=width===390;
  for(const [name,input] of [['grace',save20],['exam',save120],['refine',save225]]){
   const raw=JSON.parse(fs.readFileSync(input,'utf8')),origin=new URL(base).origin;
   const save=JSON.parse(raw.origins.flatMap(o=>o.localStorage).find(i=>i.name==='pixel-guild-save-v4').value);
   const ctx=await b.newContext({viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile,storageState:{...raw,origins:raw.origins.map(x=>({...x,origin}))}});
   const p=await ctx.newPage();p.setDefaultTimeout(7500);
   const errs=[];p.on('pageerror',e=>errs.push(String(e)));const click=l=>mobile?l.tap():l.click();
   await p.goto(base+(save.scoutRule?'?scout=1':''),{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>Game.state?.captains&&document.querySelector('#panel')?.children.length);
   const s0=await p.evaluate(()=>({day:Game.state.day,gold:Game.state.gold,wage:Game.memberPaydayTotal(),nextPay:Game.nextPaydayDay(),graceUntil:Game.state.graceUntil}));
   assert.equal(s0.day,save.day);
   if(name==='grace'){
    await click(p.locator('[data-tab=shop]'));
    for(let i=0;i<12;i++){
     if(await p.evaluate(()=>!!Game.graceShown()))break;
     const buttons=p.locator('#panel .item-row button:enabled').filter({hasText:/\d+ 구입/});
     const candidates=(await buttons.allTextContents()).map((t,i)=>({i,price:Number((t.match(/[\d,]+/)||['0'])[0].replaceAll(',',''))})).sort((a,b)=>b.price-a.price);
     if(!candidates.length)break;
     await click(buttons.nth(candidates[0].i));
    }
    assert(await p.evaluate(()=>!!Game.graceShown()));
   }
   const sel=name==='grace'?'#grace-chip':name==='exam'?'#rank-next':'button[title^="전설 장비의 능력치를"]';
   if(name==='refine')await click(p.locator('[data-tab=shop]'));
   const l=p.locator(sel).first();await l.waitFor({state:'visible'});
   if(name==='exam')assert.match(await l.innerText(),/심사 대기/);
   await l.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
   const full=await l.getAttribute('title');
   const snap=()=>p.evaluate((full)=>({text:document.body.innerText.replace(/\s+/g,' ').includes(full.replace(/\s+/g,' ')),
    tooltip:!!document.querySelector('[role=tooltip],[popover]:popover-open,.tooltip'),gold:Game.state.gold,day:Game.state.day,
    modal:document.querySelector('#modal:not(.hidden) .modal-body')?.innerText||'',rank:Game.rank().name,
    note:document.querySelector('.refine-note')?.innerText??null,selection:String(getSelection())}),full);
   const before=await snap();
   if(!mobile)await l.hover();else await click(l);
   await wait(650);
   const after=await snap();
   if(name!=='refine'||!mobile){
    await p.screenshot({path:`${out}/${name}-${width}.jpg`,type:'jpeg',quality:68});
   }
   if(mobile&&name!=='refine'){
    const d=await ctx.newCDPSession(p);const rect=await l.boundingBox();
    const x=Math.round(rect.x+rect.width/2),y=Math.round(rect.y+rect.height/2);
    await d.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await wait(830);
    await d.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   }
   const prolonged=mobile&&name!=='refine'?await snap():null;
   const rec={name,width,s0,title:full,before,after,prolonged,errors:errs};
   fs.appendFileSync(`${out}/edges.jsonl`,JSON.stringify(rec)+'\n');
   if(name==='refine'){
     if(!mobile)await click(l);
     const preview=await snap();await wait(450);await p.screenshot({path:`${out}/confirm-${width}.jpg`,type:'jpeg',quality:68});
     const armed=p.locator('.refine-open .refine-btn');
     const c=+((preview.note||'').match(/([0-9,]+)\s*금화/)?.[1]||'0').replaceAll(',','');
     await click(armed);
     await wait(240);
     const paid=await snap();
     const next=p.locator('.refine-btn:enabled').first();
     if(await next.count()){await click(next);if(await next.count())await click(next);}
     const repeat=await snap();
     fs.appendFileSync(`${out}/payments.jsonl`,JSON.stringify({width,c,before,preview,paid,repeat,deducted:before.gold-paid.gold})+'\n');
     assert.equal(preview.gold,before.gold);assert(paid.gold<preview.gold);assert.equal(repeat.gold,paid.gold);
   }
   assert.deepEqual(errs,[]);
   await ctx.close();
  }
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
