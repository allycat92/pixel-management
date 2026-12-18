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
function launch(G,s){
  G.rivalDiplomacy();
  const w=s.wars[0],co=G.ownCompanies()[0];
  assert.ok(G.postFront(w.front.id,w.b));
  assert.equal(G.postFront(w.front.id,w.a),false);
  G.dispatch(s.contracts[0].id,[{companyId:co.id,memberIds:G.members(co).map(m=>m.id)}]);
  const mission=s.missions.shift();
  assert.equal(mission.contract.frontId,w.front.id);
  assert.ok(mission.spec.groups.some(g=>g.side===1 && g.rivalGuild));
  return mission;
}
{
  const {G,s}=init(),w=s.wars[0],x=w.front;
  assert.notEqual(x.crown.goal,x.north.goal);
  const m=launch(G,s);
  G.resolveMission(m);
  assert.equal(x.crown.supply,80);
  assert.equal(x.north.merit,1);
  const t=G.opposingBand(m);
  G.rememberFallen(m,[{name:'단원'}],{notes:[]});
  assert.equal(t.bond,-5);
  s.day++;
  assert.equal(G.frontOrder(w,'north').revenge,t.name);
  const report={notes:[]};
  G.fieldResult(m.contract,true,report,m);
  assert.equal(t.feud,undefined);
  assert.equal(x.north.merit,4);
  assert.equal(G.brokerTruce(x.id),false);
  w.weariness=65;
  s.missions.push(m);
  assert.equal(G.brokerTruce(x.id),false);
  s.missions.pop();
  x.crown.merit=1;
  const gold=s.gold;
  assert.ok(G.brokerTruce(x.id));
  assert.equal(s.gold,gold+66);
  assert.ok(G.underTruce(w.b,w.a));
  s.day+=4;
  assert.ok(!G.underTruce(w.a,w.b));
  G.closeFront(w);
  assert.equal(G.brokerTruce(x.id),false);
  assert.equal(s.gold,gold+66);
}
{
  const {G,s}=init(),w=s.wars[0],m=launch(G,s);
  G.endWar(w.a,w.b);
  G.startWar(w.a,w.b);
  const newer=G.war(w.a,w.b),x=G.warFront(newer);
  assert.notEqual(x.id,w.front.id);
  G.resolveMission(m);
  assert.equal(x.crown.supply,100);
  assert.equal(x.north.merit,0);
  assert.equal(newer.score,0);
}
{
  const {G,s}=init(),w=s.wars[0],x=w.front,p=G.frontOf(w.a,w.b)[0];
  x.crown.supply=40;
  s.day++;
  G.frontYear(w);
  const now=x.crown.supply;
  G.frontYear(w);
  assert.equal(x.crown.supply,now);
  assert.ok(G.frontPressure(w,'crown')<1);
  G.districtYear();
  assert.ok(G.district(p).damage);
  assert.equal(G.frontOrder(w,'crown').label,'긴급 증원');
  w.score=-35;
  assert.equal(G.frontOrder(w,'crown').label,'철수 엄호');
  assert.ok(G.postFront(x.id,'crown'));
  const c=s.contracts[0];
  G.fieldResult(c,true,{notes:[],commandLoss:[1]});
  assert.equal(x.crown.supply,now+10);
  assert.equal(x.north.supply,82);
  assert.equal(w.score,-27);
  G.retainWars(v=>v!==w);
  assert.ok(!s.contracts.includes(c));
  assert.equal(G.frontOrder({...w,total:true},w.b),null);
}
{
  const {G,s}=init(),b=s.rivalry,o=b.offer;
  assert.ok(G.reserveBid(o.id));
  assert.equal(G.reserveBid(o.id),false);
  assert.equal(o.bonus,0);
  const other=s.contracts.find(c=>G.rivalEligible(c)&&c.id!==o.id);
  assert.ok(other);
  for(let i=0;i<3;i++)G.settleRival(other,true,{notes:[]});
  assert.equal(b.offer,o);
  const hero=G.makeHero(G.heroKeys()[0]);
  s.recruits.unshift(hero);
  G.talentRace();
  assert.equal(b.race.hero,hero.hero);
  s.day+=2;G.talentRace();
  assert.ok(!s.recruits.includes(hero));
  s.day+=2;G.rivalDiplomacy();
  assert.equal(s.recruits.filter(m=>m===hero).length,1);
  const key=Object.keys(s.captains).find(k=>s.captains[k].status!=='joined');
  Object.assign(s.captains[key],{status:'challenge',rumor:s.day,known:false});
  G.talentRace();
  assert.equal(b.race.cap,key);
  s.captains[key].met=s.day;
  G.talentRace();
  assert.equal(b.race,undefined);
  const [a,d]=b.teams;
  a.patron=d.patron='north';a.term=d.term=s.day+1;
  G.rivalDiplomacy();
  assert.equal(d.ally,a.name);
  assert.equal(a.ally,d.name);
}
{
  // A dead or captured generation must not penalize its successor on a late return.
  const seen=new Set();
  for(let seed=1;seed<=80 && seen.size<2;seed++){
    const {G,s}=init(),w=s.wars[0],x=w.front;
    const u=G.champUnit('north',3,12,1,()=>0,false);
    const fought={spec:{seed,groups:[{side:1,kind:'foe',units:[u]}]},rec:{units:[[1]]}};
    const report={notes:[]};
    G.officerResults(fought,true,report);
    const officer=G.officerLife(u.general);
    if(!officer.dead && !officer.captive)continue;
    seen.add(officer.dead?'dead':'captive');
    G.fieldResult({issuer:w.a,target:w.b,frontId:x.id,type:'rescue'},true,report,fought);
    assert.equal(x.north.supply,88);
    assert.equal(w.score,8);
    officer.gen++;
    const late={notes:[]};
    G.officerResults(fought,true,late);
    assert.equal(late.commandLoss,undefined);
  }
  assert.equal(seen.size,2);
}
{
  const {G,s}=init(),w=s.wars[0];
  delete w.front;
  G.migrateSave();
  const x=G.warFront(w);
  assert.ok(G.postFront(x.id,w.b));
  G.state=JSON.parse(JSON.stringify(s));
  G.migrateSave();
  assert.equal(G.state.contracts.find(c=>c.order).frontId,x.id);
  assert.equal(G.postFront(x.id,w.b),false);
}
console.log('fronts: mobilization, dispatch, feuds, supply, withdrawal, mediation, settlement, rematch, recruitment, alliance and bid passed');
