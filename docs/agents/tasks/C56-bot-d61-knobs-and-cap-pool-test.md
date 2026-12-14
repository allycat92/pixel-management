# C56 — D61 봇 측정 스위치 보정 + C49 대장 랜덤 풀 전용 회귀 테스트 (`tools/sim/cap_pool_test.js`)

- **기준 브랜치**: `origin/agent/codex-c55` (`9e25bd76`)
- **납품 브랜치**: `origin/agent/codex-c56` (게임 본체 코드·텍스트 수정 금지 — `tools/sim/` 전용)
- **담당**: Codex
- **목적**:
  1. Dot `D61` (`d611944e`)의 기술 지적 반영: `tools/sim/bot.js`의 `SIM_PROMO_GUARD=payday`에서 `G.paydayTotal()`은 이미 대장 체불액(`capBackPay`)을 포함하므로 중복 합산을 제거하고 `G.paydayTotal()` 단독 기준으로 보정한다.
  2. Dot `D61` 시드 3 후속 실험용 옵트인 스위치 `SIM_OATH_RESERVE=1` (`SIM_OATH=1` 전용)을 추가한다: 보급 3승 충족 이후 수도 공략(`oathCapital`) 준비 완료 임박/게시 상태에서 최상위 가용 용병단 최대 2개를 일반 의뢰 출격에서 보류해 공략 편성 가용성을 확보하는 실험 스위치(미설정 시 기존 동작 100% 불변).
  3. C49 세계 2 대장 20명 랜덤 풀 전용 회귀 테스트 `tools/sim/cap_pool_test.js`를 추가한다(실행 시간 3초 이내).

## 필수 요구사항

### 1. `tools/sim/bot.js` (옵트인 스위치 전용, 기본 동작 바이트 동일)
- `SIM_PROMO_GUARD=payday`: `promoReserve()`를 `G.paydayTotal()`로 수정(중복 `+ G.capBackPay()` 제거).
- `SIM_OATH_RESERVE=1` (`SIM_OATH=1`일 때만 활성):
  - `s.oath && s.oath.supply >= OATH_SUPPLY_NEED`이고 수도 공략 카드가 게시되었거나 준비 완료 5일 이내인 경우, 전투력 상위 가용 용병단 최대 2개는 `oathCapital` 외 일반 의뢰 출격에서 제외.
  - 미설정 시 기존 `SIM_OATH=1` 및 선한 길 MD5에 일절 영향 없음.

### 2. `tools/sim/cap_pool_test.js` (신규, 3초 이내)
아래 C49 불변식을 결정적으로 검증하고 `cap_pool_test: N/N ok` 출력:
1. **풀 구성 비율**: 세계 2 다수 시드(예: 20개)에서 `s.capPool` 크기 정확히 20명, 시기별 `early 4 / mid1 5 / mid2 5 / late 6`.
2. **시드 결정성 & 다양성**: 같은 시드 2회 초기화 시 동일 풀, 서로 다른 시드 간 풀 구성 상이.
3. **스카우팅 4명 & 티어 1–2 균형**: 각 시기 1–2티어 대장 최소 보장(`Math.min(2, easy.length)`) 및 스카우팅 전용 4명 유지.
4. **소문 전 비공개 & 미선발 대장 비등장**: `s.capPool`에 없는 10명은 소문/접수대/영입 대상에 절대 노출되지 않음.
5. **구형 세이브 호환 & `on:false` 스위치**: `capPool` 없는 구형 세이브 로드 시 30명 전체 유지, `SIM_CAPPOOL_KNOBS={"on":false}` 시 30명 전체 활성화.

## 제약 및 통과 기준
- 게임 본체(`js/*.js`, `index.html`) 수정 금지.
- `node tools/sim/cap_pool_test.js` 통과(3초 이내), `node tools/sim/evil_path_test.js` 125/125 통과.
- 선한 길 양쪽 MD5(`on:false` `f8b2beb949f935df0053e8a39aeb1799` / `on:true` `93523d6c9e9b0f677845b4ee4df82381`) 바이트 동일.
- 납품 후 `origin/agent/codex`의 `docs/agents/queue.md`를 `REVIEW`로 갱신.
