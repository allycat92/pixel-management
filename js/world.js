// 세계 데이터: 세력, 지방(영토), 용병단 이름·성향
'use strict';

// ───────── 세력 ─────────
// strength: 기본 국력, soldier: 전투 연출에 쓰는 병사 외형
const FACTIONS = {
  crown: {
    name: '아스트라 왕국', short: '왕국', color: '#3d5a9c', accent: '#d9a441', strength: 135, hegemon: true, unitName: '왕국군',
    desc: '대륙의 패권국. 고대의 용과 맺은 맹약으로 마물을 봉인해 왔으며, 그 힘을 바탕으로 대륙 전체를 한 왕관 아래 두려 한다.',
    perk: { key: 'tax', desc: '직속 단원 주급·고용비 -10% (세금 감면)' },
    soldier: { skins: ['#f2c9a0', '#e0ac7e', '#c68a5c'], hairs: ['#2b1d14', '#5a3720', '#a8642a'], classes: ['warrior', 'warrior', 'archer', 'mage'] },
  },
  north: {
    name: '북부 귀족 연합', short: '북부', color: '#6b3d7a', accent: '#c9c2b8', strength: 70, unitName: '공작가 기사단',
    desc: '발렌 공작가를 중심으로 뭉친 북부 귀족들. 왕권 강화에 반발하며 자치를 요구한다.',
    perk: { key: 'recruit', desc: '숙련병 기준 레벨 +2 (상한 적용)' },
    soldier: { skins: ['#f5d6b8', '#f2c9a0'], hairs: ['#c9c2b8', '#e3c565', '#2b1d14'], classes: ['warrior', 'warrior', 'archer', 'cleric'] },
  },
  cities: {
    name: '자유 도시 연맹', short: '자유 도시', color: '#2e8a8a', accent: '#f2c94c', strength: 55, unitName: '도시 경비대',
    desc: '항구와 교역로를 쥔 상인 의회. 돈으로 군대를 사고, 돈으로 전쟁을 끝낸다.',
    perk: { key: 'shop', desc: '상점 장비 구입가 -15%' },
    soldier: { skins: ['#e0ac7e', '#c68a5c', '#8d5a3b'], hairs: ['#2b1d14', '#8c2f2f', '#3a3f6b'], classes: ['archer', 'warrior', 'rogue', 'mage'] },
  },
  church: {
    name: '성광 교단', short: '교단', color: '#d8cfb0', accent: '#b8862a', strength: 120, hegemon: true, unitName: '성광 기사단',
    desc: '대륙의 또 다른 패권. 성광의 봉인으로 마계의 문을 막아 왔다고 전해진다. 자비를 설교하지만, 이종족과 이단에게는 성전을 선포한다.',
    perk: { key: 'heal', desc: '부상 회복 속도 +50%' },
    soldier: { skins: ['#f2c9a0', '#f5d6b8'], hairs: ['#c9c2b8', '#e3c565'], classes: ['cleric', 'warrior', 'cleric', 'mage'] },
  },
  elves: {
    name: '은빛 숲 엘프', short: '엘프', color: '#3f8a3a', accent: '#a7d26a', strength: 40, unitName: '숲 순찰대',
    desc: '고대 숲을 지키는 엘프들. 인간의 개척과 벌목에 날을 세우고 있다.',
    perk: { key: 'forest', desc: '숲 지형 의뢰 이동 -1일' },
    soldier: { skins: ['#f5d6b8'], hairs: ['#e3c565', '#c9c2b8', '#a7d26a'], classes: ['archer', 'archer', 'mage', 'rogue'] },
  },
  clans: {
    name: '붉은 모래 부족 연합', short: '부족 연합', color: '#a8402a', accent: '#e8d5a3', strength: 75, unitName: '부족 전사단',
    desc: '오크와 사막 부족들의 느슨한 연합. 왕국의 동진과 자유 도시의 노예 무역에 맞서 싸운다.',
    perk: { key: 'exp', desc: '의뢰 경험치 +20%' },
    soldier: { skins: ['#8fae6a', '#6f8e4a', '#c68a5c'], hairs: ['#2b1d14', '#5a3720'], classes: ['warrior', 'warrior', 'rogue', 'archer'] },
  },
  // ── 재앙 세력: 봉인을 지키는 세력이 몰리면 깨어난다 (WORLD.seals). 징조 글은 봉인 쪽(seals[].omen)에 있다 ──
  beasts: {
    name: '마물 군단', short: '마물군', color: '#5a1a10', accent: '#f39c12', strength: 170, calamity: true, unitName: '마물 군단',
    leader: '고룡 이그니스', leaderTitle: '용왕', lairs: ['dragon'],
    desc: '왕국과 맺은 고대의 맹약이 깨지자, 천 년을 잠든 고룡 이그니스가 깨어나 마물들을 이끌고 대륙을 집어삼키려 한다.',
    monsters: ['와이번', '오크', '숲 트롤', '하피', '가고일', '서리 트롤'],
    rise: '맹약이 깨졌습니다. 용의 등뼈 산맥이 불을 뿜고, 고룡 이그니스가 하늘을 가르며 깨어났습니다. 대륙의 마물들이 그 포효에 응답합니다.',
  },
  demons: {
    name: '마왕군', short: '마왕군', color: '#3a0a4a', accent: '#d6455d', strength: 170, calamity: true, unitName: '악마와 언데드 군단',
    leader: '마왕 베르녹스', leaderTitle: '마계의 군주', lairs: ['mist', 'frost'],
    desc: '성광의 봉인이 무너지자 안개 늪 아래 잠들어 있던 마계의 문이 열렸다. 마왕 베르녹스가 악마와 언데드를 이끌고 산 자의 땅을 노린다.',
    monsters: ['마족 전사', '지옥견', '해골 병사', '망령', '데스 나이트', '리치의 망령'],
    rise: '봉인이 무너졌습니다. 안개 늪 한가운데 마계의 문이 열리고, 마왕 베르녹스가 악마와 언데드의 군세를 이끌고 걸어 나왔습니다.',
  },
  locals: {
    name: '지역 주민', short: '주민', color: '#7a7a6a', accent: '#c9c2b8', strength: 0, neutral: true, unitName: '주민',
    desc: '어느 세력에도 속하지 않은 마을과 순례자들.',
  },
};

// 세력 병사의 외형: 세력의 병과·피부·머리색을 i 번째 순서대로 (전투 연출, 출격 편성 js/muster.js)
function factionSoldierLook(f, i) {
  const sd = FACTIONS[f].soldier || FACTIONS.crown.soldier;
  const cls = sd.classes[i % sd.classes.length];
  return { cls, skin: sd.skins[i % sd.skins.length], hair: sd.hairs[(i * 7) % sd.hairs.length], longHair: i % 3 === 1, tint: { outfit: FACTIONS[f].color, accent: FACTIONS[f].accent } };
}

// 아래 세계 식별자(FACTION_KEYS ~ INITIAL_WARS, PROVINCES, PROVINCE_KEYS, ADJACENCY, PROV_DIST, HOPS, MAP_W/H)는
// 대륙 에르덴의 정의(js/worlds/v2.js)에서 installWorld 가 제자리에 채운다 (const 참조가 그대로 살도록 비우고 다시 채움)
const FACTION_KEYS = [];
const CALAMITY_KEYS = [];
// 세력의 수도: 일상적인 전선 압박으로는 함락되지 않는다 (결전·공성으로만)
const CAPITALS = {};

// 시작 시 세력 관계 (-100 ~ 100)
const INITIAL_RELATIONS = {};
const INITIAL_WARS = [];

// ───────── 지방 ─────────
// tier: 활동에 필요한 길드 등급, terrain: 지형(몬스터·배경)
const TERRAIN = {
  plains:   { name: '평원', color: '#6fa84a', bg: 'plains', enemies: ['고블린', '들늑대', '산적'] },
  forest:   { name: '숲', color: '#3f7a3a', bg: 'forest', enemies: ['들늑대', '거대 거미', '숲 트롤'] },
  swamp:    { name: '늪지', color: '#4f6b4a', bg: 'swamp', enemies: ['늪 슬라임', '리자드맨', '망령'] },
  desert:   { name: '사막', color: '#c9a45a', bg: 'desert', enemies: ['사막 도적', '전갈 거인', '하피'] },
  frost:    { name: '설원', color: '#b8d4e8', bg: 'frost', enemies: ['서리 트롤', '설인', '해골 병사'] },
  mountain: { name: '화산 산맥', color: '#7a3a3a', bg: 'dragon', enemies: ['와이번', '가고일', '리치의 망령'] },
  holy:     { name: '성역', color: '#a8b87a', bg: 'plains', enemies: ['해골 병사', '망령', '산적'] },
  coast:    { name: '해안', color: '#7aa86a', bg: 'plains', enemies: ['산적', '리자드맨', '늪 슬라임'] },
};

const PROVINCES = {};
const PROVINCE_KEYS = [];
let MAP_W = 0, MAP_H = 0;

// 지도 좌표 → 지방 (바다면 null). 지도 그리기(js/map.js)가 쓴다. 지방 번호 그림(label raster, js/worlds/v2_map.js)을 읽는다
// (그림을 읽지 않은 곳 — 봇 — 에서는 늘 null)
function provinceAt(x, y) {
  const lab = worldLabels();
  if (!lab) return null;
  return x >= 0 && y >= 0 && x < lab.w && y < lab.h ? lab.keys[lab.data[y * lab.w + x] - 1] || null : null;
}

// 인접 지방 (육지로 맞닿은 지방). 세계 정의에 얼려 둔 값 (tools/world/export_v2.py)
const ADJACENCY = {};

// ───────── 용병단 ─────────
const COMPANY_NAME_A = ['철벽', '붉은 매', '잿빛 늑대', '서리 칼날', '황혼', '검은 방패', '은빛 창', '폭풍', '늑대 이빨',
  '강철 장미', '무쇠 발굽', '바람칼', '흑요석', '들불', '까마귀', '푸른 사자', '모래 전갈', '새벽 종', '쇠사슬', '백랑'];
const COMPANY_COLORS = ['#9c3b2e', '#3d5a9c', '#3f7a3a', '#6b3d7a', '#c58f1e', '#2e8a8a', '#5a5a6a', '#8f2d4a', '#b0702a', '#3a3f6b',
  '#156b82','#7d5744','#677622','#ad425f','#624497','#3a7065','#ba651e','#49576b','#885595','#396323'];

// 외부 용병단 성향
const DISPOSITIONS = {
  gold:    { name: '돈 우선', desc: '보상 몫이 크지만, 결과만 좋으면 불평하지 않는다.' },
  honor:   { name: '명예', desc: '공작·구출 같은 뒷일은 싫어한다. 명예로운 승리에 충성도가 오른다.' },
  faction: { name: '세력 동조', desc: '동조하는 세력을 공격하는 의뢰는 거부하거나 크게 반발한다.' },
};
const COMPANY_SPECIALTIES = ['hunt', 'defense', 'raid', 'siege', 'sabotage', 'escort', 'explore'];

// ───────── 평판 혜택 ─────────
// 신뢰(45)·맹우(75)에 닿으면 세력 무기고의 장비를 대여한다. 평판이 기준보다 10 이상 떨어지면 회수된다.
const LOAN_RECALL_MARGIN = 10;
const FACTION_LOANS = {
  crown: [
    { at: 45, base: 'sword', name: '왕실 근위 장검', bonus: { str: 12, dex: 5, hp: 6 } },
    { at: 75, base: 'plate', name: '아스트라 기사 판금', bonus: { hp: 34, str: 6 } },
  ],
  north: [
    { at: 45, base: 'leather', name: '북부 늑대 망토', bonus: { hp: 18, dex: 8 } },
    { at: 75, base: 'ring', name: '발렌 공작가 인장 반지', bonus: { str: 8, dex: 8, int: 8 } },
  ],
  cities: [
    { at: 45, base: 'dagger', name: '의회 인장 단검', bonus: { dex: 12, str: 6 } },
    { at: 75, base: 'amulet', name: '황금 돛 부적', bonus: { hp: 12, dex: 7, int: 7 } },
  ],
  church: [
    { at: 45, base: 'mace', name: '성광 철퇴', bonus: { str: 8, int: 10 } },
    { at: 75, base: 'robe', name: '대신관의 백색 로브', bonus: { hp: 16, int: 14 } },
  ],
  elves: [
    { at: 45, base: 'bow', name: '달빛 장궁', bonus: { dex: 16, str: 5 } },
    { at: 75, base: 'amulet', name: '세계수 잎 부적', bonus: { hp: 18, int: 12, dex: 4 } },
    { at: 90, base: 'sword', name: '엘프 왕의 성검', bonus: { str: 16, dex: 12, int: 8 } },
  ],
  clans: [
    { at: 45, base: 'sword', name: '부족장의 도끼', bonus: { str: 15, hp: 8 } },
    { at: 75, base: 'leather', name: '붉은 모래 전사 갑옷', bonus: { hp: 24, dex: 8 } },
  ],
};
// 매 정산에 평판별 정예 지원자를 갱신한다. 평판이 0 아래로 떨어지면 본국으로 소환된다.
const ELITE_AT = 60, ELITE_MASTER_AT = 90, ELITE_LIMIT = 2;
const ELITE_LEVEL_BONUS = { elves: 4 }; // 엘프 정예는 수백 년을 산 숙련자다
const FACTION_TRAITS = { crown: 'royalguard', north: 'northknight', cities: 'broker', church: 'blessed', elves: 'sylvan', clans: 'warcry' };

// ───────── 세력 행동강령 ─────────
// aggression: 호전성(선전포고·공세 빈도), warAt: 이 관계 이하에서 선전포고를 고려, peaceAt: 이 전쟁 피로에서 강화를 고려
// reach: 원정 거리(지방 단위), defense: 자기 영토 장악도 손실 배율, targets: 주적(가중치), drift: 매주 관계 경향
// activity: 분쟁 의뢰를 내는 빈도, bias: 선호하는 의뢰 유형, pay: 보수 배율
const DOCTRINES = {
  crown: {
    name: '왕권 확립', motto: '반역자는 왕의 검을 받으리라.',
    desc: '왕국은 하나의 왕관 아래 통일되어야 한다. 자치를 외치는 북부 귀족과 국경을 넘보는 부족을 용납하지 않는다.',
    aggression: 1.3, warAt: -45, peaceAt: 65, reach: 1, defense: 0.8,
    targets: { north: 2.5, clans: 1.2 }, drift: { north: -3, church: 1 },
    activity: 1.1, bias: { siege: 2, raid: 1.5, counterspy: 1.5 }, pay: 1,
  },
  north: {
    name: '자치 수호', motto: '북부는 굴복하지 않는다.',
    desc: '북부는 왕의 영지가 아니다. 먼저 칼을 뽑기보다는 버티며, 왕권이 손을 뻗으면 공작과 방어로 맞선다.',
    aggression: 0.8, warAt: -60, peaceAt: 45, reach: 1, defense: 1,
    targets: { crown: 1.6 }, drift: { crown: -1, cities: 1 },
    activity: 1, bias: { sabotage: 2, warDefense: 2, rescue: 1.2 }, pay: 1,
  },
  cities: {
    name: '이윤 추구', motto: '금화는 피보다 진하다.',
    desc: '전쟁은 장사에 해롭다. 먼저 전쟁을 걸지 않고 강화를 서두른다. 다만 노예 무역을 방해하는 부족에게는 용병을 아끼지 않는다.',
    aggression: 0.35, warAt: -70, peaceAt: 30, reach: 1, defense: 1,
    targets: { clans: 1.5 }, drift: { clans: -1, crown: 1, north: 1, elves: 1 },
    activity: 1, bias: { envoy: 3, sabotage: 2, counterspy: 1.2 }, pay: 1.2,
  },
  church: {
    name: '성전', motto: '빛이 닿지 않는 곳은 불로 밝힌다.',
    desc: '빛을 모르는 이종족은 정화되어야 한다. 엘프와 오크를 향한 성전을 멈추지 않으며, 성전군은 먼 땅까지 원정한다.',
    aggression: 1.5, warAt: -40, peaceAt: 80, reach: 2, defense: 0.8,
    targets: { elves: 2.6, clans: 1.2 }, drift: { elves: -3, clans: -1, crown: 1 },
    activity: 1.15, bias: { raid: 2, siege: 1.5, counterspy: 2, rescue: 0.5 }, pay: 1,
  },
  elves: {
    name: '숲의 침묵', motto: '숲은 기다린다.',
    desc: '엘프는 숲 밖의 일에 관여하지 않는다. 먼저 전쟁을 걸지 않지만, 숲에 들어온 적에게는 끈질기게 저항한다.',
    aggression: 0.15, warAt: -85, peaceAt: 25, reach: 1, defense: 0.95,
    targets: {}, drift: {},
    activity: 0.55, bias: { warDefense: 3, envoy: 2, counterspy: 1, siege: 0.2, raid: 0.5 }, pay: 1,
  },
  clans: {
    name: '피의 맹세', motto: '모래는 피를 기억한다.',
    desc: '빼앗긴 땅과 사슬에 묶인 형제들을 잊지 않는다. 습격으로 적을 지치게 하고, 사막의 유목민답게 흩어졌다가도 다시 모인다.',
    aggression: 1.2, warAt: -50, peaceAt: 55, reach: 1, defense: 0.7,
    targets: { cities: 1.8, crown: 1.5, church: 1.4 }, drift: { cities: -2, church: -1 },
    activity: 1.1, bias: { raid: 3, rescue: 2 }, pay: 1,
  },
  beasts: {
    name: '포식', motto: '모든 것은 불타고, 먹힌다.', desc: '마물 군단은 협상하지 않는다. 대륙의 모든 세력과 싸우며 끝없이 세를 불린다.',
    aggression: 3, warAt: 0, peaceAt: 9999, reach: 2, defense: 0.85, targets: {}, drift: {}, activity: 0, bias: {}, pay: 1,
  },
  demons: {
    name: '멸망', motto: '산 자의 시대는 끝났다.', desc: '마왕군은 협상하지 않는다. 쓰러진 자를 언데드로 일으켜 세우며 끝없이 세를 불린다.',
    aggression: 3, warAt: 0, peaceAt: 9999, reach: 2, defense: 0.85, targets: {}, drift: {}, activity: 0, bias: {}, pay: 1,
  },
};

// 지방 사이 거리 (인접 단계)
const PROV_DIST = {};
// 길드 본부에서 지방까지 거리 (인접 단계, js/contract.js travelDays)
const HOPS = {};
// 길드 본거지: 세계 정의의 home. 전면전의 「망명」(js/faction.js startTotalWar)이 s.home 으로 옮기면 setHome 이 거리(HOPS)를 다시 센다
let HOME_PROVINCE = null;
function homeProvince() { return HOME_PROVINCE; }
function setHome(p) {
  HOME_PROVINCE = p;
  replaceObject(HOPS, bfsFrom(p, ADJACENCY));
}

// ───────── 세계 설치 ─────────
// WORLD: 대륙 에르덴의 정의 (js/worlds/v2.js, tools/world/export_v2.py 생성물: id 2, map {w, h}, home, tuning, rules …).
// 옛 대륙(세계 1, 13 지방)은 2026-12-02 에 없앴다 (주인: 「그냥 없애고 하는게 빠르지 않아?」). 옛 대륙의 저장은 Game.load 가 거절한다
const WORLD = WORLD_V2;
function bfsFrom(start, adj) {
  const d = { [start]: 0 };
  const q = [start];
  while (q.length) {
    const p = q.shift();
    adj[p].forEach((n) => { if (d[n] == null) { d[n] = d[p] + 1; q.push(n); } });
  }
  return d;
}
function replaceObject(o, src) { Object.keys(o).forEach((k) => { delete o[k]; }); Object.assign(o, src); }
function replaceArray(a, src) { a.length = 0; a.push(...src); }
// 지방 번호 그림: 세계 정의의 줄 RLE(WORLD_V2_MAP)를 처음 쓸 때 한 번 푼다. 그림을 읽지 않은 곳(봇은 v2_map.js 를 읽지 않는다)은 null
let worldLabelCache;
function worldLabels() {
  if (worldLabelCache !== undefined) return worldLabelCache;
  const M = typeof WORLD_V2_MAP !== 'undefined' ? WORLD_V2_MAP : null;
  let lab = null;
  if (M) {
    const data = new Uint8Array(M.w * M.h);
    M.rows.forEach((r, y) => { let x = y * M.w; for (let i = 0; i < r.length; i += 2) { data.fill(r[i], x, x + r[i + 1]); x += r[i + 1]; } });
    lab = { w: M.w, h: M.h, keys: M.keys, data };
  }
  worldLabelCache = lab;
  return lab;
}
// 세계가 세력 표(FACTIONS·DOCTRINES·FACTION_LOANS·FACTION_TRAITS·ENEMIES)에 더하거나 바꾼 것. 다시 설치할 때 먼저 되돌린다
// (위의 기본 표 + 세계 정의의 patch/add 가 에르덴의 표다. 파일을 읽을 때 한 번, 적 정의(js/content.js)가 생긴 뒤 새 게임·불러오기에서 다시 설치한다)
const worldUndo = [];
function undoWorldTables() {
  while (worldUndo.length) {
    const [obj, key, had, old] = worldUndo.pop();
    if (had) obj[key] = old; else delete obj[key];
  }
}
function setWorldEntry(obj, key, value) {
  worldUndo.push([obj, key, Object.prototype.hasOwnProperty.call(obj, key), obj[key]]);
  obj[key] = value;
}
// 재앙·재해의 괴물: 아직 적 정의(ENEMIES)가 없는 이름은 빼고, 출시 전 재앙(release B)은 대체 재앙의 괴물로 채우고 (rules.rollout),
// 그래도 모자라면 근거지 지형의 적으로 채운다
function worldMonsters(W, def) {
  const ok = (n) => ENEMIES[n] && !ENEMIES[n].boss;
  const m = def.monsters.filter(ok);
  (def.fallbackMonsters || []).forEach((n) => { if (m.length < 6 && ok(n) && !m.includes(n)) m.push(n); });
  TERRAIN[(W.provinces[def.lairs[0]] || {}).terrain || 'plains'].enemies.forEach((n) => { if (m.length < 3 && ok(n) && !m.includes(n)) m.push(n); });
  return m;
}
// 적 정의(js/content.js ENEMIES)가 이미 있는가. 파일을 읽을 때의 설치는 content.js 앞이라 없다
// (게임 파일을 한 덩어리로 읽는 봇·검사에서는 아직 초기화 전인 const 라 typeof 도 던진다)
function enemiesReady() { try { return typeof ENEMIES !== 'undefined'; } catch (e) { return false; } }
function installWorldTables(W) {
  // 세계의 적 자리 채움 (재앙·재해 우두머리 등, 기존 틀을 색만 바꿔 그린다). 괴물 목록을 거르기 전에 넣는다
  const enemies = enemiesReady();
  if (W.addEnemies && enemies) Object.entries(W.addEnemies).forEach(([n, d]) => setWorldEntry(ENEMIES, n, d));
  Object.entries(W.patchFactions || {}).forEach(([f, patch]) => {
    const F = { ...FACTIONS[f], ...patch };
    if (patch.monsters && enemies) F.monsters = worldMonsters(W, F);
    setWorldEntry(FACTIONS, f, F);
  });
  Object.entries(W.addFactions || {}).forEach(([f, def]) => {
    const F = { ...def };
    // 작은 세력·반군 병사: 기존 세력의 병사 정의를 그대로 쓴다 (색은 factionSoldierLook 이 자기 세력 색으로 칠한다)
    if (def.soldierFrom) F.soldier = FACTIONS[def.soldierFrom].soldier;
    if (def.monsters && enemies) F.monsters = worldMonsters(W, def);
    setWorldEntry(FACTIONS, f, F);
  });
  Object.entries(W.addDoctrines || {}).forEach(([f, d]) => setWorldEntry(DOCTRINES, f, d));
  // 큰 세력의 강령 AI 값(주적·관계 경향·끈기 …)을 그 세계 값으로. 이름·표어·설명·의뢰 성향은 그대로
  Object.entries(W.patchDoctrines || {}).forEach(([f, patch]) => setWorldEntry(DOCTRINES, f, { ...DOCTRINES[f], ...patch }));
  Object.entries(W.addLoans || {}).forEach(([f, loans]) => setWorldEntry(FACTION_LOANS, f, loans));
  Object.entries(W.traitsFrom || {}).forEach(([f, src]) => setWorldEntry(FACTION_TRAITS, f, FACTION_TRAITS[src]));
}
// 에르덴을 설치한다 (새 게임·불러오기마다. 몇 번을 불러도 같은 표가 된다)
function installWorld() {
  const W = WORLD;
  undoWorldTables();
  MAP_W = W.map.w; MAP_H = W.map.h;
  installWorldTables(W);
  replaceArray(FACTION_KEYS, W.factionKeys);
  replaceArray(CALAMITY_KEYS, W.calamityKeys);
  replaceObject(CAPITALS, W.capitals);
  replaceObject(INITIAL_RELATIONS, W.initialRelations);
  replaceArray(INITIAL_WARS, W.initialWars.map((w) => w.slice()));
  replaceObject(PROVINCES, W.provinces);
  replaceArray(PROVINCE_KEYS, Object.keys(W.provinces));
  replaceObject(ADJACENCY, W.adjacency);
  const dist = {};
  PROVINCE_KEYS.forEach((a) => { dist[a] = bfsFrom(a, ADJACENCY); });
  replaceObject(PROV_DIST, dist);
  setHome(W.home);
  if (typeof WorldMap !== 'undefined' && WorldMap.warm) WorldMap.warm(); // 지도 코드 바탕을 미리 센다 (Worker, 안 되면 쉬는 틈에. 시뮬레이터에는 지도가 없다)
}
installWorld();
