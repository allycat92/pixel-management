'use strict';
const assert = require('node:assert/strict');

const vm = require('node:vm');
const { makeScript, mulberry } = require('./bot.js');
const script = makeScript(['battle.js']);

function start(mode = 'battle', seed = 71, annual = true) {
  const store = new Map();
  const ctx = vm.createContext({
    console, Math: Object.assign(Object.create(Math), { random: mulberry(seed) }),
    localStorage: { setItem: (k, v) => store.set(k, v), getItem: k => store.get(k) || null, removeItem: k => store.delete(k) }
  });
  script.runInContext(ctx);
  const G = ctx.Game;
  G.yearTurns = annual;
  G.newGame(mode);
  G.chooseStarter(ctx.STARTER_CAPTAINS[0]);
  return { G, ctx, s: G.state, co: G.ownCompanies()[0], stats: vm.runInContext('Stats', ctx) };
}

const units = (G, co) => [{ companyId: co.id, memberIds: G.availableMembers(co).map(m => m.id) }];
// Per-post offers, roster restrictions and improvements survive save/load.
{
  const {G,s,co}=start();
  const home=G.guildPosts()[0], p='wheat', ids=units(G,co);
  assert.equal(G.stationOf(co),home);
  assert.equal(s.gold,450);
  G.buildBranch(p);
  assert.equal(s.gold,270);
  const local=()=>G.state.contracts.filter(c=>c.post===p);
  const card=local()[0];
  assert.equal(local().length,1);
  assert.notEqual(G.dispatch(card.id,ids),true);
  assert.ok(s.contracts.includes(card));
  assert.equal(G.upgradePost(p,'desk'),true);
  assert.equal(s.gold,50);
  assert.equal(G.upgradePost(p,'desk'),false);
  assert.equal(G.postLevel(home,'desk'),0);
  assert.equal(local().length,2);
  assert.ok(G.stationCompany(co.id,p));
  assert.equal(G.stationCompany(co.id,home),false);
  assert.equal(G.canDeployFrom(co,{guildBoard:true,province:home}),false);
  assert.equal(G.canDeployFrom(co,{campaign:{},province:home}),true);
  assert.ok(G.save()&&G.load());
  assert.equal(G.stationOf(G.company(co.id)),p);
  assert.equal(G.dispatch(card.id,ids),true);
  G.stockPost(p);
  assert.equal(local().length,1);
  assert.equal(G.state.accounts.postSpend,220);
  for(let i=0;i<4;i++) G.nextDay();
  assert.equal(local().length,2);
  assert.ok(local().every(x=>x.expires===2));
  assert.equal(G.state.annualReports[0].postSpend,220);
  assert.ok(G.stationCompany(co.id,home));
  G.closePost(p);
  assert.equal(local().length,0);
  assert.equal(G.postLevel(p,'desk'),0);
}
{
  const {G,s,co}=start(),p='wheat',home=G.guildPosts()[0];
  // Simulate a pre-post save with an existing branch.
  delete s.postRules;
  s.branches[p]=true;
  for(const c of s.contracts)delete c.guildBoard;
  assert.ok(G.save()&&G.load()&&G.load());
  assert.equal(G.state.contracts.filter(c=>c.post===p).length,1);
  assert.ok(G.state.contracts.some(c=>G.contractPost(c)===home));
  const squad=G.company(co.id),m=G.members(squad)[0];
  const rest=G.dailyRest(m),xp=G.trainXpOf(m,null);
  assert.ok(G.upgradePost(p,'drill')&&G.upgradePost(p,'beds'));
  assert.equal(G.dailyRest(m),rest);
  assert.equal(G.trainXpOf(m,null),xp);
  assert.ok(G.stationCompany(co.id,p));
  assert.ok(G.dailyRest(m)>rest && G.trainXpOf(m,null)>xp);
  G.closePost(p);
  assert.equal(G.stationOf(squad),home);
  assert.equal(G.dailyRest(m),rest);
  assert.equal(G.trainXpOf(m,null),xp);
}
// Four playable seasons, one annual settlement and one birthday.
{
  const {G,s,co}=start();
  const m=G.availableMembers(co)[0], age=G.ageOf(m);
  let payroll=0;
  const pay=G.weeklyPayday.bind(G);
  G.weeklyPayday=()=>{payroll++;return pay()};
  m.fatigue=80;
  assert.equal(G.restTurns(m),1);
  const annualRest=G.dailyRest(m);
  const march=G.marchFatigue(2,{war:true});
  const rests=[];
  for(let i=0;i<4;i++){
    assert.equal(G.seasonIndex(),i);
    assert.equal(G.turnsLeft(G.tripDate(3)),3);
    assert.equal(G.turnsLeft({returnDay:2}),4-i);
    assert.equal(G.tripDate(2).returnDay,i>=2?2:1);
    assert.equal(G.marchFatigue(0,{cat:'monster',type:'hunt'}),5);
    const cost=G.marchFatigue(2,{war:true});
    if(i===2)assert.ok(cost<march);
    if(i===3)assert.ok(cost>march);
    const before=m.fatigue;
    G.nextDay();
    rests.push(before-m.fatigue);
    assert.equal(payroll,i===3?1:0);
    assert.equal(s.day,i===3?2:1);
    assert.equal(G.ageOf(m),age+(i===3?1:0));
  }
  assert.ok(rests[0]>rests[1]);
  assert.ok(Math.abs(rests.reduce((a,b)=>a+b,0)-annualRest)<1e-8);
  assert.equal(G.seasonIndex(),0);
}
// A winter crossing survives save/load and only resolves on the scheduled turn.
{
  const {G,s,co}=start();
  s.season=3;
  const card=G.makeContract({type:'siege',province:'frost',issuer:'crown',target:'north',level:3,days:4});
  card.campaign={id:s.nextId++,side:'defense',slots:1};
  s.contracts.unshift(card);
  assert.ok(G.dispatch(card.id,units(G,co)));
  assert.equal(G.turnsLeft(s.missions[0]),2);
  G.nextDay();
  assert.ok(G.save() && G.load());
  assert.equal(G.turnsLeft(G.state.missions[0]),1);
  G.nextDay();
  assert.equal(G.state.missions.length,0);
  assert.equal(G.state.day,2);
  assert.equal(G.seasonIndex(),1);
}
// Faction offers, promotion, roster-wide limits and same-company friction.
{
  const {G,s}=start();
  s.factions.crown.standing=70;
  for(let i=0;i<4;i++)G.nextDay();
  const first=s.recruits.find(m=>m.elite==='crown');
  assert.ok(first && G.classTier(first)===1);
  s.factions.crown.standing=100;
  const gold=s.gold;
  G.hire(first.id);
  assert.equal(s.gold,gold);
  for(let i=0;i<4;i++)G.nextDay();
  const second=s.recruits.find(m=>m.elite==='crown');
  assert.ok(second && G.classTier(second)===2 && second.id!==first.id);
  s.factions.crown.standing=0;
  G.weeklyElites();
  assert.ok(!s.recruits.some(m=>m.elite==='crown'));
}
{
  const {G,s,ctx}=start(), jobs=new Set(), skills=new Set();
  const categories=vm.runInContext('UNIT_RULES.traitCat',ctx);
  for(const f of G.aliveFactions()){
    for(const v of [59,60,89,90,100]){
      s.factions[f].standing=v;
      G.weeklyElites();
      const m=s.recruits.find(r=>r.elite===f);
      if(v<60){ assert.ok(!m);continue; }
      assert.equal(G.classTier(m),v>=90?2:1);
      assert.ok(m.gv>=90 && categories[m.trait]==='pos');
      assert.ok(G.validElite(m));
      jobs.add(G.className(m));
      skills.add(G.kitOf(m).sk.at(-1).name);
      assert.ok(G.skillsOf(m).actives.at(-1).battle);
    }
    s.factions[f].standing=0;
  }
  assert.equal(jobs.size,20);
  assert.equal(skills.size,20);
}
{
  const {G,s}=start();
  s.gold=100000;
  s.factions.crown.standing=60;
  G.weeklyElites();
  const a=s.recruits.find(m=>m.elite==='crown');
  G.hire(a.id);
  a.level=20;
  assert.ok(!G.canMaster(a));
  s.factions.crown.standing=90;
  G.weeklyElites();
  const b=s.recruits.find(m=>m.elite==='crown');
  assert.ok(G.canMaster(a));
  G.promoteMaster(a.id,b.master);
  assert.equal(a.master,b.master);
  G.hire(b.id);
  a.status='quest';
  G.weeklyElites();
  assert.ok(!s.recruits.some(m=>m.elite==='crown'));
  const extra=G.makeElite('crown'), gold=s.gold;
  s.recruits.push(extra);
  G.hire(extra.id);
  assert.equal(s.gold,gold);
  assert.equal(G.eliteCount('crown'),2);
  a.status='idle';
  G.removeMerc(b,'test');
  G.weeklyElites();
  assert.ok(G.validElite(extra));
  G.save();
  assert.ok(G.load());
  assert.equal(G.eliteCount('crown'),1);
  assert.equal(G.className(G.state.mercs.find(m=>m.id===a.id)),G.className(a));
}
{
  const {G,s,co,stats}=start();
  s.facilities.dorm=3;
  const [a,b,c,d]=['crown','north','elves','crown'].map(f=>G.makeElite(f));
  const ordinary=G.availableMembers(co).find(m=>!G.isCaptain(m)), leader=G.leader(co);
  const before=stats.sheet(ordinary), basePower=G.power(leader);
  G.enlist(a); G.enlist(d);
  assert.equal(G.eliteFriction(b).power,5);
  assert.equal(G.eliteFriction(d).power,0);
  assert.equal(G.guildHarmony(leader),1);
  G.enlist(b);
  assert.equal(G.guildHarmony(ordinary),0.95);
  G.enlist(c);
  assert.equal(G.guildHarmony(leader),0.90);
  assert.equal(G.guildHarmony(a),0.90);
  assert.equal(G.guildHarmony(G.makeUnit('mage')),1);
  assert.equal(stats.sheet(ordinary).parts.harmony,0.90);
  assert.ok(stats.sheet(ordinary).hp < before.hp);
  assert.ok(Math.abs(G.power(leader)-basePower*0.9)<=1);
  G.assign(a.id,co.id,'aide');
  G.assign(ordinary.id,null);
  G.assign(b.id,co.id,'member');
  assert.equal(b.companyId,co.id);
  assert.equal(c.companyId,null);
  const card=G.makeContract({type:'hunt',province:'wheat',issuer:'locals',level:1});
  s.contracts.unshift(card);
  assert.ok(G.dispatch(card.id,units(G,co)));
  assert.equal(G.rel(a,b),0);
  for(const m of [a,b,c])s.factions[m.elite].standing=70;
  for(let i=0;i<4;i++)G.nextDay();
  assert.equal(G.rel(a,b),-10);
  assert.equal(G.rel(c,b),-10);
  assert.equal(G.rel(d,a),0);
  G.removeMerc(c,'test');
  assert.equal(G.guildHarmony(leader),0.95);
  G.removeMerc(b,'test');
  assert.equal(G.guildHarmony(leader),1);
  assert.ok(G.save() && G.load());
  assert.equal(G.state.mercs.find(m=>m.id===a.id).look.elite,'crown');
}



function campaign(G, s) {
  const w = s.wars.find(x => x.a === 'crown' && x.b === 'north');
  assert.ok(w);
  const c = G.campaignCard({ id: s.nextId++, attacker: w.a, defender: w.b, slots: 1 }, 'frost', 'attack', w.a, w.b, 3);
  s.contracts.unshift(c);
  return c;
}
// Defeat in the final assault replaces all partial pay, even after a save/load.
{
  const {G,s,co}=start();
  const recon=campaign(G,s);
  assert.equal(G.assaultPenalty(recon),0);
  const final=G.siegeCard(recon.operation.base,'assault',['recon'],['recon']);
  s.contracts.unshift(final);
  const fee=G.expeditionCost(final),fine=G.assaultPenalty(final);
  assert.ok(fine>0 && fee>0);
  assert.ok(G.dispatch(final.id,units(G,co)));
  assert.equal(s.gold,450-fee);
  assert.ok(G.save() && G.load());
  G.nextDay();
  const r=G.state.pendingReports.find(x=>x.quest?.id===final.id);
  assert.equal(r.gold,-fine);
  assert.equal(r.expedition,fee);
  assert.ok(r.notes.some(line=>line.includes('배상금')));
}
// Terrain is frozen at dispatch. Replays never mutate the saved map.
{
  const { G, s, co, ctx } = start();
  const B = vm.runInContext('Battle', ctx);
  const card = G.makeContract({type:'hunt', province:'frost', issuer:'north', level:1});
  const spec = G.muster(card,units(G,co));
  const old = {...spec};
  delete old.ground;
  assert.ok(!B.begin(old).ground);
  const province = {};
  for (const [id,p] of Object.entries(vm.runInContext('PROVINCES',ctx))) province[p.terrain] = id;
  for (const region of ['plains','forest','swamp','coast','desert','mountain','holy','frost']) {
    const c = {...card,province:province[region]};
    const ground = G.groundPlan(c);
    assert.equal(ground.region,region);
    const fixture = {...spec,ground};
    const serialized = JSON.stringify(fixture);
    const result = B.run(fixture);
    assert.equal(result.hash, B.run(JSON.parse(serialized)).hash);
    assert.equal(JSON.stringify(fixture),serialized);
    assert.notEqual(result.end,'time',region);
    const base = {...campaign(G,s).operation.base,province:c.province};
    const works = Object.keys(G.siegeWorks(base));
    const final = G.siegeCard(base,'assault',works,works);
    const zones = G.groundPlan(final).zones;
    assert.ok(!zones.some(z => ['wall','mud'].includes(z.kind)));
    assert.equal(zones.filter(z => z.kind === 'hill').length,1);
    if (region === 'forest') assert.equal(zones.filter(z=>z.kind==='brush').length,1);
  }
  function duel(kind,shaped=false) {
    const wall = kind === 'wall';
    const zones = [{kind,x:wall?154:0,y:wall?106:80,w:wall?12:320,h:wall?38:90}];
    if(shaped) zones[0].shape=1234;
    const st = B.begin({...old,ground:{version:shaped?2:1,zones}});
    const a = st.units[0], b = st.units.find(u=>u.side===1);
    for (const u of st.units) {
      u.stunUntil = 200;
      u.x = u.side ? 285 : 30;
      u.y = 80;
    }
    Object.assign(a,{x:130,y:125,stunUntil:0,healer:false,ultUsed:true,target:b,retarget:100});
    Object.assign(b,{x:190,y:125});
    a.skills = [{...a.skills[0],shot:null,range:10,left:100}];
    a.tactics = {chance:0,style:'rush'};
    return {st,a,b};
  }
  {
    const {st,a,b}=duel('mud',true);
    Object.assign(a,{x:2,y:82,stunUntil:200});
    Object.assign(b,{x:160,y:125});
    B.step(st);
    assert.equal(a.groundSpeed,1);
    assert.equal(b.groundSpeed,0.6);
  }
  for (const kind of ['mud','ice','fire','poison','hill','brush']) {
    const {st,a} = duel(kind);
    const hp = a.hp;
    B.step(st);
    assert.equal(a.groundSpeed,kind==='mud'?0.6:kind==='ice'?1.4:1);
    assert.equal(a.hill,kind==='hill');
    assert.equal(a.brush,kind==='brush');
    if (kind === 'fire' || kind === 'poison') {
      while (st.tick < 20) B.step(st);
      assert.ok(a.hp < hp);
    }
  }
  // Force a boss cast and check changes stay on this battle's copy.
  for (const region of ['swamp','forest','desert','coast','mountain','holy','frost']) {
    const ground = G.groundPlan({...card,province:province[region],boss:true});
    const st = B.begin({...old,ground});
    const boss = st.units.find(u => u.side === 1), target = st.units[0];
    for (const u of st.units) u.stunUntil = 100;
    // 은신과 빙판 돌진은 이번 의뢰에서 실제로 생성한 지형 안에서 시전한다.
    const zone=ground.zones.find(z=>z.kind===(region==='forest'?'brush':'ice'));
    const x=zone?zone.x+zone.w/2:120,y=zone?zone.y+zone.h/2:125;
    Object.assign(target,{x:x-30,y});
    Object.assign(boss,{boss:true,stunUntil:0,x,y});
    boss.skills = [boss.skills[0],{...boss.skills[0],tgt:'enemy',dmg:0.1,range:70,left:0}];
    const before = JSON.stringify(ground);
    B.step(st);
    assert.ok(boss.skills[1].left>0,region);
    if (region==='swamp') assert.ok(st.ground.zones[0].w > ground.zones[0].w);
    if (region==='forest') assert.ok(boss.stealthUntil>st.t);
    if (region==='coast' || region==='desert') assert.equal(st.ground.zones.length,ground.zones.length+1);
    if (region==='mountain' || region==='holy') assert.equal(st.ground.zones.length,ground.zones.length-1);
    if (region==='frost') assert.ok(boss.x < x);
    assert.equal(JSON.stringify(ground),before);
  }
  const {st,a,b} = duel('wall');
  st.shots.push({x:150,y:116,to:b,from:a,sk:a.skills[0],speed:1000});
  const hp = b.hp;
  B.step(st);
  assert.equal(st.shots.length,0);
  assert.equal(b.hp,hp);
  while (st.tick < 200 && a.x < 168) {
    B.step(st);
    assert.ok(a.x<154 || a.x>166 || a.y<106 || a.y>144);
  }
  assert.ok(a.x>=168,'even a novice should get around the wall');
}

// Same treasury, different client history. Include debt and legacy weekly mode.
for (const gold of [0, 10000]) for (const completed of [0, 8]) {
  const { G, s } = start();
  s.stats.completed = completed;
  assert.equal(G.guildRent(5), 0);
  assert.equal(G.guildRent(6), completed ? 0 : 10);
  assert.equal(G.guildRent(20), completed ? 20 : 60);
  s.day = 10;
  s.gold = gold;
  const f = G.paydayForecast();
  assert.equal(f.rent, completed ? 10 : 50);
  assert.equal(f.need, G.paydayTotal());
  s.day++;
  G.weeklyPayday();
  assert.equal(s.gold, f.after);
  G.yearTurns = false;
  assert.equal(G.guildRent(), 0);
}
// Hold cash and roster constant at the start, compare twelve annual bills.
for (const completed of [0, 8]) {
  const { G, s } = start();
  s.gold = 10000;
  s.stats.completed = completed;
  let paid = 0;
  for (let year = 1; year <= 12; year++) {
    const due = G.guildRent();
    G.dayRun();
    const r = s.annualReports[0];
    assert.equal(r.year, year);
    assert.equal(r.rent, due);
    assert.equal(r.closing, r.opening + r.reward + r.other - r.payroll);
    paid += r.rent;
  }
  assert.equal(paid, completed ? 50 : 270);
}
// Run the real step loop with controlled positions and no competing casts.
{
  const { G, s, co, ctx } = start();
  const B = vm.runInContext('Battle', ctx);
  const m = s.mercs[0];
  const novice = { ...m, trait: 'none', trait2: null, trait3: null, level: 1 };
  assert.equal(G.tacticsOf(novice).chance, 30);
  assert.equal(G.tacticsOf({ ...novice, trait: 'focused' }).chance, 45);
  assert.equal(G.tacticsOf({ ...novice, trait: 'impatient' }).chance, 18);
  for (const [gv, cap, chance] of [[0,40,54],[60,70,72],[100,90,84],[119,99,89],[120,100,90]]) {
    const veteran = { ...novice, gv, level: 21 };
    const t = G.tacticsOf(veteran);
    assert.equal(t.cap, cap);
    assert.equal(t.skill, cap);
    assert.equal(t.chance, chance);
    assert.equal(G.tacticsOf({ ...veteran, level: 1 }).maxChance, chance);
  }
  assert.equal(G.tacticsOf({ ...novice, gv: 120, level: 21, trait: 'genius' }).chance, 98);
  assert.equal(G.tacticsOf({ ...novice, gv: 60, level: 14 }).skill, 65);
  assert.equal(G.tacticsOf({ ...novice, gv: 60, level: 15 }).skill, 70);
  assert.equal(G.tacticsOf({ ...novice, gv: null, apt: 'C', command: true }).cap, 70);
  assert.equal(G.tacticsOf(G.leader(co)).cap, 90);
  const card = G.makeContract({ type: 'hunt', province: 'frost', issuer: 'north', level: 1 });
  const spec = G.muster(card, units(G, co));
  const saved = JSON.stringify(spec), hash = B.run(spec).hash;
  assert.equal(G.tacticsOf({ ...novice, fieldBattles: 500, quests: 500 }).skill, 0);
  assert.equal(G.tacticsOf(G.makeVeteran('warrior',4,mulberry(1),{gv:60})).skill, 15);
  G.gainExp(m,G.expToNext(m),mulberry(7),'training');
  assert.equal(G.tacticsOf(m).skill,5);
  assert.equal(B.run(JSON.parse(saved)).hash, hash);
  assert.equal(G.muster(card, units(G, co)).groups[0].units.find(u => u.id === m.id).tactics.chance, G.tacticsOf(m).chance);
  const cap = G.leader(co);
  assert.equal(G.orderAcceptance(cap), null);
  const base = G.orderAcceptance(novice).chance;
  assert.equal(G.orderAcceptance({ ...novice, trait: 'loyal' }).chance, base + 15);
  assert.equal(G.orderAcceptance({ ...novice, trait: 'loner' }).chance, base - 15);
  assert.equal(G.orderAcceptance({ ...novice, fieldBattles: 25 }).chance, base);
  const frozen = spec.groups[0].units.find(u => u.id === m.id).tactics.accept;
  G.addRel(cap, m, 40);
  assert.equal(G.orderAcceptance(m).chance, frozen + 10);
  assert.equal(B.run(spec).hash, hash);
  assert.ok(spec.groups[0].units.every(u => u.tactics.drill === 2));
  {
    assert.ok(!B.begin(JSON.parse(saved)).field);
    const multi = JSON.parse(saved);
    const extra = JSON.parse(saved).groups[0];
    extra.units.forEach(u => { u.id += 1000; u.tactics.chance = 99; });
    multi.groups.push(extra);
    const st = B.begin(multi);
    B.step(st);
    assert.equal(st.field.chief.tactics.chance, 99);
    st.field.chief.alive = false;
    B.step(st);
    assert.ok(st.field.chief.alive && st.field.chief.tactics.chance < 99);
    for (const g of multi.groups) for (const u of g.units) if (u.tactics) u.tactics.drill = 1;
    assert.ok(!B.begin(multi).field);
    s.rep = 3200;
    s.gateRank = 6;
    s.provClears.wheat = 100;
    delete s.regionClears;
    G.checkBosses();
    const boss = B.begin(G.muster(s.contracts.find(c => c.boss === 'wheat'), units(G, co)));
    assert.ok(boss.field.boss.boss);
    while (!boss.over && !boss.field.boss.openUntil) B.step(boss);
    assert.ok(boss.field.boss.openUntil > boss.t);
  }
  function cast(style, chance, mode, accept, drill = false) {
    const st = B.begin(JSON.parse(saved));
    const [leader, u, friend] = st.units.filter(x => x.side === 0);
    const [near, far, third] = st.units.filter(x => x.side === 1);
    for (const x of st.units) Object.assign(x, { stunUntil: 5, x: 400, y: 100, stealthUntil: 0 });
    leader.tactics = { chance: mode === 'order' ? 100 : 0, style: 'rush' };
    Object.assign(u, { x: 100, stunUntil: 0, tactics: { chance, style }, cls: 'mage', pv: null, ultD: null, healer: false });
    if (accept != null) u.tactics.accept = accept;
    if (drill) u.tactics.drill = 1;
    const timed = ['tempo','support','frontOnly','exposed'].includes(mode);
    if (timed) {
      leader.tactics = { chance: 100, style };
      leader.x = 125;
      leader.target = mode === 'support' ? near : null;
      for (const a of st.units.filter(a => a.side === 0 && a !== u)) {
        a.skills = [{ range: 20, left: 10, shot: mode === 'exposed' ? 'arrow' : null }];
        a.healer = false;
      }
    }
    const heal = mode === 'heal' || mode === 'critical';
    u.skills = [{ left: 10, shot: 'arrow', range: 100 },
      { name: 'test', left: 0, range: 100, cd: 6, shot: 'arrow', tgt: heal ? 'hurt' : 'enemy', aoe: mode === 'group' ? 12 : 0, dmg: 1 }];
    Object.assign(near, { healer: false, skills: [{ left: 4 }], captain: false, x: 130 });
    far.x = 155; far.healer = true; third.x = 160;
    if (accept != null && mode === 'order') {
      near.scale = 1;
      far.x = 140;
    }
    if (mode === 'range') {
      // The preferred healer moved out of reach during the retarget cooldown.
      u.skills[0].left = 0;
      u.skills[0].dmg = 1;
      u.skills[0].cd = 1;
      u.skills[1].left = 5;
      near.x = 196; far.x = 203; third.x = 250;
      u.target = far; u.retarget = 0.4;
    }
    if (mode === 'frontOnly') delete u.skills[0].shot;
    if (mode === 'front') {
      for (const e of st.units.filter(x => x.side === 1)) {
        e.healer = false;
        e.skills = [{ left: 4 }];
        e.scale = 1;
      }
      u.skills = [{ left: 4, range: 30, dmg: 1 }];
      near.x = 114; far.x = 123; far.captain = true;
      near.hp = near.maxHp * 0.15;
      B.step(st);
      return [near, far].indexOf(u.target);
    }
    if (mode === 'hidden') far.stealthUntil = 5;
    if (mode === 'taunt') { u.tauntUntil = 5; u.tauntBy = near; }
    if (mode === 'guard') { near.x = 135; friend.x = 172; friend.healer = true; }
    if (mode === 'finish') far.hp = far.maxHp * 0.1;
    if (heal) {
      friend.x = 120; friend.hp = friend.maxHp * 0.45;
      leader.x = 145; leader.hp = leader.maxHp * (mode === 'critical' ? 0.15 : 0.40);
      near.target = friend; near.reach = 20;
    }
    B.step(st);
    if (timed) return u.skills[1].left;
    const target = st.shots.find(x => x.from === u).to;
    return [near, far, leader, friend].indexOf(target);
  }
  assert.equal(cast('rush', 0), 0);
  assert.equal(cast('rush', 100), 1);
  assert.equal(cast('rush', 100, 'hidden'), 0);
  assert.equal(cast('rush', 100, 'taunt'), 0);
  assert.equal(cast('careful', 100), 0);
  assert.equal(cast('careful', 100, 'order'), 1); // old snapshot
  assert.equal(cast('careful', 100, 'order', 100), 1);
  assert.equal(cast('careful', 100, 'order', 0), 0);
  assert.equal(cast('careful', 0, 'order', 100), 1);
  assert.equal(cast('careful', 0, 'order', 0), 0);
  assert.equal(cast('rush', 100, 'range', 100), 0);
  assert.equal(cast('rush', 0, 'range', 0), 0);
  assert.equal(cast('rush', 100, 'front', 100), 0);
  assert.equal(cast('rush', 100, 'taunt', 100), 0);
  assert.equal(cast('rush', 100, 'hidden', 100), 0);
  assert.equal(cast('careful', 100, 'group'), 1);
  assert.equal(cast('guard', 100, 'guard'), 1);
  assert.equal(cast('focus', 100, 'finish'), 1);
  assert.equal(cast('guard', 0, 'heal'), 2);
  assert.equal(cast('guard', 100, 'heal'), 3);
  assert.equal(cast('guard', 0, 'heal', 0, true), 3); // nearest injured ally
  assert.equal(cast('guard', 0, 'critical', 0, true), 2);
  const single = cast('focus', 100, 'tempo', 100, true);
  assert.ok(cast('focus', 100, 'support', 100, true) < single);
  assert.ok(cast('focus', 0, 'tempo', 100, true) > single);
  assert.equal(cast('focus', 100, 'support', 100), cast('focus', 100, 'tempo', 100));
  const pace = (style, mode, chance = 100) =>
    cast(style, chance, mode, 100, true) / cast(style, chance, mode, 100);
  assert.ok(Math.abs(pace('focus', 'support') - 0.9) < 1e-6);
  assert.ok(pace('rush', 'frontOnly') < 1 && pace('rush', 'exposed') > 1);
  assert.ok(Math.abs(pace('guard', 'frontOnly') - 1.055) < 1e-6);
  assert.ok(Math.abs(pace('guard', 'frontOnly', 0) - 1.16) < 1e-6);
  s.contracts.unshift(card);
  assert.ok(G.dispatch(card.id, units(G,co)));
  assert.equal(m.fieldBattles, undefined);
}

// A mentor ranks only compatible, trusted officers. Choice stays fixed after departure.
for (const route of ['formal', 'leave', 'decline']) {
  const formal = route === 'formal';
  const { G, s, co } = start();
  const mentor = G.leader(co);
  mentor.trait = 'brave';
  const officers = [60, 95, 75].map((gv, i) => {
    const m = G.makeUnit('warrior', 1, mulberry(41+i), { gv });
    G.enlist(m);
    Object.assign(m, { officer: true, companyId: co.id, quests: 12, aideRuns: 5, str: i === 2 ? 200 : 10, trait: 'lucky' });
    G.addRel(mentor, m, 55 - i * 10);
    return m;
  });
  const [friend, talent, strong] = officers;
  for (const [key, expected] of [['ironwall', friend], ['tactician', talent], ['blademaster', strong]]) {
    mentor.cap = key;
    assert.equal(G.heirPlan(mentor).heir.id, expected.id);
  }
  G.addRel(mentor, strong, -20);
  assert.notEqual(G.heirPlan(mentor).heir.id, strong.id);
  G.addRel(mentor, strong, 20);
  G.teachHeirs();
  assert.equal(G.rel(mentor, strong), 40);
  G.archiveCareer(mentor, '전사');
  G.removeMerc(mentor, '', '', 0);
  co.aideId = friend.id;
  assert.equal(G.succeed(friend.id, 0), false);
  assert.equal(G.manualCount(s.alumni[0]), 0);
  if (!formal) {
    if (route === 'leave') G.removeMerc(strong, '', '', 0);
    else {
      assert.equal(G.declineHeir(friend.id, s.alumni[0]), false);
      assert.ok(G.declineHeir(strong.id, s.alumni[0]));
      assert.equal(G.declineHeir(strong.id, s.alumni[0]), false);
    }
    assert.equal(G.manualCount(s.alumni[0]), 1);
  }
  co.aideId = formal ? strong.id : friend.id;
  G.save();
  assert.ok(G.load());
  const a = G.state.alumni[0], m = G.aideOf(G.ownCompanies()[0]);
  m.level = 21;
  const before = G.tacticsOf(m);
  assert.ok(G.succeed(m.id, 0));
  assert.equal(G.tacticsOf(m).skill, before.skill + (formal ? 4 : 0));
  assert.equal(m.level, 21);
  assert.equal(G.manualCount(a), 0);
  assert.equal(m.formalHeir, formal);
  assert.equal(m.taughtStyle, formal ? 'rush' : undefined);
  assert.equal(m.gv, formal ? 83 : 60);
  assert.equal(G.hasTrait(m, 'brave'), formal);
  assert.ok(G.hasTrait(m, 'lucky'));
  assert.equal(G.growthOf(m).str > G.growthOf(mentor).str, formal);
  assert.equal(G.succeed(m.id, 0), false);
}

// Every unique class can pass down without transferring its owner's identity.
{
  const { G, s, co, ctx } = start();
  const jobs = vm.runInContext('LEGACY_JOBS.map(k => [k, CAPTAIN_CLASSES[k], HERO_CLASSES[k]])', ctx);
  assert.equal(new Set(jobs.map(j => j[0])).size, 56);
  G.removeMerc(G.leader(co), '', '', 0);
  for (const [key, captain, hero] of jobs) {
    const job = captain || hero;
    const m = G.makeUnit(job.style, 1, mulberry(99), {gv:60});
    G.enlist(m);
    Object.assign(m, { companyId: co.id, officer: true, quests: 12, aideRuns: 5 });
    co.aideId = m.id;
    s.alumni = [{ name: '전임자', job: job.name, end: '전사' }];
    assert.equal(G.legacyOf(s.alumni[0]), key);
    assert.equal(G.manualCount(s.alumni[0]), 1);
    const base = m.cls;
    m.cls = base === 'mage' ? 'warrior' : 'mage';
    assert.equal(G.succeed(m.id, 0), false);
    m.cls = base;
    assert.ok(G.succeed(m.id, 0), key);
    assert.equal(G.className(m), job.name);
    assert.equal(m.look.legacy, key);
    assert.ok(!m.hero && !m.cap && !m.hcls);
    assert.equal(G.kitOf(m).sk, captain ? job.acts : job.aideActs);
    assert.ok(G.skillsOf(m).actives.length);
    G.growthOf(m);
    s.birthYears[m.id] = s.day - 60;
    assert.ok(G.retire(m.id));
    assert.equal(s.alumni.at(-1).legacy, key);
    assert.equal(s.alumni.at(-1).manual, 1);
  }
}
// Convert a daily save once, leaving a deployed party's snapshot and return date intact.
{
  const { G, s, co } = start('battle', 71, false);
  const card = s.contracts.find(c => c.type === 'hunt');
  G.dispatch(card.id, units(G, co));
  const before = JSON.stringify(s.missions[0]);
  const attack = campaign(G, s);
  assert.ok(!attack.operation);
  G.save();
  G.yearTurns = true;
  assert.ok(G.load());
  assert.equal(G.state.yearRules, 1);
  assert.equal(JSON.stringify(G.state.missions[0]), before);
  assert.equal(G.state.contracts.find(x => x.id === attack.id).operation.stage, 'recon');
  assert.ok(G.load());
  assert.equal(G.state.contracts.filter(c => c.operation).length, 1);
}

for (const mode of ['battle', 'roll']) {
  for (const type of ['hunt', 'magic', 'explore', 'escort', 'defense']) {
    const { G, s, co } = start(mode);
    const c = G.makeContract({ type, province: 'frost', issuer: 'north', level: 1 });
    s.contracts.unshift(c);
    const offers = s.contracts.length, count = s.stats.completed + s.stats.failed;
    assert.equal(G.contractDays(c, units(G, co)), 0);
    assert.ok(G.monsterBoardCard(c));
    assert.equal(G.yearDuration(c, 20), 0);
    assert.equal(G.localEventContract(c), !['escort','defense'].includes(type));
    for (const key of ['boss','story','capStory','campaign'])
      assert.equal(G.instantContract({ ...c, [key]: true }), false);
    assert.equal(G.dispatch(c.id, units(G, co)), true);
    assert.equal(s.day, 1);
    assert.ok(!co.missionId && !s.missions.length);
    assert.equal(s.contracts.length, offers - 1);
    assert.equal(s.stats.completed + s.stats.failed, count + 1);
    assert.ok(s.pendingReports.some(r => r.quest?.id === c.id));
    assert.ok(!G.dispatch(c.id, units(G, co)));
    assert.equal(s.stats.completed + s.stats.failed, count + 1);
    assert.ok(G.save() && G.load());
    assert.equal(G.state.day, 1);
  }
}
{
  const { G, s, co } = start();
  assert.equal(G.daysToPayday(), 1);
  assert.equal(G.companyTerm(), 4);
  assert.deepEqual([...G.upkeepDaysIfSigned()], [2,3,4,5]);
  const v = s.mercs[0];
  v.quests = 100;
  v.level = 21;
  const born = s.birthYears[v.id];
  s.day = born + 49;
  assert.ok(G.save() && G.load());
  const restored = G.state.mercs.find(m => m.id === v.id);
  assert.equal(G.serviceWear(restored), 0);
  G.state.day++;
  assert.equal(G.serviceWear(restored), 1);
  G.state = s;
  for (const [age, wear] of [[34,0],[35,0],[36,0],[49,0],[50,1],[54,5],[55,7],[60,17],[63,23],[76,49],[77,50],[85,50]]) {
    s.day = born + age;
    assert.equal(G.ageOf(v), age);
    assert.equal(G.serviceWear(v), wear);
    for (const k of ['str', 'dex', 'int', 'maxHp']) {
      assert.equal(G.fieldStat(v, k), Math.max(1, Math.round(v[k] * (100 - wear) / 100)));
    }
    assert.equal(!!G.retirementBlock(v), age < 35);
  }
  assert.equal(G.retire(v.id), true);
  assert.equal(s.alumni.at(-1).age, 85);
  const m = G.makeUnit('warrior', 1, mulberry(99), {gv:60});
  G.enlist(m);
  s.day += 3;
  assert.equal(G.apprenticeBonus(m, 'training'), 160);
  s.day+=8;
  assert.equal(G.apprenticeBonus(m, 'mission'), 160);
  m.level=20;
  assert.equal(G.apprenticeBonus(m, 'training'), 8);
  m.level=21;
  assert.equal(G.apprenticeBonus(m, 'mission'), 0);
}
{
  const { G, s, co } = start();
  const recon = campaign(G, s);
  assert.ok(G.dispatch(recon.id, units(G, co)));
  assert.equal(s.day, 1);
  const options = () => G.state.contracts.filter(c => c.operation);
  const pick = stage => options().find(c => c.operation.stage === stage);
  assert.equal(options().length, 5);
  assert.ok(pick('engineers') && pick('heights'));
  const engineering = pick('engineers');
  assert.equal(G.contractDays(engineering,units(G,co)),1);
  const stale = pick('assault').id;
  for (const stage of ['supplies','reserves','assault']) {
    const c = pick(stage);
    assert.ok(c);
    assert.equal(G.contractDays(c, units(G, co)), 1);
    const penalty=stage==='assault'?Math.max(1,Math.round(c.reward*.2)):0;
    assert.equal(G.assaultPenalty(c),penalty);
    assert.ok(G.dispatch(c.id, units(G, co)));
    assert.equal(options().length, 0);
    assert.ok(!G.dispatch(stale, units(G, co)));
    assert.ok(G.save() && G.load());
    assert.equal(G.state.missions.length, 1);
    assert.equal(G.state.missions[0].assaultPenalty||0,penalty);
    G.nextDay();
    assert.ok(!pick(stage));
    if (stage !== 'assault') {
      assert.equal(G.owner('frost'), 'north');
      assert.ok(pick('assault').operation.cleared.includes(stage));
    }
  }
  assert.equal(G.state.day, 1);
  assert.equal(G.seasonIndex(),3);
  assert.equal(options().length, 0);
}
{
  const { G, s, co } = start();
  const c = campaign(G, s);
  G.siegeReturn(c, false, { notes: [] });
  assert.equal(s.contracts.filter(x => x.operation?.stage === 'assault').length, 0);
  const card = (ops) => G.siegeCard(c.operation.base, 'assault', ['recon', ...ops], ['recon', ...ops]);
  const map = ops => G.muster(card(ops), units(G, co)).ground.zones;
  assert.ok(map([]).some(z=>z.kind==='wall'));
  assert.ok(!map(['engineers']).some(z=>z.kind==='wall'));
  assert.equal(map(['heights']).filter(z=>z.kind==='hill').length,1);
  const groups = ops => G.muster(card(ops), units(G, co)).groups.filter(g => g.side === 1);
  const plain = groups([]), cut = groups(['supplies']), thin = groups(['reserves']);
  plain.forEach((g,i) => {
    assert.equal(cut[i].units.length, g.units.length);
    assert.ok(cut[i].units[0].st.hp < g.units[0].st.hp);
    assert.equal(thin[i].units.length, g.units.length - 1);
    assert.deepEqual(thin[i].units[0].st, g.units[0].st);
  });
  const failed = G.siegeCard(c.operation.base, 'supplies', ['recon'], ['recon']);
  G.siegeReturn(failed, false, { notes: [] });
  assert.ok(!s.contracts.some(x => x.operation?.stage === 'supplies'));
  assert.ok(!s.contracts.find(x => x.operation?.stage === 'assault').operation.cleared.includes('supplies'));
}
// Same promotion path, no gear. At maximum age wear, only the growth ceiling
// should come close to a prime veteran with captain-grade growth (100).
{
  const { G, s } = start();
  for (const cls of ['warrior', 'archer', 'mage', 'cleric', 'rogue']) {
    const power = (gv, age) => {
      const m = G.makeVeteran(cls, G.tierCap(2), mulberry(42), { gv, trait: 'none' });
      s.birthYears[m.id] = s.day - age;
      return G.power(m);
    };
    const prime = power(100, 30), old = power(120, 77);
    assert.ok(old > prime * 0.90 && old < prime, cls);
    assert.ok(power(110, 77) < prime * 0.85, cls);
  }
}

// A successful instant dispatch settles exactly once, including across reloads.
for (const mode of ['battle', 'roll']) {
  const { G, s, co } = start(mode);
  const { id, team, bonus } = s.rivalry.offer;
  // The forecast affects starting offers. Use a trained party for the victory settlement fixture.
  const rng = mulberry(71);
  for (const unit of G.availableMembers(co)) for (let i=0;i<4;i++) G.levelUp(unit,true,rng);
  const m = s.mercs[0], age = G.ageOf(m);
  assert.ok(G.dispatch(id, units(G, co)));
  assert.equal(G.ageOf(m), age);
  const report = s.pendingReports.find(r => r.quest?.id === id);
  assert.ok(report.notes.some(line => line.includes('+' + bonus + '금')));
  assert.equal(s.rivalry.teams[team].losses, 1);
  G.save();
  assert.ok(G.load());
  assert.equal(G.state.rivalry.offer, null);
  assert.equal(G.state.rivalry.history.length, 1);
  assert.equal(G.ageOf(G.state.mercs[0]), age);
}
{
  const { G, s } = start();
  const { id, team } = s.rivalry.offer;
  const age = G.ageOf(s.mercs[0]);
  G.dayRun();
  assert.equal(G.ageOf(s.mercs[0]), age + 1);
  assert.equal(s.rivalry.teams[team].wins, 1);
  assert.ok(!s.contracts.some(c => c.id === id));
  assert.equal(s.rivalry.year, 2);
  const contested = () => {
    const p = s.scout.list[0];
    for (let i = 1; i <= 200 && !p.rival; i++) {
      p.seed = i;
      G.scoutRivalRoll(p, null);
    }
    assert.equal(p.rival.name, s.rivalry.teams[p.rival.team].name);
    return p;
  };
  const p = contested();
  s.gold = 10000;
  G.scoutHire(p.key);
  assert.equal(G.ageOf(s.mercs.at(-1)), s.day - p.birthYear);
  assert.equal(s.rivalry.teams[p.rival.team].losses, 1);
  const other = contested();
  const rival = s.rivalry.teams[other.rival.team], wins = rival.wins;
  s.day++;
  G.scoutDaily();
  assert.equal(rival.wins, wins + 1);
}
{
  const { G, s } = start();
  const m = s.mercs[0], age = G.ageOf(m);
  delete s.birthYears;
  delete s.rivalry;
  s.day += 10;
  G.save();
  assert.ok(G.load());
  assert.equal(G.ageOf(G.state.mercs[0]), age + 10);
  assert.equal(G.state.rivalry.year, s.day);
}
{
  const { G, s } = start();
  const b = s.rivalry, t = b.teams[0], c = s.contracts.find(x => G.rivalOffer(x));
  for (const k of ['relief', 'nearHome', 'capPity', 'story', 'campaign', 'boss']) {
    assert.equal(G.rivalEligible({ ...c, [k]: true }), false);
  }
  const report = { gold: 1, notes: [] };
  G.settleRival(c, false, report);
  G.settleRival(c, true, report);
  assert.equal(t.wins, 1);
  assert.equal(report.gold, 1);
  s.day += 3;
  G.openRivalYear();
  assert.equal(b.offer.bonus, Math.ceil(c.reward * 0.25));
}
// Annual games have no guild readiness gate. Older pending seals are settled once.
for (const mode of ['battle','roll']) {
  for (const pending of [false,true]) {
    const {G,s,ctx}=start(mode);
    const seal=vm.runInContext("WORLD.seals.find(x=>x.grade==='great')",ctx);
    const by=seal.keepers[0];
    assert.equal(G.rankIndex(),0);
    assert.ok(!G.sealGateOn() && G.sealReady());
    assert.equal(G.sealStatus(),null);
    assert.ok(!s.calamity);
    if (pending) {
      s.sealWait={key:seal.key,by,day:s.day};
      assert.ok(G.save() && G.load());
      G.dayRun();
    } else G.breakSeal(seal,by);
    assert.equal(G.state.sealWait,undefined);
    assert.equal(G.state.calamity,seal.holds);
    const count=G.state.resonance;
    G.sealWaitDaily();
    assert.equal(G.state.resonance,count);
  }
}
// A first-year guild can post a full difficulty vault without boss clears.
for (const route of ['seal','treasure']) {
  const {G,s}=start();
  assert.equal(G.marchFatigue(0,{cat:'monster'}),5);
  assert.equal(G.marchFatigue(0,{cat:'monster',boss:true}),10);
  assert.equal(G.marchFatigue(1,{cat:'conflict'}),17);
  assert.equal(s.day,1);
  assert.equal(G.rankIndex(),0);
  assert.equal(Object.values(s.bossDefeated).filter(Boolean).length,0);
  assert.equal(G.ruinPlan().level,10);
  const site=G.ruinPlan().p;
  for(let step=0;step<5;step++) {
    assert.equal(G.ruinPlan().step,step);
    if(step===2) assert.ok(!G.postRuin('advance'));
    assert.ok(G.postRuin(step===2?route:'advance'));
    assert.ok(!G.postRuin('advance'));
    assert.ok(G.save() && G.load());
    const st=G.state,card=st.contracts.find(c=>c.ruin);
    assert.equal(card.province,site);
    assert.ok(!G.rivalEligible(card));
    assert.equal(card.ruin.count,step===4?(route==='seal'?2:3):0);
    if(step===4) {
      assert.equal(card.level,route==='seal'?13:14);
      assert.ok(G.specialBattle(card));
      assert.ok(G.groundPlan(card).boss);
    }
    const co=G.ownCompanies()[0];
    for(const m of G.members(co)) Object.assign(m,{status:'idle',fatigue:0,str:2500,dex:2500,int:2500,maxHp:4000,hp:4000});
    const before=st.inventory.length;
    assert.ok(G.dispatch(card.id,units(G,co)));
    const report=st.pendingReports.find(r=>r.quest?.id===card.id);
    assert.equal(report.notes.filter(n=>n.includes('유적 발굴')).length,card.ruin.count);
    const drops=st.inventory.slice(before,before+card.ruin.count);
    assert.equal(new Set(drops.map(m=>m.slot)).size,card.ruin.count);
    assert.ok(drops.every(item=>item.tier===5 && item.name.startsWith('왕묘의 ')));
    assert.ok(!G.postRuin('advance'));
    assert.ok(!G.dispatch(card.id,units(G,co)));
    st.day++;
  }
  assert.equal(G.state.ledger.vaults,1);
  assert.ok(!G.postRuin('advance'));
  G.state.day+=2;
  assert.ok(G.postRuin('advance'));
  const retry=G.state.contracts.shift();
  G.finishRuin(retry,false,{notes:[]});
  assert.equal(G.ruinPlan().step,0);
  assert.ok(!G.postRuin('advance'));
  G.state.day++;
  assert.ok(G.postRuin('advance'));
}
for(const win of [false,true]) {
  const {G,s}=start(), b=s.rivalry;
  const target=s.contracts.find(c=>G.rivalOffer(c));
  const next=()=>G.makeContract({type:'hunt',province:'wheat',issuer:'locals'});
  const prospect={src:'send',name:'test',gv:100,level:10,until:s.day+4};
  const report={gold:0,notes:[]};
  if(!win) {
    s.scout.list.push(prospect);
    G.settleRival(next(),true,report);
    assert.equal(b.offer.remaining,1);
    G.settleRival(next(),true,report);
    assert.equal(prospect.rival.team,0);
    assert.ok(!s.contracts.includes(target));
    s.scout.list.pop();
  } else G.settleRival(target,true,report);
  assert.equal(b.offer,null);
  assert.equal(next().marketRate,win?20:-20);
  assert.ok(G.save() && G.load());
  assert.equal(next().marketRate,win?20:-20);
  G.state.day+=4;
  assert.equal(next().marketRate,undefined);
}
// Cash flow, turnover, diplomacy and relationship records must survive reload.
for (const mode of ['battle', 'roll']) {
  const { G, s, co, stats } = start(mode);
  const [a, b, c] = s.mercs;
  s.pendingReports = [];
  G.addRel(a, b, 45);
  const party = [a,b];
  const before = G.power(a, null, party);
  assert.ok(G.guildTalk(a, b));
  assert.equal(G.rel(b, a), 60);
  assert.equal(G.partyBond(a, party), 1.12);
  assert.equal(stats.parts(a, { party }).bond, 1.12);
  assert.ok(G.power(a, null, party) > before);
  assert.equal(G.guildTalk(a, c), false);
  assert.equal(s.gold, s.accounts.opening - 20);
  G.addRel(a, c, 70);
  assert.equal(G.partyBond(a, [a,b,c]), 1.2);
  const id = s.rivalry.offer.id;
  assert.ok(G.dispatch(id, units(G, co)));
  const {gold:reward,outcome} = s.pendingReports.find(x => x.quest?.id === id);
  const win = Number(['great','success'].includes(outcome));
  assert.equal(s.annualReports, undefined);
  const sub = G.makeUnit('warrior', 1, mulberry(99), {gv:60});
  G.enlist(sub, s.day - 40);
  assert.ok(G.retire(sub.id));
  G.dayRun();
  const r = s.annualReports[0];
  assert.equal(r.year, 1);
  assert.equal(r.roster, 4);
  assert.equal(r.joined, 1);
  assert.equal(r.retired[0], sub.name);
  assert.equal(r.completed, win);
  assert.equal(r.failed, 1-win);
  assert.equal(r.reward, reward);
  assert.equal(r.wins, win);
  assert.equal(r.losses, 1-win);
  assert.ok(r.payroll > 0);
  assert.equal(r.opening + r.reward + r.other - r.payroll, s.gold);
  assert.equal(r.closing, s.accounts.opening);
  assert.ok(r.bonds.some(line => line.includes('맹우')));
  G.save();
  assert.ok(G.load());
  G.closeAccounts();
  assert.equal(G.state.annualReports.length, 1);
  assert.equal(G.state.pendingReports.filter(x => x.special === 'annual').length, 1);
  const [x,y] = G.state.mercs;
  G.addRel(x,y,-100);
  assert.equal(G.bondTier(G.rel(x,y)), '불화');
  const val = G.rel(x,y);
  assert.ok(G.guildTalk(x,y));
  assert.equal(G.rel(x,y), val + 25);
  G.feast();
  assert.equal(G.feastReady(), false);
  G.dayRun();
  assert.equal(G.feastReady(), true);
}
// Old rosters keep their names. The recruit, promotion and save paths keep a single identity.
{
  const { G, s } = start();
  const m = s.mercs[0];
  m.name = '아리아';
  delete m.look.uniform;
  delete m.look.face;
  delete m.look.gender;
  G.save();
  assert.ok(G.load());
  const veteran = G.state.mercs[0];
  assert.equal(veteran.name, '아리아');
  assert.equal(veteran.look.gender, 'female');
  assert.equal(veteran.look.face, 'l_2');
  const p = G.state.scout.list[0];
  G.scoutHire(p.key);
  const hire = G.state.mercs.at(-1);
  assert.equal(hire.name, p.name);
  const identity = look => [look.gender, look.face, look.uniform, look.skin, look.hair];
  assert.deepEqual(identity(hire.look), identity(p.look));
  const u = identity(veteran.look);
  G.applyPromotion(veteran, 'paladin');
  G.applyMaster(veteran, 'guardian');
  G.state.day += 45;
  G.save();
  assert.ok(G.load());
  assert.deepEqual(identity(G.state.mercs[0].look), u);
}
// A regular member qualifies through actual service. Passing command does not
// replace the character with a story captain or reset their class and portrait.
for (const mode of ['battle','roll']) {
  const { G, s, co } = start(mode);
  const m = s.mercs[0], leader = G.leader(co);
  assert.equal(G.advanceOfficer(m.id), false);
  m.quests = 11;
  assert.equal(G.advanceOfficer(m.id), true);
  assert.equal(G.aideOf(co), m);
  assert.equal(G.kitOf(m).sk.length, 3);
  assert.equal(G.advanceOfficer(m.id, true), false);
  const portrait = m.look.officer;
  assert.ok(Number.isInteger(portrait));
  G.addRel(m, leader, 60);
  assert.equal(G.liaisonBonus(co, [leader,m]), 5);
  assert.equal(G.liaisonBonus(co, [leader]), 0);
  m.aideRuns = 4;
  assert.ok(G.dispatch(s.rivalry.offer.id, units(G,co)));
  assert.equal(m.aideRuns, 5);
  assert.equal(leader.commandRuns, 1);
  s.birthYears[leader.id] = s.day - 55;
  assert.ok(G.retire(leader.id));
  assert.equal(s.alumni.at(-1).duty, '고문');
  assert.ok(G.succeed(m.id, 0));
  assert.equal(m.mentorName, leader.name);
  assert.equal(G.succeed(m.id, 0), false);
  assert.equal(G.aideOf(co), null);
  assert.equal(G.leader(co), m);
  assert.equal(G.advanceOfficer(m.id,true), false);
  assert.equal(G.leadOf(m), G.leadOf(leader));
  assert.equal(G.className(m), G.className(leader));
  assert.equal(G.kitOf(m).sk, G.kitOf(leader).sk);
  assert.equal(G.skillsOf(m).actives.length, 3);
  const next = G.makeContract({type:'hunt',province:'frost',issuer:'north',level:1});
  s.contracts.unshift(next);
  assert.ok(G.dispatch(next.id, units(G,co)));
  assert.equal(m.commandRuns, 1);
  for (const [age,stage] of [[39,0],[40,1],[54,1],[55,2]]) {
    s.day = s.birthYears[m.id] + age;
    assert.equal(G.portraitStage(m.look), stage);
    assert.equal(G.portraitStage({ born: m.look.born, hcls: 'silverscout' }), stage);
  }
  G.save();
  assert.ok(G.load());
  const successor = G.leader(G.ownCompanies()[0]);
  assert.equal(successor.id, m.id);
  assert.equal(successor.name, m.name);
  assert.equal(successor.look.officer, portrait);
  assert.ok(G.isCaptain(successor));
  assert.equal(G.ageOf(successor),55);
}
{
  const { G, s, co } = start();
  const h = G.makeHero('kai'), leader = G.leader(co);
  G.enlist(h);
  G.assign(h.id, co.id, 'aide');
  h.quests = 12;
  h.aideRuns = 5;
  assert.ok(G.advanceOfficer(h.id, true));
  assert.equal(h.companyId, null);
  assert.equal(G.leader(co), leader);
  assert.ok(G.skillsOf(h).actives.length);
  assert.equal(h.hero, 'kai');
  s.day = s.birthYears[h.id] + 77;
  assert.equal(G.serviceWear(h), 50);
  assert.ok(G.retire(h.id));
  assert.ok(s.heroes.kai.retired);
  assert.ok(!s.recruits.includes(h));
  assert.equal(s.alumni.at(-1).duty, '고문');
}
{
  const { G,s } = start();
  const m = s.mercs[0];
  m.quests = 5;
  assert.ok(G.advanceOfficer(m.id));
  s.day = s.birthYears[m.id] + 35;
  assert.ok(G.retire(m.id));
  assert.equal(s.alumni.at(-1).duty, '전문 교관');
  const novice = G.makeUnit('warrior',1), other = G.makeUnit('mage',1);
  G.enlist(novice);
  G.enlist(other);
  assert.equal(G.apprenticeBonus(novice,'training'),30);
  assert.equal(G.apprenticeBonus(other,'training'),0);
}
// Check every added skill through the same dispatch kits, descriptions and AI as live play.
{
  const {G,s,ctx,co}=start();
  const {Battle:B,CLASS_SKILLS,PROMOTIONS,MASTERS,CAPTAIN_CLASSES,HERO_CLASSES,HEROES}=vm.runInContext(
    '({Battle,CLASS_SKILLS,PROMOTIONS,MASTERS,CAPTAIN_CLASSES,HERO_CLASSES,HEROES})',ctx);
  const card=G.makeContract({province:'wheat',type:'hunt',enemy:'고블린',issuer:'locals',level:2});
  const sample=G.muster(card,units(G,co));
  const names=new Set();
  function trigger(sk,silent=false,role='leader') {
    const spec=JSON.parse(JSON.stringify(sample));
    delete spec.ground;
    const actor=spec.groups[0].units[0];
    actor.sk=sk; delete actor.ult; delete actor.p;
    actor.leader=role==='leader';
    actor.capKey=null;
    actor.aide=role==='aide'?1:role==='acting'?2:0;
    actor.unique=role!=='member';
    const st=B.begin(spec),u=st.units[0],enemy=st.units.find(q=>q.side===1);
    u.x=145;u.y=enemy.y=125;enemy.x=154;
    u.hp=u.maxHp*0.4;
    u.skills.forEach(a=>a.left=6);
    const extra=u.skills.at(-1);
    extra.left=0;
    if(silent) u.silenceUntil=2;
    B.step(st);
    assert.equal(extra.left>0,!silent,extra.name);
    const visible=!silent && role!=='member' && role!=='unassigned';
    assert.equal(st.fx.some(f=>f.kind==='label' && f.caster===u && f.text===extra.name),visible,extra.name);
    assert.equal(st.cutins.some(c=>c.skill===extra.name),visible,extra.name);
    assert.ok(u.skills[0].left>5);
    if(sk.length===3) assert.ok(u.skills[1].left>5);
  }
  function check(m,n) {
    const {sk}=G.kitOf(m), shown=G.skillsOf(m).actives;
    assert.equal(sk.length,n);
    assert.equal(shown.length,n);
    assert.equal(new Set(sk.map(a=>a.name)).size,n);
    const b=sk.at(-1);
    assert.equal(b.name,shown.at(-1).name);
    assert.ok(shown.at(-1).battle.includes(b.cd+'초'));
    if(b.slow) assert.ok(shown.at(-1).battle.includes('둔화 '+b.slow+'초'));
    assert.ok(!names.has(b.name),b.name);
    names.add(b.name);
    trigger(sk);
    trigger(sk,true);
    trigger(sk,false,'member');
    trigger(sk,false,'aide');
    trigger(sk,false,'acting');
    trigger(sk,false,'unassigned');
  }
  for(const cls of Object.keys(CLASS_SKILLS)){
    const m=G.makeUnit(cls);
    check(m,2);
    for(const a of PROMOTIONS[cls]){
      check({...m,adv:a.key},2);
      for(const t of MASTERS[a.key])check({...m,adv:a.key,master:t.key},2);
    }
  }
  for(const key of Object.keys(CAPTAIN_CLASSES))check(G.makeCaptain(key),3);
  for(const key of Object.keys(HERO_CLASSES)){
    const m=G.makeHero(Object.keys(HEROES).find(k=>HEROES[k].hcls===key));
    check(m,3);
    const b=G.kitOf(m).sk[2];
    s.heroes[m.hero].ch=3;
    const aide=G.aideKitOf(m);
    assert.equal(aide.length,3);
    assert.deepEqual(aide[2],b);
    trigger(aide);
  }
  assert.equal(names.size,91);
  for(const f of G.aliveFactions()){
    const before=s.factions[f].standing;
    for(const v of [60,90]){
      s.factions[f].standing=v;
      const m=G.makeElite(f);
      const job=G.currentClass(m);
      const [basic,extra]=vm.runInContext('[('+(v===90?'MASTER_CLASSES':'ADV_CLASSES')+'["'+job.portraitJob+'"]).b,MEMBER_ACTIVE["'+job.portraitJob+'"]]',ctx);
      const rate=vm.runInContext('skillRate',ctx);
      assert.ok(rate(job.b)>=1.149*rate(basic),job.name);
      assert.equal(m.look.elite,f);
      const skill=G.kitOf(m).sk.at(-1);
      if(f==='crown') assert.ok(skill.buff.def>=0.22 && skill.cd<=11);
      else assert.ok(rate(skill)>=1.19*rate(extra),job.name);
      check(m,2);
      const aide=G.aideKitOf(m);
      assert.equal(aide.length,3);
      assert.deepEqual(aide[2],G.kitOf(m).sk[1]);
      trigger(aide);
    }
    s.factions[f].standing=before;
  }
  assert.equal(names.size,111);
  // When the original special has no target, try the other ready special this tick.
  for(const inReach of [false,true]){
    const spec=JSON.parse(JSON.stringify(sample));
    delete spec.ground;
    const actor=spec.groups[0].units[0];
    delete actor.p; delete actor.ult;
    actor.sk=CAPTAIN_CLASSES.blademaster.acts;
    const st=B.begin(spec),u=st.units[0];
    u.x=140;u.y=125;
    for(const enemy of st.units.filter(e=>e.side===1)){
      enemy.x=inReach?150:180;enemy.y=125;
    }
    u.skills[1].left=u.skills[2].left=0;
    B.step(st);
    assert.equal(u.skills[1].left>0,inReach);
    assert.equal(u.skills[2].left>0,!inReach);
  }
  // Generic soldiers and leaders get their own extra skill, with no monster changes.
  const war=G.makeContract({province:'frost',issuer:'crown',target:'north',type:'siege',level:3});
  const enemies=G.muster(war,units(G,co)).groups.filter(g=>g.side===1);
  assert.ok(enemies.length);
  for(const g of enemies) g.units.forEach((u,i)=>assert.equal(u.sk.length,i?2:3));
}
console.log('year_test: 20 faction jobs, elite quotas and friction, 111 additional actives, succession, officers, portraits, accounts, relationships, instant returns, annual terms, aging, rival contracts and recruitment, campaign branches and saves passed');
