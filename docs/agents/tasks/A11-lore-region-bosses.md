# A11 — 지방 재앙 괴물 8종 글 (Antigravity, 글만) — 초안, 주인 승인 대기

**아직 대기열에 올리지 않음.** 주인이 `docs/plans/2026-12-05_region_bosses.md` §5 에 답하면 총괄이 queue 에 READY 로 올린다.
- 시안: `docs/plans/2026-12-05_region_bosses.md` (§3.1 표, §3.3 겹침 정리). 정본 대조는 A7·A8 과 같다(`docs/LORE*`, `docs/world_v2/`, `docs/world_v2/lore/final/`).
- 게임 코드 수정 없음. 그림 없음 (적 상징물 8칸은 한도 풀린 뒤 따로).

## 할 일
1. **새 보스 8종** (시안 §3.1 #1–8): 보스마다
   - 이름(「○○ 이름」 꼴, 지금 다섯처럼 종 + 고유 이름, 12자 안), 의뢰 제목(16자 안)
   - 등장 글 `intro` 1–2문장: 누가 왜 길드를 찾는지 (그 지방 주인 세력·주민과 잇기)
   - 토벌 글 `outro` 1문장, `{guild}` 쓸 수 있음
   - 보상 전설 장비 이름 1개 (기반: 시안 표의 유형에 맞게 sword/bow/staff/dagger/mace/plate/leather/robe/ring/amulet 중 하나 적기)
   - 대재앙(봉인) 수장과 이어지면 한 줄로 (숨은 진실은 드러내지 않기)
2. **겹침 정리 글** (시안 §3.3): 위르겔(고르무드의 선봉)·사르칸(사하르 부재 중 오아시스를 쥔 전갈) intro/outro 새 글, 거미 여왕·늪의 마녀 intro 를 지도 지명(거미 골짜기·마녀의 가시덤불)과 맞춘 글.

## 납품 (`agent/antigravity`)
- `docs/agents/reports/antigravity/a11/region_bosses.md`, 보스마다:
  ```
  ### kingswood / 외눈 멧돼지 왕
  - 이름: … / 의뢰 제목: … / 보상: <기반> 「…」
  - intro: …
  - outro: …
  ```
