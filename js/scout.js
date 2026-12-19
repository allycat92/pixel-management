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
//     카드: { key: 't<n>', seed, role, g(진짜 등급), lo, hi(띠), from: 'home'|'send'|'hunt', wk, site, name, look, origin, until, known }
//     본거지 주간 카드 1장 (랭크 E+) · 숙련병 스카우트가 돌아올 때 send.p 확률로 1장 · (P2) 대륙 수배는 늘 1장. 띠·뒷조사·남은 날은 지원자와 같은 꼴
//
//   (P2, §7 — 랭크·지부·세력의 영향, 모두 스카우팅 판만)
//   s.scout.rankHi: 지금까지 오른 가장 높은 랭크 (scoutDaily 가 적음 — K1 표는 이 값으로 연다, 명성이 줄어도 깜빡이지 않게)
//   s.scout.hunt: 대륙 수배를 보낸 주 · 거점 site = 'home' | 지부 지역 키(SCOUT_RULES.region, 본거지 지역 빼고) | 'hunt'(대륙 수배, 거점 아님)
//   지원자 src 'hunt' (대륙 수배: 처음부터 뒷조사 끝남), rival: { name, until } (경쟁 — 숙련병 스카우트·대륙 수배 지원자만)
//   엔진 B 고리: scoutSpecials(src, site, wk, job) 가 있으면 보고서마다 부른다 (본거지 주간 목록 'home' · 돌아온 숙련병 스카우트 'send' · 대륙 수배 'hunt').
//   영웅·소문 대장 굴림이 읽는 값: scoutSiteInfo(site), scoutHeroDoorMul(연고 세력, site) (K3 ×1.5 · 적대·멸망 homeland 0), scoutInformantMul() (정보상 숙련부터 ×1.25)
//
// 난수: 모두 소금 주사위 Stats.rng(Stats.mix(s.unitSalt, 꼬리표, 주·회차, 거점, 칸)) — 세계 난수(Math.random)와 s.nextId 를 쓰지 않는다
// (영입한 대원의 baseMerc id 만 s.nextId). 같은 주에 다시 만들어도 같은 목록이라 불러오기·해고로 다시 굴릴 수 없다.
'use strict';

const SCOUT_TAG = { order: 0x736f7264, home: 0x73686f6d, refresh: 0x73726566, send: 0x7373656e, staffHome: 0x737466, staffSend: 0x737473,
  hunt: 0x7368756e, staffHunt: 0x737468, rival: 0x72766c, origin: 0x6f7267 };
// 거점 지역 (SCOUT_RULES.region 과 같은 12곳 — 소금 번호가 손잡이 순서에 따라 흔들리지 않게 여기 고정). 번호: 본거지 0, 지역 1..12, 대륙 수배 13
const SCOUT_REGIONS = ['duchies', 'frostmarch', 'elderwood', 'silverwood', 'holylands', 'fogswamp', 'spine', 'redsand', 'serencoast', 'oasisroad', 'isles', 'crownlands'];
const SCOUT_SITE_ID = { home: 0, hunt: 13 };
SCOUT_REGIONS.forEach((r, i) => { SCOUT_SITE_ID[r] = i + 1; });

Object.assign(Game, {
  // 스위치 (새 게임을 만들 때만 본다)
  scoutRulesOn() { return typeof SCOUT_RULES !== 'undefined' && !!SCOUT_RULES.on; },
  // 이 판이 스카우팅 판인가 (판의 표시만)
  scoutOn() { return !!(this.state && this.state.scoutRule); },
  // 상태 칸 (없으면 기본값으로 만든다 — 스카우팅 판만)
  scoutState() {
    const s = this.state;
    if (!s.scout) s.scout = { wk: -1, n: 0, list: [], sent: {}, refresh: 0, pending: [], rankHi: 0, st: { fee: 0, inspect: 0, hire: 0, hireGold: 0, swap: 0, poached: 0, expired: 0, lastSwap: 0 } };
    return s.scout;
  },
  scoutWeek() { if (this.yearTurns) return this.state.day - 1; return Math.floor((this.state.day - 1) / 7); },
  // 이번 주 목록이 떠나는 날 (다음 정산 전날)
  scoutWeekEnd() { if (this.yearTurns) return this.state.day; return 7 * (this.scoutWeek() + 1); },
  // 숙련 지원자 레벨 Ls = clamp(min(veteranLevel, ⌊훈련 천장⌋ − lvGap), 2, lateCap('vet')) — 천장은 가장 센 직속 단 대원 평균 − 2 라서 Ls 는 평균 −4.
  // 직속 단에 대원이 없으면 veteranLevel 만
  scoutLevel() {
    const ceil = this.trainCeiling();
    let L = this.veteranLevel();
    if (ceil != null) L = Math.min(L, Math.floor(ceil) - SCOUT_RULES.lvGap);
    const base=clamp(L,2,this.lateCap('vet'));
    const core=this.supplyLevel(), desk=this.state.facilities.tavern;
    if(core<12 || desk<2)return base;
    const trained=Math.floor(core*(50+5*desk)/100);
    return Math.max(base,Math.min(36,trained,Math.floor(ceil)-SCOUT_RULES.lvGap));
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
  // (P2) 거점 덤 (scoutSiteInfo().extra: K2 같은 지역 지부 2곳 +1 · K3 거점 주인 우호 45+ +1) — 한 거점 최대 send.max
  scoutSendCount(site = 'home') { return this.scoutSendParts(site).total; },
  // Q114-2: 인원의 짜임 { base: 덤 앞 인원, total: 실제 인원(덤 포함 — 한 거점 최대 send.max), extra: 거점 덤 } — scoutSendCount 와 같은 셈 (화면이 「총 n명(덤 포함)」을 적는다)
  scoutSendParts(site = 'home') {
    const S = SCOUT_RULES.send, lv = this.state.facilities.tavern;
    let n = S.n[0];
    S.at.forEach((a, i) => { if (lv >= a && S.n[i] != null) n = S.n[i]; });
    if (this.state.staff) n = Math.max(n, Math.min(SCOUT_RULES.staff.limits.send, n + this.staffFx('clerk', 'send')));
    const extra = this.scoutSiteInfo(site).extra;
    return { base: n, total: extra ? Math.max(n, Math.min(S.max || n + extra, n + extra)) : n, extra };
  },
  // Q114-2: 거점 줄의 인원 글 — 「총 3명」, 덤이 붙으면 「총 3명 (왕국 신뢰 덤 1명 포함)」 (전에는 「3명 … 왕국 신뢰 +1명」이 4명으로 읽혔다)
  scoutSendCountText(site = 'home') {
    const P = this.scoutSendParts(site), I = this.scoutSiteInfo(site), add = P.total - P.base;
    if (!P.extra) return `총 ${P.total}명`;
    const why = [I.door === 'perk' ? I.why : null, I.branches >= SCOUT_RULES.regionFee.branchN ? `지부 ${I.branches}곳` : null].filter(Boolean).join('·');
    return add > 0 ? `총 ${P.total}명 (${why} 덤 ${add}명 포함)` : `총 ${P.total}명 (한 거점 최대 ${P.total}명 — ${why} 덤 없음)`;
  },
  // 숙련 지원자·스태프 카드가 도착 뒤 남는 날: keep. (P1.5) 비서 +1/+2/+3일
  scoutKeep() { return SCOUT_RULES.keep + (this.state.staff ? this.staffFx('secretary', 'hold') : 0); },
  // (P2) 지부 거점은 먼 지역일수록 비싸다: × (1 + feeStep × max(0, 지역 최저 영지 등급 − 1)) — 본거지 × 1 (P1 값 그대로)
  scoutSendCost(site = 'home') {
    const f = this.scoutSiteInfo(site).feeMul, v = SCOUT_RULES.send.k * this.scoutBase();
    return Math.round(f === 1 ? v : v * f);
  },
  scoutSendDays(site = 'home') { return this.scoutSiteInfo(site).days; },
  scoutRefreshCost() { const F = SCOUT_RULES.refresh; return Math.max(F.min, Math.round(F.k * this.scoutBase())); },
  scoutRefreshLeft() { return Math.max(0, SCOUT_RULES.refresh.max - (this.scoutState().refresh || 0)); },
  // ───────── (P2) K1 랭크 — 범위·등급 (§7.2) ─────────
  // 지금까지 오른 가장 높은 랭크 (rankIndex 는 명성이 줄면 내려갈 수 있다 — 한 번 열린 것이 깜빡이지 않게). scoutDaily 가 적고, 읽을 때는 오늘 값과 큰 쪽
  scoutRankHi() { const sc = this.state.scout; return Math.max((sc && sc.rankHi) || 0, this.rankIndex()); },
  // K1 표의 이 랭크 칸 (SCOUT_RULES.rank[key][rankHi])
  scoutRankRow(key) { const v = SCOUT_RULES.rank[key]; return v[Math.min(v.length - 1, this.scoutRankHi())]; },
  // 한 주에 숙련병 스카우트를 보낼 수 있는 거점 수 (F·E 1 · D·C 2 · B·A 3 · S 4)
  scoutSiteCap() { return this.scoutRankRow('sites'); },
  // 이번 주에 보낸 거점 수 (대륙 수배는 따로)
  scoutSitesUsed() { const sc = this.scoutState(), wk = this.scoutWeek(); return Object.keys(sc.sent).filter((k) => sc.sent[k] === wk).length; },
  // 본거지·수소문 지원자의 보이는 특성 수 (랭크 C 부터 +1)
  scoutHomeShown() { return SCOUT_RULES.home.shown + (this.scoutRankHi() >= SCOUT_RULES.rank.shownAt ? 1 : 0); },
  scoutHuntOpen() { return this.scoutRankHi() >= SCOUT_RULES.rank.huntAt; },
  // 머리 한 줄 (§7.7): 「랭크 C · 거점 2곳 · 스태프 숙련까지」
  scoutRankLine() {
    const hi = this.scoutRankHi(), S = SCOUT_RULES.staff, top = [S.grade.home, S.grade.send, S.grade.hunt].reduce((a, t) => {
      const b = t && t[hi]; return b && (!this.scoutHuntOpen() ? t !== S.grade.hunt : true) ? Math.max(a, b[1]) : a;
    }, -1);
    // Q67: 화면 글의 「랭크」 → 「길드 등급」 (상단 막대와 같은 말)
    // Q96 L18-6: 해금은 역대 최고 등급으로 유지된다 — 지금 등급이 더 낮으면 둘 다 적는다 (규칙은 그대로)
    const cur = this.rankIndex(), grade = hi > cur ? `스카우팅 해금 기준: 역대 최고 길드 등급 ${RANKS[hi].name}(현재 ${RANKS[cur].name})` : `길드 등급 ${RANKS[hi].name}`;
    return [grade, `거점 ${this.scoutSiteCap()}곳`, this.state.staff ? (top >= 0 ? `스태프 ${STAFF_GRADES[top]} 등급까지` : '스태프 — 길드 등급 E부터') : null].filter(Boolean).join(' · ');
  },
  // 잠긴 것 (회색 줄, §7.2 표시): 다음에 열리는 거점 수·대륙 수배·명인 스태프
  scoutLockedLines() {
    const hi = this.scoutRankHi(), R = SCOUT_RULES.rank, out = [];
    // Q67: 「랭크」 → 「길드 등급」
    if (!this.scoutHuntOpen()) out.push(`대륙 수배 — 길드 등급 ${RANKS[R.huntAt].name}부터`);
    if (this.state.staff && !this.scoutHuntOpen()) out.push(`명인 스태프 — 대륙 수배(길드 등급 ${RANKS[R.huntAt].name})부터`);
    const next = R.sites.findIndex((n, i) => i > hi && n > R.sites[hi]);
    if (next > 0) out.push(`거점 ${R.sites[next]}곳 — 길드 등급 ${RANKS[next].name}부터`);
    return out;
  },

  // ───────── (P2) K2 지부 거점 · K3 세력 문 (§7.3·§7.4) ─────────
  scoutHomeRegion() { return PROVINCES[homeProvince()].region; },
  // 그 지역의 열린 지부 영지 (본거지 영지 빼고)
  scoutBranchesIn(region) {
    const B = this.state.branches || {}, home = homeProvince();
    return Object.keys(B).filter((p) => B[p] && p !== home && PROVINCES[p] && PROVINCES[p].region === region);
  },
  // 거점: 본거지 + 지부가 있는 지역 (본거지 지역의 지부는 본거지 거점에 묶임). 순서는 SCOUT_REGIONS
  scoutSites() {
    const home = this.scoutHomeRegion(), out = ['home'];
    SCOUT_REGIONS.forEach((r) => { if (r !== home && this.scoutBranchesIn(r).length) out.push(r); });
    return out;
  },
  scoutSiteRegion(site) {
    if (site === 'home') return this.scoutHomeRegion();
    if (site === 'hunt') return null;
    if (SCOUT_RULES.region[site] || SCOUT_SITE_ID[site] != null) return site;
    return (PROVINCES[site] && PROVINCES[site].region) || null;
  },
  scoutRegionName(r) { return (r && WORLD.regions && WORLD.regions[r] && WORLD.regions[r].name) || ''; },
  scoutSiteName(site) { return site === 'home' ? '본거지' : site === 'hunt' ? '대륙 수배' : this.scoutRegionName(this.scoutSiteRegion(site)); },
  // 세력 문: { door: 'perk'|'normal'|'stop', why } — 재앙·반군 손·멸망·전면전 상대·적대·평판 stopBelow 미만이면 멈춤, perkAt 이상이면 덤. 중립(지역 주민)은 보통
  scoutFactionDoor(f) {
    const D = SCOUT_RULES.door, F = f && FACTIONS[f];
    if (!F) return { door: 'normal', why: '' };
    const nm = F.short || F.name;
    if (this.isCalamity(f) || F.rebel) return { door: 'stop', why: `${nm} 손에 넘어감` };
    if (this.isDestroyed(f)) return { door: 'stop', why: `${nm} 멸망` };
    if (F.neutral) return { door: 'normal', why: '' };
    if (this.totalWarFoe(f)) return { door: 'stop', why: `${nm} 전면전` };
    const v = this.standing(f);
    // Q114-1: 평판 때문에 닫혔으면 다시 열리는 문턱을 적는다 — 열림 = 적대(hostileAt 이하)가 아니고 평판 stopBelow 이상 (위 판정 그대로).
    // 「배신자 길드」 표시는 평판으로 풀리지 않으므로 예전처럼 상태 이름만
    const hostile = this.guildHostile(f);
    if (hostile && this.state.oath && FACTION_KEYS.includes(f) && !WORLD.cults[f]) return { door: 'stop', why: '서약으로 적대' };
    if (hostile || v < D.stopBelow) {
      const need = Math.max(D.stopBelow, WORLD.rules.conquest.hostileAt + 1), traitor = !!(this.state.traitor && this.state.traitor[f]);
      return { door: 'stop', why: traitor ? `${nm} ${this.standingState(v).label}` : `${nm} 평판 ${need} 이상 필요 (지금 ${v})` };
    }
    if (v >= D.perkAt) return { door: 'perk', why: `${nm} ${this.standingState(v).label}` };
    return { door: 'normal', why: '' };
  },
  // 거점 정보 (화면과 scoutSend·도착이 같이 읽음): { site, id, region, name, home, cls, staffRole, days, tier, feeMul, branches, owner, door, why, extra }
  //   owner: 거점 주인 (본거지 = 본거지 영지 주인, 지부 = 그 지역 열린 지부 영지 주인 중 문이 가장 좋은 쪽 — 같으면 평판 높은 쪽)
  //   door: 본거지는 멈추지 않는다 (stop 이면 normal 로). extra: 인원 덤 = (지부 branchN 곳 이상 +1) + (perk +perkN)
  scoutSiteInfo(site = 'home') {
    const R = SCOUT_RULES, home = site === 'home', hunt = site === 'hunt', region = this.scoutSiteRegion(site), T = (region && R.region[region]) || {};
    let tier = 0;
    if (region && !home) PROVINCE_KEYS.forEach((p) => { if (PROVINCES[p].region === region) tier = tier ? Math.min(tier, PROVINCES[p].tier) : PROVINCES[p].tier; });
    const provs = region && !hunt ? this.scoutBranchesIn(region) : [];
    let owner = null, d = { door: 'normal', why: '' };
    if (home) {
      owner = this.owner(homeProvince());
      d = this.scoutFactionDoor(owner);
      if (d.door === 'stop') d = { door: 'normal', why: '' };
    } else if (!hunt) {
      const rk = { perk: 2, normal: 1, stop: 0 };
      provs.forEach((p) => {
        const o = this.owner(p), x = this.scoutFactionDoor(o);
        if (owner == null || rk[x.door] > rk[d.door] || (rk[x.door] === rk[d.door] && this.standing(o) > this.standing(owner))) { owner = o; d = x; }
      });
    }
    const extra = hunt ? 0 : (provs.length >= R.regionFee.branchN ? 1 : 0) + (d.door === 'perk' ? R.door.perkN : 0);
    const days = home ? R.send.days : hunt ? R.hunt.days : T.days != null ? T.days : R.send.days + Math.max(0, tier - 1);
    return { site, id: SCOUT_SITE_ID[site] != null ? SCOUT_SITE_ID[site] : 0, region, name: this.scoutSiteName(site), home, cls: home || hunt ? null : T.cls || null,
      staffRole: hunt ? null : T.staff || null, days, tier, feeMul: home || hunt ? 1 : 1 + R.regionFee.feeStep * Math.max(0, tier - 1),
      branches: provs.length, owner, door: d.door, why: d.why, extra };
  },
  // 거점 줄 한 줄 (§7.7): 「궁수·마법사 · 의무관 잦음 · 엘프 신뢰 +1명 · 2일」, 닫힌 거점은 「닫힘: 교단 냉담」
  // noDays: 날 수를 빼고 (화면 줄이 「n일 뒤 도착」을 따로 보일 때)
  // noExtra: 인원 덤 두 칸을 빼고 (화면 줄이 scoutSendCountText 로 「총 n명 (… 덤 포함)」을 따로 적을 때 — Q114-2)
  scoutSiteLine(site, noDays, noExtra) {
    const I = this.scoutSiteInfo(site), out = [];
    if (I.door === 'stop') return `닫힘: ${I.why}`;
    if (I.cls) out.push(I.cls.map((c) => CLASSES[c].name).join('·'));
    if (I.staffRole && this.state.staff) out.push(`${STAFF_ROLES[I.staffRole].name} 잦음`);
    if (I.door === 'perk' && !noExtra) out.push(`${I.why} +${SCOUT_RULES.door.perkN}명`);
    if (I.branches >= SCOUT_RULES.regionFee.branchN && !noExtra) out.push(`지부 ${I.branches}곳 +1명`);   // 본거지 줄도 (본거지 지역의 지부는 본거지 거점에 묶임 — scoutSiteInfo)
    if (I.feeMul !== 1) out.push(`비용 ×${+I.feeMul.toFixed(2)} (먼 지역)`);
    if (!noDays) out.push(`${I.days}일`);
    return out.join(' · ');
  },
  // 지금 이 거점으로 보낼 수 없는 까닭 ('' = 보낼 수 있음 — 금화는 따로)
  scoutSendBlock(site = 'home') {
    if (!this.scoutSites().includes(site)) return '보낼 수 없는 곳입니다.';
    if (this.scoutSentThisWeek(site)) return '이번 주에는 이미 스카우트를 보냈습니다.';
    if (this.scoutPending(site)) return '스카우트가 아직 돌아오는 중입니다.';
    const I = this.scoutSiteInfo(site);
    if (I.door === 'stop') return `닫힘: ${I.why}`;
    const cap = this.scoutSiteCap();
    if (this.scoutSitesUsed() >= cap) return `이번 주에는 스카우트를 보낼 수 있는 거점 ${cap}곳에 모두 보냈습니다 (길드 등급이 오르면 늘어납니다).`;   // Q67: 랭크 → 길드 등급
    return '';
  },
  // 영웅 굴림 배율 (엔진 B 고리, §6.2·§7.4): 연고 세력 f 가 적대·멸망이면 그 세력 homeland 거점에서 0, 길드 평판 door.perkAt 이상이면 × door.heroMul, 아니면 1
  scoutHeroDoorMul(f, site) {
    if (!f || !FACTIONS[f]) return 1;
    const reg = this.scoutSiteRegion(site), info = WORLD.factionInfo && WORLD.factionInfo[f], land = (info && info.homeland) || [];
    if (reg && land.includes(reg) && (this.isDestroyed(f) || this.guildHostile(f))) return 0;
    return !this.isDestroyed(f) && this.standing(f) >= SCOUT_RULES.door.perkAt ? SCOUT_RULES.door.heroMul : 1;
  },
  // 정보상 숙련부터 영웅 소문 × 1.25 (엔진 B 고리 — 없으면 1. 상한 0.8 은 부르는 쪽)
  scoutInformantMul() { return (this.state.staff && this.staffFx('informant', 'hero')) || 1; },
  // 보고서마다 엔진 B 의 영웅·소문 대장 굴림 (scoutSpecials 가 있을 때만)
  scoutReportHook(src, site, wk, job) { if (typeof this.scoutSpecials === 'function') this.scoutSpecials(src, site, wk, job); },
  // 이번 주에 이 거점으로 스카우트를 보냈는가 (보낸 주가 지금 주)
  scoutSentThisWeek(site) { return this.scoutState().sent[site] === this.scoutWeek(); },
  // 이 거점에서 돌아오는 중인 스카우트 (없으면 null)
  scoutPending(site) { return this.scoutState().pending.find((x) => x.site === site) || null; },

  // ───────── 지원자 만들기 ─────────
  recruitRate(i,level) {
    const extra=this.yearTurns && level>1 ? (i>=6?0.6:i===5?0.4:i===4?0.2:0) : 0;
    return this.gradeCostAt(i)*(1+extra);
  },
  gradeCostAt(i) { const G = SCOUT_RULES.gradeCost; return G && G[i] != null ? G[i] : UNIT_RULES.grades[i][2]; },
  // 성장률 값의 등급 색인 (F..S = 0..6)
  gvIndex(gv) { const G = UNIT_RULES.grades; let i = 0; G.forEach((x, j) => { if (gv >= x[1]) i = j; }); return i; },
  // r: 지원자 씨앗의 난수열. 직업·레벨은 부르는 쪽이 정한다 (cls 가 null 이면 r 로 고름). 굴림 순서: 직업 → 성장률·특성 → 띠 → 이름 → 사기 → 외형 → 승급 갈래
  // (P2) cls 가 배열이면 그 안에서 r 로 고름 (지부 거점 직업 2개) · best > 1 이면 성장률·특성을 best 번 굴려 gv 큰 쪽 (대륙 수배, 같으면 앞)
  makeProspect(seed, src, site, cls, level, w, shown, best) {
    const s = this.state, sc = this.scoutState(), r = Stats.rng(seed), G = UNIT_RULES.grades, top = G.length - 1;
    const classes = Object.keys(CLASSES);
    if (!cls) cls = classes[Math.floor(r() * classes.length)];
    else if (Array.isArray(cls)) cls = cls[Math.floor(r() * cls.length)];
    if(this.directorHas('talent')&&seed%10===0)best=Math.max(2,best||1);
    w=Math.max(0,w-Math.floor(this.directorSkill('eye')/25));
    shown+=Math.floor(this.directorSkill('eye')/40);
    let nat = this.rollNatureWith(r);
    for (let i = 1; i < (best || 1); i++) { const x = this.rollNatureWith(r); if (x.gv > nat.gv) nat = x; }
    const traits = [nat.trait, nat.trait2, nat.trait3].filter((k) => k && k !== 'none');
    // 띠 [lo, lo + w]: 진짜 등급 g 를 늘 품고 0..6 안에서 폭을 자르지 않는다 (끝 등급에서 좁아지면 진짜가 공짜로 샌다)
    const g = this.gvIndex(nat.gv), ww = Math.min(w, top), a = Math.max(0, g - ww), b = Math.min(g, top - ww);
    const lo = a + Math.floor(r() * (b - a + 1));
    const name = this.uniqueMercName(Stats.rng(Math.floor(r() * 4294967296) || 1), true);   // 이름 다시 뽑기 횟수가 뒤 굴림을 밀지 않게 갈라 쓴다 (baseMerc 와 같은 방식)
    const morale = randBy(r, 60, 75);
    const look = { cls, skin: pickBy(r, SKIN_TONES), hair: pickBy(r, HAIR_COLORS), longHair: r() < 0.4 };
    this.assignUnitFace(name, look, seed);
    let adv = null, mst = null;
    if (level > this.tierCap(0)) {
      adv = pickBy(r, PROMOTIONS[cls]).key;
      if (level > this.tierCap(1)) mst = pickBy(r, MASTERS[adv]).key;
    }
    sc.n++;
    return { key: `p${sc.n}`, seed, src, site, cls, level, gv: nat.gv, traits, lo, w: ww, shown: Math.max(0, Math.min(shown, traits.length)), adv, mst,
      name, look, morale, origin: this.scoutSiteRegion(site), rival: null, until: s.day, ...(this.yearTurns ? { birthYear: s.day - this.startingAge(seed, level) } : {}), known: false };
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
    const s = this.state, sc = this.scoutState(), wk = this.scoutWeek();
    sc.list = sc.list.filter((p) => p.src !== 'home' && p.src !== 'refresh');
    sc.wk = wk;
    sc.refresh = 0;
    const graduate=this.state.facilities.tavern>=3 && this.supplyLevel()>=15 ? Math.floor(this.scoutLevel()*.8) : 1;
    const n = this.scoutHomeCount(), w = this.scoutHomeWidth(), site = SCOUT_SITE_ID.home, end = this.scoutWeekEnd();
    const classes = Object.keys(CLASSES).slice(), ro = Stats.rng(Stats.mix(s.unitSalt || 1, SCOUT_TAG.order, wk, site));
    for (let i = classes.length - 1; i > 0; i--) { const j = Math.floor(ro() * (i + 1)); const t = classes[i]; classes[i] = classes[j]; classes[j] = t; }
    const out = [];
    for (let i = 0; i < n; i++) {
      const p = this.makeProspect(Stats.mix(s.unitSalt || 1, SCOUT_TAG.home, wk, site, i), 'home', 'home', classes[i] || null, i===n-1?graduate:1, w, this.scoutHomeShown());
      p.until = end;
      out.push(p);
      this.scoutAdd([p]);   // 하나씩 넣어 다음 지원자의 이름 굴림이 앞 이름을 피하게
    }
    if (s.staff) this.staffScoutHome();   // (P1.5) 본거지 주간 스태프 카드 (랭크 E+)
    this.scoutReportHook('home', 'home', wk, null);   // (P2) 엔진 B: 영웅·소문 대장 (본거지 주간 목록)
    return out.length;
  },
  // 다시 수소문: 이번 주에 신병 refresh.n 명 더 (주 refresh.max 번). → 새 지원자 목록 또는 undefined
  scoutRefresh() {
    const s = this.state;
    if (!this.scoutOn()) return;
    const sc = this.scoutState(), F = SCOUT_RULES.refresh;
    if (this.scoutRefreshLeft() <= 0) return this.toast('이번 주에는 더 수소문할 수 없습니다.');
    const cost = this.scoutRefreshCost();
    if (s.gold < cost) return this.toast('금화가 부족합니다.');
    s.gold -= cost;
    sc.refresh++;
    sc.st.fee += cost;
    const wk = this.scoutWeek(), w = this.scoutHomeWidth(), end = this.scoutWeekEnd(), out = [];
    for (let i = 0; i < F.n; i++) {
      const p = this.makeProspect(Stats.mix(s.unitSalt || 1, SCOUT_TAG.refresh, wk, sc.refresh, i), 'refresh', 'home', null, 1, w, this.scoutHomeShown());
      p.until = end;
      out.push(p);
      this.scoutAdd([p]);
    }
    this.log(`다시 수소문해 신병 지원자 ${out.length}명을 더 찾았습니다. (-${goldNum(cost)} 금화)`);
    this.saveManagement();
    return out;
  },
  // 숙련병 스카우트 보내기 (거점마다 주 1번, (P2) 한 주에 랭크 표의 거점 수까지): 값 send.k × V × 먼 지역 배율, 거점 날 수 뒤 숙련 지원자 scoutSendCount(site) 명
  // (레벨 = 보낸 날의 Ls). 세력 문이 멈춘 지부 거점은 보낼 수 없다. → 돌아오는 스카우트 또는 undefined
  scoutSend(site = 'home') {
    const s = this.state;
    if (!this.scoutOn()) return;
    const why = this.scoutSendBlock(site);
    if (why) return this.toast(why);
    const sc = this.scoutState();
    const fee = this.scoutSendCost(site);
    if (s.gold < fee) return this.toast('금화가 부족합니다.');
    s.gold -= fee;
    sc.st.fee += fee;
    const days = this.scoutSendDays(site), wk = this.scoutWeek(), job = { site, at: s.day + days, wk, lv: this.scoutLevel(), n: this.scoutSendCount(site), fee };
    sc.sent[site] = wk;
    sc.pending.push(job);
    const where = site === 'home' ? '본거지' : this.scoutRegionName(this.scoutSiteRegion(site));
    this.log(`숙련병 스카우트를 ${where}${josa(where, '으로', '로')} 보냈습니다. ${days}일 뒤 숙련 지원자 ${job.n}명(Lv.${job.lv} 기준)이 찾아옵니다. (-${goldNum(fee)} 금화)`);
    this.saveManagement();
    return job;
  },
  // ───────── (P2) 대륙 수배 (랭크 B 부터, 주 1번) ─────────
  scoutHuntCost() { return Math.round(SCOUT_RULES.hunt.k * this.scoutBase()); },
  scoutHuntedThisWeek() { return this.scoutState().hunt === this.scoutWeek(); },
  scoutHuntBlock() {
    if (!this.scoutHuntOpen()) return `대륙 수배는 길드 등급 ${RANKS[SCOUT_RULES.rank.huntAt].name}부터입니다.`;   // Q67: 랭크 → 길드 등급
    if (this.scoutHuntedThisWeek()) return '이번 주에는 이미 대륙 수배를 걸었습니다.';
    if (this.scoutPending('hunt')) return '대륙 수배가 아직 돌아오는 중입니다.';
    return '';
  },
  // 값 hunt.k × V, hunt.days 일 뒤 숙련 지원자 hunt.n 명 (성장률 best-of-hunt.best, 처음부터 뒷조사 끝남) + 스태프 카드 1장 (grade.hunt). → 돌아오는 수배 또는 undefined
  scoutHunt() {
    const s = this.state;
    if (!this.scoutOn()) return;
    const why = this.scoutHuntBlock();
    if (why) return this.toast(why);
    const sc = this.scoutState(), H = SCOUT_RULES.hunt, fee = this.scoutHuntCost();
    if (s.gold < fee) return this.toast('금화가 부족합니다.');
    s.gold -= fee;
    sc.st.fee += fee;
    sc.st.hunt = (sc.st.hunt || 0) + 1;
    const wk = this.scoutWeek(), job = { site: 'hunt', at: s.day + H.days, wk, lv: this.scoutLevel(), n: H.n, fee };
    sc.hunt = wk;
    sc.pending.push(job);
    this.log(`대륙 수배를 걸었습니다. ${H.days}일 뒤 뒷조사까지 마친 숙련 지원자 ${job.n}명(Lv.${job.lv} 기준)이 찾아옵니다. (-${goldNum(fee)} 금화)`);
    this.saveManagement();
    return job;
  },
  // 경쟁 「○○ 용병단도 노림」 (숙련병 스카우트·대륙 수배 지원자, 도착 때 한 번): 확률 (base + perGrade × 진짜 등급) × 랭크 배율.
  // 이름은 용병단 시장에서 거점 주인에게 동조하는 단 먼저, 없으면 아무 단, 시장이 비면 「다른 길드」. 기한 도착 + days, 웃돈 × mul (prospectAsk). 지원자 씨앗의 소금 주사위만
  scoutRivalRoll(p, owner) {
    const s = this.state, Rv = SCOUT_RULES.rival, r = Stats.rng(Stats.mix(p.seed, SCOUT_TAG.rival));
    if (r() >= (Rv.base + Rv.perGrade * this.gvIndex(p.gv)) * this.scoutRankRow('poach')) return null;
    if (s.rivalry) {
      const team = Math.floor(r() * s.rivalry.teams.length);
      p.until = Math.min(p.until, s.day + Rv.days);
      return p.rival = { team, name: s.rivalry.teams[team].name, until: p.until };
    }
    const mk = s.market || [], fav = owner ? mk.filter((c) => c.sympathy === owner) : [], pool = fav.length ? fav : mk;
    p.rival = { name: pool.length ? pool[Math.floor(r() * pool.length)].name : '다른 길드', until: s.day + Rv.days };
    p.until = Math.min(p.until, p.rival.until);
    return p.rival;
  },
  // 지부가 닫힌 거점 (scoutSites 에서 빠짐): 돌아오는 스카우트·그 거점 지원자·스태프 카드를 지운다 (수수료는 돌려주지 않음, 일지 한 줄). 본거지·대륙 수배는 그대로
  scoutDropClosed() {
    const s = this.state, sc = this.scoutState(), live = new Set(this.scoutSites());
    const dead = (site) => site !== 'home' && site !== 'hunt' && !live.has(site);
    const gone = new Set();
    sc.pending.forEach((x) => { if (dead(x.site)) gone.add(x.site); });
    sc.list.forEach((p) => { if (p.src === 'send' && dead(p.site)) gone.add(p.site); });
    if (!gone.size) return;
    sc.pending = sc.pending.filter((x) => !gone.has(x.site));
    sc.list = sc.list.filter((p) => !(p.src === 'send' && gone.has(p.site)));
    if (sc.staffCards) sc.staffCards = sc.staffCards.filter((c) => !(c.from === 'send' && gone.has(c.site)));
    gone.forEach((site) => {
      const nm = this.scoutRegionName(site);
      sc.st.closed = (sc.st.closed || 0) + 1;
      this.log(`${nm ? `${nm} 지부` : '지부'}가 닫혀 그 거점의 스카우트와 지원자를 잃었습니다.`, 'bad');
    });
  },
  // 하루 (nextDay, 날이 오른 뒤): 랭크 최고값, 닫힌 거점, 돌아온 스카우트·수배의 지원자, 기한이 지난 지원자 정리. 난수 없음 (지원자는 소금 주사위)
  scoutDaily() {
    const s = this.state, sc = this.scoutState(), S = SCOUT_RULES.send;
    sc.rankHi = this.scoutRankHi();   // (P2) K1
    this.scoutDropClosed();
    if (s.staff && sc.staffCards) sc.staffCards = sc.staffCards.filter((c) => c.until >= s.day);   // (P1.5) 기한이 지난 스태프 카드 (조용히)
    const gone = sc.list.filter((p) => p.until < s.day);
    if (gone.length) {
      sc.list = sc.list.filter((p) => p.until >= s.day);
      gone.forEach((p) => {
        if (p.rival && p.rival.until < s.day) {   // (P2) 경쟁 기한이 지나 다른 단이 데려감
          sc.st.poached++;
          if (this.yearTurns && s.rivalry?.teams[p.rival.team]) s.rivalry.teams[p.rival.team].prospect = p;
          this.scoreRival(p.rival.team, false, p.name + ' 영입 실패');
          this.log(`${p.rival.name}${josa(p.rival.name, '이', '가')} ${p.name}${josa(p.name, '을', '를')} 데려갔습니다.`);
        } else if (p.src === 'send' || p.src === 'hunt') {
          sc.st.expired++;
          this.log(`숙련 지원자 ${p.name}${josa(p.name, '이', '가')} 다른 일자리를 찾아 떠났습니다.`);
        }
      });
    }
    const due = sc.pending.filter((x) => x.at <= s.day);
    if (!due.length) return;
    sc.pending = sc.pending.filter((x) => x.at > s.day);
    due.forEach((job) => {
      if (job.site === 'hunt') return this.scoutHuntArrive(job);
      const site = SCOUT_SITE_ID[job.site] != null ? SCOUT_SITE_ID[job.site] : 0, out = [], I = this.scoutSiteInfo(job.site);
      const pool = job.site === 'home' ? null : (SCOUT_RULES.region[job.site] && SCOUT_RULES.region[job.site].cls) || null;
      for (let i = 0; i < job.n; i++) {
        const p = this.makeProspect(Stats.mix(s.unitSalt || 1, SCOUT_TAG.send, job.wk, site, i), 'send', job.site, pool, job.lv, S.w, 99);
        p.shown = Math.max(0, p.traits.length - S.hide);
        p.until = s.day + this.scoutKeep();
        this.scoutRivalRoll(p, I.owner);
        out.push(p);
        this.scoutAdd([p]);
      }
      const where = job.site === 'home' ? '' : ` (${this.scoutRegionName(job.site)})`;
      this.log(`숙련병 스카우트가 돌아왔습니다${where}: 숙련 지원자 ${out.map((p) => `${CLASSES[p.cls].name} ${p.name}${p.rival ? `(${p.rival.name}도 노립니다)` : ''}`).join(', ')} (Lv.${job.lv} · ${this.scoutKeep() + 1}일 머묾).`, 'event');
      if (s.staff) this.staffScoutSend(job);   // (P1.5) send.p 확률로 스태프 카드 1장
      this.scoutReportHook('send', job.site, job.wk, job);   // (P2) 엔진 B
    });
  },
  // 대륙 수배 도착: hunt.n 명 (best-of, 뒷조사 끝남, 출신 = 소금으로 고른 지역) + 경쟁 + 스태프 카드 (grade.hunt, staff.hunt.p) + 엔진 B 고리
  scoutHuntArrive(job) {
    const s = this.state, H = SCOUT_RULES.hunt, site = SCOUT_SITE_ID.hunt, out = [];
    for (let i = 0; i < job.n; i++) {
      const seed = Stats.mix(s.unitSalt || 1, SCOUT_TAG.hunt, job.wk, site, i);
      const p = this.makeProspect(seed, 'hunt', 'hunt', null, job.lv, 0, 99, H.best);
      p.known = true;
      p.shown = p.traits.length;
      p.origin = SCOUT_REGIONS[Math.floor(Stats.rng(Stats.mix(seed, SCOUT_TAG.origin))() * SCOUT_REGIONS.length)];
      p.until = s.day + this.scoutKeep();
      this.scoutRivalRoll(p, null);
      out.push(p);
      this.scoutAdd([p]);
    }
    this.log(`대륙 수배가 돌아왔습니다: 숙련 지원자 ${out.map((p) => `${CLASSES[p.cls].name} ${p.name}(${UNIT_RULES.grades[this.gvIndex(p.gv)][0]})${p.rival ? ` · ${p.rival.name}도 노립니다` : ''}`).join(', ')} (Lv.${job.lv}, 뒷조사 끝남, ${this.scoutKeep() + 1}일 머묾).`, 'event');
    if (s.staff) this.staffScoutHunt(job);
    this.scoutReportHook('hunt', 'hunt', job.wk, job);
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
      const u = this.prospectTrueUnit(p), nm = this.recruitRate(this.gvIndex(p.gv),p.level) * this.traitsOf(u).reduce((x, k) => x * (R.catCost[R.traitCat[k]] || 1), 1);
      const real = Math.round(this.wage({ ...u, trait: 'none', trait2: null, trait3: null }) * (p.level > 1 ? 3 : 2) * nm);
      return rv === 1 ? real : Math.round(real * rv);
    }
    const b = this.prospectBand(p);
    let g = 0;
    for (let i = b.lo; i <= b.hi; i++) g += this.recruitRate(i,p.level);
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
    this.log(`${p.name}${josa(p.name, '을', '를')} 뒷조사했습니다: 성장률 ${UNIT_RULES.grades[this.gvIndex(p.gv)][0]}(${p.gv})${t.length ? ` · ${t.join(' · ')}` : ''} / 호가 ${this.prospectAsk(p)} (-${goldNum(cost)} 금화)`);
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
    const s = this.state, ck = `${s.unitSalt}:${p.key}:${p.seed}:${p.name}:${p.look.face}:${p.look.hair}:${p.known ? 1 : 0}`;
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
    this.enlist(m, p.birthYear);
    if (p.rival) this.scoreRival(p.rival.team, true, p.name + ' 영입 성공');
    sc.list = sc.list.filter((x) => x.key !== key);
    sc.st.hire++;
    sc.st.hireGold += cost;
    const t = this.traitsOf(m).map((k) => TRAITS[k].name), rg = this.scoutRegionName(p.origin);
    this.log(`${p.level > 1 ? '숙련' : '신병'} ${CLASSES[p.cls].name} ${m.name}(Lv.${m.level}, 성장률 ${this.unitApt(m)}(${m.gv})${t.map((x) => ` · ${x}`).join('')}${rg ? `, 출신 ${rg}` : ''})${josa(m.name, '을', '를')} 영입했습니다. 예비 인원으로 대기합니다. (-${goldNum(cost)} 금화)`);
    this.toast(`${m.name} 영입 — 예비 인원`);
    this.saveManagement();
    return m;
  },
  // ───────── 길드 스태프 (P1.5, §5 — s.staff 가 있는 판만. 효과는 SCOUT_RULES.staff.live 의 역할만) ─────────
  staffOn() { return !!(this.state && this.state.staff); },
  // 카드로 나오고 효과가 붙는 역할 (SCOUT_RULES.staff.live — P1.5 는 비서·사범·의무관·접수원 4역, P2 부터 관리인·정보상·전속상인까지 7역)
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
  staffWage(g) { const w = SCOUT_RULES.staff.wage[g]; return this.yearTurns ? Math.round(w / 7) : w; },
  staffFeeOf(g) { return SCOUT_RULES.staff.wage[g] * SCOUT_RULES.staff.fee; },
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
    if (!this.staffSeatOpen(role)) return { role, kind: 'closed', text: `${f}${josa(f, '을', '를')} 지으면 ${R.name}${josa(R.name, '을', '를')} 고용할 수 있습니다` };
    if (!p) return { role, kind: 'empty', text: `${R.name} 자리가 비어 있습니다` };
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
  // (P2) 거점 지역 특기 역할 (SCOUT_RULES.region[].staff — 본거지는 본거지 지역, 대륙 수배는 없음) 은 × staff.regionMul (필요 배율과 곱함)
  makeStaffCard(seed, from, site, lo, hi) {
    const s = this.state, sc = this.scoutState(), r = Stats.rng(seed), S = SCOUT_RULES.staff, spec = this.scoutSiteInfo(site).staffRole;
    const roles = this.staffRoles(), w = roles.map((k) => {
      if (!this.staffSeatOpen(k)) return 0;
      const cur = s.staff[k];
      return (!cur || hi > cur.g ? S.needMul : 1) * (k === spec ? S.regionMul || 1 : 1);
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
    const s = this.state, sc = this.scoutState(), wk = this.scoutWeek(), band = SCOUT_RULES.staff.grade.home[this.scoutRankHi()];
    if (sc.staffCards) sc.staffCards = sc.staffCards.filter((c) => !(c.from === 'home' && c.wk === wk));
    if (!band) return null;
    const c = this.makeStaffCard(Stats.mix(s.unitSalt || 1, SCOUT_TAG.staffHome, wk, SCOUT_SITE_ID.home, 0), 'home', 'home', band[0], band[1]);
    if (!c) return null;
    c.until = this.scoutWeekEnd() + this.staffFx('secretary', 'hold');
    this.staffAddCard(c);
    const R = STAFF_ROLES[c.role], f = FACILITIES.tavern.name;
    this.log(`${f}에 ${R.name} 후보 ${c.name}${josa(c.name, '이', '가')} 찾아왔습니다 (${R.fac === 'tavern' ? '' : `${FACILITIES[R.fac].name} · `}${this.staffBand(c).text}).`);
    return c;
  },
  // 숙련병 스카우트가 돌아올 때 (scoutDaily): send.p 확률로 grade.send 띠의 카드 1장. 남은 날 = 도착 + scoutKeep()
  staffScoutSend(job) {
    const s = this.state, S = SCOUT_RULES.staff, band = S.grade.send[this.scoutRankHi()];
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
  // (P2) 대륙 수배가 돌아올 때: staff.hunt.p 확률 (기본 1 = 늘)로 grade.hunt 띠의 카드 1장 (랭크 B 숙련~명인 · A·S 명인)
  staffScoutHunt(job) {
    const s = this.state, S = SCOUT_RULES.staff, band = S.grade.hunt && S.grade.hunt[this.scoutRankHi()];
    if (!band) return null;
    const seed = Stats.mix(s.unitSalt || 1, SCOUT_TAG.staffHunt, job.wk, SCOUT_SITE_ID.hunt, 0);
    if (Stats.rng(Stats.mix(seed, 1))() >= ((S.hunt && S.hunt.p) != null ? S.hunt.p : 1)) return null;
    const c = this.makeStaffCard(seed, 'hunt', 'hunt', band[0], band[1]);
    if (!c) return null;
    c.known = true;   // 대륙 수배는 다 공개 (띠는 굴림 범위일 뿐)
    c.until = s.day + this.scoutKeep();
    this.staffAddCard(c);
    const R = STAFF_ROLES[c.role];
    this.log(`대륙 수배로 ${R.name} 후보 ${c.name}${josa(c.name, '을', '를')} 찾았습니다 (${FACILITIES[R.fac].name} · ${this.staffBand(c).text}).`, 'event');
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
    this.log(`${R.name} 후보 ${c.name}${josa(c.name, '을', '를')} 뒷조사했습니다: ${STAFF_GRADES[c.g]}. 계약금 ${this.staffAsk(c)} · 주급 ${this.staffWage(c.g)}. (-${goldNum(cost)} 금화)`);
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
    this.log(`${f} ${R.name} ${this.staffName(c.role, p.name)}(${gn})${josa(gn, '을', '를')} 고용했습니다. 주급 ${p.wage}. (-${goldNum(cost)} 금화)`, 'good');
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
  // (P2) 관리인: 주급을 다 받은 정산 날 (weeklyPayday 첫 갈래, 단원 +3 뒤) 집에 있는 단원 사기 +1/+2/+3. 난수 없음
  staffWeekly() {
    const s = this.state, v = s.staff ? this.staffFx('keeper', 'morale') : 0;
    if (!v) return 0;
    s.mercs.forEach((m) => { if (m.status !== 'quest') this.changeMorale(m, v); });
    return v;
  },
  // (P2) 상점 최대 등급 (refreshShop·상점 머리 글): shopMaxTier + 전속상인 명인 +1 (상한 5). shopMaxTier 자체(의뢰 전리품 등급)는 그대로 — 보상 인상 금지
  localShopTier() {
    const lv=this.supplyLevel(),forge=this.state.facilities.forge;
    return lv>=35 && forge>=5 ? 5 : lv>=25 && forge>=3 ? 4 : lv>=15 && forge>=2 ? 3 : 0;
  },
  shopTierShown() {
    const t = Math.max(this.shopMaxTier(),this.localShopTier());
    return this.state.staff ? Math.min(5, t + this.staffFx('merchant', 'tier')) : t;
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
      this.log(`${FACILITIES[R.fac].name} ${R.name} ${nm}${josa(nm, '이', '가')} ${PAY_LEAVE.staff}`, 'bad');
    });
    s.gold -= paid;
    st.staffPay = (st.staffPay || 0) + paid;
    if (paid) this.log(`스태프 주급 ${goldNum(paid)} 금화를 지급했습니다.`);
    return paid;
  },
});

// ───────── (P2 엔진 B) 영웅 스카우트 등장 · 소문 대장 넷 (docs/plans/2026-12-07_scouting_recruit.md §6.2·§6.3·§6.5) ─────────
// 스카우팅 판만. 보고서(본거지 주간 목록 'home' · 돌아온 숙련병 스카우트 'send' · 대륙 수배 'hunt')마다 scoutReportHook → scoutSpecials.
//   영웅: checkHeroes 가 자격 날 hs.eligible 만 적는다 → 보고서마다 아직 못 찾은 자격 영웅을 굴린다 (보고서 한 장에 영웅 카드 최대 1장, 같으면 자격이 이른 쪽).
//     확률 = 거점 값(home 0.35 (P2 측정 12-08, 0.15 → 0.35) · 연고가 아닌 거점 0.2 · 연고 거점 0.5 · 대륙 수배 0.6) × 세력 문(scoutHeroDoorMul — 45+ ×1.5, 적대·멸망 homeland 0)
//     × 정보상(숙련부터 ×1.25), 상한 hero.cap. 보장: 자격 뒤 hero.pityWk 번째 주간 목록 맨 위 (그 칸은 최대 1장과 무관 — 기본 2 (P2 측정 12-08, 3 → 2) 이면 늦어도 14일).
//     찾으면 makeHero(key, 소금 0x686d6b·영웅 번호)를 s.recruits 맨 앞에, hs.appeared·hs.found(날)·hs.pity(보장으로 나옴), 일지는 끈 판과 같은 글.
//   소문 대장 넷 (capScout.keys): checkCaptains 가 조건 충족 날 cs.ready 를 적고 'challenge' 에 머문다 → 그 1장 지역 거점 숙련병 스카우트 0.5 ·
//     대륙 수배 0.6 · 본거지 주간 목록 0.15 (연고 세력 적대·멸망이면 그 지역 거점 0), 보장 capScout.pityWk 번째 주간 목록 (기본 2). 찾으면 cs.found = 날 →
//     (P2 측정 12-08 기본값: 지역 거점 0.8 · 대륙 수배 0.8 · 주간 목록 0.2 — SCOUT_RULES.capScout)
//     다음 checkCaptains 가 지금 줄 그대로 'pursuing'·소개 대화, 그 뒤 영입 시험 (js/captains.js capTrialDaily, §6.4.2 — mode 'story' 면 옛 영입 이야기 capEventStep).
//   상태: s.scout.wait = { heroes: { key: 본 주간 목록 수 }, caps: { key: 본 주간 목록 수 } } · s.scout.news = [{ t: 'hero'|'cap', key, src, site, day, text, pity }] (보고서 금테 줄, 최근 newsMax)
// 난수: 모두 소금 주사위 — 영웅 굴림 0x68726f, 대장 굴림 0x636170 (Stats.mix(unitSalt, 꼬리표, 보고서 종류, 주, 거점, 번호)). 세계 난수·s.nextId 는 makeHero 의 id 말고 안 씀
const SCOUT_SPECIAL = { hero: 0x68726f, heroMake: 0x686d6b, cap: 0x636170, src: { home: 0, send: 1, hunt: 2 }, newsMax: 8 };

Object.assign(Game, {
  scoutWait() {
    const sc = this.scoutState();
    if (!sc.wait) sc.wait = { heroes: {}, caps: {} };
    return sc.wait;
  },
  // 영웅의 연고 지역 (1장 지방의 지역 ∪ 연고 세력 homeland, §6.2)
  heroFavRegions(key) {
    const h = HEROES[key], out = [], p = h && h.chapters && h.chapters[0] && h.chapters[0].province;
    if (p && PROVINCES[p] && PROVINCES[p].region) out.push(PROVINCES[p].region);
    const info = h && h.faction && WORLD.factionInfo && WORLD.factionInfo[h.faction];
    ((info && info.homeland) || []).forEach((r) => { if (!out.includes(r)) out.push(r); });
    return out;
  },
  // 아직 찾지 못한 자격 영웅 (자격 날 순, 같으면 풀 순서)
  heroWaiting() {
    const s = this.state, keys = this.heroKeys();
    return keys.filter((k) => { const hs = s.heroes && s.heroes[k]; return hs && hs.eligible != null && !hs.appeared; })
      .sort((a, b) => s.heroes[a].eligible - s.heroes[b].eligible || keys.indexOf(a) - keys.indexOf(b));
  },
  // 이 보고서에서 그 영웅이 나올 확률 (§6.2 표)
  heroScoutP(key, src, site) {
    const H = SCOUT_RULES.hero, h = HEROES[key];
    let p;
    if (src === 'home') p = H.home;
    else if (src === 'hunt') p = H.hunt;
    else p = this.heroFavRegions(key).includes(this.scoutSiteRegion(site)) ? H.fav : H.other;
    p *= this.scoutHeroDoorMul(h.faction, src === 'home' ? 'home' : site);
    p *= this.scoutInformantMul();
    return Math.min(H.cap, p);
  },
  // 소문 대장의 1장 지역 · 존속 세력 (alive 조건)
  capScoutRegion(key) { const ch = CAPTAINS[key].chapters[0], P = ch && PROVINCES[ch.province]; return (P && P.region) || null; },
  capScoutFaction(key) { const cd = CAPTAIN_CHALLENGES[key] && CAPTAIN_CHALLENGES[key].conds.find((c) => c.t === 'alive'); return (cd && cd.f) || null; },
  // 발견을 기다리는 소문 대장 (조건 충족·아직 못 찾음, 'challenge')
  capScoutWaiting() {
    const caps = this.state.captains || {};
    // CR: 소문 판은 넷 특례가 없다 (모든 대장이 capRumorWaiting — 이름을 보이지 않음. 옛 저장의 cs.known 넷은 옛 기본 규칙 — 조건을 채우면 찾아온다)
    if (this.capRumorOn()) return [];
    return SCOUT_RULES.capScout.keys.filter((k) => caps[k] && caps[k].status === 'challenge' && caps[k].ready != null && !caps[k].found);
  },
  capScoutP(key, src, site) {
    const K = SCOUT_RULES.capScout, reg = this.capScoutRegion(key), f = this.capScoutFaction(key);
    if (src === 'home') return K.home;
    if (src === 'hunt') return K.hunt;
    if (!reg || this.scoutSiteRegion(site) !== reg) return 0;
    if (f && FACTIONS[f] && (this.isDestroyed(f) || this.guildHostile(f))) return 0;
    return K.send;
  },
  // 금테 줄 앞머리 (어느 보고서에서 왔나)
  scoutNewsFrom(src, site) {
    if (src === 'hunt') return '대륙 수배';
    if (src === 'home') return '길드 접수대';
    return site === 'home' ? '본거지 스카우트' : `${this.scoutRegionName(this.scoutSiteRegion(site))} 지부 스카우트`;
  },
  scoutNews(item) {
    const sc = this.scoutState();
    if (!sc.news) sc.news = [];
    sc.news.push(item);
    while (sc.news.length > SCOUT_SPECIAL.newsMax) sc.news.shift();
  },
  // 이번 주 금테 줄 (최근 7일)
  scoutNewsShown() { const s = this.state, sc = this.state.scout; return ((sc && sc.news) || []).filter((x) => x.day > s.day - 7); },
  // 엔진 B 고리 (scoutReportHook 이 부름): 보고서 한 장의 영웅·소문 대장 굴림
  scoutSpecials(src, site, wk, job) {
    const s = this.state;
    if (!s.scoutRule) return;
    this.scoutHeroRoll(src, site, wk);
    this.capScoutRoll(src, site, wk);
  },
  scoutHeroRoll(src, site, wk) {
    const s = this.state, wait = this.scoutWait(), list = this.heroWaiting();
    if (!list.length) return [];
    const sid = SCOUT_SITE_ID[site] != null ? SCOUT_SITE_ID[site] : 0, code = SCOUT_SPECIAL.src[src] || 0, all = Object.keys(HEROES);
    const forced = [];
    if (src === 'home') list.forEach((k) => {
      wait.heroes[k] = (wait.heroes[k] || 0) + 1;
      if (wait.heroes[k] >= SCOUT_RULES.hero.pityWk) forced.push(k);
    });
    // 굴림 (영웅마다 따로 — 다른 영웅이 있든 없든 같은 값). 맞은 영웅 가운데 자격이 이른 한 명 + 보장 칸 영웅 (맨 위)
    const hit = list.filter((k) => Stats.rng(Stats.mix(s.unitSalt || 1, SCOUT_SPECIAL.hero, code, wk, sid, all.indexOf(k)))() < this.heroScoutP(k, src, site));
    const found = forced.slice();
    if (hit.length && !found.includes(hit[0]) && !forced.length) found.push(hit[0]);
    found.forEach((k) => this.scoutHeroFound(k, src, site, !hit.includes(k)));
    return found;
  },
  // 찾음: makeHero(key, 소금) 를 s.recruits 맨 앞에 (일지는 끈 판의 등장 글 그대로) + 금테 줄
  scoutHeroFound(key, src, site, pity) {
    const s = this.state, h = HEROES[key], hs = s.heroes[key], wait = this.scoutWait();
    if (!hs || hs.appeared) return null;
    const r = Stats.rng(Stats.mix(s.unitSalt || 1, SCOUT_SPECIAL.heroMake, Object.keys(HEROES).indexOf(key)));
    const m = this.makeHero(key, r);
    hs.appeared = true;
    hs.found = s.day;
    if (pity) hs.pity = 1;
    delete wait.heroes[key];
    s.recruits.unshift(m);
    const from = pity ? '길드 접수대' : this.scoutNewsFrom(src, site);
    const verb = from === '길드 접수대' || from === '대륙 수배' ? `${from}에 소문이 들어왔습니다` : `${from}${josa(from, '이', '가')} 소문을 들고 왔습니다`;
    this.scoutNews({ t: 'hero', key, src, site, day: s.day, pity: pity ? 1 : 0, text: `${verb} — 「${h.title}」 ${h.name}${josa(h.name, '이', '가')} 길드를 찾고 있습니다.` });
    const st = this.scoutState().st;
    st.heroFound = (st.heroFound || 0) + 1;
    if (pity) st.heroPity = (st.heroPity || 0) + 1;
    this.log(`길드 접수대에 특별 용병이 찾아왔습니다: 「${h.title}」 ${h.name} (${HERO_CLASSES[h.hcls].name}). 영입하면 그 용병의 이야기가 시작됩니다.`, 'event');
    return m;
  },
  capScoutRoll(src, site, wk) {
    // CR: 소문 판은 소문을 기다리는 모든 대장의 덧굴림 (capRumorScoutRoll) 뿐 — 넷 특례(keys·pityWk)는 끈 판만
    if (this.capRumorOn()) return this.capRumorScoutRoll(src, site, wk);
    const s = this.state, wait = this.scoutWait(), list = this.capScoutWaiting(), out = [];
    if (!list.length) return out;
    const sid = SCOUT_SITE_ID[site] != null ? SCOUT_SITE_ID[site] : 0, code = SCOUT_SPECIAL.src[src] || 0, all = Object.keys(CAPTAINS);
    list.forEach((k) => {
      let due = false;
      if (src === 'home') { wait.caps[k] = (wait.caps[k] || 0) + 1; due = wait.caps[k] >= SCOUT_RULES.capScout.pityWk; }
      const p = this.capScoutP(k, src, site), hit = p > 0 && Stats.rng(Stats.mix(s.unitSalt || 1, SCOUT_SPECIAL.cap, code, wk, sid, all.indexOf(k)))() < p;
      if (hit || due) out.push(this.capScoutFound(k, src, site, !hit));
    });
    return out;
  },
  // CR: 소문 판 — 스카우트 보고서마다 소문을 기다리는 모든 대장(capRumorWaiting, 조건을 채운 다음 날부터)에 덧굴림 (주간 목록 home · 그 대장 1장 지역 거점 send ·
  // 대륙 수배 hunt — capScoutP 그대로). 하루 굴림과 같은 멈춤(영입 중·차례·영입이 끝난 날)·하루 하나 규칙, 맞은 대장 가운데 맨 앞 한 명. 보장은 하루 굴림(cs.rw)만
  capRumorScoutRoll(src, site, wk) {
    const s = this.state, out = [];
    if (!this.capRumorFree() || this.capVisitDue()) return out;   // CR: 오늘 판정에서 찾아올 대장이 있으면 (지부 연락 등) 새 소문을 내지 않는다 — 한 명씩 (12-08)
    const list = this.capRumorWaiting();
    if (!list.length) return out;
    const sid = SCOUT_SITE_ID[site] != null ? SCOUT_SITE_ID[site] : 0, code = SCOUT_SPECIAL.src[src] || 0, all = Object.keys(CAPTAINS);
    const hit = list.find((k) => { const p = this.capScoutP(k, src, site); return p > 0 && Stats.rng(Stats.mix(this.capRumorSalt(), SCOUT_SPECIAL.cap, code, wk, sid, all.indexOf(k)))() < p; });
    if (hit) out.push(this.capScoutFound(hit, src, site, false));
    return out;
  },
  // 소문 대장 찾음 (단추 없음 — 다음 checkCaptains 가 'pursuing'·소개 대화로 넘김). CR: 소문 판은 capRumorFound (출처 머리말 + 공통 틀, 넷은 까닭 줄)
  capScoutFound(key, src, site, pity) {
    if (this.capRumorOn()) {
      const s = this.state, from = this.scoutNewsFrom(src, site);
      if (!this.capRumorFound(key, 'scout', from)) return null;
      this.scoutNews({ t: 'cap', key, src, site, day: s.day, pity: 0, text: `${from} — ${this.capRumorText(key)}` });
      const st = this.scoutState().st;
      st.capFound = (st.capFound || 0) + 1;
      return key;
    }
    const s = this.state, cs = s.captains[key], C = CAPTAINS[key], wait = this.scoutWait();
    cs.found = s.day;
    if (pity) cs.pity = 1;
    delete wait.caps[key];
    const why = { frostjarl: '길드의 겨울 파수 이야기를 들었다는', khan: '초원에 퍼진 길드의 이름을 듣고 사람을 보냈다는',
      mooncaller: '숲까지 들려온 길드의 이야기를 듣고 길을 나섰다는', inquisitorlord: '길드의 방첩 솜씨를 눈여겨보고 있다는' }[key] || '길드의 이야기를 들었다는';
    const from = pity ? '길드 접수대' : this.scoutNewsFrom(src, site);   // 영웅 소식과 같은 이름 (본거지 스카우트 · ○○ 지부 스카우트)
    const text = `${from} — 「${C.title}」 ${C.name}${josa(C.name, '이', '가')} ${why} 소문입니다.`;
    this.scoutNews({ t: 'cap', key, src, site, day: s.day, pity: pity ? 1 : 0, text });
    const st = this.scoutState().st;
    st.capFound = (st.capFound || 0) + 1;
    this.log(text, 'event');
    return key;
  },
  // ───────── 화면 전용 읽기 (P2 화면, 상태를 바꾸지 않음) ─────────
  // 접수대 탭 배지·HUD 「모집 n명」 (한 곳에서 셈): 특별 용병·정예 + 지원자 + 올라갈 수 있는 스태프 카드 + 갈림길에서 맞이하길 기다리는 대장
  // + (영입 시험, §6.4.2) 마지막 시험을 통과했고 입단 준비금만 남은 대장 (금화 충분할 때 — 준비금 기본 0 이면 늘 0). 끈 판은 s.recruits 만
  recruitBoardCount() {
    const s = this.state;
    return s.recruits.length + this.scoutCount() + this.staffCardCount() + (this.capEventOn() ? this.capEventHeld().length + this.capTrialFeeDue().length : 0);
  },
  // 소문을 쫓는 영웅의 보장 날 (가장 이른 영웅 — 그 주 본거지 주간 목록에 맨 위로 나옴). 없으면 null
  heroPityDays() {
    const list = this.heroWaiting();
    if (!this.scoutOn() || !list.length) return null;
    const w = this.scoutWait().heroes, left = Math.min(...list.map((k) => Math.max(1, SCOUT_RULES.hero.pityWk - (w[k] || 0))));
    return this.daysToPayday() + (this.yearTurns ? 1 : 7) * (left - 1);
  },
  // 금테 줄 항목이 연고 거점(§6.2 — 1장 지역 ∪ 연고 세력 homeland)의 숙련병 스카우트에서 나왔나 (「연고 거점에서 찾음」 칩)
  scoutNewsFav(x) {
    return !!(x && x.t === 'hero' && x.src === 'send' && !x.pity && this.heroFavRegions(x.key).includes(this.scoutSiteRegion(x.site)));
  },
  // 갈림길 무리 (「이 대장을 맞이하기」 — 멈춘 대장과 그 맞수 가운데 영입 이야기 중인 대장, 한 무리씩).
  // 영입 시험 (§6.4.2): 멈춘(마지막 시험을 통과한) 대장만 — 시험이 안 끝난 맞수는 고를 수 없다
  capEventForks() {
    const seen = new Set(), out = [], caps = this.state.captains || {}, trial = this.capTrialOn();
    this.capEventHeld().forEach((k) => {
      if (seen.has(k)) return;
      const g = [k, ...this.capEventRivals(k)].filter((x, i, a) => a.indexOf(x) === i);
      // 시험판 화면: 겹친 갈림길은 한 카드로 묶되, 함께 있는 모두를 맞수로 보지는 않는다.
      if (trial) {
        const linked = new Set(g);
        for (const x of g) this.capEventRivals(x).forEach((y) => {
          if (!linked.has(y)) { linked.add(y); g.push(y); }
        });
      }
      g.forEach((x) => seen.add(x));
      out.push(trial ? g.filter((x) => caps[x].hold) : g);
    });
    return out;
  },
  // 지도 지방 칸 한 줄 (화면 전용): 이 지방의 지역이 숙련병 스카우트 거점인지·지부를 열면 거점이 되는지. 본거지 지역·끈 판 ''
  scoutProvinceLine(p) {
    if (!this.scoutOn() || !PROVINCES[p]) return '';
    const reg = PROVINCES[p].region, T = SCOUT_RULES.region[reg];
    if (!reg || !T || reg === this.scoutHomeRegion()) return '';
    const name = this.scoutRegionName(reg), site = this.scoutSites().includes(reg);
    const what = [T.cls ? T.cls.map((c) => CLASSES[c].name).join('·') : null, T.staff && this.state.staff ? `${STAFF_ROLES[T.staff].name} 잦음` : null].filter(Boolean).join(' · ');
    if (site) return `숙련병 스카우트 거점 「${name}」 — ${this.scoutSiteLine(reg)}`;
    return `지부를 열면 「${name}」${josa(name, '이', '가')} 숙련병 스카우트 거점이 됩니다${what ? ` — ${what}` : ''}`;
  },
  // 대장 현황판 한 줄 (조건 충족·발견 대기): 「조건 충족 — 서리 변경 거점·대륙 수배에서 소문을 찾는 중 (늦어도 n일 뒤)」
  capScoutLine(key) {
    const cs = this.state.captains[key];
    if (!this.scoutOn() || this.capRumorOn() || !this.capScoutKey(key) || !cs || cs.status !== 'challenge' || cs.ready == null || cs.found) return '';   // CR: 소문 판은 없음 (소재지는 대장 카드의 📍 줄)
    const left = Math.max(1, SCOUT_RULES.capScout.pityWk - ((this.scoutWait().caps[key]) || 0));
    const days = this.daysToPayday() + (this.yearTurns ? 1 : 7) * (left - 1);
    return `조건 충족 — ${this.scoutRegionName(this.capScoutRegion(key))} 거점·대륙 수배에서 소문을 찾는 중 (늦어도 ${days}일 뒤)`;
  },
});
