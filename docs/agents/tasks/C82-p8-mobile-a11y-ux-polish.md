# C82-p8-mobile-a11y-ux-polish — Claude P8 파트 2: 390px 모바일·키보드·빈 상태 UX 마무리 Top 5 (F1~F5)

- **담당**: Codex (납품 브랜치: `agent/codex-c82`, 보고 브랜치: `agent/codex`)
- **기준 브랜치**: `origin/agent/codex-c81` (`C81` 직후 착수)
- **상세 설계서**: `origin/claude/project-thread-kny3rk` (`5d3c82e7`) `docs/agents/reports/claude-p8-onboarding-and-polish-spec.md` §2 (F1~F5 + `#toast` aria-live)
- **허용 수정 파일**: `js/ui.js`, `js/ui-tabs.js`, `js/run-codex.js`, `index.html`, `css/style.css` 전용 (**게임 엔진·저장 스키마·RNG 무변경**, MD5 3종 100% 불변)

## 총괄 확정 사양
1. **F1 메뉴 접기 + 하단 버튼 고정 (`js/ui.js`, `css/style.css`)**:
   - `openMenu`의 `helpBlock`을 `<details class="menu-help"><summary>플레이 방법 · 용어</summary>…</details>`로 기본 접힘 처리.
   - 메뉴 모달 `modal-actions`(새 게임·닫기)를 하단 `position: sticky; bottom: 0; background: var(--panel)` 고정해 390px에서 첫 화면에 바로 보이게 한다.
2. **F2 활성 탭 자동 스크롤·`aria-current` + 숫자 키 `1`~`9` 탭 전환 (`js/ui.js`)**:
   - 탭 전환 시 `aria-current="page"` / `"false"` 설정 + 활성 탭 `scrollIntoView({ inline: 'nearest', block: 'nearest' })`.
   - `keydown`에서 `!modalOpen && e.target === document.body && !justClosed()` 조건일 때 숫자 키 `1`~`9`로 해당 순서 탭 전환(입력칸 등에서는 무시).
3. **F3 가로 스크롤 칩 줄 오른쪽 페이드 힌트 (`js/ui-tabs.js`, `css/style.css`)**:
   - `.overview-row`가 가로로 넘칠 때 오른쪽 끝에 24px 페이드 그라데이션 표시, 끝까지 스크롤하거나 넘치지 않으면 `.at-end`로 해제.
4. **F4 TapTip 말풍선 아래 `용어 모두 보기` 버튼 (`js/ui.js`)**:
   - 말풍선 본문(`textContent` 규칙 유지) 바깥 아래에 작은 버튼 `용어 모두 보기` 추가 → 클릭 시 `openMenu()` 호출 후 `.menu-help` 펼침 + `.glossary`로 스크롤.
5. **F5 빈 상태 안내 + `#toast` 접근성 (`js/ui-tabs.js`, `js/run-codex.js`, `index.html`)**:
   - 의뢰 탭 빈 게시판: 출격 중이 아니어도 `idleActs()`(승급·증축·지부 바로가기)와 `새 의뢰는 날마다 올라옵니다. 그동안 승급·시설 증축을 살펴보세요.` 안내 표시.
   - 연대기 탭 첫 판(`book.runs.length === 0`): 훈장 `<details>` 기본 펼침(비공개 5종 `??? · ???` 보호 유지).
   - 지도 탭 빈 영지(`Game.canBranch(p)` 가능 시): `이 영지에 지금 의뢰가 없습니다. 지부를 열면 이 영지 의뢰가 더 자주 올라옵니다.` 안내.
   - `index.html` `#toast`에 `role="status" aria-live="polite"` 추가.

## 완료 기준
- 390/1280px 가로 넘침 0, 콘솔 오류 0, 전투 모드 `band`/`.R` 미노출, 지도 봉인 미그림(12-02), 비공개 훈장 `???` 보호 유지.
- `node tools/sim/verify_all.js --quick` 59/59 PASS 및 MD5 3종(`f8b2beb9…` / `93523d6c…` / `c6166b07…`) 일치.
