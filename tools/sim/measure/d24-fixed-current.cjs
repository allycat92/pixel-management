'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const [kind,fixtureFile,knobFile,sample0,seedStart0]=process.argv.slice(2);
assert(['baseline','duels','raidgrid','forced'].includes(kind));
const n=Number(sample0||24),first=Number(seedStart0||1);
const f=JSON.parse(fs.readFileSync(fixtureFile,'utf8'));
assert(f.groups?.length===4&&f.contract?.kings&&n>=8&&n<=96);
const {makeScript,mulberry}=require('../bot');
const M=Object.create(Math);M.random=mulberry(24);
const ctx=vm.createContext({console,Math:M,localStorage:{setItem(){},getItem(){return null;}}});
makeScript(['battle.js'], 'var PACE_KNOBS = { on: true, rule: 4 };').runInContext(ctx);
const {G,B,S}=vm.runInContext('({G:Game,B:Battle,S:Stats})',ctx);
G.newGame();assert.equal(G.state.paceRule,4);
const keys=['KINGS_LV','KING_K','ELITE_K','RAID_BOSS_K','RAID_BOSS_HP','RAID_KING_K'];
const defaults=Object.fromEntries(keys.map(k=>[k,S.KN[k]]));
const custom=knobFile?JSON.parse(fs.readFileSync(knobFile,'utf8')):{};
function tune(overrides){Object.assign(S.KN,defaults,custom,overrides);}
function cOf(seed){return {...f.contract,bseed:seed};}
function prod(c){return G.kingsSpec(c,f.groups,null,G.contractSalt(c),null);}
function timedRun(spec) {const t=performance.now(),rec=B.run(spec);return {rec,ms:performance.now()-t};}
function stats(spec,rec){
 const result={};let i=0;
 for(const group of spec.groups)for(const u of group.units){
  const a=rec.units[i++];if(group.side!==0||u.recruit)continue;
  const k=u.cls||'unknown',x=result[k]??=[0,0,0,0,0,0,0];
  x[0]++;x[1]+=a[3];x[2]+=a[4];x[3]+=a[5];x[4]+=a[6];x[5]+=+(a[0]===1);x[6]+=+(a[3]===0&&a[6]===0);
 }
 return result;
}
function lite(sp,x){const r=x.rec;return {won:r.winner===0,t:r.t,end:r.end,ms:x.ms,byClass:stats(sp,r)};}
function full(seed){
 const c=cOf(seed),spec=prod(c),report={};
 const parts=Array.from(spec.kings.duels,d=>{
   const x=timedRun(d.spec);return {...lite(d.spec,x),slot:d.slot};
 });
 const started=performance.now(),out=G.kingsResolve({contract:c,spec},report,{}),elapsed=performance.now()-started,rf=report.final;
 const raid=rf.raid?lite(rf.raid.spec,{rec:out.rec,ms:null}):null;
 const raidMs=raid?timedRun(rf.raid.spec):null;
 if(raid)raid.ms=raidMs.ms;
 assert(!raidMs||raidMs.rec.hash===rf.raid.hash);
 return {seed,actual:rf.joined,down:rf.downNow,duels:parts,raid,totalMs:elapsed,won:out.verdict.won,outcome:out.verdict.outcome};
}
function raid(c,joined){
 const prod0=prod(c);
 return G.raidSpec(c,f.groups,joined,{v:1,rule:'field',limit:prod0.limit,lv:prod0.lv,k:1,terrain:prod0.terrain,bm:1,kind:prod0.kind},G.contractSalt(c));
}
const interval=[...Array(n)].map((_,i)=>first+i);
if(kind==='baseline'){
 tune({});console.log(JSON.stringify({kind,mean:f.mean,day:f.day,root:f.root,cal:f.contract.target,knobs:custom,round:interval.map(full)}));
}else if(kind==='forced'){
 tune({});
 const round=interval.map(seed=>{const c=cOf(seed);return [0,1,2,3,4].map(k=>{
  const join=[0,1,2,3].map(i=>(seed+i)%4).slice(0,k),spec=raid(c,join);
  return {...lite(spec,timedRun(spec)),join};});});
 console.log(JSON.stringify({kind,mean:f.mean,day:f.day,root:f.root,cal:f.contract.target,knobs:custom,round}));
}else if(kind==='duels'){
 const rows=[];
 for(const elite of [1.15,1.3,1.5,1.7])for(const factor of [.55,.70,.85,1.,1.15,1.3,1.5]){
  const KING_K=defaults.KING_K.map(k=>+(k*factor).toFixed(3));
  tune({ELITE_K:elite,KING_K});
  const wins=[0,0,0,0],time=[0,0,0,0];
  for(const seed of interval)for(const d of prod(cOf(seed)).kings.duels){const r=B.run(d.spec);wins[d.slot]+=+(r.winner===0);time[d.slot]+=+(r.end==='time');}
  rows.push({elite,factor,KING_K,wins,time});
 }
 console.log(JSON.stringify({kind,mean:f.mean,day:f.day,cal:f.contract.target,root:f.root,n,rows}));
}else{
 const rows=[];
 for(const k of (process.env.D24_BOSS_GRID||'2.8,3.4,4,4.6').split(',').map(Number))for(const hp of [.80,1,1.18])for(const rk of [1,1.3,1.55]){
  tune({RAID_BOSS_K:k,RAID_BOSS_HP:hp,RAID_KING_K:rk});
  const wins=[0,0,0,0,0],time=[0,0,0,0,0];
  for(const seed of interval)for(let j=0;j<=4;j++){
   const join=[0,1,2,3].map(i=>(seed+i)%4).slice(0,j),spec=raid(cOf(seed),join),r=B.run(spec);
   wins[j]+=+(r.winner===0);time[j]+=+(r.end==='time');
  }
  rows.push({k,hp,rk,wins,time});
 }
 console.log(JSON.stringify({kind,mean:f.mean,day:f.day,cal:f.contract.target,root:f.root,n,rows}));
}
