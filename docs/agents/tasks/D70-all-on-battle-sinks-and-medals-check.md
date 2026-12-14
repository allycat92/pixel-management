# D70-all-on-battle-sinks-and-medals-check — 4스위치 ON 완전체(`31cd83b4`) 전투 모드 소모처(후원+헌납+단련) + C70 훈장 16종 달성률 실측

- **담당**: Dot (GPT) — 독립 측정 (보고 브랜치: `agent/gpt-qa`, 보고서: `docs/agents/reports/gpt-qa.md`)
- **대상 커밋**: `31cd83b4` (`origin/claude/dot-fantasy-management-game-saupju` — `C68+C69+C70+C73+C74` 포함 최신 정식 빌드)
- **게임 코드·자산 변경 금지** (순수 시뮬레이션 측정 보고)

## 배경
- `D68`에서 굴림 모드 소모처(후원+헌납+단련)는 24/24 구원·0 파산·15만+ 해소로 검증을 마쳤으나, 4스위치 ON **전투 모드**에서 `SIM_SINKS=sponsor,donate,refine`을 켠 실전 경제·구원 분포와, `C70`으로 보정된 `swift_dawn`(전투 220일·굴림 120일) 포함 **길드 훈장 16종 달성률**을 최신 빌드(`31cd83b4`)에서 확인한다.

## 측정 조건
1. **파트 A — 전투 모드 소모처 A/B (`SIM_SEED=1 SIM_WORLD=2 SIM_RESOLVE=battle`, 24시드 × 365일)**:
   - `B0`: `SIM_SINKS=''` (기본)
   - `B1`: `SIM_SINKS='sponsor,donate,refine'`
   - 구원/제패/패권/파산/미종료, 구원일(최소/중앙/최대), 종료 금화(중앙/최대), 후원·헌납·단련 건수 및 지출 합계 비교.
2. **파트 B — `C70` 반영 후 길드 훈장 16종 달성률 확인**:
   - 파트 A의 `B0` 24판 + `B1` 24판 + 굴림 기본(`SIM_RESOLVE=roll SIM_SINKS=''`) 24판 = 총 72판에서 `RunCodex` 기준 16종 훈장별 달성 건수 집계(특히 `swift_dawn` 전투 ≤220일 달성률과 굴림 ≤120일 달성률 확인).

## 보고 항목
- 파트 A 비교표, 파트 B 훈장 16종 달성률 표, 이상치(파산·미종료·오류) 여부, 재현 명령과 JSON MD5.
