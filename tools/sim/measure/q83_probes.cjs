'use strict';
// Independent touch/text fixtures. Reopen prep between points so selection never leaks.
const fs=require('node:fs'),{start}=require('./q83_trace.cjs');
const [url,root,fixtures,finalSave]=process.argv.slice(2);
const raw=p=>JSON.parse(fs.readFileSync(p,'utf8'));
(async()=>{
 for(const w of [390,360,1280])for(const kind of (process.env.Q83_CASES||'final-clean,widen,final-prep').split(',')){
  if(w===360&&kind!=='final-clean'||w===1280&&kind==='final-prep')continue;
  const file=kind==='final-prep'?finalSave:fixtures+'/trial-'+kind+'.json';
  const {b,p,modal,body,snap,act,ready,shot,log,info}=await start(url+'?scout=1&resolve=battle',root+'/'+kind+'-'+w,w,raw(file));
  const bt=(n,scope=body)=>scope.getByRole('button',{name:n,exact:typeof n==='string'}).first();
  const tip='[role=tooltip]';
  async function drain(){
   for(let i=0;i<60&&await modal.isVisible();i++){
    const l=bt(/^(결과 보기 ▶▶|이 전투 건너뛰기 ▶▶|확인|닫기|다음 ▶|나중에 정하기)$/);
    const op=await ready(l)?l:body.locator('.modal-actions .btn.primary:enabled').last();
    if(!await ready(op))throw Error('no modal action '+(await body.innerText()).slice(0,350));
    await act(op,'no-tip','저장 직후 화면을 실제 터치로 넘김');
   }
  }
  try{
   await drain();
   if(kind==='widen'){await act(p.locator('#next-day'),'next-day','모로 저장에서 33일차까지');await drain();}
   await act(p.locator('[data-tab=contracts]'),'tab','의뢰 탭');
   const id=kind==='widen'?138:kind==='final-clean'?263:null;
   const prep=id?p.locator('[data-fkey=dispatch-'+id+']'):bt('출격 준비',p.locator('.quest-card').filter({hasText:'최종 결전'}).first());
   const row=kind==='final-clean'?body.locator('[data-fkey=co-77]'):body.locator('.pick:not(.locked)').first();
   const txt=loc=>loc.evaluate(e=>e.innerText);
   const co=()=>row.getAttribute('data-fkey');
   const label=row.locator('.pick-name');
   const cohesion=row.locator('.small span[title]').first();
   const q=row.locator('.tip-q').first();
   const cancel=bt('취소');
   const open=async()=>{if(await modal.isVisible())await act(cancel,'close','준비 창 닫기');await act(prep,'open','같은 의뢰의 출격 준비 열기');};
   const picked=async()=>{const k=await co();return (a,z)=>z.pressed.includes(k)&&!z.tip;};
   await open();
   if(kind==='final-prep'){
    await shot('final-ready');
    const all=body.locator('.pick:not(.locked)').filter({has:p.locator('.pick-name')});
    for(const l of (await all.all()).slice(0,2))await act(l,'toggle','결전 준비에서 직속 부대를 차례대로 선택');
    log('final-screen',{title:(await body.innerText()).split('\n')[0],count:(await snap()).pressed.length,text:(await body.innerText()).slice(0,2000)});
    await shot('final-two-selected');continue;
   }
   const desc=await txt(cohesion);log('scenario',{day:(await snap()).day,who:await txt(label),desc});
   await act(row,await picked(),'카드 가운데');
   await act(row,(a,z)=>z.pressed.length===0&&!z.tip,'선택한 카드 가운데를 다시 눌러 선택 취소');
   await open();await act(label,await picked(),'카드 이름');
   await open();await act(cohesion,await picked(),'결속도 글자를 한 번 누름');
   await open();
   const box=await row.boundingBox();
   await act(row,await picked(),'카드 오른쪽 아래 빈 칸',{position:{x:box.width-5,y:box.height-5},coordinate:true});
   await open();
   const qkey=await co();const isTip=(a,z)=>!!z.tip&&!z.tip.clipped&&!z.pressed.includes(qkey);
   await act(q,isTip,'분리된 ?는 설명만');
   if(await p.locator(tip).count())await shot('question-tip');
   await act(q,'no-tip','같은 ? 다시 눌러 말풍선 닫기');
   await act(q,isTip,'? 다시 열기');
   await act(cancel,(a,z)=>!z.modal&&!z.tip,'말풍선 열린 상태로 준비 창 닫기');
   await open();await act(q,isTip,'? 다시 열어 바깥 누르기');
   await act(body.locator('h2').first(),'no-tip','창 제목의 말풍선 바깥 부분 탭');
   if(w<500){
    await open();
    await act(cohesion,(a,z)=>!!z.tip&&!z.tip.clipped&&z.pressed.length===0,'결속도 650ms 길게 누름',{kind:'hold'});
    await act(label,await picked(),'길게 누른 후 카드 이름 즉시 탭');
    await open();
    await act(cohesion,(a,z)=>z.pressed.length===0&&!z.tip,'결속도에서 위로 96px 실제 쓸어 올림',{kind:'swipe'});
    await open();
    const qbox=await q.boundingBox(),rbox=await row.boundingBox();
    const px=qbox.x-rbox.x,py=qbox.y-rbox.y+qbox.height/2;
    for(const [side,delta] of [['inside',2],['outside',-3]]){
     await open();const q2=await q.boundingBox(),r2=await row.boundingBox();
     const x=q2.x-r2.x+delta,y=q2.y-r2.y+q2.height/2;
     await act(row,side==='inside'?isTip:await picked(),'? 왼쪽 경계 '+side,{position:{x,y},coordinate:true});
    }
   }else{
    await open();await cohesion.hover();await p.waitForTimeout(650);
    log('desktop-hover',{title:await cohesion.getAttribute('title'),tip:(await snap()).tip,pressed:(await snap()).pressed});
    await act(cancel,'close','데스크톱 창 닫기');
   }
  }catch(e){log('probe-error',{message:String(e)});console.error(kind,w,String(e));}finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
