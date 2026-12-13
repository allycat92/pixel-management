'use strict';
// Usage: node q88_late_checks.cjs BASE OUT WIDTH BASIC_D225_STORAGE_JSON
const fs=require('node:fs'),assert=require('node:assert/strict'),{start}=require('./q83_trace.cjs');
const [base,out,w0,file]=process.argv.slice(2),w=+w0;
(async()=>{
 const raw=JSON.parse(fs.readFileSync(file));
 const save=raw.origins?JSON.parse(raw.origins.flatMap(o=>o.localStorage).find(o=>o.name==='pixel-guild-save-v4').value):raw.save||raw;
 const {b,p,body,modal,act,ready,snap,shot,log}=await start(base+(save.scoutRule?'?scout=1':''),out,w,raw);
 try{
 const tab=async n=>await act(p.locator('[data-tab='+n+']'),(_,a)=>a.tab===n,'탭 '+n);
 const named=(n,scope=p)=>scope.getByRole('button',{name:n,exact:typeof n==='string'}).first();
 const gold=()=>p.evaluate(()=>Game.state.gold);
 const sample=(key,x)=>log('coverage',{key,...x});
 const costs=async (target,key,amount)=>{
  const before=await gold(),r=await act(target,'no-tip',key),after=await gold();
  sample(key,{before,after,amount,tip:r.after.tip,ok:before-after===amount});return before-after===amount;
 };
 async function armed(bt,name,amount,find){
  const before=await gold(),beforeDetails=await find();
  await act(bt,'no-tip',name+' 첫 누름');
  const state=()=>bt.evaluate(e=>({label:e.innerText,arming:e.classList.contains('arming'),aria:e.getAttribute('aria-disabled'),r:e.getBoundingClientRect().toJSON()}));
  const first=await state(),afterFirst=await gold();
  let quick=null;
  if(w===390&&first.arming){
   const r=await act(bt,'no-tip',name+' 대기 중 재탭',{coordinate:true});
   quick={gold:await gold(),tip:r.after.tip};
  }
  await p.waitForTimeout(440);
  const ready=await state();await bt.scrollIntoViewIfNeeded();await shot(name+'-armed');
  await act(bt,'no-tip',name+' 대기 뒤 확정');
  const after=await gold(),afterDetails=await find();
  sample(name,{before,beforeDetails,afterFirst,first,quick,ready,after,afterDetails,amount,ok:before===afterFirst&&(!quick||quick.gold===before)&&before-after===amount});
 }
 assert.equal((await snap()).day,save.day);
 await p.waitForFunction(d=>Game.state?.day===d,save.day);await p.waitForTimeout(450);
 await tab('shop');
 const ref=p.locator('#panel .refine-btn:enabled').first();
 if(await ready(ref)){
  const row=ref.locator('xpath=ancestor::*[contains(concat(" ",normalize-space(@class)," ")," item-row ")][1]');
  const amount=+(await ref.innerText()).match(/[\d,]+/)[0].replaceAll(',','');
  await armed(ref,'refine',amount,()=>row.innerText());
 }else sample('refine',{available:false});
 const loan=p.locator('#panel .item-row').filter({has:p.locator('.chip.loan')}).first();
 if(await loan.count()){
  sample('loan-shop',{text:await loan.innerText(),guards:await loan.locator('button.guard').count()});
 }
 await tab('companies');
 const mercs=await p.evaluate(()=>Game.state.mercs.filter(m=>m.status!=='quest').map(m=>({id:m.id,name:m.name,master:Game.canMaster(m),promotion:Game.canPromote(m)})));
 const close=async()=>{
  for(let i=0;i<3&&await modal.isVisible();i++){
   const bt=named(/^(뒤로|닫기|확인|취소)$/,body);
   if(!await ready(bt))throw Error('No UI back/close: '+(await body.innerText()).slice(0,180));
   await act(bt,'no-tip','대화창 닫기/뒤로');
  }
 };
 for(const master of [false,true]){
  const m=mercs.find(m=>master?m.master:m.promotion),key=master?'master':'promotion';
  if(!m){sample(key,{available:false});continue;}
  await act(p.locator('[data-fkey="merc-'+m.id+'"]'),'open','단원 상세 '+m.name);
  await act(named(master?'최상급 승급':'승급',body),'no-tip',key+' 열기');
  const btn=body.locator('.class-tree button.guard:enabled').first(),amount=+(await btn.innerText()).match(/[\d,]+/)[0].replaceAll(',','');
  await armed(btn,key,amount,()=>p.evaluate(id=>{let m=Game.state.mercs.find(m=>m.id===id);return {id:m.id,name:m.name,adv:m.adv,master:m.master};},m.id));
  await close();
 }
 const item=await p.evaluate(()=>Game.state.inventory.find(x=>x.loan)||null);
 if(item&&mercs.length){
  const m=mercs[0];
  await act(p.locator('[data-fkey="merc-'+m.id+'"]'),'open','대여 장비를 받을 단원 '+m.name);
  await act(named('장비',body),'no-tip','장비 탭');
  const row=body.locator('.item-row').filter({has:p.locator('.chip.loan')}).filter({hasText:item.name}).first();
  await act(named('장착',row),'no-tip','대여 장비 장착');
  const equipped=await p.evaluate(({id,slot})=>Game.state.mercs.find(m=>m.id===id).equip[slot],{id:m.id,slot:item.slot});
  await shot('loan-equipped');
  sample('loan-equip',{item:item.name,merc:m.name,equipped:equipped?.id===item.id,gold:await gold()});await close();
 }else sample('loan-equip',{available:false});
 await tab('facilities');
 const ext=named(/증축.*\d/,p.locator('#panel')).first();
 if(await ready(ext)){
  const label=await ext.innerText(),amount=+(label.match(/[\d,]+/)||['0'])[0].replaceAll(',','');
  await costs(ext,'upgrade',amount);await shot('upgrade');
 }else sample('upgrade',{available:false});
 await tab('map');
 const dest=await p.evaluate(()=>Object.keys(PROVINCES).find(p=>Game.canBranch(p)&&!Game.state.branches[p]&&Game.state.gold>=Game.branchCost(p)));
 if(dest){
  // Select the native dropdown option as setup (not counted as a touch probe). Actual build is a touch/click.
  await p.locator('#map-region').selectOption(dest);
  const branch=named(/길드 지부 개설.*\d/,p.locator('.region-info'));
  const amount=await p.evaluate(p=>Game.branchCost(p),dest);
  await costs(branch,'branch',amount);
  sample('branch-open',{dest,open:await p.evaluate(p=>!!Game.state.branches[p],dest)});await shot('branch');
 }else sample('branch',{available:false});
 await tab('contracts');
 const sp=named('작전 후원');
 if(await ready(sp)){
  await act(sp,'open','작전 후원 열기');
  let offer=named(/^[\d,]+ 후원$/,body);
  if(!await ready(offer)){
   for(const n of ['보통','어려움']){
    await act(named(n,body),'no-tip','후원 난이도 '+n);
    if(await ready(offer))break;
   }
  }
  if(await ready(offer)){
   await offer.scrollIntoViewIfNeeded();await shot('sponsor');
   const amount=+(await offer.innerText()).match(/[\d,]+/)[0].replaceAll(',','');
   const before=await p.evaluate(()=>Game.state.contracts.filter(c=>c.sponsored).length);
   await costs(offer,'sponsor',amount);
   const after=await p.evaluate(()=>Game.state.contracts.filter(c=>c.sponsored).length);
   sample('sponsor-offer',{before,after,closed:!await modal.isVisible()});
  }else sample('sponsor-offer',{available:false});
 }else sample('sponsor',{available:false});
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
