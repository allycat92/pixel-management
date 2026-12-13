#!/usr/bin/env node
// 사용: SIM_PACE_KNOBS='{"on":true}' node tools/playtest/near_final.js <저장소 경로> <seed> <days> playtest/near_final.json (시험판 「결전 직전 저장」, 12-05 은 seed 1 → 221일째)
// 결전 직전 저장 만들기: 새 규칙(paceRule 4)·전투 판정으로 봇을 돌려 사천왕 결전 의뢰가 처음 걸린 날의 상태를 적는다
const path = require('path');
const bot = require(path.resolve(process.argv[2], 'tools/sim/bot.js'));
const fs = require('fs');
const seed = +process.argv[3] || 1, days = +process.argv[4] || 700, out = process.argv[5];
let snap = null;
try {
  bot.run(seed, days, 'all', { resolve: 'battle', onDay(G) {
    const s = G.state;
    if (!snap && s.contracts.some((c) => c.kings)) { snap = JSON.parse(JSON.stringify(s)); throw new Error('SNAP'); }
  } });
} catch (e) { if (e.message !== 'SNAP') throw e; }
if (!snap) { console.log('seed', seed, 'no kings'); process.exit(1); }
snap.pendingReports = [];
fs.writeFileSync(out, JSON.stringify(snap));
console.log('seed', seed, 'day', snap.day, 'paceRule', snap.paceRule, 'rank', snap.rank, 'gold', snap.gold, 'companies', snap.companies.filter(c=>c.own).length, 'mercs', snap.mercs.length, 'bytes', fs.statSync(out).size);
