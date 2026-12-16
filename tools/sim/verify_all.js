// node tools/sim/verify_all.js [--quick | --full]
'use strict';

const { execFileSync } = require('child_process');
const { createHash } = require('crypto');
const { readdirSync } = require('fs');
const path = require('path');
const { performance } = require('perf_hooks');

const mode = process.argv[2] || '--quick';
if (process.argv.length > 3 || !['--quick', '--full'].includes(mode)) {
  console.error('Usage: node tools/sim/verify_all.js [--quick | --full]');
  process.exit(2);
}

const root = path.resolve(__dirname, '../..');
// Local simulation overrides must not affect the default-on baseline.
const env = { ...process.env };
for (const key of Object.keys(env)) if (/^SIM_/i.test(key)) delete env[key];

function node(args, overrides) {
  return execFileSync(process.execPath, args, {
    cwd: root, env: { ...env, ...overrides }, maxBuffer: 16 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe']
  });
}

const started = performance.now();
const elapsed = start => ((performance.now() - start) / 1000).toFixed(2) + 's';
let passed = 0;
let total = 0;
function check(label, run) {
  total++;
  const start = performance.now();
  try {
    const detail = run();
    passed++;
    console.log('PASS ' + label + ' (' + elapsed(start) + ')' + (detail ? ' ' + detail : ''));
  } catch (error) {
    console.error('FAIL ' + label + ' (' + elapsed(start) + ')');
    if (error.stdout && error.stdout.length) console.error(error.stdout.toString().trim());
    console.error(error.message);
    process.exitCode = 1;
  }
}

const quick = [['year_test.js'], ['guild_years_test.js'], ['guild_chapters_test.js'], ['guild_era_test.js'], ['army_test.js'], ['career_test.js'], ['content_integrity_test.js'], ['all_switches_test.js'], ['evil_path_test.js'], ['cap_pool_test.js'], ['cap_rumor_test.js'], ['scout_test.js'], ['save_compat_test.js'], ['sponsor_roll_test.js'], ['run_codex_test.js'], ['war_chest_test.js']];
const extra = [['morale_test.js', '--bot'], ['endings.js'], ['battle.js', '100']];
const sim = file => 'tools/sim/' + file;
const files = ['js', 'js/worlds'].flatMap(dir =>
  readdirSync(path.join(root, dir)).filter(file => file.endsWith('.js')).sort().map(file => dir + '/' + file)
);
files.push(sim('bot.js'), ...quick.concat(extra).map(([file]) => sim(file)));
for (const file of files) check('--check ' + file, () => { node(['--check', file]); });

function test([file, ...args]) {
  check([file, ...args].join(' '), () => {
    const output = node([sim(file), ...args]).toString().trim();
    return output.split(/\r?\n/).pop();
  });
}

function digest(label, settings, expected) {
  check('world 2 MD5 ' + label, () => {
    const stdout = node([sim('bot.js'), '6', '200'], { SIM_JSON: '1', SIM_WORLD: '2', ...settings });
    const actual = createHash('md5').update(stdout).digest('hex');
    if (actual !== expected) throw new Error('expected ' + expected + ', actual ' + actual);
    return actual;
  });
}

quick.forEach(test);
const off = JSON.stringify({ on: false });
const legacy = { SIM_PACE_KNOBS: off, SIM_UNIT_KNOBS: off, SIM_SCOUT_KNOBS: off, SIM_MERIT_KNOBS: off };
digest('pre-wear legacy pool off', { ...legacy, SIM_LEGACY_CAREERS: '1', SIM_CAPPOOL_KNOBS: off }, 'f8b2beb949f935df0053e8a39aeb1799');
digest('pre-wear legacy pool on', { ...legacy, SIM_LEGACY_CAREERS: '1', SIM_CAPPOOL_KNOBS: JSON.stringify({ on: true }) }, '93523d6c9e9b0f677845b4ee4df82381');
digest('pre-wear default', { SIM_LEGACY_CAREERS: '1' }, 'c6166b07955a937bacbc395bb5c5d83b');
digest('legacy pool off', { ...legacy, SIM_CAPPOOL_KNOBS: off }, 'c098edfef444e8fe0e4643483ffbadf4');
digest('legacy pool on', { ...legacy, SIM_CAPPOOL_KNOBS: JSON.stringify({ on: true }) }, '746eaa4b261a4a3838c741d7e2ea7378');
digest('default', {}, '396fa88f8bdb426a1112affaac4d179c');
if (mode === '--full') extra.forEach(test);
console.log('verify_all: ' + passed + '/' + total + ' ok (' + elapsed(started) + ')');
