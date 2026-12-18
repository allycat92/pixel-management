// 게임 데이터 정의: 직업, 특성, 의뢰, 시설, 랭크 등
'use strict';

const CLASSES = {
  warrior: {
    name: '전사', desc: '튼튼한 근접 전투 요원. 소탕과 호위에 강하다.',
    base: { str: 8, dex: 4, int: 2, hp: 32 },
    growth: { str: 2.2, dex: 1.0, int: 0.3, hp: 6 },
    outfit: '#9c3b2e', accent: '#d9a441', headgear: 'helmet', weapon: 'sword',
  },
  archer: {
    name: '궁수', desc: '날렵한 원거리 사수. 탐사와 소탕 모두 무난하다.',
    base: { str: 5, dex: 8, int: 3, hp: 24 },
    growth: { str: 1.2, dex: 2.2, int: 0.6, hp: 4 },
    outfit: '#3f7a3a', accent: '#a7d26a', headgear: 'band', weapon: 'bow',
  },
  mage: {
    name: '마법사', desc: '강력한 마법을 다룬다. 마법 조사 의뢰의 핵심.',
    base: { str: 2, dex: 4, int: 9, hp: 18 },
    growth: { str: 0.3, dex: 0.9, int: 2.6, hp: 3 },
    outfit: '#3d4a9c', accent: '#f2d24b', headgear: 'hat', weapon: 'staff',
  },
  cleric: {
    name: '성직자', desc: '파티원의 부상과 전사 위험을 크게 줄여준다.',
    base: { str: 4, dex: 3, int: 7, hp: 26 },
    growth: { str: 0.9, dex: 0.7, int: 1.9, hp: 5 },
    outfit: '#e8e4d8', accent: '#d9a441', headgear: 'none', weapon: 'mace',
  },
  rogue: {
    name: '도적', desc: '재빠르고 손버릇이 나쁘다. 의뢰 보상 금화가 늘어난다.',
    base: { str: 5, dex: 9, int: 4, hp: 22 },
    growth: { str: 1.0, dex: 2.3, int: 1.0, hp: 4 },
    outfit: '#3b3346', accent: '#8f2d4a', headgear: 'hood', weapon: 'dagger',
  },
};

const TRAITS = {
  brave:    { name: '용맹', desc: '전투력 +10%' },
  coward:   { name: '겁쟁이', desc: '전투력 -10%, 부상 확률 절반' },
  sturdy:   { name: '강골', desc: '부상 확률 절반, 회복 빠름, 전사 확률 -40%' },
  lucky:    { name: '행운아', desc: '파티 성공률 +5%' },
  greedy:   { name: '탐욕', desc: '주급 +30%, 보상 금화 +10%' },
  genius:   { name: '천재', desc: '획득 경험치 +50%' },
  lazy:     { name: '게으름', desc: '훈련장 경험치 절반' },
  diligent: { name: '성실', desc: '주급 -20%' },
  none:     { name: '평범', desc: '특별한 점은 없다' },
  // 특별 용병 전용 특성
  hawkeye:   { name: '매의 눈', desc: '파티 성공률 +8%', unique: true },
  saint:     { name: '성녀의 가호', desc: '파티 전사 위험 없음, 부상 확률 -30%', unique: true },
  shadow:    { name: '그림자 걸음', desc: '보상 금화 +25%', unique: true },
  berserker: { name: '광전사', desc: '전투력 +25%', unique: true },
  arcane:    { name: '마탑의 유산', desc: '전투력 +10%, 마법 조사에서 추가 +25%', unique: true },
  captain:   { name: '선장의 호령', desc: '파티 의욕 하락 없음, 보상 금화 +15%', unique: true },
  commander: { name: '지휘', desc: '파티 전원 전투력 +8%', unique: true },
  // 세력 정예 용병 특성
  royalguard:  { name: '왕실 근위', desc: '방어·방어전·결전에서 전투력 +20%', unique: true },
  northknight: { name: '북부 기사도', desc: '전투력 +5%, 부상 확률 절반', unique: true },
  broker:      { name: '계약 전문가', desc: '보상 금화 +10%', unique: true },
  blessed:     { name: '성광의 축복', desc: '파티 전사 확률 -50%', unique: true },
  sylvan:      { name: '숲의 사수', desc: '파티 성공률 +5%', unique: true },
  warcry:      { name: '전쟁 함성', desc: '전투력 +15%', unique: true },
};
const TRAIT_POOL = ['brave', 'coward', 'sturdy', 'lucky', 'greedy', 'genius', 'lazy', 'diligent', 'none', 'none'];

function describeTrait(key, battle) {
  const desc = TRAITS[key].desc;
  if (!battle) return desc;
  // MOR: 전투 사기 규칙을 켜면(Stats.MOR.ON) 그 특성의 전투 사기 몫을 덧붙인다 (js/classes.js MORALE_TEXT.trait — 끄면 그대로)
  const mt = typeof Morale !== 'undefined' && Morale.traitText(key);
  if (mt) return `${describeTraitBattle(key, desc)}; ${mt}`;
  return describeTraitBattle(key, desc);
}
function describeTraitBattle(key, desc) {
  if (key === 'lucky' || key === 'sylvan') return describePartyAttack(0.05);
  if (key === 'hawkeye') return describePartyAttack(0.08);
  // 척후·불운 (v2 범용 특성): 파티 성공률 덤은 전투 판정에서 파티 공격 덤으로 (Stats.aidOf — 합산이 0 아래면 0, 그래서 불운은 다른 단원의 덤만 깎는다)
  if ((key === 'scout' || key === 'unlucky') && typeof UNIT_RULES !== 'undefined' && UNIT_RULES.fx[key] && UNIT_RULES.fx[key].success) {
    const v = UNIT_RULES.fx[key].success;
    const pa = v > 0 ? describePartyAttack(v) : `파티 공격 덤 최대 -${Number(((Stats.aidOf(-v) - 1) * 100).toFixed(1))}% (다른 단원이 준 덤에서 깎고, 0 아래로는 안 내려감)`;
    return desc.replace(/파티 성공률 [-+]?\d+%/, pa).replace(/전투력/g, '전투 체력·공격');
  }
  if (key === 'arcane') return '전투 체력·공격 +10%, 마법 조사에서는 +35%';
  if (key === 'commander') return '같은 용병단의 전투 체력·공격 +8%';
  return desc.replace(/전투력/g, '전투 체력·공격');
}

const NAMES = [
  '레온', '아리아', '카엘', '세릴', '브란', '미라', '토린', '엘리스', '가렌', '루나',
  '하른', '실비아', '드레이크', '이벨', '오스카', '리안', '페이', '볼드', '니아', '케인',
  '로웬', '에단', '시엘', '마르타', '그림', '벨라', '다리우스', '테오', '일레인', '자크',
  '카라', '울프', '셀레네', '바르크', '에린', '모건', '노아', '헬가', '키릴', '아델',
];

const SKIN_TONES = ['#f2c9a0', '#e0ac7e', '#c68a5c', '#8d5a3b', '#f5d6b8'];
const HAIR_COLORS = ['#2b1d14', '#5a3720', '#a8642a', '#e3c565', '#c9c2b8', '#8c2f2f', '#3a3f6b'];

// G63의 s/l은 머리 길이만 뜻한다. 초상과 전신 그림은 같은 얼굴 키를 쓴다.
// 고유 인물의 합류 당시 연령. 이미 백발인 인물의 외형도 반영한다.
// 후계자 복장 시트 순서. 앞 세 장은 4×4, 마지막은 3×3.
const LEGACY_JOBS = [
  'blademaster', 'ironwall', 'tactician', 'lancer', 'huntress', 'hedgemage', 'fieldmedic', 'fixer', 'veteran', 'windhunter', 'shadowlord', 'bard', 'beastmaster', 'runesmith', 'pilgrim', 'spellblade',
  'saintknight', 'hexer', 'liberator', 'admiral', 'elfwarden', 'warlord', 'khan', 'siegemaster', 'inquisitorlord', 'pirateking', 'frostjarl', 'dragonslayer', 'demonhunter', 'archmagus', 'lightbearer', 'shadowqueen',
  'titan', 'purifier', 'censer', 'mooncaller', 'rootkeeper', 'crusader', 'arbalest', 'silverscout', 'exsaint', 'outlaw', 'pitchampion', 'towerheir', 'corsair', 'fallencommander', 'frostshield', 'falconer',
  'bogwitch', 'bountyhunter', 'battlemonk', 'harpooner', 'runecarver', 'alchemist', 'whiteblade', 'dragonhunter',
];
const JOIN_AGE = {
  admiral:45, arbalest:30, archmagus:58, bard:27, beastmaster:32, blademaster:28,
  censer:26, crusader:31, demonhunter:55, dragonslayer:31, elfwarden:38, fieldmedic:28,
  fixer:32, frostjarl:39, hedgemage:23, hexer:29, huntress:25, inquisitorlord:38,
  ironwall:30, khan:37, lancer:26, liberator:39, lightbearer:27, mooncaller:26,
  pilgrim:24, pirateking:34, purifier:32, rootkeeper:48, runesmith:43, saintknight:28,
  shadowlord:41, shadowqueen:33, siegemaster:42, spellblade:28, tactician:29, titan:38,
  veteran:56, warlord:44, windhunter:30,
  astel:26, belok:25, esben:35, grom:36, haida:26, isaac:24, ivan:54, kai:24,
  kardin:38, lyra:29, marisol:31, morga:34, ophil:23, oswin:52, pio:23, seraphine:26, torbi:28,
};
const UNIT_FACES = {
  warrior: { male: ['s_1', 's_2', 'l_1'], female: ['l_2'] },
  archer:  { male: ['s_2', 'l_1'], female: ['s_1', 'l_2'] },
  mage:    { male: ['s_1', 'l_2'], female: ['s_2', 'l_1'] },
  cleric:  { male: ['s_1', 's_2', 'l_2'], female: ['l_1'] },
  rogue:   { male: ['s_1', 's_2'], female: ['l_1', 'l_2'] },
};
const UNIT_NAMES = {
  male: [
    '레온', '카엘', '브란', '토린', '가렌', '하른', '드레이크', '오스카', '리안', '볼드',
    '케인', '로웬', '에단', '그림', '다리우스', '테오', '자크', '울프', '바르크', '키릴', '노아',
    '에릭', '발터', '휴고', '루카스', '라울', '마티아스', '로난', '세드릭', '루벤', '하겐',
    '카스퍼', '로데릭', '오토', '이삭', '펠릭스', '알빈', '니콜라스', '다니엘', '에밀',
  ],
  female: [
    '아리아', '세릴', '미라', '엘리스', '루나', '실비아', '이벨', '페이', '니아', '시엘',
    '마르타', '벨라', '일레인', '카라', '셀레네', '에린', '모건', '헬가', '아델',
    '그레타', '린다', '카밀라', '프리다', '아녜스', '로제', '클라라', '릴리아', '올리비아', '이네스',
    '리디아', '나탈리아', '에바', '세실리아', '힐다', '베로니카', '플로라', '소피아', '브리타', '엘레나', '아멜리아',
  ],
};
const UNIT_HAIR = [...HAIR_COLORS, '#783c29', '#422d45', '#bb8b52', '#554a44', '#c17859'];

// 의뢰 유형: 스탯 가중치가 다르다
// rule: 능력치 전투(js/stats.js)에서 이긴 것으로 치는 조건 — 'hold' 는 끝까지 버텨도 승리, 없으면 'field'(시간 안에 적을 무너뜨려야 승리)
const QUEST_TYPES = {
  hunt: {
    cat: 'monster', name: '소탕', icon: 'sword', weights: { str: 1.3, dex: 0.8, int: 0.6, hp: 0.12 },
    titles: ['{e} 소탕', '{e} 소굴 소탕', '{e} 무리 퇴치', '날뛰는 {e} 처치'],
  },
  escort: {
    cat: 'monster', name: '호위', icon: 'shield', weights: { str: 1.0, dex: 0.9, int: 0.6, hp: 0.2 }, rule: 'hold',
    titles: ['{p}까지 상단 호위', '{p}행 순례자 호위', '귀족 마차 호위 ({p})', '{p} 보급품 수송 호위'],
  },
  explore: {
    cat: 'monster', name: '탐사', icon: 'map', weights: { str: 0.5, dex: 1.3, int: 1.0, hp: 0.08 },
    titles: ['{p} 지도 작성', '{p} 실종자 수색', '{pOf} 유적 탐사', '{p} 정찰 임무'],   // D39: {pOf}
  },
  magic: {
    cat: 'monster', name: '마법 조사', icon: 'orb', weights: { str: 0.3, dex: 0.6, int: 1.5, hp: 0.06 },
    titles: ['{pOf} 저주 해제', '{p} 마력 이상 조사', '{p} 봉인 강화', '{pOf} 유령 퇴마'],   // D39: {pOf}
  },
  defense: {
    cat: 'monster', name: '방어', icon: 'shield', weights: { str: 1.1, dex: 0.6, int: 0.7, hp: 0.3 }, rule: 'hold',
    titles: ['{p} 방어전', '{eOf} 습격 저지', '{p} 성벽 수비', '{p} 피난민 보호'],   // D39: {eOf}
  },
  // ── 세력 분쟁 의뢰: {t} 대상 세력, {i} 의뢰 세력, {p} 장소 ──
  // D39: {pOf}·{tOf}·{eOf} = 이름 + 「의」 (이름에 이미 「…의 …」가 있으면 「의」 없이 띄어 쓰기), {tGa} = 대상 약칭 + 이/가 (josa).
  //      겹치는 시설 말·세력 약칭은 Game.contractTitle 이 뺀다 (js/contract.js)
  raid: {
    cat: 'conflict', name: '습격', icon: 'sword', weights: { str: 1.2, dex: 1.0, int: 0.5, hp: 0.15 },
    titles: ['{tOf} 보급대 습격', '{p}에서 {t} 군량고 기습', '{t} 정찰대 섬멸', '{p} 인근 {t} 야영지 기습'],   // D39: {tOf} · 「{p}의 {t}」 → 「{p}에서 {t}」
  },
  siege: {
    cat: 'conflict', name: '거점 공략', icon: 'shield', weights: { str: 1.2, dex: 0.6, int: 0.8, hp: 0.25 },
    titles: ['{p} 요새 공략', '{p} 탈환 ({t} 거점)', '{p} 성채 공성전'],   // D39: 「{t}의 {p} 거점 탈환」 → 「{p} 탈환 ({t} 거점)」
  },
  sabotage: {
    cat: 'conflict', name: '공작', icon: 'map', weights: { str: 0.4, dex: 1.4, int: 1.1, hp: 0.05 },
    titles: ['{t} 군수 창고 방화', '{p}에서 {t} 밀서 탈취', '{t} 지휘관 동선 정탐', '{p}에 거짓 소문 퍼뜨리기'],   // D39: 「{p}의 {t}」 → 「{p}에서 {t}」
  },
  rescue: {
    cat: 'conflict', name: '구출', icon: 'heart', weights: { str: 0.8, dex: 1.2, int: 0.8, hp: 0.12 },
    titles: ['{t}에 잡힌 포로 구출', '{p} 감옥 습격', '{t} 진영의 인질 구출'],
  },
  warDefense: {
    cat: 'conflict', name: '방어전', icon: 'shield', weights: { str: 1.1, dex: 0.6, int: 0.7, hp: 0.3 }, rule: 'hold',
    titles: ['{tGa} 노리는 {p} 방어', '{p} 성벽 수비 ({t} 공세)', '{p} 피난민 호송 ({t} 추격)'],   // D39: 「{t}의 침공으로부터」 → 「{tGa} 노리는」 (「천 개의 침의 침공」·「천 개의 침 침공」 없이)
  },
  counterspy: {
    cat: 'conflict', name: '방첩', icon: 'map', weights: { str: 0.6, dex: 1.1, int: 1.2, hp: 0.08 },
    titles: ['{p}에 잠입한 {t} 첩자 색출', '{t} 밀정 체포', '{p}에서 {t} 선동꾼 추적'],   // D39: 「{p}의 {t}」 → 「{p}에서 {t}」
  },
  envoy: {
    cat: 'diplomacy', name: '사절 호위', icon: 'star', weights: { str: 0.9, dex: 0.9, int: 1.0, hp: 0.15 }, rule: 'hold',
    titles: ['{t}{tWith}의 강화 사절 호위', '{p} 회담장 경호', '{t}행 밀사 호위'],
  },
  battle: {
    cat: 'campaign', name: '결전', icon: 'sword', weights: { str: 1.1, dex: 0.8, int: 0.8, hp: 0.2 },
    titles: ['{p} 회전', '{p} 결전', '{p} 공방전'],
  },
  greatHunt: {cat:'monster',name:'토벌',icon:'sword',raidSize:30,weights:{str:1.3,dex:0.8,int:0.6,hp:0.12},titles:['{e} 토벌']},
  grandHunt: {cat:'monster',name:'대토벌',icon:'sword',raidSize:50,weights:{str:1.3,dex:0.8,int:0.6,hp:0.12},titles:['{e} 대토벌']},
};

// 시설 설명은 FACILITY_TUNING(아래) 표에서 만든다 — 글이 코드와 다시 어긋나지 않게 (모든 판: 판의 표 Game.facT() 를 읽는다. 글만이라 md5 는 그대로).
// 비용(baseCost × 1.8^단계)과 단계 수(max)는 그대로
const FACILITIES = {
  dorm:      { name: '길드 여관', max: 5, baseCost: 120, desc: (l) => {
    const D = facTab().dorm, nCo = facNCo();
    return [`여관 침상 ${facBeds(D, l, nCo)}개 (대장은 침상을 쓰지 않음${D.bedsCo ? ` · 용병단 ${nCo}개 기준` : ''})`,
      l ? `쉬는 단원(다친 단원 제외) 피로 회복 +${D.rest * l}/일` : null,
      D.calmAt != null && l >= D.calmAt ? '7일 넘게 쉬어도 의욕 −2/일이 붙지 않음' : null].filter(Boolean).join(' · ');
  } },
  barracks:  { name: '사무실', max: 9, baseCost: 220, desc: (l) => {   // 사무실(키 barracks, 옛 이름 병영). 용병단 인원(대장 1 + 부관 1 + 대원 3)은 사무실과 상관없다 (5인 용병대)
    // 새 규칙 판: 침상은 max(옛 식, 여관·용병단 식)이라 사무실 한 단계가 늘리는 침상은 0~4 — 「용병단마다 +4」 대신 그 단계의 실제 침상 수를 보인다
    // 스카우팅 판 (주인 12-07 답 3): 외부 용병단 시장 2 + ⌊단계 / 2⌋곳을 길드 접수대 대신 사무실이 맡는다 (최대 4곳 그대로 — js/company.js refreshMarket)
    const T = facTab(), nCo = facCompanies(T,l), M = T.tavern.market;
    return `직속 용병단 최대 ${nCo}개${T.dorm.bedsCo ? ` · 여관 침상 ${facBeds(T.dorm, facDorm(), nCo)}개` : ''}${facScout() ? ` · 외부 용병단 시장 최대 ${M[0] + Math.floor(l / M[1])}곳(2주마다 시장을 갱신할 때 반영)` : ''}`;   // Q96 L18-5: 증축해도 시장은 다음 갱신 때 늘어난다 (js/company.js marketFac)
  } },
  training:  { name: '훈련장', max: 5, baseCost: 150, desc: (l) => {
    if (!l) return '아직 없음 (대기 단원 성장 불가)';
    const T = facTab().training, g = T.mentorGap && T.mentorGap[Math.min(l, T.mentorGap.length - 1)];
    const CU = facLive() ? Game.lvT().catchUp : LEVEL_TUNING.catchUp;   // 선배 지도 배율 (Game.catchUpMul — 의뢰·훈련 경험치만)
    // 줄 나눔(\n): 시설 카드는 white-space: pre-line (css .pre-line)
    return [`대기 단원 매일 경험치 +${l * facTrainXp()}`,
      T.share ? `레벨 몫 훈련: 쉬는 대원(대장 제외)이 천장(가장 센 직속 용병단 대원 평균 Lv −${T.ceilGap}) 아래면` : null,
      T.share ? `하루 다음 레벨 경험치의 ${facPct(T.share * l)}% (대기 경험치보다 적으면 대기 경험치)` : null,
      g != null ? '선배 지도: 대장 아닌 대원이 기준 레벨보다 낮으면 의뢰·훈련 경험치 배율' : null,
      g != null ? `(1레벨 차이마다 +${CU.perLevel}배, 최대 ${CU.max}배)` : null,
      g != null ? `선배 지도 기준 레벨: 길드 기대 레벨과 천장 −${g} 중 높은 쪽` : null,   // 단계마다 바뀌는 몫만 따로 한 줄 (시설 카드 「다음:」은 바뀐 줄만 보임)
      facLive() && Game.yearTurns && l>=4 ? `신규 단원 은퇴 사범 지도 · 레벨 차이 1당 추가 경험치 +${(l-3)*2}%p` : null,
      T.promoCut ? `상급·최상급 승급비 −${facPct(T.promoCut * l)}%` : null].filter(Boolean).join('\n');
  } },
  infirmary: { name: '의무실', max: 5, baseCost: 130, desc: (l) => {
    const I = facTab().infirmary;
    // 줄 나눔(\n): 회복·출격 피로 / 집 피로 회복 / 부상·전사 확률 / 재활 (시설 카드 css .pre-line)
    const line = (...a) => a.filter(Boolean).join(' · ') || null;
    return [line(`부상 회복 속도 ${Math.round(100 * (1 + l * I.heal))}%`, l && I.march ? `출격 피로 −${facPct(I.march * l)}%` : null),
      l && I.rest ? `집에 있는 단원(다친 단원 포함) 피로 회복 +${I.rest * l}/일` : null,
      line(l && I.injury ? `부상 확률 −${facPct(I.injury * l)}%` : null, l && I.death ? `전사 확률 −${facPct(I.death * l)}%` : null),
      I.rehabAt != null && l >= I.rehabAt ? '재활: 훈련장이 있으면 다친 단원도 훈련장 경험치' : null].filter(Boolean).join('\n');
  } },
  tavern:    { name: '길드 접수대', max: 5, baseCost: 140, desc: (l) => {
    const V = facTab().tavern, C = facVetCapT();
    // 스카우팅 판 (s.scoutRule, js/scout.js): 주간 지원자·띠·숙련병 스카우트 인원. 숙련병 레벨 +단계는 숙련 지원자 기준 레벨(Ls) 윗 묶음 안에만 남아
    // 기대 레벨 20 전에만 뜻이 있다 (그 뒤는 lateFloor = lateCap 이 지운다). 시장 줄은 사무실로 옮겼다 (주인 12-07 답 3 — barracks.desc)
    if (facScout()) {
      const H = SCOUT_RULES.home, S = SCOUT_RULES.send;
      let n = S.n[0];
      S.at.forEach((a, i) => { if (l >= a && S.n[i] != null) n = S.n[i]; });
      // D51 A1: 시설 단계만의 값 (접수원·거점 덤은 시설 카드의 「지금 합계」 줄 — js/ui-tabs.js tavernNowLine). 다음 단계 미리보기도 이 함수라 지금 상태를 읽지 않는다
      return [`시설만으로 주간 지원자 ${H.n + H.perTavern2 * Math.floor(l / 2)}명`, l >= H.narrowAt ? '본거지 지원자 성장률 띠 한 칸 좁게' : null, `숙련병 스카우트 ${n}명`,
        Game.parLevel() < 20 && l ? `숙련병 기본 레벨 +${V.vet * l}(스카우트 실제 레벨은 훈련 천장·레벨 상한 적용)` : null].filter(Boolean).join(' · ');   // Q96 L18-1: 실레벨은 js/scout.js scoutLevel
    }
    return `${V.vet * l ? `숙련병 레벨 +${V.vet * l}` : '숙련병 레벨 보너스 없음'} (상한 Lv${facVetCap()}${C.gap != null ? `: 기대 레벨 −${C.gap}, 최소 ${C.min}` : ''}), 용병단 시장 최대 ${V.market[0] + Math.floor(l / V.market[1])}곳(2주마다 시장을 갱신할 때 반영)`;
  } },
  board:     { name: '의뢰 게시판', max: 5, baseCost: 160, desc: (l) => {
    const B = facTab().board;
    return `${B.slots * l ? `일반 의뢰 자리 +${B.slots * l}개` : '일반 의뢰 자리 보너스 없음'} · ${B.pay * l ? `의뢰 보수 +${facPct(B.pay * l)}%` : '의뢰 보수 보너스 없음'}`;
  } },
  forge:     { name: '유통망', max: 5, baseCost: 200, desc: (l) => {
    const F = facTab().forge;
    // 최대 등급 +1 은 상점(shopMaxTier)과 의뢰 전리품 등급(js/contract.js 출격 때 정함) 둘 다에 붙는다 — 주인 12-07 「예」로 그대로 두고 드러낸다 (scouting_recruit.md §14.2 질문 2)
    const tier = l >= F.tierAt ? '상점·확률 전리품 최대 등급 +1' : `${F.tierAt}단계부터 상점·확률 전리품 최대 등급 +1`;   // 전리품 등급은 출격 때 정한다 (아래 줄 끝 L9 E7)
    return (l ? `${tier} · 진열 ${F.shelf[0] + F.shelf[1] * l}개 · 가격 −${facPct(F.cut * l)}%` : `상점 진열 ${F.shelf[0]}개 · ${tier}`) + ' (확률 전리품 등급은 출격 때 정함)';
  } },
};
// ───────── 길드 스태프 (스카우팅 판만 — docs/plans/2026-12-07_scouting_recruit.md §5, v3 짝) ─────────
// 시설마다 한 자리(fac 이 1단계 이상이면 열림). 효과는 그 시설 효과 위에 붙는 작은 독립 항 — 시설 단계·설명·표는 그대로.
// fx[항목] = [견습, 숙련, 명인]. 상한(출정 피로 합 0.5 · 훈련 ×1.3 · 스카우트 5명)은 SCOUT_RULES.staff.limits. 주급·계약금·찾는 길은 SCOUT_RULES.staff (js/unit_rules.js)
//   keeper    관리인   길드 여관  주급을 다 받은 정산 날 집 단원 사기 +1/+2/+3 (morale) · 집 피로 회복 +2/+4/+6/일 (rest, 다친 단원도) · 숙련부터 calm
//   secretary 비서     사무실     새 얼굴 응집력 −6 → −4/−2/0 (coh) · 창설 응집력 20 → 25/30/35 (found) · 카드 남은 날 +1/+2/+3 (hold)
//   trainer   사범     훈련장     천장 아래·대장 아닌 대원 훈련 경험치 ×1.1/×1.2/×1.3 (xp)
//   medic     의무관   의무실     부상 회복 의무실 항 +0.15/+0.30/+0.45 (heal) · 출정 피로 −4/−8/−12% (march, 의무실과 합쳐 상한 50%)
//   clerk     접수원   길드 접수대 본거지 주간 지원자 +1/+1/+2 (home) · 숙련부터 띠 한 칸 좁게 (narrow, 최소 2글자) · 명인 숙련병 스카우트 +1명 (send)
//   informant 정보상   의뢰 게시판 일반 의뢰 자리 +1/+2/+3 (slots) · 숙련부터 영웅 소문 ×1.25 (hero — Game.scoutInformantMul)
//   merchant  전속상인 유통망     상점 진열 +2/+3/+4 (shelf) · 명인 상점 최대 등급 +1 (tier — Game.shopTierShown, 전리품에는 안 붙음)
// text(fx, a, b): 등급 a~b 띠의 효과 글 (a === b 면 한 등급) — 숫자는 fx 표에서만 읽는다 (Game.staffText). SCOUT_RULES.staff.live 의 역할만 카드로 나오고 효과가 붙는다 (P2 부터 7역)
const STAFF_GRADES = ['견습', '숙련', '명인'];
// 띠 글: 배열 arr 의 a~b 칸 (같으면 한 값). f 로 글자를 만든다
const staffRange = (arr, a, b, f = String) => (f(arr[a]) === f(arr[b]) ? f(arr[a]) : `${f(arr[a])}~${f(arr[b])}`);
const staffPct = (x) => Math.round(x * 100);
// 「from 등급부터」 붙는 항: 띠 [a, b] 가 그 등급에 다 들어가면 그냥, 걸치면 「숙련부터」/「명인이면」을 붙인다. 띠 끝이 못 미치면 null
const staffFrom = (arr, a, b, text) => {
  const from = arr.findIndex((v) => v);
  if (from < 0 || b < from) return null;
  return a >= from ? text : `${from === 1 ? '숙련부터' : '명인이면'} ${text}`;
};
const STAFF_ROLES = {
  keeper:    { name: '관리인', fac: 'dorm', fx: { morale: [1, 2, 3], rest: [2, 4, 6], calm: [0, 1, 1] },
    text: (X, a, b = a) => [`주급을 다 받은 정산 때 집에 있는 단원 의욕 +${staffRange(X.morale, a, b)}`, `집에 있는 단원(다친 단원 포함) 피로 회복 +${staffRange(X.rest, a, b)}/일`,
      staffFrom(X.calm, a, b, '7일 넘게 쉬어도 의욕 −2/일 없음')].filter(Boolean).join(' · ') },
  secretary: { name: '비서', fac: 'barracks', fx: { coh: [2, 4, 6], found: [5, 10, 15], hold: [1, 2, 3] },
    // 화면 이름은 「결속도」(용병단 탭·HUD 와 같게 — 코드·계획의 「응집력」). 기준값(새 얼굴 −6 · 창설 20)을 앞에 붙여 손해로 읽히지 않게
    text: (X, a, b = a) => `새 얼굴 결속도 −6 → ${staffRange(X.coh.map((v) => Math.max(0, 6 - v)), a, b, (v) => (v ? `−${v}` : '0'))} · 창설 결속도 20 → ${staffRange(X.found.map((v) => 20 + v), a, b)} · 스태프 후보 카드·스카우트·수배 지원자 남은 날 +${staffRange(X.hold, a, b)}일` },
  trainer:   { name: '사범', fac: 'training', fx: { xp: [0.1, 0.2, 0.3] },
    text: (X, a, b = a) => `천장 아래 대원(대장 제외) 훈련 경험치 +${staffRange(X.xp, a, b, staffPct)}%` },
  medic:     { name: '의무관', fac: 'infirmary', fx: { heal: [0.15, 0.3, 0.45], march: [0.04, 0.08, 0.12] },
    // Q96 L18-3: 의무실 항(1 + 단계 × heal)에 더한 뒤 교단·명소·특성 배율 (js/game.js dailyHeal) — 지금 회복량의 % 가 아니다
    text: (X, a, b = a) => `매일 기본 부상 회복 +${staffRange(X.heal, a, b, (v) => v.toFixed(2))}일(의무실과 더한 뒤 다른 보정 적용) · 출격 피로 −${staffRange(X.march, a, b, staffPct)}% (의무실과 합쳐 최대 50%)` },
  clerk:     { name: '접수원', fac: 'tavern', fx: { home: [1, 1, 2], narrow: [0, 1, 1], send: [0, 0, 1] },
    text: (X, a, b = a) => [`주간 지원자 +${staffRange(X.home, a, b)}명`, staffFrom(X.narrow, a, b, '본거지 지원자 성장률 띠 한 칸 좁게(최소 두 글자)'), staffFrom(X.send, a, b, '숙련병 스카우트 +1명')].filter(Boolean).join(' · ') },
  informant: { name: '정보상', fac: 'board', fx: { slots: [1, 2, 3], hero: [0, 1.25, 1.25] },
    text: (X, a, b = a) => [`일반 의뢰 자리 +${staffRange(X.slots, a, b)}개`, staffFrom(X.hero, a, b, '영웅 소문 ×1.25')].filter(Boolean).join(' · ') },
  merchant:  { name: '전속상인', fac: 'forge', fx: { shelf: [2, 3, 4], tier: [0, 0, 1] },
    text: (X, a, b = a) => [`다음 입고부터 상점 진열 +${staffRange(X.shelf, a, b)}개`, staffFrom(X.tier, a, b, '상점 최대 등급 +1(5등급 한도, 전리품 제외)')].filter(Boolean).join(' · ') },
};
// 시설 조정값 (후반 성장 개편 §7, docs/plans/2026-12-04_late_growth_top_tier.md). 윗단이 「옛 표」(옛 저장과 PACE_RULES 를 끈 새 게임 — 지금 효과 그대로).
// pace 는 s.paceRule >= 3 인 판(Game.facPace() — P1 성장 쪽 판 1 · 등급 쪽 판 2 는 옛 표)만 읽는 「새 표」 덮어쓰기 (FACILITY_PACE, Game.facT()).
//   dorm: beds [기본, 단계당] 침상 (옛 6 + 3×단계). bedsCo [기본, 단계당, 최대 용병단당] 이 있으면 둘 중 큰 쪽 (옛 null — 새 표 2 + 2×단계 + 4×최대 용병단:
//         사무실 4·여관 5 면 32). rest: 쉬는 단원 피로 회복 +rest×단계/일 (옛에도 있던 숨은 효과 2). calmAt: 이 단계부터 「7일 넘게 쉬면 사기 −2」 없음 (옛 null)
//   barracks.co: 4단계까지 co[0] + co[1]×단계, 이후 단계당 2개 추가 (facCompanies)
//   training: 쉬는 단원 경험치 단계 × LEVEL_TUNING.trainXp (7, 레벨 표 쪽 값 — 지도 배율 받음) 에 더해
//         share: 「레벨 몫 훈련」 대장 아닌 쉬는 대원이 훈련 천장(가장 센 직속 용병단의 대장 아닌 평균 레벨 − ceilGap) 아래면 하루 max(trainXp×단계, share×단계×자기 다음 레벨 경험치) (옛 0)
//         mentorGap[단계]: 「선배 지도 넓힘」 대장 아닌 대원의 기대 레벨 = max(등급 기대 레벨, 천장 − mentorGap[단계]) (옛 null)
//         promoCut: 상급·최상급 승급비 −promoCut×단계 (옛 0, Game.promoteCost)
//   infirmary: heal 부상 회복 ×(1 + heal×단계). rest 쉬는 단원 피로 회복 +rest×단계/일 (여관과 더함). march 출정 피로 −march×단계.
//         injury·death 부상·사망 확률 −×단계 (전투·굴림 판정 모두). rehabAt 이 단계부터 다친 단원도 훈련장 경험치 (옛 모두 0·null)
//   tavern: 숙련병 레벨 +vet×단계 (상한은 LEVEL_TUNING.lateCaps.vet — 새 규칙 판은 기대 레벨 − 10), 용병단 시장 market[0] + ⌊단계 / market[1]⌋곳
//   board: 일반 의뢰 자리 +slots×단계, 보상 +pay×단계. forge: tierAt 단계부터 상점 등급 +1, 진열 shelf[0] + shelf[1]×단계, 가격 −cut×단계
// 도구는 스크립트 앞머리에 var FACILITY_KNOBS = { pace: { training: { share: 0.01 } } } 처럼 두어 덮어쓴다 (봇: SIM_FACILITY_KNOBS). 옛 표 전부: tools/sim/profiles/old_facility.json
const FACILITY_TUNING = {
  dorm: { beds: [6, 3], bedsCo: null, rest: 2, calmAt: null },
  barracks: { co: [1, 1] },
  training: { share: 0, ceilGap: 2, mentorGap: null, promoCut: 0 },
  infirmary: { heal: 0.5, rest: 0, march: 0, injury: 0, death: 0, rehabAt: null },
  tavern: { vet: 1, market: [2, 2] },
  board: { slots: 1, pay: 0.08 },
  forge: { tierAt: 3, shelf: [4, 1], cut: 0.04 },
  pace: {
    dorm: { bedsCo: [2, 2, 4], calmAt: 3 },
    training: { share: 0.012, mentorGap: [null, 8, 6, 4, 3, 2], promoCut: 0.06 },
    infirmary: { rest: 2, march: 0.08, injury: 0.1, death: 0.1, rehabAt: 3 },
  },
};
// 덮어쓰기: 객체는 깊이 합치고 배열·null 은 통째로 바꾼다 (js/classes.js mergeLv 와 같은 규칙 — data.js 가 먼저 읽혀 따로 둔다. RANK_TUNING 도 이것을 쓴다)
function mergeTune(dst, src) {
  Object.keys(src).forEach((k) => {
    if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k]) && dst[k] && typeof dst[k] === 'object' && !Array.isArray(dst[k])) mergeTune(dst[k], src[k]);
    else dst[k] = src[k] && typeof src[k] === 'object' ? JSON.parse(JSON.stringify(src[k])) : src[k];
  });
}
if (typeof FACILITY_KNOBS !== 'undefined' && FACILITY_KNOBS) mergeTune(FACILITY_TUNING, FACILITY_KNOBS);
// 새 표 = 옛 표(pace 뺀 깊은 사본) 위에 pace 를 덮은 것. 판 중간에 바뀌지 않는다
const FACILITY_PACE = (() => {
  const t = JSON.parse(JSON.stringify({ ...FACILITY_TUNING, pace: undefined }));
  if (FACILITY_TUNING.pace) mergeTune(t, FACILITY_TUNING.pace);
  return t;
})();
// 설명 글 도우미: 게임 상태가 있으면 그 판의 표 (Game.facT — 새 규칙 판은 FACILITY_PACE), 없으면 옛 표
const facLive = () => typeof Game !== 'undefined' && !!Game.state && typeof Game.facT === 'function';
const facTab = () => (facLive() ? Game.facT() : FACILITY_TUNING);
const facScout = () => facLive() && !!Game.state.scoutRule && typeof SCOUT_RULES !== 'undefined';   // 스카우팅 판의 설명 글 (js/scout.js)
const facNCo = () => (facLive() ? Game.maxCompanies() : 1);
const facDorm = () => (facLive() ? Game.state.facilities.dorm : 0);
const facTrainXp = () => (facLive() ? Game.lvT().trainXp : LEVEL_TUNING.trainXp);
const facVetCapT = () => (facLive() ? Game.lvT() : LEVEL_TUNING).lateCaps.vet;   // 숙련병 상한 표 (레벨 표 쪽 lateCaps.vet)
const facVetCap = () => (facLive() ? Game.lateCap('vet') : LEVEL_TUNING.lateCaps.vet.min);
const facPct = (x) => Math.round(x * 1000) / 10;   // 0.012 × 5 → 6, 0.08 × 3 → 24
// 여관 침상 (Game.capacity 와 설명이 같이 쓴다): 옛 식 beds, bedsCo 가 있으면 둘 중 큰 쪽 — 옛 식보다 줄어드는 경우는 없다
// Preserve existing offices. Each regional administration adds three commands.
const facCompanies = (T,lv) => T.barracks.co[0]+T.barracks.co[1]*lv+2*Math.max(0,lv-4);
const facBeds = (D, lv, nCo) => { const n = D.beds[0] + D.beds[1] * lv; return D.bedsCo ? Math.max(n, D.bedsCo[0] + D.bedsCo[1] * lv + D.bedsCo[2] * nCo) : n; };

const RANKS = [
  { name: 'F', rep: 0 },
  { name: 'E', rep: 80 },
  { name: 'D', rep: 260 },
  { name: 'C', rep: 600 },
  { name: 'B', rep: 1100 },
  { name: 'A', rep: 1900 },
  { name: 'S', rep: 3200 },
];
// 명성·등급 조정값 (후반 성장 개편 §3.3, docs/plans/2026-12-04_late_growth_top_tier.md). 윗단이 「옛 표」(옛 저장과 PACE_RULES 를 끈 새 게임 —
// 명성만으로 등급, 봉인은 몰리면 바로 깨짐). pace 는 s.paceRule >= 2 인 판(Game.rankPace() — P1 때 만든 판 1 은 옛 표)만 읽는 「새 표」 덮어쓰기 (RANK_PACE, Game.rkT()).
//   exam: { 등급 이름: [조항, ...] } 승급 심사 (옛 null = 심사 없음). 조항 = [용병단 수, 대장 아닌 대원 모두의 최소 단계(0 아무거나 · 1 상급 · 2 최상급),
//         대장 아닌 대원 평균 레벨, 대장 최소 레벨]. 직속 용병단은 대장 포함 4명 이상이면 센다. 일반 대원·세력 정예의 단계는 직업(classTier),
//         특별 용병(영웅)은 레벨로 (≥20 최상급 · ≥10 상급, Game.examTier). 등급 = min(명성 등급, 심사 등급 s.gateRank) (Game.rankIndex)
//   midRep: 전투 모드 중반 명성 덤 (옛 null = Stats.KN.BM_MID_REP 2.25 그대로, 새 표 1.0 — 가장 높을 때 ×2)
//   sealGate: 큰 봉인 준비 { rank, clauses, rollClauses, backstopDay } (옛 null = 없음). 길드가 rank 등급 + clauses 를 갖추기 전에는 큰 재앙이 깨어날 봉인이
//         버틴다 (s.sealWait, js/faction.js sealHold). backstopDay 일이 지나면 준비와 상관없이 깨진다 (null = 뒷문 없음, 준비될 때까지 버팀). 봉인의 속삭임이 깨는 봉인(그 세력이 몬 봉인·
//         180일 붕괴)도 같은 길이라 준비를 기다린다. tbWait: 속삭임의 발동 판정(100~130일)까지 준비된 날부터 같은 길이의 창으로 미룬다.
//         false(기본): 옛 창 그대로 — 봇 전투 16판에서 true 는 준비된 날 버티던 봉인이 없던 4판이 구원 305~352일로 밀렸다 (false 는 15판 197~262일 · 해방 1판)
// 도구는 스크립트 앞머리에 var RANK_KNOBS = { pace: { exam: null } } 처럼 두어 덮어쓴다 (봇: SIM_RANK_KNOBS). 옛 표 전부: tools/sim/profiles/old_rank.json
const RANK_TUNING = {
  exam: null,
  midRep: null,
  sealGate: null,
  pace: {
    exam: { B: [[1, 1, 12, 10], [2, 0, 8, 0]], A: [[1, 2, 22, 20], [3, 1, 15, 0]], S: [[3, 2, 35, 30], [5, 1, 25, 0]] },
    midRep: 1.0,
    // 전투 S1 (GPT D21d, 주인 12-05): 직속 5개 단 각각 최상급·평균 50 + 주력 3개 52·대장 45. 날짜 뒷문 없음 (null)
    sealGate: { rank: 'S', clauses: [[3, 2, 52, 45], [5, 2, 50, 0]],
      rollClauses: [[3, 2, 36, 35], [5, 2, 34, 0]],  // 굴림 R2 (D66)
      backstopDay: null, tbWait: false },
  },
};
// 덮어쓰기: 시설 표와 같은 규칙 (mergeTune — 위)
const mergeRk = mergeTune;
if (typeof RANK_KNOBS !== 'undefined' && RANK_KNOBS) mergeRk(RANK_TUNING, RANK_KNOBS);
// 새 표 = 옛 표(pace 뺀 깊은 사본) 위에 pace 를 덮은 것. 판 중간에 바뀌지 않는다
const RANK_PACE = (() => {
  const t = JSON.parse(JSON.stringify({ ...RANK_TUNING, pace: undefined }));
  if (RANK_TUNING.pace) mergeRk(t, RANK_TUNING.pace);
  return t;
})();

const RANDOM_EVENTS = [
  {
    text: '떠돌이 상인이 잡동사니를 비싸게 사 갔습니다.',
    run: (g) => { const v = 20 + g.rankIndex() * 15; g.state.gold += v; return `금화 +${v}`; },
  },
  {
    text: '익명의 후원자가 길드에 기부금을 보냈습니다.',
    run: (g) => { const v = 40 + g.rankIndex() * 25; g.state.gold += v; return `금화 +${v}`; },
  },
  {
    text: '음유시인이 길드 용병단들의 무용담을 노래로 퍼뜨렸습니다.',
    run: (g) => `명성 +${g.addRep(5 + g.rankIndex() * 4)}`,
  },
  {
    text: '주점에서 난투극이 벌어졌습니다!',
    run: (g) => {
      const idle = g.state.mercs.filter((m) => m.status === 'idle');
      if (!idle.length) return '다행히 단원은 없었습니다.';
      const m = idle[Math.floor(Math.random() * idle.length)];
      m.status = 'injured'; m.injury = 2;
      const fine = 15; g.state.gold -= fine;
      return `${m.name} 부상(2일), 배상금 -${fine}`;
    },
  },
  {
    run: (g) => {
      const idle = g.state.mercs.filter((m) => m.status === 'idle');
      if (!idle.length) return '대련할 단원이 없어 훈련이 열리지 않았습니다.';
      const m = idle[Math.floor(Math.random() * idle.length)];
      const lv = g.gainExp(m, 25);
      return `단원들끼리 대련을 하며 실력을 갈고닦았습니다. (${m.name} 경험치 +25${lv ? ' · 레벨 상승!' : ''})`;
    },
  },
  {
    run: (g) => {
      const idle = g.state.mercs.filter((m) => m.status !== 'quest');
      if (idle.length < 2) return '길드에 남은 단원이 적어 말다툼은 없었습니다.';
      const [a, b] = shuffle(idle);
      g.addRel(a, b, -15); g.changeMorale(a, -5); g.changeMorale(b, -5);
      return `단원 둘이 사소한 일로 크게 말다툼을 벌였습니다. (${a.name}·${b.name} 관계 악화)`;
    },
  },
  {
    run: (g) => {
      const idle = g.state.mercs.filter((m) => m.status !== 'quest');
      if (idle.length < 2) return '함께 술을 마실 단원이 없었습니다.';
      const [a, b] = shuffle(idle);
      g.addRel(a, b, 12); g.changeMorale(a, 4); g.changeMorale(b, 4);
      return `단원 둘이 밤새 술잔을 기울이며 속 얘기를 나눴습니다. (${a.name}·${b.name} 관계 개선)`;
    },
  },
];


// 패권 섬멸전 (paceRule >= 5 판만 — Game.warPace(). 주인 12-05 시험판 피드백 「패권국이 너무 안정적, 재앙이 너무 늦다」 시안 — 첫 시험값)
// 패권 세력이 영지 at 곳 이상을 after 일 뒤에 days 일 이어 쥐면 「과팽창」: 다른 패권이 섬멸전을 선포하고, 과팽창 세력과 맞닿은 세력이 연합한다.
// 섬멸전은 강화가 없고 (상한 무시), 두 패권의 수도 보호가 서로와 연합에게 풀리며, 어느 한 패권이 멸망해야 끝난다 (패권마다 게임당 한 번, 한 번에 하나).
//   press: 날마다 과팽창 세력이 연합 하나를 한 번 더 누를 확률 (전면전의 0.85 와 같은 틀). rivalPress·allyPress: 경쟁 패권·연합 세력이 과팽창 세력을 한 번 더 누를 확률
//   overMul: 섬멸전 동안 과팽창 패권의 국력 배율 (사방이 전선)
//   capShare: 수도 보호는 그 패권이 섬멸전 시작 때 영지의 이 몫 이하로 줄어야 풀린다
//   capitalFall: 수도를 잃은 패권은 (영지가 capShare 이하면) 그날 무너진다 (남은 영지는 맞닿은 상대 세력에게 — 멸망)
//   sealNow: 섬멸전에 든 패권이 몰리면 그 큰 봉인은 길드 준비(sealGate)를 기다리지 않고 깨진다 (주인 12-05 「섬멸전 + 바로 깨짐」)
// 도구: var WAR_KNOBS = { ... } 로 덮음
const HEGEMON_WAR = { off: false, at: 24, days: 10, after: 60, press: 0.6, rivalPress: 0.85, allyPress: 0.3, capitalFall: true, capShare: 0.6, overMul: 0.6, sealNow: true };
if (typeof WAR_KNOBS !== 'undefined' && WAR_KNOBS) Object.assign(HEGEMON_WAR, WAR_KNOBS);
