#!/usr/bin/env node
'use strict';
// M1 전투 사기 — 손잡이 훑기 (docs/plans/2026-12-09_morale.md 9단계). 새 규칙(MOR_ON=1) 전투 판정 게임을 한 번 돌리면서, 보고서마다 같은 편성(spec)을
// 손잡이 묶음(variant)마다 다시 돌리고, mr·mor 를 뗀 같은 편성을 옛 규칙으로도 한 번 돌린다. 게임 흐름은 기본 손잡이 그대로 (훑기 값은 보고서 뒤에 잠깐 바꿨다 되돌린다).
// 같은 편성 짝 비교라 표준오차가 작다 — 고른 값은 m1-morale.cjs 로 게임 전체(MAIN·PROBE)를 다시 돌려 확인한다.
//
//   node tools/sim/measure/m1-sweep.cjs <outDir> --variants '[{"name":"a","knobs":{"FALL":80}}]' [--seeds 1-24] [--days 300] [--jobs 4] [--base '{"FALL":70}'] [--probe]
//     --probe  m1-morale.cjs --probe 와 같은 판: 봇이 받지 않을 의뢰도 예상 단계 0~2(무모·열세·백중)를 한 번씩 (보고서 대신, 기본 시드 1-12)
//     --base   게임 흐름에 쓰는 손잡이 (SIM_MOR_KNOBS — 없으면 기본값 + on)
//   요약: python3 tools/sim/measure/m1-sweep-summary.py <outDir>
//   시작 사기(G0) 손잡이는 편성을 굳힐 때 들어가므로 여기서는 훑지 않는다 (편성의 spec.mor 그대로).
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');

const argv = process.argv.slice(2);
const opt = (name, def) => { const i = argv.indexOf(name); return i < 0 ? def : argv[i + 1]; };
if (argv[1] === 'worker') worker(argv[0], +argv[2], +argv[3]);
else launch();

function launch() {
  const out = path.resolve(argv[0] || 'm1-sweep');
  const days = +opt('--days', 300), jobs = +opt('--jobs', 4);
  const probe = argv.includes('--probe');
  const [a, b] = String(opt('--seeds', probe ? '1-12' : '1-24')).split('-').map(Number);
  const variants = JSON.parse(opt('--variants', '[{"name":"base","knobs":{}}]'));
  const base = JSON.parse(opt('--base', '{}'));
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'meta.json'), JSON.stringify({ days, seeds: [a, b], probe, variants, base, at: new Date().toISOString() }) + '\n');
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (k.startsWith('SIM_')) delete env[k];
  env.SIM_MOR_KNOBS = JSON.stringify({ ...base, on: 1 });
  env.M1_VARIANTS = JSON.stringify(variants);
  env.M1_PROBE = probe ? '1' : '';
  const seeds = []; for (let s = a; s <= (b || a); s++) seeds.push(s);
  let i = 0;
  const lane = async () => {
    while (i < seeds.length) {
      const s = seeds[i++];
      if (fs.existsSync(path.join(out, `s${s}.done`))) continue;
      await new Promise((res, rej) => {
        const q = cp.spawn(process.execPath, [__filename, out, 'worker', String(s), String(days)], { env, stdio: 'inherit' });
        q.on('exit', (c) => (c === 0 ? res() : rej(new Error(`seed ${s} failed ${c}`))));
      });
    }
  };
  Promise.all(Array.from({ length: jobs }, lane)).catch((e) => { console.error(String(e)); process.exitCode = 1; });
}

function worker(out, seed, days) {
  const bot = require('../bot.js');
  const variants = JSON.parse(process.env.M1_VARIANTS);
  const r1 = (x) => Math.round(x * 10) / 10;
  const counted = (u) => !u.summon && (u.side === 1 || ((u.g.kind === 'own' || u.g.kind === 'ext') && !u.g.betray && !u.recruit));
  let MAGIC = new Set();
  const t0 = Date.now();
  // 한 판: 끝 등급·끝 코드·길이·무너진 순간(첫 대장 쓰러짐, 생존자 체력%, 발라드 중)·남은 체력%
  function trace(B, S, spec) {
    const st = B.begin(spec);
    let firstCap0 = null, coll = null;
    // 우리 용병단(직속·외부) 생존자의 체력%와 머릿수 (물러나기 직전 값 — m1-morale.cjs 와 같은 꼴)
    const snapOwn = () => {
      let hp = 0, mx = 0, n = 0;
      for (const u of st.units) if (u.side === 0 && counted(u) && u.alive && !u.fled) { hp += Math.max(0, u.hp); mx += u.maxHp; n++; }
      return { hp: mx ? Math.round(100 * hp / mx) : 0, n };
    };
    let pre = snapOwn();
    while (!st.over) {
      const preEnd = st.end;
      B.step(st);
      // 발라드가 받치는 중인가: 그 틱의 시각으로 (js/battle.js step 은 시각을 먼저 올린 뒤 무너짐을 검사한다 — m1-morale.cjs 와 같음)
      const ballad = st.groups.some((g) => g.side === 0 && g.noRoutUntil > st.t) || !!(st.mor && st.mor.floors[0].some((f) => f.until > st.t && f.v >= 5));
      if (firstCap0 == null) for (const g of st.groups) if (g.side === 0 && (g.kind === 'own' || g.kind === 'ext') && g.captain && !g.captain.alive) { firstCap0 = st.t; break; }
      if (!coll && st.end && st.end !== 'time' && !preEnd) coll = { t: r1(st.t), cap0: firstCap0 == null ? null : r1(firstCap0), hp: pre.hp, n: pre.n, ballad: ballad ? 1 : 0 };
      if (!st.over) pre = snapOwn();
    }
    const rec = B.record(st);
    const keep = [0, 1].map((side) => {
      let hp = 0, mx = 0;
      for (const u of st.units) if (u.side === side && !u.summon) { mx += u.maxHp; if (u.alive) hp += Math.max(0, u.hp); }
      return r1(100 * hp / (mx || 1));
    });
    const v = S.judge(spec, rec);
    const won = v.outcome === 'great' || v.outcome === 'success';
    const orderly = rec.end === 'retreat' || (spec.mr && rec.end === 'time');
    const ru = v.outcome === 'great' ? 1.5 : won ? 1 : (v.outcome === 'fail' || orderly ? S.KN.LOSS_PAY : 0) + S.KN.LOSS_PAY_SHARE * S.foeShare(spec, rec);
    // 설명되는 무너짐: 우리 사기가 0 에 닿은 기록이 있거나, 우리 무리가 모두 외톨이·신병·전멸로 떠났다
    let zero = 0;
    if (st.mor) for (const x of st.mor.log) if (x.s === 0 && x.p <= 0) { zero = 1; break; }
    return { o: v.outcome, w: rec.winner, end: rec.end, how: rec.how || null, t: rec.t, sd: v.standing, keep, coll, ru: +ru.toFixed(4), zero,
      mor: rec.mor ? rec.mor.map(Math.round) : null, lone: st.mor ? st.events.filter((e) => e.side === 0 && /마지막 한 명이 물러난다|신병들이 물러난다/.test(e.text || '')).length : 0 };
  }
  const lines = [];
  function onReport(r, G, ctx) {
    if (!r.battle || !r.battle.spec || !r.battle.spec.mr) return;
    one(r.battle.spec, r.quest || {}, r.battle.band, r.battle.R, G, ctx);
  }
  // --probe: 봇이 평가한 의뢰 가운데 예상 단계 0~2 를 한 번씩 (m1-morale.cjs 의 probe 와 같은 고름)
  const probed = new Set();
  function onBattleOffer(c, units, spec, est, G, ctx) {
    if (probed.has(c.id) || est.band > 2 || !spec || spec.kings || !spec.mr) return;
    probed.add(c.id);
    one(spec, c, est.band, est.R, G, ctx);
  }
  function one(spec, q, band, R, G, ctx) {
    const S = ctx.Stats, B = ctx.Battle, M = S.MOR;
    if (!MAGIC.size) MAGIC = new Set(require('node:vm').runInContext('MAGIC_ENEMIES.slice()', ctx));
    const foes = spec.groups.filter((g) => g.side === 1).flatMap((g) => g.units);
    const row = { seed, day: G.state.day, id: q.id, star: q.level, band, R, reward: q.reward, kings: spec.kings ? 1 : 0, rule: spec.rule || 'field',
      boss: foes.some((u) => u.boss) ? 1 : 0, undead: foes.some((u) => MAGIC.has(u.mon)) ? 1 : 0, flAll: foes.length && foes.every((u) => u.fl || u.boss) ? 1 : 0,
      hero: spec.mor && spec.mor.why && spec.mor.why.hero ? 1 : 0,
      heads0: spec.groups.filter((g) => g.kind === 'own' || g.kind === 'ext').reduce((a, g) => a + g.units.filter((u) => !u.recruit).length, 0), v: {} };
    const old = { ...spec }; delete old.mr; delete old.mor;
    row.old = trace(B, S, old);
    const keep = JSON.parse(JSON.stringify(M));
    for (const vr of variants) {
      Object.keys(M).forEach((k) => { M[k] = JSON.parse(JSON.stringify(keep[k])); });
      Object.assign(M, vr.knobs);
      try { row.v[vr.name] = trace(B, S, spec); } finally { Object.keys(M).forEach((k) => { M[k] = JSON.parse(JSON.stringify(keep[k])); }); }
    }
    lines.push(JSON.stringify(row));
  }
  bot.run(seed, days, 'all', process.env.M1_PROBE ? { resolve: 'battle', onBattleOffer } : { resolve: 'battle', onReport });
  fs.writeFileSync(path.join(out, `s${seed}.jsonl`), lines.length ? lines.join('\n') + '\n' : '');
  fs.writeFileSync(path.join(out, `s${seed}.done`), '1\n');
  console.error(`seed ${seed}: ${lines.length} battles × ${variants.length}, ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
