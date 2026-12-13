// 등급 정체 측정 (총괄 12-05, docs/plans/2026-12-05_rank_stall.md): node tools/sim/measure/r1-rankstall.cjs runs days [roll|battle] [seed0]. OUT=파일 (판별 등급·명성 도달일, 10일 스냅숏)
process.env.SIM_PACE_KNOBS = process.env.SIM_PACE_KNOBS || '{"on":true}';
const bot = require(process.env.BOT || require('path').resolve(__dirname, '..', 'bot.js'));
const [runs = 8, days = 300, resolve = 'roll', seed0 = 1] = process.argv.slice(2);
const RN = ['F','E','D','C','B','A','S'];
const out = [];
for (let i = 0; i < +runs; i++) {
  const rec = { seed: +seed0 + i, rep: {}, rank: {}, waits: {}, snap: {} };
  bot.run(+seed0 + i, +days, 'all', { resolve, onDay(G) {
    const s = G.state; if (!s || s.day < 1) return;
    if ((s.ending||s.over) && !rec.end) rec.end = s.day + ':' + (s.ending && s.ending.key || s.ending || s.over);
    const rr = G.repRankIndex(), r = G.rankIndex();
    if (!(RN[rr] in rec.rep)) rec.rep[RN[rr]] = s.day;
    if (!(RN[r] in rec.rank)) rec.rank[RN[r]] = s.day;
    // 주력(평균 레벨 최고) 용병단
    const cs = G.ownCompanies().map((c) => { const ms = G.members(c), crew = ms.filter((m) => !G.isCaptain(m)), cap = ms.find((m) => G.isCaptain(m));
      return { n: ms.length, avg: crew.length ? crew.reduce((a, m) => a + m.level, 0) / crew.length : 0, min: Math.min(...crew.map((m) => m.level)), minTier: Math.min(...crew.map((m) => G.examTier(m))), cap: cap ? cap.level : 0 }; })
      .sort((a, b) => b.avg - a.avg);
    if (s.day % 10 === 0) rec.snap[s.day] = { rank: RN[r], repR: RN[rr], rep: Math.round(s.rep), par: +G.parLevel().toFixed(1), main: cs[0] ? `${cs[0].avg.toFixed(1)}/${cs[0].min}/t${cs[0].minTier}/c${cs[0].cap}` : '-', n3: cs.slice(0,3).map((c) => c.avg.toFixed(0)+'t'+c.minTier+'c'+c.cap).join(' '), comps: cs.length, gold: Math.round(s.gold), wage: Math.round(G.weeklyWageTotal()), ex: (G.examStatus()||{}).clauses ? G.examStatus().rank+':'+G.examStatus().clauses.map(c=>c.have+'/'+c.need).join(',') : '-', caps: G.ownCompanies().map(c=>{const ms=G.members(c);return ms.length+':'+ms.map(m=>(G.isCaptain(m)?'*':'')+m.level+'t'+G.examTier(m)).join(',')}).join(' | ') };
  } });
  out.push(rec);
  const st = (k) => `${k}: rep ${rec.rep[k] ?? '-'} / rank ${rec.rank[k] ?? '-'}`;
  console.log(`seed ${rec.seed}  ` + ['C','B','A','S'].map(st).join(' | '));
}
require('fs').writeFileSync(process.env.OUT || '/tmp/r1-rankstall.json', JSON.stringify(out));
