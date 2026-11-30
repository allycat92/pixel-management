# G54 — 기호 전투 보기의 유닛 아이콘 (GPT 그림)

**주인 (2026-11-30):** 기호 보기는 방향에 맞다. 「유닛 아이콘을 좀 더 분별력 있게 만들어 줘. 이 부분에서 그래픽 담당을 좀 써먹어도 좋을 것 같아.」
지금은 원 안에 코드로 그린 선 기호(근접·원거리·마법·치유 넷)뿐이라 직업·괴물 종류가 구별되지 않는다. 지금 모습: 게임 관전 화면의 「기호 보기」(`python3 tools/serve.py` → 의뢰 출격 → 관전).

## 그릴 것 (11종 × 두 크기)
원(아군 파랑·적 빨강, 괴물은 마름모, 보스는 육각형) **안에** 들어갈 흰 기호. 원 색은 코드가 칠하므로 아이콘은 **흰색(#ffffff) 한 색 + 1px 어두운 테두리(#0b0f14)**, 배경 투명. 작은 크기에서도 한눈에 구별되는 실루엣이 중요하다(세부보다 모양).

| key | 무엇 | 떠올릴 모양(예시일 뿐) |
|---|---|---|
| `warrior` | 전사 | 곧은 검 |
| `rogue` | 도적 | 짧은 단검 두 자루 / 가면 |
| `archer` | 궁수 | 활과 화살 |
| `mage` | 마법사 | 별이 박힌 지팡이 / 마법 구슬 |
| `cleric` | 성직자 | 성표(십자·태양 문양) |
| `grunt` | 괴물: 보통 졸개 | 몽둥이·뾰족 귀 |
| `beast` | 괴물: 짐승 | 송곳니·발톱 자국 |
| `brute` | 괴물: 덩치 | 큰 주먹·도끼 |
| `armored` | 괴물: 단단함 | 투구·방패 |
| `caster` | 괴물: 원거리 술사 | 눈·불꽃 |
| `blob` | 괴물: 물렁한 덩어리 | 방울·점액 |

- 크기 두 가지: **16×16**(보통 유닛) 과 **24×24**(대장·보스). 같은 그림을 줄이지 말고 크기마다 맞춰 찍는다.
- 남의 아이콘 세트를 가져오거나 베끼지 않는다.

## 납품 (art-inbox 브랜치만)
- `art/inbox/ui/sym/icons16.png` — 16×16 칸 11개를 위 표 순서로 가로 한 줄(176×16).
- `art/inbox/ui/sym/icons24.png` — 24×24 칸 11개 가로 한 줄(264×24).
- 확인용 8배 확대 `icons16_x8.png`, `icons24_x8.png`, 그리고 파랑·빨강 원 위에 얹어 본 미리보기 한 장 `preview_on_circles.png`.
- `art/inbox/NOTES.md` 에 「ui/sym」 절을 적고 멈춘다. 좋고 나쁨은 주인이 판단한다.

## FIX 1 (11-30, 주인) — 직업마다 아이콘 하나, 단계까지 보이게

주인: 「세분화라는 게 직업별로 단계까지 파악 가능하게 해서 개별 직업마다 아이콘이 따로 있기를 원한 건데. 몬스터 쪽만 색상 등으로 대강 구분하게 하고.」
- **괴물 6종 아이콘은 쓰지 않는다**(괴물은 코드가 종류별 색으로 구분). 이미 그린 것은 두어도 된다.
- **기본 직업 5종(warrior·rogue·archer·mage·cleric)은 이번 납품 그대로 쓴다.**
- **새로 그릴 것: 상급 10 + 최종 20 = 30종.** 같은 계통은 기본 직업의 실루엣을 바탕으로 한 가지씩 더해, 계통이 한눈에 보이고 직업끼리는 확실히 다르게.
- 단계(기본·상급·최종)는 코드가 원 테두리의 점으로 표시한다(기본 0·상급 1·최종 2) — 아이콘 안에 단계 표시를 넣지 않는다.

| 기본 | 상급 | 최종 |
|---|---|---|
| warrior 전사 | paladin 성기사 | guardian 수호기사 · crusader 성전사 |
| | swordmaster 검성 | swordsaint 검신 · berserker 광전사 |
| archer 궁수 | ranger 레인저 | pathfinder 대륙 순찰자 · beastcaller 야수 사냥꾼 |
| | sniper 저격수 | skyarcher 천궁 · arbalest 노궁 대장 |
| mage 마법사 | elementalist 원소술사 | archmage 대마도사 · stormmage 뇌우술사 |
| | warder 결계술사 | sealmaster 봉인술사 · chronomancer 시간술사 |
| cleric 성직자 | highpriest 대사제 | saint 성자 · oracle 신탁자 |
| | battlepriest 전투사제 | inquisitor 심판관 · templar 성당 기사 |
| rogue 도적 | assassin 암살자 | nightblade 무영 · poisoner 독술사 |
| | thief 대도 | phantom 괴도 · smuggler 밀수왕 |

- 크기·색·형식은 위와 같다(16×16 과 24×24, 흰 한 색 + 1px `#0b0f14` 테두리, 투명 배경).
- 납품: `art/inbox/ui/sym/class16.png`(16×16 칸 30개, 위 표를 왼쪽 위부터 행 순서대로 — paladin, guardian, crusader, swordmaster, swordsaint, berserker, ranger, …, thief, phantom, smuggler — 가로 한 줄 480×16), `class24.png`(720×24), 8배 확인본, 그리고 기본 5종과 함께 계통별로 늘어놓은 미리보기 `preview_tree.png`(계통 10줄 × 기본·상급·최종).
- 대장·영웅 고유 직업(40개)은 이번에 그리지 않는다(주인이 첫 결과를 본 뒤 정한다).
