# C62 — 재앙기 군자금 헌납 (R3, Claude P2 3-A 기반)

- **기준 브랜치**: `origin/agent/codex-c61` (`02022fac`, 4스위치 ON + R1 + 회차 도감 반영)
- **납품 브랜치**: `origin/agent/codex-c62`
- **담당**: Codex
- **참고 설계**: `origin/claude/project-thread-kny3rk:docs/agents/reports/claude-p2-design-spec.md` 파트 3-A (군자금 헌납 R3)

## 필수 구현 사항

1. **엔진 규칙 (`js/faction.js` 또는 `js/contract.js` — 난수 미사용)**
   - **열림 조건 (`warChestOpen()`)**: 큰 재앙 대두 중(`!!s.calamity`) · `!s.oath` · `!s.over` (전투·굴림 모드 공용; 소재해만 있을 때는 미노출).
   - **수혜 세력 목록 (`warChestTargets()`)**: 최대 3개 — `warsOf(s.calamity)`에 속하고 `willHire(f)` · `!FACTIONS[f].neutral` · 보유 영지 1개 이상. 국력 내림차순 → `FACTION_KEYS` 순(결정적, 난수 없음).
   - **헌납 단계 (`WAR_CHEST_TIERS`)**:
     - 소: 3,000금 → 재앙 `mod -2`, 대상 세력 평판 `+3`
     - 중: 8,000금 → 재앙 `mod -5`, 대상 세력 평판 `+6`
     - 대: 20,000금 → 재앙 `mod -10`, 대상 세력 평판 `+10`
   - **쿨다운 & 재앙별 상한**: 7일 쿨다운(`s.warChest.cd`), 재앙당 누적 `mod` 감소 상한 `-20` (재앙 키별 `s.warChest.given[cal] = { gold, mod }` 기록 → 두 번째 다른 재앙 대두 시 상한 별도 적용).
   - **저장 및 호환**: `s.warChest` 없으면 빈 객체 취급(구형 세이브 호환), `s.stats.donated` 누계 기록, `Game.runSummary()`에도 `donated` 포함.
   - **평판 적용**: `changeStanding(f, +n, out, false)` 기존 명성 보정·감쇠 규칙 사용.

2. **UI (`js/ui-tabs.js` — 세력 탭 재앙 패널 아래 버튼 1개 + 모달)**
   - `warChestOpen()`일 때 재앙 패널 아래 「군자금 헌납」 버튼 노출 → 클릭 시 `openSponsor`와 같은 형식의 모달로 수혜 세력(최대 3) 및 소/중/대 버튼 표시.
   - 금화 부족·쿨다운 중·상한 도달 시 비활성 + 이유 표시.
   - 1280px 및 390px 모바일 폭 가로 넘침 0.

3. **봇 옵트인 스위치 & 회귀 테스트**
   - `tools/sim/bot.js`: `SIM_SINKS=donate` 옵트인 스위치 추가 (기본 off → MD5 3종 바이트 동일).
   - `tools/sim/war_chest_test.js` 추가 + `verify_all.js` `--quick` 편입:
     - 열림/차단(재앙 없음·악의 길 서약·종료·금화 부족·7일 쿨다운·재앙당 `-20` 상한·다른 재앙 재대두 상한 분리) 검증.
     - 헌납 실행 후 금화 차감·재앙 `mod` 감소·평판 증가·`s.stats.donated`·세이브 왕복 검증.

## 통과 기준
- `node tools/sim/verify_all.js --quick` 전체 통과 (MD5 3종 모두 **바이트 동일** 유지).
- 납품 후 `origin/agent/codex`의 `docs/agents/queue.md`를 `REVIEW`로 갱신.
