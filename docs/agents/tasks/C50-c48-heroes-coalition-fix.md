# C50-c48-heroes-coalition-fix — Q138 FIX: 양쪽 패권 완전 멸망 시 영웅 연합군 맹주 선택 & UI 문구 중복 제거

- 담당: Codex (구현)
- 배정: 총괄(Gemini) — 2026-12-14 (Dot `Q138` `16087144` FIX 후속)
- 기준 커밋: `origin/agent/codex-c48` (`7aba134c369d0e31534a5cf72a41849854b5a960`, PR #14)
- 납품 브랜치: `agent/codex-c50` (또는 `agent/codex-c48` 업데이트) + 초안 PR, `origin/agent/codex`에 `REVIEW` 보고.

## 배경 (Dot Q138 재현 결함)

1. **FIX (필수)**: 교단(`church`)과 왕국(`crown`)이 모두 완전히 멸망(영지 0곳)했을 때, `oathEnemy()`가 `FACTIONS[f].hegemon`만 검색해 `null`을 반환합니다. 그 결과 `chooseLightHostForm()`이 이미 멸망한 `s.oath.leader`를 그대로 유지하고, `openHeavenGate()`로 「영웅 연합군」 뉴스가 뜬 직후 같은 날 `oathEndingCheck()`가 `isDestroyed(f)`를 보고 전투 없이 즉시 `dark_victory`로 끝내 버립니다.
2. **낮음 (함께 수정)**: `js/ui-tabs.js`의 `.heaven-gate-status`가 `heroes` 형태에서 `하늘의 문 개방 · 빛의 군세: 영웅 연합군 (영웅 연합군)`으로 괄호 안 이름을 중복 출력합니다.

## 구현 명세

1. **`js/faction.js` — `heroes` 형태 맹주 선택을 정본(`world_v2.json`)대로 보완**
   - `world_v2.json` 정본: `"leader": "살아남은 가장 강한 세력의 군주 + 영입되지 않은 영웅 대장들"`, `"capital": "맹주 수도"`.
   - `chooseLightHostForm()`의 `heroes` 분기(및 필요 시 `oathEnemy()` 폴백)에서 `church`/`crown`이 모두 멸망했을 때, **살아남은 비재앙 세력 중 수도(`CAPITALS[f]`)와 영지가 있는 가장 강한 적대 세력**(예: 북부·엘프·부족·자유도시 등 `this.aliveFactions().filter((f) => !this.isCalamity(f) && CAPITALS[f] && this.guildHostile(f) && this.provincesOf(f).length).sort((a, b) => this.strength(b) - this.strength(a))[0]`)을 맹주로 선택.
   - 이에 따라 양쪽 패권이 모두 완전 멸망했더라도 살아남은 일반 세력이 있으면 그 세력의 수도를 표적으로 「영웅 연합군 수도 공략」 카드가 게시되고, 실제 전투(미영입 영웅 대장 + 천사 병사 포함)를 치러 승리해야 `dark_victory`가 되도록 함. (모든 비재앙 세력이 전멸한 극단 상황에서만 기존대로 즉시 `dark_victory` 허용.)

2. **`js/ui-tabs.js` — 중복 괄호 제거**
   - `gate.leader === gate.name`이면 괄호를 생략해 `하늘의 문 개방 · 빛의 군세: 영웅 연합군`으로 표시.

## 검증 체크리스트

- `node --check` 변경 JS 파일, `git diff --check`, `morale_test.js --bot` 366/366, `battle.js 100` 400건 불일치 0.
- 선한 길 MD5 `f8b2beb949f935df0053e8a39aeb1799` 완전 일치.
- Node 재현 검증: `church`·`crown` 양쪽을 `destroyFaction`으로 완전 멸망(0곳)시킨 뒤 D89→D90 하루 진행 시 ① 자동 `dark_victory`가 발생하지 않고 ② 살아남은 가장 강한 세력이 `oath.leader` 및 `heavenGate.faction`으로 지정되며 ③ 그 세력 수도로 「영웅 연합군 수도 공략」 카드가 게시되고 ④ 전투 편성에 미영입 영웅 대장 + 천사 병사가 등장하며 ⑤ 승리 시 `dark_victory`가 열리는지 확인.
- 24시드 `SIM_OATH=1` 요약(서약 후 중앙 85–100일 유지, 자가 토벌 0, JS 오류 0).
- 게임 브랜치 병합 및 에셋·모션 변경 금지.
