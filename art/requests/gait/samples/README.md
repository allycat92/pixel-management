# 표본 달리기 (영상 달리기의 관절 기록)

`docs/plans/2026-11-30_video_sample_runs.md` (오너 2026-11-30 "아스텔로 시험 진행해")의 표본 보관소다.
`tools/mannequin3d/retarget.py` 가 여기서 **발이 닿는 시점, 발이 그리는 길, 몸이 오르내리는 모양**만 가져와
다른 캐릭터의 3D 마네킹 16칸 가이드를 만든다. 관절 각도를 그대로 옮기지 않고, 픽셀은 쓰지 않는다.

| 표본 | 기록 | 부류 | 반복 | 칠한 16칸 (참고판·베끼기 검사의 기준) |
|---|---|---|---|---|
| 카이 v4 | `kai-v4-trace.json` | 경량 | 원본 112~129 (18프레임, 130 = 다음 주기) | `art/inbox/gait/video16/G46/sheet_hero_kai_run_a/b.png` |
| 오스윈 v1 | `oswin-v1-trace.json` | 중량 | 64~87 (24프레임, 88 = 다음 주기) | `art/inbox/gait/video16/G48/sheet_hero_oswin_run_a/b.png` |
| 세라핀 v3 | `seraphine-v3-trace.json` | 로브 | 215~260 (46프레임, 261 = 다음 주기) | `art/inbox/gait/video16/G50/sheet_hero_seraphine_run_a/b.png` |

- 기록의 16개 레코드 = 등록된 16칸의 각 칸 (레코드 k = 칠한 칸 k, a 띠 1~8, b 띠 9~16).
- 좌표는 영상 크롭 안의 2D 픽셀이고 눈으로 찍었다. A/B 는 이어지는 다리 궤적이지 해부학적 좌우가 아니다 (로브 아래는 추정 포함 — 각 파일의 `inferred`).
- 기계가 읽는 목록: `samples.json` (부류별 기본 표본, 반복 프레임, 칠한 띠 경로, 출처).

## 출처 (바이트 그대로 복사)

`git fetch origin agent/gpt-qa` 뒤 `git show origin/agent/gpt-qa:<경로>` 로 꺼냈고, `git hash-object` 가 아래 blob 과 같다.

| 파일 | 원래 경로 (agent/gpt-qa) | 커밋 | blob | 작업 문서 | 영상 (커밋:경로, SHA256) |
|---|---|---|---|---|---|
| `kai-v4-trace.json` | `docs/agents/reports/shots/G45/kai-v4-trace.json` | `2d20b28` (11-29 13:32 G45) | `6d5f0ac1355a34f70df4b16e98bf54a7aeb8480f` | `docs/agents/tasks/G45-kai-v4-video-trace.md` | `075c0ad9:art/drafts/grok/G44-gait-video/sheet_hero_kai/kai_run_v4.mp4`, `585cc545…aa6c`; 원본 인덱스 112, 114~120, 122~129 |
| `oswin-v1-trace.json` | `docs/agents/reports/shots/G47/oswin-v1-trace.json` | `1f50f00` (11-29 13:52 G47) | `510a9dfd051b6bd5fd782ef658ad603bb5e4dace` | `docs/agents/tasks/G47-oswin-v1-video-trace.md` | `43ec9be8:art/drafts/grok/G44-gait-video/sheet_hero_oswin/oswin_run_v1.mp4`, `0edc8ecc…9a00`; 64, 65, 67, 68, 70, 71, 73, 75, 76, 77, 79, 81, 82, 84, 85, 87 |
| `seraphine-v3-trace.json` | `docs/agents/reports/shots/G49/seraphine-v3-trace.json` | `6f9a3b0` (11-29 14:32 G49) | `29ade8d56e90340644f0cb491842b3c2ccc1067e` | `docs/agents/tasks/G49-seraphine-v3-video-trace.md` | `87c49515:art/drafts/grok/G44-gait-video/sheet_hero_seraphine/v3/seraphine_run_v3.mp4`, `4bff091a…7d63`; 215~259 홀수 짝 16장 |

칠한 16칸은 오너가 승인해 등록한 영상 달리기다 (`docs/agents/queue.md`: G46 카이 v3 `e1b9873`, G48 오스윈·G50 세라핀 v3 `807479b`).

## 규칙

- 표본 캐릭터의 그림을 베끼거나 색만 바꿔 쓰지 않는다. 참고판(`refpanel_*.png`)은 "보기만 — 베끼지 말 것".
  받은 그림은 `check_delivery.py --copy-check` 가 표본 칸과 겹쳐 보고 IoU 0.8 이상이면 경고한다.
- 기록을 고치지 않는다. 새 표본은 새 파일 + `samples.json` 항목 + 이 표의 출처 한 줄.
