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
const done = new Set(process.env.RESUME_FILE && fs.existsSync(process.env.RESUME_FILE) ? fs.readFileSync(process.env.RESUME_FILE,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l).f) : []);
const survivorsOnly = process.env.FORCED === 'survivors';
const FORCED = process.env.FORCED === '1' || survivorsOnly;
for (const dir of args) for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
  const label = path.basename(dir) + '/' + f;
  if (done.has(label) || (process.env.FIX_PICK && process.env.FIX_PICK !== f)) continue;
  const fx = JSON.parse(fs.readFileSync(path.join(dir, f)));
  const key = JSON.stringify([fx.seed,fx.day,fx.contract.bseed,fx.groups]);
  if (seen.has(key) || fx.groups.length !== 4) continue; seen.add(key);
  const lv = fx.groups.map(lvOf);
  let w = 0, dw = 0, outer = null, dR = null;
  const slots=[0,0,0,0], forced=[0,0,0,0,0], forcedN=[0,0,0,0,0];
  const natural=Array.from({length:5},()=>({cases:0,raids:0,wins:0,noRaid:0}));
  for (let i = 1; i <= n; i++) {
    const c = { ...fx.contract, bseed: (fx.contract.bseed ^ (i * 0x9e3779b1)) >>> 0 };
    const spec = G.kingsSpec(c, fx.groups, null, G.contractSalt(c), null);
    if (i === 1) { outer = S.forecast(spec).R; dR = spec.kings.duels.map((d) => +S.forecast(d.spec).R.toFixed(2)); }
    const report = {}, out = G.kingsResolve({ contract: c, spec }, report, {});
    w += +out.verdict.won; dw += report.final.duels.filter((d) => d.winner === 0).length;
    for(const d of report.final.duels)slots[d.slot]+=+(d.winner===0);
    const {raid,joined} = report.final;
    const bucket = natural[joined.length];
    bucket.cases++;
    if (raid) { bucket.raids++; bucket.wins += +(raid.winner === 0); }
    else bucket.noRaid++;
    // Use exactly the allied units that made it through the actual duels.
    // With no actual allied raid, the survivors-only forced round is undefined.
    const allies = survivorsOnly ? raid?.spec.groups.filter(g => g.side === 0) : fx.groups;
    if(FORCED && allies)for(let k=0;k<=4;k++){
      const join=[0,1,2,3].map((x)=>(i+x)%4).slice(0,k);
      const rs=G.raidSpec(c, allies, join, {v:1,rule:'field',limit:spec.limit,lv:spec.lv,k:1,terrain:spec.terrain,bm:1,kind:spec.kind},G.contractSalt(c));
      forcedN[k]++;
      forced[k]+=+(B.run(rs).winner===0);
    }
  }
  console.log(JSON.stringify({ f: label, lv: +(lv.reduce((a, b) => a + b) / 4).toFixed(1), minLv: +Math.min(...lv).toFixed(1), outer, dR, n, wins:w, slots, natural, forced:FORCED?forced:null, forcedN:FORCED?forcedN:null, win: w / n, duel: dw / (4 * n) }));
}
