'use strict';
// Test-only bunch of cast requests: reuse the native #650 frozen encounter,
// repeat several current captains and record the new engine-generated hash.
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const {makeScript}=require('../bot');
const [source,dest]=process.argv.slice(2),data=JSON.parse(fs.readFileSync(source,'utf8'));
const c=vm.createContext({console});makeScript(['battle.js']).runInContext(c);
const report=data.reportSlot.item,b=report.battle,groups=b.spec.groups;
const sourceUnits=groups.filter(g=>g.side===0).flatMap(g=>g.units.filter(u=>['windhunter','shadowlord'].includes(u.capKey)));
assert.equal(sourceUnits.length,2);
let best=null;
for(let num=6;num<=10;num+=2)for(let seed=b.spec.seed;seed<b.spec.seed+50;seed++){
 let copies=num;
 const sim={...b.spec,seed,groups:groups.map(g=>({...g,units:g.units.map((u,i)=>{
   if(g.side!==0||i===0||copies<=0)return u;
   const lead=sourceUnits[copies%2],n=num-copies+1;copies--;
   return {...lead,id:u.id,leader:false,aide:false,look:{...lead.look},named:'시험'+n,st:{...u.st},p:[]};
 })}))};
 const rec=c.Battle.run(sim);
 if(rec.ults.length<5)continue;
 const last=rec.ults.at(-1).t,close=rec.ults.filter(u=>rec.t-u.t<4).length;
 const burst=rec.ults.filter(u=>last-u.t<2).length;
 const score=close*10+burst*3-(rec.t-last);
 if(!best||score>best.score)best={sim,rec,score,num};
 if(score>61)break;
}
assert(best&&best.rec.winner===0);
b.spec=best.sim;
b.hash=best.rec.hash;
b.ults=best.rec.ults.map(u=>({s:u.s,k:u.k,n:best.sim.groups.flatMap(g=>g.units)[u.i].named,t:u.t}));
fs.writeFileSync(dest,JSON.stringify(data));
console.log(JSON.stringify({seed:best.sim.seed,hash:b.hash,ults:b.ults,end:best.rec.t,copies:best.num}));
