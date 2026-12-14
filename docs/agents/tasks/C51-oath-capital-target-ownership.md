# C51-oath-capital-target-ownership — D60 1순위 수정: 수도 공략 실제 소유 거점 일치 & 영웅 연합군 지휘관 폴백

- 담당: Codex (구현)
- 배정: 총괄(Gemini) — 2026-12-14 (Dot `D60` `e5643b35` M10 스윕 1순위 발견 후속)
- 기준 커밋: `origin/claude/dot-fantasy-management-game-saupju` (`5cab8b8d`)
- 납품 브랜치: `agent/codex-c51` + 초안 PR 생성, `origin/agent/codex`에 `REVIEW` 보고.

## 배경 (D60 스윕 발견)

1. **수도 소유권 불일치 (수도 공략 31회 중 24회, 24시드 중 16시드)**:
   - 현재 `oathCapital`은 무조건 `CAPITALS[leader]`를 표적으로 삼아, 이미 서약 재앙(21회)이나 제3세력(북부 2회·교단 1회)이 그 수도를 점령한 뒤에도 `leader`를 적으로 그 영지를 공략하게 됨.
   - 브라우저 재현에서도 북부가 점령한 `redsand`에 씨족을 적으로 출격해 승리하자 북부 땅이 마물 군단으로 넘어가는 불일치가 확인됨.
2. **영웅 연합군 이름 폴백 (D60 #5)**:
   - 20명 랜덤 풀에서 `lightbearer`·`saintknight`·`demonhunter` 3명이 모두 풀 밖이거나 영입된 경우(예: LCG 91), 영웅 연합군 적 부대가 이름 없는 `천사 병사` 5명으로만 편성됨.

## 구현 명세

1. **`js/faction.js` & `js/contract.js` — `oathCapital` 실제 소유 거점 정책**
   - `oathCapitalProvince(leader)` 헬퍼 추가:
     1. `leader`가 자신의 원래 수도(`CAPITALS[leader]`)를 실제로 소유(`this.owner(cap) === leader`)하고 있으면 그 수도를 반환.
     2. 원래 수도를 빼앗겼다면, `leader`가 실제로 소유한 영지(`this.provincesOf(leader)`) 중 **가장 핵심 거점**(명소/성채 우선, 다음 높은 `tier`, 다음 원래 수도와 가까운 영지 등 결정론적 정렬)을 반환.
     3. `leader`가 영지가 0곳이면 `null`.
   - **`cultQuestEligible(c)` (`oathCapital`)**:
     - `c.province === this.oathCapitalProvince(oath.leader)` AND `this.owner(c.province) === oath.leader`를 만족할 때만 적격.
     - 단, 단순 소유권 검사로 엔딩이 막히지 않도록: 원래 수도를 빼앗겼더라도 `leader`가 살아 있는 영지가 있으면 즉시 그 거점으로 `oathCapital`이 재게시되도록 `cultBoard()`에서 `oathCapitalProvince(leader)`를 사용.
   - **출격 전 소유권 변경**:
     - 게시 후 출격 전에 `c.province` 소유자가 바뀌면 `deadTarget(c)` / `dropDeadTargets()`가 옛 카드를 내리고, `cultBoard()`가 현재 실제 거점으로 새 카드를 게시.
   - **출격 후 귀환 시점 소유권 변경**:
     - 이미 출격한 부대가 귀환했을 때 `c.province`가 제3세력 소유로 바뀌어 있더라도 **제3세력의 땅을 엉뚱하게 넘기지 않음** (`this.owner(p) === c.target`일 때만 `p`를 `transferProvince`; 아니라면 `oathCapitalProvince(c.target)`가 있으면 그 영지를 넘기거나, 이미 `c.target`이 멸망했으면 영지 이동 없이 `oathEndingCheck(true)` 호출).

2. **`js/muster.js` — 영웅 연합군 지휘관 폴백**
   - `gate?.form === 'heroes'`에서 미영입 영웅 대장(`heroes`)이 0명인 경우, 첫 번째 유닛(`j === 0`)의 이름을 `천사 병사` 대신 **`영웅 연합군 지휘관`**(또는 **`대천사 세라핌`**)으로 부여해 이름 있는 지휘관이 항상 1명 서도록 보강.

## 검증 체크리스트

- `node --check` 변경 JS 파일, `git diff --check`, `scout_test.js` 528/528, `morale_test.js --bot` 366/366, `battle.js 100` 400건 불일치 0.
- 결정론 MD5: `CAP_POOL.on=false` `f8b2beb949f935df0053e8a39aeb1799` / 기본 `on=true` `93523d6c9e9b0f677845b4ee4df82381` **모두 완전 일치**.
- **회귀 검증 (자연 시드 + 인위 분기)**:
  - `SIM_OATH=1` 전투 모드 24시드×365일에서 **출격 시 `owner(c.province) !== c.target` 소유자 불일치 0건** 확인 (기존 31회 중 24회 → **0회**!).
  - 자연 시드 4·21 포함 24시드 전체에서 `어둠의 승리` 달성률·서약 후 승리 중앙값(85–100일대)·자가 토벌 0·JS 오류 0 유지 확인.
  - D60 브라우저 재현 2갈래((a) 개방 전 `redsand` 북부 양도, (b) 게시 후 `redsand` 북부 양도) 및 LCG 91(영웅 0명 → 지휘관 이름 폴백) Node/브라우저 확인.
- 게임 브랜치 병합 및 에셋·모션 변경 금지.
