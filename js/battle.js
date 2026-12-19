// 실시간 집단 전투
// 용병대장 1 + 부관 1 + 대원 3으로 이루어진 부대(5인 용병대, 2026-12-02)가 양쪽 최대 3개씩(3vs3) 전장에서 스스로 판단해 싸운다.
// 의뢰의 결과(대성공/성공/실패/대실패)는 판정에서 정해지고, 전투는 시드를 바꿔 가며 실제로
// 시뮬레이션해 그 결과가 나오는 판을 찾아 재생한다. 연출을 위해 짜 맞춘 각본은 없다.
// 능력치 전투(run): 출격 때 굳힌 편성(spec, js/muster.js)의 체력·공격·방어로 한 판을 그대로 돌려 기록을 낸다.
// 기본(Game.RESOLVE 'roll')에서는 그림자로만 쓴다 — 화면의 전투와 의뢰 결과는 위의 옛 방식 그대로다 (docs/plans/battle_stats/stage01_notes.md).
// 전투 모드('battle')에서는 이 전투가 결과를 정하고, 화면은 같은 편성으로 같은 판을 재생한다 (stage3_notes.md).
'use strict';

const Battle = (() => {
  // 근접 공격의 연출 갈래 (그림만 — 전투 계산과 무관): 찌르기는 곧은 줄, 내려치기는 위에서 아래로 + 바닥 먼지, 나머지는 초승달 베기.
  // 스킬에 fx 가 있으면 그대로, 없으면 이름으로 고른다.
  const THRUST_RE = /찌르기|랜스|기마 돌격|암살|뒤치기|기습/;
  const SMASH_RE = /망치|철퇴|강타|주먹|도끼/;   // 방패 치기(일반 전사 기본기)는 칼을 든 그림이라 베기 그대로
  function meleeStyle(sk) {
    if (sk.fx) return sk.fx;
    return THRUST_RE.test(sk.name) ? 'thrust' : SMASH_RE.test(sk.name) ? 'smash' : 'slash';
  }
  const W = 320, H = 180;
  const TOP = 80, BOTTOM = 170;      // 전장의 위·아래 경계 (유닛 발 위치). 유닛은 발 위로 약 32 단위 높이로 그려진다
  // 몸집: 캐릭터를 약 32(높이)×16(너비) 논리 단위(화면 64px 안팎)로 그리므로 서로 이만큼 떨어져 선다.
  // 깊이(세로)로 10만 떨어지면 몸의 2/3가 겹쳐 한 덩어리로 보이므로, 같은 편은 깊이로 넉넉히 벌리고 엇갈려 선다.
  const SEP_X = 18, SEP_Y = 18;      // 같은 편끼리 최소 간격 (가로·깊이)
  const SEP_FOE_X = 13, SEP_FOE_Y = 16; // 맞붙은 적과의 최소 간격 (근접 사거리보다 짧아야 한다)
  const spacingX = (g,same) => g.dense ? (same ? 10 : 9) : same ? SEP_X : SEP_FOE_X;
  const spacingY = (g,same) => g.dense ? 9 : same ? SEP_Y : SEP_FOE_Y;
  const BODY = 6;                    // 근접 공격이 닿는 거리에 더하는 몸 폭
  const DEPTH = 0.6;                 // 근접 거리에서 깊이(세로) 차이를 덜 센다: 비스듬히 위·아래에서 붙어도 닿는다
  // 근접 교전 자리: 목표 앞(정면)과 비스듬히 위·아래, 큰 적은 뒤쪽 위·아래까지. [가로(공격자 쪽으로), 깊이]
  // 모두 사거리(11+BODY, 깊이 DEPTH 배) 안쪽이라 자리에 서면 바로 칠 수 있다.
  const MELEE_SLOTS = [[15, 0], [12, -18], [12, 18], [-12, -18], [-12, 18]];
  const EDGE = 14;                   // 싸우는 유닛이 화면 가장자리에 반쯤 잘려 서지 않게 (몸 폭의 절반 남짓)
  // 큰 괴물(우두머리는 시트를 1.5배로, 코드 생성 도트는 5·7배로 그린다)은 날개·몸통이 95~140px 이라 그만큼 더 안쪽에 선다:
  // scale 2 → 34, scale 3 → 44 (몸 폭 절반 ≈ 70px). 그림 폭이 남는 만큼은 그리는 쪽이 화면 안으로 당긴다 (screenX).
  const EDGE_BIG = 2.5;
  // 한 목표에 동시에 붙는 근접 공격자 수와 쓸 수 있는 자리 수. 보통은 앞 세 자리 중 둘만 차서 대열이 엉키지 않는다.
  // 넘치는 공격자는 다른 적을 찾거나, 한 걸음 물러서 자리가 나기를 기다린다.
  const meleeCap = (t) => (t.boss ? 5 : t.bigMon ? 3 : 2);
  const slotCount = (t) => (t.boss ? 5 : 3);
  const DT = 0.05;                   // 시뮬레이션 한 틱(초)
  const MAX_TIME = 90;               // 시간 제한(초)
  const END_HOLD = 2.2;              // 결판 후 화면 유지(초)
  const ATK_SCALE = 0.55;            // 전투가 너무 빨리 끝나지 않게
  // 능력치 전투(전투 판정 모드)의 숫자는 옛 연출의 1/10 쯤이라 피해 숫자가 거의 1·0 이다. 화면에만 ×SHOW_K 로 보여 준다
  // (떠오르는 피해 숫자, 단원 카드의 전투 체력·공격·방어, 보고서의 공헌). 계산·기록·해시에는 쓰지 않는다.
  const SHOW_K = 10;
  const showNum = (v) => (v > 0 ? Math.max(1, Math.round(v * SHOW_K)) : 0);

  // 직업(싸움 방식)별 기본 능력치 (강도 1 기준). 공격 방식·사거리·재사용은 스킬이 정한다.
  const CLASS_STATS = {
    warrior: { hp: 130, atk: 13, speed: 24 },
    rogue:   { hp: 90,  atk: 15, speed: 34 },
    archer:  { hp: 75,  atk: 11, speed: 26 },
    mage:    { hp: 65,  atk: 14, speed: 22 },
    cleric:  { hp: 90,  atk: 9,  speed: 24 },
  };
  const MONSTER_STATS = { hp: 110, atk: 12, speed: 27 };
  let speedMemo = 0;   // 화면 배속 기억 (play 의 속도 단추 — 시뮬과 무관)
  const RANGED_TPL = { ghost: 'curse', drake: 'fire', demon: 'curse' };
  const HEAL_POWER = 16;
  const SLOW_MUL = 0.5;   // 느려짐(거미줄): 이동 속도 배율
  const SHOT_COLOR = { arrow: '#e8e4d8', fire: '#ff9a3c', curse: '#b47aff', bolt: '#7fd6ff', dagger: '#e0e8f0', holy: '#fff2a8', web: '#e4e4ec' };

  // 괴물 스킬
  function monsterSkills(ud) {
    const tpl = ENEMIES[ud.mon] && ENEMIES[ud.mon].tpl;
    const basic = RANGED_TPL[tpl] && !ud.boss ? SK.shot('공격', RANGED_TPL[tpl], 1, 70, 1.4) : SK.melee('공격', 1, 1.0, { range: ud.bigMon ? 16 : 11 });
    if (ud.boss) return [basic, (tpl === 'drake' || tpl === 'demon') ? SK.shot('파멸의 숨결', tpl === 'demon' ? 'curse' : 'fire', 1.6, 70, 7, { aoe: 26, stun: 0.6 })
      : SK.melee(tpl === 'serpent' ? '해일 휘감기' : '대지 분쇄', 1.8, 7, { aoe: 24, stun: 0.6, range: 18 })];
    if (ud.bigMon) return [basic, SK.melee('포효', 1.1, 9, { aoe: 20, stun: 0.4, range: 16 })];
    // 거대 거미: 꽁무니에서 거미줄을 뿜어 표적을 잠시 느리게 한다 (주인 요청 2026-11-25)
    if (ud.mon === '거대 거미') return [basic, SK.shot('거미줄 뿜기', 'web', 0.4, 70, 8, { slow: 2.5 })];
    return [basic];
  }


  let raf = null;
  let cancelSheetWait = null;
  let lastSt = null;   // 마지막으로 재생한 전투 상태 (Battle.last)

  // ───────── 시드 난수 ─────────
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rInt = (r, a, b) => a + Math.floor(r() * (b - a + 1));
  const rPick = (r, arr) => arr[Math.floor(r() * arr.length)];

  // ───────── 배경 ─────────
  // 화면은 시뮬레이션 좌표(320×180)의 2배 해상도로 그린다
  const Z = 2, CW = W * Z, CH = H * Z;
  function px(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); }

  // 도트 베기 잔상: 매끈한 선 대신 칸 단위로 칠한 초승달 — 가운데가 두껍고 양끝이 가늘다.
  // 60ms 마다 한 단계씩(프레임처럼 끊어서): 0 휘두르는 중 → 1 다 그은 초승달 + 바깥 잔줄 → 2 가늘어지며 잔줄 → 3 잔줄 조각만.
  function mixHex(a, b, k) {
    const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const A = p(a), B = p(b);
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('');
  }
  function smearArc(ctx, cx, cy, R, th0, th1, wMax, col, rim, dashed) {
    const n = Math.max(6, Math.ceil(Math.abs(th1 - th0) * R * 1.6));
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      if (dashed && Math.floor(u * 7) % 2) continue;
      const th = th0 + (th1 - th0) * u;
      const w = Math.max(1, Math.round(wMax * Math.pow(Math.sin(Math.PI * u), 0.8)));
      const c = Math.cos(th), sn = Math.sin(th);
      for (let r = 0; r < w; r++) {
        const rr = R - r;
        px(ctx, Math.round(cx + c * rr), Math.round(cy + sn * rr * 0.85), 1, 1, r === 0 && w > 2 ? rim : col);
      }
    }
  }
  // 도트 폭발: 60ms 단계로 끊어서 — 0~1 뾰족한 별꼴 섬광 → 2~4 불꽃 조각이 퍼짐 → 5~8 불티가 흩어지며 사라짐.
  // 바닥에는 점선 고리. (주인이 준 마법사 예시: 별꼴 한 번 → 조각 → 불티, 부드러운 원형 빛이 아니라 칸 단위 모양)
  function drawBurst(ctx, s, r) {
    const step = Math.min(8, Math.floor(s.t / 0.06));
    const cx = Math.round(s.x), cy = Math.round(s.y), R = Math.max(10, Math.round(s.r * 0.9 + 8));
    let seed = (Math.round(s.x) * 73856093 ^ Math.round(s.y) * 19349663) >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const N = 10, ang = [], len = [];
    for (let i = 0; i < N; i++) { ang.push((i + rnd() * 0.5) * (Math.PI * 2 / N)); len.push(i % 2 ? 0.45 + rnd() * 0.15 : 0.8 + rnd() * 0.2); }
    const hot = mixHex(s.color, '#ffffff', 0.65), dark = mixHex(s.color, '#3a2a2a', 0.45);
    const a0 = ctx.globalAlpha;
    if (step <= 1) {
      const sc = step === 0 ? 1 : 0.7;
      for (let i = 0; i < N; i++) {
        const L = Math.round(R * len[i] * sc), c = Math.cos(ang[i]), sn = Math.sin(ang[i]);
        for (let d = 0; d <= L; d++) {
          const w = d < L * 0.3 ? 2 : 1;
          px(ctx, Math.round(cx + c * d), Math.round(cy + sn * d * 0.8), w, w, d < L * 0.2 ? hot : s.color);
        }
      }
      const core = Math.round(R * (step === 0 ? 0.17 : 0.11));
      for (let y = -core; y <= core; y++) {
        const hw = Math.round(Math.sqrt(core * core - y * y));
        px(ctx, cx - hw, cy + Math.round(y * 0.8), hw * 2 + 1, 1, step === 0 ? '#ffffff' : hot);
      }
    } else if (step <= 4) {
      ctx.globalAlpha = a0 * (1 - (step - 2) * 0.18);
      const dist = R * (0.35 + (step - 2) * 0.22);
      for (let i = 0; i < N + 4; i++) {
        const a = rnd() * Math.PI * 2, dd = dist * (0.7 + rnd() * 0.5), sz = step === 2 ? 3 : 2;
        px(ctx, Math.round(cx + Math.cos(a) * dd), Math.round(cy + Math.sin(a) * dd * 0.8), sz, sz, i % 3 ? s.color : hot);
        if (step === 2) px(ctx, Math.round(cx + Math.cos(a) * dd * 0.8), Math.round(cy + Math.sin(a) * dd * 0.64), 2, 1, dark);
      }
    } else {
      ctx.globalAlpha = a0 * Math.max(0.15, 0.7 - (step - 5) * 0.16);
      const dist = R * (0.9 + (step - 5) * 0.15);
      for (let i = 0; i < N + 6; i++) {
        const a = rnd() * Math.PI * 2, dd = dist * (0.6 + rnd() * 0.6);
        if ((i + step) % 2) continue;
        px(ctx, Math.round(cx + Math.cos(a) * dd), Math.round(cy + Math.sin(a) * dd * 0.8 - (step - 5)), 1, 1, i % 4 ? s.color : dark);
      }
    }
    // 바닥 점선 고리 (전과 같은 크기 r 로 퍼짐)
    ctx.globalAlpha = a0 * Math.max(0, 1 - s.t / 0.5);
    const rx = Math.round(r * 1.1), ry = Math.round(r * 0.45), n = Math.max(12, Math.round(rx * 0.9));
    for (let i = 0; i < n; i++) {
      if (i % 3 === 2) continue;
      const a = i / n * Math.PI * 2;
      px(ctx, Math.round(s.x + Math.cos(a) * rx), Math.round(s.y + 10 + Math.sin(a) * ry), 1, 1, s.color);
    }
    ctx.globalAlpha = a0;
  }
  // ── 타격 불꽃·쓰러짐 먼지 (pixelfx 의 견본을 보고 원리만 가져와 새로 짠 것: 색 사다리를 따라 식는 불꽃, 한쪽으로 긴 십자 섬광,
  //    중력·바닥 튕김이 있는 짧은 줄 모양 불티, 두 톤 그늘의 둥근 먼지 덩이. 코드는 이 게임용으로 직접 썼다.) ──
  const WARM_RAMP = ['#ffffff', '#fff3b0', '#ffd060', '#ff9a3c', '#d4502a', '#6a2418'];
  const rampCache = {};
  function rampOf(col) {
    return rampCache[col] || (rampCache[col] = ['#ffffff', mixHex(col, '#ffffff', 0.55), mixHex(col, '#ffffff', 0.2), col,
      mixHex(col, '#2a2030', 0.45), mixHex(col, '#2a2030', 0.72)]);
  }
  const rampAt = (ramp, k) => ramp[Math.min(ramp.length - 1, Math.max(0, Math.floor(k * ramp.length)))];
  // 맞은 자리: 한쪽(공격 방향)으로 긴 십자 섬광 2단계 + 그 방향 부채꼴로 튀는 불티 (위로 조금, 바닥에서 한 번 튕김)
  function hitSpark(view, x, y, dir, floor, big, ramp) {
    view.flares.push({ x: Math.round(x), y: Math.round(y), dir: dir < 0 ? -1 : 1, t: 0, big, ramp });
    const n = big ? 9 : 5;
    for (let i = 0; i < n && view.sparks.length < 300; i++) {
      const a = (dir < 0 ? Math.PI : 0) + rnd(-0.9, 0.5) * (dir < 0 ? -1 : 1), sp = rnd(60, big ? 170 : 120);
      view.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rnd(10, 50), t: -rnd(0, 0.03), max: rnd(0.25, big ? 0.55 : 0.4),
        floor, bounced: false, ramp });
    }
  }
  // 쓰러진 자리: 발밑에서 먼지 덩이 3~5개가 부풀었다 작아지며 살짝 떠오른다
  function downPuff(view, x, foot, big) {
    const n = big ? 5 : 3;
    for (let i = 0; i < n; i++) {
      view.puffs.push({ x: x + rnd(-8, 8) * (big ? 1.6 : 1), y: foot - rnd(0, 3), r: rnd(3, 5) * (big ? 1.4 : 1), t: -i * 0.03, max: rnd(0.45, 0.7),
        vx: rnd(-14, 14), vy: -rnd(4, 12) });
    }
  }
  function updateSparks(view, dt) {
    view.sparks.forEach((p) => {
      p.t += dt;
      if (p.t < 0) return;
      p.px = p.x; p.py = p.y;
      p.vy += 320 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (!p.bounced && p.y > p.floor && p.vy > 0) { p.y = p.floor; p.vy *= -0.35; p.vx *= 0.55; p.bounced = true; }
      else if (p.bounced && p.y > p.floor) { p.y = p.floor; p.vy = 0; p.vx *= 0.8; }
    });
    view.sparks = view.sparks.filter((p) => p.t < p.max);
    view.flares.forEach((f) => { f.t += dt; });
    view.flares = view.flares.filter((f) => f.t < 0.1);
    view.puffs.forEach((p) => { p.t += dt; if (p.t > 0) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; } });
    view.puffs = view.puffs.filter((p) => p.t < p.max);
  }
  // ── 거미줄 (직접 짠 도트): 꽁무니에서 표적까지 늘어진 가는 실 + 날아가는 실뭉치, 맞은 몸에 들러붙은 거미줄 ──
  const WEB = '#e4e4ec', WEB_D = '#a8a8b8';
  function pxLine(ctx, x0, y0, x1, y1, col, every) {
    const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) {
      if (every && i % every) continue;
      px(ctx, Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), 1, 1, col);
    }
  }
  function drawWebShot(ctx, s, X, Y, dx, dy) {
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'source-over';
    const f = s.from, face = f ? (f.face || 1) : 1;
    // 꽁무니(몸 뒤쪽 위)에서 나온 실: 등 위로 넘어 휘어 날아간다 — 실은 점선으로 늘어진다
    const ax = (s.sx * Z) - face * 14, ay = s.sy * Z - LIFT - 4;
    const mx = (ax + X) / 2, my = Math.min(ay, Y) - 18;
    ctx.globalAlpha = 0.95;
    for (let i = 0; i < 12; i++) {
      const t0 = i / 12, t1 = (i + 1) / 12, q = (t) => [(1 - t) * (1 - t) * ax + 2 * (1 - t) * t * mx + t * t * X, (1 - t) * (1 - t) * ay + 2 * (1 - t) * t * my + t * t * Y];
      const [x0, y0] = q(t0), [x1, y1] = q(t1);
      pxLine(ctx, x0, y0, x1, y1, i % 2 ? WEB_D : WEB, 0);
    }
    // 실뭉치: 흰 덩이 + 네 갈래 짧은 실
    ctx.globalAlpha = 1;
    const x = Math.round(X), y = Math.round(Y);
    px(ctx, x - 3, y - 2, 6, 4, WEB_D); px(ctx, x - 2, y - 3, 4, 6, WEB_D); px(ctx, x - 2, y - 2, 4, 4, WEB); px(ctx, x - 1, y - 1, 2, 2, '#ffffff');
    pxLine(ctx, x, y, x - dx * 7 - dy * 3, y - dy * 7 + dx * 3, WEB_D, 0);
    pxLine(ctx, x, y, x - dx * 7 + dy * 3, y - dy * 7 - dx * 3, WEB_D, 0);
    pxLine(ctx, x, y, x + dy * 4, y - dx * 4, WEB_D, 0); pxLine(ctx, x, y, x - dy * 4, y + dx * 4, WEB_D, 0);
    ctx.globalCompositeOperation = op;
  }
  function drawWebOn(ctx, x, y, h, left, seed) {
    const r = Math.max(8, Math.round(h * 0.32)), a0 = (seed % 7) * 0.3;
    ctx.globalAlpha = left < 0.4 ? left / 0.4 * 0.75 : 0.75;
    const sp = [];
    for (let i = 0; i < 6; i++) { const a = a0 + i * Math.PI / 3 + (i % 2) * 0.18; sp.push([Math.cos(a), Math.sin(a) * 0.8, i % 2 ? 0.8 : 1]); }
    sp.forEach(([c, sn, k]) => pxLine(ctx, x, y, x + c * r * k, y + sn * r * k, WEB, 0));
    [0.45, 0.8].forEach((rr, j) => {
      for (let i = 0; i < 6; i++) {
        const [c0, s0, k0] = sp[i], [c1, s1, k1] = sp[(i + 1) % 6];
        pxLine(ctx, x + c0 * r * rr * k0, y + s0 * r * rr * k0, x + c1 * r * rr * k1, y + s1 * r * rr * k1, j ? WEB_D : WEB, j ? 2 : 0);
      }
    });
    ctx.globalAlpha = 1;
  }
  function drawSparks(ctx, view) {
    // 섬광: 0~50ms 크게(흰 핵 + 긴 빛줄기), 50~100ms 작게 식은 색
    view.flares.forEach((f) => {
      const k = f.t < 0.05 ? 0 : 1, L = (f.big ? 13 : 9) - k * 4, s = f.big ? 4 : 3;
      ctx.globalAlpha = 0.5 - k * 0.25;
      ctx.drawImage(glow(f.ramp[2], f.big ? 10 : 7), f.x - (f.big ? 10 : 7), f.y - (f.big ? 10 : 7));
      ctx.globalAlpha = 1;
      const hot = k ? f.ramp[2] : '#ffffff', mid = k ? f.ramp[3] : f.ramp[1];
      px(ctx, f.x + (f.dir > 0 ? 0 : -L), f.y, L + 1, 1, mid);                 // 공격 방향으로 긴 줄기
      px(ctx, f.x - (f.dir > 0 ? 3 : -1) * 1, f.y, 3, 1, mid);                  // 뒤로 짧게
      px(ctx, f.x, f.y - s, 1, s * 2 + 1, mid);                                // 위아래 짧게
      px(ctx, f.x - 1, f.y - 1, 3, 3, hot); if (!k) px(ctx, f.x, f.y - 2, 1, 5, hot);
    });
    // 불티: 지나온 길로 2~4px 짧은 줄, 식는 색
    view.sparks.forEach((p) => {
      if (p.t < 0 || p.px == null) return;
      const col = rampAt(p.ramp, p.t / p.max);
      const dx = p.x - p.px, dy = p.y - p.py, len = Math.min(4, Math.max(1, Math.round(Math.hypot(dx, dy))));
      for (let i = 0; i < len; i++) px(ctx, Math.round(p.x - dx * i / len), Math.round(p.y - dy * i / len), 1, 1, i ? rampAt(p.ramp, Math.min(1, p.t / p.max + 0.2)) : col);
    });
    // 먼지 덩이: 두 톤(왼쪽 위 밝게, 오른쪽 아래 그늘), 부풀었다가 작아진다
    view.puffs.forEach((p) => {
      if (p.t < 0) return;
      const k = p.t / p.max, r = Math.max(1, Math.round(p.r * (k < 0.3 ? 0.6 + k * 1.3 : 1 - (k - 0.3) * 0.9)));
      ctx.globalAlpha = k < 0.6 ? 0.9 : 0.9 * (1 - (k - 0.6) / 0.4);
      const cx = Math.round(p.x), cy = Math.round(p.y);
      for (let yy = -r; yy <= r; yy++) {
        const hw = Math.round(Math.sqrt(r * r - yy * yy));
        px(ctx, cx - hw, cy + yy, hw * 2 + 1, 1, yy < 0 ? '#c9bca4' : '#9a8c76');
      }
      px(ctx, cx - Math.round(r * 0.5), cy - Math.round(r * 0.6), Math.max(1, Math.round(r * 0.5)), 1, '#ddd2bc');
    });
    ctx.globalAlpha = 1;
  }

  // 찌르기: 공격자 쪽에서 표적으로 곧게 뻗는 줄 — 끝(표적 쪽)이 두껍고 뒤가 가늘다, 위아래로 가는 속도선, 끝에 작은 별.
  function drawThrust(ctx, s) {
    const step = Math.min(3, Math.floor(s.t / 0.055));
    const d = s.dir < 0 ? -1 : 1, L = s.big ? 34 : 24, W = s.big ? 3 : 2;
    const tipX = Math.round(s.x + d * 3), y = Math.round(s.y);
    const rim = mixHex(s.color, '#5a7a98', 0.5), soft = mixHex(s.color, '#8aa8c4', 0.35);
    // 교차 검수 1(GPT) #3: 눈밭에서 흰 줄이 묻히지 않게 첫 두 단계의 핵심선·끝점에만 짙은 청회색 1px 윤곽
    const EDGE = '#3a4a66';
    const line = (from, to, w, col, dashed, edge) => {
      for (let i = from; i <= to; i++) {
        if (dashed && Math.floor(i / 3) % 2) continue;
        const k = i / L, ww = Math.max(1, Math.round(w * (1 - k)));
        if (edge) px(ctx, tipX - d * i, y - (ww >> 1) - 1, 1, ww + 2, EDGE);
        px(ctx, tipX - d * i, y - (ww >> 1), 1, ww, col);
      }
    };
    const tipEdge = () => { px(ctx, tipX - 2, y - 3, 5, 7, EDGE); px(ctx, tipX - 3, y - 2, 7, 5, EDGE); };
    if (step === 0) {
      ctx.globalAlpha = 1; line(0, Math.round(L * 0.5), W, s.color, false, true);
      tipEdge(); px(ctx, tipX - 1, y - 2, 3, 5, '#ffffff'); px(ctx, tipX - 2, y - 1, 5, 3, '#ffffff');
    } else if (step === 1) {
      ctx.globalAlpha = 1; line(0, L, W, s.color, false, true);
      line(Math.round(L * 0.2), Math.round(L * 0.8), 1, soft, false);
      for (let i = 4; i < L * 0.7; i++) { px(ctx, tipX - d * i, y - 4, 1, 1, soft); px(ctx, tipX - d * (i + 3), y + 4, 1, 1, rim); }
      px(ctx, tipX + d, y - 3, 1, 7, s.color); px(ctx, tipX - 2, y, 6, 1, s.color);
    } else if (step === 2) {
      ctx.globalAlpha = 0.8; line(Math.round(L * 0.25), L, Math.max(1, W - 1), soft);
      for (let i = 8; i < L * 0.9; i += 2) { px(ctx, tipX - d * i, y - 5, 1, 1, soft); px(ctx, tipX - d * (i + 4), y + 5, 1, 1, soft); }
    } else {
      ctx.globalAlpha = 0.5; line(Math.round(L * 0.4), L + 4, 1, soft, true);
    }
  }
  // 내려치기: 머리 위에서 앞쪽 아래로 짧고 두꺼운 반원 → 바닥(발)에 부딪힌 자리에 먼지 고리와 튀는 조각.
  function drawSmash(ctx, s) {
    const step = Math.min(3, Math.floor(s.t / 0.055));
    const d = s.dir < 0 ? -1 : 1, R = s.big ? 18 : 13, W = s.big ? 6 : 4;
    const cx = Math.round(s.x - d * 4), cy = Math.round(s.y - 2), fy = Math.round(s.foot);
    const rim = mixHex(s.color, '#5a7a98', 0.5), soft = mixHex(s.color, '#8aa8c4', 0.35);
    const dust = '#b8a890', dustD = '#7e705e';
    // 위(-π/2)에서 앞쪽 아래(앞으로 약 70°)까지: 오른쪽을 보면 -1.75 → 1.2, 왼쪽은 거울
    const arc = (u0, u1) => d > 0 ? [-1.75 + u0 * 2.95, -1.75 + u1 * 2.95] : [Math.PI + 1.75 - u0 * 2.95, Math.PI + 1.75 - u1 * 2.95];
    let seed = (Math.round(s.x) * 2654435761 ^ fy * 40503) >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    if (step === 0) {
      ctx.globalAlpha = 1; const [a, b] = arc(0, 0.7); smearArc(ctx, cx, cy, R, a, b, W, s.color, rim, false);
    } else {
      ctx.globalAlpha = step === 1 ? 1 : step === 2 ? 0.75 : 0.45;
      if (step < 3) { const [a, b] = arc(0.3, 1); smearArc(ctx, cx, cy, R, a, b, step === 1 ? W : Math.ceil(W / 2), step === 1 ? s.color : soft, rim, false); }
      // 바닥 먼지: 납작한 점선 고리가 퍼지고, 조각이 위로 튄다
      const rx = 6 + step * 5, ry = 2 + step;
      for (let i = 0; i < 18; i++) {
        if ((i + step) % 3 === 0) continue;
        const a = i / 18 * Math.PI * 2;
        px(ctx, Math.round(s.x + Math.cos(a) * rx), Math.round(fy + Math.sin(a) * ry), 2, 1, i % 4 ? dust : dustD);
      }
      for (let i = 0; i < 6; i++) {
        const dx = (rnd() - 0.5) * (8 + step * 6), up = Math.round((rnd() * 6 + 3) * (step === 3 ? 0.6 : step / 2));
        px(ctx, Math.round(s.x + dx), fy - up, step === 1 ? 2 : 1, step === 1 ? 2 : 1, i % 2 ? dust : dustD);
      }
    }
  }
  function drawSmear(ctx, s) {
    const step = Math.min(3, Math.floor(s.t / 0.055));
    const R = s.big ? 22 : 15, W = s.big ? 5 : 3, S = 2.1;
    const d = s.dir < 0 ? -1 : 1;
    const cx = Math.round(s.x - d * 6), cy = Math.round(s.y);
    // 교차 검수 1(GPT) #1: 핵심 초승달은 늘 흰색, 일반/특수기는 둘째 프레임부터의 잔상색으로 가른다
    const tint = s.color === '#ffffff' ? '#b8c4d4' : s.color;
    const rim = mixHex(tint, '#5a7a98', 0.5), soft = mixHex(tint, '#8aa8c4', 0.2);
    const arc = (u0, u1) => d > 0 ? [-1.4 + u0 * S, -1.4 + u1 * S] : [Math.PI + 1.4 - u0 * S, Math.PI + 1.4 - u1 * S];
    if (step === 0) {
      ctx.globalAlpha = 1;
      const [a, b] = arc(0, 0.6); smearArc(ctx, cx, cy, R, a, b, W, '#ffffff', rim, false);
    } else if (step === 1) {
      ctx.globalAlpha = 1;
      let [a, b] = arc(0, 1); smearArc(ctx, cx, cy, R, a, b, W, '#ffffff', rim, false);
      [a, b] = arc(0.15, 0.9); smearArc(ctx, cx, cy, R + 3, a, b, 1, soft, soft, false);
    } else if (step === 2) {
      ctx.globalAlpha = 0.8;
      let [a, b] = arc(0.25, 1); smearArc(ctx, cx, cy, R, a, b, Math.ceil(W / 2), soft, rim, false);
      [a, b] = arc(0.1, 0.85); smearArc(ctx, cx, cy, R + 4, a, b, 1, soft, soft, true);
    } else {
      ctx.globalAlpha = 0.5;
      const [a, b] = arc(0.3, 1); smearArc(ctx, cx, cy, R + 5, a, b, 1, soft, soft, true);
    }
  }
  // 지형별 색: 하늘 위/아래, 먼 산, 중경, 땅, 땅 어두움, 땅 밝음, 앞쪽 수풀
  const PAL = {
    plains: { sky: ['#3a5a8a', '#8fb0d8'], far: '#4a6a7a', mid: '#2f5a3a', ground: '#5a7a3a', dark: '#3f5a2a', light: '#7a9a4a', fore: '#1f3a1f', deco: 'grass' },
    forest: { sky: ['#1f3a3a', '#4a6a5a'], far: '#233a2f', mid: '#1a3020', ground: '#4a4a2a', dark: '#33331c', light: '#6a6a3a', fore: '#142414', deco: 'tree' },
    swamp:  { sky: ['#2a3330', '#5a6a60'], far: '#34403a', mid: '#2a3328', ground: '#3f4a30', dark: '#2a3320', light: '#566040', fore: '#1a2218', deco: 'reed' },
    desert: { sky: ['#a85a3a', '#f0b878'], far: '#a86a48', mid: '#8a4a30', ground: '#c89a5a', dark: '#a07840', light: '#e0b878', fore: '#6a3a20', deco: 'rock' },
    frost:  { sky: ['#4a6a9a', '#c8dcf0'], far: '#8aa0c0', mid: '#5a7090', ground: '#d8e2ea', dark: '#a8b8c8', light: '#f4f8fc', fore: '#3a4a5a', deco: 'pine' },
    mountain: { sky: ['#2a0e0e', '#7a2a1a'], far: '#3a1a18', mid: '#2a1410', ground: '#4a2a20', dark: '#2e1a14', light: '#6a3a28', fore: '#1a0c0a', deco: 'lava' },
    holy:   { sky: ['#6a5a8a', '#f0d8a8'], far: '#8a7a8a', mid: '#6a6a5a', ground: '#8a8a5a', dark: '#6a6a40', light: '#aaa878', fore: '#3a3a28', deco: 'ruin' },
    coast:  { sky: ['#3a6a9a', '#a8d0f0'], far: '#5a8ab0', mid: '#3a6a8a', ground: '#7a8a5a', dark: '#5a6a40', light: '#9aa878', fore: '#2a3a2a', deco: 'sea' },
  };
  const HORIZON = 62 * Z;

  // 간단한 값 잡음 (결정적)
  const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  // D33: 픽셀을 읽는(getImageData) 캔버스는 처음 getContext 때 willReadFrequently 를 준다 — GPU 캔버스를 읽으면 GPU 일을 다 기다려
  //  재생 중 수 초 멈췄다(D33 측정: opaqueBox 최대 8초, groundLum 1.2초). 그림 결과(픽셀)는 같고 판정과는 상관없다.
  const RD = { willReadFrequently: true };
  // D33: 배경 그림 열쇠 — 같은 열쇠면 같은 그림 (일러스트 주소, 없으면 지형: 코드 배경·앞쪽 수풀은 지형만으로 정해진다(결정적 잡음))
  function sceneKey(terrain) {
    const art = typeof Art !== 'undefined' && Art.image && Art.image(`bg/battle/${terrain}`);
    return art ? `art|${terrain}|${art.src}` : `code|${terrain}`;
  }
  // 배경: 일러스트가 있으면 일러스트, 없으면 층을 쌓아 코드로 그린다
  // D33: groundLum 이 읽는 캔버스라 RD. lumKey = sceneKey (같은 그림이면 같은 밝기)
  function background(terrain) {
    const b = document.createElement('canvas'); b.width = CW; b.height = CH;
    const c = b.getContext('2d', RD);
    c.imageSmoothingEnabled = false;
    const art = typeof Art !== 'undefined' && Art.image && Art.image(`bg/battle/${terrain}`);
    b.lumKey = sceneKey(terrain);
    if (art) { c.drawImage(art, 0, 0, CW, CH); return b; }
    const P = PAL[terrain] || PAL.plains;
    // 하늘: 계단식 그라데이션
    for (let i = 0; i < 10; i++) {
      const k = i / 9;
      px(c, 0, Math.round((HORIZON * i) / 10), CW, Math.ceil(HORIZON / 10) + 1, mix(P.sky[0], P.sky[1], k));
    }
    // 먼 산·숲 실루엣 두 겹
    [[P.far, 34, 90, 0.6], [P.mid, 20, 47, 1.3]].forEach(([col, amp, per, seed]) => {
      c.fillStyle = col;
      for (let x = 0; x < CW; x += 2) {
        const h = Math.round(amp * (0.5 + 0.5 * Math.sin(x / per + seed)) + amp * 0.6 * noise(x / 30 + seed * 10, seed) + 8);
        c.fillRect(x, HORIZON - h, 2, h + 2);
      }
    });
    // 지형 장식 (중경)
    decorate(c, P, terrain);
    // 땅: 위쪽은 어둡게(멀리), 얼룩과 흙길
    // 땅: 비슷한 톤 4단계를 잔잔하게 섞고, 체크 무늬 디더로 경계를 부드럽게
    const tones = [P.dark, mix(P.dark, P.ground, 0.55), P.ground, mix(P.ground, P.light, 0.45)];
    for (let y = HORIZON; y < CH; y += 2) {
      const depth = (y - HORIZON) / (CH - HORIZON);
      for (let x = 0; x < CW; x += 2) {
        const n = noise(x / 70, y / 30) * 0.55 + noise(x / 16, y / 9) * 0.3 + noise(x / 5, y / 4) * 0.15;
        let v = (n - 0.25) * 2.2 + (((x + y) / 2) % 2 ? 0.12 : -0.12) - (depth < 0.15 ? 0.6 : 0);
        const col = tones[Math.max(0, Math.min(3, Math.floor(v * 2 + 1.5)))];
        c.fillStyle = col; c.fillRect(x, y, 2, 2);
      }
    }
    // 흙길 띠
    c.fillStyle = 'rgba(0,0,0,0.10)';
    for (let x = 0; x < CW; x += 2) {
      const y = Math.round(CH * 0.66 + Math.sin(x / 70) * 10 + noise(x / 20, 3) * 8);
      c.fillRect(x, y, 2, 22);
    }
    // 잔디 포기·돌멩이
    for (let i = 0; i < 140; i++) {
      const x = Math.floor(hash(i, 1) * CW), y = HORIZON + 10 + Math.floor(hash(i, 2) * (CH - HORIZON - 10));
      if (hash(i, 3) < 0.7) { px(c, x, y, 2, 4, P.light); px(c, x + 3, y + 1, 2, 3, P.light); px(c, x + 1, y + 4, 4, 1, P.dark); }
      else { px(c, x, y, 6, 4, P.far); px(c, x + 1, y, 3, 1, P.light); }
    }
    // 아래쪽 가장자리를 어둡게 (깊이감)
    const g = c.createLinearGradient(0, HORIZON, 0, CH);
    g.addColorStop(0, 'rgba(0,0,0,0.25)'); g.addColorStop(0.3, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.18)');
    c.fillStyle = g; c.fillRect(0, HORIZON, CW, CH - HORIZON);
    return b;
  }

  function decorate(c, P, terrain) {
    for (let i = 0; i < 9; i++) {
      const x = Math.floor(10 + i * 72 + hash(i, 7) * 30), y = HORIZON;
      const big = hash(i, 8) * 0.6 + 0.7;
      if (P.deco === 'tree' || P.deco === 'pine') {
        const h = Math.round(60 * big), w = Math.round(26 * big);
        px(c, x + w / 2 - 3, y - h * 0.4, 6, h * 0.4 + 4, '#2a1a10');
        for (let k = 0; k < 4; k++) {
          const ww = w - k * (P.deco === 'pine' ? 6 : 3), yy = y - h * 0.35 - k * h * 0.17;
          px(c, x + (w - ww) / 2, yy - h * 0.18, ww, h * 0.2, k % 2 ? P.mid : P.fore);
        }
        if (P.deco === 'pine') px(c, x + w / 2 - 4, y - h * 0.9, 8, 6, '#e8eef2');
      } else if (P.deco === 'reed') {
        for (let k = 0; k < 5; k++) px(c, x + k * 4, y - 14 - (k % 3) * 4, 2, 16 + (k % 3) * 4, '#4a5a2a');
        px(c, x - 10, y + 30 + (i % 3) * 40, 50, 6, '#1f2a28');
      } else if (P.deco === 'rock') {
        px(c, x, y - 22 * big, 40 * big, 22 * big, P.mid); px(c, x + 4, y - 22 * big, 30 * big, 4, P.light);
      } else if (P.deco === 'lava') {
        px(c, x, y + 40 + (i % 3) * 50, 30, 3, '#e85a20'); px(c, x + 6, y + 41 + (i % 3) * 50, 14, 1, '#f2c94c');
        px(c, x + 10, y - 30 * big, 14, 30 * big, P.mid);
      } else if (P.deco === 'ruin') {
        px(c, x, y - 40 * big, 10, 40 * big, '#c8c0b0'); px(c, x - 4, y - 44 * big, 18, 6, '#e0d8c8');
      } else if (P.deco === 'sea') {
        if (i === 0) { px(c, 0, y - 10, CW, 10, '#3a6a9a'); for (let k = 0; k < 40; k++) px(c, hash(k, 9) * CW, y - 8 + hash(k, 10) * 6, 6, 1, '#a8d0f0'); }
      } else if (i % 2) {
        px(c, x, y - 18 * big, 30 * big, 18 * big, P.mid);
      }
    }
  }

  // 앞쪽 수풀 (유닛 위에 겹쳐 그려 깊이를 준다). 일러스트 배경에는 앞쪽 모서리 장식이 이미 그려져 있어 쓰지 않는다 (null)
  function foreground(terrain) {
    if (typeof Art !== 'undefined' && Art.image && Art.image(`bg/battle/${terrain}`)) return null;
    const f = document.createElement('canvas'); f.width = CW; f.height = CH;
    const c = f.getContext('2d');
    const P = PAL[terrain] || PAL.plains;
    // 잎 덩어리: 도트 원을 겹쳐 수풀 실루엣을 만든다
    const blob = (cx, cy, r, col) => {
      c.fillStyle = col;
      for (let yy = -r; yy <= r; yy += 2) for (let xx = -r; xx <= r; xx += 2) {
        if (xx * xx + yy * yy <= r * r) c.fillRect(Math.round((cx + xx) / 2) * 2, Math.round((cy + yy) / 2) * 2, 2, 2);
      }
    };
    const dark = mix(P.fore, '#000000', 0.35), hi = mix(P.fore, P.light, 0.35);
    [[0, 1], [CW, -1]].forEach(([edge, dir], side) => {
      for (let i = 0; i < 9; i++) {
        const cx = edge + dir * (hash(i, 11 + side) * 110 - 10), cy = CH - hash(i, 12 + side) * 40 + 6;
        const r = 10 + Math.floor(hash(i, 13 + side) * 14);
        blob(cx, cy, r, dark);
        blob(cx - dir * 3, cy - 4, r - 4, P.fore);
        blob(cx - dir * 5, cy - r + 6, Math.max(3, r / 3), hi);
      }
    });
    return f;
  }

  function mix(a, b, k) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const ch = (sh) => Math.round(((pa >> sh) & 255) * (1 - k) + ((pb >> sh) & 255) * k);
    return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
  }

  // 빛 번짐용 원형 그라데이션 (색·크기별 캐시)
  const glowCache = new Map();
  function glow(color, r) {
    const key = `${color}|${r}`;
    if (glowCache.has(key)) return glowCache.get(key);
    const c = document.createElement('canvas'); c.width = c.height = r * 2;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(r, r, 0, r, r, r);
    gr.addColorStop(0, color); gr.addColorStop(0.35, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(0, 0, r * 2, r * 2);
    glowCache.set(key, c);
    return c;
  }

  // ───────── 부대 편성 ─────────
  // 양쪽 최대 3개 부대, 부대마다 3~5명(대장 1 + 부관 1 + 대원 3, 적 무리는 우두머리 + 3~4). 큰 도트(약 32×16 논리 단위)로 그려도 읽히는 규모.
  const MAX_GROUPS = 3;              // 한 진영의 최대 부대 수
  const GROUP_MIN = 3, GROUP_MAX = 5; // 부대 인원 (대장 포함)
  // 적 부대 수: 낮은 난이도 2개, ★5 이상·결전·최종 결전·보스 3개
  const enemyGroupsFor = (q) => (q.campaign || q.final || q.boss || q.level >= 5 ? 3 : 2);

  // report → 부대 설계도 (시드에 따라 결정적)
  function plan(report) {
    const q = report.quest;
    const r = rng(report.seed || q.id * 7919);
    const groups = [];
    const looksFor = (color, n) => Array.from({ length: n }, () => {
      const cls = rPick(r, Object.keys(CLASSES));
      return { cls, skin: rPick(r, SKIN_TONES), hair: rPick(r, HAIR_COLORS), longHair: r() < 0.3, tint: { outfit: color, accent: '#d9a441' } };
    });
    const deadIds = new Set((report.members || []).filter((m) => m.dead).map((m) => m.id));
    const extra = q.level >= 6 ? 1 : 0; // 높은 난이도일수록 꽉 찬 부대가 나온다

    // 아군: 파견된 용병단 (직속 → 외부, 최대 3개 — 최종 결전 사천왕 판(q.kings)은 4개: 굴림 모드 결전도 보낸 4개 단을 한 번 전투로 보여 준다, 시안 §6)
    const ownMax = q.kings && typeof KINGS_SLOTS !== 'undefined' ? KINGS_SLOTS : MAX_GROUPS;
    (report.companies || []).forEach((c) => {
      if (groups.length >= ownMax) return;
      if (c.own && c.members) {
        // 대장 → 부관 → 이번에 쓰러진 단원 → 레벨 순. 옛 저장의 큰 용병단(5~9명)도 전사자는 반드시 전장에 나온다.
        const ms = [...c.members].sort((a, b) => (b.leader ? 1 : 0) - (a.leader ? 1 : 0) || (b.aide ? 1 : 0) - (a.aide ? 1 : 0)
          || (deadIds.has(b.id) ? 1 : 0) - (deadIds.has(a.id) ? 1 : 0) || b.level - a.level);
        const units = ms.slice(0, GROUP_MAX).map((m) => ({ look: m.look, cls: m.cls, str: (0.85 + m.level * 0.035) * (m.leader ? 1.15 : 1), named: m.name, doomed: deadIds.has(m.id), sk: m.sk, p: m.p, unique: m.unique, art: m.art, capKey: m.capKey || (m.look && m.look.cap) || null, heroKey: m.heroKey || null, aide: m.aide || undefined, ult: m.ult || undefined, ...(report.mr && m.leader ? { leader: true } : {}) }));
        // MOR (12-10 검토): 사기 규칙 굴림 판의 재생은 실제 용병대장(leader)을 알아야 대장 충격·부관 승계·본대(★)가 전투 판과 같다. 옛 규칙 재생은 그대로
        // 출격 인원이 셋이 안 되면 수습 용병이 머릿수를 채운다
        looksFor(c.color, Math.max(0, GROUP_MIN - units.length)).forEach((lk) => units.push({ look: lk, cls: lk.cls, str: 0.7, recruit: true }));
        groups.push({ side: 0, name: c.name, color: c.color, player: true, units });
      } else if (!c.own) {
        const n = clamp(c.size || GROUP_MIN, GROUP_MIN, GROUP_MAX);
        const units = [{ look: c.look, cls: c.look.cls, str: 0.9 + c.level * 0.03 }];
        looksFor(c.color, n - 1).forEach((lk) => units.push({ look: lk, cls: lk.cls, str: 0.8 + c.level * 0.025 }));
        // 외부 용병단의 직업 단계 패시브 (P2, js/muster.js 와 같은 규칙. 옛 보고서는 번호가 없어 0)
        if (typeof extPassives !== 'undefined') units.forEach((u, j) => { const ps = extPassives(u.cls, c.level || 1, c.id || 0, j); if (ps) u.p = ps; });
        groups.push({ side: 0, name: c.name, color: c.color, player: true, ext: true, betray: c.betrayed, units });
      }
    });
    if (!groups.length) {
      // 옛 보고서 호환: 단원 목록만 있는 경우
      const units = [...(report.members || [])].sort((a, b) => (b.dead ? 1 : 0) - (a.dead ? 1 : 0)).slice(0, GROUP_MAX).map((m) => ({ look: m.look, cls: m.cls, str: 1, named: m.name, doomed: m.dead }));
      looksFor('#3d5a9c', Math.max(0, GROUP_MIN - units.length)).forEach((lk) => units.push({ look: lk, cls: lk.cls, str: 0.7, recruit: true }));
      groups.push({ side: 0, name: '길드 용병단', color: '#3d5a9c', player: true, units });
    }

    // 배신할 외부 용병단은 전투 중에 적 진영으로 넘어가므로 적 부대 수에 미리 셈한다 (넘어간 뒤에도 양쪽 최대 3부대)
    const groupsN = Math.min(MAX_GROUPS, enemyGroupsFor(q));
    const traitors = groups.filter((g) => g.betray).length;
    const enemyN = Math.max(1, groupsN - traitors);
    const allyFill = Math.max(0, groupsN - groups.length);

    // 아군 지원 부대: 의뢰주 세력의 병사들 (진영 부대 수를 적과 맞춘다)
    const issuer = q.issuer;
    const ally = FACTIONS[issuer] && !FACTIONS[issuer].neutral ? issuer : null;
    for (let i = 0; i < allyFill; i++) {
      const f = ally || 'locals';
      const n = rInt(r, GROUP_MIN + 1, GROUP_MAX);   // 지원 부대 4~5명 (js/muster.js 와 같다)
      const base = rInt(r, 0, 99); // 부대마다 한 번: 세력의 병과 순서대로 섞인다 (사제만 넷인 부대가 없게)
      const units = Array.from({ length: n }, (_, k) => {
        const lk = UI.h.soldierLook(f, base + k);
        return { look: lk, cls: lk.cls, str: ally ? 0.85 : 0.65 };
      });
      groups.push({ side: 0, name: ally ? `${FACTIONS[f].short} ${FACTIONS[f].unitName}` : '마을 자경단', color: FACTIONS[f].color, units });
    }

    // 적군: 2~3개 부대, 부대마다 우두머리 + 3~4 (js/muster.js 와 같다)
    if (q.enemy) {
      const def = ENEMIES[q.enemy] || {};
      const cal = FACTIONS[q.target] && FACTIONS[q.target].calamity ? q.target : null;
      const pool = (cal ? FACTIONS[cal].monsters : TERRAIN[PROVINCES[q.province].terrain].enemies).filter((n) => ENEMIES[n] && !ENEMIES[n].boss);
      const small = pool.filter((n) => !ENEMIES[n].big);
      const minion = () => (def.big ? rPick(r, small.length ? small : pool) : (r() < 0.75 ? q.enemy : rPick(r, small.length ? small : [q.enemy])));
      for (let i = 0; i < enemyN; i++) {
        const lead = i === 0 ? q.enemy : (def.boss ? rPick(r, pool) : q.enemy);
        const ldef = ENEMIES[lead] || {};
        const units = [{ mon: lead, scale: ldef.boss ? 3 : 2, str: ldef.boss ? 1.4 : 1.1, boss: !!ldef.boss, bigMon: true }];
        const n = ldef.boss ? rInt(r, 3, 4) : Math.min(GROUP_MAX - 1, rInt(r, GROUP_MIN, GROUP_MAX - 1) + extra);
        for (let k = 0; k < n; k++) {
          const m = minion();
          units.push({ mon: m, scale: ENEMIES[m] && ENEMIES[m].big ? 2 : 1, str: 1, bigMon: !!(ENEMIES[m] && ENEMIES[m].big) });
        }
        groups.push({ side: 1, name: ldef.boss ? lead : `${lead} 무리`, color: cal ? FACTIONS[cal].color : '#7a2430', units });
      }
    } else {
      const f = q.target || q.issuer;
      for (let i = 0; i < enemyN; i++) {
        const n = 1 + Math.min(GROUP_MAX - 1, rInt(r, GROUP_MIN, GROUP_MAX - 1) + extra);
        const base = rInt(r, 0, 99);
        const units = Array.from({ length: n }, (_, k) => {
          const lk = UI.h.soldierLook(f, base + k);
          return { look: lk, cls: lk.cls, str: 1 };
        });
        groups.push({ side: 1, name: `${FACTIONS[f].short} ${FACTIONS[f].unitName} ${i + 1}대`, color: FACTIONS[f].color, units });
      }
    }
    tbHeroPlan(q, groups);
    return groups;
  }
  // 세계 2 봉인의 속삭임 (M6, js/muster.js 와 같은 자리): 굴림 모드의 재생에도 영웅을 세운다 — 적대(영웅 토벌·지휘)는 적 첫 부대의 우두머리,
  // 편승(그 세력의 의뢰)은 아군 지원 부대의 우두머리 (지원 부대가 없으면 그 세력 병사 셋과 한 부대 — 진영당 3부대 안에서만). 출격 뒤 꺾였거나 흩어진 영웅이어도 그 전투에는 있었다.
  // 난수를 쓰지 않는다
  function tbHeroPlan(q, groups) {
    const tb = typeof Game !== 'undefined' && Game.state && Game.state.tiebreak;
    if (!tb || !tb.heroes) return;
    const unitOf = (h, ally) => (h.kind === 'leader'
      ? { mon: h.name, scale: ally ? 2 : 3, str: ally ? 1.2 : 1.4, boss: !ally, bigMon: true, named: ally ? h.name : undefined }
      : { look: { cls: CAPTAIN_CLASSES[h.cap].style, cap: h.cap, ...CAPTAINS[h.cap].look }, cls: CAPTAIN_CLASSES[h.cap].style, named: h.name, unique: true,
        capKey: h.cap, art: ally ? `portrait/captain/${h.cap}` : null,
        // 대장 키트 (P3, Q7 — js/muster.js tbHeroUnit 과 같다): 그 대장의 기본기·특기, 지휘 패시브, 궁극기. 적이면 대신 강도 ×ULT_TUNE.tbK
        sk: CAPTAIN_CLASSES[h.cap].acts, p: CAPTAIN_CLASSES[h.cap].lead.p ? [CAPTAIN_CLASSES[h.cap].lead.p] : undefined,
        ult: CAPTAIN_CLASSES[h.cap].ult ? { key: h.cap, pow: 1 } : undefined, str: 1.25 * (CAPTAIN_CLASSES[h.cap].ult && !ally ? ULT_TUNE.tbK : 1) });
    const fi = q.tbHero != null ? q.tbHero : q.tbLead;
    // Q115 남은 곳: 대장 키를 떼어 둔 부장(h.capOdd — js/captains.js capQuarantine)은 세우지 않는다 (대장 키트가 없다)
    const real = (h) => (h && (h.kind === 'leader' || (h.cap && CAPTAIN_CLASSES[h.cap] && CAPTAINS[h.cap])) ? h : null);
    const foe = fi != null && real(tb.heroes[fi]), g1 = foe && groups.find((g) => g.side === 1);
    if (g1) { g1.units[0] = unitOf(foe, false); g1.name = `${foe.name}의 부대 (${FACTIONS[tb.f].short})`; }
    const ally = q.tbAlly != null && real(tb.heroes[q.tbAlly]);
    if (ally && FACTIONS[q.issuer]) {
      const F = FACTIONS[q.issuer];
      let g = groups.find((x) => x.side === 0 && !x.player);
      if (!g && groups.filter((x) => x.side === 0).length < MAX_GROUPS) {
        g = { side: 0, name: '', color: F.color, units: [null, ...[1, 2, 3].map((k) => { const lk = UI.h.soldierLook(q.issuer, q.id + k); return { look: lk, cls: lk.cls, str: 0.85 }; })] };
        groups.push(g);
      }
      if (g) {   // 진영당 최대 MAX_GROUPS 부대: 보낸 용병단이 자리를 다 채웠으면 이번 전투에는 나서지 않는다 (js/muster.js 와 같다)
        g.units[0] = unitOf(ally, true);
        g.name = `${ally.name}의 부대 (${F.short})`;
      }
    }
  }

  // 대형 (5인 용병대 P1, 설계안 §7 「진형(5칸)」): 대장(부대의 첫 자리)은 뒤 가운데, 앞줄 셋(위·아래·맨 앞), 뒷줄 둘(위·아래).
  // 근접은 앞줄부터, 원거리·치유는 뒷줄부터 서고, 그 줄이 차면 다른 줄로. [가로(앞쪽 +), 깊이]. 모든 쌍이 같은 편 최소 간격(SEP_X·SEP_Y 18) 이상이고
  // 세로는 ±10 안 (3부대 띠의 세로 간격 30). 여섯째부터는 뒷줄 뒤로 늘어선다 (옛 큰 용병단의 재생용)
  const FORM_CAP = [-8, 0];
  const FORM_FRONT = [[10, -10], [10, 10], [28, 0]];
  const FORM_BACK = [[-26, -9], [-26, 9]];
  // kits: 부대 단원마다 스킬 목록 (첫 자리 = 대장). -> 단원마다 [가로, 깊이]
  function formation(kits) {
    const front = FORM_FRONT.slice(), back = FORM_BACK.slice();
    return kits.map((sk, k) => {
      if (k === 0) return FORM_CAP;
      const b = sk && sk[0], melee = b && b.tgt !== 'hurt' && !b.shot;
      const first = melee ? front : back, other = melee ? back : front;
      return first.shift() || other.shift() || [-44 - 18 * (k - 5), k % 2 ? -9 : 9];
    });
  }

  // ───────── 시뮬레이션 ─────────
  // groups: plan() 결과, bias: 적 강도 배율, seed: 전투 난수
  // real: 능력치 전투일 때의 편성(spec). 유닛마다 굳혀 둔 st { hp, atk, def } 를 그대로 쓰고 강도(str)·bias 는 쓰지 않는다.
  // MOR: mr — 굴림 재생(real 없음)이 사기 규칙으로 싸울지 (보고서의 report.mr). 능력치 전투는 편성의 spec.mr 을 따른다
  function setup(groups, bias, seed, real, mr) {
    const r = rng(seed);
    const units = [];
    const gs = groups.map((g, gi) => ({ ...g, id: gi, side: g.side, units: [], routed: false, captain: null, flipped: false, downs: 0, revives: 0, heir: null, routMul: 1 }));
    const bySide = [gs.filter((g) => g.side === 0), gs.filter((g) => g.side === 1)];
    const armySize = real?.armySize || 0;
    bySide.forEach((list, side) => {
      let baseIndex=0;
      list.forEach((g, i) => {
        // 부대는 한 줄로 위아래에 늘어선다 (진영당 최대 3개). 가운데 부대는 조금 뒤에 서서 겹쳐 보이지 않게 한다.
        // 4개 부대(최종 결전 사천왕의 토벌대, paceRule 4)는 2×2: 앞 열 둘(cx 122) · 뒤 열 둘(cx 44) — 띠 넷은 겹친다 (조사 §3-②). 3개 이하는 지금 그대로
        const four = list.length === 4;
        const cy = four ? TOP + ((BOTTOM - TOP) * ((i % 2) + 0.5)) / 2 : TOP + ((BOTTOM - TOP) * (i + 0.5)) / list.length;
        const back = four ? (i < 2 ? -64 : 14) : list.length === 3 && i === 1 ? 14 : 0;
        const cx = side === 0 ? 58 - back : W - 58 + back;
        // 스킬: 직속 단원은 자기 스킬, 그 밖에는 직업 기본기 (+ 부대장은 범용 특기)
        const skillsOfUd = (ud, captain) => {
          if (ud.sk) return ud.sk;
          if (ud.mon) return monsterSkills(ud);
          const basic = (CLASS_SKILLS[ud.cls] || CLASS_SKILLS.warrior).b;
          return captain ? [basic, GENERIC_SPECIAL[ud.cls] || GENERIC_SPECIAL.warrior] : [basic];
        };
        const kits = groups[g.id].units.map((ud, k) => skillsOfUd(ud, k === 0));
        const slots = formation(kits);
        // 대회전은 진영별 5열로 전개한다. 부대 안에서 근접병이 앞선다.
        if (armySize) {
          const rows=armySize/5, step=(BOTTOM-TOP)/rows;
          const order=kits.map(([b],k)=>({k,back:b.tgt==='hurt'?2:b.shot?1:0})).sort((a,b)=>a.back-b.back);
          order.forEach(({k},j)=>{
            const n=baseIndex+j;
            const lane=(Math.floor(n/5)+Math.floor(rows/2))%rows;
            const x=113-23*(n%5), y=TOP+step*(lane+0.5);
            slots[k]=[x-(side===0?cx:W-cx),y-cy];
          });
          baseIndex+=kits.length;
          g.dense=true;
        }
        g.units = groups[g.id].units.map((ud, k) => {
          const captain = k === 0;
          const base = ud.mon ? { ...MONSTER_STATS } : { ...(CLASS_STATS[ud.cls] || CLASS_STATS.warrior) };
          if (ud.mon && ud.bigMon) { base.hp *= ud.boss ? 7 : 2.6; base.atk *= ud.boss ? 2.4 : 1.6; base.speed *= 0.85; }
          const skills = kits[k];
          let str = ud.str * (side === 1 ? bias : 1);
          if (captain) str *= 1.15;
          if (ud.doomed) str *= 0.6;
          const S = real ? ud.st : null;
          if (S && ud.mon && Stats.ARCH[ud.arch]) base.speed = Stats.ARCH[ud.arch].speed;   // 괴물의 속도는 틀이 정한다
          // 전투 패시브 (P2): 능력치 전투는 muster 가 self 곱을 st 에 이미 구웠다. 굴림 재생(강도 str)만 여기서 곱한다
          const pv = typeof mergePassives !== 'undefined' ? mergePassives(ud.p) : null;
          const hp = (S ? (real.hpScale ? Math.round(S.hp*real.hpScale) : S.hp) : base.hp * str * (captain && !ud.mon ? 1.6 : 1) * (ud.unique ? 1.15 : 1)) * (pv && !S ? pv.self.hp : 1);
          const fwd = side === 0 ? 1 : -1;
          const [sx, sy] = slots[k];
          const ox = fwd * sx, oy = sy;
          const unit = {
            g, side, captain, ...ud,
            x: cx + ox + (r() - 0.5) * 4, y: clamp(cy + oy + (r() - 0.5) * 4, TOP, BOTTOM),
            hp, maxHp: hp, atk: S ? S.atk : base.atk * str * ATK_SCALE * (pv ? pv.self.atk : 1), def: S ? S.def : 0,
            healPow: S ? S.atk * Stats.KN.HEAL_K : HEAL_POWER * str * ATK_SCALE, speed: base.speed * (0.9 + r() * 0.2),
            dealt: 0, taken: 0, healed: 0, kills: 0,   // 전투 기록용 (계산에는 쓰지 않는다)
            skills: skills.map((sk, i) => passiveSkill({ ...sk, left: i === 0 ? r() * sk.cd : sk.cd * (0.3 + r() * 0.5) }, i, pv)),
            buffs: [], stunUntil: 0, slowUntil: 0,
            pv, pa: PA0, shield: 0, dots: null, silenceUntil: 0, stealthUntil: pv ? pv.stealth : 0, tauntBy: null, tauntUntil: 0,
            alive: true, fled: false, target: null, retarget: r() * 0.5, face: side === 0 ? 1 : -1,
            moving: false, lunge: 0, flash: 0, downAt: 0, walk: r() * 10,
          };
          unit.healer = unit.skills[0].tgt === 'hurt';
          unit.reach = unit.skills[0].range;
          units.push(unit);
          return unit;
        });
        g.captain = g.units[0];
      });
    });
    const st = { r, units, groups: gs, shots: [], fx: [], t: 0, tick: 0, over: false, winner: null, endT: 0, events: [], cutins: [],
      real: !!real, rule: real ? real.rule || 'field' : null, limit: real && real.limit === 0 && real.rule !== 'hold' ? Infinity : real?.limit || MAX_TIME, end: null };
    if (armySize) {
      st.armySize=armySize;
      st.raidBoss=units.find(u=>u.raidSize);
    }
    if (armySize && real.frontVersion===1) deployFronts(st);
    if(real){
      for(const g of gs)if(!g.side){
        g.audit={};
        if(g.waiting)g.audit.relief={mode:g.plan?.relief||'auto'};
      }
      if(st.raidBoss)st.sectors=[{at:0,phase:0,downs:0}];
    }
    st.balance=real?.balance||1;
    st.planned=gs.filter(g=>g.plan);
    if(real?.warOrders && st.fronts){
      st.war=true;
      if(!units.some(u=>u.side===1&&(u.general||u.champ||u.rivalChief))){
        const chief=st.fronts[1][1].chief;
        if(chief)chief.fieldGeneral=true;
      }
      for(const g of st.planned)g.duty=g.plan.duty;
    }
    st.thoughtSeed = seed;
    if ([1,2].includes(real?.ground?.version)) prepareGround(st,real.ground);
    if(real?.ramEscort===1) assignEscort(st);
    if(real?.breachAdvance===1) st.breachAdvance=true;
    fieldCommand(st);
    passiveStart(st);
    ultStart(st);
    // MOR: 사기 규칙 (spec.mr). 옛 편성은 st.mor 이 없어 옛 후퇴·패주 규칙 그대로 (기록 해시 그대로)
    if ((real ? real.mr : mr) && typeof Morale !== 'undefined') Morale.init(st, real ? real.mor : null, MOR_H);
    return st;
  }
  // MOR: 사기 엔진(js/morale.js)이 쓰는 전투 도우미 — 공포 저항 = 기절 저항 (면역 1)
  const MOR_H = {
    res(u, t) {
      if ((u.pv && u.pv.self.stunImm) || (u.buffs.length && u.buffs.some((b) => b.imm && b.until > t))) return 1;
      return min(0.8, u.pa.stunRes + (u.pv ? u.pv.self.stunRes : 0) + (u.buffs.length ? buffSum(u, 'stunRes', t) : 0));
    },
  };

  const groupAlive = (g) => g.units.filter((u) => u.alive && !u.fled);
  // MOR: 혼합 무리(보스 + 호위)에서 따로 떠난 유닛은 u.g 가 그 무리의 「떠남 표」(js/morale.js leaveUnits)라 빠진다. 옛 편성은 늘 u.g === g (그대로)
  const sideActive = (st, side) => st.groups.some((g) => g.side === side && !g.routed && g.units.some((u) => u.alive && !u.fled && u.g === g));
  // Math.hypot 은 느려서 (전투 찾기가 한 판을 여러 번 시뮬레이션한다) 제곱근으로 직접 잰다
  const { sqrt, max, min, abs } = Math;
  const dist = (a, b) => { const dx = a.x - b.x, dy = a.y - b.y; return sqrt(dx * dx + dy * dy); };
  const len2 = (x, y) => sqrt(x * x + y * y);
  const meleeDist = (a, b) => { const dx = a.x - b.x, dy = (a.y - b.y) * DEPTH; return sqrt(dx * dx + dy * dy); };
  const sizeOf = (u) => (u.scale > 1 ? u.scale * 4 : 0);
  const isMelee = (u) => !u.healer && !u.skills[0].shot;

  // 근접 교전 자리 배정: 목표마다 자리(MELEE_SLOTS)를 나눠 쥐어, 여럿이 한 점에 겹쳐 서지 않게 한다.
  // 자리 주인은 그 목표를 계속 노리는 동안만 유효하다 (목표를 바꾸거나 쓰러지면 자리가 빈다).
  const holdsSlot = (a, t, i) => a.alive && !a.fled && !a.g.routed && a.target === t && a.slotOf === t && a.slot === i;
  const slotFree = (t, i, u) => { const a = t.slots[i]; return !a || a === u || !holdsSlot(a, t, i); };
  const slotAt = (t, i, s) => {
    const [ox, oy] = MELEE_SLOTS[i];
    const y = clamp(t.y + oy, TOP, BOTTOM), ny = (y - t.y) / (SEP_FOE_Y + sizeOf(t) * 0.5);
    // 위·아래 경계에 눌려 자리가 목표에 가까워지면 그만큼 옆으로 물린다 (적과의 간격 타원 밖)
    const ax = max(abs(ox) + sizeOf(t), (SEP_FOE_X + sizeOf(t) * 0.75) * sqrt(max(0, 1.08 - ny * ny)));
    return { x: t.x + (ox >= 0 ? s : -s) * ax, y };
  };
  // 목표 곁에 이미 붙은 다른 근접 공격자 수 (다 찼으면 Infinity)
  function crowdOf(t, u) {
    if (!t.slots) return 0;
    let n = 0;
    for (let i = 0; i < slotCount(t); i++) if (!slotFree(t, i, u)) n++;
    return n >= meleeCap(t) ? Infinity : n;
  }
  // 자리를 고를 때, 이미 다른 몸이 서 있는 자리는 건너뛴다 (가 봐야 비켜 달라고 밀 수밖에 없다)
  function spotTaken(p, u, t, live) {
    for (const o of live) {
      if (o.x <= p.x - 29 || o.x >= p.x + 29 || o.y <= p.y - 24 || o.y >= p.y + 24 || o === u || o === t || !o.alive || o.moving) continue;
      const same = o.side === u.side, big = sizeOf(u) + sizeOf(o);
      const mx = spacingX(u.g,same) + big * 0.75, my = spacingY(u.g,same) + big * 0.5;
      const dx = (o.x - p.x) / mx, dy = (o.y - p.y) / my;
      if (dx * dx + dy * dy < 0.64) return true;
    }
    return false;
  }
  // u 가 t 를 칠 자리 (자리가 다 찼으면 null)
  function slotPos(t, u, live) {
    if (!t.slots) t.slots = [];
    if (u.slotOf !== t || u.slot < 0 || t.slots[u.slot] !== u) {
      // 새로 자리를 잡는다: 빈자리 중 가장 가까운 곳. 다가오는 쪽(왼쪽/오른쪽)은 이때 정해 둔다.
      const s = u.x <= t.x ? -1 : 1;
      const full = crowdOf(t, u) === Infinity;
      let best = -1, bd = Infinity;
      for (let i = 0; i < slotCount(t) && !full; i++) {
        if (!slotFree(t, i, u)) continue;
        const p = slotAt(t, i, s);
        const d = len2(p.x - u.x, p.y - u.y) + (spotTaken(p, u, t, live) ? 1000 : 0);
        if (d < bd) { bd = d; best = i; }
      }
      u.slotOf = t; u.slot = best; u.slotSide = s;
      if (best < 0) return null;
      t.slots[best] = u;
    }
    return slotAt(t, u.slot, u.slotSide);
  }

  // 길 비키기: 가는 길 앞에 서 있는 몸(아군·적, 내 목표는 빼고)이 있으면 그 옆을 겨눠 돌아간다 (밀고 지나가지 않게).
  // 피할 쪽은 한 번 정하면 같은 몸을 지날 때까지 유지한다 (좌우로 떨지 않게). 위·아래 경계 밖으로는 돌지 않는다.
  const STEER_LOOK = 2.2, STEER_CLR = 1.2;
  function steer(u, live, mx, my, gx, gy, tg) {
    const ml = len2(mx, my) || 1, dx = mx / ml, dy = my / ml;
    let best = null, bA = Infinity, bLat = 0, bMX = 0, bMY = 0, bnx = 0, bny = 0;
    const rxMax = STEER_LOOK * (SEP_X + (sizeOf(u) + 12) * 0.75);
    const ryMax = STEER_LOOK * (SEP_Y + (sizeOf(u) + 12) * 0.5);
    for (const o of live) {
      if (o.x <= u.x - rxMax || o.x >= u.x + rxMax || o.y <= u.y - ryMax || o.y >= u.y + ryMax) continue;
      if (o === u || o === tg || !o.alive || o.fled || (o.side === u.side && (u.g.routed || o.g.routed))) continue;
      if (u.sq && o.side === u.side && !o.moving) continue;   // 비집고 지나가는 중 (SQUEEZE): 서 있는 아군은 돌아가지 않는다
      if (o.moving && (o.vx || 0) * dx + (o.vy || 0) * dy > 0.7 * u.speed * DT) continue;  // 같은 쪽으로 비슷하게 가는 몸은 따라간다
      const same = o.side === u.side, big = sizeOf(u) + sizeOf(o);
      const MX = spacingX(u.g,same) + big * 0.75, MY = spacingY(u.g,same) + big * 0.5;
      const rx = (o.x - u.x) / MX, ry = (o.y - u.y) / MY;
      if (rx > STEER_LOOK || rx < -STEER_LOOK || ry > STEER_LOOK || ry < -STEER_LOOK) continue;
      let nx = dx / MX, ny = dy / MY; const nl = len2(nx, ny) || 1; nx /= nl; ny /= nl;
      const along = rx * nx + ry * ny;
      if (along <= 0 || along > STEER_LOOK || along >= bA) continue;
      const lat = -rx * ny + ry * nx;
      if (lat >= 1 || lat <= -1) continue;
      const gAlong = ((gx - u.x) / MX) * nx + ((gy - u.y) / MY) * ny;
      if (gAlong < along - 0.6) continue;           // 목적지가 그 몸보다 앞이면 피할 것 없다
      best = o; bA = along; bLat = lat; bMX = MX; bMY = MY; bnx = nx; bny = ny;
    }
    if (!best) { u.avoid = null; return null; }
    let s = u.avoid && u.avoid.o === best ? u.avoid.s : (bLat > 0.08 ? -1 : bLat < -0.08 ? 1 : (u.y < (TOP + BOTTOM) / 2 ? 1 : -1) * (bny >= 0 ? 1 : -1) || 1);
    const way = (k) => ({ x: best.x + k * -bny * STEER_CLR * bMX, y: best.y + k * bnx * STEER_CLR * bMY });
    let w = way(s);
    if (w.y < TOP || w.y > BOTTOM) { const w2 = way(-s); if (w2.y >= TOP && w2.y <= BOTTOM) { s = -s; w = w2; } else w.y = clamp(w.y, TOP, BOTTOM); }
    u.avoid = { o: best, s };
    let ax = w.x - u.x, ay = w.y - u.y; const al = len2(ax, ay) || 1; ax /= al; ay /= al;
    if (ax * dx + ay * dy < 0) { ax = s * -dy; ay = s * dx; }   // 뒤로 돌지는 않는다: 옆으로 비킨다
    return [ax, ay];
  }
  const GHOST_FAR = 20;
  const SQUEEZE = 2;                 // 거듭 막힌 걸음이 서 있는 아군을 지나갈 수 있는 시간(초)
  const GAIN = 2, STALL = 3;         // 닿지 못한 걸음이 목표와의 거리를 GAIN(px)도 못 줄인 채 STALL 초를 걸으면 막힌 것으로 친다
  // 주인 지적(2026-11-28): 근접 적에게 붙은 원거리 유닛이 화면 끝까지 몸으로 밀려 가는 것처럼 보였다. 까닭은 겹침이 아니라 뒷걸음이었다 —
  // 0.6배 빠르기로 쉬지 않고 물러나는 원거리를 더 빠른 근접이 사거리 끝(약 16px)에 붙어 따라와, 둘이 함께 평균 50px 을 미끄러져 가장자리에 박혔다.
  // 주인 기준: 쫓고 쫓기는 것은 괜찮지만 몸으로 밀리는 것처럼 보이면 안 된다 (근접이 제자리에서 휘두르는 동안 원거리가 빠지는 것은 괜찮다).
  const HOLD = 0.35;                 // 공격·치유를 쓴 몸은 그 동작(화면 0.28~0.5초) 동안 제자리에 선다 — 휘두르며·쏘며 미끄러지지 않게
  const BACK_ROOM = 30, BACK_ROOM_Y = 12;   // 물러나는 원거리는 가장자리에서 이만큼 안쪽까지만 간다 (그 앞에서는 선 채로 싸우거나 옆으로 비킨다)
  // 2판 (주인 검토 2026-11-28): 1판은 휘두르는 틱에 곧바로 물러나, 맞아 번쩍이는 몸이 휘두르는 그림과 겹친 채 6px 씩 뒤로 빠졌다 — 한 대씩 맞아 밀려나는 것처럼 보였고
  // 물러날 때마다 두 번 돌아섰다 (마법사 11초에 30번). 이제 물러서기는 한 번의 「달리기」다:
  //  · 맞는 반응(번쩍임·흔들림 0.18초)이 제자리에서 끝난 뒤(RUN_DELAY) 시작한다 — 나를 노리고 붙은 근접 적이 모두 회복 중일 때만
  //    (마지막 공격에서 RUN_DELAY 가 지났고 다음 공격까지 RUN_SAFE 넘게 남았다, 또는 기절). 달리는 몸은 근접 공격 거리를 0.1초 안에 벗어난다.
  //  · 한 번 달리면 RUN_MIN~RUN_MAX 초 동안 이어 달린다 (근접 공격 거리에서 RUN_GAP_OK 만큼 벌어졌거나, RUN_MIN 이 지나 쏠 준비가 됐으면 멈춘다).
  //    달리는 동안은 쏘지 않는다: 다 달린 뒤 한 번 돌아서서 쏜다. 다음 달리기는 RUN_REST 초 뒤부터 (그 사이에는 선 채로 쏘고 맞는다).
  //  · 달아나는 표적 곁(RUN_NEAR 안)의 근접 적은 그 달리기가 끝날 때까지 제자리에서 기다렸다가 쫓는다 — 함께 붙어 움직이지 않는다 (몸으로 미는 것처럼 보이지 않게).
  // 빠르기는 그대로다 (달리기는 제 빠르기).
  const RETARGET_KEEP = 12;          // 원거리 표적 바꾸기의 여유(px, 위 목표 재선정 점수)
  const RUN_DELAY = 0.2, RUN_PAD = 4, RUN_SAFE = 0.3, RUN_MIN = 0.55, RUN_MAX = 0.8, RUN_GAP_OK = 16, RUN_REST = 2.5, RUN_NEAR = 30;
  // 원거리 u 가 물러날 방향 (물러나지 않으면 null). dir 이 없으면 새로 달리기를 시작하는 것이다: 붙은 근접 적이 모두 회복 중인지 보고,
  // 표적과 가까이 붙은 근접 적들 모두에게서 멀어지는 쪽을 고른 뒤 아군 쪽(아군 무리의 가운데)으로 반쯤 꺾는다 — 양쪽에서 붙었으면 달리지 않는다.
  // dir(달리기를 시작할 때 고른 방향)이 있으면 그 방향을 그대로 쓴다 (달리는 도중에 돌아서지 않게).
  // 가장자리로 가는 성분은 BACK_ROOM 앞에서 지운다. 적(표적) 쪽으로는 가지 않는다.
  function backOff(st, u, live, dx, dy, d, dir) {
    let ax, ay;
    if (dir) { ax = dir[0]; ay = dir[1]; }
    else {
      if (st.t - (u.hitT == null ? -9 : u.hitT) < RUN_DELAY - 1e-6) return null;   // 맞은 반응(번쩍임)이 아직 끝나지 않았다 — 누구에게 맞았든
      // 날아오는 화살·마법이 곧 닿으면 그것도 맞은 것으로 친다 (탄은 유닛 이동 뒤에 처리되므로 hitT 로는 이 틱의 명중을 못 본다)
      for (const sh of st.shots) if (sh.to === u && !sh.heal && len2(sh.to.x - sh.x, sh.to.y - 9 - sh.y) <= sh.speed * RUN_DELAY) return null;
      ax = -dx / d; ay = -dy / d;
      for (const e of live) {
        if (e.side === u.side || e.g.routed || !isMelee(e)) continue;
        const md = meleeDist(e, u) - sizeOf(e), near = (e.skills[0].range + BODY) * 2, sp = e.skills[1];
        // 곁의 근접 적의 특기가 곧 준비된다: 특기는 닿는 아무에게나 먼저 쓴다 (돌진은 60px 밖에서도)
        if (sp && sp.tgt !== 'hurt' && e.stunUntil <= st.t && sp.left < RUN_SAFE && md < (sp.dash ? max(near, 60) : near)) return null;
        if (md >= near) continue;
        if (e.stunUntil <= st.t) {
          if (e.target === u && (st.t < (e.hold || -9) - HOLD + RUN_DELAY || e.skills[0].left < RUN_SAFE)) return null;
          // 다른 몸을 노리는 근접도 공격이 곧 준비되고 나에게 닿는 거리면 이번 틱 뒤쪽에서 나로 표적을 바꿔 칠 수 있다 (나보다 뒤에 움직이는 몸) — 그때도 달리지 않는다
          if (e.target !== u && e.skills[0].left < RUN_SAFE && md + sizeOf(e) <= e.skills[0].range + sizeOf(u) + BODY + RUN_PAD) return null;
        }
        if (e === u.target) continue;
        const ex = u.x - e.x, ey = u.y - e.y, el = len2(ex, ey) || 1;
        ax += ex / el; ay += ey / el;
      }
      let cx = 0, cy = 0, n = 0;
      for (const a of live) if (a.side === u.side && a !== u && !a.g.routed) { cx += a.x; cy += a.y; n++; }
      if (n) { const bx = cx / n - u.x, by = cy / n - u.y, bl = len2(bx, by); if (bl > 1) { ax += (bx / bl) * 0.5; ay += (by / bl) * 0.5; } }
    }
    // 새로 달리기 시작할 때는 RUN_LOOK px 앞의 자리로 가장자리를 본다 — 한두 걸음 만에 BACK_ROOM 에 걸려 멈추면 돌아서기만 두 번 한다
    const e = EDGE + sizeOf(u) * EDGE_BIG, l0 = dir ? 0 : RUN_LOOK / (len2(ax, ay) || 1), x = u.x + ax * l0, y = u.y + ay * l0;
    if ((ax < 0 && x < e + BACK_ROOM) || (ax > 0 && x > W - e - BACK_ROOM)) ax = 0;
    if ((ay < 0 && y < TOP + BACK_ROOM_Y) || (ay > 0 && y > BOTTOM - BACK_ROOM_Y)) ay = 0;
    const l = len2(ax, ay);
    if (l < 0.35 || ax * dx + ay * dy > 0) return null;
    return [ax / l, ay / l];
  }
  // 달리기를 이어 갈지: 나를 노리는 가까운 근접 적과의 틈(그 적의 공격 거리 밖으로 벌어진 px)과 따라붙었는지.
  // 앞이 막혀 지난 틱에 달린 쪽으로 걸음의 3할도 못 나아갔으면 (몸에 막혀 떠밀리면) 멈춘다 — 달리는 쪽과 반대로 미끄러지지 않게
  function keepRunning(st, u, live, basic) {
    const el = st.t - u.run;
    if (el >= RUN_MAX || u.blocked > 0) return false;
    if (el > DT * 1.5 && (u.vx || 0) * u.runDir[0] + (u.vy || 0) * u.runDir[1] < u.speed * DT * 0.3) return false;
    let gap = Infinity;
    for (const e of live) {
      if (e.side === u.side || e.target !== u || e.g.routed || !isMelee(e)) continue;
      const g = meleeDist(e, u) - (e.skills[0].range + sizeOf(u) + BODY);
      if (g < gap) gap = g;
      if (g < 3 && e.moving && st.t - u.run > 0.15) return false;   // 따라붙었다: 선다
    }
    return el < RUN_MIN || (gap < RUN_GAP_OK && basic.left > 0);
  }
  // 달릴 쪽 RUN_LOOK px 앞에 몸(아군·적)이 깊이 서 있으면 달리기를 시작하지 않는다 — 몇 걸음 만에 막혀 서면 돌아서기만 두 번 한다
  const RUN_LOOK = 10;
  function clearAhead(u, live, mx, my) {
    const px = u.x + mx * RUN_LOOK, py = u.y + my * RUN_LOOK;
    for (const o of live) {
      if (o === u || o.x <= px - 36 || o.x >= px + 36 || o.y <= py - 30 || o.y >= py + 30) continue;
      const same = o.side === u.side, big = sizeOf(u) + sizeOf(o);
      const sx = spacingX(u.g,same) + big * 0.75, sy = spacingY(u.g,same) + big * 0.5;
      const ox = o.x - u.x, oy = o.y - u.y;
      if (ox * mx + oy * my <= 0) continue;   // 뒤나 옆에 선 몸은 상관없다
      const nx = (o.x - px) / sx, ny = (o.y - py) / sy;
      if (nx * nx + ny * ny < 0.6) return false;
    }
    return true;
  }
  // 달리기 첫 걸음을 미리 걸어 본다: 달릴 때와 같은 비켜 가기(steer)로 꺾은 쪽으로 한 걸음 내딛고, 겹침 방지(아래)가 그 자리의 몸들에게서
  // 물릴 만큼을 빼 본다. 남는 걸음이 달릴 쪽(bk)으로 한 걸음의 RUN_FREE 배도 안 되면 (막혀 제자리에 서거나 옆·뒤로 밀릴 걸음이면) 달리지 않는다 — 돌아서지도 않는다.
  // 걸을 수 있으면 그 꺾은 방향을 돌려준다 (첫 틱에 그대로 쓴다)
  const RUN_FREE = 0.5;
  function runStep(u, live, bk, tg, SPD) {
    let mx = bk[0], my = bk[1];
    const sv = steer(u, live, mx, my, u.x + mx * 40, u.y + my * 40, tg);
    if (sv) { mx = sv[0]; my = sv[1]; }
    const step = SPD * DT, ee = EDGE + sizeOf(u) * EDGE_BIG;
    let px = clamp(u.x + mx * step, ee, W - ee), py = clamp(u.y + my * step, TOP, BOTTOM);
    for (const o of live) {
      if (o === u || !o.alive || o.fled || o.x <= px - 36 || o.x >= px + 36 || o.y <= py - 30 || o.y >= py + 30) continue;
      const same = o.side === u.side;
      if (same && o.g.routed) continue;
      const big = sizeOf(u) + sizeOf(o), sx = spacingX(u.g,same) + big * 0.75, sy = spacingY(u.g,same) + big * 0.5;
      const nx = (o.x - px) / sx, ny = (o.y - py) / sy, nd = sqrt(nx * nx + ny * ny);
      if (nd >= 1 || nd < 1e-6) continue;
      const om = o.x !== o.ox || o.y !== o.oy || o.moving;   // 이번 틱에 (또는 지난 틱에) 제 발로 움직인 몸은 반씩 비킨다
      const p = om ? (1 - nd) * 0.5 : (same ? (u.far ? 0 : 0.85) : 1) - nd;
      if (p <= 0) continue;
      px -= (nx / nd) * p * sx; py -= (ny / nd) * p * sy * 0.8;
    }
    px = clamp(px, ee, W - ee); py = clamp(py, TOP, BOTTOM);
    return (px - u.x) * bk[0] + (py - u.y) * bk[1] >= step * RUN_FREE ? [mx, my] : null;
  }
  const endRun = (st, u) => { if (u.run != null) { u.run = null; u.runNext = st.t + RUN_REST; } };
  // 원거리·치유: 서 있는 아군과 몸이 깊이 겹친 채로는 멈추지 않는다 (조금 더 걸어 나가 선다)
  function crowdedAt(u, live) {
    for (const o of live) {
      if (o.x <= u.x - 28 || o.x >= u.x + 28 || o.y <= u.y - 24 || o.y >= u.y + 24) continue;
      if (o === u || !o.alive || o.moving || o.side !== u.side) continue;
      const big = sizeOf(u) + sizeOf(o), mx = spacingX(u.g,true) + big * 0.75, my = spacingY(u.g,true) + big * 0.5;
      const dx = (o.x - u.x) / mx, dy = (o.y - u.y) / my;
      if (dx * dx + dy * dy < 0.6) return true;
    }
    return false;
  }
  const buffSum = (u, k, t) => u.buffs.reduce((a, b) => a + (b.until > t ? (b[k] || 0) : 0), 0);
  // 지휘 오라의 중심: 대장, 대장이 쓰러졌으면 지휘를 이은 단원 (오스윈의 「기사단 전법」, 설계안 §5.2 — 없으면 null)
  const auraCenter = (g) => (g.captain.alive ? g.captain : g.heir && g.heir.alive ? g.heir : null);
  const atkMul = (u, t) => {
    const cap = auraCenter(u.g);
    const aura = cap && cap !== u && len2(cap.x - u.x, cap.y - u.y) < 60 ? 1.1 : 1; // 대장 곁의 대원은 힘이 난다
    return max(0.2, 1 + buffSum(u, 'atk', t) + (u.pv || u.pa !== PA0 ? passiveAtk(u) : 0)) * aura;
  };
  const defMul = (u, t, src) => 1 - min(0.6, buffSum(u, 'def', t) + (u.pv || u.pa !== PA0 ? passiveDr(u, src) : 0));

  // 버프·약화 한 조각: atk 공격, def 받는 피해 −, spd 이동, stunRes 기절 저항, vuln 받는 피해 + (표식), heal 받는 치유 (−: 치유 감소), miss 기본기 빗나감.
  // key 가 있으면 같은 key 의 앞 조각을 새것으로 바꾼다 (같은 이름은 쌓이지 않는다, 설계안 §2.2)
  function addBuff(st, u, b, key) {
    if (!b) return;
    if (key) u.buffs = u.buffs.filter((x) => x.key !== key);
    const o = { atk: b.atk || 0, def: b.def || 0, until: st.t + b.dur };
    if (b.spd) o.spd = b.spd;
    if (b.stunRes) o.stunRes = b.stunRes;
    if (b.vuln) o.vuln = b.vuln;
    if (b.heal) o.heal = b.heal;
    if (b.miss) o.miss = b.miss;
    if (b.imm) o.imm = 1;          // 기절 면역 (궁극기)
    if (b.cdr) o.cdr = b.cdr;      // 기본기·특기 대기 감소 (궁극기 — 오라 cdr 와 합해 40% 상한)
    if (key) o.key = key;
    u.buffs.push(o);
  }

  // ───────── 전투 패시브 (5인 용병대 P2, 설계안 §2.2) ─────────
  // 결정적이다: 전투 난수(st.r)만 쓴다. 오라·약화·지속 피해·도발·포격은 PT 틱(0.25초)마다, 나머지는 사건(맞음·쓰러짐·처치·특기) 때.
  // 패시브가 하나도 없는 전투(st.pp 거짓)는 VER 3 과 같은 계산을 한다 (곱 1·합 0 만 더한다)
  const PT = 5;
  const PA0 = Object.freeze({ atk: 0, dr: 0, spd: 0, cdr: 0, regen: 0, range: 0, stunRes: 0, healIn: 0, exec: 0, aoe: 1, bigDr: 0, miss: 0 });
  const AURA_KEYS = ['atk', 'dr', 'spd', 'cdr', 'regen', 'range', 'stunRes', 'healIn', 'exec', 'aoe', 'bigDr'];
  const PREF = 70;                  // 노림(prefer)에 맞는 적의 목표 점수 덤 (px)
  const isBig = (e) => !!(e.boss || e.bigMon || e.captain);
  // 궁극기 조건의 「큰 적」 (P3, 해석): 보스·큰 괴물(ENEMIES 의 big — 무리 우두머리로 커진 작은 괴물은 아니다)·이름 있는 적장(봉인의 속삭임 부장).
  // 설계안 §4.1 이 「드문 조건」으로 본 것 — 패시브의 vsBig(isBig: 모든 무리 우두머리 포함)과 다르다
  const isHuge = (e) => !!(e.boss || (e.mon && typeof ENEMIES !== 'undefined' && ENEMIES[e.mon] && ENEMIES[e.mon].big) || (e.unique && !e.g.player));
  const isBack = (e) => !!(e.healer || (e.skills[0] && e.skills[0].shot));
  const isCaster = (e) => !!(e.healer || (e.skills[0] && e.skills[0].shot && e.skills[0].shot !== 'arrow' && e.skills[0].shot !== 'dagger'));
  const ratio = (u) => u.hp / u.maxHp;
  // 스킬 사본에 자기 패시브를 굽는다 (사거리 +, 범위 ×, 흡혈 +, 방어 무시 +). range0·aoe0 은 오라(사거리·범위)가 더하는 기준
  function passiveSkill(sk, i, pv) {
    if (pv) {
      const s = pv.self;
      if (s.range && sk.shot && sk.tgt === 'enemy') sk.range += s.range;
      if (s.aoe !== 1 && sk.aoe) sk.aoe *= s.aoe;
      if (s.drain && i === 0 && sk.tgt === 'enemy') sk.drain = (sk.drain || 0) + s.drain;
      if (s.pierce && sk.tgt === 'enemy') sk.pierce = min(0.8, (sk.pierce != null ? sk.pierce : (typeof Stats !== 'undefined' && Stats.KN.PIERCE[sk.shot]) || 0) + s.pierce);
    }
    sk.range0 = sk.range; sk.aoe0 = sk.aoe;
    return sk;
  }
  function passiveAtk(u) {
    let a = u.pa.atk;
    const v = u.pv;
    if (v) {
      for (const l of v.lowHp) if (l.atk && ratio(u) <= l.at) a += l.atk;
      if (u.killAtk) a += u.killAtk;
    }
    return a;
  }
  function passiveDr(u, src) {
    let d = u.pa.dr;
    if (src && isBig(src)) d += u.pa.bigDr;
    if (u.pv) for (const l of u.pv.lowHp) if (l.dr && ratio(u) <= l.at) d += l.dr;
    return d;
  }
  const healMul = (u, t) => max(0.1, 1 + u.pa.healIn + buffSum(u, 'heal', t));
  function heal(st, u, amt) {
    if (!u.alive || amt <= 0) return 0;
    const before = u.hp;
    u.hp = min(u.maxHp, u.hp + amt * healMul(u, st.t));
    return u.hp - before;
  }
  function setShield(u, amt) { if (amt > u.shield) u.shield = amt; }   // 보호막은 하나 — 더 클 때만 덮어쓴다
  // 기절: 보스 ×0.3·큰 적 ×0.6 (지금 규칙), 기절 저항 (오라 + 자기 + 버프, 합 80% 상한), 기절 면역
  function stunFor(st, e, d) {
    if (!d || !e.alive) return;
    if (st.ultUnits && st.ultUnits.length) { e.stunTry = st.t; st.ultPoke = true; }   // 궁극기 「(자기·아군이) 기절당하면」 — 면역으로 막아도 센다
    if (e.pv && e.pv.self.stunImm) return;
    if (e.buffs.length && e.buffs.some((b) => b.imm && b.until > st.t)) return;
    const res = e.pv || e.pa !== PA0 || e.buffs.length ? min(0.8, e.pa.stunRes + (e.pv ? e.pv.self.stunRes : 0) + buffSum(e, 'stunRes', st.t)) : 0;
    e.stunUntil = max(e.stunUntil, st.t + d * (e.boss ? 0.3 : e.bigMon ? 0.6 : 1) * (1 - res));
  }
  // 지속 피해: [초당 배율, 초, 쌓임]. 시전자의 그때 공격력으로 초당 피해를 굳힌다 (능력치 전투는 저주처럼 방어 절반 관통)
  function addDot(st, u, e, dot, key) {
    if (!e.alive) return;
    const A = u.atk * atkMul(u, st.t);
    const per = A * dot[0] * (st.real ? Stats.KN.K * A / (A + e.def * 0.5) : 1);
    const list = e.dots || (e.dots = []);
    const mine = list.filter((d) => d.key === key);
    const cap = dot[2] || 1;
    if (mine.length >= cap) { mine.sort((a, b) => a.until - b.until); list.splice(list.indexOf(mine[0]), 1); }
    list.push({ key, per, until: st.t + dot[1], src: u });
  }
  function onHitFx(st, u, e, list, primary) {
    for (const h of list) {
      if (!e.alive) return;
      // 한 번에 한 명(one): 표식과 이동 − 를 함께 옮긴다 — 앞 대상에게서 둘 다 지운다
      const id = h.one ? (u.markOnId = st.units.indexOf(u)) : '';
      if (h.one && primary && u.markOn && u.markOn !== e) {
        const km = `mark:${h.name}${id}`, kh = `hob:${h.name}${id}`;
        u.markOn.buffs = u.markOn.buffs.filter((b) => b.key !== km && b.key !== kh);
      }
      if (h.mark && (!h.one || primary)) {
        addBuff(st, e, { vuln: h.mark[0], dur: h.mark[1] }, `mark:${h.name}${id}`);
        if (h.one) u.markOn = e;
      }
      if (h.hobble && (!h.one || primary)) addBuff(st, e, { spd: -h.hobble[0], dur: h.hobble[1] }, `hob:${h.name}${id}`);
      if (h.one && primary) u.markOn = e;
      if (h.slow) e.slowUntil = max(e.slowUntil || 0, st.t + h.slow * (e.boss ? 0.4 : e.bigMon ? 0.7 : 1));
      if (h.dot) addDot(st, u, e, h.dot, `dot:${h.name}:${st.units.indexOf(u)}`);
      if (h.antiheal) addBuff(st, e, { heal: -h.antiheal[0], dur: h.antiheal[1] }, `ah:${h.name}`);
      if (h.silence) e.silenceUntil = max(e.silenceUntil, st.t + h.silence * (e.boss ? 0.5 : 1));
      if (h.weaken) addBuff(st, e, { atk: -h.weaken[0], dur: h.weaken[1] }, `wk:${h.name}`);
    }
  }
  // 전투 시작: 시작 효과(opening)·은신·소환·포격 시계. 패시브가 하나라도 있으면 st.pp
  function passiveStart(st) {
    st.pp = st.units.some((u) => u.pv || u.ult || u.skills.some((sk) => sk.dot) || u.raidPhases?.some(sk=>sk.dot));   // 궁극기(P3)가 있는 전투도 (빗나감·표식·보호막 규칙을 쓴다)
    if (!st.pp) return;
    st.provAura = st.units.filter((u) => u.pv && (u.pv.aura.length || u.pv.debuff.length || u.pv.allyDown.length));
    st.provGuard = st.units.filter((u) => u.pv && u.pv.guard);
    st.provTaunt = st.units.filter((u) => u.pv && u.pv.taunt);
    st.provEvery = st.units.filter((u) => u.pv && u.pv.every);
    st.provMisc = st.units.filter((u) => u.pv && (u.pv.succeed || u.pv.unstun));
    st.groups.forEach((g) => { g.routMul = g.units.reduce((m, u) => (u.pv ? min(m, u.pv.routMul) : m), 1); });
    for (const u of st.units.slice()) {
      const v = u.pv;
      if (!v) continue;
      v.opening.forEach((o) => {
        const who = o.scope === 'group' ? u.g.units.filter((q) => !o.ranged || (!q.healer && q.skills[0].shot)) : [u];
        who.forEach((q) => {
          if (o.atk || o.dr || o.spd) addBuff(st, q, { atk: o.atk, def: o.dr, spd: o.spd, dur: o.dur }, `op:${v.names.join('/')}:${o.atk || 0}:${o.spd || 0}`);
          if (o.shield) setShield(q, q.maxHp * o.shield);
        });
      });
      if (v.taunt) u.tauntNext = 0;
      if (v.every) { u.everyNext = v.every.cd; u.everySk = { name: v.names[0], tgt: 'enemy', shot: 'fire', dmg: v.every.dmg, aoe: v.every.aoe, cd: v.every.cd, range: 200 }; }
      if (v.summon) for (let i = 0; i < v.summon.n; i++) summonOf(st, u, v.summon, i);
    }
  }
  // 소환수 (오르가의 늑대): 같은 용병단의 임시 단위 — 부대 명단(g.units)에 넣지 않아 패주·후퇴·기록·결판에서 빠진다
  function summonOf(st, u, s, i) {
    const fwd = u.side === 0 ? 1 : -1;
    const w = {
      g: u.g, side: u.side, captain: false, summon: true, owner: u, mon: '들늑대', scale: 1, named: undefined,
      x: u.x + fwd * 14, y: clamp(u.y + (i % 2 ? -12 : 12), TOP, BOTTOM),
      hp: u.maxHp * s.hp, maxHp: u.maxHp * s.hp, atk: u.atk * s.atk, def: u.def * 0.5, healPow: 0, speed: 34,
      dealt: 0, taken: 0, healed: 0, kills: 0,
      skills: [{ ...SK.melee('물어뜯기', 1, 1.0), left: 0.3 + 0.2 * i, range0: 11 }],
      buffs: [], stunUntil: 0, slowUntil: 0, pv: null, pa: PA0, shield: 0, dots: null, silenceUntil: 0, stealthUntil: 0, tauntBy: null, tauntUntil: 0,
      alive: true, fled: false, target: null, retarget: 0.2 + 0.1 * i, face: fwd, moving: false, lunge: 0, flash: 0, downAt: 0, walk: i * 3,
    };
    w.healer = false; w.reach = 11;
    st.units.push(w);
    return w;
  }
  // PT 틱마다: 오라·약화 다시 셈, 회복, 사거리·범위, 대신 맞기 보호자, 지휘 승계, 기절 풀림, 지속 피해, 도발, 포격
  function passiveTick(st, live) {
    const t = st.t;
    for (const u of live) { if (u.buffs.length) u.buffs = u.buffs.filter((b) => b.until > t); u.acc = null; }
    const put = (u, name, k, v) => {
      const a = u.acc || (u.acc = {});
      const m = a[k] || (a[k] = {});
      if (!(name in m) || m[name] < v) m[name] = v;   // 같은 이름은 가장 큰 것 하나
    };
    for (const p of st.provAura) {
      if (!p.alive || p.fled || p.g.routed) continue;
      const v = p.pv;
      for (const a of v.aura) {
        for (const q of p.g.units) {
          if (!q.alive || q.fled) continue;
          if (a.r !== 'group' && dist(p, q) > a.r) continue;
          if ((a.cls && q.cls !== a.cls) || (a.back && !isBack(q)) || (a.ranged && (q.healer || !q.skills[0].shot))) continue;
          for (const k of AURA_KEYS) if (a[k]) put(q, a.name, k, k === 'aoe' ? a[k] - 1 : a[k]);
        }
      }
      for (const d of v.debuff) {
        for (const e of live) {
          if (e.side === p.side || dist(p, e) > d.r) continue;
          if (d.atk) put(e, d.name, 'datk', d.atk);
          if (d.spd) put(e, d.name, 'dspd', d.spd);
          if (d.heal) put(e, d.name, 'dheal', d.heal);
          if (d.miss) put(e, d.name, 'miss', d.miss);
        }
      }
      if (p.g.downs) for (const a of v.allyDown) {
        const n = min(a.max || 99, p.g.downs);
        for (const q of p.g.units) if (q.alive && !q.fled) { if (a.atk) put(q, a.name, 'atk', a.atk * n); if (a.dr) put(q, a.name, 'dr', a.dr * n); }
      }
    }
    for (const u of live) {
      let pa = PA0;
      if (u.acc) {
        const sum = (k) => { const m = u.acc[k]; if (!m) return 0; let x = 0; for (const n in m) x += m[n]; return x; };
        pa = { atk: sum('atk') - sum('datk'), dr: sum('dr'), spd: sum('spd') - sum('dspd'), cdr: min(0.4, sum('cdr')), regen: min(0.03, sum('regen')), range: sum('range'),
          stunRes: sum('stunRes'), healIn: sum('healIn') - sum('dheal'), exec: sum('exec'), aoe: 1 + sum('aoe'), bigDr: sum('bigDr'), miss: sum('miss') };
        u.acc = null;
      }
      const changed = pa !== u.pa;
      u.pa = pa;
      if (pa.regen && u.hp < u.maxHp) heal(st, u, u.maxHp * pa.regen * PT * DT);
      if (changed || pa !== PA0) {
        for (const sk of u.skills) {
          if (sk.shot && sk.tgt === 'enemy') sk.range = sk.range0 + pa.range;
          if (sk.aoe0) sk.aoe = sk.aoe0 * pa.aoe;
        }
        u.reach = u.skills[0].range;
      }
    }
    // 대신 맞기: 같은 용병단에서 반경 안의 가장 가까운 보호자 하나 (기절한 보호자는 못 막는다).
    // 반경은 몸 사이 간격으로 잰다 (중심 거리 − 같은 편 최소 간격 SEP_X): 같은 편은 18 보다 가까이 서지 못하고
    // 5칸 진형의 이웃 칸이 중심 20 안팎이라, 중심 거리로 재면 반경 20~24 가 바로 옆 아군도 거의 덮지 못한다.
    if (st.provGuard.length) for (const u of live) {
      let best = null, bd = Infinity;
      for (const q of st.provGuard) {
        if (q === u || q.g !== u.g || !q.alive || q.fled || q.stunUntil > t) continue;
        const d = dist(q, u);
        if (d - SEP_X <= q.pv.guard.r && d < bd) { bd = d; best = q; }
      }
      u.guardBy = best;
    }
    for (const q of st.provMisc) {
      if (q.pv.succeed) q.g.heir = !q.g.captain.alive && q.alive && !q.fled ? q : q.g.heir && q.g.heir.alive ? q.g.heir : null;
    }
    // 기절에서 풀린 아군 (해방 검투사): 그 용병단에 살아 있는 보호자가 있으면 공격 +
    for (const u of live) {
      if (u.wasStun && u.stunUntil <= t) {
        const q = st.provMisc.find((x) => x.pv.unstun && x.g === u.g && x.alive && !x.fled);
        if (q) addBuff(st, u, { atk: q.pv.unstun.atk, dur: q.pv.unstun.dur }, 'unstun');
      }
      u.wasStun = u.stunUntil > t;
    }
    // 지속 피해
    for (const u of live) {
      if (!u.dots || !u.alive) continue;
      u.dots = u.dots.filter((d) => d.until > t);
      // 부활(tryRevive)이 독 목록을 비우면(null) 그 틱의 남은 독은 그친다 (GPT D3: 독 피해로 쓰러지다 부활하면 TypeError)
      for (const d of u.dots) { if (!u.alive || !u.dots) break; damage(st, u, d.per * PT * DT, false, d.src, DOT_HIT); }
      if (u.dots && !u.dots.length) u.dots = null;
    }
    // 도발: 반경 안의 적이 dur 초 동안 자기를 노린다 (보스는 절반), every 초에 한 번. at 이 있으면 HP 그 아래일 때만
    for (const q of st.provTaunt) {
      if (!q.alive || q.fled || q.g.routed || q.stunUntil > t || t < q.tauntNext) continue;
      const T = q.pv.taunt;
      if (T.at && ratio(q) > T.at) continue;
      const foes = live.filter((e) => e.side !== q.side && e.alive && !e.g.routed && dist(e, q) <= T.r);
      if (!foes.length) continue;
      foes.forEach((e) => { e.tauntBy = q; e.tauntUntil = t + T.dur * (e.boss ? 0.5 : 1); e.retarget = 0; });
      q.tauntNext = t + (T.every || 10); q.tauntShow = t + T.dur;
      st.fx.push({ kind: 'ring', x: q.x, y: q.y - 6, r: T.r, t: 0, color: '#ff5a4a' });
    }
    // 포격 (함포 엄호): cd 초마다 사거리 안에서 가장 밀집한 적
    for (const q of st.provEvery) {
      if (!q.alive || q.fled || q.g.routed || q.stunUntil > t || t < q.everyNext) continue;
      const sk = q.everySk;
      let best = null, bn = 0;
      for (const e of live) {
        if (e.side === q.side || e.g.routed || dist(e, q) > sk.range) continue;
        let n = 0;
        for (const f of live) if (f.side === e.side && dist(f, e) <= sk.aoe) n++;
        if (n > bn) { bn = n; best = e; }
      }
      if (!best) continue;
      q.everyNext = t + sk.cd;
      strike(st, q, best, sk);
    }
  }
  // HP 가 기준 아래로 내려갈 때: 자기 보호막(lowHp.shield, 한 번), 빛의 가호(ward, 아군마다 한 번), 연막(smoke)
  function lowHpEvents(st, u) {
    const k = ratio(u);
    if (u.pv) for (const l of u.pv.lowHp) if (l.shield && k <= l.at && !u.lowShield) { u.lowShield = true; setShield(u, u.maxHp * l.shield); st.fx.push({ kind: 'ring', x: u.x, y: u.y - 6, r: 14, t: 0, color: '#7fd6e8' }); }
    for (const q of u.g.units) {
      if (!q.pv || !q.alive || q.fled) continue;
      const w = q.pv.ward;
      if (w && k <= w.at && !u.warded) { u.warded = true; setShield(u, u.maxHp * w.shield); st.fx.push({ kind: 'ring', x: u.x, y: u.y - 6, r: 14, t: 0, color: '#fff2a8' }); }
      const sm = q.pv.smoke;
      if (sm && k <= sm.at && !(q.smokeNext > st.t) && dist(q, u) <= sm.r) {
        q.smokeNext = st.t + sm.every;
        st.units.forEach((e) => { if (e.alive && e.side !== u.side && dist(e, u) <= sm.r) addBuff(st, e, { miss: sm.miss, dur: sm.dur }, 'smoke'); });
        st.fx.push({ kind: 'ring', x: u.x, y: u.y - 6, r: sm.r, t: 0, color: '#c9c2b8' });
      }
    }
  }
  // 쓰러지려는 아군을 부활 패시브가 일으킨다: 보호자마다 전투당 1번, 단위마다 1번, 용병단마다 2번
  function tryRevive(st, u) {
    if (u.summon || u.revived || u.g.revives >= 2) return false;
    const q = u.g.units.find((x) => x !== u && x.alive && !x.fled && x.pv && x.pv.revive && !x.reviveUsed);
    if (!q) return false;
    q.reviveUsed = true; u.revived = true; u.g.revives++;
    u.hp = u.maxHp * q.pv.revive.hp; u.dots = null;
    st.fx.push({ kind: 'ring', x: u.x, y: u.y - 6, r: 18, t: 0, color: '#f2c94c' });
    st.fx.push({ kind: 'heal', x: u.x, y: u.y - 14, t: 0, named: !!u.named });
    return true;
  }
  // 처치 시 (onKill)
  function onKill(st, u, victim) {
    const t = st.t, g = u.g;
    u.pv.onKill.forEach((k, i) => {
      if (k.atk) { const n = u.killN || (u.killN = []); n[i] = min(k.max || 99, (n[i] || 0) + 1); u.killAtk = u.pv.onKill.reduce((a, kk, j) => a + (kk.atk ? kk.atk * (n[j] || 0) : 0), 0); }
      if (k.heal) heal(st, u, u.maxHp * k.heal);
      const sp = u.skills[1];
      if (k.cdCut && sp && sp.left > 0) sp.left *= 1 - k.cdCut;
      if (k.cdReset && sp && sp.left > 0) sp.left = 0;
      if (k.stealth) u.stealthUntil = max(u.stealthUntil, t + k.stealth);
      if (k.rally) g.units.forEach((q) => { if (q.alive && !q.fled && dist(q, u) <= k.rally.r) addBuff(st, q, { atk: k.rally.atk, dur: k.rally.dur }, `rally:${st.units.indexOf(u)}`); });
      if (k.groupCd) g.units.forEach((q) => { if (q.alive) for (let j = 1; j < q.skills.length; j++) q.skills[j].left -= k.groupCd; });
      if (k.groupAtk) { const n = (u.gaN = (u.gaN || 0) + 1); g.units.forEach((q) => { if (q.alive && !q.fled) addBuff(st, q, { atk: k.groupAtk.atk, dur: k.groupAtk.dur }, `ga:${st.units.indexOf(u)}:${n % k.groupAtk.max}`); }); }
      if (k.healR) g.units.forEach((q) => { if (q.alive && !q.fled && dist(q, u) <= k.healR.r) heal(st, q, q.maxHp * k.healR.hp); });
      if (k.fear && (u.fearN || 0) < k.fear.max) {
        const n = (u.fearN = (u.fearN || 0) + 1);
        st.units.forEach((e) => { if (e.alive && !e.fled && e.side !== u.side && dist(e, u) <= k.fear.r) addBuff(st, e, { atk: -k.fear.atk, dur: 999 }, `fear:${st.units.indexOf(u)}:${n}`); });
      }
      if (k.chain && u.alive) {
        // 처형자: 반경 안의 빈사 적에게 곧장 뛰어들어 바로 벤다
        let best = null, bd = Infinity;
        for (const e of st.units) {
          if (!e.alive || e.fled || e.side === u.side || e.g.routed || e.stealthUntil > t || ratio(e) >= 0.35) continue;
          const d = dist(e, u);
          if (d <= k.chain && d < bd) { bd = d; best = e; }
        }
        if (best) {
          const stop = MELEE_SLOTS[0][0] + sizeOf(best), d = bd || 1;
          if (d > stop) { u.x = best.x - ((best.x - u.x) / d) * stop; u.y = best.y - ((best.y - u.y) / d) * stop; u.dashed = true; }
          u.target = best; u.retarget = 0.5; u.skills[0].left = min(u.skills[0].left, 0);
          st.fx.push({ kind: 'dash', x: u.x, y: u.y - 6, t: 0 });
        }
      }
    });
  }
  // 목표 점수의 노림 덤 (작을수록 먼저 노린다)
  function preferBonus(st, u, e, live) {
    const P = u.pv.prefer, list = Array.isArray(P) ? P : [P];
    let b = 0;
    for (const k of list) {
      if (k === 'back' && isBack(e) && !e.boss) b = min(b, -PREF);
      else if (k === 'caster' && isCaster(e)) b = min(b, -PREF);
      else if (k === 'healer' && e.healer) b = min(b, -PREF);
      else if (k === 'captain' && (e.captain || e.boss)) b = min(b, -PREF);
      else if (k === 'big' && isBig(e)) b = min(b, -PREF);
      else if (k === 'low') b = min(b, -PREF * (1 - ratio(e)));
      else if (k === 'diver' && isDiver(e, live)) b = min(b, -PREF);
      else if (k === 'cluster') { let n = 0; for (const f of live) if (f !== e && f.side === e.side && dist(f, e) <= 24) n++; b = min(b, -PREF * min(1, n / 3)); }
    }
    return b;
  }
  // 우리 후열(원거리·치유사)에 붙은 적
  function isDiver(e, live) {
    for (const a of live) if (a.side !== e.side && isBack(a) && !a.summon && dist(a, e) <= 30) return true;
    return false;
  }
  // ───────── 대장 궁극기 (5인 용병대 P3, 설계안 §4) ─────────
  // 단위의 u.ult = { key, pow } (편성이 굳힌 것). 수는 CAPTAIN_ULT[key] (js/classes.js) 에서 읽는다 — 전투당 한 번 (u.ultUsed). u.skills 밖에 둔다.
  // 평가: step() 맨 앞(후퇴·패주 검사보다 먼저) PT 틱(0.25초)마다 + 쓰러짐·기절·적 특기·처치 같은 사건이 난 다음 틱(st.ultPoke) + 특기를 쓰기 직전.
  // 기절·도주·쓰러진 대장은 못 쓴다 (「자기가 기절당하면」 조건만 기절을 깨고 쓴다). 조건이 맞아도 목표가 없으면 다음 평가로.
  // 펄스(여러 번 치기)·지연(여진·끝날 때)은 st.pending 에 넣어 매 틱 처리 — 시전자가 쓰러져도 끝까지 (몸으로 하는 것 — 회전베기·성역·선회 사격 — 만 멈춘다),
  // 결판 뒤(st.over)에는 하지 않는다 (투사체 규칙과 같다). 궁극기의 타격(ultHit)은 빗나가지 않고 치명타·흔들림이 없다 — 난수는 무작위 낙뢰만 st.r 을 쓴다.
  // 사건 목록(st.events 'ult')·기록의 ults 는 해시에 들어가지 않는다 (해시는 지금처럼 승패·틱·끝·단위 행만)
  const ULTS = () => (typeof CAPTAIN_ULT !== 'undefined' ? CAPTAIN_ULT : {});
  const UT = () => (typeof ULT_TUNE !== 'undefined' ? ULT_TUNE : { fbHp: 0.35, outnumbered: [1.3, 2], castWindow: 0.5, stunWindow: 0.5 });
  function later(st, dt, fn) {
    const p = { at: st.t + dt - 1e-9, seq: (st.pseq = (st.pseq || 0) + 1), fn };
    let i = st.pending.length;
    while (i > 0 && st.pending[i - 1].at > p.at) i--;
    st.pending.splice(i, 0, p);
  }
  // n 번, every 초 간격 (첫 번은 지금)
  function pulses(st, n, every, fn) { for (let k = 0; k < n; k++) { if (k === 0) fn(0); else later(st, k * every, () => fn(k)); } }
  function runPending(st) {
    while (st.pending.length && st.pending[0].at <= st.t) st.pending.shift().fn();
  }
  function ultStart(st) {
    const T = ULTS();
    st.pending = [];
    st.ultLog = [];
    st.ultUnits = UT().on === false ? [] : st.units.filter((u) => u.ult && T[u.ult.key]);
    st.ultUnits.forEach((u) => { u.ultD = T[u.ult.key]; u.ultPow = u.ult.pow || 1; u.ultUsed = false; });
  }
  const pdist = (e, x, y) => len2(e.x - x, e.y - y);
  const foesIn = (st, u, x, y, r) => st.units.filter((e) => e.alive && !e.fled && e.side !== u.side && pdist(e, x, y) <= r + sizeOf(e));
  const alliesIn = (st, u, x, y, r) => st.units.filter((q) => q.alive && !q.fled && q.side === u.side && pdist(q, x, y) <= r);
  function nearestFoe(st, u, pred) {
    let best = null, bd = Infinity;
    for (const e of st.units) {
      if (!e.alive || e.fled || e.side === u.side || e.g.routed || (pred && !pred(e))) continue;
      const d = dist(e, u);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  // 조건 하나 → 맞으면 { t: 목표 } 또는 true, 아니면 null
  function trigOne(st, u, c, live) {
    const t = st.t, k = c[0], foe = (e) => e.alive && e.side !== u.side && !e.g.routed;
    switch (k) {
      case 'and': {
        let ctx = true;
        for (const x of c.slice(1)) { const r = trigOne(st, u, x, live); if (!r) return null; if (ctx === true && r !== true) ctx = r; }   // 목표는 첫 조건의 것
        return ctx;
      }
      case 'or': {
        for (const x of c.slice(1)) { const r = trigOne(st, u, x, live); if (r) return r; }
        return null;
      }
      case 'foesNear': {
        let n = 0, best = null, bd = Infinity;
        for (const e of live) {
          if (!foe(e) || (c[3] && !isMelee(e))) continue;
          const d = dist(e, u) - sizeOf(e);
          if (d <= c[2]) { n++; if (d < bd) { bd = d; best = e; } }
        }
        return n >= c[1] ? { t: best } : null;
      }
      case 'cluster': {
        const reach = max(u.reach || 0, 90) + 30;
        let best = null, bn = 0;
        for (const e of live) {
          if (!foe(e)) continue;
          const d = dist(e, u);
          if (d > reach || (c[3] && d < c[3])) continue;
          let n = 0;
          for (const f of live) if (f.alive && f.side === e.side && !f.g.routed && dist(f, e) <= c[2]) n++;   // live 는 틱 앞에 만든 목록 — 그 틱에 쓰러진 단위는 빼고 센다
          if (n > bn) { bn = n; best = e; }
        }
        return bn >= c[1] ? { t: best } : null;
      }
      case 'allyLow': {
        let w = null;
        for (const q of u.g.units) {
          if (!q.alive || q.fled || (c[2] === 'melee' && !isMelee(q))) continue;
          if (ratio(q) <= c[1] && (!w || ratio(q) < ratio(w))) w = q;
        }
        return w ? { t: w } : null;
      }
      case 'allyLowN': {
        let n = 0;
        for (const q of u.g.units) if (q.alive && !q.fled && ratio(q) <= c[2]) n++;
        return n >= c[1] ? true : null;
      }
      case 'down': {
        const dead = u.g.units.filter((q) => q !== u && !q.alive && !q.fled);
        return dead.length ? { t: dead.find((q) => !q.revived) || dead[0] } : null;
      }
      case 'selfHp': return ratio(u) <= c[1] ? true : null;
      case 'foeLow': {
        let n = 0;
        for (const e of live) if (foe(e) && ratio(e) <= c[2]) n++;
        return n >= c[1] ? true : null;
      }
      case 'foesDown': {
        let n = 0, d = 0;
        for (const e of st.units) if (e.side !== u.side && !e.summon) { n++; if (!e.alive) d++; }
        return n && (c[1] < 1 ? d / n >= c[1] : d >= c[1]) ? true : null;
      }
      case 'foeFlee': return st.groups.some((g) => g.side !== u.side && g.routed && groupAlive(g).length) ? true : null;
      case 'leaderNear': case 'bigNear': case 'monBig': {
        const ok = k === 'leaderNear' ? (e) => e.captain || e.boss : k === 'bigNear' ? isHuge : (e) => e.boss || (e.mon && isHuge(e));
        let best = null, bd = Infinity;
        for (const e of live) {
          if (!foe(e) || !ok(e)) continue;
          const d = dist(e, u) - sizeOf(e);
          if (d <= c[1] && d < bd) { bd = d; best = e; }
        }
        return best ? { t: best } : null;
      }
      case 'bigLow': {
        let w = null;
        for (const e of live) if (foe(e) && isHuge(e) && ratio(e) <= c[1] && (!w || ratio(e) < ratio(w))) w = e;
        return w ? { t: w } : null;
      }
      case 'leaderLow': {   // 「적 우두머리 HP x% 이하」 — 무리 우두머리(지휘 승계 포함)·보스
        let w = null;
        for (const e of live) if (foe(e) && (e.captain || e.boss) && ratio(e) <= c[1] && (!w || ratio(e) < ratio(w))) w = e;
        return w ? { t: w } : null;
      }
      case 'leaderDown': return st.groups.some((g) => g.side !== u.side && !g.captain.alive) ? true : null;
      case 'diver': {
        for (const q of u.g.units) {
          if (!q.alive || q.fled || !isBack(q)) continue;
          for (const e of live) if (foe(e) && dist(e, q) <= 30) return { t: q };
        }
        return null;
      }
      case 'outnumbered': {
        let a = 0, b = 0;
        for (const e of live) { if (!e.alive || e.fled || e.summon || e.g.routed) continue; if (e.side === u.side) a++; else b++; }
        const [k1, k2] = UT().outnumbered;
        return b >= a * k1 && b - a >= k2 ? true : null;
      }
      case 'allyStunned': return u.g.units.some((q) => q.alive && !q.fled && q.stunUntil > t) ? true : null;
      case 'selfStunned': return u.stunTry != null && t - u.stunTry <= UT().stunWindow ? true : null;
      case 'enemyCast': {
        for (const e of live) if (foe(e) && e.castT != null && t - e.castT <= UT().castWindow) return { t: e };
        return null;
      }
      case 'ownSpecialHit': return (u.spHits || 0) >= c[1] ? true : null;
      case 'kills': return u.kills >= c[1] ? true : null;
      case 'marked': {
        if (!u.pv) return null;
        const keys = u.pv.names.map((n) => `mark:${n}`);
        let n = 0;
        for (const e of live) if (foe(e) && e.buffs.some((b) => b.until > t && b.key && keys.some((x) => b.key.startsWith(x)))) n++;
        return n >= c[1] ? true : null;
      }
      case 'monsters': {
        let n = 0;
        for (const e of live) if (foe(e) && e.mon && !e.summon) n++;
        return n >= c[1] ? true : null;
      }
      case 'inRange': {
        let n = 0;
        const R = u.skills[0].range;
        for (const e of live) if (foe(e) && dist(e, u) - sizeOf(e) <= R) n++;
        return n >= c[1] ? true : null;
      }
      default: return null;
    }
  }
  const hasSelfStun = (c) => Array.isArray(c) && (c[0] === 'selfStunned' || c.slice(1).some(hasSelfStun));
  function trigMet(st, u, live) {
    for (const c of u.ultD.trig) { const r = trigOne(st, u, c, live); if (r) return r; }
    if (u.ultD.fb && ratio(u) <= (u.ultD.fb < 1 ? u.ultD.fb : UT().fbHp)) return { fb: true };
    return null;
  }
  // 한 대장의 궁극기를 볼 때 (조건 → 효과). 썼으면 true
  function tryUlt(st, u, live) {
    if (u.ultUsed || !u.alive || u.fled || u.g.routed || st.over) return false;
    let ctx = null;
    if (u.stunUntil > st.t) {
      // 기절 중에는 「자기가 기절당하면」이 든 조건만 (기절을 깨고 쓴다 — 대지 분쇄)
      for (const c of u.ultD.trig) if (hasSelfStun(c)) { const r = trigOne(st, u, c, live); if (r) { ctx = r; break; } }
    } else ctx = trigMet(st, u, live);
    if (!ctx) return false;
    return fireUlt(st, u, ctx === true ? {} : ctx, live);
  }
  function ultCheck(st) {
    st.ultPoke = false;
    let live = null;
    for (const u of st.ultUnits) {
      if (u.ultUsed || !u.alive || u.fled || u.g.routed || u.g.waiting) continue;
      live = live || st.units.filter((e) => e.alive && !e.fled);
      tryUlt(st, u, live);
    }
  }
  function fireUlt(st, u, c, live) {
    const D = u.ultD, f = ULT_FX[D.fx];
    if (!f) return false;
    const x0 = u.x, y0 = u.y;
    if (f(st, u, D, c, live, u.ultPow) === false) return false;
    u.ultUsed = true; u.ultT = st.t;
    st.ultLog.push({ u, key: u.ult.key, t: st.t });
    const who = u.named || (u.side === 0 ? '아군 대장' : '적 대장');
    st.events.push({ kind: 'ult', side: u.side, name: u.named, skill: D.name, t: st.t, good: u.side === 0, text: `${u.side === 0 ? '' : '적 '}궁극기 — ${who}의 「${D.name}」!` });
    st.fx.push({ kind: 'ult', x: x0, y: y0, t: 0, side: u.side, name: D.name, by: u.named || '', unit: u });   // 기호 보기의 금빛 고리
    st.fx.push({ kind: 'cast', x: x0, y: y0, t: 0, r: 40, color: '#f2c94c' });
    return true;
  }
  // 궁극기 한 번의 타격: 시전자의 지금 공격력 × mul (빗나감·치명타·흔들림 없음). 능력치 전투는 비율 방어 (o.pierce 관통, 1 = 방어 무시).
  // 빈사 추가(o.exec), 자기 패시브의 큰 적·괴물 피해 (vsBig·vsMon) 는 기본기처럼 센다. o.stun 기절
  function ultHit(st, u, e, mul, o = {}) {
    if (!e.alive || e.fled || (o.shot && barrier(st,u,e))) return 0;
    const A = u.atk * atkMul(u, st.t);
    let d = A * mul;
    if (st.real) {
      const pierce = o.pierce != null ? o.pierce : (Stats.KN.PIERCE[o.shot] || 0);
      d *= Stats.KN.K * A / (A + e.def * (1 - min(1, pierce)));
    }
    if (o.exec && ratio(e) < 0.35) d *= 1 + o.exec;
    const v = u.pv;
    if (v) { if (v.vsBig && isBig(e)) d *= 1 + v.vsBig; else if (v.vsMon && e.mon) d *= 1 + v.vsMon; }
    const dealt = damage(st, e, d, true, u);
    if (o.stun && e.alive) stunFor(st, e, o.stun);
    st.fx.push({ kind: 'hit', x: e.x, y: e.y - 8, dir: e.x >= u.x ? 1 : -1, melee: !o.shot, big: true, special: true, t: 0, color: SHOT_COLOR[o.shot] || '#ffe8a8' });
    return dealt;
  }
  function ultHeal(st, u, q, mul) {
    const h = heal(st, q, u.healPow * mul);
    u.healed += h;
    if (h > 0) st.fx.push({ kind: 'heal', x: q.x, y: q.y - 14, t: 0, named: !!q.named });
    return h;
  }
  // 쓰러진 아군을 일으킨다 (부활 상한: 단위마다 1번, 용병단마다 2번 — 패시브와 합, §2.2)
  function reviveUnit(st, q, hp) {
    if (q.alive || q.fled || q.summon || q.revived || q.g.revives >= 2) return false;
    q.alive = true; q.revived = true; q.g.revives++;
    q.hp = q.maxHp * min(1, hp); q.dots = null; q.stunUntil = 0; q.target = null; q.downAt = 0; q.retarget = 0;
    st.fx.push({ kind: 'ring', x: q.x, y: q.y - 6, r: 18, t: 0, color: '#f2c94c' });
    st.fx.push({ kind: 'heal', x: q.x, y: q.y - 14, t: 0, named: !!q.named });
    if (st.mor) Morale.revive(st, q);   // MOR: 그 쓰러짐으로 잃은 사기의 절반을 돌려받는다
    return true;
  }
  // 그림 보기의 기존 연출을 빌린다 (궁극기 그림은 그림 작업 때 — 설계안 §7): 회오리·돌진 잔상·번개·화살비
  function skillFx(st, u, o) {
    st.fx.push({ kind: 'skill', type: 'atk', special: true, boss: false, side: u.side, look: u.look, mon: u.mon, scale: u.scale, shot: o.shot || null, aoe: o.aoe || 0,
      hits: o.hits || 1, stun: !!o.stun, dash: !!o.dash, exec: !!o.exec, x: u.x, y: u.y, fx0: o.x0 != null ? o.x0 : u.x, fy0: o.y0 != null ? o.y0 : u.y, face: u.face,
      targets: (o.targets || []).slice(0, 6).map((e) => [e.x, e.y]), t: 0 });
  }
  // 대상 곁으로 옮긴다 (순간 이동·도약·돌격)
  function moveTo(u, t) {
    const d = dist(u, t) || 1, stop = MELEE_SLOTS[0][0] + sizeOf(t);
    if (d > stop) { u.x = t.x - ((t.x - u.x) / d) * stop; u.y = t.y - ((t.y - u.y) / d) * stop; u.dashed = true; }
    u.face = t.x >= u.x ? 1 : -1; u.target = t; u.retarget = 0.5;
  }
  const BOOM = (st, u, x, y, r, color) => st.fx.push({ kind: 'boom', caster:u, ultimate:true, x, y: y - 8, r, t: 0, color });
  // 궁극기 동작 (CAPTAIN_ULT[key].fx). (st, 시전자, 표의 수, 조건이 준 목표 { t }, 서 있는 단위, 각성 배율) → false 면 목표가 없어 다음 평가로
  const ULT_FX = {
    // 검귀난무: 제자리 회전베기 n번, 그동안 흡혈·기절 면역
    spin(st, u, D, c, live, pw) {
      if (!foesIn(st, u, u.x, u.y, D.aoe).length) return false;
      addBuff(st, u, { imm: 1, dur: D.imm }, 'ult:imm');
      pulses(st, D.n, D.every, () => {
        if (!u.alive || u.fled) return;
        const fs = foesIn(st, u, u.x, u.y, D.aoe);
        let dealt = 0;
        for (const e of fs) dealt += ultHit(st, u, e, D.dmg * pw);
        if (dealt > 0 && D.drain) heal(st, u, dealt * D.drain);
        skillFx(st, u, { aoe: D.aoe, targets: fs });
      });
    },
    // 불락의 성채: 도발 + 자기 받는 피해 −, 끝날 때 주변 기절
    bastion(st, u, D, c, live, pw) {
      foesIn(st, u, u.x, u.y, D.r).forEach((e) => { e.tauntBy = u; e.tauntUntil = st.t + D.dur * (e.boss ? 0.5 : 1); e.retarget = 0; });
      addBuff(st, u, { def: D.dr * pw, dur: D.dur }, 'ult:bastion');
      u.tauntShow = st.t + D.dur;
      st.fx.push({ kind: 'ring', x: u.x, y: u.y - 6, r: D.r, t: 0, color: '#ff5a4a' });
      later(st, D.dur, () => {
        if (!u.alive || u.fled) return;
        foesIn(st, u, u.x, u.y, D.endR).forEach((e) => stunFor(st, e, D.endStun));
        BOOM(st, u, u.x, u.y, D.endR, '#7fd6e8');
      });
    },
    // 필승의 포진: 용병단 대기 감소 + 대장·부관 특기 즉시
    formation(st, u, D, c, live, pw) {
      for (const q of u.g.units) {
        if (!q.alive || q.fled) continue;
        addBuff(st, q, { cdr: D.cdr * pw, dur: D.dur }, 'ult:tact');
        if ((q.captain || q.aide) && q.skills[1]) q.skills[1].left = 0;
      }
      st.fx.push({ kind: 'ring', x: u.x, y: u.y - 6, r: 60, t: 0, color: '#f2c94c' });
    },
    // 창기병의 돌격: 대상까지 일직선 — 지나는 적 최대 n명, 그리고 대상
    charge(st, u, D, c, live, pw) {
      const t = c.t && c.t.alive && c.t.side !== u.side ? c.t : nearestFoe(st, u, isHuge) || nearestFoe(st, u, isBig) || nearestFoe(st, u);
      if (!t || barrier(st,u,t)) return false;
      const x0 = u.x, y0 = u.y, dx = t.x - x0, dy = t.y - y0, L = len2(dx, dy) || 1;
      const path = [];
      for (const e of live) {
        if (e === t || !e.alive || e.side === u.side) continue;
        const s = ((e.x - x0) * dx + (e.y - y0) * dy) / L;
        if (s < 0 || s > L) continue;
        if (abs((e.x - x0) * dy - (e.y - y0) * dx) / L <= D.width + sizeOf(e)) path.push([s, e]);
      }
      path.sort((a, b) => a[0] - b[0]);
      const hit = path.slice(0, D.path).map((p) => p[1]);
      hit.forEach((e) => ultHit(st, u, e, D.pathDmg * pw, { stun: D.pathStun }));
      moveTo(u, t);
      ultHit(st, u, t, D.dmg * pw);
      skillFx(st, u, { dash: true, stun: true, x0, y0, targets: [t, ...hit] });
      st.fx.push({ kind: 'dash', x: u.x, y: u.y - 6, t: 0 });
    },
    // 사냥터 봉쇄: 그 자리에 덫밭 — 1초마다 기절·표식
    trapfield(st, u, D, c, live, pw) {
      const t = c.t || nearestFoe(st, u);
      if (!t) return false;
      const x = t.x, y = t.y;
      pulses(st, D.n, D.every, () => {
        foesIn(st, u, x, y, D.r).forEach((e) => { stunFor(st, e, D.stun); addBuff(st, e, { vuln: D.mark * pw, dur: D.every + 0.2 }, 'ult:trap'); });
        st.fx.push({ kind: 'ring', x, y: y - 6, r: D.r, t: 0, color: '#c58f1e' });
      });
    },
    // 뇌운 소환: 무작위 적 hits 명에게 낙뢰, n번
    storm(st, u, D, c, live, pw) {
      if (!nearestFoe(st, u)) return false;
      pulses(st, D.n, D.every, () => {
        const pool = st.units.filter((e) => e.alive && !e.fled && e.side !== u.side && !e.g.routed);
        const picked = [];
        for (let i = 0; i < D.hits && pool.length; i++) picked.push(pool.splice(Math.floor(st.r() * pool.length), 1)[0]);
        picked.forEach((e) => ultHit(st, u, e, D.dmg * pw, { stun: D.stun, shot: 'bolt' }));
        if (picked.length) skillFx(st, u, { shot: 'bolt', hits: picked.length, targets: picked });
      });
    },
    // 야전 수술: 쓰러진 아군을 일으키고 가장 다친 아군 둘 치유
    surgery(st, u, D, c, live, pw) {
      const q = c.t;
      if (!q || !reviveUnit(st, q, D.hp * pw)) {
        if (!u.g.units.some((x) => x.alive && !x.fled && x.hp < x.maxHp)) return false;
      }
      u.g.units.filter((x) => x.alive && !x.fled && x.hp < x.maxHp).sort((a, b) => ratio(a) - ratio(b)).slice(0, D.heals).forEach((x) => ultHeal(st, u, x, D.heal * pw));
    },
    // 청부 완료: 대상에게 순간 이동해 일격, 이어 체력이 가장 낮은 적 n명
    contract(st, u, D, c, live, pw) {
      const t = c.t && c.t.alive && c.t.side !== u.side ? c.t : nearestFoe(st, u, isHuge) || nearestFoe(st, u, isBig) || nearestFoe(st, u);
      if (!t || barrier(st,u,t)) return false;
      const x0 = u.x, y0 = u.y;
      moveTo(u, t);
      ultHit(st, u, t, D.dmg * pw, { exec: D.exec });
      const rest = st.units.filter((e) => e !== t && e.alive && !e.fled && e.side !== u.side && !e.g.routed).sort((a, b) => ratio(a) - ratio(b)).slice(0, D.n);   // 이어 다른 적 n명
      rest.forEach((e) => ultHit(st, u, e, D.dmg2 * pw));
      skillFx(st, u, { dash: true, exec: true, x0, y0, targets: [t, ...rest] });
    },
    // 서른 번의 전쟁: 용병단 누구도 쓰러지지 않음, 끝날 때 주변 치유
    undying(st, u, D, c, live, pw) {
      u.g.units.forEach((q) => { if (q.alive && !q.fled) q.undyingUntil = st.t + D.dur; });
      if (st.mor) Morale.ult(st, u, 'undying', D, pw);   // MOR: 쓸 때 +, 그동안 사기 바닥
      st.fx.push({ kind: 'ring', x: u.x, y: u.y - 6, r: 60, t: 0, color: '#e8e4d8' });
      later(st, D.dur, () => {
        alliesIn(st, u, u.x, u.y, D.r).forEach((q) => ultHeal(st, u, q, D.heal * pw));
        st.fx.push({ kind: 'ring', x: u.x, y: u.y - 6, r: D.r, t: 0, color: '#7ed37e' });
      });
    },
    // 폭풍의 눈: 화살 n발 — 달아나는 적, 그다음 체력 낮은 적 먼저
    volley(st, u, D, c, live, pw) {
      if (!nearestFoe(st, u) && !st.units.some((e) => e.alive && !e.fled && e.side !== u.side)) return false;
      pulses(st, D.n, D.every, () => {
        let best = null, bs = Infinity;
        for (const e of st.units) {
          if (!e.alive || e.fled || e.side === u.side || e.stealthUntil > st.t) continue;
          const s = (e.g.routed ? -1 : 0) + ratio(e);
          if (s < bs) { bs = s; best = e; }
        }
        if (!best) return;
        ultHit(st, u, best, D.dmg * pw, { shot: 'arrow' });
        if (u.alive) skillFx(st, u, { shot: 'arrow', targets: [best] });
      });
    },
    // 밤의 청산: 반경 안의 적 전원 독 + 받는 치유 −
    nightpurge(st, u, D, c, live, pw) {
      const fs = foesIn(st, u, u.x, u.y, D.r);
      if (!fs.length) return false;
      fs.forEach((e) => { addDot(st, u, e, [D.dot * pw, D.dur], 'ult:purge'); addBuff(st, e, { heal: -D.antiheal * pw, dur: D.dur }, 'ult:purgeAh'); });
      st.fx.push({ kind: 'ring', x: u.x, y: u.y - 6, r: D.r, t: 0, color: '#7ed37e' });
      skillFx(st, u, { shot: 'curse', aoe: D.r, targets: fs });
    },
    // 영웅의 발라드: 패주 안 함 + 공격·이동 (쓰러진 아군마다 공격 더)
    ballad(st, u, D, c, live, pw) {
      const g = u.g, downs = g.units.filter((q) => !q.alive).length;
      g.noRoutUntil = st.t + D.dur;
      if (st.mor) Morale.ult(st, u, 'ballad', D, pw, downs);   // MOR: + (쓰러진 아군마다 더), 그동안 사기 바닥 (noRoutUntil 은 읽지 않는다)
      g.units.forEach((q) => { if (q.alive && !q.fled) addBuff(st, q, { atk: (D.atk + D.per * downs) * pw, spd: D.spd * pw, dur: D.dur }, 'ult:ballad'); });
      st.fx.push({ kind: 'skill', type: 'rally', x: u.x, y: u.y, r: 60, def: false, t: 0 });
      st.fx.push({ kind: 'ring', x: u.x, y: u.y - 6, r: 60, t: 0, color: '#ef6a6a' });
    },
    // 늑대 왕의 사냥: 늑대를 더 풀기 (dur 초), 첫 덮침 기절
    wolves(st, u, D, c, live, pw) {
      for (let i = 0; i < D.n; i++) {
        const w = summonOf(st, u, { hp: D.hp * pw, atk: D.atk * pw }, i + 1);
        w.pounce = D.pounce;
        later(st, D.dur, () => { w.fled = true; });   // 사라진다 (쓰러진 것이 아니다)
      }
      st.fx.push({ kind: 'ring', x: u.x, y: u.y - 6, r: 30, t: 0, color: '#d9a441' });
    },
    // 대룬 각인: 그 자리에 룬 진 — 안의 아군 받는 피해 −·기절 면역, 안의 적 공격 −
    runecircle(st, u, D, c, live, pw) {
      const q = c.t || u, x = q.x, y = q.y, n = Math.round(D.dur / (PT * DT));
      pulses(st, n, PT * DT, (k) => {
        alliesIn(st, u, x, y, D.r).forEach((a) => addBuff(st, a, { def: D.dr * pw, imm: 1, dur: PT * DT + 0.05 }, 'ult:rune'));
        foesIn(st, u, x, y, D.r).forEach((e) => addBuff(st, e, { atk: -D.foeAtk * pw, dur: PT * DT + 0.05 }, 'ult:runeF'));
        if (k % 8 === 0) st.fx.push({ kind: 'ring', x, y: y - 6, r: D.r, t: 0, color: '#7fd6e8' });
      });
    },
    // 맨발의 행진: 걷는 성역 — 1초마다 적 피해, 아군 회복
    sanctuary(st, u, D, c, live, pw) {
      pulses(st, D.n, D.every, () => {
        if (!u.alive || u.fled) return;
        foesIn(st, u, u.x, u.y, D.r).forEach((e) => ultHit(st, u, e, D.dmg * pw, { shot: 'holy' }));
        alliesIn(st, u, u.x, u.y, D.r).forEach((q) => { const h = heal(st, q, q.maxHp * D.regen * pw); u.healed += h; });
        st.fx.push({ kind: 'ring', x: u.x, y: u.y - 6, r: D.r, t: 0, color: '#fff2a8' });
      });
    },
    // 마검 해방: dur 초 변신 — 기본기 ×mul, 검기 사거리·범위 (시작·끝에 healer·reach·근접 판정을 다시 센다, §4.2)
    unleash(st, u, D, c, live, pw) {
      const orig = u.skills[0];
      const sk = { ...orig, name: `${orig.name} (해방)`, shot: 'bolt', range: D.range, aoe: D.aoe, dmg: orig.dmg * D.mul * pw, isBasic: true };
      sk.range0 = sk.range; sk.aoe0 = sk.aoe;
      u.skills[0] = sk; u.healer = false; u.reach = sk.range;
      st.fx.push({ kind: 'ring', x: u.x, y: u.y - 6, r: 30, t: 0, color: '#7fd6ff' });
      later(st, D.dur, () => {
        orig.left = sk.left;
        u.skills[0] = orig; u.healer = orig.tgt === 'hurt'; u.reach = orig.range;
      });
    },
    // 성광 강림: 용병단 보호막 (dur 초) + 주변 치유
    descent(st, u, D, c, live, pw) {
      const tag = {};
      u.g.units.forEach((q) => { if (q.alive && !q.fled) { setShield(q, q.maxHp * D.shield * pw); q.shieldTag = tag; } });
      later(st, D.dur, () => u.g.units.forEach((q) => { if (q.shieldTag === tag) { q.shield = 0; q.shieldTag = null; } }));
      alliesIn(st, u, u.x, u.y, D.r).forEach((q) => ultHeal(st, u, q, D.heal * pw));
      st.fx.push({ kind: 'skill', type: 'heal', special: true, aoe: D.r, x: u.x, y: u.y, targets: u.g.units.filter((q) => q.alive).map((q) => [q.x, q.y]), t: 0 });
    },
    // 대역병: 적 전원 받는 피해 +·받는 치유 −
    plague(st, u, D, c, live, pw) {
      const fs = st.units.filter((e) => e.alive && !e.fled && e.side !== u.side);
      if (!fs.length) return false;
      fs.forEach((e) => addBuff(st, e, { vuln: D.vuln * pw, heal: -D.antiheal * pw, dur: D.dur }, 'ult:plague'));
      skillFx(st, u, { shot: 'curse', aoe: 20, targets: fs });
    },
    // 쇠사슬의 해방: 아군 전원 기절 해제 + 기절 면역, 주변 일격
    unchain(st, u, D, c, live, pw) {
      u.g.units.forEach((q) => { if (q.alive && !q.fled) { q.stunUntil = min(q.stunUntil, st.t); addBuff(st, q, { imm: 1, dur: D.imm }, 'ult:unchain'); } });
      const fs = foesIn(st, u, u.x, u.y, D.aoe);
      fs.forEach((e) => ultHit(st, u, e, D.dmg * pw, { stun: D.stun }));
      skillFx(st, u, { aoe: D.aoe, stun: true, targets: fs });
    },
    // 함대 일제 포격: n번, 그때마다 사거리 안에서 가장 밀집한 곳
    barrage(st, u, D, c, live, pw) {
      if (!c.t && !nearestFoe(st, u)) return false;
      pulses(st, D.n, D.every, (k) => {
        const reach = max(u.reach || 0, 90) + 30;
        let best = k === 0 && c.t && c.t.alive ? c.t : null, bn = 0;
        if (!best) for (const e of st.units) {
          if (!e.alive || e.fled || e.side === u.side || e.g.routed || pdist(e, u.x, u.y) > reach) continue;
          let n = 0;
          for (const f of st.units) if (f.alive && !f.fled && f.side === e.side && dist(f, e) <= D.aoe) n++;
          if (n > bn) { bn = n; best = e; }
        }
        if (!best) return;
        const x = best.x, y = best.y;
        foesIn(st, u, x, y, D.aoe).forEach((e) => ultHit(st, u, e, D.dmg * pw, { stun: D.stun, shot: 'fire' }));
        BOOM(st, u, x, y, D.aoe, '#ff9a3c');
      });
    },
    // 세계수의 분노: 우리 후열 주변의 적 묶기 + 후열 결계
    roots(st, u, D, c, live, pw) {
      const back = u.g.units.filter((q) => q.alive && !q.fled && isBack(q));
      const fs = st.units.filter((e) => e.alive && !e.fled && e.side !== u.side && back.some((q) => dist(e, q) <= D.r + sizeOf(e)));
      if (!fs.length) return false;
      fs.forEach((e) => ultHit(st, u, e, D.dmg * pw, { stun: D.root, shot: 'arrow' }));
      back.forEach((q) => { addBuff(st, q, { def: D.dr * pw, dur: D.dur }, 'ult:grove'); st.fx.push({ kind: 'ring', x: q.x, y: q.y - 6, r: 16, t: 0, color: '#7ed37e' }); });
      skillFx(st, u, { shot: 'arrow', hits: fs.length, stun: true, targets: fs });
    },
    // 정복자의 함성: 주변 적 공포 (행동 못 함) + 적 패주 기준 +
    conquer(st, u, D, c, live, pw) {
      foesIn(st, u, u.x, u.y, D.r).forEach((e) => stunFor(st, e, D.fear));
      st.groups.forEach((g) => { if (g.side !== u.side) g.routBoost = { mul: 1 + (D.rout - 1) * pw, until: st.t + D.dur }; });
      if (st.mor) Morale.ult(st, u, 'conquer', D, pw);   // MOR: 적 사기 − (routBoost 는 읽지 않는다)
      st.fx.push({ kind: 'skill', type: 'rally', x: u.x, y: u.y, r: D.r, def: false, t: 0 });
      st.fx.push({ kind: 'ring', x: u.x, y: u.y - 6, r: D.r, t: 0, color: '#d6455d' });
    },
    // 천호의 선회 사격: 이동 + , 0.5초마다 가까운 적 둘에게 화살
    circle(st, u, D, c, live, pw) {
      addBuff(st, u, { spd: D.spd, dur: D.dur }, 'ult:ride');
      pulses(st, D.n, D.every, () => {
        if (!u.alive || u.fled) return;
        const R = u.skills[0].range + 20;
        const fs = st.units.filter((e) => e.alive && !e.fled && e.side !== u.side && !e.g.routed && !(e.stealthUntil > st.t) && dist(e, u) - sizeOf(e) <= R)
          .sort((a, b) => dist(a, u) - dist(b, u)).slice(0, D.shots);
        fs.forEach((e) => ultHit(st, u, e, D.dmg * pw, { shot: 'arrow' }));
        if (fs.length) skillFx(st, u, { shot: 'arrow', targets: fs });
      });
    },
    // 대공성 포격: 사거리 안 큰 괴물 또는 밀집한 곳에 큰 한 방, 지연 뒤 같은 곳에 한 번 더
    siege(st, u, D, c, live, pw) {
      const t = c.t && c.t.alive && dist(c.t, u) <= D.range + sizeOf(c.t) ? c.t : null;
      if (!t) return false;
      const x = t.x, y = t.y;
      foesIn(st, u, x, y, D.aoe).forEach((e) => ultHit(st, u, e, D.dmg * pw, { pierce: 1, shot: 'fire' }));
      BOOM(st, u, x, y, D.aoe, '#ff9a3c');
      later(st, D.delay, () => {
        foesIn(st, u, x, y, D.aoe).forEach((e) => ultHit(st, u, e, D.dmg2 * pw, { pierce: 1, shot: 'fire' }));
        BOOM(st, u, x, y, D.aoe, '#ffd84a');
      });
    },
    // 화형 선고: 그 시전자에게 신성 일격 + 침묵, 주변 피해, 자기 주변 아군 치유
    pyre(st, u, D, c, live, pw) {
      const t = c.t && c.t.alive && c.t.side !== u.side ? c.t : nearestFoe(st, u, isCaster) || nearestFoe(st, u);
      if (!t) return false;
      ultHit(st, u, t, D.dmg * pw, { shot: 'holy' });
      if (t.alive) t.silenceUntil = max(t.silenceUntil || 0, st.t + D.silence * (t.boss ? 0.5 : 1));
      foesIn(st, u, t.x, t.y, D.aoe).forEach((e) => { if (e !== t) ultHit(st, u, e, D.dmg2 * pw, { shot: 'holy' }); });
      BOOM(st, u, t.x, t.y, D.aoe, '#fff2a8');
      alliesIn(st, u, u.x, u.y, D.r).forEach((q) => { if (q.hp < q.maxHp) ultHeal(st, u, q, D.heal * pw); });
    },
    // 약탈의 밤: 처치마다 그 아군 회복·특기 즉시 (damage 의 처치 자리), 용병단 공격 +
    plunder(st, u, D, c, live, pw) {
      u.g.lootUntil = st.t + D.dur; u.g.lootHeal = D.heal * pw;
      u.g.units.forEach((q) => { if (q.alive && !q.fled) addBuff(st, q, { atk: D.atk * pw, dur: D.dur }, 'ult:plunder'); });
      st.fx.push({ kind: 'skill', type: 'rally', x: u.x, y: u.y, r: 60, def: false, t: 0 });
    },
    // 영원한 겨울: 주변 적 기절 + 둔화 + 피해
    winter(st, u, D, c, live, pw) {
      const fs = foesIn(st, u, u.x, u.y, D.r);
      if (!fs.length) return false;
      fs.forEach((e) => {
        ultHit(st, u, e, D.dmg * pw, { stun: D.stun });
        if (e.alive) e.slowUntil = max(e.slowUntil || 0, st.t + D.slow * (e.boss ? 0.4 : e.bigMon ? 0.7 : 1));
      });
      skillFx(st, u, { aoe: D.r, stun: true, targets: fs });
      st.fx.push({ kind: 'ring', x: u.x, y: u.y - 6, r: D.r, t: 0, color: '#e8eef2' });
    },
    // 용살의 일격: 대상에게 도약해 큰 한 방 + 기절
    leap(st, u, D, c, live, pw) {
      const t = c.t && c.t.alive && c.t.side !== u.side ? c.t : nearestFoe(st, u, isHuge) || nearestFoe(st, u, isBig) || nearestFoe(st, u);
      if (!t || barrier(st,u,t)) return false;
      const x0 = u.x, y0 = u.y;
      moveTo(u, t);
      ultHit(st, u, t, D.dmg * pw, { exec: D.exec, stun: D.stun });
      skillFx(st, u, { dash: true, exec: true, stun: true, x0, y0, targets: [t] });
    },
    // 퇴마 결계: 주변 적 기절 + 받는 피해 + (괴물·큰 적 더), 결계 안 아군 기절 면역
    exorcism(st, u, D, c, live, pw) {
      const fs = foesIn(st, u, u.x, u.y, D.r);
      if (!fs.length) return false;
      fs.forEach((e) => { stunFor(st, e, D.stun); addBuff(st, e, { vuln: (e.mon || isBig(e) ? D.vulnMon : D.vuln) * pw, dur: D.dur }, 'ult:exo'); });
      alliesIn(st, u, u.x, u.y, D.r).forEach((q) => addBuff(st, q, { imm: 1, dur: D.dur }, 'ult:exoImm'));
      st.fx.push({ kind: 'ring', x: u.x, y: u.y - 6, r: D.r, t: 0, color: '#c9c2b8' });
      skillFx(st, u, { aoe: D.r, stun: true, targets: fs });
    },
    // 별의 붕괴: 전장의 적 전원 피해 + 기절
    collapse(st, u, D, c, live, pw) {
      const fs = st.units.filter((e) => e.alive && !e.fled && e.side !== u.side);
      if (!fs.length) return false;
      fs.forEach((e) => ultHit(st, u, e, D.dmg * pw, { stun: D.stun, shot: 'fire' }));
      skillFx(st, u, { shot: 'fire', aoe: 30, targets: fs });
      fs.slice(0, 6).forEach((e) => BOOM(st, u, e.x, e.y, 18, '#ff9a3c'));
    },
    // 새벽의 부활: 쓰러진 용병단 아군 전원 일으킴 (상한 안에서) + 주변 치유
    dawn(st, u, D, c, live, pw) {
      let up = 0;
      u.g.units.forEach((q) => { if (reviveUnit(st, q, D.hp * pw)) up++; });
      if (st.mor) Morale.dawn(st, u, up);   // MOR: 2명 이상 일어나면 + 더
      alliesIn(st, u, u.x, u.y, D.r).forEach((q) => ultHeal(st, u, q, D.heal * pw));
      st.fx.push({ kind: 'skill', type: 'heal', special: true, aoe: D.r, x: u.x, y: u.y, targets: u.g.units.filter((q) => q.alive).map((q) => [q.x, q.y]), t: 0 });
    },
    // 영원한 밤: 은신 + 적 전원 빗나감 + 그동안 기본기 ×mul
    eternalnight(st, u, D, c, live, pw) {
      u.stealthUntil = max(u.stealthUntil || 0, st.t + D.dur);
      st.units.forEach((e) => { if (e.alive && !e.fled && e.side !== u.side) { addBuff(st, e, { miss: D.miss, dur: D.dur }, 'ult:night'); if (e.target === u) e.retarget = 0; } });
      u.basicMul = { mul: D.mul * pw, until: st.t + D.dur };
      st.fx.push({ kind: 'ring', x: u.x, y: u.y - 6, r: 50, t: 0, color: '#b47aff' });
    },
    // 대지 분쇄: 기절을 깨고 범위 일격 + 기절, 지연 뒤 여진, 자기 기절 면역
    quake(st, u, D, c, live, pw) {
      u.stunUntil = min(u.stunUntil, st.t);
      addBuff(st, u, { imm: 1, dur: D.imm }, 'ult:quakeImm');
      const x = u.x, y = u.y, fs = foesIn(st, u, x, y, D.aoe);
      fs.forEach((e) => ultHit(st, u, e, D.dmg * pw, { stun: D.stun }));
      skillFx(st, u, { aoe: D.aoe, stun: true, targets: fs.length ? fs : [u] });
      later(st, D.delay, () => {
        foesIn(st, u, x, y, D.aoe).forEach((e) => ultHit(st, u, e, D.dmg2 * pw));
        BOOM(st, u, x, y, D.aoe, '#b0987a');
      });
    },
  };
  const DOT_HIT = Object.freeze({ dot: true });
  const NO_GUARD = Object.freeze({ noGuard: true });
  const DOT_GUARD = Object.freeze({ dot: true, noGuard: true });

  // o: DOT_HIT (지속 피해 — 숫자를 띄우지 않는다), NO_GUARD (대신 맞은 몫 — 다시 넘기지 않는다), DOT_GUARD (지속 피해의 대신 맞은 몫 — 둘 다)
  function damage(st, target, dmg, crit, src, o) {
    if (!target.alive) return 0;
    if(st.counterUntil>st.t && src?.side===st.ground.defender && src.side!==target.side &&
        !src.skills[0].shot && dist(src,target)<26)dmg*=1.14;
    const screen=st.raidBoss && src===st.raidBoss && !o?.noGuard && rearGuard(st,target);
    if (st.pp || st.escort?.ram===target || screen) {
      // 표식(받는 피해 +) → 대신 맞기(가장 가까운 보호자가 share 만큼, 35% 상한) → 받는 피해 − → 보호막
      const vu = target.buffs.length ? buffSum(target, 'vuln', st.t) : 0;
      if (vu) dmg *= 1 + vu;
      const escort = target.engine==='ram' && escortGuard(st,target);
      const gb = !(o && o.noGuard) && (escort || screen || target.guardBy);
      if (gb && gb.alive && !gb.fled && gb !== target) {
        const share=screen && src.raidRoles && raidWing(screen)?0.45:0.35;
        const direct=st.balance>=2 && escort && gb.g.kind==='own';
        const part = dmg * (direct ? .55:escort || screen ? share : min(0.35, gb.pv.guard.share));
        dmg -= part;
        markOrder(gb.g,'shared',part);
        if(screen)markOrder(gb.g,'guards');
        const ward=screen&&gb.runes?.guard;
        if(ward && st.balance>=2)gb.g.riposte=st.t+(st.balance>=3?4:2.5);
        const absorbed=direct ? .48 : ward ? (st.balance>=2 ? .44 : .25)*ward : 0;
        damage(st, gb, part*(1-absorbed), false, src, o === DOT_HIT ? DOT_GUARD : NO_GUARD);
        if (!(gb.guardFx > st.t)) { gb.guardFx = st.t + 0.5; st.fx.push({ kind: 'guard', tacticId:screen?gb.g.id:null, x: gb.x, y: gb.y, tx: target.x, ty: target.y, t: 0, side: target.side }); }
      }
    }
    dmg *= defMul(target, st.t, src);
    if(src?.runes?.flank && acceptedPlan(src)==='flank' && isBack(target))dmg*=1+(st.balance>=3 ? .40 : st.balance>=2 ? .28 : .1)*src.runes.flank;
    if(st.balance>=3 && target===st.raidBoss && src?.g?.kind==='own'){
      // One matching bearer per squad. A successful response replaces the standing bonus.
      const plan=acceptedPlan(src);
      const key=plan==='screen'?'guard':plan==='rotate'||plan==='scatter'?plan:null;
      let rank=0;
      if(key)for(const a of src.g.units){
        if(a.runes?.[key] && a.alive && !a.fled && a.stunUntil<=st.t && acceptedPlan(a)===plan)
          rank=max(rank,a.runes[key]);
      }
      const counter=src.g.riposte>st.t ? .50 : 0;
      if(rank && .14*rank>counter && dmg>0)markOrder(src.g,'runeBoosts');
      dmg*=1+max(.14*rank,counter);
    }else if(st.balance>=2 && src?.g?.riposte>st.t && target===st.raidBoss)dmg*=1.32;
    if (target.shield > 0) { const a = min(target.shield, dmg); target.shield -= a; dmg -= a; markOrder(target.g,'shield',a); }
    if(target===st.raidBoss && src?.g?.kind==='own' && !st.broken && !o?.dot){
      const cutting=src.g.plan?.priority==='part' && (st.balance>=4
        ? followsCaptain(src)
        : src.g.captain?.alert && (src.captain||src.accepts));
      if(cutting)dmg*=.9;
      // Count actual HP removed. Ordinary hits glance off the shell, called
      // shots trade damage for a concentrated strike at the same weak point.
      const weight=st.balance>=3 ? (cutting?1.1:.28) : st.balance>=2 ? (cutting?1.1:.24) : (cutting?2.5:1);
      st.fracture=(st.fracture||0)+min(dmg,target.hp)*(crit?2:1)*weight;
      // Ordinary 50-person raids have a larger share of support troops.
      const threshold=st.balance>=3 ? target.fracturePct/100 : st.balance>=2 ? .30 : .24;
      st.fractureGoal=target.maxHp*threshold;
      if(st.fracture>=st.fractureGoal){
        st.broken=true;
        if(st.frontLog)frontEvent(st,src.g,'부위 파괴 · 승리 시 추가 소재',true);
      }
    }
    if (src) src.dealt += min(dmg, target.hp);
    target.taken += dmg;
    target.hp -= dmg;
    if (!(o && o.dot)) {
      target.flash = 0.18; target.hitT = st.t;
      st.fx.push({ kind: 'pop', x: target.x, y: target.y - 18, text: String(st.real ? showNum(dmg) : Math.round(dmg)), crit, ally: target.side === 0,
        mine: !!(src && src.side === 0 && src.unique), named: !!target.named, t: 0 });
    }
    // 서른 번의 전쟁 (궁극기): 그동안 체력 1에서 버틴다
    if (target.hp <= 0 && target.undyingUntil > st.t) target.hp = 1;
    if (st.pp && target.hp > 0) lowHpEvents(st, target);
    if (target.hp <= 0) {
      if (st.pp && tryRevive(st, target)) return dmg;
      st.ultPoke = true;   // 「아군이 쓰러지면」류 궁극기는 다음 틱 맨 앞에서 본다 (후퇴·패주보다 먼저)
      target.alive = false;
      target.hp = 0;
      target.downAt = st.t;
      if(target.side===1 && (target.general||target.champ||target.rivalChief||target.fieldGeneral))warEvent(st,'decapitate');
      if(st.sectors && !target.side && !target.summon)st.sectors.at(-1).downs++;
      if (!target.summon) target.g.downs++;
      if (src) {
        src.kills++;
        if (st.pp && src.pv && src.alive && src.pv.onKill.length) onKill(st, src, target);
        // 약탈의 밤 (궁극기): 그 용병단이 처치하면 처치한 아군 회복·특기 즉시
        if (src.g.lootUntil > st.t && src.alive && !target.summon) { heal(st, src, src.maxHp * src.g.lootHeal); if (src.skills[1]) src.skills[1].left = 0; }
      }
      if (st.mor) Morale.down(st, target, src);   // MOR: 쓰러짐·처치 가중·학살자·대장·보스
      if (target.captain) st.events.push({ t: st.t, text: `${target.g.name}의 대장이 쓰러졌다!`, side: target.side, gid: target.g.id });   // L21: gid — 보이는 이름 (unitLabels)
    }
    return dmg;
  }

  // 공격 스킬 한 번이 대상에 닿았을 때
  // mul: 특기 뒤 강화된 기본기 (afterSpecial)
  function strike(st, u, t, sk, mul = 1, point = null) {
    const center = point || t;
    if (!point && !t.alive) return;
    if (!point && sk.shot && t.brush && !u.hill && st.r() < 0.25) {
      st.fx.push({kind:'pop', x:t.x,y:t.y-18,text:'엄폐',miss:true,ally:t.side===0,t:0});
      return;
    }
    const basic = sk === u.skills[0] || !!sk.isBasic;   // isBasic: 변신한 기본기 (마검 해방) — 날아가는 중에 변신이 끝나도 기본기
    if (st.pp && basic) {
      // 빗나감 (연막·적 약화의 miss), 회피 (받는 기본기를 dodge 확률로 — 범위 기본기는 피하지 못한다)
      const ms = u.pa.miss + (u.buffs.length ? buffSum(u, 'miss', st.t) : 0);
      const dg = !sk.aoe && t.pv ? t.pv.dodge : 0;
      const missed = ms > 0 && st.r() < ms;   // 빗나감이 먼저 굴리고, 빗나가지 않았을 때만 회피를 굴린다 (난수 소비는 전과 같다)
      if (missed || (dg > 0 && st.r() < dg)) {
        st.fx.push({ kind: 'pop', x: center.x, y: center.y - 18, text: missed ? '빗나감' : '회피', miss: true, ally: t.side === 0, named: !!t.named, t: 0 });
        return;
      }
    }
    const crit = st.r() < 0.1;
    const A = u.atk * atkMul(u, st.t);
    const base = A * sk.dmg * mul * (0.85 + st.r() * 0.3) * (crit ? 1.7 : 1);
    const victims = sk.aoe ? st.units.filter((e) => e.alive && !e.fled && e.side !== u.side && dist(e, center) <= sk.aoe + sizeOf(e)) : [t];
    if (!point && !victims.includes(t)) victims.push(t);
    // The wing strikes once per boss special, never once per victim. A shot
    // from an earlier phase cannot trigger a counter against the new skill.
    const wings=u===st.raidBoss && st.raidCover && sk===u.skills[1] &&
      holdingCenter(st,st.raidPin) ? st.raidCover : 0;
    let dealt = 0, interceptor = null, dodger = null;
    victims.forEach((e) => {
      if ((point || e !== t) && barrier(st,center,e)) return;
      let d = base * (e === t ? 1 : 0.7), resisted = false;
      // 산개 직후 광역기 가장자리에 걸친 경우만 빗맞는다. 직격과 평타는 그대로다.
      if (u===st.raidBoss) {
        // 이전 전투는 edge가 없어 종전의 산개 판정을 유지한다.
        if (!basic && e!==t && e.evasiveUntil>st.t && e.stunUntil<=st.t &&
            dist(e,t)>sk.aoe*(sk.edge==null?0.6:0.7)){
          d*=sk.edge??0.5;
          markOrder(e.g,'evades');
          if(e.runes?.scatter){
            d*=1-(st.balance>=2 ? .5 : .3)*e.runes.scatter;
            if(st.balance>=2)e.g.riposte=st.t+(st.balance>=3?4:3);
          }
          if(sk.evade){
            dodger??=e;
            resisted=true;
          }
        }
        // 노출된 후열은 직격에 취약하다. 보호자의 거리와 전투 가능 여부를 피격 때 확인한다.
        if (sk.snipe && isBack(e)) {
          const covered=rearGuard(st,e);
          if(covered && sk.siphon && e===t){
            interceptor=covered;
            u.skills[1].left+=1.5;
            st.fx.push({kind:'label',x:u.x,y:u.y-24,text:'흡혈 차단',tacticId:covered.g.id,t:0,side:u.side});
          }
          if(covered && sk.block){
            resisted=true;
            if(e===t) interceptor=covered;
          }
          if(covered) d*=0.45;
          else d*=e===t?1.85:1.25;
        }
        if(u.response && u.raidPhase && !basic){
          // Enraged specials punish a missed handoff, an unguarded rear or a tight cluster.
          if(u.response==='rotate' && e.strain && !(e.braceUntil>st.t))d*=1.55;
          if(u.response==='screen' && isBack(e) && !resisted)d*=1.4;
          if(u.response==='scatter' && e!==t && !resisted)d*=1.5;
        }
        if(u.raidRoles){
          if(holdingCenter(st,e)) d*=0.90;
          if(st.raidCover && holdingCenter(st,st.raidPin)){
            if(wings && u.lightningRelay && (e.g===st.raidPin.g || linkedWing(st,e))) resisted=true;
            if(e.g===st.raidPin.g) d*=st.raidCover===5?0.72:0.85;
            else if(linkedWing(st,e)) d*=basic?0.85:0.60;
          }
          if(!basic && e!==t && raidWing(e) && e.evasiveUntil>st.t && e.stunUntil<=st.t &&
              dist(e,t)>sk.aoe*0.55) d*=0.72;
        }
        if(e.strain) d*=1+(u.strainBonus??0.4)*e.strain;
        // 교대 쌍이 서로 닿는 동안만 신선한 전열이 연타를 끊고 받쳐 준다.
        if ((u.skills[0].pressure || u.raidRoles) && e.braceUntil>st.t && e.partner?.alive && !e.partner.fled &&
            e.partner.stunUntil<=st.t && dist(e,e.partner)<32 && !barrier(st,e,e.partner)) d*=0.5;
        if((sk.pressure || sk.sunder) && !isBack(e)) {
          e.strain=min(3,(e.strain||0)+1);
          e.strainEnd=st.t+3;
          if(sk.sunder || e.strain===2) st.fx.push({kind:'label',x:e.x,y:e.y-22,text:'방어 약화',t:0,side:e.side});
        }
      }
      if (!point && sk.shot && e.hill && !u.hill && st.ground?.version===2) d *= 0.7;
      else if (e.atGate && u.side!==e.side && (e.side?u.x<188:u.x>132)) d *= 0.7;
      // 능력치 전투: 비율 방어 — K · 공격 / (공격 + 방어 × (1 - 관통)). 방어가 높아도 피해가 0 이 되지는 않는다.
      if (st.real) {
        const pierce = sk.pierce != null ? sk.pierce : (Stats.KN.PIERCE[sk.shot] || 0);
        d *= Stats.KN.K * A / (A + e.def * (1 - pierce));
      }
      const ex = (sk.exec || 0) + u.pa.exec;
      if (ex && e.hp / e.maxHp < 0.35) d *= 1 + ex;
      const v = u.pv;
      if (v) {
        if (v.vsBig && isBig(e)) d *= 1 + v.vsBig;
        else if (v.vsMon && e.mon) d *= 1 + v.vsMon;
        if (v.preferDmg && basic && isDiver(e, st.units.filter((a) => a.alive && !a.fled))) d *= 1 + v.preferDmg;
      }
      // 보스 특기를 읽고 피해를 줄이거나, 시전 직후 2초간 빈틈을 노린다.
      if (e.field?.boss === u && e.alert && !basic && e.stunUntil <= st.t) d *= 0.60;
      if (u.field?.boss === e && u.alert && e.openUntil > st.t) d *= 1.35;
      // 중앙이 붙잡은 동안 양익은 측면을 공략하고 교대 직후의 빈틈을 노린다.
      if(e.raidRoles && raidWing(u) && u.alert && st.raidAnchor && holdingCenter(st,st.raidAnchor)){
        const flank=acceptedPlan(u)==='flank';
        if(flank || abs(u.y-e.y)>=10) d*=flank?1.22:1.10;
        if(e.exposedUntil>st.t) d*=1.35;
        if(linkedWing(st,u)) d*=1.55;
      }
      dealt += damage(st, e, d, crit && e === t, u);
      if (sk === u.skills[1]) u.spHits = (u.spHits || 0) + 1;   // 궁극기 「(자기 특기)가 적 n명을 맞히면」 (특기를 쓸 때마다 0 부터)
      if (u.pounce && e === t && e.alive) { stunFor(st, e, u.pounce); u.pounce = 0; }   // 늑대 왕의 사냥: 첫 덮침 기절
      if(resisted) return;
      const stun = (sk.stun || 0) + (basic && v ? v.onHit.reduce((a, h) => a + (h.stun || 0), 0) : 0);
      if (stun && e.alive) stunFor(st, e, stun);
      if (sk.slow && e.alive) e.slowUntil = max(e.slowUntil || 0, st.t + sk.slow * (e.boss ? 0.4 : e.bigMon ? 0.7 : 1));
      if (st.pp && e.alive) {
        if (sk.dot) addDot(st, u, e, sk.dot, `dot:${sk.name}:${st.units.indexOf(u)}`);
        if (v) onHitFx(st, u, e, basic ? v.onHit : v.onSpecial, e === t);
      }
    });
    if (st.mor && !basic && u.side === 1) Morale.hits(st, u, sk, victims.length);   // MOR: 보스 특기·큰 몬스터 포효
    const special = !basic;
    st.fx.push({ kind: 'hit', x: center.x, y: center.y - 8, dir: u.face, melee: !sk.shot, style: sk.shot ? null : meleeStyle(sk), big: crit || special, special, t: 0,
      color: SHOT_COLOR[sk.shot] || (u.side === 0 ? '#bfe8ff' : '#ffb0a0') });
    if (sk.aoe) st.fx.push({ kind: 'boom', caster:u, skill:sk, x: center.x, y: center.y - 8, r: sk.aoe, t: 0, color: SHOT_COLOR[sk.shot] || '#f39c12' });
    // 같은 광역기를 여러 명이 피하더라도 반격은 한 번만 적용한다.
    if ((interceptor || dodger) && u.alive) {
      const counter=sk.siphon || sk.block || sk.evade;
      damage(st,u,u.maxHp*counter,false,interceptor || dodger,NO_GUARD);
      if(!sk.siphon) st.fx.push({kind:'label',tacticId:(interceptor||dodger).g.id,x:u.x,y:u.y-24,text:dodger?'산개 반격':'보호 반격',t:0,side:u.side});
    } else if (sk.drain && u.alive) {
      u.hp = min(u.maxHp, u.hp + dealt * sk.drain);
      if (dealt > 0) st.fx.push({ kind: 'drain', x: t.x, y: t.y, tx: u.x, ty: u.y, t: 0 });
    }
    if(wings && u.alive && holdingCenter(st,st.raidPin)){
      const responders=st.groups.filter(g=>g.captain?.alive && !g.captain.fled &&
        g.captain.stunUntil<=st.t && linkedWing(st,g.captain));
      if(responders.length){
        const lead=responders[0];
        // Cap reflected force so high-HP endurance bosses retain their advantage.
        const force=u.lightningRelay ? min(u.maxHp*0.08,u.atk*14) : min(u.maxHp*0.06,u.atk*12);
        const hpBefore=u.hp;
        damage(st,u,force*(responders.length>1?1:0.6),false,lead.captain,NO_GUARD);
        st.counters=(st.counters||0)+1;
        st.returned=(st.returned||0)+max(0,hpBefore-u.hp);
        for(const g of responders)markOrder(g,'counters');
        st.fx.push({kind:'label',tacticId:lead.id,x:u.x,y:u.y-24,text:'연계 반격',t:0,side:u.side});
      }
    }
    if (sk.selfBuff) addBuff(st, u, sk.selfBuff);
    const v = u.pv;
    if (v && dealt > 0) {
      // 전투 기도: 준 피해의 일부로 가장 다친 아군을 치유
      if (v.lifelink) {
        let w = null;
        for (const q of u.g.units) if (q.alive && !q.fled && q.hp < q.maxHp && (!w || ratio(q) < ratio(w))) w = q;
        if (w) { u.healed += heal(st, w, dealt * v.lifelink); st.fx.push({ kind: 'heal', x: w.x, y: w.y - 14, t: 0, named: !!w.named }); }
      }
      // 돌격 신호: 처음 적을 벨 때 용병단 공격 +
      if (v.firstHit && !u.firstHitDone) {
        u.firstHitDone = true;
        u.g.units.forEach((q) => { if (q.alive && !q.fled) addBuff(st, q, { atk: v.firstHit.atk, dur: v.firstHit.dur }, 'firstHit'); });
        st.fx.push({ kind: 'ring', x: u.x, y: u.y - 6, r: 40, t: 0, color: '#ef6a6a' });
      }
    }
  }

  function mend(st, u, t, sk) {
    const list = sk.aoe ? st.units.filter((a) => a.alive && !a.fled && a.side === u.side && dist(a, t) <= sk.aoe) : [t];
    list.forEach((a) => {
      if (!a.alive) return;
      const before = a.hp;
      a.hp = min(a.maxHp, a.hp + u.healPow * sk.heal * (0.9 + st.r() * 0.2) * healMul(a, st.t));
      u.healed += a.hp - before;
      st.fx.push({ kind: 'heal', x: a.x, y: a.y - 14, t: 0, named: !!a.named });
      if (sk.buff) addBuff(st, a, sk.buff);
      if (u.pv && u.pv.healBuff) addBuff(st, a, { def: u.pv.healBuff.dr, dur: u.pv.healBuff.dur }, 'healBuff');
    });
    if (sk.aoe) st.fx.push({ kind: 'ring', caster:u, skill:sk, x: t.x, y: t.y - 6, r: sk.aoe, t: 0, color: '#7ed37e' });
  }

  // 같은 윤곽을 미리보기, 이동, 전투 판정에 쓴다. 예전 저장은 사각형 판정을 보존한다.
  const outlines = new WeakMap();
  function contour(z) {
    const old=outlines.get(z);
    if (old && old.w===z.w && old.x===z.x && old.h===z.h && old.y===z.y) return old.points;
    const rock=z.kind==='wall', n=rock?14:40, points=[];
    const phase=(z.shape%997)*0.0063, bend=z.kind==='ice'?0.21:0.1;
    for (let i=0;i<n;i++) {
      const t=2*Math.PI*i/n;
      const r=0.84+0.09*Math.cos(3*t+phase)+0.06*Math.sin(5*t-phase)+0.04*Math.cos(8*t+phase);
      const a=r*Math.cos(t), b=r*Math.sin(t)+bend*Math.sin(a*4+phase);
      points.push({x:a,y:b});
    }
    for(const k of ['x','y']) {
      const v=points.map(p=>p[k]), lo=min(...v), hi=max(...v);
      for(const p of points) p[k]=z[k]+(p[k]-lo)/(hi-lo)*(k==='x'?z.w:z.h);
    }
    outlines.set(z,{x:z.x,y:z.y,w:z.w,h:z.h,points});
    return points;
  }
  function inside(u,z) {
    if(u.x<z.x || u.x>z.x+z.w || u.y<z.y || u.y>z.y+z.h) return false;
    if(z.shape==null) return true;
    const pts=contour(z);
    let hit=false;
    for(let i=0,j=pts.length-1;i<pts.length;j=i++) {
      const a=pts[i],b=pts[j];
      if((a.y>u.y)!==(b.y>u.y) && u.x<(b.x-a.x)*(u.y-a.y)/(b.y-a.y)+a.x) hit=!hit;
    }
    return hit;
  }
  function crosses(a, b, z) {
    const dx = b.x - a.x, dy = b.y - a.y;
    if (!dx && (a.x < z.x || a.x > z.x + z.w)) return false;
    if (!dy && (a.y < z.y || a.y > z.y + z.h)) return false;
    const x = dx ? (z.x - a.x) / dx : 0, y = dy ? (z.y - a.y) / dy : 0;
    const x2 = dx ? x + z.w / dx : 1, y2 = dy ? y + z.h / dy : 1;
    if(max(0,min(x,x2),min(y,y2)) > min(1,max(x,x2),max(y,y2))) return false;
    if(z.shape==null || inside(a,z) || inside(b,z)) return true;
    const pts=contour(z);
    for(let i=0,j=pts.length-1;i<pts.length;j=i++) {
      const p=pts[j],q=pts[i],ex=q.x-p.x,ey=q.y-p.y,det=dx*ey-dy*ex;
      if(!det) continue;
      const t=((p.x-a.x)*ey-(p.y-a.y)*ex)/det;
      const u=((p.x-a.x)*dy-(p.y-a.y)*dx)/det;
      if(t>=0 && t<=1 && u>=0 && u<=1) return true;
    }
    return false;
  }
  const barrier = (st,a,b,over=false) => st.ground && st.ground.walls.find(z => !(over && z.fort) && crosses(a,b,z));
  // 성 안 고지의 사수만 성벽 너머로 쏜다. 이동 및 폭발 판정은 벽을 그대로 쓴다.
  const parapet = (st,u) => u.hill && st.ground?.castle && u.side===st.ground.defender;
  const shotBlock = (st,u,t,sk) => !sk.fall && barrier(st,u,t,sk.shot && parapet(st,u));
  const rangeOf = (u,sk) => sk.range + (u.hill && sk.shot && sk.tgt !== 'hurt' ? 12 : 0);

  function prepareGround(st, plan) {
    const zones = plan.zones.map(z => ({...z}));
    st.ground = { ...plan, zones, walls: zones.filter(z => z.kind === 'wall') };
    for (const u of st.units) for (const z of st.ground.walls)
      if (inside(u,z)) u.x = u.side ? z.x+z.w+1 : z.x-1;
  }
  function groundTick(st) {
    const p = st.ground;
    if (p.zones.some(z => z.until <= st.tick)) p.zones = p.zones.filter(z => !z.until || z.until > st.tick);
    for (const u of st.units) {
      if (!u.alive || u.fled) continue;
      u.atGate = u.hill = u.brush = u.ice = false;
      u.groundSpeed = 1;
      let loss = 0;
      for (const z of p.zones) {
        if (!inside(u,z)) continue;
        if (z.kind === 'mud' && !u.boss) u.groundSpeed *= 0.6;
        if (z.kind === 'ice') { u.ice = true; u.groundSpeed *= u.boss ? 1.85 : 1.4; }
        if (z.kind === 'gate') {
          if (u.side!==p.defender) u.groundSpeed *= 0.55;
          else u.atGate=true;
        }
        if (z.kind === 'hill') u.hill = true;
        if (z.kind === 'brush') u.brush = true;
        if (z.kind === 'fire' || z.kind === 'poison') loss = max(loss, z.kind === 'fire' ? 0.03 : 0.02);
      }
      if (loss && st.tick % 20 === 0 && !u.boss) damage(st,u,u.maxHp * loss,false,null,DOT_HIT);
    }
  }
  function bossGround(st,u,t) {
    const p = st.ground;
    if (!p || !u.boss || !p.boss) return;
    const region = p.region;
    if (region === 'frost' && u.ice && t !== u && !barrier(st,u,t)) {
      const d = dist(u,t);
      if (d > 18) {
        const k = min(1-18/d,45/d);
        u.x += (t.x-u.x)*k; u.y += (t.y-u.y)*k; u.dashed = true;
      }
    } else if (region === 'forest' || region === 'plains') {
      if (u.brush) u.stealthUntil = max(u.stealthUntil,st.t + 1.5);
    } else if (region === 'swamp') {
      const mud = p.zones.find(z => z.kind === 'mud');
      if (mud && mud.w < 166) { mud.x -= 8; mud.w += 16; }
    } else if (region === 'mountain' || region === 'holy') {
      const wall = p.walls.shift();
      if (wall) p.zones.splice(p.zones.indexOf(wall),1);
      if (region === 'mountain') for (const a of st.units)
        if (a.alive && !a.fled && a.side !== u.side && dist(a,t) <= 22) damage(st,a,a.maxHp*0.05,false,u);
    } else if (region === 'desert' || region === 'coast') {
      p.zones.push({ kind: region === 'desert' ? 'fire' : 'poison', x:clamp(t.x-16,0,W-32),
        y:clamp(t.y-12,TOP,BOTTOM-24), w:32, h:24, ...(p.version>=2?{shape:st.tick}:{}), until:st.tick+100 });
    }
  }

  // 모든 부대가 벽을 돌아간다. 지휘를 수용한 부대는 위아래 통로를 나눠 쓴다.
  function detour(st,u,t) {
    if (!st.ground) return null;
    const wall = barrier(st,u,t);
    const z = wall || (u.alert && !u.boss && st.ground.zones.find(a =>
      ['mud','poison','fire'].includes(a.kind) && !inside(t,a) && crosses(u,t,a)));
    if (!z) return null;
    const up = z.y-6, down = z.y+z.h+6;
    const joint = u.field?.chief?.alert && u.alert && (u.accepts || u.leader);
    const upper = joint && u.field.leaders.length > 1 ? u.g.id % 2 === 0 : u.y+t.y < up+down;
    const y = up < TOP ? down : down > BOTTOM ? up : upper ? up : down;
    const left = u.x < z.x, right = u.x > z.x+z.w;
    const x = abs(u.y-y) < 3 || (y === up ? u.y < up : u.y > down)
      ? (t.x > u.x ? z.x+z.w+4 : z.x-4) : left ? min(z.x-3, u.x+abs(u.y-y)*2) : right ? max(z.x+z.w+3,u.x-abs(u.y-y)*2) : u.x;
    return {x,y};
  }
  // 판단에 성공한 사수는 사격 가능한 가까운 엄폐물과 고지를 우선한다.
  // 추격당할 때는 적이 위험 구역을 가로지르는 위치를 더 높게 평가한다.
  function firingPost(st,u,t,reach) {
    if (!st.ground || !u.alert || !u.skills[0].shot || u.healer || u.hill || u.brush) return null;
    let post = null, best = 0;
    for (const z of st.ground.zones) {
      if (z.kind !== 'hill' && z.kind !== 'brush') continue;
      const p = { x:clamp(u.x,z.x+4,z.x+z.w-4), y:clamp(u.y,z.y+4,z.y+z.h-4) };
      for(let i=0; i<4 && !inside(p,z); i++) {
        p.x=(p.x+z.x+z.w/2)/2; p.y=(p.y+z.y+z.h/2)/2;
      }
      const d = dist(u,p), range = dist(p,t);
      if (d > (acceptedPlan(u)==='terrain'?80:48) || range > reach + (z.kind === 'hill' ? 12 : 0) || range < reach*0.45 ||
          barrier(st,u,p) || barrier(st,p,t)) continue;
      const lure = t.target === u && st.ground.zones.some(h => ['mud','fire','poison'].includes(h.kind) && crosses(p,t,h));
      const score = (z.kind === 'hill' ? 50 : 40) - d + (lure ? 25 : 0);
      if (score > best) { best = score; post = p; }
    }
    return post;
  }

  function routeVector(st,u,t) {
    const p = detour(st,u,t);
    if (!p) return null;
    const d = dist(p,u);
    return d > 0.1 ? [(p.x-u.x)/d,(p.y-u.y)/d] : null;
  }
  function terrainMove(st,u) {
    if (u.ice && !u.dashed && !(u.stunUntil > st.t)) {
      if (u.moving) { u.slideX = u.x-u.ox; u.slideY = u.y-u.oy; }
      else if (u.slideX || u.slideY) { u.x += (u.slideX *= 0.68); u.y += (u.slideY *= 0.68); }
    } else u.slideX = u.slideY = 0;
    const from = {x:u.ox,y:u.oy};
    const wall = barrier(st,from,u);
    if (!wall) return;
    if (inside(from,wall)) { u.x = u.side ? wall.x+wall.w+1 : wall.x-1; return; }
    if (!crosses(from,{x:u.ox,y:u.y},wall)) u.x = u.ox;
    else if (!crosses(from,{x:u.x,y:u.oy},wall)) u.y = u.oy;
    else { u.x = u.ox; u.y = u.oy; }
  }
  function fieldCommand(st) {
    const corps = st.groups.filter(g => g.side === 0 && g.captain?.leader && g.captain.tactics?.drill === 2);
    if (!corps.length) return;
    const boss = st.units.find(e => e.side === 1 && e.boss);
    if (!boss && corps.length < 2) return;
    const leaders = corps.map(g => g.captain).sort((a,b) => b.tactics.chance - a.tactics.chance || b.level - a.level);
    const field = { leaders, boss, chief: null, mark: null };
    st.field = field;
    for (const g of corps) for (const u of g.units) if (u.tactics?.drill === 2) u.field = field;
  }
  function directField(st, live) {
    const f = st.field;
    const c = f.chief = f.leaders.find(a => a.alive && !a.fled && !a.g.routed && !a.g.waiting);
    f.mark = null;
    if (!c || !c.alert) return;
    if (f.boss?.alive && f.boss.openUntil > st.t) f.mark = f.boss;
    else if (c.target?.alive && !c.target.fled && !c.target.g.routed) f.mark = c.target;
    if (c.tactics.style === 'guard') {
      const threat = live.find(e => e.side !== c.side && !e.g.routed && e.target?.alive && isBack(e.target) && dist(e,e.target) < 32);
      if (threat) f.mark = threat;
    }
  }
  function fieldAim(st,u,e) {
    if (!u.field || !u.alert) return 0;
    const { boss, chief, mark } = u.field;
    if (e === boss && boss.openUntil > st.t) return 72;
    if ((e.summon || (boss && e !== boss && e.g === boss.g)) && e.target && isBack(e.target)) return 40;
    if (e === mark && chief !== u && u.accepts) {
      if (chief.tactics.style === 'focus') return 40;
      if (chief.tactics.style === 'guard') return 24;
    }
    return 0;
  }
  // 2초 단위로 판단을 고정한다. 전투 난수열을 소비하지 않는다.
  function assess(st, u) {
    const windowId = Math.floor(st.t / 2);
    if (u.thoughtAt === windowId) return;
    u.thoughtAt = windowId;
    if (u.tactics.accept != null) {
      u.accepts = Stats.mix(0x51ac, st.thoughtSeed, windowId, u.id) / 4294967296 < u.tactics.accept / 100;
    }
    u.alert = Stats.mix(st.thoughtSeed, u.id??u.tactics.brain, windowId, 0xacca) / 4294967296 < u.tactics.chance / 100;
  }
  // 공격대 명령은 대장 판단과 단원의 수용 판정을 통과할 때 시작한다.
  // 출격 당시 역할 규칙만 적용한다. 예비대는 실제 합류한 전선을 따른다.
  // Only a frontliner in contact can pin the boss. Each wing follows its own
  // captain; support units and a routed or stunned captain cannot coordinate.
  function raidCoordination(st,live) {
    const boss=st.raidBoss;
    st.raidPin=live.find(u=>holdingCenter(st,u) && acceptedPlan(u)==='rotate' &&
      dist(u,boss)<=(boss.lightningRelay?44:36) && !barrier(st,u,boss));
    const previous=st.raidCover;
    st.raidCover=0;
    if(!st.raidPin) return;
    const sk=boss.skills[1];
    const response=sk.wingOrder || (sk.evade || sk.aim==='cluster' ? 'scatter' : 'screen');
    for(const u of live){
      if(!u.captain || !raidWing(u) || u.stunUntil>st.t || acceptedPlan(u)!==response) continue;
      if(dist(u,boss)>100 || barrier(st,u,boss)) continue;
      st.raidCover|=1<<u.g.lane;
    }
    if(st.raidCover && !previous){
      st.links=(st.links||0)+1;
      st.firstLink??=+st.t.toFixed(1);
    }
  }
  function linkedWing(st,u) {
    return st.raidCover && raidWing(u) && (st.raidCover & (1<<u.g.lane)) &&
      holdingCenter(st,st.raidPin) && u.g.captain?.stunUntil<=st.t && acceptedPlan(u);
  }
  function raidWing(u) {
    return u.g.kind==='own' && (u.g.lane===0 || u.g.lane===2) && !u.g.waiting && !u.g.routed;
  }
  function holdingCenter(st,u) {
    return u.g.kind==='own' && u.g.lane===1 && !u.g.waiting && !u.g.routed && u.alive && !u.fled &&
      !isBack(u) && u.stunUntil<=st.t && !(u.restUntil>st.t) && !(u.stealthUntil>st.t);
  }
  // 특기의 고유 표적과 도발은 유지한다. 중앙이 무너지면 기본 공격으로 노출된 후열을 압박한다.
  function raidPriority(st,e) {
    if(st.fronts?.[0][1].broken) return isBack(e)?85:0;
    if(e.restUntil>st.t) return -55;
    if(!holdingCenter(st,e)) return 0;
    return e.relieveUntil>st.t?75:acceptedPlan(e)==='rotate'?38:12;
  }
  function rearGuard(st,target) {
    if (!isBack(target) || target.g.routed || target.g.waiting) return null;
    let best=null, near=st.raidBoss?.raidRoles && raidWing(target)?58:46;
    for (const a of target.g.units) {
      if (!a.alive || a.fled || isBack(a) || a.stunUntil>st.t || a.hp<=a.maxHp*0.35 ||
          acceptedPlan(a)!=='screen' || barrier(st,a,target)) continue;
      const d=dist(a,target);
      if (d<=near) { best=a; near=d; }
    }
    return best;
  }
  function raidStep(st,u,speed,x,y) {
    endRun(st,u);
    x=clamp(x,6,W-6); y=clamp(y,TOP+3,BOTTOM-3);
    const dx=x-u.x,dy=y-u.y,d=len2(dx,dy);
    if(d<2) return;
    const path=routeVector(st,u,{x,y}) || [dx/d,dy/d];
    const v=min(d,speed*DT);
    u.x+=v*path[0]; u.y+=v*path[1]; u.face=dx>=0?1:-1;
    u.moving=true; u.wantStep=v;
  }
  function raidManeuver(st,u,live,speed) {
    const boss=st.raidBoss;
    if(!boss.alive || boss.g.routed || u.hold>st.t || u.tauntUntil>st.t) return false;
    const plan=acceptedPlan(u), d=dist(u,boss);
    const pressured=boss.skills[0].pressure;
    const center=boss.raidRoles && u.g.lane===1;
    if(plan==='rotate' && !isBack(u) && (u.hp<=u.maxHp*(center?0.60:boss.raidRoles?0.50:0.4) || u.strain>=1) && d<(pressured?36:32) &&
        !(u.g.exchangeUntil>st.t) && !(u.restUntil>st.t)) {
      const relief=u.g.units.find(a=>a!==u && a.alive && !a.fled && !isBack(a) &&
        a.hp>a.maxHp*0.55 && a.stunUntil<=st.t && acceptedPlan(a)==='rotate' &&
        (!boss.raidRoles || (!(a.restUntil>st.t) && (u.strain || a.hp/a.maxHp>u.hp/u.maxHp) && dist(a,boss)<=42 && !barrier(st,a,boss))) &&
        (!(pressured || boss.raidRoles) || (dist(u,a)<32 && !barrier(st,u,a))));
      if(relief) {
        markOrder(u.g,'swaps');
        const rank=max(u.runes?.rotate||0,relief.runes?.rotate||0);
        if(rank){
          for(const a of [u,relief])setShield(a,a.maxHp*(st.balance>=2 ? .16 : .08)*rank);
          if(st.balance>=2)u.g.riposte=st.t+(st.balance>=3?4:2.5);
        }
        u.restUntil=st.t+2.6; u.g.exchangeUntil=st.t+4;
        relief.relieveUntil=st.t+1.6;
        if(pressured || boss.skills[1].sunder) {
          // 연타를 받던 전열을 가까운 동료가 인계하면 적이 목표를 놓쳐 빈틈이 생긴다.
          if(u.strain && dist(relief,boss)<=36 && !barrier(st,relief,boss) && !(boss.regroupUntil>st.t)) {
            markOrder(u.g,'interrupts');
            boss.regroupUntil=st.t+4;
            const skill=boss.skills[1];
            if(skill.relief && skill.dot){
              for(const ally of [u,relief]) if(ally.dots) ally.dots=ally.dots.filter(dot=>dot.src!==boss);
            }
            const counter=skill.sunder || skill.relief;
            if(counter) damage(st,boss,boss.maxHp*counter,false,relief,NO_GUARD);
            boss.skills[0].left+=0.85;
            boss.skills[1].left+=1.6;
            boss.openUntil=max(boss.openUntil||0,st.t+1.5);
            st.fx.push({kind:'label',x:boss.x,y:boss.y-24,text:'연타 중단',tacticId:relief.g.id,t:0,side:boss.side});
          }
        }
        if(pressured || boss.raidRoles){
          relief.strain=0;
          if(boss.raidRoles) u.strain=0;
          u.braceUntil=relief.braceUntil=st.t+(center?2.1:1.6);
          u.partner=relief; relief.partner=u;
          u.g.exchangeUntil=st.t+(center?2.4:boss.raidRoles?3:2.6);
        }
        if(center){
          boss.exposedUntil=st.t+2;
          boss.retarget=0;
        }
        st.fx.push({kind:'label',x:u.x,y:u.y-22,text:'교대',tacticId:u.g.id,t:0,side:u.side});
      }
    }
    if(u.restUntil>st.t && (u.hp<u.maxHp*0.65 || u.strain || (boss.raidRoles && u.restUntil>st.t+1.4))) {
      raidStep(st,u,speed,boss.x-56,u.y);
      return true;
    }
    if(u.relieveUntil>st.t && d>u.skills[0].range+sizeOf(boss)+BODY) {
      raidStep(st,u,speed,boss.x,boss.y);
      return true;
    }
    const sk=boss.skills[1];
    if(plan!=='scatter' || sk.left>1.1 || d>sk.range+sk.aoe+15 ||
        (sk.left<=0 && d>sk.range+BODY) || boss.stunUntil>st.t+1.1) return false;
    // 공격·치유가 준비되면 본래 행동을 우선한다. 전열은 타격 거리 안에서만 이동한다.
    const rear=isBack(u), reach=rangeOf(u,u.skills[0])+sizeOf(boss)+(rear?0:BODY);
    if(d>reach || u.skills.some(k=>k.left<=DT)) return false;
    // 주변 아군이 적은 방향으로 이동한다. 한 번 정한 방향은 잠시 유지한다.
    if(!(u.spreadUntil>st.t)) {
      let up=0,down=0;
      for(const a of live) if(a!==u && a.side===u.side && !a.g.routed && dist(a,u)<sk.aoe) {
        if(a.y<u.y) up++; else down++;
      }
      if(up+down<2) return false;
      const sign=up===down?(u.y<boss.y?-1:1):up<down?-1:1;
      const x=u.x-(rear?16:0),y=clamp(u.y+sign*(rear?28:14),TOP+3,BOTTOM-3);
      const k=min(1,(reach-1)/(len2(x-boss.x,y-boss.y)||1));
      u.spreadY=boss.y+(y-boss.y)*k;
      u.spreadX=boss.x+(x-boss.x)*k;
      u.spreadUntil=st.t+0.65;
    }
    if(len2(u.spreadX-u.x,u.spreadY-u.y)<2) return false;
    raidStep(st,u,speed,u.spreadX,u.spreadY);
    u.evasiveUntil=st.t+0.7;
    return true;
  }
  function followsCaptain(u) {
    const c=u.g.captain;
    return c?.leader && c.alive && !c.fled && !c.g.routed && c.alert && (u===c || u.accepts);
  }
  function acceptedPlan(u) {
    const c=u.g.captain;
    return followsCaptain(u)
      ? (c.g.phaseDirective || c.tactics?.directive) : null;
  }
  function orders(u) {
    const plan=acceptedPlan(u);
    if(plan) return ({flank:'rush',delay:'careful',protect:'guard',terrain:'careful',screen:'guard',rotate:'careful',scatter:'careful'})[plan] || plan;
    const c = u.g.captain;
    return c && c.leader && c.alive && !c.fled && !c.g.routed && c.alert &&
      (u.tactics.accept == null || u.accepts) ? c.tactics.style : u.tactics.style;
  }
  // 성향은 평소의 우선순위다. 판단에 성공하면 직업별 역할과 표적 상태도 고려한다.
  function tacticalAim(u) { return u.alert || u.tactics?.accept != null; }
  // 사격 목표가 있으면 사거리 밖 적에게 끌려가지 않는다. 도발은 별도 처리한다.
  function hasShot(st, u, sk, live) {
    return sk.shot && u.tactics?.accept != null && live.some(e => e.side !== u.side && !e.g.routed &&
      !(e.stealthUntil > st.t) && dist(e,u) <= rangeOf(u,sk) + sizeOf(e) && !shotBlock(st,u,e,sk));
  }
  function aimBonus(st, u, e, live, sk) {
    const style = orders(u);
    let bonus = 0;
    const plan=acceptedPlan(u);
    const audit=u.g.audit;
    if(u.g.duty==='pursue' && audit && audit.pursuitAimAt==null && e.alive && !e.fled){
      // Keep the furthest confirmed step across all members and candidates.
      if(plan)audit.pursuitStatus='evaluated';
      else if(audit.pursuitStatus==='pending')audit.pursuitStatus='noPlan';
    }
    if(u.alert && u.tactics.field){
      const p=u.g.plan?.priority;
      if(p && u.g.captain?.alert && (u.captain || u.accepts) &&
          ((p==='chief' && e.captain)||(p==='support' && e.healer)||
           (p==='shooter' && e.skills[0].shot)||(p==='weak' && ratio(e)<.4)))bonus+=92;
      if(u.cls==='warrior' && e.target?.g===u.g && isBack(e.target))bonus+=42;
      if(u.cls==='archer' && e.healer)bonus+=22;
      if(u.cls==='rogue' && isBack(e))bonus+=32;
    }
    if(plan){
      if(u.g.duty==='archers' && e.skills[0].shot && !e.healer)bonus+=145;
      if(u.g.envelop && isBack(e))bonus+=95;
      if(u.g.duty==='pin' && e.g.lane===1)bonus+=70;
      if(u.g.duty==='pursue'){
        const weight=145*(1-ratio(e));
        bonus+=weight;
        // A scoring bonus is not proof that the target changed or an attack landed.
        if(weight>0 && u.g.audit && e.alive && !e.fled)u.g.audit.pursuitAimAt??=+st.t.toFixed(2);
      }
    }
    if(plan==='protect' && e.target===u.g.captain) bonus+=115;
    if(plan==='flank' && isBack(e)) bonus+=65;
    if(plan==='rush' && !isBack(e)) bonus+=58;
    if(plan==='delay' && e.target===u) bonus+=45;
    if (style === 'rush') bonus += e.healer ? 56 : isBack(e) ? 38 : e.captain ? 24 : 0;
    if (style === 'guard' && isDiver(e, live)) bonus += 64;
    if (style === 'focus') {
      const leader = u.g.captain;
      if (leader !== u && leader?.alive && !leader.fled && leader.target === e) bonus += 32;
      bonus += 38 * (1 - ratio(e));
    }
    if (style === 'careful') bonus += (e.target === u ? 12 : 0) + 50 * (1 - ratio(e));
    // 후열이 없는 난전에서는 적 대장에게 몰리지 않고 닿는 적부터 마무리한다.
    if (style === 'rush' && u.tactics.accept != null && !sk.shot && !live.some(f => f.side !== u.side && !f.g.routed && isBack(f))) {
      return u.alert && meleeDist(u,e) <= sk.range + BODY + sizeOf(e) ? 40 * (1 - ratio(e)) : 0;
    }
    // 사거리 밖에서는 사격 각도부터 확보한다. 가까운 적을 지나쳐 후열을 쫓지 않는다.
    if (u.tactics.accept != null && sk.shot && sk === u.skills[0] && dist(e,u) > rangeOf(u,sk) + sizeOf(e)) return 0;
    if (!u.alert) {
      // 시야가 좁아지면 이미 아군이 노리는 적보다 가까운 다른 적에게 화력이 흩어진다.
      const split = u.tactics?.drill && u.g.captain !== u && u.g.captain.target === e;
      return bonus * 0.25 - (split ? 6 : 0);
    }
    if (u.tactics.accept != null && style === 'rush') {
      const weak = 1 - ratio(e);
      if (sk.shot) {
        const c = u.g.captain;
        const support = c !== u && c.alive && !c.fled && c.target === e;
        bonus = bonus * 0.3 + 60 * weak + (support ? 36 : 0);
      } else if (u.cls !== 'rogue') {
        bonus = bonus * 0.5 + 40 * weak;
      }
    }
    if (u.cls === 'rogue' && isBack(e)) bonus += 36;
    if (u.cls === 'warrior' && isDiver(e, live)) bonus += 24;
    if (u.cls === 'archer' && ratio(e) < 0.3) bonus += 25;
    if (sk?.exec) bonus += 65 * (1 - ratio(e));
    if (sk?.aoe && sk.tgt !== 'self') {
      for (const f of live) if (f !== e && f.side === e.side && !f.g.routed && dist(f,e) <= sk.aoe) bonus += 50;
    }
    return bonus;
  }
  function triage(u, a, sk, live) {
    let urgency = 0;
    for (const f of live) {
      if (f.g.routed) continue;
      if (f.side !== u.side && f.target === a && dist(f,a) <= f.reach + 12) urgency += 0.12;
      if (sk.aoe && f !== a && f.side === u.side && dist(f,a) <= sk.aoe) urgency += (1 - ratio(f)) * 0.35;
    }
    return min(0.35, urgency) + (ratio(a) < 0.25 ? 0.45 : 0);
  }
  function pickTarget(st, u, sk, live) {
    if (sk.tgt === 'self') return live.some((e) => e.side !== u.side && !e.g.routed && dist(e, u) < 70) ? u : null;
    if (sk.tgt === 'hurt') {
      const threshold = sk === u.skills[0] ? 0.9 : 0.7;
      let best = null, worst = threshold;
      for (const a of live) {
        if (a.side !== u.side) continue;
        const ratio = a.hp / a.maxHp;
        if (ratio >= threshold || dist(a, u) > sk.range || (sk.shot && barrier(st,u,a))) continue;
        const score = a.restUntil>st.t && a.g===u.g && acceptedPlan(u)==='rotate' ? ratio-1 :
          u.tactics?.drill && !u.alert && ratio >= 0.25
          ? 0.25 + 0.4 * dist(a, u) / sk.range
          : ratio - (u.alert && sk.left <= 0 ? triage(u, a, sk, live) : 0);
        if (score < worst) { worst = score; best = a; }
      }
      return best;
    }
    const reach = (sk.dash ? max(sk.range, 60) : rangeOf(u,sk) + (sk.shot ? 0 : BODY));
    let best = null, bd = Infinity;
    for (const e of live) {
      if (e.side === u.side || e.g.routed || e.stealthUntil > st.t) continue;
      const d = (sk.shot ? dist(e, u) : meleeDist(e, u)) - sizeOf(e);
      if (!(d <= reach) || shotBlock(st,u,e,sk)) continue;
      if (u.tactics && u.tauntUntil > st.t && u.tauntBy === e) return e;
      let score = d;
      // 공격대 특기도 사거리·은신·차폐·도발 판정 이후에만 대상을 고른다.
      if (sk.pressure) {
        // 자세가 무너진 전열을 연속으로 노린다. 교대해 사거리에서 벗어나면 추격을 멈춘다.
        score-=40*(e.strain||0);
      } else if (u.raidSize && sk.aim) {
        if (sk.aim==='weak') score=e.hp/e.maxHp*1000+d/100;
        if (sk.aim==='rear') score=-d-(isBack(e)?((sk.siphon || sk.block) && e.g.kind==='own'?300:150):0);
        if (sk.aim==='heal' && e.healer) score-=(sk.block || sk.siphon) && e.g.kind==='own'?300:150;
        if (sk.aim==='chief' && e.captain) score-=150;
        if (sk.aim==='armor') score-=e.def*150;
        if (sk.aim==='cluster' || sk.aim==='alone') {
          for (const a of live) if (a.side===e.side && !a.g.routed &&
              dist(a,e)<=sk.aoe+sizeOf(a) && !barrier(st,e,a)) score+=sk.aim==='alone'?150:-150;
        }
      } else if (tacticalAim(u) && sk !== u.skills[0]) {
        if (u.pv?.prefer) score += preferBonus(st, u, e, live);
        score -= fieldAim(st,u,e) + aimBonus(st, u, e, live, sk) + (u.alert && e === u.target ? 24 : 0);
      }
      if (u.raidRoles && sk===u.skills[0]) score-=raidPriority(st,e);
      if (score < bd) { bd = score; best = e; }
    }
    return best;
  }

  // 출격 당시의 전술만 사용한다. 구버전 기록은 원래의 행동 주기를 유지한다.
  function actionPace(u, t, live) {
    const c = u.g.captain;
    const led = c?.tactics && c.leader && c.alive && !c.fled && !c.g.routed;
    const plan = acceptedPlan(u) ? orders(u) : led ? c.tactics.style : u.tactics.style;
    let front = 0, rear = 0, support = 0;
    for (const a of live) {
      if (a.g !== u.g || !a.alive || a.fled || a.summon) continue;
      if (isBack(a)) rear++;
      else front++;
      if (a !== u && a.target === t && dist(a,t) <= a.reach + 14) support++;
    }
    // 판단 실패는 다음 행동을 준비하는 데 시간이 든다. 지시를 수용한 단원은 연계가 빠르다.
    // 밀린 후열은 사격·시전 위치를 잡는 시간이 더 필요하다.
    const exposed = isBack(u) && front < rear && front + rear > 1;
    const ready = u.alert ? 0 : 0.05;
    const sync = !led || u === c || (u.accepts && c.alert) ? 1 : 0.45;
    let delay = 0;
    if (plan === 'focus' && support && !u.healer) {
      delay = front < rear ? -0.065 : -0.10;
      if (!u.alert) delay *= 0.8;
    }
    if (plan === 'rush') {
      if (front < rear) delay = 0.075;
      else if (front === rear) delay = u.alert ? -0.03 : -0.01;
      else delay = u.alert ? -0.045 : -0.015;
    }
    if (plan === 'guard') delay = !rear && front > 1 ? 0.11 : t.side !== u.side && isDiver(t, live) ? -0.12 : 0;
    if (plan === 'careful') delay = ratio(u) < 0.5 ? -0.08 : 0.04;
    // 불리한 지시라도 상황을 읽은 단원은 대형을 고쳐 잡는 지연을 절반으로 줄인다.
    const field = u.field;
    if (field) {
      const chief = field.chief;
      const joint = u.alert && chief?.alert && (u === chief || u.accepts || t === field.mark);
      const plan = chief?.tactics.style;
      const multi = field.leaders.length > 1;
      const wave = multi && front >= rear && plan === 'rush';
      const linked = plan === 'focus' && (t === field.mark || support);
      if (joint && (wave || linked)) delay -= !rear && wave ? 0.19 : multi && rear ? 0.05 : 0.12;
      if (!u.alert && multi) delay += rear ? 0.025 : 0.08;
      if (field.boss?.alive && plan === 'rush' && front <= rear) delay += 0.10;
    }
    if (delay > 0 && u.alert) delay *= 0.5;
    return 1 + (exposed ? 0.16 : 0) + ready + delay * sync;
  }
  function useSkill(st, u, sk, t, live) {
    sk.left = sk.cd * (0.9 + st.r() * 0.2);
    if (u.tactics?.drill) sk.left *= actionPace(u, t, live);
    if (st.field?.boss === u && sk === u.skills[1]) u.openUntil = st.t + 2;
    if (sk === u.skills[1]) bossGround(st,u,t);
    u.hold = st.t + HOLD;
    // 선두(captain)는 일반 지원병일 수도 있다. 실제 직책과 발동한 특기만 알린다.
    const announce = sk !== u.skills[0] && sk.cd > 0 && !u.mon && !u.engine && (u.leader || u.aide || u.capKey || u.general);
    if (announce) st.fx.push({ kind: 'label', caster: u, skill: sk, x: u.x, y: u.y - 26, text: sk.name, t: 0, side: u.side });
    if (sk !== u.skills[0]) st.fx.push({ kind: 'cast', x: u.x, y: u.y, t: 0, r: max(12, sk.aoe || 12), color: sk.tgt === 'hurt' ? '#7ed37e' : SHOT_COLOR[sk.shot] || (sk.buff ? '#f2c94c' : '#ffffff') });
    // 아군 고유 간부의 특기는 전투당 첫 사용만 컷인으로 보여 준다.
    if (announce && u.unique && u.side === 0 && !u.cutDone) { u.cutDone = true; st.cutins.push({ t: st.t, name: u.named, skill: sk.name, art: u.art, look: u.look }); }
    if (sk !== u.skills[0]) {
      if (sk === u.skills[1]) u.spHits = 0;
      if (st.mor) u.mcast = (u.mcast || 0) + 1;   // MOR: 특기 번호 — 보스 일격·포효의 사기 충격은 특기 한 번에 한 번 (js/morale.js hits)
      if (st.ultUnits && st.ultUnits.length && isCaster(u)) { u.castT = st.t; st.ultPoke = true; }   // 궁극기 「적 마법사·치유사가 특기를 쓰면」
    }
    // 마력 공명 (afterSpecial): 특기 뒤 기본기 n 번 강화
    let mul = 1;
    if (u.pv && u.pv.afterSpecial) {
      if (sk !== u.skills[0]) u.empower = u.pv.afterSpecial.n;
      else if (u.empower > 0) { u.empower--; mul = u.pv.afterSpecial.dmgMul; }
    }
    if (u.basicMul && sk === u.skills[0] && u.basicMul.until > st.t) mul *= u.basicMul.mul;   // 영원한 밤 (궁극기): 그동안 기본기 ×
    if (sk.tgt === 'self') {
      if (st.mor) Morale.cry(st, u, sk);   // MOR: 사기형 외침
      st.fx.push({ kind: 'skill', type: 'rally', x: u.x, y: u.y, r: sk.aoe, def: !!sk.buff.def, t: 0 });
      st.units.filter((a) => a.alive && !a.fled && a.side === u.side && dist(a, u) <= sk.aoe).forEach((a) => addBuff(st, a, sk.buff));
      st.fx.push({ kind: 'ring', caster:u, skill:sk, x: u.x, y: u.y - 6, r: sk.aoe, t: 0, color: sk.buff.def ? '#7fd6e8' : '#ef6a6a' });
      return;
    }
    if (sk.tgt === 'hurt') {
      const healed = sk.aoe ? live.filter((a) => a.side === u.side && dist(a, t) <= sk.aoe) : [t];
      st.fx.push({ kind: 'skill', type: 'heal', special: sk !== u.skills[0], aoe: sk.aoe || 0, x: t.x, y: t.y,
        targets: healed.slice(0, 8).map((a) => [a.x, a.y]), t: 0 });
      if (sk.shot && !sk.aoe) st.shots.push({ kind: 'holy', from: u, to: t, x: u.x, y: u.y - 9, sk, speed: 170, heal: true });
      else mend(st, u, t, sk);
      return;
    }
    // 공격: 여러 대상이면 가까운 순으로
    let targets = [t];
    if (sk.hits > 1) {
      targets = live.filter((e) => e.side !== u.side && !e.g.routed && !(e.stealthUntil > st.t) && !shotBlock(st,u,e,sk) && dist(e, u) - sizeOf(e) <= max(rangeOf(u,sk), 30) + 20)
        .sort((a, b) => u.alert && (a === t || b === t) ? Number(b === t) - Number(a === t) : dist(a, u) - dist(b, u)).slice(0, sk.hits);
      if (!targets.length) targets = [t];
    }
    const fromX = u.x, fromY = u.y;
    if (sk.dash) {
      // 돌진: 대상 곁으로 뛰어든다
      const d = dist(u, t) || 1;
      const stop = MELEE_SLOTS[0][0] + sizeOf(t); // 정면 자리 거리에서 멈춘다
      if (d > stop) { u.x = t.x - ((t.x - u.x) / d) * stop; u.y = t.y - ((t.y - u.y) / d) * stop; }
      u.dashed = u.x !== fromX || u.y !== fromY;
      st.fx.push({ kind: 'dash', x: u.x, y: u.y - 6, t: 0 });
    }
    u.face = t.x >= u.x ? 1 : -1;
    const special = sk !== u.skills[0];
    st.fx.push({ kind: 'skill', type: 'atk', special, boss: !!u.boss, side: u.side, look: u.look, mon: u.mon, scale: u.scale,
      shot: sk.shot || null, aoe: sk.aoe || 0, hits: sk.hits || 1, stun: !!sk.stun, dash: !!sk.dash, exec: !!sk.exec,
      x: u.x, y: u.y, fx0: fromX, fy0: fromY, face: u.face, targets: targets.slice(0, 6).map((e) => [e.x, e.y]), t: 0 });
    targets.forEach((e) => {
      if (sk.fall) {
        // Lock a ground point. Even if the target moves or dies the spell lands here.
        const point = {x:e.x, y:e.y};
        st.fx.push({kind:'fall', ...point, caster:u, skill:sk, at:st.t, t:0});
        later(st,sk.fall,()=>strike(st,u,e,sk,mul,point));
      } else if (sk.shot) st.shots.push({ over:parapet(st,u), kind: sk.shot, from: u, to: e, x: u.x, y: u.y - 9, sx: u.x, sy: u.y - 9, sk, speed: 170, mul,
        meteor: special && sk.shot === 'fire' && (sk.aoe || 0) >= 20 });
      else { u.lunge = 0.15; strike(st, u, e, sk, mul); }
    });
  }

  const frontNames = ['좌익','중앙','우익'];
  function deployFronts(st) {
    st.fronts = [];
    st.reserves = [];
    st.frontLog = [];
    for (const side of [0,1]) {
      const lines = frontNames.map((name,index)=>({side,index,name,groups:[],size:0}));
      st.fronts.push(lines);
      // 먼저 직속 부대를 놓고, 세력군은 가장 얇은 전선부터 보강한다.
      for (const g of st.groups.filter(g=>g.side===side)) {
        const order = g.deployment;
        if (order==='reserve') {
          const depth=st.reserves.length;
          st.reserves.push(g);
          g.waiting=true;
          g.units.forEach((u,i)=>{ u.x=7+depth*11; u.y=TOP+15+i*15; });
          continue;
        }
        const lane=['left','center','right'].indexOf(order);
        const f=lines[lane] || [lines[1],lines[0],lines[2]].reduce((a,b)=>a.size<=b.size?a:b);
        f.groups.push(g);
        f.size+=g.units.length;
        g.lane=f.index;
      }
      for (const f of lines) {
        const soldiers=f.groups.flatMap(g=>g.units);
        if (!soldiers.length) continue;
        f.chief=f.groups[0].captain;
        f.chief.commander=true;
        const rows=f.size>12?3:2;
        soldiers.sort((a,b)=>Number(isBack(a))-Number(isBack(b)));
        soldiers.forEach((u,i)=>{
          if(u.raidSize){u.x=238;u.y=125;return;}
          const x=113-Math.floor(i/rows)*Math.min(20,80/Math.max(1,Math.ceil(f.size/rows)-1));
          u.x=side?W-x:x;
          u.y=TOP+30*f.index+(i%rows+0.5)*30/rows;
        });
      }
    }
  }
  function frontEvent(st,f,text,success=false) {
    const good=success || text==='지휘 승계'||text.endsWith('예비대 투입');
    const e={t:+st.t.toFixed(2),text:(f.side?'적군 ':'아군 ')+f.name+' · '+text,side:f.side,key:true,good:f.side?!good:good};
    st.events.push(e);
    st.frontLog.push(e);
  }
  // 전차가 있는 새 출격만 적용한다. 기존 지원병의 직업·능력치와 전선 소속은 그대로 둔다.
  function assignEscort(st) {
    const ram=st.units.find(u=>u.engine==='ram' && u.g.kind==='support' && u.side===0);
    if(!ram || !st.ground?.zones.some(z=>z.kind==='gate')) return;
    const pool=st.units.filter(u=>u.side===ram.side && u.g.kind==='support' && !u.engine &&
      !u.captain && !u.named && !u.g.waiting).sort((a,b)=>dist(a,ram)-dist(b,ram));
    const guards=pool.filter(u=>u.cls==='warrior').slice(0,2).sort((a,b)=>a.y-b.y);
    const medic=pool.find(u=>u.healer);
    guards.forEach((u,i)=>{u.escortOffset=i?11:-11;});
    if(medic) medic.escortOffset=0;
    st.escort={ram,guards,medic};
  }
  function warEvent(st,event){
    if(!st.war || st[event])return;
    st[event]=true;
    if(event==='decapitate')st.generalDownAt=+st.t.toFixed(2);
    for(const g of st.planned){
      const action=g.plan[event];
      if(!action || g.routed)continue;
      g.duty=action;
      if(event==='decapitate' && g.audit){
        g.audit.afterGeneral=action;
        if(action==='pursue')g.audit.pursuitStatus=g.captain?.alive && !g.captain.fled?'pending':'noCaptain';
      }
      for(const u of g.units){
        u.retarget=0;
        if(action==='regroup')delete u.entryY;
      }
      g.reform=action==='regroup'?st.t+4:0;
      frontEvent(st,g,(event==='opening'?'성벽 개방':'적 장군 전사')+' · '+
        ({rush:'돌격',archers:'후열 견제',regroup:'재정비',pursue:'추격'})[action],true);
    }
  }
  function warOrders(st){
    const pin=st.planned.some(g=>g.duty==='pin' && g.lane===1 && !g.routed && g.captain.alive && !g.captain.fled);
    for(const g of st.planned){
      if(g.waiting || g.routed)continue;
      if(g.duty==='regroup' && st.t>=g.reform)g.duty=g.plan.duty;
      g.phaseDirective=({pin:'guard',wing:'flank',archers:'flank',escort:'protect',regroup:'guard',rush:'rush',pursue:'rush'})[g.duty];
      g.envelop=pin && g.duty==='wing' && g.lane!==1;
      if(g.plan.duty!=='escort')continue;
      for(const [i,u] of g.units.entries()){
        if(g.duty==='escort' && st.escort && acceptedPlan(u)==='protect'){
          u.escortOffset=u.healer?0:i%2?10:-10;
          if(!u.healer&&!st.escort.guards.includes(u))st.escort.guards.unshift(u);
        }else if(u.escortOffset!=null){
          delete u.escortOffset;
          if(st.escort)st.escort.guards=st.escort.guards.filter(a=>a!==u);
        }
      }
    }
  }
  function escortAction(st,u,live,speed) {
    const {ram}=st.escort, basic=u.skills[0];
    if(basic.left<=0) {
      let t=pickTarget(st,u,basic,live);
      // 위급한 아군을 살리는 것이 전차의 가벼운 손상보다 우선이다.
      if(u.healer && (!t || ram.hp/ram.maxHp<t.hp/t.maxHp+0.12) &&
          ram.hp<ram.maxHp*0.9 && dist(u,ram)<=basic.range && !barrier(st,u,ram)) t=ram;
      if(t) { u.face=t.x>=u.x?1:-1; useSkill(st,u,basic,t,live); return; }
    }
    if(u.hold>st.t || (u.healer && dist(u,ram)<basic.range*0.7 && !barrier(st,u,ram))) return;
    const x=ram.x+(u.healer?-23:10),y=clamp(ram.y+u.escortOffset,TOP+2,BOTTOM-2);
    const dx=x-u.x,dy=y-u.y,d=len2(dx,dy);
    if(d<=2) return;
    const path=routeVector(st,u,{x,y}) || [dx/d,dy/d];
    const v=min(d,speed*DT);
    u.x+=v*path[0]; u.y+=v*path[1]; u.face=dx>=0?1:-1;
    u.moving=true; u.wantStep=v;
  }
  function escortGuard(st,ram) {
    if(st.escort?.ram!==ram || !ram.alive || ram.g.routed) return null;
    return st.escort.guards.find(u=>u.alive && !u.fled && !u.g.routed && u.side===ram.side &&
      !(u.stunUntil>st.t) && dist(u,ram)<=20 && !barrier(st,u,ram));
  }
  // 전차가 열어 둔 성문 안으로 진입한다. 이미 들어간 병력은 안쪽에서 싸운다.
  function breachAdvance(st,gate) {
    const x=gate.x+gate.w/2, y=gate.y+gate.h/2;
    st.advance={x,y,until:st.t+4};
    for(const u of st.units) {
      if(u.side!==0 || u.summon || u.engine || u.healer || !u.alive || u.fled || u.g.routed || u.g.waiting) continue;
      if(u.g.duty==='regroup' || (!u.g.duty && ['protect','delay'].includes(u.g.captain?.tactics?.directive))) continue;
      u.entryY=y+((u.g.lane??1)-1)*gate.h*0.36;
      u.retarget=0;
    }
  }
  function advanceAim(u,e,entry,sk) {
    // 앞줄은 바로 닿는 적부터 정리하고 뒷줄은 같은 통로의 빈틈을 노린다.
    const canHit=sk.shot ? dist(u,e)<=rangeOf(u,sk)+sizeOf(e) :
      meleeDist(u,e)<=sk.range+BODY+sizeOf(e);
    const lane=max(0,35-abs(e.y-u.entryY));
    if(!canHit) return !sk.shot && e.x>=entry.x ? lane : 0;
    return 100+lane+70*(1-ratio(e))+(e.commander?65:e.healer?30:0);
  }
  // 성벽 충돌과 포격은 전투 상태에만 기록한다. 저장한 최초 편성은 건드리지 않는다.
  function siegeAction(st,u,live,speed) {
    const p=st.ground;
    if (!p || u.side===p.defender) return false;
    if (u.engine==='ram') {
      const gate=p.zones.find(z=>z.kind==='gate');
      if (!gate) return false;
      const dx=gate.x+gate.w/2-u.x, dy=gate.y+gate.h/2-u.y, d=len2(dx,dy);
      const screened=st.balance>=2 && st.escort?.ram===u && st.escort.guards.some(a=>
        a.g.kind==='own' && a.alive && !a.fled && !a.g.routed && a.stunUntil<=st.t && dist(u,a)<=24);
      if (d>16) {
        const v=min(d,speed*DT*(screened||u.assaultRam ? 1 : .72));
        u.x+=v*dx/d; u.y+=v*dy/d; u.moving=true; u.wantStep=v;
      } else if (!(u.nextBreach>st.t)) {
        u.nextBreach=st.t+(screened||u.assaultRam ? .95 : 1.6);
        u.lunge=0.2;
        p.hits=(p.hits||0)+1;
        if (p.hits>=2) {
          p.zones=p.zones.filter(z=>!z.fort && z.kind!=='gate');
          p.walls=p.walls.filter(z=>!z.fort);
          for(const unit of st.units) unit.atGate=false;
          st.escort=null;
          warEvent(st,'opening');
          if(st.war){
            st.counterUntil=st.t+5;
            st.gap={x:gate.x+gate.w/2,y:gate.y+gate.h/2};
            frontEvent(st,{side:p.defender,name:'성문 수비대'},'돌파구 역습',true);
          }
          let text='성벽 돌파';
          if(st.mor && p.breachMorale) {
            const gain=Morale.change(st,u.side,p.breachMorale.gain,'breach');
            const loss=Morale.change(st,p.defender,-p.breachMorale.loss,'wallLost');
            text+=` · 사기 공격군 +${gain}, 수비군 ${loss}`;
          }
          if(st.breachAdvance && u.side===0){
            breachAdvance(st,gate);
            text+=' · 돌파구로 진입';
          }
          frontEvent(st,{side:u.side,name:u.named},text,true);
        } else frontEvent(st,{side:u.side,name:u.named},'성문 충돌',true);
      }
      return true;
    }
    if(st.t<1.2 || u.nextCast>st.t) return true;
    const enemies=live.filter(e=>e.side!==u.side && !e.g.routed && e.alive);
    if (!enemies.length) return false;
    let best=-1,target;
    for(const e of enemies) {
      const score=(e.hill?100:0)+enemies.filter(q=>dist(q,e)<=20).length;
      if(score>best){best=score;target=e;}
    }
    u.nextCast=st.t+5;
    st.volley={x:target.x,y:target.y,from:u,t:st.t};
    frontEvent(st,{side:u.side,name:u.named},target.hill?'고지 포격':'밀집 대형 포격',true);
    return true;
  }
  function volleyTick(st) {
    const v=st.volley;
    if(st.t-v.t<0.8) return;
    if(!v.hit) {
      v.hit=true;
      for(const e of st.units) {
        if(!e.alive || e.fled || e.side===v.from.side) continue;
        const d=dist(e,v);
        if(d<=20) damage(st,e,v.from.atk*(0.6-0.024*d),false,v.from);
      }
    }
    if(st.t-v.t>1.3) st.volley=null;
  }

  function advanceFronts(st) {
    for (const f of st.fronts.flat()) {
      if (f.broken || !f.chief) continue;
      const leader=f.chief;
      if (!leader.alive && leader.g.heir?.alive && !leader.g.heir.fled && !leader.g.routed) {
        leader.commander=false;
        f.chief=leader.g.heir;
        f.chief.commander=true;
        frontEvent(st,f,'지휘 승계');
      }
      const lost=!f.chief.alive || f.chief.fled || f.chief.g.routed || f.chief.side!==f.side;
      if (lost && !f.lost) frontEvent(st,f,'지휘 공백');
      f.lost=lost;
      f.active=0;
      for (const g of f.groups) if (!g.routed && g.side===f.side)
        for (const u of g.units) if (u.alive && !u.fled && u.g===g) f.active++;
    }
    // 예비대가 도착할 시간을 주고 전선이 전부 비면 즉시 투입한다.
    for (const g of st.reserves) {
      if (!g.waiting || g.routed) continue;
      const lines=st.fronts[g.side].filter(f=>!f.broken);
      if (!lines.length) continue;
      const pressure=f=>1-f.active/f.size+(f.lost?0.5:0);
      const mode=g.plan?.relief;
      const f=(mode==='center' && lines.find(x=>x.index===1)) || lines.reduce((a,b)=>pressure(a)>=pressure(b)?a:b);
      const [timeout,loss]=mode==='early'?[4,.15]:mode==='late'?[9,.5]:[6,.3];
      const signal=mode==='gate'?'opening':mode==='general'?'decapitate':null;
      const deadline=st.balance>=2 ? (signal==='opening'?10:12) : 18;
      const signaled=signal && st[signal];
      const hit=g.units.some(u=>u.hp<u.maxHp);
      const safe=pressure(f)<(signal?(st.balance>=2 ? .30 : .60):loss);
      if(!signaled && !hit && safe && (signal?st.t<deadline:st.tick*DT<timeout))continue;
      g.waiting=false;
      // Record why the reserve moved before it replaces a fallen commander.
      if(g.audit?.relief){
        const reason=signaled ? mode : hit ? 'hit' : safe ? 'timeout' : f.lost ? 'command' : 'loss';
        Object.assign(g.audit.relief,{reason,at:+st.t.toFixed(2),front:f.name});
      }
      if(signal&&st.balance>=2)g.reliefUntil=st.t+5;
      g.lane=f.index;
      f.groups.push(g);
      f.size+=g.units.length;
      f.active+=g.units.filter(u=>u.alive&&!u.fled).length;
      if (f.lost && g.captain.alive && !g.captain.fled) {
        f.chief.commander=false;
        f.chief=g.captain;
        f.chief.commander=true;
        f.lost=false;
      }
      frontEvent(st,f,g.name+' 예비대 투입');
    }
    for (const f of st.fronts.flat()) {
      if (f.broken || !f.lost || f.active>f.size*0.6) continue;
      f.broken=true;
      for (const g of f.groups) if (g.side===f.side && !g.routed) g.routed=true;
      frontEvent(st,f,'전선 붕괴');
    }
  }

  // Only intervene when neither army has lost ground for 90 consecutive seconds.
  // Count reserves but not summons. Absolute battle duration never decides a field battle.
  function checkStalemate(st) {
    if (!st.exhaustion) {
      const hp = [0, 0];
      for (const u of st.units) {
        if (u.alive && !u.fled && !u.g.routed && !u.summon) hp[u.side] += u.hp;
      }
      if (!st.lowHp) st.lowHp = hp.slice();
      for (const side of [0, 1]) {
        if (hp[side] < st.lowHp[side] * 0.99) {
          st.lowHp[side] = hp[side];
          st.lastProgress = st.tick;
        }
      }
      if ((st.tick - (st.lastProgress || 0)) * DT < 90) return;
      st.events.push({ t: st.t, text: '교착 장기화 · 양측 전투원 탈진', side: 0 });
    }
    st.exhaustion = (st.exhaustion || 0) + 1;
    const active = st.units.filter(u => u.alive && !u.fled && !u.g.routed && !u.g.waiting);
    // Resolve the most wounded first, breaking exact ties without favoring either side.
    const first = st.r() < 0.5 ? 0 : 1;
    active.sort((a,b) => a.hp/a.maxHp - b.hp/b.maxHp || (a.side === first) - (b.side === first));
    for (const u of active) {
      damage(st, u, u.maxHp * 0.01 * st.exhaustion, false, null, DOT_GUARD);
      if (!u.alive && !sideActive(st, u.side)) break;
    }
  }

  function step(st) {
    const { r, units } = st;
    st.t += DT; st.tick++;
    if(st.advance && st.t>=st.advance.until) st.advance=null;
    // 능력치 전투는 결판이 난 뒤로 아무것도 더 정하지 않는다 (배신·패주 판정도 멈춘다): 결판 순간의 기록이 화면 유지 시간 동안 바뀌지 않게
    const done = st.real && st.over;
    if (!st.over && st.limit === Infinity && st.tick % 20 === 0) checkStalemate(st);
    if (st.ground && !st.over) groundTick(st);
    if (st.volley && !st.over) volleyTick(st);
    // 궁극기 (P3, §4.2): 펄스·지연 효과를 먼저, 그다음 조건 평가 — 후퇴·패주 검사보다 앞 (「아군이 쓰러지면」이 후퇴와 같은 틱에 지지 않게).
    // 결판 뒤에는 둘 다 하지 않는다
    if (st.ultUnits && !st.over) {
      if (st.pending.length) runPending(st);
      if (st.ultUnits.length && (st.tick % PT === 0 || st.ultPoke)) ultCheck(st);
    }
    // 배신: 충성도가 바닥난 외부 용병단이 전투 도중 적으로 돌아선다
    st.groups.forEach((g) => {
      if (g.betray && !g.flipped && st.t > 7 && !done) {
        g.flipped = true; g.side = 1;
        g.units.forEach((u) => { u.side = 1; u.target = null; });
        st.events.push({ t: st.t, text: `「${g.name}」${josa(g.name, '이', '가')} 적에게 돌아섰다!`, side: 1, gid: g.id });
        if (st.mor) Morale.betray(st, g);   // MOR: 우리 −, 적 +
      }
    });
    // MOR: 사기 규칙 전투(spec.mr)는 아래 옛 후퇴·무리 패주 대신 사기 게이지로 물러난다 (js/morale.js tick — 외톨이·신병·겁 없는 무리·겁쟁이·바닥 버티기)
    if (st.mor) { if (!done && !st.over) Morale.tick(st); }
    // 후퇴 (능력치 전투, 우리 쪽만): 우리 단원의 절반이 쓰러지고 남은 체력이 적의 절반에 못 미치면, 서 있는 아군이 모두 물러난다.
    // 진 싸움에서 끝까지 버티다 다 쓰러지지 않게 하는 최소한의 규칙 — 패배로 끝난다 (end: 'retreat').
    else if (st.real && !st.over && !st.end && Stats.KN.RETREAT) {
      let n = 0, dn = 0, hpA = 0, hpB = 0;
      for (const u of units) {
        if ((u.g.kind === 'own' || u.g.kind === 'ext') && !u.g.betray && !u.recruit && !u.summon) { n++; if (!u.alive) dn++; }
        if (u.alive && !u.fled && !u.g.routed) { if (u.side === 0) hpA += u.hp; else hpB += u.hp; }
      }
      if (n && dn / n >= Stats.KN.RETREAT_DOWN && hpA < Stats.KN.RETREAT_RATIO * hpB) {
        st.end = 'retreat';
        st.groups.forEach((g) => { if (g.side === 0) g.routed = true; });
      }
    }
    // 사기: 병력 대부분을 잃거나 대장을 잃고 크게 꺾이면 패주 (MOR: 옛 편성만)
    if (!st.mor) st.groups.forEach((g) => {
      if (g.routed || done) return;
      const alive = groupAlive(g).length, n = g.units.length;
      if (!alive) { g.routed = true; return; }
      // 패주 기준 × routMul (노병·음유 검객), 대장을 잃은 55% 규칙은 지휘를 이은 단원(오스윈)이 서 있으면 쓰지 않는다.
      // 대장이 쓰러진 그 틱에 바로 잇는다 (passiveTick 은 5틱마다·패주 판정 뒤라 기다리면 승계 전에 패주한다)
      if (st.pp && !g.captain.alive && !(g.heir && g.heir.alive && !g.heir.fled)) {
        g.heir = st.provMisc.find((q) => q.pv.succeed && q.g === g && q.alive && !q.fled) || null;
      }
      // 궁극기: 영웅의 발라드 — 그동안 패주 안 함 (다 쓰러지면 끝), 정복자의 함성 — 적 패주 기준 × (그동안)
      if (g.noRoutUntil > st.t) return;
      const rm = g.routMul * (g.routBoost && g.routBoost.until > st.t ? g.routBoost.mul : 1);
      if (alive / n < 0.3 * rm || (!g.captain.alive && !(g.heir && g.heir.alive) && alive / n < 0.55 * rm)) {
        g.routed = true;
        st.events.push({ t: st.t, text: `${g.name} 패주!`, side: g.side, gid: g.id });
      }
    });
    if(st.raidBoss && !st.over && st.raidBoss.alive) {
      const b=st.raidBoss;
      const phase=b.raidSize===50 && b.hp<=b.maxHp*0.25?2:b.hp<=b.maxHp*0.6?1:0;
      if(phase>(b.raidPhase||0)){
        const next=b.raidPhases?.[phase-1], current=b.skills[1];
        const label=phase===2?'폭주':'격노';
        if(next){
          // 이미 날아간 투사체는 이전 기술을 유지한다. 회복해도 이전 단계로 돌아가지 않는다.
          b.skills[1]=passiveSkill({...next,left:min(current.left,0.7)},1,b.pv);
        }else{
          // 기존 토벌과 단계별 기술 도입 전 기록의 재생 규칙.
          current.cd*=0.75;
          current.left=min(current.left,0.7);
        }
        if(st.sectors)st.sectors.push({at:st.t,phase,downs:0});
        b.raidPhase=phase;
        frontEvent(st,{name:b.mon,side:1},next?label+' · '+next.name:label,true);
      }
    }
    if (st.fronts && !st.over) advanceFronts(st);
    if(st.escort) {
      const {ram}=st.escort;
      if(!ram.alive || ram.fled || ram.g.routed || ram.side!==0) st.escort=null;
    }
    const live = units.filter((u) => u.alive && !u.fled);
    if (st.pp && !st.over && st.tick % PT === 0) passiveTick(st, live);
    for (const u of live) {
      u.ox = u.x; u.oy = u.y; u.dashed = false;
      if (u.strain && (u.strainEnd<=st.t || dist(u,st.raidBoss)>36)) u.strain=0;
      if (u.tactics) assess(st, u);
    }
    for(const g of st.planned){
      if(g.routed || g.waiting)continue;
      const p=g.plan,b=st.raidBoss?.raidPhase;
      g.phaseDirective=b===2?p.frenzy:b===1?p.rage:null;
      if(!g.engaged && p.engage){
        g.engaged=st.t>=(p.engage==='wait'?3:12) || g.units.some(u=>u.hp<u.maxHp ||
          live.some(e=>e.side!==u.side && (e.x-u.x)**2+(e.y-u.y)**2<3025));
      }
      if(p.withdraw && g.captain?.alive && g.captain.alert){
        let total=0,left=0;
        for(const u of g.units){
          total+=u.maxHp;
          if(u.alive && !u.fled)left+=u.hp;
        }
        if(left<=total*(p.withdraw==='early'?.35:.2)){
          g.routed=g.morder=true;
          st.events.push({t:st.t,text:g.name+' 체력 기준 도달 · 철수',side:g.side,gid:g.id});
        }
      }
    }
    if(st.war)warOrders(st);
    if(st.raidBoss?.raidRoles) st.raidAnchor=live.find(u=>holdingCenter(st,u) &&
      dist(u,st.raidBoss)<=36 && !barrier(st,u,st.raidBoss));
    if(!st.over && st.real && (st.tick===1 || st.tick%40===0)){
      for(const g of st.groups){
        if(!g.audit || g.kind!=='own' || g.waiting || g.routed)continue;
        const c=g.captain;
        if(!c?.tactics)continue;
        markOrder(g,'windows');
        if(!c.alive || c.fled || c.stunUntil>st.t)markOrder(g,'absent');
        else if(!c.alert)markOrder(g,'missed');
        else for(const u of g.units)if(u!==c && u.alive && !u.fled && u.tactics?.accept!=null){
          markOrder(g,'orders');
          if(!u.accepts)markOrder(g,'refused');
        }
      }
    }
    if(st.raidBoss?.raidRoles===2) raidCoordination(st,live);
    if (st.field) directField(st, live);
    for (const u of live) {
      u.flash = max(0, u.flash - DT); u.lunge = max(0, u.lunge - DT);
      // 대기 감소(cdr, 40% 상한)는 시계를 빨리 돌린다. 침묵이면 특기 시계가 멈추고 특기도 쓰지 못한다
      const bcdr = u.buffs.length ? buffSum(u, 'cdr', st.t) : 0;   // 궁극기 필승의 포진 (버프)
      const cdk = u.pa.cdr || bcdr ? 1 / (1 - min(0.4, u.pa.cdr + bcdr)) : 1, silent = u.silenceUntil > st.t;
      u.skills.forEach((sk, i) => { if (!(i && silent)) sk.left -= DT * cdk; });
      u.moving = false; u.wantStep = 0; u.far = false; u.short = false; u.sq = false;
      if (u.g.waiting && !u.g.routed) continue;
      const spdK = u.pa.spd || u.buffs.length ? max(0.3, 1 + u.pa.spd + buffSum(u, 'spd', st.t)) : 1;
      const SPD = u.speed * (u.g.reliefUntil>st.t?1.45:1) * (u.slowUntil > st.t ? SLOW_MUL : 1) * spdK * (u.groundSpeed || 1);   // 거미줄에 걸리면 느리게
      if (u.g.routed) {
        // 자기 진영 쪽 가장자리로 도주
        const dir = u.g.side === 0 && !u.g.flipped ? -1 : 1;
        const sv = routeVector(st,u,{x:dir*1000,y:u.y}) || steer(u, live, dir, 0, dir * 1000, u.y, null);
        // MOR: 질서 있는 후퇴(g.morder)는 ×1.0 으로 걷는다 (옛 편성은 늘 ×1.25)
        u.x += (sv ? sv[0] : dir) * SPD * (u.g.morder ? 1 : 1.25) * DT; u.y += (sv ? sv[1] : 0) * SPD * (u.g.morder ? 1 : 1.25) * DT; u.face = dir; u.moving = true;
        if (u.x < -12 || u.x > W + 12) u.fled = true;
        u.run = null;
        continue;
      }
      if (st.over || u.stunUntil > st.t || (u.g.plan?.engage && !u.g.engaged)) { endRun(st, u); continue; }
      if (st.raidBoss && u.side===0 && (u.g.phaseDirective || u.tactics?.directive) && raidManeuver(st,u,live,SPD)) continue;
      if (u.engine && siegeAction(st,u,live,SPD)) continue;
      if(st.escort && u.escortOffset!=null && u.side===st.escort.ram.side && !(u.tauntUntil>st.t)) {
        if(st.balance<2 || u.g.kind!=='own' || dist(u,st.escort.ram)>24 || u.healer){
          escortAction(st,u,live,SPD); continue;
        }
        // In formation the escort may use officer skills and ultimate attacks.
      }
      // 특기: 준비되면 먼저 쓴다. 궁극기 조건은 특기를 쓰기 직전에도 본다 (§4.2 — 맞으면 궁극기가 먼저)
      const special = u.skills[1];
      const ready = special && special.left <= 0 || u.skills[2]?.left <= 0;
      if (ready && u.ultD && !u.ultUsed && tryUlt(st, u, live)) { endRun(st, u); continue; }
      if (ready && !silent) {
        // 기존 특기를 먼저 검사한다. 사거리 밖이거나 치유 대상이 없으면 다음 특기도 시도한다.
        let cast = false;
        for (let i=1; i<u.skills.length; i++) {
          const sk=u.skills[i];
          if (sk.left>0) continue;
          const t=pickTarget(st,u,sk,live);
          if (!t) continue;
          endRun(st,u);
          useSkill(st,u,sk,t,live);
          cast=true;
          break;
        }
        if (cast) continue;
      }
      const basic = u.skills[0];
      // 치유형: 다친 아군이 있으면 치유, 없으면 전열 뒤를 따라간다
      if (u.healer) {
        const t = pickTarget(st, u, basic, live);
        if (t && basic.left <= 0) { useSkill(st, u, basic, t, live); continue; }
        if (!t) {
          let foe = null, fd = Infinity;
          for (const e of live) { if (e.side !== u.side && !e.g.routed) { const d = dist(e, u); if (d < fd) { fd = d; foe = e; } } }
          if (foe && (fd > basic.range * 0.9 || barrier(st,u,foe)) && !(u.hold > st.t)) {
            const dx = foe.x - u.x, dy = foe.y - u.y, d = len2(dx, dy) || 1;
            const sv = routeVector(st,u,foe) || steer(u, live, dx / d, dy / d, foe.x, foe.y, foe);
            const hx = sv ? sv[0] : dx / d, hy = sv ? sv[1] : dy / d;
            u.x += hx * SPD * DT; u.y += hy * SPD * DT; u.moving = true; u.face = dx >= 0 ? 1 : -1; u.wantStep = SPD * DT; u.far = true;
          }
        }
        continue;
      }
      // 목표 재선정: 가까운 적, 같은 높이(전열)를 조금 더 선호. 근접은 자리가 다 찬 적을 피한다 (한 명에게 우르르 몰리지 않게)
      u.retarget -= DT;
      const crowd = isMelee(u);
      const entry=st.advance && u.entryY!=null && u.side===0 && !(u.tauntUntil>st.t) ? st.advance : null;
      if (!u.target || !u.target.alive || u.target.fled || u.target.side === u.side || u.target.g.routed || u.retarget <= 0 || u.target.stealthUntil > st.t ||
          (u.tactics?.accept != null && basic.shot && !(u.tauntUntil > st.t) && dist(u,u.target) > basic.range + sizeOf(u.target) && hasShot(st,u,basic,live))) {
        u.retarget = 0.4 + r() * 0.3;
        const tb = u.tauntBy;
        if (tb && u.tauntUntil > st.t && tb.alive && !tb.fled && tb.side !== u.side && !(tb.stealthUntil > st.t)) u.target = tb;   // 도발: 그 적만 노린다
        else {
          let best = null, bd = Infinity, cd = Infinity;
          const cur = u.target && u.target.alive && !u.target.fled && u.target.side !== u.side && !u.target.g.routed && !(u.target.stealthUntil > st.t) ? u.target : null;
          const pref = u.pv && u.pv.prefer;
          const firing = hasShot(st, u, basic, live);
          const cover=u.g.kind==='support' && basic.shot && st.escort?.ram;
          for (const e of live) {
            if (e.side === u.side || e.g.routed || e.stealthUntil > st.t) continue;
            if (firing && (dist(e,u) > rangeOf(u,basic) + sizeOf(e) || shotBlock(st,u,e,basic))) continue;
            const d = (u.alert && shotBlock(st,u,e,basic) ? 55 : 0) + abs(e.x - u.x) + abs(e.y - u.y) * 1.4 + (e.captain ? -6 : 0) + (crowd ? min(48, crowdOf(e, u) * 16) : 0) + (pref ? preferBonus(st, u, e, live) : 0)
              - (st.fronts && e.g.lane===u.g.lane ? 32 : 0)
              - (st.counterUntil>st.t && u.side===st.ground.defender && dist(e,st.gap)<35?65:0)
              - (u.raidRoles ? raidPriority(st,e) : 0)
              - (entry ? advanceAim(u,e,entry,basic) : 0)
              - (cover && dist(e,cover)<=24 && dist(e,u)<=rangeOf(u,basic)+sizeOf(e) &&
                 !shotBlock(st,u,e,basic) ? (e.target===cover?80:45) : 0)
              - (tacticalAim(u) ? aimBonus(st, u, e, live, basic) + fieldAim(st,u,e) : 0);
            if (e === cur) cd = d;
            if (d < bd) { bd = d; best = e; }
          }
          // 원거리는 지금 표적이 RETARGET_KEEP 보다 더 멀어지지 않았으면 그대로 쏜다 — 양쪽의 적 사이에서 0.5초마다 표적을 바꿔 좌우로 돌아서지 않게 (2판)
          u.target = cur && !crowd && u.skills[0].shot && cd < bd + RETARGET_KEEP ? cur : best;
        }
      }
      const tg = u.target;
      if (!tg) continue;
      const dx = tg.x - u.x, dy = tg.y - u.y, d = len2(dx, dy) || 1;
      u.face = dx >= 0 ? 1 : -1;
      const reach = rangeOf(u,basic) + sizeOf(tg) + (basic.shot ? 0 : BODY);
      // 근접: 목표 곁의 자기 자리로 간다 (정면·비스듬히 위아래). 자리가 다 찼으면 한 걸음 물러서 기다린다.
      const melee = !basic.shot;
      const blocked = shotBlock(st,u,tg,basic);
      const md = blocked ? max(reach+1,d) : melee ? meleeDist(u, tg) : d;
      let gx = tg.x, gy = tg.y;
      if (melee) {
        const p = slotPos(tg, u, live);
        if (p) { gx = p.x; gy = p.y; } else { gx = tg.x + u.slotSide * (reach + 14); gy = u.y; }
      }
      const post = firingPost(st,u,tg,reach);
      const entering=entry && melee && u.x<entry.x+8 && tg.x>=entry.x-16 && !blocked && (md>reach || basic.left>0);
      if(entering) {
        gx=entry.x+16;
        gy=(u.entryY+tg.y)/2;
      } else if (post) { gx = post.x; gy = post.y; }
      else if (melee && !blocked && Math.abs(dx)>44 && acceptedPlan(u)==='flank') {
        const y = clamp(tg.y + (u.id%2 ? 26 : -26), TOP+3, BOTTOM-3);
        if (!barrier(st,u,{x:gx,y})) gy = y;
      }
      const ex = gx - u.x, ey = gy - u.y, ed = len2(ex, ey);
      u.sq = u.squeeze > st.t; u.short = md > reach; u.md = md;
      u.far = md > reach + GHOST_FAR || u.sq;   // 거듭 막혔던 걸음은 잠깐 서 있는 아군 사이를 비집고 지나간다 (아래 stuckN)
      const hold = u.hold > st.t;   // 방금 쓴 공격 동작이 끝날 때까지 제자리 (HOLD)
      // 달아나는 표적(원거리의 달리기) 곁의 근접은 그 달리기가 끝날 때까지 제자리에서 기다린다 (RUN_NEAR; 닿는 동안 공격 준비가 되면 그대로 휘두른다)
      const waitRun = melee && tg.run != null && md <= reach + RUN_NEAR;
      let bk = null, running = false, first = null;
      if (u.run != null) {
        // 달리는 중: 끝날 때까지 같은 쪽으로 (가장자리 BACK_ROOM 앞이면 멈춘다)
        if (keepRunning(st, u, live, basic) && (bk = backOff(st, u, live, dx, dy, d, u.runDir))) running = true;
        else endRun(st, u);
      } else if (!blocked && !hold && basic.shot && d < reach * (u.alert ? (acceptedPlan(u) === 'delay' ? 0.74 : orders(u) === 'careful' ? 0.58 : u.cls === 'archer' ? 0.54 : 0.45) : 0.45) && basic.left > 0 && !(u.runNext > st.t) && !(special && special.left > 0 && special.left < RUN_MIN) && (bk = backOff(st, u, live, dx, dy, d, null)) && clearAhead(u, live, bk[0], bk[1]) && (first = runStep(u, live, bk, tg, SPD))) {
        u.run = st.t; u.runDir = bk; running = true; u.runFace = u.face;
      }
      if (running) {
        // 원거리 유닛은 너무 붙으면 물러난다 — 적이 휘두르고 난 틈에, 돌아서서 제 빠르기로 뛰어 (backOff). 서 있는 몸은 돌아간다 (steer)
        let mx = bk[0], my = bk[1];
        const sv = first || steer(u, live, mx, my, u.x + mx * 40, u.y + my * 40, tg);
        if (sv) { mx = sv[0]; my = sv[1]; }
        u.x += mx * SPD * DT; u.y += my * SPD * DT;
        if (abs(mx) > 0.05) u.face = mx > 0 ? 1 : -1;
        u.moving = true; u.wantStep = SPD * DT;
      } else if (hold || waitRun) { /* 선 채로 */ }
      else if (st.ground?.castle && st.ground.walls.length && st.ground.defender===u.side &&
          st.t<(st.war?12:6) && melee && md>reach && (u.side?u.x<191:u.x>129) && (u.side?tg.x<176:tg.x>144)) {
        // 성문 밖까지 먼저 추격하지 않는다.
      }
      else if(!entering && md>reach && acceptedPlan(u)==='guard' &&
          (u.g.duty==='regroup'||(u.g.duty==='pin'&&u.x>=W/2&&dx>0))){
        endRun(st,u);
      }
      else if(u.g.plan?.line && !['rush','pursue'].includes(u.g.duty) && !entering && (u.g.flipped?W-u.x:u.x)>=(u.g.plan.line==='home'?108:W/2)
        && (u.g.flipped?dx<0:dx>0) && md>reach){
        endRun(st,u);
      }
      else if (post || md > reach || (melee && ed > 3) || (!melee && crowdedAt(u, live))) {
        // 대장 근처로 모이려는 힘을 약간 섞는다 (부대 대형 유지) — 목표에 닿기 전까지만
        let mx = ex / (ed || 1), my = ey / (ed || 1);
        const cap = u.g.captain;
        if (!entering && md > reach && !u.captain && cap.alive) {
          const cx = cap.x - u.x, cy = cap.y - u.y, cd = len2(cx, cy);
          if (cd > 32) { mx += (cx / cd) * 0.45; my += (cy / cd) * 0.45; }
        }
        const sv = routeVector(st,u,entering?{x:gx,y:gy}:post || tg) || steer(u, live, mx, my, gx, gy, tg);
        if (sv) { mx = sv[0]; my = sv[1]; }
        const ml = len2(mx, my) || 1;
        // 이미 닿은 채 자리를 고쳐 서는 중이면 천천히
        const v = SPD * DT * (md > reach ? 1 : 0.5);
        const stepLen = blocked ? v : min(v, ed || v);
        u.x += (mx / ml) * stepLen; u.y += (my / ml) * stepLen;
        u.moving = stepLen > 0.2; u.wantStep = stepLen;
      }
      if (!running && md <= reach && basic.left <= 0 && !shotBlock(st,u,tg,basic)) useSkill(st, u, basic, tg, live);
    }
    // 겹침 방지: 가로로 넓고 깊이(세로)로 얕은 타원 간격. 큰 도트가 한 덩어리로 뭉개지지 않게 한다.
    // 이번 틱에 제 발로 움직인 쪽(걷기·물러서기·도주·돌진)이 비켜 선다: 서 있는 유닛은 지나가는 유닛에게 밀리지 않는다.
    // 둘 다 움직였으면 반씩, 둘 다 서 있으면 깊이 겹친 만큼만 천천히 벌린다 (서서 싸우는 유닛이 질질 밀리지 않게).
    for (const u of live) u.own = u.x !== u.ox || u.y !== u.oy;
    for (let i = 0; i < live.length; i++) {
      const a = live[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < live.length; j++) {
        const b = live[j];
        if (b.x <= a.x - 36 || b.x >= a.x + 36 || b.y <= a.y - 30 || b.y >= a.y + 30) continue;
        const same = a.side === b.side;
        if (!b.alive || a.fled || b.fled || (same && (a.g.routed || b.g.routed))) continue;
        const big = sizeOf(a) + sizeOf(b);
        const mx = spacingX(a.g,same) + big * 0.75, my = spacingY(a.g,same) + big * 0.5;
        const ddx = (b.x - a.x) || (j % 2 ? 0.01 : -0.01), ddy = b.y - a.y;
        if (abs(ddx) >= mx || abs(ddy) >= my) continue;
        const nx = ddx / mx, ny = ddy / my;
        const nd2 = nx * nx + ny * ny;
        if (nd2 >= 1) continue;
        const nd = sqrt(nd2);
        const ux = nx / nd, uy = ny / nd;
        let pa, pb;
        // 지원병만 전차 진로를 양보한다. 직속·외부 부대와 적은 기존 충돌 규칙을 쓴다.
        if (same && st.escort && (a===st.escort.ram || b===st.escort.ram) &&
            a.g.kind==='support' && b.g.kind==='support' && !a.dashed && !b.dashed &&
            !((a===st.escort.ram?b:a).stunUntil>st.t)) {
          pa=a===st.escort.ram?0:1-nd;
          pb=b===st.escort.ram?0:1-nd;
        } else if (a.dashed !== b.dashed) {
          pa = a.dashed ? 1 - nd : 0; pb = b.dashed ? 1 - nd : 0;
        } else if (a.own !== b.own) {
          // 서 있는 아군 곁은 걷는 쪽이 조금 겹쳐 지나가도 된다 (몸 사이를 빠져나가는 정도): 그보다 깊을 때만 걷는 쪽을 물린다
          const lim = same ? ((a.own ? a : b).far || (a.own ? a : b).g.routed ? 0 : 0.85) : 1;
          if (nd >= lim) continue;
          const p = lim - nd; pa = a.own ? p : 0; pb = a.own ? 0 : p;
        }
        else if (a.own) pa = pb = (1 - nd) * 0.5;
        else { if (nd >= 0.6) continue; pa = pb = min(0.6 - nd, DT * 0.9) * 0.5; }
        a.x -= ux * pa * mx; a.y -= uy * pa * my * 0.8;
        b.x += ux * pb * mx; b.y += uy * pb * my * 0.8;
      }
    }
    if (st.ground && !done) for (const u of live) terrainMove(st,u);
    live.forEach((u) => { u.y = clamp(u.y, TOP, BOTTOM); if (!u.g.routed) { const e = EDGE + sizeOf(u) * EDGE_BIG; u.x = clamp(u.x, e, W - e); } });
    // 앞이 막혀 한 걸음의 3할도 못 나아갔으면 그 자리에 선다 (서 있는 몸에 대고 제자리 달리기하지 않게: 비킬 때까지 기다린다)
    for (const u of live) {
      if (!u.moving || u.g.routed || !u.wantStep || u.dashed) { if (!u.blocked) { u.stuckN = 0; u.jit = 0; u.gt = null; } continue; }
      const frozen = len2(u.x - u.ox, u.y - u.oy) < u.wantStep * 0.3;
      // 첫 걸음부터 막힌 (달릴 쪽으로 한 걸음의 3할도 못 간) 달리기는 없던 일로 한다: 돌아섰던 몸을 되돌린다 (제자리에서 한 틱 돌아섰다 돌아오지 않게)
      if (u.run === st.t && (frozen || (u.x - u.ox) * u.runDir[0] + (u.y - u.oy) * u.runDir[1] < u.wantStep * 0.3)) { u.face = u.runFace; endRun(st, u); }
      if (frozen) { u.x = u.ox; u.y = u.oy; u.moving = false; u.blocked = (u.blocked || 0) + DT; }
      else {
        u.blocked = 0;
        // 걸음마다 3할은 나아가도 두 아군 사이를 피할 쪽만 번갈아 바꾸며 제자리에서 떨 수 있다 (대치의 다른 꼴: 1~5px 왕복).
        // 목표에 닿지 못한 채 같은 목표와의 거리를 GAIN 만큼도 줄이지 못하면 그 시간도 막힌 시간으로 센다. 줄여야 '걸었다'로 친다
        if (u.short && u.gt === u.target && u.md > u.gd - GAIN) u.jit += DT;
        else { u.gt = u.target; u.gd = u.md; u.jit = 0; u.stuckN = 0; }
      }
      // 1초 넘게 막혀 있거나 STALL 초 동안 목표에 다가가지 못했으면 자리를 내놓고 다시 고른다 (줄이 얼어붙지 않게).
      // 다시 골라도 같은 자리·같은 길이라 한 걸음도 못 떼고 또 막히면 (stuckN ≥ 2): 서 있는 아군(치유사·수습)이 목표와의 사이를
      // 벽처럼 막은 것이다 — 양쪽이 30px 거리에서 90초까지 멈춰 섰다 (4단계 미해결 '대치'). 그때는 SQUEEZE 초 동안 멀리서 걸어올 때처럼
      // 서 있는 아군을 지나가게 하고 (u.far), 막은 것이 적이면 (적은 지나갈 수 없다) 지금 닿는 적을 목표로 삼는다
      if (u.blocked > 1 || u.jit > STALL) {
        u.blocked = 0; u.jit = 0;
        if (u.slotOf && u.slotOf.slots && u.slotOf.slots[u.slot] === u) u.slotOf.slots[u.slot] = null; u.slotOf = null; u.slot = -1;
        if ((u.stuckN = (u.stuckN || 0) + 1) >= 2) {
          u.squeeze = st.t + SQUEEZE;
          const near = u.healer ? null : pickTarget(st, u, u.skills[0], live);
          if (near && near !== u.target) { u.target = near; u.retarget = SQUEEZE; }
        }
      }
    }
    for (const u of live) { u.vx = u.x - u.ox; u.vy = u.y - u.oy; }
    // 투사체
    for (let i = st.shots.length - 1; i >= 0; i--) {
      const s = st.shots[i];
      const tx = s.to.x, ty = s.to.y - 9;
      const dd = len2(tx - s.x, ty - s.y);
      const stepLen = s.speed * DT;
      if (st.ground?.walls.length) {
        const k = min(1,stepLen/(dd || 1));
        if (barrier(st,{x:s.x,y:s.y+9},{x:s.x+(tx-s.x)*k,y:s.y+9+(ty-s.y)*k},s.over)) {
          st.shots.splice(i,1);
          continue;
        }
      }
      if (dd <= stepLen) {
        if (st.real && st.over) { /* 능력치 전투: 결판이 난 뒤에 닿는 투사체는 아무 일도 하지 않는다 (기록이 바뀌지 않게) */ }
        else if (s.heal) mend(st, s.from, s.to, s.sk);
        else strike(st, s.from, s.to, s.sk, s.mul || 1);
        st.shots.splice(i, 1);
      } else {
        s.x += ((tx - s.x) / dd) * stepLen; s.y += ((ty - s.y) / dd) * stepLen;
      }
    }
    // 결판
    if (!st.over) {
      const a = sideActive(st, 0), b = sideActive(st, 1);
      if (!a || !b || st.t >= st.limit) {
        st.over = true; st.endT = st.t;
        if (a && b && st.real) {
          // 거점 방어와 구버전 저장 전투의 시간 제한: 버티는 의뢰(hold)는 끝까지 서 있으면 승리, 그 밖(field)은 적을 못 무너뜨렸으면 패배
          st.winner = st.rule === 'hold' ? 0 : 1; st.end = 'time';
        } else if (a && b) {
          const hpOf = (side) => units.filter((u) => u.side === side && u.alive && !u.fled && !u.summon).reduce((sum, u) => sum + u.hp, 0);
          st.winner = hpOf(0) >= hpOf(1) ? 0 : 1;
        } else st.winner = a ? 0 : 1;
        // MOR: 마지막으로 싸우던 아군이 행동 중에 쓰러져 끝났는데, 먼저 떠난 아군(신병·외톨이·겁쟁이)이 살아 있으면 끝 코드는 사기 틱(js/morale.js tick)의
        // 떠남 규칙과 같게 — 질서 있게 물러난 무리가 있으면 후퇴, 없으면 패주 (9단계: 편 표시·끝 띠·보고서가 같은 끝을 읽게. 옛 편성은 st.mor 이 없어 그대로)
        if (st.mor && st.winner === 1 && !st.end) {
          const left = units.filter((u) => u.side === 0 && u.alive && !u.summon);
          if (left.length) st.end = left.some((u) => u.g.routed && u.g.morder) ? 'retreat' : 'rout';
        }
        // MOR: 시간 끝(90초)에 물러나는 편은 질서 있는 후퇴다 (주인 결정 2 — 의욕 −3·기본 몫 10%·띠 「시간 끝…」과 같게).
        //  단원 끝 표시(rec.wd 'o')·무리 이름표·현황판 「후퇴」·물러나는 걸음(×1.0)이 같은 끝을 읽게 g.morder 를 세운다. 보이기·기록 덧붙임만 (해시 밖), 옛 편성은 st.mor 이 없어 그대로
        const timeOut = !!st.mor && st.end === 'time';
        st.groups.forEach((g) => {
          if (g.side === st.winner) return;
          if (timeOut && !g.routed) { g.morder = true; g.mtime = true; }
          g.routed = true;
        });
      }
    }
  }

  // 플레이어 용병단의 손실 비율
  function playerLoss(st) {
    const us = st.units.filter((u) => u.g.player && !u.g.betray && !u.summon);
    if (!us.length) return 0;
    return us.filter((u) => !u.alive).length / us.length;
  }

  function simulate(groups, bias, seed, mr) {
    const st = setup(groups, bias, seed, null, mr);
    while (!st.over) step(st);
    // ults: 이 판에서 터진 궁극기 (굴림 모드 재생의 보고서 줄 — js/ui.js missionReport)
    const res = { won: st.winner === 0, loss: playerLoss(st), t: st.t, ults: (st.ultLog || []).map((x) => ({ k: x.key, t: +x.t.toFixed(2), s: x.u.side, n: x.u.named || '' })) };
    // MOR: 사기 규칙 재생 — 끝 코드와 서 있는 우리 단원 수 (수습·지원 부대·배신한 용병단 빼고, 물러난 단원도 서 있는 것으로 — Stats.judge 와 같게)
    if (st.mor) {
      res.end = st.end || (st.units.some((u) => u.side !== st.winner && u.alive && !u.summon) ? 'rout' : 'wipe');
      res.stand = st.units.filter((u) => u.g.player && !u.g.betray && !u.recruit && !u.summon && u.alive).length;
      // 보고서의 까닭 줄·사기 전환점 (굴림 판은 재생이 정한다 — report.replayMor). 보이기만
      const R = Morale.recordOf(st);
      res.mor = { end: res.end, how: R.how, mlog: R.mlog, mor: R.mor, m0: R.m0, mkey: R.mkey, pool: R.pool, t: +st.endT.toFixed(2), winner: st.winner };
    }
    return res;
  }

  // 판정 결과와 맞는 전투를 찾는다: 적의 강도를 조정하며 시뮬레이션
  // 시간 제한까지 버틴 전투(전멸·궤주 없이 남은 체력으로 승패가 갈림)는 화면에서 줄이 멈춘 채 오래 끌다 갑자기 끝나므로 받지 않는다
  const SLOW_T = 60;                 // 이보다 오래 걸린 전투는 '늘어진' 것으로 보고 다른 시드·강도를 찾는다
  // MOR: mr — 사기 규칙 재생 (보고서의 report.mr). 실패는 우리 후퇴·패주로 끝나고 누군가 서 있는 판, 대참패는 아무도 안 서 있는 판을 찾는다
  function findBattle(groups, outcome, seed, mr) {
    const want = outcome === 'great' || outcome === 'success';
    let bias = want ? (outcome === 'great' ? 0.7 : 0.95) : outcome === 'fail' ? 1.15 : 1.35;
    let lo = 0.1, hi = 6;
    let best = null;
    // 대안 순위: 승패가 맞는 것 > 늘어지지 않은 것 (같으면 나중 것)
    const rank = (res) => (res.won === want ? 2 : 0) + (res.t < SLOW_T ? 1 : 0);
    for (let i = 0; i < 16; i++) {
      const s = seed + i * 101;
      const res = simulate(groups, bias, s, mr);
      const slow = res.t >= SLOW_T;
      const ok = res.won === want && !slow
        && (outcome !== 'great' || res.loss <= 0.25)
        && (outcome !== 'success' || res.loss > 0.05 || i > 4)
        && (outcome !== 'disaster' || res.loss >= 0.5)
        && (!mr || outcome !== 'fail' || (res.stand > 0 && (res.end === 'retreat' || res.end === 'rout')))
        && (!mr || outcome !== 'disaster' || res.stand === 0);
      if (ok) return { bias, seed: s, res, ok: true };   // MOR: ok — 판정 결과와 맞는 판을 찾았다 (아니면 아래 best: 가장 가까운 대안)
      if (!best || rank(res) >= rank(best.res)) best = { bias, seed: s, res };
      // 아군이 이겨야 하는데 졌거나, 대성공인데 피해가 크거나, 늘어졌으면 적을 약하게 (져야 하면 반대로)
      const weaker = want ? (!res.won || (outcome === 'great' && res.loss > 0.25) || slow) : false;
      const stronger = !want ? (res.won || (outcome === 'disaster' && res.loss < 0.5) || slow) : (outcome === 'success' && res.loss <= 0.05);
      if (weaker) hi = bias; else if (stronger) lo = bias;
      bias = sqrt(lo * hi);
    }
    return best;
  }

  // ───────── 능력치 전투 (그림자) ─────────
  // spec(js/muster.js 가 출격 때 굳힌 편성) 하나로 한 판을 끝까지 돌린다. 같은 spec 이면 언제나 같은 기록이 나온다.
  // 전투 계산을 바꾸면 VER 을 올린다. 편성 밖에서 읽는 표(스킬·속도·조정값)는 tab 요약값으로 따로 지킨다.
  const VER = 7;   // 2: 공격 뒤 제자리(HOLD)·원거리 물러서기(backOff) (2026-11-28). 3: 5인 용병대 — 5칸 진형(formation)·부대 4~5명 (2026-12-02).
                   // 4: 5인 용병대 P2 — 전투 패시브(대원·부관·대장·외부 용병단), 특기의 독·이동·기절 저항 버프 (2026-12-02)
                   // 5: 5인 용병대 P3 — 대장 궁극기(조건 평가·펄스 st.pending·부활·불사·변신·소환), 이름 있는 적 대장(부장)의 궁극기, 기절 면역·대기 감소 버프 (2026-12-02)
                   // 6: 침묵 중 특기 사용 금지 (주인 12-03, GPT D3) (2026-12-03)
                   // 7: 지점 지정 낙하 마법 (sk.fall)
  const fnv = (h, v) => { for (let i = 0; i < 4; i++) { h ^= (v >>> (i * 8)) & 0xff; h = Math.imul(h, 0x01000193) >>> 0; } return h; };
  let fixedTables = null;
  let tabSource = null, tabCache = null;
  function tablesDigest() {
    if (fixedTables === null) {
      // 공격대 전용 종은 sk를 저장하므로 구 전투용 기술표 해시에서 제외한다.
      const monsterTable = Object.keys(ENEMIES).filter(mon=>!ENEMIES[mon].raidEmblem).map((mon) => [mon, ENEMIES[mon].tpl,
        monsterSkills({ mon }), monsterSkills({ mon, bigMon: true }), monsterSkills({ mon, boss: true, bigMon: true })]);
      // 5인 용병대 P1: 진형 칸과 부관 키트 표도 (부관 키트는 편성(spec)의 sk 로 굳혀 들어가지만, 표가 바뀌었는지 tab 으로도 보이게 — 설계안 §4.2)
      fixedTables = JSON.stringify([VER, DT, CLASS_STATS, MONSTER_STATS.speed, GENERIC_SPECIAL, SLOW_MUL,
        Object.keys(CLASS_SKILLS).map((k) => CLASS_SKILLS[k].b), monsterTable, FORM_CAP, FORM_FRONT, FORM_BACK,
        typeof ELITE_AIDE !== 'undefined' ? ELITE_AIDE : null, typeof HERO_CLASSES !== 'undefined' ? Object.keys(HERO_CLASSES).map((k) => HERO_CLASSES[k].aideActs) : null,
        // P2: 전투 패시브 표 (편성의 p 로 굳혀 들어가지만 표가 바뀌었는지 tab 으로도 보이게) — 대원·특별 용병·대장 (정예는 위 ELITE_AIDE 의 p)
        typeof MEMBER_P !== 'undefined' ? MEMBER_P : null, typeof HERO_P !== 'undefined' ? HERO_P : null, typeof CAPTAIN_P !== 'undefined' ? CAPTAIN_P : null, PT, PREF,
        // P3: 궁극기 표 (편성에는 { key, pow } 만 굳혀 들어가므로 수가 바뀌면 tab 이 바뀐다)
        typeof CAPTAIN_ULT !== 'undefined' ? CAPTAIN_ULT : null, typeof ULT_TUNE !== 'undefined' ? ULT_TUNE : null]);
    }
    const src = JSON.stringify([Stats.KN, Stats.ARCH, Stats.REF, Stats.RANK]);
    if (src === tabSource) return tabCache;
    tabSource = src;
    let h = 0x811c9dc5;
    for (const table of [fixedTables, src]) {
      for (let i = 0; i < table.length; i++) { h ^= table.charCodeAt(i) & 0xff; h = Math.imul(h, 0x01000193) >>> 0; h ^= table.charCodeAt(i) >>> 8; h = Math.imul(h, 0x01000193) >>> 0; }
    }
    return (tabCache = h);
  }
  const begin = (spec) => setup(spec.groups, 1, spec.seed, spec);
  const END_CODE = { wipe: 1, rout: 2, retreat: 3, time: 4 };
  // 결판이 난 상태 → 기록. units 는 편성 순서대로 한 줄씩 [결말, 체력%, 쓰러진 틱, 준 피해, 받은 피해, 처치, 치유] (모두 정수)
  // 결말: 0 무사, 1 쓰러짐, 2 물러남(도주했거나 부대가 패주). hash 는 판정이 읽는 값을 모두 덮는다 (승패·끝난 틱·끝난 까닭·줄 전부).
  // Diagnostic counters never consume combat RNG or enter the replay hash.
  function markOrder(g,key,n=1){
    if(g?.audit)g.audit[key]=(g.audit[key]||0)+n;
  }
  function debrief(st){
    const teams=st.groups.filter(g=>g.audit).map(g=>{
      const sum=k=>showNum(g.units.reduce((s,u)=>s+(u[k]||0),0));
      return {...g.audit,name:g.name,kind:g.kind,lane:g.deployment,
        total:g.units.length,alive:g.units.filter(u=>u.alive).length,
        dealt:sum('dealt'),taken:sum('taken'),healed:sum('healed'),
        shield:showNum(g.audit.shield||0),shared:showNum(g.audit.shared||0)};
    });
    const phases=(st.sectors||[]).map((p,i,a)=>({...p,
      seconds:+((a[i+1]?.at??st.endT)-p.at).toFixed(2),at:+p.at.toFixed(2)}));
    return {teams,phases,...(st.fractureGoal?{partPct:min(100,Math.floor(100*st.fracture/st.fractureGoal))}:{}),...(st.war?{generalDownAt:st.generalDownAt??null}:{}),broken:!!st.broken,links:st.links||0,counters:st.counters||0,
      returned:showNum(st.returned||0),firstLink:st.firstLink};
  }
  function record(st) {
    const rows = [];
    st.groups.forEach((g) => g.units.forEach((u) => rows.push([
      !u.alive ? 1 : (u.fled || g.routed || u.g !== g) ? 2 : 0, Math.round(100 * max(0, u.hp) / u.maxHp), u.alive ? 0 : Math.round(u.downAt / DT),
      Math.round(u.dealt), Math.round(u.taken), u.kills, Math.round(u.healed)])));
    const ticks = Math.round(st.endT / DT);
    const end = st.end || (st.units.some((u) => u.side !== st.winner && u.alive && !u.summon) ? 'rout' : 'wipe');   // 소환 늑대는 결판에서 빠진다
    let h = fnv(fnv(fnv(0x811c9dc5, st.winner), ticks), END_CODE[end]);
    rows.forEach((row) => row.forEach((v) => { h = fnv(h, v); }));
    // 궁극기 발동 (해시 밖 — 보고서·측정용): [{ i: 기록 줄 번호, k: 대장 키, t: 초, s: 편 }]
    const idx = new Map();
    st.groups.forEach((g) => g.units.forEach((u) => idx.set(u, idx.size)));
    const ults = (st.ultLog || []).map((x) => ({ i: idx.has(x.u) ? idx.get(x.u) : -1, k: x.key, t: +x.t.toFixed(2), s: x.u.side }));
    const rec = { ver: VER, tab: tablesDigest(), winner: st.winner, t: +st.endT.toFixed(2), ticks, end, units: rows, hash: h, ults };
    // MOR: 사기 규칙 전투 — tab 에 사기 손잡이(Stats.MOR)를 섞고, 해시 밖에 mr·mor(끝 사기)·mlog(큰 변화)·how·wd(줄마다 후퇴 o/패주 r/겁쟁이 c)를 붙인다
    if(st.real)rec.debrief=debrief(st);
    if (st.frontLog) rec.frontLog=st.frontLog;
    if (st.mor) { rec.tab = morDigest(rec.tab); Object.assign(rec, Morale.recordOf(st)); }
    return rec;
  }
  function morDigest(h) {
    const src = JSON.stringify(Stats.MOR, (k, v) => (k === 'ON' ? undefined : v));   // 켬/끔은 빼고 (사기 규칙 기록은 손잡이를 꺼도 같은 규칙으로 재생한다)
    for (let i = 0; i < src.length; i++) { h ^= src.charCodeAt(i) & 0xff; h = Math.imul(h, 0x01000193) >>> 0; h ^= src.charCodeAt(i) >>> 8; h = Math.imul(h, 0x01000193) >>> 0; }
    return h;
  }
  function run(spec) {
    const st = begin(spec);
    while (!st.over) step(st);
    return record(st);
  }

  // ───────── 그리기 ─────────
  // 인물은 두 가지로 그린다.
  //  1) 스프라이트 시트(assets/art/manifest.json 의 sheet/...): 640x360 캔버스에 1:1, 발(anchor)을 유닛 위치에 맞춘다.
  //  2) 시트가 없으면 코드 생성 도트(Sprites.*)를 SPR 배율로 키워서 그린다 (시트 캐릭터 ~64px 와 크기를 맞춘다).
  // 한 칸(frame)은 { img, sx, sy, sw, sh, ax, ay, face, key } 로 다룬다. face: 그림이 바라보는 방향.
  const SPR = 3;                     // 코드 생성 도트 배율 (예전 Z=2 의 1.5배)
  const LIFT = 10;                   // 투사체·타격 효과를 몸통 높이로 올리는 양(px)
  // 괴물 도트 배율: 보통 3, 대형 5, 우두머리 7 (예전 Z×scale 을 그대로 키우면 우두머리가 화면을 덮는다)
  const monScale = (u) => [SPR, SPR, 5, 7][Math.max(1, Math.min(3, u.scale || 1))];
  const useArt = () => typeof Art !== 'undefined' && !!Art.sheetFor;

  // 생성된 캔버스마다 고유 번호 (색 입힌 사본·외곽 계산 캐시의 열쇠)
  const canvasIds = new WeakMap();
  let canvasSeq = 0;
  const keyOfCanvas = (c) => { let k = canvasIds.get(c); if (!k) { k = `c${++canvasSeq}`; canvasIds.set(c, k); } return k; };

  // 유닛별 연출 상태 (시뮬레이션과 분리: view 에만 둔다)
  function rsOf(view, u) {
    let r = view.rs.get(u);
    if (!r) {
      r = { atkAt: -99, atkDur: 0.4, atkAnim: 'attack', hitAt: -99, prevFlash: 0, prevLunge: 0, phase: ((u.walk || 0) * 0.731) % 10, statKey: null, stat: null };
      view.rs.set(u, r);
    }
    return r;
  }

  // 공격 동작 시작 (같은 순간 여러 번 불려도 한 번만)
  function triggerAttack(view, u, kind, onImpact) {
    const r = rsOf(view, u), c = view.clock;
    if (c - (r.trigAt == null ? -9 : r.trigAt) < 0.12) return;
    r.trigAt = c;
    r.atkAnim = kind || 'attack';
    r.atkMelee = false;
    const sh = useArt() && Art.sheetFor(u);
    // 시트의 동작 길이를 휘두르는 시간(0.28~0.5초)에 맞춰 늘이거나 줄인다
    const a = sh && Art.anim(sh.meta, r.atkAnim);
    r.atkDur = a ? Math.max(0.28, Math.min(0.5, a.total / 1000)) : 0.3;
    // 준비 자세를 이미 보여 줬으면(windAt) 타격 칸부터 시작한다 → 맞는 순간(피해·불꽃·멈춤)과 휘두르는 그림이 겹친다.
    // 미리 보여 주지 못한 원거리 공격·시전은 전처럼 준비 칸부터 (쏘는 순간이 타격 칸).
    const wShare = a && a.ms && a.ms.length > 1 ? a.ms[0] / a.total : 0.35;
    // onImpact: 근접 공격(기본·특기)이 맞는 틱에 불린 것 — 준비를 미리 못 보여 줬어도 타격 칸부터 (맞은 뒤에 준비 자세가 나오지 않게)
    const pre = !!onImpact || c - (r.windAt == null ? -9 : r.windAt) < 0.3;
    // 2ms 더 당긴다: 딱 경계에 놓으면 소수 오차로 절반쯤은 준비 칸(149.99ms)이 한 프레임 더 보였고, 타격 멈춤이 그 칸에서 얼었다
    r.atkAt = pre ? c - wShare * r.atkDur - 0.002 : c;
    r.strikeAt = pre ? c : c + wShare * r.atkDur;
    r.windAt = -9;
  }

  // ── 걸음 (연출 전용: 전투 계산과 무관) ──
  // 주인 결정(2026-11-26): 전투에서는 걷지 않고 뛴다. 나아갈 때 = run, 적에게 달려들 때 = charge, 패주 = flee.
  // 걷는 것은 거미줄에 걸렸을 때(trudge)·뒷걸음(back)·맞붙은 채 자리 고치기(reseat)와, 제 발로 가지 않는데 밀리거나 아주 느리게 옮겨질 때(step)뿐이다.
  // 전투 계산이 유닛을 몰고 가는 동안(u.moving)은 느려도 달린다 — 보폭이 빠르기만큼 줄어든다(strideOf).
  // 값은 키(S.h)에 대한 비율:
  //   sl 한 걸음 거리 · wbob 걷기의 몸 오르내림(그려진 칸이 없는 시트 — glideBob, 2% 가 한계) · air 시트 없는 코드 도트가 두 발이 다 뜬 동안 솟는 높이
  //   duty 한 발이 땅에 붙어 있는 길이(걸음 단위): 1 = 걷기(늘 한 발은 땅), 1 미만 = 걸음마다 (1 - duty) 만큼 두 발이 다 뜬다(달리기)
  // 주인 결정(2026-11-26): 서 있는 그림을 잘라·기울여·꺾는 걸음(다리 가르기·무릎·윗몸 숙이기·온몸 기울기)은 없앴다 — 실제 캐릭터가 찌그러져 보였다.
  // 달리기·걷기 동작은 뼈대·마네킹 위에 덧그린 시트 칸(run·walk)이 맡는다 (tools/art/add_gait.py).
  const GAITS = {
    run:    { sl: 0.31, wbob: 0, air: 0.01, duty: 0.62 },        // 달리기 (기본 이동)
    charge: { sl: 0.30, wbob: 0, air: 0.012, duty: 0.56 },       // 적이 가까울 때 달려들기 (근접)
    flee:   { sl: 0.36, wbob: 0, air: 0.014, duty: 0.54 },       // 도주
    trudge: { sl: 0.27, wbob: 0.035, air: 0, duty: 1 },          // 거미줄에 걸려 무겁게 걷기
    back:   { sl: 0.25, wbob: 0.015, air: 0, duty: 1 },          // 적을 보며 뒷걸음
    step:   { sl: 0.25, wbob: 0.02, air: 0, duty: 1 },           // 천천히 자리 옮기기 (달릴 빠르기가 안 될 때)
    reseat: { sl: 0.22, wbob: 0.012, air: 0, duty: 1 },          // 맞붙은 채 자리 고치기
  };
  const RUN_KIND = { run: 1, charge: 1, flee: 1 };                      // 달리는 걸음 (시트의 달리기 칸을 쓰는 걸음)
  const HOVER_MON = { '망령': 1, '하피': 1, '리치의 망령': 1 };          // 떠 있는 몸: 발을 디디지 않는다
  const QUAD_TPL = { beast: 1, bug: 1 };                                // 네발·다족: 앞뒤 반으로 (네발 짐승은 달릴 때 뛰어오른다)
  function gaitType(u, fr) {
    const w = fr.sheet && fr.sheet.meta.walk;
    if (w && w.gait) return w.gait;
    if (!u.mon) return 'biped';
    const e = ENEMIES[u.mon];
    if (HOVER_MON[u.mon] || (e && e.tpl === 'serpent')) return 'hover';   // 바다뱀(serpent): 다리가 없어 발을 디디지도 뛰어오르지도 않는다
    return e && QUAD_TPL[e.tpl] ? 'quad' : 'biped';
  }
  const RESEAT_NEAR = 1.5;                                        // 느리게 몰리는 근접 유닛을 reseat 로 치는 거리 (사거리 배수, + BODY)
  function gaitKind(st, u, r) {
    const slow = u.slowUntil > st.t;                           // 거미줄: 뛰지 못한다
    if (u.g.routed) return slow ? 'trudge' : 'flee';
    let k = 'run', fd = Infinity;
    if (u.skills && isMelee(u)) {
      for (const e of st.units) if (e.alive && !e.fled && e.side !== u.side) { const d = meleeDist(e, u) - sizeOf(e); if (d < fd) fd = d; }
      // 맞붙은 채 밀려나는 것은 뒷걸음이 아니라 자리 고치기다 (뒷걸음으로 치면 걸음이 거꾸로 돌고 준비 자세도 빠졌다)
      if (fd <= (u.reach || 11) * 1.3 + BODY) return 'reseat';
      if (fd < 70) k = 'charge';
    }
    if (r.fwd < 0) return 'back';
    if (slow) return 'trudge';
    // 전투 계산이 몰고 가는 중(u.moving)이면 제 빠르기보다 느려도(대장 곁으로 모이기·겹침에 밀리며 다가가기) 달린다: 보폭을 빠르기 비율만큼 줄여
    // (strideOf) 초당 걸음 수를 지킨다. 걷는 step 은 제 발로 가지 않는데 밀려 움직일 때(!u.moving)와 제 빠르기의 4할도 안 되는 아주 느린 움직임뿐
    // (달리기 → 걷기는 0.4 아래, 걷기 → 달리기는 0.5 위: 경계에서 오락가락하지 않게)
    const vr = r.vr == null ? 1 : r.vr;
    r.slowMove = !u.moving || vr < (r.slowMove ? 0.5 : 0.4);
    // 적 가까이(사거리 RESEAT_NEAR 배 안)에서 전투 계산이 아주 느리게 모는 근접 유닛은 막혀서 자리를 찾는 중이다: 걷지 않고 자리 고치기(reseat) 잔걸음
    if (r.slowMove && u.moving && fd <= (u.reach || 11) * RESEAT_NEAR + BODY) return 'reseat';
    return r.slowMove ? 'step' : k;
  }
  // 한 걸음 거리(px): 걸음 종류의 값 × 키. 빠른 유닛은 걸음 수보다 보폭이 먼저 늘어난다 (도적이 종종걸음 치지 않게).
  // 달리는 걸음(run·charge·flee)은 실제 빠르기 ÷ 제 빠르기(r.vr, 0.55..1)만큼 보폭을 줄인다: 느리게 다가가도 초당 걸음 수가 그대로다
  // (vr 0.55 이상이면 그대로, 0.4..0.55 에서는 조금 느려진다).
  // 측정(1배속 화면): 전사 62px/초·키 66px → 달리기 초당 약 3걸음.
  const runSf = (r) => RUN_KIND[r.kind] ? Math.max(0.55, Math.min(1, r.vr == null ? 1 : r.vr)) : 1;
  const strideOf = (u, r, H) => Math.max(5, r.gp.sl * H * Math.max(0.85, Math.min(1.4, Math.pow((u.speed || 25) / 25, 0.75))) * runSf(r));
  // 시트에 그려진 걸음 칸의 한 걸음 거리(화면 px): 시트의 runStride / walkStride(시트 px) × 그리는 배율(sheetK — 우두머리 1.5배, 보스 1.5~2배). 없으면 0.
  function drawnStrideOf(u, name) {
    const sh = useArt() && Art.sheetFor(u);
    if (!sh || !sh.meta.anims[name]) return 0;
    return (sh.meta[name + 'Stride'] || 0) * sheetK(u, sh);
  }
  // 그려진 달리기 칸(8칸 = 두 걸음: R1 닿음 · R2 디딤 · R3 밀기 · R4 뜸, R5..R8 반대 발)을 간 거리로 넘긴다 (r.rq = 지금 칸 위치 0..8, 소수).
  // 주인 결정(2026-11-26, 그려진 달리기의 발 미끄러짐 — "그대로 둠 (B만)"): 유닛의 빠르기는 그대로 두고 칸의 박자만 고친다.
  //   경량(뜨는 때가 있다, GAIT_CLASS.hop): 디딘 칸 R1·R2(R5·R6)는 칸마다 그려진 보폭의 1/4(ds/4) — 그림 속 디딘 발이 뒤로 가는 만큼이라 발이 땅에 붙는다.
  //     밀기·뜸 R3·R4(R7·R8)가 한 걸음의 나머지를 나눠 맡는다: 칸마다 f = (S − ds/2)/2, 한 걸음 S = max(코드 보폭 × 배속 규칙, ds/2 + 2 × ds/8)
  //     (뜨는 칸도 적어도 ds/8 거리를 맡아 2배속에서도 보인다). 걸음 수 = 빠르기 ÷ S — 그려진 보폭이 코드 보폭보다 길면 그만큼 적게 디딘다.
  //   중량·로브(뜨는 때가 없다 — 늘 한 발이 땅에): 모든 칸이 ds/4 (발이 붙는다; 그 부류의 runStride 는 약 22~24px).
  //   뒤로 가면(r.fwd < 0) 칸 너비를 고르게 (한 걸음 거리 ÷ 4).
  // ds = drawnStrideOf(u, 'run') (화면 px, 배율 포함), slf = 코드 달리기 보폭 strideOf × 배속 규칙(4배속 2).
  // 측정(전사·니클라, ds 45.5px; 디딘 칸이 처음 보일 때의 발바닥 중심, 화면 px): 칸마다 미끄러짐 1배속 0.0/0.0, 2배속 0.0/−0.6, 4배속 −1.8/+0.5
  // (예전 약 −7/−6, −7/−7, −2.8/−2.0). 초당 걸음 1배속 약 1.7(예전 2.9), 2배속 3.1(5.4), 4배속 4.4(그대로). 뜨는 칸은 1배속 60ms 이상, 2배속 대개 40~60ms.
  const RUN_FLY_MIN = 1 / 8;
  function runCells(u, r, dd, ds, slf) {
    if (r.rq == null) r.rq = (r.rp == null ? r.phase : r.rp) * 4;
    const q0 = r.rq;
    // 뜸이 없는 부류(중량·로브): 모든 칸이 ds/4 — 다만 4배속은 걸음 수를 2배속 수준까지만(slf = 보폭×fast 가 더 크면 그만큼 칸을 넓힌다, 그때만 약간 미끄러짐).
    const C = gaitClassFor(u, r, useArt() && Art.sheetFor(u)), c = C.hop ? ds / 4 : Math.max(ds, slf) / 4;
    const f = C.hop ? (Math.max(slf, ds / 2 + 2 * ds * RUN_FLY_MIN) - ds / 2) / 2 : c;
    if (dd < 0) r.rq += dd / (2 * c + 2 * f) * 4;
    else {
      let left = dd;
      for (let g = 0; left > 1e-9 && g < 64; g++) {
        const fl = Math.floor(r.rq), wj = (((fl % 4) + 4) % 4) < 2 ? c : f;
        const room = (fl + 1 - r.rq) * wj;
        if (left < room) { r.rq += left / wj; left = 0; } else { r.rq = fl + 1; left -= room; }
      }
    }
    // rqAdv: 이 움직임 한 번에 넘어간 칸 (pose 가 달리기 칸을 처음 보일 때 칸 안 위치를 이것의 절반에 둔다)
    if (dd > 0) r.rqAdv = r.rq - q0;
    r.rq = ((r.rq % 8) + 8) % 8;
  }
  // 유닛이 화면에서 실제로 움직인 만큼 걸음을 나아가게 하고(시계가 아니라 거리), 걷는 정도(gait 0..1)를 부드럽게 올리고 내린다.
  // 한두 틱짜리 자리 밀림은 걸음으로 치지 않는다(세 틱 이상 이어져야 걷기 시작) — 난전에서 걸음이 깜빡이지 않게.
  function gaitUpdate(view, st, u, r, H, face) {
    const c = view.clock, bx = u.x * Z, by = u.y * Z;
    const dtc = r.gC == null ? 0 : Math.max(0, Math.min(0.1, c - r.gC));
    r.gC = c; r.sh = H;
    if (r.gx == null) { r.gx = bx; r.gy = by; r.gait = 0; r.wp = r.phase; r.rp = r.phase; r.run = 0; r.moveC = -9; r.dirX = face; r.fwd = 1; r.kind = 'run'; r.gp = { ...GAITS.run }; }
    const dx = bx - r.gx, dy = by - r.gy, d = Math.hypot(dx, dy);
    if (d > 0.05) {
      // 문턱은 연출 시계 기준이라 화면이 느리면(프레임 하나가 길면) 같이 늘린다 — 고정 0.09초면 30fps 아래의 2·4배속에서 걷기가 시작되지 않았다
      r.run = c - r.moveC < Math.max(0.09, dtc * 2.2) ? r.run + 1 : 1;
      if (r.run === 1) r.vr = null;                            // 새로 움직이기 시작: 빠르기 어림을 처음부터
      r.moveC = c; r.gx = bx; r.gy = by;
      if (Math.abs(dx) > 0.3) r.dirX = dx > 0 ? 1 : -1;
      r.fwd = (Math.abs(dx) > Math.abs(dy) * 0.5 && dx * face < 0) ? -1 : 1;   // 보는 쪽과 반대로 가면 뒷걸음 (걸음이 거꾸로 돈다)
      // 실제 빠르기 ÷ 제 빠르기 (전투 시간 기준, 0.15초에 걸쳐 고르게): 달릴 만한 빠르기인지 gaitKind 가 본다
      const dts = st.t - (r.gT == null ? st.t : r.gT);
      if (dts > 0) { const v = d / Z / dts / Math.max(1, u.speed || 25); r.vr = r.vr == null ? v : r.vr + (v - r.vr) * Math.min(1, dts / 0.15); }
      r.kind = gaitKind(st, u, r);
      const fast = view.speedK > 2 ? view.speedK / 2 : 1;      // 4배속: 걸음 수는 2배속 수준까지만
      const dd = Math.min(d, 14) * r.fwd;                      // 돌진처럼 한 틱에 멀리 간 것은 한 걸음 남짓까지만
      const sl = strideOf(u, r, H);
      r.wp += dd / (sl * fast);
      r.walkDist = (r.walkDist || 0) + dd / fast;              // 그려진 걷기 칸이 쓰는 거리 (같은 배속 규칙)
      // 그려진 달리기 칸의 걸음(pose): 시트 보폭(runStride × 배율)이 있으면 칸마다 간 거리로 넘긴다(runCells, r.rq). 없으면 위의 보폭(r.rp).
      const ds = drawnStrideOf(u, 'run');
      if (ds > 0) runCells(u, r, dd, ds, sl * fast);
      else r.rp = (r.rp == null ? r.phase : r.rp) + dd / (sl * fast);
    }
    r.gT = st.t;
    const want = u.alive && r.run >= 3 && c - r.moveC < Math.max(0.11, dtc * 1.5);
    r.gait = want ? Math.min(1, r.gait + dtc / 0.10) : Math.max(0, r.gait - dtc / 0.16);
    const T = GAITS[r.kind] || GAITS.run, a = Math.min(1, dtc / 0.15);
    for (const k in T) r.gp[k] += (T[k] - r.gp[k]) * a;
  }
  // 시트 칸에 얹는 몸 오르내림의 무게(0..1): 공격·피격·준비 칸(fr.act)이 뜨면 BODY_FADE 초에 걸쳐 0으로, 대기 칸으로 돌아오면 같은 시간에 1로. 연출 시계 기준.
  const BODY_FADE = 0.08;
  function bodyW(view, r, act) {
    const c = view.clock, dt = r.bwC == null ? 0 : Math.max(0, Math.min(0.1, c - r.bwC)), want = act ? 0 : 1;
    r.bwC = c;
    r.bw = r.bw == null ? want : want > r.bw ? Math.min(want, r.bw + dt / BODY_FADE) : Math.max(want, r.bw - dt / BODY_FADE);
    return r.bw;
  }
  const isBug = (u) => !!(u.mon && typeof ENEMIES !== 'undefined' && ENEMIES[u.mon] && ENEMIES[u.mon].tpl === 'bug');   // 다족(거미·전갈): 뛰어오르지 않는다
  // ── 이동 부류 (주인 2026-11-26: "달리기(이동)에 대해 3가지 부류를 정하고 싶어. 경량, 중량, 로브") ──
  //   light 경량: 확정 달리기(run_base/v2 — 앞으로 기울고, 뜬 동안 누르고, 받아낸 뒤 조금 오른다)
  //   heavy 중량: 판금·큰 방패·아주 큰 무기 — 뜨는 칸 없이(한 발은 늘 땅) 거의 선 몸으로 무겁게 디디는 달음박질(heavy_base)
  //   robe  로브: 발목까지 오는 긴 옷 — 뜨지 않고 무릎을 크게 들지 않는 종종걸음·미끄러짐, 옷자락이 다리를 가린다(robe_base)
  // 그려진 이동 칸은 부류와 상관없이 시트의 anims.run 하나다 (add_gait --gait run; 덧그리는 마네킹만 부류별) — 엔진의 박자 코드는 그대로 쓴다.
  // 시트의 부류: 시트 meta.gait (add_gait 가 등록할 때 적는다 — 앞으로) → js/gait_classes.js (tools/art/specs/gait_classes.json 에서
  // `python3 tools/art/gait_requests.py --js` 로 만든 표: 시트별, 시트 없는 유닛은 직업·대장 방식·괴물 틀별) → 경량.
  // 그려진 칸이 없는 시트는 그림을 바꾸지 않고 몸 전체 높이만 부류대로 오르내린다(glideBob). 값:
  //   k·min·max 높이(키 비율, px 한계) · lo 가장 낮은 때 · hi 가장 높은 때(걸음 단위, 0 = 앞발이 닿는 순간) · drop 1 = 높은 데서 가속해 떨어지다 툭 멈춘다(무게가 실림)
  //   sl 몸 높이의 한 걸음 거리(키 비율, 0 = 코드 걸음 r.wp 그대로; 달리는 걸음은 코드 걸음처럼 runSf 만큼 줄인다)
  //   hop 뜨는 때가 있는가 (시트 없는 코드 도트가 뜨는 칸에 솟는다 · 그려진 달리기 칸의 뜸 칸이 거리를 맡는다 — runCells) · dust 디딜 때 먼지 톨
  // heavy: 마네킹(heavy_base 초안 v2) 엉덩이 180/173/178/179.5(닿음·내려앉음·지남·밀기) → 디딜 때마다 내려앉는다. 경량 달리기의 느낌을 넘지 않게(검증 지적): 닿는 순간의 높이가 가장 높고
  //        (그 위로 솟지 않는다) 디딘 뒤 1px 만 툭 내려앉았다(0.22, 가속해 떨어지다 멈춤) 천천히 닿는 높이로 돌아온다 — 키와 상관없이 0..1px.
  //        보폭 23.5 게임px(키 66 의 0.356), 칸 101ms.
  // robe:  마네킹(robe_base 초안 v2) 엉덩이 182/180.5/185/185.5, 출렁임 작다 → 0..1px 부드럽게. 보폭 22.2 게임px(0.34), 칸 96ms.
  const GAIT_CLASS = {
    light: { k: 0.02, min: 1, max: 2, lo: 0.12, hi: 0.55, drop: 0, sl: 0, hop: 1, dust: 1 },
    heavy: { k: 0.02, min: 1, max: 1, lo: 0.22, hi: 1, drop: 1, sl: 0.356, hop: 0, dust: 2 },
    robe:  { k: 0.015, min: 0, max: 1, lo: 0.25, hi: 0.7, drop: 0, sl: 0.34, hop: 0, dust: 1 },
  };
  // 유닛의 이동 부류 (시트가 있으면 그 시트의 것 — 상위 직업이 기본 직업 시트를 빌려 쓰면 그 시트의 부류). 표에 없으면 경량.
  function gaitClassOf(u, sh) {
    if (sh && GAIT_CLASS[sh.meta.gait]) return sh.meta.gait;
    const T = typeof GAIT_CLASSES !== 'undefined' ? GAIT_CLASSES : null;
    if (!T) return 'light';
    const S = T.sheets, lk = u.look || {};
    if (sh && S[sh.id]) return S[sh.id];
    // 시트가 없거나(코드 생성 도트) 표에 아직 없는 시트: 시트를 고르는 순서(Art.sheetFor)대로 표를 본다
    const ids = [u.art && u.art.startsWith('portrait/') ? 'sheet/' + u.art.slice(9) : null, u.mon ? 'sheet/monster/' + u.mon : null,
      u.capKey ? 'sheet/captain/' + u.capKey : null, u.heroKey ? 'sheet/hero/' + u.heroKey : null, lk.cap ? 'sheet/captain/' + lk.cap : null,
      T.hero_class_to_sheet[u.cls] || null];
    for (const id of ids) if (id && S[id]) return S[id];
    if (u.mon) { const e = typeof ENEMIES !== 'undefined' && ENEMIES[u.mon]; return T.enemy_override[u.mon] || (e && T.enemy_tpl[e.tpl]) || 'light'; }
    const ck = u.capKey || lk.cap;
    if (ck && typeof CAPTAIN_CLASSES !== 'undefined' && CAPTAIN_CLASSES[ck]) return T.captain_style[CAPTAIN_CLASSES[ck].style] || 'light';
    for (const k of [lk.master, lk.adv, u.cls, lk.cls]) { const c = k && (T.master[k] || T.adv[k] || T.base[k]); if (c) return c; }
    return 'light';
  }
  // 부류 값 (유닛마다 한 번, 시트가 바뀌면 — 불러오기가 끝나면 — 다시). 부류가 없는 것(none: 네발·다족·떠 있는 몸)은 경량 값.
  function gaitClassFor(u, r, sh) {
    const key = sh ? sh.id : '-';
    if (r.gcKey !== key) { r.gcKey = key; r.gcls = gaitClassOf(u, sh); }
    return GAIT_CLASS[r.gcls] || GAIT_CLASS.light;
  }
  // 걸음 칸이 그려지지 않은 시트의 몸 높이(화면 px, 0 이상 — 발이 땅 아래로 들어가지 않는다).
  // 주인 결정(2026-11-26): 서 있는 그림을 잘라·기울여·꺾어 달리게 하면 찌그러져 보인다 — 달리기·걷기는 뼈대·마네킹 위에 덧그린 칸(시트의 run·walk)이 맡는다.
  // 그 칸이 없는 시트는 그림을 전혀 바꾸지 않고(다리 가르기·기울이기·무릎 꺾기·윗몸 숙이기 없음) 대기 자세 그대로 미끄러지며, 몸 전체만 1px 남짓 오르내린다.
  //   달리기(duty < 1): 주인 박자 — 디딘 직후(받아낸 순간, 걸음의 0.12)에 가장 낮고, 밀어내기 전 디딘 동안(0.55)에 가장 높다. 뜬 동안은 그대로 조금씩 내려온다(살짝 뜬 느낌만).
  //   걷기(duty 1): 디딜 때 낮고 디딘 다리 위에서 높다. 다족(거미·전갈)은 오르내리지 않는다.
  //   높이: 키의 2%(1..2px). 키 66px 전사는 0 또는 1px, 1.5배 우두머리는 0..2px.
  //   이동 부류(C = GAIT_CLASS)마다 높이·때가 다르다: 경량은 위 그대로, 중량은 디딜 때마다 툭 내려앉고(1..2px) 천천히 올라오며, 로브는 0..1px 부드럽게.
  function glideBob(P, H, g, p, d, C) {
    if (!(g > 0)) return 0;
    C = C || GAIT_CLASS.light;
    const runK = Math.max(0, Math.min(1, (1 - d) / 0.3));     // 달리는 정도 (걸음 종류가 섞이는 동안 0..1)
    const A = Math.max(C.min, Math.min(C.max, C.k * H)), Aw = Math.min(A, P.wbob * H);
    const LO = C.lo, HI = C.hi, s = (((p - LO) % 1) + 1) % 1, up = HI - LO, t = (s - up) / (1 - up);
    // 달리기 0..1 (LO 에서 0, HI 에서 1). 내려오기: 부드럽게(cos) 또는 drop — 가속해 떨어지다 가장 낮은 데서 툭 멈춘다
    const xr = s < up ? (1 - Math.cos(Math.PI * s / up)) / 2 : C.drop ? 1 - t * t : (1 + Math.cos(Math.PI * t)) / 2;
    const xw = (1 - Math.cos(2 * Math.PI * p)) / 2;                                                           // 걷기 0..1
    return Math.max(0, Math.round(g * (runK * A * xr + (1 - runK) * Aw * xw)));
  }
  // 움직이는 유닛의 그리기 변형 (blit 의 tf: { bob } — 그림자·발 디딤은 땅에 둔 채 몸 전체만 올린다).
  // 시트: 그림은 그대로 두고 몸 높이(glideBob)와 발 디딤 먼지만. 그려진 걸음 칸이 있으면 그 칸에 몸 움직임이 그려져 있으므로 얹지 않는다.
  // 떠 있는 몸(hover 시트): 천천히 떠오르내린다(모든 칸에, 기울이지 않는다).
  // 시트가 없는 코드 생성 도트: 다리는 두 칸 그림이 맡고(걸음에 맞춰 바뀐다 — pose), 달릴 때 두 발이 다 뜨는 구간에만 몸이 통째로 떠오른다.
  function walkTf(view, st, u, r, fr, S, X, Y) {
    const gt = gaitType(u, fr), P = r.gp;
    const dir = r.dirX || 1;
    if (gt === 'hover') {
      if (!fr.sheet) return null;
      const ic = view.idleClock != null ? view.idleClock : view.clock;
      return { bob: Math.round(1.5 + 1.5 * Math.sin((ic + r.phase) * 2 * Math.PI / 1.1)) };
    }
    const H = S.h, quad = gt === 'quad', spider = isBug(u);
    // 이동 부류(두 발 짐승만): 경량은 코드 걸음(r.wp) 그대로, 중량·로브는 몸 높이의 걸음을 간 거리 ÷ 부류의 한 걸음(키 × C.sl × 빠르기 × runSf)으로 센다
    // (걸음 수가 경량보다 적다 — 마네킹 박자; 느리게 다가가면 경량처럼 보폭이 줄어 초당 걸음 수가 그대로). 한 걸음 거리가 runSf 로 바뀌므로 걸음은 쌓아 센다(r.cwq).
    // 그려진 달리기 칸의 박자(r.rq)와는 상관없다: 그 칸이 있으면 몸 높이를 얹지 않는다.
    const C = gt === 'biped' ? gaitClassFor(u, r, fr.sheet) : GAIT_CLASS.light;
    let wq = r.wp;
    if (C.sl > 0) {
      const wd = r.walkDist || 0, csl = Math.max(5, C.sl * H * Math.max(0.85, Math.min(1.4, Math.pow((u.speed || 25) / 25, 0.75))) * runSf(r));
      if (r.cwq == null) r.cwq = wd / csl + r.phase;
      else r.cwq += (wd - r.cwD) / csl;
      r.cwD = wd; wq = r.cwq;
    }
    const p = ((wq % 1) + 1) % 1;
    const d = Math.max(0.4, Math.min(1, P.duty));
    if (!fr.sheet) {
      // 다족(bug: 거미·전갈)은 뛰어오르지 않고, 네발 짐승(beast)은 반만. 중량·로브는 뜨는 칸이 없다 (코드 도트의 다리 두 칸은 그대로).
      if (!C.hop || !((r.gait || 0) > 0) || d >= 1 || p < d || spider) return null;
      const e = u.mon && typeof ENEMIES !== 'undefined' && ENEMIES[u.mon];
      const hop = Math.round(P.air * H * r.gait * (e && e.tpl === 'beast' ? 0.5 : 1) * Math.sin(Math.PI * (p - d) / (1 - d)));
      return hop > 0 ? { bob: hop } : null;
    }
    const w = bodyW(view, r, fr.act), g = (r.gait || 0) * w;
    if (!fr.walkFx) {
      // 공격·피격·준비 칸: 걷던 몸 높이가 BODY_FADE 에 걸쳐 0으로 내려온다. 그려진 걸음 칸을 쓰는 시트(지금 걸음 종류의 run·walk 칸)는 얹지 않는다.
      if (!fr.act || !(g > 0) || gaitAnimOf(fr.sheet.meta, r.kind)) return null;
      r.stepI = Math.floor(wq);                                 // 돌아왔을 때 먼지가 한꺼번에 나지 않게
      const b = spider ? 0 : glideBob(P, H, g, p, d, C);
      return b ? { bob: b } : null;
    }
    // 발이 땅에 닿는 순간의 먼지: 달려들 때·도주·큰 괴물은 크게, 보통 달리기는 한 톨 (걷는 걸음은 없음). 달리는 네발 짐승은 두 걸음에 한 번(한 도약).
    const runK = Math.max(0, Math.min(1, (1 - d) / 0.3));
    // 중량은 디딜 때마다 무게가 실려 두 톨 (C.dust)
    const stepI = Math.floor(wq);
    if (r.stepI != null && stepI !== r.stepI && g > 0.6 && !(quad && !spider && runK > 0.5 && (stepI & 1))) {
      const big = u.bigMon || u.boss, hard = r.kind === 'charge' || r.kind === 'flee';
      if (big || hard) spawn(view, big ? 4 : 2, X - dir * 5, Y - 1, { sp: [6, 20], life: [0.18, 0.32], color: '#a89a80', size: 2, add: false, rise: -8 });
      else if (r.kind === 'run') spawn(view, C.dust, X - dir * 4, Y - 1, { sp: [4, 12], life: [0.12, 0.2], color: '#a89a80', size: 2, add: false, rise: -6 });
    }
    r.stepI = stepI;
    const b = spider ? 0 : glideBob(P, H, g, p, d, C);
    return b ? { bob: b } : null;
  }
  // 공격할 때 몸이 앞뒤로 움직이는 정도(px): 준비 때 살짝 뒤로, 타격 칸이 뜨는 순간 앞으로 뻗고 천천히 돌아온다
  function lungeOf(view, u, r, fr) {
    const c = view.clock;
    let o = 0;
    if (r.atkMelee && r.strikeAt != null) {
      const t = c - r.strikeAt, K = 10 * Math.min(1.5, fr.k || 1);
      if (t >= 0 && t < 0.26) o = (t < 0.04 ? t / 0.04 : t < 0.11 ? 1 : 1 - (t - 0.11) / 0.15) * K;
      else if (t < 0 && c >= r.atkAt) o = -3 * Math.min(1, (c - r.atkAt) / 0.1);
    }
    if (!o && r.windAt != null && c - r.windAt < 0.1) o = -3 * Math.min(1, (c - (r.windStart || c)) / 0.12);
    return o;
  }
  // 곧 기본 공격이 나갈 것 같은가 (연출용 짐작: 틀리면 준비 자세를 풀고 만다 — 속임 동작처럼 보인다)
  function aboutToStrike(st, u, r) {
    const b = u.skills && u.skills[0];
    if (!b || !u.alive || u.healer || u.g.routed || u.stunUntil > st.t) return false;
    // 걸어가는 중에는 짐작하지 않는다 — 단, 맞붙은 채 자리를 고치는 잔걸음(reseat)은 싸우는 중이므로 예외
    if (!(b.left > 0 && b.left <= 0.2) || ((r.gait || 0) > 0.3 && r.kind !== 'reseat')) return false;
    // 전투 계산이 쓰는 것과 같은 표적·거리로 본다 (근접은 세로 차이를 덜 세는 meleeDist: 비스듬히 붙은 자리에서도 맞는다)
    const tg = u.target;
    if (!tg || !tg.alive || tg.fled || tg.side === u.side) return false;
    return (b.shot ? dist(tg, u) : meleeDist(u, tg)) <= b.range + sizeOf(tg) + (b.shot ? 0 : BODY) + 2;
  }

  // 애니메이션 안의 몇 번째 칸인가 (ms: 애니 시작부터 흐른 시간)
  function frameAt(a, ms, once) {
    let t = once ? Math.min(a.total - 1, Math.max(0, ms)) : ((ms % a.total) + a.total) % a.total;
    for (let j = 0; j < a.ms.length; j++) {
      if (t < a.ms[j]) return a.from + j;
      t -= a.ms[j];
    }
    return a.to;
  }

  // 괴물 시트: 우두머리(같은 종의 부하보다 큰 scale)는 시트 칸을 1.5배로 키워 그린다 (코드 생성 도트의 5배 대 3배와 같은 구별).
  // 칸 크기(80·96·112)와 상관없이 같은 배율 — 부하는 같은 시트를 1배로 그리므로 우두머리가 늘 1.5배 크다.
  // 보스(scale 3 — 지역 보스·재앙 수장·사냥·토벌 보스)는 코드 생성 도트에서 7배(부하의 2.3배)로 판에서 가장 컸다. 보스 시트는 보통 배율(.1654)로
  // 그려져 몸이 부하만 하므로(고블린 왕 56px·고블린 55px) 1배로 두면 다른 무리의 우두머리(1.5배)보다 작다 → 그린 키가 BOSS_H 가 되게
  // 1.5~2배 (고블린 왕 2배 112px, 서리 거인 왕 92px 은 1.5배 138px — 어느 쪽도 우두머리(산적 100px·서리 트롤 112px)보다 크다).
  // 보스 종이 scale 2 로 서면(재앙 간부·아군이 된 수장) 다른 우두머리와 같은 1.5배 — 보스 종은 부하로 나오지 않는다.
  // (직업·대장 시트는 괴물이 아니라 해당 없음)
  const BOSS_H = 128, bossKCache = new Map();
  function bossK(sh) {
    let k = bossKCache.get(sh.id);
    if (k != null) return k;
    const m = sh.meta, i = Art.anim(m, 'idle').from, f = m.frames[i] || m.frames[0];
    const b = opaqueBox({ img: sh.img, sx: f[0], sy: f[1], sw: m.cell[0], sh: m.cell[1], key: `${sh.id}#${i}` });
    k = Math.max(1.5, Math.min(2, BOSS_H / Math.max(1, m.anchor[1] - b.top)));
    bossKCache.set(sh.id, k);
    return k;
  }
  function sheetK(u, sh) {
    if (!u.mon || !(u.scale > 1) || !sh.id.startsWith('sheet/monster/')) return 1;
    if (u.scale >= 3) return bossK(sh);
    const d = (typeof ENEMIES !== 'undefined' && ENEMIES[u.mon]) || {};
    return u.scale > (d.big && !d.boss ? 2 : 1) ? 1.5 : 1;
  }

  // 직업 시트(sheet/class/*)를 진영 색으로 바꿔 칠한 사본 — 칠하기 규칙(toneRamp)은 UI 전신 도트와 함께 쓰려고 js/art.js Art.recolorSheet 로 옮겼다.
  const hexRgb = (h) => { const n = parseInt(String(h).replace('#', '').slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  // 병사가 입을 제복 색: 세력 병사는 look.tint, 제복 색이 없는 병사(우리 길드의 일반 단원 등)는 소속 용병단 색을 입힌다.
  // 장식 색은 놋쇠색 — 용병단 색이 이미 금빛·주황이면 묻히지 않게 은색. 용병단 색도 없으면 무난한 회갈색 제복.
  const NEUTRAL_OUTFIT = '#5f5a52', BRASS = '#d9a441', SILVER = '#c3c7cf';
  const uniformCache = new Map();
  function tintOf(u) {
    const lt = u.look && u.look.tint;
    if (lt) return lt;
    const outfit = (u.g && /^#[0-9a-f]{6}$/i.test(u.g.color || '') && u.g.color) || NEUTRAL_OUTFIT;
    let t = uniformCache.get(outfit);
    if (!t) {
      const [r, g, b] = hexRgb(outfit), mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      let hue = 0;
      if (mx !== mn) hue = mx === r ? (60 * (g - b) / (mx - mn) + 360) % 360 : mx === g ? 60 * (b - r) / (mx - mn) + 120 : 60 * (r - g) / (mx - mn) + 240;
      const warm = mx - mn > 50 && hue >= 20 && hue <= 70;
      t = { outfit, accent: warm ? SILVER : BRASS };
      uniformCache.set(outfit, t);
    }
    return t;
  }
  function sheetRecolor(sh, u) {
    if (!sh.meta.tint || !sh.id.startsWith('sheet/class/') || typeof Art === 'undefined' || !Art.recolorSheet) return null;
    return Art.recolorSheet(sh, tintOf(u));
  }

  // 지금 걸음에 쓸 그려진 동작: 달리는 걸음(run·charge·flee)은 시트의 run, 걷는 걸음(trudge·back·step)은 walk.
  // 맞붙은 채 잔걸음(reseat)에는 쓰지 않는다 (대기↔동작 칸의 키·자세 차이로 튄다). 없으면 null → 대기 칸 그대로 미끄러지며 몸 높이만(walkTf).
  function gaitAnimOf(m, kind) {
    if (kind === 'reseat') return null;
    const name = RUN_KIND[kind] ? 'run' : 'walk';
    return m.anims[name] ? name : null;
  }

  // 지금 그릴 칸
  function pose(view, u, force) {
    const r = rsOf(view, u), c = view.clock;
    const sh = useArt() && Art.sheetFor(u);
    if (sh) {
      const m = sh.meta;
      let i, ga, walkFx = false, act = null, runOn = false; // runOn: 이번 그리기가 그려진 달리기 칸(r.rq)인가 (r.rqOn — 첫 칸을 처음부터)
      // walkFx: 지금 걸음에 쓸 동작 칸이 없는 시트가 움직이는 중 → 그릴 때 몸 높이(walkTf: 그림은 그대로)만 얹는다
      // act: 공격·피격·준비 칸 — 걷던 몸이면 walkTf 가 몸 높이를 BODY_FADE 에 걸쳐 푼다
      if (force) { const a = force === 'walk' && m.anims.run ? m.anims.run : Art.anim(m, force); i = Math.min(a.to, a.from + 1); }   // 돌진 잔상('walk')은 달리기 칸이 있으면 그것으로
      else if (!u.alive) i = Art.anim(m, 'hit').to;
      else if (c - r.atkAt < r.atkDur) { const a = Art.anim(m, r.atkAnim); i = frameAt(a, ((c - r.atkAt) / r.atkDur) * a.total, true); act = 'atk'; }
      else if (c - r.hitAt < 0.22) { const a = Art.anim(m, 'hit'); i = frameAt(a, ((c - r.hitAt) / 0.22) * a.total, true); act = 'hit'; }
      else if (c - (r.windAt == null ? -9 : r.windAt) < 0.1) { i = Art.anim(m, 'attack').from; act = 'wind'; }   // 곧 칠 것이 보일 때: 준비 자세 먼저 (연출만)
      else if (r.gait > 0.05 && (ga = gaitAnimOf(m, r.kind))) {
        // 달리기·걷기 동작이 그려진 시트: 프레임을 걸음에 묶는다 (n 프레임 = 두 걸음).
        const a = m.anims[ga], n = a.to - a.from + 1;
        let q;
        if (ga === 'run') {
          // 달리기 칸: 시트 보폭(runStride)이 있으면 gaitUpdate 의 r.rq (runCells — 디딘 칸은 그려진 보폭대로 넘겨 발이 땅에 붙고, 뜨는 칸이 나머지 거리를 맡는다).
          // 시트 보폭이 없으면 r.rp (한 걸음 = 코드 달리기 보폭 strideOf, 4배속 규칙도 같다).
          // 달리기 칸이 (대기·걷기·공격 칸 뒤에) 처음 보이는 그리기에서는 r.rq 를 지금 칸의 처음 가까이로 옮긴다: 보이지 않는 동안에도
          // 간 거리만큼 넘어가 있어(r.phase 에서 시작, 걸음이 켜지기 전 몇 틱) 첫 칸이 중간부터 보이면 그 칸의 남은 거리만큼만 몸이 나아가
          // 다음 칸에서 디딘 발이 뒤로 미끄러졌다(Q15 궁수: 첫 R1→R2 −4~−6px). 칸 안 위치는 움직임 한 번(r.rqAdv)의 절반에 둔다 —
          // 달리는 중에 칸이 바뀔 때 넘어선 만큼(0..rqAdv)의 가운데라 첫 걸음 잔차가 0 둘레로 달리는 중만큼 좁다(나머지(%)로 두면
          // 한 번에 0.4~0.6칸 가는 2배속 30fps 에서 첫 칸이 너무 일러 앞으로 +3~4px). 앞으로 갈 때만(뒷걸음은 칸을 아래로 지나 바로 넘어간다).
          // 칸 하나 안에서 박자만 옮길 뿐 빠르기·그림은 그대로.
          if (m.runStride > 0 && r.rq != null) {
            if (!r.rqOn && r.fwd > 0) r.rq = Math.floor(r.rq) + Math.min(1, r.rqAdv > 0 ? r.rqAdv : 0) / 2;
            runOn = true; q = r.rq * n / 8;
          }
          else q = (r.rp == null ? r.phase : r.rp) * n / 2;
        } else {
          // 걷기 칸: 간 거리 ÷ (walkStride × 그리는 배율), 없으면 키에서 어림한다 (28.5%; r.sh 는 이미 배율을 곱한 키)
          const k = sheetK(u, sh), hh = r.sh || m.cell[1] * 0.7 * k;
          const sl = Math.max(2, (m.walkStride || 0) * k || hh * 0.285);
          q = ((r.walkDist || 0) / sl + r.phase) * n / 2;
        }
        i = a.from + ((Math.floor(q) % n) + n) % n;
      } else {
        // 숨쉬기는 실제 시간으로 (배속에 헐떡이지 않게). 걷는 중이면 그릴 때 몸 높이만 얹는다(그림은 그대로)
        i = frameAt(Art.anim(m, 'idle'), ((view.idleClock != null ? view.idleClock : c) + r.phase) * 1000, false);
        walkFx = r.gait > 0.05;
      }
      if (!force) r.rqOn = runOn;
      const f = m.frames[i] || m.frames[0];
      const rc = sheetRecolor(sh, u);
      return { img: rc ? rc.img : sh.img, sx: f[0], sy: f[1], sw: m.cell[0], sh: m.cell[1], ax: m.anchor[0], ay: m.anchor[1], face: m.facing,
        key: `${rc ? rc.key : sh.id}#${i}`, sheet: sh, k: sheetK(u, sh), walkFx, act };
    }
    const walking = (u.moving && u.alive) || force === 'walk';
    const t = (c + r.phase) * 1000;
    // 걷는 두 칸은 걸음(간 거리)에 맞춰 바꾼다 — 걸음이 켜지기 전·강제 자세에서는 전처럼 시계로
    const stepF = !force && r.gait > 0.05 ? Math.floor(r.wp) & 1 : -1;
    if (u.mon) {
      const s = monScale(u);
      const frame = walking ? (stepF >= 0 ? stepF : Math.floor(t / 180) % 2) : Math.floor(t / 420) % 2;
      const img = Sprites.monster(u.mon, s, frame, false);
      // 괴물 도안은 대부분 왼쪽을 본다
      return { img, sx: 0, sy: 0, sw: img.width, sh: img.height, ax: Math.round(img.width / 2), ay: 16 * s, face: -1, key: keyOfCanvas(img), unit: s };
    }
    const frame = walking ? ((stepF >= 0 ? stepF : Math.floor(t / 160) % 2) ? 2 : 0) : Math.floor(t / 450) % 2;
    const img = Sprites.merc(u.look, SPR, frame, false);
    return { img, sx: 0, sy: 0, sw: img.width, sh: img.height, ax: 8 * SPR, ay: 15 * SPR, face: 1, key: keyOfCanvas(img), unit: SPR };
  }

  // 한 칸 그리기: (X, Y) 가 발 위치, flip 이면 좌우 반전
  // fr.k: 그리는 배율 (괴물 우두머리 시트 1.5 등, 기본 1)
  // tf: 걸음 변형 { bob: 몸 높이(px) } — 그림은 그대로, 그림자·발 디딤은 땅에 둔 채 몸 전체만 올린다 (walkTf)
  function blit(ctx, fr, X, Y, flip, img, tf) {
    const src = img || fr.img, sx = img ? 0 : fr.sx, sy = img ? 0 : fr.sy;
    const k = fr.k || 1, dw = Math.round(fr.sw * k), dh = Math.round(fr.sh * k), ax = Math.round(fr.ax * k), ay = Math.round(fr.ay * k);
    if (tf && tf.bob) Y -= tf.bob;
    if (!flip) { ctx.drawImage(src, sx, sy, fr.sw, fr.sh, Math.round(X) - ax, Math.round(Y) - ay, dw, dh); return; }
    ctx.save();
    ctx.translate(Math.round(X), 0);
    ctx.scale(-1, 1);
    ctx.drawImage(src, sx, sy, fr.sw, fr.sh, -ax, Math.round(Y) - ay, dw, dh);
    ctx.restore();
  }

  // 한 칸을 단색 실루엣으로 (맞았을 때 번쩍임 등)
  const tintCache = new Map();
  function tinted(fr, color) {
    const key = `${fr.key}|${color}`;
    let c = tintCache.get(key);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = fr.sw; c.height = fr.sh;
    const x = c.getContext('2d');
    x.drawImage(fr.img, fr.sx, fr.sy, fr.sw, fr.sh, 0, 0, fr.sw, fr.sh);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = color; x.fillRect(0, 0, fr.sw, fr.sh);
    if (tintCache.size > 600) tintCache.clear();
    tintCache.set(key, c);
    return c;
  }

  // 한 칸의 1px 테두리 (실루엣을 밀어 그린 뒤 원래 실루엣을 지운다). 칸마다 한 번만 만든다.
  //  mode 'ring': 사방 외곽선, 'tl': 그림 좌표의 왼쪽·위 가장자리만 (빛 받는 쪽 테두리), 'tr': 오른쪽·위 (좌우 반전해 그릴 때)
  const edgeCache = new Map();
  const EDGE_OFF = { ring: [[1, 0], [-1, 0], [0, 1], [0, -1]], tl: [[-1, 0], [0, -1], [-1, -1]], tr: [[1, 0], [0, -1], [1, -1]] };
  function edgeOf(fr, color, mode) {
    const key = `${fr.key}|${color}|${mode}`;
    let c = edgeCache.get(key);
    if (c) return c;
    const sil = tinted(fr, color);
    c = document.createElement('canvas');
    c.width = fr.sw; c.height = fr.sh;
    const x = c.getContext('2d');
    EDGE_OFF[mode].forEach(([dx, dy]) => x.drawImage(sil, dx, dy));
    x.globalCompositeOperation = 'destination-out';
    x.drawImage(sil, 0, 0);
    if (edgeCache.size > 600) edgeCache.clear();
    edgeCache.set(key, c);
    return c;
  }

  // 시트 인물의 테두리: 어두운 땅(화산·늪 등)에서는 빛 받는 쪽(화면 왼쪽 위)에 밝은 테두리, 밝은 땅에서는 옅은 어두운 외곽선.
  // 어두운 갑옷의 대장이 어두운 땅에 묻히지 않게 한다. 사방 외곽선은 아주 옅게 (2배로 키운 화면에서 스티커처럼 떠 보이지 않게),
  // 빛 받는 쪽 테두리가 주로 윤곽을 살린다.
  // 인물과 땅의 밝기 차이가 RIM_LOW 보다 작으면(회색·짙은 보라 제복이 어두운 화산 땅에, 모래색 도적이 사막에) 그만큼 테두리를 진하게:
  // low 0(차이 충분) ~ 1(같은 밝기). 인물 밝기 = 지금 칸(바꿔 칠한 제복 포함)의 불투명 픽셀 평균 (opaqueBox 가 칸마다 한 번 잰다).
  const RIM_LOW = 32;
  function rimLow(view, fr) {
    const lum = opaqueBox(fr).lum;
    if (lum == null) return 0;
    return Math.max(0, Math.min(1, (RIM_LOW - Math.abs(lum - view.groundLum)) / RIM_LOW));
  }
  function drawRim(ctx, view, fr, X, Y, flip, tf) {
    if (!fr.sheet) return;
    const low = rimLow(view, fr);
    if (view.groundLum < 95) {
      ctx.globalAlpha = 0.5 + 0.35 * low;
      blit(ctx, fr, X, Y, flip, edgeOf(fr, '#ffe8c8', flip ? 'tr' : 'tl'), tf);
      ctx.globalAlpha = 0.12 + 0.2 * low;
      blit(ctx, fr, X, Y, flip, edgeOf(fr, '#ffe8c8', 'ring'), tf);
    } else {
      ctx.globalAlpha = 0.3 + 0.3 * low;
      blit(ctx, fr, X, Y, flip, edgeOf(fr, '#120a16', 'ring'), tf);
    }
    ctx.globalAlpha = 1;
  }

  // 그림이 실제로 차지하는 영역 (투명 여백 제외)과 평균 밝기
  // D33: 칸(fr.key = 시트·제복 색·칸 번호)마다 한 번만 읽는다. 재생 중에 되풀이된 멈춤은 같은 칸을 다시 읽어서가 아니라 처음 보이는 칸
  //  (제복 색 × 칸 수백 개)을 읽을 때마다 새 GPU 캔버스를 만들어 GPU 일을 기다린 것 — 읽는 캔버스 하나(RD, CPU 쪽)를 돌려 쓴다.
  //  원본도 CPU 쪽이다 (시트 그림·Art.recolorSheet 사본·Sprites 코드 도트 모두 RD). 결과 캐시는 상한을 두고 오래된 것부터 버린다.
  const boxCache = new Map(), BOX_MAX = 20000;
  let boxScratch = null;
  function opaqueBox(fr) {
    let b = boxCache.get(fr.key);
    if (b) return b;
    b = { top: 0, bottom: fr.sh, left: 0, right: fr.sw };
    try {
      if (!boxScratch) { boxScratch = document.createElement('canvas'); boxScratch.getContext('2d', RD); }
      const c = boxScratch;
      if (c.width < fr.sw || c.height < fr.sh) { c.width = Math.max(c.width, fr.sw); c.height = Math.max(c.height, fr.sh); }
      const x = c.getContext('2d', RD);
      x.clearRect(0, 0, fr.sw, fr.sh);
      x.drawImage(fr.img, fr.sx, fr.sy, fr.sw, fr.sh, 0, 0, fr.sw, fr.sh);
      const d = x.getImageData(0, 0, fr.sw, fr.sh).data;
      let t = fr.sh, bo = -1, l = fr.sw, ri = -1, ls = 0, n = 0;
      for (let y = 0; y < fr.sh; y++) for (let xx = 0; xx < fr.sw; xx++) {
        const i = (y * fr.sw + xx) * 4;
        if (d[i + 3] < 40) continue;
        if (y < t) t = y; if (y > bo) bo = y; if (xx < l) l = xx; if (xx > ri) ri = xx;
        ls += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; n++;
      }
      if (bo >= 0) b = { top: t, bottom: bo + 1, left: l, right: ri + 1, lum: ls / n };  // lum: 불투명 픽셀 평균 밝기 (drawRim)
    } catch (e) { boxScratch = null; /* 읽을 수 없는 그림이면 칸 전체로. D33: 오염된(tainted) 읽기 캔버스는 버리고 다음에 새로 만든다 */ }
    if (boxCache.size >= BOX_MAX) boxCache.delete(boxCache.keys().next().value);
    boxCache.set(fr.key, b);
    return b;
  }

  // 눈에 잘 보여야 하는 인물: 아군 부대장(대장)과 직속 단원(특별 용병)
  const keepVisible = (u) => (u.captain && u.side === 0) || !!u.unique;

  // 유닛의 키·너비 (발에서 머리 꼭대기까지): 체력바·이름표·깃발 위치에 쓴다. 기본 서 있는 칸 기준이라 흔들리지 않는다.
  function stature(view, u) {
    const r = rsOf(view, u);
    const sh = useArt() && Art.sheetFor(u);
    const key = sh ? sh.id : 'proc';
    if (r.statKey === key && r.stat) return r.stat;
    let fr, k = 1;
    if (sh) {
      const m = sh.meta, i = Art.anim(m, 'idle').from, f = m.frames[i] || m.frames[0];
      fr = { img: sh.img, sx: f[0], sy: f[1], sw: m.cell[0], sh: m.cell[1], ax: m.anchor[0], ay: m.anchor[1], key: `${sh.id}#${i}` };
      k = sheetK(u, sh);
    } else {
      const s = u.mon ? monScale(u) : SPR;
      const img = u.mon ? Sprites.monster(u.mon, s, 0, false) : Sprites.merc(u.look, SPR, 0, false);
      fr = { img, sx: 0, sy: 0, sw: img.width, sh: img.height, ax: u.mon ? Math.round(img.width / 2) : 8 * SPR, ay: u.mon ? 16 * s : 15 * SPR, key: keyOfCanvas(img) };
    }
    const b = opaqueBox(fr);
    r.stat = { h: Math.max(12, (fr.ay - b.top) * k), w: Math.max(10, (b.right - b.left) * k), cx: ((b.left + b.right) / 2 - fr.ax) * k };
    r.statKey = key;
    return r.stat;
  }

  // 그림이 차지하는 가로 폭 (앵커 기준 왼쪽 l·오른쪽 r, 그리는 px): 시트는 모든 칸(공격·피격 포함)을 합친 폭이라
  // 동작이 바뀌어도 변하지 않는다. 코드 생성 도트는 지금 칸.
  const spanCache = new Map();
  function spanOf(fr) {
    const k = fr.k || 1;
    if (!fr.sheet) { const b = opaqueBox(fr); return { l: (fr.ax - b.left) * k, r: (b.right - fr.ax) * k }; }
    const sh = fr.sheet, ck = `${sh.id}|${k}`;
    let sp = spanCache.get(ck);
    if (sp) return sp;
    const m = sh.meta;
    let l = 0, r = 0;
    m.frames.forEach((f, i) => {
      const b = opaqueBox({ img: sh.img, sx: f[0], sy: f[1], sw: m.cell[0], sh: m.cell[1], key: `${sh.id}#${i}` });
      l = Math.max(l, m.anchor[0] - b.left); r = Math.max(r, b.right - m.anchor[0]);
    });
    sp = { l: l * k, r: r * k };
    spanCache.set(ck, sp);
    return sp;
  }

  // 화면에 그릴 발 x (px): 그림 전체가 640px 화면 안에 들도록 안쪽으로 당긴다 (시뮬레이션 위치는 그대로).
  // 넓은 괴물(날개 편 하피·가고일)이 가장자리에서 잘리지 않게. 당기는 양은 r.edx 에 두고, 더 당겨야 할 때는 바로,
  // 풀어 줄 때(패주해 화면 밖으로 달아날 때 등)는 서서히 (초당 120px) — 그림이 튀지 않게.
  const SCREEN_PAD = 2;
  function screenX(view, u, fr, flip, lunge = 0) {
    const r = rsOf(view, u), X = u.x * Z + lunge;
    let want = 0;
    if (!u.g.routed) {
      const sp = spanOf(fr), left = flip ? sp.r : sp.l, right = flip ? sp.l : sp.r;
      if (left + right < CW - 2 * SCREEN_PAD) want = Math.max(SCREEN_PAD + left - X, Math.min(0, CW - SCREEN_PAD - right - X));
    }
    const cur = r.edx || 0, dt = Math.max(0, view.clock - (r.edxAt == null ? view.clock : r.edxAt));
    r.edxAt = view.clock;
    if ((want > 0 && want >= cur) || (want < 0 && want <= cur)) r.edx = want;
    else r.edx = cur + Math.max(-120 * dt, Math.min(120 * dt, want - cur));
    return X + r.edx;   // (lunge 포함: 앞으로 내딛는 몸도 화면 밖으로 나가지 않게)
  }
  // 체력바·글자처럼 유닛을 따라가는 것의 x 보정 (지난 그리기의 당김)
  const edxOf = (view, u) => (u && view.rs.has(u) ? view.rs.get(u).edx || 0 : 0);

  // 효과가 가리키는 유닛 찾기 (x, y 는 논리 좌표의 발 위치)
  function nearestUnit(st, x, y, pred) {
    let best = null, bd = 10;
    for (const u of st.units) {
      if (pred && !pred(u)) continue;
      const d = Math.abs(u.x - x) + Math.abs(u.y - y);
      if (d < bd) { bd = d; best = u; }
    }
    return best;
  }

  // 렌더러 상태: 입자, 화면 흔들림, 타격 멈춤
  // D33: 배경·앞쪽 수풀 캔버스는 그린 뒤 바뀌지 않으므로(그리기에 원본으로만 쓴다) 그림 열쇠마다 한 번 만들어 둔다 — 코드 배경은
  //  fillRect 수천 번이라 전투마다 다시 그리면 시작이 0.2초 늦었다. 최근 4장만 (넘치면 오래된 것부터 버린다)
  const sceneCache = new Map();
  function makeView(terrain) {
    const sk = sceneKey(terrain);
    let sc = sceneCache.get(sk);
    if (!sc) {
      sc = { bg: background(terrain), fg: foreground(terrain) };
      if (sceneCache.size >= 4) sceneCache.delete(sceneCache.keys().next().value);
      sceneCache.set(sk, sc);
    }
    const bg = sc.bg;
    // D33: groundLum 은 처음 쓸 때(그림 보기의 인물 테두리) 잰다 — 기호 보기에서는 읽지 않는다. 같은 배경 그림이면 한 번만 (lumCache)
    let gl = null;
    return { bg, fg: sc.fg, parts: [], sparks: [], flares: [], puffs: [], downSeen: new Set(), sigils: [], slashes: [], vfx: [], amb: [], terrain, shake: 0, stop: 0, flash: 0, flashColor: '#ffffff',
      clock: 0, rs: new Map(), get groundLum() { if (gl == null) gl = groundLum(bg); return gl; } };  // clock: 연출 시계(초) — 타격 멈춤 동안은 서 있다
  }

  // 싸움터(인물이 서는 띠)의 평균 밝기 0~255: 인물 테두리 색을 고른다
  const lumCache = new Map();
  function groundLum(bg) {
    const k = bg.lumKey;
    if (k && lumCache.has(k)) return lumCache.get(k);
    const v = groundLumRead(bg);
    if (k) { if (lumCache.size >= 64) lumCache.delete(lumCache.keys().next().value); lumCache.set(k, v); }
    return v;
  }
  function groundLumRead(bg) {
    try {
      const y0 = Math.round(CH * 0.45), h = Math.round(CH * 0.5);
      const d = bg.getContext('2d').getImageData(0, y0, CW, h).data;
      let sum = 0, n = 0;
      for (let i = 0; i < d.length; i += 4 * 37) { sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; n++; }
      return n ? sum / n : 128;
    } catch (e) { return 128; }
  }

  // 그리기 효과만 이 난수를 쓴다. 전투 판정은 기존 전투 시드를 그대로 쓴다.
  let cosmeticSeed = 0x4241544c;
  function cosmeticRandom() {
    cosmeticSeed = (Math.imul(cosmeticSeed, 1664525) + 1013904223) >>> 0;
    return cosmeticSeed / 4294967296;
  }
  const rnd = (a, b) => a + cosmeticRandom() * (b - a);
  function spawn(view, n, x, y, o) {
    for (let i = 0; i < n && view.parts.length < 500; i++) {
      const ang = o.ang != null ? o.ang + rnd(-o.spread, o.spread) : rnd(0, Math.PI * 2);
      const sp = rnd(o.sp[0], o.sp[1]);
      view.parts.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 0, max: rnd(o.life[0], o.life[1]),
        size: o.size || 2, color: o.color, add: o.add !== false, grav: o.grav || 0, rise: o.rise || 0 });
    }
  }

  // 새로 생긴 효과 이벤트를 입자·궤적·마법진으로 바꾼다
  function ingest(view, st) {
    // 새로 쓰러진 유닛: 발밑 먼지
    st.units.forEach((u) => {
      if (u.alive || u.downAt == null || view.downSeen.has(u)) return;
      view.downSeen.add(u);
      downPuff(view, u.x * Z + edxOf(view, u), u.y * Z, !!(u.bigMon || u.boss));
    });
    // 새로 날아가기 시작한 투사체: 쏜 유닛이 공격(마법은 시전) 동작을 한다
    st.shots.forEach((s) => {
      if (s.seen) return;
      s.seen = true;
      if (s.from && s.from.alive) triggerAttack(view, s.from, s.kind === 'arrow' || s.kind === 'dagger' ? 'attack' : 'cast');
    });
    st.fx.forEach((f) => {
      if (f.seen) return;
      f.seen = true;
      // 글자·타격 효과를 실제 그림 높이에 맞추기 위해 대상 유닛의 키를 기억해 둔다
      const off = { hit: 8, boom: 8, pop: 18, heal: 14, label: 26 }[f.kind];
      if (off != null) {
        const u = nearestUnit(st, f.x, f.y + off);
        f.foot = (f.y + off) * Z;
        f.tall = u ? stature(view, u).h : 34;
        // 대장 위에 뜨는 숫자·치유 표시는 몸 옆으로 비켜 그린다 (가슴을 덮지 않게)
        if (u && keepVisible(u)) { f.capW = stature(view, u).w; f.capFace = u.face || (u.side === 0 ? 1 : -1); }
        f.who = u; // 글자의 주인 (다른 대장 몸통을 비킬 때 자기 몸은 빼고 본다)
      }
      if (f.kind === 'skill' && f.type === 'atk') {
        const u = st.units.find((e) => e.alive && (f.look ? e.look === f.look : e.mon === f.mon && Math.abs(e.x - f.x) + Math.abs(e.y - f.y) < 4));
        // 근접(shot 없음)은 이 틱에 이미 맞았다 → 타격 칸부터. 여기서 먼저 불리므로 그리기 쪽의 같은 호출은 중복 방지에 걸린다
        // (예전에는 여기서 '맞는 순간' 표시 없이 불러, 미리 준비 자세를 못 보여 준 근접 공격의 12~21% 가 맞은 뒤에 준비 칸을 보였다)
        if (u) {
          triggerAttack(view, u, f.shot && f.shot !== 'arrow' && f.shot !== 'dagger' ? 'cast' : 'attack', !f.shot);
          if (!f.shot) rsOf(view, u).atkMelee = true;
        }
      } else if (f.kind === 'cast') {
        const u = nearestUnit(st, f.x, f.y, (e) => e.alive);
        // 근접 특기(돌격·급소 찌르기 등)는 시전 동작이 아니라 뒤따르는 공격 동작을 쓴다
        const atk = u && st.fx.find((g) => !g.seen && g.kind === 'skill' && g.type === 'atk' && (g.look ? g.look === u.look : g.mon === u.mon));
        if (u && !(atk && (!atk.shot || atk.shot === 'arrow' || atk.shot === 'dagger'))) triggerAttack(view, u, 'cast');
      }
      const X = f.x * Z + edxOf(view, f.who);
      // 몸통 높이: 타격·폭발은 그림 키의 절반쯤
      const Y = f.foot != null && (f.kind === 'hit' || f.kind === 'boom') ? f.foot - Math.round(f.tall * 0.5) : f.y * Z;
      if (f.kind === 'hit') {
        hitSpark(view, X, Y, f.dir || 1, f.foot != null ? f.foot : Y + 14, f.big, f.melee ? WARM_RAMP : rampOf(f.color));
        // 맞은 쪽이 살짝 밀렸다 돌아온다 (큰 괴물·보스는 꿈쩍하지 않는다)
        if (f.who && f.who.alive && !f.who.boss && !f.who.bigMon) { const rr = rsOf(view, f.who); rr.kickAt = view.clock; rr.kickDir = f.dir < 0 ? -1 : 1; rr.kickPx = f.big ? 5 : 3; }
        if (f.melee) view.slashes.push({ x: X, y: Y, foot: f.foot != null ? f.foot : Y + 12, dir: f.dir, t: 0, big: f.big, style: f.style, color: f.special ? '#9fd8ff' : '#ffffff' });
        if (f.big) { view.shake = Math.max(view.shake, f.special ? 5 : 3); view.stop = Math.max(view.stop, f.special ? 0.09 : 0.05); }
      } else if (f.kind === 'boom') {
        view.slashes.push({ x: X, y: Y, t: 0, boom: true, r: f.r * Z, color: f.color });
        spawn(view, 22, X, Y, { sp: [60, 220], life: [0.3, 0.7], color: f.color, size: 3, grav: 260 });
        spawn(view, 10, X, Y, { sp: [10, 50], life: [0.5, 0.9], color: '#5a4a48', size: 4, add: false, rise: -30 });
        view.shake = Math.max(view.shake, 6); view.stop = Math.max(view.stop, 0.08);
      } else if (f.kind === 'heal') {
        spawn(view, 6, X, Y + 10, { ang: -Math.PI / 2, spread: 0.5, sp: [20, 50], life: [0.5, 0.9], color: '#9cff9c', size: 2 });
      } else if (f.kind === 'ring') {
        view.sigils.push({ x: X, y: Y + 6 * Z, r: f.r * Z, t: 0, max: 0.9, color: f.color, ring: true });
        spawn(view, 14, X, Y, { ang: -Math.PI / 2, spread: 1.2, sp: [20, 70], life: [0.4, 0.8], color: f.color, size: 2 });
      } else if (f.kind === 'cast') {
        view.sigils.push({ x: X, y: Y, r: Math.min(60, f.r * Z * 0.8), t: 0, max: 0.8, color: f.color });
      } else if (f.kind === 'dash') {
        view.slashes.push({ x: X, y: Y, t: 0, dash: true, color: '#ffffff' });
      } else if (f.kind === 'drain') {
        // 흡혈: 붉은 알갱이가 대상에서 시전자에게 흘러간다
        for (let i = 0; i < 6; i++) view.vfx.push({ type: 'mote', t: -i * 0.04, max: 0.45, x: X + rnd(-6, 6), y: Y + rnd(-6, 6), tx: f.tx * Z, ty: (f.ty - 9) * Z, color: '#ff4a5a' });
      } else if (f.kind === 'skill') {
        recipe(view, f, st);
      }
    });
  }

  // 스킬 성격별 연출
  function recipe(view, f, st) {
    const X = f.x * Z, Y = f.y * Z;
    const T = (f.targets || []).map(([x, y]) => [x * Z, y * Z]);
    if (f.type === 'rally') {
      const col = f.def ? '#6ac8ff' : '#ffb04a';
      view.vfx.push({ type: 'burst', t: 0, max: 0.7, x: X, y: Y, r: f.r * Z, color: col });
      spawn(view, 30, X, Y - 10, { ang: -Math.PI / 2, spread: 1.4, sp: [40, 120], life: [0.5, 1.0], color: col, size: 3 });
      view.flash = Math.max(view.flash, 0.12); view.flashColor = col;
      return;
    }
    if (f.type === 'heal') {
      T.forEach(([x, y], i) => view.vfx.push({ type: 'pillar', t: -i * 0.05, max: 0.7, x, y, w: f.special ? 14 : 8, color: '#a8ffb0' }));
      if (f.aoe) view.vfx.push({ type: 'burst', t: 0, max: 0.8, x: X, y: Y, r: f.aoe * Z, color: '#7ed37e' });
      return;
    }
    // 공격
    const sp = f.special;
    // 시전자 (잔상·숨결 위치에 쓴다)
    const who = st && st.units.find((e) => (f.look ? e.look === f.look : e.mon === f.mon && Math.abs(e.x - f.x) + Math.abs(e.y - f.y) < 4));
    if (sp && (f.aoe >= 20 || f.boss)) { view.flash = Math.max(view.flash, 0.15); view.flashColor = '#ffffff'; }
    if (f.dash) {
      // 잔상: 출발점에서 도착점까지 반투명한 분신
      const x0 = f.fx0 * Z, y0 = f.fy0 * Z;
      if (who) {
        const fr = pose(view, who, 'walk'), flip = (f.face || 1) !== fr.face;
        for (let i = 1; i <= 5; i++) view.vfx.push({ type: 'ghost', t: 0, max: 0.35, x: x0 + (X - x0) * (i / 6), y: y0 + (Y - y0) * (i / 6), fr, flip, a: 0.15 + i * 0.08 });
      }
      view.vfx.push({ type: 'streak', t: 0, max: 0.25, x0, y0: y0 - 12 - LIFT, x1: X, y1: Y - 12 - LIFT });
    }
    if (!f.shot) {
      if (sp && f.aoe) view.vfx.push({ type: 'whirl', t: 0, max: 0.45, x: X, y: Y - 12 - LIFT, r: Math.max(24, f.aoe * Z), color: '#cfe8ff' });
      if (sp && f.stun) T.forEach(([x, y]) => {
        view.vfx.push({ type: 'quake', t: 0, max: 0.6, x, y, r: 26 + (f.aoe || 0) * Z * 0.6, seed: cosmeticRandom() * 10 });
        spawn(view, 12, x, y, { ang: -Math.PI / 2, spread: 1.2, sp: [40, 120], life: [0.3, 0.6], color: '#b0987a', size: 3, add: false, grav: 300 });
      });
      if (sp && f.exec) T.forEach(([x, y]) => view.vfx.push({ type: 'xslash', t: 0, max: 0.35, x, y: y - 14 - LIFT }));
      if (f.hits > 1) T.forEach(([x, y], i) => view.slashes.push({ x, y: y - 14 - LIFT, dir: f.face, t: -i * 0.05, big: true, color: '#ffe8a8' }));
      if (f.boss && sp) view.vfx.push({ type: 'quake', t: 0, max: 0.7, x: T[0] ? T[0][0] : X, y: T[0] ? T[0][1] : Y, r: 60, seed: 3 });
      return;
    }
    if (f.shot === 'arrow' && f.hits >= 3) {
      // 화살비: 대상들 위로 화살이 쏟아진다
      T.forEach(([x, y]) => { for (let i = 0; i < 4; i++) view.vfx.push({ type: 'fall', t: -rnd(0, 0.25), max: 0.32, x: x + rnd(-10, 10), y: y - 8, color: '#f4f0e0' }); });
    }
    if (f.shot === 'bolt') {
      // 번개: 시전자에서 대상으로, 대상끼리 이어지는 연쇄
      let px0 = X, py0 = Y - 18 - LIFT * 2;
      T.forEach(([x, y]) => { view.vfx.push({ type: 'bolt', t: 0, max: sp ? 0.3 : 0.16, x0: px0, y0: py0, x1: x, y1: y - 16 - LIFT, w: sp ? 3 : 2 }); px0 = x; py0 = y - 16 - LIFT; });
    }
    if (f.shot === 'curse' && sp) T.forEach(([x, y]) => view.vfx.push({ type: 'swirl', t: 0, max: 0.8, x, y: y - 12 - LIFT, r: 18 + (f.aoe || 0) * Z * 0.5, color: '#b47aff' }));
    if (f.boss && sp && (f.shot === 'fire' || f.shot === 'curse')) {
      // 보스의 숨결: 부채꼴로 쏟아지는 불길
      const [tx, ty] = T[0] || [X - 80, Y];
      const by = Y - Math.round((who ? stature(view, who).h : 34) * 0.6);
      const ang = Math.atan2(ty - LIFT - by, tx - X);
      for (let i = 0; i < 40; i++) {
        view.parts.length < 500 && view.parts.push({ x: X, y: by, vx: Math.cos(ang + rnd(-0.35, 0.35)) * rnd(160, 320), vy: Math.sin(ang + rnd(-0.35, 0.35)) * rnd(160, 320),
          life: -rnd(0, 0.3), max: rnd(0.4, 0.7), size: 4, color: f.shot === 'fire' ? (cosmeticRandom() < 0.5 ? '#ff7a2a' : '#ffd84a') : '#c07aff', add: true, grav: 0, rise: 0 });
      }
    }
  }

  // 지형별 분위기 입자
  const AMBIENT = {
    forest: { color: '#d8ff7a', n: 2, glow: true, drift: [-6, 6], fall: [-6, 6], life: 3 },     // 반딧불
    swamp: { color: '#9ab0a0', n: 3, glow: false, drift: [4, 14], fall: [-2, 2], life: 4, size: 4, alpha: 0.25 }, // 안개
    desert: { color: '#e8c088', n: 6, glow: false, drift: [60, 120], fall: [-4, 8], life: 2 },  // 모래바람
    frost: { color: '#ffffff', n: 6, glow: false, drift: [-10, 10], fall: [18, 40], life: 4 },  // 눈
    mountain: { color: '#ff8a3a', n: 4, glow: true, drift: [-8, 8], fall: [-40, -15], life: 3 }, // 불티
    holy: { color: '#fff2a8', n: 3, glow: true, drift: [-4, 4], fall: [-14, -4], life: 3 },     // 빛 알갱이
    plains: { color: '#ffd0e0', n: 2, glow: false, drift: [14, 30], fall: [6, 16], life: 4 },   // 꽃잎
    coast: { color: '#e8f4ff', n: 2, glow: false, drift: [20, 40], fall: [-2, 6], life: 3 },    // 물보라
  };
  function updateAmbient(view, dt) {
    const A = AMBIENT[view.terrain] || AMBIENT.plains;
    if (cosmeticRandom() < A.n * dt * 8 && view.amb.length < 80) {
      view.amb.push({ x: rnd(-20, CW), y: rnd(0, CH), vx: rnd(A.drift[0], A.drift[1]), vy: rnd(A.fall[0], A.fall[1]), life: 0, max: A.life * rnd(0.7, 1.3), ph: rnd(0, 6) });
    }
    view.amb.forEach((p) => { p.life += dt; p.x += p.vx * dt + Math.sin(p.life * 2 + p.ph) * 6 * dt; p.y += p.vy * dt; });
    view.amb = view.amb.filter((p) => p.life < p.max && p.x < CW + 20 && p.y < CH + 20 && p.y > -20);
  }
  function drawAmbient(ctx, view) {
    const A = AMBIENT[view.terrain] || AMBIENT.plains;
    ctx.globalCompositeOperation = A.glow ? 'lighter' : 'source-over';
    view.amb.forEach((p) => {
      const k = p.life / p.max, a = (k < 0.2 ? k / 0.2 : k > 0.8 ? (1 - k) / 0.2 : 1) * (A.alpha || 0.8);
      ctx.globalAlpha = a * (A.glow ? 0.6 + 0.4 * Math.sin(p.life * 6 + p.ph) : 1);
      if (A.glow) ctx.drawImage(glow(A.color, 6), p.x - 6, p.y - 6);
      px(ctx, Math.round(p.x), Math.round(p.y), A.size || 2, A.size || 2, A.color);
    });
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  // 효과 목록 그리기 (빛 번짐 위주)
  // 아군 대장·특별 용병의 몸통 위에서 터지는 큰 빛·고리 효과는 조금 옅게 (타격감은 남기고 인물은 가리지 않게)
  const CAP_DIM = 0.6;
  function capDim(view, x, y) {
    return (view.capBodies || []).some((b) => x > b.x0 - 4 && x < b.x1 + 4 && y > b.y0 - 4 && y < b.y1 + 4) ? CAP_DIM : 1;
  }

  function drawVfx(ctx, view, now) {
    view.vfx.forEach((v) => {
      if (v.t < 0) return;
      const k = v.t / v.max;
      const dim = v.type === 'bolt' ? capDim(view, v.x1, v.y1) : v.x != null ? capDim(view, v.x, v.y) : 1;
      if (v.type === 'ghost') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.max(0, v.a * (1 - k));
        blit(ctx, v.fr, v.x, v.y, v.flip);
      } else if (v.type === 'streak') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.max(0, 1 - k);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(v.x0, v.y0); ctx.lineTo(v.x1, v.y1); ctx.stroke();
        ctx.lineWidth = 8; ctx.globalAlpha *= 0.25; ctx.stroke();
      } else if (v.type === 'whirl') {
        // 회전 베기: 시전자 둘레를 도는 궤적 세 줄
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.max(0, 1 - k) * dim;
        ctx.strokeStyle = v.color;
        for (let i = 0; i < 3; i++) {
          ctx.lineWidth = 4 - i;
          const a0 = k * 9 + (i * Math.PI * 2) / 3;
          ctx.beginPath(); ctx.ellipse(v.x, v.y, v.r - i * 4, (v.r - i * 4) * 0.42, 0, a0, a0 + 2.2); ctx.stroke();
        }
        ctx.drawImage(glow(v.color, 30), v.x - 30, v.y - 30);
      } else if (v.type === 'quake') {
        // 지면 강타: 금 간 땅 + 충격파
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = Math.max(0, 1 - k);
        ctx.strokeStyle = '#1a120c'; ctx.lineWidth = 2;
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2 + v.seed;
          ctx.beginPath(); ctx.moveTo(v.x, v.y);
          let x = v.x, y = v.y;
          for (let j = 1; j <= 3; j++) { x += Math.cos(a + Math.sin(j * 3 + v.seed) * 0.5) * v.r / 3; y += Math.sin(a) * v.r * 0.13; ctx.lineTo(x, y); }
          ctx.stroke();
        }
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#ffd8a0'; ctx.lineWidth = 3;
        const r = v.r * (0.3 + k * 1.3);
        ctx.beginPath(); ctx.ellipse(v.x, v.y, r, r * 0.38, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (v.type === 'xslash') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.max(0, 1 - k) * (dim < 1 ? 0.75 : 1);
        const L = 22 * Math.min(1, k * 4);
        ctx.strokeStyle = '#ff4a6a'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(v.x - L, v.y - L); ctx.lineTo(v.x + L, v.y + L); ctx.moveTo(v.x + L, v.y - L); ctx.lineTo(v.x - L, v.y + L); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.globalAlpha = Math.max(0, 1 - k) * dim;
        ctx.drawImage(glow('#ff4a6a', 26), v.x - 26, v.y - 26);
      } else if (v.type === 'fall') {
        // 하늘에서 떨어지는 화살
        const y = v.y - 120 * (1 - k);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.95;
        ctx.strokeStyle = v.color; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(v.x - 3, y - 16); ctx.lineTo(v.x, y); ctx.stroke();
        if (k > 0.9 && !v.hit) { v.hit = true; spawn(view, 4, v.x, v.y, { sp: [30, 80], life: [0.15, 0.3], color: '#ffffff', size: 2 }); }
      } else if (v.type === 'bolt') {
        // 지그재그 번개
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.max(0, 1 - k) * (Math.floor(now / 40) % 2 ? 1 : 0.7);
        const seg = 7;
        ctx.beginPath(); ctx.moveTo(v.x0, v.y0);
        for (let i = 1; i < seg; i++) {
          const q = i / seg;
          ctx.lineTo(v.x0 + (v.x1 - v.x0) * q + rnd(-8, 8), v.y0 + (v.y1 - v.y0) * q + rnd(-8, 8));
        }
        ctx.lineTo(v.x1, v.y1);
        ctx.strokeStyle = '#7fd6ff'; ctx.lineWidth = v.w + 4; ctx.globalAlpha *= 0.5; ctx.stroke();
        ctx.globalAlpha /= 0.5; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = v.w; ctx.stroke();
        ctx.globalAlpha *= dim;
        ctx.drawImage(glow('#7fd6ff', 16), v.x1 - 16, v.y1 - 16);
      } else if (v.type === 'swirl') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.max(0, 1 - k) * dim;
        for (let i = 0; i < 10; i++) {
          const a = k * 10 + i * 0.63, rr = v.r * (1 - k * 0.6) * (0.4 + (i % 3) * 0.3);
          px(ctx, Math.round(v.x + Math.cos(a) * rr) - 2, Math.round(v.y + Math.sin(a) * rr * 0.6) - 2, 4, 4, v.color);
        }
        ctx.drawImage(glow(v.color, 22), v.x - 22, v.y - 22);
      } else if (v.type === 'pillar') {
        // 치유의 빛기둥
        ctx.globalCompositeOperation = 'lighter';
        const a = k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8;
        ctx.globalAlpha = Math.max(0, a) * 0.8 * (dim < 1 ? 0.8 : 1);
        const g = ctx.createLinearGradient(0, v.y - 90, 0, v.y);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, v.color);
        ctx.fillStyle = g; ctx.fillRect(Math.round(v.x - v.w / 2), Math.round(v.y - 90), v.w, 90);
        ctx.drawImage(glow(v.color, 16), v.x - 16, v.y - 16);
        if (cosmeticRandom() < 0.3) spawn(view, 1, v.x + rnd(-v.w, v.w), v.y, { ang: -Math.PI / 2, spread: 0.2, sp: [40, 80], life: [0.3, 0.6], color: '#e8ffe8', size: 2 });
      } else if (v.type === 'burst') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.max(0, 1 - k) * dim;
        ctx.strokeStyle = v.color; ctx.lineWidth = 3;
        const r = v.r * (0.2 + k);
        ctx.beginPath(); ctx.ellipse(v.x, v.y, r, r * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(v.x, v.y, r * 0.8, r * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (v.type === 'mote') {
        const x = v.x + (v.tx - v.x) * k, y = v.y + (v.ty - v.y) * k - Math.sin(k * Math.PI) * 20;
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.9;
        ctx.drawImage(glow(v.color, 6), x - 6, y - 6);
        px(ctx, Math.round(x) - 1, Math.round(y) - 1, 3, 3, '#ffd0d0');
      }
    });
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  function updateView(view, dt) {
    view.parts.forEach((p) => {
      p.life += dt;
      if (p.life < 0) return;
      p.x += p.vx * dt; p.y += p.vy * dt + p.rise * dt;
      p.vy += p.grav * dt; p.vx *= 0.92; p.vy *= p.grav ? 1 : 0.92;
    });
    view.parts = view.parts.filter((p) => p.life < p.max);
    updateSparks(view, dt);
    view.slashes.forEach((s) => { s.t += dt; });
    view.slashes = view.slashes.filter((s) => s.t < (s.boom ? 0.5 : 0.22));
    view.sigils.forEach((s) => { s.t += dt; });
    view.sigils = view.sigils.filter((s) => s.t < s.max);
    view.vfx.forEach((v) => { v.t += dt; });
    view.vfx = view.vfx.filter((v) => v.t < v.max);
    view.flash = Math.max(0, view.flash - dt);
    updateAmbient(view, dt);
    view.shake = Math.max(0, view.shake - dt * 30);
  }

  function text(ctx, str, x, y, size, color, bold = true) {
    ctx.font = `${bold ? 'bold ' : ''}${size}px Galmuri11, monospace`;
    ctx.lineWidth = Math.max(2, size / 4); ctx.strokeStyle = '#140e18'; ctx.lineJoin = 'round';
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color; ctx.fillText(str, x, y);
  }

  // 칸으로 나뉜 체력바
  function segBar(ctx, x, y, w, ratio, color, segs) {
    px(ctx, x - 1, y - 1, w + 2, 6, '#140e18');
    const sw = (w - (segs - 1)) / segs;
    for (let i = 0; i < segs; i++) {
      const fill = Math.max(0, Math.min(1, ratio * segs - i));
      px(ctx, Math.round(x + i * (sw + 1)), y, Math.round(sw), 4, '#3a2228');
      if (fill > 0) px(ctx, Math.round(x + i * (sw + 1)), y, Math.round(sw * fill), 4, color);
      if (fill > 0) px(ctx, Math.round(x + i * (sw + 1)), y, Math.round(sw * fill), 1, '#ffffff55');
    }
  }

  function brackets(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    const L = 5;
    [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(([bx, by, sx, sy]) => {
      ctx.fillRect(bx - (sx < 0 ? 2 : 0), by - (sy < 0 ? 2 : 0), L * sx, 2);
      ctx.fillRect(bx - (sx < 0 ? 2 : 0), by - (sy < 0 ? 2 : 0), 2, L * sy);
    });
  }

  const groundInk = {
    gate:['#95643a','#ffe3a4','성문'],
    ice:['#417ca1','#a8f3ff','빙판'], brush:['#234d38','#9adb77','수풀'],
    mud:['#584835','#d4b47a','늪'], hill:['#756236','#ffdf84','고지'],
    fire:['#963626','#ff9957','화염'], poison:['#603f73','#e1a5fa','독'], wall:['#303541','#c3ccd3','암벽']
  };
  // 전투 난수와 분리한 높이장. 왼쪽 위에서 비추는 빛과 표면의 기울기로 음영을 만든다.
  const groundTiles = new WeakMap();
  function reliefTile(key,kind,w,h,seed) {
    w=Math.max(1,Math.ceil(w)); h=Math.max(1,Math.ceil(h));
    const cached=groundTiles.get(key);
    if (cached && cached.width===w && cached.height===h) return cached;
    const tile=document.createElement('canvas');
    tile.width=w; tile.height=h;
    const c=tile.getContext('2d'), img=c.createImageData(w,h);
    const rock=kind==='wall', wet=kind==='mud'||kind==='poison', frost=kind==='ice';
    const base=groundInk[kind]?.[0] || ({forest:'#264732',plains:'#556239',desert:'#987044',mountain:'#66554b',
      swamp:'#344544',coast:'#446467',holy:'#756950',frost:'#718aa0'})[kind] || '#53634a';
    const rgb=[1,3,5].map(i=>parseInt(base.slice(i,i+2),16));
    const rand=(x,y)=>{
      let n=Math.imul(x,374761393)+Math.imul(y,668265263)+seed;
      n=Math.imul(n^(n>>>13),1274126177);
      return ((n^(n>>>16))>>>0)/4294967296;
    };
    const mix=(a,b,t)=>a+(b-a)*t*t*(3-2*t);
    function noise(x,y) {
      const i=Math.floor(x),j=Math.floor(y),u=x-i;
      return mix(mix(rand(i,j),rand(i+1,j),u),mix(rand(i,j+1),rand(i+1,j+1),u),y-j);
    }
    const scale=groundInk[kind]?0.56:1.6, heights=new Float32Array(w*h);
    for(let y=0;y<h;y++) for(let x=0;x<w;x++){
      const a=x/scale,b=y/scale;
      let z=noise(a/52,b/39)*0.53+noise(a/17,b/13)*0.27+noise(a/6,b/5)*0.14+rand(x,y)*0.06;
      if (rock || frost) {
        // 불규칙한 돌의 절리와 얼음 균열
        const u=x/17+z*0.28,v=y/13+z*0.22;
        let first=9,second=9;
        for(let i=Math.floor(u)-1;i<=Math.floor(u)+1;i++) for(let j=Math.floor(v)-1;j<=Math.floor(v)+1;j++){
          const d=(u-i-rand(i,j))**2+(v-j-rand(j,i+77))**2;
          if(d<first){second=first;first=d;}else if(d<second)second=d;
        }
        z=rock?z*0.6+Math.min(0.42,(second-first)*2):z+(second-first<0.045?0.33:0);
      }
      heights[y*w+x]=z;
    }
    for(let y=0;y<h;y++) for(let x=0;x<w;x++){
      const i=y*w+x,z=heights[i],edge=Math.min(x,y,w-x-1,h-y-1);
      const slope=2*z-heights[x?i-1:i]-heights[y?i-w:i];
      let light=(z-0.5)*106+slope*(rock?96:52);
      if(wet && z<0.5) light=-25+noise(x/12,y)*19+(z>0.48?28:0);
      if(kind==='fire') light+=Math.max(0,z-0.45)*165;
      if(kind==='hill') light+=24*Math.sin(Math.PI*x/w)*Math.sin(Math.PI*y/h);
      for(let j=0;j<3;j++) img.data[i*4+j]=rgb[j]+light*(kind==='fire'&&j===2?0.28:1);
      img.data[i*4+3]=!groundInk[kind]?255:rock?255:Math.min(229,Math.max(65,100+edge*18+(z-0.5)*230));
    }
    c.putImageData(img,0,0);
    if(wet || kind==='brush') {
      for(let i=0;i<w*h/24;i++){
        const x=rand(i,22)*w,y=rand(i,37)*h;
        c.strokeStyle=i%2?'#c8d78b88':'#122316aa';
        c.beginPath(); c.moveTo(x,y);
        if(wet && heights[Math.floor(y)*w+Math.floor(x)]<0.5) c.lineTo(x+4,y);
        else c.lineTo(x+rand(i,88)*4-2,y-2-rand(i,91)*5);
        c.stroke();
      }
    }
    groundTiles.set(key,tile);
    return tile;
  }
  function drawGround(c,st,sx,sy) {
    if (!st.ground) return;
    c.save();
    for (const z of st.ground.zones) {
      const [base,ink,label] = groundInk[z.kind];
      const x = sx(z.x), y = sy(z.y), w = sx(z.x+z.w)-x, h = sy(z.y+z.h)-y;
      const big = w > z.w, wall = z.kind === 'wall';
      c.save();
      c.beginPath();
      if(z.shape==null) c.rect(x,y,w,h);
      else {
        contour(z).forEach((p,i)=>i?c.lineTo(sx(p.x),sy(p.y)):c.moveTo(sx(p.x),sy(p.y)));
        c.closePath();
      }
      c.clip();
      if (typeof document!=='undefined' && c.drawImage) {
        c.drawImage(reliefTile(z,z.kind,w,h,Math.floor(z.x*173+z.y*37)),x,y,w,h);
      } else { c.fillStyle=base; c.fillRect(x,y,w,h); }
      if(z.fort){
        c.fillStyle='#4a525d';c.fillRect(x,y,w,h);
        const block=big?9:5;
        for(let j=0;j<h/block;j++) for(let i=-1;i<=2;i++){
          const dx=x+(i+(j%2)*0.5)*w/2;
          c.fillStyle=(j+i)%2?'#9398a0':'#7e8691';
          c.fillRect(dx+1,y+j*block+1,w/2-1,block-1);
        }
        c.fillStyle='#333c46';
        for(let i=0;i<h;i+=block*2)c.fillRect(x,y+i,w*0.25,block);
      }
      c.strokeStyle=ink; c.globalAlpha=wall?0.74:0.46;
      c.lineWidth=big?1.5:1; c.stroke();
      if (big && !wall) {
        c.globalAlpha = 1;
        c.font = 'bold 11px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = '#10191cdf'; c.fillRect(x+w/2-15,y+h/2-8,30,16);
        c.fillStyle = ink; c.fillText(label,x+w/2,y+h/2);
      }
      c.restore();
    }
    if(st.volley) {
      const {x,y,t,from,hit}=st.volley, k=min(1,(st.t-t)/0.8);
      c.strokeStyle='#ffb649'; c.fillStyle=hit?'#ff8a3499':'#ff8a3433'; c.lineWidth=2;
      c.beginPath(); c.ellipse(sx(x),sy(y),abs(sx(x+20)-sx(x)),abs(sy(y+20)-sy(y)),0,0,2*Math.PI);
      c.fill(); c.stroke();
      if(!hit){
        c.fillStyle='#432b25'; c.beginPath();
        c.arc(sx(from.x+(x-from.x)*k),sy(from.y+(y-from.y)*k-80*k*(1-k)),5,0,2*Math.PI);
        c.fill(); c.stroke();
      }
    }
    c.restore();
  }

  function draw(ctx, view, st, now, label) {
    const shx = view.shake ? rnd(-view.shake, view.shake) : 0, shy = view.shake ? rnd(-view.shake, view.shake) * 0.6 : 0;
    ctx.save();
    ctx.translate(Math.round(shx), Math.round(shy));
    ctx.drawImage(view.bg, 0, 0);
    drawGround(ctx,st,x=>x,y=>y);

    // 바닥 마법진·고리
    ctx.globalCompositeOperation = 'lighter';
    view.sigils.forEach((s) => {
      const k = s.t / s.max, a = k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8;
      ctx.globalAlpha = Math.max(0, a) * 0.9;
      ctx.strokeStyle = s.color; ctx.lineWidth = 2;
      const r = s.ring ? s.r * (0.4 + k * 0.8) : s.r;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, r, r * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
      if (!s.ring) {
        ctx.beginPath(); ctx.ellipse(s.x, s.y, r * 0.7, r * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
        for (let i = 0; i < 6; i++) {
          const ang = s.t * 3 + (i * Math.PI) / 3;
          ctx.fillStyle = s.color;
          ctx.fillRect(Math.round(s.x + Math.cos(ang) * r * 0.85) - 2, Math.round(s.y + Math.sin(ang) * r * 0.34) - 2, 4, 4);
        }
        ctx.drawImage(glow(s.color, 24), s.x - 24, s.y - 34);
      }
    });
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    // 아군 대장·특별 용병이 노리는 적: 조준 표시 (발밑)
    st.units.forEach((u) => {
      if (!u.alive || u.fled || u.side !== 0 || !u.unique || !u.target || !u.target.alive) return;
      const t = u.target, w = Math.round(stature(view, t).w * 0.9) + 12;
      brackets(ctx, Math.round(t.x * Z + edxOf(view, t) - w / 2), Math.round(t.y * Z - 10), w, 14, '#ff5a7a');
    });

    // 유닛: 쓰러진 유닛 먼저, 그다음 발 위치(y) 순으로 — 아래쪽(앞쪽) 인물이 위에 그려진다
    const sorted = st.units.filter((u) => !u.fled).sort((a, b) => (a.alive - b.alive) || a.y - b.y || a.x - b.x);
    // 대장은 바로 앞(발 위치가 조금 아래)에 겹쳐 선 자기 편 대원보다 나중에 그린다 → 난전에서 대원 머리에 가려지지 않는다
    sorted.filter((u) => u.alive && u.captain).forEach((c) => {
      const i = sorted.indexOf(c);
      let j = -1;
      for (let k = i + 1; k < sorted.length; k++) {
        const o = sorted[k];
        if (o.alive && o.side === c.side && !o.captain && o.y - c.y < 9 && Math.abs(o.x - c.x) < 12) j = k;
      }
      if (j > i) { sorted.splice(i, 1); sorted.splice(j, 0, c); }
    });
    const drawn = []; // 그린 순서대로 몸통 영역 (대장이 가려졌는지 판단)
    for (const u of sorted) {
      const r = rsOf(view, u);
      // 연출 상태 갱신: 근접 공격(앞으로 내딛기)·피격 번쩍임이 새로 시작됐는지
      if (u.lunge > r.prevLunge + 0.01) { triggerAttack(view, u, 'attack', true); r.atkMelee = true; }
      if (u.flash > r.prevFlash + 0.01) r.hitAt = view.clock;
      r.prevLunge = u.lunge; r.prevFlash = u.flash;
      const S = stature(view, u);
      const face = u.face || (u.side === 0 ? 1 : -1);
      gaitUpdate(view, st, u, r, S.h, face);
      if (view.clock - r.atkAt > r.atkDur && aboutToStrike(st, u, r)) {
        if (view.clock - (r.windAt == null ? -9 : r.windAt) > 0.25) r.windStart = view.clock;
        r.windAt = view.clock;
      }
      const fr = pose(view, u);
      const flip = face !== fr.face;
      // 몸의 앞뒤 움직임: 공격(준비 때 뒤로·타격 때 앞으로) + 맞았을 때 밀림
      const kt = r.kickAt != null ? view.clock - r.kickAt : 9;
      const push = face * lungeOf(view, u, r, fr) + (kt >= 0 && kt < 0.18 ? r.kickDir * r.kickPx * (1 - kt / 0.18) : 0);
      const X = Math.round(screenX(view, u, fr, flip, push)), Y = Math.round(u.y * Z);
      if (!u.alive) {
        // 쓰러짐: 잠깐 깜빡인 뒤 땅으로 가라앉으며 사라진다
        const dt = st.t - u.downAt;
        if (!u.puffed) { u.puffed = true; spawn(view, 8, X, Y - 6, { sp: [10, 40], life: [0.4, 0.8], color: '#8a7a70', size: 3, add: false, rise: -20 }); }
        ctx.fillStyle = 'rgba(30,10,10,0.25)';
        ctx.beginPath(); ctx.ellipse(X, Y, Math.max(8, S.w * 0.4), 4, 0, 0, Math.PI * 2); ctx.fill();
        const k = Math.max(0, Math.min(1, (dt - 0.35) / 1.4));
        if (k < 1) {
          ctx.save();
          const fk = fr.k || 1;
          ctx.beginPath(); ctx.rect(X - fr.sw * fk, Y - fr.sh * fk - 40, fr.sw * fk * 2, fr.sh * fk + 42); ctx.clip();
          ctx.globalAlpha = dt < 0.35 ? (Math.floor(dt * 14) % 2 ? 0.35 : 0.95) : 0.85 * (1 - k);
          blit(ctx, fr, X, Y + Math.round(k * S.h * 0.5), flip);
          ctx.restore();
        }
        if (u.doomed && dt > 0.4) { const sk = (typeof Art !== 'undefined' && Art.uiIcon && Art.uiIcon('skull', 16, true)) || Sprites.icon('skull', 2); ctx.drawImage(sk, Math.round(X) - (sk.width >> 1), Y - 14 - (sk.height >> 1)); }   // ui_icons 'skull', 없으면 코드 해골
        continue;
      }
      // 그림자
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.ellipse(X + (flip ? -S.cx : S.cx), Y - 1, Math.max(9, S.w * 0.42), 4 + Math.min(6, S.w / 16), 0, 0, Math.PI * 2); ctx.fill();
      // 강화 오라
      if (buffSum(u, 'atk', st.t) > 0 || buffSum(u, 'def', st.t) > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.35 + 0.15 * Math.sin(now / 120);
        const gc = buffSum(u, 'atk', st.t) > 0 ? '#ff6a4a' : '#5ab8ff';
        const gr = Math.round(Math.max(20, S.h * 0.45));
        ctx.drawImage(glow(gc, gr), X - gr, Y - Math.round(S.h * 0.45) - gr);
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      }
      // 걸음 (walkTf): 걸음 칸이 그려지지 않은 시트는 그림을 바꾸지 않고 몸 전체만 1px 남짓 오르내린다 (주인 11-26), 코드 도트는 뜰 때만 떠오른다
      const tf = walkTf(view, st, u, r, fr, S, X, Y);
      blit(ctx, fr, X, Y, flip, null, tf);
      drawRim(ctx, view, fr, X, Y, flip, tf);
      // 맞은 순간 하얗게 번쩍 (흰 실루엣을 짧게 덧그린다: 연타를 맞아도 계속 하얗지 않게 처음 0.08초만)
      //  (아군 대장·특별 용병은 조금 옅게: 얼굴·갑옷이 하얗게 날아가지 않게)
      if (u.flash > 0.1) {
        ctx.globalAlpha = (0.25 + 0.45 * Math.min(1, (u.flash - 0.1) / 0.08)) * (keepVisible(u) ? 0.7 : 1);
        blit(ctx, fr, X, Y, flip, tinted(fr, '#ffffff'), tf);
        ctx.globalAlpha = 1;
      }
      {
        const bx = X + (flip ? -S.cx : S.cx);
        drawn.push({ u, fr, X, Y, flip, tf, x0: bx - S.w * 0.42, x1: bx + S.w * 0.42, y0: Y - S.h + 2, y1: Y - 2 });
      }
      const top = Y - S.h;
      // 부대 깃발: 대장 등 뒤
      if (u.captain) {
        const acc = u.g.side === 0 ? '#f2c94c' : '#1b1420';
        const fl = (Sprites.flagArt && Sprites.flagArt(u.g.color, acc, 1, false)) || Sprites.flag(u.g.color, acc, 2); // 깃발 틀 그림 (G75) 16×20
        const fx = face > 0 ? X - Math.round(S.w * 0.5) - 10 : X + Math.round(S.w * 0.5) - 4;
        ctx.drawImage(fl, fx, Math.max(2, top - 4));
      }
      // 기절 별
      if (u.stunUntil > st.t) {
        for (let i = 0; i < 3; i++) {
          const ang = now / 160 + (i * Math.PI * 2) / 3;
          px(ctx, Math.round(X + Math.cos(ang) * 11) - 2, Math.round(top + 2 + Math.sin(ang) * 3) - 2, 4, 4, '#ffe066');
        }
      }
      // 거미줄에 걸림: 몸통에 들러붙은 거미줄 (남은 시간이 0.4초 아래면 옅어진다)
      if (u.slowUntil > st.t) drawWebOn(ctx, X, Y - Math.round(S.h * 0.45), S.h, u.slowUntil - st.t, u.webSeed || (u.webSeed = 1 + Math.floor(cosmeticRandom() * 7)));
      if (u.g.routed && Math.floor(now / 250) % 2) text(ctx, '!', X, top - 2, 14, '#ffffff');
    }
    // 큰 괴물(1.5배 우두머리·거대 괴물·보스)의 몸이 먼저(뒤쪽에) 그린 아군 단원을 덮으면, 그 괴물 몸 자리 안에서만 단원을 반투명하게
    // 덧그린다 — 괴물이 그 자리만 살짝 비쳐 보이는 셈. 난전에서 단원이 이름표만 남지 않게. (대장·특별 용병은 아래 윤곽선이 맡는다)
    // 켜고 끌 때는 연출 시계로 0.2초 동안 서서히 (깜빡이지 않게)
    drawn.forEach((d, i) => {
      if (d.u.side !== 0 || keepVisible(d.u)) return;
      const r = rsOf(view, d.u), area = (d.x1 - d.x0) * (d.y1 - d.y0);
      const clips = [];
      let cover = 0;
      for (let k = i + 1; k < drawn.length; k++) {
        const o = drawn[k];
        if (o.u.side === 0 || !(o.u.bigMon || o.u.boss || (o.fr.k || 1) > 1)) continue;
        const w = Math.min(d.x1, o.x1) - Math.max(d.x0, o.x0), h = Math.min(d.y1, o.y1) - Math.max(d.y0, o.y0);
        if (w > 0 && h > 0) { cover += w * h; clips.push([o.x0, o.y0, o.x1 - o.x0, o.y1 - o.y0]); }
      }
      const want = cover >= area * 0.2 ? 1 : 0;
      const step = Math.max(0, view.clock - (r.seeAt == null ? view.clock : r.seeAt)) / 0.2;
      r.seeAt = view.clock;
      r.see = want > (r.see || 0) ? Math.min(want, (r.see || 0) + step) : Math.max(want, (r.see || 0) - step);
      if (clips.length) r.seeClips = clips;
      if (r.see <= 0.01 || !r.seeClips) return;
      ctx.save();
      ctx.beginPath();
      r.seeClips.forEach((c) => ctx.rect(...c));
      ctx.clip();
      ctx.globalAlpha = 0.55 * r.see;
      blit(ctx, d.fr, d.X, d.Y, d.flip, null, d.tf);
      ctx.globalAlpha = 1;
      ctx.restore();
    });
    view.capBodies = drawn.filter((d) => keepVisible(d.u)).map((d) => ({ u: d.u, x0: d.x0, x1: d.x1, y0: d.y0, y1: d.y1 }));
    // 그래도 앞쪽 인물에 몸이 꽤 가려진 아군 대장·특별 용병: 윤곽선과 옅은 몸을 그 위에 덧그려 자리를 알린다
    drawn.forEach((d, i) => {
      if (!keepVisible(d.u)) return;
      const area = (d.x1 - d.x0) * (d.y1 - d.y0);
      let cover = 0;
      for (let k = i + 1; k < drawn.length; k++) {
        const o = drawn[k];
        const w = Math.min(d.x1, o.x1) - Math.max(d.x0, o.x0), h = Math.min(d.y1, o.y1) - Math.max(d.y0, o.y0);
        if (w > 0 && h > 0) cover += w * h;
      }
      // 켜고 끌 때 깜빡이지 않게 연출 시계로 0.15초 동안 서서히 (타격 멈춤 동안은 그대로)
      const r = rsOf(view, d.u), want = cover >= area * 0.12 ? 1 : 0;
      const step = Math.max(0, view.clock - (r.occAt || view.clock)) / 0.15;
      r.occAt = view.clock;
      r.occ = want > (r.occ || 0) ? Math.min(want, (r.occ || 0) + step) : Math.max(want, (r.occ || 0) - step);
      if (r.occ <= 0.01) return;
      ctx.globalAlpha = 0.24 * r.occ;
      blit(ctx, d.fr, d.X, d.Y, d.flip, null, d.tf);
      ctx.globalAlpha = 0.8 * r.occ;
      blit(ctx, d.fr, d.X, d.Y, d.flip, edgeOf(d.fr, d.u.side === 0 ? '#ffe27a' : '#ff8a8a', 'ring'), d.tf);
      ctx.globalAlpha = 1;
    });

    // 투사체 (빛 번짐)
    ctx.globalCompositeOperation = 'lighter';
    st.shots.forEach((s) => {
      let X = s.x * Z, Y = s.y * Z - LIFT;
      const col = SHOT_COLOR[s.kind] || '#ffffff';
      if (s.meteor) {
        // 메테오: 실제 궤적은 수평이지만 하늘에서 떨어지듯 그린다
        const d0 = Math.hypot(s.to.x - s.sx, s.to.y - 9 - s.sy) || 1, d1 = Math.hypot(s.to.x - s.x, s.to.y - 9 - s.y);
        const k = 1 - d1 / d0;
        X = s.to.x * Z + 60 * (1 - k); Y = (s.to.y - 9) * Z - LIFT - 200 * (1 - k);
        const r = 26;
        ctx.globalAlpha = 1; ctx.drawImage(glow('#ff7a2a', r), X - r, Y - r);
        ctx.drawImage(glow('#ffe08a', 12), X - 12, Y - 12);
        spawn(view, 2, X, Y, { ang: -Math.PI / 3, spread: 0.4, sp: [30, 80], life: [0.2, 0.5], color: '#ff9a3a', size: 3 });
        return;
      }
      const tx = s.to.x * Z, ty = (s.to.y - 9) * Z - LIFT, d = Math.hypot(tx - X, ty - Y) || 1;
      const dx = (tx - X) / d, dy = (ty - Y) / d;
      if (s.kind === 'web') {
        drawWebShot(ctx, s, X, Y, dx, dy);
        return;
      }
      if (s.kind === 'arrow' || s.kind === 'dagger') {
        ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.globalAlpha = 0.9;
        ctx.beginPath(); ctx.moveTo(X - dx * 12, Y - dy * 12); ctx.lineTo(X, Y); ctx.stroke();
        ctx.globalAlpha = 0.4; ctx.beginPath(); ctx.moveTo(X - dx * 26, Y - dy * 26); ctx.lineTo(X - dx * 12, Y - dy * 12); ctx.stroke();
      } else {
        const r = s.kind === 'fire' ? 14 : 11;
        ctx.globalAlpha = 0.9; ctx.drawImage(glow(col, r), X - r, Y - r);
        ctx.globalAlpha = 0.5; ctx.drawImage(glow(col, r), X - dx * 10 - r, Y - dy * 10 - r);
        px(ctx, Math.round(X) - 2, Math.round(Y) - 2, 4, 4, '#ffffff');
        if (cosmeticRandom() < 0.5) spawn(view, 1, X, Y, { sp: [5, 30], life: [0.15, 0.3], color: col, size: 2 });
      }
    });
    ctx.globalAlpha = 1;

    // 베기 궤적·폭발
    view.slashes.forEach((s) => {
      if (s.t < 0) return;
      if (s.boom) {
        const k = s.t / 0.5, dim = capDim(view, s.x, s.y);
        // 은은한 빛은 남기되 옅게 — 폭발의 모양은 도트 폭발(drawBurst)이 맡는다
        ctx.globalAlpha = Math.max(0, 1 - k) * dim * 0.5;
        const r = Math.round(s.r * (0.5 + k * 1.2) + 10);
        ctx.drawImage(glow(s.color, r), s.x - r, s.y - r);
        ctx.globalAlpha = dim;
        drawBurst(ctx, s, r);
      } else if (s.dash) {
        ctx.globalAlpha = Math.max(0, 1 - s.t / 0.22);
        px(ctx, Math.round(s.x) - 30, Math.round(s.y), 60, 2, '#ffffff');
        px(ctx, Math.round(s.x) - 20, Math.round(s.y) - 6, 40, 1, '#ffffff');
      } else if (s.style === 'thrust') {
        drawThrust(ctx, s);
      } else if (s.style === 'smash') {
        drawSmash(ctx, s);
      } else {
        drawSmear(ctx, s);
      }
    });
    ctx.globalAlpha = 1;

    drawVfx(ctx, view, now);

    drawSparks(ctx, view);

    // 입자
    view.parts.forEach((p) => {
      if (p.life < 0) return;
      const a = 1 - p.life / p.max;
      ctx.globalCompositeOperation = p.add ? 'lighter' : 'source-over';
      ctx.globalAlpha = Math.max(0, a);
      px(ctx, Math.round(p.x), Math.round(p.y), p.size, p.size, p.color);
    });
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    // 분위기 입자, 앞쪽 수풀
    drawAmbient(ctx, view);
    if (view.fg) ctx.drawImage(view.fg, 0, 0);

    // 체력바·이름표
    //  - 아군 대장·특별 용병의 몸통 위에는 다른 유닛의 체력바·이름표를 놓지 않는다 (옆으로 비키고, 자리가 없으면 감춘다)
    //  - 대장의 체력바·이름표는 맨 나중에 (맨 위에) 그린다
    ctx.textAlign = 'center';
    ctx.font = '11px Galmuri11, monospace';
    const live = st.units.filter((u) => u.alive && !u.fled).sort((a, b) => b.y - a.y);
    const bodies = drawn.filter((d) => keepVisible(d.u)).map((d) => ({ u: d.u, x0: d.x0 - 2, x1: d.x1 + 2, y0: d.y0 + 2, y1: d.y1 - 4 }));
    const onBody = (u, x, y, w, h) => bodies.some((b) => b.u !== u && x < b.x1 && x + w > b.x0 && y < b.y1 && y + h > b.y0);
    const tags = [];
    const bars = []; // 칸 체력바 자리 (다른 유닛의 이름표가 덮지 않게)
    // loose: 일반 단원의 체력바는 무시하고 이름표·대장 체력바만 본다 (빈자리가 없을 때 두 번째로 찾는 기준)
    const tagHit = (u, x, y, w, loose) => tags.some((t) => x < t.x + t.w && x + w > t.x && y < t.y + 15 && y + 15 > t.y) ||
      bars.some((b) => b.u !== u && (!loose || keepVisible(b.u)) && x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + 14 > b.y);
    // 대장 몸통을 피하는 가로 비킴 (없으면 null)
    const dodge = (u, x, y, w, h, max) => {
      for (let d = 0; d <= max; d += 4) {
        if (!onBody(u, x + d, y, w, h)) return d;
        if (d && !onBody(u, x - d, y, w, h)) return -d;
      }
      return null;
    };
    // 이름표는 자기 유닛 머리 위에 붙어 있어야 한다: 제자리 → 한 칸 살짝 위 → 옆으로 조금씩 (체력바처럼).
    // 빈자리가 없으면 다른 단원의 체력바는 덮어도 되는 것으로 보고 한 번 더 찾는다. 그래도 대장 몸통·이름표와 겹치면
    // 일반 단원의 이름표는 그동안 감춘다 (대장 이름표는 제자리에 그대로 그린다).
    const TAG_UP = 8, TAG_SIDE = 20;
    const tagOf = (u, X, top) => {
      const name = u.named || '';
      const tw = Math.ceil(ctx.measureText(name).width) + 8, key = keepVisible(u), y0 = top - 24;
      const free = (dx, dy, loose) => !tagHit(u, X + dx - tw / 2, y0 + dy, tw, loose) && (key || !onBody(u, X + dx - tw / 2, y0 + dy, tw, 14));
      let at = null;
      for (const loose of [false, true]) {
        for (let d = 0; d <= TAG_SIDE && !at; d += 4) {
          for (const [dx, dy] of d ? [[d, 0], [-d, 0], [d, -TAG_UP], [-d, -TAG_UP]] : [[0, 0], [0, -TAG_UP]]) {
            if (free(dx, dy, loose)) { at = [dx, dy]; break; }
          }
        }
        if (at) break;
      }
      if (!at) { if (!key) return null; at = [0, 0]; }
      const t = { u, x: X + at[0] - tw / 2, y: y0 + at[1], w: tw, name, X: X + at[0], unique: u.unique };
      tags.push(t);
      return t;
    };
    const drawTag = (t) => {
      px(ctx, t.x, t.y, t.w, 14, t.unique ? '#2a3a7a' : '#2a2a3a');
      px(ctx, t.x, t.y, t.w, 1, '#8aa0ff');
      ctx.fillStyle = '#ffffff'; ctx.fillText(t.name, t.X, t.y + 11);
    };
    const geo = (u) => ({ X: Math.round(u.x * Z + edxOf(view, u)), top: Math.round(u.y * Z - stature(view, u).h) - 2, color: u.side === 0 ? '#7ee07e' : '#ff6a6a' });
    const barW = (u) => (u.boss ? 60 : 32);
    // 대장 체력바·이름표 자리를 먼저 잡아 둔다 (다른 이름표가 그 자리를 피한다)
    live.forEach((u) => { if (keepVisible(u)) { const { X, top } = geo(u); bars.push({ u, x: X - barW(u) / 2 - 1, y: top - 9, w: barW(u) + 2, h: 6 }); } });
    const keyTags = live.filter((u) => keepVisible(u) && u.side === 0 && (u.unique || u.named)).map((u) => { const g = geo(u); return tagOf(u, g.X, g.top); });
    // 일반 단원·적 부대장의 체력바와 이름표: 이미 자리 잡은 체력바·이름표(대장 것 먼저)와 겹치면 그동안 서서히 감춘다.
    // 난전에서 이름표·체력바가 한 덩어리로 쌓이지 않게. 지난 그리기에 보이던 것이 자리를 지키고(먼저 자리를 잡는다),
    // 한 번 감춘 것은 0.35초 동안 감춘 채로 둔다 — 두 유닛이 비슷한 자리를 오가도 깜빡이지 않는다.
    const shown = bars.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h })).concat(keyTags.filter(Boolean).map((t) => ({ x: t.x, y: t.y, w: t.w, h: 14 })));
    const clash = (x, y, w, h) => shown.some((b) => x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + h > b.y);
    const labOf = (u, kind) => { const r = rsOf(view, u); r.lab = r.lab || {}; return r.lab[kind] || (r.lab[kind] = { a: 0, want: 1, at: view.clock, hold: -1 }); };
    const fadeLab = (L, want) => {
      if (!want && L.want) L.hold = view.clock + 0.35;
      if (want && view.clock < L.hold) want = 0;
      const dt = Math.max(0, view.clock - L.at);
      L.at = view.clock; L.want = want;
      L.a = Math.max(0, Math.min(1, L.a + Math.max(-dt / 0.18, Math.min(dt / 0.18, want - L.a))));
      return L.a;
    };
    const order = (kind, rank) => (a, b) => labOf(b, kind).want - labOf(a, kind).want || rank(b) - rank(a) || st.units.indexOf(a) - st.units.indexOf(b);
    // 1) 적 부대장·우두머리·이름 있는 병사 (대장이 아닌 쪽): 체력바 → 이름표
    const mid = [];
    live.filter((u) => !keepVisible(u) && (u.captain || u.named || u.boss)).sort(order('bar', (u) => (u.boss ? 2 : u.captain ? 1 : 0))).forEach((u) => {
      const { X, top, color } = geo(u);
      const w = barW(u), L = labOf(u, 'bar');
      const d = dodge(u, X - w / 2, top - 8, w, 6, 24);
      const ok = d != null && !clash(X + d - w / 2 - 1, top - 9, w + 2, 6);
      if (ok) { L.dx = d; bars.push({ u, x: X + d - w / 2 - 1, y: top - 9, w: w + 2, h: 6 }); shown.push(bars[bars.length - 1]); }
      const a = fadeLab(L, ok ? 1 : 0);
      if (a > 0.02 && L.dx != null) mid.push({ u, X: X + L.dx, top, color, w, a });
    });
    mid.forEach((m) => { ctx.globalAlpha = m.a; segBar(ctx, m.X - m.w / 2, m.top - 8, m.w, m.u.hp / m.u.maxHp, m.color, m.u.boss ? 10 : 5); });
    ctx.globalAlpha = 1;
    live.filter((u) => !keepVisible(u) && u.side === 0 && u.named).sort(order('tag', () => 0)).forEach((u) => {
      const { X, top } = geo(u), L = labOf(u, 'tag');
      const t = tagOf(u, X + (u.captain || u.named || u.boss ? labOf(u, 'bar').dx || 0 : 0), top);
      const ok = !!t && !clash(t.x, t.y, t.w, 14);
      if (ok) { L.t = { dx: t.x - X, dy: t.y - top, w: t.w, name: t.name, unique: t.unique }; shown.push({ x: t.x, y: t.y, w: t.w, h: 14 }); }
      const a = fadeLab(L, ok ? 1 : 0);
      if (a > 0.02 && L.t) {
        ctx.globalAlpha = a;
        drawTag({ x: X + L.t.dx, y: top + L.t.dy, w: L.t.w, name: L.t.name, X: X + L.t.dx + L.t.w / 2, unique: L.t.unique });
        ctx.globalAlpha = 1;
      }
    });
    // 2) 일반 병사의 작은 체력바 (맞은 병사만)
    live.filter((u) => !(u.captain || u.named || u.boss || keepVisible(u) || u.hp >= u.maxHp)).sort(order('bar', () => 0)).forEach((u) => {
      const { X, top, color } = geo(u), L = labOf(u, 'bar');
      const d = dodge(u, X - 12, top - 5, 24, 4, 20);
      const ok = d != null && !clash(X + d - 12, top - 5, 24, 4);
      if (ok) { L.dx = d; shown.push({ x: X + d - 12, y: top - 5, w: 24, h: 4 }); }
      const a = fadeLab(L, ok ? 1 : 0);
      if (a <= 0.02 || L.dx == null) return;
      ctx.globalAlpha = a;
      px(ctx, X + L.dx - 12, top - 5, 24, 4, '#140e18');
      px(ctx, X + L.dx - 11, top - 4, Math.max(0, Math.round(22 * (u.hp / u.maxHp))), 2, color);
      ctx.globalAlpha = 1;
    });
    // 3) 아군 대장·특별 용병: 맨 위에
    live.forEach((u) => {
      if (!keepVisible(u)) return;
      const { X, top, color } = geo(u);
      const w = barW(u);
      segBar(ctx, X - w / 2, top - 8, w, u.hp / u.maxHp, color, u.boss ? 10 : 5);
    });
    keyTags.forEach((t) => { if (t) drawTag(t); });

    // 글자(피해 숫자·스킬 이름)가 다른 아군 대장·특별 용병의 몸통이나 이름표에 얹히면 옆이나 위로 비킨다.
    // 비킨 거리는 f 에 기억해 두고, 그 자리가 다시 막힐 때만 새로 찾는다 (글자가 흔들리지 않게).
    const marks = bodies.concat(tags.map((t) => ({ u: t.u, x0: t.x, x1: t.x + t.w, y0: t.y, y1: t.y + 14 })));
    const bodyAt = (who, x, y, w, h) => marks.find((b) => b.u !== who && x < b.x1 && x + w > b.x0 && y < b.y1 && y + h > b.y0);
    const avoid = (f, who, x, y, w, h) => {
      if (f.ax != null && !bodyAt(who, x + f.ax, y + f.ay, w, h)) return;
      let ax = 0, ay = 0;
      for (let i = 0; i < 3; i++) {
        const b = bodyAt(who, x + ax, y + ay, w, h);
        if (!b) break;
        const side = x + ax + w / 2 < (b.x0 + b.x1) / 2 ? b.x0 - (x + ax + w) - 2 : b.x1 - (x + ax) + 2;
        const up = b.y0 - (y + ay + h) - 2;
        if (Math.abs(side) <= Math.abs(up)) ax += side; else ay += up;
      }
      f.ax = ax; f.ay = ay;
    };
    const textW = (str, size) => { ctx.font = `bold ${size}px Galmuri11, monospace`; return Math.ceil(ctx.measureText(str).width) + 4; };
    // 피해 숫자·스킬 이름·치유
    st.fx.forEach((f) => {
      const X = f.x * Z + edxOf(view, f.who);
      // 글자는 그 유닛 그림의 머리 위 쪽에 (ingest 에서 기억한 키 기준)
      const head = f.foot != null ? f.foot - f.tall : f.y * Z;
      const Y = f.kind === 'pop' ? head + 26 : f.kind === 'heal' ? head + 18 : f.kind === 'label' ? head - 30 : f.y * Z;
      if (f.kind === 'pop') {
        if (!(f.crit || f.ally && f.named || f.mine)) return; // 화면이 어지럽지 않게
        if (f.merged) return;
        if (f.jx == null) {
          // 난전에서 숫자가 쌓이지 않게: 같은 유닛이 방금 맞아 아직 떠 있는 숫자가 있으면 그 숫자에 더하고(합친 피해),
          // 가까운 무리(가로 44px·세로 30px 안)에 이미 떠 있는 숫자 위로 한 줄씩 올려 놓는다. 세 줄이 차면 치명타만 네 번째 줄에.
          const fresh = st.fx.filter((o) => o !== f && o.kind === 'pop' && o.jx != null && !o.merged && o.t < 0.45);
          const twin = f.who && !f.miss && fresh.find((o) => o.who === f.who && o.ally === f.ally && !o.miss);   // 회피·빗나감 글자는 숫자와 합치지 않는다
          if (twin) { twin.sum = (twin.sum != null ? twin.sum : +twin.text) + +f.text; twin.big = twin.big || f.crit; f.merged = true; return; }
          const near = fresh.filter((o) => Math.abs(o.x - f.x) * Z < 44 && Math.abs(o.y - f.y) * Z < 30);
          let lane = 0;
          while (lane < 3 && near.some((o) => (o.lane || 0) === lane)) lane++;
          if (lane >= 3 && !f.crit) { f.merged = true; return; }
          f.lane = lane;
          f.jx = rnd(-14, 14) * (near.length ? 0.4 : 1); f.jy = rnd(-6, 6) - lane * 15;
          // 대장이 맞은 숫자: 가슴 대신 등 뒤 옆으로 (몸 너비의 절반 + 여유)
          if (f.capW) { f.jx = -f.capFace * (f.capW * 0.5 + rnd(6, 14)); f.jy = rnd(-14, -4) - lane * 15; }
        }
        const up = Math.min(1, f.t * 5), str = f.sum != null ? String(Math.round(f.sum)) : f.text, big = f.crit || f.big;
        const y = Y - 6 - up * 10 - f.t * 14 + f.jy, size = big ? 20 : 15;
        if (marks.length) { const w = textW(str, size); avoid(f, f.who, X + f.jx - w / 2, y - size + 2, w, size); }
        ctx.globalAlpha = f.t > 0.5 ? Math.max(0, 1 - (f.t - 0.5) * 5) : 1;
        text(ctx, str, X + f.jx + (f.ax || 0), y + (f.ay || 0), size, f.ally ? '#ff7a96' : big ? '#ffd84a' : '#ffffff');
        ctx.globalAlpha = 1;
      } else if (f.kind === 'heal' && f.named) {
        ctx.globalAlpha = Math.max(0, 1 - f.t * 1.4);
        text(ctx, '+', X + (f.capW ? f.capFace * (f.capW * 0.5 + 6) : 0), Y - f.t * 30, 16, '#8cff8c');
        ctx.globalAlpha = 1;
      } else if (f.kind === 'label') {
        const y = Math.round(Y - f.t * 16);
        if (marks.length) { const w = textW(f.text, 14); avoid(f, f.who, X - w / 2, y - 12, w, 15); }
        ctx.globalAlpha = f.t > 0.9 ? Math.max(0, 1 - (f.t - 0.9) * 3.3) : 1;
        text(ctx, f.text, X + (f.ax || 0), y + (f.ay || 0), 14, f.side === 0 ? '#ffe066' : '#ffb0b0');
        ctx.globalAlpha = 1;
      }
    });
    ctx.restore();

    // 가장자리 어둡게 (비네트)
    if (!view.vignette) {
      const v = document.createElement('canvas'); v.width = CW; v.height = CH;
      const vc = v.getContext('2d');
      const g = vc.createRadialGradient(CW / 2, CH / 2, CH * 0.35, CW / 2, CH / 2, CW * 0.62);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(10,4,16,0.55)');
      vc.fillStyle = g; vc.fillRect(0, 0, CW, CH);
      view.vignette = v;
    }
    ctx.drawImage(view.vignette, 0, 0);
    // 큰 기술의 섬광
    if (view.flash > 0) {
      ctx.globalCompositeOperation = 'lighter';
      // 밝은 지형(설원·성역)에서는 하얗게 날아가지 않게 약하게
      ctx.globalAlpha = Math.min(view.terrain === 'frost' || view.terrain === 'holy' ? 0.08 : 0.18, view.flash * 1.4);
      ctx.fillStyle = view.flashColor; ctx.fillRect(0, 0, CW, CH);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }

    // MOR: 사기 규칙 전투 — 그림 보기에도 위 가운데에 작은 사기 막대 (기호 보기 머리띠와 같은 값·색: 아군 파랑 왼쪽, 적 빨강 오른쪽, 20 이하 주황 숫자,
    //  무너진 편은 회색, 적이 모두 겁 없는 무리면 아군 사기만 0~100 에 「겁 없음」). 숫자는 막대 밖 양 끝의 불투명 칸, 아래 글은 Morale.caption
    //  (흔들림·바닥…·버텨 냄·후퇴/패주를 글자로, 고비 글은 벽시계로 붙잡는다 — D38). 보이기만
    if (st.mor) {
      // 좁은 화면(캔버스가 480 css px 미만 — 휴대폰): 숫자 12px·아래 글 10px 이 390 에서 약 6 css px 라 읽히지 않았다 — k 배로 키운다 (보이기만)
      const k = (ctx.canvas.clientWidth || CW) < 480 ? 1.6 : 1;
      const S = st.mor, P = S.P, solo = !S.pool[1], bw = 200, bh = Math.round(8 * k), bx = CW / 2 - bw / 2, by = 8, W = Stats.MOR.WAVER;
      ctx.fillStyle = 'rgba(12,16,20,0.85)'; ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
      const ka = solo ? Math.max(0, Math.min(1, P[0] / 100)) : P[0] + P[1] > 0 ? P[0] / (P[0] + P[1]) : 0.5, w0 = Math.round(bw * ka);
      ctx.fillStyle = S.gone[0] ? '#3a4049' : '#4f9cf0'; ctx.fillRect(bx, by, w0, bh);
      ctx.fillStyle = solo ? '#1c232b' : S.gone[1] ? '#3a4049' : '#ef5b4c'; ctx.fillRect(bx + w0, by, bw - w0, bh);
      ctx.fillStyle = solo ? '#ffb340' : '#ffffff'; ctx.fillRect(bx + Math.round(solo ? bw * W / 100 : bw / 2) - 1, by - 2, 2, bh + 4);
      const box = (x, w, str, col, edge) => { ctx.fillStyle = '#0d1216'; ctx.fillRect(x, by - 3, w, bh + 6); ctx.strokeStyle = edge; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, by - 2.5, w - 1, bh + 5); ctx.textAlign = 'center'; text(ctx, str, x + w / 2, by + bh + (k > 1 ? 1 : 0), Math.round(12 * k), col); };
      const nw = Math.round(30 * k);
      box(bx - nw - 4, nw, `${Morale.num(P[0])}`, S.gone[0] ? '#9aa3ad' : P[0] <= W ? '#ffb340' : '#b4d8ff', S.gone[0] ? '#3a4049' : '#4f9cf0');
      box(bx + bw + 4, solo ? Math.round(50 * k) : nw, solo ? '겁 없음' : `${Morale.num(P[1])}`, S.gone[1] ? '#9aa3ad' : !solo && P[1] <= W ? '#ffb340' : '#ffb8ad', S.gone[1] ? '#3a4049' : '#ef5b4c');
      const cap = Morale.caption(st, view.morMemo || (view.morMemo = {}), now, !st.over && !st.end);
      const on = !cap.blink || Math.floor(now / 330) % 2 === 0;
      ctx.textAlign = 'center'; text(ctx, cap.text, CW / 2, by + bh + Math.round(14 * k), Math.round(10 * k), cap.crit && on ? '#ffb340' : 'rgba(244,241,234,0.75)');
    }
    if (label) {
      ctx.textAlign = 'center';
      text(ctx, label.text, CW / 2, 108, 40, label.good ? '#ffd84a' : '#ff6a6a');
    }
  }

  // 부대 현황판 (HTML)
  // L21: 이름 칸은 보이는 이름 한 줄 (css .troop-label 최대 110px, 넘치면 기본 이름만 말줄임 — 번호 「N대」는 늘 보인다. 360 이하는 기본 이름 두 줄까지). 원문·명소·간부 명단은 title (터치는 TapTip 으로 탭해 읽음),
  //  수습 인원·명소·간부 명단은 이름 뒤 작은 글 (.troop-extra — 좁으면 다음 줄로)
  function rosterRow(g, L, trainees, kingNames = []) {
    const row = document.createElement('div');
    row.className = 'troop';
    const sw = document.createElement('span'); sw.className = 'troop-sw'; sw.style.background = g.color;
    const nm = document.createElement('span'); nm.className = 'troop-name';
    // 번호(「2대」)는 말줄임 밖 따로 칸 (.troop-no — 줄지 않는다): 좁은 화면에서 기본 이름이 잘려도 같은 이름 둘을 가른다 (검수 12-10: 320 에서 「붉은 돛 선원…」 둘)
    const lab = document.createElement('span'); lab.className = 'troop-label';
    const base = document.createElement('span'); base.className = 'troop-base'; base.textContent = L.no ? L.base : L.label;
    lab.append(base);
    if (L.no) { const no = document.createElement('span'); no.className = 'troop-no'; no.textContent = ` ${L.no}`; lab.append(no); }   // 번호 앞 칸은 글(textContent·복사)에만 — 칸 첫머리라 화면에서는 접히고 사이는 css margin
    nm.append(lab);
    const extra = [L.detail, kingNames.length ? kingNames.join('·') : '', trainees ? `${g.units.length - trainees} + 수습 ${trainees}` : ''].filter(Boolean);
    if (extra.length) { const x = document.createElement('span'); x.className = 'troop-extra'; x.textContent = `(${extra.join(' · ')})`; nm.append(x); }
    // L21: 말줄임으로 잘릴 수 있으니 원래 이름은 늘 title 에 (사용자 용병단 이름도 — 터치는 TapTip 으로 보인다)
    const tip = [L.full || L.label, kingNames.length ? `간부: ${kingNames.join('·')}` : ''].filter(Boolean).join(' · ');
    if (tip) nm.title = tip;
    const bar = document.createElement('span'); bar.className = 'troop-bar';
    const fill = document.createElement('i'); bar.append(fill);
    const cnt = document.createElement('span'); cnt.className = 'troop-cnt';
    row.append(sw, nm, bar, cnt);
    if (g.player) row.classList.add('mine');
    return { row, fill, cnt, nm, sw };
  }

  // ───────── L21: 전장 부대 이름 (표시 전용 — docs/agents/reports/data/L21-unit-names.md 「추천 규칙」) ─────────
  // 현황판·기호 보기·결과 전환점·소식 줄이 이 해석기 하나를 쓴다. 원문 g.name·저장·해시·엔진 소식 글(st.events)은 그대로 — 보일 때만 바꾼다.
  //  1) 세력 병사 부대 (js/muster.js·plan 의 「약칭 + 부대명」 또는 「약칭 + 부대명 + N대」 꼴과 글자 그대로 같은, 플레이어 용병단이 아닌 무리만):
  //     약칭을 떼고 부대명만 (소속은 현황판 머리 「적 (세력)」·색 칸·기호 보기의 세력 문장이 보인다). 데이터가 붙인 「N대」는 떼고 2) 에서 다시 센다
  //  2) 같은 편에 같은 기본 이름이 둘 이상이면 나온 순서대로 「이름 N대」, 하나면 번호 없음 (전투 시작의 편 기준 — 배신·패주 뒤에도 같은 이름).
  //     사용자 이름(직속·외부 용병단)·보스·간부·「[역할] 이름」은 잘라 내지 않고, 겹칠 때 번호만 붙인다
  //  3) 명소 원군의 괄호(명소 이름)는 detail (현황판 줄 끝 작은 글), 봉인의 속삭임 영웅 부대 「…이름의 부대 (약칭)」는 「이름의 부대」 (원문은 title)
  //  → Map(무리 → { label, full: 원문, detail })
  function unitLabels(groups) {
    const out = new Map(), facs = typeof FACTIONS !== 'undefined' ? Object.keys(FACTIONS).filter((f) => FACTIONS[f].short && FACTIONS[f].unitName) : [];
    const shorts = new Set(facs.map((f) => FACTIONS[f].short));
    const baseOf = (g) => {
      const full = g.name || '';
      if (g.player) return { base: full, detail: '' };
      for (const f of facs) {
        const head = `${FACTIONS[f].short} ${FACTIONS[f].unitName}`;
        if (full === head || (full.startsWith(`${head} `) && /^\d+대$/.test(full.slice(head.length + 1)))) return { base: FACTIONS[f].unitName, detail: '' };
      }
      const hero = /^(.+)의 부대 \(([^()]+)\)$/.exec(full);
      if (hero && (g.tbHero || shorts.has(hero[2]))) { const w = hero[1].split(/\s+/); return { base: `${w[w.length - 1]}의 부대`, detail: '' }; }
      const lm = g.landmark ? /^(.+) \(([^()]+)\)$/.exec(full) : null;
      if (lm) return { base: lm[1], detail: lm[2] };
      return { base: full, detail: '' };
    };
    const info = groups.map((g) => ({ g, ...baseOf(g) }));
    const seen = new Map();
    info.forEach((x) => {
      const key = `${x.g.side}|${x.base}`, same = info.filter((y) => `${y.g.side}|${y.base}` === key).length > 1;
      const n = (seen.get(key) || 0) + 1;
      seen.set(key, n);
      // base·no: 현황판이 번호(「2대」)를 말줄임 밖 따로 칸에 둔다 (좁은 화면에서 이름이 잘려도 같은 이름 둘을 가를 수 있게)
      out.set(x.g, { label: same ? `${x.base} ${n}대` : x.base, base: x.base, no: same ? `${n}대` : '', full: x.g.name || '', detail: x.detail });
    });
    return out;
  }
  // 원문 이름 → 보이는 이름 (사기 소식 줄·결과 보고서의 사기 원인 「capt:원문」처럼 무리 번호 없이 이름만 남은 글에 쓴다).
  // 같은 원문이 둘 이상이면(「왕국 왕국군」 ×2) 어느 것인지 모르므로 번호 없는 기본 이름 (약칭만 뗀다)
  function fullNameMap(labels) {
    const by = new Map();
    labels.forEach((L) => { if (L.full) (by.get(L.full) || by.set(L.full, []).get(L.full)).push(L); });
    const out = new Map();
    by.forEach((ls, full) => { const v = ls.length === 1 ? ls[0].label : ls[0].base; if (v && v !== full) out.set(full, v); });
    return out;
  }
  // 글 안의 원문 이름을 모두 보이는 이름으로 (긴 이름 먼저 — 한 번에 바꿔 바꾼 글을 다시 바꾸지 않는다)
  function renameIn(text, map) {
    if (!text || !map || !map.size) return text;
    const keys = [...map.keys()].sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    return text.replace(new RegExp(keys.join('|'), 'g'), (m) => map.get(m) || m);
  }
  // 결과 보고서용: 편성(spec)의 원문 → 보이는 이름 (시작 상태만 만들어 읽는다 — 전투를 돌리지 않음, 판정·기록과 무관). 실패하면 빈 Map
  const nameMemo = new WeakMap();
  function specNames(spec) {
    if (!spec) return new Map();
    if (nameMemo.has(spec)) return nameMemo.get(spec);
    let m = new Map();
    try { m = fullNameMap(unitLabels(begin(spec).groups)); } catch (e) { m = new Map(); }
    nameMemo.set(spec, m);
    return m;
  }
  // 소식 줄 글의 무리 이름을 보이는 이름으로 (소식의 gid — 이 이름으로 시작하는 글만, 「」 안이면 그대로 감싸고 뒤 조사 이/가 를 맞춘다)
  function labelNews(st, labels, e, text) {
    // 사기 소식(kind 'mor')은 원인 글 안에 원문 무리 이름이 들어 있다 (「북부 공작가 기사단 3대 대장 쓰러짐 — 적 사기 …」) — gid 가 없어도 이름을 바꾼다
    if (e && e.kind === 'mor' && e.gid == null) return renameIn(text, labels.fullMap || (labels.fullMap = fullNameMap(labels)));
    const g = e && e.gid != null ? st.groups[e.gid] : null, L = g && labels.get(g);
    if (!L || L.label === L.full || !L.full) return text;
    const fix = (rest) => (/^(이|가) /.test(rest) ? `${josa(L.label, '이', '가')}${rest.slice(1)}` : rest);
    if (text.startsWith(`「${L.full}」`)) return `「${L.label}」${fix(text.slice(L.full.length + 2))}`;
    if (text.startsWith(L.full)) return `${L.label}${fix(text.slice(L.full.length))}`;
    return text;
  }

  // ───────── Q78: 결과 보고서의 전환점 한 줄 (표시 전용) ─────────
  // 틱마다 무리의 패주를 지켜본다 (읽기만 — 전투 상태·난수·기록은 그대로). 무리가 무너진 까닭을 가린다:
  //  rout — 사기 판정의 패주 (그 틱의 「이름 패주!」 소식), wiped — 모두 쓰러짐, retreat — 아군 전체 후퇴(st.end), 결판 뒤 진 편 정리는 세지 않는다
  function watchTurn(st) {
    const out = new Map(), seenEv = { n: st.events.length };
    let retreatT = null;
    // 보이는 이름: 관전 창 현황판과 같은 해석기 (L21 unitLabels — 시작할 때 편 기준, 같은 기본 이름은 「이름 N대」)
    const shown = new Map();
    unitLabels(st.groups).forEach((L, g) => shown.set(g, L.label));
    return {
      after() {
        const fresh = st.events.slice(seenEv.n);
        seenEv.n = st.events.length;
        if (st.end === 'retreat' && retreatT == null) retreatT = st.t;
        st.groups.forEach((g) => {
          if (!g.routed || out.has(g)) return;
          const alive = g.units.some((u) => u.alive && !u.summon);
          const how = fresh.some((e) => e.text === `${g.name} 패주!` && e.side === g.side) ? 'rout'
            : !alive ? 'wiped' : st.end === 'retreat' && retreatT === st.t && g.side === 0 ? 'retreat' : 'end';
          out.set(g, { t: st.t, how });
        });
      },
      result() {
        const falls = [];
        out.forEach((v, g) => { if (v.how === 'rout' || v.how === 'wiped') falls.push({ t: +v.t.toFixed(2), how: v.how, side: g.side, kind: g.kind, name: shown.get(g), boss: !!(g.captain && g.captain.boss), solo: g.units.filter((u) => !u.summon).length === 1 }); });
        falls.sort((a, b) => a.t - b.t);
        const downs = (kind) => st.groups.filter((g) => g.side === 0 && g.kind === kind && !g.betray).reduce((n, g) => n + g.units.filter((u) => !u.alive && !u.summon && !u.recruit).length, 0);
        return { end: st.end || null, winner: st.winner, t: +st.endT.toFixed(2), retreatT: retreatT == null ? null : +retreatT.toFixed(2), falls, supportDown: downs('support'), extDown: downs('ext') };
      },
    };
  }
  const turnMemo = new WeakMap();   // spec → 전환점 (이 화면에서 본 판·센 판)
  function turning(spec) {
    if (!spec) return null;
    if (turnMemo.has(spec)) return turnMemo.get(spec);
    const st = begin(spec), w = watchTurn(st);
    while (!st.over) { step(st); w.after(); }
    const res = w.result();
    turnMemo.set(spec, res);
    return res;
  }
  // Q91: 이미 센(또는 끝까지 본) 판의 전환점 — 세지 않고 읽기만. 아직이면 undefined
  const turnKnown = (spec) => (spec && turnMemo.has(spec) ? turnMemo.get(spec) : undefined);
  // Q91: turning 과 같은 셈을 나눠서 — run(ms) 는 그만큼 틱을 돌리고 멈춘다 (끝나면 결과, 아직이면 undefined). 보고 창이 먼저 그려지고 그사이 터치를 받게.
  //  틱 순서·상태는 turning 과 똑같고(전투 상태는 이 판 st 에만 있고 난수도 st 의 것), 끝나면 같은 기억(turnMemo)에 넣는다
  function turningLater(spec) {
    let st = null, w = null;
    return {
      run(ms) {
        if (!spec) return null;
        if (turnMemo.has(spec)) return turnMemo.get(spec);
        if (!st) { st = begin(spec); w = watchTurn(st); }
        const until = performance.now() + ms;
        while (!st.over) { step(st); w.after(); if (performance.now() >= until) break; }
        if (!st.over) return undefined;
        const res = w.result();
        turnMemo.set(spec, res);
        return res;
      },
    };
  }
  // 소식 줄의 글 (표시만): 혼자인 무리·보스가 쓰러지면 「이름의 대장이 쓰러졌다!」 대신 「이름이 쓰러졌다!」 (Q78 — 단독 보스 고룡 이그니스).
  // 보스 무리는 이름이 곧 보스 이름이다 (js/muster.js). 전투가 남긴 소식(st.events)은 그대로 두고 보일 때만 바꾼다
  function captainNews(st, e) {
    const m = /^(.+)의 대장이 쓰러졌다!$/.exec(e.text || '');
    if (!m) return e.text;
    // 무리 이름이 곧 그 대장의 이름인 경우도 (사천왕 각개 전투의 「[주술] 멜리안」 — 간부가 무리의 대장)
    // 플레이어 용병단은 빼고 (이름을 마음대로 바꿀 수 있어 「토린 용병단」처럼 대장 이름이 들어가도 「…의 대장」 그대로)
    const g = st.groups.find((x) => !x.player && x.name === m[1] && x.captain
      && (x.captain.boss || x.units.filter((u) => !u.summon).length === 1 || (x.captain.named && x.name.includes(x.captain.named))));
    return g ? `${m[1]}${josa(m[1], '이', '가')} 쓰러졌다!` : e.text;
  }

  function play(report, onDone) {
    stop();
    const q = report.quest;
    const won = report.outcome === 'great' || report.outcome === 'success';
    // 전투 모드(3단계): 결과를 정한 바로 그 전투를 재생한다 — 굳힌 편성(report.battle.spec)으로 같은 setup·step. 찾기(findBattle)는 없다.
    // 먼저 화면 없이 한 번 돌려 해시를 맞춰 본다: 엔진이 바뀌어 다른 판이 나오는 옛 보고서는 재생하지 않고 바로 보고서로 간다.
    // 이 세션에서 방금 판정한 전투(Game.judgedHere)는 같은 엔진이 돌린 것이라 다시 돌리지 않는다 (휴대폰에서 전투 한 판 몫을 아낀다, 검증 6번)
    const real = report.battle && report.battle.spec;
    if (real) {
      const fresh = typeof Game !== 'undefined' && Game.judgedHere && Game.judgedHere.has(report.battle);
      const rec = fresh ? null : run(real);
      // v6 skills lack the fall field and still resolve as projectiles. Require matching results.
      const legacy = rec?.ver === 7 && report.battle.ver === 6;
      if (rec && ((!legacy && rec.ver !== report.battle.ver) || rec.hash !== report.battle.hash)) {
        const skip = document.createElement('div');
        setTimeout(onDone, 0);
        return skip;
      }
    }
    const groups = real ? real.groups : plan(report);
    let st;
    if (real) st = begin(real);
    else {
      const seed = report.seed || q.id * 7919 + 17;
      // MOR: 사기 규칙으로 굴린 보고서(report.mr)는 사기 규칙 재생. 굴림 결과와 맞는 사기 규칙 판(끝 이유·서 있는 단원까지)을 못 찾으면
      // 사기 끝을 보이지 않는다 — 옛 규칙 재생(예전 보기)으로 돌리고 보고서에도 사기 까닭 줄을 달지 않는다 (D38: 판정과 어긋나는 사기 승리·후퇴 연출 금지)
      let found = findBattle(groups, report.outcome, seed, report.mr), mr = report.mr;
      if (mr && !found.ok) { found = findBattle(groups, report.outcome, seed, 0); mr = 0; }
      st = setup(groups, found.bias, found.seed, null, mr);
      // 굴림 모드: 결과는 굴림이 정했고 이 재생은 연출이다 — 재생에서 터진 궁극기를 보고서에 적는다 (같은 시드·강도라 화면의 판과 같다. 저장한다)
      report.replayUlts = found.res.ults || [];
      if (report.mr) report.replayMor = mr && found.res.mor ? found.res.mor : false;   // MOR: 굴림 판의 까닭 줄·사기 전환점은 이 재생의 것 (js/ui.js missionReport). false = 맞는 사기 재생 없음 (예전 보기)
    }
    const newsText = (e) => {
      const text = labelNews(st, labels, e, captainNews(st, e));   // L21: 무리 이름은 현황판과 같은 보이는 이름
      const captain = /^(.+)의 대장이 쓰러졌다!$/.exec(text);
      if (!captain || (e.side !== 0 && e.side !== 1)) return text;
      const name = captain[1];
      const side = /^(?:아군|적군|적)(?:\s|$)/.test(name) ? '' : e.side === 0 ? '아군 ' : '적 ';
      return `${side}${name} 대장 쓰러짐!`;
    };
    lastSt = st;   // 시험용: 화면에서 재생한 판의 기록을 판정과 맞춰 볼 수 있게 (Battle.last() → Battle.record)

    const cvs = document.createElement('canvas');
    cvs.width = CW; cvs.height = CH; cvs.className = 'battle-canvas';
    const ctx = cvs.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const view = makeView(PROVINCES[q.province].terrain);

    const wrap = document.createElement('div');
    wrap.className = 'battle';
    const head = document.createElement('div');
    head.className = 'battle-head';
    head.textContent = `${q.title} — ${PROVINCES[q.province].name}`;
    const timer = document.createElement('span');
    timer.className = 'battle-timer';
    head.append(timer);

    // 현황판: 아군 / 적군
    const roster = document.createElement('div');
    roster.className = 'battle-roster';
    const cols = [document.createElement('div'), document.createElement('div')];
    cols[0].className = 'troops side-ally'; cols[1].className = 'troops side-enemy';
    const t0 = document.createElement('div'); t0.className = 'troops-title'; t0.textContent = '아군';
    const t1 = document.createElement('div'); t1.className = 'troops-title'; t1.textContent = q.enemy ? '적 (괴물)' : `적 (${FACTIONS[q.target || q.issuer].name})`;
    cols[0].append(t0); cols[1].append(t1);
    const names = [];   // 부대 표시 이름 (현황판과 기호 보기가 같이 쓴다)
    // L21: 보이는 이름은 unitLabels 하나로 (약칭 겹침을 떼고, 같은 편의 같은 기본 이름은 「이름 N대」 — Q70 의 아군 「도시 경비대」 둘도). 표시만
    const labels = unitLabels(st.groups);
    const rows = st.groups.map((g) => {
      const L = labels.get(g);
      names[g.id] = L.label;
      const trainees = groups[g.id].units.filter((u) => u.recruit).length;
      // Q70: 무리 이름에 들지 않은 이름 있는 간부(최종 결전 토벌전의 「재앙에 합류한 간부」)는 현황판 줄에 이름을 붙인다 — 무리 구조는 그대로
      const kingNames = g.units.filter((u) => u.kingCal && u.king != null && u.named && !g.name.includes(u.named)).map((u) => u.named);
      const r = rosterRow(g, L, trainees, kingNames);
      cols[g.side].append(r.row);
      return r;
    });
    roster.append(...cols);
    // Q104: 처음 보는 전투 한 번만 — 머리띠 「아군 n/m」의 m 이 어디서 왔나 (직속 + 외부 + 지원 부대, 소환 빼고 — js/battle_symbols.js 머리띠와 같은 셈).
    //  승패 예측은 없다. 본 판은 s.settings.headSrc (화면만 쓰는 표시 — 규칙·기록과 무관). 지원·외부가 없는 판은 합이 곧 직속이라 띄우지 않고 다음 판을 기다린다
    let srcNote = null;
    {
      const S = typeof Game !== 'undefined' && Game.state;
      // 수습(u.recruit)은 현황판 「(n + 수습 k)」처럼 따로 센다 (검수 12-10: 직속에 섞여 현황판 수와 달랐다)
      const cnt = (pred) => st.units.filter((u) => u.side === 0 && !u.summon && pred(u.g, u)).length;
      const own = cnt((g, u) => g.player && !g.ext && !u.recruit), rec = cnt((g, u) => g.player && !g.ext && !!u.recruit);
      const ext = cnt((g) => g.player && !!g.ext), sup = cnt((g) => !g.player);
      if (S && S.settings && !S.settings.headSrc && (ext || sup)) {
        S.settings.headSrc = S.day || 1;
        srcNote = document.createElement('div');
        srcNote.className = 'battle-src small';
        srcNote.textContent = `머리띠의 아군 ${own + rec + ext + sup}명 = 직속 ${own}${rec ? ` + 수습 ${rec}` : ''}${ext ? ` + 외부 ${ext}` : ''}${sup ? ` + 지원 ${sup}` : ''}`;
      }
    }

    const speedBtn = document.createElement('button');
    speedBtn.className = 'btn small';
    const speeds = [1, 2, 4, 0.5];
    let speedIdx = speedMemo;   // 고른 배속은 다음 전투·이어 보기에도 그대로 (화면만)
    const setSpeed = () => { speedBtn.textContent = `속도 ×${speeds[speedIdx]}`; };
    setSpeed();
    speedBtn.addEventListener('click', () => { speedIdx = (speedIdx + 1) % speeds.length; speedMemo = speedIdx; setSpeed(); });
    const skip = document.createElement('button');
    skip.className = 'btn small guard';   // Q85: 건너뛴 보통 전투는 다시 볼 수 없다 (단추 밖 탭은 버림)
    skip.textContent = '결과 보기 ▶▶';
    const foot = document.createElement('div');
    foot.className = 'modal-actions';
    const ticker = document.createElement('div');
    ticker.className = 'battle-ticker';
    const stage = document.createElement('div');
    stage.className = 'battle-stage';
    const cutin = document.createElement('div');
    cutin.className = 'cutin';
    stage.append(cvs, cutin);
    // 기호 보기 (js/battle_symbols.js, 주인 요청 2026-11-30): 그림 대신 기호로 진형·스킬·이동 방향을 보여 준다.
    // 그리는 것만 바꾼다 — 전투 진행(step)·기록(record)·현황판은 그대로다. 보는 사람마다 기억한다 (기본은 그림 보기).
    const casts = document.createElement('details');
    casts.className = 'battle-casts';
    const latest = document.createElement('summary'), previous = document.createElement('div');
    latest.textContent = '기술 기록 · 대장과 부관의 특기만 표시됩니다';
    casts.append(latest,previous);
    function recordCast(side,who,skill) {
      const row = document.createElement('div');
      row.className = side ? 'warn' : 'good';
      row.textContent = Math.floor(st.t)+'초 · '+(side?'적 ':'아군 ')+who+' · '+skill;
      previous.prepend(row);
      if (previous.childElementCount>60) previous.lastChild.remove();
      latest.textContent = '기술 기록 · '+row.textContent;
      latest.className = row.className;
    }
    const sym = typeof BattleSym !== 'undefined' ? BattleSym.create(st, { reliefTile, recordCast, drawGround, TOP, BOTTOM, DT, SHOT_COLOR, buffSum, showNum, terrain: PROVINCES[q.province] && PROVINCES[q.province].terrain }, names) : null;
    let symOn = !!sym && BattleSym.load();
    let symCvs = null, symBtn = null, legend = null;
    // 현황판 색 칸: 기호 보기에서는 판 위 무리 색(BattleSym.groupShades — 아군 파랑 계열·적 빨강 계열)과 맞춘다. 그림 보기는 용병단 깃발 색
    const symShade = sym && BattleSym.groupShades ? BattleSym.groupShades(st.groups) : null;
    // Q78: 위험한 직속 단원 줄 — 판 바로 아래 한 줄(높이 고정, 판을 덮지 않는다). 우리 길드 직속 단원(kind 'own', 수습·배신 제외)만:
    // 체력 30% 미만인 단원, 막 쓰러진 단원(DANGER_DOWN 초 동안)을 셋까지 (쓰러짐 → 낮은 체력 순). 지원군·외부 용병단은 넣지 않는다.
    // 읽기만 한다 — 전투 상태·난수·기록은 그대로. 기호 보기에서만 보인다 (그림 보기는 머리 위 체력바가 있다)
    const DANGER_K = 0.3, DANGER_DOWN = 3, DANGER_MAX = 3;
    const directs = st.units.filter((u) => u.g.kind === 'own' && !u.g.betray && !u.recruit && !u.summon && u.named);
    let danger = null, dangerKey = null;
    if (sym && directs.length) {
      danger = document.createElement('div');
      danger.className = 'battle-danger';
      danger.title = `직속 단원(우리 길드 단원)이 체력 ${Math.round(DANGER_K * 100)}% 미만이거나 막 쓰러지면 여기에 이름을 띄웁니다 (셋까지). 지원 부대·외부 용병단·수습은 넣지 않습니다.`;
    }
    const drawDanger = () => {
      if (!danger) return;
      const list = [];
      directs.forEach((u) => {
        if (!u.alive) { if (u.downAt != null && st.t - u.downAt <= DANGER_DOWN) list.push({ u, down: true, k: -1 }); return; }
        if (u.fled || u.g.routed) return;
        const k = u.hp / u.maxHp;
        if (k < DANGER_K) list.push({ u, down: false, k });
      });
      list.sort((a, b) => (a.down !== b.down ? (a.down ? -1 : 1) : a.down ? b.u.downAt - a.u.downAt : a.k - b.k));
      const top = list.slice(0, DANGER_MAX), more = list.length - top.length;
      const pct = (k) => Math.max(1, Math.ceil(k * 100));
      const key = top.map((x) => `${x.u.named}:${x.down ? 'x' : pct(x.k)}`).join('|') + `|${more}`;
      if (key === dangerKey) return;
      dangerKey = key;
      const lab = document.createElement('b');
      lab.className = 'bd-lab';
      lab.textContent = '위험 직속';
      if (!top.length) {
        const none = document.createElement('span');
        none.className = 'bd-none';
        none.textContent = '없음';
        danger.replaceChildren(lab, none);
        danger.classList.remove('on');
        return;
      }
      const parts = [lab];
      top.forEach((x) => {
        const it = document.createElement('span');
        it.className = `bd-item${x.down ? ' down' : ''}`;
        const nm = document.createElement('span');
        nm.className = 'bd-name';
        nm.textContent = x.u.named;
        const v = document.createElement('b');
        v.textContent = x.down ? '쓰러짐' : `${pct(x.k)}%`;
        it.append(nm, ' ', v);
        parts.push(it);
      });
      if (more > 0) { const m = document.createElement('span'); m.className = 'bd-more'; m.textContent = `+${more}`; parts.push(m); }
      danger.replaceChildren(...parts);
      danger.classList.add('on');
    };
    if (danger) drawDanger();
    const applyView = () => {
      rows.forEach((r, i) => { const g = st.groups[i]; r.sw.style.background = (symOn && symShade && symShade.get(g)) || g.color; });
      cvs.style.display = symOn ? 'none' : '';
      symCvs.style.display = symOn ? '' : 'none';
      legend.style.display = symOn ? '' : 'none';
      if (danger) danger.style.display = symOn ? '' : 'none';
      stage.classList.toggle('sym', symOn);
      symBtn.textContent = symOn ? '그림 보기' : '기호 보기';
    };
    if (sym) {
      symCvs = document.createElement('canvas');
      symCvs.width = CW; symCvs.height = CH; symCvs.className = 'battle-canvas sym';
      stage.insertBefore(symCvs, cutin);
      legend = BattleSym.legend({ elites:st.units.some(u=>u.warElite), fronts:!!st.fronts, ally: st.groups.filter((g) => g.side === 0).length, foe: st.groups.filter((g) => g.side === 1).length,
        mr: !!st.mor, solo: !!(st.mor && !st.mor.pool[1]) });   // MOR: 사기 규칙 전투의 범례 (사기 막대·후퇴/패주/무너짐·☆)
      symBtn = document.createElement('button');
      symBtn.className = 'btn small';
      symBtn.addEventListener('click', () => { symOn = !symOn; BattleSym.save(symOn); applyView(); });
      applyView();
    }
    // 소식 줄(궁극기·대장 쓰러짐·패주·배신)은 단추 줄 왼쪽에 (12-06): 범례와 현황판 사이에 따로 두면 첫 소식까지 30px 가 비어 있었다.
    // 단추 높이 안에서 두 줄까지라 소식이 생겨도 화면이 들썩이지 않는다
    // 관전 시계만 바꾼다. 재생 중에도 전투는 항상 같은 DT 단위로 진행한다.
    const watch=document.createElement('div');
    watch.className='battle-watch';
    const notice=document.createElement('div');
    notice.className='watch-note';
    const squads=document.createElement('div');
    squads.className='watch-squads';
    const badges=new Map();
    const directives=typeof Game==='undefined'?{}:{...Game.fieldOrders,...Game.raidOrders};
    for(const g of st.groups.filter(g=>!g.side && g.kind==='own' && !g.betray)){
      const badge=document.createElement('span');
      squads.append(badge);
      badges.set(g,{badge,until:0});
    }
    const enemy=st.groups.find(g=>g.side && g.command)?.command;
    if(enemy){
      const line=document.createElement('span');
      line.textContent=enemy.name+' · '+enemy.label+' · 공격 +'+enemy.bonus+'%';
      line.title=enemy.line;
      squads.append(line);
    }
    watch.append(squads,notice);
    // After deployment the selected speed is the simulation clock.
    let paused=false, preview=3, watchTime=0, noteUntil=0, noteRank=0, eventIndex=0;
    const pause=document.createElement('button');
    pause.className='btn small';
    pause.textContent='일시정지';
    pause.setAttribute('aria-pressed','false');
    pause.addEventListener('click',()=>{
      paused=!paused;
      pause.textContent=paused?'재생':'일시정지';
      pause.setAttribute('aria-pressed',String(paused));
      stage.classList.toggle('paused',paused);
      if(!paused)preview=0;
    });
    function highlight(text,rank,g) {
      const b=badges.get(g);
      if(b)b.until=watchTime+2;
      if(noteUntil>watchTime && rank<=noteRank)return;
      noteRank=rank;
      noteUntil=watchTime+(rank===3?2.5:1.8);
      notice.textContent=(b && rank<3?names[g.id]+' · ':'')+text;
    }
    function watchTick(){
      while(eventIndex<st.events.length){
        const e=st.events[eventIndex++];
        // 지원군 분대장의 전사 소식은 기존 소식 줄에만 둔다.
        const captainDown=/대장이 쓰러/.test(e.text) && badges.has(st.groups[e.gid]);
        if(captainDown || /전선 붕괴|격노|폭주|성벽 돌파|지휘 공백/.test(e.text))
          highlight(newsText(e),3, captainDown?st.groups[e.gid]:null);
      }
      for(const f of st.fx){
        if(f.t!==0 || f.tacticId==null)continue;
        const g=st.groups[f.tacticId];
        if(!badges.has(g))continue;
        const text=f.kind==='guard'?'후열 피해 분담':f.text;
        highlight(text,f.kind==='guard'||text==='교대'?1:2,g);
      }
    }
    let lastOrderTick=-1;
    function showOrders(){
      for(const [g,b] of badges){
        b.badge.classList.toggle('active',b.until>watchTime);
        if(lastOrderTick===st.tick)continue;
        const chief=g.captain,plan=g.phaseDirective||chief?.tactics?.directive||'auto';
        const lane=g.waiting?'예비':(['좌익','중앙','우익'][g.lane]||'');
        const label=directives[plan]?.[0]||'자율 판단';
        const ready=g.units.filter(u=>u.alive && !u.fled && !u.summon);
        const following=ready.filter(u=>acceptedPlan(u)===plan).length;
        const status=g.routed?(g.morder?'철수':'패주'):g.plan?.engage&&!g.engaged&&!g.waiting?'교전 대기':!chief?.alive?'지휘 공백':preview>0||g.waiting||plan==='auto'?label:
          label+' 수용 '+following+'/'+ready.length;
        const text=[lane,names[g.id],status].filter(Boolean).join(' · ');
        if(b.badge.textContent!==text)b.badge.textContent=text;
      }
      lastOrderTick=st.tick;
      if(watchTime>=noteUntil){
        const text=preview>0 && enemy?enemy.line:preview>0?'초기 배치 · '+Math.ceil(preview)+'초 후 교전':paused?'일시정지':st.over?'전투 종료':'교전 중';
        if(notice.textContent!==text)notice.textContent=text;
      }
    }
    showOrders();
    foot.append(...[ticker, pause, speedBtn, symBtn, skip].filter(Boolean));
    const frontBar=st.fronts && document.createElement('div');
    if (frontBar) frontBar.className='battle-fronts small';
    wrap.append(...[head, stage, watch, frontBar, sym && casts, danger, srcNote, legend, roster, foot].filter(Boolean));
    let cutShown = 0, lastCut = -1e9;
    // long: 1배속 (주인 11-28 「1배속만 길게」) — 2·4배속은 짧게 (.short)
    const showCutin = (c, long) => {
      const pic = (typeof Art !== 'undefined' && Art.img(c.art, 'cutin-pic')) || Sprites.clone(Sprites.merc(c.look, 6, 0), 'cutin-pic');
      const txt = document.createElement('div');
      txt.className = 'cutin-text';
      txt.innerHTML = '';
      const n = document.createElement('div'); n.className = 'cutin-name'; n.textContent = c.name || '';
      const k = document.createElement('div'); k.className = 'cutin-skill'; k.textContent = c.skill;
      txt.append(n, k);
      cutin.replaceChildren(...[pic, txt].filter(Boolean));
      cutin.classList.remove('play');
      cutin.classList.toggle('short', !long);
      void cutin.offsetWidth; // 애니메이션 다시 시작
      cutin.classList.add('play');
    };
    let shownEvents = 0, retreatShown = false;
    // MOR: 사기의 고비(바닥·버텨 냄·흔들림·무너짐 — 사건의 key)는 소식 줄에 벽시계로 MOR_PIN_MS 동안 붙잡아 둔다: 4배속이면 0.5초 버팀이 실제 0.1초라
    // 다음 소식이 바로 밀어냈다 (D38). 재생 빠르기는 그대로, 보이기만
    const MOR_PIN_MS = 2600;
    let pinEv = null, pinUntil = 0;
    const CUT_MIN_MS = 450;   // 결판 직전에 뜬 특기 컷인의 최소 표시 시간

    // Q78: 끝까지 본 판은 전환점(먼저 무너진 부대·후퇴 시각)을 기억해 둔다 — 결과 창이 같은 판을 다시 돌리지 않게. 건너뛴 판은 결과 창이 따로 센다
    const turnWatch = real ? watchTurn(st) : { after() {} };
    let finished = false;
    // D34: onDone(true) 는 끝까지 본 판 (「결과 보기」로 건너뛰면 클릭 이벤트가 와서 false) — 귀환 보고 창의 「다시 보기」 글에 쓴다
    const finish = (ended) => {
      if (finished) return;
      finished = true;
      if (real && st.over && report.battle) turnMemo.set(report.battle.spec, turnWatch.result());
      stop(); onDone(ended === true);
    };
    skip.addEventListener('click', finish);

    // 끝 띠: 옛 편성은 등급 그대로. MOR: 사기 규칙 전투는 끝 코드(rec.end)를 따른다 — 후퇴… / 패주… / 전멸… / 시간 끝… (이기면 등급의 승리 글)
    const oldLabel = { great: '대승리!', success: '승리!', fail: '후퇴...', disaster: '패주...' }[report.outcome];
    const endText = () => {
      if (!st.mor || won) return oldLabel;
      const end = st.end || (st.units.some((u) => u.side !== st.winner && u.alive && !u.summon) ? 'rout' : 'wipe');
      return { retreat: '후퇴…', rout: '패주…', wipe: '전멸…', time: '시간 끝…' }[end] || oldLabel;
    };
    let last = performance.now(), acc = 0, rosterTick = 0;
    const loop = (now) => {
      const dt = paused?0:clamp((now-last)/1000,0,0.1);
      last = now;
      watchTime+=dt;
      const speed=speeds[speedIdx];
      preview=Math.max(0,preview-dt*speed);
      const rate=preview>0?0:speed;
      // 큰 타격 순간에는 잠깐 멈춘다 (타격감)
      // 연출 시계(view.clock)도 함께 멈춘다 → 동작 애니메이션이 그 순간에 얼어붙는다. 기호 보기에는 멈춤이 없다 (빠르기만 다르다)
      if (symOn) view.stop = 0;
      if (view.stop > 0) view.stop = Math.max(0, view.stop - dt);
      else { acc += dt * rate; view.clock += dt * Math.min(2, rate); view.idleClock = (view.idleClock || 0) + dt; }
      view.speedK = speeds[speedIdx];
      while (acc >= DT) {
        acc -= DT;
        step(st);
        watchTick();
        turnWatch.after();   // Q78: 결과 보고서의 전환점 한 줄 (읽기만)
        if (sym) sym.tick(view.clock,rate);   // 기호 보기의 자취·스킬 사용은 틱마다 모은다 (그림 보기 중에도: 바꿔 보면 바로 이어지게)
        st.fx.forEach((f) => { f.t += DT; });
        st.fx = st.fx.filter((f) => f.t < (f.kind === 'label' ? 1.2 : 0.7));
        ingest(view, st);
      }
      showOrders();
      updateView(view, dt);
      // 그림 보기에서는 간부의 첫 특기를 컷인으로 표시한다.
      // 1배속은 1.3초 간격·길게, 2·4배속은 0.7초 간격·짧게
      const longCut = speeds[speedIdx] <= 1, cutGap = longCut ? 1300 : 700;
      const closing = st.over && st.t - st.endT > END_HOLD;
      while (st.cutins.length > cutShown) {
        const c = st.cutins[cutShown++];
        if (!symOn && !closing && now - lastCut > cutGap) {
          showCutin(c, longCut);
          lastCut = now;
        }
      }
      const ended = st.over && st.t - st.endT > 0.6;
      const endLabel = ended ? { text: endText(), good: won } : null;
      if (symOn) sym.draw(symCvs, view.clock, endLabel);
      else draw(ctx, view, st, now, endLabel);
      // 후퇴 경고는 관전 화면에만 한 번 붙인다. 판정·기록용 상태는 바꾸지 않는다.
      const announceRetreat = st.real && !st.mor && st.end === 'retreat' && !retreatShown;   // MOR: 사기 규칙 전투는 엔진이 「아군 사기 바닥 — 아군 후퇴!」를 남긴다
      // 현황판 숫자 (Q70): 판 위 머리띠(기호 보기 「아군 n/m」)와 같은 프레임의 같은 상태에서 읽는다 — 수가 바뀐 프레임에 바로 고친다
      // (예전엔 200ms 마다라 큰 기술 직후 위·아래 수가 잠깐 엇갈렸다). 바뀐 줄만 DOM 을 건드린다. 읽기만 — 전투 상태는 그대로
      rows.forEach((r, i) => {
        const g = st.groups[i];
        const alive = groupAlive(g).length, key = `${alive}|${g.routed ? 1 : 0}|${g.flipped ? 1 : 0}`;
        if (r.key === key) return;
        r.key = key;
        r.fill.style.width = `${Math.round((alive / g.units.length) * 100)}%`;
        r.cnt.textContent = g.routed && alive ? (st.mor ? (g.mfl && !g.mtime ? '무너짐' : g.morder ? '후퇴' : '패주') : '패주') : `${alive}/${g.units.length}`;   // MOR: 떠난 방식대로
        r.row.classList.toggle('broken', g.routed);
        if (g.flipped && r.row.parentNode !== cols[1]) { cols[1].append(r.row); r.row.classList.add('traitor'); }
      });
      if (danger && symOn) drawDanger();   // Q78: 바뀐 때만 DOM 을 고친다
      if (now - rosterTick > 200 || announceRetreat) {
        rosterTick = now;
        timer.textContent = ` ${Math.floor(st.t)}초`;
        if (frontBar) {
          const status=f=>f.broken?'붕괴':(f.lost?'!':'')+(f.active??f.size);
          const lines=st.fronts[0].map((f,i)=>f.name+' '+status(f)+' / '+status(st.fronts[1][i]));
          const waiting=st.reserves.filter(g=>g.waiting && !g.routed).length;
          if (waiting) lines.push('예비 '+waiting+'대');
          frontBar.textContent=st.raidBoss
            ? (st.raidBoss.named||st.raidBoss.mon)+' '+Math.ceil(100*st.raidBoss.hp/st.raidBoss.maxHp)+'% · '+['경계','격노','폭주'][st.raidBoss.raidPhase||0]+(st.raidBoss.raidPhases?' · '+st.raidBoss.skills[1].name:'')+(st.raidCover?' · '+(st.raidCover===5?'양익':st.raidCover===1?'좌익':'우익')+' 연계':'')+'　'+st.fronts[0].map(f=>f.name+' '+status(f)).join('　')+(waiting?'　예비 '+waiting+'대':'')
            : '아군 / 적군　'+lines.join('　');
          frontBar.title=(st.raidBoss?'몬스터 체력과 상태 / 아군':'아군 / 적군')+' · 금색 별은 전선 지휘관, !는 지휘 공백';
        }
        if (st.events.length !== shownEvents || announceRetreat) {
          for (let i = shownEvents; i < st.events.length; i++) if (st.events[i].key) { pinEv = st.events[i]; pinUntil = now + MOR_PIN_MS; }
          shownEvents = st.events.length;
          let events = st.events.filter(e => e.kind !== 'ult').slice(announceRetreat ? -1 : -2);
          if (pinEv && now < pinUntil && !events.includes(pinEv)) events = [pinEv, events[events.length - 1]];
          if (announceRetreat) {
            retreatShown = true;
            events.push({ side: 0, text: '아군 후퇴' });
          }
          ticker.replaceChildren(...events.map((e) => {
            const d = document.createElement('div');
            d.className = e.good != null ? (e.good ? 'good' : 'bad') : e.side === 0 ? 'bad' : 'good';   // 궁극기 사건은 쓴 쪽 기준 (good)
            const tx = newsText(e), cut = e.kind === 'mor' ? tx.lastIndexOf(' — ') : -1;
            // L24 #87: 사기 줄은 원인(앞)과 「— 아군 사기 → 36」(뒤)을 나눠 담는다 — 좁아도 뒤쪽 편·최종 값은 늘 보이고 원인 쪽만 줄어든다 (css .mor-line)
            //  검수 3-3: 뒤쪽이 「— 편 사기 … → 값」인 변화 줄(js/morale.js lineText)만 나눈다. 「아군 사기 바닥 — …」 알림 줄은 나누지 않는다 (320 에서 「바닥」이 가려졌다)
            if (cut > 0 && /^ — (아군|적) 사기 [^—]*→/.test(tx.slice(cut))) {
              d.classList.add('mor-line');
              const a = document.createElement('span'), b = document.createElement('span');
              a.className = 'mor-why'; a.textContent = tx.slice(0, cut);
              b.className = 'mor-end'; b.textContent = tx.slice(cut);
              d.title = tx;
              d.append(a, b);
            } else d.textContent = tx;
            return d;
          }));
        }
      }
      if (!paused && closing && (symOn || now - lastCut >= CUT_MIN_MS)) return finish(true);
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      cancelSheetWait = null;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };
    if (typeof Art !== 'undefined' && Art.beforeBattle) cancelSheetWait = Art.beforeBattle(st.units, start);
    else start();
    return wrap;
  }

  // MOR: 굴림 판(report.mr)의 까닭 줄·사기 전환점 — 재생을 본 판은 그때 적어 둔 것(report.replayMor), 보지 않은 판은 같은 재생을 화면 없이 찾는다
  //  (play 와 같은 plan·시드·findBattle 이라 같은 판). 결과·저장 값(등급·보상)은 그대로, 보이기만
  function rollMor(report) {
    if (!report || !report.mr || report.battle || !report.quest) return null;
    if (report.replayMor !== undefined) return report.replayMor || null;
    const found = findBattle(plan(report), report.outcome, report.seed || report.quest.id * 7919 + 17, report.mr);
    report.replayMor = (found && found.ok && found.res.mor) || false;   // 판정과 맞는 사기 재생이 없으면 false — 보고서는 예전 줄 (D38)
    return report.replayMor || null;
  }

  function stop() {
    if (cancelSheetWait) cancelSheetWait();
    cancelSheetWait = null;
    if (raf) cancelAnimationFrame(raf);
    raf = null;
  }

  // _t: 시험 도구(tools/sim/morale_test.js)가 실제 쓰러짐·부활·소환 경로를 그대로 부르게 — 게임은 쓰지 않는다
  // unitLabels: L21 부대 표시 이름 (화면만 — 시험 도구도 부른다) · specNames·renameIn: 결과 보고서의 사기 원인 글 (js/ui.js morCause)
  return { play, stop, plan, drawGround, simulate, findBattle, rollMor, formation, VER, SHOW_K, showNum, setup, step, begin, record, run, turning, turnKnown, turningLater, last: () => lastSt,
    unitLabels, specNames, renameIn, _t: { damage, reviveUnit, summonOf } };
})();
