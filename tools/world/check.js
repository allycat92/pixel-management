#!/usr/bin/env node
// 대륙 에르덴(세계 2, 하나뿐인 세계) 자료 검사 (docs/world_v2/migration.md §2 — docs/world_v2/tools/final_build.py 검사를 node 로 옮김):
//   js/worlds/v2.js·v2_map.js (tools/world/export_v2.py 생성물)가 게임이 쓸 수 있는 세계인지 본다.
//   89 지방, id·이름 겹침 없음, 인접이 대칭이고 모두 이어짐, 살아 있는 세력마다 자기 땅인 수도 하나, 봉인마다 자리와 수호 세력
//   (별의 서고는 문서로 남긴 예외), 시작 전쟁은 맞닿은 세력끼리, 강령의 주적은 원정 거리 안, 옮긴 이야기의 등급 규칙,
//   지방 번호 그림, js/content.js 가 쓰는 지방 키, 그리고 installWorld 가 세력 표를 채우고 다시 설치해도 같은 표가 되는지.
//   (옛 대륙 — 세계 1, js/worlds/v1.js — 은 2026-12-02 에 없앴다)
//   node tools/world/check.js   → 모두 맞으면 "all checks passed", 아니면 종료 코드 1
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..', '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(['js/worlds/v2.js', 'js/worlds/v2_map.js'].map(read).join('\n')
  + '\nthis.V2 = WORLD_V2; this.MAP = WORLD_V2_MAP;', ctx, { filename: 'worlds.js' });
const { V2, MAP } = ctx;
const J = JSON.parse(read('docs/world_v2/world_v2.json'));

let fails = 0;
const check = (ok, label) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`); if (!ok) fails++; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ── 지방 ──
const P = V2.provinces, K = Object.keys(P), N = K.length;
check(N === 89, `province count ${N} === 89`);
check(N === J.rules.provinceCount, `province count = rules.provinceCount (${J.rules.provinceCount})`);
check(new Set(K).size === N && K.every((k) => /^[a-z][a-z0-9]*$/.test(k)), 'province ids unique, lowercase ASCII');
const dupOf = (xs) => xs.filter((x, i) => xs.indexOf(x) !== i);
const dn = dupOf(K.map((k) => P[k].name));
check(!dn.length, `province names unique ${dn.join(',')}`);
const ds = dupOf(K.map((k) => P[k].short));
check(!ds.length, `province short labels unique ${ds.join(',')}`);
// js/content.js 의 이야기·보스·대장 과제는 옛 대륙의 지방 키를 쓴다 (에르덴에 같은 키로 남아 있다)
const contentKeys = [...new Set([...read('js/content.js').matchAll(/\bprovince: '([a-z0-9]+)'/g)].map((m) => m[1]))];
const missingKeys = contentKeys.filter((k) => !P[k]);
check(contentKeys.length >= 10 && !missingKeys.length, `every province key in js/content.js exists (${contentKeys.length} keys${missingKeys.length ? `; missing ${missingKeys.join(',')}` : ''})`);
const TERRAINS = ['plains', 'forest', 'swamp', 'mountain', 'desert', 'frost', 'holy', 'coast'];
check(K.every((k) => TERRAINS.includes(P[k].terrain)), 'terrains are the 8 existing ones');
check(K.every((k) => Number.isInteger(P[k].tier) && P[k].tier >= 0 && P[k].tier <= 5), 'tiers 0..5');
check(K.every((k) => P[k].pos[0] >= 0 && P[k].pos[0] < V2.map.w && P[k].pos[1] >= 0 && P[k].pos[1] < V2.map.h), `pos inside ${V2.map.w}x${V2.map.h}`);
check(K.every((k) => Array.isArray(P[k].places) && P[k].places.length > 0), 'every province has places');
// 의뢰 제목의 장소 (places) 가 다른 지방의 이름·짧은 이름과 같으면 어디로 가는지 헷갈린다 (Q48: 은빛 숲 왕궁의 「엘프 유적」)
const placeClash = K.flatMap((k) => P[k].places.filter((pl) => K.some((o) => o !== k && (P[o].name === pl || P[o].short === pl))).map((pl) => `${k}:${pl}`));
check(!placeClash.length, `no place name equals another province's name ${placeClash.join(',')}`);
const homes = K.filter((k) => P[k].home);
check(homes.length === 1 && homes[0] === V2.home && V2.home === 'royal', `one home province '${V2.home}'`);
check(K.every((k) => V2.regions[P[k].region]), 'every province has a region');
check(Object.entries(V2.regions).every(([r, R]) => same([...R.provinces].sort(), K.filter((k) => P[k].region === r).sort())), 'region province lists match');

// ── 인접 ──
const A = V2.adjacency;
check(same(Object.keys(A).sort(), [...K].sort()), 'adjacency covers every province');
check(K.every((a) => A[a].every((b) => P[b])), 'all neighbours exist');
check(K.every((a) => !A[a].includes(a) && new Set(A[a]).size === A[a].length), 'no self or duplicate neighbours');
const asym = [];
K.forEach((a) => A[a].forEach((b) => { if (!A[b].includes(a)) asym.push(`${a}-${b}`); }));
check(!asym.length, `adjacency symmetric ${asym.slice(0, 5).join(',')}`);
function bfs(starts) {
  const d = {}; const q = [...starts];
  starts.forEach((s) => { d[s] = 0; });
  while (q.length) { const p = q.shift(); A[p].forEach((n) => { if (d[n] == null) { d[n] = d[p] + 1; q.push(n); } }); }
  return d;
}
const hops = bfs([V2.home]);
check(Object.keys(hops).length === N, `connected from ${V2.home} (reached ${Object.keys(hops).length}/${N}, max hops ${Math.max(...Object.values(hops))})`);
check(same(Object.fromEntries(J.provinces.map((p) => [p.id, p.neighbours])), A), 'adjacency = world_v2.json neighbours (frozen)');
check(J.cutEdges.every(([a, b]) => !A[a].includes(b)), 'ridge cuts are not adjacencies');
check(J.seaLanes.every(([a, b]) => A[a].includes(b)), 'sea lanes are adjacencies');
check(V2.passes.every((pz) => pz.edges.every(([a, b]) => A[a].includes(b))), 'every pass edge is an adjacency');

// ── 세력 ──
const living = V2.factionKeys;
check(living.length === 10 && same([...V2.majors, ...V2.minors], living), `10 living factions (${V2.majors.length} majors + ${V2.minors.length} minors)`);
check(same(V2.minors, ['jarls', 'marsh', 'corsairs', 'khan']), 'minors jarls/marsh/corsairs/khan');
const owners = new Set(K.map((k) => P[k].owner));
check([...owners].every((o) => living.includes(o) || o === 'locals'), `province owners are living factions or locals (${[...owners].join(',')})`);
check(living.every((f) => K.some((k) => P[k].owner === f)), 'every living faction owns land');
living.forEach((f) => {
  const c = V2.capitals[f];
  check(!!c && P[c] && P[c].owner === f && P[c].capital === f, `capital ${f} -> ${c} owned by ${f}`);
});
check(living.every((f) => K.filter((k) => P[k].capital === f).length === 1) && K.every((k) => !P[k].capital || living.includes(P[k].capital)),
  'one capital per living faction');
const pairs = [];
living.forEach((a, i) => living.slice(i + 1).forEach((b) => pairs.push([a, b])));
const rel = (a, b) => V2.initialRelations[`${a}|${b}`] ?? V2.initialRelations[`${b}|${a}`];
check(pairs.every(([a, b]) => rel(a, b) != null), `all ${pairs.length} living-faction pairs have a starting relation`);
V2.initialWars.forEach(([a, b]) => {
  check(K.some((p) => P[p].owner === a && A[p].some((q) => P[q].owner === b)), `starting war ${a}-${b} shares a border`);
});
const fdist = (a, b) => { const d = bfs(K.filter((p) => P[p].owner === a)); return Math.min(...K.filter((p) => P[p].owner === b).map((p) => d[p])); };
living.forEach((f) => {
  const doc = V2.factionInfo[f].doctrine;
  Object.keys(doc.targets || {}).forEach((t) => {
    const dd = fdist(f, t);
    check(dd <= doc.reach, `doctrine target ${f}->${t} reachable (dist ${dd} <= reach ${doc.reach})`);
  });
});
// 기본 표에 더하는 세력 표 (installWorld 가 FACTIONS·DOCTRINES 에 넣는다)
const ADD = V2.addFactions;
check(V2.minors.every((f) => ADD[f] && V2.addDoctrines[f] && ADD[f].soldierFrom && V2.traitsFrom[f]), 'minor factions have FACTIONS/DOCTRINES entries, soldier source and trait source');
check(same(V2.calamityKeys, ['beasts', 'demons', 'dead', 'blight', 'deep']), 'calamity keys: 2 old + dead/blight/deep');
check(['dead', 'blight', 'deep'].every((c) => ADD[c] && ADD[c].calamity && V2.addDoctrines[c] && ADD[c].lairs.length === 1 && P[ADD[c].lairs[0]]),
  'new calamities have FACTIONS/DOCTRINES entries and an existing lair');
const docKeys = ['name', 'motto', 'desc', 'aggression', 'warAt', 'peaceAt', 'reach', 'defense', 'targets', 'drift', 'activity', 'bias', 'pay'];
check(Object.values(V2.addDoctrines).every((d) => docKeys.every((k) => d[k] != null) && !Array.isArray(d.bias)), 'added doctrines have the game shape (bias as weights)');
// M3: 큰 세력의 색·강령 AI 값, 작은 세력의 대여 장비, 세계별 진행 조정값
check(V2.majors.every((f) => V2.patchFactions[f] && V2.patchFactions[f].color === J.factions[f].color && V2.patchFactions[f].accent === J.factions[f].accent),
  'majors take world_v2.json colours/accents');
check(V2.majors.every((f) => V2.patchDoctrines[f] && same(V2.patchDoctrines[f].targets, J.factions[f].doctrine.targets || {}) && V2.patchDoctrines[f].defense === J.factions[f].doctrine.defense),
  'majors take world_v2.json doctrine targets/defense');
const BASES = ['sword', 'bow', 'staff', 'dagger', 'mace', 'plate', 'leather', 'robe', 'ring', 'amulet'];
check(V2.minors.every((f) => (V2.addLoans[f] || []).length === 2 && V2.addLoans[f].every((l, i) => l.at === [45, 75][i] && BASES.includes(l.base) && l.name && Object.keys(l.bonus).length)),
  'minor factions have two loans (45/75) on existing item bases');
const TUNING_KEYS = ['warCap', 'warCapPer', 'pressChance', 'pressMul', 'focusDays', 'provinceWeight', 'modCap', 'startControl', 'campaignFlipAt', 'lastStandShare', 'afterCalamityPay', 'nearBoard'];
check(TUNING_KEYS.every((k) => V2.tuning[k] != null && V2.tuning[k] !== 0), `tuning has every key the game reads, none off (${TUNING_KEYS.filter((k) => V2.tuning[k] == null || V2.tuning[k] === 0).join(',')})`);
check(V2.tuning.warCap === J.rules.warCap.total && V2.tuning.warCapPer === J.rules.warCap.perFaction, `war cap ${V2.tuning.warCap}/${V2.tuning.warCapPer} (rules.warCap)`);
check(Math.abs(V2.tuning.provinceWeight * N - 13 * 12) < 0.01, `province weight ${V2.tuning.provinceWeight} = 156/${N}`);

// ── 봉인 ──
V2.seals.forEach((s) => {
  check(!!P[s.site], `seal ${s.key} site ${s.site} exists`);
  if (s.keepers.length) {
    check(s.keepers.every((k) => living.includes(k)) && P[s.site] && s.keepers.includes(P[s.site].owner),
      `seal ${s.key} keepers ${s.keepers} (site owner ${P[s.site] && P[s.site].owner})`);
  } else {
    check(s.grade === 'lesser' && !!s.guardianNote && s.key === 'starvault', `seal ${s.key} has no keeper -> documented exception`);
  }
  check(P[s.site] && P[s.site].seal === s.key, `seal ${s.key} marked on its site`);
});
check(V2.seals.filter((s) => s.grade === 'great').every((s) => ADD[s.holds] || ['beasts', 'demons'].includes(s.holds)), 'every great seal holds a calamity');
check(V2.majors.every((f) => V2.seals.some((s) => s.grade === 'great' && s.keepers.includes(f))), 'every major faction keeps a great seal');
check(V2.seals.every((s) => s.fallbackUntilRelease !== 'demons'), 'no seal falls back to demons (answer 5)');
check(V2.patchFactions.demons && same(V2.patchFactions.demons.lairs, ['mist']) && V2.regions.fogswamp.provinces.includes('mist'), 'demons only from the Fog Swamp');

// ── M4: 봉인 규칙 값, 재해, 반군, 야를 강령 (주인 결정 2026-12-01) ──
const RU = J.rules;
check(RU.darkness.at === 45 && RU.cornered.quarterShare === 0.25 && RU.cornered.quarterDays === 5 && RU.cornered.capitalLostShare === 0.5 && RU.omen.share === 0.4,
  'rules: darkness 45, cornered 25%/5 days or capital lost at <=50%, omen 40%');
check(RU.calamity.riseNeighbours === 2 && RU.calamity.riseControl === 80 && RU.calamity.resonanceMul === 0.15 && RU.calamity.spreadPer > 0, 'rules.calamity: rise site + 2 at 80, resonance +15%, spread per N');
check(V2.seals.every((x) => Array.isArray(x.precursors) && x.precursors.length === 3), 'every seal has three precursor lines (lore/final/seals.md)');
const lesser = V2.seals.filter((x) => x.grade === 'lesser');
check(lesser.every((x) => ADD[x.holds] && ADD[x.holds].scourge && ADD[x.holds].calamity && same(ADD[x.holds].lairs, [x.site]) && ADD[x.holds].leader && V2.addDoctrines[x.holds]),
  'every lesser seal holds a scourge faction (lair = seal site, leader, doctrine)');
check(RU.scourge && RU.scourge.extra[0] === 1 && RU.scourge.extra[1] === 2 && RU.scourge.max >= 3, 'rules.scourge: boss + 1-2 provinces');
const RB = RU.rebellion;
// 주인 결정 2026-12-02 「조정」: 구원에서 게임이 끝나므로 문턱을 25%·100일 → 20%·60일로 앞당기고 반군의 세 80% → 75%, 수도 압박 30% → 25%
check(RB && RB.share === 0.2 && RB.days === 20 && RB.after === 60 && same(RB.delay, [0, 15]) && same(RB.provinces, [2, 3]) && RB.control === 60 && RB.returnControl === 40 && RB.disperseDays === 90
  && RB.power === 0.75 && RB.press === 0.25,
  'rules.rebellion: 20% for 20 days after day 60, 0-15 day delay, 2-3 provinces at 60, back at 40, disperse after 90 days, power 75%, press 25% (tuned 2026-12-02)');
check(RB.sealBreak === true && RU.calamity.onePerGame === true,
  'rules.rebellion.sealBreak: a hegemon cornered by its rebellion breaks its great seal even after an earlier calamity (the one exception to onePerGame)');
check(Object.entries(RB.leaders).every(([h, c]) => J.factions[h].hegemon && ADD[c] && ADD[c].rebel === h && ADD[c].soldierFrom === h && V2.addDoctrines[c]
  && V2.seals.some((x) => x.grade === 'great' && x.keepers.includes(h) && x.holds === ADD[c].follows)),
  'rebel cults: crown <- cult_ember, church <- cult_blackoath, each follows its hegemon\'s seal calamity');
check(RU.cornered.rebelCapital === true, 'rules.cornered.rebelCapital: rebels holding a hegemon capital = cornered (owner decision 12-01)');
// ── M5 엔딩·전면전 (world_v2.json endings[].screen, totalWar.news) ──
const C5 = RU.conquest, E5 = V2.endings || {};
check(C5.at === 45 && C5.hostileAt === -30 && C5.loseShare === 0.6 && C5.allianceRelations === 30 && C5.allyAt > 0 && C5.capitalFocus > 0 && C5.capitalFocus <= 1,
  'rules.conquest: 45 provinces, hostile at -30, total war lost at 60%, alliance +30');
check(['salvation', 'darkness', 'conquest', 'liberation', 'hegemony'].every((k) => E5[k] && E5[k].title && E5[k].banner && E5[k].lines.length), 'endings: good-path screens for salvation, darkness, conquest, liberation, hegemony');
check(['salvation', 'conquest'].every((k) => Object.keys(J.factions).filter((f) => ['major', 'minor'].includes(J.factions[f].tier)).every((f) => E5[k].branches[f] && E5[k].branches[f].name && E5[k].branches[f].line)),
  'endings: salvation and conquest branch for every living faction');
check(E5.salvation.standing.ally && E5.salvation.standing.neutral && E5.salvation.standing.hostile && E5.conquest.standing.ally && E5.conquest.standing.neutral, 'endings: standing tiers (salvation ally/neutral/hostile, conquest ally/neutral)');
check(E5.hegemony.causes.share && E5.hegemony.causes.home && E5.liberation.causes.guild && E5.liberation.causes.other, 'endings: hegemony (60% / home taken) and liberation (guild / other) causes');
check(['start', 'exile', 'pause', 'resume', 'cease'].every((k) => V2.totalWar.news[k] && V2.totalWar.news[k].title), 'totalWar.news: start, exile, pause, resume, cease');
// SPOILERS.md 4: 산의 문 쪽 글(gate)과 마물 군단 설명에 맹약이 없다
const dp = V2.seals.find((x) => x.key === 'dragonpact');
check(dp.gate && dp.gate.name === '산의 문' && ['crack', 'resonance', 'rise'].every((k) => dp.gate[k] && !/맹약/.test(dp.gate[k])) && !/맹약/.test(V2.patchFactions.beasts.desc),
  'dragon pact gate lines (산의 문) and the beasts desc never say 맹약 (SPOILERS.md 4)');
const jd = J.factions.jarls.doctrine;
check(jd.targets.north && jd.targets.elves && jd.aggression >= 1.2 && (jd.drift.north || 0) < 0 && (jd.drift.elves || 0) < 0, 'jarls are the aggressor (targets north/elves, aggression >= 1.2, relations drift worse)');

// ── 랜드마크 ──
check(Object.values(V2.landmarks).every((l) => P[l.province] && V2.iconTypes[l.icon]), `all ${Object.keys(V2.landmarks).length} landmarks sit on a province and have a shared icon type`);
check(K.every((k) => (P[k].landmarks || []).every((l) => V2.landmarks[l] && V2.landmarks[l].province === k)), 'province landmark lists match');

// ── 옮긴 이야기 (world_v2.json rehome, 선택 자료) ──
const bad = J.rehome.filter((r) => r.oldTier != null && r.newTier != null && r.newTier > r.oldTier);
check(!bad.length, `rehome: new tier <= old tier for all ${J.rehome.length} rows`);
check(J.rehome.every((r) => P[r.new] && (r.newTier == null || P[r.new].tier === r.newTier)), 'rehome targets exist with their stated tier');

// ── 지방 번호 그림 ──
check(MAP.w === V2.map.w && MAP.h === V2.map.h && MAP.rows.length === MAP.h, `label raster ${MAP.w}x${MAP.h}`);
check(same(MAP.keys, K), 'label keys = province order');
check(MAP.rows.every((r) => r.length % 2 === 0 && r.filter((_, i) => i % 2).reduce((a, b) => a + b, 0) === MAP.w && r.every((v, i) => i % 2 || v <= N)), 'every row RLE covers the width with valid labels');
const lab = new Uint8Array(MAP.w * MAP.h);
MAP.rows.forEach((r, y) => { let x = y * MAP.w; for (let i = 0; i < r.length; i += 2) { lab.fill(r[i], x, x + r[i + 1]); x += r[i + 1]; } });
check(K.every((k, i) => lab[P[k].pos[1] * MAP.w + P[k].pos[0]] === i + 1), 'every province centre lies in its own label');
const seen = new Set(lab);
check(K.every((k, i) => seen.has(i + 1)), 'every province appears in the raster');
const touch = new Set();
for (let y = 0; y < MAP.h; y++) for (let x = 0; x < MAP.w; x++) {
  const a = lab[y * MAP.w + x];
  if (!a) continue;
  [[1, 0], [0, 1]].forEach(([dx, dy]) => {
    if (x + dx >= MAP.w || y + dy >= MAP.h) return;
    const b = lab[(y + dy) * MAP.w + x + dx];
    if (b && b !== a) { const [u, v] = [K[a - 1], K[b - 1]].sort(); touch.add(`${u}|${v}`); }
  });
}
const land = K.flatMap((a) => A[a].filter((b) => a < b).map((b) => `${a}|${b}`));
const sea = new Set(J.seaLanes.map(([a, b]) => (a < b ? `${a}|${b}` : `${b}|${a}`)));
const noTouch = land.filter((e) => !sea.has(e) && !touch.has(e));
check(!noTouch.length, `every land adjacency touches in the raster (${noTouch.slice(0, 5).join(',')})`);

// ── installWorld: 게임 파일을 한 덩어리로 읽어도 (파일을 읽을 때의 설치는 적 정의 전) 새 게임·불러오기의 설치가 표를 다 채우고, 다시 설치해도 같은가 ──
const g = {};
vm.createContext(g);
vm.runInContext(['js/data.js', 'js/classes.js', 'js/worlds/v2.js', 'js/worlds/v2_map.js', 'js/world.js', 'js/content.js'].map(read).join('\n')
  + '\nthis.T = () => JSON.stringify({ E: Object.entries(ENEMIES), F: Object.entries(FACTIONS), D: Object.entries(DOCTRINES), L: Object.entries(FACTION_LOANS), T: Object.entries(FACTION_TRAITS), FACTION_KEYS, CALAMITY_KEYS, CAPITALS, INITIAL_RELATIONS, INITIAL_WARS, PROVINCES, PROVINCE_KEYS, ADJACENCY, PROV_DIST, HOPS, MAP_W, MAP_H });'
  + '\nthis.installWorld = installWorld; this.provinceAt = provinceAt; this.E = () => ENEMIES; this.X = () => ({ FACTIONS, DOCTRINES, FACTION_LOANS, FACTION_KEYS, PROVINCE_KEYS, HOPS, CAPITALS, MAP_W, MAP_H });', g, { filename: 'game-world.js' });
g.installWorld();
const t1 = g.T();
const X = g.X();
check(X.PROVINCE_KEYS.length === 89 && X.FACTION_KEYS.length === 10 && X.MAP_W === 640 && X.MAP_H === 360, 'installWorld: 89 provinces, 10 factions, 640x360');
check(['jarls', 'marsh', 'corsairs', 'khan', 'dead', 'blight', 'deep'].every((f) => X.FACTIONS[f] && X.DOCTRINES[f]), 'installWorld: minors and new calamities in FACTIONS/DOCTRINES');
check(V2.minors.every((f) => X.FACTIONS[f].soldier === X.FACTIONS[V2.addFactions[f].soldierFrom].soldier && X.FACTIONS[f].perk), 'installWorld: minor soldier def reused, perk present');
check(['dead', 'blight', 'deep'].every((f) => X.FACTIONS[f].monsters.length >= 1), 'installWorld: new calamities have known monsters');
check(same(X.FACTIONS.demons.lairs, ['mist']), 'installWorld: demons lair = mist');
const XE = g.E();
const leaders = Object.values(X.FACTIONS).filter((F) => F.calamity).map((F) => F.leader);
check(leaders.every((n) => XE[n] && XE[n].boss), `installWorld: every calamity/scourge leader has a boss enemy (${leaders.filter((n) => !(XE[n] && XE[n].boss)).join(',')})`);
check(Object.values(X.FACTIONS).filter((F) => F.calamity).every((F) => F.monsters.length >= 3 && F.monsters.every((n) => XE[n] && !XE[n].boss)), 'installWorld: calamities and scourges field >= 3 known monsters');
check(!X.FACTIONS.demons.monsters.some((n) => ['해골 병사', '망령', '데스 나이트'].includes(n)) && ['해골 병사', '망령', '데스 나이트'].every((n) => X.FACTIONS.dead.monsters.includes(n)),
  'installWorld: the undead moved from the demons to the dead (ownerDecisions undead)');
check(['cult_ember', 'cult_blackoath'].every((c) => X.FACTIONS[c].soldier === X.FACTIONS[X.FACTIONS[c].rebel].soldier), 'installWorld: rebels reuse their hegemon\'s soldier def (cult colour tint)');
const cols = Object.entries(X.FACTIONS).map(([, F]) => String(F.color).toLowerCase());
check(new Set(cols).size === cols.length, 'installWorld: faction colours unique (battle crests find the faction by colour)');
check(X.FACTIONS.crown.color === J.factions.crown.color && X.FACTIONS.north.color === J.factions.north.color && X.FACTIONS.crown.soldier, 'installWorld: crown purple, north navy (soldier def kept)');
check(V2.majors.every((f) => same(X.DOCTRINES[f].targets, J.factions[f].doctrine.targets || {}) && X.DOCTRINES[f].motto && X.DOCTRINES[f].bias), 'installWorld: major doctrines patched (targets from JSON, motto/bias kept)');
check(V2.minors.every((f) => X.FACTION_LOANS[f] && X.FACTION_LOANS[f].length === 2), 'installWorld: minor loans in FACTION_LOANS');
check(Object.keys(X.HOPS).length === 89 && X.HOPS.royal === 0, 'installWorld: HOPS from royal');
check(K.every((k) => g.provinceAt(...P[k].pos) === k) && g.provinceAt(0, 0) === null, 'installWorld: provinceAt reads the label raster');
g.installWorld();
check(g.T() === t1, 'installWorld twice: tables identical (ENEMIES, FACTIONS, DOCTRINES, loans, traits, provinces, distances)');

console.log(fails ? `\n${fails} check(s) failed` : '\nall checks passed');
process.exit(fails ? 1 : 0);
