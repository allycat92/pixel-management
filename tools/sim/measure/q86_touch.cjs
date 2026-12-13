'use strict';
// Q85's two residual misses on isolated QA fixtures. No pointer input in q86_keys.cjs.
const {start}=require('./q84_trace.cjs'),fs=require('node:fs');
const [base,out,dir,w0='390']=process.argv.slice(2),w=+w0;
(async()=>{
 for(const id of (process.env.Q86_CASE?[process.env.Q86_CASE]:['dismiss','replay'])){
  const fx=JSON.parse(fs.readFileSync(dir+'/'+(id==='dismiss'?'injury':'replay')+'.json','utf8'));
  const s=fx.save||fx;
  const {b,p,modal,body,touch,log,shot}=await start(base+(s.scoutRule?'?scout=1':''),out+'/'+id,w,fx);
  const bt=(n,sc=p)=>sc.getByRole('button',{name:n,exact:typeof n==='string'}).filter({visible:true}).first();
  const tap=async l=>{if(!await l.count()||!await l.isVisible())return false;await l.tap();await p.waitForTimeout(120);return true;};
  const snap=()=>p.evaluate(()=>{
   const s=Game.state,m=document.querySelector('#modal:not(.hidden) .modal-body');
   return {day:s.day,gold:s.gold,n:s.mercs.length,title:(m?.querySelector('h1,h2,h3,p')?.textContent||m?.innerText.split('\n')[0]||'').trim(),battle:!!m?.querySelector('.battle'),fight:s.reportSlot?.item?.quest?.id??null};
  });
  async function drain(skip){
   for(let i=0;i<30&&await modal.isVisible();i++){
    const found=await bt('전부 이어 보기',body).count();if(skip&&found)return;
    const l=bt(/^(모두 건너뛰기|결과 보기\s*▶+|확인|다음 ▶|닫기|계속하기|나중에 정하기)$/,body);
    if(!await tap(l))throw Error('Unexpected modal: '+(await body.innerText()).slice(0,160));await p.waitForTimeout(370);
   }
  }
  try{
   await p.waitForFunction(()=>Game.state?.captains&&document.querySelector('#panel')?.children.length);
   await drain(id==='replay');
   let g;
   if(id==='dismiss'){
    await tap(p.locator('[data-tab=companies]'));
    const i=await p.evaluate(()=>Game.state.mercs.find(x=>x.status==='injured'&&x.name==='셀레네')?.id);
    await tap(p.locator('[data-fkey=merc-'+i+']').filter({visible:true}).first());
    g=bt('해고',body);
   }else g=bt('전부 이어 보기',body);
   await g.waitFor();await g.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await p.waitForTimeout(260);
   const pos=await g.boundingBox();
   const point=await p.evaluate(a=>{
    return [.5,.2,.8,.06,.94].map(f=>{const x=a.x+a.width*f,y=a.y-4,hit=document.elementFromPoint(x,y)?.closest('button')?.innerText||null;return {x,y,hit}}).find(p=>!p.hit);
   },pos);
   const {x,y,hit}=point??{x:pos.x+pos.width/2,y:pos.y-4,hit:'no-empty-point'};
   await p.evaluate(()=>{window.q84Events=[];});
   if(!point)throw Error('No empty point 4px above the protected button');
   const before=await snap();if(process.env.Q86_ONLY_INSIDE!=='1')await touch(x,y);await p.waitForTimeout(120);const boundary=await snap(),events=await p.evaluate(()=>window.q84Events);
   await shot('edge');log('boundary',{w,id,pos,x,y,hit,before,boundary,events});
   if(id==='dismiss'&&!await g.isVisible()){
    const back=bt('뒤로',body);
    if(!await tap(back))throw Error('No path back from additional opened view: '+boundary.title);
    await g.waitFor();await g.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await p.waitForTimeout(310);
   }
   const a=await g.boundingBox();
   const clickX=a.x+a.width/2,clickY=a.y+2;
   const positiveHit=await p.evaluate(([x,y])=>document.elementFromPoint(x,y)?.closest('button')?.innerText||null,[clickX,clickY]);
   await touch(clickX,clickY);await p.waitForTimeout(140);const inside=await snap();
   if(id==='replay'&&!inside.battle){await p.waitForTimeout(460);}
   const final=await snap();await shot('inside');log('result',{w,id,guard:await g.getAttribute('class',{timeout:200}).catch(()=>null),pos,x,y,hit,before,boundary,inside:final,positiveHit,events,pass:(id==='replay'?JSON.stringify(before)===JSON.stringify(boundary)&&final.battle:!/해고/.test(boundary.title)&&/해고/.test(final.title)&&before.n===final.n)});
  }catch(e){log('error',{w,id,error:String(e),view:await snap().catch(()=>null)});console.error(id,w,e.message);}
  finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
