// 세계 1: 13 지방의 옛 대륙 (2026-11 까지의 세계 그대로). js/world.js installWorld(1) 이 모듈 식별자에 채운다
// 옛 js/world.js 의 문자열을 그대로 옮겼다. adjacency 는 옛 provinceAt 래스터 규칙(320×180, 2px 격자)이 계산하던 값을 얼려 둔 것
// (순서까지 같다 — 검사: node tools/world/check_equal.js). 손으로 고치지 않는다.
'use strict';

const WORLD_V1 = {
  id: 1,
  map: { w: 320, h: 180 },
  home: 'royal',
  factionKeys: ['crown', 'north', 'cities', 'church', 'elves', 'clans'],
  calamityKeys: ['beasts', 'demons'],
  // 세력의 수도: 일상적인 전선 압박으로는 함락되지 않는다 (결전·공성으로만)
  capitals: { crown: 'royal', north: 'valen', cities: 'port', church: 'sanctum', elves: 'silverwood', clans: 'redsand' },
  // 시작 시 세력 관계 (-100 ~ 100)
  initialRelations: {
    'crown|north': -65, 'crown|cities': 20, 'crown|church': 40, 'crown|elves': -25, 'crown|clans': -35,
    'north|cities': -10, 'north|church': 5, 'north|elves': -5, 'north|clans': -20,
    'cities|church': -10, 'cities|elves': 0, 'cities|clans': -45,
    'church|elves': -45, 'church|clans': -55,
    'elves|clans': -10,
  },
  initialWars: [['crown', 'north'], ['cities', 'clans']],
  // 세계 진행 조정값 (js/faction.js, docs/world_v2/migration.md §4). 세계 1 은 2026-11 의 동작 그대로 (md5 기준)
  // warCap/warCapPer 전쟁 상한 (전체/세력당), pressChance·pressMul 하루 전선 압박 확률·피해 배율, focusDays 집중 전선 (0 = 날마다 무작위 전선),
  // provinceWeight 영지당 국력, modCap 의뢰 mod 상한 (0 = 없음), startControl 시작 장악도, campaignFlipAt 길드 없는 결전 승리로 넘어가는 장악도 (0 = 안 넘어감),
  // lastStandShare 결사 항전 몫 (0 = 2곳 이하), afterCalamityPay 재앙 토벌 뒤 의뢰 보수 배율 (0 = 그대로, js/contract.js makeContract),
  // nearBoard 초반 가까운 의뢰 (null = 끔 — 게시판·난수 그대로, js/contract.js nearBoardCheck)
  tuning: { warCap: 3, warCapPer: 2, pressChance: 0.6, pressMul: 1, focusDays: 0, provinceWeight: 12, modCap: 0, startControl: { core: 70, border: 70 }, campaignFlipAt: 0, lastStandShare: 0, afterCalamityPay: 0, nearBoard: null },
  // tier: 활동에 필요한 길드 등급, terrain: 지형(몬스터·배경), pos: 320×180 지도 위 중심
  provinces: {
    royal:      { short: '왕도', name: '왕도 크라운홀', terrain: 'plains', owner: 'crown', tier: 0, pos: [150, 112], home: true,
      places: ['왕도 외곽', '왕궁 지하수로', '상업 지구', '왕립 창고'] },
    wheat:      { short: '밀밭', name: '금빛 밀밭', terrain: 'plains', owner: 'crown', tier: 0, pos: [110, 142],
      places: ['밀밭 마을', '오래된 풍차', '곡물 창고', '강변 나루'] },
    border:     { short: '국경령', name: '동부 국경령', terrain: 'plains', owner: 'crown', tier: 0, pos: [196, 112],
      places: ['국경 요새', '동부 검문소', '국경 마을', '감시탑'] },
    silverwood: { short: '은빛 숲', name: '은빛 숲', terrain: 'forest', owner: 'elves', tier: 1, pos: [84, 84],
      places: ['은빛 숲 마을', '엘프 유적', '달빛 샘', '벌목 야영지'] },
    deepwood:   { short: '고대 숲', name: '고대 숲 심부', terrain: 'forest', owner: 'elves', tier: 3, pos: [42, 54],
      places: ['세계수 그루터기', '거미 골짜기', '고대 숲 사원', '이끼 낀 폐허'] },
    mist:       { short: '안개 늪', name: '안개 늪지', terrain: 'swamp', owner: 'church', tier: 2, pos: [50, 144],
      places: ['가라앉은 수도원', '마녀의 오두막', '마탑 폐허', '늪지 마을'] },
    valen:      { short: '발렌', name: '발렌 공작령', terrain: 'plains', owner: 'north', tier: 2, pos: [144, 66],
      places: ['발렌 성', '공작령 영지', '북부 가도', '기사 훈련장'] },
    frost:      { short: '서리 협곡', name: '서리 협곡', terrain: 'frost', owner: 'north', tier: 4, pos: [104, 24],
      places: ['북부 요새', '빙하 동굴', '얼어붙은 지하묘지', '서리 고개'] },
    sanctum:    { short: '대성당령', name: '성광 대성당령', terrain: 'holy', owner: 'church', tier: 2, pos: [206, 66],
      places: ['성광 대성당', '순례자의 길', '심문소', '수도원 서고'] },
    port:       { short: '세렌', name: '항구 도시 세렌', terrain: 'coast', owner: 'cities', tier: 1, pos: [230, 154],
      places: ['세렌 항구', '의회 회관', '조선소', '밀수꾼 부두'] },
    oasis:      { short: '오아시스', name: '오아시스 교역로', terrain: 'desert', owner: 'cities', tier: 3, pos: [290, 150],
      places: ['오아시스 도시', '피의 투기장', '사막 교역소', '노예 시장'] },
    redsand:    { short: '붉은 모래', name: '붉은 모래 황야', terrain: 'desert', owner: 'clans', tier: 3, pos: [262, 104],
      places: ['붉은 모래 야영지', '부족 회합지', '바위 요새', '모래 신전'] },
    dragon:     { short: '용의 등뼈', name: '용의 등뼈 산맥', terrain: 'mountain', owner: 'clans', tier: 5, pos: [270, 40],
      places: ['용암 동굴', '고대 용의 둥지', '불타는 성채', '오크 산채'] },
  },
  // 육지로 맞닿은 지방 (옛 provinceAt 래스터에서 얼린 값)
  adjacency: {
    royal: ['valen', 'border', 'silverwood', 'wheat'],
    wheat: ['silverwood', 'royal', 'mist'],
    border: ['sanctum', 'royal', 'redsand', 'port'],
    silverwood: ['deepwood', 'frost', 'valen', 'royal', 'wheat', 'mist'],
    deepwood: ['frost', 'silverwood'],
    mist: ['silverwood', 'wheat'],
    valen: ['frost', 'sanctum', 'silverwood', 'royal'],
    frost: ['deepwood', 'valen', 'silverwood'],
    sanctum: ['dragon', 'valen', 'redsand', 'border'],
    port: ['border', 'redsand', 'oasis'],
    oasis: ['redsand', 'port'],
    redsand: ['dragon', 'sanctum', 'border', 'oasis', 'port'],
    dragon: ['sanctum', 'redsand'],
  },
};
