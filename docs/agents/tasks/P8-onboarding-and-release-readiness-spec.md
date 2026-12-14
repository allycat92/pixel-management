# P8-onboarding-and-release-readiness-spec — 4스위치 ON 첫 플레이 온보딩 공백 & 출시 전 UX 마무리 점검 (읽기 전용)

- **담당**: Claude (읽기 전용 점검·설계 초안 — 게임 코드·텍스트·에셋 직접 수정 금지, 보고 브랜치: `claude/project-thread-kny3rk`, 보고서: `docs/agents/reports/claude-p8-onboarding-and-polish-spec.md`)
- **기준 커밋**: `579f072f` (`origin/claude/dot-fantasy-management-game-saupju` — `C59`~`C77` 모두 반영된 4스위치 ON 완전체)

## 점검 및 설계 범위 (모두 MD5·시뮬레이션 무영향)

### 파트 1 — 4스위치 기본 ON 기준 초보 온보딩(D1–D15) & 도움말 정합성 감사
- `PACE_RULES`, `UNIT_RULES`(v2 기질/성장), `SCOUT_RULES`(지부 스카우트·스태프 7종), `CAPTAIN_MERIT`(공적 4단)이 모두 기본 ON이 된 현재 코드(`js/ui.js`, `js/ui-tabs.js`, `js/content.js`, `js/scout.js`, `js/captains.js`)에서:
  1. 도움말 모달·첫 대장 안내·초반 팁·툴팁 중 **옛 스위치 OFF 전제**로 남아 있거나, 새 4대 기능(특히 스카우트·스태프·대장 공적·유닛 기질·재앙기 군자금 헌납·굴림 후원)을 초보 플레이어가 놓치기 쉬운 공백 지점을 코드 줄 번호 근거와 함께 목록화.
  2. 최소 침습으로 채울 수 있는 도움말/안내 문구 보정안(한국어 시안, 최종 총괄 검수) 제시.

### 파트 2 — 390px 모바일·키보드 접근성·최종 UX 마찰 Top 3–5
- 현재 전체 UI(`ui.js`, `ui-tabs.js`, `ui-evil.js`, `map.js`, `run-codex.js`, `style.css`)에서 플레이 완성도를 끌어올릴 가성비 높은 마무리 개선 Top 3~5건(예: 키보드 단축키/포커스 복원, 모바일 터치 영역·줄바꿈, 빈 상태 안내 등)을 선정해 파일·함수·줄 번호·수용 기준까지 설계.

## 준수 사항
- 주인 12-02(지도 봉인 미그림), 12-03(전투 모드 `band`/`.R` 미노출), 모션 그래픽 보류, 비공개 훈장 `???` 보호 엄수.
