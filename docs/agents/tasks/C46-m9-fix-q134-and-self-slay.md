# C46 — M9 통합 수정: Q134 결함 2건 + 서약 재앙 자가 토벌 차단

담당 Codex. 기준은 M9 통합 후보 `4d5af17565e4f8671b92e3f0302400c6a28994e3` (`agent/codex-c45` 위에서 분기 → `agent/codex-c46` 초안 PR). 근거: Dot `Q134` 보고(`2f177e99`) 및 `C45` 24판 측정(`87200985`).

## 수정 3건 (밸런스 페이싱 숫자는 이번 단계에서 바꾸지 않는다)
1. **[Q134 FIX 1 — 390px 서약 모달 레이아웃] (`js/ui.js`, `css/style.css`)**:
   - 서약 제안 창(`special === 'cultOath'`)의 선택지 5개와 「거절한다」 버튼이 `.modal-actions` 한 줄에 몰려 390px에서 폭 37px로 찌그러지고 오른쪽이 잘리는 문제를 고친다.
   - 서약 선택지 목록은 세로 1열(또는 `flex-direction: column; width: 100%`)로 쌓아 390px/1280px 모두에서 재앙명·봉인명과 「거절한다」 버튼이 잘림·세로 찢김·가로 넘침 없이 읽히게 한다.
2. **[Q134 FIX 2 — 「재앙 군세 보급 지원」 적 세력 오지정] (`js/contract.js`)**:
   - 현재 `post('oath', { province: seal.site, issuer: cal, title: '재앙 군세 보급 지원' })`에 `target`이 비어 있어 전투에서 아군 원군도 `마물 군단`, 적도 `적 (마물 군단)` / `마물 군단 1대·2대`로 표시된다.
   - `target`을 현재 빛의 연합 맹주(`s.oath.leader`, 없으면 살아 있는 적대 인간 패권)로 명시해, 아군(길드 + 서약 재앙 마물 지원군) 대 적(인간/빛의 연합 세력 병사) 구도가 정확히 표시되게 고친다.
3. **[C45 측정 발견 — 서약 재앙 자가 토벌 차단] (`js/contract.js`, `js/faction.js`)**:
   - 서약 후(`s.oath`)에는 `c.target === s.oath.calamity`인 토벌·최종 결전(`c.final`, `c.boss`, 일반 `calamity` 의뢰)을 게시판에서 내리고 출격을 차단한다(이미 게시판에 남아 있는 카드는 서약 확정 시 또는 `fillContracts`에서 정리).
   - 서약한 길드가 자기가 모시는 재앙을 스스로 토벌해 `light_return`으로 끝나는 모순을 막는다.

## 검증
- `node --check` 변경 파일 전체 통과, `git diff --check` 통과.
- `node tools/sim/morale_test.js --bot` 366/366, `node tools/sim/battle.js 100` 불일치 0, `node tools/sim/endings.js` 통과.
- **선한 길 회귀 불변**: `SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum`이 기존 기준값(`f8b2beb949f935df0053e8a39aeb1799`)과 완전 일치해야 한다.
- **Chrome 390/1280px 확인**: 서약 모달 390px 세로 1열·잘림/가로 넘침 0, 「재앙 군세 보급 지원」 실제 전투에서 적 세력이 인간/맹주 세력으로 표시됨, 서약 후 자기 재앙 최종 결전 차단 확인.
- **재측정**: `SIM_RESOLVE=battle SIM_OATH=1 SIM_JSON=1 node tools/sim/bot.js 24 300` 재실행 결과를 보고서에 남긴다(자가 토벌 0건 확인).
- `agent/codex` 보고서에 `## C46-m9-fix-q134-and-self-slay — REVIEW`로 후보 SHA·초안 PR·24판 재측정 표를 남긴다. 정본 병합·배포 금지.
