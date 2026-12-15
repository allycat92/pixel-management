// 도트(픽셀) 스프라이트 생성기: 모든 그래픽을 코드로 직접 찍어낸다
'use strict';

const Sprites = (() => {
  const OUTLINE = '#1b1420';
  // D33: 캐시는 상한을 둔다 — 300일 동안 단원·색·칸 조합이 쌓여 메모리가 자라지 않게. 넘치면 가장 오래 전에 넣은 것부터 버린다
  //  (버린 그림은 다시 부르면 같은 그림으로 다시 만든다. 길드 홀·전투가 한 번에 쓰는 수는 수백 개라 상한에 닿지 않는다)
  class BoundedCache extends Map {
    constructor(max) { super(); this.max = max; }
    set(k, v) {
      if (!this.has(k) && this.size >= this.max) this.delete(this.keys().next().value);
      return super.set(k, v);
    }
  }
  const cache = new BoundedCache(4000);

  // D33: 픽셀을 읽는(getImageData) 캔버스는 처음 getContext 때 willReadFrequently 를 준다 — GPU 캔버스를 읽으면 GPU 일을 다 기다려
  //  보고 창·길드 홀이 수 초 멈췄다(D33 측정: recolorKeys 5.4초, standee 0.7초). read 면 여기서 먼저 열어 둔다 (뒤 getContext 는 같은 맥락)
  const RD = { willReadFrequently: true };
  function canvas(w, h, read = false) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    if (read) c.getContext('2d', RD);
    return c;
  }

  // 16x16 캐릭터 기본 틀
  // O 외곽선, H 머리카락, S 피부, E 눈, B 옷, A 장식, L 다리, F 신발
  const BODY = [
    '................',
    '.....OOOOOO.....',
    '....OHHHHHHO....',
    '...OHHHHHHHHO...',
    '...OHSSSSSSHO...',
    '...OSSESSESSO...',
    '...OSSSSSSSSO...',
    '....OSSSSSSO....',
    '...OBBBAABBBO...',
    '..OSBBBAABBBSO..',
    '..OSOBBBBBBOSO..',
    '....OBBBBBBO....',
    '....OLLLLLLO....',
    '....OLLOOLLO....',
    '...OFFO..OFFO...',
    '................',
  ];

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.max(0, Math.min(255, Math.round(v + amt)));
    const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }

  // 머리 장식 덮어쓰기
  function applyHeadgear(px, kind, cls) {
    const set = (x, y, c) => { if (y >= 0 && y < 16) px[y][x] = c; };
    if (kind === 'helmet') {
      const m = '#9aa3ad', d = '#6b737c';
      for (let x = 4; x <= 11; x++) { set(x, 2, m); set(x, 3, x % 3 ? m : d); }
      set(4, 4, m); set(11, 4, m); set(3, 4, OUTLINE); set(12, 4, OUTLINE);
      for (let x = 5; x <= 10; x++) set(x, 1, OUTLINE);
      set(7, 1, cls.accent); set(8, 1, cls.accent); set(7, 0, cls.accent);
    } else if (kind === 'hat') {
      const h = cls.outfit, a = cls.accent;
      // 뾰족한 마법사 모자
      set(9, 0, OUTLINE); set(8, 0, h);
      for (let x = 6; x <= 9; x++) set(x, 1, h);
      set(5, 1, OUTLINE); set(10, 1, OUTLINE);
      for (let x = 2; x <= 13; x++) set(x, 3, x === 2 || x === 13 ? OUTLINE : h);
      for (let x = 4; x <= 11; x++) set(x, 2, h);
      set(3, 2, OUTLINE); set(12, 2, OUTLINE);
      set(6, 2, a); set(9, 3, a);
    } else if (kind === 'hood') {
      const h = cls.outfit, hd = shade(cls.outfit, -15);
      for (let y = 2; y <= 7; y++) for (let x = 3; x <= 12; x++) {
        const c = px[y][x];
        if (c === 'H') px[y][x] = h;
      }
      set(4, 5, h); set(11, 5, h); set(4, 6, hd); set(11, 6, hd);
      // 복면
      for (let x = 5; x <= 10; x++) set(x, 7, cls.accent);
    } else if (kind === 'band') {
      for (let x = 4; x <= 11; x++) set(x, 3, cls.accent);
    }
  }

  // 무기 덮어쓰기 (오른손 쪽)
  function applyWeapon(px, kind, cls) {
    const set = (x, y, c) => { if (x >= 0 && x < 16 && y >= 0 && y < 16) px[y][x] = c; };
    const steel = '#d6dde4', wood = '#8a5a2b';
    if (kind === 'sword') {
      for (let y = 3; y <= 9; y++) set(14, y, steel);
      set(15, 4, OUTLINE); set(13, 4, OUTLINE);
      set(13, 10, cls.accent); set(14, 10, wood); set(15, 10, cls.accent); set(14, 11, wood);
    } else if (kind === 'bow') {
      set(14, 5, wood); set(15, 6, wood); set(15, 7, wood); set(15, 8, wood);
      set(15, 9, wood); set(15, 10, wood); set(14, 11, wood);
      for (let y = 6; y <= 10; y++) set(14, y, '#e8e4d8');
    } else if (kind === 'staff') {
      for (let y = 3; y <= 14; y++) set(14, y, wood);
      set(14, 1, cls.accent); set(13, 2, cls.accent); set(15, 2, cls.accent); set(14, 2, '#ffffff');
      set(14, 0, OUTLINE);
    } else if (kind === 'mace') {
      for (let y = 8; y <= 12; y++) set(14, y, wood);
      set(13, 6, cls.accent); set(14, 6, cls.accent); set(15, 6, cls.accent);
      set(13, 7, cls.accent); set(14, 7, '#fff4b0'); set(15, 7, cls.accent);
      // 성직자 옷의 성표
      set(7, 9, cls.accent); set(8, 9, cls.accent); set(7, 10, cls.accent);
    } else if (kind === 'dagger') {
      set(14, 8, steel); set(14, 9, steel); set(14, 10, '#5a3a20');
      set(13, 10, OUTLINE); set(15, 10, OUTLINE);
    } else if (kind === 'pistol') {
      // 화약 권총 (마리솔 — 주인 12-05 「당연히 화약무기」): 앞으로 뻗은 총열 + 나무 손잡이 + 놋쇠 공이
      const iron = '#4a4f57';
      set(13, 8, iron); set(14, 8, iron); set(15, 8, iron);
      set(13, 9, wood); set(13, 10, wood); set(12, 8, cls.accent);
      set(15, 7, OUTLINE);
    }
  }

  // 용병 외형 → 픽셀 배열(색상 문자열)
  function mercPixels(look) {
    const adv = look.adv && ADV_CLASSES[look.adv];
    const master = look.master && MASTER_CLASSES[look.master];
    const cap = look.cap && CAPTAIN_CLASSES[look.cap];
    const hc = look.hcls && HERO_CLASSES[look.hcls];
    let cls = CLASSES[look.cls] || CLASSES.warrior;
    if (adv) cls = { ...cls, outfit: adv.outfit, accent: adv.accent };
    if (master) cls = { ...cls, outfit: master.outfit, accent: master.accent };
    if (cap) cls = { ...cls, outfit: cap.outfit, accent: cap.accent, headgear: cap.headgear, weapon: cap.weapon }; // 대장 고유 복장
    if (hc) cls = { ...cls, outfit: hc.outfit, accent: hc.accent, headgear: hc.headgear, weapon: hc.weapon }; // 특별 용병 고유 복장
    if (look.tint) cls = { ...cls, outfit: look.tint.outfit, accent: look.tint.accent }; // 세력 병사 제복
    const px = BODY.map((r) => r.split(''));
    // 용병대장: 망토, 최상급 직업: 어깨 장식
    if (cap) [[11, 3], [12, 3], [13, 3], [12, 2], [13, 2], [11, 12], [12, 12], [13, 12], [12, 13], [13, 13]].forEach(([y, x]) => { if (px[y][x] === '.') px[y][x] = 'C'; });
    if (master || hc) { px[8][3] = 'A'; px[8][12] = 'A'; }
    applyHeadgear(px, cls.headgear, cls);
    const pal = {
      O: OUTLINE, H: look.hair, S: look.skin, E: '#1b1420',
      B: cls.outfit, A: cls.accent, L: shade(cls.outfit, -45), F: '#3a2a20', C: shade(cls.accent, -60),
    };
    // 긴 머리
    if (look.longHair && cls.headgear !== 'hood' && cls.headgear !== 'helmet') {
      px[5][4] = 'H'; px[5][11] = 'H'; px[6][4] = 'H'; px[6][11] = 'H'; px[7][4] = 'H'; px[7][11] = 'H';
    }
    applyWeapon(px, cls.weapon, cls);
    return px.map((row) => row.map((ch) => (ch === '.' ? null : (pal[ch] || ch))));
  }

  // frame: 0 기본, 1 숨쉬기(상체 1px 아래), 2 걷기
  function drawPixels(ctx, px, ox, oy, scale, frame, flip) {
    for (let y = 0; y < px.length; y++) {
      for (let x = 0; x < px[y].length; x++) {
        let c = px[y][x];
        if (!c) continue;
        let dy = y;
        if (frame === 1 && y < 12) dy = y + 1;
        let dx = flip ? 15 - x : x;
        if (frame === 2 && y >= 13) dx += (y === 14 ? (x < 8 ? -1 : 1) : 0);
        ctx.fillStyle = c;
        ctx.fillRect(ox + dx * scale, oy + dy * scale, scale, scale);
      }
    }
  }

  function merc(look, scale = 1, frame = 0, flip = false) {
    const key = `${look.cls}|${look.adv || ''}|${look.master || ''}|${look.cap || ''}|${look.hcls || ''}|${look.tint ? look.tint.outfit : ''}|${look.skin}|${look.hair}|${look.longHair}|${scale}|${frame}|${flip}`;
    if (cache.has(key)) return cache.get(key);
    const c = canvas(16 * scale, 17 * scale, true);   // D33: 시트 없는 인물 — 전투 opaqueBox(키·폭)가 이 그림을 읽는다
    const ctx = c.getContext('2d');
    drawPixels(ctx, mercPixels(look), 0, 0, scale, frame, flip);
    cache.set(key, c);
    return c;
  }

  // 작은 8x8 아이콘
  const ICONS = {
    coin: { g: ['..OOOO..', '.OYYYYO.', 'OYWYYYDO', 'OYYDDYDO', 'OYYDDYDO', 'OYYYYDDO', '.ODDDDO.', '..OOOO..'],
      p: { O: OUTLINE, Y: '#f2c94c', W: '#fff4b0', D: '#c58f1e' } },
    star: { g: ['...OO...', '...YO...', '..OYYO..', 'OOYYYYOO', '.OYYYYO.', '..OYYO..', '.OYOOYO.', '.OO..OO.'],
      p: { O: OUTLINE, Y: '#f2c94c' } },
    sword: { g: ['......OW', '.....OWO', '....OWO.', '.O.OWO..', '..OWO...', '..GO....', '.GOG....', 'G..O....'],
      p: { O: OUTLINE, W: '#d6dde4', G: '#d9a441' } },
    shield: { g: ['OOOOOOOO', 'OBBBWBBO', 'OBBWWWBO', 'OBBBWBBO', 'OBBBWBBO', '.OBBBBO.', '..OBBO..', '...OO...'],
      p: { O: OUTLINE, B: '#4a6fa5', W: '#f2c94c' } },
    map: { g: ['OOOOOOOO', 'OPPPPRPO', 'OPRPPPPO', 'OPPRRPPO', 'OPPPPRPO', 'ORPPPPRO', 'OPPXPPPO', 'OOOOOOOO'],
      p: { O: OUTLINE, P: '#e8d5a3', R: '#a0723c', X: '#c0392b' } },
    orb: { g: ['..OOOO..', '.OPPPPO.', 'OPWPPPPO', 'OPPPPPPO', 'OPPPPPPO', '.OPPPPO.', '..OOOO..', '.OGGGGO.'],
      p: { O: OUTLINE, P: '#9b6ad6', W: '#ffffff', G: '#d9a441' } },
    heart: { g: ['........', '.OO..OO.', 'ORRORRRO', 'ORWRRRRO', 'ORRRRRRO', '.ORRRRO.', '..ORRO..', '...OO...'],
      p: { O: OUTLINE, R: '#d6455d', W: '#ffb3c0' } },
    skull: { g: ['.OOOOOO.', 'OWWWWWWO', 'OWOOWOOW', 'OWOOWOOW', 'OWWWOWWO', '.OWWWWO.', '.OWOWOO.', '..OOOO..'],
      p: { O: OUTLINE, W: '#e8e4d8' } },
    cross: { g: ['...OO...', '..ORRO..', 'OOORROOO', 'ORRRRRRO', 'ORRRRRRO', 'OOORROOO', '..ORRO..', '...OO...'],
      p: { O: OUTLINE, R: '#d6455d' } },
    house: { g: ['...OO...', '..ORRO..', '.ORRRRO.', 'ORRRRRRO', '.OWWWWO.', '.OWDDWO.', '.OWDDWO.', '.OOOOOO.'],
      p: { O: OUTLINE, R: '#9c3b2e', W: '#e8d5a3', D: '#6b4226' } },
  };

  function icon(name, scale = 2) {
    const key = `icon|${name}|${scale}`;
    if (cache.has(key)) return cache.get(key);
    const def = ICONS[name];
    const c = canvas(8 * scale, 8 * scale);
    const ctx = c.getContext('2d');
    def.g.forEach((row, y) => row.split('').forEach((ch, x) => {
      if (ch === '.') return;
      ctx.fillStyle = def.p[ch]; ctx.fillRect(x * scale, y * scale, scale, scale);
    }));
    cache.set(key, c);
    return c;
  }


  // ───────── 일반 단원 초상 (그림 틀 + 바꿔 칠하기, G63) ─────────
  // assets/art/portraits/merc_<기본 직업>_<s|l>_<1|2>.png 는 머리·피부·옷·장식을 정해진 열쇠 색으로 그렸다
  // (docs/agents/tasks/A14-generic-merc-portraits.md). 단원의 look 색으로 그 열쇠 색만 바꿔 칠한다.
  // 대장·영웅(고유 초상이 따로 있음)은 null. 그림이 아직 안 왔으면 null → 부르는 쪽이 코드 도트로 대신한다.
  const MERC_KEYS = {
    hair: [[0x40, 0x00, 0x40, -70], [0x80, 0x00, 0x80, -35], [0xc0, 0x00, 0xc0, 0], [0xff, 0x40, 0xff, 40]],
    skin: [[0x40, 0x40, 0x00, -75], [0x80, 0x80, 0x00, -40], [0xc0, 0xc0, 0x00, 0], [0xff, 0xff, 0x40, 22]],
    outfit: [[0x00, 0x40, 0x40, -60], [0x00, 0x80, 0x80, -30], [0x00, 0xc0, 0xc0, 0], [0x40, 0xff, 0xff, 35]],
    accent: [[0x40, 0x20, 0x00, -55], [0x80, 0x40, 0x00, -25], [0xc0, 0x60, 0x00, 0]],
  };
  const MERC_BASE = ['warrior', 'archer', 'mage', 'cleric', 'rogue'];
  function mercColors(look) {
    let cls = CLASSES[look.cls] || CLASSES.warrior, outfit = cls.outfit, accent = cls.accent;
    const adv = look.adv && ADV_CLASSES[look.adv], master = look.master && MASTER_CLASSES[look.master];
    if (adv) { outfit = adv.outfit; accent = adv.accent; }
    if (master) { outfit = master.outfit; accent = master.accent; }
    // 대장·영웅 고유 복장 색 (mercPixels 와 같은 순서 — 시트 없는 대장·영웅의 전신 도트 임시 칠하기에 쓴다. mercArt 는 대장·영웅을 받지 않는다)
    const cap = look.cap && CAPTAIN_CLASSES[look.cap], hc = look.hcls && HERO_CLASSES[look.hcls];
    if (cap) { outfit = cap.outfit; accent = cap.accent; }
    if (hc) { outfit = hc.outfit; accent = hc.accent; }
    if (look.tint) { outfit = look.tint.outfit; accent = look.tint.accent; }
    const stage = look.officer != null && typeof Game !== 'undefined' ? Game.portraitStage(look) : 0;
    const hair = stage === 2 ? '#d4ccc3' : stage === 1 ? '#90817c' : look.hair;
    return { hair, skin: look.skin, outfit, accent };
  }
  // 일반 단원 그림 틀 이름 <기본 직업>_<s|l>_<1|2> — 초상(portrait/merc/*)과 전신 틀(sheet/merc/*)이 같은 규칙이라 같은 단원은 같은 얼굴 번호.
  // look 필드(피부·머리·직업·전직)만으로 정한다 — 게임 난수(시뮬 RNG)를 쓰지 않는다. 대장·영웅(고유 그림이 따로 있음)은 null.
  function mercTemplate(look) {
    if (!look || look.cap || look.hcls || look.npc) return null;
    const base = MERC_BASE.includes(look.cls) ? look.cls : 'warrior';
    if (look.face && UNIT_FACES[base]?.[look.gender]?.includes(look.face)) return `${base}_${look.face}`;
    const str = `${look.skin}${look.hair}${look.cls}${look.adv || ''}`;
    let h = 0; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
    return `${base}_${look.longHair ? 'l' : 's'}_${(h % 2) + 1}`;
  }
  // 캔버스 c 의 A14 열쇠 색(머리·피부·옷·장식, MERC_KEYS)을 단원 색(mercColors(look) 또는 그 결과 col)으로 바꿔 칠한다 (제자리).
  // 초상 틀(mercArt)과 전신 틀(sheet/merc/*, standee) 이 함께 쓴다. 픽셀을 읽을 수 없으면 예외 — 부르는 쪽이 잡는다.
  function recolorKeys(c, look, col = mercColors(look)) {
    const g = c.getContext('2d', RD), data = g.getImageData(0, 0, c.width, c.height);
    const map = new Map();
    for (const part of Object.keys(MERC_KEYS)) {
      if (!col[part]) continue;
      for (const [r, gg, b, amt] of MERC_KEYS[part]) {
        const n = parseInt(shade(col[part], amt).slice(1), 16);
        map.set((r << 16) | (gg << 8) | b, [n >> 16, (n >> 8) & 255, n & 255]);
      }
    }
    const d = data.data;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const to = map.get((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
      if (to) { d[i] = to[0]; d[i + 1] = to[1]; d[i + 2] = to[2]; }
    }
    g.putImageData(data, 0, 0);
    return c;
  }
  function mercArt(look) {
    const t = typeof Art === 'undefined' ? null : mercTemplate(look);
    if (!t) return null;
    const id = `portrait/merc/${t}`;
    const im = Art.image(id);
    if (!im) return null;
    const col = mercColors(look);
    const key = `mercart|${id}|${col.hair}|${col.skin}|${col.outfit}|${col.accent}`;
    if (cache.has(key)) return cache.get(key);
    const c = canvas(im.naturalWidth, im.naturalHeight, true);   // D33: 읽는 캔버스
    c.getContext('2d').drawImage(im, 0, 0);
    try { recolorKeys(c, look, col); } catch (e) { return null; } // file:// 등에서 막히면 코드 도트로
    cache.set(key, c);
    return c;
  }

  // ───────── 전신 도트 서 있는 그림 (목록·보고서 작은 칸, 계획 2026-12-05 §3.3 S1) ─────────
  // 등록된 전투 시트의 대기 자세 첫 칸(frames[anims.idle.from])을 발 기준으로 잘라 h px 높이로 줄인 캔버스 (캐시).
  //   대장 sheet/captain/<cap> → 영웅 sheet/hero/<영웅 키> → 직업 시트 sheet/class/<master|adv|cls> 를 단원 색(mercColors)으로 칠한 칸
  //   (일반 단원, 시트 없는 대장·영웅). 칠하기 규칙(Art.recolorCanvas)은 전투 그림 보기와 같지만 넣는 색은 다르다: 전투는 편을 가르려고
  //   용병단 제복 색(battle.js tintOf — 용병단 색)을 입히고, 목록·보고서·길드 홀은 코드 도트·G63 초상과 같은 개인 복장 색(직업·전직·대장 색,
  //   mercColors)을 입힌다 — 한 용병단 줄 안에서 직업이 갈려 보이게. 그래서 용병단 색을 바꿔도 목록 그림은 그대로다(의도).
  //   시트가 없거나 아직 안 불러졌으면 null → 부르는 쪽이 코드 도트.
  // 자르는 창은 모든 시트에서 같다(발 위치 anchor 기준 왼쪽 30·오른쪽 41·위 89px, 72×90) — 키 큰 대장은 크게, 작은 단원은 작게 그대로 보인다.
  // 창은 등록된 시트 55장의 대기 칸 전부(숨쉬기 칸 포함)의 불투명 픽셀을 담는다: 12-05 측정 최대 왼쪽 28(lightbearer·shadowlord)·
  // 오른쪽 40(elfwarden 활)·위 80(pilgrim 지팡이 십자)·발 아래 0 (검토 12-05: 옛 창 64×80 은 활 끝·뒤꿈치·지팡이 끝을 잘랐다).
  // h 는 그림 배율의 기준 높이다: 출력 배율 = h / 80 (h=80 은 원래 크기, 40 은 정확히 절반). 캔버스는 창 × 배율이라 h 보다 조금 크다.
  // 12-07 G74: 위 83 → 89. 정지 전신 요청서(standee.json)의 크기 상자는 발 위 540px(0.1654배 → 89px)인데 창이 83 이라
  //   레오폴트 지팡이 해 원반·벨로크 작살 촉 위 5px 가 잘렸다(둘 다 대기 칸 위 88). 칸 96 의 발 92 위로는 더 없다.
  const STANDEE = { left: 30, w: 72, up: 89, h: 90, base: 80 };
  let heroByCls = null;
  function standeeSource(look) {
    if (!look || typeof Art === 'undefined' || !Art.sheet) return null;
    // NPC(주점 주인 등)는 자기 시트만 — 없으면 직업 시트로 가지 않고 코드 도트 (sheet/npc/<key>)
    if (look.npc) { const s = Art.idOf.sheet.npc && Art.sheet(Art.idOf.sheet.npc(look.npc)); return s ? { s } : null; }
    if (look.cap) { const s = Art.sheet(Art.idOf.sheet.captain(look.cap)); if (s) return { s }; }
    if (look.hcls) {
      if (!heroByCls && typeof HEROES !== 'undefined') { heroByCls = {}; Object.entries(HEROES).forEach(([k, h]) => { if (h.hcls) heroByCls[h.hcls] = k; }); }
      const k = heroByCls && heroByCls[look.hcls], s = k && Art.sheet(Art.idOf.sheet.hero(k));
      if (s) return { s };
    }
    // 일반 단원 전신 틀 sheet/merc/<직업>_<s|l>_<1|2> (계획 §3.2 S3): 머리·피부·옷·장식 열쇠 색을 단원 색으로 — 틀이 등록돼 있을 때만.
    //   (틀이 없으면 아래 직업 시트 — 틀이 하나도 등록되지 않은 지금은 화면이 바뀌지 않는다)
    const t = mercTemplate(look), ms = t && Art.idOf.sheet.merc && Art.sheet(Art.idOf.sheet.merc(t));
    if (ms) return { s: ms, keys: mercColors(look) };
    for (const k of [look.master, look.adv, look.cls]) {
      const s = k && Art.sheet(Art.idOf.sheet.class(k));
      if (s) return { s, tint: s.meta.tint ? mercColors(look) : null };
    }
    return null;
  }
  // 길드 홀 작은 판 (h = 'small'): 배율 기준 80 → SMALL_H 32 (0.4배, 몸 약 64px → 약 26px, 캔버스 29×34).
  // 줄인 뒤 반투명 가장자리를 끊고(알파 문턱) 1px 어두운 반투명 외곽선을 두른다 — 그림 배경(식탁·융단) 위에서 몸이 번지지 않고
  // 도트 실루엣으로 읽히게 (12-05 화면 비교: 그냥 줄이기·문턱만·최근접 줄이기·28/36/40px 중 이것이 가장 또렷했다).
  // 원본에서 바로 줄인 작은 판(계획 §3.1, manifest 항목의 small — tools/art/sheets.py 가 같은 0.4배·같은 외곽선으로 만든다)이 있으면
  // 그것을 먼저 쓴다(SMALL_PRE). 없으면 아래 실시간 축소 — 얼굴 속이 뭉개진다.
  const SMALL_H = 32, SMALL_ALPHA = 96, SMALL_LINE = [0x1b, 0x14, 0x20, 200];
  let SMALL_PRE = true;   // 12-05 화면 비교(길드 홀 낮·밤 512×192)로 정함 — 비교할 때는 Sprites.setSmallPre(false)
  // 대기 자세 애니메이션 { from, to, ms[], total } (길드 홀이 숨쉬기 칸을 돌릴지·얼마나 빨리 돌릴지 정한다). 시트가 없으면 null.
  function standeeIdle(look) {
    const src = standeeSource(look);
    return src ? Art.anim(src.s.meta, 'idle') : null;
  }
  // 이름 붙은 동작 (tools/art/add_loop.py 가 붙인 길드 홀 동작 — 주점 주인 'act' 등) { from, to, ms[], total } — 길드 홀 작은 판으로
  //  그릴 수 있을 때만: 작은 판(SMALL_PRE)을 쓰는 시트는 작은 판에도 그 동작 칸(small.anims.<name>)이 같은 수로 있어야 한다
  //  (작은 판 대기 칸 → 실시간 축소 동작 칸으로 바뀌면 그림 결이 튄다). 없으면 null → 부르는 쪽은 숨쉬기만.
  function standeeAnim(look, name) {
    if (!name || name === 'idle') return standeeIdle(look);
    const src = standeeSource(look), an = src && src.s.meta.anims[name];
    if (!an) return null;
    if (SMALL_PRE && Art.small) {
      const sm = Art.small(src.s.id);
      if (sm) {
        const sa = sm.meta.anims && sm.meta.anims[name];
        if (!sa || sa.to - sa.from !== an.to - an.from) return null;
      }
    }
    return an;
  }
  // frame: 대기 자세(또는 name 동작) 몇 번째 칸 (칸 수로 나눈 나머지). 돌려주는 캔버스에 foot = [x, y](발 위치, 출력 px)·top(첫 불투명 줄)을 붙인다.
  // name: 'idle'(기본) 말고 시트에 붙은 동작 이름 (add_loop.py — anims.<name>, 작은 판은 small.anims.<name>). 없는 동작이면 대기 칸.
  function standee(look, h = 40, frame = 0, name = 'idle') {
    const small = h === 'small';
    if (small) h = SMALL_H;
    const src = standeeSource(look);
    if (!src || typeof document === 'undefined') return null;
    const { s, tint, keys } = src, m = s.meta, idle = Art.anim(m, 'idle');
    const an = (name && name !== 'idle' && m.anims[name]) || idle;
    const n = an ? an.to - an.from + 1 : 1, fk = (((frame | 0) % n) + n) % n, fi = (an ? an.from : 0) + fk;
    const f = m.frames && m.frames[fi], [cw, ch] = m.cell || [], [ax, ay] = m.anchor || [];
    if (!f || !(cw > 0) || !(ch > 0) || ax == null || ay == null) return null;
    const colKey = `${tint ? `${tint.outfit}|${tint.accent}` : ''}|${keys ? `${keys.hair}|${keys.skin}|${keys.outfit}|${keys.accent}` : ''}`;
    // 칠하기: 직업 시트는 진영 열쇠(tint), 일반 단원 틀은 A14 열쇠(keys). 픽셀을 못 읽으면 false
    const paint = (cv) => {
      try {
        if (tint) Art.recolorCanvas(cv, m.tint, tint);
        if (keys) recolorKeys(cv, null, keys);
        return true;
      } catch (e) { return false; }
    };
    if (small && SMALL_PRE && Art.small) {
      const sm = Art.small(s.id);
      // 작은 판 띠: 앞 frames 칸이 대기, 그 뒤에 동작 칸 (small.anims.<name> = 띠 안의 칸 번호). 작은 판에 그 동작이 없으면 대기 첫 칸
      const sa = an !== idle && sm && sm.meta.anims && sm.meta.anims[name];
      if (sm && an !== idle && !sa) return standee(look, 'small', 0);
      if (sm) {
        const [sw, sh] = sm.meta.cell, [sx, sy] = sm.meta.anchor;
        const k = sa ? sa.from + fk % (sa.to - sa.from + 1) : (((frame | 0) % sm.meta.frames) + sm.meta.frames) % sm.meta.frames;
        const pkey = `standee-pre|${s.id}|${colKey}|${k}`;
        const ph = cache.get(pkey);
        if (ph && ph.img === sm.img) return ph.cv;
        const pc = canvas(sw, sh, true);   // D33: 칠하기·첫 줄 찾기에서 읽는다
        pc.getContext('2d').drawImage(sm.img, k * sw, 0, sw, sh, 0, 0, sw, sh);
        if ((tint || keys) && !paint(pc)) { cache.set(pkey, { img: sm.img, cv: null }); return null; }
        pc.foot = [sx, sy];
        pc.top = sh;
        try {
          const px = pc.getContext('2d').getImageData(0, 0, sw, sh).data;
          for (let i = 3; i < px.length; i += 4) if (px[i]) { pc.top = ((i >> 2) / sw) | 0; break; }
        } catch (e) { pc.top = 0; }
        cache.set(pkey, { img: sm.img, cv: pc });
        return pc;
      }
    }
    const key = `standee|${s.id}|${colKey}|${h}|${fi}`;
    const hit = cache.get(key);
    if (hit && hit.img === s.img) return hit.cv;
    // 창을 칸 안으로 자른다 (칸 밖은 이웃 칸이라 그리지 않는다)
    const x0 = Math.max(0, ax - STANDEE.left), y0 = Math.max(0, ay - STANDEE.up);
    const x1 = Math.min(cw, ax - STANDEE.left + STANDEE.w), y1 = Math.min(ch, ay - STANDEE.up + STANDEE.h);
    let c = canvas(STANDEE.w, STANDEE.h, true);   // D33: 칠하기에서 읽는다
    c.getContext('2d').drawImage(s.img, f[0] + x0, f[1] + y0, x1 - x0, y1 - y0, x0 - (ax - STANDEE.left), y0 - (ay - STANDEE.up), x1 - x0, y1 - y0);
    if ((tint || keys) && !paint(c)) {
      // 픽셀을 못 읽으면(file://·다른 출처 그림) 열쇠 색 그대로 두지 않고 코드 도트로 — 실패도 캐시한다 (길드 홀이 110ms 마다 다시 부르므로)
      cache.set(key, { img: s.img, cv: null }); return null;
    }
    // 줄이기: 반씩(2×2 평균) 줄인 뒤 마지막 한 번 — 40(절반)은 정확히 한 번 반
    const tw = Math.round(STANDEE.w * h / STANDEE.base), th = Math.round(STANDEE.h * h / STANDEE.base);
    let w = STANDEE.w, hh = STANDEE.h;
    while (w / 2 >= tw && hh / 2 >= th) {
      const half = canvas(w / 2, hh / 2, small), g = half.getContext('2d');   // D33: 작은 판은 줄인 결과를 읽는다
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(c, 0, 0, w, hh, 0, 0, w / 2, hh / 2);
      c = half; w /= 2; hh /= 2;
    }
    if (w !== tw || hh !== th) {
      const out = canvas(tw, th, small), g = out.getContext('2d');
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(c, 0, 0, w, hh, 0, 0, tw, th);
      c = out;
    }
    let top = 0;
    if (small) {
      try {
        const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height), px = d.data, W = c.width;
        for (let i = 3; i < px.length; i += 4) px[i] = px[i] >= SMALL_ALPHA ? 255 : 0;
        const solid = new Uint8Array(px.length / 4), H = c.height;
        for (let i = 0; i < solid.length; i++) solid[i] = px[i * 4 + 3] ? 1 : 0;
        for (let i = 0; i < solid.length; i++) {
          if (solid[i]) continue;
          const x = i % W, y = (i / W) | 0;
          if ((x > 0 && solid[i - 1]) || (x < W - 1 && solid[i + 1]) || (y > 0 && solid[i - W]) || (y < H - 1 && solid[i + W])) px.set(SMALL_LINE, i * 4);
        }
        g.putImageData(d, 0, 0);
        top = c.height;
        for (let i = 3; i < px.length; i += 4) if (px[i]) { top = ((i >> 2) / W) | 0; break; }
      } catch (e) { /* 픽셀을 못 읽으면 줄인 그대로 */ }
    }
    c.foot = [STANDEE.left * c.width / STANDEE.w, (STANDEE.up + 1) * c.height / STANDEE.h];
    c.top = top;
    cache.set(key, { img: s.img, cv: c });
    return c;
  }

  // DOM에 넣기 위한 복제본 (캔버스는 한 곳에만 붙일 수 있으므로)
  function clone(src, cls) {
    const c = canvas(src.width, src.height);
    c.getContext('2d').drawImage(src, 0, 0);
    if (cls) c.className = cls;
    return c;
  }

  // ───────── 몬스터 ─────────
  const MONSTER_TPL = {
    imp: [
      '................',
      '................',
      '..O..OOOOOO..O..',
      '..OOOMMMMMMOOO..',
      '...OMMMMMMMMO...',
      '...OMEMMMEMMO...',
      '...OMMMMMMMMO...',
      '....OMTMMTMO....',
      '..O..OMMMMO.....',
      '.ODO.OAAAAO.....',
      '.ODOOAAAAAAO....',
      '..OMOAAAAAAMO...',
      '..O.OAAAAAAOMO..',
      '.....ODDODDO....',
      '.....ODO.ODO....',
      '....OOOO.OOOO...',
    ],
    beast: [
      '................',
      '................',
      '................',
      '..O.O...........',
      '.OMOMO..........',
      'OMMMMMO.........',
      'OEMMMMO.......O.',
      'OMMMMMMOOOOOOOMO',
      '.OTTMMMMMMMMMMDO',
      '..OOMMMMLLMMMMDO',
      '....OMMMMMMMMMDO',
      '....OMDDMMMDDMO.',
      '....OMO.OO.OMMO.',
      '....OMO....OMO..',
      '...OOOO...OOOO..',
      '................',
    ],
    bug: [
      '................',
      '................',
      '................',
      '................',
      '.....OOOOOO.....',
      '....OMMLLMMO....',
      '.O.OMMLMMMMMO.O.',
      'O.OOMMMMMMMMOO.O',
      '.OO.OMMMMMMO.OO.',
      'O..OOEMMMMEOO..O',
      '..O.OMMMMMMO.O..',
      '.O..OMTOOTMO..O.',
      'O..O.OOOOOO.O..O',
      '...O........O...',
      '................',
      '................',
    ],
    brute: [
      '................',
      '.....OOOOOO.....',
      '....OMMMMMMO....',
      '...OMEMMMMEMO...',
      '...OMMMMMMMMO...',
      '...OMTMTTMTMO...',
      '.OOOOMMMMMMOOOO.',
      'OMMMMMMMMMMMMMMO',
      'OMMOMMLLLLMMOMMO',
      'OMMOMMMMMMMMOMMO',
      'ODDOMMMMMMMMODDO',
      '.OO.OAAAAAAO.OO.',
      '....OMMOOMMO....',
      '....OMMOOMMO....',
      '...ODDDOODDDO...',
      '...OOOOOOOOOO...',
    ],
    slime: [
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '......OOOO......',
      '....OOMMMMOO....',
      '...OMLLMMMMMO...',
      '..OMLMMMMMMMMO..',
      '..OMMEMMMMEMMO..',
      '.OMMMMMMMMMMMMO.',
      '.OMMMMMDDMMMMMO.',
      '.ODMMMMMMMMMMDO.',
      '..ODDDDDDDDDDO..',
      '...OOOOOOOOOO...',
    ],
    ghost: [
      '................',
      '.....OOOOOO.....',
      '....OMMMMMMO....',
      '...OMLMMMMMMO...',
      '...OMDDMMDDMO...',
      '...OMDEMMDEMO...',
      '...OMMMMMMMMO...',
      '..OMMMMDDMMMMO..',
      '..OMMMMMMMMMMO..',
      '.OMLMMMMMMMMLMO.',
      '.OMMOMMMMMMOMMO.',
      '..OO.OMMMMMO.O..',
      '.....OMMMMDO....',
      '......OMDDO.....',
      '.......OO.......',
      '................',
    ],
    chest: [
    '................',
    '................',
    '................',
    '................',
    '..OOOOOOOOOOOO..',
    '.OAMMMMMMMMMMAO.',
    '.OMMMMMMMMMMMMO.',
    '.OAAAAAAAAAAAAO.',
    '.OTOTOTOTOTOTOO.',
    '.OOEOOOOOOOOEOO.',
    '.OTOTOTOTOTOTOO.',
    '.OAAAAAAAAAAAAO.',
    '.OMMMMMAAMMMMMO.',
    '.OMMMMMAAMMMMMO.',
    '.ODDDDDDDDDDDDO.',
    '..OOOOOOOOOOOO..',
  ],
  demon: [
    '..O..........O..',
    '.OAO........OAO.',
    '.OAAO.OOOO.OAAO.',
    '..OAOOMMMMOOAO..',
    '...OMMMMMMMMO...',
    '..OMMEMMMMEMMO..',
    '..OMMMMMMMMMMO..',
    'OO.OMTMTTMTMO.OO',
    'ODO.OMMMMMMO.ODO',
    'ODDOOMMLLMMOODDO',
    'ODDDOMMMMMMODDDO',
    '.ODDOMMMMMMODDO.',
    '..OOOMMOOMMOOO..',
    '....OMMOOMMO....',
    '...ODDDOODDDO...',
    '...OOOOOOOOOO...',
  ],
  drake: [
      '................',
      '..........OO....',
      '.OO......OAAO...',
      'OEMO....OAAAAO..',
      'OMMMO..OAAAAAAO.',
      '.OTMMO.OAAAAAAAO',
      '..OOMMOAAAAAOOO.',
      '....OMMMMAAOO...',
      '....OMMMMMMMO...',
      '...OMMLLMMMMMO..',
      '...OMMLLMMMMMMO.',
      '....OMMMMMMMMDDO',
      '....OMOOMMOOODDO',
      '....OO..OO...OO.',
      '................',
      '................',
    ],
    // 바다뱀 (마리솔 3장): 다리 없이 똬리에서 머리를 쳐든 뱀 — 이동 부류 none (tools/art/specs/gait_classes.json enemy_tpl)
    serpent: [
      '................',
      '...OOOO.........',
      '..OMMMMOO.......',
      '.OMEMMMAAO......',
      'OMMMMMMMAO......',
      'OTTTOMMMMO......',
      '.OOOOMMMLO......',
      '....OMMMLO......',
      '....OMMMLO...O..',
      '....OMMMLO..OAO.',
      '...OMMMLLO.OMAO.',
      '..OMMMLLO..OMO..',
      '.OMMMLLMMOOMMO..',
      '.OMDDOOMMMMMDO..',
      '.ODDO..ODDDDO...',
      '..OO....OOOO....',
    ],
  };

  function monster(name, scale = 2, frame = 0, flash = false) {
    const key = `mon|${name}|${scale}|${frame}|${flash}`;
    if (cache.has(key)) return cache.get(key);
    const def = ENEMIES[name] || ENEMIES['고블린'];
    const rows = MONSTER_TPL[def.tpl];
    const pal = { O: OUTLINE, T: '#ffffff', A: '#7a5236', ...def.pal };
    const c = canvas(16 * scale, 17 * scale, true);   // D33: 시트 없는 괴물 — 전투 opaqueBox 가 읽는다
    const ctx = c.getContext('2d');
    rows.forEach((row, y) => row.split('').forEach((ch, x) => {
      if (ch === '.') return;
      let dy = y;
      if (frame === 1) dy = def.tpl === 'slime' ? y + (y < 10 ? 1 : 0) : (y < 11 ? y + 1 : y);
      ctx.fillStyle = flash ? (ch === 'O' ? '#ffffff' : '#ffe8e8') : (pal[ch] || pal.M);
      ctx.fillRect(x * scale, dy * scale, scale, scale);
    }));
    cache.set(key, c);
    return c;
  }

  // ───────── 장비 아이콘 ─────────
  const ITEM_ICONS = {
    sword:   ['.......M', '......MO', '.....MO.', '....MO..', '.W.MO...', '..WO....', '.WOW....', 'W.......'],
    bow:     ['..WWO...', '.W..S...', 'W...S...', 'W...SMM.', 'W...S...', 'W...S...', '.W..S...', '..WWO...'],
    staff:   ['.....MM.', '....MLLM', '....MLLM', '.....MM.', '....W...', '...W....', '..W.....', '.W......'],
    dagger:  ['........', '......M.', '.....MO.', '....MO..', '..WMO...', '...W....', '..W.....', '........'],
    mace:    ['....MMM.', '....MLM.', '....MMM.', '...W....', '..W.....', '.W......', 'W.......', '........'],
    plate:   ['.MM..MM.', 'MMMMMMMM', 'MMLMMLMM', '.MMMMMM.', '.MMLLMM.', '.MMMMMM.', '.MM..MM.', '........'],
    leather: ['.WW..WW.', 'WWWWWWWW', 'WWMWWMWW', '.WWWWWW.', '.WWMMWW.', '.WWWWWW.', '.WW..WW.', '........'],
    robe:    ['..C..C..', '.CCCCCC.', '.CCMMCC.', '.CCCCCC.', 'CCCMMCCC', 'CCCCCCCC', 'CCCCCCCC', '........'],
    ring:    ['...LL...', '..LMML..', '...MM...', '..M..M..', '.M....M.', '.M....M.', '..M..M..', '...MM...'],
    amulet:  ['.W....W.', '..W..W..', '...WW...', '...MM...', '..MLLM..', '..MLLM..', '...MM...', '........'],
    herb:    ['....G...', '...GLG..', '..GLGLG.', '...GGG..', '....W...', '...GW...', '..G.W...', '....W...'],
  };

  function itemIcon(base, tier = 1, scale = 2) {
    const key = `item|${base}|${tier}|${scale}`;
    if (cache.has(key)) return cache.get(key);
    const metal = tier ? TIERS[tier].color : '#d6dde4';
    const pal = { M: metal, L: '#ffffff', O: shade(metal, -70), W: '#8a5a2b', S: '#e8e4d8', C: tier >= 3 ? '#3d4a9c' : '#6b5a7a', G: '#4fa84a' };
    if (base === 'herb') pal.L = '#a7d26a';
    const c = canvas(8 * scale, 8 * scale);
    const ctx = c.getContext('2d');
    ITEM_ICONS[base].forEach((row, y) => row.split('').forEach((ch, x) => {
      if (ch === '.') return;
      ctx.fillStyle = pal[ch]; ctx.fillRect(x * scale, y * scale, scale, scale);
    }));
    cache.set(key, c);
    return c;
  }

  // 깃발 (용병단·세력 문장): 8x10 픽셀
  function flag(color, accent = '#d9a441', scale = 2, mark = 0) {
    const key = `flag|${color}|${accent}|${scale}|${mark}`;
    if (cache.has(key)) return cache.get(key);
    const c = canvas(8 * scale, 10 * scale);
    const ctx = c.getContext('2d');
    const P = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x * scale, y * scale, w * scale, h * scale); };
    P(0, 0, 1, 10, '#5a3a20');
    P(1, 0, 7, 7, OUTLINE);
    P(1, 1, 6, 5, color);
    P(1, 7, 3, 2, OUTLINE); P(5, 7, 3, 2, OUTLINE);
    P(1, 6, 3, 2, color); P(5, 6, 2, 2, color);
    const marks = [
      [[3, 2], [4, 2], [3, 3], [4, 3]],                 // 사각
      [[3, 2], [4, 3], [3, 4], [2, 3]],                 // 마름모
      [[2, 2], [5, 2], [3, 3], [4, 3], [3, 4], [4, 4]], // 늑대
      [[3, 1], [3, 2], [3, 3], [3, 4], [2, 2], [4, 2]], // 검
    ];
    marks[mark % marks.length].forEach(([x, y]) => P(x, y, 1, 1, accent));
    cache.set(key, c);
    return c;
  }

  // ───────── 작은 표시 아틀라스 ui/map_marks (G75, 계획 12-05 CG7·CG8·CG9·CG12) ─────────
  // 80×20 그림, 칸 = 그림 높이(20px) 4개: 깃발 틀 큰(16×20)·작은(8×10) — A14 옷·장식 열쇠 색, 수도 별, 보스 표식. 게임 픽셀 1:1 도트.
  // Art.cell·Art.grid(128px 칸 전용)로 읽지 않는다. 그림이 없거나 아직 안 불러졌거나 픽셀을 못 읽으면 null → 부르는 쪽이 코드 그림.
  const MARK_ID = 'ui/map_marks', MARK_KEYS = ['flag', 'flag_small', 'capital', 'boss'];
  // 칸 name 을 불투명 bbox 로 자른 캔버스 (캐시)
  function markArt(name) {
    const i = MARK_KEYS.indexOf(name);
    const im = i >= 0 && typeof Art !== 'undefined' && Art.image ? Art.image(MARK_ID) : null;
    if (!im) return null;
    const key = `mark|${name}`;
    if (cache.has(key)) return cache.get(key);
    const cell = im.naturalHeight;
    if (!cell || im.naturalWidth < (i + 1) * cell) return null;
    const t = canvas(cell, cell, true), tg = t.getContext('2d');   // D33: 읽는 캔버스
    tg.drawImage(im, i * cell, 0, cell, cell, 0, 0, cell, cell);
    let d;
    try { d = tg.getImageData(0, 0, cell, cell).data; } catch (e) { cache.set(key, null); return null; } // file:// 등: 코드 그림으로
    let x0 = cell, y0 = cell, x1 = -1, y1 = -1;
    for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
      if (!d[(y * cell + x) * 4 + 3]) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x1 < 0) { cache.set(key, null); return null; }
    const c = canvas(x1 - x0 + 1, y1 - y0 + 1, true);   // D33: flagArt 가 이것을 읽는 캔버스에 옮겨 그린다 (GPU 원본이면 거기서 기다린다)
    c.getContext('2d').drawImage(t, x0, y0, c.width, c.height, 0, 0, c.width, c.height);
    cache.set(key, c);
    return c;
  }
  // 깃발 틀(칸 0 큰 16×20 / 칸 1 작은 8×10)을 천 color·표식 accent 로 칠해 scale 배(정수, 최근접) 키운 캔버스 (캐시). 장대는 왼쪽 끝 열.
  function flagArt(color, accent = '#e8e4d8', scale = 1, small = false) {
    const key = `flagart|${color}|${accent}|${scale}|${small ? 1 : 0}`;
    if (cache.has(key)) return cache.get(key);
    const src = markArt(small ? 'flag_small' : 'flag');
    if (!src) return null;
    const c = canvas(src.width, src.height, true);   // D33: 읽는 캔버스
    c.getContext('2d').drawImage(src, 0, 0);
    try { recolorKeys(c, null, { outfit: color, accent }); } catch (e) { return null; }
    const s = Math.max(1, Math.round(scale));
    let out = c;
    if (s > 1) {
      out = canvas(c.width * s, c.height * s);
      const g = out.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(c, 0, 0, out.width, out.height);
    }
    cache.set(key, out);
    return out;
  }

  const setSmallPre = (v) => { SMALL_PRE = !!v; };
  return { merc, mercArt, mercTemplate, recolorKeys, setSmallPre, standee, standeeIdle, standeeAnim, monster, icon, itemIcon, flag, markArt, flagArt, clone, shade, OUTLINE };
})();
