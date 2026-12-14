#!/usr/bin/env node
// CR: 대장 영입 소문·지부 시험 (docs/plans/2026-12-09_captain_rumor_branch.md, js/captains.js 「대장 영입 소문」, js/unit_rules.js CAP_RUMOR)
//   node tools/sim/cap_rumor_test.js        — 고정 판 검사 (실패가 있으면 종료 코드 1)
// 보는 것: 새 게임 표시(s.capRumor)·끈 판, 이름 없는 시기 공개, 숨은 대장(capHidden)·소리 없는 떠남, 조건 채움 → 굳음(기한·금화),
// 소문 굴림(소금 주사위 — 세계 난수 없음, 다음 날부터, 하루 하나, 자리 빈 날만 보장 셈, 영입 중·차례·영입이 끝난 날 멈춤), 공통 틀 글,
// 이미 있는 지부 → 다음 날 방문 · 새 지부 → 다음 날 (그날 상태는 그대로 · 일지 꼬리), 자리가 차 있으면 차례, 같은 영지 둘, 막힌 영지(같은 지역 지부),
// 망명한 본거지, 지역 전체가 막힘(이웃 지역 지부 · 이웃도 모두 막히면 본거지), 연락 뒤 지부가 닫혀도 그대로, 맞수 합류로 떠남(소문 전은 이름 없이), 부장 후보에서 뺌, 영입 의뢰·속삭임 끊기 지부 ×1.1 없음,
// canBranchWhy, 부장에서 돌아온 대장, 스카우팅 판(덧굴림·까닭 줄·시험), 옛 저장(near_final · 스카우팅 옛 판의 소문 대장 넷 — 옛 기본 규칙), 저장 왕복, 봇 JSON,
// 화면 읽기(capRumorInfo·capRumorLocText·capRumorMapLines·capRumorPins — 소재지·지부 상태·막힘·차례)
'use strict';
const vm = require('vm');
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const { makeScript, mulberry, ROOT, capBranchBot } = require('./bot.js');

let fails = 0, checks = 0;
const check = (ok, msg) => { checks++; if (!ok) { fails++; console.log(`  FAIL ${msg}`); } return ok; };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// 판 하나: knobs = { unit, pace, scout, rumor } — rumor 없으면 기본(켬), false 면 끔, 객체면 덮어쓰기
function boot(knobs = {}, seed = 7, store = {}) {
  const rnd = mulberry(seed);
  const M = Object.create(Math);
  let calls = 0;
  M.random = () => { calls++; return rnd(); };
  const ctx = { localStorage: { setItem(k, v) { store[k] = v; }, getItem(k) { return store[k] == null ? null : store[k]; }, removeItem(k) { delete store[k]; } }, console, Math: M };
  vm.createContext(ctx);
  // 고정 대장을 지정하는 시나리오에는 전체 명단을 쓴다.
  let pre = knobs.pool ? '' : 'var CAPPOOL_KNOBS = {on:false};\n';
  // Explicitly select old saves and partial feature combinations.
  pre += `var UNIT_KNOBS = {on:${!!knobs.unit}}, PACE_KNOBS = {on:${!!knobs.pace}};\n`;
  pre += `var SCOUT_KNOBS = ${JSON.stringify(knobs.scout === true ? { on: true } : knobs.scout || { on: false })};\n`;
  if (knobs.rumor === false) pre += 'var CAPRUMOR_KNOBS = {"on":false};\n';
  else if (knobs.rumor && knobs.rumor !== true) pre += `var CAPRUMOR_KNOBS = ${JSON.stringify(knobs.rumor)};\n`;
  makeScript([], pre).runInContext(ctx);
  const G = ctx.Game;
  G.devWorld = 2;
  G.shadowBattle = false;
  return { G, ctx, store, calls: () => calls };
}
const V = (B, expr) => vm.runInContext(expr, B.ctx);
const noRandom = (B, fn, msg) => { const c0 = B.calls(); const out = fn(); check(B.calls() === c0, `${msg}: Math.random ${B.calls() - c0}번`); return out; };

// 기본판(전투 판) 하나: 창설 대장 고름, 등급 r 고정
function basic(knobs = {}, seed = 7, rank = 1) {
  const B = boot(knobs, seed);
  B.G.newGame('battle');
  B.G.chooseStarter(V(B, 'STARTER_CAPTAINS')[0]);
  B.G.rankIndex = () => rank;
  B.G.state.pendingReports = [];
  B.G.state.gold = 99999;
  return B;
}
// 조건 억지: keys → 'ok' | 'dead' | 'no' (나머지는 rest — 기본 'no': 판에서 저절로 조건을 채운 다른 대장이 끼지 않게. null 이면 진짜 판정)
function force(G, map, rest = 'no') {
  const f = G.challengeOf;
  // 이미 조건을 채운 다른 대장(시기 공개 날의 첫 판정)의 표시도 지운다
  Object.entries(G.state.captains).forEach(([k, cs]) => { if (rest && !(k in map) && cs.status === 'challenge' && cs.rumor == null && cs.wait == null) { delete cs.ready; delete cs.rw; } });
  G.challengeOf = function (k) {
    const m = k in map ? map[k] : rest;
    if (m === 'ok') return { name: '시험 과제', conds: [{ ok: true, text: '시험' }], ok: true, dead: false };
    if (m === 'dead') return { name: '시험 과제', conds: [{ ok: false, dead: true, text: '시험 실패' }], ok: false, dead: true };
    if (m === 'no') return { name: '시험 과제', conds: [{ ok: false, text: '시험' }], ok: false, dead: false };
    return f.call(this, k);
  };
  return () => { G.challengeOf = f; };
}
const day = (G, d) => { G.state.day = d; G.state.pendingReports = []; };
const logOn = (G, re, d) => G.state.log.some((l) => (d == null || l.day === d) && re.test(l.text));
const reports = (G) => G.state.pendingReports;

// ───── 1. 새 게임 · 끈 판 ─────
{
  const B = basic();
  const R = V(B, 'CAP_RUMOR');
  check(R.on === true && R.p === 0.75 && R.pity === 3 && R.perDay === 1, `CAP_RUMOR 기본값 (on · p 0.75 · pity 3 · perDay 1 — CR 검토) ${JSON.stringify(R)}`);
  check(B.G.state.capRumor === 1 && B.G.capRumorOn(), '새 게임은 s.capRumor = 1');
  const Off = basic({ rumor: false });
  check(!('capRumor' in Off.G.state) && !Off.G.capRumorOn(), 'CAPRUMOR_KNOBS {on:false} 새 게임은 s.capRumor 가 없다');
  // 끈 판 시기 공개: 옛 글 (이름 있는 대화)
  const so = Off.G.state;
  Off.G.checkCaptains();
  const rp = reports(Off.G).find((r) => /영입 과제 — /.test(r.title || ''));
  check(so.phases.early === 'open' && rp && rp.captain && !rp.capPhase && logOn(Off.G, /용병대장 \d+명의 소문이 들려옵니다/), '끈 판 시기 공개는 옛 글 (대화에 대장)');
  check(!Off.G.capHidden('windhunter'), '끈 판에는 숨은 대장이 없다');
}

{
  const B = basic({ pool: true }), G = B.G, s = G.state;
  const phases = V(B, 'CAPTAIN_PHASES');
  const early = phases.find((p) => p.key === 'early');
  const picked = early.list.filter((k) => s.capPool.includes(k));
  const missing = phases.flatMap((p) => p.list).filter((k) => !s.capPool.includes(k));
  noRandom(B, () => G.checkCaptains(), '랜덤 풀 시기 공개');
  check(s.capPool.length === 20 && picked.length === 4 && picked.every((k) => s.captains[k].status === 'challenge'), '랜덤 풀 초반 대장 네 명 공개');
  check(missing.length > 0 && missing.every((k) => !s.captains[k]), '풀 밖 대장은 공개되지 않는다');
  check(logOn(G, /이름난 용병대장 4명이 길드를 지켜보기/), '랜덤 풀 공개 인원 일치');
}

// ───── 2. 이름 없는 시기 공개 · 숨은 대장 ─────
{
  const B = basic(), G = B.G, s = G.state, early = V(B, "CAPTAIN_PHASES.find((p) => p.key === 'early').list");
  const nm = early.map((k) => V(B, `CAPTAINS.${k}.name`));
  const L0 = s.log.length;
  noRandom(B, () => G.checkCaptains(), 'checkCaptains (시기 공개)');
  const rp = reports(G).find((r) => /영입 과제 — /.test(r.title || ''));
  const newLog = s.log.slice(0, Math.max(0, s.log.length - L0)).concat(s.log.slice(L0)).map((l) => l.text).join('\n');
  check(s.phases.early === 'open' && early.every((k) => s.captains[k].status === 'challenge'), '등급 1 → 초반 대장 과제 공개');
  check(rp && rp.capPhase === 'early' && !rp.captain && rp.lines.every((l) => l[0] === null), `공개 대화에 대장·초상이 없다 ${JSON.stringify(rp && [rp.captain, rp.capPhase])}`);
  check(logOn(G, new RegExp(`이름난 용병대장 ${early.length}명이 길드를 지켜보기`)), '일지 한 줄: 이름난 용병대장 n명');
  const all = JSON.stringify(reports(G)) + newLog;
  check(!nm.some((n) => all.includes(n)), `공개 글·일지에 대장 이름이 없다 (${nm.filter((n) => all.includes(n)).join(',')})`);
  check(early.every((k) => G.capHidden(k)) && G.capHidden('dragonslayer'), '소문 전 대장과 잠긴 시기 대장은 숨김');
  check(!G.capDeadlines(99).length, '숨은 대장은 마감 임박 목록에 없다');
  // 소문 전에 기한이 지나 떠남: 이름 없이 (cs.quiet) — 질풍(windhunter)은 등급 2 조건이라 등급 1 에서는 못 이룬다
  const cs = s.captains.windhunter;
  cs.open = s.day - 40;
  day(G, s.day + 1);
  const L1 = s.log.length;
  noRandom(B, () => G.checkCaptains(), 'checkCaptains (숨은 대장 기한)');
  check(cs.status === 'lost' && cs.quiet === 1 && G.capHidden('windhunter'), `숨은 대장은 소리 없이 떠난다 (${cs.status}, quiet ${cs.quiet})`);
  check(!s.log.slice(L1).some((l) => l.text.includes(V(B, 'CAPTAINS.windhunter.name'))) && !s.log.some((l) => /질풍 같은 성장/.test(l.text)), '떠난 숨은 대장의 이름·과제는 일지에 없다');
  check(!reports(G).some((r) => r.captain === 'windhunter'), '떠난 숨은 대장 대화 없음');
}

// ───── 3. 조건 채움 → 굳음 · 소문 굴림 ─────
{
  const B = basic(), G = B.G, s = G.state, R = V(B, 'CAP_RUMOR');
  G.checkCaptains();
  const un = force(G, { windhunter: 'ok' });
  day(G, 10);
  noRandom(B, () => G.checkCaptains(), 'checkCaptains (조건 채움)');
  const cs = s.captains.windhunter;
  check(cs.status === 'challenge' && cs.ready === 10 && cs.rumor == null && G.capHidden('windhunter') && G.capFrozen(cs), `조건 채움 → ready, 아직 숨김 (${cs.ready})`);
  check(!logOn(G, /질풍|바람/, 10) && !reports(G).some((r) => r.captain === 'windhunter'), '채운 날 이름 글 없음');
  check(G.capRumorWaiting().length === 0, '채운 날에는 굴리지 않는다 (다음 날부터)');
  un();
  // 굳음: 진짜 판정으로 기한이 한참 지나도 떠나지 않는다 (기한 멈춤 글)
  cs.open = 1;
  day(G, 60);
  const ch = G.challengeOf('windhunter'), w = ch.conds.find((c) => /기한/.test(c.text));
  check(!ch.dead && w && w.ok && /10일차에 달성 — 기한 멈춤/.test(w.text), `굳은 과제의 기한은 그날에 멈춘다 (${w && w.text})`);
  // 조건이 깨져도 (dead 아님) ready 그대로
  const un2 = force(G, { windhunter: 'no' });
  R.p = 0; R.pity = 99;
  G.checkCaptains();
  check(cs.ready === 10 && cs.status === 'challenge', '굳은 뒤 조건이 깨져도 ready 그대로');
  un2();
  // 결정성: 같은 상태에서 굴림은 같은 결과, 세계 난수 0번
  R.p = 0.5; R.pity = 99;
  const snap = JSON.stringify(s);
  const seen = [];
  for (let d = 61; d < 75; d++) { day(G, d); seen.push(G.capRumorRoll()); if (cs.rumor != null) break; }
  const got = { rumor: cs.rumor, loc: cs.loc };
  G.state = JSON.parse(snap);
  const seen2 = [];
  for (let d = 61; d < 75; d++) { day(G, d); seen2.push(noRandom(B, () => G.capRumorRoll(), `capRumorRoll ${d}`)); if (G.state.captains.windhunter.rumor != null) break; }
  check(eq(seen, seen2) && got.rumor != null && G.state.captains.windhunter.rumor === got.rumor, `같은 판·같은 날은 같은 굴림 (소금) ${JSON.stringify(seen)}`);
  const c2 = G.state.captains.windhunter, C = V(B, 'CAPTAINS.windhunter'), P = V(B, `PROVINCES.${c2.loc}`);
  check(c2.loc === V(B, 'CAPTAINS.windhunter.chapters[0].province'), `소재지 = 1장 영지 (${c2.loc})`);
  const tx = `${P.name}(${G.lmRegionName(P.region)})에 ${C.title} ${C.name}${V(B, `josa(${JSON.stringify(C.name)}, '이', '가')`)} 머문다는 소문이 들려옵니다.`;
  const rp = reports(G).find((r) => r.captain === 'windhunter');
  check(rp && rp.lines[0][1] === tx && rp.lines.length === 1 && /지부를 열면 \(금화 \d+\) 다음 날/.test(rp.foot) && /^소문 — /.test(rp.title), `소문 대화: 공통 틀 + 지부 길잡이 ${JSON.stringify(rp && [rp.lines, rp.foot])}`);
  check(logOn(G, new RegExp(tx.replace(/[()]/g, '\\$&'))) && !G.capHidden('windhunter'), '소문 일지 · 소문 뒤에는 이름이 보인다');
}

// ───── 4. 보장 셈: 자리가 빈 날만 · 하루 하나 · 멈춤 ─────
{
  const B = basic(), G = B.G, s = G.state, R = V(B, 'CAP_RUMOR');
  G.checkCaptains();
  force(G, {});   // 저절로 조건을 채운 대장 표시를 지운다 (아래는 capRumorRoll 만)
  R.p = 0; R.pity = 3;
  const a = s.captains.windhunter, b = s.captains.bard;
  a.ready = 5; b.ready = 6;
  const busy = s.captains.runesmith;
  day(G, 7); G.capRumorRoll();
  check(a.rw === 1 && b.rw === 1 && a.rumor == null, `자리 빈 날 보장 셈 +1 (${a.rw}, ${b.rw})`);
  busy.status = 'pursuing';
  day(G, 8); check(G.capRumorRoll() === null && a.rw === 1, '영입 중인 대장이 있으면 굴리지도 세지도 않는다');
  busy.status = 'challenge'; busy.wait = 8;
  day(G, 9); check(G.capRumorRoll() === null && a.rw === 1, '차례를 기다리는 대장이 있으면 멈춤');
  delete busy.wait; s.capFreeDay = 10;
  day(G, 10); check(G.capRumorRoll() === null && a.rw === 1, '영입이 끝난 날은 멈춤');
  day(G, 11); G.capRumorRoll();
  check(a.rw === 2 && a.rumor == null, '다시 자리가 빈 날 +1');
  day(G, 12);
  const k = noRandom(B, () => G.capRumorRoll(), '보장 굴림');
  check(k === 'windhunter' && a.rumor === 12 && a.rp === 1 && b.rumor == null && b.rw === 3, `보장 rw ≥ pity: 먼저 채운 대장 한 명만 (${k}, b.rw ${b.rw})`);
  check(G.capRumorRoll() === null && G.capRumorsToday() === 1, '하루 하나');
  day(G, 13);
  check(G.capRumorRoll() === 'bard' && b.rumor === 13, '다음 날 다음 대장 (지부를 기다리는 소문 대장은 굴림을 막지 않는다)');
  // p 1: 하루 하나
  R.p = 1; R.pity = 99;
  const c = s.captains.beastmaster, d = s.captains.pilgrim;
  c.ready = 10; d.ready = 10;
  day(G, 14); G.capRumorRoll();
  check(c.rumor === 14 && d.rumor == null, 'p 1 이어도 하루 한 명');
}

// ───── 5. 지부 → 방문 (이미 있는 지부 · 새 지부 · 자리 · 닫힘) ─────
{
  const B = basic(), G = B.G, s = G.state, R = V(B, 'CAP_RUMOR');
  G.checkCaptains();
  R.p = 1; R.pity = 99;
  const un = force(G, { windhunter: 'ok', bard: 'ok' });
  const loc = V(B, 'CAPTAINS.windhunter.chapters[0].province');
  s.branches[loc] = true;
  day(G, 20); G.checkCaptains();
  day(G, 21); G.checkCaptains();
  const cs = s.captains.windhunter;
  const rp = reports(G).find((r) => r.captain === 'windhunter');
  check(cs.rumor === 21 && cs.met == null && cs.status === 'challenge' && rp && /이미 길드 지부가 있어, 내일 .+ 찾아옵니다\.$/.test(rp.foot) && !/차례/.test(rp.foot), `이미 지부: 길잡이 글, 소문 날에는 연락 없음 (${rp && rp.foot})`);
  day(G, 22); G.checkCaptains();
  check(cs.met === 22 && cs.status === 'pursuing' && reports(G).some((r) => r.captain === 'windhunter' && /달성/.test(r.foot || '')), `다음 날 연락·방문 → 영입 의뢰 (${cs.status})`);
  // 지부가 닫혀도 그대로
  delete s.branches[loc];
  check(cs.status === 'pursuing', '연락 뒤 지부가 닫혀도 영입은 그대로');
  // 새 지부: bard — 자리가 차 있으니 차례
  const bl = V(B, 'CAPTAINS.bard.chapters[0].province'), bc = s.captains.bard;
  day(G, 23); G.checkCaptains();
  check(bc.ready != null && bc.rumor == null, '영입 중에는 소문이 나지 않는다');
  cs.status = 'joined'; s.capFreeDay = 24;
  day(G, 24); G.checkCaptains();
  check(bc.rumor == null, '영입이 끝난 날도 소문 없음');
  day(G, 25); G.checkCaptains();
  check(bc.rumor === 25 && bc.met == null, `다음 날 소문 (${bc.rumor})`);
  day(G, 26); G.checkCaptains();
  check(bc.met == null && bc.status === 'challenge', '지부가 없으면 연락 없음');
  const g0 = s.gold, snapB = JSON.stringify(bc);
  G.buildBranch(bl);
  check(s.branches[bl] && s.gold === g0 - G.branchCost(bl) && JSON.stringify(bc) === snapB, '지부를 연 날 대장 상태는 그대로');
  check(logOn(G, new RegExp(`${V(B, 'CAPTAINS.bard.name')}에게 연락이 닿았습니다. 내일 찾아옵니다\\.`)), `지부 일지 꼬리 — 때는 하나 (${s.log[0].text})`);
  // 다른 대장이 영입 중이면 연락 뒤 차례
  s.captains.runesmith.status = 'pursuing';
  day(G, 27); G.checkCaptains();
  check(bc.met === 27 && bc.status === 'challenge' && bc.wait === 27 && G.capQueue()[0] === 'bard', `자리가 차 있으면 연락 뒤 차례 (wait ${bc.wait})`);
  s.captains.runesmith.status = 'joined'; s.capFreeDay = 27;
  day(G, 28); G.checkCaptains();
  check(bc.status === 'pursuing' && bc.wait == null, '자리가 비면 찾아온다');
  un();
}

// ───── 6. 같은 영지 둘 (항구 — shadowlord · admiral) ─────
{
  const B = basic({}, 7, 3), G = B.G, s = G.state, R = V(B, 'CAP_RUMOR');
  G.checkCaptains();
  check(s.phases.mid1 === 'open', '등급 3 → 중반 1 공개');
  const p1 = V(B, 'CAPTAINS.shadowlord.chapters[0].province'), p2 = V(B, 'CAPTAINS.admiral.chapters[0].province');
  check(p1 === p2, `같은 영지 (${p1}, ${p2})`);
  R.p = 1; R.pity = 99;
  const un = force(G, { shadowlord: 'ok', admiral: 'ok' });
  day(G, 30); G.checkCaptains();
  day(G, 31); G.checkCaptains();
  day(G, 32); G.checkCaptains();
  const a = s.captains.shadowlord, b = s.captains.admiral;
  check(a.rumor === 31 && b.rumor === 32, `소문은 하루 하나씩 (${a.rumor}, ${b.rumor})`);
  G.buildBranch(p1);
  day(G, 33); G.checkCaptains();
  check(a.status === 'pursuing' && b.met === 33 && b.wait === 33 && b.status === 'challenge', `한 지부로 둘 다 연락 — 먼저 소문난 쪽 방문, 다른 쪽 차례 (${a.status}, ${b.wait})`);
  a.status = 'joined'; s.capFreeDay = 34;
  day(G, 34); G.checkCaptains();
  check(b.status === 'challenge', '영입이 끝난 날은 다음 대장도 기다림');
  day(G, 35); G.checkCaptains();
  check(b.status === 'pursuing', '그다음 날 차례대로');
  un();
}

// ───── 7. 막힌 영지 → 같은 지역 지부 · 망명한 본거지 · canBranchWhy ─────
{
  const B = basic({}, 7, 5), G = B.G, s = G.state, R = V(B, 'CAP_RUMOR');
  G.checkCaptains();
  const home = V(B, 'homeProvince()'), HR = V(B, `PROVINCES.${home}.region`);
  // 소유 세력이 중립이 아니고 본거지 지역이 아닌 1장 영지의 대장
  const keys = Object.keys(s.captains).filter((k) => s.captains[k].status === 'challenge');
  const pick = keys.find((k) => {
    const p = V(B, `CAPTAINS.${k}.chapters[0].province`), o = G.owner(p);
    if (V(B, `PROVINCES.${p}.region`) === HR || V(B, `FACTIONS.${o}.neutral`) || G.isCalamity(o)) return false;
    return V(B, 'PROVINCE_KEYS').some((q) => q !== p && V(B, `PROVINCES.${q}.region`) === V(B, `PROVINCES.${p}.region`) && G.owner(q) !== o && G.canBranch(q));
  });
  check(!!pick, `막힌 영지 시험 대장 (${pick})`);
  if (pick) {
    const p = V(B, `CAPTAINS.${pick}.chapters[0].province`), o = G.owner(p), reg = V(B, `PROVINCES.${p}.region`);
    s.factions[o].standing = -10;
    check(G.canBranchWhy(p) === 'standing' && !G.canBranch(p), `평판 0 미만 → canBranchWhy 'standing' (${G.canBranchWhy(p)})`);
    R.p = 1; R.pity = 99;
    const un = force(G, { [pick]: 'ok' });
    day(G, 40); G.checkCaptains();
    day(G, 41); G.checkCaptains();
    const cs = s.captains[pick], rp = reports(G).find((r) => r.captain === pick);
    check(cs.rumor === 41 && rp && /지금은 그 영지에 지부를 세울 수 없습니다 \(소유 세력 평판 0 미만\) — 막혀 있는 동안은 같은 지역/.test(rp.foot), `막힌 영지 길잡이 (${rp && rp.foot})`);
    const t0 = G.toast; let toast = ''; G.toast = (x) => { toast = x; };
    G.buildBranch(p); G.toast = t0;
    check(/소유 세력 평판 0 이상 필요/.test(toast) && !s.branches[p], `막힌 영지 지부 시도: 진짜 까닭 알림 (${toast})`);
    const q = V(B, 'PROVINCE_KEYS').find((x) => x !== p && V(B, `PROVINCES.${x}.region`) === reg && G.owner(x) !== o && G.canBranch(x));
    G.buildBranch(q);
    check(s.branches[q] && G.capContact(pick) && logOn(G, new RegExp(`${V(B, `CAPTAINS.${pick}.name`)}에게 연락이 닿았습니다`)), `같은 지역 지부(${q})로 연락이 닿는다`);
    day(G, 42); G.checkCaptains();
    check(cs.met === 42 && cs.status === 'pursuing', '같은 지역 지부 → 다음 날 방문');
    // 막힘이 풀리면 같은 지역 지부는 더는 세지 않는다 (연락 전 대장)
    s.factions[o].standing = 10;
    cs.met = null; delete cs.met;
    check(!G.capContact(pick), '막힘이 풀리면 그 영지의 지부만 센다');
    un();
  }
  // canBranchWhy 다른 까닭
  check(G.canBranchWhy(home) === 'home' && G.canBranchText('home') === '본거지에는 지부를 세우지 않습니다.', 'canBranchWhy 본거지');
  const have = Object.keys(s.branches).find((p) => s.branches[p]);
  if (have) check(G.canBranchWhy(have) === 'have', 'canBranchWhy 이미 있음');
  const B1 = basic({}, 7, 0), hi = V(B1, 'PROVINCE_KEYS').find((p) => V(B1, `PROVINCES.${p}.tier`) > 0);
  check(B1.G.canBranchWhy(hi) === 'rank', 'canBranchWhy 등급');
  // 망명한 본거지: 소문 영지가 새 본거지면 연락이 닿는다
  {
    const B2 = basic({}, 7, 5), G2 = B2.G, s2 = G2.state;
    G2.checkCaptains();
    const k = 'hexer', cs = s2.captains[k], p = V(B2, `CAPTAINS.${k}.chapters[0].province`);
    cs.ready = 1; cs.rumor = 2; cs.loc = p;
    check(!G2.capContact(k), '지부 없는 소문 대장: 연락 없음');
    s2.home = p; V(B2, `setHome(${JSON.stringify(p)})`);
    check(G2.capContact(k) && /이미 길드 본거지가 있어/.test(G2.capRumorGuide(k)), '본거지(망명)가 그 영지면 연락이 닿는다');
    V(B2, `setHome(${JSON.stringify(home)})`);
  }
}

// ───── 8. 맞수 합류 · 소문 대장 떠남 ─────
{
  const B = basic({}, 7, 5), G = B.G, s = G.state;
  G.checkCaptains();
  const un = force(G, { hexer: 'dead', saintknight: 'dead' });
  const h = s.captains.hexer, sk = s.captains.saintknight;
  h.ready = 3; h.rumor = 4; h.loc = V(B, 'CAPTAINS.hexer.chapters[0].province');
  day(G, 50); G.checkCaptains();
  check(h.status === 'lost' && !h.quiet && logOn(G, new RegExp(`${V(B, 'CAPTAINS.hexer.name')}의 영입 과제를 이룰 수 없게`)), '소문 난 대장은 이름과 함께 떠난다');
  check(sk.status === 'lost' && sk.quiet === 1 && !logOn(G, new RegExp(V(B, 'CAPTAINS.saintknight.name'))), '소문 전 대장은 이름 없이 떠난다');
  un();
  // 진짜 맞수 합류 (apart) — 맞수가 있는 대장 하나
  const ks = Object.keys(s.captains).filter((k) => s.captains[k].status === 'challenge' && G.apartRivals(k).length);
  if (ks.length) {
    const k = ks[0], r = G.apartRivals(k)[0];
    s.captains[r].status = 'joined';
    day(G, 51); G.checkCaptains();
    check(s.captains[k].status === 'lost' && s.captains[k].quiet === 1, `숨은 대장의 맞수 합류 → 소리 없이 떠남 (${k} ← ${r})`);
  }
}

// ───── 9. 부장 후보 · 부장에서 돌아옴 · 영입 의뢰 지부 ×1.1 ─────
{
  const B = basic({}, 7, 5), G = B.G, s = G.state;
  G.checkCaptains();
  const tb = G.tbCands();
  if (!tb.length) console.log('  (봉인의 속삭임 세력 없음 — 부장 후보 검사 건너뜀)');
  else {
    const pool = V(B, 'CAPTAIN_PHASES').flatMap((ph) => ph.list).filter((k) => ['locked', 'challenge', 'lost'].includes(s.captains[k].status));
    const free = pool.slice(-2);
    pool.forEach((k, i) => { if (!free.includes(k)) { if (i % 2) s.captains[k].ready = 1; else { s.captains[k].ready = 1; s.captains[k].rumor = 2; } } });
    G.fireTiebreak(tb[0]);
    const lts = ((s.tiebreak && s.tiebreak.heroes) || []).filter((h) => h.kind === 'lt').map((h) => h.cap);
    check(lts.length && lts.every((k) => free.includes(k)), `부장은 조건 전·소문 전 대장만 (${lts.join(',')} ⊂ ${free.join(',')})`);
    // 돌아온 대장은 숨은 과제 (조건 표시를 지움)
    const k = lts[0], cs = s.captains[k];
    cs.was = 'challenge'; cs.ready = 5; cs.rumor = 6; cs.loc = 'royal'; cs.met = 7; cs.rs = 1; cs.quiet = 1;
    G.tbRestoreCaptain(k);
    check(cs.status === 'challenge' && cs.ready == null && cs.rumor == null && cs.met == null && cs.loc == null && cs.rs == null && cs.quiet == null && G.capHidden(k), '부장에서 돌아온 대장은 숨은 과제로 (rs·quiet 도 지움)');
  }
  // 영입 의뢰: 지부가 있어도 ×1.1 없음 (opts.noBranchPay)
  const seen = [];
  const mk = G.makeContract;
  G.makeContract = function (o) { seen.push(o); return mk.call(this, o); };
  const k = 'windhunter', cs = s.captains[k], p = V(B, `CAPTAINS.${k}.chapters[0].province`);
  cs.status = 'pursuing'; cs.ch = 0; s.branches[p] = true;
  ['capFreeDay'].forEach((f) => delete s[f]);
  day(G, 60); G.checkCaptains();
  G.makeContract = mk;
  const o = seen.find((x) => x.province === p && x.noDeadline);
  check(o && o.noBranchPay === true, `영입 의뢰 makeContract 에 noBranchPay (${o && o.noBranchPay})`);
  // makeContract: 같은 난수로 noBranchPay 만 다르면 보수가 1/1.1
  const mkPay = (nb) => { const r = mulberry(5); const M0 = B.ctx.Math.random; B.ctx.Math.random = r; const c = G.makeContract({ province: p, type: 'escort', level: 5, noBranchPay: nb }); B.ctx.Math.random = M0; return c.reward; };
  const p1 = mkPay(false), p0 = mkPay(true);
  check(p1 > p0 && Math.abs(p1 / p0 - 1.1) < 0.05, `지부 영지 보수: 보통 ${p1} · noBranchPay ${p0}`);
}

// ───── 10. 스카우팅 판: 덧굴림 · 까닭 줄 · 시험 ─────
{
  const B = boot({ unit: true, pace: true, scout: true }, 88);
  const G = B.G;
  G.newGame('battle');
  G.chooseStarter(V(B, 'STARTER_CAPTAINS')[0]);
  const s = G.state;
  check(s.scoutRule === 1 && s.capRumor === 1, '스카우팅 판도 s.capRumor');
  G.rankIndex = () => 5;
  s.pendingReports = []; s.gold = 99999;
  G.checkCaptains();
  check(eq(G.capScoutWaiting(), []) && G.capScoutLine('frostjarl') === '', '소문 판은 소문 대장 넷 특례 없음');
  const un = force(G, { frostjarl: 'ok', titan: 'ok' });
  const R = V(B, 'CAP_RUMOR');
  R.p = 0; R.pity = 99;
  day(G, 30); G.checkCaptains();
  const fj = s.captains.frostjarl, ti = s.captains.titan;
  check(fj.ready === 30 && fj.rumor == null && G.capHidden('frostjarl'), '조건 채움 (숨김)');
  day(G, 31);
  const P0 = G.capScoutP;
  G.capScoutP = () => 1;
  s.pendingReports = [];
  const got = noRandom(B, () => G.capScoutRoll('hunt', 'hunt', G.scoutWeek()), '스카우트 덧굴림');
  G.capScoutP = P0;
  const hit = got.filter(Boolean)[0];
  check(got.filter(Boolean).length === 1 && s.captains[hit].rumor === 31 && s.captains[hit].rs === 1, `스카우트 덧굴림은 하루 하나 (${JSON.stringify(got)})`);
  check(eq(G.capScoutRoll('hunt', 'hunt', G.scoutWeek()).filter(Boolean), []), '같은 날 두 번째 덧굴림 없음');
  const rpF = reports(G).find((r) => r.captain === hit), news = s.scout.news.find((x) => x.t === 'cap' && x.key === hit);
  check(news && /^대륙 수배 — /.test(news.text) && /머문다는 소문이 들려옵니다/.test(news.text), `금테 줄 (${news && news.text})`);
  if (hit === 'frostjarl') check(rpF && rpF.lines.length === 2 && /길드의 겨울 파수 이야기를 들었다는 소문입니다/.test(rpF.lines[1][1]), '소문 대장 넷은 까닭 줄을 그대로');
  else check(rpF && rpF.lines.length === 1, '넷 밖의 대장은 까닭 줄 없음');
  // 그 영지에 지부 → 다음 날 영입 시험
  const loc = s.captains[hit].loc;
  s.branches[loc] = true;
  day(G, 32); G.checkCaptains();
  const cs = s.captains[hit];
  check(cs.met === 32 && cs.status === 'pursuing' && cs.tAt === 32, `연락 → 영입 시험 (${cs.status}, tAt ${cs.tAt})`);
  un();
}

// ───── 11. 옛 저장 (playtest/near_final.json) ─────
{
  const raw = fs.readFileSync(path.join(ROOT, 'playtest', 'near_final.json'), 'utf8');
  const before = JSON.parse(raw);
  const store = { 'pixel-guild-save-v4': raw };
  const B = boot({}, 7, store), G = B.G;
  check(G.load() === true, '옛 저장을 불러온다');
  const s = G.state;
  check(s.capRumor === 1, '불러오면 s.capRumor = 1 (뒤에 열리는 시기만 소문 규칙)');
  const st = (S) => Object.fromEntries(Object.entries(S.captains).filter(([k]) => before.captains[k]).map(([k, c]) => [k, c.status]));
  check(eq(st(s), st(before)), '대장 상태 그대로');
  const ch = Object.keys(s.captains).filter((k) => before.captains[k] && before.captains[k].status === 'challenge');
  check(ch.length && ch.every((k) => s.captains[k].known === 1 && !G.capHidden(k)), `열려 있던 과제는 cs.known (옛 규칙, 이름 보임) ${ch.join(',')}`);
  const pend = Object.keys(s.captains).filter((k) => ['pursuing', 'joined', 'lost'].includes(s.captains[k].status));
  check(pend.every((k) => !s.captains[k].known), '영입 중·합류·떠남은 손대지 않음');
  let err = null;
  try { for (let i = 0; i < 6; i++) { G.nextDay(); s.pendingReports = []; } } catch (e) { err = e; }
  check(!err, `옛 저장 6일 진행 ${err && err.stack}`);
  // known 대장: 조건을 채우면 옛 규칙대로 바로 찾아온다 (소문 없이)
  const k = ch.find((x) => G.state.captains[x].status === 'challenge');
  if (k) {
    const S2 = G.state;
    Object.values(S2.captains).forEach((c) => { if (c.status === 'pursuing') c.status = 'joined'; delete c.wait; });
    delete S2.capFreeDay;
    const un = force(G, { [k]: 'ok' });
    S2.pendingReports = []; G.checkCaptains(); un();
    check(S2.captains[k].status === 'pursuing' && S2.captains[k].rumor == null, `cs.known 대장은 옛 길로 바로 방문 (${k} ${S2.captains[k].status})`);
  }
}

// ───── 12. 스카우팅 옛 판: 조건 채운 소문 대장 넷 → 불러오면 cs.known — 옛 기본 규칙 (조건을 채우면 찾아옴, 스카우트 찾기·s.scout.wait.caps 없음) ─────
{
  const store = {};
  const A = boot({ unit: true, pace: true, scout: true, rumor: false }, 99, store), GA = A.G;
  GA.newGame('battle');
  GA.chooseStarter(V(A, 'STARTER_CAPTAINS')[0]);
  GA.rankIndex = () => 5;
  GA.state.pendingReports = [];
  GA.checkCaptains();
  const un = force(GA, { frostjarl: 'ok' });
  GA.checkCaptains(); un();
  check(GA.state.captains.frostjarl.ready != null && !GA.state.captains.frostjarl.found && !GA.state.capRumor, '옛 스카우팅 판: 조건 채운 소문 대장 (찾기 전)');
  GA.scoutWait().caps.frostjarl = 1;
  GA.save();
  const Bn = boot({ unit: true, pace: true, scout: true }, 99, store), G = Bn.G;
  check(G.load() === true, '옛 스카우팅 판 불러옴');
  const s = G.state, cs = s.captains.frostjarl;
  check(s.capRumor === 1 && cs.known === 1 && cs.status === 'challenge' && !G.capHidden('frostjarl'), 'cs.known (상태 그대로 · 이름 보임)');
  check(eq(G.capScoutWaiting(), []) && G.capScoutLine('frostjarl') === '', `소문 판에는 넷 특례가 없다 (${G.capScoutWaiting()})`);
  G.rankIndex = () => 5;
  const P0 = G.capScoutP; G.capScoutP = () => 1;
  const got = G.capScoutRoll('hunt', 'hunt', G.scoutWeek()); G.capScoutP = P0;
  check(!got.includes('frostjarl') && cs.found == null && cs.rumor == null, `스카우트 굴림은 known 대장을 건드리지 않는다 (${JSON.stringify(got)})`);
  Object.values(s.captains).forEach((c) => { if (c.status === 'pursuing') c.status = 'joined'; delete c.wait; });
  delete s.capFreeDay;
  s.day += 1; s.pendingReports = [];
  const un2 = force(G, { frostjarl: 'ok' });
  G.checkCaptains(); un2();
  check(cs.status === 'pursuing' && cs.rumor == null && cs.met == null, `known 넷은 조건을 채우면 바로 찾아온다 — 옛 기본 규칙 (${cs.status})`);
  // 조건이 깨져 있으면 기다린다 (굳지 않음 — capFrozen 은 known 을 보지 않는다)
  const B2 = boot({ unit: true, pace: true, scout: true }, 99, { ...store }), G2 = B2.G;
  G2.load(); G2.rankIndex = () => 5;
  const c2 = G2.state.captains.frostjarl;
  Object.values(G2.state.captains).forEach((c) => { if (c.status === 'pursuing') c.status = 'joined'; delete c.wait; });
  delete G2.state.capFreeDay; G2.state.day += 1;
  const un3 = force(G2, { frostjarl: 'no' });
  G2.checkCaptains(); un3();
  check(c2.status === 'challenge' && !G2.capFrozen(c2), 'known 넷: 조건이 깨져 있으면 과제 그대로 (굳지 않음)');
}

// ───── 13. 저장 왕복 · 끈 손잡이 판 ─────
{
  const B = basic(), G = B.G, s = G.state;
  G.checkCaptains();
  Object.assign(s.captains.windhunter, { ready: 3, rumor: 4, loc: 'wheat', rw: 1 });
  s.captains.bard.status = 'lost'; s.captains.bard.quiet = 1;
  G.save();
  const keep = JSON.stringify([s.capRumor, s.captains]);
  check(G.load() === true && JSON.stringify([G.state.capRumor, G.state.captains]) === keep, '저장 왕복: s.capRumor · ready · rumor · loc · rw · quiet');
}

// ───── 14. 봇 JSON (기본 켬 · 끔) ─────
{
  const run = (env) => JSON.parse(cp.execFileSync('node', [path.join(ROOT, 'tools', 'sim', 'bot.js'), '1', '60'], { env: { ...process.env, SIM_JSON: '1', ...env }, maxBuffer: 64 << 20 }).toString());
  const on = run({}), off = run({ SIM_CAPRUMOR_KNOBS: '{"on":false}' });
  const r1 = Array.isArray(on) ? on[0] : on, r0 = Array.isArray(off) ? off[0] : off;
  check(r1 && r1.capRumor && r1.capRumor.how && Array.isArray(r1.capRumor.branch), `켠 판 JSON 에 capRumor ${JSON.stringify(r1 && r1.capRumor && r1.capRumor.how)}`);
  check(r0 && !('capRumor' in r0), '끈 판 JSON 에는 capRumor 가 없다');
}

// ───── 15. 화면 읽기: 소재지 줄 · 지도 줄 · 📍 · 연락 일지 (읽기만 — 상태·난수 그대로) ─────
{
  const B = basic({}, 7, 5), G = B.G, s = G.state;
  G.checkCaptains();
  const name = (k) => V(B, `CAPTAINS.${k}.name`), prov = (k) => V(B, `CAPTAINS.${k}.chapters[0].province`);
  // 본거지 지역 밖·중립 아닌 세력의 1장 영지이고 같은 지역에 지부를 열 수 있는 다른 영지가 있는 대장 (막힘 줄까지 보려고)
  const HR = V(B, 'PROVINCES[homeProvince()].region');
  const k = Object.keys(s.captains).filter((x) => s.captains[x].status === 'challenge').find((x) => {
    const q0 = prov(x), o = G.owner(q0), rg = V(B, `PROVINCES.${q0}.region`);
    return rg !== HR && !V(B, `FACTIONS.${o}.neutral`) && !G.isCalamity(o) && G.canBranch(q0)
      && V(B, 'PROVINCE_KEYS').some((q) => q !== q0 && V(B, `PROVINCES.${q}.region`) === rg && G.owner(q) !== o && G.canBranch(q));
  }) || 'windhunter';
  const cs = s.captains[k], p = prov(k), P = V(B, `PROVINCES.${p}.name`);
  check(G.capRumorInfo(k) === null && G.capRumorLocText(k) === '' && eq(G.capRumorPins(), []), '소문 전: 소재지 없음');
  check(G.capRumorMapLines(p).length === 0, '소문 전: 지도 줄 없음 (이름 숨김)');
  Object.assign(cs, { ready: 10, rumor: 11, loc: p });
  delete s.branches[p];
  const snap = JSON.stringify(s), c0 = B.calls();
  const I = G.capRumorInfo(k), txt = G.capRumorLocText(k), lines = G.capRumorMapLines(p), pins = G.capRumorPins();
  check(B.calls() === c0 && JSON.stringify(s) === snap, '화면 읽기는 상태·Math.random 을 건드리지 않는다');
  check(I && I.p === p && !I.own && !I.contact && I.can && I.cost === G.branchCost(p), `소재지 정보 ${JSON.stringify(I)}`);
  check(txt === `${P} · 지부 없음`, `카드 📍 줄: 지부 없음 (${txt})`);
  check(lines.length === 1 && lines[0].startsWith(`소문: ${name(k)}`) && /이곳에 머문다 — 지부를 열면 다음 날 찾아옴$/.test(lines[0]), `지도 줄 (${lines[0]})`);
  check(eq(pins, [p]), `📍 (${pins})`);
  s.branches[p] = true;
  check(G.capRumorLocText(k) === `${P} · 지부 있음 — 내일 찾아옴` && eq(G.capRumorPins(), []) && /연락이 닿아 내일 찾아옴$/.test(G.capRumorMapLines(p)[0]), `지부 있음 (${G.capRumorLocText(k)})`);
  s.captains.runesmith.status = 'pursuing';
  check(/지부 있음 — 차례 대기$/.test(G.capRumorLocText(k)) && /차례가 되면 찾아옴$/.test(G.capRumorMapLines(p)[0]), `영입 중인 대장이 있으면 차례 대기 (${G.capRumorLocText(k)})`);
  delete s.branches[p];
  check(/이곳에 머문다 — 지부를 열면 앞 대장의 영입이 끝난 뒤 찾아옴$/.test(G.capRumorMapLines(p)[0]) && !/다음 날/.test(G.capRumorMapLines(p)[0]), `영입 중: 지도 줄 때는 하나 (${G.capRumorMapLines(p)[0]})`);
  check(/^지금 영입 중인 대장의 영입이 끝난 다음 날 .+ 찾아옵니다\.$/.test(G.capRumorGuide(k).split('(금화 ')[1].replace(/^\d+\) /, '')), `영입 중: 길잡이 (${G.capRumorGuide(k)})`);
  // 영입 중에 지부를 열면 일지도 때는 하나
  G.buildBranch(p);
  check(/에게 연락이 닿았습니다\. 지금 영입 중인 대장의 영입이 끝난 다음 날 찾아옵니다\.$/.test(s.log[0].text), `영입 중 지부 일지 (${s.log[0].text})`);
  s.captains.runesmith.status = 'joined';
  delete s.branches[p];
  // 막힌 영지: 같은 지역 다른 영지에 「이웃」 줄, 지부를 열면 연락 닿음
  const o = G.owner(p), reg = V(B, `PROVINCES.${p}.region`);
  const q = V(B, 'PROVINCE_KEYS').find((x) => x !== p && V(B, `PROVINCES.${x}.region`) === reg && G.owner(x) !== o && G.canBranch(x));
  if (!V(B, `FACTIONS.${o}.neutral`) && q && reg !== V(B, `PROVINCES[homeProvince()].region`)) {
    s.factions[o].standing = -5;
    check(/지부 불가\(소유 세력 평판 0 미만\) — 같은 지역 .+ 지부도 됨$/.test(G.capRumorLocText(k)), `막힘 카드 줄 (${G.capRumorLocText(k)})`);
    check(/지금은 지부 불가/.test(G.capRumorMapLines(p)[0]) && /같은 지역 .+에 머문다 — 그곳이 막혀 있어 이 영지에 지부를 열어도 다음 날 찾아옴$/.test(G.capRumorMapLines(q)[0] || ''), `막힘 지도 줄 (${G.capRumorMapLines(q)[0]})`);
    // Q95: 「<지방> 보기 ▶」 — 같은 지역에서 지금 지부를 열 수 있는 가장 싼 영지 (봇과 같은 고름)
    const alt = G.capRumorAlt(k), inR = V(B, 'PROVINCE_KEYS').filter((x) => V(B, `PROVINCES.${x}.region`) === reg && G.canBranch(x));
    check(alt && inR.includes(alt) && inR.every((x) => G.branchCost(x) >= G.branchCost(alt)) && eq(G.capRumorAltsAt(p), [alt]) && eq(G.capRumorAltsAt(alt), []), `막힘: 보기 단추 영지 (${alt})`);
    s.branches[q] = true;
    check(/— 같은 지역 .+의 지부·본거지로 연락이 닿았습니다\. 내일 찾아옵니다\.$/.test(G.capRumorLocText(k)) && eq(G.capRumorPins(), []), `같은 지역 지부로 연락 (${G.capRumorLocText(k)})`);
    check(G.capRumorAlt(k) === null && eq(G.capRumorAltsAt(p), []), '연락이 닿으면 보기 단추 없음');
    delete s.branches[q]; s.factions[o].standing = 10;
  } else check(false, `막힘 줄 시험 대장을 찾지 못함 (${k})`);
  // 연락 → 차례 일지는 「지부로 연락이 닿았습니다」
  s.branches[p] = true; s.captains.runesmith.status = 'pursuing';
  const un = force(G, { [k]: 'ok', runesmith: null });
  day(G, 12); G.checkCaptains(); un();
  check(cs.met === 12 && cs.wait === 12 && logOn(G, new RegExp(`${name(k)}에게 길드 지부로 연락이 닿았습니다 — `), 12), '연락 뒤 차례 일지');
  check(G.capRumorInfo(k) === null && G.capRumorLocText(k) === '', '연락 뒤에는 소재지 줄 없음 (차례 줄)');
  // 끈 판: 화면 읽기는 모두 비어 있다
  const Off = basic({ rumor: false });
  check(Off.G.capRumorInfo('windhunter') === null && eq(Off.G.capRumorPins(), []) && eq(Off.G.capRumorMapLines(p), []), '끈 판: 소문 화면 없음');
}

// ───── 16. CR 검토·주인 12-09 「이웃 지역 지부」: 지역 전체가 막힘 (한 세력이 다 쥔 지역 · 배신자 길드 평판 상한) → 이웃 지역 지부로 연락 ─────
//   이웃 지역 = 영지 인접(ADJACENCY)으로 맞닿은 지역 (capNeighborRegions). 이웃 지역도 모두 막혀 지부를 세울 곳이 없으면 본거지 (capShutWay — 영영 못 찾아오는 대장 없음)
{
  const B = basic({}, 7, 5), G = B.G, s = G.state, R = V(B, 'CAP_RUMOR'), PROV = V(B, 'PROVINCES'), RN = (r) => G.lmRegionName(r);
  G.checkCaptains();
  const k = 'dragonslayer', p = V(B, `CAPTAINS.${k}.chapters[0].province`), reg = PROV[p].region, homeReg = V(B, 'PROVINCES[homeProvince()].region');
  const inReg = V(B, 'PROVINCE_KEYS').filter((q) => PROV[q].region === reg);
  const owners = [...new Set(inReg.map((q) => G.owner(q)))];
  check(reg !== homeReg && owners.length === 1, `용의 등뼈는 한 세력의 지역 (${reg}: ${owners.join(',')})`);
  // 이웃 지역은 영지 인접에서 — 세계 표의 borders 와 같다
  const nb = G.capNeighborRegions(reg);
  check(nb.length >= 2 && !nb.includes(homeReg) && !nb.includes(reg) && eq([...nb].sort(), [...V(B, `WORLD.regions.${reg}.borders`)].sort()), `이웃 지역 (${nb.join(',')})`);
  check(Object.keys(V(B, 'WORLD.regions')).every((r) => eq([...G.capNeighborRegions(r)].sort(), [...(V(B, `WORLD.regions.${r}.borders`) || [])].sort())), '모든 지역의 이웃 = borders');
  const f = owners[0];
  s.traitor = { [f]: true };
  G.changeStanding(f, -200, 0, true);
  G.changeStanding(f, 500, 0, true);   // 배신자 길드 — 평판은 traitorCap 위로 오르지 않는다
  check(G.standing(f) < 0 && inReg.every((q) => !G.canBranch(q)), `배신자 상한 평판 ${G.standing(f)} — 지역 어디에도 지부 불가`);
  check(G.capRegionShut(reg) && G.capShutWay(reg) === null, 'capRegionShut · 이웃 지역에 지부가 없다 (capShutWay null)');
  const open = nb.filter((r) => !G.capRegionShut(r)), openNames = open.map(RN).join('·');
  check(open.length >= 1, `지부를 세울 수 있는 이웃 지역 (${open.join(',')})`);
  R.p = 1; R.pity = 99;
  const un = force(G, { [k]: 'ok' });
  day(G, 2); G.checkCaptains();
  day(G, 3); G.checkCaptains();
  const cs = s.captains[k], rp = reports(G).find((r) => r.captain === k);
  // 이웃 지역에 지부가 없으면 연락 없음 (본거지 대체 없음)
  check(cs.rumor === 3 && rp && rp.foot.includes(`그 지역(${RN(reg)}) 어디에도 지부를 세울 수 없습니다`) && rp.foot.includes(`이웃 지역(${openNames})에 길드 지부를 열어도 됩니다`) && !/본거지/.test(rp.foot), `지역 전체 막힘 길잡이 (${rp && rp.foot})`);
  check(!G.capContact(k) && G.capRumorLocText(k).endsWith(`${RN(reg)} 어디에도 지부를 세울 수 없어 이웃 지역(${openNames})의 지부도 됨`) && eq(G.capRumorPins(), [p]), `이웃 지역 지부 없음 → 연락 없음 · 카드 📍 줄 (${G.capRumorLocText(k)})`);
  check((G.capRumorMapLines(p)[0] || '').endsWith(`이웃 지역(${openNames})의 지부도 됨`), `지도 줄 (${G.capRumorMapLines(p)[0]})`);
  noRandom(B, () => { day(G, 3); G.checkCaptains(); }, '연락 없는 날');
  check(cs.met == null && cs.status === 'challenge', '이웃 지역 지부 없이는 찾아오지 않는다');
  // 이웃 지역 영지 칸: 「이웃 지역 <지역>의 <지방>에 머문다」 · 같은 지역도 이웃도 아닌 영지는 줄 없음
  const nq = V(B, 'PROVINCE_KEYS').find((q) => open.includes(PROV[q].region) && G.canBranch(q));
  check((G.capRumorMapLines(nq)[0] || '').includes(`이웃 지역 ${RN(reg)}의 ${PROV[p].name}에 머문다`), `이웃 지역 영지 칸 (${G.capRumorMapLines(nq)[0]})`);
  const far = V(B, 'PROVINCE_KEYS').find((q) => PROV[q].region !== reg && !nb.includes(PROV[q].region) && G.canBranch(q));
  check(eq(G.capRumorMapLines(far), []), `이웃이 아닌 지역 영지 칸은 줄 없음 (${far})`);
  // 봇: 이웃 지역에서 세울 수 있는 가장 싼 영지에 지부 — 화면의 「<지방> 보기 ▶」 단추와 같은 영지
  const alt = G.capRumorAlt(k);
  check(alt && open.includes(PROV[alt].region) && eq(G.capRumorAltsAt(p), [alt]), `지역 전체 막힘: 보기 단추는 이웃 지역 영지 (${alt})`);
  const st = { branch: [] };
  capBranchBot(G, st, PROV);
  const bq = st.branch.length ? st.branch[0][1] : null;
  const cheapest = V(B, 'PROVINCE_KEYS').filter((q) => q !== bq && nb.includes(PROV[q].region) && G.canBranch(q)).every((q) => G.branchCost(q) >= G.branchCost(bq));
  check(bq && bq === alt && s.branches[bq] && open.includes(PROV[bq].region) && cheapest && G.capContact(k), `봇이 이웃 지역 가장 싼 영지에 지부 (${bq} · ${bq && PROV[bq].region})`);
  check(/에게 연락이 닿았습니다/.test(s.log[0].text), `지부 일지 꼬리 (${s.log[0].text})`);
  check(G.capShutWay(reg) === 'near' && G.capRumorLocText(k).endsWith(`이웃 지역(${RN(PROV[bq].region)})의 지부로 연락이 닿았습니다. 내일 찾아옵니다.`) && eq(G.capRumorPins(), []), `이웃 지역 지부로 연락 (${G.capRumorLocText(k)})`);
  check(G.capRumorAlt(k) === null && eq(G.capRumorAltsAt(p), []), '이웃 지역 지부로 닿으면 보기 단추 없음');
  check(/이웃 지역\(.+\)의 길드 지부로 연락이 닿아/.test(G.capRumorGuide(k)) && /이웃 지역\(.+\)의 지부로 연락이 닿아 내일 찾아옴$/.test(G.capRumorMapLines(p)[0] || ''), `이웃 지부 길잡이·지도 줄 (${G.capRumorMapLines(p)[0]})`);
  day(G, 4); G.checkCaptains();
  check(cs.met === 4 && cs.status === 'pursuing', `다음 날 이웃 지역 지부로 연락 → 방문 (${cs.status}, met ${cs.met})`);
  un();
  // 이웃 지역도 모두 막혀 지부를 세울 곳이 없으면 본거지로 (영영 찾아오지 못하는 대장은 없다)
  const B2 = basic({}, 7, 5), G2 = B2.G, s2 = G2.state;
  G2.checkCaptains();
  const c2 = s2.captains[k]; c2.ready = 1; c2.rumor = 2; c2.loc = p;
  const nbOwners = [...new Set(V(B2, 'PROVINCE_KEYS').filter((q) => nb.includes(PROV[q].region)).map((q) => G2.owner(q)))];
  s2.factions[f].standing = -5;
  check(G2.capRegionShut(reg) && !G2.capContact(k) && G2.capShutWay(reg) === null, '평판 -5 로 지역 전체가 막혀도 이웃 지역이 열려 있으면 본거지로 닿지 않는다');
  nbOwners.forEach((o) => { s2.factions[o].standing = -5; });
  check(nb.every((r) => G2.capRegionShut(r) && !G2.capRegionBase(r)) && G2.capShutWay(reg) === 'home' && G2.capContact(k), `이웃 지역(${nbOwners.join(',')} 평판 -5)도 모두 막힘 → 본거지로 닿음`);
  const I2 = G2.capRumorInfo(k);
  check(I2 && I2.shut && G2.capRumorAlt(k) === null && G2.capRumorLocText(k).endsWith(`${RN(reg)}${V(B2, `josa(${JSON.stringify(RN(reg))}, '과', '와')`)} 이웃 지역 어디에도 지부를 세울 수 없어 본거지로 연락이 닿았습니다. 내일 찾아옵니다.`)
    && /그 지역\(.+\)과 이웃 지역 어디에도 지부를 세울 수 없어 \(.+\) 길드 본거지로 연락이 닿아/.test(G2.capRumorGuide(k)) && /본거지로 연락이 닿아 내일 찾아옴$/.test(G2.capRumorMapLines(p)[0] || ''),
    `본거지 대체 글 (${G2.capRumorLocText(k)} | ${G2.capRumorMapLines(p)[0]})`);
  day(G2, 3); G2.checkCaptains();
  check(c2.met === 3 && c2.status === 'pursuing', `이웃 지역도 모두 막히면 본거지로 연락 → 방문 (${c2.status}, met ${c2.met})`);
  // 이웃 지역 하나가 다시 열리면 본거지 대체는 없다 (연락이 닿기 전이면)
  const B3 = basic({}, 7, 5), G3 = B3.G, s3 = G3.state;
  G3.checkCaptains();
  const c3 = s3.captains[k]; c3.ready = 1; c3.rumor = 2; c3.loc = p;
  [f, ...nbOwners].forEach((o) => { s3.factions[o].standing = -5; });
  check(G3.capContact(k), '모두 막힘: 본거지');
  const reopen = nbOwners.find((o) => o !== f);
  s3.factions[reopen].standing = 5;
  check(G3.capShutWay(reg) === null && !G3.capContact(k), `이웃 세력(${reopen}) 평판이 오르면 이웃 지역에 지부를 열어야`);
  // 막힌 이웃 지역이라도 이미 지부가 있으면 그 지부로 닿는다
  s3.factions[reopen].standing = -5;
  const bq3 = V(B3, 'PROVINCE_KEYS').find((q) => nb.includes(PROV[q].region));
  s3.branches[bq3] = true;
  check(G3.capRegionShut(PROV[bq3].region) && G3.capShutWay(reg) === 'near' && G3.capContact(k) && G3.capRumorLocText(k).includes(`이웃 지역(${RN(PROV[bq3].region)})의 지부로`), `막힌 이웃 지역의 지부 (${G3.capRumorLocText(k)})`);
  // 본거지 지역과 맞닿은 지역: 이웃 지역의 본거지로 닿는다 (한 세력이 다 쥔 지역 — 섬)
  const B4 = basic({}, 7, 5), G4 = B4.G, s4 = G4.state;
  G4.checkCaptains();
  const ir = Object.keys(V(B4, 'WORLD.regions')).find((r) => r !== homeReg && G4.capNeighborRegions(r).includes(homeReg)
    && new Set(V(B4, 'PROVINCE_KEYS').filter((q) => PROV[q].region === r).map((q) => G4.owner(q))).size === 1);
  const iq = V(B4, 'PROVINCE_KEYS').find((q) => PROV[q].region === ir), c4 = s4.captains[k];
  c4.ready = 1; c4.rumor = 2; c4.loc = iq;
  s4.factions[G4.owner(iq)].standing = -5;
  check(G4.capRegionShut(ir) && G4.capShutWay(ir) === 'near' && G4.capContact(k) && G4.capRumorLocText(k).includes(`이웃 지역(${RN(homeReg)})의 본거지로 연락이 닿았습니다.`), `본거지 지역과 맞닿은 ${ir} (${G4.capRumorLocText(k)})`);
}

// ───── 17. CR 검토: 맞수 줄·떠남 까닭에 소문 전 대장 이름이 없다 ─────
{
  const B = basic({}, 7, 5), G = B.G, s = G.state;
  G.checkCaptains();
  // 맞수 셋 이상을 가진 대장 (교단 편 — 성광 기사)
  const k = Object.keys(s.captains).find((x) => s.captains[x].status === 'challenge' && G.apartRivals(x).length >= 2 && G.apartRivals(x).some((r) => G.capHidden(r)));
  check(!!k, `숨은 맞수가 있는 대장 (${k})`);
  if (k) {
    const cs = s.captains[k]; cs.ready = 1; cs.rumor = 2; cs.loc = V(B, `CAPTAINS.${k}.chapters[0].province`);
    const riv = G.apartRivals(k), hid = riv.filter((r) => G.capHidden(r)), hidNames = hid.map((r) => V(B, `CAPTAINS.${r}.name`));
    const ap = G.challengeOf(k).conds.filter((c) => /동시 영입 불가/.test(c.text)).map((c) => c.text).join(' ');
    check(ap && !hidNames.some((n) => ap.includes(n)) && new RegExp(`아직 소문 없는 (대장 )?${hid.length}명과 동시 영입 불가`).test(ap), `소문 대장 카드의 맞수 줄 (${ap})`);
    // 보이는 맞수(소문 난 대장)는 이름 그대로
    const vis = hid[0], vs = s.captains[vis]; vs.ready = 1; vs.rumor = 2; vs.loc = V(B, `CAPTAINS.${vis}.chapters[0].province`);
    const ap2 = G.challengeOf(k).conds.filter((c) => /동시 영입 불가/.test(c.text)).map((c) => c.text).join(' ');
    check(ap2.includes(V(B, `CAPTAINS.${vis}.name`)) && !hidNames.slice(1).some((n) => ap2.includes(n)), `소문 난 맞수는 이름 (${ap2})`);
    delete vs.ready; delete vs.rumor; delete vs.loc;
    // 맞수 하나가 합류 → 떠남 까닭·일지에 숨은 맞수 이름이 없다
    const by = hid[hid.length - 1];
    s.captains[by].status = 'joined';
    const L0 = s.log.length;
    day(G, 20); G.checkCaptains();
    const rest = hidNames.filter((n) => n !== V(B, `CAPTAINS.${by}.name`));
    const txt = cs.why + ' ' + s.log.slice(L0).map((l) => l.text).join(' ') + s.log.slice(0, Math.max(0, s.log.length - L0)).filter((l) => l.day === 20).map((l) => l.text).join(' ');
    check(cs.status === 'lost' && /합류함/.test(cs.why) && !rest.some((n) => txt.includes(n)), `떠남 까닭에 숨은 맞수 이름 없음 (${cs.why})`);
  }
  // 끈 판: 글 그대로 (이름 모두)
  const Off = basic({ rumor: false }, 7, 5);
  Off.G.checkCaptains();
  if (k) {
    const ap = Off.G.challengeOf(k).conds.filter((c) => /동시 영입 불가/.test(c.text)).map((c) => c.text).join(' ');
    check(Off.G.apartRivals(k).every((r) => ap.includes(V(Off, `CAPTAINS.${r}.name`))) && !/소문 없는/.test(ap), `끈 판 맞수 줄은 그대로 (${ap})`);
  }
}

// ───── 18. CR 검토: 스카우트 소문은 오늘 찾아올 대장이 있으면 나지 않는다 ─────
{
  const B = boot({ unit: true, pace: true, scout: true }, 88), G = B.G;
  G.newGame('battle');
  G.chooseStarter(V(B, 'STARTER_CAPTAINS')[0]);
  const s = G.state;
  G.rankIndex = () => 5;
  s.pendingReports = []; s.gold = 99999;
  G.checkCaptains();
  const un = force(G, { frostjarl: 'ok', titan: 'ok' });
  const R = V(B, 'CAP_RUMOR'); R.p = 0; R.pity = 99;
  day(G, 30); G.checkCaptains();
  // titan: 어제 소문 + 지부 → 오늘 판정에서 연락·방문. frostjarl: 소문을 기다림
  const ti = s.captains.titan; ti.rumor = 30; ti.loc = V(B, 'CAPTAINS.titan.chapters[0].province'); s.branches[ti.loc] = true;
  day(G, 31);
  check(G.capVisitDue() && G.capRumorFree(), '오늘 찾아올 대장이 있다 (자리는 빔)');
  const P0 = G.capScoutP; G.capScoutP = () => 1;
  const got = G.capScoutRoll('hunt', 'hunt', G.scoutWeek()).filter(Boolean);
  check(!got.length && s.captains.frostjarl.rumor == null, `방문 날에는 스카우트 소문 없음 (${JSON.stringify(got)})`);
  G.checkCaptains();
  check(ti.status === 'pursuing' && ti.met === 31, '그날 방문');
  delete s.branches[ti.loc];
  // 방문이 없는 날 (자리가 차 있지 않은 다른 판): 덧굴림이 돈다
  ti.status = 'joined'; s.capFreeDay = 0;
  day(G, 33);
  check(!G.capVisitDue(), '찾아올 대장 없음');
  const got2 = G.capScoutRoll('hunt', 'hunt', G.scoutWeek()).filter(Boolean);
  G.capScoutP = P0;
  check(got2.length === 1 && s.captains.frostjarl.rumor === 33, `다른 날은 덧굴림 (${JSON.stringify(got2)})`);
  un();
}

// ───── 19. CR 검토: 소리 없이 떠난 대장이 부장으로 뽑히면 다시 숨기지 않는다 (cs.quiet) ─────
{
  const B = basic({}, 7, 5), G = B.G, s = G.state;
  G.checkCaptains();
  const tb = G.tbCands();
  if (!tb.length) console.log('  (봉인의 속삭임 세력 없음 — cs.quiet 검사 건너뜀)');
  else {
    const pool = V(B, 'CAPTAIN_PHASES').flatMap((ph) => ph.list).filter((k) => ['locked', 'challenge', 'lost'].includes(s.captains[k].status));
    // 둘만 남기고 모두 조건 채움으로 (부장 후보에서 빠짐), 남은 둘은 소리 없이 떠난 대장
    const two = pool.slice(0, 2);
    pool.forEach((k) => { if (!two.includes(k)) s.captains[k].ready = 1; });
    two.forEach((k) => { s.captains[k].status = 'lost'; s.captains[k].quiet = 1; s.captains[k].why = '시험'; });
    check(two.every((k) => G.capHidden(k)), '떠난 숨은 대장은 숨김');
    G.fireTiebreak(tb[0]);
    const lts = ((s.tiebreak && s.tiebreak.heroes) || []).filter((h) => h.kind === 'lt').map((h) => h.cap);
    check(lts.length && lts.every((k) => two.includes(k) && s.captains[k].status === 'foe' && !s.captains[k].quiet && !G.capHidden(k)), `부장으로 뽑히면 cs.quiet 를 지운다 (${lts})`);
    const k = lts[0], cs = s.captains[k];
    G.tbRestoreCaptain(k);
    check(cs.status === 'lost' && !cs.quiet && !G.capHidden(k), `부장에서 떠남으로 돌아와도 보인다 (${cs.status}, quiet ${cs.quiet})`);
  }
}

// ───── 20. CR 검토: 판 소금 (개성화 판이 아니어도 판마다 다른 소문 주사위) ─────
{
  const A = basic({}, 7), Bb = basic({}, 8), O = basic({ rumor: false }, 7);
  check(!A.G.state.unitSalt && A.G.state.capSalt > 0 && Bb.G.state.capSalt > 0 && A.G.state.capSalt !== Bb.G.state.capSalt, `기본 판 s.capSalt (${A.G.state.capSalt} · ${Bb.G.state.capSalt})`);
  check(A.G.capRumorSalt() === A.G.state.capSalt && !('capSalt' in O.G.state), '굴림은 capSalt · 끈 판은 없음');
  const U = boot({ unit: true }, 7); U.G.newGame('battle');
  check(U.G.state.unitSalt && !('capSalt' in U.G.state) && U.G.capRumorSalt() === U.G.state.unitSalt, '개성화 판은 unitSalt');
  // 옛 소문 판 저장 (capSalt 없음): 불러올 때 적는다
  const st = A.G.state; delete st.capSalt; A.G.capRumorMigrate();
  check(st.capSalt > 0, '소금 없는 소문 판 저장은 불러올 때 capSalt');
}

// ───── 21. CR 검토 12-09: 한 지부로 둘 이상 연락 — 카드·지도 줄의 때가 일지·다음 날 판정과 같다 (둘째는 차례 대기) ─────
//   항구 (shadowlord · admiral 같은 영지) · 이웃 지역 지부 하나로 둘 (dragonslayer 용의 등뼈 · titan 붉은 모래 황야). 영입 중이면 일지도 「한 명씩 차례대로」
{
  const mk = (busy) => {
    const B = basic({}, 7, 5), G = B.G, s = G.state;
    G.checkCaptains();
    Object.values(s.captains).forEach((c) => { if (c.status === 'pursuing') c.status = 'joined'; delete c.wait; });
    delete s.capFreeDay;
    if (busy) s.captains.arbalest.status = 'pursuing';
    return { B, G, s };
  };
  const nm = (B, k) => V(B, `CAPTAINS.${k}.name`);
  for (const busy of [false, true]) {
    const { B, G, s } = mk(busy), port = V(B, 'CAPTAINS.shadowlord.chapters[0].province');
    const ks = ['shadowlord', 'admiral'];
    check(Object.keys(s.captains).indexOf('shadowlord') < Object.keys(s.captains).indexOf('admiral'), '판정 순서: shadowlord 가 먼저');
    ks.forEach((k) => Object.assign(s.captains[k], { status: 'challenge', ready: 1, rumor: 2, loc: port }));
    delete s.branches[port];
    day(G, 3); G.buildBranch(port);
    const A = nm(B, 'shadowlord'), PN = V(B, `PROVINCES.${port}.name`);
    if (!busy) {
      check(/에게 연락이 닿았습니다\. 내일부터 한 명씩 차례대로 찾아옵니다\.$/.test(s.log[0].text), `둘 · 자리 빔 일지 (${s.log[0].text})`);
      check(G.capRumorLocText('shadowlord') === `${PN} · 지부 있음 — 내일 찾아옴` && G.capRumorLocText('admiral') === `${PN} · 지부 있음 — 차례 대기`, `둘째는 차례 대기 (${G.capRumorLocText('admiral')})`);
      const L = G.capRumorMapLines(port);
      check(/연락이 닿아 내일 찾아옴$/.test(L[0]) && /연락이 닿아 차례가 되면 찾아옴$/.test(L[1]) && L[1].includes(nm(B, 'admiral')), `지도 줄 (${L.join(' / ')})`);
      check(G.capRumorInfo('admiral').queue && !G.capRumorInfo('shadowlord').queue, '카드 상태 줄 (ri.queue): 첫째만 내일');
      check(G.capRumorGuide('admiral').includes(`${A}의 영입이 끝난 다음 날`), `둘째 길잡이 (${G.capRumorGuide('admiral')})`);
    } else {
      check(/에게 연락이 닿았습니다\. 지금 영입 중인 대장의 영입이 끝난 다음 날부터 한 명씩 차례대로 찾아옵니다\.$/.test(s.log[0].text), `둘 · 영입 중 일지 (${s.log[0].text})`);
      check(G.capRumorInfo('shadowlord').queue && G.capRumorInfo('admiral').queue, '영입 중: 둘 다 차례 대기');
      check(G.capRumorGuide('admiral').includes(`지금 영입 중인 대장과 ${A}의 영입이 끝난 뒤`), `영입 중 둘째 길잡이 (${G.capRumorGuide('admiral')})`);
    }
    const un = force(G, { shadowlord: 'ok', admiral: 'ok', arbalest: null });
    day(G, 4); G.checkCaptains(); un();
    const a = s.captains.shadowlord, b = s.captains.admiral;
    check(busy ? a.wait === 4 && b.wait === 4 : a.status === 'pursuing' && b.status === 'challenge' && b.wait === 4, `다음 날 판정이 글과 같다 (${a.status}/${a.wait}, ${b.status}/${b.wait})`);
  }
  // 이웃 지역 지부 하나로 둘: 📍 문장의 때 (첫째 내일 · 둘째는 첫째의 영입이 끝난 다음 날)
  {
    const { B, G, s } = mk(false);
    [['dragonslayer', 'wyverncliff'], ['titan', 'rockfort']].forEach(([k, l]) => Object.assign(s.captains[k], { status: 'challenge', ready: 1, rumor: 2, loc: l }));
    s.factions.clans.standing = -5; s.factions.cities.standing = -5;
    const ok = !G.capContact('dragonslayer') && !G.capContact('titan') && G.capRumorAlt('dragonslayer') === G.capRumorAlt('titan') && G.capRumorAlt('titan');
    if (check(ok, `이웃 지역 지부 하나로 둘 (${G.capRumorAlt('dragonslayer')}, ${G.capRumorAlt('titan')})`)) {
      day(G, 3); G.buildBranch(G.capRumorAlt('titan'));
      const D = nm(B, 'dragonslayer');
      check(/의 지부로 연락이 닿았습니다\. 내일 찾아옵니다\.$/.test(G.capRumorLocText('dragonslayer')), `첫째 📍 (${G.capRumorLocText('dragonslayer')})`);
      check(G.capRumorLocText('titan').endsWith(`의 지부로 연락이 닿았습니다. ${D}의 영입이 끝난 다음 날 찾아옵니다.`), `둘째 📍 (${G.capRumorLocText('titan')})`);
      const un = force(G, { dragonslayer: 'ok', titan: 'ok' });
      day(G, 4); G.checkCaptains(); un();
      check(s.captains.dragonslayer.status === 'pursuing' && s.captains.titan.wait === 4, '다음 날: 첫째 방문 · 둘째 차례');
    }
  }
}

// ───── 22. D59: 떠난 대장 재초빙 없음 — 합류했다 떠난 대장은 봉인의 속삭임 부장·「영입」에서 빠진다 (cs.mem, js/captains.js capWasMember) ─────
//  옛 저장(소문 규칙·cs.mem 전)에서 합류 → 해고한 대장 · 합류한 적 없이 과제에 실패해 떠난 대장(보통 규칙 — 그대로 후보) · 새 판의 해고 · 옛 저장의 「속삭임 끊기」 진행 중
{
  const SK = 'pixel-guild-save-v4';
  // 대장 key 를 옛 길(영입 의뢰 마지막 장)로 합류시킨 뒤 해고
  const joinDismiss = (B, key) => {
    const G = B.G, s = G.state, cs = s.captains[key], n = V(B, `CAPTAINS.${key}.chapters.length`);
    Object.assign(cs, { status: 'pursuing', ch: n - 1, open: 1 });
    G.completeCaptainChapter({ key, ch: n - 1 }, () => 0.5);
    const m = s.mercs.find((x) => x.cap === key);
    const ok = cs.status === 'joined' && !!m;
    if (m) G.dismiss(m.id);
    return ok;
  };
  // 남길 대장만 후보로 (나머지는 합류한 것으로) — 추첨 결과가 아니라 후보 자격을 본다
  const only = (B, keep) => V(B, 'CAPTAIN_PHASES').flatMap((ph) => ph.list).filter((k) => !keep.includes(k)).forEach((k) => { B.G.state.captains[k].status = 'joined'; });
  const lts = (s) => ((s.tiebreak && s.tiebreak.heroes) || []).filter((h) => h.kind === 'lt').map((h) => h.cap);
  // 옛 저장 만들기: 새 판에서 합류·해고 → 옛 저장처럼 표시(cs.mem·s.capRumor)를 지우고 저장. pilgrim 은 합류한 적 없이 과제 실패로 떠남
  const oldSave = (seed) => {
    const store = {}, B = basic({}, seed, 5), G = B.G, s = G.state;
    G.checkCaptains();
    s.day = 100;
    const ok = joinDismiss(B, 'shadowlord');
    const cs = s.captains.shadowlord;
    const marked = cs.status === 'lost' && cs.mem === 1;
    delete cs.mem; delete s.capRumor;
    Object.values(s.captains).forEach((c) => { delete c.ready; delete c.rumor; delete c.mem; });
    Object.assign(s.captains.pilgrim, { status: 'lost', ch: 0, why: '공개 후 60일 안에 (72일차에 끝남)' });
    s.day = 110; s.pendingReports = []; s.tiebreak = null;
    G.save();
    store[SK] = B.store[SK];
    return { ok, marked, store };
  };
  {
    const { ok, marked, store } = oldSave(7);
    check(ok && marked, `새 판의 해고: 합류한 대장이 떠나면 cs.mem = 1 (${ok}, ${marked})`);
    const B = boot({}, 7, { ...store }), G = B.G;
    check(G.load() === true, '옛 저장(합류 → 해고, cs.mem 없음) 불러옴');
    const s = G.state, cs = s.captains.shadowlord, pg = s.captains.pilgrim;
    check(cs.status === 'lost' && cs.mem === 1 && G.capWasMember('shadowlord'), `불러오면 합류 흔적(마지막 장 · 까닭 없음)으로 cs.mem (${JSON.stringify(cs)})`);
    check(pg.mem == null && !G.capWasMember('pilgrim'), '합류한 적 없이 과제에 실패해 떠난 대장은 표시 없음');
    const tb = G.tbCands();
    if (!tb.length) console.log('  (봉인의 속삭임 세력 없음 — D59 부장 후보 검사 건너뜀)');
    else {
      only(B, ['shadowlord', 'pilgrim']);
      G.fireTiebreak(tb[0]);
      const L = lts(s);
      check(eq(L, ['pilgrim']) && cs.status === 'lost', `옛 저장의 합류 → 해고 대장은 부장 후보가 아니다 · 실패해 떠난 대장은 후보 (${L}, ${cs.status})`);
      const i = s.tiebreak.heroes.findIndex((h) => h.cap === 'pilgrim');
      check(i >= 0 && eq(G.tbBranches(i), ['kill', 'ransom', 'recruit']), `실패해 떠난 부장은 「영입」 갈래가 그대로 (${i >= 0 && G.tbBranches(i)})`);
    }
    // 이미 부장으로 뽑혀 있던 옛 저장 (버그로 뽑힘): 「영입」 갈래가 없다
    const B2 = boot({}, 7, { ...store }), G2 = B2.G;
    G2.load();
    const s2 = G2.state;
    if (G2.tbCands().length) {
      only(B2, ['shadowlord']);
      delete s2.captains.shadowlord.mem;   // 표시 전 코드가 뽑은 것처럼 (후보 거름을 건너뜀)
      G2.fireTiebreak(G2.tbCands()[0]);
      s2.captains.shadowlord.mem = 1;
      const i = s2.tiebreak.heroes.findIndex((h) => h.cap === 'shadowlord');
      if (check(i >= 0, '(시험 준비) 옛 코드처럼 부장으로 뽑힘')) {
        const h = s2.tiebreak.heroes[i];
        h.status = 'beaten'; h.day = s2.day; h.level = 8;
        check(eq(G2.tbBranches(i), ['kill', 'ransom']) && G2.tiebreakReward(i, 'recruit') === null && !h.branch, `합류했다 떠난 부장은 「영입」 갈래가 없다 (${G2.tbBranches(i)})`);
      }
    }
  }
  // 옛 저장의 「속삭임 끊기」 진행 중 (버그로 영입 갈래를 고른 뒤 저장): 불러오면 거두고, 의뢰를 마쳐도 합류하지 않는다
  {
    const store = {}, B = basic({}, 7, 5), G = B.G, s = G.state;
    G.checkCaptains();
    s.day = 100;
    joinDismiss(B, 'shadowlord');
    s.day = 110; s.pendingReports = []; s.tiebreak = null;
    if (G.tbCands().length) {
      only(B, ['shadowlord']);
      delete s.captains.shadowlord.mem;
      G.fireTiebreak(G.tbCands()[0]);
      const i = s.tiebreak.heroes.findIndex((h) => h.cap === 'shadowlord');
      if (check(i >= 0, '(시험 준비) 옛 저장: 부장으로 뽑힘')) {
        const h = s.tiebreak.heroes[i];
        h.status = 'beaten'; h.day = s.day; h.level = 8;
        G.tiebreakReward(i, 'recruit');
        const posted = s.contracts.some((c) => c.tbRecruit === 'shadowlord');
        delete s.capRumor;
        Object.values(s.captains).forEach((c) => { delete c.mem; });
        s.pendingReports = [];
        G.save();
        store[SK] = B.store[SK];
        const B3 = boot({}, 7, { ...store }), G3 = B3.G;
        G3.load();
        const s3 = G3.state, h3 = s3.tiebreak.heroes[i], c3 = s3.captains.shadowlord;
        check(posted && h3.left === 110 && !h3.joined && c3.status === 'lost' && c3.mem === 1 && !s3.contracts.some((c) => c.tbRecruit === 'shadowlord')
          && s3.capFreeDay === 110 && G3.tbRecruitHeroes().length === 0,
          `불러오면 진행 중이던 「속삭임 끊기」를 거둔다 (posted ${posted}, left ${h3.left}, ${c3.status}, mem ${c3.mem})`);
        G3.tbRecruitJoin('shadowlord', () => 0.5);
        check(c3.status === 'lost' && !s3.mercs.some((m) => m.cap === 'shadowlord'), '의뢰를 마쳐도 다시 합류하지 않는다');
      }
    } else console.log('  (봉인의 속삭임 세력 없음 — D59 진행 중 검사 건너뜀)');
  }
  // 새 판: 합류 → 해고한 대장 — 소문 표시(ready·rumor)가 없어도 cs.mem 으로 빠진다 · 저장 왕복에도 남는다
  {
    const B = basic({}, 7, 5), G = B.G, s = G.state;
    G.checkCaptains();
    s.day = 100;
    check(joinDismiss(B, 'shadowlord') && s.captains.shadowlord.mem === 1 && G.capWasMember('shadowlord'), '새 판 해고 → cs.mem');
    delete s.captains.shadowlord.ready; delete s.captains.shadowlord.rumor;
    s.day = 110; s.pendingReports = []; s.tiebreak = null;
    G.save();
    check(G.load() === true && G.state.captains.shadowlord.mem === 1, '저장 왕복에 cs.mem 이 남는다');
    const s2 = G.state;
    if (G.tbCands().length) {
      only(B, ['shadowlord', 'pilgrim']);
      Object.assign(s2.captains.pilgrim, { status: 'lost', why: '시험' });
      delete s2.captains.pilgrim.ready; delete s2.captains.pilgrim.rumor;
      G.fireTiebreak(G.tbCands()[0]);
      check(eq(lts(s2), ['pilgrim']) && s2.captains.shadowlord.status === 'lost', `새 판: 해고한 대장은 부장이 아니다 (${lts(s2)})`);
    }
    // 합류하지 않은 대장의 떠남에는 표시가 없다 (과제 실패·맞수)
    const k = Object.keys(s2.captains).find((x) => s2.captains[x].status === 'lost' && s2.captains[x].why && x !== 'pilgrim');
    check(!k || s2.captains[k].mem == null, `실패·맞수로 떠난 대장은 cs.mem 없음 (${k})`);
  }
}

console.log(`cap_rumor_test: ${checks - fails}/${checks} ok`);
process.exit(fails ? 1 : 0);
