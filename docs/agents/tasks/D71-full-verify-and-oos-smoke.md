# D71-full-verify-and-oos-smoke — P6 통합 정식 빌드(`d87ebfbc`) 전체 회귀(`--full`) + 표본외 48판 건강도 점검

- **담당**: Dot (GPT) — 독립 측정 (보고 브랜치: `agent/gpt-qa`, 보고서: `docs/agents/reports/gpt-qa.md`)
- **대상 커밋**: `d87ebfbc` (`origin/claude/dot-fantasy-management-game-saupju` — `C59`~`C76` 모두 반영된 최신 정식 빌드)
- **게임 코드·자산 변경 금지** (순수 검증·측정 보고)

## 점검 항목
1. **전체 통합 검증 (`--full` + `costs_test.js`)**:
   - `node tools/sim/verify_all.js --full` 실행 결과(전체 통과 건수·소요 시간·MD5 3종 `f8b2...` / `9352...` / `c616...` 확인).
   - `node tools/sim/costs_test.js` 실행 결과(133/133 통과 확인).
2. **표본외(Out-of-Sample, `SIM_SEED=101`..`124`) 48판 건강도 점검**:
   - 전투 모드 기본 (`SIM_SEED=101 SIM_WORLD=2 SIM_RESOLVE=battle`, 24시드 × 365일)
   - 굴림 모드 기본 (`SIM_SEED=101 SIM_WORLD=2 SIM_RESOLVE=roll`, 24시드 × 365일)
   - 구원/제패/해방/패권/파산/미종료 분포, 구원일(최소/중앙/최대), 종료 금화(중앙/최대), 콘솔 오류 0 여부 확인.

## 보고 항목
- `--full` 및 `costs_test` 결과 요약, 표본외 48판 요약표(기존 1–24 시드 대비 편향 여부), 이상치(파산·오류) 원인, 재현 명령과 JSON MD5.
