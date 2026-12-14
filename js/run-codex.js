// UI-only archive. The simulator never reads or writes the player's codex.
'use strict';

const RunCodex = (() => {
  const key = 'pixel-guild-codex-v1';
  const hosts = { wingchurch: '천익 교단', heavencrown: '천명 왕국', heroes: '영웅 연합군' };
  const losses = { bankrupt: '파산', empty: '빈 길드' };
  const groups = ['captains', 'heroes', 'calamities', 'endings', 'hostForms'];

  function normalize(data) {
    const runs = Array.isArray(data?.runs) ? data.runs.filter(r => r && typeof r.run === 'string').slice(-30) : [];
    const seen = {};
    for (const group of groups) {
      const entries = data?.seen?.[group];
      seen[group] = entries && typeof entries === 'object' && !Array.isArray(entries) ? entries : {};
    }
    return { v: 1, runs, seen };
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
      note('hostForms', r.oath?.hostForm);
      book.runs = book.runs.filter(old => old.run !== entry.run || old.ending !== entry.ending);
      book.runs.push(entry);
      book.runs = book.runs.slice(-30);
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

  function render(root, el) {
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
      el('h3', { class: 'era-head', text: '지난 회차 도감' }),
      line(book.runs.length ? '최근 ' + book.runs.length + '판 · 발견한 이름은 계속 남습니다.' :
        '판을 마치거나 새 게임을 시작하면 이 기기에 기록됩니다.'));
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
  return { load, record, name, render };
})();
