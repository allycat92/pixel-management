// ───────── 일반 대원 자질(E~S)·고유 특성 (docs/plans/2026-12-03_unit_grades_and_branch_recruit.md P1) ─────────
// 꺼 둔 스위치 (대장 합류 보상 CAPTAIN_MERIT 와 같은 방식). 켜져 있을 때 만든 새 게임(s.unitRule = 1)에서만
// 모집소 대원(hireUnit)이 만들 때 한 번 자질 한 글자와 특성 하나를 굴려 대원에 적는다 — 그 뒤로는 읽기만 한다.
//   apt[g]: mul — Lv1 기초치(힘·민첩·지력·체력)와 성장률(growthOf 전체: 기본 + 상급·마스터) 둘 다에 곱한다 (주인 답 1가·2나).
//           승급 보너스는 자질과 무관. w — 나올 비율(가중치). cost — 고용비 배율 (§2.3)
//   traits: 특성 가중치 (평범 55 · 좋은 25 · 거래형 12 · 나쁜 8, §3). traitGroup·traitCost: 무리별 고용비 배율
//   (거래형은 주급 공식에서 이미 탐욕 ×1.3 / 성실 ×0.8 로 갈린다 — 고용비의 기본값은 특성을 뺀 주급으로 잡아 두 번 걸리지 않게)
// 자질·특성이 없는 대원(시작 3명·세력 정예·측정 도구의 makeUnit(cls, L)·옛 저장)은 C·평범으로 읽는다.
// on: false — 게임에서는 끔. 도구는 스크립트 앞머리에 var UNIT_KNOBS = { on: true } (봇: SIM_UNIT_KNOBS).
const UNIT_RULES = {
  on: false,
  apt: {
    E: { mul: 0.80, w: 5, cost: 0.7 },
    D: { mul: 0.90, w: 20, cost: 0.85 },
    C: { mul: 1.00, w: 40, cost: 1 },
    B: { mul: 1.08, w: 25, cost: 1.3 },
    A: { mul: 1.16, w: 8, cost: 1.8 },
    S: { mul: 1.25, w: 2, cost: 2.5 },
  },
  traits: { none: 55, brave: 6.25, sturdy: 6.25, lucky: 6.25, genius: 6.25, greedy: 6, diligent: 6, coward: 4, lazy: 4 },
  traitGroup: { brave: 'good', sturdy: 'good', lucky: 'good', genius: 'good', greedy: 'trade', diligent: 'trade', coward: 'bad', lazy: 'bad' },
  traitCost: { good: 1.3, trade: 1, bad: 0.6 },
};
if (typeof UNIT_KNOBS !== 'undefined' && UNIT_KNOBS) {
  if (UNIT_KNOBS.on != null) UNIT_RULES.on = !!UNIT_KNOBS.on;
  // 모르는 자질 글자는 새로 만들지 않고 건너뛴다 (도구 오타로 죽지 않게)
  Object.entries(UNIT_KNOBS.apt || {}).forEach(([g, v]) => { if (UNIT_RULES.apt[g]) Object.assign(UNIT_RULES.apt[g], v); });
  if (UNIT_KNOBS.traits) Object.assign(UNIT_RULES.traits, UNIT_KNOBS.traits);
  if (UNIT_KNOBS.traitGroup) Object.assign(UNIT_RULES.traitGroup, UNIT_KNOBS.traitGroup);
  if (UNIT_KNOBS.traitCost) Object.assign(UNIT_RULES.traitCost, UNIT_KNOBS.traitCost);
}
