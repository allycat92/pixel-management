'use strict';
// rule 8 중후반 레벨 속도 측정 (총괄 12-05, docs/plans/2026-12-05_rank_stall.md §6). 판 하나당 JSON 한 줄.
// 사용: node tools/sim/measure/r8-rankcurve.cjs <seeds 1,2,3 또는 1-16> [days 500] [battle|roll]
//   팔은 환경 변수로: SIM_PACE_KNOBS (없으면 {"on":true} = 새 기본), SIM_LEVEL_KNOBS='{"rankCurve8":{"expMul":[...],"dwell":20}}', SIM_MASTER_WEEKS=1
// 적는 것: 명성 문턱일(rep)·실제 등급일(rank) C·B·A·S, 등급이 오른 날 목록(ups — B→S 직행 확인), A 심사 대기(실제 A − 명성 A),
//   A 체류(실제 S − 실제 A), 주력(대원 평균 레벨 최고) 용병단 평균 레벨 60·100·150·200·250·300일, 끝(엔딩 이름·날 / 파산 / 미종료)
process.env.SIM_PACE_KNOBS = process.env.SIM_PACE_KNOBS || '{"on":true}';
const bot = require(require('path').resolve(__dirname, '..', 'bot.js'));
const [sel = '1-16', days = 500, resolve = 'battle'] = process.argv.slice(2);
const seeds = sel.includes('-') ? (([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i))(sel.split('-').map(Number)) : sel.split(',').map(Number);
const RN = ['F', 'E', 'D', 'C', 'B', 'A', 'S'];
const SNAP = [60, 100, 150, 200, 250, 300];
for (const seed of seeds) {
  const rec = { seed, rule: null, rep: {}, rank: {}, ups: [], lv: {}, end: null };
  let G = null, prev = 0;
  const r = bot.run(seed, +days, 'all', { resolve, onStart(g) { G = g; rec.rule = g.state.paceRule; }, onDay(g) {
    const s = g.state; if (!s || s.day < 1) return;
    const rr = g.repRankIndex(), ri = g.rankIndex();
    if (!(RN[rr] in rec.rep)) rec.rep[RN[rr]] = s.day;
    if (!(RN[ri] in rec.rank)) rec.rank[RN[ri]] = s.day;
    if (ri > prev) { rec.ups.push([s.day, RN[ri]]); prev = ri; }
    if (SNAP.includes(s.day)) {
      const avg = g.ownCompanies().map((c) => g.members(c).filter((m) => !g.isCaptain(m))).filter((a) => a.length).map((a) => a.reduce((x, m) => x + m.level, 0) / a.length);
      rec.lv[s.day] = avg.length ? +Math.max(...avg).toFixed(1) : 0;
    }
  } });
  const s = G.state;
  rec.end = s.ending ? [s.ending.key, s.ending.day] : s.over ? [s.over, s.day] : ['none', s.day];
  rec.gold = Math.round(s.gold);
  console.log(JSON.stringify(rec));
}
