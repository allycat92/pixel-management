'use strict';
const assert=require('node:assert/strict');
const {run}=require('../bot.js');
const [lo,hi]=process.argv.slice(2).map(Number);
for(let seed=lo;seed<=hi;seed++){
 const seen=new Set(),out={seed,slots:0,aboveRoster:0,aboveAvailable:0,aboveStart:0,unique:0,uniqueAboveRoster:0,returnBattles:0,under:0,cleanWins:0,gateOnly:0,startHeads:null};
 const mods=new Map();
 run(seed,30,'default',{
  resolve:'battle',
  onStart(g){
   const m=g.resolveMission;
   g.resolveMission=function(mi){
    mods.set(mi.contract.id, this.partyMods(this.unitParts(mi.units).allMembers));
    return m.call(this,mi);
   };
  },
  onDay(g){
   const co=g.ownCompanies(),state=g.state;
   const n=Math.max(0,...co.map(c=>g.members(c).length));
   const available=Math.max(0,...co.filter(c=>!c.missionId).map(c=>g.availableMembers(c).filter(m=>m.fatigue<80).length));
   out.startHeads??=n;
   for(const c of state.contracts.filter(c=>!(c.campaign||c.story||c.capStory||c.boss||c.final))){
    out.slots++;out.aboveRoster+=+(c.size>n);out.aboveAvailable+=+(c.size>available);out.aboveStart+=+(c.size>out.startHeads);
    if(!seen.has(c.id)){seen.add(c.id);out.unique++;out.uniqueAboveRoster+=+(c.size>n);}
   }
  },
  onReport(r,g,{Stats,Battle}){
   const b=r.battle;if(!b)return;
   const {spec}=b;
   out.returnBattles++;out.under+=+(spec.need!=null&&spec.heads<spec.need);
   out.cleanWins+=+(r.outcome==='great');
   if(r.outcome==='success'&&spec.need!=null&&spec.heads<spec.need){
    const rec=Battle.run(spec);
    assert.equal(rec.hash,b.hash);
    out.gateOnly+=+(Stats.judge({...spec,heads:spec.need},rec,mods.get(r.quest.id)).outcome==='great');
   }
   mods.delete(r.quest.id);
  }
 });
 console.log(JSON.stringify(out));
}
