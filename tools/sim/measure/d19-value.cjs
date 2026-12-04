'use strict';
// P2 price-only counterfactuals, as P1 recruits at hidden C price.
// Controlled L20 combat with one different ordinary member; identical seed/party/foe for each class.
const vm=require('node:vm'),assert=require('node:assert/strict');
const {makeScript,mulberry}=require('../bot');
const c=vm.createContext({}); const math=Object.create(Math);c.Math=math;
makeScript(['battle.js'], 'var UNIT_KNOBS={on:true};').runInContext(c);
const {Game:G,Battle}=c, rules=vm.runInContext('UNIT_RULES',c), Lp=vm.runInContext('PROMOTE_LEVEL',c), Lm=vm.runInContext('MASTER_LEVEL',c);
const classes=['warrior','archer','cleric','mage'];
const grades=Object.keys(rules.apt), traits=Object.keys(rules.traits);
const n=+(process.argv[2]||48);assert(Number.isInteger(n)&&n>=12);
function price(m,treat){
 if(treat===undefined)return G.hireCost(m);
 const t=m.trait, grp=rules.traitGroup[t];rules.traitGroup[t]='d19';rules.traitCost.d19=treat;
 try{return G.hireCost(m)}finally{delete rules.traitCost.d19;if(grp===undefined)delete rules.traitGroup[t];else rules.traitGroup[t]=grp}
}
function train(m,lv){
 while(m.level<lv){
  if(m.level===Lp&&!m.adv) G.applyPromotion(m,c.PROMOTIONS[m.cls][0].key);
  if(m.level===Lm&&!m.master) G.applyMaster(m,c.MASTERS[m.adv][0].key);
  G.levelUp(m,true);
 }
}
function make(slot,apt,trait){
 math.random=mulberry(19090);G.newGame();G.setResolve('battle');
 const co=G.ownCompanies()[0],s=G.state;
 const cap=G.makeNamedCaptain('blademaster',2);
 while(cap.level<20)G.levelUp(cap,true);cap.trait='none';cap.morale=67;
 const crew=classes.map((cls,i)=>G.makeUnit(cls,1,math.random,{apt:i===slot?apt:'C',trait:i===slot?trait:'none',origin:null}));
 const m=crew[slot], initial={base:price(m),actual:G.unitHireCost(m.cls,false),wage:G.wage(m)};
 const variants=trait==='diligent'?{diligent115:1.15,diligent130:1.30}:trait==='lazy'?{lazy080:.8,bad080:.8}:trait==='coward'?{bad080:.8}:{};
 for(const [k,x] of Object.entries(variants))initial[k]=price(m,x);
 for(const u of crew){train(u,20);u.morale=67;u.fatigue=0;}
 s.mercs=[cap,...crew];co.leaderId=cap.id;co.aideId=crew[(slot+1)%crew.length].id;
 for(const u of s.mercs){u.companyId=co.id;u.equip={weapon:null,armor:null,trinket:null};}
 const card=s.contracts.find(x=>x.type!=='escort'&&x.level===1)||s.contracts[0];
 const spec=G.muster(card,[{companyId:co.id,memberIds:s.mercs.map(m=>m.id)}]);
 const group=spec.groups.find(g=>g.side===0&&g.kind==='own');assert(group&&group.units.length===5);
 const i=group.units.findIndex(u=>u.id===m.id);assert(i>0);
 const ability=['str','dex','int','maxHp'].map(k=>m[k]);
 return {spec,group,i,ability,power:G.power(m),initial,wage:G.wage(m)};
}
function measure(slot,apt,trait,baseline){
 const {spec,group,i,ability,power,initial,wage}=make(slot,apt,trait);
 const foe={...baseline.group,side:1,kind:'foe',player:false,name:'D19 control',companyId:65536,units:baseline.group.units.map(u=>({...u,id:u.id+70000,ult:undefined}))};
 const own={...group,units:group.units.map(u=>({...u,ult:undefined}))};
 const raw={...spec,rule:'field',terrain:'plains',limit:90,groups:[own,foe]};
 const total={wins:0,kills:0,alive:0,standing:0,dealt:0,healed:0,n};
 for(let j=0;j<n;j++){
  const r=Battle.run({...raw,seed:18001+j});const u=r.units[i];
  total.wins+=+(r.winner===0);total.kills+=u[5];total.dealt+=u[3];total.healed+=u[6];total.alive+=+(u[0]!==1);total.standing+=+(u[0]===0);
 }
 return {cls:classes[slot],apt,trait,ability,power,initial,wage,total};
}
const units=[];
for(let slot=0;slot<classes.length;slot++){
 const baseline=make(slot,'C','none');
 for(const a of grades)units.push(measure(slot,a,'none',baseline));
 for(const t of traits.filter(t=>t!=='none'))units.push(measure(slot,'C',t,baseline));
}
// Mean listed price by trait uses actual rounds in each hypothetical grade, not an unrounded product.
const prices=[];
for(const cls of classes)for(const a of grades)for(const t of traits){
 const m=G.makeUnit(cls,1,math.random,{apt:a,trait:t,origin:null});
 prices.push({cls,apt:a,trait:t,base:price(m),...(
  t==='diligent'?{diligent115:price(m,1.15),diligent130:price(m,1.3)}:
  t==='lazy'?{lazy080:price(m,.8),bad080:price(m,.8)}:
  t==='coward'?{bad080:price(m,.8)}:{})});
}
console.log(JSON.stringify({grades:rules.apt,weights:rules.traits,n,units,prices}));
