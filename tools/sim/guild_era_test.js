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
{
  const {G,s,e}=init();
  const [a,b]=Object.keys(e.courts);
  assert.ok(a&&b);
  e.courts[a].type=0;e.courts[a].target=b;
  assert.equal(G.royalAggression(a,b),1.65);
  e.courts[a].until=s.day;
  G.courtYear(true);
  assert.equal(e.courts[a].gen,2);
  assert.notEqual(e.courts[a].type,0);
  delete s.ledger.era;
  assert.ok(G.save() && G.load());
  assert.ok(G.state.ledger.era.courts[a]);
}
for(const action of ['retain','charter','break','ignore']){
  const {G,s,e}=init();
  const m=G.makeUnit('mage',9,mulberry(22),{gv:80}); G.enlist(m);
  const friend=G.makeUnit('rogue',3,mulberry(31),{gv:80});G.enlist(friend);
  m.morale=25;m.rel[friend.id]=100;friend.rel[m.id]=100;
  s.day+=7;
  G.charterYear();
  assert.equal(e.petition.id,m.id);
  m.status='quest';
  assert.ok(!G.signCharter('break'));
  m.status='idle';
  if(action==='ignore'){s.day+=2;G.charterYear();}
  else assert.ok(G.signCharter(action));
  assert.ok(!e.petition && !G.signCharter(action));
  if(action==='retain'){ assert.ok(s.mercs.includes(m));assert.equal(m.morale,90);continue;}
  const t=s.rivalry.teams.at(-1);
  assert.equal(t.chief,m.name);
  assert.ok(!s.mercs.includes(m));
  assert.equal(s.mercs.includes(friend),action==='charter');
  assert.equal(t.bond,action==='charter'?3:-4);
  assert.ok(G.save()&&G.load());
  assert.equal(G.state.rivalry.teams.length,4);
  G.state.rivalry.teams[3].power=1;
  G.dayRun();
}
{
  const {G,s}=init();
  const m=s.mercs.find(x=>G.isOrdinaryUnit(x));
  G.dismiss(m.id);
  const t=s.rivalry.teams.find(t=>t.roster.some(x=>x.former===m.id));
  assert.ok(t);
  t.purse=220;G.rivalBudget(t,0,true);
  assert.equal(t.camp,1);
  t.pact=s.day+1;t.bond=3;
  const group={side:0,kind:'support',units:['warrior',m.cls,m.cls].map(cls=>({cls,st:{hp:100,atk:10}}))};
  G.guildFormation({boss:true},[group]);
  assert.equal(group.units[0].named,t.chief);
  assert.ok(group.units.slice(1).some(u=>u.named===m.name));
  assert.equal(group.units.filter(u=>u.named===m.name).length,1);
}
{
  const {G,s,B}=init(),co=G.ownCompanies()[0],m=G.leader(co);
  const c=s.contracts.find(x=>x.cat==='monster');
  const party=directive=>[{companyId:co.id,memberIds:G.availableMembers(co).map(v=>v.id),directive}];
  const spec=G.muster(c,party('auto')),base=spec.groups[0].units[0];
  assert.ok(!base.tactics.directive);
  const records={};
  for(const key of Object.keys(G.fieldOrders)){
    const battle=G.muster(c,party(key));
    const leader=battle.groups[0].units[0];
    assert.equal(leader.tactics.directive,key==='auto'?undefined:key);
    assert.equal(B.run(battle).hash,B.run(JSON.parse(JSON.stringify(battle))).hash);
    for(const u of battle.groups[0].units) Object.assign(u.tactics,{chance:100,accept:100});
    records[key]=B.run(battle).hash;
  }
  assert.notEqual(records.flank,records.rush);
  assert.notEqual(records.delay,records.terrain);
  let report={notes:[]};
  for(let i=1;i<120 && !m.scar;i++) G.recordScar(m,{injury:2},{id:i,startDay:s.day,contract:c},report);
  assert.equal(report.notes.length,1);
  m.scar.kind='strain';
  const hurt=G.muster(c,party()).groups[0].units[0].st.hp;
  assert.ok(hurt<base.st.hp);
  assert.ok(G.rehabilitate(m.id)&&!G.rehabilitate(m.id));
  assert.ok(G.muster(c,party()).groups[0].units[0].st.hp>hurt);
  for(const key of Object.keys(G.setNames)){
    const v={equip:{armor:{set:key},trinket:{set:key}}};
    const u={st:{atk:100,hp:100},tactics:{chance:50}};
    G.eraUnit(v,u);
    assert.equal(G.relicSet(v),key);
    assert.ok(u.st.atk>100||u.st.hp>100||u.tactics.chance>50);
  }
}
{
  const {G,s,e}=init();
  const m=s.mercs.find(x=>G.isOrdinaryUnit(x));
  s.birthYears[m.id]=s.day-25;
  for(let i=0;i<15 && !e.families.length;i++){s.day++;G.familyYear();}
  const h=e.families[0];
  assert.ok(h && !G.recruitKin(h.id));
  s.day=h.born+18;
  assert.ok(G.recruitKin(h.id)&&!G.recruitKin(h.id));
  assert.equal(G.ageOf(s.mercs.at(-1)),18);
  assert.equal(s.mercs.at(-1).parentName,h.parent);
  assert.ok(G.save()&&G.load());
  assert.ok(G.state.mercs.at(-1).parentName);
}
for(const kind of ['school','garden','post']){
  const {G,s,e}=init(),p=G.estateSites()[0];
  assert.ok(G.buildEstate(p,kind)&&G.buildEstate(p,kind)&&!G.buildEstate(p,kind));
  const g=s.gold,h=s.herbs;
  G.provinceYear();
  if(kind==='post') assert.equal(s.gold-g,56);
  if(kind==='garden') assert.equal(s.herbs-h,2);
  s.day=7; G.provinceYear();assert.ok(e.crisis);
  s.day+=2;G.provinceYear();assert.ok(e.crisis.chain);
  assert.ok(G.relief()&&!G.relief());
  assert.equal(e.aid,1);
}
for(const gift of ['herbs','gold','ring','training','seed']){
  const {G,s,e}=init();
  if(gift==='herbs') e.aid=3;
  if(gift==='gold') e.branches=1;
  if(gift==='ring') s.ledger.vaults=1;
  if(gift==='training') s.mercs[0].parentName='test';
  assert.equal(G.legacyToken(),null);
  s.over='bankrupt';
  const token=G.legacyToken();
  assert.equal(token.gift,gift);
  G.newGame('battle');
  assert.ok(G.receiveToken(token)&&!G.receiveToken(token));
  assert.equal(G.state.ledger.era.previous.round,2);
  assert.ok(G.save()&&G.load());
  assert.equal(G.state.ledger.era.previous.gift,gift);
}
console.log('guild_era: courts, independence, rivals, orders, injuries, sets, family, estates, crises, legacies passed');
