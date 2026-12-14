#!/usr/bin/env node
// C49 세계 2 대장 풀 — node tools/sim/cap_pool_test.js
'use strict';

const vm = require('vm');
const { makeScript, mulberry } = require('./bot.js');
const script = makeScript();
let checks = 0;

function check(ok, message) {
  if (!ok) throw new Error(message);
  checks++;
}

function boot(seed, scout = false, pool = true, store = new Map()) {
  const ctx = vm.createContext({
    console, Math: Object.assign(Object.create(Math), { random: mulberry(seed) }),
    CAPPOOL_KNOBS: { on: pool },
    UNIT_KNOBS: { on: scout },
    PACE_KNOBS: { on: scout },
    SCOUT_KNOBS: { on: scout },
    localStorage: {
      getItem(k) { return store.get(k) ?? null; },
      setItem(k, v) { store.set(k, String(v)); },
      removeItem(k) { store.delete(k); },
    },
  });
  script.runInContext(ctx);
  const G = ctx.Game;
  G.devWorld = 2;
  G.newGame('battle');
  G.chooseStarter(ctx.STARTER_CAPTAINS[0]);
  return { G, ...vm.runInContext('({ phases: CAPTAIN_PHASES, challenges: CAPTAIN_CHALLENGES, scouts: SCOUT_RULES.capScout.keys })', ctx) };
}

const sizes = { early: 4, mid1: 5, mid2: 5, late: 6 };
const allKeys = (phases) => phases.flatMap((phase) => phase.list);
const signature = (keys) => keys.slice().sort().join(',');

// 기본 판과 스카우팅 판을 모두 검사한다. 뽑힌 순서만 달라진 판은 같은 구성으로 센다.
for (const scout of [false, true]) {
  const pools = new Set();
  for (let seed = 1; seed <= 20; seed++) {
    const { G, phases, challenges, scouts } = boot(seed, scout);
    const s = G.state, pool = s.capPool;
    const label = (scout ? '스카우팅' : '기본') + ' 시드 ' + seed;
    check(s.world === 2 && !!s.scoutRule === scout && G.capPoolOn(), label + ' 규칙');
    check(pool.length === 20 && new Set(pool).size === 20, label + ' 중복 없는 20명');
    check(JSON.stringify(pool) === JSON.stringify(boot(seed, scout).G.state.capPool), label + ' 같은 시드 재현');
    pools.add(signature(pool));
    for (const phase of phases) {
      const picked = phase.list.filter((k) => pool.includes(k));
      const easy = phase.list.filter((k) => challenges[k].tier <= 2);
      check(picked.length === sizes[phase.key], label + ' 시기 인원 ' + phase.key);
      check(picked.filter((k) => easy.includes(k)).length >= Math.min(2, easy.length), label + ' 난이도 ' + phase.key);
      check(signature(G.phaseCaptains(phase)) === signature(picked), label + ' 접수대 명단 ' + phase.key);
    }
    if (scout) check(scouts.length === 4 && scouts.every((k) => pool.includes(k) && G.capScoutKey(k)), label + ' 스카우팅 4명');

    const outside = allKeys(phases).filter((k) => !pool.includes(k));
    check(outside.length === 10 && pool.every((k) => G.capHidden(k)), label + ' 소문 전 비공개');
    G.rankIndex = () => 6;
    G.checkCaptains();
    check(phases.every((p) => s.phases[p.key] === 'open'), label + ' 모든 시기 공개');
    check(pool.every((k) => G.capHidden(k)), label + ' 공개 직후 이름 숨김');
    check(outside.every((k) => !s.captains[k] && !G.inCapPool(k) && !G.challengeOf(k) && !G.capRumorInfo(k)),
      label + ' 미선발 대장 과제·소문 제외');

    // 과제 달성일만 고정하고 실제 대기열과 소문 굴림을 거친다.
    for (const k of pool) s.captains[k].ready = s.day;
    s.day++;
    const waiting = G.capRumorWaiting();
    check(waiting.length > 0 && waiting.every((k) => pool.includes(k)), label + ' 소문 후보');
    for (let i = 0; i < 4; i++) {
      G.capRumorRoll();
      s.day++;
    }
    check(pool.some((k) => s.captains[k].rumor != null), label + ' 소문 발생');
    check(G.capRumorUnmet().every((k) => pool.includes(k)) && outside.every((k) => !G.capRumorInfo(k) && !s.captains[k]),
      label + ' 소문·방문 후보에 미선발 대장 없음');
  }
  check(pools.size === 20, '시드별 구성 다양성 ' + pools.size);
}

// 풀을 끈 판을 저장하고, 풀을 켠 별도 게임에서 구형 저장을 읽는다.
{
  const store = new Map();
  const { G, phases } = boot(7, false, false, store);
  const keys = allKeys(phases);
  const full = (game) => !game.state.capPool && keys.length === 30 &&
    keys.every((k) => game.state.captains[k] && game.inCapPool(k)) &&
    phases.every((p) => game.phaseCaptains(p).length === p.list.length);
  check(full(G), '대장 풀 끔 30명');
  G.state.gold = 76543;
  G.save();
  const saved = new Map(store);
  const current = boot(8, false, true, store).G;
  check(current.state.capPool.length === 20, '불러오기 전 새 판 20명');
  store.clear();
  for (const [k, v] of saved) store.set(k, v);
  current.state = null;
  check(current.load() && current.state.gold === 76543 && full(current), '구형 저장 30명 유지');
}

console.log(`cap_pool_test: ${checks}/${checks} ok`);
