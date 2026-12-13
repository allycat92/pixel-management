#!/usr/bin/env node
'use strict';
// Usage: node D46-unreached-content.cjs /checkout/ac9a3cf OUTDIR [jobs=8]
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),{spawn}=require('node:child_process');
const [rootArg,outArg,j='8',mode,arm,num]=process.argv.slice(2);
const root=path.resolve(rootArg||'.'),dir=path.resolve(outArg||'/tmp/d46');
const {run,makeScript,mulberry}=require(path.join(root,'tools','sim','bot.js'));
const pin='ac9a3cfa773e43f4f645aca86167a037947649f8', seed=+num;
const file=(a,s)=>path.join(dir,a+'-'+s+'.json'), copy=x=>JSON.parse(JSON.stringify(x));
const first=(o,k,v)=>{if(v!=null&&o[k]==null)o[k]=v};
function measured(){
  const maxDay=arm==='scout'?300:160, daily=[], attempts=[], offers=[], conditions={}, peace=new Set();
  let G,C,meta,begin;
    const look=(g,ctx)=>{
    G=g;C=ctx;const s=g.state;if(s.day>maxDay)return;
    meta??=vm.runInContext(`JSON.parse(JSON.stringify({
      seals:WORLD.seals.map(x=>({k:x.key,h:x.holds,g:x.grade,keepers:x.keepers,trigger:x.trigger})),
      cap:Object.fromEntries(Object.entries(CAPTAINS).filter(([k,v])=>['모르데카이','루치아','아르보렌'].includes(v.name)).map(([k,v])=>[k,{name:v.name,cond:CAPTAIN_CHALLENGES[k].conds}])),
      factions:FACTION_KEYS,conquest:WORLD.rules.conquest.at,darkness:WORLD.rules.darkness.at
    }))`,ctx);
    begin??=[s.paceRule||0,s.scoutRule||0,s.resolve];
    const SG=g.rkT().sealGate, rank=g.rank().name, ready=SG?g.sealReadyNow():null;
    const cal=s.calamity, top=g.aliveFactions().map(f=>[f,g.provincesOf(f).length]).sort((a,b)=>b[1]-a[1])[0]||[];
    const ordinary=s.wars.filter(w=>!w.calamity&&!w.rebel&&!w.scourge&&!w.total&&!w.annih&&!g.tbNoPeace(w));
    s.log.filter(x=>x.day===s.day&&x.text.startsWith('🕊 ')).forEach(x=>peace.add(x.day+' '+x.text));
    const cap={};
    for(const k of Object.keys(meta.cap)){
      const z=s.captains[k]||{}, c=g.challengeOf(k), a=conditions[k]??={never:{},first:{},busy:0,free:0,daysAfterReady:0};
      first(a.first,'open',z.open);first(a.first,'ready',z.ready);first(a.first,'rumor',z.rumor);first(a.first,'visit',z.pAt||(['pursuing','joined'].includes(z.status)?s.day:null));
      if(z.status==='challenge'&&z.open!=null&&z.ready==null)c?.conds.slice(0,meta.cap[k].cond.length).forEach((x,i)=>{if(!x.ok){const q=meta.cap[k].cond[i],id=q.k||q.f||q.t;a.never[id]=(a.never[id]||0)+1;}});
      if(z.status==='challenge'&&z.ready!=null&&z.rumor==null&&z.ready<s.day){a.daysAfterReady++;if(g.capRumorSlot())a.free++;else a.busy++;}
      cap[k]=[z.status,z.open??null,z.ready??null,z.rumor??null,z.why??null];
    }
    daily.push({day:s.day,rank,clauses:SG?SG.clauses.map(x=>g.examCount(x)):null,need:SG?SG.clauses:null,sealReady:s.sealReady||null,ready,wait:s.sealWait?.key||null,
      sealDone:Object.fromEntries(Object.entries(s.seals||{}).map(([k,z])=>[k,z.result])),cal,cN:cal?g.provincesOf(cal).length:0,top,topHostile:top[0]?g.guildHostile(top[0]):false,annih:s.annih?{day:s.annih.day,end:s.annih.end??null,paused:!!s.annih.paused}:null,
      sc:s.scourge?.key||null,ordinary:ordinary.length,scoreMax:Math.max(0,...ordinary.map(x=>Math.abs(x.score))),
      final:s.contracts.filter(c=>c.final).map(c=>c.id),march:s.missions.some(x=>x.contract.final),cap});
  };
  const result=run(seed,maxDay,'all',{resolve:'battle',onDay:look,
    onBattleOffer(q,u,s,e,g){if(q.final&&g.state.day<=maxDay)offers.push([g.state.day,e.band,u.length]);},
    onReport(r,g){if(r.quest?.final&&g.state.day<=maxDay)attempts.push([g.state.day,r.outcome,r.battle?.end]);}});
  if(G.state.day<=maxDay&&daily[daily.length-1]?.day!==G.state.day)look(G,C);
  if(begin[2]!=='battle'||(arm==='scout'?(begin[0]!==8||begin[1]!==1):begin[0]!==0||begin[1]!==0))throw Error('fixture knobs '+JSON.stringify(begin));
  const z=G.state;
  const data={pin,arm,seed,begin,meta,daily,attempts,offers,peace:[...peace],conditions,result,end:(z.endings||[]).filter(x=>x.day<=maxDay),
    cal:(z.calamityLog||[]).filter(x=>x.day<=maxDay),sc:(z.scourgeLog||[]).filter(x=>x.day<=maxDay),corner:z.cornered,
    seals:z.seals,annih:z.annihs,total:z.totalWars};
  const f=file(arm,seed);fs.writeFileSync(f+'.tmp',JSON.stringify(data));fs.renameSync(f+'.tmp',f);
  const firstMatch=(p)=>daily.find(p)?.day||'-';
  console.log(arm,seed,result.day,result.over||'cap','seal',firstMatch(x=>x.sealReady),'final',firstMatch(x=>x.final.length||x.march),'peace',peace.size);
}
if(mode==='--worker')measured();
else if(!['--fixtures','--ui'].includes(mode)) (async()=>{
  fs.mkdirSync(dir,{recursive:true});
  const pairs=Array.from({length:24},(_,i)=>[['scout',i+1],['basic',i+1]]).flat().filter(([a,s])=>!fs.existsSync(file(a,s)));
  const one=([a,s])=>new Promise((ok,no)=>{
    const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('SIM_')));env.SIM_ROOT=root;
    if(a==='scout')Object.assign(env,{SIM_UNIT_KNOBS:'{"on":true}',SIM_PACE_KNOBS:'{"on":true}',SIM_SCOUT_KNOBS:'{"on":true}'});
    const p=spawn(process.execPath,[__filename,root,dir,j,'--worker',a,String(s)],{env,stdio:'inherit'});p.once('error',no);p.once('exit',c=>c===0?ok():no(Error(a+' '+s+' exit '+c)));
  });
  await Promise.all(Array.from({length:Math.min(+j,pairs.length)},async()=>{for(let x;(x=pairs.shift());)await one(x);}));
})().catch(e=>{console.error(e);process.exitCode=1;});

// Disposable state fixtures, never applied to a real save. Inputs travel via data;
// the same operations can run headless or in the game's actual rendered page.
const fixtureNames=['demons','scourge_star','annihEnd','peaceScore','peaceWear','total','exile','darkness','conquest','liberation','liberationEarly','hegemony','mordecai','lucia','arboren'];
function setUpFixture(id,g,W,P,C,CH,CR,home,F,NS,START){
  g.devWorld=2;g.newGame();g.setResolve('battle');g.chooseStarter(START[0]);
  const s=g.state;s.day=120;s.pendingReports=[];s.reportSlot=null;s.log=[];s.gold=20000;
  let extra={};const top=()=>g.aliveFactions().map(f=>[f,g.provincesOf(f).length]).sort((a,b)=>b[1]-a[1])[0];
  const take=(f,n,skip=[])=>{for(const p of Object.keys(P)){if(g.provincesOf(f).length>=n)break;if(!skip.includes(p)&&g.owner(p)!==f)g.setOwner(p,f);}return g.provincesOf(f).length;};
  const remains=()=>s.pendingReports.map(r=>({title:r.title||null,special:r.special,body:r.text||null,lines:r.lines||null,ending:r.special==='ending'?g.endingView(r):null}));
  const check=(x,y)=>{if(!x)throw Error(id+': '+y);};
  if(['demons','scourge_star','darkness'].includes(id)){
    const k=id==='darkness'?'demons':id,z=W.seals.find(x=>x.holds===k), keeper=z.keepers[0];
    // Remove the forced keeper's lands and the keeper, not the target case result.
    if(keeper){
      g.provincesOf(keeper).slice().forEach(p=>g.setOwner(p,keeper==='crown'?'north':'crown'));
      g.destroyFaction(keeper,'crown');s.pendingReports=[];s.log=[];g.cornerDaily();
    }else {g.cornerDaily();check(!s.scourge,'keeperless site unexpectedly rose naturally');check(g.sabotageSeal(z.key),'explicit sabotage hook failed');}
    const active=z.grade==='great'?s.calamity:s.scourge?.key;
    check(active===k,'expected '+k+' after cornerDaily, got '+active);
    extra={keeper,trigger:keeper?s.cornered[keeper].how:'explicit sabotageSeal',seal:z.key,result:s.seals[z.key].result,active};
    if(id==='darkness'){
      s.pendingReports=[];const n=take(k,g.darknessAt());g.worldDaily();
      check(s.over==='darkness','darkness threshold not recognized');extra.threshold=n;
    }
  }else if(id==='annihEnd'){
    s.paceRule=8;g.annihStart('crown');const a=s.annih,r=a.r;
    g.provincesOf(r).slice().forEach(p=>g.setOwner(p,a.f));g.destroyFaction(r,a.f);s.pendingReports=[];s.log=[];
    g.annihDaily();check(a.end==='rival','rival did not end war');extra={result:a.end,loser:r,end:a.endDay};
  }else if(id.startsWith('peace')){
    s.wars=[];g.startWar('crown','north',true);const w=g.war('crown','north');w.nextCampaign=s.day+20;
    if(id==='peaceScore'){w.score=115;g.worldDaily();}
    else {w.weariness=999;const rand=Math.random;try{Math.random=()=>0.02;g.worldWeekly();}finally{Math.random=rand;}}
    check(!g.atWar('crown','north'),'ordinary war remains');check(s.log.some(x=>x.text.startsWith('🕊 ')),'no peace log');
    extra={score:w.score,weariness:w.weariness};
  }else if(['total','exile','conquest','liberation','liberationEarly','hegemony'].includes(id)){
    const f=['exile','conquest'].includes(id)?'crown':'church',hc=home();
    if(id==='liberationEarly')g.setOwner(C[f],'north');
    const n=take(f,W.rules.conquest.at,[...Object.values(C),hc]);
    check(n>=W.rules.conquest.at,'not enough territories');
    s.factions[f].standing=id==='conquest'?80:-100;
    g.endingDaily();extra={top:top(),threshold:W.rules.conquest.at,standing:g.standing(f)};
    if(id==='conquest')check(s.over==='conquest','missing conquest');
    else if(id==='liberationEarly')check(s.over==='liberation'&&s.ending.early&&!s.totalWar,'missing early liberation');
    else{
      const w=s.totalWar;check(w?.f===f,'missing total war');
      if(id==='exile'){check(!!w.exile&&w.exile.from!==w.exile.to,'not exiled');extra.exile=w.exile;s.pendingReports=s.pendingReports.filter(x=>x.title!=='전면전');}
      if(id==='liberation'){g.setOwner(C[f],'north');g.totalWarCheck(w);check(s.over==='liberation'&&!s.ending.early,'missing normal liberation');}
      if(id==='hegemony'){g.setOwner(home(),f);g.totalWarCheck(w);check(s.over==='hegemony','missing hegemony');}
    }
  }else{
    const name={mordecai:'모르데카이',lucia:'루치아',arboren:'아르보렌'}[id];
    const key=Object.keys(NS).find(k=>NS[k].name===name);check(!!key,'unknown captain');
    const cs=s.captains[key]={status:'challenge',phase:'late',open:s.day-1,ch:0};
    const blocked='windhunter', was=s.captains[blocked];
    const before=g.challengeOf(key).ok;
    for(const x of CH[key].conds){
      if(x.t==='standing'&&x.min!=null)s.factions[x.f].standing=x.min;
      if(x.t==='stat')s.track[x.k]=x.min;
      if(x.t==='adv'||x.t==='masters'){for(let i=0;i<x.min;i++){const q=g.makeMerc('warrior',30);g.applyPromotion(q,'paladin');s.mercs.push(q);}}
      if(x.t==='noDeath')s.track.lastDeath=0;
    }
    const c=g.challengeOf(key);check(c.ok,JSON.stringify(c.conds));
    g.capRumorStep(key,cs,c);check(cs.ready===s.day,'conditions did not lodge');
    s.captains[blocked]={status:'pursuing',ch:0};s.day++;
    const blockedNoRumor=g.capRumorRoll()==null&&cs.rumor==null;
    check(blockedNoRumor,'rumor with occupied spot');
    if(was)s.captains[blocked]=was;else delete s.captains[blocked];cs.rw=CR.pity-1;
    g.capRumorRoll();check(cs.rumor===s.day,'pity did not reveal');
    extra={key,name,before,after:c.ok,blockedNoRumor,rumor:cs.rumor,loc:cs.loc};
  }
  return {id,extra,ending:s.ending||null,log:s.log.map(l=>l.text),notices:remains()};
}
function mockFixtures(){
  const cases={}; fs.mkdirSync(dir,{recursive:true});
  for(const id of fixtureNames){
    const m=Object.create(Math);m.random=mulberry(4600);
    const ctx=vm.createContext({console,Math:m,localStorage:{getItem(){return null},setItem(){},removeItem(){}}});
    makeScript(['battle.js']).runInContext(ctx);
    const symbols=vm.runInContext('[Game,WORLD,PROVINCES,CAPITALS,CAPTAIN_CHALLENGES,CAP_RUMOR,homeProvince,FACTIONS,CAPTAINS,STARTER_CAPTAINS]',ctx);
    try{cases[id]=setUpFixture(id,...symbols);
      const ss=copy(symbols[0].state), target=ss.pendingReports.at(-1);
      ss.pendingReports=target?[target]:[];ss.reportSlot=null;fs.writeFileSync(path.join(dir,id+'.save'),JSON.stringify(ss));
    }catch(e){cases[id]={id,error:String(e),stack:String(e.stack)};}
  }
  fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'fixtures.json'),JSON.stringify(cases,null,2));
  for(const x of Object.values(cases))console.log(x.id,x.error||JSON.stringify(x.extra),x.notices?.map(r=>r.title||r.ending?.title).join(' / '));
  if(Object.values(cases).some(x=>x.error))process.exitCode=1;
}
if(mode==='--fixtures')mockFixtures();
if(mode==='--ui') (async()=>{
  const http=require('node:http'),{chromium}=require('playwright');
  mockFixtures();
  const man=JSON.parse(fs.readFileSync(path.join(dir,'fixtures.json'),'utf8'));
  const srv=http.createServer((q,r)=>{
    const u=decodeURIComponent(q.url.split('?')[0]);
    if(u==='/__qa_blank'){r.writeHead(200,{'Content-Type':'text/html'});return r.end('<title>Local QA</title>');}
    const p=path.join(root,u==='/'?'index.html':u);
    if(!p.startsWith(root+path.sep)){r.writeHead(403);return r.end();}
    const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.mp3':'audio/mpeg'};
    fs.readFile(p,(e,h)=>{r.writeHead(e?404:200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream'});r.end(e?'':h);});
  });
  await new Promise(r=>srv.listen(0,'127.0.0.1',r));
  let browser;
  const base='http://127.0.0.1:'+srv.address().port;
  try{
    const opts={args:['--disable-dev-shm-usage']};if(process.env.CHROMIUM_EXECUTABLE)opts.executablePath=process.env.CHROMIUM_EXECUTABLE;
    browser=await chromium.launch(opts);
    const tasks=[390,1280].flatMap(w=>fixtureNames.map(id=>[w,id]));
    const results={};
    async function one(w,id){
      if(man[id].error)return;
      const ctx=await browser.newContext({viewport:{width:w,height:w===390?844:900},isMobile:w===390,hasTouch:w===390});const p=await ctx.newPage();
      const errors=[];p.on('pageerror',e=>errors.push(String(e)));
      try{
        const raw=fs.readFileSync(path.join(dir,id+'.save'),'utf8');
        await p.goto(base+'/__qa_blank');
        await p.evaluate(s=>{localStorage.setItem('pixel-guild-save-v4',s);localStorage.setItem('pixel-guild-bgm','{"on":false}');},raw);
        await p.goto(base+'/',{waitUntil:'domcontentloaded'});
        const M=p.locator('#modal .modal-body');await M.waitFor({state:'visible',timeout:10000});
        const dialogue=M.locator('.dialog-body');if(await dialogue.count())await dialogue.click();
        const txt=await M.innerText();
        const end=man[id].notices.at(-1), title=end.title||end.ending.title;
        if(!txt.includes(title)||errors.length)throw Error(JSON.stringify({title,errors,txt:txt.slice(0,320)}));
        const layout=await M.evaluate(e=>({w:e.clientWidth,scrollW:e.scrollWidth,ending:e.querySelector('.ending-title')?.textContent||null,
          buttons:[...e.querySelectorAll('button')].map(x=>x.textContent.trim())}));
        if(end.ending&&(!layout.ending||!layout.buttons.includes('새 게임')||layout.buttons.includes('계속하기')))throw Error('unexpected ending controls');
        results[id+'-'+w]={title,txt,layout,errors};
      }catch(e){results[id+'-'+w]={error:String(e),errors};}
      finally{await ctx.close();}
    }
    await Promise.all(Array.from({length:4},async()=>{for(let t;(t=tasks.shift());)await one(...t);}));
    fs.writeFileSync(path.join(dir,'fixture-ui.json'),JSON.stringify(results,null,2));
    console.log('UI',Object.keys(results).length,Object.entries(results).filter(([k,v])=>v.error));
    if(Object.values(results).some(x=>x.error)||Object.keys(results).length!==2*fixtureNames.length)process.exitCode=1;
  }finally{if(browser)await browser.close();srv.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
