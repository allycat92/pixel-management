'use strict';
// Observation-only hooks around the stock bot. One immutable receipt per seed.
const assert=require('node:assert/strict'),vm=require('node:vm');
const {run}=require('../bot');
const [arm,mode,a,b=a]=process.argv.slice(2);
assert(['off','on'].includes(arm)&&['roll','battle'].includes(mode)&&Number.isInteger(+a)&&+b>=+a);
function sample(seed){
 let game,tiers;
 const hits=new Set(),milestones={10:{},20:{}},first={promote:null,L20:null},hires=[],joined=[],gold={}, 
       wage={bill:0,knownPaid:0,scheduled:0,short:0},startCount={},battles={n:0,wins:0};
 let hiring=false;
 function observe(g,m,reportedDay=g.state.day){
  if(!g.isOrdinaryUnit(m))return;
  if(m.level===20)first.L20??=reportedDay;
  if(!Object.hasOwn(milestones,m.level))return;
  const hash=m.id+':'+m.level;if(hits.has(hash))return;hits.add(hash);
  const cell=milestones[m.level][m.apt||'C']??=[0,0,0,0,0,0];
  cell[0]++;['str','dex','int','maxHp'].forEach((k,i)=>cell[i+1]+=m[k]);
  cell[5]+=g.power(m);
 }
 const r=run(seed,365,'default',{
  resolve:mode, shadow:false,
  onStart(G,ctx){
   game=G; assert.equal(!!G.state.unitRule,arm==='on');
   tiers=JSON.parse(vm.runInContext('JSON.stringify(Object.fromEntries(Object.entries(CAPTAIN_CHALLENGES).map(([k,x])=>[k,x.tier])))',ctx));
   assert.equal(Object.keys(tiers).length,30);
   for(const m of G.state.mercs.filter(m=>G.isOrdinaryUnit(m)))startCount[m.apt||'C']=(startCount[m.apt||'C']||0)+1;
   const realHire=G.hireUnit;
   G.hireUnit=function(...args){
    const was=this.state.gold;let u;hiring=true;
    try{u=realHire.apply(this,args)}finally{hiring=false}
    if(u&&typeof u==='object'&&this.state.mercs.includes(u)){
     assert(this.isOrdinaryUnit(u));const paid=was-this.state.gold;
     assert(paid>=0 && paid===this.unitHireCost(...args));
     if(arm==='on')assert('EDCBAS'.includes(u.apt));else assert(!u.apt&&u.trait==='none');
     hires.push([u.id,this.state.day,u.cls,u.level,u.apt||'C',u.trait||'none',paid,this.hireCost(u),this.wage(u)]);
     observe(this,u);
    }return u;
   };
   const level=G.levelUp;
   G.levelUp=function(m,...args){
    const y=level.call(this,m,...args); if(hiring||this.state.mercs.includes(m))observe(this,m);return y;
   };
   const promote=G.promote;
   G.promote=function(id,...args){
    const m=this.state.mercs.find(x=>x.id===id);const old=m?.adv;
    const y=promote.call(this,id,...args);if(this.isOrdinaryUnit(m)&&!old&&m.adv)first.promote??=this.state.day;return y;
   };
   const payday=G.weeklyPayday;
   G.weeklyPayday=function(...args){
    const u=this.state.mercs.filter(m=>this.isOrdinaryUnit(m));
    const w=u.reduce((a,m)=>a+this.wage(m),0), total=this.paydayTotal();
    wage.bill+=w;wage.scheduled++;
    if(this.state.gold>=total)wage.knownPaid+=w+u.reduce((a,m)=>a+(m.owed||0),0);else wage.short++;
    return payday.apply(this,args);
   };
   const join=G.captainJoin;
   G.captainJoin=function(key,...args){
    const n=this.state.mercs.length,y=join.call(this,key,...args);
    if(Object.hasOwn(tiers,key)&&this.state.mercs.slice(n).some(u=>this.isCaptain(u)&&u.cap===key))joined.push([key,tiers[key],this.state.day]);
    return y;
   };
  },
  onDay(G){
   const d=G.state.day;if([60,90,120].includes(d))gold[d]=G.state.gold;
   for(const m of G.state.mercs)observe(G,m,d);
  },
  onReport(r){if(!r.battle)return;battles.n++;battles.wins+=+(r.outcome==='great'||r.outcome==='success');}
 });
 for(const d of [60,90,120])if(Object.hasOwn(r.goldAt,d))gold[d]=r.goldAt[d];
 if([60,90,120].includes(r.day))gold[r.day]=r.gold;
 const rosterWage=game.state.mercs.filter(m=>game.isOrdinaryUnit(m)).reduce((a,m)=>a+game.wage(m),0);
 return {seed,arm,mode,gold,day:r.day,ending:r.w2.ending?.key||r.over||'running',first,hires,joined,tiers,startCount,milestones,wage,rosterWage,battles,completed:r.completed,failed:r.failed};
}
for(let seed=+a;seed<=+b;seed++)console.log(JSON.stringify(sample(seed)));
