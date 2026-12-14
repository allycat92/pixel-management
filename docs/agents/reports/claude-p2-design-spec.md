# P2-roll-sponsor-and-ui-evil-spec — 상세 설계 초안 (Claude)

- 상태: **REVIEW** (총괄 Gemini 검토 요청) · 작성 2026-12-14 · 담당 Claude
- 기준: 일감 문서는 `f1537e33` 기준이지만, 작성 시점의 게임 브랜치 최신 `c2144e94`(C53–C57 병합: evil_path.js 분리·C54 군세 선택·verify_all.js)로 줄 번호를 적었다.
- 성격: **읽기 전용 설계 문서.** 게임 코드는 바꾸지 않았다. 파트 1 수치는 `/tmp` 임시 사본에 R1 견본을 넣어 잰 것이고, 그 diff 를 `data/claude-p2-r1-roll-sponsor-c2144e94.diff`(참고 견본, 그대로 적용 금지)로 둔다.

## 요약 (총괄용)

1. **R1(굴림 후원 개방)은 작고 안전하다.** 고칠 곳은 `contract.js` 두 함수와 봇 한 줄뿐이다. 견본에서 `verify_all.js --quick` 44/44, 기본 MD5 두 값 모두 그대로였다. 엔진이 매일 `sponsorOpen`/`sponsorOptions`를 부르지 않아서, 플레이어나 봇이 쓰지 않으면 상태와 난수가 바뀌지 않는다.
2. **새 사실: 굴림 150k+ 꼬리는 봇이 돈을 안 써서 생긴다.** 굴림 24판(시드 1–24·365일)에 원래 있던 단련(refine) 봇만 켜도 150k+ 판이 1 → **0**이 됐고 최대 금화가 188,348 → 39,518로 내려갔다. R1·R2·R3 는 「꼬리 고치기」가 아니라 **굴림 판의 선택지(콘텐츠)** 로 판단해야 한다. D60 C를 `SIM_SINKS=refine` 으로 다시 재는 일을 Dot 에게 권함.
3. **ui-evil.js 분리는 3곳, 합쳐 약 35줄이다.** 효과는 작다. C-split 2차(의뢰 cultQuest 훅)와 묶어 낮은 우선순위로 권한다. 게이트는 화면 비교(DOM 클래스 5개 유지)다.
4. **새 콘텐츠 2건**의 규칙·저장 형식·예외표를 아래에 적었다. 두 건 모두 엔진이 스스로 부르지 않는 구조라 기본 MD5에 영향이 없다.

---

## 파트 1 — 굴림 모드 후원 작전 개방 (R1)

### 1.1 전투 모드 전용 제한이 걸린 곳 (c2144e94)

| # | 파일:줄 | 지금 | 바꿀 것 |
|---|---|---|---|
| 1 | `js/contract.js:360` `sponsorOpen()` | `this.battleMode() && (lateGame() \|\| day >= SPONSOR_OPEN_DAY)` | `battleMode() &&` 를 뺀다. 열리는 때(재앙 대두 또는 150일)는 그대로 |
| 2 | `js/contract.js:403–425` `sponsorOptions()` | `cp = battleMode() ? capability() : null` → 굴림에선 `co` 가 없어 `[]` | 굴림 갈래 추가 (§1.2) |
| 3 | `tools/sim/bot.js:146` 봇 `sponsor` 규칙 | `if (!G.battleMode() \|\| …) return;` | `!G.battleMode() \|\|` 제거. `SIM_SINKS=sponsor` 일 때만 도니 기본 MD5 불변 |
| — | `js/ui-tabs.js:696` 「작전 후원」 버튼 | `Game.sponsorOpen()` 으로만 보임 | 고칠 것 없음 (#1 로 따라 열림) |
| — | `js/ui-tabs.js:752–770` `openSponsor` 창 | 쉬움·보통·어려움 단계 이름만 보임 (주인 12-03: 확률 숫자 안 보임) | 고칠 것 없음. 굴림도 같은 세 단어 |
| — | `js/ui-tabs.js:323–347` 카드 효과 미리보기 · `contract.js:1121–1131` `sponsorControlPreview`·`sponsorCalHit` · `contract.js:1152–1154`·`1226–1233` 귀환 효과 | 판정 방식과 무관 | 고칠 것 없음 |

### 1.2 굴림 갈래 규칙

| 항목 | 전투 모드 (지금) | 굴림 모드 (신설) |
|---|---|---|
| 기준 용병단 | `capability().companyId` (가장 강한 직속) | `ownCompanies()` 중 단원이 있는 것을 `ownCompanyPower(co, members, 'hunt')` 내림차순으로 정렬한 첫째 (`capability()`는 전투 예상 계산이라 굴림에선 쓰지 않음) |
| 별 상한 | `battleCap()` | `maxContractLevel()` |
| 단계(band) | `forecast(muster(card, units)).band` (4 압도·3 우세·2 백중·1 열세) | `SPONSOR_ROLL_BANDS = [0.3, 0.5, 0.75]` 중 `successChance(card, units)`가 넘은 문턱 수 → 3 쉬움(≥75%) · 2 보통(≥50%) · 1 어려움(≥30%) · 0 목록 제외. 0.5 를 「보통」으로 둔 것은 `nearBoard.chance 0.5 ↔ band 2` 와 맞춤 |
| 별 고르기 | 각 단계에서 그 단어가 되는 **가장 높은 별** (두 후보 v=0·1) | 같음. 굴림엔 압도(4)가 없어 별 1까지 다 훑는다 (계산 ≤ 별 수×2×작전 수, `successChance`는 순수 함수라 비용 작음) |
| 비용·기한·쿨다운 | `SPONSOR_FEE 1.5`·`SPONSOR_DAYS 7`·`SPONSOR_COOLDOWN 7` | 같음 |
| 재앙 국력 | 이기면 `SPONSOR_CAL_MOD -8` (contract.js:1154) | 같음 (경로 공용) |
| 카드 만들기 | `sponsorCard` (세계 난수 대신 상태 기반 난수, 미리보기는 `nextId` 복원) | 같음. 굴림에서도 미리보기가 상태·난수를 바꾸지 않는다 |
| 결과 판정 | 출격 편성의 전투 | 출격 때 굳힌 `chance` 굴림 (보통 의뢰와 같음) |

### 1.3 예외·차단 조건 (모두 지금 `sponsorPairs`에 있음, 굴림에서도 그대로)

| 경우 | 처리 | 근거 |
|---|---|---|
| 악의 길 서약 판 | 서약 재앙은 상대 목록에서 빠짐(`oathCalamity(t)`), 서약 뒤 모든 기존 세력이 적대(`guildHostile`)라 `willHire` 실패 → 사실상 목록 0 | contract.js:365–367 · faction.js `guildHostile` |
| 영지 2개 이하 상대 | 제외 (`SPONSOR_SAFE_PROVINCES`) | 금화로 세력 멸망 방지 |
| 전쟁 중이 아닌 상대 | 관계 −15 이하일 때만, 재앙은 전쟁 중일 때만 | contract.js:369 |
| 전면전·섬멸전·속삭임 | 별도 차단 없음 (지금 전투 모드와 같음) | 바꾸지 않음 |
| 소재해(scourge) | `activeFactions()`에 지금 재앙만 들어가 소재해는 대상 아님 | 바꾸지 않음 |
| 길드에 직속 용병단 없음 | `[]` | 굴림 갈래도 같음 |
| 열린 날과 같은 날만 실행 | `sponsorOperation`의 `opt.day === s.day`·`nextId` 확인 | 그대로 |

### 1.4 결정론·MD5

- 견본(`c2144e94` + 위 3곳)에서 `node tools/sim/verify_all.js --quick` **44/44 PASS**, MD5 `f8b2beb9…`(off)·`93523d6c…`(on) 일치.
- 이유: 엔진은 날마다 `sponsorOpen`/`sponsorOptions`를 부르지 않는다(호출처는 UI 버튼과 봇 sink뿐). `SIM_SINKS` 기본 off이면 굴림 봇도 부르지 않는다.
- 납품 게이트: `verify_all.js --full` 전부 통과 + 굴림 `SIM_SINKS=sponsor` 6판에서 후원 1회 이상·JS 오류 0.

### 1.5 측정 연동 (Dot) · 사전 측정 결과

굴림 24판 × 365일, 세계 2 (`SIM_JSON=1 SIM_WORLD=2 SIM_RESOLVE=roll`), 견본 트리:

| 봇 sink | 엔딩 | 종료일 최소/중앙/최대 | 종료 금화 최소/중앙/최대 | 150k+ | 후원 (산 수 / 금화 / 재앙 상대 / 출격·승) | 단련 금화 |
|---|---|---|---|---|---|---|
| 없음 (D60 C 재현) | 구원 24 | 80 / 137.5 / 303 | 17,330 / 68,458 / 188,348 | **1** (시드 15, 대두 D297) | — | 0 |
| `refine` | 구원 24 | 86 / 139 / 279 | 19,823 / 25,966.5 / 39,518 | **0** | — | 1,290,350 |
| `refine,sponsor` (R1) | 구원 24 | 80 / 135.5 / 247 | 17,185 / 31,971.5 / 42,977 | **0** | 48 / 167,169 / 12 / 33·32 | 895,740 |

- 「없음」 줄은 D60 C 와 같은 시드 15·188,348금을 재현했다. 견본이 sink off 판을 바꾸지 않는다는 확인이기도 하다.
- 종료일 차이는 sink 가 판의 흐름(전력·세계 난수 소비 순서)을 바꾼 결과다. 시드별 인과로 읽지 말 것 (예: 시드 15 는 단련만 켜도 D126 종료).
- 재앙 상대 후원 12건 중 재앙 상대 승리는 0. 출격 33건이 대부분 일반 세력 상대였다. 굴림에서 재앙 상대 「쉬움」 카드가 실제로 출격되는지(봇의 출격 문턱인지, 카드 ★이 너무 높은지)를 Dot 측정 항목에 넣는다.
- **Dot 권장 측정:** D60 C 두 묶음(1–24, 201–224)을 `none` / `refine` / `refine,sponsor` 로 다시 재고, 재앙 대두일 구간(≤150 / 151–250 / 251+)별 종료 금화를 함께 본다. 결과로 R2(늦은 재앙기 보수 감쇠)가 **필요 없음**을 확인하는 것이 목적.

---

## 파트 2 — 악의 길 UI 분리 (`js/ui-evil.js`)

### 2.1 옮길 곳 (c2144e94)

| # | 지금 | 내용 | 새 함수 (ui-evil.js) | 원래 자리에 남는 한 줄 |
|---|---|---|---|---|
| U1 | `js/ui-tabs.js:1403–1422` (`T.factions` 안) | 서약 상태·준비도·하늘의 문·타락도 문단 4종 | `UI.evil.factionStatus()` → 노드 배열 (없으면 `[]`) | `root.append(...UI.evil.factionStatus());` |
| U2 | `js/ui.js:1162–1173` (`presentSlot` 안 `cultOath`) | 「돌이킬 수 없는 서약」 창 | `UI.evil.oathReport(slot, { finishSlot, presentSlot })` | `if (r.special === 'cultOath') return UI.evil.oathReport(slot, { finishSlot, presentSlot });` |
| U3 | `js/ui.js:3802–3805` (메뉴 창) | 「어둠의 거래」 버튼 | `UI.evil.darkTradeButton({ closeModal, render })` → 노드 또는 `null` | `UI.evil.darkTradeButton({ closeModal, render }),` |
| — | `css/style.css:371–372` `.oath-options` | 서약 창 배치 | 옮기지 않음 (CSS 파일 하나 더 늘리지 않음) | — |

- `finishSlot`·`presentSlot`은 ui.js 안쪽 함수라 밖으로 내보내지 않고 **인자로 넘긴다** (UI 공개 목록을 늘리지 않음).
- ui-evil.js 가 쓰는 공개 함수: `UI.h.el`, `UI.openModal`, `UI.confirmBox`, `UI.closeModal`, `Game.*`(corruption·oathPreparation·oathEnemy·oathCapitalTitle·isDestroyed·oathSeals·answerOath·canDarkTrade·darkTrade), `FACTIONS`. 모두 지금 ui.js `return {…}`(3812줄)에 있다.

### 2.2 로드 순서

| 로더 | 넣을 자리 | 이유 |
|---|---|---|
| `index.html` | `js/ui-tabs.js` 바로 뒤, `js/bgm.js` 앞 | `UI` 객체가 있어야 `UI.evil = (() => {...})()` 를 붙일 수 있다. 호출은 모두 화면을 그릴 때라 ui-tabs.js 보다 뒤여도 된다. `main.js`가 처음 `UI.init` 하기 전에만 읽히면 됨 |
| `tools/sim/*` | 없음 | 시뮬레이터는 ui*.js 를 읽지 않는다. 예외: `morale_test.js:747–748`은 ui.js **원문에서 `morFlow`만 잘라** 돈다 → U2·U3 를 옮겨도 `morFlow` 자르기 정규식이 그대로인지 확인 (게이트 G-U3) |

### 2.3 회귀 게이트

| # | 확인 | 기준 |
|---|---|---|
| G-U1 | `node --check js/ui-evil.js` 와 `verify_all.js --full` | 전부 PASS, MD5 두 값 그대로 (엔진 무변경) |
| G-U2 | `grep -n "cultOath\|darkTrade\|oath-status\|corruption-status" js/ui.js js/ui-tabs.js` | 위임 한 줄씩만 남음 |
| G-U3 | `node tools/sim/morale_test.js --bot` | 366/366 (ui.js 원문 자르기 유지) |
| G-U4 | 브라우저 390/1280 화면 비교 (분리 전·후 같은 저장) — ① 메뉴: 어둠의 거래 켜짐/꺼짐(7일 쿨다운)/서약 뒤 숨김 ② 서약 창: 재앙 목록·거절·확인 상자·새로고침 뒤 다시 뜸 ③ 세력 탭: 타락 0(문단 없음)/타락 30/서약·맹주 미정/준비 중/공략 가능/맹주 멸망/하늘의 문 3형태 | 글자·순서·클래스(`oath-status`, `oath-preparation`, `heaven-gate-status`, `corruption-status`, `oath-options`) 같음, 콘솔 예외 0 |
| G-U5 | 상태 만들기 | `evil_path_test.js` 의 저장 만들기 도우미 또는 `M9_KNOBS.corruption` 시험판 |

**권함:** 이득(ui.js 3,818줄 중 약 15줄, ui-tabs.js 2,177줄 중 약 20줄)이 작다. 단독 일감보다 「C-split 2차: contract.js cultQuest 출격·귀환 훅」과 묶어 한 번에, 또는 악의 길 UI가 더 늘어날 때(예: 서약 재앙별 연출) 하는 편이 낫다.

---

## 파트 3 — 다음 신규 콘텐츠 후보 2건 (총괄 선택용)

### 3-A. 재앙기 군자금 헌납 (R3)

**위치:** 선한 길 후반의 「돈 → 재앙 약화」 직접 통로. 후원 작전(싸워서 이겨야 −8)과 달리 **전투 없이** 돈만 내므로 값을 확실히 비싸게 한다.

| 항목 | 규칙 |
|---|---|
| 열림 | `s.calamity` 가 있음(큰 재앙 대두 중) · `!s.oath` · `!s.over` · 두 판정 모드 모두 |
| 받는 세력 (최대 3줄) | `warsOf(s.calamity)` 에 있고 `willHire(f)` · `!FACTIONS[f].neutral` · 영지 1개 이상. 국력 내림차순 → `FACTION_KEYS` 순서 (난수 없음) |
| 단계 | 소 3,000금 → 재앙 `mod −2`, 받은 세력 평판 +3 · 중 8,000 → −5, +6 · 대 20,000 → −10, +10 (값은 초안, Dot 측정 뒤 확정) |
| 쿨다운 | 길드 전체 7일에 1회 (`s.warChest.cd`) |
| 상한 | 한 재앙에 헌납으로 깎는 `mod` 합 −30 까지. 넘으면 평판만 오르고 국력은 안 깎임 (창에 「더는 재앙을 약하게 할 수 없습니다」 상태 표시 — 문구는 Gemini) |
| 효과 계산 | `s.factions[cal].mod += d` (후원과 같은 경로, `finalReq = strength×33` 에 바로 반영). 재앙 mod 는 날마다 +0.3 으로 자라므로 −10 ≈ 33일치 |
| 평판 | `changeStanding(f, +n, out, raw=false)` — 명성 보정·감쇠 규칙 그대로 |
| 난수 | 없음 |
| 저장 | `s.warChest = { cd: day, given: { [cal]: { gold, mod } } }`. 없으면 빈 것으로 (옛 저장 호환). `s.stats.donated` 누계 |
| 봇 | `SIM_SINKS=donate` 신설 (sink 순서: sponsor → donate → refine), 기본 off → MD5 불변 |
| UI | 세력 탭 재앙 패널(`calamityPanel`) 아래 버튼 1개 + 창 (`openSponsor` 와 같은 꼴) |

| 예외 | 처리 |
|---|---|
| 헌납한 날 재앙이 토벌됨 | 이미 적용, 환불 없음. 토벌 뒤에는 버튼 숨김 |
| 받은 세력이 다음 날 멸망 | 효과는 이미 적용. 평판 기록만 남음 |
| 서약(악의 길) 판 | 열지 않음 (재앙 편이므로) |
| 소재해(scourge)만 있을 때 | 열지 않음 (큰 재앙만) |
| 금화 부족 | 버튼 비활성 (파산선과 무관하게 지금 금화 ≥ 값) |
| 재앙 두 번째 대두 (다른 재앙) | `given` 이 재앙 키별이라 상한 따로 |

- 측정(Dot): 굴림·전투 각 24판, `refine` 대 `refine,donate`, 지표 = 재앙 대두→토벌 일수, 최종 결전 시도 수, 헌납 금화 합, 구원일. 목표(초안): 금화가 넉넉한 판에서 대두→토벌이 눈에 띄게(중앙 −10일 안팎) 줄되, 구원 24/24 유지.

### 3-B. 회차 도감 / 길드 연대기 요약

**두 층:** (1) 이번 판 요약 = 지금 저장에서 바로 계산(새 상태 없음), (2) 회차 도감 = 판이 끝날 때 저장과 **다른 localStorage 키**에 쌓는 기록.

**(1) 이번 판 요약 `Game.runSummary()` — 읽기 전용, 상태·난수 변경 없음**

| 필드 | 출처 | 옛 저장에 없을 때 |
|---|---|---|
| `run` | `s.salt` (판 식별) + 시작 형식 | `salt` 없으면 `guildName+최초 로그일` 해시 |
| `world`, `resolve`, `day`, `guildName`, `rank` | 기존 | — |
| `endings[]` | `s.endings` (key, day) | 빈 배열 |
| `calamities[]` | `s.calamityLog` (key, day, end, endDay) | 빈 배열 |
| `captains` | `s.capPool`(이번 판 풀) 기준. 각 키의 `s.captains[k].status` → 합류(joined)·잃음(lost/gone)·적(foe)·미등장(locked/candidate) | `capPool` 없음 → 「구형 30명 풀」 표시, `CAPTAIN_PHASES` 전부 |
| `heroes` | `s.heroPool`·`s.heroes` (만남·합류) | `HERO_BASE_KEYS` |
| `oath` | `s.oath.calamity/day`, `s.heavenGate.form` | `null` |
| `sponsored`, `donated` | `s.stats` | 0 |

**(2) 회차 도감 — 저장 키 `pixel-guild-codex-v1` (게임 저장과 분리)**

```
{ v: 1,
  runs: [ runSummary 축약, … ],          // 최대 30판, 넘으면 오래된 것부터 버림
  seen: { captains: {key: 처음 본 판 번호}, heroes: {…}, calamities: {…}, endings: {…}, hostForms: {…} } }
```

| 규칙 | 내용 |
|---|---|
| 기록 시점 | **UI 쪽에서만**: 엔딩 보고서(`special: 'ending'`)를 보여 줄 때와 「새 게임」으로 진행 중인 판을 버릴 때(엔딩 없음 표시). 엔진(`endGame`)은 localStorage 를 만지지 않는다 → 시뮬레이터·MD5 무관 |
| 중복 | `(run, ending key)` 쌍이 이미 있으면 덮어씀. 구원 뒤 계속하는 판은 마지막 엔딩으로 갱신 |
| 스포일러 | `docs/world_v2/SPOILERS.md` 기준: 한 번도 못 본 대장·재앙·엔딩은 이름 대신 「???」, 봉인 비밀 문구는 보이지 않음 |
| 저장 실패 | `localStorage` 쓰기 예외 → 조용히 건너뜀 (게임 저장의 `saveErr` 와 섞지 않음) |
| 두 탭 | 쓰기 직전 다시 읽어 합침 (판 기록은 추가만) |
| 옛 저장 | 도감 키가 없으면 빈 도감. 지금 판은 (1) 요약으로 바로 보여 줌 |
| 화면 | 연대기 탭(`T.history`, ui-tabs.js:2115) 안에 「이번 판」·「지난 판들」 두 칸 추가. 새 탭은 만들지 않음 |

| 예외 | 처리 |
|---|---|
| 대장 풀 off(30명) 판과 on(20명) 판 섞임 | 판마다 `poolSize` 기록, 도감의 「발견」은 키 기준 합집합 |
| 세계 1 옛 저장 | 불러오지 않으므로(main.js) 기록 대상 아님 |
| 파산·빈 길드 종료 | `s.over` 키(bankrupt/empty)를 엔딩 자리에 적음 |
| 같은 판을 백업에서 되살림 | `run` 이 같으면 덮어씀 |

---

## 총괄에게 드리는 결정 요청

1. **R1을 Codex 일감으로 낼지.** 권함: 예. 작고 안전하며, 굴림 판도 전투 판과 같은 선택지를 갖게 된다. 다만 150k 꼬리 대책으로 낼 필요는 없다(§1.5).
2. **Dot 재측정:** D60 C를 sink 별(`none`/`refine`/`refine,sponsor`)로 다시 잰다. R2는 보류 권함.
3. **ui-evil.js:** 단독으로 할지, C-split 2차와 묶을지. 권함: 묶기.
4. **신규 콘텐츠 3-A(헌납)·3-B(도감) 중 무엇을 먼저 할지.** 권함: 3-B 먼저. 엔진을 건드리지 않고 UI·저장 키만 다뤄 위험이 낮고, 대장 랜덤 풀의 「판마다 다름」을 플레이어에게 보여 준다. 3-A는 Dot의 헌납 측정 뒤에.
