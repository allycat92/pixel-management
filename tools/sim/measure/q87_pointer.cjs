'use strict';
const {start}=require('./q84_trace.cjs'),fs=require('node:fs');
const [url,out,save,w0='390']=process.argv.slice(2),w=+w0;
(async()=>{
 const {b,p,body,touch,log,shot}=await start(url+'?scout=1',out,w,JSON.parse(fs.readFileSync(save,'utf8')));
 const bt=(n,s=body)=>s.getByRole('button',{name:n,exact:typeof n==='string'}).first();
 const tap=async l=>{if(w<500)await l.tap();else await l.click();await p.waitForTimeout(105);};
 const send=async(x,y)=>{if(w<500)await touch(x,y);else await p.mouse.click(x,y);await p.waitForTimeout(110);};
 const state=()=>p.evaluate(()=>{
  const s=Game.state,t=document.querySelector('.tap-tip'),r=t?.getBoundingClientRect();
  return {day:s.day,gold:s.gold,missions:s.missions.length,picked:[...document.querySelectorAll('#modal:not(.hidden) .pick[aria-checked=true]')].map(x=>x.dataset.fkey),modal:!!document.querySelector('#modal:not(.hidden)'),tip:t?.textContent?.slice(0,110)??null,
   overflow:document.documentElement.scrollWidth-innerWidth,cut:!!r&&(r.left<0||r.right>innerWidth+1||r.top<0||r.bottom>innerHeight+1)};
 });
 try{
  await p.waitForFunction(()=>Game.state?.captains&&document.querySelector('#panel')?.children.length);
  await tap(p.locator('[data-tab=contracts]'));
  await tap(p.locator('[data-fkey=dispatch-263]'));
  const card=body.locator('[data-fkey=co-77]'),name=card.locator('.pick-name'),q=card.locator('.tip-q'),cancel=bt('취소'),go=bt('출격!');
  const initial=await state();
  await tap(name);const nameIn=await state();
  await tap(q);const tipOn=await state();await shot('tip');
  await tap(q);const tipOff=await state();
  await tap(name);const nameOut=await state();
  await q.scrollIntoViewIfNeeded();await p.waitForTimeout(160);
  const box=await q.boundingBox(),cardbox=await card.boundingBox();
  const outsideTip=await p.evaluate(([qbox,card])=>{
   const y=qbox.y+qbox.height/2;
   const b=[7,8,10,12,14].map(delta=>({x:qbox.x-delta,y,delta}));
   return b.find(z=>z.x>card.x&&document.elementFromPoint(z.x,z.y)?.closest('.pick')&&!document.elementFromPoint(z.x,z.y)?.closest('.tip-q'));
  },[box,cardbox]);
  if(!outsideTip)throw Error('No visible non-tooltip card edge');
  await send(outsideTip.x,outsideTip.y);const near=await state();
  await cancel.scrollIntoViewIfNeeded();await p.waitForTimeout(120);
  const c=await cancel.boundingBox(),g=await go.boundingBox(),x=g.x-4,y=g.y+g.height/2;
  await p.evaluate(()=>{window.q84Events=[];});
  await send(x,y);const gap=await state(),events=await p.evaluate(()=>window.q84Events);
  await shot('gap');
  log('result',{w,initial,nameIn,tipOn,tipOff,nameOut,outsideTip,near,gap,protectedPoint:[x,y],events,pass:!initial.picked.length&&nameIn.picked.includes('co-77')&&tipOn.picked.includes('co-77')&&!!tipOn.tip&&!tipOn.cut&&!tipOff.tip&&!nameOut.picked.length&&near.picked.includes('co-77')&&!near.tip&&gap.missions===initial.missions&&gap.modal});
 }catch(e){log('error',{w,error:String(e)});console.error(e);}
 finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
