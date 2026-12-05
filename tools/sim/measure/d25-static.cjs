'use strict';
const vm=require('node:vm'),{makeScript,mulberry}=require('../bot.js');const assert=require('node:assert/strict');
const R=Object.create(Math);R.random=mulberry(2555);
const ctx=vm.createContext({console,Math:R,localStorage:{setItem(){},getItem(){return null;}}});
const z=+(process.env.D25_GV120||2.5);
assert(z>=1.3&&z<=2.5);
const uKnobs={on:true,...(z===2.5?{}:{curve:[[0,0.5],[60,1],[100,1.3],[120,z]]})};
makeScript(['battle.js'],'var PACE_KNOBS={on:true}, UNIT_KNOBS='+JSON.stringify(uKnobs)+';').runInContext(ctx);
const {G,T,C,CC,CH,P,M,U,N,FT}=vm.runInContext('({G:Game,T:Stats,C:CLASSES,CC:CAPTAIN_CLASSES,CH:CAPTAIN_CHALLENGES,P:PROMOTIONS,M:MASTERS,U:UNIT_RULES,N:NAT_TRAITS,FT:QUEST_TYPES})',ctx);
G.newGame();assert.equal(G.state.unitRule,2);G.setResolve('battle');
const state=G.state;
const clean=m=>{m.equip={weapon:null,armor:null,trinket:null};m.fatigue=0;m.morale=67;m.trait='none';m.trait2=null;m.trait3=null;return m;};
const raw=m=>T.sheet(m,{}).raw;
const at=(m,L,r)=>{while(m.level<L)G.levelUp(m,true,r);return m;};
function unit(cls,v,L,adv,mas,trait='none'){
 const r=mulberry(256);const m=clean(G.makeUnit(cls,1,r,{gv:v,trait:'none',trait2:null}));
 m.trait2=trait==='none'?null:trait;
 if(!adv)return at(m,L,r);
 G.applyPromotion(at(m,10,r),adv.key);
 G.applyMaster(at(m,20,r),mas.key);
 return at(m,L,r);
}
const read=m=>{const x=T.sheet(m,{});return [x.hp,x.atk,x.def];};
const units=[],caps=[],traits=[],crossUnits=[],crossCaps=[],dist={grades:{},traits:{},traits2:{},allTraits:{},n:0,count:{},category:{},double:0,triple:0,dup:0,clash:0,mul:0};
const inc=(obj,key)=>obj[key]=(obj[key]||0)+1;
const clash=vm.runInContext('TRAIT_CLASH.concat(NAT_CLASH)',ctx);
for(let id=1;id<=65536;id++){
 const q=G.rollUnitNature(id);dist.n++;inc(dist.grades,G.gvGrade(q.gv)[0]);inc(dist.traits,q.trait);dist.mul+=G.aptMul(q);
 const ks=G.traitsOf(q);inc(dist.count,ks.length);if(ks.length>=2)dist.double++;if(ks.length===3)dist.triple++;
 for(const k of ks){inc(dist.category,U.traitCat[k]);inc(dist.allTraits,k);}if(q.trait2)inc(dist.traits2,q.trait2);
 if(new Set(ks).size!==ks.length)dist.dup++;
 if(clash.some(a=>a.every(x=>ks.includes(x))))dist.clash++;
}
dist.mul/=dist.n;
const V=[...U.grades.map((x,i)=>[x[0],Math.floor((x[1]+(U.grades[i+1]?.[1]??121)-1)/2)]),['S120',120],['S100',100],['C60',60]];
for(const L of [20,40,60]){
 for(const cls of Object.keys(C)){
  if(!P[cls])continue;
  for(const adv of P[cls])for(const mas of M[adv.key])for(const [grade,v] of V){
   const m=unit(cls,v,L,adv,mas);units.push({cls,L,adv:adv.key,master:mas.key,grade,v,raw:raw(m)});
  }
 }
 for(const [key,c] of Object.entries(CC)){
  if(!C[c.style])continue;
  const tier=CH[key]?.tier||0;
  for(let seed=1;seed<=16;seed++){
   const r=mulberry(seed+25880);const m=clean(G.makeCaptain(key,L,r));caps.push({key,cls:c.style,tier,L,seed,gv:G.unitGv(m),raw:raw(m)});
  }
 }
}
// Crossover check at every attainable post-master level, not only 20/40/60.
for(const cls of Object.keys(C))for(const a of P[cls]||[])for(const b of M[a.key])for(const v of [100,120]){
 const m=unit(cls,v,20,a,b);
 for(let L=20;L<=60;L++){if(L>20)G.levelUp(m,true);crossUnits.push({cls,L,adv:a.key,master:b.key,v,raw:raw(m)});}
}
for(const [key,c] of Object.entries(CC)){
 if(!C[c.style])continue;
 const tier=CH[key]?.tier||0;
 for(let seed=1;seed<=16;seed++){
  const r=mulberry(seed+25880),m=clean(G.makeCaptain(key,20,r));
  for(let L=20;L<=60;L++){if(L>20)G.levelUp(m,true,r);crossCaps.push({key,cls:c.style,tier,L,seed,raw:raw(m)});}
 }
}
for(const cls of Object.keys(C)){
 if(!P[cls])continue;
 const a=P[cls][0], b=M[a.key][0],l=40;
 const normal=unit(cls,60,l,a,b);
 for(const [k,,cat,fx] of N){
  const m=unit(cls,60,l,a,b,k),m0=read(normal),m1=read(m);
  const info={k,cat,fx,cls,raw:raw(m),sheet:m1,baseline:m0,sheetRatio:m1.map((n,i)=>n/m0[i]),
    injury:G.traitFx(m,'injury'),moraleLoss:G.traitFx(m,'moraleLoss'),power:G.traitFx(m,'power'),rollRatio:Object.fromEntries(Object.keys(FT).map(t=>[t,G.power(m,t)/G.power(normal,t)])),types:Object.fromEntries(Object.keys(FT).map(t=>[t,G.traitFx(m,'cat',t)])), gold:G.traitAdd(m,'gold'), success:G.traitAdd(m,'success'), wage:G.wage(m)};
  traits.push(info);
 }
}
const a=P.warrior[0],b=M[a.key][0],ms=[0,1,2,3].map(x=>unit('warrior',60,40,a,b));
state.facilities.training=3;ms.forEach(x=>x.companyId=77);state.mercs=ms;
const train=()=>G.trainXpOf(ms[0],60), mentor=[train()];
ms[1].trait2='mentor';mentor.push(train());ms[2].trait2='mentor';mentor.push(train());ms[1].companyId=78;ms[2].companyId=78;ms[0].trait2='mentor';mentor.push(train());
console.log(JSON.stringify({uKnobs,dist,units,caps,traits,mentor,crossUnits,crossCaps}));
