#!/usr/bin/env node
// 세계 2 엔딩 시험 장치 (M5, migration.md §5 Conquest and total war · §7.6): 봇(tools/sim/bot.js run)을 돌리며 세계를 억지로 손봐
// 엔딩과 M4 뒷정리 규칙이 끝까지 닿는지 본다. 기본 봇으로는 잘 오지 않는 갈래(제패·전면전·해방·패권의 시대)를 여기서 확인한다.
//   node tools/sim/endings.js [runs=8] [days=365] [scenario …]
//   시나리오: conquest-ally, conquest-neutral, totalwar, totalwar-other, totalwar-calamity, darkness, deferred-break, church-rebels, clans-gate (기본: 전부)
// 판마다 결과 한 줄과 시나리오별 요약, 검사(assert) 실패 수를 적는다 (실패가 있으면 종료 코드 1). 세계 1 은 건드리지 않는다.
'use strict';
const vm = require('vm');
const { run } = require('./bot.js');

const argv = process.argv.slice(2);
const RUNS = +argv[0] || 8, DAYS = +argv[1] || 365;
const ALL = ['conquest-ally', 'conquest-neutral', 'totalwar', 'totalwar-other', 'totalwar-calamity', 'darkness', 'deferred-break', 'church-rebels', 'clans-gate'];
const PICK = argv.slice(2).filter((x) => ALL.includes(x));
const SCEN = PICK.length ? PICK : ALL;

let fails = 0;
const check = (ok, msg, ctx) => { if (!ok) { fails++; console.log(`  FAIL ${msg}${ctx ? ` (${ctx})` : ''}`); } return ok; };
const V = (ctx, expr) => vm.runInContext(expr, ctx);

// 가장 큰 세력 (but: 빼고 고를 세력)
function largest(G, but) { let top = null, n = 0; G.aliveFactions().forEach((f) => { const k = G.provincesOf(f).length; if (f !== but && k > n) { n = k; top = f; } }); return top; }
// f 가 영지 n 곳을 쥘 때까지 맞닿은 영지를 넘긴다 (수도·재앙·반군 땅은 빼고, 빼앗기는 세력은 시작 영지의 절반 넘게 남긴다 — 몰리지 않게)
function forceProvinces(G, ctx, f, n) {
  const CAP = V(ctx, 'CAPITALS'), ADJ = V(ctx, 'ADJACENCY'), FAC = V(ctx, 'FACTIONS');
  const caps = new Set(Object.values(CAP));
  for (const keep of [0.5, 0.3, 0]) {
    let guard = 0;
    while (G.provincesOf(f).length < n && guard++ < 200) {
      const mine = new Set(G.provincesOf(f));
      const cand = [];
      mine.forEach((p) => ADJ[p].forEach((q) => {
        const o = G.owner(q);
        if (mine.has(q) || caps.has(q) || G.isCalamity(o) || FAC[o].rebel || cand.includes(q)) return;
        if (!FAC[o].neutral && G.provincesOf(o).length - 1 <= G.startProvinces(o) * keep) return;
        cand.push(q);
      }));
      if (!cand.length) break;
      cand.sort();
      const q = cand[0];
      G.setOwner(q, f);
      G.state.provinces[q].control = 60;
    }
  }
  return G.provincesOf(f).length;
}
const setStanding = (G, f, v) => { G.state.factions[f].standing = v; };
const textsOf = (G) => G.state.pendingReports.map((r) => [r.text, ...(r.lines || []).map((l) => l[1]), r.foot].filter(Boolean).join(' ')).join(' | ');

// 시나리오: { policy, onDay(G, ctx, st), after(G, ctx, st, r) → 검사 }. st 는 판마다의 기록
const S = {
  // 160일 뒤 재앙이 없는 첫날: 가장 큰 세력을 45곳으로, 평판 60 → 제패 엔딩 (ally)
  'conquest-ally': {
    onDay(G, ctx, st) {
      const s = G.state;
      if (st.done || s.day < 160 || s.calamity) return;
      st.done = true; st.f = largest(G);
      setStanding(G, st.f, 60);
      st.n = forceProvinces(G, ctx, st.f, 45);
    },
    after(G, ctx, st) {
      const e = G.state.ending;
      if (!check(st.done, 'forced')) return;
      check(e && e.key === 'conquest' && e.f === st.f && e.tier === 'ally', 'conquest ending, ally tier', JSON.stringify(e));
      return e ? `${e.key} ${e.f} ${e.tier} @${e.day}` : 'none';
    },
  },
  'conquest-neutral': {
    onDay(G, ctx, st) {
      const s = G.state;
      if (st.done || s.day < 160 || s.calamity) return;
      st.done = true; st.f = largest(G);
      setStanding(G, st.f, 0);
      st.n = forceProvinces(G, ctx, st.f, 45);
    },
    after(G, ctx, st) {
      const e = G.state.ending;
      check(e && e.key === 'conquest' && e.f === st.f && e.tier === 'neutral', 'conquest ending, neutral tier', JSON.stringify(e));
      return e ? `${e.key} ${e.f} ${e.tier} @${e.day}` : 'none';
    },
  },
  // 적대(평판 -90: 같은 날 의뢰 보상으로 -30 위로 오르지 않게)로 45곳 → 전면전. 그 뒤는 봇이 그대로 논다: 해방 / 패권의 시대 / 365일까지 진행 중
  totalwar: {
    onDay(G, ctx, st) {
      const s = G.state;
      if (!st.done && s.day >= 160 && !s.calamity) {
        st.done = true; st.f = largest(G, st.but);
        setStanding(G, st.f, -90);
        st.home0 = V(ctx, 'homeProvince()');
        st.n = forceProvinces(G, ctx, st.f, 45);
      }
      if (s.totalWar && !st.started) { st.started = s.day; st.exile = s.totalWar.exile; st.homeHops = V(ctx, `HOPS[homeProvince()]`); }
    },
    after(G, ctx, st) {
      const s = G.state, tw = (s.totalWars || [])[0];
      if (!check(tw && tw.f === st.f && tw.day === st.started, 'total war started against the forced faction', JSON.stringify(tw))) return 'no total war';
      check(!s.ending || ['liberation', 'hegemony'].includes(s.ending.key), 'total war ends only in liberation/hegemony', s.ending && s.ending.key);
      if (st.home0 && G.owner(st.home0) === st.f && tw.day === st.started) check(!!tw.exile, 'exile when the guild home lay in its land');
      if (tw.exile) check(st.homeHops === 0 && V(ctx, 'homeProvince()') === tw.exile.to && G.state.home === tw.exile.to, 'exile moved WORLD home (HOPS 0 at the new home)');
      check(!G.willHire(st.f) || !!tw.end, 'hegemon refuses to hire during total war');
      return `${tw.f} start@${tw.day} ${tw.exile ? `exile ${tw.exile.from}->${tw.exile.to} ` : ''}end=${tw.end || 'running'}${tw.endDay ? `@${tw.endDay}` : ''} ending=${s.ending ? s.ending.key : '-'} n=${G.provincesOf(tw.f).length}`;
    },
  },
  // 왕국이 아닌 가장 큰 세력과의 전면전: 길드 본거지(왕도)가 그 땅이 아니라 망명 없이
  'totalwar-other': {
    onDay(G, ctx, st) { st.but = 'crown'; S.totalwar.onDay(G, ctx, st); },
    after(G, ctx, st, r) { const line = S.totalwar.after(G, ctx, st, r); check(!(G.state.totalWars || [])[0] || !G.state.totalWars[0].exile, 'no exile when the guild home is outside its land'); return line; },
  },
  // 전면전 열흘 뒤 큰 봉인 수호 세력 하나를 억지로 몰아 재앙을 깨운다 → 전면전 멈춤 → 재앙이 사라지면 다시 붙거나 연합 해산
  'totalwar-calamity': {
    onDay(G, ctx, st) {
      S.totalwar.onDay(G, ctx, st);
      const s = G.state;
      if (st.started && !st.raised && s.day >= st.started + 10 && !s.calamity && s.totalWar && !s.totalWar.end) {
        // 큰 재앙은 게임당 하나라 (이미 토벌된 재앙이 있으면 몰려도 금만 간다) 아직 깨어난 적 없는 봉인의 재앙을 바로 깨운다
        const seal = V(ctx, 'WORLD.seals').find((x) => x.grade === 'great' && !x.keepers.includes(st.f) && !((s.seals || {})[x.key] && s.seals[x.key].result === 'rise'));
        if (seal) {
          st.raised = s.day;
          (s.seals = s.seals || {})[seal.key] = { day: s.day, by: seal.keepers[0], result: 'rise' };
          G.riseCalamity(seal.holds, Math.random, { seal, by: seal.keepers[0] });
          st.cal = s.calamity; st.pausedOk = !!(s.totalWar.paused) && !s.wars.some((w) => w.total);
        }
      }
    },
    after(G, ctx, st) {
      const s = G.state, tw = (s.totalWars || [])[0];
      if (!tw) { check(false, 'total war started'); return 'none'; }
      if (st.raised) check(st.pausedOk, 'calamity pauses the total war (no total wars left)');
      const cl = (s.calamityLog || []).find((c) => c.key === st.cal);
      if (cl && cl.end && cl.endDay < s.day) check(!tw.paused, 'total war resumed or ceased once the calamity was gone', JSON.stringify(tw));
      return `${tw.f} start@${tw.day} raised=${st.cal || '-'}@${st.raised || '-'} calEnd=${cl && cl.end ? cl.endDay : '-'} tw.end=${tw.end || 'running'} ending=${s.ending ? s.ending.key : '-'}`;
    },
  },
  // 재앙을 치는 의뢰를 하나도 받지 않는다 → 어둠 (재앙이 영지 45곳)
  darkness: {
    policy: 'ignorecal',
    after(G) { const e = G.state.ending; return e ? `${e.key} ${e.cal || ''} @${e.day}` : 'none'; },
  },
  // 왕국 반란 → 다른 재앙(망자 군단) → 반군이 왕국을 무너뜨림 ('won', 맹약은 공명) → 재앙 토벌 → 이튿날 미룬 봉인 깨짐 (고룡)
  'deferred-break': {
    policy: 'ignorecal',
    onDay(G, ctx, st) {
      const s = G.state;
      if (st.step === undefined && s.day >= 60 && !s.calamity && !s.calamityDefeated && !G.isDestroyed('crown') && !G.isDestroyed('north')) {
        const rb = G.triggerRebellion('crown', 'world');
        if (!rb) return;
        st.step = 1; st.cult = rb.cult;
        G.breakSeal(G.sealByKey('frosttomb'), 'north');
        st.cal1 = s.calamity;
        G.provincesOf('crown').slice().forEach((p) => { if (!G.isDestroyed('crown')) G.transferProvince(p, rb.cult); });
        st.destroyed = G.isDestroyed('crown');
      } else if (st.step === 1 && s.rebellions.crown.end === 'won' && s.seals.dragonpact) {
        st.step = 2; st.mid = s.seals.dragonpact.result;
        G.defeatCalamity();
      } else if (st.step === 2 && s.day > 0) {
        st.step = 3; st.after = { calamity: s.calamity, seal: { ...s.seals.dragonpact } };
      }
    },
    after(G, ctx, st) {
      if (!check(st.step >= 3, 'deferred-break sequence ran', `step ${st.step}`)) return `step ${st.step}`;
      check(st.cal1 === 'dead' && st.destroyed, 'second calamity up and crown destroyed by rebels');
      check(st.mid === 'resonance', 'crown cornered during another calamity: resonance first', st.mid);
      check(st.after.calamity === 'beasts' && st.after.seal.result === 'rise' && st.after.seal.rebel, 'deferred break after rebellion won: beasts rise', JSON.stringify(st.after));
      return `${st.cal1} -> crown destroyed (won) -> ${st.mid} -> ${st.after.calamity} (${st.after.seal.result}${st.after.seal.rebel ? ', rebel' : ''})`;
    },
  },
  // 교단 반란에 반군이 대성당을 쥐면 영지 수와 상관없이 몰림 → 성광의 봉인이 깨져 마왕군 (반군 합류)
  'church-rebels': {
    onDay(G, ctx, st) {
      const s = G.state;
      if (st.step === undefined && s.day >= 60 && !s.calamity && !s.calamityDefeated && !G.isDestroyed('church')) {
        const rb = G.triggerRebellion('church', 'world');
        if (!rb) return;
        st.step = 1; st.n0 = G.provincesOf('church').length;
        G.transferProvince(V(ctx, 'CAPITALS').church, rb.cult);
        st.nAfter = G.provincesOf('church').length;
      } else if (st.step === 1) {
        st.step = 2;
        st.c = { ...(s.cornered.church || {}) };
        st.cal = s.calamity; st.rb = s.rebellions.church.end;
      }
    },
    after(G, ctx, st) {
      if (!check(st.step === 2, 'church rebellion forced')) return 'not forced';
      check(st.c.done && st.c.how === 'rebels', 'church cornered because rebels hold its capital', JSON.stringify(st.c));
      check(st.nAfter > G.startProvinces('church') * 0.5, 'church still held more than half of its start provinces');
      check(st.cal === 'demons' && st.rb === 'joined', 'holy light seal broke, rebels joined the demons', `${st.cal} ${st.rb}`);
      return `church ${st.nAfter}/${G.startProvinces('church')} provinces, cornered ${st.c.how} -> ${st.cal}, rebellion ${st.rb}`;
    },
  },
  // 부족 연합 쪽 (산의 문) 소식에 맹약이 나오지 않는다: 대두 / 공명 / 균열
  'clans-gate': {
    policy: 'ignorecal',
    onDay(G, ctx, st) {
      const s = G.state;
      const dp = G.sealByKey('dragonpact');
      if (st.step === undefined && s.day >= 30) {
        st.step = 1;
        s.pendingReports = [];
        if (st.variant === 'rise') { G.breakSeal(dp, 'clans'); st.cal = s.calamity; }
        else {
          G.breakSeal(G.sealByKey('frosttomb'), 'north');
          s.pendingReports = [];
          if (st.variant === 'crack') G.defeatCalamity();
          s.pendingReports = [];
          G.breakSeal(dp, 'clans');
          st.cal = s.calamity;
          st.result = (s.seals.dragonpact || {}).result;
        }
        st.text = textsOf(G);
      }
    },
    after(G, ctx, st) {
      check(!/맹약/.test(st.text), `no 맹약 in clans-side news (${st.variant})`, st.text.slice(0, 200));
      check(/산의 문|용의 등뼈/.test(st.text), `clans-side news uses 산의 문 wording (${st.variant})`, st.text.slice(0, 200));
      if (st.variant === 'rise') check(st.cal === 'beasts', 'beasts rose from the clans side');
      if (st.variant === 'resonance') check(st.result === 'resonance', 'resonance recorded');
      if (st.variant === 'crack') check(st.result === 'cracked', 'crack recorded');
      return `${st.variant}: ${st.text.slice(0, 90)}…`;
    },
  },
};

function endingTextOk(G) {
  (G.state.endings || []).forEach((e) => {
    const v = G.endingView(e);
    const all = [v.title, v.banner, ...v.lines, v.foot].join(' ');
    check(v.lines.length >= 1 && !/[{}]/.test(all) && !/undefined|null/.test(all), `ending text filled (${e.key})`, all.slice(0, 160));
  });
}

const summary = {};
SCEN.forEach((name) => {
  const sc = S[name];
  console.log(`== ${name}`);
  const out = summary[name] = {};
  for (let i = 0; i < RUNS; i++) {
    const st = name === 'clans-gate' ? { variant: ['rise', 'resonance', 'crack'][i % 3] } : {};
    let G0 = null, ctx0 = null;
    const r = run(1000 + i, DAYS, 'all', { world: 2, policy: sc.policy,
      onStart(G, ctx) { G0 = G; ctx0 = ctx; },
      onDay(G, ctx) { if (sc.onDay) sc.onDay(G, ctx, st); } });
    const line = sc.after ? sc.after(G0, ctx0, st, r) : '';
    endingTextOk(G0);
    const key = r.w2.ending ? r.w2.ending.key : 'running';
    out[key] = (out[key] || 0) + 1;
    console.log(`  seed ${1000 + i}: day ${r.day} ${line}`);
  }
  console.log(`  endings: ${JSON.stringify(out)}`);
});
console.log(`\n${fails ? `${fails} check(s) failed` : 'all checks passed'}`);
process.exit(fails ? 1 : 0);
