> **종료 (2026-11-30): 주인 불합격 — 그리지 않는다.** Grok 복귀 전까지 캐릭터 모션 작업 멈춤.

# 아스텔 — 마탑의 마지막 제자 (마탑 계승자) — 16칸 달리기 가이드 (표본 seraphine 리듬 + astel 성격, 3D 마네킹 — 게임 그림 아님) · `sheet/hero/astel` → `gait/retarget16/sheet_hero_astel_run`

**상태: 시험(파일럿) 요청 — 오너 2026-11-30 "아스텔로 시험 진행해", 계획 `docs/plans/2026-11-30_video_sample_runs.md`.** 그림: **GPT**. **오너가 가이드 움직임(`preview_robe.gif`, `preview_robe_game_x4.gif`)과 비교판 `compare_robe.png` 을 보고 "이 캐릭터답게 뛴다"고 승인하기 전에는 그리지 않는다.** 승인은 `art/requests/dot_queue.md` 줄로 알린다.

**무엇**: 완성된 영상 달리기(seraphine)에서 발 닿는 시점·발이 그리는 길·오르내림만 가져와, 이 캐릭터의 승인된 대기 그림에 맞춘 3D 마네킹을 16칸으로 움직였다(`tools/mannequin3d/retarget.py`, `specs/carry3d.json` 의 `astel.retarget`). 관절 각도와 그림은 표본에서 가져오지 않았다. 그 위에 캐릭터를 칸마다 덧그리고, 마네킹 픽셀은 하나도 남기지 않는다.

| 파일 | 내용 |
|---|---|
| `guide_robe_a.png` / `guide_robe_b.png` | **자세·자리·깊이 가이드** G1~G8 / G9~G16. 3072x1024, 384px 칸 8개, 칸마다 엉덩이 열 x=192, 디딘 발바닥 y=870, 배경 #FF00FF. 관절 점, 든 무기는 청록 — 몸보다 가까운 곳은 불투명(몸·얼굴 위에), 몸 뒤로 가는 곳은 점선 윤곽; 로브는 반투명(다리가 비쳐 보인다). 쥔 손에 청록 고리. 명암 = 깊이(밝음 = 가까움) |
| `guide_robe_plain_a.png` / `_b.png` | 같은 칸, 점·고리·바닥 줄 없음 — 밑그림(언더레이)용 |
| `refpanel_robe_1.png` / `_2.png` | **참고판 (보기만 — 베끼지 말 것)**: 칸마다 왼쪽 = 이 가이드, 오른쪽 = 같은 순간의 표본 seraphine 칠한 칸. 옷 주름, 가려짐, 깊이를 보고 배우는 용도. 표본의 모양·색·자세를 옮기지 않는다 |
| `compare_robe.png` | 오너 비교판 (네 줄: astel / 성격을 뺀 것 / 예전 8칸 3D 가이드 / 표본 영상 달리기) |
| `preview_robe.gif` / `preview_robe_game_x4.gif` | 움직임 미리보기 (가이드 크기 / 게임 크기 x4, 48ms 박자) |
| `pose.json` | 16칸의 좌표·보폭·관절·접지 표·검사 결과 (`mannequin3d.cells` 16). `check_delivery.py --pose`, `add_gait.py --pose` 에 쓴다 |
| `contact_table.md` | 칸별 발 표 (아래와 같다) |
| `distinct.json` | "서로 다른가" 검사 숫자 (표본만 / 성격 뺀 것 / 같은 부류 다른 캐릭터) |
| `art/inbox/sheet_hero_astel.png` | **승인된 전투 시트** — 디자인·색·크기의 기준 (1번 자세 = 대기) |

## 모습과 성격

- 모습: 승인된 시트 그대로의 아스텔: 젊은 남자, 뒤로 넘겨 금색 머리고리로 낮게 묶은 긴 은회색 머리(#c9c2b8)와 관자놀이의 흘러내린 가닥, 검은 테 동그란 안경, 차분하고 진지한 얼굴(피부 #f2c9a0); 금색(#f2d24b) 덩굴 자수와 금테를 두른 짙은 보라 로브(#3a1a5a), 둥근 자홍 보석 브로치와 크림색 크라바트가 달린 짧은 어깨 망토, 금 버클의 갈색 가죽 허리띠, 정강이까지 앞·뒤로 갈라진 긴 자락(금테 앞자락에 금색 문장)과 그 사이로 보이는 짙은 보라 바지, 금띠 두른 짙은 보라 장화, 가까운 허리에 가죽 끈으로 맨 펼친 책; 지팡이: 금장식의 짙은 갈색 나무 자루, 금 밑동, 보라 구슬을 감싼 네 갈래 금고리 머리 (빛 없음).
- 이번 달리기의 성격: 곧고 바쁜 학자의 종종걸음: 세라핀보다 10도쯤 덜 숙이고(화면 약 5.7도), 엉덩이 2px 높이, 발은 낮게 미끄러지듯, 고개는 앞으로, 빈손은 허리띠 앞에서 짧게.
- 표본: seraphine (섞기: legs oswin 35%). 성격 손잡이(표본 기준 상대값): lean_add -10.5, lean_osc 0.6, bob 0.8, hip_add 2, knee_lift 0.6, heel_kick 4, arm_swing 0.55, arm_offset -8, elbow_add 20, neck_add -3.
- 이 캐릭터의 개성 (8칸 요청과 같은 문장 — 그 안의 G 번호는 8칸 기준: 16칸에서는 G1→G1, G2→G3, G3→G5, G5→G9, G6→G11, G7→G13):
  - 꼿꼿하고 바쁜 학자의 종종걸음 — 싸움꾼이 아니라 서고에 늦은 사람: 몸통은 로브 부류보다 1~2도 덜 기울고(약 5~6도), 엉덩이는 2px 쯤 높게 곧은 디딤 다리 위에 얹히며, 목이 머리를 5도쯤 앞으로 내밀되 얼굴은 수평 — 턱이 앞서고 안경 너머로 앞길을 본다 (3D 마네킹에 이미 들어 있다 — 따라 그린다).
  - 엉덩이가 로브 부류보다 조금 더 돈다(골반 비틀림 4 대신 6): 짧고 빠른 걸음마다 트인 로브의 앞·뒷자락이 좌우로 스친다. 자락은 장화보다 한 프레임 늦고 바닥에 닿지 않으며, 대기 그림처럼 트인 사이로 바지가 보인다.
  - 지팡이는 대기 그림 그대로의 쥠새로 가까운 손이 가슴 높이에서 곧게 세워 든다(고리 머리가 약 8도 앞으로, 얼굴 앞 가장자리 앞). 팔을 따라 몇 도 이내로만 흔들리고 휘두르지 않으며, 밑동은 바닥에 닿지 않는다.
  - 빈 손(먼 손)은 느슨한 주먹으로 허리띠 버클 앞에서 짧고 빠르게 흔든다 — 낮고 몸 가까이, 가슴 옆에서 흔드는 바렌과 다르다.
  - 묶은 긴 머리 꼬리와 짧은 어깨 망토는 한 프레임 늦다(G3/G7 에서 조금 뜨고 G1/G5 에서 가라앉는다). 가까운 허리의 펼친 책은 끈에 매인 채 엉덩이와 함께 2~3px 튄다.

## 칸·박자·보폭

- 16칸: a 띠 = G1~G8, b 띠 = G9~G16. G1 = 가까운 발이 닿는 순간, G9 = 먼 발이 닿는 순간. 한 칸 48ms (등록된 8칸 96ms 의 절반 — 한 바퀴 시간은 그대로).
- 보폭 = 등록된 runStride 23.9 게임 px (원본 144.51 px) — 전투 속 걸음 속도는 그대로. **디딘 발끝은 칸마다 정확히 18.1 px(원본, 게임 2.99 px) 왼쪽으로** 물러난다(엔진이 유닛을 runStride/8 씩 옮긴다). 납품 검사가 같은 발의 미끄러짐을 잰다(전투 화면 2px 넘으면 실패).
- 이 가이드에서 잰 값: planted toe slip vs step/8 (18.06 src px a cell): worst 0.01 game px (<= 0.5) over 12 planted pairs.

## 칸별 발 표 (접지)

디딘 발끝 x 는 엉덩이 열(x=192)에서 잰 원본 px(+ = 앞). 칸 안 좌표로는 192 + 값. 발바닥 높이는 y=870 위로 몇 px.

| cell | phase | feet down | lead | planted toe x (near / far, src px from the hip) | sole px above the floor (near / far) | hip h px | lean deg |
|---|---|---|---|---|---|---|---|
| G1 | contact | near | N | 89.0 / - | 0 / 2 | 194.6 | 6.3 |
| G2 | down | near | N | 70.9 / - | 0 / 3 | 191.9 | 6.0 |
| G3 | passing | near | N | 52.8 / - | 0 / 4 | 193.6 | 5.5 |
| G4 | passing | near | N | 34.8 / - | 0 / 9 | 197.7 | 5.2 |
| G5 | reach | near | N | 16.7 / - | 0 / 17 | 200.7 | 5.2 |
| G6 | reach | near | N | -1.4 / - | 0 / 22 | 202.1 | 5.3 |
| G7 | reach | near | N | -19.4 / - | 0 / 21 | 201.9 | 5.7 |
| G8 | float | none - near toe leaving the floor (toe-off) | - | - / - | 0 / 19 | 199.2 | 6.2 |
| G9 | contact | far | F | - / 89.0 | 2 / 0 | 194.6 | 6.3 |
| G10 | down | far | F | - / 70.9 | 3 / 0 | 191.9 | 5.9 |
| G11 | passing | far | F | - / 52.8 | 4 / 0 | 193.6 | 5.5 |
| G12 | passing | far | F | - / 34.8 | 9 / 0 | 197.7 | 5.2 |
| G13 | reach | far | F | - / 16.7 | 17 / 0 | 200.7 | 5.2 |
| G14 | reach | far | F | - / -1.4 | 22 / 0 | 202.1 | 5.3 |
| G15 | reach | far | F | - / -19.4 | 21 / 0 | 201.9 | 5.8 |
| G16 | float | none - far toe leaving the floor (toe-off) | - | - / - | 19 / 0 | 199.2 | 6.2 |

칸 안 좌표 (발 앞끝·뒤끝, 든 발의 높이):

```
G1: feet x 86 .. 281 (hip column 192; near toe 281, far toe 142), far 2 px up
G2: feet x 90 .. 263 (hip column 192; near toe 263, far toe 142), far 3 px up
G3: feet x 134 .. 245 (hip column 192; near toe 245, far toe 153), far 4 px up
G4: feet x 161 .. 227 (hip column 192; near toe 227, far toe 171), far 9 px up
G5: feet x 143 .. 209 (hip column 192; near toe 209, far toe 204), far 17 px up
G6: feet x 125 .. 221 (hip column 192; near toe 191, far toe 221), far 22 px up
G7: feet x 113 .. 243 (hip column 192; near toe 173, far toe 243), far 21 px up
G8: feet x 104 .. 268 (hip column 192; near toe 154, far toe 268), far 19 px up
G9: feet x 86 .. 281 (hip column 192; near toe 142, far toe 281), near 2 px up
G10: feet x 90 .. 263 (hip column 192; near toe 142, far toe 263), near 3 px up
G11: feet x 134 .. 245 (hip column 192; near toe 153, far toe 245), near 4 px up
G12: feet x 161 .. 227 (hip column 192; near toe 171, far toe 227), near 9 px up
G13: feet x 143 .. 209 (hip column 192; near toe 204, far toe 209), near 17 px up
G14: feet x 125 .. 221 (hip column 192; near toe 221, far toe 191), near 22 px up
G15: feet x 113 .. 243 (hip column 192; near toe 243, far toe 173), near 21 px up
G16: feet x 104 .. 268 (hip column 192; near toe 268, far toe 154), near 19 px up
```

- 디딘 발(위 표의 "feet down")은 발바닥을 y=870 에 붙이고 표의 x 에 둔다. 칸이 넘어가도 디딘 발은 정확히 그만큼만 물러난다 — 앞뒤로 밀리지 않는다.
- "toe leaving the floor (toe-off)" 칸: 그 발은 디딤이 끝나 막 떨어지는 중이다 — 발끝만 바닥 줄에 닿게(뒤꿈치 듦) 그린다.
- 든 발은 표의 높이만큼 떠서 앞으로만 간다(뒤로 돌아가지 않는다). 지나가는 칸에서 든 발이 디딘 다리 뒤에 숨지 않게 둔다.

## 지팡이(무기) 규칙

- **한 덩어리의 단단한 물체**: 밑동→끝 315 px, 주먹→끝 210 px — 모든 칸에서 같은 길이. 곧은 자루는 밑동부터 끝까지 한 직선, 휘거나 줄이거나 늘이지 않는다.
- **손목 0~120도**: 손잡이 축은 아래팔 선에서 0~120도 안 (이 가이드: 49~66도). 덜렁거리게 꺾지 않는다.
- **지팡이는 얼굴 앞에 (오너 2026-11-30)**: 보는 사람 쪽(가까운) 손으로 든다 — 지팡이와 얼굴·머리가 겹치는 곳에서는 **지팡이를 앞에 그리고 그 부분의 얼굴·머리를 가린다. 얼굴을 지팡이 위에 그리지 않는다.** 얼굴 가까이 지나가는 것은 괜찮다. 얼굴 폭을 줄여 끼워 넣지 말고 대기 그림의 얼굴 크기 그대로 두고, 지팡이는 표의 자리에 둔다. 가이드는 지팡이가 몸·얼굴보다 가까운 곳을 불투명 청록으로 그렸다 — 이 가이드에서 코 앞으로 16 px 가 가장 가깝고, 겹치는 칸: G7 2px, G8 75px, G9 133px, G10 109px, G11 37px (지팡이가 앞).
- 칸마다 밑동·주먹·끝 좌표(±4px):

```
G1: butt (234,723) fist (253,620) tip (292,414)  angle 79 deg  butt->tip 315 px
G2: butt (234,725) fist (253,622) tip (291,416)  angle 79 deg  butt->tip 315 px
G3: butt (234,720) fist (253,617) tip (290,411)  angle 80 deg  butt->tip 315 px
G4: butt (236,712) fist (253,609) tip (287,402)  angle 81 deg  butt->tip 315 px
G5: butt (238,704) fist (253,600) tip (283,393)  angle 82 deg  butt->tip 315 px
G6: butt (240,698) fist (253,594) tip (279,386)  angle 83 deg  butt->tip 315 px
G7: butt (242,694) fist (253,590) tip (275,381)  angle 84 deg  butt->tip 315 px
G8: butt (243,694) fist (253,590) tip (272,381)  angle 85 deg  butt->tip 315 px
G9: butt (244,697) fist (253,593) tip (270,384)  angle 85 deg  butt->tip 315 px
G10: butt (243,700) fist (252,595) tip (270,386)  angle 85 deg  butt->tip 315 px
G11: butt (242,699) fist (252,595) tip (272,386)  angle 85 deg  butt->tip 315 px
G12: butt (241,699) fist (253,594) tip (276,386)  angle 84 deg  butt->tip 315 px
G13: butt (240,700) fist (253,596) tip (280,388)  angle 83 deg  butt->tip 315 px
G14: butt (238,704) fist (254,600) tip (284,393)  angle 82 deg  butt->tip 315 px
G15: butt (236,710) fist (254,606) tip (288,399)  angle 81 deg  butt->tip 315 px
G16: butt (235,716) fist (253,613) tip (290,407)  angle 80 deg  butt->tip 315 px
```

## 로브 자락 규칙

- 자락 아래 끝은 바닥 위 약 42 px. 가이드의 반투명 로브 = 로브의 크기·자락 높이와 **다리가 천을 미는 모양**을 알려 주는 대리 모양이다. 천의 작은 흔들림은 그 위에 한 칸 늦게, 매끈하게 그린다.
- **다리가 로브를 뚫지 않는다 (오너 2026-11-30)**: 허벅지·무릎·정강이는 모든 칸에서 자락 윤곽 **안**에 있다 — 자락 아래 끝 밑으로 보이는 발·발목만 괜찮다. 앞·뒷자락 사이 트임으로 바지가 보이는 것은 대기 그림대로 괜찮지만, 다리가 자락 윤곽 밖으로 나가면 안 된다.
- **천은 다리에 밀린다**: 앞으로 나온 무릎이 앞자락을 밀어 불룩하게 한다(가슴에서 무릎까지 천이 당겨지고 무릎에서 아래 끝까지 늘어진다); 뒤로 뻗은 정강이가 뒷자락을 뒤로 민다. 밀린 자락은 다리가 떠난 뒤 몇 칸에 걸쳐 천천히 돌아온다(튀지 않는다). 이 가이드: 뒷자락 아래 끝이 다리에 밀려 나간 폭 7~31 px, 앞자락 0~2 px — 칸마다 가이드의 로브 모양을 따른다.
- 검사(leg outside robe): 다리(허벅지·무릎·정강이)가 자락 윤곽 밖으로 나온 최대 폭 0 px (모든 칸).
- **발도 자락을 뚫지 않는다**: 뒤로 찬 발이 자락 뒤로 나와도 되지만 자락 아래 끝 높이 근처에 둔다. 자락 밖에서 발이 자락 아래 끝보다 8px 넘게 위로 보이면 안 된다 (가이드는 이 규칙에 맞춰 뒤꿈치 차올림을 깎았다: 깎은 칸 G1 far, G2 far, G3 far, G4 far, G5 far, G8 near, G9 near, G10 near, G11 near, G12 near, G13 near, G16 far).
- 자락은 바닥에 닿지 않고, 발과 함께 앞뒤로 튀지 않는다.

## 참고판 — 보기만

- `refpanel_robe_1.png` (G1~G8), `_2.png` (G9~G16): 오른쪽 칸은 표본 seraphine 의 칠한 그림. **보기만 — 베끼지 말 것.** 옷 주름이 어디서 접히는지, 무엇이 무엇을 가리는지, 깊이를 어떻게 칠했는지만 본다.
- 받은 그림은 표본 칸과 겹쳐 본다: 실루엣이 표본 칸과 IoU 0.8 이상이면 경고 (베낀 그림·색만 바꾼 그림은 받지 않는다).

## 납품

- art-inbox 브랜치: `art/inbox/gait/retarget16/sheet_hero_astel_run_a.png` (G1~G8) + `art/inbox/gait/retarget16/sheet_hero_astel_run_b.png` (G9~G16), 각 3072x1024, 배경 #FF00FF. Aseprite 원본이 있으면 `art/inbox/gait/retarget16/sheet_hero_astel_run.aseprite` (16프레임).
- `art/inbox/gait/sheet_hero_astel_run_a.png` / `_b.png` 는 8칸 납품 자리다 — 쓰지 않는다(그 자리의 8칸 그림을 덮어쓰지 않는다).
- `art/inbox/NOTES.md` 에 절 「gait/retarget16/sheet_hero_astel_run」 + 「## 판정 — gait/retarget16/sheet_hero_astel_run」 를 적고 멈춘다.
- 클라우드가 받은 뒤: `python3 tools/art/receive.py gait/retarget16/sheet_hero_astel_run` (= 아래 검사 + `add_gait.py --dry-run`). 직접: `python3 tools/art/check_delivery.py art/inbox/gait/retarget16/sheet_hero_astel_run_a.png --gait-pair art/inbox/gait/retarget16/sheet_hero_astel_run_b.png --pose art/requests/gait/robe__hero_astel/retarget16/pose.json --copy-check`. 그림이 좋은지는 오너가 직접 판정하고, 승인하시면 그때 등록한다.

## 자동 검사 (가이드, 사실만 — 판단은 오너)

- OK 45개 (전부 `pose.json` mannequin3d.checks)

## Prompt for GPT (short)

```
TASK: paint the 16-cell RUN of astel over this folder's 3D MANNEQUIN (guide_robe_a/b.png, 8 cells each), one figure per
384-px slot, as two PNG strips on art-inbox:
  art/inbox/gait/retarget16/sheet_hero_astel_run_a.png  = cells G1..G8
  art/inbox/gait/retarget16/sheet_hero_astel_run_b.png  = cells G9..G16
DO NOT START until the owner has approved this guide (dot_queue.md row).
Keep the accepted idle's body, face, colours and pixel size exactly; follow the mannequin's pose, depth (light = near)
and placement cell by cell. Planted soles on y=870 at the table's x; a planted toe retreats exactly
18.1 px a cell. The staff is ONE rigid object (same length every cell, straight shaft), wrist 0..120 deg to the
forearm. It is held in the NEAR (viewer-side) hand: where staff and face/head overlap, draw the STAFF IN FRONT and hide
that part of the face - never the face over the staff (close to the face is fine; keep the idle face size).
Legs never pierce the robe: thighs, knees and shins stay inside the robe outline in every cell (only feet below the
hem may show). The robe front bulges over the forward knee and the back is pushed out by the trailing shin, then
settles over the next cells - follow the mannequin robe cell by cell. A kicked foot may show behind the robe but not
more than 8 px above the hem line.
The refpanels show the painted seraphine at the same moment: LOOK ONLY - never trace, copy or recolour it.
Cover every mannequin pixel. When done, write the NOTES.md sections and stop.
```
