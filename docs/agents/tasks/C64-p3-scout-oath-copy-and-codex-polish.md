# C64 — P3 교차 점검 후속 수정 (서약 스카우트 닫힘 사유 문구 E1 + 회차 도감 4스위치 필드·안전성 보강)

- **기준 브랜치**: `origin/claude/dot-fantasy-management-game-saupju` (`153456e5`)
- **납품 브랜치**: `origin/agent/codex-c64`
- **담당**: Codex
- **참고 설계**: `origin/claude/project-thread-kny3rk:docs/agents/reports/claude-p3-all-on-spec.md` (§1.1 E1, §2.2 A1–A6)

## 필수 구현 사항

1. **E1 서약 상태 스카우트 거점 닫힘 안내 문구 수정 (`js/scout.js:168`)**
   - `scoutFactionDoor(f)`에서 `this.guildHostile(f)`로 닫힐 때, `s.oath`에 의한 적대라면 평판 요구 안내 대신 **`서약으로 적대`**를 `why`로 반환한다(기존 `traitor` 갈래와 같은 방식, 게임 로직·난수 변경 없음).
   - `tools/sim/evil_path_test.js` 또는 `scout_test.js`에 서약 후 기존 세력 거점 닫힘 사유가 `서약으로 적대`로 반환됨을 검증하는 체크 추가.

2. **C61 `Game.runSummary()` 및 `js/run-codex.js` 4스위치 필드·스포일러 안전성 보강 (A1–A6)**
   - `Game.runSummary()` (순수 읽기 전용, 상태·난수 무변경):
     - `staff`: `s.staff ? { n, roles, top } : null` (기존 `staffCount`도 하위 호환 유지)
     - `unitTop`: `s.unitRule === 2`일 때 현재 단원 중 S/A 등급 수 `{ S, A }`, 아니면 `null`
     - `meritTiers`: 합류 대장의 `CAPTAIN_CHALLENGES[k]?.tier` 분포 `{ 1, 2, 3, 4 }`
     - `paceRule`: `s.paceRule || 0`
     - **A3 스포일러 보호**: `captains.met`는 이번 판 풀(`s.capPool`, 구형은 30명) 안에서 실제로 공개/등장한 대장만 포함(풀 밖 대장이 영웅 연합군 지휘관 등으로 등장해도 도감 `met`에 누출되지 않도록 보장).
   - `js/run-codex.js`:
     - 「이번 판 요약」에서 늘어난 4스위치 상세 지표(개성화 S/A · 스태프 역할 · 군자금 헌납 · 규칙 버전)를 390px에서 깔끔하게 보이도록 `<details>` 접기 또는 간결한 1줄로 정리.
   - `tools/sim/run_codex_test.js`: 4스위치 켬 판 · 4스위치 끔 구형 저장(`null` 처리) · 서약 판(`oath.hostForm`) · 풀 밖 대장 비노출(A3) 검증 추가.
   - `tools/sim/save_compat_test.js`: `pixel-guild-codex-v1`에 깨진 JSON이 들어있어도 `Game.load()`와 `RunCodex.load()`가 예외 없이 정상 동작함(A6) 검증 추가.

## 통과 기준
- `node tools/sim/verify_all.js --quick` 전체 통과 (MD5 3종 모두 **바이트 동일** 유지).
- 납품 후 `origin/agent/codex`의 `docs/agents/queue.md`를 `REVIEW`로 갱신.
