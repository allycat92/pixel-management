#!/usr/bin/env node
'use strict';

const vm = require('vm');
const { makeScript, mulberry } = require('./bot.js');
const script = makeScript(['run-codex.js']);
const key = 'pixel-guild-codex-v1';
const store = new Map();
let checks = 0;
function check(ok, label) {
  if (!ok) throw new Error(label);
  checks++;
}

function boot(pool, legacyRules = false) {
  let calls = 0;
  const rnd = mulberry(62);
  const ctx = vm.createContext({
    console, CAPPOOL_KNOBS: { on: pool },
    Math: Object.assign(Object.create(Math), { random: () => { calls++; return rnd(); } }),
    localStorage: {
      getItem(k) { return store.get(k) ?? null; },
      setItem(k, v) { store.set(k, String(v)); },
      removeItem(k) { store.delete(k); },
    },
  });
  if (legacyRules) {
    for (const key of ['UNIT', 'PACE', 'SCOUT', 'MERIT']) ctx[key + '_KNOBS'] = { on: false };
  }
  script.runInContext(ctx);
  const G = ctx.Game;
  G.newGame('battle');
  G.chooseStarter(ctx.STARTER_CAPTAINS[0]);
  return { ctx, G, s: G.state, calls: () => calls, C: vm.runInContext('RunCodex', ctx) };
}

const old = boot(false, true);
check(old.G.save(), 'old save');
const legacyRaw = old.G.storedRaw();
const restored = boot(true);
store.set(vm.runInContext('SAVE_KEY', old.ctx), legacyRaw);
check(restored.G.load(), 'old game under new defaults');
const off = restored.G.runSummary();
check(off.staff === null && off.staffCount === 0 && off.unitTop === null && off.paceRule === 0, 'legacy fields');
delete old.s.salt;
const legacy = old.G.runSummary();
check(legacy.poolSize === 30 && legacy.captains.unseen.length === 30, 'legacy roster');
check(legacy.run === old.G.runSummary().run && legacy.run.includes(old.s.guildName), 'legacy identity');

const { ctx, G, s, calls, C } = boot(true);
const [a, b, c, d] = s.capPool;
for (const [i, status] of ['joined', 'lost', 'gone', 'foe'].entries()) s.captains[s.capPool[i]].status = status;
s.captains[b].quiet = true;
check(vm.runInContext('UNIT_RULES.on && PACE_RULES.on && SCOUT_RULES.on && CAPTAIN_MERIT.on', ctx), 'four defaults');
check(G.runSummary().staff.top === null, 'empty staff');
s.staff = { keeper: { g: 0 }, medic: null, secretary: { g: 2 } };
const units = s.mercs.filter(m => G.isOrdinaryUnit(m));
[100, 82, 99].forEach((gv, i) => { units[i].gv = gv; });
s.stats.donated = 8000;
const outside = vm.runInContext('CAPTAIN_PHASES.flatMap(p => p.list)', ctx).find(k => !s.capPool.includes(k));
s.captains[outside] = { status: 'foe', known: true };
s.heroes = { kai: { appeared: true }, lyra: { hired: true }, grom: { appeared: false } };
s.oath = { calamity: 'beasts', day: 12 };
s.heavenGate = { form: 'heroes', leader: outside };
s.calamityLog = [{ day: 15, key: 'demons', seal: 'secret' }];
s.stats.sponsored = 4;
s.day = 88;
const before = JSON.stringify(s), n = calls();
const r = G.runSummary();
check(calls() === n && JSON.stringify(s) === before, 'read-only summary');
check(r.world === 2 && r.resolve === 'battle' && r.rank === G.rank().name && r.poolSize === 20, 'new game');
check(r.captains.joined[0] === a && r.captains.lost.join() === [b, c].join() &&
  r.captains.foe[0] === d && r.captains.unseen.length === 16, 'captain states');
check(r.staff.n === 2 && r.staff.roles.join() === 'keeper,secretary' && r.staff.top === 2, 'staff roles and top grade');
check(r.unitTop.S === 1 && r.unitTop.A === 2 && r.paceRule === 8 && r.donated === 8000, 'unit grades and rules');
const tier = vm.runInContext('CAPTAIN_CHALLENGES', ctx)[a].tier;
check(Object.keys(r.meritTiers).length === 4 && r.meritTiers[tier] === 1 &&
  Object.values(r.meritTiers).reduce((x, y) => x + y) === 1, 'joined merit distribution');
check(!r.captains.met.includes(outside) && !r.captains.met.includes(s.capPool[4]), 'undisclosed captains');
check(r.heroes.met.join() === 'kai,lyra' && r.heroes.joined.join() === 'lyra', 'heroes');
check(r.oath.hostForm === 'heroes' && r.oath.day === 12 && r.oath.calamity === 'beasts', 'oath');
check(r.staffCount === 2 && r.sponsored === 4 && r.calamities[0].key === 'demons', 'activities');
check(!r.over && !r.endings.length && !store.has(key), 'engine alone');
for (const raw of ['', '{', '{"runs":[]}', '{"v":1,"seen":null}']) {
  store.set(key, raw);
  check(!C.load().runs.length && C.name(C.load(), 'captains', a) === '???', 'empty or partial book');
}
G.endGame('salvation', { cal: 'demons' });
const snapshot = G.runSummary();
check(JSON.stringify(snapshot.endings) === JSON.stringify(s.endings) &&
  JSON.stringify(snapshot.calamities) === JSON.stringify(s.calamityLog), 'complete event history');
snapshot.endings[0].vars.day = 0;
check(s.endings[0].vars.day === 88, 'detached snapshot');
check(store.get(key) === '{"v":1,"seen":null}', 'endGame never records');
const gameSave = G.storedRaw();
C.record('salvation');
s.day++;
C.record('salvation');
let book = C.load();
check(!Object.hasOwn(book.seen.captains, outside) && C.name(book, 'captains', outside) === '???', 'commander outside pool');
check(book.v === 1 && book.runs.length === 1 && book.runs[0].day === 89, 'upsert');
check(G.storedRaw() === gameSave && !store.get(key).includes('secret'), 'separate compact archive');
for (const [group, seen, hidden] of [
  ['captains', a, b], ['heroes', 'kai', 'grom'], ['calamities', 'demons', 'deep'],
  ['endings', 'salvation', 'darkness'], ['hostForms', 'heroes', 'wingchurch'],
]) {
  check(C.name(book, group, seen) !== '???' && C.name(book, group, hidden) === '???', group);
}
old.C.record();
C.record('salvation');
check(C.load().runs.some(x => x.poolSize === 30 && x.ending === null), 'merge another tab');
for (let i = 1; i <= 31; i++) {
  old.s.salt = i;
  old.s.day = i;
  old.C.record();
}
book = C.load();
check(book.runs.length === 30 && book.runs[0].day === 2 && book.runs[29].day === 31, 'keep last 30');
check(book.seen.endings.salvation === r.run, 'keep first discovery after trimming');
const snap = store.get(key), err = G.saveErr;
ctx.localStorage.setItem = () => { throw new Error('quota'); };
C.record();
ctx.localStorage.getItem = () => { throw new Error('denied'); };
C.record();
check(!C.load().runs.length && store.get(key) === snap && G.saveErr === err, 'storage errors isolated');
console.log('run_codex_test: ' + checks + '/' + checks + ' ok');
