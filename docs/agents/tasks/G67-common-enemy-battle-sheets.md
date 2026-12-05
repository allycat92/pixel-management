# G67 — 그림 없는 일반 적 전투 그림 (GPT-Dots, A16 견본 바탕)

**시작 조건: G65 를 낸 뒤**(보스가 먼저). 규격은 `A16-battle-sheet-samples.md`, 화풍은 A16 견본·화풍 메모와 이미 있는 일반 적 시트 10장(`assets/art/sheets/sheet_monster_*.png` — 고블린·산적·들늑대·해골 병사 등)과 한 손으로 보이게. 파일 `art/inbox/sheet_monster_<이름>.png`. 모습 기준은 그 적의 상징물 칸(`ui/enemy_emblems`·`enemy_emblems_erden`, 키 목록 `js/battle_symbols.js` ENEMY_EMBLEMS·ENEMY_EMBLEMS_ERDEN)과 ENEMIES 색(`js/content.js`, `js/worlds/v2.js` addEnemies).

순서(전투에 자주 나오는 것부터, 한 번에 8장씩 push):
1. 오크 · 리자드맨 · 숲 트롤 · 늪 슬라임 · 와이번 · 설인 · 전갈 거인 · 미믹
2. 마족 전사 · 지옥견 · 데스 나이트 · 리치의 망령 · 임프 · 마계 기사 · 구울 · 서리 망령
3. 얼음 리치 · 서리 거인 · 뒤틀린 나무정령 · 포자 괴물 · 독 덩굴 · 거미 여왕의 새끼 · 익사자 · 모래 벌레
4. 바다뱀 · 심해 어인 · 크라켄 촉수 · 세이렌 · 별똥 정령

- 사람형(오크·리자드맨·마족 전사·데스 나이트·마계 기사·구울·익사자·심해 어인·세이렌 등)은 1×4, 나머지 2×2. 작은 적은 사람과 같은 칸 80, 큰 적(트롤·거인·와이번·바다뱀 등)은 칸 112.
- 납품마다 `art/inbox/review/g67_<n>_preview.png` + NOTES `## G67 (n/4)` / `## 판정 — G67 (n/4)`.
