# C53-fix-c49-sim-tests-and-split-evil-path — C49 회귀 테스트 2건 복구 & `js/evil_path.js` 안전 분리

- 담당: Codex (구현)
- 배정: 총괄(Gemini) — 2026-12-14 (Claude `P1` 설계서 `origin/claude/project-thread-kny3rk` `025e6402` 기반)
- 기준 커밋: `origin/claude/dot-fantasy-management-game-saupju` (`f1537e33`, C51+C52 병합 완료)
- 납품 브랜치: `agent/codex-c53` + 초안 PR 생성, `origin/agent/codex`에 `REVIEW` 보고.

## 목표 (2단계, 행동 변경 0)

Claude `P1` 설계서(`025e6402:docs/agents/reports/claude-p1-design-spec.md`)의 검증된 설계대로:
1. **C49 이후 깨진 기존 시뮬레이션 테스트 2건 복구**
2. **M9 악의 길 메서드를 `js/evil_path.js`로 행동 불변(바이트 동일) 분리**

## 구현 명세

### 1. C49 이후 테스트 2건 복구 (게임 로직 변경 금지, 테스트 파일만 수정)
- `tools/sim/endings.js:1817` (`tiebreak-paths`): `s.captains[k]`가 20명 풀 밖이라 `undefined`일 때 멈추는 문제 → 풀에 없는 키 건너뛰기(`if (!cs) continue`) 또는 해당 시나리오에 `CAPPOOL_KNOBS` 처리해 `node tools/sim/endings.js` 전부 통과.
- `tools/sim/cap_rumor_test.js:96`: `s.captains[k].status` `undefined` 문제 → 풀 반영(또는 `CAPPOOL_KNOBS: { on: false }` 명시 + 풀 켬 테스트 보완)으로 `node tools/sim/cap_rumor_test.js` 전부 통과.

### 2. `js/evil_path.js` 안전 분리 (동작 변경 0 — 로직·주석·식별자 임의 변경 금지)
- 기준 `f1537e33`에서 아래 M9 악의 길 메서드 **24개** + 상수 `const OATH_SUPPLY_NEED = 3, OATH_PREP_DAYS = 89;`를 새 파일 `js/evil_path.js` (`Object.assign(Game, { ... });`)로 이동하고 원래 파일에서 제거:
  - `js/game.js`: `canDarkTrade`, `darkTrade`, `corruption`, `addCorruption`
  - `js/contract.js`: `cultBoard`
  - `js/faction.js`: `OATH_SUPPLY_NEED`/`OATH_PREP_DAYS`, `openCultContact`, `oathSeals`, `calamitySlain`, `queueOath`, `answerOath`, `oathEnemy`, `chooseOathLeader`, `oathPreparation`, `lightPowersFallen`, `strongestOathEnemy`, `chooseLightHostForm`, `openHeavenGate`, `oathCapitalTitle`, `oathEndingCheck`, `oathCapitalProvince`, `currentOathCapital`, `cultQuestEligible`, `sabotageSeal`, 그리고 `endingDaily`의 `if (s.oath) { ... }` 본문을 `oathDaily()`로 추출(`endingDaily`에는 `if (s.oath) return this.oathDaily();`).
- **로더 일괄 갱신 (`contract.js` 바로 뒤)**:
  - `index.html` (`<script src="js/evil_path.js"></script>`)
  - `tools/sim/bot.js` (`FILES` 배열)
  - 파일 목록을 직접 가진 스크립트: `tools/sim/kit_sweep.js`, `tools/sim/gait_probe.js`, `tools/sim/measure/d2-company5-runs.cjs`, `d3-company5-runs.cjs`, `d4-company5-runs.cjs`, `d3-kit.cjs`
  - `docs/agents/reports/data/D54-term-consistency.cjs` 보호 목록에 `js/evil_path.js` 추가.

## 검증 게이트 (모두 통과 필수)

1. `node --check` 변경 JS 전체, `git diff --check` 공백 오류 0.
2. 중복 정의 검사: 이동한 24개 함수 및 `OATH_SUPPLY_NEED`/`OATH_PREP_DAYS`가 `js/evil_path.js`에만 존재.
3. **선한 길 MD5 2종 일치**:
   - `SIM_JSON=1 SIM_CAPPOOL_KNOBS='{"on":false}' node tools/sim/bot.js 6 200 | md5sum` → `f8b2beb949f935df0053e8a39aeb1799`
   - `SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum` → `93523d6c9e9b0f677845b4ee4df82381`
4. **악의 길 바이트 동일성**: 기준 `f1537e33`과 후보에서 `SIM_JSON=1 SIM_OATH=1 SIM_RESOLVE=battle SIM_WORLD=2 node tools/sim/bot.js 24 365 | md5sum` **완전 일치** 확인.
5. **전체 테스트 통과**:
   - `node tools/sim/endings.js` (전부 통과!)
   - `node tools/sim/cap_rumor_test.js` (전부 통과!)
   - `node tools/sim/scout_test.js` (528/528)
   - `node tools/sim/morale_test.js --bot` (366/366)
   - `node tools/sim/battle.js 100` (400건 불일치 0)
- 게임 브랜치 병합 및 에셋·모션 변경 금지.
