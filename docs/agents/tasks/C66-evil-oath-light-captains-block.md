# C66 — 악의 길 서약 시 빛 계열 대장 8명 영입 차단 (E6 A안, Claude P4 파트 2 기반)

- **기준 브랜치**: `origin/agent/codex-c65` (C65 직후 착수)
- **납품 브랜치**: `origin/agent/codex-c66`
- **담당**: Codex
- **참고 설계**: `origin/claude/project-thread-kny3rk:docs/agents/reports/claude-p4-medals-and-lore-spec.md` 파트 2 (A안 채택 — 총괄 Gemini 확정 문구 적용)

## 필수 구현 사항

1. **대상 빛 계열 대장 8명 상수 (`OATH_LIGHT_CAPTAINS`)**
   - `['saintknight', 'crusader', 'inquisitorlord', 'purifier', 'censer', 'arbalest', 'lightbearer', 'demonhunter']`
   - (`pilgrim` 아멜리·`hexer` 벨라도나는 제외)

2. **서약 시 차단 및 이후 공개/소문/시험 건너뛰기 (`js/evil_path.js`, `js/captains.js`, `js/game.js`)**
   - `answerOath()` 성공 시: 위 8명 중 **이미 합류(`joined`)하지 않은** 대장(잠김·과제 중·소문·영입 시험 중)을 `status = 'lost'`, `why = 'oath'`로 전환(진행 중 영입 시험/카드가 있으면 안전 정리).
   - 1명 이상 전환 시 알림/로그 1줄(총괄 Gemini 확정 문구):
     - **`어둠의 서약 소식에 교단과 빛의 대장들이 길드를 등졌습니다.`**
   - 서약 이후 새 시기가 열리거나 소문(`capRumor`)·영입 시험을 뽑을 때 `s.oath && OATH_LIGHT_CAPTAINS.includes(k)`인 미합류 대장은 즉시 `status = 'lost'`, `why = 'oath'`로 처리해 등장하지 않게 한다.
   - 구형 서약 세이브 로드 시에도 미합류 대상 8명에 대해 1회 안전 적용(이미 합류한 대장은 유지).

3. **UI 문구 & 도감 스포일러 보호 (`js/ui-tabs.js`, `js/game.js`)**
   - 대장 카드의 잃은 사유(`why === 'oath'`) 표시 문구(총괄 Gemini 확정): **`서약으로 등 돌림`**
   - `Game.runSummary()`의 `captains.met`: `cs.why === 'oath'`인 미합류 대장은 `met`에 넣지 않는다(스포일러 보호 A3).

4. **회귀 테스트 (`tools/sim/evil_path_test.js` + `run_codex_test.js`)**
   - 서약 직후 미합류 빛 대장 8명이 `status === 'lost'`, `why === 'oath'`로 전환되고, 이미 합류한 대장은 유지되며, 소문/시험에 재등장하지 않음을 검증.
   - `why === 'oath'` 대장이 `runSummary().captains.met`에 누출되지 않음을 검증.

## 통과 기준
- `node tools/sim/verify_all.js --quick` 전체 통과 (기본·구형 MD5 3종 **바이트 동일** 유지 — 선한 길 봇은 서약하지 않음).
- 납품 후 `origin/agent/codex`의 `docs/agents/queue.md`를 `REVIEW`로 갱신.
