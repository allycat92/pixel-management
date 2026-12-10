'use strict';
// Read-only UI inspection (apart from ordinary navigation/next-day controls) on disposable profiles.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const [base,input,wArg='390',root='out/audit']=process.argv.slice(2),w=Number(wArg),mobile=w===390;
const raw=JSON.parse(fs.readFileSync(input,'utf8')),origin=new URL(base).origin;
const sv=JSON.parse(raw.origins.flatMap(o=>o.localStorage).find(x=>x.name==='pixel-guild-save-v4').value);
const storage={...raw,origins:raw.origins.map(x=>({...x,origin}))};
const out=path.join(root,`${sv.scoutRule?'scout':'basic'}-${w}-D${sv.day}`);
fs.mkdirSync(out,{recursive:true});
const row=(kind,o)=>fs.appendFileSync(path.join(out,kind+'.jsonl'),JSON.stringify(o)+'\n');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const clean=s=>(s||'').replace(/\s+/g,' ').trim();
const escapeRx=s=>s.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 try {
 const ctx=await browser.newContext({viewport:{width:w,height:mobile?844:900},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,storageState:storage});
 const p=await ctx.newPage();p.setDefaultTimeout(7000);
 p.on('pageerror',e=>row('errors',{exception:String(e)}));
 p.on('response',r=>{if(r.status()>=400)row('errors',{http:r.status(),path:new URL(r.url()).pathname});});
 const cdp=await ctx.newCDPSession(p);
 await p.addInitScript(()=>{
  window.q77events=[];
  ['pointerdown','pointerup','pointercancel','touchstart','touchend','contextmenu','mouseenter','focusin','click','selectionchange'].forEach(t=>document.addEventListener(t,e=>{
    if(window.q77events.length>240)window.q77events.splice(0,100);
    if(t==='mouseenter'&&!e.target.getAttribute?.('title'))return;
    window.q77events.push([t,e.pointerType??null,e.target.tagName||null,e.target.getAttribute?.('role')||null,e.target.getAttribute?.('title')||null,e.isTrusted]);
  },{capture:true,passive:true}));
 });
 await p.goto(base+(sv.scoutRule?'?scout=1':''),{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>Game.state?.captains&&document.querySelector('#panel')?.children.length);
 const modal=p.locator('#modal:not(.hidden)'),body=modal.locator('.modal-body');
 const uiClick=l=>mobile?l.tap({timeout:6000}):l.click({timeout:6000});
 const named=(txt,scope=p)=>scope.getByRole('button',{name:txt,exact:typeof txt==='string'}).first();
 const go=async tab=>{const l=p.locator(`[data-tab=${tab}]`); if(!(await l.getAttribute('class')||'').split(/\s+/).includes('active'))await uiClick(l);};
 const shoot=async name=>{try{await p.screenshot({path:path.join(out,name+'.jpg'),type:'jpeg',quality:69,timeout:7000});}catch(e){row('shot-errors',{name,error:String(e)});}};
 async function inspect(place){
  if(await modal.isVisible())await body.evaluate(e=>Promise.all(e.getAnimations().map(a=>a.finished.catch(()=>{}))));
  const snapshot=await p.evaluate(()=>{
   const head=document.querySelector('#game .topbar,.topbar,#header');
   const scoped=document.querySelector('#modal:not(.hidden) .modal-body')||document.querySelector('#panel');
   const dom=document.querySelector('#modal:not(.hidden) .modal-body')?scoped:document;
   const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return !!(r.width&&r.height&&s.visibility!=='hidden'&&s.display!=='none'&&!e.closest('[hidden]'));};
   const rec=e=>{const r=e.getBoundingClientRect(), parent=e.closest('.card,.faculty,.facility,.modal-body,.row,.hud-stat,.cap-fold');return {
    tag:e.tagName,id:e.id,class:typeof e.className==='string'?e.className:e.className.baseVal,
    active:!e.disabled&&e.getAttribute('aria-disabled')!=='true',text:(e.innerText||e.textContent||'').trim().slice(0,115),
    title:e.getAttribute('title')||'',desc:e.getAttribute('aria-describedby')||'',aria:e.getAttribute('aria-label')||'',
    key:e.getAttribute('data-fkey')||'',width:+r.width.toFixed(1),height:+r.height.toFixed(1),box:[+r.x.toFixed(1),+r.y.toFixed(1)],
    parent:parent?(parent.className||''):'',kind:e.closest('#panel')?'panel':e.closest('#modal')?'modal':'hud',
   };};
   const state=Game.state;
   return {day:state.day,viewport:[innerWidth,innerHeight],width:document.documentElement.scrollWidth,mode:!!state.scoutRule,
    pointer:[matchMedia('(hover: hover)').matches,matchMedia('(pointer: coarse)').matches,navigator.maxTouchPoints],
    text:scoped?.innerText||'',hud:head?.innerText||'',titles:[...dom.querySelectorAll('[title]:not([title=""])')].filter(visible).map(rec),
    controls:[...dom.querySelectorAll('button,a[href],summary,select,input[type=checkbox],[role=button],[role=radio],[role=checkbox]')].filter(visible).map(rec)};
  });row('inventory',{place,...snapshot});return snapshot;
 }
 const conf=()=>p.evaluate(()=>({day:Game.state.day,gold:Game.state.gold,rep:Game.state.rep,q:Game.state.missions.map(m=>m.contract.id),tab:document.querySelector('#tabs .active,.tab.active')?.dataset.tab||null,
    modal:document.querySelector('#modal:not(.hidden) .modal-body')?.innerText||'',text:(document.body?.innerText||'').replace(/\s+/g,' '),
    tipBoxes:[...document.querySelectorAll('.tap-tip')].map(e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom,innerWidth,innerHeight];}),
    tips:[...document.querySelectorAll('[role=tooltip],[popover]:popover-open,.tooltip,.popover')].filter(e=>e.getClientRects().length).map(e=>e.innerText),
    selection:String(getSelection()),hover:[...document.querySelectorAll('[title]:hover')].map(e=>e.title).filter(Boolean).slice(-3),events:q77events.slice(-8)}));
 async function position(l){
  await l.evaluate(e=>e.scrollIntoView({behavior:'instant',block:'center',inline:'nearest'}));
  const b=await l.boundingBox();if(!b)throw Error('No box');
  const x=Math.floor(b.x+b.width/2),y=Math.min((mobile?844:900)-3,Math.floor(b.y+b.height/2));
  return {x,y};
 }
 async function hold(l){
  const {x,y}=await position(l);
  if(x<0||x>=w||y<0)return {skipped:'outside viewport'};
  const hits=await l.evaluate((e,[x,y])=>{const h=document.elementFromPoint(x,y);return h&&(e===h||e.contains(h));},[x,y]);
  if(!hits)return {skipped:'different element at physical touch point'};
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,radiusX:3,radiusY:3,id:1}]});
  await wait(830);const held=await conf();
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await wait(190);return {held,end:await conf()};
 }
 const slim=(s,txt)=>({day:s.day,gold:s.gold,tab:s.tab,q:s.q,visibleTitle:!!txt&&s.text.includes(clean(txt)),
    customTips:s.tips,tipBoxes:s.tipBoxes,selected:s.selection,hover:s.hover,modal:clean(s.modal).slice(0,155),events:s.events});
 async function probe(name,l,{holdOK=true,shot=false}={}){
  l=l.first();
  if(!await l.count()||!await l.isVisible()){row('probes',{name,unavailable:true});return null;}
  const txt=await l.getAttribute('title')||'';
  const text=clean(await l.innerText());const b=await l.boundingBox();
  const inherited=await l.evaluate(e=>e.parentElement?.closest('button,[role=button],summary')?.outerHTML.slice(0,190)||null);
  await p.evaluate(()=>q77events.length=0);
  const before=await conf();
  try{
   if(await l.isEnabled()){
    if(mobile)await uiClick(l);
    else await l.hover({timeout:6000});
   }
   await wait(mobile?220:840);
   const action=await conf();
   if(shot)await shoot('probe-'+name);
   if(!before.modal&&action.modal)await dismiss();
   const outside = async () => {
     if(!(await conf()).tips.length) return null;
     const point=await p.evaluate(() => {
      const scope=document.querySelector('#modal:not(.hidden) .modal-body')||document.body;
      for(let y=24;y<innerHeight-15;y+=20) for(let x=12;x<innerWidth-10;x+=21) {
       const e=document.elementFromPoint(x,y);
       if(e && scope.contains(e) && !e.closest('.tap-tip,[title],button,a,input,summary,[role=button],[onclick],.mer-row,.prospect-head,.card,[data-fkey]'))return [x,y];
      }
      return null;
     });
     if(!point)return null;
     if(mobile) await p.touchscreen.tap(...point);else await p.mouse.click(...point);
     return (await conf()).tips.length===0;
   };
   const closedTap=await outside();
   let long=null,closedHold=null;
   if(mobile&&holdOK&&await l.count()&&await l.isVisible()){
    await p.evaluate(()=>q77events.length=0);
    const hit=await hold(l);
    long=hit.skipped?hit:{during:slim(hit.held,txt),after:slim(hit.end,txt)};
    closedHold=await outside(); if(!before.modal&&hit.end?.modal)await dismiss();
   }
   row('probes',{name,text,title:txt,bounds:b,inherited,before:slim(before,txt),action:slim(action,txt),closedTap,long,closedHold});
   return action;
  }catch(e){row('probe-harness-errors',{name,error:String(e)});return null;}
 }
 async function tryRoute(name,fn){if(process.env.Q77_ONLY&&name!==process.env.Q77_ONLY)return;try{await fn();}catch(e){row('route-errors',{name,error:String(e)});}}
 async function dismiss(){
  for(let n=0;n<70&&await modal.isVisible();n++){
   const pick=body.getByRole('button',{name:/^(?:확인|닫기|다음 ▶|계속하기|나중에 정하기|취소|결과 보기 ▶▶|이 전투 건너뛰기 ▶▶)$/}).last();
   if(await pick.isVisible()){await uiClick(pick);continue;}
   const e=body.locator('.modal-actions .btn.primary').last();
   if(await e.isVisible()&&await e.isEnabled()){await uiClick(e);continue;}
   break;
  }
 }
 const before=await p.evaluate(()=>({day:Game.state.day,gold:Game.state.gold,n:Game.state.mercs.length}));
 assert.equal(before.day,sv.day);row('start',before);
 await dismiss();
 await inspect('hud');
 await tryRoute('hud-probes',async()=>{
   await probe('hud-rank',p.locator('#rank-note,[id*=rank][title]').filter({hasText:/등급/}));
   await probe('hud-ticker',p.locator('.hud-ticker-wrap [title]'));
   await probe('hud-pay',p.locator('.hud-stat').filter({hasText:'정산 예정'}).locator('[title]'),{holdOK:false});
   await probe('hud-grace',p.locator('[title*="유예 주간"]'),{holdOK:true});
 });
 await tryRoute('companies',async()=>{
   await go('companies');await inspect('companies');
   await probe('fatigue',p.locator('.cond[title^="피로"]'));
   await probe('morale',p.locator('.cond[title^="의욕"]'));
   await probe('lead',p.locator('.lead-line[title]'));
   const sel=await p.evaluate(()=>{
    const g=Game,m=g.state.mercs.find(x=>!g.isCaptain(x)&&g.traitsOf(x).length&&x.status!=='quest')||g.state.mercs.find(x=>!g.isCaptain(x)&&g.traitsOf(x).length)||g.state.mercs[0];return m.id;
   });
   const m=p.locator(`[data-fkey="merc-${sel}"]`);
   await uiClick(m);await inspect('member-detail');
   await probe('trained-trait',body.locator('.trait[title]'),{shot:mobile});
   await probe('trait-growth',body.locator('.apt[title]'));
   await probe('condition-multiplier',body.locator('[title^="컨디션 ="]'));
   await probe('equipped-slot',body.locator('.slot[title]:not([title$="없음"])'));
   const ep=named('장비',body);
   if(await ep.isVisible()){await uiClick(ep);await inspect('equipment');await probe('equipped-refine',body.locator('.item-name[title]'));}
   await dismiss();
   await go('companies');
   const cap=await p.evaluate(()=>Game.ownCompanies().map(x=>Game.captainOf(x)).find(x=>x)?.id);
   if(cap!=null){await uiClick(p.locator(`[data-fkey="merc-${cap}"]`));await inspect('captain-skills');await probe('ultimate',body.locator('.skill.ult[title]'),{shot:mobile});await probe('passive',body.locator('.skill.passive[title]'));await dismiss();}
 });
 await tryRoute('recruit',async()=>{
   await go('recruit');await inspect('recruit-closed');
   const pcard=p.locator('.card.prospect:not(.staff-card)').first();
   if(await pcard.isVisible()){
    const head=pcard.locator('.prospect-head');
    const visibleTrait=pcard.locator('.trait[title]:not(.trait-hidden)');
    await probe('prospect-trait',visibleTrait,{holdOK:false,shot:mobile});
    if(await head.getAttribute('aria-expanded')!=='true')await uiClick(head);
    await inspect('recruit-prospect-open');
    await probe('prospect-deadline',pcard.locator('[title*="까지 영입"]'));
    await probe('prospect-wage',pcard.locator('[title*="주급"]'));
    if(await head.getAttribute('aria-expanded')==='true')await uiClick(head);
    await probe('prospect-hidden',pcard.locator('.trait-hidden[title]'),{holdOK:true});
   }
   const special=p.locator('#panel .merc-card .trait[title]').first();
   await probe('recruit-special-trait',special,{shot:mobile&&!sv.scoutRule});
   await probe('staff-grade',p.locator('.staff-card [title*="등급"]'));
   await probe('staff-wage-order',p.locator('.staff-card [title*="정산"]'),{shot:mobile&&!!sv.scoutRule});
   const fold=p.locator('[data-fkey=cap-fold]');
   if(await fold.count()&&!await fold.evaluate(e=>e.parentElement.open))await uiClick(fold);
   await inspect('recruit-captains-open');
   await probe('recruit-captain-grade',p.locator('.cap-diff-tag[title]'));
 });
 await tryRoute('facilities',async()=>{await go('facilities');await inspect('facilities');});
 await tryRoute('shop',async()=>{await go('shop');await inspect('shop');await probe('shop-item-refine',p.locator('.item-name[title]'));});
 await tryRoute('factions',async()=>{
   await go('factions');await inspect('factions');
   await probe('factions-end-threshold',p.locator('[title*="제패 결말"]'),{shot:mobile});
   await probe('factions-great-seal',p.locator('[title*="큰 봉인 채비:"]'));
   await probe('factions-standing-weight',p.locator('[title*="높은 평판일수록"]'));
   await probe('factions-relation',p.locator('[title^="관계 "]'));
 });
 await tryRoute('map',async()=>{
  await go('map');const canvas=p.locator('canvas.world-map');
  await inspect('map-overview');
  const coords=await p.evaluate(()=>{
   const c=document.querySelector('canvas.world-map'), home=homeProvince();
   const found=Object.entries(PROVINCES).find(([k,p])=>k!==home&&!p.island&&p.landmarks?.length&&p.pos[0]/c.width>0.24&&p.pos[0]/c.width<0.76&&p.pos[1]/c.height>0.24&&p.pos[1]/c.height<0.76);
   const [k,p]=found||[home,PROVINCES[home]];
   return [p.name,p.pos[0]/c.width,p.pos[1]/c.height,k];
  });
  await canvas.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
  const b=await canvas.boundingBox(),x=b.x+b.width*coords[1],y=b.y+b.height*coords[2];
  const sel=()=>p.locator('#map-region').inputValue();
  const originKey=await sel(), title0=await canvas.getAttribute('title');
  if(mobile)await p.touchscreen.tap(x,y);else await p.mouse.move(x,y);
  await wait(mobile?350:875);
  const v=await conf(), report={province:coords[0],expected:coords[3],originKey,selected:await sel(),titleBefore:title0,titleAfter:await canvas.getAttribute('title'),dom:slim(v,''),coords:[Math.round(x),Math.round(y)],hit:await p.evaluate(([x,y])=>document.elementFromPoint(x,y)?.className,[x,y])};
  if(!mobile)await p.mouse.click(x,y);
  report.selectedAfterClick=await sel();
  await inspect('map-selected');row('map',report);if(mobile)await shoot('map-after-tap');
 });
 await tryRoute('contracts-result',async()=>{
  await go('contracts');await inspect('contracts');
  const bt=p.locator('[data-fkey^=dispatch-]:enabled').first();
  if(await bt.isVisible()){
   await uiClick(bt);await inspect('dispatch');
   await probe('dispatch-member',body.locator('[data-fkey^=m-][title]'),{holdOK:false});
   await dismiss();
  }
  // Advance by real buttons in this isolated fork to show the next actual return.
  for(let n=0;n<6;n++){
   if(!await modal.isVisible())await uiClick(p.locator('#next-day'));
   for(let j=0;j<50&&await modal.isVisible();j++){
    const battle=body.locator('.battle-stage');
    if(await battle.count()){
     await inspect('battle');
     await probe('symbol-status',body.locator('.battle-stage [title],.battle [title]').first(),{holdOK:false});
     const skip=named(/^(?:결과 보기|이 전투 건너뛰기) ▶▶$/,body);
     if(await skip.isVisible()){await uiClick(skip);continue;}
    }
    if(await body.locator('.report-members').count()){
     await inspect('result');
     await probe('result-damage-taken',body.locator('.contrib[title]'),{shot:mobile});
     await probe('result-mvp',body.locator('.contrib b[title]'));
     await probe('result-catchup',body.locator('[title*="길드 기대 레벨"]'));
     return;
    }
    const c=body.getByRole('button',{name:/^(확인|다음 ▶|닫기|계속하기|나중에 정하기)$/}).last();if(!await c.isVisible())break;await uiClick(c);
   }
  }
  row('route-errors',{name:'contracts-result',error:'No result from D20 fork'});
 });
 await dismiss();
 await tryRoute('extra-tabs',async()=>{for(const t of ['history','log']){await go(t);await inspect(t);}await uiClick(p.locator('#menu-btn'));await inspect('menu');});
 await ctx.close();console.log(out,'OK');
 }finally{await browser.close();}
})().catch(e=>{row('fatal',{error:String(e),stack:e.stack});console.error(e);process.exitCode=1;});
