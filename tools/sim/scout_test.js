#!/usr/bin/env node
// 스카우팅 영입 P1·P1.5·P2 엔진 시험 (js/scout.js, docs/plans/2026-12-07_scouting_recruit.md §4.3·§4.4·§4.7·§4.8·§5·§7 · 대장 영입 시험 §6.4.2)
//   node tools/sim/scout_test.js            — 고정 굴림 검사 (실패가 있으면 종료 코드 1)
//   node tools/sim/scout_test.js --bot      — 덧붙여 스카우팅 판 봇 한 판(120일, 봇 scoutBot base)이 죽지 않고 영입하는지 (봇 판 위의 불변식은 node tools/sim/endings.js 1 100 scout)
// 보는 것: 1주차 지원자(직업 5개 보장·신병·이번 주 기한), 띠가 늘 진짜 등급을 품고 폭이 그대로인가, 보이는/숨은 특성, 호가·뒷조사·수소문·스카우트 값,
// 숙련병 스카우트(이틀 뒤·인원·Ls·승급 갈래·기한), 주간 갱신과 일지, 영입(침상·금화·대원 = 지원자), hireUnit 막힘, 같은 주 다시 만들어도 같은 목록,
// Math.random 을 부르지 않음(호출 수 감시), 저장 왕복, 끈 판·옛 판에는 s.scout·s.scoutRule 이 없음, SCOUT_KNOBS 깊은 합치기
'use strict';
const vm = require('vm');
const path = require('path');
const { makeScript, mulberry } = require('./bot.js');

let fails = 0, checks = 0;
const check = (ok, msg) => { checks++; if (!ok) { fails++; console.log(`  FAIL ${msg}`); } return ok; };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// 판 하나: knobs = { unit, pace, scout, rumor } (켜진 스위치), seed
// CR: rumor — 대장 영입 소문 (js/unit_rules.js CAP_RUMOR, 기본 켬). 이 파일의 옛 절들은 영입 자리·시험·맞수의 옛 방문 길(조건을 채우면 바로 찾아옴 — 끈 판·옛 저장의 cs.known 과
// 같은 길)을 보므로 rumor 를 적지 않으면 CAPRUMOR_KNOBS {on:false} 로 돈다. rumor: true (기본값) 또는 덮어쓸 손잡이 — 소문 절(15 소문 대장·손잡이·기본판)과 tools/sim/cap_rumor_test.js
function boot(knobs, seed = 7, extraPrelude = '') {
  const store = {};
  const rnd = mulberry(seed);
  const M = Object.create(Math);
  let calls = 0;
  M.random = () => { calls++; return rnd(); };
  const ctx = { localStorage: { setItem(k, v) { store[k] = v; }, getItem(k) { return store[k] == null ? null : store[k]; }, removeItem(k) { delete store[k]; } }, console, Math: M };
  vm.createContext(ctx);
  // 기존 스카우팅 조합은 특정 대장을 직접 쓰는 고정 사례다.
  let pre = `var CAPPOOL_KNOBS = { on: ${!!knobs.pool} };\n${extraPrelude}`;
  // Explicitly select old saves and partial feature combinations.
  pre += `var UNIT_KNOBS = {on:${!!knobs.unit}}, PACE_KNOBS = {on:${!!knobs.pace}};\n`;
  pre += `var SCOUT_KNOBS = ${JSON.stringify(knobs.scout === true ? { on: true } : knobs.scout || { on: false })};\n`;
  pre += `var CAPRUMOR_KNOBS = ${JSON.stringify(!knobs.rumor ? { on: false } : knobs.rumor === true ? {} : knobs.rumor)};\n`;   // CR:
  makeScript([], pre).runInContext(ctx);
  const G = ctx.Game;
  G.devWorld = 2;
  G.shadowBattle = false;
  return { G, ctx, store, calls: () => calls };
}
// 세계 난수 호출 수를 세며 fn 을 돌린다
const noRandom = (B, fn, msg) => { const c0 = B.calls(); const out = fn(); check(B.calls() === c0, `${msg}: Math.random ${B.calls() - c0}번`); return out; };
const V = (B, expr) => vm.runInContext(expr, B.ctx);

// ───── 1. 끈 판·옛 판 ─────
{
  const B = boot({});
  B.G.newGame('battle');
  B.G.chooseStarter(V(B, 'STARTER_CAPTAINS')[0]);
  for (let i = 0; i < 20; i++) B.G.nextDay();
  check(B.G.state.scoutRule === undefined && B.G.state.scout === undefined, '끈 판에 s.scoutRule·s.scout 가 없다');
  check(B.G.hireUnit('warrior', false) != null, '끈 판 hireUnit 은 그대로 고용한다');
}
{
  // 스위치는 켰지만 개성화 v2·rule 8 판이 아니면 스카우팅 판이 아니다
  const B = boot({ scout: true });
  B.G.newGame('battle');
  check(!B.G.state.scoutRule && !B.G.state.scout, 'SCOUT_RULES.on 이라도 unitRule·paceRule 없는 판은 스카우팅 판이 아니다');
  const B2 = boot({ unit: true, scout: true });
  B2.G.newGame('battle');
  check(!B2.G.state.scoutRule, 'paceRule 없는 개성화 판도 스카우팅 판이 아니다');
  const B3 = boot({ unit: true, pace: true });
  B3.G.newGame('battle');
  check(!B3.G.state.scoutRule && !B3.G.state.scout, '시험판 조합(스카우트 끔)은 스카우팅 판이 아니다');
}

// ───── 2. 스카우팅 판 1주차 ─────
const B = boot({ unit: true, pace: true, scout: true });
const G = B.G;
noRandom(B, () => 0, 'warm');
{
  // 새 게임에서 세계 난수를 몇 번 쓰는지: 스카우팅 판과 시험판 조합(끈 판)이 같아야 한다 (1주차 지원자는 소금 주사위)
  const Boff = boot({ unit: true, pace: true });
  Boff.G.newGame('battle');
  G.newGame('battle');
  check(Boff.calls() === B.calls(), `새 게임의 세계 난수 호출 수가 끈 판과 같다 (${B.calls()} / ${Boff.calls()})`);
  check(eq(Boff.G.state.unitSalt, G.state.unitSalt), 'unitSalt 가 끈 판과 같다');
}
const s = G.state;
check(s.scoutRule === 1, 's.scoutRule = 1');
check(s.scout && Array.isArray(s.scout.list), 's.scout 가 있다');
G.chooseStarter(V(B, 'STARTER_CAPTAINS')[1]);
s.pendingReports = [];
{
  const L = s.scout.list;
  check(L.length === 5, `1주차 본거지 지원자 5명 (${L.length})`);
  check(eq(L.map((p) => p.cls).sort(), Object.keys(V(B, 'CLASSES')).sort()), '직업 5개가 하나씩');
  check(L.every((p) => p.level === 1 && p.src === 'home' && p.until === 7 && !p.known && p.w === 2), '모두 Lv1 신병 · 7일까지 · 띠 폭 2');
  check(L.every((p) => p.shown === Math.min(1, p.traits.length)), '보이는 특성 = 첫 칸 하나');
  check(L.every((p) => p.origin === 'crownlands'), '출신 = 본거지 지역');
  check(new Set(L.map((p) => p.name)).size === L.length, '지원자 이름이 겹치지 않는다');
  check(G.scoutLevel() === 2 && G.scoutBase() === 69, `D1 Ls 2 · V 69 (${G.scoutLevel()} · ${G.scoutBase()})`);
  check(G.scoutRefreshCost() === 30 && G.scoutSendCost() === Math.round(V(B, 'SCOUT_RULES.send.k') * 69), `D1 다시 수소문 30 · 숙련병 스카우트 send.k × 69 = ${G.scoutSendCost()}`);
  check(L.every((p) => G.prospectInspectCost(p) === 15), 'D1 신병 뒷조사 15');
  check(G.scoutCount() === 5, 'scoutCount = 목록 길이');
}

{
  // 여러 판: 1주차 지원자 이름이 서로·대원과 겹치지 않고, 직업 5개가 늘 하나씩
  let dup = 0, cls = 0;
  for (let seed = 100; seed < 130; seed++) {
    const Bn = boot({ unit: true, pace: true, scout: true }, seed);
    Bn.G.newGame('battle');
    const sn = Bn.G.state;
    sn.gold = 999; Bn.G.scoutRefresh(); Bn.G.scoutRefresh();
    const names = sn.scout.list.map((p) => p.name).concat(sn.mercs.map((m) => m.name));
    if (new Set(names).size !== names.length) dup++;
    if (new Set(sn.scout.list.filter((p) => p.src === 'home').map((p) => p.cls)).size !== 5) cls++;
  }
  check(dup === 0 && cls === 0, `30판: 이름 겹침 ${dup}판 · 직업 5개 아닌 판 ${cls}판`);
}

// ───── 3. 띠 불변식 (많이 만들어 본다) ─────
{
  const top = V(B, 'UNIT_RULES.grades.length') - 1;
  let bad = 0, n = 0;
  const pos = {};
  for (const w of [0, 1, 2]) for (const lv of [1, 15, 35]) for (let i = 0; i < 400; i++) {
    const p = G.makeProspect(V(B, `Stats.mix(91, ${w}, ${lv}, ${i})`), 'home', 'home', null, lv, w, 1);
    const g = G.gvIndex(p.gv);
    n++;
    if (!(p.w === w && p.lo >= 0 && p.lo + p.w <= top && p.lo <= g && g <= p.lo + p.w)) bad++;
    const b = G.prospectBand(p);
    if (b.hi - b.lo !== w) bad++;
    if (w) pos[`${w}:${g - p.lo}`] = (pos[`${w}:${g - p.lo}`] || 0) + 1;
    if (lv > 10 && !p.adv) bad++;
    if (lv > 20 && !p.mst) bad++;
    if (lv <= 10 && (p.adv || p.mst)) bad++;
    if (p.adv && !V(B, 'PROMOTIONS')[p.cls].some((o) => o.key === p.adv)) bad++;
    if (p.mst && !V(B, 'MASTERS')[p.adv].some((o) => o.key === p.mst)) bad++;
  }
  check(bad === 0, `띠는 늘 진짜 등급을 품고 폭 그대로 · 승급 갈래 맞음 (${bad}/${n} 어긋남)`);
  check([0, 1, 2].every((k) => pos[`2:${k}`] > 0) && [0, 1].every((k) => pos[`1:${k}`] > 0), `진짜 등급이 띠의 여러 자리에 온다 ${JSON.stringify(pos)}`);
  s.scout.list = s.scout.list.filter((p) => p.src === 'home' && p.until === 7);   // 시험으로 만든 것 버림
}

// ───── 4. 보이는 값: 호가·주급·특성 ─────
{
  const R = V(B, 'UNIT_RULES');
  const cat = (ks) => ks.reduce((x, k) => x * (R.catCost[R.traitCat[k]] || 1), 1);
  let bad = 0;
  for (let i = 0; i < 300; i++) {
    const lv = i % 3 === 0 ? 1 : 12 + (i % 30);
    const p = G.makeProspect(V(B, `Stats.mix(77, ${i})`), 'home', 'home', null, lv, 2, i % 2 ? 1 : 99);
    const vis = G.prospectTraits(p);
    if (vis.shown.length + vis.hidden !== p.traits.length) bad++;
    // 뒷조사 전 호가 = C 기준값 × 띠 안 등급 배율 평균 × 보이는 특성 catCost
    let gm = 0; for (let g = p.lo; g <= p.lo + p.w; g++) gm += R.grades[g][2]; gm /= p.w + 1;
    const base = G.wage({ role: 'unit', cls: p.cls, level: lv, trait: 'none' }) * (lv > 1 ? 3 : 2);
    if (G.prospectAsk(p) !== Math.round(base * gm * cat(vis.shown))) bad++;
    // 표시 주급은 보이는 특성만: 숨은 특성을 바꿔도 같다
    const w0 = G.prospectWage(p);
    const hid = p.traits.slice();
    for (let k = vis.shown.length; k < p.traits.length; k++) p.traits[k] = 'spendthrift';
    if (G.prospectWage(p) !== w0 || G.prospectAsk(p) !== Math.round(base * gm * cat(vis.shown))) bad++;
    p.traits = hid;
    // 뒷조사 뒤 = 실제 몸값 hireCost (영입한 대원의 hireCost 와 같다)
    p.known = true; p.shown = p.traits.length;
    const m = G.prospectUnit(p, true);
    if (G.prospectAsk(p) !== G.hireCost(m)) bad++;
    if (G.prospectWage(p) !== G.wage(m)) bad++;
  }
  // 상위 호환 없는 비교: 숨은 쪽이 나쁘면 띠 값이 더 비싸다는 것은 값이 아니라 식으로 본다 (위)
  check(bad === 0, `호가·주급·특성 계산 (${bad} 어긋남)`);
  s.scout.list = s.scout.list.filter((p) => p.src === 'home' && p.until === 7);
}

// ───── 5. 뒷조사·영입·다시 수소문 (세계 난수 없음) ─────
{
  s.gold = 5000;
  const id0 = s.nextId, n0 = s.mercs.length;
  const p = s.scout.list[0];
  const ask0 = G.prospectAsk(p);
  const prev = noRandom(B, () => G.prospectPreview(p), '카드 펼침');
  check(s.nextId === id0 && s.mercs.length === n0, '카드 펼침은 nextId·명단을 바꾸지 않는다');
  check(prev.name === p.name && prev.cls === p.cls && prev.gv === 60, '뒷조사 전 펼침 = 이름·직업 그대로, 성장률 기준값');
  const g0 = s.gold;
  noRandom(B, () => G.scoutInspect(p.key), '뒷조사');
  check(s.gold === g0 - 15 && p.known && p.shown === p.traits.length, '뒷조사: 15 금화 · 다 보임');
  check(G.prospectBand(p).lo === G.gvIndex(p.gv) && G.prospectBand(p).text.length === 1, '뒷조사 뒤 띠 = 한 글자');
  check(G.scoutInspect(p.key) === undefined && s.gold === g0 - 15, '두 번 뒷조사하지 않는다');
  const ask1 = G.prospectAsk(p);
  const g1 = s.gold;
  const m = noRandom(B, () => G.scoutHire(p.key), '영입');
  check(!!m && s.gold === g1 - ask1, `영입: 호가만큼 (${ask0} → 뒷조사 뒤 ${ask1})`);
  check(m.id === id0 && s.nextId === id0 + 1, '영입은 nextId 하나만 쓴다');
  check(m.gv === p.gv && eq(G.traitsOf(m), p.traits) && m.name === p.name && m.morale === p.morale && m.look.skin === p.look.skin && m.origin === 'crownlands' && m.level === 1, '영입한 대원 = 지원자 (성장률·특성·이름·사기·외형·출신)');
  check(!s.scout.list.some((x) => x.key === p.key), '영입한 지원자는 목록에서 빠진다');
  check(s.scout.st.hire === 1 && s.scout.st.hireGold === ask1 && s.scout.st.inspect === 15, 'st 기록');
  // 금화 부족 · 침상 가득
  const q = s.scout.list[0];
  s.gold = G.prospectAsk(q) - 1;
  check(G.scoutHire(q.key) === undefined && s.scout.list.includes(q), '금화가 모자라면 영입하지 않는다');
  s.gold = 5000;
  const cap = G.capacity;
  G.capacity = () => G.bedsUsed();
  check(G.scoutHire(q.key) === undefined && s.scout.list.includes(q), '침상이 가득하면 영입하지 않는다');
  G.capacity = cap;
  // hireUnit 막힘
  const n1 = s.mercs.length;
  check(G.hireUnit('warrior', false) === undefined && G.hireUnit('mage', true) === undefined && s.mercs.length === n1, '스카우팅 판 hireUnit 은 막힌다');
  // 다시 수소문
  const g2 = s.gold, len = s.scout.list.length;
  const add = noRandom(B, () => G.scoutRefresh(), '다시 수소문');
  check(add && add.length === 3 && s.gold === g2 - 30 && s.scout.list.length === len + 3 && add.every((x) => x.level === 1 && x.src === 'refresh' && x.until === 7), '다시 수소문: 30 · 신병 3명 · 이번 주 기한');
  noRandom(B, () => G.scoutRefresh(), '다시 수소문 2');
  check(G.scoutRefresh() === undefined && s.scout.refresh === 2 && G.scoutRefreshLeft() === 0, '다시 수소문은 주 2번');
  check(s.scout.st.fee === 60, `st.fee = 수소문 값 (${s.scout.st.fee})`);
}

// ───── 6. 같은 주 다시 만들어도 같은 목록 ─────
{
  const Bd = boot({ unit: true, pace: true, scout: true }, 5);
  Bd.G.newGame('battle');
  const sd = Bd.G.state, snap = JSON.stringify(sd.scout.list);
  sd.scout.list = []; sd.scout.n = 0;
  noRandom(Bd, () => Bd.G.scoutWeekly(true), '주간 목록 다시 만들기');
  check(JSON.stringify(sd.scout.list) === snap, '같은 판·같은 주면 같은 목록 (다시 굴릴 수 없음)');
  // 이름이 겹쳐 다시 뽑혀도 진실(직업·성장률·특성·띠·사기·외형)은 그대로
  const truth = (L) => L.map((p) => JSON.stringify([p.cls, p.gv, p.traits, p.lo, p.morale, p.look]));
  const t0 = truth(sd.scout.list);
  sd.mercs.push(...sd.scout.list.map((p) => ({ name: p.name })));
  sd.scout.list = []; sd.scout.n = 0;
  Bd.G.scoutWeekly(true);
  sd.mercs = sd.mercs.filter((m) => m.id != null);
  check(eq(truth(sd.scout.list), t0), '이름이 다시 뽑혀도 진실은 같다');
}

// ───── 7. 숙련병 스카우트 ─────
{
  s.gold = 5000;
  const fee = G.scoutSendCost(), lv = G.scoutLevel();
  const job = noRandom(B, () => G.scoutSend('home'), '스카우트 보내기');
  check(job && job.at === s.day + 2 && job.n === 2 && job.lv === lv && s.gold === 5000 - fee, `스카우트: 값 V(${fee}) · 이틀 뒤 · 2명 · Lv${lv}`);
  check(G.scoutSend('home') === undefined && s.gold === 5000 - fee, '같은 주에 두 번 보내지 않는다');
  check(G.scoutSentThisWeek('home') && G.scoutPending('home') === job, '보낸 표시·돌아오는 중');
  const day0 = s.day;
  noRandom(B, () => { s.day++; G.scoutDaily(); }, '하루 (도착 전)');
  check(!s.scout.list.some((p) => p.src === 'send'), '하루 뒤에는 아직 오지 않는다');
  noRandom(B, () => { s.day++; G.scoutDaily(); }, '도착');
  const vets = s.scout.list.filter((p) => p.src === 'send');
  check(vets.length === 2 && vets.every((p) => p.level === lv && p.w === 1 && p.until === day0 + 2 + 7 && p.shown === Math.max(0, p.traits.length - 1)), '이틀 뒤 숙련 지원자 2명 · 띠 폭 1 · 숨은 특성 하나 · 도착 + 7일');
  check(!G.scoutPending('home') && s.scout.pending.length === 0, '도착하면 돌아오는 중이 끝난다');
  check(vets.every((p) => G.prospectInspectCost(p) === Math.max(15, Math.round(0.35 * G.wage({ role: 'unit', cls: p.cls, level: p.level, trait: 'none' }) * 3))), '숙련 뒷조사 = max(15, 0.35 × C 기준값)');
  s.day = day0;
}

// ───── 8. Ls 묶음 · 접수대 단계 ─────
{
  const co = G.ownCompanies()[0], crew = G.members(co).filter((m) => !G.isCaptain(m));
  const old = crew.map((m) => m.level), oldRep = s.rep, oldDay = s.day;
  crew.forEach((m) => { m.level = 30; });
  const ceil = G.trainCeiling();
  check(G.scoutLevel() === Math.max(2, Math.min(G.veteranLevel(), Math.floor(ceil) - 2, G.lateCap('vet'))), `Ls = min(veteranLevel, ⌊천장⌋ − 2) (${G.scoutLevel()}, 천장 ${ceil})`);
  s.rep = 99999; s.day = 300;
  const L2 = G.scoutLevel();
  check(L2 <= Math.floor(ceil) - 2 && L2 >= 2, `후반에도 Ls ≤ 주력 평균 −4 (${L2})`);
  check(G.scoutBase() === G.wage({ role: 'unit', level: L2, trait: 'none' }) * 3, 'V = Ls 주급 × 3');
  crew.forEach((m, i) => { m.level = old[i]; }); s.rep = oldRep; s.day = oldDay;
  const tv = s.facilities.tavern;
  const tab = [0, 1, 2, 3, 4, 5].map((l) => { s.facilities.tavern = l; return [G.scoutHomeCount(), G.scoutHomeWidth(), G.scoutSendCount()]; });
  s.facilities.tavern = tv;
  check(eq(tab, [[5, 2, 2], [5, 2, 2], [6, 2, 2], [6, 2, 3], [7, 1, 3], [7, 1, 4]]), `접수대 단계별 (지원자·띠 폭·스카우트 인원) ${JSON.stringify(tab)}`);
  const desc = V(B, 'FACILITIES.tavern.desc(4)');
  check(/주간 지원자 7명/.test(desc) && /띠 한 칸 좁게/.test(desc) && /숙련병 스카우트 3명/.test(desc), `접수대 설명 (스카우팅 판): ${desc}`);
}

// ───── 9. 저장 왕복 ─────
{
  G.save();
  const raw = B.store['pixel-guild-save-v4'];
  const before = JSON.parse(raw);
  check(G.load() === true, '불러오기');
  check(eq(G.state.scout, before.scout) && G.state.scoutRule === 1, '저장 왕복: s.scout·s.scoutRule 그대로');
  // 불러온 뒤 같은 지원자를 영입하면 불러오기 전과 같은 대원 (씨앗이 지원자에 적혀 있음)
  const p = G.state.scout.list.find((x) => x.src === 'send') || G.state.scout.list[0];
  const preview = JSON.stringify(G.prospectUnit(p, true), (k, v) => (k === 'id' ? undefined : v));
  G.state.nextId -= 1;   // prospectUnit 이 쓴 번호 되돌림
  G.state.gold = 99999;
  const m = G.scoutHire(p.key);
  check(JSON.stringify(m, (k, v) => (k === 'id' ? undefined : v)) === preview, '불러온 뒤 영입한 대원 = 같은 지원자로 만든 대원');
  // 옛 저장(스카우트 없음)은 그대로 열린다
  const Bo = boot({ unit: true, pace: true, scout: true });
  const old = { ...before }; delete old.scout; delete old.scoutRule;
  Bo.store['pixel-guild-save-v4'] = JSON.stringify(old);
  check(Bo.G.load() === true && !Bo.G.state.scout && !Bo.G.state.scoutRule, '옛 저장은 스카우트 없이 그대로 열린다');
  for (let i = 0; i < 10; i++) Bo.G.nextDay();
  check(!Bo.G.state.scout, '옛 저장은 날을 넘겨도 s.scout 가 생기지 않는다');
}

// ───── 10. 주간 갱신과 일지 · 기한 ─────
{
  const B2 = boot({ unit: true, pace: true, scout: true }, 11);
  const G2 = B2.G, s2 = (G2.newGame('battle'), G2.state);
  G2.chooseStarter(V(B2, 'STARTER_CAPTAINS')[0]);
  s2.pendingReports = [];
  s2.gold = 3000;
  G2.scoutRefresh();
  const first = s2.scout.list.map((p) => p.key);
  G2.scoutSend('home');
  let arrived = null;
  while (s2.day < 8) { G2.nextDay(); s2.pendingReports = []; if (!arrived && s2.scout.list.some((p) => p.src === 'send')) arrived = s2.day; }
  check(arrived === 3, `1일에 보낸 스카우트는 3일에 온다 (${arrived})`);
  check(!s2.scout.list.some((p) => first.includes(p.key)), '8일 정산에 지난주 본거지·수소문 지원자는 떠난다');
  check(s2.scout.list.filter((p) => p.src === 'home').length === G2.scoutHomeCount() && s2.scout.refresh === 0 && s2.scout.wk === 1, '2주차 본거지 지원자 · 수소문 횟수 0');
  check(s2.log.some((l) => l.day === 8 && /길드 접수대에 지원자 \d+명이 찾아왔습니다\. 상점에 새 물건이 들어왔습니다/.test(l.text)), '정산 일지가 사실 (지원자 n명)');
  check(!s2.log.some((l) => l.day === 8 && l.text === '길드 접수대에 새 지원자가 찾아왔습니다. 상점에 새 물건이 들어왔습니다.'), '스카우팅 판에는 옛 문구가 없다');
  check(s2.scout.list.filter((p) => p.src === 'send').length === 2, '스카우트 지원자는 정산에 떠나지 않는다');
  check(!G2.scoutSentThisWeek('home') && G2.scoutSend('home'), '새 주에는 다시 보낼 수 있다');
  while (s2.day < 11) { G2.nextDay(); s2.pendingReports = []; }
  check(!s2.scout.list.some((p) => p.src === 'send' && p.until < s2.day) && s2.scout.st.expired === 2, `도착 + 7일이 지나면 떠난다 (expired ${s2.scout.st.expired})`);
  check(s2.log.some((l) => /다른 일자리를 찾아 떠났습니다/.test(l.text)), '떠난 숙련 지원자 일지');
  // 120일 동안 목록 상한
  let maxLen = 0;
  while (s2.day < 120 && !s2.over) { if (s2.day % 7 === 2) { s2.gold = Math.max(s2.gold, 5000); G2.scoutSend('home'); G2.scoutRefresh(); G2.scoutRefresh(); } G2.nextDay(); s2.pendingReports = []; maxLen = Math.max(maxLen, s2.scout.list.length); }
  check(maxLen <= V(B2, 'SCOUT_RULES.listMax'), `목록은 ${V(B2, 'SCOUT_RULES.listMax')}명을 넘지 않는다 (최대 ${maxLen})`);
}

// ───── 11. SCOUT_KNOBS 깊은 합치기 ─────
{
  const Bk = boot({ scout: { on: true, send: { k: 1.3 } } });
  const R = V(Bk, 'SCOUT_RULES');
  check(R.on === true && R.send.k === 1.3 && eq(R.send.n, [2, 3, 4]) && R.send.days === 2 && R.home.n === 5, 'SCOUT_KNOBS 는 깊이 합친다');
}

// ───── 13. 길드 스태프 (P1.5, §5) — 상태·카드·뒷조사·고용·교체·해고·정산·효과·시장 → 사무실. (P2) 효과는 7역 모두 ─────
{
  const LIVE = ['keeper', 'secretary', 'trainer', 'medic', 'clerk', 'informant', 'merchant'];
  const FAC = { keeper: 'dorm', secretary: 'barracks', trainer: 'training', medic: 'infirmary', clerk: 'tavern', informant: 'board', merchant: 'forge' };
  // 상태: 새 스카우팅 판만 s.staff = {}. 끈 판·시험판 조합·(c0) 짝·옛 저장에는 없다
  {
    const Bo = boot({});
    Bo.G.newGame('battle'); Bo.G.chooseStarter(V(Bo, 'STARTER_CAPTAINS')[0]);
    for (let i = 0; i < 15; i++) Bo.G.nextDay();
    const so = Bo.G.state;
    check(so.staff === undefined && Bo.G.staffFx('medic', 'march') === 0 && Bo.G.staffWageTotal() === 0, '끈 판: s.staff 없음 · staffFx 0 · 주급 0');
    check(Bo.G.paydayTotal() === Bo.G.weeklyWageTotal() + Bo.G.weeklyUpkeepTotal() + Bo.G.backPayTotal(), '끈 판 paydayTotal 그대로');
    check(Bo.G.marketFac() === 'tavern' && !/시장/.test(V(Bo, 'FACILITIES.barracks.desc(2)')), '끈 판: 시장은 길드 접수대 · 사무실 설명에 시장 없음');
    const Bp = boot({ unit: true, pace: true });
    Bp.G.newGame('battle');
    check(Bp.G.state.staff === undefined, '시험판 조합(스카우트 끔)에 s.staff 없음');
    const B0 = boot({ unit: true, pace: true, scout: { on: true, staff: { on: false } } });
    B0.G.newGame('battle');
    check(B0.G.state.scoutRule === 1 && B0.G.state.staff === undefined && V(B0, 'SCOUT_RULES.staff.wage[2]') === 550, '(c0) 짝: 스카우팅 판이지만 s.staff 없음 (깊은 합치기로 다른 값 그대로)');
  }
  // 데이터
  const ROLES = V(B, 'STAFF_ROLES'), GR = V(B, 'STAFF_GRADES');
  check(eq(Object.keys(ROLES), ['keeper', 'secretary', 'trainer', 'medic', 'clerk', 'informant', 'merchant']), 'STAFF_ROLES 7역 (v3 키)');
  check(eq(Object.values(ROLES).map((r) => r.fac), ['dorm', 'barracks', 'training', 'infirmary', 'tavern', 'board', 'forge']), '시설마다 한 자리');
  check(eq(Object.values(ROLES).map((r) => r.name), ['관리인', '비서', '사범', '의무관', '접수원', '정보상', '전속상인']), '역할 이름 (v3)');
  check(eq(GR, ['견습', '숙련', '명인']) && eq(V(B, 'SCOUT_RULES.staff.wage'), [50, 200, 550]) && [0, 1, 2].map((g) => G.staffFeeOf(g)).join() === '200,800,2200', '등급·주급 50/200/550·계약금 ×4');
  check(eq(V(B, 'SCOUT_RULES.staff.live'), LIVE), '(P2) 효과 7역 모두');
  const tx = [G.staffText('trainer', 1), G.staffText('trainer', 0, 1), G.staffText('medic', 2), G.staffText('secretary', 0), G.staffText('clerk', 0, 1), G.staffText('clerk', 2)];
  check(eq(tx, ['천장 아래 대원(대장 제외) 훈련 경험치 +20%', '천장 아래 대원(대장 제외) 훈련 경험치 +10~20%', '매일 기본 부상 회복 +0.45일(의무실과 더한 뒤 다른 보정 적용) · 출격 피로 −12% (의무실과 합쳐 최대 50%)',
    '새 얼굴 결속도 −6 → −4 · 창설 결속도 20 → 25 · 스태프 후보 카드·스카우트·수배 지원자 남은 날 +1일', '주간 지원자 +1명 · 숙련부터 본거지 지원자 성장률 띠 한 칸 좁게(최소 두 글자)', '주간 지원자 +2명 · 본거지 지원자 성장률 띠 한 칸 좁게(최소 두 글자) · 숙련병 스카우트 +1명']), `효과 글 ${JSON.stringify(tx)}`);
  check(G.staffText('secretary', 0, 1) === '새 얼굴 결속도 −6 → −4~−2 · 창설 결속도 20 → 25~30 · 스태프 후보 카드·스카우트·수배 지원자 남은 날 +1~2일' && G.staffText('secretary', 2).startsWith('새 얼굴 결속도 −6 → 0 · 창설 결속도 20 → 35'),
    `비서 글: 화면 이름 「결속도」·기준값 (${G.staffText('secretary', 0, 1)})`);

  const Bs = boot({ unit: true, pace: true, scout: true }, 21);
  const Gs = Bs.G;
  Gs.newGame('battle');
  Gs.chooseStarter(V(Bs, 'STARTER_CAPTAINS')[0]);
  const ss = Gs.state;
  ss.pendingReports = [];
  check(eq(ss.staff, {}) && !(ss.scout.staffCards || []).length, '새 스카우팅 판: s.staff = {} · 1주차(랭크 F) 스태프 카드 없음');
  check(Gs.marketFac() === 'barracks', '스카우팅 판: 시장은 사무실');
  // 시장 → 사무실: 2 + ⌊사무실 / 2⌋ (최대 4곳), 접수대 단계와 무관
  {
    const f0 = { ...ss.facilities };
    const tab = [0, 1, 2, 3, 4].map((l) => { ss.facilities.barracks = l; ss.facilities.tavern = 5; return Gs.marketCount(); });
    check(eq(tab, [2, 2, 3, 3, 4]), `시장 곳 수 = 2 + ⌊사무실/2⌋ ${JSON.stringify(tab)}`);
    ss.facilities.barracks = 4;
    noRandom(Bs, () => 0, 'warm');
    Gs.refreshMarket();
    check(ss.market.length === 4, '사무실 4단계 → 시장 4곳');
    check(/외부 용병단 시장 최대 4곳/.test(V(Bs, 'FACILITIES.barracks.desc(4)')) && !/시장/.test(V(Bs, 'FACILITIES.tavern.desc(5)')), '스카우팅 판: 시장 줄은 사무실 설명에만');
    Object.assign(ss.facilities, f0);
  }
  // 카드: 랭크 E+ 본거지 주간 1장, 시설 0단계 역할은 안 나옴, 같은 주 다시 불러도 같은 카드
  const rk = Gs.rankIndex;
  const setRank = (i) => { Gs.rankIndex = () => i; };
  setRank(1);
  ss.facilities.training = 1;
  noRandom(Bs, () => Gs.scoutWeekly(), '주간 목록 (스태프 카드)');
  let cards = ss.scout.staffCards;
  check(cards.length === 1 && cards[0].role === 'trainer' && cards[0].from === 'home' && cards[0].g === 0 && cards[0].known && cards[0].until === Gs.scoutWeekEnd(), `랭크 E: 견습 카드 1장, 열린 자리(훈련장)만 ${JSON.stringify(cards.map((c) => [c.role, c.g, c.until]))}`);
  const snap = JSON.stringify(cards);
  Gs.scoutWeekly();
  check(JSON.stringify(ss.scout.staffCards.map((c) => ({ ...c, key: 0 }))) === JSON.stringify(JSON.parse(snap).map((c) => ({ ...c, key: 0 }))), '같은 주 다시 불러도 같은 카드 1장');
  ss.facilities.training = 0;
  ss.scout.staffCards = [];
  Gs.scoutWeekly();
  check(ss.scout.staffCards.length === 0, '열린 자리가 없으면 카드 없음');
  setRank(0);
  Object.values(FAC).forEach((f) => { ss.facilities[f] = 1; });
  ss.facilities.dorm = 3; ss.facilities.board = 3; ss.facilities.forge = 3;
  Gs.scoutWeekly();
  check(ss.scout.staffCards.length === 0, '랭크 F: 카드 없음');
  // 많이 만들어 본다: 역할은 효과 역할만, 7역 모두 나옴, 띠는 진짜 등급을 품음, 이름이 대원·지원자와 겹치지 않음
  {
    const seen = {}; let bad = 0;
    for (let i = 0; i < 400; i++) {
      const lo = i % 3 === 2 ? 1 : 0, hi = Math.min(2, lo + (i % 2));
      const c = Gs.makeStaffCard(V(Bs, `Stats.mix(55, ${i})`), 'home', 'home', lo, hi);
      seen[c.role] = (seen[c.role] || 0) + 1;
      if (!LIVE.includes(c.role) || c.g < lo || c.g > hi || c.known !== (lo === hi)) bad++;
      const b = Gs.staffBand(c);
      if (!c.known && (b.lo !== lo || b.hi !== hi || b.text !== `${GR[lo]}~${GR[hi]}`)) bad++;
    }
    // (P2) 본거지(왕관령) 특기 접수원 × regionMul 3: 접수원 9 · 나머지 3 → 접수원 약 1/3
    check(bad === 0 && LIVE.every((k) => seen[k] > 20) && seen.clerk > 100 && seen.clerk < 170, `카드 역할 = 7역 · 띠 맞음 · 본거지 특기 접수원 ×3 ${JSON.stringify(seen)} (${bad} 어긋남)`);
  }
  // 빈 자리·높일 자리 ×3: 사범만 명인으로 차 있고 띠가 견습이면 사범 몫은 1/(1 + 3×5 + 9) (P2: 7역, 본거지 특기 접수원 ×3 더)
  {
    ss.staff.trainer = { name: '시험', look: {}, g: 2, wage: 550, origin: 'crownlands', day: 1, from: 'home' };
    let tr = 0;
    for (let i = 0; i < 1000; i++) if (Gs.makeStaffCard(V(Bs, `Stats.mix(56, ${i})`), 'home', 'home', 0, 0).role === 'trainer') tr++;
    check(tr > 20 && tr < 65, `찬 자리(높일 수 없음)는 뽑기 ×1, 나머지 ×3 (사범 ${tr}/1000, 기대 40)`);
    // 화면: 띠 끝이 지금 등급 이하인 카드는 「나아지지 않음」 — 배지 수(staffCardCount)에서 빠진다
    const up = Gs.makeStaffCard(V(Bs, 'Stats.mix(56, 9001)'), 'home', 'home', 0, 0);
    up.role = 'trainer'; up.until = ss.day + 3; ss.scout.staffCards = [up];
    check(!Gs.staffCardUp(up) && Gs.staffCardCount() === 0, '사범 명인 자리에 견습 카드: 나아지지 않음 · 배지 0');
    ss.staff.trainer.g = 0;
    check(!Gs.staffCardUp(up) && Gs.staffCardCount() === 0, '같은 등급(견습 → 견습)도 배지 0');
    up.hi = 1; up.known = false;
    check(Gs.staffCardUp(up) && Gs.staffCardCount() === 1, '띠 끝이 높으면(견습~숙련) 배지 1');
    delete ss.staff.trainer;
    up.hi = 0;
    check(Gs.staffCardUp(up) && Gs.staffCardCount() === 1, '빈 자리면 배지 1');
    ss.scout.staffCards = [];
  }
  // 숙련병 스카우트 카드 35%
  {
    let n = 0;
    setRank(3);
    for (let wk = 0; wk < 400; wk++) { const c = Gs.staffScoutSend({ site: 'home', wk }); if (c) { n++; if (c.g !== 1 || c.until !== ss.day + Gs.scoutKeep()) n = -9999; } }
    check(n > 110 && n < 170, `돌아온 스카우트의 스태프 카드 ≈ 35% (${n}/400, 랭크 C = 숙련)`);
    ss.scout.staffCards = [];
  }
  // 뒷조사·고용·교체·해고 (세계 난수 없음)
  setRank(2);
  ss.gold = 20000;
  const card = (lo, hi, i) => { const c = Gs.makeStaffCard(V(Bs, `Stats.mix(57, ${i})`), 'home', 'home', lo, hi); c.until = ss.day + 3; Gs.staffAddCard(c); return c; };
  {
    let c = card(0, 1, 1);
    check(Gs.staffAsk(c) === 500 && Gs.staffInspectCost(c) === 175 && eq(Gs.staffWageRange(c), { lo: 50, hi: 200 }) && Gs.staffDaysLeft(c) === 4, '견습~숙련: 계약 500 · 뒷조사 175 · 주급 50–200 · 남은 날');
    const g0 = ss.gold;
    noRandom(Bs, () => Gs.staffInspect(c.key), '스태프 뒷조사');
    check(c.known && ss.gold === g0 - 175 && Gs.staffAsk(c) === Gs.staffFeeOf(c.g) && Gs.staffBand(c).text === GR[c.g], '뒷조사: 175 · 정확한 등급·계약금');
    check(Gs.staffInspect(c.key) === undefined && ss.gold === g0 - 175, '두 번 뒷조사하지 않는다');
    const c2 = card(1, 2, 2);
    check(Gs.staffAsk(c2) === 1500 && Gs.staffInspectCost(c2) === 525, '숙련~명인: 계약 1,500 · 뒷조사 525');
    // 시설 0단계면 고용 못 함
    const fac = ROLES[c.role].fac, lv = ss.facilities[fac];
    ss.facilities[fac] = 0;
    check(Gs.scoutHireStaff(c.key) === undefined && Gs.staffFind(c.key), '시설 0단계: 고용 못 함');
    ss.facilities[fac] = lv;
    const gold1 = ss.gold; ss.gold = Gs.staffAsk(c) - 1;
    check(Gs.scoutHireStaff(c.key) === undefined, '금화가 모자라면 고용 못 함');
    ss.gold = gold1;
    const p = noRandom(Bs, () => Gs.scoutHireStaff(c.key), '스태프 고용');
    check(p && ss.staff[c.role] === p && p.g === c.g && p.wage === [50, 200, 550][c.g] && p.name === c.name && ss.gold === gold1 - Gs.staffFeeOf(c.g) && !Gs.staffFind(c.key), '고용: 계약금 · 자리 · 카드 빠짐');
    check(ss.log[0].text.includes(`${ROLES[c.role].name} ${c.name}(${GR[c.g]})`) && ss.log[0].text.includes('고용했습니다'), `고용 일지: ${ss.log[0].text}`);
    // 교체: 같은 역할 카드 (띠 평균 값으로 — 뒷조사 없이)
    let c3 = null;
    for (let i = 10; i < 200 && !c3; i++) { const x = Gs.makeStaffCard(V(Bs, `Stats.mix(58, ${i})`), 'home', 'home', 2, 2); if (x.role === c.role) { x.until = ss.day + 3; Gs.staffAddCard(x); c3 = x; } }
    const gold2 = ss.gold;
    const p3 = Gs.scoutHireStaff(c3.key);
    check(p3 && ss.staff[c.role] === p3 && p3.g === 2 && ss.gold === gold2 - 2200 && ss.log.some((l) => /자리를 내주고 떠났습니다/.test(l.text)) && ss.scout.st.staffSwap === 1, '교체: 옛 사람 떠남 · 명인 2,200');
    // 해고
    check(Gs.staffDismiss(c.role) && !ss.staff[c.role] && /내보냈습니다/.test(ss.log[0].text) && ss.gold === gold2 - 2200, '내보내기: 공짜 · 자리 빔');
    check(Gs.staffDismiss(c.role) === undefined, '빈 자리는 내보낼 수 없다');
    ss.scout.staffCards = [];
  }
  // 효과: 자리 사람 g 로 바로 넣어 본다
  const put = (role, g) => { ss.staff[role] = { name: `${role}${g}`, look: {}, g, wage: [50, 200, 550][g], origin: 'crownlands', day: ss.day, from: 'home' }; };
  {
    // (P2) 관리인·정보상·전속상인도 효과와 시설 줄이 있다 (자세한 값은 14절)
    put('keeper', 2); put('informant', 2); put('merchant', 2);
    check(Gs.staffFx('keeper', 'rest') === 6 && Gs.staffFx('informant', 'slots') === 3 && Gs.staffFx('merchant', 'shelf') === 4, '(P2) 관리인·정보상·전속상인 명인 효과');
    check(Gs.staffSeatLine('dorm').kind === 'on' && Gs.staffSeatLine('forge').kind === 'on' && /한스|merchant2\(merchant2 상단\)/.test(Gs.staffSeatLine('forge').text), `(P2) 7역 모두 시설 줄 (${Gs.staffSeatLine('forge').text})`);
    delete ss.staff.keeper; delete ss.staff.informant; delete ss.staff.merchant;
    // 의무관: 출정 피로 (의무실과 합쳐 상한 0.5)
    ss.facilities.infirmary = 5;
    const m0 = Gs.marchFatigue(5);
    put('medic', 2);
    const m2 = Gs.marchFatigue(5);
    ss.facilities.infirmary = 1; put('medic', 0);
    const m1 = Gs.marchFatigue(5);
    ss.facilities.infirmary = 0;
    const mz = Gs.marchFatigue(5);
    check(m0 === 27 && m2 === 23 && m1 === 40 && mz === 45, `출정 피로 45: 의무실5 ${m0} → +명인 ${m2} (상한 50%) · 의무실1+견습 ${m1} · 의무실 0 ${mz} (자리 닫힘)`);
    check(Gs.staffSeatLine('infirmary').kind === 'closed', '의무실 0단계: 자리 닫힘 줄');
    ss.facilities.infirmary = 1;
    check(Gs.staffSeatLine('infirmary').kind === 'on' && /상주: 의무관/.test(Gs.staffSeatLine('infirmary').text), `상주 줄: ${Gs.staffSeatLine('infirmary').text}`);
    delete ss.staff.medic;
    check(Gs.staffSeatLine('infirmary').kind === 'empty', '빈 자리 줄');
    // 사범: 천장 아래·대장 아닌 대원만
    ss.facilities.training = 3;
    const crew = ss.mercs.find((m) => !Gs.isCaptain(m)), capt = ss.mercs.find((m) => Gs.isCaptain(m));
    const ceil = crew.level + 5;
    const x0 = Gs.trainXpOf(crew, ceil), c0 = Gs.trainXpOf(capt, capt.level + 5), above0 = Gs.trainXpOf(crew, crew.level);
    put('trainer', 1);
    const x1 = Gs.trainXpOf(crew, ceil), c1 = Gs.trainXpOf(capt, capt.level + 5), above1 = Gs.trainXpOf(crew, crew.level);
    check(Math.abs(x1 - x0 * 1.2) <= 1 && c1 === c0 && above1 === above0, `사범 숙련: 천장 아래 ×1.2 (${x0} → ${x1}) · 대장·천장 위 그대로`);
    delete ss.staff.trainer;
    // 비서: 창설 응집력 · 새 얼굴 응집력 · 카드 남은 날
    put('secretary', 1);
    ss.facilities.barracks = 4;
    const co = Gs.createCompany();
    check(co && co.cohesion === 30, `비서 숙련: 창설 응집력 30 (${co && co.cohesion})`);
    co.wins = 1; co.cohesion = 50;
    const spare = ss.mercs.find((m) => !Gs.isCaptain(m) && m.companyId != null && m.status !== 'quest');
    Gs.assign(spare.id, co.id, 'member');
    check(spare.companyId === co.id && co.cohesion === 48, `비서 숙련: 새 얼굴 응집력 −2 (${co.cohesion})`);
    check(Gs.scoutKeep() === 9, '비서 숙련: 카드 남은 날 +2');
    put('secretary', 2);
    Gs.assign(spare.id, null); co.cohesion = 50; Gs.assign(spare.id, co.id, 'member');
    check(co.cohesion === 50, `비서 명인: 새 얼굴 응집력 그대로 (${co.cohesion})`);
    delete ss.staff.secretary;
    Gs.assign(spare.id, null); co.cohesion = 50; Gs.assign(spare.id, co.id, 'member');
    check(co.cohesion === 44, `비서 없음: −6 그대로 (${co.cohesion})`);
    // 접수원
    ss.facilities.tavern = 1;
    const base = [Gs.scoutHomeCount(), Gs.scoutHomeWidth(), Gs.scoutSendCount()];
    const ck = [0, 1, 2].map((g) => { put('clerk', g); return [Gs.scoutHomeCount(), Gs.scoutHomeWidth(), Gs.scoutSendCount()]; });
    ss.facilities.tavern = 5;
    const top = [Gs.scoutHomeCount(), Gs.scoutHomeWidth(), Gs.scoutSendCount()];
    delete ss.staff.clerk;
    check(eq(base, [5, 2, 2]) && eq(ck, [[6, 2, 2], [6, 1, 2], [7, 1, 3]]) && eq(top, [7 + 2, 1, 5]), `접수원 (지원자·띠 폭·스카우트) 없음 ${JSON.stringify(base)} · 견습/숙련/명인 ${JSON.stringify(ck)} · 접수대 5+명인 ${JSON.stringify(top)}`);
  }
  // 의무관 회복: 같은 시드 두 판에서 하루 회복량 비 = (1 + 0.5L + 0.3) / (1 + 0.5L)
  {
    const heal = (withMedic) => {
      const Bh = boot({ unit: true, pace: true, scout: true }, 33);
      Bh.G.newGame('battle'); Bh.G.chooseStarter(V(Bh, 'STARTER_CAPTAINS')[0]);
      const sh = Bh.G.state, m = sh.mercs.find((x) => !Bh.G.isCaptain(x));
      sh.facilities.infirmary = 2;
      if (withMedic) sh.staff.medic = { name: 'x', look: {}, g: 1, wage: 200, origin: 'crownlands', day: 1, from: 'home' };
      m.status = 'injured'; m.injury = 500;
      Bh.G.nextDay();
      return 500 - m.injury;
    };
    const h0 = heal(false), h1 = heal(true);
    check(h0 > 0 && Math.abs(h1 / h0 - 2.3 / 2) < 1e-9, `의무관 숙련 회복: ${h0} → ${h1} (×${(h1 / h0).toFixed(3)}, 기대 1.15)`);
  }
  // 정산: 스태프 먼저 (주급 큰 순서), 못 받으면 빚 없이 떠남
  {
    ss.staff = {};
    put('medic', 2); put('trainer', 1); put('clerk', 0);
    ss.facilities.training = 1; ss.facilities.tavern = 1; ss.facilities.infirmary = 1;
    check(Gs.staffWageTotal() === 800 && Gs.paydayTotal() === Gs.weeklyWageTotal() + Gs.weeklyUpkeepTotal() + Gs.backPayTotal() + 800, 'paydayTotal 에 스태프 주급');
    check(Gs.memberPaydayTotal() === Gs.paydayTotal() - 800, 'memberPaydayTotal = 단원 몫 (유예 안내가 견주는 값)');
    check(eq(Gs.staffSummary(), { n: 3, max: 7, wage: 800 }), `staffSummary ${JSON.stringify(Gs.staffSummary())}`);
    const need = 1000;
    ss.gold = need + 300;
    const paid = noRandom(Bs, () => Gs.staffPayday(need), '스태프 정산');
    check(paid === 250 && ss.gold === need + 50 && !ss.staff.medic && ss.staff.trainer && ss.staff.clerk && ss.scout.st.staffLeft === 1, `금화 − need = 300: 의무관(550) 떠남 · 사범·접수원 지급 (paid ${paid})`);
    check(ss.log.some((l) => /의무관 medic2(이|가) 주급을 받지 못해 떠났습니다/.test(l.text)) && /스태프 주급 250 금화를 지급했습니다/.test(ss.log[0].text), '정산 일지');
    ss.gold = need - 10;
    const paid2 = Gs.staffPayday(need);
    check(paid2 === 0 && ss.gold === need - 10 && eq(ss.staff, {}), '금화 < need: 모두 떠나고 금화 그대로 (빚 없음)');
    // 정산 날 통째로: 스태프가 떠나도 대원 쪽은 그대로 돈다
    put('trainer', 1);
    ss.gold = Gs.paydayTotal() - 100;
    const nm = ss.mercs.length;
    Gs.weeklyPayday();
    check(!ss.staff.trainer && ss.mercs.length === nm && ss.gold >= 0, `정산 날: 스태프만 떠나고 대원은 다 받음 (금화 ${ss.gold})`);
    put('trainer', 1);
    ss.gold = 99999;
    const g3 = ss.gold, tot = Gs.paydayTotal();
    Gs.weeklyPayday();
    check(ss.staff.trainer && ss.gold === g3 - tot, `넉넉한 정산: 대원 + 스태프 = paydayTotal (${tot})`);
  }
  // 저장 왕복 · 옛 저장
  {
    const c = card(0, 1, 9);
    Gs.save();
    const raw = JSON.parse(Bs.store['pixel-guild-save-v4']);
    check(Gs.load() === true && eq(Gs.state.staff, raw.staff) && eq(Gs.state.scout.staffCards, raw.scout.staffCards) && Gs.staffFind(c.key), '저장 왕복: s.staff · 스태프 카드');
    const Bo = boot({ unit: true, pace: true, scout: true });
    const old = { ...raw }; delete old.staff; delete old.scout.staffCards; delete old.scout.sid;
    Bo.store['pixel-guild-save-v4'] = JSON.stringify(old);
    check(Bo.G.load() === true && Bo.G.state.scoutRule === 1 && !Bo.G.state.staff, 'P1 스카우팅 저장(스태프 없음)은 그대로 열린다');
    for (let i = 0; i < 15; i++) { Bo.G.nextDay(); Bo.G.state.pendingReports = []; }
    check(!Bo.G.state.staff && !Bo.G.state.scout.staffCards, 'P1 저장은 날을 넘겨도 스태프가 생기지 않는다');
  }
  Gs.rankIndex = rk;
  // 120일 판: 스태프 카드가 나오고(랭크 E+), 고용·정산이 돌고, 세계 난수 수는 카드·고용·정산에 쓰이지 않는다 (위 noRandom) — 상한 listMax
  {
    const B5 = boot({ unit: true, pace: true, scout: true }, 41);
    const G5 = B5.G, s5 = (G5.newGame('battle'), G5.state);
    G5.chooseStarter(V(B5, 'STARTER_CAPTAINS')[0]);
    s5.pendingReports = [];
    Object.keys(s5.facilities).forEach((k) => { s5.facilities[k] = 2; });
    let seenCards = 0, maxCards = 0, hired = 0;
    while (s5.day < 120 && !s5.over) {
      s5.rep = Math.max(s5.rep, 300);
      if (s5.day % 7 === 3) { s5.gold = Math.max(s5.gold, 8000); G5.scoutSend('home'); }
      const cs = s5.scout.staffCards || [];
      seenCards = Math.max(seenCards, s5.scout.sid || 0); maxCards = Math.max(maxCards, cs.length);
      if (cs.length && s5.gold > 3000) { const c = cs[0]; if (G5.scoutHireStaff(c.key)) hired++; }
      G5.nextDay(); s5.pendingReports = [];
    }
    check(seenCards >= 10 && hired >= 3 && maxCards <= V(B5, 'SCOUT_RULES.staff.listMax'), `120일: 카드 ${seenCards}장 · 고용 ${hired} · 최대 ${maxCards}장`);
    check(s5.log.some((l) => /스태프 주급 \d+ 금화를 지급했습니다/.test(l.text)), '120일: 스태프 정산 일지');
    check(Object.keys(s5.staff).every((k) => LIVE.includes(k)), '고용한 역할은 효과 역할뿐');
  }
}

// ───── 14. (P2 엔진 A) K1 랭크 · K2 지부 거점 · K3 세력 문 · 대륙 수배 · 경쟁 · 관리인·정보상·전속상인 · 고리 (§5.2·§7.1–7.4·§7.7) ─────
{
  const B7 = boot({ unit: true, pace: true, scout: true }, 77);
  const G7 = B7.G;
  G7.newGame('battle');
  G7.chooseStarter(V(B7, 'STARTER_CAPTAINS')[0]);
  const s7 = G7.state;
  s7.pendingReports = [];
  const RG = V(B7, 'SCOUT_RULES.region'), REGS = V(B7, 'SCOUT_REGIONS'), PROV = V(B7, 'PROVINCES'), PK = V(B7, 'PROVINCE_KEYS');
  // 지역 표: 12곳 · 직업 키 · 스태프 특기 7역 모두 · 날 = 2 + max(0, 지역 최저 등급 − 1)
  {
    const minTier = (r) => Math.min(...PK.filter((p) => PROV[p].region === r).map((p) => PROV[p].tier));
    const cls = Object.keys(V(B7, 'CLASSES'));
    check(eq(Object.keys(RG).sort(), REGS.slice().sort()) && REGS.length === 12 && REGS.every((r) => V(B7, `!!WORLD.regions[${JSON.stringify(r)}]`)), 'K2 지역 표 12곳 = 세계 지역');
    check(REGS.every((r) => !RG[r].cls || RG[r].cls.every((c) => cls.includes(c))), 'K2 지역 직업 키');
    check(eq([...new Set(REGS.map((r) => RG[r].staff))].sort(), ['clerk', 'informant', 'keeper', 'medic', 'merchant', 'secretary', 'trainer']), 'K2 스태프 특기: 7역 모두 한 곳 이상');
    const bad = REGS.filter((r) => r !== 'crownlands' && RG[r].days !== 2 + Math.max(0, minTier(r) - 1));
    check(!bad.length, `K2 날 = 2 + max(0, 최저 등급 − 1) ${bad.join()}`);
    check(eq(REGS.filter((r) => RG[r].cls && RG[r].cls.length === 2).length, 10) && eq(RG.spine.cls, ['warrior']), 'K2 직업 2개 (용의 등뼈만 전사 하나, 왕관령은 5직업)');
  }
  const rk = G7.rankIndex;
  const setRank = (i) => { G7.rankIndex = () => i; };
  // K1: rankHi = 지금까지 가장 높은 랭크 (scoutDaily 가 적음), 표
  {
    setRank(3);
    G7.nextDay(); s7.pendingReports = [];
    check(s7.scout.rankHi === 3 && G7.scoutRankHi() === 3, 'K1 rankHi 를 적는다');
    setRank(1);
    G7.nextDay(); s7.pendingReports = [];
    check(s7.scout.rankHi === 3 && G7.scoutRankHi() === 3 && G7.scoutSiteCap() === 2, 'K1 랭크가 내려가도 rankHi 그대로 (거점 2곳)');
    const caps = [0, 1, 2, 3, 4, 5, 6].map((i) => { s7.scout.rankHi = i; setRank(i); return [G7.scoutSiteCap(), G7.scoutHomeShown(), G7.scoutHuntOpen(), G7.scoutRankRow('poach')]; });
    check(eq(caps.map((c) => c[0]), [1, 1, 2, 2, 3, 3, 4]) && eq(caps.map((c) => c[1]), [1, 1, 1, 2, 2, 2, 2]) && eq(caps.map((c) => c[2]), [false, false, false, false, true, true, true])
      && eq(caps.map((c) => c[3]), [1, 1, 1, 1, 0.9, 0.8, 0.7]), `K1 표 (거점 수·보이는 특성·대륙 수배·경쟁 배율) ${JSON.stringify(caps)}`);
    s7.scout.rankHi = 3; setRank(3);
    noRandom(B7, () => G7.scoutWeekly(), '주간 목록 (랭크 C)');
    const home = s7.scout.list.filter((p) => p.src === 'home');
    check(home.every((p) => p.shown === Math.min(2, p.traits.length)), 'K1 랭크 C: 본거지 지원자 보이는 특성 +1');
    check(G7.scoutRankLine().startsWith('길드 등급 C · 거점 2곳 · 스태프 숙련 등급까지'), `K1 머리 줄: ${G7.scoutRankLine()}`);
    check(eq(G7.scoutLockedLines(), ['대륙 수배 — 길드 등급 B부터', '명인 스태프 — 대륙 수배(길드 등급 B)부터', '거점 3곳 — 길드 등급 B부터']), `K1 잠긴 줄 ${JSON.stringify(G7.scoutLockedLines())}`);
  }
  // K2: 지부가 있는 지역이 거점 (본거지 지역 지부는 본거지에 묶임). 날·값·직업 2개·같은 지역 지부 2곳 +1
  const provIn = (r) => PK.filter((p) => PROV[p].region === r && p !== V(B7, 'homeProvince()'));
  const sv = provIn('silverwood'), sp = provIn('spine'), cw = provIn('crownlands');
  s7.branches = {};
  s7.branches[sv[0]] = true; s7.branches[sp[0]] = true; s7.branches[cw[0]] = true;
  {
    check(eq(G7.scoutSites(), ['home', 'silverwood', 'spine']), `K2 거점 = 본거지 + 지부 지역 ${JSON.stringify(G7.scoutSites())}`);
    const I1 = G7.scoutSiteInfo('silverwood'), I2 = G7.scoutSiteInfo('spine'), Ih = G7.scoutSiteInfo('home');
    check(I1.days === 2 && I1.feeMul === 1 && eq(I1.cls, ['archer', 'mage']) && I1.staffRole === 'medic' && I1.branches === 1, `K2 은빛 숲 ${JSON.stringify(I1)}`);
    check(I2.days === 4 && Math.abs(I2.feeMul - 1.2) < 1e-9 && G7.scoutSendCost('spine') === Math.round(V(B7, 'SCOUT_RULES.send.k') * G7.scoutBase() * 1.2) && G7.scoutSendCost('home') === Math.round(V(B7, 'SCOUT_RULES.send.k') * G7.scoutBase()), `K2 용의 등뼈: 4일 · 값 ×1.2 (${G7.scoutSendCost('spine')})`);
    check(Ih.days === 2 && Ih.feeMul === 1 && Ih.staffRole === 'clerk' && Ih.branches === 1 && Ih.extra === (Ih.door === 'perk' ? 1 : 0), `K2 본거지 (왕관령 지부는 본거지에 묶임) ${JSON.stringify(Ih)}`);
    const n1 = G7.scoutSendCount('silverwood');
    s7.branches[sv[1]] = true;
    check(G7.scoutSendCount('silverwood') === n1 + 1 && /지부 2곳 \+1명/.test(G7.scoutSiteLine('silverwood')), `K2 같은 지역 지부 2곳 +1명 (${n1} → ${G7.scoutSendCount('silverwood')}) · ${G7.scoutSiteLine('silverwood')}`);
    delete s7.branches[sv[1]];
    check(/^궁수·마법사 · 의무관 잦음 · 2일$/.test(G7.scoutSiteLine('silverwood')), `K2 거점 줄: ${G7.scoutSiteLine('silverwood')}`);
  }
  // K3: 거점 주인 평판 — 45+ 덤 +1명, 0 미만·적대 멈춤 (본거지는 멈추지 않음)
  const svOwner = G7.owner(sv[0]);
  {
    const st0 = s7.factions[svOwner] ? s7.factions[svOwner].standing : null;
    if (st0 != null) {
      s7.factions[svOwner].standing = 50;
      const I = G7.scoutSiteInfo('silverwood');
      check(I.door === 'perk' && I.extra === 1 && G7.scoutSendCount('silverwood') === G7.scoutSendCount('home') - G7.scoutSiteInfo('home').extra + 1 && / \+1명/.test(G7.scoutSiteLine('silverwood')), `K3 우호 45+: 거점 +1명 (${G7.scoutSiteLine('silverwood')})`);
      s7.factions[svOwner].standing = -5;
      check(G7.scoutSiteInfo('silverwood').door === 'stop' && /^닫힘: /.test(G7.scoutSiteLine('silverwood')) && /닫힘/.test(G7.scoutSendBlock('silverwood')), `K3 평판 0 미만: 닫힘 (${G7.scoutSiteLine('silverwood')})`);
      s7.gold = 99999;
      check(G7.scoutSend('silverwood') === undefined && !G7.scoutPending('silverwood'), 'K3 멈춘 거점으로 보낼 수 없다');
      s7.factions[svOwner].standing = st0;
    } else check(false, `은빛 숲 지부 주인 ${svOwner} 평판 칸 없음`);
    const ho = G7.owner(V(B7, 'homeProvince()'));
    const h0 = s7.factions[ho].standing;
    s7.factions[ho].standing = -80;
    check(G7.scoutSiteInfo('home').door === 'normal' && G7.scoutSendBlock('home') === '', 'K3 본거지는 주인이 적대여도 멈추지 않는다');
    s7.factions[ho].standing = 50;
    check(G7.scoutSiteInfo('home').extra === 1, 'K3 본거지 주인 우호 45+ 도 +1명');
    s7.factions[ho].standing = h0;
  }
  // K1 거점 수 상한 + K2 도착 (세계 난수 없음) + 경쟁
  {
    s7.gold = 99999;
    s7.scout.sent = {}; s7.scout.pending = [];
    s7.scout.rankHi = 1; setRank(1);
    const j0 = noRandom(B7, () => G7.scoutSend('home'), '본거지 보내기');
    check(j0 && G7.scoutSend('silverwood') === undefined && /거점 1곳/.test(G7.scoutSendBlock('silverwood')), 'K1 랭크 E: 한 주 거점 1곳');
    s7.scout.rankHi = 2; setRank(2);
    const j1 = noRandom(B7, () => G7.scoutSend('silverwood'), '지부 보내기');
    check(j1 && j1.at === s7.day + 2 && j1.n === G7.scoutSendCount('silverwood') && G7.scoutSend('spine') === undefined, `K1 랭크 D: 거점 2곳 (은빛 숲 ${j1 && j1.n}명, 용의 등뼈 막힘)`);
    s7.day = j1.at; noRandom(B7, () => G7.scoutDaily(), '지부 도착');
    const got = s7.scout.list.filter((p) => p.src === 'send' && p.site === 'silverwood');
    check(got.length === j1.n && got.every((p) => ['archer', 'mage'].includes(p.cls) && p.level === j1.lv && p.origin === 'silverwood'), `K2 지부 지원자: 궁수·마법사만 · Ls · 출신 ${JSON.stringify(got.map((p) => [p.cls, p.level, p.origin]))}`);
    check(s7.log.slice(0, 5).some((l) => /숙련병 스카우트가 돌아왔습니다 \(은빛 숲\)/.test(l.text)), 'K2 도착 일지에 지역');
  }
  // 경쟁: 많이 굴려 확률 ≈ (base + perGrade × g) × 랭크 배율, 이름은 시장, 기한 도착 + 3, 웃돈 ×1.25, 기한이 지나면 데려감
  {
    const Rv = V(B7, 'SCOUT_RULES.rival');
    s7.scout.rankHi = 5; setRank(5);
    let n = 0, exp = 0, badName = 0;
    const names = new Set((s7.market || []).map((c) => c.name));
    for (let i = 0; i < 2000; i++) {
      const p = G7.makeProspect(V(B7, `Stats.mix(91, ${i})`), 'send', 'home', null, 20, 1, 99);
      p.until = s7.day + 7;
      exp += (Rv.base + Rv.perGrade * G7.gvIndex(p.gv)) * 0.8;
      if (G7.scoutRivalRoll(p, null)) { n++; if (!(names.size ? names.has(p.rival.name) : p.rival.name === '다른 길드') || p.rival.until !== s7.day + 3 || p.until !== s7.day + 3) badName++; }
    }
    check(Math.abs(n - exp) < 4 * Math.sqrt(exp) && !badName, `경쟁 확률 (랭크 A ×0.8): ${n} / 기대 ${exp.toFixed(0)} · 이름·기한 (${badName} 어긋남)`);
    const p = G7.makeProspect(V(B7, 'Stats.mix(92, 1)'), 'send', 'home', null, 20, 1, 99);
    const a0 = G7.prospectAsk(p);
    p.rival = { name: '시험 용병단', until: s7.day }; p.until = s7.day;
    check(Math.abs(G7.prospectAsk(p) - a0 * 1.25) <= 1, `경쟁 웃돈 ×1.25 (${a0} → ${G7.prospectAsk(p)})`);
    s7.scout.list.push(p);
    const pc = s7.scout.st.poached;
    s7.day++; G7.scoutDaily();
    check(s7.scout.st.poached === pc + 1 && !G7.scoutFind(p.key) && s7.log.some((l) => /시험 용병단이 .*데려갔습니다/.test(l.text)), '경쟁 기한이 지나면 데려감 (일지·poached)');
  }
  // 대륙 수배: 랭크 B 부터, 주 1번, 3V, 사흘 뒤 4명, 다 공개(한 글자 띠), best-of-2, 스태프 카드 1장 (B 숙련~명인 · A 명인, 다 공개)
  {
    s7.scout.rankHi = 3; setRank(3);
    s7.scout.hunt = -1;
    check(G7.scoutHunt() === undefined && /길드 등급 B부터/.test(G7.scoutHuntBlock()), '대륙 수배: 랭크 C 에서는 막힘');
    s7.scout.rankHi = 4; setRank(4);
    s7.gold = 99999;
    const g0 = s7.gold, fee = G7.scoutHuntCost();
    check(fee === Math.round(3 * G7.scoutBase()), `대륙 수배 값 3V (${fee})`);
    const job = noRandom(B7, () => G7.scoutHunt(), '대륙 수배');
    check(job && job.n === 4 && job.at === s7.day + 3 && s7.gold === g0 - fee && G7.scoutHunt() === undefined, '대륙 수배: 4명 · 사흘 뒤 · 주 1번');
    s7.scout.staffCards = [];
    s7.facilities.dorm = s7.facilities.dorm || 1;
    Object.keys(s7.facilities).forEach((k) => { if (!s7.facilities[k]) s7.facilities[k] = 1; });
    s7.day = job.at;
    noRandom(B7, () => G7.scoutDaily(), '대륙 수배 도착');
    const got = s7.scout.list.filter((p) => p.src === 'hunt');
    check(got.length === 4 && got.every((p) => p.known && p.shown === p.traits.length && G7.prospectBand(p).lo === G7.prospectBand(p).hi && p.level === job.lv && REGS.includes(p.origin)), `대륙 수배 지원자: 다 공개 · 한 글자 · 출신 ${JSON.stringify(got.map((p) => [G7.prospectBand(p).text, p.origin]))}`);
    const hc = (s7.scout.staffCards || []).filter((c) => c.from === 'hunt');
    check(hc.length === 1 && hc[0].known && hc[0].lo === 1 && hc[0].hi === 2 && hc[0].g >= 1, `대륙 수배 스태프 카드 1장 (랭크 B 숙련~명인, 다 공개) ${JSON.stringify(hc.map((c) => [c.role, c.g, c.lo, c.hi]))}`);
    // best-of-2: 평균 등급이 오른다
    let g1 = 0, g2 = 0;
    for (let i = 0; i < 600; i++) {
      g1 += G7.gvIndex(G7.makeProspect(V(B7, `Stats.mix(93, ${i})`), 'send', 'home', null, 20, 0, 99).gv);
      g2 += G7.gvIndex(G7.makeProspect(V(B7, `Stats.mix(93, ${i})`), 'hunt', 'hunt', null, 20, 0, 99, 2).gv);
    }
    check(g2 > g1 * 1.08, `best-of-2: 평균 등급 ${(g1 / 600).toFixed(2)} → ${(g2 / 600).toFixed(2)}`);
    s7.scout.rankHi = 5; setRank(5);
    s7.scout.staffCards = [];
    const c5 = G7.staffScoutHunt({ site: 'hunt', wk: 99 });
    check(c5 && c5.g === 2 && c5.known, '대륙 수배 스태프 카드 랭크 A: 명인');
    s7.scout.staffCards = [];
  }
  // 지부가 닫히면 그 거점의 돌아오는 스카우트·지원자·스태프 카드를 지운다 (일지)
  {
    s7.scout.sent = {}; s7.scout.rankHi = 6; setRank(6);
    const j = G7.scoutSend('spine');
    s7.scout.list.push({ ...s7.scout.list[0], key: 'pX', src: 'send', site: 'spine', until: s7.day + 5, rival: null });
    check(j && G7.scoutPending('spine'), '용의 등뼈로 보냄');
    delete s7.branches[sp[0]];
    noRandom(B7, () => G7.scoutDaily(), '닫힌 거점');
    check(!G7.scoutPending('spine') && !G7.scoutFind('pX') && !G7.scoutSites().includes('spine') && s7.log.some((l) => /용의 등뼈 지부가 닫혀/.test(l.text)), '지부가 닫히면 거점의 스카우트·지원자를 잃는다');
  }
  // 스태프 카드: 거점 특기 역할 × regionMul (은빛 숲 = 의무관)
  {
    Object.keys(s7.facilities).forEach((k) => { s7.facilities[k] = 2; });
    s7.staff = {};
    const cnt = (site) => { let n = 0; for (let i = 0; i < 1400; i++) if (G7.makeStaffCard(V(B7, `Stats.mix(94, ${i})`), 'send', site, 0, 1).role === 'medic') n++; return n; };
    const a = cnt('silverwood'), b = cnt('hunt');
    check(a > 390 && a < 545 && b > 130 && b < 280, `거점 특기 ×3: 은빛 숲 의무관 ${a}/1400 (기대 467 = 9/27) · 대륙 수배 ${b}/1400 (기대 200)`);
  }
  // 엔진 B 고리: scoutSpecials(src, site, wk, job) · 영웅 문 배율 · 정보상
  {
    const calls = [];
    G7.scoutSpecials = (src, site, wk) => calls.push([src, site, wk]);
    s7.scout.sent = {}; s7.scout.hunt = -1; s7.scout.pending = [];
    G7.scoutWeekly();
    const j = G7.scoutSend('silverwood'), h = G7.scoutHunt();
    s7.day = Math.max(j.at, h.at); G7.scoutDaily();
    delete G7.scoutSpecials;
    const wk = G7.scoutWeek();
    check(calls.length === 3 && calls.some((c) => c[0] === 'home' && c[1] === 'home') && calls.some((c) => c[0] === 'send' && c[1] === 'silverwood') && calls.some((c) => c[0] === 'hunt' && c[1] === 'hunt'), `고리 scoutSpecials ${JSON.stringify(calls)}`);
    const f = 'elves', st0 = s7.factions[f].standing;
    s7.factions[f].standing = 10;
    const m10 = G7.scoutHeroDoorMul(f, 'silverwood');
    s7.factions[f].standing = 60;
    const m60 = G7.scoutHeroDoorMul(f, 'silverwood');
    s7.factions[f].standing = -90;
    const mh = G7.scoutHeroDoorMul(f, 'silverwood'), mo = G7.scoutHeroDoorMul(f, 'home');
    s7.factions[f].standing = st0;
    check(m10 === 1 && m60 === 1.5 && mh === 0 && mo === 1 && G7.scoutHeroDoorMul(null, 'home') === 1, `영웅 문 배율: 보통 ${m10} · 우호 45+ ${m60} · 적대 homeland ${mh} · 다른 거점 ${mo}`);
    s7.staff = {};
    const i0 = G7.scoutInformantMul();
    s7.staff.informant = { name: 'x', look: {}, g: 0, wage: 50, origin: null, day: 1, from: 'home' };
    const i1 = G7.scoutInformantMul();
    s7.staff.informant.g = 1;
    const i2 = G7.scoutInformantMul();
    s7.staff = {};
    check(i0 === 1 && i1 === 1 && i2 === 1.25, `정보상 영웅 소문 배율 없음/견습/숙련 ${i0}/${i1}/${i2}`);
  }
  // 관리인 · 정보상 · 전속상인 (P2)
  const put = (role, g) => { s7.staff[role] = { name: `${role}${g}`, look: {}, g, wage: [50, 200, 550][g], origin: 'crownlands', day: s7.day, from: 'home' }; };
  {
    // 관리인: 같은 시드 두 판의 하루 — 집 피로 회복 +4 (숙련), 다친 단원도, 「7일 넘게 쉬어도 사기 −2」 없음
    const day = (g) => {
      const Bk = boot({ unit: true, pace: true, scout: true }, 35);
      Bk.G.newGame('battle'); Bk.G.chooseStarter(V(Bk, 'STARTER_CAPTAINS')[0]);
      const sk = Bk.G.state, ms = sk.mercs.filter((x) => !Bk.G.isCaptain(x));
      sk.facilities.dorm = 1;
      if (g != null) sk.staff.keeper = { name: 'x', look: {}, g, wage: 200, origin: 'crownlands', day: 1, from: 'home' };
      ms[0].fatigue = 90; ms[1].status = 'injured'; ms[1].injury = 50; ms[1].fatigue = 90;
      ms[2].fatigue = 0; ms[2].morale = 60; ms[2].lastQuest = -20; ms[2].status = 'idle';
      Bk.G.nextDay();
      return [90 - ms[0].fatigue, 90 - ms[1].fatigue, ms[2].morale];
    };
    const k0 = day(null), k1 = day(1), k0b = day(0);
    check(k1[0] - k0[0] === 4 && k1[1] - k0[1] === 4 && k0b[0] - k0[0] === 2, `관리인 집 피로 회복 (없음/견습/숙련): ${k0[0]}/${k0b[0]}/${k1[0]} · 다친 단원 ${k0[1]}/${k1[1]}`);
    check(k0[2] === 58 && k0b[2] === 58 && k1[2] === 60, `관리인 숙련부터 오래 쉬어도 사기 그대로 (없음 ${k0[2]} · 견습 ${k0b[2]} · 숙련 ${k1[2]})`);
    // 정산 사기: 주급을 다 받은 날 집 단원 +2 (숙련), 출격 중은 그대로
    s7.staff = {};
    s7.facilities.dorm = 2;
    put('keeper', 1);
    const ms = s7.mercs.filter((m) => !G7.isCaptain(m));
    ms.forEach((m) => { m.morale = 50; });
    const away = ms[0]; away.status = 'quest';
    s7.gold = 999999;
    G7.weeklyPayday();
    check(ms.slice(1).every((m) => m.morale === 55) && away.morale === 53, `관리인 숙련 정산 사기: 집 +3 +2 = ${ms[1].morale} · 출격 중 +3 = ${away.morale}`);
    away.status = 'idle';
    ms.forEach((m) => { m.morale = 50; });
    s7.gold = 10;
    G7.weeklyPayday();
    check(!ms.some((m) => m.morale > 50), '주급을 다 못 받은 정산 날에는 관리인 사기 없음');
    s7.gold = 99999;
    delete s7.staff.keeper;
    s7.staff = {};
    // 정보상: 일반 의뢰 자리 +1/+2/+3 (보수 곱 그대로)
    const normal = () => s7.contracts.filter((c) => !c.story && !c.boss && !c.campaign && !c.sponsored && c.tbHero == null && !c.tbRecruit).length;
    s7.facilities.board = 2;
    s7.contracts = []; G7.fillContracts(true);
    const n0 = normal();
    s7.contracts = []; put('informant', 2); G7.fillContracts(true);
    const n3 = normal();
    s7.facilities.board = 0;
    s7.contracts = []; G7.fillContracts(true);
    const nz = normal();
    s7.facilities.board = 2;
    delete s7.staff.informant;
    check(n3 === n0 + 3 && nz === n0 - 2 * G7.facT().board.slots, `정보상 명인 의뢰 자리 ${n0} → ${n3} · 게시판 0단계면 자리 닫힘 (${nz})`);
    // 전속상인: 진열 +2/+3/+4, 명인 상점 최대 등급 +1 (상한 5) — shopMaxTier(의뢰 전리품 등급)는 그대로
    s7.facilities.forge = 1;
    const t0 = G7.shopMaxTier();
    G7.refreshShop(); const c0 = s7.shop.length;
    put('merchant', 1); G7.refreshShop(); const c1 = s7.shop.length;
    put('merchant', 2); G7.refreshShop(); const c2 = s7.shop.length, top2 = Math.max(...s7.shop.map((x) => x.tier));
    check(c1 === c0 + 3 && c2 === c0 + 4, `전속상인 진열 ${c0} → 숙련 ${c1} · 명인 ${c2}`);
    check(G7.shopMaxTier() === t0 && G7.shopTierShown() === Math.min(5, t0 + 1) && top2 <= Math.min(5, t0 + 1), `전속상인 명인: 상점 등급 ${t0} → ${G7.shopTierShown()} · shopMaxTier(전리품) 그대로 ${G7.shopMaxTier()}`);
    s7.staff = {};
    check(G7.shopTierShown() === t0, '전속상인이 없으면 상점 등급 = shopMaxTier');
  }
  // 저장 왕복 (rankHi · hunt · 지부 거점 pending · 경쟁)
  {
    s7.scout.sent = {}; s7.scout.hunt = -1; s7.scout.pending = []; s7.gold = 99999;
    G7.scoutSend('silverwood'); G7.scoutHunt();
    s7.scout.list[0].rival = { name: '시험 용병단', until: s7.day + 2 };
    G7.save();
    const raw = JSON.parse(B7.store['pixel-guild-save-v4']);
    check(G7.load() === true && eq(G7.state.scout, raw.scout) && G7.state.scout.rankHi === raw.scout.rankHi && G7.scoutPending('silverwood') && G7.scoutPending('hunt') && G7.state.scout.list[0].rival, '저장 왕복: rankHi · hunt · 지부 거점 · 경쟁');
  }
  G7.rankIndex = rk;
}

// ───── 15. (P2 엔진 B) 영웅 스카우트 등장 · 소문 대장 넷 · 대장 영입 시험 (§6.2·§6.4.2·§6.5 — 옛 영입 이야기 §6.4.1 은 mode 'story') ─────
{
  // 확률·보장 표 검사는 손잡이 짝을 측정 전 값(hero.home 0.15 · pityWk 3 · capScout home 0.15 · send 0.5 · hunt 0.6 · pityWk 2)으로 고정해 식만 본다 — 기본값은 아래 한 줄에서 (P2 측정 12-08)
  {
    const R0 = V(boot({ scout: true }), 'SCOUT_RULES');
    check(R0.hero.home === 0.35 && R0.hero.pityWk === 2 && R0.capScout.pityWk === 2 && R0.capScout.home === 0.2 && R0.capScout.send === 0.8 && R0.capScout.hunt === 0.8 && R0.send.k === 1.3 && R0.staff.botCap === 5,
      `P2 측정 손잡이 기본값 (hero.home 0.35 · pityWk 2 · capScout home 0.2 · send 0.8 · hunt 0.8 · pityWk 2 · send.k 1.3 · staff.botCap 5) ${JSON.stringify([R0.hero.home, R0.hero.pityWk, R0.capScout, R0.send.k, R0.staff.botCap])}`);
  }
  const B8 = boot({ unit: true, pace: true, scout: { on: true, hero: { home: 0.15, pityWk: 3 }, capScout: { home: 0.15, send: 0.5, hunt: 0.6, pityWk: 2 } } }, 88);
  const G8 = B8.G;
  G8.newGame('battle');
  G8.chooseStarter(V(B8, 'STARTER_CAPTAINS')[0]);
  const s8 = G8.state;
  s8.pendingReports = [];
  const HK = Object.keys(V(B8, 'HEROES')), CK = Object.keys(V(B8, 'CAPTAINS'));
  const rk = G8.rankIndex;
  G8.rankIndex = () => 1;
  // 자격: checkHeroes 는 hs.eligible 만 적고 s.recruits 에 넣지 않는다
  s8.heroPool = ['kai', 'torbi', 'oswin'];
  s8.heroAt = { kai: 1, torbi: 1, oswin: 2 };
  noRandom(B8, () => G8.checkHeroes(), 'checkHeroes (스카우팅 판)');
  check(s8.heroes.kai.eligible === s8.day && s8.heroes.torbi.eligible === s8.day && s8.heroes.oswin.eligible == null, `영웅 자격 날만 적는다 (kai ${s8.heroes.kai.eligible}, oswin ${s8.heroes.oswin.eligible})`);
  check(!s8.recruits.some((m) => m.hero) && !s8.heroes.kai.appeared, '자격만으로는 특별 용병 칸에 오지 않는다');
  // 확률 표 (§6.2): 본거지 목록 0.15 · 연고가 아닌 거점 0.2 · 연고 거점 0.5 · 대륙 수배 0.6 · 우호 45+ ×1.5 · 정보상 숙련 ×1.25 · 상한 0.8 · 적대 homeland 0
  {
    const el = s8.factions.elves, e0 = el.standing;
    el.standing = 10;
    const P = (src, site) => +G8.heroScoutP('kai', src, site).toFixed(4);
    const base = [P('home', 'home'), P('send', 'spine'), P('send', 'silverwood'), P('send', 'elderwood'), P('hunt', 'hunt')];
    check(eq(base, [0.15, 0.2, 0.5, 0.5, 0.6]), `영웅 확률 표 ${JSON.stringify(base)}`);
    check(eq(G8.heroFavRegions('kai'), ['silverwood', 'elderwood']) && eq(G8.heroFavRegions('lyra'), ['crownlands', 'duchies', 'frostmarch']) && eq(G8.heroFavRegions('ivan'), ['spine']), '연고 지역 = 1장 지방 지역 ∪ homeland');
    el.standing = 50;
    const perk = [P('home', 'home'), P('send', 'silverwood'), P('hunt', 'hunt')];
    check(eq(perk, [0.225, 0.75, 0.8]), `우호 45+ ×1.5 · 상한 0.8 ${JSON.stringify(perk)}`);
    s8.staff.informant = { name: '시험', g: 1, wage: 200, look: {}, origin: 'crownlands', day: s8.day, from: 'home' };
    const fb = s8.facilities.board; s8.facilities.board = Math.max(1, fb);
    const inf = [P('home', 'home'), P('send', 'spine'), P('send', 'silverwood')];
    check(eq(inf, [0.2813, 0.375, 0.8]), `정보상 숙련 ×1.25 (곱해도 상한 0.8) ${JSON.stringify(inf)}`);
    delete s8.staff.informant; s8.facilities.board = fb;
    el.standing = -80;
    const hostile = [P('send', 'silverwood'), P('send', 'spine'), P('hunt', 'hunt')];
    check(hostile[0] === 0 && hostile[1] === 0.2 && hostile[2] === 0.6, `연고 세력 적대: homeland 거점만 0 ${JSON.stringify(hostile)}`);
    el.standing = e0;
  }
  // 보장: 자격 뒤 세 번째 주간 목록 맨 위 — 굴림을 다 빗나가게 해 본다
  {
    const P0 = G8.heroScoutP;
    G8.heroScoutP = () => 0;
    const el = s8.heroes.kai.eligible, seen = [];
    for (let i = 0; i < 3; i++) {
      s8.day = 7 * (G8.scoutWeek() + 1) + 1;
      noRandom(B8, () => G8.scoutWeekly(), `주간 목록 ${i + 1} (영웅 보장 셈)`);
      seen.push(!!s8.heroes.kai.appeared);
    }
    G8.heroScoutP = P0;
    const k = s8.recruits.findIndex((m) => m.hero === 'kai');
    check(eq(seen, [false, false, true]) && s8.heroes.kai.pity === 1 && s8.heroes.kai.found - el <= 21, `세 번째 주간 목록에서 보장 (${JSON.stringify(seen)}, ${s8.heroes.kai.found - el}일)`);
    check(k >= 0 && s8.recruits.filter((m) => m.hero === 'kai').length === 1 && s8.recruits.filter((m) => m.hero === 'torbi').length === 1, '보장 영웅이 특별 용병 칸에 한 번씩');
    check(s8.scout.news.some((x) => x.t === 'hero' && x.key === 'kai' && x.pity && /카이가 길드를 찾고 있습니다/.test(x.text)) && G8.scoutNewsShown().length >= 1, `금테 줄 ${JSON.stringify(s8.scout.news.map((x) => x.text))}`);
    check(!s8.scout.wait.heroes.kai && !s8.scout.wait.heroes.torbi, '찾은 영웅의 보장 셈을 지운다');
    s8.recruits = s8.recruits.filter((m) => m.hero !== 'torbi');
    s8.heroes.torbi.appeared = true;
    // 다시 굴려도 두 번 오지 않는다
    s8.day = 7 * (G8.scoutWeek() + 1) + 1;
    G8.heroScoutP = () => 1;
    G8.scoutWeekly();
    G8.heroScoutP = P0;
    check(s8.recruits.filter((m) => m.hero === 'kai').length === 1 && s8.recruits.filter((m) => m.hero === 'torbi').length === 0, '찾은 영웅은 다시 굴리지 않는다 (중복 없음)');
  }
  // makeHero(key, r): 소금 난수열 — 세계 난수 0번, 같은 r 이면 같은 대원 (id 말고)
  {
    const mk = () => G8.makeHero('oswin', V(B8, `Stats.rng(Stats.mix(${s8.unitSalt}, 0x686d6b, ${HK.indexOf('oswin')}))`));
    const a = noRandom(B8, mk, 'makeHero(key, r)'), b = noRandom(B8, mk, 'makeHero(key, r) 다시');
    delete a.id; delete b.id;
    check(eq(a, b), 'makeHero(key, r) 는 같은 r 이면 같은 대원');
    delete s8.heroes.oswin;
  }
  // 굴림: 맞으면 보고서마다 최대 1장 (자격이 이른 쪽), 세계 난수 0번
  {
    s8.heroPool = ['kai', 'grom', 'pio', 'isaac'];
    s8.heroAt = { kai: 1, grom: 1, pio: 1, isaac: 1 };
    ['grom', 'pio', 'isaac'].forEach((k, i) => { s8.heroes[k] = { appeared: false, hired: false, ch: 0, dead: false, eligible: s8.day - 3 + i }; });
    const P0 = G8.heroScoutP;
    G8.heroScoutP = () => 1;
    const got = noRandom(B8, () => G8.scoutHeroRoll('send', 'home', G8.scoutWeek()), '영웅 굴림 (숙련병 스카우트)');
    check(eq(got, ['grom']) && s8.heroes.grom.appeared && !s8.heroes.pio.appeared && !s8.heroes.grom.pity, `보고서 한 장에 영웅 1장, 자격이 이른 쪽 ${JSON.stringify(got)}`);
    G8.heroScoutP = () => 0;
    check(eq(G8.scoutHeroRoll('hunt', 'hunt', G8.scoutWeek()), []), '확률 0 이면 나오지 않는다');
    G8.heroScoutP = P0;
    // 같은 보고서를 다시 굴려도 같은 결과 (소금)
    const snap = JSON.stringify(s8);
    const r1 = G8.scoutHeroRoll('send', 'silverwood', 9);
    G8.state = JSON.parse(snap);
    const r2 = G8.scoutHeroRoll('send', 'silverwood', 9);
    check(eq(r1, r2), `같은 보고서는 같은 굴림 ${JSON.stringify(r1)}`);
  }
  const s8b = G8.state;
  // 저장 왕복 (hs.eligible · found · wait · news)
  {
    s8b.heroes.isaac.eligible = s8b.day; s8b.scout.wait.heroes.isaac = 2;
    G8.save();
    const raw = JSON.parse(B8.store['pixel-guild-save-v4']);
    check(G8.load() === true && eq(G8.state.heroes, raw.heroes) && eq(G8.state.scout.wait, raw.scout.wait) && eq(G8.state.scout.news, raw.scout.news), '저장 왕복: 영웅 자격·보장 셈·금테 줄');
  }
  const S = () => G8.state;
  // 여러 판: 자격 뒤 21일 안에 모두 나오고 겹치지 않는다
  {
    let late = 0, dup = 0, miss = 0, maxD = 0, pity = 0, n = 0;
    for (let seed = 300; seed < 316; seed++) {
      const Bx = boot({ unit: true, pace: true, scout: true }, seed);
      Bx.G.newGame('battle');
      Bx.G.chooseStarter(V(Bx, 'STARTER_CAPTAINS')[seed % 9]);
      const sx = Bx.G.state;
      sx.heroPool = HK.slice(); sx.heroAt = Object.fromEntries(HK.map((k) => [k, 1]));
      Bx.G.rankIndex = () => 1;
      const start = sx.day;
      for (let d = 0; d < 26; d++) { Bx.G.nextDay(); sx.pendingReports = []; if (sx.over) break; }
      HK.forEach((k) => {
        const hs = sx.heroes[k];
        n++;
        if (!hs || !hs.appeared) { miss++; return; }
        const dl = hs.found - hs.eligible;
        maxD = Math.max(maxD, dl);
        if (dl > 21) late++;
        if (hs.pity) pity++;
        const c = sx.recruits.filter((m) => m.hero === k).length + sx.mercs.filter((m) => m.hero === k).length;
        if (c !== 1) dup++;
      });
      if (start !== 1) miss++;
    }
    check(!late && !dup && !miss && maxD <= 21, `16판 × 영웅 17명: 21일 넘김 ${late} · 중복 ${dup} · 못 나옴 ${miss} · 가장 긴 기다림 ${maxD}일 · 보장 ${pity}/${n}`);
  }
  // ── 소문 대장 넷 (§6.5) ──
  {
    const s = S(), cs = s.captains.frostjarl, north = s.factions.north;
    s.phases.mid2 = 'open';
    cs.status = 'challenge'; cs.open = s.day; delete cs.found; delete cs.ready;
    north.standing = 20;
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (소문 대장)');
    check(cs.status === 'challenge' && cs.ready === s.day && !cs.found, `조건 충족 → challenge 에 머물고 ready (${cs.status}, ${cs.ready})`);
    check(/조건 충족 — 서리 변경 거점·대륙 수배에서 소문을 찾는 중/.test(G8.capScoutLine('frostjarl')), `현황판 줄: ${G8.capScoutLine('frostjarl')}`);
    north.standing = 5;
    G8.checkCaptains();
    check(cs.status === 'challenge' && cs.ready == null, '찾기 전에 조건이 깨지면 ready 를 지운다');
    north.standing = 20;
    G8.checkCaptains();
    const ready = cs.ready;
    const P = (src, site) => G8.capScoutP('frostjarl', src, site);
    check(eq([P('home', 'home'), P('send', 'frostmarch'), P('send', 'silverwood'), P('send', 'home'), P('hunt', 'hunt')], [0.15, 0.5, 0, 0, 0.6]), '소문 대장 확률: 본거지 0.15 · 1장 지역 거점 0.5 · 다른 거점 0 · 대륙 수배 0.6');
    const n0 = north.standing; north.standing = -80;
    check(P('send', 'frostmarch') === 0 && P('home', 'home') === 0.15, '연고 세력 적대: 그 지역 거점 0 (본거지 목록은 그대로)');
    north.standing = n0;
    // 보장: ready 뒤 두 번째 주간 목록
    const P0 = G8.capScoutP;
    G8.capScoutP = () => 0;
    const seen = [];
    for (let i = 0; i < 2; i++) { s.day = 7 * (G8.scoutWeek() + 1) + 1; noRandom(B8, () => G8.scoutWeekly(), `주간 목록 (대장 보장 ${i + 1})`); seen.push(!!cs.found); }
    G8.capScoutP = P0;
    check(eq(seen, [false, true]) && cs.found - ready <= 14 && cs.pity === 1, `두 번째 주간 목록에서 보장 (${JSON.stringify(seen)}, ${cs.found - ready}일)`);
    check(s.scout.news.some((x) => x.t === 'cap' && x.key === 'frostjarl' && /비요른이 길드의 겨울 파수 이야기를 들었다는 소문입니다/.test(x.text)), '소문 대장 금테 줄');
    s.pendingReports = [];
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (소문 대장 찾음)');
    const fr = s.pendingReports.find((r) => r.captain === 'frostjarl'), FJ = V(B8, 'CAPTAINS.frostjarl');
    check(cs.status === 'pursuing' && cs.pAt === s.day && cs.tAt === s.day && cs.evAt === undefined && !!fr && eq(fr.lines, [...FJ.intro, ...FJ.chapters[0].before]) && /영입 시험 1\/2/.test(fr.kicker), '찾은 다음 checkCaptains 가 pursuing·소개 대화 (영입 시험 1 — §6.4.2)');
    // 굴림으로 찾기 (보장 없이)
    const cs2 = s.captains.khan;
    cs2.status = 'challenge'; cs2.ready = s.day; delete cs2.found;
    G8.capScoutP = () => 1;
    check(eq(noRandom(B8, () => G8.capScoutRoll('send', 'oasisroad', G8.scoutWeek()), '소문 대장 굴림'), ['khan']) && cs2.found === s.day && !cs2.pity, '굴림이 맞으면 찾음 (보장 표시 없음)');
    G8.capScoutP = P0;
    cs2.status = 'locked'; delete cs2.ready; delete cs2.found;
  }
  // ── 대장 영입 시험 (§6.4.2 — 스카우팅 판 기본 mode 'trial') ──
  // 달력으로 몰지 않고 승리를 주입한다: resolveMission 대신 capTrialWin 에 가짜 출격 { contract, startDay, refStar } 을 넣고 같은 날 checkCaptains
  const forceOk = (keys) => { const f = G8.challengeOf; G8.challengeOf = function (k) { return keys.includes(k) ? { name: '시험 과제', conds: [], ok: true, dead: false } : f.call(this, k); }; return () => { G8.challengeOf = f; }; };
  let cid = 0;
  const K = (province, type, level, title) => ({ id: `t${++cid}`, province, type, level, title: title || `${province} ${type} 의뢰`, issuer: 'locals' });
  const win = (c, startDay, refStar, won = true, deaths = 0) => noRandom(B8, () => G8.capTrialWin({ contract: c, startDay, refStar }, won, deaths), `capTrialWin ${c.title}`);
  const day = (d) => { S().day = d; S().pendingReports = []; };
  const cap = (k, o) => { const cs = S().captains[k]; Object.keys(cs).forEach((f) => delete cs[f]); Object.assign(cs, { ch: 0 }, o); return cs; };
  const repOf = (k, re) => S().pendingReports.find((r) => r.captain === k && (!re || re.test(r.title)));
  const logHas = (re, d) => S().log.some((l) => (d == null || l.day === d) && re.test(l.text));
  const none = (re) => !S().pendingReports.some((r) => [r.title, r.kicker, r.foot, ...(r.lines || []).map((l) => l && l[1])].some((t) => t && re.test(t))) && !S().log.some((l) => re.test(l.text));
  const RULES = V(B8, 'SCOUT_RULES');
  check(RULES.capEvent.mode === 'trial' && eq(RULES.capEvent.need, { early: [1, 1], mid1: [1, 1], mid2: [1, 1], late: [1, 2] }) && RULES.capEvent.relax === 8 && RULES.capEvent.share === true
    && RULES.capEvent.match === 'regionOrType' && eq(RULES.capEvent.test, { star: 0, noDown: false }) && eq(RULES.capEvent.fee, { early: 0, mid1: 0, mid2: 0, late: 0 }) && G8.capTrialOn(), `영입 시험 기본 손잡이 ${JSON.stringify(RULES.capEvent)}`);
  Object.values(S().captains).forEach((c) => { if (c.status === 'pursuing') c.status = 'locked'; });   // 앞 시험에서 쫓던 대장은 비켜 둔다
  S().phases.early = 'open'; S().phases.mid1 = 'open'; S().phases.mid2 = 'open'; S().phases.late = 'open';
  const bold = G8.boldStar();
  // 1–7. 나린 (windhunter, 초반): 장 1 금빛 밀밭(왕관령)/토벌 「늑대왕의 흔적」, 장 2 늑대 숲(발렌 공작령)/토벌 「숲 끝의 사냥」
  {
    const C = V(B8, 'CAPTAINS.windhunter'), cs = cap('windhunter', { status: 'challenge', open: S().day });
    const undo = forceOk(['windhunter']);
    const d0 = S().day + 1;
    day(d0);
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (방문)');
    const r = repOf('windhunter');
    check(cs.status === 'pursuing' && cs.tAt === d0 && cs.pAt === d0 && cs.evAt === undefined && cs.ch === 0 && cs.tp === 0, `1 방문: tAt = pAt = 오늘, evAt 없음 ${JSON.stringify(cs)}`);
    check(!!r && eq(r.lines, [...C.intro, ...C.chapters[0].before]) && r.kicker === '영입 시험 1/2 — 늑대왕의 흔적', `1 방문 대화 = 소개 + 장 1 앞 (시험 내용) · kicker ${r && r.kicker}`);
    check(!!r && /시험 1\/2/.test(r.foot) && /오늘부터 보낸 출격만/.test(r.foot)
      && r.foot === '영입 과제 「시험 과제」 달성 — 나린이 시험을 냅니다. 시험 1/2 「늑대왕의 흔적」: 왕관령 의뢰나 토벌 의뢰 1건을 이기고 돌아오세요 (오늘부터 보낸 출격만 셉니다). 마지막 시험을 통과한 날 바로 합류합니다.', `1 foot: ${r && r.foot}`);
    check(logHas(/바람을 쫓는 사냥꾼 나린이 길드를 찾아와 영입 시험을 냈습니다 — 「늑대왕의 흔적」 \(1\/2\)/, d0), '1 일지: 영입 시험을 냈습니다');
    check(!S().contracts.some((c) => c.capStory) && !S().missions.some((m) => m.contract.capStory), '1 capStory 영입 의뢰 없음');
    check(G8.capTrialText('windhunter') === '왕관령 의뢰 또는 토벌 의뢰 · 시험을 낸 날부터 보낸 출격만 · 8일 뒤엔 어느 보통 의뢰든(지역·종류 제한 풀림)', `카드 줄: ${G8.capTrialText('windhunter')}`);
    check(G8.capEventLeft('windhunter') === null, 'capEventLeft 는 영입 시험에서 null');
    const steps = [];
    // 2. 승리 없는 날
    day(d0 + 1);
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (승리 없음)');
    check(!repOf('windhunter'), '2 승리 없는 날은 대화 없음');
    steps.push(`${cs.status}:${cs.ch}`);
    // 3·4. 방문 전에 떠난 출격 · 맞지 않는 승리는 셈 0 · 게시판 표시
    day(d0 + 2);
    const okC = K('wheat', 'hunt', 1, '금빛 밀밭 늑대 토벌'), badC = K('port', 'escort', 1, '항구 호위'), regC = K('border', 'escort', 1, '국경 호송');
    check(eq(G8.capTrialHit(okC).map((h) => h.key), ['windhunter']) && eq(G8.capTrialHit(regC).map((h) => h.key), ['windhunter']) && !G8.capTrialHit(badC).length
      && !G8.capTrialHit({ ...okC, story: { hero: 'kai', ch: 0 } }).length && !G8.capTrialHit({ ...okC, sponsored: 1 }).length && G8.capTrialHit(okC)[0].relaxOnly === false, '게시판: 맞는 카드만 (보통 의뢰만)');
    win(okC, d0 - 1, bold);
    check((cs.tp || 0) === 0 && cs.tDone == null, '3 방문 전에 떠난 출격의 맞는 승리는 세지 않는다');
    win(badC, d0 + 1, bold);
    check((cs.tp || 0) === 0, '4 맞지 않는 지역·유형 승리 (넓힘 전) 는 세지 않는다');
    win({ ...okC, boss: 'x' }, d0 + 1, bold);
    check((cs.tp || 0) === 0, '4 보스 의뢰는 보통 의뢰가 아니다');
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (셈 없음)');
    steps.push(`${cs.status}:${cs.ch}`);
    // 4. 맞는 지역 승리 → 통과 대화
    day(d0 + 3);
    win(regC, d0 + 2, bold);
    check(cs.tp === 1 && cs.tDone === d0 + 3 && eq(cs.tRes, { title: '국경 호송', province: 'border' }), `4 맞는 지역 승리 → tDone ${JSON.stringify(cs)}`);
    win(okC, d0 + 2, bold);
    check(cs.tp === 1, '4 단계를 채운 뒤 같은 날 승리는 더 세지 않는다');
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (시험 1 통과)');
    const p = repOf('windhunter');
    check(!!p && p.title === '늑대왕의 흔적' && /시험 1\/2 통과/.test(p.kicker) && eq(p.lines[0], [null, '용병단이 「국경 호송」(동부 국경령)에서 돌아왔습니다.']) && eq(p.lines[1], C.chapters[0].trialLine)
      && eq(p.lines.slice(2), [...C.chapters[0].trialAfter, ...C.chapters[1].before]) && !eq(C.chapters[0].trialAfter, C.chapters[0].after), `4 통과 대화 = 의뢰 서술 + 결과 줄 + 장 1 시험 판 뒤(trialAfter, L4) + 장 2 앞 ${p && JSON.stringify(p.lines[0])}`);
    check(!!p && p.foot === `마지막 시험 2/2 「숲 끝의 사냥」 — 발렌 공작령 의뢰나 토벌 의뢰를 길드 기준 ★${bold} 이상으로 1건 이기세요 (오늘부터 보낸 출격만 셉니다). 통과하는 날 바로 합류합니다.`, `4 통과 foot: ${p && p.foot}`);
    check(cs.ch === 1 && cs.tAt === d0 + 3 && cs.tp === 0 && cs.tDone === undefined && cs.status === 'pursuing', '4 다음 단계: ch 1 · tAt 오늘 · tp 0');
    check(logHas(/나린의 영입 시험 「늑대왕의 흔적」 통과 \(1\/2\)/, d0 + 3), '4 통과 일지');
    check(G8.capTrialText('windhunter') === `발렌 공작령 또는 토벌 · 기준 ★${bold} 이상 · 시험을 낸 날부터 보낸 출격만 · 8일 뒤엔 지역·종류 제한 풀림(★ 기준은 그대로) · 통과하는 날 합류`, `마지막 시험 카드 줄: ${G8.capTrialText('windhunter')}`);
    // test.noDown 손잡이 (기본 끔 — 검토 12-08): 켜면 글에 「한 명도 쓰러지지 않고」
    RULES.capEvent.test.noDown = true;
    check(G8.capTrialText('windhunter') === `발렌 공작령 또는 토벌 · 기준 ★${bold} 이상 · 한 명도 쓰러지지 않고 · 시험을 낸 날부터 보낸 출격만 · 8일 뒤엔 지역·종류 제한 풀림(★ 기준은 그대로) · 통과하는 날 합류`
      && G8.capTrialAsk('windhunter') === `마지막 시험 2/2 「숲 끝의 사냥」 — 발렌 공작령 의뢰나 토벌 의뢰를 길드 기준 ★${bold} 이상으로, 한 명도 쓰러지지 않고 1건 이기세요 (오늘부터 보낸 출격만 셉니다). 통과하는 날 바로 합류합니다.`,
      `noDown 켬: 카드 줄·요구 ${G8.capTrialText('windhunter')}`);
    RULES.capEvent.test.noDown = false;
    steps.push(`${cs.status}:${cs.ch}`);
    // 5. 마지막 시험: ★ 미달 → 셈 0 · 실패 아님 / (noDown 켬) 쓰러진 단원 → 실패 / 짐 → 실패 (일지에 까닭)
    day(d0 + 4);
    const fin = (lv, t) => K('wolfwood', 'hunt', lv, t || '늑대 숲 트롤 토벌');
    check(!G8.capTrialHit(fin(bold - 1)).length && G8.capTrialHit(fin(bold)).length === 1 && G8.capTrialHit(fin(bold))[0].last, '게시판: 마지막 시험은 기준 ★ 이상 카드만');
    win(fin(bold - 1), d0 + 3, bold);
    check((cs.tp || 0) === 0 && !cs.tf, '5 기준 ★ 미달 승리는 셈 0 · 실패 아님');
    RULES.capEvent.test.noDown = true;
    win(fin(bold), d0 + 3, bold, true, 1);
    RULES.capEvent.test.noDown = false;
    check((cs.tp || 0) === 0 && cs.tf === 1 && cs.tfD === 1 && logHas(/나린이 고개를 저었습니다 — 마지막 시험 「숲 끝의 사냥」은 그대로입니다 \(이겼지만 1명이 쓰러짐 · 실패 1번, 다음 출격에서 다시\)/, d0 + 4), '5 (noDown 켬) 쓰러진 단원이 있는 승리 → 실패 1번 (까닭)');
    win(fin(bold), d0 + 3, bold, false, 0);
    check((cs.tp || 0) === 0 && cs.tf === 2 && cs.tfD === 1 && cs.tAt === d0 + 3 && logHas(/\(패배 · 실패 2번, 다음 출격에서 다시\)/, d0 + 4), '5 진 출격 → 실패 2번 (진척·넓힘 시계 그대로, 까닭 패배)');
    win(fin(bold), d0 + 2, bold, false, 0);
    check(cs.tf === 2, '5 단계가 열리기 전에 떠난 출격은 실패도 아니다');
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (실패한 날)');
    check(!repOf('windhunter'), '5 실패는 대화 없이 일지만');
    steps.push(`${cs.status}:${cs.ch}`);
    // 6. 통과한 날 합류
    day(d0 + 5);
    win(fin(bold, '숲 끝의 트롤 사냥'), d0 + 4, undefined);   // refStar 없는 옛 출격은 지금 기준 ★
    check(cs.tDone === d0 + 5, '6 마지막 시험 통과 (refStar 없는 출격은 지금 기준 ★)');
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (합류)');
    const j = repOf('windhunter', /합류/);
    check(cs.status === 'joined' && cs.jAt === d0 + 5 && cs.tClr === d0 + 5, `6 같은 날 합류 jAt = tClr = 오늘 (${cs.status}, ${cs.jAt}, ${cs.tClr})`);
    check(!!j && j.title === '바람을 쫓는 사냥꾼 나린 합류' && eq(j.lines, [[null, '「숲 끝의 트롤 사냥」에서 돌아온 용병단 앞에서 나린이 시위에 걸었던 화살을 천천히 내렸습니다.'], ...C.chapters[1].after, ...C.join]),
      `6 합류 대화 = 결과 줄 + 장 2 뒤 + 합류 대사 ${j && JSON.stringify(j.lines[0])}`);
    check(none(/출격 없이/), '6 어느 대화·일지에도 「출격 없이」가 없다');
    check(logHas(/나린\(.*\)이 길드에 합류했습니다! .*\(마지막 시험 통과 — 그날 합류\)$/, d0 + 5), '6 합류 일지 끝 「(마지막 시험 통과 — 그날 합류)」');
    check(S().mercs.filter((m) => m.cap === 'windhunter').length === 1, '6 합류한 대장 한 명');
    steps.push(`${cs.status}:${cs.ch}`);
    check(eq(steps, ['pursuing:0', 'pursuing:0', 'pursuing:1', 'pursuing:1', 'joined:2']), `7 걸음 자취 ${JSON.stringify(steps)}`);
    undo();
  }
  // 8. 넓힘: 모로 (shadowlord, 초반) 장 1 항구(세렌 해안)/호위, 장 2 왕도(왕관령)/방어
  {
    const d1 = S().day + 1, cs = cap('shadowlord', { status: 'pursuing', ch: 0, pAt: d1, tAt: d1, tp: 0 });
    const off = K('wheat', 'hunt', bold, '밀밭 늑대 토벌');
    day(d1 + 7);
    check(!G8.capTrialHit(off).length, '8 넓힘 전: 맞지 않는 카드는 표시 없음');
    win(off, d1 + 1, bold);
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (넓힘 전날)');
    check((cs.tp || 0) === 0 && !logHas(/넓혔습니다/), '8 relax 전날: 맞지 않는 승리 셈 0, 넓힘 알림 없음');
    day(d1 + 8);
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (넓힘)');
    check(logHas(/^모로가 시험 「밀수선 호위」를 넓혔습니다 — 지역·종류 제한이 풀렸습니다\. 이제 어느 보통 의뢰든 이기면 셉니다\. 모로: 「[^」]+」$/, d1 + 8) && cs.tRn === 0, '8 넓힘 일지 (서술 — 따옴표 대사 없음)');
    check(eq(G8.capTrialHit(K('wheat', 'escort', bold, '밀밭 상단 호위')), [{ key: 'shadowlord', last: false, relaxOnly: true }]), '8 넓힌 시험 1: 「맞음」 카드도 칩 없음 (모든 카드가 셈)');
    check(G8.capTrialText('shadowlord') === '어느 보통 의뢰든(지역·종류 제한 풀림) · 시험을 낸 날부터 보낸 출격만' && eq(G8.capTrialHit(off), [{ key: 'shadowlord', last: false, relaxOnly: true }]), `8 넓힌 시험 1: 모든 보통 카드 (relaxOnly — 칩 없음) ${G8.capTrialText('shadowlord')}`);
    day(d1 + 9);
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (넓힘 다음 날)');
    check(S().log.filter((l) => /^모로가 시험 .*넓혔습니다/.test(l.text)).length === 1, '8 넓힘 일지는 한 번');
    win(off, d1 + 1, bold);
    check(cs.tp === 1 && cs.tRx === 1 && cs.tRxS === 1 && cs.tDone === d1 + 9, '8 넓힌 시험 1: 맞지 않는 승리도 셈 (tRx · tRxS)');
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (넓힌 시험 통과)');
    check(cs.ch === 1 && cs.tAt === d1 + 9 && cs.tRn === undefined, '8 다음 단계 (넓힘 시계 다시)');
    day(d1 + 17);
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (마지막 시험 넓힘)');
    check(S().log.filter((l) => /^모로가 시험 .*넓혔습니다/.test(l.text)).length === 2 && logHas(/지역·종류 제한이 풀렸습니다 \(★ 기준·특별 의뢰 제외는 그대로\)\. 이제 어느 보통 의뢰든 기준 ★ 이상으로 이기면 셉니다\. 모로: 「[^」]+」$/, d1 + 17), '8 마지막 시험 넓힘 일지 (장마다 한 번)');
    const far = K('redsail', 'explore', bold - 1, '붉은 돛 탐사');
    win(far, d1 + 10, bold);
    check((cs.tp || 0) === 0 && !cs.tf, '8 넓힌 마지막 시험도 ★ 미달은 셈 0');
    win({ ...far, level: bold }, d1 + 10, bold, true, 1);
    check(cs.tDone === d1 + 17 && cs.tRx === 2 && !cs.tf, '8 넓힌 마지막 시험: 어느 의뢰든 ★ 이상 승리면 셈 (noDown 기본 끔 — 쓰러진 단원이 있어도)');
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (모로 합류)');
    check(cs.status === 'joined' && cs.jAt === d1 + 17, '8 모로 합류');
  }
  // 9. 후반(A) 대장: 마지막 시험 need 2 · 10. share
  {
    const d2 = S().day + 1;
    const cs = cap('dragonslayer', { status: 'pursuing', ch: 1, pAt: d2 - 5, tAt: d2, tp: 0 });
    day(d2 + 1);
    const sp = G8.capTrialSpec('dragonslayer');
    check(sp.last && sp.need === 2 && sp.n === 2, `9 A 시기 마지막 시험 need 2 (${sp.need})`);
    const dc = K('dragon', 'explore', bold, '고룡 둥지 탐사');
    win(dc, d2, bold);
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (A 1/2)');
    check(cs.tp === 1 && cs.tDone == null && cs.status === 'pursuing', '9 한 건으로는 통과 아님');
    day(d2 + 2);
    win(dc, d2 + 1, bold);
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (A 2/2)');
    check(cs.status === 'joined' && cs.tp === 2, '9 두 건째 승리로 합류');
    // share: 가르마크(warlord 장 1 회색 호수/발렌 공작령/토벌)와 공성 대가(siegemaster 장 1 발렌/토벌)
    const d3 = d2 + 3;
    const a = cap('warlord', { status: 'pursuing', ch: 0, pAt: d3 - 1, tAt: d3, tp: 0 }), b = cap('siegemaster', { status: 'pursuing', ch: 0, pAt: d3, tAt: d3, tp: 0 });
    day(d3 + 1);
    const hc = K('ashhill', 'hunt', 1, '잿빛 언덕 토벌');
    check(eq(G8.capTrialHit(hc).map((h) => h.key).sort(), ['siegemaster', 'warlord']), '10 게시판: 한 카드에 두 대장');
    win(hc, d3, bold);
    check(a.tp === 1 && b.tp === 1 && a.tDone === d3 + 1 && b.tDone === d3 + 1, '10 share: 승리 하나가 두 대장에 셈');
    cap('warlord', { status: 'pursuing', ch: 0, pAt: d3 - 1, tAt: d3, tp: 0 }); cap('siegemaster', { status: 'pursuing', ch: 0, pAt: d3, tAt: d3, tp: 0 });
    RULES.capEvent.share = false;
    win(hc, d3, bold);
    RULES.capEvent.share = true;
    check(S().captains.warlord.tp === 1 && !S().captains.siegemaster.tp, '10 share false: pAt 가 이른 대장 하나만');
    cap('warlord', { status: 'locked' }); cap('siegemaster', { status: 'locked' });
  }
  // 11. 맞수: 성광의 기사(saintknight 장 2 안개 늪/호위) ↔ 거인의 피(titan 장 2 거인 무덤/척추 산맥/방어)
  {
    const d4 = S().day + 1;
    check(G8.apartRivals('saintknight').includes('titan'), '성광의 기사 ↔ 거인의 피 갈림길');
    Object.values(S().captains).forEach((c) => { if (c.status === 'joined' && c !== S().captains.windhunter) c.status = 'lost'; });   // 앞에서 합류한 맞수를 비켜 둔다
    const setup = () => { cap('saintknight', { status: 'pursuing', ch: 1, pAt: d4 - 9, tAt: d4, tp: 0 }); cap('titan', { status: 'pursuing', ch: 1, pAt: d4 - 8, tAt: d4, tp: 0 }); };
    setup();
    day(d4 + 1);
    const sk = K('mist', 'escort', bold, '안개 늪 순례 호위'), both = K('mist', 'defense', bold, '안개 늪 방어');
    win(sk, d4, bold);
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (한쪽 통과)');
    const A = S().captains.saintknight, Bt = S().captains.titan;
    const forks = S().pendingReports.filter((r) => r.fork);
    check(A.status === 'pursuing' && A.hold === d4 + 1 && A.tClr === d4 + 1 && Bt.status === 'pursuing' && !Bt.hold, '11 통과한 쪽만 멈춤 (맞수는 시험 중)');
    check(forks.length === 1 && eq(forks[0].fork, ['saintknight']) && /마지막 시험을 통과했지만/.test(forks[0].lines[0][1]) && /맞이하는 순간 합류/.test(forks[0].foot), `11 갈림길 대화 fork = 멈춘 대장만 ${forks.length && JSON.stringify(forks[0].fork)}`);
    check(eq(G8.capEventForks(), [['saintknight']]), `11 접수대 갈림길 무리 = 멈춘 대장만 ${JSON.stringify(G8.capEventForks())}`);
    check(G8.capEventBotPick() === 'saintknight', '11 봇: 멈춘 대장 바로 맞이');
    check(!G8.capTrialHit(sk).some((h) => h.key === 'saintknight'), '11 멈춘 대장은 더 세지 않는다');
    const snap = JSON.stringify(S());
    check(G8.capEventJoin('saintknight') === true && A.status === 'joined' && Bt.status === 'lost' && !G8.capEventHeld().length, '11 수동 맞이: 합류 · 맞수 같은 호출에서 떠남');
    check(logHas(/\(마지막 시험 통과 — 맞이함\)$/), '11 맞이한 합류 일지');
    // 다음 날 맞수도 통과 → 둘 다 멈춤, 갈림길 둘
    G8.state = JSON.parse(snap);
    day(d4 + 2);
    const gb = K('giantbarrow', 'defense', bold, '거인 무덤 방어');
    win(gb, d4 + 1, bold);
    check(S().captains.titan.tp === 1 && S().captains.titan.tDone == null, '11 거인의 피(후반)는 마지막 시험 2건');
    win(gb, d4 + 1, bold);
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (맞수도 통과)');
    const f2 = S().pendingReports.filter((r) => r.fork);
    check(S().captains.titan.hold === d4 + 2 && f2.length === 1 && eq(f2[0].fork.slice().sort(), ['saintknight', 'titan']) && eq(G8.capEventForks().map((g) => g.slice().sort()), [['saintknight', 'titan']]), `11 둘 다 통과 → fork 둘 ${f2.length && JSON.stringify(f2[0].fork)}`);
    check(G8.capEventBotPick() === 'saintknight', '11 봇: 먼저 통과한 쪽');
    check(G8.capEventJoin('warlord') === false, '11 멈추지 않은 대장은 단추로 맞이할 수 없다');
    // 같은 날 둘 다 통과 → 갈림길 대화 한 번, fork 둘
    G8.state = JSON.parse(snap);
    setup();
    day(d4 + 1);
    win(both, d4, bold); win(both, d4, bold);   // 한 건이 둘 다에 셈 (거인의 피는 2건)
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (같은 날 둘 다 통과)');
    const f3 = S().pendingReports.filter((r) => r.fork);
    check(f3.length === 1 && eq(f3[0].fork.slice().sort(), ['saintknight', 'titan']) && /모두 마지막 시험을 통과했지만/.test(f3[0].lines[0][1]), `11 같은 날 둘 다: 대화 한 번 · fork 둘 ${JSON.stringify(f3.map((r) => r.fork))}`);
    check(G8.capEventBotPick() === 'saintknight', '11 봇: 통과 같은 날이면 먼저 pursuing 이 된 쪽');
    // 맞수가 (맞이하기 밖에서) 사라지면 다음 날 그대로 합류
    S().captains.titan.status = 'lost';
    day(d4 + 2);
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (맞수 사라짐)');
    check(S().captains.saintknight.status === 'joined' && S().captains.saintknight.jAt === d4 + 2 && logHas(/\(마지막 시험 통과 — 맞수가 떠나 합류\)$/, d4 + 2), '11 맞수가 사라지면 다음 날 그대로 합류');
    // 같은 편 둘이 멈춤 (성광의 기사 · 정화의 불꽃 ↔ 거인의 피 시험 중): 한 명을 맞이해 맞수가 떠나면 다른 한 명도 그 순간 합류 (하루 기다림 없음 — 검토 12-08)
    G8.state = JSON.parse(snap);
    const same = G8.apartRivals('titan').filter((k) => k !== 'saintknight' && !G8.apartRivals(k).includes('saintknight'))[0];
    check(!!same, `11 같은 편 대장 (${same})`);
    if (same) {
      Object.values(S().captains).forEach((c) => { if (c.status === 'joined' && c !== S().captains.windhunter) c.status = 'lost'; });
      const nS = V(B8, `CAPTAINS.${same}.chapters.length`), nK = V(B8, 'CAPTAINS.saintknight.chapters.length');
      day(d4 + 1);
      cap('saintknight', { status: 'pursuing', ch: nK - 1, pAt: d4 - 9, tAt: d4, tp: 1, tDone: d4 + 1 });
      cap(same, { status: 'pursuing', ch: nS - 1, pAt: d4 - 7, tAt: d4, tp: 1, tDone: d4 + 1 });
      cap('titan', { status: 'pursuing', ch: 0, pAt: d4 - 2, tAt: d4 - 2, tp: 0 });
      noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (같은 편 둘 통과)');
      const X = S().captains.saintknight, Y = S().captains[same];
      check(X.hold === d4 + 1 && Y.hold === d4 + 1 && S().captains.titan.status === 'pursuing', '11 같은 편 둘 다 멈춤 (맞수 시험 중)');
      check(noRandom(B8, () => G8.capEventJoin(same), '맞이하기 (같은 편)') === true, '11 한 명 맞이');
      check(Y.status === 'joined' && S().captains.titan.status === 'lost' && X.status === 'joined' && X.jAt === d4 + 1 && X.jAt === X.tClr && !G8.capEventHeld().length && !G8.capEventForks().length,
        `11 같은 편 다른 한 명도 같은 날 합류 (jAt = tClr) ${X.status} ${X.jAt} ${X.tClr}`);
      check(logHas(/\(마지막 시험 통과 — 맞수가 떠나 합류\)$/, d4 + 1), '11 같은 편 합류 일지');
    }
    G8.state = JSON.parse(snap);
    cap('saintknight', { status: 'locked' }); cap('titan', { status: 'locked' });
  }
  // 12. 입단 준비금 (손잡이 fee late 500)
  {
    RULES.capEvent.fee.late = 500;
    const d5 = S().day + 1;
    const cs = cap('archmagus', { status: 'pursuing', ch: 1, pAt: d5 - 3, tAt: d5, tp: 0 });
    const ac = V(B8, 'CAPTAINS.archmagus.chapters[1]');
    const c = K(ac.province, ac.type, bold, '마지막 시험 의뢰');
    day(d5 + 1);
    win(c, d5, bold); win(c, d5, bold);
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (준비금 미납)');
    check(cs.status === 'pursuing' && cs.tDone === d5 + 1 && cs.tClr == null && G8.capTrialFee('archmagus') === 500, '12 통과했어도 준비금 미납이면 합류하지 않음');
    S().gold = 300;
    check(G8.capTrialPay('archmagus') === false && S().gold === 300 && !G8.capTrialFeeDue().length, '12 금화 부족이면 거절');
    S().gold = 1000;
    const n0 = G8.recruitBoardCount();
    check(eq(G8.capTrialFeeDue(), ['archmagus']), '12 배지: 준비금만 남은 대장');
    day(d5 + 3);
    check(noRandom(B8, () => G8.capTrialPay('archmagus'), 'capTrialPay') === true && cs.status === 'joined' && cs.tClr === d5 + 3 && cs.jAt === d5 + 3 && S().gold === 500, `12 내는 순간 합류, 금화 정확히 −500 (${S().gold})`);
    check(G8.recruitBoardCount() === n0 - 1, '12 배지 줄어듦');
    // 미리 낸 준비금: 통과한 날 합류
    const cs2 = cap('censer', { status: 'pursuing', ch: 1, pAt: d5, tAt: d5 + 3, tp: 1 });
    S().gold = 600;
    check(G8.capTrialPay('censer') === true && cs2.feePaid === 1 && cs2.status === 'pursuing' && S().gold === 100, '12 시험 중 미리 낼 수 있다');
    const cc = V(B8, 'CAPTAINS.censer.chapters[1]');
    day(d5 + 4);
    win(K(cc.province, cc.type, bold, '향로 시험'), d5 + 3, bold);
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (미리 낸 준비금)');
    check(cs2.status === 'joined' && cs2.jAt === d5 + 4, '12 미리 냈으면 통과한 날 합류');
    RULES.capEvent.fee.late = 0;
    cap('archmagus', { status: 'locked' }); cap('censer', { status: 'locked' });   // 아래 「속삭임 끊기」 시험이 대현자를 다시 쓴다
  }
  // 13. 옛 저장 (영입 이야기 중) — 게으른 이전
  {
    const d6 = S().day + 1;
    day(d6);
    const cs = cap('purifier', { status: 'pursuing', ch: 1, pAt: d6 - 5, evAt: d6 + 2 });
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (옛 저장 이전)');
    check(cs.tAt === d6 && cs.tp === 0 && cs.evAt === undefined && cs.ch === 1 && cs.status === 'pursuing' && G8.capTrialSpec('purifier').last, '13 evAt·ch 1 옛 저장 → 마지막 시험부터 (evAt 지움)');
    check(logHas(/정화의 불꽃|의 영입 이야기가 영입 시험으로 바뀌었습니다 — 「묘지 언덕의 화장터」부터/, d6), '13 이전 일지');
    cs.status = 'locked';
    // 옛 갈림길 hold
    Object.values(S().captains).forEach((c) => { if (c.status === 'joined' && c !== S().captains.windhunter && c !== S().captains.archmagus) c.status = 'lost'; });   // 향로 척후(censer)는 거인의 피의 맞수
    const A = cap('saintknight', { status: 'pursuing', ch: 1, pAt: d6 - 9, evAt: d6 - 1, hold: d6 - 1 }), Bt = cap('titan', { status: 'pursuing', ch: 1, pAt: d6 - 8, evAt: d6 + 3 });
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (옛 hold 저장)');
    check(A.tClr === d6 - 1 && A.hold === d6 - 1 && A.status === 'pursuing' && Bt.tAt === d6 && Bt.evAt === undefined, '13 옛 hold → tClr = hold (기다림), 맞수는 시험으로');
    S().pendingReports = [];
    check(G8.capEventJoin('saintknight') === true && A.status === 'joined' && Bt.status === 'lost', '13 옛 hold 단추로 합류');
    const j = repOf('saintknight', /합류/);
    check(!!j && eq(j.lines, [...V(B8, 'CAPTAINS.saintknight.chapters[1].trialAfter'), ...V(B8, 'CAPTAINS.saintknight.join')]) && none(/출격 없이/), '13 결과 줄 없는 합류 = 마지막 장 시험 판 뒤(trialAfter, L4) + 합류 대사');
    // capStory 의뢰가 남은 옛 저장: 그 장은 의뢰로 끝낸 뒤 시험
    const cs3 = cap('siegemaster', { status: 'pursuing', ch: 0, pAt: d6 - 5, evAt: d6 - 1 });
    S().contracts.push({ id: 'old', capStory: { key: 'siegemaster', ch: 0 }, title: '옛 영입 의뢰', province: 'valen', type: 'hunt', level: 9 });
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (capStory 남은 옛 저장)');
    win(K('valen', 'hunt', bold, '발렌 토벌'), d6, bold);
    check(cs3.ch === 0 && cs3.tAt === undefined && !cs3.tp, '13 게시된 capStory 가 있으면 시험을 시작하지 않고 세지도 않는다');
    S().contracts = S().contracts.filter((c) => c.id !== 'old');
    cs3.ch = 1;   // completeCaptainChapter 가 장을 넘김
    day(d6 + 1);
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (capStory 끝난 다음 날)');
    check(cs3.ch === 1 && cs3.tAt === d6 + 1 && G8.capTrialSpec('siegemaster').last, '13 의뢰가 끝난 다음 날 마지막 시험 시작');
    cs3.status = 'locked';
    // 장을 다 들은 pursuing (비정상) → 합류
    const cs4 = cap('pirateking', { status: 'pursuing', ch: 2, pAt: d6 - 3, evAt: d6 });
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (ch ≥ n)');
    check(cs4.status === 'joined', '13 ch ≥ n pursuing → 합류');
  }
  // 14. 합류 굴림은 소금 — 같은 저장·같은 날이면 같은 대장, 저장·불러오기 가운데에 끼워도 같음
  {
    const s = S(), cs = cap('purifier', { status: 'pursuing', ch: 1, pAt: s.day, tAt: s.day, tp: 0 });
    const pc = V(B8, 'CAPTAINS.purifier.chapters[1]');
    s.pendingReports = [];
    const snap = JSON.stringify(s);
    const run = (reload) => {
      G8.state = JSON.parse(snap);
      for (let d = 1; d <= 2; d++) {
        if (reload) { G8.save(); G8.load(); }
        G8.state.day++;
        if (d === 2) win(K(pc.province, pc.type, bold, '화장터 방어'), G8.state.day - 1, bold);
        noRandom(B8, () => G8.checkCaptains(), `checkCaptains (소금 ${reload ? '불러오기' : '그대로'})`);
      }
      const m = G8.state.mercs.find((x) => x.cap === 'purifier');
      return m ? JSON.stringify(m) : null;
    };
    const a = run(false), b = run(true);
    check(!!a && a === b, '14 합류 대장이 저장·불러오기와 무관하게 같다 (소금 0x6a6f69)');
    void cs;
  }
  // 「속삭임 끊기」는 대상이 아니다: 'foe' 대장·c.tbRecruit 의뢰는 그대로
  {
    const s = S(), cs = s.captains.archmagus;
    Object.assign(cs, { status: 'foe', was: 'challenge', ch: 0 });
    const c = { id: 'tb', tbRecruit: 'archmagus', title: '속삭임 끊기' };
    s.contracts.push(c);
    G8.checkCaptains();
    check(cs.status === 'foe' && cs.evAt == null && cs.tAt == null && s.contracts.includes(c), '「속삭임 끊기」 의뢰·부장 대장은 건드리지 않는다');
    check(!G8.capTrialPlain({ ...c, province: 'wheat', type: 'hunt' }) && !G8.capTrialPlain({ tbHero: 0 }) && !G8.capTrialPlain({ tbLead: 1 }) && G8.capTrialPlain({ relief: 1 }) && G8.capTrialPlain({ capPity: 1 }), '「속삭임 끊기」·영웅 갈래는 시험에 세지 않는다 (구호·보장 카드는 셈)');
    s.contracts = s.contracts.filter((x) => x !== c);
  }
  G8.rankIndex = rk;
}
// 끈 판(시험판 조합)은 그대로: 영웅은 랭크가 되면 바로 오고, 과제 달성은 capStory 영입 의뢰
{
  const Bo = boot({ unit: true, pace: true }, 89);
  const Go = Bo.G;
  Go.newGame('battle');
  Go.chooseStarter(V(Bo, 'STARTER_CAPTAINS')[0]);
  const so = Go.state;
  Go.rankIndex = () => 4;
  so.heroPool = ['kai']; so.heroAt = { kai: 1 };
  Go.checkHeroes();
  check(so.heroes.kai.appeared && so.heroes.kai.eligible === undefined && so.recruits.some((m) => m.hero === 'kai') && !so.scout, '끈 판: 영웅이 바로 오고 eligible·s.scout 없음');
  const f = Go.challengeOf;
  // 다른 대장은 과제를 못 이룬 채로 (영입 자리 — 먼저 찾아온 대장이 있으면 warlord 가 차례를 기다린다)
  Go.challengeOf = function (k) { return k === 'warlord' ? { name: '시험', conds: [], ok: true, dead: false } : k === 'frostjarl' ? f.call(this, k) : { name: '-', conds: [], ok: false, dead: false }; };
  so.phases.mid2 = 'open'; so.captains.warlord.status = 'challenge';
  Go.checkCaptains();
  const cs = so.captains.warlord;
  check(cs.status === 'pursuing' && cs.evAt === undefined && cs.pAt === undefined && cs.tAt === undefined && so.contracts.some((c) => c.capStory && c.capStory.key === 'warlord'), '끈 판: 과제 달성 → capStory 영입 의뢰 (evAt·tAt 없음)');
  check(!Go.capTrialOn() && !Go.capTrialHit({ province: 'wheat', type: 'hunt', level: 9 }).length, '끈 판: 영입 시험 꺼짐');
  so.captains.frostjarl.status = 'challenge'; so.factions.north.standing = 30;
  Go.checkCaptains();
  check(so.captains.frostjarl.status === 'challenge' && so.captains.frostjarl.wait === so.day && so.captains.frostjarl.ready === undefined, '끈 판: 소문 대장도 스카우트 없이 — 영입 중인 대장이 있으면 차례를 기다린다');
  so.captains.warlord.status = 'joined';
  so.day++;
  Go.checkCaptains();
  check(so.captains.frostjarl.status === 'pursuing' && so.captains.frostjarl.wait === undefined && so.captains.frostjarl.ready === undefined, '끈 판: 자리가 비면 소문 대장이 바로 찾아온다');
}

// 15. mode 'story' (진단 짝 — 옛 영입 이야기 first 3 · gap 4, +7일 합류) 가 그대로 돈다
{
  const B9 = boot({ unit: true, pace: true, scout: { on: true, capEvent: { mode: 'story' } } }, 90);
  const G9 = B9.G;
  G9.newGame('battle');
  G9.chooseStarter(V(B9, 'STARTER_CAPTAINS')[0]);
  G9.rankIndex = () => 1;
  const s = G9.state, C = V(B9, 'CAPTAINS.warlord'), cs = s.captains.warlord;
  check(G9.capEventOn() && !G9.capTrialOn(), "mode 'story': 영입 시험 꺼짐");
  s.phases.mid2 = 'open';
  cs.status = 'challenge'; cs.open = s.day;
  const f = G9.challengeOf;
  G9.challengeOf = function (k) { return k === 'warlord' ? { name: '시험 과제', conds: [], ok: true, dead: false } : f.call(this, k); };
  s.pendingReports = [];
  const d0 = s.day;
  noRandom(B9, () => G9.checkCaptains(), "checkCaptains (story 과제 달성)");
  check(cs.status === 'pursuing' && cs.evAt === d0 + 3 && cs.pAt === d0 && cs.tAt === undefined, `story: 과제 달성 → 3일 뒤 이야기 (evAt ${cs.evAt})`);
  check(s.pendingReports.some((r) => r.captain === 'warlord' && /3일 뒤 첫 영입 이야기/.test(r.foot)), 'story: 소개 대화 foot');
  const steps = [];
  for (let d = 1; d <= 8; d++) {
    s.day = d0 + d; s.pendingReports = [];
    noRandom(B9, () => G9.checkCaptains(), `story 날 +${d}`);
    steps.push(`${cs.status}:${cs.ch}`);
    if (d === 3) {
      const r = s.pendingReports.find((x) => x.captain === 'warlord');
      const ch = C.chapters[0];
      check(!!r && r.title === ch.title && r.lines.length === ch.before.length + ch.after.length + 1 && eq(r.lines.slice(-ch.after.length), ch.after)   // L4: 이야기 판은 trialAfter 가 아니라 after
        && /「변경의 오크 군단」 — 길드가 길잡이와 일손, 보급을 대 주었고, 가르마크가 앞장서서 오크를 쓰러뜨렸습니다\./.test(r.lines[ch.before.length][1]) && r.foot === '가르마크 영입 이야기 1/2 — 4일 뒤 다음 이야기', `story 1장 대화 · ${r && r.foot}`);
      check(G9.capEventLeft('warlord') === 4, 'story: 다음 이야기까지 4일');
    }
    if (d === 7) {
      const r = s.pendingReports.find((x) => x.captain === 'warlord' && /합류/.test(x.title));
      check(!!r && r.lines.length === C.chapters[1].before.length + C.chapters[1].after.length + 1 + C.join.length
        && eq(r.lines.slice(-C.join.length - C.chapters[1].after.length, -C.join.length), C.chapters[1].after), 'story: 합류 대화 = 2장 앞·다리·뒤 + 합류 대사');
    }
  }
  check(eq(steps, ['pursuing:0', 'pursuing:0', 'pursuing:1', 'pursuing:1', 'pursuing:1', 'pursuing:1', 'joined:2', 'joined:2']), `story 흐름 (과제 + 3일 1장, + 7일 합류) ${JSON.stringify(steps)}`);
  check(!s.contracts.some((c) => c.capStory) && !G9.capTrialHit({ province: 'wheat', type: 'hunt', level: 9 }).length, 'story: capStory 의뢰 없음 · 시험 표시 없음');
}

// ───── 16. 영입 자리 (주인 12-08 「대장 영입이 진행중일 때 다른 대장이 등장할 일 없게」 — 한 번에 한 대장만 'pursuing') ─────
// 차례를 기다리는 대장 cs.wait · 기한 멈춤 · 영입이 끝난 다음 날 방문 · 순서 · 기다리다 이룰 수 없게 됨 · 소문 대장 · 맞수 갈림길 「…의 시험 받기」 · 옛 저장 둘 이상 pursuing · 끈 판
{
  const Bq = boot({ unit: true, pace: true, scout: true }, 93);
  const Gq = Bq.G;
  Gq.newGame('battle');
  Gq.chooseStarter(V(Bq, 'STARTER_CAPTAINS')[0]);
  Gq.rankIndex = () => 4;
  const s = Gq.state, starters = V(Bq, 'STARTER_CAPTAINS');
  Object.keys(s.phases).forEach((k) => { s.phases[k] = 'open'; });
  const cap = (k, o) => { const cs = s.captains[k]; Object.keys(cs).forEach((f) => { if (f !== 'phase') delete cs[f]; }); Object.assign(cs, { ch: 0 }, o); return cs; };
  Object.keys(s.captains).forEach((k) => { if (!starters.includes(k)) cap(k, { status: 'locked' }); });
  // want[k]: 'ok' | 'no' | 'dead' (없으면 진짜 과제 판정)
  const want = {}, f0 = Gq.challengeOf;
  Gq.challengeOf = function (k) {
    const w = want[k];
    if (!w) return f0.call(this, k);
    return { name: `과제 ${k}`, conds: w === 'dead' ? [{ ok: false, dead: true, text: '세력 멸망' }] : [], ok: w === 'ok', dead: w === 'dead' };
  };
  const day = (d) => { s.day = d; s.pendingReports = []; };
  const capReps = () => s.pendingReports.filter((r) => r.captain && r.special === 'dialog');
  const logHas = (re, d) => s.log.some((l) => (d == null || l.day === d) && re.test(l.text));
  const run = (msg) => noRandom(Bq, () => Gq.checkCaptains(), `checkCaptains (${msg})`);
  const C = (k) => V(Bq, `CAPTAINS.${k}`);
  // a. 같은 판정에서 둘이 과제를 이룸 → 먼저(키 순서) 한 명만 찾아오고 다른 한 명은 기다림 — 대장 대화 하나
  const d0 = s.day + 1;
  day(d0);
  cap('windhunter', { status: 'challenge', open: d0 }); cap('shadowlord', { status: 'challenge', open: d0 });
  want.windhunter = 'ok'; want.shadowlord = 'ok';
  run('둘이 함께 달성');
  const W = s.captains.windhunter, SL = s.captains.shadowlord;
  check(W.status === 'pursuing' && SL.status === 'challenge' && SL.wait === d0 && capReps().length === 1 && capReps()[0].captain === 'windhunter', `a 한 명만 찾아옴 · 다른 한 명은 wait ${JSON.stringify(SL)} · 대화 ${capReps().length}`);
  check(logHas(/^영입 과제 「과제 shadowlord」 달성 — .* 모로는 나린의 영입이 끝나면 길드를 찾아옵니다\.$/, d0) && s.log.filter((l) => /과제 shadowlord/.test(l.text)).length === 1, `a 기다림 일지 한 줄 ${(s.log.find((l) => /과제 shadowlord/.test(l.text)) || {}).text}`);
  check(Gq.capWaitText('shadowlord') === '대기 — 나린의 영입이 끝나면 찾아옵니다' && eq(Gq.capQueue(), ['shadowlord']), `a 카드 글 ${Gq.capWaitText('shadowlord')}`);
  // b. 다음 날 또 한 명 → 줄 뒤에 / 기다리는 대장은 조건이 깨져도 그대로
  day(d0 + 1);
  cap('bard', { status: 'challenge', open: d0 }); want.bard = 'ok'; want.shadowlord = 'no';
  run('셋째 달성');
  check(s.captains.bard.wait === d0 + 1 && SL.wait === d0 && SL.status === 'challenge' && capReps().length === 0 && eq(Gq.capQueue(), ['shadowlord', 'bard']), `b 순서 = 처음 이룬 날 ${JSON.stringify(Gq.capQueue())}`);
  check(Gq.capWaitText('bard') === '대기 — 앞서 기다리는 대장 1명 다음으로 찾아옵니다' && logHas(/앞서 기다리는 대장 1명 다음으로 길드를 찾아옵니다\.$/, d0 + 1), `b 둘째 차례 글 ${Gq.capWaitText('bard')}`);
  // c. 기한 멈춤 (나린 「질풍 같은 성장」 window): 공개 후 기한이 지나도 기다리는 대장은 dead 가 아니다
  {
    const D = V(Bq, "CAPTAIN_CHALLENGES.windhunter.conds.find((c) => c.t === 'window')"), Dd = Gq.repMul && Gq.repMul() !== 1 && D.dRep != null ? D.dRep : D.d;
    const snapW = JSON.stringify(W);
    Object.assign(W, { status: 'challenge', open: d0 - Dd - 10, wait: d0 - Dd - 5 });
    const ev = Gq.evalCond(D, 'windhunter');
    check(ev.ok && !ev.dead && /기한 멈춤/.test(ev.text), `c window 는 이룬 날에 멈춤 ${JSON.stringify(ev)}`);
    delete W.wait;
    const ev2 = Gq.evalCond(D, 'windhunter');
    check(!ev2.ok && ev2.dead, 'c 기다리지 않는 대장은 기한이 지나면 dead (그대로)');
    Object.keys(W).forEach((f) => delete W[f]); Object.assign(W, JSON.parse(snapW));
    // 진짜 판정으로 기다리는 대장 (모로 「도박꾼의 눈」 — 지금 못 채움): checkCaptains 가 떠나보내지 않는다
    delete want.shadowlord;
    run('기다림 — 진짜 판정');
    check(!f0.call(Gq, 'shadowlord').ok && SL.status === 'challenge' && SL.wait === d0, 'c 진짜 판정이 ok 가 아니어도 기다리는 대장은 그대로');
    want.shadowlord = 'no';
  }
  // d. 영입이 끝난 날은 아무도 찾아오지 않고, 다음 날 가장 먼저 기다린 대장 한 명
  day(d0 + 2);
  Gq.captainJoin('windhunter');
  check(W.status === 'joined' && s.capFreeDay === d0 + 2, 'd 합류 → capFreeDay 오늘');
  run('합류한 날');
  check(SL.status === 'challenge' && SL.wait === d0 && capReps().length === 1 && /합류/.test(capReps()[0].title), `d 합류한 날은 합류 대화만 (${capReps().map((r) => r.title)})`);
  day(d0 + 3);
  run('다음 날 방문');
  const fr = capReps();
  check(SL.status === 'pursuing' && SL.wait === undefined && SL.pAt === d0 + 3 && fr.length === 1 && fr[0].captain === 'shadowlord' && eq(fr[0].lines, [...C('shadowlord').intro, ...C('shadowlord').chapters[0].before]),
    `d 다음 날 기다린 대장이 같은 길로 (소개 + 시험 1) ${JSON.stringify(SL)}`);
  check(logHas(/^영입 과제 「과제 shadowlord」 달성! .*모로가 길드를 찾아와 영입 시험을 냈습니다/, d0 + 3) && s.captains.bard.status === 'challenge' && s.captains.bard.wait === d0 + 1, 'd 방문 일지 · 나머지는 그대로 기다림');
  // e. 기다리다 이룰 수 없게 됨 → 떠남 (wait 지움)
  day(d0 + 4);
  want.bard = 'dead';
  run('기다리다 dead');
  check(s.captains.bard.status === 'lost' && s.captains.bard.wait === undefined && s.captains.bard.why === '세력 멸망' && logHas(/영입 과제를 이룰 수 없게 되었습니다\. \(세력 멸망\)/, d0 + 4), 'e 기다리던 대장이 이룰 수 없게 되면 떠남');
  // f. 소문 대장: 찾은 뒤에만 기다림 · 기다리는 동안 조건이 깨져도 ready·found 그대로 (capScoutUnready 를 타지 않음)
  {
    const fj = cap('frostjarl', { status: 'challenge', open: d0 + 4 });
    want.frostjarl = 'ok';
    day(d0 + 5);
    run('소문 대장 찾기 전');
    check(fj.status === 'challenge' && fj.ready === d0 + 5 && fj.wait === undefined, 'f 찾기 전에는 ready 만 (기다림 아님)');
    fj.found = d0 + 6;
    day(d0 + 6);
    run('소문 대장 찾음 — 자리 참');
    check(fj.status === 'challenge' && fj.wait === d0 + 6 && fj.ready === d0 + 5 && capReps().length === 0, `f 찾았지만 모로가 영입 중 → 기다림 ${JSON.stringify(fj)}`);
    want.frostjarl = 'no';
    day(d0 + 7);
    run('소문 대장 기다리다 조건 깨짐');
    check(fj.status === 'challenge' && fj.wait === d0 + 6 && fj.ready === d0 + 5 && fj.found === d0 + 6, 'f 기다리는 소문 대장은 조건이 깨져도 ready·found·wait 그대로');
    check(Gq.scoutOn() && Gq.capScoutLine('frostjarl') === '' && Gq.capWaitText('frostjarl') === '대기 — 모로의 영입이 끝나면 찾아옵니다', `f 현황판 줄 ${Gq.capWaitText('frostjarl')}`);
    cap('frostjarl', { status: 'locked' }); delete want.frostjarl;
  }
  // g. 맞수 갈림길 (성광의 기사 saintknight ↔ 거인의 피 titan): 마지막 시험을 통과했는데 맞수가 차례를 기다림 → 멈춤 · 갈림길
  cap('shadowlord', { status: 'locked' });
  Object.keys(want).forEach((k) => delete want[k]);
  const dg = d0 + 10;
  day(dg);
  const nK = C('saintknight').chapters.length;
  cap('saintknight', { status: 'pursuing', ch: nK - 1, pAt: dg - 9, tAt: dg - 1, tp: 1, tDone: dg });
  cap('titan', { status: 'challenge', open: dg - 3, wait: dg - 2, gb: Gq.gambleBase() });
  check(Gq.capTrialPassWay('saintknight') === 'fork', 'g 통과 전 안내: 기다리는 맞수가 있으면 갈림길');
  check(/^대기 — 맞수 .+[이가] 마지막 시험을 통과하면 갈림길에서 한 명을 고릅니다$/.test(Gq.capWaitText('titan')), `g 맞수가 시험 중일 때 기다리는 맞수 카드 글 (D1) ${Gq.capWaitText('titan')}`);
  run('마지막 시험 통과 · 맞수 대기');
  const A = s.captains.saintknight, Bt = s.captains.titan, forks = s.pendingReports.filter((r) => r.fork);
  check(A.status === 'pursuing' && A.hold === dg && A.tClr === dg && Bt.status === 'challenge' && Bt.wait === dg - 2, `g 통과한 대장이 멈춤, 맞수는 그대로 기다림 ${JSON.stringify(A)}`);
  check(forks.length === 1 && eq(forks[0].fork, ['saintknight']) && forks[0].capFork === 1 && /영입 차례를 기다리는/.test(forks[0].lines[0][1]) && /의 시험을 받을 수도/.test(forks[0].lines[1][1]), `g 갈림길 대화 ${forks.length && JSON.stringify(forks[0].lines)}`);
  check(eq(Gq.capEventForks(), [['saintknight']]) && eq(Gq.capQueuedRivals('saintknight'), ['titan']) && /떠납니다/.test(Gq.capTrialDepartureText('saintknight')) && Gq.capEventBotPick() === 'saintknight', 'g 접수대 무리 · 맞수 · 봇은 맞이하기 (옛 기본)');
  check(/^대기 — 갈림길 — 마지막 시험을 통과한 맞수 .+[과와] 둘 중 한 명만 맞이합니다$/.test(Gq.capWaitText('titan')), `g 멈춘 뒤 기다리는 맞수 카드 글 (D1) ${Gq.capWaitText('titan')}`);
  run('멈춘 다음 날 같은 판정');
  check(A.hold === dg && A.status === 'pursuing' && !s.pendingReports.filter((r) => r.fork).slice(1).length, 'g 정할 때까지 멈춘 채 (자동 합류 없음)');
  const snap = JSON.stringify(s);
  // g1. 맞이하기: 합류 · 기다리던 맞수는 그 순간 떠남
  check(Gq.capEventJoin('saintknight') === true && A.status === 'joined' && Bt.status === 'lost' && Bt.wait === undefined && /동시 영입 불가/.test(Bt.why), `g1 맞이하기 → 맞수 떠남 (${Bt.status} ${Bt.why})`);
  // g2. 「성광의 기사를 보내고 거인의 피의 시험 받기」: 앞 대장은 떠나고 맞수가 다음 날 (먼저 기다린 대장보다 먼저) 찾아온다
  Gq.state = JSON.parse(snap);
  const S2 = () => Gq.state;
  Object.assign(S2().captains.pilgrim, { status: 'challenge', open: dg - 20, wait: dg - 10 });
  want.pilgrim = 'ok';
  check(Gq.capTrialPass('titan', 'saintknight') === false && Gq.capTrialPass('saintknight', 'pilgrim') === false, 'g2 멈춘 대장·기다리는 맞수만');
  check(noRandom(Bq, () => Gq.capTrialPass('saintknight', 'titan'), 'capTrialPass') === true, 'g2 시험 받기');
  const A2 = S2().captains.saintknight, B2 = S2().captains.titan;
  check(A2.status === 'lost' && A2.hold === undefined && A2.why === `${C('titan').name}의 시험을 받기로 함` && B2.status === 'challenge' && S2().capNext === 'titan' && S2().capFreeDay === dg, `g2 앞 대장 떠남 · capNext ${JSON.stringify(A2)}`);
  check(S2().log.some((l) => /길드가 .*의 시험을 받기로 하자 길을 떠났습니다\. .*다음 날 길드를 찾아옵니다\.$/.test(l.text)), 'g2 일지');
  check(eq(Gq.capQueue(), ['titan', 'pilgrim']), `g2 차례: 고른 맞수가 맨 앞 ${JSON.stringify(Gq.capQueue())}`);
  S2().pendingReports = [];
  noRandom(Bq, () => Gq.checkCaptains(), 'checkCaptains (고른 날)');
  check(B2.status === 'challenge' && !S2().pendingReports.some((r) => r.captain), 'g2 고른 날은 아무도 찾아오지 않음');
  S2().day = dg + 1; S2().pendingReports = [];
  noRandom(Bq, () => Gq.checkCaptains(), 'checkCaptains (다음 날)');
  check(B2.status === 'pursuing' && B2.wait === undefined && S2().capNext === undefined && S2().captains.pilgrim.status === 'challenge' && S2().captains.pilgrim.wait === dg - 10
    && S2().pendingReports.filter((r) => r.captain).length === 1, `g2 다음 날 고른 맞수가 찾아옴 · 먼저 기다린 대장은 그 뒤 ${JSON.stringify(B2)}`);
  delete want.pilgrim;
  // h. 옛 저장 — 이미 둘이 pursuing: 둘 다 그대로 (벌 없음), 둘 다 끝날 때까지 새 대장은 기다림
  Gq.state = JSON.parse(snap);
  const s3 = Gq.state;
  Object.keys(s3.captains).forEach((k) => { if (!starters.includes(k) && s3.captains[k].status !== 'locked') s3.captains[k] = { status: 'locked', ch: 0, phase: s3.captains[k].phase }; });
  const dh = dg + 20;
  s3.day = dh;
  Object.assign(s3.captains.warlord, { status: 'pursuing', ch: 0, pAt: dh - 3, tAt: dh - 3, tp: 0 });
  Object.assign(s3.captains.siegemaster, { status: 'pursuing', ch: 0, pAt: dh - 2, tAt: dh - 2, tp: 0 });
  Object.assign(s3.captains.bard, { status: 'challenge', open: dh - 1 });
  want.bard = 'ok';
  s3.pendingReports = [];
  noRandom(Bq, () => Gq.checkCaptains(), 'checkCaptains (옛 저장 둘)');
  check(s3.captains.warlord.status === 'pursuing' && s3.captains.siegemaster.status === 'pursuing' && s3.captains.bard.wait === dh, 'h 옛 저장 둘 다 그대로 · 새 대장은 기다림');
  s3.captains.warlord.status = 'joined';
  s3.day = dh + 2;
  noRandom(Bq, () => Gq.checkCaptains(), 'checkCaptains (하나 끝남)');
  check(s3.captains.bard.status === 'challenge', 'h 하나가 남아 있으면 아직 기다림');
  s3.captains.siegemaster.status = 'joined';
  s3.day = dh + 3;
  noRandom(Bq, () => Gq.checkCaptains(), 'checkCaptains (둘 다 끝남)');
  check(s3.captains.bard.status === 'pursuing', 'h 둘 다 끝나면 찾아옴');
  // i. 저장 왕복: cs.wait·capNext·capFreeDay 가 그대로
  Object.assign(s3.captains.pilgrim, { status: 'challenge', open: dh, wait: dh + 3 });
  s3.capNext = 'pilgrim'; s3.capFreeDay = dh + 3;
  Gq.save(); Gq.load();
  check(Gq.state.captains.pilgrim.wait === dh + 3 && Gq.state.capNext === 'pilgrim' && Gq.state.capFreeDay === dh + 3, 'i 저장 왕복');
  Gq.challengeOf = f0;
}
// 영입 자리 — 끈 판(영입 의뢰)도 한 번에 한 명. 기다리던 맞수는 앞 대장이 합류하면 떠난다 (옛 apart 규칙 그대로)
{
  const Bo = boot({ unit: true, pace: true }, 94);
  const Go = Bo.G;
  Go.newGame('battle');
  Go.chooseStarter(V(Bo, 'STARTER_CAPTAINS')[0]);
  Go.rankIndex = () => 4;
  const so = Go.state, starters = V(Bo, 'STARTER_CAPTAINS');
  Object.keys(so.phases).forEach((k) => { so.phases[k] = 'open'; });
  Object.keys(so.captains).forEach((k) => { if (!starters.includes(k)) so.captains[k] = { status: 'locked', ch: 0, phase: so.captains[k].phase }; });
  Object.assign(so.captains.saintknight, { status: 'pursuing', ch: 0 });
  Object.assign(so.captains.titan, { status: 'challenge', open: so.day, gb: Go.gambleBase() });
  const f = Go.challengeOf;
  Go.challengeOf = function (k) { return k === 'titan' && so.captains.titan.wait == null ? { name: '시험', conds: [], ok: true, dead: false } : f.call(this, k); };
  Go.checkCaptains();
  check(so.captains.titan.status === 'challenge' && so.captains.titan.wait === so.day && so.contracts.filter((c) => c.capStory).length === 1, '끈 판: 맞수가 영입 의뢰 중이면 기다림 (영입 의뢰는 앞 대장 것만)');
  {
    const ln = (so.log.find((l) => /달성 — .*우르그/.test(l.text)) || so.log.find((l) => /^영입 과제 「시험」 달성 — /.test(l.text)) || {}).text || '';
    const SK = V(Bo, 'CAPTAINS.saintknight.name');
    check(new RegExp(`^영입 과제 「시험」 달성 — .+[은는] 차례를 기다립니다\\. 맞수 ${SK}[이가] 합류하면 떠납니다\\.$`).test(ln) && !/영입이 끝나면/.test(ln), `끈 판: 맞수가 영입 중이면 「찾아옵니다」가 아니라 떠난다고 알림 (D1) ${ln}`);
    check(Go.capWaitText('titan') === `대기 — 맞수 ${SK}${V(Bo, `josa(${JSON.stringify(SK)}, '이', '가')`)} 합류하면 떠납니다`, `끈 판 카드 글 (D1) ${Go.capWaitText('titan')}`);
  }
  Go.captainJoin('saintknight');
  so.day++;
  Go.checkCaptains();
  check(so.captains.titan.status === 'lost' && /동시 영입 불가/.test(so.captains.titan.why), `끈 판: 앞 대장이 합류하면 기다리던 맞수는 떠남 (${so.captains.titan.why})`);
  Go.challengeOf = f;
}

// 영입 자리 — 봉인의 속삭임 (세계 2): 차례를 기다리는 대장은 부장으로 뽑히지 않고 (F2), 「속삭임 끊기」도 자리를 차지·차례를 기다린다 (G1)
{
  const Bw = boot({ unit: true, pace: true }, 95);
  const Gw = Bw.G;
  Gw.newGame('battle');
  Gw.chooseStarter(V(Bw, 'STARTER_CAPTAINS')[0]);
  Gw.rankIndex = () => 4;
  const sw = Gw.state, starters = V(Bw, 'STARTER_CAPTAINS'), N = (k) => V(Bw, `CAPTAINS.${k}.name`), T = V(Bw, 'WORLD.tiebreaker.news.recruit.title');
  sw.rep = 100000; sw.day = 100; sw.pendingReports = [];
  Object.keys(sw.phases).forEach((k) => { sw.phases[k] = 'open'; });
  const reset = (k, o) => { sw.captains[k] = Object.assign({ ch: 0, phase: sw.captains[k].phase }, o); return sw.captains[k]; };
  // F2: 소문 전 두 명(bard·pilgrim)만 빼고 모두 과제를 이루고 차례를 기다림 (warlord 가 영입 중) → 부장은 그 둘뿐
  const lt2 = ['bard', 'pilgrim'];
  Object.keys(sw.captains).forEach((k) => { if (!starters.includes(k)) reset(k, lt2.includes(k) ? { status: 'locked' } : { status: 'challenge', open: 90, wait: 99 }); });
  reset('warlord', { status: 'pursuing' });
  const tb = Gw.fireTiebreak('crown');
  const lts = (tb ? tb.heroes : []).filter((h) => h.kind === 'lt');
  check(!!tb && eq(lts.map((h) => h.cap).sort(), lt2) && lt2.every((k) => sw.captains[k].status === 'foe'), `F2 차례를 기다리는 대장은 부장 후보가 아니다 (${lts.map((h) => h.cap)})`);
  check(Object.keys(sw.captains).filter((k) => !starters.includes(k) && !lt2.includes(k) && k !== 'warlord').every((k) => sw.captains[k].status === 'challenge' && sw.captains[k].wait === 99), 'F2 기다리던 대장은 그대로 기다림');
  // F2: tbRestoreCaptain 은 cs.wait 을 남기지 않는다
  {
    const snapB = JSON.stringify(sw.captains.bard);
    Object.assign(sw.captains.bard, { was: 'challenge', wait: 42 });
    Gw.tbRestoreCaptain('bard');
    check(sw.captains.bard.status === 'challenge' && sw.captains.bard.wait === undefined && sw.captains.bard.open === sw.day, `F2 돌아온 대장에 차례 표시 없음 ${JSON.stringify(sw.captains.bard)}`);
    sw.captains.bard = JSON.parse(snapB);
  }
  // G1 준비: 다른 대장은 모두 소문 전으로, warlord 만 영입 중
  Object.keys(sw.captains).forEach((k) => { if (!starters.includes(k) && !lt2.includes(k)) reset(k, { status: 'locked' }); });
  reset('warlord', { status: 'pursuing' });
  const want = {}, f0 = Gw.challengeOf;
  Gw.challengeOf = function (k) { return want[k] ? { name: `과제 ${k}`, conds: [], ok: want[k] === 'ok', dead: false } : f0.call(this, k); };
  const hi = (k) => tb.heroes.findIndex((h) => h.cap === k), hB = tb.heroes[hi('bard')], hP = tb.heroes[hi('pilgrim')];
  const posted = (k) => sw.contracts.some((c) => c.tbRecruit === k);
  const tbReps = (k) => sw.pendingReports.filter((r) => r.special === 'dialog' && r.captain === k);
  const day = (d) => { sw.day = d; sw.pendingReports = []; };
  const logs = (d) => sw.log.filter((l) => l.day === d).map((l) => l.text);
  // a. 다른 대장이 영입 중일 때 영입 갈래를 고름 → 「속삭임 끊기」는 차례를 기다린다 (일지 한 줄, 의뢰·대화 없음)
  day(101);
  hB.status = 'beaten'; hB.level = 5;
  const ra = Gw.tiebreakReward(hi('bard'), 'recruit');
  check(!!ra && hB.branch === 'recruit' && hB.recruit === 101 && hB.wait === 101 && !posted('bard') && !tbReps('bard').length, `G1a 자리가 차 있으면 기다림 ${JSON.stringify(hB)}`);
  check(logs(101).filter((l) => new RegExp(N('bard')).test(l)).length === 1 && logs(101).some((l) => l.includes(`「${T}」 의뢰는 ${N('warlord')}의 영입이 끝나면 올라옵니다`)) && /영입이 끝나면 올라옵니다/.test(ra.notes.join(' ')),
    `G1a 일지 한 줄 ${logs(101).join(' | ')}`);
  check(Gw.tbFoeText('bard') === `대기 — 「${T}」 의뢰는 ${N('warlord')}의 영입이 끝나면 올라옵니다` && eq(Gw.capQueue(), ['bard']), `G1a 카드 글 ${Gw.tbFoeText('bard')}`);
  // b. 기다리는 동안: 하루가 지나도 의뢰가 올라오지 않고, 영입이 끝난 날도 그대로
  day(102);
  Gw.tiebreakDaily(); Gw.checkCaptains();
  check(hB.wait === 101 && !posted('bard'), 'G1b 기다리는 동안 「속삭임 끊기」 없음');
  Gw.captainJoin('warlord');
  Gw.tiebreakDaily(); Gw.checkCaptains();
  check(hB.wait === 101 && !posted('bard') && sw.capFreeDay === 102, 'G1b 영입이 끝난 날은 그대로 (다음 날)');
  // c. 다음 날 차례 → 의뢰·대화가 올라온다
  day(103);
  Gw.tiebreakDaily(); Gw.checkCaptains();
  check(hB.wait === undefined && posted('bard') && tbReps('bard').length === 1 && logs(103).some((l) => l.startsWith('차례가 되어')) && eq(Gw.capBusy(), ['bard']), `G1c 다음 날 「속삭임 끊기」 시작 ${JSON.stringify(hB)}`);
  // d. 「속삭임 끊기」 중이면 과제를 이룬 대장은 기다린다 (그 부장의 이름으로)
  reset('siegemaster', { status: 'challenge', open: 103 }); want.siegemaster = 'ok';
  Gw.checkCaptains();
  check(sw.captains.siegemaster.status === 'challenge' && sw.captains.siegemaster.wait === 103 && !sw.pendingReports.some((r) => r.captain === 'siegemaster'), 'G1d 「속삭임 끊기」가 자리를 차지 — 과제를 이룬 대장은 기다림');
  check(Gw.capWaitText('siegemaster') === `대기 — ${N('bard')}의 영입이 끝나면 찾아옵니다`, `G1d 기다리는 대장 카드 글 ${Gw.capWaitText('siegemaster')}`);
  // e. 둘째 부장이 그다음 날 영입 갈래 → 차례 뒤에 선다
  day(104);
  hP.status = 'beaten'; hP.level = 5;
  Gw.tiebreakReward(hi('pilgrim'), 'recruit');
  check(hP.wait === 104 && !posted('pilgrim') && eq(Gw.capQueue(), ['siegemaster', 'pilgrim']) && /^대기 — 「.+」 의뢰는 앞서 기다리는 대장 1명 다음으로 올라옵니다/.test(Gw.tbFoeText('pilgrim')), `G1e 순서 ${JSON.stringify(Gw.capQueue())} ${Gw.tbFoeText('pilgrim')}`);
  // f. 「속삭임 끊기」를 마침 → 합류한 날은 아무도, 다음 날 먼저 기다린 대장 한 명
  Gw.tbRecruitJoin('bard', Math.random);
  Gw.checkCaptains();
  check(sw.captains.bard.status === 'joined' && hB.joined === 104 && sw.captains.siegemaster.status === 'challenge' && hP.wait === 104, 'G1f 합류한 날은 그대로');
  day(105);
  Gw.tiebreakDaily(); Gw.checkCaptains();
  check(sw.captains.siegemaster.status === 'pursuing' && hP.wait === 104 && !posted('pilgrim'), 'G1f 다음 날 먼저 기다린 대장이 찾아오고 부장은 계속 기다림');
  const snap = JSON.stringify(sw);
  // g. 진행 중인 「속삭임 끊기」가 떠남으로 끝나도 자리가 빈다 (다음 날)
  sw.captains.siegemaster.status = 'joined'; sw.capFreeDay = 105;
  day(106);
  Gw.tiebreakDaily(); Gw.checkCaptains();
  check(hP.wait === undefined && posted('pilgrim') && eq(Gw.capBusy(), ['pilgrim']), 'G1g 차례가 된 둘째 부장');
  day(107);
  Gw.tbRecruitLeave(hP, 'siegemaster');
  check(hP.left === 107 && sw.capFreeDay === 107 && !posted('pilgrim') && !Gw.capBusy().length, `G1g 떠나면 자리가 빈 날 ${sw.capFreeDay}`);
  // h. 옛 저장: 대장 영입과 「속삭임 끊기」가 함께 진행 중이면 둘 다 그대로 (부장 의뢰도 그대로 올라온다)
  Gw.state = JSON.parse(snap);
  const s2 = Gw.state, tb2 = s2.tiebreak, hP2 = tb2.heroes.find((h) => h.cap === 'pilgrim');
  delete hP2.wait;
  s2.day = 106; s2.contracts = s2.contracts.filter((c) => !c.tbRecruit);
  Gw.tiebreakDaily(); Gw.checkCaptains();
  check(s2.captains.siegemaster.status === 'pursuing' && s2.contracts.some((c) => c.tbRecruit === 'pilgrim') && eq(Gw.capBusy().sort(), ['pilgrim', 'siegemaster']), 'G1h 옛 저장 둘 다 진행 그대로');
  // i. 저장 왕복: h.wait 그대로
  Gw.state = JSON.parse(snap);
  Gw.save(); Gw.load();
  check(Gw.state.tiebreak.heroes.find((h) => h.cap === 'pilgrim').wait === 104 && eq(Gw.capQueue(), ['pilgrim']), 'G1i 저장 왕복');
  Gw.challengeOf = f0;
}

// 영입 시험 판 (세계 2): 「속삭임 끊기」를 기다리는 부장은 갈림길에 끼지 않는다 — 시험 중인 맞수가 통과하면 바로 합류, 부장은 떠남. 글도 그렇게 (리뷰 D1)
{
  const Bt = boot({ unit: true, pace: true, scout: true }, 93), Gt = Bt.G;
  Gt.newGame('battle');
  Gt.chooseStarter(V(Bt, 'STARTER_CAPTAINS')[0]);
  Gt.rankIndex = () => 4;
  const st = Gt.state, starters = V(Bt, 'STARTER_CAPTAINS'), N = (k) => V(Bt, `CAPTAINS.${k}.name`), T = V(Bt, 'WORLD.tiebreaker.news.recruit.title');
  const J = (k, a, b) => V(Bt, `josa(${JSON.stringify(N(k))}, '${a}', '${b}')`);
  check(Gt.capTrialOn(), 'D1 영입 시험 판');
  st.rep = 100000; st.day = 100; st.pendingReports = [];
  Object.keys(st.phases).forEach((k) => { st.phases[k] = 'open'; });
  const nonst = Object.keys(st.captains).filter((k) => !starters.includes(k));
  const reset = (k, o) => { st.captains[k] = Object.assign({ ch: 0, phase: st.captains[k].phase }, o); return st.captains[k]; };
  const A = 'saintknight', Bk = 'liberator';
  check(Gt.apartRivals(Bk).includes(A), 'D1 준비: 카토 ↔ 엘리노어 맞수');
  nonst.forEach((k) => reset(k, { status: 'foe' }));
  reset(Bk, { status: 'locked' });
  reset(A, { status: 'challenge', open: st.day });
  const want = { [A]: 'ok' }, f0 = Gt.challengeOf;
  Gt.challengeOf = function (k) { return want[k] ? { name: `과제 ${k}`, conds: [], ok: want[k] === 'ok', dead: false } : f0.call(this, k); };
  Gt.checkCaptains();
  check(st.captains[A].status === 'pursuing' && eq(Gt.capBusy(), [A]), `D1 엘리노어 영입 시험 중 ${JSON.stringify(st.captains[A])}`);
  const tb = Gt.fireTiebreak();
  const i = tb ? tb.heroes.findIndex((h) => h.cap === Bk) : -1, h = i >= 0 ? tb.heroes[i] : null;
  check(!!h && h.kind === 'lt', 'D1 카토가 부장');
  st.day = 101; st.pendingReports = [];
  h.status = 'beaten'; h.level = 5;
  const res = Gt.tiebreakReward(i, 'recruit');
  const leave = `맞수 ${N(A)}${J(A, '이', '가')} 합류하면 떠납니다`;
  check(h.wait === 101 && Gt.tbFoeText(Bk) === `대기 — 「${T}」 의뢰는 ${N(A)}의 영입이 끝나면 올라옵니다 (${leave})`, `D1 카드 글: 갈림길이 아니라 떠남 ${Gt.tbFoeText(Bk)}`);
  const lines = [...((res && res.notes) || []), ...st.log.filter((l) => l.day === 101).map((l) => l.text)];
  check(lines.some((l) => l.includes(`(${leave})`)) && !lines.some((l) => /갈림길/.test(l)), `D1 알림·일지에 갈림길 없음 ${lines.join(' | ')}`);
  check(!['fork', 'feeFork'].includes(Gt.capTrialPassWay(A)) && !Gt.capQueuedRivals(A).length, `D1 시험 안내도 갈림길 아님 (${Gt.capTrialPassWay(A)})`);
  const snap = JSON.stringify(st);
  const r = Gt.capTrialClear(A, st.captains[A]);
  check(r && st.captains[A].status === 'joined' && !st.pendingReports.some((x) => x.fork || x.capFork), 'D1 통과하면 갈림길 없이 바로 합류');
  st.day = 102; st.pendingReports = [];
  Gt.tiebreakDaily(); Gt.checkCaptains();
  check(h.left === 102 && st.captains[Bk].status === 'lost', `D1 다음 날 부장은 떠남 (글 그대로) ${JSON.stringify(st.captains[Bk])}`);
  // 앞서 기다리는 맞수: 부장이 앞이면 「속삭임 끊기」가 먼저 올라오고 그가 합류하면 떠남 / 대장이 앞이면 부장은 그 대장이 합류하면 떠남
  Gt.state = JSON.parse(snap);
  const s2 = Gt.state;
  const R = Gt.apartRivals(Bk).find((k) => k !== A && s2.captains[k] && !s2.tiebreak.heroes.some((x) => x.cap === k));
  const X = nonst.find((k) => ![A, Bk, R].includes(k) && !Gt.apartRivals(Bk).includes(k) && !Gt.apartRivals(R).includes(k) && !s2.tiebreak.heroes.some((x) => x.cap === k));
  check(!!R && !!X, `D1 준비: 맞수 R=${R}, 다른 대장 X=${X}`);
  s2.captains[A].status = 'locked'; delete s2.captains[A].hold;
  s2.captains[X] = Object.assign({ ch: 0, phase: s2.captains[X].phase }, { status: 'pursuing' });
  s2.captains[R] = Object.assign({ ch: 0, phase: s2.captains[R].phase }, { status: 'challenge', open: 95, wait: 102 });
  check(eq(Gt.capBusy(), [X]) && eq(Gt.capQueue(), [Bk, R]), `D1 차례: 부장 다음 대장 ${JSON.stringify(Gt.capQueue())}`);
  check(Gt.capWaitText(R) === `대기 — 앞서 기다리는 맞수 ${N(Bk)}의 「${T}」 의뢰가 먼저 올라오고, ${N(Bk)}${J(Bk, '이', '가')} 합류하면 떠납니다`, `D1 부장 뒤 대장 카드 글 ${Gt.capWaitText(R)}`);
  s2.captains[R].wait = 100;
  check(eq(Gt.capQueue(), [R, Bk]) && Gt.tbFoeText(Bk) === `대기 — 「${T}」 의뢰는 앞서 기다리는 대장 1명 다음으로 올라옵니다 (앞서 기다리는 맞수 ${N(R)}${J(R, '이', '가')} 먼저 찾아오고, ${N(R)}${J(R, '이', '가')} 합류하면 떠납니다)`, `D1 대장 뒤 부장 카드 글 ${Gt.tbFoeText(Bk)}`);
  Gt.challengeOf = f0;
}

// ───── 17. CR: 대장 영입 소문 (기본 켬 — docs/plans/2026-12-09_captain_rumor_branch.md · 자세한 검사는 tools/sim/cap_rumor_test.js) ─────
{
  // 손잡이 기본값 · 기본판(스카우팅 아님)도 소문 판
  const Bd = boot({ rumor: true });
  const CR = V(Bd, 'CAP_RUMOR');
  check(CR.on === true && CR.p === 0.75 && CR.pity === 3 && CR.perDay === 1, `CAP_RUMOR 기본값 ${JSON.stringify(CR)}`);
  Bd.G.newGame('battle');
  check(Bd.G.state.capRumor === 1 && !Bd.G.state.scoutRule, '기본판 새 게임: s.capRumor = 1');
  check(!boot({}).ctx.Game.capRumorRulesOn(), '이 파일의 옛 절은 소문 끔 (CAPRUMOR_KNOBS {on:false})');
  // 스카우팅 판: 소문 대장 넷 특례 없음 · 스카우트 덧굴림은 조건을 채운 모든 대장 (capScoutP 표 그대로) · 하루 하나 · 세계 난수 없음
  const Br = boot({ unit: true, pace: true, scout: true, rumor: true }, 91), Gr = Br.G;
  Gr.newGame('battle');
  Gr.chooseStarter(V(Br, 'STARTER_CAPTAINS')[0]);
  const sr = Gr.state;
  check(sr.scoutRule === 1 && sr.capRumor === 1, '스카우팅 판도 s.capRumor = 1');
  Gr.rankIndex = () => 5;
  sr.pendingReports = [];
  Gr.checkCaptains();
  const f0 = Gr.challengeOf;
  Gr.challengeOf = function (k) { return { name: '시험 과제', conds: [], ok: k === 'frostjarl' || k === 'titan', dead: false }; };
  Object.values(sr.captains).forEach((cs) => { delete cs.ready; });
  sr.day = 40; sr.pendingReports = [];
  Gr.checkCaptains();
  check(sr.captains.frostjarl.ready === 40 && !sr.captains.frostjarl.found && Gr.capHidden('frostjarl') && eq(Gr.capScoutWaiting(), []) && Gr.capScoutLine('frostjarl') === '',
    '소문 판: 조건 채운 소문 대장은 숨은 채 굳고 넷 특례(capScoutWaiting·현황판 줄)는 없다');
  const P = (k, src, site) => Gr.capScoutP(k, src, site);
  check(eq([P('titan', 'home', 'home'), P('titan', 'hunt', 'hunt'), P('frostjarl', 'send', 'frostmarch'), P('frostjarl', 'send', 'silverwood')], [0.2, 0.8, 0.8, 0]),
    '덧굴림 확률: 본거지 0.2 · 대륙 수배 0.8 · 1장 지역 거점 0.8 · 다른 거점 0 (넷 밖의 대장도 같은 표)');
  sr.day = 41; sr.pendingReports = [];
  const pc = Gr.capScoutP; Gr.capScoutP = () => 1;
  const got = noRandom(Br, () => Gr.capScoutRoll('hunt', 'hunt', Gr.scoutWeek()), '소문 판 스카우트 덧굴림').filter(Boolean);
  const again = Gr.capScoutRoll('home', 'home', Gr.scoutWeek()).filter(Boolean);
  Gr.capScoutP = pc;
  const k = got[0], cs = sr.captains[k];
  check(got.length === 1 && !again.length && cs.rumor === 41 && cs.rs === 1 && !cs.found && cs.status === 'challenge', `덧굴림 하루 하나 · 소문(cs.rumor)이지 찾음(cs.found)이 아니다 ${JSON.stringify(got)}`);
  check(sr.scout.news.some((x) => x.t === 'cap' && x.key === k && /^대륙 수배 — .*머문다는 소문이 들려옵니다\.$/.test(x.text)), '금테 줄: 출처 — 공통 틀');
  sr.branches[cs.loc] = true;
  sr.day = 42; sr.pendingReports = [];
  Gr.checkCaptains();
  check(cs.met === 42 && cs.status === 'pursuing' && cs.tAt === 42, `지부 → 다음 날 영입 시험 (${cs.status})`);
  // Part B: 넷의 「까닭」 줄은 소문 대화에 그대로, 소식 카드·대장 카드는 소재지 줄 (capRumorLocText), 넷 특례 줄(capScoutLine)은 없음
  const other = k === 'frostjarl' ? 'titan' : 'frostjarl', co = sr.captains[other];
  sr.day = 43; sr.pendingReports = [];
  noRandom(Br, () => Gr.capRumorFound(other, 'scout', '대륙 수배'), '소문 찾음');
  const rp = sr.pendingReports.find((r) => r.captain === other);
  check(rp && rp.title === `소문 — ${V(Br, `CAPTAINS.${other}.title`)} ${V(Br, `CAPTAINS.${other}.name`)}` && (other === 'frostjarl' ? rp.lines.length === 2 && /겨울 파수 이야기를 들었다는 소문입니다/.test(rp.lines[1][1]) : rp.lines.length === 1),
    `소문 대화: 공통 틀 ${other === 'frostjarl' ? '+ 넷의 까닭 줄' : '(까닭 줄 없음)'}`);
  const lt = Gr.capRumorLocText(other), pn = V(Br, `PROVINCES.${co.loc}.name`);
  check(lt.startsWith(pn) && Gr.capScoutLine(other) === '' && Gr.capRumorPins().includes(co.loc) === !Gr.capContact(other), `소재지 줄 「${lt}」 · 넷 특례 줄 없음`);
  Gr.challengeOf = f0;
}

// 대장 풀: 고정 스카우팅 대장과 저장 왕복을 기본 켬에서 확인한다.
{
  const B = boot({ unit: true, pace: true, scout: true, rumor: true, pool: true }, 48), G = B.G;
  G.newGame('battle');
  const pool = G.state.capPool.slice();
  const scouts = V(B, 'SCOUT_RULES.capScout.keys');
  const phases = V(B, 'CAPTAIN_PHASES');
  check(pool.length === 20 && eq(phases.map((phase) => G.phaseCaptains(phase).length), [4, 5, 5, 6]),
    '대장 풀: 시기별 4/5/5/6명');
  check(scouts.every((key) => pool.includes(key)), '대장 풀: 소문 대장 넷 고정');
  const phaseKeys = phases.flatMap((phase) => phase.list);
  const absent = phaseKeys.filter((key) => !pool.includes(key));
  G.rankIndex = () => 5;
  G.checkCaptains();
  check(absent.every((key) => !G.state.captains[key] && !G.challengeOf(key))
    && pool.every((key) => G.apartRivals(key).every((rival) => G.inCapPool(rival))), '대장 풀: 명성 개방과 맞수에서 풀 밖 대장 제외');
  G.save();
  check(G.load() && eq(G.state.capPool, pool) && absent.every((key) => !G.state.captains[key]), '대장 풀: 저장 왕복에서 추출 결과 유지');
  delete G.state.capPool;
  G.save();
  check(G.load() && !G.capPoolOn() && phaseKeys.every((key) => G.state.captains[key]), '대장 풀: 구형 저장 시기 대장 30명 복원');
}

// ───── 12. 봇 한 판 (선택) ─────
if (process.argv.includes('--bot')) {
  const { execFileSync } = require('child_process');
  const env = { ...process.env, SIM_UNIT_KNOBS: '{"on":true}', SIM_PACE_KNOBS: '{"on":true}', SIM_SCOUT_KNOBS: '{"on":true}', SIM_JSON: '1' };
  let ok = true, out = '';
  try { out = execFileSync('node', [path.join(__dirname, 'bot.js'), '1', '120'], { env, encoding: 'utf8', maxBuffer: 1 << 26 }); } catch (e) { ok = false; out = String(e.stderr || e); }
  check(ok && out.trim().length > 0, `스카우팅 판 봇 120일이 돈다${ok ? '' : `: ${out.slice(0, 400)}`}`);
  const J = ok ? JSON.parse(out)[0].scout : null;
  check(!!J && J.hire > 0 && J.lastFill > 0, `봇이 지원자 목록에서 영입한다 (${J ? `영입 ${J.hire}, 마지막 채우기 D${J.lastFill}` : '-'})`);
}

console.log(`scout_test: ${checks - fails}/${checks} ok${fails ? `, ${fails} FAIL` : ''}`);
process.exit(fails ? 1 : 0);
