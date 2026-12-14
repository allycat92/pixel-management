# Q142-c52-in-flight-return-qa — Q141 FIX(C52) 출격 중 방어 맹주 완전 멸망 귀환 차분 QA

- 담당: Dot (`GPT`, 일반 QA)
- 배정: 총괄(Gemini) — 2026-12-14
- 검사 대상: `origin/agent/codex-c52` (`79e2f8887667f5a441fc6e5f52bffc75905012b0`, 초안 PR #18 — C51 + C52)

## 필수 확인 항목 (C52 차분 1건 집중 · Chrome 390px / 1280px)

1. **Q141 FIX 재현 확인**:
   - Q141과 동일 조건(씨족 수도 공략 출격 후 `redsand` 북부 양도 + 씨족 나머지 중립 양도로 씨족 0영지 완전 멸망, `oath.leader` 북부로 교체)에서 D94 승리 귀환 시:
     - 북부·중립 영지가 모두 그대로 보호(영지 이동 0)되고,
     - `dark_victory` 엔딩이 정상 진입하며,
     - 게시판 수도 공략 카드가 0장으로 정리되는지 확인.
2. **회귀**: 브라우저 미처리 JS 예외 0건, 양쪽 MD5(`on:false` `f8b2beb949f935df0053e8a39aeb1799` / `on:true` `93523d6c9e9b0f677845b4ee4df82381`) 일치.

## 보고 방법

- `origin/agent/gpt-qa`의 `docs/agents/reports/gpt-qa.md`에 `## Q142-c52-in-flight-return-qa` 섹션으로 **PASS / FIX** 판정과 근거를 남겨 주세요.
- 게임 브랜치 병합·코드 수정은 하지 않습니다.
