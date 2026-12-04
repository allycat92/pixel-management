# D19 — 일반 대원 자질(E~S)·특성 켬 측정 + endings 켬 clans-gate 실패 (GPT 데이터 일감)

이 일감을 올린 커밋 기준(시안은 총괄, GPT 는 데이터만 — `GPT_QA_STANDING.md` DATA).
- **봇 md5 기준 `d17b75c54b9e48c1cda3d16283efac56`** (plain·`SIM_SHADOW=1` 같음, 자질 규칙 끔). 켬(`SIM_UNIT_KNOBS='{"on":true}'`) md5 는 `ff4775e6171cbedb77d250ec3e13ce1d` (기록용).
- 무엇이 들어갔나: plan `docs/plans/2026-12-03_unit_grades_and_branch_recruit.md` §9 (P1 엔진, `js/unit_rules.js`, 꺼 둠). 손잡이는 `SIM_UNIT_KNOBS` JSON 으로 — 예 `{"on":true,"traitCost":{"bad":0.8}}`, `{"on":true,"traitGroup":{"lazy":"trade"}}`. 게임 코드는 고치지 않는다.
- 판 수·블록은 D16 과 같은 습관: 전투 모드가 본 판정, 굴림은 참고. 48판 한 묶음이 아니라 **240판 모은 짝 부트스트랩 신뢰구간**(2000)으로 판정한다(D15 검토).

## 할 일

### A. 켬 대 끔 — 경제·진행·꼬리 (전투 ≥ 240판: 1001·2001·3001·4001·5001 시작 48판 다섯 묶음, 굴림 240판 참고)
1. D90 금고 중앙(주 지표)·D120·종료일 중앙, **아래 꼬리**(패배 엔딩 수, 200일 넘는 판 수 피셔 단측 p, D90 하위 10%, D60/90/120 금고 500 미만 판 수).
2. 고용: 판당 고용 수, 고용비 합·주급 합(일반 대원만), 실제 굴린 자질 분포(E~S 비율이 5/20/40/25/8/2% 에 맞나)·특성 분포(55/25/12/8).
3. 전력: L10·L20 시점 일반 대원 능력 합(자질별), 전투 승률, 첫 전직·L20 도달일. 대장 영입 수 단별(목표 1단 20+ / 2단 8–20 / 3단 3–10 / 4단 0–3)이 켬에서 바뀌는지.

### B. 특성 고용비 균형 (plan §9 「아직 안 함」)
1. 특성별 **금화당 가치**: (주급+고용비) 대비 L20 능력·전투 기여(처치·생존), 「금화당 B 이상 수」 같은 열.
2. 후보를 한 축씩: 성실 고용비 ×1.15 / ×1.3 (지금 ×1, 상위 호환 의심), 게으름 ×0.8 (지금 ×0.6), 나쁜 무리 ×0.8. 받을 값을 숫자로.
3. 자질 고용비(E .7 · D .85 · C 1 · B 1.3 · A 1.8 · S 2.5)가 자질 배율값을 넘거나 모자라는지 — 같은 열로.

### C. endings 켬 실패 원인 (`SIM_UNIT_KNOBS='{"on":true}' node tools/sim/endings.js 8 365`)
- 지금 한 줄 실패: `clans-gate` 「beasts rose from the clans side」(끔은 통과). 켬에서 판 흐름이 바뀌어 그 시나리오 시작 때 이미 다른 재앙이 떠 있는 것으로 보인다(총괄 추정). 시드·날짜·그때 `s` 의 재앙 상태를 적고, **시나리오 쪽 전제 문제인지 게임 규칙 문제인지** 판단 근거만. 고치지 않는다.

### D. 결정용 표와 결정성 문
- 맨 위 표: 자질 규칙 「켜도 됨 / 조정(값) / 끔 유지」, 특성 고용비 받을 값, 그 까닭(숫자).
- 결정성 문: `node tools/sim/battle.js 100`, 봇 md5(plain·`SIM_SHADOW=1`) = 위 기준, `node tools/sim/shadow.js 6 200 --check` (끔·켬 둘 다 「all 0」), `node tools/fxpreview/check.js`, `node tools/world/check.js`, `python3 tools/world/export_v2.py --check`, `node tools/sim/endings.js 8 365` (끔 통과).

## 보고
`gpt-qa.md` 「D19-unit-aptitude-traits-on」 절: 맨 위 결정표, §A·§B·§C 표, 명령 전부와 결정성 문 결과. 새 스크립트는 `tools/sim/measure/d19-*` 에(게임 코드 수정 없음).
