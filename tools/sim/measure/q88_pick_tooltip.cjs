'use strict';
// Point-by-point rerun on the genuine D232 continuation saved by the first 1280 Q88 pass.
const fs=require('node:fs'),{start}=require('./q83_trace.cjs');
const [base,out,w0,file]=process.argv.slice(2),w=+w0;
(async()=>{
 const {b,p,body,modal,act,snap,shot,touch,log}=await start(base,out,w,JSON.parse(fs.readFileSync(file)));
 try{
  await p.waitForFunction(()=>Game.state?.day===232);
  await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(650);
  const tab=p.locator('[data-tab=contracts]');if((await snap()).tab!=='contracts')await act(tab,'tab','의뢰');
  const startButton=p.locator('[data-fkey=dispatch-1246]');
  if(!await startButton.count())throw Error('D232 결전 준비 1246이 없음');
  for(let i=0;i<3&&!await modal.isVisible();i++){try{await act(startButton,'open','D232 최종 결전 준비');}catch(e){if(i===2)throw e;await p.waitForTimeout(400);}}
  const first=body.locator('[data-fkey=co-4]'), next=body.locator('[data-fkey=co-104]'), tip=p.locator('#tap-tip');
  const center=async l=>{const r=await l.boundingBox();return {x:r.x+r.width/2,y:r.y+r.height/2};};
  const point=async l=>{const {x,y}=await center(l);const hit=await p.evaluate(({x,y})=>{const t=document.elementFromPoint(x,y);return {elm:t?.outerHTML.slice(0,220),top:t?.closest('.tip-q,.tap-tip')?.className??null};},{x,y});return {x,y,...hit};};
  const raw=async ({x,y})=>w===390?touch(x,y):p.mouse.click(x,y);
  await first.scrollIntoViewIfNeeded();
  const a=await point(first),sa=await snap();await raw(a);const change=await snap();
  log('tip-test',{case:'raw first card center',a,before:sa.pressed,after:change.pressed,tip:!!change.tip});
  if(await tip.count())await act(tip,null,'말풍선 닫기');
  if((await first.getAttribute('aria-checked'))!=='true')await act(first.locator('.pick-name span').first(),'toggle','이름으로 고름');
  const question=first.locator('.tip-q');await act(question,'tip','첫 카드의 실제 ?');await p.waitForTimeout(100);
  const later=await point(next);const before=await snap();await shot('pick-tooltip');
  if(later.y>=0&&later.y<844){
   await raw(later);
   const after=await snap();log('tip-test',{case:'next card center after ?',later,before:before.pressed,after:after.pressed,tip:!!after.tip});
  }else log('tip-test',{case:'next card center offscreen',later});
  // Re-open, then click a visible coordinate that belongs to another card geometrically,
  // but is currently covered by the tooltip, if there is one.
  if(await tip.count())await act(tip,null,'말풍선 닫기');
  await act(question,'tip','겹치는 자리 확인용 ?');
  const covered=await p.evaluate(()=>{
   const b=document.getElementById('tap-tip').getBoundingClientRect();
   return [...document.querySelectorAll('#modal .pick:not(.locked)')].filter(e=>e.dataset.fkey!=='co-4').flatMap(e=>{
    const r=e.getBoundingClientRect(),x=(Math.max(r.left,b.left)+Math.min(r.right,b.right))/2,y=(Math.max(r.top,b.top)+Math.min(r.bottom,b.bottom))/2;
    return x>r.left&&x<r.right&&y>r.top&&y<r.bottom&&document.elementFromPoint(x,y)?.id==='tap-tip'?[{key:e.dataset.fkey,x,y}]:[];
   });
  });
  if(covered.length){const u=covered[0],a=await snap();await shot('pick-covered');await raw(u);const z=await snap();log('tip-test',{case:'physical overlap',u,covered,before:a.pressed,after:z.pressed,tip:!!z.tip});}
  else {log('tip-test',{case:'no overlap with enabled other pick'});await act(tip,null,'말풍선 닫기');}
  if((await next.getAttribute('aria-checked'))!=='true')await act(next.locator('.pick-name span').first(),'toggle','다음 카드 이름으로 고름');
  await shot('pick-selected');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
