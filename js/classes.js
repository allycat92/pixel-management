// 직업과 스킬: 범용 대원 직업 계통, 용병대장 고유 직업, 특별 용병 고유 직업
// - 범용 대원: 액티브 스킬 1개 (현재 직업의 것. 전투에서는 사실상 기본 공격/치유)
// - 고유 직업(대장·특별 용병): 액티브 스킬 2개(기본기 + 특기) + 패시브 1개(대장: 지휘, 특별 용병: 고유 패시브)
'use strict';

// ───────── 전투 스킬 정의 ─────────
// 전투 스킬(b) 필드:
//   cd 재사용(초), range 사거리, tgt 'enemy'(적) | 'hurt'(다친 아군) | 'self'(자기 주변),
//   shot 투사체(arrow/fire/holy/curse/bolt/dagger, 없으면 근접), dmg 피해 배율, heal 치유 배율,
//   aoe 범위 반경, hits 동시 대상 수, stun 기절(초), dash 돌진, drain 흡혈 비율, exec 빈사(35% 이하) 추가 피해,
//   buff {atk, def, dur} (치유·버프 대상에게), selfBuff {atk, def, dur} (적중 시 자신에게)
const SK = {
  melee: (name, dmg = 1, cd = 1, x = {}) => ({ name, cd, range: 11, tgt: 'enemy', dmg, ...x }),
  shot: (name, shot, dmg = 1, range = 90, cd = 1.25, x = {}) => ({ name, cd, range, tgt: 'enemy', shot, dmg, ...x }),
  heal: (name, heal = 1, range = 70, cd = 1.6, x = {}) => ({ name, cd, range, tgt: 'hurt', shot: 'holy', heal, ...x }),
  rally: (name, buff, aoe = 50, cd = 10, x = {}) => ({ name, cd, range: 0, tgt: 'self', buff, aoe, ...x }),
};

const pct = (v) => `${Math.round(v * 100)}%`;
function describeBattle(b) {
  const parts = [];
  if (b.tgt === 'hurt') parts.push(`${b.aoe ? '범위 ' : ''}치유 ×${b.heal}`);
  else if (b.tgt === 'self') parts.push(`주변 아군${b.buff.atk ? ` 공격 +${pct(b.buff.atk)}` : ''}${b.buff.def ? ` 받는 피해 -${pct(b.buff.def)}` : ''}${b.buff.spd ? ` 이동 +${pct(b.buff.spd)}` : ''}${b.buff.stunRes ? ` 기절 저항 ${pct(b.buff.stunRes)}` : ''} ${b.buff.dur}초`);
  else {
    parts.push(`${b.shot ? '원거리' : '근접'}${b.aoe ? ' 범위' : ''}${b.hits ? ` ${b.hits}명` : ''} 공격 ×${b.dmg}`);
    if (b.dash) parts.push('돌진');
    if (b.stun) parts.push(`기절 ${b.stun}초`);
    if (b.slow) parts.push('이동 둔화 '+b.slow+'초');
    if (b.drain) parts.push(`흡혈 ${pct(b.drain)}`);
    if (b.exec) parts.push(`빈사 대상 +${pct(b.exec)}`);
    if (b.dot) parts.push(`${b.shot === 'fire' ? '화상' : '독'} 초당 ×${b.dot[0]} ${b.dot[1]}초`);   // 불 투사체의 지속 피해는 「화상」 (정화의 불꽃 「화형의 원」, 12-03) — 엔진은 같은 dot
  }
  if (b.tgt === 'hurt' && b.buff) parts.push(`대상 ${b.buff.atk ? `공격 +${pct(b.buff.atk)}` : ''}${b.buff.def ? ` 받는 피해 -${pct(b.buff.def)}` : ''} ${b.buff.dur}초`);
  if (b.selfBuff) {
    const { atk, def, dur } = b.selfBuff;
    const effects = [];
    if (atk) effects.push(`자신의 공격 +${pct(atk)}`);
    if (def) effects.push(`자신이 받는 피해 -${pct(def)}`);
    parts.push(`적중 시 ${effects.join(' · ')} (${dur}초)`);
  }
  if (b.fall) parts.push(`지점 지정 · ${b.fall}초 뒤 낙하 · 벽 너머 시전 가능`);
  parts.push(`재사용 ${b.cd}초`);
  return parts.join(' · ');
}

// 의뢰 효과(fx): self.all / self.types (본인 전투력), party.* (파티 전체)
function describePartyAttack(success) {
  const bonus = Number(((Stats.aidOf(success) - 1) * 100).toFixed(1));
  return `파티 공격 +${bonus}% (합산 최대 ${pct(Stats.KN.AID_CAP)})`;
}

// once: 직업 스킬의 파티 효과는 같은 직업이 여럿 나가도 한 번만 센다 (Game.partyMods applied) — 그 말을 파티 효과 앞에 한 번 붙인다.
// 대장 지휘(describeLead)·영웅 패시브(유일한 직업)는 false
function describeFx(fx, battle = false, once = true) {
  if (!fx) return '';
  const out = [];
  const self = fx.self || {}, p = fx.party || {};
  if (self.all) out.push(`본인 ${battle ? '전투 체력·공격' : '전투력'} +${pct(self.all)}`);
  if (self.types) {
    const groups = {};
    Object.entries(self.types).forEach(([t, v]) => { (groups[v] = groups[v] || []).push(QUEST_TYPES[t].name); });
    Object.entries(groups).forEach(([v, ts]) => out.push(`${ts.join('·')}에서 본인${battle ? ' 전투 체력·공격' : ''} +${pct(Number(v))}`));
  }
  const partyAt = out.length;
  if (p.success) out.push(battle ? describePartyAttack(p.success) : `파티 성공률 +${pct(p.success)}`);
  if (p.injury != null) out.push(`부상 확률 -${pct(1 - p.injury)}`);
  if (p.death != null) out.push(p.death === 0 ? '전사 위험 없음' : `전사 확률 -${pct(1 - p.death)}`);
  if (p.gold) out.push(`보상 금화 +${pct(p.gold)}`);
  if (p.great) out.push(battle ? `대성공 필요 체력 ÷${p.great}` : `대성공 확률 ×${p.great}`);
  if (p.greatGold) out.push(`대성공 보상 +${pct(p.greatGold)}`);
  if (p.days) out.push(`소요 ${p.days}일 (합쳐 최대 -2일, 최소 1일)`);
  if (p.noDisaster) out.push('대실패를 실패로 바꿈');
  if (p.healHalf) out.push('부상 기간 절반');
  if (p.loot) out.push(`성공 시 ${pct(p.loot)} 확률로 장비`);
  if (p.noMoraleLoss) out.push('의욕 하락 없음');
  if (once && out.length > partyAt) out[partyAt] = `(같은 직업은 한 번) ${out[partyAt]}`;
  return out.join(', ');
}

// 대장의 지휘(패시브)
function describeLead(l, battle = false) {
  const out = [];
  if (l.power) out.push(`용병단 ${battle ? '전투 체력·공격' : '전투력'} +${pct(l.power)}`);
  if (l.types) {
    const groups = {};
    Object.entries(l.types).forEach(([t, v]) => { (groups[v] = groups[v] || []).push(QUEST_TYPES[t].name); });
    Object.entries(groups).forEach(([v, ts]) => out.push(`${ts.join('·')} +${pct(Number(v))}`));
  }
  if (l.cls) {
    const groups = {};
    Object.entries(l.cls).forEach(([c, v]) => { (groups[v] = groups[v] || []).push(CLASSES[c].name); });
    Object.entries(groups).forEach(([v, cs]) => out.push(`${cs.join('·')} 계열 대원 +${pct(Number(v))}`));
  }
  if (l.vsCalamity) out.push(`재앙 세력·지역 보스 상대 +${pct(l.vsCalamity)}`);   // L10 C7: contract.boss = 지역 보스 (js/company.js leaderMul)
  const pf = describeFx({ party: l.party }, battle, false);
  if (pf) out.push(pf);
  return out.join(', ');
}

// ───────── 범용 대원: 직업 계통 (기본 → 상급 2갈래 → 최상급 2갈래) ─────────
// 대원은 개인 능력치에 편차가 없다. 같은 직업·레벨이면 능력치가 같고, 승급할 때마다 갈래를 골라
// 역할을 정한다. 대원은 현재 직업의 액티브 스킬 하나를 쓴다 (전투: 기본기, 의뢰: fx).
const CLASS_SKILLS = {
  warrior: { name: '방패 치기', b: SK.melee('방패 치기', 1, 1.0), fx: { party: { injury: 0.85 } } },
  archer:  { name: '조준 사격', b: SK.shot('조준 사격', 'arrow', 1, 95, 1.25), fx: { party: { success: 0.04 } } },
  mage:    { name: '화염구', b: SK.shot('화염구', 'fire', 1.3, 85, 1.9, { aoe: 12 }), fx: { self: { types: { magic: 0.2 } } } },
  cleric:  { name: '치유', b: SK.heal('치유', 1, 70, 1.6), fx: { party: { injury: 0.5, death: 0.35 } } },
  rogue:   { name: '기습', b: SK.melee('기습', 1, 0.75, { exec: 0.3 }), fx: { party: { gold: 0.12 } } },
};

// 단계별 레벨 상한: 상한에 닿으면 승급해야 더 성장한다
const UNIT_TIERS = [
  { name: '기본', cap: 10 },
  { name: '상급', cap: 20, at: 10, cost: 350 },
  { name: '최상급', cap: 30, at: 20, cost: 900 },
];
// 레벨 속도 조정값 (주인 2026-12-02: 「의뢰 등을 통한 레벨링이 너무 늦어」). 옛 값은 괄호 — 모두 옛 값으로 두면 예전 판이 그대로 나온다.
//   missionXp: 임무 경험치 = (base + perStar×별) × 결과 배율 (옛 15, 18). trainXp: 훈련장 단계 × 이 값 / 쉬는 날 (옛 5)
//   catchUp 「선배들의 지도」: 길드 기대 레벨보다 낮은 대원(대장 제외)은 임무·훈련 경험치 × min(max, 1 + perLevel × (기대 − 레벨)) (옛 perLevel 0 = 끔).
//     기대 레벨 = parBase + parPerRank × (등급 + 등급 안 명성 진행도) (F 2 · E 4 · … · S 14), S 이후 postSDays 일마다 +1, parMax 까지.
//     src: 경험치 출처별 적용 (사건 경험치는 받지 않는다). 설계안 0.25·최대 2 로는 세계 2 에서 초기 멤버의 L10 이 A 등급이라 0.75·3 (docs/agents/STATUS.md 12-02)
// 도구는 스크립트 앞머리에 var LEVEL_KNOBS = { catchUp: { perLevel: 0 } } 처럼 두어 덮어쓴다 (js/stats.js STAT_KNOBS 와 같은 방식). 봇: SIM_LEVEL_KNOBS (tools/sim/bot.js)
// 아래 윗단 값이 「옛 표」(지금 규칙 — 옛 저장과 PACE_RULES 를 끈 새 게임). pace 는 후반 성장 개편(docs/plans/2026-12-04_late_growth_top_tier.md §3.2)의
// 「새 표」 덮어쓰기: s.paceRule 이 붙은 판(Game.pace())만 옛 표 위에 pace 를 덮은 표(LEVEL_PACE)를 읽는다 (Game.lvT()). 새 키의 옛 값은 「없음」과 같다:
//   missionXp.late: 늦은 별 경험치 + k × max(0, 별 − from)² (옛 k 0)
//   curve: L > from 이면 다음 레벨 경험치 = e(from) + slope × (L − from) (옛 null = 모든 레벨 60L + 6L²)
//   bank: 상한에 닿아 넘친 경험치를 이 레벨치(× 그 레벨 경험치)까지 m.xpBank 에 저장, 승급하면 바로 반영 (옛 0 = 버림)
//   caps: { unit: [기본, 상급, 최상급], captain, hero: [장 0..3] } 레벨 상한 (옛 null = UNIT_TIERS·CAPTAIN_CAP·HERO_CAPS). 읽는 곳은 Game.levelCap·tierCap·heroCaps.
//         승급·최상급 레벨(PROMOTE_LEVEL·MASTER_LEVEL = UNIT_TIERS[1·2].at, 10·20)은 따로라 unit[0]·unit[1] 은 그 값과 같게 둔다 (사실상 unit[2] 만 조정값)
//   leadCap: 대장 지휘 배율의 레벨 상한 min(L, leadCap) (옛 null = CAPTAIN_CAP 을 따라감. 새 표는 40 고정 — 대장 상한 60 이 배율을 몰래 키우지 않게)
//   catchUp.parTable: 등급별 기대 레벨 (등급 안은 명성 진행도로 보간, 옛 null = parBase + parPerRank × 등급). catchUp.captain: 대장도 기대 − 이 값까지 지도 (옛 null = 대장 없음)
//   wage: L > from 이면 주급 = w(from) + unit/captain × (L − from) (옛 null = 모든 레벨 제곱식)
//   lateCaps: { vet, elite, ext } = { min, gap } → 상한 max(min, 기대 레벨 − gap) (옛 gap null = min 고정: 숙련병 10 · 정예 26 · 외부 용병단 22)
// 옛 표를 새 판에서 그대로 쓰려면 LEVEL_KNOBS = { pace: { curve: null, missionXp: { late: { k: 0 } }, bank: 0, caps: null, ... } } 처럼 덮는다.
const LEVEL_TUNING = {
  missionXp: { base: 30, perStar: 20, late: { from: 4, k: 0 } },
  trainXp: 7,
  catchUp: { perLevel: 0.75, max: 3, parBase: 2, parPerRank: 2, postSDays: 20, parMax: 20, src: { mission: 1, training: 1, event: 0 }, parTable: null, captain: null },
  curve: null,
  bank: 0,
  caps: null,
  leadCap: null,
  wage: null,
  lateCaps: { vet: { min: 10, gap: null }, elite: { min: 26, gap: null }, ext: { min: 22, gap: null } },
  // 중후반 등급 정체 풀기 (paceRule >= 6 판만 — Game.curvePace(). 주인 12-05 시험판 「C~B·B~A 정체, A 를 건너뛰고 S」 → 「그냥 레벨이 그만큼 빨리 올라야」):
  //   expMul: [[레벨, 배율], ...] 다음 레벨 경험치에 곱한다 (그 레벨 이상에서 마지막으로 맞는 줄). 심사·기대 레벨·저장은 그대로
  rankCurve: { off: false, expMul: [[10, 0.5], [20, 0.4], [35, 1.4]] },
  // paceRule >= 8 판 (주인 12-05 두 번째 시험: 「여전히 레벨링이 느려 · 명성 수급 반토막 · B 에서 S 직행은 안 됨」, 명성 절반은 지시로 확인) — rankCurve 위에 덮는다 (Game.rankCurve()):
  //   expMul 더 빠르게, repMul: 의뢰·대장 합류·이야기 보상·무작위 사건의 명성 × 이 값 (최종 결전 600·잃는 명성은 그대로),
  //   dwell: 심사가 있는 등급(B·A·S)은 실제 등급이 바로 아래 등급에 오른 뒤 이만큼 날이 지나야 심사를 본다 (Game.rankMark)
  //   L35+ ×5.0 = 구원 약 300일 (주인 §9.1). 봇 전투 16판 500일 SIM_MASTER_WEEKS=1 중앙 287.5일 (×4.0 261 · ×5.5 291 · ×1.0 197.5), docs/plans/2026-12-05_rank_stall.md §6
  rankCurve8: { expMul: [[1, 0.8], [10, 0.35], [20, 0.3], [35, 5.5]], repMul: 0.5, dwell: 20 },   // L35+ ×5.5: GPT D26 48판 구원 중앙 285.5일(48/48), ×5.0 은 275
  pace: {
    missionXp: { late: { from: 4, k: 40 } },
    catchUp: { parTable: [2, 4, 6, 8, 11, 20, 36], postSDays: 3, parMax: 60, captain: 2 },
    curve: { from: 20, slope: 0 },
    bank: 1,
    caps: { unit: [10, 20, 60], captain: 60, hero: [15, 25, 40, 60] },
    leadCap: 40,
    wage: { from: 20, unit: 4, captain: 8 },
    lateCaps: { vet: { min: 10, gap: 10 }, elite: { min: 26, gap: 2 }, ext: { min: 22, gap: 8 } },
  },
};
const mergeLv = (dst, src) => Object.keys(src).forEach((k) => {
  if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k]) && dst[k] && typeof dst[k] === 'object' && !Array.isArray(dst[k])) mergeLv(dst[k], src[k]);
  else dst[k] = src[k] && typeof src[k] === 'object' ? JSON.parse(JSON.stringify(src[k])) : src[k];
});
if (typeof LEVEL_KNOBS !== 'undefined' && LEVEL_KNOBS) mergeLv(LEVEL_TUNING, LEVEL_KNOBS);
// 새 표 = 옛 표(pace 뺀 깊은 사본) 위에 pace 를 덮은 것. 판 중간에 바뀌지 않는다
const LEVEL_PACE = (() => {
  const t = JSON.parse(JSON.stringify({ ...LEVEL_TUNING, pace: undefined }));   // pace 는 사본에서 빠진다
  if (LEVEL_TUNING.pace) mergeLv(t, LEVEL_TUNING.pace);
  return t;
})();
// 후반 성장 개편은 새 게임에 기본으로 s.paceRule = 8 이 붙고,
// 그 판만 LEVEL_PACE 를 읽는다 (Game.pace() — 1 은 P1 때 만든 판: 성장 쪽만, 2 는 등급·봉인 쪽 RANK_PACE 도 — Game.rankPace(), 3 은 시설 쪽 FACILITY_PACE 도 — Game.facPace()).
// 옛 저장·끈 상태로 시작한 판은 지금 규칙 그대로. 도구: var PACE_KNOBS = { on: false } (봇: SIM_PACE_KNOBS)
// rule: 켰을 때 새 판에 붙일 번호. 4 = 영웅 개편(HERO_PACE, Game.heroPace()) + 최종 결전 4부대·사천왕(Game.kingsFinal()) — 12-05 주인 승인,
//   docs/plans/2026-12-05_hero_rework.md · 2026-12-05_final_battle_four_kings.md. PACE_KNOBS = { on: true, rule: 3 } 이면 그 전 판(켬 md5 58813524) 재현
const PACE_RULES = { on: true, rule: 8 };   // 6 = + 중후반 레벨 속도 (LEVEL_TUNING.rankCurve, 12-05), 8 = + rankCurve8 (레벨 더 빠르게·명성 ×0.5·등급 체류, 12-05 주인 두 번째 시험). 7 은 비워 둠(개성화는 unitRule). rule 5·6 으로 그 판 재현
if (typeof PACE_KNOBS !== 'undefined' && PACE_KNOBS && PACE_KNOBS.on != null) PACE_RULES.on = !!PACE_KNOBS.on;
if (typeof PACE_KNOBS !== 'undefined' && PACE_KNOBS && PACE_KNOBS.rule != null) PACE_RULES.rule = PACE_KNOBS.rule;
const PROMOTE_LEVEL = UNIT_TIERS[1].at;
const PROMOTE_COST = UNIT_TIERS[1].cost;
const MASTER_LEVEL = UNIT_TIERS[2].at;
const MASTER_COST = UNIT_TIERS[2].cost;

// 상급 직업: 기본 직업마다 두 갈래. bonus: 승급 즉시 능력치, growth: 레벨업 성장 추가
const PROMOTIONS = {
  warrior: [
    { key: 'paladin', name: '성기사', skill: '심판의 방패', b: SK.melee('심판의 방패', 1, 1.0, { drain: 0.25 }),
      bonus: { maxHp: 20, str: 2, int: 3 }, growth: { hp: 2, int: 0.6 }, outfit: '#c9ced6', accent: '#d9a441',
      fx: { party: { injury: 0.7, death: 0.5 } } },
    { key: 'swordmaster', name: '검성', skill: '일섬', b: SK.melee('일섬', 1.3, 0.9, { dash: true }),
      bonus: { str: 6, dex: 3 }, growth: { str: 0.8, dex: 0.5 }, outfit: '#5a2430', accent: '#e8e4d8',
      fx: { self: { types: { hunt: 0.3, defense: 0.3 } } } },
  ],
  archer: [
    { key: 'ranger', name: '레인저', skill: '속사', b: SK.shot('속사', 'arrow', 0.75, 95, 0.7),
      bonus: { dex: 4, maxHp: 8 }, growth: { dex: 0.5, hp: 1 }, outfit: '#2f5a2a', accent: '#d9a441',
      fx: { self: { types: { explore: 0.25, escort: 0.25 } }, party: { days: -1 } } },
    { key: 'sniper', name: '저격수', skill: '급소 사격', b: SK.shot('급소 사격', 'arrow', 1.6, 130, 1.8, { exec: 0.5 }),
      bonus: { dex: 7 }, growth: { dex: 0.8 }, outfit: '#4a4a5a', accent: '#d6455d',
      fx: { party: { great: 2 } } },
  ],
  mage: [
    { key: 'elementalist', name: '원소술사', skill: '원소 폭풍', b: SK.shot('원소 폭풍', 'fire', 1.25, 85, 2.0, { aoe: 18 }),
      bonus: { int: 7 }, growth: { int: 0.8 }, outfit: '#9c3b2e', accent: '#f39c12',
      fx: { self: { types: { hunt: 0.3, magic: 0.3 } } } },
    { key: 'warder', name: '결계술사', skill: '속박탄', b: SK.shot('속박탄', 'bolt', 0.9, 80, 1.6, { stun: 0.4 }),
      bonus: { int: 4, maxHp: 10 }, growth: { int: 0.4, hp: 1.5 }, outfit: '#2e6b7a', accent: '#7fd6e8',
      fx: { party: { noDisaster: true, injury: 0.8 } } },
  ],
  cleric: [
    { key: 'highpriest', name: '대사제', skill: '부활의 기도', b: SK.heal('부활의 기도', 1.3, 70, 1.8, { aoe: 14 }),
      bonus: { int: 5, maxHp: 8 }, growth: { int: 0.6, hp: 1 }, outfit: '#f2ecd8', accent: '#7fd6e8',
      fx: { party: { death: 0, healHalf: true } } },
    { key: 'battlepriest', name: '전투사제', skill: '신성 강타', b: SK.melee('신성 강타', 1.15, 1.0, { drain: 0.2 }),
      bonus: { str: 5, maxHp: 10 }, growth: { str: 0.9, hp: 1 }, outfit: '#a88a4a', accent: '#f2ecd8',
      fx: { self: { all: 0.2 }, party: { injury: 0.8 } } },
  ],
  rogue: [
    { key: 'assassin', name: '암살자', skill: '암살', b: SK.melee('암살', 1.1, 0.8, { exec: 0.8, dash: true }),
      bonus: { dex: 5, str: 3 }, growth: { dex: 0.6, str: 0.4 }, outfit: '#1f1a28', accent: '#d6455d',
      fx: { self: { types: { hunt: 0.3 } }, party: { greatGold: 0.3 } } },
    { key: 'thief', name: '대도', skill: '날치기', b: SK.shot('날치기', 'dagger', 0.9, 45, 0.7),
      bonus: { dex: 4, int: 3 }, growth: { dex: 0.5, int: 0.4 }, outfit: '#5a4a2a', accent: '#f2c94c',
      fx: { party: { gold: 0.25, loot: 0.25 } } },
  ],
};
const ADV_CLASSES = {};
Object.entries(PROMOTIONS).forEach(([cls, list]) => list.forEach((p) => { ADV_CLASSES[p.key] = { ...p, base: cls }; }));

// 최상급 직업: 상급 직업마다 다시 두 갈래 (Lv.20)
const MASTERS = {
  paladin: [
    { key: 'guardian', name: '수호기사', skill: '불굴의 성벽', b: SK.melee('불굴의 성벽', 1, 1.0, { selfBuff: { def: 0.3, dur: 1.5 } }),
      bonus: { maxHp: 30, str: 4, int: 3 }, growth: { hp: 2.5, str: 0.4 }, outfit: '#e8eef2', accent: '#f2c94c',
      fx: { party: { injury: 0.6, death: 0.4 }, self: { types: { defense: 0.3, escort: 0.3, warDefense: 0.3 } } } },
    { key: 'crusader', name: '성전사', skill: '성전의 철퇴', b: SK.melee('성전의 철퇴', 1.2, 1.0, { aoe: 10 }),
      bonus: { str: 7, maxHp: 20 }, growth: { str: 0.8, hp: 1.5 }, outfit: '#d9d0b0', accent: '#9c3b2e',
      fx: { self: { types: { raid: 0.3, siege: 0.3, battle: 0.3 } }, party: { injury: 0.8 } } },
  ],
  swordmaster: [
    { key: 'swordsaint', name: '검신', skill: '천검', b: SK.melee('천검', 1.5, 0.9, { hits: 2 }),
      bonus: { str: 9, dex: 5 }, growth: { str: 1.0, dex: 0.5 }, outfit: '#2a0e18', accent: '#f2c94c',
      fx: { self: { all: 0.35 } } },
    { key: 'berserker', name: '광전사', skill: '피의 난무', b: SK.melee('피의 난무', 1.4, 0.8, { drain: 0.3 }),
      bonus: { str: 10, maxHp: 10 }, growth: { str: 1.1, hp: 1 }, outfit: '#5a1010', accent: '#d6455d',
      fx: { self: { all: 0.25, types: { hunt: 0.15 } } } },
  ],
  ranger: [
    { key: 'pathfinder', name: '대륙 순찰자', skill: '질풍 사격', b: SK.shot('질풍 사격', 'arrow', 0.8, 100, 0.6),
      bonus: { dex: 6, maxHp: 14 }, growth: { dex: 0.7, hp: 1.5 }, outfit: '#1f4a2a', accent: '#e8e4d8',
      fx: { self: { types: { explore: 0.35, escort: 0.35, rescue: 0.35 } }, party: { days: -1 } } },
    { key: 'beastcaller', name: '야수 사냥꾼', skill: '사냥개 풀기', b: SK.shot('사냥개 풀기', 'arrow', 0.85, 95, 0.9, { hits: 2 }),
      bonus: { dex: 7, str: 3 }, growth: { dex: 0.7, str: 0.3 }, outfit: '#4a3a1a', accent: '#a7d26a',
      fx: { self: { types: { hunt: 0.3, explore: 0.2 } } } },
  ],
  sniper: [
    { key: 'skyarcher', name: '천궁', skill: '천리안', b: SK.shot('천리안', 'arrow', 1.9, 140, 1.8, { exec: 0.6 }),
      bonus: { dex: 10 }, growth: { dex: 1.0 }, outfit: '#2a2a3a', accent: '#f2c94c',
      fx: { party: { great: 2, success: 0.05 } } },
    { key: 'arbalest', name: '노궁 대장', skill: '관통 노궁', b: SK.shot('관통 노궁', 'bolt', 1.6, 120, 2.0, { aoe: 8 }),
      bonus: { dex: 7, str: 5 }, growth: { dex: 0.7, str: 0.5 }, outfit: '#3a3a3a', accent: '#c58f1e',
      fx: { self: { types: { siege: 0.35, battle: 0.2 } } } },
  ],
  elementalist: [
    { key: 'archmage', name: '대마도사', skill: '메테오', b: SK.shot('메테오', 'fire', 1.6, 90, 2.2, { aoe: 22, fall: 0.45 }),
      bonus: { int: 10, maxHp: 6 }, growth: { int: 1.0 }, outfit: '#5a1414', accent: '#f2c94c',
      fx: { self: { types: { hunt: 0.4, magic: 0.4, siege: 0.4, battle: 0.4 } } } },
    { key: 'stormmage', name: '뇌우술사', skill: '연쇄 번개', b: SK.shot('연쇄 번개', 'bolt', 1.0, 90, 1.6, { hits: 3, stun: 0.3 }),
      bonus: { int: 9, dex: 3 }, growth: { int: 0.9, dex: 0.3 }, outfit: '#2a3a6a', accent: '#7fd6e8',
      fx: { self: { types: { raid: 0.3, battle: 0.3, magic: 0.2 } } } },
  ],
  warder: [
    { key: 'sealmaster', name: '봉인술사', skill: '절대 결계', b: SK.shot('절대 결계', 'bolt', 0.8, 85, 1.6, { stun: 0.8 }),
      bonus: { int: 6, maxHp: 16 }, growth: { int: 0.6, hp: 2 }, outfit: '#14404a', accent: '#a7e8f4',
      fx: { party: { noDisaster: true, injury: 0.65, death: 0.6 } } },
    { key: 'chronomancer', name: '시간술사', skill: '시간 정지', b: SK.shot('시간 정지', 'bolt', 0.6, 90, 2.4, { stun: 1.4 }),
      bonus: { int: 8, maxHp: 8 }, growth: { int: 0.8, hp: 1 }, outfit: '#4a3a6a', accent: '#f2d24b',
      fx: { party: { days: -1, success: 0.05, noDisaster: true } } },
  ],
  highpriest: [
    { key: 'saint', name: '성자', skill: '기적', b: SK.heal('기적', 1.5, 75, 1.8, { aoe: 18 }),
      bonus: { int: 7, maxHp: 14 }, growth: { int: 0.8, hp: 1.5 }, outfit: '#ffffff', accent: '#f2c94c',
      fx: { party: { death: 0, healHalf: true, injury: 0.75 } } },
    { key: 'oracle', name: '신탁자', skill: '예언의 빛', b: SK.heal('예언의 빛', 1.0, 80, 1.6, { aoe: 12, buff: { atk: 0.2, dur: 3 } }),
      bonus: { int: 8, dex: 3 }, growth: { int: 0.8, dex: 0.2 }, outfit: '#e8e0f8', accent: '#9b6ad6',
      fx: { party: { success: 0.08, great: 1.3, death: 0.5 } } },
  ],
  battlepriest: [
    { key: 'inquisitor', name: '심판관', skill: '심판의 철퇴', b: SK.melee('심판의 철퇴', 1.3, 1.0, { drain: 0.2, stun: 0.3 }),
      bonus: { str: 7, maxHp: 16 }, growth: { str: 1.0, hp: 1.5 }, outfit: '#6a4a1a', accent: '#ffffff',
      fx: { self: { all: 0.3, types: { counterspy: 0.3 } } } },
    { key: 'templar', name: '성당 기사', skill: '빛의 방패', b: SK.melee('빛의 방패', 1.1, 1.0, { selfBuff: { def: 0.35, dur: 1.5 } }),
      bonus: { str: 5, maxHp: 24 }, growth: { str: 0.6, hp: 2.2 }, outfit: '#d0d8e0', accent: '#3d5a9c',
      fx: { self: { types: { defense: 0.25, warDefense: 0.25 } }, party: { death: 0.5 } } },
  ],
  assassin: [
    { key: 'nightblade', name: '무영', skill: '그림자 처형', b: SK.melee('그림자 처형', 1.3, 0.8, { exec: 1.0, dash: true }),
      bonus: { dex: 8, str: 5 }, growth: { dex: 0.8, str: 0.5 }, outfit: '#0e0a14', accent: '#8f2d4a',
      fx: { self: { types: { hunt: 0.4, raid: 0.4, sabotage: 0.4 } } } },
    { key: 'poisoner', name: '독술사', skill: '맹독 단검', b: SK.shot('맹독 단검', 'dagger', 1.0, 60, 0.9, { exec: 0.5 }),
      bonus: { dex: 7, int: 5 }, growth: { dex: 0.6, int: 0.5 }, outfit: '#1a3a1a', accent: '#7ed37e',
      fx: { self: { types: { hunt: 0.25, sabotage: 0.3 } }, party: { greatGold: 0.2 } } },
  ],
  thief: [
    { key: 'phantom', name: '괴도', skill: '황금 손', b: SK.shot('황금 손', 'dagger', 1.0, 50, 0.7),
      bonus: { dex: 6, int: 5 }, growth: { dex: 0.6, int: 0.5 }, outfit: '#3a2a4a', accent: '#f2c94c',
      fx: { party: { gold: 0.35, loot: 0.4 } } },
    { key: 'smuggler', name: '밀수왕', skill: '연막탄', b: SK.shot('연막탄', 'dagger', 0.5, 60, 1.6, { aoe: 14, stun: 0.6 }),
      bonus: { dex: 6, maxHp: 12 }, growth: { dex: 0.6, hp: 1 }, outfit: '#4a3a2a', accent: '#c9c2b8',
      fx: { party: { gold: 0.2, days: -1 } } },
  ],
};
const MASTER_CLASSES = {};
Object.entries(MASTERS).forEach(([adv, list]) => list.forEach((m) => { MASTER_CLASSES[m.key] = { ...m, from: adv, base: ADV_CLASSES[adv].base }; }));

// ───────── 용병대장: 고유 직업 ─────────
// 대장마다 하나뿐인 고유 직업. 높은 성장률, 레벨 상한 40.
// acts: [기본기, 특기] 액티브 2개, lead: 지휘(패시브) — 자기 용병단 전체에 걸린다.
// lead: power(용병단 전투력 +), types(의뢰 유형별 +), cls(기본 직업별 대원 +), party(파티 효과), vsCalamity(재앙 상대 +)
const CAPTAIN_CAP = 40;
const CAPTAIN_AWAKEN = 20; // 이 레벨부터 지휘 효과 1.5배

// 싸움 방식별 기본 능력치·성장률 (대장 수준)
const CAPTAIN_STYLE = {
  warrior: { base: { str: 12, dex: 6, int: 3, hp: 50 }, growth: { str: 3.4, dex: 1.4, int: 0.6, hp: 10.5 } },
  archer:  { base: { str: 7, dex: 12, int: 5, hp: 36 }, growth: { str: 1.8, dex: 3.5, int: 1.1, hp: 7.5 } },
  mage:    { base: { str: 4, dex: 6, int: 13, hp: 32 }, growth: { str: 0.9, dex: 1.3, int: 3.8, hp: 6.5 } },
  cleric:  { base: { str: 6, dex: 5, int: 11, hp: 44 }, growth: { str: 1.6, dex: 1.1, int: 3.0, hp: 9.5 } },
  rogue:   { base: { str: 7, dex: 12, int: 6, hp: 32 }, growth: { str: 1.7, dex: 3.6, int: 1.4, hp: 6.5 } },
};
// 기본기(acts[0])는 5인 용병대 설계 P1 (docs/plans/2026-12-02_company5_captain_lieutenant.md §5.1, 주인 「추천대로」 12-02)에 따라
// 같은 레벨·같은 역할 최상급 대원의 가장 센 기본기(공격력까지 곱한 e) 이상으로 맞췄다. 이미 넘던 7명(해결사·그림자 두목·마검사·해방 검투사·
// 대현자·빛의 사도·밤의 여왕)은 그대로. 특기(acts[1])는 바꾸지 않았다 (D5 기본 키트 시범 — 야전 의무관·순례 기사·음유 검객 — 과 D6 시범 — 전쟁군주·해방 검투사, 궁극기 수치 포함 — 은 기본기·특기·lead.p 를 함께 바꿨다, 12-03; D8 하한 시범 — 전쟁군주·퇴역 제독·서리 영주·마귀 사냥꾼·마검사·대심문관 — 은 기본기, 퇴역 제독은 특기·lead.p·궁극기까지, 12-03). 전투 패시브 lead.p 는 P2 (아래 CAPTAIN_P), 궁극기 ult 는 P3 (아래 CAPTAIN_ULT).
// cap(style, 외형, 지휘, 액티브, 보정): tilt는 능력치 쏠림 (기본치 +2, 성장 +0.4)
function cap(name, style, desc, look, lead, acts, tilt = {}) {
  const st = CAPTAIN_STYLE[style];
  const base = { ...st.base }, growth = { ...st.growth };
  Object.entries(tilt).forEach(([k, v]) => { base[k] += v * 2; growth[k] += v * 0.4; });
  return { name, style, desc, base, growth, ...look, lead, acts };
}
const L = (outfit, accent, headgear, weapon) => ({ outfit, accent, headgear, weapon });

const CAPTAIN_CLASSES = {
  // ── 창설 후보 (9) ──
  blademaster: cap('검귀', 'warrior', '전장을 베어 가르는 검의 귀신. 앞장서서 대원들의 투지를 끌어올린다.', L('#3a1018', '#e8e4d8', 'band', 'sword'),
    { name: '선봉의 검', power: 0.06, cls: { warrior: 0.12 } },
    [SK.melee('참격', 1.3, 0.88), SK.melee('회전베기', 1.4, 7, { aoe: 18 })], { str: 1, dex: 0.5 }),
  ironwall: cap('철벽 수호자', 'warrior', '한 번도 진형을 무너뜨린 적 없는 방패. 대원들을 살려서 돌아온다.', L('#4a5a6a', '#d9a441', 'helmet', 'mace'),
    { name: '방진', power: 0.03, types: { defense: 0.12, escort: 0.12, warDefense: 0.12 }, party: { injury: 0.65, death: 0.5 } },
    [SK.melee('방패 밀치기', 1.35, 1.0, { stun: 0.3 }), SK.rally('철벽 방진', { def: 0.4, dur: 6 }, 45, 12)], { hp: 1.5 }),
  tactician: cap('전술가', 'mage', '판을 읽는 눈을 가진 지휘관. 개인의 무용보다 용병단 전체를 움직인다.', L('#3a3a4a', '#f2c94c', 'hat', 'staff'),
    { name: '전술 지휘', power: 0.1, party: { success: 0.05, great: 1.4 } },
    [SK.shot('지휘 사격', 'bolt', 1.35, 90, 0.9), SK.rally('전술 지시', { atk: 0.25, def: 0.2, dur: 7 }, 60, 12)]),
  lancer: cap('창기병', 'warrior', '말과 영지를 잃고도 기사의 돌격만은 잊지 않은 사내.', L('#3d5a9c', '#e8e4d8', 'helmet', 'sword'),
    { name: '돌파', power: 0.03, types: { battle: 0.15, raid: 0.1 }, cls: { warrior: 0.08 } },
    [SK.melee('창 찌르기', 1.55, 1.0, { range: 16 }), SK.melee('랜스 차지', 1.8, 9, { dash: true, stun: 0.5 })], { str: 0.5, hp: 0.5 }),
  huntress: cap('덫사냥꾼', 'archer', '숲을 손바닥처럼 아는 사냥꾼. 덫과 화살로 짐승을 몰아넣는다.', L('#4a5a2a', '#c58f1e', 'band', 'bow'),
    { name: '사냥터의 지혜', power: 0.02, types: { hunt: 0.15, explore: 0.15 }, party: { success: 0.03 } },
    [SK.shot('사냥 화살', 'arrow', 1.25, 95, 0.85), SK.shot('올가미 덫', 'bolt', 0.6, 80, 8, { aoe: 16, stun: 1.0 })]),
  hedgemage: cap('떠돌이 마법사', 'mage', '마탑 문턱도 못 넘었지만 실전으로 마법을 익힌 시골 마법사.', L('#5a4a7a', '#e8c86a', 'hat', 'staff'),
    { name: '실전 마법', power: 0.03, types: { magic: 0.15 }, cls: { mage: 0.12 } },
    [SK.shot('불씨', 'fire', 1.2, 85, 1.1, { aoe: 12 }), SK.shot('번개 폭풍', 'bolt', 1.1, 90, 9, { hits: 3, stun: 0.4 })]),
  fieldmedic: cap('야전 의무관', 'cleric', '수많은 전장에서 부상병을 끌어낸 종군 의무관.', L('#e8e4d8', '#9c3b2e', 'none', 'mace'),
    { name: '야전 의술', power: 0.03, party: { injury: 0.6, death: 0.5 } },
    // D5 기본 키트 시범 A (2026-12-03, GPT-QA D5 「다음 제한 시범 후보」): was 응급 처치 ×1.4 · 야전 병원 ×0.9 재사용 11초
    // D9 받음 (2026-12-03, GPT-QA D9-captain-floor-and-outliers): was 응급 처치 ×1.6 · 야전 병원 ×1.12
    [SK.heal('응급 처치', 1.7, 70, 1.05), SK.heal('야전 병원', 1.3, 60, 9, { aoe: 40 })], { hp: 0.5 }),
  fixer: cap('해결사', 'rogue', '돈만 주면 무슨 일이든 처리하는 뒷골목의 해결사.', L('#2a2a2a', '#c9c2b8', 'hood', 'dagger'),
    { name: '뒷거래', power: 0.02, types: { sabotage: 0.2, rescue: 0.2 }, cls: { rogue: 0.08 }, party: { gold: 0.15 } },
    // D10 측정점 적용 (2026-12-03, 총괄 결정 — GPT 권고는 「조정」, 띠 0.95 밑·바닥 0.90 위 0.917): was 짧은 칼 ×1.05·빈사 0.3 · 뒤치기 ×2.0·8초
    [SK.melee('짧은 칼', 1.9, 0.7, { exec: 0.4 }), SK.melee('뒤치기', 2.4, 7, { dash: true, exec: 0.6 })]),
  veteran: cap('노병', 'warrior', '서른 번의 전쟁을 살아 돌아온 백발의 병사. 젊은 대원들이 그를 따른다.', L('#5a5a4a', '#c9c2b8', 'helmet', 'sword'),
    { name: '노병의 관록', power: 0.07, types: { defense: 0.1, warDefense: 0.1 } },
    [SK.melee('노련한 일격', 1.65, 1.0), SK.rally('노병의 호통', { atk: 0.2, def: 0.2, dur: 6 }, 50, 12)], { hp: 1 }),

  // ── 초반 영입 과제 대상 (6) ──
  windhunter: cap('바람 사냥꾼', 'archer', '바람을 읽고 사냥감을 쫓는 명사수. 궁수들을 이끄는 데 능하다.', L('#2a4a3a', '#a7d26a', 'band', 'bow'),
    { name: '사냥 신호', power: 0.03, cls: { archer: 0.15 }, party: { success: 0.04, days: -1 } },
    [SK.shot('바람 화살', 'arrow', 1.7, 100, 0.7), SK.shot('질풍 연사', 'arrow', 1.3, 100, 7, { hits: 5 })], { dex: 0.5 }),
  shadowlord: cap('그림자 두목', 'rogue', '뒷골목을 주름잡던 두목. 돈 냄새를 맡고, 어둠 속 일을 처리한다.', L('#1a1420', '#d9a441', 'hood', 'dagger'),
    { name: '밤의 계약', power: 0.03, cls: { rogue: 0.12 }, types: { sabotage: 0.2, rescue: 0.2, counterspy: 0.2 }, party: { gold: 0.18 } },
    // D10 측정점 적용 (2026-12-03, 총괄 결정 — GPT 권고는 「조정」, 띠 0.95 밑·바닥 0.90 위 0.926): was 뒷골목 칼질 ×1.05 · 독 묻은 투척 ×1.2·7초
    [SK.melee('뒷골목 칼질', 1.3, 0.7, { exec: 0.4 }), SK.shot('독 묻은 투척', 'dagger', 1.4, 60, 6.5, { hits: 3 })]),
  bard: cap('음유 검객', 'rogue', '노래와 검을 함께 다루는 떠돌이 검객. 그의 노래가 들리면 대원들이 힘을 낸다.', L('#7a2a5a', '#f2c94c', 'hat', 'dagger'),
    { name: '행군가', power: 0.03, party: { success: 0.05, gold: 0.1, noMoraleLoss: true } },
    // D5 기본 키트 시범 B (2026-12-03, GPT-QA D5 「다음 제한 시범 후보」): was 춤추는 검 ×1.1 재사용 0.72초 · 전투의 노래 공격 +30% 재사용 12초
    // D10 받음 (2026-12-03, GPT-QA D10-captain-retune-check): was 춤추는 검 ×1.4 · 전투의 노래 공격 +42%
    [SK.melee('춤추는 검', 1.6, 0.69), SK.rally('전투의 노래', { atk: 0.57, dur: 7 }, 60, 9)]),
  beastmaster: cap('야수 조련사', 'archer', '늑대 무리를 거느린 조련사. 사냥에서는 누구보다 빠르다.', L('#5a4a3a', '#d9a441', 'band', 'bow'),
    { name: '무리의 우두머리', power: 0.02, types: { hunt: 0.2 }, cls: { archer: 0.06, warrior: 0.06 } },
    [SK.shot('조련사의 활', 'arrow', 1.25, 90, 0.85), SK.melee('늑대 떼 돌격', 1.3, 9, { hits: 3, dash: true })], { str: 0.5 }),
  runesmith: cap('룬 대장장이', 'warrior', '망치로 룬을 새기는 대장장이 전사. 그가 손본 장비는 부서지지 않는다.', L('#6a4a2a', '#7fd6e8', 'helmet', 'mace'),
    { name: '룬 각인', power: 0.06, cls: { warrior: 0.08 }, party: { injury: 0.85 } },
    [SK.melee('룬 망치', 1.35, 1.0, { stun: 0.25 }), SK.rally('룬의 가호', { def: 0.3, atk: 0.15, dur: 8 }, 50, 13)], { hp: 1 }),
  pilgrim: cap('순례 기사', 'cleric', '맨발로 대륙을 걷는 순례 기사. 길 위의 사람들을 지키는 것이 그녀의 맹세다.', L('#c8b89a', '#3d5a9c', 'none', 'mace'),
    { name: '순례의 맹세', power: 0.03, types: { escort: 0.15 }, party: { death: 0.5 } },
    // D5 기본 키트 시범 B (2026-12-03, GPT-QA D5 「다음 제한 시범 후보」): was 순례자의 기도 ×1.4 재사용 1.05초 · 맨발의 심판 ×1.4 범위 12 재사용 8초
    [SK.heal('순례자의 기도', 1.65, 70, 0.95), SK.melee('맨발의 심판', 1.75, 6.5, { aoe: 19 })], { str: 0.5 }),

  // ── 중반 영입 과제 대상 1 (6) ──
  spellblade: cap('마검사', 'mage', '검과 마법을 함께 다루는 이단의 기사. 마법사들의 힘을 한데 모은다.', L('#2a2a6a', '#7fd6e8', 'none', 'sword'),
    { name: '마력 공명', power: 0.04, cls: { mage: 0.15 }, types: { magic: 0.2 } },
    // D8 하한 시범 (2026-12-03, GPT-QA D8-captain-recruit-merit-data): was 마력검 ×1.2
    [SK.melee('마력검', 1.5, 1.0, { aoe: 8 }), SK.shot('비검', 'bolt', 1.6, 80, 8, { hits: 2 })], { str: 1 }),
  saintknight: cap('성광 기사', 'cleric', '빛의 맹세를 지키는 기사. 그녀가 있는 한 아무도 버려지지 않는다.', L('#e8e4d8', '#f2c94c', 'helmet', 'mace'),
    { name: '빛의 가호', power: 0.03, cls: { cleric: 0.1 }, party: { death: 0.3, injury: 0.75 } },
    [SK.heal('빛의 손길', 1.5, 70, 1.05), SK.melee('성광 일격', 1.8, 8, { aoe: 14, stun: 0.4 })], { str: 0.5, hp: 0.5 }),  // 주인 2단 상향 12-05: 손길 1.45→1.5·일격 1.6→1.8, 팀 지수 L20 켬 1.13→1.18 (d18-team-kit balanced 20 160 ÷ 0.9976)
  hexer: cap('저주술사', 'mage', '저주를 사고파는 상인 마녀. 그녀의 저주는 계약서보다 확실하다.', L('#3a1a3a', '#7ed37e', 'hat', 'staff'),
    { name: '저주 거래', power: 0.03, types: { sabotage: 0.2, counterspy: 0.2 }, cls: { mage: 0.1 } },
    [SK.shot('저주탄', 'curse', 2.0, 85, 0.82, { exec: 0.3 }), SK.shot('역병 저주', 'curse', 1.2, 90, 9, { aoe: 22, stun: 0.5 })]),  // 주인 2단 상향 12-05: 저주탄 1.3→2.0·역병 0.9→1.2, 0.94→1.14 (d18-team-kit balanced 20 160 ÷ 0.9976)
  liberator: cap('해방 검투사', 'warrior', '황야 노예 시장의 쇠사슬을 끊고 나온 검투사. 갇힌 자들을 그냥 두지 않는다.', L('#7a4a2a', '#c9c2b8', 'none', 'sword'),
    { name: '쇠사슬을 끊은 자', power: 0.07, types: { rescue: 0.2 }, cls: { warrior: 0.06 } },
    // D6 기본 키트 시범 (2026-12-03, GPT-QA D6-company5-outliers): was 사슬 휘두르기 ×1.05 · 족쇄 부수기 ×1.7 재사용 8초
    // D9 시범 (2026-12-03, GPT-QA D9 측정점 0.917 — 바닥 위, 2단 띠 0.95 아래): was 사슬 휘두르기 ×1.18 · 족쇄 부수기 ×1.92
    // D10 받음 (2026-12-03): was 사슬 휘두르기 ×1.75
    [SK.melee('사슬 휘두르기', 2.8, 0.95, { aoe: 8 }), SK.melee('족쇄 부수기', 2.6, 7.5, { stun: 0.8 })], { str: 1 }),  // 주인 2단 상향 12-05: 사슬 2.0→2.8·족쇄 2.2→2.6, 0.98→1.13 (d18-team-kit balanced 20 160 ÷ 0.9976)
  admiral: cap('퇴역 제독', 'archer', '자유 도시 함대를 이끌던 노제독. 바다 위의 전술을 땅에서도 쓴다.', L('#1a2a5a', '#f2c94c', 'hat', 'bow'),
    { name: '함대 지휘', power: 0.03, types: { escort: 0.15, battle: 0.1 }, party: { days: -1 } },
    // D8 하한 시범 (2026-12-03, GPT-QA D8-captain-recruit-merit-data, D7 재시험 안 + 기본기 ×1.75): was 석궁 사격 ×1.45 · 함포 지원 ×1.6 재사용 10초
    [SK.shot('석궁 사격', 'bolt', 1.75, 100, 0.95), SK.shot('함포 지원', 'fire', 1.85, 120, 9, { aoe: 22 })], { int: 0.5 }),
  elfwarden: cap('엘프 숲지기', 'archer', '은빛 숲 순찰대를 이끄는 엘프. 숲의 허락 없이는 아무도 지나가지 못한다.', L('#2f6a3a', '#e8e4d8', 'band', 'bow'),
    { name: '숲의 수호대', power: 0.02, cls: { archer: 0.15 }, types: { explore: 0.15 }, party: { success: 0.03 } },
    [SK.shot('은잎 화살', 'arrow', 1.05, 110, 0.7), SK.shot('숲의 분노', 'arrow', 0.9, 110, 8, { hits: 4, stun: 0.3 })], { dex: 0.5 }),

  // ── 중반 영입 과제 대상 2 (6) ──
  warlord: cap('전쟁군주', 'warrior', '수많은 전쟁을 치른 지휘관. 세력 분쟁과 결전에서 진가를 발휘한다.', L('#5a3a1a', '#d6455d', 'helmet', 'sword'),
    { name: '군세 통솔', power: 0.03, types: { raid: 0.15, siege: 0.15, warDefense: 0.15, battle: 0.15 } },
    // D6 기본 키트 시범 (2026-12-03, GPT-QA D6-company5-outliers): was 전쟁 도끼 ×1.25 · 돌격 나팔 공격 +30% 재사용 11초
    // D8 하한 시범 (2026-12-03, GPT-QA D8-captain-recruit-merit-data): was 전쟁 도끼 ×1.36
    // D9 시범 (2026-12-03, 0.943 → 2단 띠 0.95): was 전쟁 도끼 ×1.65
    [SK.melee('전쟁 도끼', 1.72, 1.0, { aoe: 8 }), SK.rally('돌격 나팔', { atk: 0.34, dur: 6 }, 50, 10)], { hp: 0.5 }),
  khan: cap('초원의 칸', 'archer', '말 위에서 태어난 유목 군주. 빠르게 치고 빠지는 전쟁을 안다.', L('#8a5a2a', '#e8c86a', 'band', 'bow'),
    { name: '기마 돌격', power: 0.04, types: { raid: 0.15, battle: 0.15 }, cls: { archer: 0.08, warrior: 0.08 }, party: { days: -1 } },
    [SK.shot('기마 사격', 'arrow', 1.15, 95, 0.75), SK.melee('기마 돌격', 1.5, 8, { dash: true, stun: 0.6 })], { str: 0.5, hp: 0.5 }),
  siegemaster: cap('공성 기술자', 'archer', '성벽을 무너뜨리는 법을 아는 기술자. 쇠뇌와 투석기를 끌고 다닌다.', L('#5a4a3a', '#d9a441', 'helmet', 'bow'),
    { name: '공성 설계', power: 0.03, types: { siege: 0.25, battle: 0.1 } },
    [SK.shot('쇠뇌', 'bolt', 1.55, 110, 1.0), SK.shot('투석 사격', 'fire', 1.8, 130, 10, { aoe: 24 })], { str: 0.5, int: 0.5 }),
  inquisitorlord: cap('대심문관', 'cleric', '교단 심문소를 이끄는 냉혹한 사제. 이단과 첩자를 가려내는 데 실수가 없다.', L('#4a1a1a', '#f2c94c', 'hood', 'mace'),
    { name: '심문', power: 0.05, types: { counterspy: 0.25 }, party: { death: 0.6 } },
    // D8 하한 시범 (2026-12-03, GPT-QA D8-captain-recruit-merit-data): was 정화 치유 ×1.4
    [SK.heal('정화', 1.6, 70, 1.05), SK.shot('화형 선고', 'fire', 1.6, 80, 9, { aoe: 16, stun: 0.5 })], { int: 0.5 }),
  pirateking: cap('해적왕', 'rogue', '붉은 돛 함대의 주인. 약탈할 것이 있는 곳이면 어디든 간다.', L('#7a1a1a', '#1b1420', 'hat', 'dagger'),
    { name: '붉은 돛', power: 0.03, types: { raid: 0.15 }, party: { gold: 0.2 } },
    // D10 측정점 적용 (2026-12-03, 총괄 결정 — GPT 권고는 「조정」, 띠 0.95 밑·바닥 0.90 위 0.933, GPT 는 체력 1.3 점 0.903 권고): was 커틀러스 ×1.1 · 갈고리 사슬 ×1.3·8초
    [SK.melee('커틀러스', 2.25, 0.7), SK.shot('갈고리 사슬', 'dagger', 1.9, 70, 7, { hits: 2, stun: 0.6 })], { str: 0.5 }),  // 주인 2단 상향 12-05: 커틀러스 1.65→2.25·갈고리 1.6→1.9, 1.00→1.16 (d18-team-kit balanced 20 160 ÷ 0.9976)
  frostjarl: cap('서리 영주', 'warrior', '서리 협곡의 영주. 북부의 겨울처럼 무너지지 않는다.', L('#4a6a8a', '#e8eef2', 'helmet', 'sword'),
    { name: '겨울의 방벽', power: 0.06, types: { defense: 0.2, warDefense: 0.2 }, cls: { warrior: 0.06 } },
    // D8 하한 시범 (2026-12-03, GPT-QA D8-captain-recruit-merit-data): was 서리 도끼 ×1.4
    // D9 시범 (2026-12-03, 0.934 → 2단 띠 0.95): was 서리 도끼 ×1.7
    // D10 시범 (2026-12-03, 0.940 → 0.95): was 서리 도끼 ×1.8 — D11 두 묶음 통과로 ×1.9 확정 (팀 0.955)
    [SK.melee('서리 도끼', 1.9, 1.0, { stun: 0.2 }), SK.melee('빙결 강타', 1.5, 9, { aoe: 18, stun: 0.8 })], { hp: 1 }),

  // ── 후반 영입 과제 대상 (6) ──
  dragonslayer: cap('용살자', 'warrior', '고룡의 비늘을 꿰뚫은 전설의 전사. 재앙 앞에서 물러선 적이 없다.', L('#6a1a14', '#f39c12', 'helmet', 'sword'),
    { name: '용의 목을 벤 자', power: 0.08, types: { hunt: 0.15 }, vsCalamity: 0.3 },
    [SK.melee('용살검', 1.65, 1.0, { exec: 0.3 }), SK.melee('용의 목 베기', 2.4, 10, { dash: true, exec: 1.0 })], { str: 1.5 }),
  demonhunter: cap('마귀 사냥꾼', 'cleric', '마계의 문 너머까지 다녀왔다는 퇴마사. 죽음의 냄새를 맡는다.', L('#2a2a3a', '#c9c2b8', 'hood', 'mace'),
    { name: '퇴마의 인장', power: 0.06, types: { counterspy: 0.2 }, vsCalamity: 0.2, party: { death: 0.4 } },
    // D8 하한 시범 (2026-12-03, GPT-QA D8-captain-recruit-merit-data): was 은탄 ×1.6
    [SK.shot('은탄', 'bolt', 3.2, 80, 0.85), SK.heal('퇴마의 빛', 1.4, 70, 10, { aoe: 24, buff: { def: 0.25, dur: 5 } })], { str: 0.5, dex: 0.5 }),  // 주인 3단 상향 12-05: 은탄 1.8→3.2·퇴마의 빛 1.2→1.4·자기 체력 +30%, 0.96→1.34 (d18-team-kit balanced 20 160 ÷ 0.9976)
  archmagus: cap('대현자', 'mage', '세상에 남은 마지막 대현자. 별을 떨어뜨리는 주문을 안다.', L('#1a1a4a', '#f2f2ff', 'hat', 'staff'),
    { name: '대현자의 가르침', power: 0.06, cls: { mage: 0.15 }, types: { magic: 0.2 }, vsCalamity: 0.15 },
    [SK.shot('비전 광선', 'bolt', 1.4, 100, 1.6, { hits: 2 }), SK.shot('별의 낙하', 'fire', 2.4, 110, 11, { aoe: 30, fall: 0.55 })], { int: 1.5 }),
  lightbearer: cap('빛의 사도', 'cleric', '새벽을 가져온다는 예언의 사도. 그녀 곁에서는 죽음도 머뭇거린다.', L('#f2ecd8', '#f39c12', 'none', 'mace'),
    { name: '새벽의 약속', power: 0.04, vsCalamity: 0.15, party: { death: 0.2, injury: 0.6 } },
    [SK.heal('빛의 숨결', 1.4, 80, 1.4, { aoe: 10 }), SK.heal('새벽의 기적', 2.0, 90, 12, { aoe: 50, buff: { def: 0.3, dur: 5 } })], { int: 1, hp: 0.5 }),
  shadowqueen: cap('밤의 여왕', 'rogue', '대륙 모든 그림자 길드의 정점. 그녀가 원하면 왕도 밤에 잠들지 못한다.', L('#1a0a2a', '#d6455d', 'hood', 'dagger'),
    { name: '밤의 지배', power: 0.04, types: { sabotage: 0.2 }, vsCalamity: 0.1, party: { gold: 0.2, great: 1.4 } },
    // D9 받음 (2026-12-03, GPT-QA D9-captain-floor-and-outliers): was 밤의 칼날 ×1.2 · 그림자 난무 ×1.3
    [SK.melee('밤의 칼날', 1.4, 0.65, { exec: 0.5 }), SK.melee('그림자 난무', 1.45, 8, { hits: 4, dash: true })], { dex: 1.5 }),
  titan: cap('거인의 피', 'warrior', '거인족의 피를 이은 전사. 그가 땅을 치면 전열이 통째로 무너진다.', L('#5a3a2a', '#e8c86a', 'none', 'mace'),
    { name: '거인의 위압', power: 0.12, types: { hunt: 0.1 }, vsCalamity: 0.1 },
    [SK.melee('거인의 주먹', 1.35, 1.1, { aoe: 10, stun: 0.3 }), SK.melee('대지 강타', 1.8, 10, { aoe: 26, stun: 1.0 })], { str: 1, hp: 2 }),

  // ── 갈림길 3:3 새 대장 (4, 주인 12-03) ── 교단 편 둘(정화의 불꽃·향로를 든 척후) + 엘프 편 둘(달빛 샘의 무녀·세계수의 뿌리지기).
  // 그림·문장·걷기 부류 없음 (절차 외형 L() + CAPTAINS look, 문장 null, 걷기는 방식 기본값) — 그림은 나중에 Antigravity 일감
  purifier: cap('성화 마도사', 'mage', '「빛이 닿지 않는 곳은 불로 밝힌다」를 글자 그대로 믿는 교단의 불꽃. 그가 지나간 자리는 오래 탄다.', L('#e8dcc0', '#e8622a', 'none', 'staff'),
    { name: '성화의 가르침', power: 0.04, cls: { mage: 0.12 }, types: { raid: 0.15, magic: 0.15 } },
    // 새 3단 (12-03 갈림길 3:3) — 떠돌이 마법사(1.233) 틀 + 화상: 특기 dot 은 흑수 정예 「늪의 독」 꼴 (js/battle.js 2005)
    [SK.shot('정화의 불씨', 'fire', 1.3, 85, 1.0, { aoe: 12 }), SK.shot('화형의 원', 'fire', 1.5, 90, 9, { aoe: 24, dot: [0.4, 5] })], { int: 1 }),
  censer: cap('성전 척후', 'rogue', '성전 기사단보다 먼저 숲과 모래에 들어가는 척후. 향로 연기 속에서 칼날이 먼저 닿는다.', L('#d8cfb0', '#b8862a', 'hood', 'dagger'),
    { name: '향로의 길잡이', power: 0.03, types: { raid: 0.15, rescue: 0.15, explore: 0.15 }, cls: { rogue: 0.08 }, party: { injury: 0.85 } },
    // 새 2단 (12-03 갈림길 3:3) — 해적왕(1.002) 틀: 커틀러스 ×1.65/0.7초 꼴 + 범위 8, 특기는 범위 기절 연막탄 (투사체 curse — 단검 그림 대신 연기 소용돌이, 관통 0.5)
    [SK.melee('향로 사슬', 2.45, 0.7, { aoe: 8 }), SK.shot('성향 연막탄', 'curse', 1.6, 60, 8, { aoe: 18, stun: 0.6 })], { dex: 0.5, hp: 0.5 }),  // 주인 3단 상향 12-05: 향로 사슬 1.6→2.45·연막탄 1.2→1.6, 1.11→1.38 (d18-team-kit balanced 20 160 ÷ 0.9976)
  mooncaller: cap('달의 무녀', 'cleric', '달빛 샘의 의식을 지키는 엘프 무녀. 그녀의 노래가 닿는 곳에서는 상처가 달빛처럼 아문다.', L('#2f5a6a', '#c8d8f0', 'band', 'staff'),
    { name: '달빛 샘의 의식', power: 0.04, types: { magic: 0.15, explore: 0.1 }, party: { injury: 0.75, death: 0.6 } },
    // 새 2단 (12-03 갈림길 3:3) — 대심문관(0.987) 틀: 치유 ×1.6/1.05초·사거리 75, 특기는 「화형 선고」(×1.6 범위 16 기절 0.5) 자리의 저주 덩굴
    [SK.heal('달빛 이슬', 1.6, 75, 1.05), SK.shot('가시 덩굴', 'curse', 1.5, 85, 9, { aoe: 16, stun: 0.6 })], { int: 0.5 }),
  rootkeeper: cap('뿌리지기', 'warrior', '세계수 뿌리를 천 년 동안 지켜 온 늙은 엘프 전사. 그가 땅을 짚으면 뿌리가 일어나 적을 묶는다.', L('#3f5a2a', '#a7d26a', 'band', 'mace'),
    { name: '뿌리의 맹세', power: 0.05, types: { hunt: 0.1, explore: 0.1, defense: 0.1 }, party: { injury: 0.85 } },
    // 새 2단 (12-03 갈림길 3:3) — 서리 영주(0.955) 틀: 기본기는 「서리 도끼」(×1.9/1초 기절 0.2) 꼴, 특기는 「빙결 강타」(×1.5 범위 18 기절 0.8) 꼴을 조금 넓게.
    // 검토 12-03: 기본기 범위 8·흡혈 10% 를 붙인 첫 안은 팀 지수 1.32 (2단 띠 0.95~1.20 넘음) — 범위·흡혈 뺌, 특기 범위 24 → 20 (d13-team-kit n160 1.158)
    [SK.melee('옹이 곤봉', 2.65, 1.05, { stun: 0.2 }), SK.melee('뿌리 일으키기', 1.3, 9, { aoe: 20, stun: 0.8 })], { hp: 1.5 }),  // 주인 3단 상향 12-05: 곤봉 1.85→2.65, 1.16→1.33 (d18-team-kit balanced 20 160 ÷ 0.9976)

  // ── 교단 대장 둘 더 (주인 12-04 「교단 대장을 늘리는걸로」) ── 교단 편 대장마다 apart 하나: 교단↔부족 3:3, 교단↔엘프 3:3 (plan §22).
  // 그림·문장·걷기 부류 없음 (절차 외형 L() + CAPTAINS look) — 그림은 나중에 Antigravity 일감
  crusader: cap('성전 기사', 'warrior', '성광 교단 성전 기사단을 이끄는 기사. 그의 깃발이 선 곳에서는 전열이 한 걸음도 물러서지 않는다.', L('#d8cfb0', '#9c2a2a', 'helmet', 'sword'),
    { name: '성전 기사단', power: 0.05, types: { battle: 0.15, defense: 0.1, hunt: 0.1 }, cls: { warrior: 0.08 } },
    // 새 3단 (12-04) — 엘프 숲지기(3단 1.32) 의 거울 자리. 해방 검투사 꼴 기본기(범위 8) + 창기병 꼴 돌격 특기. 강도는 패시브가 맡고 궁극기는 압박 조건
    [SK.melee('성전의 장검', 1.6, 1.0, { aoe: 8 }), SK.melee('깃발 돌격', 1.9, 8, { dash: true, stun: 0.6 })], { str: 1, hp: 1 }),
  arbalest: cap('성광 석궁수', 'archer', '성녀의 샘을 지키는 석궁대의 대장. 능선 위에서 쏜 화살이 샘에 닿으려는 것들을 먼저 멈춰 세운다.', L('#d8cfb0', '#3d5a9c', 'helmet', 'bow'),
    { name: '샘의 파수', power: 0.03, types: { defense: 0.15, escort: 0.15 }, cls: { archer: 0.08 } },
    // 새 2단 (12-04) — 세계수의 뿌리지기(2단 1.158) 의 거울 자리. 퇴역 제독 꼴 석궁 기본기(×1.45) + 범위 기절 화살비 특기
    [SK.shot('성광 석궁', 'bolt', 2.1, 105, 0.95), SK.shot('축성 볼트 연사', 'arrow', 1.2, 110, 9, { aoe: 22, stun: 0.4 })], { dex: 0.5, int: 0.5 }),  // 주인 3단 상향 12-05: 석궁 1.45→2.1·볼트 연사 1.0→1.2, 1.12→1.34 (d18-team-kit balanced 20 160 ÷ 0.9976)
};
Object.values(CAPTAIN_CLASSES).forEach((c) => { c.lead.desc = describeLead(c.lead); });
const CAPTAIN_KEYS = Object.keys(CAPTAIN_CLASSES);

// ───────── 특별 용병: 고유 직업을 가진 대원 ─────────
// 대원처럼 아무 용병단에나 들어가지만 승급 대신 '이야기'로 성장한다.
// 액티브 2개(기본기 + 특기) + 고유 패시브(fx). 장을 마칠수록 레벨 상한·성장률·패시브가 강해진다.
const HERO_CAPS = [15, 22, 30, 40];           // 완료한 장 수별 레벨 상한
const HERO_GROWTH = [0.62, 0.75, 0.88, 1.0];  // 완료한 장 수별 성장률 배율
// 영웅 개편 (paceRule >= 4 판만 — Game.heroPace(), docs/plans/2026-12-05_hero_rework.md §2 설계 A, 주인 12-05 성장률 A).
// 장 색인(Game.heroIdx — 완료 장 수, 2장짜리 영웅은 idx2 로 마지막 장 = 끝 단계 3)마다 한 표: 영웅이 늘어도 공통 표는 그대로.
//   gate: 장 i 가 열리는 레벨 · bond: 장 i 의 인연 조건(1장만 가볍게 — 시안 §9-1 권함) · caps: 색인별 레벨 상한 · growth: 색인별 성장률 배율
//   mul: 색인별 힘 예산 (굴림 판정의 각성 ×1.15 대신 Game.heroMul — 전투는 실제 장 보상으로 강해진다) · joinLv: 등급 띠(unlock 1..5 = E..A)별 합류 레벨
// 도구: var HERO_KNOBS = { ... } 로 덮음 (봇 SIM_HERO_KNOBS). HERO_KNOBS = { off: true } 면 paceRule 4 판도 옛 영웅 규칙(old_hero.json)
const HERO_PACE = {
  gate: [10, 15, 20],
  bond: [2, 0, 0],
  caps: [10, 15, 20, 60],
  idx2: [0, 1, 3],
  mul: [1, 1.20, 1.28, 1.40],
  growth: [0.62, 0.80, 0.85, 0.85],
  joinLv: [3, 3, 6, 10, 14, 18],
  off: false,
  rewards: true,   // false = 장 보상(전용 옵션·지휘 보조·개인 패시브·스킬 강화) 끔 — 측정의 「H1 만」 팔 (전용 칸 능력치는 남음)
  pool: null,      // 영웅 키 배열이면 판마다 뽑지 않고 그 영웅들만 (측정의 「풀 고정」 팔 — 예: 지금 7명)
  ch3: true,       // 2장짜리 영웅(마리솔·오스윈)의 3장 (HEROES[k].ch3, Antigravity A10) — 주인 12-05 「켜」. ch3Rule 이상 새 판에만 판 표시 s.heroCh3 가 붙고
  ch3Rule: 8,      //   (Game.heroCh3Mark) 그 판은 idx2 없이 다른 영웅과 같은 세 장: 1장 전용 장비 · 2장 지휘 보조+개인 패시브 · 3장 스킬 강화 (상한 10/15/20/60, 시안 §2 「3장 이야기를 쓰면 idx2 를 지운다」).
                   //   rule 4–7 (재현용 판)은 2장 그대로. false 면 새 판에 표시를 붙이지 않는다 (측정 팔)
};
if (typeof HERO_KNOBS !== 'undefined' && HERO_KNOBS) Object.assign(HERO_PACE, JSON.parse(JSON.stringify(HERO_KNOBS)));
// aideActs: 부관 칸에 설 때만 쓰는 부관 키트 [강화 기본기, 특기] (5인 용병대 P1, 설계안 §5.2 — 부관 목표 e 1.5~1.8, 치유 H1.3~1.4).
// 대원 칸에 서면 acts 그대로 (Q3). 전투 패시브 p (부관 칸일 때만) 는 아래 HERO_P (P2).
const HERO_CLASSES = {
  silverscout: { name: '은빛 순찰자', style: 'archer', skill: '숲의 눈',
    base: { str: 6, dex: 13, int: 6, hp: 34 }, growth: { str: 1.6, dex: 3.8, int: 1.2, hp: 7 },
    outfit: '#2f6a4a', accent: '#e8e4d8', headgear: 'band', weapon: 'bow',
    fx: { self: { types: { hunt: 0.2, explore: 0.2, escort: 0.2 } }, party: { success: 0.04 } },
    acts: [SK.shot('은빛 화살', 'arrow', 1.05, 100, 1.1), SK.shot('숲의 비', 'arrow', 0.9, 100, 8, { hits: 4 })],
    aideActs: [SK.shot('은빛 화살', 'arrow', 1.0, 100, 0.67), SK.shot('숲의 비', 'arrow', 0.9, 100, 8, { hits: 4 })] },
  exsaint: { name: '파문 성녀', style: 'cleric', skill: '들판의 미사',
    base: { str: 5, dex: 5, int: 13, hp: 40 }, growth: { str: 1.0, dex: 1.2, int: 3.8, hp: 9 },
    outfit: '#f2ecd8', accent: '#d6455d', headgear: 'none', weapon: 'mace',
    fx: { party: { injury: 0.6, death: 0.5 } },
    acts: [SK.heal('들판의 기도', 1.2, 75, 1.5), SK.heal('성녀의 기적', 1.6, 80, 10, { aoe: 30 })],
    aideActs: [SK.heal('들판의 기도', 1.35, 75, 1.0), SK.heal('성녀의 기적', 1.6, 80, 10, { aoe: 30 })] },
  outlaw: { name: '가면 의적', style: 'rogue', skill: '의적의 신호',
    base: { str: 7, dex: 13, int: 7, hp: 32 }, growth: { str: 1.6, dex: 3.8, int: 1.6, hp: 6 },
    outfit: '#2a1a3a', accent: '#e8e4d8', headgear: 'hood', weapon: 'dagger',
    fx: { self: { types: { rescue: 0.25, sabotage: 0.25 } }, party: { gold: 0.15 } },
    acts: [SK.melee('가면의 칼날', 1.05, 0.7, { exec: 0.3 }), SK.shot('연막과 단검', 'dagger', 1.2, 60, 8, { aoe: 14, stun: 0.8 })],
    aideActs: [SK.melee('가면의 칼날', 1.05, 0.7, { exec: 0.3 }), SK.shot('연막과 단검', 'dagger', 1.2, 60, 8, { aoe: 14, stun: 0.8 })] },
  pitchampion: { name: '투기장 패왕', style: 'warrior', skill: '투기장의 함성',
    base: { str: 14, dex: 6, int: 2, hp: 50 }, growth: { str: 4.0, dex: 1.4, int: 0.3, hp: 11 },
    outfit: '#7a2418', accent: '#f2c94c', headgear: 'none', weapon: 'sword',
    fx: { self: { all: 0.15 } },
    acts: [SK.melee('투기장 일격', 1.15, 0.95), SK.melee('피의 함성', 1.0, 9, { aoe: 16, selfBuff: { atk: 0.4, dur: 5 } })],
    aideActs: [SK.melee('투기장 일격', 1.45, 0.95), SK.melee('피의 함성', 1.0, 9, { aoe: 16, selfBuff: { atk: 0.4, dur: 5 } })] },
  towerheir: { name: '마탑 계승자', style: 'mage', skill: '금지된 강의',
    base: { str: 3, dex: 6, int: 15, hp: 30 }, growth: { str: 0.6, dex: 1.2, int: 4.2, hp: 6 },
    outfit: '#3a1a5a', accent: '#f2d24b', headgear: 'hat', weapon: 'staff',
    fx: { self: { types: { magic: 0.3, hunt: 0.15 } } },
    acts: [SK.shot('비전 화살', 'fire', 1.25, 90, 1.7, { aoe: 10 }), SK.shot('금지된 주문', 'fire', 2.2, 95, 10, { aoe: 26 })],
    aideActs: [SK.shot('비전 화살', 'fire', 1.3, 90, 1.25, { aoe: 12 }), SK.shot('금지된 주문', 'fire', 2.2, 95, 10, { aoe: 26 })] },
  corsair: { name: '해적 선장', style: 'archer', skill: '갑판의 호령',
    base: { str: 8, dex: 11, int: 6, hp: 38 }, growth: { str: 2.0, dex: 3.2, int: 1.2, hp: 8 },
    outfit: '#1a2a4a', accent: '#d6455d', headgear: 'hat', weapon: 'pistol',   // 화약 무기 (주인 12-05 「당연히 화약무기」 — 활 없음)
    fx: { self: { types: { escort: 0.2 } }, party: { gold: 0.1, days: -1 } },
    acts: [SK.shot('권총 사격', 'bolt', 1.1, 85, 1.2), SK.shot('포격 지원', 'fire', 1.5, 110, 10, { aoe: 20, stun: 0.5 })],
    aideActs: [SK.shot('권총 사격', 'bolt', 1.3, 85, 0.8), SK.shot('포격 지원', 'fire', 1.5, 110, 10, { aoe: 20, stun: 0.5 })] },
  fallencommander: { name: '몰락 기사단장', style: 'warrior', skill: '기사단 전법',
    base: { str: 12, dex: 5, int: 7, hp: 54 }, growth: { str: 3.2, dex: 1.0, int: 1.6, hp: 11 },
    outfit: '#c9ced6', accent: '#3d5a9c', headgear: 'helmet', weapon: 'sword',
    fx: { self: { types: { defense: 0.25, warDefense: 0.25, battle: 0.25 } }, party: { injury: 0.8 } },
    acts: [SK.melee('기사의 검', 1.05, 1.0), SK.rally('방진 명령', { def: 0.35, dur: 6 }, 45, 11)],
    aideActs: [SK.melee('기사의 검', 1.4, 1.0), SK.rally('방진 명령', { def: 0.35, dur: 6 }, 45, 11)] },
};

// ───────── 세력 정예: 부관 키트 (5인 용병대 P1, 설계안 §5.3) ─────────
// 정예(m.elite)가 부관 칸에 서면: 기본기 = 지금 직업 기본기를 강화 (eliteAideBasic), 특기 = 그 세력의 특기 (아래 표). 대원 칸이면 지금 그대로.
// 표에 없는 세력(반군 등 — 정예를 보내지 않는다)의 정예는 부관 칸에 서도 대리 부관처럼 자기 키트. 전투 패시브(p)는 아래 ELITE_AIDE_P (P2),
// 특기의 독(흑수)·이동 버프(바람초원)·기절 저항(북부)은 P2 에 들어왔다.
const ELITE_AIDE = {
  crown:    { special: SK.rally('왕실 근위 방진', { def: 0.3, atk: 0.1, dur: 6 }, 45, 12) },
  north:    { special: SK.rally('겨울 맹세', { def: 0.25, stunRes: 0.5, dur: 6 }, 50, 11) },   // P2: 기절 저항 50% (설계안은 값 없음 — 해석)
  cities:   { special: SK.shot('용병 계약 사격', 'bolt', 1.0, 95, 8, { hits: 3 }) },
  church:   { special: SK.heal('성광 세례', 1.0, 70, 11, { aoe: 40 }) },
  elves:    { special: SK.shot('숲의 화살비', 'arrow', 0.9, 100, 8, { hits: 4 }) },
  clans:    { special: SK.rally('전쟁 함성', { atk: 0.3, dur: 6 }, 50, 11) },
  jarls:    { special: SK.shot('도끼 투척', 'dagger', 1.4, 60, 8, { hits: 2, stun: 0.4 }) },
  marsh:    { special: SK.shot('늪의 독', 'curse', 0.8, 70, 9, { aoe: 16, dot: [0.3, 5] }) },   // P2: 독 초당 ×0.3 5초
  corsairs: { special: SK.shot('갈고리 투척', 'dagger', 1.6, 70, 9, { stun: 0.8 }) },
  khan:     { special: SK.rally('초원의 기수', { atk: 0.15, spd: 0.25, dur: 6 }, 50, 10) },   // P2: 이동 +25%
};
// 기본기 율 (Stats.unitRates 와 같은 셈): 공격 dmg × hits × (범위 1.4) / cd, 치유 heal × (범위 1.8) / cd
const skillRate = (b) => (b.tgt === 'hurt' ? b.heal * (b.aoe ? 1.8 : 1) / b.cd : (b.dmg || 0) * (b.hits || 1) * (b.aoe ? 1.4 : 1) / b.cd);
// 정예 부관의 기본기: 피해형은 ×1.3, 그래도 율 1.4 (치유 H1.3) 아래면 그 값까지. 제어형(기절 0.4 이상 — 결계술사·봉인술사·시간술사·밀수왕)은 ×1.15 만.
// 위쪽 상한 (P1 해석, 설계안 §2.3 「이미 목표를 넘는 대장은 올리지도 내리지도 않는다」를 정예 부관에도): ×1.3 이 부관 목표 띠 위끝(율 1.8, 치유 H1.4)을
// 넘기면 거기까지만 올리고, 원래 율이 이미 위끝보다 높으면(검신·야수술사·폭풍술사 …) 그대로 둔다 — 내리지는 않는다. 띠의 값은 kit_sweep(GPT D)이 다시 잰다
const ELITE_AIDE_MUL = 1.3, ELITE_AIDE_CTRL_MUL = 1.15, ELITE_AIDE_MIN = { dmg: 1.4, heal: 1.3 }, ELITE_AIDE_MAX = { dmg: 1.8, heal: 1.4 };
function eliteAideBasic(b) {
  const heal = b.tgt === 'hurt', key = heal ? 'heal' : 'dmg';
  if (!heal && (b.stun || 0) >= 0.4) return { ...b, dmg: +(b.dmg * ELITE_AIDE_CTRL_MUL).toFixed(2) };
  let v = b[key] * ELITE_AIDE_MUL;
  const r0 = skillRate(b), r = skillRate({ ...b, [key]: v });
  const min = heal ? ELITE_AIDE_MIN.heal : ELITE_AIDE_MIN.dmg, max = Math.max(r0, heal ? ELITE_AIDE_MAX.heal : ELITE_AIDE_MAX.dmg);
  if (r < min) v *= min / r;
  else if (r > max) v *= max / r;
  return { ...b, [key]: +v.toFixed(2) };
}

// ───────── 전투 패시브 (5인 용병대 P2, 설계안 docs/plans/2026-12-02_company5_captain_lieutenant.md §2.2·§5) ─────────
// 패시브 하나 = { name, desc(짧은 한국어), role(역할), act(1 = 「하는 일」을 바꾸는 패시브 ◆), ...효과 키 }. 효과 키 (§2.2 어휘, 엔진 js/battle.js):
//   self {atk, def, hp (능력치 곱 — 능력치 전투는 muster 가 st 에 굽는다), range(사거리 +), aoe(범위 ×), drain(흡혈 +), pierce(방어 무시 +), stunImm, stunRes}
//   aura [{ r(반경 | 'group' 용병단), atk, dr(받는 피해 −), spd, cdr(대기 −), regen(초당 최대 HP), range, stunRes, healIn(받는 치유 +), exec(빈사 추가 +),
//           aoe(범위 ×), bigDr(큰 적에게 받는 피해 −), cls(그 기본 직업만), back(원거리·치유사만), ranged(원거리만) }]
//   debuff { r, atk, spd, heal(받는 치유 −), miss(기본기 빗나감) } — 반경 r 의 적
//   lowHp { at, atk, dr, shield(한 번) } · allyDown { atk, dr, max } (용병단 아군이 쓰러질 때마다)
//   onKill { atk, max, heal, cdCut, cdReset, chain(반경 — 빈사 적에게 돌진), stealth, rally {r, atk, dur}, groupCd(용병단 특기 −초), groupAtk {atk, dur, max},
//            healR {r, hp}, fear {r, atk, max} }
//   opening { dur, atk, dr, spd, shield, scope 'self'|'group', ranged } · vsBig(보스·큰 적·적 우두머리 피해 +) · vsMon(작은 괴물 피해 +)
//   guard { share, r } (대신 맞기) · taunt { r, dur, every, at(HP 이하일 때만) } · smoke { r, at, miss, dur, every }
//   onHit { mark [+, 초], hobble [이동 −, 초], slow 초, dot [초당 배율, 초, 쌓임], antiheal [−, 초], stun +초, silence 초, weaken [공격 −, 초], one(표식은 한 명만) }
//   onSpecial { mark } · prefer 'back'|'caster'|'healer'|'low'|'captain'|'big'|'cluster'|'diver' (또는 배열) · preferDmg · dodge · stealth(초) · revive {hp}
//   lifelink · routMul · summon {n, hp, atk} · every {cd, dmg, aoe} · afterSpecial {n, dmgMul} · firstHit {atk, dur} · ward {at, shield} · healBuff {dr, dur}
//   unstun {atk, dur} · succeed (지휘 승계)
// 겹침 (§2.2): 같은 이름의 오라·약화는 가장 큰 것 하나, 다른 이름끼리는 더한다. 받는 피해 − 합 0.6, regen 초당 3%, cdr 40%, stunRes 80% 상한,
// 대신 맞기는 한 아군에 가장 가까운 보호자 하나·share 35% 상한, 보호막은 더 클 때만 덮어씀, 부활은 단위마다 1번·용병단마다 2번.

// 대원 (§5.4): 상급 1개 + 최상급 1개 (누적, Q8). 기본기는 그대로 (하향 없음), 기본 직업 다섯은 패시브 없음
const MEMBER_P = {
  // 전사 계통
  paladin: { name: '수호의 맹세', role: '보호 탱커', act: 1, desc: '반경 20 아군이 받는 피해의 15%를 대신 맞는다', guard: { share: 0.15, r: 20 } },
  guardian: { name: '불굴', role: '본진 방패', act: 1, desc: '대신 맞기 15% → 30%; 체력 30% 이하에서 한 번 보호막(최대 체력 30%)', guard: { share: 0.3, r: 20 }, lowHp: { at: 0.3, shield: 0.3 } },
  crusader: { name: '성전의 기세', role: '전열 돌격 깃발', act: 1, desc: '적을 쓰러뜨리면 반경 30 아군 공격 +10% (4초)', onKill: { rally: { r: 30, atk: 0.1, dur: 4 } } },
  swordmaster: { name: '선제 일섬', role: '후열 돌파', act: 1, desc: '적 후열(원거리·치유사)을 노린다; 시작 5초 자기 공격 +30%', prefer: 'back', opening: { dur: 5, atk: 0.3 } },
  swordsaint: { name: '검의 경지', role: '우두머리 결투', act: 1, desc: '적 우두머리를 노린다; 기절 저항 50%', prefer: 'captain', self: { stunRes: 0.5 } },
  berserker: { name: '광폭', role: '끌어당기는 딜러', act: 1, desc: '체력 50% 이하에서 공격 +40%, 그때 반경 30 적을 4초 도발 (10초에 한 번)', lowHp: { at: 0.5, atk: 0.4 }, taunt: { r: 30, dur: 4, every: 10, at: 0.5 } },
  // 궁수 계통
  ranger: { name: '호위 사격', role: '후열 호위', act: 1, desc: '우리 후열에 붙은 적을 먼저 쏘고, 기본기로 그 적에게 피해 +15%', prefer: 'diver', preferDmg: 0.15 },
  pathfinder: { name: '길잡이', role: '기동 지원', desc: '용병단 이동 +10%, 원거리 사거리 +10', aura: [{ r: 'group', spd: 0.1, range: 10 }] },
  beastcaller: { name: '사냥개 몰이', role: '둔화 제어', act: 1, desc: '기본기로 맞힌 적을 1초 둔화', onHit: { slow: 1 } },
  sniper: { name: '표적 지정', role: '후열 저격', act: 1, desc: '적 치유사·마법사를 노리고, 기본기로 맞힌 적은 3초 동안 받는 피해 +15%', prefer: 'caster', onHit: { mark: [0.15, 3] } },
  skyarcher: { name: '천리안', role: '우두머리·보스 저격', act: 1, desc: '적 우두머리·큰 적을 노리고, 그들에게 피해 +25%', prefer: 'big', vsBig: 0.25 },
  arbalest: { name: '관통', role: '장갑 파괴', desc: '방어 무시 +30%', self: { pierce: 0.3 } },
  // 마법사 계통
  elementalist: { name: '밀집 조준', role: '광역 딜', act: 1, desc: '가장 밀집한 적 무리를 노린다', prefer: 'cluster' },
  archmage: { name: '마력 과부하', role: '광역 폭딜·화력 보조', desc: '자기 범위 ×1.25; 기본기로 맞힌 적은 2초 동안 받는 피해 +8%', self: { aoe: 1.25 }, onHit: { mark: [0.08, 2] } },
  stormmage: { name: '전도', role: '다수 견제', act: 1, desc: '기본기로 맞힌 적의 기절 +0.2초', onHit: { stun: 0.2 } },
  warder: { name: '보호 결계', role: '보호 마법사', act: 1, desc: '전투 시작 때 용병단 전원에게 보호막(최대 체력 15%)', opening: { shield: 0.15, scope: 'group' } },
  sealmaster: { name: '봉인', role: '적 특기 봉쇄', act: 1, desc: '적 마법사·우두머리를 노리고, 기본기로 맞힌 적은 2초 침묵(그동안 특기를 쓰지 못함)', prefer: ['caster', 'captain'], onHit: { silence: 2 } },
  chronomancer: { name: '가속', role: '아군 가속', act: 1, desc: '용병단 기본기·특기 대기 -10%', aura: [{ r: 'group', cdr: 0.1 }] },
  // 성직자 계통
  highpriest: { name: '축복의 손길', role: '광역 치유', act: 1, desc: '반경 40 아군이 초당 최대 체력 0.5% 회복', aura: [{ r: 40, regen: 0.005 }] },
  saint: { name: '기적', role: '생존 보장', act: 1, desc: '전투당 한 번(같은 용병단 합쳐 최대 2번), 쓰러지려는 다른 아군을 체력 30%로 일으킨다', revive: { hp: 0.3 } },
  oracle: { name: '예지', role: '공격 지원 치유', act: 1, desc: '용병단 공격 +5%, 기절 저항 30%', aura: [{ r: 'group', atk: 0.05, stunRes: 0.3 }] },
  battlepriest: { name: '전투 기도', role: '싸우는 치유사', act: 1, desc: '준 피해의 30%만큼 가장 다친 아군을 치유', lifelink: 0.3 },
  inquisitor: { name: '이단 심문', role: '적 치유 끊기', act: 1, desc: '적 치유사를 노리고, 기본기로 맞힌 적은 4초 동안 받는 치유 -50%', prefer: 'healer', onHit: { antiheal: [0.5, 4] } },
  templar: { name: '빛의 방벽', role: '성스러운 탱커', act: 1, desc: '반경 20 아군 피해 20% 대신 맞기; 체력 40% 이하에서 받는 피해 -25%', guard: { share: 0.2, r: 20 }, lowHp: { at: 0.4, dr: 0.25 } },
  // 도적 계통
  assassin: { name: '그림자 걸음', role: '후열 암살', act: 1, desc: '적 후열을 노린다; 시작 3초 은신(적이 노리지 못함)', prefer: 'back', stealth: 3 },
  nightblade: { name: '처형자', role: '연쇄 처형', act: 1, desc: '적을 쓰러뜨리면 반경 60 안의 빈사(체력 35% 이하) 적에게 바로 돌진', onKill: { chain: 60 } },
  poisoner: { name: '맹독', role: '보스 깎기', act: 1, desc: '기본기로 맞힌 적에게 독(초당 공격 ×0.3, 4초, 3번까지 쌓임)', onHit: { dot: [0.3, 4, 3] } },
  thief: { name: '날렵함', role: '회피 견제', act: 1, desc: '받는 기본기(범위 기본기 제외)를 15% 확률로 피한다', dodge: 0.15 },
  phantom: { name: '신출귀몰', role: '교란', act: 1, desc: '받는 기본기 회피(범위 기본기 제외) 15% → 25%; 기본기로 맞힌 적은 3초 동안 공격 -15%', dodge: 0.25, onHit: { weaken: [0.15, 3] } },
  smuggler: { name: '연막', role: '구출·교란', act: 1, desc: '반경 20 아군이 체력 30% 이하가 되면 연막을 친다.\n그 자리 반경 20 적은 3초 동안 기본기 빗나감 50% (10초에 한 번)', smoke: { r: 20, at: 0.3, miss: 0.5, dur: 3, every: 10 } },
};
Object.values(PROMOTIONS).forEach((list) => list.forEach((p) => { p.p = MEMBER_P[p.key]; p.pname = p.p.name; ADV_CLASSES[p.key].p = p.p; ADV_CLASSES[p.key].pname = p.pname; }));
Object.values(MASTERS).forEach((list) => list.forEach((m) => { m.p = MEMBER_P[m.key]; m.pname = m.p.name; MASTER_CLASSES[m.key].p = m.p; MASTER_CLASSES[m.key].pname = m.pname; }));

// 특별 용병 (§5.2): 부관 칸일 때만. 처음부터 ×1.0 (장에 따라 커지지 않는다)
const HERO_P = {
  silverscout: { name: '숲의 눈', role: '표적 지정·원거리 지원', act: 1, desc: '기본기로 맞힌 적은 3초 동안 받는 피해 +10%; 용병단 원거리 사거리 +12; 큰 적 피해 +15%', onHit: { mark: [0.1, 3] }, aura: [{ r: 'group', range: 12 }], vsBig: 0.15 },
  exsaint: { name: '들판의 미사', role: '두 번째 치유사·생존', act: 1, desc: '반경 50 아군 초당 1% 회복;\n전투당 한 번(같은 용병단 합쳐 최대 2번), 쓰러지려는 다른 아군을 체력 30%로 일으킨다', aura: [{ r: 50, regen: 0.01 }], revive: { hp: 0.3 } },
  outlaw: { name: '의적의 신호', role: '후열 침투', act: 1, desc: '시작 4초 은신, 적 후열을 노림, 처치 시 2초 다시 은신; 용병단 빈사 추가 피해 +15%', stealth: 4, prefer: 'back', onKill: { stealth: 2 }, aura: [{ r: 'group', exec: 0.15 }] },
  pitchampion: { name: '투기장의 함성', role: '전열 난전·끌어당기기', act: 1, desc: '10초마다 반경 30 적을 3초 도발; 체력 50% 이하 공격 +40%; 처치 시 체력 12% 회복', taunt: { r: 30, dur: 3, every: 10 }, lowHp: { at: 0.5, atk: 0.4 }, onKill: { heal: 0.12 } },
  towerheir: { name: '금지된 강의', role: '광역 화력', desc: '자기 범위 ×1.3;\n「금지된 주문」이 맞힌 적은 5초 동안 받는 피해 +20%;\n용병단 마법사 대기 -10%', self: { aoe: 1.3 }, onSpecial: { mark: [0.2, 5] }, aura: [{ r: 'group', cdr: 0.1, cls: 'mage' }] },
  corsair: { name: '갑판의 호령', role: '기동·개전', desc: '시작 6초 용병단 공격 +20%·이동 +20%; 자기 처치 시 용병단 특기 남은 시간 -1초', opening: { dur: 6, atk: 0.2, spd: 0.2, scope: 'group' }, onKill: { groupCd: 1 } },
  fallencommander: { name: '기사단 전법', role: '보호·지휘 승계', act: 1, desc: '반경 30 아군 피해 20% 대신 맞기; 용병단 받는 피해 -8%.\n대장이 쓰러지면 대장 오라를 잇고, 용병단은 대장을 잃어도 패주하지 않는다', guard: { share: 0.2, r: 30 }, aura: [{ r: 'group', dr: 0.08 }], succeed: true },
};
Object.entries(HERO_P).forEach(([k, p]) => { HERO_CLASSES[k].p = p; });

// 영웅 개편 장 보상 (paceRule >= 4 판만, docs/plans/2026-12-05_hero_rework.md §3·§4 — 값은 첫 시험값, GPT D22 키트 훑기로 다시 맞춘다).
// 이름: Antigravity A10 (docs/agents/reports/antigravity/a10/hero_pool.md) — 「·극」 대신 고유 이름. 이름은 전투 오라·표식 열쇠라 서로 겹치지 않게 둔다.
// 마리솔은 화약 무기(권총·대포) 영웅이라 (주인 12-05 「당연히 화약무기」) A10 의 「화약 유지」 안(선장의 속사·쌍권총·갑판 포격)을 썼다.
//   opt: 1장 전용 장비의 전용 옵션 (영웅마다 하나로 고정 — 주인 12-05; kind 'spec' 특화 | 'fill' 보완). 전투 패시브 어휘 그대로, 칸과 무관하게 켜진다
//   cmd: 2장 지휘 보조 — 전투는 용병단 오라 패시브, 굴림은 Game.leaderMul 보조항(×1.03, 장기 의뢰면 +0.02, 대장 없는 출격 0.85 → noLead)
//   own: 2장 개인 패시브 (그 영웅 자신, 칸 무관)
//   up: 3장 스킬 강화 — 덮어쓰기 { basic, special, aideBasic? } (원래 acts·aideActs 는 그대로 — 옛 판 전투 불변). 각성 ×1.15 를 대신한다
//   roll: 굴림에서 1장 전용 옵션이 거드는 의뢰 종류 (+10%)
const HERO_REWARDS = {
  silverscout: {
    opt: { name: '천공의 시위', kind: 'spec', desc: '사거리 +15; 큰 적 피해 +20%', self: { range: 15 }, vsBig: 0.2 },
    cmd: { name: '숲길 안내', desc: '용병단 이동 +10%, 원거리 공격 +5%', aura: [{ r: 'group', spd: 0.1 }, { r: 'group', atk: 0.05, ranged: true }], types: ['hunt', 'explore', 'escort'] },
    own: { name: '사냥꾼의 눈', act: 1, desc: '체력 낮은 적을 노린다; 기본기로 우리 후열에 붙은 적에게 피해 +15%; 처치 시 특기 즉시 준비', prefer: 'low', preferDmg: 0.15, onKill: { cdCut: 1 } },
    up: { basic: { name: '은빛 관통시', dmg: 1.15, cd: 0.95 }, special: { name: '은빛 화살폭풍', hits: 6, stun: 0.3 }, aideBasic: { name: '은빛 관통시', dmg: 1.1, cd: 0.6 } },
    roll: ['hunt', 'explore'],
  },
  exsaint: {
    opt: { name: '파문장의 성광', kind: 'fill', desc: '6초마다 반경 16 성광 폭발(공격 ×0.8); 체력 +10%', every: { cd: 6, dmg: 0.8, aoe: 16 }, self: { hp: 1.1 } },
    cmd: { name: '들판의 행렬', desc: '용병단 초당 0.3% 회복, 기절 저항 20%', aura: [{ r: 'group', regen: 0.003, stunRes: 0.2 }], types: ['rescue', 'escort'] },
    own: { name: '끝나지 않은 기도', desc: '체력 40% 이하 보호막 25% 한 번; 기절 저항 40%', lowHp: { at: 0.4, shield: 0.25 }, self: { stunRes: 0.4 } },
    up: { basic: { name: '들판의 축성', heal: 1.35, cd: 1.3 }, special: { name: '성녀의 은총', aoe: 40, buff: { def: 0.2, dur: 4 } }, aideBasic: { name: '들판의 축성', heal: 1.5, cd: 0.9 } },
    roll: ['magic', 'rescue'],
  },
  outlaw: {
    opt: { name: '연쇄 암습', kind: 'spec', act: 1, desc: '처치하면 반경 50 빈사 적에게 돌진, 처치마다 공격 +6% (3번)', onKill: { chain: 50, atk: 0.06, max: 3 } },
    cmd: { name: '의적의 연락망', desc: '용병단 이동 +8%, 빈사 추가 피해 +5%', aura: [{ r: 'group', spd: 0.08, exec: 0.05 }], types: ['rescue', 'sabotage'] },
    own: { name: '가면 바꿔 쓰기', desc: '처치마다 3초 은신, 체력 8% 회복', onKill: { stealth: 3, heal: 0.08 } },
    up: { basic: { name: '백작가의 비수', exec: 0.5, cd: 0.6 }, special: { name: '흑연 난무', aoe: 20, stun: 1.2 } },
    roll: ['rescue', 'sabotage'],
  },
  pitchampion: {
    opt: { name: '끊어진 족쇄', kind: 'fill', desc: '기절 저항 60%; 기절에서 풀리면 3초 공격 +20%', self: { stunRes: 0.6 }, unstun: { atk: 0.2, dur: 3 } },
    cmd: { name: '투기장의 환호', desc: '용병단 공격 +6%', aura: [{ r: 'group', atk: 0.06 }], types: ['hunt', 'raid', 'battle'] },
    own: { name: '끝까지 선다', desc: '아군이 쓰러질 때마다 공격 +8% (3번)', allyDown: { atk: 0.08, max: 3 } },
    up: { basic: { name: '패왕의 휩쓸기', dmg: 1.3, aoe: 8 }, special: { name: '족장의 포효', aoe: 22, stun: 0.5, selfBuff: { atk: 0.5, dur: 5 } }, aideBasic: { name: '패왕의 휩쓸기', dmg: 1.6, aoe: 8 } },
    roll: ['hunt', 'raid'],
  },
  towerheir: {
    opt: { name: '마탑의 결계석', kind: 'fill', desc: '전투 시작 보호막 25%; 체력 40% 이하 보호막 20% 한 번', opening: { dur: 1, shield: 0.25 }, ward: { at: 0.4, shield: 0.2 } },
    cmd: { name: '공개 강의', desc: '용병단 대기 -6%', aura: [{ r: 'group', cdr: 0.06 }], types: ['magic'] },
    own: { name: '비전 연쇄', desc: '특기 뒤 기본기 2번 피해 ×1.3', afterSpecial: { n: 2, dmgMul: 1.3 } },
    up: { basic: { name: '별빛 비전탄', cd: 1.4, aoe: 12 }, special: { name: '재의 금서 주문', dmg: 2.5, cd: 9, dot: [0.3, 4] }, aideBasic: { name: '별빛 비전탄', cd: 1.05, aoe: 14 } },
    roll: ['magic', 'hunt'],
  },
  corsair: {
    opt: { name: '선장의 속사', kind: 'spec', desc: '사거리 +10; 첫 적중 뒤 5초 용병단 공격 +30%', self: { range: 10 }, firstHit: { atk: 0.3, dur: 5 } },
    cmd: { name: '전원 승선', desc: '시작 6초 용병단 보호막 8%, 이동 +8%', opening: { dur: 6, shield: 0.08, spd: 0.08, scope: 'group' }, types: ['escort'] },
    own: { name: '순풍의 기세', desc: '처치마다 공격 +5% (4번), 특기 남은 시간 -50%', onKill: { atk: 0.05, max: 4, cdCut: 0.5 } },
    up: { basic: { name: '쌍권총', dmg: 0.9, hits: 2 }, special: { name: '갑판 포격', aoe: 24, stun: 0.8, cd: 9 }, aideBasic: { name: '쌍권총', dmg: 1.05, hits: 2 } },
    roll: ['escort', 'raid'],
  },
  fallencommander: {
    opt: { name: '옛 군기', kind: 'fill', desc: '공격 +15%; 기본기로 맞힌 적 3초 공격 -10%', self: { atk: 1.15 }, onHit: { weaken: [0.1, 3] } },
    cmd: { name: '재건된 기사단', desc: '용병단 받는 피해 -5%, 기절 저항 20%', aura: [{ r: 'group', dr: 0.05, stunRes: 0.2 }], types: ['defense', 'warDefense', 'battle'], noLead: 0.95 },
    own: { name: '마지막 기사', act: 1, desc: '체력 30% 이하 받는 피해 -30%, 반경 30 적 3초 도발', lowHp: { at: 0.3, dr: 0.3 }, taunt: { r: 30, dur: 3, at: 0.3 } },
    up: { basic: { name: '백은의 파검', dmg: 1.1, aoe: 10, stun: 0.3 }, special: { name: '철벽 진군령', cd: 9, buff: { def: 0.45, atk: 0.1, dur: 6 } }, aideBasic: { name: '백은의 파검', dmg: 1.45, aoe: 10, stun: 0.3 } },
    roll: ['defense', 'battle'],
  },
};
// 영웅 풀 확장 (H3, 시안 §5.2 — 새 10명, 이름·글은 Antigravity A10). paceRule >= 4 판의 s.heroPool 에 뽑힐 때만 나온다 (옛 판은 지금 7명 그대로).
// 그림은 주인 승인 뒤 — 그 전엔 절차 외형(outfit·accent·headgear·weapon)으로 돈다. 부관 키트·HERO_P·장 보상까지 같은 꼴.
const HERO_POOL_CLASSES = {
  frostshield: { name: '얼음 방패 처녀', style: 'warrior', skill: '서리 방벽',
    base: { str: 11, dex: 6, int: 3, hp: 52 }, growth: { str: 3.0, dex: 1.2, int: 0.4, hp: 12 },
    outfit: '#9fc4dc', accent: '#e8eef2', headgear: 'helmet', weapon: 'sword',
    fx: { self: { types: { defense: 0.2, escort: 0.2 } }, party: { injury: 0.85 } },
    acts: [SK.melee('서리 방패 치기', 1.0, 1.0, { stun: 0.2 }), SK.rally('얼음 벽', { def: 0.3, dur: 5 }, 40, 11)],
    aideActs: [SK.melee('서리 방패 치기', 1.3, 1.0, { stun: 0.2 }), SK.rally('얼음 벽', { def: 0.3, dur: 5 }, 40, 11)] },
  falconer: { name: '초원 매사냥꾼', style: 'archer', skill: '매의 눈길',
    base: { str: 6, dex: 13, int: 5, hp: 34 }, growth: { str: 1.4, dex: 3.8, int: 1.0, hp: 7 },
    outfit: '#a8764e', accent: '#e8d5a3', headgear: 'band', weapon: 'bow',
    fx: { self: { types: { hunt: 0.2, explore: 0.2 } }, party: { days: -1 } },
    acts: [SK.shot('매 화살', 'arrow', 1.0, 105, 1.0), SK.shot('매의 급강하', 'arrow', 1.3, 110, 8, { hits: 2, stun: 0.3 })],
    aideActs: [SK.shot('매 화살', 'arrow', 1.0, 105, 0.65), SK.shot('매의 급강하', 'arrow', 1.3, 110, 8, { hits: 2, stun: 0.3 })] },
  bogwitch: { name: '늪의 산파 마녀', style: 'mage', skill: '늪의 비방',
    base: { str: 3, dex: 6, int: 14, hp: 32 }, growth: { str: 0.6, dex: 1.2, int: 4.0, hp: 6.5 },
    outfit: '#3f5a3a', accent: '#b8f0b8', headgear: 'hood', weapon: 'staff',
    fx: { self: { types: { magic: 0.25, sabotage: 0.15 } } },
    acts: [SK.shot('늪의 저주', 'curse', 1.0, 85, 1.4, { dot: [0.2, 4] }), SK.shot('역병 구름', 'curse', 0.9, 85, 9, { aoe: 24, dot: [0.3, 5] })],
    aideActs: [SK.shot('늪의 저주', 'curse', 1.15, 85, 1.05, { dot: [0.2, 4] }), SK.shot('역병 구름', 'curse', 0.9, 85, 9, { aoe: 24, dot: [0.3, 5] })] },
  bountyhunter: { name: '현상금 사냥꾼', style: 'rogue', skill: '수배서',
    base: { str: 8, dex: 12, int: 6, hp: 34 }, growth: { str: 1.8, dex: 3.6, int: 1.2, hp: 7 },
    outfit: '#4a3a2a', accent: '#d9a441', headgear: 'hat', weapon: 'dagger',
    fx: { self: { types: { raid: 0.2, rescue: 0.2 } }, party: { gold: 0.1 } },
    acts: [SK.melee('현상금 칼날', 1.1, 0.8, { exec: 0.25 }), SK.shot('올가미 투척', 'dagger', 1.0, 70, 8, { stun: 1.0 })],
    aideActs: [SK.melee('현상금 칼날', 1.35, 0.8, { exec: 0.25 }), SK.shot('올가미 투척', 'dagger', 1.0, 70, 8, { stun: 1.0 })] },
  battlemonk: { name: '전투 수도사', style: 'cleric', skill: '쇠 염주의 계율',
    base: { str: 10, dex: 5, int: 10, hp: 46 }, growth: { str: 2.4, dex: 1.0, int: 2.6, hp: 10 },
    outfit: '#6b4226', accent: '#f2ecd8', headgear: 'none', weapon: 'mace',
    fx: { self: { types: { defense: 0.15 } }, party: { injury: 0.7 } },
    acts: [SK.melee('쇠 염주 일격', 1.0, 0.9, { drain: 0.3 }), SK.heal('수도원의 찬가', 1.3, 70, 10, { aoe: 30 })],
    aideActs: [SK.melee('쇠 염주 일격', 1.25, 0.9, { drain: 0.3 }), SK.heal('수도원의 찬가', 1.3, 70, 10, { aoe: 30 })] },
  harpooner: { name: '작살 사냥꾼', style: 'warrior', skill: '고래잡이의 끈기',
    base: { str: 13, dex: 8, int: 2, hp: 48 }, growth: { str: 3.6, dex: 1.6, int: 0.3, hp: 10 },
    outfit: '#1a2a4a', accent: '#c9ced6', headgear: 'band', weapon: 'sword',
    fx: { self: { types: { hunt: 0.2, escort: 0.2 } } },
    acts: [SK.melee('작살 찌르기', 1.1, 1.0), SK.shot('끌어당기는 작살', 'dagger', 1.4, 80, 8, { stun: 0.6 })],
    aideActs: [SK.melee('작살 찌르기', 1.4, 1.0), SK.shot('끌어당기는 작살', 'dagger', 1.4, 80, 8, { stun: 0.6 })] },
  runecarver: { name: '설원 룬 새김꾼', style: 'mage', skill: '룬 새김',
    base: { str: 5, dex: 5, int: 13, hp: 40 }, growth: { str: 1.0, dex: 1.0, int: 3.6, hp: 8.5 },
    outfit: '#3a4a6b', accent: '#7fd6e8', headgear: 'hood', weapon: 'staff',
    fx: { self: { types: { magic: 0.2, defense: 0.2 } }, party: { injury: 0.85 } },
    acts: [SK.shot('룬 화살', 'bolt', 1.1, 90, 1.4), SK.rally('룬 결계', { def: 0.25, stunRes: 0.5, dur: 6 }, 50, 11)],
    aideActs: [SK.shot('룬 화살', 'bolt', 1.25, 90, 1.05), SK.rally('룬 결계', { def: 0.25, stunRes: 0.5, dur: 6 }, 50, 11)] },
  alchemist: { name: '궁정 연금술사', style: 'cleric', skill: '연금 가방',
    base: { str: 4, dex: 8, int: 13, hp: 36 }, growth: { str: 0.8, dex: 1.8, int: 3.6, hp: 7.5 },
    outfit: '#5a2430', accent: '#f39c12', headgear: 'hat', weapon: 'mace',
    fx: { self: { types: { magic: 0.2, siege: 0.2 } }, party: { success: 0.03 } },
    acts: [SK.heal('치유 물약', 1.15, 70, 1.5), SK.shot('연금 폭탄', 'fire', 1.6, 90, 9, { aoe: 26 })],
    aideActs: [SK.heal('치유 물약', 1.3, 70, 1.05), SK.shot('연금 폭탄', 'fire', 1.6, 90, 9, { aoe: 26 })] },
  whiteblade: { name: '백발 검객', style: 'warrior', skill: '결투의 법도',
    base: { str: 15, dex: 10, int: 4, hp: 46 }, growth: { str: 4.0, dex: 2.2, int: 0.6, hp: 9.5 },
    outfit: '#e8e4d8', accent: '#5c606a', headgear: 'none', weapon: 'sword',
    fx: { self: { types: { battle: 0.2, hunt: 0.2, raid: 0.2 } } },
    acts: [SK.melee('백발의 일섬', 1.3, 0.9, { dash: true }), SK.melee('결투 선언', 2.0, 9, { exec: 0.5 })],
    aideActs: [SK.melee('백발의 일섬', 1.55, 0.9, { dash: true }), SK.melee('결투 선언', 2.0, 9, { exec: 0.5 })] },
  dragonhunter: { name: '잿빛 용 사냥꾼', style: 'archer', skill: '용 사냥의 기술',
    base: { str: 9, dex: 14, int: 4, hp: 38 }, growth: { str: 2.0, dex: 3.8, int: 0.6, hp: 8 },
    outfit: '#5c606a', accent: '#d6455d', headgear: 'helmet', weapon: 'bow',
    fx: { self: { types: { hunt: 0.3 } } },
    acts: [SK.shot('용뼈 볼트', 'bolt', 1.35, 110, 1.3, { pierce: 0.3 }), SK.shot('관통 사격', 'bolt', 2.0, 120, 9, { hits: 3 })],
    aideActs: [SK.shot('용뼈 볼트', 'bolt', 1.45, 110, 0.95, { pierce: 0.3 }), SK.shot('관통 사격', 'bolt', 2.0, 120, 9, { hits: 3 })] },
};
const HERO_POOL_P = {
  frostshield: { name: '서리 방벽', role: '보호 탱커', act: 1, desc: '반경 24 아군 피해 15% 대신 맞기; 기본기로 맞힌 적 1초 둔화', guard: { share: 0.15, r: 24 }, onHit: { slow: 1 } },
  falconer: { name: '매의 눈길', role: '표적 지정', act: 1, desc: '기본기로 맞힌 적 3초 받는 피해 +8%; 용병단 이동 +8%', onHit: { mark: [0.08, 3] }, aura: [{ r: 'group', spd: 0.08 }] },
  bogwitch: { name: '늪의 비방', role: '약화', desc: '반경 40 적 받는 치유 -30%, 공격 -6%', debuff: { r: 40, heal: 0.3, atk: 0.06 } },
  bountyhunter: { name: '수배서', role: '우두머리 노림', act: 1, desc: '적 우두머리를 노린다; 큰 적 피해 +15%', prefer: 'captain', vsBig: 0.15 },
  battlemonk: { name: '쇠 염주의 계율', role: '싸우는 치유사', desc: '반경 40 아군 초당 0.6% 회복; 자기 흡혈 +10%', aura: [{ r: 40, regen: 0.006 }], self: { drain: 0.1 } },
  harpooner: { name: '고래잡이의 끈기', role: '전열 끌어오기', act: 1, desc: '12초마다 반경 30 적 2초 도발; 체력 40% 이하 받는 피해 -20%', taunt: { r: 30, dur: 2, every: 12 }, lowHp: { at: 0.4, dr: 0.2 } },
  runecarver: { name: '룬 새김', role: '결계 지원', desc: '반경 40 아군 기절 저항 30%, 받는 피해 -5%', aura: [{ r: 40, stunRes: 0.3, dr: 0.05 }] },
  alchemist: { name: '연금 가방', role: '혼합 지원', desc: '반경 40 아군 받는 치유 +12%; 자기 범위 ×1.2', aura: [{ r: 40, healIn: 0.12 }], self: { aoe: 1.2 } },
  whiteblade: { name: '결투의 법도', role: '우두머리 결투', act: 1, desc: '적 우두머리를 노린다; 기절 저항 50%; 처치 시 체력 10% 회복', prefer: 'captain', self: { stunRes: 0.5 }, onKill: { heal: 0.1 } },
  dragonhunter: { name: '용 사냥의 기술', role: '큰 적 저격', act: 1, desc: '큰 적을 노린다; 큰 적 피해 +25%', prefer: 'big', vsBig: 0.25 },
};
Object.entries(HERO_POOL_P).forEach(([k, p]) => { HERO_POOL_CLASSES[k].p = p; });
Object.assign(HERO_CLASSES, HERO_POOL_CLASSES);
Object.assign(HERO_REWARDS, {
  frostshield: {
    opt: { name: '얼어붙는 반격', kind: 'fill', desc: '공격 +15%; 기본기로 맞힌 적 2초 둔화', self: { atk: 1.15 }, onHit: { slow: 2 } },
    cmd: { name: '긴배의 방패벽', desc: '용병단 받는 피해 -5%', aura: [{ r: 'group', dr: 0.05 }], types: ['defense', 'escort'] },
    own: { name: '눈보라를 버티는 자', desc: '체력 40% 이하 보호막 25% 한 번; 기절 저항 40%', lowHp: { at: 0.4, shield: 0.25 }, self: { stunRes: 0.4 } },
    up: { basic: { name: '빙철 방패 강타', fx: 'slash', dmg: 1.15, stun: 0.4 }, special: { name: '만년설의 방벽', aoe: 50, buff: { def: 0.4, dur: 6 } } },
    roll: ['defense', 'escort'],
  },
  falconer: {
    opt: { name: '바람 타는 깃촉', kind: 'spec', desc: '사거리 +12; 이동 +10%', self: { range: 12 }, opening: { dur: 90, spd: 0.1 } },
    cmd: { name: '초원의 선도', desc: '용병단 이동 +10%', aura: [{ r: 'group', spd: 0.1 }], types: ['explore', 'escort'] },
    own: { name: '매의 추격', desc: '처치 시 특기 즉시 준비; 체력 낮은 적을 노린다', prefer: 'low', onKill: { cdCut: 1 } },
    up: { basic: { name: '순풍의 매화살', dmg: 1.12, cd: 0.9 }, special: { name: '창공의 삼연격', hits: 3, stun: 0.5 } },
    roll: ['hunt', 'explore'],
  },
  bogwitch: {
    opt: { name: '스미는 독기', kind: 'spec', desc: '기본기로 맞힌 적에게 독(초당 ×0.15, 4초, 2번 쌓임)', onHit: { dot: [0.15, 4, 2] } },
    cmd: { name: '이끼차의 처방', desc: '용병단 받는 치유 +8%', aura: [{ r: 'group', healIn: 0.08 }], types: ['magic', 'sabotage'] },
    own: { name: '산파의 손길', desc: '반경 40 아군 초당 0.4% 회복', aura: [{ r: 40, regen: 0.004 }] },
    up: { basic: { name: '흑수의 맹독', dmg: 1.15, dot: [0.3, 4] }, special: { name: '짙은 안개 역병', aoe: 30, dot: [0.4, 5] } },
    roll: ['magic', 'sabotage'],
  },
  bountyhunter: {
    opt: { name: '사냥꾼의 회피술', kind: 'fill', desc: '받는 기본기 회피(범위 기본기 제외) 15%; 체력 +10%', dodge: 0.15, self: { hp: 1.1 } },
    cmd: { name: '현상금 분배', desc: '용병단 빈사 추가 피해 +6%', aura: [{ r: 'group', exec: 0.06 }], types: ['raid', 'rescue'] },
    own: { name: '지명 수배', desc: '기본기로 맞힌 적 3초 받는 피해 +10% (한 명)', onHit: { mark: [0.1, 3], one: true } },
    up: { basic: { name: '급소 추격', exec: 0.4, cd: 0.7 }, special: { name: '이중 올가미', stun: 1.5, hits: 2 } },
    roll: ['raid', 'rescue'],
  },
  battlemonk: {
    opt: { name: '구원의 반향', kind: 'spec', desc: '흡혈 +15%; 처치 시 반경 30 아군 체력 5% 회복', self: { drain: 0.15 }, onKill: { healR: { r: 30, hp: 0.05 } } },
    cmd: { name: '수도원의 절제', desc: '용병단 기절 저항 20%, 초당 0.2% 회복', aura: [{ r: 'group', stunRes: 0.2, regen: 0.002 }], types: ['defense', 'rescue'] },
    own: { name: '꺾이지 않는 고행', desc: '체력 50% 이하 공격 +25%', lowHp: { at: 0.5, atk: 0.25 } },
    up: { basic: { name: '쇠 염주 파쇄', dmg: 1.15, drain: 0.4 }, special: { name: '새벽의 성가', heal: 1.5, aoe: 36 } },
    roll: ['defense', 'rescue'],
  },
  harpooner: {
    opt: { name: '거수를 버티는 팔힘', kind: 'fill', desc: '체력 +15%; 큰 적에게 받는 피해 -10%', self: { hp: 1.15 }, aura: [{ r: 4, bigDr: 0.1 }] },
    cmd: { name: '갑판의 뱃노래', desc: '용병단 공격 +5%', aura: [{ r: 'group', atk: 0.05 }], types: ['hunt', 'escort'] },
    own: { name: '닻을 내리듯', desc: '아군이 쓰러질 때마다 받는 피해 -6% (3번)', allyDown: { dr: 0.06, max: 3 } },
    up: { basic: { name: '미늘 작살 베기', dmg: 1.25, aoe: 8 }, special: { name: '거수 포획', dmg: 1.7, stun: 0.9 } },
    roll: ['hunt', 'escort'],
  },
  runecarver: {
    opt: { name: '균열의 각인', kind: 'fill', desc: '공격 +12%; 기본기로 맞힌 적 3초 받는 피해 +8%', self: { atk: 1.12 }, onHit: { mark: [0.08, 3] } },
    cmd: { name: '겨울 수호진', desc: '용병단 받는 피해 -4%, 기절 저항 15%', aura: [{ r: 'group', dr: 0.04, stunRes: 0.15 }], types: ['magic', 'defense'] },
    own: { name: '끌끝의 집중', desc: '특기 뒤 기본기 2번 피해 ×1.25', afterSpecial: { n: 2, dmgMul: 1.25 } },
    up: { basic: { name: '빙결 룬 탄환', dmg: 1.25, cd: 1.25 }, special: { name: '불멸의 룬 결계', buff: { def: 0.35, stunRes: 0.6, dur: 7 }, aoe: 56 } },
    roll: ['magic', 'defense'],
  },
  alchemist: {
    opt: { name: '연쇄 기화', kind: 'spec', desc: '자기 범위 ×1.2; 6초마다 반경 14 폭발(공격 ×0.6)', self: { aoe: 1.2 }, every: { cd: 6, dmg: 0.6, aoe: 14 } },
    cmd: { name: '궁정 조제법', desc: '용병단 받는 치유 +10%', aura: [{ r: 'group', healIn: 0.1 }], types: ['magic', 'siege'] },
    own: { name: '긴급 응고제', desc: '체력 35% 이하 보호막 30% 한 번', ward: { at: 0.35, shield: 0.3 } },
    up: { basic: { name: '향기로운 치유 안개', heal: 1.3, aoe: 10 }, special: { name: '왕립 화염 플라스크', dmg: 1.9, aoe: 30, dot: [0.25, 4] } },
    roll: ['magic', 'siege'],
  },
  whiteblade: {
    opt: { name: '부러지지 않는 자세', kind: 'fill', desc: '체력 +15%; 체력 40% 이하 받는 피해 -25%', self: { hp: 1.15 }, lowHp: { at: 0.4, dr: 0.25 } },
    cmd: { name: '승부의 맥', desc: '용병단 공격 +5%, 빈사 추가 피해 +4%', aura: [{ r: 'group', atk: 0.05, exec: 0.04 }], types: ['battle', 'raid'] },
    own: { name: '백 번의 검흔', desc: '처치마다 공격 +6% (4번)', onKill: { atk: 0.06, max: 4 } },
    up: { basic: { name: '무영 백발섬', dmg: 1.45, cd: 0.8 }, special: { name: '일합필살', dmg: 2.4, exec: 0.7, stun: 0.5 } },
    roll: ['battle', 'raid'],
  },
  dragonhunter: {
    opt: { name: '비늘 꿰뚫기', kind: 'spec', desc: '큰 적 피해 +20%; 방어 무시 +15%', vsBig: 0.2, self: { pierce: 0.15 } },
    cmd: { name: '거수 토벌 진형', desc: '용병단 큰 적에게 받는 피해 -8%', aura: [{ r: 'group', bigDr: 0.08 }], types: ['hunt'] },
    own: { name: '초탄 필중', desc: '첫 적중 뒤 5초 용병단 공격 +30%', firstHit: { atk: 0.3, dur: 5 } },
    up: { basic: { name: '흑요석 용뼈 볼트', dmg: 1.5, pierce: 0.4 }, special: { name: '사연 관통사', dmg: 2.3, hits: 4 } },
    roll: ['hunt', 'battle'],
  },
});
// 지휘 보조(cmd)의 전투 패시브 꼴: 오라는 「용병단」 반경, 역할 문구
Object.values(HERO_REWARDS).forEach((R) => {
  R.opt.role = R.opt.role || (R.opt.kind === 'spec' ? '전용 장비 · 특화' : '전용 장비 · 보완');
  R.cmd.role = R.cmd.role || '지휘 보조';
  R.own.role = R.own.role || '개인 패시브';
  // 설명 글만 (효과는 그대로): 굴림 몫을 키에서 만들어 붙인다 — 1장 전용 옵션 roll (Game.classChain gear +10%),
  // 2장 지휘 보조 cmd (Game.heroCmdMul: 확률 판정에서만 지휘 ×1.03, cmd.types 의뢰면 +0.02, 대장 없는 출격 0.85 → noLead 또는 0.92)
  const TN = (ts) => ts.map((t) => (typeof QUEST_TYPES !== 'undefined' && QUEST_TYPES[t] ? QUEST_TYPES[t].name : t)).join('·');
  if (R.roll) { const t = `${TN(R.roll)} 의뢰에서 본인 +10%`; R.opt.desc += (R.opt.desc.split('\n').pop().length + 3 + t.length > 60 ? '\n' : ' · ') + t; }  // 한 줄 60자 넘으면 줄을 나눔
  R.cmd.desc += `\n확률 판정: 지휘 ×1.03${R.cmd.types ? ` (${TN(R.cmd.types)} ×1.05)` : ''} · 대장 없는 출격 ×0.85 → ×${R.cmd.noLead || 0.92}`;
});

// 세력 정예 부관 (§5.3): 부관 칸일 때만. 특성 의뢰 효과는 부관 칸에서 조금 강화 (ELITE_AIDE_TRAIT, 굴림·능력치 모두)
const ELITE_AIDE_P = {
  crown: { name: '왕실 근위', role: '방진·보호', act: 1, desc: '반경 24 아군 피해 15% 대신 맞기; 용병단 받는 피해 -8%', guard: { share: 0.15, r: 24 }, aura: [{ r: 'group', dr: 0.08 }] },
  north: { name: '북부 기사도', role: '버티는 전열', desc: '체력 40% 이하 받는 피해 -30%; 아군이 쓰러질 때마다 용병단 공격 +8% (3번)', lowHp: { at: 0.4, dr: 0.3 }, allyDown: { atk: 0.08, max: 3 } },
  cities: { name: '계약 전문가', role: '마무리', act: 1, desc: '처치마다 공격 +6% (3번); 체력 낮은 적을 노린다', onKill: { atk: 0.06, max: 3 }, prefer: 'low' },
  church: { name: '성광의 축복', role: '치유 지원', desc: '반경 40 아군 초당 0.8% 회복, 받는 치유 +10%', aura: [{ r: 40, regen: 0.008, healIn: 0.1 }] },
  elves: { name: '숲의 사수', role: '후열 호위', act: 1, desc: '용병단 원거리 공격 +10%; 우리 후열에 붙은 적을 노린다', aura: [{ r: 'group', atk: 0.1, ranged: true }], prefer: 'diver' },
  clans: { name: '전쟁 함성', role: '공격 오라', desc: '용병단 공격 +8%', aura: [{ r: 'group', atk: 0.08 }] },
  jarls: { name: '얼음 피', role: '둔화·기절 저항', act: 1, desc: '기본기로 맞힌 적 1초 둔화; 반경 30 아군 기절 저항 40%; 시작 6초 자기 공격 +30%', onHit: { slow: 1 }, aura: [{ r: 30, stunRes: 0.4 }], opening: { dur: 6, atk: 0.3 } },
  marsh: { name: '늪지 사냥꾼', role: '독·둔화', act: 1, desc: '기본기로 맞힌 적에게 독(초당 ×0.25, 3초); 반경 40 적 이동 -15%', onHit: { dot: [0.25, 3] }, debuff: { r: 40, spd: 0.15 } },
  corsairs: { name: '갑판 돌입', role: '후열 습격', act: 1, desc: '적 후열을 노린다; 처치 시 체력 10% 회복, 용병단 공격 +5% (6초, 3번)', prefer: 'back', onKill: { heal: 0.1, groupAtk: { atk: 0.05, dur: 6, max: 3 } } },
  khan: { name: '초원의 바람', role: '기동', desc: '용병단 이동 +15%; 시작 5초 용병단 원거리 공격 +20%', aura: [{ r: 'group', spd: 0.15 }], opening: { dur: 5, atk: 0.2, scope: 'group', ranged: true } },
};
Object.entries(ELITE_AIDE_P).forEach(([f, p]) => { ELITE_AIDE[f].p = p; });
// 정예 부관의 특성 의뢰 효과 강화 (§5.3 「지금 값 유지·조금 강화」): 왕실 근위 +20% → +30%, 북부 기사도 +5% → +8%, 전쟁 함성 +15% → +20% (전투력 곱의 비),
// 계약 전문가 보상 금화 +10% → +15% (js/contract.js). 성광의 축복·숲의 사수는 그대로
const ELITE_AIDE_TRAIT = { royalguard: 1.3 / 1.2, northknight: 1.08 / 1.05, warcry: 1.2 / 1.15 };

// 대장 강화 패시브 lead.p (§5.1). 지휘(의뢰 효과)는 그대로이고 그 위에 전투 패시브를 더한다
const CAPTAIN_P = {
  blademaster: { name: '돌격 신호', role: '돌격 선봉', desc: '처음 적을 벨 때 용병단 공격 +20% (8초); 처치마다 자기 체력 8% 회복', firstHit: { atk: 0.2, dur: 8 }, onKill: { heal: 0.08 } },
  ironwall: { name: '방진', role: '보호', act: 1, desc: '반경 24 아군 피해 25% 대신 맞기; 용병단 받는 피해 -10%', guard: { share: 0.25, r: 24 }, aura: [{ r: 'group', dr: 0.1 }] },
  tactician: { name: '전술 지휘', role: '가속·표적', act: 1, desc: '용병단 기본기·특기 대기 -10%; 기본기로 적 우두머리를 노리고, 맞힌 적은 4초 동안 받는 피해 +15%', aura: [{ r: 'group', cdr: 0.1 }], prefer: 'captain', onHit: { mark: [0.15, 4] } },
  lancer: { name: '돌파', role: '돌격', desc: '시작 6초 자기 공격 +40%; 큰 적 피해 +25%', opening: { dur: 6, atk: 0.4 }, vsBig: 0.25 },
  huntress: { name: '사냥감 지정', role: '표적·둔화', act: 1, desc: '기본기로 맞힌 적(한 번에 1명)은 6초 동안 받는 피해 +12%·이동 -30%', onHit: { mark: [0.12, 6], hobble: [0.3, 6], one: true } },
  hedgemage: { name: '실전 마법', role: '마법 지원', desc: '용병단 마법사 공격 +15%; 자기 범위 ×1.3', aura: [{ r: 'group', atk: 0.15, cls: 'mage' }], self: { aoe: 1.3 } },
  fieldmedic: { name: '야전 의술', role: '지속 치유', desc: '반경 56 아군 초당 최대 체력 1.9% 회복', aura: [{ r: 56, regen: 0.019 }] },  // was 반경 50 초당 1.5% (D5 시범 A 12-03)
  fixer: { name: '뒷거래', role: '마무리', act: 1, desc: '체력 낮은 적을 노린다; 처치 시 특기 남은 시간 -50%, 공격 +10% (4번); 자기 체력 +30%', prefer: 'low', onKill: { cdCut: 0.5, atk: 0.1, max: 4 }, self: { hp: 1.3 } },  // 체력 ×1.45 는 D10 에서 켬 0.916 으로 평평(끔만 오름) — D11 시범은 궁극기 쪽. was 공격 +8% (3번), 체력 보정 없음 (D10 12-03)
  veteran: { name: '노병의 관록', role: '버티기', desc: '아군이 쓰러질 때마다 용병단 받는 피해 -8% (3번); 용병단 기절 저항 30%, 패주 기준 ×0.8', allyDown: { dr: 0.08, max: 3 }, aura: [{ r: 'group', stunRes: 0.3 }], routMul: 0.8 },
  windhunter: { name: '사냥 신호', role: '원거리 지휘', desc: '용병단 원거리 사거리 +15, 공격 +15%; 시작 6초 용병단 공격 +15% 더; 자기 체력 +30%', self: { hp: 1.3 }, aura: [{ r: 'group', range: 15, atk: 0.15 }], opening: { dur: 6, atk: 0.15, scope: 'group' } },  // 주인 12-05 4단 상향 (영입 난이도 4단에 맞춤): 상시 공격 +15%·자기 체력 +30% 더함, 기술 1.0→1.7·0.8×4→1.3×5. 팀 지수 L20 1.10→1.75 (용살자 1.76·거인 1.72), L5 0.97→1.41, L10 1.04→1.49
  shadowlord: { name: '밤의 계약', role: '후열 침투', act: 1, desc: '적 후열을 노린다; 용병단 전원 빈사 추가 피해 +35%;\n기본기로 맞힌 적에게 독(초당 ×0.2, 3초); 자기 체력 +60%', prefer: 'back', aura: [{ r: 'group', exec: 0.35 }], onHit: { dot: [0.2, 3] }, self: { hp: 1.6 } },  // was 자기 체력 +45% (D11 시범 12-03, 켬 0.926 → 띠 0.95); was 용병단 도적 +25% (D10 12-03)
  bard: { name: '행군가', role: '사기', desc: '용병단 공격 +17%·이동 +10%; 패주 기준 ×0.8; 자기 체력 +15%', aura: [{ r: 'group', atk: 0.17, spd: 0.1 }], routMul: 0.8, self: { hp: 1.15 } },  // 체력 +15% (D10 받음 12-03); was 공격 +10% (D5 시범 B 12-03)
  beastmaster: { name: '무리의 우두머리', role: '소환', act: 1, desc: '늑대 한 마리가 늘 함께 싸운다 (오르가 체력 20%·공격 ×0.4); 큰 적 피해 +20%', summon: { n: 1, hp: 0.2, atk: 0.4 }, vsBig: 0.2 },
  runesmith: { name: '룬 각인', role: '보호막', desc: '용병단 전원 시작 보호막(최대 체력 12%); 자기 방어 +15%', opening: { shield: 0.12, scope: 'group' }, self: { def: 1.15 } },
  pilgrim: { name: '순례의 맹세', role: '지속 치유', desc: '반경 56 아군 초당 최대 체력 1.8% 회복, 기절 저항 40%', aura: [{ r: 56, regen: 0.018, stunRes: 0.4 }] },  // was 반경 40 초당 1% (D5 시범 B 12-03)
  spellblade: { name: '마력 공명', role: '흡혈 연격', desc: '자기 흡혈 15%; 특기 뒤 기본기 3번 ×1.5', self: { drain: 0.15 }, afterSpecial: { n: 3, dmgMul: 1.5 } },
  saintknight: { name: '빛의 가호', role: '보호', desc: '반경 50 아군 받는 피해 -12%; 아군이 체력 30% 이하가 되면 보호막 15% (아군마다 한 번)', aura: [{ r: 50, dr: 0.12 }], ward: { at: 0.3, shield: 0.15 } },
  hexer: { name: '저주 거래', role: '약화', desc: '반경 60 적 공격 -12%; 기본기로 맞힌 적은 4초 동안 받는 피해 +10%', debuff: { r: 60, atk: 0.12 }, onHit: { mark: [0.1, 4] } },
  liberator: { name: '쇠사슬을 끊은 자', role: '기절 저항', desc: '용병단 기절 저항 50%; 기절에서 풀린 아군 3.2초 공격 +35%', aura: [{ r: 'group', stunRes: 0.5 }], unstun: { atk: 0.35, dur: 3.2 } },  // was 3초 공격 +30% (D6 시범 12-03)
  admiral: { name: '함포 엄호', role: '포격 지원', act: 1, desc: '8초마다 가장 밀집한 적에게 포탄 ×0.9 범위 20; 용병단 원거리 사거리 +10', every: { cd: 8, dmg: 0.9, aoe: 20 }, aura: [{ r: 'group', range: 10 }] },  // was 포탄 ×0.8 (D8 시범 12-03)
  elfwarden: { name: '숲의 수호대', role: '후열 보호', desc: '용병단 후열(원거리·치유사) 받는 피해 -20%; 용병단 궁수 공격 +12%', aura: [{ r: 'group', dr: 0.2, back: true }, { r: 'group', atk: 0.12, cls: 'archer' }] },
  warlord: { name: '군세 통솔', role: '공포', desc: '시작 10초 용병단 공격 +18%; 처치마다 반경 60 적 공격 -5% (5번)', opening: { dur: 10, atk: 0.18, scope: 'group' }, onKill: { fear: { r: 60, atk: 0.05, max: 5 } } },  // was 공격 +15% (D6 시범 12-03)
  khan: { name: '기마 궁술', role: '기동·후열 사격', act: 1, desc: '시작 5초 용병단 이동 +30%; 적 후열을 노린다', opening: { dur: 5, spd: 0.3, scope: 'group' }, prefer: 'back' },
  siegemaster: { name: '공성 설계', role: '장갑 파괴', desc: '큰 적 피해 +30%; 자기 사거리 +20, 방어 무시 +30%', vsBig: 0.3, self: { range: 20, pierce: 0.3 } },
  inquisitorlord: { name: '심문', role: '적 치유 끊기', desc: '반경 60 적 받는 치유 -30%; 자기 치유를 받은 아군 3초 받는 피해 -10%', debuff: { r: 60, heal: 0.3 }, healBuff: { dr: 0.1, dur: 3 } },
  pirateking: { name: '붉은 돛', role: '약탈 연쇄', desc: '처치 시 자기 공격 +8% (5번), 반경 50 아군 체력 8% 회복; 자기 체력 +70%', onKill: { atk: 0.08, max: 5, healR: { r: 50, hp: 0.08 } }, self: { hp: 1.7 } },  // D14 확정 12-03 (다섯 표본 모두 통과: 갭 ≤ 25.71·압도 ≤ 22%, n160 1.002). D13 검토 시범: ×1.6 은 셋째 묶음 압도 24.7%·옛 갭 +29.73 이 한 판 안쪽 — ×1.7 은 자기 빌드 판정으로 세 묶음 갭 ≤25.7·압도 ≤22%, 팀 0.973 (D14 정식 확인). was ×1.6 (D12); 자기 체력 +45% (D11 시범 12-03, 켬 0.933 → 띠 0.95); 반경 40·5% (D10 12-03)
  frostjarl: { name: '겨울의 방벽', role: '둔화 전열', desc: '자기 방어 +20%; 반경 30 적 이동 -20%·공격 -8%', self: { def: 1.2 }, debuff: { r: 30, spd: 0.2, atk: 0.08 } },
  dragonslayer: { name: '용의 목을 벤 자', role: '거대 적 사냥', desc: '큰 적 피해 +35%; 용병단이 큰 적에게 받는 피해 -20%', vsBig: 0.35, aura: [{ r: 'group', bigDr: 0.2 }] },
  demonhunter: { name: '퇴마의 인장', role: '괴물 사냥', desc: '큰 적·괴물 피해 +20%; 기본기로 맞힌 적은 3초 동안 받는 치유 -40%; 자기 체력 +30%', vsBig: 0.2, vsMon: 0.2, onHit: { antiheal: [0.4, 3] }, self: { hp: 1.3 } },
  archmagus: { name: '대현자의 가르침', role: '마법 지원', desc: '용병단 마법사 범위 ×1.25·공격 +10%; 자기 사거리 +20', aura: [{ r: 'group', aoe: 1.25, atk: 0.1, cls: 'mage' }], self: { range: 20 } },
  lightbearer: { name: '새벽의 약속', role: '지속 치유', desc: '반경 50 아군 초당 1.5% 회복, 받는 치유 +15%', aura: [{ r: 50, regen: 0.015, healIn: 0.15 }] },
  shadowqueen: { name: '밤의 지배', role: '은신 연쇄', act: 1, desc: '처치 시 특기 즉시 준비; 시작 4초 은신; 자기 체력 +35%', onKill: { cdReset: true }, stealth: 4, self: { hp: 1.35 } },  // D12 받음 12-03, D13 확정: 1.25 는 새 묶음 켬 하락, 1.35 는 자기 빌드 판정으로 세 묶음 통과·일인군단 L20 1.838/1.127/1.004 — 단독 켬 1.00 넘음은 주인 참고 표시(문 아님). D11 시범 12-03: 갭 +35.2/+36.9 는 켬 팔이 이미 98% 라 궁극기를 깎아서는 못 줄인다(켬 1 SE 넘게 깎임·4단 1.70 위협, 독립 검토) — 끔 팔(0.709)을 올림. was 체력 보정 없음
  titan: { name: '거인의 위압', role: '거대 전열', desc: '자기 체력 +20%, 기절 면역; 체력 40% 이하 받는 피해 -30%; 반경 30 적 공격 -10%', self: { hp: 1.2, stunImm: true }, lowHp: { at: 0.4, dr: 0.3 }, debuff: { r: 30, atk: 0.1 } },
  // ── 갈림길 3:3 새 대장 (4, 주인 12-03) ── 팀 지수는 tools/sim/measure/d13-team-kit.cjs <key> balanced 20 160 (대조 0.9976 으로 나눔, 12-03 검토 반영)
  purifier: { name: '꺼지지 않는 불', role: '화상 누적', act: 1, desc: '가장 밀집한 적 무리를 노린다;\n기본기로 맞힌 적에게 화상(초당 ×0.3, 4초, 3번까지 쌓임); 자기 범위 ×1.2', prefer: 'cluster', onHit: { dot: [0.3, 4, 3] }, self: { aoe: 1.2 } },  // 새 3단 12-03: 원소술사 노림 + 독술사 맹독 + 대마법사 범위
  censer: { name: '성향 연막', role: '회피·연막 교란', act: 1, desc: '받는 기본기(범위 기본기 제외)를 25% 확률로 피한다; 기본기로 맞힌 적은 3초 동안 공격 -15%;\n반경 24 아군이 체력 35% 이하가 되면 연막을 친다.\n그 자리 반경 24 적은 3초 동안 기본기 빗나감 50% (10초에 한 번);\n자기 체력 +25%', dodge: 0.25, onHit: { weaken: [0.15, 3] }, smoke: { r: 24, at: 0.35, miss: 0.5, dur: 3, every: 10 }, self: { hp: 1.25 } },  // 새 2단 12-03: 환영(phantom)·밀수꾼(smuggler) 대장판 + 해적왕식 체력 (검토 12-03: 체력 +40% → +25%, 팀 1.38 → 1.10 의 일부)
  mooncaller: { name: '달빛 축복', role: '지속 치유·보호', desc: '반경 50 아군 초당 최대 체력 1% 회복; 자기 치유를 받은 아군 3초 받는 피해 -10%', aura: [{ r: 50, regen: 0.01 }], healBuff: { dr: 0.1, dur: 3 } },  // 새 2단 12-03: 대심문관 healBuff 그대로, 적 치유 끊기 대신 약한 재생
  rootkeeper: { name: '천 년의 나이테', role: '재생 전열', desc: '자기 방어 +10%; 반경 30 적 이동 -20%·공격 -6%;\n반경 40 아군 초당 최대 체력 0.4% 회복', self: { def: 1.1 }, debuff: { r: 30, spd: 0.2, atk: 0.06 }, aura: [{ r: 40, regen: 0.004 }] },  // 새 2단 12-03: 서리 영주 둔화 전열 + 작은 재생 (방어 +20% 대신 +10%). 검토 12-03: 첫 안(체력 +20%·재생 0.8%)은 팀 1.32 → 지금 1.158
  // ── 교단 대장 둘 더 (12-04) ── 리드 예비 측정 d13-team-kit <key> balanced 20 160 ÷ 0.9976 (plan §22)
  crusader: { name: '성전의 맹세', role: '수호 전열·사기', desc: '반경 40 아군 받는 피해 -10%; 처치 시 용병단 공격 +6% (8초, 3번)', aura: [{ r: 40, dr: 0.1 }], onKill: { groupAtk: { atk: 0.06, dur: 8, max: 3 } } },  // 새 3단 12-04: 성광 기사 보호 오라 + 갑판 돌입(해적 부관) 처치 사기. 끔 1.275 / 켬 1.371 (n160). 자기 방어 +15% 를 더한 첫 안은 궁극기 없이 끔 1.325 — 뺌
  arbalest: { name: '샘의 축복', role: '원거리 지원·재생', desc: '용병단 원거리 공격 +8%; 반경 40 아군 초당 최대 체력 0.4% 회복; 자기 사거리 +10', aura: [{ r: 'group', atk: 0.08, ranged: true }, { r: 40, regen: 0.004 }], self: { range: 10 } },  // 새 2단 12-04: 숲의 사수(엘프 부관) 원거리 오라를 조금 작게 + 뿌리지기 재생 0.4%. 끔 0.978 / 켬 1.125 (n160). 첫 안(+10%·재생 0.5%·사거리 +15·기본기 ×1.6)은 켬 1.26
};
Object.entries(CAPTAIN_P).forEach(([k, p]) => { CAPTAIN_CLASSES[k].lead.p = p; });

// ───────── 대장 궁극기 (5인 용병대 P3, 설계안 §3·§4·§5.1 — 주인 12-02 「전투에 한번만 발동되는 강력한 액티브 스킬(조건 충족시 발동)」) ─────────
// 대장 키트의 skills[] 밖에 둔다 (쿨 루프·unitRates·기호 보기의 특기 감지가 그대로). 전투당 한 번, 조건(trig)이 맞고 목표가 있으면 터진다.
// trig: 조건 목록 — 하나라도 맞으면 (OR). ['and', 조건, 조건 …] 은 모두 맞아야 (AND — 첫 조건의 목표를 쓴다), ['or', 조건, …] 은 그 안에서 하나라도. 엔진(js/battle.js ultCheck)이 0.25초(5틱)마다,
// 그리고 특기를 쓰기 직전에 본다. fb: 「또는 자기 체력 35% 이하」 대신 조건 — 조건이 드문 6명(창기병·해결사·대심문관·해적왕·용살자·마귀 사냥꾼)만 (§4.1).
// fx: 엔진의 동작 이름(ULT_FX). 나머지 수는 그 동작이 읽는다 — 숫자만 바꿔 다시 맞춘다 (GPT D3·D4, 코드 수정 없이).
// cat: §6 굴림 대응 계열 — D 피해 · C 제압 · P 보호 · R 부활 · B 강화. fire: 예상(js/stats.js ultCal)의 발동 확률 — 백중 이하에서 잰 값 (아래 「압박」 주석, D4 가 다시 잰다).
// Lv20 각성: 피해·치유·보호막·지속 피해·버프 크기 ×ULT_TUNE.awaken (Q6, 지속 시간·기절 길이는 그대로).
// 약한 대장(GPT D2 kit_sweep 0.62~0.95: 해결사·해적왕·그림자 두목·밤의 여왕·음유 검객·마검사·전쟁군주·칸·창기병·철벽 수호자)은 문서 범위의 위쪽 — was 가 문서 값 (화면에는 안 나온다)
const ULT_TUNE = {
  awaken: 1.25,          // Lv20 각성 (Q6)
  fbHp: 0.35,            // 대신 조건 「자기 체력 35% 이하」 (표의 fb 가 1 보다 작으면 그 값 — 약한 대장 셋(창기병·해결사·해적왕)은 45%)
  tbK: 0.9,              // 봉인의 속삭임 부장(이름 있는 대장)이 적일 때 궁극기를 쓰는 대신 능력치 배율 × (Q7 — 편승 영웅은 그대로)
  outnumbered: [1.3, 2], // 「수로 밀리면」: 적 서 있는 수 ≥ 우리 × 1.3 이고 2명 이상 많을 때
  castWindow: 0.5,       // 「적 마법사·치유사가 특기를 쓰면」: 그 뒤 이 초 안
  stunWindow: 0.5,       // 「자기가 기절당하면」: 기절이 걸린(면역으로 막았어도) 뒤 이 초 안
  on: true,              // false: 전투 엔진이 궁극기를 쓰지 않는다 (측정의 켬/끔 — 굴림 대응·예상은 그대로)
};
// 「압박」 조건 (P3 빠른 점검 뒤, 해석): 위치·흐름만 보는 조건(둘러싸임·모임·사거리 안·처치 수 …)은 쉬운 싸움에서도 늘 맞아, 문서 조건 그대로는
// 33명 평균 발동률 백중 이하 81%·우세 75%·압도 61% 였고 14명은 압도에서도 90% 넘게 터졌다 (봇이 보낸 전투 392개 × 대장 33명, scratch ultband).
// 그런 조건에는 「단, 아군 누군가 체력 50% 이하일 때」(근접 몸싸움형은 자기 체력 75%)를 AND 로 붙인다 → 80% · 68% · 24%
// (주인 Q6 「쉬운 싸움에선 안 나올 수 있다」). 「큰 적」은 보스·큰 괴물·이름 있는 적장만 (js/battle.js isHuge — §4.1 이 드문 조건으로 본 것).
// 문서의 「적 우두머리·큰 적」(창기병·해결사·용살자)은 큰 적 갈래는 그대로, 무리 우두머리 갈래(leaderNear·leaderLow — 무리마다 있어 늘 맞는다)는
// 더 센 압박 「아군 2명이 체력 50% 이하」(ULT_PRESS_LEAD)를 붙여 둘 다 둔다 — ULT_PRESS 였으면 압도 발동률 29·30·23% → 46·43·40%, 이것은 31·31·25% (봇 전투 392개 바꿔 끼우기)
const ULT_PRESS_LEAD = ['allyLowN', 2, 0.5];
// 문은 이 한 값(ULT_KNOBS.press)으로 다시 맞춘다. fire 는 같은 측정의 백중 이하 발동률 (0.05 단위 — D5 후보 2 부터는 예상 맞춤값)
const ULT_PRESS = ['allyLow', 0.5];
// D4 조정 (2026-12-02, GPT D4 「먼저 해볼 것」 묶음을 표에 굳힘): 해결사·숲지기·검귀·그림자 두목·노병·마검사·해방자·공성 기술자·전쟁군주.
// 각 안은 GPT 가 따로 잰 것이고 합산은 미측정 — P3 재측정에서 다시 본다. fire(예상 발동률)는 D4 때 P3 값 그대로였고, D5 후보 2 로 다시 맞췄다 (아래 주석에 이전 fire). 이전 값은 was
// D5 예상 재보정 후보 2 (2026-12-03, GPT-QA D5-company5-combined-check): fire 33명을 다시 맞춘 값으로 (예상 js/stats.js ultCal 의 입력일 뿐 — 전투 발동 조건 trig 은 그대로).
// 이전 fire (P3 값): admiral 1, archmagus 0.8, bard 0.55, beastmaster 0.9, blademaster 0.7, demonhunter 0.3, dragonslayer 0.95, elfwarden 0.85, fieldmedic 0.75, fixer 1, frostjarl 0.65, hedgemage 0.95, hexer 0.5, huntress 1, inquisitorlord 0.8, ironwall 0.7, khan 0.95, lancer 1, liberator 0.35, lightbearer 0.7, pilgrim 0.65, pirateking 1, runesmith 0.95, saintknight 0.95, shadowlord 0.45, shadowqueen 0.95, siegemaster 1, spellblade 0.9, tactician 0.55, titan 0.95, veteran 0.95, warlord 0.9, windhunter 0.65
const CAPTAIN_ULT = {
  // ── 창설 후보 ──
  blademaster: { name: '검귀난무', cat: 'D', fire: 0.4032, trig: [['and', ['foesNear', 3, 30], ['selfHp', 0.75]]], fx: 'spin', n: 5, every: 0.4, dmg: 1.12, aoe: 30, drain: 0.2, imm: 2,
    desc: '제자리 회전베기 5번(0.4초 간격) 범위 30 ×1.12, 그동안 흡혈 20%·기절 면역', was: 'P3 ×1.2 (D4 조정 12-02)' },
  ironwall: { name: '불락의 성채', cat: 'P', fire: 0.6434, trig: [['allyLowN', 2, 0.5]], fx: 'bastion', r: 50, dur: 6, dr: 0.6, endR: 30, endStun: 0.8,
    desc: '6초 도발(반경 50 적이 자기만 노림)·자기 받는 피해 -60%, 끝날 때 반경 30 기절 0.8초', was: '문서 -50%·0.6초' },
  tactician: { name: '필승의 포진', cat: 'B', fire: 0.537, trig: [['outnumbered']], fx: 'formation', cdr: 0.25, dur: 6,
    desc: '용병단 기본기·특기 대기 -25% (6초), 대장·부관 특기 즉시 준비' },
  lancer: { name: '창기병의 돌격', cat: 'D', fire: 0.8137, fb: 0.45, trig: [['bigNear', 120], ['and', ['leaderNear', 120], ULT_PRESS_LEAD]], fx: 'charge', path: 5, width: 14, pathDmg: 2.5, pathStun: 1.0, dmg: 4.0,
    desc: '그 대상까지 일직선 돌격 — 지나는 적 최대 5명 ×2.5 기절 1초, 대상 ×4.0', was: '문서 ×2.2·×3.5' },
  huntress: { name: '사냥터 봉쇄', cat: 'C', fire: 0.9545, trig: [['and', ['cluster', 3, 24], ULT_PRESS]], fx: 'trapfield', r: 40, n: 5, every: 1, stun: 0.5, mark: 0.25,
    desc: '그 자리에 덫밭(범위 40, 5초): 안의 적 1초마다 기절 0.5초·받는 피해 +25%' },
  hedgemage: { name: '뇌운 소환', cat: 'D', fire: 0.944, trig: [['and', ['ownSpecialHit', 3], ULT_PRESS]], fx: 'storm', n: 4, every: 0.6, hits: 3, dmg: 1.2, stun: 0.4,
    desc: '0.6초 간격 4번, 무작위 적 3명에게 낙뢰 ×1.2 기절 0.4초' },
  fieldmedic: { name: '야전 수술', cat: 'R', fire: 0.6086, trig: [['down', 1]], fx: 'surgery', hp: 0.4, heals: 2, heal: 2.0,
    desc: '쓰러진 아군을 체력 40%로 일으키고 (부활 상한 안에서), 가장 다친 아군 2명 치유 ×2.0' },
  fixer: { name: '청부 완료', cat: 'D', fire: 0.8841, fb: 0.35, trig: [['bigLow', 0.5], ['and', ['leaderLow', 0.5], ULT_PRESS_LEAD]], fx: 'contract', dmg: 4.5, exec: 1.0, n: 3, dmg2: 2.7,
    desc: '그 대상에게 순간 이동해 ×4.5 (빈사 +100%), 이어 체력이 가장 낮은 적 3명 ×2.7', was: 'D12 검토 12-03 시범: 뒤따르는 일격 2→3명 (×4.5 첫 일격은 대개 적장에 꽂혀 빈사 보너스가 거의 안 붙음 — dmg 축은 +0.5 당 약 +0.01; n3 팀 0.970, 두 묶음 갭 +20.5/+21.1, 압도 그대로); D11 시범 12-03 켬 0.917 → 띠 0.95, 갭 +15 여유 (이전 ×4.0); D10 12-03 (이전 fb 0.45); P3 ×3.5·×2.4 (D4 조정 12-02); 문서 ×3.0·×2.0' },
  veteran: { name: '서른 번의 전쟁', cat: 'P', fire: 0.7887, trig: [['selfHp', 0.4]], fx: 'undying', dur: 4.5, r: 50, heal: 0.65,
    desc: '4.5초 동안 용병단 누구도 쓰러지지 않음 (체력 1에서 버팀), 끝날 때 반경 50 치유 ×0.65', was: 'P3 6초·×0.8 (D4 조정 12-02)' },
  // ── 초반 갈래 ──
  windhunter: { name: '폭풍의 눈', cat: 'D', fire: 0.6125, trig: [['and', ['or', ['foesDown', 0.5], ['foeFlee']], ULT_PRESS]], fx: 'volley', n: 10, every: 0.2, dmg: 1.1,
    desc: '2초 동안 화살 10발 — 달아나는 적·체력 낮은 적 먼저 ×1.1' },
  shadowlord: { name: '밤의 청산', cat: 'D', fire: 0.8624, trig: [['and', ['foeLow', 2, 0.55], ['allyLowN', 2, 0.5]]], fx: 'nightpurge', r: 50, dot: 0.48, dur: 6, antiheal: 0.5,
    desc: '반경 50 적 전원 독 (초당 ×0.48, 6초) + 받는 치유 -50%', was: 'D10 12-03 (이전 압박 아군 누군가 45%); P3 초당 ×0.6, 조건 적 3명 50%·압박 50% (D4 조정 12-02); 문서 ×0.5' },
  bard: { name: '영웅의 발라드', cat: 'B', fire: 0.3906, trig: [['down', 1]], fx: 'ballad', dur: 10, atk: 0.3, spd: 0.2, per: 0.1,
    desc: '10초 동안 용병단 패주 안 함 + 공격 +30%·이동 +20%, 쓰러진 아군 1명마다 공격 +10% 더', was: '문서 +25%' },
  beastmaster: { name: '늑대 왕의 사냥', cat: 'C', fire: 0.8543, trig: [['and', ['foesNear', 1, 30], ['selfHp', 0.75]]], fx: 'wolves', n: 2, hp: 0.25, atk: 0.5, dur: 8, pounce: 0.5,
    desc: '늑대 2마리를 더 풀기 (8초, 각 체력 25%·공격 ×0.5), 첫 덮침 기절 0.5초' },
  runesmith: { name: '대룬 각인', cat: 'P', fire: 0.9049, trig: [['allyLow', 0.4, 'melee']], fx: 'runecircle', r: 40, dur: 8, dr: 0.3, foeAtk: 0.25,
    desc: '그 자리에 룬 진 (범위 40, 8초): 안의 아군 받는 피해 -30%·기절 면역, 안의 적 공격 -25%' },
  pilgrim: { name: '맨발의 행진', cat: 'P', fire: 0.5021, trig: [['selfHp', 0.5]], fx: 'sanctuary', r: 40, n: 6, every: 1, dmg: 0.5, regen: 0.03,
    desc: '6초 동안 걷는 성역 (반경 40): 적 초당 ×0.5, 아군 초당 최대 체력 3% 회복' },
  // ── 중반 1 ──
  spellblade: { name: '마검 해방', cat: 'D', fire: 0.8965, trig: [['and', ['leaderNear', 40], ['allyLow', 0.45]]], fx: 'unleash', dur: 7, mul: 1.75, range: 40, aoe: 14,
    desc: '7초 변신 — 기본기 ×1.75, 검기 사거리 40·범위 14', was: 'D11 받음 12-03 압박 40%→45% (두 묶음 모두 문 통과, 팀 0.965); D10 시범 12-03 압도 26.9% → 압박 50%→40%, ×1.6 되돌림; D9 시범 12-03 (×1.6); P3 8초·×2.0 (D4 조정 12-02); 문서 ×1.8, 조건 30' },
  saintknight: { name: '성광 강림', cat: 'P', fire: 0.8529, trig: [['allyLow', 0.3]], fx: 'descent', shield: 0.35, dur: 5, r: 60, heal: 1.0,
    desc: '용병단 보호막 최대 체력 35% (5초) + 범위 60 치유 ×1.0' },
  hexer: { name: '대역병', cat: 'C', fire: 0.5855, trig: [['marked', 2]], fx: 'plague', vuln: 0.2, antiheal: 0.6, dur: 8,
    desc: '적 전원에게 퍼짐: 받는 피해 +20%·받는 치유 -60% (8초)' },
  liberator: { name: '쇠사슬의 해방', cat: 'B', fire: 0.6488, trig: [['and', ['allyStunned'], ['allyLow', 0.75]], ['and', ['foesNear', 3, 35, 1], ['allyLow', 0.44]]], fx: 'unchain', imm: 8, aoe: 22, dmg: 2.05, stun: 0.8,
    desc: '아군 전원 기절 해제 + 8초 기절 면역, 자기 주변 범위 22 ×2.05 기절 0.8초', was: 'P3 조건 아군 기절 (단, 압박 50%)만 (D4 조정 12-02); D6 시범 12-03 (이전 aoe 20·dmg 2.0)' },
  admiral: { name: '함대 일제 포격', cat: 'D', fire: 0.97, trig: [['and', ['cluster', 3, 28, 70], ['allyLow', 0.2]]], fx: 'barrage', n: 3, every: 0.7, aoe: 26, dmg: 1.3, stun: 0.3,
    desc: '0.7초 간격 3번, 그때마다 가장 밀집한 곳 범위 26 ×1.3 기절 0.3초', was: 'D12 받음 12-03 압박 25%→20% (×1.3 그대로; 두 묶음 모두 통과하는 유일한 점, 옛 묶음 갭·켬 하락이 한 판 안쪽 — 경계); D11 시범 12-03 압박 30%→25% (×1.3 그대로; 30% 는 두 묶음 모두 문 못 넘음, 25% 는 새 묶음 통과·옛 묶음 갭 +30.4); D10 시범 12-03 ×1.15 는 켬 −10%p 로 되돌림, 압박 35%→30%; D9 시범 12-03 (×1.15); D8 시범 12-03 (이전 aoe 28·dmg 1.6·stun 0.4, 압박 allyLow 0.5)' },
  elfwarden: { name: '세계수의 분노', cat: 'C', fire: 0.7691, trig: [['and', ['diver'], ['allyLow', 0.55]]], was: 'P3 조건 후열에 붙으면만 (D4 조정 12-02)', fx: 'roots', r: 30, root: 2, dmg: 1.5, dur: 6, dr: 0.25,
    desc: '우리 후열 주변 반경 30 적 전원 뿌리 묶기 2초 ×1.5 + 6초 숲 결계 (후열 받는 피해 -25%)' },
  // ── 중반 2 ──
  warlord: { name: '정복자의 함성', cat: 'C', fire: 0.7458, trig: [['and', ['foesDown', 2], ['allyLowN', 2, 0.6]]], fx: 'conquer', r: 70, fear: 1.25, dur: 5, rout: 1.1,
    desc: '반경 70 적 공포 1.25초 (행동 못 함) + 5초 동안 적 패주 기준 +10%', was: 'P3 2.5초·8초·+25%, 압박 아군 1명 50% (D4 조정 12-02); 문서 2초·+20%, 조건은 우리 편이 쓰러뜨린 수; D6 시범 12-03 (이전 fear 1.3·rout 1.12)' },
  khan: { name: '천호의 선회 사격', cat: 'D', fire: 0.9479, trig: [['and', ['foesNear', 2, 40, 1], ['allyLow', 0.35]]], fx: 'circle', dur: 4, spd: 0.6, n: 8, every: 0.5, shots: 2, dmg: 0.8,
    desc: '4초 말 위 선회 (이동 +60%), 0.5초마다 화살 2발 ×0.8', was: 'D12 받음 12-03 압박 40%→35% (0.4 는 새 묶음 켬 하락 −6.25/SE 6.17, 압도 13.9/18.6%); D11 시범 12-03 새 묶음 압도 30.0% 가 ×0.75–0.85 모두 같아 압박을 좁힘 (아군 누군가 50%→40%); D10 시범 12-03 갭 +31.9 (이전 ×0.85); D9 시범 12-03 (이전 ×0.95); 문서 ×0.8' },
  siegemaster: { name: '대공성 포격', cat: 'D', fire: 0.921, trig: [['and', ['monBig', 200], ['allyLow', 0.6]], ['and', ['cluster', 4, 30], ['allyLow', 0.45]]], fx: 'siege', range: 200, aoe: 40, dmg: 2.1, dmg2: 0.9, delay: 2,
    desc: '사거리 200 범위 40 ×2.1 방어 무시, 2초 뒤 같은 곳 ×0.9', was: 'P3 ×3.0·×1.5, 큰 적 조건에 압박 없음·모임 압박 50% (D4 조정 12-02)' },
  inquisitorlord: { name: '화형 선고', cat: 'C', fire: 0.6571, fb: 1, trig: [['and', ['enemyCast'], ['allyLow', 0.4]]], fx: 'pyre', dmg: 3.0, silence: 6, aoe: 30, dmg2: 1.0, r: 50, heal: 0.8,
    desc: '그 시전자(없으면 가장 가까운 적)에게 신성 ×3.0 + 침묵 6초,\n주변 반경 30 ×1.0,\n자기 주변 반경 50 아군 치유 ×0.8' },
  pirateking: { name: '약탈의 밤', cat: 'B', fire: 0.9436, fb: 0.45, trig: [['and', ['leaderDown'], ULT_PRESS]], fx: 'plunder', dur: 7, heal: 0.2, atk: 0.25,
    desc: '7초 동안 용병단이 처치할 때마다 그 아군 체력 20% 회복·특기 즉시 준비, 용병단 공격 +25%', was: 'D11 시범 12-03 새 묶음 갭 +30.6 (이전 8초); D10 12-03 (이전 10초); 문서 8초·+20%' },
  frostjarl: { name: '영원한 겨울', cat: 'C', fire: 0.5332, trig: [['and', ['foesNear', 4, 40, 1], ['selfHp', 0.75]]], fx: 'winter', r: 60, stun: 1.5, slow: 6, dmg: 1.2,
    desc: '반경 60 적 기절 1.5초 + 6초 둔화 + ×1.2' },
  // ── 후반 ──
  dragonslayer: { name: '용살의 일격', cat: 'D', fire: 0.8535, fb: 1, trig: [['bigLow', 0.5], ['and', ['leaderLow', 0.5], ULT_PRESS_LEAD]], fx: 'leap', dmg: 6.0, exec: 1.5, stun: 1.5,
    desc: '그 대상에게 도약해 ×6.0 (빈사 +150%) 기절 1.5초' },
  demonhunter: { name: '퇴마 결계', cat: 'C', fire: 0.2377, fb: 1, trig: [['and', ['monsters', 3], ULT_PRESS]], fx: 'exorcism', r: 60, stun: 1.0, dur: 6, vuln: 0.25, vulnMon: 0.4,
    desc: '반경 60 적 기절 1초 + 6초 받는 피해 +25% (괴물·큰 적 +40%), 결계 안 아군 기절 면역' },
  archmagus: { name: '별의 붕괴', cat: 'D', fire: 0.6897, trig: [['and', ['inRange', 6], ULT_PRESS]], fx: 'collapse', dmg: 0.9, stun: 0.6,
    desc: '전장의 적 전원 ×0.9 + 기절 0.6초' },
  lightbearer: { name: '새벽의 부활', cat: 'R', fire: 0.6032, trig: [['down', 1]], fx: 'dawn', hp: 0.35, r: 60, heal: 2.0,
    desc: '쓰러진 용병단 아군 전원을 체력 35%로 (부활 상한 안에서) + 범위 60 치유 ×2.0' },
  shadowqueen: { name: '영원한 밤', cat: 'D', fire: 0.9235, trig: [['and', ['kills', 3], ['allyLowN', 2, 0.5]], ['selfHp', 0.35]], fx: 'eternalnight', dur: 6, miss: 0.3, mul: 2.5,
    desc: '6초 은신 (목표가 되지 않음) + 적 전원 빗나감 30% + 그동안 기본기 ×2.5', was: '문서 5초·×2.0' },
  titan: { name: '대지 분쇄', cat: 'D', fire: 0.9133, trig: [['and', ['selfStunned'], ['selfHp', 0.8]], ['selfHp', 0.5]], fx: 'quake', aoe: 45, dmg: 2.8, stun: 1.5, dmg2: 1.4, delay: 1, imm: 8,
    // 거인의 피는 패시브로 기절 면역이라 「자기가 기절당하면」은 기절이 걸리려는 순간(면역으로 막아도)을 센다 (해석)
    desc: '범위 45 ×2.8 기절 1.5초, 1초 뒤 여진 ×1.4 + 자기 8초 기절 면역' },
  // ── 갈림길 3:3 새 대장 (4, 주인 12-03) — fx 는 모두 있는 것을 다시 씀 (새 레시피 없음), fire 는 가값 (GPT 재보정) ──
  purifier: { name: '심판의 불기둥', cat: 'D', fire: 0.723, trig: [['and', ['cluster', 3, 30], ['allyLow', 0.3]]], fx: 'siege', range: 160, aoe: 40, dmg: 2.8, dmg2: 1.6, delay: 1.5,
    desc: '사거리 160 범위 40 ×2.8 방어 무시, 1.5초 뒤 같은 자리 불길 ×1.6', was: '새 3단 12-03 (갈림길 3:3): 공성 기술자 「대공성 포격」 fx·모임 갈래 (위치 조건이라 ULT_PRESS). 첫 안 적 4명 모임·범위 36 ×1.9/×1.1 은 160판 중 5판만 발동(팀 0.88) — 검토 12-03: 3명 모임·범위 40 ×2.8/×1.6 (발동 307/320, 팀 1.326). fire 0.92 는 공성 기술자·떠돌이 마법사 꼴 가값 — GPT 재보정 — D18 받음 12-04: 압박 아군 50% → 30% (압도 발동 옛/새 35.4/37.5% → 20.7/25.0%, 팀 1.267/1.281, 새 묶음 갭 +35.09%p 는 지금 조건과 같은 값 — 한 판, 지켜봄), fire 0.723' },
  censer: { name: '향로의 장막', cat: 'D', fire: 0.65, trig: [['and', ['foesNear', 3, 30], ['allyLowN', 2, 0.5]], ['and', ['selfHp', 0.35], ULT_PRESS]], fx: 'eternalnight', dur: 3.5, miss: 0.2, mul: 1.2,
    desc: '3.5초 은신 (목표가 되지 않음) + 적 전원 기본기 빗나감 20% + 그동안 기본기 ×1.2', was: '새 2단 12-03 (갈림길 3:3): 밤의 여왕 「영원한 밤」 fx 를 2단 크기로, 둘러싸임 갈래에 ULT_PRESS_LEAD 꼴 압박. 첫 안(보호 P, 압박 없는 자기 체력 40% 갈래, 4.5초·빗나감 30%·×1.6)은 160판 중 159판 발동·팀 1.38 — 검토 12-03: 밤의 여왕과 같은 D, 자기 체력 35% 갈래에 ULT_PRESS, 3.5초·20%·×1.2 (팀 1.10). fire 0.65 는 D16 재보정 (세 묶음 683/1050) — 키트 받음' },
  mooncaller: { name: '달빛 성역', cat: 'P', fire: 0.455, trig: [['allyLowN', 2, 0.5]], fx: 'sanctuary', r: 45, n: 6, every: 1, dmg: 0.45, regen: 0.03,
    desc: '6초 동안 걷는 달빛 성역 (반경 45): 적 초당 ×0.45, 아군 초당 최대 체력 3% 회복', was: '새 2단 12-03 (갈림길 3:3): 순례 기사 「맨발의 행진」 fx, 조건은 철벽 수호자 것 — fire 0.455 는 D16 재보정 (478/1050) — 키트 받음' },
  rootkeeper: { name: '뿌리 감옥', cat: 'C', fire: 0.625, trig: [['and', ['foesNear', 3, 40, 1], ['selfHp', 0.75]]], fx: 'winter', r: 55, stun: 1.3, slow: 5, dmg: 1.2,
    desc: '반경 55 적을 뿌리로 묶어 기절 1.3초 + 5초 둔화 + ×1.2', was: '새 2단 12-03 (갈림길 3:3): 서리 영주 「영원한 겨울」 fx (반경 60·기절 1.5·6초·×1.2) 를 조금 작게, 조건 적 4명 → 3명 — fire 는 서리 영주 0.533 보다 넓은 조건이라 D16 재보정 0.625 (656/1050) — 키트 받음' },
  // ── 교단 대장 둘 더 (12-04) — fx 는 있는 것 (전쟁군주 conquer·바람 사냥꾼 volley), 조건은 철벽 수호자·달빛 샘의 무녀의 「아군 2명 체력 50% 이하」 ──
  crusader: { name: '성전의 함성', cat: 'C', fire: 0.497, trig: [['allyLowN', 2, 0.5]], fx: 'conquer', r: 60, fear: 1.0, dur: 5, rout: 1.1,
    desc: '반경 60 적 공포 1초 (행동 못 함) + 5초 동안 적 패주 기준 +10%', was: '새 3단 12-04: 전쟁군주 「정복자의 함성」 fx 를 조금 작게 (반경 70·1.25초 → 60·1초). 리드 예비 (d16-offers 옛/새/셋째): 갭 +3.0/+8.1/+0.0%p, 압도 발동 11.4/5.6/10.7%, 발동 522/1050 → fire 0.5. 「둘러싸임 + 아군 누군가 35%」 갈래는 압도 19.4% 라 뺌, 룬 진(runecircle)은 켬 1.47–1.57 이라 뺌 — GPT 재보정' },
  arbalest: { name: '성수 화살비', cat: 'D', fire: 0.355, trig: [['allyLowN', 2, 0.5]], fx: 'volley', n: 6, every: 0.2, dmg: 0.9,
    desc: '1.2초 동안 화살 6발 — 달아나는 적·체력 낮은 적 먼저 ×0.9', was: '새 2단 12-04: 바람 사냥꾼 「폭풍의 눈」 fx 를 작게 (10발 ×1.1 → 6발 ×0.9). 리드 예비: 갭 +6.7/+0.0/+4.8%p, 압도 발동 9.8/3.8/2.5%, 발동 373/1050 → fire 0.355. 「적 둘 50% + 아군 둘 50%」 조건은 발동 19% 라 넓힘 — GPT 재보정' },
};
// 측정 도구용 덮어쓰기 (LEVEL_KNOBS 와 같은 방식): var ULT_KNOBS = { tune: { on: false }, ult: { blademaster: { dmg: 1.4 } }, press: 0.5, pressLead: ['allyLowN', 2, 0.5] } — 봇은 SIM_ULT_KNOBS
if (typeof ULT_KNOBS !== 'undefined' && ULT_KNOBS) {
  Object.assign(ULT_TUNE, ULT_KNOBS.tune || {});
  if (ULT_KNOBS.press != null) ULT_PRESS[1] = ULT_KNOBS.press;
  if (ULT_KNOBS.pressLead) ULT_PRESS_LEAD.splice(0, ULT_PRESS_LEAD.length, ...ULT_KNOBS.pressLead);   // 무리 우두머리 갈래의 압박 (예: ['allyLowN', 2, 0.5])
  Object.entries(ULT_KNOBS.ult || {}).forEach(([k, v]) => Object.assign(CAPTAIN_ULT[k], v));
}
Object.entries(CAPTAIN_ULT).forEach(([k, u]) => { CAPTAIN_CLASSES[k].ult = u; });

// 조건 한 줄 (화면, §4.1 describeTrig). key: 대장 키 (「(자기 특기)가 …」에 특기 이름)
// 갈래(OR)는 「, 또는 」로 잇고, AND 갈래는 「A (단, B일 때)」로 괄호에 가둬 다른 갈래에 번지지 않게 한다. 체력 조건은 이름꼴(「… 이하」)에
// 「이면」(갈래)·「일 때」(단서)를 붙인다
function describeTrig(key) {
  const U = CAPTAIN_ULT[key];
  if (!U) return '';
  const NOUN = { selfHp: 1, allyLow: 1, allyLowN: 1, foeLow: 1, bigLow: 1, leaderLow: 1 };
  const one = (c) => {
    const [k, a, b, x] = c;
    switch (k) {
      case 'and': return `${cond(c[1])} (단, ${c.slice(2).map(one).join('·')}일 때)`;
      case 'or': return c.slice(1).map(cond).join(' 또는 ');
      case 'foesNear': return x ? `적 근접 ${a}명이 ${b} 안에 오면` : a === 1 ? `적이 ${b} 안에 오면` : `반경 ${b} 안에서 적 ${a}명에게 둘러싸이면`;
      case 'cluster': return b && x ? `사거리 끝(${x} 이상)에 적 ${a}명이 모이면` : `적 ${a}명이 반경 ${b} 안에 모이면`;
      case 'allyLow': return `아군${b === 'melee' ? '(근접)' : ''} 누군가 체력 ${pct(a)} 이하`;
      case 'allyLowN': return `아군 ${a}명이 체력 ${pct(b)} 이하`;
      case 'down': return '아군이 쓰러지면';
      case 'selfHp': return `자기 체력 ${pct(a)} 이하`;
      case 'foeLow': return `체력 ${pct(b)} 이하인 적이 ${a}명`;
      case 'foesDown': return a < 1 ? `적이 ${a === 0.5 ? '절반' : pct(a)} 쓰러지면` : `적 ${a}명을 쓰러뜨리면`;
      case 'foeFlee': return '적이 달아나기 시작하면';
      case 'leaderNear': return `적 우두머리가 ${a} 안에 오면`;
      case 'bigNear': return `큰 적(보스·큰 괴물·이름 있는 적장)이 ${a} 안에 오면`;
      case 'monBig': return `보스·큰 괴물이 ${a} 안에 있으면`;
      case 'bigLow': return `큰 적(보스·큰 괴물·이름 있는 적장) 체력 ${pct(a)} 이하`;
      case 'leaderLow': return `적 우두머리 체력 ${pct(a)} 이하`;
      case 'leaderDown': return '적 우두머리가 쓰러지면';
      case 'diver': return '적이 우리 후열(원거리·치유사)에 붙으면';
      case 'outnumbered': return '우리 편이 수로 밀리면';
      case 'allyStunned': return '아군이 기절하면';
      case 'selfStunned': return '자기가 기절당하면';
      case 'enemyCast': return '적 마법사·치유사가 특기를 쓰면';
      case 'ownSpecialHit': return `「${CAPTAIN_CLASSES[key].acts[1].name}」${josa(CAPTAIN_CLASSES[key].acts[1].name, '이', '가')} 적 ${a}명을 맞히면`;
      case 'kills': return `자기가 ${a}명 쓰러뜨리면`;
      case 'marked': return `표식이 적 ${a}명에게 걸리면`;
      case 'monsters': return `괴물 적 ${a}명이 살아 있으면`;
      case 'inRange': return `사거리 안에 적 ${a}명이 들어오면`;
      default: return k;
    }
  };
  // 갈래 하나 (끝이 「…면」이 되게)
  const cond = (c) => (NOUN[c[0]] ? `${one(c)}이면` : one(c));
  const alts = U.trig.map(cond);
  if (U.fb) alts.push(`자기 체력 ${pct(U.fb < 1 ? U.fb : ULT_TUNE.fbHp)} 이하이면`);
  return alts.join(', 또는 ');
}
// 보고서 한 줄 (P3): 전투 기록의 ults 하나 { k: 대장 키, t: 초, s: 진영, n: 이름 } — 전투 모드(js/contract.js)·굴림 모드 재생(js/ui.js) 같은 글
function ultNote(x) {
  const U = CAPTAIN_ULT[x.k];
  if (!U) return null;
  return `${x.s === 0 ? '' : '적 '}궁극기 「${U.name}」 발동 — ${x.n || (x.s === 0 ? '대장' : '적 대장')} (전투 ${Math.max(1, Math.round(x.t))}초)`;
}
// 화면용 궁극기 한 줄 { name, trig, desc, cat, awake }. lv: 대장 레벨 (없으면 각성 안내만)
const ULT_CAT_NAME = { D: '피해', C: '제압', P: '보호', R: '부활', B: '강화' };
function ultLine(key, lv) {
  const U = CAPTAIN_ULT[key];
  if (!U) return null;
  const desc = (typeof Morale !== 'undefined' && Morale.ultText(key)) || U.desc;   // MOR: 사기 규칙을 켜면 사기 몫을 고친 설명
  return { name: U.name, trig: describeTrig(key), desc, cat: ULT_CAT_NAME[U.cat], awake: lv != null && lv >= CAPTAIN_AWAKEN };
}
// 굴림 판정의 대응 (§6, 정적 배율만 — 다시 굴리기 없음): D 전투력 +5% · C +4% · P 부상 ×0.85·사망 ×0.75 · R 사망 ×0.5 · B 전투력 +5%·대성공 ×1.1.
// 각성(pow 1.25)은 더하는 몫·줄이는 몫에 곱한다. 수치는 봇 측정(GPT D4)으로 맞춘다
const ULT_ROLL = { D: { power: 0.05 }, C: { power: 0.04 }, P: { injury: 0.85, death: 0.75 }, R: { death: 0.5 }, B: { power: 0.05, great: 1.1 } };
function ultRoll(ult) {
  const out = { power: 1, injury: 1, death: 1, great: 1 };
  const U = ult && CAPTAIN_ULT[ult.key], R = U && ULT_ROLL[U.cat];
  if (!R) return out;
  const k = ult.pow || 1;
  if (R.power) out.power = 1 + R.power * k;
  if (R.injury) out.injury = 1 - (1 - R.injury) * k;
  if (R.death) out.death = 1 - (1 - R.death) * k;
  if (R.great) out.great = 1 + (R.great - 1) * k;
  return out;
}

// 외부 용병단 (§7 「적 쪽」 줄): 같은 직업 단계 패시브 — 11레벨부터 상급, 21레벨부터 최상급 (Stats.generic 의 전직 평균과 같은 경계).
// 갈래는 난수 없이 용병단 번호와 자리로 정한다 (편성·재생이 같은 값을 낸다)
function extPassives(cls, L, id, j) {
  const adv = L > 10 && PROMOTIONS[cls] ? PROMOTIONS[cls][((id || 0) + j) % 2] : null;
  if (!adv) return undefined;
  const out = [adv.p];
  if (L > 20) out.push(MASTERS[adv.key][Math.floor(((id || 0) + j) / 2) % 2].p);
  return out;
}

// 패시브 목록 → 엔진이 읽는 한 덩어리 (js/battle.js setup). 없으면 null
function mergePassives(ps) {
  if (!ps || !ps.length) return null;
  const v = { self: { atk: 1, def: 1, hp: 1, range: 0, aoe: 1, drain: 0, pierce: 0, stunImm: false, stunRes: 0 }, aura: [], debuff: [], lowHp: [], allyDown: [], onKill: [],
    opening: [], vsBig: 0, vsMon: 0, guard: null, taunt: null, onHit: [], onSpecial: [], prefer: null, preferDmg: 0, dodge: 0, stealth: 0, revive: null, lifelink: 0,
    routMul: 1, summon: null, every: null, afterSpecial: null, firstHit: null, ward: null, healBuff: null, unstun: null, smoke: null, succeed: false, names: [] };
  ps.forEach((p) => {
    if (!p) return;
    v.names.push(p.name);
    const s = p.self;
    if (s) {
      ['atk', 'def', 'hp', 'aoe'].forEach((k) => { if (s[k]) v.self[k] *= s[k]; });
      ['range', 'drain', 'pierce', 'stunRes'].forEach((k) => { if (s[k]) v.self[k] += s[k]; });
      if (s.stunImm) v.self.stunImm = true;
    }
    (p.aura || []).forEach((a) => v.aura.push({ ...a, name: p.name }));
    if (p.debuff) v.debuff.push({ ...p.debuff, name: p.name });
    if (p.lowHp) v.lowHp.push(p.lowHp);
    if (p.allyDown) v.allyDown.push({ ...p.allyDown, name: p.name });
    if (p.onKill) v.onKill.push(p.onKill);
    if (p.opening) v.opening.push(p.opening);
    if (p.onHit) v.onHit.push({ ...p.onHit, name: p.name });
    if (p.onSpecial) v.onSpecial.push({ ...p.onSpecial, name: p.name });
    v.vsBig += p.vsBig || 0; v.vsMon += p.vsMon || 0; v.lifelink += p.lifelink || 0; v.preferDmg += p.preferDmg || 0;
    if (p.guard && (!v.guard || p.guard.share > v.guard.share)) v.guard = p.guard;   // 대신 맞기: 15% → 30% 처럼 큰 값이 앞의 것을 대신한다
    if (p.dodge) v.dodge = Math.max(v.dodge, p.dodge);                               // 회피 15% → 25% 도 마찬가지
    if (p.stealth) v.stealth = Math.max(v.stealth, p.stealth);
    if (p.prefer) v.prefer = p.prefer;                                                // 최상급의 노림이 상급의 것을 대신한다
    if (p.routMul) v.routMul = Math.min(v.routMul, p.routMul);
    ['taunt', 'revive', 'summon', 'every', 'afterSpecial', 'firstHit', 'ward', 'healBuff', 'unstun', 'smoke'].forEach((k) => { if (p[k]) v[k] = p[k]; });
    if (p.succeed) v.succeed = true;
  });
  return v;
}

// 굴림 판정의 대응 (§6, 정적 배율만): 한 단원의 패시브 → { self: 자기 전투력 곱, group: 용병단 전투력 곱, injury, death }.
// 공격류(오라·시작·쓰러짐 누적·포격·소환) 전투력 + 값 × 0.6 (시작 효과는 15초 기준 몫), 보호류(받는 피해 −·대신 맞기·보호막) 부상 × (1 − 값 × 0.8),
// 회복류(regen·부활·lifelink) 부상 ×0.9·사망 ×0.8 (부활 ×0.6), vsBig 괴물·보스·결전 전투력 + 값 × 0.5, 역할 키(노림·적중·회피·은신·도발·대기 감소) 하나당 자기 +3%.
// 수치는 P2·P3 봇 측정(GPT D3)으로 맞춘다
const PASSIVE_ROLL = { atk: 0.6, prot: 0.8, regenInj: 0.9, regenDeath: 0.8, reviveDeath: 0.6, big: 0.5, role: 0.03, every: 0.1, summon: 0.12 };
function passiveRoll(ps, contract) {
  const R = PASSIVE_ROLL, out = { self: 1, group: 1, injury: 1, death: 1 };
  if (!ps || !ps.length) return out;
  const big = !!(contract && (contract.enemy || contract.boss || contract.campaign || contract.final));
  let selfAdd = 0, groupAdd = 0, regen = false, guard = 0;
  const prot = (x) => { out.injury *= 1 - Math.min(0.9, x * R.prot); };
  ps.forEach((p) => {
    if (!p) return;
    (p.aura || []).forEach((a) => {
      if (a.atk) groupAdd += a.atk * R.atk * (a.cls || a.ranged ? 0.4 : 1);   // 한 직업·원거리만이면 용병단 몫은 작다
      if (a.dr || a.bigDr) prot((a.dr || 0) + (a.bigDr || 0) * (big ? 1 : 0));
      if (a.regen) regen = true;
      if (a.cdr) selfAdd += R.role;
    });
    const o = p.opening;
    if (o) {
      const k = Math.min(1, (o.dur || 15) / 15);
      if (o.atk) (o.scope === 'group' ? (groupAdd += o.atk * k * R.atk * (o.ranged ? 0.4 : 1)) : (selfAdd += o.atk * k * R.atk));
      if (o.shield) prot(o.shield);
    }
    if (p.allyDown) { if (p.allyDown.atk) groupAdd += p.allyDown.atk * R.atk; if (p.allyDown.dr) prot(p.allyDown.dr); }
    if (p.every) groupAdd += R.every;
    if (p.summon) selfAdd += R.summon;
    if (p.guard) guard = Math.max(guard, p.guard.share);   // 대신 맞기는 큰 값 하나 (mergePassives 와 같다)
    if (p.lowHp) { if (p.lowHp.dr) prot(p.lowHp.dr); if (p.lowHp.shield) prot(p.lowHp.shield); }
    if (p.lifelink) regen = true;
    if (p.revive) { out.injury *= R.regenInj; out.death *= R.reviveDeath; }
    if (big && (p.vsBig || p.vsMon)) selfAdd += Math.max(p.vsBig || 0, p.vsMon || 0) * R.big;
    ['prefer', 'onHit', 'dodge', 'stealth', 'taunt'].forEach((k) => { if (p[k]) selfAdd += R.role; });
  });
  if (guard) prot(guard);
  if (regen) { out.injury *= R.regenInj; out.death *= R.regenDeath; }
  out.self = 1 + selfAdd; out.group = 1 + groupAdd;
  return out;
}

// 화면용: 패시브 한 줄 { name, desc, role, act }
// MOR: 전투 사기 규칙을 켜면(Stats.MOR.ON) 사기 몫을 고친 설명 (js/morale.js passiveText — 끄면 그대로)
//  역할 「사기」(행군가 「사기」·성전의 맹세 「수호 전열·사기」 — 옛 규칙의 패주 기준)도 켠 판에서는 「전투 사기」로 보인다 (표는 기록 tab 에 들어가 고치지 않고 보일 때만 바꾼다)
const passiveLine = (p) => (p ? { name: p.name, desc: (typeof Morale !== 'undefined' && Morale.passiveText(p)) || p.desc,
  role: p.role && typeof Morale !== 'undefined' && Morale.on() ? p.role.split('·').map((x) => (x === '사기' ? '전투 사기' : x)).join('·') : p.role, act: !!p.act } : null);

// MOR: 전투 사기 규칙(js/morale.js)을 켤 때(MOR_ON=1)만 쓰는 기술·특성 설명 (docs/plans/2026-12-09_morale.md 기술·특성 표).
// 끈 판에서는 읽지 않으므로 위 표의 글자와 기록 tab 은 그대로다. 용병 한 명의 「사기」는 「의욕」으로 쓴다.
const MORALE_TEXT = {
  lead: {
    veteran: '아군이 쓰러질 때마다 용병단 받는 피해 -8% (3번); 용병단 기절 저항 30%; 서 있는 동안 우리 편 전투 사기 손실 ×0.85',
    bard: '용병단 공격 +17%·이동 +10%; 자기 체력 +15%; 서 있는 동안 최근 3초에 쓰러진 아군이 없으면 2초마다 전투 사기 +1 (시작값까지)',
    crusader: '반경 40 아군 받는 피해 -10%; 처치 시 용병단 공격 +6% (8초, 3번); 서 있는 동안 우리 편 전투 사기 이득 ×1.25',
    warlord: '시작 10초 용병단 공격 +18%; 처치마다 반경 60 적 공격 -5% (5번); 그의 처치는 2명 더 친 것으로 세고, 처음 5처치까지 처치마다 적 전투 사기 -3',
  },
  ult: {
    veteran: '4.5초 동안 용병단 누구도 쓰러지지 않음 (체력 1에서 버팀), 끝날 때 반경 50 치유 ×0.65; 쓸 때 전투 사기 +8, 4.5초 동안 전투 사기가 10 밑으로 더 내려가지 않음 (+8 뒤에도 10보다 낮으면 그 값을 지킴)',
    bard: '전투 사기 +15, 쓰러진 아군 1명마다 +2 더; 10초 동안 전투 사기가 5 아래로 내려가지 않아 사기로 편 전체가 물러나지 않음 (겁쟁이 한 명이 달아나거나 모두 쓰러지는 것은 막지 못함) + 공격 +30%·이동 +20%, 쓰러진 아군 1명마다 공격 +10% 더',
    warlord: '반경 70 적 공포 1.25초 (행동 못 함) + 적 전투 사기 -12',
    crusader: '반경 60 적 공포 1초 (행동 못 함) + 적 전투 사기 -10',
    pirateking: '7초 동안 용병단이 처치할 때마다 그 아군 체력 20% 회복·특기 즉시 준비, 용병단 공격 +25%; 그동안의 처치는 1명 더 친 것으로 셈',
    lightbearer: '쓰러진 용병단 아군 전원을 체력 35%로 (부활 상한 안에서) + 범위 60 치유 ×2.0; 일어난 아군마다 잃은 전투 사기 절반을 돌려받고, 2명 이상이면 +4 더',
  },
  member: {
    crusader: '적을 쓰러뜨리면 반경 30 아군 공격 +10% (4초), 우리 편 전투 사기 +2',
    berserker: '체력 50% 이하에서 공격 +40%, 그때 반경 30 적을 4초 도발 (10초에 한 번); 우리 전투 사기가 25 이하일 때 그의 처치는 전투 사기를 온전히 올림',
  },
  hero: {
    fallencommander: '반경 30 아군 피해 20% 대신 맞기; 용병단 받는 피해 -8%.\n대장이 쓰러지면 대장 오라와 지휘를 이어, 대장을 잃은 충격으로 전투 사기가 꺾이지 않는다',
  },
  heroOwn: {
    pitchampion: '아군이 쓰러질 때마다 공격 +8% (3번); 서 있는 동안 우리 편 전투 사기 손실 ×0.85',
  },
  // 특성: 전투 판정 설명 뒤에 덧붙이는 전투 사기 몫 (js/data.js describeTrait)
  trait: {
    captain: '서 있는 동안 우리 편 전투 사기 손실 ×0.9 (단원 의욕 효과와 따로)',
    commander: '전투 사기 시작 +3',
    warcry: '처치마다 우리 편 전투 사기 +2',
    berserker: '우리 전투 사기가 25 이하일 때 그의 처치는 전투 사기를 온전히 올림',
    coward: '전투 사기 손실 +4%, 전투 사기가 20 이하면 먼저 달아날 수 있음 (용병단마다 1명)',
    brave: '전투 사기 손실 -4%',
    gloomy: '전투 사기 손실 +3%',
    cheerful: '전투 사기 이득 +4%',
    loyal: '대장이 쓰러질 때 우리 편 전투 사기 충격 -1 (의리 단원 3명까지)',
  },
};

// 범용 부대장(외부 용병단 단장, 세력 부대장)이 쓰는 특기
const GENERIC_SPECIAL = {
  warrior: SK.melee('돌격', 1.5, 9, { dash: true, stun: 0.4 }),
  archer: SK.shot('일제 사격', 'arrow', 0.8, 95, 8, { hits: 3 }),
  mage: SK.shot('화염 폭발', 'fire', 1.4, 85, 9, { aoe: 20 }),
  cleric: SK.heal('집단 치유', 0.9, 60, 10, { aoe: 35 }),
  rogue: SK.melee('급소 찌르기', 1.8, 8, { exec: 0.6, dash: true }),
};

// 추가 액티브는 현재 직업에서 한 개만 선택한다. 승급 전 직업의 기술은 누적하지 않는다.
const MEMBER_ACTIVE = {
  warrior: SK.melee('방패 반격',1.25,9,{selfBuff:{def:0.16,dur:2}}),
  archer: SK.shot('발목 사격','arrow',1.25,95,9,{slow:1.8}),
  mage: SK.shot('불꽃 파편','fire',1.05,85,10,{aoe:14}),
  cleric: SK.heal('상처 봉합',1.4,75,9),
  rogue: SK.melee('허점 찌르기',1.3,8,{exec:0.45}),
  paladin: SK.heal('수호의 손',1.1,55,10,{buff:{def:0.12,dur:2}}),
  swordmaster: SK.melee('잔월 베기',1.25,9,{aoe:14}),
  ranger: SK.shot('쌍깃 화살','arrow',0.92,95,10,{hits:2}),
  sniper: SK.shot('숨죽인 일격','arrow',1.65,112,10,{exec:0.45}),
  elementalist: SK.shot('서릿불','fire',1.1,90,10,{aoe:15,slow:1.3}),
  warder: SK.shot('봉쇄의 쐐기','bolt',1.2,90,9,{stun:0.55}),
  highpriest: SK.heal('안식의 종',0.92,78,11,{aoe:19}),
  battlepriest: SK.heal('전장의 축복',1.2,62,10,{buff:{atk:0.1,dur:3}}),
  assassin: SK.melee('칼날 흘리기',1.45,9,{exec:0.55,selfBuff:{def:0.2,dur:2}}),
  thief: SK.shot('모래 뿌리기','dagger',0.85,72,9,{aoe:14,slow:1.7}),
  guardian: SK.rally('결속의 방벽',{def:0.12,dur:3},30,13),
  crusader: SK.melee('성화 휩쓸기',1.35,10,{aoe:16,drain:0.18}),
  swordsaint: SK.melee('낙화검',1.65,9,{dash:true,exec:0.4}),
  berserker: SK.melee('피의 반격',1.65,9,{drain:0.3}),
  pathfinder: SK.shot('갈래 화살','arrow',0.85,100,10,{hits:3}),
  beastcaller: SK.shot('사냥꾼의 그물','web',0.95,88,10,{slow:2.5,aoe:16}),
  skyarcher: SK.shot('유성시','arrow',1.55,115,10,{stun:0.55}),
  arbalest: SK.shot('파성 쇠뇌','bolt',1.95,105,11,{exec:0.35}),
  archmage: SK.shot('불비','fire',1.32,95,11,{aoe:19,fall:0.4}),
  stormmage: SK.shot('분기 뇌격','bolt',0.92,95,10,{hits:2,stun:0.45}),
  sealmaster: SK.rally('호신 부적',{def:0.11,stunRes:0.2,dur:3},36,13),
  chronomancer: SK.shot('시간의 늪','bolt',1.15,92,10,{aoe:18,slow:3}),
  saint: SK.heal('백합의 기도',1.05,85,11,{aoe:22}),
  oracle: SK.heal('예견된 구원',1.55,90,10,{buff:{def:0.16,dur:3}}),
  inquisitor: SK.shot('징벌의 사슬','holy',1.5,72,10,{stun:0.65}),
  templar: SK.heal('성전의 맹세',1.25,65,10,{buff:{def:0.2,dur:3}}),
  nightblade: SK.melee('초승달 기습',1.7,9,{dash:true,exec:0.6}),
  poisoner: SK.shot('독침 세례','arrow',0.85,62,10,{hits:2,dot:[0.14,3]}),
  phantom: SK.shot('환영 난격','dagger',1.25,76,9,{aoe:15,stun:0.35}),
  smuggler: SK.shot('화약 주머니','fire',1.1,65,10,{aoe:17,slow:2}),
};

// 대장과 특별 용병은 승계 시 같은 직업의 기술을 사용한다. 기존 특기와 궁극기의 연결은 유지한다.
const CAPTAIN_ACTIVE = {
  blademaster: SK.melee('파공검',1.85,10,{dash:true,exec:0.45}),
  ironwall: SK.melee('철문 닫기',1.25,11,{aoe:16,stun:0.65}),
  tactician: SK.shot('퇴로 차단','bolt',1.15,95,11,{aoe:18,slow:2.4}),
  lancer: SK.melee('창대 휘두르기',1.35,10,{range:16,aoe:16}),
  huntress: SK.shot('사냥감 추적','arrow',1.75,110,10,{exec:0.55}),
  hedgemage: SK.shot('잿불 씨앗','fire',1.25,95,11,{dot:[0.24,3]}),
  fieldmedic: SK.heal('긴급 지혈',1.75,90,10,{buff:{def:0.18,dur:2}}),
  fixer: SK.shot('은닉 단검','dagger',1.4,68,9,{slow:2}),
  veteran: SK.melee('노련한 받아치기',1.6,10,{selfBuff:{def:0.24,dur:3}}),
  windhunter: SK.shot('회오리 화살','arrow',1.1,102,11,{aoe:16,slow:1.5}),
  shadowlord: SK.melee('어둠의 갈퀴',1.35,10,{aoe:14,drain:0.24}),
  bard: SK.heal('회복의 후렴',0.85,64,12,{aoe:25}),
  beastmaster: SK.shot('매의 발톱','arrow',1.6,100,10,{stun:0.55}),
  runesmith: SK.melee('각인의 망치',1.45,10,{selfBuff:{atk:0.22,dur:3}}),
  pilgrim: SK.heal('순례자의 샘',1.08,82,12,{aoe:24}),
  spellblade: SK.shot('마력 파동','bolt',1.35,65,10,{aoe:14}),
  saintknight: SK.rally('은총의 성역',{def:0.14,dur:3},45,14),
  hexer: SK.shot('쇠약의 사슬','curse',1.06,90,11,{hits:2,slow:2}),
  liberator: SK.melee('해방의 발차기',1.6,10,{stun:0.85}),
  admiral: SK.shot('협공 신호탄','fire',1.2,95,11,{aoe:15,dot:[0.12,2]}),
  elfwarden: SK.shot('덩굴 화살','arrow',1.15,105,11,{hits:2,slow:1.6}),
  warlord: SK.melee('전장의 포식자',1.75,10,{drain:0.3}),
  khan: SK.shot('초원의 추격','arrow',1.25,105,10,{hits:2}),
  siegemaster: SK.shot('성벽 관통탄','bolt',2,105,11,{stun:0.35}),
  inquisitorlord: SK.shot('심문관의 낙인','holy',1.6,90,11,{exec:0.55}),
  pirateking: SK.shot('선장의 산탄','bolt',1.1,58,11,{hits:3}),
  frostjarl: SK.melee('겨울의 일갈',1.25,11,{aoe:19,slow:2.6}),
  dragonslayer: SK.melee('역린 가르기',2,11,{exec:0.5}),
  demonhunter: SK.shot('봉마 탄환','holy',1.55,98,10,{stun:0.7}),
  archmagus: SK.shot('비전 분광','bolt',1,100,12,{hits:3}),
  lightbearer: SK.heal('여명의 장막',1.4,88,11,{buff:{def:0.25,dur:3}}),
  shadowqueen: SK.melee('월식',1.75,10,{dash:true,drain:0.25}),
  titan: SK.melee('바위 주먹',1.8,10,{range:15,stun:0.6}),
  purifier: SK.shot('잔불 정화','fire',1.35,90,10,{exec:0.5}),
  censer: SK.rally('성향의 가호',{stunRes:0.4,def:0.08,dur:4},40,13),
  mooncaller: SK.heal('은월의 축복',1.55,90,10,{buff:{atk:0.16,dur:3}}),
  rootkeeper: SK.melee('고목의 포옹',1.35,11,{aoe:16,slow:2,selfBuff:{def:0.15,dur:3}}),
  crusader: SK.melee('성전의 일섬',1.6,10,{selfBuff:{atk:0.2,dur:3}}),
  arbalest: SK.shot('심판의 쇠뇌','bolt',1.65,110,10,{exec:0.55}),
};

const HERO_ACTIVE = {
  silverscout: SK.shot('은빛 추적탄','arrow',1.45,105,10,{slow:2}),
  exsaint: SK.heal('속죄의 기도',1.55,85,10,{buff:{def:0.15,dur:3}}),
  outlaw: SK.shot('도망자의 쇠못','dagger',1.15,65,10,{dot:[0.15,3]}),
  pitchampion: SK.melee('투사의 역습',1.65,10,{drain:0.24}),
  towerheir: SK.shot('마탑의 세례','fire',1.15,95,11,{aoe:16}),
  corsair: SK.shot('쌍권총 속사','bolt',1,95,10,{hits:2}),
  fallencommander: SK.melee('재기의 검',1.45,10,{selfBuff:{def:0.2,dur:3}}),
  frostshield: SK.melee('빙판 밀치기',1.15,10,{aoe:14,slow:2}),
  falconer: SK.shot('매의 눈','arrow',1.55,108,10,{exec:0.45}),
  bogwitch: SK.shot('수렁의 손','curse',1,88,11,{aoe:16,slow:2.5}),
  bountyhunter: SK.melee('추격자의 일격',1.45,9,{dash:true,exec:0.35}),
  battlemonk: SK.heal('맥 짚기',1.25,64,10,{buff:{atk:0.12,dur:2}}),
  harpooner: SK.melee('닻 내리기',1.35,10,{range:19,stun:0.7}),
  runecarver: SK.shot('균열의 문자','bolt',1.4,92,10,{stun:0.55}),
  alchemist: SK.heal('회복 분무',0.95,80,11,{aoe:20}),
  whiteblade: SK.melee('설광 베기',1.3,10,{aoe:15}),
  dragonhunter: SK.shot('비늘 파쇄탄','bolt',1.75,110,10,{slow:1.4}),
};
for (const [key, c] of Object.entries(CAPTAIN_CLASSES)) c.acts = [...c.acts, CAPTAIN_ACTIVE[key]];
for (const [key, h] of Object.entries(HERO_CLASSES)) {
  h.acts = [...h.acts, HERO_ACTIVE[key]];
  h.aideActs = [...h.aideActs, HERO_ACTIVE[key]];
}

// 정예 계통은 일반 전직 선택지에 넣지 않는다. 성장과 패시브는 같은 계열을 따르고 기본기와 전용 특기를 강화한다.
const ELITE_JOBS = {};
function eliteLine(f, adv, master, names, skills) {
  const a = 'elite_' + f, t = a + '_master';
  function trainedBasic(b) {
    const key = b.tgt === 'hurt' ? 'heal' : 'dmg';
    return { ...b, [key]: +(b[key] * 1.15).toFixed(3) };
  }
  ADV_CLASSES[a] = { ...ADV_CLASSES[adv], b:trainedBasic(ADV_CLASSES[adv].b), key:a, name:names[0], portraitJob:adv, faction:f };
  MASTER_CLASSES[t] = { ...MASTER_CLASSES[master], b:trainedBasic(MASTER_CLASSES[master].b), key:t, from:a, name:names[1], portraitJob:master, faction:f };
  MASTERS[a] = [MASTER_CLASSES[t]];
  MEMBER_ACTIVE[a] = skills[0];
  MEMBER_ACTIVE[t] = skills[1];
  ELITE_JOBS[f] = { adv:a, master:t, cls:ADV_CLASSES[a].base };
}
eliteLine('crown','paladin','guardian',['왕실 방패병','금관 근위기사'],
  [SK.rally('방패 맞대기',{def:0.22,dur:4},34,10),SK.rally('금관의 성채',{def:0.3,stunRes:0.45,dur:5},40,11)]);
eliteLine('north','paladin','crusader',['설원 맹약기사','백야의 서약기사'],
  [SK.melee('빙결 강타',1.65,8,{slow:2}),SK.melee('동토 가르기',1.7,9,{aoe:18,slow:2})]);
eliteLine('cities','sniper','arbalest',['상단 쇠뇌수','황금 인장 사수'],
  [SK.shot('계약의 표적','bolt',1.95,115,9,{exec:0.5}),SK.shot('채무 청산','bolt',1.16,110,9,{hits:2,exec:0.45})]);
eliteLine('church','highpriest','saint',['성유 사제','대성당 축성관'],
  [SK.heal('성유 도포',1.15,80,10,{aoe:21,buff:{def:0.12,dur:3}}),SK.heal('순례자의 안식',1.3,90,10,{aoe:26,buff:{def:0.14,dur:3}})]);
eliteLine('elves','ranger','pathfinder',['수림 감시자','고목의 파수꾼'],
  [SK.shot('뿌리 올가미','arrow',1.85,100,8,{slow:2}),SK.shot('가시넝쿨 비','arrow',1.8,104,8,{aoe:20,slow:2.5})]);
eliteLine('clans','swordmaster','berserker',['혈맹 전사','붉은 송곳니'],
  [SK.melee('피의 맹약',1.9,8,{drain:0.35}),SK.melee('굶주린 초승달',1.82,9,{aoe:14,drain:0.4})]);
eliteLine('jarls','swordmaster','swordsaint',['협만 도끼병','폭풍 도끼전사'],
  [SK.melee('방패 쪼개기',1.9,8,{stun:0.6}),SK.melee('너울 내려찍기',1.85,9,{aoe:16,stun:0.9})]);
eliteLine('marsh','warder','sealmaster',['늪지 주술사','독안개 현자'],
  [SK.shot('독이끼','curse',1.32,90,8,{dot:[0.27,4]}),SK.shot('검은 수렁','curse',1.22,90,9,{aoe:17,dot:[0.3,4]})]);
eliteLine('corsairs','assassin','nightblade',['갑판 기습병','검은 돛 약탈자'],
  [SK.shot('돛줄 절단','dagger',1.75,62,8,{slow:1.6}),SK.shot('파도에 숨은 칼','dagger',1.14,65,9,{hits:2,stun:0.5})]);
eliteLine('khan','ranger','beastcaller',['초원 유격수','바람갈기 명궁'],
  [SK.shot('질풍 속사','arrow',1.02,100,9,{hits:2}),SK.shot('지평선 연사','arrow',0.87,100,9,{hits:3})]);
