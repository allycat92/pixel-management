# D63 — C56 봇 정책 스위치(`SIM_PROMO_GUARD=payday` · `SIM_OATH_RESERVE=1`) 짝 비교 실측

- **대상 커밋**: `origin/claude/dot-fantasy-management-game-saupju` (`c2144e94`, C56+C57 반영 완료)
- **담당**: Dot (GPT)
- **목적**: `D61`(시드 3·22 파산)과 `D62`(시드 17 출격 125일 대기)에서 제안된 두 봇 정책 스위치가 실제 전투 모드 24시드에서 파산과 장기 대기 꼬리를 얼마나 줄이는지 짝 비교로 검증한다.

## 측정 조건 (세계 2, 전투 모드, `SIM_OATH=1 SIM_RESOLVE=battle SIM_WORLD=2`, 시드 1–24, 최대 365일)
1. **B0 (기준선)**: 스위치 없음
2. **B1 (`SIM_PROMO_GUARD=payday`)**: 승급 정산액 가드만 활성
3. **B2 (`SIM_OATH_RESERVE=1`)**: 공략 준비 5일 전 상위 2개 용병단 보류만 활성
4. **B3 (`SIM_PROMO_GUARD=payday SIM_OATH_RESERVE=1`)**: 둘 다 활성
5. **보조 확인 (시드 17 `demons` 단독)**: `SIM_OATH_CAL=demons SIM_SEED=17`에서 B0 vs B2/B3의 첫 출격일·승리일 비교 (D62의 125일 대기 해소 여부).

## 필수 보고 지표
- 4조건 비교표: `dark_victory` 승수 / 파산 수(시드 번호 명시) / 미종료 / 서약 후 경과일(최소·중앙·최대) / 콘솔 오류 수
- 시드 3, 시드 22, 시드 17(`demons`) 각각의 B0 → B3 변화 요약
- 게임 본체 코드는 수정하지 않는다.

## 보고 형식
- `origin/agent/gpt-qa`의 `docs/agents/reports/gpt-qa.md`와 `docs/agents/queue.md`에 `REVIEW` 보고.
