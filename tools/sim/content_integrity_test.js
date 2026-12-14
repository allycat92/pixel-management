#!/usr/bin/env node
// node tools/sim/content_integrity_test.js
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { mulberry } = require('./bot.js');
const root = path.resolve(__dirname, '../..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
let checks = 0;
function check(ok, label) {
  if (!ok) throw new Error(label);
  checks++;
}
function unique(ids, label) {
  check(ids.length && ids.every(id => typeof id === 'string' && id.trim()) &&
    new Set(ids).size === ids.length, label + ' IDs');
}
function korean(value, label) {
  check(typeof value === 'string' && /[가-힣]/.test(value) && !/undefined|NaN/.test(value), label);
}

// 1. 봇의 선택적 구형 모듈은 디스크에 있을 때만 대상이다.
const html = read('index.html').replace(/<!--[\s\S]*?-->/g, '');
const scripts = [...html.matchAll(/<script\b[^>]*?\ssrc\s*=\s*["'](?:\.\/)?(js\/[^"'?#]+)[^"']*["']/gi)]
  .map(m => path.posix.normalize(m[1]));
unique(scripts, 'index.html scripts');
for (const file of scripts) check(fs.statSync(path.join(root, file)).isFile(), file);
function ordered(files) {
  let prev = -1;
  for (const file of files) {
    const i = scripts.indexOf(file);
    check(i > prev, 'missing or out of order: ' + file);
    prev = i;
  }
}
const list = read('tools/sim/bot.js').match(/const FILES\s*=\s*(\[[^\]]+\])/);
check(list, 'bot FILES');
const core = vm.runInNewContext(list[1]).map(f => 'js/' + f).filter(f => fs.existsSync(path.join(root, f)));
ordered(core);
ordered(['js/faction.js', 'js/evil_path.js', 'js/battle.js', 'js/run-codex.js',
  'js/ui.js', 'js/ui-tabs.js', 'js/ui-evil.js', 'js/main.js']);

// 문서 준비 이벤트·지도 예열은 실행하지 않고 실제 페이지와 같은 전역에서 스크립트를 평가한다.
const ctx = vm.createContext({
  console, Math: Object.assign(Object.create(Math), { random: mulberry(72) }),
  document: { addEventListener() {} }, addEventListener() {}, requestIdleCallback() {},
  localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
});
ctx.window = ctx;
for (const file of scripts) vm.runInContext(read(file), ctx, { filename: file });
const { Game, UI, UIEvil, RunCodex, PACE_RULES, UNIT_RULES, SCOUT_RULES, CAPTAIN_MERIT,
  STAFF_ROLES, CAPTAINS, CAPTAIN_CLASSES, CLASSES, OATH_LIGHT_CAPTAINS, WORLD, FACTIONS,
  PROVINCES, ADJACENCY, CALAMITY_KEYS, ENEMIES } = vm.runInContext(
  'Game.newGame("battle"); ({ Game, UI, UIEvil, RunCodex, PACE_RULES, UNIT_RULES, SCOUT_RULES, CAPTAIN_MERIT,' +
  'STAFF_ROLES, CAPTAINS, CAPTAIN_CLASSES, CLASSES, OATH_LIGHT_CAPTAINS, WORLD, FACTIONS,' +
  'PROVINCES, ADJACENCY, CALAMITY_KEYS, ENEMIES })', ctx);

// 2. 세계 설치 후 실제 게임이 사용하는 표를 검사한다.
check(WORLD.id === 2, 'world 2');
for (const [id, cap] of Object.entries(CAPTAINS)) {
  korean(cap.name, id + ' name');
  check(Object.hasOwn(CLASSES, CAPTAIN_CLASSES[id]?.style), id + ' style');
  if ('cls' in cap) check(Object.hasOwn(CLASSES, cap.cls), id + ' cls');
  if ('faction' in cap) check(Object.hasOwn(FACTIONS, cap.faction), id + ' faction');
  if ('region' in cap) check(Object.hasOwn(WORLD.regions, cap.region), id + ' region');
  if ('home' in cap) check(Object.hasOwn(PROVINCES, cap.home) || Object.hasOwn(WORLD.regions, cap.home), id + ' home');
}
unique(OATH_LIGHT_CAPTAINS, 'light captains');
for (const id of OATH_LIGHT_CAPTAINS) check(Object.hasOwn(CAPTAINS, id), 'oath ' + id);
for (const [id, p] of Object.entries(PROVINCES)) {
  check(Object.hasOwn(WORLD.regions, p.region), id + ' region');
  check(Object.hasOwn(FACTIONS, p.owner), id + ' owner');
  unique(ADJACENCY[id], id + ' neighbors');
  for (const next of ADJACENCY[id]) {
    check(next !== id && Object.hasOwn(PROVINCES, next) && ADJACENCY[next]?.includes(id), id + ' <-> ' + next);
  }
}
unique(CALAMITY_KEYS, 'calamities');
unique(WORLD.seals.map(s => s.key), 'seals');
for (const seal of WORLD.seals) {
  check(Object.hasOwn(PROVINCES, seal.site) && seal.keepers.every(k => Object.hasOwn(FACTIONS, k)), seal.key + ' guard');
  check(seal.grade === 'great' ? CALAMITY_KEYS.includes(seal.holds) :
    WORLD.scourges[seal.holds]?.seal === seal.key, seal.key + ' holds');
}
for (const id of CALAMITY_KEYS) {
  const faction = FACTIONS[id];
  korean(faction.name, id + ' name');
  korean(faction.leader, id + ' leader');
  const seal = WORLD.seals.find(s => s.holds === id);
  check(faction.calamity && seal && faction.lairs.includes(seal.site) &&
    faction.lairs.every(p => Object.hasOwn(PROVINCES, p)), id + ' lairs');
  check(faction.monsters.length && faction.monsters.every(m => Object.hasOwn(ENEMIES, m)), id + ' monsters');
}
const roles = SCOUT_RULES.staff.live;
unique(roles, 'staff');
check(roles.length === 7, 'staff count');
for (const id of roles) {
  const role = STAFF_ROLES[id];
  korean(role.name, id + ' staff');
  for (const grade of [0, 1, 2]) korean(role.text(role.fx, grade), id + ' grade ' + grade);
}
// 객체로 만들면서 덮어쓴 결말 키도 잡는다.
const endings = read('js/worlds/v2.js').match(/^\s*endings:\s*\{([\s\S]*?)^\s{2}\},/m)[1];
const ids = [...endings.matchAll(/^\s*["']?(\w+)["']?\s*:\s*\{/gm)].map(m => m[1]);
unique(ids, 'endings');
check(ids.length === Object.keys(WORLD.endings).length, 'ending count');
for (const [id, ending] of Object.entries(WORLD.endings)) {
  korean(ending.title, id + ' title');
  korean(ending.banner, id + ' banner');
  check(ending.lines.length, id + ' lines');
  // 해방 첫 줄은 {head} {cause} 조합이므로 각 갈래와 조합한 문장을 모두 검사한다.
  for (const group of [ending.heads, ending.causes]) {
    for (const text of Object.values(group || {})) korean(text, id + ' variant');
  }
  for (const line of ending.lines) {
    const text = line.replace('{head}', ending.heads?.coalition).replace('{cause}', Object.values(ending.causes || {})[0]);
    korean(text, id + ' line');
  }
}
// 비공개 훈장 목록은 별도 VM에서만 꺼낸다. 숨은 훈장도 문구 검사에 포함한다.
const medals = vm.runInNewContext(read('js/run-codex.js').replace('const medals =', 'const medals = globalThis.list =') + '\nlist');
unique(medals.map(m => m.id), 'medals');
check(medals.length === 16, 'medal count');
for (const m of medals) {
  korean(m.title, m.id + ' title');
  korean(m.hint, m.id + ' hint');
}

// 3. 게임 시작 직후 화면 API와 도감 입력을 확인한다.
for (const fn of [UI.init, UI.openDispatch, UI.tabs.contracts, UIEvil.oathReport,
  UIEvil.darkTradeButton, UIEvil.factionStatus, RunCodex.render, RunCodex.record]) {
  check(typeof fn === 'function', 'UI API');
}
check([PACE_RULES, UNIT_RULES, SCOUT_RULES, CAPTAIN_MERIT].every(r => r.on === true), 'default switches');
const summary = Game.runSummary();
check(summary.world === 2 && summary.resolve === 'battle' && summary.day === 1, 'summary start');
korean(summary.guildName, 'guild name');
check(summary.run && summary.rank && Array.isArray(summary.captains.met) && Array.isArray(summary.heroes.met) &&
  Array.isArray(summary.endings) && Array.isArray(summary.calamities), 'summary fields');
JSON.stringify(summary, (key, value) => {
  check(value !== undefined && (typeof value !== 'number' || Number.isFinite(value)) &&
    (typeof value !== 'string' || !/undefined|NaN/.test(value)), 'summary ' + key);
  return value;
});
console.log('content_integrity_test: ' + checks + '/' + checks + ' ok');
