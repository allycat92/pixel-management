'use strict';
// node tools/sim/tactics_balance.js [paired seeds per case] > results.json
// --targets uses a paired 2x2 design. Add --holdout for fresh seeds from 50001,
// --previous to run the pre-drill battle code with otherwise identical inputs.
// Both sides use the same jobs and equipment. Only the left side's decision threshold
// changes within a case. Keep the right side on the normal enemy (no tactics) path.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { makeScript, mulberry } = require('./bot.js');
const n = Number(process.argv[2] || 400);
assert.ok(Number.isInteger(n) && n > 1);
const ctx = vm.createContext({ console, Math: Object.assign(Object.create(Math), { random: mulberry(71) }),
  localStorage: { setItem() {}, getItem() { return null; }, removeItem() {} } });
// --orders runs a diagnostic copy in the VM. Keep leader flags intact for morale.
const diagnostic = process.argv.includes('--orders');
const holdout = process.argv.includes('--holdout');
makeScript(diagnostic ? [] : ['battle.js']).runInContext(ctx);
if (diagnostic) {
  let src = require('node:fs').readFileSync(require.resolve('../../js/battle.js'), 'utf8');
  for (const [pattern, patch] of [
    ['return c && c.leader', 'return !globalThis.noOrders && c && c.leader'],
    ["if (style === 'rush' && u.tactics.accept", "if (style === 'rush' && !(globalThis.stopRush && u.leader) && u.tactics.accept"],
    ["if (u.tactics.accept != null && style === 'rush')", "if (u.tactics.accept != null && style === 'rush' && !(globalThis.stopRush && u.leader))"],
    ["if (style === 'rush') bonus", "if (style === 'rush' && !(globalThis.stopRush && u.leader)) bonus"]
  ]) {
    assert.equal(src.split(pattern).length, 2, 'Check AI diagnostic hook ' + pattern);
    src = src.replace(pattern, patch);
  }
  vm.runInContext(src, ctx);
}
const G = ctx.Game, B = vm.runInContext('Battle', ctx);
G.yearTurns = true;
G.newGame('battle');
G.chooseStarter(ctx.STARTER_CAPTAINS[0]);
const co = G.ownCompanies()[0], leader = G.leader(co);
const card = G.makeContract({ type: 'hunt', province: 'frost', issuer: 'north', level: 1 });
const classes = ['warrior', 'cleric', 'archer', 'mage', 'rogue'];
const pool = classes.flatMap(cls => [0,1,2].map(i => {
  const m = G.makeUnit(cls, 2, mulberry(37+i), { gv: 60 });
  G.enlist(m);
  m.companyId = co.id;
  return m;
}));
const formations = {
  mixed: ['warrior','cleric','archer'],
  melee: ['warrior','warrior','rogue'],
  ranged: ['mage','archer','cleric'],
};
function match(layout, scale, style) {
  const used = [leader.id];
  for (const cls of formations[layout]) used.push(pool.find(m => m.cls === cls && !used.includes(m.id)).id);
  const base = G.muster(card, [{ companyId: co.id, memberIds: used }]);
  const own = base.groups[0];
  assert.deepEqual(Array.from(own.units, u => u.id).sort(), used.sort());
  assert.ok(own.units[0].leader);
  own.units[0].tactics.style = style || 'rush';
  const enemy = { ...own, side: 1, player: false, units: own.units.map(u => ({
    ...u, id: u.id + 1000, tactics: undefined, st: { ...u.st, hp: u.st.hp * scale, atk: u.st.atk * scale }
  })) };
  return { ...base, mor: { ...base.mor, s: [60,60] }, groups: [own, enemy] };
}
const rows = [];
const round = x => +x.toFixed(2);
// Matched 2x2 design. Pairings are fixed before running any seeds.
// Each group keeps its original stats, equipment, traits and order acceptance.
function targets() {
  const pairs = { mixed: ['rush','focus'], melee: ['guard','rush'], ranged: ['rush','focus'] };
  const offset = holdout ? 50001 : 1;
  const mean = a => a.reduce((sum, v) => sum + v, 0) / n;
  function estimate(a, b) {
    const d = a.map((v,i) => v - (b ? b[i] : 0));
    const avg = mean(d);
    const margin = 1.96 * Math.sqrt(mean(d.map(v => (v-avg)**2))/(n-1));
    return [avg, avg-margin, avg+margin].map(x => round(100*x));
  }
  function summary([a,b,c,d]) {
    return { rates: [a,b,c,d].map(s => estimate(s)[0]), skillWeak: estimate(b,a),
      skillFit: estimate(d,c), styleLow: estimate(c,a), styleHigh: estimate(d,b), combined: estimate(d,a) };
  }
  const results = {}, pooled = Array.from({length:4}, () => Array(n).fill(0));
  for (const [layout, styles] of Object.entries(pairs)) {
    const cells = [];
    for (const style of styles) {
      const spec = match(layout, 1, style);
      for (const chance of [30,90]) {
        for (const u of spec.groups[0].units) {
          u.tactics.chance = chance;
          if (process.argv.includes('--previous')) delete u.tactics.drill;
        }
        const wins = Array.from({length:n}, (_,i) => {
          spec.seed = offset+i;
          const rec = B.run(spec);
          if (!i) assert.equal(B.run(JSON.parse(JSON.stringify(spec))).hash, rec.hash);
          const win = Number(rec.winner === 0);
          pooled[cells.length][i] += win/3;
          return win;
        });
        cells.push(wins);
      }
    }
    results[layout] = summary(cells);
  }
  return { n, offset, pairs, results, pooled: summary(pooled) };
}
if (process.argv.includes('--targets')) {
  console.log(JSON.stringify(targets()));
  return;
}

function probe(layout, scale = 1, style = null, scope = 'all', acceptance = null) {
  const spec = match(layout, scale, style);
  const grid = scope === 'all' ? [30, 60, 72, 90] : [30, 90];
  const samples = grid.map(chance => {
    for (const u of spec.groups[0].units) {
      const varies = scope === 'all' || (scope === 'leader' ? u.leader : !u.leader);
      u.tactics.chance = varies ? chance : 72;
      if (acceptance != null && !u.leader) u.tactics.accept = acceptance;
      if (process.argv.includes('--legacy')) delete u.tactics.accept;
      if (process.argv.includes('--legacy') || process.argv.includes('--previous')) delete u.tactics.drill;
    }
    let taken = 0, down = 0, time = 0;
    const wins = Array.from({ length: n }, (_,i) => {
      spec.seed = i + (holdout ? 1001 : 1);
      const rec = B.run(spec);
      if (!i) assert.equal(B.run(JSON.parse(JSON.stringify(spec))).hash, rec.hash);
      time += rec.t;
      for (const unit of rec.units.slice(0,4)) {
        taken += unit[4];
        if (unit[0] === 1) down++;
      }
      return Number(rec.winner === 0);
    });
    return { chance, wins, rate: round(100 * wins.reduce((a,b) => a+b,0)/n),
      damage: round(taken/n), down: round(down/n), seconds: round(time/n) };
  });
  function contrast(i,j) {
    const a = samples[i], b = samples[j];
    const diffs = b.wins.map((x,k) => x - a.wins[k]);
    const up = diffs.filter(x => x > 0).length, back = diffs.filter(x => x < 0).length;
    const mean = (up-back)/n;
    const margin = 1.96 * Math.sqrt(Math.max(0,(up+back)/n - mean*mean)/(n-1));
    return { from: a.chance, to: b.chance, up, back, delta: round(100*mean),
      ci: [round(100*(mean-margin)),round(100*(mean+margin))] };
  }
  const pairs = [contrast(0,grid.length-1)];
  if (grid.length > 2) pairs.push(contrast(0,2), contrast(1,2), contrast(2,3));
  rows.push({ layout, scale, acceptance, style: style || 'rush', scope, pairs, samples: samples.map(({wins,...rest}) => rest) });
}
if (holdout) {
  for (const layout of Object.keys(formations)) probe(layout);
} else if (process.argv.includes('--acceptance')) {
  for (const accept of [10, 50, 95]) probe('ranged', 1, 'rush', 'all', accept);
} else if (diagnostic) {
  for (const mode of ['base','noOrders','stopRush','both','focus','guard','careful']) {
    ctx.noOrders = mode === 'noOrders' || mode === 'both';
    ctx.stopRush = mode === 'stopRush' || mode === 'both';
    probe('ranged', 1, ['focus','guard','careful'].includes(mode) ? mode : null);
    rows.at(-1).mode = mode;
  }
} else {
  for (const layout of Object.keys(formations)) {
    for (const k of [0.9, 1, 1.1]) probe(layout, k);
    for (const scope of ['leader','members']) probe(layout, 1, null, scope);
  }
  for (const style of ['guard','focus','careful']) probe('mixed', 1, style);
}
console.log(JSON.stringify({ n, rows }, null, 2));
