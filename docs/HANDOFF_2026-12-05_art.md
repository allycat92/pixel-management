# 인계 — 그림 발주·코드 그림 갈아 끼우기 (2026-12-05, 주인 「잠깐 이제 중지하고 인계문서만 남겨줘」로 멈춤)

## 주인 지시 (12-05)
- 「새 캐릭터나 유닛의 그래픽 에셋 작업을 안티그래비티쪽에 발주해줘」
- 「코드 그래픽으로 되어있는 부분들도 솔직히 어색하게 느껴져서, 안티그래비티나 GPT쪽에 부탁해서 어느정도 분위기에 맞게 싹 갈자」 → 순서 카드에서 「초상·이벤트부터」(전투 시트는 그 뒤 GPT).
- 「안티그래비티는 작업효율이 좋지만 사용량 한도가 금방 오니까」 「안티그래비티쪽에 시안을 요청하듯 발주하고 GPT쪽에서 견본 바탕으로 작업하게 해줘」 → **묶음마다 Antigravity 견본 몇 장 + 화풍 메모(A 일감) → 총괄 검수 → GPT 가 나머지(G 일감)**.
- 「중간에 막혔대. 나머진 GPT 시키거나 나온만큼만 진행해」 → Antigravity 429 때 남은 견본도 GPT 로.
- 목록·순서 문서: `docs/plans/2026-12-05_art_replace_inventory.md` (코드 그림 K1–K9, 묶음 1–7).

## 끝난 것 (게임 브랜치에 등록됨)
| 커밋 | 들어간 것 | 납품 |
|---|---|---|
| `2df76f1` | 새 영웅 초상 10(`portrait/hero/<key>`), `unique_emblems` 7×8 + `UNIQUE_EMBLEMS` 40–55 키(새 대장 6·새 영웅 10), 레오폴트 v2 초상 | A3 FIX·A4 `afdb2a2`, A12 견본 `0c5e395`, G61 `b3373c6` |
| `919d50c` | `enemy_emblems_erden` 7×8: 23–27 속삭임 영웅, 28–34 지역 보스 새 7, 35–54 사천왕 간부. 간부는 이름이 아니라 `kingUnit` 의 `kingCal`·`king` 으로 찾음(`js/muster.js`, `js/battle_symbols.js` KING_EMBLEM_*) | A13 견본 `0c5e395`, G62 `d25fe20` |
| `48a0a90` | 일반 단원 초상 20(`portrait/merc/<직업>_<s\|l>_<1\|2>`) + `Sprites.mercArt` 바꿔 칠하기(열쇠 색 → look 머리·피부·직업/전직/제복 색), `UI.h` mercFace — 단원 카드·모집소·승급·파견·외부단 대장 얼굴. 그림 전·대장·영웅은 예전대로 | G63 `37f72e9` |
| `8bdb874` | 재앙 수장 초상 6(`portrait/boss/` dead·blight·deep·scourge_sand·scourge_giant·scourge_star), 대두 이벤트 3(`event/rise_` dead·blight·deep) | A15 `boss_dead` `0c5e395`, G64 `2579cdd` |

검사: 매 등록 뒤 봇 md5 끔 `c2d43f76…` 그대로(간부 상징물 뒤 켬 `SIM_PACE_KNOBS='{"on":true}'` `a1afdbb7…` 그대로), `tools/sim/endings.js` 통과. 단원 얼굴은 headless 로 45개 그려 확인(오류 0).

## 남은 것 (멈춘 자리)
- **전투 그림 묶음(`95ad01d`)** — 대기열에 올려 둠, 아직 아무도 시작 안 함:
  - `A16-battle-sheet-samples` READY: Antigravity 견본 3장(토르비 1×4 · 잿빛 늑대왕 2×2 · 망자왕 할바르) + 화풍 메모. 다시 시작하려면 주인이 Antigravity 에 「계속」. 멈춰 두려면 그 줄을 보류로.
  - `G65` 보스 18 · `G66` 새 영웅 9 + 새 대장 6 · `G67` 일반 적 29 — 「보류 — A16 견본 승인 뒤 READY」.
  - 꾸러미는 새로 만들지 않았다: 같은 무기·덩치의 기존 `art/requests/phase3/<id>/` 를 자로 쓰게 했다. 등록하려면 `tools/art/requests.js`(phase3.json 항목)·`tools/art/sheets.py`/`register_sheet.py` 쪽 항목을 더해야 한다.
- **이름 맞추기**: 지역 보스 28–34 상징물 키는 지금 게임의 가칭 이름(`잿빛 늑대왕` 등). A11 이름(그레이모 등)을 ENEMIES 에 반영할 때 `ENEMY_EMBLEMS_ERDEN` 의 그 7칸도 같이 바꿀 것. 간부(KINGS)는 자리 기준이라 이름 바뀌어도 그대로.
- **보지 못한 것**: 게임 화면에서 영웅 초상·보스 큰 그림·대두 소식을 실제 판으로 띄워 본 확인은 안 했다(manifest·파일·코드 경로만 확인). GPT QA 화면 확인 일감으로 내면 좋다.
- **주인 의견 자리**: 썩은 뿌리·별의 그림자 초상은 얼굴이 거의 없는 덩어리 — 다시 그릴지 주인 답 없음.
- **나머지 묶음(아직 발주 안 함)**: 깃발·작은 표시(K6·K7 → `ui_icons` 칸 추가). 길드 홀 걷는 단원(K5)·스킬 효과(K9)는 모션 멈춤(11-30)이라 보류.
- 그림 한도: Antigravity 는 12-05 12:47 KST 에 429(약 5시간 뒤 리셋이라 함). GPT 쪽은 막힘 없었음.
