'use strict';
// Same Erden bot and seeds in both arms; old XP knobs only, not old game code.
// Usage: node tools/sim/measure/d1-leveling-catchup.js roll|battle old|new|d1old|d1new [seed,...]   (Erden is the only world since 2026-12-02; SIM_WORLD=2 is still accepted)
// Arms (late-growth rework, docs/plans/2026-12-04_late_growth_top_tier.md §3.4): both old and new are pace games (PACE_KNOBS on, so the bot's
// pace-only rules are the same in both). old = tools/sim/profiles/old_growth.json as LEVEL_KNOBS (every growth value as before the rework)
// + tools/sim/profiles/old_rank.json as RANK_KNOBS (no rank exam / seal readiness, mid-game rep bonus 2.25 — §3.3)
// + tools/sim/profiles/old_facility.json as FACILITY_KNOBS (facility effects as before §7 — old beds, no share training / infirmary cuts),
// new = the pace table. d1old / d1new are the 12-02 D1 arms unchanged (switch off; d1old = the pre-12-02 XP knobs).
// One JSON object per seed on stdout. Optional seed list shards the default cohort.
const assert = require('node:assert/strict');
const { run, makeScript } = require('../bot');
const [resolve, variant, selection] = process.argv.slice(2);
assert(['roll', 'battle'].includes(resolve) && ['old', 'new', 'd1old', 'd1new'].includes(variant));
assert(process.env.SIM_WORLD == null || process.env.SIM_WORLD === '2');
assert(!Object.keys(process.env).some(k => /^SIM_(?!WORLD$)/.test(k)), 'unset other SIM_* variables');
const seeds = Array.from({length: 48}, (_, i) => i + 1).flatMap(n => [n, n + 200]).sort((a,b) => a-b);
const chosen = selection ? selection.split(',').map(Number) : seeds;
assert(chosen.every(n => seeds.includes(n)) && new Set(chosen).size === chosen.length);
const d1Knobs = { missionXp: { base: 15, perStar: 18 }, trainXp: 5, catchUp: { perLevel: 0 } };
const oldGrowth = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'profiles', 'old_growth.json'), 'utf8'));
const oldRank = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'profiles', 'old_rank.json'), 'utf8'));
const oldFacility = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'profiles', 'old_facility.json'), 'utf8'));
const prelude = {
  old: `var PACE_KNOBS = {on:true};\nvar LEVEL_KNOBS = ${JSON.stringify(oldGrowth)};\nvar RANK_KNOBS = ${JSON.stringify(oldRank)};\nvar FACILITY_KNOBS = ${JSON.stringify(oldFacility)};`,
  new: 'var PACE_KNOBS = {on:true};',
  d1old: `var LEVEL_KNOBS = ${JSON.stringify(d1Knobs)};`,
  d1new: '',
}[variant];
const script = makeScript(resolve === 'battle' ? ['battle.js'] : [], prelude);
const thresholds = [5, 10, 15, 20];
for (const seed of chosen) {
  const initial = {}, byRank = {}, stars = {}, stamps = {};
  let l20 = null, master = null, spendRank = '', minGold = Infinity;
  const result = run(seed, 365, 'default', {
    resolve, script, shadow: false,
    onStart(G) {
      const s = G.state;
      const milestone = (m, phase) => ({day: s.day, rank: G.rank().name, phase, level: m.level});
      const add = m => {
        if (s.day !== 1 || G.isCaptain(m) || m.hero || m.elite || m.hcls) return;
        initial[m.id] ??= { start: m.level, cls: m.cls, at: {} };
        for (const t of thresholds) if (m.level >= t) initial[m.id].at[t] ??= milestone(m, 'hire');
      };
      s.mercs.forEach(add);
      const wrap = (name, cb) => {
        const base = G[name];
        G[name] = function (...args) { const v = base.apply(this, args); cb(args, v); return v; };
      };
      for (const method of ['hireUnit', 'hire', 'chooseStarter']) wrap(method, () => s.mercs.forEach(add));
      wrap('levelUp', ([m, silent]) => {
        if (silent) return;
        if (initial[m.id] && thresholds.includes(m.level)) initial[m.id].at[m.level] ??= milestone(m, 'level');
        if (m.level >= 20 && !G.isCaptain(m) && !m.hcls) l20 ??= milestone(m, 'level');
      });
      for (const [method, prop] of [['promote', 'adv'], ['promoteMaster', 'master']]) wrap(method, ([id]) => {
        const m = s.mercs.find(x => x.id === id);
        if (!m || !m[prop]) return;
        if (initial[id]) initial[id][prop] ??= milestone(m, method);
        if (prop === 'master') master ??= milestone(m, method);
      });
      const rankRow = rank => byRank[rank] ??= {days:0, allN:0, allLv:0, unitN:0, unitLv:0, wage:0, deposits:0, contract:0};
      let gold = s.gold;
      minGold = gold;
      Object.defineProperty(s, 'gold', { enumerable:true, configurable:true, get:() => gold, set(v) {
        if (spendRank && v > gold) rankRow(spendRank).deposits += v-gold;
        gold = v;
        minGold = Math.min(minGold, gold);
      }});
      wrap('nextDay', () => {
        if ([50,100,200].includes(s.day)) stamps[s.day] = s.gold;
      });
    },
    onDay(G) {
      const s = G.state, rank = spendRank = G.rank().name;
      const b = byRank[rank] ??= {days:0, allN:0, allLv:0, unitN:0, unitLv:0, wage:0, deposits:0, contract:0};
      b.days++; b.wage += G.weeklyWageTotal()/7;
      for (const m of s.mercs) {
        b.allN++; b.allLv += m.level;
        if (!G.isCaptain(m) && !m.hero && !m.elite && !m.hcls) { b.unitN++; b.unitLv += m.level; }
      }
    },
    onReport(r, G) {
      const bin = Math.floor((G.state.day-1)/30)*30+1;
      const k = `${bin}/${r.quest.level}`;
      const x = stars[k] ??= [0,0];
      x[0]++; x[1] += +(r.outcome === 'great' || r.outcome === 'success');
      byRank[spendRank].contract += r.gold || 0;
    }
  });
  const { day, over, gold, minGold: minEndOfDayGold, rankAt, w2, completed, failed, fallen } = result;
  console.log(JSON.stringify({seed, resolve, variant, day, over, gold, minGold, minEndOfDayGold, rankAt,
    calamity: w2.calamities[0] ?? null, ending: w2.ending, endings:w2.endings, completed, failed, fallen,
    initial: Object.values(initial), l20, master, byRank, stars, stamps}));
}
