# G77 — 지역 보스 출현 초상 12장 (GPT-Dots 그림, 견본 2장 먼저)

- 담당: **GPT** (`agent/gpt-qa`, ART EXCEPTION). 배정: 클라우드 총괄. **상태: 대기 — `G76-ending-illustrations` 가 끝난 뒤(3장 등록) 총괄이 READY 로 연다.**
- **주인 (2026-12-07):** 「2. 그렇게 해. 상태칩은 기호 그대로」 — 엔딩 그림(G76) 다음 지역 보스 출현 알림 초상 12장. 정지 그림이라 모션 보류(12-05)와 상관없다.
- **순서: 견본 2장(`boss_wheat` 고블린 왕 · `boss_wolfwood` 잿빛 늑대왕) → `## G77 — REVIEW (견본)` 후 멈춤 → 총괄·주인 확인 → 나머지 10장.** 사람 모양 하나·짐승 하나로 두 극을 먼저 본다.

## 왜

지역 보스가 나타나면(「재앙 출현」 알림) 그리고 쓰러지면(「토벌!」 알림) 큰 그림 칸에 지금은 그 보스 전투 시트의 대기 첫 칸을 빨간 상자 위에 키워 보여 준다(`js/ui.js` `openDialog` 의 `monsterPicture`). 재앙 수장(`portrait/boss/dead` 등)처럼 얼굴이 보이는 초상이 아니다.
코드 고리는 이미 만들었다(**통합 예정**): `openDialog` 가 `BOSSES` 에서 `r.enemy` 로 보스 키를 찾아 `portrait/boss/<key>` 가 있으면 그 초상(화면 약 96px)을, 없으면 지금처럼 시트 대기 칸을 보여 준다. 출현·토벌 두 알림이 같은 코드라 둘 다 바뀐다. **등록만 하면 화면에 나온다.**

## 규격 — 지금의 `portrait/boss/*` 와 같다

- `art/STYLE.md` 「초상화」: **1024×1024 로 그려 납품 → 게임 128×128**(`tools/art/process.py`), 흉상(머리·어깨가 칸을 채움), 몸은 살짝 왼쪽을 보는 3/4, **배경 투명**(안 되면 평평한 `#2a2033` — 후처리가 지운다), **약 32색**, 외곽선 `#1b1420`, 빛은 왼쪽 위, 평평한 셀 명암, 안티에일리어싱·그라데이션·글자·테두리 없음.
- **화풍 기준(같은 손)**: `assets/art/portraits/boss_beasts.png`·`boss_demons.png`·`boss_dead.png`(A15 견본)·`boss_blight.png`·`boss_scourge_star.png`(G68, 128px 에서 얼굴이 읽히게 다시 그린 것). 한 줄로 놓아 같은 시리즈로 보여야 한다.
- **128px(화면 96px)에서 한눈에 얼굴이 읽혀야 한다**(G68 교훈): 빛나는 눈 한 쌍(각 2px 이상, 아래 표의 눈 색)과 얼굴 윤곽을 그림 위쪽 1/2 안에, 몸·배경 덩어리는 얼굴보다 어둡게. 거대한 몸(점액·벌레·와이번)도 「얼굴이 있는 머리」가 중심이다.
- **모습 기준 = 이미 등록된 그 보스의 전투 시트**(같은 개체로 보여야 한다): 원화 `art/inbox/sheet_monster_<종 이름>.png`, 게임 크기 아래 표의 `assets/art/sheets/…`. 색은 `js/content.js` ENEMIES 팔레트(표의 16진수), 설정은 `js/content.js` `BOSSES` 의 `intro`·`outro`. 이미 있는 적 상징물(`ui/enemy_emblems`·`enemy_emblems_erden`)의 그 보스 칸과 같은 핵심 모양·색.
- 숨은 진실 경계: `docs/world_v2/SPOILERS.md`. 서리 거인 왕 위르겔은 거인왕 고르무드(재앙 수장, `boss_scourge_giant`)의 선봉 장수다 — 고르무드와 다른 얼굴로.

## 12장 — 파일 이름 · 키 · 모습

파일은 `art/inbox/boss_<key>.png` → manifest `portrait/boss/<key>`. **key 는 `js/content.js` `BOSSES` 의 키(영지 id)** 이고 재앙 키(beasts·demons·dead·blight·deep·scourge_*)와 겹치지 않는다. 다른 이름은 등록되지 않는다(요청서 `art/requests/phase4.json` — **통합 예정**).

| # | inbox 파일 | key | 보스 (종 / 개체 이름) | 기준 시트 (`sheet/monster/<종>`) | 모습 (ENEMIES 색 · BOSSES 글) |
|---|---|---|---|---|---|
| **견본 1** | `boss_wheat.png` | wheat | 고블린 왕 / 고블린 왕 그릭스 | `sheet/monster/고블린 왕` · `sheet_monster_goblin-king.png` | 동족보다 훨씬 큰 자칭 왕 고블린. 초록 피부 `#5a9a3a`(그늘 `#3a6a20`), 조잡한 금관·금 장식 `#d9a441`, 붉은 눈 `#d6455d`, 히죽 웃음, 풍차·곡물 창고 요새에서 주운 농기구 장비 |
| **견본 2** | `boss_wolfwood.png` | wolfwood | 잿빛 늑대왕 / 잿빛 늑대왕 그레이모 | `sheet/monster/잿빛 늑대왕` · `sheet_monster_ash-wolf-king.png` | 송아지만 한 잿빛 늑대 무리 우두머리. 털 `#6a6f78`(그늘 `#3c4048`), 흉터 난 주둥이, 드러난 송곳니, 붉은 눈 `#d6455d` |
| 3 | `boss_silverwood.png` | silverwood | 거미 여왕 / 거미 여왕 아라크네아 | `sheet/monster/거미 여왕` · `sheet_monster_spider-queen.png` | 수백 년 산 거대한 거미 여왕, 왕관 같은 볏. 보라 갑각 `#5a2a6a`(그늘 `#3a1a4a`, 밝은 면 `#9b6ad6`), 노란 눈 무리 `#f2c94c`, 두꺼운 거미줄 — 머리와 앞다리 흉상 |
| 4 | `boss_mist.png` | mist | 늪의 마녀 / 늪의 마녀 모르가나 | `sheet/monster/늪의 마녀` · `sheet_monster_swamp-witch.png` | 가시덤불의 유령 같은 마녀, 해진 이끼색 수의 `#5a8a4a`(그늘 `#3a5a2a`, 밝은 면 `#a7d26a`), 저주받은 안개·가시 덩굴, 노란 눈 `#f2c94c`, 원한 서린 표정 |
| 5 | `boss_oasis.png` | oasis | 모래 폭군 / 모래 폭군 사르칸 | `sheet/monster/모래 폭군` · `sheet_monster_sand-tyrant.png` | 두꺼운 갑옷 같은 갑각의 거대한 수컷 전갈. 핏빛 껍질 `#b0402a`(그늘 `#7a2418`, 밝은 면 `#e8a14f`), 치켜든 독침과 큰 집게, 노란 눈 `#f2c94c` — 머리와 집게 흉상. 재앙 수장 사하르(`boss_scourge_sand`)와 다른 개체 |
| 6 | `boss_frost.png` | frost | 서리 거인 왕 / 서리 거인 왕 위르겔 | `sheet/monster/서리 거인 왕` · `sheet_monster_frost-giant-king.png` | 거인왕 고르무드의 선봉 장수. 얼음 파랑 피부 `#7fb4dc`(그늘 `#4f84ac`, 밝은 면 `#e8f4ff`), 서리 낀 수염, 금 띠·장식 `#d9a441`, 흰 빛 눈, 눈보라 |
| 7 | `boss_graveyard.png` | graveyard | 무덤지기 기사 / 무덤지기 기사 알드릭 | `sheet/monster/무덤지기 기사` · `sheet_monster_grave-knight.png` | 녹슨 뼛빛 중갑 `#c8c0a8`(그늘 `#8a8270`)의 거구 기사, 바랜 청동 장식 `#b8862a`, 닫힌 투구 눈구멍의 차가운 청록 빛 `#7ed3c8`, 묘지 안개 |
| 8 | `boss_verna.png` | verna | 운하 대점액 / 운하 대점액 보글라스 | `sheet/monster/운하 대점액` · `sheet_monster_canal-slime.png` | 거룻배를 삼키는 집채만 한 탁한 청록 점액 `#4a8a8a`(그늘 `#2a5a5a`, 밝은 면 `#9ad8d0`), 속에 반쯤 삼킨 노·잔해, 노란 눈 둘 `#f2c94c`, 뚝뚝 떨어짐 — 위쪽 덩어리를 흉상처럼 |
| 9 | `boss_harpyrock.png` | harpyrock | 폭풍 하피 여왕 / 폭풍 하피 여왕 칼리나 | `sheet/monster/폭풍 하피 여왕` · `sheet_monster_storm-harpy-queen.png` | 폭풍 하피 여왕. 팔레트는 회보라 `#8a8aa8`(그늘 `#5a5a78`, 밝은 면 `#d0d0f0`)에 파랑 `#3a5a9c` 이지만 글은 「검은 깃털」 → **회색 깃털이 날개 끝으로 갈수록 검게**, 거친 볏, 노란 눈 `#f2c94c`, 뒤에 번개 |
| 10 | `boss_mossruin.png` | mossruin | 고목 트롤 / 고목 트롤 바르크룸 | `sheet/monster/고목 트롤` · `sheet_monster_elder-troll.png` | 나무껍질처럼 굳은 살갗의 늙은 거대 트롤. 이끼 초록 `#4a6a3a`(그늘 `#2e4a24`, 밝은 면 `#8aa85a`), 껍질 갈색 `#5a3a1e`, 어깨의 이끼·작은 고사리, 붉은 눈 `#d6455d`, 나무를 뿌리째 뽑는 힘 |
| 11 | `boss_wyverncliff.png` | wyverncliff | 붉은 와이번 어미 / 붉은 와이번 어미 이그라 | `sheet/monster/붉은 와이번 어미` · `sheet_monster_red-wyvern-mother.png` | 거대한 붉은 비늘 와이번 `#b0301e`(그늘 `#701a10`, 밝은 면 `#f2a14f`), 금 뿔 `#d9a441`, 하얗게 달아오른 눈, 벌린 턱 안의 불 — 머리와 목 흉상. 고룡 이그니스(`boss_beasts`)와 다른 얼굴 |
| 12 | `boss_saltflat.png` | saltflat | 소금 벌레 군주 / 소금 벌레 군주 카르막 | `sheet/monster/소금 벌레 군주` · `sheet_monster_salt-worm-lord.png` | 소금 결정이 껍질처럼 굳은 거대 벌레 `#e8e4d8`(그늘 `#a8a49a`), 둥근 이빨 고리, 작은 붉은 눈 `#d6455d`, 하얀 소금 평원을 뚫고 솟음 — 머리 흉상 |

## 프롬프트 틀 (요청서 `phase4.json` 과 같은 꼬리)

장마다 위 「모습」 칸을 영어로 앞에 쓰고 뒤에 이 꼬리를 붙인다.
```
<name and look>, bust, menacing. Pixel art portrait in a 16-bit fantasy JRPG style. Bust shot (head and shoulders), facing slightly to the left, three-quarter view. Limited palette (about 32 colors), clean dark outline (#1b1420), flat cel shading with light from the top-left, no anti-aliasing, no gradients, no text, no watermark, no frame. Transparent background (if transparency is not possible, use a flat #2a2033 background).
```

## 납품 (`art-inbox` 의 `art/inbox/` 만)

1. **견본**: `boss_wheat.png`·`boss_wolfwood.png` (1024×1024) + `art/inbox/review/g77_compare.png` — 새 초상 2 + `boss_beasts`·`boss_demons`·`boss_dead` 를 128px 한 줄, 4배 한 줄, 그리고 각 새 초상 옆에 그 보스 시트 대기 첫 칸(게임 크기).
2. `art/inbox/NOTES.md` 에 `## G77 - region boss portraits (sample)`: 장마다 한 줄(누구, 색 수, 128px 에서 눈·얼굴이 읽히는지 자체 판정, 시트와 다른 점) + `## 판정 — G77`.
3. push 하고 `docs/agents/reports/gpt-qa.md` 에 `## G77 — REVIEW (견본)`, 자기 브랜치 `queue.md` 줄을 REVIEW 로 바꾸고 **멈춘다.**
4. 견본이 통과하면 총괄이 줄을 다시 열고 「나머지 10장」이라 적는다 → 표 3–12 + `g77_compare.png` 를 12장 전부로 다시 만들어 같은 방식으로 REVIEW. 한도로 막히면 끝낸 장까지 올리고 `## G77 — 막힘`.

- 등록·manifest·`assets/` 는 총괄만(`python3 tools/art/process.py`). 게임 브랜치 push·강제 push 없음. 전투 시트(`sheet/monster/*`)는 건드리지 않는다.
