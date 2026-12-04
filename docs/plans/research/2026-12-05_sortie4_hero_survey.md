# 조사 원문 (12-05): 4개 부대 출격 비용 · 영웅 장과 전직 시점
읽기 전용 조사 워크플로 결과를 그대로 옮긴 것이다(코드 수정 없음, 기준 커밋 44a2f24–45770f2). 측정 스크립트는 클라우드 세션의 임시 폴더에 있었으므로 숫자를 다시 내려면 다시 재야 한다. 맨 아래 synthesis 가 요약이다.

---

## sortie-rules

## 4개 부대(20명) 출격 조사 (읽기만 함, 저장소 파일은 건드리지 않음)

**요약:** 연산 부담은 작습니다. 최종 결전에 3부대 대 적 3무리를 넣으면 29유닛이고, 4부대 대 적 3무리는 34유닛, 4부대 대 재앙 우두머리 하나는 21유닛입니다. 실제로 막는 것은 네 가지입니다.
- 「진영당 3부대」라는 상수가 두 곳에 있습니다.
- 4부대를 세로로 늘어세우면 부대끼리 겹칩니다.
- 큰 우두머리 하나에 근접 공격자가 동시에 5명까지만 붙습니다.
- 결전 쪽 적은 우리 부대 수를 따라 세지지 않아서, 넷째 부대가 곧바로 순수한 전력 추가가 됩니다.

코드 작업은 1.5–2.5일, 맞춤과 봇 재측정은 1–2일로 봅니다.

### 1. 지금 한 전투에 들어가는 용병단 수의 한계

| 전투 | 최대 용병단 | 권장 인원 | 고르는 쪽 | 근거 |
|---|---|---|---|---|
| 길드 전체 직속 용병단 | 5개 (1 + 병영 단계, 병영 최대 4) | 용병단당 5명 (SQUAD_MAX) | 플레이어 | `js/company.js:22`, `js/data.js:152,200`, `js/company.js:6` |
| 한 의뢰 상한 (직속 + 외부 합계) | **MAX_DISPATCH = 3** | — | — | `js/company.js:7`, `js/contract.js:528` `dispatchSlots = min(3, campaign ? slots : 1)`, 검사 `:556-557` |
| 일반 의뢰 | 1개 | 3–5명 | 플레이어 | `:528`, 아군 빈자리는 의뢰주 지원 부대가 채움 (★5 미만 2부대, ★5 이상 3부대) `js/muster.js:122-141` |
| 대규모 결전 | 2개 (★7 미만), 3개 (★7 이상) | `campaignSize` = 슬롯 × 4 + 1 → 9 / 13 | 플레이어 | `js/contract.js:407,413,418,212` |
| 최종 결전 | 3개 | FINAL_SIZE 14 | 플레이어 | `js/contract.js:9,1031-1034` |

최종 결전의 나머지 조건:
- 요구 전투력은 재앙 국력 × 33이고, 우리 인원과는 상관없습니다 (`js/contract.js:1044`).
- 적 배율은 BM_FINAL_K 0.5입니다 (`js/stats.js:45,365`).

1개만 보낼 수 있는 의뢰 (campaign이 아니므로 dispatchSlots = 1):

| 의뢰 | 권장 인원 | 근거 |
|---|---|---|
| 지역 보스 (재앙급 괴물) | 5명 (4 + grow) | `js/contract.js:1163` |
| 재해 토벌 | 5명 | `js/faction.js:775` |
| 영웅 토벌 (타이브레이커) | 5명 | `js/faction.js:1250` |
| 속삭임 끊기 | 4명 | `js/faction.js:1392` |
| 대장 이야기 | 4명 | `js/captains.js:262` |
| 특별 용병 이야기 | 4명 | `js/contract.js:1088` |
| 구호 | 2명 | `js/muster.js:440` |

보스 의뢰는 적이 늘 3무리입니다 (`js/muster.js:122,180-186`).

편성 쪽 상한:
- **전투 모드 편성** (`js/muster.js`): `MAX_GROUPS 3, GROUP_MIN 3, GROUP_MAX 5` (`:67`).
  - 직속 용병단 자르기 `:84`, 외부 용병단 `:109`, 지원 부대로 3부대 맞추기 `:122-124`.
  - 영웅 편승 부대는 자리가 남을 때만 들어갑니다 (`:150`). 명소 원군(적 쪽)은 적이 3무리로 꽉 찼으면 마지막 무리를 대신합니다 (`:198-200`).
- **굴림 모드 재생**: `js/battle.js:540` `MAX_GROUPS = 3`, `:544` `enemyGroupsFor`, `:559,585`, 영웅 편승 `:657`. 굴림 모드에서 4개를 보내도 재생 화면에는 넷째가 보이지 않습니다.
- **배신**: 배신한 외부 용병단은 적 진영으로 넘어갑니다 (`js/battle.js:2144-2145`, `:586` 적 무리 수 = groupsN − 배신 수).
- **그림자 전투 / shadow.js**: `muster` 결과를 그대로 쓰므로 위와 같은 한계입니다 (`js/muster.js:283-300`, `tools/sim/shadow.js:89-119`).
- **봇**:
  - 결전은 전력 순 상위 `c.campaign.slots`개를 보냅니다 (`tools/sim/bot.js:372`). `G.dispatchSlots`를 부르지 않습니다.
  - 일반 의뢰는 상위 두 용병단 가운데 예상이 나은 하나를 보냅니다 (`:377-381`).
  - 용병단은 maxCompanies까지 만듭니다 (`:266`).
- **시험이 3부대 상한을 못박고 있음**: `tools/sim/endings.js:949-957` (`g0.length <= 3`, 「three companies sent: no fourth (hero) group」).

### 2. 비용 실측 (scratch 벤치, `bench.js`)

조건:
- 직속 4개 × 5명, 기본 직업, 장비 없음.
- 최종 결전 의뢰를 `muster`로 만들고 넷째 용병단 무리를 직접 붙였습니다.
- 각 경우 `Battle.run` 20번.

| L | 편성 | 유닛 | ms/전투 | 예상 R |
|---|---|---|---|---|
| 40 | 3v3 (오늘 결전) | 29 | 22.7 | 7.28 |
| 40 | 4v3 | 34 | 23.2 | 9.45 |
| 40 | 3v1 (우두머리만) | 16 | 7.2 | 21.6 |
| 40 | 4v1 (우두머리만) | 21 | 13.9 | 26.2 |
| 12 | 3v3 | 29 | 38.6 | 1.77 |
| 12 | 4v3 | 34 | 39.6 | **2.21 (+25%)** |
| 16 | 3v3 | 29 | 32.9 | 2.47 |
| 16 | 4v3 | 34 | 31.5 | **3.13 (+27%)** |

- 한 판(최대 90초, 1,800틱) 전체를 돌려도 40ms 안쪽입니다. 지금 최대(29–30유닛)와 같은 수준이라 **연산 부담은 없습니다**.
- 우두머리만 있는 경우에는 이 고정 편성에서 20판을 모두 이겼습니다. 그래서 그 줄의 R은 넷째 부대의 몫을 보여 주지 못합니다.
- 화면 쪽도 같은 수준입니다. 현황판은 HTML 줄이 부대마다 하나라서 넷째 줄만 늘어납니다 (`js/battle.js:4008-4089`, `css/style.css:371-382`).

### 3. 4개 부대(4 × 5 = 20명)를 허용하려면 바꿀 곳

**① 상수를 진영별로 나누기 (아군 4, 적 3)**
- `js/company.js:7` MAX_DISPATCH 3 → 4. 새 판에서만 켜는 함수로 만듭니다 (예: `Game.maxDispatch()` = `facPace()` 또는 `s.paceRule >= 4`일 때 4). 스위치는 `js/game.js:75,217-227`에 있습니다.
- `js/muster.js:67` MAX_GROUPS를 `ALLY_MAX` 4와 `FOE_MAX` 3으로 나눕니다. 그에 따라 `:84,109,150,199`를 고칩니다. `:122` groupsN은 적 기준 3으로 두고, 지원 부대 채우기(`:124`)는 지금 식 그대로 둡니다.
- `js/battle.js:540,559,585,657`도 같게 나눕니다. 굴림 재생과 영웅 편승이 여기에 걸립니다.

**② 대형과 배치 (핵심 작업)**
- 지금 부대 배치는 `js/battle.js:693-698`입니다. 부대는 세로 띠 `cy = TOP + 90·(i + 0.5)/n`에 서고 (TOP 80, BOTTOM 170, `:20`), 3부대일 때만 가운데 부대가 14 뒤로 물러섭니다 (`:697`).
- 5인 대형의 세로 폭은 ±10입니다 (`:668-683`, FORM_FRONT / FORM_BACK). 같은 편 최소 간격은 18입니다 (`:23`).

| 부대 수 | 띠 간격 | 띠 위치 | 이웃 부대 줄 사이 세로 간격 |
|---|---|---|---|
| 3 | 30 | 95 / 125 / 155 | 10 |
| 4 | 22.5 | 91.25 / 113.75 / 136.25 / 158.75 | **2.5** |

- 4부대에서는 가로 엇갈림 없이는 겹칩니다. 벤치에서 시작할 때 다른 부대와 18보다 가까운 쌍은 3부대 4쌍, 4부대 6쌍이었습니다.
- 해결 방안:
  - 2 × 2 배치: 앞 열 2부대는 cx 약 100, 뒤 열은 cx 58.
  - 또는 홀수 번째 부대를 14–20 뒤로 물리기.
  - 또는 4부대일 때 대형 세로 폭을 ±8로 줄이기.
- 시험 `tools/sim/battle.js:67-87`의 「405 groups」(3⁴ 경우 × 크기 1–5)는 **한 부대 안의 겹침만** 봅니다. 띠 2–4개의 부대 사이 겹침 시험을 새로 넣어야 합니다.
- 근접 자리 수: 한 목표에 동시에 붙는 근접 공격자는 우두머리 5, 큰 괴물 3, 보통 2입니다 (`js/battle.js:29,36-37`).
  - 20명 대 재앙 개체 하나라면 근접 5명만 치고 나머지 근접은 기다리거나 다른 적을 찾습니다. 원거리와 치유에는 이 한도가 없습니다.
  - 우두머리 광역기(aoe 24, `js/stats.js:375`)는 몰린 아군을 더 많이 맞힙니다.
  - 그래서 「큰 유닛 하나」 싸움은 4부대여도 근접 직업의 몫이 줄어듭니다. 맞춤할 때 볼 점입니다.

**③ 적 세기와 예상**
- 결전과 최종 결전의 적은 우리 부대 수와 무관합니다. 요구 전투력은 고정이고 (`js/contract.js:418,1044`, `js/stats.js:360`), 적 무리 수는 3으로 고정입니다 (`js/muster.js:122`). 넷째 부대만큼 R이 약 25–30% 그대로 오릅니다.
- 지금 인원과 연결된 값은 둘뿐입니다.
  - 권장 인원 `c.size`: `spec.need`(대성공에는 heads ≥ need가 필요, `js/stats.js:599`)와 굴림 모드 감점(모자란 1명당 −0.06, `js/contract.js:504`).
  - 굴림 모드 전투력 합: `js/contract.js:476-479`.
- 바꿀 곳:
  - 최종 결전 `campaign.slots` 3 → 4 (`js/contract.js:1034`), FINAL_SIZE 14 → 18 (`:9`).
  - 결전을 4슬롯으로 열지 정하기 (`:413`, 예: 후반 ★10 이상). 그러면 `campaignSize`(`:212`)는 17이 되고, reqSize(`:418`)도 같이 정합니다.
  - `finalReq` ×33 (`:1044`)과 BM_FINAL_K / FINAL_LV (`js/stats.js:45,360-365`, 계획 §4) 다시 맞추기.
- 예상 보정:
  - `BM_CAL_GROUPS: [1, 1, 1, 0.914]` (`js/stats.js:136`)는 인덱스가 3에서 멈춥니다 (`:470`). 4부대는 3부대 값 0.914를 그대로 받습니다. 「가장 약한 부대의 줄이 먼저 무너진다」는 그 값의 이유가 4띠(간격 22.5)에서는 달라지므로 넷째 칸을 새로 재야 합니다.
  - 머릿수 보정 `BM_CAL_HEADS`(`:73`)는 4명 이상이 모두 1이라 문제없습니다.
  - leadCal, roleCal, passiveCal, ultCal은 인원으로 평균하므로 그대로 둬도 됩니다.

**④ 보상, 경험치, 사망, 피로**
- 금화: 의뢰 보수 고정이고, 외부 용병단 몫만 전력 비율로 뗍니다 (`js/contract.js:677-683`). 4개를 보내도 금화는 같습니다.
- 경험치: **나누지 않고** 단원마다 전액(baseExp × 결과 배율)을 줍니다 (`:724-726`, `:732`부터). 20명이면 결전 한 번에 길드 경험치가 3부대 15명 대비 +33%입니다.
- 사망: 특별 전투 대참사에서 **용병단마다 1명까지**입니다 (`:741`). 4부대면 최대 4명입니다.
- 피로: 단원마다 10 + 7 × 일수입니다 (`:584`, `js/game.js:265`). 최종 결전은 5일이라 1인당 45, 20명이 같이 지칩니다.
- 출격 중 게시판: 직속 최대 5개 중 4개가 나가면 1개만 남습니다.
- 후퇴: 「우리 단원의 절반이 쓰러지면」입니다 (`js/battle.js:2155`). 20명이면 10명에서 물러나므로 고칠 것이 없습니다.

**⑤ 화면**
- 파견 선택 창 `js/ui-tabs.js:443-480`: 슬롯 수를 일반적으로 다루므로 로직은 그대로 됩니다.
- 문구를 고칠 곳:
  - 배너 「용병단 최대 N개 투입」 `js/ui-tabs.js:278-279`
  - 「한 전장에 아군 부대는 최대 ${MAX_DISPATCH}개」 `:562,580`
  - 「최대 N개까지 고르세요」 `:559,579`
  - 주석 `:447`, `js/company.js:7`, `js/contract.js:7-8,527`, `js/muster.js:60,82`, `js/battle.js:538`
- 기호 보기: 부대 색이 진영당 3색이라 (`js/battle_symbols.js:28-29`, `:358` `i % 3`) 넷째 부대가 첫째와 같은 색입니다. 색을 하나 더 넣어야 합니다.
- 현황판(HUD)은 고칠 것이 없습니다. 캔버스에 초상 줄은 없고 HTML 현황판뿐입니다.
- 판은 640×360(논리 320×180)이고 아군 시작 x는 58입니다 (`js/battle.js:698`). 2 × 2 배치라면 앞 열 x 약 100까지 여유가 있습니다.

**⑥ 봇과 시험**
- `tools/sim/bot.js:372`의 `c.campaign.slots`를 `G.dispatchSlots(c)`로 바꿉니다. 안 바꾸면 슬롯이 4인 의뢰에서 MAX_DISPATCH에 막혀 출격이 조용히 실패합니다.
- `tools/sim/endings.js:949-957`은 3부대 상한을 못박은 시험이라 4로 고칩니다.
- `tools/sim/battle.js`에 띠 사이 겹침 시험을 추가합니다.
- 계획서 `docs/plans/2026-12-04_late_growth_top_tier.md:206,316`은 「결전은 3개 그대로, 5개 함께는 범위 밖」이라고 적혀 있어 고쳐야 합니다.

**⑦ 옛 저장과의 호환**
- 출격과 보고서는 편성(spec.groups)을 굳혀 저장하므로, 옛 보고서 재생은 영향을 받지 않습니다.
- 주인 답 4 「새 판에」에 맞춰, 새 판 표시(`s.paceRule`)가 붙은 판에서만 MAX_DISPATCH 4, 최종 결전 4슬롯, 아군 4부대를 켜면 됩니다.
- 이미 봉인 준비 조건에 「5개 용병단」이 들어 있습니다 (`js/data.js:265` sealGate clauses `[5, 2, 46, 0]`). 그래서 새 판의 구원 무렵에는 4개를 보낼 용병단이 늘 있습니다.

### 4. 공수와 밸런스

**코드 (약 1.5–2.5일)**
- 상수 나누기와 새 판 함수: 0.5일
- 대형과 배치, 겹침 시험: 0.5–1일. 가장 손이 많이 갑니다. 2 × 2로 가면 진형 줄(`js/battle.js:693-698`)과 기호 보기 좌표를 같이 확인해야 합니다.
- 계약, 화면, 봇, 시험, 문서: 0.5–1일

**밸런스 (약 1–2일, 봇 재측정 포함)**
- 맞출 값:
  - `BM_CAL_GROUPS` 넷째 칸 측정
  - `finalReq` ×33, BM_FINAL_K / FINAL_LV
  - 4슬롯 결전의 req
  - 결전 목표: 「봉인 준비 L50 3개 용병단 → 85–90%」를 4개 기준으로 다시 정하기 (계획 §M1 / D22)
- 주의할 점:
  - 근접 자리 한도 5 탓에 큰 개체 하나를 상대할 때 근접 직업이 덜 기여합니다.
  - 경험치 +33%가 구원 이후 성장 속도에 미치는 영향
  - 출격 중 게시판에 남는 용병단은 1개
  - 대참사 때 최대 사망 3 → 4명

Scratch 벤치 파일: /tmp/claude-0/-home-user-pixel-management/e0835d66-bd95-539c-bed6-4bd85f4f7ab9/scratchpad/survey/bench.js

---

## sortie-perf

## Bigger battles (4 companies, 20 allies): runtime cost, rendering and screen space

**Verdict:** the battle engine itself has no limit at 20 allies. Only the 3-company dispatch caps stop a 4th company today. The simulation is cheap: about 40 units at full load cost 8–9 ms per simulated second on desktop. On desktop the cost is negligible. On a phone the real cost is drawing: a 40-unit fight runs at about 0.6–0.7x the frame rate of today's typical late fight (28 units). The visual problem is where groups start: 4 groups stacked in depth begin overlapping each other, so the start positions need a small layout change.

No repo file was edited (`git status` is clean). All scripts and outputs are in `/tmp/claude-0/-home-user-pixel-management/e0835d66-bd95-539c-bed6-4bd85f4f7ab9/scratchpad/survey/`. The local server I started for the browser test (`tools/serve.py 8791`) has been stopped.

### 1. How a fight runs without a screen, and what limits 20 allies today

**How it runs:**
- `tools/sim/bot.js:62-75` loads the `js/*.js` files plus `battle.js` into a Node `vm` context. Battle mode (`--resolve battle`) builds a fixed lineup in `js/muster.js:64` (`muster`).
- `js/muster.js:305-312` (`battleResolve`) calls `Battle.run(spec)` once, at the moment of return. It runs synchronously, on the main thread in the browser.
- `Battle.run` (`js/battle.js:2495`) loops `step(st)` until the fight ends. One tick is `DT=0.05` s (`:38`) and the time limit is 90 s (`js/stats.js:33`). Results are recorded with `record` (`:2480`).
- `tools/sim/battle.js` measures the old dice-roll path instead: `plan` plus `findBattle`, which tries up to 16 simulations per replay (`js/battle.js:2418-2445`).
- The forecast (`js/stats.js:547`) is a formula and does not simulate.
- Playback (`js/battle.js:4031`) re-runs `run(real)` once to check the record hash, unless the same session judged the fight (`Game.judgedHere`). So the worst case is 2 simulations per mission, plus the live replay.

**Placing 20 allies:** the engine's `setup` (`js/battle.js:688-768`) places any number of groups. Each side's groups are spread over depth at `cy = TOP + (BOTTOM-TOP)*(i+0.5)/n` (`:696`). Nothing breaks: I ran 4v4 groups and 8v8 groups (80 units) to completion.

Places that cap a fight at 3 companies:
- `MAX_DISPATCH = 3` in `js/company.js:7`. It is used at `js/contract.js:527-528` and `:557`, and in the UI text at `js/ui-tabs.js:562` and `:580`.
- `MAX_GROUPS = 3` in `js/muster.js:67`. A 4th company is silently dropped at `:84` and `:109`, and the same cap is used at `:122` and `:150`.
- `MAX_GROUPS = 3` in `js/battle.js:540` (old `plan`, used at `:559`, `:585` and `:657`).
- The middle-group stagger applies only when there are exactly 3 groups (`js/battle.js:697`).
- `BM_CAL_GROUPS: [1,1,1,0.914]` in `js/stats.js:136` is clamped at `:493` (`G[min(nG, len-1)]`), so 4 groups reuse the 3-group factor rather than producing NaN. It does need a 4-group value later, as part of balancing.

### 2. Simulation cost

The specs were real late-game battle-mode lineups: a bot game in battle mode with pace rule 3, days 180–267, lineup level 32, five real 5-person companies. The large enemy is the 거인왕 고르무드 boss unit. Measurements are the median of 20 fights, Node 22 on a 2.1 GHz Xeon. Scripts: `bench.js` and `collect.js`; numbers in `bench_out.json`.

**Fights that end on their own (late lineups win quickly):**

| Fight | Units | ms per fight | Ticks | µs per tick | ms per simulated second |
|---|---|---|---|---|---|
| Today, real late fight (3 groups each side) | 28 | 22.6 | 147 | 158 | 3.2 |
| 5 vs 1 boss | 6 | 7.2 | 174 | 42 | 0.84 |
| 10 vs 1 boss (HP x2) | 11 | 11.9 | 152 | 78 | 1.56 |
| 15 vs 1 boss (HP x3) | 16 | 18.6 | 150 | 121 | 2.42 |
| 20 vs 1 boss (HP x4) | 21 | 37.4 (max 57) | 194 | 183 | 3.65 |
| 15 vs 15 | 30 | 35.2 | 104 | 323 | 6.5 |
| 20 vs 15 | 35 | 32.9 | 103 | 309 | 6.2 |
| 20 vs 20 | 40 | 48.6 | 107 | 465 | 9.3 |

Short fights have higher µs per tick because setup (`passiveStart`, `ultStart`) and ultimates/VFX happen early.

**Worst case: every unit stays alive for the full 90 s (1801 ticks, HP x1000):**

| Units | ms per 90 s fight | ms per simulated second |
|---|---|---|
| 6 (5 vs 1) | 38 | 0.42 |
| 11 | 77 | 0.85 |
| 16 | 153 | 1.70 |
| 21 (20 vs 1) | 248 | 2.76 |
| 30 (15 vs 15) | 393 | 4.36 |
| 35 (20 vs 15) | 529 | 5.87 |
| 40 (20 vs 20) | 747 (max 907) | 8.3 |
| 60 | 1919 | 21.3 |
| 80 | 3583 | 39.8 |

**Scaling:** cost per tick grows roughly as n^2.2–2.3; the exponent from 40 to 80 units is log(4.8)/log(2) = 2.26. Every pass compares all units with each other, and there is no path-finding grid, only local steering. A CPU profile of 12 worst-case 20v20 fights (`prof.js`, `prof_summary.js`) breaks down as:
- **`step` itself (about 59% self time, partly inlined into `run`):**
  - the pairwise push-apart pass over all unit pairs, with a box early-out (`js/battle.js:2308-2338`);
  - the per-unit target scan over all live units (`:2236-2242`). It calls `crowdOf` (`:773`, up to 5 slots) and `preferBonus` for each candidate, but only when a unit retargets, every 0.4–0.7 s.
- **`steer`** (`:814-846`), over all live units for each moving unit every tick: 4.6% self.
- **`crowdedAt`** (`:961`), for each ranged unit: 2.5%.
- **`trigOne`/`ultCheck`** (ultimates, every 5 ticks, `:1364`, `:1507`): 3.9%.
- **`passiveTick`** (every `PT=5` ticks, `:1131`): 2.3%.
- **Garbage collection:** 3.9%.

**What it means in play:**
- **A 20v20 fight decided on return:** typically 20–50 ms on desktop. The worst case, a 90 s time-out with nobody dying, is about 0.75 s on desktop and plausibly 3–5 s on a 4–6x slower phone. It is a synchronous freeze on return, roughly doubled when the replay re-checks the hash.
- **20 vs 1 calamity:** about 0.25 s worst case on desktop, about 1–1.5 s on a phone. That is cheaper than today's 15v15 worst case (0.39 s).
- **Live playback:** at x4 speed the game simulates about 104 ticks per second (`js/battle.js:160`: speed x 1.3 / DT). For 20v20 that is about 45 ms of CPU per second on desktop (about 4.5%) and about 25% on a 6x-throttled phone.
- **Bot sims:** a 267-day battle-mode game took 17 s wall time with 309 fights. Only decisive battles (결전) would get 4 groups, so the effect on bot sims is small.

### 3. Rendering in the browser

The draw path is `draw` at `js/battle.js:3544-4005`, called from the `requestAnimationFrame` loop (`:152-226`). For each live unit it draws:
- a shadow ellipse with `fill` (`:3628`);
- the body with `blit`, one `drawImage`, plus save/restore when the unit faces left (`:3004-3013`);
- a rim from cached outline canvases with `drawRim`: 2 `drawImage` on dark ground, 1 on light (`:3064-3079`);
- an extra white silhouette when hit, a buff glow, and the captain's flag (one `drawImage` each);
- HP bars and name tags: `segBar` is 1 + up to 15 `fillRect` for captains, named units and bosses (`:3524`); ordinary units get 2 `fillRect` only when hurt; tags are 2 `fillRect` + 1 `fillText`.

There are also extra blits for hidden captains and see-through under large monsters, and full-canvas images each frame: background, foreground and vignette (`:3548`, `:3804`, `:3991`). Particles are capped at 500 and sparks at 300 (`:3206`, `:191`), each one `fillRect`. The label and occlusion placement is pairwise between units (`:3664-3712`, `:3817-3826`), but at 40 units that is about 1.6k rectangle tests, which is trivial.

**Measured in headless Chrome:** `render.js` and `render3.js` play the real `Battle.play` (real sheet art, forest terrain) with canvas calls counted and each animation-frame callback timed. All fights used HP x8 so most units stay alive. The browser was warmed first (12 s of the same fight), then measured for 8–10 s.

| Fight (live units) | drawImage per frame | fillRect | fill | save | Desktop avg ms | 4x throttle avg / p95 ms, fps | 6x throttle avg / p95 ms, fps |
|---|---|---|---|---|---|---|---|
| Today 15v15 (27) | 78–82 | 264–294 | 14 | 22 | 0.96 | 3.6 / 9.6, 81 | 8.2 / 23, 40 |
| 20 vs 1 boss (21) | 80–85 | 333–358 | 10.5 | 3 | 1.07 | 5.6 / 19, 69 | 12.1 / 43, 38 |
| 15v15 (28) | 84–88 | 370–393 | 15 | 20 | 1.08 | 4.2 / 12, 73 | 8.9 / 26, 39 |
| 20v15 (34) | 100–110 | 407–458 | 17.5 | 22 | 1.28 | 7.3 / 23, 52 | 14.7 / 45, 30 |
| 20v20 (37) | 102–118 | 375–450 | 20 | 24 | 1.45 | 8.7 / 28, 47 | 15.2 / 48, 29 |

- **Calls per unit:** about 2.5–3 `drawImage` per live unit (body plus 2 rim layers on dark ground), plus 10–15 `fillRect` per unit counting bars, particles and sparks.
- **Overdraw:** 40 units x 3 layers x an 80x80 cell is about 770k pixels, about 3.3 screens' worth at 640x360. That is light for a GPU-backed canvas.
- **Verdict:**
  - Desktop has huge headroom at 21–40 units: 1.5 ms per frame against a 16.7 ms budget.
  - On a mid phone (4x) a 40-unit fight averages about 8.7 ms per frame, with p95 around 28 ms, so occasional dropped frames.
  - On a low phone (6x) it drops to about 29 fps (p95 48 ms), against about 40 fps for today's fight.
  - 20 vs 1 calamity is close to today's cost.
  - The spikes are mostly first-use caches and garbage collection: `sheetRecolor` reads each sheet x company colour, `opaqueBox` and `edgeOf` read each new frame (`:2893`, `:3081`, `:3037`). Each extra company colour adds more of them.
  - Caveat: my timing is JavaScript time only. Canvas rasterisation on a real phone runs on the GPU and is not included, and Chrome's CPU throttling only approximates a phone.

### 4. Screen space (640x360, 2x zoom)

**The field:** units stand on logical y 80–170 (`js/battle.js:20`), i.e. 180 px of depth on screen. x runs 14–306 (`:30` EDGE). Bodies are about 16x32 logical (32x64 px on screen, per `:20` and `:539`). Same-side spacing is 18x18 logical (`:23`).

**Formation:** a 5-person formation spans ±10 in depth (`FORM_FRONT`, `FORM_BACK` at `:671-673`) plus ±2 jitter, so about 20–24 deep.
- With 3 groups the bands are 30 apart, and the middle band is shifted back 14 (`:697`).
- With 4 groups the bands are 22.5 apart (cy = 91.25 / 113.75 / 136.25 / 158.75; extremes 81 to 169, inside the field), and there is no shift. Group i's lower front slot and group i+1's upper front slot end up only about 2.5 apart in depth, on the same x.

**Measured** (`layout.js`; covered = share of an ally's body box hidden by units drawn in front of it):

| Fight | Same-side overlapping pairs at start | Closest pair, as a fraction of required spacing | Allies more than 50% / 80% covered at start | Allies more than 50% covered, average over first 10 s |
|---|---|---|---|---|
| 3 groups (15v15) | 9 | 0.82 | 0 / 0 | 0.2 |
| 4 groups (20v20, 20v15) | 16 | 0.08 | 6 / 3–4 | 1.1–1.2 |
| 20 vs 1 boss | 9 | 0.08 | 6 / 3 | 1.7 |

Average ally coverage once the fight is moving is 0.22–0.26 with 4 groups, against 0.15–0.23 today.

**Verdict:** 20 allies fit. The push-apart pass resolves the start overlap within about 1 s, and fighting density stays close to today's. Two things need attention:
- **The opening frames:** units start nearly stacked. A layout fix would remove this: stagger alternate bands in x (like the 3-group shift at `:697`), or use 2 columns of 2 groups.
- **Label space:** about 1 ally at a time is more than 50% hidden, against about 0.2 today. The existing outline for hidden captains (`:3690-3712`) covers captains only.

### Files
In `/tmp/claude-0/-home-user-pixel-management/e0835d66-bd95-539c-bed6-4bd85f4f7ab9/scratchpad/survey/`:
- Scripts: `collect.js` (real specs), `bench.js` (simulation cost), `prof.js` and `prof_summary.js` (CPU profile), `mkspecs.js`, `render.js`, `render2.js` and `render3.js` (browser), `layout.js` (screen space).
- Outputs: `specs_s1.json`, `bench_out.json`, `render_specs.json`, `render_out.json`, `CPU.20261204.205217.9154.0.001.cpuprofile`.

---

## hero-chapters

## Hero chapters vs ordinary promotions: survey and three designs (read-only, HEAD 44a2f24)

No repo files were edited. Scratch scripts and raw output are in /tmp/claude-0/-home-user-pixel-management/e0835d66-bd95-539c-bed6-4bd85f4f7ab9/scratchpad/survey/:
- load.cjs, quant.cjs, model.cjs, model2.cjs, model3.cjs, grid.cjs: static power model
- timing.cjs, timing2.cjs: instrumented bot runs
- summ.py: timing summary
- tb_*.jsonl, tr_*.jsonl, b2_*.jsonl: raw run output

Bot runs used SIM_PACE_KNOBS on (paceRule 3), 400 days, battle seeds 1–16 and roll seeds 1–8. All 24 runs ended in salvation: battle D222.5 [203–265], roll D306.

**Main finding:** the "Lv40 hero bottleneck" in D21c is caused entirely by the two heroes with only 2 chapters (marisol, oswin), not by chapter pacing. Their final cap index is 2, so they stay at cap 40 forever. In practice, 3-chapter heroes finish all 3 chapters by about L20.

---

### (a) How hero chapters work now

**Recruitment.** A hero joins the recruit pool when `rankIndex() >= h.unlock` and standing with its faction is above −30 (`js/contract.js:1063-1072`). Hire level is `h.level`, between 3 and 10 (`makeHero`, `js/contract.js:1049-1061`).

| Hero | unlock | hire L | chapters |
|---|---|---|---|
| kai | 1 | 3 | 3 |
| seraphine | 2 | 4 | 3 |
| lyra | 3 | 5 | 3 |
| grom | 3 | 5 | 3 |
| astel | 4 | 6 | 3 |
| marisol | 4 | 9 | **2** |
| oswin | 5 | 10 | **2** |

Data is in `js/content.js` (kai from line 111, marisol from 302, oswin from 334).

**What opens a chapter.** `checkHeroes` (`js/contract.js:1073-1095`) posts the chapter contract only when all of these hold:
- `m.bond >= ch.bond`. The thresholds are 3 / 8 / 14 for every hero.
- `provinceOpen(ch.province)`.
- The chapter is not already posted or in progress.

There is **no level gate and no day gate.**
- Bond rises by 1 per won mission the hero is on, or by 2 if its faction standing is at least 45 (`js/contract.js:735`).
- Contract star = `clamp(max(TIER_LEVELS[tier][0], rank+2), 1, 10)` (`:1086`). It also gets reward ×1.5, rep ×2, size 3 + grow, `noDeadline` and `STORY_EXPIRES`.
- The hero's own company must be sent (`storyHeroMissing`, `:521-524`). A lost chapter is reposted (`:917-922`).

**Caps and growth by chapters completed.** `heroCh = min(hs.ch, 3)` (`js/game.js:398`). Caps are read in `levelCap` / `heroCaps` (`js/game.js:400-406`).

| | ch0 | ch1 | ch2 | ch3 |
|---|---|---|---|---|
| Cap, old rules `HERO_CAPS` (`js/classes.js:499`) | 15 | 22 | 30 | 40 |
| Cap, pace `LEVEL_TUNING.pace.caps.hero` (`js/classes.js:144`) | 15 | 25 | 40 | 60 |
| Growth ×, `HERO_GROWTH` (`js/classes.js:500`) | 0.62 | 0.75 | 0.88 | 1.0 |

- Growth applies to the `HERO_CLASSES` growth values (`js/classes.js:503-546`) in `growthOf` (`js/game.js:413-418`). Bonuses do not apply backwards to levels already gained.
- **2-chapter heroes never get past index 2.** That means a permanent cap of 40 under pace (30 under old rules), growth stays at 0.88, and they never awaken.

**What completing a chapter grants** (`completeStory`, `js/contract.js:1099-1124`):
- **Ch1:** a legendary item (for example kai's bow, dex +13 / str +4) and no stats.
- **Ch2:** small stats (for example dex +5 hp +8, or str +5 hp +15) and rep 80–120.
- **Ch3:** small stats, rep 150, and `awaken`. Awaken is ×1.15 on hp and attack in battle (`js/stats.js:286`) and on roll power (`js/game.js:761`).
- **Every chapter:** passive fx scale `1 + 0.25·ch` (`js/game.js:476`, `:550`). This only affects battle through `fx.self` (grom `all 0.15`; the others are type-specific).
- **Never:** no class change and no new skill. `acts` / `aideActs` are fixed. `HERO_P` stays at ×1.0 regardless of chapter (`js/classes.js:640-650`).
- **UI bug (text only):** `js/ui.js:84` prints the `HERO_CAPS` / `HERO_GROWTH` constants, so pace games show 15/22/30/40 instead of their real table.
- **Exam:** it already counts heroes by level, not chapter: L≥20 counts as master, L≥10 as advanced (`examTier`, `js/game.js:273`).

### (b) Ordinary promotion

- **Tiers** (`UNIT_TIERS`, `js/classes.js:106-110`):
  - Advanced at L10 for 350g.
  - Master at L20 for 900g.
  - Caps are 10 / 20 / 30 under old rules, 10 / 20 / 60 under pace (`js/classes.js:144`; `tierCap`, `js/game.js:408`).
- **Cost:** `promoteCost` (`js/game.js:231-234`) applies the training-ground discount of −6% per level under pace facilities.
- **Promotion code:** `promote` / `promoteMaster` (`js/game.js:561-588`) bank the overflow XP.
- **What a promotion grants:**
  - A flat stat bonus (`applyPromotion` / `applyMaster`, `js/game.js:589-600`).
  - A new skill `b` (`PROMOTIONS` `js/classes.js:172-213`, `MASTERS` `:217-299`).
  - Added growth (`js/game.js:419-421`).
  - One passive per tier, which stack (`MEMBER_P`, `js/classes.js:598-638`).
  - Mission fx.
- **Size of the jump.** Averaged over all 20 class paths; no gear, trait or passive. Score is the per-unit strength term √(K·A·rate·HP·(1+D/max(20,A)))×5 used by `Stats.strength`.

| | Score | Change at same level | Skill rate | Stat sum | HP | Roll power |
|---|---|---|---|---|---|---|
| L10 base | 126 | | 0.9 | 48.6 | 64 | 85 |
| L10 advanced | 152 | **+20.3%** | 1.1 | 54.7 | 70 | 94 |
| L20 advanced | 269 | | | | | 176 |
| L20 master | 315 | **+16.9%** | 1.3 | +9.2 | +8.5 | 191 |

- Score per level rises from 9.5 (base) to 11.7 (advanced) to 15.0 (master): ×1.23 then ×1.28.
- L60 master scores 916, against 738 for an advanced unit that never takes master (+24%).
- L20 master is +44% over L20 base with no promotions.
- Most of each jump is the skill-rate change, which works like a permanent multiplier: +22% and +18%.

### (c) Size of each hero chapter jump (same metric, current pace)

The three steps, at the levels where heroes actually finish them (median L13 / L18 / L20):
- **Ch1:** **+0%** in stats; only grom gets +1.7% from fx. The ch1 item would add about +10–12% if equipped, but it replaces normal gear.
- **Ch2:** **+2.6–9%**.
- **Ch3:** **+16–20%**, almost all of it from awaken.
- Growth ×0.62 → 0.75 → 0.88 → 1.0 adds up to ×1.61 over three chapters, close to ordinary's ×1.63 over two promotions.

Hero/ordinary ratio by level (average of kai, seraphine, lyra, astel), with chapters at the actual levels:

| Level | 10 pre | 10 post | 15 | 20 pre | 20 post | 30 | 40 | 60 |
|---|---|---|---|---|---|---|---|---|
| Ratio | 1.40 | 1.16 | 1.12 | 1.21 | 1.22 | 1.27 | 1.29 | 1.31 |

- The 1.40 → 1.16 drop at L10 is the ordinary advanced promotion, which heroes have no equivalent for.
- grom sits at 1.8–2.25 because of `self.all`.
- marisol drops to **1.00–1.01 from L20 on** and oswin to 1.21–1.23, because they never get awaken or growth 1.0.

### (d) When chapters actually happen vs promotions

**Battle mode, 16 seeds** (rank B D75, A D121.5, S D174.5). Values are median [p10–p90].

| Event | Day | Level | Other |
|---|---|---|---|
| Ordinary advanced | D83 [52–155] | L10 | waits at cap 3 days [0–24]; first per seed D55.5 |
| Ordinary master | D125 [98–179] | L20 | waits at cap 9 days [0–31]; first per seed D112 |
| Hero ch1 | D94 [30–135] | L13 [6–15] | at cap first in 24/78 cases (median 16 days, p90 61) |
| Hero ch2 | D117 [50–165] | L18 [9–22] | at cap first in 4/78 |
| Hero ch3 | D131 [80–180] | L20 [13–26] | at cap first in 0/67 |

- Chapter posted → completed: 7–10 days median (p90 24–30). That is about the same as ordinary waiting at cap before promoting.
- Per-hero levels at ch1 / ch2 / ch3: kai 6 / 9 / 16, seraphine 10.5 / 16.5 / 19, grom 14 / 18 / 22, lyra 15 / 21 / 25, astel 15 / 19 / 25, marisol 15 / 20 / –, oswin 15 / 23 / –.
- Day first reaching L10 / L20 / L40: ordinary D59 / 107 / 189, heroes D92 / 126 / 192.
- Bond when a hero first reaches each level, median [p10–p90]: L10 2 [0–12], L15 5 [0–20], L20 15 [10–26].
- Bond vs the current thresholds: bond is under 3 at L10 in 60/97 cases, under 8 at L15 in 61/96, and under 14 at L20 in 32/78.

**Roll mode, 8 seeds.** Ordinary advanced D55.5, master D116. Hero chapters at D49 / 75 / 96.5 and L10 / 13 / 18.5, all before master.

**D21c F1 battle, salvation snapshot** (`docs/agents/reports/data/D21c/weak-companies.csv.gz`, `blockers.csv`):
- 23 capped heroes in companies averaging below 50: marisol (ch2, cap 40) 21, oswin (ch2, cap 40) 1, marisol (ch0, cap 15) 1.
- F0: 29 of 29 are marisol.

**Conclusion:**
- For 3-chapter heroes, chapter *timing* already roughly brackets the two promotions: ch1 and ch2 fall around the advanced window, ch3 around master.
- The *jump sizes* do not match: about 0 / +5% / +18% against +20% / +17%. Heroes therefore lag ordinary units in the middle game (ratio dips to 1.12).
- The timing is set by bond, not level: kai can finish ch2 at L9, while astel waited 61 days at cap.
- 2-chapter heroes are permanently capped at 40.

### (e) Three designs

All three apply only to new games created with a new `s.paceRule = 4`:
- Change `js/game.js:75` from `3` to `4`.
- Add `heroPace() { return this.pace() && this.state.paceRule >= 4; }` next to `facPace` (`js/game.js:227`).
- Put the new table in a separate object, for example `HERO_PACE` next to `HERO_CAPS` (`js/classes.js:499`), with `null` meaning old behaviour. Do **not** change `LEVEL_TUNING.pace.caps.hero`, because `LEVEL_PACE` is read by every game with paceRule 1–3 and changing it would alter them.

Every design also fixes 2-chapter heroes: their final chapter maps to the last index, so they get the final cap and multiplier.

**Design A (recommended): three chapters on two promotion gates, at L10 / L15 / L20.**

`HERO_PACE = { gate:[10,15,20], bond:[2,4,8], caps:[10,15,20,60], caps2:[10,20,60], idx2:[0,1,3], mul:[1,1.20,1.28,1.40], growth:[0.62,0.80,0.85,0.85] }`

- **Pairing:**
  - Ch1 matches the advanced promotion: ×1.20, i.e. +18% measured against +20.3%.
  - Ch2 + ch3 together match master: ×1.28 / ×1.40, i.e. +6.1% at L15 and +8.6% at L20, about +15% combined against +16.9%.
- **Awaken is absorbed** into `mul` for pace-4 games, so there is no separate ×1.15.
- **Resulting hero/ordinary ratio** is flat at about 1.40 from L10 to L60:

| Level | 10 | 15 | 20 | 30 | 40 | 60 |
|---|---|---|---|---|---|---|
| Ratio | 1.37 | 1.40–1.48 | 1.40 | 1.39 | 1.40 | 1.39 |

- grom is about 2.33. With `idx2`, marisol is 1.31 and oswin 1.55.
- **Lower-premium variant "A30":** growth `[0.62,0.62,0.72,0.72]` gives 1.38 / 1.28 / 1.25 / 1.23 / 1.21 at L15 / 20 / 30 / 40 / 60. This keeps today's late premium (~1.3) while still giving the same-sized jumps at the gates.
- **Bond** becomes a light secondary condition. With [2, 4, 8] it would still bind in 47/97, 33/96 and 1/78 cases at the three gates. Alternatively, gate on level only.
- **Why A:**
  - The exam rule "hero L20 = master" (`js/game.js:273`) becomes literally true.
  - The L40 cap disappears entirely.
  - It matches the timing already observed (L13 / 18 / 20).
- **Changes:**
  - `js/game.js:398` `heroCh`: when pace-4, map through `idx2` if the story length is 2; when `hs.ch >= len`, use 3.
  - `js/game.js:400-406` `levelCap` / `heroCaps`: use `HERO_PACE.caps` / `caps2`.
  - `js/game.js:413-418` `growthOf`: use `HERO_PACE.growth`.
  - New `Game.heroMul(m)`: pace-4 returns `mul[idx]`; otherwise returns `m.awakened ? 1.15 : 1`. Use it at `js/stats.js:286` and `js/game.js:761`.
  - `js/contract.js:1077`: add `|| (heroPace && m.level < gate[storyIdx])` and use the `bond` table.
  - `js/contract.js:1120`: change the awaken log text "+15%" for pace-4.
  - UI: `js/ui.js:83-84` should show the level requirement and the game's own caps, growth and multiplier; this also fixes the existing `HERO_CAPS` display bug. `js/ui.js:275` and `js/ui-tabs.js:23,28` can stay as they are.
  - Optional: in pace-4, `examTier` (`js/game.js:273`) counts a hero as master only once its chapter index is 3. This is more faithful, but could delay the A exam while ch3 is waiting.
  - Bot: no policy change needed. Story contracts already get priority 1e6 (`tools/sim/bot.js:353`, `:366`).

**Design B: one chapter per promotion, plus a late awakening.**

`gate:[10,20,40], caps:[10,20,60,60], mul:[1,1.20,1.40,1.54], growth:[0.62,0.80,0.80,0.80]`

- Ch1 = advanced (+18%), ch2 = master (+15%), and the cap opens to 60 at ch2 exactly like a master unit.
- Ch3 is an "awakening" offered at L40 (around the S / seal-preparation stretch), worth ×1.10, i.e. +9.2%. It opens no cap, so it can never block growth.
- Ratio by level:

| Level | 10 | 20 | 30 | 40 pre | 40 post | 60 |
|---|---|---|---|---|---|---|
| Ratio | 1.37 | 1.39 | 1.36 | 1.35 | 1.47 | 1.46 |

- 2-chapter heroes stop at ×1.40: marisol about 1.26–1.31, oswin about 1.48–1.55.
- Same code points as A. Ch3 posting needs `level ≥ 40`. Under pace, the ch3 contract star at S rank would be ★8 (`rank+2`, `js/contract.js:1086`); the plan's `SPECIAL_PAR` would apply here if it is added.
- This gives heroes a deliberate late-game edge, which suits the "5 companies at L50" target. However, ch3 has no ordinary counterpart.

**Design C: no new multiplier code; one-time stat percentages at L10 / L15 / L20.**

- At completion (`js/contract.js:1105-1120`), when pace-4: str / dex / int / maxHp are multiplied by +20% / +7% / +9.5%. Awaken and the reward stats are turned off.
- Same gates and caps as A.
- The measured jumps are exact (+20.4% / +7.0% / +9.5%), but because the bonus does not compound, the hero/ordinary ratio decays with level:

| Growth table | Ratio at L20 → L60 |
|---|---|
| `[.62,.80,.85,.85]` | 1.32 → 1.12 |
| `[.62,.90,1.0,1.0]` | 1.41 → 1.27 |
| `[.62,1.0,1.1,1.1]` | 1.47 → 1.37 |

- This touches the fewest code paths (`completeStory`, gate, caps, `growthOf`), but it is less faithful than A, because ordinary units gain a permanent skill-rate multiplier.

**Shared caveats:**
- The score metric leaves out passives. Ordinary units gain `MEMBER_P` passives at both promotions, while `HERO_P` stays fixed and applies only in the deputy slot.
- Gating ch1 at L10 delays early heroes' first chapter. Kai currently finishes ch1 at L6, about D20, so chapter rep (80–150) also moves later. Rank is gated by the exam anyway.

**Determinism:**
- Games with no paceRule or with paceRule 1–3 must stay byte-identical: off md5 `e0c584775c2830842607ee74244d8928`, pace-on (3) md5 `5881352432e6d3f74604b419de77c30e`.
- Recommended check: a new game forced back to `paceRule = 3` must reproduce 5881352…, like the existing 2 → `2247067a…` and 1 → `aad1711a…` checks.
- The new pace-on md5 should be recorded once. Changing chapter timing moves `makeContract` calls to `Math.random` and changes rep and standing timing, so the whole world diverges. That is expected for paceRule 4 only.
- Add a `tools/sim/profiles/old_hero.json` (`HERO_PACE: null`) so that pace-on + old_hero reproduces paceRule 3.
- Add an `endings.js` scenario "pace-heroes", modelled on `'pace-facilities'` (`tools/sim/endings.js:624`). It should check that gates, caps, the multiplier and 2-chapter mapping survive a save/load round trip, and that paceRule-3 games show no change.
- **For the next D22 paired run, measure:**
  - Hero ch1 / ch2 / ch3 days against ordinary advanced / master days.
  - Days heroes spend at cap per gate.
  - T3b (each company averaging ≥ 50).
  - The A-rank day, because heroes in the L10–20 range get stronger under A and B (ratio 1.12–1.22 → about 1.37–1.40).


---

## synthesis

## Synthesis for the lead planner: 4-company sorties and hero chapters on promotions

All work was read-only; no repo file was edited and `git status` is clean. HEAD is 45770f2. The hero survey ran at 44a2f24; the only change since then is plan §9.1 (`docs/plans/2026-12-04_late_growth_top_tier.md:318-330`), a doc-only commit, so its code line references still hold. That commit does matter to the hero design, as section 2 explains.

### 1. Sending 4 companies (20 people) to one fight

**Current limits** (I checked these in code):

| Item | Value | Where |
|---|---|---|
| Companies per contract | `MAX_DISPATCH = 3` | `js/company.js:7`; `dispatchSlots = min(3, campaign ? slots : 1)` at `js/contract.js:528` |
| Groups per side, battle mode | `MAX_GROUPS = 3` | `js/muster.js:67`, used at `:84, :109, :122, :150, :199` |
| Groups per side, roll-mode replay | `MAX_GROUPS = 3` | `js/battle.js:540`, used at `:559, :585, :657` |
| Normal contracts | 1 company; the issuer's aid groups fill to 2 or 3 | |
| Decisive battle (결전) | 2 slots below ★7, 3 at ★7 and up | |
| Final battle | 3 slots, `FINAL_SIZE` 14 | `js/contract.js:9` |
| Final battle requirement | calamity strength × 33, independent of our headcount | |
| Boss contracts | 1 company against 3 enemy groups | |
| Companies the guild can own | 5 | |
| Seal-preparation gate | already requires 5 companies at average level 46 | `js/data.js:265` `[5,2,46,0]` |

**Runtime: computationally fine.** The two surveys used different lineups but agree:
- **Today's 3v3 fight** (28–29 units): about 22.6 ms per fight.
- **4v3** (34 units): about 23 ms.
- **20 vs 1 boss:**
  - 14 ms (base classes, level 40) to 37 ms (real level-32 lineups, boss HP ×4) when the fight ends on its own.
  - About 0.25 s in the worst case, a full 90 s with nobody dying.
- **20v20 (40 units):** about 49 ms typical, 0.75 s worst case on desktop.
- **Scaling:** cost per tick grows about n^2.26, because every pass compares all unit pairs.
- **Phone, estimated:** a worst-case 40-unit fight would freeze for about 3–5 s on return, doubled if the replay re-checks the hash. 20 vs 1 is about 1–1.5 s, cheaper than today's 15v15 worst case (0.39 s on desktop).
- **Bot sims:** almost no effect if only decisive battles get a 4th company.

**Browser rendering is fine on desktop; phones lose some frame rate on mixed fights.** Measured JavaScript time per frame in headless Chrome:

| Fight | Desktop | 4× throttle | 6× throttle |
|---|---|---|---|
| Today 15v15 | 0.96 ms | 81 fps | 40 fps |
| 20 vs 1 boss | 1.07 ms | 69 fps | 38 fps |
| 20v20 | 1.45 ms | 47 fps (p95 28 ms) | 29 fps |

So 20 vs 1 calamity costs about what today's fights do; 20v15 and 20v20 run at about 0.6–0.7× today's phone frame rate. Caveat: CPU time only, not GPU rasterisation.

**Screen space is the real engineering problem.**
- Placement code: `js/battle.js:695-698`, band centre `cy = TOP + 90·(i+0.5)/n`. Only the 3-group layout pulls the middle band back 14.
- With 4 groups, bands sit 22.5 apart. Neighbouring groups' front slots end up about 2.5 apart in depth, at the same x.
- Measured at the start of a 4-group fight:
  - 16 overlapping ally pairs (9 today).
  - 6 allies more than 50% hidden, 3–4 more than 80%.
- The push-apart pass clears this within about 1 s. After that, about 1 ally at a time is more than 50% hidden, against about 0.2 today.
- Fix options, any one of which works:
  - 2×2 columns (front x about 100, back x 58);
  - stagger alternate bands back 14–20;
  - shrink the formation's depth to ±8.
- Company colours: the symbol view has 3 shades per side (`js/battle_symbols.js:28-29`, `:358` uses `i % 3`), so a 4th group repeats group 1's colour. One more shade is needed.

**Changes needed and effort:**

| # | Change | Effort |
|---|---|---|
| 1 | Gate behind a new-game rule (see risks) | S |
| 2 | Split the caps per side (ally 4 / foe 3) in `muster.js:67` and `battle.js:540`, and their uses | S |
| 3 | Layout at `battle.js:695-698`, plus a new test for overlap *between* groups; today's "405 groups" test only checks within one group | M, the largest item |
| 4 | Contracts: final `slots` 3→4 (`contract.js:1034`), `FINAL_SIZE` 14→18; decide whether late decisive battles (e.g. ★10+) open 4 slots, which makes `campaignSize` 17, and set `reqSize` with it | S |
| 5 | UI text in `js/ui-tabs.js:278-279, 559, 562, 579, 580`, plus code comments; 4th company colour | S |
| 6 | Bot: `tools/sim/bot.js:372` must use `G.dispatchSlots(c)`. Otherwise it copies `slots` directly, `contract.js:556` rejects the 4-company dispatch, and the sortie silently fails | S |
| 7 | Tests: `tools/sim/endings.js:949-957` asserts `g0.length <= 3` and "no fourth group" | S |
| 8 | Plan text: `docs/plans/...:206, 316` say decisive battles stay at 3 companies and 5 together is out of scope | S |

Code total about 1.5–2.5 days.

**Balance work (about 1–2 days including bot re-runs):**
- **Enemy strength does not scale with our group count.** `finalReq` ×33 is fixed and enemies are always 3 groups, so a 4th company is a pure gain of about +25–30% expected strength.
  - That pushes salvation *earlier*, against the owner's new target of about 300 days (§9.1-1). `finalReq`, `BM_FINAL_K` / `FINAL_LV` and the decisive-battle requirement must all rise.
- **`BM_CAL_GROUPS` needs a measured 4th entry.** It is `[1,1,1,0.914]` and clamped at `js/stats.js:491`, so 4 groups silently reuse the 3-group value.
- **Retarget the plan's §M1 / D22 goal** ("seal prep, 3 companies at L50 → 85–90%") for 4 companies.
- **Big single bosses favour ranged and healers.** At most 5 melee can attack a boss at once (3 for a big monster, 2 otherwise; `meleeCap`, `js/battle.js:36`), so most of a 20-person force cannot hit a lone calamity in melee. Expect the 4th company to add less than +25% there for melee-heavy companies, and the boss's area attack (aoe 24) hits clustered allies harder.
- **Side effects:**
  - Experience is not split, so 20 people gain +33% guild experience per final versus 15.
  - Deaths in a special-fight disaster are capped at 1 per company, so up to 4.
  - Fatigue is about 45 per person for the 5-day final.
  - Only 1 company is left on the board while 4 are out.

**Recommended scope:**
- New games only. Allow 4 companies only for the final battle, and optionally for late decisive battles (★10+).
- Normal and boss contracts stay at 1 company. Enemies stay at a maximum of 3 groups.
- This fits the existing 5-company seal gate: 4 fight, 1 holds the board.

**Risks:**
- Salvation pacing, unless the requirements are raised together with the 4th slot.
- Phone frame rate if 4 groups are ever allowed against 3 enemy groups.
- Melee getting little value against a lone calamity.
- The determinism md5s change only for the new rule; old games must stay byte-identical.

### 2. Hero chapters aligned with promotions

**What happens now:**
- Chapters open on bond only (3 / 8 / 14; +1 per won mission, +2 at faction standing ≥45; `js/contract.js:735, 1077`). There is no level or day gate.
- Pace caps are 15 / 25 / 40 / 60 (`js/classes.js:144`); growth is 0.62 / 0.75 / 0.88 / 1.0. `heroCh = min(ch, 3)`.
- marisol and oswin have only 2 chapters, so they stop at index 2: cap 40 forever, no awakening.
  - This is the entire D21c "L40 hero bottleneck": 21 of 23 blockers are marisol in F1, 29 of 29 in F0. It is not a chapter-pacing problem.
- UI bug: `js/ui.js:84` always prints the old `HERO_CAPS` / `HERO_GROWTH` tables, even in pace games.

**Timing already roughly matches promotions.** Battle mode, 16 seeds:
- Chapter 1 at D94 / L13, chapter 2 at D117 / L18, chapter 3 at D131 / L20.
- Ordinary units promote to advanced at D83 / L10 and to master at D125 / L20.
- But bond decides the timing, so it varies widely: kai reaches chapter 2 at L9, while astel waited 61 days at the level cap.

**The jumps do not match:**
- Hero chapters are worth about +0% / +3–9% / +16–20%, the last almost all from awakening (×1.15).
- Ordinary promotions are worth +20.3% (advanced) and +16.9% (master), mostly from a permanent skill-rate increase.
- So the hero-to-ordinary strength ratio dips from 1.40 to 1.12–1.16 in the L10–20 range.

**Design options** (all only for games created under the new rule, in a separate `HERO_PACE` table; do not touch `LEVEL_TUNING.pace.caps.hero`):

| Design | Chapter gates | Caps | Jump per chapter | Hero/ordinary ratio | Trade-off |
|---|---|---|---|---|---|
| A | L10 / 15 / 20, bond [2,4,8] as a light extra condition | [10,15,20,60]; 2-chapter heroes [10,20,60] | ×1.20 / 1.28 / 1.40 (+18% / +6% / +9%) | flat at about 1.40 from L10 to L60 | Growth [.62,.80,.85,.85]. Variant A30 (growth [.62,.62,.72,.72]) keeps today's late premium of about 1.2–1.3 |
| B | L10 / 20 / 40 | [10,20,60,60] | ×1.20 / 1.40 / 1.54; chapter 3 is a late "awakening" | about 1.37 to 1.47 | Chapter 3 has no ordinary counterpart |
| C | as A | as A | one-time stat percentages | decays from about 1.32 to 1.12 by L60, unless growth is raised | Fewest code paths; least faithful to how promotions work |

**Recommendation: design A, with its multipliers delivered through the owner's §9.1 chapter rewards.** The owner's 12-05 addendum fixes the reward *kinds*:
- **Chapter 1:** exclusive gear with unique options.
- **Chapter 2:** a command-aide effect plus a personal passive.
- **Chapter 3:** upgrades to the basic and special skills.

A's L10 / 15 / 20 gates map onto these kinds: chapter 1 ↔ the advanced promotion, chapter 3 (skill upgrade) ↔ the master promotion's skill-rate jump. Treat `mul` as the power budget to calibrate each reward against, not as a bare multiplier:
- **Chapter 1 item:** today it is about +10–12% and competes with normal gear. It must be additive or occupy its own slot to reach about +18%.
- **Awakening ×1.15:** gets replaced by the chapter 3 skill upgrade.

Use A30 growth if the late hero premium should stay modest. Also:
- Gate on level, with bond kept light or dropped.
- Map 2-chapter heroes' last chapter to the final index.
- Build the tables per chapter index, not per hero. That suits the planned 15–20 hero pool with 4–6 random per game.

**Files to change:**
- `js/game.js:75` (rule number), `:227` (add `heroPace()`), `:398` (`heroCh` mapping), `:400-406` (caps), `:413-418` (`growthOf`), `:761` (roll power), `:273` (`examTier`, optional).
- `js/stats.js:286` (replace awakening with a `heroMul` or reward hooks).
- `js/contract.js:1077` (gate), `:1099-1124` (`completeStory` rewards, awakening log text).
- `js/classes.js:499` (new `HERO_PACE`).
- `js/content.js`: per-hero gear, aide and passive data.
- `js/ui.js:83-84` (fixes the display bug).
- `tools/sim/profiles/old_hero.json`; a new "pace-heroes" scenario in `tools/sim/endings.js`.
- The determinism checks: paceRule 3 must still give `5881352432e6d3f74604b419de77c30e`, and off must still give `e0c584775c2830842607ee74244d8928`.

### Cross-cutting

- **Use one new rule number for both reworks** (`s.paceRule = 4`), and do not bump it twice.
- **Do not use `facPace()` as the switch for 4 companies.** The sortie survey offered it as an option, but it is true for existing paceRule-3 games, which breaks the owner's "new games only" answer (§9.1-4). Use `paceRule >= 4`.
- **Re-check the A-rank day in the next D22 paired run.** Under A, heroes in the L10–20 range get stronger (ratio 1.12 → 1.40).

### Claims I could not verify, and discrepancies

1. **Not re-run:** all timing, profiling and render numbers, and the hero timing medians and power-model figures. The scripts and outputs exist in `/tmp/claude-0/-home-user-pixel-management/e0835d66-bd95-539c-bed6-4bd85f4f7ab9/scratchpad/survey/` (`bench_out.json`, `render_out.json`, `tb_*.jsonl`, `tr_*.jsonl`, `b2_*.jsonl`).
2. **20 vs 1 boss timings differ** (13.9 ms vs 37.4 ms). The setups differ: base classes at L40 versus real L32 lineups with boss HP ×4. Both are well within budget.
3. **The two reports cite different line numbers for the `BM_CAL_GROUPS` clamp** (`:470`, `:493`). It is actually `js/stats.js:491`. The behaviour (clamped to 0.914) is confirmed.
4. **The 4-vs-1-boss expected-strength line (26.2) says nothing about the 4th company's value,** because all 20 fights were won.
5. **Phone figures are CPU-throttle approximations** and exclude GPU rasterisation.
6. **Relayed answer 3 versus the plan:** the relayed answer is just 「아니」 ("no"), while plan §9.1 records it as removing only the 300-day backstop. Neither survey depends on it.
7. **Checked and correct:** caps, dispatch slots, the `bot.js:372` slot bug, the `endings.js` 3-group assertion, the layout code, the 3 shades per side, the melee caps (5 / 3 / 2), the per-company death limit, the bond rule, the `HERO_CAPS` UI bug, the `examTier` rule, the seal gate, `FINAL_SIZE`, the ×33 requirement and `BM_FINAL_K`.
