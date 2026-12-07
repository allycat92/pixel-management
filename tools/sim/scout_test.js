#!/usr/bin/env node
// 스카우팅 영입 P1 엔진 시험 (js/scout.js, docs/plans/2026-12-07_scouting_recruit.md §4.3·§4.4·§4.7·§4.8)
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

// 판 하나: knobs = { unit, pace, scout } (켜진 스위치), seed
function boot(knobs, seed = 7, extraPrelude = '') {
  const store = {};
  const rnd = mulberry(seed);
  const M = Object.create(Math);
  let calls = 0;
  M.random = () => { calls++; return rnd(); };
  const ctx = { localStorage: { setItem(k, v) { store[k] = v; }, getItem(k) { return store[k] == null ? null : store[k]; }, removeItem(k) { delete store[k]; } }, console, Math: M };
  vm.createContext(ctx);
  let pre = extraPrelude;
  if (knobs.unit) pre += 'var UNIT_KNOBS = {"on":true};\n';
  if (knobs.pace) pre += 'var PACE_KNOBS = {"on":true};\n';
  if (knobs.scout) pre += `var SCOUT_KNOBS = ${JSON.stringify(knobs.scout === true ? { on: true } : knobs.scout)};\n`;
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
  check(G.scoutRefreshCost() === 30 && G.scoutSendCost() === 69, 'D1 다시 수소문 30 · 숙련병 스카우트 69');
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
  check(s2.log.some((l) => l.day === 8 && /길드 접수대에 지원자 \d+명이, 상점에 새 물건이 들어왔습니다/.test(l.text)), '정산 일지가 사실 (지원자 n명)');
  check(!s2.log.some((l) => l.day === 8 && l.text === '길드 접수대에 새 지원자가, 상점에 새 물건이 들어왔습니다.'), '스카우팅 판에는 옛 문구가 없다');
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
