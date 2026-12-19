'use strict';

const OATH_LIGHT_CAPTAINS = ['saintknight', 'crusader', 'inquisitorlord', 'purifier', 'censer', 'arbalest', 'lightbearer', 'demonhunter'];
const OATH_SUPPLY_NEED = 3, OATH_PREP_DAYS = 89;

Object.assign(Game, {
  canDarkTrade() {
    const s = this.state;
    return !s.over && !s.oath && (s.darkTradeDay == null || s.day - s.darkTradeDay >= 7) && this.corruption() < 100;
  },
  darkTrade() {
    if (!this.canDarkTrade()) return false;
    const s = this.state;
    s.darkTradeDay = s.day;
    s.gold += 30;
    this.addCorruption(10);
    this.cultBoard();
    this.log('어둠의 거래를 받아 금화 30을 얻고 타락이 올랐습니다.', 'world');
    this.save();
    return true;
  },

  corruption() {
    const n = this.state.corruption;
    return Number.isFinite(n) ? clamp(Math.trunc(n), 0, 100) : 0;
  },
  addCorruption(n) {
    const before = this.corruption();
    if (!Number.isFinite(n)) return before;
    const after = clamp(before + Math.trunc(n), 0, 100);
    if (after !== before) this.state.corruption = after;
    if (after >= 30) this.openCultContact();
    return after;
  },

  cultBoard() {
    if (this.corruption() < 30) return;
    this.openCultContact();
    const s = this.state, leaders = WORLD.rules.rebellion?.leaders || {};
    s.contracts = s.contracts.filter((c) => c.cultQuest !== 'oathCapital' || !this.deadTarget(c));
    const listed = (kind) => s.contracts.some((c) => c.cultQuest === kind) ||
      s.missions.some((m) => m.contract.cultQuest === kind);
    const post = (kind, opts) => {
      const c = this.makeContract({ ...opts, type: 'sabotage' });
      c.cultQuest = kind;
      s.contracts.push(c);
    };
    if (!listed('rebellion')) {
      const h = Object.keys(leaders).find((target) => this.cultQuestEligible({ cultQuest: 'rebellion', target }));
      if (h) post('rebellion', { province: CAPITALS[h], target: h, issuer: leaders[h], title: '봉기 지원' });
    }
    if (!listed('starvault') && this.cultQuestEligible({ cultQuest: 'starvault' })) {
      post('starvault', { province: 'starvault', issuer: 'cult_ember', title: '별의 서고 파괴 공작' });
    }
    const cal = s.oath?.calamity;
    const target = cal ? this.oathEnemy() : null;
    if (target && !listed('oath') && this.cultQuestEligible({ cultQuest: 'oath', issuer: cal, target })) {
      const seal = WORLD.seals.find((z) => z.holds === cal && PROVINCES[z.site]);
      const province = seal?.site || FACTIONS[cal].lairs?.find((p) => PROVINCES[p]) || CAPITALS[target];
      if (province) post('oath', { province, issuer: cal, target, title: '재앙 군세 보급 지원' });
    }
    const leader = s.oath?.leader, capital = this.oathCapitalProvince(leader);
    if (!listed('oathCapital') && this.cultQuestEligible({ cultQuest: 'oathCapital', issuer: cal, target: leader, province: capital })) {
      // 지원군 한 부대가 들어갈 자리를 남겨 두고, 일반 결전의 보수·부상 규칙을 쓴다.
      const cp = { id: s.nextId++, attacker: cal, defender: leader, slots: 2, capital: true };
      const c = this.campaignCard(cp, capital, 'attack', cal, leader, this.campaignLevel(capital));
      c.cultQuest = 'oathCapital';
      c.title = this.oathCapitalTitle();
      s.contracts.unshift(c);
    }
  },

  openCultContact() {
    const s = this.state;
    if (s.cultContact || this.corruption() < 30) return;
    s.cultContact = true;
    const text = '추종 세력의 전령이 길드를 찾아왔습니다. 남몰래 맡길 일이 있다고 합니다.';
    this.log(text, 'world');
    s.pendingReports.push({ special: 'news', title: '추종 세력과 접촉', factions: [], text });
  },
  oathSeals() {
    return this.sealCatalog().filter((seal) => seal.grade === 'great' && !this.calamitySlain(seal.holds));
  },
  calamitySlain(key) {
    const s = this.state;
    return s.calamityDefeated === key || (s.calamityLog || []).some((r) => r.key === key && r.end === 'slain');
  },
  queueOath() {
    const s = this.state;
    if ((s.oathOfferAfter || 0) > s.day || s.reportSlot?.item?.special === 'cultOath' ||
        s.pendingReports.some((r) => r.special === 'cultOath') || !this.oathSeals().length) return;
    s.pendingReports.push({ special: 'cultOath' });
  },
  answerOath(key) {
    const s = this.state;
    if (s.oath || s.over || this.corruption() < 60 || s.reportSlot?.item?.special !== 'cultOath') return false;
    if (key == null) {
      s.oathOfferAfter = s.day + 7;
      return true;
    }
    if (!this.oathSeals().some((seal) => seal.holds === key)) return false;
    s.oath = { calamity: key, day: s.day, supply: 0 };
    delete s.oathOfferAfter;
    this.log(`${FACTIONS[key].name}의 편에 서겠다고 서약했습니다.`, 'world');
    this.blockOathCaptains();
    this.chooseOathLeader();
    this.dropDeadTargets();
    this.cultBoard();
    return true;
  },

  oathEnemy() {
    const oath = this.state.oath;
    if (!oath) return null;
    if (oath.leader && !this.isDestroyed(oath.leader)) return oath.leader;
    if (this.lightPowersFallen()) return this.strongestOathEnemy();
    const candidates = this.aliveFactions().filter((f) => FACTIONS[f].hegemon && CAPITALS[f] &&
      this.guildHostile(f) && this.provincesOf(f).length);
    return ['church', 'crown'].find((key) => candidates.includes(key)) ||
      candidates.sort((a, b) => this.strength(b) - this.strength(a))[0] || null;
  },
  chooseOathLeader() {
    const s = this.state, oath = s.oath;
    if (!oath || oath.leader) return;
    const f = this.oathEnemy();
    if (!f) return;
    oath.leader = f;
    const text = `${FACTIONS[f].name}${josa(FACTIONS[f].name, '이', '가')} 빛의 연합을 이끌고 길드에 맞섭니다.`;
    this.log(text, 'world');
    s.pendingReports.push({ special: 'news', title: '빛의 연합 결성', factions: [f], text });
  },
  oathPreparation() {
    const s = this.state, oath = s.oath;
    if (!oath) return null;
    const supply = oath.supply ?? 0;
    const daysLeft = Math.max(0, oath.day + OATH_PREP_DAYS - s.day);
    return { supply, need: OATH_SUPPLY_NEED, daysLeft, ready: supply >= OATH_SUPPLY_NEED && daysLeft === 0 };
  },
  lightPowersFallen() { return this.isDestroyed('church') && this.isDestroyed('crown'); },
  strongestOathEnemy() {
    return this.aliveFactions().filter((f) =>
      !this.isCalamity(f) && CAPITALS[f] && this.guildHostile(f) && this.provincesOf(f).length)
      .sort((a, b) => this.strength(b) - this.strength(a))[0] || null;
  },
  chooseLightHostForm() {
    const contesting = (f) => !this.isDestroyed(f) && this.provincesOf(f).length > 2;
    const church = contesting('church'), crown = contesting('crown');
    const angel = WORLD.seals.find((seal) => seal.holds === this.state.oath.calamity)?.angel;
    const remaining = (f) => this.strength(f) / FACTIONS[f].strength;
    const preferChurch = angel === 'lumiel' || (angel !== 'aurel' && remaining('church') >= remaining('crown'));
    if (church && (!crown || preferChurch)) {
      return { form: 'wingchurch', name: '천익 교단', leader: '대천사 루미엘', faction: 'church' };
    }
    if (crown) return { form: 'heavencrown', name: '천명 왕국', leader: '대천사 아우렐', faction: 'crown' };
    const enemy = this.strongestOathEnemy();
    return { form: 'heroes', name: '영웅 연합군', leader: '영웅 연합군', faction: enemy || this.state.oath.leader };
  },
  openHeavenGate() {
    const s = this.state, oath = s.oath;
    if (!oath || s.over || s.heavenGate) return;
    const risen = s.calamity === oath.calamity && s.calamityDay >= oath.day;
    if (!risen && !this.oathPreparation().ready) return;
    const host = this.chooseLightHostForm();
    s.heavenGate = { day: s.day, ...host };
    oath.leader = host.faction;
    this.dropDeadTargets();
    s.contracts.forEach((c) => {
      if (c.cultQuest === 'oathCapital') c.title = this.oathCapitalTitle();
    });
    const leader = host.leader === host.name ? '' : `(${host.leader})`;
    const text = `천공 첨탑에서 하늘의 문이 열렸습니다. ${host.name}${leader}의 빛의 군세가 재앙에 맞섭니다.`;
    this.log(text, 'world');
    s.pendingReports.push({ special: 'news', title: '하늘의 문 개방', factions: host.faction ? [host.faction] : [], text });
  },
  oathCapitalTitle() {
    return `${this.state.heavenGate?.name || '빛의 연합'} 수도 공략`;
  },
  oathEndingCheck(capitalWon = false) {
    const s = this.state, oath = s.oath;
    if (!oath || s.over) return !!s.over;
    const { calamity: cal, leader: f } = oath;
    const vars = { cal: FACTIONS[cal].name, f: s.heavenGate?.name || FACTIONS[f]?.name || '빛의 연합' };
    if (this.calamitySlain(cal)) {
      s.won = false;
      this.endGame('light_return', { cal, f, vars });
    } else if (capitalWon || (f ? this.isDestroyed(f) : this.lightPowersFallen())) {
      if (!capitalWon && this.lightPowersFallen() && this.strongestOathEnemy()) return false;
      // 맹주가 먼저 멸망해도 준비 기간은 거친다. 보급 상대까지 사라지면 기간만 채운다.
      const prep = this.oathPreparation();
      if (!prep.ready && (prep.daysLeft || this.oathEnemy())) return false;
      s.won = true;
      this.endGame('dark_victory', { cal, f, vars });
    }
    if (s.over) s.contracts = s.contracts.filter((c) => c.cultQuest !== 'oathCapital');
    return !!s.over;
  },

  oathCapitalProvince(leader) {
    if (!leader) return null;
    const cap = CAPITALS[leader];
    if (cap && this.owner(cap) === leader) return cap;
    const distance = PROV_DIST[cap] || {};
    return this.provincesOf(leader).slice().sort((a, b) =>
      Number(!!PROVINCES[b].landmarks?.length) - Number(!!PROVINCES[a].landmarks?.length) ||
      PROVINCES[b].tier - PROVINCES[a].tier ||
      (distance[a] ?? Infinity) - (distance[b] ?? Infinity) ||
      a.localeCompare(b)
    )[0] || null;
  },

  currentOathCapital(c) {
    const { oath, over } = this.state;
    return !!(oath?.leader && !over && c.target === oath.leader && c.issuer === oath.calamity &&
      !this.calamitySlain(oath.calamity));
  },

  cultQuestEligible(c) {
    const s = this.state;
    if (c.cultQuest === 'oathCapital') {
      return this.currentOathCapital(c) && !this.isDestroyed(c.target) && !!c.province &&
        c.province === this.oathCapitalProvince(c.target) && this.owner(c.province) === c.target &&
        this.oathPreparation().ready;
    }
    if (this.corruption() < 30 || !s.cultContact) return false;
    if (c.cultQuest === 'oath') return !!(c.target && c.target === this.oathEnemy() &&
      c.issuer === s.oath?.calamity && !this.calamitySlain(c.issuer));
    if (c.cultQuest === 'starvault') return !!this.sealByKey('starvault') && !s.seals?.starvault && !this.storyDone('archmagus', 1);
    const h = c.target, cap = CAPITALS[h];
    return c.cultQuest === 'rebellion' && !!WORLD.rules.rebellion?.leaders[h] && !this.isDestroyed(h) && !s.calamity &&
      !s.rebellions?.[h] && this.owner(cap) === h && ADJACENCY[cap].some((p) => this.owner(p) === h);
  },

  // 별의 서고 (지키는 세력 없음): 「몰림」으로는 깨지지 않고 악의 길에서 플레이어가 고른 파괴 공작으로만 깨진다.
  sabotageSeal(key) {
    const seal = this.sealByKey(key);
    if (!seal || seal.keepers.length) return false;
    this.breakSeal(seal, null);
    return true;
  },

  oathDaily() {
    const s = this.state;
    this.chooseOathLeader();
    this.openHeavenGate();
    if (s.heavenGate && this.lightPowersFallen() &&
        (!s.heavenGate.faction || this.isDestroyed(s.heavenGate.faction))) {
      const host = this.chooseLightHostForm();
      if (host.faction && !this.isDestroyed(host.faction)) {
        Object.assign(s.heavenGate, host);
        s.oath.leader = host.faction;
        this.dropDeadTargets();
      }
    }
    return this.oathEndingCheck();
  },
});
