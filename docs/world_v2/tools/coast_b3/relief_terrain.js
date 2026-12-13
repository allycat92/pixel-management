#!/usr/bin/env node
// 해안선 B3 지형 참고 그림 (GPT G60): 게임 코드 바탕 js/map_relief.js 를 세력 색 대신 지형 색으로, 경계선 없이 그린다.
//   node docs/world_v2/tools/coast_b3/relief_terrain.js OUT.rgb   → 640×360 RGB 날것 (guides 는 python 으로 PNG ×2 로 바꾼다)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..', '..', '..', '..');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(['js/worlds/v2.js', 'js/worlds/v2_map.js'].map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n') + '\nthis.V2 = WORLD_V2; this.M = WORLD_V2_MAP;', ctx);
const MapRelief = require(path.join(ROOT, 'js', 'map_relief.js'));
const { V2, M } = ctx, W = M.w, H = M.h, data = new Uint8Array(W * H);
M.rows.forEach((r, y) => { let x = y * W; for (let i = 0; i < r.length; i += 2) { data.fill(r[i], x, x + r[i + 1]); x += r[i + 1]; } });
const R = MapRelief.build({ w: W, h: H, keys: M.keys, data }, V2.provinces, V2);
const TCOL = { plains: [111, 168, 74], forest: [63, 122, 58], swamp: [79, 107, 74], desert: [201, 164, 90], frost: [184, 212, 232],
  mountain: [122, 58, 58], holy: [168, 184, 122], coast: [122, 168, 106] };
const out = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H; i++) {
  const L = data[i];
  let c = L ? TCOL[V2.provinces[M.keys[L - 1]].terrain].map((v, j) => v * R.kf[i] + R.u[i * 3 + j]) : [0, 0, 0];
  if (R.fixed[i * 4 + 3]) c = [R.fixed[i * 4], R.fixed[i * 4 + 1], R.fixed[i * 4 + 2]];
  for (let j = 0; j < 3; j++) out[i * 3 + j] = Math.max(0, Math.min(255, Math.round(c[j])));
}
fs.writeFileSync(process.argv[2], out);
