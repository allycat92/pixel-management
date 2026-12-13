# G76 — 엔딩 그림 3장: 제패 · 해방 · 패권의 시대 (GPT-Dots 그림, 견본 1장 먼저)

- 담당: **GPT** (`agent/gpt-qa` 세션, `docs/agents/GPT_QA_STANDING.md` 의 ART EXCEPTION — `G` 줄은 그림을 그리고 이 문서가 적은 납품 파일만 `art-inbox` 에 올린다). 배정: 클라우드 총괄.
- **주인 (2026-12-07):** 총괄 제안 「GPT 정지 그림: 그림 없는 엔딩 3장 → 지역 보스 출현 초상 12장」에 「2. 그렇게 해. 상태칩은 기호 그대로」. 모션 보류(12-05)와 상관없는 정지 그림이다.
- **순서: 견본 1장(제패 `event_end_conquest`) → `## G76 — REVIEW (견본)` 후 멈춤 → 총괄·주인 확인 → 나머지 2장(해방·패권의 시대).** 견본이 이 묶음의 화풍 기준이 되니 가장 공들인다.

## 왜

엔딩 다섯 가운데 구원(`event/savior`)·어둠(`event/darkness`)만 그림이 있다. 제패·해방·패권의 시대 엔딩 보고는 지금 이긴 세력의 깃발을 4배로 키워 보여 줄 뿐이다(`js/ui.js` 엔딩 보고, 1222행 근처).
코드 고리는 이미 만들었다(**통합 예정**): `event/end_<key>` 가 manifest 에 있으면 배너 아래 맨 위에 그 그림을 놓고, 이긴 세력의 깃발은 그 밑에 작게(2배) 둔다. 그림이 없으면 지금처럼 4배 깃발만 나온다. 그러니 **등록만 하면 화면에 나온다.**

## 각 엔딩의 뜻 (글 원문: `js/worlds/v2.js` `endings`, 규칙: `docs/world_v2/world_v2.md` §6)

| 엔딩 | 언제 | 화면 글이 말하는 것 | 그림이 보여 줄 것 |
|---|---|---|---|
| **제패** `conquest` (배너 「대륙의 제패」) | 재앙이 없고 한 세력이 영지 45/89곳 이상, 그 세력과 길드가 적대가 아닐 때. 드문 결말 | 「남은 세력들은 하나둘 사절을 보내 그 깃발 앞에 고개를 숙였습니다.」 세력별 한 줄(한 왕관 아래·빛의 성전·의회의 저울·북부의 겨울 …)과 길드의 자리(벗 / 연대기에 한 줄) | 정복된 수도 계단 위의 큰 깃발 하나, 그 앞에 무릎 꿇고 자기 깃발을 내려놓는 여러 나라 사절, 아래에 줄 선 군대. 이긴 쪽이 **열 세력 중 누구든** 될 수 있어 그림 하나를 모두가 쓴다 → **큰 깃발에 문장·읽히는 무늬 없음**(짙은 중간색 민무늬 천) |
| **해방** `liberation` (「해방」) | 전면전에서 반패권 연합이 패권국 수도를 함락 — 길드의 승리 | 「성문을 가장 먼저 넘은 것은 {길드}의 용병단」(또는 다른 세력이 열고 길드가 뒤따름). 「대륙은 한 깃발 아래 묶이지 않았습니다 … 「해방의 해」」 | 새벽, 패권국 수도의 부서진 성문으로 쏟아져 들어가는 여러 작은 깃발(색은 제각각, 문장 없음), 맨 앞 무리에 **길드 깃발 — 짙은 붉은 바탕에 은빛 늑대 머리**(`art/STYLE.md` 세계관 메모), 성벽 위 환호하는 사람들, 떨어지는 패권국의 큰 검은 깃발. 한 사람의 왕이 아니라 여럿 |
| **패권의 시대** `hegemony` (「패권의 시대」, 나쁜 엔딩) | 전면전에서 패권국이 영지 60%를 쥐거나 길드 본거지를 점령 | 「{길드}의 깃발은 내려졌고, 단원들은 이름을 바꾸고 흩어졌습니다. 「{표어}」 — 그 외침이 대륙의 법이 되었습니다.」 | 해 질 녘 한 제국 병사들이 차지한 길드 회관, 문 앞에 찢겨 짓밟힌 은빛 늑대 깃발, 비 오는 골목으로 빠져나가는 망토 쓴 옛 용병 몇, 광장 위 제국의 민무늬 검은 깃발(문장 없음 — 어느 세력이든 패권국이 될 수 있다). 무겁고 회색-붉은 빛 |

- 세력 설정·표어: `docs/world_v2/lore/final/factions.md`. 숨은 진실 경계: `docs/world_v2/SPOILERS.md` — 봉인·날개의 진실을 드러내는 상징은 넣지 않는다.
- 엔딩 그림에는 글자·숫자·지도 이름을 넣지 않는다(세력 이름은 화면 글이 말한다).

## 규격 — phase1 의 `event_*` 와 같다

- `art/STYLE.md` 「이벤트 그림」: **1536×864(16:9)로 그려 납품 → 게임 480×270**(`tools/art/process.py` 가 줄임), 영화 같은 먼 구도, 인물은 작게 여럿, **배경 꽉 채움(투명 아님)**, **약 48색**, 외곽선 `#1b1420`, 안티에일리어싱·그라데이션·글자·워터마크·UI 없음. 요청서 형식 기준: `art/requests/phase1.md` 「엔딩 — 대륙의 구원자」·「엔딩 — 암흑시대」.
- **화풍 기준(같은 손으로 보여야 한다)**: `assets/art/events/event_savior.png`·`event_darkness.png`(원본 `art/inbox/event_savior.png`·`event_darkness.png`). 둘과 한 줄로 놓았을 때 같은 시리즈의 엔딩 그림으로 읽혀야 한다. 구도·인물을 베껴 붙이지 않는다.
- 480×270 에서 읽혀야 한다: 가장 큰 깃발(제패)·부서진 성문과 늑대 깃발(해방)·짓밟힌 늑대 깃발(패권)이 한눈에 들어오게, 작은 세부보다 큰 덩어리와 빛.

## 파일 이름 (`art-inbox` 의 `art/inbox/`) → manifest id

| 순서 | inbox 파일 | manifest id | 나오는 곳 |
|---|---|---|---|
| **견본** | `event_end_conquest.png` | `event/end_conquest` | 제패 엔딩 보고 |
| 2 | `event_end_liberation.png` | `event/end_liberation` | 해방 엔딩 보고 |
| 3 | `event_end_hegemony.png` | `event/end_hegemony` | 패권의 시대 엔딩 보고 |

이 이름이 아니면 등록되지 않는다(`process.py` 는 `art/requests/phase*.json` 의 `file`·`id` 짝만 등록한다 — 이 묶음의 요청서 `art/requests/phase4.json` 은 **통합 예정**). 구원·어둠은 지금 그림(`event/savior`·`event/darkness`) 그대로다.

## 프롬프트 (요청서 `phase4.json` 과 같은 글, 그대로 써도 된다)

`event_end_conquest.png`
```
One great banner raised over the steps of a conquered capital at golden noon, envoys from many lands kneeling and laying down their own smaller banners before it, armies in ordered ranks below. The great banner has NO emblem or readable heraldry (plain cloth in a neutral deep colour) - the same picture serves every faction that can win. Triumphant but heavy, an empire being born. Wide 16:9 pixel art illustration in a 16-bit fantasy JRPG style, cinematic composition, limited palette (about 48 colors), clean pixel clusters, no anti-aliasing, no text, no watermark, no UI.
```

`event_end_liberation.png`
```
The gate of a hegemon's capital broken open at dawn, a coalition of many different small banners (mixed colours, no readable heraldry) pouring through, the silver wolf-head guild banner (silver wolf on dark red) among the first, townsfolk on the walls cheering, the hegemon's great dark banner falling. Hopeful, many flags, no single ruler. Wide 16:9 pixel art illustration in a 16-bit fantasy JRPG style, cinematic composition, limited palette (about 48 colors), clean pixel clusters, no anti-aliasing, no text, no watermark, no UI.
```

`event_end_hegemony.png`
```
The mercenary guild hall at dusk occupied by the soldiers of one empire, its silver wolf-head banner (silver wolf on dark red) torn down and trampled at the door, a few cloaked former mercenaries slipping away down a rainy alley, the empire's plain dark banner (no readable heraldry) hanging over the town square. Somber, grey-red light. Wide 16:9 pixel art illustration in a 16-bit fantasy JRPG style, cinematic composition, limited palette (about 48 colors), clean pixel clusters, no anti-aliasing, no text, no watermark, no UI.
```

## 납품 (`art-inbox` 의 `art/inbox/` 만)

1. **견본**: `event_end_conquest.png` (1536×864) + `art/inbox/review/g76_compare.png` — `event_savior`·`event_darkness`·새 그림을 480×270 으로 한 판(가로 한 줄 또는 세로 셋).
2. `art/inbox/NOTES.md` 에 `## G76 - ending illustrations (sample)`: 장마다 한 줄(무엇을 그렸나, 색 수, 480×270 에서 큰 깃발이 읽히는지 자체 판정) + `## 판정 — G76`. 시트 검사 도구(`check_delivery.py`)는 전투 시트용이라 이 묶음에는 돌리지 않는다 — 크기·색 수만 적는다.
3. push 하고 `docs/agents/reports/gpt-qa.md` 에 `## G76 — REVIEW (견본)`, 자기 브랜치 `queue.md` 줄을 REVIEW 로 바꾸고 **멈춘다.**
4. 견본이 통과하면 총괄이 이 줄을 다시 READY 로 열고 「나머지 2장」이라 적는다 → `event_end_liberation.png`·`event_end_hegemony.png` + `g76_compare.png` 를 다섯 장(구원·어둠·제패·해방·패권)으로 다시 만들어 같은 방식으로 REVIEW.

- 등록·manifest·`assets/` 는 총괄만(`python3 tools/art/process.py`). 게임 브랜치에 push 하지 않는다. 강제 push 없음.
- 막히면(그림 도구 한도 등) 끝낸 장까지 올리고 `## G76 — 막힘`.

## 다음

G76 이 끝나면(3장 등록) `G77-region-boss-alert-portraits` (지역 보스 출현 초상 12장, 견본 2 → 10) 가 열린다.
