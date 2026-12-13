'use strict';
// node tools/sim/measure/d31_capture.js off|base [seed=1] [days=400] [battle|roll] > run.json
// --gate preserves the standard bot CLI's one-shot JSON format (6 seeds × 200 roll).
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '../../..');
const [arm, seedArg = '1', daysArg = '400', resolve = 'battle'] = process.argv.slice(2);
const gate = arm === '--gate';
if ((!gate && !['off', 'base'].includes(arm)) || !['battle', 'roll'].includes(resolve))
  throw new Error('use off|base [seed] [days] [battle|roll], or --gate');
process.env.SIM_ROOT = root;
if (!gate) {
  process.env.SIM_UNIT_KNOBS = process.env.SIM_PACE_KNOBS = '{"on":true}';
  if (arm === 'base') process.env.SIM_SCOUT_BOT = 'base';
  else delete process.env.SIM_SCOUT_BOT;
  if (arm === 'base') process.env.SIM_SCOUT_KNOBS = '{"on":true}';
  else delete process.env.SIM_SCOUT_KNOBS;
}

const ui = fs.readFileSync(path.join(root, 'js/ui.js'), 'utf8');
const helpers = ['bossRiseKey', 'resonanceKey', 'capPostingFor'].map((name) => {
  const re = new RegExp(`^  function ${name}\\(r\\) \\{[\\s\\S]*?^  \\}`, 'gm');
  const matches = [...ui.matchAll(re)];
  if (matches.length !== 1) throw new Error('UI helper changed: ' + name);
  return matches[0][0];
}).join('\n');

const trialPass = (r) => (r.kicker || '').match(/ — 시험 (\d+)\/\d+ 통과$/);
function kind(r, key, isBossDown, caps) {
  if (!r.special) return '의뢰 보고';
  if (r.special === 'news') return '소식:' + r.title;
  if (r.special === 'notice') return key ? '지역 보스 출현' : isBossDown(r) ? '지역 보스 토벌' :
    '공지:' + (r.title || '(제목 없음)');
  if (r.special !== 'dialog') return r.special;
  if (r.fork || r.capFork) return '대화:갈림길';
  if (r.choice) return '대화:선택';
  if (/^영입 의뢰: /.test(r.title)) return '대화:영입 의뢰';
  if (/ 합류$/.test(r.title)) return '대화:합류';
  if (/ — 완료$/.test(r.title)) return r.hero ? '대화:개인 의뢰 완료' : '대화:장 완료';
  const trial = trialPass(r);
  if (trial) return trial[1] === '1' ? '대화:1차 시험 통과' : '대화:중간 시험 통과';
  if (r.kicker) return /^영입 .*시험 /.test(r.kicker) ? '대화:시험 방문' : '대화:kicker 기타';
  const C = caps[r.captain];
  if (C && r.title === `${C.title} ${C.name}`) return '대화:대장 방문';
  if (/^영입 과제 — /.test(r.title)) return '대화:영입 과제';
  if (/^개인 의뢰: /.test(r.title)) return '대화:개인 의뢰';
  return r.hero ? '대화:영웅 기타' : '대화:기타';
}

// The exact named UI predicates run in their own VM with read-only tables and a private queue.
// Never call UI rendering, actions, or Game mutations. The record preserves every source line count.
function makeCapture(ctx) {
  const { BOSSES, FACTIONS, CAPTAINS } = vm.runInContext('({BOSSES,FACTIONS,CAPTAINS})', ctx);
  const state = { pendingReports: [] };
  const [boss, res, posting] = vm.runInNewContext(helpers + '\n[bossRiseKey,resonanceKey,capPostingFor]',
    { BOSSES, FACTIONS, CAPTAINS, Game: { state } });
  const isBossDown = (r) => Object.values(BOSSES).some((b) => b.enemy === r.enemy && r.title === `${b.name} 토벌!`);
  return (s) => {
    const source = s.pendingReports.map(r => ({
      r, k: kind(r, boss(r), isBossDown, CAPTAINS), l: Array.isArray(r.lines) ? r.lines.length : 0,
    }));
    const keys = new Map(source.map(x => [x.r, x]));
    const q = state.pendingReports = source.map(x => x.r);
    const ei = s.over ? q.findIndex(r => r.special === 'ending') : -1;
    if (ei >= 0 && ei < q.length - 1) q.push(...q.splice(ei, 1));
    const windows = [];
    while (q.length) {
      const r = q.shift(), { k, l } = keys.get(r);
      const b = boss(r), c = res(r);
      const group = b ? q.filter(x => boss(x)) : c ? q.filter(x => res(x) === c) :
        r.special === 'dialog' ? [posting(r)].filter(Boolean) : [];
      let lines = l, label = k;
      if (group.length && (b || c)) { lines = 0; label += ' 묶음'; }
      else if (group.length) label = '대화:방문·완료+게시';
      else if (r.capFork && s.scoutRule) lines = 1;
      else if (r.special === 'notice' && r.art && Object.keys(FACTIONS).some(f =>
        FACTIONS[f].calamity && FACTIONS[f].leader === r.enemy && r.art === `rise_${f}`)) lines = 1;
      windows.push({ k: label, l: lines, parts: [r, ...group].map(x => source.indexOf(keys.get(x))) });
      for (const x of group) q.splice(q.indexOf(x), 1);
    }
    return {
      day: s.day,
      source: source.map(({ r, k, l }) => ({ k, l, special: r.special || null,
        title: r.title || null, captain: r.captain || null, kicker: r.kicker || null, fork: !!(r.fork || r.capFork),
        choice: !!r.choice, faction: r.factions || [], boss: boss(r) || null, resonance: res(r) || null })),
      windows,
    };
  };
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'd31-'));
try {
  const copy = path.join(dir, 'bot.js');
  const original = fs.readFileSync(path.join(root, 'tools/sim/bot.js'), 'utf8');
  const atClear = /^    s\.pendingReports = \[\];$/gm;
  if ([...original.matchAll(atClear)].length !== 1) throw new Error('daily bot clear moved');
  fs.writeFileSync(copy, original.replace(atClear, '    if (opts.onD31) opts.onD31(s);\n$&'));
  const bot = require(copy);
  if (gate) {
    const rows = Array.from({ length: 6 }, (_, i) => {
      let capture;
      return bot.run(i + 1, 200, 'all', {
        onStart(g, ctx) { capture = makeCapture(ctx); }, onD31(s) { capture(s); },
      });
    });
    console.log(JSON.stringify(rows, null, 1));
  } else {
    const seed = +seedArg, days = +daysArg;
    if (!Number.isInteger(seed) || seed < 1 || !Number.isInteger(days) || days < 1) throw new Error('bad seed/days');
    let capture;
    const log = [];
    const out = bot.run(seed, days, 'all', {
      resolve, onStart(g, ctx) { capture = makeCapture(ctx); },
      onD31(s) { log.push(capture(s)); },
    });
    console.log(JSON.stringify({ arm, seed, resolve, last: out.day, over: out.over, log }));
  }
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
