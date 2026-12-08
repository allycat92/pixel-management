'use strict';
// 금화 장부 1차 (주인 12-07: 「돈이 남아도는걸 걱정해야 할 것 같은데」): node tools/sim/measure/g1-ledger.cjs <seeds a-b|a,b> [days 400] [battle|roll]
// 판 하나당 JSON 한 줄. 게임 코드(js/)는 고치지 않는다 — G.state.gold 를 접근자로 바꿔, 금화가 바뀔 때마다 호출 스택(game-bundle.js 의 함수 이름)으로
// 출처·소모처를 붙인다. 몇 개 함수(resolveMission·weeklyPayday·upgrade·hireUnit)만 감싸 인자를 본다 (난수·상태는 건드리지 않는다).
// 기본 rule 8 켬 (SIM_PACE_KNOBS='{"on":true}'), 봇은 tools/sim/bot.js 그대로. G1_PROBE=0 이면 장부 없이 날마다 금화만 적는다 (결정성 짝 확인용).
// 스카우팅 판: SIM_UNIT_KNOBS='{"on":true}' SIM_SCOUT_KNOBS='{"on":true}' (+ SIM_SCOUT_BOT=fill|base) — 칸 scoutHire·scoutInfo·scoutSend, 살 것 종류 'scout'
//   (P1.5) 길드 스태프 판 (s.staff): 칸 staffHire·staffInfo·staffWage, 살 것 종류 'staff' (§8.3 — 자리가 열렸고 비었거나 띠 위 끝이 지금 사람보다 높은 카드).
//   스태프만 끈 짝 (c0): SIM_SCOUT_KNOBS='{"on":true,"staff":{"on":false}}'
//   (P2) 다른 도구가 같은 판에 함께 걸 수 있게 makeProbe(seed, resolve) → { rec, onStart, onDay, finish(bot.run 결과) } 를 내보낸다 (s1-scout.cjs 가 씀).
//   rec.x: 대장 상태가 처음 바뀐 날·합류(captainJoin)·의뢰 종류별 명성·용병단 채우기·스냅숏·랭크 도달일·봉인 준비(sealReady)·전투 기록 (P0 기준 짝 도구에서 옮김)
//   칸 P2: buildBranch 'branch' (봇 지부), scoutHunt 'scoutSend' (대륙 수배) — 대장 영입 이벤트·영웅 스카우트 등장은 금화를 쓰지 않는다
//   (§6.4.2) 대장 영입 시험의 입단 준비금 capTrialPay 'capTrialFee' (기본 0 — 켰을 때만 나감)
process.env.SIM_PACE_KNOBS = process.env.SIM_PACE_KNOBS || '{"on":true}';
const path = require('path');
const bot = require(path.resolve(process.env.BOT_DIR || path.resolve(__dirname, '..'), 'bot.js'));
const SNAP = [30, 60, 90, 120, 180, 240, 300];
const PROBE = process.env.G1_PROBE !== '0';
const WIN = 30;   // 창 크기 (일)
const FAC_KEYS = ['barracks', 'dorm', 'training', 'board', 'tavern', 'forge', 'infirmary'];
Error.stackTraceLimit = 40;

// 금화를 바꾸는 게임 함수 → 장부 칸 (스택에서 안쪽부터 처음 만나는 이름)
const SITES = {
  weeklyPayday: 'pay', resolveMission: 'mission', upgrade: 'facility', createCompany: 'company', contractCompany: 'extSign', renewCompany: 'extRenew',
  sponsorOperation: 'sponsor', applyEffects: 'storyChoice', tiebreakReward: 'tiebreak', captainJoin: 'captainJoin', retaliate: 'theft', buildBranch: 'branch',
  promote: 'promote', promoteMaster: 'master', feast: 'feast', hireUnit: 'hireUnit', hire: 'hireSpecial', buy: 'shop', sell: 'sell', refine: 'refine',
  buyHerb: 'herb', nextDay: 'event',
  // 스카우팅 영입 (docs/plans/2026-12-07_scouting_recruit.md §4.8, s.scoutRule 판만 불림): 영입 / 정보 (뒷조사·다시 수소문) / 숙련병 스카우트 (P2 대륙 수배 scoutHunt 도)
  scoutHire: 'scoutHire', scoutInspect: 'scoutInfo', scoutRefresh: 'scoutInfo', scoutSend: 'scoutSend', scoutHunt: 'scoutSend',
  // (P1.5) 길드 스태프 (s.staff 판만 불림): 계약금 / 뒷조사 / 주급. staffPayday 는 weeklyPayday 안에서 불리지만 스택 안쪽 이름이 먼저라 'pay' 비율 나눔에 섞이지 않는다
  scoutHireStaff: 'staffHire', staffInspect: 'staffInfo', staffPayday: 'staffWage',
  // (§6.4.2 대장 영입 시험) 입단 준비금 (T3 손잡이, 기본 0 = 꺼짐) — 금화 흡수원, 모집 지출 묶음 (s1-p2.py RECRUIT), 음수만
  capTrialPay: 'capTrialFee',
};
const kindOf = (q) => (q.final ? 'final' : q.kings ? 'kings' : q.sponsored ? 'sponsored' : q.relief ? 'relief' : q.story ? 'story' : q.capStory ? 'capStory'
  : q.boss ? 'boss' : q.campaign ? 'campaign' : `normal`);

function siteOf() {
  const st = new Error().stack.split('\n');
  for (const ln of st) {
    if (!ln.includes('game-bundle.js')) continue;
    const m = ln.match(/at (?:[\w$]+\.)*([\w$]+) \(/);
    if (m && SITES[m[1]]) return m[1];
  }
  const g = st.find((ln) => ln.includes('game-bundle.js'));
  return `unk:${g ? (g.match(/at ([^ ]+) /) || [0, '?'])[1] : 'host'}`;
}

function makeProbe(seed, resolve) {
  const rec = { seed, res: resolve, rule: null, end: null, g0: null, gEnd: null, sumErr: 0, tot: {}, cnt: {}, win: [], daily: [], samples: [], sat: { fac: {} }, days: [], unk: {},
    x: { unitHire: [], special: [], capJoin: [], capSt: {}, repKind: {}, repCnt: {}, repWin: {}, fullK: {}, coK: {}, lastHireUnit: null, snap: {}, unitRule: null } };
  let G = null, CTX = null, cur = 0, probing = false;
  const sumB = (it) => (it ? Object.values(it.bonus).reduce((x, y) => x + y, 0) : 0);
  const day = () => (G && G.state ? G.state.day : 0);
  const add = (cat, v) => {
    if (!v) return;
    const w = Math.max(0, Math.floor((day() - 1) / WIN));
    while (rec.win.length <= w) rec.win.push({});
    rec.win[w][cat] = (rec.win[w][cat] || 0) + v;
    rec.tot[cat] = (rec.tot[cat] || 0) + v;
    rec.cnt[cat] = (rec.cnt[cat] || 0) + 1;
  };
  // 감싼 함수의 문맥: 의뢰 정산 (보고서를 보고 종류·승패로 나눈다), 주간 정산 (주급·유지비·미룬 급료 비율), 시설 키, 숙련병 여부
  let mCtx = null, payCtx = null, facKey = null, vetFlag = null, buyUp = null;
  const wrap = (name, pre, post) => {
    const f = G[name];
    G[name] = function (...a) {
      const save = pre(a, this);
      try { return f.apply(this, a); } finally { post(save, a, this); }
    };
  };
  const install = (g) => {
    const s = g.state;
    cur = s.gold;
    Object.defineProperty(s, 'gold', {
      configurable: true, enumerable: true,
      get() { return cur; },
      set(v) {
        const d = v - cur;
        cur = v;
        if (!d) return;
        if (probing) { rec.probeErr = (rec.probeErr || 0) + 1; return; }
        const site = siteOf();
        const cat = SITES[site];
        if (!cat) { rec.unk[site] = (rec.unk[site] || 0) + d; add(site, d); return; }
        if (cat === 'mission' && mCtx) { mCtx.d += d; return; }
        if (cat === 'pay' && payCtx) { payCtx.d += d; return; }
        if (cat === 'facility') return add(`facility.${facKey}`, d);
        if (cat === 'hireUnit') return add(vetFlag ? 'hireVet' : 'hireUnit', d);
        if (cat === 'shop') return add(buyUp ? 'shopUp' : 'shopSpare', d);
        if (cat === 'event') return add(d > 0 ? 'eventGift' : 'eventFine', d);
        add(cat, d);
      },
    });
  };
  const hooks = (g) => {
    wrap('resolveMission', (a, self) => { const o = mCtx; mCtx = { d: 0, c: a[0] && a[0].contract, rep0: self.state.rep }; return o; }, (o, a, self) => {
      const m = mCtx; mCtx = o;
      const kd = m.c ? kindOf(m.c) : '?', dr = self.state.rep - m.rep0;
      rec.x.repKind[kd] = (rec.x.repKind[kd] || 0) + dr; rec.x.repCnt[kd] = (rec.x.repCnt[kd] || 0) + 1;
      const rp = self.state.pendingReports.slice().reverse().find((r) => r.quest === m.c);
      const won = rp && (rp.outcome === 'great' || rp.outcome === 'success');
      if (won) rec.x.repWin[kd] = (rec.x.repWin[kd] || 0) + 1;   // (P2) 의뢰 종류별 이긴 수 — 승률을 capStory 빼고도 견줌
      if (!m.d) return;
      add(`${won ? 'reward' : 'lossPay'}.${m.c ? kindOf(m.c) : '?'}`, m.d);
    });
    wrap('weeklyPayday', (a, self) => { const o = payCtx; payCtx = { d: 0, w: self.weeklyWageTotal(), u: self.weeklyUpkeepTotal(), b: self.backPayTotal ? self.backPayTotal() : 0 }; return o; }, (o) => {
      const p = payCtx; payCtx = o;
      const t = p.w + p.u + p.b || 1;
      add('wage', p.d * p.w / t); add('upkeep', p.d * p.u / t); add('backPay', p.d * p.b / t);
    });
    wrap('upgrade', (a) => { const o = facKey; facKey = a[0]; return o; }, (o) => { facKey = o; });
    wrap('hireUnit', (a, self) => { const o = vetFlag; vetFlag = !!a[1]; return [o, self.state.mercs.length, cur]; }, (o, a, self) => {
      vetFlag = o[0];
      if (self.state.mercs.length > o[1]) { rec.x.unitHire.push([day(), a[0], a[1] ? 1 : 0, Math.round(o[2] - cur)]); rec.x.lastHireUnit = day(); }
    });
    wrap('hire', (a, self) => { const r = self.state.recruits.find((x) => x.id === a[0]); return [r ? (r.hero ? 'hero:' + r.hero : r.elite ? 'elite:' + r.elite : self.isCaptain(r) ? 'cap' : 'other') : null, self.state.recruits.length, cur, r ? r.level : 0]; }, (o, a, self) => {
      if (o[0] && self.state.recruits.length < o[1]) rec.x.special.push([day(), o[0], Math.round(o[2] - cur), o[3]]);
    });
    wrap('captainJoin', () => null, (o, a, self) => { const cs = self.state.captains[a[0]]; if (cs && cs.status === 'joined') rec.x.capJoin.push([day(), a[0]]); });
    // 장비 구입: 그 진열품이 어떤 단원의 그 칸(창고 최선품 포함)보다 나은가 (shopUp) / 아닌가 (shopSpare — 창고에 쌓일 뿐)
    wrap('buy', (a, self) => { const o = buyUp; const it = self.state.shop.find((x) => x.id === a[0]); buyUp = !!it && sumB(it) > gearWorst(self)[it.slot]; return o; }, (o) => { buyUp = o; });
  };

  function gearWorst(g) {
    const s = g.state, worst = {};
    ['weapon', 'armor', 'trinket'].forEach((slot) => {
      const inv = Math.max(0, ...s.inventory.filter((i) => i.slot === slot).map(sumB));
      worst[slot] = s.mercs.length ? Math.min(...s.mercs.map((m) => Math.max(sumB(m.equip[slot]), inv))) : Infinity;
    });
    return worst;
  }
  // 날마다 (봇이 움직이기 전): 살 만한 것 목록 — 봇이 실제로 사는 종류만 (시설·용병단 창설·특별 용병·빈 대원 자리·승급·장비 개선, 스카우팅 판은 숙련병 스카우트도)
  function useful(g) {
    const s = g.state, out = [];
    FAC_KEYS.forEach((k) => { if (s.facilities[k] < CTX.FACILITIES[k].max) out.push(['fac', g.facilityCost(k)]); });
    if (g.ownCompanies().length < g.maxCompanies()) out.push(['co', g.companyCost()]);
    const beds = g.bedsUsed() < g.capacity();
    const slots = g.companySize() - 1, crew = (c) => g.members(c).filter((m) => !g.isCaptain(m)).length;
    const open = g.ownCompanies().some((c) => crew(c) < slots);
    // 특별 용병·정예: 침상이 있고, 빈 자리가 있거나 예비(대장 아닌)가 봇의 상한(SIM_FAC_RESERVE, 기본 4)보다 적을 때만 — 자리 없이 예비에 쌓이는 영입은 「살 것」이 아니다
    const resv = g.reserve().filter((m) => !g.isCaptain(m)).length;
    if (beds && s.recruits.length && (open || resv < +(process.env.SIM_FAC_RESERVE || 4))) out.push(['hire', Math.min(...s.recruits.map((r) => g.hireCost(r)))]);
    // 빈 대원 자리: 끈 판은 신병 값, 스카우팅 판은 가장 싼 지원자 호가 (직업 단추가 막혀 unitHireCost 로는 살 수 없다 — 목록이 비면 살 것 아님)
    if (beds && open) {
      if (!s.scoutRule) out.push(['crew', g.unitHireCost('warrior', false)]);
      else if (s.scout && s.scout.list.length) out.push(['crew', Math.min(...s.scout.list.map((p) => g.prospectAsk(p)))]);
    }
    // 스카우팅 판: 이번 주 아직 보내지 않은 거점의 숙련병 스카우트 (P1 은 본거지 하나, §4.5 「살 것 없는 날」)
    // (P2) 거점마다 그 거점 값, 보낼 수 있는 곳만 (K1 거점 수·세력 문 멈춤 — scoutSendBlock) + 대륙 수배 (랭크 B 부터, 이번 주 안 걸었으면)
    if (s.scoutRule) {
      g.scoutSites().forEach((site) => { if (!g.scoutSendBlock(site)) out.push(['scout', g.scoutSendCost(site)]); });
      if (!g.scoutHuntBlock()) out.push(['scout', g.scoutHuntCost()]);
    }
    // (P1.5) 길드 스태프 카드: 자리가 열렸고 비었거나, 띠 위 끝이 지금 사람보다 높을 때 (값 = 보이는 계약금)
    if (s.staff) g.staffCards().forEach((c) => { const p = g.staffCurrent(c.role); if (g.staffSeatOpen(c.role) && (!p || g.staffBand(c).hi > p.g)) out.push(['staff', g.staffAsk(c)]); });
    s.mercs.forEach((m) => {
      if (g.canPromote(m)) out.push(['promo', g.promoteCost(1)]);
      if (g.canMaster(m)) out.push(['master', g.promoteCost(2)]);
    });
    // 장비: 진열품이 어떤 단원의 그 칸(창고 최선품 포함)보다 나으면
    const worst = gearWorst(g);
    s.shop.forEach((it) => { if (sumB(it) > worst[it.slot]) out.push(['gear', g.shopPrice(it)]); });
    return out;
  }
  // 봇이 쓰지 않는 소모처의 남은 그릇 (30일마다): 단련(전설 장비 +5 까지 남은 값), 지부(지금 세울 수 있는 곳), 후원(우세 작전 최소 값)
  function idleSinks(g) {
    const s = g.state, o = {};
    // 단련: 단원이 착용한 전설 장비 (refineWorn) / 창고 것까지 (refineAll)
    const left = (items) => items.reduce((a, it) => { if (it.tier !== 5 || it.loan) return a; for (let k = it.ref || 0; k < g.REFINE_MAX; k++) a += Math.round(g.refineCost({ ...it, ref: k })); return a; }, 0);
    const worn = s.mercs.flatMap((m) => Object.values(m.equip || {}).filter(Boolean));
    o.refineWorn = left(worn); o.refineAll = o.refineWorn + left(s.inventory);
    let br = 0, brN = 0;
    Object.keys(s.provinces || {}).forEach((p) => { try { if (g.canBranch(p)) { br += g.branchCost(p); brN++; } } catch (e) {} });
    o.branchLeft = br; o.branchN = brN;
    o.invN = s.inventory.length;
    if (resolve === 'battle' && g.sponsorOptions) {
      try { const fees = g.sponsorOptions().map((r) => r.bands[3] && r.bands[3].fee).filter(Boolean); o.sponsorN = fees.length; o.sponsorMin = fees.length ? Math.min(...fees) : null; } catch (e) { o.sponsorErr = String(e); }
    }
    return o;
  }

  return {
    rec,
    onStart(g, ctx) { G = g; CTX = ctx; rec.rule = g.state.paceRule; rec.x.unitRule = g.state.unitRule || 0; if (PROBE) { install(g); hooks(g); } rec.g0 = g.state.gold; },
    onDay(g) {
      const s = g.state; if (!s || s.day < 1) return;
      rec.daily.push(Math.round(s.gold));
      if (!PROBE) return;
      probing = true;
      try {
        FAC_KEYS.forEach((k) => { if (!(k in rec.sat.fac) && s.facilities[k] >= CTX.FACILITIES[k].max) rec.sat.fac[k] = s.day; });
        if (!rec.sat.facAll && FAC_KEYS.every((k) => s.facilities[k] >= CTX.FACILITIES[k].max)) rec.sat.facAll = s.day;
        if (!rec.sat.coMax && s.facilities.barracks >= CTX.FACILITIES.barracks.max && g.ownCompanies().length >= g.maxCompanies()) rec.sat.coMax = s.day;
        const u = useful(g), pay = g.weeklyWageTotal() + g.weeklyUpkeepTotal();
        const min = u.length ? Math.min(...u.map((x) => x[1])) : null;
        const kinds = [...new Set(u.map((x) => x[0]))];
        // 날마다: [day, gold, 주 지출, 가장 싼 살 것 값 | null, 살 것 전부의 값, 살 것 종류 문자열]
        rec.days.push([s.day, Math.round(s.gold), Math.round(pay), min, u.reduce((a, x) => a + x[1], 0), kinds.join(',')]);
        // 대장 상태가 처음 바뀐 날 (상태별)
        Object.entries(s.captains || {}).forEach(([k, cs]) => { const o = (rec.x.capSt[k] = rec.x.capSt[k] || {}); if (!(cs.status in o)) o[cs.status] = s.day; });
        // 채우기: 직속 용병단 k곳 이상 (coK) · 대장 + 부관 + 대원 칸이 다 찬(members >= companySize) 직속 용병단 k곳 이상 (fullK) 처음 닿은 날
        const own = g.ownCompanies(), size = g.companySize();
        const full = own.filter((c) => g.captainOf(c) && g.members(c).length >= size).length;
        for (let k = 1; k <= own.length; k++) if (!(k in rec.x.coK)) rec.x.coK[k] = s.day;
        for (let k = 1; k <= full; k++) if (!(k in rec.x.fullK)) rec.x.fullK[k] = s.day;
        if (SNAP.includes(s.day)) {
          const crewM = s.mercs.filter((m) => !g.isCaptain(m));
          rec.x.snap[s.day] = { g: Math.round(s.gold), nco: own.length, full, maxCo: g.maxCompanies(), size, beds: g.bedsUsed(), cap: g.capacity(), nm: s.mercs.length,
            crewLv: crewM.length ? +(crewM.reduce((a, m) => a + m.level, 0) / crewM.length).toFixed(1) : 0, rank: g.rank().name, rep: Math.round(s.rep), ext: g.extCompanies().length,
            wage: Math.round(g.weeklyWageTotal()), upkeep: Math.round(g.weeklyUpkeepTotal()),
            // 직속 용병단마다 단원 평균 레벨 (대장 포함) — 가장 약한 단 (길드 시험 「모든 단 평균」 쪽)
            coLvMin: own.length ? Math.min(...own.map((c) => { const ms = g.members(c); return ms.length ? ms.reduce((a, m) => a + m.level, 0) / ms.length : 0; })).toFixed(1) * 1 : 0 };
        }
        if (s.day % 30 === 0) rec.samples.push({ d: s.day, g: Math.round(s.gold), pay: Math.round(pay), nm: s.mercs.length, nco: g.ownCompanies().length, fac: FAC_KEYS.map((k) => s.facilities[k]).join(''), ...idleSinks(g) });
      } finally { probing = false; }
    },
    // bot.run 결과 res 를 받아 끝 칸을 채운다
    finish(res) {
      const s = G.state;
      rec.end = s.ending ? [s.ending.key, s.ending.day] : s.over ? [s.over, s.day] : ['none', s.day];
      rec.gEnd = Math.round(s.gold);
      rec.x.starter = Object.entries(s.captains || {}).filter(([k, cs]) => cs.status === 'joined').map(([k]) => k).filter((k) => !rec.x.capJoin.some((j) => j[1] === k));
      rec.x.capFinal = Object.fromEntries(Object.entries(s.captains || {}).map(([k, cs]) => [k, cs.status]));
      rec.x.rankAt = res.rankAt; rec.x.fallen = res.fallen; rec.x.completed = res.completed; rec.x.failed = res.failed; rec.x.calDefDay = res.calDefDay;
      rec.x.sealReady = s.sealReady ? [s.sealReady.day, s.sealReady.by] : null;
      if (res.battle) { const b = res.battle; rec.x.bt = { tiers: b.tiers, deathsSpecial: b.deathsSpecial, deathsOther: b.deathsOther, injured: b.injured, taken: b.taken, offered: b.offered }; }
      rec.x.heroesHired = Object.entries(s.heroes || {}).filter(([k, h]) => h.hired).map(([k]) => k);
      if (PROBE) {
        rec.sumErr = Math.round(s.gold - rec.g0 - Object.values(rec.tot).reduce((a, b) => a + b, 0));
        for (const k in rec.tot) rec.tot[k] = Math.round(rec.tot[k]);
        rec.win = rec.win.map((w) => Object.fromEntries(Object.entries(w).map(([k, v]) => [k, Math.round(v)])));
      }
      return rec;
    },
  };
}
module.exports = { makeProbe, SITES };

if (require.main === module) {
  const [sel = '1-4', days = 400, resolve = 'battle'] = process.argv.slice(2);
  const seeds = sel.includes('-') ? (([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i))(sel.split('-').map(Number)) : sel.split(',').map(Number);
  for (const seed of seeds) {
    const P = makeProbe(seed, resolve);
    const res = bot.run(seed, +days, 'all', { resolve, onStart: P.onStart, onDay: P.onDay });
    console.log(JSON.stringify(P.finish(res)));
  }
}
