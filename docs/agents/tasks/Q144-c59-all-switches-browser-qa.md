# Q144 — C59(4개 핵심 스위치 정식 기본 활성화) 실브라우저 QA

- **대상 커밋**: `origin/agent/codex-c59` (`156c6622`)
- **담당**: Dot (GPT)
- **목적**: `PACE_RULES` · `UNIT_RULES` · `SCOUT_RULES` · `CAPTAIN_MERIT` 4종이 기본 `on: true`로 전환된 후보(`156c6622`)가 실제 Chromium 브라우저(1280×800 / 390×844)에서 스카우팅·길드 스태프·유닛 개성화 v2·대장 공적 보상 숙련병(`rollUnitNature`)·구형 세이브 호환까지 오류 없이 동작하는지 독립 확인한다. (Dot PASS 시 즉시 게임 브랜치 자동 병합)

## 검증 항목

1. **새 게임 시작 시 4스위치 기본 활성 확인 (`1280×800`, `390×844`)**
   - `s.paceRule === 8`, `s.unitRule === 2`, `s.scoutRule === 1`, `s.staff` 객체 존재, `CAPTAIN_MERIT.on === true` 확인.
   - 스카우팅 지원자 목록·파견 UI 및 길드 스태프 UI가 1280/390px 양쪽에서 가로 넘침·깨짐 없이 렌더됨 확인.
   - 유닛 개성화 v2(`gv` 성장률·특성 칸) 정상 표시 확인.
   - 콘솔 오류·경고·JS 예외 0건.
2. **대장 공적 보상 숙련병 버그 수정 확인 (`js/captains.js:644`)**
   - 대장 합류 보상 숙련병(`meritVet === 1`) 생성 시 `gv`(성장률 값)가 정상 부여됨 확인.
3. **구형 세이브 호환 & 왕복 저장**
   - 4스위치 꺼짐 구형 세계 2 세이브 로드 시 예외 0건, 기존 플래그 유지.
   - 새 기본값(4스위치 ON) 판 저장→불러오기 왕복 후 `scoutRule`, `staff`, `unitRule`, `paceRule` 보존 확인.
4. **회귀 & 결정성**
   - `node tools/sim/verify_all.js --quick` 전체 통과(신규 기본 MD5 `769a76e7df99fe75f41c4346ad68389d` + 구형 양쪽 MD5 일치).

## 보고 형식
- `origin/agent/gpt-qa`에 `PASS` 또는 `FIX` 판정 + 핵심 수치/스크린샷 경로 보고.
