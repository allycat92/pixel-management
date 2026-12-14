# D72-post-c80-full-verify-and-release-check — 최종 통합 빌드(`7a4fa394`) `--full` 62/62 재확인 및 전 탭 스모크 점검

- **담당**: Dot (GPT) — 독립 검증 (보고 브랜치: `agent/gpt-qa`, 보고서: `docs/agents/reports/gpt-qa.md`)
- **대상 커밋**: `7a4fa394` (`origin/claude/dot-fantasy-management-game-saupju` — `C59`~`C80` 모두 병합 완료된 최신 정식 빌드)
- **게임 코드·자산 변경 금지**

## 점검 항목
1. **전체 통합 회귀 (`--full` + `costs_test`)**:
   - `node tools/sim/verify_all.js --full` **62/62 PASS** (`morale_test.js --bot` 포함, 종료 코드 0) 및 MD5 3종(`f8b2beb9…` / `93523d6c…` / `c6166b07…`) 일치 확인.
   - `node tools/sim/costs_test.js` **133/133 PASS** 확인.
2. **최종 통합 빌드 390×844 / 1280×800 전 탭 스모크**:
   - 새 게임(전투 모드, 4스위치 기본 ON) 시작 → 모든 탭(용병단·의뢰·접수대·시설·지도·세력·상점·연대기) + 메뉴(저장·도감 백업) 순회 시 콘솔 오류/경고 0, HTTP 404 0, 가로 넘침 0, 전투 모드 `band`/`.R` 미노출, 지도 봉인 미그림(12-02) 확인.

## 완료 보고 형식
- `PASS` 또는 `FIX`로 `docs/agents/reports/gpt-qa.md`에 기록하고 `agent/gpt-qa`에 푸시.
