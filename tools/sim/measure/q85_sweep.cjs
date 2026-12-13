'use strict';
// Physical Chromium CDP touch, no synthetic DOM clicks. State snapshots are read-only.
const fs=require('node:fs'),{start}=require('./q84_trace.cjs');
const [base,root,fixtures,w0='390',wanted='all']=process.argv.slice(2),w=+w0;
const only=process.env.Q85_POINT, strictDouble=process.env.Q85_STRICT_DOUBLE==='1',pairMs=+(process.env.Q85_DOUBLE_MS||65),lag=+(process.env.Q85_INPUT_COMPENSATION||0),key=process.env.Q85_KEY,corner=process.env.Q85_CORNER==='1',cadence=process.env.Q85_CADENCE==='1';
const fresh={
 dispatch:'dispatch.json',final:'final.json',fork:'fork.json',rename:'company.json',disband:'external-start.json',
 restart:'company.json',erase:'backup.json',starter:null,hire:'legend.json',refine:'legend.json',external:'external.json',pay:'pay.json',payroll:'pay-start.json',
 foundation:'company.json',purchase:'legend.json',
};
const raw=(name)=>JSON.parse(fs.readFileSync(fixtures+'/'+name,'utf8'));
const spec=(n,scope)=>scope.getByRole('button',{name:n,exact:typeof n==='string'}).filter({visible:true}).first();
function saveMode(storage){
 const s=storage?.origins?JSON.parse(storage.origins.flatMap(o=>o.localStorage).find(i=>i.name==='pixel-guild-save-v4').value):storage;
 return (s?.save??s)?.scoutRule?'scout=1&':'';
}
async function one(name){
 const storage=fresh[name]?raw(fresh[name]):null, url=base+'?'+saveMode(storage)+'resolve=battle';
 const {b,p,modal,body,touch,shot,log}=await start(url,root+'/'+w+'/'+name,w,storage);
 const bt=(n,m=p)=>spec(n,m),tap=async l=>{if(w<500)await l.tap();else await l.click();await p.waitForTimeout(60);},tab=n=>tap(p.locator('[data-tab='+n+']'));
 const vis=()=>p.evaluate(()=>{
   const m=document.querySelector('#modal:not(.hidden) .modal-body'),s=Game.state;
   return {day:s.day,gold:s.gold,start:s.starter||null,mercs:s.mercs?.length??Object.keys(s.mercenaries||{}).length,companies:s.companies?.map(c=>[c.id,c.name,c.contractEnd,c.missionId])??null,missions:s.missions?.map(x=>[x.id,x.returnDay]),caps:Object.entries(s.captains||{}).map(([k,v])=>[k,v.status]),log:s.log?.slice(0,2),backups:Game.saveBackups().map(x=>x.key),inventory:s.inventory,arm:[...document.querySelectorAll('.refine-open,.ext-pay-warn,.choice-box .guard.primary')].map(x=>x.innerText.trim().slice(0,100)),modal:m?(m.querySelector('h1,h2,h3')?.textContent||m.querySelector('p')?.textContent||m.innerText.split('\n')[0]).trim():null,report:s.reportSlot?.item?.title??s.reportSlot?.item?.special??null};
 });
 async function drain(stop){
  for(let i=0;i<40&&await modal.isVisible();i++){
   if(stop&&await stop.isVisible())return;
   const next=bt(/^(결과 보기 ▶▶|이 전투 건너뛰기 ▶▶|전투 결과 보기|확인|닫기|다음 ▶|계속하기|선택하기|나중에 정하기)$/,body);
   if(!await next.count())throw Error('Unexpected dialog: '+(await body.innerText()).slice(0,360));
   await tap(next);
  }
 }
 const can=()=>bt('취소',body);
 async function center(l){await l.evaluate(e=>e.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));await p.waitForTimeout(310);}
 async function sweep(g,neighbor,opt={}){
   await center(g);
   if(!await g.isEnabled())throw Error('Target disabled: '+await g.innerText());
   const pair=neighbor&&await neighbor.count()?neighbor:null;
   const getBoxes=async()=>{
     const view=await p.evaluate(()=>innerHeight);
     let a=await g.boundingBox();
     if(a&&(a.y<9||a.y+a.height+9>view)){await center(g);a=await g.boundingBox();}
     if(!a)throw Error('Action no longer visible: '+String(g));
     return {g:a,n:pair?await pair.boundingBox():null};
   };
   const init=await getBoxes(),desc=await g.innerText();
   const peer=pair?await pair.innerText():null;
   log('targets',{desc,peer,guard:(await g.getAttribute('class')||'').split(' ').includes('guard'),...init,state:await vis()});
   const centerPt=(a)=>[a.x+a.width/2,a.y+a.height/2];
   function coords(a,n){
     const [x,y]=centerPt(a),r=a.x+a.width,d=a.y+a.height;
     const pts=[['above-4',x,a.y-4],['below-4',x,d+4],['left-1',a.x-1,y],['right-1',r+1,y]];
     const pos={x:a.x+2,y};
     if(n){
       const [nx,ny]=centerPt(n);
       if(Math.min(d,n.y+n.height)>Math.max(a.y,n.y)){
         const lo=nx<x?n.x+n.width:r,hi=nx<x?a.x:n.x;
         const yy=(Math.max(a.y,n.y)+Math.min(d,n.y+n.height))/2;
         if(hi>lo)pts.push(['gap-mid',(lo+hi)/2,yy]);
         for(const o of [1,2,3,4])if(hi-lo>o+.05){
           pts.push(['gap-lo-'+o,lo+o,yy],['gap-hi-'+o,hi-o,yy]);
         }
         pos.x=nx<x?a.x+2:r-2;
       }else{
         const lo=ny<y?n.y+n.height:d,hi=ny<y?a.y:n.y;
         const xx=Math.max(a.x,n.x)<Math.min(r,n.x+n.width)?(Math.max(a.x,n.x)+Math.min(r,n.x+n.width))/2:x;
         if(hi>lo)pts.push(['gap-mid',xx,(lo+hi)/2]);
         for(const o of [1,2,3,4])if(hi-lo>o+.05)pts.push(['gap-lo-'+o,xx,lo+o],['gap-hi-'+o,xx,hi-o]);
         pos.x=x;pos.y=ny<y?a.y+2:d-2;
       }
     }
     return {pts,pos};
   }
   const point=async (tag,x,y,kind='tap',inside=false)=>{
     const probe=await p.evaluate(([x,y])=>{
       const e=document.elementFromPoint(x,y);window.q84Events=[];
       return {target:e?.tagName??null,btn:e?.closest('button,summary')?.innerText?.trim()??null,rect:[innerWidth,innerHeight]};
     },[x,y]);
     if(!probe.target||x<0||y<0||x>=probe.rect[0]||y>=probe.rect[1]){log('points',{desc,tag,x,y,skip:'outside viewport'});return;}
     if(!inside&&probe.btn&&opt.skipOther?.test(probe.btn)){log('points',{desc,tag,x,y,skip:'direct hit other control',probe});return;}
     const before=await vis();
     if(w<500){
       if(kind==='double'&&cadence){
         const first=touch(x,y);
         await new Promise(r=>setTimeout(r,pairMs));
         await Promise.all([first,touch(x,y)]);
       }else{
         await touch(x,y,kind==='double'?'tap':kind);
         if(kind==='double'){await p.waitForTimeout(Math.max(0,pairMs-lag));await touch(x,y);}
       }
     }else await p.mouse.click(x,y);
     await p.waitForTimeout(120);
     const after=await vis(),events=await p.evaluate(()=>window.q84Events);
     const fields=Object.keys(before).filter(k=>JSON.stringify(before[k])!==JSON.stringify(after[k]));
     const changed=fields.length>0;
     log('points',{desc,tag,x,y,kind,inside,probe,events,changed,fields,before:changed?before:undefined,after:changed?after:undefined});
     if(changed&&!inside){
       await shot('outside-'+tag);
       if(opt.reopen&&(fields.every(k=>k==='modal'||k==='report'||k==='arm')||opt.nonDestructive)) {await opt.reopen();return;}
       throw Error('Outside touch changed '+fields.join(', ')+' at '+tag);
     }
     return {before,after,changed,fields};
   };
   const names=coords(init.g,init.n).pts.map(a=>a[0]);
   // Start with prescribed in-gap distances so a nearby but separate control cannot conceal the key test.
   names.sort((a,b)=>Number(!a.startsWith('gap'))-Number(!b.startsWith('gap')));
   for(const tag of names){
     const {g:a,n}=await getBoxes(),pt=coords(a,n).pts.find(v=>v[0]===tag);
     if(pt&&(!only||only===tag))await point(...pt);
   }
   if(w<500&&!only){
     for(const kind of ['double','hold','swipe']){
       const {g:a,n}=await getBoxes();
       const pts=coords(a,n).pts;
       const [,x,y]=pts.find(o=>o[0]===(n&&n.x+n.width<a.x?'gap-hi-2':'gap-lo-2'))||pts.find(o=>o[0]==='right-1');
       await point('outside-'+kind,x,y,kind);
     }
   }
   if(opt.shot)await shot(opt.shot);
   if(key){
     await p.waitForTimeout(475);
     const before=await vis();
     await g.focus();await p.keyboard.press(key);await p.waitForTimeout(120);
     const after=await vis(),fields=Object.keys(before).filter(k=>JSON.stringify(before[k])!==JSON.stringify(after[k]));
     log('points',{desc,tag:'key-'+key,inside:true,changed:fields.length>0,fields,before,after});
     if(opt.require&&!opt.require({before,after,fields}))throw Error('Keyboard positive control did not change '+desc);
     return;
   }
   if(opt.positive!==false&&(!only||only==='inside-2')){
     const {g:a,n}=await getBoxes(),{pos}=coords(a,n);
     if(w<500&&!only&&!opt.noInsideSwipe)await point('inside-swipe',pos.x,pos.y,'swipe',false);
     const latest=await getBoxes(),correct=coords(latest.g,latest.n).pos;
     if(corner){correct.x=latest.g.x+2;correct.y=latest.g.y+2;}
     await p.waitForTimeout(425);
     const res=await point(strictDouble?'inside-double':'inside-2',correct.x,correct.y,strictDouble?'double':'tap',true);
     if(opt.require&&(!res||!opt.require(res)))throw Error('Positive control did not prove expected change: '+JSON.stringify(res?.fields));
   }
 }
 const diff=k=>x=>x.fields.includes(k);
 try{
  await p.waitForFunction(()=>Game.state?.captains&&document.querySelector('#panel')?.children.length);
  await p.evaluate(()=>{
   window.q84Events=[];
   for(const type of ['touchstart','touchend','touchcancel','click'])document.addEventListener(type,e=>{
    const t=e.changedTouches?.[0],g=e.target.closest?.('button,summary,[role=button]');
    window.q84Events.push({type,label:g?.innerText?.trim().slice(0,95),cls:g?.className,x:t?.clientX??e.clientX,y:t?.clientY??e.clientY,pointer:e.pointerType,ts:e.timeStamp});
   },{capture:true,passive:true});
  });
  if(name==='dispatch'||name==='final'){
    await drain();await tab('contracts');
    const handle=name==='dispatch'?p.locator('[data-fkey=dispatch-263]'):bt('출격 준비',p.locator('.quest-card').filter({hasText:'최종 결전'}).filter({has:p.getByRole('button',{name:'출격 준비',exact:true})}).first());
    const reopen=async()=>{
      if(await can().isVisible())await tap(can());
      await tap(handle);
      if(name==='dispatch')await tap(body.locator('[data-fkey=co-77] .pick-name'));
      else for(const l of (await body.locator('.pick:not(.locked)').filter({has:p.locator('.pick-name')}).all()).slice(0,2))await tap(l);
    };
    await reopen();
    await sweep(bt('출격!',body),can(),{shot:'staged',require:diff('missions'),reopen});
  }else if(name==='starter'){
    const g=body.locator('.starter-card .guard').first(),n=g.locator('..').locator('summary').first();
    await sweep(g,n,{shot:'staged',require:diff('modal'),skipOther:/기술 보기/});
  }else if(name==='fork'){
    const g=bt(/시험 받기/,body);
    await drain();await tab('contracts');
    const quest=p.locator('.quest-card').filter({hasText:'검수: 마지막 시험 결과 확인'}).first();
    await tap(bt(/^(출격 준비|파견)$/,quest));
    await tap(body.locator('[data-fkey^=co-]:not([aria-disabled=true])').first());
    await tap(bt('출격!',body));
    const f=await p.evaluate(()=>Game.state.missions.find(x=>x.contract.title==='검수: 마지막 시험 결과 확인').returnDay);
    while((await vis()).day<f){await tap(p.locator('#next-day'));await drain(g);}
    await g.waitFor({state:'visible'});
    const n=body.locator('.choice-box .guard').first();
    if(strictDouble){await sweep(g,n,{shot:'staged'});}
    else{await sweep(g,n,{shot:'staged',require:diff('arm')});await sweep(g,n,{require:diff('caps')});}
  }else if(name==='pay'||name==='payroll'){
    if(name==='payroll'){await drain();await tap(p.locator('#next-day'));}
    const g=bt('확인',body);
    await drain(g);await g.waitFor({state:'visible'});
    await sweep(g,null,{shot:'staged',require:diff('modal')});
  }else if(name==='external'){
    await drain();await tab('recruit');
    const g=bt(/206 (4주 계약|내고 계약)/);
    if(strictDouble){await sweep(g,null,{shot:'staged'});log('done',{name,width:w});return;}
    await sweep(g,null,{require:diff('arm')});
    const n=bt('취소',p.locator('.ext-pay-warn'));
    await p.waitForTimeout(400);
    await sweep(g,n,{shot:'staged',require:diff('gold'),skipOther:/^취소$/,reopen:async()=>{if(!await n.count()){await tap(g);await p.waitForTimeout(440);}}});
  }else if(name==='refine'){
    await drain();await tab('shop');
    const g=p.locator('.refine-btn:enabled').first(),n=p.locator('.refine-btn:enabled').first().locator('..').locator('button').filter({hasText:/판매|해제/}).first();
    if(strictDouble){await sweep(g,n,{shot:'staged'});log('done',{name,width:w});return;}
    await sweep(g,n,{require:diff('arm'),reopen:async()=>{if(await can().isVisible())await tap(can());}});
    const active=p.locator('.refine-open .refine-btn');
    await p.waitForTimeout(400);
    await sweep(active,n,{shot:'staged',require:diff('gold'),skipOther:/판매|해제|취소/,reopen:async()=>{if(await can().isVisible())await tap(can());if(!await active.count()){await tap(g);await p.waitForTimeout(440);}}});
  }else if(name==='hire'){
    await drain();await tab('recruit');
    const g=bt(/신병 Lv/),n=g.locator('..').getByRole('button',{name:/숙련병 Lv/});
    await sweep(g,n,{shot:'staged',require:diff('gold')});
  }else if(name==='purchase'){
    await drain();await tab('shop');
    const g=p.getByRole('button',{name:/\d[\d,]* 구입/}).filter({visible:true}).and(p.locator('button:enabled')).first();
    await sweep(g,null,{shot:'staged',require:diff('gold'),skipOther:/다른|비교/});
  }else if(name==='rename'||name==='disband'||name==='foundation'){
    await drain();await tab('companies');
    if(name==='rename'){
      let i=0;const open=async()=>{if(await modal.isVisible()){const close=bt(/^(취소|닫기|확인)$/,body);if(await close.count())await tap(close);else await p.keyboard.press('Escape');}await tap(bt('이름 변경'));await body.locator('input').fill('Q84 시험 이름 '+ ++i);};
      await open();await sweep(bt('변경',body),can(),{shot:'staged',require:diff('companies'),reopen:open,nonDestructive:true});
    }else if(name==='foundation'){
      const open=()=>tap(bt(/용병단 창설 \(/));
      await open();await sweep(bt('창설',body),can(),{shot:'staged',require:diff('gold'),reopen:open});
    }else{
      const g=p.getByRole('button',{name:'해산',exact:true}).filter({visible:true}).and(p.locator('button:enabled')).first(),n=g.locator('..').getByRole('button',{name:'이름 변경',exact:true});
      await sweep(g,n,{require:diff('modal'),reopen:async()=>{if(await can().isVisible())await tap(can());}});
      const open=()=>tap(g);
      await sweep(bt('확인',body),can(),{shot:'staged',require:diff('companies'),reopen:open});
    }
  }else if(name==='restart'||name==='erase'){
    await drain();
    const label=name==='restart'?'새 게임':'보관한 옛 저장 지우기',openMenu=()=>tap(p.locator('#menu-btn'));
    await openMenu();
    const g=bt(label,body),n=name==='restart'?bt('닫기',body):bt('보관한 옛 저장 내려받기',body);
    await sweep(g,n,{require:diff('modal'),skipOther:/내려받기/,reopen:openMenu});
    const reopen=async()=>{await openMenu();await tap(bt(label,body));};
    await sweep(bt('확인',body),can(),{shot:'staged',reopen,require:name==='restart'?diff('day'):diff('backups')});
  }
  log('done',{name,width:w});
 }catch(e){log('fail',{error:String(e),state:await vis().catch(()=>null)});console.error(name,w,e.message);}finally{await b.close();}
}
(async()=>{for(const n of (wanted==='all'?Object.keys(fresh):wanted.split(',')))await one(n);})().catch(e=>{console.error(e);process.exitCode=1;});
