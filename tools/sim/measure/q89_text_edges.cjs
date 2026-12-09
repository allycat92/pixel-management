'use strict';
const fs=require('node:fs'),{start}=require('./q84_trace.cjs');
const [base,out,w0,file]=process.argv.slice(2),w=+w0,raw=JSON.parse(fs.readFileSync(file));
const save=raw.origins?JSON.parse(raw.origins.flatMap(o=>o.localStorage).find(x=>x.name==='pixel-guild-save-v4').value):raw.save||raw;
(async()=>{
 const {b,p,body,modal,shot,log,act,snap,ready}=await start(base+(save.scoutRule?'?scout=1':''),out,w,raw);
 const tab=async n=>act(p.locator('[data-tab='+n+']'),(_,a)=>a.tab===n,n);
 const btn=(n,root=p)=>root.getByRole('button',{name:n,exact:typeof n==='string'}).first();
 try{
  await p.waitForFunction(n=>Game.state.day===n,save.day);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(500);
  await tab('factions');const row=p.locator('.faction-card .perks div').filter({hasText:'왕실 근위 장검'}).first();
  if(await row.count()){await row.scrollIntoViewIfNeeded();await shot('loan-held');log('loan',{day:save.day,line:await row.innerText(),standing:await p.evaluate(()=>Game.standing('crown')),actual:await p.evaluate(()=>!!Game.findLoan('crown',0))});}
  await tab('facilities');
  const forge=p.locator('[data-fac=forge]');if(await forge.count())log('facility',{line:await forge.innerText()});
  await tab('companies');
  const m=await p.evaluate(()=>Game.state.mercs.find(x=>x.status!=='quest')||null);
  const l=m?p.locator('[data-fkey=merc-'+m.id+']').first():null;
  if(l&&await ready(l)){
   await act(l,'open','단원 상세');
   const eq=btn('장비',body);
   if(await ready(eq)){
    await act(eq,'no-tip','장착 선택 화면');
    const loan=body.locator('.chip.loan').first();
    if(await loan.count()){
     const title=await loan.getAttribute('title');
     if(w===390)await act(loan,'tip','대여품 풀이');
     else await loan.hover();
     log('equip-loan',{title,tip:(await snap()).tip});
    }
    await act(btn('뒤로',body),null,'장착에서 뒤로');
   }
   if(await ready(btn('닫기',body)))await act(btn('닫기',body),'close','단원 상세 닫기');
  }
  await tab('contracts');
  const qs=await p.evaluate(()=>Game.state.contracts.filter(c=>Game.effectiveReq(c)>c.req).map(c=>[c.id,c.title,Game.owner(c.province),Game.standing(Game.owner(c.province)),c.req,Game.effectiveReq(c)]));
  log('hostile',{qs});
  for(const q of qs.slice(0,1)){
   const d=p.locator('[data-fkey="dispatch-'+q[0]+'"]').first();
   if(!await ready(d))continue;
   await act(d,'open','적대 보정 의뢰 출격 준비');
   log('hostile-window',{q,text:await body.innerText()});
   await shot('hostile');
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
