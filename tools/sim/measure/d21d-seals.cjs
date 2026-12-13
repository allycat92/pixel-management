'use strict';
// D21d reads production state through bot hooks; knobs only via documented env.
const assert=require('node:assert/strict'), vm=require('node:vm'), crypto=require('node:crypto');
const [mode,arm,selection]=process.argv.slice(2);
assert(['battle','roll'].includes(mode));
assert(!Object.keys(process.env).some(k=>/^SIM_/.test(k)), 'unset external simulation flags');
const clauses={S0:[[3,2,50,45],[5,2,46,0]],S1:[[3,2,52,45],[5,2,50,0]],S2:[[3,2,55,50],[5,2,50,0]],S3:[[3,2,58,55],[5,2,52,0]]};
assert(Object.hasOwn(clauses,arm)||arm==='S1h');
const chosen=clauses[arm==='S1h'?'S1':arm];
process.env.SIM_PACE_KNOBS='{"on":true}';
const sealGate={backstopDay:9999};
if(arm!=='S0')sealGate.clauses=chosen;
process.env.SIM_RANK_KNOBS=JSON.stringify({pace:{sealGate}});
if(arm==='S1h')process.env.SIM_LEVEL_KNOBS='{"pace":{"caps":{"hero":[15,25,60,60]}}}';
const {run,makeScript}=require('../bot');
const seeds=selection?selection.split(',').map(Number):Array.from({length:48},(_,i)=>i+1);
assert(seeds.every(i=>Number.isInteger(i)&&i>=1&&i<=48)&&new Set(seeds).size===seeds.length);
const hash=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
const script=makeScript(mode==='battle'?['battle.js']:[]);
const round=x=>Math.round(x*100)/100;
const cutoff=500;
const host=x=>JSON.parse(JSON.stringify(x));
const isFully=(u)=>u&&u.crew===4&&u.master===4;
for(const seed of seeds){
 let G,S,config,d500=null,prepared=null,readyPicture=null,firstActual={},firstNominal={},rankShort={},salvation=null,terminal=null,minGold=Infinity,laterMin=Infinity,maxHold=0,t3day=null,census=null;
 let held={},release=[],deathSet={},deferSet={},logs={},news={},pay=[],growth=[],goldSeries=[],broken=[],holdDays=0;
 let priorHold=false,dayCapped=[];
 const hasHold=()=>!!S.sealWait;
 const holdRecords=w=>w?[w,...(w.more||[])]:[];
 function captureHold(){
  if(S.day>cutoff)return;
  for(const h of holdRecords(S.sealWait))held[h.key]??=[h.day,h.by];
  maxHold=Math.max(maxHold,holdRecords(S.sealWait).length);
  if(S.sealReady&&!prepared){
   prepared=[S.sealReady.day,S.sealReady.by];readyPicture=picture(true);
  }
 }
 function picture(full=false){
  const units=Array.from(G.ownCompanies(),(c,idx)=>{
   const ms=Array.from(G.members(c)),crew=ms.filter(m=>!G.isCaptain(m)),lead=ms.find(m=>G.isCaptain(m)),peak=crew.reduce((a,m)=>a+m.level,0);
   const master=crew.filter(m=>G.examTier(m)===2).length;
   const p={id:c.id,no:idx+1,n:ms.length,crew:crew.length,master,avg:crew.length?peak/crew.length:null,lead:lead?.level??0,
    cappedHeroes:crew.filter(m=>m.hcls&&G.atCap(m)).map(m=>[m.id,m.hero,m.level,G.heroCh(m),G.levelCap(m)])};
   if(full)p.members=ms.map(m=>[m.id,m.level,G.examTier(m),G.isCaptain(m)?'captain':m.hcls?'hero':m.elite?'elite':'ordinary',G.atCap(m),G.levelCap(m),m.hcls?G.heroCh(m):null,m.hero??null]);
   return p;
  });
  const nonempty=units.map(u=>u.avg).filter(v=>v!==null),min=units.length===5&&nonempty.length===5?Math.min(...nonempty):null;
  const rank=G.rank().name;
  const count=chosen.map(c=>G.examCount(c));
  const short=chosen.map(([n,t,avg,cap],j)=>({need:n,have:count[j],
   sides:units.map(u=>[u.no,u.master,u.avg===null?null:round(u.avg-avg),u.lead-cap,u.n,u.crew])}));
  return {day:S.day,rank,rep:S.rep,gold:S.gold,count,short,units,min,penta:units.length===5&&nonempty.length===5?round(nonempty.reduce((x,y)=>x+y,0)/5):null};
 }
 function readWait(){
  for(const q of G.deferredSealBreaks())deferSet[q.seal.key+':'+q.h]??=S.day;
 }
 function snapshot(){
  if(S.day>cutoff)return;
  captureHold();
  if(hasHold()){holdDays++;readWait();}
  const isMonth=S.day%30===0;
  const actual=G.rank().name,nominal=config.rankNames[G.repRankIndex()];
  if(!firstActual[actual])firstActual[actual]=picture(true);
  firstNominal[nominal]??=S.day;
  const status=G.examStatus();
  if(status?.waiting){
   const rr=rankShort[status.rank]??={days:0,misses:status.clauses.map(()=>0)};
   rr.days++;status.clauses.forEach((q,i)=>{rr.misses[i]+=+(q.have<q.need);});
  }
  if(isMonth&&(!prepared||S.day<=prepared[0]))growth.push({...picture(false),hold:hasHold()});
  if(S.day>=400&&(S.day===400||S.day%10===0)){goldSeries.push([S.day,S.gold,G.weeklyWageTotal(),G.weeklyUpkeepTotal(),G.backPayTotal()]);}
  if(!t3day){const us=Array.from(G.ownCompanies());
   if(us.length===5&&us.every(c=>{const a=G.members(c).filter(m=>!G.isCaptain(m));return a.length>0&&a.reduce((s,m)=>s+m.level,0)>=50*a.length;}))t3day=S.day;
  }
  if(S.day===cutoff)d500={...picture(true),hold:host(S.sealWait||null),ready:host(S.sealReady||null),now:G.sealStatus()?.now??null,exam:host(G.examStatus())};
 }
 const result=run(seed,cutoff,'default',{resolve:mode,script,shadow:false,onStart(g,ctx){
  G=g;S=g.state;
  config={pace:S.paceRule,gate:host(G.rkT().sealGate),hero:host(G.heroCaps()),rankNames:Array.from(vm.runInContext('RANKS',ctx),r=>r.name)};
  assert.equal(config.pace,3);assert.equal(config.gate.backstopDay,9999);assert.equal(config.gate.tbWait,false);
  assert.deepEqual(config.gate.clauses,chosen);assert.deepEqual(config.hero,arm==='S1h'?[15,25,60,60]:[15,25,40,60]);
  const wrap=(name,fun)=>{const old=G[name];assert.equal(typeof old,'function');G[name]=function(...args){return fun(old,args);};};
  const call=(fn,args)=>fn.apply(G,args);
  let gold=S.gold;
  Object.defineProperty(S,'gold',{enumerable:true,configurable:true,get:()=>gold,set(v){gold=v;if(S.day<=cutoff){minGold=Math.min(minGold,v);if(S.day>=400)laterMin=Math.min(laterMin,v);}}});
  minGold=gold;
  wrap('log',(fn,args)=>{
   if(S.day<=cutoff&&args[1]==='world')logs[S.day]=(logs[S.day]||0)+1;
   return call(fn,args);
  });
  wrap('sealHold',(fn,args)=>{const v=call(fn,args);captureHold();return v;});
  wrap('sealWaitDaily',(fn,args)=>{
   const h=holdRecords(S.sealWait);const v=call(fn,args);captureHold();
   if(S.day<=cutoff&&h.length&&!hasHold())release.push([S.day,h.map(x=>x.key)]);
   return v;
  });
  wrap('breakSeal',(fn,args)=>{
   const [q,by]=args, before=S.seals?.[q.key],v=call(fn,args), after=S.seals?.[q.key];
   if(S.day<=cutoff&&q.grade==='great'&&after&&after!==before)broken.push([S.day,q.key,by,after.result,!!after.rebel]);
   return v;
  });
  wrap('destroyFaction',(fn,args)=>{
   const [key]=args, old=G.isDestroyed(key),w=hasHold();const v=call(fn,args);
   if(S.day<=cutoff&&(w||hasHold())&&!old&&G.isDestroyed(key))deathSet[key]??=S.day;
   return v;
  });
  wrap('worldDaily',(fn,args)=>{const v=call(fn,args);if(hasHold()&&S.day<=cutoff)readWait();return v;});
  wrap('weeklyPayday',(fn,args)=>{
   const g=S.gold,w=G.weeklyWageTotal(),u=G.weeklyUpkeepTotal(),b=G.backPayTotal();const v=call(fn,args);
   if(S.day<=cutoff)pay.push([S.day,w,u,b,g,S.gold]);return v;
  });
  wrap('endGame',(fn,args)=>{
   const v=call(fn,args);
   if(S.day<=cutoff){
    if(args[0]==='salvation')salvation=picture(true);
    terminal={day:S.day,key:args[0],gold:S.gold,hold:hasHold()};
   }return v;
  });
  wrap('nextDay',(fn,args)=>{
   const v=call(fn,args);snapshot();
   if(S.day<=cutoff)for(const pp of S.pendingReports)if(pp.special==='news'){
    const titles=news[S.day]??={};
    titles[pp.title]=(titles[pp.title]||0)+1;
   }
   return v;
  });
 }});
 if(result.over==='bankrupt'&&result.day<=cutoff&&!terminal)terminal={day:result.day,key:'bankrupt',gold:result.gold,hold:hasHold()};
 const endDay=terminal?.day??cutoff;
 const start=Math.min(Infinity,...Object.values(held).map(a=>a[0]));
 const stop=release[0]?.[0]??(Number.isFinite(start)?endDay+1:null);
 const inWait=d=>Number(d)>=start&&Number(d)<stop;
 const logCount=Object.entries(logs).filter(([d])=>inWait(d)).reduce((s,[,n])=>s+n,0);
 const countNews=Object.entries(news).filter(([d])=>inWait(d)).reduce((s,[,t])=>s+Object.values(t).reduce((a,b)=>a+b,0),0);
 for(const [k,d] of Object.entries(deferSet))if(!inWait(d))delete deferSet[k];
 const A=firstActual.A?.units[0],us=salvation?.units||[];
 assert(prepared?.[1]!=='backstop');
 console.log(JSON.stringify({version:4,seed,mode,arm,config,botHash:hash(result),cutoff,firstActual,firstNominal,rankShort,prepared,readyPicture,t3day,
  t1:!!(isFully(A)&&A.avg>=20),t2:us.length>=3&&us.slice(0,3).every(isFully),t3b:us.length===5&&us.every(u=>u.avg!==null&&u.avg>=50),
  t3bFull:us.length===5&&us.every(u=>isFully(u)&&u.avg>=50),
  growth,terminal,salvation,d500,minGold,laterMin:Number.isFinite(laterMin)?laterMin:null,goldSeries,pay,
  held,release,broken,holdDays,holdStart:Number.isFinite(start)?start:null,holdEndExclusive:stop,waitNews:countNews,waitLog:logCount,maxHold,deathSet,deferSet,
  day:result.day,over:result.over,endGold:result.gold,calDay:result.calDay,completed:result.completed,failed:result.failed,fallen:result.fallen,
  actualTiebreak:host(S.tiebreak||null)}));
}
