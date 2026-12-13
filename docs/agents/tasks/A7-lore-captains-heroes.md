# A7 — 대장·특별 용병 로어 점검과 인물 설정표 (Antigravity, 글만)

**주인 (2026-12-04):** 「안티그래비티는 이미지 막힌 동안 로어 셔틀이나 시켜.」 그림 생성 한도(429)가 풀리면 **A3(레오폴트) → A4(상징물)를 먼저** 하고, 그동안 이 일을 한다. 그림 없음, 게임 코드 수정 없음.

## 정본 (이것과 어긋나면 게임 글이 틀린 것)
`docs/world_v2/LORE.md`, `docs/world_v2/world_v2.md`, `docs/world_v2/lore/final/*.md` (history·factions·provinces·landmarks·seals·angels·vignettes, `OWNER_NOTES.md` 의 주인 결정), `docs/world_v2/SPOILERS.md`(숨은 진실 — 게임 글에서 미리 드러나면 안 됨). 옛 대륙(세계 1)은 12-02 에 없앴다 — **에르덴만**.

## 대상 (게임 글)
- 대장 39명: `js/content.js` `CAPTAINS` (`name`·`title`·`pitch`·`intro`·`join`·`chapters[].before` 등), 과제 `CAPTAIN_CHALLENGES`, 직업 설명 `js/classes.js` `CAPTAIN_CLASSES`.
- 특별 용병 7명: `js/content.js` `HEROES`, `js/classes.js` `HERO_CLASSES`.
- 새로 들어온 6명(레오폴트·아그네스·콘라트·힐데가르트·이슈린·아르보렌)과 교단 갈림(교단 ↔ 부족 연합 3:3, 교단 ↔ 엘프 3:3 — 먼저 합류한 쪽만 남는다)은 특히 꼼꼼히.

## 할 일
1. **어긋남 찾기** — 사람마다: 옛 대륙 지명·세력·사건이 남아 있나, 정본 지명·세력 이름 표기가 틀렸나, 연표(AR 연도·시대)와 안 맞나, 스포일러가 새나, 같은 사람의 글끼리 모순(나이·출신·과거)인가, 갈림길 맞수끼리 서로를 언급할 때 설정이 맞나. 찾은 곳마다 `파일:줄 · 지금 글 · 정본 근거 · 고칠 글(한국어, 지금 문체·길이 그대로)`.
2. **인물 설정표** — 46명 한 줄씩: 출신 지역·영지(정본 89곳 중), 매인 세력·관계(교단·엘프·부족 연합 등), 정본 사건과의 연결 한 가지, 맞수·인연 대장. 정본에 없는 것은 「제안」 표시.
3. 새 6명에게 비어 있는 것(대사 줄 수, 장 수가 다른 대장보다 적은지)을 세어 보고, 모자라면 **같은 형식으로 초안**(제안 표시)을 쓴다 — 게임에 넣을지는 총괄이 정한다.
- 문체: 한국어, 짧고 또렷하게, 지금 게임 글의 말투(대장마다 다른 말버릇)를 지킨다. 새 고유명사는 최소로, 정본과 같은 결로.

## 납품 (`agent/antigravity`)
- `docs/agents/reports/antigravity/a7/captains_lore.md` (1 어긋남 표 → 2 설정표 → 3 초안), 보고서 `docs/agents/reports/antigravity.md` 「A7」 절에 요약(고칠 곳 수, 가장 심한 5개).
- `js/`·`docs/world_v2/` 는 고치지 않는다(총괄이 반영). push 후 `## A7 — REVIEW`, 다음 줄로.
