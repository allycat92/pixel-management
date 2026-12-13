'use strict';
// node tools/sim/measure/d4-specs.cjs SEED_LO SEED_HI [days=180]
// Keep representative first-seen offers across tactical bands and age plus
// a sample of actual sent specs. Rising tactics bands are not survival rates.
const {run,mulberry}=require('../bot');
const [lo,hi,days=180]=process.argv.slice(2).map(Number);
for(let seed=lo;seed<=hi;seed++){
 const rng=mulberry(seed^0x41d04), seen=new Set(), pools={}, sent=[];
 let reportN=0;
 const add=(pool,row,cap)=>{pool.n++;if(pool.rows.length<cap)pool.rows.push(row);else{const i=Math.floor(rng()*pool.n);if(i<cap)pool.rows[i]=row;}};
 run(seed,days,'default',{resolve:'battle',shadow:false,
  onBattleOffer(c,units,spec,est,G){
   if(seen.has(c.id)||!spec.groups.some(g=>g.kind==='own'&&g.units[0]?.capKey))return;
   seen.add(c.id);
   const d=G.state.day,k=est.band+':'+(d<=60?'early':'late');
   const p=pools[k]??={n:0,rows:[]};
   add(p,{seed,source:'offer',day:d,id:c.id,stars:c.level,kind:spec.kind,band:est.band,R:est.R,spec},4);
  },
  onReport(r,G){
   if(!r.battle?.spec||reportN++%5!==0)return;
   sent.push({seed,source:'sent',day:G.state.day,id:r.quest.id,stars:r.quest.level,kind:r.battle.spec.kind,band:r.battle.band,R:r.battle.R,
      rec:r.battle.ults||[],spec:r.battle.spec,hash:r.battle.hash});
  }});
 console.log(JSON.stringify({seed,pools:Object.values(pools).flatMap(p=>p.rows),sent}));
}
