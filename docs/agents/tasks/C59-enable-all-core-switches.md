# C59 — 핵심 기능 스위치 4종 정식 기본 활성화 (`PACE_RULES` · `UNIT_RULES` · `SCOUT_RULES` · `CAPTAIN_MERIT`)

- **기준 브랜치**: `origin/claude/dot-fantasy-management-game-saupju` (`7e8f685a`, C58 반영 완료)
- **납품 브랜치**: `origin/agent/codex-c59`
- **담당**: Codex
- **주인 결정 (2026-12-14 22:13 KST)**: "스카우트 영입·길드 스태프·유닛 개성화·후반 성장·대장 공적 4개 스위치를 전부 켜고, 저게 적용된 방향으로 진행해줘."

## 필수 변경 사항

1. **4개 기능 스위치 기본값 `on: true` 전환**
   - `js/classes.js`: `PACE_RULES.on = true` (`rule: 8` 유지)
   - `js/unit_rules.js`: `UNIT_RULES.on = true` (`v: 2` 유지)
   - `js/unit_rules.js`: `SCOUT_RULES.on = true` (`staff.on: true`, `capEvent.on: true` 유지)
   - `js/content.js`: `CAPTAIN_MERIT.on = true`
   - 기존 `*_KNOBS` 오버라이드(`PACE_KNOBS`, `UNIT_KNOBS`, `SCOUT_KNOBS`, `MERIT_KNOBS`, `CAPPOOL_KNOBS`)로 개별 `on: false` 재현은 그대로 유지한다.

2. **기존 테스트 및 `tools/sim/verify_all.js` 갱신**
   - `verify_all.js`:
     - 구형 기본값(4스위치 `on:false` + `CAP_POOL.on:false` / `on:true`)의 기존 MD5(`f8b2beb949f935df0053e8a39aeb1799` / `93523d6c9e9b0f677845b4ee4df82381`)가 레거시 노브 지정 시 여전히 바이트 동일함을 유지 검증.
     - **새 기본값(4스위치 모두 `on:true` + `CAP_POOL.on:true`)**의 결정성 MD5를 새로 측정·고정해 `verify_all.js`에 추가(2회 연속 실행 동일 확인).
   - `evil_path_test.js`, `cap_pool_test.js`, `cap_rumor_test.js`, `scout_test.js`, `save_compat_test.js`, `morale_test.js --bot`, `endings.js`, `battle.js 100` 중 새 기본값 전환으로 기대치가 달라지는 항목이 있다면 게임 로직 오류가 아닌지 먼저 확인한 뒤(로직 버그가 있으면 보고/수정), 테스트만 정합화한다.

3. **구형 세이브 호환 확인**
   - `save_compat_test.js`에서 스위치 꺼짐 상태로 저장된 구형 세계 2 세이브 로드 및 새 기본값(4스위치 켜짐) 세이브 왕복 모두 정상 통과 확인.

## 통과 기준
- `node tools/sim/verify_all.js --full` 전체 통과 (종료 코드 0).
- 보고서에 새 기본값 MD5와 `verify_all --full` 결과를 명시하고, `origin/agent/codex`의 `docs/agents/queue.md`를 `REVIEW`로 갱신.
- (납품 후 Dot 실브라우저 QA `Q144` 통과 즉시 게임 브랜치에 자동 병합)
