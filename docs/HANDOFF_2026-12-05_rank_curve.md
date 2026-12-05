# 인계 — 중후반 레벨 속도·명성 (2026-12-05, 스레드 「중후반 랭크 정체 풀기」, 주인 지시로 중지)

## 1. 지금 상태
- 브랜치 `claude/project-thread-oz2zvp` → PR #3 (게임 브랜치로, **합치지 않음**). 게임 브랜치 95ad01d 까지 합쳐 둠.
- 들어간 것 (paceRule 6, `PACE_RULES.rule` 6): `LEVEL_TUNING.rankCurve.expMul` = L10–19 ×0.5, L20–34 ×0.4, L35+ ×1.4 (`Game.curvePace()`, `expToNext`). 위 막대 등급 = 실제 등급(심사 반영) + 「명성 충분 — A 승급 심사 대기」. 봇 `SIM_MASTER_WEEKS`, 도구 `tools/sim/measure/r1-rankstall.cjs`, 시안 `docs/plans/2026-12-05_rank_stall.md`, GPT 일감 `D26-rank-curve`(queue READY).
- 시험판 v `1796442710-5a0e` 가 rule 6 이다 (그 뒤 다른 스레드가 다시 게시했을 수 있음).
- md5 (rule 6 시점, 95ad01d 합친 뒤 확인): 끔 `c2d43f76…`, rule 5 `a1afdbb7…`, rule 6 `595e3e4f93dec0b423e19aa83e0392ab`. 개성화 v2 + 켬 md5 는 95ad01d 뒤 다시 재야 함(인계 표에 `V2NEW` 자리표시).

## 2. 주인 의견 (시간순)
1. 「C~B, B~A 정체, A 를 건너뛰고 S」.
2. 기대 레벨 표·등급 오른 날부터 진행도·저장 늘리기 안 → **「셋 다 틀렸어. 그냥 레벨이 그만큼 빨리 올라야」**. 심사·명성 구조는 건드리지 말 것.
3. rule 6 시험 뒤 (05:57): **「여전히 레벨링이 느려. 명성치 수급량도 반토막. B 에서 S 직행은 이러면 안 됨」**. (특성 영향력은 개성화 스레드 담당.)
4. 05:59 「중지하고 인계 문서만」.

## 3. 원인 (봇 전투 8판)
- 명성이 레벨보다 훨씬 빠름: 명성 문턱 B·A·S ≈ 57·73·90일인데 실제 등급(심사) A 106–114·S 145–173일. 명성은 S 인데 심사에 막혀 B 로 남아 있다가, 심사 통과 뒤 하루 한 칸씩 A→S 로 연달아 오를 수 있다(사람 눈엔 B→S 직행). 남은 A 대기의 큰 몫은 최상급 승급비(900g × 대원)와 L20 주급.

## 4. 남은 일 (만들다 멈춘 안 — 아래 패치, 코드엔 넣지 않음)
- 새 판 번호: 총괄 배정으로 6 = 이 일, 7 = 개성화(실제로는 unitRule 사용). 시제품은 **paceRule 8**(`rankCurve8` 을 rankCurve 위에 덮음) 로 썼다 — rule 6 저장 판을 바꾸지 않게.
- 값(첫 시험): `expMul [[1,0.8],[10,0.35],[20,0.3],[35,1.0]]`, `repMul 0.5`(의뢰 카드 명성·대장 합류·이야기 보상·무작위 사건; 최종 결전 600 은 그대로), `dwell 20`(심사 있는 B·A·S 는 앞 등급에 오른 뒤 20일 지나야 오름 — B→S 직행 막기).
- 한 번 잰 결과 (전투 8판 400일, `SIM_MASTER_WEEKS=1`, 중앙값):

| 팔 | 명성 B·A·S | 실제 B·A·S | A 심사 대기 | A 체류 | 끝(마지막 기록) | 주력 레벨 60·100·150·200일 |
|---|---|---|---|---|---|---|
| rule 6 | 57·73·90 | 63·106·145 | 30 | 32 | ~225 | 10.8·21.0·36.8·48.0 |
| rule 8 시제품 | 82·101·128 | 82·110·138 | 6 | 35 | ~210 | 9.5·19.5·39.5·53.0 |

- 다음에 할 것: (a) 끝 날짜(주인 목표 약 300일)를 L35+ 배율로 맞추기(시제품은 ×1.0 이라 ~210 으로 당겨짐 → 1.4–1.8 훑기), (b) 「레벨링이 느림」이 사람 체감으로 어느 구간인지 주인에게 확인(시제품 L1–9 ×0.8 은 추측), (c) md5·관문(battle 100·fxpreview·world·export_v2·endings 끔·켬·v2) → 시험판 재게시 → D26 일감을 rule 8 로 고쳐 GPT 재측정.

## 5. 시제품 패치 (rule 8, 적용 안 함 — `git apply` 로 살릴 수 있음)
```diff
diff --git a/js/captains.js b/js/captains.js
index b6b7aa0..9ddf8f5 100644
--- a/js/captains.js
+++ b/js/captains.js
@@ -396,7 +396,7 @@ Object.assign(Game, {
         s.mercs.push(u); gains.push(`숙련 ${CLASSES[cls].name} ${u.name}(Lv.${u.level})`);
       }
     }
-    if (M.rep) { s.rep += M.rep; gains.push(`명성 +${M.rep}`); }
+    if (M.rep) gains.push(`명성 +${this.addRep(M.rep)}`);
     this.log(`용병대장 ${C.title} ${m.name}(${this.className(m)}, Lv.${m.level})${josa(m.name, '이', '가')} 길드에 합류했습니다! 용병단을 맡기세요.${gains.length ? ` (합류 보상: ${gains.join(', ')})` : ''}`, 'good');
     s.pendingReports.push({ special: 'dialog', captain: key, title: `${C.title} ${C.name} 합류`, lines: [...before, ...C.join],
       foot: `예비 인원으로 대기합니다. 대장 자리가 빈 용병단에 배속하거나, 용병단을 새로 창설하세요.${gains.length ? ` 합류 보상 — ${gains.join(', ')}.` : ''}` });
diff --git a/js/classes.js b/js/classes.js
index cbd9896..adb20fe 100644
--- a/js/classes.js
+++ b/js/classes.js
@@ -138,7 +138,10 @@ const LEVEL_TUNING = {
   lateCaps: { vet: { min: 10, gap: null }, elite: { min: 26, gap: null }, ext: { min: 22, gap: null } },
   // 중후반 등급 정체 풀기 (paceRule >= 6 판만 — Game.curvePace(). 주인 12-05 시험판 「C~B·B~A 정체, A 를 건너뛰고 S」 → 「그냥 레벨이 그만큼 빨리 올라야」):
   //   expMul: [[레벨, 배율], ...] 다음 레벨 경험치에 곱한다 (그 레벨 이상에서 마지막으로 맞는 줄). 심사·기대 레벨·저장은 그대로
-  rankCurve: { off: false, expMul: [[10, 0.5], [20, 0.4], [35, 1.4]] },   // L35+ ×1.4 = 끝(구원) 날짜를 지금과 같게 (봇 전투 8판 중앙 230일)
+  rankCurve: { off: false, expMul: [[10, 0.5], [20, 0.4], [35, 1.4]] },
+  // paceRule >= 8 판 (주인 12-05 두 번째 시험: 「여전히 레벨링이 느려 · 명성 수급 반토막 · B 에서 S 직행은 안 됨」) — rankCurve 위에 덮는다 (Game.rankCurve()):
+  //   expMul 더 빠르게, repMul: 의뢰·대장 합류·이야기 보상·무작위 사건의 명성 × 이 값, dwell: 심사가 있는 등급(B·A·S)은 앞 등급에 오른 뒤 이만큼 날이 지나야 오른다
+  rankCurve8: { expMul: [[1, 0.8], [10, 0.35], [20, 0.3], [35, 1.0]], repMul: 0.5, dwell: 20 },   // L35+ ×1.4 = 끝(구원) 날짜를 지금과 같게 (봇 전투 8판 중앙 230일)
   pace: {
     missionXp: { late: { from: 4, k: 40 } },
     catchUp: { parTable: [2, 4, 6, 8, 11, 20, 36], postSDays: 3, parMax: 60, captain: 2 },
diff --git a/js/contract.js b/js/contract.js
index 5e7bf3a..1673740 100644
--- a/js/contract.js
+++ b/js/contract.js
@@ -139,7 +139,7 @@ Object.assign(Game, {
       // 외교 의뢰는 인원을 줄이지 않았으므로 예전처럼 없고, 괴물 의뢰(옛 2~4명 중 1/3만 받던 것)는 뺀다:
       // 3~4인 편제로 이미 등급이 빨리 오르므로(봇 S등급 79일 → 73일), 괴물 의뢰에 다시 주면 68일로 더 빨라진다.
       rep: Math.round((4 + level * 3 + (reqSize >= 3 && t.cat !== 'diplomacy' && t.cat !== 'monster' ? 2 : 0)) * (t.cat === 'monster' ? 1 : 1.2)
-        * (mid ? 1 + this.midRep() * mid : 1)),
+        * (mid ? 1 + this.midRep() * mid : 1) * this.repMul()),   // rule 8 판: 명성 × 0.5 (카드 값이 곧 받는 값)
       expires: s.day + rand(3, 6),
     };
     // 실패해서 잃는 명성은 덤을 뺀 명성으로 센다 (주인 결정 6: 무모를 포함해 패배의 값은 그대로). 덤은 이길 때만 붙는다
@@ -1193,7 +1193,7 @@ Object.assign(Game, {
       Object.entries(rw.stats).forEach(([k, v]) => { m[k === 'hp' ? 'maxHp' : k] += v; });
       gains.push(`${m.name} ${Object.entries(rw.stats).map(([k, v]) => `${STAT_NAMES[k]}+${v}`).join(' ')}`);
     }
-    if (rw.rep) { s.rep += rw.rep; gains.push(`명성 +${rw.rep}`); }
+    if (rw.rep) gains.push(`명성 +${this.addRep(rw.rep)}`);
     if (rw.standing) Object.entries(rw.standing).forEach(([f, d]) => { this.changeStanding(f, d); gains.push(`${FACTIONS[f].short} 평판 ${d > 0 ? '+' : ''}${d}`); });
     if (rw.newTitle && m) { m.title = rw.newTitle; gains.push(`칭호 「${rw.newTitle}」`); }
     if (rw.awaken && m && !this.heroPace()) { m.awakened = true; gains.push(`${m.name} 각성 (전투력 +15%)`); }
diff --git a/js/data.js b/js/data.js
index 5b1881d..ca57552 100644
--- a/js/data.js
+++ b/js/data.js
@@ -287,7 +287,7 @@ const RANDOM_EVENTS = [
   },
   {
     text: '음유시인이 길드 용병단들의 무용담을 노래로 퍼뜨렸습니다.',
-    run: (g) => { const v = 5 + g.rankIndex() * 4; g.state.rep += v; return `명성 +${v}`; },
+    run: (g) => `명성 +${g.addRep(5 + g.rankIndex() * 4)}`,
   },
   {
     text: '주점에서 난투극이 벌어졌습니다!',
diff --git a/js/game.js b/js/game.js
index 2dd62b8..e9ee673 100644
--- a/js/game.js
+++ b/js/game.js
@@ -249,6 +249,15 @@ const Game = {
   facT() { return this.facPace() ? FACILITY_PACE : FACILITY_TUNING; },
   // 중후반 등급 정체 풀기 판: s.paceRule >= 6 (js/classes.js LEVEL_TUNING.rankCurve — 5 로 만든 판은 옛 기대 레벨 그대로)
   curvePace() { const C = this.lvT().rankCurve; return this.pace() && this.state.paceRule >= 6 && !!C && !C.off; },
+  // 판의 레벨 속도 표: rule 8 판은 rankCurve 위에 rankCurve8 을 덮은 것 (명성 배율·등급 체류)
+  rankCurve() {
+    const T = this.lvT(), C = T.rankCurve;
+    return this.state.paceRule >= 8 && T.rankCurve8 ? { ...C, ...T.rankCurve8 } : C;
+  },
+  // 명성 받는 배율 (rule 8 판 repMul, 아니면 1)
+  repMul() { return this.curvePace() ? (this.rankCurve().repMul ?? 1) : 1; },
+  // 명성 더하기 (배율, 반올림). 양수만 줄인다 — 잃는 명성은 의뢰 값(이미 줄어든 c.rep)을 따른다
+  addRep(v) { const g = v > 0 ? Math.round(v * this.repMul()) : v; this.state.rep += g; return g; },
   // 승급비 (tier 1 상급 · 2 최상급): 훈련장 「승급 교육」 −promoCut×단계 (옛 표 0 — PROMOTE_COST·MASTER_COST 그대로)
   promoteCost(tier) {
     const base = tier === 2 ? MASTER_COST : PROMOTE_COST, cut = this.facT().training.promoCut * this.state.facilities.training;
@@ -343,6 +352,9 @@ const Game = {
     if (!this.rankPace() || !E) return;
     const g = this.gateIndex(), nx = RANKS[g + 1];
     if (!nx) return;
+    // rule 8 판: 앞 등급에 오른 뒤 dwell 일이 지나야 다음 심사를 본다 (B → S 직행 막기)
+    const dw = this.curvePace() ? this.rankCurve().dwell : 0;
+    if (dw && s.rankUpDay != null && s.day - s.rankUpDay < dw) return;
     if (this.examPass(E[nx.name])) { s.gateRank = g + 1; return; }
     if (this.repRankIndex() > g && (s.gateNote || 0) < g + 1) {
       s.gateNote = g + 1;
@@ -512,7 +524,7 @@ const Game = {
     if (!this.curvePace()) return e;
     // 새 판(rankCurve.expMul): 상급~최상급 구간 레벨 경험치 배율
     let k = 1;
-    (this.lvT().rankCurve.expMul || []).forEach(([lv, mul]) => { if (m.level >= lv) k = mul; });
+    (this.rankCurve().expMul || []).forEach(([lv, mul]) => { if (m.level >= lv) k = mul; });
     return k === 1 ? e : Math.round(e * k);
   },
   heroStoryLength(m) { return HEROES[m.hero].chapters.length; },
@@ -1278,6 +1290,7 @@ const Game = {
         if (PROVINCES[k].tier > prevRank && PROVINCES[k].tier <= newRank) this.log(`활동 범위 확대: 「${PROVINCES[k].name}」의 의뢰를 맡을 수 있습니다.`, 'event');
       });
       this.refreshShop();
+      if (this.curvePace()) s.rankUpDay = s.day;   // rule 8 판 등급 체류 (gateDaily dwell)
       if (RANKS[newRank].name === 'S' && !s.won) { s.won = true; s.pendingReports.push({ special: 'win' }); }
     }
     // 처음 S 에 닿은 날 (길드 기대 레벨, parLevel). sDay 가 없는 옛 저장은 불러온 뒤 첫날에 적힌다 (불러오기는 저장을 바꾸지 않는다 — 그때까지 parLevel 은 S 진입 그대로)
```
