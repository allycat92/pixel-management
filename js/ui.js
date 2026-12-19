// 화면 공통: DOM 도우미, 단원 상세·장비·전직 창, 대화/선택지, 보고서, 메뉴
// 각 탭 화면은 ui-tabs.js 에서 UI.tabs 에 등록한다.
'use strict';

const FACTION_MARK = { crown: 3, north: 1, cities: 0, church: 1, elves: 2, clans: 3, beasts: 2, demons: 1, locals: 0,
  // 세계 2: 작은 세력과 새 재앙 (깃발 무늬 0 사각 · 1 마름모 · 2 늑대 · 3 검 중에서, 문장 그림이 오기 전 자리 채움)
  jarls: 2, marsh: 1, corsairs: 3, khan: 0, dead: 1, blight: 2, deep: 0,
  // M4: 반군(추종 세력)과 재해
  cult_ember: 3, cult_blackoath: 1, scourge_sand: 0, scourge_giant: 2, scourge_star: 1 };

const UI = (() => {
  let tab = 'map';
  let modalOpen = false;
  let newMode = 'battle'; // 새 게임의 판정 방식 (js/main.js 가 주소 ?resolve= 를 읽어 init 으로 넘긴다)
  const tabs = {};
  const $ = (sel) => document.querySelector(sel);

  // Q77: el() 로 onclick 을 붙인 요소 (단원 줄처럼 「누르면 무언가 여는」 div 도 조작 요소로 본다 — 아래 TapTip)
  const clickables = new WeakSet();
  // 예전 저장의 일지와 보고서도 같은 연 단위로 표시한다. 저장 시각·정렬 키는 그대로 둔다.
  function yearText(v) {
    if (!Game.yearTurns || typeof v !== 'string') return v;
    return v.replace(/유예 주간/g, '유예 기간').replace(/주급/g, '연봉').replace(/주간/g, '연간').replace(/(이번|다음|지난|그) 주(?= |에|의|$)/g, '$1 해')
      .replace(/(\d+)일차/g, '$1년차').replace(/(\d+)일(?! 때| 경우|지라도|반|치고)/g, '$1년')
      .replace(/(\d+)주(?!급)/g, '$1년').replace(/매주/g, '매년').replace(/다음 날/g, '다음 해')
      .replace(/내일/g, '내년').replace(/오늘/g, '올해').replace(/하루/g, '한 해');
  }

  function el(tag, attrs = {}, ...children) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = yearText(v);
      else if (k.startsWith('on')) { e.addEventListener(k.slice(2), v); if (k === 'onclick') clickables.add(e); }
      else if (v !== false && v != null) e.setAttribute(k, k === 'title' || k === 'aria-label' ? yearText(v) : v);
    }
    children.flat().forEach((c) => { if (c != null && c !== false) e.append(c instanceof Node ? c : document.createTextNode(yearText(c))); });
    return e;
  }

  // ───────── 128px 아틀라스 아이콘 도우미 (A5/A6 UI 리뉴얼, 그림 미로드·404 시 기존 코드 도트·기호로 자동 대체) ─────────
  const UI_ICON_KEYS = (typeof Art !== 'undefined' && Art.UI_ICON_KEYS) || [];   // ui/ui_icons 칸 순서 (js/art.js)
  const ITEM_ICON_KEYS = ['sword', 'bow', 'staff', 'dagger', 'mace', 'plate', 'leather', 'robe', 'ring', 'amulet', 'herb', 'slot_weapon', 'slot_armor', 'slot_trinket'];
  const FACILITY_ICON_KEYS = ['dorm', 'barracks', 'training', 'infirmary', 'tavern', 'board', 'forge'];
  const TRAIT_ICON_KEYS = ['brave', 'sturdy', 'lucky', 'genius', 'greedy', 'diligent', 'coward', 'lazy'];
  const SYM_KEYS = (typeof BattleSym !== 'undefined' && BattleSym.KEYS) || {};
  const CREST_KEYS = SYM_KEYS.CRESTS || ['crown', 'north', 'cities', 'church', 'elves', 'clans', 'jarls', 'marsh', 'corsairs', 'khan', 'locals', 'beasts', 'demons', 'dead',
    'blight', 'deep', 'scourge_sand', 'scourge_giant', 'scourge_star', 'cult_ember', 'cult_blackoath', 'cult_bonewake', 'cult_witherleaf', 'cult_choir', 'light'];
  const ENEMY_KEYS_1 = SYM_KEYS.ENEMY_EMBLEMS || ['고블린', '산적', '사막 도적', '해골 병사', '리자드맨', '고블린 왕', '데스 나이트', '들늑대', '지옥견', '거대 거미', '전갈 거인',
    '거미 여왕', '모래 폭군', '숲 트롤', '오크', '서리 트롤', '설인', '서리 거인 왕', '늪 슬라임', '망령', '리치의 망령', '늪의 마녀', '와이번', '하피', '가고일',
    '고룡 이그니스', '미믹', '마족 전사', '마왕 베르녹스'];
  const ENEMY_KEYS_2 = SYM_KEYS.ENEMY_EMBLEMS_ERDEN || ['임프', '마계 기사', '서리 망령', '구울', '얼음 리치', '뒤틀린 나무정령', '포자 괴물', '독 덩굴', '거미 여왕의 새끼', '익사자',
    '바다뱀', '심해 어인', '크라켄 촉수', '세이렌', '모래 벌레', '서리 거인', '별똥 정령', '망자왕 할바르', '썩은 뿌리 모르그라스', '가라앉은 왕 탈라쿤',
    '천 개의 침 여왕 사하르', '거인왕 고르무드', '이름 없는 별의 그림자'];
  const CLASS_KEYS = SYM_KEYS.EMBLEMS || ['warrior', 'archer', 'mage', 'cleric', 'rogue', 'paladin', 'guardian', 'crusader', 'swordmaster', 'swordsaint', 'berserker',
    'ranger', 'pathfinder', 'beastcaller', 'sniper', 'skyarcher', 'arbalest', 'elementalist', 'archmage', 'stormmage', 'warder', 'sealmaster',
    'chronomancer', 'highpriest', 'saint', 'oracle', 'battlepriest', 'inquisitor', 'templar', 'assassin', 'nightblade', 'poisoner', 'thief',
    'phantom', 'smuggler'];

  // 아틀라스별 로드 상태 확인 (?v= 해시 주소 사용 + PNG 404/실패 시 null 반환 → 코드 도트/기호 폴백)
  const atlasProbes = {};
  let atlasRedrawTimer = null;
  function scheduleAtlasRedraw() {
    if (atlasRedrawTimer) return;
    atlasRedrawTimer = setTimeout(() => {
      atlasRedrawTimer = null;
      if (typeof Game !== 'undefined' && Game.state && !modalOpen) render();
    }, 30);
  }
  function atlasUrlReady(artId) {
    if (typeof Art === 'undefined' || !Art.has(artId)) return null;
    const ready = Art.image && Art.image(artId);
    if (ready && ready.naturalWidth > 0) return ready.src;
    const probe = atlasProbes[artId];
    if (probe) {
      if (probe.state === 'ok') return probe.url;
      return null;
    }
    const sample = Art.img && Art.img(artId);
    const url = (sample && sample.getAttribute('src')) || (Art.meta(artId) && Art.meta(artId).file);
    if (!url) return null;
    const entry = { state: 'loading', url };
    atlasProbes[artId] = entry;
    const im = new Image();
    im.addEventListener('load', () => {
      if (im.naturalWidth > 0) {
        entry.state = 'ok';
        entry.url = im.src;
        entry.image = im;
        scheduleAtlasRedraw();
        (entry.waiters || []).forEach((fn) => fn());
      } else {
        entry.state = 'fail';
      }
      entry.waiters = null;
    }, { once: true });
    im.addEventListener('error', () => { entry.state = 'fail'; entry.waiters = null; }, { once: true });
    im.src = url;
    return null;
  }
  // 아틀라스가 아직 불러지는 중이면 다 불러진 뒤 fn 을 한 번 부른다 (실패하면 안 부름). 창(modal)이 열려 있으면 render 가 다시 그리지 않으므로
  // 창 안의 그림은 이것으로 제자리에서 바꾼다 (보스 알림·전설의 길드 — 저장된 보고서가 새로고침 직후 뜰 때)
  function whenAtlasReady(artId, fn) {
    const probe = atlasProbes[artId];
    if (probe && probe.state === 'loading') (probe.waiters || (probe.waiters = [])).push(fn);
  }

  // HUD·단추는 원본 128px 칸을 한 번에 13~16px 로 줄이지 않는다. 아틀라스마다
  // 64·32px 판을 메모리에 한 번 만들고, 실제 표시 픽셀 이상인 가장 작은 판을 쓴다.
  const SMALL_ATLASES = new Set(['ui/ui_icons', 'ui/item_icons', 'ui/facility_icons', 'ui/trait_icons']);
  const smallAtlases = new WeakMap();
  function smallAtlasUrl(artId, cols, rows, px) {
    const target = Math.ceil(px * (window.devicePixelRatio || 1));
    if (!SMALL_ATLASES.has(artId) || target > 64) return null;
    const im = (Art.image && Art.image(artId)) || (atlasProbes[artId] && atlasProbes[artId].image);
    if (!im || im.naturalWidth !== cols * 128 || im.naturalHeight !== rows * 128) return null;
    let cache = smallAtlases.get(im);
    if (!cache) { cache = {}; smallAtlases.set(im, cache); }
    const need = target <= 32 ? 32 : 64;
    try {
      for (const size of (need === 32 ? [64, 32] : [64])) {
        if (cache[size]) continue;
        const source = size === 64 ? im : cache[64].canvas;
        const cv = document.createElement('canvas'); cv.width = cols * size; cv.height = rows * size;
        const c = cv.getContext('2d', { willReadFrequently: true });   // D33: toDataURL 로 읽는다 (GPU 캔버스면 읽을 때 GPU 일을 다 기다린다)
        if (!c) return null;
        c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
        const srcSize = size * 2;
        for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
          c.drawImage(source, x * srcSize, y * srcSize, srcSize, srcSize, x * size, y * size, size, size);
        }
        cache[size] = { canvas: cv, url: cv.toDataURL() };
      }
    } catch (_) { return null; } // 외부 이미지나 캔버스 제한이 있으면 원본 아틀라스를 그대로 쓴다
    warmSmallAtlases();
    return cache[need].url;
  }
  // Q118: 단원 상세를 처음 열 때 특성 아이콘의 64·32px 판을 그 자리에서 만들었다 (toDataURL). 축소 판을 처음 쓴 뒤 한가한 틈에
  //  나머지 축소 아틀라스도 받아(Art.image — 다시 그리기는 일으키지 않는다) 두 판을 미리 만들어 둔다. 만드는 그림은 같다
  const SMALL_GRID = { 'ui/ui_icons': [7, 2], 'ui/item_icons': [7, 2], 'ui/facility_icons': [7, 1], 'ui/trait_icons': [7, 2] };
  let smallWarm = 0;
  function warmSmallAtlases() {
    if (smallWarm || typeof Art === 'undefined' || !Art.image) return;
    smallWarm = 1;
    const later = (fn, ms) => (window.requestIdleCallback ? setTimeout(() => window.requestIdleCallback(fn, { timeout: 2000 }), ms) : setTimeout(fn, ms));
    let left = Object.keys(SMALL_GRID).filter((id) => Art.has(id)), tries = 0;
    const step = () => {
      const id = left.find((k) => Art.image(k));
      if (id) {
        const g = (Art.grid && Art.grid(id)) || { cols: SMALL_GRID[id][0], rows: SMALL_GRID[id][1] };
        smallAtlasUrl(id, g.cols, g.rows, 1);   // 1px → 64·32 두 판 (이미 있으면 그대로)
        left = left.filter((k) => k !== id);
      } else tries++;
      if (left.length && tries < 20) later(step, id ? 0 : 500);
    };
    later(step, 300);
  }

  // cols·rows 는 manifest 에 크기가 없을 때의 기본값. 있으면 그림 크기(128px 칸)에서 읽는다 (Art.grid)
  // Q118: 축소 아틀라스 주소는 수십 KB 의 data: 글이라 아이콘마다 style 에 넣으면 그때마다 CSS 로 다시 읽는다 (D300 상점 2,000개 → 클릭 하나에 수백 ms).
  //  같은 아틀라스·칸·크기·class 의 첫 아이콘을 본으로 두고 cloneNode 로 복사한다 — 만든 요소(class·aria-hidden·style 글)는 예전과 똑같다
  const atlasIconTpl = new Map();
  function atlasIcon(artId, idx, cols, rows, px, cls = '') {
    if (idx < 0) return null;
    const g = typeof Art !== 'undefined' && Art.grid ? Art.grid(artId) : null;
    if (g) { cols = g.cols; rows = g.rows; }
    if (idx >= cols * rows) return null;
    const url = atlasUrlReady(artId);
    if (!url) return null;
    const bg = smallAtlasUrl(artId, cols, rows, px) || url;
    const key = `${artId}|${idx}|${cols}|${rows}|${px}|${cls}`;
    const tpl = atlasIconTpl.get(key);
    if (tpl && tpl.bg === bg) return tpl.node.cloneNode(false);
    const c = idx % cols, r = Math.floor(idx / cols);
    const xPct = cols > 1 ? (c / (cols - 1)) * 100 : 0;
    const yPct = rows > 1 ? (r / (rows - 1)) * 100 : 0;
    const s = document.createElement('span');
    s.className = `atlas-ic ${cls}`.trim();
    s.setAttribute('aria-hidden', 'true');
    s.style.width = `${px}px`;
    s.style.height = `${px}px`;
    s.style.backgroundImage = `url("${bg}")`;
    s.style.backgroundSize = `${cols * 100}% ${rows * 100}%`;
    s.style.backgroundPosition = `${xPct}% ${yPct}%`;
    atlasIconTpl.set(key, { bg, node: s.cloneNode(false) });
    return s;
  }

  const LEADING_EMOJI_MAP = {
    '⚔': 'war', '☠': 'skull', '⚑': 'branch', '🏛': 'landmark',
    '📜': 'scroll', '🪶': 'feather', '🕊': 'feather', '⚠': 'warn', '🔒': 'lock', '★': 'star',
    // Galmuri 에 없는 일지 머리 기호 (C37): ☾ 봉인의 속삭임 소식 → 경고, ☀ 재해 토벌·봉인·구원 → 별, ✦ 엔딩 → 왕관
    '☾': 'warn', '☀': 'star', '✦': 'crown',
  };
  function renderRichText(text, px = 14) {
    // 저장된 소식도 같은 아이콘으로 읽힌다 (로그 원문·시뮬 상태는 그대로)
    const str = yearText(String(text || ''));
    const m = str.match(/^(\s*)(⚔|☠|⚑|🏛|📜|🪶|🕊|⚠|🔒|★|☾|☀|✦)\s*(.*)$/);
    if (!m) return [document.createTextNode(str)];
    const ic = uiIcon(LEADING_EMOJI_MAP[m[2]], px, '', m[2]);
    return [m[1] ? document.createTextNode(m[1]) : null, ic, document.createTextNode(ic ? ` ${m[3]}` : `${m[2]} ${m[3]}`)].filter(Boolean);
  }

  const uiIcon = (name, px = 16, cls = '', fallbackText = '') => {
    const idx = UI_ICON_KEYS.indexOf(name);
    const a = atlasIcon('ui/ui_icons', idx, 7, 2, px, `ui-ic ${cls}`);
    if (a) return a;
    if (fallbackText) return el('span', { class: `ic-fallback ${cls}`, 'aria-hidden': 'true', text: fallbackText });
    return null;
  };
  const icon = (name, scale = 2) => {
    const px = scale >= 3 ? 28 : scale === 1 ? 14 : 18;
    const mapped = name === 'cross' ? 'injured' : name;
    const a = uiIcon(mapped, px, 'icon');
    return a || Sprites.clone(Sprites.icon(name, scale), 'icon');
  };
  const itemIcon = (base, tier, scale = 2) => {
    const px = scale >= 3 ? 32 : 20;
    const idx = ITEM_ICON_KEYS.indexOf(base);
    const a = atlasIcon('ui/item_icons', idx, 7, 2, px, `icon item-ic tier-ic-${tier || 0}`);
    return a || Sprites.clone(Sprites.itemIcon(base, tier, scale), 'icon');
  };
  const emptySlotIcon = (slot, px = 18) => {
    const idx = ITEM_ICON_KEYS.indexOf(`slot_${slot}`);
    return atlasIcon('ui/item_icons', idx, 7, 2, px, 'slot-ic-empty') || el('span', { class: 'slot-empty', text: SLOT_NAMES[slot][0] });
  };
  const facilityIcon = (key, px = 38) => {
    const idx = FACILITY_ICON_KEYS.indexOf(key);
    return atlasIcon('ui/facility_icons', idx, 7, 1, px, 'facility-ic') || icon('house', 3);
  };
  const traitIcon = (key, px = 15) => {
    const idx = TRAIT_ICON_KEYS.indexOf(key);
    return atlasIcon('ui/trait_icons', idx, 7, 2, px, 'trait-ic');
  };
  const factionCrest = (f, px = 18, cls = 'crest-ic') => {
    const idx = CREST_KEYS.indexOf(f);
    return atlasIcon('ui/faction_crests', idx, 7, 4, px, cls);
  };
  const enemyAtlas = (name) => {
    const raid=ENEMIES[name]?.raidEmblem;
    if (raid) return {id:raid.id,idx:raid.i,cols:raid.cols||5,rows:2};
    let idx = ENEMY_KEYS_1.indexOf(name);
    if (idx >= 0) return { id: 'ui/enemy_emblems', idx, rows: 5 };
    idx = ENEMY_KEYS_2.indexOf(name);
    if (idx >= 0) return { id: 'ui/enemy_emblems_erden', idx, rows: 4 };
    return null;
  };
  const enemyEmblem = (name, px = 42, cls = 'enemy-ic') => {
    const a = enemyAtlas(name);
    return a ? atlasIcon(a.id, a.idx, a.cols || 7, a.rows, px, cls) : null;
  };
  // 괴물 큰 그림 (지역 보스 알림·전설의 길드 줄): 전신 도트 시트의 대기 칸(sheet/monster/<이름>, 계획 2026-12-05 §3.3 — 그림이 오면 이것부터)
  // → 상징물(enemyEmblem) → 코드 괴물(마지막 대체). px: 그림 칸 한 변, cls: 붙일 class, codeScale: 코드 괴물 배율
  // 전신 도트 대기 칸을 작은 칸에 넣을 때: 칸(괴물은 112px 등)의 빈 여백을 잘라 그림이 칸을 채우게 한다 (발은 아래 가운데).
  // 여백째 40px 로 줄이면 거미 같은 낮은 괴물이 14px 남짓으로 바닥에 깔려 안 보인다. 픽셀을 못 읽으면(오염된 캔버스) 칸 그대로
  const trimCache = new WeakMap();
  const fitFrame = (f, cls, px) => {
    let t = trimCache.get(f);
    if (!t) {
      t = f;
      try {
        const d = f.getContext('2d').getImageData(0, 0, f.width, f.height).data;
        let x0 = f.width, y0 = f.height, x1 = -1, y1 = -1;
        for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
          if (d[(y * f.width + x) * 4 + 3] > 16) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        }
        if (x1 >= 0) {
          const w = x1 - x0 + 1, h = y1 - y0 + 1, side = Math.max(w, h) + 2;
          t = document.createElement('canvas'); t.width = t.height = side;
          t.getContext('2d').drawImage(f, x0, y0, w, h, Math.floor((side - w) / 2), side - 1 - h, w, h);
        }
      } catch (e) { t = f; }
      trimCache.set(f, t);
    }
    const c = Sprites.clone(t, cls); c.style.width = c.style.height = `${px}px`; return c;
  };
  const monsterPicture = (name, px, cls, codeScale) => {
    const f = typeof Art !== 'undefined' && Art.idleFrame ? Art.idleFrame(Art.idOf.sheet.monster(name)) : null;
    if (f) return fitFrame(f, `${cls} monster-standee`, px);
    const emblemCls = `${cls} enemy-ic monster-emblem`, em = enemyEmblem(name, px, emblemCls);
    if (em) return em;
    const code = Sprites.clone(Sprites.monster(name, codeScale, 0), cls);
    // 상징물 아틀라스가 아직 불러지는 중이면(새로고침 직후 뜬 알림) 다 불러진 뒤 코드 괴물을 상징물로 바꾼다
    const a = enemyAtlas(name);
    if (a) whenAtlasReady(a.id, () => { if (!code.isConnected) return; const e = enemyEmblem(name, px, emblemCls); if (e) code.replaceWith(e); });
    return code;
  };
  // 사천왕 간부 얼굴 (작은 칸, 시안 §7): 그 간부의 상징물 (ui/enemy_emblems_erden 35–54 — 기호 보기와 같은 칸, js/battle_symbols.js emblemOf)
  // → 없으면 그 괴물 그림(monsterPicture: 전신 도트 대기 칸을 여백 잘라 → 상징물 → 코드 괴물). 상징물을 먼저 쓰는 까닭: 네 간부 가운데
  // 일부만 전신 도트 시트가 있을 때 한 대진표에 상징물과 전신 도트가 섞여 보였다 (검토 12-05). 상징물은 네 자리 모두 있고 전투 기호와도 같다
  const kingFace = (cal, slot, px = 40) => {
    const K = (typeof KINGS !== 'undefined' && KINGS[cal] && KINGS[cal][slot]) || {}, mon = K.art || K.mon;
    const cals = SYM_KEYS.KING_EMBLEM_CALS || [], base = SYM_KEYS.KING_EMBLEM_BASE;
    const em = cals.includes(cal) && base != null ? atlasIcon('ui/enemy_emblems_erden', base + cals.indexOf(cal) * 4 + slot, 7, 8, px, 'king-face enemy-ic') : null;
    return em || (mon ? monsterPicture(mon, px, 'king-face', 2) : null);
  };
  // 대진표·보고서의 한 줄: 번호 · 용병단(대장 전신 도트 + 이름 · 인원) 대 간부(얼굴 + [자리] 칭호 이름) · 꼬리(결과·다시 보기)
  //   o = { n, group (편성의 아군 무리), cal, slot, note (오른쪽 대신 글), down (쓰러뜨린 간부), tail: [노드] }
  function kingsRow(o) {
    const g = o.group, co = g && Game.company(g.companyId);
    const cap = g && (g.units.find((u) => u.leader) || g.units[0]);
    const heads = g ? g.units.filter((u) => !u.recruit).length : 0;
    const left = g ? el('div', { class: 'kb-side' },
      cap && cap.look ? mini(cap.look) : companyFlag({ color: g.color || '#888' }),
      el('div', { class: 't' }, el('div', { class: 'kb-name', text: co ? co.name : g.name }), el('div', { class: 'small muted', text: `${heads}명` }))) : null;
    const K = o.slot != null ? Game.kingOf(o.cal, o.slot) : null;
    const right = K ? el('div', { class: `kb-side king ${o.down ? 'down' : ''}` }, kingFace(o.cal, o.slot, 40),
      el('div', { class: 't' }, el('div', { class: 'kb-name', text: `[${K.role.name}] ${K.name}` }), el('div', { class: 'small muted', text: K.title !== K.role.name ? K.title : '' }))) : null;
    const note = o.note ? el('div', { class: `small kb-note ${o.down ? 'muted' : o.noteClass || 'warn'}`, text: o.note }) : null;
    return el('div', { class: `kb-row ${left && right ? '' : 'solo'}` },
      el('span', { class: 'kb-num', text: o.n != null ? String(o.n) : '·' }),
      left || right, left && right ? el('span', { class: 'kb-vs', text: '대' }) : null, left && right ? right : null,
      note || o.tail ? el('div', { class: 'kb-tail' }, note, ...(o.tail || [])) : null);
  }
  const classEmblem = (clsKey, px = 44, cls = 'class-ic') => {
    const idx = CLASS_KEYS.indexOf(clsKey);
    return atlasIcon('ui/class_emblems', idx, 7, 5, px, cls);
  };
  // 단원 얼굴: 일반 단원은 그림 틀을 바꿔 칠한 초상(G63), 없으면(대장·영웅·그림 전) 코드 도트
  // 검토용 시안은 ?portraits=shadow 에서만 보인다. 고유 초상과 원본 그림은 유지한다.
  const shadowPreview = typeof location !== 'undefined' && new URLSearchParams(location.search).get('portraits') === 'shadow';
  // 그림 한 줄에 두 세력, 각 세력은 상급과 최상급 순서다.
  const eliteFaces = ['crown','north','cities','church','elves','clans','jarls','marsh','corsairs','khan'];
  function shadowPortrait(look, cls) {
    if (look?.elite && look.adv && !look.legacy && !look.cap && !look.hcls) {
      const index = eliteFaces.indexOf(look.elite);
      if (index >= 0) {
        const node = el('span', {class:cls+' merc-art shadow-portrait elite-art','aria-hidden':'true'});
        const cell = 2 * index + Number(!!look.master);
        node.style.backgroundImage = 'url("art/concepts/shadow-roster/elites.png")';
        node.style.backgroundSize = '400% 500%';
        node.style.backgroundPosition = (cell % 4 * 100 / 3) + '% ' + (Math.floor(cell / 4) * 25) + '%';
        return node;
      }
    }
    if (!shadowPreview || !Number.isInteger(look?.uniform) || look.cap || look.hcls) return null;
    if (look.legacy) {
      const index = LEGACY_JOBS.indexOf(look.legacy);
      if (index < 0) return null;
      const page = Math.floor(index / 16), pos = index % 16, size = page === 3 ? 3 : 4;
      const node = el('span', { class: cls + ' merc-art shadow-portrait legacy-art', 'aria-hidden': 'true' });
      node.style.backgroundImage = 'url("art/concepts/shadow-roster/legacy' + page + '.png")';
      node.style.backgroundSize = (size * 100) + '% ' + (size * 100) + '%';
      node.style.backgroundPosition = (pos % size * 100 / (size - 1)) + '% ' + (Math.floor(pos / size) * 100 / (size - 1)) + '%';
      return node;
    }
    if (look.officer != null) {
      const node = el('span', { class: cls + ' merc-art shadow-portrait officer-art', 'aria-hidden': 'true' });
      const sheet = look.gender === 'female' ? 'female' : 'male';
      node.style.backgroundImage = 'url("art/concepts/shadow-roster/' + sheet + '.png")';
      node.style.backgroundPosition = (look.officer * 100 / 3) + '% ' + (Game.portraitStage(look) * 50) + '%';
      return node;
    }
    const branches = PROMOTIONS[look.cls];
    if (!branches) return null;
    const branch = branches.findIndex(x => x.key === look.adv);
    const rank = look.master && branch >= 0 ? MASTERS[look.adv].findIndex(x => x.key === look.master) + 1 : 0;
    const row = branch + 1, col = branch < 0 ? look.uniform : rank;
    const node = el('span', { class: cls + ' merc-art shadow-portrait', 'aria-hidden': 'true' });
    node.style.backgroundImage = 'url("art/concepts/shadow-roster/' + look.cls + '.png")';
    node.style.backgroundPosition = (col * 50) + '% ' + (row * 50) + '%';
    return node;
  }
  const mercFace = (look, cls, scale) => { const preview = shadowPortrait(look, cls); if (preview) return preview; const a = Sprites.mercArt(look); return a ? Sprites.clone(a, `${cls} merc-art`) : Sprites.clone(Sprites.merc(look, scale, 0), cls); };
  // 전신 도트 얼굴 (계획 2026-12-05 S1, 주인 「상반신 포트레잇 말고」): 전투 시트 대기 칸을 발 기준으로 자른 서 있는 그림 (Sprites.standee).
  // 작은 칸(목록 줄·창 머리·파견 칩·의뢰 보고 단원 칸)은 대장·영웅·일반 단원 모두 이것 — 한 목록 안에서 화풍이 하나. 시트가 없으면 코드 도트.
  // px: 배율 기준 높이(80 = 시트 원래 크기 — 캔버스 72×90, 40 = 정확히 절반 — 36×45)
  const standeeFace = (look, cls, px, scale) => { const a = Sprites.standee(look, px); return a ? Sprites.clone(a, `${cls} standee`) : Sprites.clone(Sprites.merc(look, scale, 0), cls); };
  // 큰 칸(단원 상세 카드·접수대 지원자·첫 대장 고르기·대장/영웅 상세·직업 계통 카드)도 전신 도트로 바꾸려면 이 한 줄을 true 로 (주인 확인 대기 — 계획 §4 「주인 확인」).
  // false 면 큰 칸은 지금처럼 초상 그림(대장·영웅 portrait/*, 일반 단원 G63 상반신)이다.
  const BIG_STANDEE = false;
  const bigFace = (look, cls, scale) => (BIG_STANDEE ? standeeFace(look, `${cls} big-standee`, 80, scale) : mercFace(look, cls, scale));
  const portrait = (look, scale = 3) => bigFace(look, 'portrait', scale);
  // 일러스트가 있으면 일러스트, 없으면 도트 초상화
  // 인물별 원본 머리·수염 색상만 선택한다. 장비와 피부에 가까운 색은 제외한다.
  const hairPalette = {
    admiral:[0xc4ab9c,0xa0877b,0x795c4f], arbalest:[0x616979,0x5a5f6d], archmagus:[0xf8e9ea,0x5b4c60],
    bard:[0x953a36,0x883535], beastmaster:[0x473030,0x412e2f], blademaster:[0x492e2a,0x432c2a],
    censer:[0x5f3825,0x3c2420], crusader:[0x654441], demonhunter:[0xc5a896,0xd3b9a8],
    dragonslayer:[0xe8b460,0xc49356], elfwarden:[0xc7b0a4,0xc9b4a7], fieldmedic:[0x3f2c2f,0x4a3131],
    fixer:[0x433033], frostjarl:[0xe8b367,0xbb8856], hedgemage:[0xba8454,0xe0ad68],
    hexer:[0x582847], huntress:[0x9f512a,0x89482d], inquisitorlord:[0xeeb36a],
    ironwall:[0xa8522a,0x984827], khan:[0x4d302c,0x442c2a], lancer:[0x452f32],
    liberator:[0x3c2829], lightbearer:[0xb57e4c,0xe9ae58], mooncaller:[0x3a3d5f,0x3c3f60],
    pilgrim:[0xac7c54,0xebb863], pirateking:[0x8c313b], purifier:[0x8b242f,0x6a1928],
    rootkeeper:[0xbba595,0xa68a77], runesmith:[0xae6131,0x81492f], saintknight:[0xa77544,0xf0b966],
    shadowlord:[0x492f2e], shadowqueen:[0x472b48,0x442a46], siegemaster:[0x644334,0x754c38],
    spellblade:[0xccb0a1,0x8f7069], tactician:[0x494374], titan:[0x754438,0x7c483a],
    veteran:[0xdec6b3,0xac9587], warlord:[0x7e3736,0x682d30], windhunter:[0x402b29,0x3a2726],
    astel:[0xbfa597,0xc3a799], belok:[0x2c2439], esben:[0xe4ccb5,0xd5c3b3],
    grom:[0x4b3431,0x472e2f], haida:[0x523230,0x4e322f], isaac:[0x4b3632,0x4d3832],
    ivan:[0xe1d0bb], kai:[0xe5b469,0xd29e62], kardin:[0x6c6f76,0x4a4b53],
    lyra:[0x92383e], marisol:[0x4b2d2e,0x422a2c], morga:[0x68465c,0x634158],
    ophil:[0x983337,0x923033], oswin:[0x968382], pio:[0xd8954c],
    seraphine:[0xd6a16a,0xc59267], torbi:[0xe1dacd,0x9b8a7d],
  };
  function veteranPortrait(img, key, stage) {
    const colors = hairPalette[key];
    if (!img || !colors || !stage) return img;
    const paint = () => {
      if (!img.parentNode) return;
      const c = el('canvas', { class: img.className, width: 128, height: 128, 'aria-hidden': 'true' });
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, 128, 128);
      let frame;
      try { frame = ctx.getImageData(0, 0, 128, 128); } catch { return; }
      const pixels = frame.data;
      const tones = colors.map(rgb => [rgb >> 16, (rgb >> 8) & 255, rgb & 255]);
      for (let y = 0; y < 80; y++) for (let x = 0; x < 128; x++) {
        const i = (y * 128 + x) * 4;
        if (!pixels[i+3] || !tones.some(([r,g,b]) => Math.abs(r-pixels[i]) + Math.abs(g-pixels[i+1]) + Math.abs(b-pixels[i+2]) < 25)) continue;
        const silver = Math.min(240, 88 + (pixels[i] + pixels[i+1] + pixels[i+2]) / 4);
        const amount = (stage === 1 ? 0.36 : 0.88) * (y > 60 ? (80 - y) / 20 : 1);
        for (let j = 0; j < 3; j++) pixels[i+j] += (silver - pixels[i+j]) * amount;
      }
      ctx.putImageData(frame, 0, 0);
      img.replaceWith(c);
    };
    if (img.complete && img.naturalWidth) queueMicrotask(paint);
    else img.addEventListener('load', paint, { once: true });
    return img;
  }
  function artPortrait(artId, look, cls = 'portrait', scale = 3) {
    const img = BIG_STANDEE || look?.elite ? null : Art.img(artId, cls + ' art-portrait');
    if (!img) return bigFace(look, cls, scale);
    return veteranPortrait(img, artId.split('/').pop(), Game.portraitStage(look));
  }
  // 이벤트 그림 (없으면 null)
  const eventArt = (key) => Art.img(Art.idOf.event(key), 'event-art');
  // 그림이 따로 오는 세계 2 엔딩 (G76): event/end_<key>. 구원·암흑시대는 옛 그림 event/savior·darkness 를 쓴다
  const ENDING_ART = ['conquest', 'liberation', 'hegemony'];
  // 목록 줄·창 머리: 정확히 절반(40) — 0.6배(48)는 2×2 평균 뒤 한 번 더 부드럽게 줄여 얼굴·외곽선이 뭉개졌다 (검토 12-05)
  const mini = (look) => shadowPortrait(look, 'mini') || standeeFace(look, 'mini', 40, 2);
  // 파견 창 출격 단원 칩: 목록과 같은 절반 크기 (칸 여백만 CSS 로 줄인다)
  const chipFace = (look) => shadowPortrait(look, 'mini chip-face') || standeeFace(look, 'mini chip-face', 40, 2);
  const bonusText = (b) => Object.entries(b).map(([k, v]) => `${STAT_NAMES[k]}+${v}`).join(' ');
  const signed = (v) => `${v > 0 ? '+' : ''}${v}`;
  const signedGold = (v) => `${v > 0 ? '+' : ''}${goldNum(v)}`;   // Q100: 금화 증감은 쉼표 표기
  // 장비 단련 (Game.refine): 단련할 수 있는 장비에만 버튼 하나. 금화가 모자라면 눌리지 않는다.
  // Q77: 첫 누름은 확인만 — 같은 줄 아래에 효과(능력치 지금 → 단련 뒤)·상한·5%·옮기기/판매 제한과 비용을 펼치고, 단추가 「한 번 더 누르면 단련」으로 바뀐다.
  //  두 번째 누름에 금화를 낸다 (갈림길 「맞이하기」와 같은 두 번 누르기). 「취소」나 다시 그리기로 처음 상태. 규칙(값·효과)은 그대로
  // L9 E4: 두 줄 (title 은 \n, 단련 확인 줄은 줄마다 div) — Game.refine 의 식 그대로 (초기 능력치 × (1 + 0.05 × 단계), 반올림)
  const REFINE_LINES = ['전설 장비만 최대 5단계. 단계마다 초기 능력치의 5%를 더해 반올림합니다.', '대여품·출격 중 착용품 제외. 판매가와 다른 장비에는 영향 없음.'];
  const REFINE_TIP = REFINE_LINES.join('\n');
  const refineTip = (it) => (it && it.ref ? `\n단련 +${it.ref}: 다른 장비로 바꾸면 단련은 옮겨지지 않습니다.` : '');
  // 단련 한 단계 뒤 능력치 (Game.refine 과 같은 식 — 보이기만, 장비는 바꾸지 않는다)
  const refinePreview = (it) => {
    const base = it.base0 || it.bonus, k = (it.ref || 0) + 1;
    return Object.keys(base).filter((s) => STAT_NAMES[s]).map((s) => `${STAT_NAMES[s]} +${it.bonus[s] || 0} → +${Math.round(base[s] * (1 + 0.05 * k))}`).join(' · ');
  };
  // Q117·D48: 이번 단계에 실제로 바뀌는 능력치가 없으면 한 줄 — 뒤 단계 중 처음 바뀌는 단계, 없으면 마지막 단계/남은 단계 모두 그대로.
  // 단계 k 의 값은 Game.refine 과 같은 식·반올림 (초기 능력치 × (1 + 0.05k), Math.round). 바뀌면 null
  const refineFlat = (it) => {
    const base = it.base0 || it.bonus, next = (it.ref || 0) + 1, keys = Object.keys(base).filter((s) => STAT_NAMES[s]);
    const at = (k) => keys.map((s) => Math.round(base[s] * (1 + 0.05 * k)));
    if (keys.some((s) => Math.round(base[s] * (1 + 0.05 * next)) !== (it.bonus[s] || 0))) return null;
    if (next >= Game.REFINE_MAX) return `이번 단계 능력치 변화 없음 · 마지막 단계(+${next})입니다`;
    const now = at(next).join();
    for (let k = next + 1; k <= Game.REFINE_MAX; k++) if (at(k).join() !== now) return `이번 단계 능력치 변화 없음 · 다음 변화는 +${k}단계`;
    return '이번 단계 능력치 변화 없음 · 남은 단계도 모두 그대로';
  };
  function refineButton(it, after) {
    if (!Game.canRefine(it.id)) return null;
    const cost = Game.refineCost(it), next = (it.ref || 0) + 1;
    const label = [icon('coin'), ` ${goldNum(cost)} 단련 +${next}`];
    let armed = false, armedAt = 0, note = null;
    const disarm = () => {
      armed = false;
      b.classList.remove('primary');
      b.replaceChildren(...label);
      b.removeAttribute('aria-describedby');
      if (note) { const row = note.parentElement; note.remove(); note = null; if (row) row.classList.remove('refine-open'); }
    };
    const b = el('button', { class: 'btn small refine-btn guard', type: 'button', title: REFINE_TIP, disabled: Game.state.gold < cost ? 'disabled' : null,
      onclick: () => {
        if (!armed) {
          armed = true; armedAt = performance.now();
          const id = `refine-note-${it.id}`;
          const flat = refineFlat(it);   // Q117·D48
          note = el('div', { class: 'refine-note small', id, role: 'status' },
            el('div', {}, el('b', { text: `단련 +${next} (최대 +${Game.REFINE_MAX})` }), ` — 비용 ${goldNum(cost)} 금화`),
            el('div', { class: flat ? 'muted' : 'good', text: refinePreview(it) }),
            flat ? el('div', { class: 'warn refine-flat', text: flat }) : null,
            ...REFINE_LINES.map((t) => el('div', { class: 'muted', text: t })),
            el('div', { class: 'row-inline' },
              el('button', { class: 'btn small', type: 'button', text: '취소', onclick: disarm })));
          const row = b.closest('.item-row') || b.parentElement;
          if (row) { row.classList.add('refine-open'); row.append(note); }
          b.classList.add('primary');
          b.replaceChildren(icon('coin'), ` ${goldNum(cost)} 내고 단련 — 한 번 더 누르기`);
          b.setAttribute('aria-describedby', id);
          armWait(b, 400);   // Q86
          return;
        }
        if (performance.now() - armedAt < 400) return;   // 두 번 빠르게 누른 탭(더블 탭)으로 확인을 건너뛰지 않게
        const ok = Game.refine(it.id);
        if (ok && after) after(); else if (!ok) disarm();
      } }, ...label);
    return b;
  }
  // Q85: 두 번 눌러 확정하는 단추 (갈림길 「맞이하기」·「보내고 시험 받기」, 봉인의 속삭임 갈래, 승급). 첫 누름은 글자만 바꾸고(armedLabel),
  //  그 뒤 ARM_MS 안에 온 누름(두 번 빠르게 누른 탭·더블 클릭)은 버린다 — 단련·외부 계약과 같은 400ms. 다시 그리면 처음 상태. 규칙·상태는 그대로
  const ARM_MS = 400;
  // Q86: 두 번 눌러 확정하는 단추·확인 창 「확인」의 짧은 대기(ms)를 보인다 — 그동안 흐리고(.arming) 아래 가는 줄이 차오르며, 화면 읽기에는 aria-disabled.
  //  누르기를 실제로 막는 것은 각 단추의 시간 검사 그대로 (이것은 보이기만 — 규칙·상태는 그대로)
  function armWait(b, ms) {
    b.classList.add('arming');
    b.style.setProperty('--arm-ms', `${ms}ms`);
    b.setAttribute('aria-disabled', 'true');
    setTimeout(() => { b.classList.remove('arming'); b.removeAttribute('aria-disabled'); }, ms);
  }
  function armButton(attrs, label, armedLabel, act, armedClass = 'primary') {
    let armedAt = 0;
    const b = el('button', { type: 'button', ...attrs, onclick: () => {
      if (!armedAt) {
        armedAt = performance.now();
        b.replaceChildren(...[].concat(armedLabel));
        if (armedClass === 'danger') b.classList.remove('primary');
        b.classList.add(armedClass);
        armWait(b, ARM_MS);   // Q86: 두 번째 누름을 받기까지의 짧은 대기를 보인다
        return;
      }
      if (performance.now() - armedAt < ARM_MS) return;
      act();
    } }, label);
    return b;
  }

  // 깃발 (세력은 등록된 128px 세력 문장 아틀라스 우선, 없으면 코드 깃발 폴백)
  // 용병단 깃발: 그림 ui/map_marks 깃발 틀(G75, 열쇠 색을 용병단 색으로) — scale 1 은 작은 틀 8×10, 2 는 큰 틀 16×20,
  //  3(용병단 탭 카드 머리)은 큰 틀 2배 32×40 — 정수배 최근접만(큰 틀 1.5배는 픽셀이 뭉개진다). 작은 틀 3배(24×30, 코드 깃발과 같은 크기)는
  //  늑대 표식이 점 덩어리가 되어 화면 비교(12-07)에서 큰 틀 2배를 골랐다. 그림이 없거나 아직 안 불러졌으면 코드 깃발.
  const FLAG_ART = { 1: [1, true], 2: [1, false], 3: [2, false] };
  const companyFlag = (c, scale = 2) => {
    const a = FLAG_ART[scale], art = a && Sprites.flagArt && Sprites.flagArt(c.color, '#e8e4d8', a[0], a[1]);
    return Sprites.clone(art || Sprites.flag(c.color, '#e8e4d8', scale, 2), 'flag');
  };
  const factionFlag = (f, scale = 2, withTitle = false) => {
    const px = scale >= 4 ? 36 : scale === 3 ? 28 : scale === 2 ? 22 : 18;
    const node = factionCrest(f, px, 'flag crest-ic') || Sprites.clone(Sprites.flag(FACTIONS[f].color, FACTIONS[f].accent, scale, FACTION_MARK[f] || 0), 'flag');
    if (withTitle && FACTIONS[f]) node.title = FACTIONS[f].name;
    return node;
  };
  const factionTag = (f) => el('span', { class: 'ftag', style: `--fc:${FACTIONS[f].color}` }, factionFlag(f, 1), FACTIONS[f].short);

  const soldierLook = factionSoldierLook;   // js/world.js (출격 편성도 같은 규칙을 쓴다)

  // L14: 상한에서 모아 두는 경험치 (새 규칙 판 lvT().bank — js/game.js gainExp). 상한이 풀릴 수 있는 단원만 (승급·이야기 — 대장·최고 단계는 풀리지 않음)
  function bankLine(m) {
    const bank = Game.lvT().bank;
    if (!(bank > 0) || !Game.atCap(m) || Game.isCaptain(m) || (m.hcls ? !Game.heroNextCap(m) : Game.classTier(m) >= 2)) return null;
    return el('div', { class: 'small muted', text: `보관 경험치 ${m.xpBank || 0}/${Math.round(bank * Game.expToNext(m))} · 상한이 풀리면 반영` });
  }
  function statusLabel(m) {
    if (m.status === 'quest') {
      const mi = Game.state.missions.find((x) => x.id === m.missionId);
      return el('span', { class: 'tag tag-quest', text: `출격 중 (${mi ? Game.tripTime(Game.turnsLeft(mi)) : '?'})` });
    }
    // L14: 부상 칸은 출격 창과 같은 실제 회복식으로 잰 복귀 예정일 (Game.injuryBackDay — 의무실·의무관·교단·명소·특성 반영, 읽기만)
    if (m.status === 'injured') { const d = Game.injuryBackDay(m); return el('span', { class: 'tag tag-injured', text: d ? `부상 · ${d}일차 복귀 예정` : `부상 (${Math.ceil(m.injury)}일)` }); }
    return el('span', { class: 'tag tag-idle', text: '대기' });
  }

  function statBar(label, base, bonus, max, cls) {
    return el('div', { class: 'stat' },
      el('span', { class: 'stat-label', text: label }),
      el('div', { class: 'bar' },
        el('div', { class: `bar-fill ${cls}`, style: `width:${Math.min(100, (base / max) * 100)}%` }),
        bonus ? el('div', { class: 'bar-fill bar-bonus', style: `width:${Math.min(100 - Math.min(100, (base / max) * 100), (bonus / max) * 100)}%` }) : null),
      el('span', { class: `stat-val ${bonus ? 'boosted' : ''}`, text: base + bonus }));
  }

  // L10 H1: 다음 장 조건을 채웠을 때 게시 안내 — checkHeroes (js/contract.js) 와 같은 조건: heroChapterReady · 그 장 영지가 길드 등급으로 열림 (provinceOpen) ·
  // 이미 게시·출격 중이면 새로 올리지 않음. 게시는 다음 날 아침 판정 (nextDay → checkHeroes). 읽기만
  function heroNextPost(m, i, next) {
    if (!next || !Game.heroChapterReady(m, i, next)) return '';
    const s = Game.state, P = PROVINCES[next.province];
    // L10 H1: 출격 중·게시된 의뢰를 먼저 본다 — 실패로 등급이 떨어져도 다시 걸린 이야기 의뢰는 게시판에 남는다 (checkHeroes 도 새 게시에만 영지 열림을 본다)
    if (s.missions.some((mi) => mi.contract.story && mi.contract.story.hero === m.hero)) return ' · 개인 의뢰 출격 중';
    const c = s.contracts.find((x) => x.story && x.story.hero === m.hero);
    if (c) return ` · 개인 의뢰 「${c.title}」 게시됨 (의뢰 탭)`;
    if (P && !Game.provinceOpen(next.province)) return ` · ${P.name}${josa(P.name, '이', '가')} 열리는 길드 ${RANKS[P.tier].name} 등급부터 게시됩니다`;
    return ' · 조건 달성 · 다음 날 의뢰 확인';
  }
  function heroLine(m) {
    if (!m.hero) return null;
    const hs = Game.state.heroes[m.hero];
    const next = Game.heroChapters(m.hero)[hs ? hs.ch : 0];
    const ch = Game.heroCh(m);
    const total = Game.heroStoryLength(m);
    if (Game.heroPace()) {
      // 영웅 개편 판 (HERO_PACE): 장은 레벨 관문 + 가벼운 인연, 상한·성장률은 장 색인 표 (옛 HERO_CAPS 를 보이던 버그 고침)
      // 다음 장 상한은 Game.heroNextCap(m, true) (장 색인 표·idx2·3장 판을 한곳에서) — 바로 다음 장이 상한을 올리지 않으면(옛 2장 체계 영웅의 3장 덤, 합류 Lv18 영웅의 1장) 적지 않는다
      const i = hs ? hs.ch : 0, idx = Game.heroIdx(m), gate = HERO_PACE.gate[i], bond = HERO_PACE.bond[i] || 0, nextCap = Game.heroNextCap(m, true);
      return el('div', { class: 'hero-line' },
        el('span', { class: 'hero-title', text: `★ ${Game.guildText(m.title)}` }),
        next ? el('span', { class: 'muted small', text: ` 다음 장: 레벨 ${m.level}/${gate}${bond ? ` · 인연 ${m.bond}/${bond}` : ''}${heroNextPost(m, i, next)}` }) : el('span', { class: 'good small', text: ' 이야기 완결' }),   // L10 H1
        el('div', { class: 'small muted', text: `이야기 ${ch}/${total}장 · 레벨 상한 ${Game.levelCap(m)} · 성장률 ×${HERO_PACE.growth[idx]}${nextCap ? ` (다음 장: 상한 ${nextCap})` : ''}` }));
    }
    return el('div', { class: 'hero-line' },
      el('span', { class: 'hero-title', text: `★ ${Game.guildText(m.title)}` }),
      next ? el('span', { class: 'muted small', text: ` 인연 ${m.bond}/${next.bond}${heroNextPost(m, hs ? hs.ch : 0, next)}` }) : el('span', { class: 'good small', text: ' 이야기 완결' }),   // L10 H1
      // 상한은 Game.levelCap·heroNextCap (판의 표 — 새 규칙 판 lvT().caps.hero, 옛 판 HERO_CAPS). 옛 HERO_CAPS 를 바로 읽으면 새 규칙 판에서 틀린 상한이 보인다
      el('div', { class: 'small muted', text: `이야기 ${ch}/${total}장 · 레벨 상한 ${Game.levelCap(m)} · 성장률 ×${HERO_GROWTH[ch]} · 고유 스킬 ×${1 + ch * 0.25}${next && Game.heroNextCap(m, true) ? ` (다음 장: 상한 ${Game.heroNextCap(m, true)})` : ''}` }));
  }

  // 스킬 목록: 액티브(◆, 전투 + 의뢰 효과)와 패시브(◇)
  // 5인 용병대: sk.aide — 부관 칸에서 부관 키트를 쓰는 중 ([부관 기본기]), sk.aideKit — 부관 칸에 서면 쓸 키트 미리 보기 (특별 용병·정예),
  // sk.standIn — 부관 키트 없이 부관 칸에 선 대리 부관
  function skillList(sk, opts = {}) {
    // 이름 → 그 줄의 설명 칸: 전투 패시브가 앞 줄(특기·지휘)과 이름이 같으면 새 줄 대신 그 줄 아래에 붙인다 (같은 이름 두 줄로 보이지 않게)
    const byName = {};
    const rows = sk.actives.map((a, i) => {
      const d = el('span', { class: 'sk-desc', text: `${i === 0 && sk.actives.length > 1 ? (sk.aide ? '[부관 기본기] ' : '[기본기] ') : i ? (sk.actives.length > 2 ? '[특기 '+i+'] ' : '[특기] ') : ''}${a.battle}${a.mission ? ` / 의뢰: ${a.mission}` : ''}` });
      byName[a.name] = byName[a.name] || d;
      return el('div', { class: 'sk-row' }, el('span', { class: `skill act ${i ? 'special' : ''}`, text: `◆ ${a.name}` }), d);
    });
    // 궁극기 (5인 용병대 P3, 대장만): 「★ 이름」 [궁극기 · 계열] 조건 한 줄 → 효과. 전투당 한 번
    if (sk.ult) rows.push(el('div', { class: 'sk-row ult' },
      el('span', { class: 'skill ult', title: '전투당 한 번, 조건이 맞으면 터지는 궁극기', text: `★ ${sk.ult.name}` }),
      el('span', { class: 'sk-desc' }, el('b', { class: 'ult-tag', text: `[궁극기 · ${sk.ult.cat}] ` }), `조건: ${sk.ult.trig} → ${sk.ult.desc}`,
        el('span', { class: 'muted', text: sk.ult.awake ? ' (각성 +25%)' : ` — Lv.${CAPTAIN_AWAKEN}부터 +25%` }))));
    if (sk.passive) {
      const d = el('span', { class: 'sk-desc', text: sk.passive.desc });
      byName[sk.passive.name] = d;
      rows.push(el('div', { class: 'sk-row' }, el('span', { class: `skill passive ${sk.passive.lead ? 'lead' : ''}`, text: `◇ ${sk.passive.name}` }), d));
    }
    // 전투 패시브 (5인 용병대 P2): 「◇ 이름」 [전투 패시브] 효과 · 역할 (◆ 표시 = 하는 일을 바꾸는 패시브)
    (sk.passives || []).forEach((p) => {
      const tag = p.aide ? '[부관 패시브] ' : '[전투 패시브] ', host = byName[p.name];
      if (host) host.append(el('div', { class: 'sk-sub' }, `${tag}${p.desc} `, roleTag(p)));
      else rows.push(passiveRow(p, tag));
    });
    if (sk.aideKit) rows.push(el('div', { class: 'sk-row aide-kit' },
      el('span', { class: 'skill passive', title: '부관 칸에 서면 쓰는 키트 (대원 칸이면 위의 키트 그대로)', text: '◈ 부관 키트' }),
      el('span', { class: 'sk-desc', text: sk.aideKit.map((a, i) => `${i ? '[특기 '+i+']' : '[기본기]'} ${a.name}: ${a.battle}`).join(' / ')
        + (sk.aidePassive ? ` / [패시브] ${sk.aidePassive.name}: ${sk.aidePassive.desc.replace(/\n/g, ' ')} — 역할: ${sk.aidePassive.role}` : '') })));
    if (sk.standIn) rows.push(el('div', { class: 'sk-row' },
      el('span', { class: 'skill passive', text: '◈ 대리 부관' }),
      el('span', { class: 'sk-desc muted', text: '부관 칸에 섰지만 부관 키트는 특별 용병·세력 정예만 씁니다 — 자기 키트 그대로' })));
    return el('div', { class: `skill-list small ${opts.compact ? 'compact' : ''}` }, rows);
  }

  // 전투 패시브 한 줄: 이름(◇), 효과, 역할. act = 노림·대신 맞기·은신 … 처럼 하는 일을 바꾸는 패시브 (역할 글자를 강조)
  function passiveRow(p, tag = '') {
    return el('div', { class: 'sk-row' },
      el('span', { class: 'skill passive battle-p', title: p.act ? '하는 일을 바꾸는 패시브' : '전투 패시브', text: `◇ ${p.name}` }),
      el('span', { class: 'sk-desc' }, `${tag}${p.desc} `, roleTag(p)));
  }
  // 「◆ 역할: …」 — 줄이 꺾여도 ◆ 와 「역할:」이 떨어지지 않게 붙는 빈칸(nbsp)
  function roleTag(p, tagName = 'span') {
    return el(tagName, { class: p.act ? 'p-role act' : 'p-role', text: `${p.act ? '◆\u00a0' : ''}역할:\u00a0${p.role}` });
  }

  function skillLine(m) {
    return el('div', {}, skillList(Game.skillsOf(m)),
      m.awakened ? el('div', { class: 'skill-line small' }, el('span', { class: 'skill awake',
        title: Game.battleMode() ? '각성: 전투 체력·공격 +15%' : '각성: 전투력 +15%', text: '각성' })) : null);
  }

  // 부관 칸 배지 (5인 용병대): 부관 키트를 쓰면 「부관」, 일반 대원이 선 자리면 「대리 부관」. 부관이 아니면 null
  function aideBadge(m) {
    if (!Game.isAide(m)) return null;
    return Game.hasAideKit(m) ? el('span', { class: 'role-badge aide', title: '부관: 부관 키트(강화 기본기·특기)로 싸운다' }, uiIcon('aide', 13, '', '◈'), ' 부관')
      : el('span', { class: 'role-badge aide stand-in', title: '대리 부관: 부관 칸에 섰지만 자기 키트로 싸운다 (부관 키트는 특별 용병·세력 정예만)' }, uiIcon('aide', 13, '', '◈'), ' 대리 부관');
  }
  function roleBadge(m) {
    if (Game.isCaptain(m)) return el('span', { class: 'role-badge captain', title: `용병대장: 고유 직업, 높은 성장률, 레벨 상한 ${Game.levelCap(m)}` }, uiIcon('crown', 13, '', '♛'), ' 대장');
    if (m.legacy) return el('span', { class: 'role-badge hero', text: '후계자' });
    if (m.hcls) return el('span', { class: 'role-badge hero', title: '특별 용병: 고유 직업을 가진 대원. 이야기를 진행할수록 강해진다' }, uiIcon('star', 13, '', '★'), ' 특별 용병');
    return el('span', { class: 'role-badge unit', title: '용병 대원: 승급하면서 직업을 선택한다', text: `${UNIT_TIERS[Game.classTier(m)].name} 대원` });
  }

  function leadBox(m) {
    if (!Game.isCaptain(m)) return null;
    return el('div', { class: 'lead-box small' }, el('div', { class: 'muted', text: m.command ? describeLead(Game.leadOf(m), Game.battleMode()) + ' (Lv.20부터 ×1.5)' : CAPTAIN_CLASSES[m.cap].desc }));
  }

  // 전투 판정 모드의 화면 눈금 (js/battle.js SHOW_K). 표시 전용
  const showK = () => (typeof Battle !== 'undefined' && Battle.SHOW_K) || 10;

  // Q67: 상태 낱말만이면 무엇의 상태인지 모른다 — 「피로 양호」·「의욕 보통」 (숫자는 title, 단원 상세에 막대)
  // Q99: 피로는 소수로 쌓인다(행군 피로 감소·특성 배율) — 화면에는 정수만 (저장 값은 그대로). 내림: 상태 낱말의 문턱(>=50 피곤, >=80 탈진)과
  //  어긋나지 않게 (79.6 을 「80」 으로 올리면 「피곤」 옆에 탈진 문턱 숫자가 보인다). 의욕도 같은 꼴로
  function condTags(m) {
    const ms = Game.moraleState(m), fs = Game.fatigueState(m);
    return [
      el('span', { class: `cond ${fs.cls}`, title: `피로 ${Math.floor(m.fatigue)}/100`, text: `피로 ${fs.label}` }),
      el('span', { class: `cond ${ms.cls}`, title: `의욕 ${Math.floor(m.morale)}/100`, text: `의욕 ${ms.label}` }),
    ];
  }

  function conditionLine(m) {
    const fs = Game.fatigueState(m), ms = Game.moraleState(m);
    return el('div', { class: 'cond-line small' },
      el('span', { class: 'muted', text: '피로' }),
      el('div', { class: 'bar thin cond-bar' }, el('div', { class: `bar-fill ${fs.cls}`, style: `width:${m.fatigue}%` })),
      // Q82: 단원 줄의 피로 칩은 탭하면 줄(이 상세)이 열리므로, 처음 하는 사람용 피로 풀이는 여기 「?」 로
      el('span', { class: 'nowrap' }, el('span', { class: `cond ${fs.cls}`, title: `피로 ${Math.floor(m.fatigue)}/100`, text: fs.label }), tipMark(glossTip('fatigue'), '피로 설명')),
      el('span', { class: 'muted', text: '의욕' }),
      // MOR 8: 「사기」→「의욕」 이름 바꿈의 풀이 (전투 사기와 다른 값) — 피로처럼 「?」
      el('span', { class: 'nowrap' }, el('span', { class: `cond ${ms.cls}`, title: `의욕 ${Math.floor(m.morale)}/100`, text: `${ms.label} ${Math.floor(m.morale)}` }), tipMark(glossTip('morale'), '의욕 설명')));
  }

  // 전투 능력치 (js/stats.js): 능력치·장비에 개인 컨디션(특성 × 의욕 × 피로)을 곱한 체력·공격, 그리고 방어.
  // 전우·지휘·의뢰 적성은 출격할 때 더해진다.
  // 전투 판정 모드: 전투 화면의 피해 숫자와 같은 눈금(×Battle.SHOW_K)으로 보여 준다 (저장·계산 값은 그대로)
  function battleLine(m) {
    const sh = Stats.sheet(m), p = sh.parts, bm = Game.battleMode();
    const k = bm ? showK() : 1;
    const num = (label, v) => el('span', { class: 'bs' }, el('span', { class: 'muted', text: label }), el('b', { text: Math.round(v * k) }));
    return el('div', { class: 'battle-line small', title: '전투 능력치: 능력치와 장비에 컨디션을 곱한 값입니다. 방어에는 컨디션이 붙지 않습니다.' },
      el('span', { class: 'bs-title', text: '전투' }),
      num(bm ? '전투 체력' : '체력', sh.hp), num('공격', sh.atk), num('방어', sh.def),
      el('span', { class: `chip cond-chip ${sh.mul > 1.001 ? 'good' : sh.mul < 0.999 ? 'bad' : ''}`,
        title: `컨디션 = 특성·직업 ×${p.trait.toFixed(2)} · 의욕 ×${p.morale.toFixed(2)} · 피로 ×${p.fatigue.toFixed(2)} · 길드 화합 ×${p.harmony.toFixed(2)}`, text: `컨디션 ×${sh.mul.toFixed(2)}` }));
  }

  function equipRow(m) {
    return el('div', { class: 'equip-row' }, ['weapon', 'armor', 'trinket', ...(m.equip && m.equip.sig ? ['sig'] : [])].map((slot) => {
      const it = m.equip && m.equip[slot];
      return el('div', { class: `slot ${it ? `tier-${it.tier}` : ''}`, title: it ? `${it.name} (${bonusText(it.bonus)})${refineTip(it)}` : `${SLOT_NAMES[slot]} 없음` },
        it ? itemIcon(it.base, it.tier) : emptySlotIcon(slot, 18));
    }));
  }

  function relationLine(m) {
    const friends = Game.friendsOf(m), r = Game.rivalsOf(m);
    if (!friends.length && !r.length) return null;
    const trusted = friends.filter(x => Game.bondTier(Game.rel(m, x)) === '맹우');
    const f = friends.filter(x => !trusted.includes(x));
    return el('div', { class: 'rel-line small' },
      trusted.length ? el('span', { class: 'good', text: `맹우 · ${trusted.map(x => x.name).join(', ')}` }) : null,
      f.length ? el('span', { class: 'good', text: `전우: ${f.map((x) => x.name).join(', ')}` }) : null,
      r.length ? el('span', { class: 'bad', text: `불화: ${r.map((x) => x.name).join(', ')}` }) : null);
  }

  // 「선배들의 지도」: 길드 기대 레벨 (단원 카드만 — 대장·접수대 지원자 제외). 기대보다 낮으면 임무·훈련 경험치 배율도 (js/game.js catchUpMul).
  // 레벨 상한에 막힌 단원은 배율을 적지 않는다 (승급 전에는 레벨이 오르지 않는다)
  function parLine(m, opts) {
    if (opts.recruit || Game.isCaptain(m) || !(LEVEL_TUNING.catchUp.perLevel > 0)) return null;
    const mul = Game.atCap(m) ? 1 : Game.catchUpMul(m, 'mission');
    // Q113-4: 기대 레벨이 이 단원의 레벨 상한보다 높으면 「상한까지만」을 붙인다 (기대는 길드 값, 상한은 직업 단계 값 — 둘 다 그대로)
    const par = Math.floor(Game.parLevel()), cap = Game.levelCap(m);
    const capNote = par > cap ? ` · 이 단원은 ${m.hcls ? (Game.heroNextCap(m) ? '이야기를 진행하기 전에는 ' : '') : Game.classTier(m) < 2 ? '승급하기 전에는 ' : ''}Lv.${cap}까지` : '';
    return el('div', { class: 'small muted', title: `길드 기대 레벨보다 낮은 단원은 선배들의 지도로 의뢰·훈련 경험치를 더 받습니다${capNote ? '. 레벨은 레벨 상한을 넘지 않습니다' : ''}`,
      text: `길드 기대 레벨 Lv.${par}${mul > 1 ? ` · 경험치 ×${Math.round(mul * 100) / 100}` : ''}${capNote}` });
  }

  // 자질 배지 (js/unit_rules.js — 자질 규칙 판의 일반 대원, 자질이 적히지 않았으면 C로 읽는다)
  function aptBadge(m) {
    // 유닛 개성화 v2 판: 성장률 값(0–120)의 등급 F~S. 대장·영웅은 고정 기준값
    const gv = Game.state && Game.state.unitRule === 2 ? Game.unitGv(m) : null;
    if (gv != null) {
      const g = Game.gvGrade(gv)[0], fixed = m.gv == null;
      const mul = Math.round(Game.gvMul(gv) * 100) / 100;
      return el('span', { class: `apt apt-${g}`, title: fixed
        ? `성장률 ${gv} (${g}) — 대장·영웅은 성능에 맞춘 값이 보장됩니다 (100 = 기준 대장). 일반 대원의 성장률과 같은 눈금입니다`
        : `성장률 ${gv} (${g}) — 대원 성장 ×${mul} (60 = 보통 대원 ×1, 100 = 기준 대장 ×1.3, 120 = ×2.5). 성장률에 곱하고 기초 능력치에는 약하게 곱합니다. 모집할 때 정해지고 바뀌지 않습니다`,
        text: `성장 ${g}·${gv}` });
    }
    const g = Game.unitApt(m);
    if (!g) return null;
    const mul = Game.aptMul({ apt: g });
    return el('span', { class: `apt apt-${g}`, title: `자질 ${g} — 기초 능력치·성장률 ×${mul}${mul === 1 ? ' (평균)' : ''}. 모집할 때 정해지고 바뀌지 않습니다`, text: `자질 ${g}` });
  }
  // 대장과 특성 상극 경고 (같은 임무에서 돌아오면 사이가 틀어진다). 일반 대원만
  function clashLine(m) {
    if (!Game.isOrdinaryUnit(m) || !Game.traitsOf(m).length) return null;
    const caps = Game.captainClashes(m);
    if (!caps.length) return null;
    // 「○○ 용병단 대장 바렌(용맹)과 상극」 (§3) — 대장이 용병단에 없으면 이름만
    const who = caps.map((c) => {
      const co = c.companyId != null && Game.company(c.companyId);
      return `${co ? `${co.name} ` : ''}대장 ${c.name}(${TRAITS[c.trait].name})`;
    }).join(', ');
    return el('div', { class: 'small warn clash-line', title: `${Game.traitsOf(m).map((k) => TRAITS[k].name).join('·')} — 상극 특성끼리는 같은 의뢰에서 돌아올 때 관계가 나빠지고, 관계가 많이 나쁘면 경쟁자로 서로 전투력이 줄어듭니다` },
      uiIcon('warn', 14, '', '⚠'), ` ${who}${josa(caps[caps.length - 1].name, '과', '와')} 상극 — 같은 의뢰 뒤 사이가 나빠집니다`);
  }
  // 자질·특성을 반영한 몸값 (지금 접수대 탭은 단추 값(C 기준)으로 뽑는다 — 지원자 목록이 생기면 이 값, docs/plans/2026-12-03_unit_grades_and_branch_recruit.md §2.3).
  // 낸 값·되파는 값이 아니므로 풀이를 붙이고, 좁은 화면에서 글자 중간이 꺾이지 않게 따로 한 덩어리로 둔다
  function natureCostSpan(m) {
    if (!Game.state.unitRule || !Game.isOrdinaryUnit(m) || (!m.apt && m.gv == null && m.trait === 'none')) return null;
    return el('span', { class: 'muted nowrap', title: '이 레벨·자질·특성 대원을 지원자 목록에서 뽑을 때의 고용비 (지금 접수대 탭은 단추 값으로 뽑습니다. 낸 값·되파는 값이 아닙니다)',
      text: ` · 몸값 ${Game.hireCost(m)}` });
  }

  // 단원 카드 (접수대 지원자, 단원 상세 창)
  // 고용하면 바뀌는 길드 주급 (접수대 카드): 「고용하면 주급 합계 410 → 452 (+42)」. parts = [[이름, 주급], ...] 이면 갈래마다 (신병·숙련병)
  function wageDelta(w, parts, note) {
    const W = Game.weeklyWageTotal();
    const text = parts ? parts.map(([n, x]) => `${n}: ${W} → ${W + x} (+${x})`).join(' · ') : `${W} → ${W + w} (+${w})`;
    return el('div', { class: 'small muted wage-delta', title: `지금 단원 주급 합계 ${W} — 연간 정산에 냅니다${note ? ` · ${note}` : ''}` },
      `고용하면 주급 합계 ${text}`);
  }
  // 단원 특성 칩의 마우스 도움말 (효과 + v2 판 일반 대원의 개성화 덤). 스카우팅 지원자 카드도 같은 글 (지원자는 일반 대원 — PROSPECT_TIP)
  function mercTraitTip(m, k) {
    return describeTrait(k, Game.battleMode()) + (Game.state.unitRule === 2 && Game.isOrdinaryUnit(m) && UNIT_RULES.fxText[k] && TRAITS[k].desc !== UNIT_RULES.fxText[k] ? ` · 개성화 덤: ${UNIT_RULES.fxText[k]}` : '');
  }
  // Q69: 펼친 카드·단원 상세에서 아는 특성마다 「철벽: 방어 +20%」 한 줄 (칩의 title 과 같은 글). 숨은 「?」 특성은 넣지 않는다. 접힌 목록 줄에는 쓰지 않는다
  function traitFxLines(pairs) {
    if (!pairs.length) return null;
    return el('ul', { class: 'small trait-fx' }, pairs.map(([k, text]) => el('li', {},
      el('span', { class: `trait-fx-name ${typeof UNIT_RULES !== 'undefined' && UNIT_RULES.traitCat[k] ? `trait-${UNIT_RULES.traitCat[k]}` : ''}`, text: TRAITS[k].name }), `: ${text}`)));
  }
  function mercCard(m, opts = {}) {
    const co = m.companyId != null && Game.company(m.companyId);
    const statMax = Math.max(40, Math.round(m.level * 4.2)), hpMax = Math.max(90, m.level * 12);
    return el('div', { class: `card merc-card ${m.status} ${m.hero ? 'hero' : ''} ${Game.isCaptain(m) ? 'captain' : ''}` },
      el('div', { class: 'card-head' },
        el('div', { class: 'portrait-wrap' }, artPortrait(Art.idOf.merc(m), m.look)),
        el('div', { class: 'card-title' },
          el('div', { class: 'name' }, m.name, el('span', { class: 'lv', text: ` Lv. ${m.level}` })),
          el('div', { class: 'sub' }, roleBadge(m), ' ', aideBadge(m), aideBadge(m) ? ' ' : null, el('span', { class: `cls cls-${m.cls} ${m.adv || m.cap ? 'adv' : ''}`, text: Game.className(m) }), ' ',
            ...Game.traitsOf(m).map((k, i) => [i ? ' ' : null, el('span', { class: `trait ${TRAITS[k].unique ? 'unique' : ''} ${typeof UNIT_RULES !== 'undefined' && UNIT_RULES.traitCat[k] && Game.state.unitRule === 2 ? `trait-${UNIT_RULES.traitCat[k]}` : ''}`,
              title: mercTraitTip(m, k) }, traitIcon(k, 14), TRAITS[k].name)]).flat(),
            aptBadge(m) ? ' ' : null, aptBadge(m)),
          opts.recruit ? null : el('div', { class: 'row-inline small' }, statusLabel(m), co ? el('span', { class: 'muted', text: co.name }) : el('span', { class: 'muted', text: '예비 인원' })))),
      opts.traitFx ? traitFxLines(Game.traitsOf(m).map((k) => [k, mercTraitTip(m, k)])) : null,   // Q69: 단원 상세 — 특성 효과를 보이는 글로 (폰에는 title 이 없다)
      heroLine(m),
      m.elite ? el('div', { class: 'hero-line' }, factionFlag(m.elite, 1), el('span', { class: 'hero-title', text: ` ${m.title}` })) : null,
      skillLine(m),
      leadBox(m),
      clashLine(m),
      opts.recruit ? null : conditionLine(m),
      el('div', { class: 'stats' },
        statBar('힘', Game.fieldStat(m, 'str'), Game.equipBonus(m, 'str'), statMax, 'f-str'),
        statBar('민첩', Game.fieldStat(m, 'dex'), Game.equipBonus(m, 'dex'), statMax, 'f-dex'),
        statBar('지력', Game.fieldStat(m, 'int'), Game.equipBonus(m, 'int'), statMax, 'f-int'),
        statBar('체력', Game.fieldStat(m, 'maxHp'), Game.equipBonus(m, 'maxHp'), hpMax, 'f-hp')),
      battleLine(m),
      opts.recruit ? null : el('div', { class: 'exp' },
        el('div', { class: 'bar thin' }, el('div', { class: 'bar-fill f-exp', style: `width:${(m.exp / Game.expToNext(m)) * 100}%` })),
        el('span', { class: Game.atCap(m) ? 'warn' : '', text: Game.atCap(m)
          ? (Game.isCaptain(m) ? `최고 레벨 ${Game.levelCap(m)}` : m.hcls ? `레벨 상한 ${Game.levelCap(m)} — ${Game.heroNextCap(m) ? '이야기를 진행해야 성장합니다' : '최고 단계'}`
            : `레벨 상한 ${Game.levelCap(m)} — ${Game.classTier(m) < 2 ? '승급해야 성장합니다' : '최고 단계'}`)
          : `경험치 ${m.exp}/${Game.expToNext(m)} · 레벨 상한 ${Game.levelCap(m)}` }),
        bankLine(m),
        parLine(m, opts)),
      opts.recruit ? null : equipRow(m),
      opts.recruit ? null : relationLine(m),
      opts.recruit ? wageDelta(Game.wage(m)) : null,
      el('div', { class: 'card-foot' },
        natureCostSpan(m) ? el('span', { class: 'muted' }, el('span', { class: 'nowrap', text: `주급 ${Game.wage(m)}` }), natureCostSpan(m))
          : el('span', { class: 'muted', text: `주급 ${Game.wage(m)}` }),
        el('div', { class: 'btns' }, opts.actions || [])));
  }

  // ───────── 스카우팅 지원자 카드 (s.scoutRule 판만, docs/plans/2026-12-07_scouting_recruit.md §4.6 ②) ─────────
  // 한 장 약 110px: 얼굴·이름·Lv·출신 / 성장률 띠·보이는 특성·「?」 / 호가·주급(약)·남은 날 / 뒷조사·영입 단추. 눌러 펼치면 띠·「?」·뒷조사 설명 한 줄과 능력치·스킬·주급 합계.
  // 폰(≤480px)은 「호가 N ·」와 작은 단추의 금화 그림을 빼 바닥 줄을 한 줄에 둔다 (영입 단추가 값을 보임 — 390·360에서 한 장 124px, css .prospect-ask)
  // 화면은 Game.prospect* (보이는 값)만 읽는다 — 진짜 gv·숨은 특성은 뒷조사 전에는 이 함수 어디에도 나오지 않는다.
  // 펼친 카드는 다시 그려도 펼친 채로 (Game.emit 마다 탭을 다시 그린다)
  const prospectOpen = new Set();
  const PROSPECT_TIP = { role: 'unit' };   // 특성 도움말용: 지원자는 고용하면 일반 대원 (mercTraitTip 의 Game.isOrdinaryUnit 이 참)
  function gradeText(i) { const g = UNIT_RULES.grades[i][0]; return el('b', { class: `gtxt g-${g}`, text: g }); }
  function prospectRow(p, opts = {}) {
    const s = Game.state, G = UNIT_RULES.grades;
    const band = Game.prospectBand(p), tr = Game.prospectTraits(p);
    const ask = Game.prospectAsk(p), wage = Game.prospectWage(p), left = Game.prospectDaysLeft(p);
    const insCost = Game.prospectInspectCost(p), full = Game.bedsUsed() >= Game.capacity();
    const vet = p.level > 1, open = prospectOpen.has(p.key);
    const cname = CLASSES[p.cls].name;
    const branch = p.mst ? `${PROMOTIONS[p.cls].find((x) => x.key === p.adv).name} → ${MASTERS[p.adv].find((x) => x.key === p.mst).name}`
      : p.adv ? PROMOTIONS[p.cls].find((x) => x.key === p.adv).name : '';
    const origin = Game.scoutRegionName(p.origin);
    const bandTitle = p.known
      ? `성장률 ${G[band.lo][0]} (${p.gv}) — 뒷조사로 확인한 값`
      : `성장률 띠 ${band.text} — 진짜 등급은 이 안에 있습니다. 뒷조사하면 한 글자로 좁혀집니다`;
    const bandChip = el('span', { class: `chip band ${p.known ? 'known' : ''}`, title: bandTitle },
      el('span', { class: 'band-k', text: '성장' }), gradeText(band.lo), band.hi !== band.lo ? '~' : null, band.hi !== band.lo ? gradeText(band.hi) : null,
      p.known ? el('span', { class: 'muted', text: `·${p.gv}` }) : null);
    const traitChips = tr.shown.map((k) => el('span', { class: `trait ${UNIT_RULES.traitCat[k] ? `trait-${UNIT_RULES.traitCat[k]}` : ''}`, title: mercTraitTip(PROSPECT_TIP, k) }, traitIcon(k, 14), TRAITS[k].name));
    for (let i = 0; i < tr.hidden; i++) traitChips.push(el('span', { class: 'trait trait-hidden', title: '숨은 특성 — 뒷조사하면 보입니다', text: '?' }));
    const caps = Game.prospectClashes(p);
    const clash = caps.length ? el('div', { class: 'small warn', title: '상극 특성끼리는 같은 의뢰에서 돌아올 때 관계가 나빠집니다 (보이는 특성만 셉니다)' },
      uiIcon('warn', 13, '', '⚠'), ` ${caps.map((c) => c.name).join('·')}${josa(caps[caps.length - 1].name, '과', '와')} 상극`) : null;
    const rival = p.rival ? el('div', { class: 'small bad prospect-rival' }, uiIcon('war', 13, '', '⚔'), ` ${p.rival.name}도 노림 · ${Math.max(0, p.rival.until - s.day + 1)}일`) : null;
    const leftChip = el('span', { class: `chip ${left <= 2 ? 'warn' : ''}`, title: `${p.until}일째까지 영입할 수 있습니다`, text: left <= 1 ? '오늘까지' : `${left}일 남음` });
    const toggle = () => { if (prospectOpen.has(p.key)) prospectOpen.delete(p.key); else prospectOpen.add(p.key); Game.emit(); };
    const btnIns = p.known ? null : el('button', { class: 'btn small guard', disabled: s.gold < insCost ? 'disabled' : null,
      title: '성장률 등급·숫자와 숨은 특성을 모두 엽니다. 호가가 실제 몸값으로 바뀝니다 (나쁘면 내려가고 좋으면 올라갑니다)',
      onclick: (e) => { e.stopPropagation(); const r = Game.scoutInspect(p.key); if (r) { UI.toast(`${r.name}: 성장률 ${G[Game.gvIndex(r.gv)][0]}(${r.gv}) · 호가 ${Game.prospectAsk(r)}`); Game.emit(); } } },
      icon('coin'), ` ${goldNum(insCost)} 뒷조사`);
    const btnHire = el('button', { class: 'btn primary small guard', disabled: full || s.gold < ask ? 'disabled' : null,
      onclick: (e) => { e.stopPropagation(); const m = Game.scoutHire(p.key); if (m) { prospectOpen.delete(p.key); Game.emit(); nudgeReserve(m); } } },   // Q67: 예비 인원 안내
      icon('coin'), ` ${goldNum(ask)} 영입`);
    let more = null;
    if (open) {
      const m = Game.prospectPreview(p), statMax = Math.max(40, Math.round(m.level * 4.2)), hpMax = Math.max(90, m.level * 12);
      more = el('div', { class: 'prospect-body' },
        // 폰에는 마우스 올림 설명(title)이 없으므로 펼친 카드에 한 줄로 (12-07 검토)
        p.known ? null : el('div', { class: 'small muted prospect-note', text: `진짜 등급은 띠 ${band.text} 안에 있고 「?」는 숨은 특성입니다. 뒷조사(${insCost})는 성장률을 한 글자로 좁히고 숨은 특성을 열어, 호가를 실제 몸값으로 바꿉니다 (오를 수도, 내릴 수도).` }),
        traitFxLines(tr.shown.map((k) => [k, mercTraitTip(PROSPECT_TIP, k)])),   // Q69: 보이는 특성의 효과 (칩 title 과 같은 글)
        el('div', { class: 'small muted', text: p.known ? '능력치 (뒷조사한 성장률)' : `능력치 — 직업 평균 (성장률 ${UNIT_RULES.ref} 기준, 진짜 값은 뒷조사 뒤)` }),
        el('div', { class: 'stats' },
          statBar('힘', m.str, 0, statMax, 'f-str'), statBar('민첩', m.dex, 0, statMax, 'f-dex'),
          statBar('지력', m.int, 0, statMax, 'f-int'), statBar('체력', m.maxHp, 0, hpMax, 'f-hp')),
        skillList(Game.skillsOf(m), { compact: true }),
        wageDelta(wage, null, p.known ? '' : '보이는 특성만 넣은 값 — 숨은 특성(탐욕·성실 등)에 따라 달라질 수 있습니다'));
    }
    return el('div', { class: `card prospect ${p.src} ${p.rival ? 'rival' : ''} ${p.known ? 'known' : ''} ${open ? 'open' : ''}` },
      el('div', { class: 'prospect-head', role: 'button', tabindex: '0', 'aria-expanded': open ? 'true' : 'false', 'data-fkey': `prospect-${p.key}`,   // Q69: 펼치고 접어 다시 그려도 이 머리로 초점
        title: open ? '접기' : '눌러서 능력치·스킬 보기', onclick: toggle,
        onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } } },
        el('div', { class: 'portrait-wrap prospect-face' }, mini({ ...p.look, adv: p.adv, master: p.mst }), el('span', { class: 'prospect-emblem' }, classEmblem(p.cls, 18))),
        el('div', { class: 'grow' },
          el('div', { class: 'prospect-name' },
            el('span', { class: `cls cls-${p.cls}`, text: cname }), ' ', el('b', { text: p.name }),
            el('span', { class: 'prospect-more', text: open ? ' ▴' : ' ▾' })),
          el('div', { class: 'small muted prospect-sub' },
            // (P2) 출처 꼬리표: 대륙 수배(다 공개) · 지부 거점 숙련병 스카우트 (본거지·신병은 없음)
            p.src === 'hunt' ? el('span', { class: 'tag src-tag hunt', title: '대륙 수배 — 성장률을 두 번 굴려 좋은 쪽 · 처음부터 다 공개', text: '대륙 수배' })
              : p.src === 'send' && p.site && p.site !== 'home' ? el('span', { class: 'tag src-tag', title: `${Game.scoutRegionName(Game.scoutSiteRegion(p.site))} 지부 숙련병 스카우트`, text: '지부' }) : null,
            `Lv.${p.level} ${p.birthYear == null ? '' : (Game.state.day - p.birthYear) + '세 · '}${vet ? '숙련' : '신병'}${origin ? ` · ${origin}` : ''}${branch ? ` · ${branch}` : ''}`),
          el('div', { class: 'prospect-chips' }, bandChip, ...traitChips))),
      clash, rival,
      el('div', { class: 'prospect-foot' },
        el('div', { class: 'prospect-price small' },
          el('span', { class: 'nowrap prospect-ask' }, '호가 ', el('b', { class: 'gold', text: goldNum(ask) }), ' · '),
          el('span', { class: 'muted nowrap', title: p.known ? '실제 주급' : '보이는 특성만으로 셈한 주급 — 영입하면 실제 주급이 됩니다', text: `주급 ${p.known ? '' : '약 '}${wage}` }),
          ' ', leftChip),
        el('div', { class: 'btns' }, btnIns, btnHire)),
      more);
  }

  // Q104·Q106: 가정한 변화 뒤의 다음 정산 — Game.paydayForecast 를 그대로 읽는다. change(s) 는 상태를 잠깐 바꾸고 되돌릴 함수를 돌려준다
  //  (저장·알림·난수·화면 갱신 없음, 끝나면 바로 되돌림). gold0: 그 변화 뒤 금고
  function forecastIf(change, gold0) {
    const undo = change ? change(Game.state) : null;
    try { return Game.paydayForecast(undefined, gold0); } finally { if (undo) undo(); }
  }
  // 정산에서 떠날 이 (스태프 → 대기 중 외부 용병단 → 집에 있는 단원, weeklyPayday 순서) 가운데 before 에는 없던 이름
  const payLeaverNames = (F) => [...F.staffLeave.map((n) => `스태프 ${n}`), ...F.extLeave.map((n) => `외부 「${n}」`), ...F.mercLeave.map((n) => `단원 ${n}`)];
  function newLeavers(before, after) { const had = new Set(payLeaverNames(before)); return payLeaverNames(after).filter((n) => !had.has(n)); }

  // ───────── 길드 스태프 카드 (s.staff 판만, docs/plans/2026-12-07_scouting_recruit.md §5.6 ②, P1.5) ─────────
  // 지원자 압축 카드 꼴, 약 90px: [얼굴 + 시설 그림] 「사범 도린 · 훈련장 · 발렌 출신」 / 등급 띠 + 효과 / 「계약 500 · 주급 50–200 · 5일 남음」 [뒷조사] [훈련장에 고용].
  // 교체면 맨 위 「지금: 사범 보라(견습) → 견습~숙련」. 시설 0단계면 고용이 꺼지고 「훈련장을 지으면 고용할 수 있습니다」. 화면은 Game.staff* (보이는 값)만 읽는다 — 진짜 등급은 뒷조사 전에는 띠뿐
  function staffRow(c) {
    const s = Game.state, R = STAFF_ROLES[c.role], fac = FACILITIES[R.fac].name;
    const band = Game.staffBand(c), ask = Game.staffAsk(c), wr = Game.staffWageRange(c), left = Game.staffDaysLeft(c);
    const insCost = Game.staffInspectCost(c), cur = Game.staffCurrent(c.role), open = Game.staffSeatOpen(c.role);
    const origin = Game.scoutRegionName(c.origin);
    const known = c.known || c.lo === c.hi;
    const bandChip = el('span', { class: `chip band staff-band ${known ? 'known' : ''}`,
      title: known ? `${band.text} — 정확한 등급` : `등급 띠 ${band.text} — 진짜 등급은 이 안에 있습니다. 뒷조사하면 하나로 좁혀지고 계약금·주급이 정확해집니다` }, band.text);
    const leftChip = el('span', { class: `chip ${left <= 2 ? 'warn' : ''}`, title: `${c.until}일째까지 고용할 수 있습니다`, text: left <= 1 ? '오늘까지' : `${left}일 남음` });
    const btnIns = known ? null : el('button', { class: 'btn small guard', disabled: s.gold < insCost ? 'disabled' : null,
      title: '등급을 하나로 좁혀 계약금·주급을 정확한 값으로 바꿉니다',
      onclick: () => { const r = Game.staffInspect(c.key); if (r) { UI.toast(`${R.name} ${r.name}: ${STAFF_GRADES[r.g]} · 계약금 ${Game.staffAsk(r)}`); Game.emit(); } } },
      icon('coin'), ` ${goldNum(insCost)} 뒷조사`);
    const hire = () => { if (Game.scoutHireStaff(c.key)) Game.emit(); };
    // Q106·L22: 고용·교체 확인 창 — 계약 뒤 금고, 다음 정산의 실제 지출·정산 뒤 금고(Game.paydayForecast — HUD 「정산 예정」 풀이와 같은 계산),
    // 이 고용으로 새로 떠날 이 (스태프·외부·단원 이름). 띠면 주급 최대값으로 잰다 (진짜 등급은 뒷조사 전에 보이지 않으므로). 읽기만 — 고용 규칙은 그대로
    const hireForecast = () => {
      const g = goldNum, left = s.gold - ask, wage = wr.hi;
      const before = Game.paydayForecast(undefined, s.gold);
      const after = forecastIf((st) => { const old = st.staff; st.staff = { ...old, [c.role]: { name: c.name, wage } }; return () => { st.staff = old; }; }, left);
      const fresh = newLeavers(before, after);
      return [el('p', { class: 'small muted', text: `계약 뒤 금고 ${g(left)}금 · 다음 정산(${Game.payWait()} 뒤) 실제 지출 ${g(after.deduct)}금 · 정산 뒤 ${after.after < 0 ? `금고 적자 ${g(-after.after)}금` : `${g(after.after)}금`} (지금 기준${wr.lo === wr.hi ? '' : `, 주급 ${wage} 기준`})` }),
        fresh.length ? el('p', { class: 'small bad', text: `이 고용으로 다음 정산에 새로 떠남: ${fresh.join(' · ')}` }) : null,
        // UIB2 (Q123 #1): 이 고용으로 정산 뒤 빚이 한도를 넘게 될 때만 (Game.paydayForecast bankrupt — 파산 판정과 같은 식)
        after.bankrupt && !before.bankrupt ? el('p', { class: 'small bad pay-ruin', text: `이 고용 뒤 다음 정산에서 빚이 한도를 넘어 파산합니다 (지금 기준${wr.lo === wr.hi ? '' : `, 주급 ${wage} 기준`}).` }) : null];
    };
    const wageText = wr.lo === wr.hi ? `${wr.lo}` : `${wr.lo}–${wr.hi}`;
    // 띠 끝이 지금 사람 등급 이하면 바꿔도 나아지지 않는다: 단추를 보통 단추로, 교체 줄에 한마디 (배지에서도 빠짐 — Game.staffCardUp)
    const flat = cur && !Game.staffCardUp(c);
    // D48: 새 사람의 등급이 하나로 정해져(뒷조사 뒤·한 등급 카드) 지금 사람과 같고 주급도 같으면 — 효과는 등급으로만 정해진다 (Game.staffFx)
    const same = cur && band.lo === band.hi && band.lo === cur.g && wr.lo === cur.wage;
    const btnHire = el('button', { class: `btn ${flat ? '' : 'primary '}small guard`, disabled: !open || s.gold < ask ? 'disabled' : null,
      title: cur ? `${R.name} ${cur.name}(${STAFF_GRADES[cur.g]})${josa(STAFF_GRADES[cur.g], '은', '는')} 자리를 내주고 떠납니다 (계약금은 돌려받지 못함)` : `${fac}에 ${R.name}${josa(R.name, '으로', '로')} 고용`,
      // L13: 교체 확인 창에 계약금과 주급 전후를 다시 적는다 (카드의 「계약 · 주급」과 같은 값)
      onclick: () => (cur ? confirmBox(`${fac} ${R.name} ${Game.staffName(c.role, cur.name)}(${STAFF_GRADES[cur.g]}) 대신 ${c.name}(${band.text})${josa(c.name, '을', '를')} 고용할까요? 계약금 ${goldNum(ask)}금을 지금 내고, 주급은 ${goldNum(cur.wage)}금 → ${wageText}금입니다.${same ? ' 지금과 효과·주급 같음.' : ''} ${cur.name}${josa(cur.name, '은', '는')} 떠나고 계약금은 돌려받지 못합니다.`, hire, hireForecast())
        : confirmBox(`${fac}에 ${R.name} ${c.name}(${band.text})${josa(c.name, '을', '를')} 고용할까요? 계약금 ${goldNum(ask)}금을 지금 내고, 주급은 ${wageText}금입니다.`, hire, hireForecast())) },
      icon('coin'), ` ${goldNum(ask)} `, el('span', { class: 'staff-hire-at', text: `${fac}에 ` }), cur ? '교체' : '고용');
    return el('div', { class: `card prospect staff-card ${c.from} ${known ? 'known' : ''}`, 'data-role': c.role },   // L22·Q106: 시설 「접수대 보고서에서 찾기」가 이 역할 카드로
      cur ? el('div', { class: 'small staff-swap' }, el('span', { class: 'muted', text: '지금: ' }), `${R.name} ${Game.staffName(c.role, cur.name)}(${STAFF_GRADES[cur.g]}) → `, el('b', { text: band.text }),
        flat ? el('span', { class: 'muted', text: band.hi === cur.g ? ' · 지금과 같은 등급 — 바꿔도 효과 그대로' : ' · 지금보다 낮은 등급' }) : null) : null,
      el('div', { class: 'prospect-head staff-head' },
        el('div', { class: 'portrait-wrap prospect-face' }, mini(c.look), el('span', { class: 'prospect-emblem' }, facilityIcon(R.fac, 22))),
        el('div', { class: 'grow' },
          el('div', { class: 'prospect-name' }, el('span', { class: 'staff-role', text: R.name }), ' ', el('b', { text: c.name }),
            el('span', { class: 'small muted', text: ` · ${c.role === 'merchant' ? `${c.name} 상단 · ` : ''}${fac}${origin ? ` · ${origin} 출신` : ''}` })),
          el('div', { class: 'prospect-chips' }, bandChip, leftChip,
            // (P2) 거점 지역 특기 역할 (§7.3, 무게 ×3) · 대륙 수배 카드 · 명인만의 덤 (접수원 스카우트 +1 · 전속상인 상점 등급 +1)
            c.from === 'hunt' ? el('span', { class: 'tag src-tag hunt', text: '대륙 수배' }) : null,
            c.site && c.site !== 'hunt' && Game.scoutSiteInfo(c.site).staffRole === c.role ? el('span', { class: 'tag src-tag spec', title: `${Game.scoutRegionName(Game.scoutSiteRegion(c.site))} 거점은 ${R.name} 후보가 잦습니다`, text: `${Game.scoutRegionName(Game.scoutSiteRegion(c.site))} 특기` }) : null))),
      // 효과 글은 얼굴 칸 아래까지 전체 폭 (360px 에서도 한두 줄)
      el('div', { class: 'small staff-fx-text', text: Game.staffCardText(c) }),
      open ? null : el('div', { class: 'small warn', text: `${fac}${josa(fac, '을', '를')} 지으면 고용할 수 있습니다` }),
      el('div', { class: 'prospect-foot' },
        el('div', { class: 'prospect-price small' },
          el('span', { class: 'nowrap prospect-ask' }, '계약 ', el('b', { class: 'gold', text: goldNum(ask) }), ' · '),
          // L22: 먼저 떼어 두는 미룬 주급은 일반 단원 몫만 — 대장의 미룬 주급은 스태프 주급 뒤 (js/game.js weeklyPayday 의 staffPayday(total − capBack) · js/scout.js staffPayday)
          el('span', { class: 'muted nowrap', title: '주 1번 정산에서 단원 주급·유지비·일반 단원의 미룬 주급을 떼고 남은 금화로 냅니다. 대장에게 미룬 주급은 그 뒤입니다. 못 받으면 빚 없이 떠납니다', text: `주급 ${wageText}` })),
        el('div', { class: 'btns' }, btnIns, btnHire)));
  }

  // ───────── 단원 상세 ─────────
  function careerBook(m, archived = false) {
    const events = archived ? (Array.isArray(m.career) ? m.career : []) : Game.careerOf(m);
    const j = m.journey;
    const title = archived ? m.day + (Game.yearTurns?'년 · ':'일차 · ') + m.end + (m.duty ? ' · ' + m.duty : '') + (m.age == null ? '' : ' 당시 ' + m.age + '세') + ' · ' + m.name + ' (' + m.job + ' Lv.' + m.level + ')' : '개인 일대기';
    return el('details', { class: 'career-book' },
      el('summary', { text: title + ' · 출격 ' + m.quests + '회' }),
      j ? el('div',{class:'small',text:j.home+' 출신 · '+j.goal+' '+(j.done?j.done+'년 달성':j.progress+'/'+j.need+' · 달성 시 사기 +12')}) : null,
      Game.yearTurns&&!archived&&Game.isOrdinaryUnit(m)?el('div',{class:'small',text:Game.sagaBio(m).info.slice(0,2).join(' · ')}):null,
      j?.vow&&!archived?el('div',{class:'small',text:Game.vowText(j.vow)}):null,
      j?.endings?.map(x=>el('div',{class:'small good',text:x.year+'년 · '+x.title+(x.name?' · '+x.name:'')}))||null,
      m.afterLife&&!m.directed?el('div',{class:'small',text:'은퇴 후 · '+Game.alumniPaths[m.afterLife.key][0]+(m.afterLife.done?' · '+m.afterLife.done+'년 결실':'')}):null,
      j?.grudge ? el('div',{class:'small warn',text:j.grudge.name+'의 원한 · '+PROVINCES[j.grudge.province].name+'에서 승리 시 사기 +10'}) : null,
      m.after ? el('div',{class:'small',text:m.after}) : null,
      archived && j?.title ? el('div',{class:'small good',text:j.title+' · '+Game.taleOf(m)[j.route][1]}) : null,
      archived && m.successor ? el('div', { text: (m.successor.formal == null ? '직업 후계자' : m.successor.formal ? '정식 승계' : '교본 승계') + ' · ' + m.successor.name }) : null,
      archived && !m.successor && m.heir ? el('div', { text: '정식 지명 · ' + m.heir.name + ' (' + m.heir.policy + ' 우선)' }) : null,
      archived && Game.manualCount(m) ? el('div', { text: m.job + ' 교본 1권 · 같은 계열의 정식 부관 상세에서 사용' }) : null,
      events.length ? el('ol', {}, events.map((e) => el('li', {}, el('strong', { text: e.day + (Game.yearTurns?'년':'일차') }), ' ' + e.text)))
        : el('p', { class: 'small muted', text: '다음 이정표부터 기록합니다.' }));
  }

  function bondBook(m) {
    if (!Game.yearTurns) return null;
    const peers = Game.state.mercs.filter(x => x !== m).sort((a, b) => Game.rel(m, b) - Game.rel(m, a));
    return el('details', { class: 'career-book bond-book' },
      el('summary', { text: '단원 관계 및 면담 · 맹우 ' + peers.filter(x => Game.rel(m, x) >= 60).length + '명' }),
      el('p', { class: 'small muted', text: '예비 인원까지 포함해 정예 출신 세력이 하나 늘 때마다 길드 전원의 전력이 5%씩 감소하고, 서로 다른 세력 정예끼리 매년 친밀도가 5씩 감소합니다. 함께 출격하면 전우(30 이상) 한 명당 전력 +8%로 최대 두 명까지 적용됩니다. 맹우(60 이상)가 있으면 추가 +4%를 한 번 받습니다. 불화(−20 이하)는 한 명마다 전력이 10%씩 감소합니다.' }),
      el('p', { class: 'small', text: '길드 전체에서 매년 한 쌍만 면담할 수 있습니다. 비용은 20금입니다.' }),
      ...peers.map(x => {
        const score = Game.rel(m, x), block = Game.talkBlock(m, x);
        const gain = Math.min(100 - score, score < 0 ? 25 : 15);
        return el('div', { class: 'row-inline' },
          el('span', { class: score < 0 ? 'bad' : score >= 30 ? 'good' : '', text: x.name + ' · ' + Game.bondTier(score) + ' ' + signed(score) + (Game.traitsClash(m, x) ? ' · 성격 충돌' : '') }),
          el('button', { class: 'btn small guard', disabled: block ? 'disabled' : null,
            text: block || (score < 0 ? '중재' : '면담') + ' +' + gain + ' · 20금',
            onclick: () => {
              if (Game.guildTalk(m, x)) {
                openMerc(m.id);
                const book = document.querySelector('.merc-detail .bond-book');
                if (book) book.open = true;
              }
            } }));
      }));
  }

  function accountsView(a) {
    const delta = a.closing - a.opening;
    const line = (label, value, cls = '') => el('div', { class: 'row-inline' },
      el('strong', { text: label }), el('span', { class: cls, text: value }));
    return el('section', { class: 'annual-accounts' },
      a.partial ? el('p', { class: 'muted small', text: '기존 저장을 불러온 시점부터 집계했습니다.' }) : null,
      line('금고', goldNum(a.opening) + ' → ' + goldNum(a.closing) + '금 (' + signedGold(delta) + ')', delta < 0 ? 'bad' : 'good'),
      line('의뢰 실수령', signedGold(a.reward) + '금'),
      line('급여·유지비 지급', signedGold((a.rent || 0)+(a.admin||0)-a.payroll) + '금'),
      a.admin ? line('지부 운영·행정비',signedGold(-a.admin)+'금') : null,
      a.discount ? line('지역 수요에 따른 수주가 감소분 (보수에 반영)',goldNum(a.discount)+'금') : null,
      a.rent != null ? line('회관 임대료 (후원 적용)', signedGold(-a.rent) + '금') : null,
      a.rent != null ? el('div', { class: 'small muted', text: '첫 5년은 무료입니다. 6년 차부터 연 10금씩 최대 60금까지 오릅니다. 누적 의뢰 완수 1건당 매년 5금씩 최대 40금을 후원받습니다.' }) : null,
      a.expedition ? line('원정비', signedGold(-a.expedition)+'금') : null,
      a.development ? line('합동 훈련·주문 제작', signedGold(-a.development)+'금') : null,
      a.director?line('단장 지시',signedGold(-a.director)+'금'):null,
      a.supply?line('재앙 전선 보급',signedGold(-a.supply)+'금'):null,
      a.postSpend?line('거점 증축',signedGold(-a.postSpend)+'금'):null,
      line('기타 수입·지출 합계', signedGold(a.other+(a.director||0)+(a.supply||0)+(a.expedition||0)+(a.development||0)+(a.postSpend||0)) + '금'),
      a.unpaid ? line('미지급 급여', goldNum(a.unpaid) + '금', 'warn') : null,
      el('hr'),
      line('의뢰', '성공 ' + a.completed + '건 · 실패 ' + a.failed + '건 · 명성 ' + signed(a.repChange)),
      line('경쟁 용병단', a.wins + '승 ' + a.losses + '패'),
      line('단원', a.roster + ' → ' + a.remaining + '명 · 입단 ' + a.joined + '명 · 기타 이탈 ' + (a.left - a.fallen.length - a.retired.length) + '명'),
      line('은퇴', a.retired.join(', ') || '없음'),
      line('전사', a.fallen.join(', ') || '없음', a.fallen.length ? 'bad' : ''),
      a.bonds.length ? el('details', { class: 'career-book' }, el('summary', { text: '관계 변화 ' + a.bonds.length + '건' }),
        ...a.bonds.map(text => el('div', { class: 'small', text }))) : null);
  }

  const doctrines = {
    rush: ['돌격', '적 후열을 압박합니다. 전열이 후열보다 적으면 대형을 다시 잡느라 다음 행동이 늦어집니다.'],
    guard: ['호위', '후열을 위협하는 적에게 빠르게 반격합니다. 지킬 후열이 없는 근접 부대는 대응이 늦어집니다.'],
    focus: ['집중 공격', '대장의 표적과 빈사 상태의 적을 노립니다. 아군과 같은 적을 공격할 수 있으면 다음 공격이 빨라집니다.'],
    careful: ['신중', '사격 거리를 넓히고 기회를 기다립니다. 체력이 절반 아래로 떨어지면 더 빠르게 대응합니다.']
  };
  function tacticsPanel(m) {
    if (!Game.battleMode()) return null;
    const t = Game.tacticsOf(m), [name, desc] = doctrines[t.style];
    const order = Game.orderAcceptance(m);
    const command = order ? doctrines[Game.tacticsOf(order.leader).style][0] : null;
    const changes = t.changes.map(([k,v]) => TRAITS[k].name + ' ' + (v > 0 ? '+' : '') + v + '%p');
    if (t.crest) changes.push('유산 문양 +'+t.crest+'%p');
    return el('details', { class: 'career-book tactics' },
      el('summary', { text: name + ' · 숙련도 ' + t.skill + '/' + t.cap + ' · 전술 판단 ' + t.chance + '%' }),
      el('p', { class: 'small', text: (m.taughtStyle ? m.mentorName + '에게 전수받은 성향 · ' : m.bookStyle ? m.bookSource + ' 교본 · ' : '') + desc }),
      el('div', { class: 'small', text: '잠재력 ' + t.potential + ' · 숙련도 상한 ' + t.cap + ' · 최대 판단 성공률 ' + t.maxChance + '%' }),
      el('div', { class: 'small', text: '레벨당 숙련도 +5 · ' +
        (t.skill === t.cap ? '상한 도달' : 'Lv.' + t.capLevel + '에 상한 도달') +
        ' · 기본 판단 ' + t.base + '%' + (changes.length ? ' · ' + changes.join(' · ') : '') }),
      order ? el('div', { class: 'small', text: order.leader.name + '의 ' + command + ' 지시 · 수용도 ' + order.chance +
        '% (기본 45% · 친밀도 ' + signed(order.bond) + '%p · 결속 ' + signed(order.cohesion) + '%p · 특성 ' + signed(order.traits) + '%p)' })
        : el('div', { class: 'small', text: Game.isCaptain(m) ? '판단에 성공하면 부대에 ' + name + ' 지시를 내립니다.' : '대장이 없으면 본인 성향에 따릅니다.' }),
      el('div', { class: 'small muted', text: '보스 특기를 읽으면 피해가 40% 줄고 직후 2초간 반격 피해가 35% 늘어납니다. 여러 부대가 출전하면 판단 확률이 가장 높은 대장이 합동 지휘합니다.' }),
      el('div', { class: 'small muted', text: '2초마다 개인 판단과 지시 수용(10~95%)을 따로 판정합니다. 판단에 실패하면 다음 행동 준비가 5% 늦어지고, 성공하면 불리한 전술로 인한 지연이 절반으로 줄어듭니다.' }),
      el('div', { class: 'small muted', text: '전열보다 후열이 많으면 사격과 치유 준비가 16% 늦어집니다. 사격할 적이 있으면 도발을 제외하고 사거리 밖 적을 쫓지 않습니다.' }));
  }

  function heirPanel(m) {
    const plan = Game.heirPlan(m);
    if (!plan) return null;
    const h = plan.heir;
    return el('section', { class: 'career-book' },
      el('strong', { text: '후계자 선정 · ' + plan.policy + ' 우선' }),
      el('div', { class: 'small', text: h ? '현재 1순위 ' + h.name + ' · 친밀도 ' + h.bond + ' · 잠재력 ' + h.potential + ' · 전투력 ' + h.strength
        : '후보 없음 · 지금 떠나면 ' + Game.className(m) + ' 교본 1권을 남깁니다.' }),
      el('div', { class: 'small muted', text: CLASSES[m.cls].name + ' 계열 정식 부관 출신 · 친밀도 30 이상' +
        (CAPTAIN_CLASSES[m.cap || m.legacy] ? ' · 대장 승진 요건 충족' : '') +
        ' · 둘 다 대기 중이면 매년 후계 수업으로 친밀도 +5. 은퇴·전사 시 지명이 확정됩니다.' }));
  }

  function lineagePanel(m) {
    if (m.cap || m.hero) {
      const stages = [0, 1, 2];
      return el('details', { class: 'career-book' },
        el('summary', { text: '연령별 초상 · ' + m.name }),
        el('div', { class: 'row-inline' }, ...stages.map(stage =>
          el('div', { class: 'small muted' },
            veteranPortrait(Art.img(Art.idOf.merc(m), 'portrait art-portrait'), m.cap || m.hero, stage),
            el('div', { text: ['기본', '40세부터', '55세부터'][stage] })))));
    }
    if (m.legacy) return el('p', { class: 'good small', text: m.mentorName + (m.formalHeir == null ? '의 후계자' : m.formalHeir ? '의 정식 후계자' : '의 교본으로 승계') + ' · ' + Game.className(m) +
      (m.legacyTrait ? ' · 전수 특성 ' + TRAITS[m.legacyTrait].name : '') });
    if (!m.officer) return null;
    const entries = (Game.state.alumni || []).map((a, i) => {
      const key = Game.legacyOf(a), job = CAPTAIN_CLASSES[key] || HERO_CLASSES[key];
      if (!job || job.style !== m.cls || a.successor) return null;
      const block = Game.successionBlock(m, a);
      const promote = CAPTAIN_CLASSES[key] && !Game.isCaptain(m);
      const reserve = promote && m.companyId && Game.leader(Game.company(m.companyId));
      const preview = { ...m.look, legacy: key };
      const benefit = a.heir ? '정식 지명 · ' + a.heir.name + ' (' + a.heir.policy + ' 우선) · 잠재력 ' + a.heir.potential + ' → ' + Math.min(120, a.heir.potential + 8) +
        (Game.battleMode() ? ' · 숙련도 상한 ' + Game.masteryCap(a.heir.potential) + ' → ' + Game.masteryCap(a.heir.potential + 8) : '') +
        (a.style && Game.battleMode() ? ' · ' + doctrines[a.style][0] + ' 전술 전수' : '') +
        (a.trait && a.heir.id === m.id && !Game.hasTrait(m, a.trait) ? ' · ' + TRAITS[a.trait].name + ' 전수' : '') : '교본 ' + Game.manualCount(a) + '권 · 사용 시 1권 소모, 추가 전수 없음';
      return el('div', { class: 'career-book' },
        el('div', { class: 'row-inline' }, shadowPortrait(preview, 'portrait'),
          el('strong', { text: a.name + ' · ' + job.name })),
        el('p', { class: 'small', text: (job.aideActs || job.acts).map(x => x.name).join(' · ') + ' · ' + (job.lead?.name || job.skill) }),
        el('div', { class: 'small good', text: benefit }),
        el('button', { class: 'btn small guard succeed', disabled: block ? 'disabled' : null,
          text: (promote ? '대장 승진 및 ' : '') + (a.heir ? '정식 승계' : '교본 사용'),
          onclick: () => confirmBox(benefit + ' · ' + m.name + '의 ' + Game.className(m) + ' 직업을 ' + job.name + ' 직업으로 교체할까요? ' +
            '기존 직업 기술과 성장 방식이 바뀝니다. 개인 이야기와 전용 장비는 물려받지 않습니다. 한 번만 선택할 수 있습니다.' +
            (reserve ? ' 승진 후 예비로 이동합니다.' : ''), () => { if (Game.succeed(m.id, i)) openMerc(m.id); }) }),
        a.heir?.id === m.id ? el('button', { class: 'btn small guard decline-heir', text: '지명 포기',
          onclick: () => confirmBox('정식 승계를 포기하고 ' + job.name + ' 교본 1권을 남길까요? 잠재력과 특성 전수 기회가 사라집니다. 되돌릴 수 없습니다.',
            () => { if (Game.declineHeir(m.id, a)) openMerc(m.id); }) }) : null,
        block ? el('span', { class: 'small muted', text: ' ' + block }) : null);
    }).filter(Boolean);
    return el('section', { class: 'career-book' }, el('strong', { text: CLASSES[m.cls].name + ' 계열 고유직업 계승' }),
      ...(entries.length ? entries : [el('p', { class: 'small muted', text: '은퇴·전사한 같은 계열의 대장이나 특별 용병이 남긴 직업이 없습니다.' })]));
  }

  function officerPanel(m) {
    if (!Game.yearTurns || !Game.canAge(m)) return null;
    const captain = Game.isCaptain(m), qualified = Game.hasAideKit(m), c = Game.company(m.companyId);
    const block = Game.officerBlock(m, qualified);
    const reserve = qualified && c && Game.leader(c);
    const action = qualified ? '대장 승진' : '정식 부관 임명';
    const duty = Game.retiredDuty(m);
    const benefit = duty === '고문' ? '대장이 출격한 모든 용병단 전력 +2% (중복 없음)'
      : duty === '전문 교관' ? CLASSES[m.cls].name + ' 계열 신입 경험치 +30% (4년, 중복 없음)' : '신입 경험치 +20% (4년, 최근 3명)';
    return el('section', { class: 'career-book officer-panel' },
      el('strong', { text: captain ? '용병대장' : qualified ? '정식 부관 자격' : '부관 후보' }),
      el('div', { class: 'small', text: captain ? '지휘 출격 ' + (m.commandRuns || 0) + '회 · 3회마다 전력 +1% (현재 +' + Game.commandExperience(m) + '%, 최대 10%)'
        : '출격 ' + m.quests + '회 · 정식 부관 출격 ' + (m.aideRuns || 0) + '회' }),
      tacticsPanel(m),
      heirPanel(m),
      lineagePanel(m),
      c && (captain || Game.isAide(m)) ? el('div', { class: 'small muted', text: '대장과 정식 부관 동반 시 전우 +3%, 맹우 +5% · 현재 +' + Game.liaisonBonus(c) + '%' }) : null,
      !captain ? el('button', { class: 'btn small guard', disabled: block ? 'disabled' : null, text: action,
        onclick: () => confirmBox(m.name + ' · ' + action + '을 진행할까요? ' +
          (!qualified ? '기존 직업을 유지하고 부관 자리에 배치됩니다.' : reserve ? '기존 대장은 남고 새 대장은 예비로 이동합니다. 빈 대장 자리에 배치하세요.' : '현재 용병단의 지휘권을 맡습니다.'),
          () => { if (Game.advanceOfficer(m.id, qualified)) openMerc(m.id); }) }) : null,
      !captain && block ? el('span', { class: 'small muted', text: ' ' + block }) : null,
      el('p', { class: 'small muted', text: '은퇴 후 ' + duty + ' · ' + benefit }));
  }

  function openMerc(mercId) {
    const s = Game.state;
    const m = s.mercs.find((x) => x.id === mercId);
    if (!m) return closeModal();
    const actions = [];
    if (m.status === 'injured') {
      // D51 A2: 약초는 부상량을 3 깎는다 (Game.useHerb) — 복귀 예정일은 같은 하루 회복 식(Game.injuryBackDay)으로 앞뒤를 셈 (화면만)
      const herbBack = Game.injuryBackDay({ ...m, injury: m.injury - 3 }), nowBack = Game.injuryBackDay(m);
      const herbTip = `부상량 −3 (지금 ${Math.ceil(m.injury)} → ${Math.max(0, Math.ceil(m.injury - 3))})${m.injury <= 3 ? ' · 바로 복귀' : herbBack && nowBack ? ` · 복귀 예정 ${nowBack}일차 → ${herbBack}일차` : ''}`;
      // UIB2 (Q123 #8): 터치에서는 단추 풀이(title)를 누르기 전에 볼 수 없다 — 복귀일 앞뒤를 단추 줄 위에 보이게 (약초 0개여도: 살지 말지 보려고).
      //  단추 줄 맨 앞에 두어 한 줄을 다 차지하고(css .btns .herb-eff) 단추들은 그 아래 한 줄로 남는다
      const herbEff = m.injury <= 3 ? '약초를 쓰면 바로 복귀' : !nowBack || !herbBack ? null
        : herbBack < nowBack ? `약초를 쓰면 복귀 ${nowBack}일차 → ${herbBack}일차` : `약초를 써도 복귀일 그대로 (${nowBack}일차)`;
      if (herbEff && nowBack) actions.push(el('span', { class: 'small muted herb-eff', text: herbEff }));
      actions.push(el('button', { class: 'btn small guard', disabled: s.herbs > 0 ? null : 'disabled', title: herbTip, onclick: () => { Game.useHerb(m.id); openMerc(m.id); } },
        itemIcon('herb', 0), ` 약초 (${s.herbs})`));
    }
    if (m.status !== 'quest') {
      // Q86: 승급·직업 계통은 창만 여는 단추지만 .guard — 414 에서 아래 줄 「해고」 옆 빈 자리 탭이 위 단추로 보정되어 엉뚱한 창이 열렸다
      if (Game.canPromote(m) || Game.canMaster(m)) actions.push(el('button', { class: 'btn small primary guard', text: Game.canMaster(m) ? '최상급 승급' : '승급', onclick: () => openPromote(m.id) }));
      else if (!m.legacy && m.role !== 'captain' && !m.hcls) actions.push(el('button', { class: 'btn small guard', text: '직업 계통', onclick: () => openPromote(m.id) }));
      actions.push(el('button', { class: 'btn small', text: '장비', onclick: () => openEquip(m.id) }));
      actions.push(el('button', { class: 'btn small', text: '이동', onclick: () => openTransfer(m.id) }));
      if (!Game.retirementBlock(m)) {
        actions.push(el('button', { class: 'btn small guard', text: '명예 은퇴',
          onclick: () => confirmBox(m.name + '의 현역 생활을 마칠까요? 다시 영입할 수 없습니다. ' + (m.hero ? '남은 개인 의뢰도 종료됩니다. ' : '') + '은퇴 후 ' + Game.retiredDuty(m) + ' 역할을 맡습니다. 결속도는 유지됩니다. 장비는 창고로 돌아가고 일대기는 명부에 남습니다.', () => Game.retire(m.id)) }));
      }
      actions.push(el('button', { class: 'btn small danger guard', text: '해고',
        onclick: () => confirmBox(Game.isCaptain(m) ? `용병대장 ${m.name}${josa(m.name, '을', '를')} 내보낼까요? 대장은 단 한 명뿐인 인물이라 다시는 영입할 수 없습니다.`
          : `${m.name}${josa(m.name, '을', '를')} 해고할까요? 장착한 장비는 창고로 돌아옵니다.`, () => Game.dismiss(m.id)) }));
    }
    const card=mercCard(m,{actions,traitFx:true});
    const identity=card.querySelector('.card-head');
    const actionsBar=card.querySelector('.card-foot');
    const gear=card.querySelector('.equip-row');
    const record=el('section',{class:'service-record'},
      el('h3',{text:'복무 기록과 진로'}),
      Game.ageOf(m) != null ? el('p', { class: 'small ' + (Game.serviceWear(m) ? 'warn' : 'muted'),
        text: `${Game.ageOf(m)}세 · ` + (Game.serviceWear(m) ? '노화 · 힘·민첩·지력·체력 −' + Game.serviceWear(m) + '% (표시 수치에 반영). ' : '')
          + '50세부터 힘·민첩·지력·체력이 매년 1%p, 55세부터 매년 2%p씩 감소합니다(77세부터 최대 50%). 장비 효과는 유지됩니다.' }) : null,
      Game.apprenticeBonus(m, 'mission') ? el('p', { class: 'good small', text: '은퇴 지도진 · 의뢰·훈련 경험치 +' + Game.apprenticeBonus(m, 'mission') + '% (' + (s.apprentices[m.id].target>m.level?'사범 목표 Lv.'+s.apprentices[m.id].target+' · 연말 대기 시 개인 지도'+
          (s.apprentices[m.id].pct&&s.apprentices[m.id].until>=s.day?' · 전문 교관 +30% 포함, '+s.apprentices[m.id].until+'년까지':''):
          s.apprentices[m.id].until + (Game.yearTurns?'년까지':'일차까지'))+')' }) : null,
      Game.yearTurns ? GuildChapters.eraMember(m) : null,
      Game.yearTurns ? GuildChapters.service(Game.state.ledger?.people?.[m.id]) : null,
      Game.yearTurns ? GuildChapters.tale(m) : null,
      officerPanel(m),
      bondBook(m),
      careerBook(m),
      Game.ageOf(m) != null && Game.retirementBlock(m)
        ? el('p', { class: 'small muted', text: Game.retirementBlock(m) }) : null,
    );
    const roster=s.mercs.filter(x=>(x.companyId??null)===(m.companyId??null));
    const pos=roster.indexOf(m);
    const sibling=(step,label)=>el('button',{class:'btn small',text:label,onclick:()=>openMerc(roster[(pos+step+roster.length)%roster.length].id)});
    openModal(el('div',{class:'merc-detail dossier'},
      el('div',{class:'folio-title'},el('h2',{text:'단원 명부 · '+m.name}),
        roster.length>1?el('div',{class:'row-inline'},sibling(-1,'‹ 이전'),el('span',{class:'small',text:(pos+1)+' / '+roster.length}),sibling(1,'다음 ›')):null),
      el('div',{class:'identity-strip'},identity,el('div',{class:'gear-mini'},gear,el('span',{class:'small',text:'장착 '+Object.values(m.equip).filter(Boolean).length+' / '+(m.equip.sig?4:3)}))),
      actionsBar,
      el('div',{class:'folio-columns'},el('section',{class:'combat-file'},el('h3',{text:'능력과 전투 기술'}),card),record),
      el('div', { class: 'modal-actions' }, el('button', { class: 'btn primary', text: '닫기', onclick: closeModal }))));
  }

  // 배속 이동
  function openTransfer(mercId) {
    const m = Game.state.mercs.find((x) => x.id === mercId);
    if (!m) return;
    const cap0 = Game.isCaptain(m);
    const rows = Game.ownCompanies().map((c) => {
      const here = m.companyId === c.id;
      const why = Game.slotProblem(m, c);
      const cap = Game.captainOf(c), aide = Game.aideOf(c);
      const btn = (slot, label) => {
        const no = c.missionId || (here ? (slot === 'aide' ? Game.isAide(m, c) : !Game.isAide(m, c)) || (slot === 'member' && Game.slotProblem(m, c, 'member'))
          : Game.slotProblem(m, c, slot));
        return el('button', { class: 'btn small guard', disabled: no ? 'disabled' : null, onclick: () => { Game.assign(m.id, c.id, slot); closeModal(); } }, label);
      };
      return el('div', { class: 'row' }, companyFlag(c),
        el('div', { class: 'grow' }, el('div', { text: `${c.name}${here ? ' (현재 소속)' : ''}` }),
          el('div', { class: `small ${why && !here ? 'bad' : 'muted'}`, text: why && !here ? why : `대장 ${cap ? cap.name : '없음'} · 부관 ${aide ? `${aide.name}${Game.hasAideKit(aide) ? '' : '(대리)'}` : '없음'} · 대원 ${Game.unitsOf(c).length}/${Game.unitSlots()} · 결속도 ${Math.round(c.cohesion)}${c.missionId ? ' · 출격 중' : ''}` })),
        cap0 ? el('button', { class: 'btn small guard', disabled: here || c.missionId || why ? 'disabled' : null,
          onclick: () => { Game.assign(m.id, c.id); closeModal(); } }, here ? '현재 소속' : '지휘 맡기기')
          : el('div', { class: 'btns' }, btn('aide', Game.hasAideKit(m) ? '부관으로' : '대리 부관으로'), btn('member', '대원으로')));
    });
    // Q113-1: 예비 인원(소속 없음)에서 열면 「빼기」 줄은 뺀다 (늘 꺼져 있던 단추). 들어갈 자리가 하나도 없으면 까닭 한 줄 (예전 알림 글)
    const reserve = m.companyId == null;
    const none = !Game.ownCompanies().some((c) => !c.missionId && !Game.slotProblem(m, c));
    if (!reserve) rows.push(el('div', { class: 'row' }, el('div', { class: 'grow', text: '예비 인원 (출격하지 않음)' }),
      el('button', { class: 'btn small guard', onclick: () => { Game.assign(m.id, null); closeModal(); } }, '빼기')));
    openModal(el('div', { class: 'merc-detail' },
      el('h2', {}, mini(m.look), ` ${m.name} ${reserve ? '배속' : '배속 이동'}`),
      el('p', { class: 'muted small', text: reserve ? '들어갈 용병단과 자리를 고르세요. 누르면 바로 배속됩니다. 출격한 적이 있는 용병단은 새 얼굴이 들어오면 결속도가 조금 떨어집니다.'
        : cap0 ? '용병단을 옮기면 양쪽 용병단의 결속도가 조금 떨어집니다.'
        : '다른 용병단으로 옮기면 양쪽 용병단의 결속도가 조금 떨어집니다. 지금 용병단 안에서 부관 칸·대원 칸만 바꾸면 결속도는 그대로입니다.' }),
      reserve && none ? el('p', { class: 'small warn', text: cap0 ? '대장 자리가 빈 용병단이 없습니다. 용병단을 새로 창설하세요.' : '부관·대원 자리가 빈 대기 중인 용병단이 없습니다.' }) : null,
      el('div', { class: 'list' }, rows),
      el('div', { class: 'modal-actions' }, el('button', { class: 'btn', text: '취소', onclick: closeModal }))));
  }

  // 직업 계통도와 전직: 기본 → 상급(Lv.10) → 최상급(Lv.20)
  function openPromote(mercId) {
    const s = Game.state;
    const m = s.mercs.find((x) => x.id === mercId);
    if (!m || Game.isCaptain(m) || m.hcls) return;
    const statName = { str: '힘', dex: '민첩', int: '지력', maxHp: '체력' };
    const card = (look, name, skill, desc, bonus, foot, current, pas) => el('div', { class: `promo-card ${current ? 'current' : ''}` },
      el('div', { class: 'portrait-wrap' }, bigFace(look, 'promo-portrait', 4)),
      el('div', { class: 'name', text: name }),
      el('div', { class: 'skill act', text: `◆ ${skill}` }),
      el('div', { class: 'small', text: desc }),
      // 전직 패시브 (5인 용병대 P2): 상급 1개 + 최상급 1개, 누적. 역할을 바꾸는 패시브는 ◆ 역할
      pas ? el('div', { class: 'promo-passive small' },
        el('span', { class: 'skill passive battle-p', text: `◇ ${pas.name}` }), ` ${pas.desc} `,
        roleTag(pas, 'div')) : null,
      bonus ? el('div', { class: 'small good' }, '즉시',
        Object.entries(bonus).flatMap(([k, v]) => [' ', el('span', { class: 'stat-token', text: `${statName[k]}+${v}` })])) : null,
      foot);
    const baseLook = { ...m.look, adv: undefined, master: undefined };
    const faction = ADV_CLASSES[m.adv]?.faction;
    const branches = faction ? [ADV_CLASSES[m.adv]] : PROMOTIONS[m.cls];
    const skillText = (c) => `전투: ${describeBattle(c.b)} / 의뢰: ${describeFx(c.fx, Game.battleMode())}`;
    // 계통도: 기본 직업 → 두 갈래 상급 → 각각의 최상급
    // 승급비·상한은 판의 표 (Game.promoteCost — 새 규칙 판은 훈련장 「승급 교육」 할인, Game.tierCap — 새 규칙 판 10·20·60). 옛 판은 PROMOTE_COST·MASTER_COST·UNIT_TIERS 그대로
    const costA = Game.promoteCost(1), costM = Game.promoteCost(2);
    const cut = (c, base) => (c < base ? el('span', { class: 'muted', title: `훈련장 승급 교육 할인 (원래 ${base})` }, ` (원래 ${base})`) : null);
    const tree = el('div', { class: 'class-tree' },
      el('div', { class: 'tree-col' }, el('div', { class: 'tree-title', text: `기본 (레벨 상한 ${Game.tierCap(0)})` }),
        card(baseLook, CLASSES[m.cls].name, CLASS_SKILLS[m.cls].name, skillText(CLASS_SKILLS[m.cls]), null, null, !m.adv)),
      el('div', { class: 'tree-col' }, el('div', { class: 'tree-title' }, `상급 · 레벨 ${PROMOTE_LEVEL} · ${goldNum(costA)} 금화`, cut(costA, PROMOTE_COST), ` (상한 ${Game.tierCap(1)})`),
        branches.map((p) => {
          const can = Game.canPromote(m);
          const locked = m.adv && m.adv !== p.key;
          const foot = m.adv === p.key ? el('div', { class: 'small good', text: '현재 직업 계통' })
            : locked ? el('div', { class: 'small muted', text: '다른 갈래를 골랐습니다' })
            : armButton({ class: 'btn primary small guard', disabled: !can || s.gold < costA ? 'disabled' : null,   // Q85: 되돌릴 수 없는 갈래 — 두 번 눌러 확정
              title: can ? '' : `레벨 ${PROMOTE_LEVEL}부터 승급할 수 있습니다` },
            [icon('coin'), ` ${goldNum(costA)} 승급`], [icon('coin'), ` ${goldNum(costA)} 내고 ${p.name} — 한 번 더 누르기`],
            () => { Game.promote(m.id, p.key); openPromote(m.id); }, 'danger');
          const c = card({ ...baseLook, adv: p.portraitJob || p.key }, p.name, p.skill, skillText(p), p.bonus, foot, m.adv === p.key && !m.master, p.p);
          if (locked) c.classList.add('locked');
          return c;
        })),
      el('div', { class: 'tree-col masters' }, el('div', { class: 'tree-title' }, `최상급 · 레벨 ${MASTER_LEVEL} · ${goldNum(costM)} 금화`, cut(costM, MASTER_COST), ` (상한 ${Game.tierCap(2)})`),
        branches.flatMap((p) => MASTERS[p.key].map((mc) => {
          const mine = m.adv === p.key;
          const foot = faction && !m.master && Game.standing(faction) < ELITE_MASTER_AT ? el('div', {class:'small warn',text:'최상급 승급에 세력 평판 ' + ELITE_MASTER_AT + ' 필요'}) : m.master === mc.key ? el('div', { class: 'small good', text: '현재 직업' })
            : m.master ? el('div', { class: 'small muted', text: '다른 갈래를 골랐습니다' })
            : !mine ? el('div', { class: 'small muted', text: `${p.name}에서 승급` })
            : armButton({ class: 'btn primary small guard', disabled: !Game.canMaster(m) || s.gold < costM ? 'disabled' : null,
              title: Game.canMaster(m) ? '' : `레벨 ${MASTER_LEVEL}부터 승급할 수 있습니다` },
            [icon('coin'), ` ${goldNum(costM)} 승급`], [icon('coin'), ` ${goldNum(costM)} 내고 ${mc.name} — 한 번 더 누르기`],
            () => { Game.promoteMaster(m.id, mc.key); openPromote(m.id); }, 'danger');
          const c = card({ ...baseLook, adv: p.portraitJob || p.key, master: mc.portraitJob || mc.key }, mc.name, mc.skill, skillText(mc), mc.bonus, foot, m.master === mc.key, mc.p && { ...mc.p, desc: `${mc.p.desc} (+ ${p.p.name})` });
          if ((m.adv && !mine) || (m.master && m.master !== mc.key)) c.classList.add('locked');
          return c;
        }))));
    openModal(el('div', {},
      el('h2', {}, mini(m.look), ` ${m.name}의 직업 계통 — 현재 ${Game.className(m)} 레벨 ${m.level}`),
      el('p', { class: 'muted small', text: (m.gv != null ? `대원은 모집할 때 정해지는 성장률(0–120, 등급 F~S — 60 이 평균, 대장·영웅은 100 이상 성능대로 보장)과 범용 특성 1~3개(긍정·특화·부정 60종)가 있습니다 — ${m.name}: 성장률 ${m.gv}(${Game.unitApt(m)}). 같은 직업·레벨·성장률이면 능력치가 같고, 승급할 때마다`
        : Game.unitApt(m) ? `대원은 모집할 때 정해지는 자질(E~S, 기초 능력치·성장률 배율)과 성격 특성이 있습니다 — ${m.name}: 자질 ${Game.unitApt(m)}. 같은 직업·레벨·자질이면 능력치가 같고, 승급할 때마다`
        : '대원은 개인 능력치에 편차가 없습니다. 같은 직업·레벨이면 능력치가 같고, 승급할 때마다') + ' 두 갈래 중 하나를 골라 역할을 정합니다. 대원은 현재 직업의 액티브 스킬 하나를 씁니다(전투에서는 기본 공격/치유, 의뢰에서는 효과). 상급 전직 때 전투 패시브 하나, 최상급 전직 때 하나를 더 받아 둘 다 씁니다 — ◆ 역할은 노리는 적·대신 맞기·은신처럼 전투에서 하는 일을 바꿉니다. 레벨 상한에 닿으면 승급해야 더 성장하며, 승급은 되돌릴 수 없습니다.' }),
      tree,
      el('div', { class: 'modal-actions' }, el('button', { class: 'btn', text: '뒤로', onclick: () => openMerc(m.id) }))));
  }

  // Q96: 대여 장비 표시 — 창고 후보 줄과 지금 장착 줄이 같은 깃발·「대여」와 본문 설명을 쓴다 (터치에서는 title 이 안 보인다). 장착·단련·판매 규칙은 그대로
  const loanChip = (it) => (it && it.loan ? el('span', { class: 'chip loan', title: '대여품 — 판매·단련 불가' }, factionFlag(it.loan, 1), ' 대여') : null);
  const loanNote = (it) => (it && it.loan ? el('div', { class: 'small muted', text: '대여품 — 판매·단련 불가' }) : null);
  function equipDiff(it, cur) {
    return Object.keys(STAT_NAMES).map((k) => {
      const d = (it.bonus[k] || 0) - (cur && cur.bonus[k] ? cur.bonus[k] : 0);
      return d ? `${STAT_NAMES[k]}${signed(d)}` : null;
    }).filter(Boolean).join(' ');
  }

  const gearScore = it => it ? Object.values(it.bonus).reduce((a, b) => a + b, 0) : 0;

  function bulkPlan() {
    const own = new Set(Game.ownCompanies().map(c => c.id));
    const rank = m => Game.isCaptain(m) ? 0 : Game.isAide(m) ? 1 : 2;
    const members = Game.state.mercs.filter(m =>
      m.status !== 'quest' && (m.companyId == null || own.has(m.companyId)))
      .sort((a, b) => rank(a) - rank(b) || b.level - a.level);
    const rows = [];
    const pools = new Map();
    const bestFirst = (a, b) => gearScore(b) - gearScore(a);
    for (const slot of ['weapon', 'armor', 'trinket']) {
      pools.set(slot, Game.state.inventory.filter(it => it.slot === slot).sort(bestFirst));
    }
    // 각 칸은 한 번만 방문한다. 창고 복사본에 벗은 장비를 돌려 다음 사람에게 넘긴다.
    for (const upgrade of [false, true]) {
      for (const [slot, pool] of pools) {
        for (const m of members) {
          const cur = m.equip[slot];
          if (!pool.length) break;
          if (!!cur !== upgrade || gearScore(pool[0]) <= gearScore(cur)) continue;
          rows.push({ m, cur, it: pool.shift() });
          if (cur) {
            pool.push(cur);
            pool.sort(bestFirst);
          }
        }
      }
    }
    return rows;
  }

  function bulkEquipButton() {
    const disabled = !Game.state.inventory.length || !bulkPlan().length;
    return el('button', { class: 'btn small guard bulk-equip', text: '일괄 장착 ▸', disabled,
      title: disabled ? '지금 더 나은 장비가 없습니다' : null, onclick: openBulkEquip });
  }

  function openBulkEquip() {
    const rows = bulkPlan();
    const empty = rows.filter(r => !r.cur).length;
    const submit = el('button', { class: 'btn primary guard', onclick: confirm });
    const checks = rows.map(() => el('input', { type: 'checkbox', checked: true, onchange: update }));
    function update() {
      const n = checks.filter(c => c.checked).length;
      submit.textContent = '선택한 ' + n + '개 장착';
      submit.disabled = !n;
    }
    function confirm() {
      // 앞 줄 선택이 바뀌어도 다른 장비로 대체하지 않고 실제 창고에 돌아온 것만 장착한다.
      let skipped = 0;
      rows.forEach(({ m, cur, it }, i) => {
        if (!checks[i].checked) return;
        if (m.status === 'quest' || m.equip[it.slot] !== cur || !Game.state.inventory.includes(it)) {
          skipped++;
          return;
        }
        Game.equip(m.id, it.id);
      });
      closeModal();
      if (skipped) toast(skipped + '개는 앞 줄을 꺼서 건너뜀');
    }
    update();
    openModal(el('div', { class: 'bulk-preview' },
      el('h2', { text: rows.length + '개 장착 제안 · 빈 칸 ' + empty + ' · 상향 ' + (rows.length - empty) }),
      el('p',{class:'muted small',text:'각 장비를 현재 장비와 따로 비교합니다. 체크한 항목만 장착합니다.'}),
      el('div', { class: 'bulk-list' }, rows.map(({ m, cur, it }, i) =>
        el('label', { class: 'bulk-row' }, checks[i], mini(m.look),
          el('span', {}, el('b', { text: m.name + ' · ' + SLOT_NAMES[it.slot] }),
            el('span', {}, cur ? cur.name : '빈 칸', loanChip(cur), ' → ', it.name, loanChip(it)),
            el('span', { class: 'small diff', text: '변화: ' + equipDiff(it, cur) }),combatChange(m,it))))),
      el('div', { class: 'modal-actions wrap' }, submit,
        el('button', { class: 'btn', text: '취소', onclick: closeModal }))));
  }

  function combatChange(m,it) {
    const before=Stats.sheet(m);
    const after=Stats.sheet({...m,equip:{...m.equip,[it.slot]:it}});
    const scale=Game.battleMode()?showK():1;
    return el('div',{class:'combat-change small'},[['atk','공격'],['def','방어'],['hp','전투 체력']].map(([k,label])=>{
      const diff=Math.round(after[k]*scale)-Math.round(before[k]*scale);
      return el('span',{class:diff>0?'good':diff<0?'bad':'muted',text:label+' '+(diff?signed(diff):'±0')});
    }));
  }

  function openEquip(mercId,selected) {
    const s = Game.state;
    const m = s.mercs.find((x) => x.id === mercId);
    if (!m) return;
    if(m.status==='quest') return openMerc(m.id);
    const slots=['weapon','armor','trinket',...(m.equip.sig?['sig']:[])];
    const active=selected||slots.find(k=>s.inventory.some(it=>it.slot===k))||'weapon';
    const refine = it => {
      const button = refineButton(it, () => openEquip(m.id,active));
      return button ? [button, tipMark(glossTip('refine'), '단련 설명')] : null;
    };
    const body = el('div', { class: 'merc-detail armory' },
      el('div',{class:'folio-title'},el('h2',{},mini(m.look),' '+m.name+'의 장비'),
        el('span',{},icon('coin'),' '+goldNum(s.gold)+'금')),
      battleLine(m),
      el('p', { class: 'muted small', text: `힘 ${Game.eff(m, 'str')} · 민첩 ${Game.eff(m, 'dex')} · 지력 ${Game.eff(m, 'int')} · 체력 ${Game.eff(m, 'maxHp')} (장비 포함)` }));
    // 영웅 전용 장비 (영웅 개편 판): 넷째 칸 — 해제·교체 없음, 단련만 (전용 옵션 한 줄)
    const rack=el('div',{class:'gear-rack',role:'group','aria-label':'부위별 보유 장비'});
    const pane=el('section',{class:'gear-pane'});
    for(const k of slots){
      const it=m.equip[k];
      rack.append(el('button',{class:'gear-choice',type:'button','aria-pressed':String(k===active),
        onclick:()=>{openEquip(m.id,k);$('.gear-choice[aria-pressed="true"]').focus({preventScroll:true});}},
        it?itemIcon(it.base,it.tier,3):emptySlotIcon(k,24),
        el('span',{},el('b',{text:SLOT_NAMES[k]}),el('span',{class:'small',text:k==='sig'?'전용 장비':'창고 '+s.inventory.filter(t=>t.slot===k).length+'개'}),
        el('strong',{text:it?.name||'빈 칸'}))));
    }
    body.append(el('div',{class:'gear-layout'},rack,pane));
    if (active==='sig' && m.equip.sig) {
      const cur = m.equip.sig, R = Game.heroRewards(m), rb = refine(cur);
      pane.append(el('h3', { text: SLOT_NAMES.sig }));
      pane.append(el('div', { class: 'row item-row current' }, itemIcon(cur.base, cur.tier, 3),
        el('div', { class: 'grow' },
          el('div', { class: `item-name tier-text-${cur.tier}`, text: cur.name }),
          el('div', { class: 'small muted', text: bonusText(cur.bonus) }),
          R && R.opt ? el('div', { class: 'small good', text: `전용 옵션 「${R.opt.name}」: ${R.opt.desc}` }) : null),
        rb ? el('div', { class: 'item-actions' }, rb) : null));
    }
    if(active!=='sig'){
      const slot=active,cur=m.equip[slot];
      pane.append(el('h3',{text:'현재 '+SLOT_NAMES[slot]}));
      pane.append(el('div', { class: 'row item-row current' },
        cur ? itemIcon(cur.base, cur.tier, 3) : el('span', { class: 'slot-empty big', text: '—' }),
        el('div', { class: 'grow' },
          el('div', { class: `item-name tier-text-${cur ? cur.tier : 0}`, title: refineTip(cur).trim() || null }, cur ? cur.name : '장착 안 함', cur ? loanChip(cur) : null),
          cur ? el('div', { class: 'small muted', text: bonusText(cur.bonus) }) : null,
          cur?.lineage ? el('div',{class:'small good',text:Game.heirloomText(cur)}) : null,
          cur?.rune ? el('div',{class:'small good',text:Game.runeText(cur)}) : null,
          cur?.deeds ? el('div',{class:'small',text:Game.deedsText(cur)}) : null,
          cur ? loanNote(cur) : null),
        cur ? el('div', { class: 'item-actions' },   // Q81: 단련·해제 한 묶음 (좁으면 묶음째 아랫줄 — 상점 itemRow 와 같은 규칙)
          refine(cur),
          el('button', { class: 'btn small guard', text: '해제', onclick: () => { Game.unequip(m.id, slot); openEquip(m.id,slot); } })) : null));
      const options=s.inventory.filter(it=>it.slot===slot).sort((a,b)=>b.tier-a.tier);
      pane.append(el('h3',{text:'창고 · '+options.length+'개'}));
      if (!options.length) pane.append(el('div', { class: 'muted small pad', text: '창고에 해당 장비가 없습니다. 상점에서 구입하세요.' }));
      options.forEach((it) => {
        const diffText = equipDiff(it, cur);
        pane.append(el('div', { class: 'row item-row tier-'+it.tier },
          itemIcon(it.base, it.tier, 2),
          el('div', { class: 'grow' },
            el('div', { class: `item-name tier-text-${it.tier}` }, it.name, loanChip(it)),
            el('div', { class: 'small muted', text: bonusText(it.bonus) }),
            it.lineage ? el('div',{class:'small good',text:Game.heirloomText(it)}) : null,
            it?.rune ? el('div',{class:'small good',text:Game.runeText(it)}) : null,
            it?.deeds ? el('div',{class:'small',text:Game.deedsText(it)}) : null,
            loanNote(it),
            diffText ? el('div', { class: 'small diff', text: `변화: ${diffText}` }) : null,combatChange(m,it)),
          el('div', { class: 'item-actions' },
            el('button', { class: 'btn small primary guard', text: '장착', onclick: () => { Game.equip(m.id, it.id); openEquip(m.id,slot); } }))));
      });
    }
    body.append(el('div', { class: 'modal-actions' }, el('button', { class: 'btn primary', text: '뒤로', onclick: () => openMerc(m.id) })));
    openModal(body);
  }

  // ───────── Q79: 정산 이탈 요약 ─────────
  // 정산 날 금화가 모자라 떠난 스태프·외부 용병단·단원 (그날 일지의 PAY_LEAVE 끝말 — js/game.js weeklyPayday · js/scout.js staffPayday). 정산 날(day % 7 === 1)만
  function payLeaves(day = Game.state.day) {
    const s = Game.state;
    if (!s || (!Game.yearTurns && day % 7 !== 1)) return [];
    const ends = Object.values(PAY_LEAVE);
    return s.log.filter((l) => l.day === day && l.kind === 'bad' && ends.some((e) => l.text.endsWith(e))).reverse();
  }
  // Q104: 같은 정산에서 주급을 다음 정산으로 미룬 대장 (떠나지 않는다 — js/game.js weeklyPayday 의 capOwed 줄·reBackLog 줄). 「바렌은 남음 · 46금 다음 정산으로」
  function payCapStays(day = Game.state.day) {
    const s = Game.state;
    if (!s || (!Game.yearTurns && day % 7 !== 1)) return [];
    const out = new Map();
    s.log.filter((l) => l.day === day && l.kind === 'bad').forEach((l) => {
      const m = /^용병대장 (.+?)(?:이|가) 주급\(금화 ([\d,]+)\)을 받지 못했습니다/.exec(l.text) || /^용병대장 (.+)의 미룬 주급\(금화 ([\d,]+)\)은 이번에도/.exec(l.text);
      if (m) out.set(m[1], m[2]);
    });
    return [...out].reverse().map(([n, v]) => `${n}${josa(n, '은', '는')} 남음 · ${v}금 다음 정산으로`);
  }
  // 아직 이 요약을 보여 주지 않은 정산 날 (s.settings.payNote — 화면만 쓰는 표시: 본 날)
  const payNoteDue = () => { const s = Game.state; return !!s && s.settings.payNote !== s.day && payLeaves().length > 0; };
  // 요약 한 덩어리. 그날 처음 뜨는 보고 창 맨 위에 붙인다 (openModal) — 다른 소식보다 먼저 읽히게, 창을 하나 더 띄우지 않고.
  // 그날 보고 창이 하나도 없을 때만 이것 하나로 창을 연다 (showReports 의 'payleave'). 이탈이 없는 정산 날에는 아무것도 띄우지 않는다
  function payNote(day = Game.state.day) {
    const s = Game.state, list = payLeaves(day);
    if (day === s.day) s.settings.payNote = s.day;
    return el('div', { class: 'pay-note', role: 'note' },
      el('div', { class: 'pay-note-head bad', text: `${day}일차 정산 — 금화가 모자라 떠났습니다` }),
      el('ul', { class: 'small' }, list.map((l) => el('li', { text: Game.guildText(l.text) }))),
      ...payCapStays(day).map((t) => el('div', { class: 'small pay-note-stay', text: t })),   // Q104: 떠나지 않은 대장과 미룬 금액
      el('div', { class: 'small muted', text: `정산 금화가 모자라면 파산 전에도 ${Game.staffOn() ? '스태프·' : ''}외부 용병단·단원이 떠납니다. 자세한 내용은 일지에 있습니다.` }));
  }
  function payLeaveAlone() {
    const s = Game.state;
    if (!s || modalOpen || s.reportSlot || s.pendingReports.length || !payNoteDue()) return;
    s.pendingReports.push({ special: 'payleave', day: s.day });
    showReports();
  }
  // 떠 있는 보고 창 맨 위에 요약을 붙인다 (openModal 이 setTimeout 0 으로 부른다 — 그날 일이 다 끝나 이탈 목록이 다 찬 뒤)
  function payNoteAttach() {
    if (!modalOpen || !payNoteSlot() || !payNoteDue()) return;
    const content = $('#modal .modal-body').firstElementChild;
    if (!content || content.querySelector('.pay-note')) return;
    content.prepend(payNote());
    Game.save();
  }
  // 그날 처음 여는 보고 창인가 (전투 화면·첫 대장 고르기는 빼고 — 전투가 끝난 뒤 보고서에 붙는다)
  function payNoteSlot() {
    const sl = Game.state && Game.state.reportSlot;
    return !!(sl && sl.item && sl.item.special !== 'starter' && sl.item.special !== 'payleave' && sl.stage !== 'battle');
  }

  // ───────── 보고서 ─────────
  // 보고서·대화·선택지는 플레이어가 끝까지 확인할 때까지 저장의 s.reportSlot 에 남는다 (새로고침하면 그 자리로 돌아온다).
  // s.reportSlot = { item: 보고서, stage: 'battle'|'report' (의뢰), line: 대화 줄, atChoice, chosen: 고른 선택지, notes }
  // 대기열 -> 칸 이동과 칸 비우기는 각각 한 번의 저장이라 같은 보고서가 두 번 나오거나 사라지지 않는다.
  function showReports() {
    const s = Game.state;
    if (modalOpen) return;
    if (!s.reportSlot) {
      // 옛 저장(첫 대장을 고르다 새로고침해 선택 화면이 사라진 경우) 복구
      if (Game.needsStarter() && !s.pendingReports.some((x) => x.special === 'starter')) s.pendingReports.unshift({ special: 'starter' });
      // Q79: 정산에서 떠난 이가 있는데 그날 보고 창이 하나도 없다 — 요약 하나로 연다 (보고 창이 있으면 그 창 맨 위에 붙는다: openModal).
      // 하루 넘기기(Game.nextDay)는 중간에도 다시 그리므로(외부 용병단이 떠날 때 emit) 그날 일이 다 끝난 뒤(setTimeout 0)에 본다 — 뒤에 쌓일 소식보다 먼저 창을 더 띄우지 않게
      if (!s.pendingReports.length && payNoteDue()) setTimeout(payLeaveAlone, 0);
      if (!s.pendingReports.length) return;
      // 세계 2: 게임이 엔딩으로 끝났으면 엔딩 화면을 맨 마지막에 (같은 날 뒤에 쌓인 소식·보고서를 먼저 — 엔딩 화면에는 닫는 버튼이 없다)
      const q = s.pendingReports, ei = s.over ? q.findIndex((x) => x.special === 'ending') : -1;
      if (ei >= 0 && ei < q.length - 1) q.push(...q.splice(ei, 1));
      const item = s.pendingReports.shift();
      s.reportSlot = { item };
      if (!item.special) s.reportSlot.stage = s.settings.battle ? 'battle' : 'report';
      Game.save();
    }
    presentSlot(s.reportSlot);
  }
  // 칸의 보고서를 다 봤다: 비우고 저장한 뒤 다음 보고서로
  function finishSlot() {
    Game.state.reportSlot = null;
    Game.save();
    closeModal();
  }
  function presentSlot(slot) {
    const r = slot.item;
    if (!r) return finishSlot();
    if (r.special === 'starter') return openStarterChoice();
    if (r.special === 'cultOath') return UIEvil.oathReport(slot, { finishSlot, presentSlot });
    if (r.special === 'notice' && bossRiseKey(r)) {
      // 같은 날 지역 보스 출현 공지가 2건 이상 쌓였다 (QA Q64 — D105 4건 연달아): 한 창에 모은다. 엔진은 그대로 한 건씩 넣고,
      // 나머지는 확인할 때까지 대기열에 둔다 (새로고침하면 다시 모인다 — 저장 모양 그대로)
      const rest = Game.state.pendingReports.filter((x) => x !== r && bossRiseKey(x));
      if (rest.length) return openBossRiseSummary([r, ...rest]);
    }
    if (resonanceKey(r)) {
      // 같은 날 봉인 공명 소식이 2건 이상 (QA Q65 — D255 4건, 뒤 두 문장이 똑같다): 한 공지에 봉인마다 첫 부분을 적고 같은 뒷말은 한 번만.
      // 지역 보스 요약과 같은 방식 — 나머지는 확인할 때까지 대기열에 (새로고침하면 다시 모인다)
      const rest = Game.state.pendingReports.filter((x) => x !== r && resonanceKey(x) === resonanceKey(r));
      if (rest.length) return openResonanceSummary([r, ...rest]);
    }
    // D34: 같은 날 선택 없는 전쟁 발발·강화 조약이 2건 이상 — 「세계 소식」 한 창
    const news = worldNewsGroup(r);
    if (news) return openWorldNews(news);
    if (r.special === 'dialog') {
      // 대장 방문(또는 영입 의뢰 장 완료)과 같은 대장의 다음 영입 의뢰 게시가 함께 쌓였다 (QA Q65 — D198 대장 5명 × 2창):
      // 게시 대화를 방문 대화의 마지막 줄 아래에 붙여 한 창으로. 게시 보고서는 대기열에 남았다가 확인할 때 칸과 함께 비운다
      const post = capPostingFor(r);
      if (post) return openDialog(r, slot, capPostingAttach(r, post));
    }
    if (r.special === 'dialog' || r.special === 'notice') return openDialog(r, slot);
    if (r.special) return openModal(specialReport(r), true);
    // D34: 같은 날 보통 의뢰 귀환 보고가 2건 이상 — 전투(켰으면 차례로) 뒤 한 보고 창
    const rets = returnGroup(r);
    if (rets) return presentReturns(rets, slot);
    if (slot.stage === 'battle' && r.final) {
      // 사천왕 결전 (시안 §7.2): 각개 전투 → 토벌대 집결 → 토벌전을 이어서 본다. 본 단계는 칸에 적어 새로고침하면 그 단계부터
      const parts = finalParts(r);
      const toReport = () => { slot.stage = 'report'; delete slot.part; Game.save(); openModal(missionReport(r), true); renderTop(); };
      return playFinal(r, parts, Math.min(slot.part | 0, parts.length - 1), toReport,
        (i) => { if (slot.part !== i) { slot.part = i; Game.save(); } }, () => Game.state.reportSlot === slot);
    }
    if (slot.stage === 'battle') {
      // 전투 연출 중에는 상단 막대·소식줄이 이 보고서 이전 값을 보여 준다 (결과를 미리 알리지 않도록)
      const battle = Battle.play(r, () => {
        if (Game.state.reportSlot !== slot) return;
        slot.stage = 'report';
        Game.save();
        openModal(missionReport(r), true);
        renderTop();
      });
      const head = battle.querySelector('.battle-head');
      // 맞지 않는 옛 재생은 관전 창 없이 저장된 결과를 연다.
      if (!head) return;
      head.firstChild.replaceWith(
        el('span', { class: 'battle-title', text: r.quest.title }), ' — ',
        el('span', { class: 'battle-region', text: PROVINCES[r.quest.province].name }));
      openModal(battle, true);
      renderTop();
    } else openModal(missionReport(r), true);
  }

  // ───────── 최종 결전 사천왕: 다시 보기·이어 보기·토벌대 집결 (docs/plans/2026-12-05_final_battle_four_kings.md §7.2) ─────────
  // 단계: 각개 전투(report.final.duels) → 토벌대 집결 카드 → 토벌전(report.final.raid). 전투는 보고서에 굳힌 편성·기록(spec·ver·hash)을 그대로 재생한다 —
  // Battle.play 가 먼저 해시를 맞춰 보고 엔진이 달라진 옛 기록은 그 단계를 건너뛴다 (보통 보고서와 같은 규칙). 보기 전용: 게임 상태·난수는 건드리지 않는다
  function finalParts(r) {
    const f = r.final, parts = f.duels.map((d, i) => ({ kind: 'duel', d, i }));
    parts.push({ kind: 'gather' });
    if (f.raid) parts.push({ kind: 'raid', d: f.raid });
    return parts;
  }
  const finalLeader = (r) => FACTIONS[r.final.cal].leader;
  function finalPartTitle(r, p) {
    const f = r.final;
    if (p.kind === 'raid') return `토벌전 — 토벌대 대 ${finalLeader(r)}${f.joined.length ? ` + 간부 ${f.joined.length}명` : ''}`;
    const K = Game.kingOf(f.cal, p.d.slot), co = Game.company(p.d.companyId);
    return `각개 전투 ${p.i + 1}/${f.duels.length} — ${co ? co.name : '용병단'} 대 [${K.role.name}] ${K.name}`;
  }
  function finalPartSay(r, p) {
    const f = r.final, qid = (r.quest && r.quest.id) | 0;
    if (p.kind === 'raid') { const R = (typeof KING_RAID_SAY !== 'undefined' && KING_RAID_SAY[f.cal]) || {}, t = f.joined.length ? R.with : R.alone; return t ? `${finalLeader(r)}: 「${t}」` : null; }
    const K = Game.kingOf(f.cal, p.d.slot), b = K.say && K.say.before;
    return b && b.length ? `${K.name}: 「${b[(qid + p.d.slot) % b.length]}」` : null;
  }
  // 집결 카드: 용병단마다 남은 대원(전신 도트), 재앙 쪽(수장 + 합류한 간부 얼굴), 「모두 회복했다」 한 줄. 글은 A9 (KING_STAGE.gather — 보고서 줄과 같은 글)
  function gatherCard(r, next, skipAll) {
    const f = r.final, cal = f.cal, leader = finalLeader(r), qid = (r.quest && r.quest.id) | 0;
    const own = f.raid ? f.raid.spec.groups.filter((g) => g.side === 0) : [];
    const sent = new Map();
    f.duels.forEach((d) => sent.set(d.companyId, d.spec.groups[0]));
    const companyIds = [...f.duels.map((d) => d.companyId), ...f.skipped];
    const G = typeof KING_STAGE !== 'undefined' ? KING_STAGE.gather : null;
    const text = !f.raid ? '각개 전투에서 모두 쓰러져 토벌대를 꾸리지 못했습니다.'
      : G ? Game.guildText(f.joined.length ? G[3] : G[qid % 3]).replace('{name}', leader) : '살아남은 대원들이 토벌대로 모였습니다.';
    const rows = companyIds.map((id) => {
      const g = own.find((x) => x.companyId === id), was = sent.get(id) || g, co = Game.company(id);
      // 남은 대원 수·전체 수 모두 수습(u.recruit — muster 가 GROUP_MIN 까지 채운 빈자리)을 뺀 대원만 센다. 수습은 따로 적는다
      // Q70: 전투 현황판(battle.js rosterRow)·스탯 규칙과 같은 말 「수습」 (「견습」은 시설 사범·직원 등급 STAFF_GRADES 의 말)
      const left = g ? g.units : [], real = left.filter((u) => !u.recruit).length, trainees = left.length - real;
      const total = was ? was.units.filter((u) => !u.recruit).length : real;
      return el('div', { class: 'gather-row' },
        el('div', { class: 'gather-name' }, el('b', { text: co ? co.name : (was && was.name) || '용병단' }),
          el('span', { class: `small ${real < total ? 'warn' : 'muted'}`, text: ` 남은 대원 ${real}/${total}명${trainees ? ` · 수습 ${trainees}명` : ''}` })),
        el('div', { class: 'gather-faces' }, left.length ? left.map((u) => (u.look ? mini(u.look) : null)) : el('span', { class: 'small bad', text: '모두 쓰러짐' })));
    });
    const foes = el('div', { class: 'gather-foes' },
      el('div', { class: 'kb-side' }, monsterPicture(leader, 40, 'king-face', 2), el('div', { class: 't' }, el('div', { class: 'kb-name', text: leader }), el('div', { class: 'small muted', text: '재앙 수장' }))),
      ...f.joined.map((i) => { const K = Game.kingOf(cal, i); return el('div', { class: 'kb-side king' }, kingFace(cal, i, 40), el('div', { class: 't' }, el('div', { class: 'kb-name', text: `[${K.role.name}] ${K.name}` }), el('div', { class: 'small muted', text: f.free.includes(i) ? '부전승 합류' : '이겨서 합류' }))); }));
    const n = own.reduce((a, g) => a + g.units.length, 0);
    return el('div', { class: 'gather-card' },
      el('h2', { class: 'gather-title', text: '토벌대 집결', tabindex: '-1', 'data-autofocus': '' }),
      // 최종 결전 그림 (event/final — 등록돼 있었지만 쓰이지 않던 것): 각개 전투와 토벌전 사이 쉬는 카드라 큰 그림이 가장 잘 읽힌다. 토벌대가 없으면(모두 쓰러짐) 싣지 않는다
      f.raid ? eventArt('final') : null,
      el('p', { class: 'small gather-text', text: text }),
      el('div', { class: 'gather-cols' },
        el('div', {}, el('div', { class: 'small muted gather-head', text: `토벌대 ${n}명` }), ...rows),
        el('div', {}, el('div', { class: 'small muted gather-head', text: f.joined.length ? `재앙 쪽 — 수장 + 합류한 간부 ${f.joined.length}명` : '재앙 쪽 — 수장 혼자 (합류한 간부 없음)' }), foes)),
      f.raid ? el('div', { class: 'good gather-heal' }, el('span', { class: 'heal-mark', 'aria-hidden': 'true', text: '✚' }),
        ` 체력 최대로 토벌전 시작 (토벌대${f.joined.length ? '·합류한 간부' : ''})`) : null,
      el('div', { class: 'modal-actions' }, skipAll ? el('button', { class: 'btn', text: '모두 건너뛰기', title: FINAL_SKIP_ALL_TIP, onclick: skipAll }) : null,
        el('button', { class: 'btn primary guard', text: f.raid ? '토벌전 ▶' : '결과 보기', onclick: next })));
  }
  // UIB2 (Q123 #10): 「모두 건너뛰기」와 함께 나올 때 — 뒤에 전투가 더 남았으면 이 전투의 단추를 「이 전투 건너뛰기 ▶▶」로.
  // 이 단추는 이 전투의 결과를 보여 주지 않고 곧바로 다음 전투(결전은 다음 단계)를 연다 (검수: 「이 전투 결과」는 틀린 말).
  // 마지막 전투는 이 단추가 결과 보고로 가므로 「결과 보기 ▶▶」 그대로 (전투 하나뿐일 때도 그대로 — js/battle.js)
  const SKIP_ALL_TIP = '오늘 남은 전투 연출을 모두 건너뛰고 결과 보고로 갑니다';
  // Q126 (10-3): 사천왕 결전의 각개 전투·토벌전과 그 사이 「토벌대 집결」 카드가 같은 풀이를 쓴다
  const FINAL_SKIP_ALL_TIP = '남은 결전 연출을 모두 건너뛰고 결과 보고로 갑니다';
  function skipPairFoot(foot, onSkipAll, tip, last) {
    const one = [...foot.querySelectorAll('button')].find((b) => b.textContent === '결과 보기 ▶▶');
    if (one && !last) one.textContent = '이 전투 건너뛰기 ▶▶';
    foot.append(el('button', { class: 'btn small', text: '모두 건너뛰기', title: tip, onclick: onSkipAll }));
  }
  // parts 의 i 번째부터 차례로 본다. onStep(i): 단계를 열 때, alive(): 아직 이 창의 것인지 (다른 보고서로 넘어갔으면 멈춘다)
  function playFinal(r, parts, i, onEnd, onStep, alive = () => true) {
    if (!alive()) return;
    if (i >= parts.length) { onEnd(); return; }
    if (onStep) onStep(i);
    const p = parts[i], many = parts.length > 1;
    const next = () => playFinal(r, parts, i + 1, onEnd, onStep, alive);
    const skipAll = many ? () => { Battle.stop(); if (alive()) onEnd(); } : null;
    if (p.kind === 'gather') { openModal(gatherCard(r, next, skipAll), true); return; }
    const won = p.d.winner === 0;
    const view = { quest: r.quest, battle: p.d, outcome: won ? 'success' : p.d.end === 'wipe' ? 'disaster' : 'fail', notes: [] };
    const battle = Battle.play(view, () => { if (alive()) next(); });
    const head = battle.querySelector('.battle-head');
    if (!head) return;   // 엔진이 달라져 맞지 않는 옛 기록: Battle.play 가 곧바로 다음 단계로 넘긴다
    head.firstChild.replaceWith(el('span', { class: 'battle-title', text: finalPartTitle(r, p) }), ' — ',
      el('span', { class: 'battle-region', text: PROVINCES[r.quest.province].name }));
    // 싸움 전 한마디 (A9 — 보고서 줄과 같은 글을 같은 규칙으로 고른다: 의뢰 번호·자리, 난수 없음)
    const say = finalPartSay(r, p);
    if (say) head.after(el('div', { class: 'small battle-say', text: say }));
    const foot = battle.querySelector('.modal-actions');
    if (foot && skipAll) skipPairFoot(foot, skipAll, FINAL_SKIP_ALL_TIP, i === parts.length - 1);
    openModal(battle, true);
    renderTop();
  }
  // 보고서에서 다시 보기: only 면 그 단계 하나, 아니면 처음부터 끝까지. 끝나면 보고서로 돌아온다
  function replayFinal(r, from, only) {
    const parts = finalParts(r), slot = Game.state.reportSlot;
    playFinal(r, only ? [parts[from]] : parts, 0, () => openModal(missionReport(r), true), null, () => Game.state.reportSlot === slot);
  }
  // 보고서 머리: 각개 전투 줄(용병단 대 간부 · 결과 · 남은 대원 · 다시 보기) + 맞설 간부가 없던 용병단 + 부전승 합류 간부 + 토벌전 줄 + 「전부 이어 보기」
  function kingsReport(r) {
    const f = r.final, cal = f.cal, leader = finalLeader(r), parts = finalParts(r);
    const own = f.raid ? f.raid.spec.groups.filter((g) => g.side === 0) : [];
    const leftOf = (id) => { const g = own.find((x) => x.companyId === id); return g ? g.units.filter((u) => !u.recruit).length : 0; };   // 수습 빼고 (전체 수와 같은 기준)
    const again = (idx) => el('button', { class: 'btn small guard', text: '다시 보기', onclick: () => replayFinal(r, idx, true) });
    const res = (won, txt) => el('span', { class: `chip small ${won ? 'good' : 'bad'}`, text: txt });
    const kSec = (t) => (Number.isFinite(t) ? `${Math.round(t)}초` : '기록 없음');   // 검수 3-3 (Q115 남은 곳): 시각이 빠진 손상 기록은 「NaN초」 대신
    const rows = f.duels.map((d, i) => {
      const K = Game.kingOf(cal, d.slot), won = d.winner === 0, g = d.spec.groups[0], total = g.units.filter((u) => !u.recruit).length;
      return kingsRow({ n: i + 1, group: g, cal, slot: d.slot, tail: [
        res(won, won ? '승리 — 간부 쓰러뜨림' : `패배 — ${K.name} 합류`),
        el('span', { class: 'small muted', text: `남은 대원 ${leftOf(d.companyId)}/${total} · ${kSec(d.t)}` }), again(i)] });
    });
    f.skipped.forEach((id) => {
      const g = own.find((x) => x.companyId === id);
      if (g) rows.push(kingsRow({ group: g, note: '맞설 간부가 없어 바로 토벌대로', noteClass: 'muted' }));
    });
    f.free.forEach((i) => rows.push(kingsRow({ cal, slot: i, note: '부전승 — 맞선 용병단이 없어 재앙 쪽 합류' })));
    const n = own.reduce((a, g) => a + g.units.length, 0);
    const raidRow = el('div', { class: 'kb-row raid' },
      el('span', { class: 'kb-num' }, uiIcon('war', 16, '', '⚔')),
      el('div', { class: 'kb-side' }, el('div', { class: 't' }, el('div', { class: 'kb-name', text: '토벌전' }), el('div', { class: 'small muted', text: f.raid ? `토벌대 ${n}명` : '토벌대 없음' }))),
      el('span', { class: 'kb-vs', text: '대' }),
      el('div', { class: 'kb-side' }, monsterPicture(leader, 40, 'king-face', 2),
        el('div', { class: 't' }, el('div', { class: 'kb-name', text: leader }),
          f.joined.length ? el('div', { class: 'kb-joined' }, ...f.joined.map((i) => kingFace(cal, i, 22)), el('span', { class: 'small muted', text: ` +간부 ${f.joined.length}` })) : el('div', { class: 'small muted', text: '혼자' }))),
      el('div', { class: 'kb-tail' }, f.raid
        ? [res(f.raid.winner === 0, f.raid.winner === 0 ? '승리 — 재앙을 쓰러뜨림' : '패배'), el('span', { class: 'small muted', text: kSec(f.raid.t) }), again(parts.length - 1)]
        : res(false, '각개 전투에서 모두 쓰러져 치르지 못함')));
    return el('div', { class: 'kings-report' },
      el('div', { class: 'kings-report-head' }, el('b', { text: '각개 전투 → 토벌전' }),
        el('button', { class: 'btn small primary guard', text: '전부 이어 보기', onclick: () => replayFinal(r, 0, false) })),
      el('div', { class: 'kings-bracket' }, rows, raidRow));
  }

  // ───────── 결과 미리 보기 방지 ─────────
  // 판정 직후 금화·명성·일지가 이미 바뀌어 있으므로, 아직 공개하지 않은 의뢰 보고서(연출 중 + 대기 중)의
  // 몫을 빼서 보여 준다. 게임 상태와 저장은 건드리지 않는다.
  // 보고서 -> { before } : 판정 직전 가장 최근 일지 항목 (소식줄은 이것보다 새 줄을 보여 주지 않는다)
  const reportDeltas = new WeakMap();
  function hookResolve() {
    const orig = Game.resolveMission;
    if (typeof orig !== 'function' || orig.spoilerHook) return;
    const wrapped = function (mission) {
      const s = this.state;
      const gold = s.gold, rep = s.rep, before = s.log[0] || null;
      const queued = new Set(s.pendingReports);
      const out = orig.apply(this, arguments);
      const report = s.pendingReports.find((x) => !x.special && x.quest === mission.contract && !reportDeltas.has(x));
      if (report) {
        // 판정 중 보고서보다 먼저 쌓인 소식(구원자·세력 멸망·징조 등)은 그 보고서 바로 뒤로: 전투보다 결과가 먼저 보이지 않게
        const q = s.pendingReports;
        const early = q.slice(0, q.indexOf(report)).filter((x) => !queued.has(x));
        if (early.length) {
          early.forEach((x) => q.splice(q.indexOf(x), 1)); // 같은 배열을 고친다 (다른 곳이 참조를 들고 있을 수 있음)
          q.splice(q.indexOf(report) + 1, 0, ...early);
        }
        reportDeltas.set(report, { before });
        // 실제로 바뀐 금화·명성 (명성 0 하한, 이야기 보상 포함). 표시 전용이라 게임 규칙은 읽지 않는다.
        // pendingReports 와 함께 저장되므로 새로 불러와도 정확하다.
        report.shownDelta = { gold: s.gold - gold, rep: s.rep - rep };
      }
      return out;
    };
    wrapped.spoilerHook = true;
    Game.resolveMission = wrapped;
  }
  function rankAt(rep) {
    let idx = 0;
    RANKS.forEach((r, i) => { if (rep >= r.rep) idx = i; });
    return idx;
  }
  // 아직 공개하지 않은 의뢰 보고서: 전투 연출 중인 칸의 보고서 + 대기열의 보고서 (판정된 차례)
  function unrevealedReports() {
    const s = Game.state;
    if (!s) return [];
    const slot = s.reportSlot;
    const playing = slot && slot.stage === 'battle' ? slot.item : null; // 전투 연출 중인 보고서
    // D34: 귀환 보고 한 창이 떠 있으면 그 창의 보고서는 공개된 것 (대기열에 남아 있어도 — 확인할 때 뺀다)
    const open = slot && slot.stage === 'report' ? returnGroup(slot.item) : null;
    return [playing, ...s.pendingReports].filter((r) => r && !r.special && r.quest && !(open && open.includes(r)));
  }
  // Q90: 미공개 보고서가 남은 동안 보고·전투 창 뒤를 불투명하게 가린다 (전투 보기 켬/끔 모두). 판정 직후 게임 상태 전체(일지·지도 장악도와 색·
  //  단원·의뢰 탭 수 …)가 이미 바뀌어 있어 화면마다 값을 되돌려 보이는 대신 뒤를 통째로 가린다 — 지도 주인 바뀜처럼 저장에 옛 값이 없는 것도,
  //  앞으로 생길 화면도 새지 않는다. 표시만: 상태·저장은 그대로. 마지막 미공개 보고서가 열리면(묶인 창 포함) 예전처럼 반투명
  function syncCover() {
    const m = $('#modal');
    if (m) m.classList.toggle('cover', modalOpen && unrevealedReports().length > 0);
  }
  // 상단 막대에 보여 줄 값: { gold, rep, ticker(일지 항목 | null) }
  function shownTop() {
    const s = Game.state;
    const out = { gold: s.gold, rep: s.rep, ticker: s.log[0] || null };
    if (!s.settings.battle) return out;
    const unseen = unrevealedReports();   // Q90: 가림막과 같은 기준
    if (!unseen.length) return out;
    unseen.forEach((r) => {
      const d = r.shownDelta || { gold: r.gold || 0, rep: r.rep || 0 };
      out.gold -= d.gold || 0;
      out.rep -= d.rep || 0;
    });
    out.rep = Math.max(0, out.rep);
    // 소식줄: 가장 먼저 판정된 미공개 보고서의 판정 직전 줄. 기록이 없는 보고서(저장에서 불러옴)가 있으면 오늘 줄은 모두 숨긴다.
    const first = reportDeltas.get(unseen[0]);
    out.ticker = first ? first.before : null;
    if (!first || unseen.some((r) => !reportDeltas.has(r))) {
      if (!out.ticker || out.ticker.day >= s.day) out.ticker = s.log.find((e) => e.day < s.day) || null;
    }
    return out;
  }

  function effectLines(r) {
    const lines = [];
    r.standing.forEach(({ f, d }) => { if (d) lines.push(el('span', { class: `chip ${d > 0 ? 'good' : 'bad'}` }, factionFlag(f, 1), ` ${FACTIONS[f].short} 평판 ${signed(d)}`)); });
    // L16: d 는 하한(5) 뒤 실제 변화, to 는 그 의뢰로 영지가 넘어간 세력 (js/faction.js changeControl — 옛 보고에는 없다)
    r.control.forEach(({ p, d, to }) => { if (d || to) lines.push(el('span', { class: 'chip' }, `${PROVINCES[p].name} 장악도 ${signed(d)}${to && FACTIONS[to] ? ` · ${FACTIONS[to].short}에 넘어감` : ''}`)); });
    return lines;
  }

  // 결전은 단계별 쓰러짐도 따로 남긴다.
  function battleHeadLine(r, timedOut, exactTime) {
    // Q115 남은 곳: 손상된 보고서(battle: {} 등)는 시간이 없다 — 「NaN초」 대신 「기록 없음」
    const downs = r.members.filter((m) => m.down), t = Number.isFinite(r.battle.t) ? `${exactTime ? r.battle.t.toFixed(2) : Math.round(r.battle.t)}초` : '기록 없음', f = r.final;
    if (!(f && f.duels)) return (f?.raid ? '토벌전 ' : '전투 ') + t;
    const inRaid = new Set(), inDuel = new Set();
    if (f.raid) f.raid.spec.groups.forEach((g) => { if (g.side === 0) g.units.forEach((u) => { if (u.id) inRaid.add(u.id); }); });
    f.duels.forEach((d) => (d.spec.groups[0].units || []).forEach((u) => { if (u.id && !inRaid.has(u.id)) inDuel.add(u.id); }));
    const nDuel = downs.filter((m) => inDuel.has(m.id)).length, nRaid = downs.length - nDuel;
    const stage = f.raid ? `${timedOut ? `토벌전 시간 초과(${t})` : `토벌전 ${t}`}` : `각개 전투 ${t}`;
    const split = f.raid ? (f.duels.length ? ` (각개 ${nDuel} · 토벌전 ${nRaid})` : '') : '';
    return `${stage} · 결전 전체 쓰러짐 ${downs.length}명${split}`;
  }

  // Q78: 결과의 전환점 한 줄 — 먼저 무너진 무리와 그 시각 (예: 「5초 지원군 「…」 패주 → 8초 아군 후퇴」). 보고서의 굳힌 편성(r.battle.spec)으로
  // 같은 판을 읽기만 하며 다시 센다 (Battle.turning — 이 화면에서 끝까지 본 판은 그때 센 것을 쓴다). 판정·저장 값은 그대로.
  // 다시 센 판이 보고서의 판과 다르면(엔진이 바뀐 옛 보고서) 적지 않는다
  // Q91: 셀 수 있는 판인가 / 센 값이 보고서의 판과 같은가 (나눠 세는 turnPump 도 같은 검사)
  const turnUsable = (b) => !!(b && b.spec && typeof Battle !== 'undefined' && Battle.turning && (b.ver == null || b.ver === Battle.VER));
  const turnValid = (T, b) => (!T || T.winner !== b.winner || Math.abs(T.t - b.t) > 0.05 ? null : T);
  function turningOf(r) {
    const b = r.battle;
    if (!turnUsable(b)) return null;
    let T = null;
    try { T = Battle.turning(b.spec); } catch (e) { return null; }
    return turnValid(T, b);
  }
  // Q91: 전환점은 판 전체를 처음부터 다시 돌려 센다 (Battle.turning, 느린 폰에서 한 판에 수백 ms). 새로고침하면 그 기억이 비어, 묶인 귀환 창이
  //  모든 판을 한 작업에서 세느라 첫 그림·첫 터치가 2초 넘게 늦었다. 창은 전환점 없이 먼저 그리고(자리에 「결정적 순간 …」),
  //  그린 뒤 짧게 나눠(TURN_SLICE ms 마다 쉬며) 한 판씩 차례로 세어 채운다. 센 값·글은 Battle.turning 과 같다 (같은 틱 순서 — Battle.turningLater).
  //  창이 바뀌면(전투 보기 등) 그 일은 줄에서 빼고, 창을 다시 그릴 때 다시 줄을 세운다 — 세던 판은 이어서, 끝까지 본 판은 Battle 이 기억해 바로 채운다
  const TURN_SLICE = 30;
  const turnSeen = new WeakMap();   // 보고서 → T | null (이 화면에서 센 것)
  const turnRuns = new WeakMap();   // 편성(spec) → 나눠 세는 중인 셈 (Battle.turningLater)
  // 지금 바로 알 수 있으면 T | null, 세어야 하면 undefined
  function turnNow(r) {
    if (turnSeen.has(r)) return turnSeen.get(r);
    const b = r.battle;
    if (!turnUsable(b)) return null;
    if (Battle.turningLater && Battle.turnKnown && Battle.turnKnown(b.spec) === undefined) return undefined;
    const T = turningOf(r);
    turnSeen.set(r, T);
    return T;
  }
  const turnJobs = [];   // 전환점 { r, node, fill } 또는 피해 집계 { node, slice }
  let turnArmed = false;
  function turnLater(r, node, fill) {
    scheduleTurn({ r, node, fill });
  }
  function scheduleTurn(job) {
    turnJobs.push(job);
    if (turnArmed) return;
    turnArmed = true;
    // 창을 그린 다음에 (rAF 안에서 건 setTimeout 은 그 프레임을 그린 뒤의 작업)
    requestAnimationFrame(() => setTimeout(turnPump, 0));
  }
  function turnPump() {
    const until = performance.now() + TURN_SLICE;
    while (turnJobs.length && performance.now() < until) {
      const job = turnJobs[0];
      if (!job.node.isConnected) { turnJobs.shift(); continue; }   // 창이 바뀌었다
      if (job.slice) {
        if (!job.slice(until)) break;
        turnJobs.shift();
        continue;
      }
      let T;
      if (turnSeen.has(job.r)) T = turnSeen.get(job.r);
      else {
        const b = job.r.battle;
        let run = turnRuns.get(b.spec), raw;
        if (!run) turnRuns.set(b.spec, (run = Battle.turningLater(b.spec)));
        try { raw = run.run(Math.max(1, until - performance.now())); } catch (e) { raw = null; }
        if (raw === undefined) break;   // 이번 몫을 다 썼다 — 쉬고 이어서
        T = turnValid(raw, b);
        turnSeen.set(job.r, T);
      }
      turnJobs.shift();
      job.fill(T);
    }
    if (turnJobs.length) setTimeout(turnPump, 0);
    else turnArmed = false;
  }
  function turnLine(T) {
    if (!T) return null;
    const sec = (t) => `${Math.max(1, Math.round(t))}초`;
    const who = (x) => (x.side === 1 ? `적 「${x.name}」` : x.kind === 'support' ? `지원 부대 「${x.name}」` : x.kind === 'ext' ? `외부 용병단 「${x.name}」` : `「${x.name}」`);
    const what = (x) => (x.how === 'wiped' ? (x.boss || x.solo ? '쓰러짐' : '전멸') : '패주');
    const ours = T.falls.filter((x) => x.side === 0), theirs = T.falls.filter((x) => x.side === 1);
    let line = null;
    if (T.end === 'retreat') {
      const first = ours.find((x) => x.t <= T.retreatT);
      line = first ? `${first.kind === 'support' ? `지원 부대가 먼저 무너짐: ${sec(first.t)} 「${first.name}」` : `${sec(first.t)} ${who(first)}`} ${what(first)} → ${sec(T.retreatT)} 아군 후퇴`
        : `${sec(T.retreatT)} 단원이 많이 쓰러지고 남은 체력이 밀려 아군 후퇴`;
    } else if (T.winner === 0) {
      const first = theirs[0];
      // 지키기 의뢰는 제한 시간까지 버텨 이긴다 — 남은 적이 무너진 것이 아니다
      const tail = T.end === 'time' ? ` → ${sec(T.t)}까지 버팀` : (theirs.length > 1 || T.t - first?.t > 0.5 ? ` → ${sec(T.t)} 남은 적도 무너짐` : '');
      if (first) line = `${sec(first.t)} ${who(first)} ${what(first)}${tail}`;
      else if (T.end === 'time') line = `${sec(T.t)}까지 거점을 지킴`;
    } else {
      const first = ours[0];
      if (first) line = `${first.kind === 'support' ? `지원 부대가 먼저 무너짐: ${sec(first.t)} 「${first.name}」` : `${sec(first.t)} ${who(first)}`} ${what(first)} → ${sec(T.t)} ${T.end === 'time' ? '시간 초과' : '아군 패배'}`;
      else if (T.end === 'time') line = `${sec(T.t)}까지 적을 무너뜨리지 못함`;
    }
    return line ? `전환점: ${line}` : null;
  }

  // ───────── MOR: 사기 규칙 전투의 결과 보고 (docs/plans/2026-12-09_morale.md 「화면」 보고서) ─────────
  // 전투 판정은 기록(r.battle — mr·end·how·mlog·mor·wd), 굴림 판(r.mr)은 재생(r.replayMor, Battle.rollMor). 옛 보고서·옛 규칙 전투는 null (옛 줄 그대로)
  function morOf(r) {
    if (typeof Morale === 'undefined') return null;
    const b = r.battle;
    // names: 원문 무리 이름 → 전투 화면의 보이는 이름 (L21 — 「capt:북부 공작가 기사단 3대」를 현황판처럼 「공작가 기사단 3대」로. 굳힌 편성의 시작 상태만 읽음)
    // 검수 3-3 (Q115 남은 곳): 손상된 기록의 값은 읽지 않는다 — 끝·시작 사기는 두 편 모두 수일 때만, 큰 변화·고비는 편(0·1)·크기·원인이 맞는 줄만 (「NaN」「undefined」 대신 「기록 없음」·줄 빠짐)
    const pair = (p) => (Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) ? p : null), sd = (x) => !!x && (x.s === 0 || x.s === 1);
    if (b) return b.mr ? { end: b.end, how: b.how || null, mlog: Array.isArray(b.mlog) ? b.mlog.filter((x) => sd(x) && Number.isFinite(x.d) && typeof x.c === 'string') : [], mor: pair(b.mor), m0: pair(b.m0),
      mkey: Array.isArray(b.mkey) ? b.mkey.filter((x) => sd(x) && ['zero', 'held', 'gone'].includes(x.k)) : [], pool: b.pool || null, t: b.t, winner: b.winner,
      names: b.spec && typeof Battle !== 'undefined' && Battle.specNames ? Battle.specNames(b.spec) : null } : null;
    if (!r.mr) return null;
    // 굴림 결과와 맞는 사기 재생이 없으면(replayMor false) null — 예전 줄 (D38: 판정과 어긋나는 사기 끝을 보이지 않는다)
    try { return r.replayMor || (r.replayMor === false ? null : typeof Battle !== 'undefined' && Battle.rollMor ? Battle.rollMor(r) : null); } catch (e) { return null; }
  }
  const morSec = (t, exact = false) => (Number.isFinite(t) ? `${exact ? t.toFixed(2) : Math.max(1, Math.round(t))}초` : '기록 없음');   // Q115 남은 곳: 시각이 빠진 손상 기록은 「NaN초」 대신
  // 사기 원인 글 — 무리 이름은 전투 화면과 같은 보이는 이름으로 (M.names, 검수 12-10). 기록(mlog 의 c)은 그대로
  const morCauseText = (M, x) => { const t = Morale.causeText(x.c, x.s, x.d); return M && M.names && M.names.size ? Battle.renameIn(t, M.names) : t; };
  const morCause = (M, x) => `${morCauseText(M, x)} ${x.d > 0 ? '+' : '−'}${Morale.num(Math.abs(x.d))}`;
  // 까닭 줄: 어떻게 끝났나 + 그 편 사기를 가장 크게 깎은 사건 둘 (진 판은 아군, 이긴 판은 적). 예: 「아군 사기가 바닥나 질서 있게 물러났습니다 (17초) — 철검단 대장 쓰러짐 −12 · 학살자 고블린 왕 쓰러짐 −9」
  // disaster: 등급이 대참패 (Stats.judge — 단원이 아무도 서 있지 않다). 신병·지원군만 물러난 판은 「후퇴」 끝이어도 단원은 모두 쓰러졌다 (D38: 전투 생존과 판정 생존을 가른다)
  //  Q119: 대참패의 후퇴 끝은 직속 신병이 질서 있게 물러난 판뿐이고(외부 용병단에는 신병이 없다 — 신병만 남으면 물러남, js/morale.js tick), 패주 끝은 지휘할 사람 없는 지원군만 남은 판.
  //  용병단이 먼저 물러난 뒤 남은 지원군이 사기 바닥으로 흩어진 판(고비 gone 의 l)은 끝이 후퇴여도 그대로 적는다 (소식 줄 「남은 병력 패주」와 같게)
  function morReason(M, good, disaster) {
    const low = !!M.mor && M.mor[0] <= 0;   // Q115: 끝 사기 기록이 없으면 「바닥」을 말하지 않는다 (없음은 0 이 아니다)
    const led = !good && M.end === 'retreat' && (M.mkey || []).some((x) => x.k === 'gone' && x.s === 0 && x.l);
    const txt = good
      ? M.end === 'wipe' ? '적을 모두 쓰러뜨렸습니다' : M.end === 'time' ? '아군이 제한 시간 동안 거점을 지켰습니다'
        : M.how === 'withdraw' ? '적 사기가 바닥나 적이 질서 있게 물러났습니다' : M.how === 'rout' ? '적 사기가 바닥나 패주했습니다'
        : M.how === 'left' ? '남은 적이 무리마다 질서 있게 물러났습니다' : M.how === 'fled' ? '남은 적이 무리마다 흩어져 달아났습니다'
        : M.how === 'fall' ? morFall(M) : '적이 물러났습니다'
      : disaster && M.end === 'retreat' ? `단원이 모두 쓰러지고 빈자리를 채운 수습이 질서 있게 물러났습니다${led ? ' · 남은 지원 부대는 사기가 바닥나 달아났습니다' : ''}`
      : disaster && M.end === 'rout' ? '단원이 모두 쓰러지고 지휘할 사람 없는 지원 부대가 달아났습니다'
      : led ? '용병단은 먼저 질서 있게 물러났고, 남은 지원 부대는 사기가 바닥나 달아났습니다'
      : M.end === 'retreat' ? (low ? '아군 사기가 바닥나 질서 있게 물러났습니다' : '남은 아군이 질서 있게 물러났습니다')
        : M.end === 'rout' ? (low ? '아군 사기가 바닥났고 지휘할 사람이 없어 패주했습니다' : '남은 아군이 지휘할 사람 없이 달아났습니다')
        : M.end === 'wipe' ? '아군이 모두 쓰러졌습니다'
        : M.end === 'time' ? '제한 시간 안에 적을 무너뜨리지 못해 질서 있게 물러났습니다' : null;
    if (!txt) return null;
    const side = good ? 1 : 0;
    const top = M.mlog.filter((x) => x.s === side && x.d < 0).sort((a, b) => a.d - b.d || a.t - b.t).slice(0, 2).map((x) => morCause(M, x));
    return `${txt} (${morSec(M.t, M.exactTime)})${top.length ? ` — ${top.join(' · ')}` : '.'}`;
  }
  // 겁 없는 적(보스·언데드·슬라임)이 무너져 끝난 승리 — 겁 있는 몫이 먼저 사기로 떠났으면 그 시각까지 (끝 시각만 적으면 「n초에 물러났다」로 읽힌다)
  function morFall(M) {
    const e = (M.mkey || []).find((x) => x.k === 'gone' && x.s === 1 && x.f);
    const boss = M.mlog.find((x) => x.s === 0 && x.d > 0 && x.c.startsWith('boss:')), bn = boss ? boss.c.slice(5) : '';
    const tail = boss ? `보스${bn ? ` ${bn}` : ''}${josa(bn || '보스', '이', '가')} 쓰러졌습니다`
      : `${e ? '남은 겁 없는 적도' : '겁 없는 적(보스·언데드·슬라임)이'} 머릿수를 잃고 무너졌습니다`;
    return e ? `적 사기가 바닥나 겁 있는 적이 ${morSec(e.t, M.exactTime)}에 ${e.o ? '물러났고' : '달아났고'}, ${tail}` : tail;
  }
  // 사기 전환점: 가장 큰 변화 셋을 시각 순으로 (원인·편·크기)
  function morTurn(M) {
    const big = M.mlog.slice().sort((a, b) => Math.abs(b.d) - Math.abs(a.d) || a.t - b.t).slice(0, 3).sort((a, b) => a.t - b.t);
    if (!big.length) return null;
    return `사기 전환점: ${big.map((x) => `${morSec(x.t, M.exactTime)} ${x.s === 0 ? '아군' : '적'} 사기 ${x.d > 0 ? '+' : '−'}${Morale.num(Math.abs(x.d))} (${morCauseText(M, x)})`).join(' → ')}`;
  }
  const successionRoles = { acting: '대리 부관', aide: '정식 부관', skill: '기사단 전법 계승자' };
  function successionsOf(battle) {
    return Array.isArray(battle?.successions)
      ? battle.successions.filter((x) => x && x.s === 0 && Number.isFinite(x.t) && Object.hasOwn(successionRoles, x.role)) : [];
  }
  function successionTimeline(M, successions, good) {
    const events = successions.map((x) => {
      const role = successionRoles[x.role];
      const who = typeof x.name === 'string' && x.name ? `${role} ${x.name}` : role;
      return { t: x.t, text: `${who}${josa(who, '이', '가')} 지휘를 이어받았습니다.` };
    });
    for (const x of M.mlog) {
      if (x.s === 0 && x.d < 0 && x.c.startsWith('down:') && x.c.length > 'down:'.length && Number.isFinite(x.t)) {
        events.push({ t: x.t, text: morCauseText(M, x) });
      }
    }
    if (!good && M.end === 'retreat' && Number.isFinite(M.t)) events.push({ t: M.t, text: '아군 후퇴' });
    return events.sort((a, b) => a.t - b.t).map((x) =>
      el('div', { class: 'small muted report-chronology', text: `${morSec(x.t, true)} · ${x.text}` }));
  }
  // 사기 흐름 (D38): 시작·끝 사기와 고비(바닥 → 버텨 냄 / 떠남) — 큰 변화 셋(전환점)에 가려져도 남는다. 옛 사기 기록(m0 없음)은 끝 사기만.
  // Q111: 사기 저장고가 없는 편(적이 모두 보스·언데드·슬라임)은 숫자 대신 끝에 「적 겁 없음」 한 번 (기록의 pool — 없는 옛 기록은 짐작하지 않고 예전처럼)
  function morFlow(M) {
    const has = (s) => !M.pool || !!M.pool[s], nm0 = ['아군', '적'];
    const v = (p) => [0, 1].filter(has).map((s) => `${nm0[s]} ${Morale.num(p[s])}`).join(' · ');
    const fl = [0, 1].filter((s) => !has(s)).map((s) => ` · ${nm0[s]} 겁 없음`).join('');
    const nm = ['아군', '적'], K = { zero: '바닥', held: '버텨 냄' };
    const ks = (M.mkey || []).map((x) => `${morSec(x.t, M.exactTime)} ${x.k === 'gone' && x.f ? `겁 있는 ${nm[x.s]}` : nm[x.s]} ${x.k === 'gone' ? (x.l ? '남은 병력 패주' : x.o ? '후퇴' : '패주') : K[x.k] || ''}`).slice(0, 4);   // l: Q119
    return `사기 흐름: ${M.m0 ? `시작 ${v(M.m0)} → ` : ''}끝 ${M.mor ? `${v(M.mor)}${fl}` : '기록 없음'}${ks.length ? ` (${ks.join(' · ')})` : ''}`;
  }
  // 진 판 한 줄 (D38): 전투가 어떻게 끝났나와 단원마다의 「의욕」 변화를 한 줄에 갈라 적는다 (둘은 다른 값).
  // L24 #78: 결과를 먼저 적고 화살표를 쓰지 않는다 (사기 때문에 물러난 것처럼 읽혔다 — 시간 종료 판은 사기가 그대로였다). 의욕 범위는 낮은 값부터
  function morVsMood(M, r) {
    const led = (M.mkey || []).some((x) => x.k === 'gone' && x.s === 0 && x.l);   // Q119: 용병단이 먼저 물러나고 남은 지원군이 패주 (끝은 후퇴)
    const how = M.end === 'retreat' ? `질서 있게 후퇴${led ? '(남은 지원 부대는 패주)' : ''}` : M.end === 'rout' ? '패주' : M.end === 'time' ? '시간 종료(질서 있게 후퇴)' : M.end === 'wipe' ? '전멸' : null;
    if (!how) return null;
    const ds = (r.members || []).map((m) => m.dm).filter((d) => typeof d === 'number' && d);
    const sg = (d) => `${d > 0 ? '+' : '−'}${Math.abs(d)}`;
    const lo = Math.min(...ds), hi = Math.max(...ds);
    const mood = ds.length ? (lo === hi ? sg(lo) : `${sg(lo)}~${sg(hi)}`) : null;
    return `전투 결과: ${how}${mood ? ` · 단원 의욕 변화: ${mood}` : ''}`;
  }
  // 단원마다 떠난 방식 (기록의 wd — 편성 순서의 줄마다 'o' 후퇴 · 'r' 패주 · 'c' 겁쟁이 달아남): 단원 id → 글
  function morLeft(r) {
    const b = r.battle, out = new Map();
    if (!b || !b.mr || !b.wd || !b.spec || !b.spec.groups) return out;
    const flat = b.spec.groups.flatMap((g) => g.units);
    if (flat.length !== b.wd.length) return out;
    // 90초 시간 끝으로 진 판은 질서 있는 후퇴 (주인 결정 2) — 12-10 고침 전의 기록은 'r' 로 적혀 있어 보일 때 맞춘다
    const timeOut = b.end === 'time' && b.winner !== 0;
    flat.forEach((u, i) => { if (u && u.id && b.wd[i]) out.set(u.id, { o: '후퇴', r: timeOut ? '후퇴' : '패주', c: '겁에 질려 달아남' }[b.wd[i]] || '후퇴'); });
    return out;
  }

  const REPORT_TITLES = { great: '대성공!', success: '의뢰 성공', fail: '의뢰 실패', disaster: '대실패...' };
  // D34: item — 같은 날 귀환 보고 한 창(returnsReport)의 한 항목. 첫 초점·「확인」은 그 창이 갖고, 항목 아래에는 item.foot(전투 보기 줄)을 단다
  // 전환점에는 적 쓰러짐 수가 없다. 직속 처치 수는 지원군·부활을 놓치므로
  // 마지막 재생이 맞으면 재사용하고, 아니면 Q91과 같은 시간 한도 안에서만 나눠 센다.
  const enemyDowns = new WeakMap();
  function countEnemyDown(b, node, fill) {
    if (!turnUsable(b) || b.hash == null) return fill(null);
    if (enemyDowns.has(b)) return fill(enemyDowns.get(b));
    let st = Battle.last();
    const finish = (hash) => {
      const n = hash === b.hash
        ? st.units.filter((u) => u.side === 1 && !u.alive && !u.summon && !u.recruit).length : null;
      enemyDowns.set(b, n);
      fill(n);
    };
    if (st?.real && st.over && Battle.record(st).hash === b.hash) return finish(b.hash);
    st = null;
    scheduleTurn({ node, slice(until) {
      try {
        if (!st) st = Battle.begin(b.spec);
        while (!st.over && performance.now() < until) Battle.step(st);
        if (!st.over) return false;
        finish(Battle.record(st).hash);
      } catch { fill(null); }
      return true;
    } });
  }

  // 이미 끝난 전투의 사실만 표시한다. 예상 띠·승산은 설명에도 넣지 않는다.
  function reportGist(r, M, T0, top, good, reason, notes, turn) {
    const b = r.battle, events = b?.ults || r.replayUlts;
    const ults = Array.isArray(events) ? events.filter((x) => x?.s === 0 || x?.s === 1) : [];
    if (!b && !ults.length) return null;
    const bar = el('div', { class: 'battle-gist', role: 'group', 'aria-label': '전투 요약' });
    const chip = (text, cls, title) => el('span', { class: 'gist-chip ' + cls, text, title });
    const end = b?.end || M?.end;
    const label = { wipe: good ? '전멸시킴' : '아군 전멸', rout: good ? '적 패주' : '전열 붕괴',
      time: good ? '거점 지킴' : '시간 초과', retreat: '전열 붕괴' }[end];
    if (label) bar.append(chip(label, good ? 'good' : 'bad', reason));
    const moment = chip('결정적 순간 …', 'gist-turn');
    const down = chip('쓰러짐 아군 … · 적 …', 'gist-down');
    const show = (T) => {
      const line = turn || turnLine(T);
      if (line) {
        moment.title = line;
        moment.textContent = '결정적 순간 · ' + line.replace(/^(사기 )?전환점: /, '').split(' → ')[0];
        if (!moment.parentNode) bar.append(moment);
      } else moment.remove();
      if (!b) return;
      const own = r.members.filter((m) => m.down).length;
      const ally = own + (T?.supportDown || 0) + (T?.extDown || 0);
      down.title = `직속 ${own} · 지원 ${T?.supportDown || 0} · 외부 ${T?.extDown || 0}`;
      const stages = r.final?.duels ? [...r.final.duels, ...(r.final.raid ? [r.final.raid] : [])] : [b];
      let count = 0, left = stages.length, known = true;
      for (const stage of stages) countEnemyDown(stage, down, (n) => {
        if (n == null) known = false;
        count += n || 0;
        if (!--left) down.textContent = `쓰러짐 아군 ${ally} · 적 ${known ? count : '—'}`;
      });
    };
    if (T0 === undefined) {
      bar.append(moment);
      turnLater(r, moment, (T) => {
        bar.style.minHeight = bar.offsetHeight + 'px';
        show(T);
      });
    } else show(T0);
    if (b) bar.append(down);
    if (top) bar.append(chip('★ ' + top.name, 'warn', '직속 최고 기여 · ' + top.name));
    if (ults.length) {
      const index = notes.findIndex((n) => /^(적 )?궁극기 「/.test(n));
      const attrs = index < 0 ? {} : { type: 'button', onclick: () =>
        bar.parentNode.querySelector('.notes')?.children[index]?.scrollIntoView({ block: 'center' }) };
      const times = (s) => ults.filter((x) => x.s === s).length;
      bar.append(el(index < 0 ? 'span' : 'button', { class: 'gist-chip', ...attrs }, '궁극기 ',
        el('span', { class: 'good', text: '아군 ' + times(0) }), ' · ', el('span', { class: 'bad', text: '적 ' + times(1) })));
    }
    return bar.childElementCount ? bar : null;
  }

  function tacticalReport(b){
    const d=b?.debrief;
    if(!d?.teams?.length)return null;
    const amount=n=>Math.round(n||0).toLocaleString('ko-KR');
    const small=(text,style='muted')=>el('div',{class:'small '+style,text});
    const metric=(title,n)=>el('span',{},title,el('strong',{},amount(n)));
    const lane={center:'중앙',left:'좌익',right:'우익',reserve:'예비'};
    // The debrief preserves the original allied group order, including support troops.
    const groups=b.spec?.groups?.filter(g=>!g.side)||[];
    const teams=d.teams.map((t,i)=>{
      const g=groups[i];
      const orders=d.phases?.length && t.kind==='own' && g?.name===t.name
        ?Game.raidOrderText(g,b.spec?.armySize):'';
      const notes=[];
      for(const [key,name] of [['swaps','교대'],['interrupts','연타 차단'],['evades','산개 회피'],['guards','후열 보호'],['counters','연계 반격 참여']])
        if(t[key])notes.push(name+' '+t[key]+'회');
      const pct=Math.round(100*t.alive/Math.max(1,t.total));
      const row=el('div',{class:'tactic-team'},
        el('div',{class:'tactic-title'},el('b',{},[lane[t.lane],t.name].filter(Boolean).join(' · ')),
          el('span',{},'생존 '+t.alive+'/'+t.total+' · '+pct+'%')),
        t.runeBoosts?small('전술 장비로 거수 피해 강화 '+t.runeBoosts+'회','good'):null,
        orders?small('출격 지시 · '+orders):null,
        t.relief?small(Game.reserveReportText(t.relief)):null,
        t.afterGeneral==='pursue'?small(Game.pursuitReportText(t)):null,
        t.afterGeneral==='regroup'?small('전열 재정비 지시'):null,
        el('div',{class:'tactic-metrics'},metric('준 피해',t.dealt),metric('받은 피해',t.taken),
          metric('보호막 흡수',t.shield),metric('치유',t.healed)),
        t.shared?small('대신 받은 피해 · 방어 적용 전 '+amount(t.shared)):null,
        notes.length?small(notes.join(' · '),'good'):null,
        t.windows?small('지휘 점검 '+t.windows+'회 · 지휘 불가 '+(t.absent||0)+'회 · 판단 실패 '+(t.missed||0)+'회'+
          (t.orders?' · 단원 미수용 '+(t.refused||0)+'/'+t.orders+'회':'')):null);
      return row;
    });
    const stages=(d.phases||[]).map(p=>el('div',{},el('b',{},['경계','격노','폭주'][p.phase]),
      el('strong',{},p.seconds.toFixed(1)+'초'),small('쓰러짐 '+p.downs+'회')));
    const direct=teams.filter((_,i)=>d.teams[i].kind==='own');
    const support=teams.filter((_,i)=>d.teams[i].kind!=='own');
    const linked=b.spec?.groups?.some(g=>g.units.some(u=>u.raidRoles===2));
    return el('details',{class:'tactical-report',open:stages.length?'open':null},
      el('summary',{},'전투 분석 · 아군 '+teams.length+'부대'),
      d.generalDownAt!=null?small('적 지휘관 전사 · '+d.generalDownAt+'초'):null,
      stages.length?el('div',{class:'stage-strip'},stages):null,
      stages.length?small('쓰러짐은 지원군 포함 · 부활 전 쓰러짐도 집계'):null,
      Number.isFinite(d.partPct)?el('div',{class:'cohesion'},el('span',{class:'small',text:'부위 파괴 '+d.partPct+'%'}),
        el('div',{class:'bar thin'},el('div',{class:'bar-fill f-cohesion',style:'width:'+d.partPct+'%'}))):null,
      stages.length && typeof d.broken==='boolean'?small(d.broken?'부위 파괴 성공':'부위 파괴 미달',d.broken?'good':'muted'):null,
      linked?small('연계 '+d.links+'회 · 반격 '+d.counters+'회 · 반격 피해 '+amount(d.returned)+
        (d.links?' · 첫 연계 '+d.firstLink+'초':' · 중앙 교대와 양익 대응, 대장 상태를 확인하세요.'),d.links?'good':'warn'):null,
      direct,
      support.length?el('details',{},el('summary',{},'지원군·외부 부대 '+support.length+'개'),support):null,
      small('지휘는 전투 시작부터 2초마다 점검합니다. 생존은 전투 종료 시점이며 후퇴한 인원도 포함합니다.'));
  }
  function missionReport(r, item) {
    const titles = REPORT_TITLES;
    const good = r.outcome === 'great' || r.outcome === 'success';
    const end = r.battle?.end;
    const timedOut = !good && end === 'time';
    const M = morOf(r);   // MOR: 사기 규칙 전투면 까닭 줄·전환점·단원별 표시를 사기 기록으로
    const successions = M ? successionsOf(r.battle) : [];
    if (successions.length) M.exactTime = true;
    const reason = M ? morReason(M, good, r.outcome === 'disaster') : end === 'retreat' ? '아군이 전열을 잃고 물러났습니다.'
      : end === 'wipe' ? (good ? '적을 모두 쓰러뜨렸습니다.' : '아군이 모두 쓰러졌습니다.')
      : end === 'rout' ? (good ? '적이 달아났습니다.' : '아군이 패주했습니다.')
      : end === 'time' ? (good ? '아군이 제한 시간 동안 거점을 지켰습니다.' : '제한 시간 안에 적을 쓰러뜨리지 못해 패배했습니다.')
      : null;
    const c = r.quest;
    // Q78 전환점. Q91: 아직 세지 않은 판(T0 undefined)은 창을 먼저 그리고 나중에 채운다
    const T0 = turnNow(r), turn = M && morTurn(M);
    const left = M ? morLeft(r) : null;
    // 굴림 모드 재생에서 터진 궁극기 (P3): 결과는 굴림이 정했고 방금 본 재생의 것이다 (전투 모드는 r.notes 에 이미 있다)
    const notes = r.battle || !r.replayUlts ? r.notes : r.notes.concat(r.replayUlts.map(ultNote).filter(Boolean));
    const members = el('div', { class: 'report-members' });
    // 전투 판정 보고서: 단원마다 피해·처치·치유 (m.bt, 화면 눈금). 피해+치유가 가장 큰 단원에게 ★. 옛 보고서에는 없다
    const score = (m) => (m.bt ? (m.bt.dealt || 0) + (m.bt.healed || 0) : 0);
    const topScore = Math.max(0, ...r.members.map(score));
    const top = topScore > 0 ? r.members.find((m) => score(m) === topScore) : null;
    const contribLine = (m) => {
      if (!m.bt) return null;
      const b = m.bt, parts = [];
      if (b.dealt || (!b.healed && !b.kills)) parts.push(`피해 ${b.dealt || 0}`);
      if (b.kills) parts.push(`처치 ${b.kills}`);
      if (b.healed) parts.push(`치유 ${b.healed}`);
      return el('div', { class: 'small muted contrib', title: `받은 피해 ${b.taken || 0}` }, m === top ? el('b', { class: 'good', title: '직속 단원 가운데 피해+치유가 가장 큰 단원', text: '★ ' }) : null, parts.join(' · '));
    };
    // L11: 부상 일수는 귀환 때 굴린 값 — 같은 날 회복(js/game.js nextDay)이 이미 지나갔으면 지금 남은 날을 함께 (그날 읽는 보고서만, 읽기만)
    const injText = (m) => {
      const mm = r.day != null && r.day === Game.state.day ? Game.state.mercs.find((x) => x.id === m.id) : null;
      if (!mm) return `부상량 ${m.injury}(귀환 당시)`;
      // L14: 남은 날은 부상량이 아니라 단원 상세·출격 창과 같은 복귀 예정일 (Game.injuryBackDay — 실제 하루 회복량)
      const back = mm.status === 'injured' ? Game.injuryBackDay(mm) : 0;
      // L14·L16: 복귀 날을 함께 적을 때는 굴린 값을 「부상량」으로 (「부상 3일 · 43일차 복귀」처럼 서로 어긋나 읽히지 않게 — 표시만, m.injury 그대로)
      return back ? `부상량 ${m.injury} · ${back}일차 복귀 예정` : back === 0 ? `부상량 ${m.injury} · 귀환한 해에 회복` : `부상량 ${m.injury}(귀환 당시)`;
    };
    // L11: 상한 안내 — 숫자 뒤에 「만」을 붙이지 않는다(「100만」으로 읽힘). 까닭은 단원 카드와 같은 갈래 (지금 단원 상태로 읽기만 — 보고에는 expCap 만 저장)
    const expCapTip = (rm) => {
      const mm = Game.state.mercs.find((x) => x.id === rm.id);
      const why = !mm ? '' : Game.isCaptain(mm) ? ' (최고 레벨)' : mm.hcls ? (Game.heroNextCap(mm) ? ' (이야기를 진행해야 성장합니다)' : ' (최고 단계)')
        : Game.classTier(mm) < 2 ? ' (승급하면 다시 자랍니다)' : ' (최고 단계)';
      return `받을 경험치 ${rm.expCap} · 쌓인 경험치 ${rm.exp} — 레벨 상한${why}`;
    };
    r.members.forEach((m) => {
      members.append(el('div', { class: `report-member ${m.dead ? 'dead' : ''}` },
        standeeFace(m.look, 'portrait', 80, 3),
        el('div', { class: 'name', text: m.name }),
        contribLine(m),
        m.dead ? el('div', { class: 'bad' }, icon('skull'), ' 전사')
          : el('div', {},
            // L11: 실제로 쌓인 경험치 (특성 배율·상한 반영). 상한에 막혀 버려진 몫이 있으면 「(상한)」
            el('div', { class: 'small', title: m.expCap != null ? expCapTip(m) : null, text: `경험치 +${m.exp}${m.expCap != null ? ' (상한)' : ''}` }),
            m.tuition ? el('div', { class: 'good small', text: '은퇴 지도진 · 경험치 +' + m.tuition + '%' }) : null,
            m.cu ? el('div', { class: 'good small', title: '길드 기대 레벨보다 낮은 단원은 경험치를 더 받습니다', text: `경험치 ×${m.cu} (선배들의 지도)` }) : null,
            m.levelUp ? el('div', { class: 'good small', text: '레벨 상승!' }) : null,
            // 전투 모드: 전투에서 실제로 쓰러진 단원만 표시한다 (부상은 쓰러졌거나 크게 다친 단원에게만 생긴다)
            m.down ? el('div', { class: 'bad small', text: m.injury ? `쓰러짐 · ${injText(m)}` : '쓰러짐' })
              : m.injury ? el('div', { class: 'bad small', text: injText(m) })
              // 전투 모드: 살아서 물러난 단원 (쓰러짐과 다르다 — Q26)
              : m.fled ? el('div', { class: 'warn small', text: (left && left.get(m.id)) || '후퇴' }) : null,
            // MOR: 사기 규칙 전투 — 이 전투로 바뀐 의욕 (단원마다, 특성 배율·하락 없음 효과까지 반영한 실제 변화)
            m.dm ? el('div', { class: `small ${m.dm > 0 ? 'good' : 'bad'}`, text: `의욕 ${m.dm > 0 ? '+' : '−'}${Math.abs(m.dm)}` }) : null)));
    });
    r.ext.forEach((e) => {
      members.append(el('div', { class: `report-member ext ${e.betrayed ? 'dead' : ''}` },
        standeeFace(e.look, 'portrait', 80, 3),
        el('div', { class: 'name small', text: e.name }),
        e.betrayed ? el('div', { class: 'bad small', text: '배신' }) : el('div', {},
          el('div', { class: `small ${e.loyalty >= 0 ? 'good' : 'bad'}`, text: `충성도 ${signed(e.loyalty)}` }),
          e.lost ? el('div', { class: 'bad small', text: `인원 -${e.lost}` }) : null)));
    });
    const effects = effectLines(r);
    const gist = reportGist(r, M, T0, top, good, reason, notes, turn);
    return el('div', { class: 'report' },
      // 첫 초점은 제목(확인 버튼이 아니라): 「결과 보기」에서 Enter 를 두 번 눌러도 보고서가 바로 닫히지 않는다
      el('div', { class: `report-banner ${good ? 'good' : 'bad'} ${r.outcome}`, text: titles[r.outcome], tabindex: item ? null : '-1', 'data-autofocus': item ? null : '' }),
      el('h3', { text: c.title }),
      gist,
      reason && (!gist || M) ? el('p', { class: `small report-end ${good ? 'muted' : 'bad'}`, text: reason }) : null,
      el('div', { class: 'small muted', text: `${PROVINCES[c.province].name} · 의뢰주 ${FACTIONS[c.issuer].name}${c.target ? ` · 대상 ${FACTIONS[c.target].name}` : ''}` }),
      r.battle ? el('div', { class: 'small muted', text: battleHeadLine(r, timedOut, M?.exactTime) }) : null,
      turn ? el('div', { class: 'small report-turn', text: turn }) : null,
      // MOR: 사기 흐름(시작·끝·고비)과, 진 판이면 전투 사기(편)·의욕(단원)을 가른 한 줄 (D38)
      M ? el('div', { class: 'small muted', text: morFlow(M) }) : null,
      ...(successions.length ? successionTimeline(M, successions, good) : []),
      M && !good && morVsMood(M, r) ? el('div', { class: 'small muted', text: morVsMood(M, r) }) : null,
      r.final && r.final.duels ? kingsReport(r) : null,
      // 최종 결전을 한 번 전투로 치른 보고(굴림 모드·사천왕 전 판): 집결 카드가 없으니 여기 결전 그림을 싣는다 (사천왕 판은 집결 카드에서 보였다)
      c.final && !(r.final && r.final.duels) ? eventArt('final') : null,
      tacticalReport(r.battle),
      members,
      el('div', { class: 'report-rewards' },
        el('span', {}, icon('coin'), ` ${signedGold(r.gold)}`),
        el('span', {}, icon('star'), ` ${signed(r.rep)}`)),
      // L12: 명성 0 바닥에 막힌 손실 (r.repNom: 명목, r.rep: 실제 — js/contract.js)
      r.repNom ? el('div', { class: 'small muted', text: r.rep ? `명성 하한 0: ${signed(r.repNom)} 대신 ${signed(r.rep)}` : `명성 하한 0: ${signed(r.repNom)} 대신 변화 없음` }) : null,
      r.share ? el('div', { class: 'small muted', text: `외부 용병단 몫 ${goldNum(r.share)} 금화 지급` }) : null,
      effects.length ? el('div', { class: 'chips' }, effects) : null,
      notes.length ? el('div', { class: 'small notes' }, notes.map((n) => el('div', { text: `• ${n}` }))) : null,
      // L10 H3: 진 개인 의뢰 — 영웅이 살아 있으면 같은 장 의뢰가 다시 걸린다 (js/contract.js resolveMission c.story). 다시 걸린 의뢰가 있을 때만 (읽기만)
      !good && c.story && Game.state.contracts.some((x) => x.story && x.story.hero === c.story.hero && x.story.ch === c.story.ch)
        ? el('p', { class: 'small warn', text: '이야기는 아직 끝나지 않았습니다. 같은 의뢰에 다시 도전할 수 있습니다.' }) : null,
      // UIB2 (Q123 #4): 최종 결전에 이겼는데 게임이 끝나지 않은 날 (js/faction.js defeatCalamity — 그날 엔딩·파산이면 s.over 가 있어 적지 않는다). 다음 일은 이름 없이 볼 곳만
      good && c.final && !(c.endgame?.slot<4) && !Game.state.over ? el('p', { class: 'small warn final-goes-on', text: '이 승리로 게임이 끝나지 않았습니다. 이어지는 소식과 세력 탭을 확인하세요.' }) : null,
      item ? item.foot : el('div', { class: 'modal-actions' }, el('button', { class: 'btn primary guard', text: '확인', onclick: finishSlot })));
  }

  // 대화 (한 줄씩 타자기 효과), 마지막에 선택지가 있으면 고르게 한다
  // 첫 용병대장 선택: 한 명을 고르면 다른 후보는 떠난다
  // Q96-1: 첫 대장 카드의 「함께 두기 좋은 역할」 (대장 기본 계열별, 표시 전용)
  const STARTER_PARTNER = {
    warrior: '뒤에서 공격할 궁수·마법사, 회복할 성직자',
    archer: '앞줄을 버틸 전사, 회복할 성직자',
    mage: '앞줄을 버틸 전사, 회복할 성직자',
    cleric: '앞줄을 버틸 전사, 뒤에서 공격할 궁수·마법사',
    rogue: '앞줄을 버틸 전사, 회복할 성직자',
  };
  function replayGoals() {
    const book = RunCodex.load();
    const last = book.runs[book.runs.length - 1];
    if (!last) return null;
    const ending = last.ending ? RunCodex.name(book, 'endings', last.ending) : '엔딩 없음';
    const list = RunCodex.medalList();
    const goals = list.filter(m => !m.hidden && !book.medals[m.id]).slice(0, 3);
    return el('details', { class: 'replay-goals small' },
      el('summary', { 'data-fkey': 'replay-goals', text: '지난 회차 · 다음 목표' }),
      el('p', { text: `지난 판: ${last.guildName} · ${last.day}일차 · ${last.rank}등급 · ${ending}` }),
      el('p', { class: 'good', text: `길드 훈장 ${Object.keys(book.medals).length}/${list.length}` }),
      goals.length ? goals.map(m => el('p', { text: '◇ ' + m.title + ' — ' + m.hint }))
        : el('p', { text: '공개 훈장을 모두 얻었습니다.' }));
  }

  function directorForm(){
    const name=el('input',{maxlength:14,value:'에린','aria-label':'단장 이름'});
    const origin=el('select',{'aria-label':'단장 출신'},Object.entries(Game.directorOrigins).map(([k,[label,focus]])=>
      el('option',{value:k,text:label+' · '+Game.directorSkills[focus][0]+' 30'})));
    const node=el('div',{class:'card director-office'},el('b',{text:'단장 · 나의 출신'}),
      el('div',{class:'row-inline'},name,origin),
      el('div',{class:'small muted',text:'30세 F등급으로 취임합니다. 출신에 따라 등급별 능력이 정해지며 매년 경력 1년을 쌓습니다. 50세부터 노화가 시작됩니다.'}));
    return {node,apply:()=>Game.beginDirector(origin.value,name.value)};
  }
  function openStarterChoice() {
    if (!Game.needsStarter()) return finishSlot();
    // 난이도 순(쉬움 → 어려움)으로 보여 준다. 같은 난이도 안에서는 원래 순서
    const director=Game.yearTurns&&!Game.director()?directorForm():null;
    const order = STARTER_CAPTAINS.slice().sort((a, b) => (STARTER_DIFFICULTY[a] || 2) - (STARTER_DIFFICULTY[b] || 2));
    const cards = order.map((k) => {
      const C = CAPTAINS[k], CC = CAPTAIN_CLASSES[k], d = STARTER_DIFFICULTY[k] || 2;
      return el('div', { class: 'promo-card starter-card' },
        el('div', { class: `diff-badge d${d}`, text: `난이도 ${STARTER_DIFF_NAMES[d]}` }),
        el('div', { class: 'portrait-wrap' }, artPortrait(Art.idOf.captain(k), { cls: CC.style, cap: k, ...C.look }, 'big-portrait', 5)),
        el('div', { class: 'name', text: C.name }),
        el('div', { class: 'small muted', text: C.title }),
        el('div', { class: 'skill adv', text: CC.name }),
        el('div', { class: 'small', text: CC.desc }),
        // Q96-1: 누구와 잘 맞는지 — 대장의 기본 계열(CC.style)로만 정하는 한 줄 (승률·수치 없음)
        STARTER_PARTNER[CC.style] ? el('div', { class: 'small muted', text: `함께 두기 좋은 역할: ${STARTER_PARTNER[CC.style]}` }) : null,
        el('div', { class: 'small pitch', text: `“${C.pitch[0][1]}”` }),
        el('button', { class: 'btn primary guard', onclick: () => { director?.apply(); Game.state.reportSlot = null; Game.chooseStarter(k); finishSlot(); } }, `${C.name}${josa(C.name, '과', '와')} 시작한다`),
        // Q67: 난이도·역할·고르기 단추를 먼저 읽게 — 기술 3개·수치·능력치는 접어 둔다 (글은 그대로, 펼치면 전부)
        el('details', { class: 'starter-skills small' }, el('summary', { text: '기술 보기' }),
          skillList({ actives: CC.acts.map((b) => ({ name: b.name, battle: describeBattle(b) })),
            passive: { name: CC.lead.name, desc: `지휘: ${describeLead(CC.lead, Game.battleMode())}`, lead: true }, passives: CC.lead.p ? [passiveLine(CC.lead.p)] : [], ult: ultLine(k) }, { compact: true }),
          el('div', { class: 'small muted', text: `힘 ${CC.base.str} · 민첩 ${CC.base.dex} · 지력 ${CC.base.int} · 체력 ${CC.base.hp}` })));
    });
    openModal(el('div', {},
      eventArt('start'),director?.node,
      el('h2', { text: `첫 용병대장을 고르세요 (${cards.length}명)` }),
      replayGoals(),
      el('p', { class: 'muted small', text: `용병단을 이끌 대장입니다. 대장은 고유 직업, 전투 기술 2개와 지휘 능력을 갖춘 단 한 명뿐인 인물이며, 선택받지 못한 ${STARTER_CAPTAINS.length - 1}명은 다시 만날 수 없습니다. 난이도(쉬움·보통·어려움)는 이 대장으로 시작한 길드가 얼마나 수월하게 자리 잡는지를 뜻합니다. 앞줄이 버티는 동안 뒤에서 공격하거나 회복할 대원을 함께 두면 안정적입니다. ${Game.capRumorOn()
        ? '이후 대장은 길드 등급이 오르면 길드를 지켜보기 시작합니다. 길드가 그 대장의 눈에 들면 어디에 머무는지 소문이 들려오고, 지도에 나오는 안내대로 지부나 본거지로 연락하면(아직 등급이 닿지 않은 영지는 등급부터) 찾아와 여러 명을 얻을 수 있습니다.'   // CR · D51 C1: 등급 미달 영지는 지부를 못 열고 우회도 없다 (js/faction.js canBranchWhy 'rank' — js/captains.js capContact)
        : '이후 대장은 길드 등급이 오를 때 공개되는 대장별 영입 과제를 달성해 여러 명을 얻을 수 있습니다.'}` }),
      // Q79: 돌이킬 수 없는 선택 전에 메뉴의 「플레이 방법」을 여기서 펼쳐 읽는다 (같은 글 — helpBlock). 펼쳐도 고르기는 그대로이고 창을 바꾸지 않는다
      el('details', { class: 'starter-help small' }, el('summary', { 'data-fkey': 'starter-help', text: '플레이 방법 — 고르기 전에 펼쳐 읽기' }), helpBlock(false)),
      el('div', { class: 'starter-choices' }, cards)), true);
  }

  // 지역 보스 출현 공지 (Game.checkBosses, js/contract.js — 제목 「지역 보스 출현: <이름>」, 옛 저장은 「재앙 출현: <이름>」)면 그 BOSSES 키(= 영지 id), 아니면 null.
  // 큰 재앙 대두(세력 재앙)·토벌 공지는 해당 없음
  function bossRiseKey(r) {
    if (!r || r.special !== 'notice' || !r.enemy || typeof BOSSES === 'undefined') return null;
    return Object.keys(BOSSES).find((k) => BOSSES[k].enemy === r.enemy && (r.title === `지역 보스 출현: ${BOSSES[k].name}` || r.title === `재앙 출현: ${BOSSES[k].name}`)) || null;
  }
  // Q67: 지역 보스 공지의 칩·설명 (세력인 큰 재앙과 구별 — 세력 탭 봉인 안내와 같은 말). 지역 보스는 그 지방의 토벌 의뢰 하나뿐 — 땅을 차지하거나 번지지 않는다
  // (js/contract.js checkBosses·defeatBoss: 보스는 의뢰를 올리고 이기면 사라질 뿐), 토벌 의뢰는 마감 없음 (STORY_EXPIRES)
  const BOSS_RISE_NOTE = '큰 재앙(세력)과 달리 한 영지에만 자리 잡은 우두머리입니다. 다른 땅으로 번지지 않습니다. 토벌 의뢰는 마감이 없습니다.';
  function bossRiseKicker(k) {
    return el('div', { class: 'dialog-kicker small' }, el('span', { class: 'chip warn', text: '지역 보스' }), PROVINCES[k] ? ` ${PROVINCES[k].name}` : null);
  }
  // 지역 보스 출현 요약 (2건 이상): 보스마다 작은 초상 · 이름 · 영지 · 소식 첫 문장. 첫 건은 칸(reportSlot)에, 나머지는 대기열에 있다 —
  // 「확인」이 나머지를 대기열에서 빼고 칸을 비우며 한 번에 저장한다
  function openBossRiseSummary(items) {
    const firstSentence = (t) => { const m = /^.*?다\.(?=\s|$)/.exec(t || ''); return m ? m[0] : t || ''; };
    const rows = items.map((r) => {
      const k = bossRiseKey(r), b = BOSSES[k], intro = Game.guildText((r.lines && r.lines[0] && r.lines[0][1]) || b.intro);
      const face = Art.img(Art.idOf.boss(k), 'boss-rise-face art-portrait') || monsterPicture(r.enemy, 56, 'boss-rise-face', 2);
      return el('div', { class: 'boss-rise-row' },
        el('div', { class: 'boss-rise-pic' }, face),
        el('div', { class: 'boss-rise-text' },
          el('div', { class: 'boss-rise-name' }, el('b', { text: b.name }), PROVINCES[k] ? el('span', { class: 'chip', text: PROVINCES[k].name }) : null,
            r.lines && r.lines.length > 1 ? el('span', { class: 'chip', text: '소문' }) : null),
          el('div', { class: 'small', title: intro, text: firstSentence(intro) })));
    });
    const done = () => {
      const q = Game.state.pendingReports;
      items.slice(1).forEach((x) => { const i = q.indexOf(x); if (i >= 0) q.splice(i, 1); });
      finishSlot();
    };
    openModal(el('div', { class: 'dialog boss-rise' },
      el('div', { class: 'dialog-kicker small' }, el('span', { class: 'chip warn', text: '지역 보스' })),   // Q67
      el('div', { class: 'dialog-title', text: `지역 보스 출현: ${items.length}마리` }),
      el('p', { class: 'small muted', text: '여러 지역에서 같은 날 지역 보스가 나타났습니다. 큰 재앙(세력)과 달리 저마다 한 영지에만 자리 잡은 우두머리입니다. 다른 땅으로 번지지 않습니다. 토벌 의뢰는 마감이 없습니다.' }),   // Q67 · L10 C7: 「재앙급 괴물」 → 「지역 보스」 (제목·칩과 같은 이름)
      el('div', { class: 'boss-rise-list' }, rows),
      el('div', { class: 'dialog-foot small', text: `의뢰 목록에 토벌 의뢰 ${items.length}건이 올라왔습니다. 마감은 없습니다.` }),
      el('div', { class: 'modal-actions' }, el('button', { class: 'btn primary guard', text: '확인', onclick: done }))), true);
  }

  // 봉인 공명 소식 (Game.resonate, js/faction.js — 제목 「봉인 공명」, factions [지금 재앙])이면 그 재앙 키, 아니면 null. 같은 재앙끼리만 모은다
  function resonanceKey(r) {
    if (!r || r.special !== 'news' || r.title !== '봉인 공명' || typeof r.text !== 'string') return null;
    const f = r.factions && r.factions[0];
    return f && FACTIONS[f] ? f : null;
  }
  // 문장 단위로 자른다 (마침표·물음표·느낌표 + 공백). 줄바꿈이 든 글은 자르지 않는다 (null — 전문을 그대로 늘어놓는다)
  const sentencesOf = (t) => (/\n/.test(t) ? null : t.trim().split(/(?<=[.!?])\s+/));
  // 봉인 공명 요약 (2건 이상): 글들을 비교해 문장 경계에서 가장 긴 같은 뒷말을 찾는다 (문구가 바뀌어도 그대로 — 고정 문장을 박지 않음).
  // 봉인마다 앞부분 한 줄, 같은 뒷말은 한 번, 「<재앙>의 국력이 N번 더 거세졌습니다」 (N = 모은 소식 수 — 공명 한 번이 소식 한 건). 같은 뒷말이 없으면 전문을 늘어놓는다
  function openResonanceSummary(items) {
    const cal = resonanceKey(items[0]), F = FACTIONS[cal];
    const parts = items.map((r) => sentencesOf(r.text));
    let k = 0;
    if (parts.every(Boolean)) {
      const min = Math.min(...parts.map((p) => p.length));
      while (k < min - 1 && parts.every((p) => p[p.length - 1 - k] === parts[0][parts[0].length - 1 - k])) k++;
    }
    const own = items.map((r, i) => (k ? parts[i].slice(0, parts[i].length - k).join(' ') : r.text));
    const tail = k ? parts[0].slice(-k).join(' ') : '';
    const done = () => {
      const q = Game.state.pendingReports;
      items.slice(1).forEach((x) => { const i = q.indexOf(x); if (i >= 0) q.splice(i, 1); });
      finishSlot();
    };
    return openModal(el('div', { class: 'report news resonance-sum' },
      el('div', { class: 'report-banner news-banner', text: `봉인 공명 ${items.length}건`, tabindex: '-1', 'data-autofocus': '' }),
      el('div', { class: 'news-flags' }, factionFlag(cal, 4, true)),
      el('div', { class: 'res-list' }, own.map((t) => el('p', { class: 'res-row', text: t }))),
      tail ? el('p', { text: tail }) : null,
      // L16: 공명은 더하기 (기본 국력 × (1 + 0.15 × 공명 수)) — 지금 쌓인 공명 수로 누적 % 를 함께 (그 재앙이 아직 깨어 있을 때만)
      el('p', { class: 'res-count', text: `${F.name}의 국력이 ${items.length}번 더 거세졌습니다.${Game.state.calamity === cal && Game.state.resonance ? ` 기본 국력 대비 누적 +${Math.round(WORLD.rules.calamity.resonanceMul * 100 * Game.state.resonance)}%.` : ''}` }),
      el('div', { class: 'modal-actions' }, el('button', { class: 'btn primary guard', text: '확인', onclick: done }))), true);
  }

  // D34: 모은 창의 「확인」 — 첫 건은 칸(reportSlot)에, 나머지는 대기열에 있다. 나머지를 대기열에서 빼고 칸을 비우며 한 번에 저장한다
  const finishItems = (items) => () => {
    const q = Game.state.pendingReports;
    items.slice(1).forEach((x) => { const i = q.indexOf(x); if (i >= 0) q.splice(i, 1); });
    finishSlot();
  };

  // ───────── D34: 같은 날 보통 의뢰 귀환 보고 한 창 (주인 12-09, docs/agents/reports/gpt-qa.md D34 「합치기 후보」 1) ─────────
  // 보통 의뢰: 영입 시험과 같은 뜻 (Game.capTrialPlain — 이야기·지역 보스·원정·결전·사천왕·재앙·영웅 갈래·「속삭임 끊기」·대장 장·후원 작전이 아닌 의뢰).
  // 특수 결전·이야기 보고는 지금처럼 따로 본다. 엔진은 그대로 한 건씩 넣고 나머지는 확인할 때까지 대기열에 둔다 (새로고침하면 다시 모인다 — 저장 모양 그대로)
  const plainReturn = (r) => !!(r && !r.special && r.quest && !r.final && typeof Game.capTrialPlain === 'function' && Game.capTrialPlain(r.quest));
  // r 이 보통 귀환 보고이고 대기열에 같은 날 보통 귀환 보고가 더 있으면 [r, …대기열 차례], 아니면 null
  function returnGroup(r) {
    if (!plainReturn(r)) return null;
    const rest = Game.state.pendingReports.filter((x) => x !== r && plainReturn(x));
    return rest.length ? [r, ...rest] : null;
  }
  // D34 검토: 칸에 항목 번호를 적어 둔다 — slot.watched: 끝까지 본 전투 (「결과 보기」·「모두 건너뛰기」로 넘긴 판은 아니다 → 「다시 보기」 글),
  // slot.noReplay: 엔진이 바뀌어 돌릴 수 없는 옛 기록 (단추 대신 짧은 안내). 화면 글만 — 결과·대기열은 그대로
  const markRet = (slot, key, i) => {
    if (!slot) return;
    const a = Array.isArray(slot[key]) ? slot[key] : (slot[key] = []);
    if (!a.includes(i)) { a.push(i); if (Game.state.reportSlot === slot) Game.save(); }
  };
  const retHas = (slot, key, i) => !!(slot && Array.isArray(slot[key]) && slot[key].includes(i));
  // 전투 머리: 의뢰 이름 — 영지 · 귀환 n/N (보통 보고서 전투 머리와 같은 모양)
  function returnBattleHead(battle, r, i, n) {
    const head = battle.querySelector('.battle-head');
    if (!head) return false;
    const parts = [el('span', { class: 'battle-title', text: r.quest.title }), ' — ', el('span', { class: 'battle-region', text: PROVINCES[r.quest.province].name })];
    if (n > 1) parts.push(el('span', { class: 'small muted battle-count', text: ` · 귀환 ${i + 1}/${n}` }));
    head.firstChild.replaceWith(...parts);
    return true;
  }
  // 칸의 단계: 'battle' 이면 전투를 차례로 (slot.part — 새로고침하면 그 전투부터), 다 보면(또는 모두 건너뛰면) 한 보고 창
  function presentReturns(items, slot) {
    if (slot.stage !== 'battle') return openReturns(items);
    const alive = () => Game.state.reportSlot === slot;
    const toReport = () => { if (!alive()) return; slot.stage = 'report'; delete slot.part; Game.save(); openReturns(items); };
    playReturns(items, Math.min(slot.part | 0, items.length - 1), toReport, (i) => { if (slot.part !== i) { slot.part = i; Game.save(); } }, alive, slot);
  }
  function playReturns(items, i, onEnd, onStep, alive, slot) {
    if (!alive()) return;
    if (i >= items.length) { onEnd(); return; }
    onStep(i);
    const r = items[i];
    const battle = Battle.play(r, (ended) => { if (!alive()) return; if (ended) markRet(slot, 'watched', i); playReturns(items, i + 1, onEnd, onStep, alive, slot); });
    // 엔진이 달라져 맞지 않는 옛 기록: Battle.play 가 곧바로 다음 전투로 넘긴다 (보고 창에는 단추 대신 안내)
    if (!returnBattleHead(battle, r, i, items.length)) { markRet(slot, 'noReplay', i); return; }
    const foot = battle.querySelector('.modal-actions');
    // 건너뛴 전투도 보고 창의 「전투 보기」로 다시 볼 수 있다
    // UIB2 (Q123 #10): 같은 날 여러 귀환일 때 — 이 전투만 건너뛰기(마지막이면 결과 보기) / 남은 전투 모두
    if (foot) {
      if (items.length > 1) skipPairFoot(foot, () => { Battle.stop(); if (alive()) onEnd(); }, SKIP_ALL_TIP, i === items.length - 1);
      else foot.append(el('button', { class: 'btn small', text: '모두 건너뛰기', onclick: () => { Battle.stop(); if (alive()) onEnd(); } }));
    }
    openModal(battle, true);
    renderTop();
  }
  // 한 보고 창을 연다. at: 다시 보기에서 돌아온 항목 — 그 단추로 스크롤·초점
  function openReturns(items, at) {
    openModal(returnsReport(items), true);
    renderTop();
    if (at == null) return;
    const box = $('#modal .modal-body').querySelector(`.ret-item[data-ret="${at}"]`);
    const b = box && box.querySelector('.ret-watch');
    if (b) { b.scrollIntoView({ block: 'center' }); b.focus({ preventScroll: true }); }
    else if (box) { const note = box.querySelector('.ret-acts') || box; note.scrollIntoView({ block: 'center' }); }   // D34 검토: 다시 볼 수 없는 기록 — 안내 자리로
  }
  const RET_NO_REPLAY = '엔진이 바뀐 옛 기록이라 이 전투는 다시 볼 수 없습니다.';
  // 항목의 「전투 보기」·「다시 보기」: 그 의뢰의 전투를 다시 돌리고 (보기 전용 — 결과·저장은 그대로) 끝나면 이 창으로 돌아온다
  function replayReturn(items, i) {
    const slot = Game.state.reportSlot, r = items[i];
    const battle = Battle.play(r, (ended) => { if (Game.state.reportSlot !== slot) return; if (ended) markRet(slot, 'watched', i); openReturns(items, i); });
    // 엔진이 바뀐 옛 기록: Battle.play 가 곧바로 onDone 을 불러 이 창을 다시 연다 — 그때는 단추 대신 안내가 선다
    if (!returnBattleHead(battle, r, i, items.length)) { markRet(slot, 'noReplay', i); toast(RET_NO_REPLAY); return; }
    openModal(battle, true);
    renderTop();
  }
  // 창: 「귀환 보고 N건」 · 결과 차례 목록 · 합계 · 의뢰마다 보고서 전부(결과·전투 보기·효과·보상·메모 — 접지 않고 쌓는다) · 「확인」
  function returnsReport(items) {
    const slot = Game.state.reportSlot, n = items.length;
    const good = (r) => r.outcome === 'great' || r.outcome === 'success';
    const sum = (k) => items.reduce((a, r) => a + (r[k] || 0), 0);
    const list = items.map((r, i) => {
      const watch = retHas(slot, 'noReplay', i) ? el('span', { class: 'small muted ret-noreplay', text: RET_NO_REPLAY })
        : el('button', { class: 'btn small guard ret-watch', text: retHas(slot, 'watched', i) ? '다시 보기' : '전투 보기', onclick: () => replayReturn(items, i) });
      return el('section', { class: 'ret-item', 'data-ret': String(i) },
        el('div', { class: 'ret-num small muted', text: `귀환 ${i + 1}/${n}` }),
        missionReport(r, { foot: el('div', { class: 'ret-acts' }, watch) }));
    });
    return el('div', { class: 'report returns' },
      el('div', { class: 'report-banner ret-banner', text: `귀환 보고 ${n}건`, tabindex: '-1', 'data-autofocus': '' }),
      el('p', { class: 'small muted', text: `오늘 돌아온 의뢰 ${n}건의 결과입니다. 돌아온 차례대로 아래에 모두 적었습니다. 「모두 건너뛰기」는 전투 연출만 건너뜁니다. 이 창을 닫으면 결과 요약은 일지에서 볼 수 있습니다.` }),   // Q96-6
      el('ol', { class: 'ret-index small' }, items.map((r) => el('li', {},
        el('span', { class: `chip small ${good(r) ? 'good' : 'bad'}`, text: REPORT_TITLES[r.outcome] }), ` ${r.quest.title}`))),
      el('div', { class: 'report-rewards ret-sum' }, el('span', { class: 'small muted', text: '합계' }),
        el('span', {}, icon('coin'), ` ${signedGold(sum('gold'))}`), el('span', {}, icon('star'), ` ${signed(sum('rep'))}`)),
      list,
      el('div', { class: 'modal-actions' }, el('button', { class: 'btn primary guard', text: '확인', onclick: finishItems(items) })));
  }

  // ───────── D34: 선택 없는 전쟁 발발·강화 조약을 「세계 소식」 한 창에 (주인 12-09, D34 「합치기 후보」 2) ─────────
  // 세력 일과(worldDaily)의 두 소식만 — 전면전 갈림길·재앙·봉인·선택 있는 알림과는 합치지 않는다. 항목마다 원래 제목·깃발·글 그대로, 원래 차례
  const WORLD_NEWS = ['전쟁 발발', '강화 조약'];
  const worldNewsItem = (r) => !!(r && r.special === 'news' && WORLD_NEWS.includes(r.title) && typeof r.text === 'string' && !r.choice);
  // 칸의 소식 r 과 같이 볼 대기열의 전쟁·강화 소식. 다른 일반 소식(장비 대여 등)은 건너 보되, 의뢰 보고서·알림·대화·봉인 소식·엔딩에서 멈춘다
  // (그 뒤의 소식은 앞 사건의 결과일 수 있다 — 결전 결과의 강화, 재해가 멈춘 전쟁)
  function worldNewsGroup(r) {
    if (!worldNewsItem(r)) return null;
    const out = [r];
    for (const x of Game.state.pendingReports) {
      if (x === r) continue;
      if (worldNewsItem(x)) out.push(x);
      else if (!x || x.special !== 'news' || /봉인/.test(String(x.title))) break;
    }
    return out.length > 1 ? out : null;
  }
  function openWorldNews(items) {
    return openModal(el('div', { class: 'report news world-news' },
      el('div', { class: 'report-banner news-banner', text: `세계 소식 ${items.length}건`, tabindex: '-1', 'data-autofocus': '' }),
      el('div', { class: 'wn-list' }, items.map((r) => el('section', { class: 'wn-item' },
        el('div', { class: 'wn-title', text: r.title }),
        el('div', { class: 'news-flags' }, (r.factions || []).filter((f) => FACTIONS[f]).map((f) => factionFlag(f, 3, true))),
        String(r.text).split('\n').map((t) => el('p', { class: /^[①-⑳·]/.test(t) ? 'news-li' : '', text: t }))))),
      el('div', { class: 'modal-actions' }, el('button', { class: 'btn primary guard', text: '확인', onclick: finishItems(items) }))), true);
  }

  // 대장 영입 의뢰 게시 대화 (Game.checkCaptains, js/captains.js — 제목 「영입 의뢰: <장 제목>」)를 r 에 붙일 수 있으면 그 보고서, 아니면 null.
  // r 은 같은 대장의 방문 대화(제목 「<칭호> <이름>」) 또는 영입 의뢰 장 완료 대화(「<장 제목> — 완료」)여야 한다.
  // 스카우팅 판 대화(kicker — 영입 이야기·영입 시험)·갈림길(fork)·선택지(choice)·영웅 대화는 어느 쪽이든 건드리지 않는다
  function capPostingFor(r) {
    const plain = (x) => x && x.special === 'dialog' && !x.kicker && !x.fork && !x.capFork && !x.choice && !x.hero && Array.isArray(x.lines) && x.lines.length;
    const C = r && typeof CAPTAINS !== 'undefined' && CAPTAINS[r.captain];
    if (!C || !plain(r) || typeof r.title !== 'string') return null;
    const chapters = C.chapters || [];
    const visit = r.title === `${C.title} ${C.name}`;
    const doneAt = chapters.findIndex((ch) => r.title === `${ch.title} — 완료`);
    if (!visit && doneAt < 0) return null;
    return Game.state.pendingReports.find((x) => x !== r && plain(x) && x.captain === r.captain && typeof x.title === 'string' && x.title.startsWith('영입 의뢰: ')
      // 장 완료 뒤에는 바로 다음 장의 게시만 (다른 장이면 따로 본다)
      && (doneAt < 0 || x.title === `영입 의뢰: ${chapters[doneAt + 1] ? chapters[doneAt + 1].title : ''}`)) || null;
  }
  // openDialog 의 붙임 (attach): 마지막 줄에서 보이는 게시 대화 카드 (대사 한 줄도 빼지 않는다), 합친 아래 줄, 확인할 때 대기열에서 뺄 보고서
  function capPostingAttach(r, post) {
    const t = post.title.slice('영입 의뢰: '.length);
    const head = r.foot && r.foot.includes(' — ') ? r.foot.split(' — ')[0] : r.foot || '';
    const posted = `영입 의뢰 「${t}」${josa(t, '이', '가')} 의뢰 목록에 올라왔습니다.`;
    const card = el('div', { class: 'cap-post' },
      el('div', { class: 'cap-post-head' }, el('b', { text: Game.guildText(post.title) }), el('span', { class: 'chip', text: '의뢰 목록' })),
      ...post.lines.map(([who, raw]) => el('div', { class: `cap-post-line ${who ? '' : 'narration'}` },
        who ? el('span', { class: 'cap-post-who', text: who }) : null,
        el('span', { class: 'cap-post-text', text: Game.guildText(raw) }))));
    return {
      node: card,
      foot: `${head ? `${head} — ` : ''}${posted}${post.foot ? ` ${post.foot}` : ''}`,
      consume: [post],
    };
  }

  // slot: 저장되는 진행 칸 (지금 줄, 선택지 화면인지, 고른 선택지). 새로고침하면 그 자리에서 다시 연다.
  // attach (붙임 — capPostingAttach): { node: 마지막 줄에서 보일 카드, foot: 바꿀 아래 줄, consume: 확인할 때 대기열에서 함께 뺄 보고서 }
  function openDialog(r, slot = {}, attach = null) {
    const h = r.hero && HEROES[r.hero];
    const calKey = r.enemy && Object.keys(FACTIONS).find((f) => FACTIONS[f].calamity && FACTIONS[f].leader === r.enemy);
    const regionBossKey = r.enemy && !calKey && typeof BOSSES !== 'undefined' ? Object.keys(BOSSES).find((k) => BOSSES[k].enemy === r.enemy) : null;
    // Q67: 지역 보스 출현 공지 (엔진 제목 「지역 보스 출현: X」, 옛 저장 「재앙 출현: X」 — bossRiseKey 가 제목을 본다): 제목 위에 「지역 보스」 칩·지방, 세계 재앙과 다른 점 한 줄
    const bossRise = bossRiseKey(r);
    // 재앙 대두는 하나의 공지다. 옛 저장도 사건 설명과 목표를 한 화면에 띄운다.
    const riseNotice = r.special === 'notice' && calKey && r.art === `rise_${calKey}`;
    const portraitImg = h
      ? artPortrait(Art.idOf.hero(r.hero), { cls: HERO_CLASSES[h.hcls].style, hcls: h.hcls, ...h.look }, 'big-portrait', 5)
      : r.captain ? artPortrait(Art.idOf.captain(r.captain), { cls: CAPTAIN_CLASSES[r.captain].style, cap: r.captain, ...CAPTAINS[r.captain].look }, 'big-portrait', 5)
      : (calKey && Art.img(Art.idOf.boss(calKey), 'big-portrait art-portrait'))
        // 지역 보스 출현·토벌 공지 (G77): 초상 portrait/boss/<BOSSES 키 = 영지 id> (art/inbox/boss_<키>.png → process.py, art/requests/phase4.json) 이 있으면 그것
        || (regionBossKey && Art.img(Art.idOf.boss(regionBossKey), 'big-portrait art-portrait'))
        // 지역 보스·재해 수장: 시트 대기 칸 → 상징물 → 코드 괴물. 적이 없는 공지(산의 문 징조)는 그림 칸을 비운다 (전에는 고블린이 떴다)
        || (r.enemy ? monsterPicture(r.enemy, 128, 'big-portrait', 5) : null);
    let lines = riseNotice ? r.lines.slice(0, 1) : r.lines.slice(), foot = attach ? attach.foot : r.foot;
    // 영입 시험 갈림길: 저장된 대화도 지금 멈춘 대장·맞수를 기준으로 안내한다. 이야기 판 대사는 그대로.
    const trialFork = !!(r.capFork && Game.capTrialOn());
    const trialChoices = () => Game.capEventForks().find((g) => g.some((k) => r.fork.includes(k))) || [];
    if (trialFork) lines = [[null, trialChoices().length ? '마지막 시험을 통과한 대장이 갈림길에서 기다립니다. 맞이하기 전에 누가 떠나는지 확인하세요.' : '이 갈림길은 이미 정해졌습니다.']];

    let line = 0, timer = null, typing = false, choiceDone = !r.choice;
    // 이미 고른 선택지 (효과는 고를 때 한 번만 적용·저장됨): 그 결과 대사부터
    const chosenOpt = r.choice && slot.chosen != null && Game.heroChapterAt(r.choice.hero, r.choice.ch).choice.options[slot.chosen];
    if (chosenOpt) { lines = chosenOpt.after.slice(); foot = (slot.notes || []).join(' · '); choiceDone = true; }
    line = Math.max(0, Math.min(lines.length - 1, slot.line | 0));
    const keep = (patch) => { Object.assign(slot, patch); if (Game.state.reportSlot === slot) Game.save(); };
    const speaker = el('div', { class: 'dialog-speaker' });
    const text = el('div', { class: 'dialog-text' });
    const next = el('button', { class: 'btn primary guard' });   // Q85: 마지막 줄의 「확인」은 칸을 비운다 (다시 볼 수 없음)
    const footer = el('div', { class: 'dialog-foot small' });
    const choiceBox = el('div', { class: 'choice-box' });
    const portrait = el('div', { class: `dialog-portrait ${h || r.captain ? '' : 'boss'}` }, portraitImg);
    if (!portraitImg) portrait.hidden = true;
    // Q67: 등급이 올라 공개된 영입 과제 알림 (js/captains.js checkCaptains — 아래 줄이 접수대 탭을 가리킨다): 마지막 줄에서 「접수대에서 대장 보기 ▶」.
    // 칸은 「확인」과 똑같이 비우고(finishSlot) 나서 접수대 탭의 그 시기 과제로 간다 (스카우팅 판은 접힌 대장 구역을 펼친다)
    // CR: 소문 판의 공개 대화는 이름·초상이 없다 (r.capPhase = 시기 키)
    const capPhase = r.special === 'dialog' && (r.captain || r.capPhase) && /^영입 과제 — /.test(r.title || '') && CAPTAIN_PHASES.find((ph) => (r.capPhase ? ph.key === r.capPhase : ph.list.includes(r.captain)));
    // CR: 대장 소문 대화 「소문 — <칭호> <이름>」 (js/captains.js capRumorFound): 마지막 줄에서 「지도에서 <지방> 보기 ▶」 (칸은 「확인」과 똑같이 비우고 지도 탭의 그 영지로)
    const rumorLoc = !capPhase && r.special === 'dialog' && r.captain && /^소문 — /.test(r.title || '') && ((Game.state.captains || {})[r.captain] || {}).loc;
    // COST · Q97-3: 대장 합류 대화 (r.capJoin — js/captains.js captainJoin): 마지막 줄에서 「용병단에서 배속 ▶」 (용병단 탭 예비 인원). 대장 자리가 빈 직속도 없고
    // 사무실 자리도 다 찼으면 「사무실 자리가 모자람 — 시설 탭 ▶」(시설 탭의 사무실 줄로 — js/ui-tabs.js 안내 줄과 같은 자리). 사무실이 이미 끝 단계면
    // 시설 탭에서 할 일이 없으므로 「용병단 탭에서 대장 바꾸기 ▶」(예비 인원 — 대장을 바꾸거나 예비로 둔다). 역할은 바꾸지 않는다 — 길만 잇는다
    const joinRoom = r.capJoin && (Game.ownCompanies().some((co) => !Game.captainOf(co)) || Game.ownCompanies().length < Game.maxCompanies());
    const joinBuild = r.capJoin && !joinRoom && Game.state.facilities.barracks < FACILITIES.barracks.max;
    const toCaptains = capPhase ? el('button', { class: 'btn guard', hidden: '', onclick: () => { done(); nav.captains(capPhase.key); } }, '접수대에서 대장 보기 ▶')
      : rumorLoc && PROVINCES[rumorLoc] ? el('button', { class: 'btn guard', hidden: '', onclick: () => { done(); nav.province(rumorLoc); } }, `지도에서 ${PROVINCES[rumorLoc].name} 보기 ▶`)
      : r.capJoin ? el('button', { class: 'btn guard', hidden: '', onclick: () => { done(); if (joinBuild) nav.jump('facilities', ['.facility[data-fac="barracks"]']); else nav.jump('companies', ['#reserve-head']); } },
        joinRoom ? '용병단에서 배속 ▶' : joinBuild ? '사무실 자리가 모자람 — 시설 탭 ▶' : '용병단 탭에서 대장 바꾸기 ▶') : null;

    function show() {
      const [who, raw] = lines[line];
      const msg = yearText(Game.guildText(raw));
      if (r.captain) portrait.hidden = !who;
      speaker.textContent = who || '';
      speaker.style.visibility = who ? 'visible' : 'hidden';
      text.classList.toggle('narration', !who);
      clearInterval(timer);
      if (riseNotice) {
        text.textContent = msg;
        typing = false;
      } else {
        text.textContent = '';
        typing = true;
        let i = 0;
        timer = setInterval(() => {
          text.textContent = msg.slice(0, ++i);
          if (i >= msg.length) { clearInterval(timer); typing = false; }
        }, 26);
      }
      const last = line === lines.length - 1;
      next.textContent = last ? (choiceDone ? '확인' : '선택하기') : '다음 ▶';
      if (toCaptains) toCaptains.hidden = !(last && choiceDone);   // Q67
      footer.textContent = last && foot ? Game.guildText(foot) : '';
      if (attach) attach.node.hidden = !last;
      if (last && r.fork) showFork();
    }
    // (P2) 스카우팅 판 갈림길 대화 (r.fork = 멈춘 대장과 맞수): 마지막 줄에서 「○○ 맞이하기」 — 두 번 눌러 확정 (되돌릴 수 없음). 「확인」은 나중에 접수대 탭에서 정하기
    function showFork() {
      if (choiceBox.childElementCount) return;
      const caps = Game.state.captains || {}, ks = trialFork ? trialChoices() : r.fork.filter((k) => caps[k] && caps[k].status === 'pursuing' && caps[k].hold);
      if (!ks.length) return;
      next.textContent = '나중에 정하기';
      choiceBox.append(el('div', { class: 'choice-prompt', text: trialFork ? '누구를 맞이할까요? 대장마다 떠나는 맞수가 다를 수 있습니다.' : '누구를 맞이할까요? 맞이하지 않은 쪽은 떠납니다.' }),
        ...ks.map((k) => {
          const C = CAPTAINS[k];
          // Q85: 두 번째 누름은 ARM_MS 뒤부터 (안쪽 두 번 65ms 탭이 경고 없이 확정되던 것)
          const b = armButton({ class: 'btn choice guard' }, `${C.name} 맞이하기`, `${C.name} 맞이하기 — 한 번 더 누르면 확정`, () => {
            if (Game.capEventJoin(k)) toast(`${C.name}${josa(C.name, '이', '가')} 합류했습니다.`);
            finishSlot(); Game.emit();
          });
          const departure = trialFork && Game.capTrialDepartureText(k);
          return departure ? el('div', {}, b, el('div', { class: 'small warn', text: departure })) : b;
        }),
        // 영입 자리 (주인 12-08): 차례를 기다리는 맞수가 있으면 「○○을 보내고 △△의 시험 받기」 (두 번 눌러 확정)
        ...(trialFork ? ks.flatMap((k) => Game.capQueuedRivals(k).map((q) => {
          const A = CAPTAINS[k].name, Q = CAPTAINS[q].name, label = `${A}${josa(A, '을', '를')} 보내고 ${Q}의 시험 받기 (바로 합류하지 않음)`;   // L10 C5: 맞수는 첫 시험부터 (capTrialPass)
          return armButton({ class: 'btn choice guard' }, label, `${label} — 한 번 더 누르면 확정`, () => {
            if (Game.capTrialPass(k, q)) toast(`${A}${josa(A, '이', '가')} 떠났습니다. ${Q}${josa(Q, '이', '가')} 찾아옵니다.`);
            finishSlot(); Game.emit();
          });
        })) : []));
    }
    function showChoice() {
      const ch = Game.heroChapterAt(r.choice.hero, r.choice.ch).choice;
      next.style.display = 'none';
      keep({ atChoice: true });
      choiceBox.replaceChildren(el('div', { class: 'choice-prompt', text: Game.guildText(ch.prompt) }),
        ...ch.options.map((o, i) => el('button', { class: 'btn choice guard', onclick: () => {
          if (choiceDone || slot.chosen != null) return;
          // 고른 기록을 먼저 칸에 적어 두면 applyChoice 의 저장 한 번에 효과와 기록이 함께 남는다 (새로고침해도 한 번만 적용)
          slot.chosen = i; slot.line = 0; slot.atChoice = false;
          const res = Game.applyChoice(r.choice.hero, r.choice.ch, i);
          keep({ notes: res.notes });
          choiceDone = true;
          choiceBox.replaceChildren();
          lines = res.lines; line = 0; foot = res.notes.join(' · ');
          next.style.display = '';
          show();
          next.focus();
        } }, Game.guildText(o.label))));
      const first = choiceBox.querySelector('button');
      if (first) first.focus();
    }
    const advance = () => {
      if (typing) { clearInterval(timer); typing = false; text.textContent = Game.guildText(lines[line][1]); return; }
      if (line < lines.length - 1) { line++; keep({ line }); show(); return; }
      if (!choiceDone) { showChoice(); return; }
      done();
    };
    // 대화를 끝까지 봤다 (「확인」, Q67 「접수대에서 대장 보기 ▶」 공통)
    function done() {
      clearInterval(timer);
      // 붙인 게시 보고서는 칸을 비우는 같은 저장에서 대기열에서 뺀다 (새로고침해도 두 번 나오거나 사라지지 않는다)
      if (attach) { const q = Game.state.pendingReports; attach.consume.forEach((x) => { const i = q.indexOf(x); if (i >= 0) q.splice(i, 1); }); }
      finishSlot();
    }
    next.addEventListener('click', advance);
    openModal(el('div', { class: 'dialog' },
      r.kicker ? el('div', { class: 'dialog-kicker small', text: r.kicker }) : null,   // (P2) 「영입 이야기 1/2」 — 스카우팅 판 대장 영입 이야기
      bossRise ? bossRiseKicker(bossRise) : null,   // Q67
      el('div', { class: 'dialog-title', text: trialFork ? '영입 시험 갈림길' : Game.guildText(r.title) }),
      bossRise ? el('p', { class: 'small muted boss-rise-note', text: BOSS_RISE_NOTE }) : null,   // Q67
      r.art ? eventArt(r.art) : null,
      // Q85: 본문 탭은 글자 다 보이기·다음 줄까지만 — 마지막 줄에서 창을 닫지(칸 비우기) 않는다. 닫기는 「확인」 단추로만
      el('div', { class: 'dialog-body', onclick: () => { if (typing) advance(); else if (choiceDone && line < lines.length - 1) advance(); } },
        portrait,
        el('div', { class: 'dialog-box' }, speaker, text)),
      attach ? attach.node : null, footer, choiceBox,
      // 검토 12-09: 320 화면에서 「지도에서 <지방> 보기 ▶」·「확인」이 글자 가운데서 쪼개졌다 — 단추 글은 한 줄, 넘치면 줄을 바꾼다 (.modal-actions.wrap)
      el('div', { class: 'modal-actions wrap' }, toCaptains, next)), true);   // Q67: toCaptains
    show();
    // 선택지 화면에서 새로고침했다: 마지막 줄을 다 보여 주고 바로 선택지로
    if (!choiceDone && slot.atChoice) { clearInterval(timer); typing = false; text.textContent = Game.guildText(lines[line][1]); showChoice(); }
  }

  // 특별 보고서도 제목에 먼저 초점 (Enter 연타로 바로 닫히지 않게)
  function specialReport(r) {
    const node = specialReportBody(r);
    const banner = node.querySelector('.report-banner');
    if (banner) { banner.tabIndex = -1; banner.dataset.autofocus = ''; }
    return node;
  }
  function endingMedals() {
    const book = RunCodex.load(), list = RunCodex.medalList();
    const ids = RunCodex.medalsOf(Game.runSummary().run, book);
    if (!ids.length) return el('p', { class: 'muted small', text:
      `이번 판에 새로 얻은 훈장은 없습니다 · 훈장 ${Object.keys(book.medals).length}/${list.length}` });
    return el('section', {}, el('h3', { text: '이번 판에 얻은 길드 훈장 ' + ids.length }),
      el('div', { class: 'ending-medals', role: 'list' },
        list.filter(m => ids.includes(m.id)).map(m => el('span', {
          class: 'chip good medal-new', role: 'listitem', text: m.title, title: m.hint,
        }))));
  }

  function endingActions(restart, cont) {
    const view = el('button', { class: 'btn ending-codex', text: '도감 보기', onclick: () => {
      const box = el('div');
      RunCodex.render(box, el);
      box.append(el('div', { class: 'modal-actions' },
        el('button', { class: 'btn primary', text: '뒤로', onclick: () => presentSlot(Game.state.reportSlot) })));
      openModal(box, true);
    } });
    const token=Game.yearTurns && Game.legacyToken();
    const ep=token && Game.guildEpilogue();
    return el('div',{},ep?el('div',{class:'card guild-epilogue'},
      el('b',{text:ep[0]}),el('p',{text:ep[1]}),
      el('button',{class:'btn small guard',onclick:()=>confirmBox('현재 진행을 끝내고 '+ep[2]+' 혜택으로 새 회차를 시작할까요?',()=>startNewGame(token))},'계승 시작 · '+ep[2])):null,
      el('div', { class: 'modal-actions wrap' }, cont, view, restart));
  }

  function specialReportBody(r) {
    const s = Game.state;
    // 게임이 끝나지 않았으면 새 게임은 확인을 거친다 (취소하면 이 보고서가 다시 열린다: 아직 칸에 남아 있으므로)
    const restart = el('button', { class: `btn ${s.over ? 'primary' : 'danger'} guard`, text: '새 게임',
      onclick: () => (s.over ? startNewGame() : confirmBox('정말 처음부터 다시 시작할까요? 저장된 진행이 지워집니다.', newGameNow)) });
    const cont = el('button', { class: 'btn primary guard', text: '계속하기', onclick: finishSlot });
    if (r.special === 'news') {
      return el('div', { class: 'report news' },
        el('div', { class: 'report-banner news-banner', text: r.title }),
        r.title.endsWith('멸망') ? eventArt('destroyed') : null,
        el('div', { class: 'news-flags' }, r.factions.map((f) => factionFlag(f, 4, true))),
        String(r.text).split('\n').map((t) => el('p', { class: /^[①-⑳·]/.test(t) ? 'news-li' : '', text: t })),   // 줄바꿈마다 문단 (긴 소식 — 봉인의 속삭임·전면전, Q49). ①②③·「· 」 줄은 목록처럼 붙여 둔다 (L7)
        el('div', { class: 'modal-actions' }, el('button', { class: 'btn primary guard', text: '확인', onclick: finishSlot })));
    }
    if (r.special === 'tbChoice') {
      // 세계 2 봉인의 속삭임 (M6): 꺾은 영웅의 갈래를 고른다 (js/faction.js tiebreakReward). 고른 효과는 고를 때 한 번 적용·저장되고 칸이 비워진다
      const tb = s.tiebreak, h = tb && tb.heroes && tb.heroes[r.hero];
      const open = !!h && h.status === 'beaten' && !h.branch;
      const F = FACTIONS[r.f];
      return el('div', { class: 'report news' },
        el('div', { class: 'report-banner news-banner', text: `${r.name}${josa(r.name, '을', '를')} 꺾었습니다` }),
        el('div', { class: 'news-flags' }, factionFlag(r.f, 4, true)),
        el('p', { text: `${F.name}의 영웅 ${r.name}${josa(r.name, '이', '가')} 길드의 손에 쓰러졌습니다. 어떻게 하겠습니까? 무엇을 선택하든 ${F.name}${josa(F.name, '은', '는')} 길드를 배신자로 여깁니다.` }),
        open ? el('div', { class: 'choice-box' }, Game.tbBranches(r.hero).map((b) => {   // 고를 때 다시 묻는다: 그사이 맞수가 합류했으면 영입 갈래가 빠진다
          const info = Game.tbBranchInfo(r.hero, b);
          // Q85: 되돌릴 수 없는 갈래 — 갈림길과 같은 두 번 누르기 (두 번째 누름은 ARM_MS 뒤부터)
          return armButton({ class: 'btn choice guard' }, `${info.label} — ${info.desc}`, `${info.label} — ${info.desc} · 한 번 더 누르면 확정`, () => {
            const res = Game.tiebreakReward(r.hero, b);
            if (res) Game.toast(`${info.label}: ${res.notes.join(' · ')}`);
            finishSlot();
          });
        })) : el('div', { class: 'modal-actions' }, el('button', { class: 'btn primary guard', text: '확인', onclick: finishSlot })));
    }
    if (r.special === 'annual') {
      return el('div', { class: 'report' },
        el('div', { class: 'report-banner', text: r.summary.year + '년 길드 경영 결산' }),
        accountsView(r.summary),
        el('p', { class: 'muted small', text: '길드 일지에서 최근 20년의 결산을 다시 볼 수 있습니다.' }),
        el('div', { class: 'modal-actions' }, el('button', { class: 'btn primary guard', text: '확인', onclick: finishSlot })));
    }
    if (r.special === 'payleave') {
      // Q79: 정산 이탈 요약만 있는 날 (위 payNote)
      return el('div', { class: 'report' },
        el('div', { class: 'report-banner bad', text: '정산: 떠난 이가 있습니다' }),
        payNote(r.day || s.day),
        el('div', { class: 'modal-actions' }, el('button', { class: 'btn primary guard', text: '확인', onclick: finishSlot })));
    }
    if (r.special === 'grace') {
      // 유예 주간에 급료를 미룬 정산 (전투 모드, js/game.js weeklyPayday)
      return el('div', { class: 'report' },
        el('div', { class: 'report-banner bad', text: '유예 주간: 주급을 미뤘습니다' }),
        el('p', { text: `금화가 모자라 ${r.names.join(', ')}의 주급(금화 ${goldNum(r.owed)})을 다음 정산으로 미뤘습니다.` }),
        el('p', { text: `패배 직후의 유예 주간(${r.until}일까지)이라 단원이 떠나지 않습니다. 미룬 주급은 다음 정산${r.next ? `(${r.next}일)` : ''}에 그 주의 주급과 함께 냅니다. `
          + (r.nextGrace ? '그 정산도 유예 주간 안이라 그때 모자라도 다시 미룹니다. 그다음 정산부터는 못 받는 단원이 떠납니다.' : '그때도 못 받는 단원은 떠납니다.') }),
        el('p', { class: 'muted small', text: '미룬 주급은 용병단 화면의 주급 옆에도 보입니다.' }),
        el('div', { class: 'modal-actions' }, el('button', { class: 'btn primary guard', text: '확인', onclick: finishSlot })));
    }
    if (r.special === 'win') {
      return el('div', { class: 'report' },
        el('div', { class: 'report-banner good great', text: '길드 등급 S 달성!' }),
        eventArt('win'),
        el('p', { text: `${s.day}일 만에 ${s.guildName}${josa(s.guildName, '이', '가')} 대륙 최고의 길드가 되었습니다!` }),
        el('p', { class: 'muted', text: `완수 ${s.stats.completed} · 실패 ${s.stats.failed} · 전사 ${s.stats.fallen}` }),
        el('p', { class: 'muted small', text: '계속 플레이하며 남은 이야기와 세력의 운명을 지켜볼 수 있습니다.' }),
        el('div', { class: 'modal-actions' }, cont, restart));
    }
    // 'savior'·'darkness' 는 엔딩(M5, special 'ending') 전의 보고다. 지금은 만들지 않지만 그때의 에르덴 저장에 남아 있을 수 있어 그대로 보여 준다
    if (r.special === 'savior') {
      const F = FACTIONS[r.calamity];
      return el('div', { class: 'report' },
        el('div', { class: 'report-banner good great', text: '대륙의 구원자' }),
        eventArt('savior') || el('div', { class: 'report-members' }, Sprites.clone(Sprites.monster(F.leader, 4, 0), 'big-portrait dead-boss')),
        el('p', { text: `${s.day}일째, ${s.guildName}의 용병단들이 ${F.leader}${josa(F.leader, '을', '를')} 쓰러뜨렸습니다.` }),
        el('p', { text: `${F.name}${josa(F.name, '은', '는')} 흩어지고, 살아남은 세력들은 폐허 위에서 다시 일어서기 시작합니다. 사람들은 이 시대를 ${s.guildName}의 이름으로 기억할 것입니다.` }),
        el('p', { class: 'muted small', text: `살아남은 세력: ${(r.alive || Game.aliveFactions()).map((f) => FACTIONS[f].name).join(', ') || '없음'} · 이후 전쟁이 아닌 의뢰의 보수가 높아집니다.` }),
        el('div', { class: 'modal-actions' }, cont, restart));
    }
    if (r.special === 'ending') {
      RunCodex.record(r.key);
      // 세계 2 엔딩 (js/faction.js endGame · endingView, 글은 world_v2.json endings[].screen)
      const v = Game.endingView(r);
      const F = r.cal ? FACTIONS[r.cal] : null;
      const pic = r.key === 'salvation' ? eventArt('savior') || (F && el('div', { class: 'report-members' }, Sprites.clone(Sprites.monster(F.leader, 4, 0), 'big-portrait dead-boss')))
        : r.key === 'darkness' ? eventArt('darkness') || (F && el('div', { class: 'report-members' }, Sprites.clone(Sprites.monster(F.leader, 4, 0), 'big-portrait')))
        // 제패·해방·패권의 시대: 엔딩 그림 event/end_<key> (G76 — art/inbox/event_end_<key>.png → process.py, art/requests/phase4.json) 이 있으면 그 그림 + 그 세력 깃발 한 줄, 없으면 깃발만
        : ENDING_ART.includes(r.key) && Art.has(Art.idOf.event(`end_${r.key}`)) ? [eventArt(`end_${r.key}`), r.f ? el('div', { class: 'news-flags' }, factionFlag(r.f, 2, true)) : null]
        : r.f ? el('div', { class: 'news-flags' }, factionFlag(r.f, 4, true)) : null;
      return el('div', { class: 'report' },
        el('div', { class: `report-banner ${v.good ? 'good great' : 'bad disaster'}`, text: v.banner }),
        pic,
        el('h3', { class: 'ending-title', text: `「${v.title}」` }),
        v.lines.map((line) => el('p', { text: line })),
        el('p', { class: 'muted', text: `${r.day}일 · 완수 ${s.stats.completed} · 실패 ${s.stats.failed} · 전사 ${s.stats.fallen} · 명성 ${s.rep}` }),
        endingMedals(),
        v.foot ? el('p', { class: 'muted small', text: v.foot }) : null,
        // 엔딩은 게임을 끝낸다 (구원 포함, 주인 결정 2026-12-02). 2026-12-02 전 저장에 남은 「계속하기」 구원 보고만 계속 버튼을 둔다 (s.over 없음)
        endingActions(restart, v.cont || !s.over ? cont : null));
    }
    if (r.special === 'darkness') {
      const F = FACTIONS[s.calamity] || FACTIONS.demons;
      return el('div', { class: 'report' },
        el('div', { class: 'report-banner bad disaster', text: '암흑시대' }),
        eventArt('darkness') || el('div', { class: 'report-members' }, Sprites.clone(Sprites.monster(F.leader, 4, 0), 'big-portrait')),
        el('p', { text: `${F.name}${josa(F.name, '이', '가')} 대륙의 대부분을 집어삼켰습니다. ${F.leader}의 그림자 아래, 길드의 깃발도 꺾였습니다.` }),
        el('p', { class: 'muted', text: `${s.day}일 동안 버텼습니다. 종료 시 명성 ${s.rep}` }),   // D52 A2: 끝난 날의 명성 (아래 게임 오버와 같은 글)
        endingActions(restart));
    }
    if (r.special === 'legend') {
      return el('div', { class: 'report' },
        el('div', { class: 'report-banner good great', text: '전설의 길드' }),
        el('div', { class: 'report-members legend-bosses' }, Object.values(BOSSES).map((b) => {
          const pic = monsterPicture(b.enemy, 48, 'mini', 2);
          pic.title = b.name;
          return pic;
        })),
        el('p', { text: `${s.day}일째, ${s.guildName}${josa(s.guildName, '은', '는')} 각 영지를 위협하던 지역 보스 ${Object.keys(BOSSES).length}마리를 모두 토벌했습니다.` }),   // L10 C7: 대장 조건 「지역 보스 토벌」과 같은 이름
        el('p', { text: `음유시인들은 앞으로 수백 년 동안 ${s.guildName}의 이야기를 노래할 것입니다.` }),
        el('div', { class: 'modal-actions' }, cont, restart));
    }
    if (r.special === 'bankrupt' || r.special === 'empty') RunCodex.record();
    const msg = r.special === 'bankrupt' ? '빚더미에 올라앉은 길드는 결국 문을 닫았습니다...' : '모든 단원과 계약을 잃고 재기할 자금도 없습니다...';
    return el('div', { class: 'report' },
      el('div', { class: 'report-banner bad disaster', text: '게임 오버' }),
      r.special === 'bankrupt' ? eventArt('bankrupt') : null,
      el('p', { text: msg }),
      r.special === 'bankrupt' ? el('p', { class: 'small bankrupt-debt', text: debtText(s.gold, Game.capBackPay(), Game.bankruptLine()) }) : null,   // Q104·L22: 왜 닫았나 (계산 한 줄)
      // D52 A2: 화면의 값은 최고 기록이 아니라 끝난 날의 명성(s.rep)이다 — 엔딩 줄의 「명성」과 같은 값
      el('p', { class: 'muted', text: `${s.day}일 동안 버텼습니다. 종료 시 명성 ${s.rep}` }),
      endingMedals(), endingActions(restart));
  }

  // Q104·L22: 파산 창의 계산 한 줄 — js/game.js nextDay 파산 판정과 같은 식: 빚 = 대장 미룬 주급(capBackPay) − 금고, 한도 = Game.bankruptLine()
  //  (전투 판정 max(300, 한 주 단원 주급) · 확률 판정 300). 게임이 끝난 날의 상태 그대로 읽는다 (끝난 뒤에는 바뀌지 않음)
  //  UIB2 (Q123 #1): 금고·대장 미룬 주급·한도를 받아 같은 꼴로 적는다 — 「정산 예정」 풀이의 정산 뒤 빚 (Game.paydayForecast capAfter·after·lineAfter)도 이 글을 쓴다
  function debtText(gold, cap, lineNum) {
    const g = goldNum, debt = cap - gold, line = g(lineNum);
    if (!cap) return `금고 적자 ${g(debt)}금 = 빚 ${g(debt)}금 (한도 ${line}금)`;
    return gold < 0 ? `금고 적자 ${g(-gold)} + 대장 미룬 주급 ${g(cap)} = 빚 ${g(debt)}금 (한도 ${line}금)`
      : `대장 미룬 주급 ${g(cap)} − 금고 ${g(gold)} = 빚 ${g(debt)}금 (한도 ${line}금)`;
  }

  // ───────── 공통 ─────────
  let lastHudSnap = null;
  // 위 막대가 화면 위에 붙는 높이 → --topbar-h (html scroll-padding-top · .panel scroll-margin-top 이 이 아래로 스크롤한다).
  // Q110: 낮은 좁은 화면(css 「max-width 640 · max-height 600」)은 날짜 줄 위쪽부터 막대 아래까지만 붙는다 — 그 위(이름·금화·칩)는
  //  음수 top(--topbar-top)으로 화면 밖으로 밀려 본문과 함께 스크롤된다. 그래서 스크롤 여백도 막대 전체 높이가 아니라 붙는 높이로 잰다
  const SHORT_BAR = '(max-width: 640px) and (max-height: 600px)';
  function syncTopbarOffset() {
    const tb = $('.topbar'), root = document.documentElement;
    if (!tb) return;
    const r = tb.getBoundingClientRect(), h = Math.ceil(r.height);
    if (!(h > 0)) return;
    const day = $('#day');
    const stick = window.matchMedia && window.matchMedia(SHORT_BAR).matches && day
      ? Math.min(h, Math.ceil(r.bottom - day.getBoundingClientRect().top + 6)) : h;   // 날짜 줄 위 6px 여유
    root.style.setProperty('--topbar-top', `${stick - h}px`);
    root.style.setProperty('--topbar-h', `${stick}px`);
  }
  function ensureVisibleBelowTopbar(node) {
    if (!node || modalOpen) return;
    const tb = $('.topbar');
    if (!tb || tb.contains(node)) return;
    const tbRect = tb.getBoundingClientRect();
    if (tbRect.bottom <= 0) return;
    const r = node.getBoundingClientRect();
    const minTop = tbRect.bottom + 8;
    if (r.height > 0 && r.top < minTop) {
      window.scrollBy(0, r.top - minTop);
    }
  }

  // 의뢰 카드(ui-tabs.js) · 출격 알약 · HUD 가 같은 파견 가능 판정을 공유한다 (Q60)
  function contractReadyCompanies(c) {
    const s = Game.state;
    return s.companies.filter((co) => !co.missionId && Game.canDeployFrom(co,c) && (co.own
      ? Game.availableMembers(co).length > 0
      : !Game.extRefusal(co, c)));
  }

  // laterSync: 막대 높이 재기(syncTopbarOffset)를 부르는 쪽이 뒤에 직접 한다 (Q118 — render 가 패널을 다 만든 뒤 한 번에. 아래 render 참고)
  function renderTop(laterSync) {
    const s = Game.state;
    const shown = shownTop();
    // 등급 = min(명성 등급, 심사 등급) (Game.rankIndex 와 같은 규칙 — 새 규칙 판). 명성만 보고 적으면 심사에 막힌 길드가 S 로 보인다 (주인 12-05 시험판)
    // 명성 등급은 보여 주는 명성(shown.rep, 미확인 보고서 몫을 뺀 값)으로, 심사 상한은 gateIndex 로 따로 잡는다 —
    // Game.rankIndex() 는 지금 명성(s.rep)을 읽어 미확인 보고서의 명성 손실을 미리 드러내고 옛 판에서도 등급을 깎는다 (검토 12-05)
    const gateCap = Game.rankPace() && Game.rkT().exam ? Game.gateIndex() : RANKS.length - 1;
    const repRi = rankAt(shown.rep), ri = Math.min(repRi, gateCap);
    const rank = RANKS[ri], next = RANKS[ri + 1] || null;
    const exam = repRi > ri ? Game.examStatus() : null;
    const unseenQuest = (s.reportSlot && s.reportSlot.item && s.reportSlot.item.quest) || s.pendingReports.some((x) => !x.special && x.quest);
    const gi = $('#gold-icon'), rpi = $('#rep-icon');
    if (gi) gi.replaceChildren(icon('coin'));
    if (rpi) rpi.replaceChildren(icon('star'));
    $('#guild-name').textContent = s.guildName;
    $('#day').textContent = `길드력 ${s.day}년 ${Game.seasons[Game.seasonIndex()].name}`;
    const season=Game.seasons[Game.seasonIndex()];
    $('#next-day').textContent=Game.yearTurns ? (Game.seasonIndex()===3?'새해 정산 ▶':'다음 계절 ▶') : '다음 날 ▶';
    $('#day').title=season.hint;
    const climate=$('#season-note');
    if(climate)climate.textContent=Game.yearTurns?season.name+' · '+season.hint:'';
    $('#next-day').title=season.hint;
    $('#gold').textContent = goldNum(shown.gold);   // Q100: 금고도 일지·단추와 같은 쉼표 표기
    $('#gold').classList.toggle('neg', shown.gold < 0);
    $('#rep').textContent = shown.rep;
    $('#rank').textContent = rank.name;
    $('#rank').className = `rank rank-${rank.name}`;
    const prog = next ? Math.min(1, (shown.rep - rank.rep) / (next.rep - rank.rep)) : 1;
    $('#rank-bar').style.width = `${prog * 100}%`;
    const rn = $('#rank-next');
    // 「심사 대기」 (Game.examStatus — 새 규칙 판만): 칸이 좁아(168px) 짧게 적고, 조항·체류는 title 에 모두
    rn.textContent = exam ? `${exam.rank} 심사 대기 ${exam.clauses.filter((c) => c.have >= c.need).length}/${exam.clauses.length}${exam.dwell ? ` · ${exam.dwell}년 뒤` : ''}`
      : next ? `길드 등급 ${next.name}까지 명성 ${next.rep - shown.rep}` : '최고 길드 등급!';
    // UIB2 (Q123 #2): 심사는 저절로 본다는 것과 조건·모자란 것이 있는 곳 (용병단 탭 위 — js/ui-tabs.js examBox). 다음 등급이 심사 등급이면 명성이 닿기 전에도
    const examNext = !exam && next && ri === gateCap && Game.rankPace() && Game.rkT().exam && Game.rkT().exam[next.name];
    rn.title = exam ? `명성은 ${exam.rank} 등급에 닿았습니다 — 승급 심사 대기. ${exam.rank} 승급 심사: ${exam.clauses.map((c) => `${c.text} — ${c.have}/${c.need}`).join(' · ')}${exam.dwell ? ` · 앞 등급에 오른 뒤 ${exam.dwell}년 더 지나야 심사를 봅니다` : ''}. 심사는 해가 넘어갈 때 저절로 봅니다. 조건과 모자란 것은 용병단 탭 위에 있습니다.`
      : next ? `다음 길드 등급(${next.name})까지 명성 ${next.rep - shown.rep}${examNext ? `. ${next.name} 등급은 승급 심사도 봅니다 — 조건과 모자란 것은 용병단 탭 위에 있습니다.` : ''}` : '';
    const latest = shown.ticker;
    const tickerEl = $('#ticker');
    const tickerFull = latest ? `[${latest.day}년차] ${Game.guildText(latest.text)}` : '아직 기록된 소식이 없습니다.';
    tickerEl.title = yearText(tickerFull);
    tickerEl.className = `ticker ${latest ? latest.kind : 'muted'}`;
    if (latest) {
      tickerEl.replaceChildren(document.createTextNode(`[${latest.day}년차] `), ...renderRichText(Game.guildText(latest.text), 14));
    } else {
      tickerEl.textContent = tickerFull;
    }

    // 전투 연출/미확인 보고서 중에는 HUD·출격 알약이 결과를 미리 노출하지 않게 이전 스냅샷 유지 (M7 §5 #10)
    if (!unseenQuest) {
      const ownAll = Game.ownCompanies();
      const ownReady = ownAll.filter((c) => !c.missionId && Game.availableMembers(c).length > 0);
      const extAll = Game.extCompanies();
      const extReady = extAll.filter((c) => !c.missionId);
      const readyPerContract = s.contracts.map((c) => contractReadyCompanies(c));
      const dispatchableContracts = readyPerContract.filter((list) => list.length > 0).length;
      const ownCanAccept = ownReady.filter((co) => readyPerContract.some((list) => list.includes(co))).length;
      const extCanAccept = extReady.filter((co) => readyPerContract.some((list) => list.includes(co))).length;
      const dueToday = s.contracts.filter((c) => !c.final && c.expires !== STORY_EXPIRES && c.expires <= s.day).length;
      const nextRet = s.missions.length ? Math.min(...s.missions.map((m) => Game.turnsLeft(m))) : null;
      // D44-1: 가장 먼저 돌아오는 출격의 용병단 이름 (출격 알약 풀이)
      const nextRetNames = nextRet == null ? [] : [...new Set(s.missions.filter((m) => Game.turnsLeft(m) === nextRet)
        .flatMap((m) => m.units.map((u) => { const co = Game.company(u.companyId); return co ? `「${co.name}」` : null; })).filter(Boolean))];
      lastHudSnap = {
        ownTotal: ownAll.length,
        ownReady: ownReady.length,
        extTotal: extAll.length,
        extReady: extReady.length,
        dispatchableContracts,
        ownCanAccept,
        extCanAccept,
        injuredCnt: s.mercs.filter((m) => m.status === 'injured').length,
        bedsUsed: Game.bedsUsed(),
        capacity: Game.capacity(),
        herbs: s.herbs,
        missions: s.missions.length,
        contracts: s.contracts.length,
        dueToday,
        nextRet,
        nextRetNames,
        daysToPayday: Game.daysToPayday(),
        paydayCost: Game.paydayTotal(),
        pay: Game.paydayForecast(undefined, shown.gold),   // COST (C): 다음 정산의 실제 차감 (모자라면 떠나는 사람·미룬 대장 주급까지 — weeklyPayday 순서)
        gold: shown.gold,
        calamity: s.calamity,
        wars: s.wars.length,
        branches: Object.keys(s.branches).length,
        recruits: Game.recruitBoardCount(),   // 스카우팅 판은 지원자 목록·스태프 카드(P1.5)·갈림길 대장(P2)도 센다 (끈 판은 s.recruits 만)
        staffWage: Game.staffOn() ? Game.staffWageTotal() : 0,   // (P1.5) 정산 예정 풀이 (paydayCost 에 이미 들어 있음)
      };
    }

    const snap = lastHudSnap;
    const canDispatch = !!(snap && snap.dispatchableContracts > 0);
    const hasIdle = !!(snap && (snap.ownReady > 0 || snap.extReady > 0));
    const readyPill = $('#ready-pill');
    if (readyPill) {
      if (!snap) {
        readyPill.className = 'ready-pill away';
        readyPill.dataset.targetTab = 'companies';
        readyPill.title = '전투 결과 확인 대기 중';
        const ic = uiIcon('branch', 14, '', '⚑');
        readyPill.replaceChildren(...[ic, document.createTextNode(' 보고 대기')].filter(Boolean));
      } else {
        let pillCls = 'warn', pillIcon = 'warn', pillFallback = '⚠', pillText = ' 출격 불가';
        let pillTitle = '용병단 상태를 확인합니다 (눌러서 용병단 탭으로)';
        if (canDispatch) {
          pillCls = 'ok'; pillIcon = 'war'; pillFallback = '⚔';
          pillTitle = `수락 가능한 의뢰 ${snap.dispatchableContracts}건 (눌러서 의뢰 탭으로)`;
          if (snap.ownCanAccept > 0 && snap.extCanAccept > 0) {
            pillText = ` 직속\u00a0${snap.ownCanAccept}/${snap.ownTotal} · 외부\u00a0${snap.extCanAccept}\u00a0대기`;   // Q110: 「직속 N」「외부 M 대기」 덩어리 안에서 줄을 가르지 않는다
          } else if (snap.ownCanAccept > 0) {
            pillText = ` 출격 가능 ${snap.ownCanAccept}/${snap.ownTotal}`;
          } else {
            pillText = ` 외부 대기 ${snap.extCanAccept} (직속 0/${snap.ownTotal})`;
          }
        } else if (hasIdle) {
          pillCls = 'warn'; pillIcon = 'warn'; pillFallback = '⚠';
          pillText = ' 대기 중 · 맡을 의뢰 없음';
          pillTitle = '대기 중인 용병단이 있으나 지금 맡을 수 있는 의뢰가 없습니다 (눌러서 용병단 탭으로)';
        } else if (snap.missions > 0) {
          pillCls = 'away'; pillIcon = 'branch'; pillFallback = '⚑';
          // D44-1: 보낼 용병단이 없을 때 가장 빠른 귀환을 같이 (이름은 풀이에 — 좁은 화면에서 알약이 넘치지 않게)
          // 검수 W3: 보고서를 보기 전(unseenQuest)에는 스냅샷이 멈춰 있어 날 수가 낡는다 — 그동안은 날 수를 적지 않는다
          pillText = unseenQuest ? ` 출격 중 (${snap.missions})` : ` 출격 중 (${snap.missions}) · ${Game.tripTime(snap.nextRet)} 뒤 귀환`;
          pillTitle = unseenQuest ? '출격 중 (눌러서 용병단 탭으로)' : `${Game.tripTime(snap.nextRet)} 뒤 귀환: ${snap.nextRetNames.join('·')} (눌러서 용병단 탭으로)`;
        }
        readyPill.className = `ready-pill ${pillCls}`;
        readyPill.dataset.targetTab = canDispatch ? 'contracts' : 'companies';
        readyPill.title = pillTitle;
        const ic = uiIcon(pillIcon, 14, '', pillFallback);
        readyPill.replaceChildren(...[ic, document.createTextNode(pillText)].filter(Boolean));
      }
    }

    const hudGrid = $('#guild-hud-grid');
    if (hudGrid) {
      // Q82: 카드를 탭하면 탭 이동 — 덧붙인 풀이(정산 추정)는 「?」 로 읽는다.
      // Q86: 「?」 가 Tab 으로 닿는 단추라 카드 단추 안에 넣지 않는다 — 카드 칸(.hud-stat) 안에 카드 단추와 「?」 를 나란히, 「?」 는 오른쪽 위 구석
      const hudCard = (label, val, sub, cls, targetTab, ic, tip) => el('div', { class: `hud-stat ${cls || ''}` },
        el('button', { type: 'button', class: 'hud-stat-btn', onclick: () => setTab(targetTab) },
          el('div', { class: 'hud-stat-head' }, ic, el('span', { class: 'hud-stat-label', text: label })),
          el('div', { class: 'hud-stat-val', text: val }),
          el('div', { class: 'hud-stat-sub', title: tip || sub, text: sub })),
        tip && tip !== sub ? tipMark(tip, `${label} 설명`) : null);
      if (!snap) {
        hudGrid.replaceChildren(
          hudCard('용병단 현황', '전투 보고 대기', '전투가 끝나면 갱신됩니다', 'info', 'companies', uiIcon('crown', 15, '', '♛')),
          hudCard('진행 의뢰', '결과 확인 중', '보고 창에서 확인', 'info', 'contracts', uiIcon('war', 15, '', '⚔')),
          hudCard('정산 예정', `${Game.payWait()} 남음`, '전투 보고 뒤 갱신', '', 'companies', uiIcon('coin', 15)),
          hudCard('대륙 정세', s.calamity ? `재앙: ${FACTIONS[s.calamity].short}` : `전쟁 ${s.wars.length}건`,
            `지부 ${Object.keys(s.branches).length}곳 · ${s.scoutRule ? '접수대' : '모집'} ${Game.recruitBoardCount()}명`,
            s.calamity ? 'bad' : s.wars.length ? 'warn' : '', 'factions', uiIcon(s.calamity ? 'skull' : 'landmark', 15, '', s.calamity ? '☠' : '🏛')));
      } else {
        // Q110: 320 에서 「직속 2/4 · 외부 1」이 「외/부」처럼 어절 안에서 갈렸다 — 「직속 N」「외부 M」을 붙는 칸(\u00a0)으로 묶고 「·」 뒤에서만 접는다 (css .hud-stat-val keep-all)
        const readyLabel = snap.extReady > 0 && snap.ownReady === 0
          ? `외부\u00a0${snap.extReady}\u00a0대기`
          : snap.extReady > 0 ? `직속\u00a0${snap.ownReady}/${snap.ownTotal} · 외부\u00a0${snap.extReady}` : `${snap.ownReady}/${snap.ownTotal} 대기`;
        const compCls = canDispatch ? 'ok' : hasIdle ? 'warn' : snap.missions > 0 ? 'info' : 'warn';
        const compSub = snap.injuredCnt ? `부상 ${snap.injuredCnt}명 · 침상 ${snap.bedsUsed}/${snap.capacity}` : `침상 ${snap.bedsUsed}/${snap.capacity} · 약초 ${snap.herbs}`;
        const questVal = snap.missions ? `출격 ${snap.missions}건` : snap.dueToday ? `오늘 마감 ${snap.dueToday}건` : `게시 ${snap.contracts}건`;
        // 「의뢰 탭에서 출격」은 붙는 칸(\u00a0): 390px 에서 두 줄로 접힐 때 「·」 뒤에서만 끊긴다 (QA Q64, css .hud-stat-sub)
        const questSub = snap.nextRet != null
          ? `최단 귀환 ${Game.tripTime(snap.nextRet)} 후${snap.dueToday ? ` · 마감 ${snap.dueToday}건` : ''}`
          : canDispatch
            ? (snap.dueToday ? `게시 ${snap.contracts}건 중 오늘 마감 (수락 ${snap.dispatchableContracts}건)` : `수락 가능 ${snap.dispatchableContracts}건 · 의뢰\u00a0탭에서\u00a0출격`)
            : hasIdle ? '대기 중이나 맡을 수 있는 의뢰 없음'
              : snap.dueToday ? `게시 ${snap.contracts}건 중 오늘 마감` : '출격 가능한 용병단 없음';
        const questCls = !canDispatch && hasIdle ? 'warn' : snap.dueToday ? 'warn' : snap.missions ? 'info' : '';
        // COST (C): 「지출」은 다음 정산이 지금 상태로 열릴 때 실제로 빠질 금화 (Game.paydayForecast — 그 전에 끝나는 외부 계약은 빼고, 미룬 주급은 넣고,
        // 모자라면 weeklyPayday 순서대로 스태프 → 대기 중 외부 용병단 → 집에 있는 단원이 떠나고 대장 주급은 미룬 뒤의 값). 「필요」는 청구액
        // UIB2 (Q123 #1): 정산 뒤 빚(대장 미룬 주급 − 금고)이 한도를 넘으면 (F.bankrupt — nextDay 파산 판정과 같은 식) 카드도 경고
        const F = snap.pay, deficit = F.short || F.staffLeave.length > 0 || F.extLeave.length > 0 || F.mercLeave.length > 0 || F.bankrupt;   // Q104·Q105: 단원 주급은 되고 스태프만 모자라 떠나도 경고 (F.short 는 단원 몫 기준 — 뜻은 그대로)
        const g = goldNum, NB = ' ';   // Q100: 금액은 쉼표 표기 · NB: 「1,894금 부족」「9명 떠남」 같은 한 덩어리를 줄바꿈으로 가르지 않는 칸
        // L22: 정산 뒤 금고가 음수면 「금고 적자」 — 파산 판정의 빚은 여기에 대장 미룬 주급을 더한 값이라 같은 말을 쓰지 않는다 (js/game.js bankruptLine)
        const afterText = F.after < 0 ? `금고${NB}적자 ${g(-F.after)}금` : `정산 후 ${g(F.after)}금`;
        const reBackText = F.reBack.length ? ` · 대장 ${F.reBack.join('·')}의 미룬 주급 ${g(F.reBackSum)}금은 다시 미룸` : '';
        let payFull = deficit
          ? `필요 ${g(F.need)}금 중 실제 지출 ${g(F.deduct)}금 · ${afterText}${F.staffLeave.length ? ` · 떠남: 스태프 ${F.staffLeave.join('·')}` : ''}${F.extLeave.length ? ` · 떠남: 외부 ${F.extLeave.map((n) => `「${n}」`).join('·')}` : ''}${F.mercLeave.length ? ` · 떠남: 단원 ${F.mercLeave.join('·')}` : ''}${reBackText}${F.capOwed.length ? ` · 대장 ${F.capOwed.join('·')} 주급은 다음 정산으로 미룸` : ''}${F.defer.length ? ` · ${F.defer.join('·')} 주급은 다음 정산으로 미룸(유예 주간)` : ''}`
          : `예정 지출 ${g(F.deduct)}금${F.staff ? ` (스태프 ${g(F.staff)})` : ''}${F.back - F.reBackSum ? ` (미룬 주급 ${g(F.back - F.reBackSum)} 포함)` : ''} · 정산 후 ${g(F.after)}금 남음${reBackText}`;   // Q96-5: 지금 금화에서 뺀 값 (추정)
        if (Game.yearTurns) payFull += ` · 지부 운영·행정비 ${F.admin||0}금, 회관 임대료 ${F.rent}금 포함. 첫 5년 무료, 이후 매년 10금씩 최대 60금. 의뢰 완수 1건당 매년 5금씩 최대 40금 후원.`;
        // 아랫줄(HUD 카드 글)은 짧게 — 넉넉할 때는 「정산 후 2,810금 · 지출 1,190금」 두 덩어리 (Q110: 320 에서 「남음」까지 붙이면 셋째 줄로 밀려 지출 금액이 잘렸다). 스태프 몫은 「?」 풍선·제목에.
        // 모자랄 때는 모자란 금액 → 떠나는 수를 앞에 (Q110·Q103: 「정산 후 17금 · 9명 떠남 · 1894금 부족」은 320 두 줄에서 부족액이 통째로, 390 에서 「821…」처럼 숫자가 잘렸다).
        // 정산 뒤 금화(또는 빚)·실제 지출·필요 금액·이름은 「?」 풍선에. 떠나는 이가 있으면 「주급 미룸」도 풍선에만.
        // 부족액 = 아무도 떠나지 않고 이번 주급을 모두 낼 금화까지 모자란 몫 — 청구액에서 대장의 미룬 주급(F.capBack)은 뺀다: 모자라면 그 몫부터 다시 미루고 그 때문에 떠나는 이는 없다
        //  (검수 12-10: 청구액 기준이라 대장 미룬 주급 1,200 이 든 「1,210금 부족」이 실제로는 10금만 더 있으면 아무도 떠나지 않았다)
        const nLeave = F.staffLeave.length + F.mercLeave.length, nExt = F.extLeave.length, lack = Math.max(0, F.need - F.capBack - snap.gold);
        const leaveText = nLeave && nExt ? `${nLeave}명과 외부${NB}${nExt}곳${NB}떠남` : nLeave ? `${nLeave}명${NB}떠남` : nExt ? `외부${NB}${nExt}곳${NB}떠남` : '';
        const deferText = !leaveText && (F.capOwed.length || F.defer.length || F.reBack.length) ? `주급${NB}미룸` : '';
        // UIB2 (Q123 #1): 이대로 정산하면 파산이면 둘째 덩어리는 「이대로면 파산」 (떠나는 수는 「?」 풀이의 이름에 — 320 에서 두 덩어리 그대로, Q110)
        const shortParts = F.bankrupt ? [lack ? `${g(lack)}금${NB}부족` : F.after < 0 ? afterText : `정산${NB}후 ${g(F.after)}금`, `이대로면${NB}파산`]
          : [lack ? `${g(lack)}금${NB}부족` : afterText, leaveText || deferText].filter(Boolean);
        const paySub = deficit ? shortParts.join(' · ') : `정산${NB}후 ${g(F.after)}금 · 지출${NB}${g(F.deduct)}금`;
        // Q79: 예정 지출은 지금 단원·외부 용병단·미룬 주급으로 잰 추정 — 그사이 귀환·고용·계약·레벨업(주급 오름)이 있으면 바뀐다. 모자라면 파산 전에도 떠난다 (weeklyPayday)
        // UIB2 (Q123 #1): 정산 뒤 대장 미룬 주급·금고·빚·파산 한도 (파산 창과 같은 꼴 debtText). 대장 미룬 주급이 남거나 금고가 적자일 때만
        const debtAfter = F.capAfter > 0 || F.after < 0
          ? (F.debtAfter > 0
            ? ` 정산 뒤 ${debtText(F.after, F.capAfter, F.lineAfter)}${F.capAfter > 0 ? ' — 대장은 떠나지 않아 미룬 주급은 빚으로 셉니다.' : '.'}${F.bankrupt ? ' 빚이 한도를 넘어 그날 길드가 문을 닫습니다.' : ''}`
            : ` 정산 뒤 대장 미룬 주급 ${g(F.capAfter)}금 · 금고 ${g(F.after)}금 — 빚 없음 (파산 한도 ${g(F.lineAfter)}금).`)
          : '';
        const payTip = `${payFull} — 지금 기준 추정입니다. 정산 날까지 귀환·고용·외부 용병단 계약·레벨업(주급 오름)이 있으면 바뀝니다.${deficit ? '' : ` 정산 금화가 모자라면 ${F.staff ? '스태프·' : ''}외부 용병단·단원이 떠날 수 있습니다.`}${debtAfter}`;
        hudGrid.replaceChildren(
          hudCard('용병단 현황', readyLabel, compSub, compCls, 'companies', uiIcon('crown', 15, '', '♛')),
          hudCard('진행 · 마감 의뢰', questVal, questSub, questCls, 'contracts', uiIcon('war', 15, '', '⚔')),
          hudCard('정산 예정 (추정)', `${Game.payWait()} 남음`, paySub, deficit ? 'bad' : '', 'companies', uiIcon('coin', 15), payTip),
          hudCard('대륙 정세', snap.calamity ? `재앙: ${FACTIONS[snap.calamity].short}` : `전쟁 ${snap.wars}건`,
            snap.calamity ? '세력 탭에서 최종 결전 확인' : `지부 ${snap.branches}곳 · ${s.scoutRule ? '접수대' : '모집'} ${snap.recruits}명`,
            snap.calamity ? 'bad' : snap.wars ? 'warn' : '', 'factions', uiIcon(snap.calamity ? 'skull' : 'landmark', 15, '', snap.calamity ? '☠' : '🏛')));
      }
    }
    document.querySelectorAll('.tab').forEach((b) => {
      const current = b.dataset.tab === tab;
      b.classList.toggle('active', current);
      b.setAttribute('aria-current', current ? 'page' : 'false');
      const badge = b.querySelector('.badge');
      if (!badge) return;
      const n = {
        contracts: s.contracts.length,
        recruit: Game.recruitBoardCount(),
        factions: s.wars.length,
      }[b.dataset.tab];
      badge.textContent = n || '';
      badge.classList.toggle('star',
        (b.dataset.tab === 'contracts' && s.contracts.some((c) => c.story || c.campaign || c.boss))
        || (b.dataset.tab === 'recruit' && (s.recruits.some((r) => r.hero) || (Game.scoutOn() && (Game.scoutState().list.some((p) => p.rival) || Game.capEventHeld().length)))));
    });
    for (const group of document.querySelectorAll('.desk-group')) {
      const key = group.querySelector('.desk-key');
      key.classList.toggle('primary', !!group.querySelector('.tab.active'));
      key.querySelector('.desk-count').textContent = group.querySelector('.badge')?.textContent || '';
    }
    $('#next-day').disabled = !!s.over;
    // Q67: 새 판의 첫 출격 전에만 「첫 의뢰 고르기 ▶」 (저장에서 다시 읽는 신호 — 나간 의뢰도, 끝난 의뢰 기록도 없음. 한 번 출격하면 다시 뜨지 않는다)
    $('#first-contract').hidden = !firstDispatchPending();
    // 외부단만 대기 중이면 직속의 귀환을 기다리는 동작임을 명시한다.
    const skip = $('#skip-day'), ownReturn = Game.waitingForOwnReturn();
    skip.hidden = Game.yearTurns || !Game.waitingForReturn();
    skip.textContent = ownReturn ? '직속 귀환까지 ▶▶' : '귀환까지 ▶▶';
    skip.title = ownReturn
      ? '대기 중인 외부 용병단을 보내지 않고 직속 귀환을 기다립니다. 보고·정산·새 특별 의뢰가 있으면 멈춥니다.'
      : '보낼 수 있는 용병단이 없을 때: 귀환·소식·정산·새 특별 의뢰가 있을 때까지 날짜를 넘깁니다';
    // 유예 주간 표시 (전투 모드, 미룬 급료가 있거나 다음 정산에 돈이 모자랄 때). 아직 보지 않은 의뢰 보고서가 있으면 숨긴다 — 패배를 미리 알리지 않게
    // 유예는 정산 날에만 작용하므로 다음 정산이 유예 주간 안일 때만 「유예」. 그 뒤에도 미룬 급료가 남았으면 「미룬 급료」로 바꿔 경고한다 (그 정산에 못 내면 떠난다)
    // COST 재검: 대장이 못 받은 주급(Game.capBackPay — 두 모드 모두)은 따로 「대장 미룬 주급」. 대장은 떠나지 않고, 모자라면 그 몫부터 다시 미룬다 (js/game.js capBackDefer)
    const graceTo = unseenQuest ? 0 : Game.graceShown(), back = unseenQuest ? 0 : Game.backPayShown(), capBack = unseenQuest ? 0 : Game.capBackPay();
    const capNames = () => s.mercs.filter((m) => Game.isCaptain(m) && m.owed > 0).map((m) => m.name).join('·');
    const capTip = capBack ? ` 용병대장 ${capNames()}의 미룬 주급(정산 날 받지 못한 몫, 금화 ${goldNum(capBack)})도 다음 정산에 함께 냅니다 — 대장은 떠나지 않고, 그날 금화가 모자라면 그 몫부터 다시 미룹니다.` : '';
    const chip = $('#grace-chip');
    chip.hidden = !graceTo && !back && !capBack;
    if (graceTo) {
      chip.textContent = `유예 주간 ~${graceTo}일차`;
      chip.title = `패배 뒤 유예 주간(${graceTo}일차까지): 다음 정산(${Game.nextPaydayDay()}일차)에 금화가 모자라도 단원이 떠나지 않습니다. 단원의 미룬 주급${Game.memberBackPay() ? `(${goldNum(Game.memberBackPay())})` : ''}은 그다음 정산에 함께 냅니다.${capTip}`;
    } else if (back) {
      chip.textContent = `미룬 주급 ${goldNum(back)}`;
      chip.title = `유예 주간에 미룬 주급(금화 ${goldNum(back)})은 다음 정산(${Game.nextPaydayDay()}일차)에 그 주 주급과 함께 냅니다. 유예 주간이 끝나서, 그때 못 받는 단원은 떠납니다.${capTip}`;
    } else if (capBack) {
      chip.textContent = `대장 미룬 주급 ${goldNum(capBack)}`;
      chip.title = `용병대장 ${capNames()}${josa(capNames(), '이', '가')} 정산 날 받지 못한 주급(금화 ${goldNum(capBack)})은 다음 정산(${Game.nextPaydayDay()}일차)에 그 주 주급과 함께 냅니다. 대장은 떠나지 않으며, 그날도 금화가 모자라면 그 몫부터 다시 미룹니다 (그 몫 때문에 단원이 떠나지는 않습니다).`;
    }
    // UIB2 (Q123 #1): 대장 미룬 주급이 있으면 지금 빚(대장 미룬 주급 − 금고)과 파산 한도 (nextDay 파산 판정과 같은 식). 칩 글자는 그대로
    if (capBack) {
      const debtNow = capBack - s.gold, lineNow = goldNum(Game.bankruptLine());
      chip.title += debtNow > 0 ? ` 지금 빚 ${goldNum(debtNow)}금 · 파산 한도 ${lineNow}금 — 이 빚이 한도를 넘으면 파산합니다.`
        : ` 지금은 금고가 대장 미룬 주급 이상이라 빚이 없습니다 (파산 한도 ${lineNow}금).`;
    }
    if (chip && !chip.hidden) {
      chip.textContent = yearText(chip.textContent);
      chip.title = yearText(chip.title);
    }
    // Q79: 영입 과제 기한 임박 (남은 3일 이하 · 아직 못 이룸 — Game.capDeadlines). 누르면 접수대의 그 대장 카드로. 창은 띄우지 않는다
    const dl = $('#deadline-chip'), due = s.over || !Game.capDeadlines ? [] : Game.capDeadlines(3);
    if (dl) {
      dl.hidden = !due.length;
      if (due.length) {
        const d0 = due[0], nm = CAPTAINS[d0.key].name, when = (d) => (d.left ? `${d.left}년 남음` : '올해까지');
        dl.textContent = `마감 임박: ${nm} ${when(d0)}${due.length > 1 ? ` 외 ${due.length - 1}` : ''}`;
        dl.title = `${due.map((d) => `${CAPTAINS[d.key].name}의 영입 과제 「${d.name}」 — ${d.end}일차까지 (${d.left ? `남은 ${d.left}일` : '오늘까지'})`).join(' · ')}. 아직 조건을 모두 채우지 못했습니다. 기한을 넘기면 대장이 떠납니다. 누르면 접수대의 대장 카드로 갑니다.`;
        dl.dataset.cap = d0.key;
      }
    }
    if (!laterSync) syncTopbarOffset();
    syncCover();   // Q90: 대기열이 바뀐 뒤 (하루 넘기기 중간의 다시 그리기 포함)
  }

  // ───────── 키보드 초점 ─────────
  const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  // Q86: tabindex=-1 단추(출격 카드의 고르지 않은 카드 「?」 — 라디오처럼 Tab 정지점은 하나)는 Tab 순환에서 뺀다
  const focusables = (root) => [...root.querySelectorAll(FOCUSABLE)].filter((e) => e.tabIndex >= 0 && e.getClientRects().length && !e.closest('.hidden'));
  // Q69: 다시 그린 뒤 초점을 돌려줄 자리에는 접기 머리(<summary>)도 넣는다 — 접수대 용병대장 접기(cap-fold)는 펼치고 접을 때마다 탭을 다시 그려
  // 초점이 BODY 로 빠졌고, 그다음 Space 가 「다음 날」이 되었다. 창 안의 첫 초점·Tab 가두기(focusables)는 그대로
  const restorables = (root) => [...root.querySelectorAll(`${FOCUSABLE}, summary`)].filter((e) => e.getClientRects().length && !e.closest('.hidden'));
  // 다시 그려도 같은 자리의 컨트롤로 초점을 되돌리기 위한 기록 (data-fkey > id > 같은 순서·같은 글자)
  function describeFocus(node) {
    const app = $('#app');
    if (!node || node === document.body || !app.contains(node)) return null;
    const list = restorables(app);
    return { node, fkey: node.dataset.fkey || null, id: node.id || null, text: node.textContent.trim(), idx: list.indexOf(node) };
  }
  function restoreFocus(d) {
    if (!d) return;
    const app = $('#app');
    if (d.node.isConnected && d.node.getClientRects().length) {
      if (document.activeElement !== d.node) d.node.focus({ preventScroll: true });
      ensureVisibleBelowTopbar(d.node);
      return;
    }
    const list = restorables(app);
    const byKey = d.fkey && app.querySelector(`[data-fkey="${CSS.escape(d.fkey)}"]`);
    const byId = d.id && document.getElementById(d.id);
    const sameText = list.filter((e) => e.textContent.trim() === d.text);
    const target = (byKey && list.includes(byKey) && byKey) || (byId && list.includes(byId) && byId)
      || (d.idx >= 0 && list[d.idx] && list[d.idx].textContent.trim() === d.text && list[d.idx])
      || sameText[0] || (d.idx >= 0 && list[Math.min(d.idx, list.length - 1)]) || null;
    if (target) {
      target.focus({ preventScroll: true });
      ensureVisibleBelowTopbar(target);
    }
  }

  function render() {
    if (!Game.state) return;
    const fd = modalOpen ? null : describeFocus(document.activeElement);
    // Q118: 패널 스크롤은 막대를 고치기 전에 읽고, 막대 높이 재기는 패널을 다 만든 뒤에 — 막대만 고친 화면을 한 번 더 강제 레이아웃하던 것을 없앤다
    //  (패널 scrollTop 은 막대와 무관해 같은 값. 높이 변수는 초점 되돌리기·스크롤 전에 그대로 맞춰진다)
    const root = $('#panel');
    const scroll = root.scrollTop;
    renderTop(true);
    closeDesk();
    $('#app').classList.toggle('world-desk',tab==='map');
    root.replaceChildren();
    (tabs[tab] || tabs.companies)(root);
    root.scrollTop = scroll;
    syncTopbarOffset();
    if (!modalOpen) restoreFocus(fd);
    // Q69: 초점이 있던 컨트롤을 다시 그리며 잃었다 (돌려줄 자리 없음) — 이어지는 Space 는 「다음 날」이 아니다 (아래 keydown)
    // 마우스로 누른 뒤에는 예전 그대로 (Space = 다음 날) — 키보드로 누른 컨트롤을 잃었을 때만
    if (fd && !modalOpen && byKeyboard && (!document.activeElement || document.activeElement === document.body)) focusDropped = true;
    showReports();
    renderNudge();   // Q67
  }

  let opener = null; // 창을 연 컨트롤 (닫으면 초점을 돌려준다)
  let focusDropped = false;   // Q69: 키보드로 누른 컨트롤이 다시 그리기로 사라져 초점을 잃었고, 아직 사람이 다른 곳을 고르지 않았다
  let byKeyboard = false;     // Q69: 마지막 조작이 키보드였나 (pointerdown 이면 false)
  let staleLock = false;      // Q69: 낡은 탭 알림이 떠 있다 — 다른 창을 열거나 닫지 않는다 (Q115: 하루가 도중에 멈춘 알림·원래 저장을 지키는 창도 같은 잠금)
  function openModal(content, sticky) {
    if (staleLock) return;
    closeDesk();
    const m = $('#modal');
    const body = m.querySelector('.modal-body');
    if (!modalOpen) opener = describeFocus(document.activeElement);
    modalOpen = true;
    // Q79: 정산에서 떠난 이가 있는 날 — 그날 처음 여는 보고 창 맨 위에 요약을 붙인다 (전쟁 소식 등 다른 소식보다 먼저 읽히게, 창을 늘리지 않고).
    // 하루 넘기기 도중에 열린 창일 수 있어 그날 일이 끝난 뒤에 붙인다 (payNoteAttach)
    if (sticky && payNoteDue()) setTimeout(payNoteAttach, 0);
    body.replaceChildren(content);
    nameDialog(body, content);
    m.classList.remove('hidden');
    m.dataset.sticky = sticky ? '1' : '';
    syncCover();   // Q90
    body.scrollTop = 0;
    focusModal();
    renderNudge();   // Q67: 창이 열려 있는 동안 예비 인원 안내를 숨긴다
  }
  // 화면 읽기용 창 이름: 제목이 있으면 aria-labelledby, 없으면 첫 글(문단·이름)로 aria-label
  let titleSeq = 0;
  function nameDialog(body, content) {
    body.removeAttribute('aria-label');
    body.removeAttribute('aria-labelledby');
    if (!content || !content.querySelector) return;
    const title = content.querySelector('h2, .dialog-title, .report-banner, .battle-head, h3');
    // 전투 제목은 초 단위 시계가 붙어 바뀌므로 시계를 뺀 글을 고정 이름으로
    const clock = title && title.querySelector('.battle-timer');
    if (clock) {
      const text = [...title.childNodes].filter((n) => n !== clock).map((n) => n.textContent).join('').trim();
      if (text) { body.setAttribute('aria-label', text); return; }
    }
    if (title && title.textContent.trim()) {
      if (!title.id) title.id = `modal-title-${++titleSeq}`;
      body.setAttribute('aria-labelledby', title.id);
      return;
    }
    const first = content.querySelector('p, .name, h4') || content;
    const text = first.textContent.replace(/\s+/g, ' ').trim();
    if (text) body.setAttribute('aria-label', text.length > 80 ? `${text.slice(0, 79)}…` : text);
  }
  // 창 안의 첫 컨트롤(또는 data-autofocus)로 초점
  function focusModal() {
    const body = $('#modal .modal-body');
    const list = focusables(body);
    const explicit = body.querySelector('[data-autofocus]:not([disabled])');
    if (!explicit && body.scrollHeight > body.clientHeight) {
      const title = document.getElementById(body.getAttribute('aria-labelledby'));
      if (title) title.tabIndex = -1;
      (title || body).focus({ preventScroll: true });
      return;
    }
    (explicit || list[0] || body).focus({ preventScroll: true });
  }
  // Q86: 창이 닫힌 직후 KEY_GAP 안의 키보드 「다음 날」(빈 자리 Space·다음 날 단추의 Enter/Space)은 버린다 —
  //  창 안에서 누른 키(첫 대장 「…과 시작한다」 Space 뒤 70ms 의 Space)가 닫힌 창 뒤의 날짜 넘김이 되지 않게
  const KEY_GAP = 350;
  let modalClosedAt = -Infinity;
  let keyHeld = { at: -Infinity, repeat: false };   // 마지막 keydown: 처음 눌린 때(반복이 아닌 keydown)와 지금 것이 자동 반복인지
  // 방금 창이 닫혔거나, 지금 키가 창이 닫히기 전부터 누르고 있던 키의 자동 반복이다
  const justClosed = () => performance.now() - modalClosedAt < KEY_GAP || (keyHeld.repeat && keyHeld.at < modalClosedAt);
  function hideModal() {
    if (staleLock) return null;
    if (modalOpen) modalClosedAt = performance.now();   // 실제로 열려 있던 창을 닫을 때만 (이미 닫힌 뒤의 closeModal 은 세지 않는다)
    modalOpen = false;
    $('#modal').classList.add('hidden');
    $('#modal').classList.remove('cover');   // Q90
    const d = opener;
    opener = null;
    if (d && d.node.isConnected) d.node.focus({ preventScroll: true });
    return d;
  }
  function closeModal() {
    Battle.stop();
    if (staleLock) return;
    const d = hideModal();
    render();
    if (!modalOpen) { restoreFocus(d); focusFallback(); }
  }
  // Q86: 여는 컨트롤 없이 뜬 창(첫 대장 고르기·하루 넘기기 뒤 보고)을 키보드로 닫아 초점이 BODY 로 빠졌다 — 보이는 다음 조작(첫 의뢰 고르기, 없으면 다음 날)에 둔다.
  //  마우스·손가락으로 닫았을 때는 그대로 (빈 자리 Space = 다음 날은 Q69 그대로)
  function focusFallback() {
    if (!byKeyboard || modalOpen) return;
    const a = document.activeElement;   // 닫힌 창 안의 단추는 아직 activeElement 로 남아 있을 수 있다 (곧 BODY)
    if (a && a !== document.body && a.isConnected && !$('#modal').contains(a) && a.getClientRects().length) return;
    const to = ['#first-contract', '#next-day'].map((q) => $(q)).find((b) => b && !b.hidden && !b.disabled && b.getClientRects().length);
    if (to) { to.focus({ preventScroll: true }); focusDropped = false; }
  }

  // Q85: 창이 열린 뒤 CONFIRM_MS 안의 「확인」은 버린다 — 여는 단추(해고·맞이하기·준비금·판매 …)를 두 번 빠르게 누른 탭이 확인까지 넘어가지 않게
  //  Q86: 그동안 「확인」은 흐리게(.arming, aria-disabled) 아래 줄이 차오르다 누를 수 있게 된다 (armWait) — 첫 Enter 가 왜 안 먹었는지 보이게
  const CONFIRM_MS = 350;
  // extra: 글 아래 덧붙일 요소 (Q106: 스태프 고용 확인의 정산 예측) — 없으면 예전 그대로
  function confirmBox(text, onYes, extra) {
    const openedAt = performance.now();
    const yes = el('button', { class: 'btn danger guard', text: '확인', onclick: () => {
      if (staleLock || performance.now() - openedAt < CONFIRM_MS) return;
      const d = hideModal(); onYes(); render(); if (!modalOpen) { restoreFocus(d); focusFallback(); }
    } });
    openModal(el('div', {},
      el('p', { text }),
      ...[].concat(extra || []).filter(Boolean),
      el('div', { class: 'modal-actions' },
        el('button', { class: 'btn', text: '취소', onclick: closeModal }),
        yes)));
    armWait(yes, CONFIRM_MS);
  }

  // Q69: 같은 저장을 연 다른 탭이 저장했다 (js/game.js markTabStale — storage 이벤트, 또는 이 탭이 저장하려다 원문이 바뀐 것을 봄).
  // 이 탭은 낡은 화면이라 저장하지 않는다(Game.save 가 거절). 닫을 수 없는 창 하나와 새로고침 단추만
  function showStaleTab() {
    if (staleLock) return;
    try { Battle.stop(); } catch (e) { /* 전투 화면이 없으면 그대로 */ }
    openModal(el('div', { class: 'stale-tab' },
      el('h2', { text: '다른 탭에서 진행한 게임' }),
      el('p', { text: '다른 탭(또는 창)에서 이 게임을 진행했습니다. 이 탭은 그 전의 낡은 화면이라, 진행을 되돌리지 않도록 더는 저장하지 않습니다.' }),
      el('p', { class: 'small muted', text: '새로고침하면 가장 최근 저장을 불러옵니다. 같은 게임은 한 탭에서만 열어 두세요.' }),
      el('div', { class: 'modal-actions' },
        el('button', { class: 'btn primary', type: 'button', 'data-autofocus': '', text: '새로고침', onclick: () => location.reload() }))), true);
    staleLock = true;
  }

  // ───────── Q115: 저장 보호 ─────────
  // 하루 넘기기가 도중에 오류로 멈췄다 (Game.dayBroken — js/game.js nextDay): 반쯤 넘긴 날은 저장하지 않았다. 새로고침하면 마지막 저장으로
  function showDayError() {
    if (staleLock) return;
    try { Battle.stop(); } catch (e) { /* 전투 화면이 없으면 그대로 */ }
    const b = Game.dayBroken || {};
    // 검수: 오류 원문(영어)은 화면에 적지 않는다 (콘솔에만 — js/game.js nextDay). 같은 날에서 거듭 멈추는 저장이면 새로고침만으로는 못 빠져나가므로
    // 마지막 저장(저장소의 원문 그대로)을 파일로 받아 둘 수 있게 한다
    const raw = Game.storedRaw();
    syncSaveWarn();   // 저장 실패 띠가 떠 있으면 반쯤 넘긴 날을 내려받는 단추를 거둔다
    openModal(el('div', { class: 'stale-tab' },
      el('h2', { text: '하루를 넘기다 멈췄습니다' }),
      el('p', { text: `${b.day != null ? `${b.day}일차에서 ` : ''}다음 날로 넘기는 도중 문제가 생겼습니다. 반쯤 넘긴 날은 저장하지 않았고, 이 탭은 더 진행하지 않습니다.` }),
      el('p', { class: 'small muted', text: `새로고침하면 마지막 저장${Game.savedDay != null ? `(${Game.savedDay}일차)` : ''}을 다시 불러옵니다.${raw ? ' 새로고침한 뒤에도 같은 날에서 다시 멈추면 저장에 문제가 있는 것이니, 「마지막 저장 내려받기」로 파일을 받아 두세요.' : ''}` }),
      el('div', { class: 'modal-actions wrap' },
        raw ? el('button', { class: 'btn', type: 'button', text: '마지막 저장 내려받기', onclick: () => saveFile(raw, `pixel-guild-save${Game.savedDay != null ? `-d${Game.savedDay}` : ''}.json`) }) : null,
        el('button', { class: 'btn primary', type: 'button', 'data-autofocus': '', text: '새로고침', onclick: () => location.reload() }))), true);
    staleLock = true;
  }
  // 열지 못한 저장의 원문을 보관 칸에 옮기지 못했다 (Game.holdRaw — 공간 부족·보관 칸 두 개 참·저장소 오류, js/game.js rejectLoad).
  // 원래 저장 키는 그대로 두고 무엇을 할지 묻는다. 이 창이 떠 있는 동안 게임은 아무것도 저장하지 않는다 (Game.save).
  // 닫는 길은 「다시 열기」(새로고침 — 그사이 공간을 비웠으면 원문을 보관하고 새 게임)와 「원래 저장을 지우고 새 게임」(두 번 눌러 확인)뿐
  function showHeldSave() {
    const raw = Game.holdRaw, rj = Game.rejectedSave || {};
    if (raw == null || staleLock) return;
    try { Battle.stop(); } catch (e) { /* 그대로 */ }
    const at = rj.day != null ? `(${rj.day}일차)` : '';
    const what = rj.reason === 'oldWorld' ? '옛 대륙의 저장이라 이어 할 수 없습니다'
      : rj.reason === 'version' ? '지금 게임과 저장 형식이 달라 이어 할 수 없습니다'
      : rj.reason === 'corrupt' ? '손상되어 읽을 수 없습니다'
      : '불러오는 중 문제가 생겨 이어 할 수 없습니다';
    const why = rj.full ? '옛 저장 보관 칸 두 개가 이미 차 있어' : '저장 공간이 모자라거나 저장소를 쓸 수 없어';
    const todo = rj.full ? '아래에서 보관한 옛 저장을 내려받고 지운 뒤' : '브라우저 저장 공간을 비운 뒤(이 사이트의 다른 데이터 정리 등)';
    let armed = false;
    const wipe = el('button', { class: 'btn danger', type: 'button', text: '원래 저장을 지우고 새 게임', onclick: () => {
      if (!armed) { armed = true; wipe.textContent = '한 번 더 누르면 원래 저장을 지웁니다'; return; }
      Game.releaseHold();
      staleLock = false;
      hideModal();
      newGameNow();
    } });
    openModal(el('div', { class: 'held-save' },
      el('h2', { text: '저장을 열 수 없습니다' }),
      el('p', { text: `이 기기의 저장${at}은 ${what}. 새 게임을 열기 전에 원래 저장을 따로 보관하려 했지만, ${why} 보관하지 못했습니다.` }),
      el('p', { text: '원래 저장은 지우거나 덮어쓰지 않고 그대로 두었습니다. 이 창이 떠 있는 동안은 아무것도 저장하지 않습니다.' }),
      el('p', { class: 'small muted', text: `먼저 「원래 저장 내려받기」로 파일을 받아 두세요. ${todo} 「다시 열기」를 누르면 원래 저장을 보관 칸에 옮기고 새 게임을 시작합니다.` }),
      rj.full ? heldBackupRows() : null,
      el('div', { class: 'modal-actions wrap' },
        el('button', { class: 'btn', type: 'button', text: '원래 저장 내려받기', onclick: () => saveFile(raw, `pixel-guild-save${rj.day != null ? `-d${rj.day}` : ''}.json`) }),
        el('button', { class: 'btn primary', type: 'button', 'data-autofocus': '', text: '다시 열기', onclick: () => location.reload() }),
        wipe)), true);
    staleLock = true;
  }
  // 보관 칸이 다 찬 때: 창 안에서 바로 내려받기·지우기 (지우기는 두 번 눌러 확인 — 이 창은 다른 확인 창을 열 수 없다)
  function heldBackupRows() {
    const list = Game.saveBackups();
    if (!list.length) return null;
    return el('div', { class: 'save-backups' },
      el('h3', { text: '보관한 옛 저장' }),
      list.map((b) => {
        let armed = false;
        const row = el('div', { class: 'save-backup' });
        const del = el('button', { class: 'btn small danger', type: 'button', text: '보관한 옛 저장 지우기', onclick: () => {
          if (!armed) { armed = true; del.textContent = '한 번 더 누르면 지웁니다'; return; }
          if (Game.dropBackup(b.key)) row.replaceChildren(el('div', { class: 'small muted', text: `${b.slot}. 지웠습니다 — 「다시 열기」를 누르세요.` }));
          else toast('지우지 못했습니다.');
        } });
        row.append(el('div', { class: 'small', text: `${b.slot}. ${backupLabel(b)}` }),
          el('div', { class: 'row-inline' },
            el('button', { class: 'btn small', type: 'button', text: '보관한 옛 저장 내려받기', onclick: () => downloadBackup(b.key) }), del));
        return row;
      }));
  }
  // 저장 실패 띠 — Game.saveErr (js/game.js save) 가 있는 동안 화면 맨 위에 붙어 있다 (보고·엔딩 창 위에도 보이게 창보다 위, 말풍선·알림보다 아래).
  // 날마다 창을 띄우지 않는다. 다음 저장이 되면 사라진다. 게임 진행은 막지 않는다
  const SAVE_WHY = { quota: '저장 공간이 가득 찼습니다', nostore: '이 창에서는 브라우저 저장소를 쓸 수 없습니다(사생활 보호 설정·시크릿 창 등)', other: '브라우저가 저장을 거절했습니다' };
  function syncSaveWarn() {
    const err = Game.saveErr, root = document.documentElement;
    let bar = document.getElementById('save-warn');
    if (!err) {
      if (bar) bar.remove();
      document.body.classList.remove('save-warn-on');
      root.style.removeProperty('--save-warn-h');
      return;
    }
    if (!bar) { bar = el('div', { id: 'save-warn', class: 'save-warn', role: 'alert' }); document.body.appendChild(bar); }
    const d = Game.savedDay;
    const fix = err.why === 'quota' && !Game.dayBroken ? ' 저장 공간을 비운 뒤(메뉴의 보관한 옛 저장 지우기 등) 「다시 저장」을 누르세요.' : '';
    bar.replaceChildren(...[   // replaceChildren 은 null 을 글 「null」로 넣으므로 걸러 낸다
      el('div', { class: 'save-warn-head', text: `저장하지 못했습니다 · ${d != null ? `마지막 저장 ${d}일차` : '저장된 진행 없음'}` }),
      el('div', { class: 'small', text: `${SAVE_WHY[err.why] || SAVE_WHY.other}. 지금 진행은 아직 저장되지 않아 새로고침하거나 창을 닫으면 ${d != null ? `${d}일차로` : '처음으로'} 돌아갑니다.${fix}` }),
      // 검수: 하루가 도중에 멈춘 뒤(dayBroken)에는 다시 저장할 수도 없고 지금 상태는 반쯤 넘긴 날이라 단추를 거둔다 (멈춘 날 창의 「마지막 저장 내려받기」)
      Game.dayBroken ? null : el('div', { class: 'row-inline' },
        el('button', { class: 'btn small', type: 'button', text: '다시 저장', onclick: () => toast(Game.save() ? '저장했습니다.' : '이번에도 저장하지 못했습니다.') }),
        el('button', { class: 'btn small', type: 'button', text: '진행 사본 내려받기', title: '지금 진행을 파일로 받아 둡니다',
          onclick: () => saveFile(JSON.stringify(Game.state), `pixel-guild-save-d${Game.state.day}.json`) }))].filter(Boolean));
    document.body.classList.add('save-warn-on');
    root.style.setProperty('--save-warn-h', `${bar.offsetHeight}px`);
  }

  // 새 게임: 옛 게임의 대기 보고서가 새 게임에서 열리지 않도록 상태를 먼저 바꾸고 나서 그린다
  function newGameNow(token) {
    Battle.stop();
    Game.clearSave();
    // Q69: 낡은 탭은 다른 탭의 저장을 지우지도 덮지도 않는다 (clearSave 가 거절하고 알림 창을 띄움).
    // Q115 검수 5: 원래 저장을 지키는 창이 떠 있던 동안 낡은 탭이 된 때는 알림이 잠금에 막혔다 — 여기서 다시 띄운다 (이미 떠 있으면 showStaleTab 이 그냥 돌아감)
    if (Game.tabStale) { showStaleTab(); return; }
    // 새 게임은 전투 판정 모드. 주소 ?resolve=roll 로 연 창만 예전 확률 판정 (js/main.js 가 주소를 읽고 지운다)
    if (Game.state && !Game.needsStarter()) RunCodex.record();
    tab='map';
    Game.newGame(newMode);
    WorldMap.selected=homeProvince();
    WorldMap.zoomOut();
    if(token?.gift) Game.receiveToken(token);
    Game.emit();
  }
  function startNewGame(token) {
    const d = hideModal();
    newGameNow(token);
    if (!modalOpen) restoreFocus(d);
  }

  // 창이 열려 있으면 Tab/Shift+Tab 이 창 안에서만 돈다
  function trapTab(e) {
    const body = $('#modal .modal-body');
    const list = focusables(body);
    e.preventDefault();
    if (!list.length) { body.focus(); return; }
    const i = list.indexOf(document.activeElement);
    const nextI = i < 0 ? (e.shiftKey ? list.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + list.length) % list.length;
    list[nextI].focus();
  }

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = yearText(msg);
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  let deskKey = null;
  function closeDesk() {
    if (!deskKey) return;
    const key = deskKey;
    deskKey = null;
    key.setAttribute('aria-expanded', 'false');
    if (key.nextElementSibling.contains(document.activeElement)) key.focus({preventScroll:true});
    key.nextElementSibling.hidden = true;
  }

  function initDesk() {
    const dock = $('.command-dock');
    dock.querySelectorAll('.desk-key').forEach(key => key.addEventListener('click', () => {
      const fold = key === deskKey;
      closeDesk();
      if (fold) return;
      const leaf = key.nextElementSibling;
      const posts = leaf.querySelector('.desk-posts');
      if (posts && Game.yearTurns) {
        const page = posts.dataset.page;
        const action = {jobs:'출격', move:'배치', build:'증축'}[page];
        posts.replaceChildren(el('strong', {text:'지부별 ' + action}));
        for (const p of Game.guildPosts()) {
          const count = page === 'jobs'
            ? Game.state.contracts.filter(c => Game.contractPost(c) === p).length + '건'
            : Game.state.companies.filter(c => Game.stationOf(c) === p && !c.missionId).length + '부대 대기';
          posts.append(el('button', {type:'button', onclick:() => nav.openPost(p,page)},
            el('b',{text:Game.postName(p)}), el('span',{text:page === 'build' ? '시설 증축 ›' : count + ' ›'})));
        }
      }
      deskKey = key;
      key.setAttribute('aria-expanded','true');
      leaf.hidden = false;
      leaf.scrollTop = 0;
    }));
    for (const event of ['pointerdown','focusin']) document.addEventListener(event, e => {
      if (!dock.contains(e.target)) closeDesk();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && deskKey) {
        e.preventDefault();
        closeDesk();
      }
    });
  }

  function setTab(t) {
    if (t !== tab) reserveNudge = null;   // Q67: 예비 인원 안내는 접수대에 있는 동안만
    if (t !== tab && nav.leave) nav.leave(t);   // Q79: 의뢰 탭의 시험 거르기는 탭을 옮기면 풀린다 (js/ui-tabs.js)
    tab = t; $('#panel').scrollTop = 0; render();
    window.scrollTo(0,0);
  }

  // Q67: 아직 한 번도 출격하지 않은 판 (첫 대장은 골랐음). 나간 의뢰·완수·실패 기록이 모두 없다 — 저장에 남는 값이라 새로고침해도 같고, 옛 저장은 이미 지나 있다
  function firstDispatchPending() {
    const s = Game.state;
    return !!s && !s.over && !Game.needsStarter() && !s.missions.length && !s.stats.completed && !s.stats.failed;
  }

  // Q67: 접수대에서 고용한 단원이 예비 인원으로 들어갔을 때 아래쪽에 남는 안내 (단추를 누르거나 닫거나, 탭을 옮기거나, 배속되면 사라진다)
  let reserveNudge = null;   // { id, name }
  function nudgeReserve(m) {
    if (!m || m.companyId != null || !Game.state.mercs.includes(m)) return;
    reserveNudge = { id: m.id, name: m.name };
    renderNudge();
  }
  function renderNudge() {
    const bar = $('#nudge');
    if (!bar) return;
    const n = reserveNudge, m = n && Game.state && Game.state.mercs.find((x) => x.id === n.id);
    if (n && (!m || m.companyId != null)) reserveNudge = null;   // 이미 배속했거나 떠났다
    const show = !!reserveNudge && tab === 'recruit' && !modalOpen;
    bar.hidden = !show;
    document.body.classList.toggle('has-nudge', show);
    if (!show) return;
    bar.replaceChildren(
      el('span', { class: 'nudge-text', text: `${n.name}${josa(n.name, '은', '는')} 예비 인원에 들어갔습니다 —` }),
      el('button', { type: 'button', class: 'btn small primary', onclick: () => { reserveNudge = null; nav.jump('companies', ['#reserve-head']); } }, '용병단 탭에서 배속 ▶'),
      el('button', { type: 'button', class: 'btn small nudge-x', 'aria-label': '안내 닫기', onclick: () => { reserveNudge = null; renderNudge(); } }, '✕'));
  }

  // Q67: 탭 이동 + 그 탭의 한 자리로 스크롤 (js/ui-tabs.js 가 채운다 — jump·captains)
  const nav = {
    jump(t, sels) {
      setTab(t);
      const to = sels.map((q) => document.querySelector(q)).find(Boolean);
      if (to) {
        for(let p=to.parentElement;p;p=p.parentElement) if(p.matches('details.ledger-fold')) p.open=true;
        to.scrollIntoView({block:'start'});
      } else window.scrollTo(0,0);
    },
  };

  // ───────── Q77: 터치에서 title 읽기 (한 가지 공통 방식) ─────────
  // 마우스는 그대로 브라우저 hover 풍선. 손가락(pointerType touch/pen, 또는 방금 터치가 있었던 click)일 때만:
  //  · 조작이 아닌 요소(칩·배지·HUD 글)의 title — 한 번 탭하면 그 자리 옆에 말풍선. 같은 요소를 다시 탭하거나, 다른 곳을 누르거나, 스크롤·Esc 로 닫힌다.
  //  · Q82: 누르면 동작하는 요소(단추·링크·summary·label·입력·role=button/radio/checkbox…·onclick 요소·출격 카드 .pick) 안에서는
  //    — 그 요소 자체의 title 이든, 안쪽 칩(결속도·피로·특성…)의 title 이든 — 한 번 탭은 언제나 그 요소의 동작(고르기·열기·펼치기)이다.
  //    풀이는 길게 누르면(450ms) 누른 곳에서 가장 가까운 title 로 말풍선을 띄우고 뒤따르는 click 은 삼킨다.
  //    처음 하는 사람에게 중요한 풀이(출격 카드의 결속도·탈진, HUD 정산 추정, 단원 상세의 피로)는 그 옆의 작은 「?」 표시(.tip-q, UI.h.tipMark)에 따로 붙인다:
  //    「?」 를 누르면(손가락·마우스 모두) 말풍선만 열리고 카드의 동작은 일어나지 않는다.
  //  · 꺼진 단추는 click 이 오지 않으므로 탭으로도 이유(title)를 보인다. canvas(지도·장면)는 건드리지 않는다.
  // 말풍선은 textContent 만 쓰고, 초점을 가져가지 않는다 (role=tooltip). 게임 상태·전투는 읽지도 바꾸지도 않는다.
  const TapTip = (() => {
    const NATIVE = new Set(['BUTTON', 'A', 'SUMMARY', 'LABEL', 'INPUT', 'SELECT', 'TEXTAREA', 'OPTION']);
    const ROLES = new Set(['button', 'link', 'tab', 'checkbox', 'radio', 'switch', 'menuitem', 'option', 'slider']);
    const HOLD_MS = 450, SLOP = 10;
    let tip = null, anchor = null, watch = 0;
    let lastPt = null;          // Q86: 마지막 touchstart 의 손가락 자리 (브라우저 터치 보정 전)
    let byKey = false;          // Q86: 「?」 단추를 키보드(Enter/Space — click detail 0)로 열었다 — 스크롤에 닫지 않고 따라간다
    let lastTouch = -1e9;       // 마지막 손가락 접촉 시각 (pointerType 이 없는 브라우저에서 click 이 터치인지 가린다)
    let press = null;           // 길게 누르기 대기 {timer, x, y, fired}
    let swallowUntil = 0;       // 길게 누른 뒤 따라오는 click·contextmenu 를 삼킨다
    const now = () => Date.now();
    const norm = (x) => String(x || '').replace(/\s+/g, ' ').trim();
    const titleOf = (n) => { const t = n.getAttribute && n.getAttribute('title'); return t && t.trim() ? t : null; };
    const isNative = (n) => NATIVE.has(n.tagName) && !(n.tagName === 'A' && !n.hasAttribute('href'));
    const CARDS = ['pick'];   // 눌러 고르는 카드 (role 이 빠져도 카드로 본다)
    const isControl = (n) => isNative(n) || ROLES.has(n.getAttribute('role')) || clickables.has(n)
      || (n.hasAttribute('tabindex') && n.tabIndex >= 0) || n.isContentEditable || CARDS.some((c) => n.classList.contains(c));
    // 「?」 표시 (UI.h.tipMark): 누르면 말풍선만 — 둘러싼 카드는 동작하지 않는다
    // 「?」 의 누르는 자리 = 보이는 동그라미 + ::after 둘레 (css .tip-q::after inset, 출격 카드는 아래쪽이 좁다) + 소수점 0.5px
    const onMark = (m, pt) => {
      const r = m.getBoundingClientRect(), a = getComputedStyle(m, '::after'), out = (k) => Math.max(0, -(parseFloat(a[k]) || 0)) + 0.5;
      return pt.x >= r.left - out('left') && pt.x <= r.right + out('right') && pt.y >= r.top - out('top') && pt.y <= r.bottom + out('bottom');
    };
    const markOf = (target) => { const n = target && (target.nodeType === 1 ? target : target.parentElement); const m = n && n.closest && n.closest('.tip-q'); return m && titleOf(m) ? m : null; };
    // 누른 곳에서 위로: 가장 가까운 title 요소(t)와 그 깊이, 가장 가까운 조작 요소(ctrl)와 그 깊이, 위쪽 어딘가의 기본 컨트롤(native)
    function locate(target) {
      const out = { t: null, td: -1, ctrl: null, cd: -1, native: null };
      let n = target && target.nodeType === 1 ? target : target && target.parentElement;
      for (let d = 0; n && n !== document.body && n !== document.documentElement; n = n.parentElement, d++) {
        if (n.tagName === 'CANVAS' || n.classList.contains('tap-tip')) return null;
        if (!out.t && titleOf(n)) { out.t = n; out.td = d; }
        if (!out.ctrl && isControl(n)) { out.ctrl = n; out.cd = d; }
        if (!out.native && isNative(n)) out.native = n;
      }
      return out;
    }
    // 길게 누를 때: 누른 곳에서 가장 가까운 title. 조작 요소가 그보다 가깝고(또는 title 이 없고) 그 안에 title 이 있으면 그것
    // (HUD 카드처럼 설명이 단추 안쪽 글에만 있는 경우)
    const holdTarget = (loc) => {
      if (loc.ctrl && (!loc.t || loc.cd < loc.td)) {
        // 안쪽 title 이 한 가지뿐일 때만 (단원 줄처럼 칩이 여럿이면 엉뚱한 칩의 풀이가 뜨므로 길게 누르기는 아무것도 하지 않는다).
        // 글과 그 옆 「?」 처럼 같은 풀이가 두 번 붙은 것은 한 가지로 센다
        const inner = [...loc.ctrl.querySelectorAll('[title]')].filter((x) => titleOf(x));
        if (inner.length && new Set(inner.map((x) => norm(titleOf(x)))).size === 1) return inner[0];
      }
      return loc.t;
    };
    // Q99: 말풍선이 단추·탭을 덮으면 첫 누르기가 말풍선만 닫는다 (아래로 click 을 넘기지 않는다 — 주인 규칙). 그래서 자리를 고를 때 덮는 조작 요소를 피한다.
    //  후보: 아래 → 위 → 오른쪽 → 왼쪽 (화면 안 8px 로 당김) + 조작 요소 사이 빈 가로띠 + 화면 맨 위·맨 아래. 후보마다 화면 안의 보이는 조작 요소
    //  (위 막대 밑으로 스크롤된 것은 빼고)와 겹치는 것을 재어 가장 적은 곳. 단추에 조금이라도 걸치는 것(TOUCH)은 기준 요소에서 백몇십 px 떨어지는 것보다 나쁘다 —
    //  멀리 떨어진 풍선은 기준 요소에 점선 테두리(.tap-tip-far)로 무엇의 풀이인지 보인다.
    //  창의 아래 단추 줄(.modal-actions)·위 막대 단추(다음 날·메뉴·시험·출격 가능)·탭·일지 단추는 무겁게(HEAVY) 센다. 같으면 아래 → 위 순.
    //  가볍게(SOFT) 세는 것: 출격 카드(.pick — 덮어도 풍선을 누르면 그 카드가 골라진다, Q88)와 기준 요소가 든 카드의 펼침 머리.
    //  한 요소를 많이 덮을수록 더 무겁다 (작은 단추를 통째로 덮는 것 > 큰 줄의 한 귀퉁이)
    //  띄울 때만 잰다 (키보드로 연 풍선이 스크롤을 따라갈 때는 처음 자리를 옮기기만 한다 — follow). 고르는 동안 너비를 바꿔 재는 것은 몇 번뿐.
    const CTRL_SEL = 'button, a[href], summary, input, select, textarea, [role="tab"], [role="button"], [role="checkbox"], [role="radio"], [tabindex="0"], .pick, .tip-q';
    const HEAVY_SEL = '.modal-actions, .topbar .top-actions, #ready-pill, .tabs, #ticker-log-btn';
    const HEAD_SEL = 'summary, [aria-expanded]:not(.tip-q)';   // 펼침 머리
    const HEAVY = 8, SOFT = 0.3, GAP = 6, EDGE = 8, TOUCH = 3500, CENTER = 1500, FAR = 20;
    // 위에 붙는 막대(.topbar)의 아랫변 — 기준 요소가 그 막대 밖·창 밖에 있을 때만 (아니면 0)
    function barBottom() {
      const bar = document.querySelector('.topbar'), modal = document.getElementById('modal');
      if (!bar || bar.contains(anchor) || (modal && !modal.classList.contains('hidden') && modal.contains(anchor))) return 0;
      return /sticky|fixed/.test(getComputedStyle(bar).position) ? bar.getBoundingClientRect().bottom : 0;
    }
    // 지금 누를 수 있는 조작 요소의 화면 사각형 (창이 열려 있으면 창 안만 — 뒤쪽은 막혀 있다). 스크롤 상자(가로로 미는 탭 줄·창 본문) 밖으로 나간 부분은 자른다
    function controlRects(vw, vh) {
      const modal = document.getElementById('modal');
      const root = modal && !modal.classList.contains('hidden') && modal.contains(anchor) ? modal : document;
      const clips = new Map();
      const clipOf = (n) => {   // n 의 조상 중 넘침을 자르는 상자들의 겹친 사각형 (조상마다 한 번만 잰다)
        if (!n || n === document.body || n === document.documentElement) return null;
        if (clips.has(n)) return clips.get(n);
        const up = clipOf(n.parentElement), st = getComputedStyle(n);
        let c = up;
        if (st.overflowX !== 'visible' || st.overflowY !== 'visible') {
          const b = n.getBoundingClientRect();
          c = up ? { l: Math.max(up.l, b.left), t: Math.max(up.t, b.top), r: Math.min(up.r, b.right), b: Math.min(up.b, b.bottom) } : { l: b.left, t: b.top, r: b.right, b: b.bottom };
        }
        clips.set(n, c);
        return c;
      };
      // 위에 붙는 막대(.topbar, sticky) 밑으로 스크롤된 요소는 가려져 누를 수 없다 — 막대 아래로 잘라 센다 (막대 안의 단추는 그대로)
      const bar = document.querySelector('.topbar'), barB = root === document ? barBottom() : 0;
      const out = [], own = anchor.closest('.card');
      root.querySelectorAll(CTRL_SEL).forEach((n) => {
        if (n === anchor || n.contains(anchor) || anchor.contains(n) || n.closest('.tap-tip')) return;   // 기준 요소·그것을 둘러싼 카드·그 안쪽은 빼고
        if (n.disabled && n.tagName !== 'BUTTON') return;
        const b = n.getBoundingClientRect();
        if (b.width < 2 || b.height < 2 || b.right <= 0 || b.bottom <= 0 || b.left >= vw || b.top >= vh) return;
        const c = clipOf(n.parentElement), top = barB && !bar.contains(n) ? barB : 0;
        const q = { l: Math.max(b.left, 0, c ? c.l : 0), t: Math.max(b.top, top, c ? c.t : 0), r: Math.min(b.right, vw, c ? c.r : vw), b: Math.min(b.bottom, vh, c ? c.b : vh) };
        if (q.r - q.l < 2 || q.b - q.t < 2) return;
        q.l -= 1; q.t -= 1; q.r += 1; q.b += 1;   // 소수 px·반올림으로 맞닿은 풍선이 단추 끝줄을 덮지 않게 1px 둘레
        if (getComputedStyle(n).visibility === 'hidden') return;
        // 출격 카드(.pick)는 덮어도 풍선을 누르면 그 카드가 골라진다(Q88) — 가볍게. 펼침 머리는 기준 요소가 든 카드의 것만 가볍게
        //  (지금 읽는 카드라 바로 접을 일이 적다). 다른 카드의 머리는 보통 단추처럼 센다 — 첫 누르기가 풍선만 닫으면 안 된다
        q.k = n.closest(HEAVY_SEL) ? HEAVY : n.matches('.pick') ? SOFT : n.matches(HEAD_SEL) && own && own.contains(n) ? SOFT / 6 : 1;
        q.a = (q.r - q.l) * (q.b - q.t);
        q.cx = (q.l + q.r) / 2; q.cy = (q.t + q.b) / 2;
        out.push(q);
      });
      return out;
    }
    function place() {
      if (!tip || !anchor) return;
      const r = anchor.getBoundingClientRect(), vw = document.documentElement.clientWidth || window.innerWidth, vh = window.innerHeight;
      tip.style.visibility = 'hidden';
      tip.style.maxWidth = '';
      const base = tip.offsetWidth;
      const ctrls = controlRects(vw, vh);
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const clampX = (x, w) => Math.max(EDGE, Math.min(x, vw - w - EDGE));
      const clampY = (y, h) => Math.max(EDGE, Math.min(y, vh - h - EDGE));
      // 너비별 크기 (같은 너비는 한 번만 잰다)
      const sizes = new Map();
      const sizeAt = (mw) => {
        if (!sizes.has(mw)) { tip.style.maxWidth = mw ? `${mw}px` : ''; sizes.set(mw, { w: tip.offsetWidth, h: tip.offsetHeight }); }
        return sizes.get(mw);
      };
      const cands = [];
      const add = (x, y, mw, order, far) => {
        const { w, h } = sizeAt(mw), left = clampX(x(w), w), top = clampY(y(h), h);
        const c = { left, top, w, h, mw, order, far: far || 0 };
        cands.push(c);
        return c;
      };
      // 아래(위) 후보의 윗(아랫)변에 걸친 조작 요소(같은 줄의 단추가 기준 글보다 키가 클 때)를 넘겨 한 번 더 민 후보,
      // 왼쪽·오른쪽 변에 걸친 조작 요소를 비켜 옆으로 민 후보 (기준 요소와 가로로 여전히 겹칠 때만 — 풍선이 제 자리를 떠나지 않게)
      const slide = (c) => {
        if (!c) return;
        const xs = ctrls.filter((q) => q.r > c.left && q.l < c.left + c.w);
        [true, false].forEach((down) => {
          const edge = down ? c.top : c.top + c.h;
          const hit = xs.filter((q) => q.t < edge && q.b > edge);
          if (!hit.length) return;
          const y = down ? Math.max(...hit.map((q) => q.b)) + 2 : Math.min(...hit.map((q) => q.t)) - 2 - c.h;
          if (Math.abs(y - c.top) <= 40) add(() => c.left, () => y, c.mw, c.order + 0.5, Math.abs(y - c.top) / 6);   // 몇 px 밀기는 거의 공짜
        });
        const ys = ctrls.filter((q) => q.b > c.top && q.t < c.top + c.h && q.k === 1);   // 보통 단추만 (가벼운 카드·머리는 비키지 않아도 된다)
        const onR = ys.filter((q) => q.l < c.left + c.w && q.r > c.left + c.w && q.l > c.left), onL = ys.filter((q) => q.r > c.left && q.l < c.left && q.r < c.left + c.w);
        [onR.length ? Math.min(...onR.map((q) => q.l)) - 2 - c.w : null, onL.length ? Math.max(...onL.map((q) => q.r)) + 2 : null].forEach((x) => {
          if (x == null || x < EDGE || x + c.w > vw - EDGE || x >= r.right || x + c.w <= r.left) return;
          add(() => x, () => c.top, c.mw, c.order + 0.5, Math.abs(x - c.left) / 6);
        });
      };
      const sideW = (room) => (room >= base ? 0 : Math.floor(room));   // 0 = 본래 너비 (반올림된 offsetWidth 로 묶으면 글이 꺾일 수 있다)
      slide(add((w) => cx - w / 2, () => r.bottom + GAP, 0, 0));       // 아래
      slide(add((w) => cx - w / 2, (h) => r.top - GAP - h, 0, 1));     // 위
      // 기준 요소의 왼끝·오른끝에 맞춘 아래·위 (가운데 맞춤이 옆 단추에 걸칠 때 반대쪽으로 비켜 선다)
      [(w) => r.left, (w) => r.right - w].forEach((x) => {
        slide(add(x, () => r.bottom + GAP, 0, 0.25));
        slide(add(x, (h) => r.top - GAP - h, 0, 1.25));
      });
      const roomR = vw - EDGE - r.right - GAP, roomL = r.left - GAP - EDGE;
      if (roomR >= 120) slide(add(() => r.right + GAP, (h) => cy - h / 2, sideW(roomR), 2));        // 오른쪽 (좁으면 너비를 줄여)
      if (roomL >= 120) slide(add((w) => r.left - GAP - w, (h) => cy - h / 2, sideW(roomL), 3));    // 왼쪽
      // 빈 가로띠: 풍선이 놓일 가로 범위에 걸치는 조작 요소들 사이의 세로 틈 (좁은 화면에서 위아래가 모두 막혔을 때). 기준 요소에서 먼 만큼 조금 덜 고른다
      //  가로 자리는 기준 요소 가운데·왼끝·오른끝 맞춤과 화면 양끝 (한쪽에 걸친 작은 단추 하나 때문에 띠가 막히지 않게)
      const bands = (mw) => {
        const { w, h } = sizeAt(mw);
        new Set([cx - w / 2, r.left, r.right - w, EDGE, vw - EDGE - w].map((x) => Math.round(clampX(x, w)))).forEach((left) => {
          const ys = ctrls.filter((q) => q.r > left && q.l < left + w).map((q) => [q.t, q.b]).concat([[r.top, r.bottom]]).sort((a, b) => a[0] - b[0]);
          let y = EDGE;
          const gaps = [];
          ys.forEach(([t, b]) => { if (t - y >= h + (y <= EDGE ? 2 : 4)) gaps.push([y, t]); y = Math.max(y, b); });   // 화면 위끝 쪽은 EDGE 가 이미 띄운다
          if (vh - EDGE - y >= h + 2) gaps.push([y, vh - EDGE]);
          gaps.forEach(([t, b]) => {
            const top = cy < t ? t + 2 : b - 2 - h;   // 기준 요소 쪽 끝에 붙인다
            add(() => left, () => top, mw, 4, Math.hypot(top + h / 2 - cy, (left + w / 2 - cx) / 2));
          });
        });
      };
      bands(0);
      const wide = Math.min(vw - 2 * EDGE, 480);
      if (wide > base + 24) bands(wide);   // 더 넓게 펴면 낮아져 틈에 들어갈 수 있다
      // 마지막 수: 화면 맨 위·맨 아래 (빈 틈이 하나도 없을 때 덜 중요한 것 — 위 막대의 이름·금화 줄, 막대 단추의 한 귀퉁이 — 만 덮도록)
      [0, wide > base + 24 ? wide : 0].forEach((mw) => [EDGE, vh - EDGE].forEach((y) => {
        const c = add((w) => cx - w / 2, (h) => (y === EDGE ? y : y - h), mw, 5);
        c.far = Math.abs(c.top + c.h / 2 - cy);
      }));
      const ra = { l: r.left, t: r.top, r: r.right, b: r.bottom };
      const inside = (c, x, y) => x > c.left && x < c.left + c.w && y > c.top && y < c.top + c.h;
      const area = (c, q) => Math.max(0, Math.min(c.left + c.w, q.r) - Math.max(c.left, q.l)) * Math.max(0, Math.min(c.top + c.h, q.b) - Math.max(c.top, q.t));
      // 기준 요소에서 1px 멀어질 때마다 FAR — 150px 넘게 떨어지면 이미 떨어진 풍선이라(점선 테두리로 잇는다) 더 멀어지는 값은 작게.
      //  그래서 단추를 덮지 않는 자리가 화면 어디든 있으면 그곳이 단추를 덮는 자리보다 낫다 (덮는 값 TOUCH+CENTER 가 더 크다)
      const farCost = (d) => FAR * Math.min(d, 150) + 3 * Math.max(0, d - 150);
      let best = null;
      cands.forEach((c) => {
        // 조금이라도 걸치면 한 개당 TOUCH(그 단추의 첫 누르기를 삼킬 수 있다 — 기준 요소에서 수십 px 떨어지는 것보다 나쁘다), 가운데까지 덮으면 더 (CENTER)
        c.cost = ctrls.reduce((s, q) => { const o = area(c, q); return o ? s + q.k * (o * (0.5 + o / q.a) + TOUCH + (inside(c, q.cx, q.cy) ? CENTER : 0)) : s; }, 0)
          + area(c, ra) * 40               // 기준 요소(「?」·칩)를 덮지 않게
          + c.order * 40 + farCost(c.far);   // 같으면 아래 → 위 → 옆 → 먼 빈 띠
        if (!best || c.cost < best.cost) best = c;
      });
      tip.style.maxWidth = best.mw ? `${best.mw}px` : '';
      tip.style.left = `${Math.round(best.left)}px`;
      tip.style.top = `${Math.round(best.top)}px`;
      tip.style.visibility = '';
      // 단추를 비키느라 기준 요소에서 멀리(24px 넘게) 떨어졌으면 무엇의 풀이인지 보이게 기준 요소에 점선 테두리 (css .tap-tip-far)
      const gx = Math.max(0, r.left - best.left - best.w, best.left - r.right), gy = Math.max(0, r.top - best.top - best.h, best.top - r.bottom);
      anchor.classList.toggle('tap-tip-far', Math.hypot(gx, gy) > 24);
      // 위 막대 위에 통째로 놓인 풍선은 막대처럼 화면에 붙어 있다(fixed) — 따라갈 때 옮기지 않는다
      keep = { dx: best.left - r.left, dy: best.top - r.top, w: best.w, h: best.h, fixed: best.top + best.h <= barBottom() };
    }
    // Q86·Q99: 키보드로 연 「?」 말풍선이 스크롤을 따라갈 때 — 처음 고른 자리(기준 요소에서 떨어진 만큼)를 그대로 옮긴다 (스크롤마다 다시 고르면
    //  풍선이 위아래로 뛰고, 기준 요소가 화면 밖으로 나가도 화면 안에 남았다). 기준 요소가 화면 밖·위 막대 밑으로 숨으면 풍선도 숨기고(닫지는 않는다 —
    //  다시 보이면 함께 나온다), 옮긴 자리가 화면 밖이나 위 막대에 걸칠 때만 다시 고른다
    let keep = null;
    function follow() {
      if (!tip || !anchor) return;
      const r = anchor.getBoundingClientRect(), vw = document.documentElement.clientWidth || window.innerWidth, vh = window.innerHeight;
      const barB = barBottom();
      tip.style.visibility = 'hidden';
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const hit = x >= 0 && x < vw && y >= barB && y < vh && document.elementFromPoint(x, y);
      if (!hit || !(anchor === hit || anchor.contains(hit))) return;   // 가려졌다: 숨긴 채로 둔다
      if (!keep) { place(); return; }
      if (keep.fixed) { tip.style.visibility = ''; return; }
      const left = r.left + keep.dx, top = r.top + keep.dy;
      if (left < 0 || top < Math.max(0, barB) || left + keep.w > vw || top + keep.h > vh) { place(); return; }
      tip.style.left = `${Math.round(left)}px`;
      tip.style.top = `${Math.round(top)}px`;
      tip.style.visibility = '';
    }
    const isMark = (n) => !!(n && n.classList && n.classList.contains('tip-q'));
    function hide() {
      if (watch) { clearInterval(watch); watch = 0; }
      const closing = tip;
      // Q86: 「?」 단추의 열림 표시·말풍선 연결을 거둔다
      if (isMark(anchor)) { anchor.setAttribute('aria-expanded', 'false'); anchor.removeAttribute('aria-describedby'); }
      if (anchor) anchor.classList.remove('tap-tip-far');
      tip = null; anchor = null; byKey = false; keep = null;
      // 초점이 있던 단추를 제거하면 focusout이 동기적으로 다시 들어올 수 있다.
      closing?.remove();
    }
    function show(n) {
      const text = titleOf(n);
      hide();
      if (!text) return;
      tip = document.createElement('div');
      tip.className = 'tap-tip';
      const body = el('div', { id: 'tap-tip', role: 'tooltip', text: text.trim() });
      tip.append(body);
      if (!staleLock && !(modalOpen && $('#modal').dataset.sticky)) {
        tip.append(el('button', { class: 'btn small tip-glossary', type: 'button', text: '용어 모두 보기', onclick: () => {
          hide();
          openMenu();
          const help = $('.game-menu .menu-help');
          if (!help) return;
          help.open = true;
          const glossary = help.querySelector('.glossary');
          glossary.tabIndex = -1;
          glossary.focus({ preventScroll: true });
          glossary.scrollIntoView({ block: 'start' });
        } }));
      }
      // Q88: 말풍선을 눌러도 초점이 「?」 단추를 떠나지 않게 — 떠나면 아래 focusout 이 click 전에 말풍선을 지워 click 이 오지 않는다
      tip.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') e.preventDefault(); });
      tip.addEventListener('mousedown', (e) => e.preventDefault());
      anchor = n;
      if (isMark(n)) { n.setAttribute('aria-expanded', 'true'); n.setAttribute('aria-describedby', body.id); }
      document.body.append(tip);
      place();
      // 다시 그리기로 기준 요소가 사라지거나 가려지면 닫는다 (전투 화면처럼 계속 바뀌는 곳, 닫힌 창)
      watch = setInterval(() => { if (!anchor || !anchor.isConnected || !anchor.getClientRects().length) hide(); }, 400);   // 숨긴 창(#modal.hidden) 안의 기준 요소도 닫음
    }
    const isTouchClick = (e) => (e.pointerType ? e.pointerType === 'touch' || e.pointerType === 'pen' : now() - lastTouch < 1000);
    function cancelPress() { if (press && press.timer) clearTimeout(press.timer); press = null; }
    function onTouchStart(e) {
      lastTouch = now();
      swallowUntil = 0;   // 앞 누르기의 click 은 이미 지나갔다 — 새 탭을 삼키지 않는다
      const t0 = e.changedTouches && e.changedTouches[0];
      lastPt = t0 ? { x: t0.clientX, y: t0.clientY } : null;
      const target = e.target;
      if (tip && !(anchor && anchor.contains(target)) && !tip.contains(target)) hide();
      cancelPress();
      if (e.touches.length !== 1) return;
      const loc = locate(target), held = loc && holdTarget(loc);
      if (!held) return;
      const p0 = e.touches[0];
      press = { x: p0.clientX, y: p0.clientY, fired: false, loc, timer: 0 };
      const mine = press;
      mine.timer = setTimeout(() => {
        if (press !== mine) return;
        mine.fired = true; mine.timer = 0;
        swallowUntil = now() + 1500;
        show(held);
      }, HOLD_MS);
    }
    function onTouchMove(e) {
      if (!press || press.fired) return;
      const p = e.touches[0];
      if (!p || Math.abs(p.clientX - press.x) > SLOP || Math.abs(p.clientY - press.y) > SLOP) cancelPress();
    }
    function onTouchEnd(e) {
      lastTouch = now();
      const p = press;
      cancelPress();
      if (!p) return;
      if (p.fired) {
        // 길게 누르기로 말풍선을 띄웠다: 뒤따르는 click(단추 동작·줄 열기)을 만들지 않는다
        swallowUntil = now() + 700;
        if (e.cancelable) e.preventDefault();
        return;
      }
      // 꺼진 단추: click 이 오지 않으니 탭으로 이유를 보인다
      const loc = p.loc, dis = loc.native && loc.native.disabled ? loc.native : null, n = loc.t || (dis && holdTarget(loc));
      if (dis && n && e.changedTouches.length === 1) {
        if (anchor === n) hide(); else show(n);
      }
    }
    function onClick(e) {
      if (now() < swallowUntil) { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); swallowUntil = 0; return; }
      if (tip && tip.contains(e.target) && e.target.closest('.tip-glossary')) return;
      if (tip && tip.contains(e.target)) {
        // Q88: 말풍선이 그 아래 출격 카드(.pick)를 가렸으면, 닫고 그 카드를 고른다. 단추·링크·보호 단추(.guard)·「?」 에는 넘기지 않는다
        const pt = isTouchClick(e) && lastPt ? lastPt : (e.detail ? { x: e.clientX, y: e.clientY } : null);
        hide(); e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
        const u = pt && document.elementFromPoint(pt.x, pt.y), card = u && u.closest && u.closest('.pick');
        if (card && !card.classList.contains('guard') && card.getAttribute('aria-disabled') !== 'true'
          && !u.closest('button, a[href], input, select, textarea, summary, .guard, .tip-q')) card.click();
        return;
      }
      if (tip && !(anchor && anchor.contains(e.target))) hide();   // 마우스 click 은 touchstart 가 없으므로 바깥 누르기는 여기서 닫는다
      // Q82: 「?」 표시 — 손가락이든 마우스든 말풍선만 열고(다시 누르면 닫힘), 둘러싼 카드의 고르기·열기는 일어나지 않는다
      const mark = markOf(e.target);
      if (mark) {
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
        // Q86: 「?」 가 진짜 단추가 되어 Chromium 터치 보정이 그 옆 카드 글(결속도 줄)의 탭까지 「?」 로 끌어온다.
        //  손가락이 「?」 의 누르는 자리(보이는 20px + 둘레 6px — css .tip-q::after) 밖에서 닿았으면 둘러싼 카드(출격 카드·HUD 카드)를 누른 것으로 넘긴다
        if (e.detail !== 0 && isTouchClick(e) && lastPt && !onMark(mark, lastPt)) {
          if (tip) hide();
          const host = mark.parentElement && (mark.parentElement.closest('.pick') || mark.parentElement.querySelector(':scope > .hud-stat-btn'));
          if (host) host.click();
          else { const u = document.elementFromPoint(lastPt.x, lastPt.y), loc = u && !mark.contains(u) && locate(u); if (loc && loc.t && !loc.ctrl) show(loc.t); }   // 둘러싼 카드가 없으면(용병 상세 피로 글 등) 손가락 아래 글의 풀이를 그대로 띄운다
          return;
        }
        if (anchor === mark) hide(); else { show(mark); byKey = e.detail === 0; }
        return;
      }
      if (!isTouchClick(e)) return;
      const loc = locate(e.target);
      if (!loc || !loc.t) return;
      // Q82: 누르면 동작하는 요소 안(또는 그 요소 자체)의 탭은 언제나 그 요소의 동작 — 안쪽 칩의 풀이는 길게 누르기·「?」 로.
      // 길게 눌러 띄운 말풍선은 그 단추를 다시 누르면 닫힌다
      if (loc.ctrl) { if (tip) hide(); return; }
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      if (anchor === loc.t) hide(); else show(loc.t);
    }
    function init() {
      if (typeof document === 'undefined') return;
      document.addEventListener('touchstart', onTouchStart, { capture: true, passive: true });
      document.addEventListener('touchmove', onTouchMove, { capture: true, passive: true });
      document.addEventListener('touchend', onTouchEnd, { capture: true, passive: false });
      document.addEventListener('touchcancel', () => cancelPress(), { capture: true, passive: true });
      document.addEventListener('click', onClick, true);
      document.addEventListener('contextmenu', (e) => {
        if (e.target && e.target.tagName === 'CANVAS') return;   // 지도: 오른쪽 클릭으로 확대 풀기는 그대로
        if ((press && press.fired) || now() < swallowUntil) e.preventDefault();
      }, true);
      document.addEventListener('keydown', (e) => {
        if (tip && e.key === 'Tab' && isMark(anchor)) {
          const more = tip.querySelector('.tip-glossary');
          if (more && e.target === anchor && !e.shiftKey) {
            e.preventDefault(); e.stopPropagation(); more.focus({ preventScroll: true }); return;
          }
          if (more && e.target === more) {
            if (e.shiftKey) { e.preventDefault(); e.stopPropagation(); }
            anchor.focus({ preventScroll: true });
            hide();
            return;
          }
        }
        if (e.key === 'Escape' && tip) {
          // Q86: 「?」 단추로 연 말풍선은 닫고 초점을 그 단추에 둔다 (창은 닫지 않는다)
          const mark = isMark(anchor) && anchor.isConnected ? anchor : null;
          hide(); e.stopPropagation();
          if (mark && document.activeElement !== mark) mark.focus({ preventScroll: true });
        }
      }, true);
      // Q86: 키보드로 연 말풍선은 초점이 「?」 단추를 떠나면(Tab 등) 닫는다
      document.addEventListener('focusout', (e) => {
        if (tip && isMark(anchor) && (e.target === anchor || tip.contains(e.target)) && e.relatedTarget !== anchor && !tip.contains(e.relatedTarget)) hide();
      });
      // Q86: 키보드로 연 「?」 말풍선은 초점이 그 단추에 있는 동안 스크롤(초점 이동·방향키의 부드러운 스크롤)에 닫지 않고 자리만 옮긴다
      //  Q99: 자리 고르기(조작 요소 재기)는 한 화면 그리기에 한 번만 (스크롤 이벤트가 몰려도)
      let following = 0;
      document.addEventListener('scroll', () => {
        if (!tip) return;
        if (!(byKey && document.activeElement === anchor)) { hide(); return; }
        if (!following) following = requestAnimationFrame(() => { following = 0; follow(); });
      }, { capture: true, passive: true });
      window.addEventListener('resize', () => { if (tip) hide(); });
    }
    return { init, hide, isOpen: () => !!tip };
  })();

  // Q83: 되돌리기 어렵거나 금화를 쓰는 단추(class guard — 출격!·결전 출격, 확인 창의 「확인」, 해산, 외부 계약, 단련, 갈림길·이야기 선택,
  //  첫 대장 고르기, 고용·영입·스카우트 보내기, 새 게임·옛 저장 지우기; Q85: 창설·이름 변경·구입·증축·지부·재계약·연회·후원·수소문·뒷조사·
  //  승급·약초·배속·장착·해제·봉인 갈래·다음 날·귀환까지, 다시 볼 수 없는 보고서·소식·대화의 「확인」·「계속하기」)는 손가락이 그 단추 사각형 안에 닿은 탭만 받는다.
  //  Chromium 의 터치 보정은 두 단추 사이 빈 틈을 누른 탭도 가장 가까운 단추의 click 으로 바꾼다 (390: 「취소」와 「출격!」 사이 8px 틈 → 출격).
  //  그런 click 은 바로 앞 touchstart 자리(보정 전 손가락 자리)가 단추 밖이므로 버린다. 마우스 click·키보드(Enter/Space, detail 0) click 은 그대로.
  //  게임 상태는 읽지도 바꾸지도 않는다 (단추의 onclick 이 불리지 않을 뿐)
  const TouchGuard = (() => {
    const RECENT_MS = 700, EDGE = 0.5;   // EDGE: 소수점 좌표 반올림만 — 단추 바깥으로 넓히지 않는다
    let last = null;   // 마지막 touchstart {x, y, t, up} (화면 좌표; up = 손가락을 뗀 때, 누르고 있는 동안 0)
    function onTouchStart(e) {
      const p = e.changedTouches && e.changedTouches[0];
      if (p) last = { x: p.clientX, y: p.clientY, t: Date.now(), up: 0 };
    }
    // 오래 누른 탭(700ms 넘게 누름)도 걸러지게: '방금' 은 touchstart 가 아니라 손가락을 뗀 때부터 센다
    function onTouchEnd() { if (last && !last.up) last.up = Date.now(); }
    function onClick(e) {
      if (!last) return;
      const n = e.target && (e.target.nodeType === 1 ? e.target : e.target.parentElement);
      const g = n && n.closest ? n.closest('.guard') : null;
      if (!g) return;
      // 손가락 click 만: pointerType 이 있으면 'touch' 일 때, 없으면(옛 브라우저) 키보드(detail 0)가 아닐 때 + 방금 닿은 손가락
      if (e.pointerType ? e.pointerType !== 'touch' : e.detail === 0) return;
      if (last.up && Date.now() - last.up > RECENT_MS) return;   // 손가락이 아직 닿아 있으면(up 0) 늘 검사
      // 누르는 동안의 .btn:active 이동(translateY 1px)은 빼고 본래 자리로 — 단추 아래 1px 을 누른 탭이 눌린 단추 안으로 들어오지 않게
      const r = g.getBoundingClientRect(), t = getComputedStyle(g).transform;
      let dx = 0, dy = 0;
      if (t && t !== 'none' && typeof DOMMatrixReadOnly === 'function') { const m = new DOMMatrixReadOnly(t); dx = m.e; dy = m.f; }
      r.x -= dx; r.y -= dy;
      if (last.x >= r.left - EDGE && last.x <= r.right + EDGE && last.y >= r.top - EDGE && last.y <= r.bottom + EDGE) return;
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    }
    function init() {
      if (typeof window === 'undefined') return;
      // window 의 capture 단계: document 의 TapTip·단추 onclick 보다 먼저
      window.addEventListener('touchstart', onTouchStart, { capture: true, passive: true });
      window.addEventListener('touchend', onTouchEnd, { capture: true, passive: true });
      window.addEventListener('touchcancel', onTouchEnd, { capture: true, passive: true });
      window.addEventListener('click', onClick, true);
    }
    return { init };
  })();

  function init(opts = {}) {
    if (opts.newMode === 'roll' || opts.newMode === 'battle') newMode = opts.newMode;
    initDesk();
    document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
    // Q85: 다음 날·귀환까지는 손가락 누름 사이 DAY_MS 를 둔다 (두 번 빠르게 누른 탭이 이틀을 넘기지 않게). 마우스·키보드는 그대로
    const DAY_MS = 200;
    let dayAt = -Infinity;
    const dayStep = (fn) => (e) => {
      if (modalOpen) return;
      if (e && e.detail === 0 && justClosed()) return;   // Q86: 창을 닫은 키가 이어서 다음 날을 누르지 않게 (키보드 click 은 detail 0)
      const t = performance.now();
      if (e && e.pointerType === 'touch' && t - dayAt < DAY_MS) return;
      dayAt = t; fn();
    };
    const advanceSeason=()=>{
      const unpaid=Game.yearTurns&&Game.seasonIndex()===3?Game.supplyLines().filter(l=>!l.paid):[];
      if(!unpaid.length)return Game.nextDay();
      confirmBox('미보급 전선 '+unpaid.map(l=>PROVINCES[l.p].name).join(', ')+'이 붕괴합니다. 의뢰 탭에서 보급할 수 있습니다. 그대로 새해를 맞을까요?',()=>Game.nextDay());
    };
    $('#next-day').addEventListener('click', dayStep(advanceSeason));
    const dlChip = $('#deadline-chip');   // Q79: 영입 과제 마감 임박 → 접수대의 그 대장 카드
    if (dlChip) dlChip.addEventListener('click', () => { if (!modalOpen && dlChip.dataset.cap && nav.captain) nav.captain(dlChip.dataset.cap); });
    $('#skip-day').addEventListener('click', dayStep(() => Game.skipToReturn()));
    $('#first-contract').addEventListener('click', (e) => { if (!modalOpen && !(e.detail === 0 && justClosed())) nav.jump('contracts', []); });   // Q67
    $('#menu-btn').addEventListener('click', openMenu);
    const hall=$('#guild-hall'), toggleHall=$('#toggle-hall');
    function showHall(visible) {
      hall.hidden=!visible;
      toggleHall.setAttribute('aria-expanded',String(visible));
      toggleHall.textContent=visible?'현황 접기 ▴':'길드 현황 ▾';
    }
    try { showHall(localStorage.getItem('guild-hall-folded')==='0'); } catch { showHall(false); }
    toggleHall.addEventListener('click',()=>{
      showHall(hall.hidden);
      try { localStorage.setItem('guild-hall-folded',hall.hidden?'1':'0'); } catch { /* session only */ }
    });
    $('#modal').addEventListener('click', (e) => {
      if (e.target.id === 'modal' && !$('#modal').dataset.sticky) closeModal();
    });
    hookResolve();
    TapTip.init();   // Q77
    TouchGuard.init();   // Q83
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Tab' && modalOpen) { trapTab(e); return; }
      if (e.key === 'Escape' && modalOpen && !$('#modal').dataset.sticky) closeModal();
      if (!modalOpen && !justClosed() && !e.isComposing &&
          !e.target?.closest?.('input, textarea, select, [contenteditable]') &&
          !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && /^[1-9]$/.test(e.key)) {
        // Keep the original number shortcuts independent of menu grouping.
        const dest = ['companies','contracts','map','factions','recruit','shop','facilities','history','log'][Number(e.key)-1];
        const button = document.querySelector('.tabs [data-tab="' + dest + '"]');
        if (button && !button.disabled) { e.preventDefault(); setTab(button.dataset.tab); }
        return;
      }
      // Q69: Space 로 다음 날은 초점이 어디에도 없을 때만. 방금 다시 그리기로 초점을 잃었다면(접기 머리·단추가 사라짐) 그 Space 는
      // 그 컨트롤을 다시 누르려던 것이므로 날을 넘기지 않는다 — 사람이 화면을 누르거나 Tab 으로 다른 곳을 고르면 풀린다
      if (e.key === ' ' && !modalOpen && e.target === document.body) {
        e.preventDefault();
        if (justClosed()) return;   // Q86: 방금 닫은 창의 키(또는 그때부터 누르고 있는 키의 반복)는 날짜를 넘기지 않는다
        if (focusDropped) { focusDropped = false; toast('화면이 다시 그려져 이번 Space로는 계절을 넘기지 않았습니다. 한 번 더 누르면 다음 계절입니다.'); return; }
        advanceSeason();
      }
    });
    document.addEventListener('keydown', (e) => { byKeyboard = true; keyHeld = { at: e.repeat ? keyHeld.at : performance.now(), repeat: !!e.repeat }; }, true);
    document.addEventListener('focusin', () => { focusDropped = false; });
    document.addEventListener('pointerdown', () => { byKeyboard = false; focusDropped = false; }, true);
    // Q69: 다른 탭이 같은 저장을 진행하면 알림 (js/main.js storage 이벤트 → Game.markTabStale). 이미 표시된 채로 왔으면 바로
    Game.onTabStale = showStaleTab;
    if (Game.tabStale) showStaleTab();
    // Q115: 저장 실패 띠 · 하루가 도중에 멈춘 알림 · 열지 못한 저장의 원문을 지키는 창 (js/game.js save·nextDay·rejectLoad)
    Game.onSaveState = syncSaveWarn;
    Game.onDayError = showDayError;
    syncSaveWarn();
    window.addEventListener('resize', () => { if (Game.saveErr) syncSaveWarn(); });
    if (Game.holdRaw != null) showHeldSave();
    const gi = $('#gold-icon'), rpi = $('#rep-icon');
    if (gi) gi.replaceChildren(icon('coin'));
    if (rpi) rpi.replaceChildren(icon('star'));
    const rp = $('#ready-pill');
    if (rp) rp.addEventListener('click', () => setTab(rp.dataset.targetTab || 'companies'));
    const tlb = $('#ticker-log-btn');
    if (tlb) tlb.addEventListener('click', () => setTab('log'));
    document.addEventListener('focusin', (e) => ensureVisibleBelowTopbar(e.target));
    window.addEventListener('resize', syncTopbarOffset);
    if (typeof ResizeObserver !== 'undefined' && $('.topbar')) {
      new ResizeObserver(syncTopbarOffset).observe($('.topbar'));
    }
    syncTopbarOffset();
    Game.onChange(render);
  }

  // Q68: 불러오지 못해 보관 칸에 옮겨 둔 옛 저장 (js/game.js rejectLoad) — 내려받기·지우기만. 형식이 다른 저장을 되살리는 기능은 없다 (주인 결정)
  function backupLabel(b) {
    const info = Game.rawSaveInfo(b.raw);
    if (!info) return '읽을 수 없는 저장';
    const parts = [];
    if (info.guild) parts.push(info.guild);
    if (info.day != null) parts.push(`${info.day}일차`);
    parts.push(info.version !== SAVE_VERSION ? `다른 저장 형식(${info.version == null ? '없음' : info.version})` : info.world !== 2 ? '옛 대륙' : '불러오지 못한 저장');
    return parts.join(' · ');
  }
  function downloadBackup(key) {
    const b = Game.saveBackups().find((x) => x.key === key);
    if (!b) { toast('보관한 옛 저장이 없습니다.'); return; }
    const day = (Game.rawSaveInfo(b.raw) || {}).day;
    saveFile(b.raw, `pixel-guild-old-save-${b.slot}${day != null ? `-d${day}` : ''}.json`);   // 보관한 원문 그대로 (다시 직렬화하지 않는다)
  }
  // 글을 파일로 내려받는다 (Q68 보관본 · Q115 지킨 원문·진행 사본)
  function saveFile(text, name) {
    try {
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const a = el('a', { href: url, download: name });
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      return true;
    } catch (e) { toast('파일을 만들지 못했습니다.'); }
  }
  function pickJson(show) {
    const input = el('input', { type: 'file', accept: '.json,application/json' });
    const owner = modalOpen ? $('#modal .modal-body').firstElementChild : null;
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      if (file.size > 8 * 1024 * 1024) return toast('파일이 너무 큽니다.');
      let raw;
      try { raw = await file.text(); } catch { return toast('파일을 읽지 못했습니다.'); }
      if (!staleLock && owner === (modalOpen ? $('#modal .modal-body').firstElementChild : null)) show(raw);
    };
    input.click();
  }

  function downloadProgress(suffix = '') {
    const raw = Game.exportSaveJson();
    if (!raw) return toast('받을 진행이 없습니다.');
    return saveFile(raw, 'pixel-guild-save-d' + Game.state.day + suffix + '.json');
  }

  function importDialog(title, details, actions, error) {
    actions.append(el('button', { class: 'btn', text: '취소', onclick: closeModal }));
    openModal(el('div', { class: 'file-dialog' }, el('h2', { text: title }), details, error, actions));
  }

  function previewSave(raw) {
    const info = Game.rawSaveInfo(raw);
    const before = el('input', { type: 'checkbox', checked: true });
    const error = el('p', { class: 'bad', role: 'alert' });
    const submit = armButton({ class: 'btn guard' }, '불러와서 덮어쓰기', '한 번 더 누르면 지금 진행이 바뀝니다', () => {
      if (s && before.checked && !downloadProgress('-before-import')) return;
      Battle.stop();
      const res = Game.importSaveJson(raw);
      if (!res.ok) {
        error.textContent = res.reason;
        return toast(res.reason);
      }
      try {
        sessionStorage.setItem('pixel-guild-import-note', JSON.stringify({ day: res.day, guild: res.guild }));
      } catch { /* The save is already committed. */ }
      location.reload();
    }, 'danger');
    const s = Game.state;
    importDialog('저장 파일 불러오기', [
      el('dl', { class: 'file-compare' },
        el('dt', { text: '불러올 파일' }), el('dd', { text: info?.day != null ? (info.guild || '길드') + ' · ' + info.day + '일차' : '알 수 없는 파일' }),
        el('dt', { text: '지금 진행' }), el('dd', { text: s ? s.guildName + ' · ' + s.day + '일차' : '없음' })),
      s && el('label', {}, before, ' 덮어쓰기 전에 지금 진행을 파일로 받기'),
    ], el('div', { class: 'modal-actions wrap' }, submit), error);
  }

  function previewCodex(raw) {
    const error = el('p', { class: 'bad', role: 'alert' });
    const actions = el('div', { class: 'modal-actions wrap' });
    const merge = el('input', { type: 'radio', name: 'book-mode', checked: true, onchange: switchMode });
    const replace = el('input', { type: 'radio', name: 'book-mode', onchange: switchMode });
    function apply(mode) {
      const res = RunCodex.importJson(raw, { mode });
      if (!res.ok) {
        error.textContent = res.code === 'local'
          ? '이 기기 도감을 읽지 못해 합치지 않았습니다. 먼저 ‘도감 받기’로 남겨 두고 덮어쓰기를 고르세요.' : res.reason;
        return toast(error.textContent);
      }
      closeModal(); // renders the active tab again
      toast('도감을 불러왔습니다 — 지난 판 ' + res.runs + ' · 훈장 ' + res.medals);
    }
    function switchMode() {
      const submit = merge.checked
        ? el('button', { class: 'btn primary', text: '합치기', onclick: () => apply('merge') })
        : armButton({ class: 'btn guard' }, '덮어쓰기', '한 번 더 누르면 도감이 바뀝니다', () => apply('replace'), 'danger');
      if (actions.firstChild) actions.firstChild.replaceWith(submit);
      else actions.append(submit);
    }
    switchMode();
    importDialog('도감 불러오기', [
      el('label', {}, merge, ' 합치기 (권장)'),
      el('p', { class: 'small muted', text: '지난 판은 최근 30판까지, 발견한 이름과 훈장은 모두 남습니다.' }),
      el('label', {}, replace, ' 덮어쓰기'),
      el('p', { class: 'small muted', text: '이 기기에만 있던 도감 기록은 사라집니다.' }),
    ], actions, error);
  }

  function codexTools() {
    return el('div', { class: 'file-tools' },
      el('button', { class: 'btn small', text: '도감 받기', onclick: () => {
        const now = new Date();
        const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('');
        const raw = RunCodex.exportJson({ preserveDamaged: true });
        if (raw == null) return toast('이 기기 도감을 읽지 못했습니다.');
        saveFile(raw, 'pixel-guild-codex-' + date + '.json');
      } }),
      el('button', { class: 'btn small', text: '도감 불러오기…', onclick: () => pickJson(previewCodex) }));
  }

  function saveFileRows() {
    const blocked = Game.dayBusy || Game.dayBroken || Game.holdRaw != null || Game.tabStale || (Game.tabGuard && Game.tabChanged());
    return el('section', {},
      el('h3', { text: '저장 파일' }),
      el('p', { class: 'small muted', text: '지금 진행과 여러 판에 걸친 도감은 따로 받습니다.' }),
      el('div', { class: 'file-tools' },
        el('button', { class: 'btn small', text: '저장 파일 받기', onclick: () => downloadProgress() }),
        el('button', { class: 'btn small', text: '저장 파일 불러오기…', disabled: blocked,
          title: blocked ? '지금은 현재 진행 상황을 덮어쓸 수 없습니다.' : null, onclick: () => pickJson(previewSave) })),
      el('h3', { text: '회차 도감·훈장' }), codexTools());
  }

  function backupRows() {
    const list = Game.saveBackups();
    if (!list.length) return null;
    return el('div', { class: 'save-backups' },
      el('h3', { text: '보관한 옛 저장' }),
      el('p', { class: 'small muted', text: '불러오지 못한 옛 저장을 이 기기에 따로 보관하고 있습니다. 이 게임에서는 이어 할 수 없고, 파일로 받아 둘 수 있습니다.' }),
      list.map((b) => el('div', { class: 'save-backup' },
        el('div', { class: 'small', text: `${list.length > 1 ? `${b.slot}. ` : ''}${backupLabel(b)}` }),
        el('div', { class: 'row-inline' },
          el('button', { class: 'btn small', type: 'button', text: '보관한 옛 저장 내려받기', onclick: () => downloadBackup(b.key) }),
          el('button', { class: 'btn small danger guard', type: 'button', text: '보관한 옛 저장 지우기', onclick: () => confirmBox(
            '보관한 옛 저장을 지울까요? 지운 저장은 되돌릴 수 없습니다. 필요하면 먼저 내려받아 두세요.',
            () => { toast(Game.dropBackup(b.key) ? '보관한 옛 저장을 지웠습니다.' : '지우지 못했습니다.'); }) })))));
  }

  // L6: 도움말 글을 줄(문장 묶음)마다 나눠 <br> 로 잇는다 — 글은 글자 마디로만 넣는다 (innerHTML 없음). 메뉴 「플레이 방법」·접수대 머리글이 같이 쓴다
  const brLines = (lines) => lines.filter((t) => t).flatMap((t, i) => (i ? [el('br'), t] : [t]));
  // Q73: 영입 자리 (한 번에 한 대장 — js/captains.js capQueue) 줄. 기다리는 대장의 기한은 처음 이룬 날에 멈춘다 (cs.wait). 기본 판·스카우팅 판, 메뉴·접수대 「용병대장」 머리글 모두
  // L10 C4: 자리가 빈 날(합류·떠남 — capFreeDay)은 새 방문 없이 다음 날, 기다린 순서대로 (capQueue)
  const CAP_SLOT_HELP = ['한 번에 한 대장만 영입을 진행합니다.', '조건을 채운 대장은 앞 대장의 영입이 끝난 다음 날부터 차례대로 찾아옵니다. 기다리는 동안 기한은 멈춥니다.'];
  // Q73: 기본 판(영입 의뢰)의 대장 줄 — 스카우팅 판에서 영입 시험·영입 이야기를 끈 판도 같은 길 (js/captains.js capVisit)
  // CR: 대장 소문 판 (s.capRumor — js/captains.js capRumorStep·capRumorRoll·capContact): 숨은 과제 → 조건을 채운 날 굳음 → 다음 날부터 소문(소재지) → 그 영지(막혔으면 같은 지역 · 지역 전체가 막혔으면 이웃 지역) 지부 → 다음 날 방문.
  //   한 대장씩 줄도 소문 판 글 (영입 중·차례가 있으면 새 소문이 나지 않는다 — capRumorSlot). 소문 전 대장은 접수대에 수만 (주인 12-09 결정 2)
  const CAP_RUMOR_HELP = ['길드 등급이 오르면 그 시기의 이름난 용병대장들이 길드를 지켜보기 시작합니다. 접수대에서 시기별 「소문 발동 조건」을 펼치면 대장별 목표와 진행 상황을 볼 수 있습니다.',
    '길드가 어떤 대장의 영입 과제를 모두 채우면 그날 과제가 굳습니다(그 뒤로는 기한이 지나거나 금화를 써도 그대로). 다음 해부터 그 대장이 어디에 머무는지 소문이 들려올 수 있습니다.',
    '소문이 들리면 그 영지에 길드 지부를 여세요(이미 지부나 본거지가 있으면 그대로 됩니다). 그 영지가 아직 길드 등급에 닿지 않았으면 먼저 등급을 올려야 합니다(이때는 다른 지부로 대신할 수 없음). 연락이 닿으면 영입 자리가 비어 있을 땐 다음 날, 아니면 차례대로 그 대장이 찾아옵니다.',
    '그 영지에 지부를 세울 수 없는 동안(소유 세력 평판 0 미만·전면전·재앙)은 같은 지역의 다른 지부나 본거지도 됩니다. 그 지역 어디에도 지부를 세울 수 없으면 이웃 지역의 지부도 되고, 이웃 지역까지 모두 막혀 있으면 길드 본거지로 연락이 닿습니다.'];
  const CAP_RUMOR_SLOT_HELP = ['한 번에 한 대장만 영입을 진행합니다.', '영입 중인 대장이나 차례를 기다리는 대장이 있는 동안에는 새 소문이 나지 않습니다. 연락이 닿은 대장은 앞 대장의 영입이 끝난 다음 날부터 차례대로 찾아옵니다.'];
  const capSlotHelp = () => (Game.capRumorOn() ? CAP_RUMOR_SLOT_HELP : CAP_SLOT_HELP);
  const capBasicHelp = () => (Game.capRumorOn() ? [...CAP_RUMOR_HELP, '찾아온 대장의 영입 의뢰를 완수하면 합류합니다.', ...CAP_RUMOR_SLOT_HELP]
    : ['용병대장은 영입 과제의 조건을 모두 동시에 충족하면 찾아옵니다. 그 뒤 영입 의뢰를 완수하면 합류합니다.', ...CAP_SLOT_HELP]);
  // L6: 영입 시험의 넓힘 (SCOUT_RULES.capEvent.relax — 단계가 열린 뒤 relax 일, 귀환일로 봄 · js/captains.js capTrialFits). null 이거나 match 'any' 면 넓힘이 없다
  const capRelaxDays = () => { const E = SCOUT_RULES.capEvent; return E.relax != null && (E.match || 'regionOrType') !== 'any' ? E.relax : null; };
  // L6: 마지막 시험의 ★ 조건 (출격 때 굳힌 길드 기준 ★ + test.star). test.noDown 은 전투 결과 조건이라 scoutHelpText 의 따로 줄
  const capLastStar = () => { const t = SCOUT_RULES.capEvent.test || {}; return `길드 기준 ★${t.star ? `+${t.star}` : ''} 이상`; };
  // L10 T5: 합류 시점 — 마지막 시험을 통과한 날 (capTrialDaily tClr), 입단 준비금이 남았거나(feePaid) 맞수 갈림길(capTrialClear hold)이면 그 뒤. 준비금은 판에 0 이 아닌 값이 있을 때만 적는다
  const capJoinWhen = () => { const fee = Object.values(SCOUT_RULES.capEvent.fee || {}).some((v) => v > 0);
    return `마지막 시험을 통과한 날 합류합니다(${fee ? '준비금·' : ''}맞수 갈림길이 있으면 그 뒤).`; };
  // L6: 후반 영입 과제 대장의 마지막 시험 승리 수 (need.late[1]) — 다른 시험이 모두 1건이 아니면 괄호를 뺀다, 1건이면 줄을 뺀다
  function capNeedLine() {
    const need = SCOUT_RULES.capEvent.need || {}, late = need.late || need.mid1 || [1, 1];
    if (!(late[1] > 1)) return null;
    const ones = late[0] === 1 && Object.entries(need).every(([k, v]) => k === 'late' || (v[0] === 1 && v[1] === 1));
    return `후반 영입 과제 대장의 마지막 시험은 승리 ${late[1]}건이 필요합니다${ones ? '(다른 시험은 1건)' : ''}.`;
  }
  // Q69: 메뉴 「플레이 방법」의 스카우팅 판 줄 [지원자, 대장] (줄마다 문장 배열). 대장 줄은 그 판의 영입 방식(영입 시험 / 영입 이야기 / 영입 의뢰)에 맞춘다
  // L6: 영입 시험 규칙은 js/captains.js capTrialFits (보통 의뢰·출격일·★·맞음·넓힘) · capTrialHit (넓힌 시험 1 은 칩 없음) · capTrialClear/capTrialPass (갈림길·시험 받기) 그대로
  function scoutHelpText() {
    const recruit = ['스카우팅 판에서는 지원자가 매년 정산 때 접수대에 찾아옵니다.', '「다시 수소문」으로 신병을, 「숙련병 스카우트」로 며칠 뒤 숙련 지원자를 더 부를 수 있습니다.',
      '지원자의 성장률은 범위(띠)로, 숨은 특성은 「?」로 보입니다. 뒷조사하면 드러납니다.', '지원자는 정해진 날까지만 머뭅니다.'];
    // L10 C4: 소문 대장 — 조건 충족(cs.ready) 뒤 스카우트가 찾아야(cs.found) 차례에 선다. 찾기 전에 조건이 깨지면 충족일·보장 셈을 지운다 (capScoutUnready)
    // CR: 소문 판은 모든 대장이 소문 → 지부 (스카우트 보고서는 소문을 앞당길 뿐 — js/scout.js capRumorScoutRoll). 넷 특례 글은 끈 판만
    const rumor = Game.capRumorOn() ? [...CAP_RUMOR_HELP, '스카우트 보고서(주간 목록·숙련병 스카우트·대륙 수배)가 대장의 소문을 더 일찍 물어 오기도 합니다.']
      : ['용병대장은 영입 과제의 조건을 모두 동시에 충족하면 찾아옵니다.', '소문 대장은 조건을 채운 뒤 스카우트가 소문을 찾아야 찾아옵니다. 찾기 전에 조건이 깨지면 다시 채워야 합니다(보장 셈도 처음부터).'];
    const relax = capRelaxDays(), star = capLastStar();
    const cap = Game.capTrialOn()
      ? [...rumor, '찾아온 대장은 영입 시험을 냅니다. 시험 조건에 맞는 보통 의뢰에는 게시판에 「시험」 표시가 붙습니다.',
        `그 의뢰에서 이겨 시험에 필요한 승리 수를 채우면 다음 시험으로 넘어갑니다. ${capJoinWhen()}`,   // L10 T5 · D51 B4: 승리 수(need)를 채워야 넘어감 (js/captains.js — 모자라면 진척만)
        ...(relax != null ? [`시험은 그 단계가 열린 지 ${relax}일이 지나면 넓혀져 지역·종류 제한이 풀립니다. 넓혀졌는지는 용병단이 돌아온 날로 봅니다.`,
          '마지막 시험 앞의 시험이 넓혀지면 어느 보통 의뢰든 셉니다. 이때는 게시판에 「시험」 표시가 붙지 않습니다.',
          `마지막 시험은 넓혀져도 ${star}인 보통 의뢰만 셉니다. 셀 수 있는 의뢰에는 「시험」 표시가 붙습니다.`]
          : [`마지막 시험은 ${star}인 보통 의뢰만 셉니다.`]),
        '길드 기준 ★ 값은 출격한 날에 정해집니다.',   // L14: refStar 는 출격 때 굳힌 값 (js/captains.js capTrialFits). ★ 바로 뒤에 조사를 붙이지 않는다
        (SCOUT_RULES.capEvent.test || {}).noDown ? '마지막 시험은 한 명도 쓰러지지 않고 이겨야 셉니다.' : null,
        '시험마다 그 시험이 열린 날부터 보낸 출격만 셉니다.', capNeedLine(),
        '맞수 대장이 함께 시험 중이거나 차례를 기다리면 접수대의 갈림길에서 한 명을 고릅니다.',
        '마지막 시험을 통과했을 때 차례를 기다리는 맞수가 있으면 다른 길도 있습니다.', '그 대장을 맞이하는 대신 보내고 맞수의 시험을 받을 수 있습니다. 보낸 대장은 떠나고, 맞수는 바로 합류하지 않고 첫 시험부터 치릅니다.',   // L10 C5
        ...capSlotHelp()]
      : Game.capEventOn() ? [...rumor, '그 뒤 며칠에 걸친 영입 이야기 끝에 합류합니다(출격 없음).', '맞수 대장이 함께 이야기 중이면 접수대의 갈림길에서 한 명만 맞이합니다.', ...capSlotHelp()]
      : capBasicHelp();
    return [recruit, cap];
  }
  // L6: 접수대 「용병대장」 머리글 (메뉴 대장 줄보다 짧게 — ★·승리 수·출격일은 대장 카드(capTrialText·n/n)와 게시판 칩이 보여 준다)
  function capDeskHelp() {
    const head = Game.capRumorOn()   // CR: 소문 판 — 숨은 과제 → 소문(소재지) → 지부 → 다음 날 방문
      ? ['대장은 고유 직업·높은 성장률·지휘 스킬을 지닌 단 한 명뿐인 인물입니다.', '소문이 나기 전의 대장은 수만 보입니다. 길드가 그 대장의 영입 과제를 채우면 어디에 머무는지 소문이 들려옵니다.',
        '소문이 들리면 그 영지에 길드 지부를 여세요(아직 등급이 닿지 않은 영지면 등급부터) — 영입 자리가 비어 있으면 다음 날, 아니면 차례대로 찾아옵니다. 그 영지가 막혀 있으면 같은 지역의 지부·본거지도, 지역 전체가 막혀 있으면 이웃 지역의 지부도 됩니다.',
        Game.state.scoutRule ? '스카우트 보고서가 소문을 더 일찍 물어 오기도 합니다.' : null]
      : ['대장은 고유 직업·높은 성장률·지휘 스킬을 지닌 단 한 명뿐인 인물입니다.', '대장마다 영입 과제가 있고, 조건을 모두 동시에 충족하면 찾아옵니다.',
        Game.state.scoutRule ? '소문 대장은 조건을 채운 뒤 스카우트가 소문을 찾아야 찾아옵니다.' : null];   // L10 C4 (brLines 가 null 을 거른다)
    if (Game.capTrialOn()) {
      const relax = capRelaxDays();
      return [...head, '찾아온 대장은 영입 시험을 냅니다.', `시험 조건에 맞는 보통 의뢰에서 이겨 필요한 승리 수(대장 카드의 「성공 1/2건」 같은 표시)를 채우면 다음 시험으로 넘어갑니다. ${capJoinWhen()}`,   // L10 T5 · D51 B4
        relax != null ? `시험은 그 단계가 열린 지 ${relax}일이 지나면 넓혀져 지역·종류 제한이 풀립니다.` : null,
        '맞수가 함께 시험 중이거나 차례를 기다리면 갈림길에서 한 명을 고릅니다.', '차례를 기다리는 맞수가 있으면 통과한 대장을 보내고 맞수의 시험을 받을 수도 있습니다(바로 합류하지 않음).',   // L10 C5
        ...capSlotHelp()];
    }
    return [...head, Game.capEventOn() ? '그 뒤 며칠에 걸쳐 영입 이야기가 이어지고 합류합니다(출격 없음).' : '그 뒤 영입 의뢰를 완수하면 합류합니다.', ...capSlotHelp()];
  }

  // Q79: 처음 보는 말 한 줄씩 — 「플레이 방법」 끝의 「용어」와, 화면에서 처음 나오는 자리(결속도: 용병단 카드·출격 창, 장악도: 의뢰 카드 칩)의 title 이 같은 글
  // 결속도: js/company.js cohesionMul (0.9 + 결속도 × 0.002 — 직속 단원 능력치) · js/contract.js 귀환 (+5 승 / +2 패 / 전사 1명 −20) · assign (싸워 본 용병단에 새 얼굴 −6) · leaveCompany (빠지면 −8, 길드를 떠나면 −10)
  // 장악도: js/faction.js changeControl (0 이 되면 전쟁 중인 공격 세력에게 넘어감, 아니면 5 로 버팀. 수비 세력 끈기·명소 방어가 깎임을 줄이고, 지키는 수도는 결전 없이 넘어가지 않는다)
  //         js/contract.js 의뢰 효과 (음수: 영지 주인이 대상 세력일 때, 양수: 영지 주인이 의뢰주일 때)
  // 피로: js/game.js marchFatigue (10 + 7 × 소요일, 의무실이 줄임) · nextDay (집에서 하루 15 + 여관, 다친 단원 10, + 의무실) · fatigueState (50 피곤 ×0.9, 80 탈진 ×0.75) ·
  //       js/contract.js 탈진 단원 부상 확률 ×1.5 (옛 확률 판정만 — 전투 판정 부상에는 피로 항이 없다) · js/ui-tabs.js defaultDispatchMembers (탈진은 자동 선택에서 빠짐)
  // 성장률: js/game.js gvMul (60 = ×1.0, 100 = ×1.3) — 레벨업 성장(aptMul)과 첫 능력치(aptBaseMul, 약하게)·몸값(gvGrade) · 자질(v1): UNIT_RULES.apt
  // L14: 결속도·피로의 배율이 무엇에 곱해지나 — 전투 판정은 전투 체력·공격 (방어는 그대로, js/stats.js sheet), 확률 판정은 판정 전력 (js/game.js power·ownCompanyPower)
  const condWhat = (battle) => (battle ? '전투 체력·공격' : '판정 전력');
  // D51 B2: 「7일 넘게 쉬면 −2」의 예외 (js/game.js nextDay calm): 여관 calmAt 단계 이상 · 숙련 이상 관리인(스태프 판) · 용병단에 들지 않은 대장
  const moraleCalm = () => {
    const at = Game.facT().dorm.calmAt, keeper = Game.staffOn() && Game.staffLive('keeper');
    const by = [at != null ? `${FACILITIES.dorm.name} ${at}단계 이상일 때` : null, keeper ? `숙련 이상 ${STAFF_ROLES.keeper.name}${josa(STAFF_ROLES.keeper.name, '이', '가')} 있을 때` : null];
    return `예외는 ${[...by, '용병단에 들지 않은 대장'].filter(Boolean).join(', ')}입니다.`;
  };
  const GLOSS = {
    staff: '시설에 붙는 길드 스태프입니다. 시설을 지으면 자리가 열리고, 접수대 보고서에서 찾아 고용합니다. 주급을 받으며, 정산 때 못 받으면 먼저 떠납니다.',
    merit: '대장마다 붙는 공적 단(1~4단)입니다. 단이 높을수록 영입 과제가 어렵고, 합류할 때 더 큰 보상을 가져옵니다.',
    refine: '장비 능력치를 한 단계씩 올립니다. 비용은 단계마다 커지고 상한이 있습니다.',
    // L14: 전사 −20 은 귀환 정산의 결속도 (js/contract.js) — 전사한 단원이 빠지는 −10 (leaveCompany) 은 따로. 비서(스태프 판)는 새 얼굴 손실을 줄인다
    cohesion: (battle) => `용병단이 손발을 맞춘 정도입니다. 직속 단원의 ${condWhat(battle)}에 ×0.9(0)~×1.1(100)이 곱해집니다(50이면 그대로${battle ? ', 방어는 그대로' : ''}). 출격하고 돌아오면 오르고(이기면 +5, 져도 +2), 전사자가 나오면 1명당 −20(단원이 빠지는 손실은 따로) 크게 떨어집니다. 단원이 빠지거나 싸워 본 용병단에 새 얼굴이 들어와도 조금 떨어집니다${Game.staffOn() ? '(새 얼굴 손실은 비서가 줄여 줌)' : ''}.`,
    // L14: 넘어가는 조건과 예외 (js/faction.js changeControl·isGuardedCapital·scourgeFull, js/contract.js 후원은 공격 세력 없이 5에서 버팀)
    // L22: 수도 보호(isGuardedCapital)는 재앙 공격자에게는 없다 (!isCalamity(attacker))
    // D51 C2: 카드 숫자는 기본 효과 — 실제 증감은 그날 주인·0~100 상하한·방어 보정(공격 세력이 있을 때 깎임에만, js/faction.js changeControl)으로 달라진다. 작전 후원 카드 칩은 이미 방어를 넣은 값 (js/contract.js sponsorControlPreview)
    control: () => `영지를 쥔 세력의 지배력입니다. 의뢰 카드의 「장악도 −12」·「+20」은 이겼을 때의 기본 효과입니다. 「−」는 그때 그 영지가 대상 세력의 땅일 때, 「+」는 의뢰주 세력의 땅일 때만 듭니다. 이미 높으면 덜 오르고(최대 100), 세력·명소에 따라 덜 깎이기도 합니다. 작전 후원 카드의 숫자는 이를 넣어 지금 장악도로 셈한 값입니다. 0이 되면 영지는 그 주인과 전쟁 중인 공격 세력에게 넘어갑니다. 공격 세력이 없거나 전쟁 중이 아니면 5에서 버팁니다. 패권 세력(전면전 상대 포함)의 수도는 결전 없이 넘어가지 않고(재앙에는 이 보호가 없고, 반란 중에는 반군과 그 세력의 전쟁 상대에게도 풀립니다), 작전 후원으로는 영지를 빼앗을 수 없으며, 재해는 영지를 ${Game.regionalLimit()}곳까지만 차지합니다.`,
    // L14: 아군 부대 수는 보낸 용병단을 포함한 한도 (js/muster.js groupsN) — 지원 부대를 그만큼 보장하지 않는다. 사천왕 결전(kingsSpec)은 지원 부대 없음
    companies: (battle) => `직속 용병단은 길드 단원으로 꾸린 용병단입니다(사무실을 증축하면 더 둘 수 있음). 외부 용병단은 4주 계약으로 빌리는 용병단으로, 계약금·주간 유지비를 내고 의뢰 보상의 몫을 떼어 줍니다.${battle ? ` 아군은 보낸 용병단을 포함해 보통 2부대(★5 이상·결전·보스 토벌은 3부대)까지 서고, 남은 자리에 의뢰주 세력 병사(중립 의뢰는 마을 자경단)가 지원 부대로 섭니다. 의뢰주 세력의 영웅이 함께 싸우는 의뢰(편승)에서는 영웅이 그 지원 부대를 이끌고, 명소의 원군만 자리를 채웠으면 영웅 부대가 따로 한 부대 더 서서 최대 3부대까지 됩니다.${Game.yearTurns && Game.kingsFinal() ? ' 사천왕전은 30인, 수장전은 50인입니다. 수장전에는 생존 세력의 장군들이 합류합니다.' : Game.kingsFinal() ? ' 사천왕과 맞서는 최종 결전에는 지원 부대가 없습니다.' : ''}` : ''}`,
    aide: '부관은 용병단의 둘째 자리입니다. 일반 단원도 5회 출격 후 상세 화면에서 정식 부관으로 임명할 수 있습니다. 총 12회 출격과 정식 부관 출격 5회를 채우면 대장으로 승진할 수 있습니다. 일반 단원 출신 정식 부관과 대장은 은퇴·전사한 같은 직업 계열의 고유직업을 하나 계승할 수 있습니다. 「대원 3/3」은 대장·부관을 뺀 대원 칸만 셉니다.',
    // L14: 여관은 다치지 않은 단원만 (js/game.js nextDay), 의무실 피로 회복·출격 피로 감면은 새 시설 규칙 판만 (facT().infirmary.rest·march), 관리인·의무관은 스태프 판만.
    //       탈진 자동 제외의 예외: 전투 판정에서 그 이야기 의뢰의 영웅 (js/ui-tabs.js defaultDispatchMembers)
    fatigue: (battle) => {
      const I = Game.facT().infirmary, staff = Game.staffOn();
      const cut = [I.march ? '의무실' : null, staff ? '의무관' : null].filter(Boolean).join('·');
      const hurt = [I.rest ? '의무실' : null, staff ? '관리인' : null].filter(Boolean).join('·');
      // L14: 의무실·관리인 회복은 다치지 않은 단원도 받는다 (js/game.js dailyRest·nextDay homeRest) — 두 갈래에 같은 목록
      return `괴물·치안 의뢰는 출격 피로 5, 그 외에는 10 + 7×소요 계절 수(가을 −2, 겨울 +2)만큼 쌓이고${cut ? `(${cut}이 줄여 줌)` : ''}, 집에서 쉬면 연간 기본 15를 봄·여름·가을·겨울에 5:3:4:4 비율로 나누어 회복합니다(여관${hurt ? `·${hurt}` : ''}이 늘려 줌). 다친 단원은 연간 기본 10이고 여관 효과를 받지 않습니다${hurt ? `(${hurt} 효과는 다친 단원도 받음)` : ''}. 시설을 더한 회복량에 특성에 따라 배율이 붙습니다. 50 이상 「피곤」은 ${condWhat(battle)} ×0.9, 80 이상 「탈진」은 ×0.75${battle ? '' : '에 다칠 확률이 1.5배'}이고 출격 준비에서 자동으로 빠집니다${battle ? '(이야기 의뢰의 주인공 영웅은 빼지 않음)' : ''}. 직접 고르면 보낼 수 있습니다.`;
    },
    // L14: 지원자 성장률은 대개 띠로 보이지만 뒷조사했거나 띠가 한 등급이면 그 등급 (Game.prospectBand)
    growth: (scout) => `레벨이 오를 때 능력치가 느는 폭의 배율입니다(60 = ×1.0, 100 = ×1.3). 첫 능력치에도 조금 곱해지고 몸값을 정합니다.${scout ? ' 스카우팅 판의 지원자는 뒷조사 전에는 성장률을 대개 범위(띠)로 보여 줍니다. 띠가 한 등급이면 그 등급입니다.' : ''}`,
    apt: '기초 능력치와 성장에 ×0.8~×1.25가 곱해집니다(C = ×1.0).',
    // CR: js/captains.js capRumorFound·capContact · js/faction.js buildBranch (지부 효과: 그 영지 의뢰 +10% — 영입 의뢰 제외 · 새 의뢰 소요 −1일 · 게시 잦음)
    // MOR 8: 단원마다의 0~100 값(m.morale — 코드·저장 이름 그대로)의 화면 이름은 「의욕」 (주인 결정 12-09 5). js/game.js moraleState(구간·배율)·changeMorale,
    //  js/contract.js 귀환(대성공 +6 · 성공 +2 · 실패 −6 · 대실패 −12, 질서 있게 물러나면 ×0.5), weeklyPayday(다 받은 정산 +3, 15 이하 이탈), feast(+15), nextDay(7일 넘게 쉬면 −2/일)
    morale: (battle) => `단원 개인의 상태(마음가짐, 0~100)입니다. 편 전체가 버티는 정도인 전투 안의 「전투 사기」와는 다른 값입니다. 80 이상 「의욕적」은 ${condWhat(battle)} ×1.1, 45 미만 「불만」은 ×0.92, 25 미만 「절망」은 ×0.8입니다. 의뢰에 이기면 오르고 지면 떨어지며${battle ? '(질서 있게 물러나면 절반만)' : ''}, 주급을 다 받은 정산 날 기본 +3${Game.staffOn() ? '(관리인 덤은 따로)' : ''}, 연회 기본 +15입니다(특성에 따라 폭이 다름). 의뢰에 나가지 않고 7일 넘게 지내면 하루 기본 −2씩 떨어집니다. ${moraleCalm()} 15 이하인 단원은 집에 있으면 정산 날 떠날 수 있습니다.`,
    // MOR 8: 전투 사기 게이지 (js/morale.js — 사기 규칙을 켠 판의 전투). 예측은 없다 (주인 결정 12-09 6) — 출격 창·의뢰 카드에는 보이지 않는다
    //  12-10 주인 「대장이 쓰러지는 걸 결정적이지 않게」: 부관이 지휘를 이음(RALLY)·대리 지휘(ACT)·많은 지원군 몫 줄임(AUX) — 손잡이가 꺼져 있으면 그 문장은 빠진다
    battleMorale: (battle) => { const M = Stats.MOR, rl = M.RALLY && M.RALLY[0] > 0 ? M.RALLY : null; return '편 전체가 버티는 정도입니다(전투 안에서 두 편이 하나씩 가진 0~100 값 — 단원 개인의 「의욕」과는 다른 값). 체력과는 따로, 사건으로만 움직입니다. ' +
      `아군이 쓰러지면 떨어지고(처치를 많이 한 적에게 쓰러질수록 크게${M.AUX > 0 ? ', 지원 부대(마을 자경단 포함)가 용병단보다 무거우면(지원 부대원과 빈자리를 채운 수습은 한 명을 단원의 절반으로 셈) 지원 부대 몫은 줄여서' : ''}), 보스나 적 우두머리가 쓰러지면 크게 흔들리며, 몇몇 기술과 특성이 올리거나 막아 줍니다. ` +
      `우리 대장이 쓰러져도 그것만으로 승부가 갈리지는 않습니다 — 부관이 서 있으면 부관이 지휘를 이어 대장 충격이 없고 대장이 쓰러진 몫도 절반만 떨어지며${rl ? `(부관이 서 있는 동안 ${rl[1]}초까지 사기가 ${rl[0]} 밑으로 더 떨어지지 않음${rl[2] ? ', 더 낮았으면 그만큼 올림' : ` · 이미 ${rl[0]}보다 낮으면 올리지 않고 그 값을 지킴, 0이면 0.5초 버티기도 그대로`})` : ''}, 부관이 없으면 조금 더 흔들립니다. ` +
      `20 이하면 「흔들림」이고, 0이 되어 0.5초를 버티지 못하면 그 편이 물러납니다. ${M.ACT ? '아군은 용병단 단원이 한 명이라도 서 있으면(대장·부관이 쓰러졌으면 남은 단원이 대신 지휘) 질서 있는 「후퇴」입니다. 빈자리를 채운 수습은 단원이 모두 쓰러지면 질서 있게 물러나고, 지휘할 사람 없는 지원 부대만 남으면 「패주」입니다. 적은 겁 있는 우두머리·부관이 남아 있으면 「후퇴」, 없으면 「패주」입니다(보스는 지휘하지 않음).' : '지휘할 사람(대장·부관)이 남아 있으면 질서 있는 「후퇴」, 없으면 「패주」입니다.'} ` +
      '보스와 언데드·슬라임은 겁이 없어 사기로 물러나지 않고, 머릿수를 잃으면 「무너짐」입니다. 호위·방어 의뢰는 90초를 버텨도 승리합니다. 그 밖의 전투에는 시간 제한이 없습니다. 양측 모두 90초 동안 전력 손실 없이 교착되면 전투원들이 점차 탈진해 체력을 잃습니다. ' +
      `${battle ? '' : '이 판은 의뢰 결과를 굴림이 정하고, 전투 보기만 이 규칙으로 보여 줍니다. '}전투 화면 머리띠와 결과 보고에서만 보입니다.`; },
    // L22: 연락은 그 영지의 지부·본거지, 막힌 동안은 같은 지역·이웃 지역·본거지 (js/captains.js capContact·capShutWay) — 방문은 자리가 비면 다음 날, 아니면 차례대로 (capComeWhen).
    //  지부 보수 ×1.1 은 소문 판의 영입 의뢰·「속삭임 끊기」에는 없다 (js/contract.js noBranchPay — js/captains.js·js/faction.js)
    capRumor: '대장 소문은 영입 과제를 채운 대장이 어느 영지에 머무는지 알려 주는 소식입니다. 그 영지에 길드 지부(지도 탭의 영지 칸)를 열거나(아직 등급이 닿지 않은 영지는 등급부터) 지도에 안내된 다른 지부·본거지로 연락하면, 영입 자리가 비어 있을 땐 다음 날, 아니면 차례대로 그 대장이 찾아옵니다. 지부는 그 뒤에도 남아 그 영지 의뢰를 늘리고 금화 보수를 올립니다(대장 영입 의뢰·「속삭임 끊기」는 빼고).',
  };
  // 화면 첫 자리의 title (터치는 TapTip 으로 탭해 읽는다)
  const glossTip = (k) => (k === 'cohesion' ? `결속도(0~100): ${GLOSS.cohesion(Game.battleMode())}` : k === 'control' ? `장악도(0~100): ${GLOSS.control()}`
    : k === 'fatigue' ? `피로(0~100): ${GLOSS.fatigue(Game.battleMode())}` : k === 'morale' ? `의욕(0~100): ${GLOSS.morale(Game.battleMode())}` : ['staff', 'merit', 'refine'].includes(k) ? GLOSS[k] : '');
  // Q82: 눌러 고르는/여는 카드 안의 풀이는 탭하면 카드가 동작하므로, 처음 하는 사람에게 중요한 풀이는 옆에 작은 「?」 를 따로 붙인다.
  // 「?」 를 누르면 말풍선만 열린다 (TapTip — 카드는 동작하지 않음). 보이는 동그라미 20px · 누르는 자리 32px (css .tip-q).
  // Q86: 키보드로도 읽게 진짜 단추 — Tab 으로 닿고 Enter/Space 로 같은 말풍선을 열고 닫는다(TapTip: aria-expanded·aria-describedby),
  //  Esc 로 닫으면 초점은 이 단추에 남고, 초점이 떠나면 닫힌다. 이름은 짧게(aria-label), 풀이 글은 title(설명)로.
  //  둘러싼 카드(출격 라디오)의 Enter/Space·방향키 처리로 번지지 않게 keydown 을 여기서 멈춘다 (click 은 TapTip 이 capture 에서 멈춘다)
  const tipMark = (title, label = '설명') => (title ? el('button', {
    type: 'button', class: 'tip-q', title, 'aria-label': `${label} 보기`, 'aria-expanded': 'false', text: '?',
    onkeydown: (e) => { if (e.key === ' ' || e.key === 'Enter' || e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') e.stopPropagation(); },
  }) : null);
  function glossaryBlock() {
    const s = Game.state, battle = Game.battleMode();
    const rows = [['결속도(0~100)', GLOSS.cohesion(battle)], ['장악도(0~100)', GLOSS.control()], ['직속·외부 용병단·지원 부대', GLOSS.companies(battle)], ['정식 부관·대리 부관', GLOSS.aide], ['출격 피로·탈진', GLOSS.fatigue(battle)],
      ['의욕(0~100)', GLOSS.morale(battle)],   // MOR 8
      typeof Morale !== 'undefined' && Morale.on() ? ['전투 사기(0~100)', GLOSS.battleMorale(battle)] : null,   // 굴림 판도 전투 보기(재생)는 사기 규칙이라 풀이가 있어야 한다
      s.unitRule === 2 ? ['성장률(0~120, 띠·등급 F~S)', GLOSS.growth(!!s.scoutRule)] : s.unitRule === 1 ? ['자질(E~S)', GLOSS.apt] : null,
      Game.staffOn() ? ['길드 스태프', GLOSS.staff] : null,
      CAPTAIN_MERIT.on ? ['대장 공적', GLOSS.merit] : null,
      ['장비 단련', GLOSS.refine],
      Game.capRumorOn() ? ['대장 소문·길드 지부', GLOSS.capRumor] : null].filter(Boolean);   // CR
    return el('div', { class: 'glossary' }, el('h4', { text: '용어' }),
      el('ul', {}, rows.map(([k, t]) => el('li', {}, el('b', { text: k }), ` — ${t}`))));
  }
  // L14: 명성과 평판의 차이 + 이 판의 승급 심사 (Game.rkT().exam 의 첫 심사 등급, 체류는 rule 8 판 rankCurve().dwell). 옛 판은 명성만
  function fameHelp() {
    const E = Game.rankPace() ? Game.rkT().exam : null, first = E ? RANKS.find((r) => E[r.name]) : null;
    const dw = first && Game.curvePace() ? Game.rankCurve().dwell : 0;
    return `명성은 길드 전체의 등급을 정하고, 평판은 세력마다 따로 쌓입니다.${first ? ` 이 판은 ${first.name} 등급부터 명성에 더해 승급 심사${dw ? `와 이전 등급에서 ${dw}일 체류` : ''}도 봅니다.` : ''}`;
  }
  // Q79: 메뉴 「플레이 방법」 본문 — 첫 대장 선택 창(openStarterChoice)도 같은 글을 펼쳐 보인다. 끝에 「용어」 (GLOSS)
  function helpBlock(title = true) {
    const s = Game.state, battle = Game.battleMode();
    return el('div', { class: 'help' },
      title ? el('h3', { text: '플레이 방법' }) : null,
      el('p', { text: BattleSym.moraleIntro }),
      // L6: 처음 하는 사람이 위에서 아래로 — 고용·배속·의뢰·출격·귀환·주급이 앞, 세력·영지·결전·대장이 뒤 (스카우팅 판은 지원자 줄이 고용 바로 뒤)
      el('ul', {},
        el('li', {}, brLines(['당신은 길드 운영자입니다. 접수대에서 단원을 고용하고, 직속 용병단에 배속하세요.', '전력이 모자라면 외부 용병단과 계약해 채울 수 있습니다.'])),
        // Q69: 스카우팅 판의 영입 흐름 (접수대 탭 글과 같은 사실 — js/scout.js 주간 지원자·다시 수소문·숙련병 스카우트)
        s.scoutRule ? el('li', {}, brLines(scoutHelpText()[0])) : null,
        // 용병단 = 대장 1 + 부관 1 + 대원 3 이 자리 수 (js/company.js companySize — 다 채우지 않아도 출격할 수 있다). 사무실은 용병단 수만 (maxCompanies)
        el('li', { text: '용병단 하나에는 용병대장 1명, 부관 1명, 대원 3명까지 모두 5명이 설 수 있습니다. 사무실을 증축하면 직속 용병단을 더 둘 수 있습니다.' }),
        // L6: 단추 이름은 화면 그대로 (Q71: 카드 「출격 준비」 → 창 「출격!」)
        el('li', {}, brLines(['의뢰는 용병단 단위로 맡깁니다. 의뢰 카드의 「출격 준비」를 누르고 용병단을 고른 뒤 「출격!」을 누르세요.', '용병단이 귀환하면 결과가 보고됩니다.',
          '의뢰를 완수하면 의뢰를 낸 세력의 평판이 오르고, 상대 세력의 평판은 떨어질 수 있습니다.'])),
        // 유지비 = 외부 용병단 (js/company.js weeklyUpkeepTotal). 스카우팅 판 스태프 주급도 같은 정산 (js/game.js paydayTotal · staffPayday).
        // L22: 파산 판정은 금고에서 대장 미룬 주급을 뺀 값 (js/game.js nextDay: gold − capBackPay() < −bankruptLine()) — 전투 판정 한도 max(300, 한 주 단원 주급) · 예전 확률 판정 300
        // Q79: 파산 전에도 떠난다 (js/game.js weeklyPayday 순서: 스태프(staffPayday) → 대기 중인 외부 용병단 → 집에 있는 일반 단원 주급 높은 순. 출격 중·대장은 남는다 —
        // 대장은 의욕 −25, 못 받은 주급은 m.owed 로 다음 정산에 (COST), 남은 금액은 빚. 전투 판정의 패배 뒤 유예 주간에는 단원 대신 주급을 미룬다 — 외부 용병단·스태프는 그대로 떠난다)
        el('li', {}, brLines([`매년 정산이 있어 단원 주급${Game.staffOn() ? '·스태프 주급' : ''}과 외부 용병단 유지비를 냅니다.`,
          // COST: 4주 계약 = 유지비 4번 (js/company.js upkeepDue), 만료일에 떠남 (출격 중이면 그 임무만 마치고)
          '외부 용병단은 4주 계약에 유지비를 4번 내고, 계약이 끝나는 날 떠납니다. 그날 출격 중이면 맡은 의뢰만 마치고 돌아와 떠납니다.',
          // L14: 스태프는 「먼저 주고 못 받은 스태프만」 떠난다 (staffPayday) — 전원이 떠나는 뜻이 아니다
          `정산 날 금화가 모자라면 파산 전에도 떠나는 이가 생깁니다. ${Game.staffOn() ? '주급을 못 받은 스태프부터 떠나고, ' : ''}대기 중인 외부 용병단이 계약을 파기하고, 그래도 모자라면 집에 있는 단원이 주급이 높은 순으로 떠납니다.`,
          '출격 중인 용병단과 용병대장은 떠나지 않습니다. 대장은 크게 실망하고, 받지 못한 주급은 「대장 미룬 주급」으로 남아 다음 정산에 함께 냅니다. 남은 금액은 빚이 됩니다.',
          // L14: 유예는 패배한 귀환 때 GRACE_DAYS 일, 새 유예는 GRACE_EVERY 일에 한 번 (js/contract.js) · 일반 단원 주급만 미룬다 (js/game.js weeklyPayday)
          battle ? `패배하고 돌아오면 1년간 유예가 적용됩니다(새 유예는 ${Stats.KN.GRACE_EVERY}일에 한 번만). 그동안 단원은 떠나는 대신 주급을 다음 정산으로 미룹니다. ${Game.staffOn() ? '스태프·' : ''}외부 용병단은 보호되지 않습니다.` : null,
          // L14: 의욕 이탈 (weeklyPayday 끝 — 집에 있는 일반 단원, 의욕(m.morale) 15 이하, 정산마다 40%. 전투 판정의 유예 주간은 없음)
          `의욕이 15 이하인 단원은 집에 있으면 정산 날 떠날 수 있습니다(용병대장 제외${battle ? ', 유예 주간 제외' : ''}).`,
          battle ? '대장에게 미룬 주급에서 금고를 뺀 값이 빚입니다(금고가 적자면 그 적자만큼 더). 이 빚이 300금과 한 주 단원 주급 중 큰 금액을 넘으면 파산합니다.' : '금고에서 대장에게 미룬 주급을 뺀 값이 -300 아래로 떨어지면 파산합니다.'])),
        el('li', { text: '금화가 남으면 시설 탭에서 시설을 증축하세요. 길드 여관의 침상·사무실은 인원과 용병단 수를, 훈련장·의무실 등은 성장과 회복을 돕습니다.' }),
        el('li', { text: '상점에서 산 장비는 장비 창에서 단련해 능력치를 올릴 수 있습니다. 다른 장비로 바꾸면 단련은 옮겨지지 않습니다.' }),
        el('li', { text: '대장과 특별 용병을 포함한 단원은 35세부터 단원 정보에서 명예 은퇴를 선택할 수 있습니다. 50세부터 힘·민첩·지력·체력이 서서히 감소합니다(77세부터 최대 50%). 은퇴는 선택입니다. 새 일반 단원은 입단 당시 최근 은퇴 사범 3명 중 가장 높은 레벨까지 지도를 받습니다. 레벨 차이 1당 의뢰·훈련 경험치가 8% 늘고, 추가 사범 한 명마다 2%p, 훈련장 4·5단계에서 각각 2·4%p가 더해집니다. 사범 보너스는 최대 300%이며 목표에 가까워지면 줄어듭니다. 연말 대기 중이면 개인 지도로 남은 레벨 차이의 ¼만큼 성장합니다(올림, 최대 4레벨). 직업 상한에서는 승급이 필요합니다. 전문 교관은 같은 직업 계열 신입에게 30%를 더 주며, 고문은 대장이 이끄는 용병단 전력을 2% 높입니다.' }),
        // 용병대장은 전사하지 않는다 (js/contract.js isCaptain → deathChance 0)
        // L14: 전투 판정 — 끝까지 서 있어도 체력 25% 미만이면 가벼운 부상 (Stats.KN.INJ_LOW), 전사는 용병단마다 한 명·길드 인원 GUILD_FLOOR 아래로는 없음 (js/contract.js — 전사만 막는다. 떠남·해고는 별개)
        battle ? el('li', {}, brLines(['쓰러진 단원은 그 전투에서 더 싸우지 못합니다. 전투가 끝난 뒤 부상으로 쉴 수도 있습니다. 끝까지 서 있어도 체력이 25% 미만이면 가볍게 다칠 수 있습니다.', '쓰러진 단원은 일반 의뢰 실패 시 기본 6%, 대실패 시 기본 16%, 보스 토벌·최종 결전·개인 이야기 마지막 전투에서는 실패 시 기본 10%, 대실패 시 기본 30% 확률로 전사합니다. 특성과 의무실 등에 따라 달라집니다.',
          `전사는 용병단마다 1명까지이고, 전사로 길드 인원이 ${Stats.KN.GUILD_FLOOR}명 아래로 줄지는 않습니다.`, '용병대장은 쓰러져도 전사하지 않습니다.']))
          // L14: 예전 확률 판정 — 대참사면 일반 의뢰도 단원마다 기본 30% 전사 (js/contract.js deathChance, 대장 0). 전투 화면은 결과를 정하지 않는 연출 (resolveMission)
          : el('li', {}, brLines(['의뢰 결과는 확률로 정해집니다. 귀환 때 보이는 전투 화면은 결과를 바꾸지 않는 연출입니다.', '실패하면 다치는 단원이 늘고, 대실패로 끝나면 일반 의뢰에서도 단원이 전사할 수 있습니다(기본 30%).', '용병대장은 전사하지 않습니다.'])),
        // L9 F1: 의뢰 거절 (willHire: 평판 + 길드 등급 단계×4 가 −40 이하)과 주간 보복 (평판 −60 이하)은 문턱이 다르다
        // L14: 명성(길드 전체 등급)과 평판(세력마다)을 가른다. 새 규칙 판(rkT().exam)은 심사 등급부터 심사·체류 (js/game.js gateDaily·dwellLeft)
        // 전면전 상대(totalWarFoe)는 평판과 상관없이 의뢰(willHire)·정예(weeklyElites)·대여(checkFactionRewards)를 내주지 않는다
        // 해방 (주인 결정 2026-12-10): 길드 공략전 카드 보장 (js/contract.js twCapitalCheck), 다른 세력의 함락도 해방 (js/faction.js totalWarCheck), 선포 전 이미 잃은 수도는 바로 해방 (endingDaily)
        // L22: 재앙이 깨어 있는 동안 전면전은 멈추고(tw.paused — js/faction.js riseCalamity·endingDaily) 공략전 카드도 올리지 않는다 (twCapitalCheck 의 tw.paused·s.calamity)
        el('li', {}, brLines([fameHelp(), '세력 평판이 높으면 그 세력이 혜택을 줍니다.', '평판이 많이 낮으면 그 세력은 의뢰를 맡기지 않습니다. 길드 등급이 높으면 덜 불리합니다.', '평판 −60 이하(적대)면 7년마다 보복을 당할 수 있습니다. 의뢰를 끊는 문턱과 보복 문턱은 다릅니다.',
          '길드에 전면전을 선포한 세력은 평판과 상관없이 의뢰·정예·장비 대여를 내주지 않습니다.',
          '전면전은 그 세력의 수도가 떨어지면 「해방」으로 끝납니다. 전면전 동안 반패권 연합이 그 수도의 공략전 의뢰를 게시판에 올리고(길드 등급이 그 수도의 결전에 닿고, 길드와 거래하는 연합 세력이 있을 때), 다른 세력이 먼저 수도를 차지해도 해방입니다. 전면전이 열릴 때 그 세력이 이미 수도를 잃었다면 전면전 없이 바로 해방입니다.',
          '재앙과 싸우는 동안에는 전면전과 수도 공략전이 멈춥니다.'])),
        el('li', { text: '작전 후원: 출격하지 않고 금화로 다른 세력의 작전을 돕습니다. 평판과 장악도가 움직입니다.' }),
        s.calamity ? el('li', { text: '재앙이 깨어나면 세력 탭에서 군자금을 헌납해 재앙과 싸우는 세력을 도울 수 있습니다.' }) : null,
        el('li', {}, brLines(['의뢰 결과에 따라 영지의 장악도가 바뀝니다. 전쟁 중이면 영지가 다른 세력에게 넘어가기도 합니다.', '세계는 길드가 개입하지 않아도 움직입니다.'])),
        // Q69: 사천왕 최종 결전(Game.kingsFinal 판의 c.kings — js/contract.js)은 직속 용병단만 KINGS_SLOTS(4)개까지 (파견 창 「직속 용병단을 최대 4개까지 고르세요」)
        // D51 A4: 결전 무게 판(Game.warPace — js/contract.js offerCampaign·twCapitalCheck)은 등급 A 전(수도 결전은 S 전)에 cp.slots = 1
        el('li', { text: `대규모 결전에는 의뢰에 따라 용병단을 ${Game.warPace() ? '1~3개까지 보낼 수 있습니다(의뢰 카드에 적힌 수). 길드 등급이 A 미만(수도 결전은 S 미만)이면 1개만 보내 지원합니다.' : '최대 2개 또는 3개까지 보낼 수 있습니다.'} 양쪽 중 한 진영만 선택할 수 있습니다.${Game.yearTurns && Game.battleMode() && Game.kingsFinal() ? ' 사천왕은 각 전선마다 직속 4개 부대가 따로 공략합니다. 네 곳을 모두 돌파한 뒤 직속 8개 부대를 모아 수장전에 나섭니다. 점령지를 탈환하고 합류 재해를 토벌하면 수장이 약해집니다.' : Game.kingsFinal() ? ` 단, 사천왕과 맞서는 최종 결전에는 직속 용병단만 최대 ${KINGS_SLOTS}개까지 보낼 수 있습니다.` : ''}` }),
        // Q73: 대장 줄 (기본 판 영입 의뢰 · 스카우팅 판 영입 시험/이야기 — js/captains.js 영입 시험 §6.4.2) — 맨 뒤 (규칙이 가장 많음)
        el('li', {}, brLines(s.scoutRule ? scoutHelpText()[1] : capBasicHelp())),
        CAPTAIN_MERIT.on ? el('li', { text: '대장마다 공적 단(1~4단)이 있습니다. 단이 높은 대장일수록 영입 과제가 어렵고, 합류할 때 레벨·전용 장비·숙련 대원·평판 같은 보상을 더 가져옵니다(대장 카드에 적힘).' }) : null,
        el('li',{text:'지도에서 본거지나 지부를 눌러 용병단을 배치하고 현지 의뢰를 받습니다. 출격 중이 아닌 부대는 계절마다 한 번 무료로 이동합니다. 공략전·대토벌은 여러 거점에서 함께 출격할 수 있습니다.'}),
        el('li',{text:'지부마다 매년 현지 의뢰 한 건이 생깁니다. 거점 시설은 해당 거점만, 시설 메뉴의 길드 공통 증축은 전 거점에 적용됩니다.'}),
        el('li', { text: '한 턴은 한 계절입니다. 겨울을 넘기면 급여·훈련·나이와 세계 정세가 갱신됩니다. 괴물·치안과 공략전 정찰은 즉시 귀환하며 공략전의 준비 작전과 결전은 각각 한 계절 걸립니다.' }),
        el('li', { text: '공략전 최종결전에서 패배하면 보수를 받지 못하고 계약 보수의 20%를 배상합니다. 출격 때 낸 원정비도 돌려받지 못합니다.' }),
        el('li', { text: '바로가기 · 1 용병단 / 2 의뢰 / 3 지도 / 4 세력 / 5 접수대 / 6 상점 / 7 시설 / 8 연대기 / 9 일지' }),
        el('li', { text: '하단 업무 버튼을 다시 누르거나 Esc를 누르면 펼친 메뉴가 닫힙니다. Space로 다음 계절을 시작합니다.' }),
        el('li', { text: '판을 마치면 연대기 탭에 회차 기록과 길드 훈장이 남습니다. 메뉴의 ‘저장 파일’에서 진행과 도감을 파일로 받아 둘 수 있습니다.' })),
      glossaryBlock());
  }

  function openMenu() {
    const s = Game.state;
    const nameInput = el('input', { id: 'guild-name-input', class: 'input', value: s.guildName, maxlength: 16 });
    const battle = Game.battleMode();
    const battleToggle = el('input', { type: 'checkbox', id: 'opt-battle', checked: s.settings.battle ? 'checked' : null,
      'aria-describedby': 'battle-preview-help',
      onchange: (e) => { s.settings.battle = e.target.checked; Game.save(); } });
    openModal(el('div', { class: 'game-menu' },   // Q69: game-menu — 좁은 화면 터치 단추 높이 (css)
      el('h2', { text: '메뉴' }),
      el('label', { class: 'small muted', for: 'guild-name-input', text: '길드 이름' }),
      el('div', { class: 'row-inline' }, nameInput,
        el('button', { class: 'btn small guard', text: '변경', onclick: () => {
          const v = nameInput.value.trim();
          if (v) { s.guildName = v; Game.save(); toast('이름을 바꿨습니다.'); renderTop(); }
        } })),
      // 의뢰 결과를 정하는 방식. 예전 확률 판정 저장은 여기서 전투 판정으로 바꿀 수 있다 (되돌리기는 주소 ?resolve=roll 로 한 번 열기, js/main.js)
      // 바꾼 뒤에도 이미 나간 출격은 떠난 때의 방식으로 끝난다 (js/contract.js resolveMission: spec.bm 인 출격만 전투가 정한다)
      el('div', { class: 'row-inline option' },
        el('span', { class: 'small', text: `의뢰 결과: ${battle ? '전투 판정' : '예전 확률 판정'}` }),
        battle ? null : el('button', { class: 'btn small', text: '전투 판정으로 바꾸기', onclick: () => confirmBox(
          '지금부터 보내는 출격은 전투로 결과가 정해집니다. 이미 나간 출격은 예전 방식으로 끝납니다. 메뉴에서는 되돌릴 수 없습니다.',
          () => { Game.setResolve('battle'); Game.save(); toast('이제 의뢰 결과를 전투로 정합니다.'); }) })),
      // Q67: 「의뢰 결과 … 보기」는 결과를 바꾸는 설정으로 읽혔다 — 보이는 것만 정한다는 이름으로 (아래 도움말 그대로)
      el('label', { class: 'row-inline option', for: 'opt-battle' }, battleToggle, '귀환 때 전투 화면 보기'),
      // L14: 확률 판정 판에서도 이 체크는 남는다 — 그 판의 전투 화면은 이미 정해진 결과를 보여 주는 연출 (js/contract.js resolveMission)
      el('p', { id: 'battle-preview-help', class: 'small muted', text: battle ? '이 설정은 귀환 때 전투 화면을 보여 줄지 여부만 정합니다. 의뢰 결과를 정하는 방식은 바뀌지 않습니다.'
        : '이 설정은 귀환 때 전투 화면을 보여 줄지 여부만 정합니다. 예전 확률 판정에서는 결과가 먼저 정해지고, 전투 화면은 그 결과를 보여 주는 연출입니다.' }),
      typeof BGM !== 'undefined' ? BGM.menuRow(el) : null,   // 배경음악 켜기/끄기·음량·다음 곡 (js/bgm.js, 이 기기에만 기억)
      saveFileRows(),
      backupRows(),   // Q68: 불러오지 못해 따로 둔 옛 저장 (있을 때만)
      UIEvil.darkTradeButton({ closeModal, render }),
      el('details', { class: 'menu-help' }, el('summary', { text: '플레이 방법 · 용어' }), helpBlock(false)),
      el('div', { class: 'modal-actions' },
        el('button', { class: 'btn danger guard', text: '새 게임', onclick: () => confirmBox('정말 처음부터 다시 시작할까요? 저장된 진행이 지워집니다.', newGameNow) }),
        el('button', { class: 'btn primary', text: '닫기', onclick: closeModal }))));
  }

  return {
    init, render, toast, tabs, setTab, codexTools,
    h: { el, accountsView, yearText, icon, uiIcon, renderRichText, itemIcon, emptySlotIcon, facilityIcon, traitIcon, factionCrest, enemyEmblem, classEmblem, kingFace, kingsRow, monsterPicture, portrait, artPortrait, eventArt, mini, chipFace, bonusText, signed, refineButton, refineTip, companyFlag, factionFlag, factionTag, soldierLook, condTags, statusLabel, mercCard, careerBook, prospectRow, staffRow, wageDelta, roleBadge, aideBadge, skillList, showK, contractReadyCompanies, brLines, capDeskHelp, glossTip, tipMark, armWait, forecastIf, newLeavers, shownRankIndex: () => rankAt(shownTop().rep) },
    directorForm, openModal, closeModal, confirmBox, openMerc, openTransfer, bulkEquipButton,   // Q113-1: 예비 인원 「배속」도 이 창
    nav, nudgeReserve,   // Q67
  };
})();
