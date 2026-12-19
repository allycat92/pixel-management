// 외부 그림(일러스트) 불러오기: 기본 목록과 공격대 문장을 합쳐 쓰고,
// 없는 그림은 각 화면이 기존 코드 생성 도트로 대신한다. (그림 작업 절차는 art/README.md)
'use strict';

const Art = (() => {
  let manifest = {}, manifestPending = false;
  const images = {};
  // D33: 픽셀을 읽는(getImageData) 캔버스는 처음 getContext 때 willReadFrequently 를 준다 — GPU 캔버스를 읽으면 GPU 일을 다 기다려
  //  재생·보고 창에서 수 초 멈췄다(D33 측정). 같은 캔버스의 뒤 getContext 는 처음 옵션을 그대로 쓴다. 그림 결과(픽셀)는 같다.
  const RD = { willReadFrequently: true };
  // 시트 PNG 는 같은 이름으로 덮어쓴다. manifest 만 새로 받으면 브라우저가 옛 PNG 를 새 칸 정보로 그릴 수 있다(달리기 칸이 비어 보임).
  // 그래서 그림 주소에 항목 내용의 짧은 해시(?v=)를 붙인다 — 항목(크기·동작)이 바뀌면 주소도 바뀐다.
  // 항목이 그대로인 다시 그리기(같은 크기·칸)는 주소가 같으므로 tools/serve.py(no-cache)나 강력 새로고침이 있어야 새 PNG 가 보인다.
  function verOf(entry) {
    const str = JSON.stringify(entry) || '';
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(36);
  }
  const urlOf = (entry) => (entry && typeof entry.file === 'string' ? `${entry.file}${entry.file.includes('?') ? '&' : '?'}v=${verOf(entry)}` : '');

  // 처음 받은 시트가 실패하면 두 번만 다시 받는다. 그동안 실패한 Image 를
  // 남겨 두어 beforeBattle 의 첫 프레임 대기를 늘리지 않는다.
  const RETRY_MS = [1000, 3000];
  function retrySheet(id, url, failed, n = 0) {
    if (n >= RETRY_MS.length || images[id] !== failed) return;
    setTimeout(() => {
      if (images[id] !== failed) return;
      const next = new Image();
      next.addEventListener('load', () => {
        if (images[id] !== failed) return;
        images[id] = next;
        delete sheetCache[id];
      }, { once: true });
      next.addEventListener('error', () => retrySheet(id, url, failed, n + 1), { once: true });
      next.src = url + '&r=' + (n + 1);
    }, RETRY_MS[n]);
  }

  async function load() {
    manifestPending = true;
    try {
      try {
        const res = await fetch('assets/art/manifest.json', { cache: 'no-cache' });
        if (res.ok) manifest = await res.json();
      } catch (e) { manifest = {}; }
      manifest['ui/raid_emblems'] = {file:'art/ui/raid_emblems.png', w:640, h:256};
      manifest['ui/mythic_emblems'] = {file:'art/ui/mythic_emblems.png', w:512, h:256};
      // 전투 컷인처럼 캔버스·즉시 표시에 쓰는 그림은 미리 받아 둔다.
      // Q91: 첫 화면을 그린 뒤 조금씩 (새로고침 직후 한 작업에서 Image 330여 개를 만들어 첫 그림·첫 터치가 늦었다 — 느린 폰 300ms 대).
      //  그사이 화면이 찾는 그림은 want 가 그 자리에서 받기 시작한다 (image·sheetReadyState)
      const ids = Object.keys(manifest);
      let i = 0;
      const chunk = () => {
        for (const end = Math.min(ids.length, i + 24); i < end; i++) { want(ids[i]); want(`${ids[i]}#small`); }
        if (i < ids.length) setTimeout(chunk, 0);
      };
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => setTimeout(chunk, 0));
      else setTimeout(chunk, 0);
    } finally { manifestPending = false; }
  }
  // 그림 하나를 받기 시작한다 (이미 받는 중이면 그것). '<id>#small' 은 길드 홀용 작은 판 (tools/art/sheets.py — 계획 12-05 §3.1)
  function want(id) {
    if (images[id]) return images[id];
    const small = id.endsWith('#small'), a = manifest[small ? id.slice(0, -6) : id];
    if (!a || (small && !(a.small && typeof a.small.file === 'string'))) return null;
    const im = new Image(), url = urlOf(small ? a.small : a);
    images[id] = im;
    if (!small && a.sheet && url) im.addEventListener('error', () => retrySheet(id, url, im), { once: true });
    im.src = url;
    return im;
  }

  const has = (id) => !!(id && manifest[id]);
  // <img> 요소 (없으면 null)
  function img(id, cls = '') {
    if (!has(id)) return null;
    const i = document.createElement('img');
    i.src = urlOf(manifest[id]);
    i.alt = '';
    i.className = `art ${cls}`;
    i.draggable = false;
    return i;
  }

  // 인물별 그림 id
  const idOf = {
    merc: (m) => (m.cap ? `portrait/captain/${m.cap}` : m.hero ? `portrait/hero/${m.hero}` : null),
    look: (look) => (look && look.cap ? `portrait/captain/${look.cap}` : look && look.hcls ? null : null),
    captain: (key) => `portrait/captain/${key}`,
    hero: (key) => `portrait/hero/${key}`,
    boss: (cal) => `portrait/boss/${cal}`,
    event: (key) => `event/${key}`,
    // 전투용 스프라이트 시트 id
    sheet: {
      captain: (key) => `sheet/captain/${key}`,
      hero: (key) => `sheet/hero/${key}`,
      class: (key) => `sheet/class/${key}`,
      monster: (name) => `sheet/monster/${name}`,
      npc: (key) => `sheet/npc/${key}`, // 길드 홀 NPC (주점 주인 sheet/npc/barkeep) — 대기 자세 한 장
      merc: (tpl) => `sheet/merc/${tpl}`, // 일반 단원 전신 틀 (Sprites.mercTemplate: <직업>_<s|l>_<1|2>, A14 열쇠 색) — 대기 자세 한 장
      // 'portrait/captain/x' → 'sheet/captain/x'
      fromArt: (art) => (art && art.startsWith('portrait/') ? `sheet/${art.slice(9)}` : null),
    },
  };

  // 캔버스에 그릴 그림 (불러오기가 끝난 것만)
  const image = (id) => { const im = images[id] || (id && want(id)); return im && im.complete && im.naturalWidth ? im : null; };   // Q91: 아직 안 받은 그림은 지금 받기 시작

  // ───────── 스프라이트 시트 ─────────
  // manifest 의 sheet 항목: { cell:[w,h], anchor:[x,y], facing, frames:[[x,y]...], anims:{ idle:{from,to,ms[]}, ... } }
  //   tint (직업 시트만, 선택): { outfit:['#rrggbb'...], accent:[...] } — 제복·장식에 쓴 열쇠 색. 전투에서 진영 색으로 바꿔 칠한다.
  // 불러오기가 끝난 시트만 { img, meta } 로 돌려준다 (없으면 null → 코드 생성 도트로 대신)
  const sheetCache = {};
  function sheet(id) {
    if (!id || !manifest[id] || !manifest[id].sheet) return null;
    const im = image(id);
    if (!im) return null;
    let s = sheetCache[id];
    if (!s) {
      const meta = manifest[id].sheet;
      const anims = {};
      Object.entries(meta.anims || {}).forEach(([k, a]) => {
        const ms = a.ms && a.ms.length ? a.ms : Array.from({ length: a.to - a.from + 1 }, () => 120);
        anims[k] = { from: a.from, to: a.to, ms, total: ms.reduce((x, y) => x + y, 0) };
      });
      if (!anims.idle) anims.idle = { from: 0, to: 0, ms: [1000], total: 1000 };
      s = sheetCache[id] = { id, img: im, meta: { ...meta, facing: meta.facing || 1, anims } };
    }
    return s;
  }
  // 작은 판: { img, meta: { cell:[w,h], anchor:[x,y], frames:n } } (불러오기가 끝난 것만, 없으면 null → 부르는 쪽이 실시간 축소)
  function small(id) {
    const m = id && manifest[id] && manifest[id].small;
    if (!m || !(m.frames > 0) || !m.cell || !m.anchor) return null;
    const im = image(`${id}#small`);
    return im ? { img: im, meta: m } : null;
  }
  // 애니메이션 고르기: 없는 동작은 비슷한 것으로 (walk/attack/hit → idle, cast → attack)
  const ANIM_FALLBACK = { cast: 'attack', walk: 'idle', attack: 'idle', hit: 'idle', die: 'hit' };
  function anim(meta, name) {
    let n = name;
    for (let i = 0; i < 4 && n; i++) {
      if (meta.anims[n]) return meta.anims[n];
      n = ANIM_FALLBACK[n];
    }
    return meta.anims.idle;
  }
  // 전투 유닛 → 시트: 직속 단원은 초상화 id 에서, 일반 병사는 직업(상위 → 기본), 괴물은 이름으로
  function matchSheet(u, read) {
    if (!u) return null;
    if (u.art) { const s = read(idOf.sheet.fromArt(u.art)); if (s) return s; }
    if (u.mon) return read(idOf.sheet.monster(u.mon));
    if (u.capKey) { const s = read(idOf.sheet.captain(u.capKey)); if (s) return s; }
    if (u.heroKey) { const s = read(idOf.sheet.hero(u.heroKey)); if (s) return s; }
    const lk = u.look || {};
    if (lk.cap) { const s = read(idOf.sheet.captain(lk.cap)); if (s) return s; }
    // 제복 색이 필요한 직업 시트는 바꿔 칠할 열쇠 색(sheet.tint)이 있는 것만 허용한다.
    for (const k of [lk.master, lk.adv, u.cls, lk.cls]) {
      if (!k) continue;
      const id = idOf.sheet.class(k);
      if (lk.tint && !manifest[id]?.sheet?.tint) continue;
      const s = read(id);
      if (s) return s;
    }
    return null;
  }
  const sheetFor = (u) => matchSheet(u, sheet);
  // 시트의 대기 자세 첫 칸 한 장 (UI 큰 그림용 캔버스, 칸 크기 그대로·캐시). 시트가 없거나 아직 안 불러졌으면 null
  const idleCache = {};
  function idleFrame(id) {
    const s = sheet(id);
    if (!s) return null;
    if (idleCache[id] && idleCache[id].img === s.img) return idleCache[id].cv;
    const f = s.meta.frames && s.meta.frames[anim(s.meta, 'idle').from], [w, h] = s.meta.cell || [];
    if (!f || !(w > 0) || !(h > 0) || typeof document === 'undefined') return null;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    cv.getContext('2d', RD).drawImage(s.img, f[0], f[1], w, h, 0, 0, w, h);   // D33: ui.js fitFrame 이 픽셀을 읽는다
    idleCache[id] = { img: s.img, cv };
    return cv;
  }

  // ───────── 직업 시트 바꿔 칠하기 (전투·UI 공용, 계획 2026-12-05 §3.3 — js/battle.js 에서 옮김, 결과 같음) ─────────
  // 직업 시트(sheet/class/*)의 열쇠 색(meta.tint.outfit/accent)을 tint 색으로 옮기되, 열쇠 색끼리의 밝기 비(명암 단계)는 그대로 둔다 (toneRamp).
  const hexRgb = (h) => { const n = parseInt(String(h).replace('#', '').slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const lumOf = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
  // 열쇠 색 단계(명암) → 진영 색 단계. 진영 색의 밝기를 역할별 기준 밝기로 누르고(무릎 knee 위는 slope 만큼만 밝아진다, 아주 어두운 색은
  // floor 까지 올린다) 그 밝기에 열쇠 색끼리의 밝기 비(명암 대비)를 곱한다. 밝은 단계는 TONE_HI 위에서 TONE_MAX 로 부드럽게 눌러
  // (순서·간격은 남기고) 255 를 넘는 채널은 자르지 않고 같은 밝기의 회색 쪽으로 채도를 줄여 넣는다 — 예전처럼 곱한 뒤 자르면 밝은 두 단계가
  // 같은 노랑으로 뭉개졌다 (금빛 용병단 #c58f1e, 자유도시 장식 #f2c94c). 채도도 TONE_CHROMA 까지.
  // 장식(accent)은 얼굴 가리개(궁수 복면·도적 두건)에도 쓰이므로 무릎을 더 낮게: 밝은 장식 색이 얼굴을 노란 덩어리로 만들지 않게.
  // tools/art/sheets.py tone_ramp 와 같은 규칙.
  const TONE = { outfit: { floor: 50, knee: 130, slope: 0.5 }, accent: { floor: 64, knee: 100, slope: 0.4 } };
  const TONE_HI = 170, TONE_MAX = 240, TONE_CHROMA = 150;
  function toneRamp(list, target, role) {
    const t = TONE[role] || TONE.outfit;
    const lt = lumOf(target);
    const base = lt > t.knee ? t.knee + (lt - t.knee) * t.slope : Math.max(lt, t.floor);
    const mean = list.reduce((a, k) => a + lumOf(k), 0) / list.length || 1;
    return list.map((k) => {
      let want = base * lumOf(k) / mean;
      if (want > TONE_HI) want = TONE_MAX - (TONE_MAX - TONE_HI) * Math.exp(-(want - TONE_HI) / (TONE_MAX - TONE_HI));
      let c = lt > 1 ? target.map((v) => v * want / lt) : [want, want, want];
      const mx = Math.max(...c), mn = Math.min(...c);
      let f = mx - mn > TONE_CHROMA ? TONE_CHROMA / (mx - mn) : 1;          // 채도 한도
      if (mx > 255) f = Math.min(f, (255 - want) / Math.max(1e-6, mx - want)); // 색 영역 안으로 (밝기 유지)
      if (f < 1) c = c.map((v) => want + (v - want) * Math.max(0, f));
      return c.map((v) => Math.max(0, Math.min(255, Math.round(v))));
    });
  }
  // 캔버스 c 의 열쇠 색(keys = meta.tint)을 tint({outfit, accent}) 색 단계로 바꿔 칠한다 (제자리). 픽셀을 읽을 수 없으면 예외 — 부르는 쪽이 잡는다
  function recolorCanvas(c, keys, tint) {
    const x = c.getContext('2d', RD);   // D33: 이미 만든 캔버스면 처음 옵션 그대로 — 만드는 쪽이 RD 로 먼저 연다
    const id = x.getImageData(0, 0, c.width, c.height), d = id.data;
    const map = new Map();
    ['outfit', 'accent'].forEach((role) => {
      const list = (keys[role] || []).map(hexRgb);
      if (!list.length || !tint[role]) return;
      const ramp = toneRamp(list, hexRgb(tint[role]), role);
      list.forEach((k, j) => map.set((k[0] << 16) | (k[1] << 8) | k[2], ramp[j]));
    });
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const to = map.get((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
      if (to) { d[i] = to[0]; d[i + 1] = to[1]; d[i + 2] = to[2]; }
    }
    x.putImageData(id, 0, 0);
  }
  // 직업 시트 전체를 tint 색으로 칠한 사본 { img, key } (시트·색 조합마다 한 번만 만든다). 직업 시트가 아니거나 열쇠 색이 없으면 null,
  // 픽셀을 읽을 수 없으면 null(원본 그대로)
  const recolorCache = new Map();
  function recolorSheet(sh, tint) {
    const keys = sh.meta.tint;
    if (!keys || !sh.id.startsWith('sheet/class/')) return null;
    const lt = tint || {};
    const ck = `${sh.id}|${lt.outfit || ''}|${lt.accent || ''}`;
    if (recolorCache.has(ck)) return recolorCache.get(ck);
    let out = null;
    try {
      const W0 = sh.img.naturalWidth || sh.img.width, H0 = sh.img.naturalHeight || sh.img.height;
      const c = document.createElement('canvas');
      c.width = W0; c.height = H0;
      c.getContext('2d', RD).drawImage(sh.img, 0, 0);   // D33: 읽는 캔버스 — 전투 opaqueBox 도 이 사본에서 칸을 읽는다
      recolorCanvas(c, keys, lt);
      out = { img: c, key: ck };
    } catch (e) { out = null; /* 픽셀을 읽을 수 없으면 원본 그대로 */ }
    // D33: 넘치면 통째로 비우지 않고 가장 오래된 것만 버린다 (비우면 쓰던 제복 시트를 재생 중에 다시 칠하고 다시 읽었다)
    if (recolorCache.size >= 64) recolorCache.delete(recolorCache.keys().next().value);
    recolorCache.set(ck, out);
    return out;
  }

  // 준비 여부에는 가장 먼저 등록된 후보를 쓴다. 대장 시트가 아직 오는데
  // 일반 직업 시트만 준비됐다고 시작하지 않는다. 실패한 그림은 다음 후보로 넘긴다.
  const PENDING_SHEET = Symbol('pending sheet');
  function sheetReadyState(id) {
    if (!manifest[id]?.sheet) return null;
    const im = images[id] || want(id);   // Q91
    if (!im) return null;
    return im.complete ? (im.naturalWidth ? im : null) : PENDING_SHEET;
  }

  // 첫 프레임 하나의 기한: manifest도 같은 1.5초 안에서 기다린다.
  // 관련 시트만 지켜보고, 이미 준비됐거나 그릴 것이 없으면 즉시 시작한다.
  // 반환한 함수는 결과 보기·새 게임에서 아직 기다리는 관전을 취소한다.
  function beforeBattle(units, start) {
    const pending = () => manifestPending || units.some((u) => matchSheet(u, sheetReadyState) === PENDING_SHEET);
    const deadline = performance.now() + 1500;
    if (!pending()) { start(); return null; }
    let timer;
    const check = () => {
      const left = deadline - performance.now();
      if (left <= 0 || !pending()) start();
      else timer = setTimeout(check, Math.min(30, left));
    };
    timer = setTimeout(check, 30);
    return () => clearTimeout(timer);
  }

  // manifest 항목 그대로 (없으면 null). 지도 그림(map/erden)의 coast 처럼 그림이 무엇에 맞춰 그려졌는지 볼 때
  const meta = (id) => (id && manifest[id]) || null;

  // ───────── 아이콘·상징물 아틀라스 (ui/*: 128px 칸) ─────────
  // 칸 수는 manifest 의 그림 크기(w/128 × h/128)에서 읽는다 — 아틀라스가 자라도(enemy_emblems_erden 7×4 → 7×8) 코드를 안 고친다.
  // 크기가 없는 항목이면 null (부르는 쪽이 자기 기본값을 쓴다)
  const ATLAS_CELL = 128;
  function grid(id) {
    const m = meta(id);
    if (!m || !(m.w > 0) || !(m.h > 0)) return null;
    return { cols: Math.max(1, Math.round(m.w / ATLAS_CELL)), rows: Math.max(1, Math.round(m.h / ATLAS_CELL)) };
  }
  // 아틀라스 i 번 칸을 px×px 캔버스로 (반씩 줄여 작은 크기에서도 덜 뭉개지게, 캐시). 그림이 없거나 아직 안 불러졌으면 null → 부르는 쪽이 코드 그림
  // edge: 지도·장면 위 작은 표시용 — 1px 어두운 테두리를 두르고 조금 밝힌다 (캔버스가 사방 1px 커져 (px+2)², 부르는 쪽이 1px 당겨 그린다)
  const cellCache = new Map();
  function cell(id, i, px, edge = false) {
    if (!(i >= 0) || !(px > 0) || typeof document === 'undefined') return null;
    const key = `${id}#${i}@${px}${edge ? 'e' : ''}`;
    if (cellCache.has(key)) return cellCache.get(key);
    const im = image(id), g = grid(id);
    if (!im || !g || i >= g.cols * g.rows) return null;
    let src = im, sx = (i % g.cols) * ATLAS_CELL, sy = Math.floor(i / g.cols) * ATLAS_CELL, size = ATLAS_CELL;
    while (size / 2 >= px) {
      const half = document.createElement('canvas'); half.width = half.height = size / 2;
      const hc = half.getContext('2d', edge ? RD : undefined); hc.imageSmoothingEnabled = true; hc.imageSmoothingQuality = 'high';   // D33: 읽는 out 의 원본도 CPU 쪽
      hc.drawImage(src, sx, sy, size, size, 0, 0, size / 2, size / 2);
      src = half; sx = 0; sy = 0; size /= 2;
    }
    let out = document.createElement('canvas'); out.width = out.height = px;
    const oc = out.getContext('2d', edge ? RD : undefined); oc.imageSmoothingEnabled = true; oc.imageSmoothingQuality = 'high';   // D33: edge 는 읽는다
    oc.drawImage(src, sx, sy, size, size, 0, 0, px, px);
    if (edge) {
      // 테두리는 진한 픽셀(알파 > 160)만 두른다 — 줄이며 생긴 옅은 가장자리까지 두르면 칼 사이가 메워져 어두운 네모가 된다
      // 픽셀을 못 읽으면(다른 출처 그림 등) 예외가 매 프레임 그리기를 멈추지 않게 null 을 캐시한다 → 부르는 쪽이 코드 그림
      const sil = document.createElement('canvas'); sil.width = sil.height = px;
      const sc = sil.getContext('2d');
      let d;
      try { d = oc.getImageData(0, 0, px, px); } catch (e) { cellCache.set(key, null); return null; }
      const sd = sc.createImageData(px, px);
      for (let k = 0; k < d.data.length; k += 4) if (d.data[k + 3] > 160) { sd.data[k] = 0x1b; sd.data[k + 1] = 0x14; sd.data[k + 2] = 0x20; sd.data[k + 3] = 255; }
      sc.putImageData(sd, 0, 0);
      const box = document.createElement('canvas'); box.width = box.height = px + 2;
      const bc = box.getContext('2d');
      for (let dy = 0; dy <= 2; dy++) for (let dx = 0; dx <= 2; dx++) if (dx !== 1 || dy !== 1) bc.drawImage(sil, dx, dy);
      bc.filter = 'brightness(1.35)';   // 필터를 모르는 브라우저는 그냥 그린다
      bc.drawImage(out, 1, 1);
      out = box;
    }
    cellCache.set(key, out);
    return out;
  }
  // ui/ui_icons 칸 순서 (UI 글 아이콘·길드 홀·지도·전투가 함께 쓴다)
  const UI_ICON_KEYS = ['coin', 'star', 'skull', 'war', 'crown', 'aide', 'landmark', 'feather', 'branch', 'scroll', 'lock', 'warn', 'promo', 'injured'];
  // 캔버스용 UI 아이콘 한 칸 (없으면 null → 코드 그림). edge 는 cell 과 같다
  const uiIcon = (name, px, edge = false) => cell('ui/ui_icons', UI_ICON_KEYS.indexOf(name), px, edge);
  return { load, has, img, image, meta, idOf, sheet, small, anim, sheetFor, idleFrame, recolorSheet, recolorCanvas, beforeBattle, grid, cell, uiIcon, UI_ICON_KEYS, count: () => Object.keys(manifest).length };
})();
