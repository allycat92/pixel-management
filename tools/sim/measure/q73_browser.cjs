'use strict';
// Start standard test build at http://127.0.0.1:8747, then node q73_browser.cjs 390.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const w=+(process.argv[2]||1280),base=process.env.Q73_BASE||'http://127.0.0.1:8747';
const dir=process.env.Q73_FIXTURES||'fixtures',out=process.env.Q73_OUTPUT||'out',shot=process.env.Q73_SHOTS||'shots';
const SAVE='pixel-guild-save-v4';
fs.mkdirSync(out,{recursive:true});fs.mkdirSync(shot,{recursive:true});
const cases=[['fifo'],['rival','swap'],['rival','accept'],['rival','card'],['fallen-faction'],['basic'],['legacy'],['simultaneous']];
const record=x=>fs.appendFileSync(path.join(out,`browser-${w}.jsonl`),JSON.stringify(x)+'\n');
const eq=(a,b,m)=>assert.deepEqual(a,b,m);
const has=(s,re)=>assert.match(s,re);
async function check(b,id,choice){
 const label=id+(choice?'-'+choice:''),{meta,save}=JSON.parse(fs.readFileSync(path.join(dir,id+'.json')));
 const cx=await b.newContext({viewport:{width:w,height:w===390?844:900},isMobile:w===390,hasTouch:w===390,
  storageState:{cookies:[],origins:[{origin:base,localStorage:[{name:SAVE,value:JSON.stringify(save)}]}]}});
 const p=await cx.newPage();p.setDefaultTimeout(9500);const pageErrors=[],checks=[],trace=[];
 p.on('pageerror',e=>pageErrors.push(String(e)));
 const modal=p.locator('#modal:not(.hidden)'),body=modal.locator('.modal-body');
 const btn=(n,scope=p)=>scope.getByRole('button',{name:n,exact:typeof n==='string'}).first();
 const click=(l)=>w===390?l.tap():l.click({noWaitAfter:true});
 const tab=k=>click(p.locator(`[data-tab=${k}]`));
 const wait=()=>p.waitForFunction(()=>typeof Game!=='undefined'&&Game.state?.captains&&document.querySelector('#day')?.innerText);
 const reload=async()=>{await p.reload({waitUntil:'domcontentloaded'});await wait();};
 const state=()=>p.evaluate(keys=>{
  const s=Game.state;
  const rs=[...(s.reportSlot?.item?[s.reportSlot.item]:[]),...s.pendingReports];
  return {day:s.day,q:Game.capQueue(),p:Game.capPursuing(),next:s.capNext??null,free:s.capFreeDay??null,scout:!!s.scoutRule,mode:Game.capTrialOn(),
    cs:Object.fromEntries(keys.map(k=>[k,s.captains[k]])),texts:Object.fromEntries(keys.map(k=>[k,Game.capWaitText(k)])),
    log:s.log.filter(r=>s.day-r.day<8).map(r=>[r.day,r.text]),reports:rs.map(r=>({title:r.title||r.quest?.title||'',captain:r.captain||null,special:r.special||null,fork:r.fork||null,outcome:r.outcome||null})),
    missions:s.missions.map(x=>[x.contract.title,x.returnDay])};
 },meta.keys);
 const take=async name=>{
  if(w===1280&&!['fifo','rival-swap','legacy'].includes(label))return;
  await p.screenshot({path:path.join(shot,`${label}-${w}-${name}.jpg`),type:'jpeg',quality:65,timeout:10000});
 };
 const step=async(n)=>{const st=await state();trace.push({n,...st});return st;};
 const next=async()=>{
  const d=(await state()).day;
  await click(p.locator('#next-day'));
  await p.waitForFunction(x=>Game.state.day===x,d+1);
  return step('next');
 };
 async function talk({untilFork=false}={}){
  for(let i=0;i<180&&await modal.isVisible();i++){
   const t=await body.innerText();
   if(untilFork&&/영입 시험 갈림길/.test(t)){
    const choose=btn(/의 시험 받기/,body);
    if(await choose.isVisible())return t;
   }
   const c=btn(/^(확인|계속하기|닫기|나중에 정하기|다음 ▶|선택하기)$/,body);
   if(await c.count()){await click(c);continue;}
   const pick=body.locator('.choice-box button:enabled').first();
   if(await pick.count()){await click(pick);continue;}
   throw Error('unexpected dialog '+t.slice(0,400));
  }
  if(untilFork)throw Error('fork not reached');
  if(await modal.isVisible())throw Error('dialog loop');
 }
 const capCard=k=>p.locator(`[data-cap="${k}"]`).first();
 const showCaps=async()=>{
  await tab('recruit');
  const sum=p.locator('[data-fkey=cap-fold]');
  if(await sum.count()){
   await sum.evaluate(x=>x.scrollIntoView({block:'center'}));
   for(let i=0;i<4;i++){
    if(await p.locator('.cap-fold[open] .cap-card').count())break;
    if(!(await sum.evaluate(x=>x.parentElement.open)))await sum.press('Enter');
    await p.waitForTimeout(100);
   }
  }
  await p.locator('.cap-card').first().waitFor({state:'visible'});
 };
 const card=async(k,n)=>{
  const l=capCard(k);
  for(let tries=0;;tries++) {
   try{await l.waitFor({state:'visible'});await l.evaluate(x=>{const top=Math.max(18,(document.querySelector('.topbar')?.getBoundingClientRect().bottom||0)+12);window.scrollBy(0,x.getBoundingClientRect().top-top);});break;}
   catch(e){if(tries===7)throw e;await p.waitForTimeout(70);}
  }
  const a=await l.evaluate(x=>({text:x.innerText,overflow:[...x.querySelectorAll('.cap-status,.challenge-name,.challenge > div,.card-title')].filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>e.innerText),pageWidth:document.documentElement.scrollWidth,viewport:innerWidth}));
  checks.push({what:'card',k,...a});
  if(n)await take(n);return a;
 };
 const help=async(sc=true)=>{
  await click(p.locator('#menu-btn'));
  const h=body.locator('.help');
  const t=await h.innerText();
  if(sc)has(t,/한 번에 한 대장만/);
  checks.push({what:'help',mentionsOne:/한 번에 한 대장만/.test(t),mentionsFreeze:/기한.{0,6}멈/.test(t),text:t.split('\n').filter(s=>/한 번에 한 대장만/.test(s))});
  await click(btn('닫기',body));
 };
 const dispatch=async()=>{
  await tab('contracts');
  const x=p.locator('.quest-card').filter({hasText:meta.contract}).first();await click(btn('출격 준비',x));
  const radio=body.locator('[data-fkey^=co-]:not([aria-disabled=true])').first();
  await click(radio);const t=await body.innerText();checks.push({what:'dispatch',text:t});
  await click(btn('출격!',body));
  const st=await step('dispatch');
  assert(st.missions.some(x=>x[0]===meta.contract));
  return st;
 };
 try{
  await p.addInitScript(seed=>{let a=seed;Math.random=()=>{a|=0;a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};},meta.seed);
  await p.goto(base+'/'+(meta.scout?'?scout=1':''),{waitUntil:'domcontentloaded'});await wait();
  const init=await step('load');eq(init.scout,meta.scout);
  if(id==='fifo'){
   const a=await next();eq(a.q,['bard','windhunter']);eq(a.p,['beastmaster']);eq(a.cs.windhunter.wait,50);
   eq(a.reports.filter(r=>r.captain==='windhunter').length,0);
   eq(a.log.filter(([d,t])=>d===50&&/질풍 같은 성장.*나린/.test(t)).length,1);
   await talk();
   await tab('recruit');
   const h=p.locator('[data-fkey=cap-fold]');has(await h.innerText(),/대기 2명/);checks.push({what:'fold',text:await h.innerText()});
   await h.evaluate(x=>{const y=(document.querySelector('.topbar')?.getBoundingClientRect().bottom||0)+15;window.scrollBy(0,x.getBoundingClientRect().top-y);});await take('fold');
   await showCaps();has((await card('windhunter','deadline')).text,/50일차에 달성 — 기한 멈춤/);
   has((await card('bard')).text,/오르가의 영입이 끝나면 찾아옵니다/);
   await help();
   await reload();let st=await step('queue-reload');eq(st.q,a.q);eq(st.cs.windhunter.wait,50);
   const b=await next();eq(b.q,a.q);eq(b.cs.windhunter.wait,50);await talk();await showCaps();
   has((await card('windhunter')).text,/50일차에 달성 — 기한 멈춤/);
   const ph=p.locator('.cap-fold-note, .cap-fold .panel-head').first();
   const content=await p.locator('.cap-fold').innerText();has(content,/한 번에 한 대장만/);
   const sent=await dispatch(),ret=sent.missions.find(x=>x[0]===meta.contract)[1];
   let end;while((await state()).day<ret){end=await next();if(end.day<ret)await talk();}
   eq(end.cs.beastmaster.status,'joined');eq(end.free,ret);eq(end.q,a.q);eq(end.p,[]);
   eq(end.reports.filter(r=>r.captain&&!/^영입 과제 —/.test(r.title)).length,1);
   await talk();
   const after=await next();eq(after.p,['bard']);eq(after.q,['windhunter']);eq(after.cs.bard.pAt,ret+1);
   eq(after.reports.filter(r=>r.captain&&!/^영입 과제 —/.test(r.title)).map(r=>r.captain),['bard']);
   await talk();await tab('log');
   has(await p.locator('#panel').innerText(),/리코가 길드를 찾아와|리코가 길드를 찾아왔/);
  }else if(id==='rival'){
   await showCaps();has((await card('titan',choice==='swap'?'rival-wait':null)).text,/맞수 엘리노어가 마지막 시험을 통과하면 갈림길/);
   const sent=await dispatch(),ret=sent.missions.find(x=>x[0]===meta.contract)[1];
   let at;while((await state()).day<ret){at=await next();if(at.day<ret)await talk();}
   eq(at.cs.saintknight.hold,ret);eq(at.q,['pilgrim','titan']);eq(at.reports.filter(r=>r.fork).length,1);
   const prompt=await talk({untilFork:true});checks.push({what:'fork',text:prompt});
   if(choice==='card'){
    await click(btn('나중에 정하기',body));await talk();await showCaps();
    const l=capCard('saintknight');await l.scrollIntoViewIfNeeded();
    await click(btn(/보내고 우르그의 시험 받기/,l));
    checks.push({what:'card-confirm',text:await body.innerText()});
    await click(btn('확인',body));
   }else{
    await body.locator('.dialog-text').filter({hasText:'누가 떠나는지 확인하세요.'}).waitFor({state:'visible'});await take('fork');
    const opt=btn(choice==='accept'?/엘리노어 맞이하기/:/보내고 우르그의 시험 받기/,body);
    const saved=await state();await click(opt);
    const armed=await step('armed');eq(armed.cs,saved.cs);eq(armed.q,saved.q);
    has(await opt.innerText(),/한 번 더 누르면 확정/);await take('armed');await click(opt);
   }
   const change=await step('chosen');
   if(choice==='accept'){
    eq(change.cs.saintknight.status,'joined');eq(change.cs.titan.status,'lost');
    assert(!change.q.includes('titan'));has(change.log.map(x=>x[1]).join('\n'),/동시 영입 불가.*엘리노어 합류함/);
    await talk();const nn=await next();eq(nn.p,['pilgrim']);await talk();
   }else{
    eq(change.cs.saintknight.status,'lost');eq(change.cs.titan.status,'challenge');eq(change.next,'titan');eq(change.q,['titan','pilgrim']);
    await talk();await reload();const restored=await step('priority-reload');eq(restored.q,change.q);eq(restored.next,'titan');eq(restored.free,ret);
    const nn=await next();eq(nn.p,['titan']);eq(nn.q,['pilgrim']);eq(nn.cs.titan.pAt,ret+1);
    await talk();
   }
   await showCaps();const ca=await card(choice==='accept'?'titan':'saintknight','departed');has(ca.text,/떠남/);
  }else if(id==='fallen-faction'){
   eq(init.q,['inquisitorlord']);
   const st=await next();eq(st.q,[]);eq(st.cs.inquisitorlord.status,'lost');
   has(st.log.map(x=>x[1]).join('\n'),/발타자르의 영입 과제를 이룰 수 없게/);
   await talk();await showCaps();
   has((await card('inquisitorlord','gone')).text,/떠남.*교단|세력 멸망으로 영입 불가/);
  }else if(id==='basic'){
   assert(!init.mode);await help(false);
   await showCaps();has((await card('titan','rival')).text,/맞수 엘리노어가 합류하면 떠납니다/);
   const sent=await dispatch(),ret=sent.missions.find(x=>x[0]===meta.contract)[1];
   let end;while((await state()).day<ret){end=await next();if(end.day<ret)await talk();}
   eq(end.cs.saintknight.status,'joined');await talk();
   const after=await next();eq(after.cs.titan.status,'lost');eq(after.q,[]);await talk();
   await showCaps();has((await card('titan','departed')).text,/떠남.*동시 영입 불가/);
  }else if(id==='simultaneous'){
   eq(init.p,[]);eq(init.q,[]);
   const st=await next();eq(st.p,['shadowlord']);eq(st.q,['bard']);eq(st.cs.bard.wait,st.day);
   eq(st.reports.filter(r=>r.captain&&!/^영입 과제 —/.test(r.title)).map(r=>r.captain),['shadowlord']);
   await talk();await showCaps();has((await card('bard')).text,/대기 — 모로의 영입이 끝나면/);
  }else if(id==='legacy'){
   eq(init.p,['shadowlord','bard']);
   const st=await next();eq(st.p,['shadowlord','bard']);eq(st.q,['windhunter']);
   eq(st.reports.filter(r=>r.captain==='windhunter').length,0);await talk();
   await showCaps();has((await card('windhunter','queue')).text,/대기 — 진행 중인 대장의 영입이 모두 끝나면 찾아옵니다/);
   await reload();const rr=await step('legacy-reload');eq(rr.q,st.q);eq(rr.p,st.p);
   const sent=await dispatch(),ret=sent.missions.find(x=>x[0]===meta.contract)[1];
   let end;while((await state()).day<ret){end=await next();if(end.day<ret)await talk();}
   eq(end.cs.shadowlord.status,'joined');eq(end.p,['bard']);eq(end.q,['windhunter']);await talk();
   const later=await next();eq(later.p,['bard']);eq(later.q,['windhunter']);await talk();await showCaps();
   has((await card('windhunter','only-one-finished')).text,/대기 — 리코의 영입이 끝나면/);
  }
  const warnings=checks.filter(c=>c.what==='card'&&(c.overflow.length||c.pageWidth>c.viewport+2));
  record({label,w,checks,trace,warnings,pageErrors});console.log(label,w,warnings.length||pageErrors.length?'WARN':'PASS');
 }catch(e){
  record({label,w,checks,trace,pageErrors,error:String(e),stack:e.stack,state:await state().catch(()=>null),modal:await body.innerText({timeout:1000}).catch(()=>null)});
  console.error(label,w,e.stack);
 }finally{await cx.close();}
}
(async()=>{const b=await chromium.launch({headless:true,executablePath:process.env.Q73_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});try{for(const [id,c] of cases)if(!process.env.Q73_FILTER||new RegExp(process.env.Q73_FILTER).test(id+(c?'-'+c:'')))await check(b,id,c);}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
