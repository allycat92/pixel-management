# Q133 — C42 M9 악의 길 1단계 실플레이·전투 모드 QA

담당 GPT (Dot 일반 QA). 검수 대상: [PR #8](https://github.com/allycat92/pixel-management/pull/8) 후보 `00f50ecbbad521480f01413945d9c5645c9cab7c` (`agent/codex-c42`), 기준 `64f408d9`.

## 확인 항목
1. **전투 모드(`resolve: 'battle'`) 실제 파견·귀환 확인** (Codex는 통제 굴림만 확인했으므로 전투 모드 검증 필수):
   - `window.M9_KNOBS = { corruption: 30 }`으로 새 기본 판 시작 → 「봉기 지원」과 「별의 서고 파괴 공작」 카드가 게시판에 올라오는지 확인.
   - 두 의뢰를 **전투 모드**로 실제 출격·전투·귀환시켜, 승리 시 각각 `s.rebellions[h]` (`cause: 'guild'`) 및 `sabotageSeal('starvault')`(별의 그림자 `scourge_star` 또는 공명) 발동과 타락 `+6`(30→36→42)을 확인한다.
2. **화면·경계·옛 저장 호환 (390px / 1280px)**:
   - 타락 0 신규 판 및 타락 필드 없는 옛 저장: 세력 탭 타락 문구 미표시, 악의 의뢰 0건, 기존 화면과 차이 없음.
   - 타락 29 → 차단 / 타락 30 → 최초 접촉 소식 1회 + 세력 탭 `타락 30/100 · 추종 세력 접촉` 표시, 가로 넘침·JS 예외 0.
   - 에우리아 2장 완료 상태에서 「별의 서고 파괴 공작」 차단 확인.
3. **보고**: `agent/gpt-qa`의 `docs/agents/reports/gpt-qa.md`에 후보 SHA, PASS/FIX, 전투 모드 확인 결과와 미확인 사항을 남긴다. 코드·에셋·정본 수정 금지.
