// 용병대장 영입: 창설 시 선택, 대장별 영입 과제, 영입 의뢰(서사)
'use strict';

const STAT_NAMES_CAP = {
  streak: '연속 성공', hardStreak: '길드 기준 ★ 이상 의뢰 연속 성공', gambles: '길드 기준 ★ 이상 의뢰 성공', bigGambles: '길드 기준 ★+2 이상 의뢰 성공',
  monster: '괴물·치안 의뢰 성공', magic: '마법 조사 성공', raid: '습격 성공', siege: '거점 공략 성공',
  counterspy: '방첩 성공', campaign: '대규모 결전 승리', calamity: '재앙 세력 상대 의뢰 성공',
};
// 도박꾼 계열(hardStreak·gambles·bigGambles): 보이는 기준으로 센다 (주인 12-03 답 10). 길드 기준 ★ = 길드 등급 + 2 (영웅 토벌·여러 의뢰가 쓰는 그 기준) 을
// 출격 때 mission.refStar 로 굳히고, 그 ★ 이상 의뢰 성공 = gambles·hardStreak, ★+2 이상 = bigGambles. 두 모드 같은 규칙.
// 옛 셈(숨은 예상 단어 / 성공률 40%·25% 미만)은 refStar 가 없는 옛 저장의 이미 떠난 출격에만 남는다.
const GAMBLE_KEYS = ['hardStreak', 'gambles', 'bigGambles'];

// 대장 과제의 특정 임무 보장 (주인 12-05 시험판 「방첩 같은 특정 임무 횟수는 운을 탄다」): 공개된 과제가 아직 못 채운 횟수 조건의 임무가
// 게시판에 없으면 CAP_PITY.every 일마다 그 종류 의뢰 한 장을 더 올린다 (게시판 칸 밖, c.capPity). 횟수는 그대로 — 운만 걷어 낸다.
// 괴물·결전은 늘 넉넉해서 뺀다 (봇 300일 6판: 60일에 괴물 30–70·결전 13–38, 방첩 2–6·공성 1–5·습격 3–10·마법 4–21)
const CAP_PITY = { every: 5, types: ['counterspy', 'siege', 'raid', 'magic'] };
// CR: 대장 소문 굴림의 소금 (Stats.mix(unitSalt, 0x72756d 'rum', 날, CAPTAINS 순번)) — 세계 난수를 쓰지 않는다
const CAP_RUMOR_SALT = 0x72756d;

Object.assign(Game, {
  // 대장 과제 임무 보장 (위 CAP_PITY): 하루 한 번 게시판을 채운 뒤 (js/game.js nextDay)
  capPityCheck() {
    const s = this.state;
    const want = new Set();
    Object.entries(s.captains || {}).forEach(([key, cs]) => {
      const ch = cs.status === 'challenge' && cs.wait == null && !this.capFrozen(cs) && CAPTAIN_CHALLENGES[key];   // 영입 차례를 기다리는 대장(cs.wait)은 과제를 이미 이뤘다 (CR: 소문 판의 cs.ready 도)
      if (ch) ch.conds.forEach((cd) => { if (cd.t === 'stat' && CAP_PITY.types.includes(cd.k) && this.capStat(cd.k, key) < cd.min) want.add(cd.k); });
    });
    if (!want.size) return;
    const last = (s.capPity = s.capPity || {});
    CAP_PITY.types.filter((k) => want.has(k)).forEach((k) => {
      if (s.contracts.some((c) => c.type === k && !c.story && !c.capStory)) return;
      if (last[k] != null && s.day - last[k] < CAP_PITY.every) return;
      const c = this.capPityContract(k);
      if (!c) return;
      c.capPity = k;
      last[k] = s.day;
      s.contracts.push(this.latePay(c));
    });
  },
  // 그 종류의 의뢰 한 장. 마법 조사는 아무 열린 영지, 습격·공성은 전쟁 중인 두 세력, 방첩은 적대(전쟁 또는 관계 -15 이하) 두 세력 — 없으면 null (다음 날 다시)
  capPityContract(type) {
    if (type === 'magic') {
      const p = this.pickProvince();
      return this.makeContract({ province: p, type, issuer: this.owner(p) });
    }
    const hire = this.aliveFactions().filter((f) => !FACTIONS[f].neutral && this.willHire(f) && this.provincesOf(f).length);
    const pairs = [];
    hire.forEach((a) => {
      const foes = type === 'counterspy'
        ? this.aliveFactions().filter((b) => b !== a && this.provincesOf(b).length && (this.warsOf(a).includes(b) || this.relation(a, b) <= -15))
        : this.warsOf(a).filter((b) => this.provincesOf(b).length);
      foes.forEach((b) => pairs.push([a, b]));
    });
    if (!pairs.length) return null;
    const [issuer, target] = pick(pairs);
    let cand;
    if (type === 'counterspy') cand = this.provincesOf(issuer).filter((q) => this.provinceOpen(q));
    else {
      cand = this.reachable(issuer, target).filter((q) => this.provinceOpen(q));
      if (!cand.length) cand = this.provincesOf(target).filter((q) => this.provinceOpen(q));
    }
    if (!cand.length) return null;
    const c = this.makeContract({ province: pick(cand), issuer, target, type });
    if (FACTIONS[target].rebel) c.title = `반란 진압: ${c.title}`;
    if (this.totalWarFoe(target)) c.title = `${WORLD.totalWar.prefix}${c.title}`;
    return c;
  },
  // 길드 기준 ★: 길드 등급 + 2 (도박꾼 계열 과제의 기준, 출격 때 mission.refStar 로 굳힘)
  boldStar() { return this.rankIndex() + 2; },
  // 지금 공개된 대장 과제 중 아직 못 채운 도박꾼 계열 조건이 있는가 (의뢰 카드 표시용)
  boldWanted() {
    const s = this.state;
    return Object.entries(s.captains || {}).some(([key, cs]) => cs.status === 'challenge' && cs.wait == null && !this.capFrozen(cs) && !this.capHidden(key) && CAPTAIN_CHALLENGES[key]   // CR: 굳은 과제(cs.ready)·소문 전 대장(조건을 숨김 — 주인 12-09 결정 2) 제외
      && CAPTAIN_CHALLENGES[key].conds.some((cd) => cd.t === 'stat' && GAMBLE_KEYS.includes(cd.k) && this.capStat(cd.k, key) < cd.min));
  },
  // 도박꾼 셈(gambles·bigGambles)은 그 대장 과제가 공개된 뒤부터 센다 (D13 총괄 결정 12-03 — 게임 시작부터 세면 공개 때 이미 다 차 있어
  // 답 10 의 「기준 ★ 이상」 표시가 뜨지 않았다). cs.gb = 공개 때 찍은 누적값, null = 부장으로 나가 있다 과제로 돌아올 때 찍음.
  // cs.gb 가 없는 이미 열린 과제(옛 저장)는 처음부터 센 옛 값 그대로 — 손해 없음. 연속(hardStreak)은 원래 값.
  // 동시 영입 불가 (cond 'apart', 주인 12-03): key 와 함께할 수 없는 대장들. 양쪽으로 — apart(f) 를 가진 대장 ↔ f 세력 편 대장
  // (과제에 f 평판 최소 조건이 있는 대장: 씨족 = 해방 검투사·초원의 칸·거인의 피, 엘프 = 엘프 숲지기·달빛 샘의 무녀·세계수의 뿌리지기). 먼저 합류한 쪽만 남는다.
  // apart 를 가진 교단 편 (주인 12-04: 대장마다 하나): 성광 기사·정화의 불꽃·향로를 든 척후(씨족) / 성전 기사단장·대심문관·성녀의 샘 파수대장(엘프) — 양쪽 모두 3:3, 시기 짝 맞음 (plan §19·§22)
  factionCaptains(f) {
    return Object.keys(CAPTAIN_CHALLENGES).filter((k) => this.inCapPool(k) && CAPTAIN_CHALLENGES[k].conds.some((cd) => cd.t === 'standing' && cd.f === f && cd.min != null && cd.min > 0));
  },
  apartRivals(key) {
    if (!this.inCapPool(key)) return [];
    const out = [];
    const mine = CAPTAIN_CHALLENGES[key] ? CAPTAIN_CHALLENGES[key].conds.filter((cd) => cd.t === 'apart') : [];
    mine.forEach((cd) => this.factionCaptains(cd.f).forEach((k) => { if (k !== key && !out.includes(k)) out.push(k); }));
    Object.entries(CAPTAIN_CHALLENGES).forEach(([k, ch]) => {
      if (k !== key && this.inCapPool(k) && !out.includes(k) && ch.conds.some((cd) => cd.t === 'apart' && this.factionCaptains(cd.f).includes(key))) out.push(k);
    });
    return out;
  },
  // 이미 합류한 맞수 (없으면 null)
  apartBlocker(key) {
    const caps = this.state.captains || {};
    return this.apartRivals(key).find((k) => caps[k] && caps[k].status === 'joined') || null;
  },
  apartText(rivals) { return rivals.map((k) => CAPTAINS[k].name).join('·'); },
  gambleBase() { const t = this.state.track || {}; return { gambles: t.gambles || 0, bigGambles: t.bigGambles || 0 }; },
  gambleFresh(cs) { return !!cs && (cs.status === 'locked' || cs.gb !== undefined || (cs.status === 'foe' && cs.was === 'locked')); },
  capStat(k, key) {
    const v = (this.state.track || {})[k] || 0;
    if (k !== 'gambles' && k !== 'bigGambles') return v;
    const cs = key && this.state.captains && this.state.captains[key];
    if (!this.gambleFresh(cs)) return v;
    return cs.gb ? Math.max(0, v - (cs.gb[k] || 0)) : 0;
  },
  // s.captains[key] = { status: 'candidate' | 'locked' | 'challenge' | 'pursuing' | 'joined' | 'lost', ch, phase, why, open }
  //   open: 그 대장의 과제가 공개된 날 (과제 'challenge' 가 된 날. 조건 window 가 여기서부터 센다 — checkCaptains)
  //   mem: 1 = 단원이던 대장이 길드를 떠남 (D59 — 해고·전사 등. 'lost' 그대로, 다시 들이지 않는다 — capWasMember)
  initCaptains() {
    const s = this.state;
    s.captains = {};
    STARTER_CAPTAINS.forEach((k) => { s.captains[k] = { status: 'candidate', ch: 0, phase: 'start' }; });
    CAPTAIN_PHASES.forEach((ph) => ph.list.forEach((k) => { s.captains[k] = { status: 'locked', ch: 0, phase: ph.key }; }));
    s.phases = {};
    CAPTAIN_PHASES.forEach((ph) => { s.phases[ph.key] = 'locked'; });
    s.track = { streak: 0, hardStreak: 0, gambles: 0, bigGambles: 0, monster: 0, magic: 0, raid: 0, siege: 0, counterspy: 0, campaign: 0, calamity: 0, lastDeath: 0 };
    s.pendingReports.unshift({ special: 'starter' });
  },
  capPoolOn() { return !!(this.state?.world >= 2 && this.state.capPool); },
  inCapPool(key) {
    return !this.capPoolOn() || STARTER_CAPTAINS.includes(key) || this.state.capPool.includes(key);
  },
  phaseCaptains(phase) { return phase.list.filter((key) => this.inCapPool(key)); },
  initCapPool() {
    const s = this.state;
    if (s.world < 2 || !CAP_POOL.on || this.capPoolOn()) return;
    // 개성화가 꺼진 판도 첫 게시판에서 읽은 소금을 사용한다.
    const salt = s.unitSalt || s.capSalt || this.unitSaltSeed();
    const random = Stats.rng(Stats.mix(salt || 1, 0x63706f6c));
    const scouts = s.scoutRule ? SCOUT_RULES.capScout.keys : [];
    s.capPool = CAPTAIN_PHASES.flatMap((phase) => {
      const shuffled = shuffle(phase.list.slice(), random);
      const required = shuffled.filter((key) => scouts.includes(key));
      const easy = shuffled.filter((key) => CAPTAIN_CHALLENGES[key].tier <= 2);
      const extraEasy = Math.max(0, Math.min(2, easy.length) - easy.filter((key) => required.includes(key)).length);
      required.push(...easy.filter((key) => !required.includes(key)).slice(0, extraEasy));
      const size = Math.max(required.length, Math.trunc(CAP_POOL.pick[phase.key]));
      return required.concat(shuffled.filter((key) => !required.includes(key)).slice(0, size - required.length));
    });
    Object.keys(s.captains).forEach((key) => { if (!this.inCapPool(key)) delete s.captains[key]; });
  },
  oathBlocksCaptain(key) {
    const s = this.state;
    return !!s.oath && OATH_LIGHT_CAPTAINS.includes(key) && s.captains[key]?.status !== 'joined';
  },
  blockOathCaptains() {
    const s = this.state;
    if (!s.oath) return;
    const lost = OATH_LIGHT_CAPTAINS.filter((k) => {
      const cs = s.captains[k];
      return cs && !['joined', 'lost', 'gone'].includes(cs.status);
    });
    if (!lost.length) return;
    for (const k of lost) {
      const cs = s.captains[k];
      if (cs.status === 'locked' || this.capHidden(k)) cs.quiet = true;
      if (cs.status === 'pursuing') this.capFreed();
      cs.status = 'lost';
      cs.why = 'oath';
      for (const f of ['wait', 'was', 'hold', 'evAt', 'ready', 'rumor', 'loc', 'tAt', 'tDone', 'tClr', 'tRn', 'tp', 'tRes']) delete cs[f];
    }
    // 출격은 그대로 정산하고 게시된 영입 의뢰와 남은 대화만 거둔다.
    for (const h of s.tiebreak?.heroes || []) {
      if (!lost.includes(h.cap) || !h.recruit || h.joined || h.left) continue;
      if (h.wait == null) this.capFreed();
      delete h.wait;
      h.left = s.day || 1;
    }
    s.contracts = s.contracts.filter((c) => !lost.includes(c.capStory?.key) && !lost.includes(c.tbRecruit));
    const stale = (r) => r?.special === 'dialog' && (lost.includes(r.captain) || r.fork?.some((k) => lost.includes(k)));
    s.pendingReports = s.pendingReports.filter((r) => !stale(r));
    if (stale(s.reportSlot?.item)) s.reportSlot = null;
    this.log('어둠의 서약 소식에 교단과 빛의 대장들이 길드를 등졌습니다.', 'event');
    this.capTrialFreed();
  },

  // 저장 뒤에 추가된 시기 대장 (갈림길 새 대장: 12-03 넷, 12-04 교단 둘): 옛 저장에는 s.captains 키가 없어 checkCaptains·접수대 탭이 s.captains[k].status 를 읽다 멈춘다.
  // 빠진 키를 채운다 — 시기가 이미 열렸으면 오늘 공개된 과제(공개일·도박꾼 기준을 오늘로: 기한·셈이 지금부터), 아니면 잠김. 옛 저장을 벌하지 않는다.
  // load() 와 checkCaptains 첫머리에서 부른다 (새 게임은 initCaptains 가 이미 다 만든다 — 아무 일도 안 함)
  fillNewCaptains() {
    const s = this.state;
    if (!s || !s.captains) return;
    if (!s.phases) s.phases = {};
    const heard = [];
    CAPTAIN_PHASES.forEach((ph) => {
      if (!s.phases[ph.key]) s.phases[ph.key] = 'locked';
      ph.list.forEach((k) => {
        if (!this.inCapPool(k) || s.captains[k]) return;
        const open = s.phases[ph.key] === 'open';
        s.captains[k] = open
          ? { status: 'challenge', ch: 0, phase: ph.key, open: s.day, gb: this.gambleBase() }
          : { status: 'locked', ch: 0, phase: ph.key };
        if (open && !this.oathBlocksCaptain(k)) heard.push(k);
      });
    });
    this.blockOathCaptains();
    // 이미 열린 시기에 들어온 대장: 시기가 열릴 때처럼 소문 한 줄 (새 게임은 여기 오지 않는다 — 봇 md5 그대로)
    // CR: 소문 판은 숨은 과제로 넣고 이름을 적지 않는다 (접수대의 「아직 소문 없는 대장」 수만 는다)
    if (heard.length && !this.capRumorOn()) this.log(`새 영입 과제: 용병대장 ${heard.length}명의 소문이 새로 들려옵니다 — ${heard.map((k) => `${CAPTAINS[k].title} ${CAPTAINS[k].name}`).join(', ')}. (접수대 탭)`, 'event');
  },

  // Q115: 대장 자료(CAPTAINS)에 없는 키의 s.captains 항목을 s.capOdd 로 옮긴다 (지우지 않고 원본 그대로 — 하루 판정의 null.ok·undefined.chapters 오류를 막는다).
  // 검수 1: 이미 합류한 대장 단원(m.role 'captain')의 m.cap 이 자료에 없으면 대장 직업(CAPTAIN_CLASSES)을 읽는 곳마다 터져 날을 넘길 수 없다 —
  // 그 단원은 대장 직업의 바탕 직업(m.cls) 그대로 일반 대원(role 'unit')으로 남기고, 옛 대장 표시는 m.capOdd 에 원본 그대로 둔다.
  // 단장 자리는 비운다 (대원은 단장을 맡지 못한다 — company.js leaveCompany 와 같은 규칙). 정원을 넘는 대원은 뒤이은 normalizeCompanies 가 예비 인원으로.
  // 불러올 때(load) 한 번. 콘솔 한 줄과 일지 한 줄 (대장 이름·키는 적지 않는다). -> 옮긴 수
  capQuarantine() {
    const s = this.state;
    if (!s || !s.captains || typeof s.captains !== 'object') return 0;
    const bad = Object.keys(s.captains).filter((k) => !CAPTAINS[k]);
    const odd = (s.mercs || []).filter((m) => m && m.role === 'captain' && !(m.cap && CAPTAIN_CLASSES[m.cap] && CAPTAINS[m.cap]) && m.cls && CLASSES[m.cls]);
    // Q115 남은 곳: 봉인의 속삭임 부장(tiebreak.heroes 의 kind 'lt')의 대장 키도 자료에 없으면 대장 키트·장비·영입 의뢰를 읽는 곳마다 터진다.
    //  자리(번호 — 의뢰의 tbHero·tbLead·tbAlly 가 가리킨다)는 그대로 두고 키만 h.capOdd 로 떼어 둔다 (원본 그대로). 아직 꺾이지 않은 부장은 결판 때처럼 흩어진 것으로(tbRetireHero),
    //  「속삭임 끊기」 영입 중이던 부장은 떠난 것으로 — 영입 갈래는 열리지 않는다 (js/faction.js tbBranches). 처치·포로 갈래는 그대로
    const tb = s.tiebreak && Array.isArray(s.tiebreak.heroes) ? s.tiebreak : null;
    const ghost = tb ? tb.heroes.map((h, i) => (h && h.kind === 'lt' && !h.capOdd && !(h.cap && CAPTAINS[h.cap] && CAPTAIN_CLASSES[h.cap]) ? i : -1)).filter((i) => i >= 0) : [];
    if (!bad.length && !odd.length && !ghost.length) return 0;
    if (bad.length) {
      s.capOdd = s.capOdd || {};
      bad.forEach((k) => { s.capOdd[k] = s.captains[k]; delete s.captains[k]; });
    }
    if (s.capNext && !CAPTAINS[s.capNext]) delete s.capNext;
    odd.forEach((m) => {
      m.capOdd = { role: m.role, cap: m.cap, title: m.title, lookCap: m.look && m.look.cap };
      m.role = 'unit';
      delete m.cap; delete m.title;
      if (m.look) delete m.look.cap;
      (s.companies || []).forEach((c) => { if (c.leaderId === m.id) c.leaderId = null; });
    });
    let quit = 0;   // 검수 3-3: 진행 중이던 「속삭임 끊기」 영입을 거둔 수 (일지 토막)
    ghost.forEach((i) => {
      const h = tb.heroes[i];
      h.capOdd = { cap: h.cap, status: h.status, ...(h.recruit ? { recruit: h.recruit } : {}), ...(h.wait != null ? { wait: h.wait } : {}) };
      delete h.cap;
      // 게시된 「속삭임 끊기」도 내린다 (tbRecruitLeave 와 같게). 검수 3-3: 진행 중이던 영입이면 영입 자리가 빈 날로 적는다 (기다리던 대장은 다음 날 — capFreed)
      if (h.recruit && !h.joined && !h.left) { quit++; if (h.wait == null) this.capFreed(); delete h.wait; h.left = s.day || 1; s.contracts = (s.contracts || []).filter((c) => c.tbRecruit !== h.capOdd.cap); }
      if (h.status === 'active') { h.status = 'gone'; this.tbRetireHero(i); }
    });
    if (typeof console !== 'undefined') console.warn(`[Q115] 대장 자료에 없는 저장 항목 ${bad.length}건을 capOdd 로 떼어 둠 · 일반 대원으로 남긴 대장 단원 ${odd.length}명 · 봉인의 속삭임 부장 ${ghost.length}명`);
    this.log(`저장에 이 게임에 없는 용병대장 기록이 있어 따로 떼어 두었습니다.${odd.length ? ` 그 기록의 대장이던 단원 ${odd.length}명은 대장 능력 없이 일반 대원으로 남고, 맡던 단장 자리는 비웁니다.` : ''}${ghost.length ? ` 그 대장이 봉인의 속삭임 부장으로 나선 기록 ${ghost.length}건은, 아직 꺾이지 않았으면 흩어진 것으로 하고 영입 갈래는 열지 않습니다.${quit ? ' 진행 중이던 「속삭임 끊기」 영입도 거둡니다.' : ''}` : ''} 나머지 진행은 그대로 이어 합니다.`, 'event');
    return bad.length + odd.length + ghost.length;
  },
  captainState(key) { return this.state.captains[key]; },
  captainPhase(key) { return CAPTAIN_PHASES.find((ph) => ph.list.includes(key)); },
  needsStarter() { return STARTER_CAPTAINS.some((k) => this.state.captains[k].status === 'candidate'); },

  // 의뢰 결과를 과제용 기록에 남긴다 (resolveMission에서 호출)
  trackMission(mission, won, deaths) {
    const t = this.state.track;
    if (!t) return;
    const c = mission.contract;
    if (deaths) t.lastDeath = this.state.day;
    if (!won) { t.streak = 0; t.hardStreak = 0; return; }
    t.streak++;
    if (mission.refStar != null) {
      // 출격 때 굳힌 길드 기준 ★ 이상 (주인 12-03 답 10)
      if (c.level >= mission.refStar) { t.hardStreak = (t.hardStreak || 0) + 1; t.gambles++; }
      if (c.level >= mission.refStar + 2) t.bigGambles++;
    } else {
      // 옛 저장의 이미 떠난 출격: 옛 셈 그대로 (전투 = 출격 때의 예상 단어, 굴림 = 성공률)
      const est = mission.spec && mission.spec.bm && mission.est;
      if (est ? est.band <= 2 : mission.chance < 0.8) t.hardStreak = (t.hardStreak || 0) + 1;
      if (est ? est.band <= 2 : mission.chance < 0.4) t.gambles++;
      if (est ? est.band <= 1 : mission.chance < 0.25) t.bigGambles++;
    }
    if (c.cat === 'monster') t.monster++;
    if (c.type === 'magic') t.magic++;
    if (c.type === 'raid') t.raid++;
    if (c.type === 'siege') t.siege++;
    if (c.type === 'counterspy') t.counterspy++;
    if (c.campaign) t.campaign++;
    if (this.isCalamity(c.target) || c.final) t.calamity++;
  },

  // 과제 조건 하나 평가: { ok, text, dead(더는 이룰 수 없음) }. key: 그 대장 (window 가 공개일 cs.open 을 읽는다)
  evalCond(cd, key) {
    const s = this.state, t = s.track || {};
    const own = (v, min) => `${v}/${min}`;
    switch (cd.t) {
      case 'rank': return { ok: this.rankIndex() >= cd.min, text: `길드 등급 ${RANKS[cd.min].name} 이상 (현재 ${this.rank().name})` };
      case 'rep': return { ok: s.rep >= cd.min, text: `명성 ${cd.min} 이상 (${own(s.rep, cd.min)})` };
      case 'gold': return { ok: s.gold >= cd.min, text: `금화 ${cd.min} 보유 (현재 ${s.gold})` };
      case 'standing': {
        // 최소형(우호 요구)은 세력이 멸망하면 더는 이룰 수 없다. 최대형(적대 요구)은 멸망한 세력이면 이미 충족된 것으로 본다
        const v = this.standing(cd.f), F = FACTIONS[cd.f].short, gone = this.isDestroyed(cd.f);
        if (cd.min == null && gone) return { ok: true, dead: false, text: `${F} 평판 ${cd.max} 이하 (멸망)` };
        const ok = cd.min != null ? v >= cd.min : v <= cd.max;
        return { ok, dead: cd.min != null && gone, text: `${F} 평판 ${cd.min != null ? `${cd.min} 이상` : `${cd.max} 이하`} (현재 ${v})` };
      }
      case 'alive': return { ok: !this.isDestroyed(cd.f), dead: this.isDestroyed(cd.f), text: `${FACTIONS[cd.f].name} 존속` };
      // 공개 후 N일 안에 (주인 12-03). 공개 전(카드 미리 보기)에는 기한이 아직 흐르지 않는다
      // dRep: 명성 절반 판(repMul ≠ 1, rule 8)의 기한 (주인 12-06 나린 12→16). 옛 판은 d 그대로
      case 'window': {
        const D = this.capWindowD(cd);
        const cs = key && s.captains && s.captains[key], open = cs && cs.open;
        if (open == null) return { ok: true, text: `공개 후 ${D}일 안에` };
        // 영입 차례를 기다리는 대장 (cs.wait — 주인 12-08 영입 자리): 과제를 이룬 날에 기한이 멈춘다. CR: 소문 판은 조건을 채운 날(cs.ready)에도 멈춘다
        const fz = this.capFrozen(cs) ? cs.ready : cs.wait != null ? cs.wait : null;   // 소문 판은 ready ≤ wait — 조건을 채운 날
        if (fz != null) { const lw = open + D - fz; return { ok: lw >= 0, dead: lw < 0, text: `공개 후 ${D}일 안에 (${fz}일차에 달성 — 기한 멈춤)` }; }
        const end = open + D, left = end - s.day;   // 공개일 + N일차까지 된다 (그날 남은 0일 = 오늘까지)
        return { ok: left >= 0, dead: left < 0, text: `공개 후 ${D}일 안에 (${left > 0 ? `남은 ${left}일` : left === 0 ? '오늘까지' : `${end}일차에 끝남`})` };
      }
      // 옛 절대 기한 (쓰는 과제 없음, 저장·도구 호환으로 남김)
      case 'dayMax': { const cw = key && s.captains && s.captains[key], d = cw && this.capFrozen(cw) ? cw.ready : cw && cw.wait != null ? cw.wait : s.day;   // 기다리는 대장은 이룬 날에 멈춤 (CR: cs.ready 도)
        return { ok: d <= cd.v, dead: d > cd.v, text: `${cd.v}일차 안에 (현재 ${s.day}일차)` }; }
      case 'mercsMax': return { ok: s.mercs.length <= cd.v, text: `길드 인원 ${cd.v}명 이하 (현재 ${s.mercs.length}명)` };
      case 'companies': return { ok: this.ownCompanies().length >= cd.min, text: `직속 용병단 ${cd.min}개 이상 (현재 ${this.ownCompanies().length})` };
      // L10 C2: 도박꾼 계열 — 공개 뒤 돌아온 성공만(gambles·bigGambles, cs.gb 를 뺌 — 공개 전에 보낸 출격도 공개 뒤 돌아오면 셈) · ★ 문턱은 출격 때 굳힘(mission.refStar)
      case 'stat': { const v = this.capStat(cd.k, key), bold = GAMBLE_KEYS.includes(cd.k);
        const since = (cd.k === 'gambles' || cd.k === 'bigGambles') && this.gambleFresh(key && s.captains && s.captains[key]);
        const ref = bold ? ` (${since ? '과제 공개 뒤 돌아온 성공만 · ' : ''}난이도 기준은 출격할 때 정함, 지금 ★${this.boldStar() + (cd.k === 'bigGambles' ? 2 : 0)})` : '';
        return { ok: v >= cd.min, text: `${STAT_NAMES_CAP[cd.k]} ${cd.k.endsWith('treak') ? '' : '누적 '}${own(v, cd.min)}${ref}` }; }
      case 'noDeath': { const v = s.day - (t.lastDeath || 0); return { ok: v >= cd.days, text: `최근 ${cd.days}일간 전사자 없음 (${Math.min(v, cd.days)}/${cd.days}일)` }; }
      // 합류 보상 숙련병(meritVet)은 세지 않는다 (plan §20 안 A: 진급 레벨로 와 바로 상급이 되어 빛의 사도 adv 13 을 채웠다). 보상이 꺼져 있으면 그런 대원이 없다
      case 'adv': { const v = s.mercs.filter((m) => m.adv && !m.meritVet).length; return { ok: v >= cd.min, text: `상급 이상 대원${CAPTAIN_MERIT.on ? ' (합류 보상 숙련병 제외)' : ''} ${own(v, cd.min)}` }; }
      case 'masters': { const v = s.mercs.filter((m) => m.master).length; return { ok: v >= cd.min, text: `최상급 대원 ${own(v, cd.min)}` }; }
      case 'bosses': { const v = Object.keys(s.bossDefeated).length; return { ok: v >= cd.min, text: `지역 보스 토벌 ${own(v, cd.min)}` }; }   // L10 C7: 지도·공지와 같은 이름 (셈은 그대로 — 토벌한 보스 영지 수)
      case 'calamity': return { ok: !!(s.calamity || s.calamityDefeated), text: '재앙 세력이 대두함' };
      // 동시 영입 불가: 맞수가 이미 합류했으면 이룰 수 없다. cd.rivals 는 challengeOf 가 붙이는 반대쪽(세력 편 대장) 줄
      case 'apart': {
        const rivals = cd.rivals || this.factionCaptains(cd.f).filter((k) => k !== key);
        const caps = s.captains || {}, by = rivals.find((k) => caps[k] && caps[k].status === 'joined');
        // CR: 소문 판은 소문 전 맞수(capHidden — 숨은 과제·아직 열리지 않은 시기)의 이름을 적지 않고 수만 (주인 12-09 결정 2). 떠남 판정(by)은 전체 목록 그대로
        // 「부족 연합 편 대장 가운데 아직 소문 없는 3명과 …」 · 「… 카토, 그리고 아직 소문 없는 2명과 …」 · 세력 없는 줄은 「아직 소문 없는 대장 n명」
        const shown = rivals.filter((k) => !this.capHidden(k)), nHid = rivals.length - shown.length;
        const hid = !nHid ? '' : `${shown.length ? '그리고 ' : cd.f ? '가운데 ' : ''}아직 소문 없는 ${cd.f ? '' : '대장 '}${nHid}명`;
        const name = [this.apartText(shown), hid].filter(Boolean).join(', '), fac = cd.f ? `${FACTIONS[cd.f].short} 편 대장 ` : '';
        return by ? { ok: false, dead: true, text: `${fac}${name}${josa(name, '과', '와')} 동시 영입 불가 (${CAPTAINS[by].name} 합류함)` }
          : { ok: true, text: `${fac}${name}${josa(name, '과', '와')} 동시 영입 불가 (먼저 합류한 쪽만)` };
      }
      default: return { ok: false, text: '?' };
    }
  },
  // 'window' 조건의 날수 (명성 절반 판은 dRep — evalCond 와 capDeadlines 가 같이 쓴다)
  capWindowD(cd) { return cd.dRep != null && this.repMul && this.repMul() !== 1 ? cd.dRep : cd.d; },
  // Q79 (읽기만 — 판정·난수 없음): 기한이 within 일 이하 남았는데 아직 이루지 못한 공개된 영입 과제 [{ key, left, end, D, name }] (남은 날 순).
  // 차례를 기다리는 대장(cs.wait — 기한 멈춤)·이미 이룬 과제·이룰 수 없게 된 과제는 뺀다. 상단 「마감 임박」 칩(js/ui.js)과 3일 전 일지 한 줄(checkCaptains)
  capDeadlines(within = 3) {
    const s = this.state, out = [];
    Object.entries(s.captains || {}).forEach(([key, cs]) => {
      if (cs.status !== 'challenge' || cs.wait != null || cs.open == null) return;
      if (this.capFrozen(cs) || this.capHidden(key)) return;   // CR: 굳은 과제 · 소문 전 대장 (이름·조건을 숨김 — 기한은 소리 없이 끝남, 주인 12-09)
      const cd = ((CAPTAIN_CHALLENGES[key] || {}).conds || []).find((x) => x.t === 'window');
      if (!cd) return;
      const D = this.capWindowD(cd), end = cs.open + D, left = end - s.day;
      if (left < 0 || left > within) return;
      const ch = this.challengeOf(key);
      if (!ch || ch.ok || ch.dead) return;
      out.push({ key, left, end, D, name: ch.name });
    });
    return out.sort((a, b) => a.left - b.left || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  },
  challengeOf(key) {
    const ch = CAPTAIN_CHALLENGES[key];
    if (!ch || !this.inCapPool(key)) return null;
    // 세력 편 대장(맞수가 apart 를 가진 쪽)에게도 같은 줄을 보여 주고 판정한다
    const back = Object.keys(CAPTAIN_CHALLENGES).filter((k) => k !== key && this.inCapPool(k) && CAPTAIN_CHALLENGES[k].conds.some((cd) => cd.t === 'apart' && this.factionCaptains(cd.f).includes(key)));
    const conditions = this.capPoolOn() ? ch.conds.filter((cd) => cd.t !== 'apart' || this.factionCaptains(cd.f).some((k) => k !== key)) : ch.conds;
    const conds = conditions.map((cd) => this.evalCond(cd, key)).concat(back.length ? [this.evalCond({ t: 'apart', rivals: back }, key)] : []);
    return { name: ch.name, conds, ok: conds.every((c) => c.ok), dead: conds.some((c) => c.dead) };
  },

  // 실제 용병대장 단원 만들기 (이름·외형·성격이 정해져 있다)
  // r: 난수열 (기본은 세계 난수. 영입 의뢰를 끝내 합류하는 대장은 그 임무의 난수열 — Q35)
  makeNamedCaptain(key, level, r) {
    const C = CAPTAINS[key];
    const m = this.makeCaptain(key, level, r);
    m.name = C.name; m.title = C.title; m.trait = C.trait || m.trait;
    m.look = { cls: m.cls, cap: key, ...C.look };
    return m;
  },

  // 창설 후보 중 하나를 고른다. 나머지는 영영 떠난다.
  chooseStarter(key) {
    const s = this.state;
    if (!STARTER_CAPTAINS.includes(key) || s.captains[key].status !== 'candidate') return;
    STARTER_CAPTAINS.forEach((k) => { s.captains[k].status = k === key ? 'joined' : 'lost'; });
    const m = this.makeNamedCaptain(key, 2);
    this.enlist(m);
    if (this.yearTurns) { delete s.accounts; this.beginAccounts(); }
    const co = this.ownCompanies()[0];
    if (co) { m.companyId = co.id; co.leaderId = m.id; }
    this.log(`${CAPTAINS[key].title} ${m.name}${josa(m.name, '이', '가')} 첫 용병대장이 되었습니다. 다른 후보 ${STARTER_CAPTAINS.length - 1}명은 각자의 길을 찾아 떠났습니다.`, 'good');
    this.emit();
  },

  checkCaptains() {
    const s = this.state, r = this.rankIndex();
    if (!s.captains) return;
    this.fillNewCaptains();   // 옛 저장의 빠진 새 대장 키 (불러올 때 이미 채우지만, 다른 길로 들어온 상태도 막는다)
    if (!s.track) s.track = { streak: 0, hardStreak: 0, gambles: 0, bigGambles: 0, monster: 0, magic: 0, raid: 0, siege: 0, counterspy: 0, campaign: 0, calamity: 0, lastDeath: 0 };
    // 등급이 오르면 그 시기 대장들의 영입 과제가 공개된다
    CAPTAIN_PHASES.forEach((ph) => {
      if (s.phases[ph.key] !== 'locked' || r < ph.rank) return;
      s.phases[ph.key] = 'open';
      const list = this.phaseCaptains(ph).filter((k) => !this.oathBlocksCaptain(k));
      if (!list.length) return;
      list.forEach((k) => { const cs = s.captains[k]; if (cs.status === 'locked') { cs.status = 'challenge'; cs.gb = this.gambleBase(); } });
      // 세계 2 봉인의 속삭임 (M6): 강화된 세력의 영웅(부장, 상태 키 'foe')으로 나가 있는 대장은 돌아올 자리를 과제로 바꿔 두고, 소문 목록에는 넣지 않는다
      list.forEach((k) => { const cs = s.captains[k]; if (cs.status === 'foe' && cs.was === 'locked') { cs.was = 'challenge'; cs.gb = null; } });
      const heard = list.filter((k) => s.captains[k].status !== 'foe');
      if (this.capRumorOn()) { this.capPhaseOpenNews(ph, heard.length); return; }   // CR: 이름·초상 없는 일지 한 줄과 작은 대화
      this.log(`새 영입 과제(${ph.name}): 용병대장 ${heard.length}명의 소문이 들려옵니다. 과제를 달성하면 그들이 길드를 찾아옵니다. (접수대 탭)`, 'event');
      s.pendingReports.push({ special: 'dialog', captain: heard[0] || list[0], title: `영입 과제 — ${ph.name}`,
        lines: [[null, `길드의 명성이 퍼지자 이름난 용병대장들의 소문이 들려옵니다: ${heard.map((k) => `${CAPTAINS[k].title} ${CAPTAINS[k].name}`).join(', ')}.`],
          [null, '그들은 아무 길드에나 몸을 맡기지 않습니다. 저마다 길드가 증명해야 할 것이 있습니다.']],
        // L10 C4: 차례 (capSlotFree — 영입이 끝난 날은 다음 날) · 소문 대장은 조건을 채운 뒤 스카우트가 소문을 찾아야 (capScoutKey — 스카우팅 판만)
        foot: `접수대 탭에서 대장별 영입 과제를 확인하세요. 조건을 모두 동시에 채우면 그 대장이 찾아옵니다.${s.scoutRule && heard.some((k) => this.capScoutKey(k)) ? ' 소문 대장은 조건을 채운 뒤 스카우트가 소문을 찾아야 찾아옵니다.' : ''} 공개 후 기한을 넘기거나 불가능해지면 떠납니다. 한 번에 한 대장만 영입을 진행합니다 — 조건을 채운 대장은 앞 대장의 영입이 끝난 다음 날부터 차례대로 찾아옵니다 (기다리는 동안 기한은 멈춤).` });
    });
    // 영입 자리 (주인 12-08 「대장 영입이 진행중일 때 다른 대장이 등장할 일 없게」): 기다리던 대장이 이룰 수 없게 되면 떠나고,
    // 자리가 비었으면 (오늘 영입이 끝난 날은 다음 날) 차례가 된 한 명이 찾아온다 — 과제를 새로 이룬 대장보다 먼저
    this.capQueuePrune();
    if (this.capSlotFree()) {
      const k = this.capQueue()[0];
      // 차례가 된 쪽이 봉인의 속삭임 부장('foe' — 영입 갈래를 골라 기다리던 부장)이면 「속삭임 끊기」 의뢰가 올라온다 (js/faction.js tbRecruitStart)
      if (k) { const cs = s.captains[k]; if (cs.status === 'foe') this.tbRecruitStart(k); else { delete cs.wait; this.capVisit(k, cs, this.challengeOf(k).name); } }
    }
    if (s.capNext && !this.capQueue().includes(s.capNext)) delete s.capNext;
    // 과제 판정: 달성 → 대장이 찾아오고 영입 의뢰 시작 (자리가 차 있으면 차례를 기다림) / 불가능 → 떠남
    Object.entries(s.captains).forEach(([key, cs]) => {
      if (cs.status !== 'challenge' || cs.wait != null) return;
      if (!CAPTAINS[key]) return;   // Q115: 자료에 없는 대장 키 (불러올 때 capQuarantine 이 떼어 두지만 다른 길로 들어온 상태도 막는다)
      // 공개일: 시기가 열린 날 같은 호출에서 적힌다. 옛 저장(공개일 없이 이미 과제 중)은 불러온 뒤 첫 판정일 — 플레이어가 손해 보지 않는 쪽
      if (cs.open == null) cs.open = s.day;
      // 과제를 새로 쓴 대장(이름이 바뀜): 옛 저장의 공개일로 새 기한을 재면 보지도 못한 기한에 떠나므로 불러온 날부터 다시 센다.
      // 12-03 마귀 사냥꾼 「재앙과 싸운 자」(기한 없음) → 「문틈의 사냥」(60일) — 과제 이름을 적지 않은 옛 저장은 이 대장만 해당
      const chName = CAPTAIN_CHALLENGES[key] && CAPTAIN_CHALLENGES[key].name;
      if (cs.chName !== chName && (cs.chName || key === 'demonhunter') && cs.open !== s.day) cs.open = s.day;
      cs.chName = chName;
      const ch = this.challengeOf(key);
      if (!ch) return;   // Q115: 과제가 없는 대장 키
      // CR: 소문 판 (옛 저장에서 이미 열려 있던 cs.known 대장은 아래 옛 길) — 조건 채움 → 굳음 → 소문 → 지부 연락 → 방문 (capRumorStep)
      if (this.capRumorOn() && !cs.known) { this.capRumorStep(key, cs, ch); return; }
      // 스카우팅 판의 소문 대장 넷 (§6.5): 과제를 이뤄도 스카우트가 소문을 찾을(cs.found) 때까지 'challenge' 에 머문다 — cs.ready = 처음 충족한 날,
      // 찾기 전에 조건이 깨지면 지운다 (보장 셈도). 멸망·맞수 합류(dead)는 아래 그대로 'lost'
      // CR: 소문 판에는 이 특례가 없다 (옛 저장의 cs.known 넷도 옛 기본 규칙 — 조건을 채우면 찾아온다. s.scout.wait.caps 는 쓰지 않는다)
      if (s.scoutRule && !this.capRumorOn() && this.capScoutKey(key) && !cs.found) {
        if (ch.ok) { if (cs.ready == null) cs.ready = s.day; return; }
        if (cs.ready != null) this.capScoutUnready(key, cs);
      }
      if (ch.ok) {
        // 자리가 차 있다 (다른 대장이 영입 중 · 이번 판정에서 이미 찾아옴 · 오늘 영입이 끝남): 'challenge' 그대로 차례를 기다린다
        if (!this.capSlotFree()) { cs.wait = s.day; this.capWaitLog(key, ch.name); }
        else this.capVisit(key, cs, ch.name);
      } else if (ch.dead) this.capLose(key, cs, ch);
    });
    if (this.capRumorOn()) this.capRumorRoll();   // CR: 하루 한 번 소문 굴림 (영입 자리가 빈 날만, 하루 하나)
    // Q79: 영입 과제 기한이 3일 남은 날 일지 한 줄 (아직 못 이룬 과제만 — 기한이 3일 이하인 과제는 공개 알림이 대신한다). 글뿐, 판정·난수 없음
    this.capDeadlines(3).forEach((d) => {
      if (d.left === 3 && d.D > 3) this.log(`영입 과제 「${d.name}」(${CAPTAINS[d.key].title} ${CAPTAINS[d.key].name})의 기한이 3일 남았습니다 — ${d.end}일차까지 조건을 모두 채우지 못하면 떠납니다. (접수대 탭)`, 'event');
    });
    // 영입 의뢰 중인데 맞수가 먼저 합류했다 → 떠남 (게시된 영입 의뢰도 내림, 출격 중인 의뢰는 돌아와도 합류하지 않는다 — captainJoin)
    Object.entries(s.captains).forEach(([key, cs]) => {
      if (cs.status !== 'pursuing' || !CAPTAINS[key]) return;   // Q115
      const by = this.apartBlocker(key);
      if (by) this.apartLeave(key, by);
    });
    // 택한 대장의 영입 의뢰를 올린다 (스카우팅 판은 영입 이야기 — capEventStep, §6.4.1)
    Object.entries(s.captains).forEach(([key, cs]) => {
      if (cs.status !== 'pursuing' || !CAPTAINS[key]) return;   // Q115: 자료에 없는 대장 키
      if (s.scoutRule && SCOUT_RULES.capEvent.on) { if (this.capTrialOn()) this.capTrialDaily(key, cs); else this.capEventStep(key, cs); return; }
      const C = CAPTAINS[key];
      const ch = C.chapters[cs.ch];
      if (!ch || !this.provinceOpen(ch.province)) return;
      const posted = s.contracts.some((c) => c.capStory && c.capStory.key === key)
        || s.missions.some((mi) => mi.contract.capStory && mi.contract.capStory.key === key);
      if (posted) return;
      const owner = this.owner(ch.province);
      const issuer = FACTIONS[owner].neutral || this.isCalamity(owner) || this.isDestroyed(owner) ? 'locals' : owner;
      const ph = this.captainPhase(key);
      const level = clamp(Math.max(TIER_LEVELS[PROVINCES[ch.province].tier][0], r + 2, ph.level - 3) + cs.ch, 1, this.maxContractLevel());
      // CR: 소문 판은 지부가 영입의 조건이라 영입 의뢰에 지부 보수 ×1.1 을 붙이지 않는다 (noBranchPay — 이동 −1일·게시 가중치는 그대로)
      const c = this.makeContract({ province: ch.province, type: ch.type, issuer, enemy: ch.enemy, title: ch.title, level, size: 3 + this.contractSizeGrow(), reqSize: 3, noDeadline: true,
        noBranchPay: this.capRumorOn() });
      c.capStory = { key, ch: cs.ch };
      c.expires = STORY_EXPIRES;
      c.reward = Math.round(c.reward * this.captainMerit(key).pay);
      c.rep *= 2;
      s.contracts.unshift(c);
      this.log(`영입 의뢰 「${ch.title}」 (${C.name} ${cs.ch + 1}/${C.chapters.length}장)이 올라왔습니다.`, 'event');
      s.pendingReports.push({ special: 'dialog', captain: key, title: `영입 의뢰: ${ch.title}`, lines: ch.before, foot: '아무 용병단이나 보낼 수 있습니다. 마감은 없습니다.' });
    });
  },

  // 과제 달성 → 대장이 길드를 찾아온다 ('pursuing'). 판마다 길이 다르다 — 영입 시험 / 영입 이야기 / 영입 의뢰
  capVisit(key, cs, chName) {
    const s = this.state, C = CAPTAINS[key];
    if (this.capTrialOn()) {
      // 스카우팅 판 (§6.4.2): 대장이 찾아와 영입 시험을 낸다 — 보통 의뢰 승리로 장마다 통과, 마지막 시험을 통과한 날 합류 (capTrialWin·capTrialDaily)
      this.capTrialVisit(key, cs, chName);
    } else if (s.scoutRule && SCOUT_RULES.capEvent.on) {
      // 스카우팅 판 mode 'story' (§6.4.1 — 진단 짝): 영입 의뢰 전투 대신 영입 이야기 — first 일 뒤 1장, gap 일마다 다음 장, 마지막 장 뒤 합류 (capEventStep)
      cs.status = 'pursuing';
      cs.pAt = s.day;
      cs.evAt = s.day + SCOUT_RULES.capEvent.first;
      this.log(`영입 과제 「${chName}」 달성! ${C.title} ${C.name}${josa(C.name, '이', '가')} 길드를 찾아왔습니다. 며칠 뒤 이야기가 이어지고, ${this.capEventNth(key)} 이야기 뒤 합류합니다.`, 'good');
      s.pendingReports.push({ special: 'dialog', captain: key, title: `${C.title} ${C.name}`, lines: C.intro,
        foot: `영입 과제 「${chName}」 달성 — ${SCOUT_RULES.capEvent.first}일 뒤 첫 영입 이야기가 이어지고, ${this.capEventNth(key)} 이야기 뒤 합류합니다 (출격 없음).` });
    } else {
      cs.status = 'pursuing';
      this.log(`영입 과제 「${chName}」 달성! ${C.title} ${C.name}${josa(C.name, '이', '가')} 길드를 찾아왔습니다. 영입 의뢰를 완수하면 합류합니다.`, 'good');
      s.pendingReports.push({ special: 'dialog', captain: key, title: `${C.title} ${C.name}`, lines: C.intro,
        foot: `영입 과제 「${chName}」 달성 — 영입 의뢰가 의뢰 목록에 올라옵니다.` });
    }
  },
  // 과제를 더는 이룰 수 없다 → 떠남 (기다리던 대장도 같은 길 — 차례 표시를 지운다)
  capLose(key, cs, ch) {
    const quiet = this.capHidden(key);   // CR: 소문 전 대장은 이름 없이 떠난다 (접수대 수만 준다, 주인 12-09)
    cs.status = 'lost';
    cs.why = ch.conds.find((c) => c.dead).text;
    delete cs.wait;
    if (quiet) { cs.quiet = 1; return; }   // cs.quiet 은 이름이 드러나면 지운다 (부장으로 뽑힘 — js/faction.js fireTiebreak·tbRestoreCaptain)
    this.log(`${CAPTAINS[key].title} ${CAPTAINS[key].name}의 영입 과제를 이룰 수 없게 되었습니다. (${cs.why})`, 'bad');
  },

  // ───────── 영입 자리 (주인 12-08 「대장 대화가 몰리는건 애초에 몰릴 일이 없게 해줘. 대장 영입이 진행중일때 다른 대장이 등장할 일 없게」) ─────────
  // 한 번에 한 대장만 'pursuing' (영입 시험·영입 이야기·영입 의뢰 모두). 자리가 차 있을 때 과제를 이룬 대장은 'challenge' 그대로 cs.wait = 처음 이룬 날 —
  // 과제를 이미 이뤘으므로 기한(window)은 그날에 멈추고 다른 조건이 깨져도 그대로, 이룰 수 없게 될 때(dead — 맞수 합류·세력 멸망)만 떠난다 (capQueuePrune).
  // 자리가 비면 cs.wait 이 가장 이른 대장 (같으면 s.captains 키 순서 = 시기 목록 순서) 한 명이 오늘 그대로의 길(capVisit)로 찾아온다. 영입이 끝난 날
  // (합류·떠남 — s.capFreeDay) 은 그 대장의 합류 대화와 겹치지 않게 다음 날. s.capNext = 갈림길에서 「…의 시험 받기」로 고른 대장 (차례 맨 앞).
  // 옛 저장에서 이미 둘 이상 'pursuing' 이면 그대로 둔다 (벌하지 않음) — 모두 끝날 때까지 새로 찾아오는 대장이 없을 뿐
  // 봉인의 속삭임 「속삭임 끊기」(세계 2 영입 갈래, js/faction.js)도 같은 자리를 쓴다: 진행 중인 부장(tbRecruitActive)은 자리를 차지하고,
  // 자리가 차 있을 때 영입 갈래를 고른 부장은 h.wait = 고른 날로 같은 차례에 선다 (tbRecruitWaits — 상태는 'foe' 그대로)
  capPursuing() { const caps = this.state.captains || {}; return Object.keys(caps).filter((k) => caps[k].status === 'pursuing'); },
  // 영입 자리를 차지한 대장: 'pursuing' + 「속삭임 끊기」 중인 부장
  capBusy() { return [...this.capPursuing(), ...(this.tbRecruitActive ? this.tbRecruitActive() : [])]; },
  capSlotFree() { const s = this.state; return !this.capBusy().length && s.capFreeDay !== s.day; },
  // 차례를 기다리는 대장 (먼저 올 순서) — 과제를 이룬 대장 (cs.wait) + 「속삭임 끊기」를 기다리는 부장 (h.wait)
  capQueue() {
    const s = this.state, caps = s.captains || {}, keys = Object.keys(caps), w = {};
    keys.forEach((k) => { if (caps[k].status === 'challenge' && caps[k].wait != null) w[k] = caps[k].wait; });
    if (this.tbRecruitWaits) this.tbRecruitWaits().forEach((h) => { if (caps[h.cap]) w[h.cap] = h.wait; });
    return Object.keys(w).sort((a, b) => (b === s.capNext) - (a === s.capNext) || w[a] - w[b] || keys.indexOf(a) - keys.indexOf(b));
  },
  // 기다리던 대장 가운데 과제를 더는 이룰 수 없게 된 대장을 떠나보낸다 (맞수 합류·세력 멸망 — 기한은 멈춰 있어 떠날 까닭이 아니다)
  capQueuePrune() {
    const caps = this.state.captains || {};
    Object.keys(caps).forEach((k) => {
      const cs = caps[k];
      if (cs.status !== 'challenge' || cs.wait == null) return;
      const ch = this.challengeOf(k);
      if (ch && ch.dead) this.capLose(k, cs, ch);
    });
  },
  // 영입 자리가 끝난 날 (합류·떠남): 기다리던 대장은 다음 날 찾아온다
  capFreed() { this.state.capFreeDay = this.state.day; },
  // 기다리는 대장의 한 줄 (일지 끝·카드): 앞 대장의 영입이 끝나면 / 앞서 기다리는 대장 다음 / 다음 날
  capWaitTail(key) { return `${this.capWaitWhen(key)} 길드를 찾아옵니다`; },
  // 언제 차례가 오는가: 「앞서 기다리는 대장 1명 다음으로」 / 「나린의 영입이 끝나면」 (영입 중인 대장 — 「속삭임 끊기」 중인 부장 포함 · 옛 저장에서 둘 이상이면 「진행 중인 대장의 영입이 모두 끝나면」) / 「다음 날」
  capWaitWhen(key) {
    const busy = this.capBusy(), pos = this.capQueue().indexOf(key);
    if (pos > 0) return `앞서 기다리는 대장 ${pos}명 다음으로`;
    // Q73: 옛 저장에서 둘 이상 영입 중이면 자리는 모두 끝나야 빈다 (capSlotFree) — 한 명 이름만 대면 그 대장이 끝난 뒤에도 오지 않는 것처럼 읽힌다
    if (busy.length > 1) return '진행 중인 대장의 영입이 모두 끝나면';
    if (busy.length) return `${CAPTAINS[busy[0]].name}의 영입이 끝나면`;
    return '다음 날';
  },
  // 기다리는 대장의 맞수가 영입 중이거나 먼저 차례를 기다리면, 그 맞수의 영입 끝은 이 대장의 방문이 아니라 떠남·갈림길이다 (리뷰 D1):
  // 영입 시험 판은 마지막 시험 뒤 갈림길 (capTrialClear), 영입 이야기·영입 의뢰 판은 맞수가 합류하면 떠남 (apart). 해당 없으면 ''
  // 갈림길은 과제를 이룬 대장('challenge')끼리만 — 「속삭임 끊기」를 기다리는 부장('foe')이 끼면 갈림길 없이 맞수가 합류하면 떠난다 (capQueuedRivals)
  capWaitRivalTail(key) {
    const riv = this.apartRivals(key), q = this.capQueue(), pos = q.indexOf(key), caps = this.state.captains || {};
    const lt = (k) => caps[k] && caps[k].status === 'foe';
    const busy = this.capBusy().find((k) => riv.includes(k));
    if (!busy) {
      const ahead = q.slice(0, pos < 0 ? q.length : pos).find((k) => riv.includes(k));
      if (!ahead) return '';
      const R = CAPTAINS[ahead].name, leave = `${R}${josa(R, '이', '가')} 합류하면 떠납니다`;
      if (lt(ahead)) return `앞서 기다리는 맞수 ${R}의 「${WORLD.tiebreaker.news.recruit.title}」 의뢰가 먼저 올라오고, ${leave}`;
      if (lt(key)) return `앞서 기다리는 맞수 ${R}${josa(R, '이', '가')} 먼저 찾아오고, ${leave}`;
      return `앞서 기다리는 맞수 ${R}${josa(R, '이', '가')} 먼저 찾아옵니다`;
    }
    const A = CAPTAINS[busy].name;
    if (!this.capTrialOn() || lt(key) || caps[busy].status !== 'pursuing' || this.capStoryOut(busy)) return `맞수 ${A}${josa(A, '이', '가')} 합류하면 떠납니다`;   // 「속삭임 끊기」 중인 부장('foe')은 시험도 갈림길도 없다
    if (caps[busy].hold) return `갈림길 — 마지막 시험을 통과한 맞수 ${A}${josa(A, '과', '와')} 둘 중 한 명만 맞이합니다`;
    return `맞수 ${A}${josa(A, '이', '가')} 마지막 시험을 통과하면 갈림길에서 한 명을 고릅니다`;
  },
  capWaitLog(key, chName) {
    const C = CAPTAINS[key], rv = this.capWaitRivalTail(key), cs = this.state.captains[key];
    // CR: 소문 판은 지부로 연락이 닿은 날 차례에 선다 (과제는 이미 그 전에 굳었다)
    const head = cs && cs.met != null && !cs.known ? `${C.title} ${C.name}에게 길드 지부로 연락이 닿았습니다 — ${C.name}${josa(C.name, '은', '는')}`
      : `영입 과제 「${chName}」 달성 — ${C.title} ${C.name}${josa(C.name, '은', '는')}`;
    this.log(rv ? `${head} 차례를 기다립니다. ${rv}.` : `${head} ${this.capWaitTail(key)}.`, 'event');
  },
  // 화면 글 (접수대 카드·소식 카드): 「대기 — 나린의 영입이 끝나면 찾아옵니다」 / 「대기 — 맞수 엘리노어가 합류하면 떠납니다」. 기다리는 대장이 아니면 ''
  capWaitText(key) {
    const cs = this.state.captains && this.state.captains[key];
    if (!cs || cs.status !== 'challenge' || cs.wait == null) return '';
    return `대기 — ${this.capWaitRivalTail(key) || this.capWaitTail(key).replace('길드를 찾아옵니다', '찾아옵니다')}`;
  },
  // 이 대장(영입 중)의 맞수 가운데 차례를 기다리는 대장 (영입 시험 갈림길의 「…의 시험 받기」)
  capQueuedRivals(key) {
    const caps = this.state.captains || {};
    return this.apartRivals(key).filter((k) => caps[k] && caps[k].status === 'challenge' && caps[k].wait != null);
  },

  // r: 합류하는 대장의 성장·성향 굴림에 쓸 임무 난수열 (resolveMission 이 넘긴다, Q35)
  completeCaptainChapter(story, r) {
    const s = this.state, C = CAPTAINS[story.key], cs = s.captains[story.key];
    // Q115 (검수 2): 대장 자료에 없는 키의 영입 의뢰 (손상·옛 판의 저장) — 장을 넘길 대장이 없다. 보수·평판 정산은 이미 끝났다
    if (!C || !C.chapters || !C.chapters[story.ch]) {
      this.log('이 영입 의뢰의 용병대장 기록이 저장에 없어, 의뢰를 마쳤어도 합류로 이어지지 않습니다.', 'bad');
      return;
    }
    const ch = C.chapters[story.ch];
    // 출격 중에 맞수 합류로 떠났다 (Q58): 이겨도 장을 넘기지 않고 합류하지 않는다 (보수·평판 정산은 이미 끝났다)
    if (!cs || cs.status === 'lost' || cs.status === 'joined') {
      this.log(`${C.name}${josa(C.name, '은', '는')} 이미 떠나, 「${ch.title}」을 마쳤어도 길드에 오지 않습니다.`, 'bad');
      return;
    }
    cs.ch = story.ch + 1;
    if (cs.ch >= C.chapters.length) return this.captainJoin(story.key, ch.after, r);
    this.log(`${C.name}의 영입 의뢰 「${ch.title}」 완료! (${cs.ch}/${C.chapters.length})`, 'good');
    s.pendingReports.push({ special: 'dialog', captain: story.key, title: `${ch.title} — 완료`, lines: ch.after, foot: '' });
  },

  // 단별 합류 보상 (CAPTAIN_MERIT, plan v2.3). 꺼져 있으면 단과 무관하게 옛 값(의뢰 금화 ×1.3, 나머지 없음)
  captainMerit(key) {
    const ch = CAPTAIN_CHALLENGES[key], tier = ch && ch.tier;
    const t = CAPTAIN_MERIT.on && tier && CAPTAIN_MERIT.tiers[tier];
    if (!t) return { tier: tier || 0, lv: 0, gear: null, vet: 0, rep: 0, pay: 1.3 };
    return { tier, lv: t.lv, gear: t.gear ? CAPTAIN_MERIT.gifts[key] || null : null, vet: t.vet, rep: t.rep, pay: t.pay };
  },
  // 카드·합류 알림에 쓰는 보상 한 줄 (없으면 '')
  captainMeritText(key) {
    const M = this.captainMerit(key), out = [];
    if (M.lv) out.push(`Lv+${M.lv}`);
    if (M.gear) out.push(`「${M.gear.name}」`);
    if (M.vet) out.push(`숙련 ${CLASSES[CAPTAIN_CLASSES[key].style].name} ${M.vet}명`);
    if (M.rep) out.push(`명성 +${Math.round(M.rep * this.repMul())}`);   // rule 8 판: 받는 값(addRep)과 같게
    return out.join(', ');
  },

  // 대장 영입 의뢰인데 그 대장이 더는 이 장을 쫓고 있지 않다 (맞수 합류로 떠남·합류함·장이 바뀜) — Q58:
  // 출격 중에 떠난 대장의 의뢰가 패배 귀환 뒤 다시 걸리던 문제. 게시판·불러오기에서 내리고, 출격·재게시를 막는다
  capStale(c) {
    if (!c || !c.capStory) return false;
    const cs = this.state.captains[c.capStory.key];
    return !cs || cs.status === 'lost' || cs.status === 'joined' || (cs.status === 'pursuing' && cs.ch !== c.capStory.ch);
  },
  // 맞수가 먼저 합류해 이 대장이 떠난다 (동시 영입 불가)
  apartLeave(key, by) {
    const s = this.state, cs = s.captains[key], C = CAPTAINS[key];
    if (cs.status === 'pursuing') this.capFreed();   // 영입 자리가 빈 날 (기다리던 대장은 다음 날)
    cs.status = 'lost';
    delete cs.wait;
    cs.why = `${CAPTAINS[by].name}${josa(CAPTAINS[by].name, '과', '와')} 동시 영입 불가`;
    delete cs.was;
    s.contracts = s.contracts.filter((c) => !(c.capStory && c.capStory.key === key));
    this.log(`${C.title} ${C.name}${josa(C.name, '은', '는')} ${CAPTAINS[by].title} ${CAPTAINS[by].name}${josa(CAPTAINS[by].name, '이', '가')} 있는 길드에 들어오지 않겠다며 떠났습니다.`, 'bad');
  },

  // note: 합류 일지 끝에 붙는 글 (스카우팅 판 영입 시험 — 「(마지막 시험 통과 — 그날 합류)」). 다른 길은 '' 그대로
  captainJoin(key, before = [], r = Math.random, note = '') {
    if (this.oathBlocksCaptain(key)) return this.blockOathCaptains();
    const s = this.state, C = CAPTAINS[key], cs = s.captains[key], M = this.captainMerit(key);
    const by = this.apartBlocker(key);
    if (by) return this.apartLeave(key, by);
    const ph = this.captainPhase(key);
    const base = Math.max(ph ? ph.level : 2, this.rankIndex() * 2 + 2);
    // 보상 레벨은 각성(L20)을 넘기지 않는다: 원래 20 미만이면 19 에서 자름 (원래 20 이상이면 그대로)
    const level = M.lv ? (base >= 20 ? base : Math.min(base + M.lv, 19)) : base;
    const m = this.makeNamedCaptain(key, level, r);
    cs.status = 'joined';
    this.winRace('cap',key);
    delete cs.wait;
    this.capFreed();   // 합류 대화가 뜨는 날: 기다리던 대장은 다음 날 찾아온다 (영입 자리)
    this.enlist(m);
    const gains = [];
    if (M.gear) { const it = this.makeUniqueItem(M.gear); s.inventory.push(it); gains.push(`이름 있는 장비 「${it.name}」`); }
    for (let i = 0; i < M.vet; i++) {
      const cls = CAPTAIN_CLASSES[key].style;
      if (this.bedsUsed() >= this.capacity()) {
        const g = this.unitHireCost(cls, true);
        s.gold += g; gains.push(`여관이 가득해 숙련병 대신 금화 +${g}`);
      } else {
        const nat = s.unitRule ? this.rollUnitNature(s.nextId) : null;
        const u = this.makeVeteran(cls, this.veteranLevel(), r, nat);   // 새 규칙 판: 10 넘는 숙련병은 승급된 채로 (lateCaps.vet)
        u.meritVet = 1;   // 영입 과제 「상급 이상 대원」 셈에서 뺀다 (plan §20 안 A)
        this.enlist(u); gains.push(`숙련 ${CLASSES[cls].name} ${u.name}(Lv.${u.level})`);
      }
    }
    if (M.rep) gains.push(`명성 +${this.addRep(M.rep)}`);
    this.log(`용병대장 ${C.title} ${m.name}(${this.className(m)}, Lv.${m.level})${josa(m.name, '이', '가')} 길드에 합류했습니다! 용병단을 맡기세요.${gains.length ? ` (합류 보상: ${gains.join(', ')})` : ''}${note ? ` ${note}` : ''}`, 'good');
    s.pendingReports.push({ special: 'dialog', captain: key, capJoin: 1, title: `${C.title} ${C.name} 합류`, lines: [...before, ...C.join],   // capJoin: 마지막 줄에 「용병단에서 배속 ▶」 (js/ui.js)
      foot: `예비 인원으로 대기합니다. 대장 자리가 빈 용병단에 배속하거나, 용병단을 새로 창설하세요.${gains.length ? ` 합류 보상 — ${gains.join(', ')}.` : ''}` });
  },
  // ───────── 스카우팅 판 대장 영입 이벤트 (docs/plans/2026-12-07_scouting_recruit.md §6.4.1, 주인 12-07 답 3) ─────────
  // 과제 달성(pursuing) → capEvent.first 일 뒤 1장 이야기 → gap 일마다 다음 장 → 마지막 장 + 합류. 출격·보수·명성 없음.
  // 상태 (s.captains[key], 스카우팅 판만): pAt = pursuing 이 된 날, evAt = 다음 이야기 날, hold = 맞수 대기로 멈춘 날 (「이 대장을 맞이하기」), jAt = 합류한 날
  // 「속삭임 끊기」('foe' 대장·c.tbRecruit 의뢰)는 대상이 아니다 — 보통 의뢰 전투 그대로 (주인 덧붙임 답 4). 세계 난수 0번 (합류 굴림은 소금 0x6a6f69)
  capEventOn() { return !!(this.state && this.state.scoutRule && SCOUT_RULES.capEvent.on); },
  // 「두 번째」처럼 마지막 장 서수 (장 수를 코드에 박지 않음)
  capEventNth(key) {
    const n = ((CAPTAINS[key] && CAPTAINS[key].chapters) || []).length;
    return n <= 1 ? '첫' : n <= 4 ? `${['', '첫', '두', '세', '네'][n]} 번째` : `${n}번째`;
  },
  // 이 대장의 capStory 영입 의뢰가 게시판에 있거나 출격 중 (옛 스카우팅 저장 — 그 장은 의뢰로 끝낸다)
  capStoryOut(key) {
    const s = this.state;
    return s.contracts.some((c) => c.capStory && c.capStory.key === key) || s.missions.some((mi) => mi.contract.capStory && mi.contract.capStory.key === key);
  },
  // 다리 줄 (§6.4.1 ④): 장에 bridge 칸이 있으면 그것 (P3 로어 일감), 없으면 장 종류에 맞춘 공통 줄 한 줄 — 출격 없이 길드가 사람과 물자를 보태 그 일을 끝낸 이야기
  capBridgeLine(key, i) {
    const C = CAPTAINS[key], ch = C.chapters[i];
    if (ch.bridge) return Array.isArray(ch.bridge) ? ch.bridge : [null, ch.bridge];
    const t = `「${ch.title}」`, tj = `${t}${josa(ch.title, '을', '를')}`, nm = C.name, ni = `${nm}${josa(nm, '이', '가')}`, e = ch.enemy;
    const eo = e ? `${e}${josa(e, '을', '를')}` : '';
    const text = {
      hunt: `${t} — 길드가 길잡이와 일손, 보급을 대 주었고, ${ni} 앞장서서 ${e ? `${eo} 쓰러뜨렸습니다` : '사냥을 끝냈습니다'}.`,
      escort: `${t} — 길드가 호위 인원과 짐수레를 보태 주었고, ${ni} ${e ? `${e}의 습격을 물리치며 ` : ''}일행을 무사히 이끌었습니다.`,
      defense: `${t} — 길드가 사람과 물자를 보내 방비를 거들었고, ${ni} ${e ? `${e}의 공세를 ` : ''}끝까지 버텨 냈습니다.`,
      magic: `${t} — 길드가 조사 인원과 촉매, 옛 문헌을 구해 보태 주었고, ${ni} ${e ? `${eo} 물리치고 ` : ''}뒤틀린 마력을 바로잡았습니다.`,
      explore: `${t} — 길드가 길잡이와 밧줄, 등불을 챙겨 보내 주었고, ${ni} ${e ? `${eo} 따돌리며 ` : ''}깊은 곳까지 들어갔다 무사히 돌아왔습니다.`,
    }[ch.type];
    return [null, text || `길드가 사람과 물자를 보태 ${tj} 매듭지었습니다.`];
  },
  // 하루 한 번 (checkCaptains 의 영입 의뢰 고리 자리, 'pursuing' 대장마다)
  capEventStep(key, cs) {
    const s = this.state, C = CAPTAINS[key], E = SCOUT_RULES.capEvent, n = (C.chapters || []).length;
    if (this.capStoryOut(key)) return;   // 옛 스카우팅 저장: 올라와 있던 영입 의뢰는 그 장만 의뢰로 (completeCaptainChapter), 다음 장부터 이벤트
    if (cs.evAt == null) cs.evAt = s.day + E.first;
    if (s.day < cs.evAt) return;
    if (cs.ch < n - 1) {
      const ch = C.chapters[cs.ch];
      s.pendingReports.push({ special: 'dialog', captain: key, title: ch.title, kicker: `${C.title} ${C.name} — 영입 이야기 ${cs.ch + 1}/${n}`, lines: [...ch.before, this.capBridgeLine(key, cs.ch), ...ch.after],
        foot: `${C.name} 영입 이야기 ${cs.ch + 1}/${n} — ${E.gap}일 뒤 다음 이야기` });
      this.log(`${C.name}의 영입 이야기 「${ch.title}」 (${cs.ch + 1}/${n})`, 'event');
      cs.ch++;
      cs.evAt = s.day + E.gap;
      return;
    }
    // 마지막 장: 맞수(갈림길) 가운데 영입 이야기 중인 대장이 있으면 둘 다 멈추고 플레이어가 한 명을 맞이한다
    const wait = this.capEventRivals(key);
    if (wait.length) {
      // 한 갈림길에 알림 한 번: 맞수가 먼저 멈춰 알렸으면 이 대장은 조용히 멈춘다 (같은 날 둘이 마지막 장에 닿을 때 대화가 두 번 뜨던 것)
      if (!cs.hold && wait.some((k) => s.captains[k].hold)) cs.hold = s.day;
      if (!cs.hold) {
        cs.hold = s.day;
        const names = this.apartText(wait);
        this.log(`갈림길: ${C.title} ${C.name}${josa(C.name, '과', '와')} ${names} 가운데 한 명만 맞이할 수 있습니다. 접수대 탭에서 「이 대장을 맞이하기」를 누르세요.`, 'event');
        s.pendingReports.push({ special: 'dialog', captain: key, title: `갈림길 — ${C.name} · ${names}`, fork: [key, ...wait],
          lines: [[null, `${C.name}${josa(C.name, '은', '는')} 마지막 이야기를 앞두고 있지만, ${names}${josa(names, '과', '와')} 한 길드에 설 생각은 없다고 합니다.`],
            [null, '길드가 누구를 맞이할지 정해야 합니다. 맞이하지 않은 쪽은 떠납니다.']],
          foot: `여기서 고르거나, 나중에 접수대 탭 맨 위에서 「이 대장을 맞이하기」 (금화 없음). 정할 때까지 ${C.name}${josa(C.name, '은', '는')} 기다립니다.` });
      }
      return;
    }
    this.capEventJoin(key, true);
  },
  // 영입 이야기 중인 맞수 (갈림길 apartRivals 가운데 'pursuing')
  capEventRivals(key) {
    const caps = this.state.captains || {};
    return this.apartRivals(key).filter((k) => caps[k] && caps[k].status === 'pursuing');
  },
  // 영입 시험의 화면 안내만: 카드에 함께 있는 대장이 아니라 지금 떠날 맞수 전원.
  capTrialDepartureText(key) {
    const name = CAPTAINS[key].name, names = this.apartText([...this.capEventRivals(key), ...this.capQueuedRivals(key)]);   // 차례를 기다리는 맞수도 떠난다 (영입 자리)
    return names ? `${name}${josa(name, '을', '를')} 맞이하면 ${names}${josa(names, '은', '는')} 떠납니다.` : '';
  },
  // 맞수 대기로 멈춘 대장 (「이 대장을 맞이하기」 단추가 뜨는 대장)
  capEventHeld() {
    const caps = this.state.captains || {};
    return Object.keys(caps).filter((k) => caps[k].status === 'pursuing' && caps[k].hold);
  },
  // 다음 이야기까지 남은 날 (영입 이야기 중이 아니거나 멈췄으면 null)
  capEventLeft(key) {
    const cs = this.state.captains[key];
    if (!this.capEventOn() || this.capTrialOn() || !cs || cs.status !== 'pursuing' || cs.hold || cs.evAt == null) return null;
    return Math.max(0, cs.evAt - this.state.day);
  },
  // 합류 (마지막 장 + 합류 대화). auto: capEventStep 이 부름 / 아니면 「이 대장을 맞이하기」 단추 — 멈춘(hold) 대장만.
  // 합류 굴림 r = 소금 (0x6a6f69, 대장 번호) — 같은 저장·같은 날이면 화면·순서와 무관하게 같은 대장. 맞수는 다음 checkCaptains 의 떠남 고리가 보낸다
  capEventJoin(key, auto) {
    const s = this.state, cs = s.captains && s.captains[key], C = CAPTAINS[key];
    if (!this.capEventOn() || !cs || cs.status !== 'pursuing') return false;
    if (!auto && !cs.hold) return false;
    const i = Math.min(cs.ch, C.chapters.length - 1), ch = C.chapters[i], trial = this.capTrialOn();
    // 영입 시험 (§6.4.2): 마지막으로 센 의뢰의 결과 줄 + 마지막 장 뒤 대사. 「출격 없이」 다리 줄(capBridgeLine)은 쓰지 않는다
    const lines = !ch ? [] : trial ? [...(cs.tRes ? this.capTrialLines(key, i) : []), ...this.capTrialAfter(ch)] : [...ch.before, this.capBridgeLine(key, i), ...ch.after];
    const note = !trial ? '' : !auto ? '(마지막 시험 통과 — 맞이함)' : cs.hold ? '(마지막 시험 통과 — 맞수가 떠나 합류)' : cs.tClr === s.day ? '(마지막 시험 통과 — 그날 합류)' : '(마지막 시험 통과)';
    delete cs.hold;
    delete cs.evAt;
    cs.ch = C.chapters.length;
    const r = Stats.rng(Stats.mix(s.unitSalt || 1, 0x6a6f69, Object.keys(CAPTAINS).indexOf(key)));
    this.captainJoin(key, lines, r, note);
    if (cs.status === 'joined') cs.jAt = s.day;   // 합류한 날 (측정용 — 전사하면 status 는 'lost' 가 된다)
    if (!auto) {
      // 단추로 맞이함: 맞수를 바로 떠나보낸다 (다음 날 checkCaptains 를 기다리지 않게 — 같은 떠남 고리)
      Object.entries(s.captains).forEach(([k, c]) => { if (c.status === 'pursuing') { const by = this.apartBlocker(k); if (by) this.apartLeave(k, by); } });
      this.capQueuePrune();   // 차례를 기다리던 맞수도 그 순간 떠난다 (영입 자리)
      // 영입 시험: 맞수가 모두 떠나 기다릴 것이 없어진 멈춘 대장은 그 순간 합류 (「클리어 즉시 영입」 — 다음 날 checkCaptains 를 기다리지 않음)
      if (trial) this.capTrialFreed();
      this.saveManagement();
    }
    return s.captains[key].status === 'joined';
  },
  // 봇 (난수 없음, §6.4.1): 멈춘 대장 가운데 맞수 무리에서 먼저 pursuing 이 된 쪽 (같으면 키 순서). 그쪽이 아직 멈추지 않았으면 기다림 → null
  // 영입 시험 (§6.4.2): 멈춘 대장 가운데 마지막 시험을 먼저 통과한(tClr) 쪽 → pAt → 키 순서, 바로 맞이한다 (안 멈춘 맞수를 기다리지 않음)
  capEventBotPick() {
    const caps = this.state.captains || {};
    if (this.capTrialOn()) {
      const held = this.capEventHeld().sort((a, b) => ((caps[a].tClr ?? caps[a].hold) - (caps[b].tClr ?? caps[b].hold)) || ((caps[a].pAt || 0) - (caps[b].pAt || 0)) || (a < b ? -1 : a > b ? 1 : 0));
      return held[0] || null;
    }
    const first = (ks) => ks.slice().sort((a, b) => ((caps[a].pAt || 0) - (caps[b].pAt || 0)) || (a < b ? -1 : a > b ? 1 : 0))[0];
    for (const k of this.capEventHeld().sort()) {
      const best = first([k, ...this.capEventRivals(k)]);
      if (best === k) return k;
      if (caps[best] && caps[best].hold) return best;
    }
    return null;
  },

  // ───────── 스카우팅 판 대장 영입 시험 (docs/plans/2026-12-07_scouting_recruit.md §6.4.2, 주인 12-08 「과제, 혹은 시험 느낌으로. 클리어 즉시 영입.」) ─────────
  // 과제 달성 → 방문 (pursuing, 시험 1) → 장마다 보통 의뢰 승리로 시험 통과 → 마지막 시험(길드 기준 ★ 이상 승리 — test.noDown 을 켜면 한 명도 쓰러지지 않고)을 통과한 날 합류.
  // 셈은 resolveMission (capTrialWin — 세기만), 대화·단계 넘김·합류는 같은 날 checkCaptains (capTrialDaily). 기한·떠남 없음, 새 보상·새 의뢰 없음, 세계 난수 0번.
  // 상태 (s.captains[key], 스카우팅 판만): tAt 단계 시작일 · tp 이 단계 셈 · tDone need 채운 날 · tClr 마지막 시험 통과일 · tRes {title, province} 마지막으로 센 의뢰 ·
  //   tRn 넓힘 알림 낸 장 · tf 마지막 시험 실패 수 (tfD 그 가운데 전사) · tW/tRx/tRxS 측정 (센 승리·넓힘으로 센 승리·넓힘으로 끝난 단계) · tH 갈림길에서 멈춘 날 (측정) · feePaid 입단 준비금
  capTrialOn() { return this.capEventOn() && SCOUT_RULES.capEvent.mode !== 'story'; },
  // 보통 의뢰: 이야기·보스·원정·결전·사천왕·재앙·영웅 갈래·「속삭임 끊기」·영입 의뢰·후원 작전이 아닌 의뢰 (구호·명소·지원·가까운 의뢰 카드는 셈)
  capTrialPlain(c) {
    return !!c && !(c.story || c.boss || c.campaign || c.final || c.kings || c.scourge || c.tbHero != null || c.tbLead || c.tbRecruit || c.capStory || c.sponsored);
  },
  // 지금 단계: i 장 번호 · n 장 수 · ch 장 · last 마지막 시험 · need 승리 수 · relaxed 넓혀졌나 · left 넓힘까지 남은 날 (null = 안 넓힘) · region·type 「맞음」 ·
  // star 마지막 시험의 길드 기준 ★ (지금 값, 아니면 null) · noDown 마지막 시험이 「한 명도 쓰러지지 않고」를 보나 (test.noDown 손잡이, 기본 끔) · fee 입단 준비금
  capTrialSpec(key) {
    const s = this.state, cs = s.captains[key], C = CAPTAINS[key], E = SCOUT_RULES.capEvent, n = (C.chapters || []).length;
    if (!cs || !n) return null;
    const i = Math.min(cs.ch || 0, n - 1), ch = C.chapters[i], last = i >= n - 1;
    const ph = this.captainPhase(key), need = (E.need && (E.need[ph ? ph.key : 'mid1'] || E.need.mid1)) || [1, 1];
    const tAt = cs.tAt != null ? cs.tAt : s.day;
    const relaxed = E.relax != null && s.day - tAt >= E.relax;
    const t = ch.trial || {};
    return { i, n, ch, last, need: last ? need[1] : need[0], tp: cs.tp || 0, relaxed, left: E.relax == null ? null : Math.max(0, tAt + E.relax - s.day),
      region: t.region || (PROVINCES[ch.province] && PROVINCES[ch.province].region) || null, type: t.type || ch.type, province: ch.province,
      star: last ? this.boldStar() + ((E.test && E.test.star) || 0) : null, noDown: !!(last && E.test && E.test.noDown), fee: this.capTrialFee(key) };
  },
  // 「맞음」 (relax 전): match 손잡이 — 기본 장 지역(둘 다 있을 때만) 또는 유형
  capTrialMatch(sp, c) {
    const m = SCOUT_RULES.capEvent.match || 'regionOrType';
    if (m === 'any') return true;
    const rg = PROVINCES[c.province] && PROVINCES[c.province].region;
    const reg = !!(sp.region && rg && rg === sp.region), typ = c.type === sp.type;
    if (m === 'region') return reg;
    if (m === 'type') return typ;
    if (m === 'regionTypeOwner') return reg || typ || (!!sp.province && c.issuer === this.owner(sp.province));
    return reg || typ;
  },
  // 이 출격이 지금 단계 시험에 맞는가: 0 아님 · 1 맞음 · 2 넓힘으로 맞음. 마지막 시험은 ★ (출격 때 굳힌 기준 + test.star) 도 본다 (쓰러진 단원은 capTrialWin)
  capTrialFits(key, cs, c, refStar, startDay, day) {
    const E = SCOUT_RULES.capEvent;
    if (!cs || cs.status !== 'pursuing' || cs.hold || cs.tAt == null || cs.tDone != null || cs.tClr != null) return 0;
    if (!this.capTrialPlain(c) || startDay == null || startDay < cs.tAt) return 0;
    const sp = this.capTrialSpec(key);
    if (!sp || (cs.ch || 0) >= sp.n) return 0;
    if (sp.last && !(c.level >= refStar + ((E.test && E.test.star) || 0))) return 0;
    if (this.capTrialMatch(sp, c)) return 1;
    return E.relax != null && day - cs.tAt >= E.relax ? 2 : 0;
  },
  // 셈 대상 대장 (키 순서): 영입 시험 중 · 멈추지 않음 · 단계가 열려 있음 · 장이 있음 · 옛 capStory 의뢰가 없음
  capTrialKeys() {
    const caps = this.state.captains || {};
    return Object.keys(caps).filter((k) => { const cs = caps[k]; return cs.status === 'pursuing' && !cs.hold && cs.tAt != null && cs.tDone == null && cs.tClr == null
      && ((CAPTAINS[k] && CAPTAINS[k].chapters) || []).length > (cs.ch || 0) && !this.capStoryOut(k); });
  },
  // resolveMission 이 trackMission 바로 뒤에 부른다 — 세기만 한다 (대화·단계 넘김·합류는 같은 날 checkCaptains 의 capTrialDaily)
  // downs: 그 출격에서 쓰러진 직속 단원 수 (전투 모드 fate 1 · 굴림 판정은 다치거나 전사한 단원 — 전사도 포함)
  capTrialWin(mission, won, downs) {
    const s = this.state, E = SCOUT_RULES.capEvent, c = mission.contract;
    if (!this.capTrialOn() || !this.capTrialPlain(c)) return;
    const refStar = mission.refStar != null ? mission.refStar : this.boldStar();
    let hits = this.capTrialKeys().map((k) => [k, this.capTrialFits(k, s.captains[k], c, refStar, mission.startDay, s.day)]).filter(([, f]) => f);
    if (!E.share && hits.length > 1) {
      const caps = s.captains;
      hits = [hits.slice().sort(([a], [b]) => ((caps[a].pAt || 0) - (caps[b].pAt || 0)) || (a < b ? -1 : a > b ? 1 : 0))[0]];
    }
    hits.forEach(([k, f]) => {
      const cs = s.captains[k], sp = this.capTrialSpec(k), C = CAPTAINS[k];
      if (sp.last && (!won || (sp.noDown && downs > 0))) {
        // 마지막 시험 실패: 진척·넓힘 시계 그대로, 다음 출격에서 다시. 까닭 (패배 / 이겼지만 쓰러진 단원) 을 적는다
        cs.tf = (cs.tf || 0) + 1;
        if (won) cs.tfD = (cs.tfD || 0) + 1;
        const why = won ? `이겼지만 ${downs}명이 쓰러짐` : '패배';
        this.log(`${C.name}${josa(C.name, '이', '가')} 고개를 저었습니다 — 마지막 시험 「${sp.ch.title}」${josa(sp.ch.title, '은', '는')} 그대로입니다 (${why} · 실패 ${cs.tf}번, 다음 출격에서 다시).${C.trialFail ? ` ${C.name}: 「${C.trialFail}」` : ''}`, 'bad');
        return;
      }
      if (!won) return;   // 시험 1 은 진 출격을 무시한다
      cs.tp = (cs.tp || 0) + 1;
      cs.tW = (cs.tW || 0) + 1;
      if (f === 2) cs.tRx = (cs.tRx || 0) + 1;
      cs.tRes = { title: c.title, province: c.province };
      if (cs.tp >= sp.need) { cs.tDone = s.day; if (f === 2) cs.tRxS = (cs.tRxS || 0) + 1; }
    });
  },
  // 게시판·봇: 지금 이 의뢰를 보내 이기면 셀 대장들 [{ key, last, relaxOnly }] (★ 는 지금 길드 기준 — 출격 때 굳히는 값과 같음). relaxOnly: 넓힌 시험 1 (모든 보통 카드가 맞음 — 칩 없음,
  // 「맞음」 카드도: 넓힌 뒤 몇 장에만 칩이 붙으면 그 카드만 센다고 읽힌다)
  capTrialHit(c) {
    const s = this.state;
    if (!this.capTrialOn() || !this.capTrialPlain(c)) return [];
    const ref = this.boldStar();
    return this.capTrialKeys().map((k) => {
      const f = this.capTrialFits(k, s.captains[k], c, ref, s.day, s.day);
      if (!f) return null;
      const sp = this.capTrialSpec(k);
      return { key: k, last: sp.last, relaxOnly: !sp.last && sp.relaxed };
    }).filter(Boolean);
  },
  // 화면 글만 (Q66, 읽기만 — 시뮬·봇은 부르지 않음): 오늘 보내 days 일 뒤(귀환일 ret) 돌아오면 넓힘으로 새로 셀 대장 [{ key, last, at 넓히는 날, ret }].
  // capTrialWin 과 같은 capTrialFits 를 귀환일로 묻는다 — 지금은 안 맞고(넓힘 전) 넓히는 날이 오늘 뒤 ~ 귀환일인 시험만 (이미 넓힌 시험 1 의 relaxOnly 소음은 넣지 않음).
  // 그사이 그 시험이 다른 출격으로 넘어가면 (tAt 이 바뀜) 셈에서 빠지므로 「예정」
  capTrialHitAtReturn(c, days) {
    const s = this.state, E = SCOUT_RULES.capEvent;
    if (!this.capTrialOn() || !this.capTrialPlain(c) || E.relax == null || !(days > 0)) return [];
    const ref = this.boldStar(), ret = this.tripDate(days).returnDay;
    return this.capTrialKeys().map((k) => {
      const cs = s.captains[k];
      if (this.capTrialFits(k, cs, c, ref, s.day, s.day) || this.capTrialFits(k, cs, c, ref, s.day, ret) !== 2) return null;
      return { key: k, last: this.capTrialSpec(k).last, at: cs.tAt + E.relax, ret };
    }).filter(Boolean);
  },
  // 화면 글만 (Q66, 읽기만): 마지막 시험을 통과하면 — 'join' 그날 합류 · 'fee' 입단 준비금을 내면 합류 · 'fork' 맞수가 영입 시험 중이라 갈림길 (capTrialClear) · 'feeFork' 둘 다
  capTrialPassWay(key) {
    const cs = this.state.captains[key], fee = this.capTrialFee(key) > 0 && !(cs && cs.feePaid), fork = this.capEventRivals(key).length > 0 || this.capQueuedRivals(key).length > 0;
    return fee ? (fork ? 'feeFork' : 'fee') : fork ? 'fork' : 'join';
  },
  capTrialFee(key) {
    const E = SCOUT_RULES.capEvent, ph = this.captainPhase(key);
    return (E.fee && (E.fee[ph ? ph.key : 'mid1'] ?? E.fee.mid1)) || 0;
  },
  // 요구 글 조각: 「왕관령 의뢰나 토벌 의뢰」 (넓힌 뒤 「어느 보통 의뢰든」 — L10 T1: 넓혀도 capTrialPlain 이 아닌 특별 의뢰는 세지 않는다)
  capTrialWhat(sp, or = '나') {
    const m = SCOUT_RULES.capEvent.match || 'regionOrType';
    if (m === 'any' || sp.relaxed) return '어느 보통 의뢰든';
    const reg = sp.region ? `${this.lmRegionName(sp.region)} 의뢰` : null, typ = QUEST_TYPES[sp.type] ? `${QUEST_TYPES[sp.type].name} 의뢰${this.capTrialTypeNot(sp.type)}` : null;
    const own = m === 'regionTypeOwner' && sp.province && FACTIONS[this.owner(sp.province)] ? `${FACTIONS[this.owner(sp.province)].name} 의뢰` : null;
    const parts = (m === 'region' ? [reg] : m === 'type' ? [typ] : [reg, typ, own]).filter(Boolean);
    return parts.length ? parts.join(or === '또는' ? ' 또는 ' : `${or} `) : '어느 보통 의뢰든';   // L10 T1
  },
  // Q79: 종류는 카드의 종류 칸과 똑같아야 센다 (capTrialMatch: c.type === sp.type). 이름이 다른 종류의 이름 안에 든 종류(호위 ⊂ 사절 호위, 방어 ⊂ 방어전)는
  // 그 종류가 아님을 덧붙인다 — 「(사절 호위 제외)」. 없으면 ''
  capTrialTypeNot(type) {
    const T = QUEST_TYPES[type];
    if (!T) return '';
    const near = Object.keys(QUEST_TYPES).filter((k) => k !== type && QUEST_TYPES[k].name !== T.name && QUEST_TYPES[k].name.includes(T.name)).map((k) => QUEST_TYPES[k].name);
    return near.length ? `(${near.join('·')} 제외)` : '';
  },
  // 시험 이름: 「시험 1/2」 · 「마지막 시험 2/2」
  capTrialName(sp) { return `${sp.last ? '마지막 시험' : '시험'} ${sp.i + 1}/${sp.n}`; },
  // 대화 foot 의 요구 한 문장 (지금 단계)
  capTrialAsk(key) {
    const sp = this.capTrialSpec(key);
    if (!sp) return '';
    const what = this.capTrialWhat(sp), relaxed = what === '어느 보통 의뢰든';   // L10 T1
    if (!sp.last) return `${this.capTrialName(sp)} 「${sp.ch.title}」: ${what} ${sp.need}건을 이기고 돌아오세요 (오늘부터 보낸 출격만 셉니다).`;
    const nd = sp.noDown ? ', 한 명도 쓰러지지 않고' : '';
    return `${this.capTrialName(sp)} 「${sp.ch.title}」 — ${relaxed ? '어느 보통 의뢰든' : `${what}를`} 길드 기준 ★${sp.star} 이상으로${nd} ${sp.need}건 이기세요 (오늘부터 보낸 출격만 셉니다). ${this.capTrialPassAsk(key)}`;
  },
  // 마지막 시험 통과 뒤 한 문장 (capTrialPassWay — 맞수가 시험 중이면 그날 합류가 아니라 갈림길)
  capTrialPassAsk(key) {
    const way = this.capTrialPassWay(key), fee = way === 'fee' || way === 'feeFork';
    if (way === 'join') return '통과하는 날 바로 합류합니다.';
    if (way === 'fee') return '통과한 뒤 입단 준비금을 내면 바로 합류합니다.';
    return `${fee ? '통과한 뒤 입단 준비금을 내면' : '통과하면'} 갈림길에서 맞이할 대장을 고릅니다 — ${this.capTrialDepartureText(key)}`;
  },
  // 대장 카드의 한 줄 요구 (§10): 「왕관령 의뢰 또는 토벌 의뢰 · 시험을 낸 날부터 보낸 출격만 · 5일 뒤엔 어느 의뢰든」 /
  // 「발렌 공작령 또는 토벌 · 기준 ★5 이상 · 한 명도 쓰러지지 않고 · 시험을 낸 날부터 보낸 출격만 · 통과하는 날 합류」
  // UIB2 (Q123 #6): withDay 면 셈 시작일을 적는다 (「시험을 낸 12일차부터 보낸 출격만」 — capTrialHit 의 startDay ≥ cs.tAt 와 같은 날). 시작일이 없으면(cs.tAt 없음) 예전 글
  capTrialText(key, withDay) {
    const sp = this.capTrialSpec(key);
    if (!sp) return '';
    const E = SCOUT_RULES.capEvent, out = [], tAt = withDay ? this.state.captains[key].tAt : null;
    const from = tAt != null ? `시험을 낸 ${tAt}일차부터 보낸 출격만` : '시험을 낸 날부터 보낸 출격만';
    // Q67: 넓힘 = 지역·종류 제한이 풀림 (★ 기준은 그대로) — 넓힌 뒤 「어느 의뢰든」 뒤에 무엇이 풀렸는지 적는다 (match 'any' 는 처음부터 제한이 없다)
    // L10 T1: 넓혀도 보통 의뢰만 — 마지막 시험은 지역·종류만 풀리고 ★ 기준·특별 의뢰 제외는 그대로 (capTrialFits)
    const limits = (E.match || 'regionOrType') !== 'any', anyText = !(sp.relaxed && limits) ? '어느 보통 의뢰든'
      : sp.last ? '어느 보통 의뢰든(지역·종류만 풀림 · ★ 기준·특별 의뢰 제외는 그대로)' : '어느 보통 의뢰든(지역·종류 제한 풀림)';
    if (sp.last) {
      out.push(sp.relaxed ? anyText : this.capTrialWhat(sp, '또는').replace(/ 의뢰/g, ''));
      out.push(`기준 ★${sp.star} 이상`);
      if (sp.noDown) out.push('한 명도 쓰러지지 않고');
      out.push(from);
      if (!sp.relaxed && sp.left != null && limits) out.push(`${sp.left}일 뒤엔 지역·종류 제한 풀림(★ 기준은 그대로)`);   // Q67
      const way = this.capTrialPassWay(key);
      if (way !== 'join') out.push(way === 'fee' ? '통과 뒤 입단 준비금을 내면 합류' : way === 'fork' ? '통과하면 갈림길에서 고름' : '통과 뒤 입단 준비금을 내면 갈림길에서 고름');
      else if (!sp.relaxed) out.push('통과하는 날 합류');
    } else {
      out.push(sp.relaxed ? anyText : this.capTrialWhat(sp, '또는'));
      out.push(from);
      if (!sp.relaxed && sp.left != null) out.push(`${sp.left}일 뒤엔 어느 보통 의뢰든${limits ? '(지역·종류 제한 풀림)' : ''}`);   // L10 T1
    }
    return out.join(' · ');
  },
  // 결과 줄: 장에 trialLine 이 있으면 그것, 없으면 마지막으로 센 의뢰(tRes)로 만든 공통 한 줄
  capTrialLine(key, i) {
    const cs = this.state.captains[key], C = CAPTAINS[key], ch = C.chapters[i != null ? i : Math.min(cs.ch || 0, C.chapters.length - 1)];
    const r = cs.tRes || {}, pv = PROVINCES[r.province], nm = C.name;
    // 대장별 통과 첫 줄 (L1, 주인 통과 12-08): 자리표 {의뢰} 이긴 의뢰 제목 · {지방} 그 의뢰 지방 · {guild} 길드 이름 (뒤에 조사를 붙이지 않게 썼다)
    if (ch && ch.trialLine) {
      const fill = (t) => t.replace(/\{의뢰\}/g, r.title || ch.title || '').replace(/\{지방\}/g, (pv || PROVINCES[ch.province] || {}).name || '')
        .replace(/\{guild\}/g, this.state.guildName || '');
      const [who, t] = Array.isArray(ch.trialLine) ? ch.trialLine : [null, ch.trialLine];
      return [who, fill(t)];
    }
    return [null, `「${r.title || (ch && ch.title) || ''}」${pv ? `(${pv.name})` : ''}에서 돌아온 용병단을 ${nm}${josa(nm, '이', '가')} 말없이 훑어보고는 고개를 끄덕였습니다.`];
  },
  // L4: 시험 판 장 뒤 대사 — 장에 trialAfter 가 있으면 그것, 없으면 이야기 판 after (after 는 이야기 의뢰 결과를 말할 수 있어서, 아무 보통 의뢰로 통과하는 시험 판엔 따로 둔다)
  capTrialAfter(ch) { return (ch && (ch.trialAfter || ch.after)) || []; },
  // 통과 대화 첫머리 (Q62 12-08): 대장 줄(trialLine)이 이긴 의뢰를 부르지 않으면({의뢰}·{지방} 없음) 그 앞에 실제 의뢰·지방을 짚는 서술 한 줄
  capTrialLines(key, i) {
    const cs = this.state.captains[key], C = CAPTAINS[key], ch = C.chapters[i != null ? i : Math.min(cs.ch || 0, C.chapters.length - 1)];
    const line = this.capTrialLine(key, i), r = cs.tRes || {};
    if (!ch || !ch.trialLine || !r.title) return [line];
    const raw = Array.isArray(ch.trialLine) ? ch.trialLine[1] : ch.trialLine;
    if (/\{(의뢰|지방)\}/.test(raw)) return [line];
    const pv = PROVINCES[r.province];
    return [[null, `용병단이 「${r.title}」${pv ? `(${pv.name})` : ''}에서 돌아왔습니다.`], line];
  },
  // 방문 (checkCaptains — 과제 달성): pAt = tAt = 오늘, 시험 1 을 낸다
  capTrialVisit(key, cs, chName) {
    if (this.oathBlocksCaptain(key)) return this.blockOathCaptains();
    const s = this.state, C = CAPTAINS[key], nm = C.name, n = (C.chapters || []).length;
    cs.status = 'pursuing';
    cs.pAt = s.day; cs.tAt = s.day; cs.ch = 0; cs.tp = 0;
    delete cs.evAt;
    if (!n) return;   // 장 없는 대장 (지금 없음): 다음 capTrialDaily 가 합류 경로로
    const sp = this.capTrialSpec(key), ch0 = C.chapters[0];
    this.log(`영입 과제 「${chName}」 달성! ${C.title} ${nm}${josa(nm, '이', '가')} 길드를 찾아와 영입 시험을 냈습니다 — 「${ch0.title}」 (1/${n}).`, 'good');
    s.pendingReports.push({ special: 'dialog', captain: key, title: `${C.title} ${nm}`, kicker: `영입 ${this.capTrialName(sp)} — ${ch0.title}`, lines: [...C.intro, ...(ch0.before || [])],
      foot: `영입 과제 「${chName}」 달성 — ${nm}${josa(nm, '이', '가')} 시험을 냅니다. ${this.capTrialAsk(key)}${sp.last ? '' : this.capTrialPassWay(key) === 'join' ? ' 마지막 시험을 통과한 날 바로 합류합니다.' : ` 마지막 시험을 ${this.capTrialPassAsk(key)}`}` });
  },
  // 하루 한 번 (checkCaptains 의 'pursuing' 고리 — 스카우팅 판 trial). 옛 저장 이전 → 통과한 시험 넘김 → 마지막 시험 통과면 그날 합류 (맞수가 시험 중이면 멈춤·갈림길) → 넓힘 알림
  capTrialDaily(key, cs) {
    if (!CAPTAINS[key]) return;   // Q115: 자료에 없는 대장 키
    const s = this.state, C = CAPTAINS[key], n = (C.chapters || []).length, nm = C.name;
    if (this.capStoryOut(key)) return;   // 옛 저장: 올라와 있던 영입 의뢰는 그 장만 의뢰로 (completeCaptainChapter)
    // 옛 저장 이전 (§9)
    if (cs.hold && cs.tClr == null) { cs.tClr = cs.hold; cs.tH = cs.hold; }   // 옛 마지막 장 갈림길
    if ((cs.ch || 0) >= n && cs.tClr == null) cs.tClr = s.day;   // 장을 다 들은 pursuing (비정상) — 합류 경로로
    if (cs.tAt == null) {
      cs.tAt = s.day; cs.tp = 0;
      if (cs.pAt == null) cs.pAt = s.day;
      if (cs.tClr == null) this.log(`${nm}의 영입 이야기가 영입 시험으로 바뀌었습니다 — 「${C.chapters[cs.ch || 0].title}」부터.`, 'event');
    }
    delete cs.evAt;
    if (!cs.hold) {
      if (cs.tDone != null && cs.tClr == null) {
        const sp = this.capTrialSpec(key), ch = sp.ch;
        if (!sp.last) {
          // 시험 통과 → 다음 시험 (단계는 하루에 하나만: 새 단계 tAt = 오늘)
          const head = this.capTrialLines(key, sp.i);
          cs.ch = sp.i + 1; cs.tp = 0; cs.tAt = s.day;
          delete cs.tDone; delete cs.tRn;
          const next = C.chapters[cs.ch];
          this.log(`${nm}의 영입 시험 「${ch.title}」 통과 (${sp.i + 1}/${n}).`, 'good');
          s.pendingReports.push({ special: 'dialog', captain: key, title: ch.title, kicker: `${C.title} ${nm} — ${this.capTrialName(sp)} 통과`,
            lines: [...head, ...this.capTrialAfter(ch), ...(next.before || [])], foot: this.capTrialAsk(key) });
          return;
        }
        // 마지막 시험 통과: 입단 준비금이 없거나 냈으면 통과한 날
        if (!sp.fee || cs.feePaid) cs.tClr = s.day;
      }
      if (cs.tClr == null) {
        // 넓힘 알림 (단계가 열린 지 relax 일, 장마다 한 번)
        const E = SCOUT_RULES.capEvent;
        if (cs.tDone == null && E.relax != null && E.match !== 'any' && s.day - cs.tAt >= E.relax && cs.tRn !== cs.ch) {
          const sp = this.capTrialSpec(key);
          cs.tRn = cs.ch;
          // 서술 + 대장 한마디 (L1 trialRelax — 대장 말투 그대로, 주인 통과 12-08)
          const rule = sp.last ? `기준 ★ 이상으로${sp.noDown ? ', 한 명도 쓰러지지 않고' : ''} 이기면` : '이기면';
          // Q67: 넓힘이 무엇을 바꾸나 — 지역·종류 제한만 풀린다 (capTrialFits: capTrialMatch 를 건너뛸 뿐, 마지막 시험의 ★·쓰러짐 조건은 그대로)
          // L10 T1: 「어느 보통 의뢰든」 — 넓혀도 특별 의뢰(capTrialPlain 밖)는 세지 않는다
          this.log(`${nm}${josa(nm, '이', '가')} 시험 「${sp.ch.title}」${josa(sp.ch.title, '을', '를')} 넓혔습니다 — 지역·종류 제한이 풀렸습니다${sp.last ? ' (★ 기준·특별 의뢰 제외는 그대로)' : ''}. 이제 어느 보통 의뢰든 ${rule} 셉니다.${CAPTAINS[key].trialRelax ? ` ${nm}: 「${CAPTAINS[key].trialRelax}」` : ''}`, 'event');
        }
        return;
      }
    }
    this.capTrialClear(key, cs);
  },
  // 마지막 시험 통과(tClr): 맞수가 영입 시험 중이 아니면 바로 합류, 아니면 멈춰 갈림길 (멈춘 대장만 고를 수 있음)
  capTrialClear(key, cs) {
    const s = this.state, C = CAPTAINS[key], nm = C.name;
    const wait = this.capEventRivals(key), queued = wait.length ? [] : this.capQueuedRivals(key);
    if (!wait.length && !queued.length) return this.capEventJoin(key, true);
    if (cs.hold) return false;
    cs.hold = s.day; cs.tH = s.day;   // tH: 멈췄던 날 (측정 — hold 는 합류 때 지운다)
    if (!wait.length) {
      // 영입 자리 (주인 12-08): 맞수가 차례를 기다린다 → 이 대장을 맞이하기 (맞수는 떠남) / 이 대장을 보내고 맞수의 시험 받기 (capTrialPass)
      const qn = this.apartText(queued);
      this.log(`갈림길: ${C.title} ${nm}${josa(nm, '이', '가')} 마지막 시험을 통과했지만 차례를 기다리는 ${qn}${josa(qn, '과', '와')} 한 길드에 서지 않습니다. 접수대 탭에서 맞이할 대장을 고르세요.`, 'event');
      s.pendingReports.push(this.capTrialPassReport(key, queued));
      return false;
    }
    const group = [key, ...wait], held = group.filter((k) => s.captains[k].hold), rest = group.filter((k) => !s.captains[k].hold);
    // 한 갈림길에 알림 한 번: 같은 갈림길 대화가 아직 안 읽혔으면 그 대화에 이 대장을 더한다 (같은 날 둘 다 통과), 아니면 새 대화
    const pend = s.pendingReports.find((r) => r.special === 'dialog' && r.capFork && r.fork && r.fork.some((k) => group.includes(k)));
    this.log(`갈림길: ${C.title} ${nm}${josa(nm, '이', '가')} 마지막 시험을 통과했지만 ${this.apartText(wait)}${josa(this.apartText(wait), '과', '와')} 한 길드에 서지 않습니다. 접수대 탭에서 「이 대장을 맞이하기」를 누르세요.`, 'event');
    const rep = this.capTrialForkReport(key, held, rest);
    if (pend) Object.assign(pend, rep); else s.pendingReports.push(rep);
    return false;
  },
  // 떠남 고리 뒤 (수동 맞이하기·준비금): 시험 중인 맞수가 남지 않은 멈춘 대장을 바로 합류시킨다 (영입 시험만)
  capTrialFreed() {
    if (!this.capTrialOn()) return;
    this.capEventHeld().forEach((k) => { if (this.state.captains[k].status === 'pursuing' && !this.capEventRivals(k).length && !this.capQueuedRivals(k).length) this.capEventJoin(k, true); });
  },
  // 갈림길 대화 (영입 자리): 마지막 시험을 통과한 key 와 차례를 기다리는 맞수 queued
  capTrialPassReport(key, queued) {
    const X = CAPTAINS[key].name, Y = this.apartText(queued);
    return { special: 'dialog', captain: key, capFork: 1, title: `갈림길 — ${this.apartText([key, ...queued])}`, fork: [key],
      lines: [[null, `${X}${josa(X, '은', '는')} 마지막 시험을 통과했지만, 영입 차례를 기다리는 ${Y}${josa(Y, '과', '와')} 한 길드에 설 생각은 없다고 합니다.`],
        // L10 C5: 시험 받기 = 맞수가 다음 날 찾아와 첫 시험부터 (capTrialPass → capVisit) — 바로 합류하지 않는다
        [null, `지금 ${X}${josa(X, '을', '를')} 맞이하면 ${Y}${josa(Y, '은', '는')} 떠납니다. ${X}${josa(X, '을', '를')} 보내고 ${Y}의 시험을 받을 수도 있습니다(바로 합류하지 않음).`]],
      foot: '여기서 고르거나, 나중에 접수대 탭에서 「이 대장을 맞이하기」 또는 「…의 시험 받기」를 누르세요 (금화 없음). 맞이하는 순간 합류합니다. 시험을 받기로 한 대장은 첫 시험부터 치릅니다.' };   // L10 C5
  },
  // 「key 를 보내고 to 의 시험 받기」 (영입 자리 갈림길): 마지막 시험을 통과해 멈춘 key 는 떠나고 (맞수 합류로 떠나는 것과 같은 'lost'),
  // 차례를 기다리던 맞수 to 가 다음 날 맨 먼저 찾아온다 (s.capNext). 봇은 고르지 않는다 (늘 맞이하기 — capEventBotPick)
  capTrialPass(key, to) {
    const s = this.state, caps = s.captains || {}, cs = caps[key], ct = caps[to];
    if (!this.capTrialOn() || !cs || cs.status !== 'pursuing' || !cs.hold || !ct || !this.capQueuedRivals(key).includes(to)) return false;
    const A = CAPTAINS[key], B = CAPTAINS[to];
    cs.status = 'lost';
    cs.why = `${B.name}의 시험을 받기로 함`;
    delete cs.hold; delete cs.was;
    s.contracts = s.contracts.filter((c) => !(c.capStory && c.capStory.key === key));
    this.capFreed();
    s.capNext = to;
    const soon = !this.capBusy().length;
    this.log(`${A.title} ${A.name}${josa(A.name, '은', '는')} 길드가 ${B.name}의 시험을 받기로 하자 길을 떠났습니다. ${B.name}${josa(B.name, '이', '가')} ${soon ? '다음 날' : '차례가 오면'} 길드를 찾아옵니다.`, 'event');
    this.capTrialFreed();
    this.saveManagement();
    return true;
  },
  // 갈림길 대화: fork = 멈춘(마지막 시험을 통과한) 대장만
  capTrialForkReport(key, held, rest) {
    const nmOf = (ks) => this.apartText(ks), hn = nmOf(held), lines = [];
    if (held.length === 1) {
      const X = CAPTAINS[held[0]].name, Y = nmOf(rest);
      lines.push([null, `${X}${josa(X, '은', '는')} 마지막 시험을 통과했지만, ${Y}${josa(Y, '과', '와')} 한 길드에 설 생각은 없다고 합니다.`]);
      lines.push([null, `지금 ${X}${josa(X, '을', '를')} 맞이하면 ${Y}${josa(Y, '은', '는')} 떠납니다. ${Y}의 시험을 마저 지켜본 뒤 둘 가운데 고를 수도 있습니다.`]);
    } else {
      lines.push([null, `${hn} 모두 마지막 시험을 통과했지만, 서로 한 길드에 설 생각은 없다고 합니다.`]);
      lines.push([null, `한 명을 맞이하면 나머지${rest.length ? `(${nmOf(rest)} 포함)` : ''}는 떠납니다.`]);
    }
    return { special: 'dialog', captain: held[0] || key, capFork: 1, title: `갈림길 — ${nmOf([...held, ...rest])}`, fork: held.slice(), lines,
      foot: '여기서 맞이하거나, 나중에 접수대 탭 맨 위에서 「이 대장을 맞이하기」를 누르세요 (금화 없음). 맞이하는 순간 합류합니다.' };
  },
  // 입단 준비금 (T3, 기본 0 = 꺼짐): 시험 중 언제든 미리 낼 수 있다. 마지막 시험을 이미 통과했으면 내는 순간 합류 (맞수가 시험 중이면 갈림길)
  capTrialPay(key) {
    const s = this.state, cs = s.captains && s.captains[key];
    if (!this.capTrialOn() || !cs || cs.status !== 'pursuing' || cs.feePaid) return false;
    const fee = this.capTrialFee(key);
    if (!fee || s.gold < fee) return false;
    s.gold -= fee;
    cs.feePaid = 1;
    const C = CAPTAINS[key];
    this.log(`${C.name}에게 입단 준비금 금화 ${goldNum(fee)}${josa(fee, '을', '를')} 건넸습니다.`, 'event');
    if (cs.tDone != null && cs.tClr == null && !cs.hold && this.capTrialSpec(key).last) {
      cs.tClr = s.day;
      this.capTrialClear(key, cs);
      Object.entries(s.captains).forEach(([k, c]) => { if (c.status === 'pursuing') { const by = this.apartBlocker(k); if (by) this.apartLeave(k, by); } });
      this.capQueuePrune();
      this.capTrialFreed();
    }
    this.saveManagement();
    return true;
  },
  // 준비금을 낼 수 있고 내면 바로 합류하는 대장 (접수대 배지)
  capTrialFeeDue() {
    const s = this.state, caps = s.captains || {};
    if (!this.capTrialOn()) return [];
    return Object.keys(caps).filter((k) => { const cs = caps[k]; if (cs.status !== 'pursuing' || cs.feePaid || cs.tDone == null || cs.tClr != null) return false;
      const f = this.capTrialFee(k); return f > 0 && s.gold >= f; });
  },

  // ───────── CR: 대장 영입 소문 → 소재지 → 지부 → 영입 (docs/plans/2026-12-09_captain_rumor_branch.md, 주인 12-09) ─────────
  // s.capRumor (새 게임 — js/unit_rules.js CAP_RUMOR.on) 판의 시기 대장 ('challenge'):
  //   숨김 — 조건을 아직 채우지 않음. 접수대에는 「아직 소문 없는 대장 k명」 수만 (이름·직업·소재지·조건 모두 숨김). 이룰 수 없게 되면 이름 없이 떠난다 (cs.quiet)
  //   cs.ready — 조건을 모두 채운 날. 과제가 그날 굳는다 (기한·금화 — evalCond 의 멈춤은 (wait ?? ready)). 그 뒤로는 이룰 수 없게 될 때(dead)만 떠난다
  //   cs.rumor·cs.loc — 소문이 난 날·1장 지방 (capRumorRoll: 다음 날부터, 영입 자리가 빈 날만, 하루 하나, 자리 빈 날 cs.rw 가 pity 면 굴림 없이)
  //   cs.met — 그 지방(또는 막혔을 때 같은 지역 · 지역 전체가 막혔으면 이웃 지역)의 지부·본거지로 연락이 닿은 날 (소문 다음 날부터 checkCaptains). 한 번 닿으면 지부가 닫혀도 그대로
  //   → capVisit (자리가 차 있으면 cs.wait — 지금 차례 규칙 그대로)
  // cs.known — 소문 규칙 전의 저장에서 이미 열려 있던 과제 (capRumorMigrate): 옛 규칙대로 조건을 채우면 찾아온다
  capRumorRulesOn() { return typeof CAP_RUMOR !== 'undefined' && !!CAP_RUMOR.on; },
  capRumorOn() { return !!(this.state && this.state.capRumor); },
  // 과제가 굳었나 (소문 판의 cs.ready) — 옛 스카우팅 판의 cs.ready(소문 대장 넷)는 굳지 않는다
  capFrozen(cs) { return !!cs && cs.ready != null && this.capRumorOn() && !cs.known; },
  // 소문 전 대장 (이름을 보이지 않는다): 'challenge' 이고 소문·연락·차례가 없음 · 'locked' · 소문 전에 떠남 (cs.quiet)
  capHidden(key) {
    const cs = this.state.captains && this.state.captains[key];
    if (!cs || !this.capRumorOn() || cs.known) return false;
    if (cs.status === 'lost') return !!cs.quiet;
    if (cs.status === 'locked') return true;   // 아직 열리지 않은 시기의 대장도 이름을 보이지 않는다
    return cs.status === 'challenge' && cs.rumor == null && cs.met == null && cs.wait == null;
  },
  // 시기 공개 (checkCaptains): 이름·초상 없는 일지 한 줄과 작은 대화. capPhase: 대화의 「접수대에서 대장 보기 ▶」가 그 시기로 (js/ui.js)
  capPhaseOpenNews(ph, n) {
    const s = this.state;
    this.log(`새 영입 과제(${ph.name}): 이름난 용병대장 ${n}명이 길드를 지켜보기 시작했다는 이야기가 돕니다. 누구인지, 어디에 있는지는 아직 모릅니다. (접수대 탭)`, 'event');
    s.pendingReports.push({ special: 'dialog', capPhase: ph.key, title: `영입 과제 — ${ph.name}`,
      lines: [[null, '길드의 명성이 퍼지자 이름난 용병대장들이 길드를 지켜보기 시작했다고 합니다. 누구인지는 아직 아무도 모릅니다.'],
        [null, '그들은 아무 길드에나 몸을 맡기지 않습니다. 길드가 그들의 눈에 들면, 어디에 머무는지 소문이 들려올 것입니다.']],
      // L22: 방문 때는 capComeWhen (자리가 비면 다음 날, 아니면 차례대로) — 글만
      foot: '소문이 들리면 그 영지에 길드 지부를 여세요 — 연락이 닿으면 영입 자리가 비어 있을 땐 다음 날, 아니면 차례대로 그 대장이 찾아옵니다. 한 번에 한 대장만 영입을 진행합니다.' });
  },
  // 하루 판정 (checkCaptains 의 과제 고리 — 'challenge' · 차례 아님 · cs.known 아님)
  capRumorStep(key, cs, ch) {
    const s = this.state;
    if (cs.ready == null) {
      if (ch.ok) cs.ready = s.day;   // 조건 채움 — 그날 굳는다 (이름은 아직 숨김)
      else if (ch.dead) this.capLose(key, cs, ch);
      return;
    }
    if (ch.dead) { this.capLose(key, cs, ch); return; }   // 굳은 뒤에는 맞수 합류·세력 멸망만 (기한은 멈춤)
    if (cs.met == null && cs.rumor != null && cs.rumor < s.day && this.capContact(key)) cs.met = s.day;
    if (cs.met == null) return;
    if (!this.capSlotFree()) { cs.wait = s.day; this.capWaitLog(key, ch.name); }
    else this.capVisit(key, cs, ch.name);
  },
  // 소문을 기다리는 대장 (조건을 채운 다음 날부터, 소문 전): ready 날 → 시기 목록 순서
  capRumorWaiting() {
    const s = this.state, caps = s.captains || {}, order = CAPTAIN_PHASES.flatMap((ph) => ph.list);
    return order.filter((k) => { const cs = caps[k]; return cs && cs.status === 'challenge' && !cs.known && cs.ready != null && cs.ready < s.day && cs.rumor == null && cs.wait == null && cs.met == null; })
      .sort((a, b) => caps[a].ready - caps[b].ready || order.indexOf(a) - order.indexOf(b));
  },
  // 소문은 났지만 아직 연락이 닿지 않은 대장 (지부를 기다림 — 소문 난 순)
  capRumorUnmet() {
    const caps = this.state.captains || {}, order = CAPTAIN_PHASES.flatMap((ph) => ph.list);
    return order.filter((k) => { const cs = caps[k]; return cs && cs.status === 'challenge' && !cs.known && cs.rumor != null && cs.met == null && cs.wait == null; })
      .sort((a, b) => caps[a].rumor - caps[b].rumor || order.indexOf(a) - order.indexOf(b));
  },
  // 오늘 판정(checkCaptains)에서 찾아올 대장이 있나 (스카우트 소문은 checkCaptains 보다 먼저 돈다 — js/scout.js capRumorScoutRoll 이 같은 날 방문과 겹치지 않게):
  // 소문 대장의 연락(어제까지 난 소문 + 지부·본거지), 옛 규칙 대장(cs.known · 끈 판)의 과제 달성. 자리·차례는 capRumorSlot 이 따로 본다
  capVisitDue() {
    const s = this.state, caps = s.captains || {};
    return Object.keys(caps).some((k) => {
      const cs = caps[k];
      if (cs.status !== 'challenge' || cs.wait != null) return false;
      if (this.capRumorOn() && !cs.known) return cs.met != null || (cs.rumor != null && cs.rumor < s.day && this.capContact(k));
      const ch = this.challengeOf(k);
      return !!ch && ch.ok;
    });
  },
  capRumorsToday() { const s = this.state; return Object.values(s.captains || {}).filter((cs) => cs.rumor === s.day).length; },
  // 소문이 날 수 있는 날: 영입 중인 대장(속삭임 끊기 포함)·차례를 기다리는 대장이 없고, 오늘 영입이 끝나지 않았음
  // (주인 12-08 「영입이 진행중일 때 다른 대장이 등장할 일 없게」 — 소문도 새 대장의 등장). capRumorFree: 거기에 오늘 소문이 perDay 개 미만
  capRumorSlot() { const s = this.state; return !this.capBusy().length && !this.capQueue().length && s.capFreeDay !== s.day; },
  capRumorFree() { return this.capRumorSlot() && this.capRumorsToday() < (CAP_RUMOR.perDay || 1); },
  // 하루 굴림 (checkCaptains 끝): 자리가 빈 날이면 기다리는 대장마다 cs.rw +1 → 보장(rw ≥ pity) 맨 앞 한 명, 없으면 순서대로 굴려 처음 맞은 한 명
  capRumorRoll() {
    this.blockOathCaptains();
    const s = this.state, caps = s.captains || {};
    if (!this.capRumorSlot()) return null;
    const list = this.capRumorWaiting();
    if (!list.length) return null;
    list.forEach((k) => { caps[k].rw = (caps[k].rw || 0) + 1; });
    if (this.capRumorsToday() >= (CAP_RUMOR.perDay || 1)) return null;
    const all = Object.keys(CAPTAINS), due = list.find((k) => caps[k].rw >= CAP_RUMOR.pity);
    const k = due || list.find((x) => Stats.rng(Stats.mix(this.capRumorSalt(), CAP_RUMOR_SALT, s.day, all.indexOf(x)))() < CAP_RUMOR.p);
    return k ? this.capRumorFound(k, due ? 'pity' : 'roll') : null;
  },
  // CR: 소문 주사위의 판 소금 — 개성화 판은 s.unitSalt, 그 밖의 판은 새 게임 때 적은 s.capSalt (unitSaltSeed — 첫날 상태의 해시, 세계 난수 없음).
  // 둘 다 없는 저장은 불러올 때 capRumorMigrate 가 적는다 (1 로 두면 모든 기본 판의 같은 날·같은 대장 굴림이 같아진다)
  capRumorSalt() { const s = this.state; return s.unitSalt || s.capSalt || 1; },
  capRumorLoc(key) { const ch = (CAPTAINS[key].chapters || [])[0]; return ch && PROVINCES[ch.province] ? ch.province : homeProvince(); },
  // 공통 틀 (주인 12-09 결정 4): 「<지방>(<지역>)에 <칭호> <이름>이(가) 머문다는 소문이 들려옵니다.」
  capRumorText(key) {
    const C = CAPTAINS[key], cs = this.state.captains[key], p = (cs && cs.loc) || this.capRumorLoc(key), P = PROVINCES[p], reg = this.lmRegionName(P.region);
    // Q113-3: 영지와 지역 이름이 같으면 (「발렌 공작령(발렌 공작령)」) 한 번만
    return `${!reg || reg === P.name ? P.name : `${P.name}(${reg})`}에 ${C.title} ${C.name}${josa(C.name, '이', '가')} 머문다는 소문이 들려옵니다.`;
  },
  // 지부 길잡이 한 줄 (소문 대화·일지 — 지금 상태로)
  capRumorGuide(key) {
    const C = CAPTAINS[key], cs = this.state.captains[key], p = cs.loc, nm = `${C.name}${josa(C.name, '이', '가')}`;
    const why = this.canBranchWhy(p), reg = this.lmRegionName(PROVINCES[p].region);
    const tail = `${this.capComeWhen('내일', key)} ${nm} 찾아옵니다.`, after = this.capComeWhen('다음 날', key);   // Q95: 때는 하나만 (자리가 비면 내일, 영입 중이면 그 뒤)
    const nb = this.capRumorNear(p);   // CR: 지역 전체가 막혔을 때 이웃 지역 (주인 12-09 「이웃 지역 지부」)
    if (this.capContact(key)) return this.state.branches[p] || p === homeProvince() ? `그곳에는 이미 길드 ${this.state.branches[p] ? '지부' : '본거지'}가 있어, ${tail}`
      : nb && nb.way === 'home' ? `지금은 그 지역(${reg})과 이웃 지역 어디에도 지부를 세울 수 없어 (${this.capBlockText(why)}) 길드 본거지로 연락이 닿아, ${tail}`
      : nb ? `지금은 그 지역(${reg}) 어디에도 지부를 세울 수 없어 (${this.capBlockText(why)}) 이웃 지역(${nb.names})의 길드 ${nb.word}로 연락이 닿아, ${tail}`
      : `지금은 그 영지에 지부를 세울 수 없지만 (${this.capBlockText(why)}) 같은 지역(${reg})의 길드 지부·본거지로 연락이 닿아, ${tail}`;
    if (nb) return `지금은 그 지역(${reg}) 어디에도 지부를 세울 수 없습니다 (${this.capBlockText(why)}) — 이웃 지역(${nb.names})에 길드 지부를 열어도 됩니다. ${after === '다음 날' ? '연락이 닿은 다음 날' : `연락이 닿으면 ${after}`} ${nm} 찾아옵니다.`;
    if (this.capBlockedWhy(why)) return `지금은 그 영지에 지부를 세울 수 없습니다 (${this.capBlockText(why)}) — 막혀 있는 동안은 같은 지역(${reg})의 다른 지부나 본거지도 됩니다. ${after === '다음 날' ? '연락이 닿은 다음 날' : `연락이 닿으면 ${after}`} ${nm} 찾아옵니다.`;
    // D51 C1 후속: 길드 등급이 아직 닿지 않은 영지는 지부를 바로 열 수 없다 (막힘과 달리 같은 지역 지부로 대신할 수도 없음). UIB2 검수: 필요 등급 이름 (지도 「잠김」과 같은 값)
    if (why === 'rank') return `그 영지는 아직 길드 등급이 닿지 않아 지부를 열 수 없습니다 — 길드 ${RANKS[PROVINCES[p].tier].name} 등급이 된 뒤 지부를 열면 (금화 ${this.branchCost(p)}) ${after} ${nm} 길드를 찾아옵니다.`;
    return `그 영지에 길드 지부를 열면 (금화 ${this.branchCost(p)}) ${after} ${nm} 길드를 찾아옵니다.`;
  },
  // CR (Q95): 연락이 닿은 대장이 언제 오나 — 때는 하나만. 자리가 비면 free(「내일」), 영입 중인 대장이 있으면 그 영입이 끝난 다음 날, 차례를 기다리는 대장이 있으면 그 뒤.
  // key 를 주면 그 대장보다 먼저 내일 판정에서 찾아오거나 차례에 설 대장(capContactAhead — 연락이 닿았지만 아직 판정 전)도 본다:
  // 「모로의 영입이 끝난 다음 날」 / 「지금 영입 중인 대장과 모로의 영입이 끝난 뒤」 (검토 12-09: 한 지부로 둘이 닿으면 둘째는 내일 오지 않는다)
  capComeWhen(free = '내일', key) {
    const ahead = key ? this.capContactAhead(key) : [], an = ahead.map((k) => CAPTAINS[k].name).join('·');
    if (this.capQueue().length) return '먼저 기다리는 대장들의 영입이 끝난 뒤';
    if (this.capBusy().length) return ahead.length ? `지금 영입 중인 대장과 ${an}의 영입이 끝난 뒤` : '지금 영입 중인 대장의 영입이 끝난 다음 날';
    if (ahead.length) return `${an}의 영입이 ${ahead.length > 1 ? '모두 끝난 뒤' : '끝난 다음 날'}`;
    return free;
  },
  // 연락이 닿았지만 아직 판정 전인 소문 대장 가운데 key 보다 앞서는 대장 (checkCaptains 의 과제 고리 = s.captains 키 순서 — 먼저 찾아오고, 뒤는 차례를 기다린다).
  // key 가 아직 연락 전이어도 같은 셈 (지부를 열면 그 뒤에 선다)
  capContactAhead(key) {
    const caps = this.state.captains || {}, keys = Object.keys(caps), i = keys.indexOf(key);
    if (!this.capRumorOn() || i < 0) return [];
    return keys.slice(0, i).filter((k) => { const cs = caps[k]; return cs.status === 'challenge' && !cs.known && cs.rumor != null && cs.met == null && cs.wait == null && this.capContact(k); });
  },
  // 지도·카드의 짧은 꼴 (지부를 열면 …): 「다음 날 찾아옴」 / 「앞 대장의 영입이 끝난 뒤 찾아옴」
  capComeShort(info) { return info.queue ? '앞 대장의 영입이 끝난 뒤 찾아옴' : '다음 날 찾아옴'; },
  capBlockedWhy(why) { return why === 'standing' || why === 'war' || why === 'calamity'; },
  capBlockText(why) { return { standing: '소유 세력 평판 0 미만', war: '전면전 상대의 영지', calamity: '재앙 세력의 영지' }[why] || ''; },
  // 연락이 닿는가: 그 지방의 지부·본거지, 또는 그 지방이 막혀 있는 동안(평판 0 미만·전면전·재앙 — canBranchWhy) 같은 지역의 지부·본거지 (주인 12-09 결정 3).
  // 그 지역 어디에도 지부를 세울 수 없고 지부·본거지도 없으면 (한 세력이 지역을 다 쥐었는데 평판 0 미만 — 「배신자 길드」는 끝까지 -30 등) 이웃 지역(capNeighborRegions)의
  // 지부·본거지로 닿는다 (주인 12-09 「이웃 지역 지부」). 이웃 지역도 모두 그렇게 막혀 지부를 세울 곳이 없으면 그동안은 본거지로 닿는다 — 영영 찾아오지 못하는 대장은 없다 (capShutWay)
  capContact(key) {
    const s = this.state, cs = s.captains && s.captains[key], p = cs && cs.loc;
    if (!p || !PROVINCES[p]) return false;
    if (s.branches[p] || p === homeProvince()) return true;
    if (!this.capBlockedWhy(this.canBranchWhy(p))) return false;
    const reg = PROVINCES[p].region;
    return this.capRegionBase(reg) || (this.capRegionShut(reg) && this.capShutWay(reg) != null);
  },
  // CR: 이웃 지역 — 영지 인접(ADJACENCY)으로 맞닿은 영지가 하나라도 있는 다른 지역 (WORLD.regions 순서)
  capNeighborRegions(reg) {
    const near = new Set();
    PROVINCE_KEYS.forEach((q) => {
      if (PROVINCES[q].region === reg) (ADJACENCY[q] || []).forEach((n) => { const r = PROVINCES[n] && PROVINCES[n].region; if (r && r !== reg) near.add(r); });
    });
    return Object.keys(WORLD.regions || {}).filter((r) => near.has(r));
  },
  // CR: 지역 전체가 막혔고(capRegionShut) 지역에 지부·본거지가 없을 때 연락 길: 'near' 이웃 지역에 지부·본거지가 있음 ·
  // 'home' 이웃 지역도 모두 막혀 지부를 세울 곳이 없음 → 본거지 · null 이웃 지역에 지부를 열어야 함
  capShutWay(reg) {
    const nb = this.capNeighborRegions(reg);
    if (nb.some((r) => this.capRegionBase(r))) return 'near';
    return nb.every((r) => this.capRegionShut(r)) ? 'home' : null;
  },
  // CR 화면: 소문 영지 p 의 지역 전체가 막혔고 지역에 지부·본거지가 없으면 { way, regs, names, word } — 아니면 null (읽기만).
  //   regs: 'near' 면 지부·본거지가 있는 이웃 지역, null 이면 지부를 세울 수 있는 이웃 지역 ('home' 이면 []) · word: 'near' 의 「지부」/「본거지」/「지부·본거지」
  capRumorNear(p) {
    const reg = PROVINCES[p].region;
    if (!this.capBlockedWhy(this.canBranchWhy(p)) || this.capRegionBase(reg) || !this.capRegionShut(reg)) return null;
    const way = this.capShutWay(reg), nb = this.capNeighborRegions(reg);
    const regs = way === 'home' ? [] : nb.filter((r) => (way === 'near' ? this.capRegionBase(r) : !this.capRegionShut(r)));
    const s = this.state, home = regs.some((r) => PROVINCES[homeProvince()].region === r);
    const br = regs.some((r) => Object.keys(s.branches || {}).some((q) => s.branches[q] && PROVINCES[q] && PROVINCES[q].region === r));
    return { way, regs, names: regs.map((r) => this.lmRegionName(r)).join('·'), word: way !== 'near' ? '지부' : home && br ? '지부·본거지' : home ? '본거지' : '지부' };
  },
  // 그 지역의 어느 영지에도 지금 지부를 세울 수 없다 (canBranch — 등급·평판·전면전·재앙). 지부·본거지가 있는 지역은 capRegionBase 가 먼저 본다
  capRegionShut(reg) { return !PROVINCE_KEYS.some((q) => PROVINCES[q].region === reg && this.canBranch(q)); },
  capRegionBase(reg) {
    const s = this.state;
    return PROVINCES[homeProvince()].region === reg || Object.keys(s.branches || {}).some((q) => s.branches[q] && PROVINCES[q] && PROVINCES[q].region === reg);
  },
  // 소문이 난다 (하루 굴림·스카우트 — js/scout.js capScoutFound). how: 'roll' | 'pity' | 'scout', head: 일지 머리말 (스카우트 출처)
  capRumorFound(key, how, head) {
    if (this.oathBlocksCaptain(key)) { this.blockOathCaptains(); return null; }
    const s = this.state, cs = s.captains[key], C = CAPTAINS[key];
    if (!cs || cs.rumor != null) return null;
    cs.rumor = s.day;
    cs.loc = this.capRumorLoc(key);
    if (how === 'pity') cs.rp = 1;
    if (how === 'scout') cs.rs = 1;
    const text = this.capRumorText(key), guide = this.capRumorGuide(key), why = s.scoutRule ? this.capScoutWhy(key) : null;
    this.log(`${head ? `${head} — ` : ''}${text} ${guide}`, 'event');
    s.pendingReports.push({ special: 'dialog', captain: key, title: `소문 — ${C.title} ${C.name}`,
      lines: [[null, text], ...(why ? [[null, `「${C.title}」 ${C.name}${josa(C.name, '이', '가')} ${why} 소문입니다.`]] : [])], foot: guide });
    return key;
  },
  // 스카우팅 판 소문 대장 넷의 「까닭」 (주인 12-09 결정 4 — 그대로 둠). 나머지 대장은 null
  capScoutWhy(key) {
    return { frostjarl: '길드의 겨울 파수 이야기를 들었다는', khan: '초원에 퍼진 길드의 이름을 듣고 사람을 보냈다는',
      mooncaller: '숲까지 들려온 길드의 이야기를 듣고 길을 나섰다는', inquisitorlord: '길드의 방첩 솜씨를 눈여겨보고 있다는' }[key] || null;
  },
  // D59: 합류한 적이 있는 대장 (떠난 대장 재초빙 없음 — 주인 규칙). 봉인의 속삭임 부장 후보·「영입」 갈래에서 뺀다 (js/faction.js fireTiebreak·tbBranches).
  //  cs.mem = 1 은 단원이던 대장이 길드를 떠날 때 적는다 (js/game.js removeMerc — 해고·전사·급료·불만 이탈). 옛 저장은 불러올 때 capMemberMigrate.
  //  합류한 적 없이 과제에 실패해 떠난 대장(cs.why)은 표시가 없다 — 그대로 부장 후보 (보통 규칙)
  capWasMember(key) { const cs = this.state && this.state.captains && this.state.captains[key]; return !!cs && cs.mem != null; },
  // D59: 표시(cs.mem) 전의 저장 — 불러올 때마다 (이미 있으면 그대로, 새 판의 저장에는 바꿀 것이 없다). 떠난 대장('lost', 부장으로 나가 있으면 cs.was) 가운데
  //  합류한 흔적이 있으면 cs.mem 을 채운다: 마지막 장까지 넘겼는데(cs.ch ≥ 장 수) 떠난 까닭(cs.why)이 없음 (합류 직전 맞수로 떠남 apartLeave·시험을 넘김 capTrialPass 는 까닭이 있다,
  //  해고·전사는 없다) · 합류한 날(cs.jAt) · 「속삭임 끊기」로 합류(tiebreak heroes h.joined). 이미 부장으로 뽑혀 「속삭임 끊기」 영입 중이던 그런 대장은 떠난 것으로 (tbRecruitDrop)
  capMemberMigrate() {
    const s = this.state;
    if (!s || !s.captains || typeof s.captains !== 'object') return 0;
    const heroes = (s.tiebreak && Array.isArray(s.tiebreak.heroes) ? s.tiebreak.heroes : []).filter((h) => h && h.kind === 'lt' && h.cap);
    const tbJoined = new Set(heroes.filter((h) => h.joined).map((h) => h.cap));
    let n = 0;
    Object.entries(s.captains).forEach(([k, cs]) => {
      if (!cs || typeof cs !== 'object' || cs.mem != null) return;
      if ((cs.status === 'foe' ? cs.was : cs.status) !== 'lost') return;
      const len = CAPTAINS[k] && Array.isArray(CAPTAINS[k].chapters) ? CAPTAINS[k].chapters.length : 0;
      if ((len && cs.ch >= len && !cs.why) || cs.jAt != null || tbJoined.has(k)) { cs.mem = 1; n++; }
    });
    heroes.forEach((h) => { if (h.recruit && !h.joined && !h.left && this.capWasMember(h.cap)) this.tbRecruitDrop(h); });
    return n;
  },
  // 소문 규칙 전의 저장 (s.capRumor 없음)을 불러올 때 (js/game.js load): 이미 열린 시기의 'challenge' 대장과 부장으로 나간 그런 대장('foe', was 'challenge')을
  // cs.known — 옛 규칙대로 조건을 채우면 찾아온다 (손해 없음. 스카우팅 판의 찾은/조건 채운 소문 대장 넷도 같음 — s.scout.wait.caps 는 쓰지 않는다).
  // 영입 중·대기·합류·떠남은 그대로. 그 뒤 열리는 시기는 소문 규칙 (s.capRumor = 1). SAVE_VERSION 은 그대로
  capRumorMigrate() {
    const s = this.state;
    if (s && !s.unitSalt && s.capSalt == null && (s.capRumor || (this.capRumorRulesOn() && s.captains))) s.capSalt = this.unitSaltSeed();   // CR: 판 소금 (capRumorSalt)
    if (!this.capRumorRulesOn() || !s || s.capRumor || !s.captains) return;
    Object.values(s.captains).forEach((cs) => {
      if (cs.status === 'challenge' || (cs.status === 'foe' && cs.was === 'challenge')) cs.known = 1;
    });
    s.capRumor = 1;
  },
  // CR 화면 (읽기만 — 판정·난수 없음): 소문은 났지만 아직 연락이 닿지 않은 대장의 소재지 상태. 그런 대장이 아니면 null.
  //   own: 그 영지에 지부·본거지가 있음 · blocked: 그 영지가 막힘(평판·전면전·재앙 — 같은 지역 지부도 됨) · contact: 내일 판정에서 연락이 닿음 ·
  //   shut: 지역 전체가 막히고 지역에 지부·본거지도 없음 — near(capRumorNear: 이웃 지역 지부, 이웃도 모두 막히면 본거지) ·
  //   queue: 영입 중인 대장이나 차례를 기다리는 대장, 먼저 찾아올 연락 닿은 대장(capContactAhead)이 있어, 연락이 닿아도 차례를 기다림
  capRumorInfo(key) {
    const s = this.state, cs = s.captains && s.captains[key];
    if (!this.capRumorOn() || !cs || cs.known || cs.status !== 'challenge' || cs.rumor == null || cs.met != null || cs.wait != null || !PROVINCES[cs.loc]) return null;
    const p = cs.loc, P = PROVINCES[p], why = this.canBranchWhy(p);
    return { key, p, name: P.name, region: this.lmRegionName(P.region), why, blocked: this.capBlockedWhy(why), can: this.canBranch(p), cost: this.branchCost(p),
      own: !!s.branches[p] || p === homeProvince(), home: p === homeProvince(), contact: this.capContact(key), queue: this.capBusy().length > 0 || this.capQueue().length > 0 || this.capContactAhead(key).length > 0,
      shut: this.capBlockedWhy(why) && !this.capRegionBase(P.region) && this.capRegionShut(P.region), near: this.capRumorNear(p) };   // 지역 전체가 막힘 → 이웃 지역 (capContact)
  },
  // 연락이 닿았을 때 언제 오나 (카드·지도 줄): 「내일 찾아옴」 / 「차례 대기」
  capRumorWhen(info) { return info.queue ? '차례 대기' : '내일 찾아옴'; },
  // 대장 카드 📍 줄 (소재지 · 지부 상태). 지부가 없으면 금화는 화면이 동전 그림으로 붙인다 (cost)
  capRumorLocText(key) {
    const I = this.capRumorInfo(key);
    if (!I) return '';
    if (I.own) return `${I.name} · ${I.home ? '본거지' : '지부'} 있음 — ${this.capRumorWhen(I)}`;
    // Q95: 연락이 닿았으면 문장으로 (「…지부로 연락이 닿았습니다. 내일 찾아옵니다.」)
    const met = () => ` 연락이 닿았습니다. ${this.capComeWhen('내일', key)} 찾아옵니다.`;
    if (I.shut) return `${I.name} 지부 불가(${this.capBlockText(I.why)}) — ${this.capShutText(I)}${I.contact ? met() : ''}`;
    if (I.blocked) return `${I.name} 지부 불가(${this.capBlockText(I.why)}) — ${I.contact ? `같은 지역 ${I.region}의 지부·본거지로${met()}` : `같은 지역 ${I.region} 지부도 됨`}`;
    if (I.can) return `${I.name} · 지부 없음`;
    if (I.why === 'rank') return `${I.name} · 길드 ${RANKS[PROVINCES[I.p].tier].name} 등급 필요`;   // UIB2 (Q123 #5): 지도 「잠김 — 길드 X 등급 필요」와 같은 등급
    return `${I.name} · 아직 지부를 세울 수 없음`;
  },
  // COST · Q97-2: 소문 영지에 직접 지부를 열 수 있는데 같은 지역에 다른 지부·본거지가 이미 있을 때 — 그 지부로는 왜 닿지 않는지 한 줄 (카드·지도).
  // 같은 지역 지부는 그 영지가 막혔을 때만, 이웃 지역 지부는 지역 전체가 막혔을 때만 대신한다 (capContact). 해당 없으면 ''
  capRumorNoProxy(key) {
    const I = this.capRumorInfo(key);
    const reg = I && PROVINCES[I.p].region;
    if (!I || I.own || I.blocked || I.contact || !I.can || !this.capRegionBase(reg)) return '';
    // COST 재검: 그 지역에 실제로 있는 것으로 부른다 (capRumorNear 의 word 와 같은 셈) — 새 판의 본거지 지역에는 지부가 없고 본거지만 있다
    const s = this.state, home = PROVINCES[homeProvince()].region === reg;
    const br = Object.keys(s.branches || {}).some((q) => s.branches[q] && PROVINCES[q] && PROVINCES[q].region === reg);
    const word = home && br ? '지부·본거지' : home ? '본거지' : '지부';
    return `${I.name}에 직접 지부를 열 수 있어 같은 지역(${I.region})의 ${word}로는 연락이 닿지 않습니다. 같은 지역 지부·본거지는 그 영지가 막혔을 때, 이웃 지역 지부는 지역 전체가 막혔을 때만 대신합니다.`;
  },
  // CR: 지역 전체가 막혔을 때 카드 📍 줄 가운데 (capRumorNear): 이웃 지역 지부로 닿음 / 이웃 지역 지부도 됨 / 이웃 지역도 모두 막혀 본거지로
  capShutText(I) {
    const nb = I.near;
    if (!nb || nb.way === 'home') return `${I.region}${josa(I.region, '과', '와')} 이웃 지역 어디에도 지부를 세울 수 없어 본거지로`;
    return `${I.region} 어디에도 지부를 세울 수 없어 이웃 지역(${nb.names})의 ${nb.way === 'near' ? `${nb.word}로` : '지부도 됨'}`;
  },
  // 지도 지방 칸 줄 (지부 단추 위): 이 영지에 머무는 소문 대장, 또는 막힌 이웃 영지 대신 이 영지의 지부로 연락이 닿는 소문 대장
  capRumorMapLines(p) {
    if (!this.capRumorOn() || !PROVINCES[p]) return [];
    const out = [];
    this.capRumorUnmet().forEach((k) => {
      const I = this.capRumorInfo(k);
      if (!I) return;
      const nm = `${CAPTAINS[k].name}${josa(CAPTAINS[k].name, '이', '가')}`;
      if (I.p === p) {
        out.push(I.contact ? `소문: ${nm} 이곳에 머문다 — ${I.shut ? `${this.capShutText(I)} ` : ''}연락이 닿아 ${I.queue ? '차례가 되면 찾아옴' : '내일 찾아옴'}`
          : I.shut ? `소문: ${nm} 이곳에 머문다 — 지금은 지부 불가(${this.capBlockText(I.why)}), ${this.capShutText(I)}`
          : I.blocked ? `소문: ${nm} 이곳에 머문다 — 지금은 지부 불가(${this.capBlockText(I.why)}), 같은 지역 ${I.region}의 지부·본거지도 됨`
          : I.why === 'rank' ? `소문: ${nm} 이곳에 머문다 — 길드 ${RANKS[PROVINCES[I.p].tier].name} 등급이 되면 지부를 열 수 있음, 열면 ${this.capComeShort(I)}`   // UIB2 (Q123 #5)
          : `소문: ${nm} 이곳에 머문다 — 지부를 열면 ${this.capComeShort(I)}`);
        const why = this.capRumorNoProxy(k);   // COST · Q97-2: 같은 지역 지부가 있어도 여기에 직접 열어야 하는 까닭
        if (why) out.push(why);
      } else if (I.blocked && !I.contact && PROVINCES[p].region === PROVINCES[I.p].region && this.canBranch(p)) {
        out.push(`소문: ${nm} 같은 지역 ${I.name}에 머문다 — 그곳이 막혀 있어 이 영지에 지부를 열어도 ${this.capComeShort(I)}`);
      } else if (I.shut && !I.contact && I.near && I.near.regs.includes(PROVINCES[p].region) && this.canBranch(p)) {
        out.push(`소문: ${nm} 이웃 지역 ${I.region}의 ${I.name}에 머문다 — 그 지역 어디에도 지부를 세울 수 없어 이 영지에 지부를 열어도 ${this.capComeShort(I)}`);
      }
    });
    return out;
  },
  // CR (Q95): 막힌 영지 p 대신 지금 지부를 열 수 있는 영지 — 같은 지역 먼저, 지역 전체가 막혔으면 이웃 지역 (capShutWay null 일 때).
  // 가장 싼 곳, 같으면 키 순서 (봇 capBranchBot 과 같은 고름). 막히지 않았거나 같은 지역에 지부·본거지가 있거나 이웃 지역으로 이미 닿으면 null
  capBranchAlt(p) {
    if (!PROVINCES[p] || !this.capBlockedWhy(this.canBranchWhy(p))) return null;
    const reg = PROVINCES[p].region;
    if (this.capRegionBase(reg)) return null;
    const regs = !this.capRegionShut(reg) ? [reg] : this.capShutWay(reg) == null ? this.capNeighborRegions(reg) : [];
    return PROVINCE_KEYS.filter((q) => regs.includes(PROVINCES[q].region) && this.canBranch(q))
      .sort((a, b) => this.branchCost(a) - this.branchCost(b) || (a < b ? -1 : 1))[0] || null;
  },
  // 소문 대장의 「<지방> 보기 ▶」 단추 자리 (카드·소식·지도 칸): 연락이 닿지 않은 막힌 소문 영지면 capBranchAlt, 아니면 null
  capRumorAlt(key) { const I = this.capRumorInfo(key); return I && I.blocked && !I.contact ? this.capBranchAlt(I.p) : null; },
  // 지도 지방 칸 p 의 단추들: 이 영지에 머무는 (막힌) 소문 대장의 capRumorAlt (겹치면 하나)
  capRumorAltsAt(p) {
    if (!this.capRumorOn() || !PROVINCES[p]) return [];
    const out = [];
    this.capRumorUnmet().forEach((k) => { const I = this.capRumorInfo(k), q = I && I.p === p ? this.capRumorAlt(k) : null; if (q && !out.includes(q)) out.push(q); });
    return out;
  },
  // 지도 📍 (js/map.js): 소문은 났지만 연락이 닿지 않은 대장의 영지
  capRumorPins() {
    if (!this.capRumorOn()) return [];
    return this.capRumorUnmet().map((k) => this.capRumorInfo(k)).filter((I) => I && !I.contact).map((I) => I.p);
  },

  // ───────── 스카우팅 판 소문 대장 넷 (§6.5) ─────────
  capScoutKey(key) { return this.inCapPool(key) && SCOUT_RULES.capScout.keys.includes(key); },
  capScoutKeys() { return SCOUT_RULES.capScout.keys.filter((key) => this.inCapPool(key)); },
  // 찾기 전에 조건이 깨짐: 충족한 날과 보장 셈을 지운다
  capScoutUnready(key, cs) {
    delete cs.ready;
    const w = this.state.scout && this.state.scout.wait;
    if (w && w.caps) delete w.caps[key];
  },
});
