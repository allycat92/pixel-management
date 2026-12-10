'use strict';
const fs=require('node:fs'),{chromium}=require('playwright'),O=require('./q80_observe.cjs');
const [base,input,kind,w0,out]=process.argv.slice(2),w=+w0;
const raw=JSON.parse(fs.readFileSync(input,'utf8')),storage={...raw,origins:raw.origins.map(o=>({...o,origin:base}))};
fs.mkdirSync(out,{recursive:true});const append=(f,v)=>fs.appendFileSync(out+'/'+f+'.jsonl',JSON.stringify(v)+'\n');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 try{
 const ctx=await browser.newContext({viewport:{width:w,height:w===390?844:900},isMobile:w===390,hasTouch:w===390,storageState:storage});
 const p=await ctx.newPage(),m=p.locator('#modal:not(.hidden)'),body=m.locator('.modal-body');
 p.setDefaultTimeout(8000);p.on('pageerror',e=>append('errors',{page:e.message}));p.on('response',r=>{if(r.status()>=400)append('errors',{url:new URL(r.url()).pathname,code:r.status()});});
 await O.install(p);const click=l=>w===390?l.tap():l.click(),ob=O.observer(p,out,click,append);
 await p.goto(base,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof UI!=='undefined'&&Game.state?.missions);
 const state=()=>p.evaluate(()=>{
  const g=Game,s=g.state;
  return {d:s.day,rule:s.paceRule,scout:s.scoutRule,missions:s.missions.map(x=>[x.contract.id,x.contract.title,x.returnDay]),free:g.ownCompanies().filter(c=>!c.missionId&&g.availableMembers(c).length).map(c=>({id:c.id,n:g.availableMembers(c).length,name:c.name})).sort((a,b)=>b.n-a.n),plans:s.contracts.map(q=>({id:q.id,title:q.title,boss:!!q.boss,slots:g.dispatchSlots(q),campaign:!!q.campaign,final:!!q.final,size:q.size,level:q.level})),over:s.over};
 });
 const read=()=>p.evaluate(()=>{const r=Game.state.reportSlot?.item;return {q:r?.quest?.id,title:r?.quest?.title,kind:r?.special,win:r?.outcome,final:!!r?.final,duels:r?.final?.duels?.length||0,rec:!!r?.battle?.spec,stage:Game.state.reportSlot?.stage,body:document.querySelector('#modal .modal-body')?.innerText?.slice(0,220)};});
 let matched=0, want=null, firstBig=null,controlsDone=false;
 async function controls(){
  const sz=await ob.controls();const b=m.getByRole('button',{name:'속도 ×1',exact:true});if(!await b.isVisible())return;
  // A separate, intentionally skipped battle is used for manipulating controls, not an observed ×1 battle.
  const legend=m.locator('summary').filter({hasText:'기호 설명'}); const foot={};
  if(await legend.isVisible()){
   if(await legend.evaluate(e=>e.parentElement.open))await click(legend);
   await click(legend);foot.open=await legend.evaluate(e=>e.parentElement.open);
   await ob.shot('control-legend-open');await click(legend);foot.closed=await legend.evaluate(e=>!e.parentElement.open);
  }
  for(const expected of ['속도 ×2','속도 ×4','속도 ×1']){
   await click(m.getByRole('button',{name:/^속도 ×/}));(foot.speeds??=[]).push(await m.getByRole('button',{name:/^속도 ×/}).innerText());
   if(foot.speeds.at(-1)!==expected)throw Error('speed mismatch');
  }
  await click(m.getByRole('button',{name:/^(?:결과 보기|이 전투 건너뛰기) ▶▶$/}));foot.skipped=!(await m.locator('.battle').count());
  append('controls-test',{baseline:sz,...foot});controlsDone=true;
 }
 async function drain(){
  for(let i=0;i<36&&await m.isVisible();i++){
   const r=await read();append('windows',r);
   const sb=m.getByRole('button',{name:/^(?:결과 보기|이 전투 건너뛰기) ▶▶$/}),gather=m.locator('.gather-card');
   if(await gather.isVisible()){
    await ob.shot('final-gather');append('gather',{text:await gather.innerText()});
    const b=gather.getByRole('button',{name:/^토벌전|^결과 보기$/});await click(b);continue;
   }
   if(await sb.isVisible()){
    const med=kind==='medium'&&r.rec&&await p.evaluate(()=>{const gs=Battle.last()?.groups||[];const n=k=>gs.filter(g=>g.side===k).reduce((t,g)=>t+g.units.length,0);return n(0)===10&&n(1)===10;});
    const target=kind==='final'?r.final:kind==='medium'?med:r.q===want;
    if(target){
     if(r.final){
      const title=await m.locator('.battle-title').innerText();const part=title.startsWith('토벌전')?'final-raid':'final-duel-'+(title.match(/각개 전투 (\d+)/)||[])[1];
      await ob.battle(part);continue;
     }
     await ob.battle(kind+'-'+r.q);
     await ob.result(kind+'-'+r.q);matched++;return;
    }
    if(kind==='controls'&&!controlsDone){await controls();return;}
    await click(sb);continue;
   }
   if(r.final&&kind==='final'&&r.stage==='report'){await ob.result('final');matched++;return;}
   const b=body.locator('.modal-actions .btn.primary:enabled').last();
   if(await b.isVisible()){await click(b);continue;}
   const plain=body.getByRole('button',{name:/^(확인|닫기|계속하기|나중에 정하기|선택하기|다음 ▶)$/}).last();
   if(await plain.isVisible()&&await plain.isEnabled()){await click(plain);continue;}
   const choice=body.locator('.choice-box button:enabled').first();
   if(await choice.isVisible()){await click(choice);continue;}
   await ob.shot('unexpected-dialog');throw Error('Unexpected dialog '+JSON.stringify(r));
  }
 }
 async function dispatch(s){
  if(await m.isVisible())return;
  const t=p.locator('[data-tab=contracts]');if(!(await t.getAttribute('class')||'').split(/\s+/).includes('active'))await click(t);
  const list=s.plans.filter(q=>kind==='boss'?q.boss:kind==='large'?q.campaign&&!q.final&&q.slots>=2:kind==='medium'?q.level<5&&!q.boss&&!q.campaign&&q.size>=4:false)
   .sort((a,b)=>kind==='large'?b.slots-a.slots||b.size-a.size:kind==='boss'?a.level-b.level:b.size-a.size||b.level-a.level);
  for(const q of list){
   const n=kind==='large'?Math.min(3,q.slots):1;
   if(s.free.length<n||kind!=='large'&&s.free[0].n<4)continue;
   if(kind==='medium'){
    const same=await p.evaluate(({qid,coid})=>{
     const g=Game,q=g.state.contracts.find(c=>c.id===qid),co=g.company(coid);
     const spec=g.muster(q,[{companyId:coid,memberIds:g.availableMembers(co).map(u=>u.id)}]);
     const teams=[0,1].map(k=>spec.groups.filter(x=>x.side===k).reduce((t,x)=>t+x.units.length,0));
     return teams.join('/')==='10/10';
    },{qid:q.id,coid:s.free[0].id});
    if(!same)continue;
   }
   const bt=p.locator('[data-fkey="dispatch-'+q.id+'"]');if(!await bt.count()||!await bt.isEnabled())continue;
   await click(bt);
   for(const {id} of s.free.slice(0,n)){
    const row=m.locator('[data-fkey="co-'+id+'"]');if(await row.count()&&await row.getAttribute('aria-checked')!=='true'&&await row.getAttribute('aria-disabled')!=='true')await click(row);
   }
   const go=m.getByRole('button',{name:'출격!',exact:true});
   if(await go.isVisible()&&await go.isEnabled()){
    const count=await m.locator('[aria-checked=true][data-fkey^="co-"]').count();
    if(count!==n){await click(m.getByRole('button',{name:'취소',exact:true}));continue;}
    const forecast=await body.innerText();await click(go);
    append('dispatch',{day:s.d,q,n,forecast});want=q.id;firstBig=s.d;return;
   }
   await click(m.getByRole('button',{name:'취소',exact:true}));
  }
 }
 await drain();
 const init=await state();append('initial',init);
 for(let i=0;i<13&&!matched&&!controlsDone;i++){
  const x=await state();append('days',x);
  if((kind==='large'||kind==='boss'||kind==='medium')&&want===null)await dispatch(x);
  if(await m.isVisible())await drain();
  if(matched||controlsDone||x.over)break;
  if(kind==='medium'&&want!==null&&!(await state()).missions.some(y=>y[0]===want))want=null;
  if(firstBig!==null&&x.d>firstBig+8)break;
  await click(p.locator('#next-day'));await drain();
 }
 await ctx.storageState({path:out+'/storage.json'});
 if(!matched&&!controlsDone)throw Error('No selected case reproduced '+kind);
 }finally{await browser.close();}
})().catch(e=>{append('fatal',{e:e.stack});console.error(e);process.exitCode=1;});
