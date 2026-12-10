#!/usr/bin/env node
'use strict';
// M1 전투 사기 측정 (docs/plans/2026-12-09_morale.md 1단계). 전투 판정(resolve battle) 게임을 돌려 전투마다 한 줄(JSONL)을 적는다.
// 옛 규칙(MOR_ON=0)과 새 규칙(MOR_ON=1) 모두 같은 도구로 잰다 — 요약은 m1-summary.py.
//
//   node tools/sim/measure/m1-morale.cjs <outDir> [--on] [--probe] [--jobs N] [--seeds 1-24] [--days 300] [--knobs '{"FALL":70}']
//     --on     새 규칙 (SIM_MOR_KNOBS={"on":1,...knobs}), 없으면 옛 규칙 (on:0 — 게임 기본과 같음)
//     --probe  봇이 받지 않을 의뢰도 잰다: 전투 모드에서 평가한 의뢰 중 예상 단계 0~2(무모·열세·백중)를 한 번씩 돌린다 (보고서 대신)
//     --pair   같은 편성 짝 비교 (D38): 사기 규칙 전투(spec.mr)마다 mr·mor 를 뗀 같은 spec 을 옛 규칙으로 한 번 더 돌려 row.old 에 적는다
//              (승→패·패→승 뒤집힘, 보수 단위 ru/ruOld — c.reward × 등급 배율, 보수 공식(js/contract.js)과 같은 꼴, 기분 배율·외부 몫은 양쪽 같아 뺀다)
//   기본: MAIN = 24시드 × 300일, PROBE = 12시드 × 300일. 결과: <outDir>/s<seed>.jsonl (전투마다) + s<seed>.end.json (게임 끝 요약)
//   이미 있는 시드 파일은 건너뛴다 (이어 돌리기).
//
// 한 줄의 필드: seed day id title type cat star size special final boss story campaign kings · band(예상 단계 0~4, Stats.BANDS 0.81/0.93/1.06/1.38) R
//   outcome(great/success/fail/disaster) verdict winner end(win/retreat/rout/wipe/time) t mr hashOk · fl(적에 겁 없는 유닛) flAll(적이 모두 겁 없음)
//   undead(적에 언데드·슬라임) bossFoe(적에 보스) · gold rep keep[편별 남은 체력%] heads0 recruits · capDown[무리 대장 쓰러진 시각]
//   routs[무리가 물러난 시각·까닭·질서] coll(우리 편이 무너진 순간: t, 첫 대장 쓰러짐, 생존자 체력%, 발라드 중) · mor(끝 사기) s0(시작 사기) why(시작 내역)
//   mlog(rec.mlog) log(사기 변화 전체 [t, 편, 변화, 원인, 그 뒤 값]) how(적이 물러난 방식) wdN(단원 끝 표시 개수)
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');

const argv = process.argv.slice(2);
if (argv[1] === 'worker') worker(argv[0], +argv[2], +argv[3], argv[4] === 'probe');
else launch();

function opt(name, def) { const i = argv.indexOf(name); return i < 0 ? def : argv[i + 1]; }
function launch() {
  const out = path.resolve(argv[0] || 'm1-out');
  const on = argv.includes('--on'), probe = argv.includes('--probe'), pair = argv.includes('--pair');
  const jobs = +opt('--jobs', 6), days = +opt('--days', 300);
  const [a, b] = String(opt('--seeds', probe ? '1-12' : '1-24')).split('-').map(Number);
  const knobs = opt('--knobs', null);
  fs.mkdirSync(out, { recursive: true });
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (k.startsWith('SIM_')) delete env[k];
  if (pair) env.M1_PAIR = '1';
  // 켬/끔을 늘 적는다 (게임 기본을 바꿔도 같은 뜻 — --on 이 없으면 옛 규칙 on:0)
  env.SIM_MOR_KNOBS = JSON.stringify({ ...(knobs ? JSON.parse(knobs) : {}), on: on ? 1 : 0 });
  fs.writeFileSync(path.join(out, 'meta.json'), JSON.stringify({ on, probe, pair, days, seeds: [a, b], knobs: env.SIM_MOR_KNOBS || null, at: new Date().toISOString() }) + '\n');
  const seeds = []; for (let s = a; s <= (b || a); s++) seeds.push(s);
  let i = 0;
  const lane = async () => {
    while (i < seeds.length) {
      const s = seeds[i++];
      if (fs.existsSync(path.join(out, `s${s}.end.json`))) continue;
      await new Promise((res, rej) => {
        const q = cp.spawn(process.execPath, [__filename, out, 'worker', String(s), String(days), probe ? 'probe' : 'main'], { env, stdio: 'inherit' });
        q.on('exit', (c, sig) => (c === 0 ? res() : rej(new Error(`seed ${s} failed ${sig || c}`))));
        q.on('error', rej);
      });
    }
  };
  Promise.all(Array.from({ length: jobs }, lane)).catch((e) => { console.error(String(e)); process.exitCode = 1; });
}

function worker(out, seed, days, probe) {
  const bot = require('../bot.js');
  const lines = [];
  const t0 = Date.now();
  const r1 = (x) => Math.round(x * 10) / 10;
  const counted = (u) => !u.summon && (u.side === 1 || ((u.g.kind === 'own' || u.g.kind === 'ext') && !u.g.betray && !u.recruit));

  function trace(B, spec) {
    const st = B.begin(spec);
    const capDown = {}, routs = [], seen = new Set();
    let firstCap0 = null, coll = null;
    const snapOwn = () => {
      // 우리 용병단(직속·외부) 생존자의 체력% (물러나기 직전 값)
      const al = st.units.filter((u) => u.side === 0 && counted(u) && u.alive && !u.fled);
      const hp = al.reduce((a, u) => a + Math.max(0, u.hp), 0), mx = al.reduce((a, u) => a + u.maxHp, 0);
      return { n: al.length, hp: mx ? Math.round(100 * hp / mx) : 0 };
    };
    let pre = snapOwn();
    while (!st.over) {
      const preEnd = st.end;
      B.step(st);
      // 발라드가 받치는 중인가: 틱 시각이 먼저 오른 뒤 무너짐 검사가 돈다 (js/battle.js step) — 그 틱의 시각으로 본다 (앞 틱으로 보면 끝나는 틱이 「중」으로 잡힌다)
      const ballad = st.groups.some((g) => g.side === 0 && g.noRoutUntil > st.t) || !!(st.mor && st.mor.floors[0].some((f) => f.until > st.t && f.v >= 5));
      st.groups.forEach((g) => {
        if (g.captain && !g.captain.alive && capDown[g.id] == null) {
          capDown[g.id] = st.t;
          if (g.side === 0 && (g.kind === 'own' || g.kind === 'ext') && firstCap0 == null) firstCap0 = st.t;
        }
        if (g.routed && !seen.has(g.id)) {
          seen.add(g.id);
          const alive = g.units.filter((u) => u.alive && !u.fled);
          const ev = st.events.filter((e) => e.t === st.t);
          // 무리 자기 규칙(겁 없는 무리·외톨이·신병)을 먼저 본다 — 마지막 무리가 떠나 편이 끝난 틱에도 그 까닭이 맞다
          const why = alive.length === 0 ? 'empty'
            : ev.some((e) => e.text === `${g.name} 무너짐!`) ? 'fearless'
              : ev.some((e) => e.text === `${g.name} 마지막 한 명이 물러난다`) ? 'lone'
                : ev.some((e) => e.text === `${g.name} 수습들이 물러난다`) ? 'recruits'
                  : g.side === 0 && st.end && !preEnd ? (st.mor ? `side-${st.end}` : 'retreat')
                    : ev.some((e) => e.text === `${g.name} 패주!`) ? (alive.length / g.units.length < 0.3 ? 'heads30' : 'captain55')
                      : st.mor && st.mor.gone[g.side] ? 'side' : 'other';
          routs.push({ t: r1(st.t), side: g.side, kind: g.kind, n: g.units.length, alive: alive.length, cap: !!(g.captain && g.captain.alive), why, order: !!g.morder });
        }
      });
      // 우리 편이 무너진 순간 (옛 규칙: 편 후퇴, 새 규칙: 사기 바닥 → 후퇴/패주)
      if (!coll && st.end && st.end !== 'time' && !preEnd) {
        coll = { t: r1(st.t), end: st.end, cap0: firstCap0 == null ? null : r1(firstCap0), hp: pre.hp, n: pre.n, ballad };
      }
      if (!st.over) pre = snapOwn();
    }
    const rec = B.record(st);
    const keep = [0, 1].map((side) => {
      let hp = 0, mx = 0;
      for (const u of st.units) if (u.side === side && !u.summon) { mx += u.maxHp; if (u.alive) hp += Math.max(0, u.hp); }
      return r1(100 * hp / (mx || 1));
    });
    const log = st.mor ? st.mor.log.map((x) => [x.t, x.s, x.d, x.c, x.p]) : null;
    return { B, rec, st, keep, routs, coll, log,
      capDown: Object.keys(capDown).map((id) => [st.groups[id].side, st.groups[id].kind, r1(capDown[id])]) };
  }

  const PAIR = process.env.M1_PAIR === '1';
  // 보수 단위 (js/contract.js 와 같은 꼴): 이기면 1 (대승 1.5), 지면 (실패 또는 질서 있는 물러남이면 LOSS_PAY) + LOSS_PAY_SHARE × 꺾은 적 전력 비율.
  // 질서 있는 물러남: end 'retreat', 사기 규칙 전투면 시간 끝도 (주인 결정 2)
  const units = (S, KB, spec, rec, outcome) => {
    if (outcome === 'great') return 1.5;
    if (outcome === 'success') return 1;
    const orderly = rec.end === 'retreat' || (spec.mr && rec.end === 'time');
    return (outcome === 'fail' || orderly ? KB.LOSS_PAY : 0) + KB.LOSS_PAY_SHARE * S.foeShare(spec, rec);
  };
  // 화면·보고서가 rec.end 와 맞는가 (끝 띠 js/battle.js endText, 기호 보기 편 표시 js/battle_symbols.js, 보고서 까닭 줄 js/ui.js morReason 의 갈래를 그대로 옮김)
  function agree(st, rec, outcome) {
    if (!st.mor) return null;
    const won = outcome === 'great' || outcome === 'success';
    const bad = [];
    const end = st.end || (st.units.some((u) => u.side !== st.winner && u.alive && !u.summon) ? 'rout' : 'wipe');
    if (end !== rec.end) bad.push('end');
    if (won !== (rec.winner === 0)) bad.push('judge');
    if (!won) {
      const band = { retreat: '후퇴…', rout: '패주…', wipe: '전멸…', time: '시간 끝…' }[end];
      const tag = st.end === 'retreat' ? '후퇴' : st.end === 'rout' ? '패주' : st.over && st.end === 'time' && st.winner === 1 ? '시간 끝' : '';
      const reason = { retreat: '물러났', rout: '패주|달아났', wipe: '쓰러졌', time: '시간' }[rec.end];
      const bandOk = band && band.startsWith({ retreat: '후퇴', rout: '패주', wipe: '전멸', time: '시간 끝' }[rec.end]);
      const tagOk = rec.end === 'wipe' ? tag === '' : tag === { retreat: '후퇴', rout: '패주', time: '시간 끝' }[rec.end];
      if (!bandOk) bad.push('band');
      if (!tagOk) bad.push('tag');
      if (!reason) bad.push('reason');
      // 겁쟁이·외톨이로 떠난 단원 표시: 떠난 줄(row[0] 2)이 wd 표시를 가진다
      rec.units.forEach((row, i) => { if (row[0] === 2 && !rec.wd[i]) bad.push('wd'); });
      // 떠난 방식 (wd 값): 시간 끝은 질서 있는 후퇴 (주인 결정 2) — 끝 틱에 물러난 무리(g.mtime)의 서 있는 줄은 'o'(겁쟁이 'c'), 무리 이름표·현황판은 「후퇴」.
      //  그 앞에 외톨이 규칙 등으로 먼저 떠난 무리는 제 방식 그대로라 보지 않는다. 후퇴 끝이면 'o' 가 적어도 하나
      if (rec.end === 'time') {
        let i = 0;
        st.groups.forEach((g) => g.units.forEach((u) => {
          if (g.mtime && g.side === 0 && u.alive && u.g === g && rec.wd[i] !== 'o' && rec.wd[i] !== 'c') bad.push('wdTime');
          i++;
        }));
        const plate = (g) => (g.mfl && !g.mtime ? '무너짐' : g.morder ? '후퇴' : '패주');   // js/battle_symbols.js 이름표·js/battle.js 현황판 갈래 그대로
        if (st.groups.some((g) => g.mtime && plate(g) !== '후퇴')) bad.push('plate');
      }
      if (rec.end === 'retreat' && !rec.wd.includes('o')) bad.push('wdRetreat');
    } else if (rec.end === 'rout' && !['withdraw', 'rout', 'fall', 'left', 'fled'].includes(rec.how)) bad.push('how');
    return bad.length ? [...new Set(bad)] : 0;
  }
  function row(base, spec, tr, S) {
    const foes = spec.groups.filter((g) => g.side === 1).flatMap((g) => g.units);
    const v = S.judge(spec, tr.rec);
    let pair = null;
    if (PAIR && spec.mr && tr.B) {
      const old = { ...spec };
      delete old.mr; delete old.mor;
      const ot = trace(tr.B, old);
      const ov = S.judge(old, ot.rec);
      pair = { old: { outcome: ov.outcome, end: ot.rec.end, winner: ot.rec.winner, t: ot.rec.t, keep: ot.keep, coll: ot.coll, standing: ov.standing },
        ru: +units(S, S.KN, spec, tr.rec, v.outcome).toFixed(4), ruOld: +units(S, S.KN, old, ot.rec, ov.outcome).toFixed(4) };
    }
    const wdN = tr.rec.wd ? tr.rec.wd.reduce((o, x) => { if (x) o[x] = (o[x] || 0) + 1; return o; }, {}) : null;
    return { ...base, outcome: v.outcome, verdict: { down: v.down, standing: v.standing },
      winner: tr.rec.winner, end: tr.rec.end, t: tr.rec.t, mr: tr.rec.mr || 0, rule: tr.st.rule,
      fl: foes.some((u) => u.fl || u.boss), flAll: foes.length > 0 && foes.every((u) => u.fl || u.boss),
      undead: foes.some((u) => MAGIC.has(u.mon)), bossFoe: foes.some((u) => u.boss),
      keep: tr.keep, capDown: tr.capDown, routs: tr.routs, coll: tr.coll,
      heads0: spec.groups.filter((g) => g.kind === 'own' || g.kind === 'ext').reduce((a, g) => a + g.units.filter((u) => !u.recruit).length, 0),
      recruits: spec.groups.reduce((a, g) => a + g.units.filter((u) => u.recruit).length, 0),
      ...(pair || {}), ...(tr.rec.mr ? { agree: agree(tr.st, tr.rec, v.outcome), mor: tr.rec.mor, s0: spec.mor && spec.mor.s, why: spec.mor && spec.mor.why, mlog: tr.rec.mlog, how: tr.rec.how, wdN, log: tr.log } : {}) };
  }
  let MAGIC = new Set();
  const flags = (q) => ({ special: !!(q.story || q.boss || q.final || q.campaign || q.kings), final: !!q.final, boss: !!q.boss, story: !!q.story, campaign: !!q.campaign });

  function onReport(r, G, ctx) {
    if (!r.battle || !r.battle.spec) return;
    if (!MAGIC.size && ctx.FEARLESS_ENEMIES_LIST) MAGIC = new Set(ctx.FEARLESS_ENEMIES_LIST);
    const spec = r.battle.spec, q = r.quest || {};
    const tr = trace(ctx.Battle, spec);
    lines.push(JSON.stringify(row({ seed, day: G.state.day, id: q.id, title: q.title, type: q.type, cat: q.cat, star: q.level, size: q.size, ...flags(q),
      kings: !!spec.kings, band: r.battle.band, R: r.battle.R, hashOk: tr.rec.hash === r.battle.hash, gold: r.gold, rep: r.rep, reward: q.reward,
      routcome: r.outcome }, spec, tr, ctx.Stats)));
  }
  const probed = new Set();
  function onBattleOffer(c, units, spec, est, G, ctx) {
    if (!probe || probed.has(c.id) || est.band > 2 || !spec || spec.kings) return;
    if (!MAGIC.size && ctx.FEARLESS_ENEMIES_LIST) MAGIC = new Set(ctx.FEARLESS_ENEMIES_LIST);
    probed.add(c.id);
    const tr = trace(ctx.Battle, spec);
    lines.push(JSON.stringify(row({ probe: true, seed, day: G.state.day, id: c.id, title: c.title, type: c.type, cat: c.cat, star: c.level, size: c.size, ...flags(c),
      kings: false, band: est.band, R: est.R, hashOk: true }, spec, tr, ctx.Stats)));
  }
  const onStart = (G, ctx) => {
    // 언데드·슬라임 이름 (js/content.js MAGIC_ENEMIES — 옛 체크아웃에는 FEARLESS_ENEMIES 가 없을 수 있다)
    try { ctx.FEARLESS_ENEMIES_LIST = require('node:vm').runInContext('typeof MAGIC_ENEMIES !== "undefined" ? MAGIC_ENEMIES.slice() : []', ctx); } catch (e) { ctx.FEARLESS_ENEMIES_LIST = []; }
  };
  const res = bot.run(seed, days, 'all', { resolve: 'battle', onStart, onReport: probe ? null : onReport, onBattleOffer });
  fs.writeFileSync(path.join(out, `s${seed}.jsonl`), lines.length ? lines.join('\n') + '\n' : '');
  const end = { seed, day: res.day, over: res.over, rank: res.rank, gold: res.gold, calamity: res.calamity, calDefeated: res.calDefeated, calDefDay: res.calDefDay,
    completed: res.completed, failed: res.failed, fallen: res.fallen, battle: res.battle || null };
  fs.writeFileSync(path.join(out, `s${seed}.end.json`), JSON.stringify(end) + '\n');
  console.error(`seed ${seed}: ${lines.length} battles, ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
