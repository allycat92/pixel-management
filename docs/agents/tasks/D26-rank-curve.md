# D26 — 중후반 레벨 속도 (paceRule 6) 재측정 (GPT 데이터 일감)

**주인 (2026-12-05):** 「C~B, B~A 에 한참 정체, A 를 건너뛰고 S」 → 「그냥 레벨이 그만큼 빨리 올라야 한다고.」
- 시안·총괄 측정: `docs/plans/2026-12-05_rank_stall.md`. 새 판 `s.paceRule = 6`: `LEVEL_TUNING.rankCurve.expMul` = L10–19 ×0.5, L20–34 ×0.4, L35+ ×1.4 (다음 레벨 경험치 배율). 심사·명성·기대 레벨은 그대로.
- 도구: `tools/sim/measure/r1-rankstall.cjs` (판별 명성 문턱일·실제 등급일·10일 스냅숏), 봇 `SIM_MASTER_WEEKS=1`(최상급 승급 금고를 사람처럼, 기본 2).

## THIS ROUND
1. md5 먼저: 끔 `9b598612…`, rule 5 `24758acf…`(`SIM_PACE_KNOBS='{"on":true,"rule":5}'`), 새 기본 rule 6 `e9c7b5fe…`.
2. 짝: rule 5 / rule 6 — 전투 48판 400일 + 굴림 48판 400일, `SIM_MASTER_WEEKS` 1 과 2 둘 다.
3. 잴 것: 명성 문턱일과 실제 등급일의 차이(B·A·S, p10–p90), A 체류 일수, 주력 평균 레벨(100·150·200일), **구원 날(목표 약 300일)**, 파산, 결전 시도.
4. 후보 훑기 (`SIM_LEVEL_KNOBS='{"rankCurve":{"expMul":[[10,a],[20,b],[35,c]]}}'`): a 0.5/0.6, b 0.4/0.5, c 1.2/1.4/1.8. 목표 띠: A 심사 대기 중앙 ≤ 14일, A 체류 ≥ 21일, 구원 중앙 rule 5 이상.
5. 게임 코드 수정 없음.

## 납품 (`agent/gpt-qa`)
- 도구 `tools/sim/measure/d26-*`, 보고 `docs/agents/reports/gpt-qa.md` 「D26」 절(결론 먼저). push 후 queue 줄 `REVIEW`.
