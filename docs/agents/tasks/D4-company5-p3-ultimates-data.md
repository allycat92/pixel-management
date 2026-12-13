# D4 — 5인 용병대 3차(P3, 대장 궁극기) 측정·조정안 (GPT 데이터 일감)

`9ba6468` (P3). 짝 비교 기준: P2 `e593ae5`. 봇 기준 md5 `d2e71c96153325183150e908f9f16870`. 설계 `docs/plans/2026-12-02_company5_captain_lieutenant.md` §4·§5.1·§8 과 §0 「P3 끝」 메모. 모든 궁극기 수치는 `js/classes.js` `CAPTAIN_ULT`·`ULT_TUNE`·`ULT_PRESS`·`ULT_PRESS_LEAD` 에 있고 `SIM_ULT_KNOBS` 로 덮어쓸 수 있다. **D3 를 먼저 끝내고** 이것을 한다(D3 의 현실적인 띠 제안을 여기 목표로 쓴다).

## 할 일 (게임 코드 수정 없음 — 도구는 `tools/sim/`·`tools/sim/measure/` 에, 조정안은 숫자로)


1. Ultimates on vs off (SIM_ULT_KNOBS='{"tune":{"on":false}}', paired seeds), per captain. Targets: about +8 to +12 percentage points in 백중 fights, and no single ultimate above +20 points.
2. Fire rate per captain and per forecast band, from real games and swap-ins. Targets: at least 60% in 백중-or-harder fights and at most 25% in 압도. Known outliers to fix through press values or trigger numbers: demonhunter, liberator and shadowlord are low in hard fights; warlord, spellblade, elfwarden and siegemaster are high in easy fights. Also confirm lancer, fixer and dragonslayer with the new ULT_PRESS_LEAD leader branch (swap-in 압도 31/31/25%).
3. kit_sweep with ultimates on vs off against the new D2 target (full captain kit 1.25–1.45, floor 1.10). Retune CAPTAIN_ULT numbers only, the 10 weak captains first.
4. Refit BM_CAL_ULT (category values and band factors) and the `fire` values, and recalibrate BM_CAL_*; the forecast is pessimistic again (우세 90.8%, 백중 60.1%).
5. ULT_ROLL: roll-mode gold and win rate within ±15% of P2, comparing 24–48 paired runs.
6. Tie-breaker hero fights: win rate against P2, now that enemy lieutenants use their full kit (acts, lead.p, ultimate) at ×0.9 and allied ones get their kit at TB_ALLY_K with no cut. Check hexer, marked-trigger and enemy-ultimate frequency.
7. Replay mismatches (tools/sim/battle.js with more reports): whether revive, undying or no-rout ultimates flip lost fights into wins. Also confirm that roll-mode report.replayUlts matches the battle shown on screen.
8. Determinism with longer shadow.js --check runs in battle mode.
9. The late-game share of the Lv20 awakening (+25%).
10. Cut-in counts at 1x and at 2x/4x now that regular cut-ins are admitted on the 700 ms gap. Report the numbers for the owner.

## 보고
`gpt-qa.md` D4 절(대장별 표 + 조정할 수치 JSON(`SIM_ULT_KNOBS` 형식) + 명령). `agent/gpt-qa` 에만 push.
