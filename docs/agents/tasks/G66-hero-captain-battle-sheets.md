# G66 — 새 영웅 9 + 새 대장 6 전투 그림 (GPT-Dots, A16 견본 바탕)

> **⏸ 보류 (주인 2026-12-05): 「모션 그래픽쪽은 일단 버려두고, 아이콘 시뮬레이션 위주로 게임이 완성되고부터 나머지를 건드려도 건드리는걸로」.** 게임 완성 뒤 다시 연다.

**시작 조건: A16 견본 승인 뒤.** 규격은 `A16-battle-sheet-samples.md`, 화풍은 A16 의 `sheet_hero_torbi` 견본과 화풍 메모. 모두 1×4 사람, 자는 아래 꾸러미의 `guide_strip.png`. 모습은 등록된 초상(`assets/art/portraits/`)과 게임 색(`js/classes.js` HERO_CLASSES·CAPTAIN_CLASSES 의 outfit·accent). 파일 `art/inbox/sheet_hero_<key>.png` / `sheet_captain_<key>.png`.

| 파일 key | 누구 | 무기 (초상·글에서) | 자로 쓸 꾸러미 |
|---|---|---|---|
| hero_haida | 하이다 — 초원 매사냥꾼 | 활 (어깨의 매는 대기 자세만, 공격 땐 날아올라 몸 밖으로 나가지 않게 등 뒤) | captain_huntress |
| hero_morga | 모르가 — 늪의 산파 마녀 | 뼈 피리를 지팡이처럼 | captain_hedgemage |
| hero_pio | 피오 — 현상금 사냥꾼 | 단검 | captain_fixer |
| hero_isaac | 이삭 — 전투 수도사 | 쇠 염주 감은 맨주먹 | captain_fixer (맨손) |
| hero_belok | 벨로크 — 작살 사냥꾼 | 고래 작살(창) | captain_lancer |
| hero_esben | 에스벤 — 설원 룬 새김꾼 | 룬 돌판 + 끌 | captain_tactician |
| hero_ophil | 오필 — 궁정 연금술사 | 물약 병(던지기) | captain_fieldmedic |
| hero_ivan | 이반 — 백발 검객 | 이 빠진 장검 한 자루 | captain_blademaster |
| hero_kardin | 카르딘 — 잿빛 용 사냥꾼 | 용뼈 쇠뇌 | captain_huntress |
| captain_purifier | 레오폴트 — 성화 마도사 | 해 원반 지팡이 + 손바닥 불꽃(불꽃은 몸에 붙은 작은 것만) | captain_hedgemage |
| captain_censer | 아그네스 — 성전 척후 | 단검 + 작은 향로 | captain_fixer |
| captain_crusader | 콘라트 — 성전 기사단장 | 장검 + 태양 문장 대방패 | captain_ironwall |
| captain_arbalest | 힐데가르트 — 성광 석궁수 | 성광 석궁 | captain_huntress |
| captain_mooncaller | 이슈린 — 달의 무녀 | 초승달 지팡이 | captain_tactician |
| captain_rootkeeper | 아르보렌 — 뿌리지기 | 나무뿌리 철퇴 | captain_ironwall (무기만 철퇴로) |

- 달리기·걷기 칸은 그리지 않는다(모션 멈춤, 엔진이 대신). 자세 넷만.
- 납품: 시트 + `art/inbox/review/g66_preview.png`(게임 크기, 초상 옆) + NOTES `## G66` / `## 판정 — G66`. 5장씩 나눠 push 해도 된다.
