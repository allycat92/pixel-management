#!/usr/bin/env node
'use strict';
// Serve the output of tools/playtest/build.sh before running this script.
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const [url='http://127.0.0.1:18123',out='/tmp/q123/run',only]=process.argv.slice(2);
const SINGLE_BATTLE_SKIP=['결과 보기 ▶▶','이 전투 건너뛰기 ▶▶'];
const K='pixel-guild-save-v4', M='#modal .modal-body', pin=process.env.Q123_BUILD_PIN||'2b686fb44e5190415de33a55ddef1fccfe732ae3';
const dump=(f,s)=>fs.writeFileSync(path.join(out,f),typeof s==='string'?s:JSON.stringify(s,null,2));
const err=e=>String(e?.stack||e);
const log=(...a)=>console.log(...a);
const read=(o)=>o.p.evaluate(()=>{
 const g=Game,s=g.state,pay=g.paydayForecast();return {day:s.day,gold:s.gold,rep:s.rep,rank:g.rank().name,resolve:s.resolve,pace:s.paceRule||0,scout:s.scoutRule||0,mor:Stats.MOR.ON,over:s.over||null,ending:s.ending||null,record:(s.endings||[]).at(-1)||null,stats:{...s.stats},missions:s.missions.map(m=>[m.id,m.contract.title,m.returnDay]),pay:{need:pay.need,deduct:pay.deduct,after:pay.after,day:pay.payDay,short:pay.short},panel:document.querySelector('#panel')?.dataset?.tab||null,knobs:typeof window.MOR_KNOBS,companies:g.ownCompanies().map(c=>[c.id,c.name,g.availableMembers(c).length,g.members(c).length]),seals:Object.entries(s.seals||{}).map(([k,v])=>[k,v.result]),sealReady:s.sealReady||null,cal:s.calamity||null,total:s.totalWar?.f||null,log:s.log.length,
   rumor:Object.entries(s.captains||{}).filter(([k,x])=>x.status==='pursuing'||x.rumor!=null||x.jAt!=null).map(([k,x])=>[k,x.status,x.loc||null,x.rumor??null,x.met??null,x.trial??null,x.jAt??null]),
   board:s.contracts.map(q=>({id:q.id,title:q.title,star:q.level,days:q.days,need:q.size,reward:q.reward,final:!!q.final,kings:!!q.kings,tw:!!q.campaign?.twCap,scourge:!!s.scourge&&q.target===s.scourge.f,story:!!q.story,cap:!!q.capStory}))};});
async function shot(o,n){try{const f=path.join(out,o.arm+'-'+n+'.jpg');await o.p.screenshot({path:f,type:'jpeg',quality:76,animations:'disabled',timeout:8000});if(fs.statSync(f).size>495000)await o.p.screenshot({path:f,type:'jpeg',quality:55,timeout:8000});o.d.shots.push([n,fs.statSync(f).size]);}catch(e){o.d.shotErrors.push([n,err(e)]);}}
async function install(o){
 await o.p.evaluate(()=>{
  if(window.q123)return;const G=Game;window.q123={returns:[],pay:[],rumors:[],days:[]};window.q123plays=0;
  const play=Battle.play;Battle.play=function(r,done,...a){
   const id=++q123plays, b=r.battle;window.q123play={id,day:G.state.day,title:r.quest?.title,rid:r.quest?.id,live:b?.spec?.seed??null,listed:b?.hash??null,end:b?.end??null,outcome:r.outcome};
   return play.call(this,r,ended=>{if(ended&&Battle.last()?.over){const st=Battle.last(), c=Battle.record(st);q123.ended.push({...q123play,id,hash:c.hash,end:c.end,winner:c.winner,t:c.t,mr:!!st.mor});}return done(ended);},...a);
  };q123.ended=[];

  const snap=()=>({day:G.state.day,gold:G.state.gold,rep:G.state.rep,over:G.state.over,grace:[G.state.graceStart,G.state.graceUntil],settled:G.paydayForecast(),r:G.rank().name,m:G.state.mercs.map(x=>[x.id,x.morale]),cta:Object.entries(G.state.captains||{}).map(([k,x])=>[k,x.status,x.loc||null,x.rumor??null,x.met??null,x.trial??null,x.jAt??null])});
  for(const k of ['resolveMission','weeklyPayday','dayRun']){
   const old=G[k]; G[k]=function(...a){
    const b=snap(),pre=this.state.pendingReports.length,log=this.state.log.length,ret=old.apply(this,a),af=snap();
    const news=this.state.pendingReports.slice(pre);
    if(k==='resolveMission'){
     const r=news.find(x=>x.outcome&&x.quest);if(r){
      const q=r.quest; const qf=x=>x?{seed:x.spec?.seed,end:x.end,how:x.how,hash:x.hash,winner:x.winner,t:x.t,mr:x.mr,pool:x.pool,key:x.mkey}:null;
      q123.returns.push({day:b.day,id:q.id,title:q.title,star:q.level,cat:q.cat,reward:q.reward,cal:q.target??null,final:!!q.final,kings:!!q.kings,trial:!!q.capTrial,route:!!q.campaign,kind:q.type,out:r.outcome,gold:r.gold,rep:r.rep,before:[b.gold,b.rep],after:[af.gold,af.rep],members:r.members.map(x=>[x.id,x.name,x.dm,x.exp,x.injury,x.dead]),log:!!r.log,notes:r.notes,
      main:qf(r.battle),special:r.final?{duels:r.final.duels.map(qf),raid:qf(r.final.raid),down:r.final.downNow}:null});
     }
    }else if(k==='weeklyPayday'){
     q123.pay.push({day:af.day,pre:b.gold,post:af.gold,preMood:b.m,postMood:af.m,preForecast:b.settled,postForecast:af.settled,grace:af.grace,report:news.map(x=>[x.special,x.title,x.lines,x.note]),logs:this.state.log.slice(log).map(x=>x.text||x.msg||x).slice(0,50)});
    }else{
     q123.days.push([b.day,af.day,af.over]);const j=JSON.stringify(b.cta);if(j!==JSON.stringify(af.cta)){q123.rumors.push([af.day,b.cta,af.cta]);}
    }
    return ret;
   };
  }
 });
}
async function flush(o){
 const r=await o.p.evaluate(()=>{if(!window.q123)return null;const r=q123;const out={};for(const k of Object.keys(r))out[k]=r[k].splice(0);return out;}).catch(()=>null);
 if(!r)return;
 for(const [k,v] of Object.entries(r)){if(!o.d.truth[k])o.d.truth[k]=[];o.d.truth[k].push(...v);}
}
async function promoteSome(o,s){
 const {p,d}=o,m=p.locator(M);
 const cs=await p.evaluate(()=>{
  const g=Game,s=g.state,co=g.ownCompanies();
  const list=co.flatMap((x,i)=>g.members(x).filter(m=>m.status!=='quest'&&(g.canPromote(m)||g.canMaster(m))).map(m=>({id:m.id,name:m.name,gold:g.promoteCost(g.canMaster(m)?2:1),priority:(co.length-i)*10+m.level+(m.xpBank?4:0)})));
  return list.sort((a,b)=>b.priority-a.priority).slice(0,5);
 });
 for(const who of cs){
  const g=await p.evaluate(()=>Game.state.gold);
  if(g-who.gold<Math.max(200,(s.pay.need||0)*1.1))continue;
  await tab(o,'companies');
  const button=p.locator('[data-fkey="merc-'+who.id+'"]');
  if(!await button.count())continue;
  try{
   await act(o,button);
   const up=m.getByRole('button',{name:/^(최상급 승급|승급)$/}).first();
   if(!await up.count()||!await up.isEnabled())continue;
   const b=await p.evaluate(id=>{const m=Game.state.mercs.find(x=>x.id===id);return [Game.state.gold,m.adv||null,m.master||null,m.level];},who.id);
   await act(o,up);
   const opt=m.getByRole('button',{name:/^[\d,]+ 승급$/}).filter({visible:true});
   let chosen=null;
   for(let k=0;k<await opt.count();k++){if(await opt.nth(k).isEnabled()){chosen=opt.nth(k);break;}}
   if(chosen){await act(o,chosen);const yes=m.getByRole('button',{name:/한 번 더 누르기/}).first();await p.waitForTimeout(400);await act(o,yes);}
   const a=await p.evaluate(id=>{const m=Game.state.mercs.find(x=>x.id===id);return [Game.state.gold,m.adv||null,m.master||null,m.level];},who.id);
   d.management.push([s.day,'승급',who.name,b,a]);
  }catch(e){d.management.push([s.day,'승급 UI',String(e).slice(0,220)]);}
  finally{
   const back=m.getByRole('button',{name:'뒤로',exact:true});
   if(await back.count()&&await back.isVisible())await act(o,back).catch(()=>{});
   const close=m.getByRole('button',{name:'닫기',exact:true});
   if(await close.count()&&await close.isVisible())await act(o,close).catch(()=>{});
   await drain(o);
  }
 }
}

async function manage(o,s){
 const {p,d}=o, m=p.locator(M);
 const state=await p.evaluate(()=>({stock:Game.state.mercs.length,used:Game.bedsUsed(),cap:Game.capacity(),co:Game.ownCompanies().map(c=>[c.id,c.name,Game.members(c).length,c.missionId]),gold:Game.state.gold})).catch(()=>null);
 if(!state)return;
 const need=state.co.some(x=>x[2]<4);
 if((s.day%9===0||need)&&state.gold>Math.max(290,(s.pay.need||0)*1.35+155)){
   await tab(o,'recruit');const panel=p.locator('#panel');
   const l=p.getByRole('button',{name:/^(영입|고용)(?:\s|$)/}).filter({visible:true});
   const avail=await l.evaluateAll(e=>e.filter(x=>!x.disabled).map(x=>x.innerText.trim()));
   if(s.day===9||s.day%30===0)d.textChecks.push({day:s.day,src:'recruit',text:(await panel.innerText()).slice(0,10000)});
   if(need&&avail.length&&s.day<165&&state.used<state.cap){
    const choice=l.filter({hasText:avail[0]}).first();
    if(await choice.isVisible())try{
     await act(o,choice);
     const dialog=await m.isVisible()?await m.innerText():null;
     if(dialog){
      const yes=m.getByRole('button',{name:/^(고용|영입|확인|받아들인다)(\s|$)/}).first();
      if(await yes.isVisible()&&await yes.isEnabled())await act(o,yes);else {const close=m.getByRole('button',{name:/^(닫기|취소)$/}).first();if(await close.count())await act(o,close);}
     }
     d.management.push([s.day,'고용 확인',avail[0],dialog,await p.evaluate(()=>[Game.state.gold,Game.state.mercs.length])]);await drain(o);
    }catch(e){d.management.push([s.day,'고용 UI',String(e).slice(0,220)]);await drain(o);}
   }
 }
}

async function load(b,arm,file,seed,width){
 const touch=width===390,c=await b.newContext({viewport:{width,height:touch?844:900},isMobile:touch,hasTouch:touch,acceptDownloads:true}),p=await c.newPage();p.setDefaultTimeout(7500);
 const d={pin,arm,seed,width,file:file?path.basename(file):null,days:[],viewed:[],truth:{},boosts:[],handoffs:[],textChecks:[],next:[],modal:[],dispatch:[],management:[],tabTiming:[],shots:[],shotErrors:[],errors:[],http:[],reloaded:[],terminal:null};
 p.on('pageerror',e=>d.errors.push(err(e)));p.on('response',r=>{if(r.status()>=400&&!d.http.some(x=>x[1]===r.url()))d.http.push([r.status(),r.url()]);});
 await p.addInitScript(seed=>{const n=+(sessionStorage.getItem('q123-nav')||'0');sessionStorage.setItem('q123-nav',String(n+1));let x=(seed+Math.imul(n,0x3a6791))>>>0;Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);localStorage.setItem('pixel-guild-bgm','{"on":false}');window.q123long=[];try{new PerformanceObserver(list=>q123long.push(...list.getEntries().map(x=>[x.startTime,x.duration]))).observe({type:'longtask',buffered:true});}catch{}},seed);
 const u=url+'/index.html'+(arm.startsWith('scout')?'?scout=1':'');
 await p.goto(u,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>typeof Game!=='undefined'&&Game.state&&document.querySelector('#day').innerText,{},{timeout:14000});
 const fresh=await p.evaluate(()=>({scout:Game.state.scoutRule||0,pace:Game.state.paceRule||0,test:[...document.querySelectorAll('button')].some(b=>b.innerText==='시험')}));
 if(fresh.scout!==+(arm.startsWith('scout'))||fresh.pace!==8||!fresh.test)throw Error('not official playtest build: '+JSON.stringify(fresh));d.fresh=fresh;
 const o={c,p,d,arm,touch,file,seen:new Set(),lost:new Map(),seenBattles:new Set()};await install(o);return o;
}
const act=(o,l)=>o.touch?l.tap():l.click();
const tab=(o,k)=>act(o,o.p.locator('.tab[data-tab="'+k+'"]'));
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
   if(x.btn.some(y=>SINGLE_BATTLE_SKIP.includes(y[0]))){
     const meta=await p.evaluate(()=>({...window.q123play,rules:!!Battle.last()?.mor}));
     const done=d.viewed.filter(b=>b.complete).length;const key=meta.day+'|'+meta.rid+'|'+meta.live+'|'+x.replay+'|'+x.text.split('\n')[0];
     if((done<25||meta.title?.includes('토벌')||x.q?.final)&&!o.seenBattles.has(key)&&meta.live!=null){
       o.seenBattles.add(key);
       const sp=m.getByRole('button',{name:/^속도 ×/}).first();
       for(let j=0;j<4&&await sp.isVisible()&&(await sp.innerText())!=='속도 ×4';j++)await act(o,sp).catch(()=>{});
       if(done===0)await shot(o,'d'+meta.day+'-symbol');
       const z=await p.waitForFunction(()=>Battle.last()?.over===true,{},{timeout:41000,polling:40}).then(()=>true,()=>false);
       const last=await p.evaluate(()=>{const b=Battle.last(),z=window.q123play;if(!b||!b.over||!z)return null;const c=Battle.record(b);return {seed:z.live,id:z.id,hash:c.hash,end:c.end,winner:c.winner,t:c.t,mr:!!b.mor};});
       const complete=!!(z&&last&&last.id===meta.id&&last.seed===meta.live&&last.mr);
       d.viewed.push({...meta,complete,last});if(complete){await p.waitForFunction(id=>window.q123play?.id!==id||!document.querySelector('#modal .battle-ticker'),meta.id,{timeout:1700,polling:80}).catch(()=>{});continue;}
     }
   }
   if(x.q&&['fail','disaster'].includes(x.q.o)&&x.replay!=='battle'&&/사기 흐름/.test(x.text)&&!o.seen.has('lost-'+x.q.end)){o.seen.add('lost-'+x.q.end);await shot(o,'d'+x.day+'-loss-'+x.q.end);}

   if(x.sp==='ending'||x.text.includes('새 게임')&&!x.btn.some(b=>b[0]==='계속하기')&&await p.evaluate(()=>!!Game.state.over))return;
   const type=x.q?.final||x.q?.kings?'final':(x.title||'').match(/전면전|재해|봉인|정산|소문|영입 시험|결전 준비|결전 직전/)?.[0];
   if(type&&!o.seen.has(type)){o.seen.add(type);await shot(o,'d'+x.day+'-news-'+String(o.seen.size));}
   const map=x.btn.find(([name])=>/^지도에서 .* 보기/.test(name));
   if(map){
     await act(o,m.getByRole('button',{name:map[0],exact:true}));await p.waitForTimeout(100);
     const a=p.getByRole('button',{name:/길드 지부 개설/}).first();
     if(!await m.isVisible()&&await a.isVisible()&&await a.isEnabled()){
       const cost=(await a.innerText()).match(/[\d,]+$/)?.[0]?.replaceAll(',',''),z=await read(o);
       if(Number(cost)&&z.gold-Number(cost)>z.pay.need*1.35&&!await m.isVisible()){await act(o,a).catch(async e=>{if(!await m.isVisible())throw e;});const now=await read(o);d.management.push([z.day,'지부 개설',z.gold,now.gold,await p.locator('.branch-met').allTextContents()]);}
     }continue;
   }
   let n=[...SINGLE_BATTLE_SKIP,'결과 보기','토벌전 ▶','확인','다음 ▶','다음','계속하기','닫기'].find(k=>x.btn.some(y=>y[0]===k));
   n??=x.btn.find(([k])=>/맞이하기|시험을 받|받아들|좋다|도와|수락|시작한다/.test(k))?.[0];
   n??=x.btn.find(([k,t])=>k&&!/^(새 게임|취소|아니오|뒤로|그림 보기|기호 보기|속도|다시 보기|전부|기술|전환점|요약|닫기 전|◀)/.test(k)&&!String(t).includes('tip-q'))?.[0];
   if(!n)throw Error('unhandled report '+JSON.stringify(x).slice(0,2400));
   if(SINGLE_BATTLE_SKIP.includes(n)&&await p.evaluate(()=>!!Battle.last()?.over)){await p.waitForTimeout(210);continue;}
   try{await act(o,m.getByRole('button',{name:n,exact:true}).first());}catch(e){
    const now=await readModal(o).catch(()=>null);
    if(now&&now.replay===x.replay&&now.title===x.title&&now.btn.some(y=>y[0]===n)&&!(await p.evaluate(()=>!!Battle.last()?.over)))throw e;
    d.boosts.push([x.day,n,'화면 전환 중 입력 재확인']);
   }
 }throw Error('95 reports before a single day settled');
}
async function board(o){
 await tab(o,'contracts');const state=await read(o);const r=await o.p.evaluate(()=>{
 const g=Game,s=g.state,co=g.ownCompanies().map(c=>{const all=g.availableMembers(c),m=all.filter(m=>m.fatigue<80);return {id:c.id,heads:m.length,lv:m.length?m.reduce((a,x)=>a+x.level,0)/m.length:0,cap:m.some(x=>g.isCaptain(x)),heroes:m.map(x=>x.hero).filter(Boolean)};}).filter(x=>x.heads);
 return s.contracts.map(q=>{const x=document.querySelector('[data-fkey="dispatch-'+q.id+'"]')||document.querySelector('[data-fkey="kings-'+q.id+'"]');const card=x?.closest('.quest-card');const strength={};
 for (const a of co)try{
   const ids=g.availableMembers(g.company(a.id)).filter(m=>m.fatigue<80||(m.hero!=null&&m.hero===q.story?.hero)).map(m=>m.id);
   if(ids.length)strength[a.id]=g.forecast(g.muster(q,[{companyId:a.id,memberIds:ids}])).R;
 }catch{}
 return {id:q.id,enabled:!!x&&!x.disabled,text:card?.innerText||null,trial:!!card&&/시험/.test(card.innerText),eligible:co.filter(c=>!q.story||c.heroes.includes(q.story.hero)),kings:!!q.kings,final:!!q.final,tw:!!q.campaign?.twCap,special:!!(q.final||q.kings||q.boss||q.story||q.capStory),slots:g.dispatchSlots(q),
 hold:q.boss||q.story?.hero||q.capStory?.key||(q.final&&'final')||null,need:q.size,star:q.level,pay:q.reward,days:q.days,strength,relief:!!q.relief,boss:!!q.boss,hint:q.hint||null};});
 });return {state,r};
}
async function dispatch(o,v,groups){
 const p=o.p,c=p.locator('[data-fkey="dispatch-'+v.id+'"],[data-fkey="kings-'+v.id+'"]').first(), m=p.locator(M);
 if(!await c.isEnabled().catch(()=>false))return false;
 await act(o,c);let yes=m.getByRole('button',{name:/^(출격!|결전 출격|최종 결전 출격|출격 ▶)$/}).first();
 if(!await yes.count()){const text=await m.innerText();const go=await m.locator('button').allTextContents();o.d.management.push([(await read(o)).day,'출격 단추 확인',v.id,go,text.slice(-1500)]);const cancel=m.getByRole('button',{name:/취소|닫기/}).last();if(await cancel.count())await act(o,cancel);return false;}
 for(const g of groups){
   const x=m.locator('.pick[data-fkey="co-'+g.id+'"]');if(!await x.count()||await x.getAttribute('aria-disabled')==='true')continue;
   if(await x.getAttribute('aria-checked')!=='true')await act(o,x.locator('.grow').first());
 }
 const text=await m.innerText();
 if(!await yes.isEnabled()){const cancel=m.getByRole('button',{name:'취소',exact:true});if(await cancel.count())await act(o,cancel);else if(await m.getByRole('button',{name:'닫기',exact:true}).count())await act(o,m.getByRole('button',{name:'닫기',exact:true}));return false;}
 const took=await read(o);if((v.kings||v.final||v.tw)&&!o.seen.has('launch')){o.seen.add('launch');await shot(o,'d'+took.day+'-final-dispatch');}
 await act(o,yes);
 const after=await read(o);
 if(!after.missions.some(x=>!took.missions.some(m=>m[0]===x[0]))&&!after.over){o.d.management.push([took.day,'출격 누른 뒤 새 임무 없음',v.id,text]);return false;}
 o.d.dispatch.push({day:took.day,id:v.id,star:v.star,final:v.final,kings:v.kings,two:v.tw,groups:groups.map(x=>x.id),card:v.text,prep:text.slice(0,6500)});return true;
}
async function timing(o,s){
 const {p,d}=o;for(const k of ['log','companies','facilities','shop','factions','recruit','contracts']){
  const l=p.locator('.tab[data-tab="'+k+'"]');if(!await l.count())continue;const t=Date.now();await act(o,l);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  const data=await p.locator('#panel').evaluate((n,k)=>({rows:n.querySelectorAll('.log-row,.log-line,.log-entry,.quest-card,.card').length,chars:n.innerText.length,sw:n.scrollWidth,cw:n.clientWidth,action:[...n.querySelectorAll('button')].filter(x=>/^작전 후원|단련|\d.*(증축|구입)|장비/.test(x.innerText.trim())).slice(0,10).map(x=>[x.innerText.trim(),x.disabled]),head:n.innerText.split('\n').slice(0,k==='log'?10:4)}),k);
  d.tabTiming.push([s.day,k,Date.now()-t,data]);}
}
async function reload(o,s){
 await o.p.reload({waitUntil:'domcontentloaded'});await o.p.waitForFunction(()=>Game.state&&document.querySelector('#day').innerText);const after=await read(o);
 await install(o);const row={day:s.day,keys:Object.fromEntries(['day','gold','rep','over','scout','pace','missions','stats','record'].map(k=>[k,JSON.stringify(s[k])===JSON.stringify(after[k])]))};
 o.d.reloaded.push(row);return after;
}
async function run(b,arm,file,seed,width){
 const o=await load(b,arm,file,seed,width),{p,c,d}=o;
 if(process.env.Q123_CONTINUE){
  const prev=JSON.parse(fs.readFileSync(path.join(out,arm+'.json'),'utf8'));
  const file=path.join(out,arm+'-checkpoint.save'), raw=fs.readFileSync(file,'utf8');
  const resumeDay=JSON.parse(raw).day;
  if(!prev.start||resumeDay<2)throw Error('no ongoing UI checkpoint');
  Object.assign(d,prev);d.resumes=(prev.resumes||[]).concat([[resumeDay,'UI checkpoint; not bot']]);delete d.failure;delete d.finish;
  await p.evaluate(([k,x,n])=>{localStorage.setItem(k,x);sessionStorage.setItem('q123-nav',String(n));},[K,raw,Math.floor(resumeDay/10)+1+d.handoffs.length]);await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(d=>Game.state?.day===d,resumeDay);await install(o);
  if(process.env.Q123_LATE_FILE){const rr=fs.readFileSync(process.env.Q123_LATE_FILE,'utf8'),late=JSON.parse(rr).day;
    await p.evaluate(([k,x])=>localStorage.setItem(k,x),[K,rr]);await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(d=>Game.state?.day===d,late);await install(o);
    d.handoffs.push({file:path.basename(process.env.Q123_LATE_FILE),before:{day:resumeDay},after:await read(o),supplement:true});
  }
 }
 const save=async()=>{await flush(o);const raw=await p.evaluate(k=>localStorage.getItem(k),K);if(raw)dump(arm+'-checkpoint.save',raw);dump(arm+'.json',d);};
 try{
  await drain(o);d.start??=await read(o);if(d.start.resolve!=='battle'||d.start.mor!==1||d.start.knobs!=='undefined'||d.start.scout!==+(arm.startsWith('scout')))throw Error('wrong save mode');
  for(let i=0;i<=315;i++){
   await drain(o);let s=await read(o);
   if(s.over||s.day>=Number(process.env.Q123_MAX_DAY||300)){d.finish=s;break;}
   if((i===0&&!d.resumes)||s.day%40===0||[199,201,215,230].includes(s.day))await timing(o,s);
   if(s.day%10===0){await flush(o);s=await reload(o,s);await drain(o);}
   if(file&&s.day===60&&!d.handoffs.length){const raw=await p.evaluate(k=>localStorage.getItem(k),K);dump(arm+'-d60-natural.save',raw);const before=s;
     await p.evaluate(([k,x])=>localStorage.setItem(k,x),[K,fs.readFileSync(file,'utf8')]);await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>Game.state?.day===60);await install(o);await drain(o);s=await read(o);
     if(s.knobs!=='undefined'||s.mor!==1||s.scout!==+(arm.startsWith('scout')))throw Error('handoff mode');
     d.handoffs.push({file:path.basename(file),before,after:s});
   }
   if(process.env.Q123_PROMOTE&&s.day%5===0&&s.day>=70)await promoteSome(o,s);
   if(s.day%3===0&&s.day<240){await manage(o,s);}
   const before=o.d.management.length, t0=Date.now(),screen=await board(o);
   let actions=0, playable=screen.r.filter(v=>v.enabled&&v.eligible.length).length, recruit=0;
   if(i===0||[10,60,110,200,240,270].includes(s.day)){await shot(o,'d'+s.day+'-board');}
   for(let j=0;j<(s.day<60?1:5);j++){
    const {r}=j?await board(o):screen;
    if(process.env.Q123_FINAL_PLAN&&s.day>=175&&s.cal){
     const target=r.find(v=>v.final||v.kings), already=await p.evaluate(()=>Game.state.missions.some(x=>x.contract.final||x.contract.kings));
     if(already||!target||!target.enabled)break;
     const party=target.eligible.filter(x=>x.heads>=4&&x.cap).sort((a,b)=>b.lv-a.lv);
     if(party.length>=4){if(await dispatch(o,target,party.slice(0,4)))actions++;}
     else d.boosts.push([s.day,'최종 결전 출격 전 대기',party.map(x=>[x.id,x.heads,x.lv])]);
     break;
    }
    const z=r.filter(v=>v.enabled&&v.eligible.length&&!o.d.dispatch.some(y=>y.day===s.day&&y.id===v.id)).map(v=>{
     const groups=[...v.eligible].sort((a,b)=> (v.final||v.kings)?((b.lv*1.25+b.heads*2.5+ +b.cap)-(a.lv*1.25+a.heads*2.5+ +a.cap)):((v.strength[b.id]||0)-(v.strength[a.id]||0)));
     let n=v.final||v.kings||v.tw?Math.min(v.slots,groups.length):1;
     const best=groups[0],hold=v.hold&&o.lost.get(v.hold),risk=(v.need-best.heads)*6+(v.star+2-best.lv)*2.5;
     const rr=v.strength[best.id]||0;
     const base=s.day<60?(rr*34-v.days*1.5+(v.trial&&rr>.85?12:0)+(v.relief?5:0)):
       (best.heads>=Math.min(5,v.need)?14:0)-risk+Math.min(15,v.pay/Math.max(125,v.days*160))+ (v.trial&&rr>.80?17:0)+(v.story?4:0)-v.days*1.1+(Math.min(2.4,rr)*13);
     return {v,groups:groups.slice(0,n),score:base+(v.final||v.kings?220:v.tw?85:0)-(hold&&s.day<hold+12?160:0)};
    }).sort((a,b)=>b.score-a.score).filter(z=>z.score>=(s.day<60?17:0)||z.v.final);
    let sent=false;for(const a of z.slice(0,5)){if(await dispatch(o,a.v,a.groups)){actions++;sent=true;break;}}
    if(!sent)break;
   }
   for(const z of d.modal.slice(-20)){if(z.q?.final&&/fail|disaster/.test(z.q.o)&&!o.lost.has('final'))o.lost.set('final',z.day);}
   const available=await read(o);const d1={day:s.day,gold:s.gold,pay:s.pay,rank:s.rank,rep:s.rep,shown:screen.r.filter(v=>v.text).length,playable,actions,recruit,mgmt:d.management.length-before,board:s.board,shownCards:screen.r.filter(v=>v.text).slice(0,3).map(v=>[v.id,v.text]),free:s.companies,rumor:s.rumor,cal:s.cal,total:s.total,seals:s.seals,sealReady:s.sealReady,missions:available.missions,log:s.log,measureMs:Date.now()-t0};
   d.days.push(d1);
   const next=p.locator('#next-day'), t=Date.now();if(await p.locator(M).isVisible())await drain(o);if(await p.evaluate(()=>!!Game.state.over))break;await act(o,next);let retry=false;
   if(!await p.waitForFunction(n=>Game.state.day>n||Game.state.over,s.day,{timeout:2600}).then(()=>true,()=>false)){await drain(o);if((await read(o)).day===s.day){retry=true;await act(o,next);}await p.waitForFunction(n=>Game.state.day>n||Game.state.over,s.day);}
   const afterDay=await p.evaluate(()=>({day:Game.state.day,over:Game.state.over,lt:window.q123long.splice(0).map(y=>y[1])}));d.next.push([s.day,afterDay.day,Date.now()-t,retry,afterDay.lt]);
   if(!afterDay.over&&afterDay.day!==s.day+1)throw Error('double day '+JSON.stringify([s.day,afterDay]));
   if(s.day%10===1||i===0){await save();log(arm,'D'+s.day,s.rank,s.gold,actions,playable,s.cal||'-',s.sealReady||'-');}
  }
  await drain(o);d.finish=await read(o);
  if(d.finish.over){
   const m=p.locator(M);await shot(o,'d'+d.finish.day+'-ending');d.terminal={before:await readModal(o),side:await p.locator('#next-day').isEnabled().catch(()=>null)};
   await save();fs.copyFileSync(path.join(out,arm+'-checkpoint.save'),path.join(out,arm+'-ending.save'));
   await reload(o,d.finish);await drain(o);d.terminal.after=await readModal(o);
   const newBtn=m.getByRole('button',{name:'새 게임',exact:true});if(await newBtn.count()&&await newBtn.isEnabled())await act(o,newBtn);await p.waitForTimeout(180);
   d.terminal.newState=await read(o);d.terminal.newScreen=await m.innerText().catch(()=>null);
  }else{
   await tab(o,'contracts');d.limitBoard=await p.locator('#panel').innerText();await shot(o,'d'+d.finish.day+'-board-limit');
   await tab(o,'factions');d.limitFactions=await p.locator('#panel').innerText();await shot(o,'d'+d.finish.day+'-factions-limit');await save();
  }
 }catch(e){d.failure=err(e);d.finish=await read(o).catch(()=>null);await shot(o,'runner-d'+(d.finish?.day||'x'));await save();}
 finally{dump(arm+'.json',d);log(arm,'finish',d.finish?.day,d.finish?.over,d.dispatch.length,d.errors.length,d.failure?.slice(0,400));await c.close();}
}
(async()=>{
 fs.mkdirSync(out,{recursive:true});const opts={headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']};if(process.env.CHROMIUM_EXECUTABLE||fs.existsSync('/tmp/chromium'))opts.executablePath=process.env.CHROMIUM_EXECUTABLE||'/tmp/chromium';const b=await chromium.launch(opts);
 try{
 const cfg=[['basic-390',process.env.Q123_BASIC390,123131,390],['basic-1280',process.env.Q123_BASIC1280,123132,1280],['scout-1280',process.env.Q123_SCOUT1280,123133,1280],['scout-390',process.env.Q123_SCOUT390,123134,390]].filter(([a])=>!only||a===only);
 if(!cfg.length)throw Error('no matching profile');
 await Promise.allSettled(cfg.map(v=>run(b,...v))).then(xs=>xs.forEach(x=>{if(x.status==='rejected'){console.error(x.reason);process.exitCode=1;}}));
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
