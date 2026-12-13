# L1 — 대장 영입 시험 대사 (Grok 글 일감, 12-08)

주인 12-08: 「대장 영입 이벤트 진행은 과제, 혹은 시험 느낌으로. 클리어 즉시 영입.」 + 「너무 혼자 작업하지 말고 gpt랑 그록에 하청도 좀 줘」.
Grok 의 모션 보류 예외(길드 홀) 밖이지만, **글 일감이라 모션 보류와 무관**하다 — 주인 12-08 지시로 연다. 그림·영상은 만들지 않는다.

## 배경 (스카우팅 판에서 바뀌는 것)
스카우팅 판에서는 대장이 영입 과제를 이루면 길드를 찾아와 **시험**을 낸다 (`docs/plans/2026-12-07_scouting_recruit.md` §6.4.2, 12-08 들어감).
- 시험은 장(chapter)마다 하나. 장의 `before` 가 시험 내용이고, 플레이어는 그 장의 지역(`province`)이나 유형(`type`) 의 **보통 의뢰**를 이겨서 통과한다.
- 마지막 장 시험은 「길드 기준 ★ 이상, 한 명도 잃지 않고」 이겨야 하고, 통과한 그날 합류한다.
- 8일이 지나면 지역·유형 조건이 풀려 아무 의뢰나 센다(넓힘). 마지막 시험의 ★·전원 무사는 안 풀린다.
- 마지막 시험에서 지거나 전사자가 나오면 실패 — 대장은 떠나지 않고 다음 출격을 기다린다.

지금은 통과 때 공통 한 줄을 쓴다: 「「{의뢰}」({지방})에서 돌아온 용병단을 나린이 말없이 훑어보고는 고개를 끄덕였습니다.」 — 30명 모두 같아서 밋밋하다. 이 일감이 대장마다 다른 줄로 바꾼다.

## 대상 — 장이 있는 대장 30명, 장 60개
`js/content.js` `CAPTAINS` 에서 `chapters` 가 있는 대장: windhunter shadowlord spellblade saintknight warlord khan dragonslayer demonhunter bard beastmaster runesmith pilgrim hexer liberator admiral elfwarden siegemaster inquisitorlord pirateking frostjarl archmagus lightbearer shadowqueen titan purifier censer mooncaller rootkeeper crusader arbalest.
각 대장의 `name`·`title`·`pitch`·`intro`·`join`·`chapters[].before/after/title/province/type` 을 읽고 말버릇을 맞춘다.

## 쓸 것 (대장마다)
1. **`trial` — 장마다 한 줄 (60줄)**: 그 장 시험을 통과한 날 대화의 **첫 줄**. 바로 뒤에 그 장의 `after` 가, 그 뒤에 다음 장 `before`(마지막 장이면 `join`)가 이어진다 — 그 흐름에 자연스럽게 붙어야 한다.
   - 플레이어는 **실제로 보통 의뢰를 하나 이기고 돌아온 것**이다. 「출격 없이」·「물자를 보내」 같은 말은 쓰지 않는다.
   - 꼴: `["말하는 사람", "글"]` (대장 대사) 또는 `[null, "글"]` (서술, 「…했습니다」체). 서술이면 대장 이름을 넣는다.
   - 자리표 둘을 써도 된다(쓰지 않아도 됨): `{의뢰}` = 이긴 의뢰 제목, `{지방}` = 그 의뢰의 지방 이름. 넓힘 뒤에는 장의 지역과 다른 곳일 수 있으니 「늑대 숲에서」처럼 지역을 못 박지 말고 `{지방}` 을 쓴다. **자리표 바로 뒤에 조사(이/가·을/를·은/는)를 붙이지 않는다** — `「{의뢰}」에서`, `{지방} 쪽에서` 처럼 받침과 무관한 말만.
   - 마지막 장 줄은 「합격」의 무게가 있게 — 다음에 `after` 와 `join` 이 온다.
2. **`relax` — 한 줄**: 8일째 넓힘 알림 로그에 들어갈 대장 대사 조각. 게임은 「{이름}: {relax} — 시험 「{장 제목}」이 넓어졌습니다 (이제 어느 의뢰든 …)」로 쓴다. 예: 「어디서 싸우든 좋아, 실력만 보여 줘」. 40자 안.
3. **`fail` — 한 줄**: 마지막 시험 실패 로그의 대장 대사 조각. 「{이름}: {fail}」. 실망은 하되 떠나지 않는다는 결(다시 기회를 준다). 40자 안.

## 지킬 것
- 정본: `docs/world_v2/LORE.md`, `docs/world_v2/lore/final/*.md` (`OWNER_NOTES.md` 의 주인 결정 포함). **`docs/world_v2/SPOILERS.md` 의 숨은 진실은 미리 드러내지 않는다.** 새 고유명사는 만들지 않는다.
- 한국어, 짧고 또렷하게. `trial` 한 줄 70자 안. 대장마다 이미 쓰는 말투(반말·존댓말·「…지」 등)를 그대로.
- 갈림길 맞수(교단 ↔ 부족 연합 · 교단 ↔ 엘프)끼리 서로 이름을 부르지 않는다(누가 먼저 합류할지 모름).
- 보상·규칙을 약속하는 말(「금화를 주지」, 「다음엔 쉽게 해 주지」)은 쓰지 않는다 — 규칙은 화면 카드가 말한다.

## 냄 (agent/grok 에만)
- `docs/agents/reports/data/L1-trial-lines.json`:
  ```json
  { "windhunter": { "trial": [["나린", "…"], [null, "…"]], "relax": "…", "fail": "…" }, "...": {} }
  ```
  `trial` 길이 = 그 대장의 장 수. 30명 모두.
- `docs/agents/reports/grok.md` 에 `## L1` 절: 다 썼는지(30명·60줄), 맞춘 말투 원칙 몇 줄, 정본과 부딪칠 수 있어 망설인 줄 목록, 그리고 **읽어 보니 시험 내용으로 어색한 장 `before`** 가 있으면 목록만(고쳐 쓰지는 않음 — 총괄이 정함).
- 자기 줄 상태 REVIEW, 커밋 `L1: …`, `git push origin agent/grok`. 게임 브랜치·art-inbox·`js/` 는 건드리지 않는다 — 넣는 것은 총괄이 한다(`chapters[i].trialLine`, 대장 `trialRelax`·`trialFail`).

## 총괄 확인
JSON 형식·길이·자리표 조사 검사 → 글 검토 → 게임에 넣음(md5 여섯 그대로, 글만) → 시험판에서 대화 확인.
