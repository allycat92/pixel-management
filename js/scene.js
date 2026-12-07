// 상단 길드 홀 도트 장면 (애니메이션)
'use strict';

const Scene = (() => {
  const W = 320, H = 120, FLOOR = 74;
  let cvs, ctx, bg;
  const actors = new Map(); // mercId -> {x, y, tx, ty, flip, wait, phase}
  let tick = 0;
  // 배경 로딩·그리기 횟수가 길드의 판정 난수를 바꾸지 않도록 장식 전용으로 굴린다.
  let cosmeticSeed = 0x5343454e;
  function cosmeticRandom() {
    cosmeticSeed = (Math.imul(cosmeticSeed, 1664525) + 1013904223) >>> 0;
    return cosmeticSeed / 4294967296;
  }
  const cosmeticInt = (a, b) => a + Math.floor(cosmeticRandom() * (b - a + 1));

  // 덧그림 자리: 코드로 그린 방(code)과 일러스트 배경(art: assets/art bg/guild/day|night, 320x120)은 가구 위치가 다르다.
  //  board: 의뢰 쪽지 [x, y, 가로 간격, 세로 간격], fire: 불꽃 [왼쪽 x, 바닥 y, 빛 중심 x, y], counter: 바텐더 앞에 다시 그릴 카운터 [x, y, w, h],
  //  keep: 바텐더 위치, walk: 돌아다닐 바닥 [x0, x1, 발 y0, 발 y1] 중 하나 (일러스트는 식탁·의자를 피한 앞쪽 띠와 융단 길),
  //  rest: 부상자가 쉬는 벽난로 앞 [x, 발 y]
  //  walk 의 다섯째 값은 고를 무게(넓은 띠일수록 크게 — 같은 무게면 좁은 융단 길에 셋 중 둘이 몰린다), band: 이 발 y 보다 위(식탁 사이)에서는
  //  옆으로 걷지 않는다 — 앞쪽 띠로 내려와 옆으로 간 뒤 올라간다 (식탁·의자를 가로질러 걷지 않게). 0 이면 아무 데로나 곧장.
  const LAYOUT = {
    code: { board: [121, 21, 11, 11], fire: [280, 70, 290, 78], counter: [6, 50, 52, 28], keep: [24, 36],
      walk: [[64, 266, FLOOR + 18, H - 4, 1]], rest: [240, FLOOR + 30], band: 0 },
    // 일러스트(320×120): 왼쪽 식탁 x 83–153·오른쪽 식탁 x 200–272 와 의자는 발 y 110 위, 그 사이 융단 x 160–198, 카운터 앞 햇빛 바닥 x 56–82
    art: { board: [147, 36, 14, 13], fire: [288, 76, 297, 84], counter: [0, 68, 56, 22], keep: [24, 61],
      walk: [[56, 282, 110, 118, 7], [162, 194, 92, 109, 2], [56, 80, 96, 109, 1]], rest: [276, 98], band: 110 },
  };
  // 주점 주인 (코드 도트일 때는 궁수 틀 — 그림 sheet/npc/barkeep 가 등록되면 그것). 일러스트의 keep 발 y 77 = 카운터 윗면(y 68)보다 9px 아래:
  //  전신 도트(몸 약 27px)의 장화·정강이가 카운터에 가리고 허리 위만 보인다 (12-05 G70 화면 확인 — 발 69 이면 장화가 카운터 위에 올라서 보였다)
  const BARKEEP = { npc: 'barkeep', cls: 'archer', skin: '#e0ac7e', hair: '#8a5a2b', longHair: false };
  // 주점 주인 동작 (G78, 주인 12-07 모션 보류 예외): 시트에 'act' 동작(잔 닦기·술 따르기 — tools/art/add_loop.py 가 붙인 anims.act +
  //  작은 판 small.anims.act)이 있으면 8~15 초마다 한 번 재생하고, 그 사이에는 숨쉬기. 없으면(지금) 숨쉬기만 — 화면이 바뀌지 않는다.
  //  간격은 그날(day)로 씨를 정한 자체 난수 — cosmeticRandom 을 쓰지 않는다 (단원 자리·불꽃 순서가 바뀌지 않게).
  const BARKEEP_ACT = 'act', ACT_GAP = [8000, 15000];
  const bark = { day: null, seed: 0, next: 0, start: -1 };
  function barkGap() {
    bark.seed = (Math.imul(bark.seed, 1664525) + 1013904223) >>> 0;
    return ACT_GAP[0] + (bark.seed >>> 8) % (ACT_GAP[1] - ACT_GAP[0] + 1);
  }
  // t: 장면 시계(ms). → 지금 재생할 동작 { name, anim, t: 동작 안에서 지난 ms } 또는 null (숨쉬기)
  function barkeepAct(t) {
    const an = Sprites.standeeAnim && Sprites.standeeAnim(BARKEEP, BARKEEP_ACT);
    if (!an || !(an.total > 0)) return null;
    const day = (Game.state && Game.state.day) | 0;
    if (bark.day !== day) { // 날이 바뀌면 씨만 새로 — 재생 중인 동작은 끝까지 두고 (중간에 숨쉬기로 튀지 않게), 끝난 뒤 새 씨로 간격을 정한다
      bark.day = day; bark.seed = Math.imul(day + 1, 2654435761) >>> 0;
      if (bark.start < 0) bark.next = t + barkGap();
    }
    if (bark.start < 0 && t >= bark.next) bark.start = t;
    if (bark.start >= 0) {
      const e = t - bark.start;
      if (e < an.total) return { name: BARKEEP_ACT, anim: an, t: e };
      bark.start = -1; bark.next = t + barkGap();
    }
    return null;
  }
  let layoutName = 'code';
  let night = false; // 지금 밤 그림인가 (일러스트 벽난로: 낮에는 꺼져 있고 밤에는 그림 속 불이 타고 있다)
  // 길드 홀 그림: 한 주(7일)의 마지막 이틀(급료일 전야)은 밤 그림. 그림이 없으면 다른 쪽, 그것도 없으면 코드로 그린 방.
  function guildArt() {
    if (typeof Art === 'undefined' || !Art.image || !Game.state) return null;
    const wantNight = Game.state.day % 7 === 6 || Game.state.day % 7 === 0;
    const a = Art.image('bg/guild/day'), b = Art.image('bg/guild/night');
    const pic = wantNight ? b || a : a || b;
    night = !!pic && pic === b;
    return pic;
  }
  // 갈 자리 (왼쪽 위 = 발 - (8, 16)). 후보 몇 곳 중 다른 사람의 자리·목표에서 가장 먼 곳 — 26px 전신 도트는 옛 코드 도트보다 넓어
  // 몇 명만 겹쳐도 한 덩어리로 보인다 (검토 12-05). 모두 장식 난수(cosmeticRandom)라 판정에는 닿지 않는다.
  function spot(L, self) {
    const total = L.walk.reduce((n, z) => n + (z[4] || 1), 0);
    let best = null, bestD = -Infinity;
    for (let k = 0; k < 10; k++) {
      let r = cosmeticRandom() * total, z = L.walk[0];
      for (const w of L.walk) { r -= w[4] || 1; if (r < 0) { z = w; break; } }
      const p = { x: cosmeticInt(z[0], Math.max(z[0], z[1] - 16)), y: cosmeticInt(z[2], z[3]) - 16 };
      let d = Infinity;
      for (const a of actors.values()) {
        if (a === self) continue;
        for (const [ox, oy] of [[a.x, a.y], [a.tx, a.ty]]) d = Math.min(d, Math.hypot(p.x - ox, (p.y - oy) * 2.5));
      }
      // 36px 넘게 떨어지면 충분 — 그 다음은 가까운 곳: 방을 가로지르는 긴 걸음이 줄어 앞쪽 띠에서 서로 지나치며 겹치는 일이 적다
      const score = Math.min(d, 36) - (self ? Math.abs(p.x - self.x) * 0.08 : 0);
      if (score > bestD) { best = p; bestD = score; }
    }
    return best;
  }

  function init(canvasEl) {
    cvs = canvasEl; ctx = cvs.getContext('2d');
    cvs.width = W; cvs.height = H;
    ctx.imageSmoothingEnabled = false;
    bg = buildBackground();
    let last = 0;
    const loop = (t) => {
      if (t - last > 110) { last = t; tick++; update(); draw(); }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  function px(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); }

  function buildBackground() {
    const b = document.createElement('canvas'); b.width = W; b.height = H;
    const c = b.getContext('2d');
    // 벽: 나무 판자
    px(c, 0, 0, W, FLOOR, '#4e3324');
    for (let y = 0; y < FLOOR; y += 7) {
      px(c, 0, y, W, 1, '#3c2619');
      for (let x = (y / 7) % 2 ? 0 : 20; x < W; x += 40) px(c, x, y, 1, 7, '#3c2619');
    }
    // 기둥
    [0, 104, 212, 316].forEach((x) => { px(c, x, 0, 4, FLOOR, '#2e1d13'); px(c, x + 1, 0, 1, FLOOR, '#5e3e2b'); });
    px(c, 0, 0, W, 4, '#2e1d13');
    // 창문
    [[60, 14], [232, 14]].forEach(([x, y]) => {
      px(c, x - 2, y - 2, 28, 26, '#2e1d13');
      px(c, x, y, 24, 22, '#24305e');
      px(c, x, y + 14, 24, 8, '#33447a');
      px(c, x + 3, y + 3, 2, 2, '#f4f0c8'); px(c, x + 17, y + 6, 1, 1, '#f4f0c8'); px(c, x + 9, y + 9, 1, 1, '#c8d0f0');
      px(c, x + 11, y, 2, 22, '#2e1d13'); px(c, x, y + 10, 24, 2, '#2e1d13');
      px(c, x - 3, y + 22, 30, 3, '#6b4a33');
    });
    // 깃발 (용병단 문장)
    const fx = 168;
    px(c, fx - 2, 6, 28, 2, '#2e1d13');
    px(c, fx, 8, 24, 30, '#7a2430'); px(c, fx, 38, 8, 4, '#7a2430'); px(c, fx + 16, 38, 8, 4, '#7a2430');
    px(c, fx + 1, 9, 22, 1, '#d9a441'); px(c, fx + 1, 36, 22, 1, '#d9a441');
    // 은빛 늑대 머리
    const wolf = ['..W.....W..', '..WW...WW..', '..WWWWWWW..', '.WWKWWWKWW.', '.WWWWWWWWW.', '..WWWWWWW..', '...WWNWW...', '....WWW....'];
    wolf.forEach((row, y) => row.split('').forEach((ch, x) => {
      if (ch === 'W') px(c, fx + 7 + x, 16 + y * 2, 1, 2, '#d6dde4');
      if (ch === 'K') px(c, fx + 7 + x, 16 + y * 2, 1, 2, '#1b1420');
      if (ch === 'N') px(c, fx + 7 + x, 16 + y * 2, 1, 2, '#1b1420');
    }));
    // 바닥 타일
    px(c, 0, FLOOR, W, H - FLOOR, '#6e4c32');
    for (let y = FLOOR; y < H; y += 8) {
      px(c, 0, y, W, 1, '#5a3d28');
      for (let x = ((y - FLOOR) / 8) % 2 ? 0 : 8; x < W; x += 16) px(c, x, y, 1, 8, '#5a3d28');
    }
    px(c, 0, FLOOR, W, 2, '#3c2619');
    // 카펫
    px(c, 120, FLOOR + 14, 80, 22, '#7a2430');
    px(c, 122, FLOOR + 16, 76, 18, '#94303d');
    for (let x = 124; x < 196; x += 6) px(c, x, FLOOR + 24, 3, 2, '#d9a441');
    // 주점 카운터
    px(c, 6, 50, 52, 6, '#7a5236'); px(c, 6, 50, 52, 1, '#9a6a46');
    px(c, 6, 56, 52, 22, '#5a3a26');
    for (let x = 10; x < 56; x += 12) px(c, x, 59, 8, 15, '#4a2f1f');
    // 술통과 선반
    px(c, 8, 22, 48, 2, '#2e1d13');
    [[12, 14, '#c0392b'], [20, 15, '#2e86c1'], [28, 13, '#27ae60'], [40, 14, '#d9a441']].forEach(([x, y, col]) => {
      px(c, x, y, 4, 8, col); px(c, x + 1, y - 2, 2, 2, col); px(c, x + 1, y + 1, 1, 3, '#ffffff55');
    });
    px(c, 46, 40, 10, 10, '#7a5236'); px(c, 46, 43, 10, 1, '#2e1d13'); px(c, 46, 47, 10, 1, '#2e1d13');
    // 의뢰 게시판 프레임
    px(c, 116, 16, 40, 30, '#2e1d13');
    px(c, 118, 18, 36, 26, '#b07c45');
    // 벽난로
    const fx2 = 268;
    px(c, fx2, 30, 44, 46, '#5c5c66');
    for (let y = 30; y < 76; y += 5) for (let x = fx2 + ((y / 5) % 2 ? 0 : 5); x < fx2 + 44; x += 10) px(c, x, y, 1, 5, '#44444c');
    for (let y = 30; y < 76; y += 5) px(c, fx2, y, 44, 1, '#44444c');
    px(c, fx2 - 2, 28, 48, 4, '#3a3a42');
    px(c, fx2 + 8, 46, 28, 30, '#1b1420');
    // 장작
    px(c, fx2 + 11, 70, 22, 3, '#6b4226'); px(c, fx2 + 14, 67, 16, 3, '#8a5a2b');
    return b;
  }

  // 게시판 쪽지: 그림 ui/board_note 가 있으면 그것을 (가로가 세로의 2배면 두 칸 = 쪽지 두 가지, 번갈아), 없으면 코드 쪽지.
  //  쪽지 크기는 판 간격보다 2px 작게 (코드 쪽지는 9×9)
  const NOTE_ID = 'ui/board_note';
  function drawBoard(quests, L) {
    const n = Math.min(quests, 6), [bx, by, dx, dy] = L.board;
    const note = typeof Art !== 'undefined' && Art.image ? Art.image(NOTE_ID) : null;
    const two = note && note.naturalWidth >= note.naturalHeight * 2, nw = note ? (two ? note.naturalWidth / 2 : note.naturalWidth) : 0;
    for (let i = 0; i < n; i++) {
      const x = bx + (i % 3) * dx, y = by + Math.floor(i / 3) * dy;
      if (note) {
        const sz = Math.max(9, Math.min(dx, dy) - 2);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(note, two && i % 2 ? nw : 0, 0, nw, note.naturalHeight, x, y, sz, sz);
        ctx.imageSmoothingEnabled = false;
        continue;
      }
      px(ctx, x, y, 9, 9, i % 2 ? '#efe2c0' : '#e8d5a3');
      px(ctx, x + 4, y, 1, 1, '#c0392b');
      px(ctx, x + 2, y + 3, 5, 1, '#8a7a5a'); px(ctx, x + 2, y + 5, 4, 1, '#8a7a5a');
    }
  }

  // 사람 하나를 발 위치 (fx, fy) 에 그린다 (계획 12-05 §3.3 S2). 머리 꼭대기 y 를 돌려준다 (부상 십자 자리).
  //  시트가 있으면 전신 도트 작은 판 Sprites.standee(look, 'small') — 전투 시트 대기 칸을 줄인 것(몸 약 26px). 없으면 코드 도트 16×17.
  //  걷기 그림은 그리지 않는다(모션 보류): 미끄러지며 한 걸음마다 1px 튀고, 가는 쪽으로 뒤집는다.
  //  숨쉬기: 시트 대기 칸이 2장 이상이면 그 칸을 시트 시간(ms)대로 돌리고, 한 장뿐이면 1px 오르내림.
  //  t: 이 사람의 시계(ms, 사람마다 엇갈리게 phase 를 더함)
  //  BREATHE_FRAMES = false 면 시트가 있어도 첫 칸 + 1px 오르내림 (0.4배로 줄인 숨쉬기 칸은 몸 속 음영이 조금씩 바뀌어 보인다 — 화면 보고 고를 것)
  //  act: 숨쉬기 대신 재생할 동작 { name, anim, t } (barkeepAct) — 그 동작의 칸을 시트 시간(ms)대로
  const BREATHE_FRAMES = true;
  function drawPerson(look, fx, fy, flip, moving, t, shadow = true, act = null) {
    const idle = Sprites.standeeIdle && Sprites.standeeIdle(look);
    let frame = 0, bob = 0, name = 'idle';
    if (idle && act && !moving) {
      const cnt = act.anim.to - act.anim.from + 1;
      let r = act.t;
      for (frame = 0; frame < cnt - 1 && r >= act.anim.ms[frame]; frame++) r -= act.anim.ms[frame];
      name = act.name;
    } else if (idle) {
      const cnt = idle.to - idle.from + 1;
      if (moving) bob = Math.floor(t / 110) % 2;
      else if (BREATHE_FRAMES && cnt > 1 && idle.total > 0) {
        let r = t % idle.total;
        for (frame = 0; frame < cnt - 1 && r >= idle.ms[frame]; frame++) r -= idle.ms[frame];
      } else bob = Math.floor(t / 880) % 2;
    }
    const img = idle && Sprites.standee(look, 'small', frame, name);
    if (!img) {
      // 코드 도트: 프레임 0/1 숨쉬기, 2 걷기. 왼쪽 위 = 발 - (8, 16)
      const f = moving ? (Math.floor(t / 110) % 2 ? 2 : 0) : (t % 880 < 440 ? 0 : 1);
      if (shadow) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(fx - 5, fy - 1, 10, 2); }
      ctx.drawImage(Sprites.merc(look, 1, f, flip), fx - 8, fy - 16);
      return fy - 15;
    }
    const [ox, oy] = img.foot, w = img.width;
    if (shadow) {
      // 그림자: 몸 폭에 맞춘 납작한 타원 (가운데 12px, 위아래 줄 8px)
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(fx - 6, fy - 1, 12, 1); ctx.fillRect(fx - 4, fy - 2, 8, 1); ctx.fillRect(fx - 4, fy, 8, 1);
    }
    const x = Math.round(flip ? fx - (w - ox) : fx - ox), y = Math.round(fy - oy) - bob;
    if (flip) {
      ctx.save(); ctx.translate(x + w, y); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0); ctx.restore();
    } else ctx.drawImage(img, x, y);
    return y + img.top;
  }

  // 일러스트 벽난로: 낮 그림은 불이 꺼져 있으므로 아무것도 덧그리지 않고, 밤 그림은 그림 속 불 위에
  // 따뜻한 빛만 은은하게 일렁이게 한다 (1px 불꽃 막대를 그리면 바코드처럼 보인다)
  function drawHearthGlow(L) {
    if (!night) return;
    const [, , gx, gy] = L.fire;
    const f = 0.5 + 0.5 * Math.sin(tick * 0.9) * Math.sin(tick * 0.37 + 1.3);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const core = ctx.createRadialGradient(gx, gy - 12, 2, gx, gy - 12, 22 + f * 3);
    core.addColorStop(0, `rgba(255, 170, 70, ${0.10 + f * 0.07})`);
    core.addColorStop(1, 'rgba(255, 140, 50, 0)');
    ctx.fillStyle = core;
    ctx.fillRect(gx - 30, gy - 42, 60, 60);
    ctx.restore();
    // 바닥에 비치는 불빛
    const floor = ctx.createRadialGradient(gx, gy + 6, 4, gx, gy + 6, 56);
    floor.addColorStop(0, `rgba(242, 150, 60, ${0.10 + f * 0.05})`);
    floor.addColorStop(1, 'rgba(242, 150, 60, 0)');
    ctx.fillStyle = floor;
    ctx.fillRect(gx - 60, gy - 20, 120, H - gy + 20);
  }

  function drawFire(L) {
    const [fx, base, gx, gy] = L.fire;
    const cols = ['#f2c94c', '#f39c12', '#e74c3c', '#fff4b0'];
    for (let i = 0; i < 26; i++) {
      const x = fx + Math.floor(cosmeticRandom() * 20);
      const h = 4 + Math.floor(cosmeticRandom() * 12);
      const y = base - h;
      px(ctx, x, y, 1, h, cols[Math.floor(cosmeticRandom() * 3)]);
    }
    px(ctx, fx + 6, base - 8 + (tick % 2), 4, 6, cols[3]);
    // 바닥에 비치는 불빛
    const glow = ctx.createRadialGradient(gx, gy, 4, gx, gy, 60);
    glow.addColorStop(0, `rgba(242, 160, 60, ${0.18 + cosmeticRandom() * 0.06})`);
    glow.addColorStop(1, 'rgba(242, 160, 60, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(220, 70, 100, 50);
  }

  // 홀에 한 번에 서 있는 단원 수 한도: 작은 판(몸 약 26px)이 앞쪽 띠(폭 약 226px)에 이보다 많으면 겹쳐 벽처럼 보인다 (검토 12-05, 31명 전원 귀환).
  // 넘치면 부상자 → 용병대장 → 나머지는 날마다 바뀌는 순서로 고르고, 남은 수는 왼쪽 위에 「숙소에서 쉬는 중」으로 적는다
  const HALL_MAX = 12;
  let offstage = 0;
  function hallPick(mercs) {
    const present = mercs.filter((m) => m.status !== 'quest');
    offstage = Math.max(0, present.length - HALL_MAX);
    if (!offstage) return present;
    const day = (Game.state && Game.state.day) | 0;
    const cap = (m) => (typeof Game.isCaptain === 'function' && Game.isCaptain(m) ? 1 : 0);
    const mix = (m) => Math.imul((m.id | 0) + day * 7919, 2654435761) >>> 0;
    return present.slice().sort((p, q) => (q.status === 'injured') - (p.status === 'injured') || cap(q) - cap(p) || mix(p) - mix(q)).slice(0, HALL_MAX);
  }

  function syncActors(mercs) {
    const present = hallPick(mercs);
    const ids = new Set(present.map((m) => m.id));
    for (const id of [...actors.keys()]) if (!ids.has(id)) actors.delete(id);
    present.forEach((m) => {
      if (!actors.has(m.id)) {
        const p = spot(LAYOUT[layoutName], null);
        actors.set(m.id, {
          x: p.x, y: p.y, tx: 0, ty: 0, flip: cosmeticRandom() < 0.5,
          wait: cosmeticInt(5, 30), phase: cosmeticInt(0, 3),
        });
        const a = actors.get(m.id); a.tx = a.x; a.ty = a.y;
      }
    });
  }

  function update() {
    if (!Game.state) return;
    const L = LAYOUT[layoutName];
    syncActors(Game.state.mercs);
    Game.state.mercs.forEach((m) => {
      const a = actors.get(m.id);
      if (!a) return;
      if (m.status === 'injured') {
        // 부상자는 벽난로 앞에서 쉰다
        a.tx = L.rest[0] + (m.id % 3) * 8; a.ty = L.rest[1] - 16 + (m.id % 2) * 8;
      } else if (a.wait > 0) {
        a.wait--;
        return;
      }
      const dx = a.tx - a.x, dy = a.ty - a.y;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) {
        if (m.status !== 'injured') {
          const p = spot(L, a);
          a.tx = p.x; a.ty = p.y;
          a.wait = cosmeticInt(15, 60);
        }
        return;
      }
      // 식탁 사이(발 y < band)에서는 옆으로 가지 않는다: 옆으로 갈 일이 남았으면 먼저 앞쪽 띠로 내려온다
      let ddy = dy;
      if (L.band && Math.abs(dx) >= 1) ddy = Math.max(a.ty, L.band - 16) - a.y;
      if (!L.band || Math.abs(dx) < 1 || a.y + 16 >= L.band) a.x += Math.sign(dx) * Math.min(Math.abs(dx), 2);
      a.y += Math.sign(ddy) * Math.min(Math.abs(ddy), 1);
      if (dx !== 0) a.flip = dx < 0;
      a.moving = true;
    });
  }

  function draw() {
    const art = guildArt(), room = art || bg;
    const name = art ? 'art' : 'code';
    if (name !== layoutName) { layoutName = name; actors.clear(); } // 가구 위치가 바뀌면 단원 자리도 새로
    const L = LAYOUT[layoutName];
    ctx.drawImage(room, 0, 0, W, H);
    if (!Game.state) return;
    drawBoard(Game.state.contracts.length, L);
    if (layoutName === 'art') drawHearthGlow(L); else drawFire(L);
    // 주점 주인 NPC: 그림 sheet/npc/barkeep 가 오면 그것(전신 도트 작은 판), 그 전에는 코드 도트(궁수 틀). 발 = keep + (8, 16)
    drawPerson(BARKEEP, L.keep[0] + 8, L.keep[1] + 16, false, false, tick * 110, false, barkeepAct(tick * 110));
    const [cx, cy, cw, ch] = L.counter;
    ctx.drawImage(room, cx * room.width / W, cy * room.height / H, cw * room.width / W, ch * room.height / H, cx, cy, cw, ch); // 카운터를 앞에 다시 그림

    const list = Game.state.mercs
      .map((m) => ({ m, a: actors.get(m.id) }))
      .filter((o) => o.a)
      .sort((p, q) => p.a.y - q.a.y);
    list.forEach(({ m, a }) => {
      const moving = (Math.abs(a.tx - a.x) >= 1 || Math.abs(a.ty - a.y) >= 1) && m.status !== 'injured';
      // 발 위치 = 자리 왼쪽 위 + (8, 16) (예전 16×17 코드 도트의 발 — 바닥 띠·쉬는 자리 값이 이 기준)
      const fx = Math.round(a.x) + 8, fy = Math.round(a.y) + 16;
      const top = drawPerson(m.look, fx, fy, a.flip, moving, (tick + a.phase) * 110);
      if (m.status === 'injured') {
        // 부상 표시 (CG5): ui_icons 'injured' 칸 (붕대·물약, 1px 테두리 12+2px — UI 글·전투와 같은 그림). 아틀라스가 없거나 아직 안 불러졌으면 코드 십자 8px
        const bob = tick % 6 < 3 ? 0 : 1;
        const ic = (typeof Art !== 'undefined' && Art.uiIcon && Art.uiIcon('injured', 12, true)) || Sprites.icon('cross', 1);
        ctx.drawImage(ic, fx - (ic.width >> 1), top - 2 - ic.height + bob);
      }
    });
    // 의뢰 중 인원 표시
    const away = Game.state.mercs.filter((m) => m.status === 'quest').length;
    const lines = [away ? `의뢰 수행 중: ${away}명` : null, offstage ? `숙소에서 쉬는 중: ${offstage}명` : null].filter(Boolean);
    lines.forEach((t, i) => {
      ctx.font = '8px Galmuri11, monospace';
      px(ctx, 4, 4 + i * 11, Math.ceil(ctx.measureText(t).width) + 7, 10, '#1b1420');
      ctx.fillStyle = '#f2c94c';
      ctx.textBaseline = 'top';
      ctx.fillText(t, 7, 5 + i * 11);
    });
  }

  return { init };
})();
