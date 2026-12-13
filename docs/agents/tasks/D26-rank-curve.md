# D26 — 중후반 레벨 속도·명성 절반 (paceRule 8) 재측정 (GPT 데이터 일감)

기준: 게임 브랜치에서 이 일감을 올린 커밋 이후. 시안·값은 총괄이 정했고, GPT 는 데이터만 낸다. **게임 코드(`js/`)는 고치지 않는다.** 후보 값은 봇 환경 변수로만 넣는다.
- 봇 md5 (`SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum`):
  - 끔 `c2d43f76834964b83580680c55fde775` (`SIM_SHADOW=1` 도 같음).
  - rule 5 `SIM_PACE_KNOBS='{"on":true,"rule":5}'` → `a1afdbb7688a91281095e1c988919996`.
  - rule 6 `SIM_PACE_KNOBS='{"on":true,"rule":6}'` → `595e3e4f93dec0b423e19aa83e0392ab`.
  - **새 기본 rule 8** `SIM_PACE_KNOBS='{"on":true}'` (= `{"on":true,"rule":8}`) → `443bab0b6a8f12562092a21c8b07729d`.
  - 이 일감 끝에도 넷 다 그대로여야 한다.
- **무엇:** 주인 12-05 두 번째 시험(rule 6) 뒤 「여전히 레벨링이 느려. 명성치 수급량도 반토막. B 에서 S 직행은 이러면 안 됨」. 총괄이 다시 물었고 주인이 **명성 절반은 지시**라고 확인했다. 그래서 새 판 `s.paceRule = 8` 은 rule 6 위에 `LEVEL_TUNING.rankCurve8` 을 덮는다 (`Game.rankCurve()`):
  - `expMul [[1,0.8],[10,0.35],[20,0.3],[35,5.0]]` — 다음 레벨 경험치 배율. L1–9 ×0.8, L10–19 ×0.35, L20–34 ×0.3, **L35+ ×5.0**(구원 약 300일 맞춤, 주인 §9.1).
  - `repMul 0.5` — 받는 명성 × 0.5 (`Game.repMul()`/`addRep()`): 의뢰 카드(카드에 보이는 값이 곧 받는 값), 대장 합류 보상, 영웅·대장 이야기 보상, 무작위 사건(음유시인). **최종 결전 600 과 잃는 명성은 그대로**(의뢰 패배는 `c.repMul` 로 배율 전 값으로 센다).
  - `dwell 20` — 심사 등급(B·A·S)은 실제 등급이 바로 아래 등급에 오른 날(`s.rankUpDay`, `Game.rankMark()`)부터 20일이 지나야 심사를 본다. 실제 등급이 아직 아래(명성이 늦음)면 심사도 미룬다 — 이렇게 B→S(이틀 연속 두 칸) 직행을 막는다. 위 막대에 「등급 체류 n일 남음」(`Game.dwellLeft()`).
  - rule 7 은 비워 둔 번호(개성화는 `unitRule`). rule 6 저장 판은 그대로.
- 시안·총괄 측정: `docs/plans/2026-12-05_rank_stall.md` §6. 도구: `tools/sim/measure/r8-rankcurve.cjs`(판당 JSON 한 줄: 명성 문턱일·실제 등급일·오른 날 목록·주력 레벨 스냅숏·끝), `r8-summary.py`(표), `r1-rankstall.cjs`(10일 스냅숏). 봇 `SIM_MASTER_WEEKS=1`(최상급 승급 금고를 사람처럼, 기본 2).
- 총괄 측정 (전투 시드 1–16, 500일, `SIM_MASTER_WEEKS=1`, 중앙값):

| 팔 | 명성 B·A·S | 실제 B·A·S | A 심사 대기 | A 체류 | 주력 Lv 60·100·150·200 | 구원 [범위] | 미종료 | 직행(<20일) |
|---|---|---|---|---|---|---|---|---|
| rule 6 | 51·70·87 | 59.5·94·143 | 24 | 48.5 | 12·26.2·38.8·49.7 | 209 [147–291] | 0 | 5/16 |
| rule 8 (L35+ ×5.0) | 80·98.5·119 | 82.5·105.5·135 | 6.5 | 31 | 10·21.2·36·41 | 287.5 [201–335] | 0 | 0/16 |

## 팔 (전투 시드 1–48 본 판정, **500일**; 굴림 1–48 은 참고. 모두 `SIM_MASTER_WEEKS=1`, 굴림은 1 과 2 둘 다)

| 팔 | 환경 | 뜻 |
|---|---|---|
| P5 | `SIM_PACE_KNOBS='{"on":true,"rule":5}'` | 레벨 속도 손보기 전 |
| P6 | `SIM_PACE_KNOBS='{"on":true,"rule":6}'` | 첫 시험(주인 「여전히 느림」) |
| **P8** | `SIM_PACE_KNOBS='{"on":true}'` | 새 기본 |
| P8x45 / P8x55 / P8x60 | P8 + `SIM_LEVEL_KNOBS='{"rankCurve8":{"expMul":[[1,0.8],[10,0.35],[20,0.3],[35,X]]}}'` (X 4.5·5.5·6.0) | L35+ 배율 훑기 |
| P8ramp | P8 + `…"expMul":[[1,0.8],[10,0.35],[20,0.3],[35,2.5],[42,5],[48,8]]` | 벽(L35 에서 ×0.3 → ×5) 대신 계단 — 총괄 16판 261.5일 |
| P8d14 / P8d28 | P8 + `SIM_LEVEL_KNOBS='{"rankCurve8":{"dwell":D}}'` (D 14·28) | 등급 체류 훑기 |
| P8rep1 | P8 + `SIM_LEVEL_KNOBS='{"rankCurve8":{"repMul":1}}'` | 명성 절반의 몫만 떼어 보기 (주인 지시는 0.5 — 대조용) |

- 먼저 `SIM_LEVEL_KNOBS` 가 `rankCurve8` 에 닿는지 부팅 표로 확인한다(`Game.rankCurve()` 의 expMul·dwell·repMul). 닿지 않으면 그 팔은 빼고 까닭을 적는다.
- 같은 시드 짝 비교: P8−P6, P8−P5, 후보−P8 (부트스트랩 2000).

## 잴 것
1. **판 길이**: 구원 판 수·구원 날 [p10–p90], 250/275/300/325/350 일 이하 판 수, **500일까지 안 끝난 판**과 그 판에서 가장 모자란 봉인 준비 조항. 파산·다른 엔딩.
2. **등급**: 명성 문턱일과 실제 등급일(B·A·S, p10–p90), B·A·S 심사 대기(실제 − 명성), A 체류(실제 S − 실제 A).
3. **직행**: 심사 등급 둘을 20일 안에 연달아 오른 판(C→B, B→A, A→S). rule 8 팔은 0 이어야 한다(아니면 FIX — 판·날·그때 `s.rankUpDay`·`s.rankUpIdx`).
4. **레벨 체감**: 주력(대원 평균 최고) 용병단 평균 레벨 30·60·100·150·200·250·300일, 레벨별 「다음 레벨까지 날수」 중앙(L5·10·15·20·25·30·35·40·45·50) — L35 앞뒤 벽이 얼마나 큰지.
5. **명성**: 판 전체 받은 명성 출처별 합(의뢰·이야기·대장 합류·사건·최종 결전)과 잃은 명성. rule 8 에서 받는 쪽만 절반인지(잃는 쪽 그대로) 확인.
6. **경제**: 파산 판과 그날, 최저 금고, 최상급 승급 날.

## 결정성 문
게임 코드를 고치지 않았으므로 모두 그대로여야 한다.
- 위 md5 네 줄. `SIM_SHADOW=1` 끔도.
- `node tools/sim/shadow.js 6 200 --check` all 0.
- `node tools/sim/battle.js 100`
- `node tools/sim/endings.js 8 365` 를 끔·`SIM_UNIT_KNOBS='{"on":true}'`·`SIM_UNIT_KNOBS='{"on":true}' SIM_PACE_KNOBS='{"on":true}'`·`SIM_PACE_KNOBS='{"on":true}'` 로 네 번.
- `node tools/fxpreview/check.js`, `node tools/world/check.js`, `python3 tools/world/export_v2.py --check`

## 납품 (`agent/gpt-qa`)
- 도구 `tools/sim/measure/d26-*`, 자료 `docs/agents/reports/data/D26/`, 보고 `docs/agents/reports/gpt-qa.md` 「D26-rank-curve」 절. push 후 queue 줄 `REVIEW`.
- **맨 위 3줄**
  1. P8 구원 중앙이 280–320 안인가, 가장 가까운 L35+ 배율은 무엇인가.
  2. rule 8 직행 판 수(0 이어야 함)와 A 심사 대기·A 체류.
  3. L35 벽(×0.3 → ×5.0)이 레벨 체감에 얼마나 드러나는지, 계단(P8ramp)이 같은 판 길이로 덜 가파른지.
