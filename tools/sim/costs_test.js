#!/usr/bin/env node
// COST: 주기 비용 경계 시험 (docs/agents/reports/data/D40-recurring-costs.md · Q97-fresh-run-basic.md 1번 · COST-applied.md)
//   node tools/sim/costs_test.js        — 고정 판 검사 (실패가 있으면 종료 코드 1)
// 보는 것:
//   A. 외부 용병단 4주 계약 — 어느 요일에 맺어도 유지비 정확히 4번 (계약한 날 뒤 ~ 만료일의 정산), 만료일에 대기 중이면 그날 떠남
//      (만료일이 정산일이면 마지막 유지비 뒤), 만료일에 출격 중이면 그 임무만 마치고 돌아온 날 떠남 (만료 뒤 유지비 없음),
//      만료 뒤 새 출격 거절 (extRefusal 「계약 만료」), 재계약(같은 날 두 번 · 만료 뒤 임무 중)도 같은 셈, 저장·불러오기 왕복 · 옛 저장(c.paysLeft 없음)
//   B. 대장의 못 받은 주급은 단원의 미룬 주급처럼 다음 정산에 함께 (m.owed — 그날 빚과 겹치지 않음, 두 번 못 받으면 쌓임, 저장 왕복, 유예 알림 없음).
//      모자라면 대장의 미룬 몫부터 다시 미룬다 — 그 몫 때문에 단원·외부 용병단·스태프가 떠나지 않음 (capBackDefer, COST 재검)
//   C. 정산 예상(paydayForecast) = 실제 정산 차감 — 그 전에 끝나는 계약 빼기, 미룬 주급 넣기, 모자랄 때 떠나는 순서(스태프 → 외부 → 단원 → 대장 미룸 → 유예)
'use strict';
const vm = require('vm');
const { makeScript, mulberry } = require('./bot.js');

let fails = 0, checks = 0;
const check = (ok, msg) => { checks++; if (!ok) { fails++; console.log(`  FAIL ${msg}`); } return ok; };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function boot(knobs = {}, seed = 40, store = {}) {
  const rnd = mulberry(seed);
  const M = Object.create(Math);
  M.random = () => rnd();
  const ctx = { localStorage: { setItem(k, v) { store[k] = v; }, getItem(k) { return store[k] == null ? null : store[k]; }, removeItem(k) { delete store[k]; } }, console, Math: M };
  vm.createContext(ctx);
  let pre = '';
  if (knobs.unit) pre += 'var UNIT_KNOBS = {"on":true};\n';
  if (knobs.pace) pre += 'var PACE_KNOBS = {"on":true};\n';
  if (knobs.scout) pre += 'var SCOUT_KNOBS = {"on":true};\n';
  makeScript([], pre).runInContext(ctx);
  const G = ctx.Game;
  G.devWorld = 2;
  G.shadowBattle = false;
  return { G, ctx, store };
}
const V = (B, expr) => vm.runInContext(expr, B.ctx);

// 판 하나: 날짜 진행 중 정산마다 실제로 낸 외부 유지비(일지 「외부 용병단 유지비 N」)와 그 정산의 금화 차감을 적는다
function game(knobs = {}, seed = 40) {
  const B = boot(knobs, seed);
  const G = B.G;
  G.newGame();
  G.chooseStarter(V(B, 'STARTER_CAPTAINS')[0]);
  const s = G.state;
  s.pendingReports = [];
  s.gold = 1e6;
  instrument(B);
  return B;
}
function instrument(B) {
  const G = B.G, pays = [];
  B.pays = pays;
  const wp = G.weeklyPayday;
  G.weeklyPayday = function () {
    const s = this.state, g0 = s.gold, f = this.paydayForecast ? this.paydayForecast(s.day) : { extLeave: [], defer: [], capOwed: [] };   // (옛 코드와 견줄 때 SIM_ROOT — 예상 함수 없음)
    wp.call(this);
    const l = s.log.find((x) => x.day === s.day && /^주간 정산/.test(x.text));
    const m = l && /외부 용병단 유지비 (\d+)/.exec(l.text);
    pays.push({ day: s.day, upkeep: m ? +m[1] : null, deduct: g0 - s.gold, f });
  };
}
// 시장에 외부 용병단 하나를 만들어 계약 (출격 거절이 없게 '돈 우선', 인원 넉넉히)
function sign(G, day) {
  const s = G.state;
  s.day = day;
  const c = G.makeExtCompany();
  c.disposition = 'gold'; c.sympathy = null; c.size = c.maxSize = 5; c.loyalty = 60;
  s.market = [c];
  G.contractCompany(c.id);
  return G.company(c.id);
}
// 그날의 날짜 진행 뒤 (끝난 날) 외부 용병단이 남아 있나
const present = (G, id) => !!G.company(id);
const advanceTo = (G, d, each) => { while (G.state.day < d) { G.nextDay(); G.state.pendingReports = []; if (each) each(G.state.day); } };
// 일반 의뢰 하나에 외부 용병단을 보내고 귀환 날을 ret 으로
function sendExt(G, c, ret) {
  const s = G.state;
  G.fillContracts(true);
  const k = s.contracts.find((x) => !x.story && !x.boss && !x.campaign && !x.capStory && !x.sponsored && !G.extRefusal(c, x));
  const n = s.missions.length;
  G.dispatch(k.id, [{ companyId: c.id }]);
  const mi = s.missions[n];
  if (mi) mi.returnDay = ret;
  return mi;
}

// ───── A1. 계약한 날에 상관없이 유지비 4번 · 만료일에 떠남 ─────
{
  const rows = [];
  [1, 7, 8, 9, 14, 15, 21].forEach((d) => {
    const B = game();
    const G = B.G;
    advanceTo(G, d);   // 정산일(D8·D15)이면 그날 정산이 끝난 뒤 계약
    const c = sign(G, d), id = c.id, end = d + 28;
    let leftDay = null;
    advanceTo(G, end + 16, (day) => { if (leftDay == null && !present(G, id)) leftDay = day; });
    const paid = B.pays.filter((p) => p.day > d && p.upkeep === c.upkeep).map((p) => p.day);
    const want = []; for (let p = d + 1; p <= end; p++) if (p % 7 === 1) want.push(p);
    rows.push(`D${d}→${paid.join('/')}`);
    check(eq(paid, want) && paid.length === 4, `D${d} 계약: 유지비 날 ${paid.join('/')} (기대 ${want.join('/')} — 정확히 4번)`);
    check(leftDay === end, `D${d} 계약: 만료일 D${end}에 떠남 (실제 D${leftDay})`);
    check(B.pays.filter((p) => p.day > end).every((p) => !p.upkeep), `D${d} 계약: 만료 뒤 정산에 외부 유지비 없음`);
    if (end % 7 === 1) {
      const li = G.state.log.findIndex((l) => l.day === end && /계약 기간이 끝나 떠났습니다/.test(l.text)), pi = G.state.log.findIndex((l) => l.day === end && /^주간 정산/.test(l.text));
      check(li >= 0 && pi > li, `D${d} 계약: 만료일이 정산일(D${end}) — 마지막 유지비를 낸 뒤 떠남 (일지 순서)`);
    }
  });
  console.log(`A1 ${rows.join(' · ')}`);
}

// ───── A2. 만료일에 출격 중: 임무만 마치고 돌아온 날 떠남, 만료 뒤 유지비 없음 · 새 출격 거절 ─────
{
  [[44, 'D37 만료 · D44 귀환'], [50, 'D37 만료 · D50(정산일) 귀환'], [37, 'D37 만료일 귀환']].forEach(([ret, label]) => {
    const B = game();
    const G = B.G;
    advanceTo(G, 9);
    const c = sign(G, 9), id = c.id;
    advanceTo(G, 35);
    const mi = sendExt(G, c, ret);
    check(!!mi && c.missionId === mi.id, `${label}: D35 출격`);
    let leftDay = null, sawExpiredOut = false;
    advanceTo(G, 60, (day) => {
      const co = G.company(id);
      if (co && day >= 37 && day < ret) { sawExpiredOut = sawExpiredOut || !!co.missionId; check(!!G.extRefusal(co, G.state.contracts[0] || {}) && /계약 만료/.test(G.extRefusal(co, {})), `${label}: D${day} 만료 뒤 새 출격 거절 문구`); }
      if (leftDay == null && !G.company(id)) leftDay = day;
    });
    const paid = B.pays.filter((p) => p.upkeep === c.upkeep).map((p) => p.day);
    check(eq(paid, [15, 22, 29, 36]), `${label}: 유지비 D15/22/29/36 네 번만 (실제 ${paid.join('/')})`);
    check(leftDay === ret, `${label}: 돌아온 날 D${ret}에 떠남 (실제 D${leftDay})`);
    if (ret > 37) check(sawExpiredOut, `${label}: 만료 뒤에도 임무 중에는 남아 있음`);
  });
  // 만료된 대기 용병단(옛 저장 등)은 출격이 거절된다 — dispatch 가 막는다
  {
    const B = game();
    const G = B.G;
    const c = sign(G, 3);
    c.contractEnd = G.state.day;   // 오늘 만료 (날짜 진행 전)
    G.fillContracts(true);
    const k = G.state.contracts.find((x) => !x.story && !x.boss && !x.campaign && !x.capStory && !x.sponsored);
    const n = G.state.missions.length;
    G.dispatch(k.id, [{ companyId: c.id }]);
    check(G.state.missions.length === n && !c.missionId, '만료된 대기 외부 용병단: 새 출격 거절 (dispatch)');
    check(/^계약 만료/.test(G.extRefusal(c, k)), `extRefusal: ${G.extRefusal(c, k)}`);
    G.nextDay();
    check(!G.company(c.id), '만료된 대기 외부 용병단: 다음 날 진행에서 떠남');
  }
}

// ───── A3. 재계약: 같은 날 두 번 · 만료 뒤 임무 중 재계약 — 새 계약과 같은 셈 ─────
{
  const B = game();
  const G = B.G;
  advanceTo(G, 9);
  const c = sign(G, 9);
  advanceTo(G, 15);
  G.renewCompany(c.id); const p1 = c.paysLeft, e1 = c.contractEnd;
  G.renewCompany(c.id); const p2 = c.paysLeft, e2 = c.contractEnd;
  check(p1 === 7 && e1 === 65 && p2 === 11 && e2 === 93, `D15 재계약 두 번: 남은 유지비 ${p1}·${p2}번 (기대 7·11), 만료 D${e1}·D${e2} (기대 65·93)`);
  let leftDay = null;
  advanceTo(G, 110, (day) => { if (leftDay == null && !G.company(c.id)) leftDay = day; });
  const paid = B.pays.filter((p) => p.upkeep === c.upkeep).map((p) => p.day);
  check(paid.length === 12 && paid[paid.length - 1] === 92 && leftDay === 93, `세 기간 유지비 12번 (마지막 D${paid[paid.length - 1]}, 떠난 날 D${leftDay}) — D99 추가 없음`);
}
{
  const B = game();
  const G = B.G;
  advanceTo(G, 9);
  const c = sign(G, 9);
  advanceTo(G, 35);
  sendExt(G, c, 44);
  advanceTo(G, 40);
  check(G.upkeepPaysLeft(c) === 0, '만료 뒤 임무 중: 남은 유지비 0');
  G.renewCompany(c.id);
  check(c.paysLeft === 4 && c.contractEnd === 68, `만료 뒤 임무 중 D40 재계약: 4번 · D68까지 (${c.paysLeft} · D${c.contractEnd})`);
  check(eq(G.upkeepDays(c), [43, 50, 57, 64]), `재계약 유지비 날 ${G.upkeepDays(c).join('/')}`);
  advanceTo(G, 75);
  const paid = B.pays.filter((p) => p.upkeep === c.upkeep).map((p) => p.day);
  check(eq(paid, [15, 22, 29, 36, 43, 50, 57, 64]), `첫 계약 4번 + 재계약 4번 (실제 ${paid.join('/')})`);
  check(!G.company(c.id), '재계약 만료 D68에 떠남');
}

// ───── A4. 저장·불러오기를 사이에 두고 만료 · 옛 저장(c.paysLeft 없음) ─────
{
  [[36, true], [37, true], [36, false]].forEach(([saveDay, keepCount]) => {
    const B = game();
    const G = B.G;
    advanceTo(G, 9);
    const c = sign(G, 9), id = c.id;
    advanceTo(G, saveDay);
    if (!keepCount) delete G.company(id).paysLeft;   // 옛 저장 (COST 전): 날짜 규칙만
    G.save();
    const B2 = boot({}, 41, B.store);
    check(B2.G.load() === true, `D${saveDay} 저장 → 불러오기`);
    instrument(B2);
    B2.G.state.pendingReports = [];
    const c2 = B2.G.company(id);
    const before = B.pays.filter((p) => p.upkeep === c.upkeep).length;
    let leftDay = c2 ? null : saveDay;
    advanceTo(B2.G, 50, (day) => { if (leftDay == null && !B2.G.company(id)) leftDay = day; });
    const after = B2.pays.filter((p) => p.upkeep === c.upkeep).length;
    check(before + after === 4 && leftDay === 37, `D${saveDay} 저장${keepCount ? '' : '(옛 저장 — 횟수 없음)'}: 유지비 합 ${before}+${after}=4, 떠난 날 D${leftDay} (기대 D37)`);
    // 같은 저장을 다시 불러와 같은 날을 또 넘겨도 두 번 내지 않는다 (불러온 판끼리 따로)
    const B3 = boot({}, 42, B.store);
    B3.G.load(); instrument(B3); B3.G.state.pendingReports = [];
    advanceTo(B3.G, 50);
    check(B3.pays.filter((p) => p.upkeep === c.upkeep).length === after, `D${saveDay} 저장을 다시 불러와도 같은 횟수`);
  });
}

// ───── B. 대장의 못 받은 주급 → 다음 정산에 함께 (단원의 미룬 주급과 같은 규칙) ─────
{
  const B = game();
  const G = B.G, s = G.state;
  s.mercs.filter((m) => !G.isCaptain(m)).forEach((m) => G.removeMerc(m, 'test'));
  const cap = s.mercs.find((m) => G.isCaptain(m));
  const w = G.wage(cap);
  advanceTo(G, 7);
  s.gold = 16;
  const mo = cap.morale;
  advanceTo(G, 8);
  const p8 = B.pays[B.pays.length - 1];
  check(p8.day === 8 && p8.deduct === 0 && cap.owed === w, `D8 잔고 16 / 대장 주급 ${w}: 차감 ${p8.deduct}, 미룬 주급 ${cap.owed} (기대 ${w})`);
  check(cap.morale <= mo - 20, `D8 대장 사기 −25 (${mo} → ${cap.morale})`);
  check(!s.pendingReports.some((r) => r.special === 'grace') && !B.pays[B.pays.length - 1].f.defer.length, '대장만 미룸: 유예 알림 없음');
  check(G.backPayTotal() === w && G.paydayTotal() === 2 * w, `D8 뒤 다음 정산 청구 ${G.paydayTotal()} (= 주급 ${w} + 미룬 ${w})`);
  check(p8.f.capOwed.length === 1 && p8.f.deduct === 0, '예상: 대장 주급 미룸 · 차감 0');
  // 저장 왕복
  G.save();
  const B2 = boot({}, 43, B.store); B2.G.load(); instrument(B2); B2.G.state.pendingReports = [];
  const cap2 = B2.G.state.mercs.find((m) => m.id === cap.id);
  check(cap2 && cap2.owed === w, `저장 왕복: 미룬 대장 주급 ${cap2 && cap2.owed}`);
  // 두 번 못 받으면 쌓인다 (단원과 같은 식: 주급 + 이미 미룬 몫)
  advanceTo(B2.G, 14);
  B2.G.state.gold = 5;
  advanceTo(B2.G, 15);
  const p15 = B2.pays[B2.pays.length - 1];
  check(p15.deduct === 0 && cap2.owed === 2 * w, `D15 또 못 받음: 미룬 주급 ${cap2.owed} (기대 ${2 * w}), 차감 ${p15.deduct}`);
  advanceTo(B2.G, 21);
  B2.G.state.gold = 10000;
  const gw = B2.G.wage(cap2);
  advanceTo(B2.G, 22);
  const p22 = B2.pays[B2.pays.length - 1];
  check(p22.deduct === gw + 2 * w && cap2.owed == null, `D22 금화 넉넉: 주급 ${gw} + 미룬 ${2 * w} = ${p22.deduct} 한 번에, 미룬 주급 지움`);
  check(p22.f.deduct === p22.deduct, `D22 예상 ${p22.f.deduct} = 실제 ${p22.deduct}`);
}
// 단원(유예 주간)과 대장을 함께: 같은 정산에서 단원은 유예로 미루고, 대장도 미룬다 — 그날 빚으로 빼지 않는다
{
  const B = game();
  const G = B.G, s = G.state;
  G.setResolve && G.setResolve('battle');
  s.resolve = 'battle';
  const cap = s.mercs.find((m) => G.isCaptain(m)), mem = s.mercs.find((m) => !G.isCaptain(m));
  s.mercs.filter((m) => !G.isCaptain(m) && m !== mem).forEach((m) => G.removeMerc(m, 'test'));
  mem.status = 'idle';
  advanceTo(G, 7);
  s.graceUntil = 10;
  s.gold = 3;
  const wc = G.wage(cap), wm = G.wage(mem);
  advanceTo(G, 8);
  const p = B.pays[B.pays.length - 1];
  check(mem.owed === wm && cap.owed === wc && p.deduct === 0, `유예 주간 D8: 단원 미룸 ${mem.owed}/${wm} · 대장 미룸 ${cap.owed}/${wc} · 차감 ${p.deduct}`);
  check(p.f.deduct === p.deduct && eq(p.f.defer, [mem.name]) && eq(p.f.capOwed, [cap.name]), '유예 주간 D8 예상 = 실제 (미룸 이름까지)');
}

// COST 재검: 대장의 미룬 주급이 금화보다 커도 그 몫 때문에 단원이 떠나지 않는다 — 그 몫부터 다시 미루고, 나머지는 대장 몫이 없던 때와 같은 정산.
// (검토 재현: 시드 40, 단원이 세 번 출격 중이던 동안 대장 미룬 주급 138, D29 모두 집 · 금화 101 · 그 주 주급 91 — 고치기 전에는 단원 셋이 떠나고 0 지급)
['roll', 'battle'].forEach((mode) => {
  const B = boot({}, 40);
  const G = B.G;
  G.newGame(mode);
  G.chooseStarter(V(B, 'STARTER_CAPTAINS')[0]);
  instrument(B);
  const s = G.state;
  s.pendingReports = [];
  const cap = s.mercs.find((m) => G.isCaptain(m)), mem = s.mercs.filter((m) => !G.isCaptain(m));
  mem.forEach((m) => { m.status = 'idle'; });
  advanceTo(G, 28);
  const w = G.weeklyWageTotal(), wc = G.wage(cap);
  cap.owed = 138;
  s.gold = w + 10;
  const mo = cap.morale;
  check(!!G.capBackPay && G.capBackPay() === 138 && G.memberBackPay() === 0 && G.backPayShown() === 0, `${mode}: 대장 미룬 주급은 단원 몫(backPayShown)에 들지 않음`);
  advanceTo(G, 29);
  const p = B.pays[B.pays.length - 1];
  check(p.day === 29 && mem.every((m) => s.mercs.includes(m)) && p.deduct === w && cap.owed === 138, `${mode} D29 미룬 138 · 금화 ${w + 10} · 주급 ${w}: 단원 그대로 ${mem.filter((m) => s.mercs.includes(m)).length}/${mem.length}, 차감 ${p.deduct}, 대장 미룬 ${cap.owed}`);
  check(cap.morale <= mo, `${mode} D29 다시 미룬 대장은 사기 +3 없음 (${mo} → ${cap.morale})`);
  check(p.f.deduct === p.deduct && eq(p.f.reBack, [cap.name]) && p.f.reBackSum === 138 && !p.f.short && !p.f.mercLeave.length, `${mode} D29 예상 = 실제 (다시 미룸 ${p.f.reBack})`);
  check(s.log.some((l) => l.day === 29 && /미룬 주급\(금화 138\)은 이번에도/.test(l.text)), `${mode} D29 일지: 대장 미룬 주급 다시 미룸`);
  // 다음 주: 그 주 주급도 못 내면 — 단원은 대장 몫이 없던 때처럼 (주급 높은 순) 떠나고, 대장은 그 주 주급까지 쌓인다
  advanceTo(G, 35);
  const w2 = G.weeklyWageTotal();
  s.gold = Math.floor(w2 / 2);
  const g0 = s.gold, before = s.mercs.length;
  const f = G.paydayForecast(36);
  advanceTo(G, 36);
  const p2 = B.pays[B.pays.length - 1];
  check(p2.deduct === f.deduct && f.short && cap.owed === 138 + G.wage(cap) - (G.wage(cap) - wc), `${mode} D36 금화 ${g0} · 주급 ${w2}: 예상 ${f.deduct} = 실제 ${p2.deduct}, 대장 미룬 ${cap.owed}`);
  check(s.mercs.length < before && s.gold >= 0, `${mode} D36 단원 일부만 떠남 (${before} → ${s.mercs.length}), 빚 없음 ${s.gold}`);
  // 금화가 넉넉해지면 한 번에
  advanceTo(G, 42);
  s.gold = 1e5;
  const owe = cap.owed, w3 = G.weeklyWageTotal();
  advanceTo(G, 43);
  const p3 = B.pays[B.pays.length - 1];
  check(p3.deduct === w3 + owe && cap.owed == null && !!G.capBackPay && G.capBackPay() === 0, `${mode} D43 넉넉: 주급 ${w3} + 대장 미룬 ${owe} = ${p3.deduct}`);
});
// 미룬 몫이 큰 대장부터 다시 미루고, 모자람이 메워지면 나머지 대장 몫은 낸다 (대장 둘)
{
  const B = game();
  const G = B.G, s = G.state;
  const cap = s.mercs.find((m) => G.isCaptain(m));
  const c2 = JSON.parse(JSON.stringify(cap)); c2.id = 990001; c2.name = '대장둘'; c2.companyId = null; c2.status = 'idle';   // 예비 인원 대장 (몫만 보는 시험)
  s.mercs.push(c2);
  const caps = s.mercs.filter((m) => G.isCaptain(m));
  check(caps.length >= 2, `대장 둘 (${caps.length})`);
  advanceTo(G, 7);
  caps[0].owed = 30; caps[1].owed = 200;
  const need = G.paydayTotal();
  s.gold = need - 100;   // 200 을 다시 미루면 충분, 30 은 낸다
  const f = G.paydayForecast(8);
  advanceTo(G, 8);
  const p = B.pays[B.pays.length - 1];
  check(caps[1].owed === 200 && caps[0].owed == null && p.deduct === need - 200 && p.f.deduct === p.deduct && eq(f.reBack, [caps[1].name]), `큰 몫(200)만 다시 미루고 30은 냄: 차감 ${p.deduct} (청구 ${need})`);
}

// ───── C. 정산 예상 = 실제 차감 (무작위 상태 여럿, 스카우팅 판 스태프 포함) ─────
{
  let n = 0, bad = 0;
  const kinds = { full: 0, staff: 0, ext: 0, merc: 0, cap: 0, defer: 0, debt: 0, reBack: 0 };
  for (let seed = 1; seed <= 120; seed++) {
    const scout = seed % 2 === 0;
    const B = boot(scout ? { unit: true, pace: true, scout: true } : {}, 500 + seed);
    const G = B.G;
    G.newGame(seed % 3 === 0 ? 'battle' : undefined);
    G.chooseStarter(V(B, 'STARTER_CAPTAINS')[seed % 3]);
    const s = G.state;
    s.pendingReports = [];
    const r = mulberry(9000 + seed);
    const ri = (a, b) => a + Math.floor(r() * (b - a + 1));
    // 단원 몇 더 (예비·출격 중 섞어), 미룬 주급
    for (let i = 0; i < ri(0, 5); i++) { const m = G.makeVeteran ? G.makeVeteran('warrior', ri(1, 12), r) : null; if (m) { s.mercs.push(m); if (r() < 0.25) m.status = 'quest'; if (r() < 0.2) m.owed = ri(5, 80); } }
    s.mercs.forEach((m) => { if (G.isCaptain(m) && r() < 0.3) m.owed = ri(10, 90); });
    // 외부 용병단: 만료·임무·남은 횟수 섞어
    const pay = 15 + 7 * ri(0, 6);
    for (let i = 0; i < ri(0, 3); i++) {
      s.day = pay - ri(1, 7);
      const c = G.makeExtCompany(); s.market = [c]; s.gold = 1e6; G.contractCompany(c.id);
      c.contractEnd = pay + ri(-6, 20);
      c.paysLeft = r() < 0.15 ? undefined : ri(0, 4);
      if (r() < 0.3) c.missionId = 99999;
    }
    if (s.staff) ['medic', 'trainer', 'clerk'].forEach((k) => { if (r() < 0.6) s.staff[k] = { name: k, look: {}, g: ri(0, 2), wage: ri(40, 300), origin: 'crownlands', day: 1, from: 'home' }; });
    if (s.resolve === 'battle' && r() < 0.5) s.graceUntil = pay + ri(-3, 5);
    s.day = pay;
    const need = G.paydayForecast(pay).need;
    s.gold = r() < 0.4 ? need + ri(0, 500) : ri(-50, need);
    const f = G.paydayForecast(pay);
    const g0 = s.gold, staff0 = Object.keys(s.staff || {}), ext0 = G.extCompanies().map((c) => c.name), merc0 = s.mercs.map((m) => m.name);
    G.weeklyPayday();
    // 떠난 사람 (정산 뒤 사기로 떠난 단원은 「불만」 일지 — 금화와 무관하니 이름 비교에서 뺀다)
    const moraleLeft = s.log.filter((l) => l.day === s.day && /불만이 쌓여/.test(l.text)).map((l) => l.text);
    const staffGone = staff0.filter((k) => !(s.staff || {})[k]).map((k) => G.staffName(k, k));
    const extGone = ext0.filter((nm) => !G.extCompanies().some((c) => c.name === nm));
    const mercGone = merc0.filter((nm) => !s.mercs.some((m) => m.name === nm) && !moraleLeft.some((t) => t.includes(nm)));
    n++;
    // 외부: 예상한 이탈은 모두 실제로 떠났다 (정산 뒤 만료 정리 weeklyCompanies 로 떠난 용병단도 extGone 에 섞이므로 포함 관계만 본다)
    const ok = f.deduct === g0 - s.gold && eq(f.staffLeave.slice().sort(), staffGone.slice().sort()) && eq(f.mercLeave.slice().sort(), mercGone.slice().sort())
      && f.extLeave.every((nm) => extGone.includes(nm));
    if (!ok) { bad++; if (bad <= 5) console.log(`  seed ${seed}: 예상 ${f.deduct} 실제 ${g0 - s.gold} · 스태프 ${f.staffLeave}/${staffGone} · 외부 ${f.extLeave}/${extGone} · 단원 ${f.mercLeave}/${mercGone}`); }
    if (!f.short) kinds.full++;
    if (f.staffLeave.length) kinds.staff++;
    if (f.extLeave.length) kinds.ext++;
    if (f.mercLeave.length) kinds.merc++;
    if (f.capOwed.length) kinds.cap++;
    if (f.defer.length) kinds.defer++;
    if (f.after < 0) kinds.debt++;
    if ((f.reBack || []).length) kinds.reBack++;
  }
  check(bad === 0, `정산 예상 = 실제 차감 ${n - bad}/${n}판`);
  check(Object.values(kinds).every((v) => v > 0), `경우가 고루 나옴 ${JSON.stringify(kinds)}`);
  console.log(`C 예상=실제 ${n - bad}/${n} · ${JSON.stringify(kinds)}`);
}
// 화면 예상(다음 정산 — 오늘 기준)이 그 전에 끝나는 계약을 빼고, 그날 실제 차감과 같다
{
  const B = game();
  const G = B.G, s = G.state;
  s.facilities.training = 0;
  advanceTo(G, 7);
  const c = sign(G, 7);   // 만료 D35, 다음 정산 D36 → 마지막 유지비는 D29
  advanceTo(G, 30);
  const f = G.paydayForecast();
  check(f.payDay === 36 && f.upkeep === 0 && G.paydayUpkeepTotal() === 0 && G.paydayTotal() === G.weeklyWageTotal() + G.backPayTotal(), `D30 예상: D36 정산 외부 유지비 0 (D35 만료) — 청구 ${f.need}`);
  check(eq(G.upkeepDays(c), []), 'D30: 남은 유지비 날 없음');
  const s0 = s.mercs.map((m) => G.wage(m)).join();
  advanceTo(G, 36);
  const p = B.pays[B.pays.length - 1];
  const same = s.mercs.map((m) => G.wage(m)).join() === s0;
  check(p.day === 36 && (!same || p.deduct === f.deduct), `D36 실제 차감 ${p.deduct} = D30 예상 ${f.deduct}${same ? '' : ' (그새 주급이 바뀜 — 건너뜀)'}`);
}

// ───── D (Q97-2). 소문 영지에 직접 열 수 있는데 같은 지역에 다른 지부가 있을 때 — 왜 그 지부로는 닿지 않는지 한 줄 ─────
{
  const B = boot({}, 77);
  const G = B.G;
  G.newGame('battle');
  G.chooseStarter(V(B, 'STARTER_CAPTAINS')[0]);
  G.rankIndex = () => 5;
  const s = G.state;
  s.pendingReports = [];
  const P = V(B, 'PROVINCES'), keys = V(B, 'PROVINCE_KEYS'), home = V(B, 'homeProvince()');
  const homeReg = P[home].region;
  // 본거지가 없는 지역에서 지부를 세울 수 있는 영지 둘 (p: 소문 영지, q: 이미 지부)
  const byReg = {};
  keys.filter((k) => P[k].region !== homeReg && G.canBranch(k)).forEach((k) => { (byReg[P[k].region] = byReg[P[k].region] || []).push(k); });
  const reg = Object.keys(byReg).find((r) => byReg[r].length >= 2);
  const [p, q] = byReg[reg];
  const key = V(B, 'CAPTAIN_PHASES').flatMap((ph) => ph.list).find((k) => s.captains[k] && !s.captains[k].known);
  const cs = s.captains[key];
  cs.status = 'challenge'; cs.rumor = s.day; cs.loc = p; delete cs.met; delete cs.wait;
  check(G.capRumorNoProxy(key) === '', '같은 지역에 지부가 없으면 까닭 줄 없음');
  // COST 재검: 본거지 지역의 열린 영지 — 지부는 없고 본거지만 있으므로 「본거지로는」, 그 지역에 지부도 열면 「지부·본거지로는」
  const hp = keys.find((k) => k !== home && P[k].region === homeReg && G.canBranch(k));
  if (check(!!hp, '본거지 지역에 지부를 열 수 있는 다른 영지')) {
    cs.loc = hp;
    const hw = G.capRumorNoProxy(key);
    check(/같은 지역\(.+\)의 본거지로는 연락이 닿지 않습니다/.test(hw) && !/의 지부로는/.test(hw), `본거지만 있는 지역: ${hw}`);
    const hq = keys.find((k) => k !== home && k !== hp && P[k].region === homeReg);
    if (hq) { s.branches[hq] = true; check(/의 지부·본거지로는/.test(G.capRumorNoProxy(key)), '본거지 지역에 지부도 있으면 「지부·본거지로는」'); delete s.branches[hq]; }
    cs.loc = p;
  }
  s.branches[q] = true;
  const why = G.capRumorNoProxy(key);
  check(/직접 지부를 열 수 있어 같은 지역\(.+\)의 지부로는 연락이 닿지 않습니다/.test(why) && /이웃 지역 지부는 지역 전체가 막혔을 때만/.test(why), `같은 지역 지부가 있고 소문 영지가 열려 있음: ${why}`);
  check(G.capRumorMapLines(p).includes(why), '지도 소문 영지 칸에도 같은 줄');
  check(!G.capContact(key), '연락은 여전히 닿지 않음 (규칙은 그대로)');
  s.branches[p] = true;
  check(G.capRumorNoProxy(key) === '', '그 영지에 지부를 열면 까닭 줄 없음');
}

// 주인 결정 12-10: 대장 미룬 주급도 빚으로 쳐서 파산 판정 (금화 − 대장 미룬 몫)
{
  for (const mode of ['roll', 'battle']) {
    const B = boot({}, 41); const G = B.G; G.newGame(); G.chooseStarter(V(B, 'STARTER_CAPTAINS')[0]); const s = G.state;
    s.resolve = mode; s.pendingReports = [];
    const cap = s.mercs.find((m) => G.isCaptain(m));
    if (check(!!cap, `${mode}: 대장 있음`)) {
      s.gold = 50; cap.owed = 100000;
      G.nextDay();
      check(s.over === 'bankrupt', `${mode}: 금화 50 · 대장 미룬 주급 100000 → 파산 (over=${s.over})`);
      const B2 = boot({}, 41); const G2 = B2.G; G2.newGame(); G2.chooseStarter(V(B2, 'STARTER_CAPTAINS')[0]); const s2 = G2.state;
      s2.resolve = mode; s2.pendingReports = []; s2.gold = 50;
      G2.nextDay();
      check(s2.over !== 'bankrupt', `${mode}: 미룬 주급 없으면 금화 50 은 파산 아님`);
    }
  }
}

// UIB2 (Q123 #1): 정산 예상의 파산 판정 (capAfter · lineAfter · debtAfter · bankrupt) = 실제 정산 날 파산 판정 (nextDay: 금고 − 대장 미룬 주급 < −한도).
// D176 꼴: 정산 뒤 금고는 남는데 대장의 미룬 주급이 금고보다 한도 넘게 많고, 집에 있는 단원이 떠나 한도가 낮아진다. 거울(D155 꼴): 빚이 한도 1 아래 → 파산 아님
{
  for (const [tag, extra] of [['파산', 1], ['파산 아님', -1]]) {
    const B = boot({}, 41); const G = B.G; G.newGame('battle'); G.chooseStarter(V(B, 'STARTER_CAPTAINS')[0]); const s = G.state;
    s.pendingReports = [];
    for (let i = 0; i < 3; i++) s.mercs.push(G.makeVeteran('warrior', 6 + 3 * i, mulberry(70 + i)));
    advanceTo(G, 7);
    s.pendingReports = [];
    s.mercs.forEach((m) => { m.status = 'idle'; m.injury = 0; delete m.owed; });
    s.missions = []; s.companies.forEach((c) => { delete c.missionId; });
    const cap = s.mercs.find((m) => G.isCaptain(m));
    const home = s.mercs.filter((m) => !G.isCaptain(m)).sort((a, b) => G.wage(b) - G.wage(a));
    const w1 = G.wage(home[0]), pay0 = G.paydayForecast(8, 0);
    const payNow = pay0.wages + pay0.upkeep;   // 대장 미룬 몫은 다시 미루므로 뺀 청구
    s.gold = payNow - 1;   // 주급 큰 단원 한 명만 떠나고 정산 뒤 금고 w1 − 1
    cap.owed = 1;
    let f = G.paydayForecast(8);
    const after = f.after, line = f.lineAfter;
    cap.owed = line + after + extra;
    f = G.paydayForecast(8);
    check(f.mercLeave.length === 1 && f.mercLeave[0] === home[0].name && f.after === w1 - 1, `${tag}: 예상 — 단원 ${f.mercLeave} 떠남, 정산 뒤 금고 ${f.after} (기대 ${w1 - 1})`);
    check(f.capAfter === cap.owed && f.lineAfter === Math.max(300, f.wages - w1) && f.debtAfter === cap.owed - f.after, `${tag}: 예상 정산 뒤 대장 미룬 주급 ${f.capAfter} · 한도 ${f.lineAfter} (주급 ${f.wages} − 떠남 ${w1}) · 빚 ${f.debtAfter}`);
    check(f.bankrupt === (extra > 0), `${tag}: 예상 bankrupt=${f.bankrupt}`);
    const rnd = B.ctx.Math.random; B.ctx.Math.random = () => 0.99;   // 무작위 사건·사기 이탈 없이 (정산 금화만 보려고)
    G.nextDay();
    B.ctx.Math.random = rnd;
    check(s.day === 8 && s.gold === f.after && G.capBackPay() === f.capAfter && G.bankruptLine() === f.lineAfter, `${tag}: 실제 D8 금고 ${s.gold} · 대장 미룬 주급 ${G.capBackPay()} · 한도 ${G.bankruptLine()} = 예상`);
    check((s.over === 'bankrupt') === (extra > 0), `${tag}: 실제 over=${s.over}`);
  }
}
// 무작위 정산 여럿에서 예상 파산 판정 = 정산 직후의 실제 판정식 (정산 날 사기로 떠난 단원이 있으면 한도가 바뀌므로 건너뜀)
{
  let n = 0, bad = 0, hit = 0;
  for (let seed = 1; seed <= 160; seed++) {
    const B = boot(seed % 2 === 0 ? { unit: true, pace: true, scout: true } : {}, 900 + seed);
    const G = B.G;
    G.newGame(seed % 3 === 0 ? undefined : 'battle');
    G.chooseStarter(V(B, 'STARTER_CAPTAINS')[seed % 3]);
    const s = G.state;
    s.pendingReports = [];
    const r = mulberry(7000 + seed), ri = (a, b) => a + Math.floor(r() * (b - a + 1));
    for (let i = 0; i < ri(0, 5); i++) { const m = G.makeVeteran('warrior', ri(1, 14), r); s.mercs.push(m); if (r() < 0.25) m.status = 'quest'; if (r() < 0.2) m.owed = ri(5, 80); }
    s.mercs.forEach((m) => { if (G.isCaptain(m) && r() < 0.7) m.owed = ri(10, 1500); });
    if (s.resolve === 'battle' && r() < 0.3) s.graceUntil = 15 + ri(-3, 5);
    s.day = 15;
    const need = G.paydayForecast(15).need;
    s.gold = r() < 0.3 ? need + ri(0, 500) : ri(-200, need);
    const f = G.paydayForecast(15);
    G.weeklyPayday();
    if (s.log.some((l) => l.day === s.day && /불만이 쌓여/.test(l.text))) continue;
    n++;
    const real = s.gold - G.capBackPay() < -G.bankruptLine();
    const ok = f.capAfter === G.capBackPay() && f.lineAfter === G.bankruptLine() && f.bankrupt === real && f.after === s.gold;
    if (real) hit++;
    if (!ok) { bad++; if (bad <= 5) console.log(`  seed ${seed}: 대장 ${f.capAfter}/${G.capBackPay()} 한도 ${f.lineAfter}/${G.bankruptLine()} 파산 ${f.bankrupt}/${real}`); }
  }
  check(bad === 0 && hit > 0 && hit < n, `정산 예상 파산 판정 = 실제 ${n - bad}/${n}판 (파산 ${hit})`);
  console.log(`UIB2 파산 예상=실제 ${n - bad}/${n} · 파산 ${hit}`);
}

console.log(`${checks - fails}/${checks} checks passed`);
process.exit(fails ? 1 : 0);
