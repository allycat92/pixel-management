#!/usr/bin/env node
'use strict';
// Start python3 tools/serve.py PORT separately. node script BASE OUT [play|fixtures|all] [basic-save scout-save].
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const [url='http://127.0.0.1:18116',dir0='/tmp/q116',mode='all',basicSave,scoutSave]=process.argv.slice(2),dir=path.resolve(dir0);
const key='pixel-guild-save-v4', modal='#modal .modal-body', $p='#panel';fs.mkdirSync(dir,{recursive:true});
const fmt=(e)=>String(e?.stack||e);
const profile=(w,h)=>({viewport:{width:w,height:h},hasTouch:w<=520,isMobile:w<=520,acceptDownloads:true});
const action=(p,w)=>l=>w<=520?l.tap():l.click();
async function open(b,w,h,scout,on,seed,raw){
 const ctx=await b.newContext(profile(w,h)),p=await ctx.newPage(),click=action(p,w),errors=[];
 p.setDefaultTimeout(6000);p.on('pageerror',e=>errors.push(fmt(e)));
 await p.addInitScript(({on,seed,scout})=>{window.MOR_KNOBS={ON:on};if(scout){window.UNIT_KNOBS={on:true};window.PACE_KNOBS={on:true};window.SCOUT_KNOBS={on:true};}let x=seed;Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);}, {on,seed,scout});
 await p.goto(url+'/index.html'+(!raw&&scout?'?scout=1':''),{waitUntil:'domcontentloaded'});
 if(raw){
   await p.evaluate(([key,r])=>{localStorage.setItem(key,r);localStorage.setItem('pixel-guild-bgm','{"on":false}');},[key,typeof raw==='string'?raw:JSON.stringify(raw)]);
   await p.goto(url+'/index.html'+(scout?'?scout=1':''),{waitUntil:'domcontentloaded'});
 }
 await p.waitForFunction(()=>typeof Game!=='undefined'&&Game.state&&document.querySelector('#day').innerText,{},{timeout:14000});
 return {ctx,p,click,errors,w,h,scout,on};
}
const tab=(o,k)=>o.click(o.p.locator('.tab[data-tab="'+k+'"]'));
const snap=o=>o.p.evaluate(()=>{const g=Game,s=g.state;return {day:s.day,gold:s.gold,mode:s.resolve,scout:s.scoutRule||0,pace:s.paceRule||0,mor:Stats.MOR.ON,over:s.over,rep:s.rep,rank:g.rank().name,stats:s.stats,
 pay:g.paydayForecast(),missions:s.missions.map(m=>[m.id,m.contract.title,m.returnDay]),staff:Object.keys(s.staff||{}),branch:Object.keys(s.branches||{}),log:s.log.slice(0,15).map(x=>x.text)};});
const write=(n,v)=>fs.writeFileSync(path.join(dir,n),typeof v==='string'?v:JSON.stringify(v,null,2));
async function measure(o,selector,limit=100){return o.p.locator(selector).evaluateAll((list,limit)=>list.slice(0,limit).filter(e=>e.getClientRects().length).map(e=>{
 const r=e.getBoundingClientRect(),cs=getComputedStyle(e);return {s:e.className,t:(e.innerText||e.title||e.ariaLabel||'').trim().slice(0,600),w:r.width,h:r.height,x:r.x,y:r.y,sch:e.scrollHeight,clh:e.clientHeight,scw:e.scrollWidth,clw:e.clientWidth,clamp:cs.webkitLineClamp,title:e.title||null};
 }),limit);}
async function shot(o,n){await o.p.screenshot({path:path.join(dir,n+'.jpg'),type:'jpeg',quality:76}).catch(()=>{});}
async function drain(o,trace,max=34){
 const {p,click}=o,M=p.locator(modal);let waited=false;
 for(let j=0;j<max;j++){
   if(!await M.isVisible()){if(waited)return;waited=true;await p.waitForTimeout(30);continue;}
   waited=false;
   const box=await M.evaluate(e=>{
    const root=Game.state,slot=root.reportSlot,item=slot?.item,sp=item?.battle?.spec;
    const specNames=sp&&typeof Battle.specNames==='function'?[...Battle.specNames(sp)]:null;
    return {day:root.day,text:e.innerText.slice(0,10000),title:item?.quest?.title||item?.title||item?.special||null,
      replay:slot?.stage, report:item?.quest?{id:item.quest.id,kind:item.quest.type,out:item.outcome,mor:item.battle?.mor||null,keys:item.battle?.mlog||[],mkey:item.battle?.mkey||[],specNames}:null,
      names:[...e.querySelectorAll('[title]')].filter(x=>x.classList.contains('battle-gname')||x.closest('.battle-hud,.battle-roster,.battle-list,.battle-group')).slice(0,40).map(x=>[x.textContent,x.title]),
      buttons:[...e.querySelectorAll('button')].filter(b=>b.getClientRects().length&&!b.disabled).map(b=>[b.innerText.trim(),b.className])};});
   if(box.title||box.report||/머리띠|정산|시작한다/.test(box.text))trace.modals.push(box);
   let name=['결과 보기 ▶▶','결과 보기','확인','다음 ▶','다음','계속하기','닫기','토벌전 ▶'].find(n=>box.buttons.some(b=>b[0]===n));
   if(!name)name=box.buttons.find(x=>/시작한다$/.test(x[0])&&/브리긴다/.test(x[0]))?.[0]||box.buttons.find(x=>/시작한다$/.test(x[0]))?.[0];
   if(!name)name=box.buttons.find(x=>/받아들이|맞이하기|포로|진행|좋다|이야기|부탁|돕는다|도와|수락|싸운다|선택/.test(x[0])&&x[0].length>=3)?.[0];
   if(!name)name=box.buttons.find(x=>x[0]&&!/^(새 게임|취소|아니오|뒤로|그림 보기|기호 보기|속도|다시 보기|일지|전부|기술|전환점|요약|닫기 전)/.test(x[0])&&!x[1].includes('tip-q'))?.[0];
   if(!name)throw Error('stuck modal: '+JSON.stringify(box).slice(0,2200));
   await click(M.getByRole('button',{name,exact:true}).first());
 }
 throw Error('too many reports');
}
async function candidates(o){
 await tab(o,'contracts');
 return o.p.evaluate(()=>{
  const g=Game,s=g.state;const good=[];
  for(const c of s.contracts){
   const btn=document.querySelector('[data-fkey="dispatch-'+c.id+'"]');if(!btn||btn.disabled||c.kings)continue;
   for(const co of g.ownCompanies()){
    if(co.missionId)continue;const ms=g.availableMembers(co).filter(m=>m.fatigue<80||c.story?.hero&&m.hero===c.story.hero);
    if(!ms.length||c.story&&!ms.some(m=>m.hero===c.story.hero))continue;
    const units=[{companyId:co.id,memberIds:ms.map(m=>m.id)}],sp=g.muster(c,units), est=g.forecast(sp),d=g.contractDays(c,units);
    if(est.band===0)continue;
    const score=est.band*18+Math.min(12,c.reward/Math.max(25,d*20))+Math.min(5,ms.length)+(c.story||c.capStory?5:0)-d*2;
    good.push({id:c.id,co:co.id,need:c.size,heads:ms.length,title:c.title,star:c.level,score,days:d,band:est.band});
   }
  }
  return good.sort((a,b)=>b.score-a.score);
 });
}
async function dispatch(o,c,trace){
 const {p,click}=o,M=p.locator(modal),b=p.locator('[data-fkey="dispatch-'+c.id+'"]');if(!await b.count()||!await b.isEnabled())return false;
 const card=await b.evaluate(x=>x.closest('.quest-card')?.innerText);await click(b);
 const r=M.locator('.pick[data-fkey="co-'+c.co+'"]');if(!await r.count()){await click(M.getByRole('button',{name:'취소',exact:true}));return false;}
 if(await r.getAttribute('aria-checked')!=='true')await click(r.locator('.grow').first());
 const yes=M.getByRole('button',{name:'출격!',exact:true});if(!await yes.isEnabled()){await click(M.getByRole('button',{name:'취소',exact:true}));return false;}
 const txt=await M.innerText();if(!trace.firstDispatch)trace.firstDispatch={card,txt,ui:await measure(o,M._selector?'.dispatch .tip-q,.dispatch .mchip':'.dispatch .tip-q,.dispatch .mchip',36)};
 await click(yes);trace.sent.push({day:await p.evaluate(()=>Game.state.day),...c,card,txt:txt.split('\n').filter(t=>/직접 보내는|지원군|권장|평균 Lv/.test(t)).slice(-8)});
 return true;
}
async function play(b,w,h,scout,on,seed){
 const o=await open(b,w,h,scout,on,seed),{p,ctx,click}=o,id=on?'morale':scout?'scout':'basic',limit=on?45:60;
 const trace={id,w,h,seed,errors:o.errors,modals:[],sent:[],days:[]};
 try{
   await p.evaluate(()=>{window.__q116=[]; const f=()=>{const a=document.querySelector('.battle-ticker');if(!a)return;const t=a.innerText;if(t&&window.__q116.at(-1)?.[1]!==t){window.__q116.push([Game.state.day,t]);if(window.__q116.length>1000)window.__q116.shift();}};new MutationObserver(f).observe(document.body,{subtree:true,childList:true,characterData:true});});
   await drain(o,trace);trace.start=await snap(o);if(trace.start.day!==1||trace.start.scout!==+scout||trace.start.mor!==on)throw Error('wrong start '+JSON.stringify(trace.start));
   for(let i=0;i<limit+4;i++){
    let st=await snap(o);if(st.over||st.day>=limit||(on&&trace.sent.length>=10&&trace.modals.filter(q=>q.report?.mor&&q.replay==='report').length>=10))break;
    await drain(o,trace);
    const c=await candidates(o);
    if(c.length&&(!on||trace.sent.length<10))await dispatch(o,c[0],trace).catch(e=>trace.dispatchError=fmt(e));
    await drain(o,trace);
    await p.waitForTimeout(w<=520?205:25);
    await click(p.locator('#next-day'));
    if(!await p.waitForFunction(d=>Game.state.day>d,st.day,{timeout:850}).then(()=>true,()=>false)){await p.waitForTimeout(300);await click(p.locator('#next-day'));}
    await p.waitForFunction(d=>Game.state.day>d,st.day,{timeout:10000});await drain(o,trace);
    st=await snap(o);trace.days.push(st);
    if(st.day===15||st.day===30||st.day===45||st.day===60)console.log(id,st.day,trace.sent.length,st.gold);
    if(st.day===30&&!trace.reload){const pre=await snap(o);await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof Game!=='undefined'&&Game.state);const post=await snap(o);trace.reload={pre,post};}
    if(st.day%10===0)write(id+'.partial.json',trace);
   }
   trace.finish=await snap(o);trace.ticker=await p.evaluate(()=>window.__q116||[]);
   const raw=await p.evaluate(k=>localStorage.getItem(k),key);write(id+'-finish.save',raw||'');
 }catch(e){trace.block=fmt(e);trace.finish=await snap(o).catch(()=>null);}
 finally{write(id+'.json',trace);console.log(id,'finish',trace.finish?.day,trace.sent.length,trace.errors.length,trace.block?.slice(0,250));await ctx.close()}
}
(async()=>{const opts={args:['--no-sandbox','--disable-dev-shm-usage']};if(process.env.CHROMIUM_EXECUTABLE)opts.executablePath=process.env.CHROMIUM_EXECUTABLE;const b=await chromium.launch(opts);
try{if(mode==='play'||mode==='all')await Promise.all([play(b,390,844,0,0,116013),play(b,1280,900,1,0,116002),play(b,390,844,0,1,116104)]);
if(mode==='basic')await play(b,390,844,0,0,116013);
if(mode==='scout')await play(b,1280,900,1,0,116002);
if(mode==='fixtures'||mode==='all')await fixtureMatrix(b);if(mode==='battle'||mode==='all')await narrowBattle(b);if(mode==='extended'||mode==='all')await extended(b);if(mode==='extra'||mode==='all')await extra(b);if(mode==='morale')await play(b,390,844,0,1,116104);
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
async function fixtureMatrix(b){
 if(!basicSave||!scoutSave)throw Error('fixtures require a pinned-version-compatible basic and scouting save path');
 const rb=fs.readFileSync(basicSave,'utf8'), rs=fs.readFileSync(scoutSave,'utf8');
 const run=async(w,h,scout)=>{
  const raw=scout?rs:rb,o=await open(b,w,h,scout,0,116009,raw),{p,click,ctx}=o;
  const V={w,h,scout,errors:o.errors,parts:{},fail:{}};
  const part=async(n,fn)=>{try{V.parts[n]=await fn();}catch(e){V.fail[n]=fmt(e);}};
  const reset=async(r=raw)=>p.evaluate(input=>{UI.closeModal();Battle.stop();const v=JSON.parse(input);v.pendingReports=[];v.reportSlot=null;Game.state=v;UI.setTab('companies');window.scrollTo(0,0);},r);
  try{
  await part('oldSave',async()=>{const d0=await snap(o);const digest=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).day,key);
      await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof Game!=='undefined'&&Game.state);
      return {before:d0,after:await snap(o),stored:digest};});
  await part('pay',async()=>{
    const cases={};
    for(const v of ['okay','short','ext','grace','debt']){
      await reset();const setup=await p.evaluate(v=>{
       const g=Game,s=g.state;s.day=105;s.over=null;s.graceUntil=v==='grace'?113:0;s.gold=100000;
       s.missions=[];s.companies.forEach(c=>c.missionId=null);s.mercs.forEach(m=>{m.status='idle';m.missionId=null;m.owed=0;});
       if(v!=='ext')s.companies=s.companies.filter(c=>c.own);else g.extCompanies().forEach(c=>{c.contractEnd=s.day+20;c.paysLeft=5;c.contractUntil=s.day+20;});
       const cap=s.mercs.find(m=>g.isCaptain(m));if(cap)cap.owed=1200;
       const F=g.paydayForecast(),t=F.need-F.capBack;
       if(v==='short'||v==='grace')s.gold=t-10;
       if(v==='ext')s.gold=0;
       if(v==='debt')s.gold=-934;
       UI.render();return {forecast:g.paydayForecast(),gold:s.gold,cap:cap?.name,ids:s.mercs.map(m=>m.id),day:s.day};
      },v);
      const box=p.locator('.hud-stat').filter({hasText:'정산 예정'}).first();const before=await box.innerText();
      const tip=box.locator('button.tip-q');if(await tip.count())await click(tip).catch(()=>{});const tips=await p.locator('.tap-tip').allTextContents();if(await tip.count()&&await tip.getAttribute('aria-expanded')==='true')await click(tip).catch(()=>{});
      const mm=await measure(o,'.hud-stat .hud-stat-sub,.hud-stat .tip-q,.topbar .top-actions,.topbar .day,#ready-pill');
      const act=await p.evaluate(({v,forecast})=>{
        const Gm=Game,s=Gm.state,a=[...s.mercs.map(m=>m.id)];if(v==='short')s.gold+=Math.max(0,forecast.need-forecast.capBack-s.gold);
        const covered=Gm.paydayForecast();s.day=106;Gm.weeklyPayday();UI.render();
        return {covered,gold:s.gold,owed:s.mercs.filter(m=>m.owed>0).map(m=>[m.name,m.owed]),left:a.filter(i=>!s.mercs.some(m=>m.id===i)),log:s.log.filter(l=>l.day===106).map(l=>l.text)};
      },{v,forecast:setup.forecast});
      await p.waitForTimeout(60);cases[v]={setup,before,tips,mm,act,report:await p.locator(modal).innerText().catch(()=>null)};
      if(w===320&&v==='ext'&&mm.some(q=>q.sch>q.clh+5))await shot(o,'hud-overflow-320');
    }return cases;
  });
  await part('narrow',async()=>{
   await reset();const a=await p.evaluate(()=>({actual:window.innerWidth,doc:document.documentElement.scrollWidth,top:getComputedStyle(document.documentElement).getPropertyValue('--topbar-h'),bar:document.querySelector('.topbar').getBoundingClientRect().height,viewport:innerHeight}));
   const pill=p.locator('#ready-pill');await click(pill).catch(()=>{});await p.waitForTimeout(180);
   const reach=await p.evaluate(()=>({y:document.querySelector('#panel').getBoundingClientRect().top,top:document.querySelector('.topbar').getBoundingClientRect().bottom,scroll:scrollY,current:document.querySelector('.tab.active')?.dataset.tab}));
   await tab(o,'facilities');
   const btns=await measure(o,'.btn.small.guard,.staff-seat button,.tip-q',70);
   return {a,reach,btns};
  });
  await part('duplicate',async()=>{
   await reset();const ids=await p.evaluate(()=>{
    const g=Game,s=g.state,q=s.contracts.find(q=>!q.campaign&&!q.story);if(!q)throw Error('no ordinary');
    const set=[[q.province,'중복 확인 의뢰'],[q.province,'중복 확인 의뢰'],[Object.keys(PROVINCES).find(k=>k!==q.province),'중복 확인 의뢰']];
    s.contracts=set.map(([p,t],i)=>({...q,id:8000+i,province:p,title:t}));
    UI.setTab('contracts');return s.contracts.map(c=>[c.id,PROVINCES[c.province].name]);
   });
   return {ids,cards:await p.locator('.quest-card .name').allTextContents()};
  });
  await part('dispatch',async()=>{
   await reset();await tab(o,'contracts');
   const b0=p.locator('.quest-card:not(.story) button[data-fkey^="dispatch-"]:enabled').first();
   const card=await b0.evaluate(x=>x.closest('.quest-card').innerText);
   await click(b0);const M=p.locator(modal),first=M.locator('.pick:not(.locked)').first();
   const before=await first.getAttribute('aria-checked');
   const tip=first.locator('.tip-q').first();const selectedBefore=await first.getAttribute('aria-checked');
   if(await tip.count())await click(tip).catch(()=>{});
   const after=await first.getAttribute('aria-checked'),tipText=await p.locator('.tap-tip').allTextContents();
   if(await tip.count()&&await tip.getAttribute('aria-expanded')==='true')await click(tip).catch(()=>{});
   if(after!=='true'&&await first.locator('.grow').count())await click(first.locator('.grow').first());
   const mm=await measure(o,'.dispatch .mchip,.pick .tip-q,.dispatch .btn,.quest-card .btn',80);
   return {card,before,after,selectedBefore,tipText,text:await M.innerText(),mm};
  });
  await part('help',async()=>{
   await reset();await click(p.locator('#menu-btn'));
   const M=p.locator(modal);for(const q of await M.locator('details summary').all())if((await q.innerText()).includes('플레이 방법')&&!(await q.evaluate(e=>e.parentElement.open))){await click(q);break;}
   return {body:await M.innerText(),glossary:await M.locator('.glossary').innerText().catch(()=>null)};
  });
  await part('budget',async()=>{
   await reset();await tab(o,'companies');const p0=await p.locator($p).innerText();const buy=p.getByRole('button',{name:/용병단 창설/}).first();
   let found=null;if(await buy.count()&&await buy.isEnabled()){await click(buy);found=await p.locator(modal).innerText();}
   await reset();await tab(o,'facilities');const fac=await p.locator($p).innerText();
   await reset();await tab(o,'recruit');return {company:p0,create:found,fac,recruit:await p.locator($p).innerText(),recruitTitles:await p.locator($p).locator('[title]').evaluateAll(es=>es.map(x=>x.title).filter(t=>/주급|대륙 수배|정산|금화/.test(t)).slice(0,75))};
  });
  await part('tw',async()=>{
   await reset();const results=await p.evaluate(()=>{
    const G=Game,s=G.state;const f='north', c=CAPITALS[f];s.day=120;s.wars=[];s.contracts=[];s.missions=[];s.calamity=null;s.totalWar=null;s.over=null;s.rep=0;
    G.startTotalWar(f);
    const noteRank=G.twCapNote(f),low=G.twCapGate(f);G.twCapitalCheck();const rankBlocked=!s.contracts.length;
    s.rep=99999;
    if(s.scoutRule)s.gateRank=7;
    const ordinary=G.aliveFactions().filter(k=>k!==f&&!FACTIONS[k].neutral&&!FACTIONS[k].rebel&&!G.isCalamity(k));
    ordinary.forEach(k=>s.factions[k].standing=-100);const noteLow=G.twCapNote(f),low2=G.twCapGate(f);
    const ww=[...s.wars];s.wars=[];const noteNone=G.twCapNote(f),no=G.twCapGate(f);s.wars=ww;
    ordinary.forEach(k=>s.factions[k].standing=20);
    const noteOpen=G.twCapNote(f);s.day=120;G.twCapitalCheck();const first=s.contracts.find(x=>x.campaign?.twCap);
    if(first){s.contracts=[];s.missions=[{contract:first}];}
    const noteAway=G.twCapNote(f);
    const test=[];s.day=122;G.twCapitalCheck();test.push([s.day,s.contracts.length]);
    s.missions=[];for(let d=123;d<=126;d++){s.day=d;G.twCapitalCheck();test.push([d,s.contracts.length]);}
    G.totalWarNews('start',s.totalWar,{capCard:noteRank});G.totalWarNews('resume',s.totalWar,{capCard:noteAway});
    const all=s.pendingReports;const relevant=all.slice(-2);s.pendingReports=[...relevant];
    UI.render();return {noteRank,low,rankBlocked,noteLow,low2,noteNone,no,noteOpen,first:!!first,noteAway,test,relevant};
   });
   const M=p.locator(modal),shown=await M.innerText().catch(()=>null);
   const ok=M.getByRole('button',{name:'확인',exact:true}).first();if(await ok.count())await click(ok).catch(()=>{});
   await p.waitForTimeout(220);
   return {...results,shown,resumed:await M.innerText().catch(()=>null)};
  });
  }finally{write('fixtures-'+w+'.json',V);console.log('fixtures',w,Object.keys(V.parts),Object.keys(V.fail),V.errors.length);await ctx.close();}
 };
 await Promise.all([run(320,568,0),run(360,640,1),run(390,844,1),run(1280,900,1)]);
}
async function narrowBattle(b){
 const raw=fs.readFileSync(basicSave,'utf8');
 await Promise.all([[320,568],[360,640],[390,844],[1280,900]].map(async ([w,h])=>{
  const o=await open(b,w,h,0,1,116501,raw),{p,click,ctx}=o,log={w,h,errors:o.errors};
  try{
   const prep=await p.evaluate(()=>{
    const g=Game,s=g.state;s.day=100;s.over=null;s.missions=[];s.contracts=[];s.pendingReports=[];s.reportSlot=null;s.settings.battle=true;delete s.settings.headSrc;UI.closeModal();
    s.companies.forEach(co=>co.missionId=null);s.mercs.forEach(m=>{m.status='idle';m.missionId=null;m.fatigue=0;});
    const co=g.ownCompanies().find(co=>g.availableMembers(co).length>0),m=g.availableMembers(co)[0];
    const q=g.makeContract({type:'warDefense',province:'port',issuer:'cities',target:'corsairs',title:'시험: 세력 부대 이름·수습',level:6,size:5,days:1});
    if(!PROVINCES[q.province])throw Error(q.province);q.campaign={id:s.nextId++,slots:1,side:'defend',attacker:'corsairs',defender:'cities'};s.contracts=[q];
    g.dispatch(q.id,[{companyId:co.id,memberIds:[m.id]}]);return {q:titleOf(q),crew:m.name};
    function titleOf(q){return q.title;}
   });log.prep=prep;
   await click(p.locator('#next-day'));const M=p.locator(modal);
   const roster=M.locator('.battle-roster');await roster.waitFor({state:'visible',timeout:8000});
   log.text=await M.innerText();log.rows=await roster.locator('.troop-name').evaluateAll(es=>es.map(e=>({shown:e.textContent,full:e.title,num:e.querySelector('.troop-no')?.textContent||null,base:e.querySelector('.troop-base')?.textContent||null,box:e.getBoundingClientRect().toJSON()})));
   log.controls=await measure(o,'.battle-actions button,.battle-foot button,.battle button,.troop-base,.troop-no',55);
   if(w<=520){const target=roster.locator('.troop-name[title]').last();await click(target).catch(()=>{});log.title=await p.locator('.tap-tip').allTextContents();} 
   log.stimulus=await p.evaluate(()=>{
    const st=Battle.last();if(!st?.mor)return null;
    const g=st.groups.find(g=>g.side===1&&g.name);
    if(!g)return null;
    const label=Battle.unitLabels(st.groups).get(g);
    Morale.change(st,1,-17,'capt:'+g.name);
    return {raw:g.name,label:label?.label};
   }).catch(e=>({err:String(e)}));
   await p.waitForTimeout(700);log.ticker=await M.locator('.battle-ticker').innerText().catch(()=>null);
   await shot(o,'roster-'+w);
   const r=M.getByRole('button',{name:/결과 보기/}).first();if(await r.count()){
   // Keep the natural ten plays separately. This fixture isolates the report's name transform.
   log.reportStimulus=await p.evaluate(()=>{const b=Game.state.reportSlot?.item?.battle;const g=b?.spec?.groups.find(v=>v.side===1&&v.name);if(!g||!b.mr)return null;b.mlog=[{t:2,s:1,d:-19,c:'capt:'+g.name}];return {raw:g.name};});
   await click(r);log.report=await M.innerText();log.keys=await p.evaluate(()=>Game.state.reportSlot?.item?.battle?.mlog||[]);}

  }catch(e){log.failure=fmt(e);}
  finally{write('narrow-battle-'+w+'.json',log);console.log('narrow battle',w,!!log.rows,log.failure?.slice(0,180));await ctx.close();}
 }));
}
async function extended(b){
 const raw=fs.readFileSync(scoutSave,'utf8'),o=await open(b,390,844,1,0,116202,raw),{p,click,ctx}=o,V={errors:o.errors};
 const reset=()=>p.evaluate(raw=>{Game.state.pendingReports=[];Game.state.reportSlot=null;UI.closeModal();const s=JSON.parse(raw);s.pendingReports=[];s.reportSlot=null;Game.state=s;UI.setTab('companies');window.scrollTo(0,0);},raw);
 const one=async(k,f)=>{try{V[k]=await f()}catch(e){V[k]={error:fmt(e)}}};
 try{
 await one('staff',async()=>{
  const results={};
  for(const k of ['hire','swap','poor']){
   await reset();
   const before=await p.evaluate(k=>{
    const g=Game,s=g.state;s.staff=s.staff||{};s.facilities.dorm=Math.max(1,s.facilities.dorm);
    if(k!=='swap')delete s.staff.keeper;else if(!s.staff.keeper)s.staff.keeper={name:'하른',g:0,wage:g.staffWage(0)};
    const c=g.makeStaffCard(116, 'home','home',k==='swap'?1:0,k==='swap'?1:0);c.role='keeper';c.name='시험 후보';c.known=true;c.until=s.day+10;g.scoutState().staffCards=[c];
    const need=g.paydayForecast().need-g.capBackPay(),ask=g.staffAsk(c);
    s.gold=k==='poor'?need+10:Math.max(need+ask+250,10000);UI.setTab('recruit');
    return {name:c.name,wage:g.staffWage(c.g),ask,gold:s.gold,forecast:g.paydayForecast()};
   },k);
   const cand=p.locator('.staff-card').filter({hasText:'시험 후보'}).first();const txt=await cand.innerText();const btn=cand.getByRole('button',{name:/고용|교체/}).first();
   const hit=await btn.boundingBox();await click(btn);const M=p.locator(modal);let shown=await M.innerText();const afterOpen=await snap(o);
   let after=null;
   if(k==='hire'){const yes=M.getByRole('button',{name:'확인',exact:true}).first();if(await yes.count()){await click(yes);after=await snap(o);}}
   results[k]={before,afterOpen,after,txt,shown,hit,title:await cand.locator('[title]').evaluateAll(es=>es.map(e=>e.title)).catch(()=>[])};
  }return results;
 });
 await one('budget',async()=>{
  await reset();await p.evaluate(()=>{const s=Game.state;s.facilities.barracks=5;s.gold=100000;UI.setTab('companies');});
  const G=p.locator('#gold'),gold=(await G.innerText());
  const b=p.getByRole('button',{name:/용병단 창설/}).first();let company=null;if(await b.count()&&await b.isEnabled()){await click(b);company=await p.locator(modal).innerText();}
  await reset();await p.evaluate(()=>{const s=Game.state;s.gold=Game.paydayForecast().need-Game.capBackPay()+10;UI.setTab('facilities');});
  const fac=await p.locator($p).innerText(),upgrade=await measure(o,'.btn.small.guard',60);
  await reset();await p.evaluate(()=>{const s=Game.state;s.gold=100000;UI.setTab('companies');});
  return {gold,company,fac,upgrade};
 });
 await one('rollHelp',async()=>{await reset();await p.evaluate(()=>{Game.setResolve('roll');UI.render();});await click(p.locator('#menu-btn'));const M=p.locator(modal);for(const q of await M.locator('details summary').all())if((await q.innerText()).includes('플레이 방법')&&!(await q.evaluate(e=>e.parentElement.open))){await click(q);break;}return await M.innerText();});
 await one('injured',async()=>{
  await reset();const c=await p.evaluate(()=>{
   const g=Game,s=g.state,k=g.heroKeys()[0];let m=s.mercs.find(x=>x.hero===k);if(!m){m=g.makeHero(k);s.mercs.push(m);}m.status='injured';m.injury=3;m.missionId=null;m.companyId=g.ownCompanies()[0].id;const q=s.contracts[0];s.contracts=[{...q,id:71912,title:'이야기 회복 시험',story:{hero:k,ch:0},campaign:null,boss:null}];UI.setTab('contracts');return {name:m.name};
  });return {c,text:await p.locator('.quest-card').first().innerText(),disabled:await p.locator('.quest-card button[data-fkey]').first().isDisabled()};
 });
 await one('bankrupt',async()=>{
  await reset();const pre=await p.evaluate(()=>{const g=Game,s=g.state;s.day=104;s.over=null;s.missions=[];s.pendingReports=[];s.reportSlot=null;s.gold=100;
    s.companies.forEach(c=>c.missionId=null); let m=s.mercs.find(x=>g.isCaptain(x));m.owed=10000;UI.render();return {gold:s.gold,capBack:g.capBackPay(),wages:g.weeklyWageTotal()};});
  await click(p.locator('#next-day'));const M=p.locator(modal);await M.waitFor({state:'visible'});return {pre,state:await snap(o),body:await M.innerText()};
 });
 await one('fatigue',async()=>{
  await reset();const id=await p.evaluate(()=>{const m=Game.state.mercs[0];m.fatigue=49.96;UI.openMerc(m.id);return m.id;});const e=p.locator(modal);
  return {id,body:(await e.innerText()).split('\n').filter(t=>/피로|피곤/.test(t)),title:await e.locator('[title]').evaluateAll(x=>x.map(e=>e.title).filter(t=>/피로|컨디션/.test(t)))};
 });
 await one('capNote',async()=>{
  await reset();await p.evaluate(()=>{const s=Game.state;s.rep=999999;UI.setTab('recruit');});
  const out={body:await p.locator('#panel').innerText()};
  out.tip=await p.locator('#panel').locator('.tip-q,[title]').evaluateAll(es=>es.map(x=>[x.ariaLabel,x.title]).filter(([a,b])=>/소문|지부|대장|회복/.test((a||'')+(b||''))).slice(0,75));return out;
 });
 }finally{write('extended.json',V);console.log(Object.keys(V),Object.entries(V).filter(([k,v])=>v?.error).map(([k,v])=>[k,v.error.slice(0,120)]));await ctx.close();}
}
async function extra(b){
 const raw=fs.readFileSync(scoutSave,'utf8'),o=await open(b,390,844,1,0,116212,raw),{p,click,ctx}=o,V={errors:o.errors};
 const reset=()=>p.evaluate(raw=>{Game.state.pendingReports=[];Game.state.reportSlot=null;UI.closeModal();const s=JSON.parse(raw);s.pendingReports=[];s.reportSlot=null;Game.state=s;UI.setTab('companies');window.scrollTo(0,0);},raw);
 const one=async(k,f)=>{try{V[k]=await f()}catch(e){V[k]={error:fmt(e)}}};
 try{
  await one('staffSeek',async()=>{await reset();await p.evaluate(()=>{const s=Game.state;s.staff={};s.facilities.dorm=1;const st=Game.scoutState();Object.keys(st).filter(k=>/staff/i.test(k)&&Array.isArray(st[k])).forEach(k=>st[k]=[]);});await tab(o,'facilities');await click(p.locator('.staff-seat.seat-empty button').first());await p.waitForTimeout(500);return await p.locator('.staff-seek,.staff-card').evaluateAll(xs=>xs.map(x=>[x.innerText,x.getBoundingClientRect().top]));});
  await one('fold',async()=>{await reset();await tab(o,'recruit');const d=p.locator('.cap-fold'),s=d.locator('summary');const before={open:await d.evaluate(e=>e.open),summary:await s.innerText(),size:await s.boundingBox()};await click(s);const after={open:await d.evaluate(e=>e.open),summary:await s.innerText(),text:(await d.innerText()).split('\n').slice(0,18)};return {before,after};});
  await one('betrayer',async()=>{await reset();await p.evaluate(()=>{Game.state.traitor={north:true};});await tab(o,'factions');const c=p.locator('.chip').filter({hasText:'배신자 길드'}).first();return {text:await c.innerText(),title:await c.getAttribute('title')};});
  await one('branch',async()=>{await reset();const plan=await p.evaluate(()=>{const g=Game,s=g.state;s.capRumor=1;s.gold=100000;s.branches={};s.calamity=null;s.totalWar=null;s.wars=[];const k=CAPTAIN_PHASES.flatMap(ph=>ph.list).find(k=>s.captains[k]&&s.captains[k].status!=='joined'),q=Object.keys(PROVINCES).find(q=>g.canBranch(q));if(!q)throw Error('no branch');Object.assign(s.captains[k],{status:'challenge',known:false,rumor:s.day-1,loc:q,met:null,wait:null});UI.nav.province(q);return {k,q,info:g.capRumorInfo(k),before:g.capContact(k),gold:s.gold,cost:g.branchCost(q)};});await p.waitForTimeout(500);await click(p.getByRole('button',{name:/길드 지부 개설/}).first());await p.waitForTimeout(300);const report=await p.evaluate(({q,k})=>({gold:Game.state.gold,contact:Game.capContact(k),line:[...document.querySelectorAll('.ic-line')].find(x=>x.innerText.includes('길드 지부 운영'))?.innerText,met:document.querySelector('.branch-met')?.innerText,branch:!!Game.state.branches[q]}),plan);return {plan,report};});
  await one('hunt',async()=>{const results={};for(const on of [true,false]){await reset();const pre=await p.evaluate(on=>{const g=Game,s=g.state;s.gold=100000;s.staff={};s.gateRank=6;s.rep=99999;for(const r of g.staffRoles())s.facilities[STAFF_ROLES[r].fac]=on?3:0;return {rank:g.rank().name,on:g.staffOn(),scout:g.scoutRankHi(),roles:g.staffRoles().map(r=>[r,g.staffSeatOpen(r)]),block:g.scoutHuntBlock()};},on);await tab(o,'recruit');const H=p.locator('.scout-send').filter({hasText:'대륙 수배'});const line=await H.innerText(),button=H.getByRole('button');if(await button.isEnabled())await click(button);const post=await p.evaluate(()=>{const g=Game,s=g.state,j=g.scoutPending('hunt');if(!j)return null;s.day=j.at;const c=g.staffScoutHunt(j);return {job:j,card:c&&[c.name,c.role,c.known]};});results[on]={pre,line,post};}return results;});
 }finally{write('extra.json',V);console.log('extra',Object.keys(V));await ctx.close();}
}
