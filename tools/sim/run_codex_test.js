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
// Medals survive history trimming and do not unlock from merely opening the shelf.
check(book.medals.dawn.run === r.run && book.medals.dawn.day === 88, 'first award survives re-record and pruning');
check(snapshot.endDay === 88 && snapshot.fallen === 0 && legacy.endDay === null, 'ending summary');
const fixture = boot(false);
const state = fixture.s;
const archive = { v: 1, runs: [{ run: 'old' }], seen: { calamities: { beasts: 'old' } } };
for (const bad of [undefined, null, [], 'invalid', { black_oath: {} }]) {
  store.set(key, JSON.stringify({ ...archive, medals: bad }));
  const read = C.load();
  check(!Object.keys(read.medals).length && read.runs[0].run === 'old' && read.seen.calamities.beasts === 'old',
    'legacy or damaged medals');
}
const shelf = () => {
  const root = { append(node) { this.node = node; } };
  const el = (tag, attrs, ...children) => ({ tag, attrs, children: children.flat(), append(node) { this.children.push(node); } });
  fixture.C.render(root, el);
  return JSON.stringify(root.node.children[1].children.find(x => x.attrs.class === 'guild-medals'));
};
const hidden = shelf();
const definitions = fixture.C.medalList();
check(definitions.length === 16 && definitions.every(m => Object.keys(m).sort().join() === 'cross,hidden,hint,id,title' &&
  typeof m.hidden === 'boolean' && typeof m.cross === 'boolean') && definitions.find(m => m.id === 'all_calamities').cross,
  'display metadata only');
definitions[0].title = 'changed';
check(fixture.C.medalList()[0].title === '새벽을 지킨 길드', 'detached medal list');
check(definitions.filter(m => m.hidden).every(m => !hidden.includes(m.title) && !hidden.includes(m.hint)),
  'unearned hidden metadata stays off the shelf');
const sample = { medals: { patron: { run: 'one' }, dawn: { run: 'one' }, crowned: { run: 'two' } } };
check(fixture.C.medalsOf('one', sample).join() === 'dawn,patron' && !fixture.C.medalsOf('none', sample).length,
  'first awards by run in definition order');

check(hidden.includes('길드 훈장 0/16') && hidden.split('??? · ???').length === 6 &&
  !/검은 서약|날개를 꺾다|불의 왕관을 꺾다|마지막 영웅들|심판의 날|어둠의 승리|빛의 귀환/.test(hidden), 'hidden titles and hints');
check(!store.get(key).includes('dawn'), 'render never writes');
const all = vm.runInContext('CAPTAIN_PHASES.flatMap(p => p.list)', fixture.ctx);
const challenges = vm.runInContext('CAPTAIN_CHALLENGES', fixture.ctx);
const ordered = all.slice().sort((a, b) => challenges[b].tier - challenges[a].tier);
const roster = n => ordered.forEach((k, i) => { state.captains[k].status = i < n ? 'joined' : 'locked'; });
const crew = state.mercs.filter(m => fixture.G.isOrdinaryUnit(m));
const entries = n => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, true]));
const record = (id, day, end, form) => {
  state.salt = id;
  state.day = day;
  state.over = end;
  state.endings = end ? [{ key: end, day }] : [];
  state.oath = form ? { day: 1, calamity: 'beasts' } : null;
  state.heavenGate = form ? { form } : null;
  fixture.C.record();
  return fixture.C.load().medals;
};
check(hidden.includes('전투 220일·굴림 120일 안에 구원 달성') && hidden.includes('대장 8명 동시 보유'), 'medal hints');
for (const [mode, limit] of [['battle', 220], ['roll', 120]]) {
  store.set(key, JSON.stringify(archive));
  state.resolve = mode;
  check(!record(98, limit + 1, 'salvation').swift_dawn, mode + ' misses swift dawn at D' + (limit + 1));
  check(record(99, limit, 'salvation').swift_dawn?.day === limit, mode + ' earns swift dawn at D' + limit);
}
store.set(key, JSON.stringify(archive));
state.resolve = 'roll';
state.stats.fallen = 1;
state.stats.donated = 49999;
state.stats.sponsored = 9;
state.truthsSeen = entries(7);
state.bossDefeated = entries(3);
state.staff = Object.fromEntries(fixture.G.staffRoles().map(k => [k, { g: 1 }]));
crew.slice(0, 2).forEach(m => { m.gv = 100; });
state.calamityLog = ['dead', 'deep', 'demons'].map(key => ({ key, day: 1 }));
roster(1);
check(!Object.keys(record(101, 99, null)).length, 'below thresholds');
check(fixture.G.runSummary().bosses === 3 && fixture.G.runSummary().truths === 7, 'summary counts');
check(Object.keys(record(102, 121, 'salvation')).join() === 'dawn', 'late salvation with casualties');
state.stats.fallen = 0;
state.stats.donated = 50000;
state.truthsSeen = entries(8);
state.staff.keeper.g = 2;
crew[2].gv = 100;
roster(8);
state.calamityLog = [{ key: 'blight', day: 110 }];
const good = record(103, 120, 'salvation');
for (const id of ['no_grave', 'swift_dawn', 'full_hall', 'legend_merit', 'full_staff', 's_rank', 'patron', 'chronicler', 'all_calamities']) {
  check(good[id]?.day === 120, id);
}
check(fixture.C.medalsOf(fixture.G.runSummary().run).includes('no_grave') &&
  !fixture.C.medalsOf(fixture.G.runSummary().run).includes('dawn') && shelf().includes('이번 판'), 'only first awards tagged');
check(good.dawn.day === 121, 'first qualifying run retained');
check(record(104, 130, 'liberation').crowned, 'liberation');
state.salt = 1000;
check(!shelf().includes('이번 판'), 'new run clears tags');
for (const [form, id] of [['wingchurch', 'wing_falls'], ['heavencrown', 'crown_falls'], ['heroes', 'last_heroes']]) {
  const won = record(105, 150, 'dark_victory', form);
  check(won.black_oath && won[id], form);
}
check(record(106, 160, 'light_return').judged && shelf().includes('길드 훈장 16/16') && !shelf().includes('???'), 'all medals revealed');
store.set(key, JSON.stringify(archive));
state.stats.donated = 0;
state.stats.sponsored = 10;
const alternate = record(107, 130, 'conquest');
check(alternate.patron && alternate.crowned && !alternate.all_calamities, 'alternative criteria');
{
  const { G, s } = boot(false);
  s.oath = { calamity: 'beasts', day: s.day, supply: 0 };
  s.captains.censer = { status: 'lost', why: 'oath', known: true };
  s.captains.purifier = { status: 'joined' };
  const { met } = G.runSummary().captains;
  check(!met.includes('censer') && met.includes('purifier'), 'oath loss does not reveal a captain');
}
// Cross-device archive backup. Use actual records for both rule sets.
{
  store.delete(key);
  const empty = C.exportJson();
  check(!store.has(key) && !JSON.parse(empty).runs.length, 'empty export does not write');
  s.bossDefeated = { wheat: true };
  C.record('salvation');
  const raw = store.get(key), backup = C.exportJson(), first = JSON.parse(backup);
  check(first.runs.length === 1 && first.seen.bosses.wheat && first.medals.dawn &&
    store.get(key) === raw, 'read-only export of real record');
  store.delete(key);
  const restored = C.importJson(backup);
  check(restored.ok && restored.runs === 1 && restored.medals === Object.keys(first.medals).length &&
    C.exportJson() === backup, 'round trip into empty storage');

  store.delete(key);
  state.bossDefeated = { mist: true };
  state.calamityLog = [{ key: 'deep', day: 11 }];
  record(108, 140, 'conquest');
  const second = JSON.parse(C.exportJson());
  second.medals.dawn = { run: second.runs[0].run, day: 5 };
  const other = JSON.stringify(second);
  store.set(key, backup);
  const result = C.importJson(other, { mode: 'merge' });
  const merged = C.load();
  check(result.ok && result.runs === 2 && merged.medals.crowned && merged.medals.dawn.run === r.run &&
    merged.seen.calamities.demons && merged.seen.calamities.deep && merged.seen.endings.salvation &&
    merged.seen.endings.conquest && merged.seen.bosses.wheat && merged.seen.bosses.mist &&
    merged.seen.captains[a] && merged.seen.heroes.kai, 'union and local first award');
  check(C.importJson(other).runs === 2, 'duplicate run id');
  check(C.importJson(other, { mode: 'replace' }).runs === 1 && !C.load().seen.endings.salvation &&
    C.load().medals.dawn.day === 5, 'replace removes local-only history');
  second.medals.dawn.at = 300;
  first.medals.dawn.at = 200;
  store.set(key, JSON.stringify(second));
  check(C.importJson(JSON.stringify(first)).ok && C.load().medals.dawn.at === 200 &&
    C.importJson(JSON.stringify(second)).ok && C.load().medals.dawn.at === 200, 'earliest timestamp');
  const full = JSON.parse(backup);
  full.runs = Array.from({ length: 30 }, (_, i) => ({ ...full.runs[0], run: 'roll/' + i }));
  store.set(key, JSON.stringify(full));
  check(C.importJson(other).runs === 30 && C.load().runs[0].run === 'roll/1', 'merge history cap');
  const saved = store.get(key);
  const invalid = [null, {}, '', '{', 'null', '[]', '{"v":1}', '{"__proto__":{}}',
    ...[{ v: 2 }, { future: {} }, { runs: [{}] }, { runs: [{ ...first.runs[0], day: -1 }] },
      { seen: null }, { medals: [] }, { medals: { unknown: { run: 'x', day: 1 } } },
      { medals: { dawn: { run: 'x', day: '1' } } },
      ...Object.keys(first.seen).map(group => ({ seen: { ...first.seen, [group]: { constructor: 'x' } } })),
    ].map(patch => JSON.stringify({ ...first, ...patch }))];
  for (const bad of invalid) {
    const res = C.importJson(bad, { mode: 'replace' });
    check(res.ok === false && res.code === 'file' && res.reason === '올바른 도감 파일 형식이 아닙니다.' && store.get(key) === saved,
      'reject invalid file before writing');
  }
  store.set(key, '{');
  check(C.importJson('{').code === 'file', 'file error precedes local error');
  check(C.importJson(backup).code === 'local' && C.exportJson({ preserveDamaged: true }) === '{', 'local error and recovery');
  check(C.exportJson() === empty && store.get(key) === '{', 'damaged export fallback');
  store.set(key, saved);
}
const snap = store.get(key), err = G.saveErr;
ctx.localStorage.setItem = () => { throw new Error('quota'); };
const failed = C.importJson(snap, { mode: 'replace' });
check(failed.ok === false && failed.code === 'write' && failed.reason === '도감 파일을 저장하는 중 문제가 발생했습니다.' && store.get(key) === snap, 'import quota');
C.record();
ctx.localStorage.getItem = () => { throw new Error('denied'); };
C.record();
check(!C.load().runs.length && store.get(key) === snap && G.saveErr === err, 'storage errors isolated');
console.log('run_codex_test: ' + checks + '/' + checks + ' ok');
