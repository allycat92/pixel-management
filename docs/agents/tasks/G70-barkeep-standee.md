# G70 — 주점 주인 전신 도트 1장 `sheet/npc/barkeep` (GPT-Dots 그림)

**주인 (2026-12-05):** 「상반신 포트레잇 말고 기존의 전신 도트 이미지 느낌을 좀 살려서」 코드 그래픽을 그림으로 — 결정 (가): 작은 칸·목록·길드 홀은 전신 도트.
계획 `docs/plans/2026-12-05_code_graphics_to_assets.md` CG4 · S2. 지금 길드 홀 카운터 뒤 주점 주인은 **궁수 코드 도트**(초록 옷)라 궁수 단원과 똑같아 주점 주인으로 안 읽힌다.

> **⏸ 모션 그래픽 보류(주인 12-05) — 이 일감은 정지 그림 한 자세만.** 대기 자세 하나. 공격 준비·타격·피격·걷기·달리기 칸은 그리지 않는다(숨쉬기는 코드가 만든다).

## 그릴 것 — 1장

| 파일 (`art/inbox/`) | 누구 | 모습 |
|---|---|---|
| `sheet_npc_barkeep.png` | 길드 홀 주점 주인 (NPC, 이름 없음) | 40대의 다부지고 사람 좋은 주점 주인. 짧은 갈색 머리(`#8a5a2b` 근처), 따뜻한 살색(`#e0ac7e` 근처), 소매 걷은 리넨 셔츠, 그 위에 길고 어두운 갈색 **가죽 앞치마**, 한쪽 어깨에 행주, 한 손에 백랍 맥주잔. 편하게 서 있는 자세(싸움 자세 아님, 무기 없음). **초록 옷·활 금지**(궁수와 헷갈리지 않게) |

- 게임은 카운터 뒤에 세워 다리를 가리지만 **몸 전체를 그린다**(발바닥까지 — 칸 맞추기가 발 기준이다).

## 규격 (`art/requests/standee.json` 의 `sheet/npc/barkeep` — `node tools/art/requests.js --standee`)
- **1024×1024 한 장, 사람 하나, 대기 자세 하나.** 오른쪽을 보는 정면 3/4. 발바닥 맨 아래 픽셀 **y=870**, 머리 하나 약 110px, 정수리~발바닥 약 400px, 가장자리에서 32px 이상 띄움.
- 배경 **평평한 `#FF00FF`**(그라데이션·바닥·그림자·소품·글자·몸 밖 효과 없음). 그림 색은 `#FF00FF` 에서 RGB 거리 40 이상.
- 화풍: `art/STYLE.md` 「전투 캐릭터」 HD 도트 — 4등신, 왼쪽 위 빛, 색조 이동 명암, 선택적 외곽선(검정 아님), 약 32–40색, 흐림 없는 픽셀 덩어리.
- **화풍 기준(같은 손으로 보여야 함):** 원본 `art/inbox/sheet_captain_blademaster.png`(앵커 바렌, 1번 자세) · 게임 크기 `assets/art/sheets/sheet_captain_blademaster.png`(96칸 대기 칸). 사람 크기도 바렌과 같게 — 코드가 모든 시트를 같은 배율 0.1654 로 줄인다.
- 코드가 만드는 것: 96×96 칸(발 48,92) 숨쉬기 대기 4칸 + 길드 홀 **작은 판**(원본에서 바로 0.4배, 몸 약 26px, 40×40 칸). 길드 홀에서 몸이 26px 이므로 **앞치마·셔츠·머리의 큰 색 덩어리가 또렷하게** 갈려야 한다(잔무늬는 사라진다).

## 납품 (`art-inbox` 의 `art/inbox/` 만)
- `art/inbox/sheet_npc_barkeep.png` + `art/inbox/review/g70_compare.png`(새 그림을 96칸 크기·26px 크기로 줄여 `sheet_captain_blademaster` 대기 칸 옆에 — 같은 화풍·크기인지).
- 납품 전 `python3 tools/art/check_delivery.py art/inbox/sheet_npc_barkeep.png` → RESULT 줄을 NOTES 에(요청서가 layout 1x1 · cell 96 을 준다).
- `art/inbox/NOTES.md` 에 `## G70` (CHECK / DEVIATIONS / RISKS AT GAME SIZE) + `## 판정 — G70`. push 하고 `## G70 — REVIEW` 보고.

## 총괄 (받기·등록)
```
python3 tools/art/receive.py sheet_npc_barkeep          # check_delivery + sheets.py --dry-run + review_<stem>.png
python3 tools/art/sheets.py art/inbox/sheet_npc_barkeep.png   # 통과하면 등록 (sheet/npc/barkeep + small, 설정은 standee.json)
```
- 등록되면 `js/scene.js` 의 `BARKEEP = { npc: 'barkeep', … }` 가 `Sprites.standee(look,'small')` 로 바로 그림을 쓴다(코드 일 없음). 시트가 없으면 지금 코드 도트 그대로.
- 길드 홀 낮·밤(512×192) 화면 사진으로 확인. 봇 md5 그대로(그림은 표시 전용).
