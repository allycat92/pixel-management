# D68 — C67 반영 후 굴림 모드 소모처(C0 vs C1) 및 이른 새벽 분포 재확인 (`494f3510`)

- **대상 커밋**: `origin/claude/dot-fantasy-management-game-saupju` (`494f3510`, C67 굴림 `sealGate` R2 정식 반영)
- **담당**: Dot (GPT)
- **목적**: `C67`(굴림 R2, 48/48 구원) 정식 반영 후, 굴림 모드에서 ① 소모처 3종(`SIM_SINKS=sponsor,donate,refine`)의 실제 사용·파산·구원일 영향과 ② `swift_dawn`(이른 새벽) 훈장의 굴림 구원일 분포를 확인한다.

## 측정 조건 (세계 2, `SIM_RESOLVE=roll SIM_WORLD=2`, 시드 1–24, 최대 365일, 게임 본체 무변경)
1. **C0 (기본 소모처 없음)**
2. **C1 (`SIM_SINKS=sponsor,donate,refine`)**
3. **C2 (`SIM_SINKS=refine` 단독)**

## 필수 보고 지표
- 3조건 비교표: 구원 / 파산 / 미종료 / 구원일(최소·중앙·최대) / 종료 금화(중앙·최대) / 각 소모처 실행 횟수·지출 합
- 굴림 `salvation` 종료일 중 `<= 120일`, `<= 150일`, `<= 170일` 도달 건수 (이른 새벽 굴림 문턱 확정 근거)

## 보고 형식
- `origin/agent/gpt-qa`의 `docs/agents/reports/gpt-qa.md`와 `docs/agents/queue.md`에 `REVIEW` 보고.
