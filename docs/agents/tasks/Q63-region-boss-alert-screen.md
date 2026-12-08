# Q63 — 지역 보스 알림 초상 실화면 확인 (GPT QA, 12-08)

G77 12장을 총괄이 등록했다 (`portrait/boss/<영지 id>` — wheat wolfwood silverwood mist oasis frost graveyard verna harpyrock mossruin wyverncliff saltflat).
GPT 가 G77 보고에서 권한 「96px 알림 실화면 확인」을 이 일감으로 한다. **게임 코드(`js/`)는 고치지 않는다.** 그림도 다시 그리지 않는다 — 문제는 목록만.

## 어떻게
- `python3 tools/serve.py` 또는 `sh tools/playtest/build.sh OUT`. 화면 너비 1280 (390 은 덤).
- 지역 보스 출현·토벌 공지는 `js/ui.js` `openDialog` 의 `regionBossKey` 갈래(1225–1233줄)가 초상을 고른다. 12마리 모두를 실제 플레이로 띄우기 어렵다면 상태를 손대도 된다(무엇을 바꿨는지 적는다) — 예: 콘솔에서 그 보스의 공지 기록을 `openDialog` 에 넘기기.

## 볼 것
1. 12마리 각각 출현 공지에 새 초상이 뜨는지 (옛 시트 대기 칸·상징물로 떨어지지 않는지). 토벌 공지도 가능한 만큼.
2. 공지 그림 칸 크기에서 눈·얼굴이 읽히는지 — 특히 그릭스(wheat)·이그라(wyverncliff) 먼 쪽 눈.
3. 재앙 수장 초상(boss_beasts·demons·dead 등)과 나란히 봤을 때 튀는 장이 있는지.
4. 대화 글과 그림이 다른 보스를 가리키는 곳(키 어긋남)이 있는지.

## 냄 (agent/gpt-qa)
`docs/agents/reports/gpt-qa.md` `## Q63`: 12줄 표(키·이름·출현/토벌·통과/문제), 재현 순서, 그림 `docs/agents/reports/shots/Q63/`(각 500 KB 안, 12장 모은 한 장이면 충분). REVIEW, 커밋 `Q63: …`, push.
