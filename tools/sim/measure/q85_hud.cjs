'use strict';
// Re-check sticky HUD around a suspected 1px false hit. Real tap in new profile per measurement.
const fs=require('node:fs'),{start}=require('./q84_trace.cjs');
const [url,out,file,w0='390',list='-1,-2,-3,-4,2']=process.argv.slice(2),w=+w0,s=JSON.parse(fs.readFileSync(file,'utf8'));
(async()=>{
 for(const n of list.split(',').map(Number)){
  const {b,p,ctx,touch,log,shot}=await start(url,out+'/'+n,w,s);
  try{
   await p.waitForFunction(()=>Game.state?.captains&&document.querySelector('#panel')?.children.length);
   const tab=p.locator('[data-tab=facilities]');if(w<500)await tab.tap();else await tab.click();
   const l=p.locator('#skip-day');await l.waitFor();
   await l.evaluate(e=>e.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));
   await p.waitForTimeout(160);
   await p.evaluate(()=>{
    window.hudEvents=[];
    window.q84Events=[];
    for(const t of ['touchstart','touchend','click'])window.addEventListener(t,e=>{
     const l=document.querySelector('#skip-day'),r=l.getBoundingClientRect(),p=e.changedTouches?.[0];
     const a={t,ts:e.timeStamp,prevent:e.defaultPrevented,x:p?.clientX??e.clientX,y:p?.clientY??e.clientY,target:e.target.closest?.('button')?.id??null,scroll:scrollY,top:r.top,transform:getComputedStyle(l).transform};
     window.hudEvents.push(a);
    },{capture:true,passive:true});
   });
   const before=await p.evaluate(()=>({day:Game.state.day,gold:Game.state.gold,missions:Game.state.missions.length,scroll:scrollY}));
   const a=await l.boundingBox(),x=a.x+a.width/2,y=a.y+n;
   const hit=await p.evaluate(([x,y])=>{const t=document.elementFromPoint(x,y);return {id:t.id,tag:t.tagName,cls:t.className};},[x,y]);
   if(w<500)await touch(x,y);else await p.mouse.click(x,y);
   await p.waitForTimeout(200);
   const after=await p.evaluate(()=>({day:Game.state.day,gold:Game.state.gold,missions:Game.state.missions.length,scroll:scrollY}));
   const events=await p.evaluate(()=>({hud:window.hudEvents,window:window.q84Events}));
   log('result',{w,n,a,x,y,hit,before,after,events});
   if(before.day!==after.day||n===-1)await shot(n===-1?'edge':'changed');
  }catch(e){log('error',{w,n,error:String(e)});}finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
