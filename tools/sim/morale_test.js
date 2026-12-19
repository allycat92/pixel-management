#!/usr/bin/env node
// 전투 사기 게이지 시험 (docs/plans/2026-12-09_morale.md 「D38 반영」, GPT D38 「넘기기 전 고정 사례」).
// 손으로 만든 편성(spec)으로 엔진(js/morale.js + js/battle.js)의 규칙을 하나씩 확인한다. 난수를 쓰지 않는 결정적 시험.
//   node tools/sim/morale_test.js          — 손 편성 시험만
//   node tools/sim/morale_test.js --bot    — 봇 게임에서 나온 실제 편성·보고서로 저장 왕복·옛 편성·굴림 재생까지
'use strict';
const vm = require('vm');
const { run, makeScript } = require('./bot');

const PRELUDE = `var MOR_KNOBS = { ON: 1 };
var UI = { toast() {}, h: { soldierLook(f, i) { const sd = FACTIONS[f].soldier || FACTIONS.crown.soldier;
  return { cls: sd.classes[i % sd.classes.length], skin: sd.skins[i % sd.skins.length], hair: sd.hairs[(i * 7) % sd.hairs.length], longHair: i % 3 === 1, tint: { outfit: FACTIONS[f].color, accent: FACTIONS[f].accent } }; } } };
var Sprites = {}; var Art = undefined;`;
const script = makeScript(['battle.js'], PRELUDE);
const ctx = { localStorage: { setItem() {}, getItem() { return null; }, removeItem() {} }, console, Math };
vm.createContext(ctx);
script.runInContext(ctx);
const R = (src) => vm.runInContext(src, ctx);
const B = ctx.Battle, Mo = R('Morale'), MOR = ctx.Stats.MOR, MEMBER_P = R('MEMBER_P');
const T = B._t;
// 손 편성 시험은 계획서 표의 첫 값으로 계산해 두었다 (9단계에서 맞춘 기본값과 다르다) — 손 시험 동안만 첫 값, --bot 앞에서 기본값으로 되돌린다
// (봇 게임과 그 보고서를 다시 돌리는 이 맥락의 손잡이가 같아야 표 지문 tab 이 같다)
const MOR_DEF = JSON.parse(JSON.stringify(MOR));
// 12-10 대장 규칙(주인 「대장이 쓰러지는 걸 결정적이지 않게」)의 손잡이도 손 시험 1~27 동안은 그 앞 값 — 새 규칙은 28 에서 기본값으로 따로 본다
const PRE_CAPT = { CAPT_AIDE: 0.5, CAPT_US: 1, AIDE_FALL: 1, RALLY: [0, 3, 0], ACT: 0, AUX: 0 };
Object.assign(MOR, { FALL: 75, GAIN: 0.35, CAPT: [12, 5], CAPT2: [6, 3], FOE_N: 1 }, JSON.parse(JSON.stringify(PRE_CAPT)));

let pass = 0, fail = 0;
function check(name, ok, info) {
  if (ok) pass++;
  else { fail++; console.log(`FAIL ${name}${info !== undefined ? ` — ${typeof info === 'string' ? info : JSON.stringify(info)}` : ''}`); }
}
const r1 = (v) => Math.round(v * 10) / 10;
const near = (a, b) => Math.abs(a - b) < 0.11;

// ───────── 편성 도구 ─────────
const MELEE = { tgt: 'enemy', dmg: 1, cd: 1, range: 11 };
const ST = { hp: 100, atk: 10, def: 0 };
const man = (o = {}) => ({ cls: 'warrior', st: { ...ST }, sk: [MELEE], ...o });
const mon = (name, o = {}) => ({ mon: name, arch: 'grunt', st: { ...ST }, ...o });
const own = (units, o = {}) => ({ side: 0, kind: 'own', player: true, name: '철검단', units, ...o });
const foe = (units, o = {}) => ({ side: 1, kind: 'foe', name: '도적', units, ...o });
function begin(groups, o = {}) {
  const spec = { groups, seed: 11, mr: 1, mor: { s: [60, 60], why: {} }, ...o };
  return B.begin(JSON.parse(JSON.stringify(spec)));
}
const KILL = 1e9;
{
  const tank = () => man({ st: { hp: KILL, atk: 1, def: 0 } });
  const field = () => begin([own([tank(),tank()]),foe([tank(),tank()])], {rule:'field',limit:0});
  const long = field();
  for (let i=0; i<3000 && !long.over; i++) {
    if (i%400===0) long.units[2].hp -= KILL/20;
    B.step(long);
  }
  check('ongoing field combat passes 135s without fatigue', !long.over && long.t>149 && !long.exhaustion);
  const stalled = field();
  for (let i=0; i<4000 && !stalled.over; i++) B.step(stalled);
  check('stalled armies exhaust without a timeout verdict', stalled.exhaustion && stalled.over && stalled.end!=='time');
}
const hit = (st, v, src) => T.damage(st, v, KILL, false, src || null);   // 실제 쓰러짐 경로 (대신 맞기·치사 방지·Morale.down)
const logOf = (st, pre, side) => st.mor.log.filter((x) => x.c.startsWith(pre) && (side == null || x.s === side));
const sum = (xs) => r1(xs.reduce((a, x) => a + x.d, 0));
const G = (st, i) => st.groups[i];

// 1. 한 번의 쓰러짐은 한 건 — 대신 맞은 보호자는 따로 한 건, 치사 방지(부활 패시브)로 버틴 일은 손실·환급 모두 0
{
  const st = begin([own([man({ leader: 1 }), man(), man({ st: { hp: KILL * 100, atk: 10, def: 0 }, p: [MEMBER_P.paladin] }), man()]), foe([mon('고블린'), mon('고블린')])]);
  const [, v, gb] = G(st, 0).units, src = G(st, 1).units[1];
  v.guardBy = gb;
  hit(st, v, src);
  check('guard: one down for the real body', logOf(st, 'down', 0).length === 1 && !v.alive && gb.alive, st.mor.log);
  check('guard: loss = FALL/N', near(-sum(logOf(st, 'down', 0)), MOR.FALL / 4), st.mor.log);
  // 보호자도 같이 쓰러지면 두 건 (각자 한 번)
  const st2 = begin([own([man({ leader: 1 }), man(), man({ st: { hp: 1, atk: 10, def: 0 }, p: [MEMBER_P.paladin] }), man()]), foe([mon('고블린'), mon('고블린')])]);
  const [, v2, gb2] = G(st2, 0).units;
  v2.guardBy = gb2;
  hit(st2, v2, G(st2, 1).units[1]);
  check('guard: guard and body both fall → two downs', logOf(st2, 'down', 0).length === 2 && !gb2.alive && !v2.alive, st2.mor.log);
  // 치사 방지 (성녀 「기적」): 쓰러지지 않았으니 사기 변화 없음
  const st3 = begin([own([man({ leader: 1 }), man(), man({ p: [MEMBER_P.saint] }), man()]), foe([mon('고블린')])]);
  const v3 = G(st3, 0).units[1];
  hit(st3, v3, G(st3, 1).units[0]);
  check('tryRevive: blocked death changes nothing', v3.alive && st3.mor.log.length === 0 && !v3.mlost, st3.mor.log);
  hit(st3, v3, G(st3, 1).units[0]);
  check('tryRevive: second (real) death counts once', !v3.alive && logOf(st3, 'down', 0).length === 1, st3.mor.log);
}

// 2. 실제 부활: 그 생애에 깎인 손실의 절반을 한 번 (같은 단원이 다시 쓰러져도 두 번째 부활은 없다)
{
  const st = begin([own([man({ leader: 1 }), man(), man(), man()]), foe([mon('고블린')])]);
  const v = G(st, 0).units[2], e = G(st, 1).units[0];
  hit(st, v, e);
  const lost = v.mlost, p0 = st.mor.P[0];
  check('revive: mlost recorded', near(lost, MOR.FALL / 4), lost);
  check('reviveUnit: revives', T.reviveUnit(st, v, 0.5) === true && v.alive);
  check('revive: refund = half of mlost, once', near(st.mor.P[0] - p0, r1(lost * MOR.REVIVE)) && v.mlost === 0, { p0, p: st.mor.P[0] });
  hit(st, v, e);
  check('revive: same unit falls again → loss again', logOf(st, 'down', 0).length === 2);
  const p1 = st.mor.P[0];
  check('revive: second revive refused (no refund)', T.reviveUnit(st, v, 0.5) === false && st.mor.P[0] === p1);
}

// 3. 처치 가중 K: 소환수 처치·같은 편 처치는 세지 않는다, 다섯 번째 처치 ×1.6 · 여섯 번째부터 ×1.75
{
  const st = begin([own([man({ leader: 1 }), man()]), foe([mon('고블린'), mon('고블린'), mon('고블린'), mon('고블린'), mon('고블린'), mon('고블린'), mon('고블린'), mon('고블린')])]);
  const a = G(st, 0).units[0], fs = G(st, 1).units;
  const wolf = T.summonOf(st, fs[0], { hp: 1, atk: 1 }, 0);
  hit(st, wolf, a);
  check('summon kill: no morale event, no K', a.kills === 1 && a.mk === 0 && st.mor.log.length === 0, { kills: a.kills, mk: a.mk });
  const N1 = st.mor.N[1];
  check('summon: weight 0 (N counts 8 goblins only)', N1 === 8, N1);
  const want = [1, 1.15, 1.3, 1.45, 1.6, 1.75, 1.75];
  for (let i = 0; i < 7; i++) {
    const before = st.mor.P[1];
    hit(st, fs[i], a);
    // 손실은 FALL/N × 가중 (편 배율 1) — 상대 편 사기가 0 에 닿으면 바닥에서 잘리므로 앞 셋만 값까지 본다
    const d = r1(before - st.mor.P[1]);
    if (i < 3) check(`K weight kill ${i + 1}`, near(d, r1(MOR.FALL / N1 * want[i])), { d, want: MOR.FALL / N1 * want[i] });
  }
  check('K: mk counts morale kills only', a.mk === 7 && a.kills === 8, { mk: a.mk, kills: a.kills });
  const kw = (K) => 1 + MOR.KILLW * Math.min(K, MOR.KILLW_MAX);
  check('K wording: 5th kill ×1.6, 6th+ ×1.75', near(kw(4), 1.6) && near(kw(5), 1.75) && near(kw(9), 1.75));
  // 같은 편이 쓰러뜨린 것 (배신 전 투사체 등): 귀속 없음 — 쓰러짐 손실은 그대로
  const st2 = begin([own([man({ leader: 1 }), man(), man()]), foe([mon('고블린')])]);
  const [q0, q1] = G(st2, 0).units;
  hit(st2, q1, q0);
  check('same-side kill: no attribution (K·처치 효과 없음, 쓰러짐 손실은 그대로)', q0.mk === 0 && logOf(st2, 'down', 0).length === 1, st2.mor.log);
}

// 4. 배신: 서 있는 무게만 옮기고 −15/+8 은 한 번
{
  const st = begin([own([man({ leader: 1 }), man(), man()]), own([man({ leader: 1 }), man(), man()], { kind: 'ext', ext: true, name: '외부단', betray: true }), foe([mon('고블린'), mon('고블린')])]);
  const g = G(st, 1), N0 = st.mor.N[0], N1 = st.mor.N[1];
  hit(st, g.units[2], G(st, 2).units[0]);
  const p0 = st.mor.P[0];
  g.flipped = true; g.side = 1; g.units.forEach((u) => { u.side = 1; });
  Mo.betray(st, g);
  Mo.betray(st, g);
  check('betray: standing weight moves (dead stays)', st.mor.N[0] === N0 - 2 && st.mor.N[1] === N1 + 2, { N: st.mor.N, N0, N1 });
  check('betray: −15 / +8 once', logOf(st, 'betray', 0).length === 1 && logOf(st, 'betray', 1).length === 1 && near(p0 - st.mor.P[0], MOR.BETRAY[0]), st.mor.log);
  // 돌아선 유닛이 우리를 쓰러뜨리면 지금의 상대 편이므로 귀속된다
  const turn = g.units[0], v = G(st, 0).units[1];
  hit(st, v, turn);
  check('betray: turned unit kill is attributed', turn.mk === 1, turn.mk);
}

// 5. 대장·부관: 같은 틱에 둘 다 쓰러지면 충격은 실제로 서 있는 승계자 기준 한 번 (부관도 쓰러졌으니 온전한 값)
{
  const mk = () => begin([own([man({ leader: 1, named: '단장' }), man({ aide: 1, named: '부관' }), man(), man()]), foe([mon('고블린')])]);
  let st = mk();
  const e = G(st, 1).units[0];
  hit(st, G(st, 0).units[0], e); hit(st, G(st, 0).units[1], e);
  check('capt: queued until flush', logOf(st, 'capt', 0).length === 0);
  Mo.flush(st);
  check('capt+aide same tick: full shock once', logOf(st, 'capt', 0).length === 1 && near(-sum(logOf(st, 'capt', 0)), MOR.CAPT[0]), st.mor.log);
  st = mk();
  hit(st, G(st, 0).units[0], G(st, 1).units[0]);
  Mo.flush(st);
  check('capt with aide standing: half', near(-sum(logOf(st, 'capt', 0)), MOR.CAPT[0] * MOR.CAPT_AIDE) && st.events.some((x) => /지휘를 잇는다/.test(x.text)), st.mor.log);
  // 이미 떠난(달아난) 부관은 승계에 세지 않는다
  st = mk();
  G(st, 0).units[1].fled = true;
  hit(st, G(st, 0).units[0], G(st, 1).units[0]);
  Mo.flush(st);
  check('departed aide excluded', near(-sum(logOf(st, 'capt', 0)), MOR.CAPT[0]), st.mor.log);
  // 다시 일어선 대장은 충격 없음 (같은 틱 안 부활)
  st = mk();
  const c = G(st, 0).units[0];
  hit(st, c, G(st, 1).units[0]);
  T.reviveUnit(st, c, 0.5);
  Mo.flush(st);
  check('capt revived before flush: no shock', logOf(st, 'capt', 0).length === 0, st.mor.log);
}

// 6. 외부 단독 출격: 외부 단장이 본대 대장(★, CAPT)이고 편 지휘자. 지원군 임시 선두는 대장 충격도 지휘자도 아니다
{
  let st = begin([own([man({ leader: 1 }), man(), man()], { kind: 'ext', ext: true, name: '외부단' }), foe([mon('고블린')])]);
  check('ext-only: main group', G(st, 0).mmain === true);
  check('ext-only: ext leader is commander', Mo.commander(st, 0) === true);
  hit(st, G(st, 0).units[0], G(st, 1).units[0]);
  Mo.flush(st);
  check('ext-only: leader fall = CAPT', near(-sum(logOf(st, 'capt', 0)), MOR.CAPT[0]), st.mor.log);
  st = begin([own([man({ leader: 1 }), man(), man()]), { side: 0, kind: 'support', name: '마을 병사', units: [man(), man(), man()] }, foe([mon('고블린')])]);
  check('support: weight W_SUPPORT', st.mor.N[0] === 3 + 3 * MOR.W_SUPPORT, st.mor.N);
  hit(st, G(st, 1).units[0], G(st, 2).units[0]);
  Mo.flush(st);
  check('support temp leader: no captain shock', logOf(st, 'capt').length === 0, st.mor.log);
  hit(st, G(st, 0).units[0], G(st, 2).units[0]);
  check('support temp leader: not a commander', Mo.commander(st, 0) === false);
}

// 7. 보스 + 호위 (혼합 무리): 호위만 사기로 떠나고 보스는 계속 싸운다 — 편이 지지 않는다. 보스 ±25 는 한 번
{
  const st = begin([own([man({ leader: 1 }), man(), man()]), foe([mon('고블린', { boss: true, bigMon: true, scale: 3 }), mon('고블린'), mon('고블린')])]);
  const g = G(st, 1), [boss, e1, e2] = g.units;
  check('mixed: group flags', g.mmix === true && g.mfl === false && boss.mw === 0 && st.mor.N[1] === 2, { mix: g.mmix, N: st.mor.N });
  Mo.change(st, 1, -100, 'test', false);
  for (let i = 0; i < 12; i++) B.step(st);
  check('mixed: escorts leave, boss stays', e1.g !== g && e1.g.routed && e2.g.routed && boss.g === g && !g.routed, { e1: e1.g === g, boss: boss.g === g });
  check('mixed: side not defeated', !st.over && st.mor.gone[1] === true && st.mor.how != null, { over: st.over, how: st.mor.how });
  const rec = B.record(st);
  check('mixed: record rows 2 for escorts, 0 for boss', rec.units[3][0] === 0 && rec.units[4][0] === 2 && rec.units[5][0] === 2, rec.units.map((x) => x[0]));
  // 떠난 호위가 뒤늦게 쓰러져도 저장고 밖
  const n = st.mor.log.length;
  hit(st, e1, G(st, 0).units[0]);
  check('departed unit down: no morale change', st.mor.log.length === n);
  hit(st, boss, G(st, 0).units[0]);
  boss.alive = true; hit(st, boss, G(st, 0).units[0]);
  check('boss ±25 once', logOf(st, 'boss:', 0).length === 1 && near(logOf(st, 'boss:', 0)[0].d, MOR.BOSS), st.mor.log.filter((x) => x.c.startsWith('boss')));
}

// 8. 겁 없는 무리: 저장고 N = 0 → 사기 규칙 밖 (0 점과 다르다), 머릿수 규칙으로 무너지면 상대 +6 (무리마다 한 번)
{
  const st = begin([own([man({ leader: 1 }), man(), man()]), foe([mon('해골 병사'), mon('해골 병사'), mon('해골 병사'), mon('해골 병사')])]);
  check('fearless: pool off', st.mor.pool[1] === false && st.mor.N[1] === 0 && G(st, 1).mfl === true);
  check('fearless: change ignored', Mo.change(st, 1, -50, 'test', false) === 0 && st.mor.P[1] === 60);
  const a = G(st, 0).units[0], fs = G(st, 1).units;
  hit(st, fs[0], a); hit(st, fs[1], a); hit(st, fs[2], a);
  Mo.tick(st); Mo.tick(st);
  check('fearless: +6 once on collapse', logOf(st, 'fearless', 0).length === 1 && G(st, 1).routed === true, st.mor.log);
  // FL_W (12-10 검토): 겁 없는 유닛을 쓰러뜨리면 상대 편만 얻는다 — FALL × FL_W ÷ (N × 적 N 무게 + FL_W × 겁 없는 수) × 처치 가중 × GAIN, 그 편 저장고는 그대로
  const gs = logOf(st, 'down', 0), g1 = MOR.FALL * MOR.FL_W / (MOR.FL_W * 4) * MOR.GAIN;
  check('fearless: kills give a small gain (FL_W)', MOR.FL_W > 0 && gs.length === 3 && near(gs[0].d, r1(g1)) && near(gs[1].d, r1(g1 * (1 + MOR.KILLW))) && logOf(st, 'down', 1).length === 0, st.mor.log);
  const fw = MOR.FL_W; MOR.FL_W = 0;
  const st0 = begin([own([man({ leader: 1 }), man(), man()]), foe([mon('해골 병사'), mon('해골 병사')])]);
  hit(st0, G(st0, 1).units[0], G(st0, 0).units[0]);
  MOR.FL_W = fw;
  check('fearless: FL_W 0 → no gain', logOf(st0, 'down').length === 0, st0.mor.log);
}
// 8b. 섞인 무리의 머릿수 (MIX_HEADS, 12-10 검토): 호위가 쓰러져 무리 전체가 30% 아래면 보스도 무너진다. 사기로 살아서 떠난 호위는 머릿수에서 빼지 않는다
{
  const mk = () => begin([own([man({ leader: 1 }), man(), man()]), foe([mon('고블린', { boss: true, bigMon: true, scale: 3 }), mon('고블린'), mon('고블린'), mon('고블린')])]);
  let st = mk();
  let g = G(st, 1), [boss, e1, e2, e3] = g.units;
  hit(st, e1, G(st, 0).units[0]); hit(st, e2, G(st, 0).units[0]); hit(st, e3, G(st, 0).units[0]);
  Mo.tick(st);
  check('mix heads: escorts down → boss group falls (old head rule)', g.mflGone === true && boss.g !== g && boss.g.routed, { gone: g.mflGone });
  st = mk(); g = G(st, 1); [boss] = g.units;
  Mo.change(st, 1, -100, 'test', false);
  for (let i = 0; i < 12; i++) B.step(st);
  check('mix heads: escorts withdraw alive → boss keeps fighting', st.mor.gone[1] && !g.mflGone && boss.g === g && !g.routed && !st.over, { gone: g.mflGone });
  const mh = MOR.MIX_HEADS; MOR.MIX_HEADS = 0;
  st = mk(); g = G(st, 1);
  hit(st, g.units[1], G(st, 0).units[0]); hit(st, g.units[2], G(st, 0).units[0]); hit(st, g.units[3], G(st, 0).units[0]);
  Mo.tick(st);
  MOR.MIX_HEADS = mh;
  check('mix heads off: boss alone never falls by heads', !g.mflGone, { gone: g.mflGone });
}

// 9. 외톨이·신병: 본대 1명 + 신병 2명은 3인 무리가 아니다. 단원이 모두 쓰러지면 신병은 물러난다 (질서 있게)
{
  let st = begin([own([man({ leader: 1 }), man({ recruit: 1 }), man({ recruit: 1 })]), foe([mon('고블린'), mon('고블린')])]);
  const g = G(st, 0);
  check('recruit: mreal counts members only', g.mreal === 1);
  Mo.change(st, 0, -30, 'test', false);
  hit(st, g.units[1], G(st, 1).units[0]); hit(st, g.units[2], G(st, 1).units[0]);
  Mo.tick(st);
  check('lone: 1 member + 2 recruits → no lone rule', !g.routed && logOf(st, 'lone').length === 0, st.mor.log);
  st = begin([own([man({ leader: 1 }), man({ recruit: 1 }), man({ recruit: 1 })]), foe([mon('고블린'), mon('고블린')])]);
  hit(st, G(st, 0).units[0], G(st, 1).units[0]);
  Mo.tick(st);
  check('recruits only: retreat in order', G(st, 0).routed && G(st, 0).morder === true && st.end === 'retreat', { end: st.end });
  st = begin([own([man({ leader: 1 }), man(), man()]), foe([mon('고블린'), mon('고블린')])]);
  hit(st, G(st, 0).units[1], G(st, 1).units[0]); hit(st, G(st, 0).units[2], G(st, 1).units[0]);
  Mo.tick(st); Mo.tick(st);
  check('lone: 3-member group, last one leaves once', G(st, 0).routed && logOf(st, 'lone', 0).length === 1, st.mor.log);
  // 12-10 검토 (LONE_MIN 2 · LONE_REAL): 단원 2 + 신병 1 — 단원 하나가 쓰러지면 남은 단원이 외톨이로 물러나고 신병도 함께 (대참패 대신 실패)
  st = begin([own([man({ leader: 1 }), man(), man({ recruit: 1 })]), foe([mon('고블린'), mon('고블린')])]);
  Mo.change(st, 0, -15, 'test', false);
  hit(st, G(st, 0).units[1], G(st, 1).units[0]);
  Mo.tick(st);
  check('lone: 2 members + recruit, last member leaves with the recruit', MOR.LONE_MIN <= 2 && MOR.LONE_REAL && G(st, 0).routed && G(st, 0).morder === true && G(st, 0).units[2].alive && Mo.recordOf(st).wd[2] === 'o', { wd: Mo.recordOf(st).wd });
}

// 10. 겁쟁이: 경고 중 사기가 20 을 넘으면 시계가 지워진다, 다시 내려가면 새로 1초
{
  const st = begin([own([man({ leader: 1 }), man({ mt: ['coward'] }), man(), man()]), foe([mon('고블린'), mon('고블린')])]);
  const c = G(st, 0).units[1];
  Mo.change(st, 0, -45, 'test', false);
  Mo.tick(st);
  check('coward: warned', st.mor.warn.has(c));
  Mo.change(st, 0, 10, 'test', false);
  st.t += 0.6; Mo.tick(st);
  check('coward: warning cleared above 20', !st.mor.warn.has(c) && !c.fled);
  Mo.change(st, 0, -10, 'test', false);
  st.t += 0.1; Mo.tick(st);
  st.t += 0.5; Mo.tick(st);
  check('coward: new clock (not the old one)', !c.fled);
  st.t += 0.5; Mo.tick(st);
  check('coward: flees after full second', c.fled && c.mcow === true && Mo.recordOf(st).wd[1] === 'c');
}

// 11. 두 편이 같은 틱에 0: 방어하는 쪽이 버틴다 (야전 — 적, 버티는 의뢰 — 우리)
for (const rule of ['field', 'hold']) {
  const st = begin([own([man({ leader: 1 }), man(), man()]), foe([mon('고블린'), mon('고블린')])], { rule, limit: 90 });
  Mo.change(st, 0, -100, 'test', false); Mo.change(st, 1, -100, 'test', false);
  st.t += MOR.HOLD; Mo.tick(st);
  const loser = rule === 'hold' ? 1 : 0;
  check(`both zero (${rule}): only side ${loser} collapses`, st.mor.gone[loser] && !st.mor.gone[1 - loser] && st.mor.hold[1 - loser] != null, { gone: st.mor.gone });
  if (loser === 0) check('both zero: leader standing → retreat', st.end === 'retreat', st.end);
  else check('both zero (hold): foe withdraws in order', st.mor.how === 'withdraw', st.mor.how);
}

// 12. 시간 끝 (90초): 0.5초 버팀이 찬 무너짐은 시간 끝보다 먼저, 아직 버티는 중이면 시간 끝이 먼저.
// 실제 시계는 0.05 를 더해 가므로 1800번째 틱이 89.99999… — 시간 끝은 1801번째 틱(90.05초)이다 (옛 규칙과 같다)
const clockAt = (n) => { let t = 0; for (let i = 0; i < n; i++) t += 0.05; return t; };
for (const [tick, want] of [[1790, 'retreat'], [1791, 'retreat'], [1792, 'time'], [1799, 'time']]) {
  const st = begin([own([man({ leader: 1 }), man(), man()]), foe([mon('고블린'), mon('고블린')])], { rule: 'field', limit: 90 });
  st.t = clockAt(tick - 1); st.tick = tick - 1;   // 다음 step 이 그 틱으로 올린다 — 두 편은 멀리 떨어져 있어 싸움은 일어나지 않는다
  B.step(st);
  const at = +st.t.toFixed(2);
  Mo.change(st, 0, -100, 'test', false);
  while (!st.over) B.step(st);
  check(`zero at ${at}s → end ${want}`, st.end === want && st.winner === 1, { end: st.end, t: st.t });
}
// 12b. 시간 끝은 질서 있는 후퇴 (주인 결정 2): 서 있는 단원의 끝 표시 'o', 무리는 g.morder (이름표·현황판 「후퇴」) — 패주(×1.25)로 보이지 않는다
{
  const st = begin([own([man({ leader: 1 }), man(), man()]), own([man({ leader: 1 }), man()], { kind: 'ext', ext: 1, name: '새벽 종' }), foe([mon('고블린'), mon('고블린')])], { rule: 'field', limit: 90 });
  st.t = clockAt(1799); st.tick = 1799;
  while (!st.over) B.step(st);
  const rec = B.record(st);
  check('time-out loss: end time, standing rows orderly', rec.end === 'time' && st.winner === 1 && rec.wd.slice(0, 5).every((x) => x === 'o'), { end: rec.end, wd: rec.wd });
  check('time-out loss: losing groups withdraw in order', [0, 1].every((i) => G(st, i).routed && G(st, i).morder && G(st, i).mtime) && !G(st, 2).morder, st.groups.map((g) => [g.routed, g.morder]));
  const st2 = begin([own([man({ leader: 1 }), man(), man()]), foe([mon('고블린'), mon('고블린')])], { rule: 'hold', limit: 90 });
  st2.t = clockAt(1799); st2.tick = 1799;
  while (!st2.over) B.step(st2);
  check('time-out (hold): we win, foe leaves in order', st2.winner === 0 && st2.end === 'time' && G(st2, 1).morder && B.record(st2).wd.slice(0, 3).every((x) => x === ''), { w: st2.winner, wd: B.record(st2).wd });
}

// 13. 소환수만 남은 편은 끝난다 (소환수는 무리 명단 밖)
{
  const st = begin([own([man({ leader: 1 }), man()]), foe([mon('고블린')])]);
  const [a, b] = G(st, 0).units;
  T.summonOf(st, a, { hp: 5, atk: 1 }, 0);
  hit(st, a, G(st, 1).units[0]); hit(st, b, G(st, 1).units[0]);
  B.step(st);
  check('summons-only side ends', st.over && st.winner === 1, { over: st.over });
}

// 14. 사기 바닥(서른 번의 전쟁·발라드): 겹치면 살아 있는 것 가운데 가장 높은 값
{
  const st = begin([own([man({ leader: 1 }), man(), man()]), foe([mon('고블린')])]);
  st.mor.floors[0].push({ v: 5, until: 10 }, { v: 10, until: 3 });
  check('floors: max active', Mo.floorOf(st, 0) === 10);
  Mo.change(st, 0, -100, 'test', false);
  check('floors: held at 10', st.mor.P[0] === 10);
  st.t = 4;
  check('floors: expired one drops out', Mo.floorOf(st, 0) === 5);
}

// 15. 원인 글: 성전의 기세와 이반의 특성 「전쟁 함성」을 데이터 표시로 가른다
{
  const z = Mo.causeText('zeal', 0, 2), w = Mo.causeText('warcry', 0, 2);
  check('cause texts differ', z === '성전의 기세' && w === '전쟁 함성 특성의 처치', { z, w });
  const st = begin([own([man({ leader: 1, mt: ['warcry'] }), man()]), foe([mon('고블린'), mon('고블린'), mon('고블린')])]);
  hit(st, G(st, 1).units[0], G(st, 0).units[0]);
  check('warcry kill logs warcry cause', logOf(st, 'warcry', 0).length === 1 && logOf(st, 'zeal').length === 0, st.mor.log);
}

// 16. 보스 일격: 특기 한 번에 한 번 (여러 대상·여러 발이 나눠 맞아도)
{
  const st = begin([own([man({ leader: 1 }), man(), man()]), foe([mon('고블린', { boss: true, bigMon: true, scale: 3 }), mon('고블린')])]);
  const boss = G(st, 1).units[0], sk = boss.skills[1];
  check('boss has a special', !!sk);
  if (sk) {
    boss.mcast = 1; boss.spHits = 0;
    Mo.hits(st, boss, sk, 1); boss.spHits = 2;
    Mo.hits(st, boss, sk, 1); Mo.hits(st, boss, sk, 3);
    check('bossHit once per cast', logOf(st, 'bossHit', 0).length === 1, st.mor.log);
    boss.mcast = 2; boss.spHits = 3; Mo.hits(st, boss, sk, 3);
    check('bossHit again on next cast', logOf(st, 'bossHit', 0).length === 2);
  }
}

// 17. 손실 배율 바닥 (노병·그롬·마리솔·용맹이 겹쳐도 ×0.6)
{
  const st = begin([own([man({ leader: 1, mt: ['captain', 'brave'], p: [{ name: '노병의 관록' }, { name: '끝까지 선다' }] }), man({ mt: ['brave'] }), man({ mt: ['brave'] }), man()]), foe([mon('고블린')])]);
  hit(st, G(st, 0).units[3], G(st, 1).units[0]);
  check('loss multiplier floor', near(-sum(logOf(st, 'down', 0)), r1(MOR.FALL / 4 * MOR.LOSS_MIN)), st.mor.log);
}

// 18. 같은 spec 은 같은 기록 (저장 왕복 포함): 기록 줄·해시·mr 덧붙임(wd 는 줄 순서의 나란한 배열)
function roundTrip(spec, tag) {
  const a = B.run(JSON.parse(JSON.stringify(spec)));
  const b = B.run(JSON.parse(JSON.stringify(spec)));
  const ra = JSON.parse(JSON.stringify(a));
  check(`${tag}: same record twice`, JSON.stringify(a) === JSON.stringify(b));
  check(`${tag}: JSON keeps record`, JSON.stringify(ra) === JSON.stringify(a));
  if (spec.mr) check(`${tag}: wd parallel to rows`, Array.isArray(ra.wd) && ra.wd.length === ra.units.length && ra.mr === 1 && Array.isArray(ra.mor) && Array.isArray(ra.mkey), ra);
  else check(`${tag}: old spec has no morale fields`, ra.mr === undefined && ra.wd === undefined && ra.mlog === undefined, ra);
  return a;
}
{
  const groups = [own([man({ leader: 1 }), man(), man(), man()]), foe([mon('고블린'), mon('고블린'), mon('고블린'), mon('고블린'), mon('고블린')])];
  const spec = { groups, seed: 5, mr: 1, mor: { s: [60, 60], why: {} }, rule: 'field', limit: 90 };
  const a = roundTrip(spec, 'hand spec');
  const old = JSON.parse(JSON.stringify(spec)); delete old.mr; delete old.mor;
  const b = roundTrip(old, 'hand old spec');
  check('old spec: tab without morale digest', a.tab !== b.tab);
  check('old spec: no st.mor', B.begin(JSON.parse(JSON.stringify(old))).mor === undefined);
}

// 19. 굴림 판: 판정과 맞는 사기 재생이 없으면 예전 보기 (rollMor null), 캐시된 false 도 null
{
  check('rollMor: cached false → null', B.rollMor({ mr: 1, quest: { id: 1 }, replayMor: false }) === null);
  check('rollMor: no mr → null', B.rollMor({ quest: { id: 1 } }) === null);
}

// 20. 지휘 승계 (기사단 전법 — 오스윈): 대장이 쓰러져도 충격 0, 소식 줄 「… 지휘를 잇는다」, 그 사람이 서 있으면 질서 있는 후퇴
{
  const HERO_P = R('HERO_P'), succ = Object.values(HERO_P).find((p) => p && p.succeed);
  check('succeed passive exists', !!succ);
  const st = begin([own([man({ leader: 1 }), man({ named: '오스윈', p: [succ] }), man(), man()]), foe([mon('고블린'), mon('고블린')])]);
  hit(st, G(st, 0).units[0], G(st, 1).units[0]);
  B.step(st);
  check('heir: no captain shock', logOf(st, 'capt', 0).length === 0, st.mor.log);
  check('heir: news line names the heir', st.events.some((x) => x.kind === 'mor' && /^오스윈이 지휘를 잇는다$/.test(x.text)), st.events.map((x) => x.text));
  check('heir: is commander', G(st, 0).heir === G(st, 0).units[1] && Mo.commander(st, 0) === true);
  Mo.change(st, 0, -100, 'test', false);
  for (let i = 0; i < 11 && !st.over; i++) B.step(st);
  check('heir standing → retreat (not rout)', st.end === 'retreat', st.end);
}

// 21. 외톨이의 떠나는 방식: 지원군 임시 선두 혼자 남으면 달아남(패주 모양), 용병대장이면 질서 있게
{
  const sup = (us) => ({ side: 0, kind: 'support', name: '마을 병사', units: us });
  let st = begin([own([man({ leader: 1 }), man(), man()]), sup([man(), man(), man()]), foe([mon('고블린'), mon('고블린')])]);
  Mo.change(st, 0, -20, 'test', false);
  hit(st, G(st, 1).units[1], G(st, 2).units[0]); hit(st, G(st, 1).units[2], G(st, 2).units[0]);
  Mo.tick(st);
  check('lone support temp leader → not orderly', G(st, 1).routed && G(st, 1).morder === false, { r: G(st, 1).routed, o: G(st, 1).morder });
  st = begin([own([man({ leader: 1 }), man(), man()]), foe([mon('고블린'), mon('고블린')])]);
  Mo.change(st, 0, -20, 'test', false);
  hit(st, G(st, 0).units[1], G(st, 1).units[0]); hit(st, G(st, 0).units[2], G(st, 1).units[0]);
  Mo.tick(st);
  check('lone mercenary captain → orderly, end retreat', G(st, 0).routed && G(st, 0).morder === true && st.end === 'retreat', { o: G(st, 0).morder, end: st.end });
}

// 22. 쓰러짐 기록 (측정용 전체 기록): 공격자 편·직전 K·생존, 귀속 없으면 -1
{
  const st = begin([own([man({ leader: 1 }), man(), man()]), foe([mon('고블린'), mon('고블린'), mon('고블린')])]);
  const a = G(st, 0).units[0], fs = G(st, 1).units;
  hit(st, fs[0], a); hit(st, fs[1], a);
  const L = logOf(st, 'down', 1);
  check('down log: K before kill, attacker side, alive', L.length === 2 && L[0].k === 0 && L[1].k === 1 && L[1].as === 0 && L[1].al === 1, L);
  hit(st, fs[2], null);
  check('down log: no attacker → -1', logOf(st, 'down', 1)[2].k === -1 && logOf(st, 'down', 1)[2].as === -1);
  check('mlog keeps only t/s/d/c', Mo.recordOf(st).mlog.every((x) => Object.keys(x).join() === 't,s,d,c'));
}

// 23. 배신 뒤에 닿은 지연 피해: 날리던 때의 편이 아니라 지금 편으로 보고, 같은 편이면 귀속 없음 (쓰러짐 손실은 그대로)
{
  const st = begin([own([man({ leader: 1 }), man(), man()]), own([man({ leader: 1 }), man(), man()], { kind: 'ext', ext: true, name: '외부단', betray: true }), foe([mon('고블린'), mon('고블린'), mon('고블린')])]);
  const g = G(st, 1), shooter = g.units[1], e = G(st, 2).units[0];
  g.flipped = true; g.side = 1; g.units.forEach((u) => { u.side = 1; });
  Mo.betray(st, g);
  const n1 = logOf(st, 'down', 1).length;
  hit(st, e, shooter);   // 배신 전에 쏜 화살이 지금 같은 편이 된 적에게 닿았다
  check('delayed hit after betrayal: no K for the shooter', shooter.mk === 0 && logOf(st, 'down', 1).length === n1 + 1 && logOf(st, 'down', 1).slice(-1)[0].k === -1 && logOf(st, 'down', 0).every((x) => x.d > 0), st.mor.log);
}

// 24. 90초 언저리: 버티는 의뢰(hold)에서 우리 0.5초 버팀이 시간 끝 틱에 차면 무너짐이 먼저(패배·후퇴), 버티는 중이면 시간 끝(승리).
//     양편이 같은 틱에 모두 쓰러지면 옛 규칙 그대로 적의 승리 (wipe)
for (const [tick, want, win] of [[1791, 'retreat', 1], [1792, 'time', 0]]) {
  const st = begin([own([man({ leader: 1 }), man(), man()]), foe([mon('고블린'), mon('고블린')])], { rule: 'hold', limit: 90 });
  st.t = clockAt(tick - 1); st.tick = tick - 1;
  B.step(st);
  Mo.change(st, 0, -100, 'test', false);
  while (!st.over) B.step(st);
  check(`hold: zero at ${tick} → ${want}`, st.end === want && st.winner === win, { end: st.end, w: st.winner });
}
{
  const st = begin([own([man({ leader: 1 }), man()]), foe([mon('고블린'), mon('고블린')])], { rule: 'field', limit: 90 });
  const [a, b] = G(st, 0).units, [c, d] = G(st, 1).units;
  hit(st, a, c); hit(st, b, c); hit(st, c, a); hit(st, d, a);
  B.step(st);
  const rec = B.record(st);
  check('both sides down same tick → enemy wins, wipe', st.winner === 1 && rec.end === 'wipe', { w: st.winner, end: rec.end });
}

// 25. 다단계: 새 spec 마다 N·K·외침 상한·보스 위압·겁쟁이 한도가 처음부터 (같은 유닛 자료로 두 번 열어도 앞 판의 처치가 남지 않는다)
{
  const groups = [own([man({ leader: 1 }), man(), man()]), foe([mon('고블린'), mon('고블린'), mon('고블린')])];
  const st1 = begin(groups);
  const a = G(st1, 0).units[0];
  hit(st1, G(st1, 1).units[0], a); hit(st1, G(st1, 1).units[1], a);
  const st2 = begin(groups);
  const a2 = G(st2, 0).units[0];
  check('stage reset: fresh K, N, pool, log', a2.mk === 0 && st2.mor.N[1] === 3 && st2.mor.log.length === 0 && st2.mor.aweSum === 0 && st2.mor.cowardOut.size === 0);
}

// 26. 편 전체가 떠나면 그 틱에 결판 — 퇴각 뒤 피격 시간은 없다. 결판 뒤 화면이 더 돌려도(달아나는 연출) 기록·해시·지급 자료는 그대로
{
  const st = begin([own([man({ leader: 1 }), man(), man()]), foe([mon('고블린'), mon('고블린'), mon('고블린')])], { rule: 'field', limit: 90 });
  for (let i = 0; i < 60; i++) B.step(st);   // 서로 다가가 싸우기 시작
  Mo.change(st, 0, -100, 'test', false);
  let n = 0;
  while (!st.mor.gone[0] && n++ < 20) B.step(st);
  check('collapse ends the battle in the same tick', st.mor.gone[0] && st.over && st.end === 'retreat', { over: st.over, end: st.end });
  const r0 = JSON.stringify(B.record(st));
  for (let i = 0; i < 44; i++) B.step(st);   // 결판 뒤 2.2초 (화면의 END_HOLD 만큼)
  check('record frozen after the end', JSON.stringify(B.record(st)) === r0);
}

// 27. 영웅의 발라드가 받치는 동안 외톨이 규칙은 쉰다 (9단계 — 무리마다 마지막 한 명이 물러나 편 전체가 떠나지 않게). 끝나면 다시
{
  const st = begin([own([man({ leader: 1 }), man(), man()]), foe([mon('고블린'), mon('고블린')])]);
  Mo.ult(st, G(st, 0).units[0], 'ballad', { dur: 10 }, 1, 0);
  Mo.change(st, 0, -100, 'test', false);
  hit(st, G(st, 0).units[1], G(st, 1).units[0]); hit(st, G(st, 0).units[2], G(st, 1).units[0]);
  Mo.tick(st);
  check('ballad: lone survivor stays', !G(st, 0).routed && !st.end, { r: G(st, 0).routed, end: st.end, P: st.mor.P[0] });
  st.t = 10.05;
  Mo.tick(st);
  check('ballad over: lone rule again', G(st, 0).routed && st.end === 'retreat', { r: G(st, 0).routed, end: st.end });
}

// 28. 대장 쓰러짐을 결정적이지 않게 (주인 12-10 「애초에 대장이 죽는 걸 그렇게 결정적이지는 않게 — 부관도 그래서 넣었다」). 기본 손잡이 (CAPT_AIDE·CAPT_US·AIDE_FALL·RALLY·ACT·AUX)
{
  Object.keys(PRE_CAPT).forEach((k) => { MOR[k] = JSON.parse(JSON.stringify(MOR_DEF[k])); });
  check('new captain rules: defaults on', MOR.CAPT_AIDE === 0 && MOR.CAPT_US > 0 && MOR.CAPT_US < 1 && MOR.AIDE_FALL > 0 && MOR.AIDE_FALL < 1 && MOR.RALLY[0] > 0 && MOR.ACT === 1 && MOR.AUX > 0, PRE_CAPT);
  const mk = (aide = true) => begin([own([man({ leader: 1, named: '단장' }), aide ? man({ aide: 1, named: '리코' }) : man(), man(), man()]), foe([mon('고블린'), mon('고블린')])]);
  const one = MOR.FALL / 4;   // 보통 단원 한 명 몫 (N 4, 처치 가중 없음)
  // 부관이 서 있으면: 대장 충격 0, 대장 몫 × AIDE_FALL — 편이 잃는 것은 보통 단원 한 명 몫을 넘지 않는다. 소식 줄 「부관 리코가 지휘를 잇는다 (…)」, RALLY 바닥
  let st = mk();
  hit(st, G(st, 0).units[0], G(st, 1).units[0]);
  Mo.flush(st);
  const lostA = r1(60 - st.mor.P[0]);
  check('aide standing: no captain shock', logOf(st, 'capt', 0).length === 0, st.mor.log);
  check('aide standing: captain counts AIDE_FALL of one member', near(-sum(logOf(st, 'down', 0)), r1(one * MOR.AIDE_FALL)) && lostA <= one + 0.11, { lostA, one, log: st.mor.log });
  check('aide standing: foe gain shrinks too', near(sum(logOf(st, 'down', 1)), r1(one * MOR.AIDE_FALL * MOR.GAIN)) && logOf(st, 'capt', 1).length === 0, st.mor.log);
  const line = st.events.find((x) => x.kind === 'mor' && /지휘를 잇는다/.test(x.text));
  check('aide standing: visible line names the lieutenant and the rally', !!line && line.text === `부관 리코가 지휘를 잇는다 (리코가 서 있는 동안 ${MOR.RALLY[1]}초까지 아군 사기 ${MOR.RALLY[0]} 아래로 안 떨어짐)` && line.side === 0 && line.good === true, line && line.text);   // 받침이 서는 줄은 좋은 소식 (초록, 12-10 검토)
  check('aide standing: rally floor pushed', st.mor.floors[0].some((f) => f.v === MOR.RALLY[0] && near(f.until, st.t + MOR.RALLY[1])), st.mor.floors[0]);
  Mo.change(st, 0, -100, 'test', false);
  check('rally: side morale held at the floor', st.mor.P[0] === MOR.RALLY[0], st.mor.P);
  st.t += MOR.RALLY[1] + 0.05;
  Mo.change(st, 0, -100, 'test', false);
  check('rally: floor ends after RALLY[1] s', st.mor.P[0] === 0, st.mor.P);
  // 바닥보다 이미 낮으면: RALLY[2] 0(기본, 12-10 검토)이면 그 값에서 멈추고(올리지 않음), 1 이면 그 값까지 올린다 (대열을 추스름)
  const rl = MOR.RALLY;
  check('rally lift off by default (12-10 review)', !rl[2], rl);
  MOR.RALLY = [rl[0], rl[1], 0];
  st = mk();
  Mo.change(st, 0, -55, 'test', false);
  hit(st, G(st, 0).units[0], G(st, 1).units[0]);
  Mo.flush(st);
  const pLow = st.mor.P[0];
  Mo.change(st, 0, -30, 'test', false);
  MOR.RALLY = rl;
  check('rally below floor (RALLY[2] 0): holds, no lift', st.mor.P[0] === pLow && logOf(st, 'rally').length === 0, { pLow, P: st.mor.P });
  // Q119: 이미 바닥값보다 낮으면 소식 줄은 실제로 막는 값(지금 값)을 적는다 — 「15 아래로」라고 약속하지 않는다
  st = mk();
  Mo.change(st, 0, -40, 'test', false);
  hit(st, G(st, 0).units[0], G(st, 1).units[0]);
  Mo.flush(st);
  const pL = st.mor.P[0], lowLine = st.events.find((x) => x.kind === 'mor' && /지휘를 잇는다/.test(x.text));
  Mo.change(st, 0, -30, 'test', false);
  check('rally below floor: line states the value actually held', pL > 0 && pL < MOR.RALLY[0] && st.mor.P[0] === pL && !!lowLine
    && lowLine.text === `부관 리코가 지휘를 잇는다 (리코가 서 있는 동안 ${MOR.RALLY[1]}초까지 아군 사기 ${Mo.num(pL)} 아래로 안 떨어짐)` && lowLine.good === true, { pL, t: lowLine && lowLine.text });
  // Q119: 대장이 쓰러진 몫으로 이미 0 이면 받침은 아무것도 올리지 않고, 바닥 시계(0.5초)도 그대로 — 부관이 서 있으니 질서 있는 후퇴
  st = mk();
  Mo.change(st, 0, -100, 'test', false);
  const h0 = st.mor.hold[0];
  hit(st, G(st, 0).units[0], G(st, 1).units[0]);
  Mo.flush(st);
  const zLine = st.events.find((x) => x.kind === 'mor' && /지휘를 잇는다/.test(x.text));
  check('rally at zero: line says nothing is held, not good news', !!zLine && zLine.text === '부관 리코가 지휘를 잇는다 (아군 사기는 이미 바닥 — 바닥 버티기는 그대로)' && zLine.good === false, zLine && zLine.text);
  check('rally at zero: zero clock keeps running', st.mor.P[0] === 0 && st.mor.hold[0] === h0 && h0 != null, { P: st.mor.P, hold: st.mor.hold });
  for (let i = 0; i < 11 && !st.over; i++) B.step(st);
  check('rally at zero: side leaves after HOLD (orderly, aide standing)', st.end === 'retreat', st.end);
  MOR.RALLY = [rl[0], rl[1], 1];
  st = mk();
  Mo.change(st, 0, -55, 'test', false);
  hit(st, G(st, 0).units[0], G(st, 1).units[0]);
  Mo.flush(st);
  MOR.RALLY = rl;
  check('rally lift (RALLY[2] 1): up to the floor', st.mor.P[0] === rl[0] && logOf(st, 'rally', 0).length === 1 && logOf(st, 'rally', 0)[0].c === 'rally:리코' && Mo.causeText('rally:리코', 0, 5) === '지휘를 이은 리코가 대열을 추스름', st.mor.log);
  // 대장과 부관이 같은 틱에 쓰러지면: 이을 사람이 없으니 덜 치른 대장 몫을 마저 치르고, 대장 충격은 CAPT × CAPT_US (우리 편)
  st = mk();
  hit(st, G(st, 0).units[0], G(st, 1).units[0]); hit(st, G(st, 0).units[1], G(st, 1).units[0]);
  Mo.flush(st);
  check('capt+aide same tick: captain pays the full member share', near(-sum(logOf(st, 'down', 0)), r1(one * MOR.AIDE_FALL) + r1(one * (1 - MOR.AIDE_FALL)) + r1(one * (1 + MOR.KILLW))) && !G(st, 0).units[0].maf, st.mor.log);
  check('capt+aide same tick: shock CAPT × CAPT_US, no rally', near(-sum(logOf(st, 'capt', 0)), r1(MOR.CAPT[0] * MOR.CAPT_US)) && st.mor.floors[0].length === 0 && !st.events.some((x) => /지휘를 잇는다/.test(x.text)), st.mor.log);
  // 부관 없이: 우리 대장 충격은 CAPT × CAPT_US, 대장 몫은 온전히. 적 대장은 CAPT 그대로
  st = mk(false);
  hit(st, G(st, 0).units[0], G(st, 1).units[0]);
  Mo.flush(st);
  check('no aide: our shock CAPT × CAPT_US, full member share', near(-sum(logOf(st, 'capt', 0)), r1(MOR.CAPT[0] * MOR.CAPT_US)) && near(sum(logOf(st, 'capt', 1)), r1(MOR.CAPT[1] * MOR.CAPT_US)) && near(-sum(logOf(st, 'down', 0)), r1(one)), st.mor.log);
  st = mk(false);
  hit(st, G(st, 1).units[0], G(st, 0).units[0]);
  Mo.flush(st);
  check('foe captain: CAPT unchanged', near(-sum(logOf(st, 'capt', 1)), MOR.CAPT[0]) && near(sum(logOf(st, 'capt', 0)), MOR.CAPT[1]), st.mor.log);
  // 적 부관이 서 있으면: 충격 0 (CAPT_AIDE), 적 대장 몫·적 바닥은 그대로 (AIDE_FALL·RALLY 는 우리 편만)
  st = begin([own([man({ leader: 1 }), man(), man()]), foe([mon('고블린'), mon('고블린', { aide: 1 }), mon('고블린')])]);
  hit(st, G(st, 1).units[0], G(st, 0).units[0]);
  Mo.flush(st);
  check('foe aide: shock 0, full share, no floor', logOf(st, 'capt').length === 0 && near(-sum(logOf(st, 'down', 1)), r1(MOR.FALL / (3 * MOR.FOE_N))) && st.mor.floors[1].length === 0
    && st.events.some((x) => x.text === '적 부관이 지휘를 잇는다'), st.mor.log);
  // 대리 지휘 (ACT): 대장·부관이 쓰러져도 서 있는 단원이 지휘자 — 질서 있는 후퇴. 신병·지원군만 남으면 지휘자 없음
  st = mk();
  hit(st, G(st, 0).units[0], G(st, 1).units[0]); hit(st, G(st, 0).units[1], G(st, 1).units[0]);
  check('acting command: a standing member leads', Mo.commander(st, 0) === true);
  MOR.ACT = 0;
  check('acting command off: no commander', Mo.commander(st, 0) === false);
  MOR.ACT = MOR_DEF.ACT;
  Mo.change(st, 0, -100, 'test', false);
  for (let i = 0; i < 11 && !st.over; i++) B.step(st);
  check('acting command: side collapse is an orderly retreat', st.end === 'retreat', st.end);
  st = begin([own([man({ leader: 1 }), man({ recruit: 1 }), man({ recruit: 1 })]), { side: 0, kind: 'support', name: '마을 병사', units: [man(), man()] }, foe([mon('고블린')])]);
  hit(st, G(st, 0).units[0], G(st, 2).units[0]);
  check('acting command: recruits and support do not lead', Mo.commander(st, 0) === false);
  // 용병단이 먼저 질서 있게 물러난 뒤(외톨이) 남은 지원군이 사기 바닥으로 흩어지면: 우리 끝은 후퇴, 그 지원군 무리만 패주 모양
  st = begin([own([man({ leader: 1 }), man(), man()]), { side: 0, kind: 'support', name: '마을 병사', units: [man(), man(), man()] }, foe([mon('고블린'), mon('고블린')])]);
  Mo.change(st, 0, -30, 'test', false);
  hit(st, G(st, 0).units[1], G(st, 2).units[0]); hit(st, G(st, 0).units[2], G(st, 2).units[0]);
  Mo.tick(st);
  check('company left in order first (lone)', G(st, 0).routed && G(st, 0).morder === true && !G(st, 1).routed, { r: G(st, 0).routed });
  Mo.change(st, 0, -100, 'test', false);
  for (let i = 0; i < 11 && !st.over; i++) B.step(st);
  check('support left behind collapses: end retreat, support routs', st.end === 'retreat' && G(st, 1).routed && G(st, 1).morder === false
    && st.events.some((x) => x.text === '아군 사기 바닥 — 남은 병력 패주 · 용병단은 이미 물러남') && st.mor.key.some((k) => k.k === 'gone' && k.o === 1), { end: st.end, o: G(st, 1).morder });
  // Q119: 그 끝은 고비에 l 로 남고, 막대 아래 글도 「남은 병력 패주」 (끝 코드·해시는 후퇴 그대로)
  check('support left behind: gone key l, caption says 남은 병력 패주', st.mor.key.some((k) => k.k === 'gone' && k.s === 0 && k.o === 1 && k.l === 1) && Mo.recordOf(st).mkey.some((k) => k.l === 1)
    && Mo.caption(st, null, 0, false).text === '아군 사기 바닥 — 남은 병력 패주', Mo.caption(st, null, 0, false));
  // 직속 신병만 남은 판 (단원 모두 쓰러짐): 신병은 질서 있게 물러나고 끝은 후퇴 — 지원군이 없으면 l 없음
  st = begin([own([man({ leader: 1 }), man(), man({ recruit: 1 }), man({ recruit: 1 })]), foe([mon('고블린'), mon('고블린')])]);
  hit(st, G(st, 0).units[0], G(st, 1).units[0]); hit(st, G(st, 0).units[1], G(st, 1).units[0]);
  for (let i = 0; i < 3 && !st.over; i++) B.step(st);
  check('only own recruits left: orderly, end retreat, no l', st.end === 'retreat' && G(st, 0).morder === true && !st.mor.key.some((k) => k.l) && st.events.some((x) => x.text === '철검단 수습들이 물러난다'), { end: st.end });
  // 검수 12-10: 용병단이 질서 있게 물러나 지도 밖으로 나간(fled) 뒤에 남은 지원군이 무너져도 끝은 후퇴 (l) — 시간이 지났다고 패주가 되지 않는다
  st = begin([own([man({ leader: 1 }), man(), man()]), { side: 0, kind: 'support', name: '마을 병사', units: [man(), man(), man()] }, foe([mon('고블린'), mon('고블린')])]);
  Mo.change(st, 0, -30, 'test', false);
  hit(st, G(st, 0).units[1], G(st, 2).units[0]); hit(st, G(st, 0).units[2], G(st, 2).units[0]);
  Mo.tick(st);
  G(st, 0).units[0].fled = true;   // 대장이 걸어서 지도 밖으로 나감 (js/battle.js x < -12)
  Mo.change(st, 0, -100, 'test', false);
  for (let i = 0; i < 11 && !st.over; i++) B.step(st);
  check('company already off the map: support collapse still ends retreat (l)', st.end === 'retreat' && st.mor.key.some((k) => k.k === 'gone' && k.s === 0 && k.o === 1 && k.l === 1), { end: st.end, key: st.mor.key });
  // 같은 꼴에서 지원군이 모두 쓰러져 끝나도 (사기 무너짐 없이) 후퇴 — 두 길이 같은 끝
  st = begin([own([man({ leader: 1 }), man(), man()]), { side: 0, kind: 'support', name: '마을 병사', units: [man(), man()] }, foe([mon('고블린'), mon('고블린')])]);
  Mo.change(st, 0, -30, 'test', false);
  hit(st, G(st, 0).units[1], G(st, 2).units[0]); hit(st, G(st, 0).units[2], G(st, 2).units[0]);
  Mo.tick(st);
  G(st, 0).units[0].fled = true;
  G(st, 1).units.forEach((u) => hit(st, u, G(st, 2).units[0]));
  for (let i = 0; i < 3 && !st.over; i++) B.step(st);
  check('company off the map, support killed: end retreat too', st.end === 'retreat', st.end);
  // 검수 12-10: 바닥 0.5초가 차는 틱에 신병이 물러나 남은 무리가 없으면 「남은 병력 패주」(l)가 아니다 — 그냥 후퇴
  st = begin([own([man({ leader: 1 }), man(), man({ recruit: 1 }), man({ recruit: 1 })]), foe([mon('고블린'), mon('고블린')])]);
  Mo.change(st, 0, -100, 'test', false);
  hit(st, G(st, 0).units[0], G(st, 1).units[0]); hit(st, G(st, 0).units[1], G(st, 1).units[0]);
  st.t = st.mor.hold[0] + MOR.HOLD;
  Mo.tick(st);
  check('recruits leave on the tick the hold matures: retreat, no l, plain line', st.end === 'retreat' && !st.mor.key.some((k) => k.l)
    && st.events.some((x) => x.text === '아군 사기 바닥 — 아군 후퇴!') && !st.events.some((x) => /남은 병력 패주/.test(x.text)), { end: st.end, key: st.mor.key });
  // 검수 12-10: 버티는 의뢰가 시간 끝으로 이긴 판 — 겁 없는 적이라도 머리띠는 「무너짐」이 아니다 (foeHow 'left' → 후퇴)
  const tank = () => man({ st: { hp: KILL, atk: 1, def: 0 } });
  st = begin([own([tank(), tank()]), foe([mon('해골 병사', { st: { hp: KILL, atk: 1, def: 0 } }), mon('고블린', { st: { hp: KILL, atk: 1, def: 0 } })])], { rule: 'hold', limit: 2 });
  for (let i = 0; i < 200 && !st.over; i++) B.step(st);
  check('hold won on time vs fearless: foeHow left, not fall', st.over && st.winner === 0 && st.end === 'time' && Mo.foeHow(st) === 'left', { over: st.over, w: st.winner, end: st.end, how: Mo.foeHow(st) });
  // AUX: 우리 지원군·마을 병사가 용병단(단원·신병)보다 무거우면 그들의 쓰러짐은 × min(1, AUX × 용병단 무게 ÷ 지원군 무게) — N 의 몫은 그대로, 신병은 그대로
  const sup = (n) => ({ side: 0, kind: 'support', name: '마을 병사', units: Array.from({ length: n }, () => man()) });
  st = begin([own([man({ leader: 1 }), man({ recruit: 1 }), man({ recruit: 1 })]), sup(8), foe([mon('고블린')])]);
  const N0 = 1 + 10 * MOR.W_SUPPORT, Wown = 1 + 2 * MOR.W_SUPPORT, Wsup = 8 * MOR.W_SUPPORT, ax = Math.min(1, MOR.AUX * Wown / Wsup);
  check('aux: N keeps W_SUPPORT, weights recorded', st.mor.N[0] === N0 && st.mor.Wown === Wown && st.mor.Wsup === Wsup && ax < 1, { N: st.mor.N, Wown: st.mor.Wown, Wsup: st.mor.Wsup });
  hit(st, G(st, 1).units[1], null);
  hit(st, G(st, 0).units[1], null);
  const dl = logOf(st, 'down', 0);
  check('aux: heavy support fall × ratio, recruit fall as before', dl.length === 2 && near(-dl[0].d, r1(MOR.FALL * MOR.W_SUPPORT / N0 * ax)) && near(-dl[1].d, r1(MOR.FALL * MOR.W_SUPPORT / N0)), dl);
  // 용병단이 더 무거우면 그대로
  st = begin([own([man({ leader: 1 }), man(), man(), man()]), sup(4), foe([mon('고블린')])]);
  hit(st, G(st, 1).units[0], null);
  check('aux: light support falls as before', near(-sum(logOf(st, 'down', 0)), r1(MOR.FALL * MOR.W_SUPPORT / (4 + 4 * MOR.W_SUPPORT))), st.mor.log);
  // 1인 본대 + 신병 2 + 지원군 8: 지원군이 모두 쓰러져도 우리 편 손실은 용병단 몫 안 (12-10 앞 AUX 0 은 그 두 배 남짓)
  st = begin([own([man({ leader: 1 }), man({ recruit: 1 }), man({ recruit: 1 })]), sup(8), foe([mon('고블린')])]);
  G(st, 1).units.forEach((u) => hit(st, u, null));
  const pAux = st.mor.P[0];
  MOR.AUX = 0;
  st = begin([own([man({ leader: 1 }), man({ recruit: 1 }), man({ recruit: 1 })]), sup(8), foe([mon('고블린')])]);
  G(st, 1).units.forEach((u) => hit(st, u, null));
  MOR.AUX = MOR_DEF.AUX;
  check('aux: support wiped costs far less (AUX 0 → old drain)', pAux > 0 && pAux >= st.mor.P[0] + 20, { pAux, off: st.mor.P[0] });
  // ── 12-10 검토 고침 ──
  // 학살자 몫도 AIDE_FALL: 부관이 서 있으면 처치를 쌓은 대장도 같은 처지의 보통 단원이 쓰러진 것의 AIDE_FALL 배 (글 「대장이 쓰러진 몫도 절반만」)
  st = mk();
  G(st, 0).units[0].mk = 3;
  hit(st, G(st, 0).units[0], G(st, 1).units[0]);
  Mo.flush(st);
  const capLost = r1(60 - st.mor.P[0]);
  check('aide standing: slayer share × AIDE_FALL', near(-sum(logOf(st, 'slayer', 0)), r1(MOR.SLAYER * 3 * MOR.AIDE_FALL)) && near(sum(logOf(st, 'slayer', 1)), r1(MOR.SLAYER * 3 * MOR.AIDE_FALL)), st.mor.log);
  st = mk();
  G(st, 0).units[2].mk = 3;
  hit(st, G(st, 0).units[2], G(st, 1).units[0]);
  const memLost = r1(60 - st.mor.P[0]);
  check('aide standing: slayer captain costs AIDE_FALL of the same member', near(capLost, r1(memLost * MOR.AIDE_FALL)) || Math.abs(capLost - memLost * MOR.AIDE_FALL) < 0.25, { capLost, memLost });
  // 같은 틱에 부관도 쓰러지면 덜 치른 학살자 몫·쓰러짐 몫을 마저 치른다 — 기록 덧붙임(k·as·al)도 그대로
  st = mk();
  G(st, 0).units[0].mk = 3;
  hit(st, G(st, 0).units[0], G(st, 1).units[0]); hit(st, G(st, 0).units[1], G(st, 1).units[0]);
  Mo.flush(st);
  check('capt+aide same tick: full slayer share', Math.abs(-sum(logOf(st, 'slayer', 0)) - MOR.SLAYER * 3) < 0.25 && logOf(st, 'slayer', 0).length === 2, st.mor.log);   // 두 번에 나눠 0.1 단위로 반올림
  check('capt+aide same tick: remainder keeps the record extras', logOf(st, 'down:단장', 0).length === 2 && logOf(st, 'down:단장', 0).every((x) => x.k === 0 && x.as === 1 && x.al === 1), logOf(st, 'down:단장', 0));
  // 의리: CAPT_US 로 줄인 충격에서 한 명마다 −1 (특성 글 그대로)
  const loyalShock = (n) => {
    const s2 = mk(false);
    for (let i = 0; i < n; i++) G(s2, 0).units[1 + i].mtag.loyal = 1;
    hit(s2, G(s2, 0).units[0], G(s2, 1).units[0]);
    Mo.flush(s2);
    return -sum(logOf(s2, 'capt', 0));
  };
  const l0 = loyalShock(0), l1 = loyalShock(1), l2 = loyalShock(2);
  check('loyal: −1 per member after CAPT_US', near(l0, r1(MOR.CAPT[0] * MOR.CAPT_US)) && near(l0 - l1, 1) && near(l1 - l2, 1), { l0, l1, l2 });
  // 받침은 이은 사람이 쓰러지면 끝난다
  st = mk();
  hit(st, G(st, 0).units[0], G(st, 1).units[0]);
  Mo.flush(st);
  hit(st, G(st, 0).units[1], G(st, 1).units[0]);
  Mo.change(st, 0, -100, 'test', false);
  check('rally floor ends when the successor falls', st.mor.P[0] === 0, st.mor.P);
  // 지휘를 잇는 기술(오스윈)이 이으면 받침의 원인 글은 그 이름 (부관이라 부르지 않는다)
  {
    const HERO_P = R('HERO_P'), succ = Object.values(HERO_P).find((p) => p && p.succeed);
    const rl2 = MOR.RALLY;
    MOR.RALLY = [rl2[0], rl2[1], 1];
    st = begin([own([man({ leader: 1 }), man({ aide: 1, named: '리코' }), man({ named: '오스윈', p: [succ] }), man()]), foe([mon('고블린'), mon('고블린')])]);
    Mo.change(st, 0, -55, 'test', false);
    hit(st, G(st, 0).units[0], G(st, 1).units[0]);
    Mo.flush(st);
    MOR.RALLY = rl2;
    const rlog = logOf(st, 'rally', 0);
    check('heir rally: cause names the heir', rlog.length === 1 && Mo.causeText(rlog[0].c, 0, rlog[0].d) === '지휘를 이은 오스윈이 대열을 추스름'
      && st.events.some((x) => /^오스윈이 지휘를 잇는다/.test(x.text)), { rlog, ev: st.events.map((x) => x.text) });
  }
  // 끝 이름이 지원군 유무로 갈리지 않는다: 1인 본대 + 신병 2 — 대장이 쓰러져 신병이 질서 있게 물러난 뒤 남은 편이 무너지면 지원군이 있어도 후퇴
  const endOf = (withSup) => {
    const s2 = begin([own([man({ leader: 1 }), man({ recruit: 1 }), man({ recruit: 1 })]), ...(withSup ? [{ side: 0, kind: 'support', name: '마을 병사', units: [man(), man(), man()] }] : []), foe([mon('고블린')])]);
    hit(s2, G(s2, 0).units[0], G(s2, withSup ? 2 : 1).units[0]);
    B.step(s2);
    Mo.change(s2, 0, -100, 'test', false);
    for (let i = 0; i < 12 && !s2.over && !s2.end; i++) B.step(s2);
    return s2.end;
  };
  const e0 = endOf(false), e1 = endOf(true);
  check('recruits withdrew in order: end retreat with or without support', e0 === 'retreat' && e1 === 'retreat', { e0, e1 });
  Object.keys(PRE_CAPT).forEach((k) => { MOR[k] = JSON.parse(JSON.stringify(PRE_CAPT[k])); });
}

// 29. 겁 없는 적만 있는 판의 보고서 (Q111): 기록에 편마다 저장고 표시(pool), 「사기 흐름」은 가짜 「적 60 → 60」 대신 「적 겁 없음」. pool 이 없는 옛 기록은 짐작하지 않는다
{
  const st = begin([own([man({ leader: 1 }), man(), man()]), foe([mon('해골 병사'), mon('해골 병사')])]);
  Mo.change(st, 0, -20, 'test', false);
  const rec = Mo.recordOf(st);
  check('record pool: fearless foe → [1, 0]', JSON.stringify(rec.pool) === '[1,0]', rec.pool);
  const st2 = begin([own([man({ leader: 1 }), man()]), foe([mon('고블린')])]);
  check('record pool: normal foe → [1, 1]', JSON.stringify(Mo.recordOf(st2).pool) === '[1,1]');
  const morRec = R('Game').morRec.call({}, { mr: 1, mor: rec.mor, m0: rec.m0, mlog: [], mkey: [], how: null, wd: [], pool: rec.pool });
  check('muster.morRec passes pool', JSON.stringify(morRec.pool) === '[1,0]' && !('pool' in R('Game').morRec.call({}, { mr: 1, mor: [1, 1] })), morRec);
  // 보고서 줄 (js/ui.js morFlow 를 그대로 떼어 돌린다 — ui.js 는 화면 없이 읽지 않으므로)
  const src = require('fs').readFileSync(require('path').join(__dirname, '../../js/ui.js'), 'utf8').replace(/\r\n/g, '\n');
  const a = src.indexOf('  const morSec = '), b = src.indexOf('\n', a), f0 = src.indexOf('  function morFlow(M) {'), f1 = src.indexOf('\n  }\n', f0);
  const morFlow = new Function('Morale', `${src.slice(a, b)}\n${src.slice(f0, f1 + 4)}\nreturn morFlow;`)(Mo);
  const M = { mor: rec.mor, m0: rec.m0, mkey: [], pool: rec.pool };
  check('report flow: fearless foe shows 겁 없음, no fake 60', morFlow(M) === '사기 흐름: 시작 아군 60 → 끝 아군 40 · 적 겁 없음', morFlow(M));
  check('report flow: old record without pool unchanged', morFlow({ mor: [40, 60], m0: [60, 60], mkey: [] }) === '사기 흐름: 시작 아군 60 · 적 60 → 끝 아군 40 · 적 60', morFlow({ mor: [40, 60], m0: [60, 60], mkey: [] }));
  check('report flow: both pools', morFlow({ mor: [40, 12], m0: [60, 63], mkey: [], pool: [1, 1] }) === '사기 흐름: 시작 아군 60 · 적 63 → 끝 아군 40 · 적 12');
  // Q119: 용병단이 먼저 물러난 뒤 남은 지원군이 패주한 끝(l) — 흐름·까닭 줄·전투 결과 줄이 소식 줄 「남은 병력 패주」와 같게. 신병만·지원군만 남은 대참패를 가른다
  const gl = [{ t: 9, s: 0, k: 'gone', o: 1, l: 1 }];
  check('report flow: l → 남은 병력 패주', morFlow({ mor: [0, 30], m0: [60, 60], mkey: gl, pool: [1, 1] }) === '사기 흐름: 시작 아군 60 · 적 60 → 끝 아군 0 · 적 30 (9초 아군 남은 병력 패주)', morFlow({ mor: [0, 30], m0: [60, 60], mkey: gl, pool: [1, 1] }));
  const r0 = src.indexOf('  function morReason('), r1x = src.indexOf('\n  }\n', r0), c0 = src.indexOf('  const morCauseText = '), c1 = src.indexOf('\n', src.indexOf('  const morCause = ', c0));
  const v0 = src.indexOf('  function morVsMood('), v1 = src.indexOf('\n  }\n', v0);
  const [morReason, morVsMood] = new Function('Morale', `${src.slice(a, b)}\n${src.slice(c0, c1)}\n${src.slice(r0, r1x + 4)}\n${src.slice(v0, v1 + 4)}\nreturn [morReason, morVsMood];`)(Mo);
  const base = { end: 'retreat', how: null, mlog: [], mor: [0, 30], t: 12 };
  check('report reason: company left first, support routed', morReason({ ...base, mkey: gl }, false, false) === '용병단은 먼저 질서 있게 물러났고, 남은 지원 부대는 사기가 바닥나 달아났습니다 (12초).', morReason({ ...base, mkey: gl }, false, false));
  check('report reason: only own recruits withdrew (disaster)', morReason({ ...base, mkey: [] }, false, true) === '단원이 모두 쓰러지고 빈자리를 채운 수습이 질서 있게 물러났습니다 (12초).', morReason({ ...base, mkey: [] }, false, true));
  check('report reason: recruits withdrew, then support routed (disaster)', morReason({ ...base, mkey: gl }, false, true) === '단원이 모두 쓰러지고 빈자리를 채운 수습이 질서 있게 물러났습니다 · 남은 지원 부대는 사기가 바닥나 달아났습니다 (12초).');
  check('report reason: only support left, routed (disaster)', morReason({ ...base, end: 'rout', mkey: [{ t: 9, s: 0, k: 'gone', o: 0 }] }, false, true) === '단원이 모두 쓰러지고 지휘할 사람 없는 지원 부대가 달아났습니다 (12초).');
  check('report reason: plain retreat unchanged', morReason({ ...base, mkey: [{ t: 9, s: 0, k: 'gone', o: 1 }] }, false, false) === '아군 사기가 바닥나 질서 있게 물러났습니다 (12초).');
  check('report result line: l → 질서 있게 후퇴(남은 지원 부대는 패주)', morVsMood({ ...base, mkey: gl }, { members: [] }) === '전투 결과: 질서 있게 후퇴(남은 지원 부대는 패주)' && morVsMood({ ...base, mkey: [] }, { members: [] }) === '전투 결과: 질서 있게 후퇴');
  // C38: 실제 결과 창의 표시 경로를 DOM 없는 작은 노드로 실행한다. 입력은 화면 검수에서 얻은 픽스처다.
  const head0 = src.indexOf('  function battleHeadLine(');
  const head1 = src.indexOf('\n  }\n', head0);
  const report0 = src.indexOf('  function morOf(');
  const report1 = src.indexOf('\n  }\n', src.indexOf('  function missionReport(', report0));
  // Keep element children separate from text, as reportGist checks childElementCount.
  function el(tag, attrs = {}, ...children) {
    const nodes = [];
    const classes = new Set((attrs.class || '').split(/\s+/).filter(Boolean));
    const node = {
      tag, attrs, style: {}, parentNode: null,
      classList: {
        contains: k => classes.has(k),
        add(...keys) { keys.forEach(k => classes.add(k)); attrs.class = [...classes].join(' '); },
        remove(...keys) { keys.forEach(k => classes.delete(k)); attrs.class = [...classes].join(' '); },
      },
      get children() { return nodes.filter(n => typeof n !== 'string'); },
      get childElementCount() { return this.children.length; },
      get textContent() { return nodes.map(n => typeof n === 'string' ? n : n.textContent).join(''); },
      set textContent(value) {
        for (const child of this.children) child.remove();
        nodes.length = 0;
        nodes.push(String(value));
      },
      append(...items) {
        for (const child of items) {
          if (typeof child !== 'object') { nodes.push(String(child)); continue; }
          child.remove();
          child.parentNode = this;
          nodes.push(child);
        }
      },
      remove() {
        if (this.parentNode) this.parentNode.detach(this);
      },
      detach(child) {
        nodes.splice(nodes.indexOf(child), 1);
        child.parentNode = null;
      },
    };
    if (attrs.text != null) node.textContent = attrs.text;
    node.append(...children.flat().filter(c => c != null && c !== false));
    return node;
  }
  const usable = src.split('\n').find(line => line.startsWith('  const turnUsable ='));
  if (!usable) throw new Error('UI turnUsable helper not found');
  const render = new Function('env', `
    const { Morale, josa, el, PROVINCES, FACTIONS, turnNow, effectLines, icon, signedGold, signed } = env;
    ${usable}
    ${src.slice(head0, head1 + 4)}
    ${src.slice(report0, report1 + 4)}
    return missionReport;
  `)({
    Morale: Mo, josa: R('josa'), el,
    PROVINCES: R('PROVINCES'), FACTIONS: R('FACTIONS'),
    turnNow: () => null, effectLines: () => [], icon: () => null, signedGold: String, signed: String,
  });
  const report = (battle) => render({
    battle, outcome: 'fail', quest: { title: '회담장 경호', province: 'royal', issuer: 'crown' },
    members: [], ext: [], notes: [], gold: 0, rep: 0,
  }, {});
  const texts = (panel) => panel.children.map((x) => x?.attrs?.text).filter(Boolean);
  const chronology = (panel) => panel.children.filter((x) => x?.attrs?.class?.split(' ').includes('report-chronology')).map((x) => x.attrs.text);
  const sameLines = (name, actual, expected) => check(name, JSON.stringify(actual) === JSON.stringify(expected), actual);

  const d8 = {
    mr: 1, end: 'retreat', t: 12.45, mor: [0, 59],
    mlog: [{ s: 0, t: 10.60, d: -19.2, c: 'down:볼드' }, { s: 0, t: 10.50, d: -12.5, c: 'down:바렌' }],
    successions: [{ s: 0, t: 10.55, role: 'acting', name: '볼드' }],
  };
  const d8Panel = report(d8);
  const gist = d8Panel.children.find(n => n.classList.contains('battle-gist'));
  check('C80 report summary: attached chips and unavailable replay count',
    gist?.parentNode === d8Panel && gist.children.every(n => n.parentNode === gist) &&
    gist.textContent.includes('전열 붕괴') && gist.textContent.includes('쓰러짐 아군 0 · 적 —'));

  sameLines('C38 D8 report fixture: sorted exact chronology', chronology(d8Panel), [
    '10.50초 · 바렌 쓰러짐', '10.55초 · 대리 부관 볼드가 지휘를 이어받았습니다.', '10.60초 · 볼드 쓰러짐', '12.45초 · 아군 후퇴',
  ]);
  const d8Text = texts(d8Panel);
  check('C38 D8 report fixture: header and turning points use exact time',
    d8Text.some((s) => s.startsWith('전투 12.45초')) &&
    d8Text.some((s) => s.startsWith('사기 전환점:') && s.includes('10.50초') && s.includes('10.60초')), d8Text);

  // 시드 2 결과의 표시 픽스처. 전투 재실행이 아니다.
  const control = {
    ...d8, t: undefined,
    mlog: [{ s: 0, t: 6.50, d: -9, c: 'down:바렌' }, { s: 0, d: -1, c: 'down:이름 없음' }],
    successions: [{ s: 0, t: 6.55, role: 'acting', name: '모건' }, { s: 0, role: 'aide', name: '시각 없음' }],
  };
  sameLines('C38 control fixture: 6.50 then 6.55, omit untimed events', chronology(report(control)), [
    '6.50초 · 바렌 쓰러짐', '6.55초 · 대리 부관 모건이 지휘를 이어받았습니다.',
  ]);

  const legacy = { ...d8 };
  delete legacy.successions;
  const legacyPanel = report(legacy);
  sameLines('C38 legacy result: no chronology without stored succession', chronology(legacyPanel), []);
  check('C38 legacy result: original integer times', texts(legacyPanel).some((s) => s.startsWith('전투 12초')) &&
    texts(legacyPanel).some((s) => s.startsWith('사기 전환점:') && s.includes('11초')), texts(legacyPanel));
}

// 30. 기본 켬 (주인 12-10): 덮어쓰기 없는 맥락은 ON 1 — 새 편성에 mr. MOR_KNOBS { ON: 0 }·{ on: 0 } (bot.js {"on":0}, 브라우저 window.MOR_KNOBS) 은 옛 규칙 (끈 판도 계속 시험)
{
  const boot = (pre) => { const c = { localStorage: ctx.localStorage, console, Math }; vm.createContext(c); makeScript(['battle.js'], pre).runInContext(c); return c; };
  const bare = PRELUDE.replace('var MOR_KNOBS = { ON: 1 };\n', '');
  const d = boot(bare), off = boot(`var MOR_KNOBS = { ON: 0 };\n${bare}`), off2 = boot(`var MOR_KNOBS = { on: 0 };\n${bare}`);
  const onOf = (c) => vm.runInContext('[Stats.MOR.ON, Morale.on()]', c);
  check('default: morale on (owner 12-10)', JSON.stringify(onOf(d)) === '[1,true]', onOf(d));
  check('MOR_KNOBS { ON: 0 } turns it off', JSON.stringify(onOf(off)) === '[0,false]' && JSON.stringify(onOf(off2)) === '[0,false]', [onOf(off), onOf(off2)]);
  // 새 편성: 켬이면 morPrep 가 mr 을 붙이고, 끔이면 편성 그대로
  const sp = () => ({ bm: 1, groups: [own([man({ leader: 1 }), man()]), foe([mon('고블린')])] });
  const pd = vm.runInContext('Game', d).morPrep.call(vm.runInContext('Game', d), sp()), po = vm.runInContext('Game', off).morPrep.call(vm.runInContext('Game', off), sp());
  check('default muster gets mr, off muster does not', pd.mr === 1 && !!pd.mor && po.mr === undefined && po.mor === undefined, { d: pd.mr, o: po.mr });
}

// ───────── 봇 게임의 실제 편성·보고서 (--bot) ─────────
if (process.argv.includes('--bot')) {
  Object.keys(MOR_DEF).forEach((k) => { MOR[k] = MOR_DEF[k]; });
  let specs = 0, reps = 0, rollOk = 0, rollNull = 0, rollLead = 0;
  let flagBad = 0, flagN = 0;
  // 겁 없음 표식이 명단과 맞는가 (D38): 보스·지정 언데드/슬라임만 fl, 사천왕 간부·이름 있는 장수·우리 편은 아님, fl 이면 무게 0
  const flagCheck = (spec) => spec.groups.forEach((g) => g.units.forEach((u) => {
    flagN++;
    const want = g.side === 1 && !!(u.boss || (u.mon && Mo.FEARLESS.has(u.mon)));
    if (!!u.fl !== want || (u.fl && u.mw !== undefined && u.mw !== 0) || (u.king != null && !u.mon) || (g.side === 0 && u.fl)) flagBad++;
  }));
  run(3, 160, 'all', {
    script, resolve: 'battle', shadow: false,
    onBattleOffer(c, units, spec) {
      if (!spec || !spec.mr) return;
      flagCheck(spec);
      if (specs >= 24) return;
      specs++;
      roundTrip(spec, `bot spec ${specs}`);
      const old = JSON.parse(JSON.stringify(spec)); delete old.mr; delete old.mor;
      roundTrip(old, `bot old spec ${specs}`);
    },
  });
  run(4, 120, 'all', {
    script, resolve: 'roll', shadow: false,
    onReport(report) {
      if (reps >= 16 || !report.mr || report.battle) return;
      reps++;
      const rep = JSON.parse(JSON.stringify(report));
      const m = B.rollMor(rep);
      const want = rep.outcome === 'great' || rep.outcome === 'success';
      if (m) { rollOk++; check(`rollMor ${reps}: winner matches outcome`, (m.winner === 0) === want, { o: rep.outcome, w: m.winner }); }
      else rollNull++;
      check(`rollMor ${reps}: cached`, B.rollMor(rep) === m || (m === null && rep.replayMor === false));
      // 12-10 검토: 사기 규칙 굴림 판의 재생도 실제 용병대장(leader)을 안다 (대장 충격·부관 승계·본대). 옛 규칙 보고서(mr 없음)의 재생은 그대로
      const hasL = (report.companies || []).some((c) => c.own && (c.members || []).some((x) => x.leader));
      if (hasL) {
        rollLead++;
        const pl = B.plan(JSON.parse(JSON.stringify(report))), old = JSON.parse(JSON.stringify(report));
        delete old.mr;
        check(`roll plan ${reps}: own captain is leader`, pl.some((g) => g.side === 0 && g.units.some((u) => u.leader)) && !B.plan(old).some((g) => g.units.some((u) => u.leader)));
      }
    },
  });
  check('bot: fearless flags match the roster', flagN > 0 && flagBad === 0, { flagN, flagBad });

  // 옛 기록 (사기 규칙 전 — MOR_ON=0 으로 싸운 실제 보고서): 사기 규칙을 켠 지금 코드로 다시 돌려도 ver·tab·hash 가 같고 사기 덧붙임이 없다
  const oldScript = makeScript(['battle.js'], PRELUDE.replace('var MOR_KNOBS = { ON: 1 };', 'var MOR_KNOBS = { ON: 0 };'));
  const olds = [];
  run(5, 120, 'all', { script: oldScript, resolve: 'battle', shadow: false,
    onReport(r) { if (r.battle && r.battle.spec && olds.length < 30) olds.push(JSON.parse(JSON.stringify({ spec: r.battle.spec, ver: r.battle.ver, tab: r.battle.tab, hash: r.battle.hash, mr: r.battle.mr }))); } });
  // 다시 돌리기는 게임을 연 맥락(사기 규칙을 켠 판)에서 — 화면의 Battle.play 와 같다 (게임을 열지 않은 맨 맥락은 표 지문 tab 이 처음부터 다르다: 사기와 무관)
  let oldOk = 0;
  run(5, 2, 'all', { script, resolve: 'battle', shadow: false,
    onDay(G, c) {
      if (G.state.day !== 2) return;
      olds.forEach((o, i) => {
        const rec = c.Battle.run(JSON.parse(JSON.stringify(o.spec)));
        const ok = !o.spec.mr && o.mr === undefined && rec.ver === o.ver && rec.tab === o.tab && rec.hash === o.hash && rec.mr === undefined && rec.wd === undefined;
        if (ok) oldOk++; else check(`old record ${i} replays with old rules`, false, { ver: [rec.ver, o.ver], tab: [rec.tab, o.tab], hash: [rec.hash, o.hash] });
      });
    } });
  check('old records: replayed byte for byte', olds.length > 0 && oldOk === olds.length, { n: olds.length, ok: oldOk });

  // 출격 중 저장한 옛 게임: 떠날 때 굳힌 편성에 사기 정보가 없다(옛 판). 저장 왕복(JSON) 뒤 귀환하면 사기 규칙으로 싸우고, 그 보고서는 다시 돌려도 같은 해시
  const strip = (sp) => { delete sp.mr; delete sp.mor; sp.groups.forEach((g) => g.units.forEach((u) => { delete u.fl; delete u.mw; delete u.mt; })); };
  const tagged = new Set();
  let late = 0, lateOk = 0;
  run(6, 140, 'all', { script, resolve: 'battle', shadow: false,
    onDay(G) {
      const s = G.state;
      let touched = false;
      s.missions.forEach((m) => {
        if (!m.spec || !m.spec.mr || tagged.has(m.contract.id) || m.id % 2) return;
        strip(m.spec);
        if (m.spec.kings) m.spec.kings.duels.forEach((d) => strip(d.spec));
        tagged.add(m.contract.id); touched = true;
      });
      if (touched) s.missions = JSON.parse(JSON.stringify(s.missions));   // 저장 → 불러오기 (출격 기록은 저장 글에서 다시 만들어진다)
    },
    onReport(r) {
      if (!r.quest || !tagged.has(r.quest.id) || !r.battle) return;
      late++;
      const b = JSON.parse(JSON.stringify(r.battle));
      const rec = B.run(b.spec);
      if (b.mr === 1 && b.spec.mr === 1 && rec.hash === b.hash && JSON.stringify(rec.wd) === JSON.stringify(b.wd)) lateOk++;
      else check(`saved-in-sortie report ${r.quest.id}`, false, { mr: b.mr, h: [rec.hash, b.hash] });
    } });
  check('saved during sortie: fought with morale rules and replays', late > 0 && lateOk === late, { late, lateOk });

  // 다단계 (최종 결전 사천왕: 각개 전투 → 토벌전): 단계마다 사기 규칙·새 시작값, 단계마다 다시 돌려도 같은 해시.
  //  결전에 닿는 첫 봇 시드를 쓴다 (12-10 대장 규칙 전에는 시드 2가 260일 안에 닿았다 — 사기 손잡이가 바뀌면 게임 흐름도 바뀐다)
  const paceScript = makeScript(['battle.js'], `var PACE_KNOBS = {"on":true};\n${PRELUDE}`);
  let stages = 0, stageOk = 0;
  for (const sd of [2, 1, 3, 4, 5, 6, 7, 8]) if (!stages) run(sd, 300, 'all', { script: paceScript, resolve: 'battle', shadow: false,
    onReport(r) {
      if (!r.final || !r.final.duels) return;
      const parts = r.final.duels.concat(r.final.raid ? [r.final.raid] : []);
      parts.forEach((d) => {
        stages++;
        const sp = JSON.parse(JSON.stringify(d.spec)), rec = B.run(sp);
        const st0 = B.begin(JSON.parse(JSON.stringify(d.spec)));
        if (d.mr === 1 && sp.mr === 1 && rec.hash === d.hash && JSON.stringify(d.m0) === JSON.stringify(sp.mor.s) && st0.mor.log.length === 0 && st0.units.every((u) => !u.mk)) stageOk++;
        else check(`kings stage ${d.slot != null ? d.slot : 'raid'}`, false, { mr: d.mr, h: [rec.hash, d.hash], m0: d.m0, s: sp.mor && sp.mor.s });
      });
    } });
  check('kings stages: each stage its own morale battle', stages > 0 && stageOk === stages, { stages, stageOk });
  console.log(`bot: ${olds.length} old records, ${late} saved-in-sortie reports, ${stages} kings stages`);

  check('bot: saw morale specs', specs > 0, specs);
  check('bot: saw roll reports', reps > 0, reps);
  check('bot: roll reports with a captain', rollLead > 0, rollLead);
  console.log(`bot: ${specs} specs round-tripped, ${reps} roll reports (replay ${rollOk}, old view ${rollNull})`);
}

console.log(`morale tests: ${pass} passed, ${fail} failed`);
if (fail) process.exitCode = 1;
