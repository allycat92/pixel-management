// MOR: 전투 사기 게이지 (docs/plans/2026-12-09_morale.md, 주인 12-09).
// 두 편이 사기 저장고(0~100)를 하나씩 가진다. 체력은 사기 계산에 한 번도 들어가지 않는다 — 사건(쓰러짐·대장·보스·배신·기술)으로만 움직인다.
// 사기가 0 에서 HOLD 초를 버티지 못하면 그 편의 겁 없지 않은 무리가 모두 떠난다 (지휘자가 서 있으면 후퇴, 없으면 패주).
// 겁 없는 적(보스 + 늪 슬라임·망령·해골 병사·리치의 망령)은 저장고에 들지 않고, 그 무리는 옛 머릿수 규칙으로 「무너짐」.
// 옛 편성(spec.mr 없음)은 이 파일을 읽지 않는다 — js/battle.js 의 옛 후퇴·패주 규칙 그대로 (기록 해시 그대로).
// 손잡이는 js/stats.js Stats.MOR (기본 켬 (주인 12-10) — Q119 글 고침 뒤. {"on":0}·MOR_KNOBS { ON: 0 } 이면 옛 규칙: 새 편성에도 mr 이 붙지 않는다). 난수를 쓰지 않는다. 값은 0.1 단위.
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
        if (g.side === 1 && !u.boss && u.named && (u.unique || u.king != null)) hero = true;   // 이름 있는 영웅·장군·챔피언 (봉인의 속삭임 부장, 결전 장수, 사천왕 간부)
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
  // st 에 사기 상태를 만든다. mor: 편성의 spec.mor (굴림 재생은 null — 시작값 START), H: 전투 도우미 { res(u) → 기절 저항 0~1 }.
  // 새 spec 마다 새 st 라 N·K·외침 상한·보스 위압·겁쟁이 한도가 모두 처음부터다 (D38: 다단계 — 각개 전투 → 토벌전도 단계마다 새로)
  function init(st, mor, H) {
    const M = K();
    const S = { H, P: [0, 0], s: [M.START, M.START], N: [0, 0], floors: [[], []], hold: [null, null], gone: [false, false],
      lastDown: [-99, -99], marchNext: 0, aweNext: 5, aweSum: 0, note: [-99, -99], noteD: [0, 0], NF: [0, 0], lastEv: [null, null], log: [], key: [], capQ: [], warn: new Map(), cowardOut: new Set(), how: null, wav: [false, false], Wsup: 0, Wown: 0 };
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
      u.mlost = 0; u.mcry = 0; u.mkill = 0; u.mk = 0;
      if (!u.summon) S.N[u.side] += u.mw;
      if (u.side === 0 && !u.summon) { if (kindOf(g) === 'support') S.Wsup += u.mw; else S.Wown += u.mw; }   // AUX: 시작 때 우리 지원군 무게 · 용병단(직속·외부) 무게
      if (u.mfl && !u.boss && !u.summon) S.NF[u.side]++;   // 겁 없는 유닛 수 (보스 빼고 — FL_W 이득의 모수)
    });
    st.groups.forEach((g) => {
      g.mkind = kindOf(g);
      g.mn0 = g.units.length;
      // 겁 없음은 유닛마다 (D38). 모두 겁 없으면 겁 없는 무리(옛 머릿수 규칙 「무너짐」), 섞였으면(보스 + 사람·괴물 호위) 겁 없는 몫만 머릿수 규칙, 호위는 사기로 떠난다
      g.mfl = g.units.length > 0 && g.units.every((u) => u.mfl);
      g.mmix = !g.mfl && g.units.some((u) => u.mfl);
      g.mreal = g.units.filter((u) => !u.recruit).length;   // 외톨이 규칙의 출발 인원: 채워 넣은 신병은 세지 않는다 (1인 본대 + 신병 2 ≠ 3인 무리)
    });
    // 본대(★): 우리 — 실제 용병대장(u.leader)이 있는 첫 직속 용병단, 없으면(외부 단독 출격) 첫 외부 용병단. 적 — 첫 겁 없지 않은 무리. 나머지 무리 대장은 CAPT2
    const main0 = st.groups.find((x) => x.side === 0 && x.mkind === 'own' && x.units.some((u) => u.leader)) || st.groups.find((x) => x.side === 0 && x.mkind === 'ext');
    if (main0) main0.mmain = true;
    const main1 = st.groups.find((x) => x.side === 1 && !x.mfl);
    if (main1) main1.mmain = true;
    // 저장고가 비어 있는 편(겁 없는 무리만, N = 0)은 사기 규칙이 적용되지 않는다 (0점과 다르다 — 무너지지 않고, 막대는 「겁 없음」)
    S.pool = [S.N[0] > 0, S.N[1] > 0];
    st.mor = S;
    return S;
  }
  // 서 있는 유닛: 살아 있고, 달아나지 않았고, 그 무리(또는 혼자 떠난 호위의 떠남 표 u.g)가 떠나지 않았다
  const standing = (u) => u.alive && !u.fled && !u.g.routed;
  // 겁 있는 몫이 무너졌지만 겁 없는 적(보스·언데드·슬라임)이 아직 서서 싸우는 편 — 「적 패주」로 읽히면 안 된다 (싸움은 이어지고 우리가 질 수도 있다)
  const fearlessLeft = (st, side) => st.units.some((u) => u.side === side && u.mfl && standing(u));
  // 무리에 남아 싸우는 유닛 (혼합 무리에서 먼저 떠난 호위는 u.g 가 떠남 표로 바뀌어 빠진다)
  const fighters = (g) => g.units.filter((u) => u.alive && !u.fled && u.g === g);
  // 대장 충격을 받는 사람 (D38): 우리 — 직속·외부 용병단의 실제 용병대장(u.leader). 지원군·마을 병사의 임시 선두, 대장 없이 나온 용병단의 첫 자리, 신병, 소환수는 아니다.
  // 적 — 무리의 우두머리(첫 자리, 배신한 용병단은 그 대장). 겁 없는 우두머리(보스·언데드)는 보스 규칙만
  const isCapt = (v) => !v.mfl && !v.summon && !v.recruit && (v.side === 1 ? !!v.captain : !!v.leader && (v.g.mkind === 'own' || v.g.mkind === 'ext'));
  // 편 배율: 서 있는 유닛의 기술·특성. 같은 기술은 몇 명이 가져도 한 번, 다른 기술끼리는 곱하고, 특성 몫은 편마다 ±TRAIT_CAP 을 한 번.
  // 손실 배율 전체는 LOSS_MIN 아래로 내려가지 않는다 (노병·그롬·마리솔·용맹이 모두 서도 ×0.553 이 아니라 ×0.6)
  function mulOf(st, side) {
    const M = K();
    let loss = 1, gain = 1, tl = 0, tg = 0, vet = false, stand = false, call = false, oath = false;
    for (const u of st.units) {
      if (u.side !== side || !standing(u) || u.summon) continue;
      const t = u.mtag;
      if (!t) continue;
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
    return { loss: Math.max(M.LOSS_MIN || 0, loss), gain };
  }
  // 공포 저항: 서 있는 겁 있는 아군(사기 저장고에 드는 유닛)의 평균 기절 저항 (기절 면역 1), FEAR_RES_MAX 상한
  function fearRes(st, side) {
    let n = 0, s = 0;
    for (const u of st.units) if (u.side === side && standing(u) && !u.summon && !u.mfl) { n++; s += st.mor.H.res(u, st.t); }
    return n ? Math.min(K().FEAR_RES_MAX, s / n) : 0;
  }
  // 사기 바닥 (서른 번의 전쟁·발라드): 겹치면 지금 살아 있는 것 가운데 가장 높은 값. 끝날 때 억눌린 손실을 한꺼번에 치르지 않는다 (그동안 깎인 몫은 사라진다)
  function floorOf(st, side) {
    let v = 0;
    for (const f of st.mor.floors[side]) if (f.until > st.t && f.v > v && !(f.by && !(f.by.alive && !f.by.fled))) v = f.v;
    return v;
  }
  const SIDE = ['아군', '적'];
  // 사기 바꾸기. mul: 'loss'/'gain' 편 배율을 곱한다 (false 면 그대로). -> 실제 변화 (상한 100·바닥을 적용한 뒤 — 알림 줄·기록의 수와 같다)
  // ex: 기록(S.log — 측정용 전체 기록, rec.mlog 에는 들지 않는다)에 덧붙일 값 (쓰러짐: 공격자 편·직전 K·생존)
  function change(st, side, d, cause, mul = true, ex) {
    const S = st.mor, M = K();
    if (!S || !S.pool[side] || S.gone[side] || !d) return 0;
    if (mul) { const m = mulOf(st, side); d *= d < 0 ? m.loss : m.gain; }
    d = r1(d);
    if (!d) return 0;
    const p = S.P[side], fl = floorOf(st, side);
    const np = r1(clampV(p + d, Math.min(p, fl), M.MAX));
    const real = r1(np - p);
    if (!real) return 0;
    S.P[side] = np;
    S.log.push({ t: +st.t.toFixed(2), s: side, d: real, c: cause, p: np, ...(ex || {}) });
    // 알림 줄 (보이기만 — st.events 는 기록·해시 밖). good: 우리 쪽에서 보아 좋은 소식인가 (소식 줄 색)
    const good = (side === 0) === (real > 0);
    if (real > 0 && S.hold[side] != null) {
      S.hold[side] = null;
      S.key.push({ t: +st.t.toFixed(2), s: side, k: 'held' });
      note(st, side, `${SIDE[side]} 사기 바닥에서 버텨 냈다 (${num(np)})`, true, good, true);
    } else if (np <= 0 && S.hold[side] == null) {
      S.hold[side] = st.t;
      S.key.push({ t: +st.t.toFixed(2), s: side, k: 'zero' });
      note(st, side, `${SIDE[side]} 사기 바닥…`, true, good, true);
    } else {
      const cross = (p > M.WAVER && np <= M.WAVER) || (p <= 0) !== (np <= 0), shaky = cross && np <= M.WAVER && np > 0;
      const le = S.lastEv[side];
      if (le && le.t === st.t && le.parts) {
        // 같은 틱의 줄에 합친다 (D38 「보이는 값 = 막대」): 같은 틱의 학살자·대장·두 번째 쓰러짐 같은 변화도 그 줄의 「→ 값」에 들어가고, 큰 것은 원인까지 적는다
        if (Math.abs(real) >= M.NOTE[0] / 2 || cross) le.parts.push({ c: cause, d: real }); else le.rest = r1((le.rest || 0) + real);
        le.np = np; le.shaky = le.shaky || shaky; le.p = S.P.slice();
        if (cross) le.key = true;
        le.text = lineText(le, side);
      } else if (Math.abs(real) >= M.NOTE[0] || cross) {
        const ev = note(st, side, '', cross, good, cross && np <= M.WAVER, real);
        if (ev) { ev.parts = [{ c: cause, d: real }]; ev.np = np; ev.shaky = shaky; ev.text = lineText(ev, side); S.lastEv[side] = ev; }
      }
    }
    return real;
  }
  // 사기 알림 줄 글: 원인 하나면 「리코 쓰러짐 — 아군 사기 −10 → 71」, 같은 틱에 여럿이면 「리코 쓰러짐 −10 · 대장 쓰러짐 −3 — 아군 사기 → 58」
  function lineText(ev, side) {
    const sg = (d) => `${d > 0 ? '+' : '−'}${num(Math.abs(d))}`;
    const tail = ev.shaky ? ' (흔들림)' : '';
    if (ev.parts.length === 1 && !ev.rest) return `${causeText(ev.parts[0].c, side, ev.parts[0].d)} — ${SIDE[side]} 사기 ${sg(ev.parts[0].d)} → ${num(ev.np)}${tail}`;
    // L24 #87: 원인은 앞의 둘까지만 적고 나머지는 작은 변화와 함께 「그 밖 −n」으로 묶는다 (소식 줄 끝의 편·최종 값이 잘리지 않게). 변화마다의 내역은 기록(S.log)에 그대로
    const more = r1(ev.parts.slice(2).reduce((a, x) => a + x.d, 0) + (ev.rest || 0));
    const xs = ev.parts.slice(0, 2).map((x) => `${causeText(x.c, side, x.d)} ${sg(x.d)}`).concat(more ? [`그 밖 ${sg(more)}`] : []);
    return `${xs.join(' · ')} — ${SIDE[side]} 사기 → ${num(ev.np)}${tail}`;
  }
  // 알림 줄. key: 바닥·버팀·흔들림·무너짐 같은 고비 — 화면이 벽시계로 더 오래 붙잡아 둔다 (4배속에서도 읽히게, js/battle.js 소식 줄).
  // 편마다 NOTE[1]초에 한 줄이지만, 그 사이에 온 큰 변화(BIG 이상이고 지금 보이는 줄의 1.5배 이상)는 들어온다 — 먼저 온 작은 줄이 큰 줄(배신 −15·발라드 +17)을 막지 않게. -> 넣은 사건 (막혔으면 null)
  const BIG = 10;
  function note(st, side, text, force, good, key, d) {
    const S = st.mor, ad = Math.abs(d || 0);
    if (!force && st.t - S.note[side] < K().NOTE[1] && !(ad >= BIG && ad >= 1.5 * S.noteD[side])) return null;
    S.note[side] = st.t; S.noteD[side] = ad;
    const ev = { t: st.t, kind: 'mor', side, text, p: S.P.slice(), ...(good != null ? { good } : {}), ...(key ? { key: true } : {}) };
    st.events.push(ev);
    return ev;
  }
  // 보이는 사기 숫자 (0.1 단위 값을 정수로, 0 보다 크면 적어도 1 — 「0」은 바닥일 때만). 화면·보고서가 같이 쓴다
  const num = (v) => (v > 0 && v < 1 ? 1 : Math.round(v));
  // 원인 (rec.mlog 의 c) → 보이는 글 (알림 줄·결과 보고서). 이름이 있으면 이름까지 (「철검단 대장 쓰러짐」「학살자 고블린 왕 쓰러짐」).
  // side·d (있으면): 그 변화를 받은 편과 크기 — 상대 편에서 일어난 일로 오른 사기(적이 쓰러져 아군 +)는 「적 …」, 상대가 건 것(함성·군세 통솔·포효)은 「적의 …」로 읽히게.
  // 원인은 데이터 표시(키)로 가른다 — 같은 이름의 기술·특성(「전쟁 함성」 외침과 이반의 특성)이 있어 이름으로 가르지 않는다 (D38)
  const OPP_FALL = { down: 1, capt: 1, slayer: 1, boss: 1, fearless: 1 }, OPP_DID = { shout: 1, warlord: 1, roar: 1 };
  function causeText(c, side, d) {
    if (!c) return '';
    const i = c.indexOf(':'), k = i < 0 ? c : c.slice(0, i), a = i < 0 ? '' : c.slice(i + 1);
    const j = (w, x, y) => (typeof josa === 'function' ? josa(w, x, y) : x);
    const T = { down: a ? `${a} 쓰러짐` : '한 명 쓰러짐', capt: a ? `${a} 대장 쓰러짐` : '대장 쓰러짐', slayer: `학살자 ${a ? `${a} ` : ''}쓰러짐`, kill: '처치',
      boss: a ? `보스 ${a} 쓰러짐` : '보스 쓰러짐', bossSide: a ? `보스 ${a}${j(a, '을', '를')} 잃음` : '보스를 잃음', fearless: '겁 없는 무리 무너짐',
      breach: '성벽 돌파', wallLost: '성벽 함락', betray: '배신', lone: '마지막 한 명이 물러남', revive: a ? `${a} 다시 일어섬` : '다시 일어섬', dawn: '새벽의 부활', undying: '서른 번의 전쟁', ballad: '영웅의 발라드', shout: '함성',
      warlord: '군세 통솔', zeal: '성전의 기세', rally: a ? `지휘를 이은 ${a}${j(a, '이', '가')} 대열을 추스름` : '지휘를 이은 사람이 대열을 추스름', warcry: '전쟁 함성 특성의 처치', cry: '외침', march: '행군가', awe: '보스의 위압', bossHit: '보스의 일격', roar: '포효' };
    const t = T[k] || k;
    if (side !== 0 && side !== 1 || !d) return t;
    if (d > 0 && OPP_FALL[k]) return `${SIDE[1 - side]} ${t}`;
    if (d < 0 && OPP_DID[k]) return `${SIDE[1 - side]}의 ${t}`;
    return t;
  }

  // 한 명이 쓰러졌다 (damage 의 처치 자리, src.kills 를 올린 뒤). v: 쓰러진 유닛 (실제로 쓰러진 몸 — 대신 맞은 보호자가 쓰러지면 그 보호자 한 건),
  // src: 쓰러뜨린 유닛 (없을 수 있다 — 지속 피해·지연 피해는 건 사람). 치사 방지(부활 패시브·서른 번의 전쟁)로 쓰러지지 않은 일은 여기 오지 않는다 (손실·환급 모두 0)
  function down(st, v, src) {
    const S = st.mor, M = K();
    if (!S || v.summon) return;
    // 이미 떠난 유닛(무리가 물러남·혼자 떠난 호위·달아남)이 뒤늦게 맞아 쓰러진 일은 저장고 밖 — 떠날 때 이미 셈했다
    if (v.fled || v.g.routed) return;
    const vs = v.side, os = 1 - vs;
    S.lastDown[vs] = st.t;
    // 처치의 귀속 (D38): 쓰러뜨린 유닛이 지금의 상대 편일 때만 (배신한 뒤에 닿은 투사체·지속 피해는 귀속 없음 — 쓰러짐 손실은 그대로).
    // 처치 가중 K: 그 유닛이 이번 처치 전에 쌓은 「사기 처치」 수 (소환수 처치는 세지 않는다 — u.mk, 기록의 kills 와 따로). 군세 통솔 +2, 약탈의 밤 동안 +1
    const att = src && src.side === os ? src : null;
    let Kk = 0, berserk = false;
    if (att) {
      Kk = (att.mk || 0) + (att.mtag && att.mtag.warlord ? M.WARLORD[0] : 0) + (att.g.lootUntil > st.t ? M.PLUNDER : 0);
      att.mk = (att.mk || 0) + 1;
      berserk = !!(att.mtag && att.mtag.berserk && S.P[os] <= M.BERSERK);   // 같은 틱 여러 처치는 유닛 순서대로 — 앞 처치가 25 를 넘기면 뒤 처치는 보통 몫
    }
    const kw = 1 + M.KILLW * Math.min(Math.max(0, Kk), M.KILLW_MAX);   // 다섯 번째 처치(K 4) ×1.6, 여섯 번째부터 ×1.75
    let lost = 0;
    // AIDE_FALL (주인 12-10): 우리 대장이 쓰러졌는데 부관·지휘를 이을 사람이 서 있으면 대장 자신의 몫(쓰러짐 + 학살자)을 cf 배만 치른다.
    //  나머지는 v.maf 에 [잃을 값, 상대가 얻을 값, 원인, 잃는 쪽에 편 배율을 곱하나, 기록 덧붙임] 으로 두고, 그 틱 끝 flush 에서 승계자가 없으면(같은 틱에 쓰러짐) 마저 치른다
    const cf = vs === 0 && isCapt(v) && M.AIDE_FALL != null && M.AIDE_FALL !== 1 && successor(v) ? M.AIDE_FALL : 1;
    if (cf !== 1) v.maf = [];
    if (v.mw > 0 && S.N[vs] > 0) {
      const m = mulOf(st, vs);
      // FOE_N: 적 편 N 무게 (9단계 맞추기 순서의 「적 N 무게」 — 적의 N 에 곱해 적 한 명 쓰러짐의 몫을 줄인다)
      let loss = M.FALL * v.mw / (S.N[vs] * (vs === 1 ? M.FOE_N || 1 : 1)) * kw * m.loss;
      // AUX (12-10 대장): 우리 지원군·마을 병사가 용병단보다 무거우면 그들의 쓰러짐은 용병단 몫 × AUX 만큼으로 줄인다 — N 의 몫은 그대로
      //  (1인 본대 + 신병 + 지원군 여럿 판에서 지원군만 쓰러져도 대장이 물러나던 일. 용병단이 더 무거운 판은 그대로)
      if (vs === 0 && M.AUX > 0 && v.g.mkind === 'support' && S.Wsup > 0) loss *= Math.min(1, M.AUX * S.Wown / S.Wsup);
      // 기록 (D38): 공격자 편(as — 귀속 없으면 -1)·그 공격자의 직전 사기 처치 K·공격자가 살아 있었나(al)
      const ex = { k: att ? Kk : -1, as: att ? att.side : -1, al: att ? (att.alive ? 1 : 0) : -1 }, gn = berserk ? 1 : M.GAIN;
      if (cf !== 1) { v.maf.push([loss * (1 - cf), loss * (1 - cf) * gn, `down:${v.named || ''}`, false, ex]); loss *= cf; }
      lost += -change(st, vs, -loss, `down:${v.named || ''}`, false, ex);
      change(st, os, loss * gn, `down:${v.named || ''}`);
    } else if (v.mfl && !v.boss && M.FL_W > 0 && S.NF[vs] > 0) {
      // 겁 없는 유닛(언데드·슬라임)이 쓰러짐: 그 편 저장고는 그대로 (사기가 없다), 상대 편만 얻는다 — 그들을 이 이득의 모수에만 넣는다 (FL_W)
      const ng = S.N[vs] * (vs === 1 ? M.FOE_N || 1 : 1) + M.FL_W * S.NF[vs];
      change(st, os, M.FALL * M.FL_W / ng * kw * (berserk ? 1 : M.GAIN), `down:${v.named || ''}`);
    }
    // 학살자 쓰러짐 (사기 처치 K_v ≥ SLAYER_MIN): 그 편 −, 쓰러뜨린 편 +
    const Kv = (v.mk || 0) + (v.mtag && v.mtag.warlord ? M.WARLORD[0] : 0);
    if (Kv >= M.SLAYER_MIN) {
      let x = M.SLAYER * Math.min(Kv, M.KILLW_MAX);
      const who = v.named || (v.mon || '');
      if (cf !== 1) { v.maf.push([x * (1 - cf), x * (1 - cf), `slayer:${who}`, true, null]); x *= cf; }
      lost += -change(st, vs, -x, `slayer:${who}`);
      change(st, os, x, `slayer:${who}`);
    }
    // 대장 쓰러짐: 틱 끝에 한 번 정산한다 (flush) — 같은 틱에 대장과 부관이 함께 쓰러지면, 그때 실제로 서 있는 승계자 기준으로 충격과 끝 종류가 하나로 정해진다
    if (isCapt(v)) S.capQ.push(v);
    // 보스가 쓰러짐: 상대 편 +BOSS, 보스 편(겁 없지 않은 유닛의 저장고) −BOSS — 보스마다 한 번
    if (v.boss && !v.mboss) {
      v.mboss = 1;
      change(st, os, M.BOSS, `boss:${v.mon || v.named || ''}`);
      change(st, vs, -M.BOSS, `bossSide:${v.mon || v.named || ''}`);
    }
    v.mlost = (v.mlost || 0) + lost;
    if (att && !att.summon && att.mtag) {
      // 성전의 기세(zeal)·이반의 특성 「전쟁 함성」(warcry): 처치마다 우리 +. 군세 통솔: 처음 5처치까지 처치마다 적 사기 − (공포 저항)
      if (att.mtag.zeal) change(st, os, M.ZEAL, 'zeal');
      else if (att.mtag.warcry) change(st, os, M.ZEAL, 'warcry');
      if (att.mtag.warlord && att.mkill < M.WARLORD[2]) { att.mkill++; change(st, vs, -M.WARLORD[1] * (1 - fearRes(st, vs)), 'warlord', false); }
    }
  }
  // 대장 v 가 쓰러진 뒤 지휘를 이을 사람: 지휘를 잇는 기술(기사단 전법 — 오스윈)이 먼저, 없으면 부관. 이미 떠난 부관·승계자는 세지 않는다 -> { heir, aide } (없으면 null)
  function successor(v) {
    const g = v.g;
    if (g.routed) return null;
    const up = (x) => x !== v && x.alive && !x.fled && x.g === g;
    const heir = g.units.find((x) => up(x) && x.pv && x.pv.succeed) || null;
    const aide = heir ? null : g.units.find((x) => up(x) && x.aide) || null;
    return heir || aide ? { heir, aide } : null;
  }
  // 대장 충격 정산 (틱 맨 앞 — js/battle.js step 의 Morale.tick, 끝난 판은 recordOf). 그 사이 다시 일어났으면(부활) 충격 없음
  function flush(st) {
    const S = st.mor, M = K();
    if (!S || !S.capQ.length) return;
    const q = S.capQ;
    S.capQ = [];
    q.forEach((v) => {
      if (v.alive) { v.maf = null; return; }
      const g = v.g, vs = v.side, os = 1 - vs, [a, b] = g.mmain ? M.CAPT : M.CAPT2;
      // 지휘를 이을 사람 (기사단 전법)이 서 있으면 0, 부관이 서 있으면 CAPT_AIDE (12-10 주인: 0), 의리 단원마다 −1. 우리 대장은 이을 사람이 없을 때 CAPT_US 배
      const sc = successor(v), heir = sc && sc.heir, aideU = sc && sc.aide;
      const k = heir ? 0 : aideU ? M.CAPT_AIDE : 1;
      // AIDE_FALL: 쓰러질 때 승계자가 있어 덜 치른 몫 — 같은 틱에 그 승계자도 쓰러져 이제 아무도 잇지 않으면 마저 치른다
      if (v.maf) {
        if (!sc) v.maf.forEach(([l, gn, c, mul, ex]) => { v.mlost = (v.mlost || 0) - change(st, vs, -l, c, mul, ex || undefined); change(st, os, gn, c); });   // 얻는 쪽은 쓰러질 때처럼 늘 편 배율
        v.maf = null;
      }
      // ☆ 지휘를 잇는 사람 (소식 줄 — 보이기만. 기호 보기는 그 사람에게 ☆ 를 그린다): 기사단 전법(오스윈 — 충격 0)이 먼저, 없으면 부관
      const nu = heir || aideU;
      if (nu) {
        if (vs === 0) {
          (S.successions ||= []).push({ s: vs, t: +st.t.toFixed(2), id: nu.id ?? null, name: nu.named || null,
            role: heir ? 'skill' : aideU.aide === 2 ? 'acting' : 'aide' });
        }
        const nm = nu.named ? `${nu.named}${josaOf(nu.named)}` : '';
        const who = `${vs === 1 ? '적 ' : ''}${heir ? nm || '단원이' : `부관${nm ? ` ${nm}` : '이'}`}`;
        // RALLY (주인 12-10): 우리 본대의 지휘를 이으면 RALLY[1]초 동안 우리 사기가 RALLY[0] 아래로 내려가지 않는다 (RALLY[2] 면 그 값까지 올림). 줄 꼬리에 그대로 적는다
        const R = vs === 0 && g.mmain && M.RALLY && M.RALLY[0] > 0 ? M.RALLY : null;
        // Q119: 받침은 바닥만 막는다 (change 의 min(지금, 바닥)) — 이미 RALLY[0] 보다 낮으면 그 값에서 더 떨어지지 않을 뿐 올리지 않고(RALLY[2] 0),
        //  대장이 쓰러진 몫으로 이미 0 이면 바닥 시계(hold)도 그대로 간다. 줄 꼬리는 지금 값으로 실제 막는 값을 적는다
        const p0 = R ? (R[2] ? Math.max(S.P[0], R[0]) : Math.min(S.P[0], R[0])) : 0;
        //  검수 12-10: 받침은 이은 사람이 쓰러지거나 떠나면 끝난다 (floorOf 의 by) — 꼬리에도 「서 있는 동안」을 적는다 (범례 ☆·도움말과 같게)
        const by = nu.named ? nm : '이은 사람이';
        const tail = !R ? '' : p0 > 0 ? ` (${by} 서 있는 동안 ${R[1]}초까지 아군 사기 ${num(p0)} 아래로 안 떨어짐)` : ' (아군 사기는 이미 바닥 — 바닥 버티기는 그대로)';
        // good: 적이 지휘를 이으면 (대장을 쓰러뜨린 우리에게) 좋은 소식 그대로, 우리 본대에 받침(RALLY)이 서면 그것도 좋은 소식 (초록) — 이미 바닥이라 받침이 할 일이 없으면 아님
        st.events.push({ t: st.t, kind: 'mor', side: vs, good: vs === 1 || (!!R && p0 > 0), text: `${who} 지휘를 잇는다${tail}` });
        if (R) {
          // 원인에 이은 사람 이름 (부관이 아닌 승계자 — 지휘를 잇는 기술 — 도 있다)
          if (R[2] && S.P[0] < R[0]) change(st, 0, R[0] - S.P[0], `rally:${nu.named || ''}`, false);
          // by: 이은 사람이 쓰러지거나 떠나면 받침도 끝난다 (floorOf)
          S.floors[0].push({ v: R[0], until: st.t + R[1], by: nu });
        }
      }
      if (!k) return;
      let loyal = 0;
      for (const u of st.units) if (u.side === vs && standing(u) && u.mtag && u.mtag.loyal) loyal++;
      const us = vs === 0 && M.CAPT_US > 0 && !nu ? M.CAPT_US : 1;
      // 의리: 충격을 CAPT_US 로 줄인 뒤 한 명마다 −1 (특성 글 「대장 충격 −1」 그대로)
      const x = Math.max(0, a * k * us - Math.min(loyal, M.LOYAL_MAX));
      v.mlost = (v.mlost || 0) - change(st, vs, -x, `capt:${g.name}`);
      change(st, os, b * k * us, `capt:${g.name}`);
    });
  }
  // 되살리기 (실제 부활 — 야전 수술·새벽의 부활 등 js/battle.js reviveUnit 한 자리): 그 생애에 실제로 깎인 손실(mlost)의 절반을 한 번 돌려받는다.
  // 지금의 N·편·오라로 다시 계산하지 않는다 (편 배율도 곱하지 않는다). 쓰러지기 전에 막은 치사 방지(부활 패시브 tryRevive)는 손실도 환급도 없다.
  // 무리당 2번 한도(g.revives)는 두 경로가 함께 쓴다 (js/battle.js tryRevive·reviveUnit)
  function revive(st, q) {
    const S = st.mor;
    if (!S || !q.mlost) return;
    change(st, q.side, q.mlost * K().REVIVE, `revive:${q.named || ''}`, false);
    q.mlost = 0;
  }
  // 새벽의 부활로 실제로 둘 이상 일어났을 때만 + 더
  function dawn(st, u, n) { if (st.mor && n >= 2) change(st, u.side, K().DAWN, 'dawn'); }
  // 궁극기: 서른 번의 전쟁(undying) · 영웅의 발라드(ballad) · 정복자의 함성 / 성전의 함성(conquer)
  function ult(st, u, fx, D, pw, x) {
    const S = st.mor, M = K();
    if (!S) return;
    if (fx === 'undying') {
      change(st, u.side, M.UNDYING[0], 'undying');
      S.floors[u.side].push({ v: M.UNDYING[1], until: st.t + D.dur });
    } else if (fx === 'ballad') {
      change(st, u.side, M.BALLAD[0] + M.BALLAD[1] * (x || 0), 'ballad');
      S.floors[u.side].push({ v: M.BALLAD[2], until: st.t + D.dur, ballad: 1 });   // ballad: 이 동안 외톨이 규칙도 쉰다 (tick)
    } else if (fx === 'conquer') {
      // 쓸 때 한 번 (맞힌 적 수와 무관 — 빗나가도 편 전체에), 공포 저항은 상대 편의 서 있는 겁 있는 유닛 평균. 상대 편 저장고가 없으면(모두 겁 없음) 효과 없음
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
  // 보스 특기가 우리 n명 이상을 맞히면 −, 큰 몬스터 포효가 맞히면 − (공포 저항). 특기 한 번에 한 번만 — 여러 대상·여러 발이 나눠 맞아도
  // (u.spHits: 이번 특기로 맞힌 수 — js/battle.js useSkill 이 특기마다 0 으로, u.mcast: 사기 규칙 전투의 특기 번호)
  function hits(st, u, sk, n) {
    const S = st.mor, M = K();
    if (!S || u.side !== 1 || !n || u.mhit === u.mcast) return;
    const os = 0;
    if (u.boss && sk === u.skills[1] && Math.max(u.spHits || 0, n) >= M.BOSS_HIT[1]) { u.mhit = u.mcast; change(st, os, -M.BOSS_HIT[0] * (1 - fearRes(st, os)), 'bossHit', false); }
    else if (u.bigMon && !u.boss && sk.name === '포효') { u.mhit = u.mcast; change(st, os, -M.ROAR * (1 - fearRes(st, os)), 'roar', false); }
  }
  // 배신: 우리 −, 적 + (무리마다 한 번). 돌아선 무리의 무게는 그 순간 서 있는 유닛 몫만 우리 N 에서 적 N 으로 옮긴다 —
  // 이미 쓰러졌거나 떠난 유닛의 무게는 우리 N 에 남고(그 손실은 이미 치렀다, 되돌리지 않는다), 적 N 에 넣지 않는다
  function betray(st, g) {
    const S = st.mor, M = K();
    if (!S || g.mbet) return;
    g.mbet = 1;
    let w = 0;
    g.units.forEach((u) => { if (u.alive && !u.fled && !u.summon) w += u.mw || 0; });
    S.N[0] = r1(Math.max(0, S.N[0] - w)); S.N[1] = r1(S.N[1] + w);
    S.pool = [S.N[0] > 0, S.N[1] > 0];
    g.mkind = 'foe'; g.mmain = false;
    change(st, 0, -M.BETRAY[0], 'betray');
    change(st, 1, M.BETRAY[1], 'betray');
  }

  // 지휘자가 서 있는가 (질서 있는 후퇴): 우리 — 실제 용병대장·부관·지휘를 이은 사람, 적 — 무리 우두머리·부관·지휘를 이은 사람.
  // 지원군 임시 선두·신병·소환수·겁 없는 유닛·이미 떠난 사람은 지휘자가 아니다
  // ACT (12-10 대리 지휘): 우리 직속·외부 용병단의 신병 아닌 단원은 대장·부관이 쓰러졌어도 대신 지휘해 질서 있게 물러난다 (신병·지원군·마을 병사만 남으면 패주)
  const cmdUnit = (u) => !u.summon && !u.mfl && !u.recruit && (!!u.aide || u === u.g.heir || u === (u.g.mpar || u.g).heir
    || (u.side === 1 ? !!u.captain : (!!u.leader || !!K().ACT) && ((u.g.mpar || u.g).mkind === 'own' || (u.g.mpar || u.g).mkind === 'ext')));
  function commander(st, side) {
    for (const u of st.units) if (u.side === side && standing(u) && cmdUnit(u)) return true;
    return false;
  }
  // 유닛 몇만 따로 떠난다 (혼합 무리: 사기가 바닥난 호위만, 머릿수로 무너진 겁 없는 몫만). 떠나는 유닛의 u.g 를 그 무리를 본뜬 「떠남 표」로 바꿔
  // 엔진의 무리 단위 검사(g.routed — 노림·이동·오라)가 그 유닛에만 걸리게 한다. 기록 줄·편성 순서는 그대로 (record 는 st.groups 의 g.units 로 돈다)
  function leaveUnits(st, g, us, orderly) {
    if (!us.length) return;
    const d = Object.create(g);
    d.routed = true; d.morder = orderly; d.mpar = g; d.downs = g.downs; d.revives = g.revives;
    us.forEach((u) => { u.g = d; u.target = null; });
  }
  // 그 편의 겁 없지 않은 유닛이 모두 떠난다
  function collapse(st, side) {
    const S = st.mor;
    const orderly = commander(st, side);
    // ACT (12-10): 우리 용병단이 먼저 질서 있게 물러났으면(외톨이 규칙 등) 남은 지원군·신병이 흩어져도 우리 편의 끝은 후퇴 — 그 무리만 패주 모양
    //  (신병만 남아 질서 있게 물러난 직속 용병단도 — 틱 끝 「우리 편이 모두 떠남」 판정과 같게. 지원군이 있든 없든 끝이 같다)
    //  검수 12-10: 이미 지도 밖으로 걸어 나간(u.fled) 단원도 센다 — 물러난 뒤 시간이 지나 무너지면 패주가 되던 일 (js/battle.js 결판의 「떠난 아군」과 같게)
    const led = !orderly && side === 0 && !!K().ACT && st.units.some((u) => u.side === 0 && u.alive && !u.summon && u.g.routed && u.g.morder
      && ((u.g.mpar || u.g).mkind === 'own' || (u.g.mpar || u.g).mkind === 'ext'));
    // 검수 12-10: 이 무너짐으로 실제로 떠나는 무리(아직 싸우던 지원군)가 있을 때만 「남은 병력 패주」 (l) — 같은 틱에 신병이 물러나 남은 무리가 없으면 그냥 후퇴
    const rest = led && st.groups.some((g) => g.side === 0 && !g.routed && !g.mfl && fighters(g).length);
    S.gone[side] = true;
    // f: 겁 없는 유닛이 남아 계속 싸움 (겁 있는 몫만 떠남 — 섞인 편). 막대 아래 글·보고서 까닭 줄이 「적 패주」로 읽지 않게
    const part = fearlessLeft(st, side);
    //  l: 용병단은 먼저 질서 있게 물러났고 남은 병력(지원군)이 패주 — 끝은 후퇴 그대로, 보고서·막대 아래 글이 「남은 병력 패주」로 읽게 (Q119, 보이기만)
    S.key.push({ t: +st.t.toFixed(2), s: side, k: 'gone', o: orderly || led ? 1 : 0, ...(rest ? { l: 1 } : {}), ...(part ? { f: 1 } : {}) });
    st.groups.forEach((g) => {
      if (g.side !== side || g.routed || g.mfl) return;
      if (g.mmix) { leaveUnits(st, g, fighters(g).filter((u) => !u.mfl), orderly); return; }
      g.routed = true; g.morder = orderly;
    });
    if (side === 0) st.end = orderly || led ? 'retreat' : 'rout';
    else S.how = orderly ? 'withdraw' : 'rout';
    // 겁 없는 유닛(보스·언데드·슬라임)이 남아 싸우는 편은 「적 패주」가 아니다 — 겁 있는 몫만 떠나고 싸움은 이어진다 (화면 줄·막대 아래 글이 같게, caption)
    st.events.push({ t: st.t, kind: 'mor', side, key: true, good: side === 1, p: S.P.slice(), ...(part ? {} : { end: true }),
      text: part ? `${SIDE[side]} 사기 바닥 — 겁 있는 ${SIDE[side]} ${orderly ? '후퇴' : '패주'} · 겁 없는 ${SIDE[side]}은 남음`
        : rest ? '아군 사기 바닥 — 남은 병력 패주 · 용병단은 이미 물러남' : `${SIDE[side]} 사기 바닥 — ${SIDE[side]} ${orderly || led ? '후퇴' : '패주'}!` });
  }

  // 한 틱 (js/battle.js step — 옛 후퇴·패주 검사 자리, 행동·피해보다 앞). 순서: 지난 틱의 대장 충격 정산 → 시계(행군가·보스 위압) → 무리 규칙(겁 없는 몫의 머릿수,
  // 신병만 남음, 외톨이) → 바닥 버티기·무너짐 (두 편을 한 번에 평가) → 겁쟁이 (편 전체가 떠났으면 겁쟁이는 없다). 시간 끝(90초)은 이 뒤 결판에서 —
  // 같은 틱에 0.5초 버팀이 차면 무너짐(후퇴·패주)이 시간 끝보다 먼저, 아직 버티는 중이면 시간 끝이 먼저다
  function tick(st) {
    const S = st.mor, M = K(), t = st.t;
    flush(st);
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
      const live = fighters(g);
      if (!live.length) { g.routed = true; return; }
      // 지휘 승계 (기사단 전법): 대장이 쓰러진 그 틱에 잇는다 (옛 규칙과 같은 자리)
      if (st.pp && !g.captain.alive && !(g.heir && g.heir.alive && !g.heir.fled)) {
        g.heir = st.provMisc.find((q) => q.pv.succeed && q.g === g && q.alive && !q.fled) || null;
      }
      if (g.mfl || g.mmix) {
        // 겁 없는 몫: 옛 머릿수 규칙 그대로 (routMul·routBoost·noRoutUntil 은 읽지 않는다) — 모수와 대장은 겁 없는 유닛만. 이름만 「무너짐」. 상대 편 +FEARLESS (무리마다 한 번)
        //  MIX_HEADS (12-10 검토): 섞인 무리(보스 + 사람 호위)는 옛 규칙처럼 무리 전체 머릿수로 본다 — 호위가 쓰러져 무리가 30% 아래가 되면(대장이 쓰러지고 잇는 사람이
        //   없으면 55%) 보스도 무너진다. 사기로 살아서 떠난 호위는 머릿수에서 빼지 않는다 (호위가 물러나도 보스는 끝까지 싸운다 — 계획서 「겁 없는 적」).
        //   겁 없는 몫만 세면 보스 혼자인 무리는 쓰러뜨리기 전에는 무너지지 않아, 보스전이 옛 규칙보다 눈에 띄게 어려웠다 (MAIN 같은 편성 9.4 → 13.9%)
        const all = M.MIX_HEADS && g.mmix;
        const fu = all ? g.units : g.units.filter((u) => u.mfl), fl = live.filter((u) => u.mfl), cap = all ? g.captain : g.captain.mfl ? g.captain : null;
        const r = (all ? g.units.filter((u) => u.alive && (!u.fled || u.g !== g)).length : fl.length) / fu.length;
        if (fl.length && !g.mflGone && (r < 0.3 || (cap && !cap.alive && !(g.heir && g.heir.alive) && r < 0.55))) {
          g.mflGone = true;
          if (g.mfl) g.routed = true; else leaveUnits(st, g, fl, false);
          st.events.push({ t, text: `${g.name} 무너짐!`, side: g.side, kind: 'mor', key: true, good: g.side === 1, gid: g.id });   // L21: gid — 소식 줄의 보이는 이름 (js/battle.js unitLabels)
          change(st, 1 - g.side, M.FEARLESS, 'fearless');
        }
        return;   // 혼합 무리의 호위는 편 사기로만 떠난다 (외톨이 규칙은 겁 없지 않은 무리에만)
      }
      // 신병만 남으면: 직속 용병단의 신병 아닌 단원이 모두 쓰러지면 채워 넣은 신병은 물러난다 (등급은 Stats.judge 그대로 — 단원이 아무도 서 있지 않으면 대참패)
      if (g.mkind === 'own' && g.units.some((u) => u.recruit) && !live.some((u) => !u.recruit)) {
        g.routed = true; g.morder = true;
        st.events.push({ t, text: `${g.name} 수습들이 물러난다`, side: g.side, kind: 'mor', gid: g.id });
        return;
      }
      // 외톨이: 실제 인원(신병 빼고) LONE_MIN 명 이상으로 시작한 무리에 1명만 남으면 물러난다 — 그 편 사기가 LONE 이상이면 끝까지 싸운다. 무리마다 한 번.
      // 영웅의 발라드가 받치는 동안은 쉰다 (9단계: 발라드 중 무리마다 마지막 한 명이 물러나 편 전체가 떠난 판이 있었다 — 설명 「사기로 편 전체가 물러나지 않음」과 맞춤)
      //  LONE_REAL: 남은 인원도 신병을 빼고 센다 (12-10 검토 — 단원 2 + 신병 1 은 단원 하나가 쓰러져도 신병이 남아 「1명」이 되지 않아, 작은 편이 끝까지 싸우다 대참패가 되었다).
      //   그 한 명이 물러나면 함께 온 신병도 무리와 함께 물러난다
      const lr = M.LONE_REAL ? live.filter((u) => !u.recruit) : live;
      if (g.mreal >= M.LONE_MIN && lr.length === 1 && S.pool[g.side] && S.P[g.side] < M.LONE && !S.floors[g.side].some((f) => f.ballad && f.until > t)) {
        const u = lr[0];
        g.routed = true; g.morder = cmdUnit(u);   // 혼자 남은 사람이 지휘자(용병대장·부관·지휘를 이은 사람·적 우두머리)면 질서 있게, 아니면(지원군 임시 선두 등) 달아남
        st.events.push({ t, text: `${g.name} 마지막 한 명이 물러난다`, side: g.side, kind: 'mor', gid: g.id });
        change(st, g.side, -M.LONE_LOSS, 'lone');
      }
    });
    // 바닥 버티기 → 무너짐. 0.5초(HOLD — 10틱)를 채운 편을 두 편 함께 평가한다 (배열 순서로 한쪽만 구제되지 않게).
    // 두 편이 같은 틱에 무너지면 방어하는 쪽이 버틴다: 버티는 의뢰(hold)는 우리, 그 밖(야전·습격·결전)은 적 — 의뢰는 늘 우리가 치러 가는 쪽이다
    const due = [0, 1].filter((side) => !S.gone[side] && S.hold[side] != null && t - S.hold[side] >= M.HOLD - 1e-9);
    if (due.length === 2) {
      const def = st.rule === 'hold' ? 0 : 1;
      S.hold[def] = t;
      collapse(st, 1 - def);
    } else if (due.length === 1) collapse(st, due[0]);
    // 겁쟁이: 편 사기 COWARD[0] 이하면 COWARD[1]초 경고 뒤 혼자 달아남 (용병단마다 1명, 적에게 사기를 주지 않는다).
    // 경고 중에 사기가 20 을 넘거나, 쓰러지거나, 무리·편이 떠나면 시계는 지워진다. 대장·부관·신병은 달아나지 않는다
    [0, 1].forEach((side) => {
      if (S.gone[side] || S.P[side] > M.COWARD[0]) { S.warn.forEach((w, u) => { if (u.side === side) S.warn.delete(u); }); return; }
      for (const u of st.units) {
        if (u.side !== side || !u.mtag || !u.mtag.coward) continue;
        if (!standing(u) || u.captain || u.leader || u.aide || u.recruit || S.cowardOut.has(u.g)) { S.warn.delete(u); continue; }
        const w = S.warn.get(u);
        if (w == null) { S.warn.set(u, t); st.events.push({ t, text: `${u.named || '아군'}${u.named ? josaOf(u.named) : ''} 겁에 질려 머뭇거린다`, side, kind: 'mor' }); }
        else if (t - w >= M.COWARD[1] - 1e-9) {
          S.warn.delete(u); S.cowardOut.add(u.g);
          u.fled = true; u.mcow = true;
          st.events.push({ t, text: `${u.named || '아군'}${u.named ? josaOf(u.named) : ''} 겁에 질려 달아난다`, side, kind: 'mor' });
        }
      }
    });
    // 우리 편 무리가 모두 떠났는데(외톨이·신병·겁쟁이 규칙) 끝 코드가 없으면: 떠난 유닛 가운데 질서 있게 물러난 무리가 있으면 후퇴, 없으면 패주
    //  검수 12-10: 이미 지도 밖으로 나간 유닛도 센다 (js/battle.js 결판과 같게 — 먼저 걸어 나간 신병·단원이 빠져 패주가 되던 일)
    if (!st.end && !st.groups.some((g) => g.side === 0 && !g.routed && fighters(g).length)) {
      const left = st.units.filter((u) => u.side === 0 && u.alive && !u.summon);
      if (left.length) st.end = left.some((u) => u.g.routed && u.g.morder) ? 'retreat' : 'rout';
    }
  }
  const josaOf = (w) => (typeof josa === 'function' ? josa(w, '이', '가') : '');

  // 적이 어떻게 끝났나 (보이기만 — 기록의 how, 보고서 까닭 줄·머리띠 꼬리표). 우리가 이긴 판에서 적이 남아 있을 때 쓴다:
  //  'withdraw'/'rout' 적 편 사기가 바닥나 편 전체가 질서 있게 물러남/달아남 · 'fall' 겁 없는 적(보스·언데드·슬라임)이 머릿수를 잃어 무너짐 (겁 있는 몫이 먼저 떠났어도)
  //  'left'/'fled' 사기는 남았는데 무리마다 마지막 한 명이 물러나 적이 끝남 (외톨이 규칙 — 질서 있게/흩어져). 다 쓰러졌으면(전멸) 편 사기 끝 그대로
  function foeHow(st) {
    const S = st.mor, e = S.key.find((x) => x.k === 'gone' && x.s === 1);
    if (st.over && st.winner !== 0) return S.how;   // 진 판은 옛 뜻 그대로 (적 편이 사기로 떠났을 때만)
    if (e && e.f) return 'fall';
    if (S.gone[1]) return S.how;
    // 검수 12-10: 버티는 의뢰가 시간 끝으로 이긴 판 — 겁 없는 적도 무너진 것이 아니라 시간이 다 되어 물러난다 (무리 이름표 「후퇴」·보고서 「거점을 지켰습니다」와 같게)
    if (st.end === 'time') return 'left';
    const left = st.units.filter((u) => u.side === 1 && u.alive && !u.summon);
    if (!left.length) return S.how;
    if (st.units.some((u) => u.side === 1 && u.mfl)) return 'fall';
    return left.some((u) => u.g.morder) ? 'left' : 'fled';
  }
  // 기록 덧붙임 (해시 밖 — 기록 줄(units)은 배열이라 줄에 이름 붙은 값을 달면 JSON 에서 사라진다: 줄 번호 순서의 나란한 배열로 둔다).
  // mlog 가장 큰 변화 MLOG개 (시각순), how (적이 질서 있게 물러났으면 'withdraw'), wd (기록 줄마다 'o' 후퇴 · 'r' 패주 · 'c' 겁쟁이 달아남 · ''), mor 끝 사기,
  // m0 시작 사기, mkey 고비 (바닥 'zero' · 버텨 냄 'held' · 무너짐 'gone' — 큰 변화 8개에 가려져도 남는다, 앞 12개),
  // pool 편마다 사기 저장고가 있나 [1, 0] (Q111: 적이 모두 겁 없는 무리면 0 — 보고서 「사기 흐름」이 가짜 「적 60 → 60」 대신 「겁 없음」. 이 값이 없는 옛 기록은 짐작하지 않는다)
  function recordOf(st) {
    const S = st.mor, M = K();
    flush(st);
    const mlog = S.log.slice().sort((a, b) => Math.abs(b.d) - Math.abs(a.d) || a.t - b.t).slice(0, M.MLOG).sort((a, b) => a.t - b.t)
      .map((x) => ({ t: x.t, s: x.s, d: x.d, c: x.c }));
    const wd = [];
    st.groups.forEach((g) => g.units.forEach((u) => wd.push(!u.alive ? '' : u.mcow ? 'c' : u.g.routed || u.fled ? (u.g.morder ? 'o' : 'r') : '')));
    return { mr: 1, mor: S.P.slice(), m0: S.s.slice(), mlog, mkey: S.key.slice(0, 12), how: foeHow(st), wd, pool: S.pool.map((x) => (x ? 1 : 0)),
      ...(S.successions ? { successions: S.successions.slice() } : {}) };
  }
  // 머리띠 사기 막대 아래 글 (기호 보기·그림 보기가 같이 쓴다 — 보이기만). 글자로 읽히게: 「흔들림」「바닥…」「버텨 냄」「후퇴」「패주」 (색만으로 가르지 않는다, D38).
  // memo: 보기마다 하나 — 고비 글(바닥·버텨 냄·떠남)은 벽시계로 MEMO_MS 동안 붙잡는다. 4배속에서 0.5초 버팀은 실제 0.1초라 깜박임만으로는 읽히지 않는다 (재생 빠르기는 그대로).
  // going: 아직 싸우는 중. -> { text, crit, blink }
  const MEMO_MS = 2200;
  const goneWord = (S, s) => { const e = S.key.find((x) => x.k === 'gone' && x.s === s); return e && e.l ? '남은 병력 패주' : `${e && e.f ? `겁 있는 ${SIDE[s]} ` : ''}${e && e.o ? '후퇴' : '패주'}`; };
  function caption(st, memo, now, going) {
    const S = st.mor, W = K().WAVER, P = S.P, solo = !S.pool[1];
    // 적의 겁 있는 몫만 떠나고 겁 없는 적이 남아 싸우는 중이면, 적 쪽은 「겁 있는 적 후퇴/패주」로 적고 우리 쪽 고비(바닥…·버텨 냄·흔들림)를 계속 보인다
    const part1 = going && S.gone[1] && fearlessLeft(st, 1);
    let cap = null;
    const gone = [0, 1].filter((s) => S.gone[s] && !(s === 1 && part1));
    if (gone.length) {
      cap = { text: gone.map((s) => `${SIDE[s]} 사기 바닥 — ${goneWord(S, s)}`).join(' · '), crit: gone.includes(0), key: true };
    } else if (going) {
      const h = [0, 1].filter((s) => !S.gone[s] && S.hold[s] != null);
      if (h.length) {
        cap = { text: h.length === 2 ? '양쪽 사기 바닥…' : `${SIDE[h[0]]} 사기 바닥…`, crit: h.includes(0), blink: true, key: true };
        if (memo) memo.hold = h.slice();
      } else if (memo && memo.hold) {
        const back = memo.hold.filter((s) => !S.gone[s] && S.hold[s] == null);
        memo.hold = null;
        if (back.length) cap = { text: `${back.map((s) => SIDE[s]).join('·')} 사기 바닥에서 버텨 냄`, crit: false, key: true };
      }
      // 적 겁 있는 몫이 막 떠났다 (한 번 — 벽시계로 붙잡는다). 우리 쪽 고비가 있으면 그쪽이 먼저
      if (!cap && part1 && memo && !memo.part1) { memo.part1 = true; cap = { text: `적 사기 바닥 — ${goneWord(S, 1)} · 겁 없는 적은 남음`, crit: false, key: true }; }
    }
    if (cap && memo) { memo.cap = cap; memo.until = now + MEMO_MS; }
    if (!cap && memo && memo.cap && now < memo.until) cap = { ...memo.cap, blink: false };
    if (!cap) {
      const shaky = [0, 1].filter((s) => going && S.pool[s] && !S.gone[s] && P[s] > 0 && P[s] <= W).map((s) => SIDE[s]);
      const base = solo ? '아군 사기' : part1 ? `아군 사기 · ${goneWord(S, 1)}` : '양쪽 사기';
      cap = shaky.length ? { text: `${base} · ${shaky.join('·')} 흔들림`, crit: shaky.includes('아군') } : { text: base, crit: false };
    }
    return cap;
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

  return { FEARLESS, CRY, on, fearless, foeHow, weightOf, kindOf, prep, init, change, down, flush, successor, floorOf, revive, dawn, ult, cry, hits, betray, tick, commander, recordOf, fullLog, causeText, caption, num, passiveText, ultText, traitText };
})();
