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
 const world=G.state;
 G.breakSeal(G.sealsOf('church')[0],'church');
 world.day+=6;G.invasionYear();
 assert.equal(world.invasion.lines.length,5);
 const teams=G.ownCompanies();
 for(const l of world.invasion.lines){
  assert.equal(l.slots,4);
  for(let i=0;i<4;i++){
   const t=teams.pop(),c=G.postDefense(l.p);
   assert.equal(G.postDefense(l.p).id,c.id);
   assert.ok(G.dispatch(c.id,[{companyId:t.id,memberIds:G.availableMembers(t).map(m=>m.id)}]));
  }
  assert.ok(!G.postDefense(l.p));
 }
 assert.equal(world.missions.length,20);
 assert.ok(world.missions.every(m=>G.turnsLeft(m)===4));
 assert.ok(G.save()&&G.load());
 assert.equal(G.state.missions.length,20);
 G.state.day++;G.resolveReturns();G.invasionYear();
 assert.equal(G.state.missions.length,0);
 assert.equal(G.state.lastInvasion.lines.reduce((n,l)=>n+l.sent,0),20);
 assert.equal(G.state.pendingReports.filter(r=>r.quest?.invasion).length,20);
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
 s.day=17;G.cornerDaily();assert.ok(!s.cornered.north.strain);
 for(s.day=18;s.day<=22;s.day++)G.cornerDaily();
 assert.equal(s.cornered.north.strain,50);
 for(const p of lands)G.setOwner(p,'north');G.cornerDaily();
 assert.equal(s.cornered.north.strain,53);
 const wars=s.wars;s.wars=[];s.day++;G.cornerDaily();
 assert.equal(s.cornered.north.strain,47);s.wars=wars;
 for(const p of lands)G.setOwner(p,'crown');
 for(s.day=25;s.day<=31;s.day++)G.cornerDaily();
 assert.equal(s.cornered.north.how,'strain');
 assert.ok(!s.calamity&&s.scourge.key==='dead');
}
console.log('20 companies, fief orders, save/load, returns, borders and seal stress passed');
{
 const {G,s}=start(4);
 G.musterHouses();
 const r=s.levy.rows.find(x=>!x.joined);
 assert.ok(r);
 const cost=s.gold,before=G.unavailableLevy();
 assert.ok(G.persuadeHouse(r.name));
 assert.ok(!G.persuadeHouse(r.name));
 assert.equal(cost-s.gold,180);
 assert.ok(G.unavailableLevy()<before);
 assert.equal(G.houseFavor(r.name),8);
 s.day=3;G.fiefYear();
 const w=s.feud,bond=G.houseBond(w.a,w.b),favor=G.houseFavor(w.a);
 G.finishFeud(w.a,w.a);
 assert.equal(G.houseFavor(w.a),favor+15);
 assert.equal(G.houseBond(w.a,w.b),bond-12);
 assert.ok(G.save()&&G.load());
 assert.equal(G.houseFavor(w.a),favor+15);
}
{
 const {G,s}=start(8);
 s.day=65;s.cornered={church:{strain:80,q:2,omen:60}};
 const report={notes:[]};
 for(let i=0;i<3;i++){
  const c=G.postSeal('church');
  assert.equal(c.sealTask.step,i);
  s.contracts=s.contracts.filter(x=>x!==c);
  G.applyContractEffects(c,'success',report);
  assert.ok(!G.postSeal('church'));
  s.day++;
 }
 assert.equal(s.cornered.church.strain,30);
 assert.equal(s.cornered.church.q,0);
 G.breakSeal(G.sealsOf('church')[0],'church');
 G.invasionYear();
 assert.equal(G.state.invasion.lines.length,5);
 const first=G.postSeal('church');
 s.contracts=s.contracts.filter(x=>x!==first);
 G.applyContractEffects(first,'fail',report);
 assert.equal(G.sealPlan('church').step,0);assert.ok(!G.postSeal('church'));
 for(let i=0;i<3;i++){
  s.day++;G.invasionYear();
  const c=G.postSeal('church');
  assert.ok(c.sealTask.crisis);
  s.contracts=s.contracts.filter(x=>x!==c);G.applyContractEffects(c,'success',report);
 }
 assert.equal(s.wardedRise,s.calamityDay);
 assert.ok(s.calamity&&!G.postSeal('church'));
 s.day+=3;G.invasionYear();
 assert.equal(s.invasion.lines.length,3);
}
{
 const {G,s}=start(3),t=G.ownCompanies()[0],p=G.stationOf(t);
 const c=G.makeContract({type:'hunt',province:p,issuer:'locals',level:1,size:3});
 c.post=p;s.contracts.unshift(c);
 G.delegateSeason();assert.ok(s.contracts.includes(c));
 assert.ok(G.delegatePost(p,G.leader(t).id));
 assert.ok(G.save()&&G.load());
 G.delegateSeason();G.delegateSeason();
 assert.equal(G.office(p).autoJobs,1);
 assert.ok(G.delegatePost(p,null));
}
console.log('House levies, seal chains, containment and optional auto dispatch passed');
