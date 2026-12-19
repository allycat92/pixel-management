#!/usr/bin/env node
// 헤드리스 밸런스 시뮬레이터: 단순한 봇이 길드를 운영하며 N판을 돌린다.
//   node tools/sim/bot.js [runs=12] [days=365] [mode=all|monster]
//   SIM_ROOT=/path/to/other/checkout node tools/sim/bot.js ...   (다른 체크아웃의 js/ 로 비교. 옛 대륙을 없애기 전의 체크아웃도
//                  Game.devWorld = 2 로 에르덴을 돌린다. 세계 2 가 없던 체크아웃은 오류)
//   SIM_SEED=1 (기본) — 판마다 seed+i 로 Math.random 을 고정해 재현 가능하게 돌린다.
//   SIM_JSON=1 — 요약 대신 판별 결과를 JSON 으로 출력
//   SIM_OATH_CAL=beasts|demons|dead|blight|deep|rr — 서약 재앙 고정 또는 시드 순환 (SIM_OATH=1 전용)
//   SIM_PROMO_GUARD=payday — 승급 전에 미룬 급료를 포함한 정산액을 남긴다 (SIM_OATH=1 전용)
//   SIM_OATH_RESERVE=1 — 수도 공략 준비 5일 전부터 강한 용병단 둘을 남긴다 (SIM_OATH=1 전용)
//   SIM_OATH=1 — 주마다 어둠의 거래, 첫 재앙에 서약, 추종 의뢰 우선. 결과에 타락 도달일과 서약 기록을 덧붙인다.
//   SIM_SHADOW=1 — 귀환 때의 그림자 능력치 전투(js/muster.js shadowResolve)도 돌린다 (14배쯤 느리다. 결과는 같아야 한다 — 그림자가 게임을
//                  건드리지 않는지 보는 시험. 기본은 끔: 일상 검사(md5)를 빠르게. 측정은 tools/sim/shadow.js)
//   새 게임은 늘 대륙 에르덴 (89 영지, js/worlds/v2.js). 옛 대륙(세계 1)은 2026-12-02 에 없앴다. SIM_WORLD=2 (opts.world 2)는
//                  옛 명령이 그대로 돌게 받기만 한다 (아무것도 바꾸지 않는다). 다른 값은 오류
//   SIM_TB_FORCE=1 — 세계 2 봉인의 속삭임(타이 브레이커, M6)의 옛 시험 장치 (Game.tbForce): 멸망·몰림 기록을 보지 않게 했다. 주인 결정 2026-12-02 8
//                  (「100일까지 큰 재앙이 깨어나지 않았을 때」) 뒤로는 보통 판과 조건이 같다 — 큰 재앙이 이미 깨어났으면 그대로 없다
//   --resolve battle (또는 SIM_RESOLVE=battle) — 3단계 전투 모드로 돌린다 (Game.RESOLVE = 'battle': 굳힌 편성의 전투가 결과를 정한다).
//                  봇은 의뢰를 다섯 단어 예상으로 고른다 (우세·압도는 받고, 백중은 가끔). 요약에 단어별 승률·날짜 구간·부상·사망을 더한다.
//                  기본 'roll' 은 오늘 게임 그대로다 (md5 기준 불변).
//                  4단계: 보낸 인원별 단어 승률, 시간이 다해 진 전투(인원별·유형별), 게시판 폭을 재앙이 일어난 판/아닌 판으로도 나눠 적는다 (stage3_notes.md 「Stage 4」)
//   --jobs N — 판을 N 개 프로세스로 나눠 돌린다 (결과는 같다. 전투 모드는 한 판에 수십 초)
//   SIM_SINKS=refine,sponsor,donate — 후반 금화 소모처를 쓰는 봇 규칙을 켠다 (쉼표로 여럿, opts.sinks 로도). 기본은 끔: 플레이어가 고르는 일이라
//                  기본 봇은 쓰지 않는다 (md5 기준 불변). 켜면 JSON 에 sinks: { refines, refineGold, sponsored, sponsorGold, sponsorWins, sponsorFights } 가 붙는다.
//                  refine — 장비 단련 (js/game.js refine, docs/plans/2026-11-30_late_gold_sinks.md ①)
//                  sponsor — 후원 작전 (js/contract.js sponsorOperation, 같은 문서 ③). 전투·굴림 모드 공용
//   --set KEY=VALUE — 조정값 덮어쓰기 (js/stats.js KN 등, 여러 번). 예: --set BOARD_W=[0.05,0.15,0.2,0.3,0.3] --set BM_CAP_AHEAD=3
//   SIM_ULT_KNOBS='{"tune":{"on":false}}' — 대장 궁극기 조정값 덮어쓰기 (js/classes.js ULT_KNOBS: tune = ULT_TUNE, ult = 대장 키별 CAPTAIN_ULT 수, press = 「압박」 체력 기준).
//                  on:false 는 전투 엔진만 끈다 (굴림 대응·예상은 그대로 — 켬/끔 승률 비교용)
//   SIM_MERIT_KNOBS='{"on":true}' — 단별 합류 보상 켜기 (js/content.js CAPTAIN_MERIT: on, tiers.<단> = { lv, gear, vet, rep, pay } 덮어쓰기). 게임 기본은 꺼짐.
//   SIM_UNIT_KNOBS='{"on":true}' — 일반 대원 유닛 개성화 v2(성장률 값 0–120·특성 칸 2) 켜기, {"on":true,"v":1} = 옛 자질(E~S)·고유 특성 (js/unit_rules.js UNIT_RULES: on, apt.<글자> = { mul, w, cost }, traits, traitCost
//                  덮어쓰기). 게임 기본은 꺼짐. 켜면 새 게임부터 모집소 대원이 만들 때 자질·특성을 굴린다 (소금 주사위 — 세계 난수는 그대로)
//   SIM_LEVEL_KNOBS='{"catchUp":{"perLevel":0}}' — 레벨 속도 조정값 덮어쓰기 (js/classes.js LEVEL_TUNING, 일부만 적으면 나머지는 그대로).
//                  옛 값: '{"missionXp":{"base":15,"perStar":18},"trainXp":5,"catchUp":{"perLevel":0}}' (12-02 레벨 속도 전의 규칙)
//   SIM_PACE_BOT=0|1 — 봇의 새 규칙 정책(침상·승급 금고)만 따로 (없으면 판의 s.paceRule 을 따름). 옛 값 묶음 검증: SIM_PACE_KNOBS on + SIM_LEVEL_KNOBS=old_growth.json + SIM_RANK_KNOBS=old_rank.json + SIM_FACILITY_KNOBS=old_facility.json + SIM_PACE_BOT=0
//   SIM_HERO_KNOBS='{"off":true}' — 영웅 개편(paceRule 4, js/classes.js HERO_PACE) 끄기·표 덮어쓰기 (profiles/old_hero.json). SIM_PACE_KNOBS='{"on":true,"rule":3}' = 12-05 이전 켬 판
//   SIM_PACE_KNOBS='{"on":true}' — 후반 성장 개편 켜기 (js/classes.js PACE_RULES, docs/plans/2026-12-04_late_growth_top_tier.md §3.2·§3.4). 게임 기본은 꺼짐.
//                  켜면 새 게임에 s.paceRule = 3 이 붙고 그 판만 LEVEL_TUNING.pace·RANK_TUNING.pace·FACILITY_TUNING.pace 를 덮은 표를 읽는다 (새 표 값은 SIM_LEVEL_KNOBS='{"pace":{...}}' 로 덮는다)
//                  새 규칙 판에서 옛 성장 값 전부: SIM_LEVEL_KNOBS="$(cat tools/sim/profiles/old_growth.json)" (측정 도구의 「옛 판」 팔, d1-leveling-catchup.js old)
//   SIM_RANK_KNOBS='{"pace":{"midRep":2.25}}' — 명성·등급 조정값 덮어쓰기 (js/data.js RANK_TUNING: 승급 심사 exam · 중반 명성 덤 midRep · 큰 봉인 준비 sealGate).
//                  새 규칙 판에서 옛 등급 값 전부(심사·준비 없음, 덤 2.25): SIM_RANK_KNOBS="$(cat tools/sim/profiles/old_rank.json)".
//                  옛 판 전부 재현: SIM_PACE_KNOBS on + old_growth.json + old_rank.json + old_facility.json + SIM_PACE_BOT=0 → 끈 판 md5
//   SIM_FACILITY_KNOBS='{"pace":{"training":{"share":0.01}}}' — 시설 조정값 덮어쓰기 (js/data.js FACILITY_TUNING: 숙소 침상·훈련장 레벨 몫 훈련·선배 지도 넓힘·승급 교육·
//                  의무실 피로·부상·사망·재활 — 새 규칙 판 s.paceRule >= 3 만). 새 규칙 판에서 옛 시설 효과 전부: SIM_FACILITY_KNOBS="$(cat tools/sim/profiles/old_facility.json)"
//   SIM_SCOUT_KNOBS='{"on":true}' — 스카우팅 영입 켜기 (js/unit_rules.js SCOUT_RULES, 깊이 합침 — {"send":{"k":1.3}} 는 send 의 다른 값을 지우지 않음). 게임 기본은 꺼짐.
//                  켜면 SIM_UNIT_KNOBS on(v2)·SIM_PACE_KNOBS on(rule 8) 판의 새 게임에 s.scoutRule 이 붙는다 (js/scout.js). 끈 판 md5 는 그대로
//   SIM_SCOUT_BOT=fill|base — 스카우팅 판의 봇 정책 (기본 base, opts.scoutBot): fill = 빈 칸 채우기·다시 수소문만, base = + 본거지 숙련병 스카우트·뒷조사·교체 (아래 scoutBot).
//                  스카우팅 판의 JSON 에만 scout: { bot, fee, inspect, hire, hireGold, poached, expired, swap, lastFill, lastSwap, n, gold, left } 가 붙는다.
//                  (P1.5) s.staff 가 있는 판(SCOUT_RULES.staff.on, 기본 켬)은 scout.staff { hires, fee, inspect, wageSum, left, swap, dismiss, maxN, first, last, nInspect, skip, n, wage, roles } 도.
//                  (P2 엔진 B) scout.hero { found, pity, delay, wait } · scout.cap { 소문 대장: [ready, found, 상태] } · scout.capEvent { held, pursued, joined, days(pursuing → 합류) } · n.capPick (갈림길 맞이하기).
//                  스태프만 끈 짝 (c0): SIM_SCOUT_KNOBS='{"on":true,"staff":{"on":false}}'
//                  짝 측정: tools/sim/measure/s1-scout.cjs (끔·fill·base 같은 시드)
//   SIM_MOR_KNOBS='{"on":1}' — MOR: 전투 사기 게이지 켜기·손잡이 덮어쓰기 (js/stats.js Stats.MOR, docs/plans/2026-12-09_morale.md). 기본 켬 (주인 12-10). {"on":0} 은 옛 후퇴·패주 규칙, 옛 md5 (12-10 앞 기준)
//   SIM_CAPPOOL_KNOBS='{"on":false}' — 대장 랜덤 풀을 끄고 기존 시기 대장 전원을 쓴다.
//   SIM_CAPRUMOR_KNOBS='{"on":false}' — CR: 대장 영입 소문·지부 (js/unit_rules.js CAP_RUMOR, 게임 기본 켬) 덮어쓰기. {"on":false} 는 옛 대장 규칙 (조건을 채우면 바로 찾아옴 — 옛 md5 그대로).
//                  {"p":1,"pity":1} 등은 측정용. 소문 판은 봇이 capBranchBot 으로 소문 대장의 지부를 연다 (금화 ≥ 한 주 급료·유지비 + 지부값, 막힌 영지는 같은 지역 가장 싼 영지 — 지역 전체가 막혔으면 이웃 지역 가장 싼 영지).
//                  소문 판의 JSON 에만 capRumor: { cap: { 대장: [ready, rumor, met, 상태, 합류일] }, branch: [[날, 영지, 대장]], branches, how: { roll, pity, scout } } 가 붙는다.
//   SIM_FAC_RESERVE=4 — 시설 쪽 새 규칙 판의 봇: 대장 아닌 예비가 이만큼이면 특별 용병·정예를 더 영입하지 않는다 (기본 4). 적어 두면 옛 시설 판에도 건다 (짝 측정용)
// 게임 스크립트(js/*.js)를 vm 으로 읽어 들이고, UI·그림 없이 Game 만 돌린다.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = process.env.SIM_ROOT || path.resolve(__dirname, '..', '..');
// worlds/v1.js 는 이 트리에 없다 (existsSync 가 거른다). 옛 대륙을 없애기 전의 체크아웃(SIM_ROOT)은 world.js 가 읽을 때 WORLD_V1 이 있어야 해서 남겨 둔다
const FILES = ['data.js', 'classes.js', 'worlds/v1.js', 'worlds/v2.js', 'world.js', 'content.js', 'unit_rules.js', 'game.js', 'company.js', 'faction.js', 'contract.js', 'guild_years.js', 'guild_chapters.js', 'guild_era.js', 'guild_history.js', 'guild_saga.js', 'guild_world.js', 'seal_cycle.js', 'fronts.js', 'evil_path.js', 'captains.js', 'scout.js', 'stats.js', 'morale.js', 'muster.js']
  .filter((f) => fs.existsSync(path.join(ROOT, 'js', f)));   // 능력치 표가 생기기 전의 체크아웃(SIM_ROOT)도 돌릴 수 있게
const HAS_STATS = FILES.includes('stats.js');
// extra: 뒤에 덧붙일 파일(예: battle.js), prelude: 앞에 둘 코드(예: UI 대역)
const LEVEL_KNOBS = process.env.SIM_LEVEL_KNOBS ? JSON.parse(process.env.SIM_LEVEL_KNOBS) : null;
const ULT_KNOBS = process.env.SIM_ULT_KNOBS ? JSON.parse(process.env.SIM_ULT_KNOBS) : null;
const MERIT_KNOBS = process.env.SIM_MERIT_KNOBS ? JSON.parse(process.env.SIM_MERIT_KNOBS) : null;
const UNIT_KNOBS = process.env.SIM_UNIT_KNOBS ? JSON.parse(process.env.SIM_UNIT_KNOBS) : null;
const PACE_KNOBS = process.env.SIM_PACE_KNOBS ? JSON.parse(process.env.SIM_PACE_KNOBS) : null;
const RANK_KNOBS = process.env.SIM_RANK_KNOBS ? JSON.parse(process.env.SIM_RANK_KNOBS) : null;
const FACILITY_KNOBS = process.env.SIM_FACILITY_KNOBS ? JSON.parse(process.env.SIM_FACILITY_KNOBS) : null;
const SCOUT_KNOBS = process.env.SIM_SCOUT_KNOBS ? JSON.parse(process.env.SIM_SCOUT_KNOBS) : null;   // 스카우팅 영입 (js/unit_rules.js SCOUT_RULES) 켜기·깊이 덮어쓰기
const KINGS_N = 4;   // 최종 결전 사천왕의 직속 용병단 수 (js/company.js KINGS_SLOTS)
const BOSS_KNOBS = process.env.SIM_BOSS_KNOBS ? JSON.parse(process.env.SIM_BOSS_KNOBS) : null;   // 지역 보스 규칙 (js/content.js BOSS_RULES) 덮어쓰기. {"on":false,"legacy":true} = 12-05 옛 규칙
const HERO_KNOBS = process.env.SIM_HERO_KNOBS ? JSON.parse(process.env.SIM_HERO_KNOBS) : null;   // 영웅 개편 표 (js/classes.js HERO_PACE) 덮어쓰기. {"off":true} = paceRule 4 판도 옛 영웅 규칙
const CAPPOOL_KNOBS = process.env.SIM_CAPPOOL_KNOBS ? JSON.parse(process.env.SIM_CAPPOOL_KNOBS) : null;
const CAPRUMOR_KNOBS = process.env.SIM_CAPRUMOR_KNOBS ? JSON.parse(process.env.SIM_CAPRUMOR_KNOBS) : null;   // CR: 대장 영입 소문 (js/unit_rules.js CAP_RUMOR) 덮어쓰기. {"on":false} = 옛 대장 규칙
const MOR_KNOBS = process.env.SIM_MOR_KNOBS ? JSON.parse(process.env.SIM_MOR_KNOBS) : null;   // MOR: 전투 사기 게이지 (js/stats.js Stats.MOR) 덮어쓰기. 기본 켬 (주인 12-10 — 새 편성에 사기 규칙). {"on":0} = 옛 규칙·옛 md5
const FAC_BOT_RESERVE = +(process.env.SIM_FAC_RESERVE || 4);   // 시설 쪽 새 규칙 판의 봇: 대장 아닌 예비 상한 (영입만 멈춘다)
const MASTER_WEEKS = +(process.env.SIM_MASTER_WEEKS || 2);   // 새 규칙 판의 봇: 최상급 승급 금고 = 승급비 + 주 지출 × 이 값 + 200 (기본 2. 사람처럼 1 — 등급 정체 측정, docs/plans/2026-12-05_rank_stall.md)
const PACE_BOT = process.env.SIM_PACE_BOT != null && process.env.SIM_PACE_BOT !== '' ? process.env.SIM_PACE_BOT === '1' : null;   // 봇 정책(침상·승급 금고)만: 1 켬 / 0 끔 / 없으면 판을 따름
const FACTION_KEYS_OF = (G) => Object.keys(G.state.factions || {}).filter((f) => !G.isCalamity(f));
function makeScript(extra = [], prelude = '') {
  if (LEVEL_KNOBS) prelude = `var LEVEL_KNOBS = ${JSON.stringify(LEVEL_KNOBS)};\n${prelude}`;
  if (ULT_KNOBS) prelude = `var ULT_KNOBS = ${JSON.stringify(ULT_KNOBS)};\n${prelude}`;
  if (MERIT_KNOBS) prelude = `var MERIT_KNOBS = ${JSON.stringify(MERIT_KNOBS)};\n${prelude}`;
  if (UNIT_KNOBS) prelude = `var UNIT_KNOBS = ${JSON.stringify(UNIT_KNOBS)};\n${prelude}`;
  if (PACE_KNOBS) prelude = `var PACE_KNOBS = ${JSON.stringify(PACE_KNOBS)};\n${prelude}`;
  if (RANK_KNOBS) prelude = `var RANK_KNOBS = ${JSON.stringify(RANK_KNOBS)};\n${prelude}`;
  if (FACILITY_KNOBS) prelude = `var FACILITY_KNOBS = ${JSON.stringify(FACILITY_KNOBS)};\n${prelude}`;
  if (SCOUT_KNOBS) prelude = `var SCOUT_KNOBS = ${JSON.stringify(SCOUT_KNOBS)};\n${prelude}`;
  if (BOSS_KNOBS) prelude = `var BOSS_KNOBS = ${JSON.stringify(BOSS_KNOBS)};\n${prelude}`;
  if (HERO_KNOBS) prelude = `var HERO_KNOBS = ${JSON.stringify(HERO_KNOBS)};\n${prelude}`;
  if (CAPPOOL_KNOBS) prelude = `var CAPPOOL_KNOBS = ${JSON.stringify(CAPPOOL_KNOBS)};\n${prelude}`;
  if (CAPRUMOR_KNOBS) prelude = `var CAPRUMOR_KNOBS = ${JSON.stringify(CAPRUMOR_KNOBS)};\n${prelude}`;   // CR:
  if (MOR_KNOBS) prelude = `var MOR_KNOBS = ${JSON.stringify(MOR_KNOBS)};\n${prelude}`;   // MOR:
  const src = prelude + '\n' + [...FILES, ...extra].map((f) => fs.readFileSync(path.join(ROOT, 'js', f), 'utf8')).join('\n')
    + '\nthis.Game=Game;this.PROMOTIONS=PROMOTIONS;this.PROMOTE_COST=PROMOTE_COST;this.MASTER_COST=MASTER_COST;this.STARTER_CAPTAINS=STARTER_CAPTAINS;this.MASTERS=MASTERS;this.FACILITIES=FACILITIES;'
    + (HAS_STATS ? 'this.Stats=Stats;' : '')
    + (extra.includes('battle.js') ? 'this.Battle=Battle;' : '');
  return new vm.Script(src, { filename: 'game-bundle.js' });
}
let SCRIPT = null;
// 기본 봇은 게임과 똑같이 그림자 전투까지 돌린다 (battle.js 는 그림 없이도 읽힌다): 그림자가 게임의 난수·상태를 건드리지 않는지 md5 로 지킨다.
const SHADOW = HAS_STATS && process.env.SIM_SHADOW === '1';
const OATH = process.env.SIM_OATH === '1';
const OATH_CAL = OATH && process.env.SIM_OATH_CAL;
const OATH_ROTATION = ['beasts', 'demons', 'dead', 'blight', 'deep'];
if (OATH_CAL && OATH_CAL !== 'rr' && !OATH_ROTATION.includes(OATH_CAL)) throw Error('Invalid SIM_OATH_CAL: ' + OATH_CAL);
const OATH_RESERVE = OATH && process.env.SIM_OATH_RESERVE === '1';
const PROMO_PAYDAY = OATH && process.env.SIM_PROMO_GUARD === 'payday';
const CULT_QUESTS = new Set(['oathCapital', 'oath', 'rebellion', 'starvault']);
// 결과를 정하는 방식: 'roll' (기본) | 'battle' (--resolve battle 또는 SIM_RESOLVE=battle)
const argResolve = process.argv.indexOf('--resolve');
const RESOLVE = (argResolve > 0 ? process.argv[argResolve + 1] : process.env.SIM_RESOLVE) === 'battle' && HAS_STATS ? 'battle' : 'roll';
let SCRIPT_BATTLE = null;
const BAND_NAMES = ['무모', '열세', '백중', '우세', '압도'];
const dayBandOf = (d) => (d <= 30 ? '001-030' : d <= 60 ? '031-060' : d <= 120 ? '061-120' : d <= 240 ? '121-240' : '241-365');

function mulberry(seed) {
  let a = seed >>> 0;
  const random = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  random.state=()=>a;
  return random;
}

// 후반 금화 소모처 봇 규칙 (SIM_SINKS / opts.sinks). 하루를 시작할 때 봇의 다른 일보다 먼저, 아래 적힌 순서(후원 → 헌납 → 단련)로 부른다. 난수를 쓰지 않는다
// st: 판마다의 기록 (JSON 의 sinks), on: 켜진 규칙 이름 집합
const sinkReserve = (G) => (G.weeklyWageTotal() + G.weeklyUpkeepTotal()) * 3 + 2000;
const SPONSOR_HOLD = 6000;   // 후원도 켜면 단련은 후원 한 번 값만큼 더 남긴다 (안 그러면 날마다 먼저 도는 단련이 남는 돈을 다 써서 후원이 거의 안 열린다)
const SINK_POLICIES = {
  // 후원 작전: 게시판에 받지 않은 후원 카드가 없고 쉬는 직속 용병단이 있을 때, 목록 맨 위(재앙 먼저)부터 「우세」 작전 하나.
  // 금화가 (주급 + 유지비) 3주치 + 2,000 + 비용을 넘을 때만
  sponsor(G, st) {
    const s = G.state;
    if (s.contracts.some((c) => c.sponsored) || s.gold < sinkReserve(G) + 2000) return;
    if (!G.ownCompanies().some((co) => !co.missionId && G.availableMembers(co).length)) return;
    for (const row of G.sponsorOptions()) {
      const o = row.bands[3];
      if (!o || s.gold < sinkReserve(G) + o.fee) continue;
      const g0 = s.gold;
      if (G.sponsorOperation(o)) { st.sponsored++; st.sponsorGold += g0 - s.gold; if (G.isCalamity(o.target)) st.sponsorCal++; }
      return;
    }
  },
  // 주급·유지비 예비금을 남기고, 상한에서 같은 효과라면 작은 금액을 고른다.
  donate(G, st) {
    const f = G.warChestTargets()[0];
    if (!f) return;
    const spare = G.state.gold - sinkReserve(G);
    const best = G.warChestOptions(f).filter(o => !o.reason && o.gold <= spare)
      .sort((a, b) => a.mod - b.mod || a.gold - b.gold)[0];
    if (best && G.donateWarChest(f, best.tier)) st.donated += best.gold;
  },
  // 장비 단련: 단원이 착용한 전설 장비를 단계가 낮은 것부터 하루 다섯 개까지. 금화가 (주급 + 유지비) 3주치 + 2,000 을 넘는 만큼만 쓴다
  refine(G, st, on) {
    const s = G.state, worn = [], hold = sinkReserve(G) + (on.has('sponsor') ? SPONSOR_HOLD : 0);
    s.mercs.forEach((m) => Object.values(m.equip).forEach((it) => { if (it && G.canRefine(it.id)) worn.push(it); }));
    worn.sort((a, b) => (a.ref || 0) - (b.ref || 0));
    for (const it of worn.slice(0, 5)) {
      const g0 = s.gold;
      if (s.gold >= hold + G.refineCost(it) && G.refine(it.id)) st.refineGold += g0 - s.gold;
    }
  },
};
const sinkList = (names) => {
  names.forEach((k) => { if (!SINK_POLICIES[k]) throw new Error(`unknown sink: ${k} (${Object.keys(SINK_POLICIES).join(', ')})`); });
  return Object.keys(SINK_POLICIES).filter((k) => names.includes(k)).map((k) => SINK_POLICIES[k]);
};
const SINKS = (process.env.SIM_SINKS || '').split(',').map((x) => x.trim()).filter(Boolean);
sinkList(SINKS);

// ───────── 스카우팅 판 봇 scoutBot (docs/plans/2026-12-07_scouting_recruit.md §4.9·§10.2 — s.scoutRule 판만. 끈 판은 아래 옛 모집 고리 그대로) ─────────
// SIM_SCOUT_BOT=fill|base (기본 base, opts.scoutBot). 난수를 쓰지 않고 화면에 보이는 값만 읽는다: 띠 G.prospectBand · 호가 G.prospectAsk · 뒷조사 값 ·
// 스카우트·수소문 값 · 이미 고용한 대원의 성장률. 지원자의 진짜 gv·숨은 특성은 읽지 않는다 (뒷조사한 지원자는 띠가 정확 등급 한 글자).
//   fill (늘): 빈 대원 칸마다 (옛 고리와 같은 꼴) 필요한 직업 ORDER 를 「띠 아래 끝 높은 순 → 호가 싼 순」으로, 호가 ≤ 금화 − 주급합 − 150 인 첫 지원자를 영입해 배속.
//         그 직업에 살 만한 지원자가 없으면 아무 직업에서 같은 순서. 살 만한 지원자가 없고 칸이 남으면 다시 수소문 (주 2번, 금화 > 수수료 + 주급합 + 150).
//         신병은 뒷조사하지 않는다. 급구는 없다
//   base: fill + 별도 금고 R = (주급 + 유지비) × 2 + 2V 위에서만 (sinkReserve 는 D180 잔고를 거의 다 막아 쓰지 않는다)
//         · 본거지 숙련병 스카우트: 이번 주 안 보냈고 돌아오는 중이 아니며 금화 ≥ R + 스카우트 값 (= V)
//         · 뒷조사: 도착한 숙련 지원자 중 띠 윗끝이 A 이상, 금화 ≥ R + 뒷조사 값
//         (봇이 읽는 지원자 칸: 출처(본거지·스카우트)·직업·Lv·뒷조사 여부 — 모두 카드에 보인다)
//         · 교체: 정확 등급 ≥ A, ≥ 가장 약한 직속 대원 등급 + 2, Lv ≥ 그 대원 − 5, 금화 ≥ R + 호가 → 영입해 그 대원 자리에. 약한 대원은 예비(대장 아닌)가
//           FAC_BOT_RESERVE 아래면 예비로, 아니면 해고 (침상이 가득하면 영입 전에 해고). 임무 중인 용병단 대원은 건드리지 않는다 (다음 날). 대상은 gv 가 있는 일반 대원뿐 (대장·영웅·정예 제외)
//         · (P1.5) 길드 스태프 (§10.2, s.staff 판만 — (c0) 짝 {"on":true,"staff":{"on":false}} 은 없음): 아래 staffBot. 금고 R 에 스태프 주급을 더한다
//           R = (주급 + 유지비 + 스태프 주급) × 2 + 2V — 스태프가 늘수록 스카우트·교체가 저절로 준다
//   (P2, §4.9 ④·§10.2 ④⑤ — 아래 모두 base 이상만, 난수 없음)
//         · 지부: K1 거점 수 − 1 곳까지, SCOUT_BRANCH_ORDER(은빛 숲 → 발렌 → 세렌 → 성광령, 본거지 지역은 건너뜀) 지역에서 canBranch 인 영지 중 가장 싼 곳(같으면 키 순서),
//           금화 ≥ R + branchCost, 하루 한 곳
//         · rich (SIM_SCOUT_BOT=rich, 또는 base 에서 금화 ≥ 2R 인 날): 지부 거점에도 숙련병 스카우트 (scoutSendBlock 이 빈 곳, 금화 ≥ R + 값) +
//           랭크 B 부터 대륙 수배 매주 (금화 ≥ R + 3V). rich 짝은 스태프 상한 7 (SCOUT_RULES.staff.botCap 대신 STAFF_BOT_ORDER 전부)
//         · (P1.5 검토 메모 ④) 스태프 줄이기: 금화가 문턱 아래면 우선순위가 가장 낮은 스태프부터 한 명씩 내보낸다 (다음 정산에 한꺼번에 못 받고 떠나는 일을 미리 막음).
//           문턱 SIM_STAFF_CUT: 'eve' (기본) = 정산 전날(daysToPayday 1) 금화 < 다음 정산 몫(paydayTotal — 단원 주급 + 유지비 + 미룬 급료 + 스태프 주급)이면
//           정산 몫 안에 들 때까지 낮은 우선순위부터 (정산은 주급 큰 순으로 주고 못 받은 쪽이 한꺼번에 떠나므로, 미리 낮은 쪽만 덜어 높은 쪽을 지킴) /
//           'R' = 메모 글자 그대로 금화 < R, 7일에 한 번 한 명 / 'pay' = 금화 < (주급 + 유지비 + 스태프 주급) × 1.5 이면 날마다.
//           48판 (12-08): 'R' 은 판당 내보냄 중앙 14·고용 19, 'pay' 도 판당 11 — 중반 금화가 늘 R·주 지출 1.5배 언저리라 고용 문턱(R + 계약금 + 주급 × 8)과
//           붙어 사고 내보내기를 되풀이해 D181–300 스태프 주급이 30일 2.8–3.0k 로 줄고 계약금만 쌓였다. 그래서 기본은 정산 전날만 보는 'eve'
//         · 교체 레벨 규칙: 지원자 Lv ≥ 약한 대원 Lv − SIM_SCOUT_SWAP_LV (기본 5, P1 검토 메모의 −5 → −3 손잡이)
//   fillr (P1 검토 메모 — 다시 수소문 측정): fill 과 같되, 필요한 직업에 살 만한 지원자가 없으면 다른 직업으로 넘어가기 전에 먼저 다시 수소문 (주 2번, 같은 금화 조건)
//   sec (P1.5 검토 메모 ⑤ — 비서 창설 결속도): base 와 같되, 비서를 맨 앞에 두고 금고 R 없이(금화 ≥ 계약금 + 주급 × 8 + 200) 먼저 고용하며,
//         비서가 자리 잡기 전에는 두 번째 용병단부터 세우지 않는다 (D90 까지 — 그 뒤에는 base 처럼). 짝: 같은 봇에 측정 도구가 창설 결속도를 20 으로 되돌린 판 (s1-scout.cjs sec0)
const SCOUT_BOTS = ['fill', 'fillr', 'base', 'rich', 'sec'];
const SCOUT_SWAP_LV = +(process.env.SIM_SCOUT_SWAP_LV || 5);   // 교체: 지원자 Lv ≥ 약한 대원 Lv − 이 값
const SCOUT_BRANCH_ORDER = ['silverwood', 'duchies', 'serencoast', 'holylands'];   // §10.2 ④ 봇 지부 지역 순서 (E·D 지역)
const STAFF_CUT = process.env.SIM_STAFF_CUT || 'eve';   // 메모 ④ 스태프 줄이기 문턱: 'eve' | 'pay' | 'R'
if (!['eve', 'pay', 'R'].includes(STAFF_CUT)) throw new Error(`unknown SIM_STAFF_CUT: ${STAFF_CUT} (eve, pay, R)`);
const SEC_HOLD_DAY = 90;   // sec 봇: 비서 없이 두 번째 용병단을 미루는 마지막 날
const SCOUT_BOT = process.env.SIM_SCOUT_BOT || 'base';
if (!SCOUT_BOTS.includes(SCOUT_BOT)) throw new Error(`unknown SIM_SCOUT_BOT: ${SCOUT_BOT} (${SCOUT_BOTS.join(', ')})`);
const scoutBotStats = () => ({ lastFill: 0, lastSwap: 0, n: { fill: 0, fillVet: 0, refresh: 0, empty: 0, poor: 0, send: 0, inspect: 0, swap: 0, benched: 0, dismissed: 0,
  sendFar: 0, hunt: 0, branch: 0, richDays: 0, staffCut: 0 }, gold: { fill: 0, refresh: 0, send: 0, inspect: 0, swap: 0, sendFar: 0, hunt: 0, branch: 0 },
  staff: { maxN: 0, first: 0, last: 0, inspect: 0, skip: 0, cutAt: -99 }, firstBranch: 0, firstHunt: 0 });
// ───────── 길드 스태프 봇 staffBot (P1.5, docs/plans/2026-12-07_scouting_recruit.md §10.2 — base 봇·s.staff 판만, 난수 없음) ─────────
// 화면에 보이는 값만 읽는다: 카드의 역할·띠(G.staffBand — 뒷조사 전엔 범위)·계약금(G.staffAsk — 뒷조사 전엔 띠 평균)·뒷조사 값·주급 범위,
// 자리(시설 1단계 이상), 지금 그 자리 사람의 등급. 카드의 진짜 등급 c.g 는 읽지 않는다 (뒷조사·한 등급 카드는 띠가 곧 등급).
//   1. 원하는 카드: 자리가 열렸고 (비었고 고용 수 < 상한 cap) 또는 (띠 아래 끝 > 지금 사람 등급 — 교체는 상한과 무관)
//   2. 두 등급에 걸친 띠 카드(계약금 띠 평균 ≥ 500 — 견습~숙련 500 · 숙련~명인 1,500)는 뒷조사부터:
//      띠 위 끝이 지금 사람보다 높을 때만, 금화 ≥ R + 뒷조사 값 + 띠 평균 계약금 + 위 끝 주급 × 8. 한 등급 카드(견습 등)는 뒷조사하지 않는다
//   3. 고용: 원하는 카드이고 띠가 한 등급(뒷조사 뒤 포함), 금화 ≥ R + 계약금 + 주급 × 8 → G.scoutHireStaff
//   순서: 역할 우선 STAFF_BOT_ORDER (의무관 → 사범 → 관리인 → 비서 → 접수원 → 정보상 → 전속상인) → 띠 아래 끝 높은 순 → 계약금 싼 순 → 먼저 온 순.
//   P1.5 는 효과가 붙는 4역(SCOUT_RULES.staff.live)만 카드로 나온다 — 나머지 셋은 카드가 없어 저절로 건너뛴다
//   상한 cap = SCOUT_RULES.staff.botCap (P2 측정 12-08: 4 → 5 — 7역이 모두 살아난 뒤 4명이면 D181–300 스태프 주급 30일 4.5k 로 §12 선 5–8k 아래, 5명 5.7k)
const STAFF_BOT_ORDER = ['medic', 'trainer', 'keeper', 'secretary', 'clerk', 'informant', 'merchant'];
// sec 봇 (메모 ⑤): 비서가 맨 앞이고, 비서 카드는 금고 R 없이 산다 (secFirst)
function staffBot(G, st, R, cap, secFirst) {
  const s = G.state;
  if (!s.staff) return;
  const T = st.staff, count = () => Object.keys(s.staff).length;
  const curG = (role) => { const p = G.staffCurrent(role); return p ? p.g : -1; };
  const want = (c, b) => G.staffSeatOpen(c.role) && (curG(c.role) < 0 ? count() < cap : b.lo > curG(c.role));
  const order = secFirst ? ['secretary', ...STAFF_BOT_ORDER.filter((r) => r !== 'secretary')] : STAFF_BOT_ORDER;
  const rk = (role) => { const i = order.indexOf(role); return i < 0 ? 99 : i; };
  const keep = (c) => (secFirst && c.role === 'secretary' && !G.staffCurrent('secretary') ? 200 - R : 0);   // 비서 첫 고용: R 대신 200
  const cards = G.staffCards().slice().sort((a, b) => rk(a.role) - rk(b.role) || G.staffBand(b).lo - G.staffBand(a).lo || G.staffAsk(a) - G.staffAsk(b) || pkNum(a) - pkNum(b));
  cards.forEach((c) => {
    if (!G.staffFind(c.key)) return;   // 같은 날 앞 카드로 이미 사라짐 (목록 넘침)
    let b = G.staffBand(c);
    if (b.lo !== b.hi) {
      if (!G.staffSeatOpen(c.role) || b.hi <= curG(c.role) || (curG(c.role) < 0 && count() >= cap)) return;
      const fee = G.staffInspectCost(c);
      if (G.staffAsk(c) < 500 || s.gold < R + keep(c) + fee + G.staffAsk(c) + G.staffWage(b.hi) * 8) return;
      if (!G.staffInspect(c.key)) return;
      T.inspect++;
      b = G.staffBand(c);
    }
    if (!want(c, b)) return;
    if (s.gold < R + keep(c) + G.staffAsk(c) + G.staffWage(b.lo) * 8) { T.skip++; return; }
    if (!G.scoutHireStaff(c.key)) return;
    if (!T.first) T.first = s.day;
    T.last = s.day;
    T.maxN = Math.max(T.maxN, count());
  });
}
const SCOUT_CAP_KEYS = (G) => G.capScoutKeys ? G.capScoutKeys() : [];
// ───────── CR: 대장 소문 지부 봇 capBranchBot (docs/plans/2026-12-09_captain_rumor_branch.md — s.capRumor 판만, 기본 봇·scoutBot 모두, 난수 없음) ─────────
// 소문은 났지만 연락이 닿지 않은 대장(G.capRumorUnmet — 소문 난 순)을 보고 하루 한 곳: 그 지방에 지부를 세울 수 있으면(canBranch) 그곳,
// 막혀 있으면(평판 0 미만·전면전·재앙 — capBlockedWhy) 같은 지역에서 세울 수 있는 가장 싼 영지(같으면 키 순서), 지역 어디에도 세울 수 없으면
// 이웃 지역(G.capNeighborRegions — 주인 12-09 「이웃 지역 지부」)에서 세울 수 있는 가장 싼 영지. 금화 ≥ 예비금 + 지부 값일 때만.
// 예비금 = (주급 + 유지비) × 2 + 200 (시설 증축과 같은 꼴). 하루 고리에서 시설·창설보다 먼저 — 사람도 소문 대장의 지부를 먼저 연다.
// 기록 (JSON capRumor.branch): [날, 영지, 대장]
function capBranchBot(G, st, PROV) {
  const s = G.state;
  if (!s.capRumor || !G.capRumorUnmet) return;
  const reserve = G.weeklyWageTotal() + G.weeklyUpkeepTotal();
  for (const key of G.capRumorUnmet()) {
    const p = s.captains[key].loc;
    if (!p || G.capContact(key)) continue;
    let pv = null;
    if (G.canBranch(p)) pv = p;
    else if (G.capBlockedWhy(G.canBranchWhy(p))) {
      if (G.capBranchAlt) pv = G.capBranchAlt(p);   // 화면의 「<지방> 보기 ▶」 단추와 같은 고름 (js/captains.js)
      else { const reg = PROV[p].region; pv = Object.keys(PROV).filter((q) => PROV[q].region === reg && G.canBranch(q)).sort((a, b) => G.branchCost(a) - G.branchCost(b) || (a < b ? -1 : 1))[0] || null; }
    }
    if (!pv) continue;
    if (s.gold < reserve + G.branchCost(pv)) return;   // 소문 난 순 — 앞 대장의 지부를 살 돈이 모일 때까지 기다린다
    G.buildBranch(pv);
    if (s.branches[pv]) st.branch.push([s.day, pv, key]);
    return;
  }
}
const pkNum = (p) => +String(p.key).slice(1) || 0;
// 지원자 순서: 띠 아래 끝 높은 순 → 호가 싼 순 → 먼저 온 순
const scoutOrder = (G) => (a, b) => G.prospectBand(b).lo - G.prospectBand(a).lo || G.prospectAsk(a) - G.prospectAsk(b) || pkNum(a) - pkNum(b);
function scoutBot(G, st, mode, k) {
  const s = G.state, order = scoutOrder(G);
  // (P2 엔진 B) 대장 영입 이벤트의 갈림길: 맞수가 함께 멈추면 먼저 pursuing 이 된 쪽을 맞이한다 (같으면 키 순서, 난수 없음 — §6.4.1)
  // 영입 시험 (§6.4.2): 서로 다른 갈림길에서 멈춘 대장을 하루에 모두 맞이한다 (갈림길마다 하루씩 밀리지 않게 — 검토 12-08)
  let capPick;
  do {
    capPick = G.capEventBotPick();
    if (capPick && G.capEventJoin(capPick)) st.n.capPick = (st.n.capPick || 0) + 1; else capPick = null;
  } while (capPick && G.capTrialOn && G.capTrialOn());
  // (§6.4.2) 입단 준비금 (기본 0 = 꺼짐): 금고가 feeBotK × 준비금 이상이면 키 순서로 낸다 (난수 없음)
  if (G.capTrialOn && G.capTrialOn()) {
    Object.keys(s.captains || {}).forEach((key) => {
      const cs = s.captains[key], fee = G.capTrialFee(key);
      if (cs.status !== 'pursuing' || cs.feePaid || !fee || s.gold < k.feeBotK * fee) return;
      const g0 = s.gold;
      if (G.capTrialPay(key)) { st.n.capFee = (st.n.capFee || 0) + 1; st.gold.capFee = (st.gold.capFee || 0) + g0 - s.gold; }
    });
  }
  // 1. 채우기
  G.ownCompanies().forEach((c) => {
    let guard = 0;
    while (guard++ < 10 && !c.missionId && k.crew(c) + G.reserve().filter((m) => !G.isCaptain(m)).length < k.crewSlots() && k.bedsFree()) {
      const budget = s.gold - G.weeklyWageTotal() - 150, list = G.scoutState().list;
      const ok = (p) => G.prospectAsk(p) <= budget;
      const cls = k.ORDER[k.crew(c) % k.ORDER.length];
      const pc = list.filter((x) => x.cls === cls && ok(x)).sort(order)[0];
      // (fillr) 필요한 직업이 없으면 다른 직업으로 넘어가기 전에 다시 수소문 (아래와 같은 금화 조건)
      if (!pc && mode === 'fillr' && G.scoutRefreshLeft() > 0 && s.gold > G.scoutRefreshCost() + G.weeklyWageTotal() + 150) {
        const g0 = s.gold;
        if (G.scoutRefresh()) { st.n.refresh++; st.gold.refresh += g0 - s.gold; continue; }
      }
      const p = pc || list.filter(ok).sort(order)[0];
      if (!p) {
        const fee = G.scoutRefreshCost();
        if (G.scoutRefreshLeft() > 0 && s.gold > fee + G.weeklyWageTotal() + 150) {
          const g0 = s.gold;
          if (G.scoutRefresh()) { st.n.refresh++; st.gold.refresh += g0 - s.gold; continue; }
        }
        if (list.length) st.n.poor++; else st.n.empty++;   // 빈 칸이 남은 채 멈춘 횟수: 지원자는 있지만 호가가 금고 밖 / 지원자가 없음
        break;
      }
      const g0 = s.gold, m = G.scoutHire(p.key);
      if (!m) break;
      st.n.fill++; if (p.level > 1) st.n.fillVet++;
      st.gold.fill += g0 - s.gold;
      st.lastFill = s.day;
      G.assign(m.id, c.id);
    }
  });
  if (mode === 'fill' || mode === 'fillr') return;
  // 2. 기본 소모 (별도 금고 R)
  // (P1.5) R 에 스태프 주급 (s.staff 가 없는 판은 0 — P1 base 와 같은 R)
  const V = G.scoutBase(), R = (k.pay() + (s.staff ? G.staffWageTotal() : 0)) * 2 + 2 * V, A = k.gradeA;
  const rich = mode === 'rich' || s.gold >= 2 * R;
  if (rich) st.n.richDays++;
  // (P1.5 메모 ④) 금화가 문턱 아래: 우선순위가 가장 낮은 스태프부터 내보낸다 (SIM_STAFF_CUT — 위 머리 주석)
  if (s.staff && STAFF_CUT === 'R') {
    if (s.gold < R && s.day - st.staff.cutAt >= 7) {
      const held = Object.keys(s.staff).sort((a, b) => STAFF_BOT_ORDER.indexOf(b) - STAFF_BOT_ORDER.indexOf(a));
      if (held.length && G.staffDismiss(held[0])) { st.n.staffCut++; st.staff.cutAt = s.day; }
    }
  } else if (s.staff && (STAFF_CUT === 'pay' || G.daysToPayday() === 1)) {
    for (let guard = 0; guard < 7; guard++) {
      const held = Object.keys(s.staff).sort((a, b) => STAFF_BOT_ORDER.indexOf(b) - STAFF_BOT_ORDER.indexOf(a));
      if (!held.length || s.gold >= (STAFF_CUT === 'pay' ? (k.pay() + G.staffWageTotal()) * 1.5 : G.paydayTotal())) break;
      if (!G.staffDismiss(held[0])) break;
      st.n.staffCut++; st.staff.cutAt = s.day;
    }
  }
  // (P2) 지부: K1 거점 수 − 1 곳까지 (본거지 지역 지부는 거점이 늘지 않으므로 그 지역은 건너뜀)
  const sites = G.scoutSites();
  if (sites.length < G.scoutSiteCap()) {
    const home = G.scoutHomeRegion();
    for (const reg of SCOUT_BRANCH_ORDER) {
      if (reg === home || sites.includes(reg)) continue;
      const pv = Object.keys(G.state.provinces || {}).filter((p) => k.PROVINCES[p] && k.PROVINCES[p].region === reg && G.canBranch(p))
        .sort((a, b) => G.branchCost(a) - G.branchCost(b) || (a < b ? -1 : 1))[0];
      if (!pv) continue;
      if (s.gold < R + G.branchCost(pv)) break;
      const g0 = s.gold;
      G.buildBranch(pv);
      if (s.branches[pv]) { st.n.branch++; st.gold.branch += g0 - s.gold; if (!st.firstBranch) st.firstBranch = s.day; }
      break;
    }
  }
  // 뒷조사: 도착한 숙련 지원자 중 띠 윗끝 A 이상
  G.scoutState().list.filter((p) => p.src === 'send' && !p.known && G.prospectBand(p).hi >= A).sort(order).forEach((p) => {
    const fee = G.prospectInspectCost(p);
    if (s.gold < R + fee) return;
    const g0 = s.gold;
    if (G.scoutInspect(p.key)) { st.n.inspect++; st.gold.inspect += g0 - s.gold; }
  });
  // 교체: 정확 등급(뒷조사로 보이는 한 글자)이 A 이상인 지원자를 가장 약한 직속 대원 자리에
  const gradeOf = (m) => G.gvIndex(m.gv);
  for (let guard = 0; guard < 5; guard++) {
    const weak = [];
    G.ownCompanies().forEach((co) => { if (!co.missionId) G.members(co).forEach((m) => { if (G.isOrdinaryUnit(m) && m.gv != null && m.status !== 'quest') weak.push(m); }); });
    if (!weak.length) break;
    weak.sort((a, b) => gradeOf(a) - gradeOf(b) || a.gv - b.gv || a.level - b.level || a.id - b.id);
    const w = weak[0], wg = gradeOf(w);
    const cand = G.scoutState().list.filter((p) => p.known && G.prospectBand(p).lo >= A && G.prospectBand(p).lo >= wg + 2 && p.level >= w.level - SCOUT_SWAP_LV && s.gold >= R + G.prospectAsk(p))
      .sort((a, b) => G.prospectBand(b).lo - G.prospectBand(a).lo || b.level - a.level || G.prospectAsk(a) - G.prospectAsk(b) || pkNum(a) - pkNum(b));
    const p = cand[0];
    if (!p) break;
    const coId = w.companyId, g0 = s.gold;
    const bench = G.reserve().filter((m) => !G.isCaptain(m)).length < FAC_BOT_RESERVE;
    if (G.bedsUsed() >= G.capacity()) { G.dismiss(w.id); st.n.dismissed++; }   // 침상이 없으면 먼저 내보낸다 (금화는 위에서 확인 — 영입이 실패하지 않는다)
    const m = G.scoutHire(p.key);
    if (!m) break;
    if (s.mercs.includes(w)) {
      if (bench) { G.assign(w.id, null); st.n.benched++; } else { G.dismiss(w.id); st.n.dismissed++; }
    }
    G.assign(m.id, coId);
    st.n.swap++; st.gold.swap += g0 - s.gold; st.lastSwap = s.day;
  }
  // (P1.5) 길드 스태프 (s.staff 판만): 교체 뒤·스카우트 앞. R 은 이 날 처음 셈한 값 그대로 (고용한 날의 주급은 다음 날 R 에 든다)
  if (s.staff) staffBot(G, st, R, mode === 'rich' ? STAFF_BOT_ORDER.length : k.staffCap, mode === 'sec');
  // 본거지 숙련병 스카우트: 이번 주 안 보냈고 돌아오는 중이 아니면
  if (!G.scoutSentThisWeek('home') && !G.scoutPending('home') && s.gold >= R + G.scoutSendCost()) {
    const g0 = s.gold;
    if (G.scoutSend('home')) { st.n.send++; st.gold.send += g0 - s.gold; }
  }
  if (!rich) return;
  // (P2) rich: 지부 거점에도 (거점 순서대로, 랭크 표의 거점 수까지 — scoutSendBlock), 그다음 대륙 수배
  G.scoutSites().forEach((site) => {
    if (site === 'home' || G.scoutSendBlock(site) || s.gold < R + G.scoutSendCost(site)) return;
    const g0 = s.gold;
    if (G.scoutSend(site)) { st.n.sendFar++; st.gold.sendFar += g0 - s.gold; }
  });
  if (!G.scoutHuntBlock() && s.gold >= R + G.scoutHuntCost()) {
    const g0 = s.gold;
    if (G.scoutHunt()) { st.n.hunt++; st.gold.hunt += g0 - s.gold; if (!st.firstHunt) st.firstHunt = s.day; }
  }
}

const CHECK_DAYS = [30, 60, 120, 180, 240, 300, 365];
// 봇 정책 (SIM_POLICY=이름, 기본 끔): 의뢰를 받기 전에 거른다 (false 면 받지 않는다). 난수를 쓰지 않는다
//   kingmaker — 분쟁·결전은 가장 큰 세력(SIM_FAVOR 로 고정 가능)이 낸 것만 받는다: 길드가 한 세력을 키우면 제패(45곳)에 닿는가
//   ignorecal — 큰 재앙을 치는 의뢰(최종 결전·재앙 상대 결전·분쟁)를 받지 않는다: 재앙을 내버려 두면 어둠(45곳)에 닿는가
const POLICY = process.env.SIM_POLICY || null;
const W2_POLICIES = {
  kingmaker(c, G) {
    if (c.cat !== 'conflict' && c.cat !== 'campaign' && !c.campaign) return true;
    if (c.final || G.isCalamity(c.target)) return true;
    let fav = process.env.SIM_FAVOR || null;
    if (!fav || G.isDestroyed(fav)) { let n = 0; G.aliveFactions().forEach((f) => { const k = G.provincesOf(f).length; if (k > n) { n = k; fav = f; } }); }
    return c.issuer === fav;
  },
  ignorecal(c, G) { return !(c.final || (c.target && G.isCalamity(c.target) && G.state.calamity === c.target)); },
};
// 에르덴 기록 (JSON 의 w2): 엔딩 (제패·전면전·어둠·해방·패권의 시대, 구원), 큰 재앙·재해·반란·몰림, 가장 큰 세력의 영지
const W2_TOP_DAYS = [100, 150, 200, 250, 300, 365, 500, 730];
function w2Record(G, s, top) {
  const pick = (o, ks) => Object.fromEntries(ks.filter((k) => o[k] != null).map((k) => [k, o[k]]));
  return {
    ending: s.ending ? pick(s.ending, ['key', 'day', 'f', 'tier', 'cause', 'cal']) : null,
    endings: (s.endings || []).map((e) => pick(e, ['key', 'day', 'f', 'tier', 'cause', 'cal'])),
    totalWars: (s.totalWars || []).map((tw) => ({ ...pick(tw, ['f', 'day', 'start', 'end', 'endDay', 'paused', 'branches']), exile: tw.exile ? tw.exile.to : null })),
    calamities: (s.calamityLog || []).map((c) => pick(c, ['key', 'day', 'by', 'rebel', 'end', 'endDay'])),
    scourges: (s.scourgeLog || []).map((c) => pick(c, ['key', 'day', 'by', 'end', 'endDay'])),
    rebellions: Object.values(s.rebellions || {}).map((rb) => pick(rb, ['hegemon', 'day', 'end', 'endDay', 'capDay', 'cornered'])),
    cornered: Object.fromEntries(Object.entries(s.cornered || {}).filter(([, c]) => c.done).map(([f, c]) => [f, [c.done, c.how]])),
    seals: Object.fromEntries(Object.entries(s.seals || {}).map(([k, v]) => [k, pick(v, ['day', 'by', 'result', 'rebel', 'was'])])),
    // 봉인의 속삭임 (M6): 발동일·세력·결말 (seal 그 세력의 봉인 / other 다른 큰 봉인 / totalwar / conquest / fallen), 결말 날의 영지, 영웅 갈래, 배신자 표시
    tiebreak: s.tiebreak ? { ...pick(s.tiebreak, ['at', 'skip', 'cancelled', 'day', 'f', 'seal', 'end', 'endDay', 'endSeal', 'endBy', 'boosts', 'power']),
      endAlly: s.tiebreak.endBy && s.tiebreak.allies ? s.tiebreak.allies.includes(s.tiebreak.endBy) : null,
      n: s.tiebreak.f ? G.provincesOf(s.tiebreak.f).length : null, peak: top.tbPeak || null,
      heroes: (s.tiebreak.heroes || []).map((h) => pick(h, ['kind', 'cap', 'status', 'by', 'branch', 'joined'])),
      // 결판이 아니었던 봉인 붕괴 (주인 결정 2026-12-02 5), 열린 채 끝난 판의 까닭 (게임이 끝남 / 재앙이 깨어 있음 / 그 세력의 봉인 상태)
      passed: (s.tiebreak.passed || []).map((x) => `${x.why}:${x.seal}`),
      open: s.tiebreak.f && !s.tiebreak.end ? { over: s.over || null, calamity: s.calamity || null, cornered: !!(s.cornered && s.cornered[s.tiebreak.f] && s.cornered[s.tiebreak.f].done),
        seal: ((s.seals || {})[s.tiebreak.seal] || {}).result || null, spent: !!s.calamityDefeated } : null } : null,
    traitor: Object.keys(s.traitor || {}),
    resonance: s.resonance || 0,
    // 세계 2 명소 (M7): 끝날 때 세력별로 쥔 명소 수, 재앙(큰 재앙·재해)·반군이 쥔 수와 정점, 주인이 바뀐 횟수, 길드가 다녀간 명소 영지, 깃털
    landmarks: top.lm ? (() => {
      const held = {};
      top.lm.held.forEach((o) => { held[o] = (held[o] || 0) + 1; });
      return { held, cal: top.lm.held.filter((o) => G.isCalamity(o)).length, calPeak: top.lm.calPeak, moves: top.lm.moves,
        seen: Object.keys(s.landmarksSeen || {}).length, feathers: Object.keys(s.feathers || {}).length };
    })() : null,
    top: Object.fromEntries(Object.entries(top).filter(([k]) => k !== 'lm')),
  };
}
const CHECK_DAYS_BM = [30, 60, 90, 120, 180, 240, 300, 365];   // 전투 모드는 90일 금화도 적는다 (중반 경제, 주인 결정 5). 'roll' 의 JSON 은 그대로

// opts.script: makeScript() 결과, opts.onReport(report, Game, ctx): 의뢰 보고서가 나올 때마다
// opts.shadow: false 면 그림자 전투를 끈다 (true 면 SIM_SHADOW 가 꺼져 있어도 켠다), opts.equipGuard: true 면 출격 중 장비 잠금을 켠다
// opts.onStart(Game, ctx): 새 게임을 만든 직후, opts.onOffer(contract, units, chance, Game, ctx): 봇이 의뢰 하나를 저울질할 때마다 (보내기 전)
// opts.onBattleOffer(contract, units, spec, estimate, Game, ctx): 전투 모드에서 최종 편성으로 평가한 의뢰마다 호출
// opts.resolve: 'battle' 이면 전투 모드 (없으면 --resolve / SIM_RESOLVE)
// opts.sinks: 금화 소모처 봇 규칙 이름 배열 (없으면 SIM_SINKS)
// opts.world: 옛 인자 (2 만 받는다 — 세계는 에르덴 하나), opts.policy: 봇 정책 (W2_POLICIES 이름 또는 함수 (c, Game) → 받아도 되는가)
// opts.onDay(Game, ctx): 날마다 봇이 움직이기 전에 (시험 장치)
function run(seed, days, mode, opts = {}) {
  const sinkNames = opts.sinks || SINKS, sinks = sinkList(sinkNames), sinkOn = new Set(sinkNames);
  const sinkSt = { ...(sinkOn.has('donate') ? { donated: 0 } : {}), refineGold: 0, sponsored: 0, sponsorGold: 0, sponsorCal: 0, sponsorFights: 0, sponsorWins: 0, sponsorCalWins: 0 };
  const rnd = mulberry(seed);
  const M = Object.create(Math);
  M.random = rnd;
  const ctx = { localStorage: { setItem() {}, getItem() { return null; }, removeItem() {} }, console, Math: M };
  const cycleIndex = ((seed - 1) % OATH_ROTATION.length + OATH_ROTATION.length) % OATH_ROTATION.length;
  const oathCal = OATH_CAL === 'rr' ? OATH_ROTATION[cycleIndex] : OATH_CAL;
  const oathSt = OATH ? { day30: null, day60: null, trades: [], departures: {}, errors: 0 } : null;
  if (oathSt) ctx.console = { ...console, error: (...args) => { oathSt.errors++; console.error(...args); } };
  vm.createContext(ctx);
  const battle = (opts.resolve || RESOLVE) === 'battle';
  const knobbed = opts.knobs && Object.keys(opts.knobs).length ? makeScript(battle || SHADOW ? ['battle.js'] : [], `var STAT_KNOBS = ${JSON.stringify(opts.knobs)};`) : null;
  (opts.script || knobbed || (battle ? (SCRIPT_BATTLE = SCRIPT_BATTLE || makeScript(['battle.js'])) : (SCRIPT = SCRIPT || makeScript(SHADOW ? ['battle.js'] : [])))).runInContext(ctx);
  const G = ctx.Game;
  // 이전 경영 결과를 비교하는 회귀 검사 전용. 실제 게임과 기본 봇은 누적 출격 후유증을 적용한다.
  if (process.env.SIM_LEGACY_CAREERS === '1') G.serviceWear = () => 0;
  // 옛 봇은 출격 중인 단원에게도 장비를 갈아 끼운다. 그 판을 그대로 재현해야 md5 기준이 유지되므로 장비 잠금(js/muster.js)을 끈다.
  // opts.equipGuard: true 면 실제 게임처럼 잠근다 (결과가 기준과 달라진다).
  G.equipGuard = !!opts.equipGuard;
  if (opts.shadow === false || (opts.shadow == null && !SHADOW)) G.shadowBattle = false;
  const coin = () => (rnd() < 0.5 ? 0 : 1);
  const world = +(opts.world || process.env.SIM_WORLD || 2);
  if (world !== 2) throw new Error(`world ${world} is not available: Erden (world 2) is the only world since 2026-12-02`);
  G.devWorld = 2;   // 이 트리의 게임은 읽지 않는다. 옛 대륙을 없애기 전의 체크아웃(SIM_ROOT)이 에르덴으로 시작하게 (비교가 에르덴 대 에르덴이 되게)
  if (opts.tbForce || process.env.SIM_TB_FORCE === '1') G.tbForce = true;   // 봉인의 속삭임 발동 조건 시험 (위 SIM_TB_FORCE)
  G.newGame();
  if (G.state.world !== 2) throw new Error(`root ${ROOT} did not start Erden (state.world ${G.state.world}): it predates world 2 and cannot be compared`);
  if (battle) G.setResolve('battle');
  // 비교용 (SIM_W2_PAST_SALVATION=1): 구원 엔딩을 적기만 하고 게임을 끝내지 않는다 — 2026-12-02 전 규칙(「계속하기」)의 세계 흐름을 다시 잰다
  if (process.env.SIM_W2_PAST_SALVATION) {
    const eg = G.endGame;
    G.endGame = function (key, info) { const rec = eg.call(this, key, info); if (key === 'salvation') { this.state.over = null; this.state.ending = null; } return rec; };
  }
  if (opts.onStart) opts.onStart(G, ctx);
  G.state.pendingReports = [];
  G.chooseStarter(ctx.STARTER_CAPTAINS[Math.floor(rnd() * 3)]);
  const s = G.state;
  const markCorruption = () => {
    const n = G.corruption();
    if (n >= 30) oathSt.day30 ??= s.day;
    if (n >= 60) oathSt.day60 ??= s.day;
  };
  // 스카우팅 판 봇 (s.scoutRule 판만 쓰고, JSON 의 scout 도 그 판에만)
  const scoutMode = opts.scoutBot || SCOUT_BOT;
  if (!SCOUT_BOTS.includes(scoutMode)) throw new Error(`unknown scoutBot: ${scoutMode} (${SCOUT_BOTS.join(', ')})`);
  const scoutSt = scoutBotStats();
  const gradeA = s.scoutRule ? vm.runInContext("UNIT_RULES.grades.findIndex((g) => g[0] === 'A')", ctx) : -1;
  const staffCap = s.staff ? vm.runInContext('SCOUT_RULES.staff.botCap', ctx) : 0;   // (P1.5) 봇 스태프 상한 (교체는 상한과 무관)
  const scoutProv = s.scoutRule ? vm.runInContext('PROVINCES', ctx) : null;   // (P2) 봇 지부: 영지의 지역 (읽기만)
  const feeBotK = s.scoutRule ? vm.runInContext('SCOUT_RULES.capEvent.feeBotK', ctx) || 1 : 1;   // (§6.4.2) 입단 준비금을 낼 금고 배수
  // CR: 대장 소문 판 (s.capRumor) — 지부 봇 기록 (branch: [날, 영지, 대장], join: 대장별 합류일)과 영지 표 (끈 판은 만들지 않음)
  const capSt = s.capRumor ? { branch: [], join: {} } : null, capProv = s.capRumor ? vm.runInContext('PROVINCES', ctx) : null;
  const rankAt = {};
  const goldAt = {};
  const chances = [];
  const groupSizes = [];
  let calDefDay = 0, campaigns = 0, conflict = 0, monster = 0;
  let minGold = s.gold;
  const seenCamp = new Set(), takenCamp = new Set();
  const powerAt = {};
  let finalTries = 0, finalChance = 0;
  // 전투 모드 기록: 단어별·날짜 구간별 승패, 등급, 부상, 사망(특별한 전투 / 그 밖)
  const bs = battle ? { byBand: {}, byDay: {}, byKind: {}, byHeads: {}, timeout: {}, ult: {}, ultWin: {}, tiers: { great: 0, success: 0, fail: 0, disaster: 0 }, memberBattles: 0, downed: 0, injured: 0, injDays: 0,
    deathsSpecial: 0, deathsOther: 0, relief: 0, reliefTaken: 0, lossPay: 0, losses: 0, minMercs: 99, captainOnlyDays: 0, offered: [0, 0, 0, 0, 0], taken: [0, 0, 0, 0, 0], boards: {} } : null;
  const tally = (o, k, win) => { const x = (o[k] = o[k] || [0, 0]); x[0]++; x[1] += win ? 1 : 0; };
  const seenOffer = new Set();
  // 전투 모드 봇: 진 특별 의뢰를 같은 예상으로 바로 다시 받지 않는다 (사람이라면 몇 번 지고 나면 키워서 다시 온다)
  const specialKey = (c) => (c.story ? `h${c.story.hero}:${c.story.ch}` : c.capStory ? `c${c.capStory.key}:${c.capStory.ch}` : c.boss ? `b${c.boss}` : c.final ? 'final' : null);
  const lostSpecial = {};
  const w2top = {};
  // 봇 정책 (opts.policy 이름 또는 함수, 없으면 SIM_POLICY. 기본은 끔 — 엔딩이 닿는지 보는 시험용)
  const pol = opts.policy || POLICY;
  const policy = typeof pol === 'function' ? pol : pol ? W2_POLICIES[pol] : null;
  if (pol && !policy) throw new Error(`unknown policy: ${pol} (${Object.keys(W2_POLICIES).join(', ')})`);

  for (let d = 0; d < days; d++) {
    if (s.over) break;
    if (opts.onDay) opts.onDay(G, ctx);   // 시험 장치 (tools/sim/endings.js): 봇이 움직이기 전에 세계를 손본다
    if (oathSt) {
      if (G.canDarkTrade() && G.darkTrade()) oathSt.trades.push(s.day);
      markCorruption();
    }
    sinks.forEach((f) => f(G, sinkSt, sinkOn));
    const pay = () => (G.weeklyWageTotal() + G.weeklyUpkeepTotal());
    // 후반 성장 개편 판(s.paceRule)만 켜는 봇 고침 둘 (docs/plans/2026-12-04_late_growth_top_tier.md §5). 끈 판은 옛 규칙 그대로 (md5 불변)
    //  1. 침상: 대장은 침상을 쓰지 않으니 G.bedsUsed() 로 센다 (옛 s.mercs.length 는 남는 대장까지 세어 5번째 용병단을 못 채웠다)
    //  2. 승급비: 아래 전직 줄
    // SIM_PACE_BOT=0|1 로 봇 정책만 따로 끄고 켠다 (D21: 옛 값 묶음 P1old 를 옛 판과 맞춰 보려면 봇 정책도 옛 것이어야 함). 없으면 판의 표시를 따른다
    const paceBot = PACE_BOT != null ? PACE_BOT : !!(G.pace && G.pace());
    const bedsFree = () => (paceBot ? G.bedsUsed() : s.mercs.length) < G.capacity();
    if (s.capRumor) capBranchBot(G, capSt, capProv);   // CR: 소문 대장의 지부 (끈 판은 부르지 않음 — md5 그대로)
    // 시설
    ['barracks', 'dorm', 'training', 'board', 'tavern', 'forge', 'infirmary'].forEach((k) => {
      const c = G.facilityCost(k);
      if (s.gold > c + pay() * 2 + 200 && s.facilities[k] < ctx.FACILITIES[k].max) G.upgrade(k);
    });
    // 용병단 창설
    // (sec 봇, 스카우팅 판만) 비서가 자리 잡기 전에는 두 번째 용병단부터 미룬다 (D90 까지)
    const secHold = s.scoutRule && scoutMode === 'sec' && s.staff && !s.staff.secretary && G.ownCompanies().length >= 1 && s.day < SEC_HOLD_DAY;
    if (G.ownCompanies().length < G.maxCompanies() && s.gold > G.companyCost() + 300 && !secHold) G.createCompany();
    // 특별 용병·정예 영입
    // 시설 쪽 새 규칙 판(숙소 침상이 병영을 따라 32까지 — FACILITY_TUNING.pace.dorm.bedsCo)만: 대장 아닌 예비가 FAC_BOT_RESERVE 명 넘게 쌓이면 더 영입하지 않는다.
    // 옛 규칙(침상이 비면 영입)으로는 정예·특별 용병이 쌓여 예비 12명 + 대장 2 · 주급 1만 넘게 부풀고, 굴림 판은 최상급 승급 금고(주급 두 주 치)에 닿지 못해
    // B 에 묶이거나 파산했다 (굴림 시드 8: 75–225일 B · 주 1만 · 금고 1만 안팎 → 파산). 금고를 지출 세 주 치로 올리는 안은 이른 특별 용병까지 막아 전투 시드 7 이 무너졌다.
    // 옛 시설 값 묶음 old_facility.json 이면 옛 규칙 그대로 (md5 2247067a)
    // SIM_FAC_RESERVE 를 적으면 옛 시설 판(old_facility)에도 같은 상한을 건다 — 시설 짝 측정에서 봇 규칙을 양쪽에 같게 (관문 md5 는 이 env 없이 돈다)
    const facBot = paceBot && G.facT && (!!G.facT().dorm.bedsCo || !!process.env.SIM_FAC_RESERVE);
    const reserveRoom = () => !facBot || G.reserve().filter((m) => !G.isCaptain(m)).length < FAC_BOT_RESERVE;
    s.recruits.slice().forEach((r) => { if (bedsFree() && reserveRoom() && s.gold > G.hireCost(r) + G.weeklyWageTotal() + 200) G.hire(r.id); });
    // 대원 모집: 빈 자리만큼(대원 칸 + 부관 칸), 직업을 돌아가며. 5인 용병대 전의 체크아웃(SIM_ROOT)은 부관 칸이 없다
    const ORDER = ['warrior', 'archer', 'cleric', 'mage', 'rogue', 'warrior', 'archer', 'mage'];
    const crew = (c) => G.members(c).filter((m) => !G.isCaptain(m)).length;
    const crewSlots = () => (G.aideOf ? G.companySize() - 1 : G.unitSlots());
    // 스카우팅 판 (s.scoutRule): 직업 단추 hireUnit 이 막혀 있다 — 지원자 목록에서 (위 scoutBot). 끈 판은 아래 옛 고리 그대로
    if (s.scoutRule) scoutBot(G, scoutSt, scoutMode, { ORDER, crew, crewSlots, bedsFree, pay, gradeA, staffCap, PROVINCES: scoutProv, feeBotK });
    else G.ownCompanies().forEach((c) => {
      let guard = 0;
      while (guard++ < 10 && !c.missionId && crew(c) + G.reserve().filter((m) => !G.isCaptain(m)).length < crewSlots() && bedsFree()) {
        const cls = ORDER[crew(c) % ORDER.length];
        const vet = s.gold > G.unitHireCost(cls, true) + G.weeklyWageTotal() * 2 + 300;
        if (s.gold < G.unitHireCost(cls, vet) + G.weeklyWageTotal() + 150) break;
        if (!G.hireUnit(cls, vet)) break;
        G.assign(s.mercs[s.mercs.length - 1].id, c.id);
      }
    });
    // 배속: 예비 인원(대장 포함)을 빈 자리에
    G.reserve().forEach((m) => {
      if (m.status === 'quest') return;
      const c = G.ownCompanies().find((co) => !co.missionId && !G.slotProblem(m, co) && (!G.isCaptain(m) || !G.captainOf(co)));
      if (c) G.assign(m.id, c.id);
    });
    // 후반 성장 개편 판(paceBot)만: 자리 없는 예비 대장은 둘만 남기고 내보낸다 (레벨 낮은 쪽부터). 승급 심사·봉인 준비로 판이 길어지면 대장 이야기로 모인
    // 남는 대장 10여 명의 주급이 주급의 40% 쯤을 먹어 최상급 승급비(MASTER_COST + 주급 두 주 치)를 막고 굴림 판이 파산했다 (seed 2 굴림 200일: 예비 대장 14명, 주 1.3만)
    // 승급 심사가 있는 판만 (옛 등급 값 묶음 old_rank.json 이면 성장 쪽만 켠 P1 판 md5 aad1711a 그대로)
    if (paceBot && G.rkT && G.rkT().exam) G.reserve().filter((m) => G.isCaptain(m) && m.status !== 'quest').sort((a, b) => b.level - a.level || a.id - b.id).slice(2).forEach((m) => G.dismiss(m.id));
    // 부관 칸 (5인 용병대): 특별 용병(레벨순) > 정예(레벨순) > 대리 부관 = 가장 레벨 높은 대원. 부관 키트가 없는 대리 부관은 키트 있는 단원이 오면 바꾼다
    if (G.aideOf) G.ownCompanies().forEach((c) => {
      if (c.missionId) return;
      const cur = G.aideOf(c);
      if (cur && G.hasAideKit(cur) && cur.hcls) return;
      const cand = G.members(c).filter((m) => !G.isCaptain(m) && m.status !== 'quest')
        .sort((a, b) => (b.hcls ? 2 : G.hasAideKit(b) ? 1 : 0) - (a.hcls ? 2 : G.hasAideKit(a) ? 1 : 0) || b.level - a.level || a.id - b.id);
      const best = cand[0];
      if (!best || best === cur) return;
      if (cur && (cur.hcls ? 2 : G.hasAideKit(cur) ? 1 : 0) >= (best.hcls ? 2 : G.hasAideKit(best) ? 1 : 0)) return;
      G.setAide(c.id, best.id);
    });
    // 외부 계약: 돈 많으면
    if (G.extCompanies().length < 2 && s.market.length && s.gold > 3000) G.contractCompany(s.market[0].id);
    G.extCompanies().forEach((c) => { if (c.contractEnd - s.day <= 3 && s.gold > G.renewCost(c) + 2000) G.renewCompany(c.id); });
    // 전직, 장비, 약초, 연회
    // 후반 성장 개편 판(s.paceRule)만: 승급비 + 지출(상급 한 주 치 · 최상급 두 주 치, 시설 규칙과 같은 꼴) + 200 을 남긴다 (옛 gold > 650 / > 1400 은 지도로
    // 여럿이 한꺼번에 L10·L20 에 닿는 날 승급비를 연달아 쓰고 바로 급료일에 파산했다 — 굴림 1004 일 71 최상급 3명, 굴림 18 일 57 상급 8명). 끈 판은 옛 규칙 그대로 (md5 불변)
    // 새 규칙 판의 승급비는 G.promoteCost (훈련장 승급 교육 −6%/단계 — 옛 시설 표는 PROMOTE_COST·MASTER_COST 그대로)
    const useReserve = paceBot || PROMO_PAYDAY;
    const promoReserve = () => PROMO_PAYDAY ? G.paydayTotal() : pay();
    const pCost = (t) => (G.promoteCost ? G.promoteCost(t) : t === 2 ? ctx.MASTER_COST : ctx.PROMOTE_COST);
    s.mercs.forEach((m) => {
      if (G.canPromote(m) && m.status !== 'quest' && (useReserve ? s.gold > pCost(1) + promoReserve() + 200 : s.gold > ctx.PROMOTE_COST + 300)) G.promote(m.id, ctx.PROMOTIONS[m.cls][coin()].key);
      if (G.canMaster(m) && m.status !== 'quest' && (useReserve ? s.gold > pCost(2) + promoReserve() * MASTER_WEEKS + 200 : s.gold > 1400)) G.promoteMaster(m.id, ctx.MASTERS[m.adv][ctx.MASTERS[m.adv].length === 1 ? 0 : coin()].key);
    });
    s.shop.slice().forEach((it) => { if (s.gold > G.shopPrice(it) + pay() * 2 + 400) G.buy(it.id); });
    const sum = (it) => (it ? Object.values(it.bonus).reduce((a, b) => a + b, 0) : 0);
    s.mercs.forEach((m) => ['weapon', 'armor', 'trinket'].forEach((slot) => {
      const best = s.inventory.filter((i) => i.slot === slot).sort((a, b) => sum(b) - sum(a))[0];
      if (best && sum(best) > sum(m.equip[slot])) G.equip(m.id, best.id);
    }));
    s.mercs.filter((m) => m.status === 'injured' && s.herbs > 0).forEach((m) => G.useHerb(m.id));
    if (G.feastReady() && s.mercs.length && s.mercs.reduce((a, m) => a + m.morale, 0) / s.mercs.length < 60 && s.gold > G.feastCost() + 300) G.feast();
    // 전투 모드: 게시판의 폭 (사흘에 한 번, 봇이 받기 전) — 일반 의뢰를 가장 나은 직속 용병단(단원 전부)의 예상으로 센다. 난수·상태를 건드리지 않는다
    if (bs && s.day % 3 === 0) {
      const cos = G.ownCompanies().filter((co) => G.members(co).length);
      const w = [0, 0, 0, 0, 0];
      s.contracts.filter((q) => ctx.Stats.kindOf(q) === 'normal' && !q.relief && !q.sponsored).forEach((q) => {
        let best = -1;
        cos.forEach((co) => { const R = G.forecast(G.muster(q, [{ companyId: co.id, memberIds: G.members(co).map((m) => m.id) }])).R; if (R > best) best = R; });
        if (best >= 0) w[ctx.Stats.bandOf(best)]++;
      });
      // 4단계: 재앙이 일어난(lateGame) 판과 아닌 판을 따로도 센다 (재앙 없는 후반 게시판, Q8)
      [dayBandOf(s.day), `${dayBandOf(s.day)} ${G.lateGame() ? 'calamity' : 'no calamity'}`].forEach((key) => {
        const b = (bs.boards[key] = bs.boards[key] || { n: 0, w: [0, 0, 0, 0, 0], hard: 0, easy: 0, both: 0, mid: 0, top: 0 });
        b.n++; w.forEach((x, i) => { b.w[i] += x; });
        if (w[0] + w[1]) b.hard++;
        if (w[0] + w[1] + w[2]) b.mid++;
        b.top += s.contracts.reduce((m, q) => (ctx.Stats.kindOf(q) === 'normal' && !q.relief && !q.sponsored ? Math.max(m, q.level) : m), 0);
        if (w[3] + w[4]) b.easy++;
        if (w[0] + w[1] && w[3] + w[4]) b.both++;
      });
    }
    // 의뢰: 이야기·보스·결전 우선 (후원 작전도: 보상이 0 이라 보상순으로는 맨 뒤), 그다음 보상순
    // (§6.4.2) 스카우팅 판 영입 시험: 이기면 시험에 셀 보통 의뢰를 그다음으로 (SIM_CAPTRIAL_PRIO=0 이면 끔 — 무시 짝). 끈 판은 +0 → 정렬 그대로
    const trialPrio = !!(G.capTrialOn && G.capTrialOn()) && process.env.SIM_CAPTRIAL_PRIO !== '0', trialHit = new Map();
    const trialOf = (c) => { if (!trialHit.has(c)) trialHit.set(c, G.capTrialHit(c).length ? 5e5 : 0); return trialHit.get(c); };
    const special = (c) => (c.story || c.boss || c.campaign || c.capStory || c.sponsored ? 1e6 : trialPrio ? trialOf(c) : 0);
    const oathPrep = oathSt && G.oathPreparation();
    const cultPriority = (c) => {
      if (!oathSt || !CULT_QUESTS.has(c.cultQuest) || !G.cultQuestEligible(c)) return 0;
      if (c.cultQuest === 'oathCapital') return 2;
      if (c.cultQuest === 'oath') return oathPrep.supply < oathPrep.need ? 2 : 0;
      return 1;
    };
    s.contracts.forEach((c) => { if (c.campaign && !c.final) seenCamp.add(c.campaign.id); });
    const cs = s.contracts.slice().sort((a, b) => cultPriority(b) - cultPriority(a) || special(b) + b.reward - special(a) - a.reward);
    // 최종 결전 사천왕 (paceRule 4, 전투 모드): 직속 용병단 넷이 다 함께 나서면 우세 이상이면, 다른 의뢰는 멈추고 쉬며 넷을 모은다 (옛 판에는 c.kings 가 없다)
    let kingsHold = false;
    const kq = battle && s.contracts.find((q) => q.kings);
    if (kq) {
      const cos = G.ownCompanies().filter((co) => G.members(co).length).map((co) => ({ companyId: co.id, memberIds: G.members(co).map((m) => m.id) }))
        .sort((a, b) => G.unitsPower(kq, [b]) - G.unitsPower(kq, [a])).slice(0, KINGS_N);
      kingsHold = cos.length > 0 && G.forecast(G.muster(kq, cos)).band >= 3;
    }
    // 전투 모드: 대장 혼자인 용병단도 보낸다 (구호 의뢰를 받을 수 있게)
    const minMembers = battle ? 1 : 2;
    const rested = (co) => G.availableMembers(co).filter((m) => m.fatigue < 80);
    const available = (c) => s.companies.filter((co) => !co.missionId &&
      (co.own ? rested(co).length >= minMembers : !G.extRefusal(co, c)));
    const unitOf = (co) => co.own ? { companyId: co.id, memberIds: rested(co).map((m) => m.id) } : { companyId: co.id };
    // 게시 전에도 공략전 기준으로 하루 한 번만 순위를 정한다. 일반 의뢰마다 보류 대상이 바뀌지 않는다.
    let reserved;
    if (OATH_RESERVE && oathPrep && oathPrep.supply >= oathPrep.need) {
      const capital = cs.find((c) => c.cultQuest === 'oathCapital');
      if (capital || oathPrep.daysLeft <= 5) {
        const assault = capital || { type: 'battle', target: s.oath.leader, issuer: s.oath.calamity };
        const ranked = available(assault).map((co) => ({ id: co.id, power: G.unitsPower(assault, [unitOf(co)]) }));
        ranked.sort((a, b) => b.power - a.power);
        reserved = new Set(ranked.slice(0, 2).map((x) => x.id));
      }
    }
    for (const c of cs) {
      if (!s.contracts.includes(c)) continue;
      const cult = cultPriority(c);
      if (kingsHold && !c.kings && !cult) continue;
      if (mode === 'monster' && c.cat !== 'monster') continue;
      if (policy && !policy(c, G)) continue;
      let free = available(c);
      if (reserved && c.cultQuest !== 'oathCapital') free = free.filter((co) => !reserved.has(co.id));
      if (!free.length) {
        if (reserved) continue;
        break;
      }
      let units;
      if (c.story) {
        const co = free.find((x) => x.own && G.availableMembers(x).some((m) => m.hero === c.story.hero));
        if (!co) continue;
        units = [unitOf(co)];
      } else {
        const sorted = free.map((co) => ({ co, u: unitOf(co) })).sort((a, b) => G.unitsPower(c, [b.u]) - G.unitsPower(c, [a.u]));
        // G.dispatchSlots: 최종 결전 사천왕(paceRule 4, c.kings)은 직속 용병단만 4개 — 옛 의뢰는 campaign.slots 와 같은 값
        units = sorted.filter((x) => !c.kings || x.co.own).slice(0, G.dispatchSlots(c)).map((x) => x.u);
      }
      const ch = G.successChance(c, units);
      if (opts.onOffer) opts.onOffer(c, units, ch, G, ctx);
      let take = ch >= (c.campaign ? 0.55 : 0.6);
      let takenR = 0;   // 전투 모드: 보낸 편성의 예상 전력비 R ('avg success chance' 줄 대신)
      if (battle) {
        // 다섯 단어로 고른다: 전력 순 상위 두 용병단 중 예상이 나은 쪽 (결전은 상위 slots 개를 함께), 우세·압도는 받고 백중은 3번에 1번
        if (!c.story && !c.campaign) {
          const sorted = free.map((co) => ({ co, u: unitOf(co) })).sort((a, b) => G.unitsPower(c, [b.u]) - G.unitsPower(c, [a.u])).slice(0, 2);
          let bestR = -1;
          sorted.forEach((x) => { const R = G.forecast(G.muster(c, [x.u])).R; if (R > bestR) { bestR = R; units = [x.u]; } });
        }
        const spec = G.muster(c, units), est = G.forecast(spec), band = est.band;
        if (opts.onBattleOffer) opts.onBattleOffer(c, units, spec, est, G, ctx);
        takenR = est.R;
        if (!seenOffer.has(c.id)) { seenOffer.add(c.id); bs.offered[band]++; }
        take = band >= 3 || (!cult && band === 2 && rnd() < 0.34);
        // 재앙이 암흑시대 문턱(점령 G.darknessAt()-2 이상 — rules.darkness.at 45)에 다가오면: 최종 결전과 재앙 상대 결전은 백중이면 받고, 열세도 3번에 1번
        const doom = s.calamity && G.provincesOf(s.calamity).length >= G.darknessAt() - 2 && (c.final || (c.campaign && G.isCalamity(c.target)));
        if (doom && (band === 2 || (band === 1 && rnd() < 0.34))) take = true;
        // 최종 결전 사천왕 (paceRule 4): 직속 용병단을 넷(그보다 적으면 있는 만큼) 모을 수 있을 때만 — 암흑 문턱이면 있는 대로
        if (c.kings && !doom && units.length < Math.min(KINGS_N, G.ownCompanies().filter((co) => G.members(co).length).length)) take = false;
        // 다시 올라온 특별 의뢰(이야기·대장 이야기·보스·최종)에 진 적이 있으면: 예상이 그때보다 나아졌거나 압도일 때만, 아니면 열흘은 쉰다
        const sk = specialKey(c), lost = sk && lostSpecial[sk];
        if (take && lost && band < 4 && band <= lost.band && s.day < lost.day + 10) take = false;
        if (take) bs.taken[band]++;
      }
      if (take) {
        const before = s.missions.length;
        G.dispatch(c.id, units);
        if (s.missions.length > before) {
          if (oathSt && CULT_QUESTS.has(c.cultQuest)) oathSt.departures[c.cultQuest] = (oathSt.departures[c.cultQuest] || 0) + 1;
          chances.push(battle ? takenR : ch);
          units.forEach((u) => groupSizes.push(u.memberIds ? u.memberIds.length : G.company(u.companyId).size));
          if (c.final) { finalTries++; finalChance += battle ? takenR : ch; }
          if (c.campaign && !c.final) takenCamp.add(c.campaign.id);
          if (c.campaign) campaigns++; else if (c.cat === 'monster') monster++; else conflict++;
        }
      }
    }
    G.nextDay();
    if (oathSt) markCorruption();
    s.pendingReports.forEach((r) => {
      if (oathSt && r.special === 'cultOath' && !s.reportSlot && !s.oath && !s.over) {
        const seals = G.oathSeals();
        const seal = oathCal ? seals.find((z) => z.holds === oathCal) : seals[0];
        if (seal) {
          s.reportSlot = { item: r };
          try { G.answerOath(seal.holds); } finally { s.reportSlot = null; }
        }
      }
      if (r.special === 'dialog' && r.choice) G.applyChoice(r.choice.hero, r.choice.ch, coin());
      // 세계 2 봉인의 속삭임: 꺾은 영웅의 갈래를 무작위로 (처치·포로·영입 — 배신자 갈래들이 고루 돌게). 세계 1 에는 이 보고서가 없다
      if (r.special === 'tbChoice') { const br = G.tbBranches(r.hero); G.tiebreakReward(r.hero, br[Math.floor(rnd() * br.length)]); }   // 고를 때의 갈래 (맞수가 합류했으면 영입 없음)
      if (r.quest && opts.onReport) opts.onReport(r, G, ctx);
      if (r.quest && r.quest.sponsored) {
        const won = r.outcome === 'great' || r.outcome === 'success';
        sinkSt.sponsorFights++; if (won) sinkSt.sponsorWins++;
        if (won && G.isCalamity(r.quest.target)) sinkSt.sponsorCalWins++;
      }
      if (bs && r.quest && r.battle) {
        const won = r.outcome === 'great' || r.outcome === 'success', q = r.quest;
        if (!won && specialKey(q)) lostSpecial[specialKey(q)] = { day: s.day, band: r.battle.band };
        tally(bs.byBand, r.battle.band, won);
        // 궁극기 (P3): 단어별 우리 대장 궁극기 발동률, 발동한/안 한 전투의 승률 (우리 대장이 나간 전투만)
        if (r.battle.spec && r.battle.spec.groups.some((g) => g.kind === 'own' && g.units.some((u) => u.ult))) {
          const fired = !!(r.battle.ults && r.battle.ults.some((x) => x.s === 0));
          tally(bs.ult, r.battle.band, fired);
          tally(bs.ultWin, `${r.battle.band} ${fired ? 'on' : 'off'}`, won);
          if (r.battle.ults) r.battle.ults.forEach((x) => { if (x.s !== 0) tally(bs.ult, 'foe', true); });
        }
        tally(bs.byDay, dayBandOf(s.day), won);
        tally(bs.byKind, ctx.Stats.kindOf(q), won);
        // 4단계: 보낸 인원(직속 단원)별 단어 승률과, 시간이 다해 진 전투(인원별·의뢰 유형별)
        const nOurs = r.battle.spec ? r.battle.spec.groups.filter((g) => g.kind === 'own' || g.kind === 'ext').reduce((a, g) => a + g.units.filter((u) => !u.recruit).length, 0) : r.members.length;
        const heads = nOurs >= 4 ? '4+' : String(nOurs);
        tally(bs.byHeads, `${heads} ${BAND_NAMES[r.battle.band]}`, won);
        const lostOnTime = !won && r.battle.end === 'time';
        tally(bs.timeout, `heads ${heads}`, lostOnTime); tally(bs.timeout, `type ${q.type}`, lostOnTime);
        if (r.battle.band >= 3) tally(bs.timeout, `≥우세 heads ${heads}`, lostOnTime);
        bs.tiers[r.outcome]++;
        if (!won) { bs.losses++; bs.lossPay += r.gold; }
        if (q.relief) bs.reliefTaken++;
        r.members.forEach((m) => {
          bs.memberBattles++;
          if (m.down) bs.downed++;
          if (m.injury) { bs.injured++; bs.injDays += m.injury; }
          if (m.dead) { if (G.specialBattle(q)) bs.deathsSpecial++; else bs.deathsOther++; }
        });
      }
    });
    if (bs) {
      bs.minMercs = Math.min(bs.minMercs, s.mercs.length);
      if (s.mercs.length && s.mercs.every((m) => G.isCaptain(m))) bs.captainOnlyDays++;
      s.contracts.forEach((c) => { if (c.relief && !seenOffer.has(`r${c.id}`)) { seenOffer.add(`r${c.id}`); bs.relief++; } });
    }
    s.pendingReports = [];
    if (capSt) Object.entries(s.captains || {}).forEach(([k2, c]) => { if (c.status === 'joined' && !capSt.join[k2]) capSt.join[k2] = s.day; });   // CR: 합류일 (기록만)
    if (s.calamityDefeated && !calDefDay) calDefDay = s.day;
    if (bs && s.day === 90) goldAt[90] = s.gold;
    if (CHECK_DAYS.includes(s.day)) {
      goldAt[s.day] = s.gold;
      // 가장 강한 용병단 셋의 결전 전투력 합 (최종 결전·결전에 보낼 전력)
      powerAt[s.day] = s.companies.map((co) => (co.own ? G.ownCompanyPower(co, G.members(co), 'battle') : G.extPower(co, 'battle')))
        .sort((a, b) => b - a).slice(0, 3).reduce((a, b) => a + b, 0);
    }
    minGold = Math.min(minGold, s.gold);
    // 세계 2 봉인의 속삭임: 그 세력이 결판 전까지 쥔 영지의 정점 (게임 상태에 적지 않고 봇 기록에만)
    if (s.tiebreak && s.tiebreak.f && (!s.tiebreak.end || s.tiebreak.endDay === s.day)) w2top.tbPeak = Math.max(w2top.tbPeak || 0, G.provincesOf(s.tiebreak.f).length);
    // 명소 (M7): 주인이 바뀐 횟수, 재앙(큰 재앙·재해·반군)이 쥔 명소 수의 정점 (봇 기록에만)
    if (G.lmIdx) {   // 명소(M7)가 생기기 전의 체크아웃(SIM_ROOT)에는 없다
      const lm = (w2top.lm = w2top.lm || { moves: 0, calPeak: 0, held: null });
      const lmNow = G.lmIdx().all.map((l) => G.owner(l.province));
      if (lm.held) lmNow.forEach((o, i) => { if (o !== lm.held[i]) lm.moves++; });
      lm.held = lmNow;
      lm.calPeak = Math.max(lm.calPeak, lmNow.filter((o) => G.isCalamity(o)).length);
    }
    // 가장 큰 세력의 영지 (제패 45곳까지의 거리)
    if (W2_TOP_DAYS.includes(s.day)) {
      let top = null, n = 0;
      G.aliveFactions().forEach((f) => { const k = G.provincesOf(f).length; if (k > n) { n = k; top = f; } });
      w2top[s.day] = [top, n];
    }
    const rn = G.rank().name;
    if (!(rn in rankAt)) rankAt[rn] = s.day;
  }
  const caps = s.mercs.filter((m) => G.isCaptain(m));
  const own = G.ownCompanies();
  return {
    seed, day: s.day, powerAt, campSeen: seenCamp.size, campTaken: takenCamp.size, finalTries, finalChance: finalTries ? finalChance / finalTries : 0, over: s.over, rank: G.rank().name, gold: s.gold, minGold, goldAt, rankAt,
    mercs: s.mercs.length, comps: own.length, ext: G.extCompanies().length,
    avgCompanySize: own.length ? own.reduce((a, c) => a + G.members(c).length, 0) / own.length : 0,
    wage: G.weeklyWageTotal(), caps: caps.length, capNames: caps.map((m) => m.cap),
    avgChance: chances.length ? chances.reduce((a, b) => a + b, 0) / chances.length : 0,
    avgGroup: groupSizes.length ? groupSizes.reduce((a, b) => a + b, 0) / groupSizes.length : 0,
    campaigns, conflict, monster, bosses: Object.keys(s.bossDefeated).length,
    ...(BOSS_KNOBS ? { bossSeen: s.bossSeen || {}, bossDead: s.bossDefeated, dead: FACTION_KEYS_OF(G).filter((f) => G.isDestroyed(f)).length } : {}),
    calamity: s.calamity || (s.calamityDefeated ? 'defeated' : null), calDay: s.calamityDay || 0,
    calDefeated: !!s.calamityDefeated, calDefDay, completed: s.stats.completed, failed: s.stats.failed, fallen: s.stats.fallen,
    ...(oathSt ? { oath: { ...oathSt, day: s.oath?.day ?? null, calamity: s.oath?.calamity ?? null, leader: s.oath?.leader ?? null, supply: s.oath?.supply ?? 0 } } : {}),
    ...(bs ? { battle: bs } : {}),
    w2: w2Record(G, s, w2top),
    ...(sinks.length ? { sinks: { names: sinkNames, refines: s.stats.refines || 0, ...sinkSt } } : {}),
    // CR: 대장 소문 판만 (끈 판 JSON 에 키가 생기면 관문 md5 가 바뀐다). cap { key: [ready, rumor, met, 상태, 합류일] } (0 = 없음, 시기 대장 중 공개된 대장) ·
    // branch [[날, 영지, 대장]] capBranchBot 이 연 지부 · branches 끝에 연 지부 수 · how 소문 출처 수 { roll, pity, scout }
    ...(s.capRumor ? { capRumor: { cap: Object.fromEntries(Object.entries(s.captains || {}).filter(([k2, c]) => c.phase !== 'start' && c.status !== 'locked')
      .map(([k2, c]) => [k2, [c.ready || 0, c.rumor || 0, c.met || 0, c.status, capSt.join[k2] || 0]])),
      branch: capSt.branch, branches: Object.keys(s.branches || {}).filter((p) => s.branches[p]).length,
      how: Object.values(s.captains || {}).reduce((o, c) => { if (c.rumor) { const h = c.rs ? 'scout' : c.rp ? 'pity' : 'roll'; o[h] = (o[h] || 0) + 1; } return o; }, {}) } } : {}),
    // 스카우팅 판만 (끈 판 JSON 에 키가 생기면 관문 md5 가 바뀐다). fee = 수소문 + 스카우트 값, inspect = 뒷조사 값, hire·hireGold = 영입 수·값 (게임 기록 s.scout.st),
    // lastFill·lastSwap = 마지막 채우기·교체 날, n·gold = 봇 행동별 횟수·값
    ...(s.scoutRule ? { scout: { bot: scoutMode, ...(({ fee, inspect, hire, hireGold, poached, expired }) => ({ fee, inspect, hire, hireGold, poached, expired }))(G.scoutState().st),
      swap: scoutSt.n.swap, lastFill: scoutSt.lastFill, lastSwap: scoutSt.lastSwap, n: scoutSt.n, gold: scoutSt.gold, left: G.scoutState().list.length,
      // (P2) 지부·대륙 수배: branches 끝에 연 지부 영지 수 · sites 끝 거점 수 · firstBranch·firstHunt 봇이 처음 연·건 날 · rankHi · closed 지부가 닫혀 잃은 거점 수
      branches: Object.keys(s.branches || {}).filter((p) => s.branches[p]).length, sites: G.scoutSites().length, firstBranch: scoutSt.firstBranch, firstHunt: scoutSt.firstHunt,
      rankHi: G.scoutRankHi(), closed: G.scoutState().st.closed || 0,
      // (P1.5) 길드 스태프 — s.staff 가 있는 판만 ((c0) 짝·fill 판도 s.staff 가 있으면 붙는다). 게임 기록 s.scout.st: hires 고용 수 · fee 계약금 합 · inspect 뒷조사 값 합 ·
      // wageSum 낸 주급 합 · left 정산 부족으로 떠난 수 · swap 교체 · dismiss 내보내기. 봇: maxN 최대 동시 인원 · first·last 첫·마지막 고용 날 · nInspect 뒷조사 수 · skip 금고 밖이라 미룬 수.
      // 끝: n 지금 인원 · wage 지금 주급 합 · roles {역할: 등급}
      ...(s.staff ? { staff: { ...(({ staffHire = 0, staffFee = 0, staffInspect = 0, staffPay = 0, staffLeft = 0, staffSwap = 0, staffDismiss = 0 }) => ({ hires: staffHire, fee: staffFee, inspect: staffInspect,
        wageSum: staffPay, left: staffLeft, swap: staffSwap, dismiss: staffDismiss }))(G.scoutState().st),
        maxN: scoutSt.staff.maxN, first: scoutSt.staff.first, last: scoutSt.staff.last, nInspect: scoutSt.staff.inspect, skip: scoutSt.staff.skip,
        n: Object.keys(s.staff).length, wage: G.staffWageTotal(), roles: Object.fromEntries(Object.entries(s.staff).map(([k, p]) => [k, p.g])) } } : {}),
      // (P2 엔진 B) 영웅 스카우트 등장: found 찾은 수 · pity 보장으로 나온 수 · delay [자격 → 발견 날 수] · wait 아직 못 찾은 자격 영웅 /
      // 소문 대장 넷: { key: [ready, found, 지금 상태] } / 대장 영입 이벤트: held 지금 멈춘 대장 · join { key: 합류까지 pursuing 뒤 날 수 } (s.captains 의 pAt 이 있는 대장)
      hero: (() => { const H = Object.values(s.heroes || {}).filter((h) => h.eligible != null);
        return { found: H.filter((h) => h.found).length, pity: H.filter((h) => h.pity).length, delay: H.filter((h) => h.found).map((h) => h.found - h.eligible), wait: H.filter((h) => !h.appeared).length }; })(),
      cap: Object.fromEntries(SCOUT_CAP_KEYS(G).filter((k2) => s.captains[k2]).map((k2) => [k2, [s.captains[k2].ready || 0, s.captains[k2].found || 0, s.captains[k2].status]])),
      capEvent: { held: G.capEventHeld().length, pursued: Object.values(s.captains || {}).filter((c) => c.pAt != null).length,
        joined: Object.values(s.captains || {}).filter((c) => c.jAt != null).length, days: Object.values(s.captains || {}).filter((c) => c.jAt != null).map((c) => c.jAt - c.pAt),
        // (§6.4.2 영입 시험) mode · same 멈춤 없이 통과한 날 합류 · heldJoin [합류 − 통과] (갈림길에서 멈췄던 대장) · steps 통과 단계 · wins 센 승리 · rx 넓힘으로 센 승리 ·
        // rxStep 넓힘 승리로 끝난 단계 · fails 마지막 시험 실패 (failD 그 가운데 이겼지만 쓰러진 단원 — test.noDown) · stuck 판 끝 60일 넘게 열린 단계 · fee 낸 준비금 · phase { key: [pAt, jAt] }
        ...(() => { const T = Object.entries(s.captains || {}).filter(([, c]) => c.tAt != null), sum = (f) => T.reduce((a, [, c]) => a + (c[f] || 0), 0);
          return { mode: G.capTrialOn() ? 'trial' : 'story', same: T.filter(([, c]) => c.jAt != null && c.jAt === c.tClr && c.tH == null).length,
            heldJoin: T.filter(([, c]) => c.jAt != null && c.tH != null).map(([, c]) => c.jAt - c.tClr),
            steps: T.reduce((a, [, c]) => a + (c.ch || 0) + (c.status === 'pursuing' && c.tClr != null ? 1 : 0), 0), wins: sum('tW'), rx: sum('tRx'), rxStep: sum('tRxS'),
            fails: sum('tf'), failD: sum('tfD'), stuck: T.filter(([, c]) => c.status === 'pursuing' && s.day - c.tAt > 60).length, fee: scoutSt.gold.capFee || 0,
            phase: Object.fromEntries(Object.entries(s.captains || {}).filter(([, c]) => c.pAt != null).map(([k2, c]) => [k2, [c.pAt, c.jAt == null ? null : c.jAt]])) }; })() } } } : {}),
  };
}

// --set KEY=VALUE (js/stats.js KN, REF, ARCH, RANK — 점으로 깊이: BM_CAL_SPECIAL.boss=0.9, 배열은 JSON: BOARD_W=[0.05,0.15,0.2,0.3,0.3],
// 표·묶음 손잡이는 null 로 끈다: BM_ELV8=null, KINGS8=null).
// 없는 이름은 거부한다 (오타로 기본값을 재는 일이 없게). 자세한 형식 검사는 tools/sim/shadow.js --set 과 같다
function setKnob(knobs, input) {
  const i = input ? input.indexOf('=') : -1;
  if (i <= 0) throw new Error(`expected KEY=VALUE: ${input}`);
  const key = input.slice(0, i), raw = input.slice(i + 1).trim();
  const val = raw === 'null' ? null : /^[\[{]/.test(raw) ? JSON.parse(raw) : !isNaN(+raw) && raw ? +raw : raw;
  const c = {}; makeScript().runInNewContext(c);
  let o = { ...c.Stats.KN, REF: c.Stats.REF, ARCH: c.Stats.ARCH, RANK: c.Stats.RANK };
  key.split('.').forEach((k) => { if (o == null || typeof o !== 'object' || !Object.hasOwn(o, k)) throw new Error(`unknown knob: ${key}`); o = o[k]; });
  // null 은 표·묶음 손잡이를 끈다 (BM_ELV8=null, KINGS8=null → 옛 값). 숫자·글자 손잡이에는 안 된다
  if (val === null ? (o == null || typeof o !== 'object') : typeof o !== typeof val || Array.isArray(o) !== Array.isArray(val) || (Array.isArray(o) && o.length !== val.length)) throw new Error(`invalid knob ${key}: expected ${Array.isArray(o) ? `array of ${o.length}` : typeof o}`);
  const ks = key.split('.');
  let d = knobs;
  ks.slice(0, -1).forEach((k) => { d = d[k] = d[k] || {}; });
  d[ks[ks.length - 1]] = val;
}

// 세계 2 요약 (w2): 엔딩 분포, 제패한 세력·날, 전면전, 구원, 큰 재앙·재해, 반란, 몰림, 가장 큰 세력
function w2Rows(res, days) {
  const N = res.length, cnt = (arr) => { const o = {}; arr.forEach((k) => { o[k] = (o[k] || 0) + 1; }); return JSON.stringify(o); };
  const W = res.map((r) => r.w2);
  const mean = (a) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : '-');
  const ends = res.map((r) => (r.w2.ending ? r.w2.ending.key : r.over || 'running'));   // 파산 등 엔딩 밖의 게임 오버는 그 이름으로
  const median = (a) => { const v = a.slice().sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : '-'; };
  const endDays = {};
  W.forEach((w) => { if (w.ending) (endDays[w.ending.key] = endDays[w.ending.key] || []).push(w.ending.day); });
  const conq = W.filter((w) => w.ending && w.ending.key === 'conquest').map((w) => `${w.ending.f}@${w.ending.day}/${w.ending.tier}`);
  const tws = W.flatMap((w) => w.totalWars);
  const salv = W.flatMap((w) => w.endings.filter((e) => e.key === 'salvation'));
  const cals = W.flatMap((w) => w.calamities);
  const rebs = W.flatMap((w) => w.rebellions);
  const corn = W.map((w) => w.cornered);
  const hegCorn = (h) => corn.filter((c) => c[h]).length;
  const rows = [['-- world 2 (M5 endings)', ''],
    ['ending (first game-ending event)', cnt(ends)],
    ['ending day by key (median, min)', Object.entries(endDays).map(([k, v]) => `${k} ${median(v)} (${Math.min(...v)})`).join(' · ') || '-'],
    ['conquest: faction@day/standing tier', conq.join(' ') || '-'],
    ['conquest before day 150', W.filter((w) => w.ending && w.ending.key === 'conquest' && w.ending.day < 150).length],
    // 주인 결정 2026-12-02 「다」: 제패는 드문 결말로 둔다 (기준 45곳 그대로) — 보통 판은 재앙과 구원으로 간다
    ['conquest = rare ending by design (at 45)', `${ends.filter((k) => k === 'conquest').length} of ${N} runs (owner 2026-12-02: no rule change)`],
    ['total war: runs / started / outcome', `${W.filter((w) => w.totalWars.length).length} / ${tws.length} / ${cnt(tws.map((t) => `${t.f}:${t.end || 'running'}${t.exile ? '+exile' : ''}`))}`],
    ['darkness / hegemony / liberation', `${ends.filter((k) => k === 'darkness').length} / ${ends.filter((k) => k === 'hegemony').length} / ${ends.filter((k) => k === 'liberation').length}`],
    ['still running at end', `${ends.filter((k) => k === 'running').length} (of which salvation seen: ${W.filter((w) => !w.ending && w.endings.some((e) => e.key === 'salvation')).length})`],
    ['salvation endings (runs / total, avg day)', `${W.filter((w) => w.endings.some((e) => e.key === 'salvation')).length} / ${salv.length} (${mean(salv.map((e) => e.day))})`],
    ['salvation branch faction/tier', cnt(salv.map((e) => `${e.f}/${e.tier}`))],
    ['great calamities risen (runs / total / 2nd in run)', `${W.filter((w) => w.calamities.length).length} / ${cals.length} / ${W.filter((w) => w.calamities.length >= 2).length}`],
    ['great calamities by key', cnt(cals.map((c) => c.key))],
    ['first calamity day (median)', (() => { const d = W.map((w) => (w.calamities[0] || {}).day).filter(Boolean).sort((a, b) => a - b); return d.length ? d[Math.floor(d.length / 2)] : '-'; })()],
    ['calamities slain / by rebellion break', `${cals.filter((c) => c.end).length} / ${cals.filter((c) => c.rebel).length}`],
    ['scourges (total / by key / end)', `${W.flatMap((w) => w.scourges).length} / ${cnt(W.flatMap((w) => w.scourges).map((c) => c.key))} / ${cnt(W.flatMap((w) => w.scourges).map((c) => c.end || 'live'))}`],
    ['rebellions (total / runs) by end', `${rebs.length} / ${W.filter((w) => w.rebellions.length).length} ${cnt(rebs.map((r) => `${r.hegemon}:${r.end || 'live'}`))}`],
    ['crown or church cornered (runs, target 8-16 of 48)', `${corn.filter((c) => c.crown || c.church).length}`],
    ['salvation day (median, min, max)', salv.length ? `${median(salv.map((e) => e.day))} (${Math.min(...salv.map((e) => e.day))}, ${Math.max(...salv.map((e) => e.day))})` : '-'],
    ['salvation after a deferred rebel seal break (runs)', W.filter((w) => w.ending && w.ending.key === 'salvation' && w.calamities.length >= 2).length],
    ['crown cornered / church cornered (runs)', `${hegCorn('crown')} / ${hegCorn('church')} (by rebels holding capital: ${corn.filter((c) => c.crown && c.crown[1] === 'rebels').length} / ${corn.filter((c) => c.church && c.church[1] === 'rebels').length})`],
    ['cornered by faction (runs)', cnt(corn.flatMap((c) => Object.keys(c)))],
    ...tbRows(W),
    ...lmRows(W),
    ...W2_TOP_DAYS.filter((d) => d <= days).map((d) => { const v = W.map((w) => w.top[d]).filter(Boolean); return [`largest faction @ day ${d} (avg / max provinces)`, v.length ? `${mean(v.map((x) => x[1]))} / ${Math.max(...v.map((x) => x[1]))} (n=${v.length})` : '-']; }),
  ];
  return rows;
}

// 봉인의 속삭임 (M6): 발동 비율, 발동일, 세력, 결말 (seal / other = 그 세력이 만든 큰 봉인 붕괴, conquest / totalwar = 제패 근접, fallen 멸망,
// open at ending = 결판 전에 게임이 끝남 (상관없는 봉인 붕괴 뒤 그 재앙의 토벌로 구원 등), unresolved = 마지막 날까지 미결 — 까닭을 따로 적는다), 영웅 갈래.
// 상관없는 봉인 붕괴 (rebel 반란이 만든 몰림 / elsewhere 그 세력이 싸운 적 없는 수호 세력) 는 주인 결정 2026-12-02 5 부터 결판이 아니다 (passed 줄).
// 「forced outcome」: 발동한 판 중 결판이 제패 근접(45곳·전면전) 또는 그 세력이 만든 큰 봉인 붕괴인 판
function tbRows(W) {
  const cnt = (arr) => { const o = {}; arr.forEach((k) => { o[k] = (o[k] || 0) + 1; }); return JSON.stringify(o); };
  const T = W.map((w) => w.tiebreak).filter(Boolean), fired = T.filter((t) => t.f);
  const median = (a) => { const v = a.slice().sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : '-'; };
  const outcome = (t) => (!t.end ? (t.open && t.open.over ? `open at ending:${t.open.over}` : 'unresolved') : t.end === 'seal' || t.end === 'other' ? 'seal broken'
    : t.end === 'conquest' || t.end === 'totalwar' ? 'conquest-near' : t.end === 'rebel' || t.end === 'elsewhere' ? `pre-empted:${t.end}` : t.end);
  // 365일에 열린 채 (게임도 안 끝남): 까닭 — 재앙이 깨어 있음(대동맹), 큰 재앙이 이미 토벌돼 큰 봉인이 다시 깨질 수 없음(spent), 그 세력이 몰렸는데 봉인이 공명·금으로 그침
  const why = (t) => [t.open.calamity ? `calamity ${t.open.calamity} awake` : null, t.open.spent ? 'a great calamity already slain' : null,
    t.open.cornered ? `cornered, seal ${t.open.seal || 'held'}` : null].filter(Boolean).join(', ') || 'no seal broke, under 45';
  const forced = fired.filter((t) => ['seal broken', 'conquest-near'].includes(outcome(t))).length;
  const heroes = fired.flatMap((t) => t.heroes);
  return [['-- tie-breaker 봉인의 속삭임 (M6)', ''],
    ['tie-breaker: checked / skipped at day 100 / cancelled / fired', `${T.length} / ${T.filter((t) => t.skip).length} / ${T.filter((t) => t.cancelled).length} / ${fired.length} of ${W.length} runs`],
    ['tie-breaker fire day (median, min, max)', fired.length ? `${median(fired.map((t) => t.day))} (${Math.min(...fired.map((t) => t.day))}, ${Math.max(...fired.map((t) => t.day))})` : '-'],
    ['tie-breaker target', cnt(fired.map((t) => t.f))],
    ['tie-breaker outcome (conquest-near / seal broken / open when the game ended / unresolved at the last day)', cnt(fired.map(outcome))],
    ['tie-breaker unrelated breaks passed (owner 2026-12-02: not a result)', cnt(fired.flatMap((t) => (t.passed || []).map((x) => x.split(':')[0])))],
    ['tie-breaker unresolved at the last day (why)', fired.filter((t) => !t.end && t.open && !t.open.over).map((t) => `${t.f}@${t.day}: ${why(t)}`).join(' · ') || '-'],
    ['tie-breaker end detail (end@days after fire, peak provinces)', fired.map((t) => `${t.f}:${t.end || 'open'}${t.end ? `@+${t.endDay - t.day}` : ''}/${t.peak || '-'}`).join(' ') || '-'],
    ['tie-breaker forced outcome (of fired; the rest ended with the game or open)', fired.length ? `${forced}/${fired.length}` : '-'],
    ['tie-breaker seal broken by (own / its frightened neighbour / other keeper; seal+other only)', (() => { const b = fired.filter((t) => t.endBy && (t.end === 'seal' || t.end === 'other'));
      return `${b.filter((t) => t.endBy === t.f).length} / ${b.filter((t) => t.endBy !== t.f && t.endAlly).length} / ${b.filter((t) => t.endBy !== t.f && !t.endAlly).length}`; })()],
    ['tie-breaker pre-empted (old saves only: rebellion / unrelated keeper)', `${fired.filter((t) => t.end === 'rebel').length} / ${fired.filter((t) => t.end === 'elsewhere').length}`],
    ['tie-breaker failsafe boosts (avg)', fired.length ? (fired.reduce((a, t) => a + (t.boosts || 0), 0) / fired.length).toFixed(2) : '-'],
    ['heroes beaten / branch (kill, ransom, recruit) / joined', `${heroes.filter((h) => h.status === 'beaten').length} of ${heroes.length} / ${cnt(heroes.filter((h) => h.branch).map((h) => h.branch))} / ${heroes.filter((h) => h.joined).length}`],
    ['traitor guild (runs)', W.filter((w) => w.traitor && w.traitor.length).length],
  ];
}

// 명소 (M7): 끝날 때 세력별 평균 명소 수, 재앙이 쥔 명소 (끝 / 정점), 주인이 바뀐 횟수, 다녀간 명소 영지, 깃털
function lmRows(W) {
  const L = W.map((w) => w.landmarks).filter(Boolean);
  if (!L.length) return [];
  const avg = (a) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
  const fs = [...new Set(L.flatMap((l) => Object.keys(l.held)))].sort((a, b) => L.reduce((x, l) => x + (l.held[b] || 0), 0) - L.reduce((x, l) => x + (l.held[a] || 0), 0));
  return [['-- landmarks 명소 (M7)', ''],
    ['landmarks held at end (avg per run, of 42)', fs.map((f) => `${f} ${avg(L.map((l) => l.held[f] || 0))}`).join(' · ')],
    ['landmarks held by a calamity/scourge (end avg / peak avg / runs with any)', `${avg(L.map((l) => l.cal))} / ${avg(L.map((l) => l.calPeak))} / ${L.filter((l) => l.calPeak).length}`],
    ['landmark owner changes per run (avg)', avg(L.map((l) => l.moves))],
    ['landmark provinces visited by the guild (avg) / feathers (avg, runs with any)', `${avg(L.map((l) => l.seen))} / ${avg(L.map((l) => l.feathers))}, ${L.filter((l) => l.feathers).length}`],
  ];
}

function summarize(res, days) {
  const N = res.length;
  const avg = (f) => res.reduce((a, r) => a + (f(r) || 0), 0) / N;
  const fmt = (v, d = 0) => (Math.round(v * 10 ** d) / 10 ** d).toLocaleString('en-US');
  const ranks = {};
  res.forEach((r) => { const k = r.over ? `over:${r.over}` : r.rank; ranks[k] = (ranks[k] || 0) + 1; });
  const rankDay = (k) => { const v = res.map((r) => r.rankAt[k]).filter(Boolean); return v.length ? `${Math.round(v.reduce((a, b) => a + b) / v.length)} (n=${v.length})` : '-'; };
  const rows = [
    ['runs × days', `${N} × ${days}`],
    ['final rank / game over', JSON.stringify(ranks)],
    ...['D', 'C', 'B', 'A', 'S'].map((k) => [`day reaching ${k}`, rankDay(k)]),
    ['bankruptcies', res.filter((r) => r.over === 'bankrupt').length],
    ['captains (avg, end)', fmt(avg((r) => r.caps), 2)],
    ...(res.every((r) => r.battle) ? CHECK_DAYS_BM : CHECK_DAYS).filter((d) => d <= days).map((d) => [`gold @ day ${d}`, fmt(avg((r) => r.goldAt[d] ?? r.gold))]),
    ['lowest gold (avg of run minima)', fmt(avg((r) => r.minGold))],
    ...(res.every((r) => r.sinks) ? [['sinks: refines / gold spent (avg per game)', `${fmt(avg((r) => r.sinks.refines), 1)} / ${fmt(avg((r) => r.sinks.refineGold))}`],
      ['sinks: sponsored ops / gold spent / won of fought (avg per game)', `${fmt(avg((r) => r.sinks.sponsored), 1)} / ${fmt(avg((r) => r.sinks.sponsorGold))} / ${fmt(avg((r) => r.sinks.sponsorWins), 1)} of ${fmt(avg((r) => r.sinks.sponsorFights), 1)}`]] : []),
    ['weekly wages (end)', fmt(avg((r) => r.wage))],
    ['mercs / own companies / ext (end)', `${fmt(avg((r) => r.mercs), 1)} / ${fmt(avg((r) => r.comps), 1)} / ${fmt(avg((r) => r.ext), 1)}`],
    ...CHECK_DAYS.filter((d) => d <= days).map((d) => [`top-3 company power @ day ${d}`, fmt(avg((r) => r.powerAt[d]))]),
    ['campaigns offered / taken', `${fmt(avg((r) => r.campSeen), 1)} / ${fmt(avg((r) => r.campTaken), 1)}`],
    // 전투 모드: 확률 대신 보낸 편성의 예상 전력비 R 의 평균 (1 = 반반)
    res.every((r) => r.battle) ? ['final battle attempts (avg forecast R)', `${fmt(avg((r) => r.finalTries), 2)} (${fmt(avg((r) => r.finalChance) * N / Math.max(1, res.filter((r) => r.finalTries).length), 2)})`]
      : ['final battle attempts (avg chance)', `${fmt(avg((r) => r.finalTries), 2)} (${fmt(avg((r) => r.finalChance) * 100 * N / Math.max(1, res.filter((r) => r.finalTries).length), 1)}%)`],
    ['avg own company size (end)', fmt(avg((r) => r.avgCompanySize), 2)],
    ['avg dispatched group size', fmt(avg((r) => r.avgGroup), 2)],
    res.every((r) => r.battle) ? ['avg forecast R of taken contracts', fmt(avg((r) => r.avgChance), 2)] : ['avg success chance of taken contracts', `${fmt(avg((r) => r.avgChance) * 100, 1)}%`],
    ['contracts taken: monster / conflict / campaign', `${fmt(avg((r) => r.monster))} / ${fmt(avg((r) => r.conflict))} / ${fmt(avg((r) => r.campaigns))}`],
    ['completed / failed / fallen', `${fmt(avg((r) => r.completed))} / ${fmt(avg((r) => r.failed))} / ${fmt(avg((r) => r.fallen), 1)}`],
    ['bosses slain', fmt(avg((r) => r.bosses), 1)],
    ['calamity rose (avg day)', `${res.filter((r) => r.calDay).length} (${Math.round(avg((r) => r.calDay) * N / Math.max(1, res.filter((r) => r.calDay).length))})`],
    ['calamity defeated (avg day)', `${res.filter((r) => r.calDefeated).length} (${Math.round(avg((r) => r.calDefDay) * N / Math.max(1, res.filter((r) => r.calDefeated).length))})`],
    ['dark age (game over)', res.filter((r) => r.over === 'darkness').length],
  ];
  if (res.every((r) => r.oath)) {
    const sorted = (values) => values.filter((n) => n != null).sort((a, b) => a - b);
    const median = (values) => (values.length ? (values[Math.floor((values.length - 1) / 2)] + values[Math.floor(values.length / 2)]) / 2 : '-');
    const reached = (key) => { const values = sorted(res.map((r) => r.oath[key])); return `${median(values)} (n=${values.length})`; };
    const victories = res.filter((r) => r.over === 'dark_victory');
    const span = (values) => values.length ? `${values[0]} / ${median(values)} / ${values.at(-1)}` : '-';
    const sworn = res.filter((r) => r.oath.day != null).length;
    rows.push(
      ['oath: corruption 30 / 60 (median day)', `${reached('day30')} / ${reached('day60')}`],
      ['oath: sworn', `${sworn}/${N}`],
      ['oath: dark victory game day (min / median / max)', span(sorted(victories.map((r) => r.day)))],
      ['oath: days from oath to dark victory (min / median / max)', span(sorted(victories.map((r) => r.day - r.oath.day)))],
      ['oath: supply wins (min / median / max)', span(sorted(res.map((r) => r.oath.supply)))],
      ['oath: fallen / logged JavaScript errors (total)', `${res.reduce((n, r) => n + r.fallen, 0)} / ${res.reduce((n, r) => n + r.oath.errors, 0)}`],
    );
  }
  if (res.every((r) => r.w2)) rows.push(...w2Rows(res, days));
  if (res.every((r) => r.battle)) {
    // 전투 모드 표: 판들을 합친 값
    const sum = (f) => res.reduce((a, r) => a + f(r.battle), 0);
    const merge = (key) => { const o = {}; res.forEach((r) => Object.entries(r.battle[key]).forEach(([k, [n, w]]) => { o[k] = o[k] || [0, 0]; o[k][0] += n; o[k][1] += w; })); return o; };
    const rate = ([n, w]) => `${n ? ((100 * w) / n).toFixed(1) : '-'}% (n=${n})`;
    const byBand = merge('byBand'), byDay = merge('byDay'), byKind = merge('byKind');
    const tiers = ['great', 'success', 'fail', 'disaster'].map((t) => sum((b) => b.tiers[t]));
    const tn = tiers.reduce((a, b) => a + b, 0) || 1;
    const mb = sum((b) => b.memberBattles) || 1;
    rows.push(['-- battle mode (Game.RESOLVE = battle)', '']);
    [0, 1, 2, 3, 4].forEach((b) => rows.push([`win rate, forecast ${BAND_NAMES[b]}`, byBand[b] ? rate(byBand[b]) : '-']));
    ['001-030', '031-060', '061-120', '121-240', '241-365'].forEach((k) => { if (byDay[k]) rows.push([`win rate, days ${k}`, rate(byDay[k])]); });
    Object.keys(byKind).sort().forEach((k) => rows.push([`win rate, ${k}`, rate(byKind[k])]));
    const byHeads = merge('byHeads'), tout = merge('timeout');
    ['1', '2', '3', '4+'].forEach((h) => rows.push([`win rate by heads ${h}: 백중 / 우세 / 압도`, ['백중', '우세', '압도'].map((w) => (byHeads[`${h} ${w}`] ? rate(byHeads[`${h} ${w}`]) : '-')).join(' | ')]));
    Object.keys(tout).sort().forEach((k) => rows.push([`lost on time, ${k}`, rate(tout[k])]));
    // 궁극기 (P3): 단어별 발동률 (우리 대장이 나간 전투 중), 발동한 / 안 한 전투의 승률
    const ult = merge('ult'), ultWin = merge('ultWin');
    [0, 1, 2, 3, 4].forEach((b) => { if (ult[b]) rows.push([`ultimate fired, forecast ${BAND_NAMES[b]} (win: fired | not)`, `${rate(ult[b])}  (${ultWin[`${b} on`] ? rate(ultWin[`${b} on`]) : '-'} | ${ultWin[`${b} off`] ? rate(ultWin[`${b} off`]) : '-'})`]); });
    if (ult.foe) rows.push(['enemy named-captain ultimates fired (total)', ult.foe[0]]);
    rows.push(['tiers great/success/fail/disaster', tiers.map((t) => `${((100 * t) / tn).toFixed(1)}%`).join(' / ')]);
    rows.push(['offers seen by band 무모..압도 (per game)', [0, 1, 2, 3, 4].map((b) => fmt(sum((x) => x.offered[b]) / N, 1)).join(' / ')]);
    // 게시판의 폭: 일반 의뢰를 가장 나은 직속 용병단의 예상으로 (사흘에 한 번)
    const boards = {};
    res.forEach((r) => Object.entries(r.battle.boards || {}).forEach(([k, b]) => { const o = (boards[k] = boards[k] || { n: 0, w: [0, 0, 0, 0, 0], hard: 0, easy: 0, both: 0, mid: 0, top: 0 }); o.n += b.n; b.w.forEach((x, i) => { o.w[i] += x; }); o.hard += b.hard; o.easy += b.easy; o.both += b.both; o.mid += b.mid || 0; o.top += b.top || 0; }));
    Object.keys(boards).sort().forEach((k) => { const b = boards[k]; rows.push([`board days ${k}: per board 무모..압도 | has ≤열세 / ≥우세 / both / ≤백중 | top ★`, `${b.w.map((x) => (x / b.n).toFixed(2)).join(' / ')} | ${Math.round(100 * b.hard / b.n)}% / ${Math.round(100 * b.easy / b.n)}% / ${Math.round(100 * b.both / b.n)}% / ${Math.round(100 * b.mid / b.n)}% | ${(b.top / b.n).toFixed(1)} (n=${b.n})`]); });
    rows.push(['contracts taken by band 무모..압도 (per game)', [0, 1, 2, 3, 4].map((b) => fmt(sum((x) => x.taken[b]) / N, 1)).join(' / ')]);
    rows.push(['downed / injured per member-battle', `${((100 * sum((b) => b.downed)) / mb).toFixed(1)}% / ${((100 * sum((b) => b.injured)) / mb).toFixed(1)}% (avg ${fmt(sum((b) => b.injDays) / Math.max(1, sum((b) => b.injured)), 1)} days)`]);
    rows.push(['deaths per game: special / other', `${fmt(sum((b) => b.deathsSpecial) / N, 2)} / ${fmt(sum((b) => b.deathsOther) / N, 2)}`]);
    rows.push(['avg pay on a lost contract', fmt(sum((b) => b.lossPay) / Math.max(1, sum((b) => b.losses)))]);
    rows.push(['relief contracts offered / taken (total)', `${sum((b) => b.relief)} / ${sum((b) => b.reliefTaken)}`]);
    rows.push(['captain-only days (total) / lowest merc count (avg)', `${sum((b) => b.captainOnlyDays)} / ${fmt(sum((b) => b.minMercs) / N, 1)}`]);
  }
  const w = Math.max(...rows.map((r) => String(r[0]).length));
  return rows.map(([k, v]) => `${String(k).padEnd(w)}  ${v}`).join('\n');
}

if (require.main === module) {
  if (process.argv[2] === '--worker') {
    process.on('message', (m) => { process.send(run(m.seed, m.days, m.mode, { resolve: m.resolve, knobs: m.knobs, sinks: m.sinks }), () => process.exit(0)); });
  } else {
    // 위치 인자: [runs] [days] [mode]. --resolve X, --jobs N 은 어디에 두어도 된다
    const argv = process.argv.slice(2), pos = [];
    let jobs = 1;
    const knobs = {};
    for (let i = 0; i < argv.length; i++) {
      if (argv[i] === '--resolve') i++;
      else if (argv[i] === '--jobs') jobs = Math.max(1, +argv[++i] || 1);
      else if (argv[i] === '--set') setKnob(knobs, argv[++i]);
      else pos.push(argv[i]);
    }
    const N = +pos[0] || 12;
    const days = +pos[1] || 365;
    const mode = pos[2] || 'all';
    const seed0 = +process.env.SIM_SEED || 1;
    const done = (res) => {
      if (process.env.SIM_JSON) console.log(JSON.stringify(res, null, 1));
      else console.log(`root: ${ROOT}${RESOLVE === 'battle' ? ' | resolve: battle' : ''}${Object.keys(knobs).length ? ` | knobs ${JSON.stringify(knobs)}` : ''}${SINKS.length ? ` | sinks ${SINKS.join(',')}` : ''}\n${summarize(res, days)}`);
    };
    if (jobs <= 1) {
      const res = [];
      for (let i = 0; i < N; i++) res.push(run(seed0 + i, days, mode, { knobs }));
      done(res);
    } else {
      const { fork } = require('child_process');
      const res = new Array(N);
      let next = 0, live = 0;
      const spawn = () => {
        if (next >= N) { if (!live) done(res); return; }
        const i = next++;
        live++;
        const ch = fork(__filename, ['--worker'], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
        ch.on('message', (m) => { res[i] = m; });
        ch.on('exit', (code) => { live--; if (code || !res[i]) { console.error(`worker ${seed0 + i} failed`); process.exit(1); } spawn(); });
        ch.send({ seed: seed0 + i, days, mode, resolve: RESOLVE, knobs, sinks: SINKS });
      };
      for (let j = 0; j < jobs; j++) spawn();
    }
  }
}

module.exports = { run, summarize, makeScript, mulberry, ROOT, capBranchBot };
