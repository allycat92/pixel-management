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
  assert.equal(G.battleDeathRisk(false, 'fail'), 0.03);
  assert.equal(G.battleDeathRisk(true, 'fail'), 0.05);
  assert.equal(G.battleDeathRisk(false, 'disaster'), 0.10);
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
  assert.equal(G.state.alumni[0].career.at(-1).text, '명예 은퇴');
  delete G.state.careers;
  assert.equal(G.careerOf(other).length, 0);
  for (let i = 0; i < 30; i++) G.careerEvent(other, String(i));
  assert.equal(G.careerOf(other).length, 24);
  assert.equal(G.careerOf(other)[0].text, '0');
  assert.equal(G.careerOf(other).at(-1).text, '29');
}

// Fix only the battle result and casualty draw. Use the real dispatch and return pipeline.
function fight(outcome, special, roll, expected, legacy = false, fate = 1) {
  const G = start(), s = G.state, co = G.ownCompanies()[0];
  for (const card of s.contracts.slice()) {
    G.dispatch(card.id, [{ companyId: co.id, memberIds: G.availableMembers(co).map(m => m.id) }]);
    if (s.missions.length) break;
  }
  const mission = s.missions[0];
  assert.equal(mission.deathRule, 1);
  if (legacy) delete mission.deathRule;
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
console.log('career_test: retirement, archive and 12 return scenarios passed');
