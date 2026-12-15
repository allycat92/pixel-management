#!/usr/bin/env node
// M9·M10 악의 길 회귀 검사 — node tools/sim/evil_path_test.js
'use strict';

const vm = require('vm');
const { makeScript, mulberry } = require('./bot.js');
const script = makeScript(['battle.js']);
let checks = 0;

function check(ok, message) {
  if (!ok) throw new Error(message);
  checks++;
}

function game(fullRoster = false) {
  const store = new Map();
  const ctx = vm.createContext({
    console, Math: Object.assign(Object.create(Math), { random: mulberry(91) }),
    localStorage: {
      setItem(k, v) { store.set(k, String(v)); },
      getItem(k) { return store.get(k) ?? null; },
      removeItem(k) { store.delete(k); },
    },
  });
  if (fullRoster) ctx.CAPPOOL_KNOBS = { on: false };
  script.runInContext(ctx);
  const G = ctx.Game;
  G.devWorld = 2;
  G.newGame('battle');
  G.chooseStarter(ctx.STARTER_CAPTAINS[0]);
  G.state.gold = 100000;
  G.state.pendingReports = [];
  return G;
}

function swear(G, cal = 'beasts') {
  const s = G.state;
  G.addCorruption(60);
  G.queueOath();
  s.reportSlot = { item: s.pendingReports.find((r) => r.special === 'cultOath') };
  check(G.answerOath(cal) && s.oath.calamity === cal, '서약 수락 ' + cal);
  s.reportSlot = null;
  s.pendingReports = [];
}

function prepare(G) {
  const s = G.state;
  s.day = s.oath.day + 89;
  s.oath.supply = 3;
  G.endingDaily();
  G.cultBoard();
}

const capitals = (G) => G.state.contracts.filter((c) => c.cultQuest === 'oathCapital');
function dispatch(G, card) {
  const co = G.ownCompanies()[0];
  G.dispatch(card.id, [{ companyId: co.id, memberIds: G.availableMembers(co).map((m) => m.id) }]);
  return G.state.missions.find((m) => m.contract.id === card.id);
}

// 1. 거래를 고르지 않은 판과 주 1회 거래를 고른 판
{
  const G = game(), s = G.state;
  const offers = () => s.pendingReports.filter((r) => r.special === 'cultOath');
  for (let i = 0; i < 14; i++) G.nextDay();
  check(s.day === 15 && G.corruption() === 0 && !offers().length, '선한 길 자동 타락 없음');
  for (let n = 1; n <= 6; n++) {
    check(G.darkTrade() && G.corruption() === n * 10, '거래당 타락 10');
    for (let d = 1; d <= 7; d++) {
      check(!G.darkTrade() && G.corruption() === n * 10, '주간 거래 중복 차단');
      G.nextDay();
    }
    check(offers().length === (n === 6 ? 1 : 0), '타락 60부터 서약 보고 한 건');
  }
}

// 2. 서약 변경과 아군 재앙을 향한 의뢰 생성·게시·출격 차단
{
  const G = game(), s = G.state;
  s.calamity = 'beasts';
  s.rep = 100000;
  s.gateRank = G.repRankIndex(); // paceRule 8: campaign access also requires rank exams.
  G.setOwner('dragon', 'beasts');
  const war = { a: 'crown', b: 'beasts', score: 0, weariness: 0 };
  s.wars = [war];
  G.checkFinalBattle();
  const hunt = s.contracts.find((c) => c.final);
  check(hunt?.target === 'beasts', '서약 전 재앙 토벌 가능');
  // 공세와 전선을 고정해 같은 전쟁에서 서약 전후의 모집을 비교한다.
  G.pickAttacker = () => 'crown';
  G.reachable = () => ['dragon'];
  G.offerCampaign(war);
  check(s.contracts.some((c) => c.campaign && !c.final && c.target === 'beasts'), '서약 전 결전 모집');
  const conflicts = () => Array.from({ length: 20 }, () => G.makeConflictContract('crown'));
  const raid = conflicts().find((c) => c?.type === 'raid' && c.target === 'beasts');
  check(raid, '서약 전 습격 모집');
  const siege = G.campaignCard({ id: s.nextId++, attacker: 'crown', defender: 'beasts', slots: 2, capital: true },
    'dragon', 'attack', 'crown', 'beasts', 5);
  siege.cultQuest = 'oathCapital';
  s.contracts.push(raid, siege);
  swear(G);
  const door = G.scoutFactionDoor('crown');
  check(door.door === 'stop' && door.why === '서약으로 적대', '서약 뒤 스카우트 닫힘 사유');
  s.reportSlot = { item: { special: 'cultOath' } };
  check(!G.answerOath('demons') && s.oath.calamity === 'beasts' && !G.darkTrade(), '서약 비가역');
  s.reportSlot = null;
  G.checkFinalBattle();
  G.offerCampaign(war);
  check(!s.contracts.some((c) => c.target === 'beasts'), '서약 뒤 토벌·결전 생성 차단');
  check(conflicts().every((c) => c?.target !== 'beasts'), '아군 습격 생성 차단');
  for (const card of [hunt, raid, siege]) {
    s.contracts.push(card);
    check(!dispatch(G, card) && !s.contracts.includes(card), '잔존 아군 의뢰 출격 차단 ' + card.type);
  }
}

// 3. 보급 3승과 서약 후 89일을 각각 검사한다.
{
  const G = game(), s = G.state;
  swear(G);
  prepare(G);
  const card = capitals(G)[0];
  check(card && G.cultQuestEligible(card), '3승·89일 수도 공략 개방');
  for (const [wins, days] of [[2, 89], [3, 88]]) {
    s.oath.supply = wins;
    s.day = s.oath.day + days;
    G.cultBoard();
    check(!capitals(G).length, '준비 미달 게시 차단 ' + wins + '/' + days);
    s.contracts.push(card);
    check(!dispatch(G, card) && !capitals(G).length, '준비 미달 출격 차단');
  }
}

// 4. 봉인 천사 우선, 상대 국력 비교, 양측 몰림
{
  for (const [cal, form, name, leader] of [
    ['demons', 'wingchurch', '천익 교단', '대천사 루미엘'],
    ['beasts', 'heavencrown', '천명 왕국', '대천사 아우렐'],
  ]) {
    const G = game();
    swear(G, cal);
    G.strength = (f) => f === (cal === 'demons' ? 'church' : 'crown') ? 10 : 200;
    prepare(G);
    const gate = G.state.heavenGate;
    check(gate.form === form && gate.name === name && gate.leader === leader, '봉인 천사 ' + cal);
  }
  for (const cal of ['dead', 'blight', 'deep']) {
    const G = game();
    swear(G, cal);
    // 교단 120, 왕국 135 기준. 절대 국력이 낮아도 잔존 비율이 높으면 교단이다.
    G.strength = (f) => f === 'church' ? 115 : 120;
    check(G.chooseLightHostForm().form === 'wingchurch', '교단 상대 우위 ' + cal);
    G.strength = (f) => f === 'church' ? 100 : 120;
    check(G.chooseLightHostForm().form === 'heavencrown', '왕국 상대 우위 ' + cal);
  }
  const G = game();
  swear(G);
  for (const f of ['church', 'crown']) for (const p of G.provincesOf(f).slice(2)) G.setOwner(p, 'locals');
  const enemy = G.strongestOathEnemy();
  prepare(G);
  check(G.state.heavenGate.form === 'heroes' && G.state.heavenGate.name === '영웅 연합군' &&
    enemy && G.state.oath.leader === enemy && !G.isDestroyed(enemy), '양측 몰림 시 최강 적이 맹주');
}

// 5. 수도 상실 뒤 옛 카드 폐기 및 실제 소유 거점 재게시
{
  const G = game();
  swear(G);
  prepare(G);
  const card = capitals(G)[0];
  check(card.province === 'royal' && card.target === 'crown', '보유한 원래 수도 우선');
  G.transferProvince(card.province, 'north');
  check(!dispatch(G, card), '타 세력 영지 출격 차단');
  const next = capitals(G)[0];
  check(next && next.id !== card.id && next.province === G.oathCapitalProvince('crown') &&
    G.owner(next.province) === 'crown', '실소유 거점 재게시');
  while (G.provincesOf('crown').length) {
    const p = G.oathCapitalProvince('crown');
    check(p && G.owner(p) === 'crown', '대체 거점 소유권');
    G.setOwner(p, 'locals');
  }
  check(G.oathCapitalProvince('crown') === null, '영지 없는 맹주');
}

function coalition() {
  const G = game();
  for (const f of ['church', 'crown']) {
    for (const p of G.provincesOf(f).slice()) G.transferProvince(p, 'locals');
  }
  // 맹주 순서만 고정한다. 멸망과 승계는 게임의 일일 판정에 맡긴다.
  const strength = G.strength.bind(G);
  G.strength = (f) => f === 'clans' ? 1000 : f === 'north' ? 900 : strength(f);
  swear(G);
  prepare(G);
  check(G.state.oath.leader === 'clans' && capitals(G)[0]?.province === 'redsand', '씨족 맹주 수도 공략');
  return G;
}

// 6. 이미 출격한 뒤 맹주가 멸망해도 제3세력의 영지를 지킨 채 승리한다.
{
  const G = coalition(), s = G.state;
  const mission = dispatch(G, capitals(G)[0]);
  check(mission?.spec?.bm, '수도 공략 전투 출격');
  // 승리 귀환을 재현하도록 동결 편성의 아군 능력치만 높인다.
  for (const group of mission.spec.groups.filter((g) => g.side === 0)) {
    for (const unit of group.units) Object.assign(unit.st, { hp: 25000, atk: 1500, def: 100 });
  }
  G.transferProvince('redsand', 'north');
  for (const p of G.provincesOf('clans').slice()) G.transferProvince(p, 'locals');
  G.endingDaily();
  check(G.isDestroyed('clans') && s.oath.leader === 'north' && !s.over, '귀환 전 북부 승계');
  const owners = () => Object.values(s.provinces).map((p) => p.owner).join(',');
  const before = owners();
  s.day = mission.returnDay;
  s.missions = s.missions.filter((m) => m !== mission);
  G.resolveMission(mission);
  const report = s.pendingReports.find((r) => r.quest === mission.contract);
  check(report?.battle && ['great', 'success'].includes(report.outcome), '실제 전투 승리 귀환');
  check(before === owners() && G.owner('redsand') === 'north', '귀환 시 영지 이동 0');
  check(s.ending?.key === 'dark_victory' && !capitals(G).length, '맹주 멸망 후 승리 및 게시판 정리');
}

// 7. 지명 영웅이 없거나 모두 영입된 영웅 연합군
for (const joined of [false, true]) {
  const G = coalition();
  for (const key of ['lightbearer', 'saintknight', 'demonhunter']) {
    if (joined) G.state.captains[key] = { status: 'joined' };
    else delete G.state.captains[key];
  }
  const mission = dispatch(G, capitals(G)[0]);
  const host = mission.spec.groups.find((g) => g.side === 1 && g.name === '영웅 연합군');
  check(host?.units[0].leader && host.units[0].named === '영웅 연합군 지휘관', '지휘관 폴백 ' + (joined ? '영입' : '부재'));
}

// 8. 구형 저장을 읽을 때 준비 미달 카드를 내리고, 두 엔딩을 각각 판정한다.
{
  const G = game();
  swear(G);
  prepare(G);
  check(capitals(G).length === 1, '저장 전 수도 카드');
  G.state.oath.supply = 2;
  G.save();
  G.state = null;
  check(G.load() && G.state.oath.supply === 2 && !capitals(G).length, '준비 미달 저장 카드 정리');
  prepare(G);
  const card = capitals(G)[0];
  G.applyContractEffects(card, 'success', { standing: [], notes: [] });
  check(G.state.ending?.key === 'dark_victory' && G.owner(card.province) === card.issuer, '수도 함락 승리');
  const lost = game();
  swear(lost);
  prepare(lost);
  lost.state.calamityDefeated = lost.state.oath.calamity;
  lost.endingDaily();
  check(lost.state.ending?.key === 'light_return' && !capitals(lost).length, '서약 재앙 토벌 시 빛의 귀환');
}

{
  const keys = ['saintknight', 'crusader', 'inquisitorlord', 'purifier', 'censer', 'arbalest', 'lightbearer', 'demonhunter'];
  const G = game(true), s = G.state, caps = s.captains;
  const blocked = (k) => G.state.captains[k].status === 'lost' && G.state.captains[k].why === 'oath';
  const logs = [], log = G.log.bind(G);
  G.log = (...args) => { logs.push(args[0]); log(...args); };
  const excluded = () => JSON.stringify([caps.pilgrim, caps.hexer]);
  const before = excluded();
  Object.assign(caps.crusader, { status: 'challenge', ready: 0, rumor: 1, wait: 1 });
  G.capTrialVisit('purifier', caps.purifier, 'test');
  s.contracts.push({ capStory: { key: 'purifier', ch: 0 } });
  swear(G);
  for (const k of keys) check(blocked(k), 'oath blocks ' + k);
  check(before === excluded(), 'pilgrim and hexer unaffected');
  check(!s.contracts.some(c => c.capStory?.key === 'purifier') && caps.purifier.tAt == null &&
    caps.crusader.wait == null && s.capFreeDay === s.day, 'trial and queue cleared');
  s.day++;
  G.checkCaptains();
  G.capTrialVisit('purifier', caps.purifier, 'test');
  check(!G.capRumorFound('crusader', 'scout') && caps.crusader.rumor == null, 'no scout reveal');
  check(!keys.includes(G.capRumorRoll()) && keys.every(blocked), 'no rumor or trial return');
  check(logs.filter(x => x === '어둠의 서약 소식에 교단과 빛의 대장들이 길드를 등졌습니다.').length === 1, 'single oath notice');

  const H = game(true), roster = H.state.captains;
  roster.saintknight.status = 'joined';
  swear(H);
  check(roster.saintknight.status === 'joined', 'joined light captain retained');
  roster.censer = { status: 'challenge', ready: 0 };
  delete roster.arbalest;
  check(H.save() && H.load(), 'load pre-block oath save');
  const loaded = H.state.captains;
  check(loaded.saintknight.status === 'joined' && ['censer', 'arbalest'].every(k =>
    loaded[k].status === 'lost' && loaded[k].why === 'oath'), 'migrate old roster and missing phase key');
}

console.log(`evil_path_test: ${checks}/${checks} ok`);
