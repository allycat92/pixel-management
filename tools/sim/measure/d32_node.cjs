'use strict';
// node tools/sim/measure/d32_node.cjs <off|scout> <seed> <rep> <out> [days=400] [measure|control|profile] [past-salvation]
// Timing wrappers live only in this Node process. No game files, save contents, RNG or result rules change.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { performance } = require('node:perf_hooks'), { createHash } = require('node:crypto');
const [mode, seedArg, repArg, out, daysArg='400', job='measure', policy='native'] = process.argv.slice(2);
const seed=Number(seedArg),rep=Number(repArg),days=Number(daysArg);
if (!['off','scout'].includes(mode)||!['measure','control','profile'].includes(job)||!['native','past-salvation'].includes(policy)||!Number.isInteger(seed)||!Number.isInteger(days)||!out) throw Error('usage: off|scout seed rep out [days] [measure|control|profile] [past-salvation]');
for(const k of Object.keys(process.env))if(k.startsWith('SIM_'))delete process.env[k];
process.env.SIM_UNIT_KNOBS=process.env.SIM_PACE_KNOBS='{"on":true}';
if(mode==='scout'){process.env.SIM_SCOUT_KNOBS='{"on":true}';process.env.SIM_SCOUT_BOT='base';}
if(policy==='past-salvation')process.env.SIM_W2_PAST_SALVATION='1';
const { run }=require('../bot.js');
const time=()=>performance.now(), rows=[], loadSizes={}, reports=[];
const milestones=new Set([1,30,60,120,180,240,300,320,340,360,380,400,401]);
let row=null, mission=null, qKind='', finalStage=0, saved='', sizeSample='', scopesByDay=false, latestAt=0;
const un=()=>Object.create(null);
function wrap(obj,key,f){const orig=obj[key];if(typeof orig!=='function')throw Error('no '+key);obj[key]=function(...args){return f.call(this,orig,args);};}
function take(fn,key,args){const t=time();try{return fn.apply(this,args);}finally{const dt=time()-t;if(scopesByDay){const q=row.scope[key]??=[0,0];q[0]+=dt;q[1]++;}}}
function sizeKeys(raw){const parts=JSON.parse(raw);return Object.fromEntries(Object.entries(parts).map(([key,v])=>{const t=JSON.stringify(v);return [key,[Buffer.byteLength(t),t.length]];}).sort((a,b)=>b[1][0]-a[1][0]));}
function kind(G,q){
 if(q.final)return 'final';
 if(q.boss)return 'regional';
 if(q.annih || (q.campaign && (q.campaign.annih || G.war(q.campaign.attacker,q.campaign.defender)?.annih)))return 'annihilation';
 if(q.type==='siege'||q.campaign?.capital||/(공성|요새 공략|성벽 수비)/.test(q.title))return 'siege';
 if(q.campaign)return 'campaign';
 if(q.story||q.capStory||q.tbHero!=null)return 'story';
 return 'ordinary';
}
function modelStamp(s){return {wars:Object.values(s.wars||{}).filter(w=>w&&!(w.end||w.ended)).length,calamity:s.calamity||null,annih:!!(s.annih&&!s.annih.end),reports:s.pendingReports.length};}
function install(G,ctx){
 const mem=ctx.localStorage.setItem;
 ctx.localStorage.setItem=function(k,v){if(k==='pixel-guild-save-v4')saved=v;return mem.call(this,k,v);};
 for(const name of ['worldDaily','worldWeekly','checkFinalBattle','checkCaptains','checkHeroes','checkBosses','fillContracts','scoutDaily','weeklyPayday','checkFactionRewards','gateDaily','nearBoardCheck','capPityCheck','raidSpec','kingsResolve','save']){
  wrap(G,name,function(fn,args){return row?take.call(this,fn,name,args):fn.apply(this,args);});
 }
 wrap(G,'resolveMission',function(fn,args){
  if(!row)return fn.apply(this,args);
  const m=args[0],q=m.contract;mission=m;qKind=kind(this,q);finalStage=0;
  const at=row.fights.length,g0=row.scope.raidSpec?.[0]||0,t=time();
  try{return fn.apply(this,args);}finally{
   const dt=time()-t;
   row.returns.push([q.id,q.type,q.title,qKind,dt,row.fights.length-at,(row.scope.raidSpec?.[0]||0)-g0,q.campaign?.id??null]);
   mission=null;qKind='';
  }
 });
 wrap(ctx.Battle,'run',function(fn,args){
  if(!row||!mission)return fn.apply(this,args);
  const stage=mission.spec?.kings?qKind==='final'?(finalStage<mission.spec.kings.duels.length?'duel':'raid'):'':qKind==='final'?'leader':'';
  finalStage++;
  const t=time(), r=fn.apply(this,args), ms=time()-t,s=args[0],m=mission;
  const real=[0,0],all=[0,0],groups=[0,0];
  for(const g of s.groups){groups[g.side]++;all[g.side]+=g.units.length;for(const u of g.units)if(!u.recruit)real[g.side]++;}
  row.fights.push({id:m.contract.id,title:m.contract.title,kind:stage||qKind,ms,ticks:r.ticks,t:r.t,hash:r.hash,groups,all,real,end:r.end,winner:r.winner});
  return r;
 });
 wrap(G,'nextDay',function(fn,args){
  const s=this.state,from=s.day;
  // End-to-end call starts after creating out-of-band counters, no output/size conversion within the measurement.
  row={from,to:null,scope:un(),returns:[],fights:[],before:modelStamp(s)};saved='';scopesByDay=true;
  const active=row, t=time();let v;
  try{v=fn.apply(this,args);}finally{
   active.ms=time()-t;active.to=s.day;scopesByDay=false;row=null;
   active.after=modelStamp(s);
   if(saved){
    active.bytes=Buffer.byteLength(saved);active.units16=saved.length;
    if(active.bytes>latestAt){sizeSample=saved;latestAt=active.bytes;}
    if(milestones.has(active.to))loadSizes[active.to]=sizeKeys(saved);
    if(active.to===300 && rep===1 && seed===1 && mode==='scout')fs.writeFileSync(path.join(out,'scout-1-D300.json'),saved);
   }
   rows.push(active);
  }
  return v;
 });
}
fs.mkdirSync(out,{recursive:true});
const onset=time();
const result=run(seed,days,'all',{resolve:'battle',onStart:job==='control'?undefined:install,onReport(r,G){
 reports.push([G.state.day,r.quest.id,r.outcome,r.gold,r.rep,r.battle?.hash??null,r.final?.duels?.map(d=>d.hash)??null,r.final?.raid?.hash??null]);
}});
const sha=x=>createHash('md5').update(JSON.stringify(x)).digest('hex');
const payload={mode,seed,rep,days,job,policy,elapsedMs:time()-onset,node:process.version,cpu:os.cpus()[0]?.model,platform:process.platform,
 digest:sha(result),reportDigest:sha(reports),lastDay:result.day,over:result.over,lastGold:result.gold,numReports:reports.length,rows,loadSizes,topKeys:!sizeSample?null:sizeKeys(sizeSample)};
const name=path.join(out,[job,mode,seed,rep].join('-')+'.json'),tmp=name+'.tmp';fs.writeFileSync(tmp,JSON.stringify(payload));fs.renameSync(tmp,name);
console.log([job,mode,seed,rep,result.day,result.over,payload.digest,payload.reportDigest,Math.round(payload.elapsedMs)].join(' '));
