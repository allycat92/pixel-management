# A12 — 새 영웅 10명 초상화 + 고유 상징물 (Antigravity 그림)

> **견본만 (주인 12-05: 「안티그래비티쪽에 시안을 요청하듯 발주하고 GPT쪽에서 견본 바탕으로 작업하게 해줘」 — Antigravity 는 효율이 좋지만 사용량 한도가 금방 온다).**
> 이번에 네가 그릴 것은 **견본 초상 3장 `hero_torbi`·`hero_isaac`·`hero_kardin` + 상징물 3칸 46 `frostshield`·50 `battlemonk`·55 `dragonhunter`** 뿐이다. 아래 규격 전체는 그대로 지키되, 견본은 이 묶음 전체의 화풍 기준이 되니 가장 공들여 그린다.
> 납품 NOTES 에는 견본마다 **화풍 메모**(선 굵기·명암 단계·색 수·얼굴/물건 크기·빛, 쓴 방법)를 적는다 — 나머지 초상 7장·상징물 7칸은 GPT-Dots 가 네 견본과 메모를 보고 `G61-hero-portraits-emblems-bulk` 로 그린다.
> 보고는 `## A12 — REVIEW (견본)`. 총괄·주인이 견본을 승인하면 GPT 줄이 열린다.

**주인 (2026-12-05):** 「새 캐릭터나 유닛의 그래픽 에셋 작업을 안티그래비티쪽에 발주해줘」. 전체 목록·순서: `docs/plans/2026-12-05_art_replace_inventory.md` §2·§3 (이 일감은 순서 1).
**A10 다음에 한다.** 이름·칭호·겉모습은 네가 A10 에서 정한 글(`docs/agents/reports/antigravity/a10/hero_pool.md`)을 따른다. A10 에서 이름을 바꿨어도 **파일 이름과 key 는 아래 key 그대로**(코드 키는 안 바뀐다).

## 1. 초상화 10장 — 그림체는 A3 와 같다
`art/STYLE.md` 「초상화」: 16비트 JRPG 도트 초상, 가슴 위, 약간 왼쪽을 향한 3/4, 왼쪽 위 빛, 외곽선 `#1b1420`, 배경 투명(안 되면 `#2a2033`), 1024×1024 로 그려 납품(총괄이 `tools/art/process.py` 로 128×128·32색) 또는 128×128 직접(32색 이내). 글자·테두리 없음.
화풍 맞추기: 지금 영웅 `assets/art/portraits/hero_kai.png`·`hero_grom.png`·`hero_marisol.png` 를 128px·4배로 보고 선 굵기·명암 단계·얼굴 크기를 맞춘다.

| 파일 (`art/inbox/`) | key | 가칭 — 고유 직업 (기본 직업) | 연고 | 지킬 색 (`js/content.js` HEROES look) | 보여야 할 것 |
|---|---|---|---|---|---|
| `hero_torbi.png` | torbi | 토르비 — 얼음 방패 처녀 (전사) | 야를 연맹 | 피부 `#f5d6b8`, 머리 `#e8e4d8` 긴 머리 | 서리 둥근방패, 북방 털옷 |
| `hero_haida.png` | haida | 하이다 — 초원 매사냥꾼 (궁수) | 칸 | 피부 `#c68a5c`, 머리 `#2b1d14` 긴 머리 | 어깨의 매, 매 깃 화살통 |
| `hero_morga.png` | morga | 모르가 — 늪의 산파 마녀 (마법사) | 늪 | 피부 `#b8c8a0`, 머리 `#3b3346` 긴 머리 | 뼈 피리, 약초 |
| `hero_pio.png` | pio | 피오 — 현상금 사냥꾼 (도적) | 자유 도시 | 피부 `#e0ac7e`, 머리 `#8c5a2b` 짧은 머리 | 수배서 묶음, 단검 |
| `hero_isaac.png` | isaac | 이삭 수사 — 전투 수도사 (성직자) | 교단 | 피부 `#c68a5c`, 머리 `#2b1d14` 짧은 머리 | 쇠 염주, 수도복 위 장갑 |
| `hero_belok.png` | belok | 벨로크 — 작살 사냥꾼 (전사) | 붉은 돛 형제단 | 피부 `#8d5a3b`, 머리 `#1b1420` 짧은 머리 | 고래 작살 |
| `hero_esben.png` | esben | 에스벤 — 설원 룬 새김꾼 (마법사) | 북부 | 피부 `#f5d6b8`, 머리 `#c9c2b8` 긴 머리 | 룬 돌판 |
| `hero_ophil.png` | ophil | 오필 — 궁정 연금술사 (성직자) | 왕국 | 피부 `#f2c9a0`, 머리 `#8c2f2f` 짧은 머리 | 연금 가방, 물약 |
| `hero_ivan.png` | ivan | 이반 — 백발 검객 (전사) | 없음 | 피부 `#e0ac7e`, 머리 `#e8e4d8` 긴 머리 | 이 빠진 명검 |
| `hero_kardin.png` | kardin | 카르딘 — 잿빛 용 사냥꾼 (궁수) | 없음 | 피부 `#a8764e`, 머리 `#5c606a` 짧은 머리 | 용뼈 쇠뇌 |

- 옷 색은 `js/classes.js` `HERO_CLASSES` 의 그 영웅 고유 직업(`frostshield`·`falconer`·`bogwitch`·`bountyhunter`·`battlemonk`·`harpooner`·`runecarver`·`alchemist`·`whiteblade`·`dragonhunter`) 줄의 `outfit`·`accent` 를 쓴다 — 게임의 작은 도트와 같은 사람으로 보여야 한다.
- 장비·역할은 `docs/plans/2026-12-05_hero_rework.md` §5.2 표. 지금 영웅 7명·대장 39명과 128px 에서 닮지 않게(특히 토르비↔`captain_frostjarl`, 카르딘↔`captain_dragonslayer`, 이삭↔`captain_pilgrim`, 벨로크↔`captain_pirateking`).

## 2. 고유 상징물 10칸 — `unique_emblems` 7×7 → **7×8(896×1024)**, 칸 46–55
**바탕은 네 A4 납품 `art-inbox` `afdb2a2` 의 `art/inbox/ui/sym/unique128.png`(칸 0–45)** — 아직 게임에 등록 전이니 assets 가 아니라 그 파일에서 시작한다. 0–45 는 한 픽셀도 옮기지 않고 맨 아래 한 줄만 더한다. 그림체·규칙은 A4 그대로(물건 하나, 얼굴·몸 없음, 회화풍, 투명, 48·24px 로 줄여 어두운 원 `#141a21` 위에서 읽힐 것).

| 칸 | key | 무엇 (위 「보여야 할 것」에서 하나) |
|---|---|---|
| 46 | frostshield | 서리 둥근방패 |
| 47 | falconer | 매 머리 + 깃털 |
| 48 | bogwitch | 뼈 피리 |
| 49 | bountyhunter | 못 박힌 수배서 + 단검 |
| 50 | battlemonk | 쇠 염주 감은 주먹 |
| 51 | harpooner | 고래 작살 |
| 52 | runecarver | 룬 돌판 |
| 53 | alchemist | 물약 병 + 불꽃 |
| 54 | whiteblade | 이 빠진 명검 |
| 55 | dragonhunter | 용뼈 쇠뇌 |

A10 에서 장비 이름·모양을 바꿨으면 그 글을 따른다. 기존 칸과 24px 에서 겹치면 안 되는 것은 직접 골라 미리보기에 나란히 놓는다(예: 51 ↔ `pirateking`·`corsair`, 55 ↔ `dragonslayer`·`arbalest` 45).

## 납품 (`art-inbox` 의 `art/inbox/` 만)
- 초상 10장 `art/inbox/hero_<key>.png` + `art/inbox/review/a12_portraits_compare.png`(새 10장 + `hero_kai`·`hero_grom`·`hero_marisol` 을 128px 한 줄, 그 아래 4배 한 줄).
- `art/inbox/ui/sym/unique128.png` 896×1024 + `art/inbox/review/a12_emblems_preview.png`(새 10칸 128/48/24px, 겹치면 안 되는 기존 칸 옆, 파랑·빨강 원 위).
- `art/inbox/NOTES.md` 에 `## A12 - new hero portraits + emblems`(장·칸마다 한 줄) + `## 판정 — A12`. push 하고 `## A12 — REVIEW` 보고 후 다음 줄로. 등록(process.py·manifest·`UNIQUE_EMBLEMS` 키)은 총괄이 한다.
- 그림 한도(429)에 막히면 끝낸 장까지 올리고 NOTES 에 `## 막힘 - A12` 로 남은 장을 적는다 — 총괄이 남은 장을 GPT-Dots 에 대리로 넘길 수 있다.
