// ───────── 스카우팅 영입 (docs/plans/2026-12-07_scouting_recruit.md §4 — P1: 본거지 주간 지원자·띠·숨은 특성·뒷조사·다시 수소문·숙련병 스카우트) ─────────
// 꺼 둔 스위치 SCOUT_RULES.on (js/unit_rules.js) 이 켜져 있을 때 만든 새 게임의 표시 s.scoutRule 만 본다 (unitRule·paceRule 과 같은 방식 —
// 켠 판 저장을 스위치 끈 빌드에서 불러와도 그 판 규칙 그대로). 끈 판·옛 저장에는 s.scout 가 없고 이 파일의 어느 함수도 불리지 않는다.
//
// 상태 (저장과 함께, SAVE_VERSION 그대로 — 마이그레이션 없음):
//   s.scout = { wk, n, list: [지원자], sent: { 거점: 주 }, refresh, pending: [돌아오는 스카우트], st: { fee, inspect, hire, hireGold, swap, poached, expired, lastSwap } }
//     wk: 지금 목록의 주 번호 (⌊(날 − 1) / 7⌋), n: 지원자 일련번호 (key), refresh: 이번 주 다시 수소문 횟수,
//     pending: { site, at(도착 날), wk(보낸 주), lv(숙련 기준 레벨), n(인원), fee }
//   지원자 (merc 가 아닌 작은 JSON): { key, seed, src: 'home'|'refresh'|'send', site, cls, level, gv, traits: [..], lo, w, shown, adv, mst,
//     name, look, morale, origin, rival: null, until, known }
//     진실(gv·traits·승급 갈래)은 만들 때 한 번 정해 적고, 화면은 보이는 부분(띠 lo..lo+w, 앞 shown 개 특성)만 읽는다.
//     until: 영입할 수 있는 마지막 날 (본거지·수소문 = 이번 주 마지막 날, 스카우트 = 도착 + keep)
//
//   (P1.5 길드 스태프, §5 — s.staff 가 있는 판만: 새 스카우팅 판이고 SCOUT_RULES.staff.on)
//   s.staff = { <역할 키>: { name, look, g, wage, origin, day, from } } — 역할마다 한 명 (js/data.js STAFF_ROLES). 침상·사기·레벨·특성 없음 (s.mercs 밖)
//   s.scout.staffCards = [스태프 카드], s.scout.sid: 카드 일련번호
//     카드: { key: 't<n>', seed, role, g(진짜 등급), lo, hi(띠), from: 'home'|'send', wk, site, name, look, origin, until, known }
//     본거지 주간 카드 1장 (랭크 E+) · 숙련병 스카우트가 돌아올 때 send.p 확률로 1장. 띠·뒷조사·남은 날은 지원자와 같은 꼴
//
// 난수: 모두 소금 주사위 Stats.rng(Stats.mix(s.unitSalt, 꼬리표, 주·회차, 거점, 칸)) — 세계 난수(Math.random)와 s.nextId 를 쓰지 않는다
// (영입한 대원의 baseMerc id 만 s.nextId). 같은 주에 다시 만들어도 같은 목록이라 불러오기·해고로 다시 굴릴 수 없다.
'use strict';

const SCOUT_TAG = { order: 0x736f7264, home: 0x73686f6d, refresh: 0x73726566, send: 0x7373656e, staffHome: 0x737466, staffSend: 0x737473 };
const SCOUT_SITE_ID = { home: 0 };   // P1 은 본거지뿐 (지부 거점은 P2)

Object.assign(Game, {
  // 스위치 (새 게임을 만들 때만 본다)
  scoutRulesOn() { return typeof SCOUT_RULES !== 'undefined' && !!SCOUT_RULES.on; },
  // 이 판이 스카우팅 판인가 (판의 표시만)
  scoutOn() { return !!(this.state && this.state.scoutRule); },
  // 상태 칸 (없으면 기본값으로 만든다 — 스카우팅 판만)
  scoutState() {
    const s = this.state;
    if (!s.scout) s.scout = { wk: -1, n: 0, list: [], sent: {}, refresh: 0, pending: [], st: { fee: 0, inspect: 0, hire: 0, hireGold: 0, swap: 0, poached: 0, expired: 0, lastSwap: 0 } };
    return s.scout;
  },
  scoutWeek() { return Math.floor((this.state.day - 1) / 7); },
  // 이번 주 목록이 떠나는 날 (다음 정산 전날)
  scoutWeekEnd() { return 7 * (this.scoutWeek() + 1); },
  // 숙련 지원자 레벨 Ls = clamp(min(veteranLevel, ⌊훈련 천장⌋ − lvGap), 2, lateCap('vet')) — 천장은 가장 센 직속 단 대원 평균 − 2 라서 Ls 는 평균 −4.
  // 직속 단에 대원이 없으면 veteranLevel 만
  scoutLevel() {
    const ceil = this.trainCeiling();
    let L = this.veteranLevel();
    if (ceil != null) L = Math.min(L, Math.floor(ceil) - SCOUT_RULES.lvGap);
    return clamp(L, 2, this.lateCap('vet'));
  },
  // 기준값 V = Ls 의 C·평범 숙련병 값 (주급 × 3). 금고 잔고는 어느 값에도 들어가지 않는다
  scoutBase() { return this.hireCost({ role: 'unit', cls: 'warrior', level: this.scoutLevel(), trait: 'none' }); },
  // 본거지 주간 지원자 수: home.n + perTavern2 × ⌊접수대 단계 / 2⌋
  // (P1.5) 접수원: +1/+1/+2명
  scoutHomeCount() {
    const H = SCOUT_RULES.home, n = H.n + H.perTavern2 * Math.floor(this.state.facilities.tavern / 2);
    return this.state.staff ? n + this.staffFx('clerk', 'home') : n;
  },
  // 본거지 띠 폭: narrowAt 단계부터 한 칸 좁게. (P1.5) 접수원 숙련부터 한 칸 더 좁게 — 최소 2글자(폭 1)
  scoutHomeWidth() {
    const H = SCOUT_RULES.home, w = Math.max(0, H.w - (this.state.facilities.tavern >= H.narrowAt ? 1 : 0));
    return this.state.staff && this.staffFx('clerk', 'narrow') ? Math.max(Math.min(w, 1), w - 1) : w;
  },
  // 숙련병 스카우트 인원: n[i] 중 접수대 단계 ≥ at[i] 인 가장 뒤 칸. (P1.5) 접수원 명인 +1명 (상한 staff.limits.send)
  scoutSendCount() {
    const S = SCOUT_RULES.send, lv = this.state.facilities.tavern;
    let n = S.n[0];
    S.at.forEach((a, i) => { if (lv >= a && S.n[i] != null) n = S.n[i]; });
    return this.state.staff ? Math.max(n, Math.min(SCOUT_RULES.staff.limits.send, n + this.staffFx('clerk', 'send'))) : n;
  },
  // 숙련 지원자·스태프 카드가 도착 뒤 남는 날: keep. (P1.5) 비서 +1/+2/+3일
  scoutKeep() { return SCOUT_RULES.keep + (this.state.staff ? this.staffFx('secretary', 'hold') : 0); },
  scoutSendCost() { return Math.round(SCOUT_RULES.send.k * this.scoutBase()); },
  scoutRefreshCost() { const F = SCOUT_RULES.refresh; return Math.max(F.min, Math.round(F.k * this.scoutBase())); },
  scoutRefreshLeft() { return Math.max(0, SCOUT_RULES.refresh.max - (this.scoutState().refresh || 0)); },
  // 거점 (P1: 본거지 하나). P2 에서 지부 지역이 더해진다
  scoutSites() { return ['home']; },
  scoutSiteRegion(site) { return site === 'home' ? PROVINCES[homeProvince()].region : (PROVINCES[site] && PROVINCES[site].region) || null; },
  scoutRegionName(r) { return (r && WORLD.regions && WORLD.regions[r] && WORLD.regions[r].name) || ''; },
  // 이번 주에 이 거점으로 스카우트를 보냈는가 (보낸 주가 지금 주)
  scoutSentThisWeek(site) { return this.scoutState().sent[site] === this.scoutWeek(); },
  // 이 거점에서 돌아오는 중인 스카우트 (없으면 null)
  scoutPending(site) { return this.scoutState().pending.find((x) => x.site === site) || null; },

  // ───────── 지원자 만들기 ─────────
  gradeCostAt(i) { const G = SCOUT_RULES.gradeCost; return G && G[i] != null ? G[i] : UNIT_RULES.grades[i][2]; },
  // 성장률 값의 등급 색인 (F..S = 0..6)
  gvIndex(gv) { const G = UNIT_RULES.grades; let i = 0; G.forEach((x, j) => { if (gv >= x[1]) i = j; }); return i; },
  // r: 지원자 씨앗의 난수열. 직업·레벨은 부르는 쪽이 정한다 (cls 가 null 이면 r 로 고름). 굴림 순서: 직업 → 성장률·특성 → 띠 → 이름 → 사기 → 외형 → 승급 갈래
  makeProspect(seed, src, site, cls, level, w, shown) {
    const s = this.state, sc = this.scoutState(), r = Stats.rng(seed), G = UNIT_RULES.grades, top = G.length - 1;
    const classes = Object.keys(CLASSES);
    if (!cls) cls = classes[Math.floor(r() * classes.length)];
    const nat = this.rollNatureWith(r);
    const traits = [nat.trait, nat.trait2, nat.trait3].filter((k) => k && k !== 'none');
    // 띠 [lo, lo + w]: 진짜 등급 g 를 늘 품고 0..6 안에서 폭을 자르지 않는다 (끝 등급에서 좁아지면 진짜가 공짜로 샌다)
    const g = this.gvIndex(nat.gv), ww = Math.min(w, top), a = Math.max(0, g - ww), b = Math.min(g, top - ww);
    const lo = a + Math.floor(r() * (b - a + 1));
    const name = this.uniqueMercName(Stats.rng(Math.floor(r() * 4294967296) || 1));   // 이름 다시 뽑기 횟수가 뒤 굴림을 밀지 않게 갈라 쓴다 (baseMerc 와 같은 방식)
    const morale = randBy(r, 60, 75);
    const look = { cls, skin: pickBy(r, SKIN_TONES), hair: pickBy(r, HAIR_COLORS), longHair: r() < 0.4 };
    let adv = null, mst = null;
    if (level > this.tierCap(0)) {
      adv = pickBy(r, PROMOTIONS[cls]).key;
      if (level > this.tierCap(1)) mst = pickBy(r, MASTERS[adv]).key;
    }
    sc.n++;
    return { key: `p${sc.n}`, seed, src, site, cls, level, gv: nat.gv, traits, lo, w: ww, shown: Math.max(0, Math.min(shown, traits.length)), adv, mst,
      name, look, morale, origin: this.scoutSiteRegion(site), rival: null, until: s.day, known: false };
  },
  // 목록에 넣고 최대 길이로 자른다 (가장 오래된 것부터)
  scoutAdd(list) {
    const sc = this.scoutState();
    sc.list.push(...list);
    while (sc.list.length > SCOUT_RULES.listMax) sc.list.shift();
  },
  // 주간 갱신 (newGame 의 1주차 first, 그 뒤 정산 weeklyPayday): 지난 본거지·수소문 지원자는 떠나고 새 본거지 지원자. 수소문 횟수 0. → 새 지원자 수
  // 직업 5개가 하나씩 보장된다 (앞 다섯 칸이 직업 5개를 섞은 순서, 남는 칸은 아무 직업)
  scoutWeekly(first) {
    const s = this.state, sc = this.scoutState(), wk = this.scoutWeek(), H = SCOUT_RULES.home;
    sc.list = sc.list.filter((p) => p.src !== 'home' && p.src !== 'refresh');
    sc.wk = wk;
    sc.refresh = 0;
    const n = this.scoutHomeCount(), w = this.scoutHomeWidth(), site = SCOUT_SITE_ID.home, end = this.scoutWeekEnd();
    const classes = Object.keys(CLASSES).slice(), ro = Stats.rng(Stats.mix(s.unitSalt || 1, SCOUT_TAG.order, wk, site));
    for (let i = classes.length - 1; i > 0; i--) { const j = Math.floor(ro() * (i + 1)); const t = classes[i]; classes[i] = classes[j]; classes[j] = t; }
    const out = [];
    for (let i = 0; i < n; i++) {
      const p = this.makeProspect(Stats.mix(s.unitSalt || 1, SCOUT_TAG.home, wk, site, i), 'home', 'home', classes[i] || null, 1, w, H.shown);
      p.until = end;
      out.push(p);
      this.scoutAdd([p]);   // 하나씩 넣어 다음 지원자의 이름 굴림이 앞 이름을 피하게
    }
    if (s.staff) this.staffScoutHome();   // (P1.5) 본거지 주간 스태프 카드 (랭크 E+)
    return out.length;
  },
  // 다시 수소문: 이번 주에 신병 refresh.n 명 더 (주 refresh.max 번). → 새 지원자 목록 또는 undefined
  scoutRefresh() {
    const s = this.state;
    if (!this.scoutOn()) return;
    const sc = this.scoutState(), F = SCOUT_RULES.refresh, H = SCOUT_RULES.home;
    if (this.scoutRefreshLeft() <= 0) return this.toast('이번 주에는 더 수소문할 수 없습니다.');
    const cost = this.scoutRefreshCost();
    if (s.gold < cost) return this.toast('금화가 부족합니다.');
    s.gold -= cost;
    sc.refresh++;
    sc.st.fee += cost;
    const wk = this.scoutWeek(), w = this.scoutHomeWidth(), end = this.scoutWeekEnd(), out = [];
    for (let i = 0; i < F.n; i++) {
      const p = this.makeProspect(Stats.mix(s.unitSalt || 1, SCOUT_TAG.refresh, wk, sc.refresh, i), 'refresh', 'home', null, 1, w, H.shown);
      p.until = end;
      out.push(p);
      this.scoutAdd([p]);
    }
    this.log(`다시 수소문해 신병 지원자 ${out.length}명을 더 찾았습니다. (-${cost} 금화)`);
    this.saveManagement();
    return out;
  },
  // 숙련병 스카우트 보내기 (거점마다 주 1번): 값 send.k × V, days 일 뒤 숙련 지원자 scoutSendCount() 명 (레벨 = 보낸 날의 Ls). → 돌아오는 스카우트 또는 undefined
  scoutSend(site = 'home') {
    const s = this.state;
    if (!this.scoutOn()) return;
    if (!this.scoutSites().includes(site)) return this.toast('보낼 수 없는 곳입니다.');
    const sc = this.scoutState(), S = SCOUT_RULES.send;
    if (this.scoutSentThisWeek(site)) return this.toast('이번 주에는 이미 스카우트를 보냈습니다.');
    const fee = this.scoutSendCost();
    if (s.gold < fee) return this.toast('금화가 부족합니다.');
    s.gold -= fee;
    sc.st.fee += fee;
    const wk = this.scoutWeek(), job = { site, at: s.day + S.days, wk, lv: this.scoutLevel(), n: this.scoutSendCount(), fee };
    sc.sent[site] = wk;
    sc.pending.push(job);
    const where = site === 'home' ? '본거지' : this.scoutRegionName(this.scoutSiteRegion(site));
    this.log(`숙련병 스카우트를 ${where}${josa(where, '으로', '로')} 보냈습니다. ${S.days}일 뒤 숙련 지원자 ${job.n}명(Lv.${job.lv} 기준)이 찾아옵니다. (-${fee} 금화)`);
    this.saveManagement();
    return job;
  },
  // 하루 (nextDay, 날이 오른 뒤): 돌아온 스카우트의 지원자, 기한이 지난 지원자 정리. 난수 없음 (지원자는 소금 주사위)
  scoutDaily() {
    const s = this.state, sc = this.scoutState(), S = SCOUT_RULES.send;
    if (s.staff && sc.staffCards) sc.staffCards = sc.staffCards.filter((c) => c.until >= s.day);   // (P1.5) 기한이 지난 스태프 카드 (조용히)
    const gone = sc.list.filter((p) => p.until < s.day);
    if (gone.length) {
      sc.list = sc.list.filter((p) => p.until >= s.day);
      gone.filter((p) => p.src === 'send').forEach((p) => {
        sc.st.expired++;
        this.log(`숙련 지원자 ${p.name}${josa(p.name, '이', '가')} 다른 일자리를 찾아 떠났습니다.`);
      });
    }
    const due = sc.pending.filter((x) => x.at <= s.day);
    if (!due.length) return;
    sc.pending = sc.pending.filter((x) => x.at > s.day);
    due.forEach((job) => {
      const site = SCOUT_SITE_ID[job.site] != null ? SCOUT_SITE_ID[job.site] : 0, out = [];
      for (let i = 0; i < job.n; i++) {
        const p = this.makeProspect(Stats.mix(s.unitSalt || 1, SCOUT_TAG.send, job.wk, site, i), 'send', job.site, null, job.lv, S.w, 99);
        p.shown = Math.max(0, p.traits.length - S.hide);
        p.until = s.day + this.scoutKeep();
        out.push(p);
        this.scoutAdd([p]);
      }
      this.log(`숙련병 스카우트가 돌아왔습니다: 숙련 지원자 ${out.map((p) => `${CLASSES[p.cls].name} ${p.name}`).join(', ')} (Lv.${job.lv}, 도착한 날 포함 ${this.scoutKeep() + 1}일 머묾).`, 'event');
      if (s.staff) this.staffScoutSend(job);   // (P1.5) send.p 확률로 스태프 카드 1장
    });
  },

  // ───────── 보이는 정보 (화면·봇은 이것만 읽는다) ─────────
  scoutFind(key) { return this.scoutOn() ? this.scoutState().list.find((p) => p.key === key) || null : null; },
  // 띠: { lo, hi, text } — 뒷조사 뒤에는 진짜 한 글자
  prospectBand(p) {
    const G = UNIT_RULES.grades;
    if (p.known) { const g = this.gvIndex(p.gv); return { lo: g, hi: g, text: G[g][0] }; }
    return { lo: p.lo, hi: p.lo + p.w, text: p.w ? `${G[p.lo][0]}~${G[p.lo + p.w][0]}` : G[p.lo][0] };
  },
  // 보이는 특성 키 (앞 shown 개, 뒷조사 뒤 전부)와 숨은 개수 (「?」 칩 수)
  prospectTraits(p) {
    const n = p.known ? p.traits.length : p.shown;
    return { shown: p.traits.slice(0, n), hidden: p.traits.length - n };
  },
  // 보이는 것만 적은 가짜 대원 (주급·상극·호가 계산용 — 숨은 특성이 새지 않게). known 이면 진짜 특성 전부
  prospectVisibleUnit(p) {
    const t = this.prospectTraits(p).shown;
    return { role: 'unit', cls: p.cls, level: p.level, gv: p.known ? p.gv : null, trait: t[0] || 'none', trait2: t[1] || null, trait3: t[2] || null };
  },
  // 진짜 대원 꼴 (영입 뒤 값 — 뒷조사 뒤의 몸값)
  prospectTrueUnit(p) {
    return { role: 'unit', cls: p.cls, level: p.level, gv: p.gv, trait: p.traits[0] || 'none', trait2: p.traits[1] || null, trait3: p.traits[2] || null };
  },
  // C·평범 기준값: C 주급 × 신병 2 / 숙련 3 (hireCost 배율)
  prospectBaseValue(p) { return this.hireCost({ role: 'unit', cls: p.cls, level: p.level, trait: 'none' }); },
  // 호가. 뒷조사 전: C 기준값 × 띠 안 등급 배율의 평균 × 보이는 특성 catCost. 뒷조사 뒤: 실제 몸값 hireCost (경쟁 웃돈은 P2)
  prospectAsk(p) {
    const R = UNIT_RULES, rv = p.rival ? SCOUT_RULES.rival.mul : 1;
    if (p.known) {
      // hireCost(m) 과 같은 식·같은 곱 순서 (natureCostMul = 등급 배율 × 특성 catCost) — 등급 배율만 gradeCost 손잡이를 따른다
      const u = this.prospectTrueUnit(p), nm = this.gradeCostAt(this.gvIndex(p.gv)) * this.traitsOf(u).reduce((x, k) => x * (R.catCost[R.traitCat[k]] || 1), 1);
      const real = Math.round(this.wage({ ...u, trait: 'none', trait2: null, trait3: null }) * (p.level > 1 ? 3 : 2) * nm);
      return rv === 1 ? real : Math.round(real * rv);
    }
    const b = this.prospectBand(p);
    let g = 0;
    for (let i = b.lo; i <= b.hi; i++) g += this.gradeCostAt(i);
    g /= b.hi - b.lo + 1;
    const t = this.prospectTraits(p).shown.reduce((x, k) => x * (R.catCost[R.traitCat[k]] || 1), 1);
    return Math.round(this.prospectBaseValue(p) * g * t * rv);
  },
  // 표시 주급: 뒷조사 전에는 보이는 특성만 넣은 값 (화면에 「약」), 뒤에는 실제 주급
  prospectWage(p) { return this.wage(p.known ? this.prospectTrueUnit(p) : this.prospectVisibleUnit(p)); },
  prospectInspectCost(p) { const I = SCOUT_RULES.inspect; return Math.max(I.min, Math.round(I.k * this.prospectBaseValue(p))); },
  // 보이는 특성과 상극인 대장들 (카드 경고)
  prospectClashes(p) { const u = this.prospectVisibleUnit(p); u.id = -1; return this.captainClashes(u); },
  // 남은 날 (오늘 포함)
  prospectDaysLeft(p) { return Math.max(0, p.until - this.state.day + 1); },
  // 탭 배지·HUD 의 지원자 수
  scoutCount() { return this.scoutOn() ? this.scoutState().list.length : 0; },

  // ───────── 뒷조사 · 영입 ─────────
  scoutInspect(key) {
    const s = this.state, p = this.scoutFind(key);
    if (!p) return;
    if (p.known) return this.toast('이미 뒷조사를 마쳤습니다.');
    const cost = this.prospectInspectCost(p);
    if (s.gold < cost) return this.toast('금화가 부족합니다.');
    s.gold -= cost;
    p.known = true;
    p.shown = p.traits.length;
    this.scoutState().st.inspect += cost;
    const t = p.traits.map((k) => TRAITS[k] ? TRAITS[k].name : k);
    this.log(`${p.name}${josa(p.name, '을', '를')} 뒷조사했습니다: 성장률 ${UNIT_RULES.grades[this.gvIndex(p.gv)][0]}(${p.gv})${t.length ? ` · ${t.join(' · ')}` : ''}. 호가 ${this.prospectAsk(p)}. (-${cost} 금화)`);
    this.saveManagement();
    return p;
  },
  // 지원자 대원 만들기 (영입·카드 펼침 공용): 지원자 씨앗의 난수열 → makeVeteran(승급 갈래 지정) → 이름·외형·사기는 지원자 값. Math.random 을 쓰지 않는다.
  // real: 진짜 성장률·특성 (영입). 아니면 카드 펼침용 (뒷조사 전 = 성장률 기준값·보이는 특성)
  prospectUnit(p, real) {
    const t = real ? p.traits : this.prospectTraits(p).shown;
    const nat = { gv: real || p.known ? p.gv : UNIT_RULES.ref, trait: t[0] || 'none', trait2: t[1] || null, trait3: t[2] || null, origin: p.origin };
    const m = this.makeVeteran(p.cls, p.level, Stats.rng(p.seed), nat, { adv: p.adv, master: p.mst });
    m.name = p.name;
    m.morale = p.morale;
    m.look = { ...p.look, ...(m.adv ? { adv: m.adv } : {}), ...(m.master ? { master: m.master } : {}) };
    return m;
  },
  // 카드 펼침용 가짜 대원 (화면 전용): s.nextId 를 되돌리고 저장하지 않는다. 지원자·뒷조사 상태별로 캐시
  prospectPreview(p) {
    const s = this.state, ck = `${s.unitSalt}:${p.key}:${p.known ? 1 : 0}`;
    this._prospectCache = this._prospectCache || new Map();
    if (this._prospectCache.has(ck)) return this._prospectCache.get(ck);
    const id = s.nextId, m = this.prospectUnit(p, false);
    s.nextId = id;
    m.id = -1;
    if (this._prospectCache.size > 200) this._prospectCache.clear();
    this._prospectCache.set(ck, m);
    return m;
  },
  scoutHire(key) {
    const s = this.state, sc = this.scoutOn() ? this.scoutState() : null, p = this.scoutFind(key);
    if (!p) return;
    if (this.bedsUsed() >= this.capacity()) return this.toast(this.bedsFullText());
    const cost = this.prospectAsk(p);
    if (s.gold < cost) return this.toast('금화가 부족합니다.');
    s.gold -= cost;
    const m = this.prospectUnit(p, true);
    s.mercs.push(m);
    sc.list = sc.list.filter((x) => x.key !== key);
    sc.st.hire++;
    sc.st.hireGold += cost;
    const t = this.traitsOf(m).map((k) => TRAITS[k].name), rg = this.scoutRegionName(p.origin);
    this.log(`${p.level > 1 ? '숙련' : '신병'} ${CLASSES[p.cls].name} ${m.name}(Lv.${m.level}, 성장률 ${this.unitApt(m)}(${m.gv})${t.map((x) => ` · ${x}`).join('')}${rg ? `, 출신 ${rg}` : ''})${josa(m.name, '을', '를')} 영입했습니다. 예비 인원으로 대기합니다. (-${cost} 금화)`);
    this.toast(`${m.name} 영입 — 예비 인원`);
    this.saveManagement();
    return m;
  },
  // ───────── 길드 스태프 (P1.5, §5 — s.staff 가 있는 판만. 효과는 SCOUT_RULES.staff.live 의 역할만) ─────────
  staffOn() { return !!(this.state && this.state.staff); },
  // 카드로 나오고 효과가 붙는 역할 (P1.5: 비서·사범·의무관·접수원). 나머지 셋(관리인·정보상·전속상인)은 데이터만 있고 P2 에서 붙는다
  staffLive(role) { return SCOUT_RULES.staff.live.includes(role); },
  staffRoles() { return Object.keys(STAFF_ROLES).filter((k) => this.staffLive(k)); },
  // 시설 → 역할 키 (자리 없음 null)
  staffRoleOf(fac) { return Object.keys(STAFF_ROLES).find((k) => STAFF_ROLES[k].fac === fac) || null; },
  // 자리가 열렸는가: 그 시설이 1단계 이상
  staffSeatOpen(role) { return this.state.facilities[STAFF_ROLES[role].fac] > 0; },
  // 효과 값: 사람 없음·시설 0단계·끈 판·아직 효과 없는 역할이면 0
  staffFx(role, key) {
    const s = this.state, p = s && s.staff && s.staff[role];
    if (!p || !this.staffLive(role) || !this.staffSeatOpen(role)) return 0;
    const v = STAFF_ROLES[role].fx[key];
    return (v && v[p.g]) || 0;
  },
  staffWage(g) { return SCOUT_RULES.staff.wage[g]; },
  staffFeeOf(g) { return this.staffWage(g) * SCOUT_RULES.staff.fee; },
  // 주급 합 (정산·다음 정산 예고·머리줄)
  staffWageTotal() { const S = this.state.staff; return S ? Object.values(S).reduce((a, p) => a + p.wage, 0) : 0; },
  // 머리줄·시설 탭: { n: 고용한 수, max: 효과가 붙는 자리 수, wage: 주급 합 }
  staffSummary() { const S = this.state.staff || {}; return { n: Object.keys(S).length, max: this.staffRoles().length, wage: this.staffWageTotal() }; },
  // 이름 (전속상인은 「한스(한스 상단)」 꼴)
  staffName(role, name) { return role === 'merchant' ? `${name}(${name} 상단)` : name; },
  // 효과 글: 등급 a~b (b 없으면 a 한 등급)
  staffText(role, a, b = a) { const R = STAFF_ROLES[role]; return R.text(R.fx, a, b); },
  // 시설 탭 한 줄 (화면 전용): { role, kind: 'on'|'empty'|'closed', text } · 효과 없는 역할·끈 판 null
  staffSeatLine(fac) {
    const role = this.staffRoleOf(fac);
    if (!this.staffOn() || !role || !this.staffLive(role)) return null;
    const R = STAFF_ROLES[role], p = this.state.staff[role], f = FACILITIES[fac].name;
    if (!this.staffSeatOpen(role)) return { role, kind: 'closed', text: `${f}${josa(f, '을', '를')} 지으면 ${R.name}${josa(R.name, '을', '를')} 둘 수 있음` };
    if (!p) return { role, kind: 'empty', text: `${R.name} 자리 비어 있음` };
    return { role, kind: 'on', text: `상주: ${R.name} ${this.staffName(role, p.name)} · ${STAFF_GRADES[p.g]} · 주급 ${p.wage} · ${this.staffText(role, p.g)}` };
  },

  // ───────── 스태프 카드 (지원자처럼 — 띠·뒷조사·남은 날) ─────────
  staffCards() { const sc = this.state.scout; return (sc && sc.staffCards) || []; },
  staffFind(key) { return this.staffOn() ? this.staffCards().find((c) => c.key === key) || null : null; },
  // 배지·HUD 모집 수: 올라갈 수 있는 카드만 센다 (빈 자리거나 띠 끝이 지금 사람보다 높음 — staffCardUp). 같은·낮은 등급 교체 카드는 보고서에만
  staffCardCount() { return this.staffOn() ? this.staffCards().filter((c) => this.staffCardUp(c)).length : 0; },
  // 이 카드로 나아질 수 있나 (화면 전용): 자리가 비었거나 띠 끝 > 지금 등급. 역할 무게(§5.4 「나머지 ×1」)는 그대로라 랭크 E·D 본거지 견습 카드는 자주 아니다
  staffCardUp(c) { const cur = this.staffCurrent(c.role); return !cur || this.staffBand(c).hi > cur.g; },
  // 띠: { lo, hi, text } — 뒷조사 뒤나 한 등급 카드는 진짜 등급
  staffBand(c) {
    if (c.known || c.lo === c.hi) return { lo: c.g, hi: c.g, text: STAFF_GRADES[c.g] };
    return { lo: c.lo, hi: c.hi, text: `${STAFF_GRADES[c.lo]}~${STAFF_GRADES[c.hi]}` };
  },
  // 계약금: 뒷조사 전은 띠 안 등급 계약금의 평균 (견습~숙련 500 · 숙련~명인 1,500), 뒤는 정확한 값
  staffAsk(c) {
    const b = this.staffBand(c);
    let a = 0;
    for (let g = b.lo; g <= b.hi; g++) a += this.staffFeeOf(g);
    return Math.round(a / (b.hi - b.lo + 1));
  },
  // 주급 범위 { lo, hi } (뒷조사 뒤 같은 값)
  staffWageRange(c) { const b = this.staffBand(c); return { lo: this.staffWage(b.lo), hi: this.staffWage(b.hi) }; },
  staffInspectCost(c) { const I = SCOUT_RULES.staff.inspect; return Math.max(I.min, Math.round(I.k * this.staffAsk(c))); },
  staffDaysLeft(c) { return Math.max(0, c.until - this.state.day + 1); },
  // 카드 효과 글 (띠 범위)
  staffCardText(c) { const b = this.staffBand(c); return this.staffText(c.role, b.lo, b.hi); },
  // 교체 비교: 지금 그 자리 사람 (없으면 null)
  staffCurrent(role) { return (this.state.staff && this.state.staff[role]) || null; },
  // 카드 만들기. r: 카드 씨앗의 난수열. 띠 [lo, hi] 는 부르는 쪽 (랭크 표). 굴림 순서: 역할 → 등급 → 이름 → 외형. 뽑을 역할이 없으면 null
  makeStaffCard(seed, from, site, lo, hi) {
    const s = this.state, sc = this.scoutState(), r = Stats.rng(seed), S = SCOUT_RULES.staff;
    const roles = this.staffRoles(), w = roles.map((k) => {
      if (!this.staffSeatOpen(k)) return 0;
      const cur = s.staff[k];
      return !cur || hi > cur.g ? S.needMul : 1;
    });
    const tot = w.reduce((a, x) => a + x, 0);
    if (!tot) return null;
    let x = r() * tot, i = 0;
    while (i < roles.length - 1 && (x -= w[i]) >= 0) i++;
    while (!w[i]) i--;   // 부동소수 끝 칸 보호 (무게 0 칸에 서지 않게)
    const role = roles[i], g = lo + Math.floor(r() * (hi - lo + 1));
    const name = this.uniqueMercName(Stats.rng(Math.floor(r() * 4294967296) || 1));
    const classes = Object.keys(CLASSES);
    const look = { cls: classes[Math.floor(r() * classes.length)], skin: pickBy(r, SKIN_TONES), hair: pickBy(r, HAIR_COLORS), longHair: r() < 0.4 };
    sc.sid = (sc.sid || 0) + 1;
    return { key: `t${sc.sid}`, seed, role, g, lo, hi, from, wk: this.scoutWeek(), site, name, look, origin: this.scoutSiteRegion(site), until: s.day, known: lo === hi };
  },
  staffAddCard(c) {
    const sc = this.scoutState();
    if (!sc.staffCards) sc.staffCards = [];
    sc.staffCards.push(c);
    while (sc.staffCards.length > SCOUT_RULES.staff.listMax) sc.staffCards.shift();
  },
  // 본거지 주간 카드 (scoutWeekly 에서): 랭크 표 grade.home 의 띠. 같은 주에 다시 불러도 같은 카드 (그 주 본거지 카드를 먼저 지움)
  staffScoutHome() {
    const s = this.state, sc = this.scoutState(), wk = this.scoutWeek(), band = SCOUT_RULES.staff.grade.home[this.rankIndex()];
    if (sc.staffCards) sc.staffCards = sc.staffCards.filter((c) => !(c.from === 'home' && c.wk === wk));
    if (!band) return null;
    const c = this.makeStaffCard(Stats.mix(s.unitSalt || 1, SCOUT_TAG.staffHome, wk, SCOUT_SITE_ID.home, 0), 'home', 'home', band[0], band[1]);
    if (!c) return null;
    c.until = this.scoutWeekEnd() + this.staffFx('secretary', 'hold');
    this.staffAddCard(c);
    const R = STAFF_ROLES[c.role], f = FACILITIES.tavern.name;
    this.log(`${f}에 ${R.name} 후보 ${c.name}${josa(c.name, '이', '가')} 찾아왔습니다 (${FACILITIES[R.fac].name} · ${this.staffBand(c).text}).`);
    return c;
  },
  // 숙련병 스카우트가 돌아올 때 (scoutDaily): send.p 확률로 grade.send 띠의 카드 1장. 남은 날 = 도착 + scoutKeep()
  staffScoutSend(job) {
    const s = this.state, S = SCOUT_RULES.staff, band = S.grade.send[this.rankIndex()];
    if (!band) return null;
    const site = SCOUT_SITE_ID[job.site] != null ? SCOUT_SITE_ID[job.site] : 0, seed = Stats.mix(s.unitSalt || 1, SCOUT_TAG.staffSend, job.wk, site, 0);
    if (Stats.rng(Stats.mix(seed, 1))() >= S.send.p) return null;
    const c = this.makeStaffCard(seed, 'send', job.site, band[0], band[1]);
    if (!c) return null;
    c.until = s.day + this.scoutKeep();
    this.staffAddCard(c);
    const R = STAFF_ROLES[c.role];
    this.log(`숙련병 스카우트가 ${R.name} 후보 ${c.name}${josa(c.name, '을', '를')} 데려왔습니다 (${FACILITIES[R.fac].name} · ${this.staffBand(c).text}).`, 'event');
    return c;
  },

  // ───────── 뒷조사 · 고용 · 해고 · 정산 ─────────
  staffInspect(key) {
    const s = this.state, c = this.staffFind(key);
    if (!c) return;
    if (c.known) return this.toast('이미 뒷조사를 마쳤습니다.');
    const cost = this.staffInspectCost(c);
    if (s.gold < cost) return this.toast('금화가 부족합니다.');
    s.gold -= cost;
    c.known = true;
    const st = this.scoutState().st;
    st.staffInspect = (st.staffInspect || 0) + cost;
    const R = STAFF_ROLES[c.role];
    this.log(`${R.name} 후보 ${c.name}${josa(c.name, '을', '를')} 뒷조사했습니다: ${STAFF_GRADES[c.g]}. 계약금 ${this.staffAsk(c)} · 주급 ${this.staffWage(c.g)}. (-${cost} 금화)`);
    this.saveManagement();
    return c;
  },
  // 고용 (교체면 옛 사람은 떠난다 — 환불 없음). 값 = staffAsk (뒷조사 전은 띠 평균)
  scoutHireStaff(key) {
    const s = this.state, c = this.staffFind(key);
    if (!c) return;
    const R = STAFF_ROLES[c.role], f = FACILITIES[R.fac].name;
    if (!this.staffSeatOpen(c.role)) return this.toast(`${f}${josa(f, '을', '를')} 지으면 고용할 수 있습니다.`);
    const cost = this.staffAsk(c);
    if (s.gold < cost) return this.toast('금화가 부족합니다.');
    s.gold -= cost;
    const sc = this.scoutState(), st = sc.st, old = s.staff[c.role];
    if (old) this.log(`${f} ${R.name} ${this.staffName(c.role, old.name)}(${STAFF_GRADES[old.g]})${josa(STAFF_GRADES[old.g], '이', '가')} 자리를 내주고 떠났습니다.`);
    const p = { name: c.name, look: c.look, g: c.g, wage: this.staffWage(c.g), origin: c.origin, day: s.day, from: c.from };
    s.staff[c.role] = p;
    sc.staffCards = sc.staffCards.filter((x) => x.key !== key);
    st.staffHire = (st.staffHire || 0) + 1;
    st.staffFee = (st.staffFee || 0) + cost;
    if (old) st.staffSwap = (st.staffSwap || 0) + 1;
    const gn = STAFF_GRADES[p.g];
    this.log(`${f} ${R.name} ${this.staffName(c.role, p.name)}(${gn})${josa(gn, '을', '를')} 고용했습니다. 주급 ${p.wage}. (-${cost} 금화)`, 'good');
    this.toast(`${R.name} ${p.name} 고용`);
    this.saveManagement();
    return p;
  },
  // 내보내기 (공짜, 환불 없음)
  staffDismiss(role) {
    const s = this.state, p = s.staff && s.staff[role];
    if (!p) return;
    delete s.staff[role];
    const st = this.scoutState().st, R = STAFF_ROLES[role], gn = STAFF_GRADES[p.g];
    st.staffDismiss = (st.staffDismiss || 0) + 1;
    this.log(`${FACILITIES[R.fac].name} ${R.name} ${this.staffName(role, p.name)}(${gn})${josa(gn, '을', '를')} 내보냈습니다.`);
    this.saveManagement();
    return p;
  },
  // 주간 정산 (weeklyPayday — 대원 정산 앞): need = 단원 주급 + 유지비 + 미룬 급료. 금화 − need 로 주급 큰 순서(같으면 역할 표 순서)대로 주고,
  // 못 받은 스태프는 빚 없이 그날 떠난다 — 대원 쪽 분기는 그대로 (가난한 판의 파산 경로가 같다). 난수 없음. → 낸 금화
  staffPayday(need) {
    const s = this.state;
    if (!s.staff) return 0;
    const order = Object.keys(STAFF_ROLES), list = Object.keys(s.staff).sort((a, b) => s.staff[b].wage - s.staff[a].wage || order.indexOf(a) - order.indexOf(b));
    if (!list.length) return 0;
    const st = this.scoutState().st;
    let avail = s.gold - need, paid = 0;
    list.forEach((k) => {
      const p = s.staff[k];
      if (avail >= p.wage) { avail -= p.wage; paid += p.wage; return; }
      delete s.staff[k];
      st.staffLeft = (st.staffLeft || 0) + 1;
      const R = STAFF_ROLES[k], nm = this.staffName(k, p.name);
      this.log(`${FACILITIES[R.fac].name} ${R.name} ${nm}${josa(nm, '이', '가')} 급료를 받지 못해 떠났습니다.`, 'bad');
    });
    s.gold -= paid;
    st.staffPay = (st.staffPay || 0) + paid;
    if (paid) this.log(`스태프 주급 ${paid} 지급.`);
    return paid;
  },
});
