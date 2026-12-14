# C45 — M9 통합 정렬 (C42+C43 주 1회+C44) 및 서약 봇 밸런스 측정 도구

담당 Codex. 기준은 게임 브랜치 최신 HEAD(`64f408d9`) 위에 **C42(`00f50ecb`) + C43 최신(`fd1289d3`, 주 1회 어둠의 거래 포함) + C44(`1d56d5e5`)**를 깨끗하게 합친 통합 브랜치 `agent/codex-c45`(초안 PR).

## 목표와 범위 (밸런스 검토 준비 — 게임 규칙 수치 변경 금지, 측정 도구 추가만)
1. **M9 통합 정리**:
   - C44(`1d56d5e5`)가 `54267d8f`에서 분기되어 빠졌던 C43의 주 1회 거래 쿨다운(`fd1289d3`)을 포함한 깨끗한 통합 스택(`C42 + C43(fd1289d3) + C44`)을 `agent/codex-c45`에 구성한다.
2. **서약 성향 봇 측정 옵션 (`SIM_OATH=1` in `tools/sim/bot.js`)**:
   - `SIM_OATH=1` 환경 변수를 켠 경우에만 동작하는 서약 성향 봇 모드를 `tools/sim/bot.js`에 추가한다(기본값 끔 — `SIM_OATH` 미지정 시 기존 봇 동작·난수·`md5` 100% 불변!).
   - `SIM_OATH=1` 동작:
     - 매주 가능할 때 `Game.darkTrade()` 수행(타락 0→60 도달).
     - `cultOath` 서약 제안이 오면 첫 번째 가용 대재앙으로 서약(`Game.answerOath(...)`).
     - `oath` / `oathCapital` / `rebellion` / `starvault` 의뢰가 열리고 전력이 충분하면 우선 출격.
3. **24판 시뮬레이션 측정 보고**:
   - 전투 판정 모드(`SIM_RESOLVE=battle SIM_OATH=1 node tools/sim/bot.js 24 300`)로 24판×300일을 돌려 아래 지표를 보고서에 요약한다:
     - 타락 30/60 도달일 중앙값, 서약 성공률, 엔딩 분포(`dark_victory` / `light_return` / `darkness` / `bankrupt` / 미종료), `dark_victory` 도달일(최소·중앙·최대), 파산·전사·JS 오류 건수.
   - 이번 단계에서는 밸런스 숫자를 임의로 바꾸지 말고 **사실 데이터만 측정·보고**한다(조정은 측정 결과를 보고 총괄·주인이 결정).

## 검증
- `node --check` 변경 파일 전체 통과, `git diff --check` 통과.
- `node tools/sim/morale_test.js --bot` 통과, `node tools/sim/battle.js 100` 불일치 0, `node tools/sim/endings.js` 통과.
- **선한 길 회귀 불변**: `SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum`이 기존 기준값(`f8b2beb949f935df0053e8a39aeb1799`)과 완전 일치해야 한다.
- `agent/codex` 보고서에 `## C45-m9-oath-bot-sim-and-pack — REVIEW`로 통합 후보 SHA·초안 PR·24판 측정 표를 남긴다. 정본 병합·배포 금지.
