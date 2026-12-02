// 대륙 지도: 지방을 다스리는 세력 색으로 칠하고, 지형 장식·전선·수도·지부·출격 중인 용병단을 그린다
'use strict';

const WorldMap = (() => {
  let W = MAP_W, H = MAP_H; // 설치된 세계의 지도 크기 (세계 1: 320×180, 세계 2: 640×360 — create 에서 세계가 바뀌면 다시 잰다)
  let builtWorld = null; // owner·terrainLayer 를 만든 세계 정의
  let owner = null;     // 픽셀별 지방 키
  let terrainLayer = null;
  let baseKey = '', base = null;
  let selected = 'royal';
  let raf = null;

  function px(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); }
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

  function buildOwner() {
    owner = new Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) owner[y * W + x] = provinceAt(x, y);
  }

  // 지형 장식 (세력이 바뀌어도 그대로)
  function buildTerrain() {
    terrainLayer = document.createElement('canvas'); terrainLayer.width = W; terrainLayer.height = H;
    const c = terrainLayer.getContext('2d');
    const rnd = (i) => (Math.sin(i * 91.7) + 1) / 2;
    PROVINCE_KEYS.forEach((k, idx) => {
      const [rx, ry] = PROVINCES[k].pos;
      const t = PROVINCES[k].terrain;
      for (let i = 0; i < 16; i++) {
        const a = rnd(i + idx * 13) * Math.PI * 2, d = 6 + rnd(i * 3 + idx) * 18;
        const x = Math.round(rx + Math.cos(a) * d * 1.1), y = Math.round(ry + Math.sin(a) * d * 0.8);
        if (owner[y * W + x] !== k) continue;
        if (t === 'forest') { px(c, x, y - 3, 3, 3, 'rgba(20,50,20,0.75)'); px(c, x + 1, y, 1, 1, '#5a3a20'); }
        else if (t === 'swamp') { if (i % 2) px(c, x, y, 4, 1, 'rgba(30,50,50,0.7)'); else px(c, x, y - 2, 1, 3, '#8a9a4a'); }
        else if (t === 'desert') { px(c, x, y, 5, 1, 'rgba(150,110,50,0.7)'); px(c, x + 1, y - 1, 3, 1, 'rgba(240,210,140,0.7)'); }
        else if (t === 'frost' || t === 'mountain') {
          for (let q = 0; q < 4; q++) px(c, x + 3 - q, y - 4 + q, q * 2 + 1, 1, q < 1 ? (t === 'frost' ? '#ffffff' : '#f39c12') : 'rgba(40,30,30,0.6)');
        } else if (t === 'holy') { if (i % 3 === 0) { px(c, x, y - 3, 1, 4, '#f2ecd8'); px(c, x - 1, y - 2, 3, 1, '#f2ecd8'); } }
        else if (i % 2) { px(c, x, y, 2, 1, 'rgba(200,240,150,0.6)'); }
      }
    });
  }

  // 정치 지도 (소유 세력이 바뀔 때마다 다시 그림)
  function buildBase() {
    const s = Game.state;
    base = document.createElement('canvas'); base.width = W; base.height = H;
    const c = base.getContext('2d');
    const img = c.createImageData(W, H);
    const colOf = {};
    PROVINCE_KEYS.forEach((k) => {
      const f = s.provinces[k].owner;
      const fc = hex(FACTIONS[f].color), tc = hex(TERRAIN[PROVINCES[k].terrain].color);
      colOf[k] = fc.map((v, i) => Math.round(v * 0.85 + tc[i] * 0.15));
    });
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x, o = i * 4;
        const p = owner[i];
        let col;
        if (!p) col = ((x * 3 + y * 5) % 37 === 0 || (x + y * 2) % 53 === 0) ? [51, 68, 122] : [36, 48, 94];
        else {
          col = colOf[p];
          const l = x > 0 ? owner[i - 1] : p, u = y > 0 ? owner[i - W] : p;
          const coast = !l || !u || (x < W - 1 && !owner[i + 1]) || (y < H - 1 && !owner[i + W]);
          if (coast) col = [232, 213, 163];
          else if ((l && l !== p) || (u && u !== p)) {
            const fl = s.provinces[l !== p ? l : u].owner;
            col = fl !== s.provinces[p].owner ? [27, 20, 32] : col.map((v) => v * 0.7); // 세력 경계는 진하게
          }
        }
        img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
    c.drawImage(terrainLayer, 0, 0);
  }

  function drawStar(ctx, x, y) {
    [[0, -3], [-1, -2], [0, -2], [1, -2], [-3, -1], [-2, -1], [-1, -1], [0, -1], [1, -1], [2, -1], [3, -1], [-1, 0], [0, 0], [1, 0], [-2, 1], [-1, 1], [1, 1], [2, 1]]
      .forEach(([dx, dy]) => px(ctx, x + dx, y + dy, 1, 1, '#f2c94c'));
  }
  function drawSwords(ctx, x, y) {
    for (let i = 0; i < 6; i++) { px(ctx, x - 3 + i, y - 3 + i, 1, 1, '#ffffff'); px(ctx, x + 2 - i, y - 3 + i, 1, 1, '#ffffff'); }
    px(ctx, x - 3, y + 1, 2, 1, '#d9a441'); px(ctx, x + 2, y + 1, 2, 1, '#d9a441');
  }
  function drawLock(ctx, x, y) {
    px(ctx, x - 2, y - 6, 5, 1, '#c9c2b8'); px(ctx, x - 2, y - 5, 1, 2, '#c9c2b8'); px(ctx, x + 2, y - 5, 1, 2, '#c9c2b8');
    px(ctx, x - 3, y - 3, 7, 5, '#1b1420'); px(ctx, x - 2, y - 2, 5, 3, '#d9a441');
  }
  function drawFlag(ctx, x, y, col) {
    px(ctx, x, y - 8, 1, 8, '#1b1420'); px(ctx, x + 1, y - 8, 4, 3, col); px(ctx, x + 2, y - 7, 1, 1, '#ffffff');
  }


  // ───────── 세계 2: 640×360, 지방 번호 그림 (js/worlds/v2_map.js, worldLabels) ─────────
  // 지도 그림(map/erden) 위에 세력 색을 반투명하게 덮고, 지방 경계는 어둡게·세력 경계는 진하게 그린다.
  // 그림은 manifest 항목의 coast 가 이 세계의 해안선 판(WORLD.map.coast, 지금 'B3')과 같을 때만 깐다 — 옛 해안선에 맞춰 그린
  // erden_base.png (coast 없음)는 등록은 남기되 쓰지 않는다 (GPT G60 다시 그리기가 coast: 'B3' 로 등록되면 그때부터 쓴다).
  // 그림이 없으면 코드 바탕: js/map_relief.js (해안선 B3 의 지형 성격 — 해안 띠, 얕은 바다, 빙원, 숲, 늪, 사막, 밭, 언덕, 성지, 화산)를 한 번 세어 둔다.
  // 기본 보기는 세력 색·수도 별·명소 그림·지역 이름뿐. 지방 이름은 확대(지역을 누르면 ×2)·마우스를 올린 곳·선택한 곳에만.
  // 봉인은 지도에 그리지 않는다 (주인 12-02 「지워」: 봉인 상태는 세력 탭 봉인 패널에서만). 'seal' 명소 그림도 쓰지 않는다.
  // 세계 1 은 위 함수들을 그대로 쓴다 (이 부분은 WORLD.id !== 1 일 때만 돈다. 난수를 쓰지 않는다)
  // 명소 그림: ui/landmark_icons (896×256, 128px 칸 7×2, 아래 LM_ICONS 순서). 그림이 없으면 아래 5×5 코드 기호로 대신한다
  // (docs/world_v2/tools/render.py GLY 와 같은 모양)
  const LM_ICONS = ['castle', 'fort', 'temple', 'tower', 'cave', 'nest', 'market', 'harbor', 'spring', 'ruin', 'seal', 'gate'];
  const LM_CELL = 128, LM_COLS = 7;
  const LM_PX = [18, 22]; // 그리는 크기 (지도 픽셀): 전체 보기, ×2 확대
  const GLY = {
    castle: ['X.X.X', 'XXXXX', 'XX.XX', 'XX.XX', 'XXXXX'],
    fort: ['X.X.X', 'X.X.X', 'XXXXX', 'X...X', 'XXXXX'],
    temple: ['..X..', '.XXX.', '..X..', 'XXXXX', 'X.X.X'],
    tower: ['.XXX.', '.X.X.', '.XXX.', '.XXX.', 'XXXXX'],
    cave: ['.XXX.', 'XXXXX', 'XX.XX', 'X...X', 'X...X'],
    nest: ['X...X', '.X.X.', 'XXXXX', 'XXXXX', '.XXX.'],
    market: ['..X..', '.XXX.', 'XXXXX', 'X.X.X', 'X.X.X'],
    harbor: ['..X..', 'XXXXX', '..X..', 'X.X.X', '.XXX.'],
    spring: ['..X..', '.XXX.', 'XXXXX', 'XXXXX', '.XXX.'],
    ruin: ['X.X..', 'X.X.X', 'XXX.X', 'XXXXX', 'XXXXX'],
  };
  const MARK = {
    star: [['...X...', '..XXX..', 'XXXXXXX', '.XXXXX.', '.XX.XX.', 'X.....X'], '#f6cc46'],
    gate: [['X.X.X', '.XXX.', 'XX.XX', '.XXX.', 'X.X.X'], '#ffffff'],
  };
  Object.keys(GLY).forEach((k) => { MARK[k] = [GLY[k], '#f4e8c6']; });
  const FONT2 = '11px Galmuri11, monospace', FONT2B = 'bold 11px Galmuri11, monospace';
  let lab = null;          // { w, h, keys, data }: 픽셀별 지방 번호 (0 = 바다, i+1 = keys[i])
  let regOf = null;        // 지방 번호 → 지역 키
  let ridge = null;        // 능선(cutEdges) 픽셀: 2 = 경계 위, 1 = 한 칸 두께
  let regionCentre = null, regionLabel = null; // 지역 → 중심 [x, y], 이름 기본 자리 [x, y]
  let regionLabelAt = null, regionLabelKey = ''; // 지역 → 실제 이름 자리 [X, Y] (명소 그림·수도 별·다른 이름을 피한 자리), 그 자리를 정한 배치
  let marks = null;        // 지방 → 명소 기호 (수도 별은 그릴 때 덧붙인다. 봉인은 그리지 않는다)
  let bbox = null;         // 지방 → [x0, y0, x1, y1] (확대할 때 고른 지방이 보이게)
  let pick = null;         // 누르기·풍선용 픽셀별 지방 번호 (lab.data 와 같고, 바다에 닿지 않는 호수는 둘러싼 지방)
  let under = null, underArt = null; // 바탕 RGBA (지도 그림), 그림에서 왔는지
  let relief = null;       // 코드 바탕 (MapRelief: 땅 = 세력 색 × kf + u, fixed = 경계 뒤에 덮는 색, er = 해안 픽셀). 세계·해안선 판마다 한 번, 다 셀 때까지 quick
  let zoom = null;         // 확대 중이면 보이는 320×180 칸의 왼쪽 위 [x, y]
  let hover = null;
  let fronts = new Set(), frontKey = '';
  const outlines = new Map(), stamps = new Map(), icons = new Map();

  // 지도 그림: 이 세계의 해안선 판에 맞춰 그린 것만 (manifest 항목의 coast === WORLD.map.coast)
  const ISLES_LABEL_Y = 314; // 섬 지역 이름 줄 (해안선 B3: 322 는 보물섬·종탑 암초 꼭대기에 걸린다)
  const artMap = () => {
    if (typeof Art === 'undefined' || !Art.image || !Art.meta) return null;
    const m = Art.meta('map/erden'), coast = WORLD.map && WORLD.map.coast;
    return m && coast && m.coast === coast ? Art.image('map/erden') : null;
  };

  function prepare2() {
    lab = worldLabels();
    const d = lab.data;
    regOf = [null, ...lab.keys.map((k) => PROVINCES[k].region)];
    const idx = {};
    lab.keys.forEach((k, i) => { idx[k] = i + 1; });
    const cut = new Set();
    (WORLD.cutEdges || []).forEach(([a, b]) => { cut.add(idx[a] * 256 + idx[b]); cut.add(idx[b] * 256 + idx[a]); });
    ridge = new Uint8Array(W * H);
    const sum = {}, box = lab.keys.map(() => [W, H, -1, -1]);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x, L = d[i];
        if (!L) continue;
        const b = box[L - 1];
        if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y;
        const r = regOf[L], c = sum[r] || (sum[r] = [0, 0, 0]);
        c[0] += x; c[1] += y; c[2]++;
        if (x < W - 1 && d[i + 1] && cut.has(L * 256 + d[i + 1])) ridge[i] = ridge[i + 1] = 2;
        if (y < H - 1 && d[i + W] && cut.has(L * 256 + d[i + W])) ridge[i] = ridge[i + W] = 2;
      }
    }
    for (let i = W * H - 1; i >= 0; i--) {
      if (ridge[i] !== 2) continue;
      if (i + 1 < W * H && !ridge[i + 1]) ridge[i + 1] = 1;
      if (i + W < W * H && !ridge[i + W]) ridge[i + W] = 1;
    }
    // 지역 이름 자리: 지역 픽셀의 무게중심과 그에 가장 가까운 지방 중심의 가운데 (render.py 와 같은 규칙)
    regionCentre = {}; regionLabel = {};
    Object.entries(WORLD.regions || {}).forEach(([r, R]) => {
      const c = sum[r];
      if (!c) return;
      const cx = c[0] / c[2], cy = c[1] / c[2];
      regionCentre[r] = [cx, cy];
      const best = R.provinces.map((k) => PROVINCES[k].pos).reduce((a, b) => ((b[0] - cx) ** 2 + (b[1] - cy) ** 2 < (a[0] - cx) ** 2 + (a[1] - cy) ** 2 ? b : a));
      regionLabel[r] = [(cx + best[0]) / 2, r === 'isles' ? ISLES_LABEL_Y : (cy + best[1]) / 2 + 9];
    });
    bbox = {};
    lab.keys.forEach((k, i) => { if (box[i][2] >= 0) bbox[k] = box[i]; });
    // 누르기·풍선용 지방 그림: 지도 가장자리에 닿지 않는 물(호수 — 거울 호수·회색 호수 …)은 둘러싼 지방으로 (해안선 B3 부터 호수가 물이다)
    pick = Uint8Array.from(d);
    {
      const N = W * H, seen = new Uint8Array(N), st = [];
      // 물 칸 s 에서 이어진 물을 모두 seen 으로. cells 가 있으면 그 칸들과 맞닿은 땅의 지방별 횟수(votes)도 모은다
      const flood = (s, cells, votes) => {
        st.length = 0; st.push(s); seen[s] = 1;
        while (st.length) {
          const i = st.pop(), x = i % W;
          if (cells) cells.push(i);
          for (let q = 0; q < 4; q++) {
            const j = q === 0 ? (x > 0 ? i - 1 : -1) : q === 1 ? (x < W - 1 ? i + 1 : -1) : q === 2 ? i - W : i + W;
            if (j < 0 || j >= N) continue;
            if (d[j]) { if (votes) votes[d[j]] = (votes[d[j]] || 0) + 1; } else if (!seen[j]) { seen[j] = 1; st.push(j); }
          }
        }
      };
      for (let x = 0; x < W; x++) { if (!d[x] && !seen[x]) flood(x); if (!d[N - W + x] && !seen[N - W + x]) flood(N - W + x); }
      for (let y = 0; y < H; y++) { if (!d[y * W] && !seen[y * W]) flood(y * W); if (!d[y * W + W - 1] && !seen[y * W + W - 1]) flood(y * W + W - 1); }
      for (let s = 0; s < N; s++) {
        if (d[s] || seen[s]) continue;
        const cells = [], votes = {};
        flood(s, cells, votes);
        const L = Object.keys(votes).reduce((a, b) => (votes[b] > (votes[a] || 0) || (votes[b] === votes[a] && +b < +a) ? b : a), null);
        if (L) cells.forEach((i) => { pick[i] = +L; });
      }
    }
    marks = {};
    PROVINCE_KEYS.forEach((k) => {
      const p = PROVINCES[k], m = [];
      (p.landmarks || []).forEach((lk) => {
        const l = WORLD.landmarks[lk];
        if (!l || l.icon === 'seal' || (l.owner && l.owner.capital && l.icon !== 'gate') || !MARK[l.icon]) return;
        m.push(l.icon);
      });
      marks[k] = m;
    });
    under = null; underArt = null; relief = null; zoom = null; hover = null; frontKey = '';
    outlines.clear();
    regionLabelAt = null; regionLabelKey = '';
  }

  // 바탕: 지도 그림이 있으면 그 픽셀, 없으면(또는 못 읽으면) 코드 바탕 (js/map_relief.js, 세계마다 한 번만 센다)
  function buildUnder() {
    const im = artMap();
    if (im) {
      try {
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        const g = c.getContext('2d');
        g.drawImage(im, 0, 0, W, H);
        under = g.getImageData(0, 0, W, H).data; underArt = true;
        return;
      } catch (e) { /* file:// 등으로 픽셀을 못 읽으면 코드 바탕 */ }
    }
    // 다 센 코드 바탕이 아직 없으면 quick 바탕으로 그리고, 다 세면 바탕을 다시 만든다 (세계 설치 때 warm 이 이미 시작해 두었다)
    relief = MapRelief.get(WORLD);
    if (!relief) {
      relief = MapRelief.quick(lab, WORLD.provinces, WORLD);
      MapRelief.schedule(lab, WORLD.provinces, WORLD, () => { baseKey = ''; });
    }
    under = null; underArt = false;
  }

  // 정치 지도: 바탕 × 세력 색 (소유가 바뀌거나 지도 그림이 막 불러졌을 때만 다시 그림)
  function buildBase2() {
    const s = Game.state, d = lab.data;
    if (underArt === null || underArt !== !!artMap() || (!underArt && relief.quick && MapRelief.get(WORLD))) buildUnder();
    base = document.createElement('canvas'); base.width = W; base.height = H;
    const c = base.getContext('2d');
    const img = c.createImageData(W, H), out = img.data;
    const own = [null], fc = [null];
    lab.keys.forEach((k) => { const o = s.provinces[k].owner; own.push(o); fc.push(hex(FACTIONS[o].color)); });
    const coastCol = [236, 218, 170], R = relief, fx = R && R.fixed, kf = R && R.kf, uu = R && R.u;
    // 픽셀마다 배열을 만들지 않게 r, g, b 로 센다 (첫 지도 열기가 무겁지 않게)
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x, o = i * 4, L = d[i], f = fc[L];
        let r0, g0, b0;
        if (underArt) {
          r0 = under[o]; g0 = under[o + 1]; b0 = under[o + 2];
          if (L) { r0 = r0 * 0.55 + f[0] * 0.45; g0 = g0 * 0.55 + f[1] * 0.45; b0 = b0 * 0.55 + f[2] * 0.45; }
        } else if (L) { const k = kf[i]; r0 = f[0] * k + uu[i * 3]; g0 = f[1] * k + uu[i * 3 + 1]; b0 = f[2] * k + uu[i * 3 + 2]; } else { r0 = 0; g0 = 0; b0 = 0; }
        if (L) {
          const l = x > 0 ? d[i - 1] : L, u = y > 0 ? d[i - W] : L;
          const r = x < W - 1 ? d[i + 1] : L, dn = y < H - 1 ? d[i + W] : L;
          if (!l || !u || !r || !dn) { // 해안 띠 (코드 바탕은 fixed 가 칠한다)
            if (underArt) { r0 = r0 * 0.4 + coastCol[0] * 0.6; g0 = g0 * 0.4 + coastCol[1] * 0.6; b0 = b0 * 0.4 + coastCol[2] * 0.6; }
          } else {
            const m = l !== L ? l : u !== L ? u : 0;
            if (m) {
              if (own[m] !== own[L]) { r0 = 22; g0 = 16; b0 = 26; }        // 세력 경계는 진하게
              else { const q = regOf[m] !== regOf[L] ? 0.5 : 0.74; r0 *= q; g0 *= q; b0 *= q; } // 지역 경계 > 지방 경계
            }
          }
        }
        if (!underArt && fx[o + 3]) { r0 = fx[o]; g0 = fx[o + 1]; b0 = fx[o + 2]; }      // 바다·호수, 해안 띠, 화산 테·용암
        if (L && ridge[i]) { if (ridge[i] === 2 && (x + y) % 4 === 0) { r0 = 236; g0 = 220; b0 = 196; } else { r0 = 92; g0 = 62; b0 = 44; } } // 끊긴 국경 = 산줄기
        out[o] = r0; out[o + 1] = g0; out[o + 2] = b0; out[o + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
    // 뱃길: 바다 위 점선
    (WORLD.seaLanes || []).forEach(([pa, pb]) => {
      const [ax, ay] = PROVINCES[pa].pos, [bx, by] = PROVINCES[pb].pos;
      const n = Math.max(Math.abs(ax - bx), Math.abs(ay - by));
      for (let t = 0; t < n; t += 3) {
        const x = Math.floor(ax + (bx - ax) * t / n), y = Math.floor(ay + (by - ay) * t / n);
        if (!d[y * W + x]) px(c, x, y, 1, 1, '#bedce6');
      }
    });
  }

  // 지방 하나의 테두리 (지도 해상도, 지방을 감싸는 상자 크기로, 색마다 한 번 만들어 둔다) → { cv, x, y }
  function outlineOf(k, col) {
    const key = k + col;
    if (outlines.has(key)) return outlines.get(key);
    const L = lab.keys.indexOf(k) + 1, d = lab.data, edge = [];
    let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (d[i] !== L) continue;
        if (x === 0 || y === 0 || x === W - 1 || y === H - 1 || d[i - 1] !== L || d[i + 1] !== L || d[i - W] !== L || d[i + W] !== L) {
          edge.push(x, y);
          x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
        }
      }
    }
    const cv = document.createElement('canvas'); cv.width = Math.max(1, x1 - x0 + 1); cv.height = Math.max(1, y1 - y0 + 1);
    const c = cv.getContext('2d');
    c.fillStyle = col;
    for (let j = 0; j < edge.length; j += 2) c.fillRect(edge[j] - x0, edge[j + 1] - y0, 1, 1);
    const o = { cv, x: x0, y: y0 };
    outlines.set(key, o);
    return o;
  }
  // 기호 한 장 (윤곽 포함, 배율마다 한 번)
  function stampOf(kind, z) {
    const key = kind + z;
    if (stamps.has(key)) return stamps.get(key);
    const [pat, col] = MARK[kind];
    const h = pat.length, w = pat[0].length;
    const cv = document.createElement('canvas'); cv.width = (w + 2) * z; cv.height = (h + 2) * z;
    const c = cv.getContext('2d');
    [['#120e0c', 0], [col, 1]].forEach(([fill, inner]) => {
      pat.forEach((row, j) => [...row].forEach((ch, i) => {
        if (ch !== 'X') return;
        if (inner) px(c, (i + 1) * z, (j + 1) * z, z, z, fill);
        else px(c, i * z, j * z, 3 * z, 3 * z, fill);
      }));
    });
    stamps.set(key, cv);
    return cv;
  }
  // 명소 그림 한 장 (px×px, 크기마다 한 번): 128px 칸을 반씩 줄여 가며 부드럽게 줄인다 (js/battle_symbols.js emblemCanvas 와 같은 방식)
  // 그림이 없거나 아직 안 불러졌으면 null → 코드 기호
  function iconOf(kind, size) {
    const i = LM_ICONS.indexOf(kind);
    if (i < 0 || kind === 'seal') return null;
    const key = kind + '@' + size;
    if (icons.has(key)) return icons.get(key);
    const img = typeof Art !== 'undefined' && Art.image ? Art.image('ui/landmark_icons') : null;
    if (!img) return null;
    let src = img, sx0 = (i % LM_COLS) * LM_CELL, sy0 = Math.floor(i / LM_COLS) * LM_CELL, cell = LM_CELL;
    while (cell / 2 >= size) {
      const half = document.createElement('canvas'); half.width = half.height = cell / 2;
      const hc = half.getContext('2d'); hc.imageSmoothingEnabled = true; hc.imageSmoothingQuality = 'high';
      hc.drawImage(src, sx0, sy0, cell, cell, 0, 0, cell / 2, cell / 2);
      src = half; sx0 = 0; sy0 = 0; cell /= 2;
    }
    const out = document.createElement('canvas'); out.width = out.height = size;
    const oc = out.getContext('2d'); oc.imageSmoothingEnabled = true; oc.imageSmoothingQuality = 'high';
    oc.drawImage(src, sx0, sy0, cell, cell, 0, 0, size, size);
    icons.set(key, out);
    return out;
  }
  // 수도 별·명소 한 줄의 그림들 → [{ cv, w, h }] (명소는 그림, 그림이 없으면 코드 기호)
  function markRow(ms, z) {
    const size = LM_PX[z - 1];
    return ms.map((m) => {
      const ic = m !== 'star' ? iconOf(m, size) : null;
      if (ic) return { cv: ic, w: size, h: size };
      const st = stampOf(m, z);
      return { cv: st, w: st.width, h: st.height };
    });
  }

  // 전쟁 전선: 하루에 한 번 (소유·전쟁이 바뀌어도 다시) 센다. 그림마다 Game.reachable 을 부르지 않는다
  function frontSet() {
    const s = Game.state, out = new Set();
    new Set(PROVINCE_KEYS.map((k) => s.provinces[k].owner)).forEach((o) => {
      if (FACTIONS[o].neutral) return;
      Game.warsOf(o).forEach((f) => Game.reachable(f, o).forEach((k) => out.add(k)));
    });
    return out;
  }

  // 글자 상자가 지도 밖으로 잘리지 않게 안쪽으로 민다 (가운데 X, 너비 w)
  const inside = (X, w) => clamp(X, Math.ceil(w / 2) + 3, W - Math.ceil(w / 2) - 3);
  function labelLines(k) {
    const pr = PROVINCES[k];
    const pass = (WORLD.passes || []).find((pz) => pz.province === k);
    let lines = [[pr.short, '#141010', k === selected ? '#f2c94c' : Game.provinceOpen(k) ? '#f2ead4' : '#ddd1df']];
    if (pass) {
      const pl = ['▲' + pass.name, '#462e1e', '#fae2b4'];
      if (pass.name.startsWith(pr.short) || pr.short.startsWith(pass.name)) lines = [[pl[0], pl[1], lines[0][2]]];
      else lines.push(pl);
    }
    return lines;
  }
  function drawLabel(ctx, k, X, Y) {
    const lines = labelLines(k);
    ctx.font = FONT2;
    const ws = lines.map(([t]) => Math.ceil(ctx.measureText(t).width));
    X = inside(X, Math.max(...ws));       // 가장자리 이름(▲서리 고개 등)은 글자 너비만큼 안쪽으로
    Y = clamp(Y, 1, H - 13 * lines.length - 1); // 위·아래 가장자리에서도 잘리지 않게
    lines.forEach(([t, bg, fg], j) => {
      const w = ws[j];
      px(ctx, Math.round(X - w / 2 - 2), Y, w + 4, 13, bg);
      ctx.fillStyle = fg;
      ctx.fillText(t, X, Y + 1);
      Y += 13;
    });
  }

  // 확대 보기의 지방 이름: 글자 상자가 겹치는 두 이름(해안선 B3 의 포도원·붉은 협곡처럼 중심이 가까운 곳)은 좌우로 반씩 벌린다.
  // at: [[지방, X, Y]] (제자리에서 X 를 고친다). 몇 번 되풀이해 새로 생긴 겹침도 푼다
  function spreadLabels(ctx, at) {
    ctx.font = FONT2;
    const bx = at.map(([k, X, Y]) => {
      const lines = labelLines(k), w = Math.max(...lines.map(([t]) => Math.ceil(ctx.measureText(t).width))) + 4;
      return { w, y0: clamp(Y, 1, H - 13 * lines.length - 1), h: 13 * lines.length };
    });
    for (let it = 0; it < 6; it++) {
      let moved = false;
      for (let a = 0; a < at.length; a++) for (let b = a + 1; b < at.length; b++) {
        const A = bx[a], B = bx[b];
        if (A.y0 >= B.y0 + B.h || B.y0 >= A.y0 + A.h) continue;
        const xa = inside(at[a][1], A.w - 4), xb = inside(at[b][1], B.w - 4), need = (A.w + B.w) / 2 + 2 - Math.abs(xa - xb);
        if (need <= 0) continue;
        const s = xa < xb || (xa === xb && a < b) ? -1 : 1, d = Math.ceil(need / 2);
        at[a][1] = inside(xa + s * d, A.w - 4); at[b][1] = inside(xb - s * d, B.w - 4);
        moved = true;
      }
      if (!moved) break;
    }
  }

  // 지역 이름 자리 (전체 보기): 기본 자리의 글자(테두리 포함)가 명소 그림·수도 별(boxes: [x, y, w, h])이나 먼저 놓인 지역 이름과
  // 겹치면, 근처 후보 자리 중 가까운 순으로 처음 비는 곳으로 옮긴다. 후보는 글자 상자가 그 지역 땅 위(60% 이상)인 곳을 먼저,
  // 없으면 지역을 감싸는 상자 안(섬 지역처럼 땅이 잘게 나뉜 곳)인 곳을. 다 막히면 기본 자리.
  // 그림 줄·글꼴 폭이 바뀔 때만 다시 센다 (draw2 의 regionLabelKey). ctx.font 는 FONT2B 로 불린다
  function placeRegionLabels(ctx, boxes) {
    const d = lab.data, out = {}, placed = [];
    const hit = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
    const free = (bx, extra) => !boxes.some((b) => hit(bx, b)) && !extra.some((b) => hit(bx, b));
    const regs = Object.keys(regionLabel).map((r) => {
      const name = WORLD.regions[r].name, m = ctx.measureText(name);
      const w = m.width, aL = m.actualBoundingBoxLeft, aR = m.actualBoundingBoxRight, aU = m.actualBoundingBoxAscent, aD = m.actualBoundingBoxDescent;
      const ok = [aL, aR, aU, aD].every((v) => Number.isFinite(v));
      // 글자 잉크 + 테두리 1px + 여유 1px (가운데 정렬·위 기준선)
      const box = (X, Y) => (ok
        ? [Math.floor(X - aL) - 2, Math.floor(Y - aU) - 2, Math.ceil(aL + aR) + 4, Math.ceil(aU + aD) + 4]
        : [Math.floor(X - w / 2) - 2, Y - 2, Math.ceil(w) + 4, 15]);
      const [x, y] = regionLabel[r];
      const X0 = inside(Math.round(x), w + 2), Y0 = Math.min(Math.round(y), H - 14);
      return { r, w, box, X0, Y0 };
    });
    const pos = (g, X, Y) => [inside(X, g.w + 2), clamp(Y, 2, H - 14)];
    // 1) 기본 자리가 그림·앞선 기본 이름과 안 겹치면 그대로 둔다
    const moving = [];
    regs.forEach((g) => {
      const bx = g.box(g.X0, g.Y0);
      if (free(bx, placed)) { out[g.r] = [g.X0, g.Y0]; placed.push(bx); } else moving.push(g);
    });
    // 2) 겹친 이름만 근처 후보로
    const offs = [];
    for (let dy = -30; dy <= 30; dy += 3) for (let dx = -48; dx <= 48; dx += 4) offs.push([dx, dy]);
    offs.sort((a, b) => (a[0] ** 2 + (a[1] * 1.5) ** 2) - (b[0] ** 2 + (b[1] * 1.5) ** 2));
    moving.forEach((g) => {
      const rb = [W, H, -1, -1]; // 지역을 감싸는 상자
      for (let i = 0; i < W * H; i++) {
        if (!d[i] || regOf[d[i]] !== g.r) continue;
        const x = i % W, y = (i - x) / W;
        if (x < rb[0]) rb[0] = x; if (y < rb[1]) rb[1] = y; if (x > rb[2]) rb[2] = x; if (y > rb[3]) rb[3] = y;
      }
      const landFrac = (b) => {
        let area = 0;
        for (let y = Math.max(0, b[1]); y < Math.min(H, b[1] + b[3]); y++) {
          for (let x = Math.max(0, b[0]); x < Math.min(W, b[0] + b[2]); x++) { const L = d[y * W + x]; if (L && regOf[L] === g.r) area++; }
        }
        return area / (b[2] * b[3]);
      };
      const inBox = (b) => b[0] >= rb[0] && b[1] >= rb[1] && b[0] + b[2] - 1 <= rb[2] && b[1] + b[3] - 1 <= rb[3];
      let land = null, boxed = null;
      for (const [dx, dy] of offs) {
        const [X, Y] = pos(g, g.X0 + dx, g.Y0 + dy), bx = g.box(X, Y);
        if (!free(bx, placed)) continue;
        if (landFrac(bx) >= 0.6) { land = [X, Y, bx]; break; }
        if (!boxed && inBox(bx)) boxed = [X, Y, bx];
      }
      const pick = land || boxed;
      if (pick) { out[g.r] = [pick[0], pick[1]]; placed.push(pick[2]); } else { out[g.r] = [g.X0, g.Y0]; placed.push(g.box(g.X0, g.Y0)); }
    });
    return out;
  }

  function draw2(ctx, now) {
    const s = Game.state;
    const art = !!artMap();
    const key = PROVINCE_KEYS.map((k) => s.provinces[k].owner).join(',') + (art ? '|art' : '');
    if (key !== baseKey) { buildBase2(); baseKey = key; }
    const fk = `${s.day}|${key}|${s.wars.map((w) => `${w.a}-${w.b}`).join(',')}`;
    if (fk !== frontKey) { frontKey = fk; fronts = frontSet(); }
    const z = zoom ? 2 : 1, ox = zoom ? zoom[0] : 0, oy = zoom ? zoom[1] : 0;
    const sx = (x) => Math.round((x - ox) * z), sy = (y) => Math.round((y - oy) * z);
    const outline = (o) => ctx.drawImage(o.cv, sx(o.x), sy(o.y), o.cv.width * z, o.cv.height * z);
    const blink = Math.floor(now / 400) % 2 === 0;
    ctx.drawImage(base, ox, oy, W / z, H / z, 0, 0, W, H);
    if (hover && hover !== selected) outline(outlineOf(hover, '#efe6d6'));
    if (blink && PROVINCES[selected]) outline(outlineOf(selected, '#f2c94c'));
    // 수도 별·명소 그림, 전선 칼, 지부 깃발, 결전 표시 (봉인은 그리지 않는다)
    const off = zoom ? 13 : 10, labelY = {}; // 이름은 그림 줄 가운데에서 off 아래. 가장자리에서 그림 줄을 밀면 이름도 같이 민다
    const markBoxes = []; // 전체 보기: 그린 수도 별·명소 그림 상자 [x, y, w, h] (지역 이름이 피한다)
    PROVINCE_KEYS.forEach((k) => {
      const [x, y] = PROVINCES[k].pos;
      const X = sx(x), cy = sy(y);
      // 확대: 중심이 보이는 칸 밖(위·아래·좌우)에 있는 지방은 그리지 않는다 (가장자리에 반쯤 잘린 그림 줄이 남지 않게)
      if (zoom ? X < 0 || X >= W || cy < 0 || cy >= H : X < -30 || X > W + 30 || cy < -30 || cy > H + 30) return;
      const row = markRow(Game.isCapital(k) ? ['star', ...marks[k]] : marks[k], z);
      const top = row.length ? Math.max(...row.map((r) => r.h)) / 2 : 3 * z;
      const lo = Math.ceil(top) + 5, hi = Math.min(H - Math.ceil(top) - 1, H - 13 * labelLines(k).length - 1 - off);
      const Y = clamp(cy - (zoom ? 10 : 4), lo, Math.max(lo, hi)); // 그림 줄·계약 점·이름이 위·아래 가장자리에서 잘리지 않게
      labelY[k] = Y + off;
      const gap = z - 1, total = row.reduce((a, r) => a + r.w, 0) + gap * Math.max(0, row.length - 1);
      // 확대: 중심은 보이지만 그림 줄이 좌우 가장자리에 걸리면 안쪽으로 민다 (왼쪽 전선 칼·오른쪽 깃발·자물쇠 자리까지, 전체 보기는 그대로)
      const left = zoom ? clamp(X - Math.floor(total / 2), 5, Math.max(5, W - 10 - total)) : X - Math.floor(total / 2), right = left + total;
      let cx = left;
      row.forEach((r) => {
        ctx.drawImage(r.cv, cx, Y - Math.floor(r.h / 2));
        if (!zoom) markBoxes.push([cx, Y - Math.floor(r.h / 2), r.w, r.h]);
        cx += r.w + gap;
      });
      if (fronts.has(k) && blink) drawSwords(ctx, left - 4, Y);
      if (zoom && !Game.provinceOpen(k)) drawLock(ctx, right + 5, Y + 3);
      if (s.branches[k]) drawFlag(ctx, right + 2, Y + 3, '#7a2430');
      else if (k === homeProvince()) drawFlag(ctx, right + 2, Y + 3, '#d9a441'); // 길드 본거지 (망명하면 옮겨 간다)
      if (s.contracts.some((c) => c.province === k && (c.boss || c.campaign)) && !blink) px(ctx, X - 1, Math.round(Y - top - 4), 3, 3, '#ef6a6a');
    });
    // 출격 중인 용병단 (본부 → 목적지 → 본부)
    const home = homeProvince();
    s.missions.forEach((mi, i) => {
      const [hx, hy] = PROVINCES[home].pos, [tx, ty] = PROVINCES[mi.contract.province].pos;
      const total = Math.max(1, mi.returnDay - mi.startDay);
      let p = clamp((s.day - mi.startDay + 0.5) / total, 0, 1);
      p = p < 0.5 ? p * 2 : (1 - p) * 2;
      if (mi.contract.province === home) p = 0.5;
      const x = sx(hx + (tx - hx) * p) + (i % 3) * 4 - 4, y = sy(hy + (ty - hy) * p) - 4 - (i % 2) * 3;
      const co = Game.company(mi.units[0].companyId);
      if (co) ctx.drawImage(Sprites.flag(co.color, '#e8e4d8', 1, 2), Math.round(x - 4), Math.round(y - 10 + (Math.floor(now / 300 + i) % 2)));
    });
    // 지역 이름 (전체 보기), 지방 이름 (확대했을 때 모두, 아니면 마우스를 올린 곳·선택한 곳만)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = FONT2B;
    if (!zoom) {
      const lk = markBoxes.join(';') + '|' + Object.values(WORLD.regions).map((R) => ctx.measureText(R.name).width).join(',');
      if (lk !== regionLabelKey) { regionLabelKey = lk; regionLabelAt = placeRegionLabels(ctx, markBoxes); }
    }
    if (!zoom) Object.entries(regionLabelAt).forEach(([r, [X, Y]]) => {
      const name = WORLD.regions[r].name;
      ctx.fillStyle = '#100c0a';
      [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]].forEach(([dx, dy]) => ctx.fillText(name, X + dx, Y + dy));
      ctx.fillStyle = '#ffeebe';
      ctx.fillText(name, X, Y);
    });
    const shown = zoom ? PROVINCE_KEYS.filter((k) => k !== selected && k !== hover) : [];
    if (hover && hover !== selected) shown.push(hover);
    if (PROVINCES[selected]) shown.push(selected);
    const at = [];
    shown.forEach((k) => {
      const [x, y] = PROVINCES[k].pos, X = sx(x), cy = sy(y);
      if (X >= 0 && X <= W && cy >= 0 && cy < H) at.push([k, X, k in labelY ? labelY[k] : cy + (zoom ? 3 : 6)]); // 중심이 보이는 지방만 (가장자리 이름은 drawLabel 이 안쪽으로 민다)
    });
    if (zoom) spreadLabels(ctx, at);
    at.forEach(([k, X, Y]) => drawLabel(ctx, k, X, Y));
  }

  // 세계 2 지도 풍선 글: 지방 이름 · 주인, 고개, 명소 (이름과 지금 효과)
  function tipOf(k) {
    const P = PROVINCES[k], o = Game.owner(k), lines = [`${P.name} — ${FACTIONS[o].name}`];
    const pass = (WORLD.passes || []).find((pz) => pz.province === k);
    if (pass) lines.push(`▲ ${pass.name}`);
    (P.landmarks || []).forEach((lk) => {
      const l = WORLD.landmarks[lk];
      if (!l || !Game.lmLines) return;
      lines.push(`🏛 ${l.name}${Game.landmarkSeen(k) ? '' : ' · 아직 가 보지 않음'}`);   // 지역 패널(js/ui-tabs.js)과 같은 표시 (GPT Q51)
      Game.lmLines(l).forEach(([a, b]) => lines.push(`  ${a}: ${b}`));
    });
    return lines.join('\n');
  }

  // 지도 좌표 → 지방. 섬은 중심에서 map.minClickRadius(14px) 안이면 바다를 눌러도 고른다
  function pickAt(mx, my) {
    const x = Math.floor(mx), y = Math.floor(my);
    const p = x >= 0 && y >= 0 && x < W && y < H && pick[y * W + x] ? lab.keys[pick[y * W + x] - 1] : null;
    if (p) return p;
    // 섬: 섬 상자 안(보물섬 환초의 석호처럼 섬이 감싼 물)이면 그 섬, 아니면 중심에서 minClickRadius 안의 가장 가까운 섬
    const r = (WORLD.map && WORLD.map.minClickRadius) || 14;
    let best = null, bd = r * r, inBox = null, ibd = Infinity;
    PROVINCE_KEYS.forEach((k) => {
      if (!PROVINCES[k].island) return;
      const [ix, iy] = PROVINCES[k].pos, dd = (ix - mx) ** 2 + (iy - my) ** 2, b = bbox[k];
      if (b && mx >= b[0] && mx < b[2] + 1 && my >= b[1] && my < b[3] + 1 && dd < ibd) { ibd = dd; inBox = k; }
      if (dd <= bd) { bd = dd; best = k; }
    });
    return inBox || best;
  }
  // 지역을 ×2 로 (그 지역의 중심이 가운데 오게, 지도 밖으로는 나가지 않게).
  // 고른 지방(섬 포함)과 그 위 그림·아래 이름이 보이는 칸 안에 들게 가운데를 민다: 지방이 다 들어가면 지방 상자 전체를, 아니면 중심 둘레를.
  function zoomTo(k) {
    const c = regionCentre[PROVINCES[k].region] || PROVINCES[k].pos;
    const vw = W / 2, vh = H / 2, [px0, py0] = PROVINCES[k].pos;
    const mx = 36, up = 18, down = 20;  // 중심 둘레 여유 (지도 픽셀): 이름 반 폭, 위 그림, 아래 이름 두 줄
    const b = bbox[k] || [px0, py0, px0, py0];
    const fit = (lo, hi, plo, phi, size) => (hi - lo <= size ? [lo, hi] : [plo, phi]);
    const [x0, x1] = fit(Math.min(b[0], px0 - mx), Math.max(b[2], px0 + mx), px0 - mx, px0 + mx, vw);
    const [y0, y1] = fit(Math.min(b[1], py0 - up), Math.max(b[3], py0 + down), py0 - up, py0 + down, vh);
    // 보이는 칸 [zx, zx + vw] 가 [x0, x1] 을 품는 범위 안에서, 지역 중심에 가장 가깝게
    const zx = clamp(Math.round(c[0] - vw / 2), Math.ceil(x1 - vw), Math.floor(x0));
    const zy = clamp(Math.round(c[1] - vh / 2), Math.ceil(y1 - vh), Math.floor(y0));
    zoom = [clamp(zx, 0, W - vw), clamp(zy, 0, H - vh)];
  }

  function draw(ctx, now) {
    if (WORLD.id !== 1) { draw2(ctx, now); return; }
    const s = Game.state;
    const key = PROVINCE_KEYS.map((k) => s.provinces[k].owner).join(',');
    if (key !== baseKey) { buildBase(); baseKey = key; }
    ctx.drawImage(base, 0, 0);
    const blink = Math.floor(now / 400) % 2 === 0;
    PROVINCE_KEYS.forEach((k) => {
      const [x, y] = PROVINCES[k].pos;
      const o = s.provinces[k].owner;
      if (!Game.provinceOpen(k)) drawLock(ctx, x + 12, y);
      if (Game.isCapital(k)) drawStar(ctx, x, y - 2);
      const atWarFront = !FACTIONS[o].neutral && Game.warsOf(o).some((f) => Game.reachable(f, o).includes(k));
      if (atWarFront && blink) drawSwords(ctx, x - 9, y - 2);
      if (s.branches[k]) drawFlag(ctx, x + 6, y - 1, '#7a2430');
      if (s.contracts.some((c) => c.province === k && (c.boss || c.campaign)) && !blink) px(ctx, x - 1, y - 9, 3, 3, '#ef6a6a');
    });
    // 선택 지방
    if (blink) {
      const [x, y] = PROVINCES[selected].pos;
      for (let a = 0; a < 36; a++) {
        const t = (a / 36) * Math.PI * 2;
        px(ctx, Math.round(x + Math.cos(t) * 16), Math.round(y + Math.sin(t) * 12), 2, 2, '#f2c94c');
      }
    }
    // 출격 중인 용병단 (본부 → 목적지 → 본부)
    s.missions.forEach((mi, i) => {
      const [hx, hy] = PROVINCES[homeProvince()].pos, [tx, ty] = PROVINCES[mi.contract.province].pos;
      const total = Math.max(1, mi.returnDay - mi.startDay);
      let p = clamp((s.day - mi.startDay + 0.5) / total, 0, 1);
      p = p < 0.5 ? p * 2 : (1 - p) * 2;
      if (mi.contract.province === homeProvince()) p = 0.5;
      const x = hx + (tx - hx) * p + (i % 3) * 4 - 4, y = hy + (ty - hy) * p - 4 - (i % 2) * 3;
      const co = Game.company(mi.units[0].companyId);
      if (co) ctx.drawImage(Sprites.flag(co.color, '#e8e4d8', 1, 2), Math.round(x - 4), Math.round(y - 10 + (Math.floor(now / 300 + i) % 2)));
    });
    // 지방 이름
    ctx.font = '8px Galmuri11, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    PROVINCE_KEYS.forEach((k) => {
      const [x, y] = PROVINCES[k].pos;
      const label = PROVINCES[k].short;
      const w = ctx.measureText(label).width + 4;
      px(ctx, Math.round(x - w / 2), y + 5, Math.round(w), 10, '#1b1420');
      ctx.fillStyle = k === selected ? '#f2c94c' : Game.provinceOpen(k) ? '#efe6d6' : '#ddd1df';
      ctx.fillText(label, x, y + 6);
    });
  }

  function create(onSelect) {
    if (builtWorld !== WORLD) {
      W = MAP_W; H = MAP_H; builtWorld = WORLD; baseKey = '';
      buildOwner();
      if (WORLD.id === 1) buildTerrain(); else prepare2();
      if (!PROVINCES[selected]) selected = homeProvince();
    }
    const cvs = document.createElement('canvas');
    cvs.width = W; cvs.height = H;
    cvs.className = 'world-map';
    const ctx = cvs.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    if (WORLD.id === 1) {
      cvs.addEventListener('click', (e) => {
        const r = cvs.getBoundingClientRect();
        const x = Math.floor(((e.clientX - r.left) / r.width) * W), y = Math.floor(((e.clientY - r.top) / r.height) * H);
        const p = owner[y * W + x];
        if (p) { selected = p; onSelect(p); }
      });
    } else {
      // 세계 2: 전체 보기에서 누르면 그 지역을 ×2 로 확대하며 고른다. 바다를 누르거나 오른쪽 클릭이면 전체 보기로
      const at = (e) => {
        const r = cvs.getBoundingClientRect(), z = zoom ? 2 : 1;
        return pickAt((zoom ? zoom[0] : 0) + ((e.clientX - r.left) / r.width) * W / z, (zoom ? zoom[1] : 0) + ((e.clientY - r.top) / r.height) * H / z);
      };
      cvs.addEventListener('click', (e) => {
        const p = at(e);
        if (!p) { if (zoom) { zoom = null; draw(ctx, performance.now()); } return; }
        if (!zoom) zoomTo(p);
        selected = p; onSelect(p);
        draw(ctx, performance.now());
      });
      cvs.addEventListener('contextmenu', (e) => { if (zoom) { e.preventDefault(); zoom = null; draw(ctx, performance.now()); } });
      // 풍선 (세계 2 명소, M7): 지방 이름 + 명소마다 이름과 효과 몇 줄 (js/faction.js lmLines). 명소가 없으면 이름과 고개만
      cvs.addEventListener('mousemove', (e) => {
        const h = at(e);
        if (h !== hover) cvs.title = h ? tipOf(h) : '';
        hover = h;
      });
      cvs.addEventListener('mouseleave', () => { hover = null; cvs.title = ''; });
    }
    if (raf) cancelAnimationFrame(raf);
    let last = 0;
    const loop = (now) => {
      if (!cvs.isConnected) { raf = null; return; }
      if (now - last > 120) { last = now; draw(ctx, now); }
      raf = requestAnimationFrame(loop);
    };
    draw(ctx, performance.now());
    raf = requestAnimationFrame(loop);
    return cvs;
  }

  return {
    create,
    get selected() { return selected; },
    set selected(k) { selected = k; },
    // 세계 2 확대: focus(k) 는 k 의 지역을 ×2 로, zoomOut 은 전체 보기로 (세계 1 에서는 아무것도 하지 않는다)
    get zoomed() { return !!zoom; },
    focus(k) { if (WORLD.id !== 1 && lab && PROVINCES[k]) zoomTo(k); },
    // 세계 2 코드 바탕을 쉬는 틈에 미리 센다 (js/world.js installWorld 가 부른다. 지도 탭 첫 열기에 1 초 넘게 멈추지 않게)
    warm() {
      if (!WORLD || WORLD.id === 1 || typeof MapRelief === 'undefined') return;
      const L = worldLabels();
      if (L) MapRelief.schedule(L, WORLD.provinces, WORLD);
    },
    zoomOut() { zoom = null; },
  };
})();
