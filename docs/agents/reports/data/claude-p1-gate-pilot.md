# P1 사전 측정 (Claude, 5cab8b8d 임시 사본, 봇에 관측 필드·SIM_OATH_CAL 만 추가 — 게임 규칙 불변)

재현: `SIM_JSON=1 SIM_OATH=1 SIM_WORLD=2 SIM_RESOLVE=battle SIM_OATH_CAL=<재앙> node tools/sim/bot.js 12 365` (기본 정책은 oathSeals()[0] = beasts)

| 서약 재앙 | 판 | 문 형태 | 엔딩 | 서약 후 승리 일수 최소/중앙/최대 |
|---|---:|---|---|---|
| beasts | 12 | {'heavencrown': 12} | {'dark_victory': 12} | 91/94/218 |
| demons | 12 | {'heavencrown': 12} | {'dark_victory': 12} | 89/93/98 |
| dead | 12 | {'heavencrown': 12} | {'dark_victory': 12} | 91/93/100 |
| blight | 12 | {'heavencrown': 12} | {'dark_victory': 12} | 91/94/109 |
| deep | 12 | {'heavencrown': 12} | {'dark_victory': 12} | 92/94/98 |

## 문 열린 날 교단·왕국 국력(strength)·영지 수 (beasts, 시드 1–24, 365일)

| 시드 | 문 열린 날 | 재앙 대두 중 | 형태 | 교단 국력/영지 | 왕국 국력/영지 | 엔딩 | 보급 승 |
|---:|---:|---|---|---|---|---|---:|
| 1 | 119 | - | heavencrown | 78/11 | 107/22 | dark_victory | 5 |
| 2 | 63 | beasts | heavencrown | 67/10 | 95/15 | dark_victory | 3 |
| 3 | 119 | beasts | heavencrown | 멸망 | 86/20 | dark_victory | 12 |
| 4 | 79 | beasts | heavencrown | 76/11 | 93/14 | dark_victory | 5 |
| 5 | 119 | - | heavencrown | 80/14 | 122/27 | dark_victory | 5 |
| 6 | 41 | beasts | heavencrown | 63/7 | 89/14 | dark_victory | 5 |
| 7 | 50 | beasts | heavencrown | 64/6 | 92/15 | dark_victory | 7 |
| 8 | 33 | beasts | heavencrown | 73/9 | 87/13 | dark_victory | 9 |
| 9 | 61 | beasts | heavencrown | 56/7 | 103/18 | dark_victory | 6 |
| 10 | 119 | - | heavencrown | 76/13 | 121/27 | dark_victory | 7 |
| 11 | 42 | beasts | heavencrown | 59/9 | 86/15 | dark_victory | 10 |
| 12 | 55 | beasts | heavencrown | 62/11 | 94/15 | dark_victory | 8 |
| 13 | 31 | beasts | heavencrown | 72/8 | 82/13 | dark_victory | 4 |
| 14 | 72 | beasts | heavencrown | 76/10 | 85/15 | dark_victory | 6 |
| 15 | 61 | beasts | heavencrown | 70/11 | 94/16 | dark_victory | 7 |
| 16 | 75 | beasts | heavencrown | 68/11 | 94/20 | dark_victory | 5 |
| 17 | 119 | - | heavencrown | 63/11 | 107/22 | dark_victory | 8 |
| 18 | 38 | beasts | heavencrown | 72/7 | 88/16 | dark_victory | 6 |
| 19 | 67 | beasts | heavencrown | 69/10 | 94/16 | dark_victory | 6 |
| 20 | 119 | - | heavencrown | 90/19 | 117/24 | dark_victory | 6 |
| 21 | 41 | beasts | heavencrown | 58/7 | 93/14 | dark_victory | 10 |
| 22 | - | - | - | - | - | bankrupt | 4 |
| 23 | 119 | - | heavencrown | 90/15 | 104/19 | dark_victory | 3 |
| 24 | 81 | beasts | heavencrown | 64/10 | 97/16 | dark_victory | 6 |
