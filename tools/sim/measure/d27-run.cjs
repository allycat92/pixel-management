'use strict';
// 밸런스 1차 측정 (docs/plans/2026-12-06_balance_pass1.md): node tools/sim/measure/b1-run.cjs <seeds a-b|a,b> [days 500] [battle|roll]  (SIM_ROOT 로 다른 체크아웃, 기본 rule 8 켬)
// 판 하나당 JSON 한 줄.
process.env.SIM_PACE_KNOBS = process.env.SIM_PACE_KNOBS || '{"on":true}';
const path = require('path');
const bot = require(path.resolve(process.env.BOT_DIR || path.resolve(__dirname, '..'), 'bot.js'));
const [sel = '1-4', days = 500, resolve = 'battle'] = process.argv.slice(2);
const seeds = sel.includes('-') ? (([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i))(sel.split('-').map(Number)) : sel.split(',').map(Number);
const RN = ['F', 'E', 'D', 'C', 'B', 'A', 'S'];
const avgLv = (G, co) => { const a = G.members(co).filter((m) => !G.isCaptain(m)); return a.length ? a.reduce((x, m) => x + m.level, 0) / a.length : 0; };
// 가장 센 직속 용병단(단원 전부)이 몬스터 사냥(고블린)에서 R=thr 가 되는 적 레벨 (적 능력치를 ref(L) 비로 다시 맞춰 forecast)
function parLevels(G, ctx, co) {
  const S = ctx.Stats;
  const home = G.state.homeProvince || null;
  const units = [{ companyId: co.id, memberIds: G.members(co).map((m) => m.id) }];
  // capability() 와 같은 기준 의뢰 (★1 로 만들고 적 레벨만 바꾼다)
  const cp = G.capability();
  const ref = { id: 0, bseed: 0x5eed, foe: 0x5eed, type: 'hunt', cat: 'monster', level: 8, size: 3, days: 2, req: Math.round(S.nominalReq({ level: 8 })),
    province: G.state.contracts[0] ? G.state.contracts[0].province : undefined, issuer: null, target: null, enemy: '고블린' };
  // capability 와 같게 본거지
  try { ref.province = (typeof ctx.homeProvince === 'function' && ctx.homeProvince()) || ref.province; } catch (e) {}
  const spec = G.muster(ref, units), L0 = spec.lv;
  const r0 = S.ref(L0);
  const Rat = (X) => {
    const r1 = S.ref(X), f = { hp: r1.hp / r0.hp, atk: r1.atk / r0.atk, def: r1.def / r0.def };
    const sp = { ...spec, lv: X, groups: spec.groups.map((g) => (g.side === 1 ? { ...g, units: g.units.map((u) => ({ ...u, st: { hp: u.st.hp * f.hp, atk: u.st.atk * f.atk, def: u.st.def * f.def } })) } : g)) };
    return S.forecast(sp).R;
  };
  const solve = (thr) => { let lo = 1, hi = 120; if (Rat(hi) >= thr) return hi; if (Rat(lo) < thr) return lo; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (Rat(m) >= thr) lo = m; else hi = m; } return +lo.toFixed(1); };
  const out = { p138: solve(1.38), p106: solve(1.06), p100: solve(1.0), p093: solve(0.93), p081: solve(0.81) };
  // 실제 전투 확인 (VALID=1): 그 레벨의 적과 10번 (시드만 바꿔)
  if (process.env.VALID && ctx.Battle && [120, 150, 200, 250, 300].includes(G.state.day)) {
    out.valid = {};
    for (const k of ['p138', 'p100', 'p081']) {
      const X = out[k], r1 = S.ref(X), f = { hp: r1.hp / r0.hp, atk: r1.atk / r0.atk, def: r1.def / r0.def };
      let w = 0;
      for (let i = 0; i < 10; i++) {
        const sp = { ...spec, seed: S.mix(0x77, i, G.state.day), lv: X, groups: spec.groups.map((g) => (g.side === 1 ? { ...g, units: g.units.map((u) => ({ ...u, st: { hp: u.st.hp * f.hp, atk: u.st.atk * f.atk, def: u.st.def * f.def } })) } : g)) };
        if (ctx.Battle.run(sp).winner === 0) w++;
      }
      out.valid[k] = w;
    }
  }
  return out;
}
for (const seed of seeds) {
  const rec = { method: 'd27', seed, res: resolve, rule: null, rank: {}, end: null, cal: null, samples: [], taken: [], finals: [], rollFinal: [], offersFinal: 0 };
  let G = null, CTX = null, pendingFinalCh = null;
  const r = bot.run(seed, +days, 'all', {
    resolve, knobs: process.env.STATK ? JSON.parse(process.env.STATK) : undefined,
    onStart(g, ctx) { G = g; CTX = ctx; rec.rule = g.state.paceRule; },
    onDay(g) {
      const s = g.state; if (!s || s.day < 1) return;
      const ri = g.rankIndex();
      if (!(RN[ri] in rec.rank)) rec.rank[RN[ri]] = s.day;
      if (s.calamity && !rec.cal) rec.cal = s.day;
      if (s.day % 10 === 0) {
        const cos = g.ownCompanies().filter((co) => g.members(co).length);
        const lvs = cos.map((co) => +avgLv(g, co).toFixed(1)).sort((a, b) => b - a);
        const smp = { d: s.day, rk: RN[ri], lvs, g: Math.round(s.gold), nm: s.mercs.length, wage: Math.round(g.weeklyWageTotal()) };
        if (resolve === 'battle' && cos.length) {
          const cp = g.capability(), top = cp.tabs[0];
          const co = g.company(cp.companyId);
          smp.topLv = +avgLv(g, co).toFixed(1);
          smp.cap = g.battleCap();
          smp.R = top ? top.R.slice(1) : null;
          try { smp.par = parLevels(g, CTX, co); } catch (e) { smp.err = String(e); }
          smp.board = s.contracts.filter((q) => CTX.Stats.kindOf(q) === 'normal' && !q.relief && !q.sponsored).map((q) => q.level);
        }
        rec.samples.push(smp);
      }
    },
    onOffer(c, units, ch, g) { if (c.final) { rec.offersFinal++; pendingFinalCh = ch; rec.lastPw = [Math.round(g.unitsPower(c, units)), Math.round(g.effectiveReq(c)), units.length]; } },
    onReport(rp, g, ctx) {
      const q = rp.quest, s = g.state, won = rp.outcome === 'great' || rp.outcome === 'success';
      const kind = ctx.Stats.kindOf(q);
      if (rp.final) {
        const f = rp.final;
        const lv = (sp) => { const us = sp.groups[0].units.filter((u) => !u.recruit && !u.leader); return us.length ? +(us.reduce((a, u) => a + (u.level || 0), 0) / us.length).toFixed(1) : 0; };
        if (process.env.FIX_DIR && !rec.finals.length) {
          const grp = f.duels.map((d) => d.spec.groups[0]);
          require('fs').writeFileSync(`${process.env.FIX_DIR}/fix_${seed}.json`, JSON.stringify({ seed, day: s.day, contract: q, groups: grp }));
        }
        rec.finals.push({ d: s.day, won, out: rp.outcome, cal: f.cal, duels: f.duels.map((d) => [d.slot, d.winner === 0 ? 1 : 0, d.band, d.R, lv(d.spec)]),
          free: f.free.length, skipped: f.skipped.length, joined: f.joined.length, raid: f.raid ? [f.raid.winner === 0 ? 1 : 0, f.raid.band, f.raid.R, +f.raid.t.toFixed(1),
            f.raid.spec.groups.filter((g2) => g2.side === 0).reduce((a, g2) => a + g2.units.length, 0)] : null });
      } else if (q.final) {
        rec.rollFinal.push({ d: s.day, won, out: rp.outcome, ch: pendingFinalCh != null ? +pendingFinalCh.toFixed(3) : null, pw: rec.lastPw, n: (rp.members || []).length });
      } else if (rp.battle && kind === 'normal' && !q.relief) {
        rec.taken.push([s.day, q.level, rp.battle.band, rp.battle.R, won ? 1 : 0, rp.battle.spec ? rp.battle.spec.lv : 0]);
      } else if (!rp.battle && kind === 'normal' && !q.relief) {
        rec.taken.push([s.day, q.level, -1, 0, won ? 1 : 0, 0]);
      }
    },
  });
  const s = G.state;
  rec.counts = {failed:r.failed, injured:r.battle?.injured??null, fallen:r.fallen, battleLosses:r.battle?.losses??null};
  rec.end = s.ending ? [s.ending.key, s.ending.day] : s.over ? [s.over, s.day] : ['none', s.day];
  console.log(JSON.stringify(rec));
}
