# P7-save-backup-ui-and-endgame-polish-spec — 세이브·도감 백업 UI 및 엔딩/리플레이 연결 상세 설계 초안

- **담당**: Claude (읽기 전용 설계 초안 — 게임 코드·텍스트·에셋 직접 수정 금지, 보고 브랜치: `claude/project-thread-kny3rk`, 보고서: `docs/agents/reports/claude-p7-backup-and-replay-spec.md`)
- **기준 커밋**: `3483aeeb` (`origin/claude/dot-fantasy-management-game-saupju`, `C73` `Game.exportSaveJson`/`importSaveJson` 병합 완료 상태)

## 설계 범위 (2파트, 모두 MD5·시뮬레이션 무영향)

### 파트 1 — 세이브·회차 도감 JSON 백업/복원 UI (`C73` 후속)
- `C73`에서 추가된 `Game.exportSaveJson()` / `Game.importSaveJson(raw)`와 기존 회차 도감(`pixel-guild-codex-v1`, `js/run-codex.js`)을 플레이어가 안전하게 백업·복원할 수 있는 UI 설계:
  1. 진입 위치(상단 설정/저장 메뉴 또는 연대기/도감 모달 등)와 390px/1280px 레이아웃.
  2. 세이브 파일 다운로드(`pixel-guild-save-D{day}.json`) + 파일 선택(`<input type="file" accept=".json">`) + 덮어쓰기 2단 확인(`armButton` 또는 확인 모달) + 실패 시 한국어 토스트(`importSaveJson` 반환 `reason`).
  3. 회차 도감(`RunCodex`) 내보내기/불러오기(또는 합치기 vs 덮어쓰기 정책)에 필요한 최소 API와 안전성 조건.

### 파트 2 — 엔딩 직후 회차 도감·훈장 연결 및 새 회차 리플레이 동기 설계
- 현재 엔딩 화면(`UI.showEnding` 등)과 연대기 탭(`T.history` · 길드 훈장 16종) 사이의 연결 동선 점검:
  1. 엔딩 달성 시 이번 판에 **새로 획득한 길드 훈장**을 엔딩 화면에 요약 표시하고 연대기/도감으로 바로 이어지는 동선.
  2. 새 게임 시작(또는 엔딩 후 재시작) 시 이전 회차 기록·미달성 공개 훈장(비공개 악의 길 훈장은 `???` 스포일러 보호 유지!)을 가볍게 안내하는 리플레이 목표 카드 시안.

## 준수 사항
- 주인 12-03 규칙(전투 모드 `band`/`.R` 미노출), 모션 그래픽 보류, 비공개 훈장 스포일러 보호(`???`) 엄수.
- Codex가 바로 구현 가능한 파일·함수·DOM·QA 체크리스트·한국어 문구 시안(최종 검수 총괄 Gemini)까지 포함할 것.
