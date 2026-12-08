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

Object.assign(Game, {
  // 대장 과제 임무 보장 (위 CAP_PITY): 하루 한 번 게시판을 채운 뒤 (js/game.js nextDay)
  capPityCheck() {
    const s = this.state;
    const want = new Set();
    Object.entries(s.captains || {}).forEach(([key, cs]) => {
      const ch = cs.status === 'challenge' && CAPTAIN_CHALLENGES[key];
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
    return Object.entries(s.captains || {}).some(([key, cs]) => cs.status === 'challenge' && CAPTAIN_CHALLENGES[key]
      && CAPTAIN_CHALLENGES[key].conds.some((cd) => cd.t === 'stat' && GAMBLE_KEYS.includes(cd.k) && this.capStat(cd.k, key) < cd.min));
  },
  // 도박꾼 셈(gambles·bigGambles)은 그 대장 과제가 공개된 뒤부터 센다 (D13 총괄 결정 12-03 — 게임 시작부터 세면 공개 때 이미 다 차 있어
  // 답 10 의 「기준 ★ 이상」 표시가 뜨지 않았다). cs.gb = 공개 때 찍은 누적값, null = 부장으로 나가 있다 과제로 돌아올 때 찍음.
  // cs.gb 가 없는 이미 열린 과제(옛 저장)는 처음부터 센 옛 값 그대로 — 손해 없음. 연속(hardStreak)은 원래 값.
  // 동시 영입 불가 (cond 'apart', 주인 12-03): key 와 함께할 수 없는 대장들. 양쪽으로 — apart(f) 를 가진 대장 ↔ f 세력 편 대장
  // (과제에 f 평판 최소 조건이 있는 대장: 씨족 = 해방 검투사·초원의 칸·거인의 피, 엘프 = 엘프 숲지기·달빛 샘의 무녀·세계수의 뿌리지기). 먼저 합류한 쪽만 남는다.
  // apart 를 가진 교단 편 (주인 12-04: 대장마다 하나): 성광 기사·정화의 불꽃·향로를 든 척후(씨족) / 성전 기사단장·대심문관·성녀의 샘 파수대장(엘프) — 양쪽 모두 3:3, 시기 짝 맞음 (plan §19·§22)
  factionCaptains(f) {
    return Object.keys(CAPTAIN_CHALLENGES).filter((k) => CAPTAIN_CHALLENGES[k].conds.some((cd) => cd.t === 'standing' && cd.f === f && cd.min != null && cd.min > 0));
  },
  apartRivals(key) {
    const out = [];
    const mine = CAPTAIN_CHALLENGES[key] ? CAPTAIN_CHALLENGES[key].conds.filter((cd) => cd.t === 'apart') : [];
    mine.forEach((cd) => this.factionCaptains(cd.f).forEach((k) => { if (k !== key && !out.includes(k)) out.push(k); }));
    Object.entries(CAPTAIN_CHALLENGES).forEach(([k, ch]) => {
      if (k !== key && !out.includes(k) && ch.conds.some((cd) => cd.t === 'apart' && this.factionCaptains(cd.f).includes(key))) out.push(k);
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
        if (s.captains[k]) return;
        const open = s.phases[ph.key] === 'open';
        s.captains[k] = open
          ? { status: 'challenge', ch: 0, phase: ph.key, open: s.day, gb: this.gambleBase() }
          : { status: 'locked', ch: 0, phase: ph.key };
        if (open) heard.push(k);
      });
    });
    // 이미 열린 시기에 들어온 대장: 시기가 열릴 때처럼 소문 한 줄 (새 게임은 여기 오지 않는다 — 봇 md5 그대로)
    if (heard.length) this.log(`새 영입 과제: 용병대장 ${heard.length}명의 소문이 새로 들려옵니다 — ${heard.map((k) => `${CAPTAINS[k].title} ${CAPTAINS[k].name}`).join(', ')}. (접수대 탭)`, 'event');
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
        const D = cd.dRep != null && this.repMul && this.repMul() !== 1 ? cd.dRep : cd.d;
        const cs = key && s.captains && s.captains[key], open = cs && cs.open;
        if (open == null) return { ok: true, text: `공개 후 ${D}일 안에` };
        const end = open + D, left = end - s.day;   // 공개일 + N일차까지 된다 (그날 남은 0일 = 오늘까지)
        return { ok: left >= 0, dead: left < 0, text: `공개 후 ${D}일 안에 (${left > 0 ? `남은 ${left}일` : left === 0 ? '오늘까지' : `${end}일차에 끝남`})` };
      }
      // 옛 절대 기한 (쓰는 과제 없음, 저장·도구 호환으로 남김)
      case 'dayMax': return { ok: s.day <= cd.v, dead: s.day > cd.v, text: `${cd.v}일차 안에 (현재 ${s.day}일차)` };
      case 'mercsMax': return { ok: s.mercs.length <= cd.v, text: `길드 인원 ${cd.v}명 이하 (현재 ${s.mercs.length}명)` };
      case 'companies': return { ok: this.ownCompanies().length >= cd.min, text: `직속 용병단 ${cd.min}개 이상 (현재 ${this.ownCompanies().length})` };
      case 'stat': { const v = this.capStat(cd.k, key); const ref = GAMBLE_KEYS.includes(cd.k) ? ` (지금 ★${this.boldStar() + (cd.k === 'bigGambles' ? 2 : 0)} 이상)` : '';
        const since = (cd.k === 'gambles' || cd.k === 'bigGambles') && this.gambleFresh(key && s.captains && s.captains[key]) ? '공개 후 ' : '';
        return { ok: v >= cd.min, text: `${since}${STAT_NAMES_CAP[cd.k]}${ref} ${cd.k.endsWith('treak') ? '' : '누적 '}${own(v, cd.min)}` }; }
      case 'noDeath': { const v = s.day - (t.lastDeath || 0); return { ok: v >= cd.days, text: `최근 ${cd.days}일간 전사자 없음 (${Math.min(v, cd.days)}/${cd.days}일)` }; }
      // 합류 보상 숙련병(meritVet)은 세지 않는다 (plan §20 안 A: 진급 레벨로 와 바로 상급이 되어 빛의 사도 adv 13 을 채웠다). 보상이 꺼져 있으면 그런 대원이 없다
      case 'adv': { const v = s.mercs.filter((m) => m.adv && !m.meritVet).length; return { ok: v >= cd.min, text: `상급 이상 대원${CAPTAIN_MERIT.on ? ' (합류 보상 숙련병 제외)' : ''} ${own(v, cd.min)}` }; }
      case 'masters': { const v = s.mercs.filter((m) => m.master).length; return { ok: v >= cd.min, text: `최상급 대원 ${own(v, cd.min)}` }; }
      case 'bosses': { const v = Object.keys(s.bossDefeated).length; return { ok: v >= cd.min, text: `재앙급 괴물 토벌 ${own(v, cd.min)}` }; }
      case 'calamity': return { ok: !!(s.calamity || s.calamityDefeated), text: '재앙 세력이 대두함' };
      // 동시 영입 불가: 맞수가 이미 합류했으면 이룰 수 없다. cd.rivals 는 challengeOf 가 붙이는 반대쪽(세력 편 대장) 줄
      case 'apart': {
        const rivals = cd.rivals || this.factionCaptains(cd.f).filter((k) => k !== key);
        const caps = s.captains || {}, by = rivals.find((k) => caps[k] && caps[k].status === 'joined');
        const name = this.apartText(rivals), fac = cd.f ? `${FACTIONS[cd.f].short} 편 대장 ` : '';
        return by ? { ok: false, dead: true, text: `${fac}${name}${josa(name, '과', '와')} 동시 영입 불가 (${CAPTAINS[by].name} 합류함)` }
          : { ok: true, text: `${fac}${name}${josa(name, '과', '와')} 동시 영입 불가 (먼저 합류한 쪽만)` };
      }
      default: return { ok: false, text: '?' };
    }
  },
  challengeOf(key) {
    const ch = CAPTAIN_CHALLENGES[key];
    if (!ch) return null;
    // 세력 편 대장(맞수가 apart 를 가진 쪽)에게도 같은 줄을 보여 주고 판정한다
    const back = Object.keys(CAPTAIN_CHALLENGES).filter((k) => k !== key && CAPTAIN_CHALLENGES[k].conds.some((cd) => cd.t === 'apart' && this.factionCaptains(cd.f).includes(key)));
    const conds = ch.conds.map((cd) => this.evalCond(cd, key)).concat(back.length ? [this.evalCond({ t: 'apart', rivals: back }, key)] : []);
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
    s.mercs.push(m);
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
      ph.list.forEach((k) => { const cs = s.captains[k]; if (cs.status === 'locked') { cs.status = 'challenge'; cs.gb = this.gambleBase(); } });
      // 세계 2 봉인의 속삭임 (M6): 강화된 세력의 영웅(부장, 상태 키 'foe')으로 나가 있는 대장은 돌아올 자리를 과제로 바꿔 두고, 소문 목록에는 넣지 않는다
      ph.list.forEach((k) => { const cs = s.captains[k]; if (cs.status === 'foe' && cs.was === 'locked') { cs.was = 'challenge'; cs.gb = null; } });
      const heard = ph.list.filter((k) => s.captains[k].status !== 'foe');
      this.log(`새 영입 과제(${ph.name}): 용병대장 ${heard.length}명의 소문이 들려옵니다. 과제를 달성하면 그들이 길드를 찾아옵니다. (접수대 탭)`, 'event');
      s.pendingReports.push({ special: 'dialog', captain: heard[0] || ph.list[0], title: `영입 과제 — ${ph.name}`,
        lines: [[null, `길드의 명성이 퍼지자 이름난 용병대장들의 소문이 들려옵니다: ${heard.map((k) => `${CAPTAINS[k].title} ${CAPTAINS[k].name}`).join(', ')}.`],
          [null, '그들은 아무 길드에나 몸을 맡기지 않습니다. 저마다 길드가 증명해야 할 것이 있습니다.']],
        foot: '접수대 탭에서 대장별 영입 과제를 확인하세요. 조건을 모두 동시에 충족하면 그 대장이 찾아옵니다. 공개 후 기한을 넘기거나 불가능해지면 떠납니다.' });
    });
    // 과제 판정: 달성 → 대장이 찾아오고 영입 의뢰 시작 / 불가능 → 떠남
    Object.entries(s.captains).forEach(([key, cs]) => {
      if (cs.status !== 'challenge') return;
      // 공개일: 시기가 열린 날 같은 호출에서 적힌다. 옛 저장(공개일 없이 이미 과제 중)은 불러온 뒤 첫 판정일 — 플레이어가 손해 보지 않는 쪽
      if (cs.open == null) cs.open = s.day;
      // 과제를 새로 쓴 대장(이름이 바뀜): 옛 저장의 공개일로 새 기한을 재면 보지도 못한 기한에 떠나므로 불러온 날부터 다시 센다.
      // 12-03 마귀 사냥꾼 「재앙과 싸운 자」(기한 없음) → 「문틈의 사냥」(60일) — 과제 이름을 적지 않은 옛 저장은 이 대장만 해당
      const chName = CAPTAIN_CHALLENGES[key] && CAPTAIN_CHALLENGES[key].name;
      if (cs.chName !== chName && (cs.chName || key === 'demonhunter') && cs.open !== s.day) cs.open = s.day;
      cs.chName = chName;
      const ch = this.challengeOf(key);
      // 스카우팅 판의 소문 대장 넷 (§6.5): 과제를 이뤄도 스카우트가 소문을 찾을(cs.found) 때까지 'challenge' 에 머문다 — cs.ready = 처음 충족한 날,
      // 찾기 전에 조건이 깨지면 지운다 (보장 셈도). 멸망·맞수 합류(dead)는 아래 그대로 'lost'
      if (s.scoutRule && this.capScoutKey(key) && !cs.found) {
        if (ch.ok) { if (cs.ready == null) cs.ready = s.day; return; }
        if (cs.ready != null) this.capScoutUnready(key, cs);
      }
      if (ch.ok && s.scoutRule && SCOUT_RULES.capEvent.on) {
        // 스카우팅 판 (§6.4.1): 영입 의뢰 전투 대신 영입 이야기 — first 일 뒤 1장, gap 일마다 다음 장, 마지막 장 뒤 합류 (capEventStep)
        cs.status = 'pursuing';
        cs.pAt = s.day;
        cs.evAt = s.day + SCOUT_RULES.capEvent.first;
        this.log(`영입 과제 「${ch.name}」 달성! ${CAPTAINS[key].title} ${CAPTAINS[key].name}${josa(CAPTAINS[key].name, '이', '가')} 길드를 찾아왔습니다. 며칠 뒤 이야기가 이어지고, ${this.capEventNth(key)} 이야기 뒤 합류합니다.`, 'good');
        s.pendingReports.push({ special: 'dialog', captain: key, title: `${CAPTAINS[key].title} ${CAPTAINS[key].name}`, lines: CAPTAINS[key].intro,
          foot: `영입 과제 「${ch.name}」 달성 — ${SCOUT_RULES.capEvent.first}일 뒤 첫 영입 이야기가 이어지고, ${this.capEventNth(key)} 이야기 뒤 합류합니다 (출격 없음).` });
      } else if (ch.ok) {
        cs.status = 'pursuing';
        this.log(`영입 과제 「${ch.name}」 달성! ${CAPTAINS[key].title} ${CAPTAINS[key].name}${josa(CAPTAINS[key].name, '이', '가')} 길드를 찾아왔습니다. 영입 의뢰를 완수하면 합류합니다.`, 'good');
        s.pendingReports.push({ special: 'dialog', captain: key, title: `${CAPTAINS[key].title} ${CAPTAINS[key].name}`, lines: CAPTAINS[key].intro,
          foot: `영입 과제 「${ch.name}」 달성 — 영입 의뢰가 의뢰 목록에 올라옵니다.` });
      } else if (ch.dead) {
        cs.status = 'lost';
        cs.why = ch.conds.find((c) => c.dead).text;
        this.log(`${CAPTAINS[key].title} ${CAPTAINS[key].name}의 영입 과제를 이룰 수 없게 되었습니다. (${cs.why})`, 'bad');
      }
    });
    // 영입 의뢰 중인데 맞수가 먼저 합류했다 → 떠남 (게시된 영입 의뢰도 내림, 출격 중인 의뢰는 돌아와도 합류하지 않는다 — captainJoin)
    Object.entries(s.captains).forEach(([key, cs]) => {
      if (cs.status !== 'pursuing') return;
      const by = this.apartBlocker(key);
      if (by) this.apartLeave(key, by);
    });
    // 택한 대장의 영입 의뢰를 올린다 (스카우팅 판은 영입 이야기 — capEventStep, §6.4.1)
    Object.entries(s.captains).forEach(([key, cs]) => {
      if (cs.status !== 'pursuing') return;
      if (s.scoutRule && SCOUT_RULES.capEvent.on) { this.capEventStep(key, cs); return; }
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
      const c = this.makeContract({ province: ch.province, type: ch.type, issuer, enemy: ch.enemy, title: ch.title, level, size: 3 + this.contractSizeGrow(), reqSize: 3, noDeadline: true });
      c.capStory = { key, ch: cs.ch };
      c.expires = STORY_EXPIRES;
      c.reward = Math.round(c.reward * this.captainMerit(key).pay);
      c.rep *= 2;
      s.contracts.unshift(c);
      this.log(`영입 의뢰 「${ch.title}」 (${C.name} ${cs.ch + 1}/${C.chapters.length}장)이 올라왔습니다.`, 'event');
      s.pendingReports.push({ special: 'dialog', captain: key, title: `영입 의뢰: ${ch.title}`, lines: ch.before, foot: '아무 용병단이나 보낼 수 있습니다. 마감은 없습니다.' });
    });
  },

  // r: 합류하는 대장의 성장·성향 굴림에 쓸 임무 난수열 (resolveMission 이 넘긴다, Q35)
  completeCaptainChapter(story, r) {
    const s = this.state, C = CAPTAINS[story.key], cs = s.captains[story.key];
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
    cs.status = 'lost';
    cs.why = `${CAPTAINS[by].name}${josa(CAPTAINS[by].name, '과', '와')} 동시 영입 불가`;
    delete cs.was;
    s.contracts = s.contracts.filter((c) => !(c.capStory && c.capStory.key === key));
    this.log(`${C.title} ${C.name}${josa(C.name, '은', '는')} ${CAPTAINS[by].title} ${CAPTAINS[by].name}${josa(CAPTAINS[by].name, '이', '가')} 있는 길드에 들어오지 않겠다며 떠났습니다.`, 'bad');
  },

  captainJoin(key, before = [], r = Math.random) {
    const s = this.state, C = CAPTAINS[key], cs = s.captains[key], M = this.captainMerit(key);
    const by = this.apartBlocker(key);
    if (by) return this.apartLeave(key, by);
    const ph = this.captainPhase(key);
    const base = Math.max(ph ? ph.level : 2, this.rankIndex() * 2 + 2);
    // 보상 레벨은 각성(L20)을 넘기지 않는다: 원래 20 미만이면 19 에서 자름 (원래 20 이상이면 그대로)
    const level = M.lv ? (base >= 20 ? base : Math.min(base + M.lv, 19)) : base;
    const m = this.makeNamedCaptain(key, level, r);
    cs.status = 'joined';
    s.mercs.push(m);
    const gains = [];
    if (M.gear) { const it = this.makeUniqueItem(M.gear); s.inventory.push(it); gains.push(`이름 있는 장비 「${it.name}」`); }
    for (let i = 0; i < M.vet; i++) {
      const cls = CAPTAIN_CLASSES[key].style;
      if (this.bedsUsed() >= this.capacity()) {
        const g = this.unitHireCost(cls, true);
        s.gold += g; gains.push(`여관이 가득해 숙련병 대신 금화 +${g}`);
      } else {
        const u = this.makeVeteran(cls, this.veteranLevel(), r);   // 새 규칙 판: 10 넘는 숙련병은 승급된 채로 (lateCaps.vet)
        u.meritVet = 1;   // 영입 과제 「상급 이상 대원」 셈에서 뺀다 (plan §20 안 A)
        s.mercs.push(u); gains.push(`숙련 ${CLASSES[cls].name} ${u.name}(Lv.${u.level})`);
      }
    }
    if (M.rep) gains.push(`명성 +${this.addRep(M.rep)}`);
    this.log(`용병대장 ${C.title} ${m.name}(${this.className(m)}, Lv.${m.level})${josa(m.name, '이', '가')} 길드에 합류했습니다! 용병단을 맡기세요.${gains.length ? ` (합류 보상: ${gains.join(', ')})` : ''}`, 'good');
    s.pendingReports.push({ special: 'dialog', captain: key, title: `${C.title} ${C.name} 합류`, lines: [...before, ...C.join],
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
  // 맞수 대기로 멈춘 대장 (「이 대장을 맞이하기」 단추가 뜨는 대장)
  capEventHeld() {
    const caps = this.state.captains || {};
    return Object.keys(caps).filter((k) => caps[k].status === 'pursuing' && caps[k].hold);
  },
  // 다음 이야기까지 남은 날 (영입 이야기 중이 아니거나 멈췄으면 null)
  capEventLeft(key) {
    const cs = this.state.captains[key];
    if (!this.capEventOn() || !cs || cs.status !== 'pursuing' || cs.hold || cs.evAt == null) return null;
    return Math.max(0, cs.evAt - this.state.day);
  },
  // 합류 (마지막 장 + 합류 대화). auto: capEventStep 이 부름 / 아니면 「이 대장을 맞이하기」 단추 — 멈춘(hold) 대장만.
  // 합류 굴림 r = 소금 (0x6a6f69, 대장 번호) — 같은 저장·같은 날이면 화면·순서와 무관하게 같은 대장. 맞수는 다음 checkCaptains 의 떠남 고리가 보낸다
  capEventJoin(key, auto) {
    const s = this.state, cs = s.captains && s.captains[key], C = CAPTAINS[key];
    if (!this.capEventOn() || !cs || cs.status !== 'pursuing') return false;
    if (!auto && !cs.hold) return false;
    const i = Math.min(cs.ch, C.chapters.length - 1), ch = C.chapters[i];
    delete cs.hold;
    delete cs.evAt;
    cs.ch = C.chapters.length;
    const r = Stats.rng(Stats.mix(s.unitSalt || 1, 0x6a6f69, Object.keys(CAPTAINS).indexOf(key)));
    this.captainJoin(key, ch ? [...ch.before, this.capBridgeLine(key, i), ...ch.after] : [], r);
    if (cs.status === 'joined') cs.jAt = s.day;   // 합류한 날 (측정용 — 전사하면 status 는 'lost' 가 된다)
    if (!auto) {
      // 단추로 맞이함: 맞수를 바로 떠나보낸다 (다음 날 checkCaptains 를 기다리지 않게 — 같은 떠남 고리)
      Object.entries(s.captains).forEach(([k, c]) => { if (c.status === 'pursuing') { const by = this.apartBlocker(k); if (by) this.apartLeave(k, by); } });
      this.saveManagement();
    }
    return s.captains[key].status === 'joined';
  },
  // 봇 (난수 없음, §6.4.1): 멈춘 대장 가운데 맞수 무리에서 먼저 pursuing 이 된 쪽 (같으면 키 순서). 그쪽이 아직 멈추지 않았으면 기다림 → null
  capEventBotPick() {
    const caps = this.state.captains || {};
    const first = (ks) => ks.slice().sort((a, b) => ((caps[a].pAt || 0) - (caps[b].pAt || 0)) || (a < b ? -1 : a > b ? 1 : 0))[0];
    for (const k of this.capEventHeld().sort()) {
      const best = first([k, ...this.capEventRivals(k)]);
      if (best === k) return k;
      if (caps[best] && caps[best].hold) return best;
    }
    return null;
  },

  // ───────── 스카우팅 판 소문 대장 넷 (§6.5) ─────────
  capScoutKey(key) { return SCOUT_RULES.capScout.keys.includes(key); },
  capScoutKeys() { return SCOUT_RULES.capScout.keys.slice(); },
  // 찾기 전에 조건이 깨짐: 충족한 날과 보장 셈을 지운다
  capScoutUnready(key, cs) {
    delete cs.ready;
    const w = this.state.scout && this.state.scout.wait;
    if (w && w.caps) delete w.caps[key];
  },
});
