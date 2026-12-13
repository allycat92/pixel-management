# G73 — 지역 보스 12 전신 도트 (대기 자세 한 장씩, 칸 112): 견본 2장 → 승인 뒤 나머지 10장 (GPT-Dots 그림)

**주인 (2026-12-05):** 코드 그래픽을 하나씩 그림으로, 「기존의 전신 도트 이미지 느낌」으로. 계획 `docs/plans/2026-12-05_code_graphics_to_assets.md` CG13·CG15·CG17 · S5.
지금 「재앙 출현: <지역 보스>」·「<보스> 토벌!」 알림의 큰 그림과 「전설의 길드」 보스 줄은 **16px 코드 괴물 틀을 5배로 늘린 것**이다(잿빛 늑대왕이 회색 개 모양).

> **⏸ 모션 그래픽 보류(주인 12-05) — 이 일감은 정지 그림 한 자세만.** 보스마다 대기 자세 하나. 공격 준비·타격·피격·이동 칸은 그리지 않는다(숨쉬기는 코드).
> 보류 중인 G65(보스 전투 시트 네 자세)와 다르다: 보류가 풀리면 이 대기 자세가 그 시트의 ① 이 된다(같은 manifest 키 `sheet/monster/<이름>` 에 ②③④ 를 더함). 지금은 ①만.
> **이번 차례는 견본 2장뿐: 잿빛 늑대왕(짐승형) · 고블린 왕(사람형).** 총괄·주인이 승인하면 이 줄에 「나머지 10」이 열린다.

## 그릴 것 — `js/content.js` BOSSES 의 지역 보스 12 (순서대로)
파일 `art/inbox/sheet_monster_<파일 키>.png` (게임 키 `sheet/monster/<이름>` 은 ENEMIES 이름 그대로; 파일 이름은 영문). 색은 `js/content.js` ENEMIES `pal`(M 주색 · D 어둠 · L 밝음 · A 장식 · E 눈). 모습 기준은 상징물 아틀라스 칸(`assets/art/ui/enemy_emblems.png` 7×5 / `enemy_emblems_erden.png` 7×8, 칸 번호 0부터 왼쪽 위→오른쪽)과 BOSSES 글.

| 순서 | 파일 키 | 이름 (개체) | 모습 메모 | 색 (pal) | 상징물 칸 |
|---|---|---|---|---|---|
| **견본 1** | `ash-wolf-king` | 잿빛 늑대왕 (그레이모) | 송아지만 한 잿빛 늑대 우두머리. 텁수룩한 갈기, 흉터, 붉은 눈, 머리를 낮춘 네 발 자세. 들늑대(`sheet_monster_wolf`)보다 한눈에 1.4배 | M `#6a6f78` D `#3c4048` E `#d6455d` | erden 28 |
| **견본 2** | `goblin-king` | 고블린 왕 (그릭스) | 고블린보다 훨씬 큰 몸, 조잡한 쇠 왕관, 주워 모은 갑옷 조각, 황금 왕홀(철퇴), 교활한 웃음. 사람형(4등신보다 짤막하고 굵게) | M `#5a9a3a` D `#3a6a20` A `#d9a441` E `#d6455d` | 옛 5 |
| 3 | `spider-queen` | 거미 여왕 (아라크네아) | 보랏빛 등딱지에 연보라 무늬, 긴 다리 여덟, 노란 눈 무리, 앞다리를 든 자세. 거대 거미(`sheet_monster_giant-spider`)보다 크게 | M `#5a2a6a` D `#3a1a4a` L `#9b6ad6` E `#f2c94c` | 옛 11 |
| 4 | `swamp-witch` | 늪의 마녀 (모르가나) | 이끼 낀 초록 누더기에 웅크린 몸, 잔가지 엉킨 긴 머리, 노란 눈, 부적 매단 굽은 지팡이, 옷자락은 떠서 안개처럼 | M `#5a8a4a` D `#3a5a2a` L `#a7d26a` E `#f2c94c` | 옛 21 |
| 5 | `sand-tyrant` | 모래 폭군 (사르칸) | 거대한 수컷 사막 전갈, 붉은 갈색 갑각에 모래빛 밝은 면, 큰 집게, 등 위로 치켜든 독침 꼬리 | M `#b0402a` D `#7a2418` L `#e8a14f` E `#f2c94c` | 옛 12 |
| 6 | `frost-giant-king` | 서리 거인 왕 (위르겔) | 거인왕의 선봉 장수. 얼음빛 푸른 살갗, 고드름 달린 흰 수염, 금테 두른 모피·쇠 갑옷, 얼음 붙은 거대한 곤봉 | M `#7fb4dc` D `#4f84ac` L `#e8f4ff` A `#d9a441` E `#ffffff` | 옛 17 |
| 7 | `grave-knight` | 무덤지기 기사 (알드릭) | 녹슨 창백한 중갑의 거구 망자 기사, 놋쇠 테, 허리에 묘지 등불, 투구 틈의 청록 귀화, 무거운 검 | M `#c8c0a8` D `#8a8270` A `#b8862a` E `#7ed3c8` | erden 29 |
| 8 | `canal-slime` | 운하 대점액 (보글라스) | 집채만 한 탁한 청록 점액 덩어리, 속에 반쯤 잠긴 부러진 노·통 테, 노란 눈빛 둘, 흘러내리는 가장자리 | M `#4a8a8a` D `#2a5a5a` L `#9ad8d0` E `#f2c94c` | erden 30 |
| 9 | `storm-harpy-queen` | 폭풍 하피 여왕 (칼리나) | 잿빛 연보라 깃털 날개 팔, 검푸른 관 깃털, 새 발톱, 노란 눈, 반쯤 편 날개. 하피(`sheet_monster_harpy`)보다 크게 | M `#8a8aa8` D `#5a5a78` L `#d0d0f0` A `#3a5a9c` E `#f2c94c` | erden 31 |
| 10 | `elder-troll` | 고목 트롤 (바르크룸) | 나무껍질처럼 굳은 이끼 초록 살갗의 늙은 트롤, 긴 팔, 뿌리째 뽑은 나무 줄기 곤봉(뿌리가 늘어짐), 붉은 눈 | M `#4a6a3a` D `#2e4a24` L `#8aa85a` A `#5a3a1e` E `#d6455d` | erden 32 |
| 11 | `red-wyvern-mother` | 붉은 와이번 어미 (이그라) | 진홍 비늘에 주황 배, 두 다리, 반쯤 편 날개, 긴 꼬리, 턱에 불티. 가고일·와이번보다 크게 | M `#b0301e` D `#701a10` L `#f2a14f` A `#d9a441` E `#ffffff` | erden 33 |
| 12 | `salt-worm-lord` | 소금 벌레 군주 (카르막) | 소금 결정이 껍질처럼 굳은 분필빛 흰 마디 몸, 둥근 이빨 입, 땅에서 솟아 몸을 세운 자세, 붉은 눈 점 | M `#e8e4d8` D `#a8a49a` L `#ffffff` E `#d6455d` | erden 34 |

- 이름·글은 BOSSES(A11 반영) 그대로 — 그림에 글자·이름을 넣지 않는다. 눈(E)은 게임 크기에서 2px 이상(스팟 색).
- 소금 벌레 군주는 밝은 색이 주색이다: 사막·눈 바닥 위에서도 실루엣이 읽히게 외곽·그늘(D)을 충분히 어둡게.

## 규격 (`art/requests/standee.json` 의 `sheet/monster/<이름>` — `node tools/art/requests.js --standee`)
- **1024×1024 한 장, 대기 자세 하나.** 오른쪽을 보는 정면 3/4. 가장 낮은 픽셀(발·몸 바닥) **y=870**, 가장자리에서 32px 이상.
- **사람과 같은 픽셀 배율**(사람 머리 110px — 코드가 모든 시트를 0.1654 로 줄인다). 보스답게 사람의 키·덩치 약 1.3–1.6배, 같은 종류 일반 괴물 시트보다 크게. **칸 112 에 들어가게 높이 640px · 너비 600px 이하**(게임 106px 안).
- 배경 **평평한 `#FF00FF`**(바닥·그림자·소품·글자·몸 밖 효과 없음 — 불티·안개도 몸에 붙은 것만).
- 화풍 기준: 원본 `art/inbox/sheet_captain_blademaster.png`(앵커) · 같은 종류의 등록된 시트 `assets/art/sheets/sheet_monster_wolf.png`·`sheet_monster_giant-spider.png`·`sheet_monster_harpy.png`(대기 칸) — 같은 손·같은 배율.
- 코드가 만드는 것: 112×112 칸(발 56,108) 숨쉬기 대기 4칸 + 작은 판(46×46). 알림 큰 그림은 칸 전체(`Art.idleFrame`)를 쓰므로 사람용 서 있는 그림 창(72×84)에 맞출 필요는 없다.

## 납품 (`art-inbox` 의 `art/inbox/` 만)
- 견본 차례: `art/inbox/sheet_monster_ash-wolf-king.png`, `art/inbox/sheet_monster_goblin-king.png` + `art/inbox/review/g73_preview.png`(두 장을 게임 크기(칸 112)로 줄여 `sheet_monster_wolf`·`sheet_monster_goblin`·`sheet_captain_blademaster` 대기 칸 옆에 — 크기 비 확인).
- 납품 전 장마다 `python3 tools/art/check_delivery.py art/inbox/sheet_monster_<키>.png` → RESULT 줄을 NOTES 에(요청서가 layout 1x1 · cell 112 를 준다).
- `art/inbox/NOTES.md` 에 `## G73` — 장마다 CHECK / DEVIATIONS / RISKS AT GAME SIZE(눈 색 SPOT 줄 포함) + `## 판정 — G73`. push 하고 `## G73 — REVIEW (견본)` 보고.
- 승인 뒤 나머지 10장: 같은 규격, 5장씩 두 번 push 해도 된다(NOTES 에 몇 번째 묶음인지).

## 총괄 (받기·등록)
```
python3 tools/art/receive.py sheet_monster_ash-wolf-king
python3 tools/art/sheets.py art/inbox/sheet_monster_ash-wolf-king.png   # 통과하면 등록 (sheet/monster/잿빛 늑대왕 + small, 설정은 standee.json)
```
- 등록만으로 그림 보기 전투(CG17)는 시트를 쓴다. 알림 큰 그림·전설 줄(`js/ui.js` 의 `Sprites.monster(r.enemy, 5, 0)` 자리, CG13·CG15)을 `Art.idleFrame('sheet/monster/<이름>')` 먼저로 바꾸는 코드는 총괄 몫(계획 §3.3).
- `node tools/art/requests.js --motion` 은 대기 자세만 있는 시트를 동작 계통 검사에서 뺀다. 봇 md5 그대로.
