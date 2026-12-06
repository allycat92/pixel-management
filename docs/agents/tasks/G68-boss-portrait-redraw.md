# G68 — 재앙 수장 초상 2장 다시 그리기: 썩은 뿌리 모르그라스 · 이름 없는 별의 그림자 (GPT-Dots 그림)

**주인 (2026-12-05):** G64 로 등록한 `boss_blight`·`boss_scourge_star` 는 얼굴이 거의 없는 덩어리로 보인다는 총괄 메모에 「뽑아야지」 — 두 장을 다시 그린다.
지금 그림: `assets/art/portraits/boss_blight.png`(이끼 덮인 나무 더미, 얼굴·눈 없음), `assets/art/portraits/boss_scourge_star.png`(보라 결정 갑옷 덩어리, 얼굴 자리가 비어 읽히지 않음).

## 규격 — G64 와 같다
- 규격·크기·투명·파일 이름은 `docs/agents/tasks/A15-calamity-portraits-events.md` §1 그대로(1024 로 그려 128 로 줄임). 화풍 기준은 `assets/art/portraits/boss_dead.png`(A15 견본)·`boss_beasts.png`·`boss_demons.png` — 같은 손으로 보여야 한다.
- **무엇을 고치나: 128px 에서 한눈에 「이것이 이 수장의 얼굴」이 읽혀야 한다.** 빛나는 눈 한 쌍(각 2px 이상, 스팟 색)과 얼굴 윤곽(이마·턱·입 또는 그에 해당하는 형태)을 화면 위쪽 1/2 안에 둔다. 몸·배경 덩어리는 그보다 어둡게 눌러 얼굴이 가장 밝은 대비가 되게.
- 실루엣은 `boss_beasts`·`boss_demons` 처럼 머리·어깨가 칸을 채우는 흉상 구도.

| 파일 (`art/inbox/`) | 누구 | 모습 기준 | 색 |
|---|---|---|---|
| `boss_blight.png` | 썩은 뿌리 모르그라스 (「세계수의 그림자」) | 세계수 그루터기 밑에서 솟은 검은 뿌리가 얽혀 만든 거대한 얼굴: 뒤틀린 나무 껍질 이마, 옹이 구멍 속에서 빛나는 연두 눈, 뿌리 가닥이 수염·턱처럼 늘어짐, 머리 위로 시든 가지 관. 이끼·포자는 가장자리에만 | M `#3a4a14` · D `#22300a` · L `#6a7a2a` · A `#4a3218` · 눈 `#b5d43a` (A15 표) |
| `boss_scourge_star.png` | 이름 없는 별의 그림자 (「떨어진 별」) | 별의 서고에 떨어진 별의 파편이 드리운 그림자: 사람 형태를 흉내 낸 그림자 몸, 얼굴은 금 간 별 파편 가면(차갑게 빛나는 흰-보라 균열 사이로 눈 두 점), 머리 둘레로 작은 별빛 점들. 해가 떠도 짧아지지 않는 그림자 — 아래로 갈수록 몸이 길게 녹아내림 | `js/worlds/v2.js` 그 세력 줄: color `#2a2a5a` · accent(빛) `#c8c8ff` |

- 숨은 진실 금지(`docs/world_v2/SPOILERS.md`): 별의 그림자에 사람 이름·얼굴(특정 인물)을 넣지 않는다 — 「이름 없는」 그대로.

## 납품 (`art-inbox` 의 `art/inbox/` 만)
- 위 2장 + `art/inbox/review/g68_compare.png`: 옛 그림 2 · 새 그림 2 · `boss_dead`·`boss_beasts`·`boss_demons` 를 128px 한 줄, 4배 한 줄.
- 납품 전 `python3 tools/art/check_delivery.py <png>` RESULT 줄을 NOTES 에.
- `art/inbox/NOTES.md` 에 `## G68`(장마다 무엇을 바꿨나 한 줄 + 128px 에서 눈·얼굴이 읽히는지 자체 판정) + `## 판정 — G68`. push 하고 REVIEW 보고. 등록은 총괄(같은 키 `portrait/boss/blight`·`scourge_star` 를 덮어씀).
