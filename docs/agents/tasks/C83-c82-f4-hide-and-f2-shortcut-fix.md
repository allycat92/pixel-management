# C83-c82-f4-hide-and-f2-shortcut-fix — Q154 FIX: F4 말풍선 `hide()` 재진입 오류 수정 + F2 `1~9` 탭 단축키 초점 완화

- **담당**: Codex (납품 브랜치: `agent/codex-c83`, 보고 브랜치: `agent/codex`)
- **기준 브랜치/커밋**: `origin/agent/codex-c82` (`d3e19418dfd96ae336621b0a4649c705984a7cd9` — `C81`+`C82` 스택 위에서 작업)
- **근거**: Dot `Q154` 실브라우저 QA (`5fe07686`) FIX (`C81` 및 나머지 `C82` 항목은 모두 통과).

## 수정 요구사항 (`js/ui.js` 전용)

1. **F4 `hide()` 재진입 `NotFoundError` 수정**:
   - 원인: `?` → `Enter` → `Tab`(「용어 모두 보기」) → `Enter` 시 `hide()`가 초점이 들어 있는 말풍선을 `remove()`하는 도중 `focusout`이 다시 `hide()`를 호출해 `NotFoundError: Failed to execute 'remove' on 'Element'`가 발생하고 메뉴가 열리지 않는다.
   - 수정: `hide()`에서 제거 전에 활성 말풍선·기준 버튼 참조를 먼저 비운 뒤(`const p = pop; pop = null; anchor = null; p?.remove();`) 안전하게 제거해 재진입해도 무해(idempotent)하게 만든다.
   - 추가 확인: 390px 마우스로 `?`를 열고 「용어 모두 보기」 링크로 이동할 때 말풍선이 먼저 사라지지 않도록 `pointerdown`/`focusout` 경계도 점검한다.
2. **F2 `1`~`9` 숫자 탭 단축키 사용성 개선**:
   - 원인: 기존 `e.target === document.body` 가드 때문에 탭이나 일반 버튼을 한 번 클릭해 초점이 버튼에 남아 있으면 `1`~`9` 단축키가 동작하지 않는다.
   - 수정: `!modalOpen && !justClosed() && !e.ctrlKey && !e.metaKey && !e.altKey`이고 `!(e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable]'))`일 때 `1`~`9` 탭 전환이 동작하도록 완화한다(모달 열림·입력칸 포커스 시 차단은 그대로 유지).

## 완료 기준
- Chrome headless 390×844 / 1280×800에서:
  - 시설 `?` → `Enter` → `Tab` → `Enter`로 콘솔 오류 0, 메뉴 열림 + `.menu-help` 펼침 + `.glossary` 스크롤 확인.
  - 390px 마우스로 `?` → 「용어 모두 보기」 클릭 정상 동작 확인.
  - 마우스로 탭 클릭 직후에도 `1`~`9` 키로 탭 전환 정상 동작, 메뉴 이름 입력칸·모달 열림 시 무시 확인.
- `node tools/sim/verify_all.js --quick` 59/59 PASS 및 MD5 3종(`f8b2beb9…` / `93523d6c…` / `c6166b07…`) 일치.
