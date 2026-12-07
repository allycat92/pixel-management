# G74 — 시트 없는 대장 6 · 영웅 9 전신 도트 (대기 자세 한 장씩): 견본 2장(레오폴트 · 벨로크) → 승인 뒤 나머지 13장 (GPT-Dots 그림)

**주인 (2026-12-05):** 「상반신 포트레잇 말고 기존의 전신 도트 이미지 느낌을 좀 살려서」 코드 그래픽을 그림으로. 계획 `docs/plans/2026-12-05_code_graphics_to_assets.md` CG1–CG3 · **S4**.
지금 용병단 목록·창 머리·의뢰 보고·길드 홀에서 대장·영웅은 **등록된 전투 시트의 대기 칸**으로 그려진다(`Sprites.standee` → `standeeSource` 가 `sheet/captain/<키>` · `sheet/hero/<키>` 를 먼저 찾는다). 아래 15명은 그 시트가 없어 **직업 시트를 옷 색으로 칠한 얼굴 없는 병사**나 16×17 코드 도트로 나온다 — 이름 있는 인물인데 일반 병사와 똑같이 보인다.

> **⏸ 모션 그래픽 보류(주인 12-05) — 이 일감은 정지 그림 한 자세만.** 사람마다 대기 자세 하나. 공격 준비·타격·피격·걷기·달리기 칸은 그리지 않는다(숨쉬기는 코드가 만든다).
> 보류 중인 G66(같은 15명의 네 자세 전투 시트)과 다르다: 보류가 풀리면 G66 이 같은 게임 키에 네 자세 시트를 등록해 이 대기 그림을 덮는다. 지금은 ①만.
> **이번 차례는 견본 2장뿐: `sheet_captain_purifier-standee.png`(레오폴트) · `sheet_hero_belok-standee.png`(벨로크).** 총괄·주인이 승인하면 이 줄에 「나머지 13」이 열린다 — 견본이 나머지 13장의 화풍·크기 기준이 된다.

> **12-07 승인 — 나머지 13장 열림 (총괄 승인).** 견본 2장(art-inbox `fa822c6`)은 `sheet/captain/purifier`·`sheet/hero/belok` 로 등록됐다(작은 판 포함, 그대로 기준). 초상과 닮음·26px 에서 읽힘 통과. 순서: 대장 5 — 아그네스 `censer` · 이슈린 `mooncaller` · 아르보렌 `rootkeeper` · 콘라트 `crusader` · 힐데가르트 `arbalest` → 영웅 8 — 하이다 `haida` · 마르바 `morga` · 피오 `pio` · 이삭 `isaac` · 에스벤 `esben` · 오필 `ophil` · 이반 `ivan` · 카르딘 `kardin`. 한 번에 또는 4–5장씩 push(NOTES 에 몇 번째 묶음인지). 견본과 같은 규격: 1024×1024 `#FF00FF`·y=870·한 자세·약 40색·바꿔 칠하지 않음.
>
> **12-07 완료 — 13장 등록 (art-inbox `0c92372`).** receive 13/13 PASS · sheets.py 13/13 (칸 96·발 48,92·0.1654배·작은 판). 맨 위는 발 위 78–87px(콘라트 깃발 87)로 89px 창 안, 가로 폭 최대 58px(마르바). 에스벤 점 색 `#3cdcff` 남음. G74 끝.
> - **NOTES 쓰기:** 장마다 `### <이름> — <파일>.png` 소절, 점 색이 있는 사람만 그 소절 안에 `SPOT:` 줄(에스벤 `#3cdcff`). (`receive.py` 가 견본 때 레오폴트 소절의 SPOT 을 벨로크에도 붙였다 — 12-07 고침: 소절 제목에 파일 이름이 있으면 그 파일 것만.)
> - **크기 상자 그대로(발 위 540px):** 견본 둘 다 맨 위 y=349(게임 크기 발 위 88px). 목록·보고서의 자르는 창이 위 83px 라 지팡이 원반·작살 촉이 잘려서 창을 위 89px(72×90)로 넓혔다(`js/sprites.js` STANDEE · `css/style.css`). 상자 안이면 잘리지 않는다 — 깃발 장대·석궁·모자도 상자 안에.

## 누구 — manifest 에서 센 15명 (12-07)
계획 S4 는 「대장 6 · 영웅 10 = 16」이었지만 **토르비는 A16 견본으로 네 자세 시트(`sheet/hero/torbi`)가 이미 등록**돼 빠진다. 대상은 `node tools/art/requests.js --standee` 가 manifest 에서 직접 센다(네 자세 `attack` 칸이 있는 시트가 없는 대장·영웅) — 아래 표와 `art/requests/standee.json` 의 `G74` 항목이 같다.

| 순서 | 파일 (`art/inbox/`) | 게임 id | 누구 | 초상에서 꼭 살릴 것 (초상이 글보다 우선) |
|---|---|---|---|---|
| **견본 1** | `sheet_captain_purifier-standee.png` | `sheet/captain/purifier` | 레오폴트 — 정화의 불꽃 (성화 마도사) | 맨머리, 뒤로 넘긴 짧은 검붉은 머리, 크림색 높은 깃 법의에 아래·소매에서 오르는 주황 불꽃 무늬·금 테, **든 오른손바닥 위 작은 불꽃**(점 색 `#ffe14a`), 해 원반 머리 지팡이를 왼어깨에. 횃불·불타는 지팡이 머리 없음 |
| **견본 2** | `sheet_hero_belok-standee.png` | `sheet/hero/belok` | 벨로크 — 작살 사냥꾼 | 거구, 어두운 피부, 크림색 머리띠, 소금기 밴 남색 바다 외투, 한 어깨에 감은 밧줄, **긴 고래 작살을 곁에 세워 듦**(자루 끝 땅, 미늘 촉 위 — 아래 크기 상자 안) |
| 3 | `sheet_captain_censer-standee.png` | `sheet/captain/censer` | 아그네스 — 향로를 든 척후 (성전 척후) | 높이 묶은 긴 갈색 머리, 크림색 두건 망토(두건 내림), 갈색 가죽 끈·팔목 보호대, 왼손에 짧은 사슬의 놋 향로, 오른손 단검 |
| 4 | `sheet_captain_mooncaller-standee.png` | `sheet/captain/mooncaller` | 이슈린 — 달빛 샘의 무녀 (달의 무녀) | 엘프, 허리까지 오는 짙은 남보라 머리, 청록 의식 로브에 옅은 은청색 테·높은 깃, 은빛 초승달을 단 가는 지팡이 |
| 5 | `sheet_captain_rootkeeper-standee.png` | `sheet/captain/rootkeeper` | 아르보렌 — 세계수의 뿌리지기 (뿌리지기) | 늙은 엘프 얼굴, 긴 잿빛 은발, 이끼색 나무껍질 판 갑옷, 살아 있는 뿌리·덩굴이 감긴 철퇴 |
| 6 | `sheet_captain_crusader-standee.png` | `sheet/captain/crusader` | 콘라트 — 성전 기사단장 (성전 기사) | 얼굴이 열린 강철 투구, 판금, 가슴에 진홍 해 문장을 단 크림색 겉옷, 손에 장검, **등에 맨 긴 진홍 교회 깃발**(장대 끝도 크기 상자 안) |
| 7 | `sheet_captain_arbalest-standee.png` | `sheet/captain/arbalest` | 힐데가르트 — 성녀의 샘 파수대장 (성광 석궁수) | 얼굴이 열린 강철 투구, 어깨로 넘긴 긴 짙은 갈색 땋은 머리, 사슬 위 짙은 파랑 테의 크림색 겉옷, 무거운 석궁을 어깨에 |
| 8 | `sheet_hero_haida-standee.png` | `sheet/hero/haida` | 하이다 — 초원 매사냥꾼 | 긴 짙은 갈색 머리, 갈색 가죽·털옷, **어깨에 앉은 회색 매**(몸과 떨어져 읽히는 덩어리), 매 깃 화살통, 짧은 활 |
| 9 | `sheet_hero_morga-standee.png` | `sheet/hero/morga` | 마르바 — 늪의 산파 마녀 (키는 `morga`) | 옅은 초록빛 도는 살갗의 노파, 이끼색 두건 밑 희끗한 긴 검은 머리, 젖은 누더기 망토, 허리에 뼈 피리·약초 다발, 옹이 진 나무 지팡이 |
| 10 | `sheet_hero_pio-standee.png` | `sheet/hero/pio` | 피오 — 현상금 사냥꾼 | **챙 넓은 낡은 가죽 모자**(초상대로 — 인물 설정 글에는 없음), 짧은 갈색 머리, 닳은 갈색 여행 외투, 짙은 붉은 목도리, 한 팔에 수배서 뭉치, 다른 손 단검 |
| 11 | `sheet_hero_isaac-standee.png` | `sheet/hero/isaac` | 이삭 — 전투 수도사 | 짧은 검은 머리, 크림색 속옷 위 갈색 수도복, 두 주먹에 감은 쇠 염주와 손 보호대 — **맨주먹**(철퇴 없음) |
| 12 | `sheet_hero_esben-standee.png` | `sheet/hero/esben` | 에스벤 — 설원 룬 새김꾼 | 흰 털 안감의 파란 두건, 긴 잿빛 머리, 앞에 든 회색 룬 돌판의 **푸르게 빛나는 선**(점 색 `#3cdcff`), 다른 손에 작은 끌 |
| 13 | `sheet_hero_ophil-standee.png` | `sheet/hero/ophil` | 오필 — 궁정 연금술사 | 짧은 검붉은 머리, 그을린 코안경, 금단추·금테 검붉은 외투, 허리에 물약 병(초록·호박색 유리)이 든 가죽 가방 |
| 14 | `sheet_hero_ivan-standee.png` | `sheet/hero/ivan` | 이반 — 백발 검객 | 늙은 얼굴, 뒤로 묶은 긴 백발, 짙은 허리띠의 수수한 크림빛 흰 결투복, 이 빠진 장검 하나를 낮게 |
| 15 | `sheet_hero_kardin-standee.png` | `sheet/hero/kardin` | 카르딘 — 잿빛 용 사냥꾼 | 짧은 회색 머리, 그을린 거친 피부, 가슴을 가로지르는 붉은 가죽 끈의 잿빛·검은 긴 외투, 용뼈 무거운 쇠뇌를 몸 앞에 가로로 |

- 모습 기준은 **같은 사람의 초상** `assets/art/portraits/<captain|hero>_<키>.png`(요청서 `portrait` 칸)이다. 얼굴·나이·체격·머리·옷·소품을 초상과 맞추고, 글과 초상이 다르면 초상을 따른다(피오의 모자처럼).
- 색은 게임 색(요청서 `colors`: 피부·머리 = `js/content.js` CAPTAINS/HEROES `look`, 옷·장식 = `js/classes.js` CAPTAIN_CLASSES/HERO_CLASSES `outfit`·`accent`)을 **그대로 칠한다**. 이 그림은 바꿔 칠하지 않는다 — 열쇠 색(`tint`)이 없다(등록된 대장·영웅 시트 40장과 같음; 열쇠 색은 일반 병사·일반 단원 틀만).
- **이름 있는 인물답게** 등록된 대장 시트만큼 그린다 — G72 일반 단원 틀(한 단계 수수하게)과 반대. 목록에서 일반 단원 줄 바로 위에 놓여 한눈에 갈려야 한다.

## 규격 (`art/requests/standee.json` 의 `G74` 항목 — `node tools/art/requests.js --standee`)
- **1024×1024 한 장, 사람 하나, 대기 자세 하나**(무기·소품을 든 차분한 준비 자세 — 휘두름·주문 효과 없음, 손바닥 불꽃·룬 빛 같은 작은 빛만). 오른쪽을 보는 정면 3/4. 발바닥 맨 아래 픽셀 **y=870**, 머리 하나 약 110px(4등신), 가장자리에서 32px 이상.
- **크기 상자 (칸 96):** 무기·깃발·매·모자까지 모든 픽셀이 **발바닥 위 540px 안(맨 위 y ≥ 330)**, 두 발 가운데에서 **좌우 270px 안**. 0.1654배로 줄이면 96칸(발 48,92)에 들어가는 한계다 — 넘으면 `check_delivery.py` 가 WARN 하고 칸에서 잘리거나 줄어든다. 긴 것(작살·깃발 장대·석궁)은 세우거나 기울여 상자 안에.
- 배경 **평평한 `#FF00FF`**(그라데이션·바닥·그림자·소품·글자·몸 밖 효과 없음). 그림 색은 `#FF00FF` 에서 RGB 거리 40 이상.
- **점 색(SPOT)** — 줄이면 사라질 작은 빛 둘만: 레오폴트 손바닥 불꽃 속 `#ffe14a`, 에스벤 룬 선 `#3cdcff`. 그 값 그대로 평평하게(원본 12–24px 남짓), 그 색은 다른 곳에 쓰지 않고 그림의 다른 모든 색은 그 색에서 RGB 60 이상(`sheets.py` 가 요청서 `spots` 로 축소 뒤에도 남긴다). NOTES 에 `SPOT: #ffe14a (palm flame)` 처럼 적는다. 다른 사람은 점 색 없음.
- 화풍: `art/STYLE.md` 「전투 캐릭터」 HD 도트 — 왼쪽 위 빛, 색조 이동 명암, 선택적 외곽선(검정 아님), 약 32–40색, 흐림 없는 픽셀 덩어리.
- **화풍 기준(같은 손으로 보여야 함):** 원본 `art/inbox/sheet_captain_blademaster.png`(앵커 바렌, 1번 자세) · 게임 크기 `assets/art/sheets/sheet_captain_blademaster.png`. 같은 줄에 설 등록 시트: 영웅 `assets/art/sheets/sheet_hero_torbi.png`(A16 — 같은 새 영웅 묶음), 대장 `sheet_captain_pilgrim.png`·`sheet_captain_saintknight.png`(교단 쪽 동료).
- 코드가 만드는 것: 96×96 칸(발 48,92) 숨쉬기 대기 4칸 + 길드 홀 작은 판(원본에서 바로 0.4배, 몸 약 26px, 40×40 칸). 길드 홀 26px 에서 사람마다 **머리·겉옷·대표 소품의 큰 색 덩어리**(레오폴트 크림+주황, 벨로크 남색+작살, 하이다 매, 피오 모자 …)가 갈려야 한다.
- art-inbox 파일 이름이 `…-standee.png` 인 까닭: 보류 중인 G66 네 자세 요청(`art/requests/phase3.json`)이 `sheet_<captain|hero>_<키>.png` 를 쓰고, `check_delivery.py`·`receive.py` 는 phase3 를 먼저 읽는다. 게임 파일은 그대로 `assets/art/sheets/sheet_<captain|hero>_<키>.png`(요청서 `game_file`).

## 납품 (`art-inbox` 의 `art/inbox/` 만)
- **견본 차례:** `art/inbox/sheet_captain_purifier-standee.png`, `art/inbox/sheet_hero_belok-standee.png` + `art/inbox/review/g74_preview.png` — 두 장을 (1) 96칸 크기(0.1654배)와 26px 크기로 줄여 `sheet_captain_blademaster`·`sheet_hero_torbi` 대기 칸 옆에, (2) 같은 사람의 초상 128px 옆에.
- 납품 전 장마다 `python3 tools/art/check_delivery.py art/inbox/sheet_<…>-standee.png` → RESULT 줄을 NOTES 에(요청서가 layout 1x1 · cell 96 · spots 를 준다). 레오폴트는 `spot #ffe14a` 줄이 FAIL 없이 나와야 한다.
- `art/inbox/NOTES.md` 에 `## G74` — 장마다 CHECK / REFERENCES LOADED / DEVIATIONS(초상과 다른 곳) / RISKS AT GAME SIZE, 점 색이 있으면 SPOT 줄, 그리고 `## 판정 — G74`. push 하고 `## G74 — REVIEW (견본)` 보고하고 멈춘다.
- 승인 뒤 나머지 13장: 같은 규격으로 대장 5(아그네스·이슈린·아르보렌·콘라트·힐데가르트) → 영웅 8(하이다·마르바·피오·이삭·에스벤·오필·이반·카르딘) 순서, 한 번에 또는 4–5장씩 push(NOTES 에 몇 번째 묶음인지).

## 총괄 (받기·등록)
```
python3 tools/art/receive.py sheet_captain_purifier-standee     # check_delivery + sheets.py --dry-run + review_<stem>.png
python3 tools/art/sheets.py art/inbox/sheet_captain_purifier-standee.png   # 통과하면 등록: sheet/captain/purifier, 게임 파일 sheet_captain_purifier.png + small (설정은 standee.json, 플래그 없음)
```
- 등록되면 코드 일 없음: `Sprites.standee`(목록·창 머리·의뢰 보고·파견 칩 `standeeFace`, 길드 홀 `'small'`)가 그 대장·영웅을 직업 시트보다 먼저 쓴다. 그림 보기 전투도 같은 시트를 쓰는데 `attack`·`hit` 칸이 없어 `Art.anim` 이 대기 칸으로 대신한다(기본인 상징 보기는 그대로).
- 등록 뒤 `node tools/art/requests.js --standee` 를 다시 돌려도 G74 항목은 남는다(대기 칸만 있는 시트는 「네 자세 시트 없음」으로 센다). G66 네 자세 시트가 등록되면 그 사람은 G74 에서 빠진다.
- 화면 확인: 용병단 탭 대장 줄·영웅 줄, 의뢰 보고, 길드 홀 낮·밤(512×192). 봇 md5 그대로(그림은 표시 전용).
- 시험: `python3 -m pytest tools/art/test_standee.py -q`(G74 벨로크 견본 이름 → `sheet/hero/belok`·게임 파일, phase3 와 이름 안 겹침).
