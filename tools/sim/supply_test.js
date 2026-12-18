'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm');
const {makeScript,mulberry}=require('./bot.js');
const script=makeScript(['battle.js']);
function init(seed=51){
  const db=new Map();
  const ctx=vm.createContext({console,Math:Object.assign(Object.create(Math),{random:mulberry(seed)}),
    localStorage:{getItem:k=>db.get(k)||null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)}});
  script.runInContext(ctx);
  const G=ctx.Game;
  G.yearTurns=true; G.newGame('battle'); G.chooseStarter(ctx.STARTER_CAPTAINS[0]);
  const s=G.state; s.gold=5000; s.herbs=20;
  return {G,s,e:s.ledger.era,B:vm.runInContext('Battle',ctx)};
}
const {G,s}=init();
const party=G.ownCompanies()[0];
const crew=G.members(party).filter(m=>!G.isCaptain(m));
assert(crew.length>=3);
const setLevel=n=>crew.forEach(m=>{m.level=n;});
assert.equal(G.scoutLevel(),2);
assert.equal(G.localShopTier(),0);
s.facilities.tavern=5;
s.facilities.forge=5;
for(const [n,tier] of [[14,0],[15,3],[24,3],[25,4],[34,4],[35,5]]){
 setLevel(n);
 assert.equal(G.localShopTier(),tier);
}
assert.equal(G.scoutLevel(),26);
assert.equal(G.salvageOffer({level:4}),null);
assert.equal(G.salvageOffer({level:10,ruin:{}}),null);
assert.deepEqual({...G.salvageOffer({level:5})},{tier:3,chance:.15});
assert.deepEqual({...G.salvageOffer({level:8})},{tier:4,chance:.25});
const tier=G.shopMaxTier();
G.refreshShop();
assert.equal(s.shop[0].slot,'weapon');
assert.equal(s.shop[1].slot,'armor');
assert(s.shop.slice(0,2).every(it=>it.tier===5));
assert(s.shop.slice(2).every(it=>it.tier<=tier));
G.scoutWeekly(false);
const list=G.scoutState().list.filter(p=>p.src==='home'&&p.level>1);
assert.equal(list.length,1);
assert.equal(list[0].level,20);
const price=G.prospectAsk(list[0]),before=s.gold;
G.scoutHire(list[0].key);
assert.equal(s.gold,before-price);
assert.equal(s.mercs.at(-1).level,20);
setLevel(55);assert.equal(G.scoutLevel(),36);
assert.equal(G.localShopTier(),5);
s.alumni=[{name:'A',end:'은퇴',duty:'사범'}];
for(const [level,boost,years] of [[3,20,4],[4,25,5],[5,30,6]]){
 s.facilities.training=level;
 const m=G.makeUnit('warrior',1);
 G.enlist(m);
 assert.equal(G.apprenticeBonus(m,'training'),boost);
 assert.equal(G.apprenticeBonus(m,'mission'),boost);
 const grant={...s.apprentices[m.id]};
 assert.equal(grant.until,s.day+years-1);
 s.facilities.training=0;
 G.migrateSave();
 assert.deepEqual({...s.apprentices[m.id]},grant);
 const day=s.day;
 s.day=grant.until+1;
 assert.equal(G.apprenticeBonus(m,'training'),0);
 s.day=day;
}
for(const m of crew.slice(1))G.assign(m.id,null);
assert.equal(G.supplyLevel(),0);
assert.equal(G.localShopTier(),0);
console.log('Late supply thresholds, shop mix, hiring prices, tutor expiry and saves passed');
