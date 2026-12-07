'use strict';
const vm=require('node:vm'),assert=require('node:assert/strict');
const K=process.argv[2], n=+(process.argv[3]||24), scale=+(process.argv[4]||2);
assert([1,2].includes(scale));
process.env.SIM_PACE_KNOBS=JSON.stringify({on:true});
process.env.SIM_UNIT_KNOBS=JSON.stringify({on:true,fxScale:scale});
const {makeScript,mulberry}=require('../bot.js');
const MM=Object.create(Math);MM.random=mulberry(250077);
const ctx=vm.createContext({console,Math:MM,localStorage:{setItem(){},getItem(){return null;}}});
makeScript(['battle.js']).runInContext(ctx);
assert.equal(vm.runInContext('UNIT_RULES.fxScale',ctx),scale);
const {G,B,TS,TT,P,M}=vm.runInContext('({G:Game,B:Battle,TS:NAT_TRAITS,TT:QUEST_TYPES,P:PROMOTIONS,M:MASTERS})',ctx);
if(K==='list'){console.log(TS.map(x=>x[0]).join('\n'));process.exit(0)}
const rule=TS.find(x=>x[0]===K);assert(rule&&n>=8);
const [key,name,cat,fx]=rule;const typ=Object.keys(fx.types||{}).find(k=>TT[k])||(fx.cat==='conflict'?'raid':'hunt');
const clean=m=>{m.equip={weapon:null,armor:null,trinket:null};m.fatigue=0;m.morale=67;return m;};
function L(m,n,r){while(m.level<n)G.levelUp(m,true,r);return m}
function soldier(c,r,trait='none'){
 const m=clean(G.makeUnit(c,1,r,{gv:60,trait,trait2:null,trait3:null}));
 const p=P[c][0], q=M[p.key][0];
 G.applyPromotion(L(m,10,r),p.key);G.applyMaster(L(m,20,r),q.key);return L(m,40,r);
}
function fixture(trait){
 MM.random=mulberry(250077);G.newGame();assert.equal(G.state.unitRule,2);G.setResolve('battle');G.chooseStarter('baren');
 const s=G.state,co=G.ownCompanies()[0],r=mulberry(252);
 const lead=clean(G.makeCaptain('blademaster',40,r));lead.trait='none';
 const a=soldier('warrior',r,trait);
 s.mercs=[lead,a,...['archer','cleric','mage'].map(c=>soldier(c,r))];
 co.leaderId=lead.id;co.aideId=a.id;s.mercs.forEach(m=>m.companyId=co.id);
 const c={...(s.contracts.find(x=>x.type==='hunt')||s.contracts[0]),type:typ};
 const e=G.muster(c,[{companyId:co.id,memberIds:s.mercs.map(m=>m.id)}]);
 const g=e.groups.find(g=>g.kind==='own');const i=g.units.findIndex(u=>u.aide);
 assert.equal(g.units.length,5);assert(i>=0);assert.equal(a.level,40);
 return {e,g,i,static:{stats:g.units[i].st,roll:G.power(a,typ,s.mercs),mods:G.partyMods(s.mercs),wage:G.wage(a),gain:G.growthOf(a)}};
}
const base=fixture('none'), test=fixture(key);
function against(f,op){
 let wins=0, dmg=0, heal=0, count=0, groupDmg=0, groupHeal=0;
 const foe={...op.g,side:1,kind:'foe',name:'paired reference',companyId:12345};
 for(let seed=1;seed<=n;seed++){
  const r=B.run({...f.e,seed,groups:[f.g,foe],rule:'field',terrain:'plains',limit:90});
  wins+=+(r.winner===0); dmg+=r.units[f.i][3];heal+=r.units[f.i][6];count+=+(r.end==='time');
  for(const u of r.units.slice(0,f.g.units.length)){groupDmg+=u[3];groupHeal+=u[6];}
 }
 return {wins,n,dmg:dmg/n,heal:heal/n,groupDmg:groupDmg/n,groupHeal:groupHeal/n,timeouts:count};
}
console.log(JSON.stringify({key,name,cat,typ,fx,scale,base:{...against(base,base),...base.static},test:{...against(test,base),...test.static}}));
