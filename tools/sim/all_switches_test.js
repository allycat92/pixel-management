#!/usr/bin/env node
// node tools/sim/all_switches_test.js
'use strict';

const vm = require('vm');
const { makeScript, mulberry } = require('./bot.js');
const ctx = vm.createContext({
  console, Math: Object.assign(Object.create(Math), { random: mulberry(71) }),
  localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
});
makeScript(['battle.js']).runInContext(ctx);
const G = ctx.Game;
let checks = 0;
function check(ok, label) {
  if (!ok) throw new Error(label);
  checks++;
}

function start(mode) {
  G.newGame(mode);
  G.chooseStarter(ctx.STARTER_CAPTAINS[0]);
  return G.state;
}

// 1. 실제 기본값을 읽는다. 스위치 덮어쓰기 없이 새 판을 만든다.
const s = start('roll');
for (const name of ['PACE_RULES', 'UNIT_RULES', 'SCOUT_RULES', 'CAPTAIN_MERIT']) {
  check(vm.runInContext(name + '.on', ctx) === true, name + ' default');
}
check(s.unitRule === 2 && s.scoutRule === 1 && G.rankPace(), 'new game rules');

// 2. 이미 열린 봉인은 다시 닫히지 않으므로 각 경계는 새 판에서 판정한다.
const roll = [[3, 2, 36, 35], [5, 2, 34, 0]];
const battle = [[3, 2, 52, 45], [5, 2, 50, 0]];
function gate(mode, main, other, captain, expected) {
  const state = start(mode);
  const clauses = G.sealGateClauses(G.rkT().sealGate);
  check(JSON.stringify(clauses) === JSON.stringify(mode === 'battle' ? battle : roll), mode + ' clauses');
  const ranks = vm.runInContext('RANKS', ctx);
  state.gateRank = ranks.findIndex(r => r.name === 'S');
  state.rep = ranks[state.gateRank].rep;
  const leader = state.mercs.find(m => G.isCaptain(m));
  state.companies = [];
  state.mercs = [];
  const rng = mulberry(210);
  for (let i = 0; i < 5; i++) {
    const co = G.createCompany(true);
    co.leaderId = state.nextId++;
    state.mercs.push({ ...leader, id: co.leaderId, companyId: co.id, level: captain });
    for (const cls of ['warrior', 'cleric', 'archer']) {
      const m = G.makeVeteran(cls, i < 3 ? main : other, rng);
      m.companyId = co.id;
      state.mercs.push(m);
    }
  }
  const label = [mode, main, other, captain].join('/');
  check(G.rank().name === 'S' && G.ownCompanies().length === 5 && G.ownCompanies().every((co, i) => {
    const fit = G.examFit(co, clauses[1]);
    return fit.low === 0 && fit.lead === captain && fit.avg === (i < 3 ? main : other);
  }), label + ' roster');
  check(G.sealStatus().now === (expected ? 'guild' : null), label + ' preview');
  check(G.sealReady() === expected, label + ' ready');
}
gate('roll', 36, 34, 35, true);
gate('battle', 36, 34, 35, false);
gate('roll', 36, 33, 35, false);
gate('roll', 35, 34, 35, false);
gate('roll', 36, 34, 34, false);
gate('battle', 52, 50, 45, true);
gate('roll', 52, 50, 45, true);
gate('battle', 51, 50, 45, false);
gate('battle', 52, 49, 45, false);
gate('battle', 52, 50, 44, false);

// 3. 합류 보상을 실제로 지급하고 v2 성장값과 모든 특성 칸을 대조한다.
const guild = start('battle');
const key = Object.keys(guild.captains).find(k => G.captainMerit(k).vet > 0 && !G.apartBlocker(k));
check(key, 'captain with veteran reward');
G.captainJoin(key, [], mulberry(71));
const vets = guild.mercs.filter(m => m.meritVet);
check(vets.length === G.captainMerit(key).vet, 'merit veteran granted');
for (const m of vets) {
  const nature = G.rollUnitNature(m.id);
  check(Number.isInteger(m.gv) && m.gv >= 0 && m.gv <= 120 && m.gv === nature.gv, 'v2 growth');
  check(m.trait && m.trait !== 'none' && ['trait', 'trait2', 'trait3'].every(k =>
    (m[k] || null) === nature[k]), 'v2 traits');
}

// 4. 새 판은 본거지부터 시작한다. 지부와 시설을 열면 거점과 고용 자리가 늘어난다.
const fresh = start('battle');
check(G.scoutOn() && G.scoutSites().includes('home') && G.scoutSiteCap() > 0, 'home scout');
const provinces = vm.runInContext('PROVINCES', ctx);
const site = Object.keys(provinces).find(p => provinces[p].region !== G.scoutHomeRegion());
fresh.branches[site] = true;
check(G.scoutSites().includes(provinces[site].region), 'regional scout');
check(G.staffOn() && G.staffRoles().length === 7, 'seven staff roles');
for (const fac of Object.keys(fresh.facilities)) fresh.facilities[fac] = 1;
check(G.staffRoles().every(role => G.staffSeatOpen(role)), 'seven staff seats');
check(G.rankPace() && G.rkT().exam?.S?.length && G.examStatus()?.clauses.length > 0, 'rank exam');
check(G.sealGateOn() && G.sealStatus().now === null, 'new guild is not ready');
console.log('all_switches_test: ' + checks + '/' + checks + ' ok');
