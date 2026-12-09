// MOR: 전투 사기 게이지 (docs/plans/2026-12-09_morale.md, 주인 12-09).
// 두 편이 사기 저장고(0~100)를 하나씩 가진다. 체력은 사기 계산에 한 번도 들어가지 않는다 — 사건(쓰러짐·대장·보스·배신·기술)으로만 움직인다.
// 사기가 0 에서 HOLD 초를 버티지 못하면 그 편의 겁 없지 않은 무리가 모두 떠난다 (지휘자가 서 있으면 후퇴, 없으면 패주).
// 겁 없는 적(보스 + 늪 슬라임·망령·해골 병사·리치의 망령)은 저장고에 들지 않고, 그 무리는 옛 머릿수 규칙으로 「무너짐」.
// 옛 편성(spec.mr 없음)은 이 파일을 읽지 않는다 — js/battle.js 의 옛 후퇴·패주 규칙 그대로 (기록 해시 그대로).
// 손잡이는 js/stats.js Stats.MOR (MOR_ON=0 이면 새 편성에도 mr 이 붙지 않는다). 난수를 쓰지 않는다. 값은 0.1 단위.
'use strict';

const Morale = (() => {
  const K = () => Stats.MOR;
  const on = () => !!(typeof Stats !== 'undefined' && Stats.MOR && Stats.MOR.ON);
  // 겁 없는 괴물 (js/content.js FEARLESS_ENEMIES — 주인 결정 1). 보스는 따로 (u.boss)
  const FEARLESS = new Set(typeof FEARLESS_ENEMIES !== 'undefined' ? FEARLESS_ENEMIES : ['늪 슬라임', '망령', '해골 병사', '리치의 망령']);
  // 사기형 외침 (자기 쪽 북돋기 특기 — 계획서 표). 방어형(철벽 방진·룬의 가호·얼음 벽·룬 결계·겨울 맹세)은 넣지 않는다
  const CRY = new Set(['노병의 호통', '전투의 노래', '돌격 나팔', '방진 명령', '왕실 근위 방진', '전쟁 함성', '초원의 기수']);
  // 패시브 이름 → 사기 표시 (편성의 p 에 이름이 굳어 있다)
  const P_TAG = { '노병의 관록': 'vet', '행군가': 'march', '성전의 맹세': 'oath', '군세 통솔': 'warlord', '성전의 기세': 'zeal', '광폭': 'berserk', '끝까지 선다': 'stand' };
  // 특성 → 사기 표시 (편성의 mt 에 굳힌다 — Game.traitsOf)
  const T_TAG = { coward: 'coward', gloomy: 'gloomy', brave: 'brave', cheerful: 'cheerful', loyal: 'loyal', berserker: 'berserk', captain: 'call', warcry: 'warcry', commander: 'cmd' };
  const r1 = (v) => Math.round(v * 10) / 10;
  const clampV = (v, a, b) => Math.max(a, Math.min(b, v));
  const kindOf = (g) => g.kind || (g.side === 1 ? 'foe' : g.player ? (g.ext ? 'ext' : 'own') : 'support');
  const fearless = (u) => !!(u.boss || (u.mon && FEARLESS.has(u.mon)));

  // ───────── 편성 (js/muster.js) ─────────
  // 유닛 무게: 단원·외부 용병단·적 1, 신병(수습)·지원군·마을 병사 W_SUPPORT, 소환수·겁 없는 유닛 0
  function weightOf(u, g) {
    if (u.summon || fearless(u)) return 0;
    return u.recruit || kindOf(g) === 'support' ? K().W_SUPPORT : 1;
  }
  // 굳힌 편성에 사기 정보를 적는다: spec.mr = 1, 유닛 fl(겁 없음)·mw(무게, 1 이 아닐 때)·mt(사기 특성), spec.mor { s: [우리, 적], why }.
  // game: 단원의 의욕(m.morale)·특성을 읽는다 (없으면 시작값 항목 없이). 같은 편성에 두 번 불러도 같다
  function prep(spec, game) {
    if (!spec || !spec.groups) return spec;
    const M = K(), mercs = game && game.state && game.state.mercs ? game.state.mercs : [];
    const byId = new Map(mercs.map((m) => [m.id, m]));
    let morSum = 0, morN = 0, cmd = false, cohSum = 0, cohN = 0, hero = false;
    spec.groups.forEach((g) => {
      if (g.kind === 'own' && g.cohesion != null) { cohSum += g.cohesion; cohN++; }
      g.units.forEach((u) => {
        if (!u) return;
        if (fearless(u)) u.fl = 1; else delete u.fl;
        const w = weightOf(u, g);
        if (w !== 1) u.mw = w; else delete u.mw;
        const m = u.id && g.side === 0 ? byId.get(u.id) : null;
        if (m) {
          const ts = (game.traitsOf ? game.traitsOf(m) : [m.trait]).filter((k) => T_TAG[k]);
          if (ts.length) u.mt = ts; else delete u.mt;
          if (g.kind === 'own' && !u.recruit && typeof m.morale === 'number') { morSum += m.morale; morN++; }
          if (ts.includes('commander')) cmd = true;
        }
        if (g.side === 1 && !u.boss && u.unique && u.named) hero = true;   // 이름 있는 영웅·장군·챔피언 (봉인의 속삭임 부장, 결전 장수)
      });
    });
    const why = {};
    let s0 = M.START;
    if (M.G0) {
      if (morN) why.mor = r1(clampV((morSum / morN - M.G0_MOR[0]) * M.G0_MOR[1], -M.G0_MOR[2], M.G0_MOR[2]));
      if (cohN) why.coh = r1(clampV((cohSum / cohN - M.G0_COH[0]) * M.G0_COH[1], -M.G0_COH[2], M.G0_COH[2]));
      if (cmd) why.cmd = M.G0_CMD;
      s0 = r1(clampV(s0 + (why.mor || 0) + (why.coh || 0) + (why.cmd || 0), M.G0_CLAMP[0], M.G0_CLAMP[1]));
    }
    const s1 = r1(M.START + (hero ? M.FOE_HERO : 0));
    if (hero) why.hero = M.FOE_HERO;
    spec.mr = 1;
    spec.mor = { s: [s0, s1], why };
    return spec;
  }

  // ───────── 전투 (js/battle.js) ─────────
  // st 에 사기 상태를 만든다. mor: 편성의 spec.mor (굴림 재생은 null — 시작값 START), H: 전투 도우미 { res(u) → 기절 저항 0~1 }
  function init(st, mor, H) {
    const M = K();
    const S = { H, P: [0, 0], s: [M.START, M.START], N: [0, 0], floor: [null, null], hold: [null, null], gone: [false, false],
      lastDown: [-99, -99], marchNext: 0, aweNext: 5, aweSum: 0, note: [-99, -99], log: [], warn: new Map(), cowardOut: new Set(), how: null, wav: [false, false] };
    if (mor && mor.s) S.s = mor.s.slice();
    S.P = S.s.slice();
    st.units.forEach((u) => {
      const g = u.g;
      u.mfl = u.fl != null ? !!u.fl : fearless(u);
      u.mw = u.summon ? 0 : u.mw != null ? u.mw : weightOf(u, g);
      if (u.mfl) u.mw = 0;
      const tag = {};
      if (u.pv) u.pv.names.forEach((n) => { if (P_TAG[n]) tag[P_TAG[n]] = 1; });
      (u.mt || []).forEach((k) => { if (T_TAG[k]) tag[T_TAG[k]] = 1; });
      u.mtag = tag;
      u.mlost = 0; u.mcry = 0; u.mkill = 0;
      if (!u.summon) S.N[u.side] += u.mw;
    });
    st.groups.forEach((g) => {
      g.mkind = kindOf(g);
      g.mn0 = g.units.length;
      g.mfl = !!(g.units[0] && g.units[0].mfl);   // 겁 없는 무리: 우두머리가 겁 없으면 (보스 무리·언데드 무리) — 옛 머릿수 규칙으로 「무너짐」
    });
    // 본대 대장 (★ 충격 CAPT): 우리 첫 직속 용병단의 대장, 적 첫 무리의 우두머리. 나머지 무리 대장은 CAPT2
    [0, 1].forEach((side) => {
      const g = st.groups.find((x) => x.side === side && (side === 1 || x.mkind === 'own') && !x.mfl);
      if (g) g.mmain = true;
    });
    // 저장고가 비어 있는 편(겁 없는 무리만)은 사기로 움직이지 않는다
    S.pool = [S.N[0] > 0, S.N[1] > 0];
    st.mor = S;
    return S;
  }
  const standing = (u) => u.alive && !u.fled && !u.g.routed;
  // 편 배율: 서 있는 유닛의 기술·특성 (특성 몫은 편마다 ±TRAIT_CAP)
  function mulOf(st, side) {
    const M = K();
    let loss = 1, gain = 1, tl = 0, tg = 0, vet = false, stand = false, call = false, oath = false;
    for (const u of st.units) {
      if (u.side !== side || !standing(u) || u.summon) continue;
      const t = u.mtag;
      if (t.vet) vet = true;
      if (t.stand) stand = true;
      if (t.call) call = true;
      if (t.oath) oath = true;
      for (const k in M.TRAIT) if (t[k]) { tl += M.TRAIT[k][0]; tg += M.TRAIT[k][1]; }
    }
    if (vet) loss *= M.VET;
    if (stand) loss *= M.STAND;
    if (call) loss *= M.CAPTAIN_CALL;
    if (oath) gain *= M.OATH;
    loss *= 1 + clampV(tl, -M.TRAIT_CAP, M.TRAIT_CAP);
    gain *= 1 + clampV(tg, -M.TRAIT_CAP, M.TRAIT_CAP);
    return { loss, gain };
  }
  // 공포 저항: 서 있는 아군의 평균 기절 저항 (기절 면역 1), FEAR_RES_MAX 상한
  function fearRes(st, side) {
    let n = 0, s = 0;
    for (const u of st.units) if (u.side === side && standing(u) && !u.summon) { n++; s += st.mor.H.res(u, st.t); }
    return n ? Math.min(K().FEAR_RES_MAX, s / n) : 0;
  }
  const SIDE = ['아군', '적'];
  // 사기 바꾸기. mul: 'loss'/'gain' 편 배율을 곱한다 (false 면 그대로). -> 실제 변화
  function change(st, side, d, cause, mul = true) {
    const S = st.mor, M = K();
    if (!S || !S.pool[side] || S.gone[side] || !d) return 0;
    if (mul) { const m = mulOf(st, side); d *= d < 0 ? m.loss : m.gain; }
    d = r1(d);
    if (!d) return 0;
    const p = S.P[side], fl = S.floor[side] && S.floor[side].until > st.t ? S.floor[side].v : 0;
    const np = r1(clampV(p + d, Math.min(p, fl), M.MAX));
    const real = r1(np - p);
    if (!real) return 0;
    S.P[side] = np;
    S.log.push({ t: +st.t.toFixed(2), s: side, d: real, c: cause, p: np });
    // 알림 줄 (보이기만 — st.events 는 기록·해시 밖). good: 우리 쪽에서 보아 좋은 소식인가 (소식 줄 색)
    const good = (side === 0) === (real > 0);
    if (real > 0 && S.hold[side] != null) {
      S.hold[side] = null;
      note(st, side, `${SIDE[side]} 사기 바닥에서 버텨 냈다 (${num(np)})`, true, good);
    } else if (np <= 0 && S.hold[side] == null) {
      S.hold[side] = st.t;
      note(st, side, `${SIDE[side]} 사기 바닥…`, true, good);
    } else {
      const cross = (p > M.WAVER && np <= M.WAVER) || (p <= 0) !== (np <= 0);
      if (Math.abs(real) >= M.NOTE[0] || cross) note(st, side, `${causeText(cause, side, real)} — ${SIDE[side]} 사기 ${real > 0 ? '+' : '−'}${num(Math.abs(real))} → ${num(np)}${cross && np <= M.WAVER && np > 0 ? ' (흔들림)' : ''}`, cross, good);
    }
    return real;
  }
  function note(st, side, text, force, good) {
    const S = st.mor;
    if (!force && st.t - S.note[side] < K().NOTE[1]) return;
    S.note[side] = st.t;
    st.events.push({ t: st.t, kind: 'mor', side, text, p: S.P.slice(), ...(good != null ? { good } : {}) });
  }
  // 보이는 사기 숫자 (0.1 단위 값을 정수로, 0 보다 크면 적어도 1 — 「0」은 바닥일 때만). 화면·보고서가 같이 쓴다
  const num = (v) => (v > 0 && v < 1 ? 1 : Math.round(v));
  // 원인 (rec.mlog 의 c) → 보이는 글 (알림 줄·결과 보고서). 이름이 있으면 이름까지 (「철검단 대장 쓰러짐」「학살자 고블린 왕 쓰러짐」).
  // side·d (있으면): 그 변화를 받은 편과 크기 — 상대 편에서 일어난 일로 오른 사기(적이 쓰러져 아군 +)는 「적 …」, 상대가 건 것(함성·군세 통솔·포효)은 「적의 …」로 읽히게
  const OPP_FALL = { down: 1, capt: 1, slayer: 1, boss: 1, fearless: 1 }, OPP_DID = { shout: 1, warlord: 1, roar: 1 };
  function causeText(c, side, d) {
    if (!c) return '';
    const i = c.indexOf(':'), k = i < 0 ? c : c.slice(0, i), a = i < 0 ? '' : c.slice(i + 1);
    const j = (w, x, y) => (typeof josa === 'function' ? josa(w, x, y) : x);
    const T = { down: a ? `${a} 쓰러짐` : '한 명 쓰러짐', capt: a ? `${a} 대장 쓰러짐` : '대장 쓰러짐', slayer: `학살자 ${a ? `${a} ` : ''}쓰러짐`, kill: '처치',
      boss: a ? `보스 ${a} 쓰러짐` : '보스 쓰러짐', bossSide: a ? `보스 ${a}${j(a, '을', '를')} 잃음` : '보스를 잃음', fearless: '겁 없는 무리 무너짐',
      betray: '배신', lone: '마지막 한 명이 물러남', revive: a ? `${a} 다시 일어섬` : '다시 일어섬', dawn: '새벽의 부활', undying: '서른 번의 전쟁', ballad: '영웅의 발라드', shout: '함성',
      warlord: '군세 통솔', zeal: '처치의 기세', cry: '외침', march: '행군가', awe: '보스의 위압', bossHit: '보스의 일격', roar: '포효' };
    const t = T[k] || k;
    if (side !== 0 && side !== 1 || !d) return t;
    if (d > 0 && OPP_FALL[k]) return `${SIDE[1 - side]} ${t}`;
    if (d < 0 && OPP_DID[k]) return `${SIDE[1 - side]}의 ${t}`;
    return t;
  }

  // 한 명이 쓰러졌다 (damage 의 처치 자리, src.kills 를 올린 뒤). v: 쓰러진 유닛, src: 쓰러뜨린 유닛 (없을 수 있다)
  function down(st, v, src) {
    const S = st.mor, M = K();
    if (!S || v.summon) return;
    const vs = v.side, os = 1 - vs;
    S.lastDown[vs] = st.t;
    // 처치 가중: 죽인 유닛이 이번 처치 전에 쌓은 처치 수 (군세 통솔 +2, 약탈의 밤 동안 +1)
    let Kk = 0, berserk = false;
    if (src) {
      Kk = src.kills - 1 + (src.mtag && src.mtag.warlord ? M.WARLORD[0] : 0) + (src.g.lootUntil > st.t ? M.PLUNDER : 0);
      berserk = !!(src.mtag && src.mtag.berserk && src.side === os && S.P[os] <= M.BERSERK);
    }
    const kw = 1 + M.KILLW * Math.min(Math.max(0, Kk), M.KILLW_MAX);
    let lost = 0;
    if (v.mw > 0 && S.N[vs] > 0) {
      const m = mulOf(st, vs);
      const loss = M.FALL * v.mw / S.N[vs] * kw * m.loss;
      lost += -change(st, vs, -loss, `down:${v.named || ''}`, false);
      change(st, os, loss * (berserk ? 1 : M.GAIN), `down:${v.named || ''}`);
    }
    // 학살자 쓰러짐 (처치 K_v ≥ SLAYER_MIN): 그 편 −, 쓰러뜨린 편 +
    const Kv = v.kills + (v.mtag && v.mtag.warlord ? M.WARLORD[0] : 0);
    if (Kv >= M.SLAYER_MIN) {
      const x = M.SLAYER * Math.min(Kv, M.KILLW_MAX), who = v.named || (v.mon || '');
      lost += -change(st, vs, -x, `slayer:${who}`);
      change(st, os, x, `slayer:${who}`);
    }
    // 대장 쓰러짐 (보스·겁 없는 우두머리는 아래 보스 규칙): 부관이 서 있으면 절반, 지휘를 이은 사람이 서 있으면 0, 의리 단원마다 −1
    if (v.captain && !v.mfl) {
      const g = v.g, [a, b] = g.mmain ? M.CAPT : M.CAPT2;
      // 지휘를 이을 사람 (기사단 전법): g.heir 는 다음 tick 에 정해지므로 여기서 직접 찾는다
      const heir = g.units.some((q) => q !== v && q.alive && !q.fled && q.pv && q.pv.succeed);
      const aideU = g.units.find((q) => q !== v && q.aide && q.alive && !q.fled), aide = !!aideU;
      const k = heir ? 0 : aide ? M.CAPT_AIDE : 1;
      // ☆ 부관이 지휘를 잇는다 (소식 줄 — 보이기만. 기호 보기는 대장이 쓰러진 무리의 부관 별을 ☆ 로 그린다)
      if (!heir && aideU) {
        const who = `${vs === 1 ? '적 ' : ''}부관${aideU.named ? ` ${aideU.named}${josaOf(aideU.named)}` : '이'}`;
        st.events.push({ t: st.t, kind: 'mor', side: vs, good: vs === 1, text: `${who} 지휘를 잇는다` });
      }
      if (k) {
        let loyal = 0;
        for (const u of st.units) if (u.side === vs && standing(u) && u.mtag && u.mtag.loyal) loyal++;
        const x = Math.max(0, a * k - Math.min(loyal, M.LOYAL_MAX));
        lost += -change(st, vs, -x, `capt:${g.name}`);
        change(st, os, b * k, `capt:${g.name}`);
      }
    }
    // 보스가 쓰러짐: 상대 편 +BOSS, 보스 편(겁 없지 않은 유닛) −BOSS
    if (v.boss) {
      change(st, os, M.BOSS, `boss:${v.mon || v.named || ''}`);
      change(st, vs, -M.BOSS, `bossSide:${v.mon || v.named || ''}`);
    }
    v.mlost = (v.mlost || 0) + lost;
    if (src && !src.summon && src.side === os) {
      // 성전의 기세·전쟁 함성: 처치마다 우리 +. 군세 통솔: 처음 5처치까지 처치마다 적 사기 − (공포 저항)
      if (src.mtag.zeal || src.mtag.warcry) change(st, os, M.ZEAL, 'zeal');
      if (src.mtag.warlord && src.mkill < M.WARLORD[2]) { src.mkill++; change(st, vs, -M.WARLORD[1] * (1 - fearRes(st, vs)), 'warlord', false); }
    }
  }
  // 되살리기 (궁극기 — 야전 수술·새벽의 부활): 그 쓰러짐으로 잃은 값의 절반을 돌려받는다
  function revive(st, q) {
    const S = st.mor;
    if (!S || !q.mlost) return;
    change(st, q.side, q.mlost * K().REVIVE, `revive:${q.named || ''}`, false);
    q.mlost = 0;
  }
  function dawn(st, u, n) { if (st.mor && n >= 2) change(st, u.side, K().DAWN, 'dawn'); }
  // 궁극기: 서른 번의 전쟁(undying) · 영웅의 발라드(ballad) · 정복자의 함성 / 성전의 함성(conquer)
  function ult(st, u, fx, D, pw, x) {
    const S = st.mor, M = K();
    if (!S) return;
    if (fx === 'undying') {
      change(st, u.side, M.UNDYING[0], 'undying');
      S.floor[u.side] = { v: M.UNDYING[1], until: st.t + D.dur };
    } else if (fx === 'ballad') {
      change(st, u.side, M.BALLAD[0] + M.BALLAD[1] * (x || 0), 'ballad');
      const f = S.floor[u.side];
      S.floor[u.side] = { v: Math.max(M.BALLAD[2], f && f.until > st.t ? f.v : 0), until: Math.max(st.t + D.dur, f && f.until > st.t ? f.until : 0) };
    } else if (fx === 'conquer') {
      const v = (M.SHOUT[u.ult && u.ult.key] || M.SHOUT.crusader) * (pw || 1);
      change(st, 1 - u.side, -v * (1 - fearRes(st, 1 - u.side)), 'shout', false);
    }
  }
  // 사기형 외침 (자기 쪽 북돋기 특기): 쓸 때마다 +, 쓰는 사람마다 전투당 상한
  function cry(st, u, sk) {
    if (!st.mor || !CRY.has(sk.name)) return;
    const M = K(), x = Math.min(M.CRY[0], M.CRY[1] - u.mcry);
    if (x <= 0) return;
    u.mcry += x;
    change(st, u.side, x, 'cry');
  }
  // 보스 특기가 우리 n명 이상을 맞히면 −, 큰 몬스터 포효가 맞히면 − (공포 저항)
  function hits(st, u, sk, n) {
    const S = st.mor, M = K();
    if (!S || u.side !== 1 || !n) return;
    const os = 0;
    if (u.boss && sk === u.skills[1] && n >= M.BOSS_HIT[1]) change(st, os, -M.BOSS_HIT[0] * (1 - fearRes(st, os)), 'bossHit', false);
    else if (u.bigMon && !u.boss && sk.name === '포효') change(st, os, -M.ROAR * (1 - fearRes(st, os)), 'roar', false);
  }
  // 배신: 우리 −, 적 + . 돌아선 무리의 무게는 적 N 에 더한다
  function betray(st, g) {
    const S = st.mor, M = K();
    if (!S) return;
    g.units.forEach((u) => { S.N[1] += u.mw; });
    S.pool[1] = S.N[1] > 0;
    g.mkind = 'foe'; g.mmain = false;
    change(st, 0, -M.BETRAY[0], 'betray');
    change(st, 1, M.BETRAY[1], 'betray');
  }

  // 지휘자가 서 있는가 (질서 있는 후퇴): 우리 — 용병단 대장·부관·지휘를 이은 사람, 적 — 무리 우두머리·부관
  function commander(st, side) {
    for (const u of st.units) {
      if (u.side !== side || !u.alive || u.fled || u.summon || u.mfl) continue;
      if (u.aide || u === u.g.heir) return true;
      if (u.captain && (side === 1 ? true : u.g.mkind === 'own' || u.g.mkind === 'ext')) return true;
    }
    return false;
  }
  // 그 편의 겁 없지 않은 무리가 모두 떠난다
  function collapse(st, side) {
    const S = st.mor;
    const orderly = commander(st, side);
    S.gone[side] = true;
    st.groups.forEach((g) => {
      if (g.side !== side || g.routed || g.mfl) return;
      g.routed = true; g.morder = orderly;
    });
    if (side === 0) st.end = orderly ? 'retreat' : 'rout';
    else S.how = orderly ? 'withdraw' : 'rout';
    st.events.push({ t: st.t, kind: 'mor', side, text: `${SIDE[side]} 사기 바닥 — ${SIDE[side]} ${orderly ? '후퇴' : '패주'}!`, p: S.P.slice(), end: true });
  }

  // 한 틱 (js/battle.js step — 옛 후퇴·패주 검사 자리). 시계(행군가·보스 위압), 외톨이·신병 규칙, 겁 없는 무리의 머릿수 규칙, 겁쟁이, 바닥 버티기·무너짐
  function tick(st, groupAlive) {
    const S = st.mor, M = K(), t = st.t;
    // 행군가: 서 있는 동안, 최근 MARCH[2]초에 우리 쪽 쓰러짐이 없으면 MARCH[1]초마다 + (출발값까지만)
    if (t >= S.marchNext) {
      S.marchNext = t + M.MARCH[1];
      [0, 1].forEach((side) => {
        if (t - S.lastDown[side] < M.MARCH[2] || S.P[side] >= S.s[side]) return;
        if (!st.units.some((u) => u.side === side && standing(u) && u.mtag && u.mtag.march)) return;
        change(st, side, Math.min(M.MARCH[0], S.s[side] - S.P[side]), 'march', false);
      });
    }
    // 보스 위압: 적 보스가 서 있는 동안 우리 − (전투당 상한, 공포 저항)
    if (t >= S.aweNext) {
      S.aweNext = t + M.BOSS_AWE[1];
      if (S.aweSum < M.BOSS_AWE[2] && st.units.some((u) => u.side === 1 && u.boss && standing(u))) {
        const x = Math.min(M.BOSS_AWE[0], M.BOSS_AWE[2] - S.aweSum);
        S.aweSum += x;
        change(st, 0, -x * (1 - fearRes(st, 0)), 'awe', false);
      }
    }
    st.groups.forEach((g) => {
      if (g.routed) return;
      const live = groupAlive(g), alive = live.length, n = g.units.length;
      if (!alive) { g.routed = true; return; }
      // 지휘 승계 (기사단 전법): 대장이 쓰러진 그 틱에 잇는다 (옛 규칙과 같은 자리)
      if (st.pp && !g.captain.alive && !(g.heir && g.heir.alive && !g.heir.fled)) {
        g.heir = st.provMisc.find((q) => q.pv.succeed && q.g === g && q.alive && !q.fled) || null;
      }
      if (g.mfl) {
        // 겁 없는 무리: 옛 머릿수 규칙 그대로 (routMul·routBoost·noRoutUntil 은 읽지 않는다), 이름만 「무너짐」. 상대 편 +FEARLESS
        if (alive / n < 0.3 || (!g.captain.alive && !(g.heir && g.heir.alive) && alive / n < 0.55)) {
          g.routed = true;
          st.events.push({ t, text: `${g.name} 무너짐!`, side: g.side, kind: 'mor' });
          change(st, 1 - g.side, M.FEARLESS, 'fearless');
        }
        return;
      }
      // 신병만 남으면: 직속 용병단의 신병 아닌 단원이 모두 쓰러지면 채워 넣은 신병은 물러난다
      if (g.mkind === 'own' && g.units.some((u) => u.recruit) && !g.units.some((u) => !u.recruit && u.alive && !u.fled)) {
        g.routed = true; g.morder = true;
        st.events.push({ t, text: `${g.name} 신병들이 물러난다`, side: g.side, kind: 'mor' });
        return;
      }
      // 외톨이: LONE_MIN 명 이상으로 시작한 무리에 1명만 남으면 물러난다 — 그 편 사기가 LONE 이상이면 끝까지 싸운다
      if (n >= M.LONE_MIN && alive === 1 && S.pool[g.side] && S.P[g.side] < M.LONE) {
        const u = live[0];
        g.routed = true; g.morder = !!(u.captain || u.aide || u === g.heir);
        st.events.push({ t, text: `${g.name} 마지막 한 명이 물러난다`, side: g.side, kind: 'mor' });
        change(st, g.side, -M.LONE_LOSS, 'lone');
      }
    });
    // 겁쟁이: 편 사기 COWARD[0] 이하면 COWARD[1]초 경고 뒤 혼자 달아남 (용병단마다 1명, 적에게 사기를 주지 않는다)
    [0, 1].forEach((side) => {
      if (S.gone[side] || S.P[side] > M.COWARD[0]) { S.warn.forEach((w, u) => { if (u.side === side) S.warn.delete(u); }); return; }
      for (const u of st.units) {
        if (u.side !== side || !u.mtag || !u.mtag.coward || !standing(u) || u.captain || u.aide || S.cowardOut.has(u.g)) continue;
        const w = S.warn.get(u);
        if (w == null) { S.warn.set(u, t); st.events.push({ t, text: `${u.named || '아군'}${u.named ? josaOf(u.named) : ''} 겁에 질려 머뭇거린다`, side, kind: 'mor' }); }
        else if (t - w >= M.COWARD[1] - 1e-9) {
          S.warn.delete(u); S.cowardOut.add(u.g);
          u.fled = true; u.mcow = true;
          st.events.push({ t, text: `${u.named || '아군'}${u.named ? josaOf(u.named) : ''} 겁에 질려 달아난다`, side, kind: 'mor' });
        }
      }
    });
    // 바닥 버티기 → 무너짐. 두 편이 같은 틱에 무너지면 방어하는 쪽(버티는 의뢰면 우리, 아니면 적)이 버틴다
    const due = [0, 1].filter((side) => !S.gone[side] && S.hold[side] != null && t - S.hold[side] >= M.HOLD - 1e-9);
    if (due.length === 2) {
      const def = st.rule === 'hold' ? 0 : 1;
      S.hold[def] = t;
      collapse(st, 1 - def);
    } else if (due.length === 1) collapse(st, due[0]);
    // 우리 편 무리가 모두 떠났는데(외톨이·신병 규칙) 끝 코드가 없으면: 지휘자가 서 있으면 후퇴, 없으면 패주
    if (!st.end && !st.groups.some((g) => g.side === 0 && !g.routed && groupAlive(g).length) && st.units.some((u) => u.side === 0 && u.alive && !u.fled && !u.summon)) {
      st.end = commander(st, 0) ? 'retreat' : 'rout';
    }
  }
  const josaOf = (w) => (typeof josa === 'function' ? josa(w, '이', '가') : '');

  // 기록 덧붙임 (해시 밖): mlog 가장 큰 변화 MLOG개 (시각순), how (적이 질서 있게 물러났으면 'withdraw'), wd (기록 줄마다 'o' 후퇴 · 'r' 패주 · 'c' 겁쟁이 달아남 · ''), mor 끝 사기
  function recordOf(st) {
    const S = st.mor, M = K();
    const mlog = S.log.slice().sort((a, b) => Math.abs(b.d) - Math.abs(a.d) || a.t - b.t).slice(0, M.MLOG).sort((a, b) => a.t - b.t)
      .map((x) => ({ t: x.t, s: x.s, d: x.d, c: x.c }));
    const wd = [];
    st.groups.forEach((g) => g.units.forEach((u) => wd.push(!u.alive ? '' : u.mcow ? 'c' : g.routed || u.fled ? (g.morder ? 'o' : 'r') : '')));
    return { mr: 1, mor: S.P.slice(), mlog, how: S.how, wd };
  }
  // 측정용: 사기 기록 전체 (시각, 편, 변화, 원인, 그 뒤 값)
  const fullLog = (st) => (st.mor ? st.mor.log.slice() : []);

  // 사기 규칙의 설명 글 (js/classes.js MORALE_TEXT): ON 일 때만 화면 설명을 바꾼다. 표(CAPTAIN_P 등)는 고치지 않는다 —
  // 그 표는 전투 기록의 tab(tablesDigest)에 들어가므로, 고치면 옛 기록이 모두 「규칙이 바뀜」으로 읽힌다
  let pmap = null;
  function passiveText(p) {
    if (!p || !on() || typeof MORALE_TEXT === 'undefined') return null;
    if (!pmap) {
      pmap = new Map();
      const T = MORALE_TEXT, add = (tab, part) => Object.keys(part || {}).forEach((k) => { if (tab && tab[k]) pmap.set(tab[k], part[k]); });
      add(typeof CAPTAIN_P !== 'undefined' ? CAPTAIN_P : null, T.lead);
      add(typeof MEMBER_P !== 'undefined' ? MEMBER_P : null, T.member);
      add(typeof HERO_P !== 'undefined' ? HERO_P : null, T.hero);
      if (typeof HERO_REWARDS !== 'undefined') Object.keys(T.heroOwn || {}).forEach((k) => { if (HERO_REWARDS[k] && HERO_REWARDS[k].own) pmap.set(HERO_REWARDS[k].own, T.heroOwn[k]); });
    }
    return pmap.get(p) || null;
  }
  // 궁극기 설명 (CAPTAIN_ULT 키), 특성 덧붙임 (TRAITS 키 — 전투 사기 몫만)
  const ultText = (key) => (on() && typeof MORALE_TEXT !== 'undefined' && MORALE_TEXT.ult[key]) || null;
  const traitText = (key) => (on() && typeof MORALE_TEXT !== 'undefined' && MORALE_TEXT.trait[key]) || null;

  return { FEARLESS, CRY, on, fearless, weightOf, kindOf, prep, init, change, down, revive, dawn, ult, cry, hits, betray, tick, commander, recordOf, fullLog, causeText, num, passiveText, ultText, traitText };
})();
