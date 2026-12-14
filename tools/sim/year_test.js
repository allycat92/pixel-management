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
  return { G, s: G.state, co: G.ownCompanies()[0] };
}

const units = (G, co) => [{ companyId: co.id, memberIds: G.availableMembers(co).map(m => m.id) }];


function campaign(G, s) {
  const w = s.wars.find(x => x.a === 'crown' && x.b === 'north');
  assert.ok(w);
  const c = G.campaignCard({ id: s.nextId++, attacker: w.a, defender: w.b, slots: 1 }, 'frost', 'attack', w.a, w.b, 3);
  s.contracts.unshift(c);
  return c;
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
  for (const type of ['hunt', 'magic', 'explore']) {
    const { G, s, co } = start(mode);
    const c = G.makeContract({ type, province: 'frost', issuer: 'north', level: 1 });
    s.contracts.unshift(c);
    const offers = s.contracts.length, count = s.stats.completed + s.stats.failed;
    assert.equal(G.contractDays(c, units(G, co)), 0);
    assert.equal(G.instantContract({ ...c, boss: 'boss' }), false);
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
  v.quests = 10;
  s.day = 21;
  assert.equal(G.serviceWear(v), 4);
  assert.equal(G.retire(v.id), true);
  const m = G.makeUnit('warrior', 1, mulberry(99), {gv:60});
  G.enlist(m);
  s.day += 3;
  assert.equal(G.apprenticeBonus(m, 'training'), 20);
  s.day++;
  assert.equal(G.apprenticeBonus(m, 'mission'), 0);
}
{
  const { G, s, co } = start();
  const recon = campaign(G, s);
  assert.ok(G.dispatch(recon.id, units(G, co)));
  assert.equal(s.day, 1);
  const options = () => G.state.contracts.filter(c => c.operation);
  const pick = stage => options().find(c => c.operation.stage === stage);
  assert.equal(options().length, 3);
  const stale = pick('assault').id;
  for (const stage of ['supplies','reserves','assault']) {
    const c = pick(stage);
    assert.ok(c);
    assert.equal(G.contractDays(c, units(G, co)), 1);
    assert.ok(G.dispatch(c.id, units(G, co)));
    assert.equal(options().length, 0);
    assert.ok(!G.dispatch(stale, units(G, co)));
    assert.ok(G.save() && G.load());
    assert.equal(G.state.missions.length, 1);
    G.nextDay();
    assert.ok(!pick(stage));
    if (stage !== 'assault') {
      assert.equal(G.owner('frost'), 'north');
      assert.ok(pick('assault').operation.cleared.includes(stage));
    }
  }
  assert.equal(G.state.day, 4);
  assert.equal(options().length, 0);
}
{
  const { G, s, co } = start();
  const c = campaign(G, s);
  G.siegeReturn(c, false, { notes: [] });
  assert.equal(s.contracts.filter(x => x.operation?.stage === 'assault').length, 0);
  const card = (ops) => G.siegeCard(c.operation.base, 'assault', ['recon', ...ops], ['recon', ...ops]);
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
console.log('year_test: instant returns, annual terms, veteran service, campaign branches and saves passed');
