// 세력, 영토, 전쟁, 세계 진행
'use strict';

const relKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
// 패권국 수도: 길드가 낀 결전은 장악도가 이 값 이하일 때만 수도를 넘긴다 (그 위면 장악도만 이만큼 깎인다)
const CAPITAL_FALL_AT = 40;

const WAR_CHEST_COOLDOWN = 7, WAR_CHEST_LIMIT = 20;
const WAR_CHEST_TIERS = [
  { label: '소', gold: 3000, mod: -2, standing: 3 },
  { label: '중', gold: 8000, mod: -5, standing: 6 },
  { label: '대', gold: 20000, mod: -10, standing: 10 },
];

Object.assign(Game, {
  warChestOpen() {
    const s = this.state;
    return !!s.calamity && !s.oath && !s.over;
  },
  warChestTargets() {
    if (!this.warChestOpen()) return [];
    const enemies = this.warsOf(this.state.calamity);
    // Stable sort preserves FACTION_KEYS order on ties.
    return FACTION_KEYS.filter(f => enemies.includes(f) && !FACTIONS[f].neutral && this.willHire(f) && this.provincesOf(f).length)
      .sort((a, b) => this.strength(b) - this.strength(a)).slice(0, 3);
  },
  warChestOptions(f) {
    if (!this.warChestTargets().includes(f)) return [];
    const s = this.state, chest = s.warChest;
    const left = WAR_CHEST_LIMIT + (chest?.given?.[s.calamity]?.mod || 0);
    const wait = chest?.cd == null ? 0 : chest.cd + WAR_CHEST_COOLDOWN - s.day;
    return WAR_CHEST_TIERS.map(({ label, gold, mod, standing }, tier) => ({
      tier, label, gold, mod: Math.max(mod, -left),
      gain: this.standingAfter(f, standing, false) - this.standing(f),
      reason: left <= 0 ? '이번 재앙 헌납 한도 도달' : wait > 0 ? wait + '일 뒤 헌납 가능' : s.gold < gold ? '금화 부족' : '',
    }));
  },
  donateWarChest(f, tier, cal = this.state.calamity) {
    const s = this.state;
    if (cal !== s.calamity || !Number.isInteger(tier)) return false;
    const offer = this.warChestOptions(f)[tier];
    if (!offer || offer.reason) return false;
    const chest = s.warChest ||= {};
    const given = chest.given ||= {};
    const total = given[cal] ||= { gold: 0, mod: 0 };
    chest.cd = s.day;
    s.gold -= offer.gold;
    total.gold += offer.gold;
    total.mod += offer.mod;
    s.factions[cal].mod += offer.mod;
    s.stats.donated = (s.stats.donated || 0) + offer.gold;
    const out = [];
    this.changeStanding(f, WAR_CHEST_TIERS[tier].standing, out, false);
    this.log(FACTIONS[f].name + '에 군자금 ' + goldNum(offer.gold) + '금 헌납 · 평판 +' + out[0].d +
      ' · ' + FACTIONS[cal].name + ' 국력 ' + offer.mod, 'good');
    this.saveManagement();
    return true;
  },
  initWorld() {
    const s = this.state;
    s.factions = {};
    FACTION_KEYS.forEach((f) => { s.factions[f] = { standing: f === 'crown' ? 10 : 0, mod: 0 }; });
    CALAMITY_KEYS.forEach((f) => { s.factions[f] = { standing: -100, mod: 0 }; });
    s.calamity = null;
    s.destroyed = [];
    s.relations = {};
    for (let i = 0; i < FACTION_KEYS.length; i++) {
      for (let j = i + 1; j < FACTION_KEYS.length; j++) {
        const a = FACTION_KEYS[i], b = FACTION_KEYS[j];
        s.relations[relKey(a, b)] = INITIAL_RELATIONS[`${a}|${b}`] ?? INITIAL_RELATIONS[`${b}|${a}`] ?? 0;
      }
    }
    s.provinces = {};
    // 시작 장악도: 수도·안쪽 영지 / 다른 주인과 맞닿은 영지 (WORLD.tuning.startControl)
    const sc = WORLD.tuning.startControl;
    PROVINCE_KEYS.forEach((k) => {
      const border = !Object.values(CAPITALS).includes(k) && ADJACENCY[k].some((q) => PROVINCES[q].owner !== PROVINCES[k].owner);
      s.provinces[k] = { owner: PROVINCES[k].owner, control: border ? sc.border : sc.core };
    });
    s.wars = [];
    INITIAL_WARS.forEach(([a, b]) => this.startWar(a, b, true));
    this.lmSeenHome();   // 본거지의 명소는 1일 차부터 가 본 곳 (GPT Q51)
    this.historyCheck();   // 연대기: 처음부터 열린 진실(always)은 소식 없이 적기만 한다 (M8)
  },

  // ───────── 세력 생존 ─────────
  isDestroyed(f) { return (this.state.destroyed || []).includes(f); },
  isCalamity(f) { return !!(f && FACTIONS[f] && FACTIONS[f].calamity); },
  aliveFactions() { return FACTION_KEYS.filter((f) => !this.isDestroyed(f)); },
  // 상대가 사라진 의뢰: 멸망한 세력이나 이미 토벌된 재앙을 겨냥한 의뢰 (QA Q8), 또는 의뢰주가 멸망한 의뢰 (QA Q9).
  // 게시판에서 내리고 출격도 막는다. 이미 떠난 의뢰(s.missions)는 건드리지 않는다 — 굳혀 둔 확률·전투·보수 그대로 판정한다
  // 재앙은 의뢰하지 않지만 (willHire) 옛 저장에 재앙이 낸 개인 의뢰가 남았을 수 있다: 토벌된 뒤에는 사라진 의뢰주로 친다
  // 세계 2: 지금 깨어 있는 재해(s.scourge)도 살아 있는 상대이고, 끝난 반란의 반군은 사라진 상대다
  deadFaction(f) { return this.isDestroyed(f) || (this.isCalamity(f) && !this.liveHost(f)) || (!!FACTIONS[f].rebel && !this.rebellionOf(f)); },
  deadIssuer(c) {
    const i = c && c.issuer;
    // 접촉 의뢰는 반군이 땅에 나타나기 전에도 그 세력이 낸다.
    if ((c?.cultQuest === 'oath' || c?.cultQuest === 'oathCapital') && this.cultQuestEligible(c)) return false;
    if (c?.cultQuest && WORLD.cults[i] && !this.isDestroyed(i)) return false;
    return !!i && this.deadFaction(i);
  },
  deadTarget(c) {
    const t = c && c.target;
    return this.oathCalamity(t) || this.deadIssuer(c) || (!!t && this.deadFaction(t)) ||
      ((c?.cultQuest === 'oath' || c?.cultQuest === 'oathCapital') && !this.cultQuestEligible(c));
  },
  oathCalamity(f) { return f != null && this.state.oath?.calamity === f; },
  // 깨어 있는 재앙·재해인가 (재앙 표시를 단 세력 중 지금 땅을 가진 것)
  liveHost(f) { const s = this.state; return s.calamity === f || s.secondHost?.key===f || this.regionalHosts().some(x=>x.key===f); },
  dropDeadTargets() {
    const s = this.state;
    const n = s.contracts.length;
    s.contracts = s.contracts.filter((c) => !this.deadTarget(c) && !(c.lmFeather && this.lmStale(c)) && !this.capStale(c));   // 떠난 대장의 영입 의뢰 (Q58). 세계 2: 봉인이 바뀐 봉인 강화 의뢰 (M7)
    return n - s.contracts.length;
  },
  // 전쟁·관계 계산에 참여하는 세력 (살아 있는 6세력 + 대두한 재앙)
  activeFactions() { return this.state.calamity ? [...this.aliveFactions(), this.state.calamity] : this.aliveFactions(); },

  // ───────── 평판 ─────────
  standing(f) { return f && this.state.factions[f] ? this.state.factions[f].standing : 0; },
  standingState(v) {
    if (v <= -60) return { label: '적대', cls: 's-hostile' };
    if (v <= -20) return { label: '냉담', cls: 's-cold' };
    if (v < 20) return { label: '중립', cls: 's-neutral' };
    if (v < 45) return { label: '우호', cls: 's-friendly' };
    if (v < 75) return { label: '신뢰', cls: 's-trusted' };
    return { label: '맹우', cls: 's-ally' };
  },
  perk(f) { return this.standing(f) >= 45; },
  standingMul(f) { return f && !FACTIONS[f].neutral && !this.isCalamity(f) ? 1 + this.standing(f) / 250 : 1; },

  // 평판 변경. 반환값: 실제 변화 목록 [{f, d}]
  // 평판 가중치: 깊이 떨어진 평판은 잘 오르지 않고, 높은 평판은 쉽게 깎인다. 길드 명성은 하락을 덜어 준다.
  fameShield() { return 1 - this.rankIndex() * 0.06; },
  standingWeights(f) {
    const v = this.standing(f);
    const gain = v <= -70 ? 0.3 : v <= -40 ? 0.5 : v < 0 ? 0.8 : v > 50 ? Math.round((1 - (v - 50) / 100) * 100) / 100 : 1;
    const loss = (1 + Math.max(0, v) / 100) * this.fameShield();
    return { gain, loss };
  },
  // L13: 평판 변화 d 를 지금 적용하면 바뀔 값 (가중치·명소·상한·배신자 상한 — changeStanding 과 같은 계산, 상태는 그대로). 평판이 없는 세력이면 null
  standingAfter(f, d, raw) {
    if (!f || !this.state.factions[f] || !d || this.isCalamity(f) || this.isDestroyed(f) || FACTIONS[f].rebel) return null; // 반군(세계 2)과는 평판이 없다
    const st = this.state.factions[f];
    if (!raw) {
      const w = this.standingWeights(f);
      const sign = Math.sign(d);
      d = d * (d > 0 ? w.gain : w.loss);
      if(d>0)d*=1+this.directorBoost('speech',10)/100+(st.standing<0&&this.directorHas('envoy') ? .2 : 0);
      if (d > 0) d *= this.lmStandingMul(f);   // 명소 (숲의 성소: 엘프 우호도 상승 +20%)
      d = sign * Math.max(1, Math.round(Math.abs(d)));
    }
    let v = clamp(Math.round(st.standing + d), -100, 100);
    // 세계 2 「배신자 길드」 (봉인의 속삭임의 영웅을 이김, M6): 게임 끝까지 traitorCap(-30) 위로 오르지 않는다
    if (this.state.traitor && this.state.traitor[f]) v = Math.min(v, this.tbRules().traitorCap);
    return v;
  },
  changeStanding(f, d, out, raw) {
    const v = this.standingAfter(f, d, raw);   // L13: 계산은 standingAfter 하나 (미리보기와 같은 값)
    if (v == null) return;
    const st = this.state.factions[f];
    const before = st.standing;
    st.standing = v;
    if (out) out.push({ f, d: st.standing - before });
    if (before > -60 && st.standing <= -60) this.log(`${FACTIONS[f].name}${josa(FACTIONS[f].name, '이', '가')} 길드를 적으로 간주하기 시작했습니다!`, 'bad');
    if (before < 45 && st.standing >= 45) this.log(`${FACTIONS[f].name}의 신뢰를 얻었습니다! 혜택: ${FACTIONS[f].perk.desc}`, 'good');
  },

  // 대상 세력의 맹방도 불쾌해한다
  changeStandingWithAllies(f, d, out) {
    this.changeStanding(f, d, out);
    if (d >= 0) return;
    this.aliveFactions().forEach((g) => {
      if (g !== f && this.relation(f, g) >= 50) this.changeStanding(g, Math.round(d / 2), out);
    });
  },

  // ───────── 평판 혜택: 장비 대여 / 정예 용병 ─────────
  loanKey(f, i) { return `${f}:${i}`; },
  findLoan(f, i) {
    const s = this.state, key = this.loanKey(f, i);
    const inInv = s.inventory.find((it) => it.loanKey === key);
    if (inInv) return { item: inInv };
    for (const m of s.mercs) for (const slot of Object.keys(m.equip)) {
      if (m.equip[slot] && m.equip[slot].loanKey === key) return { item: m.equip[slot], merc: m, slot };
    }
    return null;
  },
  checkFactionRewards() {
    const s = this.state;
    s.loans = s.loans || {};
    this.aliveFactions().forEach((f) => {
      const v = this.standing(f);
      (FACTION_LOANS[f] || []).forEach((def, i) => { // 세계 2 의 작은 세력은 세계 정의의 addLoans (js/world.js installWorldTables)
        const key = this.loanKey(f, i);
        // 세계 2 전면전의 상대는 대여를 다시 내주지 않는다 (재앙으로 전면전이 멈춘 동안도 — totalWarFoe, Q41)
        if (!s.loans[key] && v >= def.at && !this.totalWarFoe(f)) {
          const it = this.makeUniqueItem(def);
          it.tier = i === 0 ? 4 : 5;
          if (i >= 2) it.legendary = true;
          it.loan = f; it.loanKey = key;
          s.inventory.push(it);
          s.loans[key] = true;
          this.log(`${FACTIONS[f].name}${josa(FACTIONS[f].name, '이', '가')} 길드에 「${it.name}」${josa(it.name, '을', '를')} 대여했습니다. (세력 평판이 ${def.at - LOAN_RECALL_MARGIN} 아래로 떨어지면 회수)`, 'good');
          s.pendingReports.push({ special: 'news', title: '장비 대여', factions: [f],
            text: `${FACTIONS[f].name}의 무기고에서 「${it.name}」(${Object.entries(it.bonus).map(([k, b]) => `${STAT_NAMES[k]}+${b}`).join(' ')})${josa(it.name, '을', '를')} 보내왔습니다. 세력 평판이 ${def.at - LOAN_RECALL_MARGIN} 아래로 떨어지면 회수됩니다.` });
        } else if (s.loans[key] && v < def.at - LOAN_RECALL_MARGIN) {
          const found = this.findLoan(f, i);
          if (found) {
            if (found.merc) found.merc.equip[found.slot] = null;
            else s.inventory = s.inventory.filter((x) => x !== found.item);
            // L16: 착용 중이던 장비는 장착 칸에서 바로 빠지므로 착용자를 함께 적는다
            const who = found.merc ? ` ${found.merc.name}${josa(found.merc.name, '이', '가')} 착용하던 장비입니다.` : '';
            this.log(`${FACTIONS[f].name}${josa(FACTIONS[f].name, '이', '가')} 대여했던 「${found.item.name}」${josa(found.item.name, '을', '를')} 회수해 갔습니다.${who}`, 'bad');
          }
          delete s.loans[key];
        }
      });
    });
  },
  eliteCount(f) { return this.state.mercs.filter(m=>m.elite===f).length; },
  eliteOffer(f) {
    const v = this.standing(f);
    if (!this.yearTurns) return Number(v >= ELITE_AT && !this.isDestroyed(f) && !this.totalWarFoe(f));
    if (!ELITE_JOBS[f] || v < ELITE_AT || this.isDestroyed(f) || this.totalWarFoe(f) || this.eliteCount(f) >= ELITE_LIMIT) return 0;
    return v >= ELITE_MASTER_AT ? 2 : 1;
  },
  validElite(m) {
    if (!this.yearTurns) return !m.elite || !!this.eliteOffer(m.elite);
    return !m.elite || (ADV_CLASSES[m.adv]?.faction === m.elite && this.eliteOffer(m.elite) === this.classTier(m));
  },
  // 연 단위 전환 전의 모집 및 난수 순서는 기존 모의전에서 유지한다.
  legacyElite(f) {
    const sd = FACTIONS[f].soldier;
    const cls = pick(sd.classes);
    const level = clamp(Math.max(this.lateFloor('elite'), Math.round(this.rankIndex() * 1.6) + rand(3, 5) + (ELITE_LEVEL_BONUS[f] || 0)), 3, this.lateCap('elite'));   // 새 규칙 판: max(26, 기대 − 2)
    // 세력 정예는 이미 수련을 마친 대원: 레벨에 맞는 상급·최상급 직업을 갖고 온다
    const c0 = this.tierCap(0), c1 = this.tierCap(1);   // 이 판의 단계 상한 (옛 판 UNIT_TIERS 그대로)
    const m = this.makeUnit(cls, Math.min(level, c0));
    if (level > c0) {
      this.applyPromotion(m, pick(PROMOTIONS[cls]).key);
      while (m.level < Math.min(level, c1)) this.levelUp(m, true);
      if (level > c1) { this.applyMaster(m, pick(MASTERS[m.adv]).key); while (m.level < level) this.levelUp(m, true); }
    }
    m.trait = FACTION_TRAITS[f];
    m.str += 2; m.dex += 2; m.int += 2; m.maxHp += 6;
    return m;
  },
  makeElite(f) {
    const m = this.yearTurns ? this.trainedElite(f) : this.legacyElite(f);
    const sd = FACTIONS[f].soldier, cls = m.cls;
    m.elite = f;
    m.title = `${FACTIONS[f].short} 정예`;
    m.look = { ...m.look, cls, skin: pick(sd.skins), hair: pick(sd.hairs), longHair: Math.random() < 0.3, tint: { outfit: FACTIONS[f].color, accent: FACTIONS[f].accent } };
    return m;
  },
  trainedElite(f) {
    const {cls,adv,master} = ELITE_JOBS[f];
    const high = this.standing(f) >= ELITE_MASTER_AT;
    const level = Math.min(this.tierCap(high ? 2 : 1), clamp(Math.max(this.lateFloor('elite'), Math.round(this.rankIndex() * 1.6) + rand(3,5) + (ELITE_LEVEL_BONUS[f] || 0)), 3, this.lateCap('elite')));
    const trait = pick(Object.keys(UNIT_RULES.traitCat).filter(k=>UNIT_RULES.traitCat[k]==='pos' && !UNIT_RULES.fx[k]?.v2only));
    const m = this.makeUnit(cls, Math.min(level,this.tierCap(0)), Math.random, {gv:rand(90,100),trait});
    this.applyPromotion(m,adv);
    while (m.level < Math.min(level,this.tierCap(1))) this.levelUp(m,true);
    if (high) {
      this.applyMaster(m,master);
      while (m.level < level) this.levelUp(m,true);
    }
    return m;
  },
  weeklyElites() {
    const s = this.state;
    // 세계 2 전면전의 상대는 정예도 보내지 않는다 (대여와 같게, 멈춘 동안도)
    s.recruits = s.recruits.filter(r => this.validElite(r));
    this.aliveFactions().forEach((f) => {
      if (this.eliteOffer(f) && !s.recruits.some((r) => r.elite === f)) {
        s.recruits.unshift(this.makeElite(f));
        this.log(`${FACTIONS[f].name}${josa(FACTIONS[f].name, '이', '가')} 정예 용병을 길드 접수대로 보냈습니다.`, 'good');
      }
    });
    // 관계가 틀어지면 정예 용병은 본국으로 소환된다
    s.mercs.filter((m) => m.elite && m.status !== 'quest' && this.standing(m.elite) < 0).forEach((m) => {
      this.removeMerc(m, `${FACTIONS[m.elite].name}의 소환 명령을 받고 길드를 떠났습니다.`, 'bad');
    });
  },

  // ───────── 세력 관계 ─────────
  relation(a, b) {
    if (!a || !b || a === b || FACTIONS[a].neutral || FACTIONS[b].neutral) return 0;
    if (this.isCalamity(a) || this.isCalamity(b)) return -100;
    return this.state.relations[relKey(a, b)] ?? 0;
  },
  changeRelation(a, b, d) {
    if (!a || !b || a === b || FACTIONS[a].neutral || FACTIONS[b].neutral || this.isCalamity(a) || this.isCalamity(b)) return;
    const k = relKey(a, b);
    this.state.relations[k] = clamp((this.state.relations[k] ?? 0) + d, -100, 100);
  },
  relationState(a, b) {
    if (this.atWar(a, b)) return { label: '전쟁', cls: 'r-war' };
    const v = this.relation(a, b);
    if (v <= -40) return { label: '적대', cls: 'r-hostile' };
    if (v < 0) return { label: '긴장', cls: 'r-tense' };
    if (v < 50) return { label: '평화', cls: 'r-peace' };
    return { label: '동맹', cls: 'r-ally' };
  },

  // ───────── 영토 ─────────
  owner(p) { return this.state.provinces[p].owner; },
  // 주인 색인: 세력별 영지 목록과 전선 목록(reachable·frontOf)을 주인이 바뀔 때까지 모아 둔다 (migration.md §4.7).
  // 주인은 setOwner 로만 바꾼다 (색인을 버린다). 돌려준 배열은 고치지 않는다 (filter 로 새 배열을 만들어 쓴다)
  ownerIndex() {
    const s = this.state;
    if (this.ownIdx && this.ownIdx.prov === s.provinces) return this.ownIdx;
    const by = {};
    PROVINCE_KEYS.forEach((k) => { const o = s.provinces[k].owner; (by[o] = by[o] || []).push(k); });
    this.ownIdx = { prov: s.provinces, by, reach: {}, front: {} };
    return this.ownIdx;
  },
  // 길드가 공략전으로 넘긴 수도의 기록 (s.guildCaps — js/contract.js applyContractEffects 가 넘긴 뒤에 적는다): 그 수도의 주인이 어떤 길로든 다시 바뀌면
  // (빼앗김·반란·재앙·붕괴) 지난 기록은 무효 — 「해방」의 원인 글이 옛 공략을 길드 몫으로 적지 않게 (js/faction.js liberationEnding)
  setOwner(p, f) {
    const pr = this.state.provinces[p], gc = this.state.guildCaps;
    if (gc && pr.owner !== f) Object.keys(gc).forEach((k) => { if (CAPITALS[k] === p) delete gc[k]; });
    pr.owner = f; this.ownIdx = null;
  },
  provincesOf(f) { return this.ownerIndex().by[f] || []; },
  // 세력의 시작 영지 수 (세계 정의의 주인 그대로)
  startProvinces(f) {
    if (!this.startCount) {
      this.startCount = { n: {} };
      PROVINCE_KEYS.forEach((k) => { const o = PROVINCES[k].owner; this.startCount.n[o] = (this.startCount.n[o] || 0) + 1; });
    }
    return this.startCount.n[f] || 0;
  },
  // 결사 항전: 영지가 이만큼 이하 (시작 영지의 lastStandShare 25% · 최소 2)
  lastStandAt(f) { return Math.max(2, Math.floor(this.startProvinces(f) * WORLD.tuning.lastStandShare)); },
  strength(f) {
    if (!f || FACTIONS[f].neutral) return 0;
    const T = WORLD.tuning;
    const n = this.provincesOf(f).length;
    const desperate = n <= this.lastStandAt(f) && !this.isCalamity(f) ? 1.2 : 1; // 궁지에 몰린 세력은 결사 항전한다
    // 명소 (M7): 쥔 명소의 국력·수입 (rules.strength 「+ 랜드마크 strength」, 재앙이 쥐어도 받는다 — 답 31)
    const free=f==='crown'&&this.yearTurns&&this.state.ledger?.worldBook?.dynasty.free.length?
      this.provincesOf(f).filter(p=>this.houseFree(this.crownHouse(p))).length:0;
    const base = FACTIONS[f].strength * 0.5 + (n-free) * T.provinceWeight + this.lmPower(f);
    let mod = this.state.factions[f].mod;
    if (!this.isCalamity(f) && !FACTIONS[f].rebel) mod = clamp(mod, -base * T.modCap, base * T.modCap); // 의뢰로 쌓인 mod 는 기본 국력의 25% 까지 (반군의 봉기 세는 빼고)
    let v = (base + mod) * desperate;
    if(this.yearTurns&&this.state.scourge){
      const sc=this.regionalHosts().find(x=>x.key===f);
      if(sc)v*=.48+.14*this.regionalStage(sc);
    }
    // 봉인 공명: 재앙이 깨어난 뒤 다른 수호 세력이 몰릴 때마다 지금 재앙 국력 +15% (rules.calamity.resonanceMul)
    if (this.state.resonance && this.state.calamity === f) v *= 1 + WORLD.rules.calamity.resonanceMul * this.state.resonance;
    // 봉인의 속삭임 (M6): 그 세력 ×(1 + power), 그 세력과 싸우는 공포 연합 +10%
    if (this.state.tiebreak) v *= this.tbStrengthMul(f);
    // 패권 섬멸전 (paceRule 5): 과팽창한 패권은 사방에 전선을 둔 탓에 국력 ×overMul
    const an = this.state.annih;
    if (an && !an.end && an.f === f) v *= HEGEMON_WAR.overMul;
    return Math.max(5, Math.round(v));
  },
  isCapital(p) { return Object.entries(CAPITALS).some(([f, c]) => c === p && this.owner(p) === f); },
  // 패권국의 수도는 길드가 개입하거나 재앙이 쳐들어오지 않는 한 함락되지 않는다
  // 세계 2: 반란 중에는 그 패권의 수도 보호가 반군과 패권의 전쟁 상대에게 풀린다 (capitalOpenTo, rules.rebellion)
  // 세계 2 전면전: 제패한 세력의 수도도 같은 보호를 받는다 — 길드 공략전(js/contract.js twCapitalCheck 가 게시판에 보장), 또는 보호가 풀린 상대(반란 중의 반군·
  // 그 세력의 전쟁 상대 — capitalOpenTo, 재앙)에게 떨어진다. 어느 쪽이든 그 수도가 떨어지면 「해방」 (rules.conquest, totalWarCheck — 주인 결정 2026-12-10 「다른 세력도」)
  isGuardedCapital(p, attacker) { return this.isCapital(p) && (FACTIONS[this.owner(p)].hegemon || this.totalWarFoe(this.owner(p))) && !this.isCalamity(attacker) && !this.capitalOpenTo(p, attacker); },
  // 길드가 낀 결전(공략전 승리·방어전 패배)도 패권국 수도는 장악도 40 초과면 함락되지 않고 장악도만 -40 (양쪽 같은 규칙)
  // 세계 2: 명소의 수도 함락선 (capitalFallAt — 맹약의 불을 쥔 왕도는 30 이하에서 떨어진다)
  capitalHolds(p, attacker) { return this.isGuardedCapital(p, attacker) && this.state.provinces[p].control > this.capitalFallAt(p); },
  provinceOpen(p) { return PROVINCES[p].tier <= this.rankIndex(); },
  // a 세력과 b 세력이 맞닿은 지방 (a 소유 지방 중 b와 인접한 곳)
  frontOf(a, b) {
    const idx = this.ownerIndex(), key = `${a}>${b}`;
    return idx.front[key] || (idx.front[key] = this.provincesOf(a).filter((p) => ADJACENCY[p].some((q) => this.owner(q) === b)));
  },
  doctrine(f) { return DOCTRINES[f] || DOCTRINES.cities; },
  // att 세력이 칠 수 있는 def 세력의 지방 (원정 거리 안)
  reachable(att, def) {
    const idx = this.ownerIndex(), key = `${att}>${def}`;
    if (idx.reach[key]) return idx.reach[key];
    // 명소의 원정 거리 (owner.reach — 칸의 천막): 교리 거리와 큰 쪽
    const reach = Math.max(this.doctrine(att).reach, this.lmReach(att));
    const mine = this.provincesOf(att);
    // 명소의 바닷길 원정 거리 (seaReach): 항구 영지에서 항구 영지로는 한 칸 더
    const sea = this.lmSeaReach(att), ports = sea ? mine.filter((q) => this.lmPort(q)) : null;
    return (idx.reach[key] = this.provincesOf(def).filter((p) => mine.some((q) => PROV_DIST[q][p] <= reach) || (sea && this.lmPort(p) && ports.some((q) => PROV_DIST[q][p] <= reach + sea))));
  },
  // 이 전쟁에서 att 가 누를 전선: 집중 전선 (w.focus[att] — 넘어가거나 focusDays 가 지날 때까지 같은 곳). 전쟁 밖의 압박은 무작위
  pressTarget(att, w, fronts) {
    const days = WORLD.tuning.focusDays;
    if (!w) return pick(fronts);
    const s = this.state, fo = (w.focus = w.focus || {}), cur = fo[att];
    // 반란: 반군은 패권의 수도를, 수도를 잃은 패권은 제 수도를 먼저 누른다
    const cap = w.rebel ? CAPITALS[w.a === att ? w.b : att] : null;
    if (cap && fronts.includes(cap)) { fo[att] = { p: cap, until: s.day + days }; return cap; }
    if (cur && s.day < cur.until && fronts.includes(cur.p)) return cur.p;
    const p = pick(fronts);
    fo[att] = { p, until: s.day + days };
    return p;
  },
  // A fief changes its administering house, never its sovereign or seal keeper.
  crownHouse(p){
    if(!this.yearTurns || this.owner(p)!=='crown')return null;
    const original={riverford:'강나루 백작령',loggers:'강나루 백작령',windmill:'강나루 백작령',
      westmarch:'서부 변경백령',wheat:'서부 변경백령',lakeside:'서부 변경백령',
      border:'동부 변경백령',watchhill:'동부 변경백령',graveyard:'동부 변경백령',lightfield:'동부 변경백령',
      granary:'남부 백작령',silverroad:'남부 백작령',northroad:'북로 후작령',kingsmine:'북로 후작령'};
    return this.state.provinces[p].house||original[p]||'왕실 직할령';
  },
  feudText(w=this.state.feud){
    return w?w.a+' 대 '+w.b+' · '+PROVINCES[w.p].name+' 쟁탈전':'';
  },
  feudValid(w){
    const s=this.state;
    return !!w && !s.calamity && !s.over && !this.totalWarFoe('crown') &&
      this.owner(CAPITALS.crown)==='crown' && this.crownHouse(w.from)===w.a && this.crownHouse(w.p)===w.b;
  },
  feudLevy(){
    const w=this.state.feud;
    if(!this.feudValid(w))return 0;
    return this.provincesOf('crown').filter(p=>[w.a,w.b].includes(this.crownHouse(p))).length;
  },
  offensiveStrength(f,other){
    const power=this.strength(f);
    if(f!=='crown' || !this.yearTurns || (!this.state.feud&&!this.state.levy) || this.isCalamity(other) || FACTIONS[other]?.rebel)return power;
    return power*(1-this.unavailableLevy()/Math.max(1,this.provincesOf(f).length));
  },
  finishFeud(side,patron){
    const s=this.state,w=s.feud;
    if(!w)return;
    if(!this.feudValid(w))side=null;
    this.houseHistory(w,side,side?patron:null);
    if(side===w.a)s.provinces[w.p].house=w.a;
    const text=this.feudText(w)+(side?' · '+side+' 승리':' · 휴전');
    this.log(text,'world');
    s.feudLast={...w,winner:side,end:s.day};
    s.contracts=s.contracts.filter(c=>c.feudId!==w.start);
    delete s.feud;
    return text;
  },
  fiefYear(){
    const s=this.state,w=s.feud;
    if(!this.yearTurns || !this.battleMode() || !CAPITALS.crown)return;
    if(w){
      if(!this.feudValid(w))return this.finishFeud(null);
      if(s.day<w.end || s.missions.some(m=>m.contract.feudId===w.start))return;
      const attack=s.provinces[w.from].control+this.arms(w.a).troops*5;
      const defend=s.provinces[w.p].control+this.arms(w.b).fort*5;
      return this.finishFeud(attack>defend || (attack===defend && w.start%2) ? w.a : w.b);
    }
    if(s.day<3 || s.day<(s.feudLast?.end||0)+3 || s.calamity || s.over || this.totalWarFoe('crown') ||
       this.owner(CAPITALS.crown)!=='crown' || this.provincesOf('crown').length<=this.startProvinces('crown')/2)return;
    const lands=this.provincesOf('crown').filter(p=>this.crownHouse(p)!=='왕실 직할령'&&!this.houseFree(this.crownHouse(p)));
    const edges=[];
    for(const from of lands)for(const p of ADJACENCY[from]){
      const a=this.crownHouse(from),b=this.crownHouse(p);
      if(lands.includes(p) && a!==b && lands.some(q=>q!==p && this.crownHouse(q)===b))
        edges.push({a,b,from,p,start:s.day,end:s.day+3});
    }
    if(!edges.length)return;
    const deck=!s.court?edges:edges.flatMap(e=>Array(1+Math.max(0,Math.round(-this.houseBond(e.a,e.b)/10))).fill(e));
    s.feud=deck[(s.day*17+lands.length)%deck.length];
    this.log('영지전 발발 · '+this.feudText()+' · 양측 병력은 왕국 공세에서 이탈합니다.','world');
  },
  postFeud(side){
    const s=this.state,w=s.feud;
    if(!this.feudValid(w)||s.day>=w.end||![w.a,w.b].includes(side)||!this.provinceOpen(w.p)||
      !this.willHire('crown')||s.contracts.some(c=>c.feudId===w.start)||s.missions.some(m=>m.contract.feudId===w.start))return false;
    const c=this.makeContract({type:'raid',province:w.p,issuer:'crown',days:1,
      title:'영지전 · '+side+' 지원 · '+PROVINCES[w.p].name});
    c.reward=Math.round(c.reward*(1+this.houseFavor(side)/400));
    c.feudId=w.start;c.house=side;
    if(side===w.b)c.mobilized=Math.floor(this.arms(w.a).troops/2);
    c.garrison=side===w.a?this.arms(w.b).fort:this.arms(w.a).troops;c.expires=w.end-1;
    s.contracts.unshift(c);
    this.saveManagement();
    return c;
  },
  // 공세 쪽 고르기: 국력 × 호전성
  pickAttacker(a, b) {
    const wa = this.offensiveStrength(a,b) * this.doctrine(a).aggression, wb = this.offensiveStrength(b,a) * this.doctrine(b).aggression;
    return Math.random() < wa / (wa + wb) ? a : b;
  },

  changeControl(p, d, attacker, out, collapse=false) {
    const pr = this.state.provinces[p];
    const before = pr.control;
    if (!collapse && d < 0 && attacker) d *= this.doctrine(pr.owner).defense; // 숲의 엘프, 북부 귀족은 끈질기게 버틴다
    if (!collapse && d < 0 && attacker) d *= this.lmDefense(p, pr.owner, attacker); // 명소의 방어 (요새·지역 방어)
    pr.control = clamp(Math.round(pr.control + d), 0, 100);
    if (pr.control <= 0 && this.isGuardedCapital(p, attacker)) pr.control = 1; // 패권국의 수도는 결전 없이는 무너지지 않는다
    if (pr.control <= 0 && attacker && attacker !== pr.owner && this.scourgeFull(attacker)) pr.control = 1; // 세계 2 재해는 영지 rules.scourge.max 곳까지만 (보고와 실제 장악도가 같게, 기록 앞에서)
    const take = pr.control <= 0 && attacker && attacker !== pr.owner && this.atWar(attacker, pr.owner);
    if (pr.control <= 0 && !take) pr.control = 5; // 전쟁 중이 아니면 지방이 넘어가지는 않는다
    // L16: 보고(out)는 5 하한 뒤의 실제 변화 (전에는 하한 앞에서 0 까지 깎인 값을 적었다). 넘어가면 0 까지의 변화와 새 주인(to — 표시용)
    if (out) out.push(take ? { p, d: pr.control - before, to: attacker } : { p, d: pr.control - before });
    if (take) this.transferProvince(p, attacker);
  },
  // 세계 2 재해가 이미 영지 rules.scourge.max 곳을 쥐었는가: 그러면 어느 경로로도(일상 압박·자동 결전의 campaignFlipAt·길드 결전·의뢰) 지방이 더 넘어가지 않는다.
  // 3 → 4 는 되고 4 → 5 는 안 된다
  scourgeFull(to) {
    const s = this.state;
    return this.regionalHosts().some(x=>x.key===to)&&this.provincesOf(to).length>=this.regionalLimit();
  },
  // 길드 결전에서 꽉 찬 재해 쪽이 이겼다 (js/contract.js): 지방은 넘어가지 않고 장악도만 CAPITAL_FALL_AT 깎인다 (수도 분기와 같이 교리 방어 배율 없이, 최소 1 로 버틴다).
  // 보고서의 장악도 줄과 실제 장악도가 같다
  scourgeHeld(p, key, report) {
    const F = FACTIONS[key], pr = this.state.provinces[p], before = pr.control;
    pr.control = Math.max(1, before - CAPITAL_FALL_AT);
    report.control.push({ p, d: pr.control - before });
    report.notes.push(`재해는 영지를 ${this.regionalLimit()}곳까지만 차지할 수 있습니다. 「${PROVINCES[p].name}」${josa(PROVINCES[p].name, '은', '는')} 넘어가지 않았지만 크게 흔들렸습니다.`);
  },
  // 지방이 넘어갔으면 true. 꽉 찬 재해에게는 넘어가지 않는다 (false — 아무것도 바꾸지 않는다)
  transferProvince(p, to) {
    const pr = this.state.provinces[p];
    const from = pr.owner;
    if (from !== to && this.scourgeFull(to)) return false;
    this.setOwner(p, to);
    pr.control = 35;
    // 재해가 넓힌 땅은 재해에게 넘어가기 직전의 주인을 적어 둔다: 토벌·격퇴 때 그 주인이 살아 있으면 돌려받는다 (endScourge, 저장과 함께 — s.scourge.origin).
    // 한 번 적힌 원래 주인은 덮어쓰지 않는다 — 대두 때의 시작 영지도, 되찾겼다 다시 점령된 땅도 rules.scourge.text 대로 원래 주인에게 돌아간다
    if(from!==to&&FACTION_KEYS.includes(from)&&FACTION_KEYS.includes(to))this.warShock([from],this.isCapital(p)?16:PROVINCES[p].tier>=3?7:4,'loss');
    const sc=this.regionalHosts().find(x=>x.key===to);
    if (sc && sc.key === to && from !== to && !Object.prototype.hasOwnProperty.call(sc.origin, p)) sc.origin[p] = from;
    const war = this.war(from, to);
    if (war) { war.score += war.a === to ? 15 : -15; war.weariness += 6; }
    this.log(`⚔ ${FACTIONS[to].name}${josa(FACTIONS[to].name, '이', '가')} ${FACTIONS[from].name}${josa(FACTIONS[from].name, '으로부터', '로부터')} 「${PROVINCES[p].name}」${josa(PROVINCES[p].name, '을', '를')} 빼앗았습니다!`, 'world');
    // 그 지방의 기존 의뢰 중 의뢰주가 바뀐 것은 무효
    this.state.contracts = this.state.contracts.filter((c) => c.story || c.boss || c.campaign || c.final || c.province !== p || c.issuer === to || c.cat === 'conflict');
    if (FACTION_KEYS.includes(from) && !this.provincesOf(from).length) this.destroyFaction(from, to);
    return true;
  },

  // ───────── 전쟁 ─────────
  war(a, b) { return this.state.wars.find((w) => (w.a === a && w.b === b) || (w.a === b && w.b === a)); },
  atWar(a, b) { return !!this.war(a, b); },
  warsOf(f) { return this.state.wars.filter((w) => w.a === f || w.b === f).map((w) => (w.a === f ? w.b : w.a)); },
  startWar(a, b, silent) {
    if (this.atWar(a, b)) return;
    const s = this.state;
    s.wars.push({ a, b, score: 0, weariness: 0, start: s.day, nextCampaign: s.day + rand(6, 10) });
    this.state.relations[relKey(a, b)] = Math.min(this.relation(a, b), -60);
    if (!silent) {
      this.log(`⚔ ${FACTIONS[a].name}${josa(FACTIONS[a].name, '이', '가')} ${FACTIONS[b].name}에 전쟁을 선포했습니다!`, 'world');
      const da = this.doctrine(a);
      // D52 B1: 결전·전쟁 의뢰는 길드에 일을 맡기는 쪽(willHire)만 올린다 (js/contract.js offerCampaign) — 양쪽 모두를 약속하지 않는다
      s.pendingReports.push({ special: 'news', title: '전쟁 발발', factions: [a, b],
        text: `「${da.motto}」 — ${FACTIONS[a].name}${josa(FACTIONS[a].name, '이', '가')} ${da.name}의 기치 아래 ${FACTIONS[b].name}에 전쟁을 선포했습니다. 길드와 거래하는 세력만 전쟁 의뢰를 낼 수 있습니다.` });
    }
  },
  retainWars(keep) {
    const s=this.state;
    for(const w of s.wars)if(w.front && !keep(w))this.closeFront(w);
    s.wars=s.wars.filter(keep);
  },
  endWar(a, b, reason) {
    const s = this.state;
    const w = this.war(a, b);
    if (!w) return;
    if(w.front)this.closeFront(w);
    s.wars = s.wars.filter((x) => x !== w);
    s.relations[relKey(a, b)] = Math.max(this.relation(a, b), -30);
    // 진행 중인 결전 의뢰 취소
    s.contracts = s.contracts.filter((c) => !(c.campaign && ((c.issuer === a && c.target === b) || (c.issuer === b && c.target === a))));
    const winner = w.score >= 60 ? w.a : w.score <= -60 ? w.b : null;
    const text = winner
      ? `${FACTIONS[winner].name}의 우세 속에 ${FACTIONS[a].name}${josa(FACTIONS[a].name, '과', '와')} ${FACTIONS[b].name}${josa(FACTIONS[b].name, '이', '가')} 강화 조약을 맺었습니다.`
      : `${FACTIONS[a].name}${josa(FACTIONS[a].name, '과', '와')} ${FACTIONS[b].name}${josa(FACTIONS[b].name, '이', '가')} ${reason || '전쟁에 지쳐'} 휴전했습니다.`;
    this.log(`🕊 ${text}`, 'world');
    s.pendingReports.push({ special: 'news', title: '강화 조약', factions: [a, b], text });
  },

  // ───────── 멸망과 재앙 ─────────
  destroyFaction(f, by) {
    const s = this.state;
    if (this.isDestroyed(f)) return;
    s.destroyed.push(f);
    (s.fellBy = s.fellBy || {})[f] = by || null;   // 누가 무너뜨렸나 (몰림의 원인 — 봉인의 속삭임 결판, tbJudge)
    this.retainWars(w=>w.a!==f && w.b!==f);
    const before = s.contracts.length;
    s.contracts = s.contracts.filter((c) => c.issuer !== f && c.target !== f);
    const dropped = before - s.contracts.length;
    // 대여 장비 회수, 정예 용병은 고국을 잃고 떠난다
    const taken = [];   // L16: 회수한 대여품 이름 (착용 중이었으면 착용자) — 멸망 소식·일지에 적는다
    (FACTION_LOANS[f] || []).forEach((def, i) => {
      const found = this.findLoan(f, i);
      if (found) { if (found.merc) found.merc.equip[found.slot] = null; else s.inventory = s.inventory.filter((x) => x !== found.item); }
      if (found) taken.push(`「${found.item.name}」${found.merc ? `(${found.merc.name} 착용)` : ''}`);
      if (s.loans) delete s.loans[this.loanKey(f, i)];
    });
    const elites = s.recruits.filter((r) => r.elite === f).length;   // L16: 접수대를 떠나는 정예 후보 수 (소식 글만)
    s.recruits = s.recruits.filter((r) => r.elite !== f);
    s.mercs.filter((m) => m.elite === f && m.status !== 'quest').forEach((m) => this.removeMerc(m, '고국이 멸망하자 길을 떠났습니다.', 'bad'));
    const text = `${FACTIONS[f].name}${josa(FACTIONS[f].name, '이', '가')} ${by ? `${FACTIONS[by].name}에 의해 ` : ''}멸망했습니다. 「${DOCTRINES[f].motto}」 — 그 외침은 이제 역사 속으로 사라집니다.`;
    this.log(`☠ ${text}`, 'world');
    if (dropped) this.log(`${FACTIONS[f].name}${josa(FACTIONS[f].name, '이', '가')} 사라져 그들이 낸 의뢰나 그들을 상대로 한 의뢰 ${dropped}건이 게시판에서 내려갔습니다.`, 'world');
    // L16: 조용히 사라지던 대여품(착용자 포함)과 정예 후보를 한 줄로 — 일지와 멸망 소식에 같은 글
    const lost = [taken.length ? `빌린 장비 회수: ${taken.join(', ')}` : null, elites ? `접수대의 정예 후보 ${elites}명 떠남` : null].filter(Boolean).join(' · ');
    if (lost) this.log(`${FACTIONS[f].name} 멸망 — ${lost}`, 'bad');
    s.pendingReports.push({ special: 'news', title: `${FACTIONS[f].name} 멸망`, factions: [f], text: lost ? `${text}\n${lost}` : text });
    if (s.oath?.leader === f) this.oathEndingCheck();
    // 재앙은 멸망이 아니라 수호 세력의 「몰림」으로 봉인이 깨질 때 깨어난다 (cornerDaily → breakSeal)
  },

  // 큰 재앙 대두. opt: { seal, by } — 깨진 봉인의 자리와 수호 세력이 아닌 이웃 2곳 (수도 제외)에서 장악도 80 으로 출현 (rules.calamity)
  riseCalamity(key, r = Math.random, opt) {
    const s = this.state;
    const F = FACTIONS[key];
    s.calamity = key;
    s.calamityDay = s.day;
    s.factions[key].mod = 0;
    s.calamityOrigin = {};
    // 근거지와 그 주변을 장악하며 출현
    const RC = WORLD.rules.calamity, site = opt.seal.site;
    const spawn = [site];
    ADJACENCY[site].forEach((q) => {
      const o = this.owner(q);
      if (spawn.length < 1 + RC.riseNeighbours && !this.isCapital(q) && !this.isCalamity(o) && !FACTIONS[o].rebel && !spawn.includes(q)) spawn.push(q);
    });
    s.calamityLair = site;
    s.calamitySeal = { seal: opt.seal.key, by: opt.by, day: s.day };
    spawn.forEach((p) => {
      const from = this.owner(p);
      s.calamityOrigin[p] = from;
      this.setOwner(p, key);
      s.provinces[p].control = 80;
      if (FACTION_KEYS.includes(from) && !this.provincesOf(from).length) this.destroyFaction(from, key);
    });
    // 봉인을 깬 수호 세력이 그날 싸우던 세력 (대동맹으로 거두기 전 — 봉인의 속삭임 결판 tbJudge 가 읽는다)
    const byFoes = opt.by ? this.warsOf(opt.by).filter((g) => FACTION_KEYS.includes(g)) : null;
    // 대동맹: 세력들 사이의 전쟁이 멈추고, 모두가 재앙과 싸운다 (반란·재해와의 싸움은 그대로)
    this.retainWars(w => w.rebel || w.scourge);
    const alive = this.aliveFactions();
    alive.forEach((a) => alive.forEach((b) => { if (a < b) this.changeRelation(a, b, 30); }));
    alive.forEach((f) => s.wars.push({ a: key, b: f, score: 0, weariness: 0, start: s.day, nextCampaign: s.day + randBy(r, 4, 8), calamity: true }));
    s.contracts = s.contracts.filter((c) => !c.campaign);
    // L16: 대동맹은 일반 세력 사이의 전쟁만 거둔다 — 반란·재해 전쟁은 남는다 (위 filter). 이 재앙을 따르는 반란은 아래에서 재앙에 합류하므로 남는 셈에서 뺀다
    // Q96: 남는 반란과 재해 전쟁을 따로 센다 — 남는 쪽만 적는다 (문장만 분기, 순서·전쟁 목록은 그대로)
    const keptRebel = s.wars.some((w) => !w.calamity && w.rebel && ![w.a, w.b].some((x) => FACTIONS[x] && FACTIONS[x].follows === key));
    const keptScourge = s.wars.some((w) => !w.calamity && w.scourge && !w.rebel);
    const keptText = keptRebel && keptScourge ? ' 진행 중인 반란 진압과 재해 전쟁은 계속됩니다.' : keptRebel ? ' 진행 중인 반란 진압은 계속됩니다.' : keptScourge ? ' 진행 중인 재해 전쟁은 계속됩니다.' : '';
    this.log(`☠ ${F.name} 대두! ${F.leader}${josa(F.leader, '이', '가')} 대륙 전체에 전쟁을 선포했습니다. 일반 세력 간 전쟁은 멈추고 대동맹을 맺습니다.${keptText}`, 'world');
    // 그림이 아직 없는 재앙(출시 전 release B)은 대두를 글로만 띄운다 (rules.rollout)
    // 용의 맹약이 산의 문(둘째 수호 세력) 쪽에서 깨졌으면 대두 글에 맹약을 적지 않는다 (SPOILERS.md 4 — gate.rise)
    const gate = opt.seal.gate && opt.seal.keepers.indexOf(opt.by) > 0;
    s.pendingReports.push({ special: 'notice', enemy: F.leader, art: F.release === 'B' ? null : `rise_${key}`, title: `${F.name} 대두`, lines: [[null, gate ? opt.seal.gate.rise : F.rise]],
      foot: `모든 세력이 ${F.name}${josa(F.name, '과', '와')} 전쟁에 들어갑니다. ${F.name}${josa(F.name, '이', '가')} 영지 ${this.darknessAt()}곳을 차지하면 대륙은 암흑시대에 빠집니다. 최종 결전으로 ${F.leader}${josa(F.leader, '을', '를')} 쓰러뜨리세요. 길드가 계속 활동하는 동안에는 지역 보스를 모두 토벌해 전설의 길드를 달성할 수도 있습니다.` });   // Q96-10: 대두 뒤에도 지역 보스 토벌 → 전설 (js/contract.js 보스 토벌)
    // 이 재앙을 따르는 추종 세력의 반란은 재앙에 합류한다 (반군의 중심 영지와 쥐고 있던 수도가 재앙의 것이 된다 — endRebellion). 대두 소식 다음에
    Object.values(s.rebellions || {}).forEach((rb) => { if (!rb.end && FACTIONS[rb.cult].follows === key) this.endRebellion(rb, 'joined'); });
    // foes: 그날 by 와 싸우던 세력, cause: by 가 몰린 원인 (cornerDaily — 'rebels' | 'war'), fell: by 를 멸망시킨 쪽 (봉인의 속삭임 결판, tbJudge)
    const cb = opt.by && s.cornered && s.cornered[opt.by];
    (s.calamityLog = s.calamityLog || []).push({ key, day: s.day, seal: opt.seal.key, by: opt.by, rebel: !!(s.seals && s.seals[opt.seal.key] && s.seals[opt.seal.key].rebel),
      foes: byFoes, cause: (cb && cb.cause) || null, fell: (opt.by && (s.fellBy || {})[opt.by]) || null, took: (cb && cb.took) || null });
    // 전면전 중에 재앙이 깨어나면 전면전은 멈추고 대동맹으로 (패권 세력도 합류, 적대는 남는다 — totalWar.calamity). 위에서 전면전의 싸움도 거두었다
    const tw = s.totalWar;
    if (tw && !tw.end && !tw.paused) { tw.paused = s.day; this.totalWarNews('pause', tw); }
    this.openHeavenGate();
    if(this.yearTurns&&s.ledger&&this.battleMode())this.crisisYear();
  },
  // 암흑시대 문턱: 재앙이 이만큼 지방을 차지하면 어둠 엔딩 (rules.darkness.at 45)
  darknessAt() { return WORLD.rules.darkness.at; },

  defeatCalamity() {
    const s = this.state;
    const key = s.calamity;
    if (!key) return;
    const F = FACTIONS[key];
    // 재앙이 차지했던 지방은 원래 주인(살아 있다면)이나 이웃 세력, 주민에게 돌아간다
    this.provincesOf(key).forEach((p) => {
      const orig = (s.calamityOrigin || {})[p];
      let to = orig && !this.isDestroyed(orig) && !this.isCalamity(orig) ? orig : null;
      if (!to) {
        const near = ADJACENCY[p].map((q) => this.owner(q)).filter((o) => FACTION_KEYS.includes(o) && !this.isDestroyed(o));
        to = near.length ? near.sort((a, b) => this.strength(b) - this.strength(a))[0] : 'locals';
      }
      this.setOwner(p, to);
      s.provinces[p].control = 50;
    });
    s.wars = s.wars.filter((w) => !w.calamity||!!s.secondHost&&w.a!==key&&w.b!==key);
    s.calamity = null;
    s.calamityDefeated = key;
    if(s.ledger?.worldBook)delete s.ledger.worldBook.crisis;
    delete s.invasion;
    s.contracts=s.contracts.filter(c=>!c.invasion&&!c.sealTask&&c.worldJob?.kind!=='crisis');
    if (s.calamityLair) delete s.calamityLair;
    // 반란으로 미뤄 둔 봉인 깨짐이 걸려 있으면 이 토벌 직후 다음 재앙이 깨어난다 (아래). 그날의 세계 소식은 토벌 사실만 전한다 —
    // 아침 문구는 구원으로 끝나는 토벌에만 (일반 구원과 두 번째 토벌)
    const due = this.deferredSealBreaks()[0];
    const next = !!s.secondHost || !!due && this.sealCanBreak(due.seal, due.h);
    if (next || s.oath) this.log(`⚔ ${F.leader} 토벌! ${F.name}${josa(F.name, '이', '가')} 무너졌습니다.`, 'world');
    else this.log(`☀ ${F.leader} 토벌! ${F.name}${josa(F.name, '이', '가')} 무너지고 대륙에 다시 아침이 찾아옵니다.`, 'world');
    const dropped = s.contracts.filter((c) => c.target === key).length; // 이 재앙을 상대로 한 것만 센다
    this.dropDeadTargets();
    if (dropped) this.log(`${F.name}${josa(F.name, '이', '가')} 사라져 그들을 상대로 한 의뢰 ${dropped}건이 게시판에서 내려갔습니다.`, 'world');
    const cl = (s.calamityLog || []).filter((x) => x.key === key && !x.end).pop();
    if (cl) { cl.end = 'slain'; cl.endDay = s.day; }
    s.resonance = 0;   // 봉인 공명은 「지금 재앙」의 국력에만 붙는다: 다음 재앙(반란의 봉인 예외)이 물려받지 않는다
    if (s.oath?.calamity === key) { this.oathEndingCheck(); return; }
    // 주인 결정 2026-12-02 「끝내기」: 큰 재앙을 토벌하면 구원 엔딩으로 끝난다. 단, 반란으로 미뤄 둔 봉인 깨짐이 걸려 있으면
    // (패권이 반란에 몰린 날 이 재앙이 깨어 있어 공명으로 그친 큰 봉인 — rules.rebellion.sealBreak) 그 재앙이 지금 먼저 깨어나고
    // 게임은 이어진다. 구원은 마지막 재앙을 쓰러뜨릴 때. 보고 순서: 토벌 소식 → (첫 징조) → 대두 → 반군 합류 (같은 대기열, 저장과 함께)
    if(s.secondHost)return this.nextHost();
    if (next) {
      s.pendingReports.push({ special: 'news', title: `${F.leader} 토벌`, factions: [key],
        text: `${s.day}일째, ${s.guildName}의 용병단들이 ${F.leader}${josa(F.leader, '을', '를')} 쓰러뜨렸습니다. ${F.name}${josa(F.name, '은', '는')} 흩어졌지만, 대륙에 아침은 아직 오지 않았습니다. 반란에 흔들린 봉인 하나가 이날만을 기다리고 있었습니다.` });
      const c = s.cornered[due.h];
      if (!c.omen && this.sealOmen(due.h, 0)) c.omen = s.day;
      this.breakSeal(due.seal, due.h);
      if (s.calamity) return;
    }
    if (!s.oath) this.salvationEnding(key);
  },

  // ───────── 봉인·재해·패권 반란 (migration.md §5 Seals, M4; docs/plans/2026-12-01_jarls_and_hegemon_rebellion.md) ─────────
  sealsOf(f) { return this.sealCatalog().filter((x) => x.keepers.includes(f)); },
  sealByKey(k) { return this.sealCatalog().find((x) => x.key === k); },
  // 해금 키 story:<id>:<n> (docs/world_v2/SPOILERS.md): 그 용병대장·특별 용병의 이야기 n장(0부터)을 마쳤는가
  storyDone(id, n) { const s = this.state, c = (s.captains || {})[id] || (s.heroes || {})[id]; return !!c && (c.ch || 0) > n; },
  // 용의 맹약의 두 자물쇠(맹약의 불·산의 문)가 한 봉인이라는 것이 드러났는가 (SPOILERS.md 4, story:titan:1). 그 전에는 둘을 잇지 않는다
  gateLinked() { return this.storyDone('titan', 1); },
  // 봉인이 깨지면 무엇인가 일어날 수 있는가 (징조를 띄울지): 큰 봉인은 큰 재앙이 아직 한 번도 없을 때, 작은 봉인은 재앙·재해가 없을 때.
  // 예외 (rules.rebellion.sealBreak, 주인 계획 §2 「어떻게 끝나나」): 반란에 몰린 패권 f 의 큰 봉인은 큰 재앙이 이미 한 번 깨어났다
  // 토벌되었어도, 금이 갔거나 공명했던 봉인이어도 깨진다 — 그 봉인의 재앙이 아직 깨어난 적이 없고 지금 깨어 있는 재앙이 없으면
  sealCanBreak(seal, f) {
    const s = this.state;
    if (!seal) return false;
    if(this.yearTurns){
      if(s.seals?.[seal.key])return false;
      if(this.sealByKey(seal.key).grade==='lesser')return true;
      return !s.calamityDefeated&&!s.secondHost&&(!s.calamity||s.calamity!==seal.holds&&!s.oath);
    }
    if (this.rebelSeal(seal, f)) return !s.calamity;
    if (s.seals && s.seals[seal.key]) return false;
    return seal.grade === 'great' ? !s.calamity && !s.calamityDefeated : !s.calamity && !s.scourge;
  },
  // 패권 f 의 반란이 그 큰 봉인을 깰 수 있는가: 반란이 진행 중이거나 패권을 무너뜨리며 끝났고 ('won'), 그 봉인에서 재앙이 아직 깨어난 적이 없다
  rebelSeal(seal, f) {
    const s = this.state, RR = WORLD.rules.rebellion;
    const rb = f && RR.sealBreak && (s.rebellions || {})[f];
    if (!rb || (rb.end && rb.end !== 'won') || seal.grade !== 'great' || !seal.keepers.includes(f)) return false;
    const st = (s.seals || {})[seal.key];
    return !(st && st.result === 'rise');
  },
  // 반란으로 미뤄 둔 봉인 깨짐: 반란에 몰린 패권(반란 진행 중 또는 'won')의 큰 봉인 가운데, 그날 다른 재앙이 깨어 있어 공명으로 그친 것
  // (rebelSeal — 그 봉인의 재앙이 아직 깨어난 적이 없다). 지금 재앙이 사라지면 깨진다 → [{ h, seal }] (반란 순서, rebellionDaily 와 같게)
  deferredSealBreaks() {
    const s = this.state;
    return Object.values(s.rebellions || {})
      .filter((rb) => (!rb.end || rb.end === 'won') && s.cornered && s.cornered[rb.hegemon] && s.cornered[rb.hegemon].done)
      .map((rb) => ({ h: rb.hegemon, seal: this.sealsOf(rb.hegemon).find((x) => x.grade === 'great') }))
      .filter((x) => x.seal && this.rebelSeal(x.seal, x.h));
  },
  sealWorldDaily() {
    if (this.endingDaily()) { this.tiebreakDaily(); return; }   // 게임이 끝난 날: 봉인의 속삭임의 결말(제패)만 적는다
    this.sealWaitDaily();   // 새 규칙 판: 버티던 큰 봉인 (길드가 준비되면 깨진다). 옛 표는 아무것도 하지 않는다
    if(this.yearTurns&&this.state.ledger&&this.battleMode())this.sealCycleYear();
    this.rebellionDaily();
    this.scourgeDaily();
    this.annihDaily();
    this.cornerDaily();
    this.tiebreakDaily();
  },

  // 몰림: 멸망 / 시작 영지의 25%(최소 2) 이하로 5일 연속 / 수도를 잃은 채 시작 영지의 50% 이하 (rules.cornered). 세력마다 게임당 한 번.
  // 징조: 수도를 잃었거나 시작 영지의 40% 이하 (rules.omen). s.cornered[f] = { q: 25% 이하로 버틴 날, omen, warn, done, how }
  cornerDaily() {
    const s = this.state, R = WORLD.rules, C = R.cornered;
    const cs = (s.cornered = s.cornered || {});
    const today = [];
    FACTION_KEYS.forEach((f) => {
      const c = (cs[f] = cs[f] || { q: 0 });
      if (c.done) return;
      const start = this.startProvinces(f), n = this.provincesOf(f).length, dead = this.isDestroyed(f);
      const capLost = this.owner(CAPITALS[f]) !== f;
      // 반란 중 반군이 수도를 쥐고 있으면 영지 수와 상관없이 몰림 (주인 결정 2026-12-01 「몰린 것으로」, rules.cornered.rebelCapital)
      const rb = (s.rebellions || {})[f];
      const rebelCap = !!C.rebelCapital && !!rb && !rb.end && capLost && this.owner(CAPITALS[f]) === rb.cult;
      c.q = !dead && n <= Math.max(C.quarterMin, Math.floor(start * C.quarterShare)) ? c.q + 1 : 0;
      // Ordinary seals can erode from year 18. The shared mountain gate retains its old rules.
      // The existing collapse paths stay live from the very first turn.
      if(this.yearTurns && !['crown','church'].includes(f) && s.day>=(f==='clans'?50:18) && !s.calamity && !s.calamityDefeated &&
          this.sealsOf(f).some(z=>this.sealCanBreak(z,f))){
        const loss=(start-n)/start;
        const change=f==='clans'?(loss>=.1&&this.warsOf(f).length?Math.min(12,Math.ceil(24*loss)):-12):this.keeperWear(f,loss);
        const before=c.strain||0;
        c.strain=clamp(before+change,0,100);
        if(before<50 && c.strain>=50 && !c.omen && this.sealOmen(f,0))c.omen=s.day;
        if(before<80 && c.strain>=80 && !c.warn){c.warn=s.day;this.sealOmen(f,2);}
      }
      const exhausted=this.yearTurns && c.strain>=100;
      if (exhausted || dead || c.q >= C.quarterDays || (capLost && n <= start * C.capitalLostShare) || rebelCap) {
        c.done = s.day; c.how = dead ? 'destroyed' : c.q >= C.quarterDays ? 'quarter' : capLost && n <= start * C.capitalLostShare ? 'capital' : rebelCap ? 'rebels' : 'strain';
        // 몰림의 원인: 반군이 수도를 쥐었거나(rebels, 또는 수도를 잃고 절반 이하인데 수도 주인이 반군) 반군에게 멸망했으면 'rebels', 아니면 'war'
        // (봉인의 속삭임 결판은 반란이 만든 몰림을 그 세력의 전쟁 결과로 치지 않는다 — tbJudge, 주인 결정 2026-12-02 5)
        const capBy = this.owner(CAPITALS[f]), fell = (s.fellBy || {})[f];
        c.cause = c.how === 'rebels' || (c.how === 'capital' && FACTIONS[capBy] && FACTIONS[capBy].rebel)
          || (c.how === 'destroyed' && fell && FACTIONS[fell] && FACTIONS[fell].rebel) ? 'rebels' : 'war';
        // 몰아넣은 쪽 (봉인의 속삭임 결판 'other' — 강화된 세력이 그 전쟁으로 몰았는가, tbJudge): 수도를 쥔 세력과, f 의 시작 영지를 가장 많이 쥔 세력(들)
        c.took = this.cornerTakers(f);
        // 수도를 잃은 날 바로 몰렸으면 징조를 건너뛰지 않는다: 깨지는 소식 바로 앞에 첫 징조를 함께 띄운다
        if (!c.omen && this.sealOmen(f, 0)) c.omen = s.day;
        today.push(f);
        return;
      }
      // 징조는 실제로 띄운 날만 적는다 (그때 깨질 수 없는 봉인이면 — 다른 재앙이 깨어 있는 동안 등 — 깨질 수 있게 된 날 띄운다)
      if (!c.omen && (capLost || n <= start * R.omen.share) && this.sealOmen(f, 0)) c.omen = s.day;
      if (c.q === 1 && !c.warn) { c.warn = s.day; this.sealOmen(f, 2); }
    });
    if (!today.length) return;
    // 같은 날 큰 봉인 수호 세력 둘이 몰리면 국력이 더 약한 쪽의 봉인이 깨진다 (다른 쪽은 그 재앙의 공명)
    const greatOf = (f) => this.sealsOf(f).find((x) => x.grade === 'great');
    const lesserOf = (f) => this.sealsOf(f).find((x) => x.grade === 'lesser');
    today.filter(greatOf).sort((a, b) => this.strength(a) - this.strength(b) || FACTION_KEYS.indexOf(a) - FACTION_KEYS.indexOf(b))
      .forEach((f) => this.breakSeal(greatOf(f), f));
    today.filter(lesserOf).forEach((f) => this.breakSeal(lesserOf(f), f));
    // 반란에 몰린 패권의 봉인이 깨져 따르던 재앙이 깨어났으면 반군은 이미 합류했다 (riseCalamity). 다른 재앙이 깨어 있어 공명으로
    // 그쳤으면 반군은 수도를 쥔 채 버티고, 그 재앙이 사라지는 날 봉인이 깨진다 (rebellionUpkeep). 반군이 땅을 돌려주고 흩어지는 일은 없다
  },
  // f 를 몰아넣은 세력: 수도를 쥔 큰·작은 세력 + f 의 시작 영지를 가장 많이 쥔 세력(같은 수면 모두). 재앙·재해·반군·주민은 세지 않는다
  cornerTakers(f) {
    const out = [], cap = this.owner(CAPITALS[f]), held = {};
    if (cap !== f && FACTION_KEYS.includes(cap)) out.push(cap);
    PROVINCE_KEYS.forEach((p) => { const o = this.owner(p); if (PROVINCES[p].owner === f && o !== f && FACTION_KEYS.includes(o)) held[o] = (held[o] || 0) + 1; });
    const top = Math.max(0, ...Object.values(held));
    if (top) FACTION_KEYS.forEach((g) => { if (held[g] === top && !out.includes(g)) out.push(g); });
    return out;
  },
  // 봉인의 징조 소식 (stage 0: world_v2.json seals[].omen, stage 2: lore 「전조」 셋째 줄). 원인(어느 세력이 무너졌는지)은 적지 않는다
  // 용의 맹약의 둘째 수호 세력(부족 연합)은 「산의 문」으로만 적는다: 맹약의 불·용의 맹약 문구와 고룡의 얼굴을 쓰지 않는다
  // (두 자물쇠가 한 봉인이라는 것은 숨은 진실, docs/world_v2/SPOILERS.md 4 — 공개 범위의 전조 줄만 쓴다)
  sealOmen(f, stage) {
    const s = this.state;
    const seal = this.sealsOf(f).find((x) => this.sealCanBreak(x, f));
    if (!seal) return false;
    const gate = seal.keepers.indexOf(f) > 0;
    const text = stage === 0 ? (gate ? seal.precursors[0] : seal.omen) : seal.precursors[stage];
    const F = FACTIONS[seal.holds];
    const name = gate ? '산의 문' : seal.name;
    this.log(`${stage === 0 ? '불길한 징조' : '봉인이 흔들립니다'}: ${text}`, 'world');
    s.pendingReports.push({ special: 'notice', enemy: F && !gate ? F.leader : null, title: stage === 0 ? '불길한 징조' : '봉인이 흔들립니다', lines: [[null, text]],
      foot: gate ? (stage === 0 ? '산의 문을 지키는 이들이 흔들리고 있습니다.' : '산의 문을 지키는 이들이 무너지고 있습니다.')
        : stage === 0 ? `${name}${josa(name, '이', '가')} 약해지고 있습니다.` : `머지않아 ${name}${josa(name, '이', '가')} 깨질지 모릅니다.` });
    return true;
  },
  // 수호 세력 by 가 몰려 seal 이 깨진다: 큰 봉인은 재앙 대두 (게임당 하나), 이미 깨어난 재앙이 있으면 공명, 작은 봉인은 재해 (한 번에 하나)
  // 반란에 몰린 패권은 예외 (rebelSeal): 앞서 토벌된 재앙이 있었거나 봉인에 금이 갔어도 그 봉인의 재앙이 깨어난다 (rebel: true)
  // 작은 봉인은 재앙이나 다른 재해가 깨어 있는 동안 몰리면 공명·균열로 쓰인다 — 그 봉인은 그 뒤로 재해를 내지 않는다 (한 번에 하나)
  breakSeal(seal, by) {
    if(this.yearTurns){
      seal=this.sealByKey(seal.key);
      if(!seal||this.state.seals?.[seal.key])return;
      if(by==='clans'&&seal.holds==='beasts'){
        this.shiftSeal('crown',20,5,15,'산의 문 상실');return;
      }
    }
    const s = this.state;
    // 새 규칙 판 (rkT().sealGate): 큰 재앙이 깨어날 봉인인데 길드가 아직 준비되지 않았으면 버틴다 (s.sealWait — 준비되는 날 sealWaitDaily 가 다시 부른다).
    // 몰림·반란·미뤄 둔 봉인·봉인의 속삭임 붕괴가 모두 이 길을 지난다
    if (seal.grade === 'great' && this.sealGateOn() && this.sealCanBreak(seal, by) && !this.annihSeal(by) && !this.sealReady()) { this.sealHold(seal, by); return; }
    s.seals = s.seals || {};
    const had = s.seals[seal.key];
    if (this.sealCanBreak(seal, by)) {
      const rebel = this.rebelSeal(seal, by);
      s.seals[seal.key] = { day: s.day, by, result: seal.grade === 'great' ? 'rise' : 'scourge' };
      if (rebel) { s.seals[seal.key].rebel = true; if (had) s.seals[seal.key].was = had.result; }
      if(seal.grade==='great'){
        if(this.yearTurns){
          const x=this.sealsBook().houses[by];if(x)x.value=0;
        }
        if(this.yearTurns&&s.calamity)this.secondRise(seal,by);
        else this.riseCalamity(seal.holds,Math.random,{seal,by});
      }else{
        this.riseScourge(seal,by);
        if(this.yearTurns)for(const h of this.greatKeepers())this.shiftSeal(h,5,2,4,'일반 봉인 파괴');
      }
      return;
    }
    // 용의 맹약의 둘째 수호 세력(부족 연합)이 몰린 일은 「산의 문」으로만 적는다 (SPOILERS.md 4, seals[].gate)
    const gate = seal.gate && seal.keepers.indexOf(by) > 0 ? seal.gate : null;
    if (s.calamity) {
      if (!had) s.seals[seal.key] = { day: s.day, by, result: 'resonance' };
      this.resonate(seal, gate);
      return;
    }
    if (had) return;
    s.seals[seal.key] = { day: s.day, by, result: 'cracked' };
    const text = `${gate ? gate.crack : `${seal.name}에 금이 갔지만 아직 버티고 있습니다.`} ${seal.precursors[0]}`;
    this.log(`봉인의 균열: ${text}`, 'world');
    s.pendingReports.push({ special: 'news', title: '봉인의 균열', factions: [], text });
  },
  // ───────── 큰 봉인 준비 (새 규칙 판, js/data.js RANK_TUNING.sealGate — docs/plans/2026-12-04_late_growth_top_tier.md §3.3) ─────────
  // 큰 봉인을 지키는 세력이 몰려도 길드가 큰 재앙에 맞설 준비(등급 S + 최상급 용병단 조항)를 갖추기 전에는 봉인이 버틴다.
  // s.sealWait = { key, by, day, more: [{ key, by, day }] } (같은 날 둘째 큰 봉인 — 깨질 때 옛 규칙처럼 공명), s.sealReady = { day, by: 'guild' | 'backstop' | 'calamity' }
  sealGateOn() { return !this.yearTurns && this.rankPace() && !!this.rkT().sealGate; },
  // 화면용 (상태를 바꾸지 않는다 — sealReady() 는 준비된 첫날을 적으므로 화면에서 부르지 않는다): { ready: s.sealReady | null, now: 지금 준비됐나, wait: s.sealWait | null } 또는 null (옛 판)
  sealStatus() { const s = this.state; return this.sealGateOn() ? { ready: s.sealReady || null, now: this.sealReadyNow(), wait: s.sealWait || null } : null; },
  sealGateClauses(gate) { return this.battleMode() ? gate.clauses : (gate.rollClauses || gate.clauses); },
  // 지금 준비됐나 (상태를 바꾸지 않는다): backstopDay 가 지났거나 (null = 뒷문 없음), 등급 rank 이상 + 조항
  sealReadyNow() {
    const SG = this.rkT().sealGate;
    if (SG.backstopDay != null && this.state.day > SG.backstopDay) return 'backstop';
    return this.rankIndex() >= RANKS.findIndex((r) => r.name === SG.rank) && this.examPass(this.sealGateClauses(SG)) ? 'guild' : null;
  },
  // 준비됐나. 한 번 준비되면 그대로다 (대원이 죽거나 떠나도 — 승급 심사와 같은 방식). 큰 재앙이 한 번이라도 깨어났으면 (시험 장치 포함) 준비된 것으로 친다.
  // 옛 표·옛 판은 늘 true
  sealReady() {
    const s = this.state;
    if (!this.sealGateOn() || s.sealReady) return true;
    const by = (s.calamityLog || []).length || s.calamity || s.calamityDefeated ? 'calamity' : this.sealReadyNow();
    if (!by) return false;
    s.sealReady = { day: s.day, by };
    return true;
  },
  // 그 봉인(key) 또는 그 세력(by)이 몬 봉인이 버티는 중인가
  sealHeld(key, by) {
    const w = this.state.sealWait;
    return !!w && [w, ...(w.more || [])].some((x) => (key != null && x.key === key) || (by != null && x.by === by));
  },
  // 깨질 큰 봉인을 붙들어 둔다. 소식은 버티기 시작할 때 한 번만
  sealHold(seal, by) {
    const s = this.state, w = s.sealWait;
    const name = seal.gate && seal.keepers.indexOf(by) > 0 ? seal.gate.name : seal.name;   // 부족 연합 쪽은 「산의 문」으로만 (SPOILERS.md 4)
    if (w) {
      // 이미 다른 큰 봉인이 버티는 중: 둘째 봉인은 more 에 (풀리는 날 공명). 처음 붙들 때 한 줄 (몰림의 「불길한 징조」 뒤에 아무 말이 없지 않게)
      if (w.key !== seal.key && !(w.more || []).some((x) => x.key === seal.key)) {
        (w.more = w.more || []).push({ key: seal.key, by, day: s.day });
        this.log(`봉인이 위태롭지만 버팁니다: ${name}도 아직 깨지지 않았습니다.`, 'world');
      }
      return;
    }
    s.sealWait = { key: seal.key, by, day: s.day };
    this.log(`봉인이 위태롭지만 버팁니다: 지키던 이들이 무너졌는데도 ${name}${josa(name, '이', '가')} 아직 깨지지 않았습니다.`, 'world');
    s.pendingReports.push({ special: 'news', title: '봉인이 버팁니다', factions: [],
      text: `지키던 이들이 무너졌는데도 ${name}${josa(name, '이', '가')} 아직 깨지지 않았습니다. 길드가 큰 재앙에 맞설 채비를 갖출 때까지는 버틸 것입니다.` });
  },
  // 하루 한 번 (sealWorldDaily 맨 앞): 준비된 첫날을 적고, 버티던 봉인이 있으면 그날 깬다 (같은 날 붙든 둘째 봉인은 그 뒤에 — 옛 규칙처럼 공명)
  sealWaitDaily() {
    const s = this.state;
    // 연 단위 저장에서 이전에 보류한 봉인은 다음 세계 정산 때 한 번만 처리한다.
    if (!this.sealGateOn() && !(this.yearTurns && s.sealWait)) return;
    const ready = this.sealReady(), w = s.sealWait;
    if (!w || !ready) return;
    delete s.sealWait;
    [w, ...(w.more || [])].forEach((x) => { const z = this.sealByKey(x.key); if (z) this.breakSeal(z, x.by); });
  },
  // 봉인 공명: 지금 재앙 국력 +15% (몰림마다, 작은 봉인 포함). 천공 첨탑 한 줄 (lore/final/seals.md 「하늘의 문」 — 공개 범위)
  resonate(seal, gate) {
    const s = this.state;
    s.resonance = (s.resonance || 0) + 1;
    const F = FACTIONS[s.calamity];
    const text = `${gate ? gate.resonance : `${seal.name}${josa(seal.name, '이', '가')} 흔들리자`} ${F.name}의 기세가 한층 거세졌습니다. 그 밤, 대성당 천공 첨탑의 벽이 종이 울리기 직전의 쇠처럼 낮게 떨렸다고 합니다. 종이 없는 탑에서 난 소리였습니다.`;
    // L16: 공명은 곱이 아니라 더하기 (strength: × (1 + 0.15 × 공명 수)) — 「기본 국력 대비 누적」으로 적는다
    this.log(`봉인 공명: ${F.name} 국력 기본 대비 누적 +${Math.round(WORLD.rules.calamity.resonanceMul * 100 * s.resonance)}% (${s.resonance}번째)`, 'world');
    s.pendingReports.push({ special: 'news', title: '봉인 공명', factions: [s.calamity], text });
  },

  // ───────── 세계 2 재해 (작은 봉인): 우두머리 + 봉인지와 이웃 1~2곳, 엔딩 없음, 한 번에 하나 (rules.scourge) ─────────
  riseScourge(seal, by) {
    const s = this.state, key = seal.holds, F = FACTIONS[key], SR = WORLD.rules.scourge;
    const extra = randBy(Math.random, SR.extra[0], SR.extra[1]);
    const spawn = [seal.site];
    ADJACENCY[seal.site].forEach((q) => {
      const o = this.owner(q);
      if (spawn.length < 1 + extra && !this.isCapital(q) && !this.isCalamity(o) && !FACTIONS[o].rebel && !spawn.includes(q)) spawn.push(q);
    });
    s.factions[key] = s.factions[key] || { standing: -100, mod: 0 };
    s.factions[key].mod = 0;
    const origin = {};
    const sc={key,seal:seal.key,day:s.day,by,origin,step:0};
    if(s.scourge)(s.moreScourges??=[]).push(sc);else s.scourge=sc;
    spawn.forEach((p) => {
      const from = this.owner(p);
      origin[p] = from;
      this.setOwner(p, key);
      s.provinces[p].control = SR.control;
      if (FACTION_KEYS.includes(from) && !this.provincesOf(from).length) this.destroyFaction(from, key);
    });
    (s.scourgeLog = s.scourgeLog || []).push({ key, day: s.day, by });
    this.scourgeWars(sc);
    this.log(`☠ 재해: ${F.name} — ${F.leader}${josa(F.leader, '이', '가')} 「${PROVINCES[seal.site].name}」에서 일어났습니다.`, 'world');
    s.pendingReports.push({ special: 'notice', enemy: F.leader, title: `재해: ${F.name}`, lines: [[null, F.rise]],
      foot: this.yearTurns?`특별 의뢰에서 3단계 해방 작전을 마치거나 이웃 세력이 모든 영지를 되찾으면 재해가 끝납니다. 최대 6곳을 점령합니다. 방치 2년부터 약탈, 5년부터 교역로 봉쇄, 8년부터 마물 범람이 이어집니다.`:`재해는 대륙을 끝내지는 않습니다. 토벌 의뢰에서 ${F.leader}${josa(F.leader, '을', '를')} 쓰러뜨리거나, 이웃 세력이 모든 영지를 되찾으면 봉인이 다시 닫힙니다. 재해는 영지를 ${this.regionalLimit()}곳까지만 차지할 수 있습니다. 맞닿은 세력들이 재해와 싸웁니다.` });
  },
  // 재해와 맞닿은 살아 있는 세력은 모두 재해와 싸운다 (재해가 땅을 넓히면 새 이웃도)
  scourgeWars(sc=this.state.scourge) {
    const s = this.state, key = sc.key, nb = new Set();
    this.provincesOf(key).forEach((p) => ADJACENCY[p].forEach((q) => { const o = this.owner(q); if (FACTION_KEYS.includes(o) && !this.isDestroyed(o)) nb.add(o); }));
    nb.forEach((f) => { if (!this.atWar(key, f)) s.wars.push({ a: key, b: f, score: 0, weariness: 0, start: s.day, nextCampaign: s.day + rand(6, 10), scourge: true }); });
  },
  scourgeDaily() {
    const s = this.state;
    if (!s.scourge) return;
    for(const sc of this.regionalHosts()){
      if(!this.provincesOf(sc.key).length)this.endScourge('driven',sc);
      else this.scourgeWars(sc);
    }
    if(!this.yearTurns&&s.scourge)this.checkScourgeContract();
  },
  // 재해가 끝난다: how = 'slain' (길드가 우두머리를 쓰러뜨림) | 'driven' (세력들이 땅을 모두 되찾음). 땅은 원래 주인(없으면 가장 센 이웃)에게
  endScourge(how,sc=this.state.scourge) {
    const s = this.state;
    if (!sc) return;
    const key = sc.key, F = FACTIONS[key], SR = WORLD.rules.scourge;
    this.provincesOf(key).slice().forEach((p) => {
      const orig = sc.origin[p];
      let to = orig && FACTION_KEYS.includes(orig) && !this.isDestroyed(orig) ? orig : null;
      if (!to) {
        const near = ADJACENCY[p].map((q) => this.owner(q)).filter((o) => FACTION_KEYS.includes(o) && !this.isDestroyed(o));
        to = near.length ? near.sort((a, b) => this.strength(b) - this.strength(a))[0] : 'locals';
      }
      this.setOwner(p, to);
      s.provinces[p].control = SR.returnControl;
    });
    s.wars = s.wars.filter((w) => !(w.scourge && (w.a === key || w.b === key)));
    const log = (s.scourgeLog || []).find((x) => x.key === key && !x.end);
    if (log) { log.end = how; log.endDay = s.day; }
    const others=this.regionalHosts().filter(x=>x!==sc);
    s.scourge=others.shift()||null;s.moreScourges=others;
    this.dropDeadTargets();
    const text = how === 'slain'
      ? `${F.leader}${josa(F.leader, '이', '가')} 쓰러지고 봉인이 다시 닫혔습니다. 재해가 휩쓸었던 땅이 원래 주인(무너졌으면 가장 센 이웃)에게 돌아갑니다.`   // L16: 위 반환 규칙 그대로
      : `세력들이 재해의 땅을 모두 되찾았습니다. ${F.leader}${josa(F.leader, '은', '는')} 봉인 밑으로 물러나 다시 잠들었습니다.`;
    this.log(`☀ ${text}`, 'world');
    s.pendingReports.push({ special: 'notice', enemy: F.leader, title: `${F.name} 봉인`, lines: [[null, text]], foot: '재해가 물러갔습니다.' });
  },
  // 재해 토벌 의뢰: 우두머리가 버티는 봉인지(빼앗겼으면 재해의 다른 땅)에 마감 없이. 의뢰주는 맞닿은 가장 센 세력(없으면 주민)
  checkScourgeContract() {
    const s = this.state, sc = s.scourge, key = sc.key, F = FACTIONS[key];
    if (s.contracts.some((c) => c.scourge === key) || s.missions.some((mi) => mi.contract.scourge === key)) return;
    const site = this.owner(this.sealByKey(sc.seal).site) === key ? this.sealByKey(sc.seal).site : this.provincesOf(key)[0];
    if (!site || !this.provinceOpen(site)) return;
    const near = this.warsOf(key).filter((f) => FACTION_KEYS.includes(f) && this.willHire(f)).sort((a, b) => this.strength(b) - this.strength(a));
    const issuer = near[0] || 'locals';
    const level = clamp(Math.max(TIER_LEVELS[PROVINCES[site].tier][1], this.rankIndex() + 2), 3, this.maxContractLevel());
    const c = this.makeContract({ province: site, issuer, target: key, type: 'hunt', enemy: F.leader, title: `재해 토벌 — ${F.leader}`, level, size: 4 + this.contractSizeGrow(), reqSize: 4, noDeadline: true });
    c.scourge = key;
    // Failed attempts immediately repost the same seal. Only closing it earns the bounty.
    if(this.yearTurns && this.battleMode())c.sealBounty=true;
    c.req = Math.round(c.req * 1.3);
    c.reward = Math.round(c.reward * 4);
    c.rep *= 3;
    c.expires = STORY_EXPIRES;
    s.contracts.unshift(c);
  },

  // ───────── 패권 섬멸전 (paceRule >= 5 판, js/data.js HEGEMON_WAR — 주인 12-05 「한쪽이 멸망하기 전까지는 끝나지 않는 전쟁」) ─────────
  // s.annih = { f: 과팽창 패권, r: 선포한 경쟁 패권(없으면 null), side: [연합], day, n, paused, end, endDay, loser } (s.annihs 에 지난 것까지), s.overPlan[h] = 문턱을 넘은 첫날
  annihActive() { const a = this.state.annih; return !!a && !a.end; },
  annihParty(f) { const a = this.state.annih; return !!a && !a.end && (a.f === f || a.r === f); },
  // 섬멸전 상대에게는 두 패권의 수도 보호가 풀린다 (반란과 같은 틀)
  annihOpen(p, attacker) {
    const a = this.state.annih;
    if (!a || a.end || !attacker) return false;
    const o = this.owner(p), w = this.war(attacker, o);
    // 수도는 그 패권이 섬멸전을 시작할 때 영지의 capShare 이하로 줄어든 뒤에야 열린다 (바로 수도 결전 한 번으로 끝나지 않게)
    const n0 = (a.n0 || {})[o];
    return (o === a.f || o === a.r) && !!w && !!w.annih && (!n0 || this.provincesOf(o).length <= n0 * HEGEMON_WAR.capShare);
  },
  // 저장은 JSON 이라 s.annih 와 s.annihs 의 같은 기록이 불러온 뒤 두 객체로 갈라진다 — 그러면 전쟁이 끝나도 현재 기록만 바뀌고
  // 이력(s.annihs)의 종결·날·패자는 비어 남는다 (GPT D24 C 선행 FIX). 불러올 때 현재 기록을 이력의 같은 칸(같은 패권·같은 시작일)에 다시 잇는다.
  // 이미 갈라진 채 저장된 판은 현재 기록이 최신이므로 그것으로 이력 칸을 바꾼다 (이력에 없으면 덧붙임). js/game.js load
  annihRelink() {
    const s = this.state, a = s.annih;
    if (!a || !Array.isArray(s.annihs)) return;
    const i = s.annihs.findIndex((x) => x === a || (x && x.f === a.f && x.day === a.day));
    if (i >= 0) s.annihs[i] = a; else s.annihs.push(a);
  },
  // 섬멸전에 든 패권이 몰리면 그 큰 봉인은 길드 준비를 기다리지 않는다 (HEGEMON_WAR.sealNow)
  annihSeal(by) { return this.warPace() && !!HEGEMON_WAR.sealNow && (this.state.annihs || []).some((a) => a.f === by || a.r === by); },
  annihDaily() {
    const s = this.state, H = typeof HEGEMON_WAR !== 'undefined' ? HEGEMON_WAR : null;
    if (!this.warPace()) return;
    const a = s.annih;
    if (a && !a.end) {
      // 수도를 잃은 패권은 무너진다: 남은 영지는 맞닿은 연합 세력(가장 작은 쪽)에게, 없으면 수도를 쥔 세력에게 넘어가고 멸망 (HEGEMON_WAR.capitalFall)
      if (H.capitalFall) [a.f, a.r].forEach((g) => { if (g && !this.isDestroyed(g) && this.owner(CAPITALS[g]) !== g && this.provincesOf(g).length <= ((a.n0 || {})[g] || Infinity) * H.capShare) this.annihCollapse(a, g); });
      const dead = [a.f, a.r].find((g) => g && this.isDestroyed(g));
      if (dead) return this.annihEnd(a, dead);
      if (!a.side.some((g) => !this.isDestroyed(g) && this.provincesOf(g).length)) return this.annihEnd(a, null);
      if (s.calamity) { a.paused = a.paused || s.day; return; }   // 재앙과 싸우는 동안 멈춘다 (대동맹이 전쟁을 거두었다)
      if (a.paused) { a.paused = null; this.annihWars(a); }
      // 날마다 한 번 더: 과팽창 세력은 연합 하나를, 경쟁 패권은 과팽창 세력을 (전면전의 공세와 같은 틀)
      const press = (att, def) => {
        const fronts = this.reachable(att, def), w = this.war(att, def);
        if (!fronts.length || !w) return;
        const p = this.pressTarget(att, w, fronts);
        const ratio = this.offensiveStrength(att,def) / this.strength(def);
        this.changeControl(p, -rand(1, 3) * clamp(ratio, 0.5, 2) * WORLD.tuning.pressMul * (this.isCapital(p) ? 0.6 : 1), att);
        w.score += att === w.a ? 1 : -1;
      };
      const foes = a.side.filter((g) => this.atWar(a.f, g) && this.reachable(a.f, g).length);
      if (foes.length && Math.random() < H.press) press(a.f, pick(foes));
      foes.forEach((g) => { if (Math.random() < (g === a.r ? H.rivalPress : H.allyPress)) press(g, a.f); });
      return;
    }
    if (s.calamity || this.totalWarActive() || s.over) return;
    const plan = (s.overPlan = s.overPlan || {});
    FACTION_KEYS.filter((h) => FACTIONS[h].hegemon).forEach((h) => {
      if (this.annihActive() || this.isDestroyed(h) || (s.annihs || []).some((x) => x.f === h)) return;
      if (s.day <= H.after || this.provincesOf(h).length < H.at) { delete plan[h]; return; }
      if (!plan[h]) plan[h] = s.day;
      if (s.day - plan[h] + 1 >= H.days) this.annihStart(h);
    });
  },
  annihStart(f) {
    const s = this.state;
    const r = FACTION_KEYS.find((g) => g !== f && FACTIONS[g].hegemon && !this.isDestroyed(g) && this.provincesOf(g).length) || null;
    // 연합: 경쟁 패권 + 과팽창 세력과 서로 닿는 큰·작은 세력 (반군·재해·재앙 빼고)
    const side = this.aliveFactions().filter((g) => g !== f && FACTION_KEYS.includes(g) && !FACTIONS[g].rebel && this.provincesOf(g).length
      && (g === r || this.reachable(g, f).length || this.reachable(f, g).length));
    const a = { f, r, side, day: s.day, n: this.provincesOf(f).length, n0: { [f]: this.provincesOf(f).length, ...(r ? { [r]: this.provincesOf(r).length } : {}) }, paused: null, end: null };
    s.annih = a;
    (s.annihs = s.annihs || []).push(a);
    // 연합 안의 싸움은 멈춘다 (반란·재해와의 싸움은 그대로)
    this.retainWars(w => w.rebel || w.scourge || w.calamity || !(side.includes(w.a) && side.includes(w.b)));
    side.forEach((x) => side.forEach((y) => { if (x < y) this.changeRelation(x, y, 30); }));
    this.annihWars(a);
    const F = FACTIONS[f], R = r ? FACTIONS[r] : null;
    const names = side.filter((g) => g !== r).map((g) => FACTIONS[g].name).join('·');
    this.log(`⚔ 섬멸전: ${R ? `${R.name}${josa(R.name, '이', '가')} ` : ''}${F.name}${josa(F.name, '을', '를')} 끝장내기로 했습니다. 어느 한쪽이 멸망할 때까지 강화는 없습니다.`, 'world');
    s.pendingReports.push({ special: 'news', title: '섬멸전', factions: [f, ...(r ? [r] : [])],
      text: `${F.name}${josa(F.name, '이', '가')} 대륙 영지 ${a.n}곳을 삼키자 ${R ? `${R.name}${josa(R.name, '이', '가')} 칼을 뽑았습니다` : '이웃들이 칼을 뽑았습니다'}. ${names ? `${names}도 그 깃발 아래 모였습니다. ` : ''}이 전쟁은 강화로 끝나지 않습니다. 어느 한쪽의 왕좌가 무너져야 끝납니다. 두 수도의 성벽도 이제 안전하지 않습니다.` });
  },
  annihWars(a) {
    const s = this.state;
    a.side.filter((g) => !this.isDestroyed(g) && this.provincesOf(g).length).forEach((g) => {
      const w = this.war(g, a.f);
      if (w) { if(w.front)this.closeFront(w); w.annih = true; }
      else s.wars.push({ a: g, b: a.f, score: 0, weariness: 0, start: s.day, nextCampaign: s.day + rand(4, 8), annih: true });
      s.relations[relKey(g, a.f)] = Math.min(this.relation(g, a.f), -60);
    });
  },
  annihCollapse(a, g) {
    const s = this.state, cap = this.owner(CAPITALS[g]);
    const foes = g === a.f ? a.side : [a.f, ...a.side.filter((x) => x !== g)];   // 경쟁 패권이 무너지면 맞닿은 작은 연합 세력이 먼저 나눠 갖는다 (작은 쪽 먼저)
    this.provincesOf(g).slice().forEach((p) => {
      const near = ADJACENCY[p].map((q) => this.owner(q)).filter((o) => foes.includes(o) && !this.isDestroyed(o));
      const to = near.length ? near.sort((x, y) => this.provincesOf(x).length - this.provincesOf(y).length || FACTION_KEYS.indexOf(x) - FACTION_KEYS.indexOf(y))[0]
        : FACTION_KEYS.includes(cap) && cap !== g ? cap : null;
      if (!to) return;
      this.setOwner(p, to);
      s.provinces[p].control = 40;
    });
    if (this.provincesOf(g).length) return;   // 넘길 곳이 없으면 버틴다 (드묾)
    this.destroyFaction(g, FACTION_KEYS.includes(cap) ? cap : null);
  },
  annihEnd(a, loser) {
    const s = this.state;
    a.end = loser ? (loser === a.f ? 'fell' : 'rival') : 'stood'; a.endDay = s.day; a.loser = loser;
    s.wars.forEach((w) => { if (w.annih) delete w.annih; });
    const F = FACTIONS[a.f], L = loser ? FACTIONS[loser] : null;
    const text = L ? `${L.name}의 왕좌가 무너졌습니다. ${a.day}일째에 시작된 섬멸전이 ${s.day - a.day}일 만에 끝났습니다.`
      : `${F.name}에 맞선 연합이 모두 쓰러졌습니다. 섬멸전은 ${F.name}의 승리로 끝났습니다.`;
    this.log(`☠ 섬멸전 종결: ${text}`, 'world');
    s.pendingReports.push({ special: 'news', title: '섬멸전 종결', factions: [a.f, ...(a.r ? [a.r] : [])], text });
  },

  // ───────── 세계 2 패권 반란 (rules.rebellion, 주인 결정 2026-12-01) ─────────
  // s.rebellions[hegemon] = { hegemon, cult, day, cause, provinces, end, endDay, capDay, lastCap, cornered }, s.rebelPlan[hegemon] = { since, at }
  rebellionOf(cult) { return Object.values(this.state.rebellions || {}).find((rb) => rb.cult === cult && !rb.end) || null; },
  // 반란 중인 패권의 수도는 반군과 그 패권의 전쟁 상대에게 보호가 풀린다
  capitalOpenTo(p, attacker) {
    if (this.annihOpen(p, attacker)) return true;   // 패권 섬멸전 (paceRule 5)
    const rbs = this.state.rebellions;
    if (!rbs || !attacker) return false;
    const o = this.owner(p), rb = rbs[o];
    return !!rb && !rb.end && (attacker === rb.cult || this.atWar(attacker, o));
  },
  // 반란의 단 하나의 입구. cause: 'world' (세계 흐름) | 'guild' (악의 길 「봉기 지원」, M9). 패권마다 게임당 한 번. 반란 기록 또는 null
  triggerRebellion(h, cause = 'world', r = Math.random) {
    const s = this.state, RR = WORLD.rules.rebellion;
    if (!RR || !RR.leaders[h] || !FACTION_KEYS.includes(h) || this.isDestroyed(h) || s.calamity&&!(this.yearTurns&&cause==='unrest'&&this.sealOpen(h))) return null;
    s.rebellions = s.rebellions || {};
    if (s.rebellions[h]) return null;
    const cult = RR.leaders[h], cap = CAPITALS[h];
    if (this.owner(cap) !== h) return null;
    const cand = ADJACENCY[cap].filter((q) => this.owner(q) === h);
    if (!cand.length) return null;
    const scale=this.yearTurns?this.revoltScale(h):null;
    const n=Math.min(cand.length,scale?.lands??randBy(r,RR.provinces[0],RR.provinces[1]));
    const picks = [];
    for(let tries=0;picks.length<n;tries++){const q=tries>50?cand.find(p=>!picks.includes(p)):cand[Math.floor(r()*cand.length)];if(!picks.includes(q))picks.push(q);}
    // 반군의 세: 봉기한 날 패권 국력의 power 몫 (rules.rebellion.power) — 땅이 적어도 수도를 칠 수 있는 무리
    s.factions[cult] = { standing: 0, mod: Math.round(this.strength(h) * (scale?scale.power/100:RR.power)) };
    picks.forEach((p) => { this.setOwner(p, cult); s.provinces[p].control = RR.control; });
    s.contracts = s.contracts.filter((c) => c.story || c.boss || c.campaign || c.final || c.scourge || !picks.includes(c.province) || c.cat === 'conflict');
    s.wars.push({ a: cult, b: h, score: 0, weariness: 0, start: s.day, nextCampaign: s.day + randBy(r, 4, 8), rebel: true });
    const rb = (s.rebellions[h] = { hegemon: h, cult, day: s.day, cause, provinces: picks.slice(), end: null });
    const C = FACTIONS[cult], H = FACTIONS[h], names = picks.map((p) => `「${PROVINCES[p].name}」`).join('·');
    const text = h === 'church'
      ? `소문으로만 돌던 ${C.name}${josa(C.name, '이', '가')} ${PROVINCES[cap].name} 코앞에서 모습을 드러냈습니다. ${names}에 검은 깃발이 올랐고, ${H.name}${josa(H.name, '은', '는')} 성전의 칼을 안으로 돌려야 합니다. 수도로 가는 길이 끊겨 ${PROVINCES[cap].name}의 방비가 얇아졌습니다.`
      : `${C.name}${josa(C.name, '이', '가')} ${PROVINCES[cap].name} 코앞에서 봉기했습니다. 고룡을 새 왕으로 받들겠다는 자들이 ${names}에 깃발을 올리고 ${H.name}에 맞섭니다. 수도로 가는 길이 끊겨 ${PROVINCES[cap].name}의 방비가 얇아졌습니다.`;
    this.log(`⚑ ${C.name} 봉기: ${H.name} 수도 근처 ${names}`, 'world');
    s.pendingReports.push({ special: 'news', title: `${C.name} 봉기`, factions: [cult, h], text });
    if(scale)this.revoltImpact(rb,scale);
    return rb;
  },
  rebellionDaily() {
    const s = this.state, RR = WORLD.rules.rebellion;
    if (!RR) return;
    s.rebellions = s.rebellions || {};
    s.rebelPlan = s.rebelPlan || {};
    // 세계 흐름: 패권이 영지 share(20%) 이상을 after(60)일 뒤에 days(20)일 넘게 쥐면, 그날부터 0~15일 뒤 (세계 난수로 한 번만 뽑는다). 큰 재앙이 깨어 있는 동안은 미룬다
    // (주인 결정 2026-12-02 「조정」: 25%·100일 → 20%·60일 — 구원에서 게임이 끝나 100일 뒤의 반란은 거의 첫 재앙에 막혔다)
    Object.keys(RR.leaders).forEach((h) => {
      if (s.rebellions[h] || !FACTION_KEYS.includes(h) || this.isDestroyed(h)) return;
      const pl = (s.rebelPlan[h] = s.rebelPlan[h] || { since: 0, at: 0 });
      if (!pl.at) {
        const holds = s.day > RR.after && this.provincesOf(h).length >= Math.ceil(PROVINCE_KEYS.length * RR.share);
        if (!holds) { pl.since = 0; return; }
        if (!pl.since) pl.since = s.day;
        if (s.day - pl.since + 1 < RR.days) return;
        pl.at = s.day + randBy(Math.random, RR.delay[0], RR.delay[1]);
      }
      if (s.day >= pl.at) this.triggerRebellion(h, 'world');
    });
    Object.values(s.rebellions).forEach((rb) => { if (!rb.end) this.rebellionUpkeep(rb); });
    // 반군이 패권을 무너뜨려 끝난 반란 ('won'): 그날 다른 재앙이 깨어 있어 공명으로 그친 봉인은 그 재앙이 사라진 날 마저 깨진다 (rules.rebellion.sealBreak)
    Object.values(s.rebellions).forEach((rb) => {
      const h = rb.hegemon, c = s.cornered && s.cornered[h];
      if (rb.end !== 'won' || s.calamity || !c || !c.done) return;
      const seal = this.sealsOf(h).find((x) => x.grade === 'great');
      if (!seal || !this.rebelSeal(seal, h)) return;
      if (!c.omen && this.sealOmen(h, 0)) c.omen = s.day;
      this.breakSeal(seal, h);
    });
  },
  // 반란 하루: 수도 함락 소식, 수도를 잃은 패권 땅의 동요(반군 땅과 맞닿은 영지가 반군에 붙는다), 진압·흩어짐 판정
  rebellionUpkeep(rb) {
    const s = this.state, RR = WORLD.rules.rebellion, h = rb.hegemon, cult = rb.cult, cap = CAPITALS[h];
    if (this.isDestroyed(h)) { this.endRebellion(rb, 'won'); return; }
    if (!this.provincesOf(cult).length) { this.endRebellion(rb, 'suppressed'); return; }
    if (this.owner(cap) === cult) {
      rb.lastCap = s.day;
      if (!rb.capDay) {
        rb.capDay = s.day;
        const C = FACTIONS[cult], H = FACTIONS[h];
        const text = `${C.name} 반군이 ${PROVINCES[cap].name}에 들어갔습니다. 수도를 잃은 ${H.name}의 땅이 흔들립니다 — 반군과 맞닿은 영지들이 하나둘 반군 편에 섭니다.`;
        this.log(`⚑ ${text}`, 'world');
        s.pendingReports.push({ special: 'news', title: '수도 함락', factions: [cult, h], text });
      }
    }
    // 수도를 잃은 동안: 패권 영지의 장악도가 날마다 줄고, 0 이 된 영지는 반군 땅과 맞닿아 있으면 반군에, 아니면 맞닿은 패권의 전쟁 상대(가장 센 쪽)에 넘어간다 (하루 한 겹)
    if (this.owner(cap) !== h && RR.unrest) {
      const fall = [];
      this.provincesOf(h).forEach((p) => {
        const pr = s.provinces[p];
        pr.control = Math.max(0, pr.control - RR.unrest);
        if (pr.control > 0) return;
        if (ADJACENCY[p].some((q) => this.owner(q) === cult)) { fall.push([p, cult]); return; }
        const foes = [...new Set(ADJACENCY[p].map((q) => this.owner(q)))].filter((o) => o !== h && FACTION_KEYS.includes(o) && this.atWar(o, h))
          .sort((a, b) => this.strength(b) - this.strength(a));
        if (foes.length) fall.push([p, foes[0]]);
      });
      fall.forEach(([p, to]) => {
        this.setOwner(p, to);
        s.provinces[p].control = 35;
        s.contracts = s.contracts.filter((c) => c.story || c.boss || c.campaign || c.final || c.scourge || c.province !== p || c.cat === 'conflict');
      });
      const toRebels = fall.filter(([, to]) => to === cult).map(([p]) => PROVINCES[p].short);
      if (toRebels.length) this.log(`⚑ ${FACTIONS[h].name}의 영지 ${toRebels.length}곳이 ${FACTIONS[cult].name} 반군 편에 섰습니다. (${toRebels.join('·')})`, 'world');
      fall.filter(([, to]) => to !== cult).forEach(([p, to]) => this.log(`⚔ 수도를 잃고 흔들리는 「${PROVINCES[p].name}」${josa(PROVINCES[p].name, '을', '를')} ${FACTIONS[to].name}${josa(FACTIONS[to].name, '이', '가')} 거두었습니다.`, 'world'));
      if (FACTION_KEYS.includes(h) && !this.provincesOf(h).length) { this.destroyFaction(h, cult); this.endRebellion(rb, 'won'); return; }
    }
    if (s.cornered && s.cornered[h] && s.cornered[h].done) {
      rb.cornered = rb.cornered || s.cornered[h].done;
      // 패권이 몰린 날 다른 재앙이 깨어 있어 공명으로 그쳤으면, 반군은 수도를 쥔 채 기다리다 그 재앙이 사라진 날 봉인을 깬다
      const seal = this.sealsOf(h).find((x) => x.grade === 'great');
      if (seal && !s.calamity && this.rebelSeal(seal, h)) {
        if (!s.cornered[h].omen && this.sealOmen(h, 0)) s.cornered[h].omen = s.day;
        this.breakSeal(seal, h);
        if (rb.end) return;
      }
    }
    // 90일 동안 수도를 얻지 못하면 흩어진다 (수도를 쥐었다 잃었으면 잃은 날부터 다시 센다)
    if (this.owner(cap) !== cult && s.day - Math.max(rb.day, rb.lastCap || 0) >= RR.disperseDays) this.endRebellion(rb, 'dispersed');
  },
  // 반란이 끝난다: 'suppressed' 진압 | 'dispersed' 흩어짐 | 'joined' 따르던 재앙에 합류 | 'won' 패권 멸망
  // (패권이 몰려도 반군은 흩어지지 않는다: 봉인이 깨지면 따르던 재앙에 합류하고, 아니면 수도를 쥔 채 버틴다)
  endRebellion(rb, how) {
    const s = this.state, RR = WORLD.rules.rebellion, h = rb.hegemon, cult = rb.cult, C = FACTIONS[cult], H = FACTIONS[h];
    rb.end = how;
    rb.endDay = s.day;
    if (s.cornered && s.cornered[h] && s.cornered[h].done) rb.cornered = rb.cornered || s.cornered[h].done;
    const alive = FACTION_KEYS.includes(h) && !this.isDestroyed(h);
    // 합류: 반군의 중심(봉기한 영지와 수도)만 재앙의 깃발 아래로 간다. 동요로 반군 편에 섰던 영지는 패권에게 돌아간다
    // (반군 땅을 모두 넘기면 재앙이 영지 20곳 넘게 쥐고 깨어나 암흑시대로 내달린다 — 봇 24판)
    const core = new Set([...rb.provinces, CAPITALS[h]]);
    const heldCap = this.owner(CAPITALS[h]) === cult, others = this.provincesOf(cult).filter((p) => !core.has(p)).length;
    this.provincesOf(cult).slice().forEach((p) => {
      const join = how === 'joined' && core.has(p);
      let to = join ? (s.secondHost?.by===h?s.secondHost.key:s.calamity) : alive ? h : null;
      if (!to) {
        const near = ADJACENCY[p].map((q) => this.owner(q)).filter((o) => FACTION_KEYS.includes(o) && !this.isDestroyed(o));
        to = near.length ? near.sort((a, b) => this.strength(b) - this.strength(a))[0] : 'locals';
      }
      this.setOwner(p, to);
      s.provinces[p].control = join ? 60 : RR.returnControl;
      if (join) (s.secondHost?.by===h?s.secondHost.origin:s.calamityOrigin)[p] = alive ? h : 'locals';
    });
    if (how === 'suppressed') rb.provinces.forEach((p) => { if (this.owner(p) === h) s.provinces[p].control = RR.returnControl; });
    s.wars = s.wars.filter((w) => !(w.rebel && (w.a === cult || w.b === cult)));
    this.dropDeadTargets();
    const text = {
      suppressed: `${H.name}${josa(H.name, '이', '가')} ${C.name} 반군을 진압했습니다. 반군이 쥐었던 땅이 다시 ${H.short}의 깃발 아래로 돌아갔지만, 민심은 아직 흉흉합니다.`,
      // 해산 시계는 수도를 쥐었다 잃은 날부터도 다시 돈다 (Q49): 지나간 승패를 단정하지 않는다
      dispersed: `${rb.capDay ? `수도를 잃은 ${C.name} 반군은 끝내 탈환하지 못하고 흩어졌습니다.` : `${C.name} 반군은 수도를 확보하지 못한 채 흩어졌습니다.`} 그들이 쥐었던 땅은 ${H.name}에게 돌아갔지만, 민심은 아직 흉흉합니다.`,
      joined: `${C.name} 반군이 ${FACTIONS[s.secondHost?.by===h?s.secondHost.key:s.calamity]?.name||'재앙'}의 깃발 아래로 들어갔습니다. 그들이 기다리던 날이 온 것입니다.`
        + (heldCap ? ` ${PROVINCES[CAPITALS[h]].name}도 그 깃발 아래 놓였습니다.` : '')
        + (others && alive ? ` 반군 편에 섰던 다른 영지 ${others}곳은 다시 ${H.short}의 깃발을 올렸습니다.` : ''),
      won: `${H.name}${josa(H.name, '이', '가')} 무너지자 ${C.name} 반군도 구심점을 잃고 흩어졌습니다.`,
    }[how];
    this.log(`⚑ ${text}`, 'world');
    s.pendingReports.push({ special: 'news', title: { suppressed: '반란 진압', dispersed: '반군 해산', joined: '반군 합류', won: '반군 해산' }[how], factions: [cult, h], text });
  },

  // ───────── 세계 2 타이 브레이커 「봉인의 속삭임」 (migration.md §5 Tie-breaker, M6; world_v2.json tiebreaker) ─────────
  // 100일까지 큰 재앙이 깨어나지 않았으면 (주인 결정 2026-12-02 8 — 작은 세력의 몰림·작은 재해는 막지 않는다) 100~130일 가운데 하루, 큰 봉인을 지키는 큰 세력 하나가
  // 극단적으로 강해진다 (국력 ×2, 줄지 않음). 사건은 셋 중 하나로만 끝난다 (주인 결정 2026-12-02 5 「결판 아닌 걸로」): 그 세력 자신의 큰 봉인이
  // 깨짐 (용의 맹약은 어느 수호 세력 쪽이든), 그 세력이 실제로 싸운 수호 세력이 그 전쟁으로 몰려 봉인이 깨짐 (이미 돌던 반란이 수도를 쥔 몰림은 아니다),
  // 그 세력이 영지 45곳 (제패 또는 전면전). 상관없는 곳의 봉인 붕괴는 결판이 아니다 — 사건은 열린 채 남고, 그 재앙과 싸우는 대동맹 동안에는
  // 새 전쟁을 열지 않는다 (강화·영웅은 그대로). 그 재앙의 토벌로 구원 엔딩이 나면 사건은 결판 없이 게임과 함께 끝난다.
  // 영웅은 그 세력 소속이다 (주인 결정 6): 길드는 적대(영웅 토벌·영웅이 지휘하는 의뢰), 편승(그 세력의 전쟁·결전 의뢰 — 영웅이 아군으로 함께 싸운다),
  // 방관 가운데 고른다. 한 판에 한 번.
  // s.tiebreak 는 세계 2 의 하루가 처음 볼 때 만든다 (s.cornered 와 같은 방식 — 옛 저장도 그대로 돈다, SAVE_VERSION 그대로):
  //   { at: 발동일, skip: 100일에 이미 큰 재앙이 깨어나 없는 판, cancelled: 발동 전에 큰 재앙이 깨어나 (또는 전면전으로) 취소된 날,
  //     re: 옛 규칙의 skip·cancelled 를 다시 연 날 (tbReopen — 한 번만),
  //     day, f, seal, gate, power: 국력 배율 가산, boosts: 안전장치 횟수, allies: 공포 연합, heroes: [영웅], end, endDay, endSeal, endBy,
  //     seen: 결판을 따져 본 재앙 기록 수 (s.calamityLog 색인), passed: [결판이 아니었던 봉인 붕괴 { day, seal, by, why }],
  //     collapsed: 끝내 결판이 없어 속삭임이 그 세력의 큰 봉인을 깬 날 (rules.collapse — 발동 180일 뒤, 모든 발동이 365일 전에 결판나게) }
  //   영웅 = { kind: 'leader' | 'lt', name, cap (부장: 대장 키), level, status: 'active' | 'beaten' | 'gone', day, by, branch, recruit, joined }
  // s.traitor[f] = true: 「배신자 길드」 (그 세력의 영웅을 이김). 평판 상한 rules.traitorCap, 제패 대신 전면전 (guildHostile)
  tbRules() { return WORLD.tiebreaker.rules; },
  // 타이 브레이커 세력의 전쟁은 강화로 끝나지 않는다 (결판이 날 때까지)
  tbNoPeace(w) { const tb = this.state.tiebreak; return !!tb && !!tb.f && !tb.end && (w.a === tb.f || w.b === tb.f); },
  // 국력 배율: 그 세력 ×(1 + power), 그 세력과 전쟁 중인 공포 연합 ×(1 + fearStrength) (strength 가 부른다)
  tbStrengthMul(f) {
    const tb = this.state.tiebreak;
    if (!tb || !tb.f || tb.end) return 1;
    if (f === tb.f) return 1 + tb.power;
    return tb.allies.includes(f) && this.atWar(f, tb.f) ? 1 + this.tbRules().fearStrength : 1;
  },
  // 아직 큰 재앙이 깨어나지 않았는가 (주인 결정 2026-12-02 8 「넓힘」): 큰 재앙이 깨어난 적이 없고, 전면전도 없다.
  // 작은 세력·작은 봉인 수호 세력(야를 연맹·칸국)의 몰림·멸망과 작은 재해(s.scourge)는 막지 않는다. 큰 봉인 수호 세력이 몰리면
  // 그 봉인이 깨져 큰 재앙이 깨어나므로 (cornerDaily → breakSeal) 따로 볼 것이 없다. 옛 조건(멸망·몰림이 한 번도 없을 때)은 봇 144판 중
  // 3판이 1년 내내 큰 재앙·엔딩 없이 끝났다 (Q48 자연 플레이에서도 흑수 몰림으로 미발동). 시험 장치 Game.tbForce 는 이제 같은 조건이다
  // 새 규칙 판: 버티는 큰 봉인(s.sealWait)도 「깨어날 큰 재앙」으로 친다 (준비되면 바로 깨진다)
  tbCalm() {
    const s = this.state;
    return !(s.over || s.calamity || s.calamityDefeated || (s.calamityLog || []).length || (s.totalWar && !s.totalWar.end) || s.sealWait);
  },
  // 발동 창 [판정일, 마지막 날]. 옛 판과 새 규칙 판의 기본(sealGate.tbWait false)은 R.window 그대로 — 속삭임이 깨는 봉인은 breakSeal 에서 준비를 기다린다.
  // tbWait 이면 길드가 큰 봉인 준비를 갖춘 날(s.sealReady — backstopDay 가 있으면 늦어도 그 뒤)부터 같은 길이의 창으로 미룬다 (준비 전 ×2 세력이 세계 정치를 오래 비틀지 않게).
  // 그때 아직 준비 전이면 null (판정하지 않는다)
  tbWindow() {
    const R = this.tbRules(), W = R.window;
    if (!this.sealGateOn() || !this.rkT().sealGate.tbWait) return W;
    if (!this.sealReady()) return null;
    const d0 = Math.max(W[0], this.state.sealReady.day);
    return [d0, d0 + W[1] - W[0]];
  },
  // 하루 한 번 (sealWorldDaily — 몰림 판정 뒤라 그날 큰 봉인 수호 세력이 몰려 큰 재앙이 깨어났으면 발동하지 않는다). 게임이 끝난 날에도 결말만은 적는다
  tiebreakDaily() {
    const s = this.state, R = this.tbRules();
    if (!R) return;
    let tb = s.tiebreak;
    if (tb && tb.f) {
      if (!tb.end) this.tiebreakUpkeep(tb);
      if (!s.over) this.tbRecruitDaily(tb);
      return;
    }
    if (s.over) return;
    if (!tb) {
      const W = this.tbWindow();   // 옛 판은 R.window 그대로. 새 규칙 판은 길드가 준비된 날부터 (준비 전이면 null — 판정을 미룬다)
      if (!W || s.day < W[0]) return;
      // 판정하는 날 (100일): 아직 큰 재앙이 깨어나지 않았으면 그날 세계 난수 한 번으로 발동일을 고른다. 아니면 이 판에는 없다
      if (!this.tbCalm()) { s.tiebreak = { skip: s.day }; return; }
      // 옛 저장 (M6 전에 저장해 100일 뒤에 불러옴): 창이 지났으면 이 판에는 없고, 창 안이면 남은 날 가운데서 고른다 (보통 판은 100일 — 그대로)
      if (s.day > W[1]) { s.tiebreak = { skip: s.day, late: true }; return; }
      tb = s.tiebreak = { at: randBy(Math.random, Math.max(s.day, W[0]), W[1]) };
    }
    if ((tb.skip || tb.cancelled) && !(tb = this.tbReopen(tb))) return;
    if (!this.tbCalm()) { tb.cancelled = s.day; return; }   // 그 사이에 큰 재앙이 깨어나면 (전면전이 열리면) 취소
    if (s.day >= tb.at) this.fireTiebreak();
  },
  // 옛 규칙의 기록 다시 보기 (M6 이어하기, docs/agents/tasks/M6-whisper-trigger-save-transition.md): 7000271 전의 규칙은 작은 세력의 멸망·몰림만으로도
  // { skip } (100일) 이나 { at, cancelled } (발동일 전) 를 적었다. 넓힌 규칙이 스스로 적는 skip·cancelled 는 큰 재앙 기록·재앙 토벌·게임 종료·
  // 전면전·후보 없음 가운데 하나가 있어야 생기고 그것들은 한 번 생기면 지워지지 않으므로 (s.calamityLog·s.calamityDefeated·s.over·s.totalWars),
  // 그 어느 것도 없는 기록은 옛 규칙의 것이다. 그런 기록을 창(100~130일) 안에서 처음 보는 날 한 번만 다시 연다:
  //   skip → 남은 날 (그날~130일) 가운데 세계 난수 한 번으로 발동일. cancelled → 원래 발동일 그대로 (난수 없음) — 이미 지났으면 그날 바로 발동
  //   (넓힌 규칙이라면 그날 이미 발동했을 것이므로 가장 가까운 날). 다시 연 기록은 re: 그날 — 그 뒤에 다시 취소되면 또 열지 않는다.
  // 발동했거나 결판난 기록 (f), late, 창 밖 (130일 뒤) 은 그대로. 다시 열지 않으면 null, 열면 새 기록
  tbReopen(tb) {
    const s = this.state, R = this.tbRules();
    if (!R || tb.f || tb.late || tb.re || s.day < R.window[0] || s.day > R.window[1]) return null;
    if (!this.tbCalm() || s.totalWar || (s.totalWars || []).length || !this.tbCands().length) return null;
    const at = tb.cancelled && tb.at ? tb.at : randBy(Math.random, Math.max(s.day, R.window[0]), R.window[1]);
    return (s.tiebreak = { at, re: s.day });
  },
  // 발동할 수 있는 세력: 살아 있고 큰 봉인을 지키는 큰 세력 가운데 영지가 있고 전면전의 패권이 아니며 아직 몰리지 않은 세력. 난수를 쓰지 않는다
  tbCands() {
    const s = this.state, greatOf = (g) => this.sealsOf(g).find((x) => x.grade === 'great');
    return this.aliveFactions().filter((g) => !FACTIONS[g].minor && greatOf(g) && this.provincesOf(g).length && !this.totalWarFoe(g)
      && !(s.cornered && s.cornered[g] && s.cornered[g].done));   // 이미 몰린 세력은 봉인을 다시 깰 수 없다 (큰 봉인 수호 세력이 몰리면 큰 재앙이 깨어나 발동하지 않으므로 시험 장치에서만 생긴다)
  },
  // 맞닿은 살아 있는 세력 (작은 세력 포함. 재앙·재해·반군·주민은 FACTION_KEYS 가 아니다)
  tbNeighbours(f) {
    const set = new Set();
    this.provincesOf(f).forEach((p) => ADJACENCY[p].forEach((q) => { const o = this.owner(q); if (o !== f && FACTION_KEYS.includes(o) && !this.isDestroyed(o)) set.add(o); }));
    return FACTION_KEYS.filter((g) => set.has(g));
  },
  // 발동. force: 시험 장치가 고른 세력 (없으면 살아 있는 큰 봉인 수호 큰 세력 중 세계 난수로 하나)
  fireTiebreak(force) {
    const s = this.state, R = this.tbRules(), T = WORLD.tiebreaker, N = T.news.fire;
    if (s.tiebreak && s.tiebreak.f) return null;   // 한 판에 한 번
    const old = s.tiebreak, tb = (s.tiebreak = { at: old && !old.f && old.at ? old.at : s.day });   // 시험 장치가 억지로 부르면 skip·cancelled 기록은 버린다
    const greatOf = (g) => this.sealsOf(g).find((x) => x.grade === 'great');
    const cands = this.tbCands();
    if (!cands.length) { tb.cancelled = s.day; return null; }
    const f = force && cands.includes(force) ? force : pick(cands);
    const seal = greatOf(f), gate = !!seal.gate && seal.keepers.indexOf(f) > 0;   // 부족 연합 쪽은 「산의 문」으로만 적는다 (SPOILERS.md 4)
    // 부장 둘: 아직 영입되지 않은 대장 (시기별 대장 중 소문 전·과제 중·떠난 이). 대장 영입 흐름을 다시 쓴다 — 그동안 상태는 'foe' (과제·영입 의뢰가 돌지 않는다)
    // 과제를 이루고 영입 차례를 기다리는 대장(cs.wait — js/captains.js 영입 자리)은 뽑지 않는다: 그 방문은 이미 얻은 것이다
    // CR: 소문 판은 과제를 채운 대장(cs.ready)·소문이 난 대장(cs.rumor)도 뽑지 않는다 — 이룬 과제는 이미 얻은 것 (같은 규칙)
    const pool = CAPTAIN_PHASES.flatMap((ph) => ph.list).filter((k) => s.captains && s.captains[k] && R.ltFrom.includes(s.captains[k].status) && s.captains[k].wait == null
      && !(s.capRumor && (s.captains[k].ready != null || s.captains[k].rumor != null))
      && !this.capWasMember(k));   // D59: 합류했다 떠난 대장은 뽑지 않는다 (떠난 대장 재초빙 없음 — js/captains.js capWasMember). 소문 판(새 게임 기본)은 합류한 대장이 cs.ready 로 이미 빠져 추첨이 그대로다
    const heroes = [{ kind: 'leader', name: T.heroKit[seal.key].name, status: 'active' }];
    while (heroes.length < 1 + R.lieutenants && pool.length) {
      const k = pool.splice(Math.floor(Math.random() * pool.length), 1)[0], cs = s.captains[k];
      cs.was = cs.status; cs.status = 'foe';
      delete cs.quiet;   // CR: 소문 전에 소리 없이 떠난 대장도 부장으로 이름이 알려졌다 — 다시 숨기지 않는다 (js/captains.js capHidden)
      heroes.push({ kind: 'lt', cap: k, name: CAPTAINS[k].name, status: 'active' });
    }
    Object.assign(tb, { day: s.day, f, seal: seal.key, gate, power: R.power, boosts: 0, allies: this.tbNeighbours(f), heroes, end: null,
      seen: (s.calamityLog || []).length });   // 발동 뒤의 재앙 기록만 결판으로 따진다 (tbResolved)
    // 겁먹은 이웃끼리 관계 +fearRelations, 그 세력은 관계 warAt 이하인 이웃 모두에 선전포고 (전쟁 상한 무시, 강화 없음).
    // 큰 재앙과 싸우는 대동맹 동안에는 전쟁을 열지 않는다 (시험 장치로 그때 발동시킨 판만 — 보통 판은 재앙이 있으면 발동하지 않는다)
    tb.allies.forEach((a) => tb.allies.forEach((b) => { if (a < b) this.changeRelation(a, b, R.fearRelations); }));
    const foes = s.calamity ? [] : this.tbDeclare(tb);
    tb.fought = this.warsOf(f).filter((g) => FACTION_KEYS.includes(g));   // 발동 뒤 그 세력과 싸운 세력 (결판 'other' 판정, 날마다 더한다)
    const F = FACTIONS[f], vars = { f: F.name, hero: heroes[0].name, seal: gate ? seal.gate.name : seal.name, at: WORLD.rules.conquest.at,
      foes: foes.map((g) => FACTIONS[g].name).join('·') };
    // 소식 (Q49): 사건 한 문단 · 선전포고 · 길드가 할 일 (적대·편승·방관) · 결판 조건을 줄마다 (js/ui.js 가 줄바꿈마다 문단을 나눈다)
    const text = [this.fillText(N.text, vars), foes.length ? this.fillText(N.declare, vars) : null, N.guild ? this.fillText(N.guild, vars) : null, this.fillText(N.foot, vars)]
      .filter(Boolean).join('\n');
    this.log(`☾ ${N.title}: ${F.name} 국력 ×${1 + tb.power} — ${heroes.map((h) => h.name).join(', ')}`, 'world');
    s.pendingReports.push({ special: 'news', title: N.title, factions: [f, ...foes], text });
    return tb;
  },
  // 새로 맞닿은 이웃은 공포 연합에 들고, 관계가 warAt 이하인 이웃과는 바로 전쟁 (상한 무시). 선포한 상대 목록
  tbDeclare(tb) {
    const R = this.tbRules(), f = tb.f, out = [];
    this.tbNeighbours(f).forEach((g) => {
      if (!tb.allies.includes(g)) tb.allies.push(g);
      if (this.atWar(f, g) || this.relation(f, g) > R.warAt) return;
      this.startWar(f, g, true);
      out.push(g);
    });
    return out;
  },
  tiebreakUpkeep(tb) {
    const s = this.state, R = this.tbRules(), f = tb.f;
    tb.fought = tb.fought || [];
    this.warsOf(f).forEach((g) => { if (FACTION_KEYS.includes(g) && !tb.fought.includes(g)) tb.fought.push(g); });
    const days = s.day - tb.day;
    // 끝내 결판이 나지 않으면 (발동 collapse.after 일 뒤, 큰 재앙이 깨어 있지 않고 그 봉인이 깨질 수 있는 날) 불어난 속삭임이 그 세력을 삼켜
    // 그 세력의 큰 봉인이 깨진다 — 결판 (a) 'seal' (TIEBREAKER.idea 「무리하다 무너져 자기 봉인을 깬다」). 모든 발동이 365일 전에 결판나게 하는 마지막 장치
    const CO = R.collapse;
    if (CO && !s.over && days >= CO.after && !s.calamity && !this.isDestroyed(f) && this.provincesOf(f).length) {
      const seal = this.sealByKey(tb.seal);
      // 새 규칙 판: 붕괴도 길드 준비(sealReady — 옛 판은 늘 true)를 기다린다 (준비 전에 「무너져 내렸다」 소식 뒤 「버팁니다」가 붙지 않게).
      // 그 세력이 몰려 자기 봉인이 버티는 중이면 붕괴 소식을 날마다 다시 내지 않는다
      if (seal && this.sealCanBreak(seal, f) && !this.sealHeld(seal.key) && this.sealReady()) {
        const N = WORLD.tiebreaker.news.collapse, sealName = tb.gate ? seal.gate.name : seal.name;
        if (N) {
          const text = this.fillText(N.text, { f: FACTIONS[f].name, seal: sealName });
          this.log(`☾ ${N.title}: ${text}`, 'world');
          s.pendingReports.push({ special: 'news', title: N.title, factions: [f], text });
        }
        tb.collapsed = s.day;
        this.breakSeal(seal, f);
      }
    }
    const how = this.tbResolved(tb);
    if (how) { this.endTiebreak(tb, how); return; }
    if (s.over) return;   // 게임이 끝났다 (구원 등): 결판을 억지로 내지 않고, 끝난 뒤에 전쟁을 다시 열지도 않는다
    // 멸망했지만 반란으로 미뤄 둔 큰 봉인이 걸려 있다 (tbResolved — 'fallen' 대신 기다린다): 그 봉인이 깨질 때까지 전쟁·강화·의뢰는 없다
    if (this.isDestroyed(f)) return;
    // 매주: 새로 맞닿은 이웃도 공포 연합에 들고 관계 문턱 아래면 바로 전쟁. fearDrift (기본 0 = 끔) 만큼 그 세력과 이웃의 관계가 나빠진다.
    // 큰 재앙이 깨어 있는 동안(대동맹)은 쉰다: 대동맹 세력끼리 새 전쟁을 열지 않는다 (국력 배율·영웅은 그대로)
    if (days > 0 && days % 7 === 0 && !s.calamity) {
      if (R.fearDrift) this.tbNeighbours(f).forEach((g) => this.changeRelation(f, g, R.fearDrift));
      const foes = this.tbDeclare(tb);
      if (foes.length) this.log(`⚔ ${FACTIONS[f].name}${josa(FACTIONS[f].name, '이', '가')} ${foes.map((g) => FACTIONS[g].name).join('·')}에 전쟁을 선포했습니다. (봉인의 속삭임)`, 'world');
    }
    // 안전장치: 발동 after 일 뒤부터 every 일마다 국력 +step
    const FS = R.failsafe;
    if (days >= FS.after && (days - FS.after) % FS.every === 0) {
      tb.power += FS.step; tb.boosts++;
      const N = WORLD.tiebreaker.news.surge, text = this.fillText(N.text, { f: FACTIONS[f].name });
      this.log(`☾ ${N.title}: ${FACTIONS[f].name} 국력 ×${+(1 + tb.power).toFixed(2)}`, 'world');
      s.pendingReports.push({ special: 'news', title: N.title, factions: [f], text });
    }
    this.checkTbContracts(tb);
  },
  // 결판 (주인 결정 2026-12-02 5): 'seal' 그 세력의 큰 봉인이 깨짐 (용의 맹약은 어느 수호 세력 쪽에서 깨져도) | 'other' 그 세력이 싸운 수호 세력이
  // 그 전쟁으로 몰려 다른 큰 봉인이 깨짐 | 'totalwar' 45곳에 닿았는데 길드와 적대라 전면전 | 'conquest' 45곳 (제패 엔딩, 또는 그날 판정 전) |
  // 'fallen' 그 세력이 멸망했는데 봉인이 깨질 수 없었다 (재앙이 이미 깨어 있어 공명으로 그침 — 사건을 이어 갈 세력이 없다).
  // 발동 뒤의 재앙 기록을 차례로 한 번씩 따져(tb.seen) 처음 맞는 기록이 결판이다. 'rebel'(반란이 만든 몰림)·'elsewhere'(그 세력이 싸운 적 없는
  // 수호 세력)는 결판이 아니다 — tb.passed 에 적고 사건은 이어진다. 같은 날 기록이 여럿이어도 차례대로 따진다
  tbResolved(tb) {
    const s = this.state, f = tb.f, log = s.calamityLog || [];
    // 옛 저장 (seen 이 없다): 발동일부터의 기록. 그때는 기록 하나로 사건이 끝났으므로 열린 사건에는 발동 뒤 기록이 없다
    if (tb.seen == null) { const i = log.findIndex((x) => x.day >= tb.day); tb.seen = i < 0 ? log.length : i; }
    while (tb.seen < log.length) {
      const i = tb.seen++, cl = log[i], why = this.tbJudge(tb, cl);
      if (why === 'seal' || why === 'other') { tb.endLog = i; return why; }
      (tb.passed = tb.passed || []).push({ day: cl.day, seal: cl.seal, by: cl.by, why });
      if (!s.over) this.tbHoldNews(tb, cl);
    }
    if (s.totalWar && s.totalWar.f === f && s.totalWar.day >= tb.day) return 'totalwar';
    // 「바로 해방」 (주인 결정 2026-12-10): 45곳 + 적대였지만 이미 수도를 잃어 전면전 대신 해방으로 끝났다 — 전면전 갈래와 같은 결판
    if (s.ending && s.ending.key === 'liberation' && s.ending.early && s.ending.f === f) return 'totalwar';
    if (s.ending && s.ending.key === 'conquest' && s.ending.f === f) return 'conquest';
    // 멸망: 사건을 이어 갈 세력이 없다. 단 반란으로 미뤄 둔 그 세력의 큰 봉인이 걸려 있으면 (deferredSealBreaks — 지금 재앙이 토벌되는 날 깨진다)
    // 그 봉인 붕괴가 결판 (a) 이다: 열어 둔다 (주인 결정 2026-12-02 5 「미뤄 둔 봉인은 다음 결판이 그대로 센다」)
    // 새 규칙 판: 그 세력이 몬 큰 봉인이 길드 준비를 기다리며 버티는 중이어도 (sealWait) 같다 — 깨지는 날이 결판이다
    if (this.isDestroyed(f) && !this.deferredSealBreaks().some((x) => x.h === f) && !this.sealHeld(tb.seal, f)) return 'fallen';
    if (this.provincesOf(f).length >= WORLD.rules.conquest.at) return 'conquest';
    return null;
  },
  // 재앙 기록 하나가 이 사건의 결판인가: 'seal' | 'other' (결판) | 'rebel' | 'elsewhere' (결판 아님)
  tbJudge(tb, cl) {
    const s = this.state, f = tb.f;
    if (cl.seal === tb.seal) return 'seal';
    const c = cl.by && s.cornered && s.cornered[cl.by];
    // 몰림의 원인: 새 기록은 cause 를 들고 있다. 옛 기록은 몰림 방식(반군의 수도 점거)과 반란 봉인 표시로 가른다
    const cause = cl.cause || (c && c.cause) || ((c && c.how === 'rebels') || cl.rebel ? 'rebels' : 'war');
    if (cause === 'rebels') return 'rebel';
    const fought = (tb.fought || []).includes(cl.by) || (cl.foes || []).includes(f) || cl.fell === f;
    // 그 전쟁 때문인가: 그 세력이 멸망시켰거나, 수도를 쥐었거나, 몰린 세력의 시작 영지를 가장 많이 쥐었다 (cornerTakers). 싸운 적은 있지만
    // 다른 세력이 몰아넣은 몰림은 결판이 아니다. 몰아넣은 쪽 기록이 없는 옛 기록은 싸운 적이 있으면 결판으로 친다
    const by = cl.fell === f || (cl.took ? cl.took.includes(f) : !!(c && c.took ? c.took.includes(f) : true));
    return fought && by ? 'other' : 'elsewhere';
  },
  // 결판이 아닌 봉인 붕괴: 사건은 이어진다 (그 재앙과 싸우는 동안 그 세력도 칼을 거둔다)
  tbHoldNews(tb, cl) {
    const s = this.state, N = WORLD.tiebreaker.news.hold, F = FACTIONS[tb.f];
    if (!N) return;
    const seal = this.sealByKey(cl.seal);
    const sealName = seal ? (seal.gate && seal.keepers.indexOf(cl.by) > 0 ? seal.gate.name : seal.name) : '';
    const text = this.fillText(N.text, { f: F.name, seal: sealName });
    this.log(`☾ ${N.title}: ${text}`, 'world');
    s.pendingReports.push({ special: 'news', title: N.title, factions: [tb.f], text });
  },
  endTiebreak(tb, how) {
    const s = this.state, N = WORLD.tiebreaker.news.end, F = FACTIONS[tb.f];
    tb.end = how; tb.endDay = s.day;
    // 결판이 된 재앙 기록 (발동 뒤 처음 기록이 아니라 실제로 고른 기록 — tbResolved 의 tb.endLog)
    const cl = (how === 'seal' || how === 'other') && tb.endLog != null ? (s.calamityLog || [])[tb.endLog] : null;
    if (cl) { tb.endSeal = cl.seal; tb.endBy = cl.by; }   // endBy: 몰려 봉인을 깬 수호 세력 (공포 연합이었는지는 tb.allies)
    // 아직 꺾이지 않은 영웅은 흩어진다. 부장은 원래 자리로 (영입 과제가 이어진다). 「영웅 토벌」 의뢰는 내리고 영웅 지휘·동행 표시는 거둔다
    const gone = tb.heroes.filter((h) => h.status === 'active');
    gone.forEach((h) => {
      h.status = 'gone';
      if (h.cap && s.captains[h.cap] && s.captains[h.cap].status === 'foe') this.tbRestoreCaptain(h.cap);
    });
    tb.heroes.forEach((h, i) => this.tbRetireHero(i));
    // 봉인 이름은 깬 쪽에서 본 이름으로 (부족 연합이 깼으면 「산의 문」). 용의 맹약이 다른 수호 세력 쪽에서 깨졌으면 그 세력과 봉인을 잇지 않는 글로 (SPOILERS.md 4)
    const seal = cl ? this.sealByKey(cl.seal) : null;
    // 부족 연합(산의 문) 쪽 사건이 맹약의 불(왕국) 쪽에서 깨진 봉인으로 끝났으면 봉인 이름을 적지 않는다 — 두 자물쇠를 잇지 않는다 (SPOILERS.md 4)
    const sealName = !seal ? '' : tb.gate && cl.by !== tb.f && cl.seal === tb.seal ? '큰 봉인 하나'
      : seal.gate && seal.keepers.indexOf(cl.by) > 0 ? seal.gate.name : seal.name;
    const key = cl ? (how === 'seal' && cl.by === tb.f ? 'seal' : 'other') : how === 'fallen' ? 'fallen' : 'conquest';
    const vars = { f: F.name, seal: sealName, heroes: gone.map((h) => h.name).join('·') };
    const text = this.fillText(N[key], vars) + (gone.length ? ` ${this.fillText(N.heroes, vars)}` : '');
    this.log(`☾ ${N.title}: ${text}`, 'world');
    s.pendingReports.push({ special: 'news', title: N.title, factions: [tb.f], text });
  },
  // 부장으로 나갔던 대장을 원래 자리로. 소문 전('locked')이었는데 그 사이 그 시기의 과제가 열렸으면 과제('challenge')로 —
  // checkCaptains 는 시기가 열리는 날에만 'locked' 대장을 과제로 올리므로, 'locked' 로 돌려 두면 영영 영입할 수 없다
  tbRestoreCaptain(key) {
    const s = this.state, cs = s.captains[key], ph = this.captainPhase(key);
    let st = cs.was || 'lost';
    if (st === 'locked' && ph && s.phases && s.phases[ph.key] !== 'locked') st = 'challenge';
    cs.status = st;
    // 과제로 돌아오면 그날이 공개일 (부장으로 나가 있던 동안 기한(window)이 흐르지 않게)
    if (st === 'challenge') cs.open = s.day;
    // 도박꾼 셈 기준점: 소문 전에 나갔던 대장은 돌아온 날부터 센다. 과제 중에 나갔던 대장은 원래 기준점 그대로 (그 사이 성공도 셈 — 손해 없음)
    if (st === 'challenge' && (cs.gb === null || cs.was === 'locked')) cs.gb = this.gambleBase();
    // CR: 소문 판 — 돌아온 대장은 숨은 과제 (조건 채움·소문·연락 표시를 지운다. 옛 저장의 cs.known 은 그대로 — 옛 규칙)
    if (st === 'challenge' && s.capRumor) ['ready', 'rumor', 'loc', 'met', 'rw', 'rp', 'rs'].forEach((f) => { delete cs[f]; });
    delete cs.quiet;   // CR: 부장으로 이름이 알려진 대장은 소문 전 떠남(cs.quiet)으로 다시 숨기지 않는다
    delete cs.was;
    delete cs.wait;   // 영입 차례(js/captains.js 영입 자리)는 남기지 않는다 — 돌아온 날부터 과제를 다시 이룬다
  },
  // 영웅 i 가 더는 나오지 않는다 (꺾였거나 흩어짐): 그 영웅의 「영웅 토벌」 의뢰를 내리고, 그 영웅이 지휘하던(적 쪽)·동행하던(편승, 아군 쪽)
  // 게시판의 의뢰는 남은 영웅에게 넘기거나 (없으면) 표시·요구 전투력·제목을 처음대로 돌린다. 출격한 의뢰는 그대로 (편성이 이미 끝났다 —
  // 돌아와 이겨도 이미 꺾였거나 흩어진 영웅이라 tbHeroBeaten 이 아무것도 하지 않는다: 보상이 두 번 나오지 않는다)
  tbRetireHero(i) {
    const s = this.state, tb = s.tiebreak;
    s.contracts = s.contracts.filter((c) => c.tbHero !== i);
    s.contracts.forEach((c) => {
      if (c.tbLead !== i && c.tbAlly !== i) return;
      const base = c.tbBase || { req: c.req, title: c.title };
      delete c.tbLead; delete c.tbAlly; delete c.tbBase;
      c.req = base.req; c.title = base.title;
      if (tb && !tb.end) this.tbLeadMark(c, true);   // 남은 영웅이 이어받는다 (endTiebreak 뒤에는 tb.end 라 표시만 거둔다)
    });
  },
  // 「영웅 토벌」: 공포 연합 세력(그 세력과 전쟁 중, 가장 센 쪽부터)이 그 세력의 전선 영지에 낸다. 영웅마다 하나, 마감 없음
  // ★ = 길드 등급 기준 ★(등급 + 2) + heroLevel (우두머리 +3, 부장 +2) — 지역 보스급
  checkTbContracts(tb) {
    const s = this.state, R = this.tbRules(), f = tb.f;
    s.contracts = s.contracts.filter((c) => c.tbHero == null || (tb.heroes[c.tbHero] && tb.heroes[c.tbHero].status === 'active'));   // 꺾인 영웅의 토벌 의뢰는 남기지 않는다
    tb.heroes.forEach((h, i) => {
      if (h.status !== 'active') return;
      if (s.contracts.some((c) => c.tbHero === i) || s.missions.some((mi) => mi.contract.tbHero === i)) return;
      const issuers = tb.allies.filter((g) => this.atWar(g, f) && this.willHire(g))
        .sort((a, b) => this.strength(b) - this.strength(a) || FACTION_KEYS.indexOf(a) - FACTION_KEYS.indexOf(b));
      let p = null, issuer = null;
      for (const g of issuers) {
        const fr = this.frontOf(f, g).filter((q) => this.provinceOpen(q));
        if (fr.length) { p = fr[i % fr.length]; issuer = g; break; }
      }
      if (!p) return;
      const level = clamp(this.rankIndex() + 2 + R.heroLevel[h.kind === 'leader' ? 'leader' : 'lieutenant'], 3, this.maxContractLevel());
      const c = this.makeContract({ province: p, issuer, target: f, type: 'raid', level, size: 4 + this.contractSizeGrow(), reqSize: 4, noDeadline: true, title: `영웅 토벌 — ${h.name}` });
      c.tbHero = i;
      c.req = Math.round(c.req * R.heroReq);
      c.reward = Math.round(c.reward * R.heroPay);
      c.rep *= 2;
      c.expires = STORY_EXPIRES;
      s.contracts.unshift(c);
    });
  },
  // 영웅은 그 세력 소속이다 (주인 결정 2026-12-02 6). 결전(always)과 전쟁 의뢰(번호가 leadEvery 의 배수)에 남은 영웅 하나가 나선다:
  //  적대 — 그 세력을 상대로 한 의뢰: 영웅이 적을 지휘한다 (tbLead, 요구 전투력 ×leadReq). 이기면 그 영웅을 꺾은 것 (tbHeroBeaten)
  //  편승 — 그 세력이 낸 다른 세력 상대 의뢰: 영웅이 아군 지원 부대를 이끈다 (tbAlly, 요구 전투력 ×allyReq). 토벌 보상·배신자·평판 −65 는 없다
  // (난수를 쓰지 않는다)
  // tbBase: 표시 전의 요구 전투력·제목 (영웅이 빠지면 tbRetireHero 가 되돌린다)
  tbLeadMark(c, always) {
    const tb = this.state.tiebreak;
    if (!tb || !tb.f || tb.end || !c) return;
    const foe = c.target === tb.f, ally = !foe && c.issuer === tb.f && FACTION_KEYS.includes(c.target);
    if (!foe && !ally) return;
    const R = this.tbRules();
    if (!always && c.id % R.leadEvery) return;
    const act = tb.heroes.map((h, i) => (h.status === 'active' ? i : -1)).filter((i) => i >= 0);
    if (!act.length) return;
    const i = act[c.id % act.length];
    c.tbBase = { req: c.req, title: c.title };
    if (foe) {
      c.tbLead = i;
      c.req = Math.round(c.req * R.leadReq);
      c.title = `${c.title} (${tb.heroes[i].name} 지휘)`;
    } else {
      c.tbAlly = i;
      c.req = Math.round(c.req * (R.allyReq ?? 1));
      c.title = `${c.title} (${tb.heroes[i].name} 동행)`;
    }
  },
  // 의뢰에 적으로 나오는 영웅 (출격 편성 js/muster.js 가 적 첫 부대의 우두머리 자리에 세운다). 아직 꺾이지 않은 영웅만
  tbHeroOf(c) {
    const tb = this.state.tiebreak, i = c && (c.tbHero != null ? c.tbHero : c.tbLead);
    if (!tb || !tb.heroes || i == null) return null;
    const h = tb.heroes[i];
    return h && h.status === 'active' ? h : null;
  },
  // 편승: 길드 편에서 함께 싸우는 영웅 (js/muster.js 가 아군 지원 부대의 우두머리 자리에 세운다). 아직 꺾이지 않은 영웅만
  tbAllyOf(c) {
    const tb = this.state.tiebreak, i = c && c.tbAlly;
    if (!tb || !tb.heroes || i == null) return null;
    const h = tb.heroes[i];
    return h && h.status === 'active' ? h : null;
  },
  // 영웅을 이겼다 (js/contract.js resolveMission): 갈래와 상관없이 그 세력 평판이 traitorStanding 이하로, 「배신자 길드」 표시. 갈래는 보고서에서 고른다
  // out: 임무 보고서의 평판 목록 (report.standing) — 떨어진 평판을 같은 세력 칸에 더해 보여 준다
  tbHeroBeaten(i, c, out) {
    const s = this.state, tb = s.tiebreak, R = this.tbRules();
    const h = tb && tb.heroes && tb.heroes[i];
    if (!h || h.status !== 'active') return false;
    h.status = 'beaten'; h.day = s.day; h.level = c.level; h.by = c.tbHero != null ? 'hunt' : c.campaign ? 'campaign' : 'war';
    this.tbRetireHero(i);
    const f = tb.f, F = FACTIONS[f], st = s.factions[f];
    // changeStanding 으로 내린다: -60 을 넘는 「적으로 간주」 기록이 남고, 보고서에도 보인다
    if (st && st.standing > R.traitorStanding) {
      const d = [];
      this.changeStanding(f, R.traitorStanding - st.standing, d, true);
      d.forEach((x) => { const o = out && out.find((y) => y.f === x.f); if (o) o.d += x.d; else if (out) out.push(x); });
    }
    const first = !(s.traitor && s.traitor[f]);
    (s.traitor = s.traitor || {})[f] = true;
    if (first) {
      const N = WORLD.tiebreaker.news.traitor, text = this.fillText(`${N.text}\n${N.foot}`, { f: F.name, hero: h.name, guild: s.guildName, standing: this.standing(f), cap: R.traitorCap });
      this.log(`☾ ${N.title}: ${F.name} 현재 평판 ${this.standing(f)} (이후 평판 상한 ${R.traitorCap})`, 'bad');   // L16: 깎인 폭이 아니라 바뀐 뒤의 값
      s.pendingReports.push({ special: 'news', title: N.title, factions: [f], text });
    }
    s.pendingReports.push({ special: 'tbChoice', hero: i, f, name: h.name, branches: this.tbBranches(i) });
    return true;
  },
  // 고를 수 있는 갈래: 영입은 부장만, 그리고 맞수(동시 영입 불가, js/captains.js apartBlocker)가 이미 합류했으면 없다 —
  // 영입해도 「속삭임 끊기」 뒤 떠나므로 처치·포로 보상만 날리는 함정이었다 (12-04 검토). 보고서 화면·봇은 고를 때 다시 묻는다
  tbBranches(i) {
    const tb = this.state.tiebreak, h = tb && tb.heroes && tb.heroes[i];
    if (!h) return [];
    // D59: 합류했다 떠난 대장(옛 저장에서 이미 부장으로 뽑힘)도 영입 없음 — 떠난 대장 재초빙 없음 (js/captains.js capWasMember)
    return h.kind === 'lt' && h.cap && !this.apartBlocker(h.cap) && !this.capWasMember(h.cap) ? ['kill', 'ransom', 'recruit'] : ['kill', 'ransom'];   // Q115 남은 곳: 대장 키를 떼어 둔 부장(h.capOdd)은 영입 없음
  },
  tbGear(h) {
    const tb = this.state.tiebreak;
    if (h.kind === 'leader') return WORLD.tiebreaker.heroKit[tb.seal].gear;
    const base = (CAPTAIN_CLASSES[h.cap] && CLASS_WEAPON[CAPTAIN_CLASSES[h.cap].style]) || 'sword';   // Q115 남은 곳: 대장 키를 떼어 둔 부장은 기본 무기 (h.capOdd)
    const bonus = {};
    Object.entries(ITEM_BASES[base].bonus).forEach(([k, v]) => { bonus[k] = Math.round(v * 4) + 2; });
    return { base, name: `${h.name}의 ${ITEM_BASES[base].name}`, bonus };
  },
  // 갈래의 보상 (보고서 화면·봇): 금화는 값 × 그 영웅을 꺾은 의뢰의 ★
  tbBranchInfo(i, b) {
    const tb = this.state.tiebreak, h = tb.heroes[i], W = this.tbRules().rewards;
    if (b === 'kill') { const g = this.tbGear(h); return { label: '처치', desc: `「${g.name}」 + 금화 ${W.killGold * h.level}` }; }
    if (b === 'ransom') return { label: '포로', desc: `몸값 금화 ${W.ransomGold * h.level} · 공포 연합 평판 +${W.ransomStanding}` };
    // L10 C6: 「속삭임 끊기」 — 마감 없음 (STORY_EXPIRES) · 이기면 합류 (tbRecruitJoin) · 지면 다음 날 다시 올라옴 (tbRecruitDaily)
    return { label: '영입', desc: `「${WORLD.tiebreaker.news.recruit.title}」 의뢰 — 마감 없음 · 이기면 합류 · 지면 다시 도전` };
  },
  // 갈래 고르기: 'kill' 처치 (유일 장비 + 금화) | 'ransom' 포로 (몸값 + 공포 연합 평판) | 'recruit' 영입 (부장만: 「속삭임 끊기」 이야기 의뢰 → 대장 합류)
  tiebreakReward(i, branch) {
    const s = this.state, tb = s.tiebreak, R = this.tbRules();
    const h = tb && tb.heroes && tb.heroes[i];
    if (!h || h.status !== 'beaten' || h.branch || !this.tbBranches(i).includes(branch)) return null;
    h.branch = branch;
    const W = R.rewards, notes = [];
    const release = (why) => { if (h.cap && s.captains[h.cap]) { const cs = s.captains[h.cap]; cs.status = 'lost'; cs.why = why; delete cs.was; } };
    if (branch === 'kill') {
      const it = this.makeUniqueItem(this.tbGear(h));
      s.inventory.push(it);
      const g = W.killGold * h.level;
      s.gold += g;
      notes.push(`「${it.name}」 획득`, `금화 +${g}`);
      release('봉인의 속삭임에서 쓰러졌다');
      this.log(`${h.name}${josa(h.name, '을', '를')} 처치했습니다. 「${it.name}」, 금화 +${goldNum(g)}`, 'good');
    } else if (branch === 'ransom') {
      const g = W.ransomGold * h.level, out = [];
      s.gold += g;
      tb.allies.forEach((a) => this.changeStanding(a, W.ransomStanding, out, true));
      notes.push(`몸값 금화 +${g}`, ...out.map((x) => `${FACTIONS[x.f].short} 평판 ${x.d >= 0 ? '+' : ''}${x.d}`));
      release('몸값을 받고 풀어 주었다');
      this.log(`${h.name}${josa(h.name, '을', '를')} 포로로 넘기고 몸값 금화 ${goldNum(g)}${josa(String(g), '을', '를')} 받았습니다.`, 'good');
    } else {
      const T = WORLD.tiebreaker.news.recruit.title, busy = !this.capSlotFree() || this.capQueue().length > 0;   // 이 부장을 세기 전에 본다
      h.recruit = s.day;
      if (busy) {
        // 영입 자리 (주인 12-08 「영입이 진행 중일 때 다른 대장이 등장할 일 없게」): 다른 대장이 영입 중이거나 (오늘 영입이 끝났거나) 차례를 기다리는
        // 대장이 있으면 「속삭임 끊기」도 차례를 기다린다 — 자리가 빈 다음 날 차례가 되면 올라온다 (checkCaptains → tbRecruitStart)
        h.wait = s.day;
        const tail = this.tbWaitTail(h.cap);
        notes.push(`「${T}」 의뢰는 ${tail}`);
        this.log(`${h.name}${josa(h.name, '을', '를')} 길드로 데려왔습니다. 한 번에 한 대장만 영입을 진행합니다 — 「${T}」 의뢰는 ${tail}.`, 'good');
      } else {
        notes.push(`「${T}」 의뢰가 올라옵니다`);
        this.log(`${h.name}${josa(h.name, '을', '를')} 길드로 데려왔습니다. 「${T}」 의뢰를 마치면 합류합니다.`, 'good');
        this.tbRecruitDaily(tb);
      }
    }
    return { notes };
  },
  // 영입 갈래: 「속삭임 끊기」 이야기 의뢰 하나 (그 대장의 첫 영입 의뢰 지방, 열리지 않았으면 본거지). 지면 다음 날 다시 올라온다
  tbRecruitDaily(tb) {
    const s = this.state, N = WORLD.tiebreaker.news.recruit;
    (tb.heroes || []).forEach((h) => {
      if (h.kind !== 'lt' || !h.recruit || h.joined || h.left) return;
      // 「속삭임 끊기」 중에 맞수가 먼저 합류했다 → 떠남 (영입 의뢰 중인 대장과 같음, plan §18). 게시된 의뢰는 내린다 (출격 중이면 돌아와도 합류하지 않는다 — tbRecruitJoin)
      const by = this.apartBlocker(h.cap);
      if (by) { this.tbRecruitLeave(h, by); return; }
      if (h.wait != null) return;   // 영입 차례를 기다린다 (tbRecruitStart)
      if (s.contracts.some((c) => c.tbRecruit === h.cap) || s.missions.some((mi) => mi.contract.tbRecruit === h.cap)) return;
      const ch = (CAPTAINS[h.cap].chapters || [])[0];
      let p = ch && PROVINCES[ch.province] && this.provinceOpen(ch.province) ? ch.province : homeProvince();
      const owner = this.owner(p);
      const issuer = FACTIONS[owner].neutral || FACTIONS[owner].rebel || this.isCalamity(owner) || this.isDestroyed(owner) || !this.willHire(owner) ? 'locals' : owner;
      const ph = this.captainPhase(h.cap);
      const level = clamp(Math.max(TIER_LEVELS[PROVINCES[p].tier][0], this.rankIndex() + 2, (ph ? ph.level : 5) - 3), 1, this.maxContractLevel());
      const c = this.makeContract({ province: p, type: 'magic', issuer, title: `${N.title} — ${h.name}`, level, size: 3 + this.contractSizeGrow(), reqSize: 3, noDeadline: true,
        noBranchPay: !!s.capRumor });   // CR: 소문 판은 지부 ×1.1 없음 (영입 의뢰와 같게)
      c.tbRecruit = h.cap;
      c.expires = STORY_EXPIRES;
      c.reward = Math.round(c.reward * this.captainMerit(h.cap).pay);   // 영입 의뢰와 같은 단별 금화 배율 (CAPTAIN_MERIT, 꺼져 있으면 ×1.3)
      c.rep *= 2;
      s.contracts.unshift(c);
      if (!h.posted) {
        h.posted = s.day;
        s.pendingReports.push({ special: 'dialog', captain: h.cap, title: `이야기 의뢰: ${N.title}`, lines: [[null, this.fillText(N.before, { name: h.name })]],
          foot: '아무 용병단이나 보낼 수 있습니다. 마감은 없습니다. 이기면 용병대장으로 합류하고, 지면 다시 도전할 수 있습니다.' });   // L10 C6
      }
    });
  },
  // 영입 자리 (js/captains.js capBusy·capQueue): 「속삭임 끊기」 중인 부장 (자리를 차지) / 차례를 기다리는 부장 (h.wait = 영입 갈래를 고른 날)
  tbRecruitActive() { return this.tbRecruitHeroes().filter((h) => h.wait == null).map((h) => h.cap); },
  tbRecruitWaits() { return this.tbRecruitHeroes().filter((h) => h.wait != null); },
  tbRecruitHeroes() {
    const tb = this.state.tiebreak;
    return ((tb && tb.heroes) || []).filter((h) => h.kind === 'lt' && h.recruit && !h.joined && !h.left);
  },
  // 차례가 되었다 (checkCaptains 의 차례 맨 앞): 「속삭임 끊기」 의뢰와 그 대화가 올라온다 (tbRecruitDaily — 맞수가 합류했으면 그대로 떠남)
  tbRecruitStart(key) {
    const s = this.state, tb = s.tiebreak, h = this.tbRecruitWaits().find((x) => x.cap === key);
    if (!h) return;
    delete h.wait;
    this.tbRecruitDaily(tb);
    if (!h.left) this.log(`차례가 되어 「${WORLD.tiebreaker.news.recruit.title} — ${h.name}」 의뢰가 올라왔습니다. 의뢰를 마치면 ${h.name}${josa(h.name, '이', '가')} 합류합니다.`, 'event');
  },
  // 기다리는 부장의 한 줄 끝 (일지·토스트·카드): 「나린의 영입이 끝나면 올라옵니다」 · 맞수 사정이 있으면 그 글을 덧붙인다
  tbWaitTail(key) {
    const rv = this.capWaitRivalTail(key);
    return `${this.capWaitWhen(key)} 올라옵니다${rv ? ` (${rv})` : ''}`;
  },
  // 접수대 탭의 대장 카드 (상태 'foe' — 내부 키 그대로): 그 세력 소속 부장 / 영입 갈래를 골라 「속삭임 끊기」 의뢰 중 / 그 차례를 기다림
  tbFoeText(key) {
    const tb = this.state.tiebreak, h = tb && (tb.heroes || []).find((x) => x.cap === key);
    if (h && h.recruit && h.wait != null && !h.joined && !h.left) return `대기 — 「${WORLD.tiebreaker.news.recruit.title}」 의뢰는 ${this.tbWaitTail(key)}`;
    if (h && h.recruit) return `「${WORLD.tiebreaker.news.recruit.title}」 의뢰를 마치면 합류`;
    return tb && tb.f ? `봉인의 속삭임 — ${FACTIONS[tb.f].name}의 영웅 (부장)` : '봉인의 속삭임 — 강화된 세력의 영웅 (부장)';
  },
  // 접수대 탭 배지: 그 대장이 소속된 세력 (봉인의 속삭임의 부장). 없으면 null
  tbFoeFaction(key) {
    const tb = this.state.tiebreak;
    return tb && tb.f && (tb.heroes || []).some((x) => x.cap === key) ? tb.f : null;
  },
  // 영입 갈래의 부장이 맞수 때문에 떠난다: h.left = 그날 (다시 올리지 않음, h.joined 는 합류한 부장만), 게시된 「속삭임 끊기」도 내린다
  tbRecruitLeave(h, by) {
    const s = this.state;
    if (h.wait == null) this.capFreed();   // 진행 중이던 「속삭임 끊기」: 영입 자리가 빈 날 (기다리던 대장은 다음 날)
    delete h.wait;
    h.left = s.day;
    s.contracts = s.contracts.filter((c) => c.tbRecruit !== h.cap);
    if (s.captains[h.cap] && s.captains[h.cap].status !== 'lost') this.apartLeave(h.cap, by);
  },
  // D59: 합류했다 떠난 대장(js/captains.js capWasMember)이 「속삭임 끊기」 영입 갈래에 있던 옛 저장 — 합류하지 않고 떠난다 (떠난 대장 재초빙 없음).
  //  tbRecruitLeave 와 같게 게시된 의뢰를 내리고 진행 중이던 영입이면 영입 자리가 빈 날로 (capFreed). 출격 중이던 의뢰는 돌아와도 합류하지 않는다 (h.left)
  tbRecruitDrop(h) {
    const s = this.state, cs = s.captains && s.captains[h.cap];
    if (h.wait == null) this.capFreed();
    delete h.wait;
    h.left = s.day || 1;
    s.contracts = (s.contracts || []).filter((c) => c.tbRecruit !== h.cap);
    if (cs && cs.status === 'foe') { cs.status = 'lost'; delete cs.was; }
    this.log(`${h.name}${josa(h.name, '은', '는')} 「${WORLD.tiebreaker.news.recruit.title}」 의뢰를 거두고 길을 떠났습니다.`, 'event');
  },
  // 「속삭임 끊기」를 마쳤다: 대장 영입 흐름 그대로 합류 (js/captains.js captainJoin). r: 임무 난수열 (Q35)
  tbRecruitJoin(key, r) {
    const s = this.state, tb = s.tiebreak, h = tb && (tb.heroes || []).find((x) => x.cap === key);
    if (!h || h.joined || h.left || !s.captains[key] || s.captains[key].status === 'joined') return;
    if (this.capWasMember(key)) return this.tbRecruitDrop(h);   // D59: 합류했다 떠난 대장은 다시 합류하지 않는다 (불러올 때 capMemberMigrate 가 먼저 거둔다 — 남은 길 막기)
    const by = this.apartBlocker(key);
    if (by) return this.tbRecruitLeave(h, by);
    h.joined = s.day;
    delete s.captains[key].was;
    this.captainJoin(key, [[CAPTAINS[key].name, WORLD.tiebreaker.news.recruit.after]], r);
  },

  // ───────── 세계 2 명소 (migration.md §5 Landmarks, M7 「P3b」; world_v2.json landmarks 의 owner·guild·reinforce·calamityHeld, 답 30·31) ─────────
  // 명소의 효과는 그 영지의 지금 주인이 받는다. 주인 색인(ownerIndex)과 함께 다시 세므로 주인이 바뀌면 곧바로 따라간다.
  // 재앙·재해·반군이 쥐어도 주인 효과를 그대로 받고 (답 31: 재앙도 지역 이점을 받는다), 원군 자리는 재앙의 괴물이 된다 (lmReinforce).
  // 길드 혜택은 주인 세력 우호 45 이상일 때만 (world_v2.md §5 「길드 혜택 (우호 45+)」; 지역 주민 같은 중립 주인은 늘, 재앙·반군·전면전 상대는 없음).
  // 난수는 lmWeekly 만 쓴다
  // 한 번만: 명소 목록, 영지별 명소, 바닷길 항구 (해안·섬·바닷길 끝 영지 — seaReach 가 닿는 출발점)
  lmIdx() {
    if (this.lmCache) return this.lmCache;
    const all = Object.values(WORLD.landmarks), at = {}, port = {};
    all.forEach((l) => { (at[l.province] = at[l.province] || []).push(l); });
    PROVINCE_KEYS.forEach((k) => { if (PROVINCES[k].island || PROVINCES[k].terrain === 'coast') port[k] = true; });
    (WORLD.seaLanes || []).forEach(([a, b]) => { port[a] = port[b] = true; });
    all.forEach((l) => { if (l.owner && l.owner.seaReach) port[l.province] = true; });
    return (this.lmCache = { world: WORLD, all, at, port });
  },
  lmAt(p) { return this.lmIdx().at[p] || []; },
  // f 가 지금 쥔 명소 (주인 색인에 모아 둔다 — setOwner 가 색인을 버리면 다시 센다)
  lmHeld(f) {
    const idx = this.ownerIndex(), lm = (idx.lm = idx.lm || {});
    return lm[f] || (lm[f] = this.lmIdx().all.filter((l) => this.owner(l.province) === f && this.lmNeeds(l)));
  },
  // 조건이 붙은 명소 (owner.needs: 아스텔 이야기에서 지은 새 마탑 — story:<id>:<n>, SPOILERS.md 의 해금 키 모양)
  lmNeeds(l) {
    const n = l.owner && l.owner.needs;
    if (!n) return true;
    const [kind, id, ch] = n.split(':');
    return kind === 'story' && this.storyDone(id, +ch);
  },
  lmSum(f, key) { return this.lmHeld(f).reduce((a, l) => a + ((l.owner && l.owner[key]) || 0), 0); },
  // 국력 (rules.strength: 「+ 랜드마크 strength」): strength + income (수입은 세력 국력으로 센다 — 「국력 +5 (수입)」)
  lmPower(f) {
    const idx = this.ownerIndex(), pw = (idx.lmPw = idx.lmPw || {});
    return pw[f] ?? (pw[f] = this.lmSum(f, 'strength') + this.lmSum(f, 'income'));
  },
  // 방어 배율 (공격자가 장악도를 깎을 때): 이 영지의 방어 (vsRegion 이면 그 지역에 땅을 가진 공격자에게만), 주인이 쥔 명소의 지역 방어.
  // 여러 개면 곱하되 ×0.5 아래로는 내려가지 않는다
  lmDefense(p, owner, attacker) {
    let m = owner==='crown'&&this.yearTurns?1-.04*this.arms(this.crownHouse(p)).fort:1;
    const R = PROVINCES[p].region;
    this.lmAt(p).forEach((l) => {
      const o = l.owner || {};
      if (o.defense && (!o.vsRegion || this.provincesOf(attacker).some((q) => PROVINCES[q].region === o.vsRegion))) m *= o.defense;
    });
    this.lmHeld(owner).forEach((l) => {
      const o = l.owner || {};
      if (o.regionDefense && o.region === R) m *= o.regionDefense;
    });
    return Math.max(0.5, m);
  },
  // 포위 손실 (siegeLoss, 왕립 곡창): 국력대로 결판난 결전(포위)에서 진 쪽 영지의 장악도 손실 — 명소와 같은 지역의 주인 영지만
  lmSiegeMul(p, owner) {
    const R = PROVINCES[p].region;
    return this.lmHeld(owner).reduce((m, l) => (l.owner && l.owner.siegeLoss && PROVINCES[l.province].region === R ? m * (1 + l.owner.siegeLoss / 100) : m), 1);
  },
  // 매일 장악도 회복 (전쟁 중에도, 70 까지): recover (scope region → 주인의 그 지역 영지, 아니면 이 영지와 주인의 이웃 영지),
  // recoverNeighbours (주인의 이웃 영지), 재앙이 쥐면 calamityHeld.lairHealPerDay (그 재앙의 둥지). 한 영지에 여럿이면 큰 값 하나
  lmRecover() {
    const s = this.state, up = {};
    this.lmIdx().all.forEach((l) => {
      const o = l.owner || {}, f = this.owner(l.province), ch = l.calamityHeld;
      const add = (q, v) => { if (this.owner(q) === f) up[q] = Math.max(up[q] || 0, v); };
      if (o.recover) {
        if (o.scope === 'region') WORLD.regions[PROVINCES[l.province].region].provinces.forEach((q) => add(q, o.recover));
        else { add(l.province, o.recover); ADJACENCY[l.province].forEach((q) => add(q, o.recover)); }
      }
      if (o.recoverNeighbours) ADJACENCY[l.province].forEach((q) => add(q, o.recoverNeighbours));
      if (ch && ch.lairHealPerDay && this.isCalamity(f) && (!ch.only || ch.only === f)) (FACTIONS[f].lairs || []).forEach((q) => add(q, ch.lairHealPerDay));
    });
    Object.keys(up).forEach((q) => { const pr = s.provinces[q]; if (pr.control < 70) pr.control = Math.min(70, pr.control + up[q]); });
  },
  // 재앙이 쥔 명소의 지역 공격 (calamityHeld.regionAttack: 겨울문 요새 — 서리 변경 전체 공격 +15%)
  lmAttackMul(att, p) {
    if (!this.isCalamity(att)) return 1;
    let m = 1;
    this.lmHeld(att).forEach((l) => {
      const c = l.calamityHeld;
      if (c && c.regionAttack && c.region === PROVINCES[p].region && (!c.only || c.only === att)) m *= 1 + c.regionAttack / 100;
    });
    return m;
  },
  // 세계 전투 병력 (warUnits): 세계 전투 시뮬(P4)이 오기 전에는 국력대로 결판나는 결전(autoResolveCampaign)에 한 부대마다 +8%
  lmWarMul(f) { return 1 + 0.08 * this.lmSum(f, 'warUnits'); },
  // 바닷길 원정 거리 (seaReach): 항구 영지에서 항구 영지로 원정 거리 +1 (여러 개여도 +1)
  // 원정 거리 (reach, 칸의 천막 — 칸국 수도): 쥔 쪽의 원정 거리가 적어도 이만큼 (칸국은 교리가 이미 2, 다른 세력·재앙이 쥐면 늘어난다)
  lmReach(f) { return Math.max(0, ...this.lmHeld(f).map((l) => (l.owner && l.owner.reach) || 0)); },
  lmSeaReach(f) { return this.lmHeld(f).some((l) => l.owner && l.owner.seaReach) ? 1 : 0; },
  lmPort(p) { return !!this.lmIdx().port[p]; },
  // 수도 함락선 (capitalFallAt): 길드가 낀 결전에서 수도가 떨어지는 장악도 (기본 CAPITAL_FALL_AT 40, 맹약의 불 -10 → 30)
  capitalFallAt(p) {
    return CAPITAL_FALL_AT + this.lmAt(p).reduce((a, l) => a + ((l.owner && l.owner.capitalFallAt) || 0), 0);
  },

  // ── 길드 혜택 (guild) ──
  // 수도 명소의 길드 혜택은 그 세력의 신뢰 혜택(perk, 45+) 자리다 (「기존 … 특전 자리」): 본래 세력(owner.capital)이 쥐는 동안은 perk 가 그 혜택이다.
  // 다른 세력이 빼앗으면 그 명소의 guild 값이 새 주인 우호 45+ 로 열린다 — 본래 세력의 perk 를 이미 받으면 두 번 받지 않는다 (맹약의 불은 길드 본거지라 늘 없음)
  LM_PERK: ['pactflame', 'cathedral', 'mootstone', 'councilhall', 'scalenest', 'khantent'],
  lmPerkHome(l) { return this.LM_PERK.includes(l.key) && (l.key === 'pactflame' || this.owner(l.province) === (l.owner || {}).capital); },
  // 명소에서 가끔 오르는 의뢰 (guild.unlock): 지금 게임에 없는 것만 (마녀 보스 의뢰는 BOSSES.mist, 우르그 이야기는 M8 대장 이야기)
  LM_UNLOCK: { starvault: 'magic', chainmarket: 'escort', treasureisle: 'explore' },
  // 길드가 이 명소의 혜택을 받는가: 주인 세력 우호 45 이상 (중립 주인은 늘). 재앙·반군·전면전 상대가 쥐면 없다
  lmOpen(l) {
    const f = this.owner(l.province);
    if (!l.guild || this.lmPerkHome(l) || !this.lmNeeds(l)) return false;
    if (this.LM_PERK.includes(l.key) && this.perk(l.owner.capital)) return false;
    if (this.lmShut(f)) return false;
    return !!FACTIONS[f].neutral || this.perk(f);
  },
  // 평판과 무관하게 길드 혜택이 막히는 주인 (lmOpen 과 지역 패널·풍선의 「현재 혜택 없음」 줄이 같은 조건을 쓴다, L9 M10): 까닭 글 또는 ''
  lmShut(f) {
    if (this.isCalamity(f)) return '재앙 점거';
    if (FACTIONS[f].rebel) return '반군 점거';
    if (this.isDestroyed(f)) return '멸망한 세력';
    if (this.totalWarFoe(f)) return '전면전 상대';
    return '';
  },
  lmGuild(key) { return this.lmIdx().all.filter((l) => l.guild && l.guild[key] != null && this.lmOpen(l)); },
  // 길드가 그 근처에 있는가: 본거지나 지부가 명소 영지 또는 그 이웃에 / 그 지역에
  lmNear(p) { const h = homeProvince(), b = this.state.branches; return p === h || !!b[p] || ADJACENCY[p].some((q) => q === h || b[q]); },
  lmBased(region) { const h = homeProvince(); return PROVINCES[h].region === region || Object.keys(this.state.branches).some((q) => this.state.branches[q] && PROVINCES[q].region === region); },
  // 의뢰 영지가 명소 혜택의 범위 안인가 (scope region · isles · terrain, 없으면 그 지역)
  lmCovers(l, p) {
    const g = l.guild, P = PROVINCES[p];
    if (g.scope === 'isles') return !!P.island;
    if (g.terrain) return P.terrain === g.terrain;
    return P.region === PROVINCES[l.province].region;
  },
  // 이동 -1일 (travel): 의뢰를 만들 때 (rules.travel 「- 길 랜드마크」). 여러 개여도 -1
  lmTravel(p) { return this.lmGuild('travel').some((l) => this.lmCovers(l, p)) ? 1 : 0; },
  // 부상 회복 (heal): 본거지·지부가 명소 영지나 그 이웃에 있으면. 여럿이면 큰 값
  lmHealMul() { return 1 + Math.max(0, ...this.lmGuild('heal').filter((l) => this.lmNear(l.province)).map((l) => l.guild.heal)) / 100; },
  // 모집 숙련병 레벨 (recruitLevel): 본거지·지부가 그 지역에 있으면
  lmRecruitLevel() { return Math.max(0, ...this.lmGuild('recruitLevel').filter((l) => this.lmBased(PROVINCES[l.province].region)).map((l) => l.guild.recruitLevel)); },
  // 의뢰 보상 (reward): 명소 주인 세력이 낸 그 종류의 의뢰 (심문소 — 교단의 첩보 방어, 붉은 돛 항구 — 형제단의 습격). 의뢰를 만들 때
  lmRewardMul(issuer, type) {
    return 1 + Math.max(0, ...this.lmGuild('reward').filter((l) => this.owner(l.province) === issuer && (l.guild.types || []).includes(type)).map((l) => l.guild.reward)) / 100;
  },
  // 의뢰 중 혜택 (그 지역에서 하는 의뢰): 보물 (loot, 종류 한정 — 확률 +), 경험치 (xp), 죽음 확률 (injuryChance)
  lmMission(c) {
    const out = { loot: 0, xp: 1, death: 1 };
    if (!PROVINCES[c.province]) return out;
    this.lmGuild('loot').forEach((l) => { if (this.lmCovers(l, c.province) && (l.guild.types || []).includes(c.type)) out.loot = Math.max(out.loot, l.guild.loot / 100); });
    this.lmGuild('xp').forEach((l) => { if (this.lmCovers(l, c.province)) out.xp = Math.max(out.xp, 1 + l.guild.xp / 100); });
    this.lmGuild('injuryChance').forEach((l) => { if (this.lmCovers(l, c.province)) out.death = Math.min(out.death, 1 + l.guild.injuryChance / 100); });
    return out;
  },
  // 늘 받는 혜택 (우호 45+ 만 있으면): 전리품 판매가 (lootSale), 장비 단련 비용 (upgradeCost), 그 세력 우호도 상승 (standingGain)
  lmShopCut() { return -Math.min(0, ...this.lmGuild('shop').filter((l) => typeof l.guild.shop === 'number').map((l) => l.guild.shop)) / 100; },   // 의회 회관 (다른 세력이 쥐었을 때)
  lmSellMul() { return 1 + Math.max(0, ...this.lmGuild('lootSale').map((l) => l.guild.lootSale)) / 100; },
  lmRefineMul() { return 1 + Math.min(0, ...this.lmGuild('upgradeCost').map((l) => l.guild.upgradeCost)) / 100; },
  lmStandingMul(f) { return 1 + Math.max(0, ...this.lmGuild('standingGain').filter((l) => l.guild.faction === f).map((l) => l.guild.standingGain)) / 100; },

  // ── 원군 (reinforce, 답 30) · 재앙이 쥐면 그 자리는 재앙의 괴물 (답 31) ──
  // ally: 의뢰주가 같은 지역에 쥔 명소의 원군 (지원 부대 한 칸, js/muster.js). foe: 그 재앙을 치는 의뢰에서 재앙이 같은 지역에 쥔 명소
  // (또는 calamityHeld.everyBattle — 와이번 둥지는 어디서든)의 괴물 원군. 난수를 쓰지 않는다
  lmReinforce(c) {
    if (!c || !PROVINCES[c.province]) return null;
    const R = PROVINCES[c.province].region, all = this.lmIdx().all;
    const same = (l) => PROVINCES[l.province].region === R;
    const iss = c.issuer && FACTIONS[c.issuer] && !FACTIONS[c.issuer].neutral && !this.isCalamity(c.issuer) ? c.issuer : null;
    const a = iss ? all.find((l) => l.reinforce && same(l) && this.owner(l.province) === iss && this.lmNeeds(l)) : null;
    const cal = c.target && this.isCalamity(c.target) ? c.target : null;
    const eb = (l) => l.calamityHeld && l.calamityHeld.everyBattle && (!l.calamityHeld.only || l.calamityHeld.only === cal);   // only: 그 재앙만 (와이번 둥지 — 마물 군단)
    const e = cal ? all.find((l) => this.owner(l.province) === cal && this.lmNeeds(l) && ((l.reinforce && same(l)) || eb(l))) : null;
    if (!a && !e) return null;
    const out = {};
    if (a) out.ally = { lm: a.key, name: a.name, unit: a.reinforce.unit, count: a.reinforce.count, f: iss };
    if (e) {
      const ev = eb(e) ? e.calamityHeld.everyBattle : null;
      out.foe = { lm: e.key, name: e.name, f: cal, mon: ev && ENEMIES[ev.unit] ? ev.unit : null, count: ev ? ev.count : e.reinforce.count };
    }
    return out;
  },

  // ── 주인이 바뀔 때 · 방문 기록 · 명소 의뢰 ──
  // 매일 (worldDaily 끝): 명소의 주인이 바뀌었으면 세계 소식 한 줄 (어느 길로 바뀌었든 — 일상 압박·결전·재앙 대두·반란). 첫날은 적기만 한다
  lmDaily() {
    const s = this.state, all = this.lmIdx().all;
    this.lmSeenHome();
    if (!s.lmHeld) { s.lmHeld = {}; all.forEach((l) => { s.lmHeld[l.key] = this.owner(l.province); }); return; }
    all.forEach((l) => {
      const o = this.owner(l.province), was = s.lmHeld[l.key];
      if (o === was) return;
      s.lmHeld[l.key] = o;
      const F = FACTIONS[o], fx = this.lmOwnerText(l);
      const tail = !fx ? '' : this.isCalamity(o) ? ` ${F.name}도 이 명소의 힘을 얻습니다 (${fx}).` : ` (${fx})`;
      this.log(`🏛 ${F.name}${josa(F.name, '이', '가')} 명소 「${l.name}」${josa(l.name, '을', '를')} 차지했습니다.${tail}`, 'world');   // D39: 「…의 군세의 손에」 겹침 없이
    });
  },
  // 길드의 첫 방문 (의뢰를 마치고 돌아온 날 — 이기든 지든): s.landmarksSeen[영지] = 날. M8 역사 탭의 해금 키 landmark:<영지>
  lmVisit(p) {
    const s = this.state;
    this.lmSeenHome();
    if (!this.lmAt(p).length) return;
    if (s.landmarksSeen[p] == null) s.landmarksSeen[p] = s.day;
  },
  // 본거지의 명소 (맹약의 불)는 처음부터 가 본 곳이다 (GPT Q51): 새 게임 1일 차에 적고 (initWorld), 장부가 없던 옛 저장·망명으로 옮긴
  // 본거지는 lmVisit·lmDaily 가 처음 볼 때 그날로 적는다. 난수를 쓰지 않는다
  lmSeenHome() {
    const s = this.state, h = homeProvince();
    s.landmarksSeen = s.landmarksSeen || {};
    if (h && this.lmAt(h).length && s.landmarksSeen[h] == null) s.landmarksSeen[h] = s.day;
  },
  landmarkSeen(p) { return !!(this.state.landmarksSeen && this.state.landmarksSeen[p] != null); },

  // ───────── 연대기 (M8, migration.md §5 Content · §7.9; 주인 답 51 「별도 역사 탭 등으로 열람가능. 그 외에는 자연스럽게 스토리 통해서」) ─────────
  // 숨은 진실의 해금 키 (WORLD.eras[].truths[].unlock, docs/world_v2/SPOILERS.md): always · story:<용병대장·특별 용병>:<n> (그 이야기 n장(0부터)을 마침) ·
  // landmark:<영지> (길드가 그 명소 영지를 다녀옴 — lmVisit). 진실 글은 열리기 전에는 화면·소식 어디에도 쓰지 않는다. 난수를 쓰지 않는다.
  // 「속삭임 끊기」(tbRecruitJoin)로 합류한 대장은 이야기 장을 건너뛰므로 그 story 진실은 잠긴 채다 (설계: 진실은 이야기를 직접 겪어야 열린다, 주인 답 51)
  truthOpen(t) {
    const [kind, id, n] = String((t && t.unlock) || '').split(':');
    if (kind === 'always') return true;
    if (kind === 'story') return this.storyDone(id, +n);
    if (kind === 'landmark') return this.landmarkSeen(id);
    return false;
  },
  truthKey(era, i) { return `${era.key}:${i}`; },
  // 새로 열린 진실을 s.truthsSeen[시대:번호] = 날 (소식 없이 적은 것은 0) 로 적고, 시대마다 소식 한 줄 「연대기에 새 기록: <시대>」 (진실 글·해금 갈래는 쓰지 않는다).
  // 장부가 없으면 (새 게임 1일 차, 장부 전의 저장) 그때 열려 있던 것은 소식 없이 적기만 한다. 부르는 곳: initWorld · load (장부 전의 저장) · worldDaily 끝 · resolveMission 끝
  historyCheck() {
    const s = this.state, eras = WORLD.eras || [];
    const quiet = !s.truthsSeen;
    s.truthsSeen = s.truthsSeen || {};
    eras.forEach((e) => {
      let fresh = false;
      e.truths.forEach((t, i) => {
        const k = this.truthKey(e, i);
        if (s.truthsSeen[k] != null || !this.truthOpen(t)) return;
        s.truthsSeen[k] = quiet ? 0 : s.day;   // 0 = 소식 없이 적은 것 (처음부터 열림·장부 전의 저장) — 「새 기록」 표시도 없다
        fresh = true;
      });
      if (fresh && !quiet) this.log(`📜 연대기에 새 기록: ${e.name}`, 'event');
    });
  },
  // 연대기 화면 자료 (js/ui-tabs.js T.history): 시대마다 공개 글, 진실은 열렸으면 { text, day }, 아니면 { hint } 만 (글을 넘기지 않는다)
  historyView() {
    const s = this.state, seen = s.truthsSeen || {};
    const HINT = { story: '어느 이야기의 한 장을 마치면', landmark: '어느 명소를 다녀오면' };
    return (WORLD.eras || []).map((e) => ({
      key: e.key, name: e.name, years: e.years, text: e.public,
      truths: e.truths.map((t, i) => (this.truthOpen(t)
        ? { open: true, text: t.text, day: seen[this.truthKey(e, i)] ?? null }
        : { open: false, hint: HINT[String(t.unlock).split(':')[0]] || '언젠가' })),
    }));
  },
  // 지방 설명 (world_v2.json provinces[].desc, 지역 패널). 두 자물쇠 봉인(용의 맹약, seals[].gate)의 봉인지는 gateLinked 전에는 「맹약」이 든 문장을 뺀다:
  // 잿불 요람이 맹약의 봉인지라는 것과 왕궁의 「맹약의 불」을 잇지 않게 (SPOILERS.md 4, lmSealName 과 같은 해금 키)
  provinceDesc(p) {
    const pr = PROVINCES[p], d = (pr && pr.desc) || '';
    const z = pr && pr.seal && this.sealByKey(pr.seal);
    if (!z || !z.gate || this.gateLinked()) return d;
    return d.split(/(?<=\.)\s+/).filter((x) => !x.includes('맹약')).join(' ');
  },
  // 깃털 이름 (guild.feather 의 글 「봉인 강화 의뢰 → 서리 깃털」에서). 천사 이름은 쓰지 않는다
  lmFeatherName(l) { const t = (l.text && l.text.guild) || ''; return t.includes('→') ? t.split('→')[1].trim() : '깃털'; },
  // 매주 (worldWeekly 끝): 길드 혜택이 열린 명소에서 가끔 의뢰가 오른다 — 봉인 강화 (feather: 봉인이 아직 성하고 그 깃털을 아직 받지 않았으면)와
  // LM_UNLOCK 의 탐사 의뢰. 보통 의뢰처럼 게시판 칸을 차지한다 (금화 흐름은 그대로 — 일감이 늘지 않고 바뀐다). 명소마다 한 번에 하나
  // 해방 의뢰 (guild.freedRecruits — 황야의 노예 시장): 시장을 쥔 쪽(노예상)이 아니라 해방하는 쪽(부족·칸국)이 낸다. 그 둘이 쥐면 이미 풀려나 의뢰가 없다
  lmLiberator(l) {
    const lib = l.guild && l.guild.freedRecruits;
    if (!lib || lib.includes(this.owner(l.province))) return null;
    return lib.find((x) => FACTIONS[x] && !this.isDestroyed(x) && this.provincesOf(x).length && this.perk(x) && this.willHire(x)) || null;
  },
  lmWeekly() {
    const s = this.state;
    this.lmIdx().all.forEach((l) => {
      const g = l.guild || {}, p = l.province, lib = g.freedRecruits ? this.lmLiberator(l) : null, f = lib || this.owner(p);
      const seal = l.owner && l.owner.seal;
      const kind = g.feather && seal && !(s.seals || {})[seal] && !(s.feathers || {})[l.key] ? 'feather' : this.LM_UNLOCK[l.key] ? 'unlock' : null;
      if (!kind || !(g.freedRecruits ? lib : this.lmOpen(l)) || !this.provinceOpen(p) || !this.willHire(f)) return;
      // 용의 맹약의 둘째 수호 세력(부족 연합)은 잿불 요람의 봉인 강화를 내지 않는다 — 두 자물쇠가 한 봉인이라는 숨은 진실 (SPOILERS.md 4, gateLinked 전)
      const z = kind === 'feather' ? this.sealByKey(seal) : null;
      if (z && z.gate && z.keepers.indexOf(f) > 0 && !this.gateLinked()) return;
      if (s.contracts.some((c) => c.lm === l.key) || s.missions.some((mi) => mi.contract.lm === l.key)) return;
      if (Math.random() >= 0.3) return;
      const type = kind === 'feather' ? 'magic' : this.LM_UNLOCK[l.key];
      const title = kind === 'feather' ? `봉인 강화 — ${l.name}` : `${g.unlock.replace(/ 의뢰$/, '')} — ${l.name}`;
      const c = this.makeContract({ province: p, issuer: f, type, title, level: this.contractLevel(p, 1) });
      c.expires = s.day + 7;
      c.lm = l.key;
      if (kind === 'feather') c.lmFeather = this.lmFeatherName(l);
      s.contracts.push(c);
    });
  },
  // 봉인 강화 의뢰가 가리키는 봉인이 그새 바뀌었는가 (M7, docs/agents/tasks/M7-landmark-feather-stale-offer.md): lmWeekly 는 봉인 기록
  // (s.seals — 균열·공명·붕괴)이 없을 때만 올리므로, 기록이 있으면 올린 뒤에 바뀐 것이다. 바뀌었으면 { l, z, rec, name } (봉인 이름은 lmSealName —
  // 잿불 요람은 gateLinked 전에는 「산의 문」), 아니면 null. 봉인 강화가 아닌 의뢰는 null. 난수를 쓰지 않는다
  lmStale(c) {
    const s = this.state, l = c && c.lmFeather && WORLD.landmarks[c.lm];
    const key = l && l.owner && l.owner.seal, rec = key && s.seals && s.seals[key], z = rec && this.sealByKey(key);
    return z ? { l, z, rec, name: this.lmSealName(l, z) } : null;
  },
  // 바뀐 까닭 한 줄 (게시판에서 내릴 때의 알림·이미 떠난 출격의 보고): 금이 감·공명·깨짐
  lmStaleWhy(st) {
    const how = { cracked: '금이 갔습니다', resonance: '공명했습니다' }[st.rec.result] || '깨졌습니다';
    return `${st.name}${josa(st.name, '이', '가')} 그사이 ${how}`;
  },
  // 명소 의뢰를 마쳤다 (js/contract.js resolveMission): 이겼으면 봉인 강화의 깃털 (M9 의 「날개 받은 자」·마지막 결전 천사의 재료).
  // 출격한 뒤 봉인이 바뀌었으면 (lmStale, M7 총괄 결정: 보통 귀환·전투 보상은 그대로) 깃털도 「봉인을 다졌다」는 글도 없이, 까닭 한 줄만 (이기든 지든)
  lmContractWon(c, report, won = true) {
    const s = this.state, l = WORLD.landmarks[c.lm];
    if (!l || !c.lmFeather) return;
    const st = this.lmStale(c);
    if (st) { report.notes.push(`${this.lmStaleWhy(st)}. 봉인 강화는 이루지 못해 「${c.lmFeather}」${josa(c.lmFeather, '은', '는')} 받지 못했습니다.`); return; }
    if (!won) return;
    s.feathers = s.feathers || {};
    if (s.feathers[l.key]) return;
    s.feathers[l.key] = { day: s.day, name: c.lmFeather };
    report.notes.push(`「${l.name}」에서 봉인을 다진 보답으로 「${c.lmFeather}」${josa(c.lmFeather, '을', '를')} 받았습니다. (깃털 ${Object.keys(s.feathers).length}개)`);
    this.log(`🪶 「${l.name}」에서 봉인을 다졌습니다. 「${c.lmFeather}」${josa(c.lmFeather, '을', '를')} 받았습니다.`, 'good');   // D39: 「「…의 …」의 봉인」 → 「에서」 (위 보고 줄도)
  },

  // ── 짧은 한국어 설명 (지역 패널·지도 풍선·소식). 게임이 실제로 쓰는 효과만 적는다 (숨은 진실·악의 길·하늘의 문은 적지 않는다 — SPOILERS.md) ──
  lmRegionName(r) { return (WORLD.regions[r] || {}).name || r; },
  // 어떤 곳인가 (힘이 아니다 — 지역 패널·풍선의 「명소」 줄): 수도, 봉인지, 보스의 둥지
  // 봉인지 이름은 lmSealName (용의 맹약의 둘째 자물쇠 — 잿불 요람 — 는 gateLinked 전에는 「산의 문」, GPT Q51)
  lmOwnerTags(l) {
    const o = l.owner || {}, out = [];
    // L9 M9: 지금 본래 세력이 쥐어 수도인 때만 「수도」(isCapital), 아니면 「옛 수도」
    if (o.capital && FACTIONS[o.capital]) out.push(this.isCapital(l.province) && this.owner(l.province) === o.capital ? `${FACTIONS[o.capital].short} 수도` : `${FACTIONS[o.capital].short}의 옛 수도`);
    if (o.seal) { const z = this.sealByKey(o.seal); if (z) out.push(`${z.grade === 'great' ? '' : '작은 '}봉인지 (${this.lmSealName(l, z)})`); }
    if (o.bossLair && BOSSES[o.bossLair]) out.push(`${BOSSES[o.bossLair].name}의 둥지`);
    return out.join(', ');
  },
  // 명소가 지키는 봉인의 이름 (지역 패널·풍선). 용의 맹약처럼 두 자물쇠(seals[].gate)가 있는 봉인의 명소는 둘째 수호 세력 쪽 자물쇠의 자리다
  // (잿불 요람 — 부족 연합의 「산의 문」; 왕국 쪽 맹약의 불은 수도 명소라 봉인지 태그가 없다). 두 자물쇠가 한 봉인이라는 것은 숨은 진실이라
  // (docs/world_v2/SPOILERS.md 4, story:titan:1) gateLinked 전에는 주인이 누구든 공개 이름 「산의 문」으로만 적는다 — lmWeekly 와 같은 해금 키
  lmSealName(l, z) { return z.gate && !this.gateLinked() ? z.gate.name : z.name; },
  // 주인이 받는 효과 (게임이 쓰는 값만). 소식의 「힘을 얻습니다」와 「주인」 줄
  lmOwnerText(l) {
    const o = l.owner || {}, out = [], R = this.lmRegionName(PROVINCES[l.province].region);
    if (o.strength) out.push(`국력 +${o.strength}`);
    if (o.income) out.push(`수입 (국력 +${o.income})`);
    // L9 M3: 방어 능력치가 아니라 공격으로 잃는 장악도의 배율 (lmDefense — 여럿이면 곱하고 ×0.5 까지)
    if (o.defense) out.push(`${o.vsRegion ? `${this.lmRegionName(o.vsRegion)}에 영지가 있는 공격자에게 ` : '공격에 의한 '}장악도 손실 ×${o.defense}`);
    if (o.regionDefense) out.push(`공격받는 자기 ${this.lmRegionName(o.region)} 영지 장악도 손실 ×${o.regionDefense}`);
    if (o.siegeLoss) out.push(`${R} 결전 포위 장악도 손실 ${o.siegeLoss}%`);
    // L9 M4: 회복은 주인 영지만, 70 까지 (lmRecover). 전력은 길드가 빠진 세력 간 결전 (autoResolveCampaign)
    if (o.recover) out.push(`${o.scope === 'region' ? `자기 ${R} 영지` : '이 영지·이웃한 자기 영지'} 장악도 +${o.recover}/일 (최대 70)`);
    if (o.recoverNeighbours) out.push(`이웃한 자기 영지 장악도 +${o.recoverNeighbours}/일 (최대 70)`);
    if (o.warUnits) out.push(`세력 간 자동 결전 전력 +${8 * o.warUnits}%`);
    if (o.seaReach) out.push('바닷길 원정 거리 +1');
    if (o.reach) out.push(`원정 거리 최소 ${o.reach}`);   // lmReach: 하한 (이미 더 멀면 그대로)
    if (o.capitalFallAt) out.push(`수도 함락선 ${CAPITAL_FALL_AT + o.capitalFallAt}`);
    return o.needs && !this.lmNeeds(l) ? '' : out.join(', ');
  },
  lmGuildText(l) {
    const g = l.guild;
    if (!g) return '';
    if (l.key === 'pactflame') return homeProvince() === l.province ? '길드 본거지' : '';   // L9 M9: 지금 본거지가 그 자리일 때만 (전면전 망명 뒤에는 없음)
    // 본래 세력이 쥐는 동안: 그 세력의 신뢰 혜택 자리 (perk). 빼앗기면 아래의 값이 새 주인 우호 45+ 로 (lmOpen)
    if (this.lmPerkHome(l)) return `${FACTIONS[l.owner.capital].short} 신뢰 혜택 (${FACTIONS[l.owner.capital].short} 평판 45+)`;
    const R = this.lmRegionName(PROVINCES[l.province].region), TN = (ts) => (ts || []).map((t) => (QUEST_TYPES[t] || {}).name || t).join('·');
    const where = g.scope === 'isles' ? '섬' : g.terrain ? TERRAIN[g.terrain].name : R;
    const out = [];
    if (g.travel) out.push(`${where} 새 의뢰 기본 소요 ${g.travel}일(최소 1일)`);   // Q96: 카드를 만들 때 기본값만 줄인다 (js/contract.js travelDays)
    if (g.heal) out.push(`본거지·지부가 가까우면 부상 회복 +${g.heal}%`);
    if (g.xp) out.push(`${where} 의뢰 경험치 +${g.xp}%`);
    if (g.recruitLevel) out.push(`${R}에 본거지·지부가 있으면 숙련병 레벨 +${g.recruitLevel}`);
    if (g.reward) out.push(`${FACTIONS[this.owner(l.province)].short}의 ${TN(g.types)} 의뢰 보상 +${g.reward}%`);
    if (g.loot) out.push(`${where} ${TN(g.types)} 의뢰 성공 시 전리품 확률 +${g.loot}%p`);   // L9 E6: 확률에 더한다 (lmMission → mods.loot)
    if (g.injuryChance) out.push(`${where} 의뢰 전사 확률 ×${Math.round((1 + g.injuryChance / 100) * 100) / 100}`);   // L9 M5: 배율 (lmMission death)
    if (typeof g.shop === 'number') out.push(`장비 구입가 ${g.shop}%`);
    if (g.lootSale) out.push(`장비 판매가 +${g.lootSale}%`);   // L9 E8: 출처와 무관하게 팔 수 있는 모든 장비 (sellPrice)
    if (g.upgradeCost) out.push(`장비 단련 비용 ${g.upgradeCost}%`);
    if (g.standingGain) out.push(`${FACTIONS[g.faction] ? FACTIONS[g.faction].short : ''} 평판을 얻을 때 +${g.standingGain}%`);   // L9 M5: 오르는 몫만 (changeStanding)
    const z = g.feather && l.owner && l.owner.seal ? this.sealByKey(l.owner.seal) : null;   // lmWeekly 와 같은 산의 문 규칙 (SPOILERS.md 4)
    if (g.feather && !(z && z.gate && z.keepers.indexOf(this.owner(l.province)) > 0 && !this.gateLinked())) out.push(`봉인 강화 의뢰 → ${this.lmFeatherName(l)}`);
    if (g.freedRecruits) { if (!g.freedRecruits.includes(this.owner(l.province))) out.push(`가끔 ${g.unlock} (${g.freedRecruits.map((f) => FACTIONS[f].short).join('·')} 평판 45+)`); }
    else if (g.unlock && this.LM_UNLOCK[l.key]) out.push(`가끔 ${g.unlock}`);
    if (out.length && this.LM_PERK.includes(l.key) && this.perk(l.owner.capital)) out.push(`${FACTIONS[l.owner.capital].short} 신뢰 혜택과 겹치지 않음`);
    return out.join(', ');
  },
  // 원군은 한 부대 (4~5명, js/muster.js — 5인 용병대 P1)이고 그 앞 count 명이 정예(우두머리 등급)다 — 숫자를 부대 인원으로 읽지 않게 (GPT Q51)
  // from: 명소 이름 (의뢰 카드 — 괄호 하나로 「왕실 근위대 부대 (맹약의 불, 정예 2명 포함)」)
  lmReinforceLabel(unit, count, from) { return `${unit} 부대 (${from ? `${from}, ` : ''}정예 ${count}명 포함)`; },
  lmReinforceText(l) { return l.reinforce && this.lmNeeds(l) ? this.lmReinforceLabel(l.reinforce.unit, l.reinforce.count) : ''; },
  // 재앙이 쥐면 (게임이 쓰는 특수 효과만): 둥지 회복, 지역 공격, 원군 괴물
  lmCalamityText(l) {
    const c = l.calamityHeld;
    if (!c) return '';
    const out = [];
    if (c.lairHealPerDay) out.push(`둥지 장악도 회복 +${c.lairHealPerDay}/일`);
    if (c.regionAttack) out.push(`${this.lmRegionName(c.region)} 공격 +${c.regionAttack}%`);
    if (c.everyBattle) out.push(`어디서든 ${c.everyBattle.unit} 원군`);
    return out.join(', ');
  },
  // 지역 패널·지도 풍선의 줄들: [[제목, 글], …]
  lmLines(l) {
    const f = this.owner(l.province), cal = this.isCalamity(f);
    const lines = [];
    const tg = this.lmOwnerTags(l);
    if (tg) lines.push(['명소', tg]);
    const ow = l.owner && l.owner.needs && !this.lmNeeds(l) ? '아직 지어지지 않았습니다' : this.lmOwnerText(l);
    if (ow) lines.push(['주인', ow]);
    const gt = this.lmGuildText(l);
    const lib = l.guild && l.guild.freedRecruits;   // 해방 의뢰는 주인이 아니라 해방하는 쪽이 낸다 (제 우호 조건을 글에 적는다)
    if (gt) lines.push([this.lmPerkHome(l) ? '길드' : lib ? `길드${this.lmLiberator(l) ? ' ✓' : ''}` : `길드${this.lmOpen(l) ? ' ✓' : this.lmShut(f) ? ` (현재 혜택 없음 — ${this.lmShut(f)})` : FACTIONS[f].neutral || (this.LM_PERK.includes(l.key) && this.perk(l.owner.capital)) ? '' : ' (평판 45+)'}`, gt]);
    const rt = this.lmReinforceText(l);
    if (rt) lines.push(['원군', cal ? `${FACTIONS[f].unitName} (재앙의 괴물)` : `${rt} · 주인 세력이 이 지역에서 낸 의뢰`]);
    const ct = this.lmCalamityText(l);
    const only = l.calamityHeld && FACTIONS[l.calamityHeld.only];   // only: 그 재앙만 (맹약의 불·와이번 둥지 — 마물 군단, 겨울문 요새 — 망자 군단)
    if (ct) lines.push([only ? `${only.name}${josa(only.name, '이', '가')} 쥐면` : '재앙이 쥐면', ct]);
    return lines;
  },

  // ───────── 엔딩: 제패 · 전면전 · 어둠 · 구원 (migration.md §5 Conquest and total war, M5; world_v2.md §6·§9) ─────────
  // 글은 world_v2.json endings[].screen · totalWar.news
  // 악의 길 갈래(빛의 귀환·어둠의 승리·해방의 어두운 갈래, 서약이 드러나는 전면전)는 M9: TODO 자리만 둔다
  // 글 채우기: {key} 는 vars[key], {key:은/는} 은 받침에 맞는 조사를 붙인다
  fillText(t, vars) {
    return String(t).replace(/\{(\w+)(?::([^/{}]+)\/([^{}]+))?\}/g, (m, k, a, b) => {
      const v = vars[k];
      if (v == null) return m;
      return a ? `${v}${josa(String(v), a, b)}` : String(v);
    });
  },
  // 길드와 적대인가: 평판 hostileAt(-30) 이하, 또는 「배신자 길드」 표시 (타이 브레이커 영웅을 이김 — s.traitor[f], M6).
  guildHostile(f) {
    const s = this.state;
    if (s.oath && (f === s.oath.calamity || WORLD.cults[f]?.follows === s.oath.calamity)) return false;
    return !!(s.oath && FACTION_KEYS.includes(f) && !FACTIONS[f].neutral && !FACTIONS[f].rebel && !WORLD.cults[f] && !this.isCalamity(f)) ||
      this.standing(f) <= WORLD.rules.conquest.hostileAt || !!(s.traitor && s.traitor[f]);
  },
  // 엔딩 갈래의 평판 단계: ally (allyAt 이상) | hostile (적대, 또는 전면전의 상대였음) | neutral
  standingTier(f) {
    const s = this.state, C = WORLD.rules.conquest;
    if (this.guildHostile(f) || (s.totalWars || []).some((tw) => tw.f === f)) return 'hostile';
    return this.standing(f) >= C.allyAt ? 'ally' : 'neutral';
  },
  // 전면전: s.totalWar = { f, day, start, home, exile, paused, end, endDay } (s.totalWars 에 지난 것까지)
  totalWarFoe(f) { const tw = this.state.totalWar; return !!tw && !tw.end && tw.f === f; },
  totalWarActive() { const tw = this.state.totalWar; return !!tw && !tw.end && !tw.paused; },
  totalWarLose() { return Math.ceil(PROVINCE_KEYS.length * WORLD.rules.conquest.loseShare); },
  totalWarNews(kind, tw, extra) {
    const s = this.state, N = WORLD.totalWar.news[kind], F = FACTIONS[tw.f];
    const vars = { f: F.name, cap: PROVINCES[CAPITALS[tw.f]].name, guild: s.guildName, lose: this.totalWarLose(), ...(extra || {}) };
    // 일지에는 사건 한두 문장 (N.log), 보고 창에는 거둔 거래와 승패 조건을 줄마다 (Q49 — js/ui.js 가 줄바꿈마다 문단을 나눈다)
    const text = this.fillText(N.text || N.lines.join('\n'), vars);
    this.log(`⚔ ${N.title}: ${N.log ? this.fillText(N.log, vars) : text.replace(/\n/g, ' ')}`, 'world');
    s.pendingReports.push({ special: 'news', title: N.title, factions: [tw.f], text: N.foot ? `${text}\n${this.fillText(N.foot, vars)}` : text });
  },
  // 하루 한 번 (sealWorldDaily 맨 앞): 전면전의 결판, 그다음 제패 판정. 게임이 끝났으면 true
  endingDaily() {
    const s = this.state, C = WORLD.rules.conquest;
    if (s.over) return true;
    if (s.oath) return this.oathDaily();
    const tw = s.totalWar;
    if (tw && !tw.end) {
      if (s.calamity) return false;   // 재앙과 싸우는 동안 전면전은 멈춰 있다 (riseCalamity)
      if (tw.paused) this.resumeTotalWar(tw);
      if (!tw.end) return this.totalWarCheck(tw);
    }
    if (s.calamity) return false;   // 재앙이 깨어 있으면 세력끼리 싸우지 않으므로 제패는 보지 않는다
    if (this.annihActive()) return false;   // 패권 섬멸전 중에는 제패를 보지 않는다 (끝난 다음 날부터)
    let top = null, n = 0;
    this.aliveFactions().forEach((f) => { const k = this.provincesOf(f).length; if (k > n) { n = k; top = f; } });
    if (!top || n < C.at) return false;
    if (this.guildHostile(top)) {
      // 「바로 해방」 (주인 결정 2026-12-10): 전면전이 열릴 날 그 세력이 이미 제 수도를 잃었으면 전면전 알림 없이 그날 바로 해방
      if (CAPITALS[top] && this.owner(CAPITALS[top]) !== top) { this.liberationEnding(top, { early: true, n }); return true; }
      this.startTotalWar(top);
      return false;
    }
    this.endGame('conquest', { f: top, tier: this.standingTier(top), vars: { f: FACTIONS[top].name, n } });
    return true;
  },
  startTotalWar(f) {
    const s = this.state, C = WORLD.rules.conquest;
    const tw = { f, day: s.day, start: this.provincesOf(f).length, home: homeProvince(), exile: null, paused: null, end: null };
    s.totalWar = tw;
    (s.totalWars = s.totalWars || []).push(tw);
    s.recruits = s.recruits.filter((r) => r.elite !== f);   // 접수대에 와 있던 그 세력 정예도 돌아간다 (Q44)
    const allies = this.aliveFactions().filter((g) => g !== f && this.provincesOf(g).length);
    // 반패권 연합: 연합 안의 전쟁은 멈추고 (재앙 대동맹과 같은 틀) 서로 관계 +30. 반란·재해와의 싸움은 그대로
    this.retainWars(w => w.rebel || w.scourge || w.calamity || !(allies.includes(w.a) && allies.includes(w.b)));
    allies.forEach((a) => allies.forEach((b) => {
      if (a < b) { s.relations[relKey(a, b)] = Math.max(this.relation(a, b), -30); this.changeRelation(a, b, C.allianceRelations); }
    }));
    // 모두 그 세력과 전쟁 (상한 무시, 강화 없음 — w.total)
    allies.forEach((g) => {
      const w = this.war(g, f);
      if (w) { if(w.front)this.closeFront(w); w.total = true; }
      else s.wars.push({ a: g, b: f, score: 0, weariness: 0, start: s.day, nextCampaign: s.day + rand(4, 8), total: true });
      s.relations[relKey(g, f)] = Math.min(this.relation(g, f), -60);
    });
    // 그 세력이 길드에 선전포고: 의뢰·대여 회수, 그 땅의 지부 폐쇄 (이야기·보스 같은 특별 의뢰는 그대로)
    s.contracts = s.contracts.filter((c) => !(c.issuer === f && !c.story && !c.capStory && !c.boss && !c.final && !c.scourge));
    (FACTION_LOANS[f] || []).forEach((def, i) => {
      const found = this.findLoan(f, i);
      if (found) { if (found.merc) found.merc.equip[found.slot] = null; else s.inventory = s.inventory.filter((x) => x !== found.item); }
      if (s.loans) delete s.loans[this.loanKey(f, i)];
    });
    const closed = this.provincesOf(f).filter((p) => s.branches[p]);
    closed.forEach(p=>this.closePost(p));
    tw.branches = closed.length;
    this.totalWarNews('start', tw, { capCard: this.twCapNote(f) });   // Q107: 공략전 카드가 실제로 오르는지 (js/contract.js twCapNote — twCapitalCheck 와 같은 조건)
    // 길드 본거지가 그 세력 땅이면 「망명」: 우호도가 가장 높은 연합 세력의 수도로 (이동 거리의 출발점도 옮긴다)
    if (this.owner(homeProvince()) === f) this.exileGuild(tw, allies);
  },
  exileGuild(tw, allies) {
    const s = this.state, old = homeProvince();
    const caps = allies.filter((g) => this.owner(CAPITALS[g]) === g)
      .sort((a, b) => this.standing(b) - this.standing(a) || this.strength(b) - this.strength(a));
    let to = caps.length ? CAPITALS[caps[0]] : null;
    if (!to) to = PROVINCE_KEYS.filter((p) => allies.includes(this.owner(p))).sort((a, b) => PROV_DIST[old][a] - PROV_DIST[old][b])[0];
    if (!to) return;
    s.home = to;
    setHome(to);
    delete s.branches[to];
    if(s.outposts?.[old]){
      const dest=(s.outposts[to]??={});
      for(const k of Object.keys(this.postFacilities))dest[k]=Math.max(dest[k]||0,s.outposts[old][k]||0);
      delete s.outposts[old];
    }
    s.contracts=s.contracts.filter(c=>c.post!==old);
    tw.exile = { from: old, to, day: s.day };
    this.totalWarNews('exile', tw, { old: PROVINCES[old].name, new: PROVINCES[to].name });
  },
  // 재앙이 사라진 날: 그 세력이 아직 45곳 이상이면 전면전이 다시 붙고, 아니면 연합은 흩어진다 (적대는 남는다)
  resumeTotalWar(tw) {
    const s = this.state, f = tw.f;
    tw.paused = null;
    if (this.isDestroyed(f) || this.provincesOf(f).length < WORLD.rules.conquest.at) {
      tw.end = 'cease'; tw.endDay = s.day;
      this.totalWarNews('cease', tw);
      return;
    }
    const allies = this.aliveFactions().filter((g) => g !== f && this.provincesOf(g).length);
    allies.forEach((g) => {
      if (!this.atWar(g, f)) s.wars.push({ a: g, b: f, score: 0, weariness: 0, start: s.day, nextCampaign: s.day + rand(4, 8), total: true });
    });
    // 공략 보장 (js/contract.js twCapitalCheck): 재앙이 깨어날 때 결전 카드는 모두 내려갔으므로 (riseCalamity) 다시 붙은 날 바로 한 장 — 쿨다운을 기다리지 않는다
    tw.capBusy = false; tw.capNext = s.day;
    this.totalWarNews('resume', tw, { capCard: this.twCapNote(f) });   // Q107
  },
  // 전면전의 결판: 그 세력의 수도가 떨어지면 「해방」, 그 세력이 영지 60% 이상이거나 길드 본거지를 쥐면 「패권의 시대」 (패배)
  // (수호 세력이어도 수도 함락은 곧 엔딩이므로 봉인 판정을 하지 않는다 — 악의 길의 갈래는 M9)
  totalWarCheck(tw) {
    const s = this.state, f = tw.f, F = FACTIONS[f];
    const end = (how) => { tw.end = how; tw.endDay = s.day; };
    if (this.isDestroyed(f) || this.owner(CAPITALS[f]) !== f) {
      end('liberation');
      this.liberationEnding(f, { guild: !!tw.guildTook });
      return true;
    }
    const n = this.provincesOf(f).length, home = homeProvince();
    if (n >= this.totalWarLose() || this.owner(home) === f) {
      end('hegemony');
      const cause = n >= this.totalWarLose() ? 'share' : 'home';
      this.endGame('hegemony', { f, cause, vars: { f: F.name, n, home: PROVINCES[home].name, motto: this.doctrine(f).motto.replace(/[.!?]$/, '') } });
      return true;
    }
    return false;
  },
  // 「해방」 엔딩 (전면전의 결판 totalWarCheck, 또는 전면전이 열릴 날 이미 수도를 잃은 「바로 해방」 — opt.early, 주인 결정 2026-12-10).
  // cause: guild = 지금 그 수도를 쥔 세력에게 길드가 공략전으로 넘겨 주었다 (s.guildCaps — 전면전 안팎의 공략전 모두, 그 뒤 주인이 다시 바뀌지 않았을 때만.
  // tw.guildTook 은 그 날짜 기록일 뿐 원인을 정하지 않는다: 길드가 넘긴 수도를 그 세력이 되찾고 다른 세력이 다시 차지하면 other. s.guildCaps 가 아예 없는 옛 저장만 opt.guild),
  // other = 다른 세력이 차지했다. head (첫 문장): early | coalition (반패권 연합 = 일반 세력이 쥠) | fell (반군·재앙처럼 연합 밖의 주체). 옛 저장의 기록은 head 없음 = coalition
  liberationEnding(f, opt = {}) {
    const s = this.state, F = FACTIONS[f], cap = CAPITALS[f], by = this.owner(cap);
    const rec = (s.guildCaps || {})[f];
    const mine = rec && rec.by === by ? rec : null;
    const guild = !!mine || (!!opt.guild && !s.guildCaps);
    const head = opt.early ? 'early' : FACTION_KEYS.includes(by) && by !== f ? 'coalition' : 'fell';
    const vars = { f: F.name, cap: PROVINCES[cap].name, by: FACTIONS[by].name };
    if (opt.early) vars.n = opt.n;
    if (mine) vars.took = mine.day;
    this.endGame('liberation', { f, cause: guild ? 'guild' : 'other', head, ...(opt.early ? { early: true } : {}), by, vars });
  },
  // 재앙 격파 = 구원 엔딩 (답 19). 게임이 끝난다 (주인 결정 2026-12-02 「끝내기」 — 반란으로 미룬 봉인 깨짐이 걸린 날은 defeatCalamity 가 부르지 않는다)
  // 갈래: 재앙이 물러간 뒤 영지가 가장 많은 세력 × 그 세력과 길드의 평판
  salvationEnding(key) {
    const s = this.state, C = FACTIONS[key];
    let top = null, n = -1;
    this.aliveFactions().forEach((f) => { const k = this.provincesOf(f).length; if (k > n) { n = k; top = f; } });
    if (!top) return;
    this.endGame('salvation', { cal: key, f: top, tier: this.standingTier(top), vars: { cal: C.name, leader: C.leader, f: FACTIONS[top].name } });
  },
  // 엔딩 기록: s.endings 에 쌓고 게임을 끝낸다 (s.over = key, s.ending). 구원도 끝낸다 (주인 결정 2026-12-02 「끝내기」). 화면은 special 'ending' (js/ui.js)
  // (2026-12-02 전의 저장에는 「계속하기」로 넘긴 구원 기록이 s.endings 에 남아 있을 수 있다 — 그 판은 그대로 이어지고, 다음 재앙을 쓰러뜨리면 끝난다)
  endGame(key, info) {
    const s = this.state;
    const rec = { key, day: s.day, ...info };
    rec.vars = { ...(info.vars || {}), day: s.day };
    (s.endings = s.endings || []).push(rec);
    s.over = key; s.ending = rec;
    const v = this.endingView(rec);
    this.log(`${key === 'salvation' ? '☀' : '✦'} 엔딩 「${v.title}」`, 'world');
    s.pendingReports.push({ special: 'ending', ...rec });
    return rec;
  },
  // 엔딩 화면의 글 (world_v2.json endings[key].screen): { title, banner, lines, foot, good, cont }
  endingView(r) {
    const S = WORLD.endings[r.key];
    if (!S) return { title: r.key, banner: r.key, lines: [], foot: '', good: false, cont: false };
    const vars = { ...r.vars, guild: this.state.guildName };
    // 해방의 첫 문장 (heads — 옛 저장의 기록은 head 가 없어 coalition), 「바로 해방」의 원인은 <cause>Early 글, 연합 밖의 함락(fell)은 <cause>Fell 글이 있으면 그것
    if (S.heads) vars.head = this.fillText(S.heads[r.head] || S.heads.coalition, vars);
    if (S.causes && r.cause) {
      const alt = r.early ? `${r.cause}Early` : r.head === 'fell' ? `${r.cause}Fell` : null;
      vars.cause = this.fillText(S.causes[alt && S.causes[alt] ? alt : r.cause], vars);
    }
    const br = S.branches && r.f ? S.branches[r.f] : null;
    const lines = S.lines.map((l) => this.fillText(l, vars));
    if (r.key === 'light_return' && vars.f) lines.push(`${vars.f}${josa(vars.f, '이', '가')} 재앙에 맞섰습니다.`);
    if (br) lines.push(this.fillText(br.line, vars));
    if (S.standing && r.tier && S.standing[r.tier]) lines.push(this.fillText(S.standing[r.tier], vars));
    return { title: br ? `${S.title} — ${br.name}` : S.title, banner: S.banner, lines, foot: S.foot ? this.fillText(S.foot, vars) : '',
      good: !['darkness', 'hegemony', 'light_return'].includes(r.key), cont: false };
  },

  // ───────── 매일: 전선 압박, 결전 생성·자동 결판 ─────────
  worldDaily() {
    const s = this.state;
    // 전쟁 중이 아닌 지방은 장악도가 조금씩 회복된다
    PROVINCE_KEYS.forEach((p) => {
      const o = this.owner(p);
      if (!this.warsOf(o).length && s.provinces[p].control < 70) s.provinces[p].control += 1;
    });
    this.lmRecover();   // 명소의 장악도 회복 (전쟁 중에도)
    const T = WORLD.tuning;
    const press = (att, def, w) => {
      const fronts = this.reachable(att, def);
      if (!fronts.length) return;
      const p = this.pressTarget(att, w, fronts);
      // The levy already affects initiative. Do not penalize damage a second time.
      const ratio = this.strength(att) / this.strength(def);
      const hit = -rand(1, 3) * clamp(ratio, 0.5, 2) * T.pressMul * this.lmAttackMul(att, p) * (this.yearTurns?this.frontPressure(w,att):1);   // 재앙이 쥔 명소의 지역 공격
      if (this.isGuardedCapital(p, att)) this.changeControl(p, -rand(0, 2), null); // 패권국 수도는 일상 압박으로 함락되지 않음
      else if (this.isCapital(p)) this.changeControl(p, hit * 0.6, att);       // 약소국의 수도는 끈질기게 버티지만 결국 무너진다
      else this.changeControl(p, hit, att);
      if (w) w.score += att === w.a ? 1 : -1;
    };
    s.wars.forEach((w) => {
      w.weariness += 0.7;
      if(this.yearTurns)this.frontYear(w);
      if(w.duel)return;
      if (w.calamity || w.scourge) {
        // 동맹 세력의 반격 (재앙·재해의 공세는 아래에서 하루 한 번)
        const ally = w.b;
        if (Math.random() < 0.3) press(ally, w.a, w);
      } else if (w.total) {
        // 전면전: 재앙 대동맹과 같은 틀 — 반패권 연합 세력의 반격 (제패한 세력의 공세는 아래에서 하루 한 번)
        const foe = s.totalWar.f;
        if (Math.random() < 0.3) press(w.a === foe ? w.b : w.a, foe, w);
      } else if (Math.random() < T.pressChance) {
        // 양측이 번갈아 상대 전선을 압박
        const att = this.pickAttacker(w.a, w.b);
        press(att, att === w.a ? w.b : w.a, w);
      }
      // 결전 의뢰 제안
      if (s.day >= w.nextCampaign) {
        w.nextCampaign = s.day + rand(9, 14);
        this.offerCampaign(w);
      }
      if (Math.abs(w.score) >= 100 && !w.calamity && !w.rebel && !w.scourge && !w.total && !w.annih && !this.tbNoPeace(w)) this.endWar(w.a, w.b);
    });
    // 재앙은 날마다 세를 불리고, 하루에 한 곳을 덮친다
    if (s.calamity) {
      s.factions[s.calamity].mod += 0.3;
      // 재앙이 쥔 영지 spreadPer 곳마다 하루 한 번 더 덮친다 (migration.md §4.4)
      const extra = Math.floor(this.provincesOf(s.calamity).length / WORLD.rules.calamity.spreadPer);
      for (let i = 0; i <= extra; i++) {
        const victims = this.warsOf(s.calamity).filter((f) => this.reachable(s.calamity, f).length);
        if (victims.length && Math.random() < 0.85) {
          const v = pick(victims); // 덮칠 세력을 한 번만 뽑아 지방 압박과 전황 점수에 같이 쓴다
          press(s.calamity, v, this.war(s.calamity, v));
        }
      }
      const rival=s.secondHost?.key;
      if(rival){
        const targets=this.warsOf(rival).filter(f=>(!this.hostPactActive()||f===s.calamity)&&this.reachable(rival,f).length);
        if(targets.length&&(!s.secondHost.step||s.secondHost.step<5||s.day%2===0)){
          const v=targets.includes(s.calamity)?s.calamity:pick(targets);
          press(rival,v,this.war(rival,v));
        }
      }
      const victor=[s.calamity,rival].find(k=>k&&this.provincesOf(k).length>=this.darknessAt());
      if (!s.oath && victor && !s.over) {
        const C = FACTIONS[victor];
        this.endGame('darkness', { cal: victor, vars: { cal: C.name, leader: C.leader, n: this.provincesOf(victor).length } });
      }
    }
    // 전면전: 제패한 세력은 하루 한 번 연합 세력 하나를 덮친다 (재앙의 공세와 같은 틀, 전쟁마다 누르지 않는다)
    const tw = s.totalWar;
    if (tw && !tw.end && !tw.paused) {
      const victims = this.warsOf(tw.f).filter((g) => (this.war(tw.f, g) || {}).total && this.reachable(tw.f, g).length);
      if (victims.length && Math.random() < 0.85) { const v = pick(victims); press(tw.f, v, this.war(tw.f, v)); }
    }
    // 반군: 전쟁마다의 압박과 별도로 날마다 패권 수도 쪽을 한 번 더 누른다 (봉기는 쉬지 않는다, rules.rebellion.press)
    Object.values(s.rebellions || {}).forEach((rb) => {
      if (!rb.end && Math.random() < WORLD.rules.rebellion.press) press(rb.cult, rb.hegemon, this.war(rb.cult, rb.hegemon));
    });
    // 재해: 영지 rules.scourge.max 곳까지만, 하루 한 번 맞닿은 세력을 덮친다 (반 확률)
    for(const sc of this.regionalHosts())if(!this.scourgeFull(sc.key)){
      const k = sc.key, victims = this.warsOf(k).filter((f) => this.reachable(k, f).length);
      if (victims.length && Math.random() < 0.5) { const v = pick(victims); press(k, v, this.war(k, v)); }
    }
    // 아무도 맡지 않은 결전은 국력대로 결판
    const seen = new Set();
    s.contracts.filter((c) => c.campaign && c.expires < s.day).forEach((c) => {
      if (c.operation?.tried.length || c.campaign.twCap || c.cultQuest === 'oathCapital') return;   // 길드 몫의 수도 공략은 내려가도 세력끼리 결판내지 않는다
      if (seen.has(c.campaign.id)) return;
      seen.add(c.campaign.id);
      this.autoResolveCampaign(c.campaign, c.province);
    });
    s.contracts = s.contracts.filter((c) => !(c.campaign && c.expires < s.day));
    this.sealWorldDaily();
    if(this.yearTurns){this.armsYear();this.fiefYear();this.musterHouses();this.invasionYear();}
    this.lmDaily();   // 명소: 주인이 바뀐 명소의 소식
    this.historyCheck();   // 연대기: 새로 열린 진실 (M8)
  },

  autoResolveCampaign(cp, p) {
    const att = cp.attacker, def = cp.defender;
    if (!this.atWar(att, def)) return;
    let sa = this.offensiveStrength(att,def), sb = this.strength(def);
    sa *= this.lmWarMul(att); sb *= this.lmWarMul(def);   // 명소의 세계 전투 병력 (warUnits)
    if (Math.random() < sa / (sa + sb)) {
      // 수도는 길드가 개입하지 않은 결전으로는 함락되지 않는다 (포위만 된다)
      if (this.owner(p) === def && this.isGuardedCapital(p, att)) { this.changeControl(p, -30 * this.lmSiegeMul(p, def)); this.log(`「${PROVINCES[p].name}」 결전: ${FACTIONS[att].name}${josa(FACTIONS[att].name, '이', '가')} 수도를 포위했지만 함락시키지 못했습니다.`, 'world'); return; }
      // 길드가 빠진 결전은 결정타가 되지 못한다: 장악도를 크게 깎을 뿐
      this.log(`「${PROVINCES[p].name}」 결전: ${FACTIONS[att].name}${josa(FACTIONS[att].name, '이', '가')} 승리 (길드는 참전하지 않았습니다)`, 'world');   // D39: 「천 개의 침의 승리」 → 「천 개의 침이 승리」 (아래 방어 성공 줄과 같은 꼴)
      if (this.owner(p) === def) this.changeControl(p, (this.isCapital(p) ? -20 : -35) * this.lmSiegeMul(p, def), att);   // 명소: 포위 손실 감소
      // 수도가 아닌 영지는 결전 뒤 장악도가 campaignFlipAt 이하면 넘어간다 (작은 영지는 한 번의 결전이 판가름)
      const flipAt = WORLD.tuning.campaignFlipAt;
      // 재해는 영지 rules.scourge.max 곳까지만: 0 이 되든(changeControl 이 1 로 버틴다) campaignFlipAt 이하든 넘어가지 않는다. 소식도 그대로 적는다
      if (this.owner(p) === def && !this.isCapital(p) && this.state.provinces[p].control <= flipAt && !this.transferProvince(p, att)) {
        this.log(`「${PROVINCES[p].name}」${josa(PROVINCES[p].name, '은', '는')} 넘어가지 않았습니다: 재해(${FACTIONS[att].name})는 영지를 ${this.regionalLimit()}곳까지만 차지할 수 있습니다. (장악도 ${this.state.provinces[p].control})`, 'world');
      }
    } else {
      this.changeControl(p, 20);
      const w = this.war(att, def);
      if (w) w.score += w.a === def ? 10 : -10;
      this.log(`「${PROVINCES[p].name}」 결전: ${FACTIONS[def].name}${josa(FACTIONS[def].name, '이', '가')} 방어에 성공 (길드는 참전하지 않았습니다)`, 'world');
    }
  },

  // ───────── 매주: 관계 변화, 선전포고와 강화, 적대 세력의 보복 ─────────
  worldWeekly() {
    const s = this.state;
    const alive = this.aliveFactions();
    for (let i = 0; i < alive.length; i++) {
      for (let j = i + 1; j < alive.length; j++) {
        const a = alive[i], b = alive[j];
        if (!this.provincesOf(a).length || !this.provincesOf(b).length) continue;
        const da = this.doctrine(a), db = this.doctrine(b);
        this.changeRelation(a, b, rand(-4, 3) + (da.drift[b] || 0) + (db.drift[a] || 0) - (this.atWar(a, b) ? 2 : 0));
        // 서로를 주적으로 두지 않은 세력끼리는 시간이 지나면 앙금이 누그러진다
        if (!da.targets[b] && !db.targets[a] && !this.atWar(a, b) && this.relation(a, b) < -20) this.changeRelation(a, b, 3);
      }
    }
    // 강령에 따른 선전포고: 호전적인 세력이 주적을 먼저 친다
    const decl = [];
    // 재앙이 대두하면 세력들은 서로 칼을 겨누지 않는다
    if (!s.calamity && !this.totalWarActive()) alive.forEach((a) => alive.forEach((b) => { if (a !== b) decl.push([a, b]); }));
    const cap = WORLD.tuning;
    const regular = () => s.wars.filter((w) => !w.rebel && !w.scourge && !w.annih).length; // 반란·재해와의 싸움은 전쟁 상한에 세지 않는다 (세계 2)
    shuffle(decl).forEach(([a, b]) => {
      if (regular() >= cap.warCap || this.underTruce(a,b) || this.atWar(a, b) || !this.provincesOf(a).length || !this.provincesOf(b).length) return;
      if (this.warsOf(a).length >= cap.warCapPer) return;
      const d = this.doctrine(a);
      const t = d.targets[b] || 1;
      const threshold = d.warAt + (d.targets[b] ? 10 : -15); // 주적이 아니면 웬만해선 먼저 치지 않는다
      if (this.relation(a, b) > threshold || !this.reachable(a, b).length) return;
      if (Math.random() < clamp(0.08 * d.aggression * t * (this.yearTurns ? this.royalAggression(a,b) : 1), 0, 0.6)) this.startWar(a, b);
    });
    // 강화: 두 세력의 강화 성향 평균. 공세 측이 크게 이기고 있으면 버틴다
    s.wars.slice().forEach((w) => {
      if (w.calamity || w.rebel || w.scourge || w.total || w.annih || this.tbNoPeace(w)) return;   // 봉인의 속삭임 세력의 전쟁도 강화하지 않는다 (M6)
      const need = (this.doctrine(w.a).peaceAt + this.doctrine(w.b).peaceAt) / 2;
      const aggressorWinning = w.score > 40 && this.doctrine(w.a).aggression >= 1.2;
      if (w.weariness >= need && !aggressorWinning && Math.random() < 0.3) this.endWar(w.a, w.b);
    });
    // 국경 분쟁: 맞닿은 두 세력 사이에 사건이 터진다
    if (Math.random() < 0.5) {
      const pairs = [];
      if (!s.calamity && !this.totalWarActive()) alive.forEach((a) => alive.forEach((b) => { if (a < b && !this.underTruce(a,b) && !this.atWar(a, b) && this.frontOf(a, b).length) pairs.push([a, b]); }));
      if (pairs.length) {
        const [a, b] = pick(pairs);
        this.changeRelation(a, b, -rand(10, 20));
        this.log(`국경 분쟁: ${FACTIONS[a].name}${josa(FACTIONS[a].name, '과', '와')} ${FACTIONS[b].name} 사이에 충돌이 일어났습니다. (관계 악화)`, 'world');
      }
    }
    alive.forEach((f) => {
      const st = s.factions[f];
      st.mod = Math.round(st.mod * 0.7); // 공작 피해는 서서히 회복
      // 높은 평판은 관리하지 않으면 서서히 식는다
      if (st.standing >= 75) st.standing -= 4;
      else if (st.standing >= 50) st.standing -= 2;
      else if (st.standing >= 30) st.standing -= 1;
      if (st.standing <= -60 && this.provincesOf(f).length && Math.random() < 0.35 * (1 - this.rankIndex() * 0.08)) this.retaliate(f);
    });
    this.lmWeekly();   // 명소의 봉인 강화·탐사 의뢰
  },

  // 적대 세력의 보복
  retaliate(f) {
    const s = this.state;
    if (Math.random() < 0.5 && s.gold > 0) {
      const v = Math.min(s.gold, 40 + this.rankIndex() * 30);
      s.gold -= v;
      this.log(`${FACTIONS[f].name}의 첩자들이 길드 금고를 털어 갔습니다! (금화 -${goldNum(v)})`, 'bad');
    } else {
      const idle = s.mercs.filter((m) => m.status === 'idle');
      if (!idle.length) return;
      const m = pick(idle);
      m.status = 'injured'; m.injury = rand(2, 4);
      const back = this.injuryBackDay(m);   // L16: 부상량과 실제 회복 속도로 잰 복귀 예정일 (L14 단원 상세와 같은 식, 읽기만). 날을 적으면 굴린 값은 「부상량」
      this.log(`${FACTIONS[f].name}의 자객이 ${m.name}${josa(m.name, '을', '를')} 습격했습니다! (${back ? `부상량 ${m.injury} · ${back}일차 복귀 예정` : `부상 ${m.injury}일`})`, 'bad');
    }
  },

  // ───────── 길드 지부 ─────────
  branchCost(p) { return 180 + PROVINCES[p].tier * 140; },
  guildPosts() {
    return [homeProvince(),...PROVINCE_KEYS.filter(p=>p!==homeProvince() && this.state.branches[p])];
  },
  stationOf(co) {
    return this.yearTurns && co?.station && this.state.branches[co.station] ? co.station : homeProvince();
  },
  postName(p) { return PROVINCES[p].name+(p===homeProvince()?' 본거지':' 지부'); },
  postLevel(p,key) { return this.yearTurns ? this.state.outposts?.[p]?.[key]||0 : 0; },
  stationedLevel(m,key) {
    return m.companyId==null ? 0 : this.postLevel(this.stationOf(this.company(m.companyId)),key);
  },
  postFacilities: {
    drill:['훈련 마당',180,'정산 때 대기 단원 경험치 +8'],
    beds:['휴게소',140,'주둔 단원 연간 기본 피로 회복 +8'],
    desk:['의뢰소',220,'매년 현지 의뢰 +1건']
  },
  postPrice(p,key) { return this.postFacilities[key][1]*(1+this.postLevel(p,key)); },
  upgradePost(p,key) {
    const s=this.state;
    if(!this.yearTurns || s.over || !this.guildPosts().includes(p) || !Object.hasOwn(this.postFacilities,key))return false;
    const cost=this.postPrice(p,key),lv=this.postLevel(p,key);
    if(lv>=3 || s.gold<cost)return false;
    const post=((s.outposts??={})[p]??={});
    post[key]=lv+1;
    s.gold-=cost;
    if(s.accounts)s.accounts.postSpend=(s.accounts.postSpend||0)+cost;
    if(key==='desk')this.stockPost(p);
    this.log(this.postName(p)+' · '+this.postFacilities[key][0]+' '+(lv+1)+'단계 증축 (−'+cost+'금)');
    this.saveManagement();
    return true;
  },
  stationBlock(co,p) {
    if(!this.yearTurns || this.state.over || !co || !this.guildPosts().includes(p))return '배치 불가';
    if(co.missionId)return '출격 중';
    if(this.stationOf(co)===p)return '주둔 중';
    if(co.movedAt===this.state.day*4+this.seasonIndex())return '다음 계절에 재배치 가능';
    return '';
  },
  stationCompany(id,p) {
    const co=this.company(id);
    if(this.stationBlock(co,p))return false;
    co.station=p===homeProvince()?null:p;
    co.movedAt=this.state.day*4+this.seasonIndex();
    this.log(co.name+' · '+this.postName(p)+' 배치');
    this.saveManagement();
    return true;
  },
  // A local board issues its annual quota once. Taking a card never refills it.
  stockPost(p) {
    const s=this.state, limit=Number(p!==homeProvince())+this.postLevel(p,'desk');
    if(!this.yearTurns || !limit || !this.guildPosts().includes(p))return;
    const post=((s.outposts??={})[p]??={});
    if(post.year!==s.day){post.year=s.day;post.issued=0;}
    while(post.issued<limit){
      const type=pick(['hunt','explore','defense','magic','escort']);
      const c=this.latePay(this.makeContract({province:p,issuer:'locals',type}));
      c.post=p;
      this.quoteLocal(c);
      c.expires=s.day;
      s.contracts.push(c);
      post.issued++;
    }
  },
  contractPost(c) {
    if(!this.yearTurns)return null;
    if(c.post)return c.post;
    if(c.guildBoard)return this.state.branches[c.province]?c.province:homeProvince();
    return null;
  },
  canDeployFrom(co,c) {
    if(c.endgame)return !!co?.own && this.leader(co)?.status==='idle' &&
      (c.endgame.slot===4 || !Object.values(this.state.finalForces?.[c.target]||{}).some(ids=>ids.includes(co.id)));
    if(c.invasion)return !!co?.own&&this.leader(co)?.status==='idle';
    const p=this.contractPost(c);
    return !p || this.stationOf(co)===p;
  },
  closePost(p) {
    const s=this.state;
    delete s.branches[p];
    for(const co of s.companies)if(co.station===p){delete co.station;delete co.movedAt;}
    if(s.outposts)delete s.outposts[p];
    s.contracts=s.contracts.filter(c=>c.post!==p);
  },

  canBranch(p) {
    const o = this.owner(p);
    return this.provinceOpen(p) && p !== homeProvince() && !this.state.branches[p] && (FACTIONS[o].neutral || this.standing(o) >= 0) && !this.totalWarFoe(o);
  },
  // CR: 지부를 세울 수 없는 까닭 (canBranch 와 같은 판정 — 세울 수 있으면 null): 'rank' 등급이 낮음 · 'home' 본거지 · 'have' 이미 있음 ·
  // 'war' 전면전 상대 · 'calamity' 재앙 세력 · 'standing' 소유 세력 평판 0 미만. 대장 소문(js/captains.js capContact)은 war·calamity·standing 을 「막힘」으로 본다
  canBranchWhy(p) {
    if (this.canBranch(p)) return null;
    const o = this.owner(p);
    if (!this.provinceOpen(p)) return 'rank';
    if (p === homeProvince()) return 'home';
    if (this.state.branches[p]) return 'have';
    if (this.totalWarFoe(o)) return 'war';
    if (this.isCalamity(o)) return 'calamity';
    return 'standing';
  },
  canBranchText(why) {
    return { rank: '길드 등급이 더 올라야 이 영지에 지부를 세울 수 있습니다.', home: '본거지에는 지부를 세우지 않습니다.', have: '이 영지에는 이미 길드 지부가 있습니다.',
      war: '전면전 중인 세력의 영지에는 지부를 세울 수 없습니다.', calamity: '재앙 세력이 쥔 영지에는 지부를 세울 수 없습니다.',
      standing: '이 영지에는 지부를 세울 수 없습니다. (소유 세력 평판 0 이상 필요)' }[why] || '이 영지에는 지부를 세울 수 없습니다.';
  },
  buildBranch(p) {
    const s = this.state;
    if (!this.canBranch(p)) return this.toast(this.canBranchText(this.canBranchWhy(p)));   // CR: 진짜 까닭 (전에는 늘 평판 탓)
    const cost = this.branchCost(p);
    if (s.gold < cost) return this.toast('금화가 부족합니다.');
    const before = this.capRumorOn() ? this.capRumorUnmet().filter((k) => !this.capContact(k)) : [];   // CR: 이 지부로 연락이 닿는 소문 대장
    s.gold -= cost;
    s.branches[p] = true;
    this.stockPost(p);
    const met = before.filter((k) => this.capContact(k)), names = met.map((k) => CAPTAINS[k].name).join('·');
    // CR (Q95): 때는 하나만 — 자리가 비면 「내일 찾아옵니다」, 영입 중이면 「지금 영입 중인 대장의 영입이 끝난 다음 날 찾아옵니다」.
    // 때는 이번에 닿은 대장 가운데 가장 먼저 판정되는 대장 (s.captains 키 순서 — 그보다 앞서 이미 연락이 닿은 대장도 capComeWhen 이 본다).
    // 둘 이상이면 언제든 「한 명씩 차례대로」 (검토 12-09: 둘이 함께 오는 것처럼 읽히지 않게)
    const first = Object.keys(s.captains || {}).find((k) => met.includes(k)), when = met.length ? this.capComeWhen('내일', first) : '';
    const come = met.length < 2 ? `${when} 찾아옵니다.` : `${when === '내일' ? '내일부터' : /다음 날$/.test(when) ? `${when}부터` : when} 한 명씩 차례대로 찾아옵니다.`;
    // CR: 상태는 바꾸지 않는다 — 연락(cs.met)·방문은 다음 날 checkCaptains
    this.log(`「${PROVINCES[p].name}」에 길드 지부를 열었습니다! 이 영지의 의뢰가 늘고 새 의뢰의 기본 소요가 1일 줄어듭니다(최소 1일). (-${goldNum(cost)} 금화)${met.length ? ` — ${names}에게 연락이 닿았습니다. ${come}` : ''}`, 'good');
    this.saveManagement();
  },
});
