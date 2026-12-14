# C79-p7-ending-medals-and-replay-goals — Claude P7: 엔딩 직후 이번 판 훈장 하이라이트 + 새 회차 목표 카드 (E-1 · E-2)

- **담당**: Codex (납품 브랜치: `agent/codex-c79`, 보고 브랜치: `agent/codex`)
- **기준 브랜치**: `origin/agent/codex-c78` (`C78` 직후 착수)
- **상세 설계서**: `origin/claude/project-thread-kny3rk` (`4427aa85`) `docs/agents/reports/claude-p7-backup-and-replay-spec.md` §2 (E-1 · E-2)
- **허용 수정 파일**: `js/run-codex.js`, `js/ui.js`, `css/style.css`, `tools/sim/run_codex_test.js` (`js/game.js` 무변경, MD5 3종 100% 불변)

## 총괄 확정 사양 (P7 질문 결정 반영)
1. **`RunCodex` 읽기 API 2종 추가 (`js/run-codex.js`, `tools/sim/run_codex_test.js`)**:
   - `medalList()`: `{ id, title, hint, hidden: !!hidden, cross: !!cross }` 사본 반환(`test` 함수 미노출).
   - `medalsOf(run, book = load())`: 해당 `run`에 처음 획득한 훈장 ID 배열 반환.
   - 연대기 탭 훈장 목록에서 현재 판에 획득한 훈장에 `이번 판` 꼬리표 표시(새 판 시작 시 자동 사라짐).
2. **E-1 엔딩 & 게임 오버 화면 「이번 판 훈장」 + 「도감 보기」 (`js/ui.js`, `css/style.css`)**:
   - 엔딩(`r.special === 'ending'`) 및 게임 오버(파산·빈 길드 — `RunCodex.record()` 선행 호출 포함, 총괄 확정) 화면에 이번 판 획득 훈장 칩(`이번 판에 얻은 길드 훈장 n`, 없으면 `이번 판에 새로 얻은 훈장은 없습니다 · 훈장 k/16`) 표시.
   - `modal-actions`의 `새 게임` 왼쪽에 `도감 보기` 보조 버튼(44px) 배치: 엔딩 모달 안에서 도감 보기 → `뒤로`로 엔딩 화면 복귀(Esc/바깥 클릭 닫힘 방지 유지).
   - **비공개 훈장 스포일러 보호**: 얻은 비공개 훈장만 이름 표시, 미획득 비공개 훈장은 이름·힌트·남은 수 일절 미노출.
3. **E-2 새 회차 목표 카드 (`openStarterChoice`, `js/ui.js`, `css/style.css`)**:
   - 이전 회차 기록이 있을 때만(첫 판은 미노출) 대장 고르기 창 위에 접힌 `<details>` 카드(`지난 회차 · 다음 목표`, `data-fkey="replay-goals"`) 배치.
   - 내용: 지난 판 한 줄(`지난 판: 길드 · n일차 · 등급 · 결말`), `길드 훈장 k/16`, 그리고 **미획득 공개(`!hidden`) 훈장 정의 순서 앞 3개**(`◇ 제목 — 힌트`, 모두 얻었으면 `공개 훈장을 모두 얻었습니다.`). 비공개 훈장은 후보·카운트 모두 제외.

## 완료 기준
- `tools/sim/run_codex_test.js`에 `medalList()`/`medalsOf(run)`/비공개 스포일러 보호 검증 추가 후 전체 PASS.
- 390/1280px 가로 넘침 0, 콘솔 오류 0, `node tools/sim/verify_all.js --quick` 전체 PASS 및 MD5 3종(`f8b2beb9…` / `93523d6c…` / `c6166b07…`) 일치.
