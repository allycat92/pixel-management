'use strict';
// 밸런스 1차: 편성마다 겉(토벌전 예상) R · 각개 전투 예상 R · 실제 첫 결전 승률 (n 시드) — node tools/sim/measure/b1-kcal.cjs <fixdir...> n
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = process.env.SIM_ROOT || path.resolve(__dirname, '../../..');
const { makeScript, mulberry } = require(path.join(ROOT, 'tools/sim/bot.js'));
const args = process.argv.slice(2), n = +args.pop();
const M = Object.create(Math); M.random = mulberry(24);
const ctx = vm.createContext({ console, Math: M, localStorage: { setItem() {}, getItem() { return null; }, removeItem() {} } });
makeScript(['battle.js'], 'var PACE_KNOBS = { on: true };' + (process.env.STATK ? `var STAT_KNOBS = ${process.env.STATK};` : '')).runInContext(ctx);
const { G, B, S } = vm.runInContext('({G:Game,B:Battle,S:Stats})', ctx);
G.newGame();
const lvOf = (g) => { const us = g.units.filter((u) => !u.recruit && !u.leader); return us.reduce((a, u) => a + u.level, 0) / us.length; };
const seen = new Set();
for (const dir of args) for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
  const fx = JSON.parse(fs.readFileSync(path.join(dir, f)));
  const key = fx.groups.map((g) => g.units.map((u) => u.id).join(',')).join('|');
  if (seen.has(key) || fx.groups.length !== 4) continue; seen.add(key);
  const lv = fx.groups.map(lvOf);
  let w = 0, dw = 0, outer = null, dR = null;
  for (let i = 1; i <= n; i++) {
    const c = { ...fx.contract, bseed: (fx.contract.bseed ^ (i * 0x9e3779b1)) >>> 0 };
    const spec = G.kingsSpec(c, fx.groups, null, G.contractSalt(c), null);
    if (i === 1) { outer = S.forecast(spec).R; dR = spec.kings.duels.map((d) => +S.forecast(d.spec).R.toFixed(2)); }
    const report = {}, out = G.kingsResolve({ contract: c, spec }, report, {});
    w += out.verdict.won ? 1 : 0; dw += report.final.duels.filter((d) => d.winner === 0).length;
  }
  console.log(JSON.stringify({ f: dir.split('/').pop() + '/' + f, lv: +(lv.reduce((a, b) => a + b) / 4).toFixed(1), minLv: +Math.min(...lv).toFixed(1), outer, dR, win: w / n, duel: dw / (4 * n) }));
}
