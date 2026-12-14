#!/usr/bin/env node
// 엔딩 시험 장치 (대륙 에르덴 — 하나뿐인 세계) (M5, migration.md §5 Conquest and total war · §7.6): 봇(tools/sim/bot.js run)을 돌리며 세계를 억지로 손봐
// 엔딩과 M4 뒷정리 규칙이 끝까지 닿는지 본다. 기본 봇으로는 잘 오지 않는 갈래(제패·전면전·해방·패권의 시대)를 여기서 확인한다.
//   node tools/sim/endings.js [runs=8] [days=365] [scenario …]
//   시나리오: conquest-ally, conquest-neutral, totalwar, totalwar-other, totalwar-calamity, totalwar-early, totalwar-fixed, darkness, deferred-break, church-rebels, clans-gate, salvation,
//             tiebreak, tiebreak-conquest, tiebreak-rules, tiebreak-paths, tiebreak-trigger, tiebreak-reload, scourge-cap, slain-news, landmarks,
//             landmark-stale, near-board, history, hero-ch3, annihilation, annih-reload, kings-final (기본: 전부)
//   tiebreak-rules·tiebreak-paths (M6 주인 결정 2026-12-02 5·6, docs/agents/tasks/M6-whisper-owner-followup.md) 도 고정 굴림: 결판 규칙
//   (상관없는 봉인 붕괴는 결판이 아님 · 뒤의 유효 결과 · 같은 날 기록 · 용의 맹약 · 이미 돌던 반란 · 대동맹 정전 · 구원 엔딩) 과 길드의 세 갈래 (적대·편승·방관)
//   scourge-cap·slain-news 는 봇 판이 아닌 고정 굴림 재현이라 판 수와 상관없이 한 번 돈다 (docs/agents/tasks/M4-M5-erden-maintenance.md)
//   landmarks (M7) 도 고정 굴림: 명소 효과가 주인을 따라 움직이는지, 재앙이 주인 효과·원군 자리를 물려받는지
//     (GPT Q51: 잿불 요람은 story:titan:1 전에는 「산의 문」으로만, 본거지 명소는 1일 차부터 방문, 원군 글은 부대·정예 수)
//   tiebreak-trigger (주인 결정 2026-12-02 8 「넓힘」) 고정 굴림: 작은 세력의 몰림·작은 재해는 발동을 막지 않고, 큰 재앙이 발동일 전에 깨어나면 취소
//   tiebreak-reload (M6 이어하기) 고정 굴림: 옛 규칙의 skip·cancelled 를 창 안에서 한 번만 다시 열고, 큰 재앙 기록·종결·후보 없음·창 밖은 그대로.
//     옛 대륙(세계 1)·세계 칸이 없던 저장은 불러오지 않는다 (2026-12-02, js/game.js load)
//   landmark-stale (M7) 고정 굴림: 봉인이 그새 공명한 봉인 강화 의뢰는 출격 불가 (불러오기·열어 둔 창·게시판 정리), 이미 떠난 출격은 깃털 없이 까닭 한 줄
//   near-board (GPT Q52) 고정 굴림: 초반에 해 볼 만한 1~2일 의뢰가 없으면 먼 카드 한 장이 본거지 근처 ★1~2 의뢰로 바뀌는지
//     (이동 일수는 보통 의뢰의 travelDays 그대로, 해 볼 만한 전쟁 의뢰는 바꾸지 않고 분쟁 카드는 괴물 카드 뒤에)
//   history (M8 연대기) 고정 굴림: 숨은 진실이 해금 키 갈래마다 (always · story:<대장>·story:<특별 용병> · landmark) 열리고 소식 한 줄을 남기는지,
//     열리기 전에는 진실 글이 화면 자료(historyView)·일지 어디에도 없는지, 저장 왕복, 잿불 요람 지방 설명 (SPOILERS.md 4), 루치아·모르데카이 대사
//   seal-wait (후반 성장 개편 §3.3, 스위치와 상관없이 새 규칙 판으로) 고정 굴림: 승급 심사(하루 한 칸·내려가지 않음·대기 일지 한 번)와 큰 봉인 준비
//     (준비 전 몰림은 버팀 s.sealWait · 같은 날 둘째 봉인 · 저장 왕복 · 봉인의 속삭임 판정 미룸 · 준비되면 그날 깨짐 · 날짜 뒷문 · 두 번 깨지지 않음).
//     새 규칙 판에서 세계를 손보는 다른 시나리오는 「길드 준비됨」으로 시작한다 (sealFixture)
//   annih-reload (GPT D24 C 선행 FIX) 고정 굴림: 섬멸전 도중 저장·불러오기 뒤에도 현재 기록(s.annih)과 이력(s.annihs)이 한 객체라 멸망이 이력에 남는지,
//     이미 갈라진 채 저장된 판은 불러올 때 현재 기록으로 이력 칸을 잇는지 (tools/sim/measure/d24-annih-reload.cjs 를 옮김, 스위치와 상관없이 paceRule 5 판으로)
//   kings-final (최종 결전 사천왕, 시안 2026-12-05 §9) 고정 굴림: 시험판 결전 직전 저장(playtest/near_final.json)을 전투 엔진과 함께 불러와 대진·부전승·합류·토벌전 HP 최대·
//     단계별 재생 해시·저장 왕복·쓰러뜨린 간부의 다음 대진·토벌대 없음 대참사·옛 규칙 결전 재생을 본다 (저장의 규칙을 따르므로 스위치와 상관없이 같은 길)
//   scout (스카우팅 영입 P1, docs/plans/2026-12-07_scouting_recruit.md §4.8·§4.10) 고정 굴림: 스위치와 상관없이 SCOUT_KNOBS on 묶음(개성화 v2 + rule 8)으로 봇 판
//     (base·fill 120일)을 돌려 같은 주 scoutWeekly 를 다시 해도 같은 지원자, 저장 왕복, 영입한 대원 gv·특성·승급 갈래·이름 = 지원자, 지원자 만들기·뒷조사·
//     수소문·스카우트·영입·카드 펼침이 Math.random 을 부르지 않음(호출 수 감시), 같은 시드 두 번 같은 결과, 끈 판(시험판 조합)에는 s.scout·JSON scout 가 없음.
//     (P1.5 길드 스태프) base 봇 판에 s.staff·JSON scout.staff, 스태프 카드·뒷조사·고용·정산 함수도 Math.random 없음, 고용 수 = JSON hires, 봇 상한·효과 있는 역할·열린 자리만,
//     저장 왕복에 s.staff 그대로, 스태프만 끈 짝 (c0, {"on":true,"staff":{"on":false}}) 은 스카우팅 판이지만 s.staff·scout.staff 가 없음
//     (P2) rich 봇 판 (200일): 지부·지부 거점 스카우트·대륙 수배가 실제로 일어나고, 그동안 P2 함수(대륙 수배·경쟁·영웅/소문 대장 굴림·영웅 찾음·대장 영입 이벤트·관리인)도
//     Math.random 을 부르지 않음, 스태프 상한 7, 게시판·출격에 capStory 영입 의뢰가 한 번도 없음, 같은 시드 두 번 같은 결과, 저장 왕복에 s.scout(지부 거점·소문·대기)·s.branches 그대로,
//     전속상인 명인이 있어도 shopMaxTier(의뢰 전리품 등급)는 그대로이고 상점 shopTierShown 만 +1 (보상 인상 금지), fillr 봇은 스카우트·교체 없이 채우기
//   captain-rumor (CR: 대장 영입 소문 → 지부, docs/plans/2026-12-09_captain_rumor_branch.md) 고정 굴림: 기본 봇 200일 두 판(기본판·스카우팅판) — 합류한 시기 대장은 모두
//     조건 채움(ready) < 소문(rumor) < 연락(met) 순, 연락한 날 그 영지(또는 막힌 영지의 같은 지역)에 지부·본거지, 소문은 하루 하나, 소문 굴림·찾음·연락이
//     Math.random 을 부르지 않음, 소문 전 대장 이름이 일지에 없음(부장으로 나간 대장 빼고), 같은 시드 두 번 같은 결과
//   totalwar·totalwar-other·totalwar-calamity 는 전면전 공략 보장 (주인 결정 2026-12-10 「공략 보장」, js/contract.js twCapitalCheck)도 본다: 선포 뒤 TW_CAP.first 일 안에
//     그 수도의 길드 공략전 카드, 전면전이 살아 있고 재앙으로 멈추지 않은 동안 카드·출격이 비는 날이 TW_CAP.cooldown 일을 넘지 않음, 멈춘 동안은 보장 카드 없음,
//     해방의 첫 문장 (연합 세력이 쥐면 「반패권 연합의 손에」, 반군·재앙이면 중립 문장)
//   totalwar-early (주인 결정 2026-12-10 「바로 해방」): 가장 큰 세력의 수도를 먼저 넘기고(짝수 판은 길드 공략전 승리, 홀수 판은 길드 없이) 적대·46곳으로 →
//     전면전 알림 없이 그날 바로 해방, 길드가 넘겼으면 그 날과 주체를 해방 글이 말한다
//   totalwar-fixed 고정 굴림: 보장 카드의 게시·출격·실패 뒤 쿨다운·기한 만료(세력 결판 없음)·재앙 멈춤·옛 저장, 반군·연합의 함락 글, 길드 기록 무효, 옛 해방 기록
//   제패·전면전·deferred-break·church-rebels 시나리오는 손보는 날(70일·60일) 전에 깨어난 재앙이 게임 끝까지 살아 있으면 손볼 날이 없어 「skipped」로 적는다
//   (판의 3/4 이상은 손봐야 통과)
// 판마다 결과 한 줄과 시나리오별 요약, 검사(assert) 실패 수를 적는다 (실패가 있으면 종료 코드 1).
// 옛 대륙(세계 1)은 2026-12-02 에 없앴다: 세계 1 만 보던 하위 검사(속삭임 기록·가까운 의뢰·토벌 문구·명소 없음)도 함께 뺐다.
'use strict';
const vm = require('vm');
const { run, makeScript, mulberry } = require('./bot.js');

const argv = process.argv.slice(2);
const RUNS = +argv[0] || 8, DAYS = +argv[1] || 365;
const ALL = ['conquest-ally', 'conquest-neutral', 'totalwar', 'totalwar-other', 'totalwar-calamity', 'totalwar-early', 'totalwar-fixed', 'darkness', 'deferred-break', 'church-rebels', 'clans-gate', 'salvation', 'tiebreak', 'tiebreak-conquest', 'tiebreak-rules', 'tiebreak-paths', 'tiebreak-trigger', 'tiebreak-reload', 'scourge-cap', 'slain-news', 'landmarks', 'landmark-stale', 'near-board', 'history', 'captain-apart-repost', 'seal-wait', 'pace-facilities', 'hero-ch3', 'annihilation', 'annih-reload', 'kings-final', 'scout', 'captain-rumor'];
const PICK = argv.slice(2).filter((x) => ALL.includes(x));
const SCEN = PICK.length ? PICK : ALL;

let fails = 0;
const check = (ok, msg, ctx) => { if (!ok) { fails++; console.log(`  FAIL ${msg}${ctx ? ` (${ctx})` : ''}`); } return ok; };
const V = (ctx, expr) => vm.runInContext(expr, ctx);
// 억지로 손보는 날: 구원에서 게임이 끝나므로 (주인 결정 2026-12-02) 보통 판의 첫 재앙(봇 중앙값 123일) 전에 손본다 (예전 160일)
const FORCE_DAY = 70;
// 손볼 수 없던 판: FORCE_DAY 전에 깨어난 재앙이 게임이 끝날 때까지 살아 있어 (구원·어둠) 재앙 없는 날이 오지 않았다. 세계 난수에 따라 생기는
// 판이라 (GPT Q52 가까운 의뢰가 난수 흐름을 바꾼 뒤 seed 1003: 63일 대두 → 199일 구원) 실패로 세지 않고 적어 두되, 시나리오마다 판의 3/4 이상은 손봐야 한다
const forceSkipped = {};
// 봉인의 속삭임 시나리오(tiebreak·tiebreak-conquest)는 100일까지 큰 재앙이 깨어나지 않은 판에서만 발동한다 — 그 밖의 판은 skipped.
// 그래도 판의 3/8 이상은 실제로 확인해야 한다 (12-02 레벨 속도 전 5/8, 뒤 4/8: 구원이 빨라져 100일 전에 끝난 판이 하나 늘었다)
const tbChecked = {};
const TB_MIN_SHARE = 3 / 8;
// 100일 전에 게임이 끝난 판: 재앙이 깨어났다 토벌되어 (구원) 끝났으면 「100일 전 재앙」과 같은 skip, 아니면 null (그대로 실패로 본다)
function tbEndedEarly(G, st) {
  const s = G.state;
  // 100일로 넘어가는 그날 밤에 끝난 판(s.day 100, P3 뒤 seed 1006)도 발동할 날(100일 아침)이 오지 않았다
  if (st.fired || !s.over || s.day > 100 || !(s.calamityLog || []).length) return null;
  return `skipped (calamity before day 100 — game over (${s.over}) on day ${s.day})`;
}
// (deferred-break·church-rebels 도 같은 규칙: 60일 뒤 재앙이 없는 날에 손보므로, 60일 전에 깨어난 재앙이 끝까지 살아 있으면 skipped — 마지막 인자 60)
// (12-05 유닛 개성화: 손보는 첫날(from)에 막 깨어난 재앙도 그날 손보기를 막는다 — seed 1000 v2+새 규칙: 60일 대두 → 78일 구원 / 113일 파산)
function notForced(G, st, name, done = st.done, from = FORCE_DAY) {
  if (done) return null;
  const s = G.state, cl = (s.calamityLog || [])[0];
  if (!(cl && cl.day <= from && (s.over || cl.endDay == null || cl.endDay >= s.day))) return null;
  forceSkipped[name] = (forceSkipped[name] || 0) + 1;
  return `skipped (calamity awake from day ${cl.day} to the end — no calamity-free day from ${from})`;
}

// church-rebels: 반란이 가장 많이 떼어 가고(rules.rebellion.provinces 의 큰 쪽) 대성당까지 잃어도 교단이 시작 영지의 절반 넘게 남으려면 쥐어야 할 영지 수
function churchRoomyAt(G, ctx) { return Math.floor(G.startProvinces('church') * 0.5) + V(ctx, 'WORLD.rules.rebellion.provinces[1]') + 2; }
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

// 전면전 공략 보장 (주인 결정 2026-12-10 「공략 보장」, js/contract.js twCapitalCheck · TW_CAP) 의 관찰: 봇이 움직이기 전(onDay) 게시판·출격을 본다.
// 그 수도의 길드 공략전 카드(capitalFocus 결전 포함)가 게시판에 있거나 그 공략전에 출격 중이면 「차 있음」. 전면전이 살아 있고 재앙으로 멈추지 않은 동안
// 비어 있는 날이 TW_CAP.cooldown 일을 넘으면 늦음 (첫 카드는 선포일 + TW_CAP.first 안). 실패·대실패 귀환(onReport) 뒤 다시 찬 것을 따로 센다
function twCapWatch(G, ctx, st) {
  const s = G.state, tw = s.totalWar;
  if (!tw || tw.end || s.over) return;
  const g = st.twc = st.twc || { first: null, gap: null, late: [], reposts: 0, afterFail: 0, failAt: null, pausedBy: null, ids: [] };
  const TW = V(ctx, 'TW_CAP'), cap = V(ctx, 'CAPITALS')[tw.f];
  const mine = (c) => c.campaign && c.campaign.side === 'attack' && c.target === tw.f && c.province === cap;
  s.contracts.forEach((c) => { if (mine(c) && c.campaign.twCap && !g.ids.includes(c.id)) g.ids.push(c.id); });
  const busy = s.contracts.some((c) => mine(c) && c.expires >= s.day) || s.missions.some((mi) => mine(mi.contract));
  if (busy && g.first == null) g.first = s.day;
  if (tw.paused || s.calamity) { if (g.first == null && g.pausedBy == null) g.pausedBy = s.day; g.gap = null; return; }
  // 보통 결전 카드의 닿음 규칙 (offerCampaign): 길드 등급이 그 수도에 닿기 전에는 보장도 기다린다
  const gated = V(ctx, 'PROVINCES')[cap].tier > G.rankIndex() + 1 || G.rankIndex() < 1;
  if (!busy && gated) { if (g.first == null && g.gatedBy == null) g.gatedBy = s.day; g.gated = (g.gated || 0) + 1; g.gap = null; return; }
  if (busy) {
    if (g.gap != null) { g.reposts++; if (g.failAt != null && g.failAt >= g.gap) g.afterFail++; }
    g.gap = null;
    return;
  }
  if (g.gap == null) g.gap = s.day;
  const due = g.first == null ? tw.day + TW.first : g.gap + TW.cooldown;
  if (s.day > due && !g.late.some((x) => x[0] === g.gap)) g.late.push([g.gap, s.day]);
}
function twCapReport(r, G, st) {
  const q = r.quest, tw = G.state.totalWar;
  if (tw && q && q.campaign && q.campaign.side === 'attack' && q.target === tw.f && !['great', 'success'].includes(r.outcome)) (st.twc = st.twc || {}).failAt = G.state.day;
}
// 전면전 시나리오의 공략 보장 검사 (after 에서): 선포 → 첫 카드가 창 안 (재앙으로 먼저 멈춘 판은 빼고), 빈 날이 쿨다운을 넘지 않음
const twTotals = { decl: 0, posted: 0, reposts: 0, afterFail: 0 };
function twCapChecks(G, ctx, st, tw) {
  const g = st.twc, TW = V(ctx, 'TW_CAP');
  if (!tw || !g) return '';
  const pausedFirst = g.pausedBy != null && g.pausedBy <= tw.day + TW.first;
  const gatedFirst = g.gatedBy != null && g.gatedBy <= tw.day + TW.first;
  check(g.first != null ? g.first - tw.day <= TW.first || gatedFirst : pausedFirst || gatedFirst, `total war: a guild capital-assault card within ${TW.first} days of the declaration (unless a calamity paused it first or the guild rank does not reach the capital yet)`, `first ${g.first} declared ${tw.day} paused ${g.pausedBy} gated ${g.gatedBy}`);
  check(!g.late.length, `total war: the capital-assault card is back within ${TW.cooldown} days whenever the board ran empty (live, not paused)`, JSON.stringify(g.late));
  twTotals.decl++; if (g.first != null) twTotals.posted++; twTotals.reposts += g.reposts; twTotals.afterFail += g.afterFail;
  return ` card@${g.first ?? '-'} reposts=${g.reposts} afterFail=${g.afterFail}${g.gated ? ` gated=${g.gated}d` : ''}`;
}

// 시나리오: { policy, onDay(G, ctx, st), onReport(r, G, ctx, st), after(G, ctx, st, r) → 검사 }. st 는 판마다의 기록
const S = {
  // 패권 섬멸전 (paceRule 5 판만, js/data.js HEGEMON_WAR): 61일째 왕국을 30곳으로 → 과팽창 days 일 뒤 섬멸전, 이어지는 동안 강화 없음,
  // 끝나면 진 패권이 멸망. 섬멸전에 든 패권이 몰리면 큰 봉인은 길드 준비를 기다리지 않는다 (sealNow). 판이 paceRule 5 가 아니면 skip
  annihilation: {
    war: true, noFixture: true,   // 길드 준비 없이: 섬멸전 밖의 몰림은 봉인이 버티고, 섬멸전에 든 패권의 봉인만 바로 깨지는지 본다
    onDay(G, ctx, st) {
      const s = G.state;
      if (!G.warPace || !G.warPace()) { st.skip = true; return; }
      if (!st.done && s.day >= 61 && !s.calamity && !G.isDestroyed('crown')) { st.done = s.day; forceProvinces(G, ctx, 'crown', 30); }
      if (st.done && !s.annih && s.calamity && !st.calBefore) st.calBefore = `${s.calamity}@${s.day}`;
      const a = s.annih;
      if (a && !a.end && !s.calamity) {
        st.seen = st.seen || a.day;
        a.side.forEach((g) => { if (!G.isDestroyed(g) && G.provincesOf(g).length && G.reachable(g, a.f).length && !G.atWar(g, a.f)) st.peace = `${g}@${s.day}`; });
      }
    },
    after(G, ctx, st) {
      if (st.skip) return 'skipped (not paceRule 5)';
      const s = G.state, a = (s.annihs || [])[0];
      if (!check(st.done, 'forced')) return;
      if (!a && st.calBefore) return `skipped (calamity before the war: ${st.calBefore})`;
      if (!check(a && a.f === 'crown' && a.day - st.done <= V(ctx, 'HEGEMON_WAR.days') + 1, 'annihilation war declared on the overextended hegemon', JSON.stringify(a && { f: a.f, day: a.day }))) return 'none';
      check(!st.peace, 'no peace while the war runs', st.peace);
      if (a.end === 'fell' || a.end === 'rival') check(G.isDestroyed(a.loser), 'loser destroyed', a.loser);
      const cl = (s.calamityLog || [])[0];
      if (cl && a.loser && cl.by === a.loser) check(!s.sealReady || s.sealReady.day >= cl.day, 'seal broke without waiting for the guild');
      return `crown start@${a.day} r=${a.r} side=${a.side.length} end=${a.end || 'running'}${a.endDay ? `@${a.endDay}` : ''} loser=${a.loser || '-'} cal=${cl ? `${cl.key}@${cl.day} by ${cl.by}` : '-'} ending=${s.ending ? s.ending.key : 'running'}`;
    },
  },
  // FORCE_DAY 뒤 재앙이 없는 첫날: 가장 큰 세력을 45곳으로, 평판 90 → 제패 엔딩 (ally)
  'conquest-ally': {
    onDay(G, ctx, st) {
      const s = G.state;
      if (st.done || s.day < FORCE_DAY || s.calamity) return;
      st.done = true; st.f = largest(G);
      // 90: 손본 다음 날 그 세력을 친 의뢰가 돌아오면 하루에 -22 까지 떨어진다 (D12 반영·도박꾼 기준 ★ 뒤 seed 1005: 60 → 38, allyAt 45 밑)
      setStanding(G, st.f, 90);
      // 46: 45 딱 맞추면 이웃이 한 곳 되찾을 때 제패가 늦어지고 그동안 평판이 ally 밑으로 떨어진다 (12-05 유닛 개성화 v2 seed 1000: 71일 → 82일 neutral)
      st.n = forceProvinces(G, ctx, st.f, 46);
    },
    after(G, ctx, st) {
      const e = G.state.ending, sk = notForced(G, st, 'conquest-ally');
      if (sk) return sk;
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
      // 46: conquest-ally 와 같은 까닭 (이웃이 한 곳 되찾으면 제패가 늦어진다 — 12-05 rule 8 seed 1000: 그사이 재앙이 깨어나 100일 구원)
      st.n = forceProvinces(G, ctx, st.f, 46);
    },
    after(G, ctx, st) {
      const e = G.state.ending, sk = notForced(G, st, 'conquest-neutral');
      if (sk) return sk;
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
        // Keep this fixture on the war path. Lost capitals are covered by totalwar-early.
        const capital = V(ctx, 'CAPITALS')[st.f];
        if (capital && G.owner(capital) !== st.f) {
          G.setOwner(capital, st.f);
          s.provinces[capital].control = 60;
        }
        setStanding(G, st.f, -90);
        st.home0 = V(ctx, 'homeProvince()');
        // 46곳: 손본 날의 일상 압박(worldDaily)이 판정(endingDaily) 전에 한 곳을 빼앗아도 45 에 걸리게 (M7 뒤 seed 1000 totalwar-other 가 그날 44 로 내려갔다)
        st.n = forceProvinces(G, ctx, st.f, 46);
      }
      if (s.totalWar && !st.started) { st.started = s.day; st.exile = s.totalWar.exile; st.homeHops = V(ctx, `HOPS[homeProvince()]`); st.leak = loanLeak(G, s.totalWar.f); }
      twCapWatch(G, ctx, st);
    },
    onReport(r, G, ctx, st) { twCapReport(r, G, st); },
    after(G, ctx, st) {
      const s = G.state, tw = (s.totalWars || [])[0], sk = notForced(G, st, st.but ? 'totalwar-other' : 'totalwar');
      if (sk) return sk;
      if (!check(tw && tw.f === st.f && tw.day === st.started, 'total war started against the forced faction', JSON.stringify(tw))) return 'no total war';
      // 전면전이 재앙에 멈춘 동안 그 재앙을 토벌하면 구원으로 끝난다 (주인 결정 2026-12-02 「끝내기」), 재앙이 이기면 어둠
      check(!s.ending || ['liberation', 'hegemony'].includes(s.ending.key) || (['salvation', 'darkness'].includes(s.ending.key) && tw.paused),
        'total war ends only in liberation/hegemony (or salvation/darkness while paused by a calamity)', s.ending && s.ending.key);
      if (st.home0 && G.owner(st.home0) === st.f && tw.day === st.started) check(!!tw.exile, 'exile when the guild home lay in its land');
      if (tw.exile) check(st.homeHops === 0 && V(ctx, 'homeProvince()') === tw.exile.to && G.state.home === tw.exile.to, 'exile moved WORLD home (HOPS 0 at the new home)');
      check(!G.willHire(st.f) || !!tw.end, 'hegemon refuses to hire during total war');
      check(st.leak === false, 'no loans (re)issued by the total-war foe even at standing 100 (Q41)', String(st.leak));
      // 해방의 첫 문장: 연합 세력(일반 세력)이 쥐면 「반패권 연합의 손에」, 반군·재앙이면 그 문장을 쓰지 않는다 (주인 결정 2026-12-10)
      const e = s.ending;
      if (e && e.key === 'liberation') {
        const coal = V(ctx, 'FACTION_KEYS').includes(e.by), first = G.endingView(e).lines[0];
        check(e.head === (coal ? 'coalition' : 'fell') && first.includes('반패권 연합') === coal, 'liberation first sentence names the coalition only when a coalition member holds the capital', `${e.by} ${e.head}: ${first}`);
        // 원인: 길드가 공략전으로 넘긴 기록(s.guildCaps)이 지금 그 수도를 쥔 세력의 것일 때만 guild (tw.guildTook 만으로는 정하지 않는다 — 되찾긴 뒤 다른 세력이 차지하면 other)
        const rec = (s.guildCaps || {})[tw.f];
        check((e.cause === 'guild') === !!(rec && rec.by === e.by), 'liberation cause guild exactly when the guild assault handed the capital to its current holder', `${e.cause} took=${tw.guildTook} rec=${JSON.stringify(rec)} by=${e.by}`);
        if (tw.guildTook && rec && rec.by === e.by) check(rec.day === tw.guildTook, 'guild record day matches tw.guildTook', `${rec.day} ${tw.guildTook}`);
        if (e.cause === 'other') check(!/뒤를 따랐/.test(first) || coal, 'a fall to a non-coalition power does not say the guild followed it', first);
      }
      const cards = twCapChecks(G, ctx, st, tw);
      return `${tw.f} start@${tw.day} ${tw.exile ? `exile ${tw.exile.from}->${tw.exile.to} ` : ''}end=${tw.end || 'running'}${tw.endDay ? `@${tw.endDay}` : ''} ending=${s.ending ? s.ending.key : '-'}${s.ending && s.ending.key === 'liberation' ? `/${s.ending.cause}/${s.ending.head}` : ''} n=${G.provincesOf(tw.f).length}${cards}`;
    },
  },
  // 왕국이 아닌 가장 큰 세력과의 전면전: 길드 본거지(왕도)가 그 땅이 아니라 망명 없이
  'totalwar-other': {
    onDay(G, ctx, st) { st.but = 'crown'; S.totalwar.onDay(G, ctx, st); },
    onReport(r, G, ctx, st) { twCapReport(r, G, st); },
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
          G.riseCalamity(seal.holds, ctx.Math.random, { seal, by: seal.keepers[0] });   // the seeded game RNG (host Math.random made this scenario differ run to run)
          st.cal = s.calamity; st.pausedOk = !!(s.totalWar.paused) && !s.wars.some((w) => w.total);
          st.leakPaused = loanLeak(G, st.f);
          st.boardPaused = s.contracts.some((c) => c.campaign && c.campaign.twCap);
        }
      }
      if (st.raised && s.totalWar && s.totalWar.paused && !s.totalWar.end && s.contracts.some((c) => c.campaign && c.campaign.twCap)) st.boardPaused = true;
    },
    onReport(r, G, ctx, st) { twCapReport(r, G, st); },
    after(G, ctx, st) {
      const s = G.state, tw = (s.totalWars || [])[0], sk = notForced(G, st, 'totalwar-calamity');
      if (sk) return sk;
      if (!tw) { check(false, 'total war started'); return 'none'; }
      if (st.raised) check(st.pausedOk, 'calamity pauses the total war (no total wars left)');
      if (st.raised) check(st.leakPaused === false, 'no loans from the total-war foe while the war is paused by a calamity (Q41)', String(st.leakPaused));
      if (st.raised) check(!st.boardPaused, 'no guaranteed capital-assault card on the board while the total war is paused by a calamity', String(st.boardPaused));
      const cards = twCapChecks(G, ctx, st, tw);
      const cl = (s.calamityLog || []).find((c) => c.key === st.cal);
      // 재앙 토벌은 보통 구원 엔딩으로 게임을 끝내므로 (2026-12-02) 다시 붙거나 흩어지는 것은 게임이 이어진 판에서만 본다
      if (cl && cl.end && cl.endDay < s.day && !s.calamity && !s.over) check(!tw.paused, 'total war resumed or ceased once the calamity was gone', JSON.stringify(tw));
      if (s.ending && s.ending.key === 'salvation') check(G.standingTier(tw.f) === 'hostile', 'salvation during a paused total war keeps the foe hostile in the branch tier');
      return `${tw.f} start@${tw.day} raised=${st.cal || '-'}@${st.raised || '-'} calEnd=${cl && cl.end ? cl.endDay : '-'} tw.end=${tw.end || 'running'} ending=${s.ending ? s.ending.key : '-'}${cards}`;
    },
  },
  // 「바로 해방」 (주인 결정 2026-12-10): 가장 큰 세력의 수도를 먼저 다른 세력에게 넘기고(짝수 판: 길드 공략전 승리로 — applyContractEffects,
  // 홀수 판: 길드 없이 transferProvince) 적대 + 46곳으로 → 전면전 알림 없이 판정하는 그날 바로 해방. 길드가 넘겼으면 그 공략의 날과 주체를 해방 글이 말한다
  'totalwar-early': {
    onDay(G, ctx, st) {
      const s = G.state;
      if (st.done || s.day < FORCE_DAY || s.calamity) return;
      st.done = s.day; st.f = largest(G);
      const cap = V(ctx, 'CAPITALS')[st.f];
      // 넘겨받을 세력: 그 수도에 닿는 일반 세력 가운데 영지가 가장 많은 쪽 (없으면 두 번째로 큰 세력)
      const keys = V(ctx, 'FACTION_KEYS').filter((g) => g !== st.f && !G.isDestroyed(g) && G.provincesOf(g).length);
      st.by = keys.filter((g) => G.reachable(g, st.f).includes(cap)).sort((a, b) => G.provincesOf(b).length - G.provincesOf(a).length)[0] || largest(G, st.f);
      if (!G.atWar(st.by, st.f)) s.wars.push({ a: st.by, b: st.f, score: 0, weariness: 0, start: s.day, nextCampaign: s.day + 30 });
      s.provinces[cap].control = 10;
      if (st.guild) {
        const report = { standing: [], control: [], notes: [] };
        G.applyContractEffects({ type: 'battle', cat: 'war', province: cap, issuer: st.by, target: st.f, campaign: { id: -1, side: 'attack', attacker: st.by, defender: st.f, slots: 2 } }, 'success', report);
      } else G.transferProvince(cap, st.by);
      st.took = G.owner(cap) === st.by ? s.day : null;
      st.rec = JSON.stringify((s.guildCaps || {})[st.f] || null);
      setStanding(G, st.f, -90);
      st.n = forceProvinces(G, ctx, st.f, 46);
    },
    after(G, ctx, st) {
      const s = G.state, e = s.ending, sk = notForced(G, st, 'totalwar-early');
      if (sk) return sk;
      if (!check(st.took, 'the capital changed hands before the 45-province check', `${st.f} -> ${st.by}`)) return 'not taken';
      check(st.guild ? st.rec === JSON.stringify({ day: st.took, by: st.by }) : st.rec === 'null', 'guild capital record only when the guild assault took it (s.guildCaps)', st.rec);
      check(e && e.key === 'liberation' && e.f === st.f && e.early && e.day === st.done + 1, 'liberation on the very day the total war would have been declared', JSON.stringify(e && { key: e.key, f: e.f, day: e.day, early: e.early }));
      check(!(s.totalWars || []).length && !s.totalWar, 'no total war opened');
      check(!s.log.some((l) => /전면전/.test(l.text)), 'no total-war notice in the log');
      if (e && e.key === 'liberation') {
        const v = G.endingView(e), first = v.lines[0], FAC = V(ctx, 'FACTIONS');
        check(e.cause === (st.guild ? 'guild' : 'other') && e.head === 'early', 'early liberation cause guild only when the guild did the assault', `${e.cause} ${e.head}`);
        check(first.includes(FAC[st.by].name) && !first.includes('반패권 연합') && (st.guild ? first.includes(`${st.took}일째`) && first.includes('용병단') : !first.includes('용병단')),
          'early liberation text names the holder (and the guild assault day when the guild took it)', first);
      }
      return e ? `${st.guild ? 'guild' : 'other'} ${st.f} cap->${st.by}@${st.took} ${e.key}/${e.cause || '-'}/${e.head || '-'} @${e.day}` : 'none';
    },
  },
  // 재앙을 치는 의뢰를 하나도 받지 않는다 → 어둠 (재앙이 영지 45곳)
  // 새 규칙 판: 세계 규칙(재앙이 퍼져 어둠)을 보므로 「길드 준비됨」으로 시작한다 (fixture — 아니면 큰 봉인이 300일 뒷문까지 버텨 어둠에 닿지 못한다)
  darkness: {
    policy: 'ignorecal',
    fixture: true,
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
      const sk = notForced(G, st, 'deferred-break', st.step !== undefined, 60);
      if (sk) return sk;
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
      // 이 시나리오는 넉넉한 교단이 반군에게 몰리는 경우를 본다: 60일의 교단 땅이 적으면 반란 뒤 절반 이하가 되어 「수도 상실」로 몰린다
      // (레벨 속도를 올린 뒤 2026-12-02 seed 1000·1002). 그래서 손보기 전에 교단을 churchRoomyAt 곳까지 채운다 (forceProvinces, 이웃은 절반 넘게 남김)
      if (st.step === undefined && s.day >= 60 && !s.calamity && !s.calamityDefeated && !G.isDestroyed('church')) {
        const n0 = G.provincesOf('church').length, need = churchRoomyAt(G, ctx);
        if (n0 < need && forceProvinces(G, ctx, 'church', need) < need) { st.short = `${G.provincesOf('church').length}/${need}`; return; }
        const nTop = G.provincesOf('church').length, rb = G.triggerRebellion('church', 'world');
        if (!rb) return;
        st.step = 1; st.n0 = n0; st.nTop = nTop;
        G.transferProvince(V(ctx, 'CAPITALS').church, rb.cult);
        st.nAfter = G.provincesOf('church').length;
      } else if (st.step === 1) {
        st.step = 2;
        st.c = { ...(s.cornered.church || {}) };
        st.cal = s.calamity; st.rb = s.rebellions.church.end;
        st.log = (s.calamityLog || []).map((x) => `${x.key}@${x.day}/${x.seal}/${x.by}`).join(',');
        st.deferred = G.deferredSealBreaks().map((x) => `${x.h}:${x.seal.key}`).join(',');
      }
    },
    after(G, ctx, st) {
      const sk = notForced(G, st, 'church-rebels', st.step !== undefined, 60);
      if (sk) return sk;
      if (st.step === undefined && st.short) {   // 이웃에게서 넘길 땅이 모자랐다 (3/4 규칙에 센다)
        forceSkipped['church-rebels'] = (forceSkipped['church-rebels'] || 0) + 1;
        return `skipped (could not grow the church to keep more than half after the rebellion: ${st.short})`;
      }
      if (!check(st.step === 2, 'church rebellion forced')) return 'not forced';
      // 반란군이 수도를 쥔 뒤 남은 영지가 시작의 capitalLostShare 이하로 떨어지면 몰림 방식은 'capital'(원인 rebels)로 적힌다 — 같은 뜻이다
      // (12-09 D39 판 소금이 제목 글을 빼게 되면서 한 시드에서 교단 5/9 가 시작 영지 기준 아래로 떨어져 드러남)
      check(st.c.done && (st.c.how === 'rebels' || (st.c.how === 'capital' && st.c.cause === 'rebels')), 'church cornered because rebels hold its capital', JSON.stringify(st.c));
      // 손본 다음 날 다른 세력의 봉인이 먼저 깨졌다 (다른 세력이 같은 날 몰림 — 세계 난수에 달린 우연. 5인 용병대 P1 뒤 seed 1002: 북부가 61일에 몰려
      // 망자 군단이 먼저 깨어났고 교단의 봉인 붕괴는 미뤄졌다). 그때도 몰림 검사(위)는 그대로 보고, 교단의 성광 봉인이 미룬 깨짐
      // (deferredSealBreaks)에 실제로 걸렸는지 확인한 뒤에만 「마왕군 대두」 검사를 건너뛴 판으로 센다 (3/4 규칙)
      if (st.cal && st.cal !== 'demons' && !/demons@/.test(st.log || '')) {
        if (!check(/(^|,)church:/.test(st.deferred || ''), 'another seal broke first: the church seal break is deferred, not lost', `${st.cal} deferred [${st.deferred}] log ${st.log}`)) return 'church seal break not deferred';
        forceSkipped['church-rebels'] = (forceSkipped['church-rebels'] || 0) + 1;
        return `skipped (another seal broke first the next day: ${st.log}; deferred ${st.deferred})`;
      }
      // 전제 확인: 반란 직후(몰림이 정해지기 전날) 교단은 시작 영지의 절반 넘게 쥐었다 — 그래서 몰림은 「수도 상실 + 절반 이하」가 아니라 반군의 수도 점거 탓.
      // 위에서 교단을 churchRoomyAt 곳까지 채우므로 반란이 rules.rebellion.provinces 보다 많이 떼어 가거나 대성당 말고 더 잃었을 때만 걸린다
      // (몰린 다음 날 영지 수는 재앙의 대두가 봉인지와 이웃을 가져가 줄어 있으므로 쓰지 않는다)
      check(st.nAfter > G.startProvinces('church') * 0.5, 'church still held more than half of its start provinces after the rebellion', `${st.nAfter}/${G.startProvinces('church')}`);
      check(st.cal === 'demons' && st.rb === 'joined', 'holy light seal broke, rebels joined the demons', `${st.cal} ${st.rb} log ${st.log}`);
      return `church ${st.n0}${st.nTop > st.n0 ? `->${st.nTop}` : ''} -> ${st.nAfter}/${G.startProvinces('church')} provinces, cornered ${st.c.how} -> ${st.cal}, rebellion ${st.rb}`;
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
        // CR: 소문 판 — 부장 후보에서 과제를 채운(cs.ready)·소문이 난(cs.rumor) 대장은 빠진다 (js/faction.js 부장 풀)
        st.ltRumor = s.capRumor ? tb.heroes.filter((h) => h.kind === 'lt' && (s.captains[h.cap].ready != null || s.captains[h.cap].rumor != null)).map((h) => h.cap) : [];
        st.text = textsOf(G);
        // 선전포고: 관계 문턱(warAt) 이하였던 이웃은 모두 전쟁
        const R = V(ctx, 'WORLD.tiebreaker.rules');
        st.warsOk = G.tbNeighbours(tb.f).every((g) => G.atWar(tb.f, g) || G.relation(tb.f, g) > R.warAt);
        st.foes = new Set(G.warsOf(tb.f));
        st.peaceBroke = [];
        return;
      }
      const tb = s.tiebreak;
      // 대동맹 정전 (주인 결정 2026-12-02 5): 큰 재앙과 싸우는 동안 세력끼리의 전쟁은 없다 (반란·재해·재앙과의 싸움만)
      if (st.fired && tb && tb.f && !tb.end && s.calamity) {
        const fk = V(ctx, 'FACTION_KEYS');
        s.wars.forEach((w) => { if (!w.calamity && !w.rebel && !w.scourge && fk.includes(w.a) && fk.includes(w.b)) (st.allianceWar = st.allianceWar || []).push(`${w.a}-${w.b}@${s.day}`); });
      }
      if (st.fired && tb && tb.f && !tb.end && !s.calamity) {
        // 결판 전에는 그 세력의 전쟁이 강화로 끝나지 않는다 (상대가 멸망하거나 몰려 재앙이 깨어난 날은 빼고)
        st.foes.forEach((g) => { if (!G.atWar(tb.f, g) && !G.isDestroyed(g) && G.provincesOf(g).length) st.peaceBroke.push(`${g}@${s.day}`); });
        st.foes = new Set(G.warsOf(tb.f));
        if (s.traitor && s.traitor[tb.f]) st.maxTraitorStanding = Math.max(st.maxTraitorStanding ?? -100, G.standing(tb.f));
      }
      if (st.fired && tb && tb.end && !st.endText) { st.endText = textsOf(G); }
      // 합류한 부장의 대장 상태는 합류한 다음 아침(봇이 움직이기 전)에 본다: 새 규칙 판의 봇은 그 뒤 남는 예비 대장을 내보낼 수 있다 (tools/sim/bot.js paceBot)
      if (st.fired && tb && tb.heroes) tb.heroes.forEach((h) => { if (h.joined && h.cap && !(st.joinSeen = st.joinSeen || {})[h.cap]) st.joinSeen[h.cap] = s.captains[h.cap].status; });
    },
    after(G, ctx, st) {
      const s = G.state, tb = s.tiebreak;
      if (st.skip) return `skipped (${st.skip})`;
      // 100일 전에 구원으로 게임이 끝난 판 (레벨 속도를 올린 뒤 2026-12-02 seed 1005 는 91일 구원): 발동할 날이 오지 않았다
      const early = tbEndedEarly(G, st);
      if (early) return early;
      tbChecked.tiebreak = (tbChecked.tiebreak || 0) + 1;
      if (!check(st.fired && tb && tb.f === st.target, 'tie-breaker fired on the forced faction', JSON.stringify(tb && { f: tb.f, skip: tb.skip }))) return 'not fired';
      const R = V(ctx, 'WORLD.tiebreaker.rules');
      check(st.ratio >= 1.9, 'strength doubled at fire', st.ratio.toFixed(2));
      check(st.warsOk, 'war declared on every neighbour at relation <= warAt');
      check(st.heroes === 1 + R.lieutenants && st.lts, 'leader + lieutenants (unrecruited captains, status foe)', `${st.heroes} ${st.lts}`);
      check(!(st.ltRumor || []).length, 'rumour rule: no lieutenant was a ready or rumoured captain', JSON.stringify(st.ltRumor));
      check(!st.peaceBroke.length, 'its wars never end in peace while unresolved', st.peaceBroke.join(' '));
      check(!/[{}]|undefined|null/.test(st.text), 'fire news filled', st.text.slice(0, 160));
      if (tb.f === 'clans') check(!/맹약/.test(`${st.text} ${st.endText || ''}`), 'clans-side tie-breaker news never names 맹약 (SPOILERS.md 4)', `${st.text} ${st.endText || ''}`.slice(0, 200));
      if (s.traitor && s.traitor[tb.f]) check(G.isDestroyed(tb.f) || (st.maxTraitorStanding ?? -100) <= R.traitorCap, 'traitor standing capped', st.maxTraitorStanding);
      const beaten = tb.heroes.filter((h) => h.status === 'beaten');
      if (beaten.length) check(s.traitor && s.traitor[tb.f], 'beating a hero marks the traitor guild');
      check(tb.heroes.every((h) => h.kind === 'lt' || h.branch !== 'recruit'), 'the leader cannot be recruited');
      check(tb.heroes.filter((h) => h.joined).every((h) => ((st.joinSeen || {})[h.cap] ?? s.captains[h.cap].status) === 'joined'), 'recruited lieutenant joined via the captain flow', JSON.stringify(st.joinSeen || {}));
      // 맞수(동시 영입 불가)가 이미 합류했으면 영입 갈래가 없고 (tbBranches), 「속삭임 끊기」 중에 맞수가 합류하면 h.left 로 떠난다 (plan §18·§22)
      check(tb.heroes.filter((h) => h.left).every((h) => !h.joined && s.captains[h.cap].status === 'lost' && /동시 영입 불가/.test(s.captains[h.cap].why || '') && !s.contracts.some((c) => c.tbRecruit === h.cap)),
        'a lieutenant whose apart rival joined left (lost, no 속삭임 끊기 posted)', JSON.stringify(tb.heroes.filter((h) => h.left).map((h) => [h.cap, s.captains[h.cap].status, s.captains[h.cap].why || null])));
      // 주인 결정 2026-12-02 5: 결판은 셋 — 제패 근접(45곳: 제패 엔딩 또는 전면전), 그 세력의 큰 봉인 붕괴, 그 세력이 싸운 수호 세력의 봉인 붕괴.
      // 상관없는 봉인 붕괴(rebel·elsewhere)는 결판이 아니다 (tb.passed). 그 재앙의 토벌로 게임이 끝났으면(구원 등) 결판 없이 끝나도 된다. fallen = 멸망
      check(['seal', 'other', 'conquest', 'totalwar', 'fallen'].includes(tb.end) || (!tb.end && s.over), 'resolved by its own seal / a fought keeper / 45 provinces, or the game ended first', `${tb.end} day ${s.day} over=${s.over}`);
      check(!['rebel', 'elsewhere'].includes(tb.end), 'an unrelated seal break never ends it', tb.end);
      check((tb.passed || []).every((x) => x.why === 'rebel' || x.why === 'elsewhere'), 'passed records are unrelated breaks', JSON.stringify(tb.passed));
      check(!st.allianceWar, 'no war between alliance members while a calamity is awake', (st.allianceWar || []).slice(0, 4).join(' '));
      return `${tb.f} @${tb.day} x${st.ratio.toFixed(2)} -> ${tb.end || (s.over ? `open at ending` : 'unresolved')}${tb.end ? `@+${tb.endDay - tb.day}` : ''}${(tb.passed || []).length ? ` passed ${tb.passed.map((x) => `${x.why}:${x.seal}`).join(',')}` : ''} heroes ${tb.heroes.map((h) => `${h.kind}:${h.status}${h.branch ? `/${h.branch}` : ''}${h.joined ? '+joined' : ''}`).join(' ')} ending=${s.ending ? s.ending.key : '-'}`;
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
      const early = tbEndedEarly(G, st);   // tiebreak 과 같다
      if (early) return early;
      tbChecked['tiebreak-conquest'] = (tbChecked['tiebreak-conquest'] || 0) + 1;
      if (!check(tb && tb.f === st.f, 'tie-breaker fired')) return 'not fired';
      if (st.traitor) {
        check(st.choice === 'kill,ransom', 'leader choice offers kill/ransom only', st.choice);
        check(st.reward, 'leader cannot take the recruit branch; kill works');
        check(st.standing <= R.traitorStanding && st.capped <= R.traitorCap, 'traitor: standing below -60, capped at -30', `${st.standing} ${st.capped}`);
        // 같은 날 (억지로 넘긴 영지 때문에) 다른 수호 세력이 몰려 재앙이 깨어났으면 결판은 봉인 붕괴로 먼저 적힌다 — 전면전은 그래도 시작된다
        check(['totalwar', 'other', 'seal'].includes(tb.end) && (s.totalWars || []).some((t) => t.f === st.f && t.day === tb.endDay), 'traitor guild + 45 provinces: total war, not an ending', `${tb.end} ${s.ending && s.ending.key}`);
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
        // 대두 갈래: 30일 전에 다른 봉인이 먼저 깨져 재앙이 이미 깨어 있을 수 있다 (D19: 자질 규칙 켬 시드 1003 — 29일 deep).
        // 그때 산의 문이 깨지면 대두가 아니라 공명이 맞으므로, 앞서 깨어 있던 재앙을 적어 두고 판정을 그 전제에 맞춘다.
        if (st.variant === 'rise') { st.prior = s.calamity || null; G.breakSeal(dp, 'clans'); st.cal = s.calamity; st.result = (s.seals.dragonpact || {}).result; }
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
      if (st.variant === 'rise' && !st.prior) check(st.cal === 'beasts', 'beasts rose from the clans side');
      if (st.variant === 'rise' && st.prior) check(st.cal === st.prior && st.result === 'resonance', 'clans gate broke under an earlier calamity: resonance', `${st.prior} -> ${st.cal} ${st.result}`);
      if (st.variant === 'resonance') check(st.result === 'resonance', 'resonance recorded');
      if (st.variant === 'crack') check(st.result === 'cracked', 'crack recorded');
      return `${st.variant}${st.prior ? ` (earlier calamity ${st.prior})` : ''}: ${st.text.slice(0, 90)}…`;
    },
  },
};

// ───────── 고정 굴림 재현 (acting lead 인계 docs/agents/tasks/M4-M5-erden-maintenance.md) ─────────
// 새 게임 하나: rng 는 Math.random 대역, 저장은 판마다의 Map (G.save / G.load 왕복을 그대로 쓴다)
// 후반 성장 개편 판 (SIM_PACE_KNOBS on, 또는 opts.pace — js/data.js RANK_TUNING.sealGate): 큰 봉인은 길드가 준비될 때까지 버틴다 (s.sealWait).
// 세계 규칙을 보는 시나리오(억지로 봉인을 깨거나 세력을 모는 판)는 그 시간표가 아니라 세계의 흐름을 보므로 「길드는 이미 준비됨」(s.sealReady) 으로 시작한다.
// 고정 굴림(freshGame)은 명성 100000 으로 등급 S 를 가정하므로 승급 심사도 다 치른 것으로 둔다 (exam: s.gateRank = S).
// 준비·심사 규칙 자체는 seal-wait 시나리오가 본다 (opts.gate: 표시 없이). 옛 판은 아무것도 바꾸지 않는다
function sealFixture(G, exam) {
  const s = G.state;
  if (G.sealGateOn && G.sealGateOn() && !s.sealReady) s.sealReady = { day: 0, by: 'fixture' };
  if (exam && G.pace && G.pace() && G.rkT().exam) s.gateRank = s.gateRank || 6;
}
function freshGame(rng, opts = {}) {
  const store = new Map();
  const M = Object.create(Math);
  M.random = rng;
  const ctx = { localStorage: { setItem(k, v) { store.set(k, String(v)); }, getItem(k) { return store.has(k) ? store.get(k) : null; }, removeItem(k) { store.delete(k); } }, console, Math: M };
  vm.createContext(ctx);
  if (opts.fullRoster) ctx.CAPPOOL_KNOBS = { on: false };
  makeScript().runInContext(ctx);
  const G = ctx.Game;
  G.equipGuard = false; G.shadowBattle = false;
  G.newGame();
  if (opts.pace) G.state.paceRule = Math.max(G.state.paceRule || 0, 2);   // 스위치와 상관없이 새 규칙 판으로 (seal-wait — 스위치를 켠 판은 3 그대로)
  G.chooseStarter('blademaster');   // 바렌
  G.state.pendingReports = [];
  if (!opts.gate) sealFixture(G, true);
  return { G, ctx };
}
const reload = (G) => { const before = JSON.stringify(G.state); G.save(); G.state = null; const ok = G.load(); return ok && JSON.stringify(G.state) === before; };
const worldNews = (G, day) => G.state.log.filter((l) => l.kind === 'world' && l.day === day).map((l) => l.text);

const SK = 'scourge_sand';
// 1. 소재해의 다섯 번째 영지: 고정 굴림 0.21, 세계 2 바렌, 평판 100000, 20일. 모래 사원 봉인이 깨져 사원·오아시스 → 사슬 시장·조선소를 장악도 1에서 −4 로
// n = 3 이면 사슬 시장까지만 (3 → 4 경계 대조)
function scourgeBase(n = 4) {
  const { G, ctx } = freshGame(() => 0.21);
  const s = G.state;
  s.rep = 100000; s.day = 20;
  G.breakSeal(G.sealByKey('sandtemple'), 'khan');
  const spawn = G.provincesOf(SK).slice().sort().join(',');
  const steps = [];
  ['chainmarket', 'shipyard'].slice(0, n - 2).forEach((p) => { s.provinces[p].control = 1; G.changeControl(p, -4, SK); steps.push(G.provincesOf(SK).length); });
  return { G, ctx, s, spawn, steps };
}
// 밀수꾼 부두 방어전 (자유 도시 연맹 의뢰, 재해 상대): 자유 도시 전쟁의 재해 쪽 집중 전선을 부두로 잡고 결전을 띄운다
function smugglersDefence(G) {
  const s = G.state, w = G.war(SK, 'cities');
  w.focus = { [SK]: { p: 'smugglers', until: 32 } };
  s.contracts = [];
  G.offerCampaign(w);
  return s.contracts.find((c) => c.campaign && c.province === 'smugglers' && c.campaign.side === 'defend');
}
const U = {
  // 스카우팅 영입 P1 (js/scout.js): 봇 판 위의 불변식. 엔진 단위 검사는 tools/sim/scout_test.js
  scout() {
    const pre = 'var UNIT_KNOBS = {"on":true};\nvar PACE_KNOBS = {"on":true};\n';
    const SCOUT = makeScript([], `${pre}var SCOUT_KNOBS = {"on":true};\n`), OFF = makeScript([], pre + 'var SCOUT_KNOBS = {on:false};');
    const C0 = makeScript([], `${pre}var SCOUT_KNOBS = {"on":true,"staff":{"on":false}};\n`);   // (P1.5) 스태프만 끈 짝
    const truth = (p) => JSON.stringify([p.seed, p.src, p.cls, p.level, p.gv, p.traits, p.lo, p.w, p.adv, p.mst, p.look, p.morale, p.origin]);
    const FN = ['scoutWeekly', 'scoutDaily', 'scoutRefresh', 'scoutSend', 'scoutInspect', 'scoutHire', 'prospectPreview', 'prospectAsk', 'prospectBand',
      'staffScoutHome', 'staffScoutSend', 'makeStaffCard', 'staffInspect', 'scoutHireStaff', 'staffPayday', 'staffAsk', 'staffBand',   // (P1.5) 길드 스태프
      'scoutHunt', 'scoutHuntArrive', 'scoutRivalRoll', 'staffScoutHunt', 'scoutSpecials', 'scoutHeroRoll', 'scoutHeroFound', 'capScoutRoll', 'capEventStep', 'capEventJoin',
      'staffWeekly', 'staffDismiss',   // (P2) 대륙 수배·경쟁·영웅·소문 대장·대장 영입 이벤트·관리인·봇 스태프 줄이기
      'capTrialWin', 'capTrialDaily', 'capTrialHit', 'capTrialPay'];   // (§6.4.2) 대장 영입 시험
    const game = (script, scoutBot, days, watch) => {
      let G = null, ctx = null, calls = 0;
      const st = { rnd: {}, hires: 0, bad: [], fnCalls: 0, staffHires: 0, capStory: 0, called: {} };
      const r = run(1000, days, 'all', { script, scoutBot, resolve: 'roll',
        // (P2) 게시판·출격 중 capStory 영입 의뢰 (스카우팅 판은 대장 영입 이벤트 — 한 번도 없어야 함)
        onDay(g) { if (g.state.scoutRule && (g.state.contracts.some((c) => c.capStory) || g.state.missions.some((mi) => mi.contract.capStory))) st.capStory++; },
        onStart(g, c) {
          G = g; ctx = c;
          if (!watch) return;
          const r0 = c.Math.random;
          c.Math.random = () => { calls++; return r0(); };
          FN.forEach((name) => {
            const f = g[name];
            g[name] = function (...a) {
              const c0 = calls, p = name === 'scoutHire' ? JSON.parse(JSON.stringify(this.scoutFind(a[0]) || null)) : null;
              const out = f.apply(this, a);
              st.fnCalls++;
              st.called[name] = (st.called[name] || 0) + 1;
              if (name === 'scoutHireStaff' && out) st.staffHires++;
              if (calls !== c0) st.rnd[name] = (st.rnd[name] || 0) + calls - c0;
              if (p && out) {
                st.hires++;
                const t = this.traitsOf(out);
                if (out.gv !== p.gv || JSON.stringify(t) !== JSON.stringify(p.traits) || out.name !== p.name || out.level !== p.level || out.cls !== p.cls
                  || (out.adv || null) !== p.adv || (out.master || null) !== p.mst || out.morale !== p.morale || out.origin !== p.origin) st.bad.push(`${p.key}:${p.name}`);
              }
              return out;
            };
          });
        } });
      return { G, ctx, r, st };
    };
    const out = [];
    // 1. base 봇 120일: 영입·스카우트·뒷조사가 실제로 일어나고, 그동안 스카우트 함수가 세계 난수를 부르지 않는다
    const A = game(SCOUT, 'base', 120, true), s = A.G.state, J = A.r.scout;
    check(s.scoutRule === 1 && !!J && J.bot === 'base', 'scout: SCOUT_KNOBS on bundle makes a scouting game with a scout JSON block');
    check(J && J.hire >= 5 && J.n.fill >= 5 && J.n.send >= 5 && J.n.inspect >= 1 && J.lastFill > 0, 'scout: base bot hires, sends scouts and inspects', JSON.stringify(J && J.n));
    check(!Object.keys(A.st.rnd).length, 'scout: no Math.random in scout functions during the bot game', JSON.stringify(A.st.rnd));
    check(A.st.hires === J.hire && !A.st.bad.length, 'scout: hired mercs = prospects (gv, traits, promotion branch, name, level, morale, origin)', `${A.st.hires} hires, bad ${A.st.bad.join(',')}`);
    check(!s.mercs.some((m) => m.role === 'unit' && !m.hero && !m.elite && !m.hcls && m.gv == null), 'scout: every ordinary unit has a growth value');
    // 카드 펼침 (화면 전용): 세계 난수·nextId·명단을 건드리지 않는다
    {
      let calls = 0; const r0 = A.ctx.Math.random; A.ctx.Math.random = () => { calls++; return r0(); };
      const id = s.nextId, n = s.mercs.length;
      s.scout.list.forEach((p) => A.G.prospectPreview(p));
      A.ctx.Math.random = r0;
      check(calls === 0 && s.nextId === id && s.mercs.length === n, 'scout: card preview uses no Math.random and keeps nextId / roster', `${calls} calls`);
    }
    // 같은 주 다시 만들어도 같은 지원자 (이번 주 본거지 지원자의 진실이 그대로 — 영입된 칸은 다시 생긴다)
    {
      const home = s.scout.list.filter((p) => p.src === 'home');
      A.G.scoutWeekly();
      const again = new Map(s.scout.list.filter((p) => p.src === 'home').map((p) => [p.seed, truth(p)]));
      check(home.length > 0 && home.every((p) => again.get(p.seed) === truth(p)), 'scout: re-running scoutWeekly in the same week gives the same applicants', `${home.length} home applicants`);
    }
    // 저장 왕복 (봇 판의 localStorage 는 버리는 대역 — 끝에서만 진짜 저장소로 바꾼다)
    {
      const store = new Map();
      A.ctx.localStorage = { setItem(k, v) { store.set(k, String(v)); }, getItem(k) { return store.has(k) ? store.get(k) : null; }, removeItem(k) { store.delete(k); } };
      check(reload(A.G) && A.G.state.scoutRule === 1 && A.G.state.scout && A.G.state.scout.list.length === s.scout.list.length, 'scout: save / load round trip keeps s.scout');
    }
    // (P1.5) 길드 스태프: s.staff 판이고 JSON 에 scout.staff, 봇 고용 = 게임 기록, 상한·효과 있는 역할·열린 자리만 (저장 왕복은 위 reload 가 s 전체를 견줌)
    {
      const S = J && J.staff, cap = V(A.ctx, 'SCOUT_RULES.staff.botCap'), live = V(A.ctx, 'SCOUT_RULES.staff.live');
      check(!!s.staff && !!S && S.hires === A.st.staffHires && S.n === Object.keys(s.staff).length, 'scout: staff game has s.staff and a scout.staff JSON block (hires = scoutHireStaff calls)', JSON.stringify(S));
      check(S && S.maxN <= cap && Object.keys(s.staff).every((k) => live.includes(k) && A.G.staffSeatOpen(k)) && s.scout.staffCards.every((c) => live.includes(c.role)),
        'scout: staff bot stays under botCap, staff only in live roles with an open seat, cards only for live roles', `${S && S.maxN}/${cap} ${Object.keys(s.staff).join(',')}`);
      check(S && S.wageSum >= 0 && A.G.paydayTotal() === A.G.weeklyWageTotal() + A.G.weeklyUpkeepTotal() + A.G.backPayTotal() + A.G.staffWageTotal(), 'scout: paydayTotal includes the staff wage');
    }
    out.push(`base: hire ${J.hire} (fill ${J.n.fill}, swap ${J.swap}) · send ${J.n.send} · inspect ${J.n.inspect} · refresh ${J.n.refresh} · lastFill D${J.lastFill} · gold ${A.r.gold}`
      + (J.staff ? ` · staff ${J.staff.hires} hired (max ${J.staff.maxN}, first D${J.staff.first}, inspect ${J.staff.nInspect}, wage ${J.staff.wageSum}, left ${J.staff.left})` : ''));
    // 2. 같은 시드 두 번: 같은 결과 (지원자는 소금 주사위, 봇은 난수 없음)
    const B = game(SCOUT, 'base', 120, false);
    check(JSON.stringify(B.r) === JSON.stringify(A.r), 'scout: the same seed twice gives the same game');
    // 3. fill 봇: 스카우트·뒷조사 없이 채우기만
    const F = game(SCOUT, 'fill', 120, false), JF = F.r.scout;
    check(JF && JF.bot === 'fill' && JF.n.send === 0 && JF.n.inspect === 0 && JF.swap === 0 && JF.n.fill >= 5, 'scout: fill bot only fills (no scouts, inspections or swaps)', JSON.stringify(JF && JF.n));
    out.push(`fill: hire ${JF.hire} · refresh ${JF.n.refresh} · lastFill D${JF.lastFill} · gold ${F.r.gold}`);
    // 4. 끈 판 (시험판 조합): s.scout·s.scoutRule 도, JSON 의 scout 도 없다
    const O = game(OFF, 'base', 60, false);
    check(!O.G.state.scout && !O.G.state.scoutRule && !('scout' in O.r), 'scout: the switch-off game has no s.scout, no s.scoutRule and no scout JSON');
    check(!O.G.state.staff && !('staff' in O.G.state), 'scout: the switch-off game has no s.staff');
    // 5. (P1.5) 스태프만 끈 짝 (c0): 스카우팅 판이지만 s.staff·scout.staff 가 없다
    const Z = game(C0, 'base', 60, false);
    check(Z.G.state.scoutRule === 1 && !('staff' in Z.G.state) && Z.r.scout && !('staff' in Z.r.scout) && Z.G.paydayTotal() === Z.G.weeklyWageTotal() + Z.G.weeklyUpkeepTotal() + Z.G.backPayTotal(),
      'scout: the staff-off pair (c0) is a scouting game without s.staff or scout.staff');
    // 6. (P2) rich 봇 200일 (§10.2 ⑤): 지부·지부 거점 스카우트·대륙 수배, 세계 난수 없음, 스태프 상한 7, capStory 의뢰 0, 결정성, 저장 왕복
    const RI = game(SCOUT, 'rich', 200, true), sr = RI.G.state, JR = RI.r.scout;
    // CR: 소문 판은 capBranchBot 이 소문 대장 지부로 거점 상한을 먼저 채울 수 있다 — 어느 봇이 열었든 지부가 열리면 된다
    check(JR && JR.bot === 'rich' && (JR.n.branch >= 1 || !!(RI.r.capRumor && RI.r.capRumor.branch.length)) && JR.branches >= 1 && JR.n.sendFar >= 1 && JR.n.hunt >= 1 && JR.sites >= 2,
      'scout: rich bot opens branches, sends scouts to branch sites and posts continent searches', JSON.stringify(JR && { n: JR.n, branches: JR.branches, sites: JR.sites }));
    check(!Object.keys(RI.st.rnd).length, 'scout: no Math.random in P2 scout functions (hunt, rivals, hero / rumour rolls, captain events) during the rich game', JSON.stringify(RI.st.rnd));
    check(['scoutHunt', 'scoutHuntArrive', 'scoutRivalRoll', 'scoutSpecials', 'capTrialDaily', 'capTrialWin', 'capTrialHit'].every((f) => RI.st.called[f] > 0), 'scout: the rich game reaches the watched P2 functions', JSON.stringify(RI.st.called));
    check(JR && JR.staff && JR.staff.maxN <= 7, 'scout: rich bot staff cap 7', JR && JR.staff && String(JR.staff.maxN));
    check(A.st.capStory === 0 && RI.st.capStory === 0, 'scout: no capStory recruitment contract on the board or out on a mission in scouting games', `${A.st.capStory} / ${RI.st.capStory} days`);
    // (§6.4.2) 영입 시험: 멈춤 없는 합류는 모두 마지막 시험을 통과한 날 (jAt === tClr), 방문 → 합류 최소 2일 (단계는 하루에 하나), 60일 넘게 열린 시험 없음
    check(JR && JR.capEvent.mode === 'trial' && JR.capEvent.joined >= 1 && JR.capEvent.same + JR.capEvent.heldJoin.length === JR.capEvent.joined && JR.capEvent.days.every((d) => d >= 2) && JR.capEvent.stuck === 0,
      'scout: captains join on the day they clear the final recruitment trial', JSON.stringify(JR && JR.capEvent));
    {
      const store = new Map();
      RI.ctx.localStorage = { setItem(k, v) { store.set(k, String(v)); }, getItem(k) { return store.has(k) ? store.get(k) : null; }, removeItem(k) { store.delete(k); } };
      const keep = JSON.stringify([sr.scout, sr.branches, sr.staff]);
      check(reload(RI.G) && JSON.stringify([RI.G.state.scout, RI.G.state.branches, RI.G.state.staff]) === keep, 'scout: save / load round trip keeps s.scout (sites, news, waits), s.branches and s.staff');
    }
    // 전속상인 명인: 상점 최대 등급만 +1, 의뢰 전리품 등급 shopMaxTier 는 그대로 (§13 — 보상 인상 금지)
    {
      const G = RI.G, s2 = G.state, keep = s2.staff.merchant, t0 = G.shopMaxTier(), f0 = s2.facilities.forge;
      s2.facilities.forge = Math.max(1, f0);
      s2.staff.merchant = { name: '시험', look: {}, g: 2, wage: 550, origin: null, day: s2.day, from: 'home' };
      const t1 = G.shopMaxTier(), shown = G.shopTierShown();
      if (keep) s2.staff.merchant = keep; else delete s2.staff.merchant;
      s2.facilities.forge = f0;
      check(t1 === G.shopMaxTier() && shown === Math.min(5, t1 + 1), 'scout: merchant master raises only the shop tier (shopTierShown), not shopMaxTier (contract loot tier)', `${t0}/${t1}/${shown}`);
    }
    const RJ = game(SCOUT, 'rich', 200, false);
    check(JSON.stringify(RJ.r) === JSON.stringify(RI.r), 'scout: the same seed twice gives the same rich game');
    const med = (a) => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.floor((b.length - 1) / 2)] : '-'; };
    out.push(`rich: branches ${JR.branches} · sites ${JR.sites} · sendFar ${JR.n.sendFar} · hunt ${JR.n.hunt} · hero found ${JR.hero.found} · cap joins ${JR.capEvent.joined}`
      + ` (trial median ${med(JR.capEvent.days)}d · relaxed wins ${JR.capEvent.rx}/${JR.capEvent.wins} · fails ${JR.capEvent.fails}) · gold ${RI.r.gold}`);
    // 7. (P2) fillr 봇: 채우기·다시 수소문만
    const FR = game(SCOUT, 'fillr', 120, false), JFR = FR.r.scout;
    check(JFR && JFR.bot === 'fillr' && JFR.n.send === 0 && JFR.n.inspect === 0 && JFR.swap === 0 && JFR.n.branch === 0 && JFR.n.fill >= 5, 'scout: fillr bot only fills and re-searches', JSON.stringify(JFR && JFR.n));
    return out.join(' · ');
  },
  // CR: 대장 영입 소문 → 지부 (봇 판 위의 불변식 — 엔진 단위 검사는 tools/sim/cap_rumor_test.js)
  'captain-rumor'() {
    const pre = 'var UNIT_KNOBS = {"on":true};\nvar PACE_KNOBS = {"on":true};\n';
    const BASIC = makeScript([], ''), SCOUT = makeScript([], `${pre}var SCOUT_KNOBS = {"on":true};\n`);
    const FN = ['capRumorRoll', 'capRumorFound', 'capRumorStep', 'capContact', 'capRumorScoutRoll', 'capRumorInfo', 'capRumorMapLines', 'capRumorPins'];
    const game = (script, scoutBot, watch) => {
      let G = null, ctx = null, calls = 0;
      const st = { rnd: {}, met: [], perDay: {}, cardLeak: [] };
      const r = run(1000, 200, 'all', { script, scoutBot, resolve: 'roll',
        onDay(g) {
          const s = g.state, home = V(ctx, 'homeProvince()');
          Object.entries(s.captains).forEach(([k, cs]) => {
            if (cs.rumor === s.day) st.perDay[s.day] = (st.perDay[s.day] || 0) + 1;
            // 연락한 날: 그 영지 자체의 지부·본거지였나 (아니면 막힌 영지의 같은 지역 — 판정은 엔진 검사 tools/sim/cap_rumor_test.js 7절)
            if (cs.met === s.day && !st.met.some((m) => m.k === k)) st.met.push({ k, day: s.day, own: !!s.branches[cs.loc] || cs.loc === home });
          });
          // CR 검토: 보이는 대장 카드의 조건 줄(맞수 줄 포함)·떠남 까닭에 그날 숨은 대장의 이름이 없다 (5일마다 — 읽기만)
          if (watch && s.day % 5 === 0) {
            const hid = Object.keys(s.captains).filter((k) => g.capHidden(k)).map((k) => [k, V(ctx, `CAPTAINS.${k}.name`)]);
            Object.entries(s.captains).forEach(([k, cs]) => {
              if (g.capHidden(k)) return;
              const txt = (cs.status === 'challenge' ? (g.challengeOf(k) || { conds: [] }).conds.map((c) => c.text).join(' ') : '') + ' ' + (cs.why || '');
              hid.forEach(([h, n]) => { if (h !== k && txt.includes(n)) st.cardLeak.push(`${k}>${h}@${s.day}`); });
            });
          }
        },
        onStart(g, c) {
          G = g; ctx = c;
          if (!watch) return;
          const r0 = c.Math.random;
          c.Math.random = () => { calls++; return r0(); };
          FN.forEach((name) => {
            const f = g[name];
            g[name] = function (...a) { const c0 = calls, out = f.apply(this, a); if (calls !== c0) st.rnd[name] = (st.rnd[name] || 0) + calls - c0; return out; };
          });
        } });
      return { G, ctx, r, st };
    };
    const out = [];
    [['basic', BASIC, null], ['scout', SCOUT, 'base']].forEach(([tag, script, bot]) => {
      const A = game(script, bot, true), s = A.G.state, caps = s.captains;
      check(s.capRumor === 1 && !!A.r.capRumor, `captain-rumor ${tag}: rumour rule on, JSON capRumor block`);
      const phase = V(A.ctx, 'CAPTAIN_PHASES').flatMap((ph) => A.G.phaseCaptains(ph));
      const came = phase.filter((k) => ['pursuing', 'joined'].includes(caps[k].status) && !caps[k].known && caps[k].met != null);
      const bad = came.filter((k) => !(caps[k].ready < caps[k].rumor && caps[k].rumor < caps[k].met));
      check(came.length >= 1 && !bad.length, `captain-rumor ${tag}: every visiting phase captain went ready < rumour < contact`, JSON.stringify(bad.map((k) => [k, caps[k].ready, caps[k].rumor, caps[k].met])));
      check(Object.values(A.st.perDay).every((n) => n <= 1), `captain-rumor ${tag}: at most one rumour a day`, JSON.stringify(A.st.perDay));
      check(!Object.keys(A.st.rnd).length, `captain-rumor ${tag}: rumour rolls, scout rolls, contact and screen reads use no Math.random`, JSON.stringify(A.st.rnd));
      // 소문 전 대장의 이름은 일지에 없다 (부장으로 나간 대장 — 속삭임 소식이 세력 영웅으로 부른다 — 과 옛 규칙 대장은 뺀다)
      const tbCaps = new Set(((s.tiebreak && s.tiebreak.heroes) || []).map((h) => h.cap).filter(Boolean)), leak = [];
      phase.forEach((k) => {
        const cs = caps[k];
        if (cs.known || tbCaps.has(k) || cs.status === 'foe') return;
        // 대장 이름을 품은 고유명(옛 명소 이름 「크림슨의 보물섬」 등 — L19 뒤로는 「붉은 돛의 보물섬」)은 대장을 부르는 말이 아니다 — 「칭호 이름」이나 이름 + 조사로 본다
        const first = cs.rumor != null ? cs.rumor : Infinity, N = V(A.ctx, `CAPTAINS.${k}.name`), T = V(A.ctx, `CAPTAINS.${k}.title`);
        const re = new RegExp(`${T} ${N}|${N}(이|가|은|는|을|를|에게|과|와)[ .,—]`);
        s.log.forEach((l) => { if (l.day < first && re.test(String(l.text))) leak.push(`${k}@${l.day}`); });
      });
      check(!leak.length, `captain-rumor ${tag}: no captain name in the log before its rumour`, leak.slice(0, 6).join(' '));
      check(!A.st.cardLeak.length, `captain-rumor ${tag}: no hidden captain name on a visible card (conditions, rival line) or in cs.why`, A.st.cardLeak.slice(0, 6).join(' '));
      const B2 = game(script, bot, false);
      check(JSON.stringify(B2.r) === JSON.stringify(A.r), `captain-rumor ${tag}: same seed twice, same game`);
      out.push(`${tag}: came ${came.length} · rumour days ${Object.keys(A.st.perDay).length} · bot branches ${(A.r.capRumor.branch || []).length} · contact at own province ${A.st.met.filter((m) => m.own).length}/${A.st.met.length}`);
    });
    return out.join(' · ');
  },
  // 마리솔·오스윈 3장 (주인 12-05 「켜」, js/game.js heroCh3Mark·heroTwo·heroNextCap): rule 8 이상 영웅 개편 판은 판 표시 s.heroCh3 로 세 장 —
  // 다른 영웅과 같은 장 색인 0·1·2·3 (상한 10/15/20/60, 3장에서 스킬 강화), 3장이 마지막 장(특별한 전투). rule 5 판은 2장 그대로 (idx2).
  // 3장 끔 시절의 rule 8 저장: 불러올 때 이미 2장을 마친 영웅만 옛 2장 체계(hs.two — 색인 3·상한 60·강화 유지, 3장은 덤 이야기), 2장 전 영웅은 세 장으로.
  // 상한 안내(heroNextCap)는 덤 3장이 남은 Lv60 영웅에게 「이야기 필요」라고 하지 않는다. 저장 왕복 뒤에도 그대로
  'hero-ch3'() {
    const { G, ctx } = freshGame(mulberry(9500), { pace: true, gate: true });
    const s = G.state, HP = V(ctx, 'HERO_PACE');
    s.paceRule = Math.max(s.paceRule, 8);
    if (!G.heroPace()) return 'skipped (HERO_KNOBS turned the hero rework off)';
    if (!HP.ch3) return 'skipped (HERO_KNOBS turned chapter 3 off)';
    const hire = (key, ch, level) => {
      const m = G.makeHero(key), gs = G.state;
      gs.mercs.push(m); m.joinLv = 0;   // 예비 인원 (용병단 정원은 이 시험과 무관 — 불러오기의 normalizeCompanies 가 옮기지 않게)
      gs.heroes[key].hired = true; gs.heroes[key].ch = ch;
      while (m.level < level) G.levelUp(m, true);
      return m;
    };
    const row = (m) => { const ch = G.heroCh(m); return `${ch}:${G.heroIdx(m)}/${G.levelCap(m)}/${G.heroNextCap(m) || '-'}/${G.heroActs(m)[0].name}`; };
    const out = [];
    // 1. 새 판 (표시 있음)
    delete s.heroCh3; G.heroCh3Mark();
    check(s.heroCh3 === 1 && G.heroChapters('marisol').length === 3 && G.heroChapters('oswin').length === 3, 'hero-ch3: rule 8 game is marked, Marisol/Oswin have 3 chapters');
    const ma = hire('marisol', 0, 1), seen = [];
    for (let ch = 0; ch <= 3; ch++) { s.heroes.marisol.ch = ch; seen.push(row(ma)); }
    check(seen.join(' ') === `0:0/${HP.caps[0]}/${HP.caps[1]}/권총 사격 1:1/${HP.caps[1]}/${HP.caps[2]}/권총 사격 2:2/${HP.caps[2]}/${HP.caps[3]}/권총 사격 3:3/${HP.caps[3]}/-/쌍권총`,
      'hero-ch3: Marisol index/cap/next cap/basic skill per chapter like the 3-chapter heroes', seen.join(' '));
    out.push(`new ${seen.join(' ')}`);
    const st = (ch) => G.specialBattle({ story: { hero: 'marisol', ch } });
    check(!st(1) && st(2), 'hero-ch3: chapter 3 (index 2) is the last-chapter special battle, chapter 2 no longer');
    s.heroes.marisol.ch = 2; while (ma.level < 60) G.levelUp(ma, true);
    check(G.levelCap(ma) === HP.caps[2] && G.atCap(ma) && G.heroNextCap(ma) === HP.caps[3], 'hero-ch3: at the chapter-2 cap the card asks for the story');
    G.completeStory({ hero: 'marisol', ch: 2 });
    const done = s.log[0].text;
    check(s.heroes.marisol.ch === 3 && /스킬 강화/.test(done) && ma.title === '바다를 되찾은 선장' && G.heroNextCap(ma) === null, 'hero-ch3: chapter 3 completes with the skill upgrade and the new title', done);
    const chosen = G.applyChoice('marisol', 2, 1);
    check(chosen && chosen.lines.length >= 1, 'hero-ch3: chapter 3 choice applies');
    check(reload(G) && G.state.heroCh3 === 1 && G.heroChapters('marisol').length === 3, 'hero-ch3: mark survives save/load');
    // 2. 3장 끔 시절의 rule 8 저장 (표시 없음): 2장을 마친 마리솔은 옛 체계, 1장만 마친 오스윈은 세 장으로
    const t = G.state;
    t.heroes.marisol.ch = 2; delete t.heroCh3;
    hire('oswin', 1, 15);
    G.save(); G.state = null;
    check(G.load(), 'hero-ch3: unmarked rule 8 save loads');
    const u = G.state, m2 = u.mercs.find((m) => m.hero === 'marisol'), o2 = u.mercs.find((m) => m.hero === 'oswin');
    check(u.heroCh3 === 1 && u.heroes.marisol.two === true && !u.heroes.oswin.two, 'hero-ch3: load marks the game and keeps finished 2-chapter heroes on the old track');
    check(G.heroIdx(m2) === 3 && G.levelCap(m2) === HP.caps[3] && G.heroActs(m2)[0].name === '쌍권총' && G.heroStoryLength(m2) === 3 && G.heroNextCap(m2) === null,
      'hero-ch3: old-track Marisol keeps end stage, cap 60 and the upgrade; her bonus chapter 3 does not hold the cap', row(m2));
    check(G.heroChapterReady(m2, 2, G.heroChapters('marisol')[2]), 'hero-ch3: old-track Marisol can still take the bonus chapter 3');
    G.completeStory({ hero: 'marisol', ch: 2 });
    check(!/스킬 강화/.test(u.log[0].text) && G.heroIdx(m2) === 3, 'hero-ch3: bonus chapter 3 does not announce the upgrade again', u.log[0].text);
    check(G.heroIdx(o2) === 1, 'hero-ch3: Oswin before chapter 2 keeps index 1');
    G.completeStory({ hero: 'oswin', ch: 1 });
    check(G.heroIdx(o2) === 2 && G.levelCap(o2) === Math.max(HP.caps[2], o2.joinLv || 0) && !/스킬 강화/.test(u.log[0].text), 'hero-ch3: Oswin on the 3-chapter track reaches index 2 after chapter 2', row(o2));
    out.push(`old save: marisol ${row(m2)} oswin ${row(o2)}`);
    // 3. rule 5 판: 표시 없음 — 2장 그대로 (idx2)
    const { G: G5 } = freshGame(mulberry(9501), { pace: true, gate: true });
    G5.state.paceRule = 5; delete G5.state.heroCh3; G5.heroCh3Mark();
    const s5 = G5.state, m5 = G5.makeHero('marisol');
    s5.mercs.push(m5); m5.joinLv = 0; s5.heroes.marisol.ch = 2;
    check(!s5.heroCh3 && G5.heroChapters('marisol').length === 2 && G5.heroIdx(m5) === 3 && G5.heroNextCap(m5) === null, 'hero-ch3: rule 5 game keeps 2 chapters (idx2)');
    out.push(`rule 5: ${G5.heroChapters('marisol').length} chapters, idx ${G5.heroIdx(m5)}`);
    return out.join(' · ');
  },
  // 승급 심사·큰 봉인 준비 (docs/plans/2026-12-04_late_growth_top_tier.md §3.3, js/game.js gateDaily · js/faction.js sealHold/sealWaitDaily)
  'seal-wait'() {
    // RANK_KNOBS 가 등급 쪽을 끈 판 (old_rank.json 등 — 심사나 봉인 준비가 없다): 볼 규칙이 없다
    { const { ctx } = freshGame(mulberry(9300), { pace: true, gate: true }); if (!V(ctx, 'RANK_PACE.exam') || !V(ctx, 'RANK_PACE.sealGate')) return 'skipped (RANK_KNOBS turned the rank side off)'; }
    const out = [];
    const fresh = (seed) => { const { G, ctx } = freshGame(mulberry(seed), { pace: true, gate: true }); G.state.pendingReports = []; return { G, ctx, s: G.state }; };
    const corner = (s, f) => { (s.cornered = s.cornered || {})[f] = { q: 0, done: s.day, how: 'quarter', cause: 'war' }; };
    const logs = (s, re) => s.log.filter((l) => re.test(l.text)).length;
    // 대장 + 대원 3 (모두 최상급 lv) 직속 용병단을 n 개 더 만든다
    const top = (G, ctx, n, lv, capLv) => {
      const caps = Object.keys(V(ctx, 'CAPTAIN_CLASSES'));
      for (let i = 0; i < n; i++) {
        const co = G.createCompany(true), c = G.makeCaptain(caps[i % caps.length], capLv);
        c.id = G.state.nextId++; c.companyId = co.id; co.leaderId = c.id; G.state.mercs.push(c);
        ['warrior', 'archer', 'cleric'].forEach((cls) => { const m = G.makeVeteran(cls, lv); m.companyId = co.id; G.state.mercs.push(m); });
      }
    };
    // 1. 승급 심사: 명성은 S 인데 심사 등급은 C. 대기 일지는 등급마다 한 번, 심사는 하루 한 칸, 대원이 떠나도 내려가지 않는다
    {
      const { G, ctx, s } = fresh(9300);
      s.rep = 100000; s.day = 40;
      check(G.repRankIndex() === 6 && G.rankIndex() === 3, 'rep S, exam rank C (F~C have no exam)', `${G.repRankIndex()} ${G.rankIndex()}`);
      G.gateDaily(); G.gateDaily();
      check(logs(s, /승급 심사/) === 1 && G.rankIndex() === 3, 'blocked: one exam-wait log line, rank stays C', `${logs(s, /승급 심사/)} ${G.rankIndex()}`);
      check(G.examStatus().rank === 'B' && G.examStatus().waiting, 'examStatus: waiting for the B exam', JSON.stringify(G.examStatus()));
      top(G, ctx, 5, 50, 46);
      // rule 8 판(rankCurve8.dwell): 실제 등급이 바로 아래 등급에 오른 날부터 dwell 일 뒤에야 심사 (B→S 직행 막기). nextDay 처럼 심사 뒤 rankMark
      const dw = G.curvePace() && G.rankCurve().dwell || 0;
      const seen = [];
      if (dw) {
        const ups = [];
        for (let d = 41; d <= 40 + 3 * dw + 5; d++) { s.day = d; const r0 = G.rankIndex(); G.gateDaily(); G.rankMark(); if (G.rankIndex() > r0) ups.push(d); }
        seen.push(...ups);
        check(ups.join(',') === [40 + dw, 40 + 2 * dw, 40 + 3 * dw].join(',') && G.rankIndex() === 6, `rule 8: one exam step per ${dw} days (B, A, S)`, ups.join(','));
      } else {
        for (let d = 41; d <= 44; d++) { s.day = d; G.gateDaily(); seen.push(G.rankIndex()); }
        check(seen.join(',') === '4,5,6,6', 'one exam step per day (B, A, S)', seen.join(','));
      }
      const crew = s.mercs.filter((m) => !G.isCaptain(m) && m.level === 50);
      crew.forEach((m) => { m.companyId = null; });
      G.gateDaily();
      check(G.rankIndex() === 6 && s.gateRank === 6, 'the exam rank never falls (crews gone)', `${G.rankIndex()} ${s.gateRank}`);
      check(reload(G), 'exam state round-trips through save/load');
      out.push(`exam C->${seen.join('>')}${dw ? ` (days, dwell ${dw})` : ''}, log ${logs(s, /승급 심사/)}`);
    }
    // 2. 큰 봉인 준비: 준비 전에 북부·엘프가 몰린다 → 둘 다 버틴다 (한 번만 알림), 버티는 봉인은 「깨어날 큰 재앙」이라 100일 속삭임 판정은 건너뛴다,
    //    저장 왕복 뒤 날짜 뒷문(300일 뒤)에 깨진다
    {
      const { G, ctx, s } = fresh(9301);
      let backstop = V(ctx, 'RANK_PACE.sealGate.backstopDay');
      s.day = 60; corner(s, 'north'); G.breakSeal(G.sealByKey('frosttomb'), 'north');
      corner(s, 'elves'); G.breakSeal(G.sealByKey('root'), 'elves');
      G.breakSeal(G.sealByKey('frosttomb'), 'north');   // 반란 길처럼 날마다 다시 불러도 겹치지 않는다
      check(!s.calamity && !(s.calamityLog || []).length && !(s.seals || {}).frosttomb, 'not ready: the great seal holds', JSON.stringify(s.seals || {}));
      check(s.sealWait && s.sealWait.key === 'frosttomb' && s.sealWait.day === 60 && (s.sealWait.more || []).map((x) => x.key).join() === 'root', 'sealWait records the first seal, the second in more', JSON.stringify(s.sealWait));
      check(logs(s, /봉인이 위태롭지만 버팁니다: 지키던/) === 1 && logs(s, /봉인이 위태롭지만 버팁니다/) === 2, 'one 「봉인이 위태롭지만 버팁니다」 line per held seal', logs(s, /버팁니다/));
      check(s.pendingReports.filter((r) => r.special === 'news' && r.title === '봉인이 버팁니다').length === 1, 'one 「봉인이 버팁니다」 news card', s.pendingReports.map((r) => r.title).join('|'));
      for (let d = 100; d <= 140; d++) { s.day = d; G.sealWaitDaily(); G.tiebreakDaily(); }
      check(s.tiebreak && s.tiebreak.skip === 100 && s.sealWait && !s.sealReady, 'a held great seal blocks the whisper like a risen calamity (skip on day 100); the seal still holds', JSON.stringify({ tb: s.tiebreak, w: !!s.sealWait }));
      check(reload(G), 'seal wait round-trips through save/load');
      const S2 = G.state;
      if (backstop == null) {   // 기본은 뒷문 없음 (주인 12-05): 아주 늦어도 준비 전에는 버틴다. 그 뒤 시험용 뒷문 300 으로 옛 길도 본다
        S2.day = 900; G.sealWaitDaily();
        check(!!S2.sealWait && !S2.calamity && !S2.sealReady, 'no backstop (null): still holds on day 900', JSON.stringify({ w: !!S2.sealWait, r: S2.sealReady }));
        V(ctx, 'RANK_PACE.sealGate.backstopDay = 300'); backstop = 300;
      }
      S2.day = backstop; G.sealWaitDaily();
      check(!!S2.sealWait && !S2.calamity, `holds on day ${backstop}`);
      S2.day = backstop + 1; G.sealWaitDaily();
      check(S2.calamity === 'dead' && !S2.sealWait && S2.sealReady && S2.sealReady.by === 'backstop' && S2.sealReady.day === backstop + 1, 'backstop: breaks the day after backstopDay', JSON.stringify({ c: S2.calamity, r: S2.sealReady }));
      check(S2.seals.frosttomb.result === 'rise' && S2.seals.root.result === 'resonance', 'first seal rises, the second resonates (as on one day before)', JSON.stringify(S2.seals));
      G.sealWaitDaily(); G.breakSeal(G.sealByKey('frosttomb'), 'north');
      check(S2.calamityLog.length === 1, 'no double break', S2.calamityLog.length);
      G.tiebreakDaily();
      check(S2.tiebreak && S2.tiebreak.skip === 100 && !S2.tiebreak.f, 'whisper stays skipped', JSON.stringify(S2.tiebreak));
      out.push(`hold 60 (+root) -> backstop ${S2.sealReady.day} ${S2.calamity}`);
    }
    // 3. 길드가 준비되면 (등급 S + 최상급 용병단 조항) 그다음 날 깨진다. 준비는 한 번 정해지면 대원이 떠나도 그대로
    {
      const { G, ctx, s } = fresh(9302);
      V(ctx, 'LEVEL_PACE.rankCurve8 && (LEVEL_PACE.rankCurve8.dwell = 0)');   // 봉인 준비만 보는 시험 — rule 8 등급 체류(1번에서 봄)는 끈다
      s.day = 80; corner(s, 'north'); G.breakSeal(G.sealByKey('frosttomb'), 'north');
      s.rep = 100000; top(G, ctx, 5, 55, 46);
      for (let d = 81; d <= 83; d++) { s.day = d; G.gateDaily(); }
      check(G.rankIndex() === 6 && !!s.sealWait, 'rank S after three exam days, the seal still held (checked once a day)', `${G.rankIndex()}`);
      s.mercs.filter((m) => !G.isCaptain(m) && m.level === 55).slice(0, 1).forEach((m) => { m.level = 50; });   // 한 용병단만 평균 53.3 — 조항(3개 52 · 5개 50)은 그대로 찬다
      s.day = 84; G.sealWaitDaily();
      check(s.calamity === 'dead' && s.sealReady && s.sealReady.by === 'guild' && s.sealReady.day === 84, 'guild ready: the held seal breaks that day', JSON.stringify({ c: s.calamity, r: s.sealReady }));
      s.mercs.filter((m) => !G.isCaptain(m)).forEach((m) => { m.companyId = null; });
      check(G.sealReady() && s.sealReady.day === 84, 'readiness stays once set (crews gone)', JSON.stringify(s.sealReady));
      s.day = 100; G.tiebreakDaily();
      check(s.tiebreak && s.tiebreak.skip === 100, 'whisper skipped on day 100 (a great calamity rose)', JSON.stringify(s.tiebreak));
      out.push(`hold 80 -> guild ready ${s.sealReady.day} ${s.calamity}`);
    }
    // 4. sealGate.tbWait 을 켜면 속삭임 판정이 준비를 기다리고, 창은 준비된 날부터 (같은 길이). 기본(끔)은 3번처럼 옛 창 그대로
    {
      const { G, ctx, s } = fresh(9303);
      V(ctx, 'LEVEL_PACE.rankCurve8 && (LEVEL_PACE.rankCurve8.dwell = 0)');   // 봉인 준비만 보는 시험 — rule 8 등급 체류(1번에서 봄)는 끈다
      V(ctx, 'RANK_PACE.sealGate.tbWait = true');
      for (let d = 100; d <= 140; d++) { s.day = d; G.sealWaitDaily(); G.tiebreakDaily(); }
      check(!s.tiebreak && !s.sealReady, 'tbWait: no whisper decision before readiness', JSON.stringify(s.tiebreak));
      s.rep = 100000; top(G, ctx, 5, 55, 46);
      for (let d = 150; d <= 152; d++) { s.day = d; G.gateDaily(); }
      s.day = 160; G.sealWaitDaily(); G.tiebreakDaily();
      const W = V(ctx, 'WORLD.tiebreaker.rules.window');
      check(s.sealReady && s.sealReady.day === 160 && s.tiebreak && s.tiebreak.at >= 160 && s.tiebreak.at <= 160 + W[1] - W[0], 'whisper window starts on the ready day', JSON.stringify({ r: s.sealReady, tb: s.tiebreak }));
      out.push(`ready 160 -> whisper at ${s.tiebreak && s.tiebreak.at}`);
    }
    // 5. 봉인의 속삭임 붕괴(발동 180일 뒤)도 준비를 기다린다: 준비 전에는 「무너져 내렸다」 소식도, 버팀도 없다. 준비되면 그날 붕괴 → 큰 재앙
    {
      const { G, ctx, s } = fresh(9304);
      V(ctx, 'LEVEL_PACE.rankCurve8 && (LEVEL_PACE.rankCurve8.dwell = 0)');   // 봉인 준비만 보는 시험 — rule 8 등급 체류(1번에서 봄)는 끈다
      s.day = 100; G.fireTiebreak();
      const tb = s.tiebreak, CO = V(ctx, 'WORLD.tiebreaker.rules.collapse');
      if (check(tb && tb.f && CO, 'whisper fired (collapse rule present)', JSON.stringify(tb))) {
        s.day = tb.day + CO.after; G.tiebreakUpkeep(tb);
        const N = V(ctx, 'WORLD.tiebreaker.news.collapse');
        check(!tb.collapsed && !s.sealWait && !s.calamity && !logs(s, new RegExp(N.title)) && !logs(s, /버팁니다/), 'not ready: no collapse news, no held seal', JSON.stringify({ c: tb.collapsed, w: s.sealWait, cal: s.calamity }));
        s.rep = 100000; top(G, ctx, 5, 55, 46);
        for (let d = 1; d <= 3; d++) { s.day = tb.day + CO.after + d; G.gateDaily(); }
        s.day++; G.sealWaitDaily(); G.tiebreakUpkeep(tb);
        check(tb.collapsed === s.day && !!s.calamity && logs(s, new RegExp(N.title)) === 1 && !logs(s, /버팁니다/), 'ready: the collapse breaks the seal that day', JSON.stringify({ c: tb.collapsed, cal: s.calamity, r: s.sealReady }));
        out.push(`whisper ${tb.f} collapse waits -> ${tb.collapsed} ${s.calamity}`);
      }
    }
    return out.join(' · ');
  },
  // 시설 쪽 새 규칙 (docs/plans/2026-12-04_late_growth_top_tier.md §7, js/data.js FACILITY_TUNING): paceRule 3 판은 새 표, 2(등급 쪽까지만) 판은 옛 표 그대로 —
  // 저장 왕복 뒤에도. 침상·승급비·출정 피로·부상/사망 배율·선배 지도 기준을 숙소 5·병영 4·훈련장 5·의무실 5 에서 본다
  'pace-facilities'() {
    const { G, ctx } = freshGame(mulberry(9400), { pace: true, gate: true });
    const P = V(ctx, 'FACILITY_PACE'), O = V(ctx, 'FACILITY_TUNING');
    if (!P.dorm.bedsCo) return 'skipped (FACILITY_KNOBS turned the facility side off)';
    const s = G.state, PC = V(ctx, 'PROMOTE_COST'), MC = V(ctx, 'MASTER_COST');
    Object.assign(s.facilities, { dorm: 5, barracks: 4, training: 5, infirmary: 5 });
    const look = () => [G.capacity(), G.promoteCost(1), G.promoteCost(2), G.marchFatigue(5), G.infirmaryCut('injury'), G.infirmaryCut('death'), G.mentorPar() === G.parLevel()].join(',');
    const nCo = G.maxCompanies(), k = (T, key) => 1 - T.infirmary[key] * 5;
    const want = (T) => [Math.max(T.dorm.beds[0] + T.dorm.beds[1] * 5, T.dorm.bedsCo ? T.dorm.bedsCo[0] + T.dorm.bedsCo[1] * 5 + T.dorm.bedsCo[2] * nCo : 0),
      T.training.promoCut ? Math.round(PC * (1 - T.training.promoCut * 5)) : PC, T.training.promoCut ? Math.round(MC * (1 - T.training.promoCut * 5)) : MC,
      T.infirmary.march ? Math.round(45 * (1 - T.infirmary.march * 5)) : 45, k(T, 'injury'), k(T, 'death'), true].join(',');
    const out = [];
    s.paceRule = 3;
    const n3 = look();
    check(G.facPace() && n3 === want(P), 'paceRule 3: new facility table', `${n3} vs ${want(P)}`);
    check(reload(G) && G.state.paceRule === 3 && look() === n3, 'paceRule 3 survives save/load');
    out.push(`rule 3: ${n3}`);
    G.state.paceRule = 2;
    const n2 = look();
    check(!G.facPace() && n2 === want(O) && n2 !== n3, 'paceRule 2: old facility table', `${n2} vs ${want(O)}`);
    check(reload(G) && G.state.paceRule === 2 && look() === n2, 'paceRule 2 keeps the old table after save/load');
    out.push(`rule 2: ${n2}`);
    return out.join(' · ');
  },
  // 섬멸전 저장 왕복 (GPT D24 C 선행 FIX, js/faction.js annihRelink): 시드 12, 100일 왕국 섬멸전 → 저장·불러오기 → 108일 영지를 줄여 수도 보호를 풀고
  // 교단이 수도를 쥐면 annihDaily 가 왕국을 무너뜨린다. 이력(s.annihs[0])의 종결·날·패자가 현재 기록과 같아야 한다. 저장하지 않은 대조군도 같은 결과
  // 전면전 공략 보장·해방 글 (주인 결정 2026-12-10) 고정 굴림: 왕국을 46곳·적대로 몰아 전면전을 연 뒤
  // ① 선포한 날 그 수도의 길드 공략전 카드 (세계 난수 없이, 연합 세력이 의뢰주, 보통 결전 카드와 같은 보수 규칙) → 출격 가능 → 실패 귀환 → 쿨다운 뒤 다시
  // ② 맡지 않고 기한이 지나면 세력끼리 결판내지 않고(autoResolveCampaign 없음) 쿨다운 뒤 다시 ③ 재앙으로 멈춘 동안은 없음, 풀리면 다시 ④ 새 칸이 없는 옛 저장도 다음 판정에 바로
  // ⑤ 반군이 수도를 차지 → 해방 other, 첫 문장에 「반패권 연합」 없음 ⑥ 연합 세력이 차지 → 「반패권 연합의 손에」 ⑦ 길드가 넘긴 수도를 그 세력이 되찾았다가
  // 다른 세력이 다시 차지하면 길드 기록은 지워져 「바로 해방」도 other ⑧ head 가 없는 옛 해방 기록은 옛 첫 문장 그대로
  'totalwar-fixed'() {
    const out = [];
    const setup = (seed) => {
      const { G, ctx } = freshGame(mulberry(seed));
      const s = G.state;
      s.rep = 100000; s.day = 80; s.resolve = 'roll'; s.contracts = [];
      setStanding(G, 'crown', -90);
      forceProvinces(G, ctx, 'crown', 46);
      return { G, ctx, s, cap: V(ctx, 'CAPITALS').crown, TW: V(ctx, 'TW_CAP') };
    };
    const mine = (s, cap) => (c) => c.campaign && c.campaign.side === 'attack' && c.target === 'crown' && c.province === cap;
    {
      const { G, ctx, s, cap, TW } = setup(31);
      G.endingDaily();
      const tw = s.totalWar;
      if (!check(tw && tw.f === 'crown' && tw.day === 80 && !s.over, 'totalwar-fixed: total war opened on crown', JSON.stringify(tw))) return 'no total war';
      let calls = 0; const r0 = ctx.Math.random; ctx.Math.random = () => { calls++; return r0(); };
      G.twCapitalCheck();
      ctx.Math.random = r0;
      const A = s.contracts.find(mine(s, cap));
      check(TW.first <= 3 && TW.cooldown >= 1, 'totalwar-fixed: TW_CAP window within a few days', JSON.stringify(TW));
      check(A && A.campaign.twCap && s.day - tw.day <= TW.first && calls === 0, 'totalwar-fixed: card posted on the declaration day without world Math.random', `${A && A.title} calls=${calls}`);
      if (!A) return 'no card';
      const FK = V(ctx, 'FACTION_KEYS');
      check(FK.includes(A.issuer) && A.issuer !== 'crown' && G.willHire(A.issuer) && (G.war(A.issuer, 'crown') || {}).total && A.expires === s.day + 5 && A.campaign.slots >= 1,
        'totalwar-fixed: issuer is a coalition member that hires the guild, normal 5-day campaign card', `${A.issuer} exp ${A.expires}`);
      // 보수: 보통 결전 카드(offerCampaign 과 같은 campaignCard)를 같은 ★·의뢰주·난수열로 다시 만들면 같은 카드 (보수를 올리지 않는다)
      {
        const St = V(ctx, 'Stats'), fk = Object.keys(V(ctx, 'FACTIONS')), PK = V(ctx, 'PROVINCE_KEYS');
        ctx.Math.random = St.rng(St.mix(s.salt || 1, s.day, fk.indexOf('crown') + 1, fk.indexOf(A.issuer) + 1, PK.indexOf(cap) + 1, 0x747763));
        const id = s.nextId, B = G.campaignCard({ ...A.campaign, side: undefined }, cap, 'attack', A.issuer, 'crown', A.level);
        s.nextId = id; ctx.Math.random = r0;
        check(A.reward === B.reward && A.req === B.req && A.rep === B.rep && A.size === B.size, 'totalwar-fixed: reward / req / rep are the normal campaign card rules', `${A.reward}/${B.reward} req ${A.req}/${B.req} rep ${A.rep}/${B.rep}`);
      }
      G.twCapitalCheck();
      check(s.contracts.filter(mine(s, cap)).length === 1, 'totalwar-fixed: no second card while one is on the board');
      // 출격 → 실패 귀환
      const co = G.ownCompanies().find((c) => G.members(c).length && !c.missionId);
      const n0 = s.missions.length;
      G.dispatch(A.id, [{ companyId: co.id, memberIds: G.members(co).map((m) => m.id) }]);
      const mi = s.missions.find((m) => m.contract.id === A.id);
      check(s.missions.length === n0 + 1 && mi, 'totalwar-fixed: the card is dispatchable when posted (G.dispatch)');
      if (!mi) return 'not dispatched';
      s.day++; G.twCapitalCheck();
      check(!s.contracts.some(mine(s, cap)), 'totalwar-fixed: no new card while the assault is out');
      mi.chance = 0; delete mi.spec;
      s.missions = s.missions.filter((m) => m !== mi);
      G.resolveMission(mi);
      const rep = s.pendingReports.find((r) => r.quest && r.quest.id === A.id);
      check(rep && !['great', 'success'].includes(rep.outcome), 'totalwar-fixed: forced failure', rep && rep.outcome);
      const fail = s.day, seen = [];
      for (let d = 0; d <= TW.cooldown; d++) {
        if (d) s.day++;
        G.twCapitalCheck();
        seen.push(s.contracts.some(mine(s, cap)) ? 1 : 0);
      }
      const B = s.contracts.find(mine(s, cap));
      check(seen.join('') === `${'0'.repeat(TW.cooldown)}1` && B && B.id !== A.id && B.campaign.twCap, 'totalwar-fixed: re-posted exactly TW_CAP.cooldown days after the failed return', `${fail}: ${seen.join('')}`);
      out.push(`post@${tw.day} fail@${fail} repost@${s.day}`);
      // 맡지 않고 기한이 지남: 세력끼리 결판내지 않는다
      let auto = 0; const ar = G.autoResolveCampaign;
      G.autoResolveCampaign = function (cp, p) { if (cp.twCap) auto++; return ar.call(this, cp, p); };
      s.day = B.expires + 1;
      G.worldDaily();
      G.autoResolveCampaign = ar;
      check(!auto && !s.contracts.some((c) => c.id === B.id), 'totalwar-fixed: an expired guaranteed card leaves the board without a faction battle', `auto=${auto}`);
      if (!s.over && s.totalWar === tw && !tw.end) {
        s.contracts = s.contracts.filter((c) => !mine(s, cap)(c));
        const ex = s.day; seen.length = 0;
        for (let d = 0; d <= TW.cooldown; d++) { if (d) s.day++; G.twCapitalCheck(); seen.push(s.contracts.some(mine(s, cap)) ? 1 : 0); }
        check(seen.join('') === `${'0'.repeat(TW.cooldown)}1`, 'totalwar-fixed: re-posted TW_CAP.cooldown days after expiry', `${ex}: ${seen.join('')}`);
        // 재앙으로 멈춘 동안은 없음
        s.contracts = s.contracts.filter((c) => !mine(s, cap)(c)); tw.capBusy = false; tw.capNext = s.day;
        tw.paused = s.day;
        for (let d = 0; d < 6; d++) { s.day++; G.twCapitalCheck(); }
        check(!s.contracts.some(mine(s, cap)), 'totalwar-fixed: no card while the war is paused by a calamity');
        tw.paused = null; G.twCapitalCheck();
        check(s.contracts.some(mine(s, cap)), 'totalwar-fixed: card back as soon as the pause lifts');
        // 옛 저장: tw.capNext·capBusy 없음 → 불러온 뒤 첫 판정에 바로 한 장
        s.contracts = s.contracts.filter((c) => !mine(s, cap)(c)); delete tw.capNext; delete tw.capBusy;
        const store = new Map();
        ctx.localStorage = { setItem(k, v) { store.set(k, String(v)); }, getItem(k) { return store.has(k) ? store.get(k) : null; }, removeItem(k) { store.delete(k); } };
        check(reload(G), 'totalwar-fixed: save / load round trip of an old-style total war');
        G.state.day++; G.twCapitalCheck();
        check(G.state.contracts.some(mine(G.state, cap)), 'totalwar-fixed: an old save without the new fields gets a card at once');
      } else check(false, 'totalwar-fixed: the war lived through the expiry day', `${s.over}`);
    }
    // ⑤ 반군이 수도를 차지 → 해방 other, 첫 문장은 연합이 아니라 중립
    {
      const { G, ctx, s, cap } = setup(32);
      G.endingDaily();
      const rb = s.totalWar && G.triggerRebellion('crown', 'world', mulberry(5));
      if (check(rb, 'totalwar-fixed: crown rebellion during the total war')) {
        s.provinces[cap].control = 1;
        G.changeControl(cap, -10, rb.cult);
        check(G.owner(cap) === rb.cult, 'totalwar-fixed: rebels take the protected capital (capitalOpenTo)', G.owner(cap));
        s.pendingReports = [];
        G.endingDaily();
        const e = s.ending, first = e ? G.endingView(e).lines[0] : '';
        check(e && e.key === 'liberation' && e.cause === 'other' && e.head === 'fell' && !first.includes('반패권 연합') && first.includes('함락')
          && G.endingView(e).lines[0].includes(V(ctx, 'FACTIONS')[rb.cult].name), 'totalwar-fixed: rebel capture -> liberation other, neutral first sentence naming the rebels', first);
        check(first.includes('깃발은 그 자리에 없었지만') && !first.includes('뒤를 따랐'), 'totalwar-fixed: a rebel fall uses the otherFell cause (the guild did not follow the rebels)', first);
        out.push(`rebels: ${first.slice(0, 60)}…`);
      }
    }
    // ⑥ 연합 세력이 차지 → 「반패권 연합의 손에」
    {
      const { G, s, cap } = setup(33);
      G.endingDaily();
      const by = G.aliveFactions().find((g) => g !== 'crown' && (G.war(g, 'crown') || {}).total);
      G.transferProvince(cap, by);
      G.endingDaily();
      const e = s.ending, first = e ? G.endingView(e).lines[0] : '';
      check(e && e.cause === 'other' && e.head === 'coalition' && first.includes('반패권 연합의 손에'), 'totalwar-fixed: coalition capture keeps the coalition first sentence', first);
    }
    // ⑦ 길드가 넘긴 수도를 되찾겼다가 다른 세력이 차지 → 길드 기록 무효 (바로 해방 other)
    {
      const { G, ctx, s, cap } = setup(34);
      delete s.totalWar; s.totalWars = [];
      const others = V(ctx, 'FACTION_KEYS').filter((g) => g !== 'crown' && G.provincesOf(g).length);
      const [x, y] = others;
      [x, y].forEach((g) => { if (!G.atWar(g, 'crown')) s.wars.push({ a: g, b: 'crown', score: 0, weariness: 0, start: s.day, nextCampaign: s.day + 30 }); });
      s.provinces[cap].control = 10;
      G.applyContractEffects({ type: 'battle', province: cap, issuer: x, target: 'crown', campaign: { id: -1, side: 'attack', attacker: x, defender: 'crown', slots: 2 } }, 'success', { standing: [], control: [], notes: [] });
      const rec1 = JSON.stringify((s.guildCaps || {}).crown || null);
      G.transferProvince(cap, 'crown');
      const rec2 = JSON.stringify((s.guildCaps || {}).crown || null);
      G.transferProvince(cap, y);
      G.endingDaily();
      const e = s.ending;
      check(rec1 === JSON.stringify({ day: s.day, by: x }) && rec2 === 'null', 'totalwar-fixed: guild capital record written by the assault and cleared when the capital moves again', `${rec1} ${rec2}`);
      check(e && e.key === 'liberation' && e.early && e.cause === 'other' && e.head === 'early' && !(s.totalWars || []).length, 'totalwar-fixed: later capture by another power -> early liberation other', JSON.stringify(e && { cause: e.cause, head: e.head }));
      // ⑧ 옛 해방 기록 (head·early 없음): 옛 첫 문장
      const old = G.endingView({ key: 'liberation', day: 90, f: 'crown', cause: 'guild', vars: { f: '아스트라 왕국', cap: '왕도 크라운홀', by: 'x', day: 90 } });
      check(old.lines[0] === '90일째, 아스트라 왕국의 수도 왕도 크라운홀이 반패권 연합의 손에 떨어졌습니다. 성문을 가장 먼저 넘은 것은 ' + s.guildName + '의 용병단이었습니다.', 'totalwar-fixed: an old liberation record keeps the old first sentence', old.lines[0]);
    }
    // ⑨ 전면전 중 길드가 넘긴 수도를 그 세력이 되찾고, 뒤에 다른 연합 세력이 차지 → other (tw.guildTook 이 남아 있어도 원인은 s.guildCaps 로 — 검증 B1)
    {
      const { G, ctx, s, cap } = setup(35);
      G.endingDaily();
      const tw = s.totalWar;
      const [x, y] = V(ctx, 'FACTION_KEYS').filter((g) => g !== 'crown' && G.provincesOf(g).length && (G.war(g, 'crown') || {}).total);
      if (check(tw && x && y, 'totalwar-fixed B1: total war with two coalition members')) {
        s.provinces[cap].control = 10;
        G.applyContractEffects({ type: 'battle', province: cap, issuer: x, target: 'crown', campaign: { id: -1, side: 'attack', attacker: x, defender: 'crown', slots: 2 } }, 'success', { standing: [], control: [], notes: [] });
        const took = tw.guildTook;
        G.transferProvince(cap, 'crown');
        G.endingDaily();
        const mid = s.over;
        s.day += 5; G.transferProvince(cap, y); G.endingDaily();
        const e = s.ending, first = e ? G.endingView(e).lines[0] : '';
        check(took === 80 && !mid && e && e.key === 'liberation' && e.cause === 'other' && e.head === 'coalition' && e.by === y && !first.includes('성문을 가장 먼저 넘은 것은'),
          'totalwar-fixed B1: a guild capture undone before the ending does not make the later fall the guild\'s', `took=${took} mid=${mid} ${e && e.cause}: ${first}`);
      }
    }
    // ⑩ 길드가 넘긴 수도의 주인이 transferProvince 가 아닌 길(반란·붕괴·재앙 — setOwner)로 바뀌어도 기록은 무효 (검증 B2)
    {
      const { G, ctx, s, cap } = setup(36);
      const x = V(ctx, 'FACTION_KEYS').find((g) => g !== 'crown' && G.provincesOf(g).length);
      if (!G.atWar(x, 'crown')) s.wars.push({ a: x, b: 'crown', score: 0, weariness: 0, start: s.day, nextCampaign: s.day + 30 });
      s.provinces[cap].control = 10;
      G.applyContractEffects({ type: 'battle', province: cap, issuer: x, target: 'crown', campaign: { id: -1, side: 'attack', attacker: x, defender: 'crown', slots: 2 } }, 'success', { standing: [], control: [], notes: [] });
      const rec1 = JSON.stringify((s.guildCaps || {}).crown || null);
      G.setOwner(cap, 'crown');
      const rec2 = JSON.stringify((s.guildCaps || {}).crown || null);
      G.endingDaily();
      const tw = s.totalWar;
      s.day++; G.setOwner(cap, x); G.endingDaily();
      const e = s.ending;
      check(rec1 === JSON.stringify({ day: 80, by: x }) && rec2 === 'null' && tw && e && e.key === 'liberation' && e.cause === 'other',
        'totalwar-fixed B2: the guild record is cleared by any owner change (setOwner), so a later fall is other', `${rec1} ${rec2} tw=${!!tw} ${e && e.cause}`);
    }
    // ⑪ 길드 등급이 그 수도의 결전에 닿기 전에는 보장 카드도 두지 않고 (offerCampaign 과 같은 닿음 규칙), 닿는 날 바로 한 장 (검증 D1)
    {
      const { G, ctx, s, cap } = setup(37);
      G.endingDaily();
      const tier = V(ctx, 'PROVINCES')[cap].tier, gated = () => tier > G.rankIndex() + 1 || G.rankIndex() < 1;
      s.rep = 0;
      if (check(s.totalWar && gated(), 'totalwar-fixed D1: rank F does not reach the capital', `rank ${G.rankIndex()} tier ${tier}`)) {
        G.twCapitalCheck(); s.day++; G.twCapitalCheck();
        const none = !s.contracts.some(mine(s, cap));
        s.rep = 100000;
        if (!gated()) { G.twCapitalCheck(); check(none && s.contracts.some(mine(s, cap)), 'totalwar-fixed D1: no card while the rank does not reach, a card on the day it does', `none=${none}`); }
        else check(none, 'totalwar-fixed D1: no card while the rank does not reach');
      }
    }
    // ⑫ 재앙이 깨어나 결전 카드가 모두 내려간 뒤 (riseCalamity), 전면전이 다시 붙은 날 쿨다운 없이 바로 한 장 (검증 D2)
    {
      const { G, s, cap } = setup(38);
      G.endingDaily();
      const tw = s.totalWar;
      G.twCapitalCheck();
      const had = s.contracts.some(mine(s, cap));
      tw.paused = s.day; s.contracts = s.contracts.filter((c) => !c.campaign);
      for (let d = 0; d < 4; d++) { s.day++; G.twCapitalCheck(); }
      s.day++; G.resumeTotalWar(tw); G.twCapitalCheck();
      check(had && !tw.end && s.contracts.some(mine(s, cap)), 'totalwar-fixed D2: card on the day the paused war resumes (no cooldown)', `had=${had} end=${tw.end}`);
    }
    return out.join(' · ');
  },
  'annih-reload'() {
    const rec = (a) => a && [a.end, a.endDay, a.loser].join('/');
    const trial = (mode) => {
      const { G, ctx } = freshGame(mulberry(12), { pace: true });
      const s = G.state;
      s.paceRule = 5;
      if (!G.warPace()) return null;
      s.day = 100; G.annihStart('crown');
      if (mode === 'split') { s.annih = JSON.parse(JSON.stringify(s.annih)); s.annih.mark = 1; }   // 옛 코드로 한 번 불러와 갈라진 채 저장된 판
      if (mode !== 'none') { G.save(); G.state = null; check(G.load(), `annih-reload ${mode}: save loads`); }
      const t = G.state, CAP = V(ctx, 'CAPITALS');
      check(t.annih === t.annihs[0] && t.annihs.length === 1, `annih-reload ${mode}: current record is the history entry`);
      if (mode === 'split') check(t.annihs[0].mark === 1, 'annih-reload split: the newer current record wins');
      t.day = 108;
      check(!G.annihOpen(CAP.crown, 'church'), `annih-reload ${mode}: capital protected at start`);
      G.provincesOf('crown').filter((p) => p !== CAP.crown).slice(2).forEach((p) => G.setOwner(p, 'church'));
      check(G.annihOpen(CAP.crown, 'church'), `annih-reload ${mode}: capital opens once reduced`);
      G.setOwner(CAP.crown, 'church'); G.annihDaily();
      check(G.isDestroyed('crown') && !G.annihActive(), `annih-reload ${mode}: crown fell, war over`);
      check(rec(t.annihs[0]) === 'fell/108/crown' && rec(t.annih) === rec(t.annihs[0]), `annih-reload ${mode}: history records the fall`, `${rec(t.annih)} vs ${rec(t.annihs[0])}`);
      // 끝난 뒤 한 번 더 저장 왕복해도 한 객체
      G.save(); G.state = null; G.load();
      check(G.state.annih === G.state.annihs[0] && rec(G.state.annihs[0]) === 'fell/108/crown', `annih-reload ${mode}: ended war survives another reload`);
      return rec(G.state.annihs[0]);
    };
    const out = ['none', 'reload', 'split'].map((m) => `${m}=${trial(m)}`);
    return out[0].endsWith('null') ? 'skipped (HEGEMON_WAR off)' : out.join(' · ');
  },
  // 최종 결전 사천왕 (docs/plans/2026-12-05_final_battle_four_kings.md §9 F2·F3): 고정 굴림. 시험판 「결전 직전 저장」(playtest/near_final.json — 새 규칙 paceRule 4+·전투 모드,
  // 사천왕 결전 의뢰가 걸린 날)을 전투 엔진과 함께 불러와 이틀 넘겨(다른 출격이 돌아와 직속 다섯 단이 대기) 본다. 저장의 규칙을 따르므로 스위치와 상관없이 같은 길이다.
  //   1. 3개 단 출격: 대진(보낸 순서대로 남은 간부)·부전승 합류·진 간부 합류·쓰러뜨린 간부 기록·토벌전(수장 + 합류 간부, 따로 호위 없음, HP 최대)·보고서 줄,
  //      단계마다 굳힌 편성으로 다시 돌린 기록이 같다(다시 보기 = 같은 전투) — 저장 왕복 뒤에도
  //   2. 쓰러뜨린 간부가 있는 판: 남은 간부만 대진, 남는 용병단은 각개 전투 없이 5명 그대로 토벌대로. 넷 다 쓰러뜨렸으면 1단계 없이 토벌전만
  //   3. 각개 전투에서 모두 쓰러지면 토벌전 없이 대참사 (보고서의 battle 은 마지막 각개 전투)
  //   4. 옛 규칙 결전(c.kings 없음 — paceRule 3 이하 판에서 걸린 의뢰)은 report.final 없이 report.battle 하나로 그대로 재생
  'kings-final'() {
    const fs = require('fs'), path = require('path');
    const raw = fs.readFileSync(path.join(__dirname, '../../playtest/near_final.json'), 'utf8');
    const game = (seed) => {
      const store = new Map(), M = Object.create(Math);
      M.random = mulberry(seed);
      const ctx = { localStorage: { setItem(k, v) { store.set(k, String(v)); }, getItem(k) { return store.has(k) ? store.get(k) : null; }, removeItem(k) { store.delete(k); } }, console, Math: M };
      vm.createContext(ctx);
      makeScript(['battle.js']).runInContext(ctx);
      const G = ctx.Game;
      G.equipGuard = false; G.shadowBattle = false;
      store.set(V(ctx, 'SAVE_KEY'), raw);
      if (!G.load()) return null;
      G.nextDay(); G.nextDay();
      G.state.pendingReports = [];
      return { G, B: ctx.Battle };
    };
    const finalOf = (G) => G.state.contracts.find((c) => c.final);
    const unitsOf = (G, n) => G.ownCompanies().filter((co) => !co.missionId && G.availableMembers(co).length).slice(0, n)
      .map((co) => ({ companyId: co.id, memberIds: G.availableMembers(co).map((m) => m.id) }));
    const sortedJ = (a) => JSON.stringify([...a].sort());
    const go = (G, units, tweak) => {
      const s = G.state, c = finalOf(G);
      G.dispatch(c.id, units);
      const mi = s.missions.find((m) => m.contract === c);
      if (!mi) return {};
      if (tweak) tweak(mi);
      for (let i = 0; i < 10 && s.missions.includes(mi); i++) G.nextDay();
      return { c, r: s.pendingReports.find((x) => x.quest === c) };
    };
    const out = [];
    // 1. 3개 단: 셋째까지 각개 전투, 넷째 간부는 부전승
    const g1 = game(4401);
    if (!check(g1, 'kings-final: near_final fixture loads')) return 'none';
    const { G, B } = g1, s = G.state, c0 = finalOf(G);
    if (!check(c0 && c0.kings && G.kingsFinal() && G.dispatchSlots(c0) === 4, 'kings-final: fixture posts a 4-slot kings final battle (paceRule 4+)')) return 'none';
    const cal = c0.target, open = G.kingsOpen(cal), units = unitsOf(G, 3);
    const replays = (o) => { const rec = B.run(o.spec); return rec.ver === o.ver && rec.hash === o.hash && rec.winner === o.winner && rec.end === o.end; };
    check(open.length === 4 && units.length === 3, 'kings-final: four open lieutenants, three idle companies', `${open} / ${units.length}`);
    const K0 = G.muster(c0, units).kings;
    check(sortedJ(K0.duels.map((d) => d.slot)) === sortedJ(open.slice(0, 3)) && K0.duels.map((d) => d.companyId).join() === units.map((u) => u.companyId).join()
      && K0.free.join() === open.slice(3).join() && !K0.skipped.length, 'kings-final: bracket — companies take the open lieutenants in order, the last one joins unopposed',
      JSON.stringify({ duels: K0.duels.map((d) => [d.slot, d.companyId]), free: K0.free }));
    const { r } = go(G, units);
    const f = r && r.final;
    if (!check(f && f.v === 1 && f.cal === cal && f.duels.length === 3, 'kings-final: report.final with three duels', JSON.stringify(f && { duels: f.duels.length }))) return 'none';
    const won = f.duels.filter((d) => d.winner === 0).map((d) => d.slot), lost = f.duels.filter((d) => d.winner !== 0).map((d) => d.slot);
    check(f.free.join() === open.slice(3).join() && sortedJ(f.joined) === sortedJ([...f.free, ...lost]), 'kings-final: joined = unopposed + duels lost', JSON.stringify({ joined: f.joined, free: f.free, lost }));
    check(won.every((i) => f.downNow.includes(i)) && f.downNow.every((i) => won.includes(i) || f.joined.includes(i)), 'kings-final: downed = duels won + joined lieutenants downed in the raid', JSON.stringify(f.downNow));
    check(sortedJ(s.kingsDown[cal] || []) === sortedJ(f.downNow), 'kings-final: s.kingsDown records this attempt', JSON.stringify(s.kingsDown));
    check(f.duels.every(replays) && (!f.raid || replays(f.raid)), 'kings-final: every stage replays from its stored spec to the same record');
    check(r.notes.some((n) => /^각개 전투 — /.test(n)) && r.notes.some((n) => /싸우지 않고 재앙 쪽에 합류/.test(n)) && r.notes.some((n) => /^토벌대 집결/.test(n)), 'kings-final: report lines for duels, unopposed join and the gathering');
    if (f.raid) {
      const rs = f.raid.spec, foe = rs.groups.filter((g) => g.side === 1), own = rs.groups.filter((g) => g.side === 0);
      check(foe[0].boss && foe[0].units.length === 1 && foe[0].units[0].boss && (f.joined.length ? foe.length === 2 && sortedJ(foe[1].units.map((u) => u.king)) === sortedJ(f.joined) : foe.length === 1),
        'kings-final: raid foe = calamity leader alone + joined lieutenants (no escort)', foe.map((g) => `${g.name}:${g.units.length}`).join(' | '));
      check(own.every((g) => f.duels.some((d) => d.companyId === g.companyId)) && own.every((g) => g.units.every((u) => f.duels.find((d) => d.companyId === g.companyId).spec.groups[0].units.some((v) => v.id === u.id))),
        'kings-final: raid party = duel survivors, one group per company');
      check(B.begin(rs).units.every((u) => u.hp === u.maxHp && u.hp > 0), 'kings-final: raid starts at full HP on both sides');
      check((r.outcome === 'great' || r.outcome === 'success') === (f.raid.winner === 0) && r.battle && r.battle.hash === f.raid.hash, 'kings-final: outcome follows the raid, report.battle is the raid', `${r.outcome} ${f.raid.winner}`);
    }
    out.push(`3 sent: won ${won.join(',') || '-'} lost ${lost.join(',') || '-'} free ${f.free.join(',')} raid ${f.raid ? (f.raid.winner === 0 ? 'won' : 'lost') : '-'} ${r.outcome}`);
    // 저장 왕복: 보고서(final)·쓰러뜨린 간부가 남고, 불러온 기록으로도 같은 전투가 재생된다
    const down1 = sortedJ(s.kingsDown[cal]);
    G.save(); G.state = null;
    check(G.load(), 'kings-final: save loads');
    const r2 = G.state.pendingReports.find((x) => x.final);
    check(r2 && sortedJ(G.state.kingsDown[cal]) === down1 && r2.final.duels.every(replays) && (!r2.final.raid || replays(r2.final.raid)) && r2.battle && replays(r2.battle),
      'kings-final: after save/load the report keeps every stage and replays the same');
    // 2. 쓰러뜨린 간부가 있는 판: 0·2 를 쓰러뜨렸다 → 4개 단 중 둘만 각개 전투, 둘은 바로 토벌대로
    const g2 = game(4402), G2 = g2.G, c2 = finalOf(G2), u2 = unitsOf(G2, 4);
    G2.state.kingsDown = { [cal]: [0, 2] };
    const K2 = G2.muster(c2, u2).kings;
    check(K2.duels.map((d) => d.slot).join() === '1,3' && K2.duels.map((d) => d.companyId).join() === u2.slice(0, 2).map((u) => u.companyId).join()
      && K2.skipped.join() === u2.slice(2).map((u) => u.companyId).join() && !K2.free.length, 'kings-final: downed lieutenants stay out, extra companies skip to the raid', JSON.stringify({ duels: K2.duels.map((d) => d.slot), skipped: K2.skipped }));
    const { r: r3 } = go(G2, u2);
    const f3 = r3 && r3.final;
    if (check(f3 && f3.duels.length === 2 && f3.raid, 'kings-final: two duels then the raid')) {
      const sk = f3.raid.spec.groups.filter((g) => g.side === 0 && f3.skipped.includes(g.companyId));
      check(sk.length === 2 && sk.every((g) => g.units.length === u2.find((u) => u.companyId === g.companyId).memberIds.length), 'kings-final: skipped companies join the raid whole', sk.map((g) => g.units.length).join());
      check(r3.notes.some((n) => /맞설 간부가 없어 바로 토벌대에/.test(n)) && [0, 2].every((i) => G2.state.kingsDown[cal].includes(i)), 'kings-final: skip line, earlier downs kept');
      out.push(`down 0,2 + 4 sent: duels ${f3.duels.map((d) => `${d.slot}${d.winner === 0 ? 'W' : 'L'}`).join(',')} skipped ${f3.skipped.length} raid ${f3.raid.winner === 0 ? 'won' : 'lost'}`);
    }
    const g2b = game(4403), G2b = g2b.G;
    G2b.state.kingsDown = { [cal]: [0, 1, 2, 3] };
    const sp2b = G2b.muster(finalOf(G2b), unitsOf(G2b, 4));
    check(!sp2b.kings.duels.length && sp2b.kings.skipped.length === 4 && sp2b.groups.filter((g) => g.side === 1).length === 1, 'kings-final: all four down — no duels, 20 against the leader alone');
    // 3. 토벌대 없음: 각개 전투에서 우리 쪽이 모두 쓰러진 기록 → 토벌전 없이 대참사. 엔진의 후퇴 규칙(절반이 쓰러지면 물러남) 탓에 실제 전투로는 거의 오지 않는 갈래라
    //    이 판의 Battle.run 만 바꿔 각개 전투 기록의 우리 쪽 결말을 「쓰러짐」으로 고친다 (판정 합치기·보고서 줄을 보는 것 — 재생 해시는 1 에서 봤다)
    const g3 = game(4404), G3 = g3.G, u3 = unitsOf(G3, 2), run0 = g3.B.run;
    g3.B.run = (spec) => {
      const rec = run0(spec);
      if (spec.raid || !spec.groups[0] || spec.groups[0].side !== 0) return rec;
      rec.units.slice(0, spec.groups[0].units.length).forEach((row) => { row[0] = 1; row[1] = 0; });
      rec.winner = 1; rec.end = 'wipe';
      return rec;
    };
    const { r: r4 } = go(G3, u3);
    const f4 = r4 && r4.final;
    if (check(f4 && f4.duels.length === 2, 'kings-final: crippled run has two duels')) {
      check(!f4.raid && r4.outcome === 'disaster' && f4.duels.every((d) => d.winner !== 0) && sortedJ(f4.joined) === sortedJ([0, 1, 2, 3]) && !f4.downNow.length && r4.members.every((m) => m.down || m.dead),
        'kings-final: nobody left for the raid — disaster without a raid, every lieutenant joins', JSON.stringify({ raid: !!f4.raid, out: r4.outcome, joined: f4.joined }));
      check(r4.battle && r4.battle.hash === f4.duels[1].hash && r4.notes.some((n) => /토벌전을 치르지 못했습니다/.test(n)), 'kings-final: report.battle is the last duel, the line says no raid');
      out.push(`no raid party: ${r4.outcome}`);
    }
    // 4. 옛 규칙 결전 (c.kings 없음): 한 번 전투, report.battle 로 재생
    const g4 = game(4405), G4 = g4.G, c4 = finalOf(G4);
    delete c4.kings; c4.campaign.slots = 3;
    const { r: r5 } = go(G4, unitsOf(G4, 3));
    check(r5 && !r5.final && r5.battle && r5.battle.spec && !r5.battle.spec.kings && g4.B.run(r5.battle.spec).hash === r5.battle.hash, 'kings-final: old-rule final is one battle replayed from report.battle');
    out.push(`old rule: ${r5 && r5.outcome}`);
    return out.join(' · ');
  },
  // 봉인의 속삭임 결판 (주인 결정 2026-12-02 5, docs/agents/tasks/M6-whisper-owner-followup.md 「결판과 대동맹」): 고정 굴림, 세계 2, 100일에 억지 발동
  // Q58 (12-04): 출격 중에 맞수 합류로 떠난 대장의 영입 의뢰 — 패배 귀환 뒤 다시 걸리지 않고, 남은 카드는 게시판·불러오기에서 내리고 출격도 막는다.
  // 맞수 없는 대조군은 지금처럼 다시 걸린다. 이기고 돌아와도 떠난 대장은 장을 넘기지 않는다
  'captain-apart-repost'() {
    const out = [];
    const trial = (rival, won) => {
      const { G, ctx } = freshGame(mulberry(rival ? 5801 : 5802), { fullRoster: true });
      const s = G.state, CAP = V(ctx, 'CAPTAINS');
      s.day = 95;
      s.captains.purifier = { status: 'pursuing', ch: 0 };
      if (s.captains.liberator) s.captains.liberator = { status: 'locked' };
      const ch = CAP.purifier.chapters[0];
      const c = G.makeContract({ province: ch.province, issuer: 'church', type: ch.type, enemy: ch.enemy, title: ch.title });
      c.capStory = { key: 'purifier', ch: 0 };
      s.contracts.push(c);
      s.mercs.forEach((m) => { if (m.status === 'injured') { m.status = 'idle'; m.injury = 0; } });
      const co = G.ownCompanies().find((x) => G.availableMembers(x).length);
      G.dispatch(c.id, [{ companyId: co.id, memberIds: G.availableMembers(co).map((m) => m.id) }]);
      const mi = s.missions.find((x) => x.contract.id === c.id);
      check(!!mi, 'purifier recruit contract dispatched');
      if (rival) {
        s.captains.liberator = { status: 'pursuing', ch: CAP.liberator.chapters.length - 1 };
        G.captainJoin('liberator', [], mulberry(9));
        G.checkCaptains();
        check(s.captains.liberator.status === 'joined' && s.captains.purifier.status === 'lost', 'rival joined during the mission: purifier left', JSON.stringify([s.captains.liberator.status, s.captains.purifier]));
      }
      s.missions = s.missions.filter((x) => x !== mi);
      mi.chance = won ? 1 : 0; if (mi.spec && mi.spec.bm) { mi.spec.bm = null; mi.rseed = mi.rseed || 1; }
      G.resolveMission(mi);
      const board = () => s.contracts.filter((x) => x.capStory && x.capStory.key === 'purifier');
      return { G, s, board, CAP };
    };
    { // 맞수 합류 + 패배: 다시 걸리지 않는다
      const { s, board } = trial(true, false);
      check(board().length === 0, 'left captain: no repost after a defeat', JSON.stringify(board().map((x) => x.id)));
      check(s.captains.purifier.status === 'lost', 'still lost after the return');
      out.push(`rival+loss: repost ${board().length}`);
    }
    { // 맞수 합류 + 승리: 장을 넘기지 않고 합류하지 않는다
      const { s } = trial(true, true);
      check(s.captains.purifier.status === 'lost' && s.captains.purifier.ch === 0 && !s.mercs.some((m) => m.capKey === 'purifier'), 'left captain: a won chapter does not advance or join', JSON.stringify(s.captains.purifier));
      out.push(`rival+win: ${s.captains.purifier.status} ch ${s.captains.purifier.ch}`);
    }
    { // 대조군 (맞수 없음) + 패배: 지금처럼 다시 걸린다
      const { s, board } = trial(false, false);
      check(board().length === 1 && s.captains.purifier.status === 'pursuing', 'no rival: the recruit contract is reposted after a defeat', JSON.stringify([board().length, s.captains.purifier]));
      out.push(`control loss: repost ${board().length}`);
    }
    { // 옛 저장에 남은 재게시 카드: 불러오기·다음 날에 내리고, 출격은 막는다
      const { G, s, CAP } = trial(true, false);
      const ch = CAP.purifier.chapters[0];
      const stale = () => { const c = G.makeContract({ province: ch.province, issuer: 'church', type: ch.type, enemy: ch.enemy, title: ch.title }); c.capStory = { key: 'purifier', ch: 0 }; s.contracts.push(c); return c; };
      const c1 = stale();
      const co = G.ownCompanies().find((x) => G.availableMembers(x).length);
      const n = s.missions.length;
      if (co) G.dispatch(c1.id, [{ companyId: co.id, memberIds: G.availableMembers(co).map((m) => m.id) }]);
      check(s.missions.length === n && !s.contracts.some((x) => x.id === c1.id), 'stale card: dispatch refused and the card removed');
      stale();
      G.save(); G.state = null; check(G.load(), 'save loads');   // 불러오기가 카드를 내리므로 상태가 같지 않다 (reload 대신)
      check(!G.state.contracts.some((x) => x.capStory && x.capStory.key === 'purifier'), 'stale card dropped at load');
      out.push('stale card: refused, dropped at load');
    }
    return out.join(' · ');
  },
  'tiebreak-rules'() {
    const out = [];
    const greatOf = (G, f) => G.sealsOf(f).find((x) => x.grade === 'great');
    const fresh = (f, seed = 4242) => {
      const { G, ctx } = freshGame(mulberry(seed));
      const s = G.state;
      s.rep = 100000; s.day = 100; s.pendingReports = [];
      const tb = G.fireTiebreak(f);
      return { G, ctx, s, tb };
    };
    // 수호 세력 g 를 억지로 몰고 큰 봉인을 깬다 (cornerDaily 가 적는 것과 같은 몰림 기록 — how·cause)
    const corner = (G, g, how, cause) => { const s = G.state; (s.cornered = s.cornered || {})[g] = { q: 0, done: s.day, how, cause }; G.breakSeal(greatOf(G, g), g); };
    const factionWars = (G, ctx) => { const fk = V(ctx, 'FACTION_KEYS'); return G.state.wars.filter((w) => !w.calamity && !w.rebel && !w.scourge && fk.includes(w.a) && fk.includes(w.b)); };
    const hold = (ctx) => V(ctx, 'WORLD.tiebreaker.news.hold.title');
    // 1. 왕국 강화 → 교전 안 한 수호 세력의 봉인 붕괴: 결판 아님 (소식 「속삭임은 그치지 않는다」) → 저장·다시 열기 → 대동맹 정전 (주간 점검에도 전쟁 없음) → 재앙 토벌로 구원: 결판 없이 끝
    {
      const { G, ctx, tb } = fresh('crown');
      check(tb && tb.f === 'crown', 'forced crown', tb && tb.f);
      const g = ['church', 'elves', 'cities', 'north'].find((x) => !G.atWar('crown', x) && !(tb.fought || []).includes(x) && G.provincesOf(x).length);
      G.state.day++; G.state.pendingReports = [];
      corner(G, g, 'quarter', 'war');
      G.tiebreakDaily();
      let t = G.state.tiebreak;
      check(!t.end && t.passed && t.passed.length === 1 && t.passed[0].why === 'elsewhere' && t.passed[0].by === g, 'unrelated keeper (never fought) does not end the whisper', JSON.stringify(t.passed));
      check(G.state.pendingReports.some((r) => r.title === hold(ctx)), 'hold news posted');
      check(reload(G), 'save/reload after the unrelated break');
      t = G.state.tiebreak;
      const h = g === 'church' ? 'elves' : 'church';
      G.state.relations[V(ctx, 'relKey')('crown', h)] = -30;
      G.tbNeighbours('crown').forEach((x) => { G.state.relations[V(ctx, 'relKey')('crown', x)] = -40; });
      let weekly = 0;
      for (let i = 0; i < 21; i++) { G.state.day++; if ((G.state.day - t.day) % 7 === 0) weekly++; G.tiebreakDaily(); }
      check(weekly >= 2 && !factionWars(G, ctx).length, 'no war reopened between alliance members during the calamity (weekly checks)', factionWars(G, ctx).map((w) => `${w.a}-${w.b}`).join(' '));
      check(!G.state.tiebreak.end, 'still open during the alliance');
      const power = G.state.tiebreak.power;
      check(G.tbStrengthMul('crown') === 1 + power, 'boost kept during the alliance');
      G.defeatCalamity();
      const over = G.state.over;
      G.tiebreakDaily();
      check(over === 'salvation' && !G.state.tiebreak.end && !factionWars(G, ctx).length, 'salvation ends the game: no forced whisper result, no war after the ending', `${over} ${G.state.tiebreak.end}`);
      out.push(`crown: ${g} elsewhere -> open, alliance quiet, ${over} with the whisper open`);
    }
    // 2. 같은 판에서 뒤의 유효 결과: 상관없는 붕괴 뒤 (시험 장치로 재앙을 거두고) 싸우던 교단이 그 전쟁으로 몰려 봉인이 깨지면 결판 'other' —
    //    소식·endSeal 은 처음 기록이 아니라 고른 기록의 것. 같은 날 두 기록 (상관없음 → 유효) 도 대조
    for (const sameDay of [false, true]) {
      const { G, ctx, tb } = fresh('crown', 5151);
      const g = ['elves', 'cities', 'north'].find((x) => !G.atWar('crown', x) && !(tb.fought || []).includes(x) && G.provincesOf(x).length);
      G.state.day++;
      corner(G, g, 'quarter', 'war');
      if (!sameDay) { G.tiebreakDaily(); check(reload(G), 'save/reload between the two breaks'); G.state.day++; }
      const s = G.state;
      s.calamity = null; s.calamityDefeated = null; s.wars = s.wars.filter((w) => !w.calamity);   // 시험 장치: 재앙을 거둔다 (게임 규칙상 큰 봉인은 다시 깨지지 않는다)
      G.startWar('crown', 'church', true);
      if (!sameDay) G.tiebreakDaily();
      s.pendingReports = [];
      corner(G, 'church', 'capital', 'war');
      G.tiebreakDaily();
      const t = G.state.tiebreak, holy = greatOf(G, 'church');
      const news = G.state.pendingReports.filter((r) => r.title === V(ctx, 'WORLD.tiebreaker.news.end.title')).map((r) => r.text).join(' ');
      check(t.end === 'other' && t.endSeal === holy.key && t.endBy === 'church' && t.passed && t.passed[0].by === g, `${sameDay ? 'same-day' : 'later'} valid break resolves (fought keeper)`, `${t.end} ${t.endSeal} ${JSON.stringify(t.passed)}`);
      check(news.includes(holy.name) && !news.includes(greatOf(G, g).name), 'end news names the chosen record', news.slice(0, 120));
      out.push(`${sameDay ? 'same day' : 'later'}: ${g} elsewhere, church other`);
    }
    // 3. 용의 맹약 (공유 봉인): 왕국 강화 → 부족 연합이 몰려 맹약이 깨져도 그 세력 자신의 봉인 ('seal'). 반대로 부족 강화 → 왕국 몰림도 'seal' — 부족 쪽 소식에 맹약 없음
    for (const [f, k] of [['crown', 'clans'], ['clans', 'crown']]) {
      const { G, tb } = fresh(f, 6161);
      G.state.day++; G.state.pendingReports = [];
      corner(G, k, 'quarter', 'war');
      G.tiebreakDaily();
      const t = G.state.tiebreak, text = G.state.pendingReports.map((r) => r.text || '').join(' ');
      check(t.end === 'seal' && t.endSeal === 'dragonpact', `dragon pact: ${k} cornered ends the ${f} whisper`, `${t.end} ${t.endSeal}`);
      if (f === 'clans') check(!/맹약/.test(text), 'clans-side whisper end never names 맹약 (SPOILERS.md 4)', text.slice(0, 200));
      out.push(`${f}+${k}: ${t.end}`);
      void tb;
    }
    // 4. 이미 돌던 반란 (자유 도시 강화, 교단과 싸운 이력): 반군이 대성당 수도를 점거 — 시작 영지 절반 초과(how 'rebels')·절반 이하(how 'capital')
    //    둘 다 결판 아님. 대조: 반란 없이 그 전쟁으로 교단이 수도를 잃고 절반 이하 → 결판 'other'
    for (const variant of ['rebels', 'capital', 'war']) {
      const { G, ctx, tb } = fresh('cities', 7171);
      const s = G.state, CAP = V(ctx, 'CAPITALS');
      check(tb && tb.f === 'cities', 'forced cities');
      G.startWar('cities', 'church', true);
      s.day++; G.tiebreakDaily();
      check(G.state.tiebreak.fought.includes('church'), 'cities fought the church');
      let rb = null;
      if (variant !== 'war') { rb = G.triggerRebellion('church', 'world', mulberry(9)); check(!!rb, 'church rebellion started'); }
      s.day++;
      if (variant !== 'rebels') {
        const start = G.startProvinces('church');
        G.provincesOf('church').filter((p) => p !== CAP.church).forEach((p) => { if (G.provincesOf('church').length > start * 0.5) G.setOwner(p, 'cities'); });
      }
      G.setOwner(CAP.church, variant === 'war' ? 'cities' : rb.cult);
      G.cornerDaily();
      const c = s.cornered.church;
      G.tiebreakDaily();
      const t = G.state.tiebreak;
      if (variant === 'war') check(c.how === 'capital' && c.cause === 'war' && t.end === 'other', 'war (no rebellion) cornering the fought church resolves', `${c.how} ${c.cause} ${t.end}`);
      else check(c.how === variant && c.cause === 'rebels' && !t.end && t.passed && t.passed[0].why === 'rebel', `pre-existing rebellion capture (${variant}) does not resolve`, `${c.how} ${c.cause} ${t.end} ${JSON.stringify(t.passed)}`);
      out.push(`church ${variant}: ${c.how}/${c.cause} -> ${t.end || 'open'}`);
    }
    // 5. 그 전쟁 때문인가 (검증 2026-12-02): 왕국과 싸운 북부를 다른 세력(바이킹 야를)이 몰아넣으면 결판 아님 — 몰아넣은 쪽에 왕국이 없다 (cornerTakers)
    {
      const { G, ctx } = fresh('crown');
      const s = G.state, CAP = V(ctx, 'CAPITALS');
      if (!G.atWar('crown', 'north')) G.startWar('crown', 'north', true);
      s.day++; G.tiebreakDaily();
      check(G.state.tiebreak.fought.includes('north'), 'crown fought the north');
      const ps = G.provincesOf('north'), keep = ps.find((p) => p !== CAP.north);
      ps.forEach((p) => { if (p !== keep) G.setOwner(p, 'jarls'); });
      s.day++; G.cornerDaily();
      const c = s.cornered.north;
      G.tiebreakDaily();
      const t = G.state.tiebreak;
      check(c && c.cause === 'war' && c.took && !c.took.includes('crown') && c.took.includes('jarls') && !t.end && t.passed && t.passed[0].by === 'north' && t.passed[0].why === 'elsewhere',
        'a keeper the empowered faction fought, cornered by a third faction: not a result', `${c && c.how}/${c && c.cause} took=${c && c.took} ${t.end} ${JSON.stringify(t.passed)}`);
      out.push(`north by jarls: ${c.how}/${c.cause} took ${c.took.join('+')} -> ${t.end || 'open'}`);
    }
    // 6. 미뤄 둔 봉인 (검증 2026-12-02): 왕국이 반란에 멸망했는데 다른 재앙이 깨어 있어 맹약이 미뤄졌다 — 'fallen' 으로 닫지 않고, 그 재앙의 토벌 직후
    //    맹약이 깨지면 결판 'seal'
    {
      const { G } = fresh('crown');
      const s = G.state;
      s.day++;
      const rb = G.triggerRebellion('crown', 'world', mulberry(9));
      check(!!rb, 'crown rebellion started');
      const g = ['church', 'elves', 'cities', 'north'].find((x) => !G.atWar('crown', x) && !(s.tiebreak.fought || []).includes(x) && G.provincesOf(x).length);
      s.day++;
      corner(G, g, 'quarter', 'war');
      G.tiebreakDaily();
      check(!s.tiebreak.end && !!s.calamity, 'unrelated break keeps the whisper open', `${s.tiebreak.end} ${s.calamity}`);
      G.provincesOf('crown').forEach((p) => G.setOwner(p, rb.cult));
      G.destroyFaction('crown', rb.cult); G.endRebellion(rb, 'won');
      G.cornerDaily();
      const due = G.deferredSealBreaks().map((x) => `${x.h}:${x.seal.key}`).join();
      G.tiebreakDaily();
      check(due === 'crown:dragonpact' && !s.tiebreak.end, 'destroyed with a deferred seal break: not closed as fallen', `${due} ${s.tiebreak.end}`);
      check(reload(G), 'save/reload while the deferred break waits');
      G.state.day++; G.defeatCalamity(); G.tiebreakDaily();
      const t = G.state.tiebreak;
      check(t.end === 'seal' && t.endSeal === 'dragonpact' && t.endBy === 'crown' && !G.state.over, 'the deferred break counts as the result', `${t.end} ${t.endSeal} ${t.endBy} ${G.state.over}`);
      out.push(`crown fell to rebels (${g} awake): deferred ${due} -> ${t.end}`);
    }
    // 7. 끝내 결판이 없으면 (rules.collapse.after): 큰 재앙이 깨어 있는 동안은 기다리고, 없는 첫날 속삭임이 그 세력을 삼켜 자기 큰 봉인이 깨진다 ('seal')
    {
      const { G, ctx } = fresh('cities', 9191);
      const s = G.state, CO = V(ctx, 'WORLD.tiebreaker.rules.collapse');
      const t0 = s.tiebreak;
      s.day = t0.day + CO.after - 1; G.tiebreakDaily();
      check(!s.tiebreak.end && !s.tiebreak.collapsed, 'no collapse before the deadline');
      s.calamity = 'beasts';   // 시험 장치: 마감 날 큰 재앙이 깨어 있다 (대동맹)
      s.day++; G.tiebreakDaily();
      check(!s.tiebreak.end && !s.tiebreak.collapsed, 'no collapse while a great calamity is awake');
      s.calamity = null;
      s.day++; s.pendingReports = []; G.tiebreakDaily();
      const t = G.state.tiebreak;
      check(t.collapsed === s.day && t.end === 'seal' && t.endBy === 'cities' && t.endSeal === t.seal && !!s.calamity, 'deadline: the whisper breaks its own great seal', `${t.collapsed} ${t.end} ${t.endBy} ${t.endSeal} ${s.calamity}`);
      check(s.pendingReports.some((r) => r.title === V(ctx, 'WORLD.tiebreaker.news.collapse.title')), 'collapse news posted');
      out.push(`cities collapse @+${t.endDay - t.day}: ${t.end} ${t.endSeal}`);
    }
    return out.join(' · ');
  },
  // 길드의 세 갈래 (주인 결정 2026-12-02 6, 같은 문서 「적대 / 편승 / 방관」): 같은 강화 세력·영웅으로 카드 → 출격 → 저장·다시 열기 → 귀환
  'tiebreak-paths'() {
    const out = [];
    const fresh = (seed, opts) => {
      const { G, ctx } = freshGame(mulberry(seed), opts);
      const s = G.state;
      s.rep = 100000; s.day = 100; s.gold = 100000; s.pendingReports = [];
      const tb = G.fireTiebreak('crown');
      return { G, ctx, s, tb };
    };
    const ready = (G) => {   // 직속 용병단을 다시 보낼 수 있게 (시험 장치)
      const s = G.state;
      s.mercs.forEach((m) => { if (m.companyId != null) { m.status = 'idle'; m.fatigue = 0; delete m.missionId; } });
      s.companies.forEach((co) => { co.missionId = null; });
      const co = G.ownCompanies()[0];
      return [{ companyId: co.id, memberIds: G.availableMembers(co).map((m) => m.id) }];
    };
    const contract = (G, issuer, target) => {
      const p = G.provincesOf(target).find((q) => G.provinceOpen(q));
      const c = G.makeContract({ province: p, issuer, target, type: 'raid' });
      c.war = true;
      G.tbLeadMark(c, true);
      G.state.contracts.unshift(c);
      return c;
    };
    const go = (G, c) => {   // 출격 → 저장·다시 열기 → 이긴 귀환 (chance 1)
      G.dispatch(c.id, ready(G));
      const ok = reload(G);
      const s = G.state, mi = s.missions.find((x) => x.contract.id === c.id);
      s.missions = s.missions.filter((x) => x !== mi);
      mi.chance = 1;
      s.pendingReports = [];
      G.resolveMission(mi);
      return { ok, mi };
    };
    // 편승: 왕국이 낸 공포 연합 상대 전쟁 의뢰 — 영웅이 아군 지원 부대를 이끈다. 보상·배신자·-65 없음, 왕국 평판은 오르고 상대 평판은 내린다
    {
      const { G, tb } = fresh(8181);
      const foe = tb.allies.find((g) => G.atWar('crown', g));
      const c = contract(G, 'crown', foe), hero = tb.heroes[c.tbAlly];
      check(c.tbAlly != null && c.tbLead == null && c.title.includes('동행'), 'bandwagon card: hero rides with the guild', c.title);
      const spec = G.muster(c, ready(G));
      const ag = spec.groups.find((g) => g.side === 0 && g.tbHero === 'ally');
      check(ag && (ag.units[0].named === hero.name || ag.units[0].mon === hero.name) && ag.name.startsWith(hero.name) && !spec.groups.some((g) => g.side === 1 && g.tbHero), 'muster: hero leads an allied support group, not a foe group', ag && ag.name);
      const crown0 = G.standing('crown'), foe0 = G.standing(foe);
      const { ok, mi } = go(G, c);
      const s = G.state;
      check(ok && mi.spec && mi.spec.groups.some((g) => g.side === 0 && g.tbHero === 'ally'), 'frozen spec keeps the allied hero across save/reload');
      check(!(s.traitor && s.traitor.crown) && !s.pendingReports.some((r) => r.special === 'tbChoice'), 'bandwagon win: no traitor, no hunt reward');
      check(G.standing('crown') > crown0 && G.standing('crown') > -65 && G.standing(foe) < foe0, 'standing: crown up, fear ally down like any war contract', `${crown0}->${G.standing('crown')} ${foe}:${foe0}->${G.standing(foe)}`);
      check(s.tiebreak.heroes[c.tbAlly].status === 'active', 'the hero stays active');
      out.push(`bandwagon ${hero.name}: crown ${crown0}->${G.standing('crown')}, ${foe} ${foe0}->${G.standing(foe)}`);
    }
    // 편승 자리 (검증 2026-12-02): 명소의 원군(답 30)은 그대로 두고 영웅은 다른 지원 부대를 이끈다. 보낸 부대가 진영 3부대를 다 채우면 영웅 부대를 더하지 않는다
    {
      const { G, ctx, tb } = fresh(8181);
      const s = G.state, CAPS = Object.values(V(ctx, 'CAPITALS')), PROV = V(ctx, 'PROVINCES');
      let c = null;
      for (const l of G.lmIdx().all.filter((x) => x.reinforce && !CAPS.includes(x.province))) {
        const R = PROV[l.province].region;
        const tgt = tb.allies.find((g) => G.provincesOf(g).some((q) => PROV[q].region === R && G.provinceOpen(q) && q !== l.province));
        if (!tgt) continue;
        G.setOwner(l.province, 'crown');
        const pr = G.provincesOf(tgt).find((q) => PROV[q].region === R && G.provinceOpen(q));
        const k = G.makeContract({ province: pr, issuer: 'crown', target: tgt, type: 'raid', level: 6 });
        const rf = G.lmReinforce(k);
        if (!rf || !rf.ally) continue;
        k.war = true;
        G.tbLeadMark(k, true);
        c = k;
        break;
      }
      check(c && c.tbAlly != null, 'bandwagon contract next to a crown landmark');
      const side0 = (spec) => spec.groups.filter((g) => g.side === 0);
      const g0 = side0(G.muster(c, ready(G)));
      const lm = g0.find((g) => g.landmark), hg = g0.find((g) => g.tbHero === 'ally');
      check(lm && hg && lm !== hg && !lm.name.includes(tb.heroes[c.tbAlly].name) && g0.length <= 3, 'landmark reinforcement kept, hero leads another group', g0.map((g) => `${g.kind}:${g.name}:${g.landmark || ''}`).join(' | '));
      // 진영 3부대를 보낸 용병단이 다 채웠다: 영웅 부대 없음 (4부대가 되지 않는다)
      const co = G.ownCompanies()[0], ms = ready(G)[0].memberIds;
      const u3 = [0, 1, 2].map((j) => ({ companyId: co.id, memberIds: ms.filter((_, i) => i % 3 === j).length ? ms.filter((_, i) => i % 3 === j) : ms }));
      c.campaign = { id: 999, attacker: 'crown', defender: c.target, slots: 3, side: 'attack' };
      const g3 = side0(G.muster(c, u3));
      check(g3.length === 3 && !g3.some((g) => g.tbHero), 'three companies sent: no fourth (hero) group', g3.map((g) => `${g.kind}:${g.name}`).join(' | '));
      delete c.campaign;
      void s;
      out.push(`bandwagon slot: ${lm ? lm.name : '-'} kept, ${hg ? hg.name : '-'}; 3 companies -> ${g3.length} groups`);
    }
    // 적대: 공포 연합이 낸 왕국 상대 의뢰 (영웅 지휘) — 이기면 -65·배신자·갈래 (부관 셋, 우두머리 둘). 같은 영웅을 그새 다른 길로 꺾었으면 보상은 한 번
    {
      const { G, tb } = fresh(8282);
      const foe = tb.allies.find((g) => G.atWar('crown', g));
      const c = contract(G, foe, 'crown'), i = c.tbLead, hero = tb.heroes[i];
      check(i != null && c.tbAlly == null && c.title.includes('지휘'), 'oppose card: hero leads the other side', c.title);
      const spec = G.muster(c, ready(G));
      check(spec.groups.some((g) => g.side === 1 && g.tbHero === 'foe' && g.name.startsWith(hero.name)), 'muster: hero leads the first foe group');
      const { ok } = go(G, c);
      const s = G.state;
      const choices = s.pendingReports.filter((r) => r.special === 'tbChoice');
      check(ok && s.traitor && s.traitor.crown && G.standing('crown') <= -65 && choices.length === 1, 'oppose win: traitor, standing <= -65, one branch choice', `${G.standing('crown')} ${choices.length}`);
      check(choices[0] && choices[0].branches.join() === (hero.kind === 'lt' ? 'kill,ransom,recruit' : 'kill,ransom'), 'branches by hero kind', choices[0] && choices[0].branches.join());
      // 같은 영웅의 다른 의뢰가 나가 있는 동안 그 영웅이 꺾였다: 돌아와 이겨도 보상이 다시 나오지 않는다
      const j = s.tiebreak.heroes.findIndex((h) => h.status === 'active');
      if (j >= 0) {
        const c2 = contract(G, foe, 'crown');
        c2.tbLead = j; delete c2.tbAlly;
        G.dispatch(c2.id, ready(G));
        G.tbHeroBeaten(j, { level: 5, tbHero: j }, []);
        const n0 = G.state.pendingReports.filter((r) => r.special === 'tbChoice' && r.hero === j).length;
        const mi = G.state.missions.find((x) => x.contract.id === c2.id);
        G.state.missions = G.state.missions.filter((x) => x !== mi);
        mi.chance = 1;
        G.resolveMission(mi);
        check(G.state.pendingReports.filter((r) => r.special === 'tbChoice' && r.hero === j).length === n0, 'hero beaten while another contract was out: no second reward');
      }
      out.push(`oppose ${hero.name} (${hero.kind}): crown ${G.standing('crown')}, traitor`);
    }
    // 방관: 아무것도 하지 않으면 저절로 일어나는 일이 없다. 출격한 뒤 사건이 끝나면 돌아와 이겨도 영웅 보상·배신자 없음, 게시판에 지휘·동행 표시가 남지 않는다
    {
      const { G, tb } = fresh(8383);
      const foe = tb.allies.find((g) => G.atWar('crown', g));
      for (let i = 0; i < 7 && !G.state.over && !G.state.tiebreak.end; i++) G.nextDay();
      const s = G.state;
      check(!(s.traitor && s.traitor.crown) && s.tiebreak.heroes.every((h) => h.status !== 'beaten'), 'standing by: no automatic hero fight');
      const lts = s.tiebreak.heroes.filter((h) => h.kind === 'lt');
      check(lts.every((h) => G.tbFoeFaction(h.cap) === 'crown' && !/적/.test(G.tbFoeText(h.cap))), 'recruiting hall: lieutenants belong to the crown (no 「적」)', lts.map((h) => G.tbFoeText(h.cap)).join(' | '));
      if (!s.tiebreak.end) {
        const c = contract(G, foe, 'crown');
        G.dispatch(c.id, ready(G));
        G.endTiebreak(G.state.tiebreak, 'conquest');   // 시험 장치: 출격한 뒤 사건이 끝난다
        check(reload(G), 'save/reload after the event ended with a contract out');
        const st = G.state, mi = st.missions.find((x) => x.contract.id === c.id);
        st.missions = st.missions.filter((x) => x !== mi);
        mi.chance = 1; st.pendingReports = [];
        G.resolveMission(mi);
        check(!(st.traitor && st.traitor.crown) && !st.pendingReports.some((r) => r.special === 'tbChoice'), 'event ended while out: no hero reward, no traitor');
        check(!st.contracts.some((x) => x.tbLead != null || x.tbAlly != null || x.tbHero != null) && !G.muster(c, ready(G)).groups.some((g) => g.tbHero), 'no stale hero-led state after the end');
      }
      check(!!G.state.tiebreak.end, 'stand-by run reached the event-ended-while-out check');
      out.push(`stand by: heroes ${G.state.tiebreak.heroes.map((h) => h.status).join('/')} (${G.state.tiebreak.end})`);
    }
    // 맞수(동시 영입 불가, plan §18·§22): 맞수가 이미 합류한 부장에게는 영입 갈래가 없다 (처치·포로 보상만 날리는 함정 — 12-04 검토).
    // 영입 갈래를 고른 뒤 「속삭임 끊기」 중에 맞수가 합류하면 떠나고 의뢰도 내린다 (h.left, 다시 올리지 않음, 의뢰를 마쳐도 합류 없음)
    {
      const { G, tb } = fresh(8484, { fullRoster: true });
      const s = G.state, i = tb.heroes.findIndex((h) => h.kind === 'lt'), h = tb.heroes[i], k = 'purifier', rival = 'liberator';
      // 시험 장치: 이 부장을 정화의 불꽃(apart 부족 연합)으로 바꾼다
      if (h.cap !== k) {
        if (s.captains[h.cap].status === 'foe') G.tbRestoreCaptain(h.cap);
        const other = tb.heroes.find((x) => x !== h && x.cap === k);
        if (other) other.cap = h.cap;
        const cs = s.captains[k]; if (cs.status !== 'foe') { cs.was = cs.status; cs.status = 'foe'; }
        h.cap = k;
      }
      s.captains[rival].status = 'joined';
      G.tbHeroBeaten(i, { level: 5, tbHero: i }, []);
      const q = s.pendingReports.find((r) => r.special === 'tbChoice' && r.hero === i);
      check(q && q.branches.join() === 'kill,ransom' && G.tiebreakReward(i, 'recruit') === null && !h.branch, 'apart rival joined: no recruit branch for the lieutenant', q && q.branches.join());
      s.captains[rival].status = 'challenge';
      check(G.tbBranches(i).join() === 'kill,ransom,recruit' && !!G.tiebreakReward(i, 'recruit') && s.contracts.some((c) => c.tbRecruit === k), 'no rival joined: recruit branch posts 속삭임 끊기');
      s.captains[rival].status = 'joined';
      G.tbRecruitDaily(s.tiebreak);
      G.tbRecruitJoin(k, Math.random);
      check(h.left === s.day && !h.joined && s.captains[k].status === 'lost' && /동시 영입 불가/.test(s.captains[k].why || '') && !s.contracts.some((c) => c.tbRecruit === k),
        'rival joined during 속삭임 끊기: the lieutenant leaves, contract taken down, no join', JSON.stringify({ left: h.left, joined: h.joined, cs: s.captains[k] }));
      check(reload(G) && G.state.tiebreak.heroes[i].left === h.left, 'save/reload keeps the left lieutenant');
      out.push(`apart lieutenant: ${q ? q.branches.join(',') : '-'} -> left (${s.captains[k].why})`);
    }
    return out.join(' · ');
  },
  // 발동 조건 (주인 결정 2026-12-02 8): 「100일까지 큰 재앙이 깨어나지 않았을 때」. 작은 봉인 수호 세력(야를 연맹)의 몰림과 그 재해, 작은 세력(흑수)의
  // 몰림은 100일 판정도 발동일까지의 날도 막지 않는다. 발동일 전에 큰 재앙이 깨어나면 취소, 100일 전에 깨어났으면 그 판에는 없다
  'tiebreak-trigger'() {
    const out = [];
    const fresh = (seed) => { const { G, ctx } = freshGame(mulberry(seed)); G.state.rep = 100000; G.state.pendingReports = []; return { G, ctx, s: G.state }; };
    const corner = (s, f) => { (s.cornered = s.cornered || {})[f] = { q: 0, done: s.day, how: 'quarter', cause: 'war' }; };
    // 1. 야를 연맹이 몰려 얼음 옥좌의 재해가 깨어나고 흑수도 몰린 판: 100일에 발동일을 뽑고, 창 안에서 흑수가 다시 몰려도 그날 발동한다
    {
      const { G, s } = fresh(9100);
      s.day = 60; corner(s, 'jarls'); G.breakSeal(G.sealByKey('icethrone'), 'jarls'); corner(s, 'marsh');
      check(!!s.scourge && !s.calamity, 'jarls cornered: the ice-throne scourge rises, no great calamity', `${s.scourge && s.scourge.key} ${s.calamity}`);
      s.day = 100; G.tiebreakDaily();
      const tb = s.tiebreak, at = tb && tb.at;
      check(tb && at >= 100 && at <= 130 && !tb.skip && !tb.cancelled, 'minor cornering and a lesser scourge before day 100 do not block the draw', JSON.stringify(tb));
      for (let d = 101; d <= 130 && !s.tiebreak.f && !s.tiebreak.cancelled; d++) { s.day = d; if (d === 101) corner(s, 'corsairs'); G.tiebreakDaily(); }
      check(s.tiebreak.f && s.tiebreak.day === at && !s.tiebreak.cancelled, 'fires on the drawn day (a minor cornered inside the window does not cancel)', JSON.stringify({ at, f: s.tiebreak.f, day: s.tiebreak.day, c: s.tiebreak.cancelled }));
      out.push(`minors+scourge: drawn ${at}, fired ${s.tiebreak.f}@${s.tiebreak.day}`);
    }
    // 2. 100일에 발동일을 뽑은 뒤 그날 전에 큰 재앙(서리 무덤 → 망자 군단)이 깨어나면 취소, 창이 끝날 때까지 발동하지 않는다
    {
      const { G, s } = fresh(9101);
      s.day = 100; G.tiebreakDaily();
      s.tiebreak.at = 125;
      s.day = 101; corner(s, 'north'); G.breakSeal(G.sealByKey('frosttomb'), 'north');
      G.tiebreakDaily();
      check(s.calamity === 'dead' && s.tiebreak.cancelled === 101 && !s.tiebreak.f, 'a great calamity before the drawn day cancels', JSON.stringify(s.tiebreak));
      for (let d = 102; d <= 131; d++) { s.day = d; G.tiebreakDaily(); }
      check(!s.tiebreak.f, 'never fires after the cancel');
      out.push(`calamity day 101 -> cancelled ${s.tiebreak.cancelled}`);
    }
    // 3. 100일 전에 큰 재앙이 깨어났으면 (토벌되었어도) 100일 판정에서 건너뛴다
    {
      const { G, s } = fresh(9102);
      s.day = 90; corner(s, 'north'); G.breakSeal(G.sealByKey('frosttomb'), 'north');
      s.day = 100; G.tiebreakDaily();
      check(s.tiebreak && s.tiebreak.skip === 100 && !s.tiebreak.at, 'a great calamity before day 100: skipped', JSON.stringify(s.tiebreak));
      out.push(`calamity day 90 -> skip ${s.tiebreak.skip}`);
    }
    return out.join(' · ');
  },
  // 발동 조건을 넓힌 뒤의 이어하기 (M6, docs/agents/tasks/M6-whisper-trigger-save-transition.md, js/faction.js tbReopen): 7000271 전의 규칙이 작은 세력의
  // 몰림·멸망만으로 적은 { skip } · { at, cancelled } 를 창(100~130일) 안에서 한 번만 다시 연다. ① skip → 남은 날에서 한 번 뽑기 ② cancelled → 원래 발동일
  // (이미 지났으면 그날 바로) ③ 큰 재앙 기록·지금 재앙·종결·후보 없음·전면전이면 그대로 ④ 발동·결판한 기록, 130일 뒤, late 는 그대로.
  // 저장·다시 열기를 거듭해도 추첨·발동·소식이 겹치지 않는다
  'tiebreak-reload'() {
    const out = [];
    const greatOf = (G, f) => G.sealsOf(f).find((x) => x.grade === 'great');
    // 옛 저장: 세계 2, 작은 세력(흑수)만 몰린 판에 옛 규칙의 기록을 둔다. 세계 난수 사용 횟수를 센다 (ctx.Math.random 을 감싼다)
    const oldSave = (seed, day, tb, setup) => {
      const { G, ctx } = freshGame(mulberry(seed));
      const s = G.state, base = ctx.Math.random, n = { draws: 0 };
      ctx.Math.random = () => { n.draws++; return base(); };
      s.rep = 100000; s.pendingReports = [];
      s.day = 62; (s.cornered = s.cornered || {}).marsh = { q: 0, done: 62, how: 'quarter', cause: 'war' };
      s.day = day; s.tiebreak = tb;
      if (setup) setup(G, ctx, s);
      check(reload(G), 'old save round-trips');
      return { G, ctx, s: G.state, n };
    };
    const fireNews = (G, ctx) => G.state.pendingReports.filter((r) => r.title === V(ctx, 'WORLD.tiebreaker.news.fire.title')).length;
    // 하루씩 to 일까지, 날마다 저장·다시 열기를 두 번 (같은 날 tiebreakDaily 를 한 번 더 불러도 새 추첨이 없는지)
    const days = (G, from, to) => {
      for (let d = from; d <= to; d++) {
        const st = G.state; st.day = d;
        G.tiebreakDaily();
        const snap = JSON.stringify(G.state.tiebreak);
        check(reload(G) && reload(G), `reload on day ${d}`);
        if (!G.state.tiebreak.f) { G.tiebreakDaily(); check(JSON.stringify(G.state.tiebreak) === snap, `no second draw on day ${d}`, `${snap} -> ${JSON.stringify(G.state.tiebreak)}`); }
      }
    };
    // ① { skip: 100 } + 작은 세력 몰림 이력만: 104일에 이어 열면 105일 하루가 남은 날(105~130) 가운데 한 번 뽑고, 그날 한 번 발동
    {
      const { G, ctx, n } = oldSave(9200, 104, { skip: 100 });
      for (let i = 0; i < 3; i++) check(reload(G), 'repeated reloads before the next day change nothing');
      check(G.state.tiebreak.skip === 100 && !G.state.tiebreak.at && n.draws === 0, 'loading alone does not reopen or draw', `${JSON.stringify(G.state.tiebreak)} ${n.draws}`);
      G.state.day = 105; G.tiebreakDaily();
      const t = G.state.tiebreak, at = t.at;
      check(t.re === 105 && at >= 105 && at <= 130 && !t.skip && !t.cancelled, 'skip reopened once inside the window: drawn from the remaining days', JSON.stringify(t));
      days(G, 106, 131);
      const T = G.state.tiebreak;
      check(T.f && T.day === at && T.at === at, 'fires once on the drawn day', JSON.stringify({ at, f: T.f, day: T.day }));
      check(fireNews(G, ctx) === 1, 'one fire news', fireNews(G, ctx));
      out.push(`skip:100 @104 -> re 105, at ${at}, fired ${T.f}@${T.day}`);
    }
    // ② { at: 110, cancelled: 107 } / { at: 110, cancelled: 109 } + 작은 세력 멸망만: 110일까지면 110일 그대로 (추첨 없음)
    for (const [cancel, load] of [[107, 108], [109, 109]]) {
      const { G, ctx, n } = oldSave(9201 + cancel, load, { at: 110, cancelled: cancel }, (G2, c2, s2) => { (s2.destroyed = s2.destroyed || []).push('marsh'); });
      const d0 = n.draws;
      G.state.day = load; G.tiebreakDaily();
      check(G.state.tiebreak.at === 110 && G.state.tiebreak.re === load && !G.state.tiebreak.cancelled && n.draws === d0, `cancelled:${cancel} reopened at day 110 without a draw`, `${JSON.stringify(G.state.tiebreak)} draws ${n.draws - d0}`);
      days(G, load + 1, 131);
      const T = G.state.tiebreak;
      check(T.f && T.day === 110 && fireNews(G, ctx) === 1, `cancelled:${cancel}: fires on day 110 once`, JSON.stringify({ f: T.f, day: T.day, news: fireNews(G, ctx) }));
      out.push(`at110/cancelled${cancel} @${load} -> fired ${T.f}@${T.day}`);
    }
    // ② 예약일이 이미 지났지만 130일 이내 (총괄 보고 항목): 115일에 이어 열면 그날 바로 발동 (원래 발동일 at 110 은 그대로 남긴다, 추첨 없음)
    {
      const { G, ctx } = oldSave(9210, 115, { at: 110, cancelled: 107 });
      G.state.day = 115; G.tiebreakDaily();
      const T = G.state.tiebreak;
      check(T.f && T.day === 115 && T.at === 110 && fireNews(G, ctx) === 1, 'past the scheduled day but within 130: fires on the day it is reopened', JSON.stringify({ f: T.f, day: T.day, at: T.at }));
      days(G, 116, 131);
      check(fireNews(G, ctx) === 1 && G.state.tiebreak.day === 115, 'no second fire');
      out.push(`at110/cancelled107 @115 -> fired ${T.f}@${T.day}`);
    }
    // ③ 같은 플래그라도 다시 열지 않는다: 99·100일의 큰 재앙 기록 (토벌됨), 지금 깨어 있는 재앙, 게임 종료, 유효 후보 없음, 전면전 기록
    const keep = [
      // 기록만 남은 큰 재앙 (지금 깨어 있지 않음 — 다른 조건과 따로 본다)
      ['calamity log day 99', { skip: 100 }, (G, ctx, s) => { s.calamityLog = [{ key: 'dead', day: 99, seal: 'frosttomb', by: 'north' }]; }],
      ['calamity log day 100', { at: 110, cancelled: 100 }, (G, ctx, s) => { s.calamityLog = [{ key: 'dead', day: 100, seal: 'frosttomb', by: 'north' }]; }],
      ['calamity awake', { at: 110, cancelled: 107 }, (G, ctx, s) => { s.day = 107; (s.cornered = s.cornered || {}).north = { q: 0, done: 107, how: 'quarter', cause: 'war' }; G.breakSeal(greatOf(G, 'north'), 'north'); s.day = 108; }],
      ['game over', { skip: 100 }, (G, ctx, s) => { s.over = { key: 'test', day: 104 }; }],
      ['no candidates', { at: 110, cancelled: 107 }, (G, ctx, s) => { V(ctx, 'FACTION_KEYS').forEach((f) => { s.cornered[f] = s.cornered[f] || { q: 0, done: 70, how: 'quarter', cause: 'war' }; }); }],
      ['total war (ended)', { skip: 100 }, (G, ctx, s) => { s.totalWar = { f: 'crown', day: 100, start: 45, end: 'beaten', endDay: 103 }; s.totalWars = [s.totalWar]; }],
    ];
    keep.forEach(([name, tb, setup], i) => {
      const { G, ctx, n } = oldSave(9220 + i, 104, tb, setup);
      const before = JSON.stringify(G.state.tiebreak), d0 = n.draws;
      const from = G.state.day + 1;
      for (let d = from; d <= 131; d++) { G.state.day = d; G.tiebreakDaily(); if (d === 112) check(reload(G), `${name}: reload`); }
      const T = G.state.tiebreak;
      check(!T.f && !T.re && JSON.stringify(T) === before && fireNews(G, ctx) === 0, `${name}: not reopened`, JSON.stringify(T));
      check(n.draws === d0 || G.state.calamity, `${name}: no tie-breaker draw`, n.draws - d0);
    });
    out.push(`kept closed: ${keep.map((k) => k[0]).join(', ')}`);
    // ③ 다시 연 뒤 큰 재앙이 깨어나 취소되면 또 열지 않는다 (re 표시)
    {
      const { G, ctx } = oldSave(9230, 104, { skip: 100 });
      G.state.day = 105; G.tiebreakDaily();
      G.state.tiebreak.at = 128;
      G.state.day = 106; (G.state.cornered.north = { q: 0, done: 106, how: 'quarter', cause: 'war' }); G.breakSeal(greatOf(G, 'north'), 'north');
      G.tiebreakDaily();
      check(G.state.tiebreak.cancelled === 106 && G.state.tiebreak.re === 105, 'reopened record cancelled by a great calamity', JSON.stringify(G.state.tiebreak));
      G.state.calamity = null; G.state.calamityLog = []; G.state.calamityDefeated = null;   // 시험 장치: 재앙 기록이 지워져도 re 가 있으면 다시 열지 않는다
      for (let d = 107; d <= 131; d++) { G.state.day = d; G.tiebreakDaily(); }
      check(!G.state.tiebreak.f && fireNews(G, ctx) === 0, 'a reopened record is never reopened twice');
      out.push('re-cancel stays closed');
    }
    // ④ 그대로: 이미 발동한 기록, 결판난 기록, 130일 뒤, late
    {
      const { G, ctx } = oldSave(9240, 104, { skip: 100 }, (G2) => { G2.state.day = 104; G2.fireTiebreak('crown'); });
      const f0 = G.state.tiebreak.day, news0 = fireNews(G, ctx);
      days(G, 105, 108);
      check(G.state.tiebreak.f === 'crown' && G.state.tiebreak.day === f0 && fireNews(G, ctx) === news0, 'already fired: unchanged');
      G.endTiebreak(G.state.tiebreak, 'conquest');
      const endSnap = G.state.tiebreak.end;
      days(G, 109, 112);
      check(G.state.tiebreak.end === endSnap && fireNews(G, ctx) === news0, 'already resolved: unchanged');
      for (const [name, day, tb] of [['after the window', 131, { skip: 100 }], ['late', 120, { skip: 120, late: true }], ['cancelled, after the window', 140, { at: 110, cancelled: 107 }]]) {
        const { G: G2, ctx: c2, n } = oldSave(9250 + day, day, tb);
        const before = JSON.stringify(G2.state.tiebreak);
        for (let d = day; d <= day + 3; d++) { G2.state.day = d; G2.tiebreakDaily(); }
        check(JSON.stringify(G2.state.tiebreak) === before && fireNews(G2, c2) === 0 && n.draws === 0, `${name}: unchanged`, JSON.stringify(G2.state.tiebreak));
      }
      out.push('fired/resolved/after-window/late unchanged');
      // 옛 대륙(세계 1)과 세계 칸이 없던 저장은 불러오지 않는다 (알림 뒤 새 게임 — js/main.js). 에르덴 저장은 그대로
      const { G: G1 } = freshGame(mulberry(9260));
      const keep = JSON.stringify(G1.state);
      check(reload(G1) && !G1.oldWorldSave, 'Erden save reloads');
      for (const [name, world] of [['world 1', 1], ['no world field', undefined]]) {
        const st = JSON.parse(keep);
        if (world === undefined) delete st.world; else st.world = world;
        G1.state = st; G1.save(); G1.state = null;
        check(G1.load() === false && G1.oldWorldSave === true && G1.state === null, `${name} save refused (old continent)`);
      }
      out.push('old-continent saves refused');
    }
    return out.join(' · ');
  },
  // 세계 2 초반 가까운 의뢰 (GPT Q52, WORLD.tuning.nearBoard, js/contract.js nearBoardCheck): 먼 카드뿐인 게시판 → 한 장이 본거지 근처 ★1~2·1~2일 의뢰로.
  // 해 볼 만한 1~2일 의뢰가 want 장 있으면 그대로, 한 번에 한 장씩 max 장까지, until 일 뒤에는 없음
  'near-board'() {
    const out = [];
    for (const mode of ['roll', 'battle']) {
      const { G, ctx } = freshGame(mulberry(5150));
      const s = G.state, N = V(ctx, 'WORLD.tuning.nearBoard'), HOPS = V(ctx, 'HOPS');
      if (mode === 'battle') G.setResolve('battle');
      s.day = 10;
      const far = () => { s.contracts = []; for (let i = 0; i < 4; i++) { const c = G.makeContract({ province: 'frost', issuer: G.owner('frost'), type: 'hunt', level: 9, days: 5 }); s.contracts.push(c); } };
      far();
      const ids = s.contracts.map((c) => c.id);
      G.nearBoardCheck();
      const nc = s.contracts.filter((c) => c.nearHome);
      check(nc.length === 1 && s.contracts.length === 4 && s.contracts.filter((c) => ids.includes(c.id)).length === 3, `${mode}: one far card replaced per check`, s.contracts.map((c) => `${c.id}:${c.days}${c.nearHome ? '*' : ''}`).join(' '));
      const c = nc[0];
      check(c && HOPS[c.province] <= N.hops && c.level >= N.levels[0] && c.level <= N.levels[1] && c.days >= N.days[0] && c.days <= N.days[1] && c.cat === 'monster',
        `${mode}: near card within ${N.hops} hops, ★${N.levels.join('-')}, ${N.days.join('-')} days`, c && `${c.province} hops ${HOPS[c.province]} ★${c.level} ${c.days}d ${c.cat}`);
      // 이동 일수는 보통 의뢰와 같은 규칙 (travelDays: rand(1,2) + hops-1 - 지부 - 길 명소) — 같은 영지의 카드보다 빠르지 않다
      const minDays = (q) => Math.max(1, 1 + Math.max(0, HOPS[q] - 1) - (s.branches[q] ? 1 : 0) - G.lmTravel(q));
      const nearSeen = [];
      for (let i = 0; i < 30; i++) { far(); G.nearBoardCheck(); s.contracts.filter((x) => x.nearHome).forEach((x) => nearSeen.push(x)); }
      const fast = nearSeen.filter((x) => x.days < minDays(x.province));
      check(nearSeen.length === 30 && !fast.length && nearSeen.every((x) => x.days <= N.days[1]), `${mode}: near-card travel follows travelDays (never faster than another card there)`,
        fast.map((x) => `${x.province} hops ${HOPS[x.province]} ${x.days}d`).join(' ') || nearSeen.length);
      // 전쟁 의뢰는 바꾸지 않고, 평시 분쟁은 괴물 카드 뒤에
      {
        s.contracts = [];
        const mk = (o) => { const x = G.makeContract(Object.assign({ level: 9, days: 5 }, o)); s.contracts.push(x); return x; };
        const fs = V(ctx, 'FACTION_KEYS').filter((f) => !V(ctx, 'FACTIONS')[f].minor && G.willHire(f));
        let wa = null, pe = null;
        fs.forEach((a) => fs.forEach((b) => { if (a !== b) { if (G.atWar(a, b)) wa = wa || [a, b]; else pe = pe || [a, b]; } }));
        const war = mk({ province: 'frost', issuer: wa[0], target: wa[1], type: 'raid', level: 1 }), mon = mk({ province: 'frost', issuer: G.owner('frost'), type: 'hunt' });
        const peace = mk({ province: 'frost', issuer: pe[0], target: pe[1], type: 'raid' });
        const warOk = war.war && !peace.war && peace.cat === 'conflict';
        G.nearBoardCheck();
        const step1 = s.contracts.includes(war) && !s.contracts.includes(mon) && s.contracts.includes(peace);
        G.nearBoardCheck();
        const step2 = s.contracts.includes(war) && (N.max < 2 || N.want < 2 || !s.contracts.includes(peace));
        check(warOk && step1 && step2, `${mode}: a far war card the guild can win (★1) is never replaced, the monster card goes before the conflict card`, `${wa} ${pe} ${warOk} ${step1} ${step2}`);
        // 해 볼 수 없는 전쟁 의뢰(★12)는 바꿀 수 있다
        s.contracts = []; const warLow = mk({ province: 'frost', issuer: wa[0], target: wa[1], type: 'raid', level: 12 });
        G.nearBoardCheck();
        check(warLow.war && !s.contracts.includes(warLow) && s.contracts.some((x) => x.nearHome), `${mode}: a far war card the guild cannot win is replaced`);
      }
      // 하루에 한 장씩, 게시판·출격 중을 합쳐 max 장까지 (가까운 카드는 해 볼 만한 짧은 의뢰로 센다 — want 장이 되면 그친다)
      far(); for (let i = 0; i < 4; i++) G.nearBoardCheck();
      const nn = s.contracts.filter((x) => x.nearHome).length;
      check(nn === Math.min(N.max, N.want) && s.contracts.length === 4, `${mode}: one card per check, at most ${N.max} (want ${N.want})`, nn);
      // 해 볼 만한 짧은 의뢰가 이미 want 장 있으면 바꾸지 않는다
      far(); for (let i = 0; i < N.want; i++) s.contracts.push(G.makeContract({ province: 'royal', issuer: 'crown', type: 'hunt', level: 1, days: 1 }));
      const before = JSON.stringify(s.contracts.map((x) => x.id));
      G.nearBoardCheck();
      check(JSON.stringify(s.contracts.map((x) => x.id)) === before, `${mode}: ${N.want} winnable 1-day cards keep the board`);
      far(); s.day = N.until + 1; G.nearBoardCheck();
      check(!s.contracts.some((x) => x.nearHome), `${mode}: nothing after day ${N.until}`);
      out.push(`${mode} ${c && `${c.province}/★${c.level}/${c.days}d`}`);
    }
    return out.join(' · ');
  },
  'scourge-cap'() {
    const MAX = 4, out = [];
    // 3 → 4 허용, 확장한 땅은 직전 주인(자유 도시)을 적어 둔다
    {
      const { s, spawn, steps } = scourgeBase(4);
      check(spawn === 'oasis,sandtemple', 'sand scourge rises on the temple and the oasis (fixed roll 0.21)', spawn);
      check(steps.join() === '3,4', '2 -> 3 -> 4 provinces allowed', steps.join());
      check(s.scourge.origin.chainmarket === 'cities' && s.scourge.origin.shipyard === 'cities', 'expansion keeps the previous owner', JSON.stringify(s.scourge.origin));
    }
    // 자동 만료: 미수락 방어전이 26일에 국력대로 결판 → 4 → 5 금지, 소식과 실제가 같다
    {
      const { G, s } = scourgeBase(4);
      const c = smugglersDefence(G);
      check(!!c && c.issuer === 'cities' && c.target === SK && c.expires === 25, 'smugglers defence offered (cities vs scourge, expires day 25)', c && `${c.issuer} ${c.target} ${c.expires}`);
      s.day = 26;
      G.worldDaily();
      const news = worldNews(G, 26), pr = s.provinces.smugglers;
      check(G.provincesOf(SK).length <= MAX && G.owner('smugglers') === 'cities', 'auto expiry: the scourge keeps at most 4 provinces', `${G.provincesOf(SK).join(',')} smugglers=${G.owner('smugglers')}`);
      check(!news.some((x) => x.includes('「밀수꾼 부두」를 빼앗았습니다')), 'auto expiry: no capture news for the 5th province', news.join(' | '));
      check(news.some((x) => x.includes('「밀수꾼 부두」는 넘어가지 않았습니다') && x.includes(`(장악도 ${pr.control})`)), 'auto expiry: the news states the real control', `${pr.control} ${news.join(' | ')}`);
      out.push(`expiry smugglers=${G.owner('smugglers')}/${pr.control} n=${G.provincesOf(SK).length}`);
    }
    // 85/86 경계: 방어 배율 1, −35 → 50 이면 세계 2 비수도 이전 기준(campaignFlipAt 50)으로 0 을 거치지 않고 넘어갈 자리
    [[4, 85, 'cities', 50], [4, 86, 'cities', 51], [3, 85, SK, 35], [3, 86, 'cities', 51], [4, 30, 'cities', 1]].forEach(([n, ctl, owner, after]) => {
      const { G, ctx, s } = scourgeBase(n);
      s.provinces.smugglers.control = ctl;
      check(V(ctx, 'DOCTRINES.cities.defense') === 1, 'cities defence multiplier 1');
      G.autoResolveCampaign({ attacker: SK, defender: 'cities' }, 'smugglers');
      const won = worldNews(G, s.day).some((x) => x.includes('「밀수꾼 부두」 결전') && x.includes('승리'));
      check(won, `auto decisive battle at control ${ctl}: the scourge wins (fixed roll)`);
      check(G.owner('smugglers') === owner && s.provinces.smugglers.control === after && G.provincesOf(SK).length <= MAX,
        `auto decisive battle with ${n} provinces at control ${ctl}: smugglers ${owner} @${after}`, `${G.owner('smugglers')} @${s.provinces.smugglers.control} n=${G.provincesOf(SK).length}`);
      if (owner === SK) check(s.scourge.origin.smugglers === 'cities', '3 -> 4 by the flip rule keeps the previous owner');
      out.push(`${n}@${ctl}->${G.owner('smugglers') === SK ? 'taken' : 'held'}/${s.provinces.smugglers.control}`);
    });
    // 일상 압박이 0 을 찍어도 (보고 줄 = 실제 장악도)
    {
      const { G, s } = scourgeBase(4);
      s.provinces.smugglers.control = 3;
      const rec = [];
      G.changeControl('smugglers', -10, SK, rec);
      check(G.owner('smugglers') === 'cities' && s.provinces.smugglers.control === 1 && rec[0].d === -2, 'press to 0 at 4 provinces: holds at 1, report delta matches', JSON.stringify(rec));
    }
    // 플레이어 방어 실패 / 성공 (결과 주입)
    const defence = (n, outcome) => {
      const { G, s } = scourgeBase(4);
      const c = smugglersDefence(G);
      if (n === 3) G.transferProvince('chainmarket', 'cities');   // 부두와 맞닿은 조선소는 그대로 두고 3곳으로
      const report = { standing: [], control: [], notes: [] }, before = s.provinces.smugglers.control;
      G.applyContractEffects(c, outcome, report, () => 0.5);
      const sum = report.control.filter((x) => x.p === 'smugglers').reduce((a, x) => a + x.d, 0);
      return { G, s, report, before, sum };
    };
    {
      const { G, s, report, before, sum } = defence(4, 'fail');
      check(G.owner('smugglers') === 'cities' && G.provincesOf(SK).length === MAX, 'player defence failure at 4: no 5th province', `${G.owner('smugglers')} n=${G.provincesOf(SK).length}`);
      check(before + sum === s.provinces.smugglers.control && sum < 0, 'player defence failure: report control line matches the real control', `${before}+${sum} vs ${s.provinces.smugglers.control}`);
      check(report.notes.some((x) => x.includes('넘어가지 않았지만')), 'player defence failure: report says the province held', report.notes.join(' | '));
      out.push(`defence fail ${before}->${s.provinces.smugglers.control}`);
    }
    {
      const { G, s, before } = defence(4, 'success');
      check(G.owner('smugglers') === 'cities' && s.provinces.smugglers.control === Math.min(100, before + 40), 'player defence success keeps it (+40)', `${G.owner('smugglers')} ${s.provinces.smugglers.control}`);
    }
    // 길드 결전의 「넘어가지 않음」은 수도 분기처럼 평평하게 CAPITAL_FALL_AT (교리 방어 배율 없음 — 붉은 모래 부족 0.7 이어도 −40), 최소 1
    {
      const { G, ctx, s } = scourgeBase(4);
      const FALL = V(ctx, 'CAPITAL_FALL_AT'), p = G.provincesOf('clans').find((q) => !G.isCapital(q));
      check(V(ctx, 'DOCTRINES.clans.defense') !== 1, 'clans defence multiplier is not 1');
      [[90, 90 - FALL], [FALL - 5, 1]].forEach(([c0, c1]) => {
        s.provinces[p].control = c0;
        const report = { standing: [], control: [], notes: [] };
        G.scourgeHeld(p, SK, report);
        check(G.owner(p) === 'clans' && s.provinces[p].control === c1 && report.control.length === 1 && report.control[0].d === c1 - c0,
          `full scourge guild win on a clans province at ${c0}: flat -${FALL} (min 1), report matches`, `${s.provinces[p].control} ${JSON.stringify(report.control)}`);
      });
    }
    {
      const { G, s } = defence(3, 'fail');
      check(G.owner('smugglers') === SK && G.provincesOf(SK).length === MAX && s.scourge.origin.smugglers === 'cities', 'player defence failure at 3: 3 -> 4 allowed, previous owner kept');
    }
    // 토벌: 저장/다시 열기 뒤에도 확장한 땅은 살아 있는 직전 주인에게 (사슬 시장 → 자유 도시, 붉은 모래 부족이 아니라)
    {
      const { G } = scourgeBase(4);
      check(reload(G), 'save/reload round trip (scourge)');
      G.endScourge('slain');
      const o = (p) => G.owner(p);
      check(o('chainmarket') === 'cities' && o('shipyard') === 'cities' && o('oasis') === 'cities' && o('sandtemple') === 'khan', 'slaying returns every province to its living previous owner',
        ['chainmarket', 'shipyard', 'oasis', 'sandtemple'].map((p) => `${p}=${o(p)}`).join(' '));
    }
    // 토벌 전 재탈환 · 재점령 (직전 주인), 일반 세력 이전
    {
      const { G, s } = scourgeBase(4);
      check(G.transferProvince('chainmarket', 'cities') === true && G.owner('chainmarket') === 'cities' && G.provincesOf(SK).length === 3, 're-taking before slaying works');
      s.provinces.chainmarket.control = 1; G.changeControl('chainmarket', -4, SK);
      check(G.owner('chainmarket') === SK && s.scourge.origin.chainmarket === 'cities', 're-occupation (3 -> 4) keeps the previous owner');
      G.transferProvince('oasis', 'corsairs');
      s.provinces.oasis.control = 1; G.changeControl('oasis', -4, SK);
      check(G.owner('oasis') === SK && s.scourge.origin.oasis === 'cities', 're-occupation from a third party keeps the original owner of a starting province', JSON.stringify(s.scourge.origin));
      G.transferProvince('chainmarket', 'corsairs');
      s.provinces.chainmarket.control = 1; G.changeControl('chainmarket', -4, SK);
      check(G.owner('chainmarket') === SK && s.scourge.origin.chainmarket === 'cities', 're-occupation from a third party keeps the first recorded previous owner', JSON.stringify(s.scourge.origin));
      G.transferProvince('shipyard', 'cities');
      const o0 = JSON.stringify(s.scourge.origin), ord = G.provincesOf('crown')[1], to = 'north';
      check(G.transferProvince(ord, to) === true && G.owner(ord) === to && JSON.stringify(s.scourge.origin) === o0, 'ordinary faction transfer unchanged (no scourge origin)');
      G.endScourge('slain');
      check(G.owner('shipyard') === 'cities' && G.owner('chainmarket') === 'cities' && G.owner('oasis') === 'cities' && G.owner('sandtemple') === 'khan' && !G.isDestroyed('corsairs'),
        'slaying after re-take/re-occupation: retaken stays, re-occupied returns to its living original owner (not the third party)',
        ['chainmarket', 'shipyard', 'oasis'].map((p) => `${p}=${G.owner(p)}`).join(' '));
    }
    // 직전 주인이 멸망했으면 기존 대체 규칙 (가장 센 살아 있는 이웃, 없으면 주민)
    {
      const { G, ctx, s } = scourgeBase(4);
      G.provincesOf('cities').slice().forEach((p) => G.transferProvince(p, 'clans'));
      check(G.isDestroyed('cities'), 'cities destroyed for the fallback check');
      const ADJ = V(ctx, 'ADJACENCY'), FK = V(ctx, 'FACTION_KEYS');
      const expect = {};
      G.provincesOf(SK).forEach((p) => {
        const near = ADJ[p].map((q) => G.owner(q)).filter((x) => FK.includes(x) && !G.isDestroyed(x));
        expect[p] = s.scourge.origin[p] === 'khan' ? 'khan' : near.length ? near.sort((a, b) => G.strength(b) - G.strength(a))[0] : 'locals';
      });
      G.endScourge('slain');
      check(Object.entries(expect).every(([p, f]) => G.owner(p) === f), 'dead previous owner: existing fallback rule', JSON.stringify(expect));
    }
    // 큰 재앙의 이전은 상한과 상관없다
    {
      const { G, ctx, s } = scourgeBase(4);
      G.breakSeal(G.sealByKey('frosttomb'), 'north');
      const cal = s.calamity, p = G.reachable(cal, G.warsOf(cal)[0])[0];
      check(!!cal && G.transferProvince(p, cal) === true && G.owner(p) === cal, 'great calamity transfer unchanged while a full scourge is up', `${cal} ${p}`);
      check(V(ctx, 'WORLD.rules.scourge.max') === MAX, 'rules.scourge.max is 4');
    }
    return out.join(' · ');
  },
  // 2. 미뤄 둔 봉인 경로의 토벌 소식 (Q44 시드 4172 왕국 반란 승리 · 4442 왕국 반란 진행, 그리고 acting lead 의 130일 대조 — 검은 서약 승리·성광 봉인 미뤄짐):
  // 망자 군단이 깨어 있는 동안 패권이 반란에 몰려 큰 봉인이 공명으로 미뤄진다. 첫 토벌의 세계 소식은 토벌 사실만, 아침 문구는 구원으로 끝나는 토벌에만
  'slain-news'() {
    const out = [];
    const MORNING = '대륙에 다시 아침이 찾아옵니다';
    [[4172, 'crown', true], [4442, 'crown', false], [4172, 'church', true]].forEach(([seed, h, all]) => {
      const { G, ctx } = freshGame(mulberry(seed));
      const s = G.state;
      s.day = 130;
      seed = `${seed} ${h}`;
      const rb = G.triggerRebellion(h, 'world');
      G.breakSeal(G.sealByKey('frosttomb'), 'north');
      const cap = V(ctx, 'CAPITALS')[h], seal = G.sealsOf(h).find((x) => x.grade === 'great');
      if (all) G.provincesOf(h).slice().forEach((p) => { if (!G.isDestroyed(h)) G.transferProvince(p, rb.cult); });
      else G.transferProvince(cap, rb.cult);
      G.sealWorldDaily();
      check(s.calamity === 'dead' && s.seals[seal.key].result === 'resonance' && G.deferredSealBreaks().map((x) => x.seal.key).join() === seal.key,
        `${seed}: ${seal.key} deferred (resonance) while the dead are up`, `${s.calamity} ${JSON.stringify(s.seals[seal.key])} ${rb.end}`);
      check(all ? rb.end === 'won' : !rb.end, `${seed}: rebellion ${all ? 'won' : 'in progress'}`, rb.end);
      s.pendingReports = [];
      const day = s.day, F = V(ctx, 'FACTIONS.dead');
      G.defeatCalamity();
      const news = worldNews(G, day), slain = news.filter((x) => x.includes(`${F.leader} 토벌!`));
      const q = s.pendingReports, rep = q.find((r) => r.title === `${F.leader} 토벌`);
      check(slain.length === 1 && !slain[0].includes('아침') && !news.some((x) => x.includes(MORNING)), `${seed}: first slaying world news reports only the slaying`, slain.join(' | '));
      check(!!rep && rep.text.includes('아침은 아직 오지 않았습니다'), `${seed}: slaying report says morning has not come`, rep && rep.text);
      const order = q.map((r) => r.title.endsWith('토벌') ? 'slain' : r.title === '불길한 징조' ? 'omen' : r.title.endsWith('대두') ? 'rise' : r.title === '반군 합류' ? 'join' : r.special).join('>');
      check(/^slain>(omen>)?rise(>join)?$/.test(order) && s.calamity === seal.holds && !s.over && !(s.endings || []).length, `${seed}: slain > omen > rise, no ending`, `${order} ${s.calamity} ${s.over}`);
      const B = V(ctx, `FACTIONS[${JSON.stringify(seal.holds)}]`);
      const i0 = s.log.findIndex((l) => l.text === slain[0]), iRise = s.log.findIndex((l) => l.text.includes(`${B.name} 대두`));
      check(i0 > iRise && iRise >= 0, `${seed}: guild log has the slaying before the rise`);
      check(reload(G), `${seed}: save/reload round trip`);
      const s2 = G.state;
      check(s2.pendingReports.map((r) => r.title).join('>') === q.map((r) => r.title).join('>') && worldNews(G, day).join('\n') === news.join('\n'), `${seed}: news and report queue survive save/reload`);
      // 두 번째 토벌: 구원으로 끝난다 → 아침 문구
      s2.pendingReports = [];
      s2.day++;
      G.defeatCalamity();
      const news2 = worldNews(G, s2.day);
      check(news2.some((x) => x.includes(`${B.leader} 토벌!`) && x.includes(MORNING)) && s2.ending && s2.ending.key === 'salvation', `${seed}: second slaying ends in salvation with the morning line`, `${news2.join(' | ')} ${s2.ending && s2.ending.key}`);
      out.push(`${seed} ${order} ${seal.holds} -> ${s2.ending && s2.ending.key}`);
    });
    // 일반 구원 (미룬 봉인 없음): 아침 문구 그대로
    {
      const { G, ctx } = freshGame(mulberry(4172));
      const s = G.state;
      G.breakSeal(G.sealByKey('frosttomb'), 'north');
      const F = V(ctx, 'FACTIONS.dead');
      G.defeatCalamity();
      check(worldNews(G, s.day).includes(`☀ ${F.leader} 토벌! ${F.name}${V(ctx, `josa(${JSON.stringify(F.name)}, '이', '가')`)} 무너지고 대륙에 다시 아침이 찾아옵니다.`) && s.ending && s.ending.key === 'salvation',
        'plain world-2 salvation keeps the morning line');
    }
    return out.join(' · ');
  },
  // 3. 명소 (M7, migration.md §5 Landmarks · §4.4-5): 주인 효과 (국력·방어·수도 함락선·회복), 길드 혜택 (우호 45+), 원군 (답 30),
  // 주인이 바뀌면 효과와 소식이 따라가고, 재앙이 쥐면 주인 효과와 원군 자리(괴물)를 물려받는다 (답 31). 방문 기록, 깃털, 저장 왕복
  landmarks() {
    const out = [];
    const { G, ctx } = freshGame(mulberry(4172));
    const s = G.state, LM = V(ctx, 'WORLD.landmarks');
    s.rep = 100000;   // 모든 지방을 연다 (provinceOpen)
    check(s.landmarksSeen && s.landmarksSeen.royal === 1, 'home landmark seen from day 1 (new game, before any lmDaily)', JSON.stringify(s.landmarksSeen));
    G.lmDaily();      // 첫날: 주인만 적는다
    check(s.lmHeld && s.lmHeld.runemine === 'crown' && G.landmarkSeen('royal'), 'first day records holders and the home landmark as seen', JSON.stringify(s.landmarksSeen));
    // 주인 효과: 국력
    const pw0 = { crown: G.lmPower('crown'), north: G.lmPower('north') };
    check(pw0.crown === LM.pactflame.owner.strength + LM.runemine.owner.strength && pw0.north === LM.valencastle.owner.strength, 'crown/north landmark strength', JSON.stringify(pw0));
    const st0 = { crown: G.strength('crown'), north: G.strength('north') };
    G.transferProvince('kingsmine', 'north');
    const pw1 = { crown: G.lmPower('crown'), north: G.lmPower('north') };
    check(pw1.crown === pw0.crown - LM.runemine.owner.strength && pw1.north === pw0.north + LM.runemine.owner.strength, 'rune mine strength moves with the province', JSON.stringify(pw1));
    check(G.strength('north') > st0.north && G.strength('crown') < st0.crown, 'strength follows (north up, crown down)', `${st0.north}->${G.strength('north')} ${st0.crown}->${G.strength('crown')}`);
    G.lmDaily();
    const news = s.log.filter((l) => l.kind === 'world' && l.text.includes('명소 「왕립 룬석 광산」'));
    check(news.length === 1 && news[0].text.includes(V(ctx, 'FACTIONS.north.name')) && !/undefined|\{/.test(news[0].text), 'world news line when a landmark changes hands', news.map((l) => l.text).join(' | '));
    // 수도 함락선 (맹약의 불 -10): 왕도는 장악도 30 초과면 버틴다 (기본 40)
    s.provinces.royal.control = 35;
    check(G.capitalFallAt('royal') === 30 && G.capitalHolds('royal', 'north') === true, 'pact flame: royal holds at 35 (falls at 30)', G.capitalFallAt('royal'));
    s.provinces.royal.control = 30;
    check(G.capitalHolds('royal', 'north') === false, 'royal falls at 30');
    s.provinces.royal.control = 70;
    // 방어: 국경 요새 ×0.8 (교리 방어 위에)
    s.provinces.border.control = 60; s.provinces.granary.control = 60;
    G.changeControl('border', -10, 'north'); G.changeControl('granary', -10, 'north');
    check(60 - s.provinces.border.control < 60 - s.provinces.granary.control, 'border fort defence x0.8', `${s.provinces.border.control} vs ${s.provinces.granary.control}`);
    // 길드 혜택: 왕의 다리 (왕관령 이동 -1일) — 왕국 우호 45 이상일 때만
    setStanding(G, 'crown', 0);
    const tr0 = G.lmTravel('granary');
    setStanding(G, 'crown', 60);
    check(tr0 === 0 && G.lmTravel('granary') === 1 && G.lmTravel('valen') === 0, 'kings bridge travel -1 only at standing 45+ and only in its region');
    // 원군 (답 30): 왕국 의뢰 · 왕관령 → 맹약의 불의 왕실 근위대가 첫 지원 부대 자리에
    const cr = G.makeContract({ province: 'granary', issuer: 'crown', type: 'hunt' });
    const rf = G.lmReinforce(cr), g = G.muster(cr, []).groups.find((x) => x.landmark);
    check(rf && rf.ally && rf.ally.lm === 'pactflame' && g && g.side === 0 && g.name.startsWith(LM.pactflame.reinforce.unit), 'crown contract in the crownlands gets the royal guard', g && g.name);
    check(!G.lmReinforce(G.makeContract({ province: 'valen', issuer: 'north', type: 'hunt' })) || G.lmReinforce(G.makeContract({ province: 'valen', issuer: 'north', type: 'hunt' })).ally.f === 'north', 'reinforcement only for the holder');
    // 주인이 바뀌면 원군도 따라간다: 왕도를 북부가 쥐면 북부 의뢰(왕관령)에 왕실 근위대, 왕국 의뢰에는 국경 요새의 궁수
    G.setOwner('royal', 'north');
    const rfN = G.lmReinforce(G.makeContract({ province: 'granary', issuer: 'north', type: 'hunt' })), rfC = G.lmReinforce(G.makeContract({ province: 'granary', issuer: 'crown', type: 'hunt' }));
    check(rfN && rfN.ally.lm === 'pactflame' && rfC && rfC.ally.lm === 'borderfort', 'reinforcement moves with ownership', `${rfN && rfN.ally.lm} ${rfC && rfC.ally.lm}`);
    G.setOwner('royal', 'crown');
    // 재앙이 쥐면 (답 31): 서리 무덤이 깨져 망자 군단 → 룬석 광산·겨울문 요새를 쥐면 국력·지역 공격·원군 자리(괴물)를 물려받는다
    G.breakSeal(G.sealByKey('frosttomb'), 'north');
    const cal = s.calamity;
    check(cal === 'dead', 'dead rise', cal);
    const calPw0 = G.lmPower(cal), calSt0 = G.strength(cal);
    G.setOwner('kingsmine', cal); G.setOwner('nfort', cal);
    check(G.lmPower(cal) === calPw0 + LM.runemine.owner.strength && G.strength(cal) > calSt0, 'calamity inherits owner strength', `${calPw0}->${G.lmPower(cal)}`);
    check(Math.abs(G.lmAttackMul(cal, 'frost') - 1.15) < 1e-9 && G.lmAttackMul(cal, 'royal') === 1 && G.lmAttackMul('jarls', 'frost') === 1, 'winter gate held by a calamity: frostmarch attack +15%');
    check(!G.lmOpen(LM.runemine), 'no guild benefit from a calamity-held landmark');
    const cc = G.makeContract({ province: 'frost', issuer: 'jarls', target: cal, type: 'raid' });
    const rfo = G.lmReinforce(cc), sp = G.muster(cc, []);
    const fg = sp.groups.find((x) => x.side === 1 && x.landmark === 'wintergate');
    check(rfo && rfo.foe && rfo.foe.lm === 'wintergate' && fg && fg.units.every((u) => u.mon), 'calamity reinforce slot becomes its monsters', fg && fg.name);
    // 재앙 원군의 조건 (검토 2026-12-02): 아직 지어지지 않은 새 마탑은 원군을 내지 않고, 와이번 둥지의 원군은 마물 군단만 (calamityHeld.only)
    G.setOwner('nfort', 'north'); G.setOwner('manaspring', cal);
    const rfT = G.lmReinforce(G.makeContract({ province: 'frost', issuer: 'jarls', target: cal, type: 'raid' }));
    check(!G.lmNeeds(LM.newtower) && !(rfT && rfT.foe), 'unbuilt new tower gives the calamity no reinforcement', JSON.stringify(rfT));
    G.setOwner('manaspring', 'north'); G.setOwner('nfort', cal);
    G.setOwner('wyverncliff', cal);
    const rfW = G.lmReinforce(G.makeContract({ province: 'oasis', issuer: 'cities', target: cal, type: 'raid' }));
    check(!(rfW && rfW.foe) && G.lmLines(LM.wyvernnests).some(([a]) => a.startsWith(V(ctx, 'FACTIONS.beasts.name'))), 'wyvern nests: everyBattle only for the beasts', JSON.stringify(rfW));
    // 소식은 효과만 적는다: 봉인지·수도 같은 이름은 「힘」이 아니다 (얼음 옥좌는 효과가 없어 「힘을 얻습니다」 없이)
    G.lmDaily(); G.setOwner('icethrone', cal); G.lmDaily();
    const nI = s.log.filter((l) => l.kind === 'world' && l.text.includes(`「${LM.icethrone.name}」`));
    check(nI.length === 1 && !nI[0].text.includes('힘을 얻습니다') && !nI[0].text.includes('봉인지'), 'news tail lists effects only', nI.map((l) => l.text).join(' | '));
    G.setOwner('khanate', cal); G.lmDaily();
    const nK = s.log.filter((l) => l.kind === 'world' && l.text.includes(`「${LM.khantent.name}」`));
    check(nK.length === 1 && nK[0].text.includes('힘을 얻습니다 (원정 거리 최소 2)') && !nK[0].text.includes('수도'), 'calamity news names the landmark power', nK.map((l) => l.text).join(' | '));
    check(G.lmReach(cal) === 2 && G.lmReach('khan') === 0, 'khan tent reach 2 moves to the holder');
    G.setOwner('khanate', 'khan'); G.setOwner('icethrone', 'jarls'); G.setOwner('wyverncliff', 'clans');
    // 수도 명소의 길드 혜택: 본래 세력이 쥐면 그 세력의 신뢰 혜택 자리, 빼앗기면 새 주인 우호 45+ (본래 세력 혜택을 이미 받으면 겹치지 않음)
    setStanding(G, 'church', 0); setStanding(G, 'cities', 0); setStanding(G, 'crown', 60);
    check(!G.lmOpen(LM.cathedral), 'cathedral held by the church: the church perk is the benefit');
    G.setOwner('sanctum', 'crown'); G.setOwner('port', 'crown');
    check(G.lmOpen(LM.cathedral) && Math.abs(G.lmShopCut() - 0.15) < 1e-9, 'captured capital landmarks open for the new holder at 45+', G.lmShopCut());
    setStanding(G, 'church', 60);
    check(!G.lmOpen(LM.cathedral), 'no double benefit with the original perk');
    G.setOwner('sanctum', 'church'); G.setOwner('port', 'cities'); setStanding(G, 'church', 0);
    // 해방 의뢰는 해방하는 쪽(부족·칸국)이 낸다 — 노예 시장을 쥔 자유 도시가 아니라
    setStanding(G, 'clans', 60); setStanding(G, 'khan', 0);
    let lc = null;
    for (let i = 0; i < 40 && !lc; i++) { s.contracts = []; G.lmWeekly(); lc = s.contracts.find((x) => x.lm === 'chainmarket'); }
    check(lc && lc.issuer === 'clans', 'liberation contract issued by the liberators', lc && `${lc.title} ${lc.issuer}`);
    s.contracts = [];
    // 길드 방문 기록 (M8 역사 탭 landmark:<영지>)
    check(!G.landmarkSeen('frost'), 'frost not seen yet');
    G.lmVisit('frost'); G.lmVisit('granary');
    check(s.landmarksSeen.frost === s.day && G.landmarkSeen('granary'), 'visit recorded', JSON.stringify(s.landmarksSeen));
    // 원군 글은 부대와 정예 수 (GPT Q51: 「왕실 근위대 2」 인데 3명이 섰다 — 부대 3~4명 중 앞 count 명이 정예)
    check(G.lmReinforceText(LM.pactflame) === `${LM.pactflame.reinforce.unit} 부대 (정예 ${LM.pactflame.reinforce.count}명 포함)` && g.units.length > LM.pactflame.reinforce.count
      && G.lmReinforceLabel('u', 2, 'L') === 'u 부대 (L, 정예 2명 포함)',
      'reinforcement text names the group and its elites', `${G.lmReinforceText(LM.pactflame)} / ${g.units.length} units`);
    // 해금 전 누설 (GPT Q51, SPOILERS.md 4): 잿불 요람은 story:titan:1 전에는 주인이 누구든 「산의 문」, 어느 명소 글에도 「용의 맹약」이 없다. 해금 뒤에는 본래 이름
    {
      const em = LM.embercradle, ho = G.owner(em.province), tc = s.captains.titan, ch0 = tc.ch;
      const allText = () => Object.values(LM).map((l) => G.lmLines(l).map((x) => x.join(': ')).join(' / ')).join(' | ');
      check(!G.gateLinked() && G.lmOwnerTags(em) === '봉인지 (산의 문)' && !allText().includes('용의 맹약'), 'ember cradle reads 산의 문 before story:titan:1', G.lmOwnerTags(em));
      G.setOwner(em.province, 'crown');
      check(G.lmOwnerTags(em) === '봉인지 (산의 문)' && !allText().includes('용의 맹약'), 'still 산의 문 when the crown holds it', G.lmOwnerTags(em));
      G.setOwner(em.province, ho);
      tc.ch = 2;
      check(G.gateLinked() && G.lmOwnerTags(em) === '봉인지 (용의 맹약)', 'after story:titan:1 the seal name shows', G.lmOwnerTags(em));
      tc.ch = ch0;
    }
    // 설명 글: 모든 명소가 빈칸·undefined 없이
    const bad = Object.values(LM).filter((l) => G.lmLines(l).some(([a, b]) => !b || /undefined|null|NaN/.test(a + b)));
    check(!bad.length, 'landmark lines are filled', bad.map((l) => l.key).join(','));
    check(reload(G), 'save/reload round trip with landmark state');
    out.push(`crown ${pw0.crown}->${pw1.crown}, north ${pw0.north}->${pw1.north}, ${cal} +${G.lmPower(cal) - calPw0}, foe group 「${fg && fg.name}」`);
    // 본거지 방문 (GPT Q51): 1일 차에 출격해 2일 차에 다른 명소에서 돌아와도 (lmDaily 전) 본거지는 1일 차 방문으로 남는다. 장부가 없던 옛 저장은 처음 본 날로
    {
      const { G: G3, ctx: c3 } = freshGame(mulberry(31));
      const s3 = G3.state, kb = V(c3, 'WORLD.landmarks.kingsbridge.province');
      s3.day = 2; G3.lmVisit(kb);
      check(s3.landmarksSeen.royal === 1 && s3.landmarksSeen[kb] === 2 && G3.landmarkSeen('royal'), 'home stays a day-1 visit when the first return is elsewhere', JSON.stringify(s3.landmarksSeen));
      delete s3.landmarksSeen; s3.day = 5; G3.lmVisit(kb);
      check(s3.landmarksSeen.royal === 5 && s3.landmarksSeen[kb] === 5, 'old save without the ledger: home recorded on first sight', JSON.stringify(s3.landmarksSeen));
    }
    // 깃털: 성광 봉인(가라앉은 수도원)은 교단 우호 45+ 에서 봉인 강화 의뢰 → 이기면 깃털
    {
      const { G: G2 } = freshGame(mulberry(77));
      const s2 = G2.state;
      s2.rep = 100000;
      setStanding(G2, 'church', 60);
      let c = null;
      for (let i = 0; i < 40 && !c; i++) { s2.contracts = []; G2.lmWeekly(); c = s2.contracts.find((x) => x.lm === 'sunkenabbey'); }
      check(!!c && c.lmFeather && c.title.includes('봉인 강화'), 'seal-strengthening contract at the sunken abbey', c && c.title);
      const rep2 = { notes: [] };
      if (c) G2.lmContractWon(c, rep2);
      check(!!(s2.feathers && s2.feathers.sunkenabbey) && rep2.notes.length === 1, 'feather earned', JSON.stringify(s2.feathers));
      setStanding(G2, 'church', 10); s2.contracts = [];
      for (let i = 0; i < 20; i++) G2.lmWeekly();
      check(!s2.contracts.some((x) => x.lm === 'sunkenabbey'), 'no seal contract below standing 45 / after the feather');
      out.push(`feather ${c && c.lmFeather}`);
    }
    return out.join(' · ');
  },
  // 봉인 강화 의뢰가 이미 바뀐 봉인을 가리킬 때 (M7, docs/agents/tasks/M7-landmark-feather-stale-offer.md, js/faction.js lmStale): 100일 검은 제단(북부)의
  // 「봉인 강화」, 101일 다른 큰 재앙이 깨어 있는 동안 북부가 몰려 서리 무덤이 공명 (북부·의뢰주는 살아 있다).
  // ① 미출격: 그날 게시판·지도에서 내려가고 (fillContracts), 저장 불러오기·열어 둔 파견 창·옛 카드 식별자로도 출격할 수 없다. 다른 명소·일반 의뢰·의뢰주는 그대로
  // ② 이미 출격: 굳힌 전투 그대로, 보통 귀환 보상은 그대로, 깃털·「봉인을 다졌다」 없이 까닭 한 줄 (총괄 결정). 봉인이 그대로인 대조: 깃털 1회·정상 보고·다시 열기 유지
  'landmark-stale'() {
    const out = [];
    const greatOf = (G, f) => G.sealsOf(f).find((x) => x.grade === 'great');
    const ready = (G) => {   // 직속 용병단을 다시 보낼 수 있게 (시험 장치)
      const s = G.state;
      s.mercs.forEach((m) => { if (m.companyId != null) { m.status = 'idle'; m.fatigue = 0; delete m.missionId; } });
      s.companies.forEach((co) => { co.missionId = null; });
      const co = G.ownCompanies()[0];
      return [{ companyId: co.id, memberIds: G.availableMembers(co).map((m) => m.id) }];
    };
    // 100일: 북부·교단 우호 60 → 검은 제단과 가라앉은 수도원의 봉인 강화, 일반 의뢰 하나
    const setup = (seed) => {
      const { G, ctx } = freshGame(mulberry(seed));
      const s = G.state;
      s.rep = 100000; s.gold = 100000; s.day = 100; s.pendingReports = [];
      setStanding(G, 'north', 60); setStanding(G, 'church', 60);
      let c = null, other = null;
      for (let i = 0; i < 60 && !(c && other); i++) {
        s.contracts = []; G.lmWeekly();
        c = s.contracts.find((x) => x.lm === 'blackaltar'); other = s.contracts.find((x) => x.lm === 'sunkenabbey');
      }
      const plain = G.makeContract({ province: 'royal', issuer: 'crown', type: 'hunt' });
      s.contracts.push(plain);
      check(!!c && !!other && c.issuer === 'north' && !!c.lmFeather, 'black altar seal contract posted by the north', c && `${c.title} ${c.issuer}`);
      return { G, ctx, c, other, plain };
    };
    // 101일: 엘프의 큰 봉인이 깨져 큰 재앙이 깨어 있고, 북부가 몰려 서리 무덤은 공명만 한다
    const resonate = (G) => {
      const s = G.state, g = ['elves', 'cities', 'crown'].find((x) => greatOf(G, x) && greatOf(G, x).key !== 'frosttomb' && greatOf(G, x).key !== greatOf(G, 'church').key);
      s.day = 101;
      (s.cornered = s.cornered || {})[g] = { q: 0, done: 101, how: 'quarter', cause: 'war' }; G.breakSeal(greatOf(G, g), g);
      s.cornered.north = { q: 0, done: 101, how: 'quarter', cause: 'war' }; G.breakSeal(greatOf(G, 'north'), 'north');
      check(!!s.calamity && s.seals.frosttomb && s.seals.frosttomb.result === 'resonance' && !G.isDestroyed('north'), 'frost tomb resonates while another calamity is awake; the north lives',
        JSON.stringify({ cal: s.calamity, frost: s.seals.frosttomb }));
      return g;
    };
    const resolveWon = (G, c) => {
      const s = G.state, mi = s.missions.find((x) => x.contract.id === c.id);
      s.missions = s.missions.filter((x) => x !== mi);
      mi.chance = 1; s.pendingReports = [];
      G.resolveMission(mi);
      return s.pendingReports.find((r) => r.quest && r.quest.id === c.id);
    };
    const sealedText = (G, rep) => [...rep.notes, ...G.state.log.slice(0, 10).map((l) => l.text)].some((t) => /봉인을 다졌/.test(t));
    // ① 미출격 — 불러오기: 저장된 게시판에 남아 있어도 불러올 때 내리고, 옛 카드 식별자로 출격할 수 없다
    {
      const { G, c, other, plain } = setup(7101);
      const g = resonate(G);
      const nStand = G.standing('north');
      G.save(); G.state = null; G.load();
      const s = G.state;
      check(!s.contracts.some((x) => x.id === c.id), 'load: the stale seal contract is taken down');
      check(s.contracts.some((x) => x.id === other.id) === !G.lmStale(other) && s.contracts.some((x) => x.id === plain.id), 'load: other landmark / plain contracts stay');
      G.dispatch(c.id, ready(G));
      check(!s.missions.some((mi) => mi.contract.id === c.id), 'old card id: no dispatch');
      check(G.standing('north') === nStand && !G.isDestroyed('north'), 'issuer untouched');
      out.push(`load: stale card dropped (calamity ${s.calamity} via ${g})`);
    }
    // ① 미출격 — 열어 둔 파견 창 (같은 판에서 바로 dispatch): 내리고 출격하지 않는다. 그날 게시판 정리(fillContracts)도 내린다, 만료(expires)를 기다리지 않는다
    {
      const { G, c, other, plain } = setup(7102);
      resonate(G);
      const s = G.state;
      check(c.expires > s.day && s.contracts.some((x) => x.id === c.id), 'not yet expired, still on the board before the day ends');
      const stale = G.lmStale(c);
      check(!!stale && !G.lmStale(other) && !G.lmStale(plain), 'only the black altar contract is stale');
      G.dispatch(c.id, ready(G));
      check(!s.missions.length && !s.contracts.some((x) => x.id === c.id), 'open dialog: refused and taken down');
      check(s.contracts.some((x) => x.id === other.id) && s.contracts.some((x) => x.id === plain.id), 'other contracts stay');
      // 그날 게시판 정리 (nextDay 끝의 fillContracts): 같은 기록의 카드를 다시 두어도 내린다
      s.contracts.push({ ...c, id: s.nextId++ });
      G.fillContracts(false);
      check(!s.contracts.some((x) => x.lm === 'blackaltar'), 'board refresh takes the stale card down');
      // 하루를 넘기면 lmWeekly 도 다시 올리지 않는다 (봉인 기록)
      for (let i = 0; i < 20; i++) G.lmWeekly();
      check(!s.contracts.some((x) => x.lm === 'blackaltar'), 'not reposted');
      // 다른 명소 의뢰는 그대로 출격된다
      G.dispatch(other.id, ready(G));
      check(s.missions.some((mi) => mi.contract.id === other.id), 'another landmark contract still dispatches');
      out.push(`open dialog: refused (${G.lmStaleWhy(stale)})`);
    }
    // ② 이미 출격: 출격 → 공명 → 저장·불러오기 (굳힌 전투 그대로) → 이긴 귀환: 보수·명성 그대로, 깃털·「봉인을 다졌다」 없음, 까닭 한 줄
    // 대조: 봉인이 그대로면 같은 출격이 깃털 1회 · 정상 보고 · 다시 열어도 유지
    const golds = {};
    for (const changed of [true, false]) {
      const { G, c } = setup(7103);
      G.dispatch(c.id, ready(G));
      let s = G.state;
      const mi0 = s.missions.find((x) => x.contract.id === c.id);
      check(!!mi0, `${changed ? 'stale' : 'control'}: dispatched`);
      const frozen = JSON.stringify(mi0);
      if (changed) resonate(G); else s.day = 101;
      check(reload(G), 'save/reload with the mission out');
      s = G.state;
      check(JSON.stringify(s.missions.find((x) => x.contract.id === c.id)) === frozen, 'the saved mission is unchanged');
      s.day = 102;
      const rep = resolveWon(G, c);
      check(!!rep && rep.outcome !== 'fail' && rep.outcome !== 'disaster', 'won', rep && rep.outcome);
      golds[changed] = rep && rep.gold;
      if (changed) {
        const lines = rep.notes.filter((t) => t.includes(c.lmFeather));
        check(!(s.feathers && s.feathers.blackaltar) && !sealedText(G, rep), 'stale: no feather, no 「봉인을 다졌다」', JSON.stringify({ f: s.feathers, notes: rep.notes }));
        check(lines.length === 1 && /공명/.test(lines[0]), 'stale: one line explaining the seal changed', JSON.stringify(rep.notes));
        check(rep.gold > 0 && rep.rep > 0, 'stale: normal mission rewards kept', `${rep.gold} ${rep.rep}`);
        out.push(`dispatched then resonated: gold ${rep.gold}, rep ${rep.rep}, note 「${lines[0]}」`);
      } else {
        check(s.feathers && s.feathers.blackaltar && s.feathers.blackaltar.day === 102 && sealedText(G, rep) && rep.notes.filter((t) => /봉인을 다진/.test(t)).length === 1, 'control: one feather and the normal report', JSON.stringify(s.feathers));
        G.lmContractWon(c, { notes: [] });
        check(Object.keys(s.feathers).length === 1, 'control: no second feather');
        check(reload(G) && G.state.feathers.blackaltar, 'control: feather kept after reload');
        for (let i = 0; i < 20; i++) G.lmWeekly();
        check(!G.state.contracts.some((x) => x.lm === 'blackaltar'), 'control: no repost after the feather');
        out.push(`control: feather ${c.lmFeather} day 102`);
      }
    }
    check(golds.true === golds.false, 'stale and control returns pay the same gold', JSON.stringify(golds));
    // 까닭 한 줄도 공개 이름만 (SPOILERS.md 4): 잿불 요람의 봉인 강화가 바뀌면 gateLinked 전에는 「산의 문」
    {
      const { G, ctx } = freshGame(mulberry(7105));
      const em = V(ctx, 'WORLD.landmarks.embercradle'), s = G.state;
      (s.seals = s.seals || {})[em.owner.seal] = { day: 1, by: 'clans', result: 'resonance' };
      const st = G.lmStale({ lm: 'embercradle', lmFeather: G.lmFeatherName(em) });
      check(!G.gateLinked() && st && G.lmStaleWhy(st).startsWith('산의 문') && !G.lmStaleWhy(st).includes('용의 맹약'), 'stale line names 산의 문 before story:titan:1', st && G.lmStaleWhy(st));
    }
    // 진 출격: 까닭 한 줄은 지더라도 적고, 깃털은 없다
    {
      const { G, c } = setup(7104);
      G.dispatch(c.id, ready(G));
      resonate(G);
      const s = G.state, mi = s.missions.find((x) => x.contract.id === c.id);
      s.missions = s.missions.filter((x) => x !== mi);
      mi.chance = 0; if (mi.spec && mi.spec.bm) { mi.spec.bm = null; mi.rseed = mi.rseed || 1; }
      s.pendingReports = []; s.day = 102;
      G.resolveMission(mi);
      const rep = s.pendingReports.find((r) => r.quest && r.quest.id === c.id);
      check(rep && !(s.feathers && s.feathers.blackaltar) && rep.notes.filter((t) => t.includes(c.lmFeather)).length <= 1, 'lost stale mission: no feather', rep && rep.outcome);
      out.push(`lost: ${rep && rep.outcome}`);
    }
    return out.join(' · ');
  },
  // 5. 연대기 (M8, migration.md §5 Content): 해금 키 갈래마다 진실이 열리는지, 열리기 전에는 글이 어디에도 없는지 (docs/world_v2/SPOILERS.md)
  history() {
    const out = [];
    const { G, ctx } = freshGame(mulberry(5208), { fullRoster: true });
    const ERAS = V(ctx, 'WORLD.eras'), HER = V(ctx, 'HEROES'), CAP = V(ctx, 'CAPTAINS'), PROV = V(ctx, 'PROVINCES');
    const truths = ERAS.flatMap((e) => e.truths.map((t, i) => ({ e, t, k: `${e.key}:${i}` })));
    check(ERAS.length === 9 && truths.length >= 13 && ERAS.every((e) => e.name && e.years && e.public), 'nine eras with public text exported to WORLD.eras', `${ERAS.length} eras, ${truths.length} truths`);
    truths.forEach(({ t }) => {
      const [kind, id, n] = t.unlock.split(':'), who = HER[id] || CAP[id];
      check(kind === 'always' || (kind === 'story' && who && who.chapters.length > +n) || (kind === 'landmark' && PROV[id] && (PROV[id].landmarks || []).length > 0), `unlock key resolves: ${t.unlock}`);
    });
    const news = () => G.state.log.filter((l) => l.text.includes('연대기에 새 기록')).map((l) => l.text);
    // 잠긴 진실의 글이 화면 자료·일지에 새지 않는다. 잠긴 줄은 글 없이 해금 갈래만
    const noLeak = (when) => {
      const view = G.historyView(), shown = JSON.stringify(view) + JSON.stringify(G.state.log);
      const leaked = truths.filter(({ t }) => !G.truthOpen(t) && shown.includes(t.text)).map((x) => x.k);
      const lockedRows = view.flatMap((e) => e.truths).filter((t) => !t.open);
      check(!leaked.length && lockedRows.every((t) => t.text == null && /이야기|명소/.test(t.hint)), `${when}: no locked truth text in the view or the log`, leaked.join(','));
    };
    // 이 진실이 열렸고, 그 시대의 소식이 정확히 한 줄 (진실 글 없이)
    const opened = (k, label) => {
      const x = truths.find((y) => y.k === k), line = `📜 연대기에 새 기록: ${x.e.name}`;
      const n = news().filter((t) => t === line).length;
      check(G.truthOpen(x.t) && G.state.truthsSeen[k] === G.state.day && n === 1 && !news().some((t) => t.includes(x.t.text)), `${label}: ${x.t.unlock} opens with one news line`, `${n} × 「${line}」`);
    };
    // 새 게임: always 만 열려 있고, 소식 없이 적기만 한다
    let s = G.state;
    check(s.truthsSeen && Object.keys(s.truthsSeen).join() === 'rift:0' && s.truthsSeen['rift:0'] === 0 && !news().length, 'new game: only the always truth, recorded quietly', JSON.stringify(s.truthsSeen));
    noLeak('day 1');
    G.historyCheck();
    check(!news().length, 'nothing new → no news');
    // story:<용병대장>:<n> — 우르그(titan) 0장 → 거인의 황혼 진실 하나, 1장 → 봉인의 해 진실 (용의 맹약 셋) 하나
    s.day = 10;
    G.completeCaptainChapter({ key: 'titan', ch: 0 }, mulberry(1));
    G.historyCheck();
    opened('gatekeepers:1', 'captain story');
    check(!G.truthOpen(truths.find((x) => x.k === 'sealing:1').t), 'titan chapter 1 truth still locked after chapter 0');
    noLeak('after titan 0');
    // story:<특별 용병>:<n> — 아스텔 0장으로는 아무것도 안 열리고, 1장을 마치면 세 시대의 진실 넷이 한꺼번에 (시대마다 한 줄)
    s.day = 20;
    s.heroes.astel = { appeared: true, hired: true, ch: 0, dead: false };
    G.completeStory({ hero: 'astel', ch: 0 });
    const n0 = news().length;
    G.historyCheck();
    check(news().length === n0, 'astel chapter 0 opens nothing (keys are story:astel:1)');
    s.day = 21;
    G.completeStory({ hero: 'astel', ch: 1 });
    G.historyCheck();
    ['wings:0', 'tower:0', 'tower:3', 'omens:2'].forEach((k) => check(s.truthsSeen[k] === 21, `astel 1 opens ${k}`));
    opened('wings:0', 'hero story'); opened('tower:0', 'hero story'); opened('omens:2', 'hero story');
    check(news().filter((t) => t.endsWith('마탑의 시대')).length === 1, 'two truths of one era → one news line');
    noLeak('after astel 1');
    // landmark:<영지> — 대성당령(sanctum)을 다녀온 귀환 (resolveMission 의 lmVisit → historyCheck): 그날 바로 열린다
    s.day = 30; s.rep = 100000; s.gold = 100000; s.pendingReports = [];
    const c = G.makeContract({ province: 'sanctum', issuer: 'church', type: 'hunt' });
    s.contracts.push(c);
    const co = G.ownCompanies()[0];
    G.dispatch(c.id, [{ companyId: co.id, memberIds: G.availableMembers(co).map((m) => m.id) }]);
    const mi = s.missions.find((x) => x.contract.id === c.id);
    check(!!mi && !G.truthOpen(truths.find((x) => x.k === 'sealing:0').t), 'sanctum truth locked before the visit');
    s.missions = s.missions.filter((x) => x !== mi);
    mi.chance = 0; if (mi.spec && mi.spec.bm) { mi.spec.bm = null; mi.rseed = mi.rseed || 1; }   // 져도 다녀온 것 (lmVisit 은 이기든 지든)
    G.resolveMission(mi);
    opened('sealing:0', 'landmark visit (lost mission)');
    noLeak('after sanctum');
    // 저장 왕복: 장부가 그대로, 다시 부르면 소식이 늘지 않는다
    const before = news().length;
    check(reload(G), 'save/reload keeps the chronicle record');
    G.historyCheck();
    check(news().length === before, 'no repeated news after reload');
    // 장부 전의 저장: 불러올 때 이미 열린 것을 소식 없이 (0 으로) 적는다 — 그 뒤 첫 귀환이 연 것과 섞이지 않게
    s = G.state;
    delete s.truthsSeen;
    const n1 = news().length;
    G.save(); G.state = null;
    check(G.load(), 'pre-record save loads');
    s = G.state;
    check(news().length === n1 && s.truthsSeen && ['rift:0', 'sealing:0', 'wings:0', 'gatekeepers:1'].every((k) => s.truthsSeen[k] === 0), 'save without the record: open truths recorded quietly at load', JSON.stringify(s.truthsSeen));
    // story:<용병대장>:<n> 를 실제 귀환으로 (resolveMission → completeCaptainChapter → 끝의 historyCheck): 카시안 1장 → 노래의 시대, 그날 소식 한 줄
    s.day = 40;
    s.mercs.forEach((m) => { if (m.status === 'injured') { m.status = 'idle'; m.injury = 0; } });
    s.captains.spellblade.ch = 1;
    check(!G.truthOpen(truths.find((x) => x.k === 'song:0').t), 'spellblade chapter 1 truth locked before the return');
    const sc = G.makeContract({ province: CAP.spellblade.chapters[1].province, issuer: 'church', type: 'hunt' });
    sc.capStory = { key: 'spellblade', ch: 1 };
    s.contracts.push(sc);
    const co2 = G.ownCompanies().find((x) => G.availableMembers(x).length);
    G.dispatch(sc.id, [{ companyId: co2.id, memberIds: G.availableMembers(co2).map((m) => m.id) }]);
    const mi2 = s.missions.find((x) => x.contract.id === sc.id);
    s.missions = s.missions.filter((x) => x !== mi2);
    mi2.chance = 1; if (mi2.spec && mi2.spec.bm) { mi2.spec.bm = null; mi2.rseed = mi2.rseed || 1; }
    G.resolveMission(mi2);
    check(s.captains.spellblade.ch === 2, 'spellblade chapter 1 completed by the return', JSON.stringify(s.captains.spellblade));
    opened('song:0', 'captain story via resolveMission');
    noLeak('after spellblade 1');
    // 연대기 화면 자료: 시대 9개 모두 공개 글, 열린 진실만 글
    const view = G.historyView();
    check(view.length === 9 && view.every((e) => e.text) && view.flatMap((e) => e.truths).filter((t) => t.open).length === Object.keys(s.truthsSeen).length, 'history view: nine eras, open rows match the record');
    out.push(`open ${Object.keys(s.truthsSeen).length}/${truths.length}, news ${news().length}`);
    // 지방 설명 (SPOILERS.md 4): 잿불 요람은 story:titan:1 전에는 「맹약」 문장을 뺀다
    {
      const { G: G2 } = freshGame(mulberry(5209));
      const d0 = G2.provinceDesc('dragon');
      check(!G2.gateLinked() && d0 && !d0.includes('맹약') && G2.provinceDesc('royal') === PROV.royal.desc, 'dragon desc hides the pact before story:titan:1', d0);
      G2.completeCaptainChapter({ key: 'titan', ch: 0 }, mulberry(2)); G2.completeCaptainChapter({ key: 'titan', ch: 1 }, mulberry(3));
      check(G2.gateLinked() && G2.provinceDesc('dragon') === PROV.dragon.desc, 'dragon desc in full after story:titan:1', G2.provinceDesc('dragon'));
      check(Object.keys(PROV).every((p) => G2.provinceDesc(p) === PROV[p].desc), 'other provinces show desc as is');
    }
    // 대사 (migration.md §5 Content): 루치아의 예언 뒷구절은 소개가 아니라 1장을 마친 뒤 (SPOILERS.md 12), 데스 나이트는 서리 무덤에서
    const lb = CAP.lightbearer, dh = CAP.demonhunter || HER.demonhunter, said = (ls) => ls.map((l) => l[1]).join(' ');
    check(!said(lb.intro).includes('심판') && said(lb.chapters[0].after).includes('그가 어둠을 택하면 날개가 다시 내려와 그를 심판하리라'), 'prophecy line after Lucia chapter 1, not in her intro');
    check(said(dh.chapters[1].before).includes('서리 무덤') && !said(dh.chapters[1].before).includes('문이 보낸'), 'demonhunter chapter 2: the death knight comes from the frost tomb');
    return out.join(' · ');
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
  if (U[name]) { const before = fails; console.log(`  ${U[name]()}${fails > before ? ` (${fails - before} failed)` : ''}`); return; }
  const out = summary[name] = {};
  // 결정 전 결착(tiebreak)은 100일까지 재앙이 없어야 발동한다. 정해진 8시드에서 재앙이 일찍 오면 발동 판이 3/8 밑으로 떨어지므로(12-03 D10 영입 숫자 뒤 2/8),
  // 이 두 시나리오만 발동·확인 판이 RUNS×3/8 에 닿을 때까지 시드를 이어 붙인다(최대 RUNS×2). 문의 뜻(그 경로를 최소 3번 확인)은 그대로다.
  const tb = name === 'tiebreak' || name === 'tiebreak-conquest';
  for (let i = 0; i < RUNS || (tb && i < RUNS * 2 && (tbChecked[name] || 0) < RUNS * TB_MIN_SHARE); i++) {
    const st = name === 'clans-gate' ? { variant: ['rise', 'resonance', 'crack'][i % 3] }
      : name === 'tiebreak' ? { target: ['crown', 'north', 'cities', 'church', 'elves', 'clans'][i % 6] }
      : name === 'tiebreak-conquest' ? { traitor: i % 2 === 0 }
      : name === 'totalwar-early' ? { guild: i % 2 === 0 } : {};
    let G0 = null, ctx0 = null;
    const r = run(1000 + i, DAYS, 'all', { policy: sc.policy,
      onStart(G, ctx) {
        G0 = G; ctx0 = ctx; if ((sc.onDay || sc.fixture) && !sc.noFixture) sealFixture(G);
        // 패권 섬멸전 (paceRule 5): 세계를 손보는 옛 시나리오는 섬멸전 없이 그 갈래만 본다 (억지로 불린 세력이 과팽창으로 잡히지 않게). 섬멸전은 annihilation 시나리오가 본다
        if ((sc.onDay || sc.fixture) && !sc.war) V(ctx, 'if (typeof HEGEMON_WAR !== "undefined") HEGEMON_WAR.off = true');
      },   // 세계를 손보는 시나리오·darkness 만 (salvation 은 보통 판 그대로)
      onDay(G, ctx) { if (sc.onDay) sc.onDay(G, ctx, st); },
      onReport(rep, G, ctx) { if (sc.onReport) sc.onReport(rep, G, ctx, st); } });
    const line = sc.after ? sc.after(G0, ctx0, st, r) : '';
    endingTextOk(G0);
    const key = r.w2.ending ? r.w2.ending.key : 'running';
    out[key] = (out[key] || 0) + 1;
    console.log(`  seed ${1000 + i}: day ${r.day} ${line}`);
  }
  console.log(`  endings: ${JSON.stringify(out)}`);
  if (forceSkipped[name]) check(forceSkipped[name] * 4 <= RUNS, `${name}: at least 3/4 of the runs forced`, `${forceSkipped[name]} of ${RUNS} skipped`);
  if (name === 'tiebreak' || name === 'tiebreak-conquest') check((tbChecked[name] || 0) >= RUNS * TB_MIN_SHARE, `${name}: at least ${Math.ceil(RUNS * TB_MIN_SHARE)} runs fired and checked (seeds topped up to ${RUNS * 2} at most)`, `${tbChecked[name] || 0} checked`);
});
// 전면전 공략 보장 합계 (totalwar 계열 봇 판): 기본 8판 이상으로 totalwar 를 돌렸으면 실패 귀환 뒤 다시 오른 카드가 적어도 한 번은 있어야 한다 (정확한 날짜는 totalwar-fixed)
if (twTotals.decl) {
  console.log(`\n== total-war capital-assault cards: ${twTotals.posted}/${twTotals.decl} declarations got a card, ${twTotals.reposts} re-posts (${twTotals.afterFail} after a failed return)`);
  if (SCEN.includes('totalwar') && RUNS >= 8) check(twTotals.afterFail >= 1, 'total war: a capital-assault card was re-posted after a failed return in the bot runs', JSON.stringify(twTotals));
}
console.log(`\n${fails ? `${fails} check(s) failed` : 'all checks passed'}`);
process.exit(fails ? 1 : 0);
