'use strict';
// D21c read-only observations on the pinned production engine and bot.
const assert=require('node:assert/strict'),vm=require('node:vm');
const fs=require('node:fs'),crypto=require('node:crypto');
const [mode,arm,which]=process.argv.slice(2);
assert(['battle','roll'].includes(mode)&&['F0','F0r','F1','F1noinf','F1notr','F1old'].includes(arm));
const ablation=['F1noinf','F1notr'].includes(arm);
assert(!ablation||mode==='battle');
assert(!Object.keys(process.env).some(k=>/^SIM_/.test(k)));
if(arm==='F1old')process.env.SIM_PACE_BOT='0';
if(arm==='F0r')process.env.SIM_FAC_RESERVE='4';
const {run,makeScript}=require('../bot');
const profile=k=>JSON.parse(fs.readFileSync(require.resolve('../profiles/'+k+'.json'),'utf8'));
const universe=Array.from({length:ablation?16:48},(_,i)=>i+1);
const seeds=which?which.split(',').map(Number):universe;
assert(seeds.length&&seeds.every(x=>universe.includes(x))&&new Set(seeds).size===seeds.length);
const level=arm==='F1old'?profile('old_growth'):null;
const rank=arm==='F1old'?profile('old_rank'):null;
const facility=['F0','F0r','F1old'].includes(arm)?profile('old_facility'):arm==='F1noinf'?{pace:{infirmary:{rest:0,march:0,injury:0,death:0,rehabAt:null}}}:arm==='F1notr'?{pace:{training:{share:0,mentorGap:null,promoCut:0}}}:null;
const pace='var PACE_KNOBS={on:true};';
const script=makeScript(mode==='battle'?['battle.js']:[],pace+(level?'var LEVEL_KNOBS='+JSON.stringify(level)+';':'')+(rank?'var RANK_KNOBS='+JSON.stringify(rank)+';':'')+(facility?'var FACILITY_KNOBS='+JSON.stringify(facility)+';':''));
const hash=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
const add=(o,k,v)=>{o[k]=(o[k]||0)+v;};
const avg=a=>a.length?Math.round(a.reduce((s,x)=>s+x,0)/a.length*100)/100:null;
const tiers=(G,ms)=>[0,1,2].map(i=>ms.filter(m=>G.classTier(m)===i).length);
const roster=(G,ms,lead)=>{const v=ms.map(m=>m.level);return {n:ms.length+(lead?1:0),lead:lead?.level??null,avg:avg(v),min:v.length?Math.min(...v):null,max:v.length?Math.max(...v):null,tier:tiers(G,ms),examTier:rankTiers(G,ms),hero:ms.filter(m=>m.hero||m.hcls).length,elite:ms.filter(m=>m.elite).length};};
const rankTiers=(G,ms)=>[0,1,2].map(i=>ms.filter(m=>G.examTier(m)===i).length);
const cat=(c,outcome)=>!(outcome==='great'||outcome==='success')?'loss_'+outcome:c.final?'final':c.tbHero!=null?'whisper_hunt':c.tbRecruit?'whisper_recruit':c.campaign?'campaign':c.capStory?'captain_story':c.story?'hero_story':c.boss?'boss':c.scourge?'scourge':'ordinary_'+outcome;
for(const seed of seeds){
 const rep={},repNet={},byDay={},rankAt={},snap={},xp={},fac={},pay=[],goldAt={},wait={};let minGold=Infinity,mid=0,repGross=0,injN=0,injSum=0,injDays=0,injSample=0,bedFull=0,bedBlocked=0,bedPotential=0,bedSample=0,fat=[0,0,0,0],finalAttempts=0,levelFirst={},firstPromo={},lostEligible={adv:0,master:0};
 const wins={},stars={},bands={},confirmedOffers={},milestone={},endings=[];const eligible=new Map(),seen=new Set();let gain=null,scope=null,initialRep=null,endRep=null;
 const recruits={vet:[],elite:[],ext:[]}, levelAny={}, levelCaptain={}, targets={}, bankByDay={}, actions=[];
 const promoSpend={adv:0,master:0};let peakBank=0, rules;
 const repAt={}, actualAt={}, exam={}, held={}, breakLog=[], holdNews=[], holdLog=[], extinctions={}, deferSeen={}, weeks=[], aDays=[];
 const actualRankDaily=[], obsRankDaily=[];
 let ready=null, payroll=null, grossWeek=0, missionWeek=0;
 const foundation={}, joined={}, facilityDaily=[], growthByGroup={}, personnel={};
 const promotions={adv:0,master:0}; const dispatchFat=[0,0,0,0], medical={injuredDays:0,restFat80Days:0,death:0,saved:0,injuries:0}, mainActivity={headDays:0,dispatchHeads:0,missions:0};
 const capOffers={days:0,eligible:0};
 let deathCut=1, resolveScope=null, reserveObserved=null, rehabilitating=null;
 function lifecycle(){ const s=G.state; for(const c of G.ownCompanies())foundation[c.id]??=s.day;
  for(const m of s.mercs){const old=joined[m.id];if(!old||old[0]!==m.companyId)joined[m.id]=[m.companyId,s.day];}
 }
 function details(p){
  lifecycle();const s=G.state;
  return G.ownCompanies().map((c,i)=>({id:c.id,order:i+1,created:foundation[c.id],members:G.members(c).map(m=>({
   id:m.id,role:G.isCaptain(m)?'captain':m.hcls?'hero':m.elite?'elite':'ordinary',name:m.name,
   level:m.level,atCap:G.atCap(m),cap:G.levelCap(m),hero:m.hero||null,chapter:m.hcls?G.heroCh(m):null,
   joined:joined[m.id][1],tier:G.examTier(m)}))}));
 }
 const daysWanted=[60,90,120,150,180],rankWanted=['C','B','A','S'];let G;
 function picture(){
  const s=G.state, merc=s.mercs.filter(m=>!G.isCaptain(m));const units=G.ownCompanies().map(c=>({...roster(G,G.members(c).filter(m=>!G.isCaptain(m)),G.captainOf(c)),id:c.id})).sort((a,b)=>(b.avg??-1)-(a.avg??-1)||a.id-b.id);
  const reserve=roster(G,G.reserve().filter(m=>!G.isCaptain(m)),null);
  return {day:s.day,rep:s.rep,rank:G.rank().name,gold:s.gold,par:Math.round(G.parLevel()*100)/100,bank:s.mercs.reduce((a,m)=>a+(m.xpBank||0),0),units,reserve,all:tiers(G,merc),capped:merc.filter(m=>G.atCap(m)).length,totalCapped:s.mercs.filter(m=>G.atCap(m)).length,beds:[G.bedsUsed(),G.capacity()]};
 }
 function sampleDay(){
  const s=G.state;
  const p=picture(), main=p.units[0];
  peakBank=Math.max(peakBank,p.bank);
  if(s.day%10===0){byDay[s.day]=s.rep;bankByDay[s.day]=p.bank;}
  if(main?.tier[2]===4&&main.avg>=20){
   targets.main??=[s.day,p.rank,main.avg];
   if(s.rep>=ranks.A)targets.mainAfterA??=[s.day,p.rank,main.avg];
  }
  if(main?.tier[2]===4&&main.avg>=22&&main.lead>=20&&p.units.filter(u=>u.n>=4&&u.avg>=15&&u.tier[1]+u.tier[2]===u.n-1).length>=3)targets.aGateProxy??=[s.day,p.rank];
  const t3=p.units.length===5&&p.units.every(u=>u.tier[2]===4);
  if(t3)targets.master5??=[s.day,p.rank];
  if(t3&&p.units.every(u=>u.avg>=50))targets.strict50??=[s.day,p.rank];
  if(t3&&p.units.every(u=>u.avg>=45)&&p.units.reduce((a,u)=>a+u.avg,0)>=250)targets.plan50??=[s.day,p.rank];
  if(daysWanted.includes(s.day)){snap['d'+s.day]=picture();goldAt[s.day]=s.gold;}
  for(const name of rankWanted)if(!rankAt[name]&&s.rep>=ranks[name]){
   rankAt[name]=[s.day,s.rep,p.units[0]?.avg??null,p.units[0]?.tier[2]??null];
   if(name==='A'||name==='S')snap[name]=p;
  }
  const actual=G.rank().name;actualRankDaily.push([s.day,actual,s.gateRank??null,s.rep]);
  rankWanted.forEach((name,i)=>{
   if(s.rep>=ranks[name])repAt[name]??=[s.day,s.rep,actual];
   if(G.rankIndex()>=i+3&&!actualAt[name]){
    // Do not conflate a nominal rank threshold with the first day the game unlocks it.
    actualAt[name]=[s.day,s.rep,main?.avg??null,main?.examTier[2]??null];
    snap['actual'+name]=p; if(name==='A'||name==='S')personnel[name]=details(p);
   }
  });
  if(actual==='A'){
   const highest=s.contracts.filter(c=>!c.final).reduce((a,c)=>Math.max(a,c.level||0),0);
   aDays.push([s.day,G.maxContractLevel(),highest]);
  }
  const so=G.sealStatus();if(so){
   if(so.ready)ready??=[so.ready.day,so.ready.by];
   if(so.wait)for(const h of [so.wait,...(so.wait.more||[])])held[h.key]??=[h.day,h.by];
  }
  if(s.calamityLog?.length&&!snap.calamity)snap.calamity=p;
 }
 let ranks;
 const result=run(seed,400,'default',{resolve:mode,script,shadow:false,onStart(g,ctx){
  G=g;ranks=Object.fromEntries(Array.from(vm.runInContext('RANKS',ctx),r=>[r.name,r.rep]));
  const s=G.state;
  assert.equal(G.pace(),true);assert.equal(s.paceRule,3);
  const t=G.lvT(), rt=G.rkT();rules={paceRule:s.paceRule||0,curve:t.curve,k:t.missionXp.late.k,rankExam:!!rt.exam,midRep:G.midRep(),sealGate:rt.sealGate};
  rules.facility=G.facT(); assert.equal(!!rt.exam,arm!=='F1old');
  if(arm==='F1old'){
   const old=vm.runInContext('LEVEL_TUNING',ctx);
   for(const k of Object.keys(old).filter(k=>k!=='pace'))assert.equal(JSON.stringify(t[k]),JSON.stringify(old[k]),k);
  }
  const wrap=(name,fn)=>{const old=G[name];if(typeof old!=='function')throw Error('missing '+name);G[name]=function(...args){return fn(old,args);};};
  const call=(fn,args)=>fn.apply(G,args);
  let r0=s.rep, g0=s.gold;initialRep=r0;endRep=r0;minGold=g0;
  Object.defineProperty(s,'rep',{enumerable:true,configurable:true,get:()=>r0,set(v){const delta=v-r0;r0=v;endRep=v;if(delta)add(repNet,scope||'other',delta);}});
  Object.defineProperty(s,'gold',{enumerable:true,configurable:true,get:()=>g0,set(v){if(v>g0)grossWeek+=v-g0;g0=v;minGold=Math.min(minGold,v);}});
  const inScope=(key,fn,args)=>{const before=scope;scope=key;try{return call(fn,args);}finally{scope=before;}};
  wrap('gateDaily',(fn,args)=>{
   const status=G.examStatus();
   if(status?.waiting){
    const h=exam[status.rank]??={label:status.text,days:0,first:null,last:null,passesWithoutNewRank:0,clauses:status.clauses.map(x=>({label:x.text,need:x.need,failed:0,shortage:0,last:null}))};
    const record=[s.day,s.rep,status.clauses.map(x=>x.have)];
    h.days++;h.first??=record;h.last=record;
    obsRankDaily.push([s.day,status.rank,s.rep,record[2]]);
    status.clauses.forEach((x,i)=>{if(x.have<x.need){const c=h.clauses[i];c.failed++;c.shortage+=x.need-x.have;c.last=[s.day,x.have];}});
    if(status.clauses.every(x=>x.have>=x.need))h.passesWithoutNewRank++;
   }
   return call(fn,args);
  });
  const oldLog=G.log;
  G.log=function(msg,tag){
   if(typeof msg==='string'&&msg.startsWith('봉인이 위태롭지만 버팁니다:'))holdLog.push([s.day,msg]);
   return oldLog.apply(this,arguments);
  };
  wrap('breakSeal',(fn,args)=>{
   const [z,by]=args, prior=s.seals?.[z.key], pLen=s.pendingReports.length;
   const v=call(fn,args), after=s.seals?.[z.key], wait=s.sealWait;
   if(z.grade==='great'&&after&&after!==prior)breakLog.push([z.key,s.day,by,after.result,!!after.rebel]);
   if(wait)for(const h of [wait,...(wait.more||[])])held[h.key]??=[h.day,h.by];
   if(s.sealReady)ready??=[s.sealReady.day,s.sealReady.by];
   for(const p of s.pendingReports.slice(pLen))if(p?.title==='봉인이 버팁니다')holdNews.push([s.day,z.key]);
   return v;
  });
  wrap('destroyFaction',(fn,args)=>{
   const [key]=args, notDead=!G.isDestroyed(key), w=s.sealWait;
   const v=call(fn,args);
   if(notDead&&G.isDestroyed(key)&&w)extinctions[key]??=s.day;
   return v;
  });
  wrap('sealWorldDaily',(fn,args)=>{
   const w=s.sealWait;
   if(w){for(const row of G.deferredSealBreaks())deferSeen[row.seal.key+':'+row.h]??=s.day;}
   const v=call(fn,args);
   if(w||s.sealWait){
    for(const row of G.deferredSealBreaks())deferSeen[row.seal.key+':'+row.h]??=s.day;
   }
   return v;
  });
  wrap('resolveMission',(fn,args)=>{
   const prev=resolveScope, d=deathCut;
   resolveScope={draws:[],crew:new Map(s.mercs.map(m=>[m.id,{captain:G.isCaptain(m),sturdy:m.trait==='sturdy'}])),standing:s.mercs.length};
   try{
    const n=s.pendingReports.length, v=inScope('mission',fn,args);
    for(const r of s.pendingReports.slice(n))if(r.quest&&r.members){
     const dead=new Set();let living=resolveScope.standing;
     const KB=vm.runInContext('Stats.KN',ctx);
     for(const m of r.members){
      if(m.dead)medical.death++;
      if(m.injury)medical.injuries++;
      // Actual battle death roll is already taken, tagged by missionRng.
      // Reconstruct the same threshold/ordering. Roll uses an explicit saved-only tag.
      const crew=resolveScope.crew.get(m.id), draw=resolveScope.draws.find(x=>x[0]===m.id);
      if(draw&&crew&&mode==='battle'&&!m.dead&&m.injury&&deathCut<1){
       // Eligible base threshold is recorded via the already-invoked seeded death roll.
       // Exact scaling uses the game's location modifiers captured below.
       const base=resolveScope.mods?KB.DEATH_P*resolveScope.mods.death*(crew.sturdy?.6:1):null;
       if(base!=null&&draw[1]<base&&draw[1]>=base*deathCut)medical.saved++;
      }else if(mode==='roll'&&resolveScope.savedRoll?.has(m.id)&&m.injury&&!m.dead)medical.saved++;
      if(m.dead){dead.add(m.company);living--;}
     }
    }
    return v;
   }finally{resolveScope=prev;deathCut=d;}
  });
  wrap('infirmaryCut',(fn,args)=>{const v=call(fn,args);if(resolveScope&&args[0]==='death')deathCut=v;return v;});
  wrap('partyMods',(fn,args)=>{const v=call(fn,args);if(resolveScope)resolveScope.mods??=v;return v;});
  wrap('missionRng',(fn,args)=>{
   const f=call(fn,args), rs=resolveScope,tag=args[1],id=args[2];
   if(!rs)return f;
   if(tag===0x736176){(rs.savedRoll??=new Set()).add(id);return f;}
   if(tag!==0xdea7)return f;
   return (...z)=>{const v=f(...z);rs.draws.push([id,v]);return v;};
  });
  wrap('createCompany',(fn,args)=>{const v=call(fn,args);lifecycle();return v;});
  wrap('assign',(fn,args)=>{const v=call(fn,args);lifecycle();return v;});
  wrap('trainXpOf',(fn,args)=>{const m=args[0];rehabilitating=m.status==='injured'?m.id:null;return call(fn,args);});
  wrap('completeStory',(fn,args)=>inScope('hero_chapter_bonus',fn,args));
  wrap('captainJoin',(fn,args)=>inScope('captain_join_bonus',fn,args));
  // The minstrel is the sole event that assigns reputation outside a contract.
  const event=vm.runInContext('RANDOM_EVENTS',ctx).find(e=>e.text?.includes('음유시인'));
  if(event){const ev=event.run;event.run=(...args)=>inScope('minstrel_event',ev,args);}
  const first=(m)=>{
   for(const lev of [10,20,30,40,50,60])if(m.level>=lev){
    const hit=[s.day,m.level,m.id];levelAny[lev]??=hit;
    (G.isCaptain(m)?levelCaptain:levelFirst)[lev]??=hit;
   }
   if(G.isCaptain(m))return;
   if(m.adv)firstPromo.advInRoster??=[s.day,m.level,m.id];
   if(m.master)firstPromo.masterInRoster??=[s.day,m.level,m.id];
  };
  const rememberEligibility=()=>{for(const m of s.mercs){
   first(m); if(m.status==='quest')continue;
   for(const [tag,yes] of [['adv',G.canPromote(m)],['master',G.canMaster(m)]]){
    const k=tag+':'+m.id; if(yes&&!eligible.has(k))eligible.set(k,[s.day,s.gold,m.level]);
   }
  }};
  wrap('levelUp',(fn,args)=>{const [m,silent]=args;if(gain&&gain.m===m&&!silent)gain.spent+=G.expToNext(m);const v=call(fn,args);return v;});
  wrap('gainExp',(fn,args)=>{
   const [m,base,,src]=args, source=src||'event',bin=m.level<10?'1-9':m.level<20?'10-19':'20-30+';
   const key=source+'/'+bin, gt=xp[key]??=[0,0,0,0,0,0,0,0,0,0]; // base, mentor, genius, gross, lost, reserve gross, calls, bank in, bank out, level spend
   const mentored=Math.round(base*G.catchUpMul(m,src)), gross=m.trait==='genius'?Math.round(mentored*1.5):mentored;
   const before=m.exp, bankBefore=m.xpBank||0, prev=gain;gain={m,spent:0};let v,lost;
   try{v=call(fn,args);lost=before+bankBefore+gross-gain.spent-m.exp-(m.xpBank||0);}finally{gain=prev;}
   assert(lost>=0&&Number.isFinite(lost),JSON.stringify({lost,src,m:m.id}));
   const co=G.ownCompanies().findIndex(c=>c.id===m.companyId), grp=m.companyId==null?'reserve':co>=3?'four-five':'one-three';
   const row=growthByGroup[grp]??=[0,0,0,0];row[0]+=gross;if(src==='training'){row[1]+=gross;if(rehabilitating===m.id)row[2]+=gross;rehabilitating=null;} row[3]+=lost;
   const bankDelta=(m.xpBank||0)-bankBefore;first(m);
   [base,mentored-base,gross-mentored,gross,lost,m.companyId==null?gross:0,1,Math.max(0,bankDelta),Math.max(0,-bankDelta),Math.max(0,before+bankBefore+gross-m.exp-(m.xpBank||0)-lost)].forEach((a,i)=>gt[i]+=a);
   return v;
  });
  for(const [method,tag,field] of [['promote','adv','adv'],['promoteMaster','master','master']])wrap(method,(fn,args)=>{
   const m=s.mercs.find(m=>m.id===args[0]);const old=m?.[field], money=s.gold;const v=call(fn,args);
   if(m&&!old&&m[field]){
    const k=tag+':'+m.id, e=eligible.get(k)??[s.day,money,m.level];
    (wait[tag]??=[]).push([s.day-e[0],e[1],money,s.day,m.id]);eligible.delete(k);
    firstPromo[tag]??=[s.day,m.level,m.id];first(m);
    promoSpend[tag]+=money-s.gold;promotions[tag]+=vm.runInContext(tag==='adv'?'PROMOTE_COST':'MASTER_COST',ctx)-G.promoteCost(tag==='adv'?1:2);actions.push([s.day,tag,m.id,money,G.weeklyWageTotal()+G.weeklyUpkeepTotal(),s.mercs.length,G.bedsUsed(),G.capacity()]);
   }
   return v;
  });
  const recruit=(key,m)=>recruits[key].push([s.day,m.id,m.level,Math.round(G.parLevel()*100)/100,G.lateFloor(key),G.lateCap(key),key==='ext'?null:G.classTier(m),G.rank().name]);
  wrap('hireUnit',(fn,args)=>{const v=call(fn,args);if(v){if(args[1])recruit('vet',v);first(v);}return v;});
  wrap('hire',(fn,args)=>{const m=s.recruits.find(x=>x.id===args[0]);const v=call(fn,args);if(m&&s.mercs.includes(m)){if(m.elite)recruit('elite',m);first(m);actions.push([s.day,'hire',m.id,s.mercs.length,G.bedsUsed(),G.capacity()]);}return v;});
  wrap('contractCompany',(fn,args)=>{const c=s.market.find(x=>x.id===args[0]);const v=call(fn,args);if(c&&s.companies.includes(c))recruit('ext',c);return v;});
  wrap('upgrade',(fn,args)=>{const k=args[0],b=s.facilities[k];const v=call(fn,args);if(s.facilities[k]>b)(fac[k]??=[]).push([s.facilities[k],s.day]);return v;});
  wrap('facilityCost',(fn,args)=>{
   const v=call(fn,args);
   if(args[0]==='infirmary'&&reserveObserved!==s.day){
    reserveObserved=s.day;const res=G.reserve().filter(m=>!G.isCaptain(m)).length;
    if((arm==='F0r'||!!G.facT().dorm.bedsCo)&&res>=4){
      capOffers.days++;
      if(G.bedsUsed()<G.capacity()&&s.recruits.some(r=>s.gold>G.hireCost(r)+G.weeklyWageTotal()+200))capOffers.eligible++;
    }
   }
   return v;
  });
  wrap('weeklyPayday',(fn,args)=>{
   const g=s.gold,w=G.weeklyWageTotal(),u=G.weeklyUpkeepTotal(),b=G.backPayTotal();
   const reserveCaps=G.reserve().filter(m=>G.isCaptain(m)), reserveWage=reserveCaps.reduce((a,m)=>a+G.wage(m),0);
   payroll={d:s.day,w,u,b,rank:G.rank().name,reserve:reserveCaps.length,reserveWage,balance:g,out:0};
   const v=call(fn,args);payroll.out=g-s.gold;pay.push([s.day,w,u,b,payroll.out]);return v;
  });
  wrap('dispatch',(fn,args)=>{
   const [id,us]=args;const c=s.contracts.find(x=>x.id===id);const old=s.missions.length;
   const list=us.flatMap(u=>{const co=G.company(u.companyId);return co?.own?Array.from(G.availableMembers(co),m=>[m.id,m.fatigue,u.memberIds?.includes(m.id)]):[];});
   const v=call(fn,args);
   if(s.missions.length>old){
    const co=G.ownCompanies()[0], main=us.find(u=>u.companyId===co?.id);if(main){mainActivity.missions++;mainActivity.dispatchHeads+=main.memberIds.length;}
    for(const [,f,included] of list){
    if(included){dispatchFat[0]++;dispatchFat[1]+=f;dispatchFat[2]+=+(f>=50);dispatchFat[3]+=+(f>=80);}
    if(included){fat[0]++;if(f>=50)fat[1]++;if(f>=80)fat[2]++;}
    else if(f>=80)fat[3]++;
   } if(c?.final)finalAttempts++;}
   return v;
  });
  wrap('endGame',(fn,args)=>{const v=call(fn,args);const k=args[0];if(!milestone[k]){milestone[k]=picture();if(k==='salvation')personnel.salvation=details(milestone[k]);}endings.push([k,s.day]);return v;});
  // Capture waits before gear/upgrade decisions and daily injuries at day boundaries;
  // take post-action bed snapshots as a proxy for the bot's length gate.
  wrap('nextDay',(fn,args)=>{
   const n=G.bedsUsed(), cap=G.capacity();bedSample++;bedFull+=+(n>=cap);
   lifecycle();const c=G.ownCompanies()[0];if(c)mainActivity.headDays+=G.members(c).length;
   medical.injuredDays+=s.mercs.filter(m=>m.status==='injured').length;
   medical.restFat80Days+=s.mercs.filter(m=>m.status!=='quest'&&m.fatigue>=80).length;
   const reserve=G.reserve().filter(m=>!G.isCaptain(m)).length;
   facilityDaily.push([s.day,n,cap,reserve,G.trainCeiling(),s.facilities.training,s.facilities.infirmary,s.facilities.dorm,s.gold]);
   if(n<cap&&s.mercs.length>=cap){
    bedBlocked++;
    const wage=G.weeklyWageTotal();
    const recruit=s.recruits.some(r=>s.gold>G.hireCost(r)+wage+200);
    const space=G.ownCompanies().some(co=>!co.missionId&&G.members(co).filter(m=>!G.isCaptain(m)).length+G.reserve().filter(m=>!G.isCaptain(m)).length<G.companySize()-1);
    const affordable=['warrior','archer','cleric','mage','rogue'].some(c=>s.gold>=G.unitHireCost(c,false)+wage+150);
    if(recruit||(space&&affordable))bedPotential++;
   }
   const v=call(fn,args); sampleDay(); rememberEligibility(); return v;
  });
  sampleDay();rememberEligibility();
 },onDay(g){
  if(payroll){weeks.push({...payroll,grossIn:grossWeek,netMission:missionWeek});payroll=null;grossWeek=0;missionWeek=0;}
  injSample++;injDays+=g.state.mercs.filter(m=>m.status==='injured').length;},onOffer(c,us,ch,g){},onBattleOffer(c,us,spec,est,g){
   const key=g.state.day+':'+c.id;if(!seen.has(key)){seen.add(key);add(confirmedOffers,c.level,1);add(bands,est.band,1);}
 },onReport(r){
  const c=r.quest, cls=cat(c,r.outcome), value=r.rep||0;add(rep,cls,value);missionWeek+=r.gold||0;
  if(value>0){repGross+=value;if(c.repMul>1)mid+=value-Math.round(value/c.repMul);}
  const won=r.outcome==='great'||r.outcome==='success';
  add(wins,r.outcome,1);const s=stars[c.level]??=[0,0];s[0]++;s[1]+=+won;
  for(const m of r.members||[])if(m.injury){injN++;injSum+=m.injury;}
 }});
 // Actual net assignments are exhaustive. Only explicit event/hero bonus/mission classes write reputation
 // in this engine; if the event table is lexical in the VM, recover the unique non-mission delta.
 assert.equal(endRep-initialRep,Object.values(repNet).reduce((a,b)=>a+b,0));
 for(const k of ['adv','master'])lostEligible[k]=[...eligible.keys()].filter(x=>x.startsWith(k+':')).length;
 const grossAssigned=Object.values(rep).reduce((a,b)=>a+b,0);
 rep.hero_chapter_bonus=repNet.hero_chapter_bonus||0;rep.minstrel_event=(repNet.minstrel_event||0)+(repNet.other||0);rep.captain_join_bonus=repNet.captain_join_bonus||0;
 rep.other=(repNet.mission||0)-grossAssigned; // floor at zero, all net changes reconcile after this adjustment
 if(payroll)weeks.push({...payroll,grossIn:grossWeek,netMission:missionWeek});
 const ending=result.w2.ending||result.w2.endings?.[0]||null;const endingPic=ending&&milestone[ending.key||ending.kind||ending.type];
 if(endingPic)snap.ending=endingPic;
 if(milestone.salvation)snap.salvation=milestone.salvation;

 snap.last=picture();
 const isT1=!!(snap.actualA?.units[0]?.examTier[2]===4&&snap.actualA.units[0].avg>=20);
 const sv=snap.salvation?.units||[], isT2=sv.length>=3&&sv.slice(0,3).every(u=>u.examTier[2]===4);
 const fiveMaster=sv.length===5&&sv.every(u=>u.examTier[2]===4), isT3=fiveMaster&&sv.every(u=>u.avg>=50);
 const t3Mean=fiveMaster&&sv.every(u=>u.avg>=45)&&sv.reduce((a,u)=>a+u.avg,0)>=250;
 const last=G.state;
 const world={ending:result.w2.ending,endings:result.w2.endings,tiebreak:last.tiebreak||null,ready,held,breakLog,holdNews,holdLog,extinctions,deferSeen,finalSeals:last.seals||{},calamityLog:last.calamityLog||[]};
 const {day,over,completed,failed,fallen,gold,rank,calDay,finalTries}=result;
 assert.equal(finalAttempts,finalTries);
 console.log(JSON.stringify({version:3,seed,mode,arm,personnel,facilityDaily,growthByGroup,promotions,dispatchFat,medical,mainActivity,capOffers,botHash:hash(result),rules,repAt,actualAt,exam,aDays,weeks,world,actualRankDaily,obsRankDaily,levelAny,levelCaptain,peakBank,bankByDay,promoSpend,recruits,day,over,ending,calDay,calamities:(G.state.calamityLog||[]).map(x=>({...x,route:G.state.tiebreak?.collapsed===x.day&&G.state.tiebreak?.f===x.by?'whisper_collapse':x.rebel||x.cause==='rebels'?'rebels':x.cause||'other'})),endings,rank,rankAt,byDay,snap,t1:isT1,t2:isT2,t3:isT3,t3Mean,fiveMaster,rep,repNet,repGross,mid,xp,levelFirst,firstPromo,wait,lostEligible,fac,pay,bed:[bedSample,bedFull,bedBlocked,bedPotential],inj:[injSample,injDays,injN,injSum],fat,goldAt,gold,minGold,finalTries,completed,failed,fallen,wins,stars,bands,confirmedOffers}));
}
