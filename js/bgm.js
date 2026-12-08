// 배경음악 (주인 12-07: 받은 4곡을 배경음악으로). 게임 상태·저장(s)과 무관 — 설정은 이 기기 localStorage 'pixel-guild-bgm' 에만 둔다.
// - 브라우저는 사람이 누르기 전 소리를 막으므로 첫 누름(pointerdown·keydown) 때 시작한다.
// - 4곡을 섞은 순서로 돌리고, 한 바퀴가 끝나면 다시 섞는다(방금 곡이 바로 다시 나오지 않게). 곡 끝에 이미 2초쯤 조용한 꼬리가 있어 잇기만 한다.
// - 탭·앱을 내리면 멈추고, 돌아오면 이어서 튼다. 메뉴에 켜기/끄기·음량·지금 곡(BGM.menuRow).
// - 시뮬레이션(tools/sim)은 이 파일을 읽지 않는다 (md5 관문과 무관).
'use strict';
const BGM = (() => {
  const TRACKS = [
    { file: 'assets/audio/bgm/riverbend.mp3', title: '강가의 아침' },
    { file: 'assets/audio/bgm/willow_gate.mp3', title: '버드나무 문의 아침' },
    { file: 'assets/audio/bgm/green_hills.mp3', title: '푸른 언덕의 아침' },
    { file: 'assets/audio/bgm/waking_valley.mp3', title: '깨어나는 골짜기' },
  ];
  const KEY = 'pixel-guild-bgm';
  const FADE_MS = 1200;
  let opt = { on: true, vol: 0.4 };
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && typeof v === 'object') opt = { on: v.on !== false, vol: Math.min(1, Math.max(0, Number(v.vol) >= 0 ? Number(v.vol) : 0.4)) }; } catch (e) { /* 기본값 */ }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(opt)); } catch (e) { /* 기억 못 해도 지금은 바뀐다 */ } };

  let audio = null, order = [], pos = -1, started = false, fadeTimer = 0, listeners = [];
  const notify = () => listeners.forEach((f) => { try { f(); } catch (e) { /* 창이 닫혔으면 무시 */ } });

  const shuffle = (last) => {
    const a = TRACKS.map((_, i) => i);
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    if (a.length > 1 && a[0] === last) [a[0], a[1]] = [a[1], a[0]];
    return a;
  };
  const fadeTo = (target, done) => {
    clearInterval(fadeTimer);
    if (!audio) return;
    const from = audio.volume, t0 = performance.now();
    fadeTimer = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / FADE_MS);
      audio.volume = from + (target - from) * k;
      if (k >= 1) { clearInterval(fadeTimer); if (done) done(); }
    }, 50);
  };
  const playCurrent = () => {
    if (!audio) return;
    audio.volume = 0;
    const p = audio.play();
    if (p && p.catch) p.catch(() => { started = false; });   // 아직 막혀 있으면 다음 누름에 다시
    fadeTo(opt.vol);
  };
  const next = () => {
    const last = pos >= 0 ? order[pos] : -1;
    pos++;
    if (pos >= order.length) { order = shuffle(last); pos = 0; }
    audio.src = TRACKS[order[pos]].file;
    playCurrent();
    notify();
  };
  const ensure = () => {
    if (audio) return;
    audio = new Audio();
    audio.preload = 'auto';
    audio.addEventListener('ended', next);
    audio.addEventListener('error', () => { setTimeout(() => { if (opt.on && started) next(); }, 1000); });
  };
  const start = () => {
    if (!opt.on || started || document.hidden) return;
    started = true;
    ensure();
    if (audio.src) playCurrent(); else next();
  };
  const stop = (fade) => {
    started = false;
    if (!audio) return;
    if (fade) fadeTo(0, () => audio.pause()); else { clearInterval(fadeTimer); audio.pause(); }
  };

  const kick = () => start();
  window.addEventListener('pointerdown', kick, true);
  window.addEventListener('keydown', kick, true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (started) { stop(false); started = 'away'; } }
    else if (started === 'away') { started = false; start(); }
  });

  const setOn = (on) => { opt.on = !!on; store(); if (opt.on) start(); else stop(true); notify(); };
  const setVol = (v) => { opt.vol = Math.min(1, Math.max(0, v)); store(); if (audio && started) { clearInterval(fadeTimer); audio.volume = opt.vol; } };
  const nowTitle = () => (audio && pos >= 0 ? TRACKS[order[pos]].title : '');

  // 메뉴 한 줄: [✓ 배경음악] 음량 막대 · 지금 곡 · 다음 곡 단추. UI.h.el 로 만든다.
  function menuRow(el) {
    const label = el('span', { class: 'small muted bgm-now' });
    const box = el('input', { type: 'checkbox', id: 'opt-bgm', checked: opt.on ? 'checked' : null, onchange: (e) => setOn(e.target.checked) });
    // Q69: 켜짐·꺼짐이 바뀔 때마다(꺼 둔 채 「다음 곡」을 눌러 켠 때도) 열린 메뉴의 체크와 지금 곡 글을 함께 맞춘다 (setOn·next → notify → paint)
    const paint = () => { box.checked = opt.on; label.textContent = opt.on ? (nowTitle() ? `♪ ${nowTitle()}` : '♪ 화면을 누르면 시작합니다') : '꺼짐'; };
    const vol = el('input', { type: 'range', id: 'opt-bgm-vol', min: 0, max: 100, step: 5, value: Math.round(opt.vol * 100), 'aria-label': '배경음악 음량',
      oninput: (e) => setVol(Number(e.target.value) / 100) });
    const skip = el('button', { class: 'btn small', type: 'button', text: '다음 곡', onclick: () => { if (!opt.on) setOn(true); else if (!started) start(); else next(); } });
    paint();
    listeners = listeners.filter((f) => f.el && f.el.isConnected);
    const f = () => paint(); f.el = label; listeners.push(f);
    return el('div', { class: 'bgm-row' },
      el('label', { class: 'row-inline option', for: 'opt-bgm' }, box, '배경음악'),
      el('div', { class: 'row-inline bgm-ctl' }, vol, skip),
      label);
  }

  return { start, stop, setOn, setVol, menuRow, nowTitle, get playing() { return !!audio && !audio.paused; }, get time() { return audio ? audio.currentTime : 0; }, get on() { return opt.on; }, get vol() { return opt.vol; }, TRACKS };
})();
