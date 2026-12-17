// 기호 전투 보기 (주인 요청 2026-11-30): 그림이 다 갖춰지기 전에도 전투를 읽을 수 있게, 축구 매니저의 2D 경기 화면처럼
// 용병단과 괴물을 기호로 그린다. 강조할 것 세 가지 —
//   1) 진형과 대치: 진영마다 전선(가장 앞선 유닛을 잇는 선)과 그 뒤 영역, 부대 덩어리, 부대가 노리는 부대 화살표
//   2) 스킬 사용: 시전 파동 + 스킬 이름, 범위 원(실제 반경), 투사체 점과 꼬리, 치유 +, 돌진 선
//   3) 이동 방향: 속도에서 뽑은 진행 화살표와 짧게 사라지는 자취
// 타격감 (12-07, 그림 없이 코드로): 작은 피해 숫자(치명은 크고 따뜻한 색 「치명」)·초록 치유 숫자, 맞은 기호가 때린 쪽 반대로 2–3px 밀렸다 돌아옴,
// 큰 타격·궁극기의 굵은 고리 섬광, 쓰러질 때 기호가 옅어지며 작아짐 (그 뒤 ✕). 궁극기 초상 컷인은 js/battle.js·css 가 띄운다 (.battle-stage.sym .cutin.ult)
// 보기 전용이다. 전투 상태(st)는 읽기만 하고, 기호 쪽 기록은 모두 이 모듈의 Map/WeakSet 에 둔다 (유닛·투사체·효과 객체에 키를 붙이지 않는다).
// 난수를 쓰지 않는다 (같은 전투는 언제나 같은 그림). 그림 파일은 두 가지만 읽는다: 지형 바닥(bg/battle/*)과 직업 상징물(ui/class_emblems).
// 그림이 없거나 아직 안 불러졌으면 도형·역할 기호로 그린다.
// js/battle.js 의 play() 가 BattleSym 이 있을 때만 쓴다 (시뮬레이션 도구는 이 파일을 읽지 않는다).
'use strict';

const BattleSym = (() => {
  const KEY = 'pixel-guild-battle-view';   // 보는 사람마다 기억하는 보기 방식 ('sym' | 'art')
  // 기본은 상징(아이콘) 보기 — 주인 12-05 「모션 그래픽은 버려두고 아이콘 시뮬레이션 위주로 게임 완성」. 그림 보기는 단추로 고른 사람만('art' 저장)
  const load = () => { try { return localStorage.getItem(KEY) !== 'art'; } catch (e) { return true; } };
  const save = (on) => { try { localStorage.setItem(KEY, on ? 'sym' : 'art'); } catch (e) { /* 저장 못 해도 보기는 바뀐다 */ } };

  // ───────── 판 (640×360 논리 좌표) ─────────
  // 전투 띠(발 y TOP..BOTTOM, 90 단위)를 위에서 내려다본 판으로 편다: 가로 ×1.9, 세로 ×3. 범위 원은 그래서 타원으로 그린다.
  const CW = 640, CH = 360;
  const PX0 = 16, PSX = 1.9, PY0 = 62, PSY = 3;
  const PITCH = { x: 6, y: 44, w: 628, h: 306 };
  const HEAD_H = 40;
  // 좁은 화면(휴대폰)은 판 아래에 기술 이름 줄을 둔다 (12-06): 판이 약 360px 로 줄어 시전자 곁 이름표가 몰린 부대의 기호를 덮었다.
  // 줄 높이는 늘 같다 (기술을 쓸 때마다 화면이 들썩이지 않게). 시전자는 판 위의 시전 파동·고리로 보인다
  const STRIP_H = 30;
  const TRAIL_N = 13;                // 자취: 최근 13틱 (0.65초)
  const NB = 10;                     // 전선을 잴 세로 칸 수
  const FONT = 'Galmuri11, monospace';
  // 부대 색: 아군은 파랑 계열, 적은 빨강·주황·갈색 계열. 색약(적록)으로 봐도 아군·적이 갈리게 고른 색이다
  // (청록·자홍은 적록 색약에선 둘 다 회색으로 보여 뺐다). 같은 진영 안에서는 밝기를 달리한다.
  // 아군 넷째 부대 (최종 결전 사천왕의 토벌전 — 직속 용병단 4개, 시안 §7.1): 청록. 다른 아군 셋(파랑·하늘·보라)과 색상이 갈리고, 적록·청황 색약 모의에서도
  // 적 셋(빨강·주황·갈색)과의 거리가 아군 셋끼리의 거리보다 크다 (CIELAB ΔE, Machado 2009: 아군 셋과 ≥19, 적과 ≥32). 기호의 흰 역할 표시가 보이는 밝기
  const SIDE = [
    { main: '#4f9cf0', light: '#b4d8ff', shades: ['#2c5cc4', '#56c0f2', '#9a86f0', '#2a8f8a'] },
    { main: '#ef5b4c', light: '#ffb8ad', shades: ['#d4473a', '#eaa82e', '#8a3422'] },
  ];
  const GOLD = '#ffd84a', HEAL = '#7ee08a', INK = '#f4f1ea', DARK = '#0c1014';
  const TAUNT = '#ff5a4a', GUARD = '#9fd0ff', MARK = '#ff8a5a';   // 전투 패시브 (5인 용병대 P2): 도발 고리·대신 맞기 선·표식 조준선
  const AIDE_SILVER = '#d4d9e2';
  const WITHDRAW = '#9fb4c8';   // MOR: 질서 있는 후퇴의 점선 테두리 (파랑-회색)   // 부관 (5인 용병대): 은색 이중 테두리 — 마름모는 괴물 모양이라 쓰지 않는다 (설계안 §7)

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  // MOR: 혼합 무리에서 따로 떠난 유닛의 u.g 는 그 무리를 본뜬 「떠남 표」(js/morale.js leaveUnits — mpar 가 본 무리). 색·이름표는 본 무리 것으로
  const gk = (g) => (g && g.mpar) || g;
  // 움직임 줄이기 (OS 설정): 밀림·떠오름·축소·판 섬광을 끄고 옅어짐만 남긴다
  const reducedMotion = () => { try { return !!(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } };
  const CRIT = '#ffb340', HURT_ALLY = '#ff8a9a';   // 치명 숫자(따뜻한 주황 금색), 아군이 받은 피해 숫자
  const hexOk = (h) => typeof h === 'string' && /^#[0-9a-f]{6}$/i.test(h);
  const sx = (x) => PX0 + x * PSX;
  function rgba(hex, a) {
    const n = parseInt(hex.slice(1, 7), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
  const hpColor = (k) => (k > 0.6 ? '#5fd068' : k > 0.3 ? '#f2c94c' : '#ff5b4b');
  // 역할: 치유 / 마법(불·저주·번개) / 원거리(화살·단검·거미줄) / 근접
  const MAGIC = { fire: 1, curse: 1, bolt: 1 };
  const roleOf = (u) => (u.healer ? 'heal' : u.skills[0].shot ? (MAGIC[u.skills[0].shot] ? 'magic' : 'ranged') : 'melee');
  const shapeOf = (u) => (u.engine ? 'diamond' : u.boss ? 'hex' : u.mon ? 'diamond' : 'circle');
  // 직업 상징물 (주인 11-30: 직업마다 그림 하나, 단계는 점으로, 테두리는 세력 색. 괴물은 색으로만)
  // ui/class_emblems: 128px 칸 7×5, 아래 순서 (G54 시안을 그대로 아이콘으로 — 주인 「아이콘은 차라리 저게 낫다」)
  const EMBLEMS = ['warrior', 'archer', 'mage', 'cleric', 'rogue', 'paladin', 'guardian', 'crusader', 'swordmaster', 'swordsaint', 'berserker',
    'ranger', 'pathfinder', 'beastcaller', 'sniper', 'skyarcher', 'arbalest', 'elementalist', 'archmage', 'stormmage', 'warder', 'sealmaster',
    'chronomancer', 'highpriest', 'saint', 'oracle', 'battlepriest', 'inquisitor', 'templar', 'assassin', 'nightblade', 'poisoner', 'thief',
    'phantom', 'smuggler'];
  // 주인 12-01 「아이콘은 다 괜찮아 보여」: 적(G56)·고유 직업(G57)·세력 문장(G58)도 같은 방식으로
  // ui/enemy_emblems: 지금 게임의 적 29 (ENEMIES 키 = 이름), ui/enemy_emblems_erden: 새 대륙 적 23 (데이터 이전 때 쓴다)
  const ENEMY_EMBLEMS = ['고블린', '산적', '사막 도적', '해골 병사', '리자드맨', '고블린 왕', '데스 나이트', '들늑대', '지옥견', '거대 거미', '전갈 거인',
    '거미 여왕', '모래 폭군', '숲 트롤', '오크', '서리 트롤', '설인', '서리 거인 왕', '늪 슬라임', '망령', '리치의 망령', '늪의 마녀', '와이번', '하피', '가고일',
    '고룡 이그니스', '미믹', '마족 전사', '마왕 베르녹스'];
  const ENEMY_EMBLEMS_ERDEN = ['임프', '마계 기사', '서리 망령', '구울', '얼음 리치', '뒤틀린 나무정령', '포자 괴물', '독 덩굴', '거미 여왕의 새끼', '익사자',
    '바다뱀', '심해 어인', '크라켄 촉수', '세이렌', '모래 벌레', '서리 거인', '별똥 정령', '망자왕 할바르', '썩은 뿌리 모르그라스', '가라앉은 왕 탈라쿤',
    '천 개의 침 여왕 사하르', '거인왕 고르무드', '이름 없는 별의 그림자',
    '잿불의 기사 브란트', '검은 서약의 성기사 오르텐', '서리 망령 기사 에이리크', '시든 궁수 리샤엘', '익사한 제독 볼크', // 23–27 속삭임 영웅 (A4)
    '잿빛 늑대왕', '무덤지기 기사', '운하 대점액', '폭풍 하피 여왕', '고목 트롤', '붉은 와이번 어미', '소금 벌레 군주']; // 28–34 지역 보스 새 7 (A13·G62). 키 = 종 이름(ENEMIES·BOSSES enemy) — A11 은 종 이름을 그대로 두고 개체 이름(BOSSES name)만 붙였다. 종 이름을 바꾸면 여기도
  // 35–54 사천왕 간부: 재앙 순서 × 자리 0–3 (A13·G62). 이름이 아니라 kingUnit 의 kingCal·king 으로 찾는다
  const KING_EMBLEM_CALS = ['beasts', 'demons', 'dead', 'blight', 'deep'], KING_EMBLEM_BASE = 35;
  // ui/unique_emblems: 대장 33 (CAPTAIN_CLASSES 키) + 특별 용병 7 (HERO_CLASSES 키)
  const UNIQUE_EMBLEMS = ['blademaster', 'ironwall', 'tactician', 'lancer', 'huntress', 'hedgemage', 'fieldmedic', 'fixer', 'veteran', 'windhunter',
    'shadowlord', 'bard', 'beastmaster', 'runesmith', 'pilgrim', 'spellblade', 'saintknight', 'hexer', 'liberator', 'admiral', 'elfwarden', 'warlord',
    'khan', 'siegemaster', 'inquisitorlord', 'pirateking', 'frostjarl', 'dragonslayer', 'demonhunter', 'archmagus', 'lightbearer', 'shadowqueen', 'titan',
    'silverscout', 'exsaint', 'outlaw', 'pitchampion', 'towerheir', 'corsair', 'fallencommander',
    'purifier', 'censer', 'mooncaller', 'rootkeeper', 'crusader', 'arbalest', // 40–45 새 대장 6 (A4)
    'frostshield', 'falconer', 'bogwitch', 'bountyhunter', 'battlemonk', 'harpooner', 'runecarver', 'alchemist', 'whiteblade', 'dragonhunter']; // 46–55 새 영웅 10 (A12·G61)
  // ui/faction_crests: 세력 문장 25 (새 대륙 세력 순서). 지금 게임 세력 키는 같은 이름을 쓴다
  const CRESTS = ['crown', 'north', 'cities', 'church', 'elves', 'clans', 'jarls', 'marsh', 'corsairs', 'khan', 'locals', 'beasts', 'demons', 'dead',
    'blight', 'deep', 'scourge_sand', 'scourge_giant', 'scourge_star', 'cult_ember', 'cult_blackoath', 'cult_bonewake', 'cult_witherleaf', 'cult_choir', 'light'];
  const EMB_CELL = 128, EMB_COLS = 7;
  const emblemOf = (u) => {
    const lk = u.look || {};
    if (u.kingCal && u.king != null && KING_EMBLEM_CALS.includes(u.kingCal)) return { id: 'ui/enemy_emblems_erden', i: KING_EMBLEM_BASE + KING_EMBLEM_CALS.indexOf(u.kingCal) * 4 + u.king, tier: 0 };
    if (u.mon) {
      const mon=u.mon;
      const raid=typeof ENEMIES!=='undefined' && ENEMIES[mon]?.raidEmblem;
      if (raid) return {...raid,tier:0};
      let i = ENEMY_EMBLEMS.indexOf(mon);
      if (i >= 0) return { id: 'ui/enemy_emblems', i, tier: 0 };
      i = ENEMY_EMBLEMS_ERDEN.indexOf(mon);
      return i >= 0 ? { id: 'ui/enemy_emblems_erden', i, tier: 0 } : null;
    }
    const hc = lk.hcls || (u.heroKey && typeof HEROES !== 'undefined' && HEROES[u.heroKey] && HEROES[u.heroKey].hcls);
    for (const k of [u.generalKit, u.capKey, lk.cap, hc]) { const i = k ? UNIQUE_EMBLEMS.indexOf(k) : -1; if (i >= 0) return { id: 'ui/unique_emblems', i, tier: 0 }; }
    for (const k of [lk.master, lk.adv, u.cls, lk.cls]) { const i = k ? EMBLEMS.indexOf(k) : -1; if (i >= 0) return { id: 'ui/class_emblems', i, tier: lk.master ? 2 : lk.adv ? 1 : 0 }; }
    return null;
  };
  // 부대의 세력 문장: 직영·외부 용병단(자기 깃발)은 없음. 세력 색이 같은 세력을 찾는다 (전투 상태에 세력 키를 따로 두지 않는다)
  function crestOf(g) {
    if (g.player || typeof FACTIONS === 'undefined' || !hexOk(g.color)) return -1;
    const col = g.color.toLowerCase();
    const k = Object.keys(FACTIONS).find((f) => FACTIONS[f] && typeof FACTIONS[f].color === 'string' && FACTIONS[f].color.toLowerCase() === col);
    return k ? CRESTS.indexOf(k) : -1;
  }
  // 크기마다 한 번, 반씩 줄여 가며 미리 그려 둔다 (128 → 화면 크기를 한 번에 줄이면 뭉개진다)
  const embCache = new Map();
  function emblemCanvas(id, i, px) {
    if (i < 0 || !(px > 0)) return null;
    const key = id + '#' + i + '@' + px;
    if (embCache.has(key)) return embCache.get(key);
    const img = typeof Art !== 'undefined' && Art.image ? Art.image(id) : null;
    if (!img || typeof document === 'undefined') return null;
    const cols=Art.grid?.(id)?.cols || EMB_COLS;
    let src = img, sx0 = (i % cols) * EMB_CELL, sy0 = Math.floor(i / cols) * EMB_CELL, size = EMB_CELL;
    while (size / 2 >= px) {
      const half = document.createElement('canvas'); half.width = half.height = size / 2;
      const hc = half.getContext('2d'); hc.imageSmoothingEnabled = true; hc.imageSmoothingQuality = 'high';
      hc.drawImage(src, sx0, sy0, size, size, 0, 0, size / 2, size / 2);
      src = half; sx0 = 0; sy0 = 0; size /= 2;
    }
    const out = document.createElement('canvas'); out.width = out.height = px;
    const oc = out.getContext('2d'); oc.imageSmoothingEnabled = true; oc.imageSmoothingQuality = 'high';
    oc.drawImage(src, sx0, sy0, size, size, 0, 0, px, px);
    embCache.set(key, out);
    return out;
  }
  // 작은 회화풍 상징물의 어두운 선을 살린다. 안쪽만 밝히고 팀색 테두리는 가리지 않는다.
  function drawBodyEmblem(c, cv, shape, x, y, radius, ratio, plate = true) {
    const size = radius * ratio;
    c.save();
    bodyPath(c, shape, x, y, radius - (plate ? 1.5 : 0.5)); c.clip();
    if (plate) {
      c.fillStyle = 'rgba(244,219,174,0.40)';
      c.fill();
    }
    c.imageSmoothingEnabled = true;
    c.drawImage(cv, x - size / 2, y - size / 2, size, size);
    c.restore();
  }
  // 세력 문장 한 장 (새 캔버스, 그림이 없거나 아직 안 불러졌으면 null) — 외부 캔버스 용도
  function crest(f, px) {
    const src = emblemCanvas('ui/faction_crests', CRESTS.indexOf(f), px);
    if (!src) return null;
    const c = document.createElement('canvas'); c.width = c.height = px;
    c.getContext('2d').drawImage(src, 0, 0);
    return c;
  }
  function radiusOf(u) {
    if (u.raidSize) return u.raidSize===50?25:20;
    if (u.engine) return 12;
    if (u.g?.dense) return u.leader ? 10 : u.captain ? 8 : 6.5;
    if (u.boss) return 16;
    if (u.mon) return 9 + Math.max(0, (u.scale || 1) - 1) * 3;
    return u.captain ? 10.5 : u.recruit ? 8 : 9.5;
  }
  // 스킬 색: 치유 초록, 버프 금색, 투사체는 그 색, 근접은 진영 밝은 색
  function skillColor(sk, side, SHOT) {
    if (sk.tgt === 'hurt') return HEAL;
    if (sk.tgt === 'self') return GOLD;
    return (sk.shot && SHOT[sk.shot]) || SIDE[side].light;
  }

  // ───────── 도형 ─────────
  function bodyPath(c, shape, x, y, r) {
    c.beginPath();
    if (shape === 'circle') c.arc(x, y, r, 0, Math.PI * 2);
    else if (shape === 'diamond') { const d = r * 1.18; c.moveTo(x, y - d); c.lineTo(x + d, y); c.lineTo(x, y + d); c.lineTo(x - d, y); c.closePath(); }
    else for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i * Math.PI) / 3; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); }
    c.closePath();
  }
  // 역할 기호 (흰 선): 근접 칼, 원거리 화살촉(바라보는 쪽), 마법 네 꼭지 별, 치유 십자
  // 먼저 어두운 테두리를 한 번 그리고 흰 기호를 얹는다 (밝은 부대 색 위에서도 읽히게)
  function eliteBadge(c,x,y,master) {
    c.save();
    c.lineWidth=1;
    c.strokeStyle=DARK;
    c.fillStyle=master?GOLD:'#e5f5ff';
    c.beginPath();
    c.moveTo(x,y-4); c.lineTo(x+3,y); c.lineTo(x,y+4); c.lineTo(x-3,y);
    c.closePath(); c.fill(); c.stroke();
    c.restore();
  }
  function glyph(c, role, x, y, r, ang) {
    c.save(); c.globalAlpha *= 0.55; glyphPass(c, role, x, y, r, ang, DARK, 2.2); c.restore();
    glyphPass(c, role, x, y, r, ang, INK, 0);
  }
  function glyphPass(c, role, x, y, r, ang, ink, extra) {
    const s = r * 0.55;
    c.strokeStyle = ink; c.fillStyle = ink; c.lineWidth = Math.max(1.6, r * 0.2) + extra; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath();
    if (role === 'melee') {
      c.moveTo(x - s * 0.8, y + s * 0.8); c.lineTo(x + s * 0.85, y - s * 0.85);
      c.moveTo(x - s * 0.75, y - s * 0.05); c.lineTo(x - s * 0.05, y + s * 0.75);
      c.stroke();
    } else if (role === 'ranged') {
      const ca = Math.cos(ang), sa = Math.sin(ang), P = (u, v) => [x + ca * u - sa * v, y + sa * u + ca * v];
      const [ax, ay] = P(-s, 0), [bx, by] = P(s, 0), [hx1, hy1] = P(s * 0.15, -s * 0.7), [hx2, hy2] = P(s * 0.15, s * 0.7);
      c.moveTo(ax, ay); c.lineTo(bx, by); c.moveTo(hx1, hy1); c.lineTo(bx, by); c.lineTo(hx2, hy2);
      c.stroke();
    } else if (role === 'magic') {
      const k = s * 1.05, w = s * 0.32;
      c.moveTo(x, y - k); c.lineTo(x + w, y - w); c.lineTo(x + k, y); c.lineTo(x + w, y + w);
      c.lineTo(x, y + k); c.lineTo(x - w, y + w); c.lineTo(x - k, y); c.lineTo(x - w, y - w); c.closePath();
      if (extra) { c.lineWidth = extra; c.stroke(); } else c.fill();
    } else {
      c.lineWidth = Math.max(2, r * 0.28) + extra;
      c.moveTo(x - s, y); c.lineTo(x + s, y); c.moveTo(x, y - s); c.lineTo(x, y + s);
      c.stroke();
    }
  }
  // hollow: 빈 별 ☆ (MOR: 대장이 쓰러진 뒤 지휘를 이은 사람)
  function star(c, x, y, R, color, hollow = false) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? R * 0.45 : R;
      c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    c.closePath();
    if (hollow) { c.fillStyle = DARK; c.fill(); c.lineWidth = 1.4; c.strokeStyle = color; c.stroke(); return; }
    c.fillStyle = color; c.fill();
    c.lineWidth = 1.2; c.strokeStyle = DARK; c.stroke();
  }
  // MOR: 대장이 쓰러진 무리에서 지금 지휘하는 사람 — 지휘를 이은 사람(g.heir), 없으면 서 있는 부관 (js/morale.js commander 와 같은 뜻)
  function commandsNow(u) {
    const g = u.g;
    if (!g || !g.captain || g.captain.alive || !u.alive || u.fled) return false;
    if (g.heir && g.heir.alive && !g.heir.fled) return u === g.heir;
    return !!u.aide && !g.units.some((q) => q !== u && q.aide && q.alive && !q.fled && g.units.indexOf(q) < g.units.indexOf(u));
  }
  function arrow(c, x0, y0, x1, y1, w, color, head = 6) {
    const a = Math.atan2(y1 - y0, x1 - x0);
    c.strokeStyle = color; c.fillStyle = color; c.lineWidth = w; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1 - Math.cos(a) * head * 0.6, y1 - Math.sin(a) * head * 0.6); c.stroke();
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x1 - Math.cos(a - 0.5) * head, y1 - Math.sin(a - 0.5) * head);
    c.lineTo(x1 - Math.cos(a + 0.5) * head, y1 - Math.sin(a + 0.5) * head);
    c.closePath(); c.fill();
  }
  function cross(c, x, y, s, color, w) {
    c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - s, y - s); c.lineTo(x + s, y + s); c.moveTo(x + s, y - s); c.lineTo(x - s, y + s); c.stroke();
  }
  // ───────── 상태 칸 (12-05 기호 보기 다듬기) ─────────
  // 걸린 상태마다 작은 네모 칸 하나: 어두운 바탕 + 테두리 색(이로움 하늘 / 해로움 주황 — 적록 색약에서도 갈리는 짝) + 칸 안 기호(무엇인지).
  // 오르내리는 능력치(공격·방어·빠르기)는 같은 기호에 ▲▼ 를 붙인다. 등록된 그림(ui/ui_icons 등)에 상태 아이콘이 없어 코드로 그린다 — 칸이 들어오면 chip() 안만 바꾸면 된다.
  // 순서 = 먼저 보일 것 (칸이 모자라면 뒤가 「+n」으로 접힌다)
  const GOOD = '#7fc8ff', BAD = '#ff8a4a';
  const STATUS = [
    ['stun', '기절', 1, '#ffe14a'],
    ['silence', '침묵 (특기 못 씀)', 1, '#d0a8ff'],
    ['taunt', '도발 (적이 이 유닛만 노림)', 0, TAUNT],
    ['mark', '표식 (받는 피해 +)', 1, MARK],
    ['dot', '지속 피해', 1, '#a8e05a'],
    ['slow', '느려짐', 1, '#ffe08a', 'spd', -1],
    ['atkDown', '공격 −', 1, '#ff8a7a', 'atk', -1],
    ['defDown', '방어 −', 1, '#8fd8ea', 'def', -1],
    ['antiheal', '치유 감소', 1, HEAL],
    ['blind', '빗나감', 1, '#d8d8d8'],
    ['imm', '기절 면역', 0, '#ffe14a'],
    ['shield', '보호막', 0, GUARD],
    ['atkUp', '공격 +', 0, '#ff8a7a', 'atk', 1],
    ['defUp', '방어 +', 0, '#8fd8ea', 'def', 1],
    ['spdUp', '빠르기 +', 0, '#ffe08a', 'spd', 1],
  ].map(([key, name, bad, color, icon, dir]) => ({ key, name, bad: !!bad, color, icon: icon || key, dir: dir || 0 }));
  const STATUS_BY = Object.fromEntries(STATUS.map((s) => [s.key, s]));
  // 유닛 u 에 지금(t) 걸린 상태 (STATUS 순서). 전투 상태는 읽기만 한다
  function statusList(u, t, buffSum) {
    const B = (k) => (u.buffs && u.buffs.length ? buffSum(u, k, t) : 0);
    const spd = B('spd'), atk = B('atk'), def = B('def');
    const on = {
      stun: u.stunUntil > t,
      silence: u.silenceUntil > t,
      taunt: u.tauntShow > t,
      mark: B('vuln') > 0,
      dot: !!(u.dots && u.dots.some((d) => d.until > t)),
      slow: u.slowUntil > t || spd < 0,
      atkDown: atk < 0, defDown: def < 0,
      antiheal: B('heal') < 0,
      blind: B('miss') > 0,
      imm: !!(u.buffs && u.buffs.some((b) => b.imm && b.until > t)),
      shield: false,   // 보호막은 칸이 아니라 체력 고리 위 얇은 호 (주인 12-05)
      atkUp: atk > 0, defUp: def > 0,
      spdUp: spd > 0 && !(u.slowUntil > t),
    };
    return STATUS.filter((s) => on[s.key]).map((s) => s.key);
  }
  function roundRect(c, x, y, w, h, rr) {
    c.beginPath();
    c.moveTo(x + rr, y); c.lineTo(x + w - rr, y); c.quadraticCurveTo(x + w, y, x + w, y + rr);
    c.lineTo(x + w, y + h - rr); c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    c.lineTo(x + rr, y + h); c.quadraticCurveTo(x, y + h, x, y + h - rr);
    c.lineTo(x, y + rr); c.quadraticCurveTo(x, y, x + rr, y); c.closePath();
  }
  // 오르내리는 능력치 칸은 옆으로 넓다: 왼쪽 기호 + 오른쪽 큰 ▲▼ (12-05 검토: 모서리 ▲▼ 는 1x 에서 2px 점이라 오름·내림이 테두리 색으로만 갈렸다)
  function chipW(key, s) { const S = STATUS_BY[key]; return S && S.dir ? Math.round(s * 1.6) : s; }
  function chipBase(c, x, y, s, edge, w = s) {
    roundRect(c, x - w / 2, y - s / 2, w, s, Math.max(1.5, s * 0.2));
    c.fillStyle = 'rgba(12,16,20,0.92)'; c.fill();
    c.lineWidth = Math.max(1, s * 0.1); c.strokeStyle = edge; c.stroke();
  }
  // 칸 하나: key 는 STATUS 의 key, (x, y) 가운데, s 한 변
  function chip(c, key, x, y, s) {
    const S = STATUS_BY[key];
    if (!S) return;
    const w = chipW(key, s);
    chipBase(c, x, y, s, S.bad ? BAD : GOOD, w);
    const h = s * 0.32, lw = Math.max(1.1, s * 0.12), col = S.color;
    c.save();
    c.strokeStyle = col; c.fillStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round';
    const ix = S.dir ? x - w / 2 + s * 0.52 : x, iy = y;   // 넓은 칸: 기호는 왼쪽 네모 자리, ▲▼ 는 오른쪽
    switch (S.icon) {
      case 'stun': case 'imm': {
        // 어지러운 소용돌이 (면역은 그 위에 빗금)
        c.beginPath();
        for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 3.4, rr = h * (0.12 + 0.88 * (i / 24)); c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
        c.stroke();
        if (S.icon === 'imm') { c.strokeStyle = INK; c.beginPath(); c.moveTo(x - h * 1.05, y + h * 1.05); c.lineTo(x + h * 1.05, y - h * 1.05); c.stroke(); }
        break;
      }
      case 'silence':
        // 말풍선 + 빗금
        c.beginPath(); c.ellipse(x, y - h * 0.1, h * 1.05, h * 0.75, 0, 0, Math.PI * 2); c.moveTo(x - h * 0.5, y + h * 0.5); c.lineTo(x - h * 0.8, y + h * 1.05); c.lineTo(x - h * 0.05, y + h * 0.6); c.stroke();
        c.strokeStyle = BAD; c.beginPath(); c.moveTo(x - h, y + h * 0.85); c.lineTo(x + h, y - h * 0.95); c.stroke();
        break;
      case 'taunt':
        // 톱니 (도발 고리를 칸 하나로)
        c.beginPath();
        for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, rr = i % 2 ? h * 0.55 : h * 1.1; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
        c.closePath(); c.fill();
        break;
      case 'mark':
        c.beginPath(); c.arc(x, y, h * 0.6, 0, Math.PI * 2);
        c.moveTo(x - h * 1.1, y); c.lineTo(x + h * 1.1, y); c.moveTo(x, y - h * 1.1); c.lineTo(x, y + h * 1.1); c.stroke();
        break;
      case 'dot':
        // 물방울 (독·출혈·불)
        c.beginPath(); c.moveTo(x, y - h * 1.15);
        c.quadraticCurveTo(x + h * 0.95, y + h * 0.05, x + h * 0.75, y + h * 0.5); c.arc(x, y + h * 0.4, h * 0.75, 0.1, Math.PI - 0.1);
        c.quadraticCurveTo(x - h * 0.95, y + h * 0.05, x, y - h * 1.15); c.fill();
        break;
      case 'antiheal':
        c.lineWidth = lw * 1.3; c.lineCap = 'butt';
        c.beginPath(); c.moveTo(x - h, y); c.lineTo(x + h, y); c.moveTo(x, y - h); c.lineTo(x, y + h); c.stroke();
        c.strokeStyle = BAD; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - h, y + h); c.lineTo(x + h, y - h); c.stroke();
        break;
      case 'blind':
        // 눈 + 빗금 (기본기가 빗나간다)
        c.beginPath(); c.moveTo(x - h * 1.1, y); c.quadraticCurveTo(x, y - h * 1.2, x + h * 1.1, y); c.quadraticCurveTo(x, y + h * 1.2, x - h * 1.1, y); c.stroke();
        c.beginPath(); c.arc(x, y, h * 0.32, 0, Math.PI * 2); c.fill();
        c.strokeStyle = BAD; c.beginPath(); c.moveTo(x - h, y + h); c.lineTo(x + h, y - h); c.stroke();
        break;
      case 'shield':
        // 보호막: 방울
        c.globalAlpha *= 0.35; c.beginPath(); c.arc(x, y, h * 1.05, 0, Math.PI * 2); c.fill(); c.globalAlpha /= 0.35;
        c.beginPath(); c.arc(x, y, h * 1.05, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = INK; c.lineWidth = lw * 0.8; c.beginPath(); c.arc(x, y, h * 0.6, Math.PI * 1.1, Math.PI * 1.55); c.stroke();
        break;
      case 'atk':
        // 칼: 날 + 코등이
        c.beginPath(); c.moveTo(ix - h * 0.8, iy + h * 0.8); c.lineTo(ix + h * 0.9, iy - h * 0.9);
        c.moveTo(ix - h * 0.85, iy + h * 0.05); c.lineTo(ix - h * 0.05, iy + h * 0.85); c.stroke();
        break;
      case 'def':
        // 방패
        c.beginPath(); c.moveTo(ix - h * 0.85, iy - h * 0.85); c.lineTo(ix + h * 0.85, iy - h * 0.85); c.lineTo(ix + h * 0.85, iy - h * 0.05);
        c.quadraticCurveTo(ix + h * 0.7, iy + h * 0.75, ix, iy + h * 1.05); c.quadraticCurveTo(ix - h * 0.7, iy + h * 0.75, ix - h * 0.85, iy - h * 0.05); c.closePath(); c.fill();
        break;
      case 'spd':
        // 겹 꺾쇠 ≫
        c.beginPath();
        [-0.45, 0.35].forEach((d) => { c.moveTo(ix + (d - 0.4) * h, iy - h * 0.8); c.lineTo(ix + (d + 0.35) * h, iy); c.lineTo(ix + (d - 0.4) * h, iy + h * 0.8); });
        c.stroke();
        break;
    }
    if (S.dir) {
      // ▲ 오름 / ▼ 내림: 칸 오른쪽에 칸 높이의 절반이 넘는 굵은 삼각형, 테두리 색 (모양과 색 둘 다로 갈린다)
      const ax = x + w / 2 - s * 0.33, k = s * 0.24, ay = y + (S.dir > 0 ? s * 0.03 : -s * 0.03);
      c.fillStyle = S.bad ? BAD : GOOD; c.strokeStyle = DARK; c.lineWidth = Math.max(0.8, s * 0.05);
      c.beginPath();
      if (S.dir > 0) { c.moveTo(ax, ay - k * 1.15); c.lineTo(ax + k, ay + k * 0.85); c.lineTo(ax - k, ay + k * 0.85); }
      else { c.moveTo(ax, ay + k * 1.15); c.lineTo(ax + k, ay - k * 0.85); c.lineTo(ax - k, ay - k * 0.85); }
      c.closePath(); c.fill(); c.stroke();
    }
    c.restore();
  }
  // 칸이 모자랄 때 마지막 칸: 「+n」
  function moreChip(c, n, x, y, s) {
    chipBase(c, x, y, s, '#9aa3ad');
    c.font = `bold ${Math.round(s * 0.62)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = INK; c.fillText(`+${n}`, x, y + 0.5);
    c.textBaseline = 'alphabetic';
  }

  // 글자 + 어두운 바탕 상자 (휴대폰에서도 읽히게)
  function pill(c, str, x, y, size, color, edge, alpha = 1) {
    c.font = `bold ${size}px ${FONT}`;
    const w = c.measureText(str).width, h = size + 6;
    c.globalAlpha = alpha * 0.82; c.fillStyle = DARK;
    c.fillRect(Math.round(x - w / 2 - 5), Math.round(y - h / 2), Math.round(w + 10), h);
    if (edge) { c.globalAlpha = alpha; c.fillStyle = edge; c.fillRect(Math.round(x - w / 2 - 5), Math.round(y - h / 2), 3, h); }
    c.globalAlpha = alpha; c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(str, x, y + 1);
    c.textBaseline = 'alphabetic';
    return { x: x - w / 2 - 5, y: y - h / 2, w: w + 10, h };
  }
  function label(c, str, x, y, size, color, align = 'center') {
    c.font = `bold ${size}px ${FONT}`; c.textAlign = align;
    c.lineWidth = Math.max(3, size / 4); c.strokeStyle = DARK; c.lineJoin = 'round';
    c.strokeText(str, x, y); c.fillStyle = color; c.fillText(str, x, y);
  }
  // MOR: 머리띠 가운데 사기 막대 (사기 규칙 전투 — docs/plans/2026-12-09_morale.md 「화면」). 보이기만 한다.
  //  두 편: 채움 = 아군 사기 ÷ (아군 + 적) — 아군 색은 왼쪽에서, 적 색은 오른쪽에서. 가운데 흰 눈금(반반 — 우세 예측이 아니라 두 사기의 비율).
  //  양 끝에 고정된 불투명 숫자 칸 (D38): 색이 칠해진 구간 밖이라 1:99 처럼 한쪽 채움이 몇 px 뿐이어도 숫자가 읽힌다. 20 이하(흔들림)면 숫자가 CRIT 색이고
  //   아래 글에 「흔들림」이 글자로 붙는다. 비율만으로는 10:10 과 60:60 이 같아 보여 숫자가 그 빈틈을 메운다. 떠난 편은 막대·칸 테두리가 회색이고 아래 글이 「후퇴」·「패주」.
  //  적이 모두 겁 없는 무리(사기 저장고가 빈 편 — 보스·언데드·슬라임, 0점과 다르다)면 아군 사기만 0~100 으로 채우고 20 에 눈금, 오른쪽 칸 「겁 없음」, 아래 글 「아군 사기」.
  //  아래 글(Morale.caption): 「양쪽 사기」 (흔들리는 편이 있으면 「· 아군 흔들림」), 0 에서 버티는 동안 「아군 사기 바닥…」(깜박임), 버티면 「…버텨 냄」, 떠나면 「아군 사기 바닥 — 후퇴」.
  //   고비 글은 벽시계로 2.2초 붙잡는다 (4배속에서도 읽히게 — 재생 빠르기는 그대로). memo: 기호 보기마다 하나
  const MOR_BX = 184, MOR_BW = 272, MOR_BY = 5, MOR_BH = 13;
  // going: 아직 싸우는 중 (끝났거나 우리 편이 이미 물러났으면 「바닥…」 깜박임은 쓰지 않는다)
  function morBar(c, st, memo, clock, big, cs, rowB, going) {
    const S = st.mor, M = typeof Stats !== 'undefined' && Stats.MOR ? Stats.MOR : { WAVER: 20 }, W = M.WAVER;
    const num = typeof Morale !== 'undefined' && Morale.num ? Morale.num : (v) => Math.round(v);
    const P = S.P, bx = MOR_BX, bw = MOR_BW, by = MOR_BY, bh = MOR_BH, solo = !S.pool[1];
    // 좁은 화면(big > 1 — 휴대폰): 640 판이 390 에서 약 0.57배·320 에서 약 0.46배로 줄어 15px 글이 7~9 css px 였다 — 사기 숫자와 아래 글을 따로 더 키운다 (D38 §5 390·320)
    const GONE = '#3a4049', dim = 'rgba(244,241,234,0.62)', ns = big > 1 ? 18 : 12;
    const txt = [`${num(P[0])}`, solo ? '겁 없음' : `${num(P[1])}`];
    c.font = `bold ${ns}px ${FONT}`;
    const minW = Math.ceil(c.measureText('100').width) + 8;
    const bw0 = Math.max(minW, Math.ceil(c.measureText(txt[0]).width) + 8), bw1 = Math.max(minW, Math.ceil(c.measureText(txt[1]).width) + 8);
    // 숫자 칸 (불투명, 양 끝 고정)
    [[bx, bw0, 0], [bx + bw - bw1, bw1, 1]].forEach(([x, w, s]) => {
      c.fillStyle = '#0d1216'; c.fillRect(x, by - 2, w, bh + 4);
      c.lineWidth = 1; c.strokeStyle = S.gone[s] ? GONE : s === 1 && solo ? SIDE[1].light : SIDE[s].main; c.strokeRect(x + 0.5, by - 1.5, w - 1, bh + 3);
      const col = S.gone[s] ? dim : s === 1 && solo ? SIDE[1].light : P[s] <= W ? CRIT : INK;
      label(c, txt[s], x + w / 2, by + bh - 1, ns, col, 'center');
    });
    // 막대 (두 칸 사이)
    const ix = bx + bw0 + 3, iw = bw - bw0 - bw1 - 6;
    c.fillStyle = DARK; c.fillRect(ix - 1, by - 2, iw + 2, bh + 4);
    if (solo) {
      const w = Math.round(iw * clamp(P[0], 0, 100) / 100);
      c.fillStyle = S.gone[0] ? GONE : SIDE[0].main; c.fillRect(ix, by, w, bh);
      c.fillStyle = '#1c232b'; c.fillRect(ix + w, by, iw - w, bh);
      c.fillStyle = CRIT; c.fillRect(ix + Math.round(iw * W / 100) - 1, by - 3, 2, bh + 6);
    } else {
      const tot = P[0] + P[1], ka = tot > 0 ? P[0] / tot : 0.5, w0 = Math.round(iw * ka);
      c.fillStyle = S.gone[0] ? GONE : SIDE[0].main; c.fillRect(ix, by, w0, bh);
      c.fillStyle = S.gone[1] ? GONE : SIDE[1].main; c.fillRect(ix + w0, by, iw - w0, bh);
      c.fillStyle = '#ffffff'; c.fillRect(ix + Math.round(iw / 2) - 1, by - 3, 2, bh + 6);
    }
    // 아래 글: 떠남 > 바닥 버팀(깜박임) > 버텨 냄 > 흔들림 > 기본 — 고비 글은 벽시계로 붙잡는다
    const now = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
    const cap = typeof Morale !== 'undefined' && Morale.caption ? Morale.caption(st, memo, now, going) : { text: solo ? '아군 사기' : '양쪽 사기' };
    const on = !cap.blink || Math.floor(clock * 3) % 2 === 0;
    // 아래 글은 양쪽 「싸우는 인원」 사이에 들어가는 만큼 키운다 (좁은 화면 19px, 긴 글은 그 폭에 맞춰 줄인다 — cs 아래로는 줄이지 않는다)
    let csz = big > 1 ? 19 : cs;
    c.font = `bold ${csz}px ${FONT}`;
    while (csz > cs && c.measureText(cap.text).width > CW - 230) { csz--; c.font = `bold ${csz}px ${FONT}`; }
    label(c, cap.text, CW / 2, rowB, csz, cap.crit ? (on ? CRIT : dim) : cap.blink ? (on ? SIDE[1].light : dim) : dim, 'center');
  }
  // 부대 덩어리 칠하기: 껍질을 lineWidth 굵기로 둥글게 넓혀 채운다 (점 하나·선분 하나도)
  const HULL_PAD = 14;
  function hullPath(c, hp, color, lw) {
    c.fillStyle = color; c.strokeStyle = color; c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'round';
    c.beginPath(); hp.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    if (hp.length > 2) c.closePath();
    if (hp.length === 1) c.lineTo(hp[0][0] + 0.01, hp[0][1]);
    c.stroke(); c.fill();
  }
  // 볼록 껍질 (부대 덩어리)
  function hull(pts) {
    if (pts.length < 3) return pts.slice();
    const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const crs = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const q of p) { while (lo.length >= 2 && crs(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && crs(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    lo.pop(); up.pop();
    return lo.concat(up);
  }
  // 점들을 지나는 매끈한 선 (가운데 점을 조절점으로)
  function smoothPath(c, pts, move = true) {
    if (move) c.moveTo(pts[0][0], pts[0][1]); else c.lineTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      c.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    const L = pts[pts.length - 1];
    c.lineTo(L[0], L[1]);
  }

  // ───────── 전투 하나의 기호 보기 ─────────
  // 기호 전투 전용. 시뮬레이션 난수와 분리하고, 실제 착탄과 시전 문양을 구분한다.
  const motifs = {
    blade:['ff9268','blademaster lancer veteran crusader dragonslayer kai ivan kardin'],
    ward:['74dfff','ironwall runesmith saintknight oswin torbi esben'],
    storm:['77bdff','tactician spellblade archmagus siegemaster astel'],
    leaf:['8dea80','huntress beastmaster elfwarden rootkeeper haida'],
    fire:['ff792d','hedgemage warlord purifier pio ophil'],
    sun:['ffdb66','fieldmedic pilgrim inquisitorlord lightbearer demonhunter arbalest seraphine isaac'],
    eclipse:['cd85ff','fixer shadowlord hexer shadowqueen censer lyra morga'],
    tide:['56efd7','bard admiral pirateking mooncaller marisol belok'],
    quake:['ffb464','liberator titan grom'],
    frost:['acfaff','frostjarl'],
    gale:['c0ffec','windhunter khan']
  };
  const crests = {};
  for (const [form,[color,keys]] of Object.entries(motifs))
    keys.split(' ').forEach((key,i)=>{crests[key]={form,color:'#'+color,points:4+i};});
  // Each pair is the first and second active. Both retain the owner's crest colour.
  const techniques = {
    blademaster:'blade gale',ironwall:'ward quake',tactician:'ward storm',lancer:'blade tide',
    huntress:'leaf gale',hedgemage:'storm fire',fieldmedic:'sun ward',fixer:'eclipse blade',
    veteran:'quake blade',windhunter:'gale tide',shadowlord:'eclipse blade',bard:'tide sun',
    beastmaster:'leaf blade',runesmith:'ward quake',pilgrim:'sun tide',spellblade:'blade storm',
    saintknight:'sun ward',hexer:'eclipse ward',liberator:'quake gale',admiral:'fire storm',
    elfwarden:'gale leaf',warlord:'fire blade',khan:'quake gale',siegemaster:'quake blade',
    inquisitorlord:'fire sun',pirateking:'tide fire',frostjarl:'frost gale',dragonslayer:'blade quake',
    demonhunter:'sun ward',archmagus:'fire storm',lightbearer:'sun ward',shadowqueen:'blade eclipse',
    titan:'quake ward',purifier:'fire sun',censer:'eclipse sun',mooncaller:'leaf tide',
    rootkeeper:'leaf ward',crusader:'ward blade',arbalest:'sun storm',
    kai:'leaf gale',seraphine:'sun tide',lyra:'eclipse blade',grom:'fire quake',astel:'eclipse storm',
    marisol:'fire gale',oswin:'ward blade',torbi:'frost quake',haida:'blade gale',morga:'eclipse leaf',
    pio:'ward blade',isaac:'sun tide',belok:'blade tide',esben:'ward storm',ophil:'fire tide',
    ivan:'blade frost',kardin:'blade quake'
  };
  for(const k of Object.keys(techniques)) techniques[k]=techniques[k].split(' ');
  const beasts = {
    '숲 트롤':'leaf 87c748','전갈 거인':'blade c0e939','설인':'frost b5eaff','서리 트롤':'tide 63d2ff',
    '리치의 망령':'eclipse 9892ff','와이번':'fire ff7436','황야의 송곳니':'blade f54b52','해안 집게거인':'quake ffa679',
    '천둥발굽 베헤모스':'storm ffea68','가시왕 모르단':'leaf adcf45','검은 늪의 히드라':'blade 5cec98','모래잠복자 카르둠':'tide e8b364',
    '빙관의 거신':'frost 6fbcff','잿불룡 발카르':'fire ff522d','황혼의 심판자':'sun e792ff','심해군주 네레이':'tide 55b3ff',
    '녹각왕 에르딘':'leaf 55ed9d','황금갑충 케프라':'ward ffcb3d','설야의 파수꾼':'gale b5ecff','심연아귀 루멘':'eclipse 4deafa',
    '화산군주 라가르':'quake ff6225','흉몽나방 베스페라':'gale ef83ff','폭풍조 아르켄':'storm 74eaff','일식룡 모르바':'eclipse ff6b77'
  };
  Object.entries(beasts).forEach(([name,pair],i)=>{
    const [form,hex]=pair.split(' ');
    crests[name]={form,color:'#'+hex,points:5+i%5};
  });
  const banners = {
    crown:'ffd261', north:'c8a7ff', cities:'6af7de', church:'fff6ac', elves:'92ff92', clans:'ff9567',
    jarls:'8adfff', marsh:'88dbaa', corsairs:'ff6772', khan:'ffb34d', cult_ember:'ff733f', cult_blackoath:'c081ff'
  };
  const elements = {fire:'fire',bolt:'storm',holy:'sun',curse:'eclipse',web:'ward',arrow:'gale',dagger:'blade'};
  function signature(u,sk,ult=false) {
    if (!u) return null;
    const special=ult || (sk!==u.skills[0] && !sk?.isBasic);
    const major=u.general || u.capKey || u.leader || u.aide || u.boss || u.king!=null;
    if (!major && u.cls!=='mage') return null;
    const key=u.general || u.capKey || u.heroKey || u.mon || u.job || u.named || u.cls;
    const style=crests[key];
    let seed=0;
    for (const ch of String(key)) seed=(seed*31+ch.charCodeAt(0))>>>0;
    const slot=ult?3:Math.max(0,u.skills.indexOf(sk));
    const form=techniques[u.generalKit || key]?.[slot-1] || style?.form || elements[sk?.shot] || (sk?.buff?'ward':sk?.stun?'quake':'blade');
    const banner=u.general && banners[u.general.slice(0,-2)];
    const color=banner?'#'+banner:style?.color || '#'+motifs[form][0];
    const phase=u.raidPhase||0;
    return {form,color,mage:u.cls==='mage',points:(style?.points || 4+seed%5)+phase,
      angle:(seed%32)*Math.PI/16,dir:slot===2?-1:1,slot,phase,rich:!!major && special};
  }

  // Normalized ground plane. Draw below counters so the insignia and HP remain legible.
  function sigil(c,mark,x,y,rx,ry,p) {
    const {form,color,points,angle,dir,rich,slot,phase}=mark;
    const a=Math.PI*2/points, q=1-(1-p)**3;
    c.save(); c.translate(x,y); c.scale(rx,ry);
    c.globalAlpha*=Math.min(1,p*12,1.5*(1-p))*(rich?0.93:0.62);
    c.lineWidth=1.6/Math.max(12,Math.min(rx,ry)); c.lineJoin='round';
    c.strokeStyle=color; c.fillStyle=color;
    if (rx>34 && (rich || mark.mage)) {
      const glow=c.createRadialGradient(0,0,0,0,0,1);
      glow.addColorStop(0,color+'08');
      glow.addColorStop(.5,color+'18');
      glow.addColorStop(.84,color+'56');
      glow.addColorStop(1,color+'00');
      c.fillStyle=glow; c.fillRect(-1,-1,2,2);
    }
    c.rotate(angle+dir*q*.6);
    const ring=r=>{c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();};
    if (rich) {
      ring(.98);
      c.lineWidth*=1.7;
      c.beginPath();c.arc(0,0,.93,0,1.3);c.stroke();
      c.beginPath();c.arc(0,0,.93,Math.PI,Math.PI+1.3);c.stroke();
      c.lineWidth/=1.7;
      c.setLineDash([.1,.06]); ring(.88); c.setLineDash([]);
      if (phase || slot===3) { c.strokeStyle='#fff0bf'; ring(.6+q*.26); c.strokeStyle=color; }
    }
    if (form==='eclipse') {
      c.beginPath();c.arc(0,0,.56,0,2*Math.PI);c.fillStyle='#211332cc';c.fill();c.stroke();
      c.fillStyle=color;
    }
    c.rotate(dir*p*(slot===2?1.9:1));
    const r=.48+q*.43;
    for(let i=0;i<points;i++){
      c.rotate(a);
      c.beginPath();
      switch(form){
        case 'storm': case 'quake':
          c.moveTo(.12,0);c.lineTo(.42,-.08);c.lineTo(.52,.04);c.lineTo(r,-.12);
          if(form==='quake'){c.moveTo(.52,.04);c.lineTo(.72,.19);}
          break;
        case 'frost':
          c.moveTo(.12,0);c.lineTo(r,0);c.moveTo(r-.1,-.13);c.lineTo(r-.28,0);c.lineTo(r-.1,.13);break;
        case 'tide': case 'gale':
          c.moveTo(.2,0);c.quadraticCurveTo(.65,.36,r,0);
          if(form==='gale') c.quadraticCurveTo(.73,.12,.56,.09);
          break;
        case 'blade':
          c.moveTo(.3,-.17);c.lineTo(r,.05);c.lineTo(.49,-.04);c.closePath();break;
        case 'sun':
          c.moveTo(.16,0);c.lineTo(r,0);c.moveTo(.57,-.095);c.lineTo(.57,.095);break;
        case 'ward':
          c.moveTo(r,0);c.lineTo(r*Math.cos(a),r*Math.sin(a));c.lineTo(.58*Math.cos(a/2),.58*Math.sin(a/2));c.closePath();break;
        case 'leaf': case 'fire':
          c.moveTo(.35,0);c.bezierCurveTo(.4,-.18,.7,-.15,r,form==='fire' ? .19 : 0);
          c.quadraticCurveTo(.61,.12,.35,0);break;
        case 'eclipse':
          c.arc(0,0,r,-a*.29,a*.29);c.lineTo(.65,0);break;
      }
      if(form!=='storm' && form!=='quake' && form!=='sun' && form!=='frost'){
        c.fillStyle=color+'7a'; c.fill();
      }
      c.stroke();
      if (rich) {
        c.fillStyle=i%2?'#fff9d6':color;
        c.fillRect(r-.04,-.035,.07,.07);
      }
    }
    c.restore();
  }

  // 짧은 착탄 파편은 기호 위, 피해 수치 아래에 그린다.
  function burst(c,mark,x,y,rx,ry,p) {
    if (p>=.78) return;
    const {form,color,angle,points,phase,dir}=mark;
    const t=p/.78, flight=Math.sin(Math.PI*t), radius=.18+.7*(1-(1-t)**2);
    const n=Math.min(12,points+phase);
    c.save();
    c.globalAlpha*=.96*(1-t*t);
    c.strokeStyle=color;
    c.lineWidth=1.7;
    for(let i=0;i<n;i++){
      const spin=form==='tide'||form==='gale'||form==='eclipse';
      const a=angle+i*Math.PI*2/n+(spin?dir*t*2.5:0);
      const r=(form==='eclipse'?1-radius:radius)*(i%2 ? .8 : 1);
      const dx=Math.cos(a)*rx*r,dy=Math.sin(a)*ry*r;
      const lift=flight*(10+i%3*6+phase*4);
      c.fillStyle=i%3?color:'#fff7dd';
      const X=x+dx,Y=y+dy;
      if(form==='storm' && i%2===0 && t<.48){
        c.beginPath();c.moveTo(X+7,Y-lift-32);c.lineTo(X-5,Y-16);c.lineTo(X+5,Y-18);c.lineTo(X,Y);c.stroke();
      }else if(form==='leaf'||form==='frost'||form==='ward'){
        c.beginPath();c.moveTo(X-4,Y);c.lineTo(X+dx*.18,Y-lift);c.lineTo(X+3,Y-2);c.fill();
      }else if(form==='sun'||form==='fire'){
        c.fillRect(X,Y-lift,2,form==='sun'?9:4);
        c.fillRect(X+3,Y-lift*.65,2,2);
      }else if(form==='blade'||form==='gale'){
        c.beginPath();c.moveTo(X-dy*.25,Y+dx*.2);c.quadraticCurveTo(X,Y-lift*.55,X+dy*.2,Y-dx*.18);c.stroke();
      }else{
        c.fillRect(X-2,Y-lift,4,4);
        c.fillRect(X-1,Y-lift*.72,2,2);
      }
    }
    c.restore();
  }

  function missile(c,s,x,y,dx,dy,mark,col,clock) {
    const k=s.kind, rich=mark?.rich;
    c.save();c.translate(x,y);c.rotate(Math.atan2(dy,dx));
    const z=s.meteor?1.6:rich?1.25:1;
    c.scale(z,z); c.fillStyle=col;c.strokeStyle='#201526';c.lineWidth=1;
    if (rich) {
      c.strokeStyle=mark.color;
      const wave=Math.sin(clock*17+mark.angle)*2;
      for (const side of [-1,1]){
        c.beginPath(); c.moveTo(2,side*2);
        c.quadraticCurveTo(-5,side*(6+wave),-12,side*(mark.slot===2?2:5));
        c.stroke();
      }
      c.strokeStyle='#201526';
    }
    if (k==='dagger') {
      c.beginPath();c.moveTo(7,0);c.lineTo(-3,-3);c.lineTo(-3,3);c.closePath();c.stroke();c.fill();
      c.fillStyle='#d9954d';c.fillRect(-5,-4,2,8);c.fillRect(-9,-1,4,2);
    } else if (k==='arrow') {
      c.beginPath();c.moveTo(6,0);c.lineTo(-1,-3);c.lineTo(-1,-1);c.lineTo(-10,-1);
      c.lineTo(-10,1);c.lineTo(-1,1);c.lineTo(-1,3);c.closePath();c.stroke();c.fill();
      c.strokeStyle=rich?mark.color:'#ac8960';c.lineWidth=1.6;
      c.beginPath();c.moveTo(-11,-2);c.lineTo(-8,0);c.lineTo(-11,2);c.stroke();
    } else if(k==='bolt'){
      c.beginPath();c.moveTo(-16,2);c.lineTo(-5,-3);c.lineTo(-7,2);c.lineTo(5,-1);
      c.strokeStyle=col;c.lineWidth=4;c.stroke();c.strokeStyle='#fff';c.lineWidth=1.4;c.stroke();
    } else {
      if(k==='fire'){
        c.beginPath();c.moveTo(-16,0);c.lineTo(-5,-2);c.lineTo(-8,-5);c.lineTo(2,-3);
        c.lineTo(2,3);c.lineTo(-9,4);c.lineTo(-5,2);c.fill();
      }
      c.rotate(clock*6);c.strokeStyle=col;
      c.beginPath();c.arc(0,0,4,0,Math.PI*2);c.fill();
      c.fillStyle=k==='curse'?'#301941':'#fffad8';c.fillRect(-2,-2,4,4);
      if (k==='holy') { c.fillRect(-1,-7,2,14);c.fillRect(-7,-1,14,2); }
      if (k==='curse') c.strokeRect(-4,-4,8,8);
      if (k==='web') {
        c.beginPath();
        for(let i=0;i<6;i++){
          c.rotate(Math.PI/3);
          c.moveTo(0,0);c.lineTo(7,0);
          c.moveTo(5,0);c.quadraticCurveTo(2.6,1.5,2.5,4.33);
        }
        c.stroke();
      }
    }
    c.restore();
  }

  // st는 읽기 전용. K는 전투 상수와 그리기 도우미, names는 현황판과 같은 부대 이름.
  function create(st, K, names) {
    const { TOP, BOTTOM, DT, SHOT_COLOR, buffSum, terrain } = K;
    const sy = (y) => PY0 + (y - TOP) * PSY;
    const trail = new Map();         // 유닛 → [x0, y0, x1, y1, ...] (틱마다, 시뮬레이션 좌표)
    const vel = new Map();           // 유닛 → [vx, vy] 틱당 이동의 지수 평균
    const lastLeft = new Map();      // 유닛 → 지난 틱의 스킬별 남은 재사용 시간 (늘어나면 방금 쓴 것)
    const seen = new WeakSet();      // 이미 옮겨 온 st.fx
    const shotMarks = new WeakMap();
    const shotTrail = new Map();     // 날아가는 투사체 → 지나온 점들
    const downSeen = new Set();
    let fxs = [], tags = [];
    const front = [null, null];      // 진영별 전선 (세로 칸마다 x, 시간에 따라 부드럽게)
    let lastClock = null, scale = 0, layer = null, strip = 0;   // strip: 좁은 화면의 판 아래 기술 이름 줄 높이 (넓은 화면 0)
    const rings = new Map();             // Q118: 부대 → 테두리 고리용 작은 캔버스 (부대마다 따로 — 한 프레임에 같은 캔버스를 얹고 또 고쳐 그리면 통째로 복사된다)
    let field = null, fieldArt = null;   // Q118: 고정 전장 바탕(판 바탕·지형 그림·어둡게 덮기) 한 겹 — 크기(scale)·지형 그림이 바뀔 때만 다시 그린다
    st.units.forEach((u) => lastLeft.set(u, u.skills.map((sk) => sk.left)));
    // ── 타격감 (12-07) — 모두 보기 쪽 기록이다 (전투 상태·난수·틱은 건드리지 않는다) ──
    const showNum = K.showNum || ((v) => Math.round(v));
    // 보여 주는 수: 피해 'pop' 글자(battle.js)와 같은 눈금 — 능력치 전투(st.real)만 ×SHOW_K, 굴림 재생은 그대로
    const disp = (v) => (st.real ? showNum(v) : Math.round(v));
    const calm = reducedMotion();
    let nums = [];                   // 떠오르는 숫자 { u, x, y, val, text, crit, heal, miss, score, t0, ox }
    let narrow = false, numSeq = 0;  // narrow: 지난 그림이 좁은 화면이었나 (숫자 상한)
    let tagBoxes = [];               // Q70: 지난 그림의 판 위 스킬 이름표 자리 — 피해 숫자가 이 자리를 비킨다 (숫자를 이름표보다 먼저 그리므로 한 그림 전 자리)
    const kick = new Map();          // 맞은 유닛 → { dx, dy, k, t0 } 밀림 (화면 단위 방향)
    const dieAt = new Map();         // 쓰러진 유닛 → 쓰러진 연출 시각 (옅어지며 작아짐)
    const hpSeen = new Map();        // 유닛 → [hp, taken] 지난 틱 (치유량 = 체력 변화 + 받은 피해)
    const healWin = new Map();       // 유닛 → { amt, t, fx } 0.3초 동안 모은 치유 (지속 회복은 치유 효과(heal fx)가 없으면 숫자를 띄우지 않는다)
    let flashT = -9;                 // 궁극기 판 섬광 시각
    const morMemo = {};              // MOR: 사기 막대 아래 고비 글을 벽시계로 붙잡는 자리 (Morale.caption)
    const NUM_DUR = 0.8, MERGE = 0.35, DIE = 0.5, KICK = 0.24;
    // 효과 자리(시뮬레이션 좌표)에 있는 유닛: 같은 틱에 밀었으면 바로 그 자리다. 없으면 가까운 유닛 (side 가 있으면 그 편만)
    function unitAt(x, y, side) {
      let best = null, bd = 36;
      for (const u of st.units) {
        if (side != null && u.side !== side) continue;
        const d = (u.x - x) * (u.x - x) + (u.y - y) * (u.y - y);
        if (d < bd) { bd = d; best = u; if (d < 0.01) break; }
      }
      return best;
    }
    // 숫자 하나 더하기: 같은 유닛의 같은 종류 숫자가 막 떠 있으면 거기에 더한다 (연타·범위 연속 피해가 한 숫자로).
    // 한꺼번에 떠 있는 수는 상한(넓은 화면 10, 좁은 화면 7) — 넘치면 가장 덜 중요한 것(빗나감 → 작은 피해 → 오래된 것)을 뺀다
    function addNum(o, clock) {
      nums = nums.filter((n) => clock - n.t0 < NUM_DUR);
      if (!o.miss && o.u) {
        const ex = nums.find((n) => n.u === o.u && n.heal === o.heal && !n.miss && clock - n.t0 < MERGE);
        if (ex) {
          ex.val += o.val; ex.crit = ex.crit || o.crit; ex.t0 = Math.max(ex.t0, clock - 0.12);
          ex.score = Math.max(ex.score, o.score) + 2;
          return;
        }
      }
      const cap = narrow ? 7 : 10;
      if (nums.length >= cap) {
        let mi = 0;
        nums.forEach((n, i) => { if (n.score < nums[mi].score || (n.score === nums[mi].score && n.t0 < nums[mi].t0)) mi = i; });
        if (nums[mi].score > o.score) return;
        nums.splice(mi, 1);
      }
      // 가로는 순서대로 −·0·+ 로 조금 비킨다 (난수 없이). 겹침은 그릴 때 줄을 바꿔 피한다
      o.ox = ((numSeq++ % 3) - 1) * 5; o.t0 = clock;
      nums.push(o);
    }
    function numScore(u, val, crit, heal, miss) {
      if (miss) return -30;
      const rel = u && u.maxHp ? clamp((100 * val) / Math.max(1, disp(u.maxHp)), 0, 30) : 5;
      return (crit ? 50 : 0) + (heal ? 12 : 0) + (u && (u.captain || u.unique || u.boss || u.named) ? 18 : 0) + rel;
    }

    // 틱마다 (play 의 while 안, step 바로 뒤): ×4 에서도 자취·스킬 사용을 빠뜨리지 않는다
    let rate = 1;
    function tick(clock, speed=1) {
      rate = Math.min(2,speed);
      for (const u of st.units) {
        if (!u.alive || u.fled) {
          trail.delete(u); vel.delete(u);
          if (!u.alive && !downSeen.has(u)) { downSeen.add(u); dieAt.set(u, clock); kick.delete(u); fxs.push({ kind: 'down', x: u.x, y: u.y, r: radiusOf(u), t0: clock, dur: 0.6 }); }
          hpSeen.delete(u); healWin.delete(u);
          continue;
        }
        if (downSeen.has(u)) { downSeen.delete(u); dieAt.delete(u); }   // 되살아남 (부활) — 다시 쓰러지면 다시 연출
        let tr = trail.get(u);
        if (!tr) trail.set(u, (tr = []));
        tr.push(u.x, u.y);
        if (tr.length > TRAIL_N * 2) tr.splice(0, 2);
        const v = vel.get(u) || [0, 0], k = u.dashed ? 0 : 0.3;
        v[0] += ((u.vx || 0) - v[0]) * k; v[1] += ((u.vy || 0) - v[1]) * k;
        vel.set(u, v);
        const prev = lastLeft.get(u), cur = u.skills.map((sk) => sk.left);
        if (prev) cur.forEach((left, i) => { if (left > prev[i] + 1e-6) used(u, i, clock); });
        lastLeft.set(u, cur);
      }
      for (const f of st.fx) {
        if (seen.has(f)) continue;
        seen.add(f);
        const t0 = clock;
        if (f.kind === 'label' && f.caster) {
          const u = f.caster, who = u.named || u.g.name;
          K.recordCast?.(u.side, u.generalTitle ? u.generalTitle+' '+who : who, f.text);
          tags.push({ u, x: u.x, y: u.y, text: f.text, who, side: u.side, major: true,
            color: skillColor(f.skill, u.side, SHOT_COLOR), t0, dur: 2.6 * rate });
        }
        if (f.kind === 'boom' || f.kind === 'ring') {
          const soft=f.kind==='ring', mark=signature(f.caster,f.skill,f.ultimate);
          fxs.push({kind:'area',mark,x:f.x,y:f.y+(soft?6:8),r:f.r,color:f.color,t0,
            dur:mark?.rich ? .84*rate : soft?1:.8,soft});
        }
        else if (f.kind === 'heal') {
          fxs.push({ kind: 'heal', x: f.x, y: f.y + 14, t0, dur: 0.9 });
          const hu = unitAt(f.x, f.y + 14);
          if (hu) { const w = healWin.get(hu); if (w) w.fx = true; else healWin.set(hu, { amt: 0, t: st.t, fx: true }); }
        } else if (f.kind === 'pop') {
          // 피해 숫자 (빗나감·회피 글자 포함). f.text 는 그림 보기와 같은 보여 주는 수 (st.real 이면 showNum)
          const pu = unitAt(f.x, f.y + 18, f.ally ? 0 : 1), val = +f.text, miss = !!f.miss || !(val >= 0);
          addNum({ u: pu, x: pu ? pu.x : f.x, y: pu ? pu.y : f.y + 18, val: miss ? 0 : val, text: miss ? f.text : '', crit: !!f.crit, heal: false, miss, ally: !!f.ally,
            score: numScore(pu, val, !!f.crit, false, miss) }, clock);
        }
        else if (f.kind === 'drain') fxs.push({ kind: 'drain', x: f.x, y: f.y, tx: f.tx, ty: f.ty, t0, dur: 0.5 });
        else if (f.kind === 'guard') fxs.push({ kind: 'guard', x: f.x, y: f.y, tx: f.tx, ty: f.ty, t0, dur: 0.45 });
        else if (f.kind === 'hit') {
          fxs.push({ kind: 'hit', x: f.x, y: f.y + 8, big: f.big, color: f.color, t0, dur: f.big ? 0.4 : 0.25 });
          // 밀림: 맞은 기호를 때린 쪽(그 유닛을 노리는 가장 가까운 적, 없으면 때린 쪽이 바라본 방향)의 반대로
          const v = unitAt(f.x, f.y + 8);
          if (v && v.alive && !calm) {
            let a = null, ad = Infinity;
            for (const o of st.units) if (o.alive && o.side !== v.side && o.target === v) { const d = (o.x - v.x) * (o.x - v.x) + (o.y - v.y) * (o.y - v.y); if (d < ad) { ad = d; a = o; } }
            const dx = a ? (v.x - a.x) * PSX : (f.dir || 1), dy = a ? (v.y - a.y) * PSY : 0, L = Math.hypot(dx, dy) || 1;
            kick.set(v, { dx: dx / L, dy: dy / L, k: f.big ? 1.4 : 1, t0 });
          }
          if (f.big) fxs.push({ kind: 'flash', x: f.x, y: f.y + 8, u: v, color: f.special ? '#fff2b0' : '#ffffff', t0, dur: 0.32, r: v ? radiusOf(v) : 8 });
        }
        else if (f.kind === 'skill' && f.type === 'atk' && f.dash) fxs.push({ kind: 'dash', x0: f.fx0, y0: f.fy0, x: f.x, y: f.y, side: f.side, t0, dur: 0.7 });
        else if (f.kind === 'ult') {
          // 궁극기는 시전자 고유 문양 위에 금빛 테두리를 남긴다.
          fxs.push({ kind: 'area', x: f.x, y: f.y + 6, r: 23, castOnly:true, mark:signature(f.unit,null,true), color: GOLD, t0, dur: 1.4 * rate });
          fxs.push({ kind: 'flash', x: f.x, y: f.y, u: f.unit || null, color: GOLD, t0, dur: 0.55, r: (f.unit ? radiusOf(f.unit) : 12) + 6, ult: true });
          flashT = t0;
          if (f.unit) fxs.push({ kind: 'pulse', u: f.unit, x: f.x, y: f.y, r: radiusOf(f.unit) + 4, color: GOLD, major: true, t0, dur: 1.4 });
        }
      }
      const flying = new Set(st.shots);
      for (const s of st.shots) {
        let p = shotTrail.get(s);
        if (!p) {
          shotTrail.set(s, (p = s.sx != null ? [s.sx, s.sy] : []));
          shotMarks.set(s,signature(s.from,s.sk));
        }
        p.push(s.x, s.y);
        if (p.length > 14) p.splice(0, 2);
      }
      for (const s of shotTrail.keys()) if (!flying.has(s)) shotTrail.delete(s);
      if (fxs.length > 400) fxs = fxs.slice(-300);
      // 치유 숫자: 이번 틱에 오른 체력 + 받은 피해 = 치유량. 0.3초씩 모아 치유 효과가 있던 것만 「+n」
      for (const u of st.units) {
        if (!u.alive || u.fled) continue;
        const prev = hpSeen.get(u), taken = u.taken || 0;
        if (prev) {
          const d = u.hp - prev[0] + (taken - prev[1]);
          if (d > 1e-3) { const w = healWin.get(u); if (w) w.amt += d; else healWin.set(u, { amt: d, t: st.t, fx: false }); }
          prev[0] = u.hp; prev[1] = taken;
        } else hpSeen.set(u, [u.hp, taken]);
        const w = healWin.get(u);
        if (w && st.t - w.t >= 0.3) {
          healWin.delete(u);
          const v = disp(w.amt);
          if (w.fx && v >= 1) addNum({ u, x: u.x, y: u.y, val: v, text: '', crit: false, heal: true, miss: false, ally: u.side === 0, score: numScore(u, v, false, true, false) }, clock);
        }
      }
    }
    // 스킬을 썼다: 기본기 근접은 짧은 타격선, 특기는 파동. 이름표는 실제 발동 이벤트에서만 만든다.
    function used(u, i, clock) {
      const sk = u.skills[i];
      if (i === 0) {
        if (!u.healer && !sk.shot && u.target) fxs.push({ kind: 'strike', a: u, b: u.target, side: u.side, t0: clock, dur: 0.3 });
        return;
      }
      const major = !!(u.unique || u.boss || u.captain || u.aide === 1);
      const color = skillColor(sk, u.side, SHOT_COLOR);
      fxs.push({ kind: 'pulse', mark:signature(u,sk), u, x: u.x, y: u.y, r: radiusOf(u), color, major, t0: clock, dur: (major ? 1 : 0.7) * rate });
    }

    // 진영 방향: 두 진영 무게중심의 왼쪽·오른쪽 (배신한 부대가 섞여도 맞게)
    function sideDir(live) {
      const m = [0, 0], n = [0, 0];
      live.forEach((u) => { m[u.side] += u.x; n[u.side]++; });
      if (!n[0] || !n[1]) return [1, -1];
      return m[0] / n[0] <= m[1] / n[1] ? [1, -1] : [-1, 1];
    }
    // 전선: 세로 칸마다 그 진영에서 가장 앞선 유닛 (가까운 칸일수록 더 센다 — 기울기 0.55)
    function frontOf(units, dir, prev, k) {
      const out = [];
      for (let b = 0; b < NB; b++) {
        const yc = TOP + ((BOTTOM - TOP) * b) / (NB - 1);
        let best = null;
        for (const u of units) {
          const v = u.x * dir - 0.55 * Math.abs(u.y - yc);
          if (best === null || v > best) best = v;
        }
        const x = clamp(best * dir + dir * 7, 0, 320);
        out.push(prev ? prev[b] + (x - prev[b]) * k : x);
      }
      return out;
    }

    function fitCanvas(cvs) {
      const css = cvs.clientWidth || CW;
      const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
      const want = clamp(Math.ceil((css * dpr) / CW - 0.2), 1, 3), sp = css < 480 ? STRIP_H : 0;
      if (want !== scale || sp !== strip || cvs.width !== CW * want) {
        scale = want; strip = sp; cvs.width = CW * want; cvs.height = (CH + strip) * want;   // 캔버스 높이가 바뀌면 화면 높이도 비율대로 (CSS aspect-ratio auto)
        layer = null; rings.clear(); field = null;
      }
      return css;
    }
    // Q118: 덩어리·테두리 판의 범위 — 껍질 점들 ± (선 굵기 절반 + 2) 를 기기 픽셀 정수 칸으로 (판 밖은 자른다).
    // 예전엔 판 전체 크기의 숨은 캔버스를 부대마다 지우고 그려 판 전체를 얹었다 — 얹을 때마다 숨은 캔버스 전체를 굳히고(스냅숏) 다음 그리기에 통째로 복사해
    // 기호 전투 그리기 시간의 절반이었다 (자르기·부분 사각형으로는 줄지 않는다). 이제 이 칸 크기의 작은 캔버스에 정수 픽셀만큼 옮겨 그려 그 자리에 통째로 얹는다.
    // 칸 밖은 투명이라 그림은 같다. 다만 옮긴 좌표의 부동소수 반올림 때문에 껍질·고리 가장자리의 안티에일리어싱 픽셀 몇백 개가 조금(최대 28/255) 다를 수 있다
    // (작은 캔버스는 통째로 얹는다 — Chromium 은 반투명 부분 사각형 drawImage 의 반올림이 전체 그리기와 1 다르다)
    function hullBox(hp, lw, w, h) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const p of hp) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
      const pad = lw / 2 + 2;
      const bx0 = clamp(Math.floor((x0 - pad) * scale), 0, w), by0 = clamp(Math.floor((y0 - pad) * scale), 0, h);
      const bx1 = clamp(Math.ceil((x1 + pad) * scale), 0, w), by1 = clamp(Math.ceil((y1 + pad) * scale), 0, h);
      return bx1 > bx0 && by1 > by0 ? [bx0, by0, bx1 - bx0, by1 - by0] : null;
    }
    // 칸(b)을 담는 작은 캔버스: 모자라면 64px 단위로 키우고, 128px 넘게 남을 때만 줄인다 (크기 바꾸기는 비싸다).
    // 통째로 지운 뒤 b 의 왼쪽 위가 원점이 되게 옮긴다 (남는 자리는 투명 — 통째로 얹어도 그 자리 픽셀은 그대로)
    function scratch(cv, b) {
      if (!cv) cv = document.createElement('canvas');
      const fit = (have, need) => (have < need || have > need + 128 ? Math.ceil(need / 64) * 64 : have);
      const w = fit(cv.width, b[2]), h = fit(cv.height, b[3]);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      const x = cv.getContext('2d');
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, w, h);
      x.setTransform(scale, 0, 0, scale, -b[0], -b[1]);
      return cv;
    }
    // 고정 전장 바탕 (예전엔 프레임마다 그렸다 — 같은 순서·같은 값). 채우기·그림뿐이라 지난 프레임이 남긴 선 모양(lineCap·lineJoin)과 상관없다
    function paintFieldBase(c, bgArt) {
      c.fillStyle = '#0d1216'; c.fillRect(0, 0, CW, CH);
      c.fillStyle = '#18251f'; c.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
      if(K.reliefTile) {
        c.save(); c.globalAlpha=0.78;
        c.drawImage(K.reliefTile(st,terrain,PITCH.w,PITCH.h,terrain?.charCodeAt(0)||1),PITCH.x,PITCH.y);
        c.restore();
      }
      // 전장 그림(지형 배경)을 판 밑에 옅게 깐다 — 현장감 (주인 11-30). 기호가 묻히지 않게 어둡게 덮는다
      if (bgArt) {
        c.save(); c.imageSmoothingEnabled = false;
        c.globalAlpha = 0.48; c.drawImage(bgArt, PITCH.x, PITCH.y, PITCH.w, PITCH.h);
        c.globalAlpha = 1; c.fillStyle = 'rgba(10,16,20,0.28)'; c.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
        c.restore();
      }
    }
    // 격자·가운데 선·테두리는 판에 바로 긋는다 — 지난 프레임이 남긴 lineCap·lineJoin(둥근 끝·모서리)을 그대로 따르던 그림이라 한 겹에 담으면 달라진다
    function paintFieldLines(c) {
      c.strokeStyle = 'rgba(255,255,255,0.025)'; c.lineWidth = 1;
      c.beginPath();
      for (let x = 0; x <= 320; x += 20) { c.moveTo(Math.round(sx(x)) + 0.5, PITCH.y); c.lineTo(Math.round(sx(x)) + 0.5, PITCH.y + PITCH.h); }
      for (let y = TOP; y <= BOTTOM; y += 15) { c.moveTo(PITCH.x, Math.round(sy(y)) + 0.5); c.lineTo(PITCH.x + PITCH.w, Math.round(sy(y)) + 0.5); }
      c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.16)'; c.lineWidth = 2; c.setLineDash([6, 6]);
      c.beginPath(); c.moveTo(sx(160), PITCH.y); c.lineTo(sx(160), PITCH.y + PITCH.h); c.stroke();
      c.setLineDash([]);
      c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 2; c.strokeRect(PITCH.x + 1, PITCH.y + 1, PITCH.w - 2, PITCH.h - 2);
    }

    // ───────── 그리기 ─────────
    function draw(cvs, clock, endLabel) {
      const css = fitCanvas(cvs);
      const big = css < 480 ? 1.25 : 1;     // 좁은 화면(휴대폰): 글자·기호를 키운다
      const c = cvs.getContext('2d');
      c.setTransform(scale, 0, 0, scale, 0, 0);
      const fdt = lastClock == null ? 0 : clamp(clock - lastClock, 0, 0.5);
      lastClock = clock;
      const t = st.t;

      const live = st.units.filter((u) => u.alive && !u.fled);
      const fighting = live.filter((u) => !u.g.routed);
      const shade = groupShades(st.groups);
      const R = (u) => radiusOf(u) * (big > 1 ? 1.12 : 1);
      narrow = big > 1;
      // 밀림 (맞은 기호): 0.05초에 밀려 나갔다가 빠르게, 끝은 천천히 제자리로. 휴대폰 판은 약 0.58배로 줄어 보이니 논리 4.5px ≈ 화면 2.6px
      const kickMag = big > 1 ? 4.5 : 3;
      const kickOf = (u) => {
        const k = kick.get(u);
        if (!k) return null;
        const a = clock - k.t0;
        if (a < 0 || a >= KICK) { if (a >= KICK) kick.delete(u); return null; }
        const m = kickMag * k.k * (a < 0.05 ? a / 0.05 : ((KICK - a) / (KICK - 0.05)) ** 2);
        return [k.dx * m, k.dy * m];
      };

      // 판 (Q118: 고정 전장은 한 겹에 한 번 그려 두고 프레임마다 그 칸만 옮겨 찍는다 — 지형 그림의 확대 그리기·격자 선을 매번 하지 않는다)
      const bgArt = (terrain && typeof Art !== 'undefined' && Art.image && Art.image(`bg/battle/${terrain}`)) || null;
      // 지난 프레임이 globalAlpha 를 1 아닌 값으로 남겼으면(넓은 화면의 궁극기 띠가 옅어지는 동안 pill 이 남긴다) 예전처럼 직접 그린다 — 반투명으로 겹쳐 그린 그림이 같게
      if (c.globalAlpha !== 1) paintFieldBase(c, bgArt);
      else {
        if (!field || fieldArt !== bgArt) {
          if (!field) { field = document.createElement('canvas'); field.width = CW * scale; field.height = CH * scale; }
          const fc = field.getContext('2d');
          fc.setTransform(scale, 0, 0, scale, 0, 0);
          paintFieldBase(fc, bgArt);
          fieldArt = bgArt;
        }
        c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(field, 0, 0); c.restore();
        c.fillStyle = '#18251f';   // Q118 검수: 직접 그릴 때 판에 남던 채우기 색을 그대로 남긴다 (뒤에서 색을 정하지 않고 채우는 그림이 생겨도 같게)
      }
      paintFieldLines(c);
      if (st.ground) K.drawGround(c,st,sx,sy);

      c.save();
      c.beginPath(); c.rect(PITCH.x, PITCH.y, PITCH.w, PITCH.h); c.clip();

      // 진형과 대치: 진영마다 전선 뒤를 옅게 칠하고 전선을 긋는다 (겹친 곳 = 맞붙은 곳)
      const dirs = sideDir(fighting), kf = 1 - Math.exp(-fdt * 4);
      [0, 1].forEach((side) => {
        const us = fighting.filter((u) => u.side === side);
        if (!us.length) { front[side] = null; return; }
        front[side] = frontOf(us, dirs[side], front[side], front[side] ? kf : 1);
        const pts = front[side].map((x, b) => [sx(x), sy(TOP + ((BOTTOM - TOP) * b) / (NB - 1))]);
        pts.unshift([pts[0][0], PITCH.y]); pts.push([pts[pts.length - 1][0], PITCH.y + PITCH.h]);
        const edge = dirs[side] > 0 ? PITCH.x : PITCH.x + PITCH.w;
        c.beginPath(); c.moveTo(edge, PITCH.y); smoothPath(c, pts, false); c.lineTo(edge, PITCH.y + PITCH.h); c.closePath();
        c.fillStyle = rgba(SIDE[side].main, 0.1); c.fill();
        c.beginPath(); smoothPath(c, pts);
        c.strokeStyle = rgba(SIDE[side].main, 0.85); c.lineWidth = 2.5; c.setLineDash([10, 5]); c.stroke(); c.setLineDash([]);
      });

      // 부대 덩어리 (옅은 껍질): 한 겹에 불투명하게 그린 뒤 반투명으로 얹는다 (겹친 곳이 진해지지 않게)
      const groupInfo = [];
      st.groups.forEach((g) => {
        const us = live.filter((u) => u.g === g);
        if (!us.length) return;
        const pts = us.map((u) => [sx(u.x), sy(u.y)]);
        const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
        const minX = Math.min(...us.map((u) => sx(u.x) - R(u))), maxX = Math.max(...us.map((u) => sx(u.x) + R(u)));
        const top = Math.min(...us.map((u) => sy(u.y) - R(u))), bottom = Math.max(...us.map((u) => sy(u.y) + R(u)));
        const hp = hull(pts);
        groupInfo.push({ g, us, cx, cy, minX, maxX, top, bottom, hp });
      });
      // Q118: 덩어리 판은 이번 덩어리들이 차지하는 칸(합친 범위) 크기의 작은 캔버스 (hullBox·scratch)
      let lb = null;
      groupInfo.forEach((A) => {
        const b = A.g.routed ? null : hullBox(A.hp, HULL_PAD * 2, cvs.width, cvs.height);
        if (!b) return;
        if (!lb) { lb = b; return; }
        const x1 = Math.max(lb[0] + lb[2], b[0] + b[2]), y1 = Math.max(lb[1] + lb[3], b[1] + b[3]);
        lb = [Math.min(lb[0], b[0]), Math.min(lb[1], b[1]), 0, 0]; lb[2] = x1 - lb[0]; lb[3] = y1 - lb[1];
      });
      if (lb) {
        layer = scratch(layer, lb);
        const lc = layer.getContext('2d');
        groupInfo.forEach((A) => { if (!A.g.routed) hullPath(lc, A.hp, shade.get(A.g), HULL_PAD * 2); });
        c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 0.17; c.drawImage(layer, lb[0], lb[1]); c.restore();
      }
      // 덩어리 테두리: 옅은 껍질끼리 겹치거나 비슷한 색(하늘·청록)이 숲 배경에 묻혀도 부대 경계가 보이게, 부대 색 가는 선을 두른다
      // (넓힌 껍질 − 덜 넓힌 껍질 = 고리. 한 부대씩 고리 판에 그려 얹는다)
      if (groupInfo.some((A) => !A.g.routed)) {
        groupInfo.forEach((A) => {
          if (A.g.routed) return;
          // Q118: 이 부대 고리가 닿는 칸 크기의 작은 캔버스에 그려 그 자리에 얹는다 (hullBox·scratch)
          const b = hullBox(A.hp, HULL_PAD * 2 + 3, cvs.width, cvs.height);
          if (!b) return;
          const ring = scratch(rings.get(A.g), b);
          rings.set(A.g, ring);
          const rc = ring.getContext('2d');
          hullPath(rc, A.hp, shade.get(A.g), HULL_PAD * 2 + 3);
          rc.globalCompositeOperation = 'destination-out'; hullPath(rc, A.hp, '#000', HULL_PAD * 2); rc.globalCompositeOperation = 'source-over';
          c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 0.7; c.drawImage(ring, b[0], b[1]); c.restore();
        });
      }

      // 누가 누구와 맞붙었나: 부대가 가장 많이 노리는 적 부대 쪽으로 굵은 화살표 (굵기 = 노리는 수)
      groupInfo.forEach((A) => {
        if (A.g.routed) return;
        const cnt = new Map();
        A.us.forEach((u) => { const tg = u.target; if (tg && tg.alive && !tg.fled && tg.side !== u.side) cnt.set(tg.g, (cnt.get(tg.g) || 0) + 1); });
        let best = null, bn = 0;
        cnt.forEach((n, g) => { if (n > bn) { bn = n; best = g; } });
        const B = best && groupInfo.find((x) => x.g === best);
        if (!B) return;
        const dx = B.cx - A.cx, dy = B.cy - A.cy, d = Math.hypot(dx, dy);
        if (d < 36) return;
        const nx = -dy / d * 5, ny = dx / d * 5;   // 마주 오는 화살표와 겹치지 않게 오른쪽으로 비킨다
        const x0 = A.cx + dx / d * 14 + nx, y0 = A.cy + dy / d * 14 + ny, x1 = A.cx + dx * 0.56 + nx, y1 = A.cy + dy * 0.56 + ny;
        arrow(c, x0, y0, x1, y1, Math.min(7, 1.5 + bn * 1.3), rgba(SIDE[A.g.side].main, 0.5), 10 + bn);
      });

      // 쓰러진 자리: ✕ (곧 옅어지지만 남는다 — 어디서 무너졌는지). 막 쓰러진 기호는 0.5초 동안 옅어지며 작아지고, ✕ 가 그 사이에 떠오른다 (12-07)
      st.units.forEach((u) => {
        if (u.alive) return;
        const age = t - u.downAt, x = sx(u.x), y = sy(u.y), s = R(u) * 0.6;
        const d0 = dieAt.get(u), dp = d0 == null ? 1 : clamp((clock - d0) / DIE, 0, 1);
        if (dp < 1) {
          const e = 1 - (1 - dp) * (1 - dp), shape = shapeOf(u), rr = R(u) * (calm ? 1 : 1 - 0.6 * e);
          c.globalAlpha = 1 - e;
          bodyPath(c, shape, x, y, rr);
          c.fillStyle = dp < 0.18 ? '#ffffff' : shade.get(gk(u.g)) || SIDE[u.side].main; c.fill();
          c.lineWidth = 1.5; c.strokeStyle = DARK; c.stroke();
          const em = emblemOf(u), eK = shape === 'circle' ? 1.9 : shape === 'diamond' ? 1.75 : 1.8;
          const eCv = em && dp >= 0.18 ? emblemCanvas(em.id, em.i, Math.round(R(u) * eK * scale)) : null;
          if (eCv) drawBodyEmblem(c, eCv, shape, x, y, rr, eK, false);
        }
        const a = clamp(0.9 - age * 0.4, 0.3, 0.9) * clamp((dp - 0.35) / 0.5, 0, 1);
        if (a <= 0) { c.globalAlpha = 1; return; }
        c.globalAlpha = a;
        cross(c, x, y, s + 1, DARK, 5);
        cross(c, x, y, s, u.boss ? GOLD : SIDE[u.side].light, 2.5);
        c.globalAlpha = 1;
      });

      // 범위 효과 (실제 반경의 타원): 커지며 나타나 옅어진다
      fxs.forEach((f) => {
        if (f.kind !== 'area') return;
        const p = (clock - f.t0) / f.dur;
        if (p < 0 || p >= 1) return;
        if(f.mark) {
          sigil(c,f.mark,sx(f.x),sy(f.y),f.r*PSX,f.r*PSY,p);
        }
        const g = Math.min(1, p / 0.15), e = 1 - (1 - g) * (1 - g), k = 0.45 + 0.55 * e;
        c.beginPath(); c.ellipse(sx(f.x), sy(f.y), f.r * PSX * k, f.r * PSY * k, 0, 0, Math.PI * 2);
        c.fillStyle = rgba(f.color, 0.2 * (1 - p)); c.fill();
        c.strokeStyle = rgba(f.color, 0.9 * (1 - p)); c.lineWidth = 2.5;
        if (f.soft) c.setLineDash([6, 4]);
        c.stroke(); c.setLineDash([]);
      });

      // 이동 자취 (최근 0.65초, 뒤로 갈수록 옅게)
      live.forEach((u) => {
        const tr = trail.get(u);
        if (!tr || tr.length < 6) return;
        const n = tr.length / 2, dx = tr[tr.length - 2] - tr[0], dy = tr[tr.length - 1] - tr[1];
        if (dx * dx + dy * dy < 4) return;
        const col = u.g.routed ? '#c8c8c8' : SIDE[u.side].light;
        c.lineWidth = 2 * big; c.lineCap = 'round';
        for (let i = 1; i < n; i++) {
          c.strokeStyle = rgba(col, 0.5 * (i / n));
          c.beginPath(); c.moveTo(sx(tr[i * 2 - 2]), sy(tr[i * 2 - 1])); c.lineTo(sx(tr[i * 2]), sy(tr[i * 2 + 1])); c.stroke();
        }
      });

      // 겨냥선: 원거리·치유를 뺀 근접은 붙어 있으니 멀 때만
      live.forEach((u) => {
        const tg = u.target;
        if (!tg || !tg.alive || tg.fled || u.g.routed || tg.side === u.side) return;
        const x0 = sx(u.x), y0 = sy(u.y), x1 = sx(tg.x), y1 = sy(tg.y), d = Math.hypot(x1 - x0, y1 - y0);
        if (d < R(u) + R(tg) + 6) return;
        c.strokeStyle = rgba(SIDE[u.side].light, 0.22); c.lineWidth = 1;
        c.beginPath(); c.moveTo(x0 + ((x1 - x0) / d) * R(u), y0 + ((y1 - y0) / d) * R(u)); c.lineTo(x1 - ((x1 - x0) / d) * R(tg), y1 - ((y1 - y0) / d) * R(tg)); c.stroke();
      });

      // 돌진 선, 근접 타격선, 흡혈 선
      fxs.forEach((f) => {
        const p = (clock - f.t0) / f.dur;
        if (p < 0 || p >= 1) return;
        if (f.kind === 'dash') {
          const x0 = sx(f.x0), y0 = sy(f.y0), x1 = sx(f.x), y1 = sy(f.y);
          if (Math.hypot(x1 - x0, y1 - y0) < 6) return;
          c.globalAlpha = 1 - p; c.setLineDash([7, 5]);
          arrow(c, x0, y0, x1, y1, 3, SIDE[f.side].light, 11);
          c.setLineDash([]); c.globalAlpha = 1;
        } else if (f.kind === 'strike') {
          const a = f.a, b = f.b, x0 = sx(a.x), y0 = sy(a.y), x1 = sx(b.x), y1 = sy(b.y), d = Math.hypot(x1 - x0, y1 - y0) || 1;
          c.strokeStyle = rgba(p < 0.3 ? '#ffffff' : SIDE[f.side].light, 0.9 * (1 - p)); c.lineWidth = 3; c.lineCap = 'round';
          c.beginPath(); c.moveTo(x0 + ((x1 - x0) / d) * R(a), y0 + ((y1 - y0) / d) * R(a)); c.lineTo(x1 - ((x1 - x0) / d) * (R(b) - 2), y1 - ((y1 - y0) / d) * (R(b) - 2)); c.stroke();
        } else if (f.kind === 'guard') {
          // 대신 맞기: 보호자 → 지킨 아군, 짧은 하늘색 선 (0.5초에 한 번만 온다)
          const x0 = sx(f.x), y0 = sy(f.y), x1 = sx(f.tx), y1 = sy(f.ty);
          c.strokeStyle = rgba(GUARD, 0.85 * (1 - p)); c.lineWidth = 2; c.setLineDash([3, 2]);
          c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.setLineDash([]);
        } else if (f.kind === 'drain') {
          const x0 = sx(f.x), y0 = sy(f.y), x1 = sx(f.tx), y1 = sy(f.ty);
          c.strokeStyle = rgba('#c07aff', 0.8 * (1 - p)); c.lineWidth = 2;
          c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
          c.fillStyle = '#e0b8ff'; c.beginPath(); c.arc(x0 + (x1 - x0) * p, y0 + (y1 - y0) * p, 3, 0, Math.PI * 2); c.fill();
        }
      });

      // 진행 화살표 (속도, 길이 = 빠르기). 서 있으면 겨냥한 쪽에 작은 눈금
      const angOf = (u) => {
        const v = vel.get(u);
        if (v && Math.hypot(v[0] * PSX, v[1] * PSY) / DT > 14) return Math.atan2(v[1] * PSY, v[0] * PSX);
        const tg = u.target;
        if (tg && tg.alive) return Math.atan2(sy(tg.y) - sy(u.y), sx(tg.x) - sx(u.x));
        return u.face > 0 ? 0 : Math.PI;
      };
      live.forEach((u) => {
        if (st.armySize && !u.captain) return;
        const v = vel.get(u), x = sx(u.x), y = sy(u.y), r = R(u) + 4;
        const spd = v ? Math.hypot(v[0] * PSX, v[1] * PSY) / DT : 0;   // 화면 px/초
        const routed = u.g.routed, kiting = u.run != null;
        if (spd > 14) {
          const a = Math.atan2(v[1] * PSY, v[0] * PSX), L = clamp(spd * 0.24, 7, 26);
          const col = routed ? '#e0e0e0' : kiting ? '#ffc870' : SIDE[u.side].light;
          c.globalAlpha = routed ? 0.75 : 0.95;
          arrow(c, x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(a) * (r + L * big), y + Math.sin(a) * (r + L * big), 2.5 * big, col, 7 * big);
          c.globalAlpha = 1;
        } else {
          const a = angOf(u), tip = r + 4;
          c.fillStyle = rgba(SIDE[u.side].light, 0.9);
          c.beginPath();
          c.moveTo(x + Math.cos(a) * tip, y + Math.sin(a) * tip);
          c.lineTo(x + Math.cos(a + 0.45) * (r - 1), y + Math.sin(a + 0.45) * (r - 1));
          c.lineTo(x + Math.cos(a - 0.45) * (r - 1), y + Math.sin(a - 0.45) * (r - 1));
          c.closePath(); c.fill();
        }
      });

      // 유닛 기호: 모양(사람 ● / 괴물 ◆ / 우두머리 ⬢), 부대 색, 역할 기호, 체력 고리, 대장 별, 부관 은색 이중 테두리, 상태
      live.slice().sort((a, b) => a.y - b.y).forEach((u) => {
        const kk = kickOf(u), x = sx(u.x) + (kk ? kk[0] : 0), y = sy(u.y) + (kk ? kk[1] : 0), r = R(u), shape = shapeOf(u), routed = u.g.routed;
        const hidden = u.stealthUntil > t;   // 은신: 반투명 (적이 노리지 못한다)
        // MOR: 질서 있게 물러나는 무리(g.morder — 후퇴)는 파랑-회색 점선·α0.7, 패주는 흰 점선·α0.55 (옛 편성은 모두 패주 모양)
        const orderly = routed && !!st.mor && !!u.g.morder, runEdge = orderly ? WITHDRAW : '#ffffff';
        c.globalAlpha = routed ? (orderly ? 0.7 : 0.55) : hidden ? 0.38 : 1;
        // 체력 고리
        const k = clamp(u.hp / u.maxHp, 0, 1), hr = r + (shape === 'circle' ? 2.5 : shape === 'diamond' ? 4.5 : 3.5);
        c.lineWidth = 3.5; c.strokeStyle = 'rgba(0,0,0,0.6)';
        c.beginPath(); c.arc(x, y, hr, 0, Math.PI * 2); c.stroke();
        if (k > 0) { c.strokeStyle = st.armySize ? SIDE[u.side].main : hpColor(k); c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, hr, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); c.stroke(); }
        // 몸. 상징물(직업·고유 직업·적)이 있으면 어두운 몸 + 세력 색 테두리 + 상징물, 단계 점(상급 1·최종 2). 없으면(그림 없음) 부대 색 + 역할 기호
        const em = u.engine ? null : emblemOf(u);
        const eK = shape === 'circle' ? 1.9 : shape === 'diamond' ? 1.75 : 1.8;
        const ePx = em ? Math.round(r * eK * scale) : 0, eCv = em ? emblemCanvas(em.id, em.i, ePx) : null;
        bodyPath(c, shape, x, y, r);
        if (eCv) {
          c.fillStyle = '#141a21'; c.fill();
          c.lineWidth = 2.5; c.strokeStyle = hexOk(u.g.color) ? u.g.color : shade.get(gk(u.g));
          if (routed) { c.setLineDash([3, 3]); c.strokeStyle = runEdge; }
          c.stroke(); c.setLineDash([]);
          if (u.unique && shape === 'circle') { c.beginPath(); c.arc(x, y, r + 1.6, 0, Math.PI * 2); c.lineWidth = 1.2; c.strokeStyle = GOLD; c.stroke(); }
        } else {
          c.fillStyle = shade.get(gk(u.g)); c.fill();
          c.lineWidth = u.unique ? 2.5 : 1.5; c.strokeStyle = u.unique ? GOLD : DARK;
          if (routed) { c.setLineDash([3, 3]); c.strokeStyle = runEdge; }
          c.stroke(); c.setLineDash([]);
        }
        if (shape === 'hex') { bodyPath(c, shape, x, y, r + 6.5); c.lineWidth = 1.5; c.strokeStyle = rgba(GOLD, 0.9); c.stroke(); }
        if (u.flash > 0) { bodyPath(c, shape, x, y, r); c.fillStyle = `rgba(255,255,255,${(0.75 * u.flash) / 0.18})`; c.fill(); }
        if (eCv) {
          drawBodyEmblem(c, eCv, shape, x, y, r, eK);
          for (let i = 0; i < em.tier; i++) { const px = x + (i - (em.tier - 1) / 2) * 5; c.fillStyle = GOLD; c.strokeStyle = DARK; c.lineWidth = 1; c.beginPath(); c.arc(px, y + r + 0.5, 1.9, 0, Math.PI * 2); c.fill(); c.stroke(); }
        } else if (u.engine) {
          c.save(); c.font='bold 14px sans-serif'; c.textAlign='center'; c.textBaseline='middle';
          c.fillStyle='#fff2bd'; c.fillText(u.engine==='ram'?'차':'투',x,y); c.restore();
        } else glyph(c, roleOf(u), x, y, r, angOf(u));
        if (u.warElite) eliteBadge(c,x-r*0.8,y-r*0.8,u.look.master);
        if (u.commander) star(c,x+r*0.78,y-r*0.82,7,GOLD);
        else if (u.captain) star(c, x + r * 0.78, y - r * 0.82, u.boss ? 6 : 5, st.fronts?'#eee':GOLD);
        // MOR: ☆ 지휘를 이은 사람 — 대장이 쓰러진 무리에서 지휘를 이은 사람(기사단 전법) 또는 서 있는 부관 (사기 규칙 전투만, 빈 별)
        else if (st.mor && commandsNow(u)) star(c, x + r * 0.78, y - r * 0.82, 5, GOLD, true);
        // 부관: 체력 고리 바깥의 은색 이중 테두리 (대리 부관은 점선)
        if (u.aide) {
          c.lineWidth = 1.2; c.strokeStyle = AIDE_SILVER;
          if (u.aide === 2) c.setLineDash([2.5, 2.5]);
          [hr + 3, hr + 5.4].forEach((rr) => { c.beginPath(); c.arc(x, y, rr, 0, Math.PI * 2); c.stroke(); });
          c.setLineDash([]);
        }
        // 상태(기절·표식·버프 …)는 아래 「상태 칸」에서 모든 기호 위에 한 줄로 그린다 (12-05 기호 보기 다듬기)
        // 주인 12-05: 보호막은 칸 대신 체력 고리 위의 얇은 호, 도발은 칸과 함께 붉은 톱니 고리도 남긴다
        if (u.shield > 0) { c.strokeStyle = 'rgba(159,208,255,0.9)'; c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, hr + 1.5, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
        if (u.tauntShow > t) {
          c.strokeStyle = TAUNT; c.lineWidth = 2; c.beginPath();
          for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + clock * 2, rr = hr + (i % 2 ? 4 : 7); c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
          c.closePath(); c.stroke();
        }
        c.globalAlpha = 1;
      });

      // 상태 칸: 유닛 머리 위(체력 고리·부관 고리 바깥) 작은 칸 한 줄. 이웃 기호에 가리지 않게 모든 몸을 그린 뒤에 얹는다
      // 좁은 화면은 칸을 키우고 셋까지 (넘치면 마지막 칸이 「+n」). 좁은 화면 판은 640 → 약 360px 로 줄어 보이므로 칸 19 ≈ 화면 11px
      // (12-05 검토: 16 은 화면 9px 라 기절·표식·지속 피해가 갈리지 않았다). 오르내리는 능력치 칸은 옆으로 넓다 (chipW)
      // 이웃 유닛의 칸 줄과 겹치면 그 유닛 아래로 내린다 (아래도 겹치면 위 그대로)
      const chipS = big > 1 ? 19 : 12, chipMax = big > 1 ? 3 : 4, chipGap = big > 1 ? 2 : 1.5;
      const chipBoxes = [];
      live.forEach((u) => {
        const list = statusList(u, t, buffSum);
        if (!list.length) return;
        const r = R(u), shape = shapeOf(u), hr = r + (shape === 'circle' ? 2.5 : shape === 'diamond' ? 4.5 : 3.5);
        const outer = u.aide ? hr + 6.2 : shape === 'hex' ? r + 7.5 : hr + 1.8;
        const n = Math.min(list.length, chipMax), more = list.length - n + (list.length > chipMax ? 1 : 0);
        const slots = list.slice(0, n).map((k, i) => (more && i === n - 1 ? null : k));
        const ws = slots.map((k) => (k ? chipW(k, chipS) : chipS));
        const w = ws.reduce((a, b) => a + b, 0) + (n - 1) * chipGap, left = sx(u.x) - w / 2;
        const cyk = (v) => clamp(v, PITCH.y + chipS / 2 + 1, PITCH.y + PITCH.h - chipS / 2 - 1);
        const hits = (yy) => chipBoxes.some((o) => left < o.x + o.w && left + w > o.x && yy - chipS / 2 < o.y + o.h && yy + chipS / 2 > o.y);
        let cy = cyk(sy(u.y) - outer - chipS / 2 - 1);
        if (hits(cy)) { const dn = cyk(sy(u.y) + outer + chipS / 2 + 1); if (!hits(dn)) cy = dn; }
        c.globalAlpha = u.g.routed ? 0.6 : u.stealthUntil > t ? 0.65 : 1;
        let px = left;
        slots.forEach((k, i) => {
          if (k) chip(c, k, px + ws[i] / 2, cy, chipS);
          else moreChip(c, more, px + ws[i] / 2, cy, chipS);
          px += ws[i] + chipGap;
        });
        c.globalAlpha = 1;
        chipBoxes.push({ x: left, y: cy - chipS / 2, w, h: chipS });
      });

      // 진행 방향을 화면 좌표로 투영한 투사체와 잔광
      st.shots.forEach((s) => {
        const p = shotTrail.get(s), mark=shotMarks.get(s);
        const col = s.heal ? HEAL : SHOT_COLOR[s.kind] || '#ffffff';
        if (p && p.length >= 4) {
          const n = p.length / 2;
          c.lineCap = 'round';
          for (let i = 1; i < n; i++) {
            c.strokeStyle = rgba(mark?.color || col, (mark?.rich ? .9 : .52)*(i/n));
            c.lineWidth = (s.meteor?6:mark?.rich?4:1.8)*i/n;
            c.beginPath(); c.moveTo(sx(p[i * 2 - 2]), sy(p[i * 2 - 1] + 9)); c.lineTo(sx(p[i * 2]), sy(p[i * 2 + 1] + 9)); c.stroke();
          }
        }
        missile(c,s,sx(s.x),sy(s.y+9),(s.to.x-s.x)*PSX,(s.to.y-s.y-9)*PSY,mark,col,clock);
      });

      // 맞은 자리 불꽃, 치유 +, 쓰러짐 고리, 시전 파동
      fxs.forEach((f) => {
        const p = (clock - f.t0) / f.dur;
        if (p < 0 || p >= 1) return;
        if (f.kind==='area' && !f.soft && !f.castOnly && (f.mark?.rich || f.mark?.mage)) {
          burst(c,f.mark,sx(f.x),sy(f.y),f.r*PSX,f.r*PSY,p);
        } else if (f.kind === 'hit') {
          const x = sx(f.x), y = sy(f.y), r0 = f.big ? 6 : 3, r1 = r0 + (f.big ? 9 : 5) * p;
          c.strokeStyle = rgba(f.big ? '#ffe680' : '#ffffff', 1 - p); c.lineWidth = f.big ? 2.5 : 1.8; c.lineCap = 'round';
          c.beginPath();
          for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; c.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); c.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); }
          c.stroke();
        } else if (f.kind === 'flash') {
          // 큰 타격·궁극기의 고리 섬광: 흰 원판이 번쩍 → 굵은 고리가 빠르게 퍼지며 가늘어진다 (궁극기는 금색 두 겹)
          const u = f.u, on = u && u.alive && !u.fled, x = sx(on ? u.x : f.x), y = sy(on ? u.y : f.y), r = (u ? R(u) : f.r) + 2;
          const reach = f.ult ? 46 : 16;
          if (p < 0.2) { c.fillStyle = rgba('#ffffff', (f.ult ? 0.55 : 0.45) * (1 - p / 0.2)); c.beginPath(); c.arc(x, y, r + 2, 0, Math.PI * 2); c.fill(); }
          (f.ult ? [0, 0.18] : [0]).forEach((d) => {
            const q = (p - d) / (1 - d);
            if (q <= 0) return;
            const eq = 1 - (1 - q) * (1 - q);
            c.strokeStyle = rgba(q < 0.25 ? '#ffffff' : f.color, 0.95 * (1 - q)); c.lineWidth = (f.ult ? 6 : 4) * (1 - q) + 1;
            c.beginPath(); c.arc(x, y, r + eq * reach, 0, Math.PI * 2); c.stroke();
          });
        } else if (f.kind === 'heal') {
          const x = sx(f.x) + 8, y = sy(f.y) - 10 - p * 12, s = 5;
          c.globalAlpha = 1 - p;
          c.strokeStyle = DARK; c.lineWidth = 6; c.lineCap = 'square';
          c.beginPath(); c.moveTo(x - s, y); c.lineTo(x + s, y); c.moveTo(x, y - s); c.lineTo(x, y + s); c.stroke();
          c.strokeStyle = HEAL; c.lineWidth = 3;
          c.beginPath(); c.moveTo(x - s, y); c.lineTo(x + s, y); c.moveTo(x, y - s); c.lineTo(x, y + s); c.stroke();
          c.globalAlpha = 1;
        } else if (f.kind === 'down') {
          c.strokeStyle = rgba('#ffffff', 0.7 * (1 - p)); c.lineWidth = 2;
          c.beginPath(); c.arc(sx(f.x), sy(f.y), f.r + 4 + p * 14, 0, Math.PI * 2); c.stroke();
        } else if (f.kind === 'pulse') {
          const u = f.u, alive = u.alive && !u.fled, x = sx(alive ? u.x : f.x), y = sy(alive ? u.y : f.y), r = R(u);
          if (f.mark?.rich) {
            sigil(c,f.mark,x,y,r+15,r+15,p);
            return;
          }
          const rings = f.major ? [0, 0.22] : [0];
          rings.forEach((d) => {
            const q = (p - d) / (1 - d);
            if (q <= 0) return;
            c.strokeStyle = rgba(f.color, 0.95 * (1 - q)); c.lineWidth = (f.major ? 4 : 3) * (1 - q) + 1;
            c.beginPath(); c.arc(x, y, r + 4 + q * (f.major ? 34 : 22), 0, Math.PI * 2); c.stroke();
          });
        }
      });

      // 부대 이름표: 덩어리 뒤쪽(자기 진영 쪽)에 둔다 — 맞붙은 앞쪽을 가리지 않게. 패주한 부대는 '패주'
      const placed = [];
      const overlaps = (b) => placed.some((o) => b.x < o.x + o.w && b.x + b.w > o.x && b.y < o.y + o.h && b.y + b.h > o.y);
      const overlapArea = (b) => placed.reduce((t, o) => t + Math.max(0, Math.min(b.x + b.w, o.x + o.w) - Math.max(b.x, o.x)) * Math.max(0, Math.min(b.y + b.h, o.y + o.h) - Math.max(b.y, o.y)), 0);
      // 이름표가 기호를 덮지 않게: 자리 후보마다 다른 이름표·기호와 겹친 넓이를 재어 가장 덜 겹치는 자리 (첫 후보 = 덩어리 뒤쪽)
      // Q70: 상자는 체력 고리(우두머리는 금 테두리)까지 — 이름표가 고리 위에 얹혀 피해 숫자·고리·이름이 한자리에 몰리지 않게
      const ringOf = (u) => { const sh = shapeOf(u); return R(u) + (sh === 'circle' ? 4.5 : sh === 'diamond' ? 6.5 : 8); };
      const unitBoxes = live.map((u) => { const r = ringOf(u); return { x: sx(u.x) - r, y: sy(u.y) - r, w: r * 2, h: r * 2 }; }).concat(chipBoxes);
      const hitArea = (b, list) => list.reduce((t, o) => t + Math.max(0, Math.min(b.x + b.w, o.x + o.w) - Math.max(b.x, o.x)) * Math.max(0, Math.min(b.y + b.h, o.y + o.h) - Math.max(b.y, o.y)), 0);
      const nAlly = groupInfo.filter((A) => A.g.side === 0).length;
      const fullName = (g) => (names && names[g.id]) || g.name;
      // 좁은 화면: 같은 편 부대 이름이 앞 두 낱말 이상 같으면(「북부 공작가 기사단 1대·2대·3대」) 같은 앞부분은 마지막 낱말만 남긴다
      // (「기사단 1대」) — 세력 문장이 이름표 왼쪽에 있고 현황판에 온 이름이 있다. 긴 이름표 셋이 판 위 가장자리에 쌓여 기호를 덮었다 (12-05 검토)
      const shortName = new Map();
      if (big > 1) [0, 1].forEach((side) => {
        const gs = groupInfo.map((A) => A.g).filter((g) => g.side === side);
        if (gs.length < 2) return;
        const words = gs.map((g) => fullName(g).split(/\s+/));
        let k = 0;
        while (words.every((w) => w.length > k + 1 && w[k] === words[0][k])) k++;
        if (k >= 2) gs.forEach((g, i) => shortName.set(g.id, words[i].slice(k - 1).join(' ')));
      });
      groupInfo.forEach((A) => {
        const g = A.g;
        if (st.armySize && !g.player && !g.rivalGuild && !g.landmark && !g.tbHero) return;
        let nm = shortName.get(g.id) || fullName(g);
        // 좁은 화면에 아군 부대가 셋 이상(최종 결전 토벌전 등)이면 「… 용병단」을 줄인다 — 현황판에 온 이름이 있다
        if (big > 1 && g.side === 0 && nAlly >= 3) nm = nm.replace(/\s*용병단$/, '') || nm;
        // MOR: 사기 규칙 전투는 떠난 방식대로 — 후퇴(지휘자 있음·시간 끝 g.mtime) / 패주(없음) / 무너짐(겁 없는 무리의 머릿수 규칙)
        const str = g.routed ? `${nm} ${st.mor ? (g.mfl && !g.mtime ? '무너짐' : g.morder ? '후퇴' : '패주') : '패주'}` : g.flipped ? `${nm} (배신)` : nm;
        const size = Math.round(12 * big);
        c.font = `bold ${size}px ${FONT}`;
        const ci = crestOf(g), cs = size + 6, cCv = ci >= 0 ? emblemCanvas('ui/faction_crests', ci, Math.round(cs * scale)) : null;
        const cw = cCv ? cs + 2 : 0;     // 세력 문장 자리 (이름표 왼쪽)
        const w = c.measureText(str).width + 10 + cw, h = size + 6;
        const back = g.routed ? 0 : dirs[g.side];
        const want = back > 0 ? A.minX - 9 - w / 2 : back < 0 ? A.maxX + 9 + w / 2 : A.cx;
        const cxk = (v) => clamp(v, PITCH.x + w / 2 + 2, PITCH.x + PITCH.w - w / 2 - 2), cyk = (v) => clamp(v, PITCH.y + h / 2 + 2, PITCH.y + PITCH.h - h / 2 - 2);
        // 후보: 뒤쪽(뒤가 넉넉할 때) → 덩어리 위 → 아래 → 뒤쪽 위·아래로 비킨 자리. 패주한 부대는 위부터 (흩어져 달아나는 기호를 가리지 않게)
        const cands = [];
        if (!g.routed && Math.abs(cxk(want) - want) <= 6) cands.push([want, A.cy]);
        cands.push([A.cx, A.top - h / 2 - 8], [A.cx, A.bottom + h / 2 + 8]);
        if (!g.routed) for (let i = 1; i <= 3; i++) cands.push([want, A.cy - (h + 2) * i], [want, A.cy + (h + 2) * i]);
        // 좁은 화면: 덩어리 위·아래로 한두 칸 더 (몰린 판에서 기호를 덜 덮는 자리)
        if (big > 1) for (let i = 1; i <= 2; i++) cands.push([A.cx, A.top - h / 2 - 8 - (h + 2) * i], [A.cx, A.bottom + h / 2 + 8 + (h + 2) * i]);
        let x = cxk(cands[0][0]), y = cyk(cands[0][1]), best = Infinity;
        for (const [qx, qy] of cands) {
          const bx = cxk(qx), by = cyk(qy), b = { x: bx - w / 2, y: by - h / 2, w, h };   // w 는 문장 자리(cw)까지 넣은 폭
          const cost = (overlaps(b) ? hitArea(b, placed) * 4 + w * h : 0) + hitArea(b, unitBoxes) + Math.abs(bx - qx) * 2;
          if (cost < best - 0.5) { best = cost; x = bx; y = by; }
          if (cost === 0) break;
        }
        // 좁은 화면에서 어느 자리도 기호를 비키지 못하면 이름표를 옅게 (밑의 기호가 비친다)
        const fade = big > 1 && hitArea({ x: x - w / 2, y: y - h / 2, w, h }, unitBoxes) > 0 ? 0.62 : 1;
        const box = pill(c, str, x + cw / 2, y, size, g.routed ? '#c8c8c8' : SIDE[g.side].light, shade.get(g), (g.routed ? 0.8 : 0.92) * fade);
        if (cCv) {
          const bx = box.x - cs - 2;
          c.globalAlpha = (g.routed ? 0.6 : 0.92) * fade; c.fillStyle = DARK; c.fillRect(Math.round(bx), Math.round(y - h / 2), cs + 2, h);
          c.globalAlpha = (g.routed ? 0.6 : 1) * fade; c.imageSmoothingEnabled = true; c.drawImage(cCv, bx + 1, y - cs / 2, cs, cs); c.globalAlpha = 1;
          placed.push({ x: bx, y: box.y, w: box.w + cs + 2, h: box.h });
        } else placed.push(box);
      });
      // 간부 이름 (Q70): 무리 이름에 들지 않은 이름 있는 간부(최종 결전 토벌전 「재앙에 합류한 간부」 — 셋이 한 무리)는 기호마다 이름을 작게 단다.
      // 기호 아래 → 위 → 옆 가운데 덜 겹치는 자리. 무리 구조·전투는 그대로 (그리기만)
      live.forEach((u) => {
        if (!(u.general || (u.kingCal && u.king != null && u.named)) || u.g.name.includes(u.named)) return;
        const size = Math.round(11 * big), r = ringOf(u), x = sx(u.x), y = sy(u.y);
        c.font = `bold ${size}px ${FONT}`;
        const w = c.measureText(u.named).width + 10, h = size + 6;
        const cxk = (v) => clamp(v, PITCH.x + w / 2 + 2, PITCH.x + PITCH.w - w / 2 - 2), cyk = (v) => clamp(v, PITCH.y + h / 2 + 2, PITCH.y + PITCH.h - h / 2 - 2);
        const cands = [[x, y + r + h / 2 + 1], [x, y - r - h / 2 - 1], [x + r + w / 2 + 2, y], [x - r - w / 2 - 2, y], [x, y + r + h * 1.5 + 3]];
        let bx = cxk(cands[0][0]), by = cyk(cands[0][1]), best = Infinity;
        for (const [qx, qy] of cands) {
          const ax = cxk(qx), ay = cyk(qy), b = { x: ax - w / 2, y: ay - h / 2, w, h };
          const cost = hitArea(b, placed) * 4 + hitArea(b, unitBoxes);
          if (cost < best - 0.5) { best = cost; bx = ax; by = ay; }
          if (!cost) break;
        }
        placed.push(pill(c, u.named, bx, by, size, u.g.routed ? '#c8c8c8' : SIDE[u.side].light, shade.get(gk(u.g)), u.g.routed ? 0.6 : 0.9));
      });
      // 궁극기 판 섬광: 판 전체가 0.3초 옅은 금빛으로 번쩍 (움직임 줄이기에서는 없음)
      const fa = clock - flashT;
      if (!calm && fa >= 0 && fa < 0.3) { c.fillStyle = rgba('#ffe9a0', 0.16 * (1 - fa / 0.3)); c.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h); }

      // 피해·치유 숫자 (12-07): 맞은 기호 머리 위에서 톡 튀어 올라 천천히 뜨다가 옅어진다. 이름표·기호 위에 얹는다
      // 보통 피해 흰색(아군이 받은 피해는 분홍), 치명은 크고 주황 금색 + 작은 「치명」, 치유 초록 「+n」, 빗나감·회피는 작은 회색 글자
      nums = nums.filter((n) => clock - n.t0 < NUM_DUR);
      const numBoxes = [];   // Q70: 이번 프레임 숫자 자리 — 아래 스킬 이름표가 비킨다
      if (nums.length) {
        const base = big > 1 ? 17 : 12;
        c.lineJoin = 'round'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
        // 숫자끼리 겹치면 (몰린 난전) 먼저 뜬 숫자는 제자리, 나중 숫자가 한두 줄 위(또는 아래)로 비킨다
        const boxes = numBoxes;
        // Q70: 부대·간부 이름표(placed)도 피한다 (절반 무게 — 숫자끼리 겹침이 먼저). 스킬 이름표(지난 그림 자리)는 숫자와 같은 무게로 피한다
        // — 지역 보스 판(D15)에서 판 위쪽 끝에 붙은 「철벽 방진」 위에 피해 숫자가 얹혔다 (검토)
        const hit = (b) => hitArea(b, boxes) + hitArea(b, tagBoxes) + hitArea(b, placed) * 0.5;
        nums.forEach((n) => {
          const age = clock - n.t0, u = n.u, on = u && u.alive && !u.fled;
          const kk = on ? kickOf(u) : null;
          const x0 = sx(on ? u.x : n.x) + (kk ? kk[0] : 0) + n.ox, r = u ? R(u) : 8;
          const rise = calm ? 4 : (age < 0.12 ? age / 0.12 : 1) * 9 + Math.max(0, age - 0.12) * 12;
          const size = Math.round(base * (n.crit ? 1.35 : n.miss ? 0.8 : 1) * (n.crit && !calm && age < 0.12 ? 1.35 - (age / 0.12) * 0.35 : 1));
          const str = n.miss ? n.text : n.heal ? `+${Math.round(n.val)}` : String(Math.round(n.val));
          c.font = `bold ${size}px ${FONT}`;
          const w = c.measureText(str).width + 4, h = size + (n.crit ? size * 0.55 : 0) + 2, topY = PITCH.y + h;
          const y0 = Math.max(topY, sy(on ? u.y : n.y) - r - 3 - rise);
          let y = y0, best = Infinity;
          // Q70: 판 위쪽 끝에서는 위 후보가 모두 같은 자리(topY)로 눌리므로 아래 두 칸까지 본다
          for (const dy of [0, -(size + 1), -2 * (size + 1), size + 1, 2 * (size + 1)]) {
            const yy = Math.max(topY, y0 + dy), area = hit({ x: x0 - w / 2, y: yy - h, w, h });
            if (area < best) { best = area; y = yy; if (!area) break; }
          }
          boxes.push({ x: x0 - w / 2, y: y - h, w, h });
          const col = n.miss ? '#c3c8cf' : n.heal ? HEAL : n.crit ? CRIT : n.ally ? HURT_ALLY : INK;
          c.globalAlpha = age < NUM_DUR * 0.6 ? 1 : clamp(1 - (age - NUM_DUR * 0.6) / (NUM_DUR * 0.4), 0, 1);
          label(c, str, x0, y, size, col, 'center');
          if (n.crit) label(c, '치명', x0, y - size * 0.95, Math.round(size * 0.55), CRIT, 'center');
        });
        c.globalAlpha = 1;
      }
      c.restore();   // 판 자르기 끝

      // 대장·부관 특기 이름표는 시전자 위에 떠올랐다 사라진다.
      tags = tags.filter((L) => clock - L.t0 < L.dur);
      const shown = tags.slice();
      if (st.armySize) shown.sort((a,b)=>Number(!!a.u.g.player)-Number(!!b.u.g.player));
      // 좁은 화면: 스킬 이름표는 셋까지 (큰 기술 먼저, 그다음 최근 것) — 토벌전처럼 아군이 몰리면 이름표 넷 다섯이 덩어리를 덮었다 (12-05 검토)
      // Q70: 넓은 화면(판 위 이름표)은 넷까지 (같은 순서). 셋 이상 떠 있으면 먼저 뜬 이름표는 빨리 옅어진다 (기본 시간의 80%) — 지역 보스 판 교전부에서 이름표·숫자·고리가 한자리에 쌓였다
      // 넓은 화면에는 판 아래 기술 이름 줄이 없다: 다섯째부터는 가장 먼저 뜬 이름표가 일찍 지는 것이다 (이미 떠 있던 것 — 새 기술 이름은 늘 보인다)
      const tagCap = st.armySize ? 3 : big > 1 ? 3 : 4;
      const keep = new Set(shown.slice(-tagCap));
      const crowd = [...keep].sort((p, q) => q.t0 - p.t0).slice(2);
      // 좁은 화면은 판 위가 아니라 판 아래 줄에 (12-06) — 아래 「기술 이름 줄」
      tagBoxes = [];
      if (!strip) shown.forEach((L) => {
        if (!keep.has(L)) return;
        const dur = crowd.length && crowd.includes(L) ? L.dur * 0.8 : L.dur;
        const age = clock - L.t0, a = age < dur * 0.7 ? 1 : 1 - (age - dur * 0.7) / (dur * 0.3);
        if (a <= 0) return;
        const u = L.u, alive = u.alive && !u.fled, x = sx(alive ? u.x : L.x), y0 = sy(alive ? u.y : L.y);
        const size = Math.round((L.major ? 16 : 14) * big);
        c.font = `bold ${size}px ${FONT}`;
        const display = st.armySize && !u.g.player && !u.named
          ? (u.side ? '적군' : '아군')+' · '+L.text
          : L.who ? L.who+' · '+L.text : L.text;
        const w = c.measureText(display).width + 10, h = size + 6;
        const cx = clamp(x, w / 2 + 4, CW - w / 2 - 4);
        // 자리 후보: 위로 몇 칸 → 아래로 몇 칸 → 양옆. 겹침이 없는 첫 자리, 없으면 가장 덜 겹치는 자리 (Q38: 위가 막히면 제자리로 돌아와 부대 이름을 가렸다)
        const top = HEAD_H + h / 2 + 2, bot = CH - h / 2 - 2, up = y0 - R(u) - 18 - Math.min(age, 0.4) * 14, down = y0 + R(u) + 12 + h / 2, side = w / 2 + R(u) + 10;
        const cands = [];
        for (let i = 0; i < 4; i++) cands.push([cx, up - i * (h + 2)]);
        for (let i = 0; i < 3; i++) cands.push([cx, down + i * (h + 2)]);
        cands.push([x + side, y0], [x - side, y0]);
        for (let i = 1; i <= 2; i++) cands.push([x + side, y0 - i * (h + 2)], [x - side, y0 - i * (h + 2)], [x + side, y0 + i * (h + 2)], [x - side, y0 + i * (h + 2)]);
        let px = cx, y = clamp(up, top, bot), best = Infinity;
        // 한 번 자리 잡은 이름표는 시전자를 따라가되 그 쪽(위·아래·옆) 자리를 지킨다 — 새 이름표가 생겼다고 한 프레임에 크게 튀지 않게 (Q38 재확인)
        if (L.off) {
          const bx = clamp(x + L.off[0], w / 2 + 4, CW - w / 2 - 4), by = clamp(y0 + L.off[1], top, bot), ob = { x: bx - w / 2, y: by - h / 2, w, h };
          // Q70: 피해 숫자가 이름표를 덮으면(넓이 10% 넘게) 자리를 다시 찾는다 — 숫자는 0.8초 떠 있다가 사라지므로 오래 붙잡힌 이름표가 숫자 밑에 깔리지 않게
          const numHit = hitArea(ob, numBoxes), area = overlapArea(ob) + hitArea(ob, unitBoxes) + numHit;
          if (area <= w * h * 0.25 && numHit <= w * h * 0.1) { best = area; px = bx; y = by; }
        }
        if (best === Infinity) {
          for (const [qx, qy] of cands) {
            const bx = clamp(qx, w / 2 + 4, CW - w / 2 - 4), by = clamp(qy, top, bot), bb = { x: bx - w / 2, y: by - h / 2, w, h };
            const area = overlapArea(bb) + hitArea(bb, unitBoxes) + hitArea(bb, numBoxes);   // 유닛 기호·상태 칸(unitBoxes 에 같이 있다)·피해 숫자(Q70)도 되도록 비킨다
            if (area < best) { best = area; px = bx; y = by; if (!area) break; }
          }
          L.off = [px - x, y - y0];
        }
        const col = L.major && L.side === 0 ? GOLD : L.major ? '#ffd0a0' : SIDE[L.side].light;
        const tb = pill(c, display, px, y, size, col, L.color, clamp(a, 0, 1));
        placed.push(tb); tagBoxes.push(tb);
      });
      c.globalAlpha = 1;

      // 머리띠: 양쪽 서 있는 수 + 전력 막대 (싸우는 유닛의 남은 체력 비, 가운데 흰 눈금이 반반)
      c.fillStyle = '#0d1216'; c.fillRect(0, 0, CW, HEAD_H);
      const hpS = [0, 0], n = [0, 0], all = [0, 0];
      st.units.forEach((u) => { if (u.summon) return; all[u.side]++; if (u.alive && !u.fled && !u.g.routed) { n[u.side]++; hpS[u.side] += u.hp; } });   // 소환 늑대는 머릿수·전력에서 뺀다 (명단·기록과 같게)
      // Q78: 숫자의 뜻을 아래 작은 줄에 적는다 (「싸우는 인원」 — 쓰러지거나 패주·후퇴한 인원은 빠진다). 「아군 0/7」이 전멸처럼 읽혔다 (D16 후퇴).
      // 편 전체가 끝났으면 숫자 옆에 그 까닭 (후퇴 / 패주 / 전멸). 가운데 막대는 「양쪽 남은 체력」 — 승리 예측으로 읽히지 않게 이름을 단다. 보이기만
      const hs = Math.round(15 * big), cs = big > 1 ? 15 : 12, rowA = big > 1 ? 19 : 20, rowB = 37;
      // MOR: 사기 규칙 전투(st.mor — spec.mr 또는 사기 규칙 굴림 재생)는 끝 코드(st.end — 기록의 rec.end)를 그대로 따른다:
      //  아군 후퇴(지휘자 있음) / 패주(없음) / 전멸 / 시간 끝, 적 후퇴(질서 있게 — how 'withdraw'·'left') / 패주 ('rout'·'fled') / 무너짐(겁 없는 적의 머릿수 규칙 'fall') / 전멸
      const S = st.mor || null;
      const sideState = (side) => {
        const us = st.units.filter((u) => u.side === side && !u.summon);
        if (us.length && us.every((u) => !u.alive)) return '전멸';
        if (S) {
          if (side === 0) return st.end === 'retreat' ? '후퇴' : st.end === 'rout' ? '패주' : st.over && st.end === 'time' && st.winner === 1 ? '시간 끝' : '';
          if (n[1] > 0 || !st.groups.some((g) => g.side === 1)) return '';
          // 적이 어떻게 끝났나 (Morale.foeHow — 보고서 까닭 줄과 같은 갈래): 편 사기 바닥 후퇴/패주, 외톨이 규칙으로 무리마다 물러남/달아남, 겁 없는 적 무너짐
          const how = Morale.foeHow ? Morale.foeHow(st) : S.how;
          return how === 'withdraw' || how === 'left' ? '후퇴' : how === 'rout' || how === 'fled' ? '패주' : '무너짐';
        }
        if (side === 0 && st.end === 'retreat') return '후퇴';
        if (n[side] === 0 && st.end !== 'time' && st.groups.some((g) => g.side === side)) return '패주';
        return '';
      };
      [0, 1].forEach((side) => {
        const right = side === 1, x0 = right ? CW - 12 : 12, align = right ? 'right' : 'left';
        const main = `${side === 0 ? '아군' : '적'} ${n[side]}/${all[side]}`;
        label(c, main, x0, rowA, hs, SIDE[side].light, align);
        const s = sideState(side);
        if (s) {
          c.font = `bold ${hs}px ${FONT}`;
          const w = c.measureText(main).width + 8;
          label(c, s, right ? x0 - w : x0 + w, rowA, hs, s === '후퇴' || s === '시간 끝' ? CRIT : '#ff8a8a', align);
        }
        label(c, '싸우는 인원', x0, rowB, cs, 'rgba(244,241,234,0.62)', align);
      });
      if (S) morBar(c, st, morMemo, clock, big, cs, rowB, !st.over && !st.end);
      else {
      const bx = 170, bw = 300, by = 6, bh = 11, tot = hpS[0] + hpS[1], ka = tot ? hpS[0] / tot : 0.5;
      c.fillStyle = DARK; c.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
      c.fillStyle = SIDE[0].main; c.fillRect(bx, by, Math.round(bw * ka), bh);
      c.fillStyle = SIDE[1].main; c.fillRect(bx + Math.round(bw * ka), by, bw - Math.round(bw * ka), bh);
      c.fillStyle = '#ffffff'; c.fillRect(bx + bw / 2 - 1, by - 3, 2, bh + 6);
      label(c, '양쪽 남은 체력', CW / 2, rowB, cs, 'rgba(244,241,234,0.62)', 'center');
      }

      // 기술 이름 줄 (좁은 화면, 12-06): 판 아래 한 줄에 오래된 것부터 왼쪽으로. 왼쪽 띠 색 = 시전자 부대 색 (판의 덩어리·현황판 색 칸과 같다).
      // 폭이 부족하면 가장 최근의 시전자와 기술을 남긴다. 이전 시전은 기록에서 확인한다.
      if (strip) {
        c.fillStyle = '#0d1216'; c.fillRect(0, CH, CW, strip);
        c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(PITCH.x, CH, PITCH.w, 1);
        label(c, '기술', 10, CH + strip / 2 + 5, 14, 'rgba(244,241,234,0.4)', 'left');
        const size = 18, x0 = 52, room = CW - x0 - 6, gap = 6;
        c.font = `bold ${size}px ${FONT}`;
        let list = shown.filter((L) => !keep || keep.has(L)).sort((p, q) => p.t0 - q.t0);
        const txt = L => (L.who || L.u.named) ? `${L.who || L.u.named} ${L.text}` : L.text;
        const width = ls => ls.reduce((s, L) => s + c.measureText(txt(L)).width + 10 + gap, -gap);
        while (list.length > 1 && width(list) > room) list = list.slice(1);
        let px = x0;
        list.forEach((L) => {
          const age = clock - L.t0, a = age < L.dur * 0.7 ? 1 : 1 - (age - L.dur * 0.7) / (L.dur * 0.3);
          const t1 = txt(L), w = c.measureText(t1).width + 10;
          const col = L.major && L.side === 0 ? GOLD : L.major ? '#ffd0a0' : SIDE[L.side].light;
          pill(c, t1, px + w / 2, CH + strip / 2, size, col, shade.get(gk(L.u.g)) || L.color, clamp(a, 0, 1));
          px += w + gap;
        });
        c.globalAlpha = 1;
      }

      if (endLabel) {
        c.fillStyle = 'rgba(8,10,14,0.6)'; c.fillRect(0, 160, CW, 64);
        c.textAlign = 'center';
        label(c, endLabel.text, CW / 2, 206, 40, endLabel.good ? GOLD : '#ff6a6a');
      }
      c.textAlign = 'left';
    }

    return { tick, draw };
  }

  // 범례 (기호 보기 아래, 접을 수 있음): 판에 그리는 것과 같은 함수로 작은 그림을 그린다. 네 줄 — 편·부대 색 / 유닛 / 전장 / 상태
  // opts.ally·opts.foe: 아군·적 부대 수 — 둘 이상이면 그 수만큼 부대 색 칸 (최종 결전 토벌전은 아군 넷)
  // 펼침 여부는 보는 사람마다 기억한다 (좁은 화면·넓은 화면 따로). 기억이 없으면 넓은 화면만 펼친다
  const LEGEND_KEY = 'pixel-guild-sym-legend';
  // opts.mr: 사기 규칙 전투 (st.mor) — 사기 막대·후퇴/패주/무너짐·☆ 를 적는다. opts.solo: 적이 모두 겁 없는 무리 (아군 사기만)
  const moraleIntro = '전투 사기는 전투 중 우리 편과 적이 얼마나 버티는지를 보여 줍니다. 의욕은 단원 한 사람의 상태입니다.';

  function legend(opts = {}) {
    const mr = !!opts.mr;
    const box = document.createElement('details');
    box.className = 'sym-legend';
    const narrow = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(max-width: 520px)').matches : false;
    const key = LEGEND_KEY + (narrow ? ':m' : '');
    // 아군 부대가 셋 이상(최종 결전 토벌전)이면 현황판이 길어 창이 넘치니 접어서 시작한다
    let open = !narrow && (opts.ally | 0) < 3;
    try { const v = localStorage.getItem(key); if (v === '1' || v === '0') open = v === '1'; } catch (e) { /* 기억 못 해도 기본값 */ }
    box.open = open;
    // 기억은 사람이 눌렀을 때만 (위에서 open 을 정할 때도 toggle 이 한 번 오므로 그것은 적지 않는다)
    let byHand = false;
    box.addEventListener('toggle', () => { if (!byHand) return; byHand = false; try { localStorage.setItem(key, box.open ? '1' : '0'); } catch (e) { /* 그대로 */ } });
    // Q78: 접힌 머리에도 가장 헷갈린 표시 셋의 뜻을 적는다 (별·겹고리·금테). 손가락 대상 40px 이상 (css .sym-legend > summary)
    const sum = document.createElement('summary');
    const sumB = document.createElement('b');
    sumB.textContent = '기호 설명';
    const hint = document.createElement('span');
    hint.className = 'sym-legend-hint';
    hint.textContent = opts.fronts ? '금별 전선 지휘관 · 흰별 부대 대장 · ! 지휘 공백' : '★ 부대 대장 · 은색 겹고리 부관 · 금테 용병대장·영웅·적 장수';
    sum.append(sumB, hint);
    sum.addEventListener('click', () => { byHand = true; });
    box.append(sum);
    if (mr) {
      const intro = document.createElement('div');
      intro.className = 'sym-legend-note sym-legend-diff';
      intro.textContent = moraleIntro;
      box.append(intro);
    }
    const dpr = clamp(Math.ceil((typeof window !== 'undefined' && window.devicePixelRatio) || 1), 1, 3);
    let row = null;
    const section = (title) => {
      const line = document.createElement('div');
      line.className = 'sym-legend-row';
      const b = document.createElement('b');
      b.textContent = title;
      row = document.createElement('div');
      row.className = 'sym-legend-items';
      line.append(b, row);
      box.append(line);
    };
    const item = (txt, paint, w = 20, tip = '') => {
      const cv = document.createElement('canvas');
      cv.width = w * dpr; cv.height = 20 * dpr;
      cv.style.width = `${w}px`;
      const c = cv.getContext('2d');
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.translate(w / 2 - 11, -1);   // 아래 그림은 22px 칸 가운데(11, 11) 기준
      paint(c);
      const s = document.createElement('span');
      s.append(cv, txt);
      if (tip) s.title = tip;
      row.append(s);
    };
    const body = (c, shape, role, fill, r = 7) => { bodyPath(c, shape, 11, 11, r); c.fillStyle = fill; c.fill(); c.lineWidth = 1.2; c.strokeStyle = DARK; c.stroke(); if (role) glyph(c, role, 11, 11, r, 0); };
    const swatches = (cols) => (c) => cols.forEach((col, i) => { c.beginPath(); c.arc(11 - (cols.length - 1) * 3 + i * 6, 11, 3.6, 0, Math.PI * 2); c.fillStyle = col; c.fill(); c.lineWidth = 1; c.strokeStyle = DARK; c.stroke(); });

    // 1) 편·부대 색 (덩어리·이름표 왼쪽 띠·현황판 색 칸이 같은 색)
    section('편');
    item('아군', (c) => body(c, 'circle', null, SIDE[0].main));
    item('적', (c) => body(c, 'circle', null, SIDE[1].main));
    const nAlly = Math.min(SIDE[0].shades.length, opts.ally | 0), nFoe = Math.min(SIDE[1].shades.length, opts.foe | 0);
    if (nAlly >= 2) item(`아군 부대 1–${nAlly}`, swatches(SIDE[0].shades.slice(0, nAlly)), 6 * nAlly + 6);
    if (nFoe >= 2) item(`적 부대 1–${nFoe}`, swatches(SIDE[1].shades.slice(0, nFoe)), 6 * nFoe + 6);
    item('세력 색 테두리', (c) => { bodyPath(c, 'circle', 11, 11, 7.5); c.fillStyle = '#141a21'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#7a3b86'; c.stroke(); c.lineWidth = 2.5; c.strokeStyle = '#d9d0b0'; c.beginPath(); c.moveTo(8, 14); c.lineTo(14, 8); c.stroke(); });

    // 2) 유닛: 모양·표시·역할 (역할 기호는 상징물 그림이 없을 때)
    section('유닛');
    item('사람', (c) => body(c, 'circle', null, '#8a96a3'));
    item('괴물', (c) => body(c, 'diamond', null, '#8a96a3', 6.5));
    item('금 육각형 = 보스', (c) => { body(c, 'hex', null, '#8a96a3', 6.5); bodyPath(c, 'hex', 11, 11, 9.5); c.lineWidth = 1.2; c.strokeStyle = GOLD; c.stroke(); });
    // Q78: 별은 u.captain — 무리마다 첫 유닛 (아군 용병단의 용병대장, 지원·적 무리의 우두머리). 뜻을 말로
    item(opts.fronts?'금별 = 전선 지휘관':'★ = 부대 대장', (c) => { body(c, 'circle', 'melee', SIDE[0].shades[0]); star(c, 17, 5, 4, GOLD); }, 20, mr
      ? '별: 그 부대의 대장 (아군 용병단은 용병대장, 지원 부대·적 무리는 우두머리). 적 우두머리가 쓰러지면 적 사기가 크게 떨어집니다. 용병대장이 쓰러지면 아군 사기가 조금 더 떨어지지만, 부관이 서 있으면 부관이 지휘를 이어 대장 충격이 없고 대장이 쓰러진 몫도 절반만 떨어집니다 (지원 부대 우두머리는 보통 한 명 몫)'
      : '별: 그 부대의 대장 (아군 용병단은 용병대장, 지원 부대·적 무리는 우두머리). 대장이 쓰러지면 그 부대가 쉽게 패주합니다');
    // MOR: ☆ = 대장이 쓰러진 뒤 지휘를 이은 사람 (부관·지휘를 잇는 기술). 서 있으면 그 편은 질서 있게 후퇴한다
    const rl = Stats.MOR.RALLY && Stats.MOR.RALLY[0] > 0 ? Stats.MOR.RALLY : null;   // 12-10: 아군 본대의 지휘를 이으면 잠깐 사기 바닥
    if (mr) item('☆ = 지휘를 이음', (c) => { body(c, 'circle', 'melee', SIDE[0].shades[0]); star(c, 17, 5, 4, GOLD, true); }, 20, `대장이 쓰러진 뒤 지휘를 이은 부관 (또는 지휘를 잇는 기술을 가진 단원). ${rl ? `아군 본대를 이으면 (이은 사람이 서 있는 동안) ${rl[1]}초까지 아군 사기가 ${rl[0]} 밑으로 더 떨어지지 않고(${rl[2] ? `더 낮았으면 ${rl[0]}까지 올림` : `이미 ${rl[0]}보다 낮으면 올리지 않고 그 값을 지킴 · 0이면 0.5초 버티기도 그대로`}), ` : ''}서 있으면 사기가 바닥나도 질서 있게 후퇴합니다`);
    // Q70: 금 테두리는 u.unique — 용병대장·고유 직업 영웅(muster: isCaptain || hcls)과 적의 이름 있는 장수·용사. 「고유」만으로는 대상이 안 읽혀 대상을 적는다
    item('금테 = 용병대장·영웅·적 장수', (c) => { bodyPath(c, 'circle', 11, 11, 7); c.fillStyle = SIDE[0].shades[0]; c.fill(); c.lineWidth = 2.5; c.strokeStyle = GOLD; c.stroke(); glyph(c, 'melee', 11, 11, 7, 0); });
    const aideRings = (c, dash) => { c.lineWidth = 1.2; c.strokeStyle = AIDE_SILVER; if (dash) c.setLineDash([2.5, 2.5]); [7.8, 9.8].forEach((rr) => { c.beginPath(); c.arc(11, 11, rr, 0, Math.PI * 2); c.stroke(); }); c.setLineDash([]); };
    if (opts.elites) item('세력 정예 · 은색 상급 / 금색 최상급', c=>{eliteBadge(c,6,11,false); eliteBadge(c,16,11,true);});
    item('은색 겹고리 = 부관', (c) => { body(c, 'circle', 'melee', SIDE[0].shades[0], 5.5); aideRings(c, false); }, 20, '우리 용병단의 부관 (부관 기술을 가진 단원)');
    item('점선 겹고리 = 대리 부관', (c) => { body(c, 'circle', 'melee', SIDE[0].shades[0], 5.5); aideRings(c, true); }, 20, '부관 자리를 임시로 맡은 단원');
    // Q70: 상징물 아래 금 점 — 직업 단계(UNIT_TIERS 기본·상급·최상급): 상급 직업 1개, 최상급 직업 2개 (emblemOf 의 tier)
    item('상급·최상급 직업(점 1·2)', (c) => { bodyPath(c, 'circle', 11, 9, 6.5); c.fillStyle = '#141a21'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#4f9cf0'; c.stroke(); [8.5, 13.5].forEach((px) => { c.fillStyle = GOLD; c.strokeStyle = DARK; c.lineWidth = 1; c.beginPath(); c.arc(px, 16.5, 1.9, 0, Math.PI * 2); c.fill(); c.stroke(); }); });
    item('체력', (c) => { c.lineWidth = 2.5; c.strokeStyle = 'rgba(0,0,0,0.6)'; c.beginPath(); c.arc(11, 11, 8, 0, 7); c.stroke(); c.strokeStyle = '#5fd068'; c.beginPath(); c.arc(11, 11, 8, -Math.PI / 2, Math.PI * 0.9); c.stroke(); });
    // 역할 기호 (상징물 그림이 없을 때 몸 안에 그린다)
    [['근접', 'melee'], ['원거리', 'ranged'], ['마법', 'magic'], ['치유', 'heal']].forEach(([txt, role]) => item(txt, (c) => body(c, 'circle', role, SIDE[0].shades[0])));

    // 3) 전장: 움직임·스킬 (주인이 강조한 것: 진형·스킬·이동 방향)
    section('전장');
    item('이동', (c) => arrow(c, 3, 15, 19, 7, 2.5, SIDE[0].light, 7));
    item('전선', (c) => { c.strokeStyle = SIDE[0].main; c.lineWidth = 2.5; c.setLineDash([5, 3]); c.beginPath(); c.moveTo(11, 2); c.lineTo(11, 20); c.stroke(); c.setLineDash([]); });
    item('스킬', (c) => { body(c, 'circle', 'magic', SIDE[0].shades[0], 5.5); c.strokeStyle = GOLD; c.lineWidth = 2; c.beginPath(); c.arc(11, 11, 9.5, 0, Math.PI * 2); c.stroke(); });
    item('궁극기', (c) => { body(c, 'circle', 'melee', SIDE[0].shades[0], 5); c.strokeStyle = GOLD; c.lineWidth = 1.5; [7.5, 10].forEach((rr) => { c.beginPath(); c.arc(11, 11, rr, 0, Math.PI * 2); c.stroke(); }); });
    item('범위', (c) => { c.beginPath(); c.ellipse(11, 11, 10, 7, 0, 0, Math.PI * 2); c.fillStyle = rgba('#ff9a3c', 0.25); c.fill(); c.strokeStyle = '#ff9a3c'; c.lineWidth = 2; c.stroke(); });
    item('투사체', (c) => {
      c.lineCap = 'round';
      for (let i = 0; i < 4; i++) { c.strokeStyle = rgba('#8fd8ff', 0.2 + i * 0.2); c.lineWidth = 2.5; c.beginPath(); c.moveTo(2 + i * 3.5, 15 - i * 1.5); c.lineTo(5.5 + i * 3.5, 13.5 - i * 1.5); c.stroke(); }
      c.fillStyle = '#8fd8ff'; c.beginPath(); c.arc(17, 9, 3.5, 0, Math.PI * 2); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(17, 9, 1.6, 0, Math.PI * 2); c.fill();
    });
    item('보호막', (c) => { body(c, 'circle', 'melee', SIDE[0].shades[0], 5.5); c.strokeStyle = 'rgba(159,208,255,0.95)'; c.lineWidth = 1.4; c.beginPath(); c.arc(11, 11, 8.5, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); });
    item('도발 고리', (c) => { body(c, 'circle', 'melee', SIDE[0].shades[0], 5.5); c.strokeStyle = TAUNT; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, rr = i % 2 ? 7.5 : 9.8; c[i ? 'lineTo' : 'moveTo'](11 + Math.cos(a) * rr, 11 + Math.sin(a) * rr); } c.closePath(); c.stroke(); });
    item('대신 맞기', (c) => { c.strokeStyle = GUARD; c.lineWidth = 2; c.setLineDash([3, 2]); c.beginPath(); c.moveTo(3, 15); c.lineTo(19, 7); c.stroke(); c.setLineDash([]); });
    item('은신', (c) => { c.globalAlpha = 0.38; body(c, 'circle', 'melee', SIDE[0].shades[0]); c.globalAlpha = 1; });
    item('패주', (c) => { c.globalAlpha = 0.55; bodyPath(c, 'circle', 11, 11, 7); c.fillStyle = SIDE[1].shades[0]; c.fill(); c.globalAlpha = 1; c.setLineDash([2.5, 2.5]); c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; c.stroke(); c.setLineDash([]); });
    if (mr) item('후퇴', (c) => { c.globalAlpha = 0.7; bodyPath(c, 'circle', 11, 11, 7); c.fillStyle = SIDE[0].shades[0]; c.fill(); c.globalAlpha = 1; c.setLineDash([2.5, 2.5]); c.strokeStyle = WITHDRAW; c.lineWidth = 1.5; c.stroke(); c.setLineDash([]); });
    item('쓰러짐', (c) => { cross(c, 11, 11, 5, SIDE[0].light, 2.5); });

    // 4) 상태 칸 (유닛 머리 위): 테두리 하늘 = 이로움, 주황 = 해로움. ▲▼ = 오름·내림
    section('상태');
    // 오르내림이 있는 것은 한 칸에 둘 (▲ 이로움 / ▼ 해로움)
    [['stun'], ['silence'], ['taunt'], ['mark'], ['dot'], ['antiheal'], ['blind'], ['imm'], ['atkUp', 'atkDown', '공격 ±'], ['defUp', 'defDown', '방어 ±'], ['spdUp', 'slow', '빠르기 ±']]
      .forEach(([a, b, txt]) => {
        if (!b) item(STATUS_BY[a].name.replace(/\s*\(.*\)$/, ''), (c) => chip(c, a, 11, 11, 14), 20, STATUS_BY[a].name);
        else item(txt, (c) => { chip(c, a, -1, 11, 14); chip(c, b, 23, 11, 14); }, 48, `${STATUS_BY[a].name} / ${STATUS_BY[b].name}`);
      });
    const note = document.createElement('span');
    note.className = 'sym-legend-note';
    note.textContent = '하늘색 테두리 = 이로움 · 주황 테두리 = 해로움';
    row.append(note);
    // Q70: 패주와 후퇴는 다르다 (battle.js step: 무리마다 사기 판정 → g.routed / 아군 절반이 쓰러지고 전력이 크게 밀리면 st.end 'retreat' — 아군 무리 모두 물러나 전투가 끝난다)
    const diff = document.createElement('div');
    diff.className = 'sym-legend-note sym-legend-diff';
    // MOR: 사기 규칙 전투 — 물러나는 것은 편 사기가 정한다 (체력이 아니다). 후퇴·패주는 지휘자가 남았는지로, 무너짐은 겁 없는 무리
    //  12-10 ACT(대리 지휘): 우리 편은 용병단 단원(신병 빼고) 누구든 남으면 대신 지휘 — 손잡이가 꺼져 있으면 옛 글
    diff.textContent = mr ? (Stats.MOR.ACT
      ? '후퇴 = 사기가 바닥났지만 지휘할 사람이 남아 대형을 지키며 물러남 (아군은 용병단 단원 누구든 대신 지휘, 적은 겁 있는 우두머리·부관 — 보스는 지휘하지 않음) · 패주 = 지휘할 사람 없이 흩어져 달아남 (아군은 지원 부대만 남았을 때 — 빈자리를 채운 수습은 단원이 모두 쓰러지면 질서 있게 물러남) · 무너짐 = 겁 없는 무리(보스·언데드·슬라임)가 머릿수를 잃음'
      : '후퇴 = 사기가 바닥났지만 지휘자(대장·부관)가 남아 대형을 지키며 물러남 · 패주 = 지휘자 없이 흩어져 달아남 · 무너짐 = 겁 없는 무리(보스·언데드·슬라임)가 머릿수를 잃음')
      : '전투 사기 막대 없는 옛 규칙 — 패주 = 한 부대가 병력 대부분을 잃거나 대장을 잃고 크게 꺾여 흩어져 달아남 (나머지는 계속 싸움) · 후퇴 = 직속·외부 용병단 단원 절반이 쓰러지고 아군 남은 체력이 적의 절반에 못 미쳐 아군 전체가 물러나 전투가 끝남';
    box.append(diff);
    if (mr) {
      const mor = document.createElement('div');
      mor.className = 'sym-legend-note sym-legend-diff';
      mor.textContent = `사기 막대 = 두 편의 전투 사기 (0~100, 체력과 따로). 양 끝 칸의 숫자가 그 편 사기 · 20 이하 「흔들림」(주황 숫자, 막대 아래에 글자로도) · 0이 되어 0.5초를 버티지 못하면 그 편이 물러남 (막대 아래에 「바닥…」 「후퇴」 「패주」) · 처치가 많은 유닛일수록 사기를 크게 흔든다 (다섯 번째 처치 ×1.6, 여섯 번째부터 ×1.75) · 가운데 눈금은 두 사기의 반반일 뿐 승패 예측이 아님${opts.solo ? ' · 이번 적은 모두 겁 없는 무리라 아군 사기만 보임 (주황 눈금 = 20)' : ''}`;
      box.append(mor);
    }
    // Q78: 판 위 머리띠 — 숫자는 지금 싸우는 인원 (0이어도 전멸이 아닐 수 있다), 막대는 양쪽 남은 체력 (승패 예측 아님)
    const head = document.createElement('div');
    head.className = 'sym-legend-note sym-legend-diff';
    head.textContent = mr ? `머리띠 「아군 n/m」 = 지금 싸우는 인원 (쓰러지거나 물러난 인원은 빠짐 — 옆에 후퇴·패주·전멸·시간 끝·무너짐) · 가운데 막대 = ${opts.solo ? '아군 사기' : '양쪽 사기'} · 처음 한 번 뜨는 「직속 n + 수습 n + 외부 n + 지원 n」 = 우리 길드 단원 · 빈자리를 채운 수습 · 외부 용병단 인원 · 지원 부대원`
      : '머리띠 「아군 n/m」 = 지금 싸우는 인원 (쓰러지거나 패주·후퇴한 인원은 빠짐 — 옆에 후퇴·패주·전멸) · 가운데 막대 = 양쪽 남은 체력 (승패 예측 아님) · 처음 한 번 뜨는 「직속 n + 수습 n + 외부 n + 지원 n」 = 우리 길드 단원 · 빈자리를 채운 수습 · 외부 용병단 인원 · 지원 부대원';
    box.append(head);
    return box;
  }

  // 무리마다 기호 보기 색 (편 안에서 나온 순서대로 SIDE[편].shades). 판 위 무리 띠·이름표, 범례 「아군 부대 1–4」, 현황판 색 칸이 같이 쓴다
  function groupShades(groups) {
    const shade = new Map();
    [0, 1].forEach((side) => groups.filter((g) => g.side === side).forEach((g, i) => shade.set(g, SIDE[side].shades[i % SIDE[side].shades.length])));
    return shade;
  }

  const KEYS = { STATUS: STATUS.map((x) => x.key), EMBLEMS, ENEMY_EMBLEMS, ENEMY_EMBLEMS_ERDEN, UNIQUE_EMBLEMS, CRESTS, KING_EMBLEM_CALS, KING_EMBLEM_BASE };
  return { create, legend, load, save, KEY, crest, KEYS, groupShades, moraleIntro };
})();
