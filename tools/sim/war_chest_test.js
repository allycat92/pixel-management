#!/usr/bin/env node
'use strict';

const vm = require('vm');
const { makeScript, mulberry } = require('./bot.js');
const script = makeScript();
let checks = 0;
function check(ok, label) {
  if (!ok) throw new Error(label);
  checks++;
}

function boot(mode) {
  let calls = 0;
  const random = mulberry(92), store = new Map();
  const ctx = vm.createContext({
    console, Math: Object.assign(Object.create(Math), { random: () => { calls++; return random(); } }),
    localStorage: {
      setItem(k, v) { store.set(k, String(v)); },
      getItem(k) { return store.get(k) ?? null; },
      removeItem(k) { store.delete(k); },
    },
  });
  script.runInContext(ctx);
  const G = ctx.Game;
  G.newGame(mode);
  G.chooseStarter(ctx.STARTER_CAPTAINS[0]);
  return { G, s: G.state, calls: () => calls, order: vm.runInContext('FACTION_KEYS', ctx) };
}

for (const mode of ['roll', 'battle']) {
  const { G, s, calls, order } = boot(mode);
  s.gold = 90000;
  check(!G.warChestOpen() && !G.warChestTargets().length && !G.runSummary().donated, 'no calamity');
  s.scourge = { key: 'scourge_sand' };
  check(!G.warChestOpen(), 'minor disaster');
  delete s.scourge;
  G.riseCalamity('beasts', undefined, { seal: { site: 'dragon', key: 'beasts' } });
  const n = calls(), snap = JSON.stringify(s);
  const targets = G.warChestTargets(), [f, other] = targets;
  check(G.warChestOpen() && targets.length === 3 && targets.every(k => G.warsOf('beasts').includes(k) &&
    G.willHire(k) && G.provincesOf(k).length), 'allied targets');
  check(targets.every((k, i) => !i || G.strength(k) <= G.strength(targets[i - 1])), 'strongest first');
  const strength = G.strength;
  G.strength = () => 1;
  const tied = G.warChestTargets();
  check(tied.every((k, i) => !i || order.indexOf(k) > order.indexOf(tied[i - 1])), 'stable tie break');
  G.strength = strength;
  check(G.warChestOptions(f).length === 3 && JSON.stringify(s) === snap && !s.warChest, 'legacy preview');
  check(!G.donateWarChest('beasts', 0) && !G.donateWarChest(f, -1) && !G.donateWarChest(f, 0, 'dead'), 'invalid offer');
  s.oath = { calamity: 'beasts' };
  check(!G.warChestOpen() && !G.donateWarChest(f, 0), 'oath');
  delete s.oath;
  s.over = 'darkness';
  check(!G.warChestOpen() && !G.donateWarChest(f, 1), 'game over');
  s.over = null;
  s.gold = 2999;
  check(!G.donateWarChest(f, 0) && s.gold === 2999 && !s.warChest, 'insufficient gold');
  s.gold = 90000;
  const base = s.factions.beasts.mod;
  for (const [tier, cost, mod, rep] of [[0, 3000, -2, 3], [1, 8000, -5, 6], [2, 20000, -10, 10], [1, 8000, -3, 6]]) {
    const before = s.factions.beasts.mod, gold = s.gold, expected = G.standingAfter(f, rep, false);
    const offer = G.warChestOptions(f)[tier];
    check(offer.mod === mod && offer.gold === cost && !offer.reason, 'preview including partial cap');
    check(G.donateWarChest(f, tier), 'donation');
    check(s.gold === gold - cost && s.factions.beasts.mod === before + mod, 'payment and power');
    check(G.standing(f) === expected && s.warChest.cd === s.day, 'standing and cooldown');
    s.day += 6;
    check(!G.donateWarChest(other, 0), 'guild-wide cooldown');
    s.day++;
  }
  check(s.factions.beasts.mod === base - 20 && !G.donateWarChest(f, 0), 'per-calamity cap');
  check(s.warChest.given.beasts.gold === 39000 && s.stats.donated === 39000, 'total gold');
  s.calamity = 'dead';
  s.wars = targets.map(k => ({ a: 'dead', b: k }));
  check(G.donateWarChest(f, 2) && s.warChest.given.dead.mod === -10 && s.warChest.given.beasts.mod === -20, 'new calamity');
  check(G.runSummary().donated === 59000 && calls() === n, 'summary and random stream');
  const saved = JSON.stringify(s.warChest);
  G.state = null;
  check(G.load() && JSON.stringify(G.state.warChest) === saved && G.state.stats.donated === 59000, 'automatic save');
  check(!G.donateWarChest(f, 0), 'cooldown restored');
}
console.log('war_chest_test: ' + checks + '/' + checks + ' ok');
