# C73-save-export-import-core — 세이브 JSON 내보내기·불러오기 코어 API 및 안전성 회귀 테스트

- **담당**: Codex (납품 브랜치: `agent/codex-c73`, 보고 브랜치: `agent/codex`)
- **기준 커밋**: `c0b8b116` (`origin/claude/dot-fantasy-management-game-saupju`)
- **성격**: `js/game.js` 백업/복원 코어 API + `tools/sim/save_compat_test.js` 회귀 테스트 추가 (**UI·CSS·시뮬레이션 엔진 무변경**, MD5 3종 100% 불변)

## 배경
- 브라우저 로컬 저장(`localStorage`)에 저장된 장기 캠페인 세이브를 플레이어가 백업·이전할 수 있도록 안전한 JSON 내보내기/불러오기 코어 API를 먼저 구축한다(UI 버튼 연결은 `C68`~`C70` 병합 및 `P6` 설계 반영 후 후속 일감에서 연결).

## 구현 요구사항

1. **`js/game.js` 공개 API 2종 추가**:
   - **`Game.exportSaveJson()`**:
     - 현재 진행 중인 `Game.state`가 있으면 기존 `Game.save()`와 동일한 직렬화 규칙(세계 2 메타 포함)으로 JSON 문자열을 반환한다. 진행 중인 상태가 없으면 `null` 반환.
     - 부작용(상태 변형·RNG 소비·`localStorage` 덮어쓰기) 없음.
   - **`Game.importSaveJson(raw)`**:
     - `raw`가 문자열이 아니거나 JSON 파싱 실패, 필수 필드(`mercs`/`companies`/`day` 등) 누락, 또는 **세계 1(구형 미지원) 세이브**인 경우 기존 `Game.state`와 `localStorage`를 **절대 덮어쓰지 않고** `{ ok: false, reason: '<자연스러운 한국어 사유>' }` 반환.
       - 예: `'올바른 저장 파일 형식이 아닙니다.'`, `'이전 버전(세계 1) 저장은 불러올 수 없습니다.'`
     - 유효한 세계 2 세이브인 경우 기존 `Game.load()`의 마이그레이션·보정 경로를 그대로 재사용해 로드하고 `localStorage`에 반영한 뒤 `{ ok: true, day: Game.state.day, guild: Game.state.guildName || '' }` 반환.
     - 로드 도중 예외가 발생하면 기존 `localStorage` 및 `Game.state`를 안전하게 복구(롤백)하고 `{ ok: false, reason: '저장 파일을 읽는 중 문제가 발생했습니다.' }` 반환.
2. **`tools/sim/save_compat_test.js` 회귀 테스트 그룹 추가**:
   - 정상 세계 2 세이브 내보내기 → 다른 판 진행 → `importSaveJson` 왕복 복원 일치 검증(일차·금화·대장·스카우트/스태프·서약 상태 보존).
   - 손상 JSON / 빈 문자열 / 비객체 / 필수 필드 누락 / 세계 1 세이브 입력 시 `{ ok: false, reason }` 반환 및 기존 진행 상태·`localStorage` 무손상 검증.

## 완료 기준
- `js/ui.js`, `js/ui-tabs.js`, `css/style.css`, `js/run-codex.js` 무변경(`C68`~`C70`과 충돌 0).
- `node tools/sim/save_compat_test.js` 전체 PASS.
- `node tools/sim/verify_all.js --quick` 전체 PASS 및 MD5 3종(`f8b2beb9…` / `93523d6c…` / `c6166b07…`) 일치.
