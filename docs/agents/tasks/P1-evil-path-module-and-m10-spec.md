# P1-evil-path-module-and-m10-spec — 상세 설계 초안: M9 모듈 안전 분리 & M10 밸런스 후속 규칙표

- 담당: **Claude** (신규 콘텐츠·시스템 상세 기획서 / 리팩터링 설계 초안 전담 — 2026-12-14 20:54 KST 주인 결정)
- 배정: 총괄(Gemini) — 2026-12-14
- 기준 커밋: `origin/claude/dot-fantasy-management-game-saupju` (`5cab8b8d`) + 참고 `origin/agent/gpt-qa` `e5643b35` (`D60` M10 스윕 보고서)
- **산출물 (읽기 전용 설계 문서 — 게임 코드·텍스트·에셋 직접 수정 금지)**:
  - `agent/claude` 브랜치(또는 작업 브랜치)에 `docs/agents/reports/claude-p1-design-spec.md` 작성 후 `REVIEW` 보고.

## 목적

총괄(Gemini)이 Codex 구현 일감과 Dot 측정 일감으로 바로 쪼개 배정할 수 있도록, **실행 가능한 수준의 상세 설계표·예외 케이스표·검증 게이트**를 작성합니다. *(한국어 대사·UI 최종 문구는 총괄 Gemini가 직접 다듬으므로, 여기서는 문구 꾸미기보다 규칙·데이터 구조·예외 조건·의존성 정확도에 집중해 주세요.)*

## 설계 항목 (2파트)

### 파트 1: 대형 파일 안전 분리 설계안 (`js/faction.js` · `js/contract.js` → `js/evil_path.js`)
- `js/faction.js`(2,400줄+)와 `js/contract.js`(1,300줄+)에 누적된 M9 악의 길 관련 메서드(`corruption`, `darkTrade`, `cultContact`, `oath*`, `heavenGate`, `chooseLightHostForm`, `cultBoard`, `cultQuestEligible`, `sabotageSeal` 등)를 동작·결정론 100% 보존 상태로 `js/evil_path.js`로 분리하기 위한 설계안:
  1. **이동 대상 함수 목록 & 잔류 함수 경계** (정확한 함수명·줄 범위·파일 매핑 표)
  2. **스크립트 로드 순서 제약**: `index.html`, `tools/sim/bot.js` (`FILES` 배열), `tools/sim/endings.js`, `tools/sim/morale_test.js`, `tools/sim/scout_test.js`, `tools/sim/battle.js` 등 모든 로더에서 `evil_path.js`가 들어가야 할 정확한 위치
  3. **전역 상수·상호 호출 의존성 표** (예: `OATH_SUPPLY_NEED`, `OATH_PREP_DAYS`, `CAPITALS`, `WORLD` 등)
  4. **행동 불변 검증 게이트**: 리팩터링 후 반드시 일치해야 할 양쪽 MD5(`f8b2beb949f935df0053e8a39aeb1799` / `93523d6c9e9b0f677845b4ee4df82381`) 및 테스트 목록.

### 파트 2: D60 M10 스윕 남은 3건의 후속 규칙·측정 설계표
`D60` (`origin/agent/gpt-qa` `e5643b35`)에서 1순위(`C51`+`C52`) 외에 남은 3가지 중기 관찰 항목에 대해, Codex/Dot에게 바로 지시할 수 있는 설계표를 작성:
1. **빛의 군세 3형태 자연 노출 균형 검증표**:
   - 현재 기본 봇(`SIM_OATH=1`)은 24판 모두 마물 군단만 선택해 23/23 천명 왕국으로 쏠림 → 봇의 서약 재앙 선택 정책(`SIM_OATH_CAL` 또는 라운드로빈/랜덤 선택)과 서약 시점별 3형태(`wingchurch` / `heavencrown` / `heroes`) 분포를 측정하기 위한 실험 매트릭스 및 편중 시 조정 레버 후보.
2. **악의 길 경제·파산 꼬리 분석 설계**:
   - 시드 3(서약 후 218일, 보급 12승)과 시드 22(정산 전 승급 지출 파산)의 원인을 분리 계측하기 위한 지표 정의(준비 완료→공략 게시→첫 출격→승리 구간별 일수, 주급 여유 가드) 및 게임 규칙 vs 봇 정책 구분 기준.
3. **굴림 모드 장기 꼬리 금화(150k+)** 점검:
   - 늦은 재앙 대두(D297–300) 시 금화 팽창 구간에 대해, 회차 전반 보수를 깎지 않고 점검할 후보 지출처/감쇠 레버 2–3개와 부작용 표.

## 제약 사항

- 게임 코드(`js/`, `css/`, `index.html`)·에셋·정본 브랜치 수정 금지.
- 불확실한 파일 경로·함수명은 직접 `5cab8b8d` 소스를 확인해 정확한 이름만 기재.
