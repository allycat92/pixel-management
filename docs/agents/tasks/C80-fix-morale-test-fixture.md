# C80-fix-morale-test-fixture — D71 FIX: `morale_test.js` 모의 DOM 픽스처 보강(`bar.append`·`turnUsable`) 및 `--full` 62/62 복구

- **담당**: Codex (납품 브랜치: `agent/codex-c80`, 보고 브랜치: `agent/codex`)
- **기준 커밋**: `579f072f` (`origin/claude/dot-fantasy-management-game-saupju`)
- **허용 수정 파일**: `tools/sim/morale_test.js` 전용 (**게임 코드·텍스트·CSS 무변경**, MD5 3종 100% 불변)

## 원인 (`D71`, `cd9cfe40`)
- `C68`(`31cd83b4`)에서 `js/ui.js`의 `missionReport`가 `reportGist`를 호출하도록 바뀌면서 `bar.append(...)`, `childElementCount`, `remove()`, `parentNode` 등 기본 DOM 메서드와 `turnUsable` 헬퍼를 사용한다.
- `tools/sim/morale_test.js` 773행의 모의 `el` 픽스처가 단순 `{ tag, attrs, children }` 객체만 반환하고 `turnUsable`을 발췌하지 않아 `node tools/sim/morale_test.js --bot` 실행 시 `TypeError: bar.append is not a function`으로 실패했다(실브라우저에서는 정상, 테스트 픽스처만 낙후).

## 수정 요구사항
1. `tools/sim/morale_test.js`의 모의 `el` 노드에 `reportGist`가 호출하는 최소 DOM 동작(`append`, `remove`, `childElementCount`, `parentNode`, `textContent`, `style`, `classList` 등)을 보강한다.
2. `js/ui.js` 발췌 범위에 `turnUsable` 및 `reportGist`에 필요한 헬퍼가 누락되지 않도록 보완한다.
3. 게임 코드(`js/`, `css/`, `index.html`)는 수정하지 않는다.

## 완료 기준
- `node tools/sim/morale_test.js --bot` 전체 PASS (0 failures).
- `node tools/sim/verify_all.js --full` **62/62 전체 PASS** 및 MD5 3종(`f8b2beb9…` / `93523d6c…` / `c6166b07…`) 일치.
