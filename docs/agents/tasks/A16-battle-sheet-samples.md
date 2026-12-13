# A16 — 전투 그림 견본 3장 (Antigravity 그림 → **GPT 로 넘김**)

> **⏸ 보류 (주인 2026-12-05): 「모션 그래픽쪽은 일단 버려두고, 아이콘 시뮬레이션 위주로 게임이 완성되고부터 나머지를 건드려도 건드리는걸로」.** 게임 완성 뒤 다시 연다.

> **12-05 주인: 「A16은 그냥 GPT로 넘겨서 진행해줘」.** 이 견본 3장은 GPT 가 `G65-boss-battle-sheets` 의 1차로 그린다. 규격·납품·NOTES 절 이름은 아래 그대로(「A16」), 납품 메모 맨 위에 「GPT 가 그림」. 화풍 메모는 GPT 자신이 G65 2차·G66·G67 에서 따를 기준이 된다. 견본 통과 전에는 G65 2차·G66·G67 을 시작하지 않는다.

**주인 (2026-12-05):** 코드 그림 갈아 끼우기 순서 「초상·이벤트부터」 → 끝났고, 다음이 전투 그림. 나눔은 「안티그래비티쪽에 시안을 요청하듯 발주하고 GPT쪽에서 견본 바탕으로 작업」. 목록 `docs/plans/2026-12-05_art_replace_inventory.md` K2–K4 (묶음 5·6).
지금 전투에서 이 셋은 16px 코드 도트(보스)나 직업 공용 시트(영웅)로 나온다. **견본 3장**을 그려 이 묶음 전체(보스 20·영웅/대장 16·일반 적 약 30)의 기준을 세운다. 나머지는 GPT 가 G65–G67 로 그린다.

## 규격 — 예전 전투 시트와 똑같이
- 규칙: `art/STYLE.md` 「전투 캐릭터」 + `art/requests/gpt_handoff_notes.md` 「Rules changed」 전부(HD 도트, 4등신, 오른쪽 보는 정면 3/4, 왼쪽 위 빛, 평평한 마젠타 `#FF00FF` 바탕, 자세 넷 = 대기·공격 준비·공격 타격·피격, 효과·바닥·글자 없음, 약 40색, 마젠타와 거리 ≥ 170).
- 화풍 기준(앵커): `art-inbox` 의 `art/inbox/sheet_captain_blademaster.png`, 그리고 같은 종류의 등록된 시트(`assets/art/sheets/`).
- 꾸러미는 새로 만들지 않았다 — **같은 무기·같은 덩치의 기존 꾸러미를 자·배치로 쓴다**(`art/requests/phase3/<id>/guide_strip.png` 또는 `guide_layout.png`·`guide_scale.png`, README 의 FORMAT 블록). 디자인은 아래 「모습 기준」 그림에서 가져온다.
- 납품 전 `python3 tools/art/check_delivery.py <png>` 를 돌려 RESULT 줄을 NOTES 에 그대로.

| 파일 (`art/inbox/`) | 누구 | 형식 / 자·배치로 쓸 꾸러미 | 모습 기준 | 메모 |
|---|---|---|---|---|
| `sheet_hero_torbi.png` | 토르비 — 얼음 방패 처녀 (영웅, 전사) | 1×4 사람, `phase3/captain_ironwall` (검·방패, 무거운 피격) | `assets/art/portraits/hero_torbi.png` | 서리 테두리 둥근방패 + 한손 도끼 또는 검(초상·A10 글에서), 북방 털옷, 긴 땋은 백금발 |
| `sheet_monster_잿빛 늑대왕.png` | 잿빛 늑대왕 (지역 보스, beast) | 2×2 큰 괴물, `phase3/monster_wolf` 의 배치 + `phase3/monster_frost-troll` 의 큰 몸 크기(칸 112) | `enemy_emblems_erden` 칸 28(늑대 머리), `js/content.js` ENEMIES 색 `M #6a6f78 · D #3c4048 · E #d6455d` | 들늑대(`sheet_monster_들늑대`)보다 한눈에 1.4배 큰 우두머리, 갈기·흉터, 붉은 눈 |
| `sheet_monster_망자왕 할바르.png` | 망자왕 할바르 (재앙 수장) | 1×4 사람형 큰 보스, `phase3/monster_skeleton` 배치, 몸은 사람의 약 1.3배 | `assets/art/portraits/boss_dead.png` | 얼음 왕관·서리 갑옷·푸른 눈 `#7ef0ff` 은 2px 넘게(스팟 색), 무기는 얼음 대검 하나 |

## 납품 (`art-inbox` 의 `art/inbox/` 만)
- 위 3장(1536×1024) + `art/inbox/review/a16_compare.png`(세 시트를 게임 크기(몸 64px·큰 괴물 72–92px)로 줄여 `sheet_captain_blademaster`·`sheet_monster_들늑대`·`sheet_monster_해골 병사` 옆에).
- `art/inbox/NOTES.md` 에 `## A16 - battle sheet samples` — 장마다 CHECK / DEVIATIONS / RISKS AT GAME SIZE, 그리고 **화풍 메모**(선·외곽선·명암 단계·색 수·림 라이트·덩치 비율, 쓴 방법) — GPT 가 G65–G67 에서 이것을 따른다. `## 판정 — A16`. push 하고 `## A16 — REVIEW (견본)`.
- 429 로 막히면 끝낸 장까지 올리고 `## 막힘 - A16` — 남은 견본은 GPT 가 대신한다(주인 지시).
