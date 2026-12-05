'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm');
const seed=+process.argv[2];assert(Number.isInteger(seed)&&seed>0);
process.env.SIM_PACE_KNOBS='{"on":true,"rule":5}';
const {run}=require('../bot');
const keys={
 support:{C0:{},AllyDown:{CHAMP_ALLY:1.15},AllyUp:{CHAMP_ALLY:1.45},CaptainDown:{CHAMP_K:[1.45,2.2]},HeroDown:{CHAMP_KH:1.75}},
 lead:{C0:{},LvDown:{CHAMP_LV:[27,39]},LvUp:{CHAMP_LV:[33,45]},CaptainDown:{CHAMP_K:[1.45,2.2]},HeroDown:{CHAMP_KH:1.75}},
 capital:{C0:{},CapDown:{CAP_K:1.3},CapUp:{CAP_K:1.7},CaptainDown:{CHAMP_K:[1.45,2.2]},HeroDown:{CHAMP_KH:1.75}}
};
const result={seed,rows:[]};const got=new Set();
run(seed,500,'default',{resolve:'battle',shadow:false,onBattleOffer(q,u,sp,est,G,ctx){
 if(q.final||!q.campaign?.champ)return;
 const k=q.campaign.capital?(q.campaign.lead?'capitalLead':'capitalSupport'):(q.campaign.lead?'lead':'support');
 if(got.has(k))return;
 got.add(k);
 const K=vm.runInContext('Stats.KN',ctx), B=vm.runInContext('Battle',ctx);
 const row={k,day:G.state.day,id:q.id,rank:G.rank().name,slots:q.campaign.slots,champs:sp.groups.map(g=>[g.kind,g.side,g.champ?g.units.filter(x=>x.unique).length:0]),variants:{}};
 result.rows.push(row);
 if(k.endsWith('Support')||k==='support')assert.equal(row.slots,1);
 const variants=keys[k.startsWith('capital')?'capital':k];
 for(const [label,knobs] of Object.entries(variants)){
  const old=Object.fromEntries(Object.keys(knobs).map(key=>[key,K[key]]));
  try{
   Object.assign(K,knobs);
   const spec=label==='C0'?sp:G.muster(q,u);
   const e=label==='C0'?est:G.forecast(spec);const r=B.run(spec);
   row.variants[label]=[e.band,+e.R.toFixed(4),r.winner===0,r.t,r.end];
  }finally{Object.assign(K,old);}
 }
}});
console.log(JSON.stringify(result));
