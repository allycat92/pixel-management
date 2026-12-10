'use strict';
// npm i playwright; test build served from loopback. Usage: node q72_browser.cjs 390 0 1
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const width=Number(process.argv[2]||390),shard=Number(process.argv[3]||0),totalShards=Number(process.argv[4]||1);
const base=process.env.Q72_BASE||'http://127.0.0.1:8738';
const fixtureDir=process.env.Q72_FIXTURES||'fixtures',outDir=process.env.Q72_OUTPUT||'out',shotDir=process.env.Q72_SHOTS||'shots';
const SAVE='pixel-guild-save-v4';
const ids=JSON.parse(fs.readFileSync(path.join(fixtureDir,'index.json'))).filter(x=>!process.env.Q72_FILTER||new RegExp(process.env.Q72_FILTER).test(x.id)).filter((x,i)=>i%totalShards===shard);
const sample=new Set(['conquest-crown-ally','conquest-crown-neutral','liberation-crown-guild','liberation-crown-other','hegemony-crown-share','hegemony-crown-home','salvation-crown-ally-demons','salvation-crown-neutral-demons-scout','salvation-crown-hostile-demons','darkness-crown-demons-scout','rankS-crown','bankrupt-crown','empty-crown']);
const actualReplay=new Set(['conquest-crown-ally','liberation-crown-guild','salvation-crown-neutral-demons-scout','darkness-crown-demons-scout']);
const record=x=>fs.appendFileSync(path.join(outDir,`browser-${width}-${shard}.jsonl`),JSON.stringify(x)+'\n');
const turnRng=(seed)=>{document.querySelector('#next-day').addEventListener('click',()=>{let a=seed;Math.random=()=>{a|=0;a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};},{capture:true,once:true});};

async function check(b,m){
 if(m.result)m={...m,expected:'ending'};
 const {before,after}=JSON.parse(fs.readFileSync(path.join(fixtureDir,m.id+'.json')));
 before.settings.battle=actualReplay.has(m.id);
 const ctx=await b.newContext({viewport:{width,height:width===390?844:900},isMobile:width===390,hasTouch:width===390,
  storageState:{cookies:[],origins:[{origin:base,localStorage:[{name:SAVE,value:JSON.stringify(before)}]}]}});
 const p=await ctx.newPage();p.setDefaultTimeout(10000);
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 const nav=()=>p.goto(base+'/'+(m.scout?'?scout=1':''),{waitUntil:'domcontentloaded'});
 const modal=p.locator('#modal:not(.hidden)'),body=modal.locator('.modal-body');
 const click=loc=>width===390?loc.tap({timeout:15000}):loc.click({noWaitAfter:true,timeout:15000});
 const state=()=>p.evaluate(k=>{
  const s=Game.state,sv=JSON.parse(localStorage.getItem(k)||'null')||{};
  const item=s.reportSlot?.item;
  const kinds=r=>r.special||r.quest?.title||'unknown';
  return {day:s.day,name:s.guildName,over:s.over||null,ending:s.ending||null,
   endings:s.endings||[],log:s.log.filter(x=>x.day===s.day),scout:!!s.scoutRule,
   special:item?.special||null,stage:s.reportSlot?.stage||null,slot:item||null,
   pending:s.pendingReports.map(kinds),saved:{day:sv.day,over:sv.over||null,endings:sv.endings||[],special:sv.reportSlot?.item?.special||null}};
 },SAVE);
 const show=()=>body.evaluate(el=>{
  const b=el.getBoundingClientRect(),root=document.documentElement,report=el.querySelector('.report');
  let image=[...el.querySelectorAll('img.event-art')].map(x=>({src:new URL(x.currentSrc||x.src).pathname.slice(1),w:x.naturalWidth,h:x.naturalHeight,shown:!!x.getClientRects().length}));
  const loc=el.querySelector('.modal-actions button')?.getBoundingClientRect();
  return {title:el.querySelector('.ending-title')?.textContent||null,banner:el.querySelector('.report-banner')?.textContent||null,
    text:el.innerText,paras:[...report?.querySelectorAll(':scope > p')||[]].map(x=>x.textContent),image,
    verticalScroll:el.scrollHeight>el.clientHeight+2,horizontal:el.scrollWidth>el.clientWidth+2||root.scrollWidth>innerWidth,
    textOverflow:[...report?.querySelectorAll('p,h3,.report-banner,button')||[]].filter(x=>x.scrollWidth>x.clientWidth+2).map(x=>x.textContent),
    action:[...el.querySelectorAll('.modal-actions button')].map(x=>x.textContent),buttonInViewport:loc?loc.bottom<=Math.min(b.bottom,innerHeight)&&loc.top>=b.top:null,
    nextDisabled:document.querySelector('#next-day').disabled,sticky:!!document.querySelector('#modal').dataset.sticky,focus:document.activeElement?.textContent?.trim().slice(0,80)};
 });
 const shot=async (tail='')=>{
  if(width!==390&&!sample.has(m.id))return;
  if(width===390&&!tail) await body.evaluate(e=>e.scrollTop=0);
  await p.screenshot({path:path.join(shotDir,`${m.id}-${width}${tail}.jpg`),type:'jpeg',quality:width===390?48:62,timeout:18000});
 };
 try{
  await nav();
  await p.waitForFunction(()=>typeof Game!=='undefined'&&Game.state?.captains&&document.querySelector('#day')?.innerText,{timeout:15000});
  const origin=await state();assert.equal(origin.day,before.day);assert.equal(origin.scout,m.scout);assert.equal(origin.over,null);
  await p.evaluate(turnRng,m.tickSeed);
  await click(p.locator('#next-day'));
  await p.waitForFunction(day=>Game.state.day===day,m.day);
  const seq=[],replay=[],folds=new Set();
  let screen,lastKey=null;
  for(let i=0;i<180;i++){
   await modal.waitFor({state:'visible'});
   const st=await state();
   const item=st.slot;
   assert(item,`no report slot at ${i}`);
   if(st.stage==='battle'){
    const go=body.getByRole('button',{name:/^(?:결과 보기|이 전투 건너뛰기) ▶▶$/});
    if(await go.count()){
     replay.push((await body.innerText()).split('\n').slice(0,3));
     await click(go);continue;
    }
    const gather=body.getByRole('button',{name:/토벌전|계속하기/}).first();
    if(await gather.count()){replay.push(['집결',...(await body.innerText()).split('\n').slice(0,2)]);await click(gather);continue;}
    // Report can already be present if old animation was skipped.
    await p.waitForTimeout(100);continue;
   }
   const fingerprint=JSON.stringify([st.pending.length,item.special,item.title,item.quest?.id]);
   if(fingerprint!==lastKey){seq.push({kind:item.special||'result',title:item.title||item.quest?.title||'',screen:(await body.innerText()).split('\n')[0]});lastKey=fingerprint;}
   if(item.special===m.expected){screen=st;break;}
   for(const x of await body.locator('.cap-post:not([hidden]) .cap-post-head b').allTextContents())folds.add(x);
   const prim=body.getByRole('button',{name:/^(확인|계속하기|닫기|나중에 정하기|토벌전 보기|다음 ▶)$/}).last();
   if(await prim.count()){await click(prim);continue;}
   const choose=body.locator('.choice-box button:enabled').first();
   if(await choose.count()){await click(choose);continue;}
   throw Error('Unknown intermediate report: '+(await body.innerText()).slice(0,250));
  }
  assert(screen,`no ending after ${JSON.stringify(seq)}`);
  let a=await show(), reloaded=null, escapeKept=null, restarted=null, continued=null, scrollBottom=null;
  if(m.art&&m.key!=='empty'){
   await p.waitForFunction(()=>[...document.querySelectorAll('#modal img.event-art')].some(x=>x.complete&&x.naturalWidth>0),null,{timeout:6000}).catch(()=>{});
   a=await show();
  }
  await shot();
  if(a.verticalScroll){
   await body.evaluate(e=>e.scrollTop=e.scrollHeight);
   scrollBottom=await show();
   if(sample.has(m.id)&&width===390&&m.id==='salvation-crown-neutral-demons-scout')await shot('-bottom');
  }
  if(m.result||m.key==='bankrupt'||m.key==='empty'){
   await p.keyboard.press('Escape');escapeKept=(await state()).special===m.expected&&await modal.isVisible();
   const preReload=(await state()).saved;
   await p.reload({waitUntil:'domcontentloaded'});
   await modal.waitFor({state:'visible',timeout:18000});
   const sr=await state(),s2=await show();
   reloaded={saved:preReload,day:sr.day,over:sr.over,ending:sr.ending,endings:sr.endings,
    special:sr.special,title:s2.title,banner:s2.banner,pending:sr.pending};
   if(sample.has(m.id)){
    await click(body.getByRole('button',{name:'새 게임',exact:true}));
    await body.getByRole('button',{name:/시작한다/}).first().waitFor({state:'visible',timeout:15000});
    const ns=await state();restarted={day:ns.day,over:ns.over,endings:ns.endings,scout:ns.scout,special:ns.special};
   }
  }else{
   await click(body.getByRole('button',{name:'계속하기',exact:true}));
   let now=await state();const seen=[];
   for(let i=0;i<180&&now.slot;i++){
    seen.push(now.slot.special||now.slot.quest?.title);
    const button=body.getByRole('button',{name:/^(확인|계속하기|닫기|나중에 정하기|다음 ▶)$/}).last();
    if(await button.count())await click(button);
    else {const choose=body.locator('.choice-box button:enabled').first();if(await choose.count())await click(choose);else break;}
    now=await state();
   }
   await p.reload({waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>Game.state?.captains&&document.querySelector('#day')?.innerText);
   const nt=await state(); continued={day:nt.day,over:nt.over,endings:nt.endings,slot:nt.special,seen,canNext:await p.locator('#next-day').isEnabled()};
  }
  const realOrder=seq.map(x=>x.kind==='result'?x.title:x.kind);
  const expectedOrder=after.pendingReports.filter(r=>!folds.has(r.title)).map(r=>r.special||r.quest?.title);
  const at=expectedOrder.indexOf('ending');if(at>=0&&at<expectedOrder.length-1)expectedOrder.push(...expectedOrder.splice(at,1));
  const wantsArt=m.key==='empty'?null:m.art;
  const findings=[];
  if(JSON.stringify(realOrder)!==JSON.stringify(m.key==='rankS'?expectedOrder.slice(0,realOrder.length):expectedOrder))findings.push('order');
  const actualNumber=screen.ending?.vars?.n, fixtureNumber=m.result?.vars?.n;
  const expectLine=l=>fixtureNumber!=null&&actualNumber!=null?l.replace(`영지 ${fixtureNumber}곳`,`영지 ${actualNumber}곳`):l;
  if(m.view&&(a.title!==`「${m.view.title}」`||a.banner!==m.view.banner||!m.view.lines.every(l=>a.paras.includes(expectLine(l)))||m.view.foot&&!a.paras.includes(m.view.foot)||screen.ending?.f!==m.result.f||screen.ending?.tier!==m.result.tier||screen.ending?.cause!==m.result.cause||screen.ending?.cal!==m.result.cal))findings.push('text');
  if(/\{\w+[:}]/.test(a.text))findings.push('unexpanded placeholder');
  if(wantsArt&&!a.image.some(im=>im.src===wantsArt&&im.w>0&&im.shown))findings.push('art');
  if(a.horizontal||a.textOverflow.length||scrollBottom?.buttonInViewport===false)findings.push('overflow');
  if(m.result&&(screen.ending?.key!==m.key||screen.endings.length!==1||screen.endings[0].key!==m.key||!screen.log.some(x=>x.text?.includes(`엔딩 「${m.view.title}」`))))findings.push('record');
  if(m.result&&(!escapeKept||a.action.join('|')!=='새 게임'||!a.nextDisabled))findings.push('terminal controls');
  if(reloaded&&(reloaded.special!==m.expected||reloaded.day!==m.day||reloaded.over!==screen.over||reloaded.title!==a.title||JSON.stringify(reloaded.endings)!==JSON.stringify(screen.endings)))findings.push('reload');
  if(restarted&&(restarted.day!==1||restarted.over!==null||restarted.endings.length||restarted.scout!==m.scout))findings.push('restart');
  if(continued&&(continued.over||continued.slot||!continued.canNext))findings.push('continue');
  if(errors.length)findings.push('page errors');
  record({id:m.id,width,realOrder,expectedOrder,replay,folds:[...folds],seq,screen:{day:screen.day,ending:screen.ending,endings:screen.endings,log:screen.log,pending:screen.pending,over:screen.over},a,reloaded,escapeKept,restarted,continued,scrollBottom,findings,errors});
  console.log(m.id,width,findings.join(',')||'PASS');
 }catch(e){record({id:m.id,width,error:String(e),stack:e.stack,errors,state:await state().catch(()=>null),text:await body.innerText({timeout:1500}).catch(()=>null)});console.error(m.id,width,String(e));}
 finally{await ctx.close();}
}
(async()=>{
 fs.mkdirSync(outDir,{recursive:true});fs.mkdirSync(shotDir,{recursive:true});
 const b=await chromium.launch({headless:true,executablePath:process.env.Q72_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
 try{for(const m of ids)await check(b,m);}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
