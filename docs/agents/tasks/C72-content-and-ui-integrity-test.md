# C72-content-and-ui-integrity-test — 콘텐츠 교차 참조·스크립트 로드 순서·텍스트 무결성 회귀 테스트

- **담당**: Codex (납품 브랜치: `agent/codex-c72`, 보고 브랜치: `agent/codex`)
- **기준 커밋**: `b2b90821` (`origin/claude/dot-fantasy-management-game-saupju`)
- **성격**: 순수 테스트 스위트 추가 + `tools/sim/verify_all.js` 연결 (**게임 코드·텍스트·CSS·HTML 무변경**, MD5 3종 100% 불변)

## 배경
- 현재 `verify_all.js --quick`는 문법·기능 회귀·MD5 3종을 검증하지만, 향후 신규 콘텐츠 추가나 모듈 분리 시 발생할 수 있는 데이터 테이블 간 깨진 참조, `index.html` 스크립트 누락/순서 어긋남, 빈 한국어 문구/오타성 `undefined` 보간을 자동으로 막아 주는 통합 무결성 검사가 없다.

## 구현 요구사항

1. **`tools/sim/content_integrity_test.js` 신규 작성** (Node 전용, < 2초 내 종료, 외부 의존성 없음):
   - **그룹 1 — `index.html` 스크립트 로드 무결성**:
     - `index.html`의 모든 `<script src="js/...">` 파일이 실제 디스크에 존재하고 중복 로드가 없는지 확인.
     - 코어 시뮬레이션 모듈(`bot.js`가 로드하는 순서)이 `index.html`의 상대적 순서와 모순되지 않는지 확인(예: `evil_path.js`는 `faction.js` 뒤, `ui-evil.js`는 `ui.js` 뒤 등).
   - **그룹 2 — 세계 2 데이터 교차 참조 무결성**:
     - `CAPTAINS`: 모든 대장이 비어 있지 않은 `name`·유효한 `cls`(`CLASSES` 존재)·유효한 `faction`(있다면 `FACTIONS` 존재)·유효한 `region`/`home`(있다면 `PROVINCES`/`REGIONS` 존재) 보유.
     - `OATH_LIGHT_CAPTAINS` (`js/evil_path.js` 또는 `Game` 상수): 포함된 모든 대장 ID가 실제 `CAPTAINS`에 존재하는지 확인.
     - `PROVINCES`: 모든 영지가 유효한 `region`, `owner`(`FACTIONS` 존재), 양방향 또는 유효한 `adj` 인접 영지 ID를 가리키는지 확인.
     - `CALAMITIES`: 모든 재앙이 비어 있지 않은 `name`/`title`, 유효한 봉인/군세 참조를 갖는지 확인.
     - `SCOUT_RULES` 스태프 역할 7종 및 `ENDINGS`·`RunCodex` 도감/훈장 16종: 모든 항목이 비어 있지 않은 한국어 `title`/`name`/`hint`(또는 설명) 문자열을 보유하고 중복 ID가 없는지 확인.
   - **그룹 3 — 전투 모드 UI 정적 안전 가드**:
     - `js/ui.js`, `js/ui-tabs.js`, `js/ui-evil.js`에 대해 `index.html`과 동일한 전역으로 로드했을 때 문법·초기화 오류 없이 로드되는지(또는 최소 DOM 스텁으로 `RunCodex`/`UIEvil` 공개 API 존재) 확인.
     - `C59` 4스위치 기본 ON 상태에서 새 게임 생성 직후 `Game.runSummary()`가 `NaN`/`undefined` 문자열 없이 유효한 구조체를 반환하는지 확인.
2. **`tools/sim/verify_all.js` 연결**:
   - `--quick` 및 `--full` 모두에 `content_integrity_test.js`를 추가.

## 완료 기준
- 게임 코드(`js/`, `css/`, `index.html`) 무변경.
- `node tools/sim/content_integrity_test.js` 전체 PASS.
- `node tools/sim/verify_all.js --quick` 전체 PASS 및 MD5 3종(`f8b2beb9…` / `93523d6c…` / `c6166b07…`) 일치.
