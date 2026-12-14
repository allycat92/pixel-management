# C69 — 출격 편성 QoL: 「추천 편성」 + 「지난 편성」 버튼 (Claude P5 파트 2 기반)

- **기준 브랜치**: `origin/agent/codex-c68` (C68 직후 착수)
- **납품 브랜치**: `origin/agent/codex-c69`
- **담당**: Codex
- **참고 설계**: `origin/claude/project-thread-kny3rk:docs/agents/reports/claude-p5-battle-report-and-qol-spec.md` 파트 2 (B안 추천 편성 + A1 세션 메모리 지난 편성)
- **제약**: `js/ui-tabs.js` 및 `css/style.css` **UI 전용 변경**. 엔진 상태·저장 스키마·난수·`localStorage`는 절대 건드리지 않는다. 주인 12-03 결정에 따라 `band`·승산(`R`)을 화면에 노출하거나 선택 기준으로 쓰지 않는다.

## 필수 구현 사항

1. **「추천 편성」 버튼 (클릭 시에만 동작, 창 열 때 자동 덮어쓰기 금지)**
   - 출격 모달 목록 위 고정 줄에 `.btn.small.guard` 버튼 배치(390px에서 목록 스크롤과 무관하게 상시 노출, 높이 ≥ 36px).
   - 말풍선(`title`, 총괄 Gemini 확정): `지금 보낼 수 있는 용병단 가운데 전력이 높은 순으로 칸을 채웁니다. 탈진한 단원은 넣지 않습니다.`
   - 동작 규칙:
     - 이야기 의뢰면 영웅이 속한 직속 용병단을 먼저 고정하고 나머지 칸을 채운다.
     - 출격 중·부상·탈진(피로 80 이상)·외부 거절 용병단은 제외.
     - 가용 용병단 중 전력(`unitsPower` / `ownCompanyPower`) 높은 순으로 허용 칸 수까지 선택(사천왕 4칸도 센 순 그대로).
     - 클릭 시 토스트(총괄 Gemini 확정): `추천 편성: 용병단 N개를 골랐습니다` (선택 가능한 단이 없으면 안내 토스트).

2. **「지난 편성」 버튼 (A1, 세션 메모리 전용)**
   - `js/ui-tabs.js` 모듈 변수 `const lastPick = new Map()` (키: `c.campaign ? 'campaign' : c.type`).
   - 「출격!」 클릭 시 현재 `units()`를 저장하고, `Game.load()` / 새 게임 시 `lastPick.clear()`로 비운다.
   - 해당 키가 있을 때만 추천 편성 옆에 「지난 편성」 버튼 표시. 클릭 시 현재 가용한 용병단·단원만 필터링해 복원, 하나도 남지 않으면 토스트 `지난 편성을 지금은 쓸 수 없습니다`.

3. **검증 기준**
   - `node tools/sim/verify_all.js --quick` 전체 통과 (MD5 3종 **바이트 동일** 유지).
   - 새 코드에 `band` / `.R` 노출 0 확인, 390px / 1280px 가로 넘침 0.
   - 납품 후 `origin/agent/codex`의 `docs/agents/queue.md`를 `REVIEW`로 갱신.
