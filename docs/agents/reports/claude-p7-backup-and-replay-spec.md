# P7 — 저장·회차 도감 백업/복원 UI · 엔딩 훈장 연결 · 새 회차 목표 카드 상세 설계 (Claude)

- 상태: **REVIEW** (총괄 검토 대기)
- 일감: `docs/agents/tasks/P7-save-backup-ui-and-endgame-polish-spec.md` (origin/agent/dot-codex-handoff)
- 기준 커밋: task 문서는 `3483aeeb` 이지만, 그 뒤 **C77 (`579f072f`) 이 `RunCodex.exportJson`/`importJson` (merge·replace) 을 이미 넣었으므로** 게임 브랜치 최신 `579f072f` 를 기준으로 한다. 파트 1-3 의 「최소 API」는 C77 로 대부분 채워졌고, 이 문서는 그 위의 **UI** 와 남은 작은 API 두 개만 다룬다. 줄 번호는 모두 579f072f 기준.
- 성격: 읽기 전용 설계. 게임 코드·텍스트·에셋은 고치지 않았다. 문구는 모두 **시안**(최종 총괄).
- 지킬 것
  - 비공개 훈장(`hidden: true` — black_oath·wing_falls·crown_falls·last_heroes·judged, js/run-codex.js:12~) 은 **얻기 전에는 이름·조건 모두 `???`**. 새 회차 카드·엔딩 화면 어디서도 미획득 비공개 훈장의 이름·힌트·수(「비공개 n개 남음」 같은 수도 포함)를 내지 않는다 — 지금 연대기 탭 render 도 미획득 비공개를 `??? · ???` 한 줄로만 보인다(js/run-codex.js render). 이 꼴을 그대로 따른다.
  - 주인 12-03: 띠·승산 노출 없음 (이 설계는 전투 예상과 무관).
  - 모션 보류: 새 그림 없음.

---

## 0. 요약

| # | 무엇 | 자리 | 새 API | 크기 |
|---|---|---|---|---|
| B-1 | **저장 파일 받기/불러오기** — `Game.exportSaveJson()` 다운로드, 파일 고르기 → 두 번 확인 → `Game.importSaveJson(raw)` → 성공하면 새로고침 | 메뉴(`openMenu`) 새 칸 「저장 파일」 | 없음 (C73) | ui.js 약 70줄 |
| B-2 | **회차 도감 받기/불러오기** — `RunCodex.exportJson()` 다운로드, 불러오기는 기본 「합치기」, 「덮어쓰기」는 두 번 확인 | 같은 메뉴 칸 + 연대기 탭 「지난 회차 도감」 머리에 작은 단추 | 없음 (C77) | ui.js 약 40줄 |
| E-1 | **엔딩 화면 「이번 판 훈장」** + 「도감 보기」(엔딩 창 안에서 열고 「뒤로」로 엔딩에 돌아옴) | `specialReportBody` 의 ending 갈래 (js/ui.js:2438) | `RunCodex.medalsOf(run)` 읽기 함수 1개 | ui.js 약 35줄 · run-codex.js 약 8줄 |
| E-2 | **새 회차 목표 카드** — 첫 대장 고르기 창 위에 접힌 「지난 회차」 카드: 지난 판 한 줄 + 아직 못 얻은 **공개** 훈장 3개 | `openStarterChoice` (js/ui.js:1933) | E-1 과 같은 함수 + `RunCodex.medalList()` | ui.js 약 30줄 |

공통 관문: `node tools/sim/verify_all.js --full` 통과 · MD5 셋(풀 off `f8b2beb9…`, 풀 on `93523d6c…`, 기본 `769a76e7…`) 그대로. 봇은 ui*.js·run-codex.js 를 읽지 않는다(tools/sim/bot.js:67 FILES; run-codex.js 첫 줄 「The simulator never reads or writes the player's codex」). 바뀐 파일이 `js/ui.js`·`js/ui-tabs.js`·`js/run-codex.js`·`css/style.css` 밖이면 반려. `tools/sim/save_compat_test.js`·`run_codex_test.js` 통과 유지 + 아래 새 시험.

권고 순서: **B-1 → B-2 → E-1 → E-2** (B 는 데이터 보호라 먼저).

---

## 1. 파트 1 — 저장·도감 백업/복원 UI

### 1.1 지금 있는 것 (근거)

| 것 | 자리 | 비고 |
|---|---|---|
| `Game.exportSaveJson()` | js/game.js:240 | `JSON.stringify(this.state)` (state 없으면 null) |
| `Game.importSaveJson(raw)` | js/game.js:243 | 형식 검사 → 세계 1 거절 → 하루 진행 중·보관 중·**다른 탭이 바꾼 저장**이면 거절 → 복사 상태에서 `migrateSave` + `save` → 성공하면 `this.state` 교체. 반환 `{ok:true, day, guild}` 또는 `{ok:false, reason}` (reason 은 이미 한국어) |
| `RunCodex.exportJson()` / `importJson(raw, {mode:'merge'\|'replace'})` | js/run-codex.js:97·118 (C77) | decode 가 모르는 필드·키를 거절. merge 는 현 기록을 못 읽으면 **덮어쓰지 않고** 거절. 반환 `{ok, runs, medals}` 또는 `{ok:false, reason}` |
| 파일 내려받기 도우미 `saveFile(text, name)` | js/ui.js:3670 | Blob + a[download]. 이미 저장 실패 띠가 같은 이름 꼴로 씀: `pixel-guild-save-d${day}.json` (js/ui.js:3080) |
| 보관한 옛 저장 줄 `backupRows()` | js/ui.js:3681, 메뉴 3936 | Q68 — 불러오지 못한 옛 저장만 |
| 메뉴 `openMenu()` | js/ui.js:3908 | 길드 이름 → 판정 방식 → 전투 화면 보기 → 배경음악 → 보관한 옛 저장 → 어둠 거래 → 도움말 → 새 게임/닫기 |

빈 곳: 진행 중 저장을 **언제든** 받을 길이 저장 실패 띠에만 있고, 불러오기 UI 는 없다. 도감은 받기·불러오기 UI 가 없다.

### 1.2 B-1 저장 파일 칸 (메뉴)

**자리**: `openMenu` 에서 `BGM.menuRow` 와 `backupRows()` 사이에 `saveFileRows()` (새 함수, ui.js 메뉴 근처). 묶음 머리 `<h3>저장 파일</h3>` + 설명 한 줄.

**받기**
- 단추 「저장 파일 받기」 → `const raw = Game.exportSaveJson(); if (!raw) return toast('받을 진행이 없습니다.'); saveFile(raw, name)`.
- 파일 이름: task 문서대로 `pixel-guild-save-D{day}.json` 이 기본. 다만 이미 있는 저장 실패 띠는 소문자 `-d{day}` 를 쓰므로 **한쪽으로 맞추기** — 권: 둘 다 `pixel-guild-save-d{day}.json` (파일 시스템 대소문자 문제 없음, 기존 사용자 파일과 같은 꼴). 같은 날 여러 번 받으면 브라우저가 (1) 을 붙인다.
- `Game.save()` 를 먼저 부르지 않는다 — 내려받는 것은 메모리의 state 그대로이고, 저장이 막힌 창(낡은 탭·하루 진행 중)에서도 받을 수 있어야 한다(저장 실패 띠와 같은 이유).

**불러오기**
1. 단추 「저장 파일 불러오기…」 → 숨은 `<input type="file" accept=".json,application/json">` 를 click. (iOS Safari 는 accept 가 `.json` 만이면 파일 앱에서 회색으로 막는 일이 있어 MIME 도 함께.)
2. 고른 파일: `file.size > 8 * 1024 * 1024` 면 토스트 「파일이 너무 큽니다.」 하고 끝 (보통 저장은 수백 KB — 수치는 구현 때 실제 D300 저장 크기 ×10 정도로 다시 잡을 것). `await file.text()` (실패 → 「파일을 읽지 못했습니다.」).
3. **미리보기 확인 창** (`confirmBox` 가 아니라 자체 작은 창 — 내용이 길다):
   - 파일 쪽 한 줄: `Game.rawSaveInfo(raw)` (js/ui.js backupLabel 이 이미 쓰는 읽기 함수)로 「길드 이름 · n일차」. 읽지 못하면 「알 수 없는 파일」.
   - 지금 쪽 한 줄: 「지금: 길드 이름 · n일차」.
   - 체크(기본 켬): 「덮어쓰기 전에 지금 진행을 파일로 받기」 — 켜져 있으면 3-④ 전에 `saveFile(Game.exportSaveJson(), …-before-import.json)`.
   - 단추: `armButton` (Q85 두 번 누르기, js/ui.js:405) 「불러와서 덮어쓰기」 → 「한 번 더 누르면 지금 진행이 바뀝니다」, 그리고 「취소」.
4. 확정: `Battle.stop()` → `const res = Game.importSaveJson(raw)`.
   - 실패: 창을 닫지 않고 그 아래에 `res.reason` 을 빨간 글로 + 토스트. 진행은 그대로 (importSaveJson 이 원본·저장소를 건드리지 않음을 이미 보장).
   - 성공: `sessionStorage.setItem('pixel-guild-import-note', JSON.stringify({day, guild}))` 후 **`location.reload()`**. 부팅(js/main.js) 이 그 값을 한 번 읽어 토스트 「‘길드’ n일차 저장을 불러왔습니다.」 를 띄우고 지운다.

**왜 새로고침인가**: importSaveJson 은 저장소와 `Game.state` 를 다 바꾸지만, UI 쪽에는 지역 상태가 많다 — 보고 창 칸(`reportSlot` 을 연 모달), 전투 재생(`Battle`), 지도 선택(`WorldMap.selected`), 의뢰 거르기(`trialFilter`·`quick`), 할 일 거르기(C75 `mgmtFilter`), 열린 모달. 하나라도 낡은 id 를 잡고 있으면 새 판을 잘못 그린다. 부팅 경로(`Game.load` → `UI.init`)는 이미 모든 저장에 대해 시험된 길이므로 새로고침이 가장 안전하다. 새로고침이 막힌 환경(아티팩트 iframe 등)을 위한 대안은 §1.5 질문 2.

**막힌 경우**: 하루 진행 중(`dayBusy`), 낡은 탭(`tabStale`), 원문 지키는 중(`holdRaw`) — importSaveJson 이 「지금은 현재 진행 상황을 덮어쓸 수 없습니다.」 로 거절한다. UI 는 같은 조건이면 「불러오기」 단추를 미리 `disabled` + title 로 같은 글 (조건은 game.js:259 줄과 같게 — 읽기만).

### 1.3 B-2 회차 도감 칸

**자리**: 같은 메뉴 「저장 파일」 묶음 아래 소제목 「회차 도감·훈장」 + 연대기 탭의 「지난 회차 도감」 카드 머리(run-codex.js render 의 `past` 머리 h3 옆)에 같은 단추 둘. 연대기 탭 쪽은 run-codex.js 가 UI 를 그리므로 `render(root, el, opts)` 에 `opts.tools` 로 단추 노드를 넘겨 붙이게 한다 (run-codex.js 가 saveFile·armButton 을 직접 알지 않게).

**받기**: 「도감 받기」 → `saveFile(RunCodex.exportJson(), 'pixel-guild-codex-' + yyyymmdd + '.json')`. 날짜는 `new Date()` 지역 날짜 (UI 전용, 게임 상태 아님).

**불러오기**: 파일 고르기 → 작은 창:
- 「합치기 (권장)」 / 「덮어쓰기」 두 갈래 라디오, 기본 합치기.
  - 합치기 설명(시안): 「두 기록을 합칩니다. 지난 판 목록은 최근 30판까지, 발견한 이름과 훈장은 모두 남습니다.」 (mergeBooks js/run-codex.js:102 동작 그대로)
  - 덮어쓰기 설명: 「이 기기의 도감을 파일 내용으로 바꿉니다. 이 기기에만 있던 기록은 사라집니다.」 → 확정 단추가 `armButton` 두 번 누르기.
- 결과: 성공이면 토스트 「도감을 불러왔습니다 — 지난 판 n · 훈장 m」 (반환 `runs`·`medals`), 그리고 연대기 탭이면 다시 그림(`Game.emit()` 대신 `UI.render()` — 도감은 게임 상태가 아니므로 저장을 부르지 않는다). 실패면 `reason`.
- 새로고침 필요 없음: RunCodex 는 매번 localStorage 를 읽는다(`load`/`read`).

**안전성 조건 (C77 이 이미 지키는 것 + UI 가 지킬 것)**
- 모르는 필드·키·형식이면 통째로 거절 (decode js/run-codex.js:64) — UI 는 부분 반영을 시도하지 않는다.
- 합치기에서 이 기기 도감이 깨져 있으면 덮지 않고 거절 — UI 는 이때 「이 기기 도감을 읽지 못해 합치지 않았습니다. 먼저 ‘도감 받기’로 남겨 두고 덮어쓰기를 고르세요.」 를 추가로 보인다 (reason 이 같은 글 「올바른 도감 파일 형식이 아닙니다」라 구분이 안 되므로 → §1.5 질문 1).
- 도감 불러오기는 게임 저장을 건드리지 않는다. 저장 불러오기는 도감을 건드리지 않는다 (두 키가 다름: `SAVE_KEY` vs `pixel-guild-codex-v1`).
- 비공개 훈장: 불러온 도감에 이미 얻은 비공개 훈장이 있으면 그 이름이 보인다 — 플레이어 자신의 기록이므로 스포일러 아님. 불러오기 창·토스트에는 훈장 **이름을 적지 않고** 수만.

### 1.4 배치 (1280 / 390)

- 메뉴는 이미 모달 한 열. 단추는 `row-inline` 두 개씩, 390px(`.game-menu .btn { min-height:44px }`, css/style.css:1355)에서는 wrap 되어 한 줄에 하나.
- 미리보기 창의 두 줄(파일/지금)은 `dl` 꼴 2열 → 390px 에서 1열.
- 연대기 탭 단추는 `btn small`, 머리 h3 오른쪽, 390px 에서 h3 아래 줄.

### 1.5 파트 1 질문 (총괄)

1. `RunCodex.importJson` 의 실패 reason 이 「파일이 틀림」과 「이 기기 도감이 깨짐」을 같은 글로 돌려준다. UI 가 둘을 다르게 안내하려면 C77 에 `code: 'file'|'local'|'write'` 한 필드를 더하는 작은 후속이 필요 (run-codex.js 3줄, 시험 2개). 권: 넣는다.
2. 불러오기 성공 뒤 `location.reload()` 대신 제자리 갈아끼우기를 원하면, 정리할 UI 지역 상태 목록(§1.2) 을 모두 비우는 `UI.resetLocal()` 이 필요하고 시험 범위가 커진다. 권: 새로고침.
3. 파일 이름 대소문자 (`-D` vs 기존 `-d`). 권: 기존 `-d`.

### 1.6 QA (Dot)

- Q-B1: D50 저장 받기 → 새 게임 → 그 파일 불러오기 → 같은 날·금화·단원. `Game.exportSaveJson()` 결과가 받은 파일과 같은지 (미션 보정 등 migrateSave 로 바뀌는 것은 차이 목록으로 기록).
- Q-B2: 깨진 JSON·세계 1 저장·다른 버전 → 각 reason 그대로, 진행 무변화.
- Q-B3: 두 탭을 열고 한쪽에서 하루 넘긴 뒤 다른 탭에서 불러오기 → 거절 글.
- Q-B4: 「덮어쓰기 전에 받기」 켬 → 파일 두 개 받아짐 (`-before-import`).
- Q-B5: 도감 합치기 — 두 기기 도감을 합쳐 지난 판 30 상한·훈장 합집합. 덮어쓰기는 두 번 눌러야만.
- Q-B6: 390px 메뉴 캡처, iOS Safari 파일 고르기에서 .json 이 회색이 아닌지.

---

## 2. 파트 2 — 엔딩 직후 훈장 연결 · 새 회차 목표 카드

### 2.1 지금 동선 (근거)

- 엔딩 보고(`r.special === 'ending'`, js/ui.js:2438)가 그려질 때 `RunCodex.record(r.key)` (2439) 로 도감·훈장을 적는다. 엔딩 창은 **닫는 단추가 없는 끝 화면**(`s.over` — 「새 게임」만, 2455~2456 · 주인 2026-12-02). 그래서 지금은 엔딩 뒤 **연대기 탭으로 갈 길이 없다** — 훈장을 보려면 새 게임을 시작한 뒤 연대기 탭을 열어야 하고, 그때는 이미 다른 판이다.
- 새 게임(`newGameNow`, js/ui.js:3086) 은 `RunCodex.record()` 후 `Game.newGame` → 첫 대장 고르기(`openStarterChoice`, 1933). 지난 판 이야기는 어디에도 나오지 않는다.
- `RunCodex` 가 내보내는 것은 `{ load, record, name, render, exportJson, importJson }` (js/run-codex.js:237) — 훈장 목록(`medals`)·판 id 로 거르기는 밖에서 못 한다.

### 2.2 필요한 읽기 API 두 개 (run-codex.js, 약 8줄)

```js
// 훈장 정의의 표시용 사본 (test 함수는 빼고). 비공개 훈장은 hidden 표시만 — 이름을 보일지는 부르는 쪽이 획득 여부로 정한다
medalList() { return medals.map(({ id, title, hint, hidden, cross }) => ({ id, title, hint, hidden: !!hidden, cross: !!cross })); },
// 이 판(run id)에 처음 얻은 훈장 id (도감 순서)
medalsOf(run, book = load()) { return medals.filter(m => book.medals[m.id]?.run === run).map(m => m.id); },
```

- `run` 은 `Game.runSummary().run` (js/game.js:182 — `resolve + '/' + salt`). record 는 처음 얻을 때만 `{run, day}` 를 적으므로(js/run-codex.js:170~171) **「이 판에 얻은 것」을 판 id 로 다시 셀 수 있다** — record 전후 차이를 잴 필요가 없고, 엔딩 창을 몇 번 다시 그려도(새로고침 → presentSlot 다시) 같은 답이 나온다.
- 도감을 불러와 합친 결과 다른 기기에서 먼저 얻은 훈장은 그 기기의 run id 라 여기 안 잡힌다 — 옳다(이번 판에 얻은 게 아니다).

### 2.3 E-1 엔딩 화면 「이번 판 훈장」

**자리**: ending 갈래의 통계 줄(`${r.day}일 · 완수 … · 명성`) 아래, `v.foot` 위.

**내용**
- `const run = Game.runSummary().run, got = RunCodex.medalsOf(run)` (record 다음 줄).
- `got.length` 가 있으면: 머리 「이번 판에 얻은 길드 훈장 n」 + 훈장 칩(이름, title=hint). **비공개 훈장도 얻었으면 이름을 보인다** (얻은 순간 공개되는 것이 연대기 render 와 같은 규칙). 칩 강조 `class="chip good medal-new"`.
- 없으면: 한 줄 「이번 판에 새로 얻은 훈장은 없습니다 · 훈장 k/16」 (k = 전체 획득 수. 16 은 `medalList().length`).
- 단추 「도감 보기」: 엔딩 창을 닫지 않고 **같은 모달 내용을 도감으로 바꾼다** — `openModal(el('div', {}, codexBox, el('div', {class:'modal-actions'}, 뒤로)), true)`; codexBox 는 `RunCodex.render(box, el)` 그대로(연대기 탭과 같은 화면). 「뒤로」는 `presentSlot(Game.state.reportSlot)` — 엔딩 칸은 `reportSlot` 에 그대로 남아 있으므로(finishSlot 를 부르지 않음) 엔딩 화면이 다시 그려진다. sticky(true) 로 열어 바깥 누르기·Esc 로 닫히지 않게 (엔딩 창과 같은 성질).
- 패배 결말(`v.good === false` — 암흑시대 등)도 같은 칸을 보인다 (패배로 얻는 훈장은 지금 없지만 full_hall 같은 운영 훈장은 생길 수 있다).

**새로 얻은 훈장 강조를 연대기 탭에도**: run-codex.js render 의 훈장 줄에서 `first.run === Game.runSummary().run` 이면 「이번 판」 꼬리표 (`span.chip.small.good`). 새 게임 뒤에는 run id 가 바뀌어 자연히 사라진다.

**파산·빈 길드 결말**: 지금 이 두 결말은 엔딩 보고 갈래가 아니라 게임 오버 보고라 `RunCodex.record` 를 새 게임 때만 부른다(3093). E-1 을 게임 오버 화면에도 넣으려면 그 갈래에서도 `record()` 를 먼저 불러야 한다 — 도감 기록 시점이 앞당겨지는 것 외 차이는 없다(record 는 같은 판·같은 결말을 한 줄로 합침, run-codex.js:167). 권: 같이 넣는다 (§2.6 질문 1).

### 2.4 E-2 새 회차 목표 카드 (첫 대장 고르기 창)

**자리**: `openStarterChoice` 의 `h2` 아래, 설명 글 위에 **접힌** `<details class="replay-goals">` (summary 「지난 회차 · 다음 목표」). 첫 판(도감에 지난 판 0)이면 그리지 않는다. 대장 고르기가 이 창의 주 일이므로 기본 접힘 — 펼치지 않으면 지금 화면과 같다.

**내용**
1. 지난 판 한 줄: `book.runs` 마지막 = 방금 끝낸 판 (newGameNow 가 record 한 뒤 newGame — 3093). 「지난 판: 길드 · n일차 · 등급 · 결말 이름(없으면 ‘엔딩 없음’)」 — run-codex.js render 의 `meta(x)` 와 같은 글.
2. 훈장 수: 「길드 훈장 k/16」.
3. **다음 목표 3개**: `medalList()` 중 **`!hidden` 이고 아직 안 얻은 것**만, 정의 순서대로 앞 3개 (난수 없음). 줄: 「◇ 제목 — 힌트」. 비공개 훈장은 후보에 넣지도, 남은 수를 세지도 않는다 (스포일러 보호). 공개 훈장을 다 얻었으면 목표 칸 대신 「공개 훈장을 모두 얻었습니다.」.
4. 「도감 보기」 링크는 넣지 않는다 — 대장 고르기 창은 sticky 이고 뒤로 돌아오는 길(E-1 처럼)을 하나 더 만들 만큼의 이득이 없다. 게임을 시작하면 연대기 탭에서 본다.

**목표를 「정의 순서 앞 3개」로 고르는 이유**: 정의 순서가 대체로 쉬운 것 → 어려운 것이고(구원 → 무덤 없는 행군 → 이른 새벽 …), 결정론·설명 쉬움. 「이번 판 시작 대장에 맞춘 추천」 같은 것은 하지 않는다(새 규칙 없이).

### 2.5 배치·접근성

- 엔딩: 칩 줄 `flex-wrap`, 390px 에서 2열 그리드. 「도감 보기」는 `modal-actions` 의 「새 게임」 왼쪽 보조 단추(`btn`), 손가락 높이 44px.
- 새 회차 카드: summary 한 줄 높이(40px), 펼치면 최대 6줄. 1280 에서 대장 카드 위 전체 폭.
- summary 에 `data-fkey="replay-goals"` (Q79 starter-help 와 같은 꼴), 엔딩 칩은 `role="list"`.

### 2.6 파트 2 질문 (총괄)

1. 게임 오버(파산·빈 길드)에도 E-1 을 넣고 그 갈래에서 `RunCodex.record()` 를 앞당길지. 권: 넣는다.
2. 새 회차 목표 3개 고르기를 「정의 순서」로 할지 「지난 판에 가장 가까웠던 것」(예: full_hall 은 지난 판 합류 대장 수) 으로 할지. 후자는 runs 항목에 없는 값(공적·스태프 등급 등)이 필요해 도감 스키마를 넓혀야 한다 → 이번엔 권하지 않음.

### 2.7 QA (Dot)

- Q-E1: 구원 결말 첫 달성 → 엔딩 화면에 「새벽을 지킨 길드」(+ 조건 맞으면 무덤 없는 행군·이른 새벽). 새로고침 → 같은 칩.
- Q-E2: 어둠의 승리 → 비공개 훈장 「검은 서약」 등이 **얻은 뒤에만** 이름으로 보이는지. 얻지 않은 판에서는 엔딩·새 회차 카드·연대기 어디에도 비공개 이름·힌트·남은 수 없음.
- Q-E3: 엔딩 「도감 보기」 → 「뒤로」 → 엔딩 화면, Esc·바깥 누르기로 닫히지 않음, 「새 게임」 그대로 동작.
- Q-E4: 새 게임 → 대장 고르기 창의 접힌 카드: 지난 판 한 줄·훈장 수·공개 미획득 3개. 첫 판(도감 빈)에는 카드 없음.
- Q-E5: 연대기 탭 훈장 줄의 「이번 판」 꼬리표가 새 판에서 사라지는지.
- Q-E6: 1280·390 캡처 (엔딩·대장 고르기).

---

## 3. 수용 관문 (Codex 구현 공통)

1. `node tools/sim/verify_all.js --full` 통과, MD5 셋 그대로 (`f8b2beb949f935df0053e8a39aeb1799` / `93523d6c9e9b0f677845b4ee4df82381` / `769a76e7df99fe75f41c4346ad68389d`).
2. 바뀐 파일: `js/ui.js`, `js/ui-tabs.js`, `js/run-codex.js`, `js/main.js`(불러오기 뒤 토스트 한 번 — B-1 만), `css/style.css`. `js/game.js` 는 손대지 않음 (C73 API 그대로).
3. `tools/sim/run_codex_test.js` 에 추가: `medalList()` 가 test 함수를 내보내지 않음, `medalsOf(run)` 가 다른 run 의 훈장을 세지 않음, 비공개 훈장 표시 규칙(미획득이면 이름 없음)을 render 결과 글로 확인.
4. `tools/sim/save_compat_test.js` 통과 유지 (B-1 은 importSaveJson 을 그대로 부름).
5. 문구는 아래 시안 — 총괄 검수 후 확정.

## 4. 문구 시안 (총괄 최종)

- 메뉴: 「저장 파일」 · 「이 기기의 진행을 파일로 받아 두거나, 받아 둔 파일로 되돌립니다.」 · 「저장 파일 받기」「저장 파일 불러오기…」 · 확인 창 「불러올 파일: 길드 · n일차」「지금 진행: 길드 · n일차」「덮어쓰기 전에 지금 진행을 파일로 받기」「불러와서 덮어쓰기」→「한 번 더 누르면 지금 진행이 바뀝니다」 · 토스트 「받을 진행이 없습니다.」「파일이 너무 큽니다.」「파일을 읽지 못했습니다.」「‘길드’ n일차 저장을 불러왔습니다.」
- 도감: 「회차 도감·훈장」「도감 받기」「도감 불러오기…」「합치기 (권장)」「덮어쓰기」 + §1.3 설명 두 줄 · 「도감을 불러왔습니다 — 지난 판 n · 훈장 m」
- 엔딩: 「이번 판에 얻은 길드 훈장 n」「이번 판에 새로 얻은 훈장은 없습니다 · 훈장 k/16」「도감 보기」「뒤로」 · 연대기 꼬리표 「이번 판」
- 새 회차: 「지난 회차 · 다음 목표」「지난 판: …」「길드 훈장 k/16」「공개 훈장을 모두 얻었습니다.」
