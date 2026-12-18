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
  // The rival commander can now repel the raid. Verify both outcomes.
  const {G,s}=init(51),w=s.wars[0],x=w.front;
  const m=launch(G,s);
  G.resolveMission(m);
  assert.equal(x.crown.supply,100);
  assert.equal(x.north.merit,0);
}
{
  const {G,s}=init(52),w=s.wars[0],x=w.front;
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
  const gold=s.gold,fee=G.mediationTerms(w).fee;
  assert.ok(G.brokerTruce(x.id));
  assert.equal(s.gold,gold+66+fee);
  assert.ok(G.underTruce(w.b,w.a));
  s.day+=4;
  assert.ok(!G.underTruce(w.a,w.b));
  G.closeFront(w);
  assert.equal(G.brokerTruce(x.id),false);
  assert.equal(s.gold,gold+66+fee);
}
{
  const {G,s}=init(52),w=s.wars[0],m=launch(G,s);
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
{
  const {G,s}=init(),w=s.wars[0],x=w.front,p=G.guildPosts()[0];
  assert.equal(G.mediationTerms(w).fee,360);
  for(const f of [w.a,w.b]){
    const q=G.frontOf(f,f===w.a?w.b:w.a)[0];
    s.ledger.chronicle.districts[q]={...G.district(q),damage:5};
  }
  assert.equal(G.mediationTerms(w).fee,660);
  w.weariness=70;x.crown.merit=3;
  const before=s.gold;
  assert.ok(G.brokerTruce(x.id));
  assert.equal(s.gold-before,726);
  const cards=s.contracts.filter(c=>c.peaceOrder);
  assert.equal(cards.length,2);
  for(const c of cards){
    assert.equal(c.expires,s.day+3);
    assert.ok(c.reward>120 && !G.rivalEligible(c));
    const h=s.ledger.chronicle;
    h.districts[c.province]={...G.district(c.province),trade:0,damage:4};
    G.serviceResult(c,false,{notes:[],members:[]});
    assert.equal(G.district(c.province).trade,0);
    G.serviceResult(c,true,{notes:[],members:[]});
    assert.equal(G.district(c.province).trade,c.restoration?1:2);
    assert.equal(G.district(c.province).damage,c.restoration?1:4);
  }
  const d=s.ledger.chronicle.districts[p]={...G.district(p),peace:1,trade:5};
  assert.equal(G.peaceIncome(p),45);
  s.ledger.treaties.extra={a:w.a,b:'cities',until:s.day+3};
  assert.equal(G.peaceIncome(p),45);
  d.peace=0;assert.equal(G.peaceIncome(p),0);
  d.peace=1;s.day+=4;assert.equal(G.peaceIncome(p),0);
}
{
  const {G,s}=init(),w=s.wars[0],gold=s.gold;
  w.front.crown.merit=3;
  G.endWar(w.a,w.b);
  assert.equal(s.gold-gold,66);
  assert.ok(!s.contracts.some(c=>c.peaceOrder));
}
{
  const {G,s}=init(),w=s.wars[0],home=G.guildPosts()[0],border=G.frontOf(w.a,w.b)[0];
  s.wars=[w];
  s.day=3;
  assert.equal(G.herbPrice(),35);
  assert.equal(G.warMarket(border).route,100);
  s.day=4;
  assert.equal(G.warMarket().inflation,3);
  assert.equal(G.warMarket(border).route,100);
  w.front[w.a].supply=40;
  assert.equal(G.warMarket(border).route,0);
  assert.equal(G.warMarket(home).route,50);
  assert.equal(G.postTrade(border,15),0);
  assert.equal(G.postTrade(home,15),7);
  w.front[w.a].supply=41;
  assert.equal(G.warMarket(border).route,100);
  s.day=8;
  assert.equal(G.warMarket(border).route,0);
  assert.equal(G.warMarket(G.provincesOf('cities')[0]).route,100);
  assert.equal(G.commissionPrice(),2360);
  assert.equal(G.herbPrice(),41);
  const it=s.shop[0],normal=G.baseShopPrice(it);
  assert.equal(G.shopPrice(it),normal+Math.round(normal*.18));
  s.gold=G.shopPrice(it);
  G.buy(it.id);
  assert.equal(s.gold,0);
  const herbs=s.herbs;
  s.gold=40;G.buyHerb();
  assert.equal(s.herbs,herbs);
  s.gold=41;G.buyHerb();
  assert.equal(s.gold,0);
  s.facilities.forge=5;
  s.gold=2359;
  assert.equal(G.commissionItem('plate'),false);
  s.gold++;
  assert.ok(G.commissionItem('plate'));
  assert.equal(s.gold,0);
  const raid={raidSize:50,raidTier:'ancient',province:border};
  assert.equal(G.expeditionCost(raid),212);
  const escort={type:'escort',province:border},report={notes:[],members:[]};
  G.serviceResult(escort,false,report);
  assert.equal(G.warMarket(border).route,0);
  G.serviceResult(escort,true,report);
  assert.equal(G.postTrade(border,15),15);
  assert.equal(G.expeditionCost(raid),203);
  s.day++;
  assert.ok(G.warMarket(border).detour);
  s.day++;
  assert.equal(G.postTrade(border,15),0);
  w.front[w.a].merit=3;w.weariness=70;
  assert.ok(G.brokerTruce(w.front.id));
  assert.equal(G.postTrade(border,15),15);
  assert.equal(G.herbPrice(),35);
  assert.equal(G.expeditionCost(raid),180);
}
{
  const {G,s}=init(),w=s.wars[0],home=G.guildPosts()[0];
  s.day=20;
  w.front[w.a].supply=0;
  assert.equal(G.warMarket(home).inflation,30);
  G.yearTurns=false;
  assert.equal(G.commissionPrice(),2000);
  assert.equal(G.warMarket(home).route,100);
  G.yearTurns=true;
  s.wars=[{...w,total:true}];
  assert.equal(G.warMarket(home).inflation,0);
}
{
  const {G,s}=init(),w=s.wars[0],home=G.guildPosts()[0],border=G.frontOf(w.a,w.b)[0];
  s.wars=[w];s.day=8;
  const local=province=>G.makeContract({type:'hunt',province,issuer:'locals',level:2});
  for(const p of [home,border])s.ledger.chronicle.districts[p]={...G.district(p),trade:5};
  const posted=local(home);
  assert.equal(posted.tradeRate,5);
  assert.equal(local(border).tradeRate??0,0);
  const gold=s.gold;
  G.districtYear();
  assert.equal(s.gold-gold,7);
  G.endWar(w.a,w.b);
  assert.equal(posted.tradeRate,5);
  assert.equal(local(border).tradeRate,10);
  G.districtYear();
  assert.equal(s.gold-gold,7+15);
}
console.log('fronts: wartime purchases, routes, detours, mobilization, dispatch, feuds, supply, withdrawal, mediation, settlement, rematch, recruitment, alliance and bid passed');
