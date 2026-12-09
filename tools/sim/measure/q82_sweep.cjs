'use strict';
const fs=require('node:fs'),{chromium}=require('playwright'),scan=require('./q82_scan.cjs');
const [base,input,width,kind,out]=process.argv.slice(2),w=+width,m=w<420,origin=new URL(base).origin;
const raw=JSON.parse(fs.readFileSync(input,'utf8')),storage=raw.origins?{...raw,origins:raw.origins.map(o=>({...o,origin}))}:{cookies:[],origins:[{origin,localStorage:[{name:'pixel-guild-save-v4',value:JSON.stringify(raw.save||raw)}]}]};
const save=JSON.parse(storage.origins.flatMap(o=>o.localStorage).find(o=>o.name==='pixel-guild-save-v4').value);
fs.mkdirSync(out,{recursive:true});
const log=(type,value)=>fs.appendFileSync(out+'/'+type+'.jsonl',JSON.stringify(value)+'\n');
(async()=>{const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
try{
 const c=await b.newContext({viewport:{width:w,height:w===360?780:m?844:900},hasTouch:m,isMobile:m,storageState:storage});
 const p=await c.newPage(),modal=p.locator('#modal:not(.hidden)'),body=modal.locator('.modal-body');
 p.setDefaultTimeout(4200);
 p.on('pageerror',e=>log('errors',{page:String(e)}));p.on('response',r=>{if(r.status()>=400)log('errors',{http:r.status(),path:new URL(r.url()).pathname});});
 if(raw.meta?.seed)await p.addInitScript(seed=>{let a=seed;Math.random=()=>{a|=0;a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};},raw.meta.seed);
 await p.goto(base+(save.scoutRule?'?scout=1':''),{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>Game.state?.captains&&document.querySelector('#panel')?.children.length);
 await p.evaluate(async()=>{await Promise.all([document.fonts.load('16px Galmuri11'),document.fonts.load('bold 16px Galmuri11')]);await document.fonts.ready;});
 const act=async l=>{l=l.first();if(!await l.count()||!await l.isVisible()||!await l.isEnabled())return false;if(m)await l.tap();else await l.click();return true;};
 const by=(re,scope=body)=>scope.getByRole('button',{name:re});
 const route=async(n,fn)=>{try{await fn();}catch(e){log('route-errors',{n,error:String(e).slice(0,650)});}};
 const get=async label=>{
  const r=await scan(p,label,out);log('coverage',{label,inspected:r.inspected,issues:r.total,scroll:r.scroll,head:r.head});
  if(label==='final-report'||label==='equipment'||(label==='dispatch'&&kind==='dispatch')){
   if(label==='final-report'){
    const l=body.locator('.kb-name').filter({hasText:/늑대 이빨 용병단/}).first();
    if(await l.count()){await l.evaluate(e=>e.closest('.kb-row').scrollIntoView({block:'center',behavior:'instant'}));await p.waitForTimeout(220);}
   }
   await p.screenshot({path:out+'/'+label+'-evidence.jpg',type:'jpeg',quality:69});
  }
 };
 const checkContext=async()=>{const day=await p.evaluate(()=>Game.state.day);log('fixture',{kind,input,w,expected:save.day,actual:day,rule:save.scoutRule,over:save.over});if(day!==save.day)throw Error('fixture day changed');};await checkContext();
 async function drain({deep=false,ending=false}={}){
  for(let j=0;j<110&&await modal.isVisible();j++){
   const txt=(await body.innerText()).replace(/\s+/g,' ');
   if(/토벌대 집결/.test(txt)&&await body.locator('.gather-card').count()){if(deep)await get('final-gather');if(await act(by(/^토벌전|^결과 보기$/)))continue;}
   if(await body.locator('.battle-stage').count()){
    if(deep){const tt=await body.locator('.battle-title').innerText();await get('battle-'+(tt.includes('토벌')?'raid':tt.includes('각개')?'duel-'+(tt.match(/각개 전투 (\d+)/)?.[1]||'x'):j));}
    if(await act(by(/^결과 보기/)))continue;
   }
   if(/영입 (시험 )?갈림길/.test(txt)){
    await get('recruit-fork');
    const option=by(/의 시험 받기|맞이하기/);
    if(await act(option)){await get('recruit-fork-armed');return 'fork';}
   }
   if(await body.locator('.report-members,.report-turn').count()){if(deep)await get(/결전/.test(txt.slice(0,110))?'final-report':'return-report-'+j);}
   if(await body.locator('.ending-card,.ending-panel,[class^=ending-]').count()&&/새 게임/.test(txt)){await get('ending');return 'ending';}
   if(/새 게임/.test(txt)&&ending){await get('ending');return 'ending';}
   const next=by(/^(확인|닫기|다음 ▶|계속하기|나중에 정하기|취소|선택하기)$/).last();
   if(await act(next))continue;
   const safe=body.locator('.choice-box button:enabled,.modal-actions .btn.primary:enabled').last();
   if(await safe.count()&&!/새 게임/.test(await safe.innerText())&&await act(safe))continue;
   log('unhandled',{j,text:txt.slice(0,320)});return 'blocked';
  }
 }
 if(kind==='ending'||kind==='final'||kind==='fork'){
  if(kind==='fork'){
   await drain();
   await act(p.locator('[data-tab=recruit]'));
   if(await act(p.locator('.cap-fold:not([open]) > summary')))await get('fork-captain-cards');
   await act(p.locator('[data-tab=contracts]'));
   const card=p.locator('.quest-card').filter({hasText:raw.meta.contract});
   if(!await act(card.locator('[data-fkey^=dispatch-]')))throw Error('fork dispatch unavailable');
   await get('fork-dispatch');
   await act(body.locator('[data-fkey^=co-]:not([aria-disabled=true])'));
   if(!await act(by(/^출격!$/)))throw Error('fork launch unavailable');
  }
  for(let i=0;i<12;i++){
   if(await modal.isVisible()){const x=await drain({deep:true,ending:true});if(x==='ending'||x==='blocked'||x==='fork')break;}
   if(kind==='ending')break;
   await act(p.locator('#next-day'));
  }
  return;
 }
 await drain();
 if(kind==='dispatch'){
  await act(p.locator('[data-tab=contracts]'));
  if(!await act(p.locator('[data-fkey^=dispatch-]:enabled')))throw Error('dispatch unavailable');
  await get('dispatch');await p.screenshot({path:out+"/dispatch.jpg",type:"jpeg",quality:73});
  return;
 }
 if(kind==='equipment'){
  for(let i=0;i<6;i++){
   await act(p.locator('[data-tab=companies]'));
   const ready=p.locator('.mrow:not(.quest) .mname');
   if(await act(ready)){
    await get('member-detail-available');
    if(await act(by(/^장비$/))) {await get('equipment');break;}
    await drain();
   }
   await act(p.locator('#next-day'));await drain();
  }
  return;
 }
 if(kind==='shop'){
  await act(p.locator('[data-tab=shop]'));
  await get('shop');
  const items=p.locator('.item-name').filter({hasText:/그레이모|그릭스|알드릭/});
  if(await items.count()){
    await items.first().evaluate(e=>{const row=e.closest('.item-row');const y=row.getBoundingClientRect().top+scrollY;const low=document.querySelector('.topbar')?.getBoundingClientRect().height||0;window.scrollTo({top:y-low-24,behavior:'instant'});});await p.waitForTimeout(300);
    await p.screenshot({path:out+'/shop-example.jpg',type:'jpeg',quality:73});
  }
  return;
 }
 for(const t of ['companies','contracts','recruit','facilities','shop','factions','map','history','log']){
  await route(t,async()=>{
   if(await modal.isVisible())await drain();
   if(!await act(p.locator('[data-tab='+t+']')))return;
   await get(t);
   if(t==='companies'){
    const row=p.locator('[data-fkey^=merc-]');
    if(await act(row.locator('.mname')))await get('member-detail');
    if(await act(by('장비')))await get('equipment');
    if(await modal.isVisible())await drain();
   }
   if(t==='contracts'){
    if(await act(p.locator('[data-fkey^=dispatch-]:enabled')))await get('dispatch');await p.screenshot({path:out+"/dispatch.jpg",type:"jpeg",quality:73});
    if(await modal.isVisible())await drain();
   }
   if(t==='recruit'){
    const prospect=p.locator('.prospect-head[aria-expanded=false] b');
    if(await act(prospect))await get('prospect-expanded');
    if(await act(p.locator('.cap-fold:not([open]) > summary')))await get('recruit-captains');
    const card=p.locator('.cap-card').getByRole('button',{name:/자세히|보기|대화|살펴|상세/}).first();
    if(await act(card)&&await modal.isVisible())await get('captain-detail');
    if(await modal.isVisible())await drain();
   }
   if(t==='shop'&&await act(p.locator('.refine-btn:enabled')))await get('refine-preview');
   if(t==='factions'&&await act(p.locator('.seal-help:not([open]) summary')))await get('seal-help');
  });
 }
 await route('menu',async()=>{if(await act(p.locator('#menu-btn')))await get('menu');await drain();});
 await route('return',async()=>{for(let i=0;i<3;i++){await act(p.locator('#next-day'));if(await modal.isVisible())await drain({deep:true});}});
 await c.close();
}finally{await b.close();}
})().catch(e=>{log('errors',{fatal:String(e)});console.error(e);process.exitCode=1;});
