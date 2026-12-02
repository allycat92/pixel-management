# 대장 영입 난이도 측정과 보상 초안 (보류, 2026-12-02)

주인 12-02: 「대장 영입 보상쪽은 3단계서 어차피 데이터가 또 바뀔텐데 그때 하고」 — 용병대 재편 3단계(궁극기·패시브) 때 다시 본다. 아래는 멈춘 작업(wkwc18jkf)의 측정·설계 기록. 코드에는 들어가지 않았다.

## 측정 (봇)

METHOD. I added a scratch tracker around tools/sim/bot.js run() (onStart/onDay/onReport), with no edits to tracked files. It ran 365-day bot games, seeds 1-40, in four sets: world 1 battle (38 usable runs), world 2 battle (40), world 1 roll (35) and world 2 roll (40). For every captain it records the day of each status change (challenge / pursuing / joined / lost / foe), the first day each condition held, the unmet conditions at the moment it was lost, and each recruit-story fight with its outcome and forecast band.
Strength: one company of the captain plus a warrior, an archer and a cleric of the same level (both promoted at L10+), cohesion 50. Each captain fought 40 real Battle.run fights per level, spread over hunt, defense, raid and escort jobs at a fixed star for that level (L5 at ★4, L12 at ★7, L16 at ★8, L20 at ★9). I recorded the win rate and the game's own forecast R. The strength score is the mean win rate at L12/16/20; the overall mean is 0.29.
Caveat: the bot never chases a challenge (it hires to full, never takes 열세 fights, takes 백중 1 time in 3), so a join % measures how often a captain arrives during ordinary play. Below I also give the structural odds for a player who does chase it.

PHASE TIMING (battle mode). Early phase opens at rank E around day 10. mid1 opens day 40 (world 1) / 49 (world 2). mid2 opens day 64 / 76.5. late opens day 78 / 96. Rank S comes around day 92 / 122. World 2 games end at day 135 (median): 36 salvation and 4 darkness endings. So in world 2 the late captains get about 40 days, and several captains 'met' their challenge but were still 'pursuing' when the game ended.
Join level is max(phase level, rank×2+2): early 5, mid1 9, mid2 12, late 16; the starter joins at L2. There are no join rewards beyond the unit itself. The two recruit-story contracts pay ×1.3 gold and ×2 rep.
Recruit-story fights are not the blocker: they lose about 10-20% (forecast mostly 우세/압도). The exception is demonhunter's chapters, which lost 5 of 7 in world 1 battle.

RANKING, hardest first. Join counts are battle mode, world 1 then world 2 (roll mode in brackets). Strength rank is out of 33 captains (starters included); the phase mean is the average strength of that captain's recruit-phase group.

1. lightbearer (late): 12 consecutive wins on jobs forecast 백중 or worse, plus 90 days with no deaths. Joined 0/38 and 0/40 [0/35, 0/40]. Bot streaks ended at 0-4/12. At about 50% per 백중 fight, a 12-streak needs roughly 8,000 fights, and any loss (even an easy job) resets it. Effectively impossible in battle mode. Strength 0.45, rank 6 (phase mean 0.45).
2. archmagus (late): 5 master-tier (최상급) members by day 140. Joined 0 in all 153 runs; at the deadline every bot had 0/5 masters. Blocked by the slow leveling. Strength 0.67, rank 1, the strongest captain.
3. pilgrim (early): 6-streak on 백중-or-worse jobs, plus 40 days no deaths, by day 70. Joined 0/38 and 0/40 [1/35, 1/40]. Streaks reached 0-3/6. Even at about 55-60% per fight it takes 60-120 hard fights inside a 60-day window. Strength 0.19, rank 24 (phase mean 0.30). Hard and weak.
4. spellblade (mid1): 10 magic jobs plus 6 promoted (상급) members by day 80. Joined 0 in all 153 runs. At the deadline most bots had 0-1/6 promoted members, magic 3-6/10. Blocked by the slow leveling. Strength 0.13, rank 29 (phase mean 0.22). Hard and weak.
5. warlord (mid2): 9 campaign wins plus 4 own companies by day 75. Joined 0/38 and 0/40 [18/35, 38/40 in roll mode, where rank B comes earlier]. In world 2 battle, mid2 opens at day 76.5 (median), so warlord was already lost on arrival in 22/40 runs; world 1 left a median of 12 days. Strength 0.22, rank 22. Hard and average-to-weak.
6. siegemaster (mid2): 8 sieges by day 130. Joined 0/38 and 0/40 [6/35, 6/40]. Bots reached 3-6/8. Strength 0.16, rank 27. Hard and weak.
7. titan (late): one win on a job forecast 열세 or worse, plus clans standing ≥20. Joined 0/78 (the bot never takes 열세). In world 1 the clans were destroyed in 33/38 runs. A deliberate player needs about 5 tries at about 20% each, plus the clan standing. Strength 0.52, rank 2.
8. dragonslayer (late): 5 calamity-boss kills by day 120. Joined 4/38 and 0/40 [31/35, 1/40]. World 2 bots had 0-1 bosses at the deadline. Strength 0.45, rank 5.
9. demonhunter (late): calamity has risen, plus 8 wins against the calamity, plus 30 days no deaths. Joined 1/38 and 0/40 [9/35, 0/40]. Calamity wins mostly 1-4/8; in world 2 it 'met' 8 times but the game ended first. Strength 0.30, rank 17, below the late mean of 0.45. Hard and weak for its phase.
10. runesmith (early): hold 4,000 gold by day 40. Joined 1/38 and 0/40 [19/35, 17/40]. The bot held 1,000-2,200. A hoarding player could do it. Strength 0.38, rank 10, above the early mean.
11. admiral (mid1): cities standing ≥50 plus 12,000 gold by day 90. Joined 1/38 and 0/40 [15/35, 11/40]. Strength 0.28, rank 19. Hard and average.
12. frostjarl (mid2): north standing ≥40, crown ≤0, north alive. Joined 2/38 and 0/40 [3/35, 7/40]. The north was destroyed in 35/38 world-1 battle runs; in world 2 the north standing rarely reaches 40. Strength 0.32, rank 15.
13. inquisitorlord (mid2): church ≥60, elves ≤-20, 4 counter-spy jobs, church alive. Joined 3/38 and 0/40 [7/35, 13/40]. In world 1 it was lost in 25 runs because the elves were destroyed (see the quirk in notes). In world 2 it stalled at counterspy 2-3/4. Strength 0.14, rank 28. Hard and weak.
14. bard (early): rep 300 while the guild has ≤7 members. Joined 1/38 and 3/40. The rep is reached around day 26-28, so the member cap blocks it, and that cap is a bot artefact: easy for deliberate lean play. Strength 0.19, rank 23.
15. beastmaster (early): 22 monster jobs by day 40. Joined 6/38 and 7/40. Bots reached 14-20/22. Strength 0.39, rank 9.
16. windhunter (early): rank D by day 22. Joined 16/38 and 7/40. The median day for rank D is 23 / 26, so this is a race. Strength 0.49, rank 3: hard-ish and strong.
17-21, faction-standing captains (world flow decides). Battle-mode joins, world 1 then world 2:
- liberator: 5/38 and 4/40. Clans destroyed in 30/38 world-1 runs. Strength 0.24.
- khan: 9/38 and 4/40. Clans destroyed; in world 2, raids stalled at 5-7/8. Strength 0.40.
- hexer: 10/38 and 3/40. Strength 0.18.
- elfwarden: 15/38 and 3/40. Elves destroyed in 22 world-1 runs. Strength 0.41.
- saintknight: 16/38 and 1/40. In world 1, 18 losses come from the clans being destroyed (quirk). Strength 0.08, rank 32.

EASIEST:
- shadowlord: 3 백중 wins by day 80. Joined 28/38 and 26/40. Strength 0.17.
- pirateking: 10,000 gold plus 5 백중 wins. Joined 38/38 in world 1; in world 2 it 'met' 22/40 but only 2 joined before the game ended. Strength 0.10, rank 31.
- shadowqueen: 8 백중 wins plus 15,000 gold. Joined 38/38 in world 1, 1/40 in world 2 (game end). Strength 0.34.

STRENGTH TABLE (win rate at L12/16/20 → score; L5 win; join level in brackets):
- starters, L2: tactician 0.61/0.38/0.45 → 0.48; lancer 0.36; ironwall 0.33; blademaster 0.32; huntress 0.31; veteran 0.28; hedgemage 0.26; fieldmedic 0.11; fixer 0.07.
- early [L5]: windhunter 0.49; beastmaster 0.39; runesmith 0.38; bard 0.19; pilgrim 0.19; shadowlord 0.17.
- mid1 [L9]: elfwarden 0.41; admiral 0.28; liberator 0.24 (forecast R 1.08 but real win 0.24); hexer 0.18; spellblade 0.13; saintknight 0.08.
- mid2 [L12]: khan 0.40; frostjarl 0.32; warlord 0.22; siegemaster 0.16; inquisitorlord 0.14; pirateking 0.10.
- late [L16]: archmagus 0.67; titan 0.52; dragonslayer 0.45; lightbearer 0.45; shadowqueen 0.34; demonhunter 0.30.

The lead passives are nearly the same within a phase: power 0.02-0.08, except titan 0.12 and tactician 0.10. Late captains add vsCalamity 0.1-0.25. Stat tilts are ±0.4 growth.

VERDICT:
- Clearly harder than their phase, in battle mode: lightbearer, archmagus, pilgrim, spellblade, warlord, siegemaster, titan, dragonslayer, demonhunter, runesmith, admiral, frostjarl, inquisitorlord.
- Hard with no matching merit (at or below their phase's strength): pilgrim, spellblade, warlord, siegemaster, admiral, inquisitorlord, demonhunter, and frostjarl at about average.
- Hard with merit already: archmagus, titan, dragonslayer, lightbearer (all strong), windhunter, runesmith. But archmagus and lightbearer are close to impossible, and spellblade and archmagus are gated on promotions, so they get easier once leveling is fixed.
- The three easiest (shadowlord, pirateking, shadowqueen) are among the weaker captains, so the current inversion is mostly hard-and-weak rather than easy-and-strong.

Scratch files (none tracked):
- /tmp/claude-0/-home-user-pixel-management/e0835d66-bd95-539c-bed6-4bd85f4f7ab9/scratchpad/captrack.js — per-run tracker. Usage: node captrack.js seed days world roll|battle.
- /tmp/claude-0/-home-user-pixel-management/e0835d66-bd95-539c-bed6-4bd85f4f7ab9/scratchpad/analyze2.py — summary script; run it from the scratchpad directory.
- /tmp/claude-0/-home-user-pixel-management/e0835d66-bd95-539c-bed6-4bd85f4f7ab9/scratchpad/strength.js — company duel sweep. Usage: node strength.js LEVEL SEEDS.
- Raw output: the runs/ folder and str_{5,12,16,20}.json in the same scratchpad. Of the world 1 battle runs, files 39 and 40 were unreadable, so 38 were used.

Things worth knowing for the fix:

1. Faction-destroyed quirk in js/captains.js evalCond 'standing'. It returns dead = isDestroyed(f) even for max-type conditions, where the captain wants the guild hostile to that faction. Once the clans or elves are destroyed, saintknight (clans ≤-10) and inquisitorlord (elves ≤-20) are permanently lost, although "hostile to a dead faction" is trivially met. In world 1 battle this caused 18 saintknight losses and 25 inquisitorlord losses. The 'alive' conditions on liberator, khan, elfwarden and frostjarl are intended, but they too are lost most of the time in world 1 battle: clans 26-30/38, elves 22/38, north 35/38.

2. Battle-mode stat mapping. hardStreak still counts 백중-or-worse jobs (about 50% win each), and any loss resets it. That makes pilgrim (6) and lightbearer (12) near-impossible. The captains.js comment says the mapping was already loosened once for titan and shadowqueen; the streak conditions may need the same treatment (shorter streaks, or count 우세 jobs).

3. Deadlines that ignore when the phase opens:
- warlord (day 75) opens at rank B, around day 64 in world 1 and 76.5 in world 2. In world 2 battle it was already lost on arrival in 22/40 runs.
- dragonslayer (day 120): 24 days of window in world 2.
- spellblade (day 80): 31 days in world 2.
- World 2 games also end around day 135 (salvation), so demonhunter, pirateking and shadowqueen often 'met' their challenge but never finished the recruit story.

4. Promotion-gated challenges. spellblade (6 promoted members) and archmagus (5 masters) were never achieved in 153 runs, because units promote too late. This is the same root cause as the owner's leveling complaint; speeding up leveling will ease them.

5. World 2 only: unrecruited captains can be taken as enemy lieutenants by the seal-whisper event (status 'foe'). Up to 4/40 runs per captain. They are then lost if ransomed or killed.

6. Strength caveats:
- The test company is warrior + archer + cleric, so cleric captains (fieldmedic, saintknight, pilgrim, inquisitorlord) duplicate the healer and may be slightly understated.
- 40 fights per level gives about ±8 percentage points of noise.
- The game's forecast R overrates melee warrior captains relative to the real win rate (liberator: R 1.08 but 0.24 won; warlord likewise) — possibly a BM_CAL_LEAD calibration issue, outside this task.

7. Current merit for hard captains is only the higher join level (L9/12/16 vs starter L2) and the ×1.3 gold / ×2 rep story contracts. There is no extra join reward.

## 보상 설계 초안 (심사 판)

BASE: design A (hand-assigned tiers from measured difficulty and strength, so the owner can read and edit them directly). Grafted from B:
- HEADROOM: captains that are hard but already strong get gifts instead of raw power.
- The merit is frozen onto the captain at join (m.merit), so saves and already-joined captains keep their old stats.
- Gift rolls use the join mission rng r (Q35), never Math.random.
- Small rep gift.
- A deadline floor, so a challenge is never "lost on arrival".
- A chase bot and calibration tool.
B's computed difficulty score is left out: it mis-ranks demonhunter and is blind to world and faction differences. It can come later as a lint in the calibration tool.

PRINCIPLE: only a captain that is hard for a deliberate player gets a merit, and the merit is shown on the 모집소 challenge card (ui-tabs.js ~958) before the player commits. Example: 「난이도 ★★ — 합류 시 Lv+3, 성장 +20%, 지휘 +0.04, 숙련병 1명 동행, 상위 장비」. The join dialog foot lists the gifts. Captains whose challenge is structurally out of reach also get the challenge fixes below, or the merit is never seen.

DATA:
- Each CAPTAIN_CHALLENGES entry gets an optional `merit: 1 | 2 | '2g'`.
- A table CAPTAIN_MERIT lives in js/content.js.
- Applied in three places:
  - captainJoin (captains.js:176): join level and gifts, and sets m.merit.
  - growthOf (game.js:211): growth multiplier. It also covers the level-ups inside makeNamedCaptain at join, so the edge shows at once and lasts.
  - leadOf / lead power: the power bonus.
- The card's ★ count comes from the merit key.

TIER 1 「어려움 ★」 (merit 1):
- Join level +2.
- Growth x1.10 on every stat.
- Gift: one free veteran unit of the captain's style class at veteranLevel(), joining the reserve. No hire cost; normal wages. This is the owner's "free company member", and it fills the new company at once.
- Gift: +30 rep.

TIER 2 「매우 어려움 ★★」 (merit 2), for hard and not-strong captains:
- Join level +3. A's +4 is cut to +3 so a late-phase captain (base 16) does not join awakened.
- Growth x1.20.
- Lead power +0.04 (class leads run 0.02-0.12). This is the company-wide "유닛 성능이 유독 좋다".
- Gift: the free veteran, plus one item from makeItem(style base, shopMaxTier()+1, r) to storage, one tier above the shop.
- Gift: +80 rep.
- Recruit-story contract rep x1.5 (x2 becomes x3).

TIER 2 HEADROOM 「매우 어려움 ★★」 (merit '2g'), for hard captains already at least 0.15 above their phase mean (archmagus, titan):
- Join level +2.
- Growth x1.0 and lead power 0, so no extra raw power on the strongest captains.
- Gift: two free veterans, the item+1, +150 rep, and story rep x1.5.

GUARDRAIL: the merit join level never grants awakening by itself. level = max(phase.level, rankIndex*2+2) + lv; if the base is below CAPTAIN_AWAKEN, the result is clamped to CAPTAIN_AWAKEN - 1 (19).

No gold gifts: the gold economy is already the tight side in W2 battle.

ASSIGNMENT (phase mean = average strength score of that captain's recruit phase):

Tier 2 (merit 2):
- lightbearer
- pilgrim
- spellblade (0.13 against 0.22)
- siegemaster (0.16)
- inquisitorlord (0.14)

Tier 2 headroom (merit '2g'):
- archmagus (0.67)
- titan (one 열세 win at about 20% per try, plus clans standing)

Tier 1 (merit 1):
- windhunter (race)
- runesmith (4,000g by d40)
- beastmaster (22 monster jobs by d40; bots reach 14-20)
- admiral (12,000g)
- warlord (campaign plus 4 companies)
- frostjarl
- dragonslayer
- demonhunter: also a +0.4 tilt on its main stat, so it reaches its late-phase mean (0.30 against 0.45)

No merit:
- shadowlord, bard, hexer, liberator, elfwarden, khan, saintknight, pirateking, shadowqueen. Saintknight and liberator are flagged for the chase-tool re-check.

Strength targets, re-measured with the per-captain strength harness at join level: tier 1 at least phase mean, tier 2 at least phase mean +0.10. If a tier-2 captain falls short, top up only its `power`. Don't rewrite classes.

CHALLENGE FIXES (content edits, each one revertible):
- lightbearer: hardStreak 12 becomes a new cumulative s.track.hard (wins on 백중-or-worse / chance < 0.8 jobs; losses don't reset it), min 12. noDeath 90 is kept; it has no deadline.
- pilgrim: hardStreak min 4 (was 6). In battle mode the streak resets only on a failed hard job, not on an easy-job loss (HARDSTREAK_RESET_EASY = false).
- archmagus: masters 2 (was 5), dayMax 170 (was 140). Masters become reachable through the post-S par.
- spellblade: adv 4 (was 6), dayMax 100 (was 80). Promotions now land around rank B.
- warlord: dayMax 110 (was 75).
- All dayMax values:
  - Effective deadline = max(round(dayMax * WORLD.tuning.capDayMul), cs.openDay + CAP_MIN_WINDOW).
  - capDayMul is W1 1.0, W2 1.25. CAP_MIN_WINDOW is 30.
  - cs.openDay is stored when the phase opens; missing on load means the current day.
  - This grafts B's relative deadline in a form that needs no data rewrite. It fixes the 22/40 W2 runs where warlord was lost on arrival.

CALIBRATION (from B):
- Commit tools/sim/captains.js, which prints the join % per captain.
- Add SIM_CHASE=1 to tools/sim/bot.js. While a streak or gamble challenge is open, the bot takes 백중 and 열세 jobs; it hoards gold for gold challenges and stays lean for bard.
- Flags:
  - no-merit captain with chase-join under 25% means it probably needs merit 1;
  - merit-2 captain with chase-join over 60% means it is over-rewarded.

### 조정 항목 초안

All keys sit in one const block in js/classes.js, next to UNIT_TIERS, except CAPTAIN_MERIT and the challenge data, which stay in js/content.js. Sims can override any key through the globals LEVEL_KNOBS and CAPTAIN_KNOBS, following the STAT_KNOBS pattern in js/stats.js. Old values are in parentheses.

LEVELING:
- MISSION_XP = { base: 30, perStar: 20 }. Old { base: 15, perStar: 18 }, at contract.js:665.
- TRAIN_XP_PER_LEVEL = 7. Old 5, at game.js:738.
- CATCHUP = { perLevel: 0.25, max: 2.0, parBase: 2, parPerRank: 2, lerp: true, postSDaysPerLevel: 20, parMax: 20, captainMul: 0, src: { mission: 1, training: 1, event: 0 } }.
  - Old: perLevel 0, which turns catch-up off.
  - Reproducing A exactly instead: lerp false, postSDaysPerLevel 0, parMax 14.
- Unchanged, exposed as knobs only:
  - XP_A 60 and XP_B 6 (expToNext = XP_A*L + XP_B*L^2);
  - UNIT_TIERS caps 10/20/30;
  - costs 350 / 900.
- Fallback, off by default: XP_CURVE_T2 = { a: 50, b: 4 } for L >= 10. Old: null, meaning 60/6 throughout.

CAPTAINS:
- CAPTAIN_MERIT:
  - 1: { stars: 1, lv: 2, growth: 1.10, power: 0, veterans: 1, item: 0, rep: 30, storyRep: 1 }
  - 2: { stars: 2, lv: 3, growth: 1.20, power: 0.04, veterans: 1, item: 1, rep: 80, storyRep: 1.5 }
  - '2g': { stars: 2, lv: 2, growth: 1.0, power: 0, veterans: 2, item: 1, rep: 150, storyRep: 1.5 }
  - item: 1 means makeItem(base, shopMaxTier() + 1, r).
  - Old: no `merit` field on any challenge, which equals lv 0, growth 1, power 0 and no gifts.
- MERIT_ON = 1. Old 0: the merit field is ignored and the card shows no stars.
- MERIT_NO_AWAKEN = true: merit lv clamps to CAPTAIN_AWAKEN - 1. Old: n/a.
- Assignments in CAPTAIN_CHALLENGES (none of these existed before):
  - merit 2: lightbearer, pilgrim, spellblade, siegemaster, inquisitorlord
  - merit '2g': archmagus, titan
  - merit 1: windhunter, runesmith, beastmaster, admiral, warlord, frostjarl, dragonslayer, demonhunter
- demonhunter: tilt +0.4 on its main stat. Old: none.
- Challenge edits:
  - lightbearer { t: 'stat', k: 'hard', min: 12 }. Old k 'hardStreak'.
  - pilgrim hardStreak min 4. Old 6.
  - HARDSTREAK_RESET_EASY = false. Old true.
  - archmagus masters 2, dayMax 170. Old 5, 140.
  - spellblade adv 4, dayMax 100. Old 6, 80.
  - warlord dayMax 110. Old 75.
- WORLD.tuning.capDayMul: W1 1.0, W2 1.25. Old: missing, treated as 1.
- CAP_MIN_WINDOW = 30. Old 0.

REPRODUCE OLD BEHAVIOUR EXACTLY:
- MISSION_XP {15, 18}, TRAIN_XP_PER_LEVEL 5, CATCHUP.perLevel 0;
- MERIT_ON 0;
- the old challenge values above, HARDSTREAK_RESET_EASY true;
- capDayMul 1, CAP_MIN_WINDOW 0;
- no demonhunter tilt.

NEW STATE, with defaults on load:
- s.track.hard = 0
- s.sDay = the current day if the rank is already S, else unset
- cs.openDay = the current day if the phase is already open
- m.merit is unset on captains already joined, which means no merit

VERIFICATION:
- The 96-run leveling probe on all four configs, against the acceptance criteria in leveling.
- endings.js: bankruptcy, darkness and backpay counts.
- tools/sim/captains.js with SIM_CHASE=1, 40 seeds per world.
- The per-captain strength harness at merit join level.
- Re-baseline the sim tables afterwards.

### 위험

1) WAGES (biggest risk). wage = 8 + 7L + 0.3L^2, so L7 costs 73/week and L10 costs 108/week. Faster leveling raises payroll about 40-60% at rank B-A, and more members hit the 350g promotion at the same time. W2 battle is already gold-tight (8 darkness endings and 1 bankruptcy in 96 runs).
- Gate: bankrupt and darkness counts within +3 per 96 runs.
- Give-back order if it fails:
  - TRAIN_XP_PER_LEVEL back to 5;
  - then CATCHUP.perLevel to 0.2;
  - then MISSION_XP.base to 25.
- Merit veterans are free to hire but draw wages; watch W2 battle for the 2-veteran headroom gift.

2) ROLL-MODE CREEP. Contract stars follow rank, not strength, so higher levels mean more great outcomes, gold and rep, and faster ranks. Rank feeds par, so the loop is bounded by CATCHUP.max and parMax. Watch the W1 roll S day (d69 now) and the W2 salvation end days (median 136-148). Battle mode adapts its board through muster.js battleLevel, so there creep shows only in fixed-difficulty fights: recruit stories, calamity and bosses, campaigns.

3) W1 BATTLE OVERSHOOT. Higher stars pay more XP, so starters may promote before C there. That is acceptable, but check it. If it overshoots, lower parPerRank to 1.8 for W1 only via WORLD.tuning.

4) POST-S CREEP. The par rising to 20 lets members near master gate late. The d365 W1 battle average must stay at 22 or less. If late content trivializes, set postSDaysPerLevel to 0 (par stops at 14, which is A's original).

5) CATCH-UP EXPLOIT. Hiring cheap L1 recruits late gives x2 XP. That is fine for feel, but watch the veteran-hire share in the sims.

6) MERIT STACKING. Growth x1.2, lead +0.04 and +3 levels on late tier-2 captains. Lightbearer is the risk case: already at its phase mean (0.45), it may overshoot mean +0.10. Keep the NO_AWAKEN clamp, then re-measure it; if it lands above mean +0.20, move it to '2g'. Archmagus and titan are already on '2g', so they gain no raw power.

7) CONTENT INTENT. The lightbearer 'streak' becomes a 'count', and the archmagus, spellblade and pilgrim numbers drop. These are owner-visible content choices, each a revertible data edit. Without them the merit on those captains is never seen.

8) SAVES AND DETERMINISM.
- Load defaults are needed for s.track.hard, s.sDay, cs.openDay and m.merit. Already-joined captains keep their old stats, and the changelog should say so.
- Gift rolls (the item, the veteran's stats) must use the join mission rng r (Q35).
- All sim baselines shift.

9) CALIBRATION GAP. The default bot never chases challenges, so join % understates a deliberate player. Tier assignments are verified only after SIM_CHASE exists. The demonhunter tilt and the merit `power` are the per-captain top-up knobs. Do not rewrite classes.

10) UI AND POLICY.
- New Korean strings are needed: 「선배들의 지도」, 「길드 기대 레벨」, the merit line on the card and the join foot.
- Gift items come from the existing makeItem generator, so there is no new art and no third-party assets (owner policy).

11) ESTIMATES ONLY. The day targets are hand-modelled from measured baselines, not simulated. Tune CATCHUP.perLevel first (range 0.2-0.35), MISSION_XP second.
