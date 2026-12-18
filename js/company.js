// 용병단: 길드 직속 용병단과 외부 계약 용병단
'use strict';

// 용병단은 소수 정예다: 용병대장 1 + 부관 1 + 대원 3명 = 5명 (주인 2026-12-02 「추천대로」, docs/plans/2026-12-02_company5_captain_lieutenant.md §1)
// 사무실(옛 병영) 단계와 상관없이 처음부터 다섯 자리가 열린다 (사무실은 용병단 수만 늘린다). 부관 칸: 특별 용병·세력 정예는 부관 키트, 일반 대원은 「대리 부관」(자기 키트)
const SQUAD_MAX = 5;          // 한 용병단(전투 부대)의 최대 인원
const MAX_DISPATCH = 3;       // 한 의뢰에 보낼 수 있는 용병단 수 (직속 + 외부)
const KINGS_SLOTS = 4;       // 최종 결전 사천왕 (paceRule 4 판의 c.kings) 만: 직속 용병단 4개까지 (docs/plans/2026-12-05_final_battle_four_kings.md §4.1)
const EXT_TERM_DAYS = 28;    // 외부 용병단 계약·재계약 한 번의 기간 (4주 — 유지비 4번, COST)
const EXT_SIZE = [4, 5];      // 외부 용병단 인원 범위 (5인 용병대 전에는 3~4)
const AIDE_ROLL_MUL = 1.25;   // 굴림 판정: 부관 키트(특별 용병·정예가 부관 칸)의 전투력 배율 (설계안 §6. 대리 부관은 1)
// 머릿수가 줄어든 만큼 한 사람의 몫이 크다 (용병단이 4~9명이던 시절과 전력·보수를 맞춘다)
const SQUAD_POWER = 1.3;      // 직속 용병단 전투력 배율
const EXT_MEMBER_MUL = 1.4;   // 외부 용병단 단원 한 명의 전투력·몸값 배율

Object.assign(Game, {
  // ───────── 공통 ─────────
  company(id) { return this.state.companies.find((c) => c.id === id); },
  ownCompanies() { return this.state.companies.filter((c) => c.own); },
  extCompanies() { return this.state.companies.filter((c) => !c.own); },
  members(c) { return this.state.mercs.filter((m) => m.companyId === c.id); },
  reserve() { return this.state.mercs.filter((m) => m.companyId == null); },
  companyBusy(c) { return !!c.missionId; },
  maxCompanies() { return facCompanies(this.facT(),this.state.facilities.barracks); },
  // 용병단 = 용병대장 1 + 부관 1 + 대원 3 (사무실 단계와 상관없다, Q1)
  unitSlots() { return 3; },
  companySize() { return 1 + 1 + this.unitSlots(); },
  captainOf(c) { return this.members(c).find((m) => this.isCaptain(m)) || null; },
  // 부관: 회사가 안다 (c.aideId). 남는 대장은 부관이 될 수 없다 (Q4)
  aideOf(c) {
    if (!c || c.aideId == null) return null;
    const m = this.state.mercs.find((x) => x.id === c.aideId);
    return m && m.companyId === c.id && !this.isCaptain(m) ? m : null;
  },
  isAide(m, c) { c = c || (m && m.companyId != null ? this.company(m.companyId) : null); return !!(c && m && this.aideOf(c) === m); },
  canAide(m) { return !!m && !this.isCaptain(m); },               // 누구나 부관 칸에 설 수 있다 (일반 대원은 대리 부관, Q2)
  hasAideKit(m) { return !!m && !this.isCaptain(m) && (!!m.officer || !!m.hcls || !!(m.elite && ELITE_AIDE[m.elite])); },   // 특별 용병·정예·정식 임명자
  // 대원 칸 (대장·부관 제외)
  unitsOf(c) { const a = this.aideOf(c); return this.members(c).filter((m) => !this.isCaptain(m) && m !== a); },
  // 이 단원이 이 용병단에 들어갈 자리 (slot: 'aide' | 'member', 없으면 빈 자리 아무 데나). 들어갈 수 없으면 이유, 있으면 null
  slotProblem(m, c, slot) {
    if (this.isCaptain(m)) {
      if (slot === 'aide') return '용병대장은 부관 자리에 설 수 없습니다.';
      const cap = this.captainOf(c);
      return cap && cap.id !== m.id ? `이미 용병대장 ${cap.name}${josa(cap.name, '이', '가')} 이끌고 있습니다.` : null;
    }
    const aide = this.aideOf(c);
    const aideFull = aide && aide.id !== m.id;
    const unitsFull = this.unitsOf(c).filter((x) => x.id !== m.id).length >= this.unitSlots();
    if (slot === 'aide') return aideFull ? `부관 자리에 이미 ${aide.name}${josa(aide.name, '이', '가')} 있습니다.` : null;
    if (slot === 'member') return unitsFull ? `대원 정원이 가득 찼습니다. (최대 ${this.unitSlots()}명)` : null;
    return unitsFull && aideFull ? `정원이 가득 찼습니다. (부관 1 + 대원 ${this.unitSlots()}명)` : null;
  },
  // 자리를 정하지 않고 배속할 때의 자리: 특별 용병·정예는 빈 부관 칸 먼저, 그 밖에는 대원 칸 먼저 (차면 빈 부관 칸 — 대리 부관)
  autoSlot(m, c) {
    if (this.isCaptain(m)) return 'captain';
    const aideFree = !this.slotProblem(m, c, 'aide'), memberFree = !this.slotProblem(m, c, 'member');
    if (this.hasAideKit(m) && aideFree) return 'aide';
    return memberFree ? 'member' : aideFree ? 'aide' : null;
  },
  companyCost() { return 80 + this.ownCompanies().length * 120; },

  uniqueCompanyName() {
    const used = new Set([...this.state.companies, ...this.state.market].map((c) => c.name));
    let n = pick(COMPANY_NAME_A), guard = 0;
    while (used.has(`${n} 용병단`) && guard++ < 50) n = pick(COMPANY_NAME_A);
    const base=n;
    for(let i=2;used.has(`${n} 용병단`);i++)n=base+' 제'+i;
    return `${n} 용병단`;
  },

  // ───────── 직속 용병단 ─────────
  createCompany(free) {
    const s = this.state;
    if (!free) {
      if (this.ownCompanies().length >= this.maxCompanies()) return this.toast('사무실을 증축해야 용병단을 더 둘 수 있습니다.');
      const cost = this.companyCost();
      if (s.gold < cost) return this.toast('금화가 부족합니다.');
      s.gold -= cost;
    }
    const used = new Set(this.ownCompanies().map((c) => c.color));
    const color = COMPANY_COLORS.find((c) => !used.has(c)) || pick(COMPANY_COLORS);
    // (P1.5) 비서: 창설 응집력 20 → 25/30/35 (s.staff 판만)
    const co = { id: s.nextId++, own: true, name: this.uniqueCompanyName(), color, leaderId: null, aideId: null, cohesion: s.staff ? 20 + this.staffFx('secretary', 'found') : 20, wins: 0, losses: 0, missionId: null };
    s.companies.push(co);
    if (!free) { this.log(`길드 직속 「${co.name}」${josa(co.name, '을', '를')} 창설했습니다.`, 'good'); this.saveManagement(); }
    return co;
  },

  disbandCompany(id) {
    const s = this.state, c = this.company(id);
    if (!c || !c.own || c.missionId) return;
    this.members(c).forEach((m) => { m.companyId = null; });
    s.companies = s.companies.filter((x) => x.id !== id);
    this.log(`「${c.name}」${josa(c.name, '을', '를')} 해산했습니다. 단원들은 예비 인원이 됩니다.`);
    this.saveManagement();
  },

  renameCompany(id, name) {
    const c = this.company(id);
    if (c && name) { c.name = name; this.saveManagement(); }
  },

  // 단원을 용병단에 배속 (companyId null 이면 예비 인원으로). slot: 'aide' | 'member' (없으면 autoSlot)
  // 같은 용병단 안에서 자리만 바꿀 때는 setAide (결속도가 떨어지지 않는다)
  assign(mercId, companyId, slot) {
    const m = this.state.mercs.find((x) => x.id === mercId);
    if (!m || m.status === 'quest') return;
    if (companyId != null) {
      const c = this.company(companyId);
      if (!c || !c.own || c.missionId) return;
      if (m.companyId === companyId && slot) return this.setAide(companyId, slot === 'aide' ? m.id : null, m.id);
      const why = this.slotProblem(m, c, slot);
      if (why) return this.toast(why);
      slot = slot || this.autoSlot(m, c);
    }
    this.leaveCompany(m, 8);
    m.companyId = companyId;
    if (companyId != null) {
      const c = this.company(companyId);
      // 손발을 맞춰 온 용병단에 새 얼굴이 들어오면 흔들린다. (P1.5) 비서: −6 → −4/−2/0 (s.staff 판만)
      if (c.wins + c.losses > 0) c.cohesion = Math.max(0, c.cohesion - (this.state.staff ? Math.max(0, 6 - this.staffFx('secretary', 'coh')) : 6));
      if (this.isCaptain(m)) c.leaderId = m.id; // 용병대장이 단장을 맡는다
      else if (slot === 'aide') c.aideId = m.id;
    }
    this.saveManagement();
  },
  // 같은 용병단 안에서 부관을 정한다: mercId 를 부관으로 (지금 부관은 대원 칸으로 — 자리를 맞바꾼다). mercId null 이면 부관 who(없으면 지금 부관)를 대원 칸으로
  setAide(companyId, mercId, who) {
    const c = this.company(companyId);
    if (!c || !c.own || c.missionId) return;
    const cur = this.aideOf(c);
    if (mercId == null) {
      if (!cur || (who != null && cur.id !== who)) return;
      if (this.unitsOf(c).length >= this.unitSlots()) return this.toast(`대원 정원이 가득 찼습니다. (최대 ${this.unitSlots()}명)`);
      c.aideId = null;
    } else {
      const m = this.members(c).find((x) => x.id === mercId);
      if (!m) return;   // 이 용병단 단원이 아니다 (다른 용병단에서 데려오려면 assign)
      if (!this.canAide(m)) return this.toast('용병대장은 부관 자리에 설 수 없습니다.');
      if (m.status === 'quest') return;
      c.aideId = m.id;   // 지금 부관은 m 이 비운 대원 칸으로 간다 (인원은 그대로)
    }
    this.saveManagement();
  },

  // 용병단에서 빠질 때: 결속도 하락, 단장 교체, 부관 자리 비움
  leaveCompany(m, cohesionLoss) {
    const c = m.companyId != null && this.company(m.companyId);
    if (!c) return;
    c.cohesion = Math.max(0, c.cohesion - cohesionLoss);
    m.companyId = null;
    if (c.leaderId === m.id) c.leaderId = null; // 대원은 단장을 대신할 수 없다
    if (c.aideId === m.id) c.aideId = null;
  },

  leader(c) { return this.state.mercs.find((m) => m.id === c.leaderId && m.companyId === c.id) || null; },
  cohesionMul(c) { return 0.9 + c.cohesion * 0.002; },
  // 대장의 지휘: 함께 출격한 대장이 없으면 -15%
  // battle: 전투 능력치 쪽(js/stats.js parts) — 영웅 지휘 보조는 전투에선 오라 패시브가 맡으므로 굴림 보조항을 빼고 센다
  leaderMul(c, type, ms, contract, battle) {
    const l = this.leader(c);
    const hc = !battle && this.heroPace() ? this.heroCmdMul(c, type, ms) : null;
    if (!l || (ms && !ms.includes(l))) return hc ? hc.noLead : 0.85;
    const lead = this.leadOf(l), k = this.leadScale(l);
    const vsCal = lead.vsCalamity && contract && (this.isCalamity(contract.target) || contract.boss || contract.final) ? lead.vsCalamity : 0;
    const v = 1 + Math.min(l.level, this.lvT().leadCap ?? CAPTAIN_CAP) * 0.004 + ((lead.power || 0) + ((type && lead.types && lead.types[type]) || 0) + vsCal) * k;
    const experience = this.commandExperience(l) + this.liaisonBonus(c, ms);
    const advisor = this.yearTurns && this.state.alumni?.some(a => a.duty === '고문') ? 2 : 0;
    return (hc ? v * hc.mul : v) * (1 + (experience + advisor) / 100);
  },
  // 영웅 개편 판의 2장 지휘 보조 (굴림): 2장 이상 영웅이 함께 출격하면 ×1.03, 그 영웅의 장기 의뢰면 +0.02. 대장 없는 출격 0.85 → 0.92 (오스윈 0.95).
  // 같은 용병단에 둘이면 큰 것 하나. 없으면 null
  heroCmdMul(c, type, ms) {
    let best = null;
    (ms || this.members(c)).forEach((m) => {
      const R = m.hcls && this.heroRewards(m);
      if (!R || !R.cmd || Math.max(this.heroCh(m), this.heroIdx(m) >= 3 ? 3 : 0) < 2) return;
      const mul = 1.03 + (type && R.cmd.types && R.cmd.types.includes(type) ? 0.02 : 0), noLead = R.cmd.noLead || 0.92;
      if (!best) best = { mul, noLead };
      else { best.mul = Math.max(best.mul, mul); best.noLead = Math.max(best.noLead, noLead); }
    });
    return best;
  },
  // 대장의 직업별 지휘 보너스 (해당 기본 직업 대원에게)
  memberLeadMul(c, m, ms) {
    const l = this.leader(c);
    if (!l || l === m || (ms && !ms.includes(l))) return 1;
    const lead = this.leadOf(l);
    return 1 + ((lead.cls && lead.cls[m.cls]) || 0) * this.leadScale(l);
  },

  // 파견 가능한 단원(부상자 제외)
  availableMembers(c) { return this.members(c).filter((m) => m.status === 'idle'); },

  // 정원을 넘는 대원을 예비 인원으로 돌린다 (옛 저장의 큰 용병단 등). 대원 칸(부관 제외)만 센다 — 부관은 따로 한 자리.
  // 대장·부관은 빼지 않고, 특별 용병은 마지막까지 남기며, 레벨이 낮은 대원부터 뺀다. 출격 중인 단원은 귀환 후에 정리한다.
  trimCompany(c) {
    const over = this.unitsOf(c).length - this.unitSlots();
    if (over <= 0) return [];
    const out = this.unitsOf(c).filter((m) => m.status !== 'quest')
      .sort((a, b) => (a.hero ? 1 : 0) - (b.hero ? 1 : 0) || a.level - b.level || a.id - b.id)
      .slice(0, over);
    out.forEach((m) => { m.companyId = null; });
    return out;
  },
  // 5인 용병대로 옮긴 옛 저장의 부관 고르기 (한 번): 대원 칸의 특별 용병(레벨 높은 순) → 없으면 부관 키트가 있는 정예 → 없으면 빈 칸. 고른 단원 (없으면 null)
  pickAide(c) {
    delete c.aidePick;
    if (this.aideOf(c)) return null;
    const cand = this.unitsOf(c);
    const best = (list) => list.sort((a, b) => b.level - a.level || a.id - b.id)[0];
    const m = best(cand.filter((x) => x.hcls)) || best(cand.filter((x) => this.hasAideKit(x)));
    c.aideId = m ? m.id : null;
    return m || null;
  },
  // 저장을 불러올 때: 용병단 크기 규칙(대장 1 + 부관 1 + 대원 3, 외부 4~5명)에 맞춘다. 몇 번을 돌려도 결과가 같다.
  //  매번: 부관(c.aideId)이 그 용병단의 대장 아닌 단원을 가리키는지(아니면 비움), 대원 칸 ≤ 3 (넘치면 trimCompany)
  //  한 번(s.company5): 5인 용병대로 옮길 때 — 용병단마다 대원 가운데 특별 용병(레벨 높은 순) → 없으면 정예 → 없으면 빈 칸을 부관으로 (pickAide).
  //  누구도 예비 인원으로 옮기지 않는다 (Q3). 출격 중인 용병단은 그대로 두고 c.aidePick 을 달아 귀환하는 날 고른다 (contract.js).
  //  외부 용병단은 정원 +1 과 그만큼의 계약금·유지비 (공짜로 1명 늘지 않게), 게시판에 걸린 의뢰의 권장 인원은 새 의뢰처럼 +1 (구호 의뢰 제외)
  normalizeCompanies() {
    const s = this.state;
    const moved = [];
    this.ownCompanies().forEach((c) => {
      if (c.aideId != null && !this.aideOf(c)) c.aideId = null;
    });
    const home = (c) => !c.missionId && !this.members(c).some((m) => m.status === 'quest');
    if (!s.company5) {
      const picked = [], later = [];
      this.ownCompanies().forEach((c) => {
        if (this.aideOf(c)) return;
        if (!home(c)) { c.aidePick = 1; later.push(c); return; }
        const m = this.pickAide(c);
        if (m) picked.push(`${m.name}(「${c.name}」)`);
      });
      // 게시판의 의뢰: 새로 올라오는 의뢰와 권장 인원을 맞춘다 (아래 상한 맞춤이 결전·최종 결전을 새 크기로 자른다)
      const grow = this.contractSizeGrow();
      (s.contracts || []).forEach((q) => {
        if (q.relief) return;
        q.size = q.final ? (q.kings ? KINGS_SIZE : FINAL_SIZE) : q.campaign ? this.campaignSize(q.campaign.slots) : Math.min(SQUAD_MAX, (q.size || 0) + grow);
      });
      if (this.ownCompanies().length) {
        this.log(`용병단 편제 개편: 용병단은 이제 대장 1명 · 부관 1명 · 대원 ${this.unitSlots()}명 (최대 ${this.companySize()}명)입니다.`
          + (picked.length ? ` 부관: ${picked.join(', ')}.` : '')
          + (later.length ? ` 출격 중인 ${later.map((c) => `「${c.name}」`).join(', ')}${josa(later[later.length - 1].name, '은', '는')} 귀환하면 부관을 정합니다.` : '')
          + ' 빈 부관 칸에는 특별 용병·세력 정예(부관 키트)나 일반 대원(대리 부관)을 세울 수 있습니다.', 'event');
      }
    }
    // 옮길 때 출격 중이던 용병단: 돌아와 있으면 지금 고른다 (귀환하는 날 contract.js 가 먼저 고른다)
    this.ownCompanies().forEach((c) => { if (c.aidePick && home(c)) this.pickAide(c); });
    this.ownCompanies().forEach((c) => moved.push(...this.trimCompany(c)));
    if (moved.length) {
      this.log(`용병단 편제 개편: 용병단은 대장 1명, 부관 1명과 대원 ${this.unitSlots()}명까지입니다. ${moved.map((m) => m.name).join(', ')}${josa(moved.map((m) => m.name).join(', '), '이', '가')} 예비 인원으로 옮겨졌습니다.`, 'event');
    }
    const away = this.ownCompanies().filter((c) => c.missionId && this.unitsOf(c).length > this.unitSlots());
    if (away.length) {
      this.log(`용병단 편제 개편: 출격 중인 ${away.map((c) => `「${c.name}」`).join(', ')}${josa(away[away.length - 1].name, '은', '는')} 귀환하면 정원을 넘는 대원을 예비 인원으로 옮깁니다.`, 'event');
    }
    // 외부 용병단(계약 중·시장): 4명까지 줄이고 계약금·유지비를 한 번만 다시 매긴다.
    // 단원 한 명의 몫이 EXT_MEMBER_MUL 배가 되었으니, 값도 (새 인원 × 배율 / 옛 인원) 비율로 고친다. (4 = 그때의 외부 용병단 최대 인원)
    if (!s.squadRule) {
      [...this.extCompanies(), ...(s.market || [])].forEach((c) => {
        const oldMax = Math.max(1, c.maxSize || c.size || 1);
        c.maxSize = Math.min(oldMax, 4);
        c.size = Math.min(c.size, c.maxSize);
        const k = (c.maxSize * EXT_MEMBER_MUL) / oldMax;
        c.signFee = Math.round(c.signFee * k);
        c.upkeep = Math.round(c.upkeep * k);
      });
      s.squadRule = 1;
    }
    // 5인 용병대 (한 번): 외부 용병단 정원 +1 (EXT_SIZE 3~4 → 4~5). 지금 인원은 그대로 — 주마다 한 명씩 채운다 (weeklyCompanies).
    // 계약금·유지비는 (새 정원 / 옛 정원) 비율로 한 번 다시 매긴다
    if (!s.company5) {
      [...this.extCompanies(), ...(s.market || [])].forEach((c) => {
        const oldMax = Math.max(1, c.maxSize || c.size || 1), newMax = Math.min(EXT_SIZE[1], oldMax + 1);
        c.maxSize = newMax;
        c.signFee = Math.round(c.signFee * newMax / oldMax);
        c.upkeep = Math.round(c.upkeep * newMax / oldMax);
      });
      s.company5 = 1;
    }
    // 이미 게시된 의뢰의 권장 인원도 새 규칙에 맞춘다
    [...(s.contracts || []), ...(s.missions || []).map((mi) => mi.contract)].forEach((q) => {
      const cap = q.final ? (q.kings ? KINGS_SIZE : FINAL_SIZE) : q.campaign ? this.campaignSize(q.campaign.slots) : SQUAD_MAX;
      if (q.size > cap) q.size = cap;
    });
    return moved;
  },

  // ───────── 외부 용병단 ─────────
  makeExtCompany() {
    const s = this.state, r = this.rankIndex();
    const late = this.lateGame() ? 4 : 0; // 재앙 이후엔 노련한 용병단도 시장에 나온다
    const level = clamp(Math.max(this.lateFloor('ext'), rand(Math.max(1, Math.round(r * 1.6)) + late, Math.round(r * 1.6) + 3 + late)), 1, this.lateCap('ext'));   // 새 규칙 판: max(22, 기대 − 8)
    const size = rand(EXT_SIZE[0], EXT_SIZE[1]);
    const disposition = pick(['gold', 'gold', 'honor', 'faction', 'faction']);
    const sympathy = disposition === 'faction' ? pick(FACTION_KEYS) : null;
    const cls = pick(Object.keys(CLASSES));
    const { signFee, upkeep } = this.extFees(level, size);
    const share = disposition === 'gold' ? rand(35, 40) : disposition === 'honor' ? rand(22, 28) : rand(20, 30);
    const name = this.uniqueCompanyName();
    return {
      id: s.nextId++, own: false, name, color: pick(COMPANY_COLORS),
      captain: { name: pick(NAMES), cls, look: { cls, skin: pick(SKIN_TONES), hair: pick(HAIR_COLORS), longHair: Math.random() < 0.3 } },
      level, size, maxSize: size, specialty: pick(COMPANY_SPECIALTIES), disposition, sympathy,
      loyalty: rand(50, 65), share, signFee, upkeep,
      contractEnd: 0, wins: 0, losses: 0, missionId: null,
    };
  },

  // 계약금·유지비: 단원 한 명이 직속 단원 못지않은 정예라 머릿수당 값이 비싸다
  extFees(level, size) {
    const base = (12 + level * 9) * size * EXT_MEMBER_MUL;
    return { signFee: Math.round(base * 1.4), upkeep: Math.round(base * 0.55) };
  },

  // 외부 용병단 시장을 맡는 시설: 스카우팅 판 사무실(barracks), 아니면 길드 접수대(tavern). 사무실을 증축해도 시장을 바로 다시 뽑지 않는다 (2주 주기 그대로)
  marketFac() { return this.state.scoutRule ? 'barracks' : 'tavern'; },
  // 시장 곳 수: 2 + ⌊맡은 시설 단계 / 2⌋ (스카우팅 판은 사무실 — 주인 12-07 답 3, 같은 식이라 최대 4곳 그대로). 끈 판은 같은 count (세계 난수 소비 같음)
  marketCount() { const M = this.facT().tavern.market; return M[0] + Math.floor(this.state.facilities[this.marketFac()] / M[1]); },
  refreshMarket() {
    const s = this.state;
    const count = this.marketCount();
    s.market = [];
    for (let i = 0; i < count; i++) s.market.push(this.makeExtCompany());
  },

  extPerMember(c) { return Math.round((16 + c.level * 7) * EXT_MEMBER_MUL); },
  extPower(c, type) {
    const spec = c.specialty === type || (c.specialty === 'defense' && type === 'warDefense') ? 1.2 : 1;
    return Math.round(c.size * this.extPerMember(c) * spec * (0.9 + c.loyalty * 0.002));
  },

  // 대상 세력에 동조하는 용병단은 출격을 거부할 수 있다
  extRefusal(c, contract) {
    if (this.extExpired(c)) return '계약 만료 — 새 출격은 맡지 않습니다';   // COST: 만료 뒤에는 하던 임무만 마친다
    if (c.disposition === 'faction' && contract.target && c.sympathy === contract.target && c.loyalty < 75) {
      return `「${FACTIONS[c.sympathy].name}」에 동조하는 용병단이라 거부합니다 (충성도 75 필요)`;
    }
    if (c.disposition === 'honor' && (contract.type === 'sabotage') && c.loyalty < 60) {
      return '명예를 중시해 공작 의뢰를 거부합니다 (충성도 60 필요)';
    }
    return null;
  },

  companyTerm() { return this.yearTurns ? 4 : EXT_TERM_DAYS; },
  contractCompany(id) {
    const s = this.state;
    const c = s.market.find((x) => x.id === id);
    if (!c) return;
    if (s.gold < c.signFee) return this.toast('금화가 부족합니다.');
    s.gold -= c.signFee;
    s.market = s.market.filter((x) => x.id !== id);
    c.contractEnd = s.day + this.companyTerm();
    c.paysLeft = EXT_TERM_DAYS / 7;   // COST: 이 계약으로 낼 주간 유지비 횟수 (4) — 정산마다 하나씩 줄고, 0 이면 더 내지 않는다
    s.companies.push(c);
    this.log(`외부 용병단 「${c.name}」${josa(c.name, '과', '와')} 4주 계약을 맺었습니다. (계약금 -${c.signFee}, 주간 유지비 ${c.upkeep}, 보상 몫 ${c.share}%)`, 'good');
    this.saveManagement();
  },

  renewCost(c) { return Math.round(c.signFee * (1.3 - c.loyalty / 200)); },
  renewCompany(id) {
    const s = this.state, c = this.company(id);
    if (!c || c.own) return;
    if (c.loyalty < 30) return this.toast('충성도가 낮아 재계약을 거부합니다.');
    const cost = this.renewCost(c);
    if (s.gold < cost) return this.toast('금화가 부족합니다.');
    s.gold -= cost;
    c.paysLeft = this.upkeepPaysLeft(c) + EXT_TERM_DAYS / 7;   // COST: 남은 횟수 + 4 (만료 뒤 임무 중 재계약이면 0 + 4) — 새 계약과 같은 셈
    c.contractEnd = Math.max(c.contractEnd, s.day) + this.companyTerm();
    c.loyalty = Math.min(100, c.loyalty + 5);
    this.log(`「${c.name}」${josa(c.name, '과', '와')} 재계약했습니다. (-${goldNum(cost)} 금화)`);
    this.saveManagement();
  },

  releaseCompany(id, reason = '계약이 끝나 떠났습니다.', kind = '') {
    const s = this.state, c = this.company(id);
    if (!c || c.own || c.missionId) return;
    s.companies = s.companies.filter((x) => x.id !== id);
    this.log(`외부 용병단 「${c.name}」${josa(c.name, '이', '가')} ${reason}`, kind);
    this.emit();
  },

  // 외부 용병단의 주간 유지비 합 (계약 단가 — 봇의 금고 기준 등). 정산에서 실제로 내는 몫은 paydayUpkeepTotal
  weeklyUpkeepTotal() { return this.extCompanies().reduce((sum, c) => sum + c.upkeep, 0); },

  // ───────── COST (D40 · Q97 1번): 외부 용병단 계약 기간과 유지비 ─────────
  // 4주 계약은 어느 요일에 맺어도 유지비를 정확히 4번 낸다: 계약한 날 뒤 ~ 만료일(그날 포함)의 정산일마다 한 번, 횟수는 계약한 주 수까지(c.paysLeft).
  // 만료일에 대기 중이면 그날 떠난다 (날짜가 넘어갈 때 — 만료일이 정산일이면 마지막 유지비를 낸 뒤). 만료일에 출격 중이면 그 임무만 마치고
  // 돌아온 날 떠나며, 만료 뒤 정산의 유지비는 없다. 만료 뒤에는 새 출격을 맡지 않는다 (extRefusal 「계약 만료」).
  // c.paysLeft 가 없는 옛 저장은 날짜 규칙만 (만료일 뒤 정산은 내지 않음)
  extExpired(c, day = this.state.day) { return !!c && !c.own && day >= c.contractEnd; },
  upkeepDue(c, payDay) { return !c.own && payDay <= c.contractEnd && (c.paysLeft == null || c.paysLeft > 0); },
  // payDay 정산에 낼 외부 용병단 유지비 (기본: 다음 정산 — 오늘이 정산일이면 오늘은 이미 끝났으므로 7일 뒤)
  paydayUpkeepTotal(payDay = this.nextPaydayDay()) { return this.extCompanies().reduce((sum, c) => sum + (this.upkeepDue(c, payDay) ? c.upkeep : 0), 0); },
  // 앞으로 낼 유지비 정산일 (오늘 뒤 ~ 만료일, 남은 횟수까지) — 계약 화면의 「남은 유지비 n회 · 마지막 d일」
  upkeepDays(c) {
    const out = [], cap = c.paysLeft == null ? Infinity : c.paysLeft;
    for (let d = this.nextPaydayDay(); d <= c.contractEnd && out.length < cap; d += this.yearTurns ? 1 : 7) out.push(d);
    return out;
  },
  upkeepPaysLeft(c) { return this.upkeepDays(c).length; },
  // 지금 4주 계약을 맺으면 유지비를 낼 날 (시장 카드)
  upkeepDaysIfSigned() { const out = []; for (let d = this.nextPaydayDay(); out.length < EXT_TERM_DAYS / 7; d += this.yearTurns ? 1 : 7) out.push(d); return out; },
  // 만료된 대기 외부 용병단을 내보낸다 (날마다 — 정산일은 weeklyCompanies 에서 정산 뒤). 출격 중이면 돌아온 날
  expireCompanies() {
    this.extCompanies().forEach((c) => {
      if (this.extExpired(c) && !c.missionId) this.releaseCompany(c.id, c.loyalty >= 30 ? '계약 기간이 끝나 떠났습니다.' : '불만을 품고 계약 종료와 함께 떠났습니다.');
    });
  },

  // 주마다 (정산 뒤): 외부 용병단 충원, 계약 만료
  weeklyCompanies() {
    this.extCompanies().forEach((c) => { if (c.size < c.maxSize) c.size++; });
    this.expireCompanies();
  },

  // 임무 후 외부 용병단 변화
  // lostN: 전투 모드에서 실제로 잃은 인원 (없으면 옛 굴림)
  // levelRoll: 이긴 뒤 레벨이 오르는지 (30%) 굴리는 난수열. 귀환 때는 임무·용병단별 난수열을 받는다 (Q35, js/contract.js missionRng)
  extAfterMission(c, outcome, contract, lostN, lossRoll = Math.random, levelRoll = Math.random) {
    const won = outcome === 'great' || outcome === 'success';
    let d = { great: 8, success: 5, fail: -8, disaster: -15 }[outcome];
    if (c.disposition === 'honor' && won && contract.cat === 'conflict' && contract.type !== 'sabotage') d += 3;
    if (c.disposition === 'faction' && c.sympathy === contract.issuer && won) d += 5;
    if (c.disposition === 'faction' && c.sympathy === contract.target) d -= 15;
    c.loyalty = clamp(c.loyalty + d, 0, 100);
    if (won) { c.wins++; if (levelRoll() < 0.3) c.level++; } else c.losses++;
    let lost = 0;
    if (lostN != null) lost = lostN;
    else {
      if (outcome === 'fail' && lossRoll() < 0.35) lost = 1;
      if (outcome === 'disaster') lost = 1 + Math.floor(lossRoll() * 2);
    }
    c.size = Math.max(0, c.size - lost);
    c.missionId = null;
    if (c.size === 0) {
      this.state.companies = this.state.companies.filter((x) => x.id !== c.id);
      this.log(`외부 용병단 「${c.name}」${josa(c.name, '이', '가')} 괴멸했습니다.`, 'bad');
    }
    return lost;
  },
});
