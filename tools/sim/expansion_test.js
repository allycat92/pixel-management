'use strict';
const vm=require('node:vm'),assert=require('node:assert/strict');
const {makeScript,mulberry}=require('./bot.js'),script=makeScript(['battle.js']);
function start(seed=1){
  const saves=new Map();
  const ctx=vm.createContext({console,Math:Object.assign(Object.create(Math),{random:mulberry(seed)}),
    localStorage:{getItem:k=>saves.get(k)||null,setItem:(k,v)=>saves.set(k,v),removeItem:k=>saves.delete(k)}});
  script.runInContext(ctx);
  const G=ctx.Game;
  G.yearTurns=true;G.newGame('battle');G.chooseStarter(ctx.STARTER_CAPTAINS[0]);
  const s=G.state,B=vm.runInContext('Battle',ctx),co=G.ownCompanies()[0];
  const party={companyId:co.id,memberIds:G.availableMembers(co).map(m=>m.id)};
  return {G,s,B,co,party};
}
{
  const {G,s,B,party}=start();
  const r=G.campaignCard({id:1,attacker:'crown',defender:'north',slots:3},'nfort','attack','crown','north',4);
  const c=G.siegeCard(r.operation.base,'assault',['recon'],['recon']);
  const spec=G.muster(c,[{...party,plan:{duty:'escort',opening:'rush',decapitate:'regroup'}}]);
  assert.equal(spec.balance,3);
  assert.equal(B.begin({...spec,balance:undefined}).balance,1);
  const st=B.begin(spec);
  assert.ok(st.war&&st.escort&&st.fronts[1][1].chief.fieldGeneral);
  const gate=st.ground.zones.find(z=>z.kind==='gate');
  Object.assign(st.escort.ram,{x:gate.x+gate.w/2,y:gate.y+gate.h/2,hp:1e7});
  st.ground.hits=1;
  for(let i=0;i<450&&!st.over&&!st.opening;i++)B.step(st);
  assert.ok(st.opening&&st.counterUntil>st.t);
  assert.ok(st.frontLog.some(e=>e.text.includes('성벽 개방 · 돌격')));
  assert.ok(st.frontLog.some(e=>e.text.includes('역습')));
  assert.equal(B.run(spec).hash,B.run(JSON.parse(JSON.stringify(spec))).hash);
  const reserve=G.muster(c,[{...party,deployment:'reserve',plan:{relief:'general',decapitate:'pursue'}}]);
  const sim=B.begin(reserve),chief=sim.fronts[1][1].chief;
  chief.hp=1;chief.shield=0;
  const archer=sim.units.find(u=>!u.side&&!u.g.waiting&&!u.engine&&!u.healer);
  archer.x=chief.x-4;archer.y=chief.y;archer.target=chief;archer.atk=100000;
  for(let i=0;i<150&&!sim.decapitate;i++)B.step(sim);
  assert.ok(sim.decapitate);
  B.step(sim);
  assert.ok(!sim.reserves[0].waiting);
  assert.equal(sim.reserves[0].duty,'pursue');
  assert.equal(sim.reserves[0].audit.relief.reason,'general');
  const audit=sim.reserves[0].audit;
  assert.equal(audit.afterGeneral,'pursue');
  assert.ok(sim.generalDownAt<=audit.relief.at);
  for(const u of sim.units){
    if(u.side===1 && u.alive)u.hp*=.8;
    if(u.g===sim.reserves[0] && u.tactics){
      u.tactics.chance=100;u.tactics.accept=100;u.retarget=0;u.thoughtAt=-1;
    }
  }
  for(let i=0;i<100 && audit.pursuitAimAt==null && !sim.over;i++)B.step(sim);
  assert.ok(audit.pursuitAimAt>=audit.relief.at);
  assert.match(G.pursuitReportText(audit),/첫 적용/);
  assert.match(G.pursuitReportText({afterGeneral:'pursue'}),/기록 없음/);
  const lost=B.begin(reserve),leader=lost.reserves[0].captain;
  leader.hp=0;leader.alive=false;
  const target=lost.fronts[1][1].chief;
  target.hp=1;target.shield=0;
  const bow=lost.units.find(u=>!u.side&&!u.g.waiting&&!u.engine&&!u.healer);
  bow.x=target.x-4;bow.y=target.y;bow.target=target;bow.atk=100000;
  for(let i=0;i<150&&!lost.over;i++)B.step(lost);
  assert.match(G.pursuitReportText(lost.reserves[0].audit),/전환 시 대장 부재/);
  assert.match(G.pursuitReportText({pursuitStatus:'noPlan'}),/추격 지시 미적용/);
  // A commander can fall even if no unit was told to react.
  const passive=B.begin(G.muster(c,[party]));
  const enemy=passive.fronts[1][1].chief;
  enemy.hp=1;enemy.shield=0;
  const attacker=passive.units.find(u=>!u.side&&!u.engine&&!u.healer);
  Object.assign(attacker,{x:enemy.x-4,y:enemy.y,target:enemy,atk:100000});
  for(let i=0;i<150&&!passive.decapitate;i++)B.step(passive);
  assert.ok(passive.generalDownAt>0);
  assert.ok(!passive.frontLog.some(e=>e.text.includes('적 장군 전사')));
  assert.ok(!passive.groups.some(g=>g.audit?.afterGeneral));
  const damage=B.begin(reserve);
  damage.reserves[0].units[0].hp--;
  B.step(damage);
  assert.equal(damage.reserves[0].audit.relief.reason,'hit');
  const fled=B.begin(reserve);
  fled.fronts[0][1].chief.fled=true;
  B.step(fled);
  assert.equal(fled.reserves[0].audit.relief.reason,'command');
  const casualties=B.begin(reserve),line=casualties.fronts[0][1];
  for(const u of line.groups.flatMap(g=>g.units).filter(u=>u!==line.chief).slice(0,Math.ceil(line.size*.35)))u.fled=true;
  B.step(casualties);
  assert.equal(casualties.reserves[0].audit.relief.reason,'loss');
  const timeout=B.begin(reserve);
  for(const u of timeout.units)u.stunUntil=20;
  for(let i=0;i<250 && timeout.reserves[0].waiting;i++)B.step(timeout);
  const arrival=timeout.reserves[0].audit.relief;
  assert.equal(arrival.reason,'timeout');
  assert.ok(arrival.at>=12&&arrival.at<12.1);
  assert.equal(arrival.front,timeout.fronts[0][timeout.reserves[0].lane].name);
  const record=B.run(reserve),again=B.run(JSON.parse(JSON.stringify(reserve)));
  const own=record.debrief.teams.find(t=>t.kind==='own');
  assert.equal(own.relief.mode,'general');
  assert.equal(own.relief.at,record.frontLog.find(x=>x.text.includes('예비대 투입')).t);
  assert.equal(record.hash,again.hash);
  assert.equal(JSON.stringify(record.debrief),JSON.stringify(again.debrief));
  assert.match(G.reserveReportText(arrival),/적 장군 전사.*대기 시간 경과/);
  assert.match(G.reserveReportText({mode:'gate'}),/성벽 돌파.*미투입/);
  assert.equal(G.reserveReportText(undefined),'');
  const gateWait=B.begin(G.muster(c,[{...party,deployment:'reserve',plan:{relief:'gate'}}]));
  gateWait.opening=true;
  B.step(gateWait);
  assert.equal(gateWait.reserves[0].audit.relief.reason,'gate');
  assert.equal(G.cleanPlan({priority:'part',duty:'wing'},{raidSize:50}).duty,undefined);
}
{
  const {G,s}=start(1);
  s.day=12;s.shop=[G.makeItem('sword',5)];
  const t=s.rivalry.teams[0];
  for(const team of s.rivalry.teams){team.purse=220;team.power=5;team.plan.need=0;}
  const r=G.rivalContest();
  assert.ok(r.goods&&r.enemy);
  G.advanceTurn();assert.equal(s.shop.length,1);
  G.advanceTurn();assert.ok(r.done);assert.equal(s.shop.length,0);
  const purse=t.purse;G.settleContest();assert.equal(t.purse,purse);
  assert.ok(r.taken&&!G.postMonsterRaid(r.key));
  t.power=9;t.purse=160;t.roster[0].level=15;
  const next=t.roster[0].name;
  G.splitBand(t,0);
  assert.equal(s.rivalry.teams.at(-1).chief,next);
  assert.ok(!t.roster.some(x=>x.name===next));
  t.purse=0;G.rivalTurn();
  assert.ok(t.line.length&&s.ledger.chronicle.mergers.some(x=>x.name===t.name));
  assert.ok(s.ledger.entries.some(x=>x.text.includes('파산')));
}
{
  const {G,s,party,B}=start(22);
  s.gold=1200;s.facilities.forge=2;
  const enemy='황금갑충 케프라',w=G.spoils(),report={notes:[],battle:{debrief:{broken:true}}};
  for(const k of Object.keys(G.raidPatterns)){
    assert.ok(G.partNames[k] && G.designs[G.partDesign(k)]);
  }
  G.collectSpoils({raidSize:50,enemy},false,report);
  assert.ok(!w.parts[enemy]);
  G.collectSpoils({raidSize:50,enemy},true,report);
  assert.equal(w.parts[enemy],2);
  assert.ok(G.smith(enemy));
  const it=s.inventory.at(-1);
  assert.equal(it.rune,'rotate');
  assert.ok(!G.smith(enemy,it.id));
  for(let i=0;i<4;i++)G.collectSpoils({id:i,ruin:{step:2}},true,report);
  assert.equal(new Set(w.plans).size,4);
  assert.ok(G.smith(enemy,it.id));
  assert.ok(!G.smith(enemy,it.id));
  assert.equal(s.gold,600);
  const m=s.mercs[0];
  G.equip(m.id,it.id);
  assert.ok(G.postMonsterRaid(30));
  const c=s.contracts.find(c=>c.raidSize===30);
  const spec=G.muster(c,[{...party,plan:{priority:'part'}}]);
  const u=spec.groups[0].units.find(x=>x.id===m.id);
  assert.equal(u.runes.rotate,1.5);
  for(const a of spec.groups[0].units){a.st.atk*=500;a.st.hp*=100;a.tactics.chance=100;a.tactics.accept=100;}
  assert.equal(spec.balance,4);
  // A defeated captain's last judgement must not keep directing attacks.
  function openingDamage(balance,alert){
    const battle=B.begin({...spec,balance,ground:null});
    const g=battle.groups.find(x=>x.kind==='own');
    Object.assign(g.captain,{alive:false,hp:0,alert});
    Object.assign(battle.raidBoss,{x:220,y:125});
    for(const a of battle.units){
      if(a.g!==g){a.stunUntil=10;continue;}
      Object.assign(a,{x:210,y:125,atk:120});
    }
    for(let i=0;i<80&&!battle.fracture;i++)B.step(battle);
    assert.ok(battle.fracture>0);
    return battle.fracture;
  }
  assert.ok(openingDamage(3,true)>openingDamage(3,false));
  assert.equal(openingDamage(spec.balance,true),openingDamage(spec.balance,false));
  const rec=B.run(spec);
  assert.ok(rec.debrief.broken);
  assert.equal(rec.frontLog.filter(e=>e.text.includes('부위 파괴')).length,1);
  G.serviceEntry(m,c,{bt:{kills:2}},true,report);
  assert.equal(G.serviceBook(m).titles[0],'거수 사냥꾼');
  G.archiveCareer(m,'은퇴');
  G.returnEquipment(m);
  G.equip(s.mercs[1].id,it.id);
  assert.equal(it.lastBearer,s.mercs[1].id);
  assert.ok(G.save()&&G.load());
  assert.equal(G.state.ledger.people[m.id].end,'은퇴');
  assert.equal(G.state.mercs[1].equip.armor.rune,'rotate');
}
{
  const {G,s}=start(41),p=G.guildPosts()[0],a=G.officeTeam(p)[0];
  assert.ok(!G.investLongTerm(null,0));
  s.facilities.forge=4;
  G.spoils().plans.push('rotate');
  assert.ok(!G.investLongTerm(null,0));
  s.gold=40000;
  assert.ok(!G.investLongTerm(p,0));
  assert.ok(G.appointPost(p,a.id,'trade'));
  for(const site of [null,p]){
    for(let stage=0;stage<3;stage++){
      const cash=s.gold,cost=G.investment(site).cost;
      assert.ok(G.investLongTerm(site,stage));
      assert.ok(!G.investLongTerm(site,stage));
      assert.equal(s.gold,cash-cost);
    }
    assert.ok(!G.investLongTerm(site,3));
  }
  assert.equal(s.gold,9800);
  assert.equal(G.runeScale({tempered:true}),1.8);
  assert.equal(G.runeScale({}),1);
  a.fatigue=50;
  G.officeYear();G.officeYear();
  assert.equal(a.fatigue,38);
  a.status='quest';s.day++;G.officeYear();
  assert.equal(a.fatigue,38);
  assert.ok(G.save()&&G.load());
  for(const site of [null,p])assert.equal(G.investment(site).level,3);
}
for(const k of ['mountain','capital','coast','forest','frontier']){
  const {G,s,co}=start(41);
  const p=Object.keys(s.provinces).find(p=>G.postKind(p)===k);
  s.gold=5000;s.branches[p]=true;co.station=p;
  const a=s.mercs.find(m=>m.cls==='archer'),xp=a.exp;
  assert.ok(G.appointPost(p,a.id,'local'));
  G.officeYear();assert.ok(G.office(p).last);
  const stamp=JSON.stringify(s.ledger);G.officeYear();assert.equal(JSON.stringify(s.ledger),stamp);
  if(k==='mountain'){
    assert.equal(G.spoils().ore,2);s.day++;G.officeYear();
    assert.ok(G.localOrder(p));assert.equal(s.inventory.at(-1).base,'plate');
  }
  if(k==='capital'||k==='coast'){
    assert.ok(G.localOrder(p));assert.ok(!G.localOrder(p));
    assert.equal(s.mercs.at(-1).gv,k==='capital'?95:82);
  }
  if(k==='forest')assert.ok(a.exp>xp||a.level>1);
  if(k==='frontier')assert.ok(s.contracts.some(c=>c.pioneer&&c.post===p));
  a.status='quest';s.day++;G.officeYear();assert.notEqual(G.office(p).year,s.day);
}

{
  const {G,s,party,co}=start(50);
  const t=s.rivalry.teams[0],mentor=G.leader(co),m=s.mercs[0];
  mentor.journey.route=2;mentor.journey.title=G.taleOf(mentor)[2][0];
  assert.ok(G.passTale(mentor.id,m.id));
  assert.equal(G.serviceBook(m).masters[0].id,mentor.id);
  const c=G.makeContract({province:'frost',issuer:'crown',target:'north',type:'siege',level:3});
  t.patron=c.target;t.term=4;
  t.successor={former:m.id,name:m.name,level:10,birthYear:s.day-25};
  t.born=s.day-58;
  G.removeMerc(m,'이적');
  G.rivalTurn();
  assert.equal(t.chief,m.name);
  party.memberIds=party.memberIds.filter(id=>id!==m.id);
  const spec=G.muster(c,[party]),group=spec.groups.find(g=>g.rivalGuild===t.name);
  assert.ok(group.units[0].rivalChief && group.reunion===m.id);
  const report={notes:[]};
  G.resolveGuildEncounter({spec,contract:c},true,report);
  assert.ok(report.notes.some(x=>x.includes(mentor.name)&&x.includes(m.name)));
}
{
  const {G,s,party}=start(9);
  const c=G.makeContract({province:'wheat',issuer:'locals',type:'hunt',level:1});
  s.contracts.unshift(c);
  assert.ok(G.dispatch(c.id,[party]));
  for(const id of party.memberIds)assert.equal(s.ledger.people[id].runs,1);
  assert.ok(G.save()&&G.load());
  assert.equal(G.state.ledger.people[party.memberIds[0]].runs,1);
}
{
  const {G,s}=start(31);
  const price=(day,reward,extra={})=>{
    s.day=day;
    return G.latePay({cat:'monster',type:'hunt',reward,...extra}).reward;
  };
  assert.equal(price(40,2000),2000);
  assert.equal(price(50,2000),1560);
  assert.equal(price(60,2000),1100);
  assert.equal(price(90,800),760);
  for(const extra of [{ruin:{}},{type:'greatHunt'},{type:'grandHunt'},{story:true},{operation:{stage:'recon'}},{cat:'conflict'}])
    assert.equal(price(90,2000,extra),1900);
}
{
  const {G,s,B,party}=start(41);
  s.rep=4000;s.gateRank=6;
  assert.ok(G.postMonsterRaid('ancient'));
  const c={...s.contracts[0],enemy:'황금갑충 케프라'};
  const spec=G.muster(c,[{...party,deployment:'center',directive:'rotate'}]);
  const st=B.begin({...spec,ground:null});
  const crew=st.groups.find(g=>g.kind==='own').units;
  for(const u of st.units){
    u.skills.forEach(k=>k.left=10);
    if(!crew.includes(u)){u.stunUntil=10;continue;}
    Object.assign(u.tactics,{chance:100,accept:100});
    Object.assign(u,{x:200,y:125,runes:{rotate:1.5},shield:0});
  }
  st.raidBoss.x=220;st.raidBoss.y=125;
  const front=crew.find(u=>!u.healer&&!u.skills[0].shot);
  front.hp=front.maxHp*.35;
  B.step(st);
  assert.equal(crew.filter(u=>u.shield>=u.maxHp*.239).length,2);
  assert.equal(front.g.riposte,st.t+4);
  assert.equal(B.begin({...spec,balance:2}).balance,2);
}
console.log('expansion: siege events, raids, rivals, five regional offices, crafting, mentor reunions, dispatch and reload passed');
