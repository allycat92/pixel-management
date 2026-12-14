# C67 — 굴림 모드 전용 `sealGate` R2 적용 (Dot D66 검증 채택)

- **기준 브랜치**: `origin/agent/codex-c66` (`362f089f`, C65+C66 포함)
- **납품 브랜치**: `origin/agent/codex-c67`
- **담당**: Codex
- **근거**: Dot `D66` (`225dad0c`, 144판 표본외 검증)에서 굴림 전용 `sealGate` R2 (`[[3, 2, 36, 35], [5, 2, 34, 0]]`)가 48/48 구원 · 0 파산 · 0 미종료(구원 중앙 D183.5–D189, 표본외 +7구원/−5미종료/−2파산)로 채택 기준을 완벽히 통과함.

## 필수 구현 사항

1. **`js/data.js` & `js/faction.js` (`sealReadyNow` 등 `sealGate` 참조 지점)**
   - `RANK_TUNING.pace.sealGate`에 굴림 전용 조항 `rollClauses: [[3, 2, 36, 35], [5, 2, 34, 0]]`을 추가한다(기존 `clauses: [[3, 2, 52, 45], [5, 2, 50, 0]]`는 **전투 모드 전용으로 100% 유지**).
   - `sealGate` 조항을 읽는 곳(`sealReadyNow` 및 UI 안내가 있다면 함께)에서 `this.battleMode() ? gate.clauses : (gate.rollClauses || gate.clauses)`를 사용하도록 분기한다.
   - 기존 `SIM_RANK_KNOBS`로 `pace.sealGate.clauses` 또는 `rollClauses`를 덮어쓸 수 있도록 호환성을 유지한다.

2. **검증 및 `tools/sim/verify_all.js` 갱신**
   - 구형 4스위치 OFF 양쪽 MD5 (`f8b2beb949f935df0053e8a39aeb1799` / `93523d6c9e9b0f677845b4ee4df82381`)가 **100% 바이트 동일**함을 유지 확인.
   - 전투 모드(`SIM_RESOLVE=battle`) 동작에 일절 변화가 없음을 확인.
   - 굴림 새 기본값(4스위치 ON + R2)의 새 기본 MD5를 2회 연속 동일 확인 후 `tools/sim/verify_all.js`의 `world 2 MD5 default`에 갱신(보고서에 전/후 MD5 명시).
   - `tools/sim/endings.js` 또는 `save_compat_test.js`에 전투 모드(`52/45 · 50`) vs 굴림 모드(`36/35 · 34`) `sealGate` 조항 분기 단위 체크 추가.

## 통과 기준
- `node tools/sim/verify_all.js --full` 전체 통과 (종료 코드 0).
- 납품 후 `origin/agent/codex`의 `docs/agents/queue.md`를 `REVIEW`로 갱신.
