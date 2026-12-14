# P1-evil-path-module-and-m10-spec — 상세 설계 초안 (Claude)

- 상태: **REVIEW** (총괄 Gemini 검토 요청) · 작성 2026-12-14 · 담당 Claude (역할 3: 상세 기획서·리팩터링 설계 초안)
- 기준: 게임 브랜치 `5cab8b8d` · 참고 D60 `e5643b35` · 진행 중 일감 C51 `1ea93cd8`(PR #17, 미병합) · C52(READY)
- 성격: **읽기 전용 설계 문서.** 게임 코드·텍스트·에셋은 바꾸지 않았다. 아래 수치 근거를 얻으려고 `/tmp` 임시 사본에서만 분리를 시험했고, 그 재현 자료를 `data/`에 둔다.
  - `data/claude-p1-split.py` — `5cab8b8d` 줄 번호로 자르는 분리 스크립트 (줄 위치를 assert 로 확인. 줄이 바뀌면 멈춘다)
  - `data/claude-p1-split-5cab8b8d.diff` — 그 스크립트 결과 diff (참고용 견본, **그대로 적용하지 말 것** — §1.6 순서 참고)
  - `data/claude-p1-pilot-observe.diff` · `data/claude-p1-gate-pilot.md` — 파트 2-1 사전 측정 (봇 관측 필드만 추가)

---

## 요약 (총괄용 5줄)

1. **분리는 안전하다.** 21개 메서드(+상수 1줄, `endingDaily` 서약 갈래 1곳)를 `js/evil_path.js`로 옮긴 견본에서 양쪽 MD5, `SIM_OATH=1` 봇 36판 JSON, `morale_test`·`scout_test`·`costs_test`·`battle.js 100` 출력이 원본과 **바이트 단위로 같았다**.
2. **순서 제약:** 분리는 **C51·C52 병합 뒤** 한 커밋으로. 두 일감이 같은 함수(`cultBoard`·`cultQuestEligible`·수도 공략 귀환)를 고치고 있어 먼저 하면 충돌한다.
3. **로더 10곳**을 함께 고쳐야 한다 (index.html, bot.js `FILES`, 파일 목록을 직접 가진 측정 스크립트 6개, 보고서 부속 스크립트 2개). bot.js 를 거치는 시험(endings·morale·scout·battle·shadow·cap_rumor·costs·collect-calibration)은 `FILES` 한 줄로 따라온다.
4. **빛의 군세 편중은 봇 탓이 아니다.** 서약 재앙을 5종으로 바꿔 돌려도 60/60판이 천명 왕국이었다. 문이 열리는 날 왕국 국력이 교단보다 늘 높다(24/24). 형태를 정하는 규칙(`chooseLightHostForm`의 국력 비교)이 원인이다 → 레버 3안 (§2-1).
5. **이미 있던 시험 실패 2건** (분리와 무관, 원본에서도 같은 자리): `tools/sim/endings.js` `tiebreak-paths`(1817줄)와 `tools/sim/cap_rumor_test.js`(96줄)가 `s.captains[k]` undefined 로 멈춘다. C49 대장 20명 풀 이후로 보인다. 별도 Codex 일감 권함 (§1.5).

---

## 파트 1 — `js/evil_path.js` 안전 분리 설계

### 1.1 이동 대상 (5cab8b8d 줄 번호)

| # | 함수 | 지금 파일:줄 | 외부 호출처 (분리 뒤에도 그대로 동작) | 비고 |
|---|---|---|---|---|
| 1 | `canDarkTrade()` | game.js 137–140 | ui.js, bot.js | |
| 2 | `darkTrade()` | game.js 141–151 | ui.js, bot.js | `this.save()` 호출 |
| 3 | `corruption()` | game.js 153–156 | contract.js, ui-tabs.js, bot.js | |
| 4 | `addCorruption(n)` | game.js 157–164 | game.js(newGame M9_KNOBS), contract.js | |
| 5 | `cultBoard()` | contract.js 302–336 | contract.js `fillContracts`, game.js newGame | **C51이 고침** |
| 6 | `openCultContact()` | faction.js 828–835 | (모듈 안) | |
| 7 | `oathSeals()` | faction.js 836–838 | ui.js, bot.js | |
| 8 | `calamitySlain(key)` | faction.js 839–842 | (모듈 안만) | |
| 9 | `queueOath()` | faction.js 843–848 | game.js 일일 정산 끝 | |
| 10 | `answerOath(key)` | faction.js 849–864 | ui.js, bot.js | |
| 11 | `oathEnemy()` | faction.js 866–875 | ui-tabs.js | |
| 12 | `chooseOathLeader()` | faction.js 876–885 | (모듈 안) | |
| 13 | `oathPreparation()` | faction.js 886–892 | ui-tabs.js, bot.js | `OATH_*` 상수 사용 |
| 14 | `lightPowersFallen()` | faction.js 893 | (모듈 안) | |
| 15 | `strongestOathEnemy()` | faction.js 894–898 | (모듈 안) | |
| 16 | `chooseLightHostForm()` | faction.js 899–908 | (모듈 안) | 파트 2-1 레버 자리 |
| 17 | `openHeavenGate()` | faction.js 909–925 | faction.js, contract.js | |
| 18 | `oathCapitalTitle()` | faction.js 926–928 | ui-tabs.js | |
| 19 | `oathEndingCheck(capitalWon)` | faction.js 929–947 | faction.js(`destroyFaction` 430, `defeatCalamity` 523), contract.js 1198 | **C51·C52가 고침** |
| 20 | `cultQuestEligible(c)` | faction.js 949–963 | faction.js `deadIssuer`/`deadTarget`, contract.js, bot.js | **C51이 고침** |
| 21 | `sabotageSeal(key)` | faction.js 965–971 (주석 포함) | contract.js 1111 | |
| 22 | 새 `oathDaily()` | faction.js 2232–2245 `endingDaily`의 `if (s.oath) {…}` 본문 | faction.js `endingDaily` → `if (s.oath) return this.oathDaily();` | 본문 글자 그대로 옮김 |
| C | `const OATH_SUPPLY_NEED = 3, OATH_PREP_DAYS = 89;` | faction.js 7 | evil_path.js 안에서만 쓰임 | |
| + | C51이 새로 넣는 `oathCapitalProvince()` · `currentOathCapital()` | (C51 faction.js 949 부근) | contract.js | C51 병합 뒤 함께 이동 |

결과 크기(견본): `evil_path.js` 230줄, faction.js 2,635→2,477, game.js 2,080→2,051, contract.js 1,546→1,511.

### 1.2 남기는 것 (경계)

| 남는 것 | 파일:줄 | 남기는 이유 |
|---|---|---|
| `oathCalamity(f)` | faction.js 58 | 일반 의뢰·후원·전쟁 대상 거르기에 쓰이는 공용 판정. 세력 핵심부(`deadIssuer`/`deadTarget`) 옆이 맞다 |
| `deadIssuer` / `deadTarget`의 cultQuest 조건 | faction.js 46–57 | 모든 의뢰의 생사 판정. 조건 안에서 `cultQuestEligible`을 부를 뿐 |
| `guildHostile`의 `s.oath` 조건 | faction.js 2204–2209 | 엔딩·평판 전반에 쓰이는 적대 판정 |
| `destroyFaction`·`defeatCalamity`의 `oathEndingCheck` 호출 | faction.js 430·515·523·535 | 호출만 함 |
| `fillContracts`·`nearBoardCheck`·의뢰 출격·귀환의 `cultQuest` 분기 | contract.js 291–299, 351, 711–719, 1104–1111, 1172, 1193–1201, 1285 | 의뢰 흐름 본체. 옮기면 일반 의뢰 결정론 위험이 커진다 (2차 후보, §1.7) |
| newGame의 `M9_KNOBS` 초기 타락 | game.js 130–134 | 새 게임 초기화 순서의 일부 |
| `muster.js` 빛의 군세 이름 · `battle_symbols.js` · UI(ui.js, ui-tabs.js) | — | 표시·편성. 이번 범위 밖 |

### 1.3 로드 순서 제약

`Object.assign(Game, {...})` 방식이라 **조건은 하나**: `game.js` 뒤(Game 객체가 있어야 함). 메서드끼리 서로 부르는 것은 모두 실행 시점이라 파일 순서와 무관하다. 다만 아래를 지킨다.

- **같은 이름을 두 파일에 두지 말 것.** `Object.assign`은 뒤 파일이 조용히 덮어쓴다. 옮긴 함수는 원래 파일에서 반드시 지운다 (게이트 G3에서 grep 으로 확인).
- 최상위 `const`(`OATH_*`)는 브라우저(클래식 스크립트 공용 전역 렉시컬)와 bot.js(파일을 이어 붙인 한 vm 스크립트) 모두에서 이름이 겹치면 SyntaxError. faction.js 7줄은 **지우고** evil_path.js 로만 옮긴다.
- 위치는 **`contract.js` 바로 뒤** 권함 (세력→의뢰→악의 길 순서로 읽힘, 측정 스크립트들의 목록에서도 같은 자리).

| 로더 | 지금 | 넣을 자리 | 비고 |
|---|---|---|---|
| `index.html` 88줄 | `<script src="js/contract.js">` | 그 다음 줄 `<script src="js/evil_path.js"></script>` | 서비스 워커·캐시 목록 없음 (확인함) |
| `tools/sim/bot.js` 64줄 `FILES` | `'contract.js', 'captains.js'` | `'contract.js', 'evil_path.js', 'captains.js'` | `.filter(existsSync)`가 있어 옛 체크아웃(SIM_ROOT)도 그대로 돈다 |
| bot.js 를 `require` 하는 시험 | endings.js, morale_test.js, scout_test.js, battle.js, shadow.js, cap_rumor_test.js, costs_test.js, collect-calibration.js | 고칠 것 없음 (`makeScript` 경유) | |
| 파일 목록을 직접 가진 스크립트 | `tools/sim/kit_sweep.js` 8줄, `tools/sim/gait_probe.js` 109줄, `tools/sim/measure/d2-company5-runs.cjs` 11줄, `d3-company5-runs.cjs` 16줄, `d4-company5-runs.cjs` 16줄, `d3-kit.cjs` 8줄 | 각 목록의 `'contract.js'` 뒤 | 빠뜨리면 `fillContracts`의 `this.corruption()`에서 TypeError |
| 보고서 부속 스크립트 | `docs/agents/reports/data/D48-gold-surplus.cjs` 7줄 | 같음 | 지난 측정 재현용. 고치거나 「5cab8b8d 이전 전용」 주석 |
| 문서 | `docs/agents/reports/data/D54-term-consistency.cjs` 46줄 보호 목록 | `js/evil_path.js` 추가 | 용어 검사 대상 유지 |

### 1.4 전역·상호 의존성 표

| 분류 | evil_path.js 가 쓰는 것 | 정의 위치 |
|---|---|---|
| 데이터 전역 | `WORLD`(seals·rules.rebellion·cults), `FACTIONS`, `CAPITALS`, `PROVINCES`, `ADJACENCY` | data.js / worlds/v2.js / world.js |
| 유틸 | `clamp`, `josa` | data.js |
| 자체 상수 | `OATH_SUPPLY_NEED`, `OATH_PREP_DAYS` | evil_path.js (옮김) |
| C51 추가 | `PROV_DIST` | world.js |
| 다른 모듈의 Game 메서드 | `isDestroyed`, `isCalamity`, `aliveFactions`, `strength`, `provincesOf`, `owner`, `guildHostile`, `dropDeadTargets`, `sealByKey`, `breakSeal`, `storyDone`, `log`, `endGame`, `save`, `makeContract`, `campaignCard`, `campaignLevel` | faction.js / contract.js / game.js |
| 상태 필드 (저장 형식 그대로) | `s.corruption`, `s.darkTradeDay`, `s.cultContact`, `s.oath{calamity,day,supply,leader}`, `s.oathOfferAfter`, `s.heavenGate`, `s.contracts[].cultQuest`, `s.pendingReports` 의 `cultOath` | 저장 키 이름을 바꾸지 않는다 → 옛 저장 호환 |
| 난수 | **없음.** 옮기는 함수 중 `Math.random`을 부르는 것이 없다 (`makeContract`가 내부에서 쓰는 것은 호출 순서가 그대로) | |

### 1.5 행동 불변 검증 게이트 (Codex 납품 조건 · Dot 재확인)

견본(`5cab8b8d` + 분리)에서 실제로 돌린 결과를 기준값으로 적는다.

| # | 명령 | 통과 기준 | 견본 결과 |
|---|---|---|---|
| G1 | `SIM_JSON=1 node tools/sim/bot.js 6 200 \| md5sum` | `93523d6c9e9b0f677845b4ee4df82381` (풀 on) | 일치 |
| G2 | `SIM_JSON=1 SIM_CAPPOOL_KNOBS='{"on":false}' node tools/sim/bot.js 6 200 \| md5sum` | `f8b2beb949f935df0053e8a39aeb1799` | 일치 |
| G3 | `grep -nE "^  (corruption\|addCorruption\|canDarkTrade\|darkTrade\|cultBoard\|openCultContact\|oathSeals\|calamitySlain\|queueOath\|answerOath\|oathEnemy\|chooseOathLeader\|oathPreparation\|lightPowersFallen\|strongestOathEnemy\|chooseLightHostForm\|openHeavenGate\|oathCapitalTitle\|oathEndingCheck\|cultQuestEligible\|sabotageSeal\|oathDaily\|oathCapitalProvince\|currentOathCapital)\(" js/*.js` | 모든 줄이 `js/evil_path.js` 에만 | 일치 |
| G4 | **악의 길 경로 (G1·G2는 서약을 안 탄다)**: `SIM_JSON=1 SIM_OATH=1 SIM_RESOLVE=battle SIM_WORLD=2 node tools/sim/bot.js 24 365 \| md5sum` 과 `SIM_JSON=1 SIM_OATH=1 node tools/sim/bot.js 12 300 \| md5sum` | 분리 **직전** 커밋에서 잰 값과 같음 (C51·C52가 값을 바꾸므로 그 병합본에서 새로 잴 것) | 5cab8b8d 기준 두 출력 모두 바이트 일치 |
| G5 | `node tools/sim/morale_test.js --bot` | 366/366 | 원본과 출력 같음 |
| G6 | `node tools/sim/scout_test.js` | 528/528 | 같음 |
| G7 | `node tools/sim/costs_test.js` | 133/133 | 같음 |
| G8 | `node tools/sim/battle.js 100` | 불일치(miss) 0, 시간 줄을 뺀 출력 같음 | 같음 |
| G9 | `node tools/sim/endings.js` · `node tools/sim/cap_rumor_test.js` | **분리 직전과 같은 출력** (지금은 둘 다 같은 자리에서 멈춤 — 아래) | 같음 (둘 다 멈춤) |
| G10 | 브라우저 390/1280: 새 게임 → 어둠의 거래 → 서약 모달 → 저장·새로고침 → 추종 의뢰 게시판 | 콘솔 미처리 예외 0, 옛 저장(C47 이전) 불러오기 | Dot QA 몫 |

**이미 있던 시험 실패 (분리와 무관, 5cab8b8d 원본에서도 같음):**
- `tools/sim/endings.js:1817` `tiebreak-paths` — `const cs = s.captains[k]; if (cs.status …` 에서 `cs` undefined.
- `tools/sim/cap_rumor_test.js:96` — `s.captains[k].status` undefined.
- 둘 다 대장 20명 랜덤 풀(C49)로 판에 없는 대장 키를 가정하는 시험 코드로 보인다. 시험 쪽 수정(풀에 없는 키 건너뛰기 또는 `CAPPOOL_KNOBS {"on":false}`로 고정)을 **별도 Codex 일감**으로 권함. 고친 뒤에는 G9 기준을 「전부 통과」로 올린다.

### 1.6 작업 순서 (권함)

1. C51(PR #17) → Q141 → C52 → QA → 게임 브랜치 병합. (분리는 이 뒤. 지금 하면 세 일감이 같은 함수를 두고 충돌)
2. 병합본에서 G1·G2·G4 기준값을 새로 잰다 (G4 값은 C51·C52로 바뀐다).
3. **Codex 일감 C-split (한 커밋, 동작 변경 0):** §1.1 표대로 옮김 + §1.3 로더 10곳. `data/claude-p1-split.py`는 5cab8b8d 줄 번호용이라 병합본에서는 assert 에서 멈춘다 — 함수 이름 기준으로 다시 자를 것. 옮기면서 **글자 하나도 고치지 않는다** (주석 정리·이름 바꾸기 금지, 별도 커밋으로).
4. G1–G9 자동 확인 → Dot G10 브라우저 확인 → 병합.

### 1.7 범위 밖 (2차 후보, 이번엔 안 함)

- contract.js 의 `cultQuest` 출격·귀환 분기(711–719, 1104–1111, 1193–1201)를 `cultMissionStart(c)` / `cultMissionResult(c, won, report)` 훅으로 뽑기. 일반 의뢰 흐름 안이라 결정론 위험이 더 크다. 1차가 안정된 뒤 별도 설계.
- ui.js / ui-tabs.js 의 악의 길 화면(서약 모달·준비 표시)을 `js/ui-evil.js`로. UI 담당 검수 필요.

---

## 파트 2 — D60 남은 3건 후속 설계표

### 2-1. 빛의 군세 3형태 자연 노출

**사전 측정 (Claude, `data/claude-p1-gate-pilot.md`)** — 봇에 서약 재앙 선택 스위치와 문 열린 날의 관측만 넣고 돌렸다 (게임 규칙 불변).

| 서약 재앙 | 판 | 형태 | 서약 후 승리 최소/중앙/최대 |
|---|---:|---|---|
| beasts (지금 봇 기본) | 12 | 천명 왕국 12 | 91 / 94 / 218 |
| demons | 12 | 천명 왕국 12 | 89 / 93 / 98 |
| dead | 12 | 천명 왕국 12 | 91 / 93 / 100 |
| blight | 12 | 천명 왕국 12 | 91 / 94 / 109 |
| deep | 12 | 천명 왕국 12 | 92 / 94 / 98 |

- beasts 24판의 문 열린 날 관측: **왕국 국력 82–122 · 영지 13–27, 교단 56–90 · 6–19 (시드 3은 교단 멸망)**. 23/23판에서 왕국이 더 셌다.
- 문 열리는 때는 두 갈래: 서약한 재앙이 대두하면 바로(D31–81, 17판), 아니면 준비 완료 D119(6판).
- **결론:** 편중의 원인은 봇의 서약 선택이 아니라 `chooseLightHostForm`의 규칙이다. 「교단이 영지 3개 이상이고 국력이 왕국 이상」이어야 천익 교단인데, 세계 2에서 왕국이 구조적으로 더 크다. 영웅 연합군은 「둘 다 영지 2개 이하」일 때만이라 자연 발생이 거의 없다 (D60에서 0/23. 브라우저에서 억지로 만든 경우만 있음).

**Dot 측정 매트릭스 (D6x 제안)** — 봇 스위치는 Codex가 `SIM_OATH=1` 일 때만 읽게 넣는다 (기본 MD5 불변).

| 축 | 값 | 봇 스위치 (신설) |
|---|---|---|
| 서약 재앙 | beasts / demons / dead / blight / deep / 시드 순환(rr) | `SIM_OATH_CAL` |
| 서약 시점 | 첫 제안(D30 안팎) / D90 이후 / D150 이후 (그 전엔 「미룸」 응답) | `SIM_OATH_AT` |
| 규칙안 | 현행 / 레버 A / 레버 B / 레버 C | `SIM_LIGHTHOST_KNOBS` (게임 쪽 knob, 기본 off) |
| 크기 | 24시드 × 365일, 세계 2, 전투 모드 | |
| 기록 (oath JSON 안에만) | 문 열린 날·대두 여부·형태·교단/왕국 국력·영지 수·멸망 여부, 결전 상대 이름 있는 영웅 수, 승패·서약 후 일수 | |

**조정 레버 후보 (규칙 쪽)**

| 레버 | 내용 | 기대 분포 | 장점 | 부작용·위험 |
|---|---|---|---|---|
| **A. 봉인 천사 연결 (권함)** | 서약한 재앙의 봉인 `angel` 이 형태를 정한다. 세계 2 데이터에 이미 있음: 용의 맹약(beasts) → `aurel`(아우렐=천명 왕국), 성광의 봉인(demons) → `lumiel`(루미엘=천익 교단). 그 세력이 영지 3개 이상이면 그 형태, 아니면 다른 쪽, 둘 다 아니면 영웅 연합군. 나머지 재앙(dead·blight·deep)은 지금 국력 비교 | 플레이어의 선택으로 형태가 갈린다. 마왕 서약 → 천익 교단 | 난수 0 (결정론 유지), 로어와 맞음, 플레이어가 알 수 있는 규칙 | 나머지 3재앙은 여전히 왕국 편중. 문구(공지)는 Gemini 몫 |
| B. 상대 국력 비교 | `strength(f) / 시작 국력` 으로 비교 (덜 다친 쪽) | 교단 비중이 늘 것 (규모 차이 상쇄) | 난수 0 | 직관적이지 않음. 측정 전엔 비율 모름 |
| C. 가중 무작위 | 국력 비례 확률, 전용 소금 난수(`missionRng`처럼 상태 기반) — `Math.random` 금지 | 형태 비율을 직접 맞출 수 있음 | 목표 비율 조절 쉬움 | 세계 난수열을 건드리면 MD5 변동 → 반드시 소금 난수. 같은 판 재시작 시 결과가 같도록 |

- 영웅 연합군을 자연 발생시킬지는 **주인/총괄 결정 사항**: 지금 설계로는 「두 패권 모두 무너짐」 보상형 희귀 결말. 원하면 레버 A에 「상대 세력이 영지 2개 이하」 조건을 하나 더 두는 식으로 넓힐 수 있다.
- **목표 분포 제안 (결정 필요):** 천익·천명 모두 24판 중 4판 이상 자연 노출, 영웅 연합군은 0–2판 허용. 레버 적용 뒤 서약 후 승리 중앙 89–100일 · 최소 89일 유지.
- 예외표 (레버와 상관없이 확인): 문 열린 뒤 그 세력 멸망 → 기존 `oathDaily` 재지정 유지 / 서약 재앙 토벌로 `light_return` / C51 `oathCapitalProvince` 대체 수도 / 저장 왕복 시 `s.heavenGate.form` 보존.

### 2-2. 악의 길 경제·파산 꼬리

**구간 지표 정의** (oath JSON 에만 기록 — 기본 MD5 불변)

| 지표 | 정의 (첫 발생일) | 출처 |
|---|---|---|
| T0 서약 | `s.oath.day` | 있음 |
| T1 보급 충족 | `oath.supply >= OATH_SUPPLY_NEED` 첫날 | 신설 관측 |
| T2 준비 완료 | `oathPreparation().ready` 첫날 (= max(T1, T0+89)) | 신설 |
| T3 공략 게시 | `cultQuest==='oathCapital'` 카드 첫 게시일, 재게시 횟수 | 신설 |
| T4 첫 출격 | 그 카드로 첫 출격일, 출격 시 예상 band | 신설 (bot `departures` 확장) |
| T5 승리 | `dark_victory` 일, 공략 시도 횟수·패배 수 | 있음/신설 |
| 경제 | 매 정산 전날 `gold`, `paydayTotal()`, `capBackPay()`, `bankruptLine()`; 정산 7일 안 승급·영입 지출 합 | 신설 |
| 위험 표시 | `gold - 정산 전 지출 < paydayTotal()` 인 정산 수 | 신설 |

- 구간 일수: T0→T2(규칙상 89 고정 하한), **T2→T3 (게시 지연 = 규칙)**, **T3→T4 (출격 지연 = 봇/전력)**, T4→T5 (공략 실패 반복 = 전력/난이도).

**시드 3 (서약 후 218일, 보급 12승) 가설과 판별**

| 가설 | 판별 지표 | 규칙/봇 |
|---|---|---|
| 교단 멸망(사전 측정 시드 3 확인) 뒤 맹주 재지정·수도 이동으로 T2→T3 지연 | T3 재게시 수, 그 사이 `oath.leader` 변경 기록 | 규칙 (C51/C52가 일부 해결) |
| 공략 band 가 낮아 봇이 출격 안 함 | T3→T4, 게시 기간 동안 매일 예상 band | 봇 (출격 문턱) |
| 출격했으나 반복 패배 | T4→T5 시도·패배 수 | 규칙(난이도) |
| 보급 상대가 계속 남아 봇이 보급만 반복 | 보급 12승 시점 분포, `cultPriority` | 봇 (bot.js 664: 보급은 need 미만일 때만 2점 — 충족 뒤에도 일반 보수순으로 잡음) |

**시드 22 (정산 전 승급 지출 파산) — 봇 정책 쪽 근거**
- bot.js 625: 승급 조건이 `s.gold > 승급비 + pay() + 200`, `pay() = weeklyWageTotal + weeklyUpkeepTotal`. **미룬 대장 주급 `capBackPay()`(시드 22에서 506)와 `backPayTotal()`이 빠져 있다.** 게임의 파산 판정(game.js 1849)은 `gold - capBackPay() < -bankruptLine()`.
- 대조 실험: 봇 승급 가드를 `G.paydayTotal() + G.capBackPay()`로 바꾼 짝(`SIM_PROMO_GUARD=payday`, 신설·기본 off)으로 B 24판. **파산이 사라지면 봇 정책**, 남으면 규칙(악의 길 주급 부담) 검토.
- 판정 기준: 「사람이 정산 예고(`paydayForecast`)를 보고 피할 수 있는 지출로 생긴 파산」은 봇 정책. 「모든 합리적 지출을 미뤄도 생기는 적자」만 규칙 조정 대상. **최소 89일은 줄이지 않는다** (D60 권고 유지).

### 2-3. 굴림 모드 장기 꼬리 금화 (150k+)

**먼저 분리할 것 — 지금 측정은 봇이 돈을 안 쓴다**
- D60 C 묶음은 `SIM_SINKS` 기본 off → 봇의 금화 소모처가 없다. 게다가 후원 작전(`sponsorOptions`, contract.js 439–443)은 전투 모드 전용이라 **굴림 모드에는 소모처가 단련(refine)뿐**이다.
- 관측 2/48 모두 재앙 대두가 D297·D300 = 재앙 없이 300일 가까이 흐른 판. 금화가 판 길이에 비례하는 기존 패턴 (migration.md 98줄 「roll-mode end gold grows with game length」).

**측정 설계 (Dot)**

| 묶음 | 조건 | 볼 것 |
|---|---|---|
| C0 | D60 C 그대로 (시드 1–24, 201–224) | 기준 |
| C1 | + `SIM_SINKS=refine` | 150k+ 건수, 단련 지출 합 |
| C2 | 30일 구간별 금화 유입 출처 (일반 의뢰 / 이야기·보스 / 재해 토벌 / 사건) — oath 처럼 별도 스위치에서만 기록 | 늦은 판 유입이 「보수 단가」 때문인지 「판 길이」 때문인지 |
| C3 | 재앙 대두일 구간 (≤150 / 151–250 / 251+) 별 종료 금화 | 꼬리가 늦은 대두에만 있는지 |

**레버 후보 (C1–C3 결과 뒤 고름)**

| 레버 | 내용 | 기본 MD5 (굴림 200일) | 부작용 |
|---|---|---|---|
| R1. 굴림 모드 후원 작전 개방 (권함 1순위) | `sponsorOptions`의 전투 전용 조건을 풀고 굴림은 `successChance`로 등급 표시. 재앙 상대 후원은 기존 `SPONSOR_CAL_MOD`(-8)로 결전 요구 전투력을 깎는다 → 늦은 재앙을 빨리 끝낼 수단 = 돈을 쓰는 의미 | 변하지 않음 (플레이어 선택이고 봇 sink 기본 off) | UI 작업(굴림용 예상 표시). 굴림 판 난이도 하락 가능 → C1 짝에 `sponsor` 포함해 재측정 |
| R2. 늦은 재앙기 굴림 보수 감쇠 | `LATE_PAY` 같은 방식으로, 굴림 판에서 **D250 이후 대두한 재앙 기간**의 일반 의뢰 보수 ×0.9 (난수 없음) | 변하지 않음 (200일 안에 안 걸림) | 전반 보수는 그대로. 늦은 판 성장 둔화 → 구원 일수 증가 여부 확인 |
| R3. 재앙기 군자금 헌납 (새 콘텐츠) | 재앙 대두 중 주 1회, 맞서는 패권에 금화 헌납 → 평판 + 재앙 국력 감소. 금액은 보유 금화 비례 상한 | 변하지 않음 | 새 카드·문구 필요 (Gemini), 전투 모드와 형평 |
| (기각) 금고 보관료·상한 | 보유 금화에 세금 | — | 플레이어 체감 나쁨, 전 구간 영향 |

- 판단 기준 (D60 그대로): 150k+ 는 전투 두 묶음도 4/24라 굴림만의 과잉으로 단정하지 않는다. **D365 미종료 0/48이므로 고정 종결 시점은 추가하지 않는다.**

---

## 총괄에게 드리는 결정 요청

1. 분리(C-split)를 C51·C52 병합 뒤 Codex 일감으로 낼지 (권함: 예).
2. 빛의 군세: 레버 A(봉인 천사 연결)로 갈지, 영웅 연합군 자연 발생을 허용할지, 목표 분포(§2-1).
3. 측정 일감 2건(Dot): 2-1 매트릭스 + 2-2 구간 지표·승급 가드 짝 + 2-3 C1–C3. 봇 스위치 신설은 Codex 소일감(SIM_OATH·별도 스위치에서만 동작, 기본 MD5 불변).
4. 이미 있던 시험 실패 2건(endings.js tiebreak-paths, cap_rumor_test.js) 수정 일감.
