# G63 — 일반 단원 초상 20장 전부 (GPT-Dots 그림, A14 견본 바탕)

**주인 (2026-12-05):** 「안티그래비티쪽에 시안을 요청하듯 발주하고 GPT쪽에서 견본 바탕으로 작업하게 해줘」. 목록 `docs/plans/2026-12-05_art_replace_inventory.md`.
**12-05 바뀜:** Antigravity 가 한도(429)로 A14 견본을 못 그렸다. 주인 「나머진 GPT 시키거나 나온만큼만 진행해」 → **견본 4장까지 20장 전부 네가 그린다.** 화풍 기준은 A14 견본 대신 Antigravity 의 A12 영웅 견본 초상(`art-inbox` `0c5e395` `art/inbox/hero_torbi.png`·`hero_isaac.png`·`hero_kardin.png`, NOTES 「A12」 화풍 메모) — 일반 단원은 그보다 한 단계 수수하게. 먼저 4장(`merc_warrior_s_1`·`merc_mage_l_1`·`merc_rogue_s_1`·`merc_cleric_l_1`)을 올려 열쇠 색이 바꿔 칠해지는지 미리보기로 보이고, 같은 push 에 이어서 나머지 16장을 올려도 된다.

## 그릴 것
- 일반 단원 초상 20장 (A14 표: 기본 직업 5 × 머리 길이 2 × 얼굴 2).
- 규격·표·색·파일 이름·납품 자리는 **`docs/agents/tasks/A14-generic-merc-portraits.md` 그대로**(그 문서의 「견본만」 상자는 Antigravity 몫이니 건너뛴다).
- **화풍은 Antigravity 견본을 따른다**: `art-inbox` 의 A14 견본 파일과 `art/inbox/NOTES.md` 「A14」 절의 화풍 메모(선 굵기·명암 단계·색 수·크기·빛). 견본과 네 그림을 한 줄로 놓았을 때 한 사람이 그린 것처럼 보여야 한다. 견본의 얼굴·구도를 베껴 붙이지 말고, 사람·물건마다 새로 그린다.
- 아틀라스 일감이면 견본이 들어간 Antigravity 의 아틀라스 파일 위에 빈 칸만 채운다(이미 있는 칸은 한 픽셀도 옮기지 않는다).

## 납품 (`art-inbox` 의 `art/inbox/` 만)
- A14-generic-merc-portraits.md 의 「납품」 절과 같은 파일 + 미리보기는 `art/inbox/review/g63_preview.png`(견본과 새 그림을 나란히).
- `art/inbox/NOTES.md` 에 `## G63`(장·칸마다 한 줄) + `## 판정 — G63`. push 하고 REVIEW 보고. 등록은 총괄.
