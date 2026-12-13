# G69 — 마리솔 화약 무기로 다시 그리기: 전투 시트 + 초상 (GPT-Dots 그림)

**주인 (2026-12-05):** 마리솔 첫 대사의 「활」과 화약 스킬이 어긋난다는 총괄 질문에 **「당연히 화약무기」**. 게임 글·스킬은 `f4f88aa`·`5c32a95` 에서 권총으로 맞췄다. 그림만 남았다 — 지금 등록본은 전투 시트도 초상도 리커브 활·화살통을 지고 있다.

> **12-05 주인 「모션 그래픽쪽은 일단 버려두고, 아이콘 시뮬레이션 위주로 게임이 완성되고부터」 → 이 일감은 §2 초상만 한다. §1 전투 시트는 게임 완성 뒤까지 보류.**

## 1. 전투 시트 `art/inbox/sheet_hero_marisol.png` (보류)
- 요청서 그대로: `art/requests/phase3/hero_marisol/README.md` 의 「Prompt for GPT」 블록(5c32a95 에서 권총으로 고침). 손에 플린트록 권총 하나, 허리 권총집에 둘째 권총, 허리띠에 화약통·도화선 줄. **활·화살·화살통 없음.**
- 가이드 PNG 의 마네킹은 옛 활 자리 표시다 — 몸·다리·발바닥(y=870)·크기·자리만 따르고 팔·무기는 글의 POSES 대로.
- 화풍 기준 `art/inbox/sheet_captain_blademaster.png`(art-inbox). 1536×1024, 1×4, 오른쪽 보기, 마젠타 `#FF00FF`.
- 지금 등록본 `assets/art/sheets/sheet_hero_marisol.png` 와 얼굴·옷·색은 같게(같은 사람), 무기와 팔 자세만 바뀐다.

## 2. 초상 `art/inbox/hero_marisol.png`
- 지금 `assets/art/portraits/hero_marisol.png` 를 바탕으로 **등의 리커브 활·화살통을 지우고** 그 자리를 코트 깃·어깨로 메운다. 대신 플린트록 권총을 가슴 높이에 쥔 손 또는 어깨띠의 권총 손잡이가 보이게(어느 쪽이든 128px 에서 권총으로 읽혀야 한다).
- 얼굴·모자·머리·옷 색은 한 픽셀도 바꾸지 않는 것이 가장 좋다 — 활이 있던 자리만 고친다. 크기·투명·128px 규격은 지금 파일과 같게.

## 납품 (`art-inbox` 의 `art/inbox/` 만)
- 위 2장 + `art/inbox/review/g69_compare.png`(옛 시트·새 시트를 게임 크기(몸 64px)로 나란히, 옛 초상·새 초상 128px·4배).
- `python3 tools/art/check_delivery.py art/inbox/sheet_hero_marisol.png` RESULT 줄을 NOTES 에.
- `art/inbox/NOTES.md` 에 `## G69`(장마다 바꾼 것 한 줄, CHECK / DEVIATIONS / RISKS AT GAME SIZE) + `## 판정 — G69`. push 하고 REVIEW 보고. 등록은 총괄.
- 달리기(`gait/sheet_hero_marisol_run`)는 모션 멈춤(11-30)이라 이 일감에 넣지 않는다.
