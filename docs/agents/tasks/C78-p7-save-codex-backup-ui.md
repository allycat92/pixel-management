# C78-p7-save-codex-backup-ui — Claude P7: 저장 파일·회차 도감 JSON 백업/복원 UI (B-1 · B-2)

- **담당**: Codex (납품 브랜치: `agent/codex-c78`, 보고 브랜치: `agent/codex`)
- **기준 커밋**: `579f072f` (`origin/claude/dot-fantasy-management-game-saupju` — C73·C77 API 포함)
- **상세 설계서**: `origin/claude/project-thread-kny3rk` (`4427aa85`) `docs/agents/reports/claude-p7-backup-and-replay-spec.md` §1 (B-1 · B-2)
- **허용 수정 파일**: `js/ui.js`, `js/ui-tabs.js`, `js/run-codex.js`, `js/main.js`, `css/style.css`, `tools/sim/run_codex_test.js` (`js/game.js` 무변경, MD5 3종 100% 불변)

## 총괄 확정 사양 (P7 질문 결정 반영)
1. **`RunCodex.importJson` 실패 `code` 추가 (`js/run-codex.js`, `tools/sim/run_codex_test.js`)**:
   - 실패 반환에 `code: 'file' | 'local' | 'write'`를 포함해 로컬 도감 손상(`local`)과 파일 형식 오류(`file`)를 UI가 구분 안내할 수 있게 한다(`run_codex_test.js`에 2건 검증 추가).
2. **B-1 저장 파일 받기/불러오기 (`js/ui.js`, `js/main.js`, `css/style.css`)**:
   - 메뉴(`openMenu`)에서 `BGM.menuRow`와 `backupRows()` 사이에 `저장 파일` 섹션 배치.
   - `저장 파일 받기`: `Game.exportSaveJson()` → `saveFile(raw, 'pixel-guild-save-d' + day + '.json')`(소문자 `-d` 통일), 상태 없으면 토스트 `받을 진행이 없습니다.`.
   - `저장 파일 불러오기…`: `accept=".json,application/json"`, 크기 제한(> 8MB → `파일이 너무 큽니다.`), 읽기 실패 → `파일을 읽지 못했습니다.`.
   - 미리보기 확인 창: 불러올 파일(`Game.rawSaveInfo`) vs 지금 진행, 기본 체크 `덮어쓰기 전에 지금 진행을 파일로 받기`(`-before-import.json`), `armButton` 2단 확인(`불러와서 덮어쓰기` → `한 번 더 누르면 지금 진행이 바뀝니다`).
   - 확정: `Battle.stop()` → `Game.importSaveJson(raw)`. 실패 시 창 유지 + 빨간 오류 문구 + 토스트; 성공 시 `sessionStorage.setItem('pixel-guild-import-note', ...)` 후 **`location.reload()`**, `js/main.js` 부팅 시 1회 토스트(`‘길드’ n일차 저장을 불러왔습니다.`) 후 삭제.
   - `dayBusy`/`dayBroken`/`holdRaw`/낡은 탭 상태면 불러오기 버튼 미리 `disabled` + 사유 툴팁.
3. **B-2 회차 도감 받기/불러오기 (`js/ui.js`, `js/ui-tabs.js`, `js/run-codex.js`)**:
   - 메뉴 `저장 파일` 아래 소제목 `회차 도감·훈장` + 연대기 탭 「지난 회차 도감」 머리(`RunCodex.render(root, el, { tools })`)에 `도감 받기` / `도감 불러오기…` 배치.
   - 불러오기 창: `합치기 (권장)`(기본) / `덮어쓰기`(`armButton` 2단 확인) 라디오 선택. `code === 'local'`이면 `이 기기 도감을 읽지 못해 합치지 않았습니다. 먼저 ‘도감 받기’로 남겨 두고 덮어쓰기를 고르세요.` 안내. 성공 시 `도감을 불러왔습니다 — 지난 판 n · 훈장 m` 토스트 + `UI.render()`(새로고침 없음).

## 완료 기준
- `js/game.js` 무변경. 저장/도감 키 서로 간섭 없음. 비공개 훈장 이름/힌트 미노출.
- 390/1280px 레이아웃·가로 넘침 0·콘솔 오류 0.
- `node tools/sim/run_codex_test.js`, `node tools/sim/save_compat_test.js`, `node tools/sim/verify_all.js --quick` 전체 PASS 및 MD5 3종(`f8b2beb9…` / `93523d6c…` / `c6166b07…`) 일치.
