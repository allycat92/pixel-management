// 의뢰: 생성, 파견, 판정, 세력 영향, 대규모 결전, 특별 용병 이야기, 보스
'use strict';

// 직속 1·2·3부대 순서. 자동 전술, 부대당 5명 기준 (docs/reviews/raid_levels.md).
const RAID_LEVELS = {
  '숲 트롤': [16, 12],
  '전갈 거인': [20, 12],
  '설인': [16, 12],
  '서리 트롤': [16, 12],
  '리치의 망령': [20, 12],
  '와이번': [16, 12],
  '황야의 송곳니': [20, 12],
  '해안 집게거인': [16, 12],
  '천둥발굽 베헤모스': [40, 24, 20],
  '가시왕 모르단': [58, 32, 24],
  '검은 늪의 히드라': [44, 24, 20],
  '모래잠복자 카르둠': [40, 20, 16],
  '빙관의 거신': [40, 24, 20],
  '잿불룡 발카르': [40, 24, 24],
  '황혼의 심판자': [28, 24, 20],
  '심해군주 네레이': [24, 24, 20],
  '녹각왕 에르딘': [null, null, 48],
  '황금갑충 케프라': [null, null, 44],
  '설야의 파수꾼': [null, null, 44],
  '심연아귀 루멘': [null, null, 44],
  '화산군주 라가르': [null, null, 58],
  '흉몽나방 베스페라': [null, null, 56],
  '폭풍조 아르켄': [null, null, 56],
  '일식룡 모르바': [null, null, 56],
};

// 보급 차단·증원 저지 성공 후 일반 단원 기준 레벨. docs/reviews/siege_levels.md 참조.
const SIEGE_LEVELS = {
  nfort: { two: 28, three: 24 },
  inquisition: { two: 32, three: 24 },
  burning: { two: 28, three: 24 },
  rockfort: { two: 32, three: 24 },
  skad: { two: 56, three: 44 },
  valen: { two: 56, three: 44 },
  silverwood: { two: null, three: 48 },
  royal: { two: null, three: 48 },
  blackwater: { two: 52, three: 40 },
  sanctum: { two: null, three: 52 },
  redsand: { two: 52, three: 40 },
  port: { two: null, three: 48 },
  khanate: { two: 56, three: 44 },
  redsail: { two: 56, three: 44 },
};

// 지방 등급별 의뢰 난이도 범위
const TIER_LEVELS = [[1, 3], [2, 5], [3, 6], [4, 8], [5, 9], [7, 10]];
const LATE_MAX_LEVEL = 14;
// D39: 일반 의뢰 제목의 시설 말 → 장소 끝말이 이 가운데 하나면 시설 말을 뺀다 (Game.contractTitle ②). 「발렌 성 요새 공략」 → 「발렌 성 공략」
const CONTRACT_SAME_FAC = { 요새: ['요새', '성채', '산채', '성', '기지', '진지'], 성채: ['요새', '성채', '산채', '성', '기지', '진지'], 감옥: ['감옥'], 성벽: ['성벽'] };
// 권장 인원: 용병단 하나가 5명(대장 + 부관 + 대원 3)이므로 일반 의뢰는 3~5명 (companySize() 를 따른다 — Game.contractSizeGrow),
// 결전은 용병단 수 × 4 + 1, 최종 결전은 3개 용병단 거의 만원 (5인 용병대 전에는 2~4명 · × 3 + 1 · 11)
const FINAL_SIZE = 14;
const KINGS_SIZE = 20;   // 최종 결전 사천왕 (paceRule 4): 4 × 5 를 다 채운 것이 기준 (시안 §4.1)
// 후원 작전 (Game.sponsorOperation): 비용 = 그 카드가 원래 줄 보상 × 1.5, 게시판에 7일, 같은 의뢰 세력은 7일에 한 번,
// 지방 2개 이하 세력은 상대로 삼지 않는다, 재앙을 친 작전에 이기면 재앙 국력 -8 (최종 결전이 그만큼 쉬워진다). 목록은 8줄까지, 난이도는 우세·백중·열세
const SPONSOR_OPEN_DAY = 150;
const SPONSOR_FEE = 1.5, SPONSOR_DAYS = 7, SPONSOR_COOLDOWN = 7, SPONSOR_SAFE_PROVINCES = 2, SPONSOR_CAL_MOD = -8, SPONSOR_ROWS = 8;
const SPONSOR_BANDS = [3, 2, 1];
const SPONSOR_ROLL_BANDS = [0.3, 0.5, 0.75];
// 전면전 공략 보장 (Game.twCapitalCheck, 주인 결정 2026-12-10): 선포한 날부터 first 일 뒤 첫 카드, 카드가 내려간 뒤 cooldown 일 뒤 다시 (보수·★은 보통 결전 카드 그대로)
const TW_CAP = { first: 0, cooldown: 3 };
// 후반 보수 시범 (GPT D3 경제 시범안, 2026-12-02): 전투 모드만, from 일부터 일반 의뢰(게시판)·결전의 금화 × mul — 게시할 때 굳힌다 (카드에 보이는 값이 곧 받는 값).
// 명성·급료·대여료·이야기/대장 이야기/보스/최종 결전·명소·속삭임·재해 토벌·구호·후원 작전 비용은 그대로, 굴림 모드는 그대로. P3 뒤 다시 잰다
const LATE_PAY = { from: 60, mul: 0.95, battleOnly: true };

// 의뢰 결과가 세계에 주는 영향 (평판, 장악도, 전쟁 판세)
const CONTRACT_EFFECTS = {
  monster:    { win: { issuer: 1 }, lose: { issuer: -2 } },
  raid:       { win: { issuer: 6, target: -8, control: -12, score: 8 }, lose: { issuer: -3 } },
  siege:      { win: { issuer: 10, target: -15, control: -35, score: 12 }, lose: { issuer: -5, target: 2 } },
  sabotage:   { win: { issuer: 7, target: -3, control: -6, mod: -10 }, lose: { issuer: -3, target: -15 } },
  rescue:     { win: { issuer: 8, target: -6, control: -4 }, lose: { issuer: -3, target: -4 } },
  counterspy: { win: { issuer: 5, target: -5, mod: -4 }, lose: { issuer: -2 } },
  warDefense: { win: { issuer: 7, target: -6, control: 20, score: 6 }, lose: { issuer: -4, control: -12, score: -4 } },
  envoy:      { win: { issuer: 6, target: 6, relation: 15, weariness: 25 }, lose: { issuer: -3 } },
  battle:     { win: { issuer: 18, target: -22, score: 30 }, lose: { issuer: -10, target: 3, score: -20 } },
};

// 본거지에서 지방까지 거리(인접 단계): HOPS 는 js/world.js installWorld 가 WORLD.home 에서 채운다

Object.assign(Game, {
  // 재앙이 대두한 뒤에는 의뢰 난이도 상한이 열린다 (★10 → ★14)
  lateGame() { return !!(this.state.calamity || this.state.calamityDefeated); },
  maxContractLevel() { return this.lateGame() ? LATE_MAX_LEVEL : 10; },

  contractLevel(p, bonus = 0) {
    // 전투 모드: 길드 전력에 맞춰 쉬운 것부터 벅찬 것까지 (js/muster.js battleLevel). 용병단이 없으면 아래 옛 규칙
    const bl = this.battleMode && this.battleMode() ? this.battleLevel(p, bonus) : null;
    if (bl) return bl;
    const r = this.rankIndex(), late = this.lateGame();
    const [lo0, hi0] = TIER_LEVELS[PROVINCES[p].tier];
    const hi = late ? Math.min(hi0 + 4, r + 6) : Math.min(hi0, r + 2);
    const lo = Math.min(Math.max(lo0 + (late ? 2 : 0), r), hi);
    return clamp(rand(lo, hi) + bonus + (Math.random() < 0.15 ? 1 : 0), 1, this.maxContractLevel());
  },

  // 명소의 길 혜택 (rules.travel 「- 길 랜드마크」: 왕의 다리·조선소·긴배 선착장 등, 우호 45+)
  travelDays(p) { return Math.max(1, rand(1, 2) + Math.max(0, (HOPS[p] ?? 2) - 1) - (this.state.branches[p] ? 1 : 0) - this.lmTravel(p)); },

  monsterEnemy(type, p, level) {
    const pack=this.yearTurns&&this.state.ledger?.worldBook?.packs[p];
    if(type==='hunt'&&pack?.count>=7)return pack.name;
    if (type === 'magic') return MAGIC_ENEMIES[clamp(Math.floor((level - 1) / 2.5), 0, MAGIC_ENEMIES.length - 1)];
    if (type === 'explore' && Math.random() < 0.12) return '미믹';
    return pick(TERRAIN[PROVINCES[p].terrain].enemies);
  },

  // 의뢰를 줄 수 있는 세력인가 (평판 -40 이하면 거래 끊김)
  // 길드 명성이 높으면 다소 껄끄러운 세력도 일을 맡긴다
  willHire(f) {
    if (!f || FACTIONS[f].neutral) return true;
    if (this.isCalamity(f) || this.isDestroyed(f) || FACTIONS[f].rebel) return false; // 재앙·반군은 용병을 고용하지 않는다
    if (this.totalWarFoe(f)) return false; // 전면전: 길드에 선전포고한 세력 (멈춘 동안도)
    return this.standing(f) + this.rankIndex() * 4 > -40;
  },

  // 의뢰가 열릴 지방 고르기
  pickProvince() {
    const s = this.state, r = this.rankIndex();
    // BOSS_RULES.fallen: 주인 잃은 땅(멸망·재앙·반군)도 주민 의뢰로 오른다 — 무게 × fallen
    const fallenW = BOSS_RULES.on && BOSS_RULES.fallen > 0 ? BOSS_RULES.fallen : 0;
    const list = PROVINCE_KEYS.filter((p) => this.provinceOpen(p) && (this.willHire(this.owner(p)) || (fallenW && this.fallenLand(p))));
    if (!list.length) return homeProvince(); // 열린 곳이 없으면 길드 본거지 (총력전 망명 중이면 옮겨 간 본거지 — 적지에 의뢰를 내지 않는다)
    const w = list.map((p) => {
      const [lo, hi] = TIER_LEVELS[PROVINCES[p].tier];
      const base = 1 + (p === homeProvince() ? 1 : 0) + (s.branches[p] ? 2 : 0) + (r + 1 >= lo && r + 1 <= hi ? 1.5 : 0)
        + (this.warsOf(this.owner(p)).length ? 1 : 0);
      return this.willHire(this.owner(p)) ? base : base * fallenW;
    });
    let x = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < list.length; i++) { x -= w[i]; if (x <= 0) return list[i]; }
    return list[0];
  },

  // 전투 모드의 중반 보상 곡선 (주인 결정 5): BM_MID_DAYS [a, b, c, d] — a 일까지 0, b 일까지 0 → 1 로 오르고, c 일까지 1, d 일에 다시 0.
  // 의뢰가 만들어지는 날로 정한다 (게시판에 오른 보상은 그 뒤로 바뀌지 않는다). 'roll' 모드에서는 부르지 않는다
  midBoost(day) {
    const [a, b, c, d] = Stats.KN.BM_MID_DAYS;
    if (day <= a || day >= d) return 0;
    return day < b ? (day - a) / (b - a) : day <= c ? 1 : (d - day) / (d - c);
  },

  // D39: 일반 의뢰 제목 틀 채우기 (docs/agents/reports/data/D39-place-name-templates.md). 이름(L19 승인 장소·세력·괴물)은 그대로 두고 틀만 다듬는다.
  // 난수를 쓰지 않는다 (틀·장소는 부르는 쪽이 골라 넘긴다).
  //  ① {pOf}·{tOf}·{eOf}: 이름 + 「의」. 이름에 이미 관형격 「…의 …」가 있으면 「의」 없이 띄어 쓴다 (「숲의 성소의 유적 탐사」 → 「숲의 성소 유적 탐사」).
  //     「부족 회의 바위」의 「회의」는 관형격이 아니다. {tGa}: 대상 약칭 + 이/가 (josa)
  //  ② 장소 끝말이 틀의 시설 말과 같은 갈래면(또는 같은 말이 장소 안에 있으면) 시설 말을 뺀다 (「바위 요새 요새 공략」 → 「바위 요새 공략」, 「지하 감옥 감옥 습격」 → 「지하 감옥 습격」).
  //     「… 야영지」 장소의 「{t} 야영지」는 「{t} 진영」으로 바꾼다 (떨어져 있어도 같은 말이 두 번 들지 않게)
  //  ③ 장소에 대상 세력 약칭이 이미 들어 있으면 장소 뒤의 「{t} 」 꾸밈을 뺀다 (「엘프 등대에서 엘프 군량고 기습」 → 「엘프 등대에서 군량고 기습」).
  //     대상은 카드의 대상 칩이 보인다. 「(…{t} 거점)」처럼 괄호 안 · 장소 앞의 {t} 는 그대로
  contractTitle(tpl, place, enemy, target, issuer) {
    const of = (n) => (/(^|[^회])의 /.test(n) ? n : `${n}의`);
    const short = target ? FACTIONS[target].short : '';
    const last = place.split(' ').pop();
    // D39: ② 같은 시설 말이 장소 안 어디에 있어도 뺀다 (「요새 지하 기록고 요새 공략」 → 「요새 지하 기록고 공략」)
    tpl = tpl.replace(/\{p\} (요새|성채|감옥|성벽)/, (m, w) => ((CONTRACT_SAME_FAC[w] || [w]).includes(last) || place.split(' ').includes(w) ? '{p}' : m));
    // D39: ②' 장소가 「… 야영지」면 뒤의 「{t} 야영지」를 「{t} 진영」으로 (「설원 야영지 인근 왕국 야영지 기습」 → 「설원 야영지 인근 왕국 진영 기습」)
    if (last === '야영지') tpl = tpl.replace('{t} 야영지', '{t} 진영');
    if (short && place.includes(short)) tpl = tpl.replace(/(\{p\}[^{(]*) \{t\} /, '$1 ');
    return tpl
      .replace('{eOf}', of(enemy || '')).replace('{e}', enemy || '')
      .replace('{pOf}', of(place)).replace('{p}', place)
      .replace('{tOf}', of(short)).replace('{tGa}', target ? `${short}${josa(short, '이', '가')}` : '').replace('{tWith}', target ? josa(short, '과', '와') : '').replace('{t}', short)
      .replace('{i}', FACTIONS[issuer].short);
  },

  // ───────── 의뢰 만들기 ─────────
  // opts: { province, issuer, target, type, enemy, title, level, size, ... }
  makeContract(opts) {
    const s = this.state;
    const p = opts.province;
    const t = QUEST_TYPES[opts.type];
    const issuer = opts.issuer || this.owner(p);
    const target = opts.target || null;
    this._aim = null;
    const regional = !opts.level && this.yearTurns && this.battleMode() && ['siege','warDefense'].includes(opts.type)
      && target && this.atWar(issuer,target) && !this.isCalamity(issuer) && !this.isCalamity(target);
    const level = opts.level || (regional ? this.armySite(p).stars : this.contractLevel(p, this.isCalamity(target) ? 1 : 0)); // 재앙 토벌은 한 단계 더 험하다
    const aim = this._aim;   // 전투 모드: battleLevel 이 겨냥한 예상 단계 (게시판의 층 나누기)
    const enemy = t.cat === 'monster' ? (opts.enemy || this.monsterEnemy(opts.type, p, level))
      : this.isCalamity(target) ? (opts.enemy || pick(FACTIONS[target].monsters)) : (opts.enemy || null);
    // 기본 권장 인원은 4인 용병단 시절의 표 + (companySize() − 4). 요구 전투력과 명성 보너스는 그 표의 인원(reqSize)으로 센다 —
    // 적이 늘어난 몫은 적 무리 +1 (js/muster.js)이 맡으므로 요구 전투력(전투 모드의 적 배율 k)을 한 번 더 올리지 않는다 (5인 용병대 P1)
    const base = opts.size ? 0 : ({ monster: rand(2, 3), conflict: { raid: 3, siege: rand(3, 4), sabotage: 2, rescue: 3, warDefense: rand(3, 4), counterspy: 2 }[opts.type], diplomacy: 3 }[t.cat]) || 3;
    const size = opts.size || base + this.contractSizeGrow();
    const reqSize = opts.reqSize || (opts.size ? opts.size : base);
    const days = opts.days || this.travelDays(p) + (level > 5 ? 1 : 0);
    // D39: 틀 고르기 → 장소 고르기 (난수 두 번, 옛 줄과 같은 순서). 지정 제목(opts.title)이면 둘 다 굴리지 않는다 — 옛 줄과 같다
    const tpl = opts.title ? null : pick(t.titles), place = opts.title ? null : pick(PROVINCES[p].places);
    const title = opts.title || this.contractTitle(this.yearTurns && tpl === '{pOf} 유적 탐사' ? '{pOf} 유적 지도 작성' : tpl, place, enemy, target, issuer);
    // 권장 인원이 용병단 크기에 맞춰 줄었으므로(옛 4~6명 → 2~4명) 요구 전투력은 옛 인원 기준(×1.25)으로 매긴다
    const req = Math.round(24 * Math.pow(1.4, level - 1) * (0.9 + Math.random() * 0.2) * (0.8 + Math.min(reqSize * 1.25, 6) * 0.1));
    // 금화는 전쟁에서 나온다: 전쟁 의뢰 ×1.5, 평시 분쟁 ×0.7, 외교 ×0.6, 괴물·치안 ×0.3
    const war = t.cat === 'campaign' || (!!target && this.atWar(issuer, target));
    let catMul = war ? 1.5 : t.cat === 'conflict' ? 0.7 : t.cat === 'diplomacy' ? 0.6 : 0.3;
    // 보수 조정값 (WORLD.tuning, 값이 없으면 기본값): postCalamityPay 재앙 토벌 뒤 전쟁 아닌 의뢰, afterCalamityPay 재앙 토벌 뒤 모든 의뢰
    const T = WORLD.tuning;
    if (s.calamityDefeated && !war) catMul *= T.postCalamityPay ?? 1.8; // 재앙 이후 전후 복구 의뢰
    // CR: opts.noBranchPay — 소문 판의 영입 의뢰·「속삭임 끊기」는 지부 ×1.1 을 받지 않는다 (지부가 영입의 조건이 됨 — 보수를 올리지 않게)
    let mul = (1 + s.facilities.board * this.facT().board.pay) * (s.branches[p] && !opts.noBranchPay ? 1.1 : 1) * (s.bossDefeated[p] ? 1.1 : 1)
      * this.standingMul(issuer) * catMul * (FACTIONS[issuer].neutral ? 1 : this.doctrine(issuer).pay);
    if (s.calamityDefeated) mul *= T.afterCalamityPay;
    mul *= this.lmRewardMul(issuer, opts.type);   // 명소: 그 주인 세력의 그 종류 의뢰 보상 + (심문소·붉은 돛 항구)
    // 전투 모드: 60~120일 의뢰는 금화·명성을 조금 더 준다 (주인 결정 5, 59일까지와 121일부터는 그대로). 카드에 보이는 값이 곧 받는 값.
    // 마감이 없는 의뢰(이야기·대장 이야기·보스·최종 결전, opts.noDeadline)는 받지 않는다 — 창 안에서 만들어 두고 121일 뒤에 받아 가지 못하게
    const mid = s.resolve === 'battle' && !opts.noDeadline ? this.midBoost(s.day) : 0;
    if (mid) mul *= 1 + Stats.KN.BM_MID_PAY * mid;
    const c = {
      id: s.nextId++, type: opts.type, cat: t.cat, war, title, level, size, days, req, province: p, issuer, target, enemy,
      reward: Math.round((40 + level * 30 + level * level * 3) * (0.85 + Math.random() * 0.3) * (1 + days * 0.12) * mul),
      // 큰 의뢰 명성 보너스: 옛 기준(4명 이상)을 줄어든 권장 인원에 맞춰 3명 이상으로 — 이야기·보스·분쟁 의뢰는 예전처럼 받는다.
      // 외교 의뢰는 인원을 줄이지 않았으므로 예전처럼 없고, 괴물 의뢰(옛 2~4명 중 1/3만 받던 것)는 뺀다:
      // 3~4인 편제로 이미 등급이 빨리 오르므로(봇 S등급 79일 → 73일), 괴물 의뢰에 다시 주면 68일로 더 빨라진다.
      rep: Math.round((4 + level * 3 + (reqSize >= 3 && t.cat !== 'diplomacy' && t.cat !== 'monster' ? 2 : 0)) * (t.cat === 'monster' ? 1 : 1.2)
        * (mid ? 1 + this.midRep() * mid : 1) * this.repMul()),   // rule 8 판: 명성 × 0.5 (카드 값이 곧 받는 값)
      expires: s.day + rand(3, 6),
    };
    // 실패해서 잃는 명성은 덤을 뺀 명성으로 센다 (주인 결정 6: 무모를 포함해 패배의 값은 그대로). 덤은 이길 때만 붙는다.
    // rule 8 판의 명성 배율(Game.repMul)도 받는 쪽만 — 잃는 값은 배율 전 값으로 센다 (c.repMul 로 나눠 되돌린다)
    if (mid || this.repMul() !== 1) c.repMul = (mid ? 1 + this.midRep() * mid : 1) * this.repMul();
    // rule 8 판: 줄어든 카드 값을 c.repMul 로 나눠 되돌리면 반올림 때문에 원래 홀수를 잃는다(GPT D26 FIX 1, 7→4→8).
    // 배율 전 손실 기준(덤·배율 없는 옛 카드 값)과 그때의 카드 값을 따로 둔다 — 뒤에 붙는 ×2·×3 은 c.rep / repCard 로 따라간다
    if (this.repMul() !== 1) {
      c.repBase = Math.round((4 + level * 3 + (reqSize >= 3 && t.cat !== 'diplomacy' && t.cat !== 'monster' ? 2 : 0)) * (t.cat === 'monster' ? 1 : 1.2));
      c.repCard = c.rep;
    }
    // 전투 모드: 저장의 소금을 의뢰에 굳혀 둔다 (전투 시드·적 편성. 날마다 바뀌지 않고, 의뢰 번호로 미리 알 수 없다)
    if (s.resolve === 'battle' && s.salt) c.bseed = Stats.mix(s.salt, c.id, 0x5a17);
    if (s.resolve === 'battle' && aim != null) c.aim = aim;
    if (this.yearTurns && s.day>=6 && issuer==='locals' && this.localEventContract(c) && !opts.noDeadline) {
      const danger = this.localDanger(p);
      if (danger) {
        c.danger = danger;
        c.reward = Math.round(c.reward*(1+danger*0.08));
        c.req = Math.round(c.req*(1+danger*0.04));
      }
    }
    if(this.yearTurns && s.ledger?.chronicle && issuer==='locals' && !opts.noDeadline && this.rivalEligible(c)){
      const a=this.district(p);
      const rivals=s.rivalry.teams.filter(t=>t.offices?.includes(p) && t.specialty===c.type && !(t.pact>=s.day));
      const route=this.warMarket(p).route;
      const rate=Math.floor(a.trade*2*route/100)-a.damage*2-Math.min(10,rivals.length*5);
      if(rate){
        c.tradeRate=rate;c.reward=Math.round(c.reward*(1+rate/100));
        if(rivals.length)c.competition=rivals[0].name;
      }
    }
    if(this.yearTurns&&issuer==='locals'&&!opts.noDeadline&&!c.war&&!c.story&&!c.boss&&!c.campaign&&!c.final&&!c.capStory){
      const rate=this.regionalRate(p);
      if(rate){c.regionalRate=rate;c.reward=Math.round(c.reward*(1+rate/100));}
    }
    const deal=s.rivalry?.markets?.[c.type];
    if (this.yearTurns && deal?.until>=s.day && !opts.noDeadline && issuer==='locals' && this.rivalEligible(c)) {
      c.marketRate=deal.won?20:-20;
      c.reward=Math.round(c.reward*(1+c.marketRate/100));
    }
    if(this.yearTurns && s.calamity && c.target===s.calamity){
      c.crisisRate=20;
      c.reward=Math.round(c.reward*c.crisisRate/100);
    }
    return c;
  },

  // 세력 분쟁 의뢰 시도
  makeConflictContract(issuer) {
    const s = this.state;
    if (!issuer || FACTIONS[issuer].neutral || !this.willHire(issuer)) return null;
    const doc = this.doctrine(issuer);
    let enemies = this.warsOf(issuer).filter((f) => !this.oathCalamity(f));
    const cal = this.state.calamity;
    if (cal && enemies.includes(cal) && Math.random() < 0.75) enemies = [cal];
    // 전면전: 반패권 연합 세력은 주로 그 세력을 친다 (전면전이 없으면 난수를 뽑지 않는다)
    const tw = this.state.totalWar, foe = tw && !tw.end && !tw.paused ? tw.f : null;
    if (!cal && foe && enemies.includes(foe) && Math.random() < 0.75) enemies = [foe];
    // 주적은 관계가 조금만 나빠도 평시 공작 대상이 된다
    const rivals = FACTION_KEYS.filter((f) => f !== issuer && !enemies.includes(f) && this.provincesOf(f).length
      && this.relation(issuer, f) <= (doc.targets[f] ? 10 : -15));
    const weighted = (list) => {
      const w = list.map((t) => doc.bias[t] ?? 1);
      let x = Math.random() * w.reduce((a, b) => a + b, 0);
      for (let i = 0; i < list.length; i++) { x -= w[i]; if (x <= 0) return list[i]; }
      return list[0];
    };
    const pickTarget = (list) => {
      const w = list.map((f) => doc.targets[f] || 1);
      let x = Math.random() * w.reduce((a, b) => a + b, 0);
      for (let i = 0; i < list.length; i++) { x -= w[i]; if (x <= 0) return list[i]; }
      return list[0];
    };
    let target, type, p;
    if (enemies.length && Math.random() < 0.8) {
      target = pickTarget(enemies);
      type = this.isCalamity(target) ? pick(['raid', 'raid', 'siege', 'rescue', 'warDefense', 'warDefense'])
        : FACTIONS[target].rebel ? pick(['siege', 'siege', 'raid', 'rescue', 'warDefense', 'warDefense']) // 세계 2 반란 진압 (사절은 보내지 않는다)
        : weighted(['raid', 'siege', 'sabotage', 'rescue', 'warDefense', 'envoy']);
    } else if (rivals.length) {
      target = pickTarget(rivals);
      type = weighted(['sabotage', 'rescue', 'counterspy', 'envoy']);
    } else return null;
    if (type === 'warDefense') {
      const fr = this.frontOf(issuer, target).filter((q) => this.provinceOpen(q));
      if (!fr.length) return null;
      p = pick(fr);
    } else if (type === 'envoy') {
      const own = this.provincesOf(issuer).filter((q) => this.provinceOpen(q));
      if (!own.length) return null;
      p = pick(own);
    } else {
      // 상대 지방 중 의뢰 세력이 닿는 곳(원정 거리), 아니면 아무 상대 지방
      let cand = this.reachable(issuer, target).filter((q) => this.provinceOpen(q));
      if (!cand.length) cand = this.provincesOf(target).filter((q) => this.provinceOpen(q));
      if (!cand.length) {
        // 상대 땅에 닿을 수 없으면 의뢰 세력의 땅에서 상대의 첩자를 잡는다
        const own = this.provincesOf(issuer).filter((q) => this.provinceOpen(q));
        if (!own.length || Math.random() < 0.5) return null;
        return this.makeContract({ province: pick(own), issuer, target, type: 'counterspy' });
      }
      p = pick(cand);
    }
    const c = this.makeContract({ province: p, issuer, target, type });
    if (FACTIONS[target].rebel) c.title = `반란 진압: ${c.title}`; // 세계 2: 패권 쪽 「반란 진압」 의뢰
    if (this.totalWarFoe(target)) c.title = `${WORLD.totalWar.prefix}${c.title}`; // 세계 2 전면전: 「반패권 연합」 의뢰
    if (c.war) this.tbLeadMark(c);   // 세계 2 봉인의 속삭임: 그 세력 상대 전쟁 의뢰 일부는 영웅이 지휘한다 (M6, js/faction.js)
    return c;
  },

  campaignSize(slots) { return slots * 4 + 1; },   // 5인 용병대 (옛 slots × 3 + 1)
  // 기본 의뢰 인원이 4인 용병단 시절보다 늘어난 몫 (5인 용병대: +1). 이야기·보스 의뢰도 같은 몫만큼 늘린다
  contractSizeGrow() { return this.companySize() - 4; },

  // LATE_PAY: 게시하는 일반 의뢰·결전 카드의 금화 (난수를 쓰지 않는다)
  localLoad(p){
    const s=this.state,h=s.jobLoad?.[p];
    return h?Math.max(0,h.value-2*Math.max(0,s.day-h.year)):0;
  },
  quoteLocal(c){
    if(!this.yearTurns||c.localRate!=null||!(c.post||c.guildBoard)||c.issuer!=='locals'||
       c.cat!=='monster'||c.story||c.operation||c.raidSize||c.ruin||c.boss||c.sealTask||c.scourge||c.relief)return c;
    c.localRate=Math.min(45,Math.max(0,this.localLoad(c.province)-1)*9);
    c.localDiscount=Math.round(c.reward*c.localRate/100);
    c.reward-=c.localDiscount;
    return c;
  },
  latePay(c) {
    const s = this.state, L = LATE_PAY;
    if (L.battleOnly && s.resolve !== 'battle') return c;
    if (s.day >= L.from && c.reward > 0) c.reward = Math.round(c.reward * L.mul);
    return this.quoteLocal(this.priceInstantJob(c));
  },

  // Regional jobs skip the board's general discount. Apply only the excess reduction.
  priceInstantJob(c) {
    const s=this.state;
    if(s.resolve!=='battle')return c;
    if(s.day>40 && c.reward>900 && !c.operation && this.localEventContract(c) && this.instantContract(c)){
      const pressure=Math.min(1,(s.day-40)/20);
      c.reward=Math.round(900+(c.reward-900)*(1-.8*pressure));
    }
    return c;
  },

  // 주인 잃은 땅: 영지 주인이 멸망·재앙·반군 (길드와 척진 세력의 땅은 아니다 — 적지에 의뢰를 내지 않는다)
  fallenLand(p) {
    const o = this.owner(p);
    return !FACTIONS[o].neutral && (this.isCalamity(o) || this.isDestroyed(o) || !!FACTIONS[o].rebel);
  },

  makeRandomContract() {
    const c=this.rollBoardContract();
    if(this.yearTurns)c.guildBoard=true;
    if(this.yearTurns && !this.instantContract(c) && !c.tbLead) c.reward=Math.round(c.reward*0.75);
    return c;
  },

  rollBoardContract() {
    const p = this.pickProvince();
    const owner = this.owner(p);
    if (!this.willHire(owner) && this.fallenLand(p)) {
      // BOSS_RULES.fallen: 주인 잃은 땅의 주민이 괴물 의뢰를 낸다
      return this.makeContract({ province: p, type: pick(['hunt', 'hunt', 'escort', 'explore', 'magic', 'defense']), issuer: 'locals' });
    }
    const conflictChance = (this.warsOf(owner).length ? 0.6 : 0.35) * (FACTIONS[owner].neutral ? 1 : this.doctrine(owner).activity);
    if (Math.random() < conflictChance) {
      // 이 지방 소유 세력, 또는 그와 싸우는 세력이 의뢰주
      const issuer = Math.random() < 0.6 ? owner : pick([owner, ...this.warsOf(owner)]);
      const c = this.makeConflictContract(issuer);
      if (c) return c;
    }
    const type = pick(['hunt', 'hunt', 'escort', 'explore', 'magic', 'defense']);
    return this.makeContract({ province: p, type, issuer: owner });
  },

  fillContracts(force) {
    const s = this.state;
    // 전투 모드: 게시판이 BM_BOARD_EXTRA 칸 넓다 — 벅찬 의뢰가 이길 만한 일감의 자리를 빼앗지 않게 (검증 3·5번)
    let max = 3 + s.facilities.board * this.facT().board.slots + (s.resolve === 'battle' ? Stats.KN.BM_BOARD_EXTRA : 0);
    if (s.staff) max += this.staffFx('informant', 'slots');   // (P2) 정보상: 일반 의뢰 자리 +1/+2/+3 (s.staff 판만, 보수 곱은 그대로)
    s.contracts = s.contracts.filter((c) => c.expires >= s.day && !this.deadTarget(c) && !(c.lmFeather && this.lmStale(c)) && !this.capStale(c) && (!c.cultQuest || this.cultQuestEligible(c))); // 떠난 대장의 영입 의뢰도 (Q58). 상대나 의뢰주가 사라진 의뢰도 내린다 (옛 저장). 세계 2: 봉인이 바뀐 봉인 강화 (M7)
    let guard = 0;
    const normal = () => s.contracts.filter((c) => !c.worldJob && !c.sagaJob && !c.invasion && !c.sealTask && !c.peaceOrder && !c.post && !c.raidSize && !c.ruin && !c.story && !c.boss && !c.campaign && !c.sponsored && c.tbHero == null && !c.tbRecruit && !c.cultQuest).length;   // 후원 작전·봉인의 속삭임(세계 2)의 영웅 토벌·「속삭임 끊기」는 게시판 칸을 차지하지 않는다
    while (normal() < max && guard++ < 12) {
      if (!force && Math.random() < 0.45) break;
      s.contracts.push(this.latePay(this.makeRandomContract()));
    }
    if (s.resolve === 'battle') this.reliefCheck();   // 전투 모드: 대장만 남은 길드에 구호 의뢰
    if (this.corruption() >= 30) this.cultBoard();
  },

  // ───────── 초반 가까운 의뢰 (GPT Q52, WORLD.tuning.nearBoard) ─────────
  // 에르덴은 의뢰가 멀어 (89 영지, 1일 의뢰 비율 옛 대륙 26% / 에르덴 12%) 50일 금화가 옛 대륙의 약 70% 였다. 그래서 초반(until 일까지) 날마다
  // 게시판을 채운 뒤 (js/game.js nextDay), 길드가 해 볼 만한 1~2일 일반 의뢰 — 전투 모드는 가장 강한 직속 용병단의 예상이 백중(band) 이상,
  // 굴림 모드는 직속 용병단 중 가장 나은 성공 확률이 chance 이상, 가까운 의뢰 카드는 늘 셈 — 가 want 장보다 적으면 멀거나 승산이 낮은
  // 일반 카드 한 장을 본거지에서 hops 칸 안의 ★levels 일반 의뢰(괴물·치안)로 바꾼다. 이동 일수는 다른 의뢰와 같은 travelDays 이고
  // 그것이 days 안에 드는 영지만 쓴다 (같은 영지의 두 카드가 이동 일수를 달리 보이지 않게). 해 볼 만한 전쟁 의뢰는 바꾸지 않고,
  // 분쟁 카드는 괴물·외교 카드 뒤에. 게시판 칸 수·보수 규칙은 그대로, 가까운 의뢰(c.nearHome)는 게시판과 출격 중을 합쳐 max 장까지
  // (하루에 한 장씩). 첫 게시판(새 게임)은 건드리지 않는다.
  nearBoardCheck() {
    const s = this.state, N = WORLD.tuning.nearBoard;
    if (s.day > N.until) return;
    const nearOut = s.contracts.filter((c) => c.nearHome).length + s.missions.filter((mi) => mi.contract.nearHome).length;
    if (nearOut >= N.max) return;
    const pool = s.contracts.filter((c) => !c.worldJob && !c.sagaJob && !c.invasion && !c.sealTask && !c.peaceOrder && !c.post && !c.raidSize && !c.ruin && !c.story && !c.capStory && !c.boss && !c.campaign && !c.final && !c.sponsored && !c.relief && !c.lm && !c.scourge && !c.cultQuest
      && c.tbHero == null && !c.tbRecruit);
    const cos = this.ownCompanies().filter((co) => this.members(co).length);
    if (!pool.length || !cos.length) return;
    const unitOf = (co) => [{ companyId: co.id, memberIds: this.members(co).map((m) => m.id) }];
    let odds;
    if (this.battleMode()) {
      const cp = this.capability(), co = cp.companyId && this.company(cp.companyId);
      if (!co) return;
      const u = unitOf(co);
      odds = (c) => this.forecast(this.muster(c, u)).band - N.band;   // 0 이상이면 해 볼 만하다
    } else odds = (c) => Math.max(...cos.map((co) => this.successChance(c, unitOf(co)))) - N.chance;
    const rated = pool.map((c, i) => ({ c, i, o: c.nearHome ? 1 : odds(c) }));
    if (rated.filter((x) => x.c.days <= N.days[1] && x.o >= 0).length >= N.want) return;
    // 바꿀 카드: 멀면서 승산이 낮은 것 → 먼 것 → 승산이 낮은 것, 같은 무리 안에서는 괴물·외교 카드가 분쟁 카드보다 먼저, 그다음 더 멀고 더 승산이 낮은 것
    // (난수를 쓰지 않는다). 길드가 해 볼 만한 전쟁 의뢰(보수 ×1.5 — 초반 금화의 몫)는 멀어도 바꾸지 않는다. 해 볼 수 없는 전쟁 의뢰는 바꿀 수 있다
    // (봇 96판 50일: 전쟁 의뢰를 모두 지키면 전투 모드 금화가 바꾸기 전보다 낮았고 (65%), 해 볼 만한 것만 지키면 굴림 75%·전투 76%)
    const far = (x) => (x.c.days > N.days[1] ? 2 : 0) + (x.o < 0 ? 1 : 0), conf = (x) => (x.c.cat === 'conflict' ? 1 : 0);
    const out = rated.filter((x) => !x.c.nearHome && far(x) && !(x.c.war && x.o >= 0)).sort((a, b) => far(b) - far(a) || conf(a) - conf(b) || b.c.days - a.c.days || a.o - b.o || a.i - b.i)[0];
    if (!out) return;
    // 영지: hops 칸 안에서 무작위로 하나씩 꺼내 보통 의뢰와 같은 travelDays 를 굴려, days 안에 드는 첫 곳 (본거지·1칸은 늘 1~2일)
    const near = PROVINCE_KEYS.filter((p) => (HOPS[p] ?? 99) <= N.hops && this.provinceOpen(p) && this.willHire(this.owner(p)));
    let p = null, days = 0;
    while (near.length && !p) {
      const q = near.splice(rand(0, near.length - 1), 1)[0], d = this.travelDays(q);
      if (d <= N.days[1]) { p = q; days = Math.max(d, N.days[0]); }
    }
    if (!p) return;
    const level = rand(N.levels[0], N.levels[1]);
    const c = this.makeContract({ province: p, type: pick(['hunt', 'hunt', 'escort', 'explore', 'magic', 'defense']), issuer: this.owner(p), level, days });
    c.nearHome = true;
    this.latePay(c);   // (nearBoard.until 45 < LATE_PAY.from 60 — 지금은 늘 그대로)
    s.contracts[s.contracts.indexOf(out.c)] = c;
  },

  // ───────── 후원 작전 (docs/plans/2026-11-30_late_gold_sinks.md ③) ─────────
  // 길드가 금화를 내고 세력의 작전을 게시판에 올린다: 보상 금화 없음, 이기면 의뢰 세력 평판 +, 상대 지방 장악도 - (지방은 넘어가지 않는다).
  // 카드는 저장의 소금 × 날 × 작전으로 정한 난수열로 만든다 — 목록에 보인 카드가 곧 산 카드이고,
  // 세계 난수(Math.random)를 쓰지 않으므로 사도 안 사도 내일의 세계는 같다.
  // 상대 세력: 전쟁 상대(공성), 전쟁이 아니면 관계 -15 이하의 적대 세력(공작). 재앙이 있으면 재앙을 치는 작전이 먼저.
  sponsorReady(f) {
    const cd = this.state.sponsorCd && this.state.sponsorCd[f];
    return cd == null || this.state.day - cd >= SPONSOR_COOLDOWN;
  },
  // 후원 작전은 후반의 금화 소모처다(주인 11-30). 재앙이 나타났거나 150일이 지나야 열린다 — 그 전에 싼값으로 세력 평판을 사지 못하게.
  sponsorOpen() { return this.lateGame() || this.state.day >= SPONSOR_OPEN_DAY; },
  sponsorPairs(all) {
    const s = this.state, cal = s.calamity, out = [];
    if (!this.sponsorOpen()) return out;
    this.aliveFactions().forEach((f) => {
      if (FACTIONS[f].neutral || !this.willHire(f) || !this.sponsorReady(f) || !this.provincesOf(f).length) return;
      const wars = this.warsOf(f);
      this.activeFactions().forEach((t) => {
        // 지방 2개 이하의 세력은 상대로 삼지 않는다 (금화로 세력을 망하게 하지 않게)
        if (t === f || this.oathCalamity(t) || this.provincesOf(t).length <= SPONSOR_SAFE_PROVINCES) return;
        const war = wars.includes(t);
        if (!war && (this.isCalamity(t) || this.relation(f, t) > -15)) return;
        const front = this.reachable(f, t).filter((p) => this.provinceOpen(p))
          .sort((a, b) => s.provinces[a].control - s.provinces[b].control || PROVINCE_KEYS.indexOf(a) - PROVINCE_KEYS.indexOf(b));
        if (front.length) out.push({ issuer: f, target: t, province: front[0], type: war ? 'siege' : 'sabotage' });
      });
    });
    out.sort((a, b) => (b.target === cal) - (a.target === cal) || this.standing(b.issuer) - this.standing(a.issuer)
      || FACTION_KEYS.indexOf(a.issuer) - FACTION_KEYS.indexOf(b.issuer));
    return all ? out : out.slice(0, SPONSOR_ROWS);
  },
  // 작전 하나(pair)의 ★level 카드 (v: 같은 별의 두 번째 후보). 같은 날 같은 작전·별·후보면 언제 만들어도 같다. keepId 가 없으면 의뢰 번호를 쓰지 않는다 (미리 보기)
  sponsorCard(o, level, v, keepId) {
    const s = this.state, id0 = s.nextId, fk = Object.keys(FACTIONS);
    const r = Stats.rng(Stats.mix(s.salt || 1, s.day, fk.indexOf(o.issuer) + 1, fk.indexOf(o.target) + 1,
      PROVINCE_KEYS.indexOf(o.province) + 1, Object.keys(QUEST_TYPES).indexOf(o.type) + 1, level, v, 0x5b0));
    const world = Math.random;
    Math.random = r;
    let c;
    try { c = this.makeContract({ province: o.province, issuer: o.issuer, target: o.target, type: o.type, level }); } finally {
      Math.random = world;
      if (!keepId) s.nextId = id0;
    }
    c.fee = Math.round(c.reward * SPONSOR_FEE);
    c.reward = 0;
    c.sponsored = true;
    c.expires = s.day + SPONSOR_DAYS;
    c.title = `[후원] ${c.title}`;
    return c;
  },
  // 고를 수 있는 작전과 난이도: [{ issuer, target, province, type, bands: { 3: 우세, 2: 백중, 1: 열세 → { level, v, band, card, fee, day } | null } }]
  // 난이도는 가장 강한 직속 용병단(단원 전부)의 예상으로 정한다 — 그 단어가 되는 가장 높은 별. 게시판 카드의 예상과 같은 방식이다.
  // 별마다 후보 카드 둘 (요구 전투력의 ±10% 굴림 때문에 별 하나 사이에 단어가 건너뛰는 일이 있어, 고를 수 있는 단어가 빠지지 않게)
  sponsorOptions() {
    const s = this.state;
    const battle = this.battleMode();
    let co;
    if (battle) {
      const cp = this.capability();
      co = cp && cp.companyId && this.company(cp.companyId);
    } else {
      const ranked = this.ownCompanies().map((c) => ({ c, ms: this.members(c) }))
        .filter(({ ms }) => ms.length)
        .map(({ c, ms }) => ({ c, power: this.ownCompanyPower(c, ms, 'hunt') }));
      co = ranked.sort((a, b) => b.power - a.power)[0]?.c;
    }
    if (!co) return [];
    const units = [{ companyId: co.id, memberIds: this.members(co).map((m) => m.id) }];
    const cap = battle ? this.battleCap() : this.maxContractLevel();
    return this.sponsorPairs().map((o) => {
      const bands = {};
      SPONSOR_BANDS.forEach((b) => { bands[b] = null; });
      let easiest = 0;
      for (let L = cap; L >= 1 && easiest <= Math.max(...SPONSOR_BANDS); L--) {
        easiest = 0;
        for (let v = 0; v < 2; v++) {
          const card = this.sponsorCard(o, L, v);
          let band;
          if (battle) band = this.forecast(this.muster(card, units)).band;
          else {
            const chance = this.successChance(card, units);
            band = SPONSOR_ROLL_BANDS.filter((threshold) => chance >= threshold).length;
          }
          if (band in bands && !bands[band]) bands[band] = { ...o, level: L, v, band, card, fee: card.fee, day: s.day };
          easiest = Math.max(easiest, band);
        }
      }   // 두 후보가 모두 압도인 별에서 멈춘다 (더 낮은 별은 모두 압도)
      return { ...o, bands };
    }).filter((row) => SPONSOR_BANDS.some((b) => row.bands[b]));
  },
  // opt: sponsorOptions 의 bands[b] 하나. 같은 날, 아직 고를 수 있는 작전이어야 한다
  sponsorOperation(opt) {
    const s = this.state;
    const ok = opt && opt.day === s.day && this.sponsorPairs(true).some((o) => o.issuer === opt.issuer && o.target === opt.target
      && o.province === opt.province && o.type === opt.type);
    // 목록에 있던 선택만, 그리고 미리 본 카드 그대로(번호가 그새 바뀌었으면 다시 고르게 한다)
    const offered = ok && this.sponsorOptions().some((r) => Object.values(r.bands || {}).some((o) => o && o.issuer === opt.issuer && o.target === opt.target
      && o.province === opt.province && o.type === opt.type && o.level === opt.level && (o.v || 0) === (opt.v || 0)));
    if (!ok || !offered || (opt.card && opt.card.id !== s.nextId)) { this.toast('지금은 이 작전을 후원할 수 없습니다.'); return null; }
    const fee = this.sponsorCard(opt, opt.level, opt.v || 0).fee;
    if (s.gold < fee) { this.toast('금화가 부족합니다.'); return null; }
    const c = this.sponsorCard(opt, opt.level, opt.v || 0, true);
    s.gold -= fee;
    s.contracts.unshift(c);
    s.sponsorCd = { ...(s.sponsorCd || {}), [opt.issuer]: s.day };
    s.stats.sponsored = (s.stats.sponsored || 0) + 1;
    this.log(`${c.title}: ${FACTIONS[opt.issuer].name}의 작전을 후원했습니다. (-${goldNum(fee)} 금화)`);
    this.saveManagement();
    return c;
  },

  // ───────── 대규모 결전 ─────────
  offerCampaign(w) {
    const s = this.state;
    const attacker = this.pickAttacker(w.a, w.b);
    const defender = attacker === w.a ? w.b : w.a;
    const fronts = this.reachable(attacker, defender);
    if (!fronts.length) return;
    let p = this.pressTarget(attacker, w, fronts); // 공세 쪽이 누르고 있는 집중 전선에서
    // 전면전: 연합 쪽 결전은 capitalFocus 확률로 그 세력의 수도에서 (닿을 때만). 이와 별도로 그 수도의 길드 공략전 카드는 twCapitalCheck 가 보장한다
    if (w.total && this.totalWarFoe(defender) && fronts.includes(CAPITALS[defender]) && Math.random() < WORLD.rules.conquest.capitalFocus) p = CAPITALS[defender];
    const cp = { id: s.nextId++, attacker, defender, slots: 2 };
    // 길드가 아직 그 지방에 닿지 못하면 국력대로 바로 결판
    if (PROVINCES[p].tier > this.rankIndex() + 1 || this.rankIndex() < 1) { this.autoResolveCampaign(cp, p); return; }
    const level = this.campaignLevel(p,cp);
    cp.slots = level >= 7 ? 3 : 2;
    // 결전 무게 (paceRule 5, 주인 12-05): 적 편에 특수 유닛, 등급 A 전(수도 결전은 S 전)에는 부대 하나로 지원만 (아군 특수 유닛이 주도 — js/muster.js champApply)
    if (this.warPace && this.warPace()) {
      cp.champ = true;
      cp.capital = p === CAPITALS[defender];
      cp.lead = this.rankIndex() >= RANKS.findIndex((x) => x.name === (cp.capital ? 'S' : 'A'));
      if (!cp.lead) cp.slots = 1;
    }
    const sides = [['attack', attacker, defender], ['defend', defender, attacker]];
    let offered = 0;
    sides.forEach(([side, issuer, target]) => {
      if (!this.willHire(issuer) || this.oathCalamity(target)) return;
      s.contracts.unshift(this.campaignCard(cp, p, side, issuer, target, level));
      offered++;
    });
    if (offered) {
      this.log(`⚔ 대규모 결전 임박: 「${PROVINCES[p].name}」에서 ${FACTIONS[attacker].name}${josa(FACTIONS[attacker].name, '과', '와')} ${FACTIONS[defender].name}${josa(FACTIONS[defender].name, '이', '가')} 맞붙습니다. 양측이 용병단을 모집합니다! (5일 내 결정)`, 'event');
    }
  },

  // 결전 카드 한 장 (offerCampaign 의 양쪽, 전면전 공략 보장 twCapitalCheck). 굴림은 makeContract 안의 Math.random 그대로
  campaignCard(cp, p, side, issuer, target, level) {
    const s = this.state, T = WORLD.tuning;
    const c = this.makeContract({ province: p, issuer, target, type: 'battle', level, size: this.campaignSize(cp.slots), reqSize: cp.slots * 3 + 1, days: 4 });
    c.req = Math.round(c.req * 1.05);
    c.reward = Math.round(c.reward * (T.campaignPay ?? 1.8));   // 결전 보수 배율 (기본 1.8)
    this.latePay(c);
    c.rep = c.rep * 2;
    c.expires = s.day + 5;
    c.title = `${this.totalWarFoe(target) ? WORLD.totalWar.prefix : ''}${PROVINCES[p].name} ${cp.capital ? '수도 ' : ''}${side === 'attack' ? '공략전' : '방어전'}${cp.champ && !cp.lead ? ' (지원)' : ''}`;
    c.campaign = { ...cp, side };
    this.tbLeadMark(c, true);
    return this.yearTurns && side === 'attack' ? this.siegeCard(c, 'recon') : c;
  },
  // 결전 난이도 (★): 영지 단계의 기본 ★ 과 길드 등급 + 2 중 큰 쪽, 재앙이 깨어난 뒤 +lateCampaignLevel
  campaignLevel(p,cp) {
    if (cp && this.yearTurns && this.battleMode() && !this.isCalamity(cp.attacker) && !this.isCalamity(cp.defender))
      return this.armySite(p).stars;
    const late = this.lateGame() ? WORLD.tuning.lateCampaignLevel ?? 3 : 0;
    return clamp(Math.max(TIER_LEVELS[PROVINCES[p].tier][1], this.rankIndex() + 2) + late, 3, this.maxContractLevel());
  },

  // ───────── 전면전 공략 보장 (주인 결정 2026-12-10 「공략 보장」) ─────────
  // 전면전이 살아 있고 재앙으로 멈추지 않은 동안, 그 세력 수도의 길드 공략전 카드(반패권 연합 세력이 의뢰주)가 게시판에 오르게 한다:
  // 선포한 날(TW_CAP.first 일 뒤) 한 장, 그 카드가 내려간 뒤(실패·만료·이겼지만 수도가 버팀)에는 TW_CAP.cooldown 일 뒤 다시.
  // 그 수도의 길드 공략전 카드가 이미 있거나(연합 결전의 capitalFocus 카드 포함) 그 공략전에 출격 중이면 새로 두지 않는다.
  // 카드는 보통 결전 카드와 같은 규칙(★·보수·인원·5일 기한, 길드 등급이 닿는 수도만)이고, 맡지 않고 내려가도 세력끼리 결판내지 않는다 (campaign.twCap — js/faction.js worldDaily).
  // 내용은 날·세력으로 정한 난수열로 만든다 (sponsorCard 와 같이 세계 난수 Math.random 을 쓰지 않는다). 새 칸(tw.capNext·tw.capBusy)이 없는 옛 저장은 다음 날 바로 한 장
  twCapitalCheck() {
    const s = this.state, tw = s.totalWar;
    if (!tw || tw.end || tw.paused || s.calamity || s.over) return;
    const f = tw.f, cap = CAPITALS[f];
    if (!cap || this.owner(cap) !== f) return;
    const mine = (c) => c.campaign && c.campaign.side === 'attack' && c.target === f && c.province === cap;
    if (s.contracts.some((c) => mine(c) && c.expires >= s.day) || s.missions.some((mi) => mine(mi.contract))) { tw.capBusy = true; return; }
    if (tw.capBusy) { tw.capBusy = false; tw.capNext = s.day + TW_CAP.cooldown; }
    if (s.day < (tw.capNext ?? tw.day + TW_CAP.first)) return;
    const gate = this.twCapGate(f);
    if (gate.why) return;   // 등급이 닿지 않았거나, 연합 세력이 모두 길드와 거래를 끊었다 (평판) — 날마다 다시 보고 풀리는 날 바로 한 장
    const issuer = gate.issuer;
    const fk = Object.keys(FACTIONS);
    const world = Math.random;
    Math.random = Stats.rng(Stats.mix(s.salt || 1, s.day, fk.indexOf(f) + 1, fk.indexOf(issuer) + 1, PROVINCE_KEYS.indexOf(cap) + 1, 0x747763));
    let c;
    try {
      const cp = { id: s.nextId++, attacker: issuer, defender: f, slots: 2, twCap: true };
      const level = this.campaignLevel(cap,cp);
      cp.slots = level >= 7 ? 3 : 2;
      if (this.warPace && this.warPace()) {   // 결전 무게 (paceRule 5): offerCampaign 과 같다
        cp.champ = true;
        cp.capital = true;
        cp.lead = this.rankIndex() >= RANKS.findIndex((x) => x.name === 'S');
        if (!cp.lead) cp.slots = 1;
      }
      c = this.campaignCard(cp, cap, 'attack', issuer, f, level);
    } finally { Math.random = world; }
    s.contracts.unshift(c);
    tw.capBusy = true;
    this.log(`⚔ ${WORLD.totalWar.prefix}${FACTIONS[issuer].name}${josa(FACTIONS[issuer].name, '이', '가')} 「${PROVINCES[cap].name}」 공략전에 나설 용병을 찾습니다. (${c.expires - s.day}일 내 결정)`, 'event');
  },

  // 전면전 공략 카드의 등급·의뢰주 조건 (twCapitalCheck 가 이것으로 판정 — 알림 글 twCapNote 도 같은 것을 읽는다). 읽기만, 난수 없음.
  //  · 보통 결전 카드와 같은 닿음 규칙 (offerCampaign): 수도 단계 ≤ 길드 등급 + 1 이고 길드 등급 E 이상 → 아니면 why 'rank' (need: 필요한 등급 칸)
  //  · 의뢰주: 그 세력과 전면전 중이고 길드에 일을 맡기는(willHire) 연합 세력 — 수도에 닿는 세력 먼저, 그다음 길드 평판·국력 순 → 없으면 why 'issuer'
  twCapGate(f) {
    const cap = CAPITALS[f], need = Math.max(1, PROVINCES[cap].tier - 1);
    if (PROVINCES[cap].tier > this.rankIndex() + 1 || this.rankIndex() < 1) return { why: 'rank', need, issuer: null };
    const reach = (g) => (this.reachable(g, f).includes(cap) ? 1 : 0);
    const issuer = this.aliveFactions().filter((g) => g !== f && !FACTIONS[g].neutral && this.willHire(g) && this.provincesOf(g).length && (this.war(g, f) || {}).total)
      .sort((a, b) => reach(b) - reach(a) || this.standing(b) - this.standing(a) || this.strength(b) - this.strength(a) || FACTION_KEYS.indexOf(a) - FACTION_KEYS.indexOf(b))[0];
    if (issuer) return { why: null, need, issuer };
    // 알림 글 (twCapNote) 만 읽는 까닭 가르기: 연합 세력이 있는데 평판 때문에 일을 맡기지 않는가(low), 중립·반군·재앙뿐이라 처음부터 의뢰를 내지 않는가
    const low = this.aliveFactions().some((g) => g !== f && !FACTIONS[g].neutral && !FACTIONS[g].rebel && !this.isCalamity(g) && this.provincesOf(g).length && (this.war(g, f) || {}).total);
    return { why: 'issuer', need, issuer: null, low };
  },
  // Q107: 전면전 선포·재개 알림의 공략전 한 문장 (js/faction.js totalWarNews 의 {capCard}). 카드가 오를 수 있으면 「올립니다」,
  //  아니면 twCapGate 의 실제 까닭과 풀리면 바로 올라온다는 말. 이미 그 수도의 공략 카드가 게시판에 있으면 「올립니다」 (twCapitalCheck 의 mine 과 같은 카드)
  twCapNote(f) {
    const s = this.state, cap = CAPITALS[f];
    if (!cap) return '';
    const mine = (c) => c && c.campaign && c.campaign.side === 'attack' && c.target === f && c.province === cap;
    const posted = s.contracts.some((c) => mine(c) && c.expires >= s.day);
    // 검수 12-10: 그 수도 공략전에 출격 중이면 twCapitalCheck 는 새 카드를 두지 않고, 돌아온 뒤 TW_CAP.cooldown 일을 기다린다
    const away = !posted && s.missions.some((mi) => mine(mi.contract));
    const gate = posted ? { why: null } : this.twCapGate(f);
    const awayText = `지금은 길드가 그 수도 공략전에 나가 있어, 다음 수도 공략전 의뢰는 그 출격이 돌아오고 ${TW_CAP.cooldown}일 뒤에 게시판에 오릅니다.`;
    if (!gate.why) return away ? awayText : '반패권 연합이 수도 공략전 의뢰를 게시판에 올립니다.';
    const gateText = gate.why === 'rank' ? `길드 등급이 낮아 수도 공략전 의뢰가 게시판에 오르지 않습니다(길드 등급 ${RANKS[gate.need].name} 이상 필요). 등급이 닿는 날 바로 올라옵니다.`
      : gate.low ? '반패권 연합의 어느 세력도 길드에 일을 맡기지 않아(평판이 낮음) 수도 공략전 의뢰가 게시판에 오르지 않습니다. 연합 세력 하나라도 다시 일을 맡기는 날 바로 올라옵니다.'
      : '반패권 연합에 공략전 의뢰를 낼 세력이 없어(중립 세력·반군·재앙은 내지 않음) 수도 공략전 의뢰가 게시판에 오르지 않습니다. 의뢰를 낼 연합 세력이 생기는 날 바로 올라옵니다.';
    return away ? `${awayText} 또한 지금은 ${gateText}` : `다만 지금은 ${gateText}`;
  },

  // ───────── 전력 계산 ─────────
  // units: [{ companyId, memberIds? }]
  unitParts(units) {
    const own = [], ext = [];
    units.forEach((u) => {
      const c = this.company(u.companyId);
      if (!c) return;
      if (c.own) {
        const ms = (u.memberIds || []).map((id) => this.state.mercs.find((m) => m.id === id)).filter(Boolean);
        own.push({ c, ms, directive:u.directive });
      } else ext.push(c);
    });
    return { own, ext, allMembers: own.flatMap((o) => o.ms) };
  },

  // 부관 키트(특별 용병·정예가 부관 칸)는 굴림 판정에서 전투력 ×AIDE_ROLL_MUL (설계안 §6. 대리 부관은 그대로)
  // 전투 패시브(P2)의 굴림 대응 (§6, passiveRoll): 자기 몫은 그 단원에, 용병단 몫(오라 등)은 용병단 전체에. 정예 부관의 특성 의뢰 효과 강화(ELITE_AIDE_TRAIT)도 여기서
  ownCompanyPower(c, ms, type, contract) {
    const kitMul = (m) => (this.isAide(m, c) && this.hasAideKit(m) ? AIDE_ROLL_MUL * (m.elite && ELITE_AIDE_TRAIT[m.trait] && (m.trait !== 'royalguard' || ['defense', 'warDefense', 'battle'].includes(type)) ? ELITE_AIDE_TRAIT[m.trait] : 1) : 1);
    const pr = this.passiveRollOf(c, ms, contract);
    const base = ms.reduce((sum, m) => sum + this.power(m, type, ms) * this.memberLeadMul(c, m, ms) * kitMul(m) * (pr.self.get(m.id) || 1), 0);
    return Math.round(base * pr.group * SQUAD_POWER * this.cohesionMul(c) * this.leaderMul(c, type, ms, contract));
  },
  // 용병단의 전투 패시브 → 굴림 판정 배율 (설계안 §6). 자기 몫은 단원마다, 용병단 몫·부상·사망은 같은 이름의 패시브를 한 번만 센다
  // 대장 궁극기(P3)의 굴림 대응도 여기서 (§6 계열 배율 ultRoll — D·C·B 전투력, P 부상·사망, R 사망, B 대성공. 각성 ×1.25 몫)
  passiveRollOf(c, ms, contract) {
    const seen = new Set(), self = new Map();
    let group = 1, injury = 1, death = 1, great = 1, ultPower = 1;
    ms.forEach((m) => {
      const kit = this.kitOf(m, c);
      if (kit.ult) { const u = ultRoll(kit.ult); ultPower *= u.power; injury *= u.injury; death *= u.death; great *= u.great; }
      const ps = kit.p || [];
      if (!ps.length) return;
      self.set(m.id, passiveRoll(ps, contract).self);
      const fresh = ps.filter((p) => !seen.has(p.name));
      fresh.forEach((p) => seen.add(p.name));
      const r = passiveRoll(fresh, contract);
      group += r.group - 1; injury *= r.injury; death *= r.death;
    });
    return { self, group: group * ultPower, injury: Math.max(0.4, injury), death: Math.max(0.3, death), great };
  },

  unitsPower(contract, units) {
    const { own, ext } = this.unitParts(units);
    return own.reduce((s, o) => s + this.ownCompanyPower(o.c, o.ms, contract.type, contract), 0)
      + ext.reduce((s, c) => s + this.extPower(c, contract.type), 0);
  },
  unitsHeadcount(units) {
    const { allMembers, ext } = this.unitParts(units);
    return allMembers.length + ext.reduce((s, c) => s + c.size, 0);
  },
  // D47: 외부 용병단이 전투에 실제로 서는 인원 (화면용 — js/muster.js 가 외부 용병단 부대를 clamp(size || 3, 3, 5) 명으로 세우는 셈 그대로).
  // 권장 인원·대성공 셈(위 unitsHeadcount)은 이 값을 쓰지 않고 그 용병단의 지금 인원(size)만 센다 — 규칙은 그대로, 보이기만
  extFieldSize(c) { return clamp(c.size || 3, 3, 5); },

  // 적대 세력 영토에서는 더 어렵다
  effectiveReq(contract) {
    const o = this.owner(contract.province);
    const hostile = o !== contract.issuer && !FACTIONS[o].neutral && this.standing(o) <= -50;
    let req = Math.round(contract.req * (hostile ? 1.2 : 1));
    if (!this.battleMode() && contract.operation?.stage === 'assault') {
      const done = contract.operation.cleared;
      req = Math.round(req * 1.9 * (done.includes('supplies') ? 0.67 : 1) * (done.includes('reserves') ? 0.75 : 1));
    }
    return req;
  },

  successChance(contract, units) {
    if (!units.length) return 0;
    const { allMembers } = this.unitParts(units);
    const pw = this.unitsPower(contract, units);
    const req = this.effectiveReq(contract);
    let c = 0.5 + ((pw - req) / req) * 0.9;
    if (allMembers.length) {
      c += (new Set(allMembers.map((m) => m.cls)).size - 1) * 0.02;
      c += this.partyMods(allMembers).success;
    }
    const missing = Math.max(0, contract.size - this.unitsHeadcount(units));
    c -= missing * 0.06;
    return clamp(c, 0.03, 0.97);
  },

  siegeRecommendation(base) {
    const levels = SIEGE_LEVELS[base?.province];
    if (!levels || !this.yearTurns || !this.battleMode() || base.campaign?.side !== 'attack' ||
        base.enemy || base.cultQuest || base.final) return null;
    const fortRating = this.fortAssaultRating(base);
    return { ...levels, kind: fortRating ? '요새' : '수도',
      rating: fortRating ?? base.level, slots: this.dispatchSlots(base) };
  },

  // 요새 결전의 권장 난도만 올린다. 원본은 정찰·선택 작전과 병력 편성에 그대로 사용한다.
  fortAssaultRating(base) {
    if (!this.yearTurns || !this.battleMode() || base.campaign?.side !== 'attack' ||
        base.enemy || base.cultQuest || !PROVINCES[base.province]) return null;
    const site = this.armySite(base.province);
    if (!site.castle || site.tier !== 4) return null;
    return Math.max(base.level, 10);
  },

  // 공략전은 정찰 한 장으로 시작한다. 같은 전역의 선택지는 출격 시 모두 내려가며
  // 귀환 결과에 따라 남은 선택지만 새 번호로 올린다. 원본 카드를 직접 바꾸지 않는다.
  siegeCard(base, stage, tried = [], cleared = []) {
    const s = this.state, final = stage === 'assault';
    const names = { recon: '정찰', supplies: '보급 차단', reserves: '증원 저지', assault: '최종 결전' };
    const c = { ...base, campaign: { ...base.campaign }, operation: { base, stage, tried, cleared },
      title: base.title + ' · ' + (names[stage] || this.siegeWorks(base)[stage][0]), id: stage === 'recon' ? base.id : s.nextId++,
      expires: stage === 'recon' ? base.expires : s.day + 3, days: stage === 'recon' ? 0 : 1 };
    if (final) {
      c.level = this.fortAssaultRating(base) ?? base.level;
    } else {
      c.campaign.slots = 1;
      c.campaign.champ = false;
      c.type = stage === 'recon' ? 'explore' : 'raid';
      c.size = Math.min(4, base.size);
      c.level = Math.max(1, base.level - (stage === 'recon' ? 2 : 1));
      c.req = Math.max(1, Math.round(base.req * (stage === 'recon' ? 0.36 : 0.55)));
      c.reward = Math.round(base.reward * (stage === 'recon' ? 0.12 : 0.25));
      c.rep = Math.ceil(base.rep / 5);
      delete c.tbLead;
    }
    return c;
  },

  siegeActive(c) {
    return !this.deadTarget(c) && this.owner(c.province) === c.target && this.atWar(c.issuer, c.target)
      && !this.oathCalamity(c.target);
  },

  siegeReturn(c, won, report) {
    const { base, stage, tried, cleared } = c.operation;
    if (!this.siegeActive(c)) { report.notes.push('전황이 바뀌어 공략전이 종료되었습니다.'); return; }
    if (stage === 'recon' && !won) { report.notes.push('정찰 실패로 공략을 중단했습니다.'); return; }
    const used = [...tried, stage], done = won ? [...cleared, stage] : cleared;
    const works = this.battleMode() ? this.siegeWorks(base) : {};
    const choices = ['assault', 'supplies', 'reserves', ...Object.keys(works)].filter(k => !used.includes(k));
    this.state.contracts.unshift(...choices.map(k => this.siegeCard(base, k, used, done)));
    if (works[stage] && won) {
      report.notes.push(works[stage][0] + ' 성공. 결전에서 ' + works[stage][1] + '.');
      return;
    }
    if (stage === 'recon' && this.battleMode()) report.notes.push('정찰 결과 · ' + this.groundBrief(c));
    report.notes.push(stage === 'recon' ? '정찰 완료. 바로 결전에 나서거나 추가 작전으로 적을 약화할 수 있습니다.'
      : !won ? '작전 실패. 적 전력은 그대로이며 같은 작전을 다시 시도할 수 없습니다.'
      : stage === 'supplies' ? '보급 차단 성공. 결전에서 적 체력 −45%.' : '증원 저지 성공. 결전에서 적 부대마다 일반 병력이 최대 1명 줄어듭니다.');
  },

  // 같은 세 단이 해마다 돌아가며 일반 의뢰 한 건을 두고 경쟁한다.
  openRivalYear() {
    if (!this.yearTurns) return;
    const s = this.state;
    const board = s.rivalry ??= {
      teams: [['붉은매단', 'hunt'], ['안개길단', 'explore'], ['청월단', 'magic']]
        .map(([name, specialty]) => ({ name, specialty, wins: 0, losses: 0 })),
      history: []
    };
    this.prepareGuildYears();
    if (board.year === s.day) return;
    board.year = s.day;
    const team = (s.day - 1) % board.teams.length, rival = board.teams[team];
    const pool = s.contracts.filter(c => this.rivalEligible(c));
    let c = pool.find(c => c.type === rival.specialty) || pool[0];
    if (!c && this.provinceOpen(homeProvince())) {
      c = this.makeContract({province:homeProvince(),type:rival.specialty,issuer:'locals',noDeadline:true});
      c.expires = s.day;
      s.contracts.push(c);
    }
    // 게시 시 확정해 같은 해의 영입 경쟁 결과로 게시 보수가 달라지지 않는다.
    const pct = 20 + Math.min(20, 5 * Math.max(0, rival.wins - rival.losses));
    board.offer = c ? { id: c.id, team, bonus: Math.ceil(c.reward * pct / 100) } : null;
  },
  rivalEligible(c) {
    return !c.worldJob && !c.sagaJob && !c.peaceOrder && this.localEventContract(c) && !c.follow && !c.operation && !c.relief && !c.nearHome && !c.lm && !c.capPity;
  },
  rivalOffer(c) {
    const b = this.state.rivalry;
    return c && b?.offer?.id === c.id && this.rivalEligible(c) ? b.offer : null;
  },
  scoreRival(team, won, reason) {
    const s = this.state, b = s.rivalry, rival = b?.teams[team];
    if (!rival) return;
    rival[won ? 'losses' : 'wins']++;
    if (this.yearTurns) {
      rival.power = clamp(rival.power+(won?-1:1),0,10);
      rival.bond = Math.max(-5,rival.bond-1);
    }
    if (s.accounts) s.accounts[won ? 'wins' : 'losses']++;
    const line = s.day + '년 · ' + rival.name + ' 상대 ' + (won ? '승' : '패') + ' · ' + reason;
    if (this.yearTurns) this.rememberGuild('경쟁단',line.slice(line.indexOf('·')+2));
    b.history.unshift(line);
    b.history.length = Math.min(8, b.history.length);
    this.log(line, won ? 'good' : 'event');
  },
  settleRival(c, won, report, preempted=false) {
    const offer = this.rivalOffer(c);
    if (!offer) {
      const b=this.state.rivalry;
      if(report && b?.offer && !b.offer.reserved && this.rivalEligible(c)) {
        const other=this.state.contracts.find(x=>x.id===b.offer.id);
        if(other && (b.offer.remaining=(b.offer.remaining??2)-1)<=0) {
          const name=b.teams[b.offer.team].name;
          this.settleRival(other,false,null,true);
          report.notes.push(name+'이 「'+other.title+'」 선점 · 거래처를 빼앗겼습니다.');
        }
      }
      return;
    }
    const b = this.state.rivalry, name = b.teams[offer.team].name;
    b.offer = null;
    if(report)report.contestGuild=name;
    if (!report) this.state.contracts = this.state.contracts.filter(x => x.id !== c.id);
    else {
      if (won) report.gold += offer.bonus;
      report.notes.push(name + (won ? ' 상대 승리 · 추가 보수 +' + offer.bonus + '금' : ' 상대 패배'));
    }
    const opponent=b.teams[offer.team], s=this.state;
    // 분야별로 수주한 거래처가 다음 3년의 신규 의뢰 단가를 결정한다.
    const market=b.markets ??= {};
    market[opponent.specialty]={team:offer.team,won,until:s.day+3};
    const trade=QUEST_TYPES[opponent.specialty].name;
    let result=(won?'우리 길드':name)+'의 '+trade+' 거래처 확보 · '+(s.day+3)+'년까지 신규 '+trade+' 보수 '+(won?'+20%':'−20%');
    if(!won) {
      opponent.purse+=c.reward;
      const target=(s.scout?.list||[]).filter(p=>!p.rival && p.until>=(report || preempted ? s.day : s.day+1) && ['send','hunt'].includes(p.src))
        .sort((a,b)=>b.gv-a.gv || b.level-a.level)[0];
      if(target) {
        target.until=report || preempted ? s.day : s.day+1;
        target.rival={name,team:offer.team,until:target.until};
        result+=' · '+target.name+' 영입 제안, '+target.until+'년차 마감';
      }
    }
    report?.notes.push(result);
    this.rememberGuild('경쟁단',result);
    this.log(result,won?'good':'event');
    this.scoreRival(offer.team, won, c.title + (!report ? ' 선점당함' : won ? ' 완수' : ' 실패'));
  },

  raidRecommendation(enemy, size) {
    const levels = RAID_LEVELS[enemy];
    if (!levels || this.raidPatterns[enemy]?.size !== size) return null;
    return levels.map((level, i) => ({ level, count: i + 1 })).filter(r => r.level).reverse();
  },

  // 매년 같은 대상을 표시한다. 게시판을 열거나 다시 읽어도 난수열을 소비하지 않는다.
  monsterRaidPlan(key) {
    const tier=key==='ancient'||key==='calamity'?key:null;
    const size=tier?50:key;
    const s=this.state;
    if(!this.yearTurns || !this.battleMode() || s.over || ![30,50].includes(size)) return null;
    const grand=size===50, type=grand?'grandHunt':'greatHunt';
    const active=s.contracts.find(c=>(c.raidTier||c.raidSize)===key);
    // 이미 게시한 의뢰는 개방 지역이 바뀌거나 구 저장에서 넘어와도 그대로 둔다.
    const open=PROVINCE_KEYS.filter(p=>this.provinceOpen(p));
    const pool=Object.keys(this.raidPatterns).filter(name=>{
      const r=this.raidPatterns[name];
      return (r.tier||r.size)===key && open.some(p=>r.lands.includes(PROVINCES[p].terrain));
    });
    if(!pool.length && !active) return null;
    const offset=Stats.mix(s.salt||1,tier==='ancient'?51:tier?52:size,0xb055);
    const enemy=active?.enemy||pool[(offset+s.day)%pool.length];
    const lands=open.filter(p=>this.raidPatterns[enemy].lands.includes(PROVINCES[p].terrain));
    const p=active?.province||lands[Stats.mix(offset,s.day)%lands.length];
    const label=tier==='ancient'?'고대종 토벌':tier?'재앙급 토벌':QUEST_TYPES[type].name;
    return {province:p,type,enemy,label,level:tier==='calamity'?14:tier?13:grand?11:7,size,slots:grand?3:2,
      active,done:s.raidYear?.[key]===s.day};
  },
  postMonsterRaid(key) {
    const r=this.monsterRaidPlan(key);
    if(!r || r.done || r.active) return false;
    const c=this.makeContract({province:r.province,type:r.type,issuer:'locals',enemy:r.enemy,
      title:r.label+' · '+r.enemy,level:r.level,size:r.slots*5,reqSize:4,days:1});
    c.raidSize=r.size;
    if(key!==r.size) c.raidTier=key;
    c.expires=this.state.day;
    c.reward=Math.round(c.reward*(key==='calamity'?4:key==='ancient'?3.25:key===50?2.5:1.8));
    c.rep*=2;
    this.state.contracts.unshift(c);
    this.saveManagement();
    return true;
  },

  // 첫해부터 도전할 수 있다. 진행 중인 원정은 같은 영지에 남긴다.
  ruinPlan(route) {
    const s=this.state, l=s.ledger, run=l?.vault;
    const sites=Object.keys(BOSSES).filter(p=>PROVINCES[p] && ENEMIES[BOSSES[p].enemy]?.boss);
    const completed=l?.vaults || 0;
    const p=run?.p || (sites.length ? sites[completed % sites.length] : null);
    const step=run?.step || 0;
    const risky=step===2 ? route==='treasure' : run?.risky;
    const stages=[
      ['사라진 조사대의 지도','explore',10,'조사대의 마지막 야영지에서 지하 수로의 입구를 찾는다.'],
      ['수로의 등불','escort',11,'해독사를 호위해 수문에 새겨진 두 갈래의 봉인을 읽는다.'],
      risky?['왕가의 보물고','hunt',13,'보물고의 인장을 챙긴다. 수호자가 온전한 힘으로 깨어난다.']:
        ['봉인의 역문','magic',12,'인장을 소모해 마지막 수호자의 힘을 약화한다.'],
      ['무너지는 회랑','defense',13,'석문이 열릴 때까지 조사대를 지켜 심장부로 가는 길을 연다.'],
      ['심장부의 수호자','hunt',risky?14:13,'수호자를 쓰러뜨리고 고대 유산을 회수한다.']
    ];
    const [theme,intro,extra,first,second]=this.vaultTheme(completed);
    const [name,base,lv,story]=stages[step];
    const type=(step===0?first:step===1?second:null)||base;
    const level=lv+extra;
    return {theme,p,step,name,type,level,story:intro && step<2?intro:story,risky:!!risky,guardian:step===4,
      until:l?.vaultNext||0,completed,count:risky?3:2,tier:5};
  },
  postRuin(route) {
    const s=this.state,l=s.ledger;
    if (!this.yearTurns || !this.battleMode() || s.over || !l || s.contracts.some(c=>c.ruin)) return false;
    const r=this.ruinPlan(route);
    if(!r.p || s.day<r.until || (r.step===2 ? !['seal','treasure'].includes(route) : route!=='advance')) return false;
    const c=this.makeContract({province:r.p,issuer:'locals',type:r.type,level:r.level,
      enemy:r.guardian?BOSSES[r.p].enemy:undefined, title:r.theme+' '+(r.step+1)+'/5 · '+r.name,
      noDeadline:true,size:4+this.contractSizeGrow(),reqSize:4});
    c.ruin={chain:true,step:r.step,guardian:r.guardian,risky:r.risky,count:r.guardian?r.count:0,tier:5};
    c.expires=STORY_EXPIRES;
    c.reward=Math.floor(c.reward/3);
    const run=l.vault ??= {p:r.p,step:0};
    run.card=c.id;
    s.contracts.unshift(c);
    this.saveManagement();
    return true;
  },
  finishRuin(c,won,report) {
    const s=this.state,l=s.ledger,run=l?.vault;
    if(!c.ruin?.chain || !run || run.card!==c.id || run.step!==c.ruin.step) return;
    delete run.card;
    l.vaultNext=s.day+1;
    let result;
    if(!won) result='퇴각 · 다음 해에 같은 단계 재도전';
    else if(c.ruin.guardian) {
      l.vaults=(l.vaults||0)+1;
      delete l.vault;
      l.vaultNext=s.day+3;
      result=this.vaultTheme(l.vaults-1)[0]+' 정복 · '+l.vaultNext+'년차부터 다음 유적 조사 가능';
    } else {
      if(run.step===2) run.risky=c.ruin.risky;
      run.step++;
      result='다음 해에 「'+this.ruinPlan().name+'」 단계 개방';
    }
    report.notes.push(result);
    this.rememberGuild('영지',c.title+' · '+result);
  },

  monsterBoardCard(c) {
    return c.cat === 'monster' && !c.campaign && !c.story && !c.boss && !c.capStory;
  },

  instantContract(c) {
    if (!this.yearTurns) return false;
    if (c.operation) return c.operation.stage === 'recon';
    return !c.worldJob?.duration && this.monsterBoardCard(c);
  },

  // 시간 변경과 무관하게 기존 지역 사건과 경쟁단 선점 대상은 유지한다.
  localEventContract(c) {
    if (!this.yearTurns) return false;
    if (c.operation) return c.operation.stage === 'recon';
    return !c.worldJob && !c.sealTask && !c.ruin && ['hunt', 'explore', 'magic'].includes(c.type) && c.cat === 'monster' && !c.war &&
      !c.campaign && !c.boss && !c.final && !c.scourge && !c.story && !c.capStory && !c.cultQuest &&
      c.tbHero == null && !c.tbRecruit && !c.sponsored && !c.lmFeather;
  },

  yearDuration(c, days) {
    if (!this.yearTurns) return days;
    if(c.worldJob?.duration)return c.worldJob.duration;
    if(c.invasion)return 4-this.seasonIndex();
    if (this.instantContract(c)) return 0;
    if (c.operation) return 1;
    if (c.campaign || c.final) return 2;
    if (c.war || c.cat === 'conflict') return Math.max(1, Math.min(3, Math.ceil(days / 2)));
    return Math.max(1, Math.min(2, Math.ceil(days / 3)));
  },

  contractDays(contract, units) {
    const { allMembers } = this.unitParts(units);
    let d = contract.days;
    if (allMembers.length) d += this.partyMods(allMembers).days;
    const P = PROVINCES[contract.province];
    if (P.terrain === 'forest' && this.perk('elves')) d -= 1;
    // 작은 세력의 신뢰 혜택: 흑수 — 늪지, 칸국 — 사막·오아시스 길의 초원
    if (P.terrain === 'swamp' && this.perk('marsh')) d -= 1;
    if ((P.terrain === 'desert' || (P.terrain === 'plains' && P.region === 'oasisroad')) && this.perk('khan')) d -= 1;
    return this.yearDuration(contract, Math.max(1, d));
  },

  storyHeroMissing(contract, units) {
    if (!contract.story) return false;
    return !this.unitParts(units).allMembers.some((m) => m.hero === contract.story.hero);
  },

  // ───────── 파견 ─────────
  // 한 의뢰에 보낼 수 있는 용병단 수: 일반 의뢰 1개, 결전은 의뢰에 적힌 수(2~3), 어떤 경우에도 3개까지
  assaultPenalty(c) {
    return this.yearTurns && c.operation?.stage==='assault' && c.campaign?.side==='attack'
      ? Math.max(1,Math.round(c.reward*0.2)) : 0;
  },
  expeditionCost(c) {
    const base=this.baseExpeditionCost(c);
    return base?this.directorCost(this.marketPrice(base,c.province),'expedition'):0;
  },
  baseExpeditionCost(c) {
    if(!this.yearTurns || !this.battleMode()) return 0;
    if(c.worldJob?.fee)return c.worldJob.fee;
    if(c.raidSize) return ({ancient:180,calamity:300})[c.raidTier] || 0;
    const site=this.armyProfile(c);
    if(!site) return 0;
    const supply=this.armySize(c)===50?100:50;
    return supply+(site.defender?this.siegeEngines(c).length*40:0);
  },

  dispatchSlots(contract) { if(contract.endgame)return contract.campaign.slots; if(contract.raidSize) return contract.raidSize===50?3:2; return Math.min(contract.kings ? KINGS_SLOTS : MAX_DISPATCH, contract.campaign ? contract.campaign.slots : 1); },
  salvageOffer(c) {
    if(!this.yearTurns || c.ruin || !(c.level>=5) || this.supplyLevel()<15)return null;
    return c.level>=8 ? {chance:0.25,tier:4} : {chance:0.15,tier:3};
  },
  dispatch(contractId, units) {
    const s = this.state;
    const c = s.contracts.find((x) => x.id === contractId);
    // 열어 둔 파견 창의 의뢰가 그새 내려갔으면 (봉인이 바뀐 봉인 강화 등, M7) 알린다
    if (!c && units.length) return this.toast('이 의뢰는 이미 게시판에서 내려가 맡을 수 없습니다.');
    if (!c || !units.length || this.storyHeroMissing(c, units)) return;
    if(c.worldJob&&(c.expires<s.day||!this.worldOffers().some(j=>this.worldMatch(j,c.worldJob)))){
      s.contracts=s.contracts.filter(x=>x!==c);this.toast('상황이 바뀌어 작전이 취소됐습니다.');return this.emit();
    }
    if(c.invasion && (s.day!==c.invasion.year||this.defenseLine(c)?.sent!==c.invasion.slot))
      return this.toast('이미 마감된 방위 구역입니다.');
    if(c.sealTask){
      const q=this.sealPlan(c.sealTask.f);
      if(!q||q.wait||q.key!==c.sealTask.key||q.step!==c.sealTask.step)return this.toast('봉인 상태가 바뀌었습니다.');
    }
    if(c.feudId && (s.feud?.start!==c.feudId || !this.feudValid(s.feud) || s.day>=s.feud.end))
      return this.toast('영지전이 끝났습니다.');
    if(c.order?.revenge && (this.rivalInBattle(c)?.name!==c.order.revenge || !this.rivalInBattle(c)?.feud)){
      s.contracts=s.contracts.filter(x=>x!==c);
      this.toast('복수 대상이 전선을 떠났거나 원한이 해소되었습니다.');
      return this.emit();
    }
    if (this.oathCalamity(c.target)) {
      s.contracts = s.contracts.filter((x) => x.id !== contractId);
      this.toast('서약한 재앙을 상대로 출격할 수 없습니다.');
      return this.emit();
    }
    if (c.cultQuest && !this.cultQuestEligible(c)) {
      s.contracts = s.contracts.filter((x) => x.id !== contractId);
      if (c.cultQuest === 'oathCapital') this.cultBoard();
      this.toast('조건이 바뀌어 이 의뢰를 맡을 수 없습니다.');
      return this.emit();
    }
    const stale = c.lmFeather && this.lmStale(c);
    if (stale) {
      // 세계 2 봉인 강화 의뢰인데 그 봉인이 그새 금이 가거나 공명·붕괴했다 (M7): 게시판에서 내리고 출격을 막는다 (보통은 그날 fillContracts·불러오기가 이미 내린다)
      s.contracts = s.contracts.filter((x) => x.id !== contractId);
      this.toast(`${this.lmStaleWhy(stale)}. 이 봉인 강화 의뢰는 맡을 수 없어 게시판에서 내렸습니다.`);
      return this.emit();
    }
    if (this.capStale(c)) {
      // 그 대장이 맞수 합류로 떠났다 (Q58: 옛 저장에 남은 재게시 카드)
      s.contracts = s.contracts.filter((x) => x.id !== contractId);
      const C = CAPTAINS[c.capStory.key];
      this.toast(`${C.name}${josa(C.name, '은', '는')} 더는 길드에 들어올 생각이 없어 이 영입 의뢰는 맡을 수 없습니다. 게시판에서 내렸습니다.`);
      return this.emit();
    }
    if (this.deadTarget(c)) {
      // 옛 저장 등에 남은, 상대나 의뢰주가 이미 사라진 의뢰 (QA Q8·Q9)
      s.contracts = s.contracts.filter((x) => x.id !== contractId);
      const gone = FACTIONS[this.deadIssuer(c) ? c.issuer : c.target].name;
      this.toast(`${gone}${josa(gone, '은', '는')} 이미 사라져 이 의뢰는 맡을 수 없습니다. 게시판에서 내렸습니다.`);
      return this.emit();
    }
    if (c.operation && (c.expires < s.day || !this.siegeActive(c))) {
      s.contracts = s.contracts.filter(x => x.campaign?.id !== c.campaign.id);
      this.toast('전황이 바뀌어 공략전이 종료되었습니다.');
      return this.saveManagement();
    }
    const slots = this.dispatchSlots(c);
    if(units.some(u=>!this.canDeployFrom(this.company(u.companyId),c)))return this.toast(c.endgame?'대기 중인 대장이 있고 다른 전선을 돌파하지 않은 직속 부대가 필요합니다.':'담당 거점에 배치된 용병단만 출격할 수 있습니다.');
    if (units.length > slots) return this.toast(`이 의뢰에는 용병단을 ${slots}개까지만 보낼 수 있습니다. (직속·외부 합계, 최대 ${MAX_DISPATCH}개)`);
    const { own, ext, allMembers } = this.unitParts(units);
    if (own.some((o) => o.c.missionId || !o.ms.length) || ext.some((e) => e.missionId)) return;
    if (own.some((o) => o.ms.length > SQUAD_MAX || o.ms.some((m) => m.companyId !== o.c.id))) return;
    if (allMembers.some((m) => m.status !== 'idle')) return;
    if(c.worldJob&&!own.some(o=>o.ms.length))return this.toast('직속 단원이 필요합니다.');
    if(c.invasion && (!own.length||!own[0].ms.includes(this.leader(own[0].c))))return this.toast('직속 대장과 부대가 필요합니다.');
    if(c.endgame){
      const ids=own.map(o=>o.c.id);
      if(ids.length!==slots || new Set(ids).size!==slots || units.length!==slots ||
          own.some(o=>!o.ms.includes(this.leader(o.c))) || new Set(allMembers).size!==allMembers.length)
        return this.toast('대장이 포함된 서로 다른 직속 '+slots+'개 부대가 필요합니다.');
      c.endgame.teams=ids;
    }
    if (c.kings && ext.length) return this.toast('최종 결전에는 직속 용병단만 보낼 수 있습니다.');   // 사천왕 결전 (시안 §4.1)
    const refused = ext.find((e) => this.extRefusal(e, c));
    if (refused) return this.toast(`「${refused.name}」: ${this.extRefusal(refused, c)}`);
    const chance = this.successChance(c, units);
    const days = this.contractDays(c, units);
    const expedition=this.expeditionCost(c);
    if(expedition && s.gold<expedition) return this.toast('원정비 '+expedition+'금이 필요합니다.');
    if(c.raidSize && !c.endgame) {
      if(c.expires<s.day || s.raidYear?.[c.raidTier||c.raidSize]===s.day) return this.toast('올해 모집이 끝난 공격대입니다.');
      (s.raidYear??={})[c.raidTier||c.raidSize]=s.day;
    }
    s.contracts = s.contracts.filter((x) => x.id !== contractId && (!c.campaign || !x.campaign || x.campaign.id !== c.campaign.id));
    if(this.yearTurns && c.war){
      const front=this.warFront(this.war(c.issuer,c.target));
      if(front)c.frontId=front.id;
    }
    const mission = { id: s.nextId++, contract: c, units: units.map((u) => ({ ...u })), startDay: s.day, ...(this.yearTurns?{startSeason:this.seasonIndex(),marchCost:this.marchFatigue(days,c)}:{}), ...this.tripDate(days), chance };
    const penalty=this.assaultPenalty(c);
    if(penalty) mission.assaultPenalty=penalty;
    if(expedition) {
      s.gold-=expedition;
      if(s.accounts) s.accounts.expedition=(s.accounts.expedition||0)+expedition;
      mission.expedition=expedition;
      this.log(c.title+' 원정비 −'+expedition+'금');
    }
    mission.refStar = this.boldStar();   // 길드 기준 ★ 을 떠날 때 굳힌다 (도박꾼 계열 과제, js/captains.js)
    // 전투 입력을 지금(출격 피로가 붙기 전) 굳혀 둔다: mission.spec, mission.est (js/muster.js). 아직은 그림자 — 결과는 chance 가 정한다.
    if (this.freezeMission) this.freezeMission(mission, c, units);
    // 판정 시드: 전투가 정하는 출격(spec.bm)은 편성의 전투 시드를 쓴다. 전투 모드라도 편성을 굳히지 못했으면 판정 시드를 둔다 (Q35)
    if (mission.spec?.bm) mission.deathRule = 2; // 이전 저장에서 이미 출격한 임무는 종전 조건 유지
    if (!mission.spec?.bm) mission.rseed = this.rollMissionSeed(mission);
    // 전리품 등급도 떠날 때 정한다 (Q36): 귀환 전 명성·유통망(옛 대장간)이 바뀌어도 이 출격의 보상 등급은 같다.
    mission.lootTier = this.shopMaxTier();
    // Freeze the salvage offer with the mission. Old departures keep their original odds.
    const salvage=this.salvageOffer(c);
    if(salvage)mission.salvage=salvage;
    if(c.localRate!=null){
      const value=Math.min(8,this.localLoad(c.province)+1);
      (s.jobLoad??={})[c.province]={year:s.day,value};
      if(s.accounts)s.accounts.discount=(s.accounts.discount||0)+c.localDiscount;
    }
    if(c.sealTask)c.sealTask.started=s.day;
    if(c.invasion)this.defenseLine(c).sent++;
    s.missions.push(mission);
    own.forEach((o) => { o.c.missionId = mission.id; });
    ext.forEach((e) => {
      e.missionId = mission.id;
      // 동조 세력을 치는 의뢰는 마지못해 따른다
      if (e.disposition === 'faction' && e.sympathy === c.target) e.loyalty = Math.max(0, e.loyalty - 10);
    });
    allMembers.forEach((m) => {
      m.status = 'quest'; m.missionId = mission.id; m.lastQuest = s.day;
      m.fatigue = Math.min(100, m.fatigue + (mission.marchCost ?? this.marchFatigue(days,c)));   // 괴물·치안 5, 일반 출격 10 + 7×기간에 시설 보정
    });
    const names = [...own.map((o) => o.c.name), ...ext.map((e) => e.name)].join(', ');
    this.log('[' + c.title + '] ' + names + ' 출격. (' + (days ? this.tripTime(days) + ' 소요' : '즉시 귀환') + ')');
    if (!days) {
      s.missions = s.missions.filter(x => x.id !== mission.id);
      this.resolveMission(mission);
    }
    this.saveManagement();
    return true;
  },

  // ───────── 판정 ─────────
  rollMissionSeed(mission) {
    const c = mission.contract;
    // 의뢰에 이미 저장된 값과 출격 기록만 읽는다. 세계 난수는 출격할 때 쓰지 않는다.
    return Stats.mix(0x726f6c6c, this.state.salt || 0, mission.id, c.id, mission.startDay,
      c.req || 0, c.reward || 0, c.expires || 0, Math.round(mission.chance * 1e6),
      ...mission.units.map((u) => u.companyId));
  },

  // 귀환 후처리의 난수열 (Q35): 출격 때 굳힌 임무 시드 × 쓰임새(tag) × 임무 번호 × 대상 번호(단원·용병단).
  // 귀환하는 날 세계 난수(Math.random)가 어디까지 흘렀는지와 무관하다 — 귀환 전 저장을 다시 열거나 전날 신병을 뽑아도 같은 결과.
  // 쓰임새·대상마다 따로라서 굴림 하나가 늘거나 줄어도 다른 굴림이 밀리지 않는다. 옛 저장의 출격(시드 없음)은 출격 기록에서 다시 만든다.
  // 쓰는 tag: 0x726f6c6c(전투 출격의 옛 판정 seeded — 예약, 다른 데 쓰지 말 것) 0xdea7 사망 0x67726f 성장 0x65786c 외부단 레벨 0x657870 발각
  //   0x77726c (옛 대륙의 세력·재앙 연쇄, 2026-12-02 에 없앰 — 예약, 다시 쓰지 말 것) 0x6c6f6f 전리품 0x73686f 연출 시드 0x6a6f69 대장 합류. 0x736176 의무실이 살린 단원의 부상 기간 (새 규칙 판). 새 굴림은 새 tag 를 쓴다.
  missionRng(mission, tag, ...ids) {
    const base = mission.spec?.bm ? mission.spec.seed : (mission.rseed ?? this.rollMissionSeed(mission));
    return Stats.rng(Stats.mix(base, tag, mission.id, ...ids));
  },

  // 전투 재생 해시(Stats.KN)와 분리한 귀환 시점의 기본 전사율.
  battleDeathRisk(special, outcome, rule = 2) {
    if (outcome === 'disaster') return special ? Stats.KN.DEATH_P : rule === 2 ? 0.16 : rule === 1 ? 0.10 : 0;
    if (outcome !== 'fail') return 0;
    if (rule === 2) return special ? 0.10 : 0.06;
    return rule === 1 ? (special ? 0.05 : 0.03) : 0;
  },

  resolveMission(mission) {
    const s = this.state;
    const c = mission.contract;
    // 판정의 값은 출격 시드에서, 공유 난수의 소비 위치는 옛 방식 그대로다 (C14/C20).
    // 전투가 정하는 출격(spec.bm)은 이 굴림으로 결과를 정하지 않는다 (배신 자리의 소비뿐). 전투를 돌리지 못한 판의 옛 판정만 이 값을 쓴다.
    const seeded = Stats.rng(mission.spec?.bm ? Stats.mix(mission.spec.seed, 0x726f6c6c, mission.id) : (mission.rseed ?? this.rollMissionSeed(mission)));
    const resultRoll = () => { Math.random(); return seeded(); };
    const { own, ext, allMembers } = this.unitParts(mission.units);
    const report = { quest: c, outcome: null, gold: 0, rep: 0, members: [], ext: [], standing: [], control: [], notes: [], companies: [], day: s.day };   // L11: day — 귀환한 날 (보고서의 부상 줄이 같은 날 회복을 반영하는지 가린다, 표시용)

    // 결전에서 충성도가 바닥난 외부 용병단은 배신할 수 있다
    let chance = mission.chance;
    if (c.campaign) {
      const battle = !!mission.spec?.bm;
      // 옛 전투 저장은 출격 때 배신 표시가 없으므로 처음 정산할 때 같은 시드로 채운다.
      if (battle && !mission.spec.betrayalsFixed) mission.spec = this.battleBetrayalSpec(mission.spec, c, mission.id, ext);
      const traitors = battle ? new Set(mission.spec.groups.filter((g) => g.kind === 'ext' && g.betray).map((g) => g.companyId)) : null;
      ext.forEach((e) => {
        // 옛 귀환 경로의 공유 난수 소비 자리만 유지한다. 전투의 배신 여부는 굳힌 편성을 따른다.
        const draw = e.loyalty < 25 ? resultRoll() : null;
        if (battle ? traitors.has(e.id) : draw != null && draw < 0.35) {
          chance -= 0.25;
          e.loyalty = 0;
          report.notes.push(`「${e.name}」${josa(e.name, '이', '가')} 결전 도중 ${FACTIONS[c.target].name} 편으로 돌아섰습니다!`);
          this.log(`배신! 「${e.name}」${josa(e.name, '이', '가')} 결전 도중 ${FACTIONS[c.target].name} 편으로 돌아섰습니다.`, 'bad');
          e.betrayed = true;
        }
      });
    }

    const mods = this.partyMods(allMembers.length ? allMembers : []);
    if (this.perk('jarls') && (PROVINCES[c.province] || {}).terrain === 'frost') mods.injury *= 0.7; // 세계 2 야를 연맹 신뢰: 설원 의뢰 부상 -30%
    // 전투 패시브 (P2): 굴림 판정의 부상·사망 배율 (§6 — 보호류·회복류·부활). 전투가 정하는 출격(spec.bm)은 패시브가 전투 안에서 이미 일했다
    // 정예 부관 「계약 전문가」: 보상 금화 +10% → +15% (§5.3, 두 방식 모두)
    own.forEach((o) => {
      if (!(mission.spec && mission.spec.bm)) { const pr = this.passiveRollOf(o.c, o.ms, c); mods.injury *= pr.injury; mods.death *= pr.death; mods.great *= pr.great; }
      if (o.ms.some((m) => m.elite && m.trait === 'broker' && this.isAide(m, o.c) && this.hasAideKit(m))) mods.gold += 0.05;
    });
    // 명소의 길드 혜택 (그 지역에서 한 의뢰): 보물 확률 +, 죽음 확률 -, 경험치 +
    const lmx = this.lmMission(c);
    mods.loot += lmx.loot; mods.death *= lmx.death;
    // 전투 모드(Game.RESOLVE === 'battle'): 굳혀 둔 편성의 전투가 결과를 정한다 (js/muster.js battleResolve). 그 밖에는 오늘의 판정 그대로
    // 결과를 정하는 방식은 출격한 때의 것이다 (검증 7번): 전투 모드에서 굳힌 편성(spec.bm)만 전투가 정하고, 'roll' 때 떠난 출격은 모드를 바꿔도 판정으로 끝난다
    const fought = mission.spec && mission.spec.bm ? this.battleResolve(mission, report, mods) : null;
    // 검수 3-3 (Q115 남은 곳): 전투로 정할 출격인데 편성으로 전투를 돌리지 못했다 (battleResolve 의 catch — 불러올 때 못 알아본 상한 편성). 말없이 굴림 판정으로 바뀌지 않게 일지 한 줄
    if (!fought && mission.spec && mission.spec.bm && typeof Battle !== 'undefined' && Battle.run) this.log(`[${c.title}] 저장된 편성 기록으로 전투를 치르지 못해, 이 출격만 예전 확률 판정으로 결과를 정했습니다.`, 'bad');
    // 궁극기가 터졌으면 보고서에 한 줄씩 (P3): 우리 대장 / 적의 이름 있는 대장
    // 굴림 모드는 결과를 굴림이 정하고 재생은 연출이라, 재생에서 터진 궁극기는 보고서를 열 때 붙인다 (js/battle.js play → report.replayUlts, js/ui.js missionReport)
    if (fought && report.battle && report.battle.ults) report.battle.ults.forEach((x) => { const t = ultNote(x); if (t) report.notes.push(t); });
    let outcome;
    if (fought) outcome = fought.verdict.outcome;
    else {
      const roll = resultRoll();
      if (roll < chance * 0.25 * mods.great) outcome = 'great';
      else if (roll < chance) outcome = 'success';
      else if (roll > chance + (1 - chance) * 0.75 && chance < 0.6) outcome = mods.noDisaster ? 'fail' : 'disaster';
      else outcome = 'fail';
    }
    const won = outcome === 'great' || outcome === 'success';
    report.outcome = outcome;
    report.seed = randBy(this.missionRng(mission, 0x73686f), 1, 1e9); // 전투 연출용 시드 (옛 재생용. 전투 모드는 report.battle.spec 을 그대로 재생한다). 다시 열어도 같은 연출 (Q35)
    // MOR: 굴림 판(주인 결정 12-09 4): 판정 공식은 그대로, 재생(js/battle.js findBattle)·끝 띠·까닭 줄만 사기 규칙 — 사기 규칙을 켠 뒤 굴린 보고서에 표시
    if (!fought && typeof Morale !== 'undefined' && Morale.on()) report.mr = 1;
    // 그림자 전투: 굳혀 둔 편성으로 능력치 전투를 한 번 돌려 report.shadow 에 적는다 (결과·화면·난수와 무관, js/muster.js)
    if (!fought && this.shadowResolve) this.shadowResolve(mission, report, mods);
    const fates = fought ? fought.fates || this.fatesOf(fought.spec, fought.rec) : null;   // 사천왕 결전: 두 단계를 합친 결말 (한 번이라도 쓰러지면 쓰러짐)
    const contrib = fought && this.contribOf ? fought.contrib || this.contribOf(fought.spec, fought.rec) : null;   // 보고서 표시 전용 (피해·처치·치유)
    // 사천왕 결전: 쓰러뜨린 간부는 다시 나오지 않는다 (각개 전투에서 꺾었거나 토벌전에서 쓰러뜨림 — 주인 12-05). 토벌전에 져도 남는다
    if (fought && fought.kingsDown && report.final) {
      const kd = s.kingsDown || (s.kingsDown = {}), cal = report.final.cal;
      kd[cal] = [...new Set([...(kd[cal] || []), ...fought.kingsDown])].sort();
      this.kingsNotes(report);
    }
    const KB = Stats.KN;

    // 금화: 외부 용병단 몫을 전력 비율대로 떼어 준다
    if (won) {
      let gold = c.reward * (outcome === 'great' ? 1.5 * mods.greatGold : 1) * mods.gold;
      const total = this.unitsPower(c, mission.units) || 1;
      let share = 0;
      ext.filter((e) => !e.betrayed).forEach((e) => { share += gold * (this.extPower(e, c.type) / total) * (e.share / 100); });
      report.share = Math.round(share);
      report.gold = Math.round(gold - share);
      report.rep = Math.round(c.rep * (outcome === 'great' ? 1.5 : 1));
      s.stats.completed++;
      // 보물 사냥: 나오는지·무엇인지·능력치 모두 임무의 전리품 난수열에서 (Q35)
      const lootRoll = this.missionRng(mission, 0x6c6f6f);
      if (c.ruin) {
        const roll = this.missionRng(mission, 0x715);
        let pool=Object.keys(ITEM_BASES);
        for (let i=0; i<c.ruin.count; i++) {
          const item = this.makeItem(pickBy(roll, pool), c.ruin.tier, roll);
          if(c.ruin.guardian) {
            pool=pool.filter(k=>ITEM_BASES[k].slot!==item.slot);
            item.set=['dawn','dusk','tide'][(s.ledger.vaults||0)%3];
            item.name='왕묘의 '+this.setNames[item.set]+' · '+item.name;
            for(const k of Object.keys(item.bonus)) item.bonus[k]=Math.ceil(item.bonus[k]*1.15);
          }
          s.inventory.push(item);
          report.notes.push('유적 발굴 · '+item.name+' 획득');
        }
      }
      const drop=lootRoll();
      if (drop < mods.loot) {
        const it = this.makeItem(pickBy(lootRoll, Object.keys(ITEM_BASES)), mission.lootTier || this.shopMaxTier(), lootRoll);
        s.inventory.push(it);
        report.notes.push(`전리품: 「${it.name}」 획득`);   // L9 E7: 의뢰 종류와 무관한 확률 전리품 (지역 보스·영웅 고유 보상은 따로)
      }else if(mission.salvage && drop<mods.loot+mission.salvage.chance){
        const item=this.makeItem(pickBy(lootRoll,['sword','bow','staff','dagger','mace','plate','leather','robe']),mission.salvage.tier,lootRoll);
        s.inventory.push(item);
        report.notes.push('회수 장비 · '+item.name+' 획득');
      }
    } else if (fought) {
      // 전투 모드: 무찌른 적 전력만큼 보수를 받는다 (실패 10% + 비율 × 0.5, 대참사는 비율 몫만). 패배 뒤 한 주는 탈주가 없다
      // 질서 있게 물러난 판(end 'retreat')은 우리 단원이 모두 쓰러졌어도(수습만 물러남) 기본 몫을 받는다 (검증 7번)
      // MOR: 사기 규칙 전투(spec.mr)의 90초 시간 끝은 패배 그대로, 질서 있는 후퇴로 친다 (주인 결정 12-09 2 — 기본 몫·의욕 ×0.5). 옛 편성은 옛 그대로
      const orderly = fought.rec.end === 'retreat' || (fought.spec.mr && fought.rec.end === 'time');
      report.gold = mission.assaultPenalty ? -mission.assaultPenalty : Math.round(c.reward * ((outcome === 'fail' || orderly ? KB.LOSS_PAY : 0) + KB.LOSS_PAY_SHARE * fought.share));
      report.rep = -Math.round(this.repLossBase(c) * (outcome === 'disaster' ? 0.6 : 0.3));
      // 패배 보수는 늘 나눠 적는다 (주인 결정 7, Q16 P3): 기본 몫(실패·질서 있는 후퇴)과 꺾은 적 전력의 몫. 전멸(대참사, 후퇴 아님)은 꺾은 몫만
      const pct = Math.round(fought.share * 100);
      if (mission.assaultPenalty) {
        report.notes.push('공략전 결전 패배 · 보수 없이 배상금 '+mission.assaultPenalty+'금 지불 (계약 보수의 20%)');
      } else if (c.sealBounty) {
        report.gold=0;
        report.notes.push(c.invasion||c.sealTask?'작전 실패 · 보수 없음':'재해 토벌 실패 · 봉인을 닫아야 보수가 지급됩니다.');
      } else if (outcome === 'fail' || orderly) {
        const base = Math.round(c.reward * KB.LOSS_PAY);
        report.notes.push(`패배 보수 금화 ${report.gold} — 기본 몫 ${base}(보수 ${Math.round(KB.LOSS_PAY * 100)}%) + 꺾은 적 전력 약 ${pct}%에 대한 몫 ${report.gold - base}.`);
      } else report.notes.push(`패배 보수 금화 ${report.gold}: ${fought.rec.end === 'wipe' ? '아군 전멸이라' : fought.spec.mr && fought.rec.end === 'rout' ? '지휘할 사람 없이 패주해' : '질서 있게 후퇴하지 못해'} 기본 몫은 없고 꺾은 적 전력 약 ${pct}%의 몫만 받았습니다.`);   // L12: 전멸이 아닌 패주·대실패는 그 까닭으로, L11: 반올림한 비율이라 「약」
      // 유예 주간은 GRACE_EVERY 일에 한 번만 새로 열린다 (연달아 지는 동안 끝없이 이어지지 않게)
      if (!s.graceStart || s.day >= s.graceStart + KB.GRACE_EVERY) {
        s.graceStart = s.day; s.graceUntil = s.day + (this.yearTurns ? 1 : KB.GRACE_DAYS);
        // 다음 정산에 낼 돈이 모자라 보이면 보고서에서 바로 알린다 (주인 결정 7: 일지에만 있어 놓치기 쉬웠다, Q16)
        if (s.gold + report.gold < this.memberPaydayTotal()) report.notes.push(`유예 주간(${s.graceUntil}일까지): 정산할 금화가 모자라도 단원이 떠나지 않습니다. 못 준 주급은 「미룬 주급」으로 남아 다음 정산에 함께 냅니다.`);
      }
      s.stats.failed++;
    } else {
      report.gold = mission.assaultPenalty ? -mission.assaultPenalty : !c.sealBounty && outcome === 'fail' ? Math.round(c.reward * 0.1) : 0;
      if(mission.assaultPenalty) report.notes.push('공략전 결전 패배 · 배상금 '+mission.assaultPenalty+'금 지불');
      report.rep = -Math.round(this.repLossBase(c) * (outcome === 'disaster' ? 0.6 : 0.3));
      s.stats.failed++;
    }
    this.settleRival(c, won, report);
    if(c.ruin?.chain) this.finishRuin(c,won,report);
    if (this.yearTurns) {
      if(won){
        if(own.length>=2)this.directorFeat('veteran');
        if(c.invasion)this.directorFeat('shield');
        this.chapterReward(mission,c,allMembers,report);
      }
      this.resolveGuildEncounter(mission,won,report);
      this.regionalResult(c,won,report);
    }
    if (s.accounts) s.accounts.reward += report.gold;
    if(mission.expedition) {
      report.expedition=mission.expedition;
      report.notes.push('출격 시 원정비 '+mission.expedition+'금 지불 · 순수입 '+(report.gold-mission.expedition)+'금');
    }
    s.gold += report.gold;
    const rep0 = s.rep;
    s.rep = Math.max(0, s.rep + report.rep);
    // L12: 명성 0 바닥에 막히면 보고서·일지에는 실제 변화를 적는다 (명목 손실은 repNom 에 — 표시용)
    if (s.rep - rep0 !== report.rep) { report.repNom = report.rep; report.rep = s.rep - rep0; }

    // 영지 함락으로 전쟁이 끝나기 전에 마지막 출전의 공헌도 정산한다.
    if(this.yearTurns){
      this.officerResults(fought,won,report);
      this.fieldResult(c,won,report,fought);
    }
    // 세력 영향
    if (c.operation && c.operation.stage !== 'assault') this.siegeReturn(c, won, report);
    else if(c.frontId && this.war(c.issuer,c.target)?.front?.id!==c.frontId)
      report.notes.push('종전 후 귀환 · 전황과 공헌은 변하지 않습니다.');
    else this.applyContractEffects(c, outcome, report, this.missionRng(mission, 0x657870));

    // 직속 단원
    // 새 규칙 판: 늦은 별 항 + k × max(0, 별 − from)² (lvT().missionXp.late — 옛 표는 k 0)
    const MX = this.lvT().missionXp, late = MX.late && MX.late.k ? MX.late.k * Math.pow(Math.max(0, c.level - MX.late.from), 2) : 0;
    const baseExp = (MX.base + c.level * MX.perStar + late) * (this.perk('clans') ? 1.2 : 1) * lmx.xp;
    const expMul = { great: 1.5, success: 1, fail: 0.5, disaster: 0.3 }[outcome];
    const injuryBase = { great: 0.05, success: 0.15, fail: 0.4, disaster: 0.7 }[outcome];
    const dead = [];
    const special = fought && this.specialBattle(c);
    const risk = fought ? this.battleDeathRisk(special, outcome, mission.deathRule ?? 0) : 0;
    // 의무실 (새 규칙 판, facT().infirmary): 부상·사망 확률 × (1 − 0.1×단계). 옛 표는 × 1 (그대로)
    // A mapped evacuation route helps survivors on subsequent defeats at this front only.
    const rescue=!won?this.frontRescue(c):0;
    const injCut = this.infirmaryCut('injury'), deathCut = this.infirmaryCut('death');
    const students = this.yearTurns && this.course('academy',1) ?
      new Set(allMembers.filter(m=>allMembers.some(a=>a.companyId===m.companyId && a.level>m.level))) : null;
    allMembers.forEach((m) => {
      const r = { id: m.id, name: m.name, cls: m.cls, look: m.look, exp: 0, levelUp: false, injury: 0, dead: false, company: m.companyId };
      m.missionId = null; m.status = 'idle'; m.quests++;
      if (this.yearTurns) {
        if (this.isCaptain(m)) m.commandRuns = (m.commandRuns || 0) + 1;
        else if (this.isAide(m) && this.hasAideKit(m)) m.aideRuns = (m.aideRuns || 0) + 1;
      }
      if (m.quests === 1 || m.quests % 10 === 0) this.careerEvent(m, m.quests + '번째 출격 · ' + c.title);
      if (won && m.hero) m.bond += HEROES[m.hero].faction && this.standing(HEROES[m.hero].faction) >= 45 ? 2 : 1;
      // 전투 모드: 실제로 쓰러진 단원만 다치거나(죽거나) 한다. 편성에 들지 못한 단원(옛 저장의 큰 용병단)은 서 있던 것으로 본다
      const f = fates ? (fates.get(m.id) || { fate: 0, hp: 100 }) : null;
      if (f) { r.down = f.fate === 1; r.fled = f.fate === 2; }
      const cb = contrib && contrib.get(m.id);
      if(this.yearTurns) this.equipmentRecord(m,cb,c,won,report);
      if (cb) r.bt = cb;   // 표시 전용: 보고서의 「피해 · 처치 · 치유」 줄 (js/ui.js missionReport)
      let deathChance = (outcome === 'disaster' ? 0.3 : 0) * mods.death;
      // 전투 모드에서는 쓰러진 단원만, 용병단별 최대 한 명까지.
      if (f) deathChance = f.fate === 1 && !dead.some((d) => d.company === m.companyId)
        && s.mercs.length > KB.GUILD_FLOOR ? risk * mods.death : 0;
      if (this.isCaptain(m)) deathChance = 0; // 용병대장은 쓰러져도 죽지 않는다 (대신 크게 다친다)
      if (this.hasTrait(m, 'sturdy')) deathChance *= 0.6;
      if (this.hasFx(m)) deathChance *= this.traitFx(m, 'death');
      // 전투 모드의 사망 굴림은 임무·단원별 난수열 (부상과 같은 방식, Q35). 옛 판정은 확률이 0 이어도 판정 난수열에서 굴린다 (순서 유지)
      const deathRoll = f ? this.missionRng(mission, 0xdea7, m.id) : resultRoll;
      const dRoll = !f || deathChance > 0 ? deathRoll() : 1;
      // 의무실 (새 규칙 판): 같은 굴림을 줄인 확률과 견준다. 옛 확률로는 전사였던 단원(saved)은 살아남아 크게 다치고, 공용 난수(옛 판정 난수열·Math.random)를
      // 더 쓰지 않는다 — 옛 판정에서 전사한 단원이 쓰지 않던 자리라 세계 난수 흐름이 의무실 단계로 갈리지 않는다. 옛 표는 deathCut 1 이라 saved 가 없다
      const saved = dRoll < deathChance && !(dRoll < deathChance * deathCut);
      if (dRoll < deathChance * deathCut) {
        r.dead = true;
        dead.push(r);
        s.stats.fallen++;
        this.careerEvent(m, c.title + ' · 전사');
        if(this.yearTurns)this.serviceBook(m).lastField=c.province;
        const lost=this.yearTurns&&this.loseRelic(m,c,report);
        this.archiveCareer(m, '전사');
        if (m.hero) s.heroes[m.hero].dead = true;
        this.removeMerc(m, `[${c.title}]에서 전사했습니다... ${lost?"유품 한 점이 전장에 남았습니다.":"유품(장비)은 창고로 돌아왔습니다."}`, 'bad');
        report.members.push(r);
        return;
      }
      r.exp = Math.round(baseExp * expMul);
      const tuition = this.apprenticeBonus(m, 'mission');
      if (tuition) r.tuition = tuition;
      const cu = this.catchUpMul(m, 'mission');
      if (cu > 1) { r.cu = Math.round(cu * 100) / 100; r.exp = Math.round(r.exp * cu); }   // 「선배들의 지도」 (보고서 표시용 배율, gainExp 와 같은 반올림)
      const xo = {};   // L11: 보고서의 경험치는 특성 배율(천재 등)·상한까지 반영한 실제 증가량 (gainExp 가 채운다 — 적용량은 그대로)
      r.levelUp = this.gainExp(m, Math.round(baseExp * expMul * (students?.has(m)?1.25:1)), this.missionRng(mission, 0x67726f, m.id), 'mission', xo);   // 대장 성장 굴림도 임무·단원별 (Q35)
      r.exp = xo.exp;
      if(xo.tuition!=null)r.tuition=xo.tuition;
      if (xo.lost > 0) r.expCap = xo.gain;   // L11: 상한에 막혀 버려진 몫이 있다 (받을 양 gain 중 r.exp 만 쌓임)
      if (f) {
        // 전투 모드의 부상 (설계 6장): 쓰러짐 — 이기면 0.6, 지면 0.9 (대참사 +2일), 서 있었지만 체력 25% 미만 — 0.3 (1~2일), 물러남 — 없음.
        let inj = f.fate === 1 ? (won ? KB.INJ_WIN : KB.INJ_LOSE) : f.fate === 0 && f.hp < 25 ? KB.INJ_LOW : 0;
        inj *= mods.injury;
        if (this.hasTrait(m, 'sturdy') || this.hasTrait(m, 'coward') || m.trait === 'northknight') inj *= 0.5;
      if (this.hasFx(m)) inj *= this.traitFx(m, 'injury');
        // 의무실은 실제 부상 굴림(injuryRoll)에만 붙는다: 공용 난수 소비는 옛 확률 그대로 (세계 난수 흐름이 의무실 단계로 갈리지 않게)
        let injEff = inj * injCut * (1-rescue);
        // 죽지 않은 단원: 대장이든, 특별하지 않은 전투든, 길드 인원 하한·용병단당 한 명 규칙에 막혔든 (설계 6장 규칙 5) 반드시 다친다
        if (f.fate === 1 && outcome === 'disaster') inj = injEff = 1;
        let dm = { great: 6, success: 2, fail: -6, disaster: -12 }[outcome];
        if (!won && (fought.rec.end === 'retreat' || (fought.spec.mr && fought.rec.end === 'time'))) dm = Math.round(dm * KB.RETREAT_MORALE);   // 질서 있게 물러났다 (대참사도: 남은 수습이 데리고 물러났다). MOR: 사기 규칙 전투의 시간 끝도
        const mo0 = m.morale;
        if (dm > 0 || !mods.noMoraleLoss) this.changeMorale(m,dm<0&&own.length>1&&this.directorHas('veteran')?dm*.8:dm);
        if (fought.spec.mr) r.dm = m.morale - (mo0 ?? 65);   // MOR: 보고서의 단원별 「의욕 −3」 (보이기만 — 사기 규칙 전투의 보고서에만 적는다)
        if (saved) inj = injEff = 1;   // 의무실이 살린 단원: 반드시 다친다 (공용 난수는 쓰지 않는다 — 위)
        if (inj > 0) {
          // 공용 난수는 옛 부상 굴림과 그 굴림이 열던 기간 굴림 자리에만 소비한다.
          // 실제 부상 여부와 기간은 출격 시드·단원별 난수열을 쓴다.
          if (!saved && Math.random() < inj) Math.random();
          const injuryRoll = Stats.rng(Stats.mix(fought.spec.seed, 0x696e6a, m.id));
          if (injuryRoll() < injEff) {
            const duration = injuryRoll();
            r.injury = f.fate === 1 ? 2 + Math.floor(duration * 3) + (outcome === 'disaster' ? 2 : 0) : 1 + Math.floor(duration * 2);
            if (mods.healHalf) r.injury = Math.ceil(r.injury / 2);
            if(rescue && !saved) r.injury=Math.max(1,r.injury-(rescue>=.3?2:1));
            m.status = 'injured'; m.injury = r.injury;
          }
        }
        report.members.push(r);
        return;
      }
      let inj = injuryBase * mods.injury;
      if (this.hasTrait(m, 'sturdy') || this.hasTrait(m, 'coward') || m.trait === 'northknight') inj *= 0.5;
      if (this.hasFx(m)) inj *= this.traitFx(m, 'injury');
      // 의무실 (새 규칙 판): 줄인 확률 injEff 는 같은 굴림(ir)과 견준다. 공용 난수 소비(부상 굴림 + 옛 확률로 다쳤을 때의 기간 굴림)는 옛 확률 inj 그대로 —
      // 전투 판정과 같이 세계 난수 흐름이 의무실 단계로 갈리지 않는다 (옛 표는 injEff === inj)
      let injEff = inj * injCut;
      if (this.isCaptain(m) && outcome === 'disaster') inj = injEff = 1;
      if (m.fatigue >= 80) { inj *= 1.5; injEff *= 1.5; }
      const dm = { great: 6, success: 2, fail: -6, disaster: -12 }[outcome];
      if (dm > 0 || !mods.noMoraleLoss) this.changeMorale(m,dm<0&&own.length>1&&this.directorHas('veteran')?dm*.8:dm);
      if (saved) {
        // 의무실이 살린 단원 (옛 판정이면 전사 — 대참사뿐): 크게 다친다. 기간은 임무·단원별 난수열 (공용 난수는 쓰지 않는다)
        r.injury = 2 + Math.floor(this.missionRng(mission, 0x736176, m.id)() * 3) + (outcome === 'disaster' ? 2 : 0);
        if (mods.healHalf) r.injury = Math.ceil(r.injury / 2);
        m.status = 'injured'; m.injury = r.injury;
      } else {
        const ir = resultRoll();
        if (ir < inj) {
          const du = resultRoll();
          if (ir < injEff) {
            r.injury = 2 + Math.floor(du * 3) + (outcome === 'disaster' ? 2 : 0);
            if (mods.healHalf) r.injury = Math.ceil(r.injury / 2);
            m.status = 'injured'; m.injury = r.injury;
          }
        }
      }
      if (this.yearTurns && r.injury) r.injury = m.injury = Math.ceil(r.injury / 3) + (mission.startDay === s.day ? 0 : 1);
      if(this.yearTurns && r.injury) this.recordScar(m,r,mission,report);
      if (special && won) this.careerEvent(m, c.title + ' · 승리');
      if (r.injury >= (this.yearTurns ? 2 : 5)) this.careerEvent(m, c.title + ' · 부상 ' + r.injury + '일');
      report.members.push(r);
    });
    // 관계
    const survivors = allMembers.filter((m) => s.mercs.includes(m));
    if (this.yearTurns) {
      this.rememberFallen(fought,dead,report);
      this.collectSpoils(c,won,report);
      if(won && c.pioneer){
        const o=this.office(c.post);
        o.clear++;this.updateLand(c.post,-1);
        if(o.clear%3===0){this.rebuild(c.post,1);this.spoils().ore++;}
        report.notes.push('개척 '+o.clear+'회 · 위험 감소'+(o.clear%3===0?' · 복구와 광석 +1':''));
      }
      for(const m of allMembers){
        const r=report.members.find(x=>x.id===m.id);
        if(r)this.serviceEntry(m,c,r,won,report);
      }
      this.serviceResult(c,won,report,fought);
      this.chapterHomecoming(c,won,survivors,dead,report);
      this.finishStories(c,won,survivors,dead,report);
      this.worldResult(c,won,survivors,dead,report);
      this.sagaReturn({...c,contestGuild:report.contestGuild,reunionGuild:mission.spec?.groups?.find(g=>g.rivalGuild)?.rivalGuild},won,survivors,dead,report);
    }
    for (let i = 0; i < survivors.length; i++) {
      for (let j = i + 1; j < survivors.length; j++) {
        const a = survivors[i], b = survivors[j];
        const before = this.rel(a, b);
        // 다른 세력 정예끼리의 관계는 예비 인원까지 포함해 연말에 한 번 정산한다.
        if (this.yearTurns && a.elite && b.elite && a.elite !== b.elite) continue;
        const d = this.traitsClash(a, b) ? -6 : (outcome === 'great' ? 8 : won ? 5 : 3) * (a.companyId === b.companyId ? 1 : 0.5);
        this.addRel(a, b, d);
        if (before < FRIEND_REL && this.rel(a, b) >= FRIEND_REL) {
          if (!this.yearTurns) {
            this.careerEvent(a, '새 전우 · ' + b.name);
            this.careerEvent(b, '새 전우 · ' + a.name);
          }
          this.log(`${a.name}${josa(a.name, '과', '와')} ${b.name}${josa(b.name, '이', '가')} 전우가 되었습니다!`, 'good');
        }
        if (before > RIVAL_REL && this.rel(a, b) <= RIVAL_REL) this.log(`${a.name}${josa(a.name, '과', '와')} ${b.name}의 사이가 틀어졌습니다.`, 'bad');
      }
    }
    dead.forEach((r) => {
      s.mercs.forEach((m) => {
        const grief = (m.rel && m.rel[r.id]) >= FRIEND_REL;
        this.changeMorale(m,(grief?-25:-8)*(this.directorHas('iron') ? .7 : 1));
        if (grief) this.careerEvent(m, '전우를 잃음 · ' + r.name);
        if (grief) this.log(`${m.name}${josa(m.name, '이', '가')} 전우 ${r.name}${josa(r.name, '이', '가')} 전사해 깊이 슬퍼합니다.`, 'bad');
      });
    });
    // 용병단 기록과 결속도
    own.forEach((o) => {
      o.c.missionId = null;
      if (won) o.c.wins++; else o.c.losses++;
      const lostHere = dead.filter((r) => r.company === o.c.id).length;
      o.c.cohesion = clamp(o.c.cohesion + (won ? 5 : 2) - lostHere * 20, 0, 100);
      // 5인 용병대로 옮길 때 출격 중이던 용병단: 돌아온 날 부관을 고른다 (normalizeCompanies 의 한 번 고르기와 같은 규칙)
      if (o.c.aidePick) {
        const a = this.pickAide(o.c);
        if (a) { const note = `편제 개편: 「${o.c.name}」의 부관은 ${a.name}입니다.`; report.notes.push(note); this.log(note, 'event'); }
      }
      // 옛 저장에서 출격 중이던 큰 용병단은 귀환 후 정원에 맞춘다
      const moved = this.trimCompany(o.c);
      if (moved.length) {
        const note = `편제 개편: 「${o.c.name}」의 ${moved.map((m) => m.name).join(', ')}${josa(moved.map((m) => m.name).join(', '), '이', '가')} 예비 인원으로 옮겨졌습니다.`;
        report.notes.push(note);
        this.log(note, 'event');
      }
      report.companies.push({
        name: o.c.name, color: o.c.color, own: true,
        members: o.ms.map((m) => ({ id: m.id, name: m.name, look: m.look, cls: m.cls, level: m.level, leader: this.isCaptain(m), aide: this.isAide(m, o.c) ? (this.hasAideKit(m) ? 1 : 2) : undefined, unique: this.isCaptain(m) || !!m.hcls, sk: this.battleSkillsOf(m, o.c),
          p: (() => { const kp = this.kitOf(m, o.c).p; return kp && kp.length ? kp : undefined; })(),   // 전투 패시브 (P2) — 굴림 재생(Battle.plan)도 같은 패시브로 싸운다
          ult: this.kitOf(m, o.c).ult || undefined,   // 궁극기 (P3) — 굴림 재생도 같은 궁극기
          art: m.cap ? `portrait/captain/${m.cap}` : m.hero ? `portrait/hero/${m.hero}` : null,
          capKey: m.cap || null, heroKey: m.hero || null })), // 전투 스프라이트 시트(sheet/captain/<capKey>, sheet/hero/<heroKey>)용
      });
    });
    ext.forEach((e) => {
      const before = e.loyalty;
      // 전투 모드: 잃는 인원은 실제로 쓰러진 단원 (진 전투에서 각자 EXT_KEEP 확률로 돌아오고 최대 EXT_LOST_CAP 명, 이기면 잃지 않는다)
      let lostN;
      if (fought) {
        const downN = this.extDownOf(fought.spec, fought.rec).get(e.id) || 0;
        lostN = 0;
        if (!won && downN > 0) {
          const lossRoll = Stats.rng(Stats.mix(fought.spec.seed, 0x657874, e.id));
          for (let i = 0; i < downN; i++) {
            Math.random();   // 세계 난수의 옛 소비 자리는 그대로
            if (lossRoll() >= KB.EXT_KEEP) lostN++;
          }
        }
        lostN = Math.min(KB.EXT_LOST_CAP, lostN);
      }
      const lost = e.betrayed ? 0 : this.extAfterMission(e, outcome, c, lostN, resultRoll, this.missionRng(mission, 0x65786c, e.id));
      if (e.betrayed) { e.missionId = null; this.state.companies = this.state.companies.filter((x) => x.id !== e.id); }
      report.ext.push({ name: e.name, color: e.color, look: e.captain.look, lost, loyalty: e.loyalty - before, betrayed: !!e.betrayed });
      report.companies.push({ id: e.id, name: e.name, color: e.color, own: false, size: e.size + lost, level: e.level, look: e.captain.look, betrayed: !!e.betrayed });
    });

    if (won) {
      s.provClears[c.province] = (s.provClears[c.province] || 0) + 1;
      const rg = PROVINCES[c.province].region;   // 지역 보스 (BOSS_RULES.region): 지역 안 아무 영지의 승리
      if (rg) { this.regionClears(); s.regionClears[rg] = (s.regionClears[rg] || 0) + 1; }
    }
    // 명소: 길드의 첫 방문 기록 (M8 역사 탭의 landmark:<영지>), 봉인 강화 의뢰의 깃털
    this.lmVisit(c.province); if (c.lm && (won || c.lmFeather)) this.lmContractWon(c, report, won);   // 봉인이 바뀐 봉인 강화는 지더라도 까닭 한 줄 (M7)
    if (won && c.cultQuest) {
      if (c.cultQuest === 'oath' && this.oathCalamity(c.issuer)) {
        s.oath.supply = (s.oath.supply ?? 0) + 1;
        this.openHeavenGate();
      }
      if (this.cultQuestEligible(c)) {
        if (c.cultQuest === 'rebellion') this.triggerRebellion(c.target, 'guild', this.missionRng(mission, 0x6d397262));
        else if (c.cultQuest === 'starvault') this.sabotageSeal('starvault');
      }
      this.addCorruption(6);
    }
    this.trackMission(mission, won, dead.length);
    // 스카우팅 판 대장 영입 시험 (§6.4.2): 세기만 — 대화·합류는 같은 날 checkCaptains. 쓰러진 단원 수 (전투 모드 fate 1, 굴림 판정은 다치거나 전사 — 난수 없음) 는 test.noDown 을 켰을 때만 본다
    if (this.capTrialOn()) this.capTrialWin(mission, won, report.members.filter((r) => r.dead || (fates ? r.down : r.injury > 0)).length);
    const label = { great: '대성공', success: '성공', fail: '실패', disaster: '대실패' }[outcome];
    // L12: 명성은 실제 변화 (0 바닥에 막혀 그대로면 「변화 없음」)
    this.log(`[${c.title}] ${label === '성공' ? '의뢰 성공' : label === '실패' ? '의뢰 실패' : label}! 금화 ${report.gold >= 0 ? '+' : ''}${goldNum(report.gold)}, ${report.repNom && !report.rep ? '명성 변화 없음 (0)' : `명성 ${report.rep >= 0 ? '+' : ''}${report.rep}`}`, won ? 'good' : 'bad');
    s.pendingReports.push(report);

    // 의뢰주·상대가 그새 사라졌으면 옛 의뢰를 다시 걸지 않는다 — checkFinalBattle·checkCaptains·checkBosses·checkHeroes 가
    // 살아 있는 의뢰주(또는 자경단)로 새로 올린다 (QA Q8·Q9)
    const repost = !this.deadTarget(c);
    if (c.final && !won && s.calamity && repost && (!c.endgame||c.target===s.calamity)) {
      const retry={...c,id:s.nextId++};
      if(c.endgame?.slot<4){
        retry.endgame={slot:c.endgame.slot,losses:(c.endgame.losses||0)+1};
        report.notes.push('퇴각로 확보 · 이 전선에서 다시 패하면 일반 부상 위험이 '+Math.round(this.frontRescue(retry)*100)+'% 줄고 회복 기간이 단축됩니다.');
      }
      s.contracts.unshift(retry);
    }
    if (c.capStory) {
      if (won) this.completeCaptainChapter(c.capStory, this.missionRng(mission, 0x6a6f69));
      else if (repost && !this.capStale(c)) s.contracts.unshift({ ...c, id: s.nextId++ });   // 떠난 대장의 의뢰는 다시 걸지 않는다 (Q58)
    }
    if (c.boss) {
      if (won) this.defeatBoss(c.boss);
      else if (repost) s.contracts.unshift({ ...c, id: s.nextId++ });
    }
    // 세계 2 재해 토벌: 이기면 봉인이 다시 닫힌다 (js/faction.js endScourge). 지면 다시 걸린다 (그 재해가 아직 깨어 있으면)
    if (c.scourge) {
      if(won&&this.regionalHosts().some(x=>x.key===c.scourge))this.endScourge('slain',this.regionalHosts().find(x=>x.key===c.scourge));
      else if (!won && repost) s.contracts.unshift({ ...c, id: s.nextId++ });
    }
    // 세계 2 봉인의 속삭임 (M6, js/faction.js): 영웅 토벌·영웅이 지휘한 의뢰를 이기면 그 영웅을 꺾었다 (갈래는 보고서에서). 지면 다음 날 다시 올라온다.
    // 「속삭임 끊기」를 마치면 그 부장이 대장으로 합류한다 (합류 굴림은 대장 영입 의뢰와 같은 임무 난수열)
    if (won && (c.tbHero != null || c.tbLead != null)) this.tbHeroBeaten(c.tbHero != null ? c.tbHero : c.tbLead, c, report.standing);
    if (won && c.tbRecruit) this.tbRecruitJoin(c.tbRecruit, this.missionRng(mission, 0x6a6f69));
    if (c.story) {
      if (won) this.completeStory(c.story);
      else if (s.heroes[c.story.hero] && !s.heroes[c.story.hero].dead && repost) {   // Q115: 자료에 없는 영웅 키면 다시 걸지 않는다
        s.contracts.unshift({ ...c, id: s.nextId++ });
        this.log(`「${c.title}」 — 이야기는 아직 끝나지 않았습니다. 같은 의뢰에 다시 도전할 수 있습니다.`);   // L10 H3 (보고서 화면에도 같은 줄 — js/ui.js)
      }
    }
    this.historyCheck();   // 연대기 (M8): 이 귀환으로 마친 이야기 장·처음 다녀온 명소가 연 진실 (소식 한 줄)
  },

  // L13: 후원 작전을 이기면 실제로 바뀔 장악도 — applyContractEffects 의 후원 갈래와 같은 계산 (지금 값 기준, 상태는 그대로).
  // 장악도가 바뀌지 않는 판(영지 주인이 상대 세력이 아님)이면 null. { base: 끈기만 반영한 감소, d: 실제 변화, now: 지금 장악도 }
  sponsorControlPreview(c) {
    const eff = (CONTRACT_EFFECTS[c.cat === 'monster' ? 'monster' : c.type] || CONTRACT_EFFECTS.monster).win;
    const p = c.province, pr = this.state.provinces[p], o = this.owner(p);
    if (!pr || !(eff.control < 0) || o !== c.target) return null;
    const before = pr.control, d = eff.control * this.doctrine(o).defense;
    let v = clamp(Math.round(before + d), 0, 100);
    if (v <= 0) v = this.isGuardedCapital(p, null) ? 1 : 5;   // changeControl: 수도는 1, 그 밖은 5 로 버틴다
    return { base: Math.round(d), d: Math.min(v, before) - before, now: before };
  },
  // L13: 후원 작전 승리의 재앙 국력 감소가 실제로 붙는가 (applyContractEffects 와 같은 조건)
  sponsorCalHit(c) { return !!(c.sponsored && this.isCalamity(c.target) && this.state.calamity === c.target); },

  // ───────── 세력 영향 적용 ─────────
  // exposeRoll: 공작 발각(30%) 굴림의 난수열. 귀환 때는 임무 난수열을 받는다 (Q35)
  applyContractEffects(c, outcome, report, exposeRoll = Math.random) {
    // 서약 전에 나간 출격은 귀환하되 서약한 재앙에는 의뢰 효과를 적용하지 않는다.
    if (this.oathCalamity(c.target)) {
      report.notes.push('서약한 재앙을 향한 작전은 취소되었습니다.');
      return;
    }
    const won = outcome === 'great' || outcome === 'success';
    if(c.worldJob)return;
    if(c.sealTask)return this.sealResult(c.sealTask,won,report);
    if(c.invasion){
      const line=this.defenseLine(c);
      if(line&&won)line.wins++;
      report.notes.push(line?'방위 구역 '+(won?'사수':'돌파당함')+' · 전선 전체 결과는 연말에 집계':'전선 종료 후 귀환');
      return;
    }
    if(c.feudId){
      const w=this.state.feud;
      if(w?.start!==c.feudId)return report.notes.push('영지전 종결 후 귀환');
      report.notes.push(this.finishFeud(won?c.house:c.house===w.a?w.b:w.a,c.house));
      return;
    }
    const eff = (CONTRACT_EFFECTS[c.cat === 'monster' ? 'monster' : c.type] || CONTRACT_EFFECTS.monster)[won ? 'win' : 'lose'];
    const boost = outcome === 'great' ? 1.3 : 1;
    const out = report.standing;
    if (eff.issuer) this.changeStanding(c.issuer, Math.round(eff.issuer * (eff.issuer > 0 ? boost : 1)), out);
    if (eff.target && c.target) this.changeStandingWithAllies(c.target, eff.target, out);
    // 공작은 성공해도 정체가 드러날 수 있다
    if (c.type === 'sabotage' && won && c.target && exposeRoll() < 0.3) {
      this.changeStanding(c.target, -9, out);
      report.notes.push(`${FACTIONS[c.target].name}에 길드의 개입이 드러났습니다.`);
    }
    if (eff.mod && c.target) this.state.factions[c.target].mod += eff.mod;
    // 후원 작전으로 재앙을 꺾으면 재앙의 세가 줄어든다 (최종 결전 요구 전투력 finalReq 가 낮아진다)
    if (won && this.sponsorCalHit(c)) this.state.factions[c.target].mod += SPONSOR_CAL_MOD;   // L13: 조건은 미리보기와 공용
    const w = c.target ? this.war(c.issuer, c.target) : null;
    const scoreFor = (d) => { if (w) w.score += w.a === c.issuer ? d : -d; };

    if (c.cultQuest === 'oathCapital') {
      const { oath, over } = this.state;
      if (!won || over || !oath || c.issuer !== oath.calamity || this.calamitySlain(oath.calamity)) return;
      // 출격 중 원래 맹주가 멸망했다면 후임 맹주의 영지를 건드리지 않고 승리만 반영한다.
      if (this.isDestroyed(c.target)) {
        if (this.oathPreparation().ready) this.oathEndingCheck(true);
      } else if (this.currentOathCapital(c)) {
        const p = this.owner(c.province) === c.target ? c.province : this.oathCapitalProvince(c.target);
        if (!p) {
          this.oathEndingCheck(true);
        } else if (this.oathPreparation().ready && this.transferProvince(p, c.issuer)) {
          report.notes.push(`${PROVINCES[p].name}: ${FACTIONS[c.target].name} → ${FACTIONS[c.issuer].name}`);
          this.oathEndingCheck(true);
        }
      }
      return;
    }
    if (c.final) {
      const s=this.state;
      if(c.endgame && c.target!==s.calamity)return;
      if(won && c.endgame?.slot<4){
        const cal=c.target, slot=c.endgame.slot;
        ((s.kingsDown??={})[cal]??=[]).push(slot);
        ((s.finalForces??={})[cal]??={})[slot]=c.endgame.teams;
        report.notes.push(this.kingOf(cal,slot).name+' 격파 · '+(this.kingsOpen(cal).length?'돌파한 부대는 수장전에서 재집결합니다.':'네 전선을 돌파했습니다. 수장전이 열립니다.'));
        if(!this.kingsOpen(cal).length)this.checkFinalBattle();
      }else if(won)this.defeatCalamity();
      return;
    }
    if (c.type === 'battle' && c.campaign) {
      const cp = c.campaign;
      const p = c.province;
      // D52 C1: 결전으로 영지 주인이 바뀌면 귀환 보고에도 「영지: 옛 주인 → 새 주인」을 적는다 (세계 일지와 같은 사실, 보이기만).
      // 함락 뒤 다시 매긴 장악도(35)는 전투로 바뀐 값이 아니라 장악도 줄로는 적지 않는다
      const flip = (to) => {
        const from = this.owner(p);
        if (this.transferProvince(p, to) && from !== to) report.notes.push(`${PROVINCES[p].name}: ${FACTIONS[from].name} → ${FACTIONS[to].name}`);
      };
      if (won && cp.side === 'attack') {
        if (this.owner(p) === c.target && this.atWar(c.issuer, c.target)) {
          // 패권국의 수도는 장악도를 40 이하로 떨어뜨려 둔 뒤에야 결전으로 함락시킬 수 있다
          if (this.capitalHolds(p, c.issuer)) {
            this.changeControl(p, -CAPITAL_FALL_AT, null, report.control);
            report.notes.push(`${FACTIONS[c.target].name}의 수도는 함락되지 않았지만 크게 흔들렸습니다. (장악도 ${this.capitalFallAt(p)} 이하에서 결전에 이기면 함락)`);
          } else if (this.scourgeFull(c.issuer)) {
            this.scourgeHeld(p, c.issuer, report);
          } else {
            flip(c.issuer);
            // 세계 2 전면전: 길드 공략전으로 그 세력의 수도를 점거했다 (「해방」 엔딩의 갈래 — js/faction.js totalWarCheck)
            if (this.totalWarFoe(c.target) && p === CAPITALS[c.target]) this.state.totalWar.guildTook = this.state.day;
            // 전면전 밖의 공략전도 누구의 수도를 언제 누구에게 넘겼는지 적는다 (주인 결정 2026-12-10 「바로 해방」 — 전면전이 열릴 날 이미 잃은 수도가
            // 길드의 공략으로 넘어간 것이면 해방 글이 그것을 말한다, js/faction.js liberationEnding). 그 수도의 주인이 다시 바뀌면 setOwner 가 지운다
            const home = Object.keys(CAPITALS).find((f) => CAPITALS[f] === p);
            if (home && this.owner(p) === c.issuer) (this.state.guildCaps = this.state.guildCaps || {})[home] = { day: this.state.day, by: c.issuer };
          }
        }
      }
      else if (won && cp.side === 'defend') this.changeControl(p, 40, null, report.control);
      else if (!won && cp.side === 'defend') {
        if (this.owner(p) === c.issuer && this.atWar(c.issuer, c.target)) {
          // 방어전에 져도 같은 보호: 패권국 수도는 장악도 40 초과면 장악도만 -40, 40 이하에서 지면 함락
          if (this.capitalHolds(p, c.target)) {
            this.changeControl(p, -CAPITAL_FALL_AT, null, report.control);
            report.notes.push(`${FACTIONS[c.issuer].name}의 수도는 버텼지만 크게 흔들렸습니다. (장악도 ${this.capitalFallAt(p)} 이하에서 결전에 지면 함락)`);
          } else if (this.scourgeFull(c.target)) this.scourgeHeld(p, c.target, report);
          else flip(c.target);
        }
      }
      else this.changeControl(p, 15, null, report.control);
      scoreFor(eff.score);
      if (w) w.weariness += 10;
      return;
    }
    if (eff.control) {
      const p = c.province;
      const o = this.owner(p);
      if (c.sponsored) {
        // 후원 작전은 지방을 빼앗지 못한다: 공격한 세력 없이 장악도만 깎는다 (상대의 끈기 doctrine.defense 는 그대로, 0 이 되면 5 로 버틴다)
        // (Q37) 0 에서 5 로 되돌리는 바닥이 이미 5 아래인 장악도를 올리지 않게, 그리고 보고는 최종값 기준으로
        if (eff.control < 0 && o === c.target) {
          const pr = this.state.provinces[p], before = pr.control;
          this.changeControl(p, eff.control * this.doctrine(o).defense, null, null);
          if (pr.control > before) pr.control = before;
          if (report.control) report.control.push({ p, d: pr.control - before });
        }
      } else {
        if (eff.control < 0 && o === c.target) this.changeControl(p, eff.control, c.issuer, report.control);
        if (eff.control > 0 && o === c.issuer) this.changeControl(p, eff.control, null, report.control);
        if (c.type === 'warDefense' && !won && o === c.issuer) this.changeControl(p, eff.control, c.target, report.control);
      }
    }
    if (eff.score) scoreFor(eff.score);
    if (eff.relation && c.target) this.changeRelation(c.issuer, c.target, eff.relation);
    if (eff.weariness && w) w.weariness += eff.weariness;
  },

  // ───────── 최종 결전 ─────────
  // 재앙이 대두하면 수장이 버티는 근거지를 치는 최종 결전이 항상 걸려 있다. 재앙의 세가 클수록 어렵다.
  finalLair() {
    const cal = this.state.calamity;
    if (!cal) return null;
    const lairs = FACTIONS[cal].lairs.filter((p) => this.owner(p) === cal);
    return lairs[0] || this.provincesOf(cal)[0] || null;
  },
  frontRescue(c){
    return c.endgame?.slot<4 ? Math.min(2,c.endgame.losses||0)*.18 : 0;
  },
  postFinalFronts(cal,lair){
    const s=this.state, open=this.kingsOpen(cal), slots=open.length?open:[4];
    const issuer=this.aliveFactions().sort((a,b)=>this.strength(b)-this.strength(a))[0]||'locals';
    const valid=c=>c.target===cal && slots.includes(c.endgame?.slot);
    s.contracts=s.contracts.filter(c=>!c.final || valid(c));
    for(const slot of slots.slice().reverse()){
      if(s.missions.some(m=>valid(m.contract)&&m.contract.endgame.slot===slot))continue;
      let c=s.contracts.find(x=>x.final&&x.endgame?.slot===slot);
      if(!c){
        const king=KINGS[cal][slot], boss=slot===4;
        c=this.makeContract({province:lair,issuer,target:cal,type:'battle',level:10,size:boss?40:20,days:5,
          enemy:king?.mon||FACTIONS[cal].leader,noDeadline:true,
          title:boss?'최종 결전 — '+FACTIONS[cal].leader:'사천왕 '+(slot+1)+'전선 — '+king.title+' '+king.name});
        Object.assign(c,{final:true,endgame:{slot},raidSize:boss?50:30,raidTier:'final',expires:STORY_EXPIRES,
          campaign:{id:s.nextId++,attacker:issuer,defender:cal,slots:boss?8:4,side:'attack'}});
        if(boss){c.reward*=4;c.rep=600;delete c.repMul;delete c.repBase;delete c.repCard;}
        s.contracts.unshift(c);
      }
      c.issuer=c.campaign.attacker=issuer;c.province=lair;c.req=this.finalReq();
    }
  },
  checkFinalBattle() {
    const s = this.state;
    const cal = s.calamity;
    if (!cal || this.oathCalamity(cal)) return;
    const lair = this.finalLair();
    if(this.yearTurns && this.battleMode() && this.kingsFinal() && KINGS[cal]){
      if(lair && !s.missions.some(m=>m.contract.final&&!m.contract.endgame))this.postFinalFronts(cal,lair);
      return;
    }
    const posted = s.contracts.find((c) => c.final);
    if (posted && lair) {
      // 세력이 줄어들면 요구 전투력이 갱신된다
      posted.req = this.finalReq();
      posted.province = lair;
      return;
    }
    if (posted || s.missions.some((mi) => mi.contract.final) || !lair) return;
    const F = FACTIONS[cal];
    const issuer = this.aliveFactions().sort((a, b) => this.strength(b) - this.strength(a))[0] || 'locals';
    const c = this.makeContract({ province: lair, issuer, target: cal, type: 'battle', level: 10, size: FINAL_SIZE, days: 5, enemy: F.leader,
      title: `최종 결전 — ${F.leader}`, noDeadline: true });
    c.final = true;
    c.campaign = { id: s.nextId++, attacker: issuer, defender: cal, slots: 3, side: 'attack' };
    // 최종 결전 사천왕 (paceRule 4 판): 직속 4개 용병단(20명), 각개 전투 → 토벌전. 이미 걸린 의뢰는 만든 판의 규칙 그대로 (c.kings 로 가른다)
    if (this.kingsFinal()) { c.kings = 1; c.campaign.slots = KINGS_SLOTS; c.size = KINGS_SIZE; }
    c.req = this.finalReq();
    c.reward = Math.round(c.reward * 4);
    c.rep = 600; delete c.repMul; delete c.repBase; delete c.repCard;   // 최종 결전 명성은 rule 8 판에서도 600 그대로 (잃는 값도 배율 없이)
    c.expires = STORY_EXPIRES;
    s.contracts.unshift(c);
  },
  // 사천왕 결전 보고서의 줄: 대진 결과 넷 + 토벌대 집결 + 토벌전 (시안 §7.2 — 화면의 대진표·이어 보기는 F3).
  // 한마디·집결 글은 A9 (js/content.js KINGS·KING_RAID_SAY·KING_STAGE). 고르는 것은 의뢰 번호·자리로만 — 난수를 쓰지 않는다
  kingsNotes(report) {
    const f = report.final, cal = f.cal, name = (id) => { const co = this.company(id); return co ? co.name : '용병단'; };
    const qid = (report.quest && report.quest.id) | 0, q = (t) => (t ? ` 「${t}」` : '');
    const who = (K) => `[${K.role.name}] ${K.title !== K.role.name ? `${K.title} ` : ''}${K.name}`;
    f.duels.forEach((d) => {
      const K = this.kingOf(cal, d.slot), say = K.say || {};
      const pre = say.before ? q(say.before[(qid + d.slot) % say.before.length]) : '';
      report.notes.push(`각개 전투 — 「${name(d.companyId)}」 대 ${who(K)}${pre}: ${d.winner === 0 ? `승리, 간부를 쓰러뜨렸습니다.${q(say.down)}` : `패배 — ${K.name}${josa(K.name, '이', '가')} 재앙 쪽에 합류했습니다.${q(say.join)}`}`);
    });
    f.skipped.forEach((id) => report.notes.push(`「${name(id)}」: 맞설 간부가 없어 바로 토벌대에 들었습니다.`));
    // 싸우지 않고 합류한 간부에게는 join 한마디(「이겨서 재앙 쪽에 합류할 때」, A9)를 붙이지 않는다 — 「…를 꺾었으니」가 바로 앞 글과 어긋난다 (검토 12-05)
    f.free.forEach((i) => { const K = this.kingOf(cal, i); report.notes.push(`${who(K)}: 맞선 용병단이 없어 싸우지 않고 재앙 쪽에 합류했습니다.`); });
    const leader = FACTIONS[cal].leader, R = KING_RAID_SAY[cal] || {};
    if (f.raid) {
      const n = f.raid.spec.groups.filter((g) => g.side === 0).reduce((a, g) => a + g.units.length, 0);
      const G = KING_STAGE.gather, gather = f.joined.length ? G[3] : G[qid % 3];
      report.notes.push(`토벌대 집결: ${this.guildText(gather).replace('{name}', leader)} (${n}명) 상대 — ${leader}${f.joined.length ? ` + 합류한 간부 ${f.joined.length}명` : ' 혼자'}.${q(f.joined.length ? R.with : R.alone)}`);
      if (f.raid.winner === 0 && R.down) report.notes.push(`${leader}:${q(R.down)}`);
    } else report.notes.push('토벌대 집결: 각개 전투에서 모두 쓰러져 토벌전을 치르지 못했습니다.');
    const left = this.kingsOpen(cal).length;
    if (left < 4) report.notes.push(`쓰러뜨린 간부는 다시 나오지 않습니다 — 남은 간부 ${left}명.`);
  },
  // 최종 결전의 요구 전투력: 재앙의 국력에 비례 (영토를 빼앗을수록 쉬워진다)
  finalReq() {
    const cal = this.state.calamity;
    return Math.round(this.strength(cal) * 33); // 3개 용병단이 3~4명씩이라 옛(×38)보다 낮췄다. 5인 용병대 P1(용병단 4~5명, FINAL_SIZE 14)에도 ×33 그대로 —
    // 요구 전투력은 옛 인원 기준(makeContract 의 reqSize 와 같은 해석), 늘어난 몫은 적 무리 +1 이 맡는다. 굴림 판정의 최종 결전 승률은 GPT D 일감에서 다시 잰다
  },

  // ───────── 특별 용병 ─────────
  // r: 난수열 (기본 세계 난수 — 끈 판은 인자 없이 지금 호출 그대로). 스카우팅 판의 발견(js/scout.js scoutHeroFound)은 영웅 번호의 소금 난수열 (§6.2)
  makeHero(key, r) {
    const h = HEROES[key];
    // 특별 용병은 이야기와 고유 직업을 가진 용병대장이다
    // 특별 용병은 고유 직업을 가진 대원이다. 이야기가 성장의 열쇠.
    const H = HERO_CLASSES[h.hcls];
    const m = this.baseMerc('unit', H.style, H.base, r);
    m.hero = key; m.hcls = h.hcls;
    if (!this.state.heroes[key]) this.state.heroes[key] = { appeared: true, hired: false, ch: 0, dead: false };
    // 영웅 개편 판: 등급 띠별 합류 레벨 (HERO_PACE.joinLv — 늦게 오는 영웅이 주력보다 한참 낮지 않게). 상한은 이 레벨 밑으로 안 내려간다 (levelCap)
    //   주인 12-05: 등장 시점이 무작위라 영웅마다 정한 레벨(h.level)은 s.heroAt 이 있는 판에서 쓰지 않는다 — 오는 등급의 합류 레벨만
    const band = HERO_PACE.joinLv[Math.min(this.heroAt(key), HERO_PACE.joinLv.length - 1)] || 0;
    const joinLv = this.heroPace() ? (this.state.heroAt ? Math.max(1, band) : Math.max(h.level, band)) : h.level;
    if (this.heroPace()) m.joinLv = joinLv;
    for (let i = 1; i < joinLv; i++) this.levelUp(m, true, r);
    m.name = h.name; m.trait = h.trait; m.title = h.title;
    m.look = { cls: H.style, hcls: h.hcls, ...h.look };
    return m;
  },

  checkHeroes() {
    const s = this.state, r = this.rankIndex();
    this.heroKeys().forEach((key) => {
      const h = HEROES[key];
      if (!s.heroes[key]) s.heroes[key] = { appeared: false, hired: false, ch: 0, dead: false };
      const hs = s.heroes[key];
      // 영웅 개편 판(s.heroAt): 뽑힌 등장 등급만 본다 — 연고 세력 평판 조건 없음 (주인 12-05). 옛 판은 띠 + 연고 평판 -30 초과 그대로
      const free = !!s.heroAt;
      if (!hs.appeared && r >= this.heroAt(key) && (free || !h.faction || this.standing(h.faction) > -30)) {
        // 스카우팅 판 (§6.2): 자격 날만 적는다 — 보고서의 소문 굴림·3주 보장이 찾아 s.recruits 에 넣는다 (js/scout.js scoutSpecials)
        if (s.scoutRule) { if (hs.eligible == null) hs.eligible = s.day; return; }
        hs.appeared = true;
        s.recruits.unshift(this.makeHero(key));
        this.log(`길드 접수대에 특별 용병이 찾아왔습니다: 「${h.title}」 ${h.name} (${HERO_CLASSES[h.hcls].name}). 영입하면 그 용병의 이야기가 시작됩니다.`, 'event');
      }
    });
    s.mercs.filter((m) => m.hero).forEach((m) => {
      const hs = s.heroes[m.hero], h = HEROES[m.hero];
      const ch = this.heroChapters(m.hero)[hs.ch];
      if (!ch || !this.heroChapterReady(m, hs.ch, ch) || !this.provinceOpen(ch.province)) return;
      const posted = s.contracts.some((c) => c.story && c.story.hero === m.hero)
        || s.missions.some((mi) => mi.contract.story && mi.contract.story.hero === m.hero);
      if (posted) return;
      const owner = this.owner(ch.province);
      const target = ch.target && ch.target !== owner && !this.provincesOf(ch.target).length ? null : ch.target;
      let issuer = 'locals';
      if (!target) issuer = this.isCalamity(owner) || this.isDestroyed(owner) ? 'locals' : owner;
      else if (owner !== target && !FACTIONS[owner].neutral && !this.isCalamity(owner)) issuer = owner;   // 재앙은 의뢰하지 않는다 (willHire)
      else if (h.faction && h.faction !== target && !this.isDestroyed(h.faction)) issuer = h.faction;   // 멸망한 후원 세력은 의뢰주가 될 수 없다 (QA Q9)
      const level = clamp(Math.max(TIER_LEVELS[PROVINCES[ch.province].tier][0], this.rankIndex() + 2), 1, 10);
      const c = this.makeContract({ province: ch.province, type: ch.type, target, issuer, enemy: ch.enemy, title: ch.title, level, size: 3 + this.contractSizeGrow(), reqSize: 3, noDeadline: true });
      c.story = { hero: m.hero, ch: hs.ch };
      c.expires = STORY_EXPIRES;
      c.reward = Math.round(c.reward * 1.5);
      c.rep *= 2;
      s.contracts.unshift(c);
      this.log(`${m.name}의 개인 의뢰 「${ch.title}」${josa(ch.title, '이', '가')} 올라왔습니다!`, 'event');
      s.pendingReports.push({ special: 'dialog', hero: m.hero, title: `개인 의뢰: ${ch.title}`, lines: ch.before, foot: `${m.name}${josa(m.name, '을', '를')} 출격 편성에 포함해야 합니다.` });   // L10 H2: storyHeroMissing — 고른 단원 가운데 그 영웅이 있어야
    });
  },

  // 장이 열리는 조건: 옛 판은 인연만, 영웅 개편 판은 레벨 관문(HERO_PACE.gate) + 가벼운 인연(HERO_PACE.bond)
  heroChapterReady(m, i, ch) {
    if (!this.heroPace()) return m.bond >= ch.bond;
    return m.level >= (HERO_PACE.gate[i] || 0) && m.bond >= (HERO_PACE.bond[i] || 0);
  },

  completeStory(story) {
    const s = this.state;
    const h = HEROES[story.hero], hs = s.heroes[story.hero];
    // Q115 (검수 2): 영웅 자료·저장 기록에 없는 키의 이야기 의뢰 (손상·옛 판의 저장) — 넘길 장이 없다. 보수·평판 정산은 이미 끝났다
    const ch = h && hs ? this.heroChapterAt(story.hero, story.ch) : null;
    if (!ch) { this.log('이 이야기 의뢰의 영웅 기록이 저장에 없어, 의뢰를 마쳤어도 이야기가 이어지지 않습니다.', 'bad'); return; }
    const m = s.mercs.find((x) => x.hero === story.hero);
    hs.ch = story.ch + 1;
    if (m && m.xpBank) this.gainExp(m, 0);   // 새 규칙 판: 장이 올라 영웅 상한이 풀리면 저장해 둔 경험치를 바로 반영 (승급과 같은 길, lvT().bank)
    const rw = ch.reward;
    const gains = [];
    if (rw.item && m && this.heroPace()) {
      // 영웅 개편 판: 1장 장비는 그 영웅의 넷째 칸 「전용」에 바로 낀다 (일반 장비 3칸을 빼앗지 않음, 판매·해제 없음) + 전용 옵션 (HERO_REWARDS.opt)
      const it = this.makeUniqueItem(rw.item);
      it.slot = 'sig'; it.hero = story.hero;
      m.equip.sig = it;
      const R = this.heroRewards(m);
      gains.push(`전용 장비 「${it.name}」${R && R.opt ? ` — ${R.opt.name}` : ''}`);
    } else if (rw.item) {
      const it = this.makeUniqueItem(rw.item);
      s.inventory.push(it);
      gains.push(`전설 장비 「${it.name}」`);
    }
    if (this.heroPace() && m) {
      // 스킬 강화는 이 장으로 끝 단계(장 색인 3)에 닿을 때 한 번: 보통 3장, 옛 2장 체계(idx2) 영웅은 2장 — 그 영웅의 3장 덤 이야기에선 다시 적지 않는다
      const R = this.heroRewards(m), idx = this.heroIdx(m), was = this.heroIdxOf(story.hero, story.ch);
      if (R && story.ch === 1 && R.cmd) gains.push(`지휘 보조 「${R.cmd.name}」 · 개인 패시브 「${R.own.name}」`);
      if (R && idx >= 3 && was < 3 && R.up) gains.push(`스킬 강화 「${R.up.basic.name}」·「${R.up.special.name}」`);
    }
    if (rw.stats && m) {
      Object.entries(rw.stats).forEach(([k, v]) => { m[k === 'hp' ? 'maxHp' : k] += v; });
      gains.push(`${m.name} ${Object.entries(rw.stats).map(([k, v]) => `${STAT_NAMES[k]}+${v}`).join(' ')}`);
    }
    if (rw.rep) gains.push(`명성 +${this.addRep(rw.rep)}`);
    if (rw.standing) Object.entries(rw.standing).forEach(([f, d]) => { this.changeStanding(f, d); gains.push(`${FACTIONS[f].short} 평판 ${d > 0 ? '+' : ''}${d}`); });
    if (rw.newTitle && m) { m.title = rw.newTitle; gains.push(`칭호 「${rw.newTitle}」`); }
    if (rw.awaken && m && !this.heroPace()) { m.awakened = true; gains.push(`${m.name} 각성 (전투력 +15%)`); }
    this.log(`${h.name}의 이야기 「${ch.title}」 완료! ${gains.join(', ')}`, 'good');
    s.pendingReports.push({ special: 'dialog', hero: story.hero, title: `${ch.title} — 완료`, lines: ch.after, foot: gains.join(' · '),
      choice: ch.choice ? { hero: story.hero, ch: story.ch } : null });
  },

  // 이야기 선택지 결과 적용 (UI에서 호출)
  applyChoice(heroKey, chIdx, optIdx) {
    const ch = this.heroChapterAt(heroKey, chIdx);
    const opt = ch.choice.options[optIdx];
    const notes = this.applyEffects(opt.effects);
    this.log(`${HEROES[heroKey].name}의 선택 — ${opt.label}${notes.length ? ` (${notes.join(', ')})` : ''}`, 'event');
    this.save();
    return { lines: opt.after, notes };
  },

  // 공통 효과 묶음 적용: { standing, relations, peace, gold }
  applyEffects(e) {
    const notes = [];
    if (!e) return notes;
    if (e.standing) Object.entries(e.standing).forEach(([f, d]) => { this.changeStanding(f, d); notes.push(`${FACTIONS[f].short} 평판 ${d > 0 ? '+' : ''}${d}`); });
    if (e.relations) Object.entries(e.relations).forEach(([k, d]) => {
      const [a, b] = k.split('|');
      this.changeRelation(a, b, d);
      notes.push(`${FACTIONS[a].short}↔${FACTIONS[b].short} 관계 ${d > 0 ? '+' : ''}${d}`);
    });
    if (e.peace) { const [a, b] = e.peace.split('|'); if (this.atWar(a, b) && !this.tbNoPeace(this.war(a, b)) && !this.war(a, b).annih) { this.endWar(a, b, '그롬의 중재로'); notes.push('휴전 성립'); } }
    if (e.gold) { this.state.gold += e.gold; notes.push(`금화 +${e.gold}`); }
    return notes;
  },

  // ───────── 재앙급 괴물 ─────────
  // 지역 승리 수 (옛 저장은 영지 승리 수를 지역별로 더해 처음 채운다)
  regionClears() {
    const s = this.state;
    if (!s.regionClears) {
      s.regionClears = {};
      Object.entries(s.provClears || {}).forEach(([p, n]) => { const rg = PROVINCES[p] && PROVINCES[p].region; if (rg) s.regionClears[rg] = (s.regionClears[rg] || 0) + n; });
    }
    return s.regionClears;
  },
  // 보스가 나올 만큼 쌓였나: { have, need, rumor }
  bossProgress(p) {
    const s = this.state, b = BOSSES[p], R = BOSS_RULES;
    if (!R.on) return { have: s.provClears[p] || 0, need: b.clears, rumor: false };
    const rg = PROVINCES[p].region;
    const have = R.region && rg ? this.regionClears()[rg] || 0 : s.provClears[p] || 0;
    if (!s.bossOpen) s.bossOpen = {};
    if (s.bossOpen[p] == null && this.provinceOpen(p)) s.bossOpen[p] = s.day;
    const rumor = R.rumorDays > 0 && s.bossOpen[p] != null && s.day - s.bossOpen[p] >= R.rumorDays;
    return { have, need: R.region && rg ? R.need || b.clears : b.clears, rumor };
  },

  checkBosses() {
    const s = this.state;
    Object.entries(BOSSES).forEach(([p, b]) => {
      if (!PROVINCES[p]) return;
      if (s.bossDefeated[p] || !this.provinceOpen(p)) return;
      const pr = this.bossProgress(p);
      if (pr.have < pr.need && !pr.rumor) return;
      if (s.contracts.some((c) => c.boss === p) || s.missions.some((mi) => mi.contract.boss === p)) return;
      const level = TIER_LEVELS[PROVINCES[p].tier][1];
      // 의뢰주는 그 지방의 주인. 재앙(또는 멸망한 세력)이 차지한 지방이면 주민이 낸다 — 재앙은 의뢰하지 않는다 (QA Q18 2번; js/captains.js 와 같은 규칙).
      // BOSS_RULES 켬: 주인이 길드를 고용하지 않는 땅(반군·척진 세력)도 주민이 낸다.
      // 이미 나간 임무는 건드리지 않는다. level·enemy·title 이 정해져 있어 makeContract 의 난수 순서는 의뢰주와 무관하다
      const owner = this.owner(p);
      const issuer = this.isCalamity(owner) || this.isDestroyed(owner) || (BOSS_RULES.on && !this.willHire(owner)) ? 'locals' : owner;
      const c = this.makeContract({ province: p, issuer, type: b.type, enemy: b.enemy, title: b.title, level, size: 4 + this.contractSizeGrow(), reqSize: 4, noDeadline: true });
      c.cat = 'monster';
      c.boss = p;
      c.req = Math.round(c.req * 1.3);
      c.reward = Math.round(c.reward * 4);
      c.rep *= 3;
      c.expires = STORY_EXPIRES;
      s.contracts.unshift(c);
      if (!s.bossSeen) s.bossSeen = {};
      if (s.bossSeen[p] == null) s.bossSeen[p] = s.day;   // 처음 나온 날 (기록만)
      this.log(`지역 보스 출현! 「${PROVINCES[p].name}」에 「${b.name}」${josa(b.name, '이', '가')} 나타났습니다.`, 'event');
      const lines = [[null, b.intro]];
      if (pr.have < pr.need) lines.push([null, '소문이 길드까지 흘러들었습니다.']);
      s.pendingReports.push({ special: 'notice', enemy: b.enemy, title: `지역 보스 출현: ${b.name}`, lines, foot: '의뢰 목록에 토벌 의뢰가 올라왔습니다. 마감은 없습니다.' });
    });
  },

  defeatBoss(p) {
    const s = this.state, b = BOSSES[p];
    s.bossDefeated[p] = true;
    const it = this.makeUniqueItem(b.reward);
    s.inventory.push(it);
    const o = this.owner(p);
    const notes = [`전설 장비 「${it.name}」`, `${PROVINCES[p].name} 의뢰 보상 +10%`];
    if (!FACTIONS[o].neutral && !this.isCalamity(o) && !this.isDestroyed(o)) {
      // L11: 공지에는 평판 가중치·상한을 거친 실제 변화 (changeStanding 의 out) — 고정 +20 이 아니다
      const got = [];
      this.changeStanding(o, 20, got);
      const d = got.length ? got[0].d : 0;
      notes.push(d ? `${FACTIONS[o].short} 평판 ${d > 0 ? '+' : ''}${d}` : `${FACTIONS[o].short} 평판 변화 없음 (${this.standing(o)})`);
    }
    this.log(`「${b.name}」 토벌! ${notes.join(', ')}`, 'good');
    s.pendingReports.push({ special: 'notice', enemy: b.enemy, title: `${b.name} 토벌!`, lines: [[null, b.outro]], foot: notes.join(' · ') });
    if (Object.keys(BOSSES).every((k) => s.bossDefeated[k])) s.pendingReports.push({ special: 'legend' });
  },
});
