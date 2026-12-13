'use strict';
// Adapt D14's event provenance: exclude ending-day checkCaptains transitions,
// but keep genuine final-return or deputy direct joins. No bot policy changes.
const assert=require('node:assert/strict'),vm=require('node:vm');
const {run}=require('../bot');
const [arm,mode,a,b=a]=process.argv.slice(2), knob=JSON.parse(process.env.SIM_MERIT_KNOBS||'{}');
assert(['battle','roll'].includes(mode)&&Number.isInteger(+a)&&+a>0&&+b>=+a);
if(arm==='off')assert(!knob.on);
else assert(knob.on===true&&['on','no2','no3','no4'].includes(arm));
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
   const spec=vm.runInContext('CAPTAIN_MERIT',ctx);
   assert.equal(spec.on,arm!=='off');
   if(arm.startsWith('no'))assert.deepEqual(JSON.parse(JSON.stringify(spec.tiers[+arm.slice(2)])),JSON.parse(JSON.stringify(spec.tiers[1])));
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
