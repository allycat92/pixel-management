'use strict';
// D21 read-only taps; game rules enter solely via their existing VM knobs.
// Based on d20-growth.cjs; no runtime source files are changed.
const assert=require('node:assert/strict'),vm=require('node:vm');
const fs=require('node:fs'),crypto=require('node:crypto');
const {run,makeScript}=require('../bot');
const [mode,arm,which]=process.argv.slice(2);
assert(['battle','roll'].includes(mode)&&['P0','P1','P1k25','P1old','P1past'].includes(arm));
const past=arm==='P1past';
assert(!past||mode==='battle');
assert(!Object.keys(process.env).some(k=>/^SIM_/.test(k)));
if(past)process.env.SIM_W2_PAST_SALVATION='1';
const universe=Array.from({length:past?16:48},(_,i)=>i+1);
const seeds=which?which.split(',').map(Number):universe;
assert(seeds.length&&seeds.every(x=>universe.includes(x))&&new Set(seeds).size===seeds.length);
const level=arm==='P1k25'?{pace:{missionXp:{late:{k:25}}}}:arm==='P1old'?JSON.parse(fs.readFileSync(require.resolve('../profiles/old_growth.json'),'utf8')):null;
const pace=arm==='P0'?'':'var PACE_KNOBS={on:true};';
const script=makeScript(mode==='battle'?['battle.js']:[],pace+(level?'var LEVEL_KNOBS='+JSON.stringify(level)+';':''));
const hash=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
const add=(o,k,v)=>{o[k]=(o[k]||0)+v;};
const avg=a=>a.length?Math.round(a.reduce((s,x)=>s+x,0)/a.length*100)/100:null;
const tiers=(G,ms)=>[0,1,2].map(i=>ms.filter(m=>G.classTier(m)===i).length);
const roster=(G,ms,lead)=>{const v=ms.map(m=>m.level);return {n:ms.length+(lead?1:0),lead:lead?.level??null,avg:avg(v),min:v.length?Math.min(...v):null,max:v.length?Math.max(...v):null,tier:tiers(G,ms),hero:ms.filter(m=>m.hero||m.hcls).length,elite:ms.filter(m=>m.elite).length};};
const cat=(c,outcome)=>!(outcome==='great'||outcome==='success')?'loss_'+outcome:c.final?'final':c.tbHero!=null?'whisper_hunt':c.tbRecruit?'whisper_recruit':c.campaign?'campaign':c.capStory?'captain_story':c.story?'hero_story':c.boss?'boss':c.scourge?'scourge':'ordinary_'+outcome;
for(const seed of seeds){
 const rep={},repNet={},byDay={},rankAt={},snap={},xp={},fac={},pay=[],goldAt={},wait={};let minGold=Infinity,mid=0,repGross=0,injN=0,injSum=0,injDays=0,injSample=0,bedFull=0,bedBlocked=0,bedPotential=0,bedSample=0,fat=[0,0,0,0],finalAttempts=0,levelFirst={},firstPromo={},lostEligible={adv:0,master:0};
 const wins={},stars={},bands={},confirmedOffers={},milestone={},endings=[];const eligible=new Map(),seen=new Set();let gain=null,scope=null,initialRep=null,endRep=null;
 const recruits={vet:[],elite:[],ext:[]}, levelAny={}, levelCaptain={}, targets={}, bankByDay={}, actions=[];
 const promoSpend={adv:0,master:0};let peakBank=0, rules;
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
  if(s.calamityLog?.length&&!snap.calamity)snap.calamity=picture();
 }
 let ranks;
 const result=run(seed,365,'default',{resolve:mode,script,shadow:false,onStart(g,ctx){
  G=g;ranks=Object.fromEntries(Array.from(vm.runInContext('RANKS',ctx),r=>[r.name,r.rep]));
  const s=G.state;
  assert.equal(G.pace(),arm!=='P0');
  const t=G.lvT();rules={pace:G.pace(),curve:t.curve,k:t.missionXp.late.k,bank:t.bank,caps:t.caps};
  assert.equal(t.missionXp.late.k,arm==='P1k25'?25:arm==='P0'||arm==='P1old'?0:40);
  if(arm==='P1old'){
   const old=vm.runInContext('LEVEL_TUNING',ctx);
   for(const k of Object.keys(old).filter(k=>k!=='pace'))assert.equal(JSON.stringify(t[k]),JSON.stringify(old[k]),k);
  }
  const wrap=(name,fn)=>{const old=G[name];if(typeof old!=='function')throw Error('missing '+name);G[name]=function(...args){return fn(old,args);};};
  const call=(fn,args)=>fn.apply(G,args);
  let r0=s.rep, g0=s.gold;initialRep=r0;endRep=r0;minGold=g0;
  Object.defineProperty(s,'rep',{enumerable:true,configurable:true,get:()=>r0,set(v){const delta=v-r0;r0=v;endRep=v;if(delta)add(repNet,scope||'other',delta);}});
  Object.defineProperty(s,'gold',{enumerable:true,configurable:true,get:()=>g0,set(v){g0=v;minGold=Math.min(minGold,v);}});
  const inScope=(key,fn,args)=>{const before=scope;scope=key;try{return call(fn,args);}finally{scope=before;}};
  wrap('resolveMission',(fn,args)=>inScope('mission',fn,args));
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
    promoSpend[tag]+=money-s.gold;actions.push([s.day,tag,m.id,money,G.weeklyWageTotal()+G.weeklyUpkeepTotal(),s.mercs.length,G.bedsUsed(),G.capacity()]);
   }
   return v;
  });
  const recruit=(key,m)=>recruits[key].push([s.day,m.id,m.level,Math.round(G.parLevel()*100)/100,G.lateFloor(key),G.lateCap(key),key==='ext'?null:G.classTier(m),G.rank().name]);
  wrap('hireUnit',(fn,args)=>{const v=call(fn,args);if(v){if(args[1])recruit('vet',v);first(v);}return v;});
  wrap('hire',(fn,args)=>{const m=s.recruits.find(x=>x.id===args[0]);const v=call(fn,args);if(m&&s.mercs.includes(m)){if(m.elite)recruit('elite',m);first(m);actions.push([s.day,'hire',m.id,s.mercs.length,G.bedsUsed(),G.capacity()]);}return v;});
  wrap('contractCompany',(fn,args)=>{const c=s.market.find(x=>x.id===args[0]);const v=call(fn,args);if(c&&s.companies.includes(c))recruit('ext',c);return v;});
  wrap('upgrade',(fn,args)=>{const k=args[0],b=s.facilities[k];const v=call(fn,args);if(s.facilities[k]>b)(fac[k]??=[]).push([s.facilities[k],s.day]);return v;});
  wrap('weeklyPayday',(fn,args)=>{const g=s.gold,w=G.weeklyWageTotal(),u=G.weeklyUpkeepTotal(),b=G.backPayTotal();const v=call(fn,args);pay.push([s.day,w,u,b,g-s.gold]);return v;});
  wrap('dispatch',(fn,args)=>{
   const [id,us]=args;const c=s.contracts.find(x=>x.id===id);const old=s.missions.length;
   const list=us.flatMap(u=>{const co=G.company(u.companyId);return co?.own?Array.from(G.availableMembers(co),m=>[m.id,m.fatigue,u.memberIds?.includes(m.id)]):[];});
   const v=call(fn,args);
   if(s.missions.length>old){for(const [,f,included] of list){
    if(included){fat[0]++;if(f>=50)fat[1]++;if(f>=80)fat[2]++;}
    else if(f>=80)fat[3]++;
   } if(c?.final)finalAttempts++;}
   return v;
  });
  wrap('endGame',(fn,args)=>{const v=call(fn,args);const k=args[0];if(!milestone[k])milestone[k]=picture();endings.push([k,s.day]);return v;});
  // Capture waits before gear/upgrade decisions and daily injuries at day boundaries;
  // take post-action bed snapshots as a proxy for the bot's length gate.
  wrap('nextDay',(fn,args)=>{
   const n=G.bedsUsed(), cap=G.capacity();bedSample++;bedFull+=+(n>=cap);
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
 },onDay(g){injSample++;injDays+=g.state.mercs.filter(m=>m.status==='injured').length;},onBattleOffer(c,us,spec,est,g){
   const key=g.state.day+':'+c.id;if(!seen.has(key)){seen.add(key);add(confirmedOffers,c.level,1);add(bands,est.band,1);}
 },onReport(r){
  const c=r.quest, cls=cat(c,r.outcome), value=r.rep||0;add(rep,cls,value);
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
 const ending=(past?result.w2.endings?.find(e=>e.key==='salvation'):null)||result.w2.ending||result.w2.endings?.[0]||null;const endingPic=ending&&milestone[ending.key||ending.kind||ending.type];
 if(endingPic)snap.ending=endingPic;
 if(milestone.salvation)snap.salvation=milestone.salvation;
 if(past&&snap.salvation){
  // All first-hit dates are retained, so report days after the actual salvation checkpoint if reached.
  snap.salvationDay=snap.salvation.day;
 }
 snap.last=picture();
 const isT1=!!(snap.A?.units[0]?.tier[2]===4&&snap.A.units[0].avg>=20);
 const isT3=!!(snap.ending?.units.length===5&&snap.ending.units.every(co=>co.tier[2]===4&&co.avg>=50));
 const {day,over,completed,failed,fallen,gold,rank,calDay,finalTries}=result;
 assert.equal(finalAttempts,finalTries);
 console.log(JSON.stringify({seed,mode,arm,past,botHash:hash(result),rules,targets,peakBank,bankByDay,promoSpend,recruits,actions,levelAny,levelCaptain,day,over,ending,calDay,calamities:(G.state.calamityLog||[]).map(x=>({...x,route:G.state.tiebreak?.collapsed===x.day&&G.state.tiebreak?.f===x.by?'whisper_collapse':x.rebel||x.cause==='rebels'?'rebels':x.cause||'other'})),endings,rank,rankAt,byDay,snap,t1:isT1,t3:isT3,rep,repNet,repGross,mid,xp,levelFirst,firstPromo,wait,lostEligible,fac,pay,bed:[bedSample,bedFull,bedBlocked,bedPotential],inj:[injSample,injDays,injN,injSum],fat,goldAt,gold,minGold,finalTries,completed,failed,fallen,wins,stars,bands,confirmedOffers}));
}
