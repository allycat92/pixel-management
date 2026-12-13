> **만듦 (2026-11-30):** 장비 단련(`Game.refine`, 창고·장비 창의 「N 단련 +k」)과 후원 작전(의뢰 탭 「작전 후원」, `Game.sponsorOperation`). 후원 작전은 **재앙이 나타났거나 150일이 지나야** 열린다(검증에서 1일부터 300금 정도로 세력 평판을 살 수 있었음 — 후반 소모처라는 취지에 맞춤). 봇 정책은 `SIM_SINKS=refine,sponsor` 로만 켜진다. 측정(새 시드 11~18, 두 소모처): 365일 금화 최고 2.1만(없을 때 9.7만), 후반 승률 +0.3%p, 사망 0, 지방 이동 0.
> **주인 결정 (2026-11-30):** ① 장비 단련 — 만든다, **+5단계(최대 +25%)**. ② 대장 재초빙 — **만들지 않는다**(떠난 대장은 영영 떠남). ③ 후원 작전 — **만든다**(지방 빼앗기 없음, 지방 2개 이하 세력 대상 금지).

# 후반 금화 소모처 제안 (2026-11-30)

보상은 그대로 둡니다. 대신 금화가 남는 길드만 골라서 쓸 수 있는 곳을 만듭니다.
금화가 모자란 판은 손해를 보지 않습니다.

---

## 1. 문제: 숫자로 보기 (Q32)

Q32는 봇이 8판을 365일씩 돌린 시험입니다. 전투 판정은 기본값이었습니다.

| 시점 | 가장 가난한 판 | 가운데 판 | 가장 부자인 판 |
|---|---:|---:|---:|
| 150일 | 503 | 6,925 | 46,152 |
| 240일 | 2,963 | 19,181 | 77,204 |
| 365일 | 11,378 | 41,372 | 255,117 |

- 잘 풀린 판은 120–150일부터 매달 금화가 늘기만 합니다.
- 한 판은 331일에 더 올릴 시설이 하나도 없었습니다.
- 판마다 차이가 큽니다. 1만 금으로 끝나는 판도, 25만 금으로 끝나는 판도 있습니다.
- 이 봇은 여분 장비를 많이 삽니다(1년에 13만–33만 금). 필요한 장비만 사는 사람이라면 금화가 더 남습니다.
  - 지금 코드에서 다시 재 보니 가운데 판이 8.9만 금이었습니다.
  - 필요한 장비만 사게 하면 22만 금이었습니다.

**결론:** 금화를 줄이면 가난한 판이 먼저 무너집니다. 그래서 부자일 때만 쓰게 되는 소모처가 맞습니다.

---

## 2. 추천 소모처 3가지

세 가지 모두 새 그림이 필요 없습니다. 이미 있는 화면, 카드, 초상화를 씁니다.
사망, 난이도 폭, 전술의 비중은 바뀌지 않았습니다(아래 측정).

### ① 장비 단련 — 먼저 만들 것

- **플레이어가 하는 일:** 전설 장비를 눌러 「단련 +1 (금화 N)」을 누릅니다. 이름 뒤에 「+1」이 붙습니다.
- **효과:** 한 번에 능력치 +5%. 최대 +5단계(+25%).
- **비용:** 800 → 1,200 → 1,800 → 2,700 → 4,050. 장비 하나를 끝까지 올리면 10,550금입니다.
  - 길드 전체 전설 장비를 다 올리려면 약 66만 금이 듭니다. 아무리 부자여도 금방 바닥나지 않습니다.
- **재미:** 아끼는 전설 장비가 「내 것」이 됩니다. 남은 금화가 바로 눈에 보이는 힘이 됩니다.
- **막는 것:** 세력에서 빌린 장비와 출격 중인 단원의 장비는 단련할 수 없습니다. 팔 때 값은 오르지 않습니다.
- **그림·화면 비용:** 그림 없음. 장비 설명 안에 버튼 하나.
- **측정(8판, 봇이 남는 돈을 최대한 씀):**
  - 365일 금화(가운데 판): 8.9만 → 1.5만. 가장 부자인 판도 2.4만에서 멈췄습니다.
  - 150일 무렵의 가장 적은 금화는 그대로였습니다(3,020). 중반은 빠듯해지지 않았습니다.
  - 후반 승률: 86.8% → 86.5%. 사망 0.
  - 어려운 의뢰(열세 이상)가 있는 게시판: 37%. 단련이 없는 기준 시험(33%)보다 줄지 않았습니다.
- **위험:**
  - 「다 단련해야 하나」 하는 부담. → 전설 장비만, 한 단계 효과는 작게.
  - 장비를 바꾸면 들인 돈이 사라집니다. → 장비 설명에만 한 줄 적습니다. 경고창은 없습니다.
  - 힘이 조금 오릅니다(+25%). 측정에서는 승률이 거의 그대로였습니다.

### ② 대장 재초빙

- **플레이어가 하는 일:** 모집소의 떠난 대장 카드(「떠남 — 이유」)에 「재초빙 (금화 N)」 버튼이 생깁니다.
  - 돈을 내면 그 대장의 영입 의뢰 두 편을 다시 할 수 있습니다. 이겨야 합류합니다.
- **누가 대상인가:** 기한을 놓쳐 떠난 대장만. 처음에 고르지 않은 창설 대장과, 세력이 망해서 떠난 대장은 안 됩니다.
- **비용:** 초빙비 1,500–6,000(단계에 따라). 진짜 비용은 그 뒤의 주급입니다. 대장은 레벨이 오를수록 주급이 커집니다(Lv.16 약 327, Lv.20 약 440/주). 장비값도 듭니다.
- **재미:** 놓친 이야기를 다시 볼 기회입니다. 공짜 단원이 아니라 금화 + 전투로 얻습니다.
- **그림·화면 비용:** 그림 없음. 이미 있는 대장 카드에 버튼 하나. 초상화와 대사는 이미 있습니다.
- **측정(8판):**
  - 365일 금화(가운데 판): 8.9만 → 5.2만. 주급이 1년에 약 2만 금 더 나갔습니다.
  - 후반 승률 86.8% → 87.7%. 사망 0.
- **위험:** 「나중에 돈으로 되살리면 되지」 하고 기한의 긴장이 약해집니다.
  - → 떠난 뒤 30일이 지나야 가능하게 하고, 초빙비를 비싸게 합니다.

### ③ 후원 작전

- **플레이어가 하는 일:** 의뢰 탭의 「작전 후원」 버튼을 누르면 목록이 뜹니다.
  - 예: 「왕국 → 북부 귀족 · 공성 · ★13 · 우세 · 금화 3,940」.
  - 난이도(우세 / 백중 / 열세)는 플레이어가 고릅니다.
  - 돈을 내면 「[후원]」 의뢰 카드가 게시판에 생깁니다. 평소처럼 부대를 보내 싸웁니다.
- **효과:** 금화 보상은 없습니다. 대신 세계가 움직입니다. 의뢰한 세력의 평판이 오르고, 상대 세력의 지배력이 떨어집니다.
  - 재앙이 나타나면 재앙을 치는 작전이 맨 위에 나옵니다. 이기면 재앙이 약해집니다.
- **비용:** 그 카드가 원래 주었을 보상 × 1.5. 후반에는 한 번에 약 3천–6천 금입니다. 같은 세력은 7일에 한 번.
- **재미:** 후반 게시판에 카드가 1–3장뿐인 판이 있습니다. 이 소모처는 돈을 쓰는 동시에 싸울 거리를 만듭니다. 전쟁에서 편을 들고, 재앙에 미리 대비합니다.
- **그림·화면 비용:** 그림 없음. 버튼 하나와 목록 창 하나. 카드와 출격 화면은 그대로 씁니다.
- **측정(8판, 다른 실험대):**
  - 365일 금화(가운데 판): 21.9만 → 8.8만. 후반에 30일마다 약 1.2만 금을 썼습니다(판마다 0.4만–3.5만).
  - 승률은 그대로(0.84–0.92). 사망 0. 후원 작전 89% 승리.
- **위험:**
  - 금화로 지도를 흔들 수 있습니다. → 후원 작전은 지방을 빼앗지 못하게 합니다(지배력만 깎음).
  - 그래도 한 판에서 세력 하나가 결국 망했습니다. 세력이 줄면 의뢰도 줄어듭니다.
    → 지방 2개 이하의 약한 세력을 치는 작전은 막습니다.
  - 평화로운 세계에서는 고를 작전이 없을 수 있습니다.

---

## 3. 하지 않을 것

| 하지 않을 것 | 이유 |
|---|---|
| 의뢰 보상 깎기 | 가난한 판(1만 금대)이 먼저 무너집니다. |
| 특별 훈련(돈 내고 레벨 올리기) | 길드가 너무 세져서 어려운 의뢰가 사라졌습니다(게시판 33% → 9%). 「난이도는 플레이어가 고른다」가 깨집니다. |
| 증원 계약, 게시판 갱신, 적 매수 | 쉬운 돈벌이가 늘어서 오히려 금화가 더 쌓였습니다(+7만–21만). |
| 세력 후원금(평판을 돈으로 사기) 단독 | 후반 동맹 평판은 이미 89–96이라 쓸 곳이 없습니다. 반대로 중반에 돈을 빼 가서, 시험에서 150일 무렵 잔고가 617금까지 떨어졌습니다. |
| 보험, 약초, 패배 뒤 수습금 | 아무도 안 쓰거나, 패배 화면에 버튼만 늘어납니다. |
| 길드 축제(연회 옆 두 번째 버튼) | 버튼만 늘고 흡수량이 작습니다. |
| 경고문, 안내 자막 | 주인 방침대로 넣지 않습니다. 설명은 장비·카드 설명 한 줄로 충분합니다. |

---

## 4. 단계별 계획

**1단계: 장비 단련 (약 1주)**
- 만들기: 단련 비용·단련 기능, 장비 설명의 버튼, 저장 호환, 봇의 단련 규칙.
- 봇 시험: 8판 × 365일. 여분 장비를 사는 봇과 필요한 것만 사는 봇 둘 다.
- 성공 기준:
  - 120–180일의 가장 적은 금화가 지금보다 낮지 않다.
  - 365일 금화: 가장 부자인 판도 6만 금 아래.
  - 후반 승률 변화 ±3%p 안, 사망 0.
  - 열세 이상이 있는 게시판 30% 이상, 최고 ★는 14 그대로.
- GPT QA: 같은 시험을 따로 다시 돌립니다. 브라우저에서 버튼, 저장/불러오기, 판매가, 빌린 장비 막기를 확인합니다.

**2단계: 대장 재초빙** (주인이 「예」라고 하면)
- 확인할 것: 창설 대장과 망한 세력 대장은 안 나오는지, 영입 의뢰 두 편이 제대로 다시 열리는지, 주급이 얼마나 늘었는지.

**3단계: 후원 작전** (주인이 「예」라고 하면)
- 확인할 것: 365일에 남은 세력 수, 주인이 바뀐 지방 수, 후반 게시판 카드 수, 재앙이 약해지는지.

**마지막: 셋을 함께** 8판 돌려서 위 기준을 다시 봅니다.

> 봇은 남는 돈을 최대한 씁니다. 사람은 덜 씁니다. 그래서 측정값은 「최대로 빨아들였을 때」의 숫자입니다.

---

## 5. 주인이 정할 것

1. **후원 작전: 금화로 세력 전쟁과 재앙에 손댈 수 있게 할까요?**
   - 예 → 후원 작전을 만듭니다(지방 빼앗기 없음).
   - 아니오 → 지도는 전투로만 움직입니다. 세 번째 소모처는 빼고, 단련과 재초빙 두 가지로 갑니다.
2. **대장 재초빙: 기한을 놓친 대장을 금화로 다시 부를 수 있게 할까요?**
   - 예 → 떠난 뒤 30일, 비싼 초빙비, 영입 의뢰 두 편 다시.
   - 아니오 → 기한의 긴장을 그대로 둡니다. 떠난 대장은 영영 떠납니다.
3. **단련은 몇 단계까지 할까요?**
   - +5단계(+25%) → 더 많이 빨아들입니다. 클릭이 많습니다.
   - +3단계(+15%, 한 단계 값은 더 비쌈) → 클릭이 적고 힘 증가도 작습니다.

---
---

# Technical appendix (English)

## A. Code touch points (HEAD 7159d5c, verified)

**① Refine**
- `js/game.js`: add `refineCost(it)` = `round(TIERS[it.tier].price * 0.5 * 1.5^ref)` and `refine(it)`.
  - On first refine, store `it.base0 = {...it.bonus}`; set `it.bonus[k] = round(base0[k] * (1 + 0.05 * ref))`.
  - New item fields `ref` and `base0` are optional, so old saves load unchanged.
  - Do **not** touch `item.price`. `sellPrice` (game.js:573) stays at `price * 0.4`, so refine-then-sell is not an exploit.
  - Guard: `tier === 5` only (TIERS, content.js:82–89; 전설의 price 1,600). No `it.loan` (loan items, see game.js:605). No item worn by a merc whose company is on a mission (same rule as `equipGuard`).
  - Name suffix "+k" in the item label; `stats.refines` counter.
- UI: one action in the item detail/tooltip (owned-item rows use `itemRow`, js/ui-tabs.js:846, storage at :871; merc equipment slots in js/ui.js). Show only when refinable and affordable. Tooltip line: refine is lost when the item is replaced.
- Bot: opt-in policy in `tools/sim/bot.js` (prototype: `sinkbot.cjs` `refine`, tier ≥ 5, up to 5 items a day, reserve = 3 weeks of wages + upkeep + 2,000).
- No RNG.

**② Re-court**
- `js/captains.js`: `recourtCost(key)` = `1500 + 1500 * phaseIndex`; `canRecourt(key)`: status `lost`, captain phase open, and every failed condition is `dayMax` (faction-destroyed losses stay lost); `recourt(key)` sets status `pursuing`, `recourted: true`.
  - Add: `lostDay` stored where status becomes `lost` (captains.js:134), and require `day - lostDay >= 30`.
  - Starter non-picks become `lost` with no `why` and no phase (captains.js:100). The prototype excludes them through `captainPhase(key)`; add an explicit `STARTER_CAPTAINS` check and a test.
- UI: one button on the lost captain card (label at js/ui-tabs.js:733).
- No world RNG; joining still goes through `completeCaptainChapter` and its mission RNG.

**③ Sponsored operation**
- `js/contract.js`: `sponsorOptions()`, `sponsorCost(c)` (= the card's reward × 1.5), `sponsorOperation(opt)`; card gets `reward = 0`, `sponsored = true`, `expires = day + 7`, title prefix "[후원]".
  - Card creation must use `Stats.rng(Stats.mix(salt, day, k, 0x5b0))`, not world RNG, so the preview equals the bought card and buying does not reroll tomorrow's world.
  - `spGuard` in `applyContractEffects` (contract.js:700): for sponsored cards pass no new owner to `changeControl`, so control drops but provinces never change hands.
  - Anti-hegemon guard: no operation against a faction with ≤ 2 provinces.
  - Calamity targets listed first; their effect line shows the lower `finalReq` (contract.js:743).
  - Cooldown map per issuer (save field).
- UI: one button on the contracts tab, one `UI.openModal` list using `effectPreview(c)` and `factionTag`.
- After dispatch the existing `bseed` / `muster` / `freezeMission` / `missionRng` path applies unchanged.

## B. Sim evidence

All runs: `tools/sim/bot.js` loaded from a scratch copy via `SIM_ROOT`, `resolve:'battle'`, `equipGuard:true`, `shadow:false`, seeds 1–8, 365 days. "default" = stock bot shop buyer (buys spares, as in Q32). "smart" = upgrade-only buyer. Sink policies spend only above a reserve. Per-seed differences are noisy because the world RNG drifts once a sink is used; read medians.

**New runs for this proposal (combined prototype `final/combo` = invest/proto2 + prestige re-court):**

| variant (buyer) | day-365 gold, sorted | median | min gold d120–180 | sink fees / yr (median) | payroll (median) | late win | hard-offer boards | deaths |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| none (default) | 7.9k 12.9k 52.4k 81.4k 96.5k 98.4k 207k 412k | 89.0k | 3,020 | 0 | 207k | 86.8% | n/a | 0 |
| refine (default) | 12.9k 14.0k 14.0k 14.7k 16.3k 16.9k 20.4k 24.5k | 15.5k | 3,020 | 131.5k (33–334k) | 205k | 86.5% | 37% | 0 |
| re-court (default) | 7.9k 20.7k 31.7k 49.2k 55.0k 60.9k 134k 307k | 52.1k | 3,020 | 4.5k (0–30k) | 227k | 87.7% | 36% | 0 |
| refine + re-court (default) | 12.9k … 20.4k | 15.8k | 3,020 | 131.5k | 206k | 86.8% | 43% | 0 |
| refine + re-court + patronage (default) | 10.8k … 20.0k | 16.8k | **617** | 51.4k | 204k | 85.6% | 39% | 0 |
| none (smart) | 98.1k 108k 115k 191k 251k 342k 398k 546k | 221k | 3,020 | 0 | 206k | 86.6% | 33%* | 0 |
| refine (smart) | 14.3k … 28.4k | 21.6k | 3,020 | 252k | 207k | 88.9% | 32% | 0 |
| re-court (smart) | 34.4k 69.2k 73.5k 126k 183k 187k 341k 425k | 154k | 3,020 | 30.8k | 246k | 88.7% | 35% | 0 |
| refine + re-court + patronage (smart) | 18.6k … 26.6k | 21.0k | **617** | 281k | 208k | 85.6% | 33% | 0 |

\* from the invest run `proto_none`. "hard-offer boards" = share of late boards (sampled every 3 days, days 241–365) with a 열세-or-harder offer.

Readings:
- Refine alone pulls every seed to 13–28k at day 365 with no change to mid-game minimum, late win rate, deaths or board width. Its ceiling (~665k) means it never runs dry.
- Re-court's real cost is the wage tail (+20k payroll default, +40k smart); fees are small.
- In combinations the bot's refine reserve (3 weeks) fires before the re-court reserve (8 weeks), so re-court rarely triggers: that is a bot-policy artefact, not a design result.
- Patronage (invest version, cheap, available from standing 20) pulled gold early: min d120–180 fell from 3,020 to 617. That is the main reason it is on the "not" list.

**Earlier design runs (reused):**
- Sponsored operation (`opportunity/`, smart buyer, 8 seeds): fee 1× reward → median 219k → 118k, fees 15–162k/yr; fee 1.5× + no-capture → median 88k, fees 24–246k/yr, late ~12k per 30 days (3.9–35k); win 0.835–0.915; deaths 0; 144/161 sponsored ops won. With fee 1×, seed 8 had 19 provinces change hands (11 without). With no-capture, sponsored captures were 0 but seed 7 still lost one faction through later campaigns.
- Drill (`invest/`): late hard-offer boards 33% → 9%; ★16 cap with pay capped at ★14 only recovered to 14%. Rejected as a sink.
- Reinforcements (`opportunity/`): fee 30% → every seed richer (day-365 409k/299k/273k/313k vs 339k/111k/194k/104k); 459/462 reinforced battles won at a 우세 forecast (target 85–90%). Rejected.
- Patronage ≤70 cap (`prestige/`): late allies sit at 89–96, so one seed spent 0.

## C. Caveats
- Q32 was measured at `0eb4777`; the default-buyer baseline at HEAD 7159d5c is richer (median 89k vs 41k). Tune against both, not only the smart buyer.
- Bot policies are greedy surplus spenders; absorption is an upper bound for a human. Win rate reflects the bot's band choices (takes 우세/압도, some 백중); tactics are not modelled.
- Sponsored operation was not run together with refine / re-court (different harness).
- 8 seeds; per-seed income moves ±150–230k from world-RNG drift alone.

## D. Scratch files
- `/tmp/claude-0/-home-user-pixel-management/e0835d66-bd95-539c-bed6-4bd85f4f7ab9/scratchpad/goldsink/final/` — `combo/` (prototype copy), `h.cjs`, `sinkbot.cjs` (adds `recourt`, `rr`, `combo`), `runall.sh`, `cmp.cjs`, `out/*.json`.
- Design sources: `.../goldsink/invest/`, `.../goldsink/prestige/`, `.../goldsink/opportunity/`, baseline map `.../goldsink/econmap/`.
- No tracked files edited; nothing committed or pushed.
