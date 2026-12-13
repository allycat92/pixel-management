#!/usr/bin/env node
'use strict';
// M1 전투 사기 — 굴림 판 확인 (docs/plans/2026-12-09_morale.md 10단계, 주인 결정 4, GPT D38).
// 굴림 판(기본 resolve roll)은 판정 공식이 그대로여야 한다: 같은 시드의 옛 규칙(MOR_ON=0)과 새 규칙(MOR_ON=1) 게임이 보고서마다 같은 등급·금화·명성을 내는가.
// 새 규칙 판은 보고서에 report.mr 이 붙고, 다시보기(js/battle.js findBattle)가 판정과 맞는 사기 규칙 재생을 찾는다 — 찾지 못하면 예전 보기(rollMor null).
// 그 「맞는 재생을 못 찾은」 판 수를 등급마다 센다. 재생은 보고서의 사본으로 돌려 게임 상태를 건드리지 않는다.
//
//   node tools/sim/measure/m1-roll.cjs [--seeds 1-8] [--days 300] [--jobs 4]
//   출력: 시드마다 한 줄 + 합계 (같은 판정 n/n, 금화·명성 다름 0, 등급별 맞는 재생 / 대신 예전 보기)
const path = require('node:path');
const cp = require('node:child_process');

const argv = process.argv.slice(2);
const opt = (name, def) => { const i = argv.indexOf(name); return i < 0 ? def : argv[i + 1]; };

if (argv[0] === 'worker') worker(+argv[1], +argv[2], argv[3] === 'on');
else launch();

function worker(seed, days, on) {
  const { run, makeScript } = require('../bot.js');
  // plan() 이 쓰는 UI.h.soldierLook 만 흉내 (tools/sim/battle.js 와 같음)
  const PRELUDE = `var UI = { h: { soldierLook(f, i) { const sd = FACTIONS[f].soldier || FACTIONS.crown.soldier;
  return { cls: sd.classes[i % sd.classes.length], skin: sd.skins[i % sd.skins.length], hair: sd.hairs[(i * 7) % sd.hairs.length], longHair: i % 3 === 1, tint: { outfit: FACTIONS[f].color, accent: FACTIONS[f].accent } }; } } };
var Sprites = {}; var Art = undefined;`;
  const script = makeScript(['battle.js'], PRELUDE);
  const rows = [];
  const res = run(seed, days, 'all', {
    script,
    onReport(r, G, ctx) {
      const o = { d: G.state.day, id: r.quest && r.quest.id, o: r.outcome, g: r.gold, rep: r.rep, mr: r.mr ? 1 : 0 };
      if (on && r.mr && !r.battle) {
        const copy = JSON.parse(JSON.stringify(r));
        delete copy.replayMor;
        const m = ctx.Battle.rollMor(copy);
        o.ok = m ? 1 : 0;
        if (m) o.end = m.end;
      }
      rows.push(o);
    },
  });
  process.stdout.write(JSON.stringify({ seed, rows, day: res.day, over: res.over, gold: res.gold }) + '\n');
}

function launch() {
  const days = +opt('--days', 300), jobs = +opt('--jobs', 4);
  const [a, b] = String(opt('--seeds', '1-8')).split('-').map(Number);
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (k.startsWith('SIM_')) delete env[k];
  const tasks = [];
  for (let s = a; s <= (b || a); s++) for (const on of [false, true]) tasks.push({ s, on });
  const out = {};
  let i = 0;
  const lane = async () => {
    while (i < tasks.length) {
      const t = tasks[i++];
      const e = { ...env, SIM_MOR_KNOBS: JSON.stringify({ on: t.on ? 1 : 0 }) };
      const txt = await new Promise((res, rej) => {
        let buf = '';
        const q = cp.spawn(process.execPath, [__filename, 'worker', String(t.s), String(days), t.on ? 'on' : 'off'], { env: e, stdio: ['ignore', 'pipe', 'inherit'] });
        q.stdout.on('data', (d) => { buf += d; });
        q.on('exit', (c) => (c === 0 ? res(buf) : rej(new Error(`seed ${t.s} ${t.on} failed ${c}`))));
      });
      out[`${t.s}:${t.on ? 1 : 0}`] = JSON.parse(txt);
    }
  };
  Promise.all(Array.from({ length: jobs }, lane)).then(() => {
    const tot = { reports: 0, same: 0, goldDiff: 0, repDiff: 0, mr: 0, byOutcome: {} };
    for (let s = a; s <= (b || a); s++) {
      const A = out[`${s}:0`], B = out[`${s}:1`];
      const n = Math.max(A.rows.length, B.rows.length);
      let same = 0, gd = 0, rd = 0;
      for (let k = 0; k < n; k++) {
        const x = A.rows[k], y = B.rows[k];
        if (x && y && x.id === y.id && x.d === y.d && x.o === y.o) same++;
        if (!x || !y || x.g !== y.g) gd++;
        if (!x || !y || x.rep !== y.rep) rd++;
        if (y && y.ok != null) {
          tot.mr++;
          const bo = tot.byOutcome[y.o] = tot.byOutcome[y.o] || { n: 0, ok: 0, old: 0, ends: {} };
          bo.n++;
          if (y.ok) { bo.ok++; bo.ends[y.end] = (bo.ends[y.end] || 0) + 1; } else bo.old++;
        }
      }
      tot.reports += n; tot.same += same; tot.goldDiff += gd; tot.repDiff += rd;
      console.log(`seed ${s}: reports ${A.rows.length}/${B.rows.length} same judgement ${same}/${n}, gold diff ${gd}, rep diff ${rd}, end day ${A.day}/${B.day}, over ${A.over}/${B.over}`);
    }
    console.log(`total: reports ${tot.reports}, same judgement ${tot.same}/${tot.reports}, gold diff ${tot.goldDiff}, rep diff ${tot.repDiff}`);
    console.log(`roll replays (MOR_ON=1, report.mr): ${tot.mr}`);
    for (const [k, v] of Object.entries(tot.byOutcome)) console.log(`  ${k.padEnd(8)} n ${v.n}  matching morale replay ${v.ok}  old view (no match) ${v.old}  ends ${JSON.stringify(v.ends)}`);
  }).catch((e) => { console.error(String(e)); process.exitCode = 1; });
}
