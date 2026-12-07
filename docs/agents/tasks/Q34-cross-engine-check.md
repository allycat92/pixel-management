# Q34 — 섞기 고침 뒤 Node·Chromium 같은 시드 확인 (GPT-QA, 확인만)

Q33 원인(무작위 비교 정렬)을 총괄이 `js/game.js` 의 `shuffle()` 로 고쳤다(`js/data.js` 두 사건, `js/faction.js` 선전포고 순서). 봇 md5 기준값이 **`f1b34f13dc121df3d3eecc79a2931467`** 로 바뀌었다(`SIM_SHADOW=1` 도 같음).

## 할 일 (코드 수정 없음)
- Q32/Q33 과 같은 방식으로 시드 1·2·3 을 Node 와 Chromium 에서 따로 120일 주행. 날마다 직렬화 상태 해시(또는 난수 호출 수)를 비교해 끝까지 같은지 본다. 다르면 첫 차이의 파일:줄.
- 새 md5 를 직접 재현: `SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum`.
- `grep` 으로 `js/` 에 같은 꼴(비교 함수 안의 난수, `Object.keys` 순서에 기대는 난수 등 엔진마다 다를 수 있는 것)이 더 있는지 찾아 목록만 적는다.

## 보고
`gpt-qa.md` Q34 절. `agent/gpt-qa` 에만 push.
