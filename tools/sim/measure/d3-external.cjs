'use strict';
// node tools/sim/measure/d3-external.cjs [seeds=96]
// Five-head external company alone, same-Spec threshold with/without only its P2 passive.
// Uses actual muster and fees. Synthetic isolated combat is not a hiring-return model.
const {fixture,Battle,C}=require('./d3-kit.cjs');
const assert=require('node:assert/strict');
const {Game:G,Stats}=C;
const n=+(process.argv[2]||96);
const levels=[10,11,16,20,21,22];
for(const level of levels) for(const [size,cls] of [[4,'warrior'],[5,'archer']]){
 const {g:opp}=fixture(['control','baseline',level]);
 G.setResolve('battle');
 const card=G.state.contracts.find(q=>q.type==='scout')||G.state.contracts[0];
 card.size=5;
 const c=G.makeExtCompany(), id=c.id;
 Object.assign(c,{level,size,maxSize:size,loyalty:60,captain:{...c.captain,cls,look:{...c.captain.look,cls}},specialty:'none',disposition:'gold',...G.extFees(level,size)});
 G.state.companies.push(c);
 const party=[{companyId:id}];
 const planned=G.muster(card,party), ext=planned.groups.find(g=>g.kind==='ext');
 assert.equal(ext.units.length,size);
 assert(ext.units.every(u=>(u.p?.length||0)===(level<=10?0:level<=20?1:2)));
 const groups=[ext,{...opp,kind:'foe',side:1,companyId:65536}];
 const spec={...planned,rule:'field',terrain:'plains',limit:90,groups};
 const k=(.9+c.loyalty*.002)*Stats.KN.EXT_K;
 const without={...ext,units:ext.units.map((u,i)=>({...u,p:undefined,st:Stats.generic(u.cls,c.level,i?'minion':'leader',k)}))};
 if(level<=10)assert.deepEqual(ext.units.map(u=>u.st),without.units.map(u=>u.st));
 function find(group){
  let lo=.04,hi=2.25,values=[];
  for(let i=0;i<7;i++){
   const scale=(lo+hi)/2;
   const other={...groups[1],units:groups[1].units.map(u=>({...u,st:{...u.st,hp:Math.max(1,Math.round(u.st.hp*scale))}}))};
   let w=0;for(let seed=1;seed<=n;seed++)w+=+(Battle.run({...spec,seed,groups:[group,other]}).winner===0);
   values.push([scale,w]);
   if(w>=n/2)lo=scale;else hi=scale;
  }
  return {lo,hi,estimate:(lo+hi)/2,values};
 }
 console.log(JSON.stringify({level,size,cls,id,units:ext.units.map(u=>[u.cls,u.p?.map(p=>p.name)||[]]),
   sign:c.signFee,upkeep:c.upkeep,typicalPower:G.extPower(c,'battle'),
   price125:{sign:Math.round((12+level*9)*size*1.25*1.4),upkeep:Math.round((12+level*9)*size*1.25*.55)},
   on:find(ext),off:find(without)}));
}
