'use strict';
// 밸런스 1차 고정 편성 사천왕 결전: node tools/sim/measure/b1-kings.cjs <fixdir> <n seeds> '<knobs json>' [minLv]
// 편성마다 시드 n 개로 각개 전투 → 토벌전 전체 흐름 + 강제 합류 0..4 토벌전 (전원 생존)
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = process.env.SIM_ROOT || path.resolve(__dirname, '../../..');
const { makeScript, mulberry } = require(path.join(ROOT, 'tools/sim/bot.js'));
const [dir, n0 = '24', knobs0 = '{}', minLv0 = '0', maxLv0 = '99'] = process.argv.slice(2);
const n = +n0, knobs = JSON.parse(knobs0), minLv = +minLv0, maxLv = +maxLv0;
const M = Object.create(Math); M.random = mulberry(24);
const ctx = vm.createContext({ console, Math: M, localStorage: { setItem() {}, getItem() { return null; }, removeItem() {} } });
makeScript(['battle.js'], 'var PACE_KNOBS = { on: true };').runInContext(ctx);
const { G, B, S } = vm.runInContext('({G:Game,B:Battle,S:Stats})', ctx);
G.newGame();
Object.assign(S.KN, knobs); if (S.KN.KINGS8) Object.assign(S.KN.KINGS8, knobs);
const KN8 = G.kingsKN ? G.kingsKN() : S.KN;
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
const tot = { duel: [0, 0, 0, 0], duelN: [0, 0, 0, 0], first: 0, firstN: 0, join: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]], forced: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]], t: [] };
const lvOf = (g) => { const us = g.units.filter((u) => !u.recruit && !u.leader); return us.reduce((a, u) => a + u.level, 0) / us.length; };
for (const f of files) {
  const fx = JSON.parse(fs.readFileSync(path.join(dir, f)));
  if (fx.groups.length !== 4) continue;
  const lv = fx.groups.map(lvOf).reduce((a, b) => a + b, 0) / 4;
  if (lv < minLv || lv >= maxLv) continue;
  for (let i = 1; i <= n; i++) {
    const c = { ...fx.contract, bseed: (fx.contract.bseed ^ (i * 0x9e3779b1)) >>> 0 };
    const spec = G.kingsSpec(c, fx.groups, null, G.contractSalt(c), null);
    const report = {};
    const out = G.kingsResolve({ contract: c, spec }, report, {});
    const rf = report.final;
    rf.duels.forEach((d) => { tot.duelN[d.slot]++; tot.duel[d.slot] += d.winner === 0 ? 1 : 0; });
    tot.firstN++; tot.first += out.verdict.won ? 1 : 0;
    const j = rf.joined.length; tot.join[j][0]++; tot.join[j][1] += rf.raid && rf.raid.winner === 0 ? 1 : 0;
    if (rf.raid) tot.t.push(rf.raid.t);
    if (process.env.DBG && j >= 2) console.log(f, i, "joined", rf.joined, "heads", rf.raid ? rf.raid.spec.groups.filter((g) => g.side === 0).map((g) => g.units.length) : 0, rf.raid && [rf.raid.winner, rf.raid.end, rf.raid.t, rf.raid.R]);
    if (process.env.FORCED) for (let k = 0; k <= 4; k++) {
      const join = [0, 1, 2, 3].map((x) => (i + x) % 4).slice(0, k);
      const sp = G.raidSpec(c, fx.groups, join, { v: 1, rule: 'field', limit: spec.limit, lv: spec.lv, k: 1, terrain: spec.terrain, bm: 1, kind: spec.kind }, G.contractSalt(c));
      tot.forced[k][0]++; tot.forced[k][1] += B.run(sp).winner === 0 ? 1 : 0;
    }
  }
}
const p = (a, b) => (b ? `${a}/${b} ${Math.round(100 * a / b)}%` : '-');
tot.t.sort((a, b) => a - b);
console.log(JSON.stringify(knobs), `| first ${p(tot.first, tot.firstN)} | duels ${tot.duel.map((w, i) => p(w, tot.duelN[i])).join(' ')} | all ${p(tot.duel.reduce((a, b) => a + b), tot.duelN.reduce((a, b) => a + b))} | raid by joined ${tot.join.map((x, i) => `${i}:${p(x[1], x[0])}`).join(' ')}${process.env.FORCED ? ` | forced ${tot.forced.map((x, i) => `${i}:${p(x[1], x[0])}`).join(' ')}` : ''} | raid t med ${tot.t[tot.t.length >> 1]}`);
