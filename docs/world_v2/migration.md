# Erden v2 world: code migration notes

Audience: the implementing agent. Source of truth for the data is `world_v2.json`, which `tools/final_build.py` generates and validates. Owner-facing rules are in `world_v2.md`, and lore is in `LORE.md`. Line numbers refer to HEAD at the time of writing (2026-11-30). Re-grep them before editing.

Ground rules from the owner, which apply to every step below:
- **New games only** (answer 8). Old saves keep running on the 13-province world forever. Nothing converts a v1 world save into v2.
- **One md5 re-baseline, at the end** (answer 7). Until then, the bot runs world v1 by default and the md5 gates stay identical. World v2 runs only behind an explicit flag (`SIM_WORLD=2` in the bot, `s.world === 2` in a game).
- Korean UI, no extra clutter, deaths almost never, fixed difficulty. Art is costly. Every new visual starts as a code-drawn placeholder that falls back cleanly.

---

## 1. What hard-codes the old world today

| Where | What | Problem at 89 provinces / 10 factions |
|---|---|---|
| `js/world.js:74-90` | `FACTION_KEYS` (6), `CALAMITY_KEYS` (2), `CALAMITY_TRIGGER = 3`, `CALAMITY_DARKNESS = 9`, `CAPITALS`, `INITIAL_RELATIONS` (15 pairs), `INITIAL_WARS` | Need 10 living factions, 45 pairs, 5 great calamities, 3 scourges, cults and a light host. The trigger rule changes from "3 destroyed" to "keeper cornered". |
| `js/world.js:94-130` | `TERRAIN`, `PROVINCES` literal (13 entries, `pos` on a 320×180 map, `tier`, `places`, `home: true` on royal) | Replace with a world table. `TERRAIN` stays the same, because v2 uses only the 8 existing terrains and needs no new battle backgrounds. |
| `js/world.js:131-172` | `MAP_W/MAP_H = 320×180`, `mapNoise`, `provinceAt()` Voronoi, and `ADJACENCY` computed from that raster at load | v2 is 640×360 with a coastline polygon, islands, 11 sea lanes and 8 ridge cuts. Adjacency must be a **frozen literal** (also the P0 plan). Running `provinceAt` per pixel would cost 230k pixels × 89 sites. Ship the label raster instead (§3). |
| `js/world.js:224-283` | `DOCTRINES` for the 6 factions + 2 calamities | Add 4 minors, 3 new calamities and the light host. Change the crown and jarls `targets` (see `factions.*.doctrine` in the JSON). |
| `js/world.js:280-291` | `PROV_DIST` all-pairs BFS | Fine at 89 (7,921 entries, about 1 ms). Keep it, built from the literal adjacency. |
| `js/contract.js:29-38` | `HOPS` BFS from the literal `'royal'` | The home can move (total-war exile, §5). Build it from `WORLD.home` and recompute when the home changes. |
| `js/contract.js:55` | `travelDays = rand(1,2) + max(0, hops-1) - branch` | v2: `max(1, rand(1,2) + floor(hops/3) - branch - roadLandmark)`. Max hops is 8, so trips take 3–4 days, the same feel as now. Reward scales with `days` (`:128`), so check that the reward curve is unchanged. |
| `js/contract.js:72-85` | `pickProvince` weights over all provinces | With 89 provinces the board spreads too thin. Add a region weight (home region, branch regions and their neighbours ×2) so the board stays readable. |
| `js/faction.js:9-26` | `initWorld` loops `FACTION_KEYS` / `PROVINCE_KEYS`, starting control 70 | Data-driven. Starting control can become per-tier (see the tuning in §4). |
| `js/faction.js:193-198` | `strength = base*0.5 + n*12 + mod`, last stand at n ≤ 2 | Per-province weight becomes `156/N` (≈1.75), so total territory points stay the same as today (13 × 12). The last stand uses the new **cornered** definition instead of `n <= 2`. |
| `js/faction.js:199-203` | `isCapital` via `CAPITALS`, hegemon guard | Unchanged in principle. Capitals come from `world.capitals`. |
| `js/faction.js:306-356` | `checkCalamity` (count of destroyed factions, crown → beasts, church → demons, `weakerSeal`), `riseCalamity` (lairs + 1 neighbour) | Rewrite as §5: keeper-cornered tracker, seal table, one great calamity per game, resonance, lesser scourges, tie-breaker. |
| `js/faction.js:385-442` | `worldDaily`: each war presses one **random** front province with −1..−3 × ratio at 60%/day, and the calamity presses once a day | At 89 provinces a random pick spreads the damage, so almost nothing flips. You need focus fronts and per-world pace constants (§4). |
| `js/faction.js:429` | darkness at `CALAMITY_DARKNESS` | `world.rules.darkness.at` (45; 33 is an owner option after the bot runs). |
| `js/faction.js:481` | war cap `s.wars.length >= 3`, 2 per faction | 5 total, 2 per faction. The tie-breaker faction and total war ignore the cap. |
| `js/map.js` (whole file) | 320×180 canvas, `owner[]` from `provinceAt`, 16 terrain glyphs per province, labels for every province, missions drawn from `PROVINCES.royal.pos` | 640×360, label raster, region labels by default, province labels only when zoomed or selected (answer 1 and the no-clutter rule), landmark icons, and missions drawn from `WORLD.home`. `atWarFront` calls `Game.reachable` per province per frame (`:105`): cache the fronts once per day. |
| `js/ui-tabs.js:575-623` | region panel and a flat province `<select>` (`:613`) | `<optgroup>` per region. The panel shows the region's influence bar (answer 14) and the landmark. |
| `js/ui-tabs.js:710-745` | faction grid over `FACTION_KEYS` | 10 cards is too many. Show the 6 majors and fold the minors into one row. Cults stay hidden until contact. |
| `js/ui.js:5` | `FACTION_MARK` for 6 + 2 + locals | Add marks for minors, the new calamities and light (placeholder glyph ids). |
| `js/world.js:67-72` | `factionSoldierLook` falls back to the crown | Add `soldier` defs for minors (tint-only recolours of existing classes, no new sprite templates). |
| `js/content.js` | chapter `province` keys, `BOSSES` keys | **No change required.** All 13 old keys exist in v2 with their old tiers. The re-homing table (`world_v2.json` `rehome`, 72 rows) is optional and data-only. Every moved chapter's new tier is ≤ its old tier, which the validator enforces. One dialogue line changes: demonhunter chapter 2's death knight now comes from the frost tomb. |
| `js/muster.js:99-113, 260, 332` | support groups (`MAX_GROUPS`), home lookup via `PROVINCES[k].home` | Landmark reinforcements (answer 30) plug into the support group slot. Home lookup goes through `WORLD.home`. |
| `js/game.js:6, 90-108` | `SAVE_VERSION = 4`, and the loader returns false on mismatch | v2 adds state (`s.world`, seal trackers, tie-breaker and so on). Use the P0 migrator to add defaults. **Do not** bump the version without one. Old saves get `s.world = 1`. |
| `tools/sim/bot.js` | assumes the globals above | Defaults to world 1. `SIM_WORLD=2` selects v2. |

## 2. Make the world data-driven (one code path, two worlds)

The whole engine reads module-level constants (`PROVINCES`, `PROVINCE_KEYS`, `ADJACENCY`, `PROV_DIST`, `HOPS`, `FACTIONS`, `FACTION_KEYS`, `CAPITALS`, `DOCTRINES`, `INITIAL_*`, `MAP_W/H`). Keep the identifiers and fill them from a world definition:

```js
// js/worlds/v1.js  — today's literals moved verbatim (13 provinces, adjacency frozen from today's raster)
// js/worlds/v2.js  — generated from world_v2.json by tools/world/export_v2.py (never hand-edited)
const WORLDS = { 1: WORLD_V1, 2: WORLD_V2 };
function installWorld(n) {            // called by newGame (n from the new-game screen) and by load (s.world || 1)
  const W = WORLDS[n];
  replaceObject(PROVINCES, W.provinces); replaceArray(PROVINCE_KEYS, Object.keys(W.provinces));
  replaceObject(ADJACENCY, W.adjacency); replaceObject(PROV_DIST, bfsAll(W.adjacency));
  replaceObject(HOPS, bfsFrom(W.home, W.adjacency));
  replaceArray(FACTION_KEYS, W.living); replaceObject(CAPITALS, W.capitals); /* … */
  WORLD = W;                           // map size, label raster, regions, seals, landmarks, rules, tuning
}
```

- Mutate in place, so every existing `const` reference keeps working. `MAP_W/MAP_H` become `WORLD.map.size`.
- **Equality test (P0):** `installWorld(1)` must reproduce today's `ADJACENCY`, `PROV_DIST` and `HOPS` exactly, and `SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum` must be unchanged.
- `export_v2.py` reads `world_v2.json`. It writes provinces (id, name, short, terrain, owner, tier, x/y, places, region, landmark ids, seal), the frozen adjacency, the label raster (§3), regions, passes, seals, landmarks with typed effects, factions with doctrines, relations, rules and tuning. Move the scratchpad generator (`final/tools/*.py`) into `tools/world/` when the owner approves the direction.
- Port the validator in `final_build.py` to a node test (`tools/world/check.js`): 89 provinces, unique ids/names, symmetric and connected adjacency, one capital per living faction owned by it, every seal has a site and keeper (the star vault is the documented exception), every starting war shares a border, every doctrine target is within reach, and the re-home tier rule holds.
- Province ids: the 13 old keys are kept, and the 76 new ones are lowercase ASCII.

## 3. Map rendering

- **Label raster.** Ship the 640×360 province index map that `final_build.py` already computes (`tools/_label.npy`). Encode it as row-RLE in `js/worlds/v2_map.js` (5,896 runs, about 25–40 KB of text) or as an 8-bit indexed PNG. Do not recompute the Voronoi in JS. The noise and island rules would have to match bit for bit, and per-pixel nearest-site search costs about 20M distance evaluations.
- `buildBase()` already rebuilds only when ownership changes. At 230k pixels that is 5–10 ms per rebuild. Keep the ownership key check, but build the key from a per-day counter instead of joining 89 owners each frame.
- **Default view** (no clutter): faction colour, capital stars, seal and landmark icons, region names. Province names appear only when zoomed (×2 on region click), on hover, or on selection. That matches `map_preview.png` (default) and `map_preview_x2.png` (zoomed).
- Ridge cuts (`cutEdges`) are drawn as a mountain line on the shared border. Sea lanes are dotted.
- **Minimum click target:** islands are enlarged (smallest is now 749 px²), and clicks within 14 px of an island centre also select it (`map.minClickRadius`).
- Landmark icons: until the art arrives, use code-drawn 5×5 glyphs per `icon` type, the same as the preview's `GLY` table in `final/tools/render.py`. Then swap in the 12-type icon sheet (answer 32) through `Art`, keeping the glyphs as the fallback.
- Map art (answers 49–50): 640×360 pixel terrain under translucent faction tint, using `map_preview.png` as the guide (no text, no borders). If the image is missing, fall back to the procedural base.

## 4. AI and pacing at 89 provinces

The macro pace has to stay the same while provinces become about 7× smaller. Each step below is a per-world tuning constant (`WORLD.tuning`). v1 keeps today's values, so the md5 is unaffected.

1. **Focus fronts.** Each war keeps `w.focus[att]`, the front province it is pressing, until it flips or 12 days pass. `press()` hits the focus instead of `pick(fronts)`. Starting values to tune with the bot: press damage ×3 and a press chance of 0.7.
2. **Starting control by tier/role:** 70 for capitals and core provinces, 50 for border provinces. Recovery stays at +1/day for factions at peace.
3. **Campaigns** (`offerCampaign` / `autoResolveCampaign`): a win flips the province when control is ≤ 50 after the hit, instead of only taking −35.
4. **Calamity spread:** one extra press per 8 provinces the calamity holds. It also takes landmark bonuses (answer 31) and gets `+15%` resonance per extra cornered keeper.
5. **Strength:** per-province weight `156/N`, plus landmark `strength`. Cap the contract-driven `mod` at about 25% of base, as planned for P2.
6. **Targets for bot runs:** 24 runs × 365 days with `SIM_WORLD=2`. Check that most runs reach a calamity or a conquest ending, how often the tie-breaker fires, the day it fires and its outcome mix, that each keeper gets cornered sometimes (the passes must not make the north or the clans immune), that the church–elves and crown–clans fronts actually see wars, and how often darkness at 45 vs 33 is reached.
7. **Per-day cost:** cache `provincesOf(f)` in an owner index that `transferProvince` invalidates (today it filters all provinces on every `strength()` call). Cache fronts per day (`frontOf`, `reachable`). World battle sims (P4) run only at decisive moments (answer 33), so the daily budget stays under the current nextDay p99 (about 110–137 ms).
8. **Save size:** +76 province entries (about 3 KB), plus small seal, tie-breaker and total-war records.

## 5. New rules to implement (all read from `world_v2.json`)

- **Seals** (`seals`, `rules.calamity`, `rules.cornered`, `rules.omen`):
  - Track `s.cornered[f] = {quarterDays, done}` per living faction, once a day.
  - Cornered means one of these: destroyed; at ≤ 25% of start (min 2) for 5 days; or capital lost while at ≤ 50% of start.
  - The omen fires when the capital is lost or the faction is at ≤ 40% of start.
  - When a great keeper is cornered, its seal breaks:
    - If no calamity is active yet, `riseCalamity(seal.holds)` takes the lair and 2 non-capital neighbours at control 80, as a grand alliance like today.
    - Otherwise it triggers resonance (+15%).
    - When two keepers are cornered on the same day, the weaker one's seal breaks.
  - A lesser keeper cornered (jarls, khan) breaks its lesser seal and starts a scourge: boss + 1–2 provinces, no ending, one at a time. The star vault breaks only through evil-path sabotage.
  - Rollout: `release: 'B'` seals use `fallbackUntilRelease` until their calamity ships. The fallback rises at the broken seal's site, so it is never `demons` (answer 5); the drowned bell falls back to `dead`.
  - Remove `CALAMITY_TRIGGER` and `weakerSeal` for v2.
- **Tie-breaker** (`tiebreaker`):
  - When: no faction cornered or destroyed and no calamity by day 100. Pick one day in 100–130, drawing from the world RNG exactly once and only when world 2 is active.
  - Who: a random major great-seal keeper.
  - What happens:
    - mod += base strength (×2); declare war on neighbours at relation ≤ −20, ignoring the cap, with no peace;
    - the frightened neighbours get +20 relations with each other and +10% strength while at war with it;
    - 3 hostile heroes appear: a named leader per seal, plus 2 unrecruited captains as lieutenants;
    - failsafe: +25% every 30 days after day 90 of the event.
  - Beating a hero: a reward branch (kill / ransom / recruit via the captain flow; the leader cannot be recruited), and in every branch standing with the empowered faction drops below −60 and the `traitor` flag is set (capped at −30 for the rest of the game).
- **Conquest and total war** (`rules.conquest`, `totalWar`, `endings`):
  - Checked daily while no calamity is active. A faction at ≥ 45 provinces either ends the game (conquest ending, branches by faction × standing) or starts total war when the guild is hostile to it (standing ≤ −30, the traitor flag, or after the evil oath).
  - Total war:
    - all other factions go to war with it, ignoring the cap, with +30 relations among themselves;
    - the hegemon's contracts, loans and branches close;
    - if the guild home lies in its land, an exile event moves `WORLD.home`, which recomputes `HOPS` and the mission origin;
    - win = take its capital ("해방"); lose = it reaches 60% or takes the guild home.
  - A calamity rising during total war pauses it and converts it into the grand alliance.
- **Landmarks** (`landmarks.*`, typed fields): `owner.strength`, `defense`, `regionDefense`, `recover`, `income`, `warUnits`, `seaReach`, `capitalFallAt`; `guild.travel`, `heal`, `shop`, `xp`, `recruitLevel`, `reward`, `loot`, `unlock`, `feather` (needs standing ≥ 45 with the holder); `reinforce {unit, count}` adds a support group to the holder's contracts in the same region (answer 30, via `muster.js` support groups); `calamityHeld` holds special effects. By default a calamity inherits the owner effects, and its reinforce slot turns into its monsters (answer 31).
- **Region influence** (answer 14): per region, Σcontrol of a faction's provinces ÷ region size. Show it in the region panel. It is derived and never stored.
- **Passes:** pure adjacency (the cut edges are already absent from `neighbours`). Pass names come from `passes` and show in tooltips.
- **Evil path, cults, light host** (P6): `evilPath`, `cults`, `lightHost`.
  - Corruption steps are 30 (contact), 50 (warning) and 70 (the irreversible oath, which picks a seal).
  - Cult contracts follow the tone limits: no raids, massacres or assassinations; abduction is phrased as 「데려온다」.
  - The heaven gate opens when the oath's calamity rises. The light host takes one of three forms: angel church, angel crown or hero coalition.
- **Angels on the good path:** feathers come from 「봉인 강화」 at the 7 angel seals when standing with the keeper is ≥ 45. 3 feathers unlock the `날개 받은 자` unit class, a separate table from the 6 faction promotions, so Stats.generic is not inflated. 5 feathers add one angel ally in the final battle.
- **Content:** the prophecy line from `angels.prophecy` is appended to Lucia's intro, and the demonhunter chapter 2 line changes. The history tab uses `eras[].public` plus `truths[].unlock` (`story:<id>:<chapter>`, `landmark:<province>`, `always`).

## 6. Save compatibility

- New game only. `s.world` is written at `newGame` (2 for the new world) and read before anything else on load. A missing value means 1, so old saves install world 1 and behave exactly as today.
- The v2-only state (`s.cornered`, `s.seals`, `s.tiebreak`, `s.totalWar`, `s.corruption`, `s.home`) is added through the P0 migrator's defaults and ignored when `s.world === 1`.
- In world 1, every v2 branch must not draw `Math.random` or reorder draws. That keeps the md5 gate unchanged until the single re-baseline.

## 7. Step list

1. **M0, world module (behaviour-neutral):**
   - Add `installWorld`, `js/worlds/v1.js` (today's literals, adjacency frozen) and the equality test. The md5 stays unchanged.
   - Port the validator to node.
2. **M1, v2 data:**
   - Add `tools/world/export_v2.py` → `js/worlds/v2.js` and `v2_map.js` (label RLE).
   - Add the new-game world choice (default v2 once M5 lands; hidden behind a dev flag before that).
   - Add `SIM_WORLD=2` in the bot.
3. **M2, map:** 640×360 renderer from the label raster, LOD labels, glyph landmark icons, ridges, sea lanes, island click radius, home from `WORLD.home`, region `<optgroup>`, influence bar.
4. **M3, factions and AI:**
   - Add the 4 minors (doctrines, loans, soldier tints, marks), the doctrine target changes and war cap 5.
   - Add focus fronts and the tuning constants.
   - Add owner-index and front caches.
   - Bot runs: territory curves comparable to today.
5. **M4, seals and calamities:** cornered tracker, omen, rise from the lair plus 2, resonance, lesser scourges, rollout (beasts → demons → dead; blight/deep text-only rise until their art arrives, otherwise fallback), and the 망자 군단 move of the undead.
   - Done 2026-12-01 (world 2 only, `js/faction.js` 「세계 2: 봉인·재해·패권 반란」): `cornerDaily` tracker (`s.cornered`), two-stage omens (`seals[].omen`, then `seals[].precursors[2]` from lore/final/seals.md), `breakSeal` (rise at the seal site + 2 non-capital neighbours at 80, one great calamity per game, resonance +15% via `strength`, weaker-first on the same day, `cracked` when nothing can rise), scourges as temporary `calamity+scourge` factions (`riseScourge`/`endScourge`, boss contract `c.scourge`, max 4 provinces), `sabotageSeal` hook for the star vault (M9), extra calamity presses per 8 provinces, darkness at `rules.darkness.at` via `Game.darknessAt()`. Release-B calamities (blight, deep) rise as themselves with a text-only notice and their fallback's monsters (root → beasts, drowned bell → dead). The undead moved to the 망자 군단 (demons keep 마족 전사·지옥견·리치의 망령·늪 슬라임). Leaders and the new monsters get code-drawn `addEnemies` placeholders.
   - Owner decisions 2026-12-01 added here too: jarls doctrine (aggressor), and the cult-led rebellion next to the hegemon capitals (`rules.rebellion`, `triggerRebellion(h, cause)` as the single entry point, M9 TODO hook for 「봉기 지원」). Exception to one great calamity per game (`rules.rebellion.sealBreak`): a hegemon cornered by its rebellion breaks its great seal even after an earlier calamity was defeated or the seal had cracked/resonated, as long as that seal's calamity has not risen yet; if another calamity is active it resonates and the rebels hold the capital until that calamity is gone, then the seal breaks. The rebels then join the calamity (their seized provinces and the capital; land that defected during the unrest goes back to the hegemon). A game can therefore see two great calamities (owner to confirm).
6. **M5, endings:** conquest at 45, total war, darkness (45, or 33 after the bot runs), and the endings table (cause × path). S rank stays a commemorative report.
   - Done 2026-12-01 (world 2 only, `js/faction.js` 「세계 2 엔딩」, text in `world_v2.json` `endings[].screen` and `totalWar.news`, exported as `WORLD.endings`/`WORLD.totalWar`). `endingDaily` runs first in `sealWorldDaily` (order of world_v2.md §6): a running total war is judged (capital lost → 「해방」, ≥ 60% or the guild home taken → 「패권의 시대」), then, with no calamity, a faction at ≥ 45 ends the game (「제패 — <faction branch>」, ally/neutral tier) or, when the guild is hostile to it (standing ≤ −30, `s.traitor[f]` once M6 sets it; evil oath is an M9 TODO), starts total war. Total war: alliance wars stop, +30 among the allies, every ally at war with it (`w.total`, no peace, ignores the cap), its contracts/loans/branches close (`willHire` false), its capital gets the hegemon-capital guard (falls only to a guild campaign), allied campaigns open at that capital half the time when it is on the front, and the presses follow the grand-alliance frame (the hegemon presses once a day, each ally counter-presses at 30%). Exile: if the guild home lies in its land, `s.home` moves to the capital of the ally with the best standing (`setHome` recomputes `HOPS`; `homeProvince()` replaces `WORLD.home`/`PROVINCES[p].home` in travel, contracts, relief contracts, the map's mission origin and a new gold home flag). A great calamity pauses the total war into the grand alliance; when it is gone the total war resumes if the hegemon still holds 45, otherwise the alliance disbands (`cease`). Darkness (45) and the salvation ending (largest faction × standing tier) also go through `endGame` → special report `ending` (`js/ui.js`). Since 2026-12-02 (owner 「끝내기」) the salvation ending ends the game (no 계속하기), except when a deferred rebel seal break is pending (`deferredSealBreaks()`): then `defeatCalamity` queues a 「<leader> 토벌」 news item, breaks that seal at once (omen → rise → rebels join) and the game goes on; salvation comes at the last slaying. The UI shows a game-ending `ending` report last in the queue. Evil-path branches are left for M9.
   - Owner decisions 12-01 evening: rebels holding a hegemon capital = cornered (`rules.cornered.rebelCapital`), the second-great-calamity exception kept. M4 leftovers: clans-side crack/resonance/rise lines use 산의 문 (`seals[dragonpact].gate`), the 산의 문 row sits apart from 용의 맹약 with no grade, a resonance that the rebellion exception can still break reads 「공명 · 아직 버팀」, ended scourges read 「다시 닫힘」, and a rebellion that ends `won` still breaks its deferred seal once the other calamity is gone. Resonance no longer carries over to a later calamity.
   - Economy: `WORLD.tuning.afterCalamityPay` 0.67 (all contract pay after the first great calamity is slain; world 1 value 0 = off). Rebellion power 0.9 → 0.8 so about half the rebellions are still suppressed now that a captured capital corners at once.
   - Checks: `tools/sim/endings.js` (forced scenarios: conquest ally/neutral, total war with and without exile, total war paused by a calamity, darkness, deferred break, church cornered by rebels, clans gate text), bot `SIM_POLICY=kingmaker|ignorecal`, and the `w2` block in the bot JSON/summary.
7. **M6, tie-breaker:** event, heroes (captain flow reuse), reward branches, traitor flag. Bot runs check that the outcome is always conquest-near or a broken seal.
   - Done 2026-12-02 (world 2 only, `js/faction.js` 「세계 2 타이 브레이커 「봉인의 속삭임」」; numbers, hero names/gear and news text in `world_v2.json` `tiebreaker.rules`/`heroKit`/`news`, mirrored in `docs/world_v2/tools/overrides.py` `TIEBREAKER`, exported as `WORLD.tiebreaker`). `tiebreakDaily` runs last in `sealWorldDaily` (after `cornerDaily`, so a faction cornered that day cancels; on a game-ending day it only records the result). On the first world-2 day ≥ 100, if no faction was ever destroyed or cornered and no great calamity ever rose (and no total war), one world-RNG draw picks the fire day in `rules.window` 100–130 (`s.tiebreak.at`); otherwise `s.tiebreak = { skip }` and the game never gets one. A pre-M6 world-2 save loaded inside the window draws from the days left (`max(day, 100)`–130); loaded after day 130 it records `{ skip, late: true }` and never fires. A cornering, a calamity or a total war before that day sets `cancelled`. Firing (`fireTiebreak`): a random living major great-seal keeper (crown, north, cities, church, elves, clans; not jarls/khan; already-cornered factions excluded), strength ×(1 + `power` 1) in `strength()` via `tbStrengthMul` (a multiplier, so the weekly mod decay and the 25% mod cap do not touch it; never decays), war at once on every neighbour at relation ≤ `warAt` −20 ignoring the cap (and weekly on new neighbours), its wars never make peace (`tbNoPeace` in the daily score-100 peace, the weekly peace roll and the hero-chapter 「중재」 peace), its neighbours (`s.tiebreak.allies`, minors included) get +20 with each other and +10% strength while at war with it, failsafe +25% every 30 days from day 90 after firing (`boosts`). Heroes: the seal's named leader (`heroKit`, code-drawn `addEnemies` placeholder via `export_v2.py` `TB_ENEMY`, boss rank; no emblem → the symbol view's plain shape fallback) and 2 lieutenants drawn from unrecruited phase captains (`locked`/`challenge`/`lost`; status `foe` while out, restored when the event ends unbeaten — a `locked` captain whose phase opened meanwhile comes back as `challenge` (`tbRestoreCaptain`; `checkCaptains` also turns a `foe` captain's saved `locked` into `challenge` when its phase opens and leaves `foe` captains out of the phase rumour dialog), since `checkCaptains` only promotes `locked` captains on the day a phase opens). The frightened allies at war with it post one 「영웅 토벌 — <name>」 raid per hero on its front (`c.tbHero`, ★ = guild-rank top ★ (rank + 2) + 3 leader / + 2 lieutenant, req ×1.3, pay ×2.5, no deadline); campaigns against it and every third war contract against it are 「(<name> 지휘)」 (`c.tbLead`, req ×1.15). `js/muster.js` puts the hero in the first enemy group's leader slot (leader = boss monster unit, lieutenant = that captain's look and class at `big` rank). Beating a hero (`tbHeroBeaten`): standing with it set to ≤ −65 through `changeStanding` (so the −60 「적으로 간주」 log fires and the drop is added to that faction's line in the mission report) and `s.traitor[f] = true` in every branch (news 「배신자 길드」 with the new standing and the −30 cap in its `foot`; `changeStanding` caps a traitor at −30 for the rest of the game; `guildHostile` already reads it, so 45 provinces then means total war), then the hero is retired from the board (`tbRetireHero`: its 「영웅 토벌」 contract is removed, and board contracts it led pass to another active hero or get their original req/title back from `c.tbBase`; `checkTbContracts` also drops any hunt whose hero is no longer active; `endTiebreak` does the same for every hero), then a `tbChoice` report (`js/ui.js`) offers 처치 (the hero's unique gear + 60 × ★ gold), 포로 (140 × ★ gold, +15 raw standing with every frightened ally) and, lieutenants only, 영입 (a 「속삭임 끊기 — <name>」 story contract `c.tbRecruit`; clearing it calls `captainJoin`). Resolution (`tbResolved`, recorded in `s.tiebreak.end`): `seal` (its own great seal broke — for the dragonpact either keeper), `other` (another great seal broke and its keeper had been at war with it since the firing — `s.tiebreak.fought`, updated daily; `endBy` = that keeper), `rebel` (another great seal broke because rebels held its keeper's capital, or a rebellion keeper that never fought it), `elsewhere` (another great seal broke and its keeper never fought it), `totalwar` / `conquest` (45 provinces), `fallen` (cornered with nothing to break). `rebel`/`elsewhere` are not the event's own result (review 2026-12-02: an unrelated calamity used to count as `other`); they still end the event, because a great calamity stops every war into the grand alliance; their news uses the neutral `other` line. The boost and unbeaten heroes end with it. Clans-side text names 산의 문 only, and a dragonpact break by the other keeper uses the neutral 「other」 line (SPOILERS.md 4). News follows the existing world-2 news style (합니다체), no hidden truths. State is created lazily like `s.cornered` (there is no separate P0 migrator in the code yet); world 1 never touches it; `SAVE_VERSION` unchanged. UI: seal-panel chips (봉인의 속삭임 ×N, 배신자 길드), captain card status `foe`.
   - Owner question (open): should a `rebel`/`elsewhere` pre-emption count as the forced outcome? Today the event simply ends there; the bot reports it apart and does not count it as forced. If the owner wants the event to keep pushing until its own result, `tbResolved` would ignore those calamities (the boost would then live on through the grand alliance).
   - Tuning: none needed. The design numbers force the result; the extra weekly relation drift knob (`fearDrift`) stays 0 (96 forced runs gave the same 35/35 with and without −5/week).
   - Bot (`tools/sim/bot.js`): `w2.tiebreak`/`w2.traitor` in the JSON and a 「tie-breaker」 block in the summary (checked / skipped at day 100 / cancelled / fired, fire day, target, outcome conquest-near / seal broken / unresolved, who broke the seal, failsafe boosts, heroes beaten and branches, traitor runs); the bot picks hero branches at random; outcome is conquest-near / seal broken (`seal`+`other`) / pre-empted (`rebel`, `elsewhere`) / unresolved, with the pre-emptions in their own row and 「seal broken by」 over `seal`+`other` only. `SIM_TB_FORCE=1` ignores the destroyed/cornered history in the condition (normal games rarely qualify because a minor is usually cornered before day 100). Results, 365 days: natural 48 runs (seed 1) fired 6 (skipped 38, cancelled 4), days 100–113, all 6 ended with a broken great seal; natural 48 runs (seed 201) fired 8, all broken seals; forced 96 runs (seed 101) fired 35 (the rest had a calamity before or during the window), all 35 ended by a broken great seal (own 11, a frightened neighbour's 19, another keeper's 5; 1–84 days after firing, the failsafe never triggered), 65 of 105 heroes beaten, traitor in 28 runs; the same with `SIM_POLICY=kingmaker` 25/25 and `ignorecal` 35/35. No run reached 45 provinces before a seal broke (largest peak 34, crown), so the conquest-near branch is checked by the forced `tools/sim/endings.js` scenario `tiebreak-conquest` (traitor → total war, not traitor → conquest ending); scenario `tiebreak` forces each major in turn and checks ×2, the declarations, the heroes, no peace, the traitor cap, clans text and the forced outcome. World-1 bot md5 unchanged.
     Re-measured after the review fixes (365 days): natural 48 runs seed 1 fired 6 (skipped 38, cancelled 4; days 100–113): 4 seal broken (own 1, frightened neighbour 3), 2 pre-empted `elsewhere`, 0 unresolved; natural seed 201 fired 8 (days 101–126): 5 seal broken, 3 `elsewhere`, 0 unresolved; forced 48 runs seed 1 fired 22: 14 seal broken (own 6, neighbour 8), 1 `rebel`, 7 `elsewhere`, 0 unresolved. So about a third of the fires are overtaken by an unrelated keeper's fall (mostly elves or north losing their capital to factions the empowered one never fought); none stays open. The earlier 「all broken seals」 figures above counted those as `other`.
8. **M7, landmarks (P3b):** typed effects, reinforce support groups, calamity inheritance, guild benefits, history-tab unlocks on visit.
9. **M8, content (optional):** apply the `rehome` table; add the prophecy line, the demonhunter line, province `desc`/`places` and the history tab.
10. **M9, evil path and light host (P6):** corruption, cults and their contracts, oath, heaven gate, light host forms, feathers and the angel unit class.
11. **M10, gates:** a 24×365 bot sweep on world 2, owner review of the open direction items, then one recorded md5 re-baseline (answer 7).

## 8. Files in this package

- `world_v2.json`: all data. Top-level keys: `meta, rules, eras, angels, seals, heavenGate, tiebreaker, factions, calamities, scourges, cults, lightHost, initialRelations, initialWars, capitals, evilPath, endings, totalWar, regions, passes, cutEdges, seaLanes, map, provinces, landmarks, iconTypes, rehome, captainChallengeNotes, art, ownerDecisions, stats`.
  - Each province has `id, name, short, region, terrain, owner, capital, landmark, landmarks, seal, gate, home, island, oldKey, pass, neighbours, x, y, hops, tier, areaPx, desc, places`.
- `tools/final_build.py` (plus `overrides.py`, the design1 copies `geo.py`, `lore.py` and `places.py`, and the Galmuri fonts): regenerates and validates the JSON. Run `python3 final_build.py .. && python3 render.py .. && python3 docs_build.py ..` from `tools/`.
- `tools/render.py` → `map_preview.png` (1×, default view) and `map_preview_x2.png` (2×, zoomed view with province names and passes).
- `tools/docs_build.py` → `LORE.md`, `world_v2.md`.
