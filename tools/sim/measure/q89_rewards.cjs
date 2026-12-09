'use strict';
// Check copy on genuine mission returns from an unedited save; no fixture injections.
const fs=require('node:fs'),{start}=require('./q84_trace.cjs');const [base,out,w0,file,N='5']=process.argv.slice(2),w=+w0;
const raw=JSON.parse(fs.readFileSync(file));const save=raw.origins?JSON.parse(raw.origins.flatMap(o=>o.localStorage).find(x=>x.name==='pixel-guild-save-v4').value):raw.save||raw;
(async()=>{
 const {b,p,body,modal,act,snap,shot,log}=await start(base+(save.scoutRule?'?scout=1':''),out,w,raw);
 const bt=(n)=>body.getByRole('button',{name:n,exact:typeof n==='string'}).filter({visible:true}).first();
 let pics=new Set();
 try {
 await p.waitForFunction(n=>Game.state.day===n,save.day);
 for(let day=0;day<=+N;day++){
  let n=0;
  while(await modal.isVisible()&&n++<60){
   const s=await snap(),t=await body.innerText(),token=/전리품:|재앙 출현:|지역 보스 출현:/.exec(t)?.[0];
   const kind=await p.evaluate(()=>{const q=Game.state.reportSlot?.item;return {special:q?.special,name:q?.title,notes:q?.notes,mission:q?.quest?.title};});
   log('report',{day:s.day,title:s.head,token:token||null,kind,text:t});
   if(token&&!pics.has(token)){pics.add(token);await shot(token.startsWith('전리품')?'loot-return':'boss-notice');}
   const name=/^(결과 보기\s*▶+|확인|닫기|계속하기|다음 ▶|나중에 정하기|토벌전 ▶)$/;
   const l=bt(name);
   if(!await l.count())throw Error('Need unscripted window closure: '+t.slice(0,150));
   await act(l,null,'귀환 장면 진행');await p.waitForTimeout(250);
  }
  if(day<+N){await p.waitForTimeout(300);await act(p.locator('#next-day'),'next-day','하루 진행');}
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
