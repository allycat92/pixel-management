# D28 — 대장 영입 시험 독립 재측정 (GPT 데이터 일감, 12-08)

주인 12-08: 「대장 영입 이벤트 진행은 과제, 혹은 시험 느낌으로. 클리어 즉시 영입.」 → 총괄이 §6.4.2 대장 영입 시험을 넣고 48판 짝을 쟀다. 이 일감은 **같은 수가 나오는지 따로 세는 것**이다.
**시작 조건**: 게임 브랜치에 「대장 영입 시험」 합침 커밋과 계획 §11 「대장 영입 시험 구현됨 (12-08)」 줄이 있을 때(총괄이 이 줄을 READY 로 바꾼다). **게임 코드(`js/`)는 고치지 않는다.** 손잡이는 `SIM_SCOUT_KNOBS` 로만.

## 읽을 것
- `docs/plans/2026-12-07_scouting_recruit.md` §6.4.2 (시험 규칙), §12·§13 (선), §11 의 12-08 줄 (총괄 수·명령·지문).
- 도구: `tools/sim/bot.js`, `tools/sim/measure/s1-p2.py`, `tools/sim/measure/g1-ledger.cjs`. 그대로 써도 되고, 세는 부분은 따로 짜도 된다(독립 확인이 목적).

## 관문 먼저
- md5 여섯 (`SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum`): 끔 `c2d43f76…` · 개성화 `343e3c10…` · 굴림 `54ed40ed…` · 둘 다 `22c8c681…` · 전투 끔 `79555ddd…` · 전투 rule 8 `a113fa70…` (전체 값 `docs/agents/README.md`·§11).
- 스카우트 판 지문: `SIM_SCOUT_BOT=base SIM_SCOUT_KNOBS='{"on":true}' SIM_UNIT_KNOBS='{"on":true}' SIM_PACE_KNOBS='{"on":true}' SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum` → §11 에 적힌 새 값(총괄 측정 `39449381…`)과 같아야 한다. 다르면 거기서 멈추고 보고.

## 잴 것 (전투, 시드 1–48, 400일, 팔은 §11 그대로: (a) 끔 · fill · fillr · base · rich, 진단 팔 story(`capEvent.mode` 'story')·prio0(`SIM_CAPTRIAL_PRIO=0`))
1. §13 새 선: 방문 → 합류 날 (중앙·p90, 대장 단계별), 같은 날 합류 비율, 넓힘으로 센 승리 몫, 막힌 시험(400일까지 못 끝낸) 몫, 마지막 시험 실패 횟수 분포, prio0 팔 중앙.
2. 돈: D60 잔고 짝 (base·fill·fillr 대 (a), 부트스트랩 2000), D61–120 수입, D120 대장 합류 수.
3. 판 길이: 4단·5단 다 찬 날. 구원 날은 기록 칸만 — 총괄 수와 달라도 따로 파지 않는다 (주인 12-08: 구원 시점은 억지로 잡지 않음).
4. **총괄 수와 다르면** 그 선만 따로 표 — 시드·명령·두 값.

## 냄 (agent/gpt-qa)
`docs/agents/reports/gpt-qa.md` `## D28`: 관문 결과, 위 표(총괄 값 옆에), 다른 선, 정확한 명령(환경 변수·시드). 측정 스크립트를 새로 짰으면 `tools/sim/measure/d28_*.py` 로. REVIEW, 커밋 `D28: …`, push.
