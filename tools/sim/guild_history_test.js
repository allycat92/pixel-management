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
  const {G,s,B}=init(),co=G.ownCompanies()[0],m=G.leader(co);
  const p=G.guildPosts()[0],h=s.ledger.chronicle;
  assert.ok(p);
  const offer=G.localCase(p);
  assert.ok(G.settleCase(p,'fund',offer));
  assert.equal(s.gold,5000-offer.cost);
  assert.equal(G.settleCase(p,'fund',offer),false);
  h.districts[p].damage=4;
  assert.ok(G.investDistrict(p));
  assert.equal(G.district(p).damage,2);
  assert.equal(new Set(Array.from({length:12},(_,i)=>G.vaultTheme(i)[0])).size,12);
  for(let i=0;i<12;i++){
    s.ledger.vaults=i;
    assert.ok(G.postRuin('advance'));
    const card=s.contracts.shift();
    assert.ok(card.title.includes(G.vaultTheme(i)[0]));
    assert.doesNotThrow(()=>G.muster(card,[{companyId:co.id,memberIds:G.members(co).map(m=>m.id)}]));
    delete s.ledger.vault;
  }
  const c=s.contracts.find(x=>x.cat==='monster');
  const party=plan=>[{companyId:co.id,memberIds:G.members(co).map(m=>m.id),plan}];
  const spec=G.muster(c,party({engage:'wait',priority:'chief',line:'middle',rage:'rotate',withdraw:'early'}));
  const plan=spec.groups[0].plan;
  assert.equal(plan.rage,undefined);
  assert.equal(plan.priority,'chief');
  const st=B.begin(spec);
  assert.equal(st.groups[0].plan.engage,'wait');
  st.groups[0].captain.tactics.chance=100;
  B.step(st);
  assert.ok(!st.groups[0].engaged);
  for(const u of st.groups[0].units)u.hp=u.maxHp*.25;
  B.step(st);
  assert.ok(st.groups[0].routed && st.groups[0].morder);
  assert.equal(B.run(spec).hash,B.run(JSON.parse(JSON.stringify(spec))).hash);
  assert.ok(G.postMonsterRaid(50));
  const raid=G.muster(s.contracts[0],party({rage:'rotate',frenzy:'scatter'}));
  const fight=B.begin(raid);
  for(const [hp,order] of [[.5,'rotate'],[.2,'scatter']]){
    fight.raidBoss.hp=hp*fight.raidBoss.maxHp;
    B.step(fight);
    assert.equal(fight.groups[0].phaseDirective,order);
  }
  for(let i=0;i<3;i++)G.serviceResult({boss:true},true,{members:[{company:co.id}],notes:[]});
  assert.equal(G.companyLegacy(co.id).title,'hunt');
  const it={name:'검',bonus:{atk:2}};
  m.equip={weapon:it};
  for(let i=0;i<4;i++)G.equipmentRecord(m,{kills:10},c,true);
  assert.equal(it.bonus.atk,3);
  assert.ok(G.deedsText(it).includes('40처치'));
  const g=G.generals('north')[0];
  const a=h.officers[g.id]=G.officerLife(g.id);
  a.dead=true;
  G.commandYear();
  assert.equal(G.officerLife(g.id).gen,2);
  for(s.day=6;s.day<15;s.day++)G.bandYear();
  assert.equal(s.rivalry.teams.length,12);
  assert.ok(!JSON.stringify(s.rivalry.teams).includes('undefined'));
  s.facilities.dorm=3;
  const team=s.rivalry.teams[0];
  team.power=1;G.rivalTurn();
  const offer2=h.mergers[0];
  assert.ok(offer2 && !team.roster.some(v=>v.name===offer2.member.name));
  assert.ok(G.buyBand(offer2.id));
  assert.equal(G.buyBand(offer2.id),false);
  h.exiles.push({id:g.id,name:g.name,level:10,f:'north',born:s.day-36,until:s.day+2});
  assert.ok(G.enlistExile(g.id));
  const hire=s.mercs.at(-1);
  assert.equal(hire.exile,g.id);
  assert.equal(G.ageOf(hire),36);
  const enemy=G.champUnit('north',3,12,1,()=>0,false);
  const battle={groups:[{side:1,kind:'foe',units:[enemy]}],terrain:'forest'};
  G.prepareField(c,battle,[]);
  assert.ok(battle.groups[0].command?.label);
  G.officerResults({spec:battle,rec:{units:[[0]]}},false,{notes:[]});
  assert.ok(G.officerLife(enemy.general).met);
  delete s.ledger.chronicle;
  G.migrateSave();
  assert.ok(s.ledger.chronicle);
}
console.log('guild_history: cases, districts, vaults, orders, phases, heritage, equipment, command, rivals and migration passed');
