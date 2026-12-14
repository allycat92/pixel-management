# C75-p6-mgmt-todo-and-map-overview — Claude P6: 용병단 「할 일」 칩 + 지도·세력 판도 한눈 요약 UI

- **담당**: Codex (납품 브랜치: `agent/codex-c75`, 보고 브랜치: `agent/codex`)
- **기준 브랜치/커밋**: `origin/agent/codex-c74` (`e9861823f1bdfd604e1f3ddd153c19924f3852e3` — `C68`~`C74` 스택 기반)
- **상세 설계서**: `origin/claude/project-thread-kny3rk` (`e258b9a2`) `docs/agents/reports/claude-p6-management-and-map-qol-spec.md` §1.3 (I-1) + §2.2 (M-1, M-1b) + §2.3 (M-2)
- **허용 수정 파일**: `js/ui-tabs.js`, `js/map.js`, `css/style.css` 전용 (게임 엔진·저장 스키마·RNG 무변경, MD5 3종 100% 불변)

## 총괄 확정 사양 (P6 질문 결정 반영)
1. **I-1 용병단 탭 「할 일」 칩 줄 + 단원 거르기 (`js/ui-tabs.js`, `css/style.css`)**:
   - 위치: 용병단 탭 `panel-head` 바로 아래, `examBox()` 위.
   - 칩 (0이면 숨김, 전부 0이면 줄 생략):
     - `승급 가능 n` (`promo`), `상한 도달 n` (`cap`), `빈 장비 칸 n` (`gear`, 창고에 맞는 장비 있을 때만), `탈진 n` (`tired`, `fatigue >= 80`), `부상 n` (`injured`), `스태프 빈 자리 n`(클릭 시 시설 탭 빈 자리 이동), `예비 n`(클릭 시 `#reserve-head` 스크롤), 켜졌을 때 끝에 `모두 보기`.
   - 거르기 방식(총괄 확정): **흐리게(`opacity: .35`)** + 해당 단원 없는 용병단 패널은 `.members { display: none }` 접기. 지역 변수 `mgmtFilter` (저장 안 함), 탭 떠나면 초기화.
   - 390px: 가로 스크롤 1줄(칩 높이 ≥ 32px), 1280px: wrap.
2. **M-1 지도 탭 판도 칩 줄 + 영지 목록·강조 (`js/ui-tabs.js`, `js/map.js`, `css/style.css`)**:
   - **주인 12-02 규칙 엄수**: 봉인은 **지도 캔버스에 절대 그리지 않음**! `봉인: 흔들림 k ▸` 칩은 세력 탭 `.seal-panel`로 이동하는 텍스트 길잡이 버튼만 배치.
   - 칩: `전선 n` (`WorldMap.fronts()` 재사용), `지부 n`, `대장 소문 n`, `결전·보스 n`, `게시 의뢰 n곳`, `봉인: 흔들림 k ▸`.
   - 칩 선택 시 아래 영지 칩 목록 노출(클릭 시 `pickRegion` + `WorldMap.focus`) + 지도 `WorldMap.highlight` 테두리 강조(`#9fd3ff`, 비깜박임).
   - **총괄 확정**: 전선 칩이 켜졌을 때만 전선 칼 깜박임을 멈춰 시각 피로를 줄인다.
   - **M-1b 포함**: 지부 깃발과 대장 소문 핀이 같은 영지에 겹칠 때 `else if`를 분리해 핀을 깃발 위쪽(`Y-6`)에 함께 표시.
3. **M-2 세력 탭 「판도 한눈」 머리 줄 (`js/ui-tabs.js`)**:
   - 위치: 세력 탭 `panel-head` 바로 아래, `UIEvil.factionStatus` 위.
   - 칩: `전쟁 n`, `길드 적대 k` (`standingState(v).label === '적대'`), `신뢰 이상 k` (`standing >= 45`), `봉인 흔들림 k`, `재앙: <이름> · 점령 a/b`(재앙 시). 클릭 시 각 섹션으로 스크롤.

## 완료 기준
- `js/ui-tabs.js`, `js/map.js`, `css/style.css` 외 변경 없음. 새 UI 상태는 저장에 포함되지 않음.
- 전투 모드 `band`/`.R` 미노출, 지도 캔버스 봉인 미노출, 390/1280px 가로 넘침 0, 콘솔 오류 0.
- `node tools/sim/verify_all.js --quick` 전체 PASS 및 기준판 MD5 3종 일치.
