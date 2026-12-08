'use strict';
// 스카우팅 영입 짝 측정 (docs/plans/2026-12-07_scouting_recruit.md §4.11·§11 P1 (b)·P1.5·P2·§12): node tools/sim/measure/s1-scout.cjs <seed> [days 400] [arm off|fill|fillr|base|c0|rich|sec|sec0] [battle|roll]
// 판 하나당 JSON 한 줄. 같은 시드로 arm 을 바꿔 돌려 짝을 짓는다 (요약: s1-summary.py, 묶음 실행: s1-run.sh).
//   off  = 시험판 조합 (SIM_UNIT_KNOBS on + SIM_PACE_KNOBS on, rule 8) — 옛 모집 (직업 단추 hireUnit)
//   fill = 같은 조합 + SIM_SCOUT_KNOBS on, 봇 SIM_SCOUT_BOT=fill (채우기·다시 수소문만)
//   base = 같은 조합 + SIM_SCOUT_KNOBS on, 봇 SIM_SCOUT_BOT=base (+ 본거지 숙련병 스카우트·뒷조사·교체, (P1.5) + 길드 스태프 — SCOUT_RULES.staff.on 기본 켬) = §12 (c)
//   c0   = base 에서 스태프만 끔 (SIM_SCOUT_KNOBS='{"on":true,"staff":{"on":false}}', 봇 base) = §12 (c0)
//   (P2, §11 P2·§12) fillr = fill + 다른 직업으로 넘어가기 전 다시 수소문 (P1 메모) · rich = 봇 rich (§10.2 ⑤ — 거점 모두·대륙 수배 매주·스태프 상한 7) = §12 (d) ·
//     sec = 봇 sec (비서 먼저, 비서 전에는 두 번째 용병단을 미룸 — P1.5 메모 ⑤) · sec0 = 같은 sec 봇이지만 이 도구가 새 용병단의 창설 결속도를 20 으로 되돌림
//     (비서 창설 결속도 항만 뺀 짝 — 게임 난수·다른 상태는 건드리지 않음)
//   (P2) 같은 판에 금화 장부 g1-ledger.cjs makeProbe 를 함께 건다 (S1_LEDGER=0 이면 끔): rec.g1 = { tot, win, days, x, sumErr, unk } — 30일 창별 출처·소모처,
//     살 것 없는 날, 대장 합류·capStory 명성·랭크 도달일·sealReady (요약: s1-summary.py 의 P2 줄)
//   (P1.5) 스태프 판은 rec.staff: 30일 창이 아닌 구간별 주급·계약금·뒷조사 (D1–60 · D61–120 · D121–180 · D181–300), 떠난 수, 최대 인원, 첫 고용 날
// 이미 적힌 SIM_*_KNOBS 는 그대로 쓴다 (손잡이 짝: SIM_SCOUT_KNOBS='{"on":true,"send":{"k":1.3}}').
// 게임 코드는 고치지 않는다 — hireUnit·hire 를 감싸 날·값만 적는다 (난수·상태는 건드리지 않음).
const path = require('path');
const vm = require('vm');
const [seedArg, daysArg = 400, arm = 'base', resolve = 'battle'] = process.argv.slice(2);
const ARMS = ['off', 'fill', 'fillr', 'base', 'c0', 'rich', 'sec', 'sec0'];
if (!ARMS.includes(arm)) throw new Error(`arm: ${ARMS.join('|')} (${arm})`);
process.env.SIM_UNIT_KNOBS = process.env.SIM_UNIT_KNOBS || '{"on":true}';
process.env.SIM_PACE_KNOBS = process.env.SIM_PACE_KNOBS || '{"on":true}';
// (P2) c0 은 이미 적힌 손잡이 짝(SIM_SCOUT_KNOBS)에 스태프 끔만 더한다 — 손잡이를 바꾼 (c) 와 같은 값으로 짝을 짓게
if (arm === 'c0') { const kn = JSON.parse(process.env.SIM_SCOUT_KNOBS || '{"on":true}'); kn.staff = { ...(kn.staff || {}), on: false }; process.env.SIM_SCOUT_KNOBS = JSON.stringify(kn); process.env.SIM_SCOUT_BOT = 'base'; }
else if (arm !== 'off') { process.env.SIM_SCOUT_KNOBS = process.env.SIM_SCOUT_KNOBS || '{"on":true}'; process.env.SIM_SCOUT_BOT = arm === 'sec0' ? 'sec' : arm; } else delete process.env.SIM_SCOUT_KNOBS;
const bot = require(path.resolve(process.env.BOT_DIR || path.resolve(__dirname, '..'), 'bot.js'));
const LEDGER = process.env.S1_LEDGER !== '0' ? require('./g1-ledger.cjs').makeProbe(+seedArg, resolve) : null;
const seed = +seedArg, days = +daysArg;
const DAYS = [30, 60, 90, 120, 180, 240, 300];

let G = null;
const rec = { seed, arm, res: resolve, scoutRule: 0, unit: { n: 0, gold: 0, vet: 0, last: 0 }, special: { n: 0, gold: 0 }, gold: {}, full4: 0, full5: 0, crewMax: 0 };
const wrap = (name, fn) => { const f = G[name]; G[name] = function (...a) { return fn(f, this, a); }; };
const out = bot.run(seed, days, 'all', {
  resolve,
  onStart(g, ctx) {
    G = g;
    if (LEDGER) LEDGER.onStart(g, ctx);
    // (sec0) 새 직속 용병단의 창설 결속도를 비서 없는 값 20 으로 (비서 창설 항만 뺀 짝)
    if (arm === 'sec0') wrap('createCompany', (f, t, a) => { const n0 = G.state.companies.length, r = f.apply(t, a); if (G.state.companies.length > n0) { const co = G.state.companies[G.state.companies.length - 1]; if (co.own) co.cohesion = 20; } return r; });
    rec.found = [];   // 직속 용병단 창설 [날, 창설 결속도]
    wrap('createCompany', (f, t, a) => { const n0 = G.state.companies.length, r = f.apply(t, a); if (G.state.companies.length > n0) rec.found.push([G.state.day, G.state.companies[G.state.companies.length - 1].cohesion]); return r; });
    rec.scoutRule = g.state.scoutRule || 0;
    // (P2, §12 「거점별 금화당 B 이상 지원자」) 거점마다 숙련병 스카우트 값 합 fee · 도착한 숙련 지원자 직업별 B 이상 수 b (대륙 수배는 'hunt') — 읽기만
    if (rec.scoutRule) {
      const B = vm.runInContext("UNIT_RULES.grades.findIndex((x) => x[0] === 'B')", ctx);
      rec.site = {};
      const at = (k) => (rec.site[k] = rec.site[k] || { fee: 0, n: 0, b: {} });
      wrap('scoutSend', (f, t, a) => { const g0 = G.state.gold, r = f.apply(t, a); if (G.state.gold < g0) at(a[0] === undefined || a[0] === 'home' ? G.scoutHomeRegion() : a[0]).fee += g0 - G.state.gold; return r; });
      wrap('scoutHunt', (f, t, a) => { const g0 = G.state.gold, r = f.apply(t, a); if (G.state.gold < g0) at('hunt').fee += g0 - G.state.gold; return r; });
      wrap('scoutAdd', (f, t, a) => {
        (a[0] || []).forEach((p) => { if (p.src !== 'send' && p.src !== 'hunt') return; const x = at(p.src === 'hunt' ? 'hunt' : p.site === 'home' ? G.scoutHomeRegion() : p.site); x.n++; if (G.gvIndex(p.gv) >= B) x.b[p.cls] = (x.b[p.cls] || 0) + 1; });
        return f.apply(t, a);
      });
    }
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
    if (LEDGER) LEDGER.onDay(g);
    const s = g.state;
    if (!s || s.day < 1) return;
    if (DAYS.includes(s.day)) rec.gold[s.day] = Math.round(s.gold);
    // (P2, §12 「멈춘 거점 일수」 기록) 지부 거점-날: K3 세력 문 멈춤 stop · 우호 덤 perk · 모든 지부 거점-날 n (읽기만)
    if (s.scoutRule && g.scoutSites) {
      rec.door = rec.door || { n: 0, stop: 0, perk: 0 };
      g.scoutSites().forEach((site) => { if (site === 'home') return; const d = g.scoutSiteInfo(site).door; rec.door.n++; if (d === 'stop') rec.door.stop++; else if (d === 'perk') rec.door.perk++; });
    }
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
rec.sealReady = s.sealReady ? [s.sealReady.day, s.sealReady.by] : null;
rec.rankAt = out.rankAt;
if (out.battle) rec.bt = { tiers: out.battle.tiers, taken: out.battle.taken };
if (LEDGER) { const L = LEDGER.finish(out); rec.g1 = { tot: L.tot, win: L.win, days: L.days, x: L.x, sumErr: L.sumErr, unk: L.unk, probeErr: L.probeErr || 0 }; }
console.log(JSON.stringify(rec));
