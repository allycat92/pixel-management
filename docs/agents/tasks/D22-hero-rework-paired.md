# D22 — 영웅 개편 짝 비교 (GPT 데이터 일감)

**주인 (2026-12-05):** 영웅 개편 시안 승인 — 성장률 A(끝까지 약 1.4배), 1장 옵션은 영웅마다 하나로 고정, 새 영웅 10명. 「두 시안을 일감으로 나눠 구현 시작」.
- 시안: `docs/plans/2026-12-05_hero_rework.md` (§2 시점·상한, §3 장 보상 예산, §5 풀, §8 이 측정).
- 코드는 총괄이 넣었다(H1–H3, 새 판 표시 `s.paceRule = 4`). **게임 코드(`js/`)는 고치지 않는다.** 값은 환경 변수로만.
- 기준: 이 일감을 올린 게임 브랜치 커밋.

> md5 기준은 12-05 나린 4단 상향(`1a42880`) 뒤 값이다. 이 커밋보다 앞의 게임 브랜치로 재지 말 것. 측정 전에 표의 md5 부터 맞는지 확인.

## 스위치·md5
| 판 | 환경 | md5 (`SIM_JSON=1 node tools/sim/bot.js 6 200 \| md5sum`) |
|---|---|---|
| 끔 | (없음) | `c7fb61411d327a95518b439e6d805444` (그대로여야 함) |
| paceRule 3 (12-05 이전 켬) | `SIM_PACE_KNOBS='{"on":true,"rule":3}'` | `eb4c31d5909f80ed90988b49ca6d3f03` (그대로) |
| paceRule 4 + 옛 영웅 | `SIM_PACE_KNOBS='{"on":true}' SIM_HERO_KNOBS="$(cat tools/sim/profiles/old_hero.json)"` | `eb4c31d5909f80ed90988b49ca6d3f03` (최종 결전 사천왕은 굴림 판정 4슬롯이라 200일 안에선 같음) |
| paceRule 4 (새 기본) | `SIM_PACE_KNOBS='{"on":true}'` | 총괄이 STATUS 에 적은 값 |

- `SIM_HERO_KNOBS` 는 `js/classes.js` `HERO_PACE` 를 덮는다: `{"off":true}` 옛 영웅 규칙, `{"rewards":false}` 장 보상 끔(H1 만), `{"pool":["kai","seraphine","lyra","grom","astel","marisol","oswin"]}` 풀 고정, `gate`·`bond`·`caps`·`growth`·`mul`·`joinLv` 표.

## 팔 (전투 시드 1–48, 400일, `--resolve battle`; 굴림 1–48 은 참고)
| 팔 | 환경 |
|---|---|
| P3 | `SIM_PACE_KNOBS='{"on":true,"rule":3}'` (지금 켬 판) |
| H1 | `SIM_PACE_KNOBS='{"on":true}' SIM_HERO_KNOBS='{"rewards":false,"pool":[지금 7명]}'` |
| H12 | `SIM_PACE_KNOBS='{"on":true}' SIM_HERO_KNOBS='{"pool":[지금 7명]}'` |
| H123 | `SIM_PACE_KNOBS='{"on":true}'` (풀 무작위 4–6명, 새 기본) |

## 잴 것 (시안 §8)
1. 영웅 1·2·3장 날·레벨 vs 대원 상급(L10)·최상급(L20) 날·레벨. 관문별 상한 대기 일수. 합류 레벨 띠(E3·D6·C10·B14·A18)가 그 등급 진입 때 주력 평균 −3 안팎인지.
2. 장 전후 강해지는 폭(키트 훑기 — `tools/sim/kit_sweep.js` 방식, 같은 영웅·같은 레벨에서 장 색인만 바꿔): 예산 +20 / +6.7 / +9.4% ±2%p 안인가. **특화 영웅과 보완 영웅의 1장 폭 차이.** 영웅마다 표(17명).
3. 영웅/대원 비 L10–60 (마리솔·오스윈 포함 — 2장짜리는 2장 끝에 끝 단계).
4. T3b(5개 단 각각 평균 50) 통과 판 수, D21d S3 의 「Lv40 영웅 둘이 남은 단」이 사라지는지. 약한 단에 상한 걸린 영웅이 있는지.
5. A·S 등급 날, 구원 날 분포 [p10–p90], 300일 근처인지.
6. 풀: 판마다 인원(4/5/6) 분포, 치유 계통 보장, 연고 세력 평판 −30 이하로 못 온 영웅 수(예비 규칙이 아직 없다 — 몇 판에서 생기는지만).
7. 짝 비교 H1−P3, H12−H1, H123−H12 (같은 시드 부트스트랩 2000).

## 결정성 문
위 표의 첫 셋은 그대로여야 한다. `SIM_SHADOW=1` 도 끔·rule 3 둘 다.

## 납품 (`agent/gpt-qa`)
- 도구 `tools/sim/measure/d22-*`, 보고 `docs/agents/reports/gpt-qa.md` 「D22」 절(결론 다섯 줄 먼저 — 고칠 값 후보가 있으면 `HERO_PACE`·`HERO_REWARDS` 키로).
- push 후 queue 줄 `REVIEW`.
