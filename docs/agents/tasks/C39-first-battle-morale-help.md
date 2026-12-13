# C39 — 첫 전투 전 사기·의욕 도움말
담당 Codex, 기준 `2a35a85fcf3d27a063357060045603726e433cca`. [Q132 실제 화면 증거](https://github.com/allycat92/pixel-management/blob/d8f2ceffc7c8f5e81c4116d2fed0534fdbbc0057/docs/agents/reports/data/Q132-newcomer-morale-d30.md)의 첫째 개선만 구현한다. C38 PR #5나 Gemini A18을 기다리지 않는다.
- 첫 대장 선택의 도움말 앞부분과 첫 기호 전투의 '기호 설명' 상단에 짧은 두 정의를 둔다: 「전투 사기는 전투 중 우리 편과 적이 얼마나 버티는지를 보여 줍니다. 의욕은 단원 한 사람의 상태입니다.」 가능하면 이미 있는 정의를 새로 복제하기보다 앞쪽으로 옮긴다. 실제 첫 진입 화면에서 어디에 보이는지 기록한다.
- UI/안내 문구만. `js/ui.js`, `js/battle_symbols.js`만 허용. 싸움 룰·수치·저장·에셋·승계·실시간 소식은 건드리지 않는다. 안내 접기·펼치기 및 기존 입력 포커스 유지.
- 새 기본 판 바렌, 첫 전투, 390px·1280px에서 두 정의, 잘림/가림, 기존 접기·펼치기 확인. 문법 검사와 브라우저 오류 기록. 기준에서 분리한 worktree를 쓰고 기존 C38 제안은 바꾸지 않는다. 깨끗한 제안 브랜치 `agent/codex-c39`와 초안 PR, `agent/codex` 보고서에 `## C39-first-battle-morale-help — REVIEW`로 후보 SHA·증거·미확인을 기록. 정본 병합·배포 금지.
