# A3 — 새 대장 6명 초상화 (Antigravity, 최종 그림)

**주인 (2026-12-04):** 「새 대장유닛 초상화도 발주시켜놓고.」
새로 들어간 교단·엘프 대장 6명은 초상화가 없어 지금은 코드로 만든 대체 얼굴이 나온다. 다른 대장 33명과 **같은 화풍**(16비트 JRPG 도트 초상, `art/STYLE.md` 「초상화」)으로 그린다.

## 그릴 것 — 요청서 `art/requests/phase1.md` 「용병대장 초상화」 절의 맨 뒤 6명

| 파일 (`art/inbox/`) | 대장 | 직업 | 편 |
|---|---|---|---|
| `captain_purifier.png` | 레오폴트 — 정화의 불꽃 | 성화 마도사 (mage) | 성광 교단 |
| `captain_censer.png` | 아그네스 — 향로를 든 척후 | 성전 척후 (rogue) | 성광 교단 |
| `captain_crusader.png` | 콘라트 — 성전 기사단장 | 성전 기사 (warrior) | 성광 교단 |
| `captain_arbalest.png` | 힐데가르트 — 성녀의 샘 파수대장 | 성광 석궁수 (archer) | 성광 교단 |
| `captain_mooncaller.png` | 이슈린 — 달빛 샘의 무녀 | 달의 무녀 (cleric) | 은빛 숲 엘프 |
| `captain_rootkeeper.png` | 아르보렌 — 세계수의 뿌리지기 | 뿌리지기 (warrior) | 은빛 숲 엘프 |

- 얼굴·머리·옷·무기와 **16진수 색은 요청서 문장 그대로** 지킨다(게임의 작은 도트와 같은 사람으로 보여야 한다).
- 화풍 맞추기: 먼저 `assets/art/portraits/captain_saintknight.png`(교단)·`captain_inquisitorlord.png`(교단)·`captain_elfwarden.png`(엘프)를 128px 그대로와 4배로 보고, 선 굵기·명암 단계·색 수·얼굴 크기를 맞춘다. 6장을 그 셋과 한 줄로 놓았을 때 한 사람이 그린 것처럼 보여야 한다.
- 크기: 1024×1024 로 그려 납품하면 `tools/art/process.py` 가 128×128·32색으로 줄인다(직접 128×128 도트로 찍어도 된다 — 그때는 32색 이내). 가슴 위, 약간 왼쪽을 향한 3/4, 왼쪽 위 빛, 외곽선 `#1b1420`, **배경 투명**(안 되면 단색 `#2a2033`).
- 글자·서명·테두리 없음. 남의 그림을 가져오거나 베끼지 않는다. NovelAI 그림은 최종으로 쓸 수 없다(초안만).

## 납품
- `art-inbox` 브랜치의 `art/inbox/` 에만: 위 6개 PNG + 비교 한 장 `art/inbox/review/a3_portraits_compare.png`(새 6장 + 기존 셋을 128px 한 줄, 그 아래 4배 한 줄).
- `art/inbox/NOTES.md` 에 `## A3 - new captain portraits` 절: 장마다 한 줄(무엇을 지켰나·바꾼 것), `## 판정 — A3` (결과·본 방법·남은 걱정).
- push 하고 `## A3 — REVIEW` 보고 후 멈춘다. 총괄이 받아 `process.py` 로 등록하고, 주인이 보고 고른다.
