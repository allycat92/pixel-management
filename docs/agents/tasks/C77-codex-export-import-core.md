# C77-codex-export-import-core — 회차 도감·길드 훈장 JSON 내보내기·불러오기(병합/덮어쓰기) 코어 API

- **담당**: Codex (납품 브랜치: `agent/codex-c77`, 보고 브랜치: `agent/codex`)
- **기준 커밋**: `d87ebfbc` (`origin/claude/dot-fantasy-management-game-saupju`)
- **성격**: `js/run-codex.js` 백업/복원 코어 API + `tools/sim/run_codex_test.js` 회귀 테스트 추가 (**UI·CSS·시뮬레이션 엔진 무변경**, MD5 3종 100% 불변)

## 배경
- `C73`에서 진행 중인 게임 세이브(`Game.exportSaveJson`/`importSaveJson`)의 백업 API를 구축했다. 이제 여러 회차에 걸쳐 누적되는 회차 도감·길드 훈장 16종(`pixel-guild-codex-v1`)도 기기 이전·백업이 가능하도록 `RunCodex`에 안전한 JSON 내보내기·불러오기 코어 API를 추가한다(UI 연결은 `P7` 완료 후 후속 일감에서 일괄 진행).

## 구현 요구사항

1. **`js/run-codex.js` 공개 API 2종 추가**:
   - **`RunCodex.exportJson()`**:
     - 현재 `localStorage`의 `pixel-guild-codex-v1`(없거나 손상됐으면 빈 기본 구조)을 정규화된 JSON 문자열로 반환한다. 부작용 없음.
   - **`RunCodex.importJson(raw, opts)`** (`opts?.mode`: `'merge'` 기본값 또는 `'replace'`):
     - `raw`가 문자열이 아니거나 JSON 파싱 실패, 스키마 버전 불일치/비객체/손상 필드인 경우 기존 `localStorage`를 **절대 덮어쓰지 않고** `{ ok: false, reason: '올바른 도감 파일 형식이 아닙니다.' }` 반환.
     - **`mode: 'merge'` (기본)**: 기존 기록과 불러온 기록을 안전하게 합친다.
       - `runs` (회차 목록): 중복 회차 ID 제외·합집합 유지, 기존 상한 준수.
       - `endings`, `calamities`, `captains`, `bosses` 등 수집 집합: 합집합(유효한 세계 2 키만 허용).
       - `medals`: 양쪽 훈장을 합치되, 양쪽에 모두 있으면 **최초 획득 기록(`at` 또는 기존 기록) 보존**.
     - **`mode: 'replace'`**: 검증된 새 도감으로 교체.
     - `localStorage.setItem` 실패 시 기존 저장 무손상 유지 + `{ ok: false, reason: '도감 파일을 저장하는 중 문제가 발생했습니다.' }` 반환.
     - 성공 시 `{ ok: true, runs: <수>, medals: <수> }` 반환.
2. **`tools/sim/run_codex_test.js` 회귀 테스트 추가**:
   - `exportJson()` → 빈 저장소 `importJson` 복원 일치.
   - `mode: 'merge'`에서 서로 다른 회차·훈장·재앙·엔딩 합집합 + 동일 훈장 최초 획득 기록 보존 검증.
   - `mode: 'replace'` 교체 검증.
   - 손상 JSON / 빈 문자열 / 버전 오류 / 알 수 없는 키 주입 / `setItem` 예외 시 `{ ok: false, reason }` 반환 및 기존 도감 무손상 검증.

## 완료 기준
- `js/run-codex.js`, `tools/sim/run_codex_test.js` 외 변경 없음.
- `node tools/sim/run_codex_test.js` 전체 PASS.
- `node tools/sim/verify_all.js --quick` 전체 PASS 및 MD5 3종(`f8b2beb9…` / `93523d6c…` / `c6166b07…`) 일치.
