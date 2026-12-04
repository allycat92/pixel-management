# Q57 — UI 리뉴얼 초안 검수 (GPT, A5 가 올라온 뒤)

**주인 (2026-12-04):** UI 리뉴얼은 Antigravity 가 초안을 만들고, 총괄과 GPT 가 **한 번씩** 검수해 가장 타당한 방향으로 다듬는다. 계획서 `docs/plans/2026-12-04_ui_renewal.md`.

- 대상: `agent/antigravity` 의 `A5-ui-renewal-draft` 커밋(이 줄이 READY 가 될 때 해시를 적는다)과 `docs/agents/reports/antigravity.md` 「A5」 절·`reports/antigravity/a5/`.
- **총괄 검수(M7)를 보기 전에** 따로 한다 — 서로 끌려가지 않게. `docs/agents/reports/claude-ui-review.md` 가 있어도 끝날 때까지 열지 않는다.
- 기준과 보고 형식: 계획서 §3 그대로. 직접 돌려 본다 — 그 커밋을 받아 `python3 tools/serve.py`, 같은 저장으로 옛 화면(게임 브랜치)과 나란히. 스크린샷으로 근거를 남긴다.
- 특히 볼 것: 정보 보존(옛 화면의 숫자·경고가 사라졌나), 자주 하는 일의 클릭 수(의뢰 받기·출격·고용·장비·다음 날 — 옛/새 표), 콘솔 오류, 옛 저장 불러오기, 결정성 문(md5 등 계획서 §3-6).

## 보고
`gpt-qa.md` 「Q57-ui-renewal-review」 절(한 줄 판정 + 항목 표 + 꼭 고칠 것 5줄 이하), 스크린샷 `docs/agents/reports/data/Q57/`. 게임 코드 수정 없음.
