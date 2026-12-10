#!/usr/bin/env node
'use strict';
// Serve the output of tools/playtest/build.sh before running this script.
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const [url='http://127.0.0.1:18124',out='/tmp/q117',basicSave,scoutSave,only]=process.argv.slice(2);
const K='pixel-guild-save-v4', M='#modal .modal-body', pin='268f594127722049cdb5ff59dbce3aee4231d27d';
const dump=(f,s)=>fs.writeFileSync(path.join(out,f),typeof s==='string'?s:JSON.stringify(s,null,2));
const err=e=>String(e?.stack||e);
const log=(...a)=>console.log(...a);
const read=(o)=>o.p.evaluate(()=>{
 const g=Game,s=g.state,pay=g.paydayForecast();return {day:s.day,gold:s.gold,rep:s.rep,rank:g.rank().name,resolve:s.resolve,pace:s.paceRule||0,scout:s.scoutRule||0,mor:Stats.MOR.ON,over:s.over||null,ending:s.ending||null,record:(s.endings||[]).at(-1)||null,stats:{...s.stats},missions:s.missions.map(m=>[m.id,m.contract.title,m.returnDay]),pay:{need:pay.need,deduct:pay.deduct,after:pay.after,day:pay.payDay,short:pay.short},companies:g.ownCompanies().map(c=>[c.id,c.name,g.availableMembers(c).length]),seals:Object.entries(s.seals||{}).map(([k,v])=>[k,v.result]),sealReady:s.sealReady||null,cal:s.calamity||null,total:s.totalWar?.f||null,log:s.log.length,
   rumor:Object.entries(s.captains||{}).filter(([k,x])=>x.status==='pursuing'||x.rumor!=null&&x.met==null&&x.status==='challenge').map(([k,x])=>[k,x.status,x.loc||null]),
   board:s.contracts.map(q=>({id:q.id,title:q.title,star:q.level,days:q.days,need:q.size,reward:q.reward,final:!!q.final,kings:!!q.kings,tw:!!q.campaign?.twCap,scourge:!!s.scourge&&q.target===s.scourge.f,story:!!q.story,cap:!!q.capStory}))};});
async function shot(o,n){try{const f=path.join(out,o.arm+'-'+n+'.jpg');await o.p.screenshot({path:f,type:'jpeg',quality:76,animations:'disabled',timeout:8000});if(fs.statSync(f).size>495000)await o.p.screenshot({path:f,type:'jpeg',quality:55,timeout:8000});o.d.shots.push([n,fs.statSync(f).size]);}catch(e){o.d.shotErrors.push([n,err(e)]);}}
async function load(b,arm,file,seed){
 const c=await b.newContext({viewport:{width:1280,height:900},acceptDownloads:true}),p=await c.newPage();p.setDefaultTimeout(8500);
 const d={pin,arm,seed,file:path.basename(file),days:[],modal:[],dispatch:[],management:[],tabTiming:[],shots:[],shotErrors:[],errors:[],http:[],reloaded:[],terminal:null};
 p.on('pageerror',e=>d.errors.push(err(e)));p.on('response',r=>{if(r.status()>=400&&!d.http.some(x=>x[1]===r.url()))d.http.push([r.status(),r.url()]);});
 await p.addInitScript(seed=>{let x=seed;Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);window.MOR_KNOBS={ON:0};},seed);
 const u=url+'/index.html'+(arm==='scout'?'?scout=1':'');
 await p.goto(u,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>typeof Game!=='undefined'&&Game.state&&document.querySelector('#day').innerText,{},{timeout:14000});
 const fresh=await p.evaluate(()=>({scout:Game.state.scoutRule||0,pace:Game.state.paceRule||0,test:[...document.querySelectorAll('button')].some(b=>b.innerText==='시험')}));
 if(fresh.scout!==+(arm==='scout')||fresh.pace!==8||!fresh.test)throw Error('not official playtest build: '+JSON.stringify(fresh));d.fresh=fresh;
 await p.evaluate(([k,s])=>{localStorage.setItem(k,s);localStorage.setItem('pixel-guild-bgm','{"on":false}');},[K,fs.readFileSync(file,'utf8')]);
 await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>Game.state&&document.querySelector('#day').innerText);
 return {c,p,d,arm,seen:new Set(),lost:new Map()};
}
const tab=(o,k)=>o.p.locator('.tab[data-tab="'+k+'"]').click();
async function readModal(o){
 return o.p.locator(M).evaluate(e=>{const s=Game.state,L=s.reportSlot,I=L?.item,q=I?.quest;return {day:s.day,text:e.innerText.slice(0,13000),title:q?.title||I?.title||e.querySelector('.report-banner,.ending-title,h2,h3')?.textContent||null,sp:I?.special||null,replay:L?.stage||null,
   q:q?{id:q.id,o:I.outcome,final:!!q.final,kings:!!q.kings,name:q.title,end:I.battle?.end||null}:null,
   btn:[...e.querySelectorAll('button')].filter(x=>x.getClientRects().length&&!x.disabled).map(x=>[x.innerText.trim(),x.className])};});
}
async function drain(o){
 const {p,d}=o,m=p.locator(M);
 for(let i=0;i<95;i++){
   if(!await m.isVisible()){await p.waitForTimeout(22);if(!await m.isVisible())return; }
   const x=await readModal(o);d.modal.push(x);
   if(x.sp==='ending'||x.text.includes('새 게임')&&!x.btn.some(b=>b[0]==='계속하기')&&await p.evaluate(()=>!!Game.state.over))return;
   const type=x.q?.final||x.q?.kings?'final':(x.title||'').match(/전면전|재해|봉인|정산|소문|영입 시험|결전 준비|결전 직전/)?.[0];
   if(type&&!o.seen.has(type)){o.seen.add(type);await shot(o,'d'+x.day+'-news-'+String(o.seen.size));}
   const map=x.btn.find(([name])=>/^지도에서 .* 보기/.test(name));
   if(map){
     await m.getByRole('button',{name:map[0],exact:true}).click();await p.waitForTimeout(100);
     const a=p.getByRole('button',{name:/길드 지부 개설/}).first();
     if(await a.isVisible()&&await a.isEnabled()){
       const cost=(await a.innerText()).match(/[\d,]+$/)?.[0]?.replaceAll(',',''),z=await read(o);
       if(Number(cost)&&z.gold-Number(cost)>z.pay.need*1.35){await a.click();const now=await read(o);d.management.push([z.day,'지부 개설',z.gold,now.gold,await p.locator('.branch-met').allTextContents()]);}
     }continue;
   }
   let n=['결과 보기 ▶▶','결과 보기','토벌전 ▶','확인','다음 ▶','다음','계속하기','닫기'].find(k=>x.btn.some(y=>y[0]===k));
   n??=x.btn.find(([k])=>/맞이하기|시험을 받|받아들|좋다|도와|수락|시작한다/.test(k))?.[0];
   n??=x.btn.find(([k,t])=>k&&!/^(새 게임|취소|아니오|뒤로|그림 보기|기호 보기|속도|다시 보기|전부|기술|전환점|요약|닫기 전|◀)/.test(k)&&!String(t).includes('tip-q'))?.[0];
   if(!n)throw Error('unhandled report '+JSON.stringify(x).slice(0,2400));await m.getByRole('button',{name:n,exact:true}).first().click();
 }throw Error('95 reports before a single day settled');
}
async function board(o){
 await tab(o,'contracts');const state=await read(o);const r=await o.p.evaluate(()=>{
 const g=Game,s=g.state,co=g.ownCompanies().map(c=>{const all=g.availableMembers(c),m=all.filter(m=>m.fatigue<80);return {id:c.id,heads:m.length,lv:m.length?m.reduce((a,x)=>a+x.level,0)/m.length:0,cap:m.some(x=>g.isCaptain(x)),heroes:m.map(x=>x.hero).filter(Boolean)};}).filter(x=>x.heads);
 return s.contracts.map(q=>{const x=document.querySelector('[data-fkey="dispatch-'+q.id+'"]')||document.querySelector('[data-fkey="kings-'+q.id+'"]');const card=x?.closest('.quest-card');
 return {id:q.id,enabled:!!x&&!x.disabled,text:card?.innerText||null,trial:!!card&&/시험/.test(card.innerText),eligible:co.filter(c=>!q.story||c.heroes.includes(q.story.hero)),kings:!!q.kings,final:!!q.final,tw:!!q.campaign?.twCap,special:!!(q.final||q.kings||q.boss||q.story||q.capStory),slots:g.dispatchSlots(q),
 hold:q.boss||q.story?.hero||q.capStory?.key||(q.final&&'final')||null,need:q.size,star:q.level,pay:q.reward,days:q.days};});
 });return {state,r};
}
async function dispatch(o,v,groups){
 const p=o.p,c=p.locator('[data-fkey="dispatch-'+v.id+'"],[data-fkey="kings-'+v.id+'"]').first(), m=p.locator(M);
 if(!await c.isEnabled().catch(()=>false))return false;
 await c.click();let yes=m.getByRole('button',{name:/^(출격!|결전 출격|최종 결전 출격|출격 ▶)$/}).first();
 if(!await yes.count()){const text=await m.innerText();const go=await m.locator('button').allTextContents();o.d.management.push([(await read(o)).day,'출격 단추 확인',v.id,go,text.slice(-1500)]);const cancel=m.getByRole('button',{name:/취소|닫기/}).last();if(await cancel.count())await cancel.click();return false;}
 for(const g of groups){
   const x=m.locator('.pick[data-fkey="co-'+g.id+'"]');if(!await x.count()||await x.getAttribute('aria-disabled')==='true')continue;
   if(await x.getAttribute('aria-checked')!=='true')await x.locator('.grow').first().click();
 }
 const text=await m.innerText();
 if(!await yes.isEnabled()){const cancel=m.getByRole('button',{name:'취소',exact:true});if(await cancel.count())await cancel.click();else if(await m.getByRole('button',{name:'닫기',exact:true}).count())await m.getByRole('button',{name:'닫기',exact:true}).click();return false;}
 const took=await read(o);if((v.kings||v.final||v.tw)&&!o.seen.has('launch')){o.seen.add('launch');await shot(o,'d'+took.day+'-final-dispatch');}
 await yes.click();
 const after=await read(o);
 if(!after.missions.some(x=>!took.missions.some(m=>m[0]===x[0]))&&!after.over){o.d.management.push([took.day,'출격 누른 뒤 새 임무 없음',v.id,text]);return false;}
 o.d.dispatch.push({day:took.day,id:v.id,star:v.star,final:v.final,kings:v.kings,two:v.tw,groups:groups.map(x=>x.id),card:v.text,prep:text.slice(0,6500)});return true;
}
async function timing(o,s){
 const {p,d}=o;for(const k of ['log','facilities','shop','factions','recruit','contracts']){
  const l=p.locator('.tab[data-tab="'+k+'"]');if(!await l.count())continue;const t=Date.now();await l.click();await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  const data=await p.locator('#panel').evaluate((n,k)=>({rows:n.querySelectorAll('.log-row,.log-line,.log-entry,.quest-card,.card').length,chars:n.innerText.length,sw:n.scrollWidth,cw:n.clientWidth,action:[...n.querySelectorAll('button')].filter(x=>/^작전 후원|단련|\d.*(증축|구입)|장비/.test(x.innerText.trim())).slice(0,10).map(x=>[x.innerText.trim(),x.disabled]),head:n.innerText.split('\n').slice(0,k==='log'?10:4)}),k);
  d.tabTiming.push([s.day,k,Date.now()-t,data]);}
}
async function reload(o,s){
 await o.p.reload({waitUntil:'domcontentloaded'});await o.p.waitForFunction(()=>Game.state&&document.querySelector('#day').innerText);const after=await read(o);
 const row={day:s.day,keys:Object.fromEntries(['day','gold','rep','over','scout','pace','missions','stats','record'].map(k=>[k,JSON.stringify(s[k])===JSON.stringify(after[k])]))};
 o.d.reloaded.push(row);return after;
}
async function run(b,arm,file,seed){
 const o=await load(b,arm,file,seed),{p,c,d}=o;
 const save=async()=>{const raw=await p.evaluate(k=>localStorage.getItem(k),K);if(raw)dump(arm+'-checkpoint.save',raw);dump(arm+'.json',d);};
 try{
  await drain(o);d.start=await read(o);if(d.start.resolve!=='battle'||d.start.mor!==0||d.start.scout!==+(arm==='scout'))throw Error('wrong save mode');
  for(let i=0;i<=205;i++){
   await drain(o);let s=await read(o);
   if(s.over||s.day>=300){d.finish=s;break;}
   if(i===0||s.day%30===0)await timing(o,s);
   if(i===0||s.day%25===0){s=await reload(o,s);await drain(o);}
   const before=o.d.management.length, t0=Date.now(),screen=await board(o);
   let actions=0, playable=screen.r.filter(v=>v.enabled&&v.eligible.length).length, recruit=0;
   if(i===0||[160,210,270].includes(s.day)){await shot(o,'d'+s.day+'-board');}
   for(let j=0;j<5;j++){
    const {r}=j?await board(o):screen;
    const z=r.filter(v=>v.enabled&&v.eligible.length&&!o.d.dispatch.some(y=>y.day===s.day&&y.id===v.id)).map(v=>{
     const groups=[...v.eligible].sort((a,b)=>(b.heads>=v.need)-(a.heads>=v.need)||((b.lv*1.25+b.heads*2.5+ +b.cap)-(a.lv*1.25+a.heads*2.5+ +a.cap)));
     let n=v.final||v.kings||v.tw?Math.min(v.slots,groups.length):1;
     const best=groups[0],hold=v.hold&&o.lost.get(v.hold),risk=(v.need-best.heads)*6+(v.star+2-best.lv)*2.5;
     const base=(best.heads>=Math.min(5,v.need)?14:0)-risk+Math.min(15,v.pay/Math.max(125,v.days*160))+ (v.trial?27:0)+(v.story?3:0)-v.days*1.2;
     return {v,groups:groups.slice(0,n),score:base+(v.final||v.kings?220:v.tw?85:0)-(hold&&s.day<hold+12?160:0)};
    }).sort((a,b)=>b.score-a.score).filter(z=>z.score>=-9||z.v.final);
    let sent=false;for(const a of z.slice(0,5)){if(await dispatch(o,a.v,a.groups)){actions++;sent=true;break;}}
    if(!sent)break;
   }
   for(const z of d.modal.slice(-20)){if(z.q?.final&&/fail|disaster/.test(z.q.o)&&!o.lost.has('final'))o.lost.set('final',z.day);}
   const available=await read(o);const d1={day:s.day,gold:s.gold,pay:s.pay,rank:s.rank,rep:s.rep,shown:screen.r.filter(v=>v.text).length,playable,actions,recruit,mgmt:d.management.length-before,board:s.board,shownCards:screen.r.filter(v=>v.text).slice(0,3).map(v=>[v.id,v.text]),free:s.companies,rumor:s.rumor,cal:s.cal,total:s.total,seals:s.seals,sealReady:s.sealReady,missions:available.missions,log:s.log,measureMs:Date.now()-t0};
   d.days.push(d1);
   const next=p.locator('#next-day');await next.click();if(!await p.waitForFunction(n=>Game.state.day>n||Game.state.over,s.day,{timeout:1500}).then(()=>true,()=>false)){await drain(o);if((await read(o)).day===s.day)await next.click();await p.waitForFunction(n=>Game.state.day>n||Game.state.over,s.day);}
   if(i%10===0){await save();log(arm,'D'+s.day,s.rank,s.gold,actions,playable,s.cal||'-',s.sealReady||'-');}
  }
  await drain(o);d.finish=await read(o);
  if(d.finish.over){
   const m=p.locator(M);await shot(o,'d'+d.finish.day+'-ending');d.terminal={before:await readModal(o),side:await p.locator('#next-day').isEnabled().catch(()=>null)};
   await save();fs.copyFileSync(path.join(out,arm+'-checkpoint.save'),path.join(out,arm+'-ending.save'));
   await reload(o,d.finish);await drain(o);d.terminal.after=await readModal(o);
   const newBtn=m.getByRole('button',{name:'새 게임',exact:true});if(await newBtn.count()&&await newBtn.isEnabled())await newBtn.click();await p.waitForTimeout(180);
   d.terminal.newState=await read(o);d.terminal.newScreen=await m.innerText().catch(()=>null);
  }else{
   await tab(o,'contracts');d.limitBoard=await p.locator('#panel').innerText();await shot(o,'d'+d.finish.day+'-board-limit');
   await tab(o,'factions');d.limitFactions=await p.locator('#panel').innerText();await shot(o,'d'+d.finish.day+'-factions-limit');await save();
  }
 }catch(e){d.failure=err(e);d.finish=await read(o).catch(()=>null);await shot(o,'runner-d'+(d.finish?.day||'x'));await save();}
 finally{dump(arm+'.json',d);log(arm,'finish',d.finish?.day,d.finish?.over,d.dispatch.length,d.errors.length,d.failure?.slice(0,400));await c.close();}
}
(async()=>{
 fs.mkdirSync(out,{recursive:true});const opts={args:['--no-sandbox','--disable-dev-shm-usage']};if(process.env.CHROMIUM_EXECUTABLE)opts.executablePath=process.env.CHROMIUM_EXECUTABLE;const b=await chromium.launch(opts);
 try{if(only==='checks'){await checks(b,scoutSave);return;}const jobs=[['basic',basicSave,117013],['scout',scoutSave,117023]].filter(([a,f])=>f&&(!only||a===only));if(!jobs.length)throw Error('Supply basic and scouting files');await Promise.all(jobs.map(x=>run(b,...x)));}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

async function checks(b,file){
 const o=await load(b,'scout',file,117099),{p,c,d}=o,M0=p.locator(M);
 try {
  // Disposable input state. World progression in the four normal runs above is not modified.
  await p.evaluate(()=>{Game.state.pendingReports=[];Game.state.reportSlot=null;UI.closeModal();});
  await tab(o,'factions');d.seal=await p.locator('.seal-gate').innerText().catch(()=>null);
  await tab(o,'shop');d.shop=await p.locator('#panel').innerText();
  const r=p.locator('.refine-btn').first();
  if(await r.count()&&await r.isEnabled()){
   const item=await r.evaluate(e=>e.closest('.item-row')?.innerText||e.parentElement?.innerText),gold=await p.evaluate(()=>Game.state.gold);
   await r.click();const armed=await p.locator('.refine-note').first().innerText().catch(()=>null),mid=await p.evaluate(()=>Game.state.gold);if(armed)await shot(o,'d160-refine');await p.waitForTimeout(440);
   if(await r.count()&&await r.isEnabled())await r.click();
   d.refine={item,gold,armed,mid,after:await p.evaluate(()=>Game.state.gold)};
  }
  await tab(o,'contracts');const sb=p.getByRole('button',{name:'작전 후원',exact:true});
  if(await sb.count()){await sb.click();d.sponsor=(await M0.innerText()).slice(0,5600);const x=M0.getByRole('button',{name:'닫기',exact:true});if(await x.count())await x.click();}
  await tab(o,'log');const search=p.locator('#log-search'),q='소문',n=p.locator('.log-count');
  await search.fill(q);d.journal={hit:await n.innerText(),head:await p.locator('.log-line:not([hidden])').first().innerText().catch(()=>null)};
  await search.fill('존재하지 않는 q117 검색어');d.journal.none=await p.locator('.log-empty').innerText();
  await search.fill('');
  const w=await p.evaluate(()=>{
    const g=Game,s=g.state,f='north';s.day=160;s.calamity=null;s.over=null;s.totalWar=null;s.annih=null;s.wars=[];s.contracts=[];s.missions=[];s.pendingReports=[];s.reportSlot=null;
    s.gateRank=6;s.rep=99999;g.aliveFactions().forEach(k=>{s.factions[k].standing=25;});
    const cap=CAPITALS[f], capitalSet=new Set(Object.values(CAPITALS)), home=homeProvince();s.provinces[cap].owner=f;
    let owned=PROVINCE_KEYS.filter(k=>s.provinces[k].owner===f).length;
    for(const k of PROVINCE_KEYS)if(owned<WORLD.rules.conquest.at&&k!==home&&!capitalSet.has(k)&&s.provinces[k].owner!==f){s.provinces[k].owner=f;owned++;}
    g.ownIdx=null;s.destroyed=(s.destroyed||[]).filter(k=>k!==f);s.factions[f].standing=-100;g.endingDaily();g.twCapitalCheck();
    const q=s.contracts.find(q=>q.campaign?.twCap);
    UI.render();return {f,owned:g.provincesOf(f).length,capitalOwner:g.owner(cap),war:s.totalWar,over:s.over,gate:g.twCapGate(f),posted:!!q,id:q?.id,province:q&&PROVINCES[q.province]?.name};
  });
  d.warState=w;await M0.waitFor({state:'visible'});const notice=await M0.innerText();await shot(o,'d160-tw-start');const ok=M0.getByRole('button',{name:'확인',exact:true}).first();if(await ok.count())await ok.click();
  await tab(o,'contracts');const actual=p.locator('[data-fkey="dispatch-'+w.id+'"]').first();
  const card=await actual.count()&&await actual.evaluate(x=>x.closest('.quest-card').innerText);
  d.war={w,notice,card};if(card)await shot(o,'d160-tw-card');
 }catch(e){d.failure=err(e);}
 finally{dump('checks.json',d);await c.close();}
}
