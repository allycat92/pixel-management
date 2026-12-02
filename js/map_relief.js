// 세계 2 지도의 코드 바탕: 해안선 B3 의 지형 성격 (docs/world_v2/tools/coast_b3/render_b3.py compose 를 옮김)
//   해안 띠 색(해안 종류별, 피오르·리아스 벽), 얕은 바다, 빙원·설원, 산줄기 음영, 숲 수관 점, 늪 웅덩이·갈대·갯벌, 모래언덕,
//   염전 균열망, 왕관령 밭 조각, 공작령 언덕 호, 성광령 대지 단애, 칼데라 화산, 섬마다 다른 바위·산호.
// 세력 색이 바뀔 때 다시 셀 필요가 없게 세계·해안선 판마다 한 번만, 쉬는 틈에 나눠 센다 (schedule; js/world.js installWorld → WorldMap.warm,
// js/map.js buildUnder 는 다 셀 때까지 quick 바탕). 난수를 쓰지 않는다 (픽셀 해시와 시드 값 잡음).
// 결과: 땅 픽셀 색 = 세력 색 × kf + u (지방·지역·세력 경계는 map.js 가 그 위에), fixed(알파 255) = 경계 뒤에 덮는 색 (바다·호수, 해안 띠,
// 화산 테·용암). 지형 장식의 자리(강, 오아시스, 화산, 환초 등)는 해안선 판(WORLD.map.coast)마다 FEATURES 에 둔다 — 판이 다르면 장식 없이
// 지형 색과 해안 띠만 그린다.
'use strict';

// 모듈 몸통을 이름 있는 함수로 둔다: schedule 이 이 함수의 소스로 Web Worker 를 만들어 화면 밖에서 센다
function mapReliefModule() {
  // 해안선 B3 (주인 12-02 「이걸로 가자」) 의 손으로 놓은 장식 자리 (render_b3.py 와 같은 값)
  const FEATURES = {
    B3: {
      volcano: [466, 21],                    // 용암 동굴의 칼데라 (북동 바다 쪽이 열려 있다)
      redsail: [290, 341.5],                 // 붉은 돛 섬의 화산 원뿔 (칼데라 항구는 동쪽)
      rsBay: [[313, 339.5, 6.0, 5.4, 0], [320, 333, 5.2, 4.0, -42]],
      atoll: [371, 335.5, 31.5, 12.4, -3],   // 보물섬 환초의 바깥 타원 (석호는 그 안)
      rivers: [   // [점들, 종류]: r 강, w 마른 와디, g 협곡. 강은 처음 만나는 물에서 끝난다
        [[[286, 86], [276, 104], [262, 126], [252, 152], [244, 178], [238, 204], [234, 226], [232, 240]], 'r'],
        [[[231, 256], [238, 264], [248, 270], [256, 278]], 'r'],
        [[[166, 92], [176, 120], [190, 150], [206, 176], [222, 196], [236, 212]], 'r'],
        [[[150, 196], [136, 220], [124, 246], [116, 272], [112, 292], [114, 310]], 'r'],
        [[[114, 310], [108, 322], [103, 334], [101, 340]], 'r'], [[[114, 310], [116, 324], [117, 336], [117.5, 342]], 'r'],
        [[[114, 310], [122, 320], [129, 330], [133, 336]], 'r'],
        [[[96, 230], [90, 254], [82, 276], [76, 300], [74, 306]], 'r'],
        [[[196, 262], [188, 284], [181, 304], [179, 314]], 'r'],
        [[[404, 150], [392, 172], [384, 196], [390, 222], [394, 248], [395, 266], [394, 280]], 'r'],
        [[[318, 120], [312, 100], [300, 92], [292, 82]], 'r'],
        [[[352, 120], [366, 104], [374, 94]], 'r'],
        [[[196, 112], [192, 92], [190, 72], [191, 62]], 'r'],
        [[[268, 64], [266, 52], [263, 42]], 'r'], [[[296, 70], [290, 60], [285, 56]], 'r'],
        [[[548, 132], [560, 150], [578, 164], [600, 172]], 'w'],
        [[[520, 182], [540, 196], [566, 214], [590, 230], [600, 238]], 'w'],
        [[[530, 230], [520, 246], [512, 262], [508, 280]], 'w'],
        [[[500, 196], [486, 210], [472, 222], [458, 232]], 'g'],
      ],
      sabkha: [['saltflat', 601, 205, 14, 9, 93, 0.18], ['redsand', 555, 180, 6, 3.5, 94, 0.2]],
      oases: [[531, 251], [507, 269], [498, 246]],
      track: [[562, 210], [546, 232], [531, 251], [520, 263], [507, 269], [498, 246], [488, 240], [470, 226]],
      fans: [[99, 346], [118, 350], [139, 344]],                         // 갈대 삼각주 하구의 진흙 부채
      floes: [[61, 12, 4], [139, 14, 3], [237, 11, 5], [313, 18, 3], [367, 10, 4]], // 피오르 어귀의 유빙
      wrecks: [[543, 351], [566, 333]],
      lava: [[[461, 25], [458, 27.5], [455, 27], [452, 29], [450, 31]], [[470, 26], [472.5, 29], [472, 32], [474.5, 35]]],
    },
  };
  const TCOL = { plains: [111, 168, 74], forest: [63, 122, 58], swamp: [79, 107, 74], desert: [201, 164, 90], frost: [184, 212, 232],
    mountain: [122, 58, 58], holy: [168, 184, 122], coast: [122, 168, 106] };
  const COAST = { frost: [226, 236, 246], mountain: [82, 60, 52], desert: [244, 226, 174], swamp: [132, 136, 98], forest: [170, 168, 152],
    plains: [236, 218, 170], holy: [236, 218, 170], coast: [236, 218, 170] };
  // 얕은 바다: 해안 지형마다 [색, 폭 px, 세기]
  const SHALLOW = { desert: [[76, 156, 156], 12, 0.55], plains: [[62, 112, 138], 11, 0.40], coast: [[66, 130, 146], 11, 0.45],
    holy: [[62, 112, 138], 11, 0.40], forest: [[52, 92, 120], 8, 0.38], swamp: [[70, 104, 100], 12, 0.45],
    frost: [[92, 120, 150], 6, 0.40], mountain: [[30, 44, 86], 4, 0.0] };
  const ISLES = ['redsail', 'treasure', 'harpyrock', 'bellreef', 'wreckisles'];

  const frac = (v) => v - Math.floor(v);
  const hash2 = (a, b, s = 0) => frac(Math.sin(a * 12.9898 + b * 78.233 + s * 37.719) * 43758.5453);
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  function* steps(lab, provinces, world) {
    const W = lab.w, H = lab.h, N = W * H, D = lab.data;
    const F = FEATURES[world.map && world.map.coast] || null;
    const keys = lab.keys, NK = keys.length + 1;
    const ter = [''], reg = [''];
    keys.forEach((k) => { ter.push(provinces[k].terrain); reg.push(provinces[k].region); });
    const kidx = {};
    keys.forEach((k, i) => { kidx[k] = i + 1; });
    const isL = (k) => kidx[k] || -1;
    // ── 기본 마스크 ──
    const mask = (fn) => { const m = new Uint8Array(N); for (let i = 0; i < N; i++) if (fn(i)) m[i] = 1; return m; };
    const land = mask((i) => D[i] > 0);
    const T = (t) => mask((i) => D[i] > 0 && ter[D[i]] === t);
    const R = (r) => mask((i) => D[i] > 0 && reg[D[i]] === r);
    const Pm = (k) => { const L = isL(k); return mask((i) => D[i] === L); };
    const mtn = T('mountain'), frost = T('frost'), desert = T('desert'), swamp = T('swamp'), forest = T('forest'), holy = T('holy');
    const X = (i) => i % W, Y = (i) => (i - (i % W)) / W;
    const at = (m, x, y) => (x >= 0 && y >= 0 && x < W && y < H ? m[y * W + x] : 0);
    const nb4 = (m, i, v) => { const x = X(i), y = Y(i); return at(m, x - 1, y) === v || at(m, x + 1, y) === v || at(m, x, y - 1) === v || at(m, x, y + 1) === v; };

    yield;
    // 바다(지도 가장자리에 닿는 물)와 호수
    const sea = new Uint8Array(N), stack = [];
    for (let x = 0; x < W; x++) { stack.push(x, (H - 1) * W + x); }
    for (let y = 0; y < H; y++) { stack.push(y * W, y * W + W - 1); }
    while (stack.length) {
      const i = stack.pop();
      if (land[i] || sea[i]) continue;
      sea[i] = 1;
      const x = X(i);
      if (x > 0) stack.push(i - 1); if (x < W - 1) stack.push(i + 1); if (i >= W) stack.push(i - W); if (i + W < N) stack.push(i + W);
    }
    const lakes = mask((i) => !land[i] && !sea[i]);
    const water = mask((i) => !land[i]);
    yield;
    const dtLand = edt(land, W, H).d;
    yield;
    const ws = edt(water, W, H), dtSea = ws.d, near = ws.near;   // 물 픽셀마다 가장 가까운 땅 픽셀
    const NL = (i) => D[near[i]];                                    // 그 해안의 지방 번호
    yield;
    // 작은 바위섬(본토·이름 있는 섬이 아닌 200px 미만 땅 조각)
    const comp = new Int32Array(N), csize = [0];
    for (let s = 0; s < N; s++) {
      if (!land[s] || comp[s]) continue;
      const id = csize.length; let n = 0; const st = [s]; comp[s] = id;
      while (st.length) {
        const i = st.pop(); n++;
        const x = i % W;
        if (x > 0 && land[i - 1] && !comp[i - 1]) { comp[i - 1] = id; st.push(i - 1); }
        if (x < W - 1 && land[i + 1] && !comp[i + 1]) { comp[i + 1] = id; st.push(i + 1); }
        if (i >= W && land[i - W] && !comp[i - W]) { comp[i - W] = id; st.push(i - W); }
        if (i + W < N && land[i + W] && !comp[i + W]) { comp[i + W] = id; st.push(i + W); }
      }
      csize.push(n);
    }
    let bigC = 1; csize.forEach((n, id) => { if (n > csize[bigC]) bigC = id; });
    const isleL = new Set(ISLES.map(isL));
    const sker = mask((i) => land[i] && comp[i] !== bigC && !isleL.has(D[i]) && csize[comp[i]] < 200);
    // 해안 픽셀(er): 네 이웃 중 물이 있는 땅. 프레임 밖은 땅으로 본다 (map.js 의 해안 판정과 같게)
    const inner = new Uint8Array(N), er = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      if (!land[i]) continue;
      const x = i % W;
      const e = (x > 0 && !land[i - 1]) || (x < W - 1 && !land[i + 1]) || (i >= W && !land[i - W]) || (i + W < N && !land[i + W]);
      er[i] = e ? 1 : 0; inner[i] = e ? 0 : 1;
    }

    yield;
    // ── 값 잡음 (시드 고정): 격자 값은 해시 4개의 합(거의 정규분포), 사이는 Catmull-Rom ──
    const cr = (p0, p1, p2, p3, t) => p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
    // 잡음 마당: (x, y) → u = au·x + bu·y, v = av·x + bv·y 로 옮겨 값 잡음을 읽는다. 격자는 프레임 네 귀퉁이가 닿는 범위만 미리 만든다
    // box: [x0, y0, x1, y1] 만 센다 (그 밖은 0 — 쓰는 지역 둘레만 세서 빠르게)
    function field(seed, au, bu, av, bv, box) {
      const [bx0, by0, bx1, by1] = box || [0, 0, W - 1, H - 1];
      const cs = [[bx0, by0], [bx1 + 1, by0], [bx0, by1 + 1], [bx1 + 1, by1 + 1]].map(([x, y]) => [au * x + bu * y, av * x + bv * y]);
      const u0 = Math.floor(Math.min(...cs.map((c) => c[0]))) - 2, v0 = Math.floor(Math.min(...cs.map((c) => c[1]))) - 2;
      const gw = Math.ceil(Math.max(...cs.map((c) => c[0]))) - u0 + 4, gh = Math.ceil(Math.max(...cs.map((c) => c[1]))) - v0 + 4;
      const g = new Float32Array(gw * gh);
      for (let b = 0; b < gh; b++) for (let a = 0; a < gw; a++) {
        const gx = a + u0, gy = b + v0;
        g[b * gw + a] = (hash2(gx, gy, seed) + hash2(gx, gy, seed + 0.31) + hash2(gx, gy, seed + 0.67) + hash2(gx, gy, seed + 0.89) - 2) * 1.732;
      }
      const out = new Float32Array(N);
      for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
        const u = au * x + bu * y - u0, v = av * x + bv * y - v0;
        const iu = Math.floor(u), iv = Math.floor(v), tu = u - iu, tv = v - iv;
        let o = (iv - 1) * gw + iu - 1;
        const r0 = cr(g[o], g[o + 1], g[o + 2], g[o + 3], tu); o += gw;
        const r1 = cr(g[o], g[o + 1], g[o + 2], g[o + 3], tu); o += gw;
        const r2 = cr(g[o], g[o + 1], g[o + 2], g[o + 3], tu); o += gw;
        const r3 = cr(g[o], g[o + 1], g[o + 2], g[o + 3], tu);
        out[y * W + x] = cr(r0, r1, r2, r3, tv);
      }
      return out;
    }
    const vnoise = (cell, seed, box) => field(seed, 1 / cell, 0, 0, 1 / cell, box);
    function aniso(cell, seed, ang, stretch, box) {
      const a = ang * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);
      return field(seed, c / (cell * stretch), sn / (cell * stretch), -sn / cell, c / cell, box);
    }
    // 마스크를 감싸는 상자 + 여유 pad (빈 마스크면 1px 상자)
    function boxOf(m, pad) {
      let x0 = W, y0 = H, x1 = -1, y1 = -1;
      for (let i = 0; i < N; i++) if (m[i]) { const x = X(i), y = Y(i); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0) return [0, 0, 0, 0];
      return [Math.max(0, x0 - pad), Math.max(0, y0 - pad), Math.min(W - 1, x1 + pad), Math.min(H - 1, y1 + pad)];
    }
    const blurM = (m, sig) => blur(Float32Array.from(m), W, H, sig);

    yield;
    // ── 높이 (그림에만 쓴다) → 음영 ──
    const elev = new Float32Array(N);
    for (let i = 0; i < N; i++) elev[i] = Math.min(dtLand[i], 20) / 20 * 0.12;
    const mBox = boxOf(mtn, 12), fBox = boxOf(frost, 22);
    const nA1 = aniso(7, 41, -72, 3.2, mBox), nA2 = aniso(3, 42, -72, 2.0, mBox), nB1 = aniso(9, 47, 35, 3.0, mBox), nB2 = aniso(4, 48, 35, 2.0, mBox);
    const chainA = new Float32Array(N);
    yield;
    const mtnS = blurM(mtn, 2.2), mtn1 = blurM(mtn, 1.0), frostS = blurM(frost, 5), holyS = blurM(holy, 2.0), duchS = blurM(R('duchies'), 3);
    yield;
    const icecap = new Float32Array(N);
    const dBox = boxOf(R('duchies'), 14), v18 = vnoise(18, 5, fBox), v8 = vnoise(8, 61, dBox), v4 = vnoise(4, 62, dBox);
    yield;
    for (let i = 0; i < N; i++) {
      if (i && !(i & 0xffff)) yield;   // 쉬는 틈에 나눠 셀 때 한 조각이 길지 않게
      chainA[i] = clamp01(1 - Math.abs(nA1[i] * 0.75 + nA2[i] * 0.25)) ** 2.4;
      const chainB = clamp01(1 - Math.abs(nB1[i] * 0.7 + nB2[i] * 0.3)) ** 3;
      elev[i] += mtnS[i] * (0.22 + 0.78 * chainA[i]) + mtnS[i] * 0.15 * chainB;
      elev[i] += mtn1[i] * Math.min(dtLand[i], 3) / 3 * 0.25;
      icecap[i] = clamp01(frostS[i]) ** 1.4 * clamp01(Math.min(dtLand[i], 14) / 14);
      elev[i] += icecap[i] * (0.36 + 0.06 * v18[i]);
      elev[i] += clamp01((holyS[i] - 0.35) / 0.3) * 0.22;
      elev[i] += duchS[i] * Math.min(1.2, Math.max(-0.3, v8[i] * 0.6 + v4[i] * 0.3)) * 0.26;
    }
    yield;
    const rs = Pm('redsail'), hr = Pm('harpyrock'), trs = Pm('treasure'), wre = Pm('wreckisles'), pc = Pm('piratecliff');
    const volc = new Uint8Array(N), volR = new Float32Array(N);
    const [RSX, RSY] = F ? F.redsail : [0, 0], [VX, VY] = F ? F.volcano : [-99, -99];
    {
      const rsB = blurM(rs, 1), hrB = blurM(hr, 1), hrN = aniso(3, 71, 20, 1.4, boxOf(hr, 6)), lava = isL('lavacave');
      for (let i = 0; i < N; i++) {
        const x = X(i), y = Y(i);
        if (F && rsB[i]) elev[i] += rsB[i] * Math.exp(-(((x - RSX) / 9) ** 2 + ((y - RSY) / 6.5) ** 2)) * 0.55;
        if (hrB[i]) elev[i] += hrB[i] * Math.min(2, Math.max(0, hrN[i])) * 0.35;
        volR[i] = Math.hypot(x - VX, (y - VY) * 1.05);
        if (F && land[i] && volR[i] < 15.5 && D[i] === lava) { volc[i] = 1; elev[i] += clamp01(1 - Math.abs(volR[i] - 6) / 9.5) * 0.5; }
      }
    }
    yield;
    // 능선(cutEdges) 둘레를 높게
    const cutb = new Uint8Array(N), cut = new Set();
    (world.cutEdges || []).forEach(([a, b]) => { cut.add(isL(a) * 256 + isL(b)); cut.add(isL(b) * 256 + isL(a)); });
    for (let i = 0; i < N; i++) {
      const L = D[i]; if (!L) continue;
      const x = X(i);
      if (x < W - 1 && D[i + 1] && cut.has(L * 256 + D[i + 1])) cutb[i] = cutb[i + 1] = 1;
      if (i + W < N && D[i + W] && cut.has(L * 256 + D[i + W])) cutb[i] = cutb[i + W] = 1;
    }
    yield;
    {
      const rd = edt(mask((i) => !cutb[i]), W, H).d, rch = aniso(6, 43, 0, 1.0, boxOf(cutb, 22)), v24 = vnoise(24, 14);
      for (let i = 0; i < N; i++) {
        if (land[i]) elev[i] += Math.exp(-((rd[i] / 6) ** 2)) * (0.45 + 0.35 * (1 - Math.abs(rch[i])));
        elev[i] += v24[i] * 0.03;
      }
    }
    yield;
    const el = blur(elev, W, H, 0.8), shade = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const x = X(i), y = Y(i);
      const gx = (x === 0 ? el[i + 1] - el[i] : x === W - 1 ? el[i] - el[i - 1] : (el[i + 1] - el[i - 1]) / 2) * 10;
      const gy = (y === 0 ? el[i + W] - el[i] : y === H - 1 ? el[i] - el[i - W] : (el[i + W] - el[i - W]) / 2) * 10;
      shade[i] = Math.min(1.35, Math.max(0.55, 1 + (-gx * 0.8 - gy * 1.0) * 0.32));
    }

    yield;
    // ── 물의 생김새: 좁은 만(피오르·리아스)은 흰 테 없이 어둡게 ──
    const openSea = new Uint8Array(N);
    {
      const deep = mask((i) => dtSea[i] > 4.5), tmp = new Uint8Array(N);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        let v = 0; for (let d = -5; d <= 5 && !v; d++) v = at(deep, x + d, y); tmp[y * W + x] = v;
      }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        let v = 0; for (let d = -5; d <= 5 && !v; d++) v = at(tmp, x, y + d); openSea[y * W + x] = v;
      }
    }
    yield;
    const inlet = mask((i) => sea[i] && !openSea[i]);
    const seaOpen = mask((i) => sea[i] && openSea[i]);
    const erInlet = mask((i) => er[i] && !nb4(seaOpen, i, 1) && nb4(inlet, i, 1));
    yield;
    // 석호: 땅을 반지름 5 로 닫았을 때 막히는 바다 (남서 방파 섬 뒤, 동쪽 사주 뒤)
    const dil = mask((i) => land[i] || dtSea[i] <= 5);
    const closed = mask((i) => dil[i]);
    { const e = edt(dil, W, H).d; for (let i = 0; i < N; i++) closed[i] = dil[i] && e[i] > 5 ? 1 : land[i]; }
    yield;
    const lagSW = mask((i) => sea[i] && closed[i] && Y(i) > 300 && X(i) < 200 && dtSea[i] <= 6);
    const lagE = mask((i) => sea[i] && closed[i] && X(i) > 596 && Y(i) > 140 && Y(i) < 285);
    const ell = (x, y, [cx, cy, rx, ry, ang]) => {
      const a = ang * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
      return Math.hypot(((x - cx) * c + (y - cy) * s) / rx, (-(x - cx) * s + (y - cy) * c) / ry);
    };
    const near2 = (i, e) => Math.abs(X(i) - e[0]) <= Math.max(e[2], e[3]) + 1 && Math.abs(Y(i) - e[1]) <= Math.max(e[2], e[3]) + 1;
    const atollLag = mask((i) => F && !land[i] && near2(i, F.atoll) && ell(X(i), Y(i), F.atoll) < 0.98);
    const rsBay = mask((i) => F && !land[i] && F.rsBay.some((e) => near2(i, e) && ell(X(i), Y(i), e) < 1));

    yield;
    // ── 강·와디·협곡 ──
    const river = new Uint8Array(N), wadi = new Uint8Array(N), gorge0 = new Uint8Array(N);
    if (F) F.rivers.forEach(([pts, kind]) => {
      const tgt = kind === 'r' ? river : kind === 'w' ? wadi : gorge0;
      for (let s = 0; s + 1 < pts.length; s++) {
        const [x0, y0] = pts[s], [x1, y1] = pts[s + 1], n = Math.floor(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2) + 1;
        for (let q = 0; q < n; q++) {
          const t = n > 1 ? q / (n - 1) : 0;
          const x = x0 + (x1 - x0) * t + Math.sin((y0 + (y1 - y0) * t) * 0.45) * 1.4;
          const y = y0 + (y1 - y0) * t + Math.sin((x0 + (x1 - x0) * t) * 0.37) * 1.0;
          const xi = Math.round(x), yi = Math.round(y);
          if (xi < 0 || yi < 0 || xi >= W || yi >= H || !land[yi * W + xi]) return;
          tgt[yi * W + xi] = 1;
        }
      }
    });
    const gorge = mask((i) => land[i] && (gorge0[i] || (X(i) > 0 && gorge0[i - 1])));

    yield;
    // ── 칠하기: 땅 픽셀 = 세력을 덮은 바탕 × K + A (곱하기·섞기·칠하기를 차례로 접는다) ──
    const K = new Float32Array(N), A = new Float32Array(N * 3);
    const mul = (i, f) => { K[i] *= f; A[i * 3] *= f; A[i * 3 + 1] *= f; A[i * 3 + 2] *= f; };
    const mix = (i, c, a) => { K[i] *= 1 - a; for (let j = 0; j < 3; j++) A[i * 3 + j] = A[i * 3 + j] * (1 - a) + c[j] * a; };
    const set = (i, c) => { K[i] = 0; A[i * 3] = c[0]; A[i * 3 + 1] = c[1]; A[i * 3 + 2] = c[2]; };
    const hv = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      hv[i] = frac(Math.sin(X(i) * 12.9898 + Y(i) * 78.233) * 43758.5453);
      const k = 0.45 + 0.25 * clamp01(mtnS[i] + frostS[i]);
      K[i] = (1 - k) + k * shade[i];
    }
    yield;
    // 바탕 지형 색 (+ 산·성지·평야·해안 잔무늬)
    const under = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const L = D[i]; if (!L) continue;
      const c = TCOL[ter[L]] || TCOL.plains, v = 0.94 + hv[i] * 0.1;
      for (let j = 0; j < 3; j++) under[i * 3 + j] = c[j] * v;
    }
    const DOTS = { mountain: [[0, 0, [60, 30, 25]], [-1, 0, [240, 150, 40]], [0, -1, [60, 30, 25]], [0, 1, [60, 30, 25]]],
      holy: [[0, 0, [245, 240, 220]], [-1, 0, [245, 240, 220]], [-2, 0, [245, 240, 220]], [-1, -1, [245, 240, 220]], [-1, 1, [245, 240, 220]]],
      plains: [[0, 0, [200, 235, 150]], [0, 1, [200, 235, 150]]], coast: [[0, 0, [200, 230, 160]]] };
    for (let i = 0; i < N; i++) {
      const L = D[i]; if (!L || hv[i] >= 0.035) continue;
      const spec = DOTS[ter[L]]; if (!spec || (ter[L] === 'holy' && hv[i] >= 0.012)) continue;
      const x = X(i), y = Y(i);
      spec.forEach(([dy, dx, c]) => {
        const x2 = Math.min(W - 1, Math.max(0, x + dx)), y2 = Math.min(H - 1, Math.max(0, y + dy)), i2 = y2 * W + x2;
        if (D[i2] !== L) return;
        for (let j = 0; j < 3; j++) under[i2 * 3 + j] = under[i2 * 3 + j] * 0.45 + c[j] * 0.55;
      });
    }
    // 찍기: 패턴(글자 줄)을 왼쪽 위 x0, y0 에. 한 픽셀이라도 ok 밖이면 통째로 건너뛴다
    function put(x0, y0, pat, cols, ok) {
      const cells = [];
      pat.forEach((row, j) => [...row].forEach((ch, q) => { if (cols[ch]) cells.push([x0 + q, y0 + j, ch]); }));
      if (!cells.every(([x, y]) => x >= 0 && y >= 0 && x < W && y < H && ok[y * W + x])) return false;
      cells.forEach(([x, y, ch]) => { const k = cols[ch], i = y * W + x; if (k[0] === 'mul') mul(i, k[1]); else mix(i, k[1], k[2]); });
      return true;
    }
    function cells(cw, ch, seed) {
      const out = [];
      for (let gy = 0; gy <= Math.floor(H / ch); gy++) for (let gx = 0; gx <= Math.floor(W / cw); gx++) {
        out.push([Math.floor(gx * cw + 1 + hash2(gx, gy, seed) * (cw - 2)), Math.floor(gy * ch + 1 + hash2(gx, gy, seed + 1) * (ch - 2)), hash2(gx, gy, seed + 2)]);
      }
      return out;
    }
    const ok = (m, x, y) => x >= 0 && y >= 0 && x < W && y < H && m[y * W + x];

    yield;
    // 서리 변경: 바람에 다져진 설원(빛·그늘 조각), 빙원 위 크레바스 호, 누나탁(바위 봉우리) 무리
    const v14 = vnoise(14, 83, fBox), v6 = vnoise(6, 84, fBox);
    const snowM = mask((i) => frost[i] && !volc[i] && !sker[i]);
    for (let i = 0; i < N; i++) {
      if (!snowM[i]) continue;
      const lit = clamp01((shade[i] - 0.8) / 0.5 + (v14[i] * 0.6 + v6[i] * 0.4) * 0.22);
      mix(i, [136 + 112 * lit, 160 + 91 * lit, 198 + 57 * lit], Math.min(0.8, Math.max(0, 0.30 + icecap[i] * 0.55)));
    }
    yield;
    const iceOk = mask((i) => snowM[i] && inner[i] && icecap[i] > 0.42 && dtLand[i] > 3);
    cells(12, 10, 81).forEach(([cx, cy, h]) => {
      if (h > 0.42 || !ok(iceOk, Math.min(cx, W - 1), Math.min(cy, H - 1))) return;
      const ang = (hash2(cx, cy, 5) - 0.5) * 1.4, cur = (0.5 + hash2(cx, cy, 6)) * (hash2(cx, cy, 10) > 0.5 ? 1 : -1), n = 2 + Math.floor(hash2(cx, cy, 7) * 2);
      const pts = new Map();
      for (let t = -n; t <= n; t++) {
        const x = Math.round(cx + t * Math.cos(ang) - cur * (t / n) ** 2 * Math.sin(ang) * n / 2);
        const y = Math.round(cy + t * Math.sin(ang) + cur * (t / n) ** 2 * Math.cos(ang) * n / 2);
        pts.set(x + ',' + y, [x, y]);
      }
      const P = [...pts.values()];
      if (!P.every(([x, y]) => y + 1 < H && ok(iceOk, x, y))) return;
      P.forEach(([x, y]) => {
        mix(y * W + x, [120, 148, 192], 0.55);
        if (!pts.has(x + ',' + (y + 1)) && hash2(x, y, 12) > 0.5) mix((y + 1) * W + x, [252, 253, 255], 0.3);
      });
    });
    const nunOk = mask((i) => snowM[i] && inner[i] && icecap[i] > 0.5 && dtLand[i] > 4);
    cells(26, 20, 85).forEach(([cx, cy, h]) => {
      if (h > 0.55 || !ok(nunOk, Math.min(cx, W - 1), Math.min(cy, H - 1))) return;
      const shape = [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 1], [2, 1], [1, 2], [0, -1]].slice(0, 3 + Math.floor(hash2(cx, cy, 9) * 4));
      if (!shape.every(([dx, dy]) => cy + dy < H - 1 && cx + dx < W - 1 && ok(nunOk, cx + dx, cy + dy))) return;
      const has = (dx, dy) => shape.some(([a, b]) => a === dx && b === dy);
      shape.forEach(([dx, dy]) => set((cy + dy) * W + cx + dx, [74, 76, 88]));
      shape.forEach(([dx, dy]) => { if (!has(dx + 1, dy)) mul((cy + dy) * W + cx + dx + 1, 0.82); });
      const top = shape.reduce((a, b) => (b[1] < a[1] || (b[1] === a[1] && b[0] < a[0]) ? b : a));
      set((cy + top[1]) * W + cx + top[0], [226, 232, 242]);
    });
    yield;
    // 용의 등뼈: 골짜기 그늘, 능선 빛, 너덜, 높은 능선에만 가는 눈줄
    const mm = mask((i) => mtn[i] && !volc[i]);
    for (let i = 0; i < N; i++) {
      if (!mm[i]) continue;
      if (chainA[i] < 0.12 && mtnS[i] > 0.5) mul(i, 0.86);
      if (chainA[i] > 0.82 && mtnS[i] > 0.6) mul(i, 1.08);
      if (hv[i] > 0.965) mix(i, [70, 50, 46], 0.5);
    }
    yield;
    {
      const dnm = edt(mask((i) => !(land[i] && !mtn[i])), W, H).d;
      const es = []; for (let i = 0; i < N; i++) if (mm[i]) es.push(el[i]);
      es.sort((a, b) => a - b);
      const q = es.length ? es[Math.floor((es.length - 1) * 0.94)] : 1e9;
      const snowl = mask((i) => mm[i] && chainA[i] > 0.94 && el[i] > q && dnm[i] > 8 && dtLand[i] > 4);
      for (let i = 0; i < N; i++) {
        if (!snowl[i]) continue;
        const x = X(i), y = Y(i);
        if (ok(snowl, x, y - 1) && ok(snowl, x - 1, y)) continue; // 1px 두께로
        mix(i, [242, 240, 246], 0.72);
      }
    }
    yield;
    // 용암 동굴 화산: 남서에서 빛을 받는 현무암 원뿔, 방사 골, 북동 바다로 열린 칼데라 테
    const vang = (i) => Math.atan2(Y(i) - VY, X(i) - VX);
    const coneM = mask((i) => volc[i] && !frost[i]);
    {
      const vg = vnoise(4, 141, boxOf(coneM, 1));
      for (let i = 0; i < N; i++) {
        if (!coneM[i]) continue;
        const a = vang(i), face = Math.cos(a - 135 * Math.PI / 180), rad = clamp01(1 - volR[i] / 15.5);
        const gully = frac(a / (2 * Math.PI) * 26 + vg[i] * 0.3) < 0.18 ? 0.82 : 1;
        const f = (0.5 + 0.95 * (face * 0.5 + 0.5)) * (0.85 + 0.3 * rad) * gully;
        mix(i, [112 * f, 92 * f, 86 * f], Math.min(0.92, Math.max(0, 0.55 + rad * 0.5)));
      }
    }
    const calNear = mask((i) => (sea[i] || lakes[i]) && Math.hypot(X(i) - VX, Y(i) - VY) < 6.5);
    const rim = mask((i) => coneM[i] && nb4(calNear, i, 1));
    const rimLit = mask((i) => rim[i] && Math.abs(vang(i) - 110 * Math.PI / 180) < 0.7);
    yield;
    // 붉은 모래 황야: 바르한 초승달·끊어진 세이프 능선, 사이는 자갈 평원. 염전(사브카)은 흰 소금 껍질과 다각형 균열망
    const sab = new Uint8Array(N);
    if (F) F.sabkha.forEach(([k, cx, cy, rx, ry, seed, amp]) => {
      const L = isL(k), vn = vnoise(6, seed, boxOf(Pm(k), 1));
      for (let i = 0; i < N; i++) if (D[i] === L && Math.hypot((X(i) - cx) / rx, (Y(i) - cy) / ry) + vn[i] * amp < 1) sab[i] = 1;
    });
    const redsand = R('redsand'), oasisroad = R('oasisroad');
    for (let i = 0; i < N; i++) if (desert[i] && !sab[i]) mix(i, [214, 160, 96], 0.12);
    yield;
    const erg = (() => { const bx = boxOf(redsand, 1), a = vnoise(22, 96, bx), b = vnoise(9, 97, bx); return mask((i) => a[i] + b[i] * 0.4 > 0.05); })();
    const gw = mask((i) => gorge[i] || wadi[i]);
    const duneOk = mask((i) => desert[i] && redsand[i] && inner[i] && dtLand[i] > 2 && !sab[i] && !gw[i] && !nb4(gw, i, 1));
    {
      const Lc = ['mix', [250, 226, 170], 0.42], Dc = ['mul', 0.76];
      const BIG = ['LL...', '.LLL.', '.DLLl', '.LLL.', 'LL...'], MID = ['LL..', '.DLL', 'LL..'], SML = ['L.', 'DL', 'L.'];
      cells(8, 7, 99).forEach(([cx, cy, h]) => {
        if (!ok(duneOk, cx, cy)) return;
        const e = erg[cy * W + cx];
        if (h < (e ? 0.34 : 0.05)) put(cx - 2, cy - 2, hash2(cx, cy, 3) > 0.45 ? BIG : MID, { L: Lc, D: Dc, l: ['mix', [250, 226, 170], 0.2] }, duneOk);
        else if (h < (e ? 0.55 : 0.09)) put(cx, cy - 1, SML, { L: Lc, D: Dc }, duneOk);
        else if (h < (e ? 0.75 : 0.12)) {
          const n = 6 + Math.floor(hash2(cx, cy, 4) * 5);
          for (let q = 0; q < n; q++) {
            if (hash2(cx + q, cy, 8) < 0.18) continue;
            const x = cx - 4 + q, y = cy + Math.round((4 - q) * 0.35);
            if (ok(duneOk, x, y) && ok(duneOk, x, y + 1)) { mix(y * W + x, [252, 228, 172], 0.55); mul((y + 1) * W + x, 0.74); }
          }
        }
      });
    }
    for (let i = 0; i < N; i++) {
      if (!((desert[i] || oasisroad[i]) && inner[i] && !sab[i])) continue;
      if (hv[i] > 0.93 && !(redsand[i] && erg[i])) mul(i, 0.84);
      if (hv[i] < 0.025) mix(i, [240, 224, 186], 0.4);
    }
    yield;
    {
      const cw = 4.5, vn = vnoise(3, 23, boxOf(sab, 1)), bid = new Float64Array(N);
      for (let i = 0; i < N; i++) {
        if (!sab[i] && !(X(i) > 0 && sab[i - 1]) && !(i >= W && sab[i - W])) continue;
        const x = X(i), y = Y(i), gx = Math.floor(x / cw), gy = Math.floor(y / cw);
        let best = 1e9;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          const cx = gx + ox, cy = gy + oy;
          const d = Math.hypot(x - (cx + 0.15 + hash2(cx, cy, 21) * 0.7) * cw, y - (cy + 0.15 + hash2(cx, cy, 22) * 0.7) * cw) + vn[i] * 0.5;
          if (d < best) { best = d; bid[i] = cx * 1000 + cy; }
        }
      }
      for (let i = 0; i < N; i++) {
        if (!sab[i]) continue;
        mix(i, [238, 234, 222], 0.8);
        const x = X(i);
        if ((x < W - 1 && bid[i] !== bid[i + 1]) || (i + W < N && bid[i] !== bid[i + W])) mul(i, 0.9);
      }
    }
    yield;
    for (let i = 0; i < N; i++) {
      if (wadi[i] && !sab[i]) mix(i, [236, 212, 160], 0.45);
      if (gorge[i]) set(i, [96, 40, 30]);
      else if (land[i] && ((i >= W && gorge[i - W]) || (X(i) > 0 && gorge[i - 1]))) mix(i, [232, 150, 100], 0.6);
    }
    yield;
    // 오아시스 교역로: 초원 풀포기, 오아시스(파란 웅덩이와 야자 고리), 대상 길 점선
    for (let i = 0; i < N; i++) {
      if (!(oasisroad[i] && ter[D[i]] === 'plains' && inner[i])) continue;
      const x = X(i), y = Y(i), gx = Math.floor(x / 3), gy = Math.floor(y / 3);
      if (hash2(gx, gy, 31) < 0.35 && x % 3 === Math.floor(hash2(gx, gy, 32) * 3) && y % 3 === 1) mul(i, 0.8);
    }
    if (F) {
      const seen = new Set();
      line(F.track, 0.5).forEach(([x, y]) => {
        const xi = Math.round(x + Math.sin(y * 0.3) * 0.8), yi = Math.round(y), key = xi + ',' + yi;
        if (seen.has(key)) return;
        seen.add(key);
        if (seen.size % 3 === 0 && ok(land, xi, yi) && !sab[yi * W + xi] && Math.min(...F.oases.map(([ox, oy]) => Math.hypot(xi - ox, yi - oy))) > 5) mix(yi * W + xi, [244, 228, 190], 0.65);
      });
      F.oases.forEach(([ox, oy]) => {
        for (let y = oy - 3; y <= oy + 3; y++) for (let x = ox - 3; x <= ox + 3; x++) {
          if (!ok(land, x, y) || ell(x, y, [ox, oy, 2.6, 1.9, 10]) >= 1) continue;
          set(y * W + x, ell(x, y, [ox - 0.6, oy - 0.4, 1.2, 0.8, 0]) < 1 ? [120, 186, 206] : [64, 132, 168]);
        }
        for (let t = 0; t < 8; t++) {
          if (hash2(ox, oy + t, 33) < 0.2) continue;
          const an = t / 8 * 2 * Math.PI + hash2(ox, t, 34) * 0.5, x = Math.round(ox + Math.cos(an) * 4.2), y = Math.round(oy + Math.sin(an) * 3.3);
          if (ok(land, x, y)) { set(y * W + x, [52, 104, 46]); set((y - 1) * W + x, [112, 164, 70]); }
        }
      });
    }
    yield;
    // 해적 절벽: 어두운 바위, 절벽 띠
    for (let i = 0; i < N; i++) {
      if (!pc[i]) continue;
      mix(i, [70, 66, 62], 0.25);
      if (inner[i] && dtLand[i] <= 2) mul(i, 0.78);
      if (hv[i] > 0.94) mul(i, 0.75);
    }
    yield;
    // 안개 늪(+ 갈대 삼각주): 젖은 땅, 웅덩이, 갈대
    const reedmouth = isL('reedmouth');
    const swp = mask((i) => swamp[i] || D[i] === reedmouth);
    {
      const sBox = boxOf(swp, 1), p3 = vnoise(3, 121, sBox), p2 = vnoise(2, 122, sBox);
      for (let i = 0; i < N; i++) {
        if (!swp[i]) continue;
        mix(i, [54, 70, 58], 0.16);
        if (p3[i] + p2[i] * 0.5 > 1.45 && dtLand[i] > 1 && !river[i]) set(i, [58, 92, 96]);
        else if (hv[i] > 0.93) mix(i, [170, 176, 86], 0.6);
      }
    }
    yield;
    // 숲: 나무마다 밝은 수관과 그림자 (3px 칸에 한 그루)
    const mist = isL('mistshore');
    [[mask((i) => (forest[i] || D[i] === mist) && !sker[i]), 1.16, 0.74], [mask((i) => swp[i] && hv[i] > 0.5), 1.08, 0.86]].forEach(([tm, lo, hi]) => {
      const crown = mask((i) => {
        if (!tm[i]) return false;
        const x = X(i), y = Y(i), gx = Math.floor(x / 3), gy = Math.floor(y / 3);
        return hash2(gx, gy, 4) < 0.8 && x % 3 === Math.floor(hash2(gx, gy, 1) * 2) && y % 3 === Math.floor(hash2(gx, gy, 2) * 2);
      });
      for (let i = 0; i < N; i++) {
        if (crown[i]) mul(i, lo);
        else if (tm[i] && ok(crown, X(i) - 1, Y(i) - 1)) mul(i, hi);
      }
    });
    yield;
    // 왕관령: 밭 조각 (벽돌처럼 엇갈린, 구역마다 조금 돌아간 밭, 밝기 ±6 %, 산울타리)
    {
      const crown = R('crownlands'), th = {}, rot = (k) => (k === 'westmarch' ? -8 : ['granary', 'lakeside', 'silverroad'].includes(k) ? 22 : 12);
      keys.forEach((k, i) => { th[i + 1] = rot(k) * Math.PI / 180; });
      const fuv = (x, y, t) => {
        const u = (x * Math.cos(t) + y * Math.sin(t)) / 8.5, v = (-x * Math.sin(t) + y * Math.cos(t)) / 6.0;
        const fu = Math.floor(u);
        return [fu, Math.floor(v + 0.5 * (((fu % 2) + 2) % 2))];
      };
      for (let i = 0; i < N; i++) {
        if (!(crown[i] && ter[D[i]] === 'plains' && inner[i] && dtLand[i] > 1)) continue;
        const x = X(i), y = Y(i), t = th[D[i]], [fu, fv] = fuv(x, y, t);
        const fval = hash2(fu, fv, 7);
        mul(i, fval < 0.33 ? 0.94 : fval < 0.66 ? 1.0 : 1.06);
        if ((fu !== fuv(x - 1, y, t)[0] || fv !== fuv(x, y - 1, t)[1]) && hash2(fu, fv, 8) < 0.55) mul(i, 0.92);
      }
    }
    yield;
    // 세렌 해안: 포도밭·계단밭 줄
    {
      const sc = R('serencoast'), vn = vnoise(9, 131, boxOf(sc, 1));
      for (let i = 0; i < N; i++) {
        const x = X(i), y = Y(i);
        if (sc[i] && inner[i] && dtLand[i] > 2 && vn[i] > 0.15 && y % 2 === 0 && (x + Math.floor(y / 2)) % 3 !== 0) mix(i, [70, 96, 52], 0.22);
      }
    }
    yield;
    // 성광령: 솟은 대지. 낮은 땅을 마주한 가장자리에 단애 털선(3~4px, 가장자리에 수직, 약 3px 간격)과 위쪽의 밝은 테
    {
      const holyR = mask((i) => land[i] && reg[D[i]] === 'holylands' && !mtn[i]);
      const lowOk = mask((i) => land[i] && !holyR[i] && !mtn[i] && !er[i]);
      yield;
      const hd = edt(holyR, W, H).d;
      yield;
      const dl = edt(mask((i) => !lowOk[i]), W, H).d;
      yield;
      const gsm = blurM(holyR, 1.6);
      yield;
      const border = [];
      for (let i = 0; i < N; i++) if (holyR[i] && nb4(lowOk, i, 1)) border.push(i);
      border.sort((a, b) => ((Y(a) * 7 + X(a) * 3) % 997) - ((Y(b) * 7 + X(b) * 3) % 997) || a - b);
      const acc = [];
      border.forEach((i) => {
        const x = X(i), y = Y(i);
        if (acc.some(([ax, ay]) => (x - ax) ** 2 + (y - ay) ** 2 < 3.1 ** 2)) return;
        acc.push([x, y]);
        const gx = x === 0 || x === W - 1 ? 0 : (gsm[i + 1] - gsm[i - 1]) / 2, gy = y === 0 || y === H - 1 ? 0 : (gsm[i + W] - gsm[i - W]) / 2;
        const nn = Math.hypot(gx, gy) || 1, len = 3 + (hash2(x, y, 41) > 0.45 ? 1 : 0);
        for (let s = 1; s <= len; s++) {
          const X2 = Math.round(x + gx / nn * s), Y2 = Math.round(y + gy / nn * s), j = Y2 * W + X2;
          if (ok(holyR, X2, Y2) && !er[j]) mix(j, [84, 70, 50], 0.78 - 0.1 * s);
        }
      });
      for (let i = 0; i < N; i++) {
        if (!holyR[i] || er[i]) continue;
        if (dl[i] <= hd[i] + 1.5 && hd[i] > 4.2 && hd[i] <= 5.4) mix(i, [255, 250, 232], 0.3);
        if (inner[i] && hv[i] > 0.5) mix(i, [252, 246, 224], 0.08);
      }
    }
    yield;
    // 발렌 공작령: 7px 언덕 호 (서쪽 빛, 동쪽 그늘)
    {
      const duk = R('duchies'), dOk = mask((i) => duk[i] && !forest[i] && !frost[i] && inner[i] && dtLand[i] > 4);
      cells(14, 11, 61).forEach(([cx, cy, h]) => {
        if (h < 0.62) put(cx - 3, cy - 1, ['..LLD..', '.L..sD.', 'L..ssSD'], { L: ['mix', [196, 222, 206], 0.38], D: ['mul', 0.58], s: ['mul', 0.86], S: ['mul', 0.76] }, dOk);
      });
    }
    yield;
    // 작은 바위섬: 모난 맨바위 (북서 면 밝게, 남동 면 어둡게, 북쪽은 눈), 늪 앞바다의 방파 섬은 모래
    const fog = R('fogswamp');
    const nwFace = (i) => !ok(land, X(i), Y(i) - 1) || !ok(land, X(i) - 1, Y(i));
    const seFace = (i) => !ok(land, X(i), Y(i) + 1) || !ok(land, X(i) + 1, Y(i));
    for (let i = 0; i < N; i++) {
      if (!sker[i]) continue;
      const nw = nwFace(i), se = seFace(i);
      if (!fog[i]) {
        set(i, nw ? [150, 152, 160] : se ? [78, 80, 90] : [112, 114, 122]);
        if (nw && frost[i] && !ok(land, X(i), Y(i) - 1)) set(i, [236, 242, 250]);
        if (mtn[i]) set(i, nw ? [96, 74, 68] : [60, 48, 48]);
      } else set(i, se ? [178, 162, 118] : [206, 190, 142]);
    }
    yield;
    // 섬: 붉은 돛(화산 현무암 원뿔), 보물섬(산호 모래), 하피 바위(바위 너덜), 난파 군도(바위)
    for (let i = 0; i < N; i++) {
      const x = X(i), y = Y(i);
      if (rs[i]) {
        mix(i, [66, 52, 50], 0.45);
        const r = Math.hypot((x - RSX) / 10, (y - RSY) / 7);
        if (F && r < 1) mul(i, (0.8 + 0.4 * (Math.cos(Math.atan2(y - RSY, x - RSX) - 135 * Math.PI / 180) * 0.5 + 0.5)) * (0.9 + 0.25 * clamp01(1 - r)));
      }
      if (trs[i]) mix(i, [232, 212, 160], 0.62);
      if (hr[i] && hv[i] > 0.85) mix(i, [90, 84, 80], 0.5);
      if (wre[i]) { mix(i, [112, 108, 104], 0.35); if (hv[i] > 0.9) mul(i, 0.8); }
    }
    yield;
    // 바닷가 모래(사막·교역로), 산 해안의 절벽 그늘
    for (let i = 0; i < N; i++) {
      if (!land[i] || er[i] || dtLand[i] > 2) continue;
      if ((desert[i] || oasisroad[i]) && !pc[i] && !sker[i]) mix(i, [236, 214, 160], 0.6);
      if (mtn[i] && !coneM[i]) mul(i, 0.8);
    }
    // 강 (서리 변경에서는 언 물빛)
    for (let i = 0; i < N; i++) if (river[i]) set(i, frost[i] ? [150, 186, 214] : [64, 112, 150]);

    yield;
    // ── 바다: 남색 + 점 무늬 (게임 그대로), 해안 종류별 얕은 물을 해안을 따라 섞는다 ──
    const fixed = new Uint8ClampedArray(N * 4);
    const setF = (i, c) => { fixed[i * 4] = c[0]; fixed[i * 4 + 1] = c[1]; fixed[i * 4 + 2] = c[2]; fixed[i * 4 + 3] = 255; };
    {
      const NT = (i) => ter[NL(i)] || '';
      const piratL = isL('piratecliff');
      const clf = mask((i) => water[i] && (NT(i) === 'mountain' || NL(i) === piratL));
      const fields = [new Float32Array(N), new Float32Array(N), new Float32Array(N), new Float32Array(N), new Float32Array(N)];
      for (let i = 0; i < N; i++) {
        if (!water[i]) continue;
        const sh = clf[i] ? [[30, 44, 86], 4, 0] : SHALLOW[NT(i)] || [[62, 96, 128], 10, 0.35];
        fields[0][i] = sh[0][0]; fields[1][i] = sh[0][1]; fields[2][i] = sh[0][2]; fields[3][i] = sh[1]; fields[4][i] = sh[2];
      }
      yield;
      const ws5 = blurM(water, 5), cw = blurM(clf, 5), bf = fields.map((f) => blur(f, W, H, 5));
      yield;
      const tBox = boxOf(R('fogswamp'), 10), tfN = vnoise(5, 101, tBox), creekN = aniso(4, 102, 80, 1.6, tBox);
      const NR = (i) => reg[NL(i)] || '';
      const NP = (i) => NL(i);
      const brL = isL('bellreef'), trL = isL('treasure');
      const stackM = mask((i) => sker[i] && mtn[i]);
      let stackCy = 0, stackN = 0;
      for (let i = 0; i < N; i++) if (stackM[i]) { stackCy += Y(i); stackN++; }
      stackCy = stackN ? stackCy / stackN : -1;
      const spineL = new Set(['dragon', 'wyverncliff', 'lavacave', 'obsidian'].map(isL));
      for (let i = 0; i < N; i++) {
        if (i && !(i & 0xffff)) yield;
        if (!water[i]) continue;
        const x = X(i), y = Y(i), wsm = ws5[i] + 1e-6;
        let c = ((x * 3 + y * 5) % 37 === 0 || (x + y * 2) % 53 === 0) ? [51, 68, 122] : [36, 48, 94];
        const Cs = [bf[0][i] / wsm, bf[1][i] / wsm, bf[2][i] / wsm], Rs = bf[3][i] / wsm, As = bf[4][i] / wsm, cwi = cw[i] / wsm;
        let ramp = clamp01(1 - dtSea[i] / Math.max(Rs, 1)) ** 1.5 * As;
        if (inlet[i]) ramp *= 0.35;
        c = c.map((v, j) => v * (1 - ramp) + Cs[j] * ramp);
        if (dtSea[i] <= 2 && !inlet[i]) { const k2 = 0.4 * (1 - clamp01(cwi * 1.6)); c = c.map((v, j) => v * (1 - k2) + [70, 120, 128][j] * k2); }
        const kd = dtSea[i] <= 1.5 ? clamp01(cwi * 1.6) : 0;
        c = c.map((v, j) => v * (1 - kd) + [22, 30, 62][j] * kd);
        if (inlet[i]) { const kin = NT(i) === 'frost' ? 0.3 : 0.12; c = c.map((v, j) => v * (1 - kin) + [26, 40, 78][j] * kin); }
        if (sea[i]) {
          // 늪 앞바다 갯벌 (물길이 지나는 진흙 둔덕), 삼각주 하구의 진흙 부채, 석호
          if (NR(i) === 'fogswamp' && dtSea[i] <= 5 + tfN[i] * 2 && !lagSW[i] && Math.abs(creekN[i]) >= 0.12) {
            c = c.map((v, j) => v * 0.35 + [128, 124, 96][j] * 0.65);
            if (hv[i] > 0.8) c = c.map((v) => v * 0.9);
          }
          if (F && dtSea[i] <= 7) F.fans.forEach(([mx, my]) => {
            if (Math.abs(x - mx) > 8 || Math.abs(y - my - 2) > 6) return;
            const e = ell(x, y, [mx, my + 2, 7.5, 5.0, 0]);
            if (e < 1 && dtSea[i] <= 7) { const fk = clamp01(1.15 - e) * 0.8; c = c.map((v, j) => v * (1 - fk) + [176, 164, 120][j] * fk); }
          });
          if (lagSW[i]) c = c.map((v, j) => v * 0.3 + [112, 150, 128][j] * 0.7);
          if (lagE[i]) c = c.map((v, j) => v * 0.3 + [96, 184, 180][j] * 0.7);
          // 등뼈 앞 바위기둥의 파도 고리
          if (dtSea[i] <= 1 && spineL.has(NP(i)) && nb4(stackM, i, 1) && hv[i] > 0.55 && y < stackCy + 1) c = [214, 226, 232];
          // 산호: 종탑 암초의 파도 고리, 보물섬 환초의 바깥 초원과 석호
          if (NP(i) === brL && dtSea[i] >= 2 && dtSea[i] <= 4) {
            c = c.map((v, j) => v * 0.4 + [96, 188, 186][j] * 0.6);
            if (dtSea[i] > 3 && (x * 7 + y * 3) % 5 === 0) c = [232, 244, 240];
          }
          if (NP(i) === trL && dtSea[i] <= 3 && !atollLag[i]) {
            c = c.map((v, j) => v * 0.45 + [90, 176, 178][j] * 0.55);
            if (dtSea[i] > 2 && (x * 5 + y * 7) % 6 === 0) c = [226, 240, 236];
          }
        }
        if (atollLag[i]) { const f = 1 - 0.18 * clamp01(dtSea[i] / 4); c = [98 * f, 196 * f, 190 * f]; }
        if (rsBay[i]) c = c.map((v, j) => v * 0.35 + [70, 116, 136][j] * 0.65);   // 붉은 돛 칼데라 항구
        if (lakes[i]) {
          c = c.map((v, j) => v * 0.5 + [70, 128, 150][j] * 0.5);
          if (NT(i) === 'frost') c = (x + y * 3) % 7 === 0 ? [200, 222, 238] : [176, 206, 228];
        }
        if (Math.hypot(x - VX, y - VY) < 5.5) c = c.map((v, j) => v * 0.4 + [70, 104, 88][j] * 0.6);   // 칼데라: 따뜻한 유황 물
        setF(i, c);
      }
      yield;
      if (F) {
        // 유빙 (피오르 어귀에만 몇 조각), 난파 군도 암초 위의 난파선
        F.floes.forEach(([fx, fy, n]) => {
          const pts = [[0, 0], [1, 0], [0, 1], [-1, 0], [1, 1]].slice(0, n);
          pts.forEach(([dx, dy]) => {
            const x = fx + dx, y = fy + dy, i = y * W + x;
            if (!ok(sea, x, y) || dtSea[i] < 2) return;
            setF(i, [222, 232, 244]);
            if (ok(sea, x, y + 1) && !pts.some(([a, b]) => a === dx && b === dy + 1)) {
              const j = i + W; setF(j, [0, 1, 2].map((q) => fixed[j * 4 + q] * 0.6 + [150, 176, 204][q] * 0.4));
            }
          });
        });
        F.wrecks.forEach(([wx, wy]) => {
          [[-1, [104, 76, 54]], [0, [120, 88, 60]], [1, [104, 76, 54]]].forEach(([dx, c]) => { if (ok(sea, wx + dx, wy)) setF(wy * W + wx + dx, c); });
          if (ok(sea, wx, wy - 1)) setF((wy - 1) * W + wx, [60, 44, 34]);
          [[-2, 1], [2, -1], [3, 1]].forEach(([dx, dy]) => { if (ok(sea, wx + dx, wy + dy)) setF((wy + dy) * W + wx + dx, [214, 228, 232]); });
        });
      }
    }

    yield;
    // ── 해안 띠 (해안 지형별): 경계선 뒤에 덮는다. 피오르 벽은 그늘진 바위, 흰 테 없음 ──
    {
      const atollNb = (i) => nb4(atollLag, i, 1);
      for (let i = 0; i < N; i++) {
        if (!er[i]) continue;
        const L = D[i], t = ter[L];
        let c = null;
        if (sker[i]) c = mtn[i] ? [54, 42, 42] : null;   // 바위섬은 제 면 색 그대로 (K = 0 이라 u 가 그 색)
        else {
          c = COAST[t] || COAST.plains;
          if (L === mist) c = COAST.forest;
          if (L === reedmouth) c = COAST.swamp;
          if (erInlet[i] && frost[i]) c = [128, 146, 172];
          if (erInlet[i] && (forest[i] || L === mist)) c = [112, 116, 106];
          if (oasisroad[i] && t === 'plains') c = COAST.desert;
        }
        if (pc[i]) c = [62, 54, 52];
        if (rs[i]) c = [88, 68, 60];
        if (trs[i]) c = atollNb(i) ? [206, 190, 148] : [240, 226, 184];
        if (hr[i] || wre[i]) c = wre[i] && seFace(i) ? [104, 98, 92] : [150, 140, 128];
        if (coneM[i]) c = [66, 50, 46];
        if (c) setF(i, c);
      }
      for (let i = 0; i < N; i++) if (rim[i]) setF(i, rimLit[i] ? (hv[i] > 0.55 ? [244, 150, 60] : [196, 86, 40]) : [62, 44, 42]);
      // 칼데라 테에서 흘러내리는 용암 (구불구불, 2px → 1px, 분화구 쪽 밝게, 끝은 검붉게)
      if (F) F.lava.forEach((pts, k) => {
        const P = line(pts, 0.3);
        P.forEach(([x, y], q) => {
          const f = q / Math.max(1, P.length - 1), xx = x + Math.sin(q * 0.35 + k) * 0.6;
          const c = [252 * (1 - f) + 150 * f, 170 * (1 - f) + 44 * f, 60 * (1 - f) + 28 * f];
          (f < 0.45 ? [0, 1] : [0]).forEach((dx) => { const X2 = Math.round(xx) + dx, Y2 = Math.round(y); if (ok(land, X2, Y2)) setF(Y2 * W + X2, c); });
        });
      });
    }

    yield;
    // ── 세력 색과 합치기 쉬운 꼴로: 색 = 세력 색 × kf + u ──
    const kf = new Float32Array(N), u = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      if (!land[i]) continue;
      kf[i] = K[i] * 0.7;
      for (let j = 0; j < 3; j++) u[i * 3 + j] = under[i * 3 + j] * 0.3 * K[i] + A[i * 3 + j];
    }
    return { kf, u, fixed, er, coast: F ? world.map.coast : null };
  }

  // 한꺼번에 센다 (시험·도구용). 게임은 schedule 로 쉬는 틈에 나눠 센다
  function build(lab, provinces, world) {
    const g = steps(lab, provinces, world);
    let r = g.next();
    while (!r.done) r = g.next();
    return r.value;
  }

  // ── 게임용: 세계·해안선 판마다 한 번만 세어 두고(새 게임·불러오기에도 다시 세지 않는다), 다 셀 때까지는 quick 바탕 ──
  // 한꺼번에 세면 1 초가 넘게 화면이 멈춘다 (검토 12-02: 지도 탭 첫 열기 1.5 s). 그래서 세계를 설치할 때(js/world.js installWorld →
  // WorldMap.warm) 시작해서, 되면 Web Worker(이 모듈 소스로 만든 Blob)에서 센다. Worker 를 못 만들거나 실패하면 쉬는 틈
  // (requestIdleCallback, 없으면 setTimeout)에 steps 를 한 조각(수십 ms)씩 돌린다. 어느 길이든 같은 코드라 결과가 같다.
  const cache = {}, jobs = {}, quicks = {};
  const keyOf = (world) => `${world.id}|${(world.map && world.map.coast) || ''}`;
  const later = (f) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(f, { timeout: 250 }) : setTimeout(f, 0));
  const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  function get(world) { return cache[keyOf(world)] || null; }
  function schedule(lab, provinces, world, done) {
    const key = keyOf(world);
    if (cache[key]) { if (done) done(cache[key]); return; }
    let job = jobs[key];
    if (!job) {
      job = jobs[key] = { done: [] };
      const finish = (v) => { cache[key] = v; delete jobs[key]; job.done.forEach((f) => f(v)); };
      const idle = () => {
        const g = steps(lab, provinces, world);
        const tick = (dl) => {
          const t0 = clock();
          let r;
          do r = g.next(); while (!r.done && (dl && !dl.didTimeout ? dl.timeRemaining() > 6 : clock() - t0 < 12));
          if (r.done) finish(r.value); else later(tick);
        };
        later(tick);
      };
      if (!viaWorker(lab, provinces, world, (v) => (v ? finish(v) : idle()))) idle();
    }
    if (done) job.done.push(done);
  }
  // Worker 로 센다. 만들 수 없으면 false (그때는 쉬는 틈에). 만든 뒤 실패하면 then(null)
  function viaWorker(lab, provinces, world, then) {
    if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL || typeof mapReliefModule !== 'function') return false;
    let w = null, url = null;
    try {
      const src = `'use strict';\n${mapReliefModule.toString()}\nconst M = mapReliefModule();\n`
        + 'onmessage = (e) => { const r = M.build(e.data.lab, e.data.provinces, e.data.world); postMessage(r, [r.kf.buffer, r.u.buffer, r.fixed.buffer, r.er.buffer]); };';
      url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      w = new Worker(url);
    } catch (e) { if (url) URL.revokeObjectURL(url); return false; }
    let over = false;
    const end = (v) => { if (over) return; over = true; w.terminate(); URL.revokeObjectURL(url); then(v); };
    w.onmessage = (e) => end(e.data && e.data.kf ? e.data : null);
    w.onerror = (e) => { if (e && e.preventDefault) e.preventDefault(); end(null); };
    const prov = {};
    lab.keys.forEach((k) => { prov[k] = { terrain: provinces[k].terrain, region: provinces[k].region }; });
    try {
      w.postMessage({ lab: { w: lab.w, h: lab.h, keys: lab.keys.slice(), data: lab.data.slice() }, provinces: prov,
        world: { id: world.id, map: { coast: (world.map && world.map.coast) || null }, cutEdges: world.cutEdges || [] } });
    } catch (e) { over = true; w.terminate(); URL.revokeObjectURL(url); return false; }
    return true;
  }
  // 다 세기 전의 바탕: 지형 색 + 잔 얼룩, 해안 띠(지형별 색), 바다 점 무늬와 해안 가까운 물빛 (옛 지형 바탕과 같은 무게, 몇 ms)
  function quick(lab, provinces, world) {
    const key = keyOf(world);
    if (quicks[key]) return quicks[key];
    const W = lab.w, H = lab.h, N = W * H, D = lab.data, ter = [''];
    lab.keys.forEach((k) => ter.push(provinces[k].terrain));
    const kf = new Float32Array(N), u = new Float32Array(N * 3), fixed = new Uint8ClampedArray(N * 4), er = new Uint8Array(N);
    const isLand = (x, y) => x >= 0 && y >= 0 && x < W && y < H && D[y * W + x] > 0;
    const sea = [36, 48, 94], dot = [51, 68, 122], shore = [70, 120, 128];
    for (let i = 0; i < N; i++) {
      const x = i % W, y = (i - x) / W, L = D[i];
      if (L) {
        const c = TCOL[ter[L]] || TCOL.plains, v = (0.94 + frac(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) * 0.1) * 0.3;
        kf[i] = 0.7; u[i * 3] = c[0] * v; u[i * 3 + 1] = c[1] * v; u[i * 3 + 2] = c[2] * v;
        if ((x > 0 && !D[i - 1]) || (x < W - 1 && !D[i + 1]) || (i >= W && !D[i - W]) || (i + W < N && !D[i + W])) {
          const cc = COAST[ter[L]] || COAST.plains;
          er[i] = 1; fixed[i * 4] = cc[0]; fixed[i * 4 + 1] = cc[1]; fixed[i * 4 + 2] = cc[2]; fixed[i * 4 + 3] = 255;
        }
      } else {
        const c = ((x * 3 + y * 5) % 37 === 0 || (x + y * 2) % 53 === 0) ? dot : sea;
        const k = isLand(x - 1, y) || isLand(x + 1, y) || isLand(x, y - 1) || isLand(x, y + 1) || isLand(x - 2, y) || isLand(x + 2, y) || isLand(x, y - 2) || isLand(x, y + 2) ? 0.4 : 0;
        for (let j = 0; j < 3; j++) fixed[i * 4 + j] = c[j] * (1 - k) + shore[j] * k;
        fixed[i * 4 + 3] = 255;
      }
    }
    return (quicks[key] = { kf, u, fixed, er, coast: null, quick: true });
  }

  function line(pts, step) {
    const out = [];
    for (let s = 0; s + 1 < pts.length; s++) {
      const [x0, y0] = pts[s], [x1, y1] = pts[s + 1], n = Math.max(2, Math.floor(Math.hypot(x1 - x0, y1 - y0) / step));
      for (let q = 0; q < n; q++) { const t = q / (n - 1); out.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]); }
    }
    return out;
  }

  // 가우스 흐림 (가로·세로로 나눠서, 가장자리는 끝 값을 늘인다)
  function blur(src, W, H, sig) {
    if (sig >= 2) return boxBlur3(src, W, H, sig);
    const r = Math.ceil(sig * 4), n = 2 * r + 1, k = new Float32Array(n);
    let sum = 0;
    for (let d = -r; d <= r; d++) { k[d + r] = Math.exp(-(d * d) / (2 * sig * sig)); sum += k[d + r]; }
    for (let d = 0; d < n; d++) k[d] /= sum;
    const refl = (len) => { const t = new Int32Array(len + 2 * r); for (let q = -r; q < len + r; q++) { let v = q < 0 ? -q - 1 : q >= len ? 2 * len - q - 1 : q; t[q + r] = Math.min(len - 1, Math.max(0, v)); } return t; };
    const rx = refl(W), ry = refl(H), tmp = new Float32Array(W * H), out = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      const o = y * W;
      for (let x = 0; x < W; x++) { let a = 0; for (let d = 0; d < n; d++) a += src[o + rx[x + d]] * k[d]; tmp[o + x] = a; }
    }
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) { let a = 0; for (let d = 0; d < n; d++) a += tmp[ry[y + d] * W + x] * k[d]; out[y * W + x] = a; }
    }
    return out;
  }

  // 넓은 흐림은 상자 흐림 세 번으로 (가우스에 가깝고 σ 와 상관없이 빠르다). 가장자리는 끝 값을 늘인다
  function boxBlur3(src, W, H, sig) {
    const n = 3, wIdeal = Math.sqrt((12 * sig * sig / n) + 1);
    let wl = Math.floor(wIdeal); if (wl % 2 === 0) wl--;
    const m = Math.round((12 * sig * sig - n * wl * wl - 4 * n * wl - 3 * n) / (-4 * wl - 4));
    let a = Float32Array.from(src), b = new Float32Array(W * H);
    for (let p = 0; p < n; p++) {
      const r = ((p < m ? wl : wl + 2) - 1) / 2;
      boxPass(a, b, W, H, r, 1, W); boxPass(b, a, H, W, r, W, 1);
    }
    return a;
  }
  // 한 방향 상자 흐림: len 개씩 lines 줄, 줄 안 간격 step, 줄 사이 간격 stride
  function boxPass(src, dst, len, lines, r, step, stride) {
    const iarr = 1 / (r + r + 1);
    for (let l = 0; l < lines; l++) {
      const o = l * stride, last = len - 1;
      let acc = 0;
      for (let q = -r - 1; q < r; q++) acc += src[o + (q < 0 ? 0 : q > last ? last : q) * step];
      for (let q = 0; q < len; q++) {
        const a = q + r, b = q - r - 1;
        acc += src[o + (a > last ? last : a) * step] - src[o + (b < 0 ? 0 : b) * step];
        dst[o + q * step] = acc * iarr;
      }
    }
  }

  // 유클리드 거리 변환 (Felzenszwalb): m 이 1 인 픽셀마다 가장 가까운 0 픽셀까지의 거리와 그 픽셀 번호 (scipy distance_transform_edt 와 같은 뜻)
  function edt(m, W, H) {
    const N = W * H, INF = 1e20, f = new Float64Array(N), fy = new Int32Array(N);
    const n = Math.max(W, H), v = new Int32Array(n), z = new Float64Array(n + 1), g = new Float64Array(n);
    const pass = (len, get, put) => {
      let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
      for (let q = 0; q < len; q++) g[q] = get(q);
      for (let q = 1; q < len; q++) {
        let s = ((g[q] + q * q) - (g[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
        while (s <= z[k]) { k--; s = ((g[q] + q * q) - (g[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
        k++; v[k] = q; z[k] = s; z[k + 1] = INF;
      }
      k = 0;
      for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; put(q, (q - v[k]) ** 2 + g[v[k]], v[k]); }
    };
    for (let x = 0; x < W; x++) pass(H, (y) => (m[y * W + x] ? INF : 0), (y, d, src) => { f[y * W + x] = d; fy[y * W + x] = src; });
    const d = new Float32Array(N), near = new Int32Array(N);
    for (let y = 0; y < H; y++) {
      const row = new Float64Array(W);
      for (let x = 0; x < W; x++) row[x] = f[y * W + x];
      pass(W, (x) => row[x], (x, dd, sx) => { d[y * W + x] = dd >= INF / 2 ? 1e9 : Math.sqrt(dd); near[y * W + x] = fy[y * W + sx] * W + sx; });
    }
    return { d, near };
  }

  return { build, steps, get, schedule, quick, FEATURES, edt, blur };
}
const MapRelief = mapReliefModule();

if (typeof module !== 'undefined') module.exports = MapRelief;
