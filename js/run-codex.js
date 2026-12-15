// UI-only archive. The simulator never reads or writes the player's codex.
'use strict';

const RunCodex = (() => {
  const key = 'pixel-guild-codex-v1';
  const hosts = { wingchurch: '천익 교단', heavencrown: '천명 왕국', heroes: '영웅 연합군' };
  const losses = { bankrupt: '파산', empty: '빈 길드' };
  const groups = ['captains', 'heroes', 'calamities', 'endings', 'hostForms', 'bosses'];

  const ended = (r, key) => r.endings.some(e => e.key === key);
  const victory = r => ended(r, 'dark_victory');
  const medals = [
    { id: 'dawn', title: '새벽을 지킨 길드', hint: '구원 결말 달성', test: r => ended(r, 'salvation') },
    { id: 'no_grave', title: '무덤 없는 행군', hint: '전사자 없이 구원 달성', test: r => ended(r, 'salvation') && r.fallen === 0 },
    { id: 'swift_dawn', title: '이른 새벽', hint: '전투 220일·굴림 120일 안에 구원 달성',
      test: r => r.endings.some(e => e.key === 'salvation' && e.day != null && e.day <= (r.resolve === 'battle' ? 220 : 120)) },
    { id: 'crowned', title: '대륙의 주인', hint: '제패 또는 해방 달성', test: r => ended(r, 'conquest') || ended(r, 'liberation') },
    { id: 'black_oath', title: '검은 서약', hint: '어둠의 승리 달성', hidden: true, test: victory },
    { id: 'wing_falls', title: '날개를 꺾다', hint: '천익 교단을 꺾고 어둠의 승리 달성', hidden: true,
      test: r => victory(r) && r.oath?.hostForm === 'wingchurch' },
    { id: 'crown_falls', title: '불의 왕관을 꺾다', hint: '천명 왕국을 꺾고 어둠의 승리 달성', hidden: true,
      test: r => victory(r) && r.oath?.hostForm === 'heavencrown' },
    { id: 'last_heroes', title: '마지막 영웅들', hint: '영웅 연합군을 꺾고 어둠의 승리 달성', hidden: true,
      test: r => victory(r) && r.oath?.hostForm === 'heroes' },
    { id: 'judged', title: '심판의 날', hint: '빛의 귀환 달성', hidden: true, test: r => ended(r, 'light_return') },
    { id: 'full_hall', title: '대장들의 전당', hint: '대장 8명 동시 보유', test: r => r.captains.joined.length >= 8 },
    { id: 'legend_merit', title: '전설의 공적', hint: '공적 4단 대장 2명 이상 합류', test: r => r.meritTiers[4] >= 2 },
    { id: 'full_staff', title: '빈 자리 없는 길드', hint: '명인을 포함해 스태프 7명 고용',
      test: r => r.staff?.n >= 7 && r.staff.top === 2 },
    { id: 's_rank', title: '재능의 집', hint: '성장 등급 S 대원 3명 이상 보유', test: r => r.unitTop?.S >= 3 },
    { id: 'patron', title: '보이지 않는 손', hint: '작전 10회 후원 또는 군자금 50,000금 헌납',
      test: r => r.sponsored >= 10 || r.donated >= 50000 },
    { id: 'chronicler', title: '연대기 기록자', hint: '숨은 기록 8개 이상 발견', test: r => r.truths >= 8 },
    { id: 'all_calamities', title: '다섯 재앙의 증인', hint: '여러 판에 걸쳐 재앙 5종 모두 목격', cross: true,
      test: (_, book) => CALAMITY_KEYS.length === 5 && CALAMITY_KEYS.every(k => Object.hasOwn(book.seen.calamities, k)) },
  ];

  function normalize(data) {
    const runs = Array.isArray(data?.runs) ? data.runs.filter(r => r && typeof r.run === 'string').slice(-30) : [];
    const seen = {};
    for (const group of groups) {
      const entries = data?.seen?.[group];
      seen[group] = entries && typeof entries === 'object' && !Array.isArray(entries) ? entries : {};
    }
    const earned = {};
    if (data?.medals && typeof data.medals === 'object' && !Array.isArray(data.medals)) {
      for (const { id } of medals) {
        const m = data.medals[id];
        if (typeof m?.run === 'string' && Number.isInteger(m.day)) {
          earned[id] = { run: m.run, day: m.day };
          if (count(m.at)) earned[id].at = m.at;
        }
      }
    }
    return { v: 1, runs, seen, medals: earned };
  }

  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const text = x => typeof x === 'string' && x.trim().length > 0;
  const count = x => Number.isSafeInteger(x) && x >= 0;
  const only = (x, fields) => object(x) && Object.keys(x).every(k => fields.includes(k));

  // Check the raw file before normalize can discard a damaged or unknown field.
  function decode(raw) {
    if (typeof raw !== 'string') return null;
    let data;
    try { data = JSON.parse(raw); } catch { return null; }
    if (!only(data, ['v', 'runs', 'seen', 'medals']) || data.v !== 1 ||
        !Array.isArray(data.runs) || !only(data.seen, groups)) return null;
    const keys = {
      captains: CAPTAIN_PHASES.flatMap(p => p.list), heroes: Object.keys(HEROES),
      calamities: CALAMITY_KEYS, endings: [...Object.keys(WORLD.endings), ...Object.keys(losses)],
      hostForms: Object.keys(hosts), bosses: Object.keys(BOSSES),
    };
    for (const group of groups) {
      if (group === 'bosses' && !Object.hasOwn(data.seen, group)) continue; // older v1
      const entries = data.seen[group];
      if (!only(entries, keys[group]) || !Object.values(entries).every(text)) return null;
    }
    const counts = ['day', 'poolSize', 'joined', 'heroes', 'staffCount', 'sponsored'];
    const fields = ['run', 'guildName', 'rank', 'resolve', 'ending', ...counts];
    for (const r of data.runs) {
      if (!only(r, fields) || !text(r.run) || !text(r.guildName) || !RANKS.some(x => x.name === r.rank) ||
          !['battle', 'roll'].includes(r.resolve) || !(r.ending === null || keys.endings.includes(r.ending)) ||
          !counts.every(k => count(r[k])) || !r.day || r.joined > r.poolSize) return null;
    }
    if (Object.hasOwn(data, 'medals')) { // v1 predates medals
      if (!only(data.medals, medals.map(m => m.id))) return null;
      for (const m of Object.values(data.medals)) {
        if (!only(m, ['run', 'day', 'at']) || !text(m.run) || !count(m.day) || !m.day ||
            (Object.hasOwn(m, 'at') && !count(m.at))) return null;
      }
    }
    return normalize(data);
  }

  function exportJson(opts) {
    // For manual recovery, keep the original bytes instead of downloading an empty book.
    try {
      const raw = localStorage.getItem(key);
      const book = decode(raw);
      if (!book && raw != null && opts?.preserveDamaged) return raw;
      return JSON.stringify(book || normalize());
    } catch { return opts?.preserveDamaged ? null : JSON.stringify(normalize()); }
  }

  function mergeBooks(current, incoming) {
    const runs = new Map();
    for (const r of [...current.runs, ...incoming.runs]) {
      if (!runs.has(r.run) || runs.get(r.run).day < r.day) runs.set(r.run, r);
    }
    current.runs = [...runs.values()].slice(-30);
    for (const group of groups) {
      current.seen[group] = { ...incoming.seen[group], ...current.seen[group] };
    }
    for (const [id, award] of Object.entries(incoming.medals)) {
      const first = current.medals[id];
      if (!first || (first.at != null && award.at != null && award.at < first.at)) current.medals[id] = award;
    }
    return current;
  }

  function importJson(raw, opts) {
    const mode = opts?.mode === undefined ? 'merge' : opts.mode;
    const incoming = decode(raw);
    const invalid = { ok: false, code: 'file', reason: '올바른 도감 파일 형식이 아닙니다.' };
    if (!incoming || !['merge', 'replace'].includes(mode)) return invalid;
    try {
      let book = incoming;
      if (mode === 'merge') {
        const local = { ...invalid, code: 'local' };
        let saved;
        try { saved = localStorage.getItem(key); } catch { return local; }
        const current = saved == null ? normalize() : decode(saved);
        if (!current) return local; // never silently replace unreadable local history
        book = mergeBooks(current, incoming);
      }
      localStorage.setItem(key, JSON.stringify(book));
      return { ok: true, runs: book.runs.length, medals: Object.keys(book.medals).length };
    } catch {
      return { ok: false, code: 'write', reason: '도감 파일을 저장하는 중 문제가 발생했습니다.' };
    }
  }

  function read() {
    const raw = localStorage.getItem(key);
    try { return normalize(JSON.parse(raw)); } catch { return normalize(); }
  }

  function load() {
    try { return read(); } catch { return normalize(); }
  }

  function record(ending) {
    try {
      const r = Game.runSummary();
      if (r.world !== 2) return;
      const entry = {
        run: r.run, ending: ending || r.over || null, day: r.day, guildName: r.guildName,
        rank: r.rank, poolSize: r.poolSize, joined: r.captains.joined.length, heroes: r.heroes.joined.length,
        staffCount: r.staffCount, sponsored: r.sponsored, resolve: r.resolve,
      };
      const book = read();
      const note = (group, k) => {
        if (k && !Object.hasOwn(book.seen[group], k)) book.seen[group][k] = r.run;
      };
      for (const k of r.captains.met) note('captains', k);
      for (const k of r.heroes.met) note('heroes', k);
      for (const c of r.calamities) note('calamities', c.key);
      for (const e of r.endings) note('endings', e.key);
      note('endings', entry.ending);
      for (const k of Object.keys(BOSSES)) if (Game.state.bossDefeated?.[k]) note('bosses', k);
      note('hostForms', r.oath?.hostForm);
      book.runs = book.runs.filter(old => old.run !== entry.run || old.ending !== entry.ending);
      book.runs.push(entry);
      book.runs = book.runs.slice(-30);
      for (const { id, test } of medals) {
        if (!book.medals[id] && test(r, book)) book.medals[id] = { run: r.run, day: r.day };
      }
      localStorage.setItem(key, JSON.stringify(book));
    } catch { /* Optional history must never block a report or a restart. */ }
  }

  function name(book, group, k) {
    if (!Object.hasOwn(book.seen[group], k)) return '???';
    const label = group === 'captains' ? CAPTAINS[k]?.name
      : group === 'heroes' ? HEROES[k]?.name
      : group === 'calamities' ? FACTIONS[k]?.name
      : group === 'hostForms' ? hosts[k] : WORLD.endings[k]?.title || losses[k];
    return typeof label === 'string' ? label : '???';
  }

  function medalList() {
    return medals.map(({ id, title, hint, hidden, cross }) => ({ id, title, hint, hidden: !!hidden, cross: !!cross }));
  }

  function medalsOf(run, book = load()) {
    return medals.filter(m => book.medals[m.id]?.run === run).map(m => m.id);
  }

  function render(root, el, { tools } = {}) {
    const r = Game.runSummary(), book = load();
    const line = text => el('p', { class: 'era-text small', text });
    const meta = x => [x.guildName, x.day + '일차', x.rank + '등급', x.resolve === 'battle' ? '전투' : '굴림'].join(' · ');
    const counts = x => '대장 합류 ' + x.joined + '/' + x.poolSize + ' · 영웅 합류 ' + x.heroes +
      ' · 스태프 ' + x.staffCount + ' · 작전 후원 ' + x.sponsored + '회';
    const current = el('section', { class: 'card era' },
      el('h3', { class: 'era-head', text: '이번 판 요약' }), line(meta(r)),
      line(counts({ ...r, joined: r.captains.joined.length, heroes: r.heroes.joined.length })),
      line('대장 이탈 ' + r.captains.lost.length + ' · 적 대장 ' + r.captains.foe.length +
        ' · 만난 영웅 ' + r.heroes.met.length + ' · 재앙 대두 ' + r.calamities.length + '회'));
    if (r.oath) current.append(line('서약을 맺은 날 · ' + r.oath.day + '일차'));
    const roles = r.staff?.roles.map(k => STAFF_ROLES[k]?.name).filter(Boolean).join(' · ');
    const top = r.staff?.top != null ? STAFF_GRADES[r.staff.top] : null;
    current.append(el('details', {},
      el('summary', { text: '단원과 스태프 · 운영 기록' }),
      r.unitTop ? line('성장 등급 S ' + r.unitTop.S + '명 · A ' + r.unitTop.A + '명') : null,
      r.staff ? line('스태프 ' + (roles || '없음') + (top ? ' (최고 ' + top + ')' : '')) : null,
      line('합류 대장 공적 · ' + Object.entries(r.meritTiers).map(([tier, n]) => tier + '단 ' + n + '명').join(' · ')),
      line('군자금 헌납 ' + goldNum(r.donated) + '금 · 성장 규칙 ' + (r.paceRule ? 'v' + r.paceRule : '구형'))));
    const past = el('section', { class: 'card era' },
      el('div', { class: 'codex-head' }, el('h3', { class: 'era-head', text: '지난 회차 도감' }), tools),
      line(book.runs.length ? '최근 ' + book.runs.length + '판 · 발견한 이름은 계속 남습니다.' :
        '판을 마치거나 새 게임을 시작하면 이 기기에 기록됩니다.'));
    const earned = Object.keys(book.medals).length;
    past.append(el('details', { class: 'guild-medals', open: !book.runs.length },
      el('summary', { text: '길드 훈장 ' + earned + '/' + medals.length }),
      medals.map(m => {
        const first = book.medals[m.id];
        if (!first && m.hidden) return line('??? · ???');
        return el('p', { class: 'era-text small' },
          el('b', { text: m.title }), ' · ' + m.hint,
          el('span', { class: first ? 'good' : 'muted', text: first ? ' · 획득 ' + first.day + '일차' : ' · 미획득' }),
          first?.run === r.run ? el('span', { class: 'chip small good', text: '이번 판' }) : null);
      })));
    function shelf(title, group, keys) {
      const names = keys.map(k => name(book, group, k));
      const found = names.filter(n => n !== '???').length;
      past.append(el('details', {}, el('summary', { text: title + '  ' + found + '/' + keys.length }),
        line(names.join(' · '))));
    }
    shelf('용병대장', 'captains', CAPTAIN_PHASES.flatMap(p => p.list));
    shelf('영웅', 'heroes', Object.keys(HEROES));
    shelf('재앙', 'calamities', CALAMITY_KEYS);
    shelf('결말', 'endings', [...Object.keys(WORLD.endings), ...Object.keys(losses)]);
    shelf('빛의 군세', 'hostForms', Object.keys(hosts));
    for (const x of book.runs.slice().reverse()) {
      const ending = x.ending ? name(book, 'endings', x.ending) : '엔딩 없음';
      past.append(el('details', {}, el('summary', { text: meta(x) + ' · ' + ending }), line(counts(x))));
    }
    root.append(el('div', { class: 'list history run-codex' }, current, past));
  }
  return { load, record, name, render, exportJson, importJson, medalList, medalsOf };
})();
