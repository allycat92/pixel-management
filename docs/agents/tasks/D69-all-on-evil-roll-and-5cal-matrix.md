# D69-all-on-evil-roll-and-5cal-matrix — 4스위치 ON 완전체(`c0b8b116`) 악의 길 굴림 모드 + 5대 재앙 전투 매트릭스 측정

- **담당**: Dot (GPT) — 독립 측정 (보고 브랜치: `agent/gpt-qa`, 보고서: `docs/agents/reports/gpt-qa.md`)
- **대상 커밋**: `c0b8b116` (`origin/claude/dot-fantasy-management-game-saupju` — 4스위치 기본 ON + C66 빛 대장 차단 + C67 굴림 R2 + C71·C72 포함)
- **게임 코드·자산 변경 금지** (순수 시뮬레이션 측정 보고)

## 배경
- `D64`·`D68`로 4스위치 ON 선한 길(전투·굴림)과 악의 길(전투 기본 24시드)은 검증이 끝났으나, ① **악의 길 굴림 모드(`SIM_RESOLVE=roll SIM_OATH=1`)** 와 ② **4스위치 ON + C66 반영 후 5대 재앙별 악의 길 전투 매트릭스**는 아직 미측정이다.

## 측정 조건
1. **파트 A — 악의 길 굴림 모드 24시드** (`SIM_SEED=1 SIM_WORLD=2 SIM_RESOLVE=roll SIM_OATH=1`, 24시드 × 365일):
   - `dark_victory` / 파산 / `light_return` / 미종료 건수.
   - 서약일·승리일·서약 후 소요 일수(최소/중앙/최대) 및 빛의 군세 3형태(`wingchurch` / `heavencrown` / `heroes`) 분포.
   - `C66` 빛 계열 대장 서약 차단 및 수도 소유권 불일치(0건 여부) 확인.
2. **파트 B — 4스위치 ON 악의 길 5대 재앙 전투 매트릭스** (`SIM_SEED=1 SIM_WORLD=2 SIM_RESOLVE=battle SIM_OATH=1 SIM_OATH_CAL=<5종>`, 재앙별 5시드 = 총 25판 × 365일):
   - 5대 재앙(`demons`, `beasts`, `undead`, `dragons`, `frost` 등 세계 2 재앙 5종)별 승패·파산·서약 후 소요 일수·빛의 군세 3형태 분포·오류/불일치 0 여부 확인.

## 보고 항목
- 파트 A·B 요약표, 이상치(파산·미종료·오류·불일치) 여부 및 원인 요약, 재현 명령과 JSON MD5.
