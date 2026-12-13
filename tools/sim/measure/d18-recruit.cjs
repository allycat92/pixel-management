'use strict';
// D18 isolated QA: true join calls and provenance; only one optional threshold in the VM.
const assert=require('node:assert/strict'),vm=require('node:vm');
const {run}=require('../bot');
const [arm,a,b=a]=process.argv.slice(2),mode='battle';
const changes={monster22:['crusader','stat','monster',25,22],church40:['crusader','standing','church',35,40],adv7:['arbalest','adv',null,8,7]};
assert((arm==='stock'||Object.hasOwn(changes,arm))&&Number.isInteger(+a)&&+a>0&&+b>=+a);
function sample(seed){
 let g,keys,tiers,last={},event={},phase={},gold={},joined=[],roll={},terminal=null;const rollBand=new Map();
 function watch(g,from){
  const s=g.state;
  if(s.ending)terminal=s.day;
  for(const k of keys){
   const cs=s.captains[k];
   if(last[k]!==cs.status){event[k].push([s.day,cs.status,from,!!s.ending,cs.why??null]);last[k]=cs.status;}
  }
  for(const [p,x] of Object.entries(s.phases))if(x==='open')phase[p]??=s.day;
 }
 const r=run(seed,365,'default',{
  resolve:mode,shadow:false,
  onStart(game,ctx){
   g=game;const defs=vm.runInContext('CAPTAIN_CHALLENGES',ctx);keys=Object.keys(defs);assert.equal(keys.length,30); // 12-04 갈림길 3:3 새 대장 넷 (24→28), 교단 둘 더 (28→30, plan §22)
   tiers=Object.fromEntries(keys.map(k=>[k,defs[k].tier]));event=Object.fromEntries(keys.map(k=>[k,[]]));
   assert.equal(vm.runInContext('CAPTAIN_MERIT.on',ctx),false);
   if(arm!=='stock'){
    const [key,type,filter,pre,next]=changes[arm];
    const cd=defs[key].conds.find(x=>x.t===type&&(filter===null||x.k===filter||x.f===filter));
    assert.equal(cd.min,pre);cd.min=next;
   }
   for (const name of ['checkCaptains','tbRestoreCaptain']){
    const orig=g[name];g[name]=function(...args){watch(this,name+':before');const val=orig.apply(this,args);watch(this,name);return val;};
   }
   const join=g.captainJoin;
   g.captainJoin=function(key,...args){
    watch(this,'join:before');
    const s=this.state,beds=this.bedsUsed(),cash=s.gold,rep=s.rep,gear=s.inventory.length,old=s.mercs.length;
    const reward=this.captainMerit(key),from=s.captains[key].status, p=this.captainPhase(key);
    const base=Math.max(p?p.level:2,this.rankIndex()*2+2);
    const val=join.call(this,key,...args);
    if(s.mercs.length===old&&s.captains[key].status==='lost'){watch(this,'join');return val;} // apart: 맞수가 먼저 합류해 떠남 (97bb61a 뒤, 총괄 12-04)
    const [captain,...free]=s.mercs.slice(old);
    assert(captain&&this.isCaptain(captain));assert.equal(this.bedsUsed()-beds,free.length);
    assert.equal(s.rep-rep,reward.rep);
    assert.equal(s.inventory.length-gear,+!!reward.gear);
    assert.equal(free.length+ +(s.gold>cash),reward.vet); assert(free.every(v=>v.meritVet===1));
    joined.push({key,tier:tiers[key],day:s.day,from,level:captain.level,base,vet:free.length,vetCash:s.gold-cash,gear:s.inventory.length-gear,rep:s.rep-rep});
    watch(this,'join');return val;
   };
   if(mode==='roll'){
    const dispatch=g.dispatch;
    g.dispatch=function(id,units,...rest){
     const c=this.state.contracts.find(x=>x.id===id), n=this.state.missions.length;
     const band=c?this.forecast(this.muster(c,units)).band:null;
     const z=dispatch.call(this,id,units,...rest);
     if(this.state.missions.length>n&&band!=null)rollBand.set(id,band);
     return z;
    };
   }
   watch(g,'start');
  },
  onDay(g){watch(g,'day');if([60,90,120].includes(g.state.day))gold[g.state.day]=g.state.gold;},
  onReport(r,g){if(mode==='roll'&&rollBand.has(r.quest.id)){
   const b=rollBand.get(r.quest.id); const t=roll[b]??=[0,0];
   t[0]+=+(r.outcome==='great'||r.outcome==='success');t[1]++;
  }}
 });
 watch(g,'end');
 if([60,90,120].includes(r.day))gold[r.day]=r.gold;
 const phases=JSON.parse(JSON.stringify(phase));
 const band=mode==='battle'?Object.fromEntries(Object.entries(r.battle.byBand).map(([k,t])=>[k,[t[1],t[0]]])):roll;
 return {seed,arm,mode,terminal,event,tiers,phases,joined,gold,band,
  end:{day:r.day,kind:r.w2.ending?.key||r.over||'running',cal:r.calDay||null,gold:r.gold,rankAt:r.rankAt}};
}
for(let i=+a;i<=+b;i++)console.log(JSON.stringify(sample(i)));
