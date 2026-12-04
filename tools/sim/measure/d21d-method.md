# D21d reproducibility

Tested game tree: `e2cf2dfe7c7ecbbf5e8ec2f8e1347ac5bee85d38`. Code in `js/` and bot policy unchanged. Simulation arms use only `SIM_PACE_KNOBS`, `SIM_RANK_KNOBS`, and (S1h) `SIM_LEVEL_KNOBS` as defined in the task. Each run verifies effective cap/clauses at boot. No calls to the mutating `Game.sealReady()` from the observer.

```sh
python3 tools/sim/measure/d21d-resume.py /tmp/d21d/shards 9
python3 tools/sim/measure/d21d-summary.py /tmp/d21d/shards /tmp/d21d/final
bash tools/sim/measure/d21b-gates.sh /tmp/d21d/gates
```

The runner shards by 4 seeds; valid observations already in a shard or interrupted partial are kept. Seed 1 through 48 per arm, two real resolver modes, 480 runs. Bot advances up to 500 times; data availability and all deadline classifications are cut off at the in-game **D500**, not D501. A death, bankruptcy or another ending is not an unfinished run. A held D500 run is still running, unready, and has an unresolved seal wait at the D500 census. Cases without a pending seal are separated. `9999` is a horizon-safe value to turn off the old day-300 release; it is not a code change to true indefinite behavior. `null` was not used. Whisper unchanged (`tbWait:false`).

T1 is the first company by formation on the actual A-rank day. T2 is first three companies at salvation with 4/4 top-tier non-captains. T3b is all five own companies averaging at least 50, excluding captains; contract story heroes' tier for the gate uses `Game.examTier`. The full-master variant is also given. The two seal clauses use `Game.examCount` exactly (minimum total head count, member tier and average, captain level). The in-game latch can preserve readiness after a member leaves or falls; the actual ending snapshot may differ. Raw includes the D500 snapshot/shortage and final end snapshot.

Every 30 days through preparation, record each company's level average, master count, captain, capped heroes, mean of five and weakest, including the days spent waiting. The sample available for monthly held summaries shrinks as companies prepare or games end. Hold duration counts days surveyed while held. Individual held seal history and actual release are recorded. For event rates the interval is first hold day inclusive to release day exclusive (or terminal/censor); `log` counts world-tagged lines, `news` counts world news cards, and the two may overlap. Distinct faction deaths and defer records are reported, not assumed from card text. D400+ cash is actual daily observation on 10-day grid, conditional on the run still reaching those days.

Salvation timing summaries consider only observed salvations and always report their denominator and competing terminal outcomes. Deadline outcomes use all 48 assigned seeds. Paired difference is right arm minus left, paired by seed, with 2,000 percentile-bootstrap resamples (resampling seed indices) for mean differences. Actual salvation-day deltas use only seeds salvaged in both arms. `salv_or_501` is a conservative common-window day score that assigns 501 to non-salvation, expressly not a projected ending date.
