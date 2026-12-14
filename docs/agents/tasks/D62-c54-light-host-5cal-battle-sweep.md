# D62 — C54 반영 후 5대 재앙 전투 모드 빛의 군세 다양성·밸런스 스윕

- **대상 커밋**: `origin/claude/dot-fantasy-management-game-saupju` (`9d699e95`, C54+C55 반영 완료)
- **담당**: Dot (GPT)
- **목적**: `C54`의 빛의 군세 선택 규칙(봉인 천사 연결 + 나머지 3재앙 상대 잔여 국력 비교)이 실제 **전투 모드(`SIM_RESOLVE=battle`)** 5대 재앙 전체에서 어떤 군세 분포·승률·서약 후 경과일을 만드는지 독립 실측한다.

## 측정 조건
- 세계 2, 전투 모드, `SIM_OATH=1 SIM_OATH_CAL=rr SIM_RESOLVE=battle SIM_WORLD=2`, 시드 1–25 (각 재앙 5시드씩 총 25판, 최대 365일).
- 게임 코드는 수정하지 않는다(관측이 필요하면 원본 시뮬 실행 + 읽기 전용 임시 복사본 대조 방식 유지).

## 필수 보고 지표
1. **재앙별(5종) 집계표**:
   - 서약 재앙 (`beasts` / `demons` / `dead` / `blight` / `deep`) × 빛의 군세 형태 (`wingchurch` / `heavencrown` / `heroes`) 출현 건수
   - 재앙별 `dark_victory` 승수 / 파산 / 미종료
   - 재앙별 서약 후 경과일 (최소 / 중앙 / 최대)
2. **나머지 3재앙(`dead`, `blight`, `deep`) 상대 국력 비교 실측**:
   - 하늘의 문 개방 시점 `remaining('church')` vs `remaining('crown')` 분포 요약 — 여전히 왕국 편중이 남는지, 교단도 자연스럽게 선택되는지 확인.
3. **이상치/오류 점검**:
   - 콘솔 오류 수, 수도 소유권 불일치 수(0 유지 확인), 특이 실패/장기전 시드 원인 1줄 요약.

## 보고 형식
- `origin/agent/gpt-qa`의 `docs/agents/reports/gpt-qa.md`와 `docs/agents/queue.md`에 `REVIEW` 보고.
