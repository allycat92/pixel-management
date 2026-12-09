'use strict';
// Read-only touch target sweep, plus physical taps near neighboring controls and one swipe.
const fs=require('node:fs'),{start}=require('./q83_trace.cjs');
const [url,out,file,w0='390']=process.argv.slice(2),w=+w0,storage=JSON.parse(fs.readFileSync(file,'utf8'));
(async()=>{
 const {b,p,body,modal,act,snap,shot,log,ready}=await start(url+'?scout=1&resolve=battle',out,w,storage);
 const tabs=['companies','contracts','recruit','facilities','shop','factions','map','history','log'];
 const take=async(label,scope)=> {
  const data=await scope.evaluate(el=>{
   const els=Array.from(el.querySelectorAll('button,[role=button],summary,input,select,[role=checkbox],[role=radio],.tip-q'));
   return els.filter(e=>e.offsetWidth&&e.offsetHeight&&getComputedStyle(e).visibility!=='hidden').map(e=>{
    const r=e.getBoundingClientRect(),st=getComputedStyle(e);
    return {key:e.dataset.fkey||e.id||null,name:(e.innerText||e.ariaLabel||'').trim().replace(/\s+/g,' ').slice(0,110),class:e.className,width:+r.width.toFixed(1),height:+r.height.toFixed(1),min:st.minHeight,disabled:!!e.disabled||e.getAttribute('aria-disabled')==='true'};
   });
  });log('targets',{label,data,view:await snap()});
 };
 const by=(n)=>body.getByRole('button',{name:n,exact:true});
 try{
  for(const t of tabs){
   const n=p.locator('[data-tab='+t+']');if(!await n.count())continue;
   await act(n,(_,z)=>z.tab===t,'탭 '+t);
   await p.waitForTimeout(120);
   await take(t,p.locator('#panel'));
  }
  await take('hud',p.locator('.topbar'));
  await act(p.locator('[data-tab=contracts]'),'tab','의뢰 탭');
  const prep=p.locator('[data-fkey=dispatch-263]');
  await act(prep,'open','실제 접근 가능한 의뢰의 출격 준비');
  await p.waitForTimeout(280);await take('dispatch',body);
  const row=body.locator('[data-fkey=co-77]');
  await act(row.locator('.grow > div:first-child'),'select','용병단 이름을 눌러 준비');
  await p.waitForTimeout(250);await take('dispatch-selected',body);
  const cancel=by('취소'),go=by('출격!');
  await cancel.scrollIntoViewIfNeeded();
  const c=await cancel.boundingBox(),g=await go.boundingBox();
  const missionCount=()=>p.locator('#panel').getByText('마녀의 오두막 지도 작성',{exact:true}).count();
 await p.evaluate(()=>{window.qaTouch=[];for(const k of ['touchstart','touchend','click'])document.addEventListener(k,e=>{const t=e.changedTouches?.[0];window.qaTouch.push({type:k,target:e.target.tagName,cls:e.target.className,label:e.target.innerText?.trim().slice(0,50),x:t?.clientX??e.clientX,y:t?.clientY??e.clientY,pointer:e.pointerType});},{capture:true,passive:true});});
 const initialContracts=await p.locator('#panel').innerText();
 await shot('before-gap');
 const gap=g.x-(c.x+c.width);log('gap',{gap,buttonWidth:c.width,cancelHeight:c.height,goHeight:g.height});
  if(gap>3) {
   const area=body.locator('.modal-actions').last();
   const bb=await area.boundingBox();
   await act(area,(a,z)=>z.modal&&z.pressed.length===a.pressed.length&&!z.tip,'취소와 출격 사이 빈 공간 탭',{coordinate:true,position:{x:(g.x+c.x+c.width)/2-bb.x,y:c.y+c.height/2-bb.y}});
  const afterContracts=await p.locator('#panel').innerText();
  log('gap-observed',{events:await p.evaluate(()=>window.qaTouch),before:initialContracts.slice(-1400),after:afterContracts.slice(-1400),modal:(await snap()).modal,stillOnBoard:await prep.count(),texts:await missionCount()});
  if(!await modal.isVisible()){
   const running=p.locator('#panel .row').filter({has:p.getByText('마녀의 오두막 지도 작성',{exact:true})}).last();
   if(await running.count())await running.scrollIntoViewIfNeeded();
   await shot('after-gap');return;
  }
  await shot('after-gap');
  }
  if(await ready(cancel))await act(cancel,'close','작은 취소 단추 안쪽 경계 탭',{coordinate:true,position:{x:c.width-2,y:c.height/2}});
  await act(prep,'open','다시 준비');
  if(w<500)await act(row,(a,z)=>z.modal&&!z.pressed.length&&!z.tip,'부대 카드에서 위로 실제 쓸기',{kind:'swipe'});
  if(await ready(cancel))await act(cancel,'close','준비 창 취소');
  await shot('screen');
 }catch(e){log('probe-error',{error:String(e)});console.error(e);}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
