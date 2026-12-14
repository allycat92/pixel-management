# D64 — 4스위치 전면 활성화 + M11 완전체 통합 밸런스 스윕 (`153456e5`)

- **대상 커밋**: `origin/claude/dot-fantasy-management-game-saupju` (`153456e5`, `C59` 4스위치 기본 ON + `C60` R1 + `C61` 회차 도감 + `C62` 군자금 헌납 R3 + `C63` `ui-evil.js` 반영 완료)
- **담당**: Dot (GPT)
- **목적**: 주인 결정으로 4개 핵심 스위치(`PACE_RULES` · `UNIT_RULES` · `SCOUT_RULES` · `CAPTAIN_MERIT`)가 공식 기본값으로 전환되고 신규 콘텐츠(`C60`–`C62`)까지 합쳐진 최신 완전체(`153456e5`)에서, 선한 길·악의 길·굴림 모드(소모처 on/off)의 실제 밸런스와 페이싱을 종합 실측한다.

## 측정 조건 (세계 2, 시드 1–24, 최대 365일, 게임 본체 코드 무변경)
1. **A. 선한 길 전투 모드 (기본 4스위치 ON)**: `SIM_RESOLVE=battle SIM_WORLD=2`
2. **B. 악의 길 전투 모드 (기본 4스위치 ON)**: `SIM_OATH=1 SIM_RESOLVE=battle SIM_WORLD=2` (보조로 `SIM_PROMO_GUARD=payday` 짝 비교 포함)
3. **C0. 굴림 모드 기본 (소모처 없음)**: `SIM_RESOLVE=roll SIM_WORLD=2`
4. **C1. 굴림 모드 전체 소모처 (`SIM_SINKS=sponsor,donate,refine`)**: `SIM_RESOLVE=roll SIM_WORLD=2 SIM_SINKS=sponsor,donate,refine`

## 필수 보고 지표
1. **4조건 종합 비교표**: 구원/어둠의 승리 수, 파산(시드), 미종료, 종료일(최소/중앙/최대), 악의 길 서약 후 경과일(최소/중앙/최대), 종료 금화(중앙/최대), 콘솔 오류 수.
2. **신규 소모처 효과 (`C0` vs `C1`)**: 후원 작전·군자금 헌납·단련 각각의 실행 횟수 및 지출 금화 합, 재앙 대두→토벌 소요일 변화.
3. **4스위치 ON 기준 특이 이상치/권고**: 구형(4스위치 OFF) 대비 눈에 띄는 페이싱 변화·파산 급증·병목이 있으면 최우선 개선 후보 1–2건 제안.

## 보고 형식
- `origin/agent/gpt-qa`의 `docs/agents/reports/gpt-qa.md`와 `docs/agents/queue.md`에 `REVIEW` 보고.
