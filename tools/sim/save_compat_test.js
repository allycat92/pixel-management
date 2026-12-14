#!/usr/bin/env node
// node tools/sim/save_compat_test.js
'use strict';

const vm = require('vm');
const { makeScript, mulberry } = require('./bot.js');
const script = makeScript(['battle.js', 'run-codex.js']);
let checks = 0;

function check(ok, label) {
  if (!ok) throw new Error(label);
  checks++;
}

function boot(raw, legacyRules = false, sealGate) {
  const store = new Map();
  const ctx = vm.createContext({
    console, Math: Object.assign(Object.create(Math), { random: mulberry(91) }),
    localStorage: {
      getItem(k) { return store.get(k) ?? null; },
      setItem(k, v) { store.set(k, String(v)); },
      removeItem(k) { store.delete(k); },
    },
  });
  if (sealGate) ctx.RANK_KNOBS = { pace: { sealGate } };
  if (legacyRules) {
    for (const key of ['PACE', 'UNIT', 'SCOUT', 'MERIT']) ctx[key + '_KNOBS'] = { on: false };
  }
  script.runInContext(ctx);
  const { key, backups, phases } = vm.runInContext(
    '({ key: SAVE_KEY, backups: SAVE_BACKUP_KEYS, phases: CAPTAIN_PHASES })', ctx);
  if (raw !== undefined) store.set(key, raw);
  return { ctx, codex: vm.runInContext('RunCodex', ctx), G: ctx.Game, starter: ctx.STARTER_CAPTAINS[0], store, backups, phases };
}

function start({ G, starter } = boot()) {
  G.newGame('battle');
  G.chooseStarter(starter);
  G.state.gold = 100000;
  G.state.pendingReports = [];
  return G;
}

function save(G) {
  check(G.save() === true, 'save');
  return G.storedRaw();
}

function load(raw) {
  const ctx = boot(raw);
  check(ctx.G.load() === true && ctx.G.state.world === 2, 'load world 2');
  return ctx;
}

function roundTrip(G, fields) {
  const snapshot = game => fields.map(key => {
    const value = key === 'rank' ? game.rank() : game.state[key];
    check(value != null, 'missing ' + key);
    return JSON.stringify(value);
  });
  const before = snapshot(G);
  const { G: restored } = load(save(G));
  snapshot(restored).forEach((value, i) => check(value === before[i], 'changed ' + fields[i]));
  return restored;
}

// 1. Mid-game with an active dispatch (state.missions) and a nonempty board.
{
  const G = start();
  for (let i = 0; i < 90; i++) G.nextDay();
  const s = G.state, co = G.ownCompanies()[0];
  for (const card of s.contracts.slice()) {
    G.dispatch(card.id, [{ companyId: co.id, memberIds: G.availableMembers(co).map(m => m.id) }]);
    if (s.missions.length) break;
  }
  check(s.day === 91 && !s.oath && !G.corruption() && s.capPool.length === 20, 'good path');
  check(s.missions.length === 1 && s.contracts.length > 0, 'active dispatch');
  check(s.unitRule === 2 && s.paceRule === 8 && s.scoutRule === 1 && s.staff, 'new defaults');
  const R = roundTrip(G, ['unitRule', 'paceRule', 'scoutRule', 'staff', 'scout', 'day', 'gold', 'rank', 'mercs', 'companies', 'capPool', 'provinces', 'contracts', 'missions']);
  for (let i = 0; i < 10; i++) R.nextDay();
  check(R.state.day === 101 && !R.dayBroken, 'ten more days');
}

// Load a pre-switch save under current defaults without opting it into new rules.
{
  const old = start(boot(undefined, true));
  old.nextDay();
  const R = load(save(old)).G;
  for (const G of [old, R]) {
    const s = G.state;
    check(s.day === 2 && !s.unitRule && !s.paceRule && !s.scoutRule && !s.staff && !s.scout, 'legacy rules');
  }
  R.nextDay();
  check(R.state.day === 3 && !R.dayBroken, 'legacy continuation');
}

// 2. Generate each host through the oath and gate events.
const capital = c => c.cultQuest === 'oathCapital';
let ready;
for (const [cal, form] of [['demons', 'wingchurch'], ['beasts', 'heavencrown'], ['beasts', 'heroes']]) {
  const G = start(), s = G.state;
  G.addCorruption(60);
  G.queueOath();
  s.reportSlot = { item: s.pendingReports.find(r => r.special === 'cultOath') };
  check(G.answerOath(cal), 'oath ' + cal);
  s.reportSlot = null;
  s.pendingReports = [];
  if (form === 'heroes') {
    for (const f of ['church', 'crown']) for (const p of G.provincesOf(f).slice(2)) G.setOwner(p, 'locals');
  }
  s.day = s.oath.day + 89;
  s.oath.supply = 3;
  G.endingDaily();
  G.cultBoard();
  check(s.heavenGate.form === form && s.oath.calamity === cal && s.oath.leader, form);
  const R = roundTrip(G, ['corruption', 'oath', 'heavenGate']);
  if (form === 'heavencrown') {
    check(R.state.contracts.some(capital), 'valid capital kept');
    ready = save(R);
  }
}

// 3. A pre-C49 save has no pool key. Missing captain entries must be filled.
const legacy = JSON.parse(save(start()));
delete legacy.capPool;
{
  const { G, phases } = load(JSON.stringify(legacy));
  const keys = phases.flatMap(p => p.list);
  check(!G.state.capPool && new Set(keys).size === 30, 'legacy pool');
  for (const k of keys) check(G.inCapPool(k) && G.state.captains[k], 'legacy captain ' + k);
  for (const p of phases) check(G.phaseCaptains(p).length === p.list.length, 'legacy phase');
}

// 4. Q137: invalidate only one prerequisite at a time.
for (const missing of ['supply', 'days']) {
  const s = JSON.parse(ready);
  if (missing === 'supply') s.oath.supply = 2;
  else s.day = s.oath.day + 88;
  check(s.contracts.some(capital), 'stale card fixture');
  const { G } = load(JSON.stringify(s));
  check(!G.state.contracts.some(capital), 'stale card removed: ' + missing);
}

// 5. Keep the old continent save byte-for-byte even after starting a new game.
{
  const raw = JSON.stringify({ ...legacy, world: 1 }, null, 1);
  const ctx = boot(raw), { G, store, backups } = ctx;
  check(G.load() === false && G.oldWorldSave === true, 'reject world 1');
  const r = G.rejectedSave;
  check(r.reason === 'oldWorld' && r.backup === true, 'oldWorld backup');
  const key = backups[r.slot - 1];
  check(store.get(key) === raw, 'original bytes');
  start(ctx);
  G.nextDay();
  check(G.state.world === 2 && G.state.day === 2 && !G.state.oath && G.state.capPool.length === 20, 'fresh world 2');
  save(G);
  check(store.get(key) === raw, 'backup survived');
}

// 6. Truncated JSON and empty storage values.
for (const raw of ['{"world":', '']) check(boot(raw).G.load() === false, 'invalid save ' + raw);

// The UI archive is independent of the game save and its backup slots.
{
  const raw = save(start()), { G, store, backups, codex } = boot(raw);
  store.set('pixel-guild-codex-v1', '{"runs":[');
  check(G.load() && G.state.world === 2 && G.storedRaw() === raw, 'corrupt archive leaves game intact');
  check(codex.load().runs.length === 0 && backups.every(k => !store.has(k)), 'empty archive without backup changes');
}

// 큰 봉인 판정과 화면이 같은 조항을 쓴다. 옛 설정은 공통 조항으로 돌아간다.
function checkGate(mode, expected, gate) {
  const { G } = boot(undefined, false, gate);
  G.newGame(mode);
  G.rankIndex = () => 99;
  let seen;
  G.examPass = clauses => { seen = clauses; return true; };
  check(G.sealStatus().now === 'guild' && JSON.stringify(seen) === JSON.stringify(expected),
    'seal gate ' + mode + ' ' + JSON.stringify(expected));
}
checkGate('battle', [[3, 2, 52, 45], [5, 2, 50, 0]]);
checkGate('roll', [[3, 2, 36, 35], [5, 2, 34, 0]]);
const customGate = { clauses: [[2, 1, 21, 10]], rollClauses: [[1, 1, 18, 9]] };
checkGate('battle', customGate.clauses, customGate);
checkGate('roll', customGate.rollClauses, customGate);
checkGate('roll', customGate.clauses, { clauses: customGate.clauses, rollClauses: null });

// 파일 가져오기는 보정과 저장을 모두 마친 뒤에만 진행 중인 판을 교체한다.
{
  const env = boot(ready), { G, store, backups, ctx } = env;
  check(G.exportSaveJson() === null, 'no active game');
  check(G.load(), 'load oath fixture');
  G.state.guildName = '달빛 길드';
  G.state.staff.keeper = { name: '한나', g: 1, wage: 10 };
  const stored = save(G);
  G.state.gold += 123;
  const before = JSON.stringify(G.state), random = ctx.Math.random;
  ctx.Math.random = () => { throw new Error('export consumed RNG'); };
  const file = G.exportSaveJson();
  ctx.Math.random = random;
  check(file === before && JSON.stringify(G.state) === before && G.storedRaw() === stored, 'pure export');
  check(save(G) === file, 'same serialization as save');
  G.tabGuard = true;
  start(env);
  G.nextDay();
  check(G.state.day !== JSON.parse(file).day && !G.state.oath, 'other campaign');
  const old = G.state, snapshot = JSON.stringify(old);
  store.set(backups[0], 'preserved');
  const storage = JSON.stringify([...store]), savedDay = G.savedDay, seen = G.seenRaw;
  const rejected = (raw, label, reason) => {
    const result = G.importSaveJson(raw);
    check(result.ok === false && /[가-힣]/.test(result.reason) && (!reason || result.reason === reason), label);
    check(G.state === old && JSON.stringify(old) === snapshot && G.savedDay === savedDay &&
      G.seenRaw === seen && JSON.stringify([...store]) === storage, label + ' intact');
  };
  for (const raw of [null, 1, {}, '', '{', 'null', '[]', 'true', '"text"', '{}']) rejected(raw, 'invalid input');
  const edited = patch => JSON.stringify({ ...JSON.parse(file), ...patch });
  for (const k of ['world', 'version', 'day', 'gold', 'mercs', 'companies', 'missions', 'captains']) {
    rejected(edited({ [k]: undefined }), 'missing ' + k);
  }
  for (const patch of [{ day: 0 }, { day: 1.5 }, { companies: {} }, { mercs: [null] }, { version: -1 }]) {
    rejected(edited(patch), 'malformed field');
  }
  rejected(edited({ world: 1 }), 'world 1', '이전 버전(세계 1) 저장은 불러올 수 없습니다.');
  const error = '저장 파일을 읽는 중 문제가 발생했습니다.';
  const home = () => vm.runInContext('homeProvince()', ctx);
  const initialHome = home(), away = vm.runInContext('PROVINCE_KEYS.find(p => p !== homeProvince())', ctx);
  const normalize = G.normalizeCompanies;
  G.normalizeCompanies = () => { throw new Error('migration failed'); };
  rejected(edited({ home: away }), 'migration failure', error);
  G.normalizeCompanies = normalize;
  check(home() === initialHome, 'home restored');
  const write = ctx.localStorage.setItem;
  ctx.localStorage.setItem = () => { throw new Error('quota'); };
  rejected(file, 'write failure', error);
  ctx.localStorage.setItem = write;
  G.tabStale = true;
  rejected(file, 'stale tab');
  G.tabStale = false;
  const result = G.importSaveJson(file), expected = JSON.parse(file);
  check(result.ok && result.day === expected.day && result.guild === expected.guildName, 'import result');
  for (const field of ['day', 'gold', 'captains', 'scout', 'staff', 'oath']) {
    check(expected[field] != null && JSON.stringify(G.state[field]) === JSON.stringify(expected[field]), 'restored ' + field);
  }
  check(G.storedRaw() === G.exportSaveJson() && G.savedDay === result.day && !G.tabChanged() &&
    store.get(backups[0]) === 'preserved', 'commit normalized state');
  check(G.importSaveJson(JSON.stringify(legacy)).ok, 'import pre-pool save');
  const migrated = JSON.parse(G.storedRaw());
  check(env.phases.every(p => p.list.every(k => migrated.captains[k])), 'persist captain migration');
  const empty = boot();
  check(empty.G.importSaveJson(file).ok && empty.G.storedRaw() === empty.G.exportSaveJson(), 'import into empty storage');
}

console.log('save_compat_test: ' + checks + '/' + checks + ' ok');
