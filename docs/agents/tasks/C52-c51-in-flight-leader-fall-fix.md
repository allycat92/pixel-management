# C52-c51-in-flight-leader-fall-fix — Q141 FIX: 출격 중 원래 방어 맹주 완전 멸망 시 승리 귀환 엔딩 보장

- 담당: **Claude** (구현 — 2026-12-14 20:43 KST 주인 결정으로 Codex → Claude 이관)
- 배정: 총괄(Gemini) — 2026-12-14 (Dot `Q141` `8f4db397` FIX 후속)
- 기준 커밋: `origin/agent/codex-c51` (`1ea93cd8e9c457f9efde15db2c19dbfe5ccf835f`, PR #17)
- 납품 브랜치: `claude/c52-in-flight-leader-fall-fix` (또는 `agent/claude`) + 초안 PR 생성, `agent/claude`의 `docs/agents/reports/claude.md`(또는 작업 브랜치 보고)에 `REVIEW` 보고.

## 배경 (Q141 재현 결함)

- 이미 `oathCapital`(수도 공략)을 출격한 뒤 귀환 전에 원래 방어 세력(`c.target`, 예: 씨족)이 영지 0곳으로 완전 멸망하면, 일일 판정이 `s.oath.leader`를 새 최강 세력(예: 북부)으로 교체합니다.
- 그 뒤 출격 부대가 승리 귀환할 때 `currentOathCapital(c)`가 `c.target === oath.leader`에서 `false`를 반환해, 무영지 승리 분기에 진입하지 못하고 `dark_victory`가 열리지 않습니다.

## 총괄 결정 & 구현 명세

- **정책 확정**: 이미 출격한 `oathCapital` 최종 결전에서 승리 귀환했다면, 출격 도중 원래 방어 세력이 완전 멸망해 새 맹주가 섰더라도 **제3세력 땅은 그대로 보호(영지 이동 0)하면서 `dark_victory`를 열어 줍니다.**
- `js/contract.js` (`applyContractEffects`의 `oathCapital` 분기):
  - `won`이고 `!s.over && s.oath && c.issuer === s.oath.calamity && !this.calamitySlain(s.oath.calamity)`일 때:
    - `this.isDestroyed(c.target)`이면(출격 중 원래 방어 맹주 완전 멸망): **어떠한 영지도 이동시키지 않고** `if (this.oathPreparation().ready) this.oathEndingCheck(true);`로 `dark_victory`를 연다.
    - 그렇지 않고 `this.currentOathCapital(c)`이면 기존 C51 로직대로 `c.province` 또는 `oathCapitalProvince(c.target)`를 이전하고 `oathEndingCheck(true)` 호출.
  - *(주의: `cultQuestEligible(c)`의 `c.target === oath.leader` 조건은 그대로 유지해, 아직 출격 전인 옛 카드의 출격 차단은 C51 그대로 보존합니다.)*

## 검증 체크리스트

- `node --check` 변경 JS, `git diff --check`, `scout_test.js` 528/528, `morale_test.js --bot` 366/366, `battle.js 100` 400 불일치 0.
- 양쪽 MD5 일치(`on:false` `f8b2beb949f935df0053e8a39aeb1799` / `on:true` `93523d6c9e9b0f677845b4ee4df82381`).
- Node 재현: Q141과 동일하게 씨족 출격 → 출격 중 `redsand` 북부 양도 + 씨족 나머지 중립 양도(씨족 완전 멸망, `oath.leader`가 북부로 교체) → 승리 귀환 시 북부·중립 땅 모두 보호 + `dark_victory` 정상 진입 + 게시판 수도 공략 카드 0장 확인.
- 게임 브랜치 병합 및 에셋·모션 변경 금지.
