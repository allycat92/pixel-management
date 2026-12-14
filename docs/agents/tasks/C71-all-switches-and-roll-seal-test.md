# C71-all-switches-and-roll-seal-test — 4스위치 기본 ON 교차 동작 + C67 굴림 큰 봉인 경계값 회귀 테스트

- **담당**: Codex (납품 브랜치: `agent/codex-c71`, 보고 브랜치: `agent/codex`)
- **기준 커밋**: `494f3510` (`origin/claude/dot-fantasy-management-game-saupju`)
- **성격**: 순수 테스트 스위트 추가 + `tools/sim/verify_all.js` 연결 (**게임 코드·텍스트·CSS 무변경**, MD5 3종 100% 불변)

## 배경
- `C59`에서 4개 핵심 스위치(`PACE_RULES`, `UNIT_RULES`, `SCOUT_RULES`, `CAPTAIN_MERIT`)를 기본 ON으로 전환했고, `C67`에서 굴림 모드 전용 `sealGate.rollClauses`(`[[3,2,36,35],[5,2,34,0]]`)를 도입했다.
- 향후 리팩터링·신규 기능 추가 시 4스위치 상호작용(예: `CAPTAIN_MERIT` 보상 숙련병의 `UNIT_RULES` v2 `gv` 부여 누락)이나 굴림/전투 `sealGate` 분기 회귀를 즉시 잡아낼 전용 결정적 테스트가 필요하다.

## 구현 요구사항

1. **`tools/sim/all_switches_test.js` 신규 작성** (Node 전용, < 2초 내 종료, 비종료/외부 의존성 없음):
   - **그룹 1 — 4스위치 기본값 확인**: 새 게임 생성 시 `PACE_RULES.on`, `UNIT_RULES.on`, `SCOUT_RULES.on`, `CAPTAIN_MERIT.on` 모두 `true` 확인.
   - **그룹 2 — 굴림 vs 전투 `sealGate` 경계값 (`C67`)**:
     - `s.resolve === 'roll'`에서 `Game.sealReadiness()`가 `rollClauses`(`[[3,2,36,35],[5,2,34,0]]`)를 사용하는지 검증.
     - `s.resolve === 'battle'`에서 `clauses`(`[[3,2,52,45],[5,2,50,0]]`)를 사용하는지 검증.
     - 직속 5개 단(최상급, 평균 34 + 주력 3개 평균 36·대장 35) 구성 시 굴림은 준비 완료(`ready: true`), 전투는 미충족(`ready: false`) 확인.
     - 굴림에서 평균 33 또는 대장 34 등 1레벨 미달 경계에서 `ready: false` 확인.
     - 직속 5개 단(최상급, 평균 50 + 주력 3개 평균 52·대장 45) 구성 시 전투·굴림 모두 `ready: true` 확인.
   - **그룹 3 — `CAPTAIN_MERIT` + `UNIT_RULES` v2 상호작용 (`C59`)**:
     - 공적 보상 숙련병 지급 경로 실행 시 생성된 용병이 유효한 v2 성장값(`gv` 및 기질/성격 필드)을 보유하는지 확인.
   - **그룹 4 — `SCOUT_RULES` + `PACE_RULES` 기본 활성 확인**:
     - 새 게임 상태에서 스카우트 지부·스태프 고용 슬롯(최대 7)이 열려 있고, `PACE_RULES.on` 기준 등급 심사(`exam`)·`sealGate`가 활성 상태임을 확인.
2. **`tools/sim/verify_all.js` 연결**:
   - `--quick` 및 `--full` 모두에서 `tools/sim/all_switches_test.js`가 자동 실행되도록 추가.

## 완료 기준
- 게임 코드(`js/`, `css/`, `index.html`) 무변경.
- `node tools/sim/all_switches_test.js` 전체 PASS.
- `node tools/sim/verify_all.js --quick` 전체 PASS 및 MD5 3종(`f8b2beb9…` / `93523d6c…` / `c6166b07…`) 일치.
