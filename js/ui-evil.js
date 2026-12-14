// 악의 길 전용 화면. 보고서 순서와 모달 종료 처리는 UI가 맡는다.
'use strict';

const UIEvil = (() => {
  const { el } = UI.h;
  const { openModal, confirmBox } = UI;

  function oathReport(slot, { finishSlot, presentSlot }) {
    const choose = (key) => { if (Game.answerOath(key)) finishSlot(); else presentSlot(slot); };
    const seals = Game.oathSeals();
    if (Game.state.oath || Game.state.over || !seals.length) return finishSlot();
    return openModal(el('div', { class: 'report' },
      el('h3', { text: '돌이킬 수 없는 서약' }),
      el('p', { text: '추종 세력의 전령이 따를 재앙과 그 봉인을 고르라고 합니다. 서약하면 기존 세력은 길드를 적으로 봅니다.' }),
      el('div', { class: 'oath-options' },
        seals.map((z) => el('button', { class: 'btn danger guard', text: `${FACTIONS[z.holds].name} · ${z.name}`,
          onclick: () => confirmBox(`${FACTIONS[z.holds].name}에 서약할까요? 이 선택은 되돌릴 수 없습니다.`, () => choose(z.holds)) })),
        el('button', { class: 'btn', text: '거절한다', onclick: () => choose(null) }))), true);
  }

  function darkTradeButton({ closeModal, render }) {
    const s = Game.state;
    return !s.oath ? el('button', { class: 'btn guard', text: '어둠의 거래', disabled: Game.canDarkTrade() ? null : 'disabled',
      onclick: () => confirmBox('어둠의 거래로 금화 30을 받고 타락을 10 올릴까요? 거래는 7일에 한 번 할 수 있습니다.', () => {
        if (Game.darkTrade()) { closeModal(); render(); }
      }) }) : null;
  }

  function factionStatus(root) {
    const s = Game.state;
    const corruption = Game.corruption();
    if (s.oath) {
      const prep = Game.oathPreparation();
      const fallen = s.oath.leader && Game.isDestroyed(s.oath.leader);
      const time = prep.daysLeft ? ` · 준비 기간 ${prep.daysLeft}일 남음` : '';
      const supplies = `보급 지원 ${prep.supply}/${prep.need}${time}`;
      const progress = !s.oath.leader ? '대항 맹주가 정해지면 수도 공략을 준비할 수 있습니다.'
        : fallen ? `대항 맹주 멸망 · ${Game.oathEnemy() ? supplies : `준비 기간 ${prep.daysLeft}일 남음`}`
          : prep.ready ? `${Game.oathCapitalTitle()} 가능` : `수도 공략 준비: ${supplies}`;
      root.append(el('p', { class: 'small muted oath-status',
        text: `서약: ${FACTIONS[s.oath.calamity].name} · 되돌릴 수 없음${s.oath.leader ? ` · 대항 맹주: ${FACTIONS[s.oath.leader].name}` : ''}` }),
      el('p', { class: 'small oath-preparation', text: progress }));
      const gate = s.heavenGate;
      if (gate) root.append(el('p', { class: 'small heaven-gate-status',
        text: `하늘의 문 개방 · 빛의 군세: ${gate.name}${gate.leader === gate.name ? '' : ` (${gate.leader})`}` }));
    }
    if (corruption > 0) {
      root.append(el('p', { class: 'small muted corruption-status',
        text: `타락 ${corruption}/100 · 추종 세력 ${s.cultContact ? '접촉' : '미접촉'}` }));
    }
  }

  return { oathReport, darkTradeButton, factionStatus };
})();
