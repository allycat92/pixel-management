# D25 — 유닛 개성화 v2 짝 비교 (GPT 데이터 일감)

**주인 (2026-12-05):** 일반 대원 성장률 값 0–120 (0 ×0.5 · 60 = 지금 대원 · 100 = 지금 기준 대장 · 120 ×2.5), 등급 F~S, 대원마다 범용 특성 한두 개. 대장·영웅은 성능에 맞춘 값 보장(굴리지 않음). 「120 대원은 뛰어난 대장·영웅과 비견될까 말까」.
- 시안: `docs/plans/2026-12-05_unit_individuality.md` (§8 이 앞선다).
- 코드는 총괄이 넣었다 (`js/unit_rules.js` v2, 새 판 표시 `s.unitRule = 2`). **게임 코드(`js/`)는 고치지 않는다.** 값은 `SIM_UNIT_KNOBS` 로만 (`curve`·`ref`·`baseK`·`roll`·`grades`·`slot2`·`traits2`·`fx`·`capPerf`·`capMul`).

## 스위치·md5 (`SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum`)
| 판 | 환경 | md5 |
|---|---|---|
| 끔 | (없음) | `9b598612fa3c8be452be96a65c69576d` |
| 옛 자질 v1 | `SIM_UNIT_KNOBS='{"on":true,"v":1}'` | `e20edec3fd6c79683a3df6084127fc88` |
| v2 | `SIM_UNIT_KNOBS='{"on":true}'` | `09c86aa3509c899f0502e528145a2834` |
| 새 규칙 켬 | `SIM_PACE_KNOBS='{"on":true}'` | `27912ba1cd76e39f805b2e2df912446c` |
| v2 + 새 규칙 | 둘 다 | `57518ae7d3b8731fc97c548263b743be` |
게임 브랜치가 그 뒤 움직였으면 STATUS·HANDOFF 의 최신 값을 따른다.

## 팔 (새 규칙 켬 `SIM_PACE_KNOBS='{"on":true}'` 위에서, 전투 시드 1–48, 400일; 굴림 1–48 참고)
| 팔 | `SIM_UNIT_KNOBS` |
|---|---|
| U0 | (없음 — 개성화 없음) |
| U1 | `{"on":true,"v":1}` 옛 자질 |
| U2 | `{"on":true}` v2 기본 |
| U2c | `{"on":true,"slot2":0,"traits2":{...새 12개 0}}` — 성장률만 (특성 효과 분리) |
| U2h | `{"on":true,"roll":{"n":3,"die":40.34,"center":66}}` — 굴림 중심 +6 (평균 배율 약 1.05) |

## 잴 것
1. 대원 대 대장 원시 능력치 비 (Stats.sheet raw hp·atk·def, L20·40·60): 등급별(F~S) 대원 / 같은 싸움 방식 대장(단별). **120 대원이 4단 대장(값 116)과 「비견될까 말까」인지**, S 대원이 대장 평균을 넘는 레벨.
2. 굴린 분포: 등급 비율, 둘째 칸 비율, 특성별 빈도 (모집 수 기준). 지역 쏠림은 아직 없음.
3. 진행: A·S 등급 날, 구원 날 [p10–p90] (목표 약 300일), T3b, 전사·부상.
4. 경제: 고용비 총액·주급·파산 (굴림 포함), D90·D200 금화.
5. 특성 효과 실측: 특성별 전투 기여(같은 레벨·같은 값 대원끼리, 특성 있음/없음) — 좋음 특성이 +5–10% 안인지, 대기만성·조숙이 L40 에서 어느 쪽이 나은지, 교관 훈련 몫.
6. 짝 비교 U2−U0, U2−U1, U2c−U0 (같은 시드 부트스트랩 2000).
7. 권장값: `curve` 의 100·120 점, `grades` 고용비, `slot2`, `fx` 수치 — 바꿀 것만 키로.

## 결정성 문
위 표 다섯 줄이 맞아야 한다. `SIM_SHADOW=1` 도 끔·v2 둘 다. `node tools/sim/endings.js 8 365` 를 v2 로 한 번.

## 납품 (`agent/gpt-qa`)
- 도구 `tools/sim/measure/d25-*`, 보고 `docs/agents/reports/gpt-qa.md` 「D25」 절 (결론 다섯 줄 먼저).
- push 후 queue 줄 `REVIEW`.
