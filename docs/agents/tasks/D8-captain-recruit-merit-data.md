# D8 — 대장 영입 확률·과제 시안·33명 강도·백중 재확인 (GPT 데이터 일감)

이 일감을 올린 커밋 기준. 같은 커밋에 리드 수정 초안 `docs/plans/2026-12-03_captain_bands_and_recruit_merit.md`(이하 「초안」)와 최대형 평판 조건 수정이 들어 있다. 최대형 평판 조건 수정은 `js/captains.js` evalCond 'standing' 에서 「○○ 평판 N 이하」가 멸망한 세력이면 충족으로 바뀐 것이고, `js/ui-tabs.js` 카드 문구도 함께 고쳤다. 봇 md5 는 수정 전후 모두 `91b30eb831fff5714a6d75e1b42a83df`(plain·`SIM_SHADOW=1` 같음)다. D7 뒤로 전투·키트 코드는 바뀌지 않았다. 역할: 초안은 총괄(Claude)이 쓰고 GPT 는 데이터만 모은다(`GPT_QA_STANDING.md` DATA). 초안 §8 의 「D8-captain-bands-recruit」가 이 일감이다. 초안 §8 과 이 문서가 다르면 **이 문서를 따른다**(검토에서 고친 점이 반영돼 있다).

배경: 주인 12-02 「몇몇 대장유닛 영입 난이도가 좀 눈에 띄게 어려운 경우가 있어. … 그렇게 영입하는 대장유닛은 메리트(유닛 성능이 유독 좋다거나, 다른 추가보수가 있다거나)가 있으면 좋을 것 같아.」 그리고 「대장 영입 보상쪽은 3단계서 어차피 데이터가 또 바뀔텐데 그때 하고」. 3단계는 끝났다. 12-02 보류 문서(`docs/plans/2026-12-02_captain_merit_deferred.md`)의 영입 확률은 **낡았다**. 레벨 가속(`LEVEL_TUNING.catchUp`) 전에 쟀고, 일부는 세계 1 에서 쟀다. 이번에 에르덴·현재 레벨 속도로 다시 잰다.

## 할 일 (게임 코드 수정 없음 — 새 스크립트는 `tools/sim/measure/d8-*` 에만, 커밋함)

게임 쪽 손잡이는 **추가하지 않는다**. 모두 도구 안에서 vm 덮어쓰기로 한다. 덮어쓰는 것은 세 가지다: `bot.run` 의 `onStart` 에서 받은 `Game` 메서드 감싸기, `d7-kit-helpers` 식 `CAPTAIN_CLASSES` 덮어쓰기, `opts.knobs`. 이 방법으로 안 되는 것이 있으면 억지로 흉내 내지 않는다. 「## D8-captain-recruit-merit-data — 막힘」에 필요한 게임 쪽 자리(파일·함수·인자)를 정확히 적고 멈춘다. 손잡이는 총괄이 넣는다.

### 1. (A) 영입 확률 — 추적기 `d8-captrack.cjs` + 현행 두 팔

에르덴 전투 모드에서 시드 **8001–8048 (48판)** 을 365일 상한·자연 종료로 돌린다. 봇 호출은 `d7-flow.cjs` 와 같다: `run(seed,365,'default',{resolve:'battle',shadow:false,...})`. 옛 스크래치 추적기(보류 문서 METHOD 줄)와 같은 생각이고, `onStart`/`onDay`/`onReport` 만 쓴다. 판마다 JSON 한 줄을 적는다.
- `seed`, 팔 이름, 끝난 날·엔딩(`r.over`, `r.w2.ending`), 시기별 공개일. 공개일은 `onStart` 에서 `g.checkCaptains` 를 감싸 잰다: 부르기 전 `locked` 였던 `s.phases[k]` 가 부른 뒤 `open` 이면 그날 `s.day` 를 적는다.
- 창설 9명을 뺀 24명 각각:
  - 상태가 바뀐 날(challenge / pursuing / joined / lost / foe)과 잃은 까닭 `cs.why`, 잃은 순간 `ok` 가 아닌 조건 글 전부;
  - 조건마다 처음 충족된 날. **1일부터 매일** `g.evalCond` 로 잰다(공개 전에 이미 충족된 것도 보이게). 공개일에 이미 충족이었는지도 적는다;
  - 「공개 때 이미 기한 지남」 여부(`dayMax` < 공개일).
- 영입 의뢰 전투마다(`c.capStory`): 날·장·결과·예상 단어(`b.band`)·보낸 단원 최고 레벨.
- 10일마다: 상급(`m.adv`)·최상급(`m.master`) 대원 수, 최고 레벨, `s.track` 전부(연승 최고치는 매일 갱신한 최대값), 금화, 재앙급 토벌 수(`Object.keys(s.bossDefeated).length`), 직속 용병단 수, 길드 인원, 명성, 과제에 나오는 세력 평판(`standing`·`alive` 조건의 `f` 전부 — 지금 church·clans·cities·elves·north·crown), 그 세력의 멸망 여부.

**읽기 전용 확인:** A0 은 추적기를 붙여도 결과가 같아야 한다. 시드 4개 이상에서 `run` 의 반환값 JSON 이 추적기 없는 같은 호출과 같은지 확인하고 보고에 적는다. 추적기는 `Math.random` 을 부르지 않는다. A0 에서는 Game 상태를 바꾸는 함수도 부르지 않는다.

팔:
- **A0 현행**: 봇 그대로.
- **A1 추격 봇** (「일부러 쫓는 플레이어」의 **대리 지표** — 실제 플레이어가 아니라고 표와 보고에 분명히 적는다):
  - `opts.policy` 는 의뢰를 거르기만 하고 봇의 백중 1/3 규칙은 못 바꾼다. 그래서 **추적기가 `onDay` 에서 직접 출격시킨다**. 봇이 움직이기 전에 한다: 의뢰 `c` 와 빈 직속 용병단의 `unit` 을 골라 `spec=g.muster(c,[unit])`, `est=g.forecast(spec)` 를 구하고, 조건이 맞으면 `g.dispatch(c.id,[unit])`. 단위 모양과 「빈 용병단」 판정, 결전의 `slots` 개 함께 보내기는 `tools/sim/bot.js` 300–360줄과 같게 한다. 남은 용병단과 의뢰는 그날 봇이 평소대로 쓴다.
  - 고르는 규칙: 상태가 `challenge` 인 대장의 **못 이룬** 조건마다, 기한이 이른 대장부터 아래 순서로 적용한다.
    - `stat hardStreak` / `gambles`: 예상 백중(`est.band===2`) 의뢰를 **매번** 받는다.
    - `stat bigGambles`(우르그): 열세(`band===1`)를 10일에 한 번까지 받는다. 시도 수와 첫 성공까지의 시도 수를 적는다.
    - `stat monster/magic/raid/siege/counterspy`: 그 종류(`c.cat==='monster'` / `c.type`) 의뢰를 백중 이상에서 우선 받는다.
    - `stat campaign`: 결전(`c.campaign && !c.final`)을 백중 이상에서 받는다.
    - `stat calamity`: 재앙 세력 상대 의뢰를 백중 이상에서 받는다.
    - `bosses`: 보스 의뢰(`c.boss`)를 백중 이상에서 받는다.
    - `standing min`: 그 세력이 낸 의뢰(`c.issuer`)를 우세 이상에서 먼저 받는다.
    - `gold`(룬 대장장이·제독): 그 과제가 열려 있는 동안 `g.upgrade` 를 감싸 시설 증축을 막는다(아무것도 하지 않음).
    - `companies`(전쟁군주)가 같이 열려 있으면 `g.createCompany` 는 막지 않는다.
  - 결정적으로 돌린다. 난수가 필요하면 추적기 자체의 `mulberry(seed)`(bot.js export)만 쓴다. 이 팔에서 봇이 흉내 내지 못한 부분은 「못 흉내 냄」 목록으로 적는다.
- **A1b 소수 유지 팔** (음유 검객 전용, 다른 대장 수치는 쓰지 않음): A1 에 더해, 처음부터 `g.hire` / `g.hireUnit` 을 감싸 `s.mercs.length>=7` 이면 거절한다. 음유 검객 합류율과 함께 그 대가를 적는다: 끝난 날, 엔딩, 금화 D60/D90, 결전 승률.

### 2. (B) 초안의 과제·기한 시안 — 과제 덮어쓰기 `d8-challenges.json`

초안 §8.1 JSON 을 그대로 `tools/sim/measure/d8-challenges.json` 에 둔다(아래 그대로). 도구는 `onStart(g,ctx)` 에서 두 가지를 한다.
- `vm.runInContext('CAPTAIN_CHALLENGES',ctx)` 를 읽어 이름은 그대로 두고, 적힌 대장만 `conds` 를 바꾼 `g.challengeOf` 로 덮는다. 반환 꼴은 현행과 같은 `{name,conds,ok,dead}` 다.
- 새 종류 `{"t":"window","v":N}` 은 추적기가 적은 그 대장 시기의 공개일 + N 으로 계산한다: `ok: s.day <= open+N`, `dead: s.day > open+N`. 공개일은 위 `checkCaptains` 감싸기가 적는다. 아직 없으면(그날 열림) 오늘로 본다. 나머지 종류는 `g.evalCond` 그대로 쓴다.
- **덮어쓰기 확인:** 현행 조건을 그대로 넣은 덮어쓰기(항등)로 A0 을 돌리면 결과가 A0 과 같아야 한다. 시드 4개에서 확인한다.

```json
{
 "challenges": {
  "windhunter":   [{"t":"rank","min":2},{"t":"window","v":13}],
  "shadowlord":   [{"t":"stat","k":"gambles","min":3},{"t":"window","v":71}],
  "beastmaster":  [{"t":"stat","k":"monster","min":22},{"t":"window","v":31}],
  "runesmith":    [{"t":"gold","min":4000},{"t":"window","v":31}],
  "pilgrim":      [{"t":"stat","k":"hardStreak","min":3},{"t":"noDeath","days":40},{"t":"window","v":61}],
  "spellblade":   [{"t":"stat","k":"magic","min":8},{"t":"adv","min":6},{"t":"window","v":60}],
  "admiral":      [{"t":"standing","f":"cities","min":50},{"t":"gold","min":12000},{"t":"window","v":60}],
  "warlord":      [{"t":"stat","k":"campaign","min":9},{"t":"companies","min":4},{"t":"window","v":35}],
  "siegemaster":  [{"t":"stat","k":"siege","min":6},{"t":"window","v":75}],
  "dragonslayer": [{"t":"bosses","min":3},{"t":"window","v":60}],
  "demonhunter":  [{"t":"calamity"},{"t":"stat","k":"calamity","min":5},{"t":"noDeath","days":30}],
  "archmagus":    [{"t":"adv","min":12},{"t":"stat","k":"magic","min":12},{"t":"window","v":60}],
  "lightbearer":  [{"t":"stat","k":"gambles","min":15},{"t":"noDeath","days":60}]
 },
 "variants": {
  "pilgrim_B":     [{"t":"stat","k":"gambles","min":4},{"t":"noDeath","days":40},{"t":"window","v":61}],
  "lightbearer_12":[{"t":"stat","k":"gambles","min":12},{"t":"noDeath","days":60}]
 }
}
```
(현행: 바람 사냥꾼 22일차, 그림자 두목 80일차, 야수 조련사 40일차, 룬 대장장이 40일차, 순례 기사 연승 6·70일차, 마검사 마법 10·80일차, 제독 90일차, 전쟁군주 75일차, 공성 기술자 거점 8·130일차, 용살자 토벌 5·120일차, 마귀 사냥꾼 재앙 상대 8, 대현자 최상급 5·140일차, 빛의 사도 연승 12·전사자 없음 90일. 적지 않은 11명은 현행 그대로.)

팔(시드는 모두 8001–8048):
- **A0s** = A0 + 시안. 봇은 그대로라 「과제만 바뀌면」을 본다.
- **A2** = A1 + 시안. 초안 §3.2 의 단 판정에 쓰는 팔이다.
- **A2v** = A2 에서 순례 기사를 `pilgrim_B`, 빛의 사도를 `lightbearer_12` 로 바꾼 팔(두 변형을 한 번에).
- **A3** = A2 + **최종 결전 미룸**: `policy: c => !c.final || g.state.day >= 200`(D4 의 `D4_LONG` 과 같은 방식). 후반 대장이 게임 끝에 잘리는 것이 봇 탓인지 본다. 결전을 미루면 암흑 엔딩이 생길 수 있으니 팔마다 엔딩 분포를 같이 적는다.

시간이 모자라면 A2v·A1b 는 8001–8024 (24판)으로 줄여도 된다. 줄였으면 그렇게 적는다.

**보고 (대장 24명 × 팔):**
- 합류 수/판 수와 합류일 중앙;
- 잃은 까닭 상위 3 (조건 글 기준), 「공개 때 이미 기한 지남」 판 수, 끝날 때 아직 과제 중 / 영입 의뢰 중인 판 수;
- 세력 흐름에 달린 대장(`standing`·`alive` 조건)은 「조건이 불가능해진 판」 수;
- 시기 공개일 중앙(범위)과 게임 끝 날 중앙(범위), 팔마다.

창설 9명은 영입 확률이 없다(첫 대장 선택). 표에는 「창설」로만 둔다.

**단 매기기 (초안 §3.2):** A2 합류율로 매긴다. 50% 이상이면 쉬움, 20–50% 보통, 20% 미만 어려움, 0% 는 「고장」이다. 잠정 단(초안 §3.3 표)과 다르면 표시한다. 검토에서 이미 어긋남이 보였다: 바람 사냥꾼 14/24 인데 보통, 밤의 여왕·해적왕은 세계 1 근거로 쉬움, 칸 3/24 인데 보통, 전쟁군주 6/24 인데 어려움. 이 다섯은 꼭 따로 줄을 쓴다. **A1 이 A0 과 거의 같은 대장**(합류 차 ±2판 안)은 「추격 대리 지표가 효과 없음」으로 표시한다. 그런 대장의 단은 A2 수치로 확정하지 말고 그렇다고 적는다.

### 3. (C) 강도 — 33명 팀 지표·궁극기 갭·초안 축

D7 도구를 `d8-` 로 복사해 넓힌다. D7 파일은 고치지 않는다.
- `d8-drafts.json` (아래 그대로): `pilot` 은 빈 칸, `outliers` 에 축을 잴 10명을 넣는다. 항목마다 `"p"` 를 둔다. helper 의 `merge(src.lead.p, change.p)` 는 `p` 가 없으면 패시브를 지우기 때문이다. 축 경로는 항목 안에 현행 값으로 들어 있어야 `set()` 이 찾는다.
- `d8-kit-helpers.cjs`: `d7-kit-helpers.cjs` 를 그대로 복사하고 `require('./d8-drafts.json')` 로만 바꾼다(merge 의 키 존재 assert 그대로).
- `d8-sweep.cjs`: 아래 `axes` 로 바꾸고 `d8-drafts.json` 을 읽게 한다.
- `d8-team-kit.cjs`, `d8-offers.cjs`: 대상 assert 를 `CAPTAIN_CLASSES` 33개 키 전부(+`control`)로 넓힌다. D7 의 `trial`(전쟁군주·해방 검투사 옛 키트 복원) 갈래는 뺀다. 둘 다 `stock` 이면 된다.

```json
{
 "pilot": {},
 "outliers": {
  "pilgrim":        {"acts":{"1":{"dmg":1.75}},"p":{}},
  "spellblade":     {"acts":{"0":{"dmg":1.2}},"p":{}},
  "admiral":        {"acts":{"0":{"dmg":1.6},"1":{"dmg":1.85,"cd":9}},"p":{"every":{"cd":8,"dmg":0.9}},"ult":{"dmg":1.3,"aoe":26,"stun":0.3,"trig":[["and",["cluster",3,28,70],["allyLow",0.35]]]}},
  "warlord":        {"acts":{"0":{"dmg":1.36}},"p":{}},
  "siegemaster":    {"acts":{"0":{"dmg":1.55}},"p":{}},
  "inquisitorlord": {"acts":{"0":{"heal":1.4}},"p":{}},
  "frostjarl":      {"acts":{"0":{"dmg":1.4}},"p":{}},
  "demonhunter":    {"acts":{"0":{"dmg":1.6}},"p":{}},
  "titan":          {"p":{"self":{"hp":1.2}}},
  "dragonslayer":   {"acts":{"0":{"dmg":1.25},"1":{"dmg":2.4}},"p":{"vsBig":0.6}}
 },
 "axes": {
  "pilgrim":        ["acts.1.dmg",  [2.0, 2.3, 2.6]],
  "spellblade":     ["acts.0.dmg",  [1.35, 1.5, 1.65]],
  "admiral":        ["acts.0.dmg",  [1.6, 1.75, 1.9]],
  "warlord":        ["acts.0.dmg",  [1.5, 1.65, 1.8]],
  "siegemaster":    ["acts.0.dmg",  [1.7, 1.85, 2.0]],
  "inquisitorlord": ["acts.0.heal", [1.6, 1.8, 2.0]],
  "frostjarl":      ["acts.0.dmg",  [1.55, 1.7, 1.85]],
  "demonhunter":    ["acts.0.dmg",  [1.8, 2.0, 2.2]],
  "titan":          ["p.self.hp",   [1.0, 1.05, 1.1]],
  "dragonslayer":   ["acts.1.dmg",  [1.6, 1.8, 2.0]]
 }
}
```
(현행 값은 총괄이 node vm 으로 확인했다: 순례 기사 `acts[1].dmg` 1.75, 마검사 `acts[0].dmg` 1.2, 제독 1.45·`p.every.cd` 8, 전쟁군주 1.36, 공성 기술자 1.55, 대심문관 `acts[0].heal` 1.4, 서리 영주 1.4, 마귀 사냥꾼 1.6, 우르그 `p.self.hp` 1.2, 용살자 `acts[0].dmg` 1.65·`acts[1].dmg` 2.4·`p.vsBig` 0.35. 제독 항목은 D7 재시험 JSON 전부이고, 축의 첫 점 1.6 이 D7 의 0.966 점이다. 용살자 항목은 기본기 1.25·큰 적 0.6 만 얹은 것이다. 특기 exec·궁극기는 현행 그대로라 D7 의 2.072 점과 바로 비교하지 않는다. `axes` 는 `d8-sweep.cjs` 용이고 helper 는 `outliers` 만 읽는다.)

잴 것:
- **33명 현행 전부**를 잰다. L20 균형팀, 80 시드, 궁극기 끔→켬, 대조 `control` 같은 조건(`d8-team-kit.cjs <key> balanced 20 80`). 시범 뒤 균형팀 값이 없는 음유 검객·순례 기사·야전 의무관도 포함된다. 초반 6명(바람 사냥꾼·그림자 두목·음유 검객·야수 조련사·룬 대장장이·순례 기사)과 대조는 **L10** 도 한 번 잰다.
- **33명 현행 궁극기 갭:** `d8-offers.cjs` 로 잰다. 후보 묶음은 D7 과 같은 것을 쓴다: 7001–7012·7101–7112, `d4-specs.cjs` 3시드씩, 180일. 같은 명령이면 같게 나온다. 이 묶음에서 백중 끔→켬(%p)과 어려운 판·압도 발동을 낸다. D7 에서 잰 10명은 D7 값과 나란히 적는다(같은 묶음이니 같아야 한다 — 다르면 보고).
- **축 10명 × 3점:** 팀 지표 끔→켬, 백중 끔→켬·갭, 압도 발동, 현행 대비 켬 팔 백중 승률 변화와 1 SE(「너무 깎음」 표시는 D7 그대로).
- **우르그·용살자**는 `D7_FOE` 다섯 셸(boss / deputy / bigMon / captain / ordinary) 모두를 현행과 축 세 점에서 잰다. 초안 §3.4 상한은 captain·ordinary 1.60, boss·bigMon 1.90 이다. **deputy 셸에는 상한이 없다**(용살자 현행 2.260 이 가장 높음). 값만 적고 판정은 총괄이 한다.

판정에 쓰는 기준 (초안 §3·§6 시안 — 아직 주인 승인 전이라 **D7 의 옛 기준도 같이** 표시):
- 팀 지표 띠(L20 균형, 켬): 쉬움 0.95–1.15, 보통 1.10–1.30, 어려움 1.25–1.45. 하한은 모든 단에 0.90. 어려움·약함 대장의 1단계 목표는 1.10. 옛 기준은 단 없이 1.10–1.30 이다.
- 궁극기 갭: 쉬움·보통 ≤ +30%p, 어려움 ≤ +35%p. 옛 기준은 ≤ +20%p.
- 압도 발동 ≤ 25%, 전체 백중 45–55% (그대로).
- 「켬 팔 깎기 금지」: 현행보다 켬 백중 승률이 1 SE 넘게 떨어지면 불합격이다.

### 4. (D) 백중 띠 재확인 — 예상 조정 후보 하나

D7 새 표본에서 백중은 55.9% (265/474) 였다. 상한 55% 보다 0.9%p 높다. 초안 §8.4 후보 하나를 현행과 **짝으로** 잰다. 시드 8101–8148, 48판, 365일, 자연 종료다.
- 후보: `BM_CAL_LEAD` melee 1.1044 · ranged 1.1384 · heal 1.1357. 현행 1.0935 · 1.1271 · 1.1245 의 ×1.01 이고, rally·aideRally·RANGE_MIN 은 그대로 둔다.
- 도구: `d7-flow.cjs` 는 손잡이를 받지 않는다. 그래서 `d8-flow.cjs` 로 복사하고 환경 변수 `D8_KNOBS`(JSON)를 `run` 의 `opts.knobs` 로 넘긴다. 예: `D8_KNOBS='{"BM_CAL_LEAD":{"melee":1.1044,"ranged":1.1384,"heal":1.1357}}'`. `js/stats.js` 가 부분 객체를 merge 하므로 나머지 키는 그대로다. 현행 팔은 `D8_KNOBS` 없이 같은 시드로 돌린다.
- 보고 (D7 §2 와 같은 줄): 단어별 실제 승률(무모~압도), 구원·파산·그 밖 엔딩, 결전 비중, 금고 D60/D90/D120(관측 판 수 포함), 끝난 날 중앙.
- 통과 조건: 백중 45–55%, 우세 85–90%, 구원·파산이 현행과 같은 수준. 하나라도 어긋나면 「버림」이다. 새 보정값은 만들지 않는다.

### 5. 결정성 문 (게임 코드를 바꾸지 않으므로 모두 그대로여야 함)
- `node tools/sim/battle.js 100`: 승패 불일치 0, 진형 겹침 시험 통과.
- `SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum` 와 `SIM_JSON=1 SIM_SHADOW=1 …` 둘 다 `91b30eb831fff5714a6d75e1b42a83df`.
- `node tools/sim/shadow.js 6 200 --check`: 불일치 0.
- `node tools/fxpreview/check.js`, `node tools/world/check.js`, `python3 tools/world/export_v2.py --check`, `node tools/sim/endings.js 8 365`: 통과.

## 보고
`gpt-qa.md` 「D8-captain-recruit-merit-data」 절에 다음을 적는다.
1. **결정용 표 (33줄, 맨 위):** 대장(키), 시기, 잠정 단 → D8 단(A2 규칙; 창설은 「창설·쉬움」), 영입 A0 / A0s / A1 / A2 / A3 (n/48), 팀 지표 L20 균형 끔→켬, 현행 갭(%p), 압도 발동, 축이 있으면 고른 점의 팀·갭·켬 팔 변화, 권고. 권고는 한 줄이다:
   - 단: `쉬움` / `보통` / `어려움` / `고장` 중 하나;
   - 과제 시안: `받음` / `조정`(어떤 숫자로, 근거 합류율) / `버림`. 시안이 없는 대장은 「현행」;
   - 강도: `띠 안` / `띠 밑(하한 위)` / `하한 밑` / `띠 위`, 새 기준과 옛 기준 둘 다. 축이 있으면 `받음`(고른 값을 `d8-drafts.json` 꼴 JSON 으로) / `버림`.
2. 할 일 1·2 의 팔별 표: 대장 × 팔 합류율, 잃은 까닭, 공개일, 끝난 날, 엔딩. 「추격 대리 지표 — 실제 플레이어 아님」과 「못 흉내 냄」 목록. A1b 의 대가.
3. 할 일 3 의 표: D7 §3·§4·§5 와 같은 열이고 33명·축·셸이 들어간다.
4. 할 일 4 의 한 줄: `받음` / `버림`과 근거.
5. 명령 전부(시드·환경 변수 그대로), 결정성 문 결과(md5 두 개, battle.js·shadow.js 줄 등)를 끝에 적는다.

측정 스크립트는 `tools/sim/measure/d8-*` 에만 둔다. 상시 지시문(`GPT_QA_STANDING.md`)은 그대로 따른다: 커밋 메시지는 `D8-captain-recruit-merit-data` 로 시작하고, 내 브랜치 `queue.md` 의 이 줄을 `REVIEW` 로 바꾸고, `agent/gpt-qa` 에만 push 하고, 주인에게 한국어 2~3줄로 알린다. 결정이 필요하거나 vm 덮어쓰기로 안 되는 것이 있으면 「## D8-captain-recruit-merit-data — 막힘」을 쓰고 멈춘다.
