'use strict';
// 스카우팅 영입 짝 측정 (docs/plans/2026-12-07_scouting_recruit.md §4.11·§11 P1 (b)·P1.5): node tools/sim/measure/s1-scout.cjs <seed> [days 400] [arm off|fill|base|c0] [battle|roll]
// 판 하나당 JSON 한 줄. 같은 시드로 arm 을 바꿔 돌려 짝을 짓는다 (요약: s1-summary.py, 묶음 실행: s1-run.sh).
//   off  = 시험판 조합 (SIM_UNIT_KNOBS on + SIM_PACE_KNOBS on, rule 8) — 옛 모집 (직업 단추 hireUnit)
//   fill = 같은 조합 + SIM_SCOUT_KNOBS on, 봇 SIM_SCOUT_BOT=fill (채우기·다시 수소문만)
//   base = 같은 조합 + SIM_SCOUT_KNOBS on, 봇 SIM_SCOUT_BOT=base (+ 본거지 숙련병 스카우트·뒷조사·교체, (P1.5) + 길드 스태프 — SCOUT_RULES.staff.on 기본 켬) = §12 (c)
//   c0   = base 에서 스태프만 끔 (SIM_SCOUT_KNOBS='{"on":true,"staff":{"on":false}}', 봇 base) = §12 (c0)
//   (P1.5) 스태프 판은 rec.staff: 30일 창이 아닌 구간별 주급·계약금·뒷조사 (D1–60 · D61–120 · D121–180 · D181–300), 떠난 수, 최대 인원, 첫 고용 날
// 이미 적힌 SIM_*_KNOBS 는 그대로 쓴다 (손잡이 짝: SIM_SCOUT_KNOBS='{"on":true,"send":{"k":1.3}}').
// 게임 코드는 고치지 않는다 — hireUnit·hire 를 감싸 날·값만 적는다 (난수·상태는 건드리지 않음).
const path = require('path');
const [seedArg, daysArg = 400, arm = 'base', resolve = 'battle'] = process.argv.slice(2);
if (!['off', 'fill', 'base', 'c0'].includes(arm)) throw new Error(`arm: off|fill|base|c0 (${arm})`);
process.env.SIM_UNIT_KNOBS = process.env.SIM_UNIT_KNOBS || '{"on":true}';
process.env.SIM_PACE_KNOBS = process.env.SIM_PACE_KNOBS || '{"on":true}';
if (arm === 'c0') { process.env.SIM_SCOUT_KNOBS = process.env.SIM_SCOUT_KNOBS || '{"on":true,"staff":{"on":false}}'; process.env.SIM_SCOUT_BOT = 'base'; }
else if (arm !== 'off') { process.env.SIM_SCOUT_KNOBS = process.env.SIM_SCOUT_KNOBS || '{"on":true}'; process.env.SIM_SCOUT_BOT = arm; } else delete process.env.SIM_SCOUT_KNOBS;
const bot = require(path.resolve(process.env.BOT_DIR || path.resolve(__dirname, '..'), 'bot.js'));
const seed = +seedArg, days = +daysArg;
const DAYS = [30, 60, 90, 120, 180, 240, 300];

let G = null;
const rec = { seed, arm, res: resolve, scoutRule: 0, unit: { n: 0, gold: 0, vet: 0, last: 0 }, special: { n: 0, gold: 0 }, gold: {}, full4: 0, full5: 0, crewMax: 0 };
const wrap = (name, fn) => { const f = G[name]; G[name] = function (...a) { return fn(f, this, a); }; };
const out = bot.run(seed, days, 'all', {
  resolve,
  onStart(g) {
    G = g;
    rec.scoutRule = g.state.scoutRule || 0;
    wrap('hireUnit', (f, t, a) => {
      const g0 = G.state.gold, m = f.apply(t, a);
      if (m) { rec.unit.n++; rec.unit.gold += g0 - G.state.gold; if (a[1]) rec.unit.vet++; rec.unit.last = G.state.day; }
      return m;
    });
    // (P1.5) 길드 스태프 (s.staff 판만): 구간별 주급·계약금·뒷조사 값 — 함수 안의 금화 차로 잰다 (값만 읽음)
    if (g.state.staff) {
      rec.staff = { wage: {}, fee: {}, inspect: {}, n: {}, left: 0, first: 0 };
      const span = (d) => (d <= 60 ? 'd1_60' : d <= 120 ? 'd61_120' : d <= 180 ? 'd121_180' : d <= 300 ? 'd181_300' : 'd301_');
      const put = (k, v) => { if (!v) return; const w = span(G.state.day); rec.staff[k][w] = (rec.staff[k][w] || 0) + v; };
      wrap('staffPayday', (f, t, a) => { const n0 = Object.keys(G.state.staff).length, g0 = G.state.gold, r = f.apply(t, a); put('wage', g0 - G.state.gold); rec.staff.left += n0 - Object.keys(G.state.staff).length; return r; });
      wrap('scoutHireStaff', (f, t, a) => { const g0 = G.state.gold, r = f.apply(t, a); if (r) { put('fee', g0 - G.state.gold); if (!rec.staff.first) rec.staff.first = G.state.day; } return r; });
      wrap('staffInspect', (f, t, a) => { const g0 = G.state.gold, r = f.apply(t, a); put('inspect', g0 - G.state.gold); return r; });
    }
    wrap('hire', (f, t, a) => {
      const g0 = G.state.gold, n0 = G.state.mercs.length, r = f.apply(t, a);
      if (G.state.mercs.length > n0) { rec.special.n++; rec.special.gold += g0 - G.state.gold; }
      return r;
    });
  },
  onDay(g) {
    const s = g.state;
    if (!s || s.day < 1) return;
    if (DAYS.includes(s.day)) rec.gold[s.day] = Math.round(s.gold);
    if (rec.staff && DAYS.includes(s.day)) rec.staff.n[s.day] = Object.keys(s.staff).length;   // 그날 스태프 인원
    // 직속 용병단이 다 찬 날 (대장 + 대원 칸 + 부관 칸): 4단·5단이 처음 모두 찬 날
    const slots = g.companySize() - 1;
    const full = g.ownCompanies().filter((c) => g.captainOf(c) && g.members(c).filter((m) => !g.isCaptain(m)).length >= slots).length;
    if (full >= 4 && !rec.full4) rec.full4 = s.day;
    if (full >= 5 && !rec.full5) rec.full5 = s.day;
    rec.crewMax = Math.max(rec.crewMax, s.mercs.filter((m) => !g.isCaptain(m)).length);
  },
});
const s = G.state;
rec.over = out.over || null;
rec.end = s.ending ? [s.ending.key, s.ending.day] : [out.over || 'none', out.day];
rec.day = out.day;
rec.goldEnd = Math.round(out.gold);
rec.minGold = Math.round(out.minGold);
rec.rank = out.rank;
rec.calDay = out.calDay; rec.calDefDay = out.calDefDay;   // 큰 재앙이 깨어난 날·토벌한 날 (세계 난수 흐름이 짝마다 갈리므로 구원 날 비교의 잡음을 본다)
rec.fallen = out.fallen;
rec.completed = out.completed; rec.failed = out.failed;
rec.deaths = out.battle ? out.battle.deathsSpecial + out.battle.deathsOther : null;
rec.mercs = out.mercs; rec.comps = out.comps;
// 마지막 채우기 날: 끈 판 = 마지막 hireUnit (봇의 빈 칸 모집), 스카우팅 판 = 봇의 마지막 채우기 영입 (교체 제외)
rec.lastFill = out.scout ? out.scout.lastFill : rec.unit.last;
// 영입 지출 (특별 용병·정예 제외): 끈 판 = hireUnit, 스카우팅 판 = 수소문 + 스카우트 + 뒷조사 + 영입
rec.recruitGold = out.scout ? out.scout.fee + out.scout.inspect + out.scout.hireGold : rec.unit.gold;
rec.hired = out.scout ? out.scout.hire : rec.unit.n;
if (out.scout) rec.scout = out.scout;
console.log(JSON.stringify(rec));
