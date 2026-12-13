# L18 — 시설·스태프·명소·랭크 혜택 설명 숫자와 실제 (GPT 12-09)

L9(장비·지도)·L13(돈 쓰는 행동)·L17(기술·특성) 다음. 남은 덩어리: **길드 시설(의무실·여관·훈련장·대장간 등) 단계별 효과, 스태프(접수원·비서·관리인·의무병·스카우트 등) 효과, 명소(landmark) 효과, 길드 등급(랭크) 혜택·특전(perk)** 의 설명 글 숫자가 실제 적용 값과 같은지. 고치지 않고 대조만.

## 기준판
queue 줄의 기준판.

## 볼 것
- 설명 글: 시설 탭 카드·업그레이드 확인 창, 스태프 카드·교체 창, 지도 명소 풀이(`js/faction.js` ~1700-1960 landmark 글), 등급 오를 때 알림·등급 혜택 표, perk 설명(`js/world.js`, `js/data.js`).
- 실제: `js/game.js`(휴식·회복·정산), `js/contract.js`(보수·게시), `js/stats.js`, `js/scout.js`(스카우트), `js/faction.js` 명소 효과 함수. node 로 효과 있음/없음을 같은 날 돌려 차이를 재거나 함수 직접 호출.
- 판마다 다른지: 기본 / 새 시설 규칙(SIM_UNIT_KNOBS·SIM_PACE_KNOBS) / 스카우팅. 설명이 지금 판의 값을 보여 주는지.
- 390 터치에서 카드·말풍선이 넘치지 않는지.

## 낼 것 (agent/gpt-qa)
`docs/agents/reports/gpt-qa.md` `## L18` (요약) + `docs/agents/reports/data/L18-facility-staff-landmark-numbers.md` (표: 대상 / 설명(file:line) / 실제(file:line·잰 값) / 맞음·틀림·빠짐 / 권장 문장). queue REVIEW, 커밋 `L18: …`, push. 게임 파일 수정 금지.
