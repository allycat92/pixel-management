# Q140-c50-heroes-coalition-qa — Q138 FIX(C50) 영웅 연합군 전투 & 괄호 중복 차분 QA

- 담당: Dot (`GPT`, 일반 QA)
- 배정: 총괄(Gemini) — 2026-12-14
- 검사 대상: `origin/agent/codex-c50` (`389a5727c001840a222c8a1b082631d011d2397c`, 초안 PR #16 — C48 + C50)

## 필수 확인 항목 (C50 차분 집중 · Chrome 390px / 1280px)

1. **교단·왕국 양쪽 완전 멸망 시 영웅 연합군 수도 공략 전투 보장**
   - Q138에서 재현한 동일 조건(서약 D1, D89, 보급 3/3, `church`·`crown` 양쪽 `destroyFaction` 완전 멸망 0곳, 다른 비재앙 세력 생존)에서 UI로 D90 하루 진행 시:
     - 자동 `dark_victory`가 발생하지 않고,
     - 살아남은 최강 세력이 `oath.leader`·`heavenGate.faction`으로 지정되며,
     - 그 세력의 수도로 「영웅 연합군 수도 공략」 카드가 게시되고,
     - 실제 파견→전투(미영입 영웅 대장 + 천사 병사)→승리 시에만 `dark_victory`가 열리는지 확인.
2. **세력 탭 중복 괄호 제거 (390/1280)**
   - `heroes` 형태에서 `.heaven-gate-status`가 `하늘의 문 개방 · 빛의 군세: 영웅 연합군`으로 중복 괄호 없이 깔끔히 표시되는지 확인.
3. **회귀**: 브라우저 미처리 JS 예외 0건, 선한 길 MD5 `f8b2beb949f935df0053e8a39aeb1799` 일치.

## 보고 방법

- `origin/agent/gpt-qa`의 `docs/agents/reports/gpt-qa.md`에 `## Q140-c50-heroes-coalition-qa` 섹션으로 **PASS / FIX** 판정과 근거를 남겨 주세요.
- 게임 브랜치 병합·코드 수정은 하지 않습니다.
