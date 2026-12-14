#!/usr/bin/env node
'use strict';

const vm = require('vm');
const { makeScript, mulberry } = require('./bot.js');
const script = makeScript(['battle.js']);
let checks = 0;
function check(ok, label) {
  if (!ok) throw new Error(label);
  checks++;
}

function boot() {
  let calls = 0;
  const random = mulberry(92);
  const ctx = vm.createContext({
    console, Math: Object.assign(Object.create(Math), { random: () => { calls++; return random(); } }),
    localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
  });
  script.runInContext(ctx);
  const G = ctx.Game;
  G.newGame();
  G.chooseStarter(ctx.STARTER_CAPTAINS[0]);
  const s = G.state;
  s.gold = 100000;
  s.rep = 100000;
  s.gateRank = G.repRankIndex();
  s.day = 149;
  s.pendingReports = [];
  return { G, s, calls: () => calls, ...vm.runInContext(
    '({ cooldown: SPONSOR_COOLDOWN, hit: SPONSOR_CAL_MOD, days: SPONSOR_DAYS })', ctx) };
}

function rise(G) {
  G.riseCalamity('beasts', undefined, { seal: { site: 'dragon', key: 'beasts' } });
}

{
  const { G, s } = boot();
  check(!G.battleMode() && G.sponsorOpen() === false && !G.sponsorOptions().length, 'closed day 149');
  s.day = 150;
  check(G.sponsorOpen() === true, 'open day 150');
}

// Isolate band boundaries, highest eligible star and selection of a nonempty company.
{
  const { G } = boot();
  rise(G);
  const co = G.ownCompanies()[0];
  G.ownCompanies = () => [{ id: -1 }, { id: -2 }, co];
  const members = G.members.bind(G);
  G.members = c => c.id === -2 ? members(co).slice(0, 1) : members(c);
  G.ownCompanyPower = (c, ms, type) => {
    check(ms.length && type === 'hunt', 'rank occupied companies by hunt power');
    return ms.length;
  };
  const cap = G.maxContractLevel();
  G.successChance = (card, units) => {
    check(units.length === 1 && units[0].companyId === co.id && units[0].memberIds.length === members(co).length,
      'strongest full company');
    return [0.29, 0.30, 0.50, 0.75][cap - card.level] ?? 0.90;
  };
  const row = G.sponsorOptions()[0];
  for (const b of [1, 2, 3]) check(row.bands[b].level === cap - b, 'threshold ' + b);
  G.successChance = () => 0.299;
  check(!G.sponsorOptions().length, 'below 30%');
  G.ownCompanies = () => [];
  check(!G.sponsorOptions().length, 'no company');
}

{
  const { G, s, calls, cooldown, hit, days } = boot();
  rise(G);
  check(G.sponsorOpen() === true && s.day < 150, 'early calamity');
  const before = JSON.stringify(s), id = s.nextId, random = calls();
  const rows = G.sponsorOptions();
  check(rows.length && JSON.stringify(rows) === JSON.stringify(G.sponsorOptions()), 'repeatable preview');
  check(s.nextId === id && JSON.stringify(s) === before && calls() === random, 'preview has no side effects');
  const opt = rows.find(row => row.target === s.calamity).bands[3];
  const gold = s.gold, day = s.day;
  const card = G.sponsorOperation(opt);
  check(card.sponsored && JSON.stringify(card) === JSON.stringify(opt.card), 'purchase matches preview');
  check(opt.fee > 0 && s.gold === gold - opt.fee && card.reward === 0 && card.expires === day + days, 'fee and expiry');
  check(!G.sponsorReady(opt.issuer) && !G.sponsorPairs(true).some(p => p.issuer === opt.issuer), 'cooldown');
  const co = G.ownCompanies()[0];
  G.dispatch(card.id, [{ companyId: co.id, memberIds: G.availableMembers(co).map(m => m.id) }]);
  const mi = s.missions.find(m => m.contract.id === card.id);
  check(mi && mi.rseed != null && !mi.spec?.bm, 'roll dispatch');
  const faction = s.factions[card.target], mod = faction.mod;
  s.day = mi.returnDay;
  s.missions = s.missions.filter(m => m !== mi);
  G.resolveMission(mi);
  const report = s.pendingReports.find(r => r.quest?.id === card.id);
  check(['success', 'great'].includes(report?.outcome), 'winning return');
  check(hit < 0 && faction.mod === mod + hit, 'calamity power reduction');
  s.day = day + cooldown - 1;
  check(!G.sponsorReady(opt.issuer), 'last locked day');
  s.day++;
  check(G.sponsorReady(opt.issuer), 'cooldown elapsed');
}

{
  const { G, s } = boot();
  rise(G);
  const opt = G.sponsorOptions().find(row => row.target === s.calamity).bands[3];
  s.oath = { calamity: s.calamity, day: s.day, supply: 0 };
  check(!G.sponsorPairs(true).some(p => p.target === s.oath.calamity), 'oath protects calamity');
  check(!G.sponsorOperation(opt), 'stale preview refused after oath');
}

console.log('sponsor_roll_test: ' + checks + '/' + checks + ' ok');
