// 세력, 영토, 전쟁, 세계 진행
'use strict';

const relKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
// 패권국 수도: 길드가 낀 결전은 장악도가 이 값 이하일 때만 수도를 넘긴다 (그 위면 장악도만 이만큼 깎인다)
const CAPITAL_FALL_AT = 40;

Object.assign(Game, {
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
    // 시작 장악도: 수도·안쪽 영지 / 다른 주인과 맞닿은 영지 (WORLD.tuning.startControl, 세계 1 은 둘 다 70)
    const sc = WORLD.tuning.startControl;
    PROVINCE_KEYS.forEach((k) => {
      const border = !Object.values(CAPITALS).includes(k) && ADJACENCY[k].some((q) => PROVINCES[q].owner !== PROVINCES[k].owner);
      s.provinces[k] = { owner: PROVINCES[k].owner, control: border ? sc.border : sc.core };
    });
    s.wars = [];
    INITIAL_WARS.forEach(([a, b]) => this.startWar(a, b, true));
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
  deadIssuer(c) { const i = c && c.issuer; return !!i && this.deadFaction(i); },
  deadTarget(c) {
    const t = c && c.target;
    return this.deadIssuer(c) || (!!t && this.deadFaction(t));
  },
  // 깨어 있는 재앙·재해인가 (재앙 표시를 단 세력 중 지금 땅을 가진 것)
  liveHost(f) { const s = this.state; return s.calamity === f || (!!s.scourge && s.scourge.key === f); },
  dropDeadTargets() {
    const s = this.state;
    const n = s.contracts.length;
    s.contracts = s.contracts.filter((c) => !this.deadTarget(c));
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
  changeStanding(f, d, out, raw) {
    if (!f || !this.state.factions[f] || !d || this.isCalamity(f) || this.isDestroyed(f) || FACTIONS[f].rebel) return; // 반군(세계 2)과는 평판이 없다
    const st = this.state.factions[f];
    const before = st.standing;
    if (!raw) {
      const w = this.standingWeights(f);
      const sign = Math.sign(d);
      d = d * (d > 0 ? w.gain : w.loss);
      d = sign * Math.max(1, Math.round(Math.abs(d)));
    }
    st.standing = clamp(Math.round(st.standing + d), -100, 100);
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
        // 세계 2 전면전의 상대는 대여를 다시 내주지 않는다 (재앙으로 전면전이 멈춘 동안도 — totalWarFoe, Q41). 세계 1 에는 전면전이 없다
        if (!s.loans[key] && v >= def.at && !this.totalWarFoe(f)) {
          const it = this.makeUniqueItem(def);
          it.tier = i === 0 ? 4 : 5;
          if (i >= 2) it.legendary = true;
          it.loan = f; it.loanKey = key;
          s.inventory.push(it);
          s.loans[key] = true;
          this.log(`${FACTIONS[f].name}${josa(FACTIONS[f].name, '이', '가')} 길드에 「${it.name}」${josa(it.name, '을', '를')} 대여했습니다. (평판이 ${def.at - LOAN_RECALL_MARGIN} 아래로 떨어지면 회수)`, 'good');
          s.pendingReports.push({ special: 'news', title: '장비 대여', factions: [f],
            text: `${FACTIONS[f].name}의 무기고에서 「${it.name}」(${Object.entries(it.bonus).map(([k, b]) => `${STAT_NAMES[k]}+${b}`).join(' ')})${josa(it.name, '을', '를')} 보내왔습니다. 평판이 떨어지면 회수됩니다.` });
        } else if (s.loans[key] && v < def.at - LOAN_RECALL_MARGIN) {
          const found = this.findLoan(f, i);
          if (found) {
            if (found.merc) found.merc.equip[found.slot] = null;
            else s.inventory = s.inventory.filter((x) => x !== found.item);
            this.log(`${FACTIONS[f].name}${josa(FACTIONS[f].name, '이', '가')} 대여했던 「${found.item.name}」${josa(found.item.name, '을', '를')} 회수해 갔습니다.`, 'bad');
          }
          delete s.loans[key];
        }
      });
    });
  },
  makeElite(f) {
    const sd = FACTIONS[f].soldier;
    const cls = pick(sd.classes);
    const level = clamp(Math.round(this.rankIndex() * 1.6) + rand(3, 5) + (ELITE_LEVEL_BONUS[f] || 0), 3, 26);
    // 세력 정예는 이미 수련을 마친 대원: 레벨에 맞는 상급·최상급 직업을 갖고 온다
    const m = this.makeUnit(cls, Math.min(level, UNIT_TIERS[0].cap));
    if (level > UNIT_TIERS[0].cap) {
      this.applyPromotion(m, pick(PROMOTIONS[cls]).key);
      while (m.level < Math.min(level, UNIT_TIERS[1].cap)) this.levelUp(m, true);
      if (level > UNIT_TIERS[1].cap) { this.applyMaster(m, pick(MASTERS[m.adv]).key); while (m.level < level) this.levelUp(m, true); }
    }
    m.trait = FACTION_TRAITS[f];
    m.elite = f;
    m.title = `${FACTIONS[f].short} 정예`;
    m.look = { ...m.look, cls, skin: pick(sd.skins), hair: pick(sd.hairs), longHair: Math.random() < 0.3, tint: { outfit: FACTIONS[f].color, accent: FACTIONS[f].accent } };
    m.str += 2; m.dex += 2; m.int += 2; m.maxHp += 6;
    return m;
  },
  weeklyElites() {
    const s = this.state;
    // 세계 2 전면전의 상대는 정예도 보내지 않는다 (대여와 같게, 멈춘 동안도)
    s.recruits = s.recruits.filter((r) => !r.elite || (!this.isDestroyed(r.elite) && this.standing(r.elite) >= ELITE_AT && !this.totalWarFoe(r.elite)));
    this.aliveFactions().forEach((f) => {
      if (this.standing(f) >= ELITE_AT && !this.totalWarFoe(f) && !s.recruits.some((r) => r.elite === f)) {
        s.recruits.unshift(this.makeElite(f));
        this.log(`${FACTIONS[f].name}${josa(FACTIONS[f].name, '이', '가')} 정예 용병을 모집소로 보냈습니다.`, 'good');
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
  setOwner(p, f) { this.state.provinces[p].owner = f; this.ownIdx = null; },
  provincesOf(f) { return this.ownerIndex().by[f] || []; },
  // 세력의 시작 영지 수 (세계 정의의 주인 그대로)
  startProvinces(f) {
    if (!this.startCount || this.startCount.world !== WORLD) {
      this.startCount = { world: WORLD, n: {} };
      PROVINCE_KEYS.forEach((k) => { const o = PROVINCES[k].owner; this.startCount.n[o] = (this.startCount.n[o] || 0) + 1; });
    }
    return this.startCount.n[f] || 0;
  },
  // 결사 항전: 영지가 이만큼 이하 (세계 1 은 2곳, 세계 2 는 시작 영지의 25% · 최소 2)
  lastStandAt(f) { const sh = WORLD.tuning.lastStandShare; return sh ? Math.max(2, Math.floor(this.startProvinces(f) * sh)) : 2; },
  strength(f) {
    if (!f || FACTIONS[f].neutral) return 0;
    const T = WORLD.tuning;
    const n = this.provincesOf(f).length;
    const desperate = n <= this.lastStandAt(f) && !this.isCalamity(f) ? 1.2 : 1; // 궁지에 몰린 세력은 결사 항전한다
    const base = FACTIONS[f].strength * 0.5 + n * T.provinceWeight;
    let mod = this.state.factions[f].mod;
    if (T.modCap && !this.isCalamity(f) && !FACTIONS[f].rebel) mod = clamp(mod, -base * T.modCap, base * T.modCap); // 세계 2: 의뢰로 쌓인 mod 는 기본 국력의 25% 까지 (반군의 봉기 세는 빼고)
    let v = (base + mod) * desperate;
    // 세계 2 봉인 공명: 재앙이 깨어난 뒤 다른 수호 세력이 몰릴 때마다 지금 재앙 국력 +15% (rules.calamity.resonanceMul)
    if (this.state.resonance && this.state.calamity === f) v *= 1 + WORLD.rules.calamity.resonanceMul * this.state.resonance;
    return Math.max(5, Math.round(v));
  },
  isCapital(p) { return Object.entries(CAPITALS).some(([f, c]) => c === p && this.owner(p) === f); },
  // 패권국의 수도는 길드가 개입하거나 재앙이 쳐들어오지 않는 한 함락되지 않는다
  // 세계 2: 반란 중에는 그 패권의 수도 보호가 반군과 패권의 전쟁 상대에게 풀린다 (capitalOpenTo, rules.rebellion)
  // 세계 2 전면전: 제패한 세력의 수도도 같은 보호를 받는다 — 길드 공략전으로만 떨어진다 (rules.conquest, 「해방」)
  isGuardedCapital(p, attacker) { return this.isCapital(p) && (FACTIONS[this.owner(p)].hegemon || this.totalWarFoe(this.owner(p))) && !this.isCalamity(attacker) && !this.capitalOpenTo(p, attacker); },
  // 길드가 낀 결전(공략전 승리·방어전 패배)도 패권국 수도는 장악도 40 초과면 함락되지 않고 장악도만 -40 (양쪽 같은 규칙)
  capitalHolds(p, attacker) { return this.isGuardedCapital(p, attacker) && this.state.provinces[p].control > CAPITAL_FALL_AT; },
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
    const reach = this.doctrine(att).reach;
    const mine = this.provincesOf(att);
    return (idx.reach[key] = this.provincesOf(def).filter((p) => mine.some((q) => PROV_DIST[q][p] <= reach)));
  },
  // 이 전쟁에서 att 가 누를 전선: 세계 2 는 집중 전선 (w.focus[att] — 넘어가거나 focusDays 가 지날 때까지 같은 곳), 세계 1 은 날마다 무작위
  pressTarget(att, w, fronts) {
    const days = WORLD.tuning.focusDays;
    if (!days || !w) return pick(fronts);
    const s = this.state, fo = (w.focus = w.focus || {}), cur = fo[att];
    // 세계 2 반란: 반군은 패권의 수도를, 수도를 잃은 패권은 제 수도를 먼저 누른다
    const cap = w.rebel ? CAPITALS[w.a === att ? w.b : att] : null;
    if (cap && fronts.includes(cap)) { fo[att] = { p: cap, until: s.day + days }; return cap; }
    if (cur && s.day < cur.until && fronts.includes(cur.p)) return cur.p;
    const p = pick(fronts);
    fo[att] = { p, until: s.day + days };
    return p;
  },
  // 공세 쪽 고르기: 국력 × 호전성
  pickAttacker(a, b) {
    const wa = this.strength(a) * this.doctrine(a).aggression, wb = this.strength(b) * this.doctrine(b).aggression;
    return Math.random() < wa / (wa + wb) ? a : b;
  },

  // r: 지방이 넘어가 세력 멸망·재앙 대두로 번질 때 쓰는 난수열 (기본은 세계 난수. 의뢰 결과로 번지면 임무 난수열 — Q35)
  changeControl(p, d, attacker, out, r) {
    const pr = this.state.provinces[p];
    const before = pr.control;
    if (d < 0 && attacker) d *= this.doctrine(pr.owner).defense; // 숲의 엘프, 북부 귀족은 끈질기게 버틴다
    pr.control = clamp(Math.round(pr.control + d), 0, 100);
    if (pr.control <= 0 && this.isGuardedCapital(p, attacker)) pr.control = 1; // 패권국의 수도는 결전 없이는 무너지지 않는다
    if (out) out.push({ p, d: pr.control - before });
    if (pr.control <= 0 && attacker && attacker !== pr.owner && this.atWar(attacker, pr.owner)) {
      this.transferProvince(p, attacker, r);
    } else if (pr.control <= 0) {
      pr.control = 5; // 전쟁 중이 아니면 지방이 넘어가지는 않는다
    }
  },
  transferProvince(p, to, r) {
    const pr = this.state.provinces[p];
    const from = pr.owner;
    this.setOwner(p, to);
    pr.control = 35;
    const war = this.war(from, to);
    if (war) { war.score += war.a === to ? 15 : -15; war.weariness += 6; }
    this.log(`⚔ ${FACTIONS[to].name}${josa(FACTIONS[to].name, '이', '가')} ${FACTIONS[from].name}${josa(FACTIONS[from].name, '으로부터', '로부터')} 「${PROVINCES[p].name}」${josa(PROVINCES[p].name, '을', '를')} 빼앗았습니다!`, 'world');
    // 그 지방의 기존 의뢰 중 의뢰주가 바뀐 것은 무효
    this.state.contracts = this.state.contracts.filter((c) => c.story || c.boss || c.campaign || c.final || c.province !== p || c.issuer === to || c.cat === 'conflict');
    if (FACTION_KEYS.includes(from) && !this.provincesOf(from).length) this.destroyFaction(from, to, r);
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
      s.pendingReports.push({ special: 'news', title: '전쟁 발발', factions: [a, b],
        text: `「${da.motto}」 — ${FACTIONS[a].name}${josa(FACTIONS[a].name, '이', '가')} ${da.name}의 기치 아래 ${FACTIONS[b].name}에 전쟁을 선포했습니다. 양측 모두 용병을 찾기 시작할 것입니다.` });
    }
  },
  endWar(a, b, reason) {
    const s = this.state;
    const w = this.war(a, b);
    if (!w) return;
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
  destroyFaction(f, by, r) {
    const s = this.state;
    if (this.isDestroyed(f)) return;
    s.destroyed.push(f);
    s.wars.filter((w) => w.a === f || w.b === f).forEach((w) => { s.wars = s.wars.filter((x) => x !== w); });
    const before = s.contracts.length;
    s.contracts = s.contracts.filter((c) => c.issuer !== f && c.target !== f);
    const dropped = before - s.contracts.length;
    // 대여 장비 회수, 정예 용병은 고국을 잃고 떠난다
    (FACTION_LOANS[f] || []).forEach((def, i) => {
      const found = this.findLoan(f, i);
      if (found) { if (found.merc) found.merc.equip[found.slot] = null; else s.inventory = s.inventory.filter((x) => x !== found.item); }
      if (s.loans) delete s.loans[this.loanKey(f, i)];
    });
    s.recruits = s.recruits.filter((r) => r.elite !== f);
    s.mercs.filter((m) => m.elite === f && m.status !== 'quest').forEach((m) => this.removeMerc(m, '고국이 멸망하자 길을 떠났습니다.', 'bad'));
    const text = `${FACTIONS[f].name}${josa(FACTIONS[f].name, '이', '가')} ${by ? `${FACTIONS[by].name}에 의해 ` : ''}멸망했습니다. 「${DOCTRINES[f].motto}」 — 그 외침은 이제 역사 속으로 사라집니다.`;
    this.log(`☠ ${text}`, 'world');
    if (dropped) this.log(`${FACTIONS[f].name}${josa(FACTIONS[f].name, '이', '가')} 사라져 그들이 낸 의뢰나 그들을 상대로 한 의뢰 ${dropped}건이 게시판에서 내려갔습니다.`, 'world');
    s.pendingReports.push({ special: 'news', title: `${FACTIONS[f].name} 멸망`, factions: [f], text });
    this.checkCalamity(r);
  },

  // 재앙 대두 판정: 패권국이 무너지면 그 봉인에 묶여 있던 재앙이, 세력이 셋 이상 멸망하면 약해진 패권국 쪽의 재앙이 깨어난다
  checkCalamity(r) {
    const s = this.state;
    if (this.sealWorld()) return; // 세계 2 는 수호 세력의 「몰림」으로 봉인이 깨진다 (cornerDaily)
    if (s.calamity || s.calamityDefeated) return;
    const n = s.destroyed.length;
    let key = null;
    if (this.isDestroyed('crown')) key = 'beasts';
    else if (this.isDestroyed('church')) key = 'demons';
    else if (n >= CALAMITY_TRIGGER) key = this.weakerSeal(r);
    if (key) { this.riseCalamity(key, r); return; }
    if (n === CALAMITY_TRIGGER - 1 && !s.omen) {
      s.omen = this.weakerSeal(r);
      this.log(`불길한 징조: ${FACTIONS[s.omen].omen}`, 'world');
      s.pendingReports.push({ special: 'notice', enemy: FACTIONS[s.omen].leader, title: '불길한 징조', lines: [[null, FACTIONS[s.omen].omen]],
        foot: `세력이 하나만 더 멸망하면 재앙이 깨어납니다. (멸망 ${n}/${CALAMITY_TRIGGER})` });
    }
  },

  // 약해진 패권국 쪽 봉인이 깨질 가능성이 크다 (국력 비율에 따른 확률)
  weakerSeal(r = Math.random) {
    if (this.state.omen) return this.state.omen;
    const a = this.strength('crown'), b = this.strength('church');
    return r() < b / (a + b) ? 'beasts' : 'demons';
  },

  // opt (세계 2): { seal, by } — 깨진 봉인의 자리와 수호 세력이 아닌 이웃 2곳 (수도 제외)에서 장악도 80 으로 출현 (rules.calamity)
  riseCalamity(key, r = Math.random, opt) {
    const s = this.state;
    const F = FACTIONS[key];
    s.calamity = key;
    s.calamityDay = s.day;
    s.factions[key].mod = 0;
    s.calamityOrigin = {};
    // 근거지와 그 주변을 장악하며 출현
    let spawn;
    if (opt) {
      const RC = WORLD.rules.calamity, site = opt.seal.site;
      spawn = [site];
      ADJACENCY[site].forEach((q) => {
        const o = this.owner(q);
        if (spawn.length < 1 + RC.riseNeighbours && !this.isCapital(q) && !this.isCalamity(o) && !FACTIONS[o].rebel && !spawn.includes(q)) spawn.push(q);
      });
      s.calamityLair = site;
      s.calamitySeal = { seal: opt.seal.key, by: opt.by, day: s.day };
    } else {
      spawn = [...F.lairs];
      F.lairs.forEach((p) => ADJACENCY[p].forEach((q) => { if (spawn.length < F.lairs.length + 1 && !this.isCapital(q) && !spawn.includes(q)) spawn.push(q); }));
    }
    spawn.forEach((p) => {
      const from = this.owner(p);
      s.calamityOrigin[p] = from;
      this.setOwner(p, key);
      s.provinces[p].control = 80;
      if (FACTION_KEYS.includes(from) && !this.provincesOf(from).length) this.destroyFaction(from, key, r);
    });
    // 대동맹: 세력들 사이의 전쟁이 멈추고, 모두가 재앙과 싸운다 (세계 2: 반란·재해와의 싸움은 그대로)
    s.wars = opt ? s.wars.filter((w) => w.rebel || w.scourge) : [];
    const alive = this.aliveFactions();
    alive.forEach((a) => alive.forEach((b) => { if (a < b) this.changeRelation(a, b, 30); }));
    alive.forEach((f) => s.wars.push({ a: key, b: f, score: 0, weariness: 0, start: s.day, nextCampaign: s.day + randBy(r, 4, 8), calamity: true }));
    s.contracts = s.contracts.filter((c) => !c.campaign);
    this.log(`☠ ${F.name} 대두! ${F.leader}${josa(F.leader, '이', '가')} 대륙 전체에 전쟁을 선포했습니다. 모든 세력이 칼을 거두고 대동맹을 맺습니다.`, 'world');
    // 그림이 아직 없는 재앙(출시 전 release B)은 대두를 글로만 띄운다 (rules.rollout)
    // 세계 2: 용의 맹약이 산의 문(둘째 수호 세력) 쪽에서 깨졌으면 대두 글에 맹약을 적지 않는다 (SPOILERS.md 4 — gate.rise)
    const gate = opt && opt.seal.gate && opt.seal.keepers.indexOf(opt.by) > 0;
    s.pendingReports.push({ special: 'notice', enemy: F.leader, art: F.release === 'B' ? null : `rise_${key}`, title: `${F.name} 대두`, lines: [[null, gate ? opt.seal.gate.rise : F.rise]],
      foot: `모든 세력이 ${F.name}${josa(F.name, '과', '와')} 전쟁에 들어갑니다. ${F.name}${josa(F.name, '이', '가')} 지방 ${this.darknessAt()}곳을 차지하면 대륙은 암흑시대에 빠집니다. 최종 결전으로 ${F.leader}${josa(F.leader, '을', '를')} 쓰러뜨리세요.` });
    // 세계 2: 이 재앙을 따르는 추종 세력의 반란은 재앙에 합류한다 (반군의 중심 영지와 쥐고 있던 수도가 재앙의 것이 된다 — endRebellion). 대두 소식 다음에
    if (opt) Object.values(s.rebellions || {}).forEach((rb) => { if (!rb.end && FACTIONS[rb.cult].follows === key) this.endRebellion(rb, 'joined'); });
    if (opt) {
      (s.calamityLog = s.calamityLog || []).push({ key, day: s.day, seal: opt.seal.key, by: opt.by, rebel: !!(s.seals && s.seals[opt.seal.key] && s.seals[opt.seal.key].rebel) });
      // 전면전 중에 재앙이 깨어나면 전면전은 멈추고 대동맹으로 (패권 세력도 합류, 적대는 남는다 — totalWar.calamity). 위에서 전면전의 싸움도 거두었다
      const tw = s.totalWar;
      if (tw && !tw.end && !tw.paused) { tw.paused = s.day; this.totalWarNews('pause', tw); }
    }
  },
  // 암흑시대 문턱: 재앙이 이만큼 지방을 차지하면 게임 오버 (세계 1 은 CALAMITY_DARKNESS 9, 세계 2 는 rules.darkness.at 45)
  darknessAt() { return WORLD.rules && WORLD.rules.darkness ? WORLD.rules.darkness.at : CALAMITY_DARKNESS; },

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
    s.wars = s.wars.filter((w) => !w.calamity);
    s.calamity = null;
    s.calamityDefeated = key;
    if (s.calamityLair) delete s.calamityLair;
    this.log(`☀ ${F.leader} 토벌! ${F.name}${josa(F.name, '이', '가')} 무너지고 대륙에 다시 아침이 찾아옵니다.`, 'world');
    const dropped = s.contracts.filter((c) => c.target === key).length; // 이 재앙을 상대로 한 것만 센다
    this.dropDeadTargets();
    if (dropped) this.log(`${F.name}${josa(F.name, '이', '가')} 사라져 그들을 상대로 한 의뢰 ${dropped}건이 게시판에서 내려갔습니다.`, 'world');
    if (this.sealWorld()) {
      const cl = (s.calamityLog || []).filter((x) => x.key === key && !x.end).pop();
      if (cl) { cl.end = 'slain'; cl.endDay = s.day; }
      s.resonance = 0;   // 봉인 공명은 「지금 재앙」의 국력에만 붙는다: 다음 재앙(반란의 봉인 예외)이 물려받지 않는다
      // 주인 결정 2026-12-02 「끝내기」: 큰 재앙을 토벌하면 구원 엔딩으로 끝난다. 단, 반란으로 미뤄 둔 봉인 깨짐이 걸려 있으면
      // (패권이 반란에 몰린 날 이 재앙이 깨어 있어 공명으로 그친 큰 봉인 — rules.rebellion.sealBreak) 그 재앙이 지금 먼저 깨어나고
      // 게임은 이어진다. 구원은 마지막 재앙을 쓰러뜨릴 때. 보고 순서: 토벌 소식 → (첫 징조) → 대두 → 반군 합류 (같은 대기열, 저장과 함께)
      const due = this.deferredSealBreaks()[0];
      if (due) {
        s.pendingReports.push({ special: 'news', title: `${F.leader} 토벌`, factions: [key],
          text: `${s.day}일째, ${s.guildName}의 용병단들이 ${F.leader}${josa(F.leader, '을', '를')} 쓰러뜨렸습니다. ${F.name}${josa(F.name, '은', '는')} 흩어졌지만, 대륙에 아침은 아직 오지 않았습니다. 반란에 흔들린 봉인 하나가 이날만을 기다리고 있었습니다.` });
        const c = s.cornered[due.h];
        if (!c.omen && this.sealOmen(due.h, 0)) c.omen = s.day;
        this.breakSeal(due.seal, due.h);
        if (s.calamity) return;
      }
      this.salvationEnding(key);
      return;
    }
    s.pendingReports.push({ special: 'savior', calamity: key });
  },

  // ───────── 세계 2: 봉인·재해·패권 반란 (migration.md §5 Seals, M4; docs/plans/2026-12-01_jarls_and_hegemon_rebellion.md) ─────────
  // 세계 1 에는 WORLD.seals 가 없어 아래는 하나도 돌지 않는다 (난수도 뽑지 않는다)
  sealWorld() { return !!WORLD.seals; },
  sealsOf(f) { return (WORLD.seals || []).filter((x) => x.keepers.includes(f)); },
  sealByKey(k) { return (WORLD.seals || []).find((x) => x.key === k); },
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
    if (this.rebelSeal(seal, f)) return !s.calamity;
    if (s.seals && s.seals[seal.key]) return false;
    return seal.grade === 'great' ? !s.calamity && !s.calamityDefeated : !s.calamity && !s.scourge;
  },
  // 패권 f 의 반란이 그 큰 봉인을 깰 수 있는가: 반란이 진행 중이거나 패권을 무너뜨리며 끝났고 ('won'), 그 봉인에서 재앙이 아직 깨어난 적이 없다
  rebelSeal(seal, f) {
    const s = this.state, RR = WORLD.rules && WORLD.rules.rebellion;
    const rb = f && RR && RR.sealBreak && (s.rebellions || {})[f];
    if (!rb || (rb.end && rb.end !== 'won') || seal.grade !== 'great' || !seal.keepers.includes(f)) return false;
    const st = (s.seals || {})[seal.key];
    return !(st && st.result === 'rise');
  },
  // 반란으로 미뤄 둔 봉인 깨짐: 반란에 몰린 패권(반란 진행 중 또는 'won')의 큰 봉인 가운데, 그날 다른 재앙이 깨어 있어 공명으로 그친 것
  // (rebelSeal — 그 봉인의 재앙이 아직 깨어난 적이 없다). 지금 재앙이 사라지면 깨진다 → [{ h, seal }] (반란 순서, rebellionDaily 와 같게)
  deferredSealBreaks() {
    const s = this.state;
    if (!this.sealWorld()) return [];
    return Object.values(s.rebellions || {})
      .filter((rb) => (!rb.end || rb.end === 'won') && s.cornered && s.cornered[rb.hegemon] && s.cornered[rb.hegemon].done)
      .map((rb) => ({ h: rb.hegemon, seal: this.sealsOf(rb.hegemon).find((x) => x.grade === 'great') }))
      .filter((x) => x.seal && this.rebelSeal(x.seal, x.h));
  },
  sealWorldDaily() {
    if (this.endingDaily()) return;
    this.rebellionDaily();
    this.scourgeDaily();
    this.cornerDaily();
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
      if (dead || c.q >= C.quarterDays || (capLost && n <= start * C.capitalLostShare) || rebelCap) {
        c.done = s.day; c.how = dead ? 'destroyed' : c.q >= C.quarterDays ? 'quarter' : capLost && n <= start * C.capitalLostShare ? 'capital' : 'rebels';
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
    const s = this.state;
    s.seals = s.seals || {};
    const had = s.seals[seal.key];
    if (this.sealCanBreak(seal, by)) {
      const rebel = this.rebelSeal(seal, by);
      s.seals[seal.key] = { day: s.day, by, result: seal.grade === 'great' ? 'rise' : 'scourge' };
      if (rebel) { s.seals[seal.key].rebel = true; if (had) s.seals[seal.key].was = had.result; }
      if (seal.grade === 'great') this.riseCalamity(seal.holds, Math.random, { seal, by });
      else this.riseScourge(seal, by);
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
  // 봉인 공명: 지금 재앙 국력 +15% (몰림마다, 작은 봉인 포함). 천공 첨탑 한 줄 (lore/final/seals.md 「하늘의 문」 — 공개 범위)
  resonate(seal, gate) {
    const s = this.state;
    s.resonance = (s.resonance || 0) + 1;
    const F = FACTIONS[s.calamity];
    const text = `${gate ? gate.resonance : `${seal.name}${josa(seal.name, '이', '가')} 흔들리자`} ${F.name}의 기세가 한층 거세졌습니다. 그 밤, 대성당 천공 첨탑의 벽이 종이 울리기 직전의 쇠처럼 낮게 떨렸다고 합니다. 그곳에는 종이 없는데도.`;
    this.log(`봉인 공명: ${F.name} 국력 +${Math.round(WORLD.rules.calamity.resonanceMul * 100)}% (${s.resonance}번째)`, 'world');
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
    s.scourge = { key, seal: seal.key, day: s.day, by, origin };
    spawn.forEach((p) => {
      const from = this.owner(p);
      origin[p] = from;
      this.setOwner(p, key);
      s.provinces[p].control = SR.control;
      if (FACTION_KEYS.includes(from) && !this.provincesOf(from).length) this.destroyFaction(from, key);
    });
    (s.scourgeLog = s.scourgeLog || []).push({ key, day: s.day, by });
    this.scourgeWars();
    this.log(`☠ 재해: ${F.name} — ${F.leader}${josa(F.leader, '이', '가')} 「${PROVINCES[seal.site].name}」에서 일어났습니다.`, 'world');
    s.pendingReports.push({ special: 'notice', enemy: F.leader, title: `재해: ${F.name}`, lines: [[null, F.rise]],
      foot: `재해는 대륙을 끝내지는 않지만, ${F.leader}${josa(F.leader, '을', '를')} 쓰러뜨리기 전까지 그 땅을 놓지 않습니다. 의뢰 목록에 토벌 의뢰가 올라옵니다. 맞닿은 세력들이 재해와 싸웁니다.` });
  },
  // 재해와 맞닿은 살아 있는 세력은 모두 재해와 싸운다 (재해가 땅을 넓히면 새 이웃도)
  scourgeWars() {
    const s = this.state, key = s.scourge.key, nb = new Set();
    this.provincesOf(key).forEach((p) => ADJACENCY[p].forEach((q) => { const o = this.owner(q); if (FACTION_KEYS.includes(o) && !this.isDestroyed(o)) nb.add(o); }));
    nb.forEach((f) => { if (!this.atWar(key, f)) s.wars.push({ a: key, b: f, score: 0, weariness: 0, start: s.day, nextCampaign: s.day + rand(6, 10), scourge: true }); });
  },
  scourgeDaily() {
    const s = this.state;
    if (!s.scourge) return;
    if (!this.provincesOf(s.scourge.key).length) { this.endScourge('driven'); return; }
    this.scourgeWars();
    this.checkScourgeContract();
  },
  // 재해가 끝난다: how = 'slain' (길드가 우두머리를 쓰러뜨림) | 'driven' (세력들이 땅을 모두 되찾음). 땅은 원래 주인(없으면 가장 센 이웃)에게
  endScourge(how) {
    const s = this.state, sc = s.scourge;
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
    s.scourge = null;
    this.dropDeadTargets();
    const text = how === 'slain'
      ? `${F.leader}${josa(F.leader, '이', '가')} 쓰러지고 봉인이 다시 닫혔습니다. 재해가 휩쓸었던 땅이 원래 주인에게 돌아갑니다.`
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
    const c = this.makeContract({ province: site, issuer, target: key, type: 'hunt', enemy: F.leader, title: `재해 토벌 — ${F.leader}`, level, size: 4, noDeadline: true });
    c.scourge = key;
    c.req = Math.round(c.req * 1.3);
    c.reward = Math.round(c.reward * 4);
    c.rep *= 3;
    c.expires = STORY_EXPIRES;
    s.contracts.unshift(c);
  },
  // 별의 서고 (지키는 세력 없음): 「몰림」으로는 깨지지 않고 악의 길에서 플레이어가 고른 파괴 공작으로만 깨진다.
  // TODO(M9 악의 길): 그 파괴 공작 의뢰가 성공하면 this.sabotageSeal('starvault') — 재해가 없고 큰 재앙이 깨어 있지 않을 때 재해, 아니면 공명
  sabotageSeal(key) {
    const seal = this.sealByKey(key);
    if (!seal || seal.keepers.length || !this.sealWorld()) return false;
    this.breakSeal(seal, null);
    return true;
  },

  // ───────── 세계 2 패권 반란 (rules.rebellion, 주인 결정 2026-12-01) ─────────
  // s.rebellions[hegemon] = { hegemon, cult, day, cause, provinces, end, endDay, capDay, lastCap, cornered }, s.rebelPlan[hegemon] = { since, at }
  rebellionOf(cult) { return Object.values(this.state.rebellions || {}).find((rb) => rb.cult === cult && !rb.end) || null; },
  // 반란 중인 패권의 수도는 반군과 그 패권의 전쟁 상대에게 보호가 풀린다
  capitalOpenTo(p, attacker) {
    const rbs = this.state.rebellions;
    if (!rbs || !attacker) return false;
    const o = this.owner(p), rb = rbs[o];
    return !!rb && !rb.end && (attacker === rb.cult || this.atWar(attacker, o));
  },
  // 반란의 단 하나의 입구. cause: 'world' (세계 흐름) | 'guild' (악의 길 「봉기 지원」, M9). 패권마다 게임당 한 번. 반란 기록 또는 null
  // TODO(M9 악의 길): 타락 30 이상으로 추종 세력과 접촉한 길드의 「봉기 지원」 의뢰가 성공하면 this.triggerRebellion(h, 'guild', 임무 난수열)
  triggerRebellion(h, cause = 'world', r = Math.random) {
    const s = this.state, RR = WORLD.rules && WORLD.rules.rebellion;
    if (!RR || !RR.leaders[h] || !FACTION_KEYS.includes(h) || this.isDestroyed(h) || s.calamity) return null;
    s.rebellions = s.rebellions || {};
    if (s.rebellions[h]) return null;
    const cult = RR.leaders[h], cap = CAPITALS[h];
    if (this.owner(cap) !== h) return null;
    const cand = ADJACENCY[cap].filter((q) => this.owner(q) === h);
    if (!cand.length) return null;
    const n = Math.min(cand.length, randBy(r, RR.provinces[0], RR.provinces[1]));
    const picks = [];
    while (picks.length < n) { const q = cand[Math.floor(r() * cand.length)]; if (!picks.includes(q)) picks.push(q); }
    // 반군의 세: 봉기한 날 패권 국력의 power 몫 (rules.rebellion.power) — 땅이 적어도 수도를 칠 수 있는 무리
    s.factions[cult] = { standing: 0, mod: Math.round(this.strength(h) * RR.power) };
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
      let to = join ? s.calamity : alive ? h : null;
      if (!to) {
        const near = ADJACENCY[p].map((q) => this.owner(q)).filter((o) => FACTION_KEYS.includes(o) && !this.isDestroyed(o));
        to = near.length ? near.sort((a, b) => this.strength(b) - this.strength(a))[0] : 'locals';
      }
      this.setOwner(p, to);
      s.provinces[p].control = join ? 60 : RR.returnControl;
      if (join) s.calamityOrigin[p] = alive ? h : 'locals';
    });
    if (how === 'suppressed') rb.provinces.forEach((p) => { if (this.owner(p) === h) s.provinces[p].control = RR.returnControl; });
    s.wars = s.wars.filter((w) => !(w.rebel && (w.a === cult || w.b === cult)));
    this.dropDeadTargets();
    const text = {
      suppressed: `${H.name}${josa(H.name, '이', '가')} ${C.name} 반군을 진압했습니다. 반군이 쥐었던 땅이 다시 ${H.short}의 깃발 아래로 돌아갔지만, 민심은 아직 흉흉합니다.`,
      dispersed: `${C.name} 반군이 끝내 수도에 이르지 못하고 흩어졌습니다. 그들이 쥐었던 땅은 ${H.name}에게 돌아갔지만, 민심은 아직 흉흉합니다.`,
      joined: `${C.name} 반군이 ${FACTIONS[s.calamity] ? FACTIONS[s.calamity].name : '재앙'}의 깃발 아래로 들어갔습니다. 그들이 기다리던 날이 온 것입니다.`
        + (heldCap ? ` ${PROVINCES[CAPITALS[h]].name}도 그 깃발 아래 놓였습니다.` : '')
        + (others && alive ? ` 반군 편에 섰던 다른 영지 ${others}곳은 다시 ${H.short}의 깃발을 올렸습니다.` : ''),
      won: `${H.name}${josa(H.name, '이', '가')} 무너지자 ${C.name} 반군도 구심점을 잃고 흩어졌습니다.`,
    }[how];
    this.log(`⚑ ${text}`, 'world');
    s.pendingReports.push({ special: 'news', title: { suppressed: '반란 진압', dispersed: '반군 해산', joined: '반군 합류', won: '반군 해산' }[how], factions: [cult, h], text });
  },

  // ───────── 세계 2 엔딩: 제패 · 전면전 · 어둠 · 구원 (migration.md §5 Conquest and total war, M5; world_v2.md §6·§9) ─────────
  // 세계 1 에는 WORLD.endings 가 없어 아래는 돌지 않는다 (난수도 뽑지 않는다). 글은 world_v2.json endings[].screen · totalWar.news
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
  // TODO(M9 악의 길): 서약 뒤 재앙 전이면 어느 세력이든 적대 (서약이 드러나 전면전)
  guildHostile(f) {
    const s = this.state;
    return this.standing(f) <= WORLD.rules.conquest.hostileAt || !!(s.traitor && s.traitor[f]);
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
    const text = this.fillText(N.text || N.lines.join(' '), vars);
    this.log(`⚔ ${N.title}: ${text}`, 'world');
    s.pendingReports.push({ special: 'news', title: N.title, factions: [tw.f], text: N.foot ? `${text} ${this.fillText(N.foot, vars)}` : text });
  },
  // 하루 한 번 (sealWorldDaily 맨 앞): 전면전의 결판, 그다음 제패 판정. 게임이 끝났으면 true
  endingDaily() {
    const s = this.state, C = WORLD.rules.conquest;
    if (s.over || !C || !WORLD.endings) return !!s.over;
    const tw = s.totalWar;
    if (tw && !tw.end) {
      if (s.calamity) return false;   // 재앙과 싸우는 동안 전면전은 멈춰 있다 (riseCalamity)
      if (tw.paused) this.resumeTotalWar(tw);
      if (!tw.end) return this.totalWarCheck(tw);
    }
    if (s.calamity) return false;   // 재앙이 깨어 있으면 세력끼리 싸우지 않으므로 제패는 보지 않는다
    let top = null, n = 0;
    this.aliveFactions().forEach((f) => { const k = this.provincesOf(f).length; if (k > n) { n = k; top = f; } });
    if (!top || n < C.at) return false;
    if (this.guildHostile(top)) { this.startTotalWar(top); return false; }
    this.endGame('conquest', { f: top, tier: this.standingTier(top), vars: { f: FACTIONS[top].name, n } });
    return true;
  },
  startTotalWar(f) {
    const s = this.state, C = WORLD.rules.conquest;
    const tw = { f, day: s.day, start: this.provincesOf(f).length, home: homeProvince(), exile: null, paused: null, end: null };
    s.totalWar = tw;
    (s.totalWars = s.totalWars || []).push(tw);
    s.recruits = s.recruits.filter((r) => r.elite !== f);   // 모집소에 와 있던 그 세력 정예도 돌아간다 (Q44)
    const allies = this.aliveFactions().filter((g) => g !== f && this.provincesOf(g).length);
    // 반패권 연합: 연합 안의 전쟁은 멈추고 (재앙 대동맹과 같은 틀) 서로 관계 +30. 반란·재해와의 싸움은 그대로
    s.wars = s.wars.filter((w) => w.rebel || w.scourge || w.calamity || !(allies.includes(w.a) && allies.includes(w.b)));
    allies.forEach((a) => allies.forEach((b) => {
      if (a < b) { s.relations[relKey(a, b)] = Math.max(this.relation(a, b), -30); this.changeRelation(a, b, C.allianceRelations); }
    }));
    // 모두 그 세력과 전쟁 (상한 무시, 강화 없음 — w.total)
    allies.forEach((g) => {
      const w = this.war(g, f);
      if (w) w.total = true;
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
    closed.forEach((p) => { delete s.branches[p]; });
    tw.branches = closed.length;
    this.totalWarNews('start', tw);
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
    this.totalWarNews('resume', tw);
  },
  // 전면전의 결판: 그 세력의 수도가 떨어지면 「해방」, 그 세력이 영지 60% 이상이거나 길드 본거지를 쥐면 「패권의 시대」 (패배)
  // (수호 세력이어도 수도 함락은 곧 엔딩이므로 봉인 판정을 하지 않는다 — 악의 길의 갈래는 M9)
  totalWarCheck(tw) {
    const s = this.state, f = tw.f, F = FACTIONS[f];
    const end = (how) => { tw.end = how; tw.endDay = s.day; };
    if (this.isDestroyed(f) || this.owner(CAPITALS[f]) !== f) {
      end('liberation');
      const by = this.owner(CAPITALS[f]);
      this.endGame('liberation', { f, cause: tw.guildTook ? 'guild' : 'other', vars: { f: F.name, cap: PROVINCES[CAPITALS[f]].name, by: FACTIONS[by].name } });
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
    const S = WORLD.endings && WORLD.endings[r.key];
    if (!S) return { title: r.key, banner: r.key, lines: [], foot: '', good: false, cont: false };
    const vars = { ...r.vars, guild: this.state.guildName };
    if (S.causes && r.cause) vars.cause = this.fillText(S.causes[r.cause], vars);
    const br = S.branches && r.f ? S.branches[r.f] : null;
    const lines = S.lines.map((l) => this.fillText(l, vars));
    if (br) lines.push(this.fillText(br.line, vars));
    if (S.standing && r.tier && S.standing[r.tier]) lines.push(this.fillText(S.standing[r.tier], vars));
    return { title: br ? `${S.title} — ${br.name}` : S.title, banner: S.banner, lines, foot: S.foot ? this.fillText(S.foot, vars) : '',
      good: !['darkness', 'hegemony'].includes(r.key), cont: false };
  },

  // ───────── 매일: 전선 압박, 결전 생성·자동 결판 ─────────
  worldDaily() {
    const s = this.state;
    // 전쟁 중이 아닌 지방은 장악도가 조금씩 회복된다
    PROVINCE_KEYS.forEach((p) => {
      const o = this.owner(p);
      if (!this.warsOf(o).length && s.provinces[p].control < 70) s.provinces[p].control += 1;
    });
    const T = WORLD.tuning;
    const press = (att, def, w) => {
      const fronts = this.reachable(att, def);
      if (!fronts.length) return;
      const p = this.pressTarget(att, w, fronts);
      const ratio = this.strength(att) / this.strength(def);
      const hit = -rand(1, 3) * clamp(ratio, 0.5, 2) * T.pressMul;
      if (this.isGuardedCapital(p, att)) this.changeControl(p, -rand(0, 2), null); // 패권국 수도는 일상 압박으로 함락되지 않음
      else if (this.isCapital(p)) this.changeControl(p, hit * 0.6, att);       // 약소국의 수도는 끈질기게 버티지만 결국 무너진다
      else this.changeControl(p, hit, att);
      if (w) w.score += att === w.a ? 1 : -1;
    };
    s.wars.forEach((w) => {
      w.weariness += 0.7;
      if (w.calamity || w.scourge) {
        // 동맹 세력의 반격 (재앙·재해의 공세는 아래에서 하루 한 번)
        const ally = w.b;
        if (Math.random() < 0.3) press(ally, w.a, w);
      } else if (w.total) {
        // 세계 2 전면전: 재앙 대동맹과 같은 틀 — 반패권 연합 세력의 반격 (제패한 세력의 공세는 아래에서 하루 한 번)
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
      if (Math.abs(w.score) >= 100 && !w.calamity && !w.rebel && !w.scourge && !w.total) this.endWar(w.a, w.b);
    });
    // 재앙은 날마다 세를 불리고, 하루에 한 곳을 덮친다
    if (s.calamity) {
      s.factions[s.calamity].mod += 0.3;
      // 세계 2: 재앙이 쥔 영지 spreadPer 곳마다 하루 한 번 더 덮친다 (migration.md §4.4)
      const extra = this.sealWorld() ? Math.floor(this.provincesOf(s.calamity).length / WORLD.rules.calamity.spreadPer) : 0;
      for (let i = 0; i <= extra; i++) {
        const victims = this.warsOf(s.calamity).filter((f) => this.reachable(s.calamity, f).length);
        if (victims.length && Math.random() < 0.85) {
          const v = pick(victims); // 덮칠 세력을 한 번만 뽑아 지방 압박과 전황 점수에 같이 쓴다
          press(s.calamity, v, this.war(s.calamity, v));
        }
      }
      if (this.provincesOf(s.calamity).length >= this.darknessAt() && !s.over) {
        if (WORLD.endings) {
          const C = FACTIONS[s.calamity];
          this.endGame('darkness', { cal: s.calamity, vars: { cal: C.name, leader: C.leader, n: this.provincesOf(s.calamity).length } });
        } else {
          s.over = 'darkness';
          s.pendingReports.push({ special: 'darkness' });
        }
      }
    }
    // 세계 2 전면전: 제패한 세력은 하루 한 번 연합 세력 하나를 덮친다 (재앙의 공세와 같은 틀, 전쟁마다 누르지 않는다)
    const tw = s.totalWar;
    if (tw && !tw.end && !tw.paused) {
      const victims = this.warsOf(tw.f).filter((g) => (this.war(tw.f, g) || {}).total && this.reachable(tw.f, g).length);
      if (victims.length && Math.random() < 0.85) { const v = pick(victims); press(tw.f, v, this.war(tw.f, v)); }
    }
    // 세계 2 반군: 전쟁마다의 압박과 별도로 날마다 패권 수도 쪽을 한 번 더 누른다 (봉기는 쉬지 않는다, rules.rebellion.press)
    Object.values(s.rebellions || {}).forEach((rb) => {
      if (!rb.end && Math.random() < WORLD.rules.rebellion.press) press(rb.cult, rb.hegemon, this.war(rb.cult, rb.hegemon));
    });
    // 세계 2 재해: 영지 rules.scourge.max 곳까지만, 하루 한 번 맞닿은 세력을 덮친다 (반 확률)
    if (s.scourge && this.provincesOf(s.scourge.key).length < WORLD.rules.scourge.max) {
      const k = s.scourge.key, victims = this.warsOf(k).filter((f) => this.reachable(k, f).length);
      if (victims.length && Math.random() < 0.5) { const v = pick(victims); press(k, v, this.war(k, v)); }
    }
    // 아무도 맡지 않은 결전은 국력대로 결판
    const seen = new Set();
    s.contracts.filter((c) => c.campaign && c.expires < s.day).forEach((c) => {
      if (seen.has(c.campaign.id)) return;
      seen.add(c.campaign.id);
      this.autoResolveCampaign(c.campaign, c.province);
    });
    s.contracts = s.contracts.filter((c) => !(c.campaign && c.expires < s.day));
    if (this.sealWorld()) this.sealWorldDaily();
  },

  autoResolveCampaign(cp, p) {
    const att = cp.attacker, def = cp.defender;
    if (!this.atWar(att, def)) return;
    const sa = this.strength(att), sb = this.strength(def);
    if (Math.random() < sa / (sa + sb)) {
      // 수도는 길드가 개입하지 않은 결전으로는 함락되지 않는다 (포위만 된다)
      if (this.owner(p) === def && this.isGuardedCapital(p, att)) { this.changeControl(p, -30); this.log(`「${PROVINCES[p].name}」 결전: ${FACTIONS[att].name}${josa(FACTIONS[att].name, '이', '가')} 수도를 포위했지만 함락시키지 못했습니다.`, 'world'); return; }
      // 길드가 빠진 결전은 결정타가 되지 못한다: 장악도를 크게 깎을 뿐
      this.log(`「${PROVINCES[p].name}」 결전: ${FACTIONS[att].name}의 승리 (길드는 참전하지 않았습니다)`, 'world');
      if (this.owner(p) === def) this.changeControl(p, this.isCapital(p) ? -20 : -35, att);
      // 세계 2: 수도가 아닌 영지는 결전 뒤 장악도가 campaignFlipAt 이하면 넘어간다 (작은 영지는 한 번의 결전이 판가름)
      const flipAt = WORLD.tuning.campaignFlipAt;
      if (flipAt && this.owner(p) === def && !this.isCapital(p) && this.state.provinces[p].control <= flipAt) this.transferProvince(p, att);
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
    const regular = () => s.wars.filter((w) => !w.rebel && !w.scourge).length; // 반란·재해와의 싸움은 전쟁 상한에 세지 않는다 (세계 2)
    shuffle(decl).forEach(([a, b]) => {
      if (regular() >= cap.warCap || this.atWar(a, b) || !this.provincesOf(a).length || !this.provincesOf(b).length) return;
      if (this.warsOf(a).length >= cap.warCapPer) return;
      const d = this.doctrine(a);
      const t = d.targets[b] || 1;
      const threshold = d.warAt + (d.targets[b] ? 10 : -15); // 주적이 아니면 웬만해선 먼저 치지 않는다
      if (this.relation(a, b) > threshold || !this.reachable(a, b).length) return;
      if (Math.random() < clamp(0.08 * d.aggression * t, 0, 0.6)) this.startWar(a, b);
    });
    // 강화: 두 세력의 강화 성향 평균. 공세 측이 크게 이기고 있으면 버틴다
    s.wars.slice().forEach((w) => {
      if (w.calamity || w.rebel || w.scourge || w.total) return;
      const need = (this.doctrine(w.a).peaceAt + this.doctrine(w.b).peaceAt) / 2;
      const aggressorWinning = w.score > 40 && this.doctrine(w.a).aggression >= 1.2;
      if (w.weariness >= need && !aggressorWinning && Math.random() < 0.3) this.endWar(w.a, w.b);
    });
    // 국경 분쟁: 맞닿은 두 세력 사이에 사건이 터진다
    if (Math.random() < 0.5) {
      const pairs = [];
      if (!s.calamity && !this.totalWarActive()) alive.forEach((a) => alive.forEach((b) => { if (a < b && !this.atWar(a, b) && this.frontOf(a, b).length) pairs.push([a, b]); }));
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
  },

  // 적대 세력의 보복
  retaliate(f) {
    const s = this.state;
    if (Math.random() < 0.5 && s.gold > 0) {
      const v = Math.min(s.gold, 40 + this.rankIndex() * 30);
      s.gold -= v;
      this.log(`${FACTIONS[f].name}의 첩자들이 길드 금고를 털어 갔습니다! (금화 -${v})`, 'bad');
    } else {
      const idle = s.mercs.filter((m) => m.status === 'idle');
      if (!idle.length) return;
      const m = pick(idle);
      m.status = 'injured'; m.injury = rand(2, 4);
      this.log(`${FACTIONS[f].name}의 자객이 ${m.name}${josa(m.name, '을', '를')} 습격했습니다! (부상 ${m.injury}일)`, 'bad');
    }
  },

  // ───────── 길드 지부 ─────────
  branchCost(p) { return 180 + PROVINCES[p].tier * 140; },
  canBranch(p) {
    const o = this.owner(p);
    return this.provinceOpen(p) && p !== homeProvince() && !this.state.branches[p] && (FACTIONS[o].neutral || this.standing(o) >= 0) && !this.totalWarFoe(o);
  },
  buildBranch(p) {
    const s = this.state;
    if (!this.canBranch(p)) return this.toast('이 지방에는 지부를 세울 수 없습니다. (소유 세력 평판 0 이상 필요)');
    const cost = this.branchCost(p);
    if (s.gold < cost) return this.toast('금화가 부족합니다.');
    s.gold -= cost;
    s.branches[p] = true;
    this.log(`「${PROVINCES[p].name}」에 길드 지부를 열었습니다! 이 지방 의뢰가 늘고 이동이 빨라집니다. (-${cost} 금화)`, 'good');
    this.saveManagement();
  },
});
