'use strict';

const assert = require('node:assert/strict');
const vm = require('node:vm');
const { makeScript, mulberry } = require('./bot.js');
const script = makeScript(['battle.js']);
function start() {
  const store = new Map();
  const ctx = vm.createContext({ console, Math: Object.assign(Object.create(Math), { random: mulberry(71) }),
    localStorage: { getItem: k => store.get(k) || null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) } });
  script.runInContext(ctx);
  const G = ctx.Game;
  G.newGame('battle');
  G.chooseStarter(ctx.STARTER_CAPTAINS[0]);
  return G;
}

{
  const G = start(), s = G.state, [m, other] = s.mercs;
  assert.equal(G.battleDeathRisk(true, 'disaster'), 0.30);
  assert.equal(G.battleDeathRisk(false, 'fail'), 0.06);
  assert.equal(G.battleDeathRisk(true, 'fail'), 0.10);
  assert.equal(G.battleDeathRisk(false, 'disaster'), 0.16);
  assert.equal(G.battleDeathRisk(false, 'disaster', 1), 0.10);
  assert.equal(G.battleDeathRisk(false, 'fail', 1), 0.03);
  assert.equal(G.battleDeathRisk(true, 'fail', 1), 0.05);
  assert.match(G.careerOf(m)[0].text, /입단/);
  assert.equal(G.retire(m.id), false);
  m.quests = 10;
  m.status = 'quest';
  assert.equal(G.retire(m.id), false);
  m.status = 'idle';
  const cap = s.mercs.find(x => G.isCaptain(x));
  cap.quests = 10;
  assert.equal(G.retire(cap.id), false);
  for (const role of ['hero', 'elite']) assert.ok(G.retirementBlock({ ...m, [role]: 'test' }));
  const co = G.company(m.companyId), cohesion = co.cohesion;
  const item = m.equip.weapon = { name: 'test' };
  assert.equal(G.retire(m.id), true);
  assert.equal(G.retire(m.id), false);
  assert.equal(co.cohesion, cohesion);
  assert.ok(s.inventory.includes(item));
  assert.equal(s.stats.fallen, 0);
  assert.equal(s.careers[m.id], undefined);
  other.quests = 10;
  assert.equal(G.retire(other.id), false);
  assert.ok(G.save() && G.load());
  assert.equal(G.state.alumni[0].end, '은퇴');
  assert.match(G.state.alumni[0].career.at(-1).text, /명예 은퇴/);
  delete G.state.careers;
  assert.equal(G.careerOf(other).length, 0);
  for (let i = 0; i < 30; i++) G.careerEvent(other, String(i));
  assert.equal(G.careerOf(other).length, 24);
  assert.equal(G.careerOf(other)[0].text, '0');
  assert.equal(G.careerOf(other).at(-1).text, '29');
}

{
  const G = start(), s = G.state, [v, peer] = s.mercs;
  const hire = () => {
    const m = G.makeUnit('warrior', 1, mulberry(44), { gv: 60 });
    G.enlist(m);
    return m;
  };
  v.str = v.dex = v.int = v.maxHp = 100;
  v.equip.weapon = { bonus: { str: 7 } };
  for (const [quests, wear] of [[30, 0], [31, 1], [45, 15], [55, 25], [200, 25]]) {
    v.quests = quests;
    assert.equal(G.serviceWear(v), wear);
    assert.equal(G.eff(v, 'str'), 107 - wear);
    assert.equal(G.eff(v, 'dex'), 100 - wear);
    assert.equal(G.eff(v, 'maxHp'), 100 - wear);
    assert.equal(G.eff(v, 'int'), 100);
    assert.equal(v.str, 100);
  }
  for (const role of [{ role: 'captain' }, { elite: 'test' }, { hero: 'test' }])
    assert.equal(G.serviceWear({ ...v, ...role }), 0);
  hire();
  for (let i = 0; i < 8; i++) G.nextDay();
  assert.ok(s.mercs.includes(v));
  assert.equal(G.retiredTutors().length, 0);
  assert.ok(G.retire(v.id));
  assert.equal(G.retiredTutors()[0].name, v.name);
  assert.equal(G.apprenticeBonus(peer, 'training'), 0);
  const rookie = hire();
  assert.equal(G.apprenticeBonus(rookie, 'mission'), 20);
  assert.equal(G.apprenticeBonus(rookie, 'other'), 0);
  const out = {};
  const expected = Math.round(Math.round(10 * G.catchUpMul(rookie, 'training')) * 1.2);
  G.gainExp(rookie, 10, undefined, 'training', out);
  assert.equal(out.gain, expected);
  G.dismiss(peer.id);
  assert.equal(G.retiredTutors().length, 1);
  for (let i = 0; i < 3; i++) {
    const m = hire();
    m.quests = 10;
    assert.ok(G.retire(m.id));
  }
  assert.equal(G.retiredTutors().length, 3);
  assert.equal(G.apprenticeBonus(hire(), 'training'), 60);
  s.day += 27;
  assert.equal(G.apprenticeBonus(rookie, 'mission'), 20);
  assert.ok(G.save() && G.load());
  assert.equal(G.apprenticeBonus(rookie, 'mission'), 20);
  G.state.day++;
  assert.equal(G.apprenticeBonus(rookie, 'mission'), 0);
}

// Fix only the battle result and casualty draw. Use the real dispatch and return pipeline.
function fight(outcome, special, roll, expected, legacy = false, fate = 1) {
  const G = start(), s = G.state, co = G.ownCompanies()[0];
  for (const card of s.contracts.slice()) {
    G.dispatch(card.id, [{ companyId: co.id, memberIds: G.availableMembers(co).map(m => m.id) }]);
    if (s.missions.length) break;
  }
  const mission = s.missions[0];
  assert.equal(mission.deathRule, 2);
  if (legacy === 'v1') mission.deathRule = 1;
  else if (legacy) delete mission.deathRule;
  G.specialBattle = () => special;
  const rng = G.missionRng.bind(G);
  G.missionRng = (q, tag, ...ids) => tag === 0xdea7 ? () => roll : rng(q, tag, ...ids);
  G.battleResolve = () => ({ spec: mission.spec, rec: { end: 'wipe' }, verdict: { outcome }, share: 0,
    contrib: new Map(), fates: new Map(s.mercs.map(m => [m.id, { fate: G.isCaptain(m) ? 1 : fate, hp: 0 }])) });
  G.resolveMission(mission);
  assert.equal(s.stats.fallen, expected, [outcome, special, roll, legacy, fate].join('/'));
  assert.ok(s.mercs.some(m => G.isCaptain(m)));
  if (expected) {
    assert.equal(s.alumni.length, 1);
    assert.equal(s.alumni[0].end, '전사');
    assert.match(s.alumni[0].career.at(-1).text, /전사/);
  }
}
fight('disaster', false, 0, 1);
fight('disaster', false, 0, 0, true);
fight('disaster', false, 0.10, 0);
fight('fail', false, 0.015, 0, 'v1');
fight('fail', false, 0.015, 1);
fight('fail', false, 0, 1);
fight('fail', false, 0.03, 0);
fight('fail', true, 0, 1);
fight('fail', true, 0.05, 0);
fight('fail', true, 0, 0, true);
// The starting party reduces the base risk to 35% of its value.
fight('disaster', true, 0.20, 0, true);
fight('disaster', true, 0.10, 1, true);
fight('disaster', true, 0, 0, false, 2);
fight('success', true, 0, 0);
console.log('career_test: retirement, tutoring, archive and 14 return scenarios passed');
