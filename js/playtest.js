// 시험판 전용 (테스트플레이 창구 — tools/playtest/build.sh 가 만든 시험판 index.html 만 이 파일을 읽는다. 저장소의 index.html 은 읽지 않는다)
//  1. 새 규칙(PACE_RULES, paceRule 8 — 영웅 개편·사천왕 결전·큰 봉인 준비·패권 섬멸전·중후반 레벨 속도(명성 절반·등급 체류))을 켠다: 이 창에서 만드는 새 게임부터. 이어 하는 저장은 그 판의 규칙 그대로
//  2. 위 막대에 「시험」 단추: 지금 판의 규칙 표시, 결전 직전 저장 불러오기(봇이 새 규칙으로 키워 사천왕 결전 의뢰가 걸린 날), 새 규칙으로 새 게임
//  3. 스카우팅 영입 (js/scout.js, docs/plans/2026-12-07_scouting_recruit.md P1 — 아직 기본 끔): 주소 끝에 ?scout=1 을 붙여 열거나 「시험」 창의
//     「스카우트 영입으로 새 게임」 단추로 켠다. 켠 뒤 만드는 새 게임부터 (그 판 저장에 s.scoutRule 이 남아 다음에 열어도 스카우팅 판). 이어 하는 다른 판은 그대로.
//     단추는 그 새 게임 한 판에만 켜고 곧바로 주소가 정한 값(?scout=1 이면 켬, 아니면 끔)으로 되돌린다 — 뒤이은 「새 규칙으로 새 게임」·메뉴의 새 게임은
//     주소에 ?scout=1 이 없으면 스카우팅 없는 판이다 (12-07 검토: 스위치가 창 안에서 켜진 채 남아 비교하려던 판이 둘 다 스카우팅 판이 되던 것)
'use strict';
if (typeof PACE_RULES !== 'undefined') PACE_RULES.on = true;
// 유닛 개성화 v2 (성장률 값 0–120·F~S·특성 칸 2, 12-05) 도 새 게임부터 켠다
if (typeof UNIT_RULES !== 'undefined') UNIT_RULES.on = true;
// 스카우팅 영입 (P1·P2): ?scout=1 일 때만 새 게임부터 켠다 (기본은 끔 — P2 48판 측정 12-08 에서 D60 잔고·구원 날 등 선 넷이 넘어 켜지 않음, 계획 §11 「P2 측정」)
// 대장 영입 이벤트: 주인 답 받음 (12-08, §6.4.2 — 영입 시험, 마지막 시험을 통과한 날 합류) — 스카우팅 기본 꺼짐은 별개 결정
const SCOUT_AT_LOAD = /[?&]scout=1(?:&|$)/.test(location.search);
if (typeof SCOUT_RULES !== 'undefined' && SCOUT_AT_LOAD) SCOUT_RULES.on = true;

window.addEventListener('DOMContentLoaded', () => {
  const SAVE = 'pixel-guild-save-v4';   // js/game.js SAVE_KEY
  const bar = document.getElementById('menu-btn');
  if (!bar) return;
  const btn = document.createElement('button');
  btn.className = 'btn small';
  btn.type = 'button';
  btn.textContent = '시험';
  btn.title = '테스트플레이 도구';
  bar.parentNode.insertBefore(btn, bar);

  const ruleText = () => {
    const s = Game.state;
    if (!s) return '불러온 판 없음';
    const r = s.paceRule || 0, u = (s.unitRule === 2 ? ' · 유닛 개성화 있음' : ' · 유닛 개성화 없음') + (s.scoutRule ? ' · 스카우트 영입 있음' : ' · 스카우트 영입 없음');
    return (r >= 8 ? `새 규칙 판 (paceRule ${r}: 영웅 개편·사천왕 결전·패권 섬멸전·중후반 레벨 속도 2차(명성 절반·등급 체류) 있음)` : r >= 6 ? `새 규칙 판 (paceRule ${r}: 영웅 개편·사천왕 결전·패권 섬멸전·중후반 레벨 속도 1차 있음, 2차(명성 절반·등급 체류) 없음 — 새 게임을 시작해야 보입니다)` : r === 5 ? `새 규칙 판 (paceRule 5: 영웅 개편·사천왕 결전·패권 섬멸전 있음, 중후반 레벨 속도 없음 — 새 게임을 시작해야 보입니다)` : r >= 4 ? `새 규칙 판 (paceRule ${r}: 영웅 개편·사천왕 결전 있음, 섬멸전 없음 — 새 게임을 시작해야 보입니다)` : `옛 규칙 판 (paceRule ${r || '없음'}: 영웅 개편·사천왕 결전 없음 — 새 게임을 시작해야 보입니다)`) + u;
  };
  const restart = (raw) => {
    try { Battle.stop(); } catch (e) { /* 전투 화면이 없으면 그대로 */ }
    if (raw) { localStorage.setItem(SAVE, raw); if (!Game.load()) { UI.toast('저장을 불러오지 못했습니다.'); return; } }
    else { Game.clearSave(); Game.newGame('battle'); Game.save(); }
    Game.emit(); UI.closeModal();   // 새 게임의 첫 대장 고르기 창 등 열려 있던 창을 닫고 다시 그린다 (새 판이면 render 가 다시 연다)
  };
  const loadNearFinal = () => {
    fetch('playtest/near_final.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
      .then((raw) => { restart(raw); UI.toast('결전 직전 저장을 불러왔습니다. 의뢰 게시판의 「최종 결전」을 확인하세요.'); })
      .catch(() => UI.toast('결전 직전 저장 파일을 받지 못했습니다.'));
  };
  const { el } = UI.h;
  btn.addEventListener('click', () => {
    const s = Game.state;
    UI.openModal(el('div', {},
      el('h2', { text: '테스트플레이 도구' }),
      el('p', { class: 'small', text: `지금 판: ${ruleText()}${s ? ` · ${s.day}일째` : ''}` }),
      el('p', { class: 'small muted', text: '이 시험판은 새 게임을 늘 새 규칙으로 만듭니다. 「닫기」 말고 아래 단추는 모두 지금 저장을 지웁니다.' }),
      // 단추 넷: 좁은 화면에서 글자를 쪼개지 않고 줄을 바꾼다 (.modal-actions.wrap)
      el('div', { class: 'modal-actions wrap' },
        el('button', { class: 'btn', text: '새 규칙으로 새 게임', onclick: () => UI.confirmBox('지금 저장을 지우고 새 규칙으로 새 게임을 시작할까요?', () => {
          if (typeof SCOUT_RULES !== 'undefined') SCOUT_RULES.on = SCOUT_AT_LOAD;
          restart(null);
        }) }),
        typeof SCOUT_RULES !== 'undefined' ? el('button', { class: 'btn', text: '스카우트 영입으로 새 게임', onclick: () => UI.confirmBox('지금 저장을 지우고 스카우트 영입(시험 중)을 켠 새 규칙으로 새 게임을 시작할까요?', () => {
          SCOUT_RULES.on = true;
          try { restart(null); } finally { SCOUT_RULES.on = SCOUT_AT_LOAD; }   // 이 한 판만 (판의 규칙은 s.scoutRule 이 지킨다)
        }) }) : null,
        el('button', { class: 'btn', text: '결전 직전 저장 불러오기', onclick: () => UI.confirmBox('지금 저장을 지우고, 사천왕 결전 의뢰가 막 걸린 시험 저장을 불러올까요?', loadNearFinal) }),
        el('button', { class: 'btn primary', text: '닫기', onclick: UI.closeModal }))));
  });
});
