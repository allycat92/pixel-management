#!/usr/bin/env node
// 세계 1 동등성 검사 (docs/world_v2/migration.md §2·§7 M0):
//   installWorld(1) 이 옛 js/world.js·js/contract.js 가 load 때 계산하던 ADJACENCY·PROV_DIST·HOPS 를 순서까지 그대로 만드는지 본다.
//   '옛 값'은 여기서 옛 규칙(provinceAt 래스터 → 2px 격자 인접 → BFS, HOPS 는 'royal' 에서)을 js/worlds/v1.js 의 지방 자료로 다시 계산한다.
//   지도 그림(js/map.js)이 쓰는 provinceAt 도 320×180 전체에서 옛 규칙과 같은지 본다.
//   node tools/world/check_equal.js   → 모두 같으면 "all checks passed", 아니면 종료 코드 1
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..', '..');
const src = ['worlds/v1.js', 'world.js'].map((f) => fs.readFileSync(path.join(ROOT, 'js', f), 'utf8')).join('\n')
  + '\nthis.W = { WORLD_V1, installWorld, provinceAt, get WORLD() { return WORLD; }, get MAP_W() { return MAP_W; }, get MAP_H() { return MAP_H; },'
  + ' PROVINCES, PROVINCE_KEYS, ADJACENCY, PROV_DIST, HOPS, FACTION_KEYS, CALAMITY_KEYS, CAPITALS, INITIAL_RELATIONS, INITIAL_WARS };';
const ctx = {};
vm.createContext(ctx);
vm.runInContext(src, ctx, { filename: 'world-bundle.js' });
const W = ctx.W;
const V1 = W.WORLD_V1;

// ── 옛 규칙 (2026-11-30 HEAD 의 js/world.js·js/contract.js 를 그대로 옮김) ──
function legacy(provinces) {
  const PROVINCE_KEYS = Object.keys(provinces);
  const MAP_W = 320, MAP_H = 180;
  function mapNoise(x, y) {
    return Math.sin(x * 0.21 + y * 0.07) * 4 + Math.sin(y * 0.18 - x * 0.05) * 4 + Math.sin((x + y) * 0.5) * 1.5;
  }
  function provinceAt(x, y) {
    let best = null, bd = 1e9;
    for (const k of PROVINCE_KEYS) {
      const [px, py] = provinces[k].pos;
      const d = Math.hypot((x - px) * 0.85, y - py);
      if (d < bd) { bd = d; best = k; }
    }
    return bd < 34 + mapNoise(x, y) ? best : null;
  }
  const ADJACENCY = (() => {
    const adj = {};
    PROVINCE_KEYS.forEach((k) => { adj[k] = new Set(); });
    const step = 2;
    const grid = [];
    for (let y = 0; y < MAP_H; y += step) {
      const row = [];
      for (let x = 0; x < MAP_W; x += step) row.push(provinceAt(x, y));
      grid.push(row);
    }
    for (let y = 0; y < grid.length; y++) {
      for (let x = 0; x < grid[y].length; x++) {
        const a = grid[y][x];
        if (!a) continue;
        [[1, 0], [0, 1]].forEach(([dx, dy]) => {
          const b = grid[y + dy] && grid[y + dy][x + dx];
          if (b && b !== a) { adj[a].add(b); adj[b].add(a); }
        });
      }
    }
    const out = {};
    PROVINCE_KEYS.forEach((k) => { out[k] = [...adj[k]]; });
    return out;
  })();
  const PROV_DIST = (() => {
    const d = {};
    PROVINCE_KEYS.forEach((a) => {
      d[a] = { [a]: 0 };
      const q = [a];
      while (q.length) {
        const p = q.shift();
        ADJACENCY[p].forEach((n) => { if (d[a][n] == null) { d[a][n] = d[a][p] + 1; q.push(n); } });
      }
    });
    return d;
  })();
  const HOPS = (() => {
    const d = { royal: 0 };
    const q = ['royal'];
    while (q.length) {
      const p = q.shift();
      ADJACENCY[p].forEach((n) => { if (d[n] == null) { d[n] = d[p] + 1; q.push(n); } });
    }
    return d;
  })();
  return { PROVINCE_KEYS, MAP_W, MAP_H, provinceAt, ADJACENCY, PROV_DIST, HOPS };
}

let fails = 0;
const check = (ok, label) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`); if (!ok) fails++; };
// JSON.stringify 는 키·배열 순서까지 비교한다 (봇의 난수 소비 순서가 거기에 달려 있다)
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const L = legacy(V1.provinces);
function compareAll(tag) {
  check(W.WORLD && W.WORLD.id === 1, `${tag}: WORLD.id === 1`);
  check(W.MAP_W === L.MAP_W && W.MAP_H === L.MAP_H, `${tag}: map ${W.MAP_W}x${W.MAP_H}`);
  check(same(W.PROVINCE_KEYS, L.PROVINCE_KEYS), `${tag}: PROVINCE_KEYS (${W.PROVINCE_KEYS.length})`);
  check(same(W.ADJACENCY, L.ADJACENCY), `${tag}: ADJACENCY (frozen literal == raster rule)`);
  check(same(W.PROV_DIST, L.PROV_DIST), `${tag}: PROV_DIST`);
  check(same(W.HOPS, L.HOPS), `${tag}: HOPS (from WORLD.home '${W.WORLD.home}')`);
  check(same(W.FACTION_KEYS, V1.factionKeys) && same(W.CALAMITY_KEYS, V1.calamityKeys) && same(W.CAPITALS, V1.capitals)
    && same(W.INITIAL_RELATIONS, V1.initialRelations) && same(W.INITIAL_WARS, V1.initialWars), `${tag}: faction tables`);
  let diff = 0;
  for (let y = 0; y < L.MAP_H; y++) for (let x = 0; x < L.MAP_W; x++) if (W.provinceAt(x, y) !== L.provinceAt(x, y)) diff++;
  check(diff === 0, `${tag}: provinceAt raster ${L.MAP_W}x${L.MAP_H} (${diff} px differ)`);
}

compareAll('load');
const refs = [W.PROVINCES, W.PROVINCE_KEYS, W.ADJACENCY, W.PROV_DIST, W.HOPS, W.FACTION_KEYS, W.CAPITALS];
W.installWorld(1);
compareAll('reinstall');
check(refs.every((r, i) => r === [W.PROVINCES, W.PROVINCE_KEYS, W.ADJACENCY, W.PROV_DIST, W.HOPS, W.FACTION_KEYS, W.CAPITALS][i]),
  'reinstall: identifiers filled in place (same objects)');
// 대칭 인접 (래스터 규칙이 보장하던 성질)
check(W.PROVINCE_KEYS.every((a) => W.ADJACENCY[a].every((b) => W.ADJACENCY[b].includes(a))), 'ADJACENCY symmetric');

console.log(fails ? `\n${fails} check(s) failed` : '\nall checks passed');
process.exit(fails ? 1 : 0);
