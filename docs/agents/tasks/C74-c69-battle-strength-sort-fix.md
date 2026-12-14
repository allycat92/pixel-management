# C74-c69-battle-strength-sort-fix — Q150 FIX: 전투 모드 추천 편성 전력 정렬을 카드 표시 전력과 통일

- **담당**: Codex (납품 브랜치: `agent/codex-c74`, 보고 브랜치: `agent/codex`)
- **기준 브랜치/커밋**: `origin/agent/codex-c70` (`1fc916999d352fc21980debee29920069a126171` — `C68`+`C69`+`C70` 통합 스택 위에서 작업)
- **근거**: Dot `Q150` 실브라우저 QA (`a5ae30b0`) FIX 1건 (`C68`·`C70` 및 나머지 `C69` 항목은 모두 통과).

## 문제 요약 (`Q150`)
- 전투 모드에서 출격 카드(`strengthText`)는 `Stats.strength(Game.muster(...))`로 전력을 표시한다(예: `playtest/near_final.json` D221에서 새벽 종 13,423 · 폭풍 12,291 · 들불 11,730).
- 그러나 `js/ui-tabs.js`의 `fillPick`은 두 모드 모두 `Game.unitsPower(c, [u])`로 정렬해(들불 10,225 > 새벽 종 9,655), 전투 모드에서 「추천 편성」을 누르면 화면상 최고 전력(새벽 종 13,423) 대신 더 낮은 들불(11,730)이 선택된다.

## 수정 요구사항
1. **`js/ui-tabs.js` (`fillPick`)**:
   - `battle` (`Game.battleMode()`)일 때는 후보 정렬 점수를 출격 카드(`strengthText`)가 쓰는 것과 동일한 **`Stats.strength(Game.muster(...))`**(해당 후보의 실제 편성 `u` 기준, 즉 탈진 `< 80` 필터가 적용된 출격 단원 기준)로 계산해 내림차순 정렬한다.
   - 굴림 모드(`!battle`)에서는 기존 `Game.unitsPower(c, [u])` 정렬을 유지한다.
   - 기존 동작 보존: 이야기 영웅 필수 우선 포함, 탈진(피로 ≥ 80) 제외, `lastPick` 세션 복원/초기화, `band`/`.R` 미노출, `Game.state`/RNG 불변.
2. **검증**:
   - `playtest/near_final.json` D221 재현 조건(출격 중 단원 대기 복귀 후 #1160 「모래 신전 정찰 임무」 추천 편성)에서 화면 최고 전력 용병단(새벽 종 13,423)이 최우선 선택되는지 확인.
   - 굴림 모드 추천 편성, 이야기 영웅 우선, 피로 80 제외, `verify_all.js --quick` 통과 및 MD5 3종 일치 확인.
