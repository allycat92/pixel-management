# C60 — 굴림 모드 후원 작전 개방 (R1, Claude P2 설계 기반)

- **기준 브랜치**: `origin/agent/codex-c59` (`156c6622`, 4스위치 전면 활성화 기준)
- **납품 브랜치**: `origin/agent/codex-c60`
- **담당**: Codex
- **참고 설계**: `origin/claude/project-thread-kny3rk:docs/agents/reports/claude-p2-design-spec.md` 파트 1 (R1)

## 필수 구현 사항

1. **`js/contract.js` — `sponsorOpen()` 및 `sponsorOptions()` 굴림 모드 지원**
   - `sponsorOpen()`: `this.battleMode() &&` 제한을 제거해 굴림 모드에서도 동일한 개방 시점(재앙 대두 또는 `SPONSOR_OPEN_DAY` 150일)에 후원 작전이 열리도록 한다.
   - `sponsorOptions()`: 전투 모드 로직은 100% 유지하고, 굴림 모드(`!this.battleMode()`) 갈래를 추가한다:
     - 기준 용병단: `ownCompanies()` 중 단원이 있는 용병단을 `ownCompanyPower(co, members, 'hunt')` 내림차순 정렬한 최상위 1개.
     - 별 상한: `maxContractLevel()`.
     - 단계(band): `SPONSOR_ROLL_BANDS = [0.3, 0.5, 0.75]` 중 `successChance(card, units)`가 넘은 문턱 수 → 3 쉬움(≥75%) · 2 보통(≥50%) · 1 어려움(≥30%) · 0 목록 제외.
     - 각 단계별 최고 별 선택·비용(`SPONSOR_FEE`)·기한(`SPONSOR_DAYS`)·쿨다운(`SPONSOR_COOLDOWN`)·재앙 국력 하락(`SPONSOR_CAL_MOD`)·`nextId` 복원 미리보기(난수/상태 무변경)는 전투 모드와 동일 규칙 공유.
   - 기존 UI(`js/ui-tabs.js`의 「작전 후원」 버튼·`openSponsor` 창)는 `Game.sponsorOpen()` / `Game.sponsorOptions()`를 그대로 읽으므로 문구/UI 변경은 최소화한다.

2. **`tools/sim/bot.js` — 굴림 모드 `SIM_SINKS=sponsor` 허용**
   - `sponsor` sink에서 `!G.battleMode() ||` 제한 제거 (`SIM_SINKS=sponsor` 옵트인일 때만 실행되므로 기본 MD5 불변).

3. **전용 단위 테스트 추가 (`tools/sim/sponsor_roll_test.js` + `verify_all.js` `--quick` 편입)**
   - 굴림 모드에서 150일 미만/미대두 시 `sponsorOpen() === false`, 대두 또는 150일 이후 `true` 확인.
   - `sponsorOptions()` 미리보기 호출 전후 `state` 및 `nextId`·난수 무변경 확인.
   - 굴림 모드 후원 카드 생성·출격·귀환 승리 시 재앙 국력 감소(`SPONSOR_CAL_MOD`) 및 쿨다운 적용 확인.
   - 악의 길 서약 상태 등 기존 차단 조건 유지 확인.

## 통과 기준
- `node tools/sim/verify_all.js --quick` 전체 통과 (신규 기본 MD5 `769a76e7df99fe75f41c4346ad68389d` 및 구형 양쪽 MD5 모두 **바이트 동일** 유지).
- 납품 후 `origin/agent/codex`의 `docs/agents/queue.md`를 `REVIEW`로 갱신.
