# A15 — 재앙 수장 초상 6 + 재앙 대두 이벤트 그림 3 (Antigravity 그림)

> **견본만 (주인 12-05: 「안티그래비티쪽에 시안을 요청하듯 발주하고 GPT쪽에서 견본 바탕으로 작업하게 해줘」 — Antigravity 는 효율이 좋지만 사용량 한도가 금방 온다).**
> 이번에 네가 그릴 것은 **견본 3장 — 초상 `boss_dead`·`boss_scourge_giant` + 이벤트 `event_rise_dead`** 뿐이다. 아래 규격 전체는 그대로 지키되, 견본은 이 묶음 전체의 화풍 기준이 되니 가장 공들여 그린다.
> 납품 NOTES 에는 견본마다 **화풍 메모**(선 굵기·명암 단계·색 수·얼굴/물건 크기·빛, 쓴 방법)를 적는다 — 나머지 초상 4장·이벤트 2장은 GPT-Dots 가 네 견본과 메모를 보고 `G64-calamity-portraits-events-bulk` 로 그린다.
> 보고는 `## A15 — REVIEW (견본)`. 총괄·주인이 견본을 승인하면 GPT 줄이 열린다.

**주인 (2026-12-05):** 코드 그림 갈아 끼우기 → 「초상·이벤트부터」. 목록 `docs/plans/2026-12-05_art_replace_inventory.md` K3·K8 (묶음 4). **A14 다음.**

지금 재앙 수장 초상은 `boss_beasts`(고룡 이그니스)·`boss_demons`(마왕 베르녹스) 둘뿐이고, 나머지는 보스 의뢰 큰 그림·재앙 대두 소식·엔딩 보고에서 16px 코드 괴물을 크게 늘려 보여 준다(`ui.js:819,962–997`, `ui-tabs.js:822`). 대두 이벤트 그림도 beasts·demons 둘뿐(`faction.js:437`).

## 1. 초상 6장 — `art/inbox/boss_<key>.png`
그림체·크기·구도는 기존 `assets/art/portraits/boss_beasts.png`·`boss_demons.png` 를 그대로 따른다(16비트 JRPG 도트, 1024 로 그려 납품 → 128 로 줄임, 투명). 둘과 한 줄로 놓아 같은 손으로 보여야 한다.

| 파일 | key | 수장 | 지금 게임 색 (`js/worlds/v2.js` addEnemies pal) |
|---|---|---|---|
| `boss_dead.png` | dead | 망자왕 할바르 | M `#3a4a5a` · D `#1e2a36` · A `#a7e8f4` · 눈 `#7ef0ff` |
| `boss_blight.png` | blight | 썩은 뿌리 모르그라스 | M `#3a4a14` · D `#22300a` · L `#6a7a2a` · A `#4a3218` · 눈 `#b5d43a` |
| `boss_deep.png` | deep | 가라앉은 왕 탈라쿤 | M `#1e5a6a` · D `#0e3a4a` · A `#3fd0c0` · 눈 `#f2c94c` |
| `boss_scourge_sand.png` | scourge_sand | 천 개의 침 여왕 사하르 | M `#8a6210` · D `#5a3e08` · L `#d9a441` · 눈 `#d6455d` |
| `boss_scourge_giant.png` | scourge_giant | 거인왕 고르무드 | M `#4f84ac` · D `#2f5a7c` · L `#a8d0ec` · A `#d9a441` |
| `boss_scourge_star.png` | scourge_star | 이름 없는 별의 그림자 | v2.js 의 그 줄 |

- 모습·설정은 정본: `docs/world_v2/lore/final/factions.md`·`seals.md`·`angels.md`, 숨은 진실 경계 `docs/world_v2/lore/SPOILERS.md` (초상에 숨은 진실을 드러내는 상징을 넣지 않는다). 네가 A8 에서 쓴 수장 한마디와 맞춘다.
- 이미 등록된 상징물(`enemy_emblems_erden`)과 같은 색·같은 핵심 모양.

## 2. 대두 이벤트 그림 3장 — `art/inbox/event_rise_<key>.png`
`art/STYLE.md` 「이벤트 그림」: 1536×864 로 그려 납품 → 480×270, 영화 같은 먼 구도, 배경 꽉 채움, 48색 안. 기존 `assets/art/events/event_rise_beasts.png`·`event_rise_demons.png` 와 같은 손으로.

| 파일 | 장면 |
|---|---|
| `event_rise_dead.png` | 망자왕 할바르의 봉인이 깨지고 망자 군단이 일어나는 순간 |
| `event_rise_blight.png` | 썩은 뿌리 모르그라스가 숲을 덮는 순간 |
| `event_rise_deep.png` | 가라앉은 왕 탈라쿤이 바다에서 떠오르는 순간 |

(세 재해 — 사하르·고르무드·별의 그림자 — 는 대두 소식에 그림을 쓰지 않는 규칙이라 이번엔 없다.)

## 납품 (`art-inbox` 의 `art/inbox/` 만)
- 초상 6 + 이벤트 3 + `art/inbox/review/a15_compare.png`(새 초상 6 + 기존 2 를 128px 한 줄·4배 한 줄, 이벤트 5장을 480×270 으로 한 판).
- `art/inbox/NOTES.md` 에 `## A15 - calamity portraits + rise events` + `## 판정 — A15`. push 하고 `## A15 — REVIEW` 후 멈춘다. 등록은 총괄.
- 429 로 막히면 끝낸 장까지 올리고 `## 막힘 - A15`.
