#!/usr/bin/env node
// 세계 2 엔딩 시험 장치 (M5, migration.md §5 Conquest and total war · §7.6): 봇(tools/sim/bot.js run)을 돌리며 세계를 억지로 손봐
// 엔딩과 M4 뒷정리 규칙이 끝까지 닿는지 본다. 기본 봇으로는 잘 오지 않는 갈래(제패·전면전·해방·패권의 시대)를 여기서 확인한다.
//   node tools/sim/endings.js [runs=8] [days=365] [scenario …]
//   시나리오: conquest-ally, conquest-neutral, totalwar, totalwar-other, totalwar-calamity, darkness, deferred-break, church-rebels, clans-gate, salvation,
//             tiebreak, tiebreak-conquest (기본: 전부)
// 판마다 결과 한 줄과 시나리오별 요약, 검사(assert) 실패 수를 적는다 (실패가 있으면 종료 코드 1). 세계 1 은 건드리지 않는다.
'use strict';
const vm = require('vm');
const { run } = require('./bot.js');

const argv = process.argv.slice(2);
const RUNS = +argv[0] || 8, DAYS = +argv[1] || 365;
const ALL = ['conquest-ally', 'conquest-neutral', 'totalwar', 'totalwar-other', 'totalwar-calamity', 'darkness', 'deferred-break', 'church-rebels', 'clans-gate', 'salvation', 'tiebreak', 'tiebreak-conquest'];
const PICK = argv.slice(2).filter((x) => ALL.includes(x));
const SCEN = PICK.length ? PICK : ALL;

let fails = 0;
const check = (ok, msg, ctx) => { if (!ok) { fails++; console.log(`  FAIL ${msg}${ctx ? ` (${ctx})` : ''}`); } return ok; };
const V = (ctx, expr) => vm.runInContext(expr, ctx);
// 억지로 손보는 날: 구원에서 게임이 끝나므로 (주인 결정 2026-12-02) 보통 판의 첫 재앙(봇 중앙값 123일) 전에 손본다 (예전 160일)
const FORCE_DAY = 70;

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
// Q41: 전면전의 상대는 평판을 억지로 올려도 대여를 다시 내주지 않는다 (멈춘 동안도). 평판은 되돌려 둔다
function loanLeak(G, f) {
  const s = G.state, v = s.factions[f].standing;
  s.factions[f].standing = 100;
  G.checkFactionRewards();
  s.factions[f].standing = v;
  return s.inventory.some((it) => it.loan === f) || s.mercs.some((m) => Object.values(m.equip).some((it) => it && it.loan === f)) || Object.keys(s.loans || {}).some((k) => k.startsWith(`${f}:`));
}
const textsOf = (G) => G.state.pendingReports.map((r) => [r.text, ...(r.lines || []).map((l) => l[1]), r.foot].filter(Boolean).join(' ')).join(' | ');

// 시나리오: { policy, onDay(G, ctx, st), after(G, ctx, st, r) → 검사 }. st 는 판마다의 기록
const S = {
  // FORCE_DAY 뒤 재앙이 없는 첫날: 가장 큰 세력을 45곳으로, 평판 60 → 제패 엔딩 (ally)
  'conquest-ally': {
    onDay(G, ctx, st) {
      const s = G.state;
      if (st.done || s.day < FORCE_DAY || s.calamity) return;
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
      if (st.done || s.day < FORCE_DAY || s.calamity) return;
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
      if (!st.done && s.day >= FORCE_DAY && !s.calamity) {
        st.done = true; st.f = largest(G, st.but);
        setStanding(G, st.f, -90);
        st.home0 = V(ctx, 'homeProvince()');
        st.n = forceProvinces(G, ctx, st.f, 45);
      }
      if (s.totalWar && !st.started) { st.started = s.day; st.exile = s.totalWar.exile; st.homeHops = V(ctx, `HOPS[homeProvince()]`); st.leak = loanLeak(G, s.totalWar.f); }
    },
    after(G, ctx, st) {
      const s = G.state, tw = (s.totalWars || [])[0];
      if (!check(tw && tw.f === st.f && tw.day === st.started, 'total war started against the forced faction', JSON.stringify(tw))) return 'no total war';
      // 전면전이 재앙에 멈춘 동안 그 재앙을 토벌하면 구원으로 끝난다 (주인 결정 2026-12-02 「끝내기」), 재앙이 이기면 어둠
      check(!s.ending || ['liberation', 'hegemony'].includes(s.ending.key) || (['salvation', 'darkness'].includes(s.ending.key) && tw.paused),
        'total war ends only in liberation/hegemony (or salvation/darkness while paused by a calamity)', s.ending && s.ending.key);
      if (st.home0 && G.owner(st.home0) === st.f && tw.day === st.started) check(!!tw.exile, 'exile when the guild home lay in its land');
      if (tw.exile) check(st.homeHops === 0 && V(ctx, 'homeProvince()') === tw.exile.to && G.state.home === tw.exile.to, 'exile moved WORLD home (HOPS 0 at the new home)');
      check(!G.willHire(st.f) || !!tw.end, 'hegemon refuses to hire during total war');
      check(st.leak === false, 'no loans (re)issued by the total-war foe even at standing 100 (Q41)', String(st.leak));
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
          st.leakPaused = loanLeak(G, st.f);
        }
      }
    },
    after(G, ctx, st) {
      const s = G.state, tw = (s.totalWars || [])[0];
      if (!tw) { check(false, 'total war started'); return 'none'; }
      if (st.raised) check(st.pausedOk, 'calamity pauses the total war (no total wars left)');
      if (st.raised) check(st.leakPaused === false, 'no loans from the total-war foe while the war is paused by a calamity (Q41)', String(st.leakPaused));
      const cl = (s.calamityLog || []).find((c) => c.key === st.cal);
      // 재앙 토벌은 보통 구원 엔딩으로 게임을 끝내므로 (2026-12-02) 다시 붙거나 흩어지는 것은 게임이 이어진 판에서만 본다
      if (cl && cl.end && cl.endDay < s.day && !s.calamity && !s.over) check(!tw.paused, 'total war resumed or ceased once the calamity was gone', JSON.stringify(tw));
      if (s.ending && s.ending.key === 'salvation') check(G.standingTier(tw.f) === 'hostile', 'salvation during a paused total war keeps the foe hostile in the branch tier');
      return `${tw.f} start@${tw.day} raised=${st.cal || '-'}@${st.raised || '-'} calEnd=${cl && cl.end ? cl.endDay : '-'} tw.end=${tw.end || 'running'} ending=${s.ending ? s.ending.key : '-'}`;
    },
  },
  // 재앙을 치는 의뢰를 하나도 받지 않는다 → 어둠 (재앙이 영지 45곳)
  darkness: {
    policy: 'ignorecal',
    after(G) { const e = G.state.ending; return e ? `${e.key} ${e.cal || ''} @${e.day}` : 'none'; },
  },
  // 왕국 반란 → 다른 재앙(망자 군단) → 반군이 왕국을 무너뜨림 ('won', 맹약은 공명) → 재앙 토벌 → 같은 순간 미룬 봉인 깨짐 (마물 군단)
  // 주인 결정 2026-12-02 「끝내기」: 미룬 봉인 깨짐이 걸린 날의 토벌은 구원 엔딩이 아니다 — 토벌 소식 → 대두 순서로 쌓이고 게임은 이어진다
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
        st.pending = G.deferredSealBreaks().map((x) => x.seal.key).join(',');
        s.pendingReports = [];
        G.defeatCalamity();
        // 같은 순간: 엔딩 없음, 새 재앙, 보고 순서 (저장 왕복 뒤에도 같다 — pendingReports 는 저장되는 평범한 배열)
        const q = JSON.parse(JSON.stringify(s.pendingReports));
        st.now = { over: s.over, salv: (s.endings || []).filter((e) => e.key === 'salvation').length, calamity: s.calamity,
          order: q.map((r) => r.special === 'ending' ? 'ending' : r.title.endsWith('토벌') ? 'slain' : r.title.endsWith('대두') ? 'rise' : r.title === '불길한 징조' ? 'omen' : null).filter(Boolean).join('>') };
      } else if (st.step === 2 && s.day > 0) {
        st.step = 3; st.after = { calamity: s.calamity, seal: { ...s.seals.dragonpact } };
      }
    },
    after(G, ctx, st) {
      if (!check(st.step >= 3, 'deferred-break sequence ran', `step ${st.step}`)) return `step ${st.step}`;
      check(st.cal1 === 'dead' && st.destroyed, 'second calamity up and crown destroyed by rebels');
      check(st.mid === 'resonance', 'crown cornered during another calamity: resonance first', st.mid);
      check(st.after.calamity === 'beasts' && st.after.seal.result === 'rise' && st.after.seal.rebel, 'deferred break after rebellion won: beasts rise', JSON.stringify(st.after));
      check(st.pending === 'dragonpact', 'deferred break pending before the slaying', st.pending);
      check(!st.now.over && st.now.salv === 0 && st.now.calamity === 'beasts', 'slaying with a deferred break pending: no salvation ending, the next calamity rises at once', JSON.stringify(st.now));
      check(/^slain>(omen>)?rise$/.test(st.now.order), 'report order: slain news, (first omen), rise — no ending', st.now.order);
      const e = G.state.ending;
      if (e) check(e.key !== 'salvation' || G.state.endings.filter((x) => x.key === 'salvation').length === 1, 'at most one salvation ending, at the last slaying');
      return `${st.cal1} -> crown destroyed (won) -> ${st.mid} -> slain [${st.now.order}] -> ${st.after.calamity} (${st.after.seal.result}${st.after.seal.rebel ? ', rebel' : ''}) ending=${e ? e.key : '-'}`;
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
  // 보통 봇 (정책 없음): 큰 재앙을 토벌하면 구원 엔딩으로 게임이 끝난다 (주인 결정 2026-12-02 「끝내기」). 미룬 봉인 깨짐이 걸린 판은 둘째 재앙 뒤에
  salvation: {
    after(G, ctx, st, r) {
      const s = G.state, e = s.ending, salv = (s.endings || []).filter((x) => x.key === 'salvation');
      if (!e) return `running (calamities ${(s.calamityLog || []).length})`;
      if (e.key === 'salvation') {
        check(s.over === 'salvation' && r.day === e.day, 'salvation ends the game on the day of the slaying', `${s.over} ${r.day} ${e.day}`);
        check(salv.length === 1, 'exactly one salvation ending', salv.length);
        check(!s.calamity && (s.calamityLog || []).every((c) => c.end === 'slain'), 'every risen calamity slain');
        check(!G.deferredSealBreaks().length, 'no deferred seal break left pending at the salvation');
        check(!G.endingView(e).cont, 'salvation screen has no 계속하기');
      }
      return `${e.key} @${e.day} calamities ${(s.calamityLog || []).map((c) => `${c.key}${c.rebel ? '*' : ''}`).join('>')}`;
    },
  },
  // 봉인의 속삭임 (M6): TB_DAY 에 큰 세력 하나(판마다 돌아가며)를 억지로 강화한다 (발동 조건의 멸망·몰림 기록은 보지 않는다 — 보통 판은 작은 세력이
  // 100일 전에 몰려 거의 발동하지 않는다). 확인: 국력 ×2, 관계 문턱 이하 이웃과 전쟁, 영웅 셋, 그 세력의 전쟁은 강화로 끝나지 않음, 영웅을 이기면 배신자
  // (평판 상한), 부족 연합 쪽 글에 맹약 없음, 그리고 결판이 365일 안에 제패 근접(45곳·전면전) 또는 큰 봉인 붕괴
  tiebreak: {
    onDay(G, ctx, st) {
      const s = G.state, TB_DAY = 100;
      if (!st.fired && !st.skip && s.day >= TB_DAY) {
        if (s.calamity || (s.calamityLog || []).length || (s.totalWar && !s.totalWar.end)) { st.skip = `calamity before day ${TB_DAY}`; return; }
        const before = G.strength(st.target);
        s.pendingReports = [];
        const tb = G.fireTiebreak(st.target);
        if (!tb) { st.skip = `${st.target} not available`; return; }
        st.fired = s.day; st.f = tb.f;
        st.ratio = G.strength(tb.f) / before;
        st.heroes = tb.heroes.length; st.lts = tb.heroes.filter((h) => h.kind === 'lt').every((h) => s.captains[h.cap].status === 'foe');
        st.text = textsOf(G);
        // 선전포고: 관계 문턱(warAt) 이하였던 이웃은 모두 전쟁
        const R = V(ctx, 'WORLD.tiebreaker.rules');
        st.warsOk = G.tbNeighbours(tb.f).every((g) => G.atWar(tb.f, g) || G.relation(tb.f, g) > R.warAt);
        st.foes = new Set(G.warsOf(tb.f));
        st.peaceBroke = [];
        return;
      }
      const tb = s.tiebreak;
      if (st.fired && tb && tb.f && !tb.end && !s.calamity) {
        // 결판 전에는 그 세력의 전쟁이 강화로 끝나지 않는다 (상대가 멸망하거나 몰려 재앙이 깨어난 날은 빼고)
        st.foes.forEach((g) => { if (!G.atWar(tb.f, g) && !G.isDestroyed(g) && G.provincesOf(g).length) st.peaceBroke.push(`${g}@${s.day}`); });
        st.foes = new Set(G.warsOf(tb.f));
        if (s.traitor && s.traitor[tb.f]) st.maxTraitorStanding = Math.max(st.maxTraitorStanding ?? -100, G.standing(tb.f));
      }
      if (st.fired && tb && tb.end && !st.endText) { st.endText = textsOf(G); }
    },
    after(G, ctx, st) {
      const s = G.state, tb = s.tiebreak;
      if (st.skip) return `skipped (${st.skip})`;
      if (!check(st.fired && tb && tb.f === st.target, 'tie-breaker fired on the forced faction', JSON.stringify(tb && { f: tb.f, skip: tb.skip }))) return 'not fired';
      const R = V(ctx, 'WORLD.tiebreaker.rules');
      check(st.ratio >= 1.9, 'strength doubled at fire', st.ratio.toFixed(2));
      check(st.warsOk, 'war declared on every neighbour at relation <= warAt');
      check(st.heroes === 1 + R.lieutenants && st.lts, 'leader + lieutenants (unrecruited captains, status foe)', `${st.heroes} ${st.lts}`);
      check(!st.peaceBroke.length, 'its wars never end in peace while unresolved', st.peaceBroke.join(' '));
      check(!/[{}]|undefined|null/.test(st.text), 'fire news filled', st.text.slice(0, 160));
      if (tb.f === 'clans') check(!/맹약/.test(`${st.text} ${st.endText || ''}`), 'clans-side tie-breaker news never names 맹약 (SPOILERS.md 4)', `${st.text} ${st.endText || ''}`.slice(0, 200));
      if (s.traitor && s.traitor[tb.f]) check(G.isDestroyed(tb.f) || (st.maxTraitorStanding ?? -100) <= R.traitorCap, 'traitor standing capped', st.maxTraitorStanding);
      const beaten = tb.heroes.filter((h) => h.status === 'beaten');
      if (beaten.length) check(s.traitor && s.traitor[tb.f], 'beating a hero marks the traitor guild');
      check(tb.heroes.every((h) => h.kind === 'lt' || h.branch !== 'recruit'), 'the leader cannot be recruited');
      check(tb.heroes.filter((h) => h.joined).every((h) => s.captains[h.cap].status === 'joined'), 'recruited lieutenant joined via the captain flow');
      // 주인 의도: 발동하면 반드시 둘 중 하나 — 제패 근접(45곳: 제패 엔딩 또는 전면전) 또는 큰 봉인 붕괴 (그 세력의 것이든, 그 세력이 몰아붙인 수호 세력의 것이든)
      // rebel·elsewhere: 그 세력과 상관없는 큰 봉인이 먼저 깨져 (반란 등) 사건이 끝남 — 결판은 났지만 그 세력이 만든 것은 아니다 (요약 줄에 그대로 적는다)
      check(['seal', 'other', 'conquest', 'totalwar', 'rebel', 'elsewhere'].includes(tb.end), 'forced outcome: conquest-near or a broken great seal by the end', `${tb.end} day ${s.day}`);
      return `${tb.f} @${tb.day} x${st.ratio.toFixed(2)} -> ${tb.end || 'unresolved'}${tb.end ? `@+${tb.endDay - tb.day}` : ''} heroes ${tb.heroes.map((h) => `${h.kind}:${h.status}${h.branch ? `/${h.branch}` : ''}${h.joined ? '+joined' : ''}`).join(' ')} ending=${s.ending ? s.ending.key : '-'}`;
    },
  },
  // 봉인의 속삭임의 제패 갈래: 100일에 가장 큰 큰 세력을 강화하고 영지 45곳으로 → 짝수 판은 영웅을 이겨 배신자(→ 전면전, tb.end totalwar),
  // 홀수 판은 영웅과 싸우지 않아 평판 60 (→ 제패 엔딩 ally, tb.end conquest)
  'tiebreak-conquest': {
    onDay(G, ctx, st) {
      const s = G.state;
      if (st.fired || st.skip || s.day < 100) return;
      if (s.calamity || (s.calamityLog || []).length) { st.skip = 'calamity before day 100'; return; }
      const f = G.aliveFactions().filter((g) => !V(ctx, 'FACTIONS')[g].minor).sort((a, b) => G.provincesOf(b).length - G.provincesOf(a).length)[0];
      const tb = G.fireTiebreak(f);
      if (!tb) { st.skip = `${f} not available`; return; }
      st.fired = s.day; st.f = f;
      if (st.traitor) {
        s.pendingReports = [];
        G.tbHeroBeaten(0, { level: 8, tbHero: 0 });
        const q = s.pendingReports.find((r) => r.special === 'tbChoice');
        st.choice = q && q.branches.join(',');
        st.reward = G.tiebreakReward(0, 'recruit') === null && !!G.tiebreakReward(0, 'kill');   // 우두머리는 영입 갈래가 없다
        st.standing = G.standing(f);
        G.changeStanding(f, 80, null, true);
        st.capped = G.standing(f);
      } else setStanding(G, f, 60);
      st.n = forceProvinces(G, ctx, f, 45);
    },
    after(G, ctx, st) {
      const s = G.state, tb = s.tiebreak, R = V(ctx, 'WORLD.tiebreaker.rules');
      if (st.skip) return `skipped (${st.skip})`;
      if (!check(tb && tb.f === st.f, 'tie-breaker fired')) return 'not fired';
      if (st.traitor) {
        check(st.choice === 'kill,ransom', 'leader choice offers kill/ransom only', st.choice);
        check(st.reward, 'leader cannot take the recruit branch; kill works');
        check(st.standing <= R.traitorStanding && st.capped <= R.traitorCap, 'traitor: standing below -60, capped at -30', `${st.standing} ${st.capped}`);
        // 같은 날 (억지로 넘긴 영지 때문에) 다른 수호 세력이 몰려 재앙이 깨어났으면 결판은 봉인 붕괴로 먼저 적힌다 — 전면전은 그래도 시작된다
        check(['totalwar', 'other', 'seal', 'rebel', 'elsewhere'].includes(tb.end) && (s.totalWars || []).some((t) => t.f === st.f && t.day === tb.endDay), 'traitor guild + 45 provinces: total war, not an ending', `${tb.end} ${s.ending && s.ending.key}`);
      } else check(tb.end === 'conquest' && s.ending && s.ending.key === 'conquest' && s.ending.f === st.f, 'not traitor + 45 provinces: conquest ending', `${tb.end} ${s.ending && s.ending.key}`);
      return `${st.f} n=${st.n} traitor=${!!st.traitor} -> tb.end=${tb.end}@${tb.endDay} ending=${s.ending ? s.ending.key : '-'} totalWar=${(s.totalWars || []).map((t) => `${t.f}:${t.end || 'running'}`).join(',') || '-'}`;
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
    const st = name === 'clans-gate' ? { variant: ['rise', 'resonance', 'crack'][i % 3] }
      : name === 'tiebreak' ? { target: ['crown', 'north', 'cities', 'church', 'elves', 'clans'][i % 6] }
      : name === 'tiebreak-conquest' ? { traitor: i % 2 === 0 } : {};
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
