// ───────── 일반 대원 자질(E~S)·고유 특성 (docs/plans/2026-12-03_unit_grades_and_branch_recruit.md P1) ─────────
// 꺼 둔 스위치 (대장 합류 보상 CAPTAIN_MERIT 와 같은 방식). 켜져 있을 때 만든 새 게임(s.unitRule = 1)에서만
// 모집소 대원(hireUnit)이 만들 때 한 번 자질 한 글자와 특성 하나를 굴려 대원에 적는다 — 그 뒤로는 읽기만 한다.
//   apt[g]: mul — Lv1 기초치(힘·민첩·지력·체력)와 성장률(growthOf 전체: 기본 + 상급·마스터) 둘 다에 곱한다 (주인 답 1가·2나).
//           승급 보너스는 자질과 무관. w — 나올 비율(가중치). cost — 고용비 배율 (§2.3)
//   traits: 특성 가중치 (평범 55 · 좋은 25 · 거래형 12 · 나쁜 8, §3). traitGroup·traitCost: 무리별 고용비 배율
//   (거래형은 주급 공식에서 이미 탐욕 ×1.3 / 성실 ×0.8 로 갈린다 — 고용비의 기본값은 특성을 뺀 주급으로 잡아 두 번 걸리지 않게)
// 자질·특성이 없는 대원(시작 3명·세력 정예·측정 도구의 makeUnit(cls, L)·옛 저장)은 C·평범으로 읽는다.
// on: false — 게임에서는 끔. 도구는 스크립트 앞머리에 var UNIT_KNOBS = { on: true } (봇: SIM_UNIT_KNOBS).
// 대원에 적히는 것: v1 판 m.apt(글자) · v2 판 m.gv(0–120). 특성 m.trait(첫 칸) · m.trait2(둘째 칸, v2 만). 특성 판정은 Game.hasTrait(m, k) 로 두 칸을 본다
// ── v2 (12-05 유닛 개성화, docs/plans/2026-12-05_unit_individuality.md — 주인 「권함대로 구현」) ──
// v: 2 면 새 게임은 s.unitRule = 2: 자질 글자 대신 성장률 값 gv(0–120)를 굴린다. v: 1 이면 옛 자질(E~S) 판 (봇 SIM_UNIT_KNOBS='{"on":true,"v":1}')
//   curve: 값 → 성장 배율 꺾은 직선 [값, 배율] (0 ×0.5 · 60 ×1.0 = 지금 대원 · 120 ×2.5). baseK: 기초치 배율 = 1 + (성장 배율 − 1) × baseK
//   roll: 0–die 고른 수 n 개의 합 + center − die×n/2 (가운데 60, 양끝 드묾). grades: [글자, 아래 끝 값, 고용비 배율] F~S (UI 배지·몸값)
//   slot2: 둘째 특성 칸이 붙을 확률 (첫 칸은 traits 가중치 그대로, 둘째 칸은 traits2 — 평범 없음, 같은 것·상극 쌍 다시 굴림)
//   fx: 새 범용 특성 효과 — hp/atk/def 전투 능력치 배율 · power 굴림 판정 배율 · cat 의뢰 계통(monster·conflict)일 때 all 배율 · injury 부상 배율
//       early/late 성장률 배율 (Lv20 미만 / 이상) · moraleLoss 사기 하락 배율 · mentor 같은 용병단 대원 훈련 경험치 덤
const UNIT_RULES = {
  on: false,
  v: 2,
  // 100 = 지금 대장 성장(주인 12-05 「기존 1.00배율 대장의 성장률을 100으로」): 대장 성장표는 최상급 대원 성장 합의 약 1.3배 (전사 1.20 · 궁수 1.33 · 마법사 1.32 · 성직자 1.29 · 도적 1.24)
  curve: [[0, 0.5], [60, 1], [100, 1.3], [120, 2.5]],
  baseK: 0.2,
  // ref: 지금 대원 성장(×1.0)에 해당하는 값 — 대원 실제 배율 = 곡선(gv) / 곡선(ref)
  // 대장·영웅 (주인 12-05 「1.40 정도 성능이 나오던 대장·영웅은 그만큼의 성장률을 보장」): 굴리지 않고 성능 배율에서 값을 정한다 —
  //   값 = 곡선에서 곡선(값) = 곡선(100) × 성능 인 점 (성능 1.00 → 100, 1.40 → 약 109, 1.75 → 약 116). 지금 수치가 곧 그 성능이므로 능력치는 그대로(capMul 1)
  //   capPerf: 대장 영입 단(CAPTAIN_CHALLENGES[].tier, 창설 후보 0)별 성능 — 대장 단 띠(1·2단 0.95–1.20, 3단 1.25–1.50, 4단 1.70+)의 가운데쯤.
  //   영웅은 장 색인의 힘 예산 Game.heroMul (영웅 개편 ×1 → ×1.40)
  ref: 60,
  capPerf: { 0: 1, 1: 1, 2: 1.1, 3: 1.375, 4: 1.75 },
  capMul: 1,
  roll: { n: 3, die: 40.34, center: 60 },
  grades: [['F', 0, 0.5], ['E', 25, 0.7], ['D', 40, 0.85], ['C', 52, 1], ['B', 68, 1.2], ['A', 82, 1.6], ['S', 100, 3]],
  slot2: 0.25,
  traits2: { brave: 6.25, sturdy: 6.25, lucky: 6.25, genius: 6.25, greedy: 6, diligent: 6, coward: 4, lazy: 4,
    bloomer: 3, prodigy: 3, tough: 4, mighty: 4, hale: 4, hothead: 3, cautious: 3, slayer: 4, soldier: 4, loyal: 4, mentor: 3, frail: 4 },
  fx: {
    bloomer: { early: 0.8, late: 1.25 },
    prodigy: { early: 1.25, late: 0.85 },
    tough: { def: 1.1, power: 1.05 },
    mighty: { atk: 1.08, power: 1.08 },
    hale: { hp: 1.12, power: 1.05 },
    hothead: { atk: 1.12, def: 0.92, power: 1.04 },
    cautious: { atk: 0.95, power: 0.95, injury: 0.7 },
    slayer: { cat: 'monster', all: 1.1 },
    soldier: { cat: 'conflict', all: 1.1 },
    loyal: { moraleLoss: 0.5 },
    mentor: { mentor: 0.1 },
    frail: { hp: 0.9, power: 0.95 },
  },
  apt: {
    E: { mul: 0.80, w: 5, cost: 0.7 },
    D: { mul: 0.90, w: 20, cost: 0.85 },
    C: { mul: 1.00, w: 40, cost: 1 },
    B: { mul: 1.08, w: 25, cost: 1.3 },
    A: { mul: 1.16, w: 8, cost: 1.8 },
    S: { mul: 1.25, w: 2, cost: 2.5 },
  },
  traits: { none: 55, brave: 6.25, sturdy: 6.25, lucky: 6.25, genius: 6.25, greedy: 6, diligent: 6, coward: 4, lazy: 4 },
  traitGroup: { brave: 'good', sturdy: 'good', lucky: 'good', genius: 'good', greedy: 'trade', diligent: 'trade', coward: 'bad', lazy: 'bad',
    tough: 'good', mighty: 'good', hale: 'good', slayer: 'good', soldier: 'good', loyal: 'good', mentor: 'good',
    bloomer: 'trade', prodigy: 'trade', hothead: 'trade', cautious: 'trade', frail: 'bad' },
  traitCost: { good: 1.3, trade: 1, bad: 0.6 },
};
if (typeof UNIT_KNOBS !== 'undefined' && UNIT_KNOBS) {
  if (UNIT_KNOBS.on != null) UNIT_RULES.on = !!UNIT_KNOBS.on;
  ['v', 'curve', 'baseK', 'ref', 'capPerf', 'capMul', 'roll', 'grades', 'slot2'].forEach((k) => { if (UNIT_KNOBS[k] != null) UNIT_RULES[k] = UNIT_KNOBS[k]; });
  if (UNIT_KNOBS.traits2) Object.assign(UNIT_RULES.traits2, UNIT_KNOBS.traits2);
  if (UNIT_KNOBS.fx) Object.entries(UNIT_KNOBS.fx).forEach(([k, v]) => { UNIT_RULES.fx[k] = { ...(UNIT_RULES.fx[k] || {}), ...v }; });
  // 모르는 자질 글자는 새로 만들지 않고 건너뛴다 (도구 오타로 죽지 않게)
  Object.entries(UNIT_KNOBS.apt || {}).forEach(([g, v]) => { if (UNIT_RULES.apt[g]) Object.assign(UNIT_RULES.apt[g], v); });
  if (UNIT_KNOBS.traits) Object.assign(UNIT_RULES.traits, UNIT_KNOBS.traits);
  if (UNIT_KNOBS.traitGroup) Object.assign(UNIT_RULES.traitGroup, UNIT_KNOBS.traitGroup);
  if (UNIT_KNOBS.traitCost) Object.assign(UNIT_RULES.traitCost, UNIT_KNOBS.traitCost);
}
