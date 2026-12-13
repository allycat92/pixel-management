'use strict';
// Supplemental physically dispatched scroll/redraw and rapid-day checks using QA saves.
const fs=require('node:fs'),{start}=require('./q84_trace.cjs');
const [url,root,fixtures,w0='390']=process.argv.slice(2),w=+w0;
const raw=n=>JSON.parse(fs.readFileSync(fixtures+'/'+n+'.json','utf8'));
(async()=>{
 for(const id of ['scroll-hire','rapid-day']){
  const {b,p,body,modal,touch,log,shot}=await start(url,root+'/'+id,w,raw(id==='scroll-hire'?'legend':'company'));
  const tap=async l=>{l=l.first();await l.tap();await p.waitForTimeout(45);};
  const bt=(n,s=p)=>s.getByRole('button',{name:n,exact:typeof n==='string'}).filter({visible:true}).first();
  const snap=()=>p.evaluate(()=>({day:Game.state.day,gold:Game.state.gold,members:Game.state.mercs.length,bodyScroll:scrollY,modal:document.querySelector('#modal:not(.hidden) h2')?.textContent??null,m:Game.state.missions.length}));
  const clear=async()=>{
   for(let n=0;n<20&&await modal.isVisible();n++){
    const l=bt(/^(확인|다음 ▶|닫기|계속하기|결과 보기 ▶▶|이 전투 건너뛰기 ▶▶|나중에 정하기)$/,body);
    if(!await l.count())return;
    await tap(l);await p.waitForTimeout(380);
   }
  };
  const box=async l=>{await l.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));return l.boundingBox();};
  try{
   await p.waitForFunction(()=>Game.state?.captains);
   await clear();await p.evaluate(()=>{
    window.qa84Times=[];
    window.addEventListener('click',e=>{window.qa84Times.push([e.timeStamp,e.target.closest('button')?.innerText]);},true);
   });
   if(id==='scroll-hire'){
    await tap(p.locator('[data-tab=recruit]'));
    const h=bt(/신병 Lv/);const a=await box(h), before=await snap();
    await touch(a.x+a.width/2,a.y+a.height/2,'swipe');await p.waitForTimeout(170);
    const afterSwipe=await snap();
    const j=await box(h);await touch(j.x+2,j.y+2);await p.waitForTimeout(130);
    const afterHire=await snap(), k=await box(h);
    await touch(k.x+2,k.y+2);await p.waitForTimeout(130);
    const afterRedraw=await snap();
    await shot('after');
    log('result',{id,before,afterSwipe,afterHire,afterRedraw});
   }else{
    const n=p.locator('#next-day'),a=await box(n),before=await snap();
    const x=a.x+a.width/2,y=a.y+a.height/2;
    const first=touch(x,y);
    await new Promise(r=>setTimeout(r,90));
    await Promise.all([first,touch(x,y)]);
    await p.waitForTimeout(260);
    const afterFast=await snap(),events=await p.evaluate(()=>window.qa84Times);
    await clear();
    if(!await modal.isVisible()){await tap(n);await p.waitForTimeout(150);}
    log('result',{id,before,afterFast,afterWait:await snap(),events});
   }
  }catch(e){log('error',{id,error:String(e)});}finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
