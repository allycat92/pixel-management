# C63 — 악의 길 UI 모듈 분리 (`js/ui-evil.js`, 동작·DOM 100% 동일)

- **기준 브랜치**: `origin/agent/codex-c62` (`7c76e727`)
- **납품 브랜치**: `origin/agent/codex-c63`
- **담당**: Codex
- **참고 설계**: `origin/claude/project-thread-kny3rk:docs/agents/reports/claude-p2-design-spec.md` 파트 2 (`js/ui-evil.js` 분리)
- **목적**: `js/ui-tabs.js`와 `js/ui.js`에 흩어져 있는 악의 길·하늘의 문·어둠의 거래 UI 렌더링 조각을 `js/ui-evil.js`로 깔끔하게 분리해 유지보수성을 높인다. (순수 구조 리팩터링 — 문구·클래스·동작 변경 0)

## 필수 요구사항

1. **`js/ui-evil.js` 신설 & `index.html` 로드 순서 반영**
   - `js/ui-tabs.js` / `js/ui.js`의 악의 길 전용 UI 블록(어둠의 거래 보고서/서약 선택, 세력 탭 타락/서약/하늘의 문 배너, 의뢰 탭 `cultQuest` 표시 헬퍼 등)을 `UIEvil` 네임스페이스(`js/ui-evil.js`)로 추출.
   - 기존 DOM 클래스명·텍스트·이벤트 핸들러·레이아웃은 **1글자도 바꾸지 않는다**.
2. **호환성 및 회귀 검증**
   - `tools/sim/verify_all.js --quick` 전체 통과 (`js/ui-evil.js` 문법 검사 자동 포함, MD5 3종 바이트 동일).
   - headless 브라우저(가능 시) 또는 DOM 스모크로 세력 탭/의뢰 탭/악의 길 배너 렌더 오류 0 확인.
   - 납품 후 `origin/agent/codex`의 `docs/agents/queue.md`를 `REVIEW`로 갱신.
