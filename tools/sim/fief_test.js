'use strict';
const start=require('./seal_timing.js'), assert=require('node:assert/strict');
{
 const {G,s}=start(1);
 // A capacity fixture only. Economic runs never inject funds.
 s.gold=100000;
 for(const cap of [2,3,4,5,8,11,14,17,20]){
  G.upgrade('barracks');
  assert.equal(G.maxCompanies(),cap);
  while(G.ownCompanies().length<cap)assert.ok(G.createCompany());
 }
 const add=(t,slot)=>{
  const m=G.makeMerc('warrior',20);
  s.mercs.push(m);
  G.assign(m.id,t.id,slot);
  assert.equal(m.companyId,t.id);
  return m;
 };
 for(const t of G.ownCompanies()){
  if(!G.leader(t)){
   const m=add(t,'aide');
   m.quests=12;m.aideRuns=5;
   assert.ok(G.advanceOfficer(m.id)&&G.advanceOfficer(m.id,true));
   assert.equal(G.leader(t),m);
  }
  if(!G.aideOf(t))add(t,'aide');
  while(G.members(t).length<5)add(t,'member');
 }
 const left=s.gold;
 G.createCompany();G.upgrade('barracks');
 assert.equal(s.gold,left);
 assert.ok(G.save()&&G.load());
 assert.equal(G.maxCompanies(),20);
 assert.equal(G.ownCompanies().length,20);
 assert.equal(new Set(G.ownCompanies().map(c=>c.name)).size,20);
 assert.equal(new Set(G.ownCompanies().map(c=>c.color)).size,20);
 assert.ok(G.capacity()>=80);
 assert.equal(G.bedsUsed(),80);
 assert.equal(G.state.mercs.length,100);
 assert.ok(G.ownCompanies().every(t=>G.leader(t)&&G.aideOf(t)&&G.availableMembers(t).length===5));
}
for(const result of ['success','fail','foreign','auto','dispatch']){
 const {G,s}=start(2);
 s.day=3;G.fiefYear();
 const w=s.feud, power=G.strength('crown');
 assert.ok(w&&G.feudLevy()>0);
 assert.ok(G.offensiveStrength('crown','north')<power);
 assert.equal(G.strength('crown'),power);
 const c=G.postFeud(w.a);
 assert.ok(c&&!G.postFeud(w.b));
 assert.equal(G.armySize(c),0);
 assert.equal(G.instantContract(c),false);
 assert.ok(G.save()&&G.load());
 assert.equal(G.state.feud.start,w.start);
 assert.ok(G.state.contracts.some(x=>x.feudId===w.start));
 if(result==='foreign'){
  G.setOwner(w.p,'north');G.fiefYear();
  assert.equal(G.owner(w.p),'north');assert.ok(!G.state.feud);
  continue;
 }
 if(result==='dispatch'){
  const co=G.ownCompanies()[0];
  G.dispatch(c.id,[{companyId:co.id,memberIds:G.availableMembers(co).map(m=>m.id)}]);
  assert.ok(G.state.missions.some(m=>m.contract.feudId===w.start));
  G.state.day++;G.resolveReturns();
  assert.ok(!G.state.feud);
 }else if(result==='auto'){
  G.state.day=w.end;G.fiefYear();
 }else{
  const report={notes:[]};
  G.applyContractEffects(c,result,report);
  assert.equal(G.crownHouse(w.p),result==='success'?w.a:w.b);
  assert.ok(report.notes.length);
 }
 assert.ok(!G.state.feud&&!G.state.contracts.some(x=>x.feudId));
 assert.equal(G.owner(w.p),'crown');
 assert.equal(G.provincesOf('crown').length,16);
 assert.equal(G.feudLevy(),0);
}
{
 const {G,s}=start(3);
 const lands=G.provincesOf('north').filter(p=>!G.isCapital(p)).slice(0,3);
 for(const p of lands)G.setOwner(p,'crown');
 s.day=49;G.cornerDaily();assert.ok(!s.cornered.north.strain);
 for(s.day=50;s.day<=54;s.day++)G.cornerDaily();
 assert.equal(s.cornered.north.strain,35);
 for(const p of lands)G.setOwner(p,'north');G.cornerDaily();
 assert.equal(s.cornered.north.strain,23);
 for(const p of lands)G.setOwner(p,'crown');
 for(s.day=56;s.day<=66;s.day++)G.cornerDaily();
 assert.equal(s.cornered.north.how,'strain');
 assert.ok(s.calamity);
}
console.log('20 companies, fief orders, save/load, returns, borders and seal stress passed');
