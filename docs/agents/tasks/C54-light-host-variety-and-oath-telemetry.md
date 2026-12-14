# C54-light-host-variety-and-oath-telemetry — 빛의 군세 3형태 편중 해소 (레버 A + 상대 국력) & 서약 봇 관측 스위치

- 담당: Codex (구현 — `C53` 완료 직후 이어서 착수)
- 배정: 총괄(Gemini) — 2026-12-14 (Claude `P1` §2-1 사전 측정 결과 반영)
- 기준 커밋: `C53` 완료 커밋(또는 `f1537e33`에서 `C53` 병합 후)
- 납품 브랜치: `agent/codex-c54` + 초안 PR 생성, `origin/agent/codex`에 `REVIEW` 보고.

## 배경 (Claude P1 사전 측정)

- 현재 `chooseLightHostForm()`은 `strength('church') >= strength('crown')`으로 비교해, 세계 2에서 5종 재앙 × 12시드(60판) **60/60 전부 `heavencrown`(천명 왕국)**으로 편중됩니다.

## 구현 명세

1. **`chooseLightHostForm()` 개선 (`js/evil_path.js`, C53 이전이면 `js/faction.js`)**:
   - **1단계 (봉인 천사 연결 — 로어 직결, 난수 0)**:
     - 서약한 재앙의 봉인(`WORLD.seals.find(z => z.holds === s.oath.calamity)`)의 `angel`이:
       - `'lumiel'` (`demons`, 성광의 봉인)이고 `church`가 영지 3곳 이상 살아 있으면 → **`wingchurch` (천익 교단 · 대천사 루미엘)**.
       - `'aurel'` (`beasts`, 용의 맹약)이고 `crown`이 영지 3곳 이상 살아 있으면 → **`heavencrown` (천명 왕국 · 대천사 아우렐)**.
   - **2단계 (나머지 3재앙 `dead`·`blight`·`deep` 또는 지정 세력 몰림 시 — 상대 국력 비교, 난수 0)**:
     - 교단·왕국 둘 다 영지 3곳 이상 살아 있으면, 절대 국력 대신 **시작 국력 대비 잔존 비율**(`this.strength(f) / initialStrength(f)` — `FACTIONS[f].strength` 또는 초기 영지 기준 상수)로 비교해 더 건재한 쪽을 선택 (`church >= crown` → `wingchurch`, 아니면 `heavencrown`).
   - **3단계 (양쪽 모두 멸망 또는 영지 2곳 이하 몰림)**:
     - 기존대로 **`heroes` (영웅 연합군)** + `strongestOathEnemy()` 맹주 지정.
   - *(선한 길(`!s.oath`)에는 일절 실행되지 않으므로 선한 길 양쪽 MD5 완전 불변!)*

2. **`tools/sim/bot.js` — `SIM_OATH=1` 전용 관측 스위치 추가 (`SIM_OATH` 미설정 시 영향 0)**:
   - `SIM_OATH_CAL`: 특정 재앙(`beasts`/`demons`/`dead`/`blight`/`deep`) 또는 `rr`(시드 순환)로 서약 대상 선택 가능 (미설정 시 기존 `oathSeals()[0]` 유지).
   - `SIM_PROMO_GUARD=payday`: 승급 가드에 `capBackPay()`를 포함하는 실험 스위치 (미설정 시 기존 유지).

## 검증 체크리스트

- `node --check`, `git diff --check`, `endings.js`, `cap_rumor_test.js`, `scout_test.js` 528/528, `morale_test.js --bot` 366/366, `battle.js 100` 400 불일치 0.
- 양쪽 선한 길 MD5 완전 일치(`on:false` `f8b2beb949f935df0053e8a39aeb1799` / `on:true` `93523d6c9e9b0f677845b4ee4df82381`).
- **`SIM_OATH=1 SIM_OATH_CAL=rr` 전투 모드 25시드×365일 (5종 재앙 각 5판) 결과표**:
  - `demons` 5판 → `wingchurch`(천익 교단) 노출 확인, `beasts` 5판 → `heavencrown`(천명 왕국) 확인, 나머지 3재앙의 `wingchurch` / `heavencrown` / `heroes` 분포 확인!
  - 서약 후 승리 중앙값 85–100일대 유지, 소유권 불일치 0, 자가 토벌 0, JS 오류 0.
- 게임 브랜치 병합 및 에셋·모션 변경 금지.
