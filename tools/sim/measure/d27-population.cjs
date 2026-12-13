'use strict';
const vm=require('node:vm'), assert=require('node:assert/strict');
const c=vm.createContext({console,localStorage:{getItem(){return null;},setItem(){}}});
const n=+(process.argv[2]||8192), scale=+(process.argv[3]||2);
process.env.SIM_PACE_KNOBS=JSON.stringify({on:true});
process.env.SIM_UNIT_KNOBS=JSON.stringify({on:true,fxScale:scale});
const {makeScript,mulberry}=require('../bot.js');
assert(Number.isInteger(n)&&n>0);
makeScript(['battle.js']).runInContext(c);
assert.equal(vm.runInContext('UNIT_RULES.fxScale',c),scale);
const {G,S,T}=vm.runInContext('({G:Game,S:Stats,T:QUEST_TYPES})',c);
G.newGame();G.state.unitSalt=251205;assert.equal(G.state.unitRule,2);
const keys=Object.keys(T), classes=['warrior','archer','mage','cleric','rogue'];
const metrics={roll:{}, fixedStats:{}, gold:[], success:[], wage:[], cost:[]};
for(const x of keys)metrics.roll[x]=[];
for(const x of ['hp','atk','def'])metrics.fixedStats[x]=[];
for(let i=1;i<=n;i++){
 const cls=classes[i%classes.length], u=G.makeVeteran(cls,40,mulberry(250555),{gv:60,trait:'none',trait2:null,trait3:null});
 const mat=G.rollUnitNature(i), m={...u,trait:mat.trait,trait2:mat.trait2,trait3:mat.trait3};
 const a=S.sheet(u,{}),b=S.sheet(m,{});
 for(const k of keys)metrics.roll[k].push(G.power(m,k)/G.power(u,k));
 for(const k of ['hp','atk','def'])metrics.fixedStats[k].push(b[k]/a[k]);
 metrics.gold.push(G.traitAdd(m,'gold'));metrics.success.push(G.traitAdd(m,'success'));
 metrics.wage.push(G.wage(m)/G.wage(u));metrics.cost.push(G.hireCost(m)/G.hireCost(u));
}
function info(v){
 v.sort((a,b)=>a-b);
 return [v.reduce((x,y)=>x+y,0)/v.length,...[.1,.5,.9].map(p=>v[Math.floor(p*(v.length-1))])];
}
for(const [k,v] of Object.entries(metrics)){
 if(Array.isArray(v))metrics[k]=info(v);
 else for(const [j,l] of Object.entries(v))v[j]=info(l);
}
console.log(JSON.stringify({n, scale, metrics}));
