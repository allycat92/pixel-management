// 게임 핵심: 상태, 저장, 길드 등급·시설, 단원(용병), 장비·상점, 하루 진행
// 용병단은 company.js, 세력·영토는 faction.js, 의뢰는 contract.js 에서 Game 에 기능을 더한다.
'use strict';

const SAVE_KEY = 'pixel-guild-save-v4';
const SAVE_VERSION = 4;
// Q68: 불러오지 못한 저장(다른 저장 형식·옛 대륙·깨진 글·불러오다 오류)의 원문을 새 게임이 덮기 전에 옮겨 두는 칸 (Game.rejectLoad).
// 두 칸까지. 앞 칸부터 채우고, 이미 보관한 것과 같은 원문이면 다시 쓰지 않는다. 두 칸이 다 차 있으면 옛 보관본을 말없이 덮지 않고
// 이번 것은 보관하지 못했다고 알린다 (js/main.js). 플레이어는 메뉴에서 내려받거나 지운다 (js/ui.js) — 되살리기는 없다 (주인 결정)
const SAVE_BACKUP_KEYS = [SAVE_KEY + '-backup', SAVE_KEY + '-backup-2'];

const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
// 같은 규칙을 주어진 난수열(r)로: 귀환 결과처럼 임무 시드에서 뽑아야 하는 곳 (Q35)
const randBy = (r, a, b) => a + Math.floor(r() * (b - a + 1));
const pickBy = (r, arr) => arr[Math.floor(r() * arr.length)];
// 섞기: 늘 (길이-1)번만 난수를 쓴다. `sort(() => Math.random() - 0.5)` 는 JS 엔진마다 비교 횟수가 달라
// 같은 시드라도 Node 와 브라우저의 난수 흐름이 갈린다(Q33).
const shuffle = (arr, random = Math.random) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const STORY_EXPIRES = 99999;
// Q79: 정산 날 금화가 모자라 떠날 때의 일지 끝말 (js/game.js weeklyPayday · js/scout.js staffPayday). 화면(js/ui.js payLeaves)이 같은 글로 그날의 이탈을 찾는다 — 글을 바꾸면 둘 다
const PAY_LEAVE = { merc: '주급을 받지 못해 길드를 떠났습니다!', ext: '유지비를 받지 못해 계약을 파기했습니다!', staff: '주급을 받지 못해 떠났습니다.' };

function josa(word, withBatchim, withoutBatchim) {
  // Q131: 영문 글자로 끝나면 그 글자를 읽는 소리로 — L(엘)·M(엠)·N(엔)·R(알)만 받침, L·R 은 ㄹ (예전엔 영문을 건너뛰어 「M는」·「L를」)
  const last = String(word).match(/[가-힣0-9A-Za-z](?=[^가-힣0-9A-Za-z]*$)/)?.[0];
  if (!last) return withoutBatchim;
  const digit = /[0-9]/.test(last), latin = /[A-Za-z]/.test(last), up = last.toUpperCase();
  const jong = digit || latin ? 0 : (last.charCodeAt(0) - 0xac00) % 28;
  const hasBatchim = digit ? '013678'.includes(last) : latin ? 'LMNR'.includes(up) : jong !== 0;
  const endsInRieul = digit ? '178'.includes(last) : latin ? 'LR'.includes(up) : jong === 8;
  if (endsInRieul && withoutBatchim.startsWith('로') && withBatchim === '으' + withoutBatchim) return withoutBatchim;
  return hasBatchim ? withBatchim : withoutBatchim;
}
// Q100: 금화 금액 표시 한 가지 — 한글 천 단위 쉼표 정수 (금고·정산·보수·가격·일지가 같은 거래를 같은 글로). 보여 주기만 하고 계산에는 쓰지 않는다
// Q118: toLocaleString 은 부를 때마다 숫자 형식기를 새로 만든다 (D300 상점 한 번에 수백 번) — 같은 'ko-KR' 형식기를 한 번 만들어 쓴다 (글은 같다)
const GOLD_FMT = typeof Intl !== 'undefined' && Intl.NumberFormat ? new Intl.NumberFormat('ko-KR') : null;
function goldNum(n) {
  const x = Math.round(Number(n)) || 0;
  return GOLD_FMT ? GOLD_FMT.format(x) : x.toLocaleString('ko-KR');
}
const FRIEND_REL = 30, RIVAL_REL = -20;
// 함께 다니면 사이가 틀어지는 특성 조합
const TRAIT_CLASH = [['brave', 'coward'], ['greedy', 'diligent'], ['genius', 'lazy'], ...(typeof NAT_CLASH !== 'undefined' ? NAT_CLASH : [])];

const Game = {
  state: null,
  listeners: [],

  guildText(text) {
    const name = this.state.guildName;
    return text.replace(/(?:\{guild\}([는를])?|은빛 늑대(?=의 (?:이름|깃발|성녀|기사단장|노래)|호의 선장|를 노래할)([를])?)/g, (_, ending, legacyEnding) => {
      ending = ending || legacyEnding;
      if (ending === '는') return name + josa(name, '은', '는');
      if (ending === '를') return name + josa(name, '을', '를');
      return name;
    });
  },

  onChange(fn) { this.listeners.push(fn); },
  emit() { this.listeners.forEach((fn) => fn()); },

  // ───────── 초기화 / 저장 ─────────
  // mode: 'battle' 이면 첫 의뢰판을 만들기 전에 전투 판정 모드를 켠다(판 크기·전투 시드·aim 이 전투 모드 규칙). 인자 없이 부르면 'roll' — 봇·시뮬레이터 그대로
  newGame(mode) {
    this.state = {
      version: SAVE_VERSION,
      ...(this.yearTurns ? { yearRules: 1, season: 0, postRules: 1 } : {}),
      world: 2, // 대륙 에르덴 (js/worlds/v2.js). 불러오기(load)가 옛 대륙(세계 1)의 저장을 가려낸다
      squadRule: 1, // 3~4인 용병단 규칙으로 만든 저장 (normalizeCompanies 참고)
      company5: 1,  // 5인 용병대(대장 1 + 부관 1 + 대원 3) 규칙으로 만든 저장 (normalizeCompanies 참고)
      guildName: '은빛 늑대 길드',
      day: 1, gold: 450, rep: 0, nextId: 1,
      mercs: [], recruits: [], companies: [], market: [],
      contracts: [], missions: [], log: [],
      facilities: { dorm: 0, barracks: 0, training: 0, infirmary: 0, tavern: 0, board: 0, forge: 0 },
      stats: { completed: 0, failed: 0, fallen: 0 },
      inventory: [], shop: [], herbs: 1,
      heroes: {}, branches: {}, provClears: {}, bossDefeated: {},
      settings: { battle: true },
      pendingReports: [], over: null, won: false,
    };
    const s = this.state;
    // 대원 자질·특성 규칙(js/unit_rules.js, 꺼 둔 스위치)이 켜져 있을 때 만든 새 게임만 (company5 와 같은 방식 — 옛 저장은 지금 규칙 그대로)
    // 1 = 옛 자질(E~S) 판, 2 = 유닛 개성화(성장률 값 0–120·특성 칸 2, UNIT_RULES.v 2 — 12-05)
    if (this.unitRulesOn()) s.unitRule = UNIT_RULES.v === 1 ? 1 : 2;
    // 후반 성장 개편(js/classes.js PACE_RULES, 꺼 둔 스위치)이 켜져 있을 때 만든 새 게임만 — 그 판은 LEVEL_PACE 표를 읽는다 (pace(), lvT()).
    // 2 = 성장 쪽(P1, 1) + 등급·봉인 쪽(§3.3 승급 심사·큰 봉인 준비, rankPace()). P1 때 만든 판(1)은 등급 쪽 없이 그대로 (불러와도 등급이 내려가지 않게)
    // 3 = 거기에 시설 쪽(§7 여관·훈련장·의무실, facPace() — js/data.js FACILITY_TUNING.pace). 2 로 만든 판은 시설 옛 효과 그대로
    // 4 = 거기에 영웅 개편(heroPace())과 최종 결전 4부대·사천왕(kingsFinal()) — 12-05. PACE_RULES.rule 로 3 판을 다시 만들 수 있다
    // 5 = 거기에 패권 섬멸전(warPace(), js/data.js HEGEMON_WAR) — 12-05 주인 「섬멸전 + 바로 깨짐」. rule 4 로 4 판을 다시 만들 수 있다
    if (this.paceRulesOn()) s.paceRule = PACE_RULES.rule || 3;
    // 스카우팅 영입 (js/unit_rules.js SCOUT_RULES, 꺼 둔 스위치 — js/scout.js): 켜져 있을 때 만든 새 게임 중 개성화 v2·paceRule 8 이상 판만
    if (this.scoutRulesOn && this.scoutRulesOn() && s.unitRule === 2 && s.paceRule >= 8) s.scoutRule = 1;
    // 길드 스태프 (P1.5, js/scout.js): 스카우팅 판이고 SCOUT_RULES.staff.on 일 때만 — s.staff 가 없는 판(끈 판·옛 저장·(c0) 짝)은 스태프 갈래가 모두 꺼진다
    if (s.scoutRule && SCOUT_RULES.staff && SCOUT_RULES.staff.on) s.staff = {};
    // CR: 대장 영입 소문 (js/unit_rules.js CAP_RUMOR, js/captains.js) — 켜져 있을 때 만든 새 게임만. 표시가 없는 옛 저장은 불러올 때 capRumorMigrate
    if (this.capRumorRulesOn()) s.capRumor = 1;
    installWorld();
    this.initWorld();
    // 시작 용병단: 대원 3명 (용병대장과 합쳐 4명 — 부관 칸은 비어 있다: 첫 특별 용병·정예가 들어오면 부관 키트로 선다). 첫 용병대장은 후보 셋 중에서 고른다.
    // 5인 용병대 P1: 의뢰 권장 인원이 +1(첫날 게시판 3~4명, 드물게 5명)이 되어 시작 인원도 3 → 4 (옛 규칙의 첫날처럼 거의 모든 의뢰를 인원 부족 없이 받는다)
    // 자질 규칙 판: 시작 3명은 C·평범 고정 (판마다 시작이 들쭉날쭉하지 않게)
    const units = ['warrior', 'cleric', 'archer'].map((cls) => { const m = this.makeUnit(cls, 1, Math.random, s.unitRule === 1 ? { apt: 'C' } : s.unitRule ? { gv: 60 } : null); this.enlist(m); return m; });
    const co = this.createCompany(true);
    units.forEach((m) => { m.companyId = co.id; });
    co.cohesion = 30;
    this.initCaptains();
    this.refreshRecruits();
    this.refreshMarket();
    this.refreshShop();
    if (mode === 'battle') this.setResolve('battle');
    this.fillContracts(true);
    if (s.unitRule) s.unitSalt = this.unitSaltSeed();
    if (s.capRumor && !s.unitSalt) s.capSalt = this.unitSaltSeed();   // CR: 대장 소문 주사위의 판 소금 (개성화 판이 아니어도 판마다 다르게 — 세계 난수 없음)
    this.openRivalYear();
    if(this.yearTurns)for(const w of s.wars)this.warFront(w);
    if (this.yearTurns) this.restoreUnitFaces(s);
    this.initCapPool();  // 첫 게시판으로 판 소금을 만든 뒤, 대장 풀을 한 번만 정한다.
    // 유닛 개성화 v2: 시작 대원 3명도 범용 특성을 굴린다 (성장률은 60 고정 — 판마다 시작 세기는 같게). 소금 주사위라 세계 난수 흐름 그대로
    if (s.unitRule === 2) units.forEach((m) => {
      const n = this.rollUnitNature(m.id);
      if (n.trait && n.trait !== 'none') m.trait = n.trait;
      if (n.trait2) m.trait2 = n.trait2;
      if (n.trait3) m.trait3 = n.trait3;
    });
    // 스카우팅 판: 1주차 본거지 지원자 (소금 주사위만 — 세계 난수·unitSaltSeed 그대로)
    if (s.scoutRule) this.scoutWeekly(true);
    // 영웅 개편 판: 이 판에 나올 영웅 4–6명 (풀 17명, 시안 §5.1). 세계 난수는 씨앗 한 번만 — 나머지는 그 씨앗의 난수열
    if (this.heroPace()) { const plan = this.heroPlan(Math.floor(Math.random() * 4294967296)); s.heroPool = plan.map((x) => x.k); s.heroAt = Object.fromEntries(plan.map((x) => [x.k, x.at])); }
    this.heroCh3Mark();   // 마리솔·오스윈 3장 판 표시 (rule 8 이상 영웅 개편 판, 주인 12-05)
    this.log('길드가 문을 열었습니다! 용병단을 꾸려 의뢰를 맡고, 세력들 사이에서 길드의 이름을 높이세요.', 'good');
    // M9 시험판의 초기 타락. 일반 판은 필드도 난수도 추가하지 않는다.
    if (typeof M9_KNOBS !== 'undefined' && M9_KNOBS?.corruption > 0) {
      this.addCorruption(M9_KNOBS.corruption);
      this.cultBoard();
    }
  },

  // Q69 두 탭 되감김 막기: tabGuard 는 브라우저(js/main.js)만 켠다 — 시뮬레이터·봇(tools/sim)의 Game.save 는 예전 그대로 (켜지 않으면 아래 검사를 하나도 안 한다).
  // 켠 창은 마지막으로 읽거나 쓴 저장 원문(seenRaw)을 기억하고, 쓰기 직전 저장소의 원문이 그것과 다르면(다른 탭이 그사이 진행·새 게임) 덮지 않고
  // 이 탭을 낡은 탭(tabStale)으로 표시한다. 낡은 탭은 다시 불러오기(새로고침) 전까지 저장하지 않는다. 표시는 onTabStale (js/ui.js 창)
  // Q115: 쓰지 않는 경우 셋은 실패가 아니라 일부러 미룬 것이다 (경고 띠 없음) — 하루를 넘기는 도중(dayBusy: 반쯤 넘긴 날을 쓰지 않게, 끝에서 한 번 저장),
  // 하루가 도중에 멈춘 뒤(dayBroken: 새로고침하면 마지막 저장으로), 열지 못한 저장의 원문을 보관하지 못해 원래 키를 지키는 동안(holdRaw).
  // 그 밖에 저장소가 거절하면(공간 부족·쓰기 예외·저장소 없음) saveErr 에 까닭을 적고 onSaveState 로 화면에 알린다 — 다음에 저장이 되면 지운다
  // 연대기 전용 스냅샷. 옛 저장에 없는 값은 판에 쓰지 않는다.
  runSummary() {
    const s = this.state, resolve = s.resolve || 'roll';
    const pool = s.capPool || CAPTAIN_PHASES.flatMap(p => p.list);
    const captains = { joined: [], lost: [], foe: [], unseen: [], met: [] };
    for (const k of pool) {
      const cs = s.captains?.[k], status = cs?.status;
      const group = status === 'gone' ? 'lost' : ['joined', 'lost', 'foe'].includes(status) ? status : 'unseen';
      captains[group].push(k);
      // Only roster disclosures count. A gate commander outside this pool is not a discovery.
      if (cs && (status === 'joined' || cs.why !== 'oath') && status !== 'locked' && status !== 'candidate' && !cs.quiet && !this.capHidden(k) &&
          (group !== 'unseen' || status === 'pursuing' || cs.known || cs.met != null || cs.rumor != null)) {
        captains.met.push(k);
      }
    }
    const heroes = { met: [], joined: [] };
    for (const [k, h] of Object.entries(s.heroes || {})) {
      if (h?.appeared || h?.hired) heroes.met.push(k);
      if (h?.hired) heroes.joined.push(k);
    }
    const roles = Object.keys(s.staff || {}).filter(k => s.staff[k]);
    const staff = s.staff ? { n: roles.length, roles, top: null } : null;
    for (const k of roles) {
      const g = s.staff[k].g;
      if (Number.isInteger(g) && (staff.top == null || g > staff.top)) staff.top = g;
    }
    const unitTop = s.unitRule === 2 ? { S: 0, A: 0 } : null;
    if (unitTop) for (const m of s.mercs) {
      if (!this.isOrdinaryUnit(m)) continue;
      const grade = this.unitApt(m);
      if (grade === 'S' || grade === 'A') unitTop[grade]++;
    }
    const meritTiers = { 1: 0, 2: 0, 3: 0, 4: 0 };
    for (const k of captains.joined) {
      const tier = CAPTAIN_CHALLENGES[k]?.tier;
      if (tier in meritTiers) meritTiers[tier]++;
    }
    const first = s.log?.[s.log.length - 1]?.day ?? 1;
    return {
      run: resolve + '/' + (s.salt ?? (s.guildName + '/' + first)),
      world: s.world, resolve, day: s.day, guildName: s.guildName, rank: this.rank().name, poolSize: pool.length,
      endings: JSON.parse(JSON.stringify(s.endings || [])), over: s.over || null,
      calamities: JSON.parse(JSON.stringify(s.calamityLog || [])),
      captains, heroes,
      oath: s.oath ? { calamity: s.oath.calamity, day: s.oath.day, hostForm: s.heavenGate?.form || null } : null,
      staff, staffCount: staff?.n || 0, unitTop, meritTiers, paceRule: s.paceRule || 0,
      fallen: s.stats?.fallen || 0, endDay: s.endings?.[s.endings.length - 1]?.day ?? null,
      truths: Object.keys(s.truthsSeen || {}).length, bosses: Object.keys(s.bossDefeated || {}).length,
      sponsored: s.stats?.sponsored || 0, donated: s.stats?.donated || 0,
    };
  },

  save() {
    if (this.dayBusy || this.dayBroken || this.holdRaw != null) return false;
    if (this.tabGuard) {
      if (this.tabStale) return false;
      if (this.tabChanged()) { this.markTabStale(); return false; }
    }
    try {
      const raw = JSON.stringify(this.state);
      localStorage.setItem(SAVE_KEY, raw);
      if (this.tabGuard) this.seenRaw = raw;
      this.savedDay = this.state.day;
      if (this.saveErr) { this.saveErr = null; this.saveNotify(); }
      return true;
    } catch (e) {
      this.saveErr = { why: this.saveWhy(e), day: this.state ? this.state.day : null };
      this.saveNotify();
      return false;
    }
  },
  // Q115: 저장소 오류의 까닭 — 'quota' 공간 부족 · 'nostore' 저장소를 쓸 수 없는 창(접근 거부·저장소 없음) · 'other' 그 밖의 거절
  saveWhy(e) {
    const n = e && e.name, c = e && e.code;
    if (n === 'QuotaExceededError' || n === 'NS_ERROR_DOM_QUOTA_REACHED' || c === 22 || c === 1014) return 'quota';
    if (n === 'SecurityError' || (n === 'ReferenceError' && typeof localStorage === 'undefined')) return 'nostore';
    return 'other';
  },
  saveNotify() {
    if (typeof this.onSaveState === 'function') { try { this.onSaveState(); } catch (e) { /* 알림을 못 띄워도 게임은 그대로 */ } }
  },
  // Q69: 이 탭이 마지막으로 본 원문과 저장소의 원문이 다른가 (못 읽으면 다르지 않은 것으로 — 저장 공간을 못 쓰는 창은 예전처럼)
  tabChanged() {
    if (this.seenRaw === undefined) return false;   // 아직 읽은 적 없음
    let now;
    try { now = localStorage.getItem(SAVE_KEY); } catch (e) { return false; }
    return now !== this.seenRaw;
  },
  markTabStale() {
    if (this.tabStale) return;
    this.tabStale = true;
    if (typeof this.onTabStale === 'function') { try { this.onTabStale(); } catch (e) { /* 알림을 못 띄워도 저장은 막혀 있다 */ } }
  },
  saveManagement() {
    this.save();
    this.emit();
  },
  exportSaveJson() {
    return this.state ? JSON.stringify(this.state) : null;
  },
  importSaveJson(raw) {
    const invalid = { ok: false, reason: '올바른 저장 파일 형식이 아닙니다.' };
    if (typeof raw !== 'string') return invalid;
    let st;
    try { st = JSON.parse(raw); } catch { return invalid; }
    const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);
    if (!record(st)) return invalid;
    if (st.world === 1) return { ok: false, reason: '이전 버전(세계 1) 저장은 불러올 수 없습니다.' };
    if (st.world !== 2 || st.version !== SAVE_VERSION || !Number.isSafeInteger(st.day) || st.day < 1 ||
        !Number.isSafeInteger(st.nextId) || st.nextId < 1 || !Number.isFinite(st.gold) || !Number.isFinite(st.rep) ||
        (st.guildName != null && typeof st.guildName !== 'string') ||
        !['mercs', 'companies', 'missions', 'contracts', 'log', 'pendingReports', 'inventory', 'shop',
          'market', 'recruits', 'wars', 'destroyed'].every(k => Array.isArray(st[k])) ||
        !['facilities', 'stats', 'settings', 'captains', 'heroes', 'factions', 'provinces', 'relations',
          'branches', 'provClears', 'bossDefeated'].every(k => record(st[k])) ||
        ![...st.mercs, ...st.companies].every(v => record(v) && Number.isSafeInteger(v.id))) return invalid;
    if (this.dayBusy || this.dayBroken || this.holdRaw != null || (this.tabGuard && (this.tabStale || this.tabChanged()))) {
      return { ok: false, reason: '지금은 현재 진행 상황을 덮어쓸 수 없습니다.' };
    }

    // 원본과 보관 칸을 건드리지 않고 별도 상태에서 보정한다. 저장소 쓰기는 마지막에 한 번만 한다.
    const home = homeProvince();
    const candidate = Object.create(this);
    candidate.state = st;
    candidate.onSaveState = candidate.onTabStale = null;
    try {
      candidate.migrateSave();
      if (!candidate.save()) throw new Error('save');
    } catch {
      // installWorld가 바꾼 전역 본거지와 거리표도 되돌린다.
      setHome(home);
      return { ok: false, reason: '저장 파일을 읽는 중 문제가 발생했습니다.' };
    }
    this.state = st;
    this.savedDay = st.day;
    if (this.tabGuard) this.seenRaw = candidate.seenRaw;
    this.oldWorldSave = false;
    this.rejectedSave = null;
    if (this.saveErr) { this.saveErr = null; this.saveNotify(); }
    return { ok: true, day: st.day, guild: st.guildName || '' };
  },
  // 불러오지 못하면 false (새 게임). 옛 대륙(세계 1, 13 지방)의 저장 — s.world 가 1 이거나 세계 칸이 없던 때의 저장 — 은
  // 더는 이어 하지 않는다 (주인 2026-12-02): this.oldWorldSave 를 켜고 false. js/main.js 가 새 게임을 열고 알림을 띄운다
  // Q68: 저장이 있는데 불러오지 않는 모든 경우(형식 다름·옛 대륙·깨진 글·도중 오류)는 원문을 보관 칸에 먼저 옮기고 this.rejectedSave 에 까닭을 적는다
  load() {
    this.savedDay = null;   // Q115: 읽은 저장이 이어 할 수 있을 때만 그 날로 (아래)
    this.oldWorldSave = false;
    this.rejectedSave = null;
    this.holdRaw = null;   // Q115: 지키는 원문은 이번 불러오기에서 다시 정한다 (rejectLoad)
    let raw = null;
    try {
      raw = localStorage.getItem(SAVE_KEY);
      if (this.tabGuard) { this.seenRaw = raw; this.tabStale = false; }   // Q69: 지금 읽은 원문이 이 탭의 기준 (못 불러와 새 게임을 열어도 이 원문 위에 쓴다)
      if (!raw) return false;
      let st;
      try { st = JSON.parse(raw); } catch (e) { return this.rejectLoad(raw, 'corrupt'); }
      if (!st || typeof st !== 'object' || Array.isArray(st)) return this.rejectLoad(raw, 'corrupt');
      if (st.version !== SAVE_VERSION) return this.rejectLoad(raw, 'version');
      if (st.world !== 2) { this.oldWorldSave = true; return this.rejectLoad(raw, 'oldWorld'); }
      this.state = st;
      // Q115: 마지막으로 저장된 날 (저장 실패 띠의 「마지막 저장 n일차」). 형식·대륙 검사를 지난 저장만 — 거절한 저장은 새로고침해도 그 날로 돌아가지 않는다 (rejectLoad 가 null)
      this.savedDay = typeof st.day === 'number' ? st.day : null;
      if (this.migrateSave()) this.save();
      return true;
    } catch (e) { return raw ? this.rejectLoad(raw, 'error') : false; }   // Q68: 도중 오류도 원문은 아직 그대로 (this.save 는 맨 끝에서만)
  },
  // 로컬 저장과 파일 가져오기의 공통 보정. 로컬 저장도 다시 써야 하는지 반환한다.
  migrateSave() {
    const st = this.state;
    this.capQuarantine();      // Q115: 대장 자료에 없는 대장 키 (손상·다른 판의 저장) — 하루 판정에서 터지지 않게 s.capOdd 로 떼어 둔다 (js/captains.js)
    installWorld();
    if (st.home && PROVINCES[st.home]) setHome(st.home); // 전면전의 「망명」으로 옮긴 본거지
    const oddOut = this.missionQuarantine();   // Q120 F2: 결과를 정할 수 없게 상한 출격 기록은 s.missionOdd 로 떼고 그 출격만 결과 없이 거둔다 (normalizeCompanies 보다 먼저 — 거기서 터졌다)
    this.normalizeCompanies(); // 용병단이 4~9명이던 저장: 정원을 넘는 대원은 예비 인원으로
    this.capRumorMigrate();    // CR: 대장 영입 소문 전의 저장 — 이미 열린 과제는 옛 규칙(cs.known), 그 뒤 시기는 소문 규칙 (fillNewCaptains 보다 먼저: 새로 채운 키는 숨김)
    this.capMemberMigrate();   // D59: 합류 이력 표시(cs.mem) 전의 저장 — 합류했다 떠난 대장을 흔적으로 표시 (봉인의 속삭임 부장·영입에서 뺀다, js/captains.js)
    this.fillNewCaptains();    // 갈림길 새 대장 (12-03 넷, 12-04 교단 둘) — 옛 저장의 빠진 s.captains 키 채움 (js/captains.js)
    for(const c of st.contracts||[]) if(c.type==='hunt' && c.title===c.enemy+' 토벌' && !c.boss && !c.story)
      c.title=c.enemy+' 소탕';
    this.dropDeadTargets();    // 재앙 토벌·멸망 뒤 남은 의뢰(Q8)와 준비가 덜 된 수도 공략(Q137)
    this.annihRelink();        // 섬멸전 현재 기록과 이력을 한 객체로 다시 잇는다 (저장 왕복에 갈라짐 — GPT D24 FIX, js/faction.js)
    this.heroCh3Mark();        // 마리솔·오스윈 3장 (주인 12-05 「켜」): 3장 끔 시절의 rule 8 저장 — 이미 2장을 마친 영웅만 옛 2장 체계(hs.two)로 두고 판 표시
    if (!st.truthsSeen) this.historyCheck();   // 연대기 장부 전의 저장 (M8): 이미 열린 진실은 불러올 때 소식 없이 적는다 (다음 귀환이 연 것과 섞이지 않게)
    let seedAdded = false;
    if(this.yearTurns && st.calamity && st.contracts.some(c=>c.final&&!c.endgame)){
      this.checkFinalBattle();
      seedAdded=st.contracts.some(c=>c.endgame);
    }
    for (const mission of st.missions) {
      // 검수 3-3: 굴림 출격(rseed)인데 편성에 전투 표시(bm)가 붙은 저장 — 건강한 판에는 없다 (contract.js dispatch 는 bm 이 아닐 때만 rseed). 굴림 출격 그대로 끝나게 편성만 specOdd 로 떼어 둔다
      if (mission.rseed != null && mission.spec && mission.spec.bm) { mission.specOdd = mission.spec; delete mission.spec; seedAdded = true; continue; }
      const broken = this.specBroken(mission);   // Q115 남은 곳: 있지만 상한 편성 (bm 표시·무리 목록이 빠짐)
      if (!broken && (mission.spec?.bm || mission.rseed != null)) continue;
      seedAdded = true;
      // Q115: 굳힌 편성(spec)만 빠진 전투 판정 출격 — 출발한 방식(전투) 그대로 끝나게 편성을 다시 만든다. 못 만들면 그 사실을 일지에 적고 옛 판정 (missionRespec)
      // Q115 남은 곳: 상한 편성도 같은 길로 (말없이 굴림 판정으로 바뀌지 않게). 못 고친 상한 편성은 mission.specOdd 로 떼어 두고 굴림 판정 — 일지 한 줄은 missionRespec 이 적는다
      if ((!mission.spec || broken) && (broken || mission.est || this.battleMode()) && this.missionRespec(mission, broken)) continue;
      if (broken) { mission.specOdd = mission.spec; delete mission.spec; }
      mission.rseed = this.rollMissionSeed(mission);
    }
    if (this.yearTurns) {
      this.beginAccounts(true);
      this.restoreBirthYears(st);
      this.initHistory();
      this.restoreAlumniPaths();
      this.restoreUnitFaces(st);
      if(!st.postRules){
        // Only classify ordinary listings. Preserve special objectives and deployed missions.
        for(const c of st.contracts){
          if(!c.post && !c.operation && !c.campaign && !c.boss && !c.story && !c.capStory &&
             !c.raidSize && !c.ruin && !c.final && !c.sponsored && !c.relief && !c.cultQuest &&
             !c.lm && !c.scourge && !c.tbRecruit && c.tbHero==null && !c.capPity && !c.follow)c.guildBoard=true;
        }
        st.postRules=1;
        if(!st.over)for(const p of this.guildPosts())this.stockPost(p);
        seedAdded=true;
      }
      // 접수대에 남은 결전만 재평가한다. 이미 출격한 편성과 전투 기록은 유지한다.
      for (const c of st.contracts) if (c.operation?.stage === 'assault') {
        c.level = this.fortAssaultRating(c.operation.base) ?? c.level;
      }
      if(st.ledger?.director)this.refreshDirector(st.ledger.director);
      this.openRivalYear();
    }
    if (this.yearTurns && (!Number.isInteger(st.season) || st.season < 0 || st.season > 3)) st.season = 0;
    if (this.yearTurns && !st.yearRules) {
      // 이미 출격한 의뢰는 고정한 편성과 결과 규칙을 보존한다.
      st.yearRules = 1;
      st.enlisted = {};
      for (const m of st.mercs) if (this.isOrdinaryUnit(m)) st.enlisted[m.id] = st.day;
      for (const a of Object.values(st.apprentices || {})) a.until = Math.min(a.until, st.day + 3);
      for (const c of this.extCompanies()) c.contractEnd = st.day + Math.max(0, c.paysLeft ?? Math.ceil((c.contractEnd - st.day) / 7));
      for (const p of Object.values(st.staff || {})) if (p) p.wage = this.staffWage(p.g);
      for (const m of st.mercs) if (m.injury > 0) m.injury = Math.ceil(m.injury / 3);
      st.contracts = st.contracts.map(c => c.campaign?.side === 'attack' && !c.final && !c.operation && !c.cultQuest ? this.siegeCard(c, 'recon') : c);
      return true;
    }
    return seedAdded || oddOut;
  },
  // Q68: 불러오지 않는 저장 원문 raw 를 보관 칸(SAVE_BACKUP_KEYS)에 옮기고 까닭을 this.rejectedSave 에 적는다. 늘 false. 던지지 않는다
  // rejectedSave = { reason: 'corrupt'|'version'|'oldWorld'|'error', day, version (읽힐 때만), backup (보관됨), slot (1·2), full (두 칸이 차서 못 둠) }
  rejectLoad(raw, reason) {
    const info = this.rawSaveInfo(raw);
    const r = { reason, day: info ? info.day : null, version: info ? info.version : null, backup: false, slot: 0, full: false };
    try {
      const kept = SAVE_BACKUP_KEYS.map((k) => localStorage.getItem(k));
      const same = kept.indexOf(raw);
      if (same >= 0) { r.backup = true; r.slot = same + 1; }   // 이미 보관한 원문 (같은 저장을 다시 연 때)
      else {
        const free = kept.indexOf(null);
        if (free < 0) r.full = true;   // 두 칸이 다 차 있다: 옛 보관본을 덮지 않는다
        else {
          localStorage.setItem(SAVE_BACKUP_KEYS[free], raw);   // 저장 공간이 모자라면 여기서 던진다 → 보관 못 함
          r.backup = localStorage.getItem(SAVE_BACKUP_KEYS[free]) === raw;
          if (r.backup) r.slot = free + 1;
        }
      }
    } catch (e) { r.backup = false; }
    this.rejectedSave = r;
    this.savedDay = null;   // Q115 (검수 B1): 거절한 저장으로는 돌아갈 수 없다 — 띠는 「저장된 진행 없음」
    // Q115: 보관 칸에 쓰고 다시 읽어 같음을 확인하지 못했으면(공간 부족·두 칸 참·저장소 오류) 원문 키를 지킨다 — holdRaw 동안 save() 는 쓰지 않는다.
    // 새 게임은 화면을 그리려고 메모리에만 연다. 원문 내려받기·다시 열기·지우고 새 게임은 js/ui.js showHeldSave
    this.holdRaw = r.backup ? null : raw;
    return false;
  },
  // Q115: 저장소에 지금 있는 저장 원문 (못 읽으면 null). 던지지 않는다 — 하루가 멈춘 창의 「마지막 저장 내려받기」
  storedRaw() { try { return localStorage.getItem(SAVE_KEY); } catch (e) { return null; } },
  // Q115: 원문을 지키던 것을 푼다 (플레이어가 「원래 저장을 지우고 새 게임」을 고른 때만)
  releaseHold() { this.holdRaw = null; },
  // Q115: 굳힌 편성이 빠진 전투 판정 출격의 편성을 저장에 남은 의뢰·출격 기록(용병단·출발한 날)과 의뢰의 전투 소금으로 다시 만든다.
  // 적 편성·전투 시드는 소금에서 나와 출발 때와 같고, 우리 편 능력치는 지금 값이다 (출격 중에는 레벨·장비가 바뀌지 않는다 — 의욕 등 작은 차이는 남는다).
  // 피로: 출발 때 굳힌 편성은 출정 피로가 붙기 전 값이다 (contract.js dispatch → freezeMission 뒤 marchFatigue). 다시 만드는 동안만 단원 피로에서
  // 그 출정 피로를 빼 두었다가 되돌린다 (검수 3 — 빼지 않으면 피로 배율로 우리 편이 약 10% 약해진다. 100 에 막혔던 피로는 조금 낮게 잡힐 수 있다 — 플레이어 손해는 아닌 쪽).
  // 배신 표시는 귀환 때 resolveMission 이 (이미 충성도를 뺀 출격으로) 채운다. -> 다시 만들었으면 true
  // broken: 편성이 빠진 것이 아니라 상했다 (specBroken) — 일지 글만 다르다. 다시 만들면 상한 원본은 mission.specOdd 에 그대로 둔다
  missionRespec(mission, broken) {
    const s = this.state, had = s.resolve, title = mission.contract && mission.contract.title, how = broken ? '손상되어' : '빠져';
    let spec = null;
    const back = [];
    try {
      const march = mission.marchCost ?? this.marchFatigue(Math.max(0, (mission.returnDay || 0) - (mission.startDay || 0)));
      this.unitParts(mission.units || []).allMembers.forEach((m) => {
        if (typeof m.fatigue !== 'number') return;
        back.push([m, m.fatigue]);
        m.fatigue = Math.max(0, m.fatigue - march);
      });
      s.resolve = 'battle';   // muster 는 battleMode() 로 전투 편성을 고른다 — 지금 모드와 상관없이 출발한 방식으로
      spec = this.muster(mission.contract, mission.units, mission.startDay);
    } catch (e) {
      spec = null;
      if (typeof console !== 'undefined') console.error('[Q115 편성 다시 만들기]', e);
    } finally {
      if (had === undefined) delete s.resolve; else s.resolve = had;
      back.forEach(([m, f]) => { m.fatigue = f; });
    }
    if (!spec || !spec.bm) {
      this.log(`[${title}] 저장에서 이 출격의 편성 기록이 ${how} 다시 만들지 못했습니다. 이 출격만 예전 확률 판정으로 결과를 정합니다.`, 'bad');
      return false;
    }
    if (broken) {
      mission.specOdd = mission.spec;
      // 검수 3-3: 상한 원본에 출발 때 굳힌 값이 성하게 남았으면 그대로 옮긴다 — 우리 단원의 능력치(st·mul)와 시작 사기(spec.mor).
      //  출격 중에 바뀐 지금 값(의욕 등)으로 다시 셈하면 전투가 조금 달라진다. 단원은 id 로 맞추고, 능력치의 수가 모두 수이고 체력이 있을 때만
      const old = mission.specOdd && typeof mission.specOdd === 'object' ? mission.specOdd : null;
      const keep = (nu, od) => {
        if (!od || typeof od !== 'object') return;
        const mo = od.mor;
        if (nu.mr && od.mr && mo && typeof mo === 'object' && Array.isArray(mo.s) && Number.isFinite(mo.s[0]) && Number.isFinite(mo.s[1])) nu.mor = mo;
        const was = new Map();
        (Array.isArray(od.groups) ? od.groups : []).forEach((g) => { if (g && g.side === 0 && Array.isArray(g.units)) g.units.forEach((u) => {
          if (u && u.id != null && u.st && typeof u.st === 'object' && Number.isFinite(u.st.hp) && u.st.hp > 0 && Object.values(u.st).every((v) => typeof v !== 'number' || Number.isFinite(v))) was.set(u.id, u);
        }); });
        nu.groups.forEach((g) => { if (g.side === 0) g.units.forEach((u) => { const o = u.id != null && was.get(u.id); if (o) { u.st = o.st; if (Number.isFinite(o.mul)) u.mul = o.mul; } }); });
      };
      keep(spec, old);
      const od = old && old.kings && Array.isArray(old.kings.duels) ? old.kings.duels : [];
      if (spec.kings) spec.kings.duels.forEach((d) => keep(d.spec, (od.find((x) => x && x.slot === d.slot && x.companyId === d.companyId) || {}).spec));
    }
    mission.spec = spec;
    if (!mission.est) mission.est = this.forecast(spec);
    mission.respec = 1;   // 다시 만든 편성 표시 (읽는 곳 없음 — 저장을 살펴볼 때)
    this.log(`[${title}] 저장에서 이 출격의 편성 기록이 ${how}, 남은 출격 기록으로 편성을 다시 만들었습니다. 결과는 출발할 때처럼 전투로 정합니다.`, 'event');
    return true;
  },
  // Q120 F2: 불러올 때 한 번 (installWorld 뒤). 결과를 정할 수 없게 상한 출격 기록을 s.missions 에서 빼 s.missionOdd 에 원본 그대로 둔다 (capOdd·specOdd 처럼 지우지 않는다).
  //  상한 것: 기록이 객체가 아님 · 의뢰(contract)가 객체가 아님 · 보낸 용병단 목록(units)이 배열이 아니거나 그 칸·단원 목록이 망가짐 · 돌아올 날(returnDay)이 수로 읽히지 않음 ·
  //  의뢰의 의뢰주·상대가 이 세계의 세력에 없음, 의뢰 종류가 QUEST_TYPES 에 없음, 영지가 PROVINCES 에 없음 (귀환 판정이 읽다가 터진다) · 앞 기록과 같은 출격 번호 (두 번 정산 — 보상이 두 번 들어왔다).
  //  돌아올 날 null 은 떼지 않는다: 예전처럼 다음 날 굳힌 편성으로 귀환한다 (JSON 이 NaN 을 null 로 적는다 — 결과를 정할 수 있다). undefined·글자는 예전에 귀환하지도 남지도 않고 사라졌다.
  //  출격 목록(missions) 자체가 배열이 아니면 빈 목록으로.
  //  그 출격은 굴리지도 싸우지도 않는다 — 보상·명성·경험치·부상·전사·결과 보고 없음. 그 출격에 묶인 단원·용병단은 지금 집으로 (의욕·피로 그대로).
  //  검수 뒤: 남은 출격의 단원 목록에 적혀 있지만 자기 기록은 다른 곳(집, 또는 다른 남은 출격)에 있는 단원은 그 목록에서 뺀다 — 나가지도 않고 경험치를 받았다 (뺀 번호는 missionOdd 에).
  //  남은 출격의 용병단·단원 목록에 없는 「출격 중」 단원·용병단(떼어 낸 출격의 것, 주인 출격이 없거나 그 출격 목록에서 빠진 것)도 같이 풀어 준다 — 건강한 저장에는 없다 (출격 중이 되는 곳은 dispatch 하나).
  //  일지에 출격마다 한 줄 (+ 주인 없는 단원 한 줄, 목록에서 뺀 단원 한 줄). -> 떼어 낸 출격 수 + 풀어 준 수 + 뺀 수 (0 이면 아무것도 하지 않았다)
  missionQuarantine() {
    const s = this.state;
    const obj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
    const why = (mi) => {
      if (!obj(mi)) return 'record';
      const c = mi.contract;
      if (!obj(c)) return 'contract';
      if (!Array.isArray(mi.units) || !mi.units.every((u) => obj(u) && (u.memberIds == null || Array.isArray(u.memberIds)))) return 'units';
      if (mi.returnDay !== null && !isFinite(Number(mi.returnDay))) return 'day';
      if ([mi.startSeason,mi.returnSeason].some(v=>v!=null && (!Number.isInteger(v)||v<0||v>3))) return 'day';
      // 검수 뒤: 영지(province)도 본다 — 영지·종류가 상한 출격은 편성 다시 만들기도 못 하고, 귀환 날 판정이 읽다가 터져 하루가 넘어가지 않았다 (fd05131 에서 확인. q115b 9번 사례)
      if (!FACTIONS[c.issuer] || (c.target != null && !FACTIONS[c.target]) || !QUEST_TYPES[c.type] || !PROVINCES[c.province]) return 'contract';
      return null;
    };
    const odd = [];
    if (!Array.isArray(s.missions)) {
      if (s.missions != null) odd.push({ why: 'list', mission: s.missions });
      s.missions = [];
    }
    const keep = [], seen = new Map();
    s.missions.forEach((mi) => {
      let w = why(mi);
      // 같은 번호의 두 번째 기록: 앞 기록을 남기고 뒤 기록을 뗀다 (통째로 겹친 것이면 그 출격은 한 번만 돌아온다)
      if (!w && mi.id != null && seen.has(mi.id)) w = JSON.stringify(mi) === JSON.stringify(seen.get(mi.id)) ? 'copy' : 'dup';
      if (w) odd.push({ why: w, mission: mi });
      else { keep.push(mi); if (mi.id != null) seen.set(mi.id, mi); }
    });
    s.missions = keep;
    const mercs = Array.isArray(s.mercs) ? s.mercs : [], comps = Array.isArray(s.companies) ? s.companies : [];
    const live = new Set(keep.map((mi) => mi.id)), byId = new Map(mercs.filter(Boolean).map((m) => [m.id, m]));
    // 남은 출격의 단원 목록에서, 자기 기록이 다른 곳을 가리키는 단원을 뺀다 (없는 번호는 그대로 — 출격 중에 길드를 떠난 단원일 수 있다. 귀환 판정이 이미 건너뛴다)
    const stray = [];
    keep.forEach((mi) => mi.units.forEach((u) => {
      if (!u.memberIds) return;
      const out = u.memberIds.filter((id) => { const m = byId.get(id); return m && m.missionId !== mi.id && (m.status !== 'quest' || live.has(m.missionId)); });
      if (!out.length) return;
      u.memberIds = u.memberIds.filter((id) => !out.includes(id));
      stray.push({ mi, companyId: u.companyId, out });
    }));
    // 남은 출격이 붙든 것: 그 출격의 용병단 목록에 적힌 용병단·단원 (번호만 빠진 출격의 단원도 목록으로 붙든다 — 그 출격은 그대로 돌아온다)
    const held = new Set();
    keep.forEach((mi) => mi.units.forEach((u) => { held.add(`c${u.companyId}`); (u.memberIds || []).forEach((id) => held.add(`m${id}`)); }));
    const awayM = (m) => m && m.status === 'quest' && !held.has(`m${m.id}`);
    const awayC = (c) => c && c.missionId != null && !held.has(`c${c.id}`);
    if (!odd.length && !stray.length && !mercs.some(awayM) && !comps.some(awayC)) return 0;
    s.missionOdd = Array.isArray(s.missionOdd) ? s.missionOdd : [];
    // 집으로: 출격 중 표시만 푼다 (결과가 없으니 경험치·의욕·부상·관계는 그대로)
    const home = (id) => {
      let n = 0;
      mercs.forEach((m) => { if (awayM(m) && (id === undefined || m.missionId === id)) { m.status = 'idle'; m.missionId = null; n++; } });
      comps.forEach((c) => { if (awayC(c) && (id === undefined || c.missionId === id)) c.missionId = null; });
      return n;
    };
    const titleOf = (mi) => (mi && obj(mi.contract) && typeof mi.contract.title === 'string' && mi.contract.title ? mi.contract.title : null);
    let back = 0;
    odd.forEach((o) => {
      s.missionOdd.push({ day: s.day, why: o.why, mission: o.mission });
      const mi = obj(o.mission) ? o.mission : null;
      const n = mi && mi.id != null ? home(mi.id) : 0;
      back += n;
      const title = titleOf(mi);
      if (o.why === 'copy') this.log(`[${title || '이름 없는 의뢰'}] 저장에 같은 출격 기록이 두 번 적혀 있어, 겹친 기록 하나는 따로 떼어 두었습니다. 이 출격의 결과는 한 번만 정합니다.`, 'bad');
      else this.log(`${title ? `[${title}] 저장된 이 출격의 기록이` : '저장된 출격 기록 하나가'} 손상되어 결과를 정할 수 없습니다. 이 출격은 결과 없이 끝냅니다 (보상·명성 변화, 부상·전사 없음).${n ? ` 나가 있던 단원 ${n}명은 집으로 돌아왔습니다.` : ''} 나머지 진행은 그대로 이어 합니다.`, 'bad');
    });
    let cut = 0;
    stray.forEach((x) => {
      s.missionOdd.push({ day: s.day, why: 'stray', missionId: x.mi.id, companyId: x.companyId, memberIds: x.out });
      cut += x.out.length;
      this.log(`[${titleOf(x.mi) || '이름 없는 의뢰'}] 저장된 출격 기록에 이 출격에 나가지 않은 단원 ${x.out.length}명이 함께 적혀 있어, 그 단원은 이 출격에서 뺐습니다. 이 출격은 나간 단원으로 그대로 돌아옵니다.`, 'bad');
    });
    const rest = home(undefined);
    if (rest) this.log(`저장에 출격 중으로 적힌 단원 ${rest}명의 출격 기록을 찾을 수 없어 집으로 돌려보냈습니다. 결과·보상 변화는 없습니다.`, 'bad');
    if (typeof console !== 'undefined') console.warn(`[Q120] 손상된 출격 기록 ${odd.length}건을 missionOdd 로 떼어 둠 · 귀가 단원 ${back + rest}명 · 목록에서 뺀 단원 ${cut}명`);
    return odd.length + rest + cut;
  },
  // Q115 남은 곳: 저장에 있지만 상한 전투 편성인가 (불러올 때 한 번 — 읽기만). 빠진 편성(spec 없음)은 여기서 보지 않는다.
  //  bm 이 있는데 무리 목록(groups — 각 무리의 units)이 빠졌거나 사천왕 각개 편성이 빠짐 → 전투가 못 돌아 말없이 굴림 판정으로 갔다 (muster battleResolve 의 catch)
  //  bm 이 지워짐 → 굴림 출격(rseed 를 늘 갖는다)이 아니고 전투 모드 편성의 흔적(kind·사천왕·전투 시드 — js/muster.js muster)이 남은 것만
  //  검수 3-3: 굴림 출격(rseed)은 편성을 읽지 않으니 맨 먼저 뺀다 (상한 편성이 굴림 출격을 전투로 바꾸던 것). 전투 편성은 전투가 읽는 값까지 본다 —
  //  전투 시드·권장/보낸 인원·제한 시간이 수, 무리마다 편(0·1)과 비지 않은 유닛 목록(유닛마다 능력치 st 와 그 체력), 두 편 모두 무리가 있음.
  //  사천왕 결전은 의뢰가 결전이면 kings 가 있어야 하고, 재앙(cal)·부전승·건너뜀 목록·각개 전투(자리 번호·용병단·편성)가 맞고, 각개 전투+건너뜀 = 우리 무리 수.
  //  bm 이 없고 흔적도 없는 편성이 객체가 아니거나 무리 목록이 비었으면 빠진 편성과 같은 규칙으로 본다 (load — 굳힌 예상 mission.est 가 있거나 전투 모드일 때만 다시 만든다)
  specBroken(mission) {
    const sp = mission && mission.spec;
    if (!sp) return false;
    if (mission.rseed != null) return false;
    const gone = () => !!(mission.est || this.battleMode());
    if (typeof sp !== 'object' || Array.isArray(sp)) return gone();
    const num = (x) => typeof x === 'number' && isFinite(x), opt = (x) => x == null || num(x);
    const unit = (u) => !!u && typeof u === 'object' && !!u.st && typeof u.st === 'object' && num(u.st.hp) && u.st.hp > 0;
    const ok = (x) => !!x && typeof x === 'object' && num(x.seed) && opt(x.need) && opt(x.heads) && opt(x.limit)
      && Array.isArray(x.groups) && x.groups.length > 0
      && x.groups.every((g) => g && (g.side === 0 || g.side === 1) && Array.isArray(g.units) && g.units.length > 0 && g.units.every(unit))
      && x.groups.some((g) => g.side === 0) && x.groups.some((g) => g.side === 1);
    if (sp.bm) {
      if (!ok(sp)) return true;
      const K = sp.kings;
      if (mission.contract && mission.contract.kings && !K && typeof KINGS !== 'undefined') return true;
      if (!K) return false;
      return !(typeof K === 'object' && typeof FACTIONS !== 'undefined' && FACTIONS[K.cal] && Array.isArray(K.free) && Array.isArray(K.skipped) && Array.isArray(K.duels)
        && K.duels.every((d) => d && Number.isInteger(d.slot) && d.companyId != null && ok(d.spec))
        && K.duels.length + K.skipped.length === sp.groups.filter((g) => g.side === 0).length);
    }
    let seed = null;
    try { seed = Stats.mix(this.contractSalt(mission.contract), 0xb7); } catch (e) { seed = null; }
    return sp.kind != null || !!sp.kings || (seed != null && sp.seed === seed) || (!(Array.isArray(sp.groups) && sp.groups.length) && gone());
  },
  // Q68: 저장 원문에서 날짜·형식·대륙·길드 이름만 읽는다 (읽을 수 없으면 null). 던지지 않는다
  rawSaveInfo(raw) {
    try {
      const st = JSON.parse(raw);
      if (!st || typeof st !== 'object' || Array.isArray(st)) return null;
      return { day: Number.isFinite(st.day) ? st.day : null, version: st.version == null ? null : st.version, world: st.world == null ? null : st.world,
        guild: typeof st.guildName === 'string' ? st.guildName : null };
    } catch (e) { return null; }
  },
  // Q68: 보관한 옛 저장 목록 [{ key, slot, raw }] (메뉴의 내려받기·지우기, js/ui.js)
  saveBackups() {
    const out = [];
    SAVE_BACKUP_KEYS.forEach((key, i) => {
      let raw = null;
      try { raw = localStorage.getItem(key); } catch (e) { /* 못 읽으면 없는 것으로 */ }
      if (raw != null) out.push({ key, slot: i + 1, raw });
    });
    return out;
  },
  dropBackup(key) {
    if (!SAVE_BACKUP_KEYS.includes(key)) return false;
    try { localStorage.removeItem(key); return true; } catch (e) { return false; }
  },
  // Q69: 지우는 것도 이 탭의 쓰기 — 다른 탭이 그사이 진행했으면(낡은 탭) 지우지 않는다. 지운 뒤 기준은 「저장 없음」
  clearSave() {
    if (this.tabGuard && (this.tabStale || this.tabChanged())) { this.markTabStale(); return; }
    try {
      localStorage.removeItem(SAVE_KEY);
      if (this.tabGuard) this.seenRaw = null;
      // Q115 (검수 4): 지웠으면 돌아갈 날도 없다 — 저장 실패 띠가 지운 날을 말하지 않게
      this.savedDay = null;
      if (this.saveErr) this.saveNotify();
    } catch (e) { /* 무시 */ }
  },

  log(text, kind = '') {
    this.state.log.unshift({ day: this.state.day, text, kind });
    if (this.state.log.length > 200) this.state.log.length = 200;
  },

  // ───────── 길드 등급 / 시설 ─────────
  // 길드 등급: 명성 등급. 새 규칙 판(rkT().exam)은 min(명성 등급, 심사 등급 gateIndex()) — 명성은 심사 동안에도 쌓인다
  rankIndex() {
    const i = this.repRankIndex();
    return this.rankPace() && this.rkT().exam ? Math.min(i, this.gateIndex()) : i;
  },
  // 명성만으로 본 등급 (옛 규칙의 rankIndex)
  repRankIndex() {
    let idx = 0;
    RANKS.forEach((r, i) => { if (this.state.rep >= r.rep) idx = i; });
    return idx;
  },
  rank() { return RANKS[this.rankIndex()]; },
  nextRank() { return RANKS[this.rankIndex() + 1] || null; },
  bedsUsed() { return this.state.mercs.filter((m) => !this.isCaptain(m)).length; },
  // 여관 침상 (js/data.js FACILITY_TUNING.dorm): 옛 표 6 + 3×단계, 새 규칙 판은 max(그것, 2 + 2×단계 + 4×최대 용병단 수)
  capacity() { return facBeds(this.facT().dorm, this.state.facilities.dorm, this.maxCompanies()); },
  // 여관이 가득할 때의 안내 (화면·알림 글만): 새 규칙 판(facT().dorm.bedsCo)은 사무실(직속 용병단 수)도 침상을 늘린다
  bedsFullText() { return `길드 여관이 가득 찼습니다. ${this.facT().dorm.bedsCo ? '여관을 증축하거나 사무실을 늘리세요.' : '여관을 증축하세요.'}`; },
  facilityCost(key) {
    const lv = this.state.facilities[key];
    return Math.round(FACILITIES[key].baseCost * Math.pow(1.8, lv));
  },
  upgrade(key) {
    const s = this.state, f = FACILITIES[key];
    if (s.facilities[key] >= f.max) return;
    const cost = this.facilityCost(key);
    if (s.gold < cost) return this.toast('금화가 부족합니다.');
    s.gold -= cost;
    s.facilities[key]++;
    this.log(`${f.name}${josa(f.name, '을', '를')} ${s.facilities[key]}단계로 증축했습니다. (-${goldNum(cost)} 금화)`, 'good');
    if (key === 'board') this.fillContracts(true);
    if (key === 'forge') this.refreshShop();
    this.saveManagement();
  },

  // ───────── 용병: 대장과 대원 ─────────
  // 얼굴은 성장·전투 난수와 독립적으로 한 번만 배정한다. 저장 이관 시 이름과 색은 유지한다.
  assignUnitFace(name, look, seed, preserve = false) {
    if (!this.yearTurns || !look || look.cap || look.hcls || look.npc) return;
    const faces = UNIT_FACES[look.cls];
    if (!faces) return;
    const gender = UNIT_NAMES.female.includes(name) ? 'female' : UNIT_NAMES.male.includes(name) ? 'male' : null;
    if (look.uniform != null && (!gender || faces[gender].includes(look.face) && look.gender === gender)) return;
    const s = this.state, variants = faces[gender];
    const peers = [...s.mercs, ...s.recruits, ...(s.scout?.list || [])]
      .map(x => x.look).filter(x => x && x !== look && x.cls === look.cls && x.face);
    const hash = Stats.mix(seed, 0x66616365) >>> 0;
    const counts = [0, 0, 0];
    for (const p of peers) if (p.uniform != null) counts[p.uniform]++;
    const ids = [0, 1, 2].filter(i => counts[i] === Math.min(...counts));
    look.uniform ??= ids[hash % ids.length];
    if (!gender) return;
    const count = face => peers.filter(x => x.face === face).length;
    const least = Math.min(...variants.map(count));
    const pool = variants.filter(face => count(face) === least);
    look.gender = gender;
    look.face = pool[hash % pool.length];
    look.longHair = look.face.startsWith('l');
    if (preserve) return;
    const same = peers.filter(x => x.face === look.face);
    const free = UNIT_HAIR.filter(hair => !same.some(x => x.hair === hair));
    const distinct = UNIT_HAIR.filter(hair => !same.some(x => x.hair === hair && x.skin === look.skin));
    const colors = free.length ? free : distinct.length ? distinct : UNIT_HAIR;
    look.hair = colors[(hash >>> 8) % colors.length];
  },
  restoreUnitFaces(s) {
    for (const m of [...s.mercs, ...s.recruits]) {
      if (this.isOrdinaryUnit(m)) this.assignUnitFace(m.name, m.look, m.id, true);
      if (m.elite && ADV_CLASSES[m.adv]?.faction === m.elite) m.look.elite = m.elite;
    }
    for (const p of s.scout?.list || []) this.assignUnitFace(p.name, p.look, p.seed, true);
  },
  uniqueMercName(r = Math.random, unit = false) {
    const usedNames = new Set(this.state ? [...this.state.mercs, ...this.state.recruits].map((m) => m.name) : []);
    if (this.state && this.state.scout) this.state.scout.list.forEach((p) => usedNames.add(p.name));   // 스카우팅 판의 지원자 이름 (끈 판은 s.scout 가 없어 집합 그대로)
    if (this.state && this.state.staff) {   // (P1.5) 스태프와 스태프 카드 이름 (s.staff 가 있는 판만)
      Object.values(this.state.staff).forEach((p) => usedNames.add(p.name));
      (this.state.scout && this.state.scout.staffCards || []).forEach((c) => usedNames.add(c.name));
    }
    Object.values(HEROES).forEach((h) => usedNames.add(h.name));
    Object.values(CAPTAINS).forEach((c) => usedNames.add(c.name));
    if (unit && this.yearTurns) {
      const names = [...UNIT_NAMES.male, ...UNIT_NAMES.female];
      const available = names.filter(n => !usedNames.has(n));
      if (available.length) return pickBy(r, available);
      return pickBy(r, names);
    }
    let name = pickBy(r, NAMES), tries = 0;
    while (usedNames.has(name) && tries++ < 40) name = pickBy(r, NAMES);
    return name;
  },
  // r: 난수열 (기본은 세계 난수). 임무 결과로 생기는 단원(영입 의뢰를 끝낸 대장)은 임무 시드의 난수열을 받는다 (Q35).
  // 이름 고르기는 다시 뽑는 횟수가 지금 명단에 달려 있으므로, 그때는 한 번 뽑은 값으로 갈라 낸 난수열을 따로 쓴다 (뒤의 굴림이 밀리지 않게)
  baseMerc(role, cls, stats, r = Math.random) {
    const nameRng = r === Math.random ? r : Stats.rng(Math.floor(r() * 4294967296) || 1);
    return {
      id: this.state ? this.state.nextId++ : 0,
      name: this.uniqueMercName(nameRng, role === 'unit' && !!this.state?.unitSalt), role, cls, level: 1, exp: 0,
      str: stats.str, dex: stats.dex, int: stats.int, maxHp: stats.hp,
      trait: 'none', grow: { str: 0, dex: 0, int: 0, hp: 0 },
      status: 'idle', injury: 0, missionId: null, quests: 0, bond: 0, companyId: null,
      fatigue: 0, morale: randBy(r, 60, 75), rel: {}, lastQuest: this.state ? this.state.day : 1,
      equip: { weapon: null, armor: null, trinket: null },
      look: { cls, skin: pickBy(r, SKIN_TONES), hair: pickBy(r, HAIR_COLORS), longHair: r() < 0.4 },
    };
  },
  // 용병 유닛: 같은 직업·레벨·자질이면 능력치가 같다 (자질 없이 만들면 C — 시작 대원·세력 정예·측정 도구의 「평균 대원」)
  // r: 이름·외형 굴림 난수열 (기본 세계 난수; 대장 합류 보상 숙련병은 합류 임무의 난수열 — Q35)
  // nat: { apt, trait, origin } — 자질 규칙 판의 모집(rollUnitNature)이 만들 때 한 번 정해 넘긴다. 레벨을 올리기 전에 적으므로
  //      숙련병의 이미 올린 레벨에도 자질이 반영된다. Lv1 기초치 = floor(기초치 × 배율), 남는 소수는 성장 누적기(m.grow)로
  makeUnit(cls, level = 1, r = Math.random, nat = null) {
    const m = this.baseMerc('unit', cls, CLASSES[cls].base, r);
    if (this.state?.yearRules && this.state.unitSalt) this.assignUnitFace(m.name, m.look, m.id);
    if (nat) {
      // v2 판(nat.gv): 성장률 값을 적고 기초치는 약한 배율(aptBaseMul). v1 판: 자질 글자, 기초치·성장 같은 배율
      if (nat.gv != null) m.gv = nat.gv; else m.apt = nat.apt || 'C';
      const mul = this.aptBaseMul(m), base = CLASSES[cls].base;
      if (mul !== 1) ['str', 'dex', 'int', 'hp'].forEach((k) => {
        const key = k === 'hp' ? 'maxHp' : k, x = base[k] * mul;
        m[key] = Math.floor(x + 1e-9);
        m.grow[k] = Math.max(0, x - m[key]);
      });
      if (nat.trait && nat.trait !== 'none') m.trait = nat.trait;
      if (nat.trait2) m.trait2 = nat.trait2;
      if (nat.trait3) m.trait3 = nat.trait3;
      if (nat.origin) m.origin = nat.origin;
    }
    for (let i = 1; i < level; i++) this.levelUp(m, true);
    return m;
  },
  // ───────── 대원 자질·특성 (js/unit_rules.js UNIT_RULES, 꺼 둔 스위치) ─────────
  unitRulesOn() { return typeof UNIT_RULES !== 'undefined' && !!UNIT_RULES.on; },
  // ───────── 후반 성장 개편 (js/classes.js PACE_RULES · LEVEL_TUNING.pace, 꺼 둔 스위치) ─────────
  // 스위치는 새 게임을 만들 때만 본다. 판의 규칙은 판의 표시(s.paceRule)만 본다 (unitRule 과 같은 방식 — 켠 판 저장을 끈 빌드에서 불러와도 그 판 규칙 그대로)
  paceRulesOn() { return typeof PACE_RULES !== 'undefined' && !!PACE_RULES.on; },
  pace() { return !!(this.state && this.state.paceRule); },
  // 이 판의 레벨 표: 새 규칙 판은 LEVEL_PACE (옛 표 위에 pace 를 덮은 것), 아니면 LEVEL_TUNING (옛 표)
  lvT() { return this.pace() && typeof LEVEL_PACE !== 'undefined' ? LEVEL_PACE : LEVEL_TUNING; },
  // 이 판의 명성·등급 표 (js/data.js RANK_TUNING): 새 규칙 판은 RANK_PACE (승급 심사·중반 덤 1.0·봉인 준비), 아니면 옛 표 (심사·준비 없음)
  rkT() { return this.rankPace() ? RANK_PACE : RANK_TUNING; },
  // 등급·봉인 쪽 새 규칙 판: s.paceRule >= 2 (P1 성장 쪽만 있던 판 1 은 옛 등급 규칙 그대로)
  rankPace() { return this.pace() && this.state.paceRule >= 2 && typeof RANK_PACE !== 'undefined'; },
  // 시설 쪽 새 규칙 판: s.paceRule >= 3 (§7 — 1·2 로 만든 판은 시설 옛 효과 그대로)
  facPace() { return this.pace() && this.state.paceRule >= 3 && typeof FACILITY_PACE !== 'undefined'; },
  // 이 판의 시설 표 (js/data.js FACILITY_TUNING): 새 규칙 판은 FACILITY_PACE, 아니면 옛 표 (지금 효과 그대로)
  // 영웅 개편·최종 결전 4부대 판: s.paceRule >= 4 (12-05 — 3 으로 만든 판은 옛 영웅·옛 최종 결전 그대로)
  heroPace() { return this.pace() && this.state.paceRule >= 4 && typeof HERO_PACE !== 'undefined' && !HERO_PACE.off; },
  kingsFinal() { return this.pace() && this.state.paceRule >= 4 && typeof KINGS !== 'undefined'; },
  // 패권 섬멸전 판: s.paceRule >= 5 (js/data.js HEGEMON_WAR — 4 로 만든 판은 섬멸전 없음)
  warPace() { return this.pace() && this.state.paceRule >= 5 && typeof HEGEMON_WAR !== 'undefined' && !HEGEMON_WAR.off; },
  facT() { return this.facPace() ? FACILITY_PACE : FACILITY_TUNING; },
  // 중후반 등급 정체 풀기 판: s.paceRule >= 6 (js/classes.js LEVEL_TUNING.rankCurve — 5 로 만든 판은 옛 기대 레벨 그대로)
  curvePace() { const C = this.lvT().rankCurve; return this.pace() && this.state.paceRule >= 6 && !!C && !C.off; },
  // 판의 레벨 속도 표: rule 8 판은 rankCurve 위에 rankCurve8 을 덮은 것 (명성 배율·등급 체류)
  rankCurve() {
    const T = this.lvT(), C = T.rankCurve;
    return this.state.paceRule >= 8 && T.rankCurve8 ? { ...C, ...T.rankCurve8 } : C;
  },
  // 밸런스 1차 (paceRule >= 8 판만, docs/plans/2026-12-06_balance_pass1.md): 전투 모드 일반 의뢰의 별 → 적 레벨 표 (Stats.ELV_BM8, 옛 판 null = ELV_BM)
  starTab() { return this.pace() && this.state.paceRule >= 8 && typeof Stats !== 'undefined' && Stats.ELV_BM8 ? Stats.ELV_BM8 : null; },
  // 사천왕 결전 값: rule 8 판은 Stats.KN 위에 KINGS8 을 덮은 것 (옛 판 rule 4–7 은 Stats.KN 그대로)
  kingsKN() {
    const KN = Stats.KN;
    return this.pace() && this.state.paceRule >= 8 && KN.KINGS8 ? { ...KN, ...KN.KINGS8 } : KN;
  },
  // 명성 받는 배율 (rule 8 판 repMul, 아니면 1)
  repMul() { return this.curvePace() ? (this.rankCurve().repMul ?? 1) : 1; },
  // 명성 더하기 (배율, 반올림). 양수만 줄인다 — 잃는 명성은 배율 전 값 그대로 (의뢰 패배는 c.repMul 로 되돌려 센다, js/contract.js)
  // 의뢰 실패로 잃는 명성의 기준: rule 8 판은 배율 전 기준 × (지금 카드 값 / 처음 카드 값 — 이야기·보스 ×2·×3), 그 밖은 덤을 뺀 카드 값 (옛 저장 그대로)
  repLossBase(c) {
    if (c.repBase != null && c.repCard) return c.repBase * (c.rep / c.repCard);
    return c.repMul ? c.rep / c.repMul : c.rep;
  },
  addRep(v) { const g = v > 0 ? Math.round(v * this.repMul()) : v; this.state.rep += g; return g; },
  // 승급비 (tier 1 상급 · 2 최상급): 훈련장 「승급 교육」 −promoCut×단계 (옛 표 0 — PROMOTE_COST·MASTER_COST 그대로)
  promoteCost(tier) {
    const base = tier === 2 ? MASTER_COST : PROMOTE_COST, cut = this.facT().training.promoCut * this.state.facilities.training;
    return cut ? Math.round(base * (1 - cut)) : base;
  },
  // 훈련 천장: 가장 센 직속 용병단(대장 아닌 대원이 있는)의 대장 아닌 평균 레벨 − ceilGap. 직속 용병단에 대원이 없으면 null
  // Require a trained core so parking one veteran alone cannot unlock supply tiers.
  supplyLevel() {
    if(!this.yearTurns)return 0;
    let best=0;
    for(const c of this.ownCompanies()){
      const crew=this.members(c).filter(m=>!this.isCaptain(m));
      if(crew.length>=3)best=Math.max(best,Math.floor(crew.reduce((n,m)=>n+m.level,0)/crew.length));
    }
    return best;
  },
  trainCeiling() {
    let top = null;
    this.ownCompanies().forEach((c) => {
      const crew = this.members(c).filter((m) => !this.isCaptain(m));
      if (!crew.length) return;
      const a = crew.reduce((x, m) => x + m.level, 0) / crew.length;
      if (top == null || a > top) top = a;
    });
    return top == null ? null : top - this.facT().training.ceilGap;
  },
  // 「선배 지도 넓힘」 (새 규칙 판, facT().training.mentorGap): 대장 아닌 대원의 기대 레벨 = max(등급 기대 레벨, 천장 − mentorGap[훈련장 단계]).
  // 옛 표(null)·훈련장 없음은 parLevel() 그대로. 천장은 부를 때마다 지금 용병단으로 잰다 (같은 날·같은 임무 안에서도 앞서 오른 레벨이 반영된다 — 결정적)
  mentorPar() {
    const par = this.parLevel(), G = this.facT().training.mentorGap, lv = this.state.facilities.training;
    const g = G && lv > 0 ? G[Math.min(lv, G.length - 1)] : null;
    if (g == null) return par;
    const ceil = this.trainCeiling();
    return ceil == null ? par : Math.max(par, ceil - g);
  },
  // 하루 훈련 경험치 (지도 배율 전): 단계 × trainXp. 새 규칙 판 「레벨 몫 훈련」: 대장 아닌 대원이 천장(ceil) 아래면 max(그것, share × 단계 × 다음 레벨 경험치)
  trainXpOf(m, ceil) {
    const lv = this.state.facilities.training, T = this.facT().training;
    let xp = lv * this.lvT().trainXp;
    if (T.share && ceil != null && !this.isCaptain(m) && m.level < ceil) xp = Math.max(xp, T.share * lv * this.expToNext(m));
    // (P1.5) 사범: 천장 아래·대장 아닌 대원만 ×1.1/×1.2/×1.3 (상한 staff.limits.train). s.staff 가 있는 판만 — 끈 판 식은 그대로
    if (this.state.staff && ceil != null && !this.isCaptain(m) && m.level < ceil) xp *= Math.min(SCOUT_RULES.staff.limits.train, 1 + this.staffFx('trainer', 'xp'));
    if(this.yearTurns)xp+=8*this.stationedLevel(m,'drill');
    if (this.yearTurns && this.state.ledger?.path==='academy') xp *= 1.35;
    return Math.round(xp * (this.hasTrait(m, 'lazy') ? 0.5 : 1) * this.mentorMul(m) * (this.hasFx(m) ? this.traitFx(m, 'train') : 1));
  },
  // 범용 특성 「교관」: 같은 용병단에 교관(자기 말고)이 있으면 훈련장 경험치 +mentor (여럿이어도 한 번). 교관이 없는 판은 1
  mentorMul(m) {
    if (!this.state.unitRule || m.companyId == null || typeof UNIT_RULES === 'undefined') return 1;
    const t = this.state.mercs.find((x) => x.id !== m.id && x.companyId === m.companyId && this.hasTrait(x, 'mentor'));
    return t ? 1 + UNIT_RULES.fx.mentor.mentor : 1;
  },
  // 의무실 부상·사망 확률 배율 (key 'injury' | 'death'): 1 − 값 × 단계 (옛 표 0 → 1)
  infirmaryCut(key) { return 1 - this.facT().infirmary[key] * this.state.facilities.infirmary; },
  // 출정 피로 10 + 7×일, 새 규칙 판은 의무실 −march×단계 (옛 표 그대로)
  // (P1.5) 의무관 −4/−8/−12% 를 의무실 몫에 더한다 — 합 상한 staff.limits.march (0.5). s.staff 가 있는 판만
  marchFatigue(days, c) {
    const f = this.yearTurns && c && this.monsterBoardCard(c) && !c.operation ? 5 : 10 + days * 7 + (this.yearTurns && days && c ? this.seasons[this.seasonIndex()].march : 0);
    let k = this.facT().infirmary.march * this.state.facilities.infirmary;
    if (this.state.staff) k = Math.min(SCOUT_RULES.staff.limits.march, k + this.staffFx('medic', 'march'));
    return k ? Math.round(f * (1 - k)) : f;
  },
  // 전투 모드 중반 명성 덤 (contract.js makeContract): 판의 표 값, 옛 표는 Stats.KN.BM_MID_REP (2.25) 그대로
  midRep() { const v = this.rkT().midRep; return v == null ? Stats.KN.BM_MID_REP : v; },
  // ───────── 승급 심사 (새 규칙 판, rkT().exam — §3.3) ─────────
  // 심사에서 보는 단계: 특별 용병(영웅)은 직업 단계가 없으니 레벨로 (≥20 최상급 · ≥10 상급), 일반 대원·세력 정예는 직업 단계
  examTier(m) { return m.hero || m.hcls || m.legacy ? (m.level >= 20 ? 2 : m.level >= 10 ? 1 : 0) : this.classTier(m); },
  // 조항 [n, tier, avg, cap] 을 채우는 직속 용병단 수: 대장 포함 4명 이상, 대장 아닌 대원 모두 단계 ≥ tier, 그 평균 레벨 ≥ avg, 대장 레벨 ≥ cap
  // (조항마다 따로 센다 — 주력이 「용병단 3개」에도 들어간다)
  examCount(cl) { return this.ownCompanies().filter((c) => this.examFit(c, cl).ok).length; },
  // D49: 한 용병단이 조항 [n, tier, avg, cap] 을 채우나와 모자란 몫 (examCount 가 이 ok 를 센다 — 화면의 「무엇이 모자란가」도 같은 셈을 읽는다).
  // { c, heads: 대장 포함 인원, low: 단계가 tier 아래인 대원 수, avg: 대장 아닌 대원 평균 레벨(대원 없으면 0), lead: 대장 레벨(없으면 0), ok }
  examFit(c, cl) {
    const [, tier, avg, cap] = cl, ms = this.members(c);
    const crew = ms.filter((m) => !this.isCaptain(m)), lead = ms.find((m) => this.isCaptain(m)), lv = lead ? lead.level : 0;
    const low = crew.filter((m) => this.examTier(m) < tier).length, mean = crew.length ? crew.reduce((a, m) => a + m.level, 0) / crew.length : 0;
    return { c, heads: ms.length, low, avg: mean, lead: lv, ok: ms.length >= 4 && crew.length > 0 && lv >= cap && !low && mean >= avg };
  },
  examPass(clauses) { return !clauses || clauses.every((cl) => this.examCount(cl) >= cl[0]); },
  // 심사 등급: s.gateRank (마지막으로 통과한 심사 등급, 내려가지 않는다) 위로 심사가 없는 등급은 그대로 열려 있다 (F~C)
  gateIndex() {
    const E = this.rkT().exam;
    if (!E) return RANKS.length - 1;
    let g = this.state.gateRank || 0;
    while (g + 1 < RANKS.length && !E[RANKS[g + 1].name]) g++;
    return g;
  },
  // 심사 글 (일지·화면): 「주력 용병단(4명 이상) 대원 전원 최상급·평균 Lv22·대장 Lv20, 용병단 3개(각 4명 이상) 대원 전원 상급·평균 Lv15」
  examText(clauses) {
    return (clauses || []).map(([n, tier, avg, cap]) => [n === 1 ? '주력 용병단(4명 이상)' : `용병단 ${n}개(각 4명 이상)`,
      [tier ? `대원 전원 ${tier === 2 ? '최상급' : '상급'}` : '대원', `평균 Lv${avg}`, cap ? `대장 Lv${cap}` : null].filter(Boolean).join('·')].join(' ')).join(', ');
  },
  // 다음 심사의 형편 (화면용, 상태를 바꾸지 않는다): { rank: 다음 심사 등급 이름, clauses: [{ need, have, text }], waiting: 명성은 닿았는데 심사에 막혔나 } 또는 null
  examStatus() {
    const E = this.rkT().exam;
    if (!this.rankPace() || !E) return null;
    const g = this.gateIndex(), nx = RANKS[g + 1];
    if (!nx) return null;
    const cls = E[nx.name];
    const dl = this.dwellLeft();
    return { rank: nx.name, waiting: this.repRankIndex() > g, text: this.examText(cls), dwell: dl === Infinity ? 0 : dl,
      clauses: cls.map((cl) => ({ need: cl[0], have: this.examCount(cl), text: this.examText([cl]) })) };
  },
  // rule 8 판 등급 체류: 실제 등급(rankIndex)이 처음 오른 날 (s.rankUpIdx 최고 등급 색인, s.rankUpDay 그날). 이야기 보상처럼 하루 진행 밖에서
  // 명성이 올라도 다음 심사 전에 적힌다 (gateDaily 앞·뒤에서 부른다). 등급이 내려갔다 다시 올라도 처음 오른 날 그대로
  // rule 8 판: 다음 심사까지 남은 체류 날 (실제 등급이 심사 바로 아래보다 낮으면 Infinity — 명성이 먼저 닿아야 한다). 다른 판은 0
  dwellLeft() {
    const dw = this.curvePace() ? this.rankCurve().dwell : 0;
    if (!dw) return 0;
    const s = this.state;
    if (this.rankIndex() < this.gateIndex()) return Infinity;
    return s.rankUpDay == null ? 0 : Math.max(0, dw - (s.day - s.rankUpDay));
  },
  rankMark() {
    const s = this.state, ri = this.rankIndex();
    if (ri > (s.rankUpIdx || 0)) { s.rankUpIdx = ri; s.rankUpDay = s.day; }
  },
  // 하루 한 번 (nextDay 의 등급 확인 바로 앞): 다음 심사를 통과하면 심사 등급이 한 칸 오른다 (하루 한 칸, 내려가지 않음 — 대원이 죽거나 떠나도).
  // 명성은 닿았는데 심사에 막히면 그 등급마다 한 번 일지에 적는다 (s.gateNote = 적은 등급 색인)
  gateDaily() {
    const s = this.state, E = this.rkT().exam;
    if (!this.rankPace() || !E) return;
    const g = this.gateIndex(), nx = RANKS[g + 1];
    if (!nx) return;
    // rule 8 판: 실제 등급이 심사 바로 아래 등급에 올라 dwell 일이 지나야 다음 심사를 본다 (B → S 직행 막기).
    // 명성이 늦어 실제 등급이 그 아래면 심사도 미룬다 — 심사를 먼저 통과해 두었다가 명성이 차는 날 두 칸 연달아 오르지 않게
    // 막힌 동안에도 「명성은 닿았지만 심사를 기다립니다」 일지는 그대로 적는다
    if (this.curvePace() && this.rankCurve().dwell) this.rankMark();
    if (!this.dwellLeft() && this.examPass(E[nx.name])) { s.gateRank = g + 1; return; }
    if (this.repRankIndex() > g && (s.gateNote || 0) < g + 1) {
      s.gateNote = g + 1;
      this.log(`명성은 ${nx.name} 길드 등급에 닿았지만 승급 심사(${this.examText(E[nx.name])})를 기다립니다. 심사를 통과하면 ${nx.name} 길드 등급이 됩니다.`, 'event');
    }
  },
  // 늦은 판 상한 (lateCaps.vet·elite·ext): max(min, 기대 레벨 − gap). gap 이 없으면(옛 표) min 그대로
  lateCap(key) {
    const c = this.lvT().lateCaps[key];
    return c.gap == null ? c.min : Math.max(c.min, Math.floor(this.parLevel() - c.gap));
  },
  // 늦은 판 바닥: 새 규칙 판에서 후반 모집(숙련병·세력 정예·외부 용병단)이 기대 레벨 − gap 아래로 오지 않게 (난수 없음). 옛 표는 0 (바닥 없음)
  lateFloor(key) {
    const c = this.lvT().lateCaps[key];
    return c.gap == null ? 0 : Math.floor(this.parLevel() - c.gap);
  },
  // 자질·특성이 붙는 「일반 대원」: 영웅·세력 정예·대장은 아니다
  isOrdinaryUnit(m) { return !!m && m.role === 'unit' && !m.hero && !m.hcls && !m.elite; },
  // 화면에 보일 자질 글자: 적힌 값, 자질 규칙 판의 일반 대원은 없으면 C (읽을 때만의 기본값 — 저장에 적지 않는다), 그 밖은 null
  // 성장률 값: 일반 대원은 적힌 gv, v2 판의 대장·영웅은 성능(대장 단·영웅 장)에 맞춘 보장 값 (표시용 — 능력치는 지금 그대로), 그 밖 null
  unitGv(m) {
    if (!m) return null;
    if (m.gv != null) return m.gv;
    const v2 = this.state && this.state.unitRule === 2 && typeof UNIT_RULES !== 'undefined';
    if (!v2 || !(this.isCaptain(m) || m.hcls)) return null;
    const ch = this.isCaptain(m) && typeof CAPTAIN_CHALLENGES !== 'undefined' && CAPTAIN_CHALLENGES[m.cap];
    const perf = m.hcls ? this.heroMul(m) : UNIT_RULES.capPerf[(ch && ch.tier) || 0] || 1;
    return this.gvOfMul(this.gvMul(100) * perf);
  },
  // 곡선의 역: 배율 x 가 되는 값 (곡선 끝 너머는 마지막 기울기로 늘린다 — 대장·영웅 표시용, 정수)
  gvOfMul(x) {
    const C = UNIT_RULES.curve;
    for (let i = 1; i < C.length; i++) {
      const [x1, y1] = C[i], [x0, y0] = C[i - 1];
      if (x <= y1 || i === C.length - 1) return Math.max(0, Math.round(x0 + (x1 - x0) * (x - y0) / (y1 - y0)));
    }
    return C[C.length - 1][0];
  },
  unitApt(m) {
    if (m && m.gv != null) return this.gvGrade(m.gv)[0];
    if (m && m.apt) return m.apt;
    return this.state && this.state.unitRule && this.isOrdinaryUnit(m) ? 'C' : null;
  },
  // 자질 배율 (없거나 C 면 1). 스위치와 무관하게 적힌 자질을 읽는다 — 기초치에 이미 곱해 둔 대원과 성장이 어긋나지 않게
  aptMul(m) {
    if (m.gv != null && typeof UNIT_RULES !== 'undefined') return this.gvMul(m.gv) / this.gvMul(UNIT_RULES.ref);
    return (m.apt && typeof UNIT_RULES !== 'undefined' && UNIT_RULES.apt[m.apt]) ? UNIT_RULES.apt[m.apt].mul : 1;
  },
  // Lv1 기초치 배율: v1 자질은 성장과 같은 배율, v2 성장률 값은 1 + (성장 배율 − 1) × baseK (×0.9–1.3 — 신병이 첫날부터 너무 튀지 않게)
  aptBaseMul(m) {
    const mul = this.aptMul(m);
    return m.gv != null ? 1 + (mul - 1) * UNIT_RULES.baseK : mul;
  },
  // ───────── 유닛 개성화 v2 (UNIT_RULES.curve·grades) ─────────
  // 성장률 값 → 배율 (꺾은 직선, 60 = ×1.0)
  gvMul(v) {
    const C = UNIT_RULES.curve;
    if (v <= C[0][0]) return C[0][1];
    for (let i = 1; i < C.length; i++) {
      const [x1, y1] = C[i], [x0, y0] = C[i - 1];
      if (v <= x1) return y0 + (y1 - y0) * (v - x0) / (x1 - x0);
    }
    return C[C.length - 1][1];
  },
  // 성장률 값의 등급 [글자, 아래 끝, 고용비 배율]
  gvGrade(v) {
    const G = UNIT_RULES.grades;
    let g = G[0];
    G.forEach((x) => { if (v >= x[1]) g = x; });
    return g;
  },
  // 특성 세 칸 (첫 칸 m.trait, m.trait2·m.trait3 — v2 판 일반 대원만)
  hasTrait(m, k) { return !!m && (m.trait === k || m.trait2 === k || m.trait3 === k || m.legacyTrait === k); },
  traitsOf(m) { return [m.trait, m.trait2, m.trait3, m.legacyTrait].filter((k) => k && k !== 'none' && TRAITS[k]); },
  // 범용 특성 효과(UNIT_RULES.fx)가 붙은 대원인가 — 옛 판·대장·영웅·정예는 false (그 판 계산이 한 글자도 안 바뀌게)
  hasFx(m) { return typeof UNIT_RULES !== 'undefined' && !!(m.trait2 || m.trait3 || this.fxOf(m.trait, m) || m.legacyTrait); },
  // 특성 하나의 효과표 — 옛 특성의 개성화 덤(v2only)은 v2 판의 일반 대원에게만 (옛 판·대장·영웅·정예는 null)
  fxOf(k, m) {
    const f = k && UNIT_RULES.fx[k];
    if (!f) return null;
    if (f.v2only && !(this.state && this.state.unitRule === 2 && this.isOrdinaryUnit(m))) return null;
    return f;
  },
  // 범용 특성 효과를 곱해 모은다. power: 굴림 판정 (fx.power, 없으면 hp·atk·def 에서) + 의뢰 유형·계통 · cat: 전투 쪽 유형·계통 덤만
  traitFx(m, key, type) {
    if (typeof UNIT_RULES === 'undefined') return 1;
    let x = 1;
    this.traitsOf(m).forEach((k) => {
      const f = this.fxOf(k, m);
      if (!f) return;
      if (key === 'power' || key === 'cat') {
        if (key === 'power') x *= f.power != null ? f.power : 1 + ((f.hp || 1) - 1 + (f.atk || 1) - 1 + (f.def || 1) - 1) / 2;
        if (type && f.cat && QUEST_TYPES[type] && QUEST_TYPES[type].cat === f.cat) x *= f.all;
        if (type && f.types && f.types[type]) x *= f.types[type];
      } else if (f[key] != null) x *= f[key];
    });
    return x;
  },
  // 더하는 효과 (파티 gold·success)
  traitAdd(m, key) {
    if (!this.hasFx(m)) return 0;
    return this.traitsOf(m).reduce((a, k) => { const f = this.fxOf(k, m); return a + (f && f[key] || 0); }, 0);
  },
  // 자질 규칙 판의 모집 주사위 소금: 세계 난수(Math.random)를 더 쓰지 않는다. 전투 소금이 이미 있으면 거기서, 없으면 이미 굴려 둔
  // 첫날 상태(시작 대원 이름·사기·외형, 첫 의뢰판, 대장 후보)를 섞는다 — 판마다 다르고, 같은 판이면 같다
  unitSaltSeed() {
    const s = this.state;
    if (s.salt) return Stats.mix(s.salt, 0x756e6974);
    // D39: 의뢰 제목 글은 세지 않는다 — 화면 글(제목 틀)만 다듬어도 판 소금·소문·자질 주사위가 바뀌지 않게 (12-09 한 번 기준값 다시 잡음)
    const str = JSON.stringify([s.mercs, s.contracts.map((c) => ({ ...c, title: undefined })), s.recruits, s.captains || null]);
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 0x01000193) >>> 0;
    return Stats.mix(h, 0x756e6974);
  },
  // 모집 대원의 자질·특성 굴림 (순수: 세계 난수·nextId 를 건드리지 않는다). id = 새 대원의 id → 같은 판·같은 차례면 같은 결과
  // (불러오기로 다시 굴릴 수 없다). 만들 때 한 번만 부르고, 그 뒤에는 대원에 적힌 값만 읽는다 — muster·Stats.sheet·그림자·capability 에서 부르지 않는다
  rollUnitNature(id) { return this.rollNatureWith(Stats.rng(Stats.mix(this.state.unitSalt || 1, id, 0x617074))); },
  // 같은 굴림을 주어진 난수열로 (스카우팅 지원자는 지원자 씨앗의 난수열 — js/scout.js makeProspect)
  rollNatureWith(r) {
    const R = UNIT_RULES;
    const wpick = (entries) => {
      const total = entries.reduce((a, [, w]) => a + w, 0);
      let x = r() * total;
      for (const [k, w] of entries) { if ((x -= w) < 0) return k; }
      return entries[entries.length - 1][0];
    };
    if (this.state.unitRule === 2) {
      // v2: 성장률 값 (n 개 고른 수의 합 — 가운데 center) · 첫 칸 (평범 + 범용 특성 전체를 옛 「평범 아닌 몫」 비율로) · 둘째 칸 slot2 확률
      const Q = R.roll;
      let sum = 0;
      for (let i = 0; i < Q.n; i++) sum += r() * Q.die;
      const gv = clamp(Math.floor(sum + Q.center - Q.die * Q.n / 2), 0, 120);
      // 범용 특성 1~3개 (count 가중치): 칸마다 무리(catW)를 고르고 그 무리에서 고르게 — 이미 가진 것·상극 쌍은 빼고
      const n = Number(wpick(R.count.map((w, i) => [String(i + 1), w]))), got = [];
      const clash = (k) => got.some((t) => t === k || TRAIT_CLASH.some(([a, b]) => (a === k && b === t) || (b === k && a === t)));
      for (let i = 0; i < n; i++) {
        const cat = wpick(Object.entries(R.catW));
        const ok = Object.keys(R.traitCat).filter((k) => R.traitCat[k] === cat && !clash(k));
        if (ok.length) got.push(ok[Math.floor(r() * ok.length)]);
      }
      return { gv, trait: got[0] || 'none', trait2: got[1] || null, trait3: got[2] || null, origin: null };
    }
    const apt = wpick(Object.entries(R.apt).map(([g, v]) => [g, v.w]));
    const trait = wpick(Object.entries(R.traits));
    return { apt, trait, origin: null };
  },
  // 고용비 배율 (§2.3·§3): 자질 × 특성 무리 (거래형은 주급에서 이미 갈림). 일반 대원만
  natureCostMul(m) {
    if (typeof UNIT_RULES === 'undefined') return 1;
    const R = UNIT_RULES, a = m.gv != null ? null : R.apt[m.apt || 'C'];
    const grpMul = (k) => { const grp = R.traitGroup[k]; return grp ? R.traitCost[grp] : 1; };
    if (m.gv != null) return this.gvGrade(m.gv)[2] * this.traitsOf(m).reduce((x, k) => x * (R.catCost[R.traitCat[k]] || 1), 1);
    return (a ? a.cost : 1) * grpMul(m.trait);
  },
  // 이 대원과 특성이 상극인 대장들 (카드 경고, 주인 답 4 — 상극 허용, 경고만)
  captainClashes(m) {
    if (!m || !this.traitsOf(m).length || !this.state) return [];
    return this.state.mercs.filter((c) => c.id !== m.id && this.isCaptain(c) && this.traitsClash(m, c));
  },
  makeMerc(cls, level) { return this.makeUnit(cls, level); },
  // 용병대장: 고유 직업, 높은 성장성
  makeCaptain(cap, level = 1, r = Math.random) {
    const cc = CAPTAIN_CLASSES[cap];
    const m = this.baseMerc('captain', cc.style, cc.base, r);
    m.cap = cap;
    m.trait = pickBy(r, TRAIT_POOL);
    m.look.cap = cap;
    for (let i = 1; i < level; i++) this.levelUp(m, true, r);
    return m;
  },
  // 직책과 원래 직업은 분리한다. 고유 대장의 이야기 키는 재사용하지 않는다.
  isCaptain(m) { return !!m && (m.role === 'captain' || !!m.command); },
  canAge(m) { return !!m && (this.isOrdinaryUnit(m) || !!m.cap || !!m.hcls || !!m.elite); },
  officerKit(m) {
    return ELITE_AIDE[m.elite || ({ warrior: 'crown', archer: 'elves', mage: 'north', cleric: 'church', rogue: 'marsh' })[m.cls]];
  },
  officerBlock(m, command) {
    if (!this.yearTurns || !this.state.mercs.includes(m) || !this.canAge(m) || this.isCaptain(m)) return '승진 대상이 아닙니다.';
    const c = this.company(m.companyId);
    if (!c?.own || c.missionId || m.status !== 'idle') return '소속 용병단과 본인이 대기 중이어야 합니다.';
    if (!command) {
      if (this.hasAideKit(m)) return '이미 부관 자격이 있습니다.';
      if (this.aideOf(c) && !this.isAide(m, c)) return '부관 자리를 먼저 비워 주세요.';
      return m.quests >= 5 ? '' : '5회 출격 후 정식 부관 임명 가능';
    }
    if (!this.hasAideKit(m) || !this.isAide(m, c)) return '부관 자리에 배치하세요.';
    if (m.quests < 12 || !(m.aideRuns >= 5)) return '총 12회 출격과 정식 부관 출격 5회 필요';
    return '';
  },
  advanceOfficer(id, command = false) {
    const s = this.state, m = s.mercs.find(x => x.id === id);
    if (!m || this.officerBlock(m, command)) return false;
    const c = this.company(m.companyId);
    if (!command) {
      m.officer = true;
      for(const x of this.members(c))if(x!==m&&this.isOrdinaryUnit(x)&&!this.hasAideKit(x)&&x.quests>=5&&x.quests>=m.quests){
        this.personalStory(x).passed=id;
        this.careerEvent(x,m.name+'의 부관 임명 · 뒤처진 자 서약 가능');
      }
      c.aideId = id;
      const used = s.mercs.filter(x => x.look.gender === m.look.gender && x.look.officer != null);
      const counts = [0,1,2,3].map(i => used.filter(x => x.look.officer === i).length);
      const options = [0,1,2,3].filter(i => counts[i] === Math.min(...counts));
      m.look = { ...m.look, born: s.birthYears[m.id], officer: options[id % options.length] };
    } else {
      this.takeCommand(m);
    }
    const text = !command ? '정식 부관 임명' : m.companyId == null ? '용병대장 승진 · 예비로 이동' : '용병대장 승진 · 지휘권 인수';
    this.careerEvent(m, text);
    this.log(m.name + ' · ' + text, 'good');
    this.saveManagement();
    return true;
  },
  // 계승자는 직업만 공유한다. cap/hero는 영입, 개인 서사와 전사 기록의 인물 키다.
  legacyOf(a) {
    if (!a || !['은퇴', '전사'].includes(a.end)) return null;
    if (a.legacy) return a.legacy;
    // 이전 저장의 명부에는 당시 직업명만 있다.
    return LEGACY_JOBS.find(k => (CAPTAIN_CLASSES[k] || HERO_CLASSES[k]).name === a.job) || null;
  },
  fieldPotential(m) {
    // 일반 단원 출신은 승진해도 본인 자질을 쓴다. 구 저장의 문자 자질은 같은 성장 배율로 환산한다.
    if (m.gv != null) return m.gv;
    if (m.cap || m.hcls) return this.unitGv(m) ?? 100;
    return this.gvOfMul(this.aptMul(m) * this.gvMul(UNIT_RULES.ref));
  },
  masteryCap(potential) {
    return 40 + Math.floor(clamp(potential, 0, 120) / 2);
  },
  orderAcceptance(m, c = this.company(m.companyId)) {
    const leader = c && this.leader(c);
    if (!leader || leader.id === m.id) return null;
    const bond = Math.round(this.rel(m, leader) * 0.25);
    const cohesion = Math.round((c.cohesion || 0) * 0.2);
    const mods = { loyal: 15, loner: -15, troublemaker: -12 };
    const traits = this.traitsOf(m).reduce((v,k) => v + (mods[k] || 0), 0);
    return { leader, bond, cohesion, traits, chance: clamp(45 + bond + cohesion + traits, 10, 95) };
  },
  tacticsOf(m) {
    const traits = this.traitsOf(m);
    const mods = { focused: 15, genius: 12, cautious: 10, scout: 6, reckless: -18, impatient: -12, hothead: -8 };
    const changes = traits.filter(k => mods[k]).map(k => [k, mods[k]]);
    const potential = this.fieldPotential(m), cap = this.masteryCap(potential);
    // 영입·훈련·출격으로 얻은 레벨은 동일하게 취급한다. 옛 저장의 fieldBattles는 읽지 않는다.
    const skill = Math.min(cap, Math.max(0, m.level - 1) * 5);
    const capLevel = 1 + Math.ceil(cap / 5);
    const crest = this.yearTurns ? this.crestPower(m,'trail') : 0;
    const bonus = changes.reduce((s, x) => s + x[1], 0)+crest;
    const base = 30 + Math.round(skill * 0.6);
    const chance = clamp(base + bonus, 10, 98);
    const maxChance = clamp(30 + Math.round(cap * 0.6) + bonus, 10, 98);
    let style = m.taughtStyle || m.bookStyle;
    if (!style) {
      if (traits.some(k => ['hothead','reckless','brave','berserker'].includes(k))) style = 'rush';
      else if (traits.some(k => ['guardian','sturdy','saint','loyal'].includes(k))) style = 'guard';
      else if (traits.some(k => ['genius','focused','hawkeye','keen'].includes(k))) style = 'focus';
      else if (traits.some(k => ['cautious','coward','survivor'].includes(k))) style = 'careful';
      else style = ({ warrior: 'guard', cleric: 'guard', archer: 'focus', rogue: 'rush', mage: 'careful' })[m.cls] || 'focus';
    }
    return { style, chance, skill, capLevel, crest, changes, potential, cap, base, maxChance };
  },
  // 선호는 고유 직업에 귀속된다. 현역 동안에는 예상 후보, 퇴장 시점에만 확정한다.
  heirPolicy(key) {
    if (['tactician','hedgemage','fieldmedic','beastmaster','runesmith','spellblade','hexer','elfwarden',
      'siegemaster','archmagus','mooncaller','rootkeeper','towerheir','falconer','bogwitch','runecarver','alchemist'].includes(key)) return '잠재력';
    if (['blademaster','lancer','huntress','windhunter','liberator','warlord','khan','pirateking','dragonslayer',
      'demonhunter','titan','purifier','arbalest','pitchampion','bountyhunter','harpooner','whiteblade','dragonhunter'].includes(key)) return '전투력';
    return '관계';
  },
  heirPlan(mentor) {
    const key = mentor.legacy || mentor.cap || mentor.hcls;
    if (!this.yearTurns || !key) return null;
    const policy = this.heirPolicy(key), captain = !!CAPTAIN_CLASSES[key];
    const candidates = this.state.mercs.filter(m => m !== mentor && this.isOrdinaryUnit(m) && m.officer &&
      !m.legacy && m.cls === mentor.cls && (!captain || m.command || (m.quests >= 12 && m.aideRuns >= 5)) &&
      this.rel(mentor, m) >= FRIEND_REL && !this.state.alumni?.some(a => !a.successor && a.heir?.id === m.id));
    const ranked = candidates.map(m => {
      const bond = this.rel(mentor, m);
      const potential = this.fieldPotential(m);
      const strength = Math.round(this.eff(m,'str') + this.eff(m,'dex') + this.eff(m,'int') + this.eff(m,'maxHp') / 10);
      return { id: m.id, name: m.name, bond, potential, strength, policy,
        score: policy === '관계' ? bond : policy === '잠재력' ? potential : strength };
    });
    ranked.sort((a,b) => b.score - a.score || b.bond - a.bond || a.id - b.id);
    return { policy, heir: ranked[0] };
  },
  teachHeirs() {
    if (!this.yearTurns) return;
    for (const mentor of this.state.mercs) {
      if (mentor.status !== 'idle') continue;
      const heir = this.heirPlan(mentor)?.heir;
      const pupil = heir && this.state.mercs.find(m => m.id === heir.id);
      if (!pupil || pupil.status !== 'idle') continue;
      this.addRel(mentor, pupil, 5);
      this.state.accounts?.bonds.push(mentor.name + ' → ' + pupil.name + ' · 후계 수업 (+5)');
    }
  },
  leaveLegacy(m) {
    const plan = this.heirPlan(m);
    if (!plan) return {};
    const heir = plan.heir;
    const trait = this.traitsOf(m).find(k => ['brave','sturdy','lucky','genius','diligent'].includes(k));
    const note = heir ? heir.name + ' 지명 · ' + heir.policy + ' 우선' : '계승 교본 1권 보관';
    this.log(m.name + ' · ' + this.className(m) + ' · ' + note, 'good');
    return heir ? { heir, trait, style: this.tacticsOf(m).style } : { manual: 1 };
  },
  // 구 저장의 미승계 명부도 한 권으로 취급한다. 장비 자동 판매와 분리해 명부에 보관한다.
  manualCount(a) {
    return !a.successor && !a.heir && this.legacyOf(a) ? (a.manual ?? 1) : 0;
  },
  declineHeir(id, a) {
    if (!this.yearTurns || !this.state.alumni?.includes(a) || a.successor || !a.heir || a.heir.id !== id) return false;
    this.log(a.heir.name + '의 지명 해제 · ' + a.job + ' 계승 교본 1권 보관');
    delete a.heir;
    a.manual = 1;
    if (this.state.mercs.some(m => m.id === id)) this.saveManagement();
    return true;
  },
  successionBlock(m, a) {
    const s = this.state, key = this.legacyOf(a);
    if (!this.yearTurns || !key || !s.alumni?.includes(a) || a.successor || !s.mercs.includes(m)
        || !this.isOrdinaryUnit(m) || m.legacy || !m.officer) return '계승 대상 아님';
    const job = CAPTAIN_CLASSES[key] || HERO_CLASSES[key];
    if (!job || job.style !== m.cls) return '같은 기본 직업 계열만 계승 가능';
    if (s.mercs.some(x => (x.cap || x.hcls || x.legacy) === key)) return '현역 보유자가 있습니다.';
    if (a.heir && a.heir.id !== m.id) return a.heir.name + ' 정식 지명';
    if (!a.heir && !this.manualCount(a)) return '계승 교본 없음';
    if (s.alumni.some(x => x !== a && !x.successor && x.heir?.id === m.id)) return '다른 직업의 정식 후계자입니다.';
    if (m.status !== 'idle' || this.company(m.companyId)?.missionId) return '귀환 및 회복 후 가능';
    if (CAPTAIN_CLASSES[key] && !this.isCaptain(m)) return this.officerBlock(m, true);
    return '';
  },
  succeed(id, index) {
    const s = this.state, m = s.mercs.find(x => x.id === id), a = s.alumni?.[index];
    if (this.successionBlock(m, a)) return false;
    const key = this.legacyOf(a);
    if (CAPTAIN_CLASSES[key] && !this.isCaptain(m)) this.takeCommand(m);
    m.legacy = key;
    m.mentorName = a.name;
    if(this.yearTurns){
      const page=this.serviceBook(m);
      page.line=a.name+(a.heir?' (정식)':' (교본)');
      page.predecessor=a.memberId;
    }
    m.look = { ...m.look, legacy: key };
    delete m.inherited;
    for (const stage of ['adv', 'master']) {
      delete m[stage];
      delete m.look[stage];
    }
    const formal = !!a.heir;
    if (formal) {
      if (a.style) m.taughtStyle = a.style;
      const before = a.heir.potential;
      m.gv = Math.min(120, before + 8);
      m.legacyGrowth = this.gvMul(m.gv) / this.gvMul(before);
      if (a.trait && !this.hasTrait(m, a.trait)) m.legacyTrait = a.trait;
    } else a.manual = 0;
    m.formalHeir = formal;
    a.successor = { id, name: m.name, formal };
    if (this.yearTurns) this.rememberGuild('인물',a.name+' → '+m.name+(formal?' 정식 승계':' 교본 승계'));
    const text = a.name + (formal ? '의 정식 계승 · ' : '의 교본 계승 · ') + this.className(m);
    this.careerEvent(m, text);
    this.log(m.name + ' · ' + text, 'good');
    if (m.xpBank) this.gainExp(m, 0);
    this.saveManagement();
    return true;
  },
  takeCommand(m) {
    const c = this.company(m.companyId);
    c.aideId = null;
    if (this.leader(c)) m.companyId = null;
    else c.leaderId = m.id;
    m.command = true;
    if(this.yearTurns&&this.state.ledger)this.serviceBook(m).command??=this.state.day;
  },
  captainJob(m) { return m.cap || (m.legacy && CAPTAIN_CLASSES[m.legacy] ? m.legacy : null); },
  specialJob(m) { return m.legacy && HERO_CLASSES[m.legacy]; },
  commandExperience(m) {
    return this.yearTurns ? Math.min(10, Math.floor((m.commandRuns || 0) / 3)) : 0;
  },
  liaisonBonus(c, ms) {
    if (!this.yearTurns) return 0;
    const a = this.aideOf(c), l = this.leader(c);
    if (!l || !a || !this.hasAideKit(a) || (ms && (!ms.includes(a) || !ms.includes(l)))) return 0;
    return this.rel(l,a) >= 60 ? 5 : this.rel(l,a) >= FRIEND_REL ? 3 : 0;
  },

  // 새 규칙 판(curve): L > from 이면 e(from) + slope × (L − from) — L20 위가 평평하다
  expToNext(m) {
    const C = this.lvT().curve;
    const e = C && m.level > C.from ? C.from * 60 + C.from * C.from * 6 + (C.slope || 0) * (m.level - C.from) : m.level * 60 + m.level * m.level * 6;
    if (!this.curvePace()) return e;
    // 새 판(rankCurve.expMul): 상급~최상급 구간 레벨 경험치 배율
    let k = 1;
    (this.rankCurve().expMul || []).forEach(([lv, mul]) => { if (m.level >= lv) k = mul; });
    return k === 1 ? e : Math.round(e * k);
  },
  // 마리솔·오스윈 3장 판 (주인 12-05 「켜」, HERO_PACE.ch3): 판 표시 s.heroCh3 가 있는 영웅 개편 판만 2장짜리 영웅의 3장을 잇는다
  heroCh3On() { return this.heroPace() && !!this.state.heroCh3; },
  // 판 표시 붙이기 — 새 게임(newGame)과 불러오기(load) 둘 다 여기로. paceRule >= HERO_PACE.ch3Rule 인 영웅 개편 판만 (rule 4–7 재현 판은 2장 그대로).
  // 표시 전에 만든 판(3장 끔 시절의 rule 8 저장): 이미 2장을 마친 영웅은 옛 2장 체계 그대로 둔다 (hs.two — 장 색인 3·상한 60·스킬 강화 유지,
  // 3장은 관문 L20 뒤 이야기·능력치·명성·칭호·선택지 덤). 아직 2장 전인 영웅은 다른 영웅과 같은 세 장으로 이어 간다 (1장까지는 색인이 같다)
  heroCh3Mark() {
    const s = this.state;
    if (!s || s.heroCh3 || !this.heroPace() || !HERO_PACE.ch3 || s.paceRule < (HERO_PACE.ch3Rule || 0)) return;
    Object.keys(HEROES).forEach((k) => { const hs = s.heroes && s.heroes[k]; if (HEROES[k].ch3 && hs && hs.ch >= 2) hs.two = true; });
    s.heroCh3 = 1;
  },
  // 영웅의 장 목록: 3장 판(heroCh3On)이면 2장짜리 영웅의 3장(HEROES[k].ch3)을 뒤에 잇는다. 장 수·마지막 장(specialBattle)·상한 안내는 모두 이 목록을 본다
  heroChapters(key) {
    const h = HEROES[key];
    if (!h.ch3 || !this.heroCh3On()) return h.chapters;
    return h.allChapters || (h.allChapters = h.chapters.concat([h.ch3]));
  },
  // 이미 올라온·끝난 장을 읽을 때 (완료·선택지): 판 표시와 무관하게 3장도 찾는다 (남은 3장 의뢰가 깨지지 않게)
  heroChapterAt(key, i) { const h = HEROES[key]; return h.chapters[i] || (i === h.chapters.length && h.ch3) || null; },
  heroStoryLength(m) { return this.heroChapters(m.hero).length; },
  heroCh(m) { const hs = m.hero && this.state && this.state.heroes[m.hero]; return hs ? Math.min(hs.ch, 3) : 0; },
  // 2장 체계로 도는 영웅: 원래 2장짜리인데 3장 판이 아니거나, 3장 판 표시 전에 2장을 마친 옛 저장의 영웅 (hs.two)
  heroTwo(key) {
    const h = HEROES[key];
    if (!h || h.chapters.length !== 2) return false;
    if (!h.ch3 || !this.heroCh3On()) return true;
    const hs = this.state.heroes[key];
    return !!(hs && hs.two);
  },
  // 영웅 개편 판의 장 색인: 완료 장 수 ch 에서. 2장 체계 영웅은 HERO_PACE.idx2 로 마지막 장을 끝 단계(3)에 잇는다
  heroIdxOf(key, ch) {
    if (!this.heroPace() || !key || !HEROES[key]) return ch;
    return this.heroTwo(key) && HERO_PACE.idx2 ? HERO_PACE.idx2[Math.min(ch, 2)] : ch;
  },
  heroIdx(m) { return this.heroIdxOf(m.hero, this.heroCh(m)); },
  // 남은 장을 마치면 오를 레벨 상한 — 지금 상한보다 높아지는 가장 가까운 장의 상한, 남은 장 어디서도 오르지 않으면 null.
  // 「상한 — 이야기 필요」·「이야기를 진행해야 성장합니다」 안내는 이것을 본다 (3장 덤 이야기가 남은 Lv60 영웅에게 이야기가 필요하다고 하지 않게).
  // 다음 장만 보면 안 된다: 합류 Lv18 영웅(band 5)은 0장 상한 max(10,18)=18 · 1장 뒤 max(15,18)=18 이라 2·3장(20·60)을 놓친다.
  // onlyNext — 「(다음 장: 상한 N)」 줄은 바로 다음 장이 상한을 올릴 때만 적는다
  heroNextCap(m, onlyNext) {
    if (!m.hcls || !m.hero || !HEROES[m.hero]) return null;
    const ch = this.heroCh(m), len = this.heroStoryLength(m), now = this.levelCap(m);
    const C = this.heroPace() ? null : (this.lvT().caps ? this.lvT().caps.hero : HERO_CAPS);
    for (let j = ch + 1; j <= (onlyNext ? Math.min(ch + 1, len) : len); j++) {
      const cap = C ? C[j] : Math.max(HERO_PACE.caps[this.heroIdxOf(m.hero, j)], m.joinLv || 0);
      if (cap != null && cap > now) return cap;
    }
    return null;
  },
  // 굴림 판정의 영웅 배율: 새 판은 장 색인의 힘 예산, 옛 판은 각성 ×1.15
  heroMul(m) {
    if (this.heroPace()) return m.hcls ? HERO_PACE.mul[this.heroIdx(m)] : 1;
    return m.awakened ? 1.15 : 1;
  },
  // 전투 능력치의 각성 배율: 새 판은 없음 (장 보상 — 전용 장비·패시브·스킬 강화가 대신한다)
  heroBattleMul(m) { return !this.heroPace() && m.awakened ? 1.15 : 1; },
  // 레벨 상한은 모두 여기서 (새 규칙 판은 lvT().caps — 최상급·대장 60, 영웅 15→25→40→60)
  levelCap(m) {
    const C = this.lvT().caps;
    if (m.legacy) return Math.max(m.level, C ? C.captain : CAPTAIN_CAP);
    if (m.role === 'captain') return C ? C.captain : CAPTAIN_CAP;
    if (m.hcls && this.heroPace()) return Math.max(HERO_PACE.caps[this.heroIdx(m)], m.joinLv || 0);
    if (m.hcls) return (C ? C.hero : HERO_CAPS)[this.heroCh(m)];
    return C ? C.unit[this.classTier(m)] : UNIT_TIERS[this.classTier(m)].cap;
  },
  heroCaps() { if (this.heroPace()) return HERO_PACE.caps; const C = this.lvT().caps; return C ? C.hero : HERO_CAPS; },
  // 이 영웅이 장을 마치며 거칠 레벨 상한 (화면 글: 영입 안내 「레벨 상한(10→15→20→60)」) — 장 수(2장 체계·3장 판)·idx2·합류 레벨을 heroNextCap 과 같은 식으로.
  // 오르지 않는 장은 건너뛴다 (합류 Lv18 영웅: 18→20→60)
  heroCapsOf(m) {
    if (!m.hcls || !m.hero || !HEROES[m.hero]) return this.heroCaps();
    const C = this.heroPace() ? null : (this.lvT().caps ? this.lvT().caps.hero : HERO_CAPS), out = [];
    for (let j = 0; j <= this.heroStoryLength(m); j++) {
      const cap = C ? C[Math.min(j, C.length - 1)] : Math.max(HERO_PACE.caps[this.heroIdxOf(m.hero, j)], m.joinLv || 0);
      if (cap != null && (!out.length || cap > out[out.length - 1])) out.push(cap);
    }
    return out;
  },
  // 직업 단계 t(0 기본 · 1 상급 · 2 최상급)의 레벨 상한 — 이 판의 표 (새 규칙 판 [10,20,60], 옛 판 UNIT_TIERS 10·20·30). 화면의 직업 나무 제목도 이것을 읽는다
  tierCap(t) { const C = this.lvT().caps; return C ? C.unit[t] : UNIT_TIERS[t].cap; },
  classTier(m) { return m.legacy || m.master ? 2 : m.adv ? 1 : 0; },
  atCap(m) { return m.level >= this.levelCap(m); },
  growthOf(m) {
    // v2 판: 대장·영웅은 굴리지 않는다 (unitGv — 성능에 맞춘 보장 값). capMul 은 측정용 손잡이 (기본 1 = 지금 수치 그대로)
    const cm = this.state && this.state.unitRule === 2 && typeof UNIT_RULES !== 'undefined' ? UNIT_RULES.capMul : 1;
    if (m.legacy) {
      const g = { ...(CAPTAIN_CLASSES[m.legacy] || HERO_CLASSES[m.legacy]).growth };
      if (m.legacyGrowth) for (const k of Object.keys(g)) g[k] *= m.legacyGrowth;
      return g;
    }
    if (m.role === 'captain') { const g = { ...CAPTAIN_CLASSES[m.cap].growth }; if (cm !== 1) Object.keys(g).forEach((k) => { g[k] *= cm; }); return g; }
    if (m.hcls) {
      // 특별 용병: 이야기를 진행할수록 성장률이 대장 수준으로 오른다
      const k = this.heroPace() ? HERO_PACE.growth[this.heroIdx(m)] : HERO_GROWTH[this.heroCh(m)], g = {};
      Object.entries(HERO_CLASSES[m.hcls].growth).forEach(([key, v]) => { g[key] = v * k * cm; });
      return g;
    }
    const g = { ...CLASSES[m.cls].growth };
    [m.adv && ADV_CLASSES[m.adv], m.master && MASTER_CLASSES[m.master]].filter(Boolean)
      .forEach((c) => Object.entries(c.growth).forEach(([k, v]) => { g[k] = (g[k] || 0) + v; }));
    // 자질 (js/unit_rules.js): 기본·상급·마스터 성장 합 전체에 곱한다. 자질이 없으면 C(×1) — 읽을 때만의 기본값
    // v2 범용 특성 대기만성·조숙: Lv20 미만 early, 이상 late (오르기 전 레벨 기준)
    let am = this.aptMul(m);
    if (this.hasFx(m)) am *= this.traitFx(m, m.level < 20 ? 'early' : 'late');
    if (am !== 1) Object.keys(g).forEach((k) => { g[k] *= am; });
    return g;
  },

  // r: 대장 성장 굴림의 난수열. 임무에서 돌아와 오르는 레벨은 임무·단원별 난수열을 받는다 (Q35, js/contract.js missionRng)
  levelUp(m, silent, r = Math.random) {
    const g = this.growthOf(m);
    m.level++;
    m.grow = m.grow || { str: 0, dex: 0, int: 0, hp: 0 };
    ['str', 'dex', 'int', 'hp'].forEach((k) => {
      const key = k === 'hp' ? 'maxHp' : k;
      let gain;
      if (this.captainJob(m)) {
        // 대장: 성장률이 보장되고, 운이 좋으면 더 오른다
        gain = Math.floor(g[k]) + (r() < g[k] % 1 ? 1 : 0) + (r() < 0.15 ? 1 : 0);
      } else {
        // 대원: 직업 성장률대로 정확히 오른다
        m.grow[k] += g[k] || 0;
        gain = Math.floor(m.grow[k]);
        m.grow[k] -= gain;
      }
      m[key] += gain;
    });
    if (!silent) {
      this.changeMorale(m, 5);
      const note = this.canPromote(m) ? ' 승급할 수 있습니다!' : this.canMaster(m) ? ' 최상급 직업으로 승급할 수 있습니다!'
        : this.captainJob(m) && m.level === CAPTAIN_AWAKEN ? ` 지휘가 무르익었습니다! (「${this.leadOf(m).name}」 효과 ×1.5)` : '';
      this.log(`${m.name}${josa(m.name, '이', '가')} 레벨 ${m.level}${josa(String(m.level), '이', '가')} 되었습니다!${note}`, 'good');
    }
  },

  // ───────── 직업 / 전직 ─────────
  className(m) {
    if (m.legacy) return (CAPTAIN_CLASSES[m.legacy] || HERO_CLASSES[m.legacy]).name;
    if (m.role === 'captain') return CAPTAIN_CLASSES[m.cap].name;
    if (m.hcls) return HERO_CLASSES[m.hcls].name;
    return m.master ? MASTER_CLASSES[m.master].name : m.adv ? ADV_CLASSES[m.adv].name : CLASSES[m.cls].name;
  },
  // 대원의 현재 직업 (기본/상급/최상급): 액티브 스킬 하나와 의뢰 효과(fx)
  currentClass(m) {
    if (m.master) return { key: m.master, ...MASTER_CLASSES[m.master] };
    if (m.adv) return { key: m.adv, ...ADV_CLASSES[m.adv] };
    const C = CLASS_SKILLS[m.cls];
    return { key: m.cls, name: CLASSES[m.cls].name, skill: C.name, b: C.b, fx: C.fx };
  },
  // 의뢰 판정에 쓰는 스킬 효과 목록
  //  범용 대원: 현재 직업의 액티브 스킬 효과 하나
  //  특별 용병: 고유 패시브 (장을 마칠 때마다 25%씩 강해진다)
  //  대장: 없음 (지휘는 용병단 단위로 따로 계산)
  classChain(m) {
    if (this.captainJob(m)) return [];
    const legacy = this.specialJob(m);
    if (legacy) return [{ key: 'hero:' + m.legacy, name: legacy.name, skill: legacy.skill, fx: legacy.fx }];
    if (m.hcls) {
      const H = HERO_CLASSES[m.hcls];
      const out = [{ key: `hero:${m.hcls}`, name: H.name, skill: H.skill, fx: H.fx, scale: 1 + this.heroCh(m) * 0.25 }];
      // 영웅 개편 판: 1장 전용 옵션이 굴림에서 거드는 의뢰 종류 +10% (HERO_REWARDS.roll)
      const R = this.heroRewards(m);
      if (R && R.roll && this.heroCh(m) >= 1) out.push({ key: `gear:${m.hcls}`, name: R.opt.name, skill: R.opt.name, fx: { self: { types: Object.fromEntries(R.roll.map((t) => [t, 0.1])) } } });
      return out;
    }
    const c = this.currentClass(m);
    return [{ key: c.key, name: c.name, skill: c.skill, fx: c.fx }];
  },
  // 자리까지 본 전투 키트 (5인 용병대 P1, 설계안 §2.1): { sk: [기본기, 기존 특기(있는 경우), 추가 특기], aide: 부관 칸인가, kit: 부관 키트를 쓰는가 }
  // c: 그 단원이 서는 용병단 (없으면 지금 소속). 부관 키트는 특별 용병(aideActs)·세력 정예(eliteAideBasic + ELITE_AIDE 특기)가 부관 칸에 설 때만.
  // 대리 부관(일반 대원)과 대원 칸의 특별 용병·정예는 자기 키트 그대로. 궁극기(ult)는 대장만 (P3).
  // p (P2, 설계안 §2.1·§5): 전투 패시브 목록 — 대장 lead.p, 부관 키트(특별 용병 HERO_P·정예 ELITE_AIDE_P) + 정예의 대원 패시브,
  // 대원(정예·대리 부관 포함) 상급 p + 최상급 p (누적, Q8). 대원 칸의 특별 용병은 패시브 없음 (지금 acts·fx 만)
  kitOf(m, c) {
    // 궁극기 (P3, §3): 대장만 — { key: 대장 키, pow: Lv20 각성 ×ULT_TUNE.awaken (Q6) }. 엔진은 CAPTAIN_ULT[key] 의 수를 읽는다
    const key = this.captainJob(m);
    if (key) {
      const C = CAPTAIN_CLASSES[key];
      return { sk: C.acts, aide: false, kit: false, p: C.lead.p ? [C.lead.p] : [], ult: C.ult ? { key, pow: m.level >= CAPTAIN_AWAKEN ? ULT_TUNE.awaken : 1 } : null };
    }
    const aide = this.isAide(m, c), kit = !!m.command || (aide && this.hasAideKit(m));
    const legacy = this.specialJob(m);
    if (legacy) return { sk: kit ? legacy.aideActs : legacy.acts, aide, kit, p: kit && legacy.p ? [legacy.p] : [] };
    if (m.hcls) { const H = HERO_CLASSES[m.hcls]; return { sk: this.heroActs(m, kit), aide, kit, p: [...(kit && H.p ? [H.p] : []), ...this.heroPassives(m)] }; }
    const {b,key:job} = this.currentClass(m);
    const p = this.memberPassives(m);
    // 정예의 부관 패시브는 앞에 둔다: 노림(prefer)은 뒤의 것이 이기므로, 대원이 전직으로 고른 노림(예: 천공 사수 큰 적)이 세력 기본 노림을 대신한다
    if (kit && this.officerKit(m).p) p.unshift(this.officerKit(m).p);
    return { sk: kit ? [eliteAideBasic(b), this.officerKit(m).special, MEMBER_ACTIVE[job]] : [b, MEMBER_ACTIVE[job]], aide, kit, p };
  },
  // 영웅 풀 고르기 (주인 12-05 「이상한 등장조건 붙이지 말고 등장 타이밍에 완전히 랜덤」): 등장 시점은 등급 E·D·C·B·A 하나씩(5번),
  // 4명이면 D 나 B 시점 하나를 빼고, 6명이면 C 나 B 에 한 번 더 (4/5/6 = 25/50/25%). 시점마다 17명 가운데 아무나 하나 (겹치지 않게만) —
  // 영웅마다 정해 둔 등급 띠(HEROES.unlock)·직업 겹침·세력 겹침·치유 필수 조건은 쓰지 않는다. 결과 [{ k, at }] (at = 등장 등급 1..5)
  heroPlan(seed) {
    if (Array.isArray(HERO_PACE.pool)) return HERO_PACE.pool.filter((k) => HEROES[k]).map((k) => ({ k, at: HEROES[k].unlock }));
    let a = seed >>> 0;
    const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const left = Object.keys(HEROES);
    const u = r(), n = u < 0.25 ? 4 : u < 0.75 ? 5 : 6;
    const at = [1, 2, 3, 4, 5];
    if (n === 4) at.splice(r() < 0.5 ? 1 : 3, 1);
    if (n === 6) at.push(r() < 0.5 ? 3 : 4);
    at.sort((x, y) => x - y);
    return at.map((b) => ({ k: left.splice(Math.floor(r() * left.length), 1)[0], at: b }));
  },
  pickHeroPool(seed) { return this.heroPlan(seed).map((x) => x.k); },
  // 영웅이 오는 등급: 영웅 개편 판은 뽑을 때 정한 시점(s.heroAt), 옛 판·옛 저장은 영웅마다 정한 띠(HEROES.unlock)
  heroAt(key) { const at = this.state && this.state.heroAt; return at && at[key] != null ? at[key] : HEROES[key].unlock; },
  // 이 판에 나올 수 있는 영웅 (옛 판·풀 없는 판은 지금 7명)
  heroKeys() { return (this.state && this.state.heroPool) || HERO_BASE_KEYS; },
  // 영웅 개편 판의 장 보상 (js/classes.js HERO_REWARDS): 1장 전용 옵션 · 2장 지휘 보조(용병단 오라)·개인 패시브. 칸과 무관하게 켜진다. 옛 판은 없음
  heroRewards(m) { return this.heroPace() && HERO_PACE.rewards !== false && m.hcls && typeof HERO_REWARDS !== 'undefined' ? HERO_REWARDS[m.hcls] || null : null; },
  heroPassives(m) {
    const R = this.heroRewards(m);
    if (!R) return [];
    const ch = this.heroCh(m), done = Math.max(ch, this.heroIdx(m) >= 3 ? 3 : 0), out = [];
    if (done >= 1 && R.opt) out.push(R.opt);
    if (done >= 2) { if (R.cmd) out.push(R.cmd); if (R.own) out.push(R.own); }
    return out;
  },
  // 영웅의 액티브 [기본기, 특기]: 3장(장 색인 3)을 마치면 HERO_REWARDS.up 덮어쓰기 사본. aideKit — 부관 키트(aideActs) 쪽
  heroActs(m, aideKit) {
    const H = HERO_CLASSES[m.hcls], base = aideKit ? H.aideActs : H.acts, R = this.heroRewards(m);
    if (!R || !R.up || this.heroIdx(m) < 3) return base;
    return base.map((b, i) => (i === 0 ? { ...b, ...((aideKit && R.up.aideBasic) || R.up.basic) } : i === 1 ? { ...b, ...R.up.special } : b));
  },
  // 대원의 전직 패시브: [상급, 최상급] (기본 직업은 없음)
  memberPassives(m) {
    const out = [];
    if (m.adv && ADV_CLASSES[m.adv] && ADV_CLASSES[m.adv].p) out.push(ADV_CLASSES[m.adv].p);
    if (m.master && MASTER_CLASSES[m.master] && MASTER_CLASSES[m.master].p) out.push(MASTER_CLASSES[m.master].p);
    return out;
  },
  // 부관 키트를 미리 본다 (모집 창·단원 카드): 이 단원이 부관 칸에 서면 쓸 [기본기, 특기]. 부관 키트가 없으면 null
  aideKitOf(m) {
    if (!this.hasAideKit(m)) return null;
    if (this.specialJob(m)) return this.specialJob(m).aideActs;
    if (m.hcls) return this.heroActs(m, true);
    const job = this.currentClass(m);
    return [eliteAideBasic(job.b), this.officerKit(m).special, MEMBER_ACTIVE[job.key]];
  },
  // 부관 칸에 서면 더해지는 전투 패시브 (미리 보기). 없으면 null
  aidePassiveOf(m) {
    if (!this.hasAideKit(m)) return null;
    if (this.specialJob(m)) return this.specialJob(m).p || null;
    return (m.hcls ? HERO_CLASSES[m.hcls].p : this.officerKit(m).p) || null;
  },
  // 화면에 보여줄 스킬: 액티브(전투 + 의뢰 효과)와 패시브. 부관 칸이면 부관 키트(aide: true), 아니면 부관 키트 미리 보기(aideKit)를 덧붙인다
  skillsOf(m) {
    const out = this.skillsBase(m);
    const kit = this.kitOf(m);
    if (kit.kit) {
      out.actives = kit.sk.map((b, i) => ({ name: b.name, battle: describeBattle(b), mission: i === 0 && !m.hcls ? out.actives[0].mission : undefined }));
      out.aide = kit.aide;
    } else {
      const ak = this.aideKitOf(m);
      if (ak) out.aideKit = ak.map((b) => ({ name: b.name, battle: describeBattle(b) }));
      const ap = this.aidePassiveOf(m);
      if (ap) out.aidePassive = passiveLine(ap);
      if (kit.aide) out.standIn = true;
    }
    // 전투 패시브 (P2): 대장 lead.p · 대원 전직 패시브 · 부관 키트 패시브 — 화면에 「◇ 이름: 효과 [역할]」
    const ep = !m.legacy && (m.elite || m.officer) && kit.kit ? this.officerKit(m).p : null, ownPrefer = (kit.p || []).some((p) => p !== ep && p.prefer);
    out.passives = (kit.p || []).map((p) => {
      const line = { ...passiveLine(p), aide: (m.hcls && kit.kit) || p === ep };
      if (p === ep && p.prefer && ownPrefer) line.desc += ' (노리는 적은 전직 패시브를 따른다)';
      return line;
    });
    return out;
  },
  skillsBase(m) {
    const battle = this.battleMode();
    const key = this.captainJob(m);
    if (key) {
      const C = CAPTAIN_CLASSES[key], k = this.leadScale(m);
      return { actives: C.acts.map((b) => ({ name: b.name, battle: describeBattle(b) })),
        passive: { name: C.lead.name, desc: `지휘: ${describeLead(C.lead, battle)}${k > 1 ? ' (×1.5)' : ` — Lv.${CAPTAIN_AWAKEN}부터 ×1.5`}`, lead: true },
        ult: ultLine(key, m.level) };
    }
    const legacy = this.specialJob(m);
    if (legacy) return { actives: legacy.acts.map(b => ({ name: b.name, battle: describeBattle(b) })),
      passive: { name: legacy.skill, desc: describeFx(legacy.fx, battle, false) } };
    if (m.hcls) {
      const H = HERO_CLASSES[m.hcls], sc = 1 + this.heroCh(m) * 0.25;
      return { actives: this.heroActs(m, false).map((b) => ({ name: b.name, battle: describeBattle(b) })),
        passive: { name: H.skill, desc: `${describeFx(H.fx, battle, false)}${sc > 1 ? ` (효과 ×${sc})` : ''}` } };
    }
    const c = this.currentClass(m);
    const extra = MEMBER_ACTIVE[c.key];
    return { actives: [{ name: c.skill, battle: describeBattle(c.b), mission: describeFx(c.fx, battle) },
      {name:extra.name, battle:describeBattle(extra)}], passive: null };
  },
  // 전투에서 쓰는 액티브 스킬 [기본기, 특기 1~2개] — 자리(c: 그 용병단, 없으면 지금 소속)까지 본다 (kitOf)
  battleSkillsOf(m, c) { return this.kitOf(m, c).sk; },
  canPromote(m) { return !m.legacy && m.role !== 'captain' && !m.hcls && !m.adv && m.level >= PROMOTE_LEVEL; },
  canMaster(m) { return !m.legacy && m.role !== 'captain' && !m.hcls && m.adv && !m.master && m.level >= MASTER_LEVEL && (!ADV_CLASSES[m.adv]?.faction || this.standing(m.elite) >= ELITE_MASTER_AT); },
  promote(mercId, key) {
    const s = this.state;
    const m = s.mercs.find((x) => x.id === mercId);
    const opt = m && m.role !== 'captain' && PROMOTIONS[m.cls].find((p) => p.key === key);
    if (!m || !opt || !this.canPromote(m) || m.status === 'quest') return;
    const cost = this.promoteCost(1);
    if (s.gold < cost) return this.toast('금화가 부족합니다.');
    s.gold -= cost;
    this.applyPromotion(m, key);
    this.careerEvent(m, opt.name + ' 승급');
    if (m.xpBank) this.gainExp(m, 0);   // 새 규칙 판: 상한에서 저장해 둔 경험치를 바로 반영 (lvT().bank)
    this.changeMorale(m, 10);
    this.log(`${m.name}${josa(m.name, '이', '가')} ${opt.name}${josa(opt.name, '으로', '로')} 승급했습니다! 스킬 「${opt.skill}」, 레벨 상한 ${this.levelCap(m)}. (-${goldNum(cost)} 금화)`, 'good');
    this.saveManagement();
  },
  promoteMaster(mercId, key) {
    const s = this.state;
    const m = s.mercs.find((x) => x.id === mercId);
    const mc = m && m.adv && MASTERS[m.adv].find((x) => x.key === key);
    if (!m || !mc || !this.canMaster(m) || m.status === 'quest') return;
    const cost = this.promoteCost(2);
    if (s.gold < cost) return this.toast('금화가 부족합니다.');
    s.gold -= cost;
    this.applyMaster(m, key);
    this.careerEvent(m, mc.name + ' 승급');
    if (m.xpBank) this.gainExp(m, 0);   // 새 규칙 판: 상한에서 저장해 둔 경험치를 바로 반영
    this.changeMorale(m, 15);
    this.log(`${m.name}${josa(m.name, '이', '가')} 최상급 직업 ${mc.name}에 올랐습니다! 스킬 「${mc.skill}」, 레벨 상한 ${this.levelCap(m)}. (-${goldNum(cost)} 금화)`, 'good');
    this.saveManagement();
  },
  applyPromotion(m, key) {
    const opt = ADV_CLASSES[key];
    m.adv = key;
    m.look = { ...m.look, adv: opt.portraitJob || key, ...(opt.faction ? {elite:opt.faction} : {}) };
    Object.entries(opt.bonus).forEach(([k, v]) => { m[k] += v; });
  },
  applyMaster(m, key) {
    const mc = MASTER_CLASSES[key];
    m.master = key;
    m.look = { ...m.look, master: mc.portraitJob || key };
    Object.entries(mc.bonus).forEach(([k, v]) => { m[k] += v; });
  },

  // 대장의 지휘: 레벨 20부터 1.5배
  leadOf(m) {
    if (m?.legacy && CAPTAIN_CLASSES[m.legacy]) return CAPTAIN_CLASSES[m.legacy].lead;
    if (m?.command) {
      return { name: '현장 지휘', power: 0.05, cls: { [m.cls]: 0.04 } };
    }
    return this.isCaptain(m) ? CAPTAIN_CLASSES[m.cap].lead : null;
  },
  leadScale(m) { return m.level >= CAPTAIN_AWAKEN ? 1.5 : 1; },

  // ───────── 컨디션: 피로 / 사기 / 관계 ─────────
  changeMorale(m, d) {
    if(d<0)d*=1-this.directorBoost("trust",10)/100;
    if (d && this.hasFx(m)) d *= this.traitFx(m, d < 0 ? 'moraleLoss' : 'moraleGain');
    m.morale = clamp(Math.round((m.morale ?? 65) + d), 0, 100);
  },
  moraleState(m) {
    if (m.morale >= 80) return { label: '의욕적', cls: 'm-high', mul: 1.1 };
    if (m.morale >= 45) return { label: '보통', cls: 'm-mid', mul: 1 };
    if (m.morale >= 25) return { label: '불만', cls: 'm-low', mul: 0.92 };
    return { label: '절망', cls: 'm-worst', mul: 0.8 };
  },
  fatigueState(m) {
    if (m.fatigue >= 80) return { label: '탈진', cls: 'f-worst', mul: 0.75 };
    if (m.fatigue >= 50) return { label: '피곤', cls: 'f-tired', mul: 0.9 };
    return { label: '양호', cls: 'f-fresh', mul: 1 };
  },
  // Q79 화면 글만 (읽기만 — 시뮬·봇은 부르지 않는다): nextDay 의 하루 회복 식 그대로. 시설·스태프·명소·평판 혜택이 그사이 바뀌면 달라지므로 화면에는 「예정」
  dailyHeal(m) {
    const s = this.state, FI = this.facT().infirmary;
    const medic = s.staff ? this.staffFx('medic', 'heal') : 0;
    const heal = (1 + s.facilities.infirmary * FI.heal + medic) * (this.perk('church') ? 1.5 : 1) * this.lmHealMul();
    return heal * (this.hasTrait(m, 'sturdy') ? 1.5 : 1) * (this.hasFx(m) ? this.traitFx(m, 'heal') : 1);
  },
  dailyRest(m) {
    const s = this.state, FT = this.facT();
    let homeRest = s.facilities.infirmary * (FT.infirmary.rest || 0);
    if (s.staff) homeRest += this.staffFx('keeper', 'rest');
    if(this.yearTurns)homeRest+=8*this.stationedLevel(m,'beds');
    return ((m.status === 'injured' ? 10 : 15 + s.facilities.dorm * (FT.dorm.rest || 0)) + homeRest) * (this.hasFx(m) ? this.traitFx(m, 'rest') : 1);
  },
  // 부상에서 돌아오는 날 (예정): 그날 아침 부상이 0 이하가 되면 대기로 돌아온다 (nextDay)
  injuryBackDay(m) {
    if (!m || m.status !== 'injured') return null;
    const h = this.dailyHeal(m);
    return h > 0 ? this.state.day + Math.max(1, Math.ceil(m.injury / h - 1e-9)) : null;
  },
  // 탈진(피로 80 이상)이 풀리는 날 (예정, 집에서 쉴 때)
  restBackDay(m) {
    if (!m || m.fatigue < 80) return this.state.day;
    const r = this.dailyRest(m);
    return r > 0 ? this.state.day + Math.floor((m.fatigue - 80) / r) + 1 : null;
  },
  rel(a, b) { return (a.rel && a.rel[b.id]) || 0; },
  bondTier(value) {
    if (value <= RIVAL_REL) return '불화';
    if (this.yearTurns && value >= 60) return '맹우';
    return value >= FRIEND_REL ? '전우' : '동료';
  },
  eliteFriction(candidate = null) {
    const factions = new Set(this.state.mercs.filter(m=>m.elite).map(m=>m.elite));
    if (candidate?.elite) factions.add(candidate.elite);
    const extra = this.yearTurns ? Math.max(0, factions.size - 1) : 0;
    return { count:factions.size, power:5*extra, loss:5*extra };
  },
  guildHarmony(m) {
    if (!this.yearTurns || !this.state?.mercs.includes(m)) return 1;
    return 1 - this.eliteFriction().power / 100;
  },
  settleEliteFriction() {
    const {loss} = this.eliteFriction();
    if (!loss) return;
    const elites = this.state.mercs.filter(m=>m.elite);
    for (let i=0; i<elites.length; i++) for (let j=i+1; j<elites.length; j++) {
      if (elites[i].elite !== elites[j].elite) this.addRel(elites[i], elites[j], -loss);
    }
  },
  partyBond(m, party) {
    let friends = 0, rivals = 0, trusted = false;
    for (const x of party) {
      if (x.id === m.id) continue;
      const v = this.rel(m, x);
      if (v >= FRIEND_REL) friends++;
      if (v <= RIVAL_REL) rivals++;
      if (this.yearTurns && v >= 60) trusted = true;
    }
    return (1 + 0.08 * Math.min(friends, 2) + (trusted ? 0.04 : 0)) * Math.pow(0.9, rivals);
  },
  talkBlock(a, b) {
    const s = this.state;
    if (!this.yearTurns || a === b || !s.mercs.includes(a) || !s.mercs.includes(b)) return '대상 없음';
    if (s.talkYear === s.day) return '올해 면담 완료';
    if (a.status === 'quest' || b.status === 'quest') return '귀환 후 가능';
    if (this.rel(a, b) >= 100) return '친밀도 최고';
    if (s.gold < 20) return '금화 부족';
    return '';
  },
  guildTalk(a, b) {
    if (this.talkBlock(a, b)) return false;
    const s = this.state, before = this.rel(a, b);
    s.talkYear = s.day;
    s.gold -= 20;
    this.addRel(a,b,Math.round((before<0?25:15)*(1+this.directorBoost('trust',10)/100-(this.directorHas('iron') ? .2 : 0))));
    this.log('길드 면담 · ' + a.name + ' · ' + b.name + ' 친밀도 ' + before + ' → ' + this.rel(a, b), 'good');
    this.saveManagement();
    return true;
  },
  addRel(a, b, d) {
    a.rel = a.rel || {}; b.rel = b.rel || {};
    const before = this.rel(a, b), v = clamp(before + d, -100, 100);
    if (this.yearTurns && this.bondTier(before) !== this.bondTier(v)) {
      const tier = this.bondTier(v), label = this.bondTier(before) + ' → ' + tier;
      this.state.accounts?.bonds.push(a.name + ' · ' + b.name + '  ' + label);
      this.careerEvent(a, label + ' · ' + b.name);
      this.careerEvent(b, label + ' · ' + a.name);
    }
    a.rel[b.id] = v; b.rel[a.id] = v;
  },
  friendsOf(m) { return this.state.mercs.filter((x) => x.id !== m.id && this.rel(m, x) >= FRIEND_REL); },
  rivalsOf(m) { return this.state.mercs.filter((x) => x.id !== m.id && this.rel(m, x) <= RIVAL_REL); },
  traitsClash(a, b) { return TRAIT_CLASH.some(([x, y]) => (this.hasTrait(a, x) && this.hasTrait(b, y)) || (this.hasTrait(a, y) && this.hasTrait(b, x))); },

  feastCost() { return 20 + 15 * this.state.mercs.filter((m) => m.status !== 'quest').length; },
  feastReady() { return this.state.day - (this.state.lastFeast ?? -99) >= (this.yearTurns ? 1 : 7); },
  // L13: 연회를 열 수 없는 까닭 (없으면 null) — 단추(js/ui-tabs.js)와 feast 가 같은 조건을 쓴다
  feastBlock() {
    const s = this.state;
    if (!this.feastReady()) return this.yearTurns ? '연회는 한 해 한 번만 열 수 있습니다.' : '연회는 일주일에 한 번만 열 수 있습니다.';
    if (s.gold < this.feastCost()) return '금화가 부족합니다.';
    if (!s.mercs.some((m) => m.status !== 'quest')) return '연회에 참석할 단원이 없습니다.';
    return null;
  },
  // D48: 지금 연회를 열어도 참석자 누구에게도 바뀌는 것이 없나 (화면용, 읽기만 — 막지 않는다). feast 와 같은 셈:
  // 의욕 +15(특성 배율, changeMorale 의 반올림·0~100), 피로 −15(0 아래로 안 감), 참석자 짝마다 관계 +4(−100~100)
  feastNoEffect() {
    const present = this.state.mercs.filter((m) => m.status !== 'quest');
    if (!present.length) return false;
    const moraleSame = (m) => {
      if (m.morale == null) return false;
      const d = this.hasFx(m) ? 15 * this.traitFx(m, 'moraleGain') : 15;
      return clamp(Math.round(m.morale + d), 0, 100) === m.morale;
    };
    if (present.some((m) => !moraleSame(m) || Math.max(0, m.fatigue - 15) !== m.fatigue)) return false;
    for (let i = 0; i < present.length; i++) for (let j = i + 1; j < present.length; j++) if (clamp(this.rel(present[i], present[j]) + 4, -100, 100) !== this.rel(present[i], present[j])) return false;
    return true;
  },
  feast() {
    const s = this.state;
    const no = this.feastBlock();
    if (no) return this.toast(no);
    const cost = this.feastCost();
    const present = s.mercs.filter((m) => m.status !== 'quest');
    s.gold -= cost;
    s.lastFeast = s.day;
    present.forEach((m) => { this.changeMorale(m, 15); m.fatigue = Math.max(0, m.fatigue - 15); });
    for (let i = 0; i < present.length; i++) for (let j = i + 1; j < present.length; j++) this.addRel(present[i], present[j], 4);
    this.log(`길드 홀에서 연회를 열었습니다! 단원 ${present.length}명의 의욕이 오르고 피로가 풀렸습니다. (-${goldNum(cost)} 금화)`, 'good');
    this.saveManagement();
  },

  // 길드 기대 레벨 (「선배들의 지도」, js/classes.js LEVEL_TUNING.catchUp): 등급과 등급 안 명성 진행도로 오르고, S 이후엔 날짜로 오른다
  // 새 규칙 판은 등급별 표(catchUp.parTable: F2 E4 D6 C8 B11 A20 S36)를 등급 안 명성 진행도로 보간한다
  parLevel() {
    const s = this.state, T = this.lvT().catchUp, i = this.rankIndex(), nx = RANKS[i + 1], tab = T.parTable;
    const at = (k) => tab[Math.min(k, tab.length - 1)];
    if (!nx) {
      const since = s.sDay == null ? 0 : Math.max(0, s.day - s.sDay);
      return Math.min(T.parMax, (tab ? at(i) : T.parBase + T.parPerRank * i) + (T.postSDays > 0 ? since / T.postSDays : 0));
    }
    const frac = clamp((s.rep - RANKS[i].rep) / (nx.rep - RANKS[i].rep), 0, 1);
    if (tab) return Math.min(T.parMax, at(i) + (at(i + 1) - at(i)) * frac);
    return Math.min(T.parMax, T.parBase + T.parPerRank * (i + frac));
  },
  // 경험치 배율 (1 = 없음). src: 'mission' | 'training' | 'event' — 대장은 받지 않는다
  // 새 규칙 판(catchUp.captain): 대장도 기대 레벨 − captain 까지 받는다
  // 새 규칙 판(facT().training.mentorGap): 대장 아닌 대원은 훈련장이 넓힌 기대 레벨(mentorPar)을 쓴다 — 예비·4·5번째 용병단이 주력을 따라간다
  catchUpMul(m, src) {
    const T = this.lvT().catchUp, cap = this.isCaptain(m);
    if (!(T.perLevel > 0) || !src || !T.src[src] || (cap && T.captain == null)) return 1;
    const gap = (cap ? this.parLevel() - T.captain : this.mentorPar()) - m.level;
    return gap > 0 ? Math.min(T.max, 1 + T.perLevel * gap) : 1;
  },
  // 레벨업 했으면 true. r: 대장 성장 굴림의 난수열 (levelUp). src: 경험치 출처 (catchUpMul)
  // 새 규칙 판(lvT().bank): 상한에서 넘친 경험치를 bank 레벨치까지 m.xpBank 에 모아 두고, 상한이 풀리면(승급 등) 다음 gainExp 에서 더한다
  // L11: out (선택) — 보고서 표시용으로 { gain: 배율 뒤 받은 양, exp: 실제로 쌓인 양 (레벨·경험치·모아 둔 경험치), lost: 상한에서 버려진 양 } 을 채운다. 적용량은 그대로
  gainExp(m, amount, r, src, out) {
    const cu = this.catchUpMul(m, src);
    if (cu > 1) amount = Math.round(amount * cu);
    const tuition = this.apprenticeBonus(m, src);
    const grant=tuition && this.state.apprentices[m.id];
    const guided=grant?.target>m.level;
    if (tuition && !guided) amount = Math.round(amount * (100 + tuition) / 100);
    if(src!=='tutorLesson'){
      if (this.hasTrait(m, 'genius')) amount = Math.round(amount * 1.5);
      if (this.hasFx(m)) amount = Math.round(amount * this.traitFx(m, 'xp'));
    }
    if(guided){
      const boosted=this.tutoredExp(m,amount,grant);
      if(out && amount>0)out.tuition=Math.round(100*(boosted-amount)/amount);
      amount=boosted;
    }
    m.exp += amount;
    if (m.xpBank && !this.atCap(m)) { m.exp += m.xpBank; m.xpBank = 0; }
    let leveled = false, lost = 0;
    while (m.exp >= this.expToNext(m)) {
      if (this.atCap(m)) { // 레벨 상한: 전직해야 더 자란다
        const bank = this.lvT().bank, over = m.exp - (this.expToNext(m) - 1), had = m.xpBank || 0;
        if (bank > 0) m.xpBank = Math.min(Math.round(bank * this.expToNext(m)), (m.xpBank || 0) + m.exp - (this.expToNext(m) - 1));
        lost = had + over - (bank > 0 ? m.xpBank : had);   // L11: 상한·축적 한도에서 버려진 몫 (표시용)
        m.exp = this.expToNext(m) - 1; break;
      }
      m.exp -= this.expToNext(m);
      this.levelUp(m, false, r);
      leveled = true;
    }
    if (out) { out.gain = amount; out.lost = Math.min(amount, Math.max(0, lost)); out.exp = amount - out.lost; }
    return leveled;
  },

  // 장비 포함 능력치
  equipBonus(m, stat) {
    const key = stat === 'maxHp' ? 'hp' : stat;
    return Object.values(m.equip || {}).reduce((sum, it) => sum + (it && it.bonus[key] ? it.bonus[key] : 0), 0);
  },
  // 출생 연도는 전투 시드에 들어가는 단원 원본과 분리한다.
  startingAge(seed, level) {
    const r = Stats.mix(seed, 0x616765) >>> 0;
    return level > 1 ? 24 + r % 9 : 18 + r % 6;
  },
  portraitStage(look) {
    if (!this.yearTurns || look?.born == null) return 0;
    const age = this.state.day - look.born;
    return age >= 55 ? 2 : age >= 40 ? 1 : 0;
  },
  joinAge(m) { return JOIN_AGE[m.cap || m.hero] ?? this.startingAge(m.id, m.level); },
  ageOf(m) {
    if (!this.yearTurns || !this.canAge(m)) return null;
    const birth = this.state.birthYears?.[m.id] ?? m.look?.born;
    return birth == null ? this.joinAge(m) : this.state.day - birth;
  },
  restoreBirthYears(s) {
    s.birthYears ??= {};
    for (const m of s.mercs) if (this.canAge(m)) {
      s.birthYears[m.id] ??= m.look?.born ?? (s.enlisted?.[m.id] ?? s.day) - this.joinAge(m);
      if (m.look && (m.hero || m.cap || m.officer)) m.look.born = s.birthYears[m.id];
    }
    for (const p of s.scout?.list || []) p.birthYear ??= s.day - this.startingAge(p.seed, p.level);
  },
  // 성장 원본과 장비는 보존하고 계산할 때만 적용한다.
  serviceWear(m) {
    if (!(this.yearTurns ? this.canAge(m) : this.isOrdinaryUnit(m))) return 0;
    if (!this.yearTurns) return Math.min(25, Math.max(0, (m.quests || 0) - 30));
    return this.ageWear(this.ageOf(m));
  },
  ageWear(age) {
    return Math.min(50, Math.max(0, age - 49) + Math.max(0, age - 54));
  },

  fieldStat(m, stat) {
    const wear = !this.yearTurns && stat === 'int' ? 0 : this.serviceWear(m);
    return wear ? Math.max(1, Math.round(m[stat] * (100 - wear) / 100)) : m[stat];
  },
  eff(m, stat) { return this.fieldStat(m, stat) + this.equipBonus(m, stat); },

  // 새 규칙 판(lvT().wage): L > from 이면 w(from) + 레벨당 unit/captain — L20 위는 기울기만 (제곱식이 L50 에서 주급을 3배로 부풀리지 않게)
  wage(m) {
    const base = this.baseWage(m);
    const discount = this.state.ledger?.path==='corps' && this.isOrdinaryUnit(m) && !this.isCaptain(m);
    return this.yearTurns ? Math.max(1, Math.round(base * (discount ? 0.85 : 1) / 7)) : base;
  },
  baseWage(m) {
    const W = this.lvT().wage, cap = this.isCaptain(m), L = W && m.level > W.from ? W.from : m.level;
    let w = (cap ? 20 + L * 12 + L * L * 0.45 : 8 + L * 7 + L * L * 0.3) + (L < m.level ? (cap ? W.captain : W.unit) * (m.level - L) : 0);
    w *= (this.perk && this.state && this.perk('crown') ? 0.9 : 1);
    if (this.hasTrait(m, 'greedy')) w *= 1.3;
    if (this.hasTrait(m, 'diligent')) w *= 0.8;
    if (this.hasFx(m)) w *= this.traitFx(m, 'wage');
    return Math.round(w);
  },
  // 일반 대원에 자질·특성이 있으면 (§2.3 「고용비는 주급과 따로」) 특성을 뺀 주급 × 신병 2 / 숙련병 3 을 기본값으로
  // × 자질 배율 × 특성 무리 배율 (js/unit_rules.js, §3). 탐욕·성실은 주급에서 이미 갈리므로 기본값에는 넣지 않는다. 없으면(C·평범) 지금 값 그대로
  hireCost(m) {
    const mul = m.hero || m.elite ? 4 : m.level > 1 ? 3 : 2;
    if (!this.isOrdinaryUnit(m) || (!m.apt && m.gv == null && (!m.trait || m.trait === 'none'))) return this.baseWage(m) * mul;
    return Math.round(this.baseWage({ ...m, trait: 'none', trait2: null, trait3: null }) * mul * this.natureCostMul(m));
  },
  // 대원 모집: 직업을 골라 신병(Lv.1) 또는 숙련병으로 뽑는다
  veteranLevel() {
    // 명소 (기사 훈련장: 그 지역에 본거지·지부가 있고 우호 45+ 면 +1)
    return clamp(Math.max(this.lateFloor('vet'), 2 + this.state.facilities.tavern * this.facT().tavern.vet + Math.floor(this.rankIndex() * 1.2) + (this.perk('north') ? 2 : 0) + this.lmRecruitLevel()), 2, this.lateCap('vet'));
  },
  // 숙련병 만들기: 기본 상한(10)을 넘는 레벨(새 규칙 판의 lateCaps.vet)은 세력 정예처럼 승급된 채로 온다. 10 이하는 makeUnit 그대로
  // pick: { adv, master } — 승급 갈래를 미리 정해 둔 숙련병 (스카우팅 지원자, 카드에 보인 갈래). 없으면 r 로 고른다 (지금 그대로)
  makeVeteran(cls, level, r = Math.random, nat, pick) {
    const c0 = this.tierCap(0), c1 = this.tierCap(1);
    if (level <= c0) return this.makeUnit(cls, level, r, nat);
    const pk = (a) => a[Math.floor(r() * a.length)];
    const m = this.makeUnit(cls, c0, r, nat);
    this.applyPromotion(m, pick && pick.adv ? pick.adv : pk(PROMOTIONS[cls]).key);
    while (m.level < Math.min(level, c1)) this.levelUp(m, true, r);
    if (level > c1) { this.applyMaster(m, pick && pick.master ? pick.master : pk(MASTERS[m.adv]).key); while (m.level < level) this.levelUp(m, true, r); }
    return m;
  },
  unitHireCost(cls, veteran) { return this.hireCost({ role: 'unit', cls, level: veteran ? this.veteranLevel() : 1, trait: 'none' }); },
  hireUnit(cls, veteran) {
    const s = this.state;
    if (s.scoutRule) return this.toast('지원자 목록에서 영입하세요.');   // 스카우팅 판: 직업 단추 즉시 고용 없음 (js/scout.js scoutHire)
    if (!CLASSES[cls]) return;
    if (this.bedsUsed() >= this.capacity()) return this.toast(this.bedsFullText());
    const cost = this.unitHireCost(cls, veteran);
    if (s.gold < cost) return this.toast('금화가 부족합니다.');
    s.gold -= cost;
    // 자질 규칙 판: 만들 때 한 번 자질·특성을 굴린다 (소금 주사위 — 세계 난수를 더 쓰지 않는다). baseMerc 가 s.nextId 를 새 대원 id 로 쓴다
    // P1: 지원자 목록이 아직 없어 뽑기 전에는 자질이 안 보이므로 값은 접수대 단추 값(C 기준) 그대로 받는다. 자질·특성 값은 hireCost(m) (P2 지원자 목록)
    // 판의 표시(s.unitRule)만 본다 (company5 와 같은 방식 — 켬 판 저장을 스위치 끈 빌드에서 불러와도 그 판 규칙 그대로)
    const nat = s.unitRule && typeof UNIT_RULES !== 'undefined' ? this.rollUnitNature(s.nextId) : null;
    const m = this.makeVeteran(cls, veteran ? this.veteranLevel() : 1, Math.random, nat);
    this.enlist(m);
    const natText = nat ? `, ${m.gv != null ? `성장률 ${this.unitApt(m)}(${m.gv})` : `자질 ${m.apt}`}${this.traitsOf(m).map((k) => ` · ${TRAITS[k].name}`).join('')}` : '';
    this.log(`${veteran ? '숙련' : '신병'} ${CLASSES[cls].name} ${m.name}(Lv.${m.level}${natText})${josa(m.name, '을', '를')} 모집했습니다. 예비 인원으로 대기합니다. (-${goldNum(cost)} 금화)`);
    this.saveManagement();
    return m;
  },

  // party를 넘기면 전우/불화/지휘 효과까지 반영
  power(m, type, party) {
    const w = type ? QUEST_TYPES[type].weights : { str: 1, dex: 1, int: 1, hp: 0.1 };
    let p = this.eff(m, 'str') * w.str + this.eff(m, 'dex') * w.dex + this.eff(m, 'int') * w.int
      + this.eff(m, 'maxHp') * w.hp + m.level * 3;
    if (this.hasTrait(m, 'brave')) p *= 1.1;
    if (this.hasTrait(m, 'coward')) p *= 0.9;
    if (this.hasFx(m)) p *= this.traitFx(m, 'power', type);
    if (m.trait === 'berserker') p *= 1.25;
    if (m.trait === 'arcane') p *= type === 'magic' ? 1.35 : 1.1;
    if (m.trait === 'royalguard' && ['defense', 'warDefense', 'battle'].includes(type)) p *= 1.2;
    if (m.trait === 'northknight') p *= 1.05;
    if (m.trait === 'warcry') p *= 1.15;
    p *= this.heroMul(m);
    // 직업 계통 스킬
    let bonus = 0;
    this.classChain(m).forEach((c) => {
      const self = c.fx && c.fx.self;
      if (!self) return;
      bonus += ((self.all || 0) + ((type && self.types && self.types[type]) || 0)) * (c.scale || 1);
    });
    p *= 1 + bonus;
    // 컨디션
    p *= this.moraleState(m).mul * this.fatigueState(m).mul * this.guildHarmony(m);
    if (party) {
      p *= this.partyBond(m, party);
      if (party.some((x) => x.trait === 'commander')) p *= 1.08;
    }
    return Math.round(p);
  },

  // 파티 전체에 걸리는 직업·특성 효과
  partyMods(party) {
    const has = (f) => party.some(f);
    const mods = { success: 0, injury: 1, death: 1, gold: 1, great: 1, greatGold: 1, days: 0, noDisaster: false, healHalf: false, loot: 0, noMoraleLoss: false };
    // 직업 계통 효과 (같은 직업은 한 번만)
    const applied = new Set();
    const applyFx = (fx, scale = 1) => {
      if (!fx) return;
      if (fx.success) mods.success += fx.success * scale;
      if (fx.injury != null) mods.injury *= 1 - (1 - fx.injury) * scale;
      if (fx.death != null) mods.death *= Math.max(0, 1 - (1 - fx.death) * scale);
      if (fx.gold) mods.gold += fx.gold * scale;
      if (fx.great) mods.great *= 1 + (fx.great - 1) * scale;
      if (fx.greatGold) mods.greatGold += fx.greatGold * scale;
      if (fx.days) mods.days += fx.days;
      if (fx.noDisaster) mods.noDisaster = true;
      if (fx.healHalf) mods.healHalf = true;
      if (fx.noMoraleLoss) mods.noMoraleLoss = true;
      if (fx.loot) mods.loot = Math.max(mods.loot, fx.loot);
    };
    party.forEach((m) => {
      this.classChain(m).forEach((c) => {
        if (applied.has(c.key) || !c.fx || !c.fx.party) return;
        applied.add(c.key);
        applyFx(c.fx.party, c.scale || 1);
      });
      const lead = this.leadOf(m);
      if (lead && lead.party) applyFx(lead.party, this.leadScale(m));
    });
    mods.days = Math.max(-2, mods.days);
    if (has((m) => this.hasTrait(m, 'lucky'))) mods.success += 0.05;
    // 범용 특성의 파티 덤 (v2 판 대원만 — 옛 판은 0)
    party.forEach((m) => { mods.success += this.traitAdd(m, 'success'); mods.gold += this.traitAdd(m, 'gold'); });
    if (has((m) => m.trait === 'hawkeye')) mods.success += 0.08;
    if (has((m) => m.trait === 'saint')) { mods.death = 0; mods.injury *= 0.7; }
    if (has((m) => this.hasTrait(m, 'greedy'))) mods.gold += 0.1;
    if (has((m) => m.trait === 'shadow')) mods.gold += 0.25;
    if (has((m) => m.trait === 'captain')) { mods.gold += 0.15; mods.noMoraleLoss = true; }
    if (has((m) => m.trait === 'broker')) mods.gold += 0.1;
    if (has((m) => m.trait === 'blessed')) mods.death *= 0.5;
    if (has((m) => m.trait === 'sylvan')) mods.success += 0.05;
    return mods;
  },

  hire(id) {
    const s = this.state;
    const m = s.recruits.find((r) => r.id === id);
    if (!m) return;
    if (m.elite && this.totalWarFoe && this.totalWarFoe(m.elite)) return this.toast(`${FACTIONS[m.elite].name}${josa(FACTIONS[m.elite].name, '과', '와')} 전면전 중이라 그 정예는 영입할 수 없습니다.`);
    if (this.yearTurns && m.elite && this.eliteCount(m.elite) >= ELITE_LIMIT) return this.toast('같은 세력의 정예는 최대 ' + ELITE_LIMIT + '명까지 보유할 수 있습니다.');
    if (this.yearTurns && !this.validElite(m)) return this.toast('정예 파견 조건이 바뀌었습니다. 다음 정산에 새 지원자를 확인하세요.');
    if (!this.isCaptain(m) && this.bedsUsed() >= this.capacity()) return this.toast(this.bedsFullText());
    const cost = this.hireCost(m);
    if (s.gold < cost) return this.toast('금화가 부족합니다.');
    s.gold -= cost;
    s.recruits = s.recruits.filter((r) => r.id !== id);
    m.companyId = null;
    this.enlist(m);
    if (m.hero) {
      s.heroes[m.hero].hired = true;
      this.winRace('hero',m.hero);
      this.log(`특별 용병 「${m.title}」 ${m.name}${josa(m.name, '이', '가')} 길드에 합류했습니다! 함께 의뢰를 완수하면 이야기가 이어집니다. (-${goldNum(cost)} 금화)`, 'good');
      // 특별 용병의 서사는 영입한 순간부터 시작된다
      s.pendingReports.push({ special: 'dialog', hero: m.hero, title: `${m.title} ${m.name}`, lines: HEROES[m.hero].intro,
        foot: `이야기를 진행할수록 레벨 상한(${this.heroCapsOf(m).join('→')})과 성장률, 고유 스킬이 강해집니다.` });
    } else if (this.isCaptain(m)) {
      this.log(`용병대장 ${m.name}(${this.className(m)})${josa(m.name, '을', '를')} 영입했습니다. 용병단을 맡기세요. (-${goldNum(cost)} 금화)`, 'good');
    } else {
      this.log(`${this.className(m)} ${m.name}${josa(m.name, '을', '를')} 고용했습니다. 예비 인원으로 대기합니다. (-${goldNum(cost)} 금화)`);
    }
    this.saveManagement();
  },

  // 단원이 길드를 떠날 때 공통 처리 (장비 회수, 용병단에서 빠짐, 특별 용병은 접수대로)
  enlist(m, birthYear) {
    if (this.yearTurns && this.state.accounts && this.isOrdinaryUnit(m)) this.assignUnitFace(m.name, m.look, m.id);
    this.state.mercs.push(m);
    if (this.yearTurns && this.state.ledger) {
      this.personalStory(m);
      if (this.isCaptain(m) || m.hero) this.rememberGuild('인물',m.name+' 입단 · '+this.className(m));
    }
    if(this.director()&&this.fieldPotential(m)>=90)this.directorFeat('talent');
    if (this.state.accounts) this.state.accounts.joined++;
    if (this.yearTurns && this.canAge(m)) {
      const s = this.state;
      (s.enlisted ??= {})[m.id] = s.day;
      (s.birthYears ??= {})[m.id] = birthYear ?? m.look?.born ?? s.day - this.joinAge(m);
      if (m.look && (m.cap || m.hero)) m.look.born = s.birthYears[m.id];
    }
    const tutors = this.retiredTutors();
    const teachers = (this.state.alumni || []).filter(a => a.duty === '전문 교관' && a.cls === m.cls).slice(-1);
    if ((tutors.length || teachers.length) && this.isOrdinaryUnit(m)) {
      const {pct:rate,years}=this.tutorTerms();
      const plan=this.tutorPlan(tutors);
      const pct=(plan?0:tutors.length*rate)+teachers.length*30;
      const until=this.state.day+(this.yearTurns?(tutors.length?years:4)-1:27);
      if(pct || plan?.target>m.level)
        (this.state.apprentices ??= {})[m.id]={pct,until,...(plan?.target>m.level?plan:{})};
    }
    this.careerEvent(m, (this.careerOf(m).length ? '재입단' : '입단') + ' · ' + this.className(m) + ' Lv.' + m.level);
    const grant = this.state.apprentices?.[m.id];
    if(this.yearTurns&&this.state.ledger){
      const a=this.serviceBook(m);
      if(a.end==='퇴단'){delete a.end;delete a.left;}
      if(this.isCaptain(m))a.command??=this.state.day;
      if(grant)a.masters=tutors.concat(teachers).map(q=>({id:q.memberId,name:q.name}));
    }
    if (grant) this.careerEvent(m, '은퇴 지도진 ' + tutors.concat(teachers).map(a => a.name).join('·') + '의 지도 · 경험치 +' + this.apprenticeBonus(m,'training') + '%' + (grant.target?' · 목표 Lv.'+grant.target:''));
  },

  careerOf(m) {
    const list = this.state.careers?.[m.id];
    return Array.isArray(list) ? list : [];
  },

  careerEvent(m, text) {
    const s = this.state;
    const list = this.careerOf(m);
    list.push({ day: s.day, text });
    // 첫 기록과 최근 이정표를 남긴다.
    if (list.length > 24) list.splice(1, list.length - 24);
    if (!s.careers || typeof s.careers !== 'object' || Array.isArray(s.careers)) s.careers = {};
    s.careers[m.id] = list;
  },

  retiredDuty(m) {
    return this.isCaptain(m) ? '고문' : m.officer || m.hero || m.elite ? '전문 교관' : '사범';
  },
  archiveCareer(m, end) {
    const s = this.state;
    if (!Array.isArray(s.alumni)) s.alumni = [];
    if (s.accounts) s.accounts[end === '은퇴' ? 'retired' : 'fallen'].push(m.name);
    if (this.yearTurns) {
      this.farewell(m,end);
      this.markHeirlooms(m,end);
      this.rememberGuild('인물',this.className(m)+' '+m.name+' '+end+' · 출격 '+m.quests+'회');
    }
    if(end==='전사')this.directorFeat('iron');
    s.alumni.push({ ...(this.yearTurns&&end==='은퇴'?{afterLife:this.alumniPath(m)}:{}), memberId:m.id, look:m.look, heroKey:m.hero, directorTraits:this.traitsOf(m), ...(m.journey ? {journey:m.journey} : {}), ...this.leaveLegacy(m), name: m.name, legacy: m.legacy || m.cap || m.hcls, job: this.className(m), level: m.level, quests: m.quests,
      age: this.ageOf(m), day: s.day, end, cls: m.cls, duty: end === '은퇴' ? this.retiredDuty(m) : null, career: this.careerOf(m).slice() });
  },

  // 은퇴 사범은 시설 직원과 별개다. 입단 당시의 지도 조건을 고정한다.
  tutorTerms() {
    const stage=this.yearTurns?Math.max(0,this.state.facilities.training-3):0;
    return {pct:20+5*stage,years:4+stage};
  },
  retiredTutors() {
    const list = this.state.alumni;
    return Array.isArray(list) ? list.filter(a => a.end === '은퇴' && (!a.duty || a.duty === '사범')).slice(-3) : [];
  },

  tutorPlan(tutors=this.retiredTutors()){
    const levels=tutors.map(t=>t.level).filter(n=>Number.isInteger(n)&&n>0);
    if(!this.yearTurns||!levels.length)return null;
    const stage=Math.max(0,this.state.facilities.training-3);
    return {target:Math.max(...levels),rate:8+stage*2+2*(levels.length-1)};
  },
  tutorRate(plan,level){
    return Math.min(300,Math.max(0,plan.target-level)*plan.rate);
  },
  apprenticeBonus(m, src) {
    if (src !== 'mission' && src !== 'training') return 0;
    const grant=this.state.apprentices?.[m.id];
    if(!grant||!this.isOrdinaryUnit(m))return 0;
    const fixed=this.state.day<=grant.until?grant.pct:0;
    return fixed+(grant.target?this.tutorRate(grant,m.level):0);
  },
  // Spend the unboosted XP budget one level at a time. Mentor XP cannot spill past the target.
  tutoredExp(m,amount,grant){
    const fixed=this.state.day<=grant.until?grant.pct:0;
    let remaining=amount,gain=0,stored=m.exp+(m.xpBank||0);
    for(let lv=m.level;lv<grant.target&&remaining>0;lv++){
      const need=this.expToNext({level:lv})-stored;
      if(need<=0){stored=-need;continue;}
      const factor=1+(fixed+this.tutorRate(grant,lv))/100;
      if(remaining*factor<need)return gain+Math.round(remaining*factor);
      remaining-=need/factor;
      gain+=need;
      stored=0;
    }
    return gain+Math.round(remaining*(1+fixed/100));
  },

  tutorLesson(m){
    const s=this.state,grant=s.apprentices?.[m.id];
    if(!this.yearTurns||!grant?.target||m.status!=='idle'||!this.isOrdinaryUnit(m)||
       m.level>=grant.target||this.atCap(m)||grant.lesson===s.day)return;
    // Annual class fills a quarter of the gap, at most four levels. Promotion is still required.
    const start=m.level,limit=Math.min(grant.target,this.levelCap(m),start+4,start+Math.ceil((grant.target-start)/4));
    let xp=-m.exp-(m.xpBank||0);
    for(let level=start;level<limit;level++)xp+=this.expToNext({level});
    if(xp<=0)return;
    grant.lesson=s.day;
    this.gainExp(m,xp,Stats.rng(Stats.mix(s.day,0x747574,m.id)),'tutorLesson');
    if(m.level>start)this.careerEvent(m,'은퇴 사범 개인 지도 · Lv.'+start+' → '+m.level+' (목표 Lv.'+grant.target+')');
  },

  retirementBlock(m) {
    if (!(this.yearTurns ? this.canAge(m) : this.isOrdinaryUnit(m))) return '은퇴 대상이 아닙니다.';
    if (this.yearTurns && m.owed) return '미지급 급여 정산 후 은퇴할 수 있습니다.';
    if (m.status === 'quest' || m.missionId != null) return '귀환 후 은퇴할 수 있습니다.';
    if (this.yearTurns ? this.ageOf(m) < 35 : !(m.quests >= 10)) return this.yearTurns ? '35세부터 자율 은퇴할 수 있습니다.' : '의뢰 10회 출격 후 은퇴할 수 있습니다.';
    if (this.state.mercs.length <= Stats.KN.GUILD_FLOOR) return '은퇴 후 길드에 최소 ' + Stats.KN.GUILD_FLOOR + '명이 남아야 합니다.';
    return '';
  },

  retire(id, deferSave=false) {
    const m = this.state.mercs.find((x) => x.id === id);
    if (!m || this.retirementBlock(m)) return false;
    const s = this.state;
    if (m.hero) {
      s.heroes[m.hero].retired = true;
      s.heroes[m.hero].hired = false;
      s.contracts = s.contracts.filter(x => x.story?.hero !== m.hero);
    }
    this.careerEvent(m, '명예 은퇴 · ' + this.retiredDuty(m));
    this.archiveCareer(m, '은퇴');
    this.removeMerc(m, '명예롭게 은퇴해 ' + this.retiredDuty(m) + ' 역할을 맡았습니다. 장비는 창고로 돌아왔습니다.', 'good', 0);
    if(!deferSave)this.saveManagement();
    return true;
  },

  removeMerc(m, reason, kind = '', cohesionLoss = 10) {
    const s = this.state;
    if (s.accounts) s.accounts.left++;
    const page=s.ledger?.people?.[m.id];
    if(this.yearTurns)this.sagaDeparture(m,page?.end||'퇴단',page?.lastField);
    if(this.yearTurns && page && !page.end)this.farewell(m,'퇴단');
    if (s.birthYears) delete s.birthYears[m.id];
    if (s.enlisted) delete s.enlisted[m.id];
    if (s.apprentices) delete s.apprentices[m.id];
    if (s.careers && (!m.hero || s.heroes[m.hero].dead || s.heroes[m.hero].retired)) delete s.careers[m.id];
    this.returnEquipment(m);
    this.leaveCompany(m, cohesionLoss);
    s.mercs = s.mercs.filter((x) => x.id !== m.id);
    for (const a of s.alumni || []) if (a.heir?.id === m.id && !a.successor) this.declineHeir(m.id, a);
    // D59: 단원이던 대장이 떠남 — cs.mem (합류 이력). 봉인의 속삭임 부장·「영입」으로 다시 들이지 않는다 (js/captains.js capWasMember)
    if (this.isCaptain(m) && s.captains && s.captains[m.cap]) { s.captains[m.cap].status = 'lost'; s.captains[m.cap].mem = 1; }
    if (m.hero && !s.heroes[m.hero].dead && !s.heroes[m.hero].retired) {
      s.heroes[m.hero].hired = false;
      m.status = 'idle'; m.injury = 0; m.morale = 55; m.companyId = null;
      s.recruits.unshift(m);
    }
    this.log(`${m.name}${josa(m.name, '이', '가')} ${reason}`, kind);
  },

  returnEquipment(m) {
    Object.keys(m.equip).forEach((slot) => {
      if (slot === 'sig') return;   // 영웅 전용 장비는 그 영웅과 함께 남는다 (영웅 개편 판)
      if (m.equip[slot]) { this.state.inventory.push(m.equip[slot]); m.equip[slot] = null; }
    });
  },

  dismiss(id) {
    const s = this.state;
    const m = s.mercs.find((x) => x.id === id);
    if (!m || m.status === 'quest') return;
    if(this.yearTurns) this.recruitDismissed(m);
    this.removeMerc(m, '길드를 떠났습니다.');
    this.saveManagement();
  },

  // 접수대의 개인 지원자: 특별 용병과 세력 정예만 남는다 (대장은 서사로, 대원은 직업을 골라 모집)
  refreshRecruits() {
    const s = this.state;
    s.recruits = s.recruits.filter((r) => r.hero || r.elite);
  },

  // ───────── 장비 / 상점 ─────────
  // r: 난수열 (상점은 세계 난수, 임무 전리품은 임무 시드의 난수열 — Q35)
  advancedCourse() {
    const s=this.state;
    if(!this.yearTurns || s.over || s.facilities.training<4 || s.courseYear===s.day) return [];
    return s.mercs.filter(m=>m.status==='idle' && !this.atCap(m));
  },
  runCourse() {
    const s=this.state, students=this.advancedCourse();
    if(!students.length || s.gold<400) return false;
    s.gold-=400;
    if(s.accounts) s.accounts.development=(s.accounts.development||0)+400;
    s.courseYear=s.day;
    for(const m of students) this.gainExp(m,Math.ceil(this.expToNext(m)*0.35),undefined,'training');
    this.log('고급 합동 훈련 '+students.length+'명 · −400금');
    this.saveManagement();
    return true;
  },
  commissionItem(base) {
    const s=this.state;
    const cost=this.commissionPrice();
    if(!this.yearTurns || s.over || s.facilities.forge<5 || !Object.hasOwn(ITEM_BASES,base) || s.gold<cost) return false;
    const item=this.makeItem(base,5);
    s.inventory.push(item);
    s.gold-=cost;
    if(s.accounts) s.accounts.development=(s.accounts.development||0)+cost;
    this.log(item.name+' 주문 제작 · 창고 입고 · −'+cost+'금');
    this.saveManagement();
    return item;
  },

  makeItem(base, tier, r = Math.random) {
    const b = ITEM_BASES[base], t = TIERS[tier];
    const bonus = {};
    let anyStat = null;
    Object.entries(b.bonus).forEach(([k, v]) => {
      const stat = k === 'any' ? (anyStat = pickBy(r, ['str', 'dex', 'int'])) : k;
      bonus[stat] = (bonus[stat] || 0) + Math.max(1, Math.round(v * t.mul * (0.9 + r() * 0.2)));
    });
    const name = base === 'ring' ? `${t.name} ${STAT_NAMES[anyStat]}의 반지` : `${t.name} ${b.name}`;
    return { id: this.state.nextId++, base, slot: b.slot, tier, name, bonus, price: Math.round(t.price * (0.9 + r() * 0.2)) };
  },

  makeUniqueItem(def) {
    return { id: this.state.nextId++, base: def.base, slot: ITEM_BASES[def.base].slot, tier: 5, name: def.name, bonus: { ...def.bonus }, price: 1500, unique: true };
  },

  shopMaxTier() {
    return clamp(1 + Math.floor(this.rankIndex() * 0.6) + (this.state.facilities.forge >= this.facT().forge.tierAt ? 1 : 0), 1, 5);
  },
  herbPrice() { return this.marketPrice(HERB_PRICE); },
  commissionPrice() { return this.marketPrice(2000); },
  shopPrice(item) { return this.marketPrice(this.baseShopPrice(item)); },
  baseShopPrice(item) { return Math.round(item.price * (1 - this.state.facilities.forge * this.facT().forge.cut - (this.perk('cities') ? 0.15 : 0) - this.lmShopCut())); },   // 명소: 의회 회관을 다른 세력이 쥐면 그 주인 우호 45+ 로
  sellPrice(item) { return Math.round(item.price * 0.4 * (this.perk('corsairs') ? 1.2 : 1) * this.lmSellMul()); }, // 붉은 돛 형제단 신뢰: 판매가 +20%, 명소 (밀수꾼 부두) +15%

  refreshShop() {
    const s = this.state;
    let maxTier = this.shopMaxTier();
    let count = this.facT().forge.shelf[0] + this.facT().forge.shelf[1] * s.facilities.forge;
    // (P2) 전속상인 (s.staff 판만): 진열 +2/+3/+4, 명인 상점 최대 등급 +1 (상한 5 — shopMaxTier 는 그대로라 의뢰 전리품 등급 불변)
    if (s.staff) count += this.staffFx('merchant', 'shelf');
    const supply=this.localShopTier();
    maxTier=Math.min(5,maxTier+(s.staff?this.staffFx('merchant','tier'):0));
    s.shop = [];
    // 단원 직업에 맞는 무기를 하나는 꼭 진열
    const classes = s.mercs.map((m) => m.cls);
    for (let i = 0; i < count; i++) {
      let base = i === 0 && classes.length ? CLASS_WEAPON[pick(classes)] : pick(Object.keys(ITEM_BASES));
      let tier = clamp(rand(maxTier - 1, maxTier), 1, 5);
      if(supply && i<2){
        const crew=s.mercs.filter(m=>m.companyId && CLASS_WEAPON[m.cls]);
        const slot=i?'armor':'weapon';
        const need=crew.sort((a,b)=>(a.equip[slot]?.tier||0)-(b.equip[slot]?.tier||0)||b.level-a.level)[0];
        if(need)base=i?(['mage','cleric'].includes(need.cls)?'robe':need.cls==='warrior'?'plate':'leather'):CLASS_WEAPON[need.cls];
        tier=this.shopTierShown();
      }
      s.shop.push(this.makeItem(base, tier));
    }
  },

  buy(itemId) {
    const s = this.state;
    const it = s.shop.find((x) => x.id === itemId);
    if (!it) return;
    const price = this.shopPrice(it);
    if (s.gold < price) return this.toast('금화가 부족합니다.');
    s.gold -= price;
    s.shop = s.shop.filter((x) => x.id !== itemId);
    s.inventory.push(it);
    this.log(`${it.name}${josa(it.name, '을', '를')} 구입해 창고에 넣었습니다. (-${goldNum(price)} 금화) 장착하려면 용병단 탭에서 단원을 누르고 「장비」를 여세요.`);   // Q96-4: 자동 장착은 하지 않는다
    this.saveManagement();
  },

  sell(itemId) {
    const s = this.state;
    const it = s.inventory.find((x) => x.id === itemId);
    if (!it || it.loan) return;
    const price = this.sellPrice(it);
    s.gold += price;
    s.inventory = s.inventory.filter((x) => x.id !== itemId);
    this.log(`${it.name}${josa(it.name, '을', '를')} 팔았습니다. (+${goldNum(price)} 금화)`);
    this.saveManagement();
  },

  // ───────── 장비 단련 (후반 금화 소모처, docs/plans/2026-11-30_late_gold_sinks.md ①) ─────────
  // 전설(5등급) 장비만, 최대 REFINE_MAX 단계. k 단계: 처음 능력치 × (1 + 0.05k). 처음 능력치는 첫 단련 때 it.base0 에 남긴다.
  // 값: 등급 정가 × 0.5 × 1.5^k (전설 1,600 → 800 · 1,200 · 1,800 · 2,700 · 4,050). 팔 때 값(item.price)은 그대로.
  // 세력에서 빌린 장비, 출격 중인 단원의 장비(장착 잠금과 같은 규칙)는 단련할 수 없다. 난수를 쓰지 않는다.
  // 저장 호환: it.ref · it.base0 · stats.refines 는 없어도 된다 (옛 저장 그대로).
  REFINE_MAX: 5,
  refineCost(it) { return Math.round(TIERS[it.tier].price * 0.5 * Math.pow(1.5, it.ref || 0) * this.lmRefineMul()); },   // 명소 (왕립 룬석 광산 -15%)
  // 길드가 가진 장비(창고 또는 단원이 착용) 와 그 착용자
  ownedItem(itemId) {
    const s = this.state;
    const it = s.inventory.find((x) => x.id === itemId);
    if (it) return { item: it, merc: null };
    for (const m of s.mercs) for (const slot of Object.keys(m.equip || {})) if (m.equip[slot] && m.equip[slot].id === itemId) return { item: m.equip[slot], merc: m };
    return null;
  },
  // 단련할 수 있는 장비인가 (금화는 따로 본다)
  canRefine(itemId) {
    const o = this.ownedItem(itemId);
    if (!o) return false;
    const it = o.item;
    if (it.tier !== 5 || it.loan || (it.ref || 0) >= this.REFINE_MAX) return false;
    return !(o.merc && o.merc.status === 'quest' && this.equipGuard !== false);
  },
  refine(itemId) {
    const s = this.state;
    if (!this.canRefine(itemId)) return false;
    const it = this.ownedItem(itemId).item;
    const cost = this.refineCost(it);
    if (s.gold < cost) { this.toast('금화가 부족합니다.'); return false; }
    s.gold -= cost;
    it.base0 = it.base0 || { ...it.bonus };
    it.ref = (it.ref || 0) + 1;
    Object.keys(it.base0).forEach((k) => { it.bonus[k] = Math.round(it.base0[k] * (1 + 0.05 * it.ref)); });
    it.name = `${it.name.replace(/ \+\d+$/, '')} +${it.ref}`;
    s.stats.refines = (s.stats.refines || 0) + 1;
    this.log(`${it.name}${josa(it.name, '으로', '로')} 단련했습니다. (-${goldNum(cost)} 금화)`);
    this.saveManagement();
    return true;
  },

  buyHerb() {
    const s = this.state;
    if (s.gold < this.herbPrice()) return this.toast('금화가 부족합니다.');
    s.gold -= this.herbPrice(); s.herbs++;
    this.saveManagement();
  },

  useHerb(mercId) {
    const s = this.state;
    const m = s.mercs.find((x) => x.id === mercId);
    if (!m || m.status !== 'injured' || s.herbs <= 0) return;
    s.herbs--;
    m.injury -= 3;
    if (m.injury <= 0) { m.injury = 0; m.status = 'idle'; }
    this.log(`${m.name}에게 약초를 썼습니다.${m.status === 'idle' ? ' 완전히 회복했습니다!' : ''}`);
    this.saveManagement();
  },

  equip(mercId, itemId) {
    const s = this.state;
    const m = s.mercs.find((x) => x.id === mercId);
    const it = s.inventory.find((x) => x.id === itemId);
    if (!m || !it) return;
    if (m.status === 'quest' && this.equipGuard !== false) return;   // 출격 중인 단원의 장비는 못 바꾼다: 전투 입력은 출격 때 굳는다 (js/muster.js)
    if (m.equip[it.slot]) s.inventory.push(m.equip[it.slot]);
    m.equip[it.slot] = it;
    if (this.yearTurns && it.lineage && it.lastBearer!==m.id) {
      it.lastBearer = m.id;
      this.careerEvent(m,it.lineage.at(-1).name+'의 '+it.name+' 계승');
      this.rememberGuild('유산',it.name+' → '+m.name);
    }
    s.inventory = s.inventory.filter((x) => x.id !== itemId);
    this.saveManagement();
  },

  unequip(mercId, slot) {
    const m = this.state.mercs.find((x) => x.id === mercId);
    if (!m || !m.equip[slot]) return;
    if (m.status === 'quest' && this.equipGuard !== false) return;
    this.state.inventory.push(m.equip[slot]);
    m.equip[slot] = null;
    this.saveManagement();
  },

  // ───────── 하루 진행 ─────────
  // Q115: 하루 넘기기. 하루 일(dayRun)을 다 마친 뒤에만 저장한다 — 도중의 다시 그리기(emit → 보고 창)가 부르는 저장은 dayBusy 로 미룬다.
  // 브라우저(tabGuard)에서 도중에 오류가 나면 저장하지 않고(마지막 저장 그대로) dayBroken 을 켜 더는 날을 넘기지도 저장하지도 않는다 — 알림은 onDayError (js/ui.js, 새로고침).
  // 시뮬레이터·봇은 예전 그대로 (오류는 던진다)
  // day는 연간 장부·나이·세계 사건의 기준이다.
  seasons: [
    {name:'봄', hint:'휴식 회복 증가', march:0},
    {name:'여름', hint:'휴식 회복 감소', march:0},
    {name:'가을', hint:'장기 출격 피로 −2', march:-2},
    {name:'겨울', hint:'장기 출격 피로 +2 · 다음 턴 연간 정산', march:2}
  ],
  seasonIndex() { return this.yearTurns ? this.state.season ?? 0 : 0; },
  tripDate(turns) {
    const n=this.seasonIndex()+turns;
    return this.yearTurns ? {returnDay:this.state.day+Math.floor(n/4), returnSeason:n%4} : {returnDay:this.state.day+turns};
  },
  turnsLeft(mi) {
    const years=mi.returnDay-this.state.day;
    // 기존 출격은 기록된 귀환 연도의 봄에 도착한다.
    return Math.max(0,this.yearTurns ? years*4+(mi.returnSeason??0)-this.seasonIndex() : years);
  },
  payWait() { return this.yearTurns ? (4-this.seasonIndex())+'계절' : this.daysToPayday()+'일'; },
  tripTime(n) { return n+(this.yearTurns?'계절':'일'); },
  returnDate(mi) {
    return this.yearTurns ? mi.returnDay+'년 '+this.seasons[mi.returnSeason??0].name : mi.returnDay+'일차';
  },
  resolveReturns() {
    const s=this.state, due=s.missions.filter(mi=>this.turnsLeft(mi)===0);
    s.missions=s.missions.filter(mi=>this.turnsLeft(mi)>0);
    for(const mi of due) this.resolveMission(mi);
  },
  restAmount(m,season) {
    const rest=this.dailyRest(m);
    if(season==null)return rest;
    // 봄 5, 여름 3, 가을·겨울 4씩 누적량을 나눠 연간 회복량을 보존한다.
    const weights=[0,5,8,12,16];
    const end=season===3?rest:Math.round(rest*weights[season+1]/16);
    return end-Math.round(rest*weights[season]/16);
  },
  restMember(m,season) {
    if(m.status!=='quest')m.fatigue=Math.max(0,m.fatigue-this.restAmount(m,season));
  },
  restTurns(m) {
    if(!this.yearTurns)return Math.max(0,this.restBackDay(m)-this.state.day);
    if(!(this.dailyRest(m)>0))return 0;
    let left=m.fatigue,n=0;
    while(left>=80 && n<100){
      left-=this.restAmount(m,(this.seasonIndex()+n)%4);
      n++;
    }
    return n;
  },
  advanceTurn() {
    const s=this.state;
    if(s.over)return false;
    if(!this.yearTurns)return this.dayRun();
    this.delegateSeason();
    if(s.over)return true;
    const season=this.seasonIndex();
    if(season===3)return this.dayRun(true);
    s.season=season+1;
    if(s.season===2)this.settleContest();
    this.resolveReturns();
    for(const m of s.mercs)this.restMember(m,season);
    return true;
  },
  nextDay() {
    if (!this.tabGuard) { if (this.advanceTurn()) { this.save(); this.emit(); } return; }
    if (this.dayBroken) return;
    let done;
    const from = this.state && this.state.day;
    this.dayBusy = true;
    try { done = this.advanceTurn(); } catch (e) {
      this.dayBroken = { day: from, err: String((e && e.message) || e) };
      if (typeof console !== 'undefined') console.error('[Q115 하루 넘기기]', e);
      if (typeof this.onDayError === 'function') { try { this.onDayError(); } catch (e2) { /* 알림을 못 띄워도 저장은 막혀 있다 */ } }
      return;
    } finally { this.dayBusy = false; }
    if (!done) return;
    this.save();
    this.emit();
  },
  // 결산 범위는 직전 정산 종료부터 이번 귀환·급여·세계 사건 처리까지다.
  beginAccounts(partial = false) {
    const s = this.state;
    if (!this.yearTurns || s.accounts) return;
    s.accounts = {
      year: s.day, partial, opening: s.gold, fame: s.rep, roster: s.mercs.length,
      completed: s.stats.completed, failed: s.stats.failed, reward: 0, payroll: 0,
      joined: 0, left: 0, retired: [], fallen: [], bonds: [], wins: 0, losses: 0
    };
  },
  closeAccounts() {
    const s = this.state, a = s.accounts;
    if (!a || a.year >= s.day) return;
    const summary = {
      ...a, closing: s.gold, other: s.gold - a.opening - a.reward + a.payroll,
      repChange: s.rep - a.fame, remaining: s.mercs.length,
      completed: s.stats.completed - a.completed, failed: s.stats.failed - a.failed,
      unpaid: this.backPayTotal()
    };
    const list = s.annualReports ??= [];
    list.unshift(summary);
    if (this.yearTurns) { this.directorYear(summary); this.recordYear(summary); }
    if (list.length > 20) list.pop();
    this.log(a.year + '년 경영 결산 · 금고 ' + a.opening + ' → ' + s.gold + '금 · 의뢰 성공 ' + summary.completed + '건');
    if (!s.over) s.pendingReports.push({ special: 'annual', summary });
    delete s.accounts;
    this.beginAccounts();
  },

  // 하루 일 (예전 nextDay 의 몸통). 이미 끝난 게임이면 false
  dayRun(fromWinter = false) {
    const s = this.state;
    if (s.over) return false;
    const prevRank = this.rankIndex();
    const before = this.yearTurns ? s.ledger.world : null;
    if (s.rivalry?.offer) this.settleRival(s.contracts.find(c => c.id === s.rivalry.offer.id), false);
    this.teachHeirs();
    if(this.yearTurns)s.season=0;
    s.day++;
    if (s.scoutRule) this.scoutDaily();   // 스카우팅 판: 돌아온 스카우트·지원자 기한 (난수 없음)

    // 의뢰 귀환
    this.resolveReturns();

    // 세계 진행 (전쟁 압박, 전역 결판)
    this.worldDaily();
    this.checkFactionRewards();
    this.checkFinalBattle();

    // 단원 회복 / 훈련 / 사기
    // 시설 효과는 판의 표 (facT — js/data.js FACILITY_TUNING): 옛 표는 지금 효과 그대로 (여관 피로 +2×단계, 의무실 회복 ×(1 + 0.5×단계), 훈련 7×단계)
    const FT = this.facT(), FD = FT.dorm, FI = FT.infirmary, trainLv = s.facilities.training;
    const medic = s.staff ? this.staffFx('medic', 'heal') : 0;   // (P1.5) 의무관: 의무실 항 안에 +0.15/+0.30/+0.45 (곱하지 않음, s.staff 판만)
    const heal = (1 + s.facilities.infirmary * FI.heal + medic) * (this.perk('church') ? 1.5 : 1) * this.lmHealMul();   // 명소 (곡창·달빛 샘: 본거지·지부가 가까우면)
    let calm = FD.calmAt != null && s.facilities.dorm >= FD.calmAt;   // 새 규칙 판: 여관 3단계부터 「7일 넘게 쉬면 사기 −2」 없음
    if (s.staff) {   // (P2) 관리인: 집 피로 회복 +2/+4/+6 (다친 단원도), 숙련부터 「7일 넘게 쉬어도 사기 −2」 없음 (s.staff 판만 — 끈 판 식은 그대로)
      if (this.staffFx('keeper', 'calm')) calm = true;
    }
    const rehab = FI.rehabAt != null && s.facilities.infirmary >= FI.rehabAt && trainLv > 0;   // 새 규칙 판: 의무실 3단계부터 다친 단원도 훈련
    // 새 규칙 판: 레벨 몫 훈련의 천장 (그날 아침 기준 — 레벨 몫 훈련만. 선배 지도의 mentorPar 는 경험치를 받을 때마다 그때의 천장을 다시 잰다)
    const ceil = FT.training.share && trainLv > 0 ? this.trainCeiling() : null;
    s.mercs.forEach((m) => {
      const idleDays = s.day - (m.lastQuest ?? s.day);
      this.restMember(m,fromWinter?3:null);
      if (m.status !== 'quest' && idleDays > 7 && !calm && (!this.isCaptain(m) || this.company(m.companyId))) this.changeMorale(m, -2);
      else if (m.morale > 80) this.changeMorale(m, -2);
      else if (m.morale > 70) this.changeMorale(m, -1);
      else if (m.morale < 55) this.changeMorale(m, 1);
      if (m.status === 'injured') {
        m.injury -= heal * (this.hasTrait(m, 'sturdy') ? 1.5 : 1) * (this.hasFx(m) ? this.traitFx(m, 'heal') : 1);
        if (m.injury <= 0) { m.injury = 0; m.status = 'idle'; this.log(`${m.name}${josa(m.name, '이', '가')} 부상에서 회복했습니다.`); }
        // 재활 (그날 다쳐 있던 단원). 대장의 레벨업 굴림은 날·단원별 난수열 — 세계 난수(Math.random)가 의무실 단계로 갈리지 않게
        if (rehab) this.gainExp(m, this.trainXpOf(m, ceil), Stats.rng(Stats.mix(s.day, 0x726568, m.id)), 'training');
      } else if (m.status === 'idle' && (trainLv > 0 || this.stationedLevel(m,'drill'))) {
        this.gainExp(m, this.trainXpOf(m, ceil), undefined, 'training');
      }
      if(this.yearTurns)this.tutorLesson(m);
    });

    // 주간 정산과 세계 외교
    if (this.yearTurns || s.day % 7 === 1) {
      const gold = s.gold;
      this.weeklyPayday();
      if (s.accounts) s.accounts.payroll += gold - s.gold;
    }
    else this.expireCompanies();   // COST: 만료일에 대기 중인 외부 용병단은 그날 떠난다 (정산일은 weeklyPayday 의 weeklyCompanies — 마지막 유지비 뒤)

    if (s.day % 7 === 1) this.worldWeekly();

    // 무작위 사건
    if (Math.random() < 0.2) {
      const ev = pick(RANDOM_EVENTS);
      const res = ev.run(this);
      this.log(ev.text ? `${ev.text} (${res})` : res, 'event');
    }

    if (this.yearTurns) this.guildYearEnd(before);
    this.fillContracts(false);
    // 일반 의뢰가 하나도 없으면 비상 보충 — 후원 작전 카드는 일반 의뢰로 세지 않는다 (Q37, fillContracts 의 정원 규칙과 같게)
    if (!s.contracts.some((c) => !c.post && !c.story && !c.boss && !c.campaign && !c.sponsored && !c.cultQuest)) this.fillContracts(true);
    this.capPityCheck();     // 대장 과제의 특정 임무 보장 (주인 12-05, js/captains.js CAP_PITY)
    this.nearBoardCheck();   // 초반: 해 볼 만한 1~2일 의뢰가 없으면 가까운 의뢰 한 장 (GPT Q52, js/contract.js)
    this.twCapitalCheck();   // 전면전: 그 세력 수도의 길드 공략전 카드 보장 (주인 결정 2026-12-10, js/contract.js)

    if(this.yearTurns)for(const p of this.guildPosts())this.stockPost(p);
    this.openRivalYear();
    this.gateDaily();   // 새 규칙 판: 승급 심사 (하루 한 칸). 옛 표는 아무것도 하지 않는다
    if (this.curvePace() && this.rankCurve().dwell) this.rankMark();   // rule 8 판 등급 체류 (gateDaily dwell). rule 6 판은 적지 않는다
    const newRank = this.rankIndex();
    if (newRank > prevRank) {
      // Q96 L18-7: 새로 열린 영지가 있을 때만 그 수를 적는다 (A→S 처럼 열린 영지가 없는 등급도 있다). 글만 — 해금 규칙은 그대로
      const opened = PROVINCE_KEYS.filter((k) => PROVINCES[k].tier > prevRank && PROVINCES[k].tier <= newRank);
      if (this.yearTurns) this.rememberGuild('길드','길드 등급 '+RANKS[newRank].name+' 승급');
      this.log(`길드 등급이 ${RANKS[newRank].name}${josa(RANKS[newRank].name, '으로', '로')} 올랐습니다!${opened.length ? ` 새 영지 ${opened.length}곳에서 의뢰를 맡을 수 있습니다.` : ''}`, 'good');
      opened.forEach((k) => this.log(`활동 범위 확대: 「${PROVINCES[k].name}」의 의뢰를 맡을 수 있습니다.`, 'event'));
      this.refreshShop();
      if (RANKS[newRank].name === 'S' && !s.won && s.over !== 'light_return') { s.won = true; s.pendingReports.push({ special: 'win' }); }
    }
    // 처음 S 에 닿은 날 (길드 기대 레벨, parLevel). sDay 가 없는 옛 저장은 불러온 뒤 첫날에 적힌다 (불러오기는 저장을 바꾸지 않는다 — 그때까지 parLevel 은 S 진입 그대로)
    if (newRank === RANKS.length - 1 && s.sDay == null) s.sDay = s.day;
    this.checkHeroes();
    this.checkCaptains();
    this.checkBosses();
    if(this.yearTurns)this.rivalContest();

    // 파산 판정
    // 전투 모드는 빚이 한 주 급료(DEBT_WEEKS)까지는 버틴다 (예전 'roll' 은 -300)
    // 같은 날 엔딩으로 끝났으면 (s.ending) 파산·빈 길드로 덮어쓰지 않는다
    // 주인 결정 12-10: 대장에게 미룬 주급(m.owed)도 빚으로 친다 — 대장은 떠나지 않아 못 갚는 길드는 끝없이 쌓으므로 (COST 주인 확인 1)
    if (s.ending) { /* 엔딩이 먼저 */ } else if (s.gold - this.capBackPay() < -this.bankruptLine()) {
      s.over = 'bankrupt';
      s.pendingReports.push({ special: 'bankrupt' });
    } else if (s.mercs.length === 0 && !s.companies.some((c) => !c.own) && s.gold < 60) {
      s.over = 'empty';
      s.pendingReports.push({ special: 'empty' });
    }
    if (!s.over && !s.oath && this.corruption() >= 60) this.queueOath();
    this.closeAccounts();
    return true;
  },

  weeklyPayday() {
    const s = this.state;
    const wages = this.weeklyWageTotal();
    // COST: 오늘 유지비를 낼 외부 용병단만 (계약한 날 뒤 ~ 만료일의 정산, 계약한 주 수까지 — js/company.js upkeepDue)
    const dueCos = this.extCompanies().filter((c) => this.upkeepDue(c, s.day));
    const upkeep = dueCos.reduce((a, c) => a + c.upkeep, 0);
    // 미룬 급료(m.owed)는 다음 정산에 함께 갚는다 (검증 2번: 미루는 것이지 탕감이 아니다) — 전투 모드 유예 주간의 단원 몫과, 두 모드 모두 대장이 못 받은 몫 (COST)
    const back = this.backPayTotal();
    const rent = this.guildRent(s.day - 1), admin=this.branchExpense();
    if(s.accounts)s.accounts.admin=admin;
    if(admin)this.log('지부 운영 및 행정비 '+admin+'금 청구.');
    if (s.accounts) s.accounts.rent = rent;
    if (rent) this.log(`길드 회관 임대료 ${rent}금 청구. 의뢰를 완수하면 단골 후원으로 임대료가 줄어듭니다(최대 40금).`);
    const total = wages + upkeep + back + rent + admin;
    // COST 재검: 대장의 미룬 주급은 다른 몫을 모두 낼 수 있을 때만 낸다. 모자라면 그 몫부터 다시 미루고(capBackDefer), 그 몫 때문에
    // 스태프·외부 용병단·단원이 떠나지는 않는다 — 대장 몫이 없던 때의 정산 순서는 그대로
    const capBack = this.capBackPay();
    // (P1.5) 스태프 주급이 먼저: 금화 − 단원 몫(대장의 미룬 주급 빼고)으로 주고 못 받은 스태프는 빚 없이 떠난다 (js/scout.js staffPayday). 대원 분기는 그대로
    if (s.staff) this.staffPayday(total - capBack);
    const reBack = new Set(this.capBackDefer(s.gold, total));
    const reBackSum = [...reBack].reduce((a, m) => a + m.owed, 0), pay = total - reBackSum;
    const reBackLog = (m) => this.log(`용병대장 ${m.name}의 미룬 주급(금화 ${goldNum(m.owed)})은 이번에도 낼 금화가 모자라 다음 정산으로 넘겼습니다.`, 'bad');
    if (s.gold >= pay) {
      s.gold -= pay;
      s.mercs.forEach((m) => { if (reBack.has(m)) return; this.changeMorale(m, 3); delete m.owed; });
      if (s.staff) this.staffWeekly();   // (P2) 관리인: 집에 있는 단원 사기 +1/+2/+3 (주급을 다 받은 정산만)
      this.log(`주간 정산: 단원 주급 ${wages}, 외부 용병단 유지비 ${upkeep} 지급.${back - reBackSum ? ` 미룬 주급 ${back - reBackSum}도 갚았습니다.` : ''}`);
      reBack.forEach(reBackLog);
    } else {
      // 돈이 모자라면 계약 용병단부터 떠나고, 대기 중인 단원도 떠난다. 남은 금액은 빚.
      let owed = pay;
      dueCos.filter((c) => !c.missionId).forEach((c) => {
        if (s.gold >= owed) return;
        owed -= c.upkeep;
        this.releaseCompany(c.id, PAY_LEAVE.ext, 'bad');
      });
      const sorted = s.mercs.filter((m) => m.status !== 'quest' && !this.isCaptain(m)).sort((a, b) => this.wage(b) - this.wage(a)); // 대장은 길드를 떠나지 않는다
      // 전투 모드: 패배 뒤 한 주(graceUntil, js/contract.js)는 주급을 못 받아도 떠나지 않는다 — 급료(이미 미룬 몫 포함)를 m.owed 로 미루고 실망한다.
      // 미룬 급료는 빚이 되지도, 사라지지도 않는다: 다음 정산에 주급과 함께 청구된다 (그때 못 받으면 여느 때처럼 떠난다)
      const grace = s.resolve === 'battle' && s.day <= (s.graceUntil || 0);
      // D52 A1: 일지의 의욕 괄호는 하한(0)·특성을 거친 실제 변화 (적용 전후 차이). 이미 0 이라 그대로면 괄호를 적지 않는다
      const moodTag = (mo0, m) => { const d = (m.morale ?? 65) - (mo0 ?? 65); return d ? ` (의욕 ${d > 0 ? '+' : ''}${d})` : ''; };
      const deferred = new Set();
      const defer = (m, w) => { m.owed = w; deferred.add(m); };
      while (s.gold < owed && sorted.length) {
        const m = sorted.shift();
        const w = this.wage(m) + (m.owed || 0);
        owed -= w;
        if (grace) { defer(m, w); const mo0 = m.morale; this.changeMorale(m, -10); this.log(`${m.name}${josa(m.name, '이', '가')} 주급(금화 ${goldNum(w)})을 받지 못했지만, 패배 직후의 유예 주간이라 다음 정산까지 기다리기로 했습니다.${moodTag(mo0, m)}`, 'bad'); }
        else this.removeMerc(m, PAY_LEAVE.merc, 'bad');
      }
      // 대장은 떠나지 않는 대신 급료를 미루고 크게 실망한다. 못 받은 주급(이미 미룬 몫 포함)은 단원의 미룬 주급과 똑같이 m.owed 로 남아
      // 다음 정산에 그 주 주급과 함께 청구된다 (COST · D40: 예전에는 미룬다고 적고 실제로는 없어졌다). 그날 빚으로 함께 빼지는 않는다
      // (이미 다시 미룬 대장은 그 주 주급만 owed 에서 빠진다 — 미룬 몫은 위에서 뺐다)
      const caps = s.mercs.filter((m) => this.isCaptain(m)).sort((a, b) => this.wage(b) - this.wage(a));
      const capOwed = new Set();
      while (s.gold < owed && caps.length) {
        const m = caps.shift(), w = this.wage(m) + (m.owed || 0);
        owed -= reBack.has(m) ? this.wage(m) : w;
        m.owed = w; capOwed.add(m);
        const mo0 = m.morale;
        this.changeMorale(m, -25);
        this.log(`용병대장 ${m.name}${josa(m.name, '이', '가')} 주급(금화 ${goldNum(w)})을 받지 못했습니다. 떠나지는 않았지만 몹시 실망했습니다. 이 몫은 「대장 미룬 주급」으로 남아 다음 정산에 함께 냅니다.${moodTag(mo0, m)}`, 'bad');
      }
      // 전투 모드의 유예 주간: 출격 중인 단원 몫도 빚 대신 미룬다 (주급이 큰 단원부터)
      if (grace && owed > Math.max(0, s.gold)) {
        const away = s.mercs.filter((m) => m.status === 'quest' && !this.isCaptain(m)).sort((a, b) => this.wage(b) - this.wage(a));
        while (owed > Math.max(0, s.gold) && away.length) { const m = away.shift(), w = this.wage(m) + (m.owed || 0); owed -= w; defer(m, w); }
        if (deferred.size) this.log(`유예 주간: 주급(금화 ${goldNum([...deferred].reduce((a, m) => a + m.owed, 0))})을 다음 정산으로 미뤘습니다.`, 'bad');
      }
      // 급료를 미룬 정산은 알림 창으로도 알린다 (주인 결정 7: 일지에만 있어 놓치기 쉬웠다, Q16). 전투 모드에서만 생긴다 (유예 주간이 전투 모드뿐)
      // next: 다음 정산 날, nextGrace: 그 정산도 유예 주간 안인가 (패배한 날이 정산 날이면 유예 한 주가 정산 두 번을 덮는다)
      if (deferred.size) s.pendingReports.push({ special: 'grace', until: s.graceUntil, owed: [...deferred].reduce((a, m) => a + m.owed, 0), names: [...deferred].map((m) => m.name),
        next: this.nextPaydayDay(), nextGrace: this.nextPaydayDay() <= s.graceUntil });
      reBack.forEach((m) => { if (!capOwed.has(m)) reBackLog(m); });
      s.mercs.forEach((m) => { if (!deferred.has(m) && !capOwed.has(m) && !reBack.has(m)) delete m.owed; });   // 받은 단원(또는 빚으로 받은 단원)의 미룬 몫은 끝났다
      s.gold -= owed;
      this.log(`주간 정산: 금화 ${goldNum(owed)} 지급.${s.gold < 0 ? ' 길드가 빚을 지고 있습니다!' : ''}`, s.gold < 0 ? 'bad' : '');
    }
    dueCos.forEach((c) => { if (c.paysLeft != null) c.paysLeft = Math.max(0, c.paysLeft - 1); });   // COST: 이번 정산으로 유지비 한 번 (떠난 용병단은 상관없음)
    // 사기가 바닥난 단원은 떠날 수 있다 (전투 모드: 패배 뒤 한 주는 떠나지 않는다)
    if (!(s.resolve === 'battle' && s.day <= (s.graceUntil || 0))) s.mercs.filter((m) => m.status !== 'quest' && m.morale <= 15 && !this.isCaptain(m)).forEach((m) => {
      if (Math.random() < 0.4) this.removeMerc(m, '불만이 쌓여 짐을 싸서 떠났습니다!', 'bad');
    });
    this.weeklyCompanies();
    if (!this.yearTurns || s.day % 7 === 1) this.refreshRecruits();
    const applicants = s.scoutRule ? this.scoutWeekly() : 0;   // 스카우팅 판: 이번 주 본거지 지원자
    if (this.yearTurns) this.settleEliteFriction();
    this.weeklyElites();   // 세력 파견은 매 정산마다 평판과 남은 정원을 확인한다.
    this.refreshShop();
    if ((this.yearTurns ? s.day : Math.floor(s.day / 7)) % 2 === 0) this.refreshMarket();
    // Q71: 두 사실을 한 문장에 접지 않고 나눈다 (「지원자 n명이, 상점에 … 들어왔습니다」)
    if (s.scoutRule) this.log(`${FACILITIES.tavern.name}에 지원자 ${applicants}명이 찾아왔습니다. 상점에 새 물건이 들어왔습니다.`);
    else this.log('길드 접수대에 새 지원자가 찾아왔습니다. 상점에 새 물건이 들어왔습니다.');
  },

  weeklyWageTotal() { return this.state.mercs.reduce((sum, m) => sum + this.wage(m), 0); },
  // 파산선 (빚의 한도, nextDay 파산 판정): 전투 판정은 300금과 한 주 단원 주급(DEBT_WEEKS) 중 큰 값, 예전 확률 판정은 300금.
  // 빚 = 대장에게 미룬 주급(capBackPay) − 금고. 판정과 화면(파산 창·도움말 — js/ui.js)이 같은 값을 읽는다
  bankruptLine() { return this.state.resolve === 'battle' ? Math.max(300, Stats.KN.DEBT_WEEKS * this.weeklyWageTotal()) : 300; },
  backPayTotal() { return this.state.mercs.reduce((sum, m) => sum + (m.owed || 0), 0); },   // 미룬 급료: 유예 주간의 단원 몫 (전투 모드) + 대장이 못 받은 몫 (COST)
  capBackPay() { return this.state.mercs.reduce((sum, m) => sum + (this.isCaptain(m) ? m.owed || 0 : 0), 0); },   // 그중 대장 몫 (모자라면 먼저 다시 미룬다)
  memberBackPay() { return this.backPayTotal() - this.capBackPay(); },   // 그중 일반 단원 몫 (다음 정산에 못 받으면 떠난다 — 유예 주간 밖)
  // COST 재검: 정산 날 금화 gold 로 청구 need 를 다 못 내면 다시 미룰 대장 (미룬 몫이 큰 대장부터, 모자람이 메워질 때까지). weeklyPayday · paydayForecast 가 같이 쓴다
  capBackDefer(gold, need) {
    const out = [], list = this.state.mercs.filter((m) => this.isCaptain(m) && m.owed > 0).sort((a, b) => b.owed - a.owed || this.wage(b) - this.wage(a));
    while (gold < need && list.length) { const m = list.shift(); need -= m.owed; out.push(m); }
    return out;
  },
  // 다음 정산에 낼 돈 (주급 + 유지비 + 미룬 급료, (P1.5) + 스태프 주급 — s.staff 판만). 빚 문턱(weeklyWageTotal)은 그대로
  // 유지비는 그 정산에 실제로 낼 외부 용병단만 (COST: 그 전에 계약이 끝나는 용병단은 빼고 — paydayUpkeepTotal)
  branchExpense(n=this.yearTurns?this.guildPosts().length-1:0){
    // Annual local staff plus coordination between branch pairs.
    if(n<=0)return 0;
    const extra=this.state.scourge?this.guildPosts().slice(1,n+1).reduce((v,p)=>v+this.regionalOverhead(p),0):0;
    return this.directorCost(n*(15+18*(n-1)),'finance')+extra;
  },
  guildRent(year = this.state.day) {
    if (!this.yearTurns) return 0;
    const support = Math.min(40, (this.state.stats?.completed || 0) * 5);
    return Math.max(0, clamp((year - 5) * 10, 0, 60) - support);
  },
  paydayTotal() { return this.memberPaydayTotal() + (this.state.staff ? this.staffWageTotal() : 0); },
  // 그중 단원 몫 (주급 + 유지비 + 미룬 급료). 유예 주간 안내는 이것과 견준다 — 스태프 주급만 모자라면 단원은 다 받고 스태프가 떠난다 (staffPayday)
  memberPaydayTotal() { return this.weeklyWageTotal() + this.paydayUpkeepTotal() + this.backPayTotal() + this.guildRent() + this.branchExpense(); },
  // COST (C): 다음 정산이 지금 상태 그대로 열리면 실제로 빠질 금화 — weeklyPayday 의 순서를 그대로 따라 읽기만 한다 (상태·난수를 건드리지 않음).
  //   need: 청구액 (paydayTotal) · deduct: 실제 차감액 (모자라면 떠나는 스태프·외부 용병단·단원 몫과 미룬 대장 주급을 뺀 값, 빚이 되는 몫 포함) · after: 정산 뒤 금화.
  //   staffLeave · extLeave · mercLeave: 떠날 이름 (스태프 → 대기 중 외부 용병단 → 집에 있는 일반 단원 주급 높은 순), capOwed · defer: 다음 정산으로 미뤄질 대장 · 단원 (유예 주간).
  //   reBack · reBackSum: 금화가 모자라 이번에도 다시 미룰 대장의 미룬 주급 (capBackDefer — 맨 먼저 미루므로 그 몫 때문에 떠나는 이는 없다).
  //   capBack: 대장의 미룬 주급 전부 (capBackPay) — 금화가 need − capBack 이상이면 아무도 떠나지 않고 이번 주급은 모두 낸다 (HUD 부족액, 화면만).
  //   정산 날까지 귀환·사건·고용·레벨업이 있으면 그날 값은 달라진다 (지금 기준). tools/sim/costs_test.js 가 실제 정산과 견준다
  //   gold0: 견줄 금화 (화면은 아직 보지 않은 보고서 몫을 뺀 금화를 준다 — js/ui.js shownTop)
  paydayForecast(payDay = this.nextPaydayDay(), gold0 = this.state.gold) {
    const s = this.state;
    const wages = this.weeklyWageTotal(), back = this.backPayTotal();
    const dueCos = this.extCompanies().filter((c) => this.upkeepDue(c, payDay));
    const upkeep = dueCos.reduce((a, c) => a + c.upkeep, 0);
    const rent = this.guildRent(payDay - 1), admin=this.branchExpense(), total = wages + upkeep + back + rent + admin;
    const f = { payDay, wages, upkeep, rent, admin, back, staff: 0, need: total, deduct: 0, after: gold0, short: false,
      staffLeave: [], extLeave: [], mercLeave: [], capOwed: [], defer: [], reBack: [], reBackSum: 0, capBack: this.capBackPay() };
    let gold = gold0, staffPaid = 0;
    if (s.staff) {   // staffPayday 와 같은 순서: 금화 − 단원 몫(대장의 미룬 주급 빼고)으로 주급 큰 스태프부터, 못 받으면 떠남
      const order = Object.keys(STAFF_ROLES), list = Object.keys(s.staff).sort((a, b) => s.staff[b].wage - s.staff[a].wage || order.indexOf(a) - order.indexOf(b));
      let avail = gold - (total - this.capBackPay());
      list.forEach((k) => {
        const p = s.staff[k];
        f.staff += p.wage;
        if (avail >= p.wage) { avail -= p.wage; staffPaid += p.wage; } else f.staffLeave.push(this.staffName(k, p.name));
      });
      f.need += f.staff;
      gold -= staffPaid;
    }
    // 대장의 미룬 주급은 모자라면 먼저 다시 미룬다 (reBack — 그 몫 때문에 아무도 떠나지 않음)
    const reBack = new Set(this.capBackDefer(gold, total));
    reBack.forEach((m) => { f.reBack.push(m.name); f.reBackSum += m.owed; });
    const pay = total - f.reBackSum;
    // UIB2 (Q123 #1): 정산 뒤의 파산 판정 (nextDay: 금고 − 대장 미룬 주급 < −한도) 을 같은 순서로 읽기만 한다.
    //   capAfter: 정산 뒤 대장 미룬 주급 · lineAfter: 정산 뒤 한도 (떠난 단원 주급 뺀 값) · debtAfter: 빚 (capAfter − after) · bankrupt: 빚 > 한도.
    //   정산 날의 사기 이탈(난수)은 셀 수 없다 — 한도만 낮춘다 (「지금 기준 추정」)
    const capOwedSet = new Set(), leftSet = new Set();
    const ruin = () => {
      f.capAfter = s.mercs.reduce((a, m) => a + (!this.isCaptain(m) ? 0 : capOwedSet.has(m) ? this.wage(m) + (m.owed || 0) : reBack.has(m) ? m.owed : 0), 0);
      const leftWage = [...leftSet].reduce((a, m) => a + this.wage(m), 0);
      f.lineAfter = s.resolve === 'battle' ? Math.max(300, Stats.KN.DEBT_WEEKS * (wages - leftWage)) : 300;
      f.debtAfter = f.capAfter - f.after;
      f.bankrupt = f.debtAfter > f.lineAfter;
      return f;
    };
    if (gold >= pay) { f.deduct = staffPaid + pay; f.after = gold0 - f.deduct; return ruin(); }
    f.short = true;
    let owed = pay;
    dueCos.filter((c) => !c.missionId).forEach((c) => { if (gold >= owed) return; owed -= c.upkeep; f.extLeave.push(c.name); });
    const grace = s.resolve === 'battle' && payDay <= (s.graceUntil || 0);
    const sorted = s.mercs.filter((m) => m.status !== 'quest' && !this.isCaptain(m)).sort((a, b) => this.wage(b) - this.wage(a));
    while (gold < owed && sorted.length) {
      const m = sorted.shift();
      owed -= this.wage(m) + (m.owed || 0);
      (grace ? f.defer : f.mercLeave).push(m.name);
      if (!grace) leftSet.add(m);
    }
    const caps = s.mercs.filter((m) => this.isCaptain(m)).sort((a, b) => this.wage(b) - this.wage(a));
    while (gold < owed && caps.length) { const m = caps.shift(); owed -= this.wage(m) + (reBack.has(m) ? 0 : m.owed || 0); f.capOwed.push(m.name); capOwedSet.add(m); }
    if (grace && owed > Math.max(0, gold)) {
      const away = s.mercs.filter((m) => m.status === 'quest' && !this.isCaptain(m)).sort((a, b) => this.wage(b) - this.wage(a));
      while (owed > Math.max(0, gold) && away.length) { const m = away.shift(); owed -= this.wage(m) + (m.owed || 0); f.defer.push(m.name); }
    }
    f.deduct = staffPaid + owed;
    f.after = gold0 - f.deduct;
    return ruin();
  },
  nextPaydayDay() { return this.state.day + this.daysToPayday(); },
  // 다음 정산이 전투 모드의 유예 주간 안에 있고 그게 지금 뜻이 있을 때(미룬 급료가 있거나 다음 정산에 돈이 모자람) 유예 주간의 마지막 날, 아니면 0 (상단 막대 표시).
  // 유예는 정산 날에만 작용한다 — 유예 안의 마지막 정산이 지나면 보호는 끝났으므로 보이지 않는다 (그때 남은 미룬 급료는 backPayShown)
  graceShown() {
    const s = this.state;
    if (s.resolve !== 'battle' || this.nextPaydayDay() > (s.graceUntil || 0)) return 0;
    // 대장의 미룬 주급은 모자라면 먼저 다시 미루므로 (capBackDefer) 단원이 떠나느냐에는 들지 않는다 — 단원 몫만 본다 (COST 재검)
    return this.memberBackPay() > 0 || s.gold < this.memberPaydayTotal() - this.capBackPay() ? s.graceUntil : 0;
  },
  // 단원의 미룬 급료가 남았는데 다음 정산이 유예 주간 밖일 때 그 금액 (상단 막대: 그 정산에 못 내면 단원이 떠난다), 아니면 0.
  // 대장의 미룬 주급은 넣지 않는다 — 대장은 떠나지 않으므로 따로 (capBackPay, js/ui.js 「대장 미룬 주급」)
  backPayShown() {
    const s = this.state;
    if (s.resolve !== 'battle' || this.graceShown()) return 0;
    return this.memberBackPay();
  },

  // ───────── 귀환까지 넘기기 (주인 결정 7: 한 부대 길드는 60~120일의 절반 넘게 귀환만 기다린다, Q16) ─────────
  // 돌아올 임무가 있고 보낼 용병단이 없거나, 직속이 전부 출격했을 때. 날짜 넘기기를 반복할 뿐 판정은 같다 (봇은 쓰지 않는다)
  // (집에 있어도 보낼 단원이 없는 용병단 — 모두 부상이거나 빈 용병단 — 은 보낼 수 없는 쪽으로 센다. 안내 문구는 allAway() 로 둘을 가른다)
  waitingForReturn() {
    const s = this.state;
    if (s.over || !s.missions.length) return false;
    return this.waitingForOwnReturn() || !s.companies.some((c) => !c.missionId && (c.own ? this.availableMembers(c).length > 0 : true));
  },
  // 직속이 전부 출격 중이면 대기 중인 외부단이 있어도 직속 귀환을 기다릴 수 있다.
  waitingForOwnReturn() {
    const s = this.state, own = this.ownCompanies();
    return !s.over && s.missions.length > 0 && own.length > 0 && own.every((c) => !!c.missionId)
      && this.extCompanies().some((c) => !c.missionId);
  },
  allAway() { return this.state.companies.every((c) => !!c.missionId); },
  // 날을 넘기다가 보고서·알림이 쌓이거나(귀환 포함), 정산일이거나, 새 특별 의뢰가 오르거나, 보낼 용병단이 생기면 멈춘다. -> 넘긴 날수
  skipToReturn(maxDays = 30) {
    const s = this.state;
    const specials = () => new Set(s.contracts.filter((c) => c.story || c.capStory || c.boss || c.campaign).map((c) => c.id));
    let n = 0;
    while (n < maxDays && this.waitingForReturn()) {
      if(this.yearTurns&&this.seasonIndex()===3&&this.supplyLines().some(l=>!l.paid)){
        this.toast('미보급 전선이 있어 겨울에 멈췄습니다. 의뢰 탭을 확인하세요.');
        break;
      }
      const seen = specials();
      this.nextDay();
      n++;
      if (this.dayBroken) break;   // Q115: 하루가 도중에 멈췄다 (저장하지 않음)
      if (s.over || s.pendingReports.length || s.reportSlot || (this.yearTurns ? s.season===0 : s.day % 7 === 1)) break;
      if ([...specials()].some((id) => !seen.has(id))) break;
    }
    return n;
  },
  daysToPayday() { if (this.yearTurns) return 1; const d = (8 - (this.state.day % 7)) % 7; return d === 0 ? 7 : d; },

  toast(msg) { if (typeof UI !== 'undefined') UI.toast(msg); },
};
