#!/usr/bin/env node
'use strict';
// node D55-late-gold-ui.cjs URL D300.save OUTPUT (Playwright + Chromium)
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const [url,save,out]=process.argv.slice(2);
const raw=fs.readFileSync(save,'utf8'),S=JSON.parse(raw),K='pixel-guild-save-v4';
fs.mkdirSync(out,{recursive:true});
(async()=>{
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||(fs.existsSync('/tmp/chromium')?'/tmp/chromium':undefined),args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
try{
 const c=await b.newContext({viewport:{width:1360,height:1020},deviceScaleFactor:1});
 await c.addInitScript(([k,v])=>{if(!sessionStorage.d55){localStorage.setItem(k,v);sessionStorage.d55=1;}},[K,raw]);
 const p=await c.newPage(), errors=[], HTTP=[];
 p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400)HTTP.push([r.status(),r.url()]);});
 await p.goto(url,{waitUntil:'domcontentloaded',timeout:18000});await p.waitForFunction(()=>window.Game?.state?.day===300||typeof Game!=='undefined'&&Game.state?.day===300);
 const initial=await p.evaluate(()=>({day:Game.state.day,gold:Game.state.gold,rank:Game.rank().name,scout:!!Game.state.scoutRule,morale:Stats.MOR.ON,over:Game.state.over}));
 if(initial.day!==300||initial.gold!==S.gold||initial.over||initial.morale!==1)throw Error('wrong D300 fixture '+JSON.stringify(initial));
 const data={initial,errors,HTTP,shots:{}}, panel=p.locator('#panel'),modal=p.locator('#modal .modal-body');
 const go=tab=>p.locator('.tab[data-tab="'+tab+'"]').click();
 async function shot(n,el){const f=path.join(out,n+'.jpg');await el.screenshot({path:f,type:'jpeg',quality:72,timeout:15000});const size=fs.statSync(f).size;if(size>=490000)await el.screenshot({path:f,type:'jpeg',quality:48,timeout:15000});if(fs.statSync(f).size>=500000)throw Error('screenshot too large '+n);data.shots[n]=fs.statSync(f).size;}
 if(process.env.D55_SPONSOR_ONLY!=='1'){
 await go('shop');
 const read=()=>panel.locator('.item-row').evaluateAll(rows=>rows.map(r=>({name:r.querySelector('.item-name')?.textContent,buttons:[...r.querySelectorAll('button')].map(b=>[b.textContent.trim(),b.disabled])})));
 data.shop=await read();await shot('shop-gear-herb',p);
 const ref=panel.locator('.refine-btn').first();if(!await ref.count())throw Error('no D300 warehouse refine candidate');
 await ref.scrollIntoViewIfNeeded();
 const row=panel.locator('.item-row').filter({has:p.locator('.refine-btn')}).first();
 data.refine=await row.innerText();
 // Scroll and show the actual fee and row before taking the evidence; do not spend from the reference D300 save.
 await shot('warehouse-refine',row);
 }
 await go('contracts');await panel.getByRole('button',{name:'작전 후원',exact:true}).click();
 const tiers={};
 for(const label of ['쉬움','보통','어려움']){
  await modal.getByRole('button',{name:label,exact:true}).click();
  tiers[label]=await modal.getByRole('button',{name:/[0-9,]+ 후원/}).evaluateAll(bs=>bs.map(b=>[b.textContent.trim(),b.disabled]));
 }
 await modal.getByRole('button',{name:'쉬움',exact:true}).click();
 data.sponsor=tiers;await shot('sponsor',p);
 await modal.getByRole('button',{name:'닫기',exact:true}).click();
 await go('facilities');data.facilities=(await panel.innerText()).split('\n').filter(t=>t.trim()).slice(0,120);
 if(process.env.D55_RESTOCK==='1'){
  // For the secondary restock observation only, settle real days in a disposable duplicate.
  // Clear presentation-only reports before reload, not the market or any economic state.
  for(let j=0;j<3;j++){
   await p.evaluate(k=>{
    Game.nextDay();
    const s=Game.state;
    if(s.over)throw Error('ended before restock');
    const show=JSON.parse(JSON.stringify(s));
    show.reportSlot=null;show.pendingReports=[];
    localStorage.setItem(k,JSON.stringify(show));
   },K);
   await p.reload({waitUntil:'domcontentloaded'});
   await p.waitForFunction(d=>Game.state?.day===d,301+j);
   await go('shop');
   const rows=(await read()).filter(r=>r.name!=='치료 약초'&&r.buttons.some(b=>/구입/.test(b[0])));
   if(rows.length){data.restock={day:await p.evaluate(()=>Game.state.day),rows};await shot('restock-shop',p);break;}
  }
 }
 data.after=await p.evaluate(()=>[Game.state.day,Game.state.gold]);
 if((process.env.D55_RESTOCK!=='1'&&(data.after[0]!==initial.day||data.after[1]!==initial.gold))||errors.length)throw Error(JSON.stringify(data));
 fs.writeFileSync(path.join(out,'D300-ui.json'),JSON.stringify(data,null,2));
 console.log(JSON.stringify({initial,errors,HTTP,shots:data.shots,offers:Object.fromEntries(Object.entries(tiers).map(([k,v])=>[k,v.length]))}));
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
