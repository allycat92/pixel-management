# C57 — 통합 회귀·결정성 원클릭 검증 러너 (`tools/sim/verify_all.js`)

- **기준 브랜치**: `origin/claude/dot-fantasy-management-game-saupju` (`7c845ce7`, C56 반영 완료)
- **납품 브랜치**: `origin/agent/codex-c57` (게임 본체 코드·텍스트 수정 금지 — `tools/sim/verify_all.js` 1개 파일 추가 전용)
- **담당**: Codex
- **목적**: 매 PR 병합 후검증을 단일 명령 `node tools/sim/verify_all.js` (또는 `--quick`)로 일관 실행·요약할 수 있는 크로스플랫폼(Windows PowerShell / Linux bash 동일 동작) 검증 러너를 추가한다.

## 필수 기능

1. **문법 검사 (`node --check`)**
   - `js/*.js` 및 `js/worlds/*.js`, `tools/sim/{bot,evil_path_test,cap_pool_test,cap_rumor_test,scout_test,morale_test,endings,battle}.js` 전체 문법 검사.
2. **회귀 테스트 실행**
   - `--quick` 모드 (기본값, 빠르고 자주 실행):
     - 문법 검사 + `evil_path_test.js` + `cap_pool_test.js` + `cap_rumor_test.js` + `scout_test.js` + 세계 2 양쪽 MD5 (`on:false` `f8b2beb949f935df0053e8a39aeb1799` / `on:true` `93523d6c9e9b0f677845b4ee4df82381`) 일치 확인.
   - `--full` 모드 (병합 게이트 전체 검증):
     - `--quick` 항목 전체 + `morale_test.js --bot` + `endings.js` + `battle.js 100`.
3. **결정성 MD5 비교**
   - `child_process.execFileSync`로 `SIM_CAPPOOL_KNOBS: JSON.stringify({ on: false })` 및 기본(`on:true`)을 실행해 Windows/Linux 따옴표 이슈 없이 정확히 비교.
   - 불일치 시 기대값·실측값을 함께 출력하고 종료 코드 1 반환.
4. **출력 형식**
   - 각 단계별 PASS/FAIL + 소요 시간(초) + 마지막 요약 줄 출력 (`verify_all: N/N ok (Xs)`).
   - 1건이라도 실패 시 비0 종료 코드 반환.

## 제약 및 통과 기준
- 게임 본체(`js/*.js`, `index.html`) 수정 금지.
- `node tools/sim/verify_all.js --quick` 및 `node tools/sim/verify_all.js --full` 모두 종료 코드 0 통과 확인.
- 납품 후 `origin/agent/codex`의 `docs/agents/queue.md`를 `REVIEW`로 갱신.
