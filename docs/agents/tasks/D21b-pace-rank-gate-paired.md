# D21b — 승급 심사·봉인 준비(꺼 둔 스위치) 켬/끔 짝 비교 (GPT 데이터 일감)

기준: 게임 브랜치에서 이 일감을 올린 커밋 이후. 시안은 총괄이 쓰고, GPT 는 데이터만 낸다. **게임 코드(`js/`)는 고치지 않는다.**
- 봇 md5:
  - 끔 `e0c584775c2830842607ee74244d8928` (`SIM_SHADOW=1` 도 같음, 자질 켬 `dde2db712ac8d474f22cfcc9ed1c51f3`).
  - 새 규칙 켬 `SIM_PACE_KNOBS='{"on":true}'` = `2247067ac19376f44b3819c542bb12a1`.
  - 성장 쪽만 = 켬 + `SIM_RANK_KNOBS="$(cat tools/sim/profiles/old_rank.json)"` → `aad1711a1734fc9bae0797256b417d2e` (D21 의 P1 과 같은 판).
  - 옛 판 재현 = 켬 + `SIM_LEVEL_KNOBS=old_growth.json` + `SIM_RANK_KNOBS=old_rank.json` + `SIM_PACE_BOT=0` → `e0c58477…`.
- **무엇:** plan `docs/plans/2026-12-04_late_growth_top_tier.md` §3.3 명성·등급 쪽이 같은 스위치 뒤에 들어갔다(§8.1).
  - 승급 심사 `s.gateRank`: 명성이 차도 심사 조항을 채워야 B/A/S.
  - 중반 덤 `BM_MID_REP` 1.0 (새 규칙 판만).
  - 봉인 준비 대기 `s.sealWait`: 길드가 준비될 때까지 대봉인을 붙잡고, 300일 뒤에는 무조건 깨진다.
  - 새 판은 `s.paceRule = 2`, 성장 쪽만 있던 P1 저장은 `1`.
- D21 의 P1 팔은 이제 명성 쪽까지 켜진다. D21 을 그대로 다시 내려면 위 「성장 쪽만」 묶음을 쓴다.
- 총괄 관찰(전투 시드 1–8·9–16, 400일):
  - A 때 주력 평균 22·4/4 최상급.
  - S 154–250일.
  - 구원 197–262일, 그때 5개 용병단 모두 4/4 최상급·평균 46.8–58.
  - 굴림 7/8 은 300일 뒷문으로 구원, 1/8 파산.
  - 이것을 48판으로 제대로 잰다.

## 팔 (전투 시드 1–48 본 판정, **400일**; 굴림 1–48 참고)
- **R0** 끔 (= D20 K0. 400일로 다시 돌려 기준만 잡음)
- **R1** 성장 쪽만 (켬 + `old_rank.json`)
- **R2** 새 규칙 전부 (켬 기본값)
- **R2tb** R2 + `SIM_RANK_KNOBS='{"pace":{"sealGate":{"tbWait":true}}}'`, 전투 16판(시드 1–16).
  - 속삭임 타이브레이커까지 준비를 기다리는 엄격한 쪽이다.
  - 총괄 관찰 16판 중 4판이 307–352일로 늦었다.
  - plan §3.3·§9-3 주인 질문 자료로 쓴다.
- **R2old** 켬 + `old_growth.json` + `old_rank.json` + `SIM_PACE_BOT=0`: R0 과 판마다 같아야 한다(다르면 FIX).

봇 갈고리는 `tools/sim/bot.js` 의 `run(seed, days, mode, { resolve, script, onStart, onDay, onReport })` 를 쓰고, D20·D21 도구를 재사용한다(`tools/sim/measure/d21-*` → 새 `d21b-*`).
- 읽기 전용 상태:
  - `Game.examStatus()` → `{rank, waiting, text, clauses:[{need, have, text}]}`
  - `Game.sealStatus()` → `{ready, now, wait}`
  - `s.gateRank`, `s.sealWait`, `s.sealReady`
- **`Game.sealReady()` 는 부르지 않는다**(상태에 날짜를 찍는다).

## 잴 것 (D20·D21 열 그대로 + 아래)
1. **등급 두 줄**
   - 명성이 C/B/A/S 에 닿은 날과 심사를 통과해 실제 등급이 된 날, 그 차이(심사 대기 일수).
   - 대기 중 어느 조항이 막았나: 조항별로 마지막까지 못 채운 날 수. 예: 「주력 최상급 3/4」 「용병단 3개 상급」 「대장 Lv」.
   - 그날 명성(대기 동안 명성이 얼마나 쌓였나).
2. **봉인**
   - 봉인이 처음 위태로워진 날(`s.sealWait.day`), 붙잡힌 봉인 수, 준비된 날·까닭(`s.sealReady.by`: guild / backstop / calamity), 깨진 날, 재앙 깨어난 날.
   - 붙잡힌 동안 바뀐 것: 세력 멸망, 반란 지연, 「봉인 버팁니다」 소식이 한 번만 떴는지.
3. **엔딩·판 길이**
   - 종류(구원·해방·어둠·정복·없음)와 날짜.
   - 구원 판 수와 날짜 [p10–p90]. 300일 뒷문으로 간 판 수.
   - **plan §9-1(판 길이) 자료**: 구원 날 분포를 175·200·240·300일 기준으로 나눈 판 수.
4. **목표 판정**(plan §1)
   - T1: 실제 A 가 된 날 1번 용병단이 4/4 최상급이고 평균 Lv20 이상인가.
   - T2: 구원 날 1–3번 용병단이 모두 최상급인가.
   - T3: 구원 날 5개 용병단이 모두 최상급이고 평균 50 이상인가.
   - 판 수와 용병단별 평균·최저·최상급 수를 적는다.
5. **경제**
   - 파산 판과 그날. 주급 합 시계열(주마다). 최저 금고.
   - 예비 대장 주급 몫(봇은 새 규칙 판에서 예비 대장을 2명만 남긴다).
   - 굴림에서 등급이 A 에 머문 날 수, 그때 받을 수 있는 최고 ★, 주 수입 대 주급.
   - 총괄 관찰로는 굴림 시드 2 가 218일에 파산했다. 수입 약 6k/주 대 주급 약 9k/주.
6. **명성 출처**: D20 출처표 그대로. 중반 덤 몫이 2.25 → 1.0 으로 얼마나 줄었나.
7. 짝 비교(R2−R1, R2−R0, R2tb−R2)는 같은 시드 부트스트랩(2000) 신뢰구간으로 낸다.

## 결정성 문
아래를 모두 돌린다. 게임 코드를 고치지 않았으므로 모두 그대로여야 한다.
- 위 md5 다섯 줄. `SIM_SHADOW=1` 은 끔·켬 둘 다 돌린다.
- `node tools/sim/shadow.js 6 200 --check`: all 0.
- `node tools/sim/battle.js 100`
- `node tools/sim/endings.js 8 365`: 끔, `SIM_UNIT_KNOBS='{"on":true}'`, `SIM_PACE_KNOBS='{"on":true}'` 세 번.
- `node tools/fxpreview/check.js`, `node tools/world/check.js`, `python3 tools/world/export_v2.py --check`

## 보고
`gpt-qa.md` 「D21b-pace-rank-gate-paired」 절. 판별 원자료(JSONL)와 요약 CSV 는 `docs/agents/reports/data/D21b/`, 새 스크립트는 `tools/sim/measure/d21b-*` 에 둔다.
- **맨 위 3줄**
  - 목표(T1·T2·T3)를 몇 판이 채웠나.
  - 판 길이(구원 날 분포, 뒷문 판 수).
  - 무엇이 아직 막는가: 심사 조항, 경제·파산, 굴림.
- 그 아래에 팔 × 열 표, §1–6 표, 짝 비교, R2old 일치 여부, 명령 전부, 결정성 문 결과를 둔다.
