// 진입점
'use strict';

// Q69 두 탭 되감김: 브라우저에서만 저장 지킴이를 켠다 (js/game.js save — 시뮬레이터·봇은 켜지 않는다).
// 같은 저장을 연 다른 탭이 저장하면 이 탭을 낡은 탭으로 표시하고 더는 저장하지 않는다 (알림 창은 js/ui.js).
// storage 이벤트는 쓴 탭에는 오지 않는다. 보관 칸(Q68)·배경음악·기호 범례 같은 다른 키는 무시하고, 저장 원문이 이 탭이 본 것과 같으면(같은 값을 다시 쓴 경우) 그대로 둔다
Game.tabGuard = true;
window.addEventListener('storage', (e) => {
  try { if (e.storageArea && e.storageArea !== localStorage) return; } catch (err) { return; }
  if (e.key !== null && e.key !== SAVE_KEY) return;   // key null = 다른 탭이 저장소를 통째로 비움
  if (Game.tabChanged()) Game.markTabStale();
});

window.addEventListener('DOMContentLoaded', () => {
  const start = () => {
    Game.yearTurns = true;
    // 주소 스위치: ?resolve=battle 이면 전투가 결과를 정하는 모드, ?resolve=roll 이면 예전 확률 판정 (저장에 남는다)
    const params = new URLSearchParams(location.search);
    const rq = params.get('resolve');
    // 새 게임은 전투 판정으로 시작한다 (주인 2026-11-27: 통과한 것들을 본게임에). 이어 하는 저장은 저장된 방식 그대로
    if (!Game.load()) {
      Game.newGame(rq === 'roll' ? 'roll' : 'battle');
      // 옛 대륙(세계 1)의 저장은 이어 하지 않는다 (주인 2026-12-02, js/game.js load): 첫 대장 고르기 앞에 한 번 알린다 (저장과 함께 남는다)
      // Q68: 저장 형식이 다른 저장·깨진 저장·불러오다 오류 난 저장도 같은 자리에 알린다. 원문을 보관 칸에 옮겼을 때만 「보관해 두었습니다」
      // Q115: 원문을 보관 칸에 옮겨 다시 읽어 확인하지 못했으면(Game.holdRaw — 공간 부족·두 칸 참) 새 게임은 메모리에만 연다.
      // 원래 저장 키는 지우지도 덮지도 않는다 (아래 save 와 그 뒤 모든 저장을 Game.save 가 거절) — 무엇을 할지는 js/ui.js showHeldSave 가 묻는다
      const rj = Game.rejectedSave;
      if (rj && Game.holdRaw == null) {
        const at = rj.day != null ? `(${rj.day}일차)` : '';
        const head = rj.reason === 'oldWorld' ? ['옛 대륙', '옛 대륙의 저장은 더 이상 이어 할 수 없습니다. 새 에르덴 대륙에서 새로 시작합니다.']
          : rj.reason === 'version' ? ['이어 할 수 없는 저장', `이 저장${at}은 지금 게임과 저장 형식이 달라 이어 할 수 없습니다. 새 게임을 시작합니다.`]
          : rj.reason === 'corrupt' ? ['읽을 수 없는 저장', '저장이 손상되어 읽을 수 없습니다. 새 게임을 시작합니다.']
          : ['불러오지 못한 저장', `이 저장${at}을 불러오는 중 문제가 생겨 이어 할 수 없습니다. 새 게임을 시작합니다.`];
        // Q115: 여기 오는 것은 보관을 확인한 때뿐이다 (보관하지 못한 때는 위 holdRaw — 원문을 그대로 두고 js/ui.js showHeldSave)
        const kept = '원래 저장은 지우지 않고 이 기기에 따로 보관해 두었습니다. 메뉴의 「보관한 옛 저장 내려받기」로 파일로 받아 둘 수 있습니다.';
        Game.state.pendingReports.unshift({ special: 'news', title: head[0], factions: [], text: `${head[1]}\n${kept}` });
      }
      Game.save();
    }
    if (rq === 'battle' || rq === 'roll') {
      Game.setResolve(rq); Game.save();
      // 주소 스위치는 한 번만 적용하고 주소에서 지운다: 다시 불러와도 메뉴에서 바꾼 방식이 되돌아가지 않게
      params.delete('resolve');
      const q = params.toString();
      try { history.replaceState(null, '', location.pathname + (q ? `?${q}` : '') + location.hash); } catch (e) { /* 주소를 못 바꿔도 게임은 그대로 */ }
    }
    // 이 창에서 '새 게임'을 누를 때의 방식 (주소 ?resolve=roll 로 연 창만 예전 확률 판정)
    UI.init({ newMode: rq === 'roll' ? 'roll' : 'battle' });
    Scene.init(document.getElementById('scene'));
    UI.render();
    try {
      const key = 'pixel-guild-import-note';
      const raw = sessionStorage.getItem(key);
      if (raw) {
        sessionStorage.removeItem(key);
        const note = JSON.parse(raw);
        if (note.day === Game.state.day && note.guild === Game.state.guildName) {
          UI.toast('‘' + note.guild + '’ ' + note.day + '일차 저장을 불러왔습니다.');
        }
      }
    } catch { /* Session storage is optional. */ }
  };
  // 일러스트 목록을 먼저 받아 온다 (없거나 늦으면 1.5초 뒤 도트로 시작)
  Promise.race([Art.load(), new Promise((r) => setTimeout(r, 1500))]).then(start, start);
});
