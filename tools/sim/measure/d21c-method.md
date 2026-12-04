# D21c reproducibility

Test tree: `5b53b41e412fa1b1fa8d761a57a15e74164fb2e3`. No edits to the game, facilities, bot policy or save. The report-only tap runs on the checked-in bot with its real battle or roll resolver and default Erden policy.

```sh
python3 tools/sim/measure/d21c-resume.py /tmp/d21c/shards 9
python3 tools/sim/measure/d21c-summary.py /tmp/d21c/shards docs/agents/reports/data/D21b /tmp/d21c/final
bash tools/sim/measure/d21b-gates.sh /tmp/d21c/gates
SIM_PACE_KNOBS='{"on":true}' SIM_FACILITY_KNOBS="$(cat tools/sim/profiles/old_facility.json)" SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum
```

If D21b raw F0 reference is split, concatenate the three gzip members per mode in ascending seed order as `<mode>-R2.jsonl.gz` under a scratch reference directory; `gzip.open` reads concatenated members. Keep `<mode>-R0.jsonl.gz` there too. Testing compares the full serialized bot-result SHA-256, not selected output columns. Unset external SIM_* flags.

- F0/F0r/F1/F1old: same seeds 1–48 in each mode, 400 in-game days or terminal ending. F1noinf/F1notr: battle seeds 1–16 only. Run chunks recoverably: each contains 4 seeds; retry preserves validated individual observations, and the shard is renamed only when all four results are valid.
- Parties (1–5) are ordered by formation, not sorted by the metric. Main comparison uses the first own party. Exact averages are uncapped arithmetic means of actual member levels, excluding the captain as in D21b. No salvation is a failure of T2/T3; numeric salvation timing and related gaps remain missing. Average-only T3b and full-master+T3b are separate; a captain-inclusive sensitivity is supplied.
- Facility and roster day snapshots occur before advancing the day (after bot actions). Capacity-full days, reserve, training ceiling and current gold are actual state. Reserve gate days are observed at the first infirmary cost check (right before the hire pass; creation of an empty party doesn't move reserves); `eligible` is the stricter count with a bed and an affordable hero/elite offer, not guaranteed hires. No claim about whom the bot would have recruited after the first hire.
- Party dates are the in-game formation date and most recent assignment to the current company. Member cap/stage comes from the real levelCap/atCap/heroCh and includes the actual captain in the raw roster for auditing. Day counts are not calendar estimates.
- XP columns: gross, training gross, injured-day rehab gross, cap loss. The training share divides training XP after mentor/genius by all awarded gross, not only effective XP after cap loss. Promotion discount compares the actual accepted tier cost to undiscounted tier cost.
- Fatigue is sampled for actually dispatched own members, including captains. Rest fatigue and injury person-days are end-of-day snapshots. Main activity is 100 × actual dispatches of first-party member heads divided by all first-party roster member-days (includes recovering members); actual mission count is also stored. A dispatch at fatigue ≥80 is normally disallowed. Saved deaths in battle observe the actual deterministic `0xdea7` draw and compare against the prior threshold using the real party modifier and sturdy trait; rolls expose the saved-only `0x736176` draw. No extra RNG draws.
- Paired effect is seed-level F1−control; 2,000 paired resamples, fixed analysis-only seed 21003, percentile 95% intervals on the mean difference. Missing continuous metrics are paired only when both values exist; rates retain all assigned seeds. Separate arm medians are descriptive. F1−F0r is the full facility bundle at the same reserve policy. The infirmary and training ablations each measure removal from F1 and can interact; the requested design does not independently isolate dorm effects. F0r−F0 isolates the bot reserve policy under old facilities.
