# D17 — 정화의 불꽃 궁극기 발동 조건 (GPT 데이터 일감)

이 일감을 올린 커밋 기준(시안은 총괄, GPT 는 데이터만 — `GPT_QA_STANDING.md` DATA).
- **봇 md5 기준 `75707f3cba69274d4c281f26d458a6fb`** 그대로 (plain·`SIM_SHADOW=1` 같음). D16 반영(아그네스·이슈린·아르보렌 `fire` 재보정)은 md5 에 안 잡힌다.
- 판정 기준은 D9–D16 과 같다(3단 띠 1.25–1.50·바닥 1.20, 갭 ≤ 35%p, 압도 발동 ≤ 25%, 켬 팔 깎기 금지). 키트 받음은 옛·새 보존 묶음(`tools/sim/measure/pools/`) 모두 통과, 셋째 참고. 대장 판정은 그 후보 빌드 자신의 예상으로. 도구는 `d16-*` 를 복사해 `d17-*` 로.

## 왜 (plan §21)
레오폴트(`purifier`, 3단) 지금 궁극기 「심판의 불기둥」 `trig: [['and', ['cluster', 3, 30], ULT_PRESS]]` (ULT_PRESS = `['allyLow', 0.5]`), ×2.8 / 뒤불 ×1.6, `fire` 0.92. D16: 팀 1.300/1.326 은 띠 안, 그런데 **압도 발동 35.4% / 37.5% (옛/새) — 두 묶음 모두 25% 위**. 피해 손잡이 ×2.5·×3.0·화상 2중첩은 압도율을 못 움직였다 → 발동 조건을 한 축씩.

## 할 일

### A. 발동 조건 후보 (한 축씩, 피해 ×2.8 그대로)
| 후보 | trig |
|---|---|
| p35 | `[['and', ['cluster', 3, 30], ['allyLow', 0.35]]]` (초원의 칸 꼴 압박) |
| c4 | `[['and', ['cluster', 4, 30], ULT_PRESS]]` |
| n2 | `[['and', ['cluster', 3, 30], ['allyLowN', 2, 0.5]]]` (아그네스 꼴 — 아군 둘이 절반 아래) |

각 후보: 팀 끔/켬 n80·n160, 옛/새/셋째 묶음의 백중 끔→켬·갭·압도 발동·현행 켬 대비 Δ(1 SE)·예상 띠 이동, 그리고 세 묶음 합산 발동률(새 `fire` 값).

### B. 띠 밖으로 떨어진 후보만 보정 한 단
압도 문을 통과했는데 팀 켬이 1.25 밑으로 떨어진 후보는 피해 ×2.8 → ×3.0 을 더한 줄 하나만 더 잰다(두 축 동시는 이 경우만).

### C. 결정용 표와 결정성 문
- 맨 위 표: 후보마다 `받음` / `안 됨` 과 까닭, **받을 trig·피해·fire 숫자로**. 모두 안 되면 가장 가까운 후보와 남은 차이.
- 결정성 문: `node tools/sim/battle.js 100`(불일치 0·겹침 통과), 봇 md5(plain·`SIM_SHADOW=1`) = 위 기준, `node tools/sim/shadow.js 6 200 --check`, `node tools/fxpreview/check.js`, `node tools/world/check.js`, `python3 tools/world/export_v2.py --check`, `node tools/sim/endings.js 8 365`.

## 보고
`gpt-qa.md` 「D17-purifier-ult-trigger」 절. 새 스크립트는 `tools/sim/measure/d17-*` 에(게임 코드 수정 없음 — 후보는 측정 과정 안에서만 덮어쓴다).
