# C49-captain-random-pool — 트랙 2: 판마다 대장 랜덤 풀 (`s.capPool`)

- 담당: Codex (구현)
- 배정: 총괄(Gemini) — 2026-12-14 (주인 지시: 「1→2 진행」, 참고 `docs/plans/2026-12-09_captain_rumor_branch.md` 장기 방향)
- 기준 커밋: `origin/claude/dot-fantasy-management-game-saupju` (`b2e00434`)
  - *(C48과 수정 파일이 거의 겹치지 않으므로 `b2e00434` 기준으로 병렬 작업해 주세요.)*
- 납품 브랜치: `agent/codex-c49` + 초안 PR 생성, `origin/agent/codex`에 `REVIEW` 보고.

## 목표

새 게임(세계 2)을 시작할 때마다 시기(`early` / `mid1` / `mid2` / `late`)별로 등급·난이도 균형을 맞춰 **그 판에 등장하는 대장 풀(`s.capPool`)을 랜덤 추출**합니다. 풀에 들지 않은 대장은 그 판에 등장하지 않아, 매 회차 플레이마다 서로 다른 대장 조합을 만나게 됩니다.

## 구현 명세

1. **규칙 스위치 (`js/unit_rules.js`)**
   - `const CAP_POOL = { on: true, pick: { early: 4, mid1: 5, mid2: 5, late: 6 } };` (총 30명 중 시기별 4/5/5/6 = 20명 추출).
   - `if (typeof CAPPOOL_KNOBS !== 'undefined' && CAPPOOL_KNOBS) Object.assign(CAP_POOL, CAPPOOL_KNOBS);` (`CAP_RUMOR`와 동일한 노브 구조).
   - **결정론 보호**: `s.world >= 2 && CAP_POOL.on`인 새 게임에서만 활성화하며, 추출에는 반드시 **소금 주사위(`Stats.rng(Stats.mix(s.unitSalt || 1, 0x63706f6c))`)**를 사용해 `Math.random()`(세계 난수)을 단 한 번도 소비하지 않음.

2. **추출 및 풀 관리 (`js/captains.js`)**
   - `capPoolOn()`: `!!(this.state.world >= 2 && this.state.capPool)`
   - `inCapPool(key)`: `!this.state.capPool || STARTER_CAPTAINS.includes(key) || this.state.capPool.includes(key)`
   - `initCaptains()`에서 `s.world >= 2 && CAP_POOL.on`일 때 `s.capPool` 생성:
     - **스카우팅 안전장치**: 스카우팅 모드가 켜져 있을 때 `SCOUT_RULES.capScout.keys`(소문 대장 4명)가 각 해당 시기 풀에 반드시 포함되도록 먼저 고정.
     - **난이도 균형**: 각 시기(`ph.list`)에서 목표 수(`CAP_POOL.pick[ph.key]`)를 뽑되, 해당 시기에 tier 1–2(쉬움/보통) 대장이 있으면 최소 2명은 포함되도록 셔플 추출.
     - `s.capPool`에 들지 않은 대장은 `s.captains`에 넣지 않거나 명확히 제외해, 그 판의 과제·소문·영입·방문·봉인의 속삭임(`tbRecruit`)·맞수 판정에 일절 나타나지 않게 함.
   - **하위 호환 & 가드**:
     - 구형 저장(`s.capPool` 없음) 또는 `CAP_POOL.on === false`일 때는 `inCapPool(key)`가 항상 `true` → 기존 30명 전체 활성 그대로 유지.
     - `fillNewCaptains()`가 `s.capPool` 밖의 대장을 다시 채워 넣지 않도록 `if (!this.inCapPool(k)) return;` 가드 필수.
     - `apartRivals(key)`가 풀 밖 대장을 맞수 목록에 끼워 넣지 않도록 `inCapPool` 필터 적용 (맞수 중 한쪽만 풀에 뽑혀도 정상 동작, 둘 다 뽑히면 기존 맞수 갈림길 유지).
     - `checkCaptains()`, `capRumor*`, `capScout*`, 접수대 카운트(「아직 소문 없는 대장 k명」) 등 `CAPTAIN_PHASES`를 순회하는 모든 곳이 풀 밖 대장에서 예외 없이 건너뛰도록 점검.

3. **UI 반영 (`js/ui-tabs.js` 등)**
   - 12-09 주인 결정 준수: 소문 전에는 이름·직업·소재지·조건을 계속 숨기고 **수만** 표시.
   - 「아직 소문 없는 대장 k명」이 풀에 든 대장 수(예: `early` 4명 등) 기준으로 정확히 표시되도록 확인.
   - 새 게임 초기화 시 `s.capPool`이 새 `unitSalt`로 새로 뽑히고, 저장·불러오기 후에도 같은 `s.capPool`이 그대로 유지되는지 확인.

## 검증 체크리스트 (2026-12-14 총괄 보완 — `4cc2d52d` 질의 답변)

- `node --check` 변경 JS 파일 전체, `git diff --check` 공백 오류 0.
- `morale_test.js --bot` 366/366, `battle.js 100` 400건 불일치 0, `scout_test.js`(있다면) 통과.
- **결정론 MD5 검증 (2가지 모두 확인)**:
  1. **기존 MD5 보존**: `CAP_POOL.on = false` (`SIM_CAPPOOL_KNOBS='{"on":false}'`)에서 `SIM_JSON=1 node tools/sim/bot.js 6 200` → **`f8b2beb949f935df0053e8a39aeb1799` 완전 일치**.
  2. **기본 켬(`CAP_POOL.on = true`) 결정론**: 동일 시드 2회 재실행 시 JSON MD5 완전 일치 및 새 기준 MD5를 보고서에 기록. (또한 `tools/sim/bot.js`에 `SIM_CAPPOOL_KNOBS` 환경변수 지원을 `SIM_CAPRUMOR_KNOBS`와 같은 방식으로 추가.)
- **세계 2(`SIM_WORLD=2`) 시드 1–12 Node 측정**:
  - 시드별로 서로 다른 20명(`early` 4 / `mid1` 5 / `mid2` 5 / `late` 6) 추출 확인.
  - 스카우팅 소문 대장 4명 누락 0건.
  - **난이도 균형 규칙 확정**: 각 시기에서 `Math.min(2, tier12Count)`명 이상 tier 1–2 포함 (현행 후반 `late` 9명은 tier 1–2가 0명이므로 후반은 자동 제외).
  - 200일 이상 봇 주행에서 풀 밖 대장 소문·합류·JS 오류 0건, 구형 저장(`s.capPool` 없음) 로드 시 30명 유지 확인.
- 게임 브랜치 병합 및 에셋·모션 변경 금지.
