// ───────── 일반 대원 자질(E~S)·고유 특성 (docs/plans/2026-12-03_unit_grades_and_branch_recruit.md P1) ─────────
// 꺼 둔 스위치 (대장 합류 보상 CAPTAIN_MERIT 와 같은 방식). 켜져 있을 때 만든 새 게임(s.unitRule = 1)에서만
// 접수대 대원(hireUnit)이 만들 때 한 번 자질 한 글자와 특성 하나를 굴려 대원에 적는다 — 그 뒤로는 읽기만 한다.
//   apt[g]: mul — Lv1 기초치(힘·민첩·지력·체력)와 성장률(growthOf 전체: 기본 + 상급·마스터) 둘 다에 곱한다 (주인 답 1가·2나).
//           승급 보너스는 자질과 무관. w — 나올 비율(가중치). cost — 고용비 배율 (§2.3)
//   traits: 특성 가중치 (평범 55 · 좋은 25 · 거래형 12 · 나쁜 8, §3). traitGroup·traitCost: 무리별 고용비 배율
//   (거래형은 주급 공식에서 이미 탐욕 ×1.3 / 성실 ×0.8 로 갈린다 — 고용비의 기본값은 특성을 뺀 주급으로 잡아 두 번 걸리지 않게)
// 자질·특성이 없는 대원(시작 3명·세력 정예·측정 도구의 makeUnit(cls, L)·옛 저장)은 C·평범으로 읽는다.
// on: false — 게임에서는 끔. 도구는 스크립트 앞머리에 var UNIT_KNOBS = { on: true } (봇: SIM_UNIT_KNOBS).
// 대원에 적히는 것: v1 판 m.apt(글자) · v2 판 m.gv(0–120). 특성 m.trait(첫 칸) · m.trait2·m.trait3(v2 만). 특성 판정은 Game.hasTrait(m, k) 로 세 칸을 본다
// ── v2 (12-05 유닛 개성화, docs/plans/2026-12-05_unit_individuality.md — 주인 「권함대로 구현」) ──
// v: 2 면 새 게임은 s.unitRule = 2: 자질 글자 대신 성장률 값 gv(0–120)를 굴린다. v: 1 이면 옛 자질(E~S) 판 (봇 SIM_UNIT_KNOBS='{"on":true,"v":1}')
//   curve: 값 → 성장 배율 꺾은 직선 [값, 배율] (0 ×0.5 · 60 ×1.0 = 지금 대원 · 120 ×2.5). baseK: 기초치 배율 = 1 + (성장 배율 − 1) × baseK
//   roll: 0–die 고른 수 n 개의 합 + center − die×n/2 (가운데 60, 양끝 드묾). grades: [글자, 아래 끝 값, 고용비 배율] F~S (UI 배지·몸값)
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
  // ── 범용 특성 (주인 12-05 「긍정 24·장단점 있는 특화 12·부정 24, 보유 1~3개 랜덤」) ──
  // count: 보유 개수 가중치 [1개, 2개, 3개]. catW: 칸마다 무리를 고르는 비율 (긍정 pos · 특화 spec · 부정 neg — 긍정과 부정을 같게 두어 평균 대원이 지금과 비슷하게).
  // 무리 안에서는 고르게. 같은 특성·상극 쌍(TRAIT_CLASH)은 다시 굴린다. 특성 표는 아래 NAT_TRAITS (이름·설명·무리·효과)
  count: [45, 35, 20],
  catW: { pos: 40, spec: 20, neg: 40 },
  catCost: { pos: 1.15, spec: 1, neg: 0.85 },   // 특성 하나마다 고용비 배율
  // fx 키 — hp·atk·def: 전투 능력치 배율 · power: 굴림 판정 배율 (없으면 hp·atk·def 에서 만든다) · types: {의뢰 유형: 배율} · cat/all: 의뢰 계통(monster·conflict) 배율
  //   injury·death: 부상·사망 확률 배율 · heal: 부상 회복 속도 · rest: 피로 회복 · xp: 얻는 경험치 · train: 훈련장 경험치 · wage: 주급
  //   moraleLoss·moraleGain: 의욕(m.morale) 변화 배율 · gold·success: 파티 보상 금화·성공률 덤(더하기) · early/late: 성장률 (Lv20 미만/이상) · mentor: 같은 용병단 훈련 덤
  fx: {},
  // fxScale: 표의 효과 크기 배율 (주인 12-05 「특성 영향력이 기대보다 낮다」 → 2: 표의 +10% 가 +20%). 곱하기 효과는 1 에서 벗어난 몫을, 더하기 효과는 그 값을 곱한다 (바닥 0.1)
  fxScale: 2,
  fxText: {},   // 특성별 효과 글 (표에서 만든다 — 화면 툴팁)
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
  ['v', 'curve', 'baseK', 'ref', 'capPerf', 'capMul', 'roll', 'grades', 'count', 'catW', 'catCost', 'fxScale'].forEach((k) => { if (UNIT_KNOBS[k] != null) UNIT_RULES[k] = UNIT_KNOBS[k]; });
  // 모르는 자질 글자는 새로 만들지 않고 건너뛴다 (도구 오타로 죽지 않게)
  Object.entries(UNIT_KNOBS.apt || {}).forEach(([g, v]) => { if (UNIT_RULES.apt[g]) Object.assign(UNIT_RULES.apt[g], v); });
  if (UNIT_KNOBS.traits) Object.assign(UNIT_RULES.traits, UNIT_KNOBS.traits);
  if (UNIT_KNOBS.traitGroup) Object.assign(UNIT_RULES.traitGroup, UNIT_KNOBS.traitGroup);
  if (UNIT_KNOBS.traitCost) Object.assign(UNIT_RULES.traitCost, UNIT_KNOBS.traitCost);
}

// ───────── 범용 특성 60종 (v2 판의 일반 대원만 굴린다) ─────────
// [키, 이름, 무리, 효과(UNIT_RULES.fx 키), 설명]. 옛 특성 8개(용맹·강골·행운아·천재·성실 / 탐욕 / 겁쟁이·게으름)는 효과가 게임 코드에 따로 있어 fx 가 비어 있다.
// 크기(표 값, 화면 값은 × fxScale 2): 긍정은 한 갈래 +5–15%, 부정은 같은 크기로 −, 특화는 큰 장점 + 작은 단점. 끝의 설명 글은 쓰지 않는다 — 화면 글은 효과에서 만든다 (natText)
const NAT_TRAITS = [
  // 긍정 24
  // 옛 특성은 게임 코드의 옛 효과(용맹 전투력 +10% 등)에 더해, 개성화 판의 일반 대원에게만 이 덤이 붙는다 (v2only — 옛 판·대장·영웅은 그대로)
  ['brave', null, 'pos', { atk: 1.05, hp: 1.03, v2only: 1 }], ['sturdy', null, 'pos', { hp: 1.05, death: 0.85, v2only: 1 }], ['lucky', null, 'pos', { success: 0.02, gold: 0.03, v2only: 1 }],
  ['genius', null, 'pos', { train: 1.1, v2only: 1 }], ['diligent', null, 'pos', { train: 1.1, rest: 1.1, v2only: 1 }],
  ['tough', '철벽', 'pos', { def: 1.1 }, '방어 +10%'],
  ['mighty', '괴력', 'pos', { atk: 1.08 }, '공격 +8%'],
  ['hale', '강건', 'pos', { hp: 1.12 }, '체력 +12%'],
  ['keen', '예리함', 'pos', { atk: 1.05, def: 1.03 }, '공격 +5%, 방어 +3%'],
  ['hardy', '끈기', 'pos', { hp: 1.06, def: 1.04 }, '체력 +6%, 방어 +4%'],
  ['slayer', '괴물 사냥꾼', 'pos', { cat: 'monster', all: 1.1 }, '괴물 의뢰에서 전투력 +10%'],
  ['soldier', '전쟁꾼', 'pos', { cat: 'conflict', all: 1.1 }, '세력 분쟁 의뢰에서 전투력 +10%'],
  ['tracker', '추적자', 'pos', { types: { hunt: 1.12 } }, '토벌 의뢰에서 전투력 +12%'],
  ['guardian', '호위 전문', 'pos', { types: { escort: 1.12, defense: 1.12 } }, '호위·방어 의뢰에서 전투력 +12%'],
  ['scout', '척후', 'pos', { types: { explore: 1.15 }, success: 0.02 }, '탐사 의뢰에서 전투력 +15%, 파티 성공률 +2%'],
  ['attuned', '마력 감응', 'pos', { types: { magic: 1.15 } }, '마법 조사에서 전투력 +15%'],
  ['loyal', '의리', 'pos', { moraleLoss: 0.7 }],
  ['cheerful', '쾌활', 'pos', { moraleGain: 1.5 }, '의욕 오름 1.5배'],
  ['mentor', '교관', 'pos', { mentor: 0.1 }, '같은 용병단 다른 대원의 훈련장 경험치 +10% (교관 여럿이어도 한 번)'],
  ['learner', '배움이 빠름', 'pos', { xp: 1.2 }, '얻는 경험치 +20%'],
  ['frugal', '검소', 'pos', { wage: 0.85 }, '주급 -15%'],
  ['survivor', '생존 본능', 'pos', { death: 0.7 }],
  ['vigor', '활력', 'pos', { rest: 1.4, heal: 1.25 }, '피로 회복 1.4배, 부상 회복 1.25배'],
  ['nimble', '손재주', 'pos', { gold: 0.05 }, '파티 보상 금화 +5%'],
  // 특화 12 (장단점)
  ['greedy', null, 'spec', { gold: 0.03, moraleLoss: 1.1, v2only: 1 }],
  ['hothead', '다혈질', 'spec', { atk: 1.12, def: 0.92 }, '공격 +12%, 방어 -8%'],
  ['cautious', '신중', 'spec', { injury: 0.7, atk: 0.95 }, '부상 확률 -30%, 공격 -5%'],
  ['bloomer', '대기만성', 'spec', { early: 0.8, late: 1.25 }, '성장률 Lv20 까지 -20%, 그 뒤 +25%'],
  ['prodigy', '조숙', 'spec', { early: 1.25, late: 0.85 }, '성장률 Lv20 까지 +25%, 그 뒤 -15%'],
  ['frenzy', '광분', 'spec', { atk: 1.15, def: 0.88 }, '공격 +15%, 방어 -12%'],
  ['bulwark', '방패지기', 'spec', { def: 1.15, atk: 0.92 }, '방어 +15%, 공격 -8%'],
  ['focused', '집중력', 'spec', { atk: 1.1, hp: 0.92 }, '공격 +10%, 체력 -8%'],
  ['loner', '외톨이', 'spec', { atk: 1.06, def: 1.04, moraleGain: 0.7 }, '공격 +6%, 방어 +4%, 의욕 오름 0.7배'],
  ['moneybug', '돈벌레', 'spec', { gold: 0.1, wage: 1.2 }, '파티 보상 금화 +10%, 주급 +20%'],
  ['zealot', '광신', 'spec', { types: { magic: 1.15, raid: 0.9, siege: 0.9, warDefense: 0.9 } }, '마법 조사 +15%, 분쟁 의뢰 일부 -10%'],
  ['brawler', '싸움꾼', 'spec', { types: { hunt: 1.1, raid: 1.1, magic: 0.9, explore: 0.9 } }, '토벌·습격 +10%, 마법 조사·탐사 -10%'],
  // 부정 24
  ['coward', null, 'neg', { atk: 0.96, moraleLoss: 1.1, v2only: 1 }], ['lazy', null, 'neg', { xp: 0.95, rest: 1.1, v2only: 1 }],
  ['frail', '허약', 'neg', { hp: 0.9 }, '체력 -10%'],
  ['clumsy', '서툰 손', 'neg', { atk: 0.93 }, '공격 -7%'],
  ['brittle', '무른 몸', 'neg', { def: 0.9 }, '방어 -10%'],
  ['weakgrip', '약한 손아귀', 'neg', { atk: 0.96, def: 0.97 }, '공격 -4%, 방어 -3%'],
  ['oldwound', '고질병', 'neg', { hp: 0.95, heal: 0.8 }, '체력 -5%, 부상 회복 0.8배'],
  ['sickly', '병약', 'neg', { injury: 1.4, heal: 0.75 }, '부상 확률 +40%, 부상 회복 0.75배'],
  ['reckless', '무모', 'neg', { death: 1.5, injury: 1.2 }, '전사 확률 1.5배, 부상 확률 +20%'],
  ['monsterfear', '괴물 공포', 'neg', { cat: 'monster', all: 0.9 }, '괴물 의뢰에서 전투력 -10%'],
  ['warhate', '전쟁 혐오', 'neg', { cat: 'conflict', all: 0.9 }, '세력 분쟁 의뢰에서 전투력 -10%'],
  ['squeamish', '비위 약함', 'neg', { types: { hunt: 0.88 } }, '토벌 의뢰에서 전투력 -12%'],
  ['impatient', '조급', 'neg', { types: { escort: 0.88, defense: 0.88 } }, '호위·방어 의뢰에서 전투력 -12%'],
  ['lost', '길치', 'neg', { types: { explore: 0.85 } }, '탐사 의뢰에서 전투력 -15%'],
  ['skeptic', '마법 불신', 'neg', { types: { magic: 0.85 } }, '마법 조사에서 전투력 -15%'],
  ['unlucky', '불운', 'neg', { success: -0.03 }, '파티 성공률 -3%'],
  ['gloomy', '우울', 'neg', { moraleLoss: 1.5 }, '의욕 하락 1.5배'],
  ['fickle', '변덕', 'neg', { moraleGain: 0.6 }, '의욕 오름 0.6배'],
  ['slowlearner', '둔재', 'neg', { xp: 0.8 }, '얻는 경험치 -20%'],
  ['forgetful', '건망증', 'neg', { xp: 0.92, train: 0.85 }, '얻는 경험치 -8%, 훈련장 경험치 -15%'],
  ['spendthrift', '낭비벽', 'neg', { wage: 1.15 }, '주급 +15%'],
  ['glutton', '대식가', 'neg', { wage: 1.1, rest: 0.85 }, '주급 +10%, 피로 회복 0.85배'],
  ['drowsy', '잠꾸러기', 'neg', { train: 0.7 }, '훈련장 경험치 -30%'],
  ['troublemaker', '말썽꾼', 'neg', { gold: -0.05 }, '파티 보상 금화 -5%'],
];
UNIT_RULES.traitCat = {};
// 효과 크기 배율을 건 효과와 그 글
const NAT_ADD = { gold: 1, success: 1, mentor: 1 };
function natScale(fx, k) {
  const out = {}, m = (v) => Math.max(0.1, +(1 + (v - 1) * k).toFixed(3));
  Object.entries(fx).forEach(([key, v]) => {
    if (key === 'cat' || key === 'v2only') out[key] = v;
    else if (key === 'types') { out.types = {}; Object.entries(v).forEach(([t, x]) => { out.types[t] = m(x); }); }
    else if (NAT_ADD[key]) out[key] = +(v * k).toFixed(3);
    else out[key] = m(v);
  });
  return out;
}
const NAT_LABEL = { hp: '체력', atk: '공격', def: '방어', injury: '부상 확률', death: '전사 확률', heal: '부상 회복', rest: '피로 회복', xp: '얻는 경험치',
  train: '훈련장 경험치', wage: '주급', moraleLoss: '의욕 하락', moraleGain: '의욕 오름', gold: '파티 보상 금화', success: '파티 성공률',
  early: '성장률 Lv19까지', late: '성장률 Lv20부터', mentor: '같은 용병단 다른 대원 훈련장 경험치' };
function natText(fx) {
  // 곱하기 2배 이상은 「2배」, 나머지는 ±% · 더하기(금화·성공률)는 그 값의 %
  const pct = (v, add) => {
    if (!add && v >= 2) return `${+v.toFixed(2)}배`;
    const n = Math.round((add ? v : v - 1) * 100); return `${n > 0 ? '+' : ''}${n}%`;
  };
  const parts = [];
  // 의뢰 쪽 전투력: 같은 값끼리 묶는다 (호위·방어 의뢰 전투력 +24%)
  const byVal = [];
  const addQ = (name, v) => { const g = byVal.find((x) => x.v === v); if (g) g.names.push(name); else byVal.push({ v, names: [name] }); };
  Object.entries(fx).forEach(([key, v]) => {
    if (key === 'v2only' || key === 'cat' || key === 'late') return;
    if (key === 'all') addQ(fx.cat === 'monster' ? '괴물' : '세력 분쟁', v);
    else if (key === 'types') Object.entries(v).forEach(([t, x]) => addQ(typeof QUEST_TYPES !== 'undefined' && QUEST_TYPES[t] ? QUEST_TYPES[t].name : t, x));
    else if (key === 'early') parts.push(`성장률 Lv19까지 ${pct(v)}${fx.late != null ? `, Lv20부터 ${pct(fx.late)}` : ''}`);   // Game.growthOf: 오르기 전 레벨 < 20 이면 early
    else parts.push(`${NAT_LABEL[key] || key} ${pct(v, NAT_ADD[key])}`);
  });
  return byVal.map((g) => `${g.names.join('·')} 의뢰 전투력 ${pct(g.v)}`).concat(parts).join(', ');
}
NAT_TRAITS.forEach(([k, name, cat, fx0]) => {
  UNIT_RULES.traitCat[k] = cat;
  if (!Object.keys(fx0).length) return;
  const fx = natScale(fx0, UNIT_RULES.fxScale);
  UNIT_RULES.fx[k] = fx;
  UNIT_RULES.fxText[k] = natText(fx) + (k === 'mentor' ? ' (교관 여럿이어도 한 번)' : '');
  if (name && typeof TRAITS !== 'undefined' && !TRAITS[k]) TRAITS[k] = { name, desc: UNIT_RULES.fxText[k] };
});
if (typeof UNIT_KNOBS !== 'undefined' && UNIT_KNOBS && UNIT_KNOBS.fx) Object.entries(UNIT_KNOBS.fx).forEach(([k, v]) => { UNIT_RULES.fx[k] = { ...(UNIT_RULES.fx[k] || {}), ...v }; });
// 상극 쌍 (같은 대원에 같이 굴리지 않고, 대원끼리는 같은 임무 뒤 사이가 나빠진다) — js/game.js TRAIT_CLASH 에 더한다
const NAT_CLASH = [['hothead', 'cautious'], ['bloomer', 'prodigy'], ['hale', 'frail'], ['tough', 'brittle'], ['mighty', 'clumsy'], ['genius', 'slowlearner'],
  ['learner', 'slowlearner'], ['frugal', 'spendthrift'], ['lucky', 'unlucky'], ['cheerful', 'gloomy'], ['cheerful', 'fickle'], ['loyal', 'gloomy'],
  ['survivor', 'reckless'], ['sturdy', 'sickly'], ['slayer', 'monsterfear'], ['soldier', 'warhate'], ['attuned', 'skeptic'], ['tracker', 'squeamish'],
  ['scout', 'lost'], ['guardian', 'impatient'], ['frenzy', 'bulwark'], ['moneybug', 'frugal'], ['diligent', 'drowsy'], ['vigor', 'glutton'], ['brave', 'monsterfear']];

// ───────── 스카우팅 영입 (docs/plans/2026-12-07_scouting_recruit.md §4, P1 — 주인 12-07 「1. 예」) ─────────
// 꺼 둔 스위치 (UNIT_RULES·PACE_RULES 와 같은 방식). 켜져 있을 때 만든 새 게임 중 유닛 개성화 v2(s.unitRule 2)·paceRule 8 이상 판에만 s.scoutRule = 1 이 붙는다.
// 그 판은 직업 단추 즉시 고용(hireUnit) 대신 「주간 지원자 목록」과 「숙련병 스카우트」로 대원을 들인다 (js/scout.js). 옛 판·끈 판은 지금 모집 흐름 그대로.
//   home: 본거지 주간 지원자 n + perTavern2 × ⌊접수대 단계 / 2⌋명 (직업 5개 하나씩 보장), 성장률 띠 폭 w(+1 글자), narrowAt 단계부터 한 칸 좁게, 보이는 특성 shown 개
//   refresh: 「다시 수소문」 신병 n명, 주 max 번, 값 max(min, k × V)
//   inspect: 「뒷조사」 값 max(min, k × 그 지원자의 C 기준값(C·평범 주급 × 신병 2 / 숙련 3))
//   send: 숙련병 스카우트 (거점마다 주 1번) 값 k × V, days 일 뒤 도착, 인원 n[i] (접수대 단계 ≥ at[i]), 띠 폭 w, 숨은 특성 hide 개
//   send.max: 한 거점 숙련병 스카우트 인원 상한 (접수대·접수원 몫 staff.limits.send 위에 K2 지부 2곳 +1·K3 우호 45+ +1 — §5.7)
//   hunt: (P2) 대륙 수배 (랭크 rank.huntAt 부터, 주 1번) 값 k × V, days 일 뒤 n 명, 성장률 best-of-best 번 굴려 큰 쪽, 처음부터 뒷조사 끝남
//   rival: (P2) 경쟁 「○○ 용병단도 노림」 (숙련병 스카우트·대륙 수배 지원자만) 확률 (base + perGrade × 진짜 등급) × rank.poach[랭크], 기한 도착 + days, 웃돈 × mul
//   rank (P2, K1 §7.2 — 지금까지 오른 가장 높은 랭크 s.scout.rankHi F..S = 0..6 로 연다): sites 한 주에 숙련병 스카우트를 보낼 거점 수 ·
//     shownAt 이 랭크부터 본거지·수소문 지원자 보이는 특성 +1 · huntAt 대륙 수배가 열리는 랭크 · poach 경쟁 확률 배율
//   region (P2, K2 §7.3 — 지부 지역 거점): cls 그 거점 숙련 지원자 직업 (null = 아무 직업) · staff 스태프 카드 특기 역할 (뽑기 × staff.regionMul) · days 돌아오는 날
//     수수료 = send.k × V × (1 + feeStep × max(0, 그 지역 가장 낮은 영지 등급 − 1)) · 같은 지역 지부 branchN 곳 이상이면 그 거점 인원 +1
//   door (P2, K3 §7.4 — 거점 주인 = 그 지역 지부 영지 주인 중 문이 가장 좋은 세력): perkAt 이상이면 그 거점 인원 +perkN · 그 세력 연고 영웅 확률 × heroMul (Game.scoutHeroDoorMul) ·
//     stopBelow 미만·적대·전면전 상대·재앙·반군 손이면 그 지부 거점에 새로 보내기 멈춤 (본거지는 멈추지 않음, 이미 떠난 스카우트는 돌아옴)
//   keep: 스카우트 지원자가 도착 뒤 남는 날 · lvGap: 숙련 지원자 레벨 Ls = min(veteranLevel, ⌊훈련 천장⌋ − lvGap) (= 가장 센 직속 단 평균 −4)
//   gradeCost: 띠 호가·실제 몸값의 등급 배율 (null = UNIT_RULES.grades 의 배율 그대로) · listMax: 목록 최대 길이
//   staff (P1.5, §5 — 길드 스태프, 역할·효과 표는 js/data.js STAFF_ROLES): on 이 꺼져 있으면 새 판에 s.staff 가 없다 ((c0) 짝: {"on":true,"staff":{"on":false}}).
//     wage[견습, 숙련, 명인] 주급 · fee 계약금 = 주급 × fee · live: 카드로 나오고 효과가 붙는 역할 (P1.5 는 4역, P2 부터 7역 모두)
//     grade.home / grade.send / grade.hunt [랭크 F..S, rankHi]: 본거지 주간 스태프 카드 · 숙련병 스카우트가 돌아올 때(send.p 확률) · 대륙 수배(hunt.p 확률, 늘 1장)
//     카드의 등급 띠 [lo, hi] (null = 없음)
//     needMul: 시설이 1단계 이상이고 자리가 비었거나 띠 위 끝이 지금 사람보다 높은 역할의 뽑기 배율 (나머지 1, 시설 0단계 0) ·
//     regionMul: (P2) 거점 지역 특기 역할(region[].staff)의 뽑기 배율 (needMul 과 곱함)
//     inspect: 뒷조사 값 max(min, k × 띠 계약금 평균) · limits: march 출정 피로 합(의무실 + 의무관) · train 훈련 배율 · send 숙련병 스카우트 인원 상한
//     listMax: 스태프 카드 최대 장 수 · botCap: 봇 스태프 상한 (P2 봇 규칙)
// 도구는 스크립트 앞머리에 var SCOUT_KNOBS = { on: true } (봇: SIM_SCOUT_KNOBS) — 깊이 합친다 (js/data.js mergeTune: {"send":{"k":1.3}} 는 send 의 다른 값을 지우지 않음)
const SCOUT_RULES = {
  on: false,
  home: { n: 5, perTavern2: 1, w: 2, narrowAt: 4, shown: 1 },
  refresh: { n: 3, max: 2, k: 0.25, min: 30 },
  inspect: { k: 0.35, min: 15 },
  send: { k: 1.3, n: [2, 3, 4], at: [0, 3, 5], days: 2, w: 1, hide: 1, max: 7 },   // (P2 측정 12-08) k 1.0 → 1.3
  hunt: { k: 3, n: 4, days: 3, best: 2 },
  keep: 7,
  lvGap: 2,
  rival: { base: 0.12, perGrade: 0.06, days: 3, mul: 1.25 },
  gradeCost: null,
  listMax: 24,
  rank: { sites: [1, 1, 2, 2, 3, 3, 4], shownAt: 3, huntAt: 4, poach: [1, 1, 1, 1, 0.9, 0.8, 0.7] },
  region: {
    crownlands: { cls: null, staff: 'clerk', days: 2 },
    duchies: { cls: ['warrior', 'archer'], staff: 'trainer', days: 2 },
    frostmarch: { cls: ['warrior', 'cleric'], staff: 'keeper', days: 3 },
    elderwood: { cls: ['archer', 'mage'], staff: 'trainer', days: 3 },
    silverwood: { cls: ['archer', 'mage'], staff: 'medic', days: 2 },
    holylands: { cls: ['cleric', 'warrior'], staff: 'medic', days: 2 },
    fogswamp: { cls: ['rogue', 'mage'], staff: 'informant', days: 2 },
    spine: { cls: ['warrior'], staff: 'trainer', days: 4 },
    redsand: { cls: ['warrior', 'rogue'], staff: 'keeper', days: 3 },
    serencoast: { cls: ['rogue', 'mage'], staff: 'secretary', days: 2 },
    oasisroad: { cls: ['archer', 'warrior'], staff: 'merchant', days: 4 },
    isles: { cls: ['rogue', 'warrior'], staff: 'informant', days: 2 },
  },
  regionFee: { feeStep: 0.1, branchN: 2 },
  door: { perkAt: 45, perkN: 1, heroMul: 1.5, stopBelow: 0 },
  // (P2 엔진 B, §6.2·§6.5·§6.4.1) 영웅 스카우트 등장 확률(보고서 한 장마다 — 본거지 주간 목록 home · 연고가 아닌 거점 숙련병 스카우트 other ·
  // 연고 거점 fav · 대륙 수배 hunt, 상한 cap)·보장 pityWk 번째 주간 목록 / 소문 대장 넷(keys)의 발견 확률·보장 / 대장 영입 이벤트(과제 달성 first 일 뒤 1장, gap 일마다 다음 장)
  // (P2 측정 12-08, 48판 짝 — docs/plans/2026-12-07_scouting_recruit.md §11 P2) hero.home 0.15 → 0.35 · pityWk 3 → 2 (영웅 발견 지연 중앙 15일 → 9일, 최대 21 → 14일, 보장 몫 40% → 32%),
  // capScout home 0.15 → 0.2 · send 0.5 → 0.8 · hunt 0.6 → 0.8 · pityWk 2 그대로 (갈림길 교단 편 비율 62–65% → 53–60%, (a) 47–51%; 발견 지연 평균 fill 9.4 · rich 7.7일 —
  //   스카우트가 소문 대장을 당기는 몫을 남김. 검토 12-08: pityWk 1 은 모든 판이 첫 주간 목록에서 보장으로 나와 스카우트가 하는 일이 없어 버림), send.k 1.0 → 1.3, staff.botCap 4 → 5 (D181–300 스태프 주급 4.5k → 5.7k/30일)
  hero: { home: 0.35, other: 0.2, fav: 0.5, hunt: 0.6, cap: 0.8, pityWk: 2 },
  capScout: { keys: ['frostjarl', 'khan', 'mooncaller', 'inquisitorlord'], home: 0.2, send: 0.8, hunt: 0.8, pityWk: 2 },
  // 대장 영입 시험 (§6.4.2, 주인 12-08 「대장 영입 이벤트 진행은 과제, 혹은 시험 느낌으로. 클리어 즉시 영입.」): 과제 달성 → 방문 → 시험(장마다 보통 의뢰 승리) → 마지막 시험 통과한 날 합류.
  //   mode 'trial' (기본) | 'story' (옛 영입 이야기 — first 일 뒤 1장, gap 일마다 다음 장, 마지막 장 뒤 합류. 진단 짝 전용, first·gap 은 'story' 만)
  //   need: 시기별 [시험 승리 수, 마지막 시험 승리 수] · relax: 단계가 열린 뒤 「맞음」(장 지역 또는 유형)이 빠지는 날 (null = 안 넓힘) ·
  //   test.star: 마지막 시험의 길드 기준 ★ 에 더하는 값 · test.noDown: 켜면 마지막 시험은 한 명도 쓰러지지 않고 (전투 모드 쓰러짐 · 굴림 판정은 부상·전사; 기본 끔 — 검토 12-08: 옛 「전원 무사」는 보통 의뢰에 전사가 없어 걸리지 않았고, 켠 48판은 이겼지만 쓰러짐 실패 190건·구원 날 base +21일·소문 대장 합류일 3갈래 FAIL) ·
  //   match: 'regionOrType' | 'regionTypeOwner' | 'region' | 'type' | 'any' · fee: 시기별 입단 준비금 (0 = 꺼짐, 흡수원) · feeBotK: 봇이 낼 금고 배수. 보상 손잡이 없음
  capEvent: { on: true, mode: 'trial', need: { early: [1, 1], mid1: [1, 1], mid2: [1, 1], late: [1, 2] }, relax: 8, test: { star: 0, noDown: false }, share: true,
    match: 'regionOrType', fee: { early: 0, mid1: 0, mid2: 0, late: 0 }, feeBotK: 1.5, first: 3, gap: 4 },
  staff: {
    on: true,
    wage: [50, 200, 550],
    fee: 4,
    live: ['keeper', 'secretary', 'trainer', 'medic', 'clerk', 'informant', 'merchant'],
    grade: {
      home: [null, [0, 0], [0, 0], [0, 1], [0, 1], [1, 1], [1, 1]],
      send: [null, [0, 1], [0, 1], [1, 1], [1, 1], [1, 2], [1, 2]],
      hunt: [null, null, null, null, [1, 2], [2, 2], [2, 2]],
    },
    send: { p: 0.35 },
    hunt: { p: 1 },
    needMul: 3,
    regionMul: 3,
    inspect: { k: 0.35, min: 15 },
    limits: { march: 0.5, train: 1.3, send: 5 },
    listMax: 6,
    botCap: 5,
  },
};
if (typeof SCOUT_KNOBS !== 'undefined' && SCOUT_KNOBS) {
  if (typeof mergeTune === 'function') mergeTune(SCOUT_RULES, SCOUT_KNOBS); else Object.assign(SCOUT_RULES, SCOUT_KNOBS);
}

// ───────── 대장 영입 소문 (CR: docs/plans/2026-12-09_captain_rumor_branch.md, 주인 12-09) ─────────
// 켜져 있을 때 만든 새 게임(s.capRumor = 1)만 (UNIT_RULES·SCOUT_RULES 와 같은 방식 — 끈 판·옛 저장은 지금 규칙. 옛 저장은 불러올 때 이미 열린 과제를 cs.known 으로 두고 새 규칙에 든다):
//   영입 과제 조건을 모두 채운 날 cs.ready (과제가 그날 굳음) → 다음 날부터 영입 자리가 빈 날마다 소문 굴림 (소금 주사위 0x72756d — 세계 난수를 건드리지 않음) →
//   소문 (cs.rumor·cs.loc = 1장 지방, 이름·소재지 공개) → 그 지방(막혔으면 같은 지역)에 길드 지부 → 다음 날 연락(cs.met) → 방문 (자리가 차 있으면 차례).
//   p: 하루 굴림 확률 · pity: 자리가 빈 날만 센 날 수(cs.rw)가 이 값이 되면 굴림 없이 소문 · perDay: 하루에 나는 소문 수 (스카우트 소문 포함)
// 도구는 스크립트 앞머리에 var CAPRUMOR_KNOBS = { on: false } (봇: SIM_CAPRUMOR_KNOBS) — on:false 면 새 게임도 옛 규칙 (봇 md5 그대로)
// 측정 (12-09, 봇 48판 200일 짝 — capBranchBot): 설계 시작값 p 0.25 · pity 6 은 판당 합류가 끈 판보다 줄었다 (기본 7.8 → 7.4, 새 성장 13.5 → 12.6).
//   p 0.5 · pity 3 (평균 자리 빈 날 약 1.9일, 늦어도 3일) 이 합류 수를 지금과 같게 둔다 (기본 7.8 → 8.0, 새 성장 13.5 → 13.6, 스카우팅 24판 10.3 → 10.0).
//   p 1 · pity 1 도 시기별 첫 합류가 더 당겨지지 않았다 — 남는 +4일쯤은 소문 → 지부 → 다음 날 연락의 최소 이틀과 지부 값이다 (보고에 적음)
// CR 검토 (12-09, 독립 측정 48판 300일 짝): p 0.5 는 기본 mid1 합류일 중앙값 +13.5%·스카우팅 early +15% 로 ±10% 를 넘었고, 스카우팅 D300 합류 −1.67 (약 11%).
//   p 0.75 · pity 3 이 네 판 모두 가장 가깝다 (D60/D120/D200/D300 짝 차이 — 기본 −.29/−.50/−.15/−.23, 새 성장 −.35/−.44/0/−.31, 전투 −.38/−.06/0/+.08,
//   스카우팅 −.62/−.46/−.65/−.90). 시기 첫 합류 +3~5일은 p/pity 로 없어지지 않는다 (다음 날 소문 → 지부 → 다음 날 연락 — 설계의 몫, 주인 보고)
const CAP_RUMOR = { on: true, p: 0.75, pity: 3, perDay: 1 };
if (typeof CAPRUMOR_KNOBS !== 'undefined' && CAPRUMOR_KNOBS) Object.assign(CAP_RUMOR, CAPRUMOR_KNOBS);

const CAP_POOL = { on: true, pick: { early: 4, mid1: 5, mid2: 5, late: 6 } };
if (typeof CAPPOOL_KNOBS !== 'undefined' && CAPPOOL_KNOBS) {
  const pick = { ...CAP_POOL.pick, ...CAPPOOL_KNOBS.pick };
  Object.assign(CAP_POOL, CAPPOOL_KNOBS, { pick });
}
