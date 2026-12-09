'use strict';
// Build D2/D8 fixtures by actual UI from the recorded seed-74001 Q82 basic route.
// node q85_fixture.cjs URL path/to/q82_basic.jsonl FIXTURE_DIR
const fs=require('node:fs'),{start}=require('./q84_trace.cjs');
const [base,trail,dir]=process.argv.slice(2),path=require('node:path');
(async()=>{
 const {b,ctx,p,modal,body}=await start(base,path.join(dir,'fixture-log'),390);
 const tap=async l=>{await l.first().tap();await p.waitForTimeout(60);};
 const bt=(n,s=p)=>s.getByRole('button',{name:n,exact:typeof n==='string'});
 const capture=n=>ctx.storageState({path:path.join(dir,n+'.json')});
 const day=()=>p.evaluate(()=>Game.state.day);
 try{
  await p.waitForFunction(()=>Game.state?.captains&&document.querySelector('#panel')?.children.length);
  const steps=fs.readFileSync(trail,'utf8').trim().split('\n').slice(0,15).map(x=>JSON.parse(x));
  for(const row of steps){
   if(row.control==='다음 날 ▶')await capture('result');
   if(await day()!==row.day)throw Error('Wrong day: '+row.control);
   const a=row.click,scope=a.root==='all'||!await modal.isVisible()?p:modal;
   let l;
   if(row.control==='바람칼 용병단')l=body.locator('.pick-name').filter({hasText:'바람칼 용병단'});
   else if(a.selector)l=scope.locator(a.selector);
   else if(a.text!==undefined)l=scope.getByText(a.text,{exact:true});
   else{
    const loc=a.with?scope.locator(a.container||'.card,.row,.item,.prospect,.reserve-item').filter({hasText:a.with}):scope;
    const name=a.re?new RegExp(a.re):a.name;
    l=loc.getByRole(a.role||'button',{name,exact:!a.re});
   }
   await tap(l.filter({visible:true}).nth(a.index??0));
  }
  await capture('external-start');
  await tap(p.locator('[data-tab=recruit]'));
  const sign=async fee=>{
   await tap(bt(new RegExp(fee+' 4주 계약')));
   await p.waitForTimeout(460);
   await tap(bt(new RegExp(fee+' 내고 계약')));
  };
  await sign(235);await capture('external');
  await sign(206);
  while(await day()<8){
   if(await day()===7)await capture("pay-start");
   await tap(p.locator('#next-day'));
   if(await day()===8){await capture('pay');break;}
   for(let j=0;j<20&&await modal.isVisible();j++){
    const l=bt(/^(확인|닫기|계속|나중에 정하기|다음 ▶)$/,body);
    await tap(await l.count()?l:body.locator('.modal-actions .btn.primary:enabled').last());
   }
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
