#!/usr/bin/env node
// 스카우팅 영입 P1·P1.5·P2 엔진 시험 (js/scout.js, docs/plans/2026-12-07_scouting_recruit.md §4.3·§4.4·§4.7·§4.8·§5·§7)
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
  check(eq(tx, ['천장 아래 훈련 경험치 +20%', '천장 아래 훈련 경험치 +10~20%', '부상 회복 +45% · 출정 피로 −12% (의무실과 합쳐 최대 50%)',
    '새 얼굴 결속도 −6 → −4 · 창설 결속도 20 → 25 · 카드 남은 날 +1일', '주간 지원자 +1명 · 숙련부터 띠 한 칸 좁게', '주간 지원자 +2명 · 띠 한 칸 좁게 · 숙련병 스카우트 +1명']), `효과 글 ${JSON.stringify(tx)}`);
  check(G.staffText('secretary', 0, 1) === '새 얼굴 결속도 −6 → −4~−2 · 창설 결속도 20 → 25~30 · 카드 남은 날 +1~2일' && G.staffText('secretary', 2).startsWith('새 얼굴 결속도 −6 → 0 · 창설 결속도 20 → 35'),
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
    check(/외부 용병단 시장 4곳/.test(V(Bs, 'FACILITIES.barracks.desc(4)')) && !/시장/.test(V(Bs, 'FACILITIES.tavern.desc(5)')), '스카우팅 판: 시장 줄은 사무실 설명에만');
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
    check(ss.log.some((l) => /의무관 medic2(이|가) 급료를 받지 못해 떠났습니다/.test(l.text)) && /스태프 주급 250 지급/.test(ss.log[0].text), '정산 일지');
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
    check(s5.log.some((l) => /스태프 주급 \d+ 지급/.test(l.text)), '120일: 스태프 정산 일지');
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
    check(G7.scoutRankLine().startsWith('랭크 C · 거점 2곳 · 스태프 숙련까지'), `K1 머리 줄: ${G7.scoutRankLine()}`);
    check(eq(G7.scoutLockedLines(), ['대륙 수배 — 랭크 B부터', '명인 스태프 — 랭크 B 대륙 수배부터', '거점 3곳 — 랭크 B부터']), `K1 잠긴 줄 ${JSON.stringify(G7.scoutLockedLines())}`);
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
      check(G7.scoutSiteInfo('silverwood').door === 'stop' && /^멈춤: /.test(G7.scoutSiteLine('silverwood')) && /멈춤/.test(G7.scoutSendBlock('silverwood')), `K3 평판 0 미만: 멈춤 (${G7.scoutSiteLine('silverwood')})`);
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
    check(G7.scoutHunt() === undefined && /랭크 B부터/.test(G7.scoutHuntBlock()), '대륙 수배: 랭크 C 에서는 막힘');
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

// ───── 15. (P2 엔진 B) 영웅 스카우트 등장 · 소문 대장 넷 · 대장 영입 이벤트 (§6.2·§6.4.1·§6.5) ─────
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
    check(/조건 충족 — 서리 변경 스카우트에서 소문을 찾는 중/.test(G8.capScoutLine('frostjarl')), `현황판 줄: ${G8.capScoutLine('frostjarl')}`);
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
    check(s.scout.news.some((x) => x.t === 'cap' && x.key === 'frostjarl' && /비요른이 길드의 겨울 수호 이야기를 들었다는 소문입니다/.test(x.text)), '소문 대장 금테 줄');
    s.pendingReports = [];
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (소문 대장 찾음)');
    check(cs.status === 'pursuing' && cs.pAt === s.day && cs.evAt === s.day + 3 && s.pendingReports.some((r) => r.captain === 'frostjarl' && r.lines === V(B8, 'CAPTAINS.frostjarl.intro')), '찾은 다음 checkCaptains 가 pursuing·소개 대화 (영입 이야기 3일 뒤)');
    // 굴림으로 찾기 (보장 없이)
    const cs2 = s.captains.khan;
    cs2.status = 'challenge'; cs2.ready = s.day; delete cs2.found;
    G8.capScoutP = () => 1;
    check(eq(noRandom(B8, () => G8.capScoutRoll('send', 'oasisroad', G8.scoutWeek()), '소문 대장 굴림'), ['khan']) && cs2.found === s.day && !cs2.pity, '굴림이 맞으면 찾음 (보장 표시 없음)');
    G8.capScoutP = P0;
    cs2.status = 'locked'; delete cs2.ready; delete cs2.found;
  }
  // ── 대장 영입 이벤트 (§6.4.1) ──
  const forceOk = (keys) => { const f = G8.challengeOf; G8.challengeOf = function (k) { return keys.includes(k) ? { name: '시험 과제', conds: [], ok: true, dead: false } : f.call(this, k); }; return () => { G8.challengeOf = f; }; };
  {
    const s = S(), C = V(B8, 'CAPTAINS.warlord'), cs = s.captains.warlord;
    s.phases.mid2 = 'open';
    cs.status = 'challenge'; cs.open = s.day;
    const undo = forceOk(['warlord']);
    s.pendingReports = [];
    const d0 = s.day;
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (과제 달성)');
    check(cs.status === 'pursuing' && cs.evAt === d0 + 3 && cs.pAt === d0 && cs.ch === 0, `과제 달성 → pursuing · 3일 뒤 이야기 (evAt ${cs.evAt})`);
    check(s.pendingReports.some((r) => r.captain === 'warlord' && /3일 뒤 첫 영입 이야기/.test(r.foot)), '소개 대화 foot (스카우팅 판 글)');
    check(!s.contracts.some((c) => c.capStory) && !s.missions.some((m) => m.contract.capStory), '스카우팅 판은 capStory 영입 의뢰가 없다');
    const steps = [];
    for (let d = 1; d <= 8; d++) {
      s.day = d0 + d; s.pendingReports = [];
      noRandom(B8, () => G8.checkCaptains(), `영입 이야기 날 +${d}`);
      steps.push(`${cs.status}:${cs.ch}`);
      if (d === 3) {
        const r = s.pendingReports.find((x) => x.captain === 'warlord');
        const ch = C.chapters[0];
        check(!!r && r.title === ch.title && eq(r.lines[0], ch.before[0]) && r.lines[r.lines.length - 1] === ch.after[ch.after.length - 1] && r.lines.length === ch.before.length + ch.after.length + 1 && r.lines[ch.before.length][0] === null
          && /「변경의 오크 군단」 — 길드가 길잡이와 일손, 보급을 대 주었고, 가르마크가 앞장서서 오크를 쓰러뜨렸습니다\./.test(r.lines[ch.before.length][1]) && r.foot === '가르마크 영입 이야기 1/2 — 4일 뒤 다음 이야기', `1장 대화: ${r && JSON.stringify(r.lines[ch.before.length])} · ${r && r.foot}`);
        check(G8.capEventLeft('warlord') === 4, '다음 이야기까지 4일');
      }
      if (d === 7) {
        const r = s.pendingReports.find((x) => x.captain === 'warlord' && /합류/.test(x.title));
        check(!!r && r.lines.length === C.chapters[1].before.length + C.chapters[1].after.length + 1 + C.join.length, '합류 대화 = 2장 앞·다리·뒤 + 합류 대사');
      }
      if (s.contracts.some((c) => c.capStory)) steps.push('capStory!');
    }
    check(eq(steps, ['pursuing:0', 'pursuing:0', 'pursuing:1', 'pursuing:1', 'pursuing:1', 'pursuing:1', 'joined:2', 'joined:2']), `이벤트 흐름 (과제 + 3일 1장, + 7일 합류) ${JSON.stringify(steps)}`);
    check(s.mercs.filter((m) => m.cap === 'warlord').length === 1, '합류한 대장이 한 명');
    undo();
  }
  // 합류 굴림은 소금 — 같은 저장·같은 날이면 같은 대장, 저장·불러오기 가운데에 끼워도 같음
  {
    const s = S(), cs = s.captains.purifier;
    cs.status = 'pursuing'; cs.ch = 1; cs.pAt = s.day; cs.evAt = s.day + 2;
    s.pendingReports = [];
    const snap = JSON.stringify(s);
    const run = (reload) => {
      G8.state = JSON.parse(snap);
      for (let d = 1; d <= 2; d++) {
        if (reload) { G8.save(); G8.load(); }
        G8.state.day++;
        G8.checkCaptains();
      }
      const m = G8.state.mercs.find((x) => x.cap === 'purifier');
      return m ? JSON.stringify(m) : null;
    };
    const a = run(false), b = run(true);
    check(!!a && a === b, '합류 대장이 저장·불러오기와 무관하게 같다 (소금 0x6a6f69)');
  }
  // 갈림길: 마지막 장 날에 맞수가 영입 이야기 중이면 둘 다 멈춤 → 「이 대장을 맞이하기」
  {
    const s = S();
    const a = s.captains.saintknight, b = s.captains.titan;
    s.captains.purifier.status = 'lost';   // 위 시험에서 합류한 정화의 불꽃(교단 편)은 거인의 피의 맞수 — 비켜 둔다
    check(G8.apartRivals('saintknight').includes('titan'), '성광의 기사 ↔ 거인의 피 갈림길');
    Object.assign(a, { status: 'pursuing', ch: 1, pAt: s.day - 9, evAt: s.day });
    Object.assign(b, { status: 'pursuing', ch: 1, pAt: s.day - 8, evAt: s.day });
    s.pendingReports = [];
    noRandom(B8, () => G8.checkCaptains(), 'checkCaptains (갈림길 대기)');
    check(a.status === 'pursuing' && b.status === 'pursuing' && a.hold === s.day && b.hold === s.day && eq(G8.capEventHeld().sort(), ['saintknight', 'titan']), '둘 다 자동 합류를 멈춘다');
    check(s.pendingReports.filter((r) => /갈림길/.test(r.title)).length === 1 && eq(s.pendingReports.find((r) => /갈림길/.test(r.title)).fork.slice().sort(), ['saintknight', 'titan']), '갈림길 대화 한 번 (맞수 둘 — 대화 안에서 맞이하기)');
    s.day++; G8.checkCaptains();
    check(a.status === 'pursuing' && b.status === 'pursuing', '고를 때까지 기다린다');
    check(G8.capEventBotPick() === 'saintknight', `봇: 먼저 pursuing 이 된 쪽 (${G8.capEventBotPick()})`);
    const snap = JSON.stringify(s);
    check(G8.capEventJoin('titan') === true && b.status === 'joined' && a.status === 'lost' && !G8.capEventHeld().length, '「이 대장을 맞이하기」: 고른 쪽 합류 · 맞수 떠남');
    G8.state = JSON.parse(snap);
    const s2 = S();
    s2.captains.titan.status = 'lost';
    G8.checkCaptains();
    check(s2.captains.saintknight.status === 'joined', '맞수가 사라지면 다음 날 그대로 합류');
    check(G8.capEventJoin('warlord') === false, '멈추지 않은 대장은 단추로 맞이할 수 없다');
  }
  // 옛 스카우팅 저장: 올라와 있던 영입 의뢰는 그 장만 의뢰로
  {
    const s = S(), cs = s.captains.siegemaster;
    Object.assign(cs, { status: 'pursuing', ch: 0, pAt: s.day - 5, evAt: s.day - 1 });
    s.contracts.push({ id: 'old', capStory: { key: 'siegemaster', ch: 0 }, title: '옛 영입 의뢰' });
    G8.checkCaptains();
    check(cs.ch === 0 && cs.status === 'pursuing', '게시된 capStory 가 있으면 그 장은 이벤트로 넘기지 않는다');
    s.contracts = s.contracts.filter((c) => c.id !== 'old');
    G8.checkCaptains();
    check(cs.ch === 1, '의뢰가 없어지면 이벤트로 잇는다');
  }
  // 「속삭임 끊기」는 대상이 아니다: 'foe' 대장·c.tbRecruit 의뢰는 그대로
  {
    const s = S(), cs = s.captains.archmagus;
    Object.assign(cs, { status: 'foe', was: 'challenge', ch: 0 });
    const c = { id: 'tb', tbRecruit: 'archmagus', title: '속삭임 끊기' };
    s.contracts.push(c);
    G8.checkCaptains();
    check(cs.status === 'foe' && cs.evAt == null && s.contracts.includes(c), '「속삭임 끊기」 의뢰·부장 대장은 건드리지 않는다');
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
  Go.challengeOf = function (k) { return k === 'warlord' ? { name: '시험', conds: [], ok: true, dead: false } : f.call(this, k); };
  so.phases.mid2 = 'open'; so.captains.warlord.status = 'challenge';
  Go.checkCaptains();
  const cs = so.captains.warlord;
  check(cs.status === 'pursuing' && cs.evAt === undefined && cs.pAt === undefined && so.contracts.some((c) => c.capStory && c.capStory.key === 'warlord'), '끈 판: 과제 달성 → capStory 영입 의뢰 (evAt 없음)');
  so.captains.frostjarl.status = 'challenge'; so.factions.north.standing = 30;
  Go.checkCaptains();
  check(so.captains.frostjarl.status === 'pursuing' && so.captains.frostjarl.ready === undefined, '끈 판: 소문 대장도 바로 찾아온다');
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
