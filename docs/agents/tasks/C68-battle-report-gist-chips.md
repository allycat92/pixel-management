# C68 — 아이콘 전투 리포트 상단 「한눈 요약」 칩 추가 (Claude P5 파트 1 기반)

- **기준 브랜치**: `origin/claude/dot-fantasy-management-game-saupju` (`2d270a64`, UI 전용 변경 — `C67`과 무충돌)
- **납품 브랜치**: `origin/agent/codex-c68`
- **담당**: Codex
- **참고 설계**: `origin/claude/project-thread-kny3rk:docs/agents/reports/claude-p5-battle-report-and-qol-spec.md` 파트 1
- **제약**: `js/ui.js` 및 `css/style.css` **UI 전용 변경**. 엔진(`js/contract.js`, `js/muster.js`, `js/stats.js`, `js/game.js`)·저장 스키마·난수는 절대 건드리지 않는다. 주인 12-03 결정에 따라 `band`·승산(`R`) 노출 금지.

## 필수 구현 사항

1. **전투 보고서 상단 「한눈 요약」 칩 바 (`js/ui.js` `missionReport`, `css/style.css`)**
   - 배너·제목 바로 아래에 4–5개 요약 칩 한 줄 묶음(`.battle-gist`, 390px에서 자연 줄바꿈)을 배치한다:
     - **결과 까닭 칩** (총괄 Gemini 확정 문구): `전멸시킴` / `적 패주` / `거점 지킴` / `시간 초과` / `전열 붕괴` / `아군 전멸`
     - **결정적 순간 칩** (있을 때, 전환점 요약)
     - **피해 칩**: `쓰러짐 아군 N · 적 M`
     - **수훈 칩** (★ 최고 기여자 있을 때): `★ 이름`
     - **궁극기 칩** (발동 1회 이상 시): `궁극기 아군 N · 적 M` (편별 구분)
   - 기존 본문에서 중복되는 까닭 줄은 요약 칩으로 대체(사기 상세 흐름 `morFlow` 등은 그대로 유지).
   - 전환점이 비동기/지연으로 나중에 채워져 높이가 튀는 현상(Q91)이 없도록 요약 바 높이를 안정화한다.

2. **검증 기준**
   - `node tools/sim/verify_all.js --quick` 전체 통과 (MD5 3종 **바이트 동일** 유지).
   - 390px / 1280px에서 가로 넘침 0, 콘솔 오류 0, `band` / `.R` 노출 0 확인.
   - 납품 후 `origin/agent/codex`의 `docs/agents/queue.md`를 `REVIEW`로 갱신.
