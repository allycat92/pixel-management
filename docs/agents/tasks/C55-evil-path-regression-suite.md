# C55 — 악의 길(M9+M10) 전용 회귀 테스트 스위트 (`tools/sim/evil_path_test.js`)

- **기준 브랜치**: `origin/agent/codex-c54` (`be88081a`, 또는 `claude/dot-fantasy-management-game-saupju` `37ac9f9e` 위 C54 반영 상태)
- **납품 브랜치**: `origin/agent/codex-c55` (게임 코드·텍스트 수정 금지 — 테스트 스크립트 추가 전용)
- **담당**: Codex
- **목적**: `scout_test.js`·`morale_test.js`·`cap_rumor_test.js`와 같은 수준으로, M9+M10(C42~C54) 악의 길 핵심 불변식을 5초 이내에 결정적으로 검증하는 전용 회귀 테스트 스크립트 `tools/sim/evil_path_test.js`를 추가한다. (향후 모든 PR 후검증 게이트에 편입)

## 필수 검증 시나리오 (최소 8개 그룹)

1. **타락 및 어둠의 거래 옵트인 불변식**
   - 선한 길 기본 주행 중 자동 타락 증가 0.
   - 주간 「어둠의 거래」 수락 시에만 `s.corruption` 증가 및 임계치 도달 시 서약 보고서(`cultOath`) 생성.
2. **비가역 서약 & 자해 3중 차단**
   - `answerOath(cal)` 이후 서약 변경 불가, 아군 재앙 대상 토벌·습격·수도 공략 의뢰 생성/출격 차단 확인.
3. **수도 공략 게이트(보급 3승 + 준비 일수)**
   - 보급 3승 미만 또는 준비 일수 미달 시 `oathCapital` 카드 미출현/출격 차단, 충족 시 정상 출현 확인.
4. **하늘의 문 & 빛의 군세 3형태 분기 (`chooseLightHostForm`)**
   - `demons` 서약(교단 생존) → `wingchurch` (`천익 교단`, `대천사 루미엘`)
   - `beasts` 서약(왕국 생존) → `heavencrown` (`천명 왕국`, `대천사 아우렐`)
   - `dead`/`blight`/`deep` 서약 → 상대 잔여 국력(`strength / FACTIONS[f].strength`)이 높은 쪽 선택
   - 교단·왕국 양쪽 영지 ≤ 2 또는 멸망 → `heroes` (`영웅 연합군`) 폴백 + 살아남은 최강 적 세력 맹주 지정
5. **`oathCapitalProvince(leader)` 소유권 불변식 (C51)**
   - 반환된 영지는 반드시 `leader`가 실제 소유한 영지여야 함(소유권 불일치 0건).
6. **출격 중 방어 맹주 멸망 시 귀환 처리 (C52)**
   - `oathCapital` 출격 중 원래 방어 맹주가 완전 멸망해 `oath.leader`가 변경되어도, 승리 귀환 시 제3세력 영지 소유권 변경 0건 + `dark_victory` 엔딩 정상 달성.
7. **영웅 연합군 지휘관 폴백 (C51)**
   - 지명 영웅 3인이 모두 부재/합류 상태여도 `영웅 연합군 지휘관` 폴백으로 전투 정상 생성.
8. **구형 세이브 로드 방어(Q137) & 양쪽 엔딩(`dark_victory` / `light_return`)**
   - 조건 미달 상태의 잔존 `oathCapital` 카드가 로드 시 정리됨 확인.
   - `dark_victory` 및 `light_return` 분기 진입 검증.

## 제약 및 통과 기준
- 게임 본체 파일(`js/*.js`, `index.html`)은 **절대 수정하지 말 것** (순수 테스트 추가: `tools/sim/evil_path_test.js` 1개 파일).
- 실행 시간 5초 이내, `node tools/sim/evil_path_test.js` 종료 코드 0 및 `evil_path_test: N/N ok` 형식 출력.
- 기존 테스트(`endings.js`, `cap_rumor_test.js`, `scout_test.js`, `morale_test.js --bot`, 양쪽 MD5) 영향 없음 확인.
- 납품 후 `origin/agent/codex`의 `docs/agents/queue.md`를 `REVIEW`로 갱신.
