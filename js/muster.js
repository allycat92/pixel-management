// 출격 편성 동결: 파견하는 순간의 전투 입력(아군 능력치·지형·지원 부대·적 편성·시드)을 한 덩어리(spec)로 굳힌다.
// 예상(forecast)·판정(judge)·전투(Battle.run)가 모두 이 spec 하나만 읽는다. 여기서는 Math.random 을 쓰지 않고 상태도 바꾸지 않는다.
// 지금은 '그림자' 단계: 의뢰 결과는 여전히 판정(성공 확률)이 정하고, 능력치 전투는 귀환 때 한 번 돌려 report.shadow 에 적기만 한다.
// 설계: docs/plans/battle_stats/design.md 5장, 만든 것: stage01_notes.md
// 3단계: Game.RESOLVE === 'battle' 이면 굳힌 편성의 전투가 결과를 정한다 (battleResolve). 브라우저의 새 게임 기본(11-27). 'roll' 은 예전 판정 — stage3_notes.md
'use strict';

// 이름, 고정 전투 교범, 고유 특기, 이명, 특기 주기 배율. 앞 여섯은 장수, 뒤 둘은 수도 대장군.
const GENERAL_ROLL = {
  crown: [
    ['레오릭','crusader','금사자 돌격','왕실 창기대장',0.885], ['아델린','arbalest','왕관의 일제사격','왕비의 사수',1.105],
    ['마티아스','runesmith','백성벽의 맹세','서문 파수장',1.065], ['로웨나','lightbearer','여왕의 자비','빈민가의 성녀',0.925],
    ['에드릭','archmagus','왕도 유성우','별탑 원장',1.135], ['실베르','demonhunter','은십자 축복','은빛 사제',0.865],
    ['갈라하르','dragonslayer','왕검 단두','용의 맹약자',1.085], ['이솔데','windhunter','황금 매의 연사','황금 매',0.905]
  ],
  north: [
    ['베른하르트','runesmith','빙벽 진형','동문 수비대장',0.888], ['프리다','beastmaster','설원 늑대몰이','설원의 사냥꾼',1.108],
    ['엘가르','crusader','흑록 돌격','흑록 기사',1.068], ['로잘린','archmagus','동짓밤의 별똥비','겨울 별지기',0.928],
    ['울리히','arbalest','공작의 쇠비','산성의 눈',1.138], ['미레나','censer','보랏빛 안개','안개 백작',0.868],
    ['볼프람','titan','동토 분쇄','동토의 망치',1.088], ['카타리나','shadowqueen','극야의 검무','긴 밤의 주인',0.908]
  ],
  cities: [
    ['피에로','arbalest','도선교 십자사격','수문관',0.891], ['벨리사','censer','수은 연무','수은상',1.111],
    ['루치오','purifier','유리 가마','유리 장인',1.071], ['테레사','lightbearer','시민 구호령','구호원장',0.931],
    ['막시모','runesmith','금고 봉쇄','금고지기',1.141], ['니콜로','elfwarden','시계탑 저격','종탑 저격수',0.871],
    ['도리아','shadowqueen','가면극의 피날레','천의 얼굴',1.091], ['파비안','windhunter','은화 소나기','은화 공작',0.911]
  ],
  church: [
    ['라파엘','lightbearer','일곱 종의 은총','새벽 종지기',0.894], ['클레아','purifier','단죄의 화관','심판관',1.114],
    ['바실리','crusader','성묘 탈환','성묘 기사',1.074], ['베로니카','arbalest','순교자의 화살비','순례길 수호자',0.934],
    ['라자르','demonhunter','속죄 기도','고해 사제',1.144], ['엘리안','censer','장례의 향','장례사',0.874],
    ['세베린','dragonslayer','이단 처형','백의 참수인',1.094], ['아그네스','titan','대성당의 종격','대종의 목소리',0.914]
  ],
  elves: [
    ['아란델','elfwarden','월계수의 추적','월계수 순찰자',0.897], ['리오라','rootkeeper','찔레 왕좌','찔레 공녀',1.117],
    ['세린델','beastmaster','순록의 행진','순록의 벗',1.077], ['나이아','lightbearer','샘물의 축복','샘지기',0.937],
    ['페일린','archmagus','반딧불 별무리','별빛 직조사',1.147], ['타르웬','censer','수면 꽃가루','잠의 정원사',0.877],
    ['아에린','windhunter','은숲의 장대비','은숲의 바람',1.097], ['실라스','shadowqueen','초승달의 춤','그믐의 칼',0.917]
  ],
  clans: [
    ['크루간','beastmaster','붉은 송곳니','붉은 이빨',0.900], ['타샤','rootkeeper','들장미 덫','가시술사',1.120],
    ['우르크','runesmith','가죽북 울림','전쟁 북지기',1.080], ['마카','purifier','들불의 제전','초원 불지기',0.940],
    ['라툼','crusader','멧돼지 돌진','강철 어금니',1.150], ['오르사','arbalest','뼈화살 세례','뼈깃 사수',0.880],
    ['브로칸','titan','산맥 쪼개기','산을 가른 자',1.100], ['샤이라','dragonslayer','거수 목따기','거수 사냥꾼',0.920]
  ],
  jarls: [
    ['하콘','runesmith','방패벽 결속','방패 형제장',0.903], ['시그네','beastmaster','흰곰의 행군','백곰의 딸',1.123],
    ['비요른','crusader','쇄빙선 돌격','쇄빙선장',1.083], ['루나르','archmagus','북극성 낙하','밤하늘 길잡이',0.943],
    ['아스트리','demonhunter','오로라의 숨','극광의 사제',1.153], ['스텐','arbalest','작살 소나기','포경 대장',0.883],
    ['할바르','titan','빙하 붕괴','빙해의 왕손',1.103], ['에이라','windhunter','눈보라 연사','겨울바람',0.923]
  ],
  marsh: [
    ['네사','censer','늪독 안개','독초 수집가',0.906], ['로건','rootkeeper','검은 갈대 감옥','갈대늪 파수꾼',1.126],
    ['에녹','beastmaster','악어떼 습격','악어지기',1.086], ['모린','purifier','도깨비불 윤무','늪불지기',0.946],
    ['칼릭','elfwarden','갈대밭 매복','물새 사냥꾼',1.156], ['비비안','lightbearer','연꽃의 이슬','연못의 치유사',0.886],
    ['마브','shadowqueen','물그림자 칼춤','두 번째 그림자',1.106], ['그렌','dragonslayer','수룡 도살','수룡의 원수',0.926]
  ],
  corsairs: [
    ['로코','arbalest','좌현 포격','포술장',0.909], ['카밀라','purifier','화약고 폭파','화약 배합사',1.129],
    ['델마르','crusader','갑판 강습','접현 대장',1.089], ['네리사','censer','먹물 연막','검은 물결',0.949],
    ['바르토','runesmith','닻 내리기','쇠닻 갑판장',1.159], ['산티아','archmagus','등대의 낙성','등대 약탈자',0.889],
    ['카시안','windhunter','무역풍 난사','계절풍의 기수',1.109], ['마르셀라','shadowqueen','붉은 파도 검무','핏빛 선장',0.929]
  ],
  khan: [
    ['바투','beastmaster','초원의 이리떼','회색 늑대',0.912], ['사란','elfwarden','매사냥','매지기',1.132],
    ['테무르','crusader','철기 돌파','철기 선봉장',1.092], ['알탄','arbalest','반월 궁진','반월 궁사',0.952],
    ['보르테','lightbearer','푸른 하늘의 숨','푸른 하늘의 무녀',1.162], ['쿠빌','purifier','초원 방화','들불 기수',0.892],
    ['나란','windhunter','천리 질사','천리의 눈',1.112], ['오고타','dragonslayer','칸의 참수도','황금 천막의 칼',0.932]
  ],
  cult_ember: [
    ['칼데르','purifier','분화구','용광로지기',0.915], ['신드라','archmagus','화산탄 낙하','불비의 예언자',1.135],
    ['아슈','censer','잿가루 장막','재의 순례자',1.095], ['로크','crusader','불씨 돌진','잿빛 선봉장',0.955],
    ['밀라','arbalest','유황 화살비','유황 광부',1.165], ['세탄','runesmith','숯불 방진','숯불 대장장이',0.895],
    ['바르칸','titan','용암 균열','화산의 심장',1.115], ['이그라','dragonslayer','불길의 낫','불의 수확자',0.935]
  ],
  cult_blackoath: [
    ['오르벤','censer','침묵의 연기','검은 향지기',0.918], ['리세트','rootkeeper','맹약의 사슬','서약의 간수',1.138],
    ['제르','demonhunter','핏빛 세례','피의 세례자',1.098], ['모르텐','beastmaster','검은 사냥개','장송의 사냥꾼',0.958],
    ['에스라','archmagus','타락한 성좌','별을 지운 자',1.168], ['사일','elfwarden','서약자의 표적','침묵의 추적자',0.898],
    ['녹티아','shadowqueen','열세 번째 밤','밤의 서약자',1.118], ['카론','windhunter','망각의 화살비','망각의 인도자',0.938]
  ]
};


// 결과를 정하는 방식: 'roll' (기본, 오늘의 성공 확률 판정) | 'battle' (출격 때 굳힌 편성의 능력치 전투).
// 저장에 남는다(state.resolve, 없으면 'roll'). 브라우저의 새 게임은 Game.newGame('battle') 로 시작한다(js/main.js·ui.js newGameNow, 주소 ?resolve=roll 이면 'roll').
// 인자 없는 Game.newGame() 은 'roll' 그대로 — 봇·시뮬레이터(tools/sim)의 회귀 기준(md5)을 지키려는 것이다.
Object.defineProperty(Game, 'RESOLVE', {
  configurable: true,
  get() { return this.state && this.state.resolve === 'battle' ? 'battle' : 'roll'; },
  set(v) { this.setResolve(v); },
});

// 세계 2 명소 원군 부대의 능력치 배율 (주인 세력 병사보다 조금 강하다)
const LM_REINF_K = 1.15;
// 세계 2 봉인의 속삭임 편승: 길드 편에서 싸우는 영웅의 능력치 배율 (적일 때의 의뢰 배율 대신. 등급은 같다 — 우두머리 보스, 부장 큰 괴물)
const TB_ALLY_K = 0.75;

// 전투 패시브의 자기 능력치 곱 (self.atk / def / hp, 설계안 §2.2 「정적」)을 굳힌 능력치에 굽는다 — 예상(forecast)도 이 값을 본다. 전투(js/battle.js)는 다시 곱하지 않는다
function passiveStats(u) {
  const v = mergePassives(u.p);
  if (!v || !u.st) return;
  const s = v.self;
  if (s.hp !== 1 || s.atk !== 1 || s.def !== 1) u.st = { hp: Math.round(u.st.hp * s.hp), atk: +(u.st.atk * s.atk).toFixed(1), def: +(u.st.def * s.def).toFixed(1) };
}

Object.assign(Game, {
  // 귀환 때 능력치 전투를 그림자로 돌릴지 (저장하지 않는다). 브라우저에서는 끈다 — 아무도 보지 않는 기록 때문에 하루 넘기기가 휴대폰에서
  // 0.5초까지 늘었다(0~1단계 검증). 측정 도구(tools/sim/shadow.js, bot.js 의 SIM_SHADOW=1)만 켠다. 편성 굳히기(muster)는 늘 한다.
  shadowBattle: typeof window === 'undefined',
  // 출격 중인 단원의 장비 잠금 (Game.equip / unequip). 봇(tools/sim/bot.js)만 끈다: 옛 봇은 출격 중인 단원에게도 장비를 갈아 끼우므로,
  // 그 판을 그대로 재현해야 하는 회귀 기준(md5)을 전투가 결과를 정하는 단계까지 지키려는 것이다.
  equipGuard: true,

  // 이 세션에서 battleResolve 가 돌린 report.battle (저장하지 않는다. 다시 불러온 보고서는 재생 전에 한 번 다시 돌려 해시를 맞춰 본다)
  judgedHere: typeof WeakSet !== 'undefined' ? new WeakSet() : { add() {}, has() { return false; } },

  battleMode() { return !!(this.state && this.state.resolve === 'battle'); },
  // 전투 모드를 켜거나 끈다. 켤 때 저장마다 하나인 비밀 소금(salt)을 정한다 — 의뢰가 생길 때 전투 시드에 굳혀 넣는다 (예측할 수 없고, 날마다 바뀌지 않는다)
  setResolve(mode) {
    const s = this.state;
    if (!s) return;
    if (mode === 'battle') {
      s.resolve = 'battle';
      if (!s.salt) s.salt = 1 + Math.floor(Math.random() * 0x7ffffffe);
    } else delete s.resolve;
  },
  // 의뢰의 전투 소금: 만들 때 굳힌 c.bseed (없으면 저장의 소금) × 의뢰 번호. 다시 올라온 의뢰(번호가 새것)는 다른 전투가 된다
  contractSalt(c) {
    if (c.operation?.stage === 'assault') c = c.operation.base;
    return Stats.mix(c.bseed || (this.state && this.state.salt) || 1, c.id); },
  // 특별한 전투: 보스, 최종 결전, 특별 용병·대장 이야기의 마지막 장. 일반 전투보다 전사 위험이 높다.
  specialBattle(c) {
    if (c.boss || c.final || c.ruin?.guardian) return true;
    if (c.story && HEROES[c.story.hero]) return c.story.ch >= this.heroChapters(c.story.hero).length - 1;   // 3장 판의 마리솔·오스윈은 3장이 마지막 장
    if (c.capStory && CAPTAINS[c.capStory.key]) return c.capStory.ch >= CAPTAINS[c.capStory.key].chapters.length - 1;
    return false;
  },

  // 편성 규칙은 옛 전투의 plan() (js/battle.js) 과 같다: 양쪽 최대 3부대, 부대마다 3~5명 (5인 용병대 P1: 적 무리·지원·외부 용병단은 4~5명).
  // 다른 점: 적·지원 부대·아군 외형이 저마다 따로 난수를 쓴다 — 누구를 보내든 적 편성은 같다 (다시 굴릴 수 없다).
  // day: 전투 시드에 섞는 날 (기본 오늘. 옛 저장의 출격은 출발한 날)
  // missionId: 실제 출격에서만 주는 번호. 의뢰판 예상에는 배신을 아직 드러내지 않는다.
  muster(c, units, day, missionId) {
    const s = this.state;
    const MAX_GROUPS = 3, GROUP_MIN = 3, GROUP_MAX = 5;
    const OWN_MAX = c.endgame ? this.dispatchSlots(c) : c.kings ? KINGS_SLOTS : MAX_GROUPS;   // 최종 결전 4부대 (paceRule 4, c.kings): 아군만 4 — 적은 3 그대로
    const { own, ext, allMembers } = this.unitParts(units);
    // 전투 모드: 적 편성과 전투 시드가 저장의 소금에서 나온다 (의뢰 번호만으로는 예측할 수 없고, 날짜를 섞지 않아 하루가 지나도 같다)
    const bm = this.battleMode(), salt = bm ? this.contractSalt(c) : 0;
    const sc = Stats.scale(c, this.effectiveReq(c), bm, this.starTab());
    const site=this.armyProfile(c);
    if(c.endgame){sc.lv=60;sc.k=1;}
    else if(c.raidSize) sc.lv=c.raidSize===50?21:11;
    if(site) {
      sc.lv=site.regular;
      sc.k=0.83*this.effectiveReq(c)/c.req;
      sc.site=site;
    }
    const foeSeed = bm ? Stats.mix(salt, 0xf0e) : c.foe || c.id * 7919 + 17;   // 의뢰마다 하나
    const rInt = (r, a, b) => a + Math.floor(r() * (b - a + 1));
    const rPick = (r, arr) => arr[Math.floor(r() * arr.length)];
    const looksFor = (r, color, n) => Array.from({ length: n }, () => {
      const cls = rPick(r, Object.keys(CLASSES));
      return { cls, skin: rPick(r, SKIN_TONES), hair: rPick(r, HAIR_COLORS), longHair: r() < 0.3, tint: { outfit: color, accent: '#d9a441' } };
    });
    const groups = [];

    // 아군: 파견된 용병단 (직속 → 외부, 최대 3개). 능력치는 지금(출격 피로가 붙기 전)의 값으로 굳힌다.
    const aid = allMembers.length ? Stats.aidOf(this.partyMods(allMembers).success) : 1;
    own.forEach((o) => {
      if (groups.length >= OWN_MAX || !o.ms.length) return;
      // 대장 → 부관 → 레벨 순 (진형의 첫 자리는 대장, js/battle.js setup)
      const rank = (m) => (this.isCaptain(m) ? 2 : this.isAide(m, o.c) ? 1 : 0);
      const ms = [...o.ms].sort((a, b) => rank(b) - rank(a) || b.level - a.level);
      const us = ms.slice(0, GROUP_MAX).map((m) => {
        const sh = Stats.sheet(m, { type: c.type, party: o.ms, company: o.c, members: o.ms, contract: c, aid });
        const kit = this.kitOf(m, o.c);
        const u = { id: m.id, named: m.name, look: m.look, cls: m.cls, job: m.legacy || m.master || m.adv || m.hcls || m.cap || m.cls, trait: m.trait, level: m.level,
          leader: this.isCaptain(m), unique: this.isCaptain(m) || !!m.hcls, sk: kit.sk,
          art: m.cap ? `portrait/captain/${m.cap}` : m.hero ? `portrait/hero/${m.hero}` : null, capKey: m.cap || null, heroKey: m.hero || null,
          st: { hp: sh.hp, atk: sh.atk, def: sh.def }, mul: sh.mul };
        if (bm && this.yearTurns) {
          this.chapterUnit(m,u,c);
          const { chance, style } = this.tacticsOf(m);
          // 수용도 값이 없는 구 편성은 기존 판단 규칙으로 재생한다.
          const order = this.orderAcceptance(m, o.c);
          const coordination=own.length>1?this.directorBoost('command',5):0;
          u.tactics = { chance, style, drill: 2, accept: order?Math.min(100,order.chance+coordination):0 };
          if(c.invasion&&this.directorHas('shield'))u.st.def=Math.round(u.st.def*1.05);
          if(o.directive && o.directive!=='auto' && (Object.hasOwn(this.fieldOrders,o.directive) || (c.raidSize && Object.hasOwn(this.raidOrders,o.directive)))) u.tactics.directive=o.directive;
          this.eraUnit(m,u);
          for(const it of Object.values(m.equip||{}))if(it?.rune)
            (u.runes??={})[it.rune]=this.runeScale(it);
          if(m.exile && !u.leader && !kit.aide){
            const f=m.exile.slice(0,-2),g=this.generals(f).find(v=>v.id===m.exile);
            if(g){u.sk=g.acts;u.generalKit=g.key;}
          }
        }
        if (kit.aide) u.aide = kit.kit ? 1 : 2;   // 부관 칸: 1 부관 키트, 2 대리 부관 (기호 보기 표시 — 전투 계산은 sk 만 본다)
        if (kit.p && kit.p.length) { u.p = kit.p; passiveStats(u); }   // 전투 패시브 (P2): 자기 능력치 곱(self)은 여기서 st 에 굽는다
        if (kit.ult) u.ult = kit.ult;   // 궁극기 (P3): { key, pow } — 엔진이 CAPTAIN_ULT[key] 를 읽는다
        return u;
      });
      // 출격 인원이 셋이 안 되면 수습 용병이 머릿수를 채운다: 그 용병단에서 가장 낮은 단원의 레벨 (집에 두고 온 단원 포함)
      // 전투 모드: 대장은 빼고 실제 대원의 레벨만 본다 — 대장 혼자인 용병단에 대장 레벨의 수습이 붙지 않게 (대원이 없으면 1레벨)
      const kin = bm ? this.members(o.c).concat(o.ms).filter((m) => !this.isCaptain(m)) : this.members(o.c).concat(o.ms);
      const lowest = kin.length ? Math.max(1, Math.min(...kin.map((m) => m.level))) : 1;
      const r = Stats.rng(Stats.mix(foeSeed, 0xa11, o.c.id));
      looksFor(r, o.c.color, Math.max(0, GROUP_MIN - us.length)).forEach((lk) => us.push({ look: lk, cls: lk.cls, recruit: true, st: Stats.generic(lk.cls, lowest, 'minion', Stats.KN.TRAINEE_K) }));
      groups.push({ side: 0, kind: 'own', companyId: o.c.id, name: o.c.name, color: o.c.color, player: true, cohesion: o.c.cohesion, units: us });
    });
    ext.forEach((e) => {
      if (groups.length >= OWN_MAX) return;
      const k = ((e.specialty === c.type || (e.specialty === 'defense' && c.type === 'warDefense')) ? 1.2 : 1) * (0.9 + e.loyalty * 0.002) * Stats.KN.EXT_K;
      const n = clamp(e.size || GROUP_MIN, GROUP_MIN, GROUP_MAX);
      const r = Stats.rng(Stats.mix(foeSeed, 0xa11, e.id));
      const cap = e.captain.look;
      const us = [{ look: cap, cls: cap.cls, leader: true, st: Stats.generic(cap.cls, e.level, 'leader', k) }];
      looksFor(r, e.color, n - 1).forEach((lk) => us.push({ look: lk, cls: lk.cls, st: Stats.generic(lk.cls, e.level, 'minion', k) }));
      // 외부 용병단도 같은 직업 단계 패시브 (P2, 설계안 §7 「적 쪽」 — 값어치 = 가격). 갈래는 용병단 번호와 자리로 (난수 없음)
      us.forEach((u, j) => { const ps = extPassives(u.cls, e.level, e.id, j); if (ps) { u.p = ps; passiveStats(u); } });
      groups.push({ side: 0, kind: 'ext', companyId: e.id, name: e.name, color: e.color, player: true, ext: true, level: e.level, units: us });
    });

    // 최종 결전 사천왕 (전투 모드): 지원 부대·속삭임 편승 없이 각개 전투 넷 + 토벌전 (kingsSpec)
    if (bm && c.kings && typeof KINGS !== 'undefined') {
      if (this.yearTurns && s.ledger) this.guildFormation(c,groups);
      if(this.yearTurns)this.prepareField(c,{groups,terrain:PROVINCES[c.province]?.terrain},units);
      return this.kingsSpec(c, groups, sc, salt, missionId);
    }

    // 아군 지원 부대: 의뢰주 세력의 병사들 (진영 부대 수를 적과 맞춘다). 부대마다 제 시드를 쓴다.
    const groupsN = Math.min(MAX_GROUPS, c.campaign || c.final || c.boss || c.level >= 5 ? 3 : 2);
    const ally = FACTIONS[c.issuer] && !FACTIONS[c.issuer].neutral ? c.issuer : null;
    const oathCapital = c.cultQuest === 'oathCapital' && c.issuer === s.oath?.calamity && c.target === s.oath?.leader;
    const oathSupport = c.cultQuest === 'oath' || oathCapital;
    const fill = Math.max(0, groupsN - groups.length);
    // 세계 2 명소의 원군 (답 30, js/faction.js lmReinforce): 의뢰주가 같은 지역에 쥔 명소의 부대가 첫 지원 부대 자리에 선다 —
    // 그 부대의 앞 count 명은 우두머리 등급, 부대 전체 LM_REINF_K 배
    const rf = !c.endgame && this.lmReinforce ? this.lmReinforce(c) : null;
    for (let i = 0; i < fill; i++) {
      const f = ally || 'locals';
      const r = Stats.rng(Stats.mix(foeSeed, 0x5a9, i));
      const n = rInt(r, GROUP_MIN + 1, GROUP_MAX), base = rInt(r, 0, 99);   // 지원 부대 4~5명
      const lr = i === 0 && ally && rf && rf.ally && rf.ally.f === ally ? rf.ally : null;
      const k = (site ? 0.83 : Stats.KN.SUPPORT_K) * (ally ? 1 : Stats.KN.VILLAGER_K) * (lr ? LM_REINF_K : 1);
      const us = Array.from({ length: n }, (_, j) => {
        if (oathSupport) {
          const mon = FACTIONS[f].monsters[(base + j) % FACTIONS[f].monsters.length];
          const def = ENEMIES[mon] || {}, arch = def.arch || 'grunt', rank = j === 0 ? 'leader' : 'minion';
          const u = { mon, arch, rank, scale: def.big ? 2 : 1, bigMon: !!def.big, st: Stats.enemy(arch, sc.lv, rank, k) };
          if (bm) u.sk = Stats.monsterSkills(u);
          return u;
        }
        const lk = factionSoldierLook(f, base + j);
        return { look: lk, cls: lk.cls, st: Stats.generic(lk.cls, site?.defender===0?site.core:sc.lv, j === 0 || (lr && j < lr.count) ? 'leader' : 'minion', k) };
      });
      const g = { side: 0, kind: 'support', name: oathSupport ? `${FACTIONS[f].name} 지원군` : lr ? `${lr.unit} (${lr.name})` : ally ? `${FACTIONS[f].short} ${FACTIONS[f].unitName}` : '마을 자경단', color: FACTIONS[f].color, units: us };
      if (lr) g.landmark = lr.lm;
      groups.push(g);
    }
    // 세계 2 봉인의 속삭임 편승 (M6, 주인 결정 2026-12-02 6, js/faction.js tbAllyOf): 강화된 세력이 낸 전쟁·결전 의뢰에는 그 세력의 영웅이
    // 아군 지원 부대(명소의 원군이 아닌 것)의 우두머리 자리에 선다. 그런 부대가 없으면 영웅이 그 세력 병사 셋과 따로 한 부대를 이루되 (5인 용병대 P1: 둘 → 셋), 진영당 최대
    // MAX_GROUPS 부대를 넘지 않는다 — 보낸 용병단·명소의 원군이 자리를 다 채웠으면 이번 전투에는 나서지 않는다 (카드: 「지원 부대 자리가 남으면」).
    // 명소의 원군(답 30)은 그대로 둔다. 난수를 쓰지 않는다. 굴림 모드의 재생(js/battle.js tbHeroPlan)도 같은 규칙
    const allyHero = this.tbAllyOf ? this.tbAllyOf(c) : null;
    if (allyHero && FACTIONS[c.issuer]) {
      const F = FACTIONS[c.issuer];
      let g = groups.find((x) => x.kind === 'support' && !x.landmark);
      if (!g && groups.filter((x) => x.side === 0).length < MAX_GROUPS) {
        g = { side: 0, kind: 'support', name: '', color: F.color, units: [null, ...[1, 2, 3].map((j) => {
          const lk = factionSoldierLook(c.issuer, c.id + j);
          return { look: lk, cls: lk.cls, st: Stats.generic(lk.cls, sc.lv, 'minion', Stats.KN.SUPPORT_K) };
        })] };
        groups.push(g);
      }
      if (g) {
        g.units[0] = this.tbHeroUnit(allyHero, sc, bm, true);
        g.name = `${allyHero.name}의 부대 (${F.short})`;
        g.tbHero = 'ally';
      }
    }

    // 적군: 2~3개 부대, 부대마다 우두머리 + 3~4 (보스는 + 3~4, ★6 이상 꽉 찬 부대가 더 잦다). 의뢰에만 달린 난수 — 보낸 용병단과 무관하다.
    const r = Stats.rng(foeSeed);
    const extra = c.level >= 6 || c.danger >= 4 ? 1 : 0;   // 높은 난이도일수록 꽉 찬 부대가 나온다
    if (c.enemy) {
      const def = ENEMIES[c.enemy] || {};
      const cal = FACTIONS[c.target] && FACTIONS[c.target].calamity ? c.target : null;
      const pool = (cal ? FACTIONS[cal].monsters : TERRAIN[PROVINCES[c.province].terrain].enemies).filter((n) => ENEMIES[n] && !ENEMIES[n].boss);
      const small = pool.filter((n) => !ENEMIES[n].big);
      const minion = () => (def.big ? rPick(r, small.length ? small : pool) : (r() < 0.75 ? c.enemy : rPick(r, small.length ? small : [c.enemy])));
      const mon = (name, lead) => {
        const d = ENEMIES[name] || {}, boss = lead && !!d.boss, big = lead || !!d.big;
        const arch = d.arch || 'grunt', rank = boss ? 'boss' : big ? 'big' : 'minion';
        const u = { mon: name, arch, rank, scale: boss ? 3 : big ? 2 : 1, boss, bigMon: big, st: Stats.enemy(arch, sc.lv, rank, sc.k) };
        if (bm) u.sk = Stats.monsterSkills(u);   // 전투 모드: 공격 방식은 틀이 정한다 (주술만 원거리). 예상(forecast)도 이 스킬을 읽는다
        return u;
      };
      if(c.raidSize) {
        const grand=c.raidSize===50;
        const beast=mon(c.enemy,true);
        Object.assign(beast,{boss:true,bigMon:true,rank:'boss',scale:grand?5:4,raidSize:c.raidSize,raidRoles:1});
        const stats=Stats.enemy(beast.arch,sc.lv,'boss',sc.k);
        const pattern=c.endgame?this.finalPattern(c):this.raidPatterns[c.enemy];
        if(c.endgame)beast.named=pattern.name;
        // Most support damage bypasses parts. Keep exposed weak points viable
        // on support-heavy encounters and reinforce the two frequent auto-breaks.
        beast.fracturePct=({'황야의 송곳니':26,'모래잠복자 카르둠':21,'천둥발굽 베헤모스':23,
          '검은 늪의 히드라':23,'빙관의 거신':22,'심해군주 네레이':23.5,'심연아귀 루멘':28,
          '잿불룡 발카르':27,'흉몽나방 베스페라':30})[c.enemy]??(pattern.tier?29:grand?25:27);
        if(pattern.tier && !pattern.soloTactics)beast.raidRoles=2;
        if(pattern.strainBonus!=null)beast.strainBonus=pattern.strainBonus;
        if(pattern.lightningRelay)beast.lightningRelay=true;
        const power=pattern.power ?? (pattern.tier==='calamity'?1.55:pattern.tier==='ancient'?1.3:1);
        beast.st={hp:Math.round(stats.hp*this.raidHpScale(c.raidSize)*(pattern.hp||1)),atk:+(stats.atk*(grand?1.7:1.45)*power).toFixed(1),def:stats.def};
        const [basic,special]=Stats.monsterSkills(beast);
        beast.sk=[{...basic,aoe:grand?17:13,...(pattern.pressure?{pressure:true}:{})},
          {...special,...pattern.skill,edge:pattern.blast?0.65:1,
          aoe:Math.round((grand?42:34)*(pattern.radius||1)),cd:grand?4:5}];
        // Ordinary grand hunts punish different mistakes once the boss enrages.
        if(grand&&!pattern.tier){
          const attack=beast.sk[1];
          beast.response=pattern.pressure?'rotate':pattern.blast?'scatter':'screen';
          if(beast.response==='rotate')attack.relief=.025;
          if(beast.response==='scatter')attack.evade=.035;
          if(beast.response==='screen')Object.assign(attack,{block:.032,snipe:true});
        }
        const phases=pattern.phases||this.raidPhases[c.enemy];
        if(phases)beast.raidPhases=phases.map(({skill,blast},i)=>({
          ...special,stun:0,...skill,edge:skill.edge??(blast?0.65:1),cd:beast.sk[1].cd*0.75**(i+1)
        }));
        groups.push({side:1,kind:'foe',name:beast.named||c.enemy,color:'#7a2430',units:[beast]});
      }
      for (let i = 0; !c.raidSize && i < groupsN; i++) {
        const lead = i === 0 ? c.enemy : (def.boss ? rPick(r, pool) : c.enemy);
        const ldef = ENEMIES[lead] || {};
        const us = [mon(lead, true)];
        const n = ldef.boss ? rInt(r, 3, 4) : Math.min(GROUP_MAX - 1, rInt(r, GROUP_MIN, GROUP_MAX - 1) + extra);
        for (let j = 0; j < n; j++) us.push(mon(minion(), false));
        const wave=c.invasion?.escalation||0;
        if(wave>=2&&i===0){
          const elites=pool.filter(name=>ENEMIES[name].big);
          const elite=mon(elites.length?rPick(r,elites):lead,true);
          if(us.length<GROUP_MAX)us.push(elite);else us[us.length-1]=elite;
        }
        groups.push({ side: 1, kind: 'foe', name: ldef.boss ? lead : `${lead} 무리`, color: cal ? FACTIONS[cal].color : '#7a2430', units: us });
      }
      // 세계 2: 재앙이 쥔 명소의 원군 자리는 재앙의 괴물이 된다 (답 31). 적 부대가 꽉 찼으면 마지막 부대를 그 원군으로 바꾼다. 따로 난수열을 쓴다
      const rfo = cal && rf && rf.foe && rf.foe.f === cal ? rf.foe : null;
      if (rfo) {
        const fr = Stats.rng(Stats.mix(foeSeed, 0x1a4d));
        const bigs = pool.filter((n) => ENEMIES[n].big);
        const lead = rfo.mon || rPick(fr, bigs.length ? bigs : pool);
        const us = [mon(lead, true)];
        const n = clamp(rfo.count + 3, GROUP_MIN + 1, GROUP_MAX);
        while (us.length < n) us.push(mon(rPick(fr, small.length ? small : pool), false));
        const g = { side: 1, kind: 'foe', name: `${FACTIONS[cal].unitName} 원군 (${rfo.name})`, color: FACTIONS[cal].color, units: us, landmark: rfo.lm };
        const foes = groups.filter((x) => x.side === 1);
        if (foes.length < MAX_GROUPS) groups.push(g);
        else groups[groups.lastIndexOf(foes[foes.length - 1])] = g;
      }
    } else {
      const f = c.target || c.issuer;
      for (let i = 0; i < groupsN; i++) {
        const n = c.feudId && c.mobilized!=null && i===0 ? GROUP_MIN+c.mobilized
          : 1 + Math.min(GROUP_MAX - 1, rInt(r, GROUP_MIN, GROUP_MAX - 1) + extra);   // 부대장 + 3~4
        const base = rInt(r, 0, 99);
        const us = Array.from({ length: n }, (_, j) => {
          const lk = factionSoldierLook(f, base + j), rank = j === 0 ? 'leader' : 'minion';
          return { look: lk, cls: lk.cls, rank, st: Stats.generic(lk.cls, site?.core ?? sc.lv, rank, sc.k) };
        });
        if (oathCapital && i === groupsN - 1) {
          const gate = s.heavenGate;
          const color = gate ? '#f4efd8' : '#eee5bd';
          const accent = gate ? '#f2d24b' : '#ad8531';
          const heroes = gate?.form === 'heroes' ? ['lightbearer', 'saintknight', 'demonhunter']
            .filter((key) => s.captains?.[key] && s.captains[key].status !== 'joined' && !this.capWasMember(key)).slice(0, 2) : [];
          const guard = us.map((u, j) => {
            const key = heroes[j], captain = key && CAPTAINS[key];
            const cls = captain ? CAPTAIN_CLASSES[key].style : j % 2 === 0 ? 'warrior' : 'cleric';
            const gateName = gate?.form === 'heroes' ? '영웅 연합군 지휘관' : gate?.leader;
            const named = captain ? captain.name : gate ? (j === 0 ? gateName : '천사 병사') : (j ? '성광 수호대' : '천사');
            const look = captain ? { ...captain.look, cls, cap: key }
              : { ...u.look, cls, adv: cls === 'warrior' ? 'paladin' : undefined, tint: { outfit: color, accent } };
            return { ...u, cls, named, leader: j === 0, look,
              st: Stats.generic(cls, sc.lv, u.rank, sc.k) };
          });
          const name = !gate ? '빛의 진영 · 성광 수호대' : gate.form === 'heroes' ? gate.name : `${gate.name} · ${gate.leader}`;
          groups.push({ side: 1, kind: 'foe', name, color, units: guard });
        } else groups.push({ side: 1, kind: 'foe', name: `${FACTIONS[f].short} ${FACTIONS[f].unitName} ${i + 1}대`, color: FACTIONS[f].color, units: us });
      }
    }
    // 결전 무게 (paceRule 5 판의 세력 결전, c.campaign.champ): 적 편 특수 유닛, 길드가 주도하지 못하면 아군 편에도 같은 편성 (champApply)
    if (bm && c.campaign && c.campaign.champ) this.champApply(c, groups, sc, foeSeed, GROUP_MAX);
    // 세계 2 봉인의 속삭임 (M6, js/faction.js tbHeroOf): 아직 꺾이지 않은 영웅이 적 첫 부대의 우두머리 자리에 선다 (난수를 쓰지 않는다).
    // 우두머리는 그림 자리 채움 적(ENEMIES, 보스 — tools/world/export_v2.py TB_ENEMY), 부장은 그 대장의 외형·직업 (큰 괴물 등급의 능력치)
    const hero = this.tbHeroOf ? this.tbHeroOf(c) : null;
    if (site?.vanguard && !hero) {
      const rng=Stats.rng(Stats.mix(foeSeed,0xc4a));
      const foes=groups.filter(g=>g.side===1);
      // 기존 부대장을 교체한다. 수도에서는 지휘 전력을 두 부대에 나눈다.
      const k=(site.vanguard===2?0.9:1)*this.effectiveReq(c)/c.req;
      for(let i=0;i<site.vanguard;i++)
        foes[i].units[0]=this.champUnit(c.target,i===0?3:'h',site.core,k,rng,false);
    }
    const g0 = hero && groups.find((g) => g.side === 1);
    if (g0) {
      g0.units[0] = this.tbHeroUnit(hero, sc, bm, false);
      g0.name = `${hero.name}의 부대 (${FACTIONS[c.target].short})`;   // 영웅 토벌·지휘 의뢰의 상대는 늘 강화된 세력
      g0.tbHero = 'foe';
    }
    if(c.worldJob?.kind==='regional'){
      for(const g of groups.filter(g=>g.side===1))for(const u of g.units)
        u.st={...u.st,hp:Math.round(u.st.hp*.86),atk:+(u.st.atk*.90).toFixed(2)};
    }
    if(c.worldJob?.kind==='crisis')this.crisisFormation(c,groups);
    if(c.garrison||c.invasion?.escalation){
      const stage=c.garrison||c.invasion.escalation;
      for(const g of groups.filter(g=>g.side===1))for(const u of g.units){
        u.st={...u.st,hp:Math.round(u.st.hp*(1+stage*.04)),atk:+(u.st.atk*(1+stage*.025)).toFixed(1)};
      }
    }
    if(c.ruin?.guardian) {
      for(const g of groups.filter(g=>g.side===1)) for(const u of g.units) {
        const scale=u.boss ? (c.ruin.risky ? 1.65 : 1.25) : 1.1;
        u.st={...u.st,hp:Math.round(u.st.hp*scale),atk:+(u.st.atk*Math.sqrt(scale)).toFixed(1)};
        if(u.boss) g.name='왕묘의 수호자 · '+g.name;
      }
    }
    const armySize = this.armySize(c);
    if (armySize) {
      for (const g of groups.filter(g=>g.kind==='own')) {
        const order=units.find(u=>u.companyId===g.companyId)?.deployment;
        g.deployment=['left','right','reserve'].includes(order)?order:'center';
      }
      this.musterArmies(c,groups,armySize,sc,foeSeed);
      if(c.endgame?.slot===4){
        const officers=this.finalGenerals(c);
        for(const g of groups.filter(g=>g.kind==='support')){
          for(let j=0;j<g.units.length && officers.length;j++)g.units[j]=officers.shift();
        }
      }
      groups.sort((a,b)=>a.side-b.side);
    }
    // 예상·실전·재생 모두 같은 적 편성을 쓴다. 지휘관과 이름 있는 적은 증원 저지로 사라지지 않는다.
    if (c.operation?.stage === 'assault') {
      const done = c.operation.cleared;
      for (const g of groups.filter(g => g.side === 1)) {
        if (done.includes('reserves')) {
          let removed = 0;
          for (let i = g.units.length - 1; i > 0 && removed < 1; i--) {
            const u = g.units[i];
            if (u.rank === 'minion' && !u.named && !u.leader && !u.boss) { g.units.splice(i, 1); removed++; }
          }
        }
        for (const u of g.units) {
          const st = u.st;
          u.st = { ...st, hp: Math.round(st.hp * 1.6 * (done.includes('supplies') ? 0.55 : 1)),
            atk: +(st.atk * 1.35).toFixed(1), def: +(st.def * 1.15).toFixed(1) };
        }
      }
    }
    this.musterWarElites(c, groups, foeSeed);
    // Zero persists through JSON as an untimed battle. Older orders retain their saved deadline.
    const rule = Stats.ruleOf(c);
    const spec = {
      v: 1, seed: bm ? Stats.mix(salt, 0xb7) : Stats.mix(foeSeed, day == null ? s.day : day, 0xb7), terrain: PROVINCES[c.province] ? PROVINCES[c.province].terrain : null,
      ...(armySize ? {armySize,frontVersion:1,site} : {}),
      rule, limit: rule === 'hold' ? Stats.KN.LIMIT : 0, lv: sc.lv, k: +sc.k.toFixed(3), need: c.size, heads: this.unitsHeadcount(units),
      ...(bm ? { bm: 1, kind: Stats.kindOf(c) } : {}), groups,   // 전투 모드 편성 표시 (예상 보정이 읽는다)
    };
    // 직속 외의 일반 병력도 새 출격 때만 추가 기술을 기록한다. 기존 전투 기록은 그대로 재생한다.
    for (const group of groups) group.units.forEach((u,i)=>{
      if (u.sk || u.mon || u.engine || !CLASS_SKILLS[u.cls]) return;
      const basic=CLASS_SKILLS[u.cls].b, extra=MEMBER_ACTIVE[u.cls];
      u.sk=i===0 ? [basic,GENERIC_SPECIAL[u.cls],extra] : [basic,extra];
    });
    if (this.yearTurns && bm && s.ledger) this.guildFormation(c,groups);
    const ground = this.groundPlan(c);
    if (ground) spec.ground = ground;
    if(this.yearTurns && bm){
      spec.balance=c.raidSize?4:3;
      this.prepareField(c,spec,units);
      this.setBattleHealth(spec,c);
    }
    if (armySize && groups.some(g=>g.kind==='support' && g.units.some(u=>u.engine==='ram')))
      spec.ramEscort=1;
    if(spec.ramEscort) spec.breachAdvance=1;
    return this.morPrep(bm && c.campaign && missionId != null ? this.battleBetrayalSpec(spec, c, missionId, ext, true) : spec);
  },
  // 지역 단계와 별개로 수도·성곽·도시의 실제 위치를 우선한다.
  // 지역 등급과 의뢰 난도 중 높은 쪽을 따른다. 비율의 분모는 같은 직군의 일반 병사다.
  warElitePlan(c) {
    if (!this.yearTurns || !this.battleMode() || !c.war || c.enemy || c.raidSize || c.kings || c.cultQuest ||
        !ELITE_JOBS[c.issuer] || !ELITE_JOBS[c.target]) return null;
    // 결전의 권장 난도와 별개로 파견 정예는 원래 전장의 등급을 따른다.
    const stars = (c.operation?.stage === 'assault' ? c.operation.base.level : c.level) || 1;
    const tier = Math.max(this.armyProfile(c)?.tier ?? 0, [4,6,7,9,10].filter(n=>stars>=n).length);
    return {tier, rate:[0,10,20,35,50,65][tier], master:[0,0,0,15,30,45][tier]};
  },
  musterWarElites(c, groups, seed) {
    const plan = this.warElitePlan(c);
    if (!plan?.rate) return;
    for (const side of [0,1]) {
      const f = side ? c.target : c.issuer, line = ELITE_JOBS[f];
      const pool = [];
      for (const g of groups) {
        if (g.side !== side || g.kind !== (side ? 'foe' : 'support')) continue;
        for (const u of g.units.slice(1)) {
          if (u.cls === line.cls && !u.mon && !u.engine && !u.unique && !u.named && !u.leader && !u.boss && !u.sk &&
              (!u.rank || u.rank==='minion')) pool.push(u);
        }
      }
      // 편성용 독립 난수. 소수점 확률 반올림으로 작은 부대에도 같은 기대 비율을 적용한다.
      const r = Stats.rng(Stats.mix(seed,0xe117,side));
      const n = Math.floor(pool.length * plan.rate/100 + r());
      const masters = Math.floor(n * plan.master/100 + r());
      for (let i=0; i<n; i++) {
        const j=i+Math.floor(r()*(pool.length-i));
        [pool[i],pool[j]]=[pool[j],pool[i]];
        const u=pool[i], master=i<masters ? line.master : null;
        const job=this.currentClass({cls:u.cls,adv:line.adv,master});
        u.warElite=f;
        u.job=job.key;
        u.look={...u.look,elite:f,adv:ADV_CLASSES[line.adv].portraitJob,...(master?{master:job.portraitJob}:{})};
        u.sk=[job.b,MEMBER_ACTIVE[job.key]];
        u.p=this.memberPassives({adv:line.adv,master});
        passiveStats(u);
      }
    }
  },
  armySite(p) {
    const area=PROVINCES[p];
    const fort=['nfort','inquisition','burning','rockfort'].includes(p);
    const city=['verna','oasis','cursemarket','chainmarket'].includes(p);
    const tier=area.capital?5:fort?4:city?3:Math.min(4,area.tier);
    const castle=!!area.capital || fort || city;
    return {tier,castle,stars:[3,5,6,7,9,10][tier],
      name:['개척지','변방 영지','일반 영지',city?'주요 도시':'중심 영지',fort?'요새':'전략 요충지','수도'][tier],
      troops:['민병대','경비대','정규군','숙련병','정예병','근위대'][tier],
      regular:[3,5,8,11,16,21][tier], core:[4,8,12,19,27,31][tier]};
  },
  armyProfile(c) {
    if (c.raidSize || !this.armySize(c)) return null;
    const site=this.armySite(c.province);
    const defender=c.type==='warDefense'||['defend','defense'].includes(c.campaign?.side)?0:1;
    // 성곽을 노리는 30인 공성군은 장수가 이끌고 수도 공략에는 용사도 동행한다.
    const vanguard=c.type==='warDefense' && !c.campaign && site.castle ? (site.tier===5?2:1) : 0;
    return {...site,defender,vanguard};
  },
  // 지원병까지 직업 특기를 사용하므로 연합 공격대의 화력 증가분을 반영한다.
  raidHpScale(size) { return size===50 ? 36 : 20; },
  armySize(c) {
    if(c.endgame)return c.raidSize;
    if(this.yearTurns && this.battleMode() && c.raidSize && c.raidSize===QUEST_TYPES[c.type]?.raidSize) return c.raidSize;
    if (!this.yearTurns || !this.battleMode() || !c.war || c.enemy || c.kings || c.final ||
        c.cultQuest || c.boss || !FACTIONS[c.target] || !FACTIONS[c.issuer] ||
        this.isCalamity(c.target) || this.isCalamity(c.issuer)) return 0;
    if (c.operation) return c.operation.stage==='assault' ? 50 : 0;
    if (c.campaign) return 50;
    return ['siege','warDefense'].includes(c.type) ? 30 : 0;
  },
  // 길드와 기존 원군을 보존하고 부족한 인원만 세력군으로 채운다.
  musterArmies(c, groups, size, sc, seed) {
    for (const side of c.raidSize?[0]:[0,1]) {
      const f=side ? c.target : c.issuer, F=FACTIONS[f];
      const army=groups.filter(g=>g.side===side);
      let left=size-army.reduce((n,g)=>n+g.units.length,0);
      // 기존 부대의 개성은 그대로 두고 증원 병종을 정한다. 치유사나 광역 공격수 쏠림 방지.
      const count=Math.ceil(left/5);
      const mix={warrior:0,archer:0,mage:0,cleric:0};
      const weight={warrior:5,archer:3,mage:2,cleric:2,rogue:0};
      for(const cls of F.soldier?.classes||[]) if(Object.hasOwn(weight,cls)) weight[cls]+=0.85;
      const home=side===sc.site?.defender;
      if(home && sc.site.castle) weight.archer+=1;
      for (const g of army) for (const u of g.units)
        if (Object.hasOwn(mix,u.cls)) mix[u.cls]++;
      const roles=Object.keys(weight).filter(k=>weight[k]>0);
      mix.rogue=army.flatMap(g=>g.units).filter(u=>u.cls==='rogue').length;
      for (let i=0;i<count;i++) {
        const n=Math.ceil(left/(count-i)), base=Stats.mix(seed,side,i,357)%100;
        const units=Array.from({length:n},(_,j)=>{
          const look=factionSoldierLook(f,base+j), rank=j?'minion':'leader';
          const need=k=>mix[k]/weight[k]-(k===look.cls?0.25:0);
          look.cls=roles.reduce((a,b)=>need(a)<=need(b)?a:b);
          mix[look.cls]++;
          const lv=home && j===0 ? sc.site.core : sc.lv;
          return {look,cls:look.cls,rank,st:Stats.generic(look.cls,lv,rank,side?sc.k:0.83)};
        });
        // 공격군 지원병 두 자리를 대형 유닛으로 바꾼다. 지휘관과 직속 단원은 유지한다.
        if(!c.raidSize && !home && i===0) {
          const engines=this.siegeEngines(c);
          engines.forEach((engine,index)=>{
            const cls=engine==='ram'?'warrior':'archer';
            const look={...units[n-1-index].look,cls};
            units[n-1-index]={engine,cls,look,scale:2,rank:'big',
              named:engine==='ram'?'공성전차':'투석기',
              st:Stats.generic(cls,sc.lv,'big',side?sc.k:0.83)};
          });
        }
        groups.push({side,kind:side?'foe':'support',color:F.color,
          name:(c.raidSize?'연합 지원대':home?F.short+' '+sc.site.troops:F.unitName)+' '+(army.length+i+1)+'대',units});
        left-=n;
      }
    }
  },
  siegeEngines(c) {
    if (!this.armyProfile(c)?.castle) return [];
    return c.operation?.cleared?.includes('engineers') ? ['catapult'] : ['catapult','ram'];
  },
  // 특기 수치는 출격 시 전투 기록에 복사한다. 이전 전투에는 적용하지 않는다.
  finalGenerals(c){
    const r=Stats.rng(Stats.mix(this.contractSalt(c),0xafe));
    const officers=[];
    for(const f of this.aliveFactions()){
      if(!this.generals(f).length)continue;
      for(const kind of [4,3]){
        const u=this.champUnit(f,kind,60,1,r,true);
        if(u.general){officers.push(u);break;}
      }
    }
    return officers.slice(0,10);
  },
  finalPattern(c){
    const i=c.endgame.slot, boss=i===4;
    // Each step picks a target, a counter and a different area denial effect.
    const fronts={
      beasts:[
        ['잿빛 협곡','wall fire hill',40,'재의 분쇄','불타는 성채'],
        ['불씨 고개','fire brush mud',57,'파열 돌진','쌍도끼 난무'],
        ['유황 분지','poison hill fire',77,'유황 폭풍','맹독 활강'],
        ['핏빛 절벽','hill wall brush',60,'심장 사냥','핏빛 선회'],
        ['태초의 화구','fire hill fire',86,'멸국의 숨결','태양 포식','천지 소각']],
      demons:[
        ['서약의 문','mud wall poison',66,'망자의 사슬','침묵의 서약'],
        ['광기의 빙하','ice fire wall',84,'유황 참격','핏빛 쇄도'],
        ['검은 제단','wall poison brush',30,'혼백 수확','저주 촛불'],
        ['식인의 수렁','poison mud ice',68,'사냥의 표식','지옥의 이빨'],
        ['무저갱 황좌','mud poison wall',92,'영혼 징수','심연 처형','종말의 칙령']]
    };
    const [field,land,width,...names]=fronts[c.target][i];
    const modes=c.target==='beasts'?['rs','dr','sh','hs','shd']:['rh','sd','hr','dh','hrs'];
    const attacks={
      r:{relief:.055,stun:1.1,dmg:1.85,dot:[.17,4],pressure:true},
      d:{relief:.05,aim:'alone',dash:true,range:92,drain:.35,dmg:2.1,stun:.65},
      s:{aim:'cluster',range:100,evade:.05,dmg:1.9,dot:[.21,4]},
      h:{aim:'heal',range:110,snipe:true,block:.045,siphon:.1,dmg:1.85,drain:.35}
    };
    const skills=names.map((name,j)=>{
      const mode=modes[i][j];
      return {skill:{name,wingOrder:mode==='s'?'scatter':mode==='h'?'screen':'rotate',aoe:(boss?48:35)+(j*4),...attacks[mode]},blast:mode==='s',
        hint:({s:'밀집 폭격 · 산개',h:'치유사 흡혈 · 후열 보호',d:'고립 대상 돌진 · 교대',r:'전열 연타 · 교대'})[mode]};
    });
    const held=this.provincesOf(c.target).length, joined=this.regionalAllies().length;
    const threat=boss?held*.025+joined*.12:0;
    // HP and attack factors by front. The last two fronts usually draw the remaining companies.
    const [hp,power]=boss ? (c.target==='beasts'?[6.6,3.95]:[5.45,3.85])
      : c.target==='beasts' ? [[2.25,1.88],[2.5,2],[1.72,1.48],[1.98,1.62]][i]
      : [[2.65,2.08],[2.5,2],[1.82,1.55],[2.12,1.75]][i];
    return {tier:'final',name:KINGS[c.target][i]?.name||c.enemy,field,land:land.split(' '),width,held,joined,threat,
      hp:hp*(1+threat),power:power*(1+threat*.5),radius:boss?1.15:1.03,
      pressure:modes[i][0]==='r',...skills[0],phases:skills.slice(1)};
  },
  raidPatterns: {
    '숲 트롤': {pressure:true,hp:1.02,size:30,lands:['forest','plains'],hint:'가까운 전열을 휩쓸고 피해의 일부를 회복합니다.',skill:{name:'포식의 일격',drain:0.24,stun:0,dmg:1.7}},
    '전갈 거인': {size:30,lands:['desert','plains'],hint:'부상자를 노려 주변까지 4초 동안 중독시킵니다.',skill:{name:'맹독 꼬리',aim:'weak',dot:[0.18,4],stun:0,dmg:1.25,range:34}},
    '설인': {hp:1.12,size:30,lands:['frost'],hint:'먼 후열에 바위를 던져 좁은 범위를 기절시킵니다.',skill:{name:'빙하 투척',snipe:true,aim:'rear',shot:'bolt',range:92,stun:1.3,dmg:2.1},radius:0.72},
    '서리 트롤': {blast:true,size:30,lands:['frost','mountain'],hint:'전열을 중심으로 넓게 냉기를 퍼뜨려 3초 동안 이동을 늦춥니다.',skill:{name:'서리 파동',slow:3,stun:0,dmg:1.45},radius:1.25},
    '리치의 망령': {hp:1.35,size:30,lands:['swamp','holy'],hint:'치유사를 우선 저주해 주변 병력의 생명력도 흡수합니다.',skill:{name:'영혼 갈취',snipe:true,aim:'heal',range:96,drain:0.46,stun:0,dmg:1.9},radius:0.82},
    '와이번': {blast:true,size:30,lands:['mountain','coast'],hint:'가장 많은 병력이 모인 곳에 불을 뿜어 3초 동안 화상을 입힙니다.',skill:{name:'작열 숨결',aim:'cluster',dot:[0.16,3],stun:0,dmg:1.18},radius:0.88},
    '황야의 송곳니': {hp:1.84,size:30,lands:['plains','forest'],hint:'고립된 병사에게 달려들며 체력이 낮으면 추가 피해를 줍니다.',skill:{name:'핏빛 추격',snipe:true,aim:'alone',range:82,dash:true,exec:0.75,stun:0.7,dmg:2.45},radius:1.06},
    '해안 집게거인': {hp:1.16,size:30,lands:['coast','swamp'],hint:'방어력이 가장 높은 적을 집게로 내리쳐 방어의 절반을 무시합니다.',skill:{name:'갑각 분쇄',aim:'armor',range:32,pierce:0.5,stun:0.55,dmg:1.7},radius:0.94},
    '천둥발굽 베헤모스': {pressure:true,hp:0.94,size:50,lands:['plains'],hint:'가까운 전열을 넓게 짓밟아 기절시킵니다.',skill:{name:'뇌진 발구르기',stun:1.05,dmg:1.45},radius:1.14},
    '가시왕 모르단': {blast:true,size:50,lands:['forest'],hint:'밀집한 곳에 가시를 솟구치게 해 이동을 늦추고 출혈을 입힙니다.',skill:{name:'가시 감옥',aim:'cluster',range:42,slow:3,dot:[0.12,3],stun:0,dmg:1.15},radius:0.85},
    '검은 늪의 히드라': {pressure:true,hp:1.12,size:50,lands:['swamp','forest'],hint:'가까운 세 명을 물어 주변까지 중독시킵니다.',skill:{name:'세 갈래 독니',hits:3,range:28,dot:[0.14,3],stun:0,dmg:0.94},radius:0.61},
    '모래잠복자 카르둠': {hp:1.3,size:50,lands:['desert','plains'],hint:'고립된 적을 향해 돌진해 기절시키고 모래로 이동을 늦춥니다.',skill:{name:'유사 붕괴',snipe:true,aim:'alone',dash:true,stun:1.4,slow:4,dmg:1.95},radius:0.95},
    '빙관의 거신': {pressure:true,hp:1.03,size:50,lands:['frost'],hint:'방어력이 높은 적 주변을 얼리고 방어를 일부 무시합니다.',skill:{name:'빙하 파쇄',aim:'armor',range:36,pierce:0.35,slow:3,stun:0.75,dmg:1.55},radius:0.92},
    '잿불룡 발카르': {hp:0.8,size:50,lands:['mountain'],hint:'먼 후열에 화산탄을 쏘아 주변까지 4초 동안 불태웁니다.',skill:{name:'화산탄',snipe:true,aim:'rear',range:100,dot:[0.12,4],stun:0,dmg:1.25},radius:0.79},
    '황혼의 심판자': {blast:true,size:50,lands:['holy','plains'],hint:'부대장을 우선 저주해 주변의 생명력을 흡수합니다.',skill:{name:'왕관의 저주',aim:'chief',range:90,drain:0.45,stun:0.5,dmg:1.7},radius:0.83},
    '심해군주 네레이': {blast:true,size:50,lands:['coast'],hint:'체력 비율이 낮은 적을 노리며 빈사 상태일 때 더 큰 피해를 줍니다.',skill:{name:'심연의 소용돌이',aim:'weak',range:85,exec:0.52,slow:2,stun:0,dmg:1.55},radius:0.9},
    '녹각왕 에르딘': {tier:'ancient',size:50,hp:1.60,power:1.42,lands:['forest'],blast:true,hint:'병력이 밀집한 곳에 가시뿌리를 뻗어 이동을 늦추고 생명력을 흡수합니다. 산개로 외곽 뿌리를 피하면 흡혈을 끊고 반격합니다.',skill:{name:'천년근의 포옹',evade:0.05,aim:'cluster',range:48,slow:3,drain:0.32,stun:0,dmg:1.6},radius:1.08},
    '황금갑충 케프라': {tier:'ancient',size:50,hp:3.42,power:1.25,strainBonus:0.22,lands:['desert'],pressure:true,hint:'중장갑을 노려 방어를 절반 무시하고 상처를 남깁니다. 교대로 연타를 끊으면 출혈을 지우고 반격합니다.',skill:{name:'황금 턱날',relief:0.034,aim:'armor',range:36,pierce:0.5,dot:[0.12,3],stun:0,dmg:1.7},radius:0.95},
    '설야의 파수꾼': {tier:'ancient',size:50,hp:1.55,lands:['frost'],hint:'먼 후열에 얼음 깃을 쏘아 기절시킨 뒤 이동을 늦춥니다. 후열 보호로 직격 기절을 막으면 반격합니다.',skill:{name:'백야의 깃비',block:0.065,aim:'rear',snipe:true,range:100,shot:'bolt',slow:3,stun:1.2,dmg:1.8},radius:0.86},
    '심연아귀 루멘': {tier:'ancient',size:50,hp:4.8,soloTactics:true,power:1.18,lands:['coast'],pressure:true,hint:'고립된 병사에게 돌진해 생명력을 흡수합니다. 교대로 연타를 끊으면 반격합니다.',skill:{name:'심해의 유인등',relief:0.045,aim:'alone',range:86,dash:true,drain:0.45,stun:0.6,dmg:2},radius:0.88},
    '화산군주 라가르': {tier:'calamity',size:50,hp:2.17,lands:['mountain'],pressure:true,hint:'전열을 뒤흔들고 주변을 4초 동안 불태웁니다. 교대로 연타를 끊으면 화상을 지우고 반격합니다.',skill:{name:'용암 갈기',relief:0.04,dot:[0.18,4],stun:0.85,dmg:1.5},radius:1.18},
    '흉몽나방 베스페라': {tier:'calamity',size:50,hp:2.39,lands:['swamp'],hint:'치유사 주변에 독가루를 뿌려 생명력을 흡수합니다. 치유사를 보호하면 흡혈을 끊고 반격합니다.',skill:{name:'악몽의 인분',siphon:0.10,snipe:true,aim:'heal',range:96,drain:0.4,dot:[0.14,4],stun:0,dmg:1.7},radius:0.9},
    '폭풍조 아르켄': {tier:'calamity',size:50,hp:2.02,power:1.44,lightningRelay:true,lands:['plains'],blast:true,hint:'밀집한 곳에 번개를 내려 방어를 일부 무시하고 기절시킵니다. 산개로 외곽 기절을 피하면 반격합니다. 전 단계에서 중앙과 연계한 부대는 번개 기절을 막고 전격을 되돌립니다.',skill:{name:'창공의 벼락',evade:0.085,aim:'cluster',range:90,pierce:0.3,stun:1.1,dmg:1.8},radius:1.1},
    '일식룡 모르바': {tier:'calamity',size:50,hp:4.45,lands:['holy'],blast:true,hint:'부대장 주변의 전열 방어를 약화시킵니다. 근접 교대로 연타를 끊으면 모르바 최대 체력 5%만큼 반격합니다.',skill:{name:'검은 해의 숨결',sunder:0.05,aim:'chief',range:96,exec:0.8,slow:3,stun:0,dmg:1.72},radius:1.05},
  },

  // 격노·폭주 특기는 서로 독립된 기술이다. 출격 시 전투 기록에 두 단계 모두 저장한다.
  raidPhases: {
    '녹각왕 에르딘': [
      {hint:'치유사를 가시로 꿰뚫고 생명력을 흡수합니다. 치유사를 보호하면 흡혈을 끊고 반격합니다.',skill:{name:'수액 갈취',siphon:0.06,aim:'heal',snipe:true,shot:'bolt',range:96,aoe:31,drain:0.35,dmg:2.8}},
      {hint:'부대장에게 돌진해 주변을 기절시킵니다. 산개로 외곽 기절을 피하면 반격합니다.',blast:true,skill:{name:'숲의 진노',evade:0.04,aim:'chief',dash:true,range:78,aoe:45,stun:1,dmg:2.97}}
    ],
    '황금갑충 케프라': [
      {hint:'밀집한 병력에 모래를 뿜어 이동을 늦춥니다. 산개로 외곽 감속을 피하면 반격합니다.',blast:true,skill:{name:'사구 붕괴',evade:0.023,aim:'cluster',range:46,aoe:45,slow:3,dmg:0.87}},
      {hint:'부상자에게 돌진해 체력이 낮을수록 큰 피해를 줍니다. 교대로 연타를 끊으면 반격합니다.',skill:{name:'단두의 턱',relief:0.03,aim:'weak',dash:true,range:68,aoe:33,exec:0.7,pierce:0.4,dmg:1.15}}
    ],
    '설야의 파수꾼': [
      {hint:'밀집한 곳에 눈보라를 일으켜 이동을 늦춥니다. 산개로 외곽 감속을 피하면 반격합니다.',blast:true,skill:{name:'극야의 돌풍',evade:0.05,aim:'cluster',range:94,shot:'bolt',aoe:45,slow:4,dmg:1.5}},
      {hint:'치유사 주변에 얼음창을 퍼부어 기절시킵니다. 치유사를 보호하면 기절을 막고 반격합니다.',skill:{name:'동결의 창',block:0.05,aim:'heal',snipe:true,range:105,shot:'bolt',aoe:32,pierce:0.35,stun:1.1,dmg:1.9}}
    ],
    '심연아귀 루멘': [
      {hint:'중장갑에 돌진해 3초 동안 중독시킵니다. 교대로 연타를 끊으면 독을 지우고 반격합니다.',skill:{name:'맹독 돌진',relief:0.065,aim:'armor',range:55,dash:true,aoe:23,dot:[0.1,3],dmg:0.7}},
      {hint:'부상자에게 뛰어들어 생명력을 흡수합니다. 부상당한 후열을 보호하면 흡혈을 끊고 반격합니다.',skill:{name:'심연의 포식',snipe:true,siphon:0.06,aim:'weak',dash:true,range:90,aoe:25,drain:0.4,exec:0.4,dmg:0.9}}
    ],
    '화산군주 라가르': [
      {hint:'후열로 화산탄을 쏘아 3초 동안 불태웁니다. 후열 보호로 직격 화상을 막으면 반격합니다.',skill:{name:'분화구 포격',block:0.055,aim:'rear',snipe:true,shot:'fire',range:100,aoe:35,dot:[0.15,3],dmg:1.1}},
      {hint:'밀집한 곳으로 도약해 주변을 기절시키고 불태웁니다. 산개로 외곽 화상을 피하면 반격합니다.',blast:true,skill:{name:'칼데라 붕괴',evade:0.012,aim:'cluster',dash:true,range:68,aoe:47,stun:0.8,dot:[0.15,3],dmg:1.01}}
    ],
    '흉몽나방 베스페라': [
      {hint:'부대장 주변에 독안개를 깔아 이동을 늦춥니다. 산개로 외곽 독을 피하면 반격합니다.',blast:true,skill:{name:'혼미의 장막',evade:0.075,aim:'chief',range:96,aoe:42,slow:3,dot:[0.15,4],dmg:1.75}},
      {hint:'부상자의 생명력을 흡수합니다. 노출된 후열은 특히 위험합니다. 후열 보호로 흡혈을 끊으면 반격합니다.',skill:{name:'꿈의 포식자',siphon:0.085,aim:'weak',snipe:true,range:100,aoe:34,drain:0.5,exec:0.55,dmg:2.05}}
    ],
    '폭풍조 아르켄': [
      {hint:'중장갑에 벼락을 내려 방어의 절반을 무시합니다. 방어가 약해진 전열을 교대하면 반격합니다.',skill:{name:'피뢰의 낙인',sunder:0.095,aim:'armor',range:88,shot:'bolt',aoe:35,pierce:0.5,stun:0.8,dmg:2.32}},
      {hint:'후열을 추적하는 번개로 주변까지 기절시킵니다. 후열 보호로 직격 기절을 막으면 반격합니다.',skill:{name:'뇌운 추격',block:0.09,aim:'rear',snipe:true,range:104,shot:'bolt',aoe:36,stun:1,dmg:2.2}}
    ],
    '일식룡 모르바': [
      {hint:'직속 후열을 추적합니다. 후열 보호로 흡혈을 끊으면 모르바 최대 체력 10%만큼 반격하고 다음 특기를 늦춥니다.',skill:{name:'그림자 잠식',aim:'rear',snipe:true,siphon:0.10,range:108,aoe:24,drain:0.45,slow:3,dmg:0.8}},
      {hint:'밀집한 곳을 불태우며 부상자에게 추가 피해를 줍니다. 산개하면 가장자리 피해가 크게 줄어듭니다.',blast:true,skill:{name:'멸광의 불길',aim:'cluster',range:96,shot:'fire',aoe:44,edge:0.25,dot:[0.13,3],exec:0.6,dmg:0.7}}
    ]
  },

  raidBrief(enemy) {
    const p=this.raidPatterns[enemy];
    const counter=p.pressure ? '기본 공격을 연속으로 맞으면 방어가 약해집니다. 가까운 전열끼리 교대하면 연타를 끊고 반격할 틈이 생깁니다.'
      : p.skill.snipe ? '보호받지 못한 후열은 추가 피해를 받습니다. 가까운 전열이 후열 보호로 막아줄 수 있습니다.'
      : p.blast ? '확산형 특기입니다. 산개하면 가장자리의 피해가 줄어듭니다.' : '';
    const roles=p.tier && !p.soloTactics ? '중앙 교대로 보스를 붙잡고 양익은 광역기에 산개, 저격·연타에 후열 보호로 대응하세요. 연계한 양익은 중앙과 함께 피해를 덜 받고 보스 특기 직후 반격합니다.' : '';
    const rage=p.size===50&&!p.tier?'격노 이후 '+(p.pressure?'연타에 방어가 무너지면 큰 피해를 받습니다. 교대로 반격하세요.':p.blast?'밀집한 부대를 강타합니다. 가장자리에서 산개 회피로 반격하세요.':'후열 직격이 강해집니다. 후열 보호로 반격하세요.'):'';
    return [p.skill.name+' · '+p.hint,counter,roles,rage].filter(Boolean).join(' ');
  },

  // Preserve raid tuning and timed objectives. Fortified defenders need enough
  // endurance to contest the breach even when the attacker cut their supplies.
  // Keep the multiplier on the frozen spec so old departures and replays stay intact.
  setBattleHealth(spec,c){
    if(c.raidSize){spec.hpScale=1.65;return;}
    if(spec.armySize){
      const assault=c.operation?.stage==='assault' && spec.site?.tier>=4;
      const capital=spec.site?.tier===5;
      if(spec.armySize===30 && spec.site?.defender===0){
        for(const g of spec.groups)if(g.side===1)for(const u of g.units){
          const engine=!!u.engine;
          u.st={...u.st,hp:Math.round(u.st.hp*(engine?1.42:1.18)),
            atk:+(u.st.atk*(engine?1.35:1.16)).toFixed(2)};
          if(u.engine==='ram')u.assaultRam=true;
        }
      }
      spec.hpScale=assault?(capital?13:9.5):8.5;
      if(assault)for(const g of spec.groups)if(g.side===1)for(const u of g.units)
        u.st={...u.st,hp:Math.round(u.st.hp*(capital?1.6:1.1)),
          atk:capital?+(u.st.atk*1.16).toFixed(1):u.st.atk};
      return;
    }
    spec.hpScale=2.35;
    if(c.ruin || c.boss || c.final || c.kings)return;
    if(c.cat==='monster')spec.hpScale=c.level>=5?4.5:3.5;
    if(c.cat==='conflict')spec.hpScale=5.5;
  },

  // 전투 기록에 지역명과 실제 지형 좌표를 저장한다.
  groundPlan(c) {
    if (!this.yearTurns || !this.battleMode()) return null;
    const region = PROVINCES[c.province]?.terrain;
    if (!region) return null;
    const site=this.armyProfile(c);
    const op = c.operation, siege = !!op, boss = !!(c.raidSize || c.boss || c.kings || ENEMIES[c.enemy]?.boss);
    const done = op?.stage === 'assault' ? op.cleared : [];
    const zones = [];
    // A single relief pattern connects related features. Optional siege works only
    // remove features, never reroll the rest of the battlefield.
    const seed = this.contractSalt(op?.base || c);
    const rng=Stats.rng(Stats.mix(seed,0x72696467));
    const between=(a,b)=>a+Math.floor(rng()*(b-a+1));
    const east=rng()<0.5,low=rng()<0.5;
    const add=(kind,x,y,w,h)=>{
      x=clamp(x,0,320-w);y=clamp(y,80,170-h);
      zones.push({kind,x,y,w,h,shape:Stats.mix(seed,x,y,w,h)});
    };
    // Coordinates run from the main bank towards the open side of the valley.
    const patch=(kind,x,y,w,h)=>add(kind,east?320-x-w:x,low?170-y-h:80+y,w,h);
    if(c.endgame){
      const p=this.finalPattern(c);
      patch(p.land[0],between(91,117),between(2,12),p.width,42);
      patch(p.land[1],between(163,187),between(45,55),53,33);
      patch(p.land[2],between(124,144),between(50,66),28,21);
      return {version:2,region,zones,boss};
    }
    const bank=between(83,112), bend=between(12,29);
    if(region==='forest'){
      const main=between(56,76),depth=between(38,57);
      const edge=between(0,9),spur=between(34,50),tail=between(23,39);
      if(!done.includes('logging')){
        patch('brush',bank-13,edge,main,depth);
        patch('brush',bank+main-23,bend,spur,tail);
      }
      patch('brush',between(177,209),between(47,60),between(28,48),27);
    }else if(region==='swamp'||region==='coast'){
      const width=between(77,112),depth=region==='swamp'?between(45,64):between(25,39);
      const inlet=between(94,124),pool=between(0,8);
      if(!done.includes('dam'))patch('mud',inlet,pool,width,depth);
      patch('poison',inlet+Math.floor(width*.56),pool+Math.floor(depth*.28),between(21,32),between(15,23));
    }else if(region==='frost'){
      // Two separate ice sheets leave a winding strip of bare ground.
      const split=between(139,180);
      patch('ice',bank-17,between(2,15),split-bank+17,between(36,56));
      patch('ice',split+between(4,12),between(29,46),between(55,83),between(29,44));
    }else if(region==='mountain'){
      const ridge=between(130,154),upper=between(18,32),lower=between(13,25);
      patch('fire',ridge-29,upper-8,between(24,39),between(15,23));
      patch('fire',ridge+between(27,42),between(43,56),between(18,27),between(11,18));
      if(!done.includes('engineers')){
        patch('wall',ridge,0,between(11,18),upper);
        patch('wall',ridge+between(8,24),90-lower,between(13,22),lower);
      }
    }else if(region==='desert'){
      patch('fire',bank-7,between(2,22),between(38,53),between(23,37));
    }else{
      patch('brush',bank,between(2,17),between(37,54),between(21,34));
      patch('brush',between(160,205),bend+between(10,25),between(20,32),between(14,25));
    }
    const relief=Stats.rng(Stats.mix(seed,0x68696c6c));
    const shift=Math.floor(relief()*21)-10;
    const y=low?130-shift:87+shift;
    if (site) {
      const {defender,castle,tier}=site;
      const x=defender?176:132;
      // 두 벽 사이의 통로가 성문이다. 진입한 공격군만 감속한다.
      if (castle && !done.includes('engineers')) {
        const gap=tier===5?34:tier===4?40:48;
        const h=(90-gap)/2+shift;
        zones.push({kind:'wall',fort:true,x,y:80,w:12,h},
          {kind:'wall',fort:true,x,y:80+h+gap,w:12,h:90-gap-h},
          {kind:'gate',x:defender?172:120,y:80+h,w:28,h:gap});
      } else if (!castle && tier>=3 && !done.includes('engineers') && region!=='mountain') {
        const length=28+shift;
        add('wall',x,low?80:170-length,12,length);
      }
      if (done.includes('heights')) add('hill',68+shift,96-shift,78,58);
      else if (castle || tier>=2 || region==='mountain') {
        const w=castle?86:52;
        add('hill',defender?188:132-w,castle?80+Math.max(0,shift):y,w,castle?90-Math.abs(shift):34);
      }
      // 출격할 때 저장해 이전 전투의 재생과 분리한다.
      const breachMorale=castle && !done.includes('engineers') && typeof Morale!=='undefined' && Morale.on() ? {gain:18,loss:24} : null;
      return {version:2,region,zones,boss,defender,castle,...(breachMorale?{breachMorale}:{})};
    }
    if ((siege || region === 'holy' || region === 'desert') && region !== 'mountain' && !done.includes('engineers'))
      patch('wall',143+shift,12+Math.floor(relief()*24),12,31+Math.abs(shift));
    if (siege || ['plains','holy','desert'].includes(region)) {
      if (done.includes('heights')) add('hill', 31+shift, 87, 64, 76);
      else {
        patch('hill',bank-17,46+Math.floor(relief()*12),54+shift,31);
        if(relief()<0.72)patch('hill',183+shift,4+Math.floor(relief()*15),37,24);
      }
    }
    return { version: 2, region, zones, boss };
  },
  groundBrief(c) {
    const p = this.groundPlan(c);
    if (!p) return '';
    const labels = { gate:'성문 · 공격군 이동 −45%, 수비군이 바깥에서 받는 피해 −30%', wall:p.castle?'성벽 · 통행과 투사체 차단, 수비 고지에서 사격 가능':'암벽 · 통행과 투사체 차단', brush:'수풀 · 투사체 25% 회피', mud:'늪 · 이동 −40%',
      ice:'빙판 · 이동 +40%, 미끄러짐', fire:'화염 · 초당 체력 −3%', poison:'독 · 초당 체력 −2%', hill:'고지 · 투사체 사거리 +12, 수풀 회피 무시'+(p.version===2?', 저지대에서 받는 투사체 피해 −30%':'') };
    const danger = { forest:'수풀 은신', swamp:'늪 확장 및 감속 면역', coast:'독지대 확장', frost:'빙판 돌진',
      mountain:'낙석과 암벽 붕괴', desert:'화염 흔적', plains:'수풀 매복', holy:'암벽 붕괴' };
    const site=this.armyProfile(c);
    const info=site?[site.name+' · '+(site.defender?'적군':'아군')+' 수비 · '+site.troops+' Lv.'+site.core+' / 증원 Lv.'+site.regular]:[];
    const plan=this.warElitePlan(c);
    if (plan?.rate) {
      const line=f=>{
        const {adv,master}=ELITE_JOBS[f];
        return ADV_CLASSES[adv].name+(plan.master?'·'+MASTER_CLASSES[master].name:'');
      };
      info.push('동일 직군 일반병의 약 '+plan.rate+'% 정예 편성'+(plan.master?' (정예 중 최상급 '+plan.master+'%)':''),
        '아군 '+line(c.issuer)+' / 적군 '+line(c.target));
    }
    if(site) {
      const f=FACTIONS[site.defender?c.target:c.issuer];
      const roles=[...new Set(f.soldier?.classes)].map(k=>CLASSES[k]?.name).filter(Boolean);
      if(roles.length) info.push(f.short+' 주력 병종 · '+roles.join('·'));
      const engines=this.siegeEngines(c);
      if(engines.length) info.push((site.defender?'아군':'적군')+' 투석기 · 고지 우선 광역 포격'+(engines.includes('ram')?' / 공성전차 · 두 번 충돌 시 성벽과 성문 제거'+(site.defender?' · 증원군 호위 (전사 최대 2명, 치유사 최대 1명, 원거리 엄호) · 돌파 직후 4초간 돌입':''):''));
      if(p.breachMorale) info.push(`성벽 돌파 시 기본 사기 변화 · 공격군 +${p.breachMorale.gain}, 수비군 −${p.breachMorale.loss}`);
      if(site.vanguard && !this.tbHeroOf?.(c)) info.push('적 공성군 · '+(site.vanguard===2?'장수와 용사':'장수')+' 참전');
    }
    return [...info,...new Set(p.zones.map(z => labels[z.kind])), ...(p.boss ? ['보스 특기 · ' + danger[p.region] + (p.zones.some(z=>z.kind==='fire' || z.kind==='poison') ? ' · 지형 피해 면역' : '')] : [])].join(' / ');
  },
  siegeWorks(c) {
    const region = PROVINCES[c.province]?.terrain;
    const site=this.armyProfile(c.operation?.base||c);
    const wall=c.operation?.stage==='engineers' ||!site || site.tier>=3 || region==='mountain';
    return { ...(wall?{engineers: ['공병 투입',site?.castle?'성벽 사전 철거 · 성문 감속 제거 (전투 중 돌파 사기 변화 없음)':'암벽 철거']}:{}),
      heights: ['고지 점령','적 고지를 없애고 아군 진영에 고지 확보'],
      ...(region === 'forest' ? { logging:['벌목','양쪽 수풀 제거'] } : {}),
      ...(['swamp','coast'].includes(region) ? { dam:['제방 건설','늪 제거'] } : {}) };
  },
  // 새 편성에 사기 시작값과 특성을 굳힌다.
  morPrep(spec) {
    if (spec && typeof Morale !== 'undefined' && Morale.on()) Morale.prep(spec, this);
    return spec;
  },
  // MOR: 출격 중에 저장한 옛 게임 (D38 「출격 중 저장」): 사기 규칙 전의 판이 떠날 때 굳힌 편성(spec.mr 없음)은 아직 싸우지 않았다 —
  //  주인 결정 3 「불러온 저장 포함」이라 귀환 때 사기 정보를 붙여 사기 규칙으로 싸운다 (시작값의 의욕은 귀환 때 값). 이미 싸운 옛 기록(report.battle)은 건드리지 않는다.
  //  사천왕 결전은 각개 전투 편성마다 (토벌전은 kingsResolve 가 spec.mr 을 보고 붙인다). 꺼져 있거나 이미 붙었으면 그대로
  morLate(spec) {
    if (!spec || !spec.bm || spec.mr || typeof Morale === 'undefined' || !Morale.on()) return;
    this.morPrep(spec);
    if (spec.kings && spec.kings.duels) spec.kings.duels.forEach((d) => { if (d.spec && !d.spec.mr) this.morPrep(d.spec); });
  },
  // MOR: 기록의 사기 덧붙임 (해시 밖) → 보고서 report.battle. 끝 사기·시작 사기·큰 변화·고비·적이 물러난 방식·단원별 떠난 방식(기록 줄 순서의 나란한 배열 wd —
  //  줄은 배열이라 이름 붙은 값을 줄에 달지 않는다). 옛 규칙 기록은 빈 것 (보고서 그대로)
  morRec(rec) {
    return rec && rec.mr ? { mr: 1, mor: rec.mor, m0: rec.m0, mlog: rec.mlog, mkey: rec.mkey, how: rec.how, wd: rec.wd, ...(rec.pool ? { pool: rec.pool } : {}), ...(rec.successions ? { successions: rec.successions } : {}) } : {};   // pool: 편마다 사기 저장고 (Q111)
  },

  // ───────── 최종 결전 사천왕 (paceRule >= 4, docs/plans/2026-12-05_final_battle_four_kings.md §3–§6) ─────────
  // 재앙 cal 의 간부 자리 i 정보 { slot, name, title, mon, role, say } (say: A9 한마디 — 없으면 null)
  kingOf(cal, i) {
    const K = (KINGS[cal] || [])[i] || {}, R = KING_ROLES[i], F = FACTIONS[cal];
    return { slot: i, name: K.name || `${F ? F.short : '재앙'}의 ${R.name}`, title: K.title || R.name, mon: K.mon || (F && F.monsters[0]), role: R, say: K.say || null };
  },
  // 아직 쓰러지지 않은 간부 자리 (s.kingsDown[cal] — 각개 전투에서 꺾었거나 토벌전에서 쓰러뜨린 간부는 다시 나오지 않는다, 주인 12-05)
  kingsOpen(cal) {
    const down = new Set(((this.state.kingsDown || {})[cal]) || []);
    return [0, 1, 2, 3].filter((i) => !down.has(i));
  },
  // 간부 유닛 (raid: 토벌전에 합류한 간부 — 배율 RAID_KING_K 를 더 곱한다)
  kingUnit(cal, i, raid) {
    const K = this.kingOf(cal, i), KN = this.kingsKN(), lv = KN.KINGS_LV;
    const u = { mon: K.mon, arch: K.role.arch, rank: 'big', scale: 2, bigMon: true, named: K.name, king: i, kingCal: cal,
      st: Stats.enemy(K.role.arch, lv, 'big', (KN.KING_K[i] || 1) * (raid ? KN.RAID_KING_K : 1)) };
    u.sk = Stats.monsterSkills(u);
    u.p = [K.role.p]; passiveStats(u);
    return u;
  },
  // 각개 전투의 적 무리: 간부 + 휘하 정예 4 (자리 규칙대로 재앙 괴물 목록에서, 자리마다 따로 난수열)
  kingGroup(cal, i, seed) {
    const F = FACTIONS[cal], K = this.kingOf(cal, i), KN = this.kingsKN(), lv = KN.KINGS_LV, r = Stats.rng(seed);
    const pool = (F.monsters || []).filter((n) => ENEMIES[n] && !ENEMIES[n].boss), arch = (n) => ENEMIES[n].arch || 'grunt';
    const of = { melee: pool.filter((n) => arch(n) !== 'caster' && !ENEMIES[n].big), caster: pool.filter((n) => arch(n) === 'caster'),
      big: pool.filter((n) => ENEMIES[n].big), fast: pool.filter((n) => arch(n) === 'beast'), any: pool };
    const pickOf = (k) => { const l = of[k].length ? of[k] : of.melee.length ? of.melee : pool; return l[Math.floor(r() * l.length)]; };
    const us = [this.kingUnit(cal, i, false)];
    K.role.elite.forEach((k) => {
      const name = pickOf(k), big = !!ENEMIES[name].big;
      const u = { mon: name, arch: arch(name), rank: 'minion', scale: big ? 2 : 1, bigMon: big, st: Stats.enemy(arch(name), lv, 'minion', KN.ELITE_K * (big ? 1.6 : 1)) };
      u.sk = Stats.monsterSkills(u);
      us.push(u);
    });
    return { side: 1, kind: 'foe', name: `[${K.role.name}] ${K.name}`, color: F.color, king: i, units: us };
  },
  // 토벌전 편성: 토벌대(무리마다 용병단 하나, 남은 대원만 — HP 는 새 전투라 최대) 대 재앙 수장 + 합류한 간부 (따로 호위 없음 — 주인 12-05)
  raidSpec(c, ownGroups, joined, base, salt) {
    const cal = c.target, F = FACTIONS[cal], KN = this.kingsKN();
    const d = ENEMIES[F.leader] || {}, arch = d.arch || 'brute';
    const bst = Stats.enemy(arch, KN.KINGS_LV, 'boss', KN.RAID_BOSS_K);
    bst.hp = Math.round(bst.hp * KN.RAID_BOSS_HP);   // 호위 없이 20명을 혼자 받으므로 체력은 따로 (근접 자리 한도·90초 안에 쓰러지게 — 시안 §8.2)
    const boss = { mon: F.leader, arch, rank: 'boss', scale: 3, boss: true, bigMon: true, st: bst };
    boss.sk = Stats.monsterSkills(boss);
    const groups = ownGroups.filter((g) => g.units.length).map((g) => ({ ...g }));
    groups.push({ side: 1, kind: 'foe', name: F.leader, color: F.color, boss: 1, units: [boss] });
    if (joined.length) groups.push({ side: 1, kind: 'foe', name: '재앙에 합류한 간부', color: F.color, kings: joined.slice(), units: joined.map((i) => this.kingUnit(cal, i, true)) });
    return { ...base, seed: Stats.mix(salt, 0xf1a2), raid: 1, groups, ...(KN.RAID_CAL ? { calK: KN.RAID_CAL } : {}) };   // rule 8: 예상 보정 (KINGS8.RAID_CAL)
  },
  // 출격 때 굳히는 사천왕 편성: 겉(spec.groups)은 「예상대로 합류했을 때」의 토벌전(예상·전력 점수·봇이 읽는다),
  // spec.kings = { cal, duels: [{ slot, companyId, spec }], skipped: [용병단 번호 — 짝인 간부가 이미 쓰러져 바로 토벌대로], free: [상대 없는 간부 — 부전승으로 합류] }.
  // 대진: 보낸 순서대로 용병단 1–4 가 남은 간부를 자리 순으로 맡는다
  kingsSpec(c, own, sc, salt, missionId) {
    const cal = c.target, open = this.kingsOpen(cal), KN = this.kingsKN();
    const base = { v: 1, rule: 'field', limit: 0, lv: KN.KINGS_LV, k: 1, terrain: PROVINCES[c.province] ? PROVINCES[c.province].terrain : null, bm: 1, kind: Stats.kindOf(c) };
    const ground = this.groundPlan(c);
    if(this.yearTurns)this.setBattleHealth(base,c);
    if (ground) base.ground = ground;
    const duels = [], skipped = [];
    own.forEach((g, n) => {
      const slot = open[n];
      if (slot == null) { skipped.push(g.companyId); return; }
      const foe = this.kingGroup(cal, slot, Stats.mix(salt, 0x4c0, slot));
      duels.push({ slot, companyId: g.companyId, spec: this.morPrep({ ...base, seed: Stats.mix(salt, 0xf1a1, slot), need: (g.units || []).length, heads: (g.units || []).length, groups: [g, foe] }) });   // MOR:
    });
    const free = open.slice(own.length);
    // 예상 합류: 상대 없는 간부 + 각개 전투 예상이 우세 아래인 간부 (시안 §7.1)
    const expJoin = free.concat(duels.filter((d) => Stats.forecast(d.spec).band < 3).map((d) => d.slot)).sort();
    const raid = this.raidSpec(c, own, expJoin, base, salt);
    return this.morPrep({ ...raid, need: c.size, heads: own.reduce((a, g) => a + g.units.filter((u) => !u.recruit).length, 0), kings: { v: 1, cal, duels, skipped, free } });   // MOR:
  },
  // 귀환: 각개 전투 → (남은 대원·HP 최대) 토벌전. -> battleResolve 와 같은 꼴 + fates·contrib·kingsDown (resolveMission 이 읽는다)
  kingsResolve(mission, report, mods) {
    const spec = mission.spec, K = spec.kings, c = mission.contract, salt = this.contractSalt(c);
    const fates = new Map(), contrib = new Map(), joined = K.free.slice(), downNow = [];
    const addC = (sp, rec) => this.contribOf(sp, rec).forEach((v, id) => {
      const o = contrib.get(id) || { dealt: 0, taken: 0, kills: 0, healed: 0 };
      contrib.set(id, { dealt: o.dealt + v.dealt, taken: o.taken + v.taken, kills: o.kills + v.kills, healed: o.healed + v.healed });
    });
    const survivors = new Map();   // 용병단 번호 → 남은 유닛
    let allWon = true, anyDown = false;
    const duels = K.duels.map((d) => {
      const rec = Battle.run(d.spec), est = Stats.forecast(d.spec), won = rec.winner === 0;
      let i = 0;
      const g = d.spec.groups[0], left = [];
      g.units.forEach((u) => {
        const row = rec.units[i++];
        if (u.id) fates.set(u.id, { fate: row[0] === 1 ? 1 : 0, hp: row[1] });
        if (row[0] === 1) anyDown = anyDown || !u.recruit; else left.push(u);
      });
      survivors.set(d.companyId, left);
      addC(d.spec, rec);
      if (won) downNow.push(d.slot); else { joined.push(d.slot); allWon = false; }
      const out = { slot: d.slot, companyId: d.companyId, ver: rec.ver, tab: rec.tab, hash: rec.hash, winner: rec.winner, t: rec.t, end: rec.end, debrief:rec.debrief, R: est.R, band: est.band, spec: d.spec, ...this.morRec(rec) };   // MOR: 단계마다 따로
      this.judgedHere.add(out);
      return out;
    });
    joined.sort();
    // 토벌대: 각개 전투에서 쓰러지지 않은 대원 (진 용병단 포함 — 주인 12-05) + 건너뛴 용병단 전원. 무리는 용병단마다 그대로, 수습 채우기 없음
    const ownGroups = spec.groups.filter((g) => g.side === 0).map((g) => (survivors.has(g.companyId) ? { ...g, units: survivors.get(g.companyId) } : g));
    const base = { v: 1, rule: 'field', limit: spec.limit, lv: spec.lv, k: 1, terrain: spec.terrain, bm: 1, kind: spec.kind };
    if(spec.hpScale)base.hpScale=spec.hpScale;
    if (spec.ground) base.ground = spec.ground;
    const anyLeft = ownGroups.some((g) => g.units.some((u) => !u.recruit));
    let raid = null, rec = null, verdict, est = { R: 0, band: 0 }, share = 0;
    if (anyLeft) {
      raid = this.raidSpec(c, ownGroups, joined, base, salt);
      raid.need = spec.need; raid.heads = spec.heads;
      if (spec.mr) this.morPrep(raid);   // MOR: 사기 규칙으로 굳힌 결전이면 토벌전도
      rec = Battle.run(raid); est = Stats.forecast(raid);
      verdict = Stats.judge(raid, rec, mods);
      share = Stats.foeShare(raid, rec);
      let i = 0;
      raid.groups.forEach((g) => g.units.forEach((u) => {
        const row = rec.units[i++];
        if (g.side === 0 && u.id) { const f = fates.get(u.id); fates.set(u.id, { fate: f && f.fate === 1 ? 1 : row[0], hp: row[1] }); }
        if (g.side === 1 && u.king != null && row[0] === 1) downNow.push(u.king);   // 토벌전에서 쓰러뜨린 간부도 다시 나오지 않는다 (주인 12-05)
      }));
      addC(raid, rec);
      // 대성공: 토벌전 대성공 + 각개 전투 모두 승리 + 두 단계 통틀어 쓰러진 대원 없음 (시안 §4.4)
      if (verdict.outcome === 'great' && (!allWon || anyDown)) verdict = { ...verdict, outcome: 'success' };
    } else {
      // 토벌대가 없다: 토벌전 없이 대참사
      const last = duels[duels.length - 1];
      rec = { units: [], winner: 1, end: 'wipe', t: last ? last.t : 0, ver: last && last.ver, tab: last && last.tab, hash: last && last.hash };
      verdict = { outcome: 'disaster', won: false, ours: 0, down: 0, standing: 0, fled: 0, low: 0, mvp: 0 };
    }
    const raidOut = raid ? { ver: rec.ver, tab: rec.tab, hash: rec.hash, winner: rec.winner, t: rec.t, end: rec.end, debrief:rec.debrief, R: est.R, band: est.band, foeShare: +share.toFixed(3), spec: raid, ...this.morRec(rec) } : null;
    report.final = { v: 1, cal: K.cal, duels, skipped: K.skipped.slice(), free: K.free.slice(), joined, downNow: [...new Set(downNow)].sort(), raid: raidOut };
    report.battle = raidOut || (duels.length ? duels[duels.length - 1] : null);
    if (report.battle) this.judgedHere.add(report.battle);
    return { spec: raid || (K.duels.length ? K.duels[K.duels.length - 1].spec : spec), rec, verdict, est, share, fates, contrib, kingsDown: report.final.downNow };
  },

  // 봉인의 속삭임 영웅 한 명의 전투 유닛. 적(ally=false): 우두머리는 그림 자리 채움 적(ENEMIES, 보스 — tools/world/export_v2.py TB_ENEMY),
  // 부장은 그 대장의 외형·직업 (큰 괴물 등급, 적 배율). 아군(편승): 같은 등급에 배율 TB_ALLY_K (적 배율 대신 — 지원 부대의 우두머리, 보스 표시는 없다)
  tbHeroUnit(hero, sc, bm, ally) {
    let u;
    const k = ally ? TB_ALLY_K : sc.k;
    if (hero.kind === 'leader') {
      const arch = (ENEMIES[hero.name] || {}).arch || 'armored';
      u = { mon: hero.name, arch, rank: 'boss', scale: ally ? 2 : 3, boss: !ally, bigMon: true, st: Stats.enemy(arch, sc.lv, 'boss', k) };
      if (ally) u.named = hero.name;
      if (bm) u.sk = Stats.monsterSkills(u);
    } else {
      // 이름 있는 대장(부장)은 대장 키트를 쓴다 (P3, Q7: 적이든 편승이든 — 설계안 §2.1 「muster·plan·tbHeroUnit 모두 같은 키트」):
      // 그 대장의 기본기·특기(acts), 지휘 패시브(lead.p — 표식·노림 등), 궁극기. 적이면 대신 능력치 배율 ×ULT_TUNE.tbK (Q7 「그쪽 능력치 배율을 낮춰」 — 편승 영웅은 TB_ALLY_K 그대로)
      const CC = CAPTAIN_CLASSES[hero.cap], lk = { cls: CC.style, cap: hero.cap, ...CAPTAINS[hero.cap].look };
      const uk = CC.ult && !ally ? ULT_TUNE.tbK : 1;
      u = { look: lk, cls: CC.style, capKey: hero.cap, named: hero.name, unique: true, rank: 'big', st: Stats.generic(CC.style, sc.lv, 'big', k * uk), sk: CC.acts };
      if (CC.lead.p) { u.p = [CC.lead.p]; passiveStats(u); }
      if (CC.ult) u.ult = { key: hero.cap, pow: 1 };
      if (ally) u.art = `portrait/captain/${hero.cap}`;
    }
    return u;
  },

  // ───────── 결전 무게 (paceRule 5, 주인 12-05) ─────────
  // 보통 결전: 적 편에 3단 대장급 1 + 영웅급 1. 수도 결전: 4단 대장급 1 + 영웅급 2–3 + 3단 대장급 1, 나머지 병사도 KINGS_LV·CAP_K (재앙 결전 급).
  // 길드가 주도하지 못하는 결전(c.campaign.lead 거짓 — 등급 A 전, 수도 결전은 S 전)에는 의뢰주 쪽 지원 부대에도 같은 편성이 CHAMP_ALLY 배율로 선다.
  // 대장급은 그 단의 대장 키트(기본기·지휘 패시브·궁극기)를 세력 병사 외형으로 쓴다. 의뢰에만 달린 난수 (보낸 용병단과 무관)
  generals(f) {
    return (GENERAL_ROLL[f] || []).map(([name,key,skill,title,pace],i) => {
      // First special trades burst for frequency. Do not mutate shared captain skills.
      const acts = CAPTAIN_CLASSES[key].acts.slice(), sk = {...acts[1],name:skill};
      const scaled = value => +(value*pace).toFixed(2);
      sk.cd = scaled(sk.cd);
      if (sk.dmg) sk.dmg = scaled(sk.dmg);
      if (sk.heal) sk.heal = scaled(sk.heal);
      if (sk.buff) sk.buff = {...sk.buff,dur:scaled(sk.buff.dur)};
      acts[1] = sk;
      return {id:f+'_'+i,index:i,kind:i<6?3:4,name,title,key,acts,pace};
    });
  },
  champRoster(cp, r) { return cp.capital ? [4, 'h', 'h', ...(r() < 0.5 ? ['h'] : []), 3] : [3, 'h']; },
  champUnit(f, kind, lv, k, r, ally) {
    const KN = Stats.KN, F = FACTIONS[f] || FACTIONS.locals, idx = Math.floor(r() * 100);
    if (kind === 'h') {
      const lk = factionSoldierLook(f, idx);
      return { look: lk, cls: lk.cls, named: `${F.short} 용사`, unique: true, rank: 'big', st: Stats.generic(lk.cls, lv, 'big', KN.CHAMP_KH * k) };
    }
    const records=this.yearTurns && this.state?.ledger?.chronicle;
    const pool = this.generals(f).filter(g=>{
      if(g.kind!==kind)return false;
      if(!records)return true;
      const a=this.officerLife(g.id);
      return !a.out && !a.dead && !(a.injury>=this.state.day) && !(a.captive>=this.state.day);
    });
    const general = pool[Math.floor(r()*pool.length)];
    // Non-military factions have no general staff.
    const key = general?.key || (kind===4?'titan':'crusader'), CC = CAPTAIN_CLASSES[key];
    const lk = { ...factionSoldierLook(f, general?.index ?? idx), cls: CC.style };
    const u = { look: lk, cls: CC.style, general: general?.id, generalKit: general?.key, generalTitle: general?.title,
      named: general?.name || `${F.short} ${kind === 4 ? '대장군' : '장수'}`, unique: true, rank: 'big', champ: kind,
      st: Stats.generic(CC.style, lv, 'big', KN.CHAMP_K[kind === 4 ? 1 : 0] * k * (CC.ult && !ally ? ULT_TUNE.tbK : 1)), sk: general?.acts || CC.acts };
    if(general && records){
      const a=this.officerLife(general.id);
      u.generation=a.gen;u.named=this.officerName(general,a);
    }
    if (CC.lead.p) { u.p = [CC.lead.p]; passiveStats(u); }
    if (CC.ult) u.ult = { key, pow: 1 };
    return u;
  },
  // Q89 F6: 적대 영지 보정(effectiveReq ×1.2)이 전투 판 적 편성에 실제로 닿는가 — 출격 창 「적이 더 강합니다」 안내용.
  //  사왕 결전(kingsSpec)은 고정 값으로 짜고, 세력 결전 무게(champApply)의 수도 결전·길드 주도(레벨 바닥이 올라갈 때)는 적 병사를 다시 만들어 ×1.2 가 사라진다
  hostileFoes(c) {
    if (!(this.effectiveReq(c) > c.req)) return false;
    if (!this.battleMode()) return true;
    if (c.kings) return false;
    const cp = c.campaign;
    if (this.armySize(c)) return true;
    if (cp && cp.champ) {
      if (cp.capital) return false;
      if (cp.lead) {
        const sc = Stats.scale(c, this.effectiveReq(c), true, this.starTab());
        const S = RANKS.findIndex((x) => x.name === 'S');
        if (Math.max(sc.lv, Stats.KN.CHAMP_LV[this.rankIndex() >= S ? 1 : 0]) > sc.lv) return false;
      }
    }
    return true;
  },
  champApply(c, groups, sc, seed, GROUP_MAX) {
    const cp = c.campaign, KN = Stats.KN, r = Stats.rng(Stats.mix(seed, 0xc4a));
    const roster = sc.site?.tier<=1 ? ['h'] : this.champRoster(cp,r);
    const S = RANKS.findIndex((x) => x.name === 'S');
    const lv = sc.site ? sc.site.core : cp.capital ? Math.max(sc.lv, KN.KINGS_LV) : cp.lead ? Math.max(sc.lv, KN.CHAMP_LV[this.rankIndex() >= S ? 1 : 0]) : sc.lv;
    const place = (gs, units) => units.forEach((u, i) => {
      const g = gs[i % gs.length];
      if (i < gs.length) g.units[0] = u;
      else if (g.units.length < GROUP_MAX) g.units.push(u);
      else g.units[g.units.length - 1] = u;
    });
    const side = (s0, f, k, ally) => {
      const gs = groups.filter((g) => g.side === s0 && (s0 === 1 || g.kind === 'support'));
      if (!gs.length) return;
      // 수도 결전은 병사도 재앙 결전 급 (KINGS_LV·CAP_K), 길드가 주도하는 보통 결전은 적 병사 레벨만 바닥까지 (CHAMP_LV)
      if (!sc.site && (cp.capital || (cp.lead && lv > sc.lv && s0 === 1))) gs.forEach((g) => g.units.forEach((u) => { if (!u.unique && u.cls) u.st = Stats.generic(u.cls, lv, u.rank === 'leader' ? 'leader' : 'minion', cp.capital ? KN.CAP_K : 1); }));
      place(gs, roster.map((kind) => this.champUnit(f, kind, lv, k, r, ally)));
      gs.forEach((g) => { g.champ = true; });
    };
    side(1, c.target, 1, false);
    if (!cp.lead && FACTIONS[c.issuer] && !FACTIONS[c.issuer].neutral) side(0, c.issuer, KN.CHAMP_ALLY, true);
  },

  // 굳힌 편성의 예상 전력비 { R, band } — 능력치와 스킬 빈도만 읽는다 (위치·시드·배신 없음)
  forecast(spec) { return Stats.forecast(spec); },
  // 전투 기록 → 결과 등급 { outcome, won, ours, down, standing, fled, low, mvp }
  judge(spec, rec, mods) { return Stats.judge(spec, rec, mods); },

  // 파견할 때: 전투 입력을 굳혀 출격 기록에 붙인다. 지금은 그림자라, 실패해도 파견은 그대로 간다.
  freezeMission(mission, c, units) {
    try {
      mission.spec = this.muster(c, units, undefined, mission.id);
      mission.est = this.forecast(mission.spec);
    } catch (e) {
      delete mission.spec; delete mission.est;
      if (typeof console !== 'undefined') console.error('[muster]', e);
    }
  },

  // 편성의 전투 시드와 출격·외부단 번호를 섞되 세계 난수는 쓰지 않는다.
  // 새 출격은 동조 세력에 따른 충성도 차감을 미리 반영한다. 옛 출격은 이미 차감했다.
  battleBetrayalSpec(spec, c, missionId, ext, dispatching = false) {
    const traitors = new Set(ext.filter((e) => {
      const loss = dispatching && e.disposition === 'faction' && e.sympathy === c.target ? 10 : 0;
      return e.loyalty - loss < 25 && Stats.rng(Stats.mix(spec.seed, 0xbe7a, missionId, e.id))() < 0.35;
    }).map((e) => e.id));
    return { ...spec, betrayalsFixed: true, groups: spec.groups.map((g) =>
      g.kind === 'ext' && traitors.has(g.companyId) ? { ...g, betray: true } : g) };
  },

  // 귀환할 때: 굳혀 둔 편성으로 능력치 전투를 한 번 돌리고 등급을 매겨 report.shadow 에 짧게 적는다.
  // 실제 결과(report.outcome)와 게임 상태에는 손대지 않는다. 도구용으로 { spec, rec, verdict } 를 돌려준다.
  shadowResolve(mission, report, mods) {
    if (!this.shadowBattle || typeof Battle === 'undefined' || !Battle.run) return null;
    try {
      // 옛 저장의 출격(굳힌 편성이 없다)은 지금 상태로 편성한다
      let spec = mission.spec || this.muster(mission.contract, mission.units, mission.startDay);
      const est = mission.est || this.forecast(spec);
      // 배신은 아직 귀환 때 굴린다 (판정의 난수 순서를 바꾸지 않으려고): 굴려진 결과를 편성 사본에 표시만 한다
      const traitors = new Set(mission.units.map((u) => this.company(u.companyId)).filter((e) => e && !e.own && e.betrayed).map((e) => e.id));
      if (traitors.size) spec = { ...spec, groups: spec.groups.map((g) => (g.kind === 'ext' && traitors.has(g.companyId) ? { ...g, betray: true } : g)) };
      const rec = Battle.run(spec);
      const verdict = this.judge(spec, rec, mods);
      report.shadow = { v: 1, ver: rec.ver, tab: rec.tab, seed: spec.seed, hash: rec.hash, winner: rec.winner, t: rec.t, end: rec.end,
        outcome: verdict.outcome, ours: verdict.ours, down: verdict.down, fled: verdict.fled, low: verdict.low, R: est.R, band: est.band };
      return { spec, rec, verdict };
    } catch (e) {
      report.shadow = { v: 1, err: String((e && e.message) || e) };
      if (typeof console !== 'undefined') console.error('[shadow]', e);
      return null;
    }
  },
  // ───────── 3단계: 전투가 결과를 정하는 모드 ─────────
  // 귀환할 때: 굳혀 둔 편성으로 전투를 한 번 돌려 결과를 정한다. 기록과 편성을 report.battle 에 남긴다 — 화면에서 보는 전투가 이 전투다 (Battle.play).
  // -> { spec, rec, verdict, est, share } 또는 null (전투를 돌릴 수 없으면 옛 판정으로 간다)
  battleResolve(mission, report, mods) {
    if (typeof Battle === 'undefined' || !Battle.run) return null;
    try {
      if (mission.spec) this.morLate(mission.spec);   // MOR: 출격 중 저장한 옛 판의 굳힌 편성 (위 morLate)
      if (mission.spec && mission.spec.kings) return this.kingsResolve(mission, report, mods);   // 최종 결전 사천왕: 단계마다 따로 (각개 전투 → 토벌전)
      const spec = mission.spec || this.muster(mission.contract, mission.units, mission.startDay);
      const est = mission.est || this.forecast(spec);
      const rec = Battle.run(spec);
      const verdict = this.judge(spec, rec, mods);
      const share = Stats.foeShare(spec, rec);
      // 궁극기 발동 (P3, 기록의 ults — 해시 밖): 보고서 한 줄·측정용 { s: 편, k: 대장 키, n: 이름, t: 초 }
      const flat = spec.groups.flatMap((g) => g.units);
      const ults = (rec.ults || []).map((x) => ({ s: x.s, k: x.k, n: (flat[x.i] && flat[x.i].named) || null, t: x.t }));
      report.battle = { v: 1, ver: rec.ver, tab: rec.tab, hash: rec.hash, winner: rec.winner, t: rec.t, end: rec.end, debrief:rec.debrief,
        R: est.R, band: est.band, foeShare: +share.toFixed(3), spec, ...(ults.length ? { ults } : {}),
        ...this.morRec(rec) };   // MOR: 사기 규칙 전투의 끝 사기·큰 변화·물러난 방식
      if (rec.frontLog) {
        report.battle.frontLog=rec.frontLog;
        for (const e of rec.frontLog) report.notes.push(e.t+'초 · '+e.text);
      }
      this.judgedHere.add(report.battle);   // 이 화면에서 방금 판정한 전투: 재생 전에 다시 돌려 보지 않는다 (Battle.play, 검증 6번)
      return { spec, rec, verdict, est, share };
    } catch (e) {
      if (typeof console !== 'undefined') console.error('[battle]', e);
      return null;
    }
  },
  // 우리 단원 id → { fate, hp } (편성에 들지 못한 단원은 없다 — 서 있던 것으로 본다)
  fatesOf(spec, rec) {
    const out = new Map();
    Stats.oursOf(spec, rec).forEach((o) => { if (o.id && !o.ext) out.set(o.id, { fate: o.fate, hp: o.hp }); });
    return out;
  },
  // 보고서에 적을 직속 단원의 공헌 (표시 전용): 단원 id → { dealt, taken, healed, kills }. 피해·치유는 전투 화면 눈금(×Battle.SHOW_K)으로 적는다.
  // 기록 줄(js/battle.js record)의 반올림한 값만 읽는다 — 판정·저장 규칙과 무관하다
  contribOf(spec, rec) {
    const out = new Map(), k = (typeof Battle !== 'undefined' && Battle.SHOW_K) || 10;
    let i = 0;
    spec.groups.forEach((g) => g.units.forEach((u) => {
      const row = rec.units[i++];
      if (g.kind !== 'own' || g.betray || u.recruit || !u.id || !row) return;
      out.set(u.id, { dealt: row[3] * k, taken: row[4] * k, kills: row[5], healed: row[6] * k });
    }));
    return out;
  },
  // 외부 용병단마다 쓰러진 인원
  extDownOf(spec, rec) {
    const out = new Map();
    Stats.oursOf(spec, rec).forEach((o) => { if (o.ext && o.fate === 1) out.set(o.companyId, (out.get(o.companyId) || 0) + 1); });
    return out;
  },

  // 용병단 전력 점수 (용병단 칸): 본거지의 기준 사냥 의뢰에 단원 전부를 보낸다고 치고 굳힌 편성의 Stats.strength. 출격 창은 실제 의뢰로 잰다
  companyStrength(co, ids) {
    const memberIds = ids || this.members(co).map((m) => m.id);
    if (!memberIds.length) return 0;
    const home = homeProvince() || PROVINCE_KEYS[0];
    const ref = { id: 0, bseed: 0x5eed, foe: 0x5eed, type: 'hunt', cat: 'monster', level: 1, size: 3, days: 2, req: Math.round(Stats.nominalReq({ level: 1 })),
      province: home, issuer: this.owner(home), target: null, enemy: '고블린' };
    return Stats.strength(this.muster(ref, [{ companyId: co.id, memberIds }]));
  },
  // 길드 전력 눈금: 전력이 높은 직속 용병단 (최대 BOARD_TOP 개, 단원 전부)이 별 등급마다 받을 예상 전력비 R. 기준 의뢰는 본거지의 고블린 토벌.
  // 하루에 한 번 잰다 (단원 수가 바뀌면 다시). -> { companyId(가장 강한 용병단), tabs: [{ companyId, R: [, R1 … R14] }] (강한 순) }
  capability() {
    const s = this.state;
    const c0 = this._cap;
    if (c0 && c0.st === s && c0.day === s.day && c0.n === s.mercs.length) return c0;
    const out = { st: s, day: s.day, n: s.mercs.length, companyId: 0, tabs: [] };
    const home = homeProvince() || PROVINCE_KEYS[0];
    const cos = this.ownCompanies().filter((co) => this.members(co).length)
      .map((co) => ({ co, p: this.ownCompanyPower(co, this.members(co), 'hunt') })).sort((a, b) => b.p - a.p).slice(0, Stats.KN.BOARD_TOP);
    cos.forEach(({ co }) => {
      const units = [{ companyId: co.id, memberIds: this.members(co).map((m) => m.id) }];
      const R = [];
      for (let L = 1; L <= LATE_MAX_LEVEL; L++) {
        const ref = { id: 0, bseed: 0x5eed, foe: 0x5eed, type: 'hunt', cat: 'monster', level: L, size: 3, days: 2, req: Math.round(Stats.nominalReq({ level: L })),
          province: home, issuer: this.owner(home), target: null, enemy: '고블린' };
        R[L] = Stats.forecast(this.muster(ref, units)).R;
      }
      out.tabs.push({ companyId: co.id, R });
    });
    out.companyId = out.tabs.length ? out.tabs[0].companyId : 0;
    this._cap = out;
    return out;
  },
  // 전투 모드의 별 상한: 길드 등급 + BM_CAP_AHEAD (재앙 뒤에는 LATE_MAX_LEVEL 까지). 등급이 오르면 더 높은 별이 열린다.
  // 오늘의 +2 는 상한 별까지 모두 압도라 게시판에 벅찬 의뢰가 없었다 (검증 3번: 1~30일 열세 이하 0%)
  // 4단계: 재앙이 일어나지 않아도 후반에는 높은 별이 열린다 (bmMaxLevel). 재앙이 없던 판은 240일 뒤 가장 강한 용병단에게 일반 의뢰가 모두 압도였다 (Q8)
  battleCap() {
    const top = this.bmMaxLevel();
    return clamp(this.lateGame() || top > 10 ? top : this.rankIndex() + Stats.KN.BM_CAP_AHEAD, 1, top);
  },
  // 전투 모드 일반 의뢰의 가장 높은 별: 재앙이 일어난 뒤에는 LATE_MAX_LEVEL (오늘과 같다). 재앙이 없어도 S 등급이면
  // BM_LATE_OPEN = [첫날, 간격] — 첫날에 ★11, 그 뒤 간격(일)마다 별 하나씩 ★14 까지 (간격 0 이면 끈다: 옛 ★10).
  // 적은 별이 정한다 (주인 결정 1) — 열리는 때는 날짜와 등급이고, 용병단의 힘을 따라가지 않는다. 특별한 의뢰는 옛 maxContractLevel 그대로
  bmMaxLevel() {
    if (this.lateGame()) return LATE_MAX_LEVEL;
    const [d0, per] = Stats.KN.BM_LATE_OPEN, day = this.state.day;
    if (!(per > 0) || this.rankIndex() < RANKS.length - 1 || day < d0) return this.maxContractLevel();
    return Math.min(LATE_MAX_LEVEL, 11 + Math.floor((day - d0) / per));
  },
  // 전투 모드의 의뢰 별 등급. 게시판이 쉬운 것부터 벅찬 것까지 늘 펼쳐지도록 층을 나눠 뽑는다:
  //  1) 게시판의 일반 의뢰가 이미 겨냥한 단계(c.aim)를 세어, BOARD_W 비율에 가장 모자란 단계를 (모자란 만큼의 가중치로) 하나 뽑는다
  //  2) 백중·열세·무모(어려운 쪽)는 가장 강한 용병단의 눈금으로, 우세·압도(쉬운 쪽)는 상위 BOARD_TOP 중 하나의 눈금으로 별을 고른다
  //     — 어려운 의뢰는 가장 강한 용병단에게도 어렵고, 약한 용병단에게도 이길 만한 의뢰가 오른다
  //  3) 그 단계에 드는 별 가운데 높은 쪽 셋 중 하나. 상한(battleCap)을 넘지 않는다
  // 적은 별 등급이 정한다 — 용병단을 따라 세지지 않는다. 용병단이 크면 같은 별이 쉬워지고, 더 높은 별이 게시판에 오른다.
  // 고른 단계는 this._aim 에 남긴다 (makeContract 가 c.aim 으로 굳힌다)
  battleLevel(p, bonus = 0) {
    const cap = this.battleCap();
    const cp = this.capability();
    if (!cp.tabs.length) return null;
    const w = Stats.KN.BOARD_W;
    const aims = this.state.contracts.filter((c) => c.aim != null && !c.relief).map((c) => c.aim);
    const need = w.map((x, b) => Math.max(0, x * (aims.length + 1) - aims.filter((a) => a === b).length));
    const tot = need.reduce((a, b) => a + b, 0);
    let x = Math.random() * tot, band = 0;
    for (; band < w.length - 1; band++) { x -= need[band]; if (x <= 0 && need[band] > 0) break; }
    const tab = band <= 2 ? cp.tabs[0] : cp.tabs[Math.floor(Math.random() * cp.tabs.length)];
    const levels = [];
    for (let L = 1; L <= cap; L++) levels.push(L);
    const inBand = levels.filter((L) => Stats.bandOf(tab.R[L]) === band);
    let L;
    if (inBand.length) L = pick(inBand.slice(-3));
    else if (band > Stats.bandOf(tab.R[1])) L = 1;                       // 가장 쉬운 별도 그 단계보다 어렵다
    else L = pick(levels.slice(-2));                                     // 열린 별이 모두 그 단계보다 쉽다: 열린 가장 높은 별 둘 중 하나
    this._aim = band;
    return clamp(L + bonus, 1, this.bmMaxLevel());
  },
  // 구호 의뢰: 길드에 대장만 남으면, 대장 혼자서도 이길 만한 쉬운 의뢰를 하나 걸어 둔다 (보수 ×1.5, 5일)
  reliefCheck() {
    const s = this.state;
    if (!s.mercs.length || s.mercs.some((m) => !this.isCaptain(m))) return;
    if (s.contracts.some((c) => c.relief) || s.missions.some((mi) => mi.contract.relief)) return;
    const cp = this.capability();
    if (!cp.tabs.length) return;
    const tab = cp.tabs[0];
    const cap = this.battleCap();
    let level = 1;
    for (let L = 1; L <= cap; L++) if (tab.R[L] >= Stats.KN.BANDS[3]) level = L;
    const home = homeProvince() || PROVINCE_KEYS[0];
    const c = this.makeContract({ province: home, type: 'hunt', issuer: this.owner(home), level, size: 2 });
    c.relief = true;
    c.reward = Math.round(c.reward * 1.5);
    c.expires = s.day + 5;
    c.title = `구호 의뢰: ${c.title}`;
    s.contracts.unshift(c);
    this.log(`길드에 대장만 남았습니다. 왕도에서 손쉬운 구호 의뢰를 맡겼습니다: 「${c.title}」`, 'event');
  },
});
