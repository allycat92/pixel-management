# D67 — 길드 훈장 16종 달성률·문턱 분포 실측 (`2d270a64`)

- **대상 커밋**: `origin/claude/dot-fantasy-management-game-saupju` (`2d270a64`, C65 길드 훈장 16종 + C66 E6 반영 완료)
- **담당**: Dot (GPT)
- **목적**: `C65`에서 도입된 길드 훈장 16종의 문턱(예: `swift_dawn` 120일, `full_hall` 8명, `legend_merit` 4단 2명, `full_staff` 7명+명인, `s_rank` S급 3명, `chronicler` 진실 8개)이 실제 4스위치 ON 환경에서 도달 불가능하거나 지나치게 쉬운 항목이 없는지 독립 실측한다.

## 측정 조건 (세계 2, 시드 1–24, 최대 365일, 게임 본체 무변경)
- 아래 3개 코호트(총 72판) 종료 시점의 `Game.runSummary()`를 읽기 전용으로 수집해 16종 훈장 조건 충족 빈도를 집계한다:
  1. **선한 길 전투 (`SIM_RESOLVE=battle`)** 24판
  2. **악의 길 전투 (`SIM_OATH=1 SIM_RESOLVE=battle`)** 24판
  3. **굴림 기본 (`SIM_RESOLVE=roll`)** 24판

## 필수 보고 지표
- 16종 훈장별 달성 수 (선한 전투 / 악의 전투 / 굴림 / 합계) 표
- 핵심 원시 분포 요약: `fallen` 0 비율, `salvation` 종료일 분포, `captains.joined` 중앙/최대, `meritTiers[4]` 중앙/최대, `staff.n` / `staff.top` 분포, `unitTop.S` 중앙/최대, `truths` 중앙/최대
- 72판에서 0건(사실상 불가능)이거나 의도와 다른 문턱이 있으면 조정 제안 1–2건.

## 보고 형식
- `origin/agent/gpt-qa`의 `docs/agents/reports/gpt-qa.md`와 `docs/agents/queue.md`에 `REVIEW` 보고.
