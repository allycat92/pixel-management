# 영웅(특별 용병) 개편 조사 — 코드 사실 (2026-12-05, 읽기 전용)

기준: 작업 트리 그대로 (`js/` 수정 없음). 숫자는 survey 스크립트(`scratchpad/survey/summ.py`·`quant.cjs`, 켬 판 paceRule 3, 전투 16판·굴림 8판)에서.

---

## 1. 지금 영웅 7명

정의 `HEROES` `js/content.js:110-365`. 고유 직업 `HERO_CLASSES` `js/classes.js:503-546`, 부관 칸 전투 패시브 `HERO_P` `:641-650`(`:650` 에서 `HERO_CLASSES[k].p` 로 붙음).
공통 필드: `hcls`(고유 직업), `cls`(기본 직업 — 대원 직업별 지휘 보너스·외형에 쓰임), `unlock`(길드 등급 색인, F0 E1 D2 C3 B4 A5 S6), `level`(합류 레벨), `trait`(고유 특성), `faction`(연고 세력), `chapters[]` = `{bond, province, type, target|enemy, title, before, after, choice?, reward}`.

| 키 | 이름·직업 | 등장 | 합류 Lv | 특성 (`js/data.js:48-54`) | 연고 | 장 |
|---|---|---|---|---|---|---|
| kai `:111` | 카이 · 은빛 순찰자(archer) | E(1) | 3 | hawkeye 매의 눈: 파티 성공률 +8% | elves | 3 |
| seraphine `:149` | 세라핀 · 파문 성녀(cleric) | D(2) | 4 | saint: 파티 사망 0, 부상 −30% | — | 3 |
| lyra `:187` | 리라 · 가면 의적(rogue) | C(3) | 5 | shadow: 보상 금화 +25% | north | 3 |
| grom `:225` | 그롬 · 투기장 패왕(warrior) | C(3) | 5 | berserker: 전투력 ×1.25 | clans | 3 |
| astel `:263` | 아스텔 · 마탑 계승자(mage) | B(4) | 6 | arcane: ×1.1, 마법 의뢰 ×1.35 | — | 3 |
| marisol `:301` | 마리솔 · 해적 선장(archer) | B(4) | 9 | captain: 금화 +15%, 사기 하락 없음 | — | **2** |
| oswin `:333` | 오스윈 · 몰락 기사단장(warrior) | A(5) | 10 | commander: 같은 파티 전원 ×1.08 | crown | **2** |

### 1.1 장(이야기)과 보상 — 모든 영웅이 같은 틀: 1장 = 전설 장비, 2장 = 능력치+명성+칭호(+선택지), 3장 = 능력치+명성+칭호+**각성**

| 영웅 | 1장 (bond 3) | 2장 (bond 8) | 3장 (bond 14) |
|---|---|---|---|
| kai | loggers raid↔crown 「벌목 야영지 습격」 → 장비 「은빛 숲의 장궁」 dex13 str4 | elfruin envoy 「숲의 경계 회담」 **선택**(엘프안 / 왕국 중재안, 관계 crown·elves) → dex+5 hp+8, 명성 80, 칭호 숲의 수호자 | wyverncliff hunt 와이번 「세계수의 씨앗」 → dex+6, 명성 150, 칭호, **awaken**, elves +20 |
| seraphine | mist magic 늪 슬라임 「가라앉은 수도원의 역병」 → 「성녀의 묵주」(amulet) int8 hp12 | inquisition rescue↔church 「심문소의 수녀들」 → int+4 hp+12, 명성 80 | sanctum sabotage↔church 「타락한 사제의 장부」 **선택**(개혁파 / 왕국 폭로) → int+6 hp+10, 150, **awaken** |
| lyra | northroad sabotage↔crown 「세금 징수관의 금고」 → 「그림자 단검」 dex12 str5 | nfort explore 해골 「가면 뒤의 이름」 → dex+5 int+3, 80, north +10 | royal sabotage↔crown 「재상의 비밀 금고」 **선택**(국왕 / 북부) → dex+6 int+3, 150, **awaken** |
| grom | oasis raid↔cities 「투기장주의 사냥꾼들」 → 「투사의 대검」 str13 hp8 | oasis rescue↔cities 「사슬을 끊어라」 → str+5 hp+15, 90, clans +15 | redsand envoy↔crown 「부족장 회합」 **선택**(휴전 peace crown|clans / 전쟁) → str+6 hp+15, 150, **awaken** |
| astel | towerruin magic 망령 「무너진 마탑의 서고」 → 「대마도사의 지팡이」 int15 dex4 | inquisition sabotage↔church 「불탄 서고의 명령서」 → int+6 dex+2, 100 | manaspring magic 서리 트롤 「새 마탑의 초석」 **선택**(교단 / 자유 도시) → int+7, 150, **awaken** |
| marisol | oasis rescue↔cities 「흩어진 선원들」 → 「선장의 나침반」(amulet) dex9 int6 hp6 | port sabotage↔cities 「배를 가라앉힌 계약서」 **선택**(공개 / 거래 gold 800) → dex+5 hp+10, 100, 칭호 | **없음** |
| oswin | nfort defense 해골 「북부 요새의 망령들」 → 「기사단장의 백은 갑옷」 hp30 str6 | valen siege↔north 「배신의 성」 **선택**(왕에게 압송 / 용서) → str+4 hp+20, 120, 칭호 | **없음** |

- 장 열림 `checkHeroes` `js/contract.js:1063-1097`: `m.bond >= ch.bond` 그리고 `provinceOpen(ch.province)`. 의뢰 ★ = `clamp(max(TIER_LEVELS[지방 tier][0], 등급+2), 1, 10)` (`:1086`), 보수 ×1.5·명성 ×2 (`:1091-1092`), 마감 없음(`STORY_EXPIRES`), 출격에 그 영웅이 있어야 함(`storyHeroMissing` `:521-524`). 지면 다시 올라옴(`:917-923`). 마지막 장은 특별 전투 → 전투 모드에서 사망 가능(`js/muster.js:52-58 specialBattle`).
- 인연 `m.bond`: 이긴 의뢰마다 +1, 연고 세력 평판 ≥45 이면 +2 (`js/contract.js:735`). 
- 보상 적용 `completeStory` `js/contract.js:1099-1124`: `hs.ch++` → (새 판) 저장 경험치 즉시 반영(`:1105`); `rw.item` → `makeUniqueItem` 으로 **창고에** 넣음(누구나 낄 수 있음, 영웅 전용 아님); `rw.stats` → 그 단원 능력치 영구 +; `rep`; `standing`; `newTitle`; `awaken` → `m.awakened = true`. 선택지는 보고서에서 `applyChoice` `:1127-1134` → `applyEffects`(standing/relations/peace/gold).
- 장이 오를 때 자동으로 바뀌는 것 (`js/game.js`):
  - 레벨 상한 `levelCap` `:400-405` → `lvT().caps.hero[heroCh]`. 옛 표 `HERO_CAPS [15,22,30,40]` (`js/classes.js:498`), 새 판(paceRule) `[15,25,40,60]` (`:144`). `heroCh = min(hs.ch, 3)` `:398`.
  - 성장률 `HERO_GROWTH [0.62,0.75,0.88,1.0]` (`js/classes.js:499`) × `HERO_CLASSES[hcls].growth` (`growthOf` `:411-418`). 대원과 같이 소수 누적(난수 없음, `levelUp` `:432-446`).
  - 고유 패시브(의뢰 효과 fx) 배율 `1 + 0.25×ch` (`classChain` `:472-479`) → `power()` self.types/all 보너스·`partyMods` party fx.
  - 각성 `m.awakened` → `power()` ×1.15 (`js/game.js:761`), 전투 능력치표 `Stats.parts` ×1.15 (`js/stats.js:286`).
- 2장짜리 둘(marisol·oswin)은 `heroCh` 최대 2 → 새 판 상한 **L40 에서 멈춤**, 성장률 0.88, 각성 없음. ui 「최고 단계」(`js/ui.js:275`). 새 판 봇에서 「5개 용병단 모두 평균 ≥50」을 막는 주된 원인(계획 §8.1).

### 1.2 전투 키트 (고유 액티브 2 + 부관 키트 + 패시브)

| hcls | acts (대원 칸) `js/classes.js` | aideActs (부관 칸) | HERO_P (부관 칸만) `:642-648` | fx (의뢰) |
|---|---|---|---|---|
| silverscout `:504-509` | 은빛 화살 shot 1.05 cd1.1 / 숲의 비 0.9 cd8 hits4 | 기본기 cd 0.67 | 숲의 눈: 표식 +10% 3초, 용병단 사거리 +12, 큰 적 +15% | hunt·explore·escort +20%, 성공 +4% |
| exsaint `:510-515` | 들판의 기도 heal1.2 / 성녀의 기적 heal1.6 aoe30 | heal1.35 cd1.0 | 들판의 미사: 반경50 초당 1% 회복, 첫 쓰러진 아군 부활 30% | 부상 ×0.6, 사망 ×0.5 |
| outlaw `:516-521` | 가면의 칼날 1.05 exec0.3 / 연막과 단검 1.2 aoe14 stun0.8 | 같음 | 의적의 신호: 은신 4초·후열 노림·처치 시 은신, 용병단 빈사 +15% | rescue·sabotage +25%, 금화 +15% |
| pitchampion `:522-527` | 투기장 일격 1.15 / 피의 함성 aoe16 selfBuff atk0.4 | 일격 1.45 | 투기장의 함성: 10초마다 도발, HP≤50% 공격 +40%, 처치 회복 12% | self all +15% |
| towerheir `:528-533` | 비전 화살 1.25 aoe10 / 금지된 주문 2.2 aoe26 | 1.3 cd1.25 aoe12 | 금지된 강의: 범위 ×1.3, 특기 표식 +20%, 용병단 마법사 대기 −10% | magic +30%, hunt +15% |
| corsair `:534-539` | 권총 사격 1.1 / 포격 지원 1.5 aoe20 stun0.5 | 1.3 cd0.8 | 갑판의 호령: 시작 6초 용병단 공격·이동 +20%, 처치 시 용병단 특기 −1초 | escort +20%, 금화 +10%, 이동 −1일 |
| fallencommander `:540-545` | 기사의 검 1.05 / 방진 명령 rally def0.35 | 1.4 | 기사단 전법: 반경30 대신 맞기 20%, 용병단 받는 피해 −8%, **대장 쓰러지면 오라 승계·패주 안 함(succeed)** | defense·warDefense·battle +25%, 부상 ×0.8 |

- 자리별 키트 `kitOf` `js/game.js:486-498`: 영웅은 부관 칸이면 `aideActs` + `[H.p]`, **대원 칸이면 `acts` 만, 전투 패시브 없음**(`:493`). 궁극기는 대장만(`:488-490`).
- 자동 배치는 영웅을 빈 부관 칸에 먼저(`autoSlot` `js/company.js:52-57`), 옛 저장 이전도 영웅 먼저 부관(`pickAide` `:185-191`). 굴림 판정의 부관 키트 배율 `AIDE_ROLL_MUL 1.25` (`js/company.js:9`, `js/contract.js:453`).
- 화면 문구: `skillsBase` `js/game.js:549-552`(패시브 「효과 ×sc」).

### 1.3 강해지는 폭 (survey quant, 대원 칸·장비 없음; pow = 능력치 합성)

| | 장 마칠 때 바로 | 일반 대원 승급 |
|---|---|---|
| 1장 | +0% (장비는 창고로 감 — 끼면 +10–13%) | 상급 L10: pow 85 → 94 (+10%, 직업 스킬·패시브 별도. survey 종합 +20%) |
| 2장 | +3–9% (능력치 + 칭호, 선택지는 세계 효과) | — |
| 3장 | +16–20% (각성 ×1.15 + 능력치) | 최상급 L20: 176 → 191 (+8%, 패시브 포함 종합 +17%) |

장 마친 때 (전투 16판 중앙): 1장 94일 L13, 2장 117일 L18, 3장 131일 L20. 일반 대원 첫 상급 55.5일·첫 최상급 112일(중앙 상급 83일·최상급 125일). 영웅 L10 도달 92일(대원 59일) — 늦게 합류하고 성장률 0.62 로 시작. 1장 전 상한(L15)에 걸린 경우 24/78(중앙 16일 대기).

---

## 2. 장비 체계

- 칸 3개 `m.equip = { weapon, armor, trinket }` (`js/game.js:190`, 이름 `SLOT_NAMES` `js/content.js:81`).
- 물건 모양 `{ id, base, slot, tier, name, bonus: {str,dex,int,hp}, price }` + 고유 장비 `unique: true` (`makeUniqueItem` `js/game.js:899-901`, tier 5·price 1500 고정) + 대여 `loan, loanKey, legendary` (`js/faction.js:128-135`) + 단련 `ref, base0` (`js/game.js:947-985`).
- 종류 `ITEM_BASES` 10개 `js/content.js:90-101`, 등급 `TIERS` 5단 mul 1/2/3.2/4.6/6.5 `:82-89`. 상점은 `makeItem` `js/game.js:887-897`(무작위 ±10%, ring 은 아무 능력치), 진열 `refreshShop` `:910-921`(대장간 단계), 임무 전리품 `js/contract.js:688`.
- 효과가 읽히는 곳은 **능력치뿐**: `equipBonus/eff` `js/game.js:691-695`(의뢰 전투력·전투 능력치 둘 다 여기서), 방어구 방어 `armorDef` `js/stats.js:252`(base × tier, `ARMOR_DEF` `:190`). 전투 엔진(`js/battle.js`)은 장비를 읽지 않는다 — 출격 때 굳힌 `st`(hp/atk/def)만.
- 「전용 옵션」 같은 효과 고리는 **없다.** 고유 장비도 능력치 묶음일 뿐이고, 누구에게나 낄 수 있다(`equip` `js/game.js:1005-1015` 는 칸만 본다, 화면 `js/ui.js:405-430` 도 칸만 거른다).
- 붙일 수 있는 자리 (새 판에서만, 표 키로 저장 — 저장에는 `it.opt = '<키>'`, `it.hero = '<영웅키>'` 만):
  1. **전용**: `equip()` 에 `it.hero && m.hero !== it.hero` 거절 + 창고 목록에서 거르기(`js/ui.js:416`). 영웅이 떠나면 `returnEquipment` `:866-869` 로 창고에 돌아오므로 재합류 때 다시 낌. 판매·단련 규칙(`canRefine` 은 tier 5 면 됨) 정할 것.
  2. **전투 옵션**: `kitOf` 가 돌려주는 `p`(전투 패시브 배열)에 장비 옵션 패시브를 덧붙임 → `muster` 가 `u.p` 로 굳히고 `passiveStats` (`js/muster.js:23-28`)가 self 곱을 st 에 굽는다. 어휘는 `js/classes.js:581-597`(self/aura/onHit/onKill/opening/lowHp/vsBig/prefer/guard/taunt/revive …) 그대로 — 엔진 수정 없이 「특출 능력 키우기 / 약점 메우기」 대부분 표현 가능(예: 카이 장궁 = vsBig·range, 아스텔 지팡이 = self.hp 또는 lowHp.shield 로 약점 메우기). 대원 칸에서도 효과가 나야 하므로 `kitOf` 의 영웅 갈래(`:493`)에서 칸과 무관하게 더한다.
  3. **의뢰(굴림) 옵션**: `classChain` (`js/game.js:472-479`)에 `{key:'gear:<opt>', fx}` 한 줄을 더하면 `power()` self 보너스와 `partyMods` party fx(같은 키 한 번) 둘 다 자동.
  4. **스킬 변형 옵션**: 아래 §4 의 사본 방식으로 `sk` 를 바꿀 수도 있음.
- 결정성: 옵션 표를 새 상수로 두면 `tablesDigest` (`js/battle.js:2454-2475`)에 넣을지 정해야 한다. 넣으면 모든 전투 판의 `report.battle.tab` 값이 바뀌지만(기록용, 재생 검사·봇 md5 와 무관), 넣지 않으면 표 변경이 tab 에 안 보인다(P2 관례는 「넣는다」).

---

## 3. 지휘(리더십)와 「지휘 보조」가 붙을 자리

- 대장 지휘 `lead` = `{ name, power, types, cls, party, vsCalamity, p }` (스키마 주석 `js/classes.js:304-306`, 예 `:332-343`), Lv20(`CAPTAIN_AWAKEN` `:308`) 부터 ×1.5 (`leadScale` `js/game.js:604`).
- 읽는 곳:
  - `leaderMul(c,type,ms,contract)` `js/company.js:154-160`: 대장이 출격에 없으면 0.85, 있으면 `1 + min(L, leadCap)×0.004 + (power + types[type] + vsCal)×k`.
  - `memberLeadMul` `:162-167`: 기본 직업별 `lead.cls`.
  - `cohesionMul` `:152`.
  - 전투 능력치: `Stats.parts` `js/stats.js:302` `p.lead = cohesion × leaderMul × memberLeadMul` → muster 가 st 에 굽는다(`js/muster.js:88-97`).
  - 굴림: `ownCompanyPower` `js/contract.js:455-456`.
  - 파티 효과: `partyMods` `js/game.js:807-809` `leadOf(m).party` (`leadOf` `:603` = 대장만).
  - 전투 패시브: 대장 `lead.p` = `CAPTAIN_P` `js/classes.js:671-` (aura `r:'group'` 이 용병단 오라), 궁극기 `CAPTAIN_ULT` `:746-` (P3, 대장만).
- 영웅 쪽에 이미 있는 「지휘 비슷한 것」: oswin 특성 commander(파티 전원 ×1.08 — `power()` `js/game.js:777`, `Stats.parts` bond `js/stats.js:300`), HERO_P 의 용병단 오라(silverscout 사거리, outlaw 빈사, towerheir 마법사 cdr, corsair opening scope group, fallencommander dr·**succeed** 승계 `js/battle.js:1196,2171`). 모두 부관 칸에서만(특성은 칸 무관).
- 대장이 아닌 영웅이 「지휘 보조」를 꽂을 수 있는 자리 (엔진 수정 순서로 싼 것부터):
  1. **전투 오라 패시브**(엔진 수정 없음): 2장 보상으로 `aura:[{r:'group', atk|dr|cdr|regen|stunRes…}]` 패시브를 칸과 무관하게 kit.p 에 더함. 겹침 규칙(같은 이름은 큰 것 하나, 합 상한)은 `mergePassives` `js/classes.js:928-` 그대로.
  2. **leaderMul 에 보조항**: `leaderMul` 에 「출격한 그 용병단에 2장 이상 영웅이 있으면 × (1 + assist)」 — 굴림·전투 둘 다 한 곳에서. 대장 부재 0.85 를 덜어 주는 형태(`0.85 → 0.85+α`)도 같은 함수. 새 판(paceRule 4)만 켜야 옛 판 불변.
  3. **파티 효과**: `partyMods` 의 `leadOf` 갈래 옆에 영웅 보조 fx(`applyFx`, 스케일 1 고정 권장 — `leadScale` 은 L20 ×1.5).
  4. 대장 궁극기 강화(예: 보조 영웅이 있으면 ult pow ×) — `kitOf` 대장 갈래 `:488-490` 의 `pow`. 다른 단원 상태를 봐야 해서 `kitOf(m,c)` 에 c 가 필요(이미 인자 있음).
- 주의: 지휘 배율은 굽는 값이라 예상(forecast)·판정·전투가 같은 spec 을 읽음 → 결정적. `leadCap 40`(`js/classes.js:145`) 처럼 보조항도 상한을 둘 것.

---

## 4. 스킬 체계와 단원별 스킬 강화

- 스킬 = 순수 객체 `SK.melee/shot/heal/rally` `js/classes.js:12-17`: `{name, cd, range, tgt, shot, dmg|heal, aoe, hits, stun, dash, drain, exec, dot, buff, selfBuff}` (필드 주석 `:6-11`, 설명 `describeBattle` `:19-`).
- 단원에 붙는 길: `kitOf().sk` → muster 가 `u.sk` 로 굳힘(`js/muster.js:88-97`), 보고서 `js/contract.js:859`, 엔진은 `u.sk` 만 읽음. 표 객체를 그대로 돌려준다(공유) — **단원별 강화 칸은 없다.** 일반 대원은 승급 때 직업이 바뀌며 기본기가 바뀌는 방식(`currentClass` `js/game.js:462-467`), 대장은 Lv20 에 지휘·궁극기 ×1.5 (`ULT_TUNE.awaken`).
- 강화를 넣는 법(엔진 수정 없음): `kitOf` 영웅 갈래에서 3장 이후면 사본을 돌려줌 — `{...b, dmg: b.dmg×k, cd: b.cd×c, aoe, hits+1, stun, dot, exec …}` 또는 표 `HERO_UPGRADE[hcls] = {basic:{…}, special:{…}}` 로 덮어쓰기. 어휘에 있는 효과(위 필드)는 다 됨. 새 동작(예: 연쇄, 소환, 두 번 시전)은 패시브 어휘(`every`, `afterSpecial`, `summon` `js/classes.js:594`)로 우회 가능, 그 밖은 엔진 수정.
- 부관 키트 강화 `aideActs` 는 `tablesDigest` 에 들어 있다(`js/battle.js:2461`) — 표 자체를 고치면 tab 이 바뀌고 **옛 판의 전투도 바뀐다**(옛 판 영웅도 같은 표를 읽음). 그래서 강화는 새 표 + 새 판에서만(`s.paceRule >= 4`) 읽어야 함.
- 의뢰(굴림) 쪽 「스킬 강화」는 fx 배율(`classChain scale` `js/game.js:476`)로 이미 0.25/장 — 3장 강화는 이것과 겹치지 않게 정할 것.

---

## 5. 영웅 모집 — 지금과 15–20명 풀에 필요한 것

### 5.1 지금
- 고정 명단 7명, 매일 `checkHeroes` (`js/game.js:1096` → `js/contract.js:1063-1073`): `Object.entries(HEROES)` 순서대로, `rankIndex() >= h.unlock` 이고 연고 세력 평판 > −30 이면 모집소 맨 앞에 등장(`makeHero` `:1049-1061`, 한 번만, `appeared`). 난수 없음(이름은 고정, 성장도 고정, `baseMerc` 의 사기만 `Math.random` `js/game.js:181-191`).
- 저장: `s.heroes[key] = { appeared, hired, ch, dead }` (`js/game.js:65` 빈 칸으로 시작), 단원에 `m.hero, m.hcls, m.bond, m.title, m.trait, m.awakened`. 고용 `hire` `js/game.js:836-842`(인트로 대화, 상한 안내는 `heroCaps()` — 올바름). 해고·떠남은 모집소로 돌아감(`removeMerc` `:857-862`), 전사하면 `dead` (`js/contract.js:756`). 모집소 정리 때도 영웅은 남음(`refreshRecruits` `:880-883`). 고용비 ×4 (`js/game.js:709`).
- 세력 고리: 연고 평판 −30 이하면 안 옴, 연고 평판 ≥45 면 인연 2배, 장 의뢰의 의뢰주·대상이 세력(`js/contract.js:1081-1085`), 2·3장 선택지가 평판·관계·**평화**(grom 휴전 `peace 'crown|clans'`)를 바꿈.
- 로어 고리 (`storyDone` `js/faction.js:499`, 해금 키 `story:<id>:<n>`): 연대기 진실 `js/worlds/v2.js:376-` 에 astel:1 ×4, astel:2, grom:2, marisol:1, seraphine:0, seraphine:2. 명소 「새 마탑 터」(manaspring) 주인 효과 `needs: "story:astel:2"` (`js/faction.js:1455-1460`). 검사 `tools/sim/endings.js:1747-1754`(해금 키가 실제 영웅·장을 가리키는지).
- 이름 예약 `uniqueMercName` `js/game.js:173`: **모든** `HEROES` 이름을 일반 이름 후보에서 뺀다.
- 그림: 초상 `portrait/hero/<key>`·전투 시트 `sheet/hero/<key>` 7명분(`assets/art/manifest.json`), 걸음 `js/gait_classes.js:46-52`, 문장 목록 `js/battle_symbols.js:62-66`, 없으면 `HERO_CLASSES` 외형으로 그리는 길(`js/sprites.js:108`, `js/art.js:70-79,128`).

### 5.2 15–20명 풀 · 한 판 4–6명에 필요한 것
1. **새 게임에서 풀 고르기**: `newGame` (`js/game.js:52-75`, paceRule 붙는 자리 `:75`)에서 `s.heroPool = [키…]` 를 시드 난수로 한 번. 세계 난수(`Math.random`)를 한 번만 쓰고 나머지는 `Stats.rng(Stats.mix(…))` 로 가르면 뒤 흐름 영향 최소. 시기 분산(등급 띠마다 1–2명), 직업·연고 세력 분산(같은 세력 둘 이하), 갈림길 균형을 규칙으로.
2. **옛 판 불변**: `checkHeroes` 가 `HEROES` 전부를 돌고(`:1065`) 빈 `s.heroes[key]` 도 만든다(`:1066`) → 새 영웅을 `HEROES` 에 그냥 넣으면 옛 저장·끈 판에도 나타난다. `(s.heroPool || 옛 7명)` 으로 거르는 것 필수. 이름 예약(`js/game.js:173`)도 새 이름이 `NAMES` (`js/data.js:75`)에 있으면 이름 다시 뽑기 횟수가 바뀌어 **끈 판 md5 가 바뀜** → 새 영웅 이름은 `NAMES` 에 없는 이름으로(또는 예약을 풀 기준으로).
3. **로어 해금 키 대체**: 풀에 없는 영웅의 `story:` 키는 영원히 잠김. 진실·명소 해금을 「여럿 중 하나」(`story:astel:2|…`)로 넓히거나 풀 고르기에서 핵심 영웅을 고정할지 정해야 함(`js/faction.js:1631-1637` 해금 문법, `endings.js` 검사 같이 고침).
4. **그림**: 새 영웅마다 초상·전투 시트(+걸음 프레임)·문장 — Antigravity, 주인 승인 뒤. 그 전엔 절차 외형(`HERO_CLASSES` outfit/accent/headgear/weapon)으로 돈다.
5. **봇**: 지금 봇은 영웅을 특별히 다루지 않음(장 의뢰에 그 영웅이 있는 용병단을 보냄 `tools/sim/bot.js:367`, 선택지는 동전 `:412`). 풀이 바뀌면 판마다 영웅 구성이 달라 측정 분산이 커짐 — D 일감에서 「풀 고정」 팔이 필요.
6. **속삭임 영웅 5명**(A8, `js/worlds/v2.js:374` `heroKit`: 잿불의 기사 브란트·검은 서약의 성기사 오르텐·서리 망령 기사 에이리크·시든 궁수 리샤엘·익사한 제독 볼크): **지금은 적 전용.** 이긴 뒤 갈래는 처치·포로만(`tbBranches` `js/faction.js:1326-1330` — 영입 갈래는 부장(대장)만), 처치하면 `tbGear` 장비(`:1331-1336`). 발동 세력의 큰 봉인 하나에 한 명씩이라 한 판에 최대 1명(`fireTiebreak` `:1056`). 인물 글·합류 대사 초안은 있음(`docs/agents/reports/antigravity/a8/whisper_heroes.md`, 「보여 줄 자리가 없어 보관」 — `docs/agents/queue.md:20`). 풀에 넣으려면 「우두머리 영입 갈래 → 속삭임 끊기 의뢰 → 특별 용병 합류」 경로가 새로 필요(지금 `tbRecruitJoin` 은 대장 합류 `captainJoin` 만). 4–6명 무작위와는 다른 통로(사건 영웅)로 두는 편이 자연스럽다.

---

## 6. 영웅 장·상한을 보여 주는 화면

| 자리 | 내용 | 문제 |
|---|---|---|
| `js/ui.js:75-85` `heroLine` (단원 카드 `:260`) | 칭호, 「인연 bond/다음 장 bond」, 「이야기 ch/total장 · 레벨 상한 · 성장률 · 고유 스킬 ×」 | **`HERO_CAPS`·`HERO_GROWTH` 상수를 직접 읽음 → 새 판(paceRule)에서 상한이 15/22/30/40 으로 틀리게 보임**(실제 15/25/40/60). 「다음 장: 상한 `HERO_CAPS[ch+1]`」도 같음. 인연이 차도 지방이 안 열리면 안 뜨는 조건(`provinceOpen`)은 안 보임. 고칠 때 `Game.heroCaps()` (`js/game.js:406`)·성장률도 판의 표로 |
| `js/ui.js:274-277` 경험치 줄 | 상한이면 「이야기를 진행해야 성장합니다 / 최고 단계」 | 2장 영웅은 새 판에서 L40 에 「최고 단계」(대원 60) |
| `js/ui-tabs.js:23` 용병단 명단 | 「특별 · 이야기 ch/total장」 | — |
| `js/ui-tabs.js:28` | 「상한 — 이야기 필요」 태그 | — |
| `js/ui-tabs.js:1033-1041` 모집소 | 특별 용병 설명(특성·연고), 빈 문구 「길드 등급이 오르면 사연 있는 용병들이 찾아옵니다」 | 풀이 바뀌면 문구 |
| `js/ui-tabs.js:266-271, 417-453, 584` 의뢰 카드 | 장 의뢰 — 그 영웅 필요 표시 | — |
| `js/ui.js:655-712` 대화·선택 보고서 | 장 앞뒤 대사, 선택지 | — |
| `js/ui.js:885` 탭 배지 | 모집소에 영웅 있으면 | — |
| `js/game.js:549-552` 스킬 목록 | 고유 패시브 「효과 ×sc」 | 개편 뒤 장 보상 표시 자리 필요 |
| `js/game.js:840-841` 고용 대화 | 「레벨 상한(`heroCaps().join('→')`)」 | 올바름 |
| `js/contract.js:1110-1121` 완료 문구 | 「전설 장비」「각성 (전투력 +15%)」 | 개편 뒤 문구 |

---

## 7. 개편 시안에 바로 쓰일 사실 요약

- 장 열림은 **인연 수(3/8/14)** 만 본다 → 「승급 타이밍(L10·L20)」에 맞추려면 열림 조건에 레벨(또는 상한 도달)을 넣어야 함. 일반 대원 승급은 L10(350g)·L20(900g) (`UNIT_TIERS` `js/classes.js:106-110`, 새 판 비용 `promoteCost`).
- 보상 종류 셋(전용 장비·지휘 보조+개인 패시브·스킬 강화)은 모두 **기존 어휘로 표현 가능**(패시브·스킬 필드·fx), 엔진(`js/battle.js`) 수정 없이 `kitOf`·`classChain`·`leaderMul`·`equip` 네 곳에 새 판 갈래를 넣으면 됨. 필요한 새 저장 필드: `s.heroPool`, `it.hero`·`it.opt`(장비), 필요하면 `s.heroes[key].opt`(선택형 보상).
- 옛 판 불변 조건: 새 표는 새 상수로, 읽는 곳은 `s.paceRule >= 4`(또는 `s.heroRule`)에서만; `HERO_CLASSES`·`HERO_P`·`aideActs`·`HEROES` 기존 7명 값은 건드리지 않음; 새 영웅은 풀로 걸러 옛 판에 안 나타나게; 새 이름은 `NAMES` 밖.
- 2장 영웅 둘(marisol·oswin)은 3장 추가가 필요(새 판에서 L40 멈춤 해소) — 로어 쪽은 Antigravity 글 일감.
