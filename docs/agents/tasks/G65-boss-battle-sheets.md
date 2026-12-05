# G65 — 보스 전투 그림 18장 (GPT-Dots, A16 견본 바탕)

**주인 (2026-12-05):** 「안티그래비티쪽에 시안을 요청하듯 발주하고 GPT쪽에서 견본 바탕으로 작업하게 해줘」. **시작 조건: A16 견본 승인 뒤**(이 줄이 READY 일 때).
규격·자·납품·자체 검사는 `docs/agents/tasks/A16-battle-sheet-samples.md` 그대로. 화풍은 A16 견본 셋과 NOTES 「A16」 화풍 메모를 따른다. 짐승·괴물형은 `잿빛 늑대왕` 견본(2×2), 사람형은 `망자왕 할바르` 견본(1×4).
파일 이름 `art/inbox/sheet_monster_<이름>.png`(이름은 아래 그대로 — 게임 ENEMIES 키).

| 이름 | 종류 | 형식 | 모습 기준 |
|---|---|---|---|
| 무덤지기 기사 | 지역 보스 (armored) | 1×4 사람형 | erden 칸 29 (녹슨 흉갑·묘지 등불), 색은 `js/content.js` ENEMIES |
| 운하 대점액 | 지역 보스 (blob) | 2×2 | erden 칸 30 |
| 폭풍 하피 여왕 | 지역 보스 (beast) | 2×2 (`phase3/monster_harpy` 배치) | erden 칸 31 |
| 고목 트롤 | 지역 보스 (brute) | 2×2 (`phase3/monster_frost-troll` 배치) | erden 칸 32 |
| 붉은 와이번 어미 | 지역 보스 (caster) | 2×2 | erden 칸 33, `sheet_monster_가고일` 보다 큼 |
| 소금 벌레 군주 | 지역 보스 (brute) | 2×2 | erden 칸 34 |
| 고블린 왕 · 거미 여왕 · 늪의 마녀 · 모래 폭군 · 서리 거인 왕 | 옛 지역 보스 | 사람형은 1×4, 나머지 2×2 | `ui/enemy_emblems` 의 그 칸 + 같은 종류 일반 시트(고블린·거대 거미·서리 트롤)보다 크게 |
| 고룡 이그니스 · 마왕 베르녹스 | 재앙 수장 | 2×2 / 1×4 | `assets/art/portraits/boss_beasts.png`·`boss_demons.png` |
| 썩은 뿌리 모르그라스 · 가라앉은 왕 탈라쿤 · 천 개의 침 여왕 사하르 · 거인왕 고르무드 · 이름 없는 별의 그림자 | 재앙 수장 | 형태에 맞게 | `assets/art/portraits/boss_<blight·deep·scourge_sand·scourge_giant·scourge_star>.png` |

- 지역 보스 이름이 A11 글로 바뀌어도 **파일 이름은 위 게임 키 그대로**. (A11 반영 12-05: 종 이름 = 게임 키는 그대로, 개체 이름만 붙음 — 잿빛 늑대왕 그레이모 · 무덤지기 기사 알드릭 · 운하 대점액 보글라스 · 폭풍 하피 여왕 칼리나 · 고목 트롤 바르크룸 · 붉은 와이번 어미 이그라 · 소금 벌레 군주 카르막)
- 재앙 수장은 게임에서 크기 3(가장 큼)이다 — 견본 할바르와 같은 배율로 그리면 엔진이 키운다. 초상과 같은 색·같은 핵심 모양.
- 납품: 장마다 시트 + `art/inbox/review/g65_preview.png`(게임 크기 비교) + NOTES `## G65`(장마다 CHECK·DEVIATIONS) + `## 판정 — G65`. 많으면 6장씩 나눠 push 해도 된다(NOTES 에 몇 번째 묶음인지).
