# 부하 에이전트 — Codex(GPT CLI) · Antigravity

주인이 PC 의 작업 폴더(PowerShell)에서 띄운 두 에이전트다. 클라우드 Claude 가 일을 나누고 검토한다.
연락은 저장소로만 한다.
- 클라우드가 이 폴더의 `queue.md` 「지금 차례」에 줄을 올린다.
- 에이전트는 자기 브랜치에 작업과 보고를 올린다.
- 클라우드가 받아서 검토한 뒤 게임 브랜치에 넣는다.

| 이름 | 실행 | 상시 지시문 | 작업 브랜치 | 잘 맡는 일 |
|---|---|---|---|---|
| Codex | GPT CLI (`codex`) | `docs/agents/CODEX_STANDING.md` | `agent/codex` | 코드(엔진·도구) 수정, 시험, 측정 |
| Antigravity | Antigravity CLI + aseprite-mcp | `docs/agents/ANTIGRAVITY_STANDING.md` | `art-inbox` 의 `art/inbox/` (그림·판정) · `agent/antigravity` (그 밖의 보고) | **그림 전담 + 도트 애니메이션 헤드**(주인 2026-11-26) |
| GPT (QA) | GPT (저장소를 읽고 쓰는 세션) | `docs/agents/GPT_QA_STANDING.md` | `agent/gpt-qa` | 플레이테스트·화면 QA·그림 교차 검수 |
| Grok | Grok (저장소를 읽고 쓰는 세션, 영상 생성) | `docs/agents/GROK_STANDING.md` | `agent/grok` (영상은 `art/drafts/grok/`) | **애니메이션 메인 프로듀서**(주인 2026-11-29), **12-08부터 글 일감 `L` 줄도**: 원본 영상·동작 검토·애니메이션 일감 배정 초안. 12-05 모션 보류 중에는 **12-07 예외로 길드 홀 관리 화면 애니메이션만**(`G78` 주점 주인 먼저) |

## 공통 규칙 (두 에이전트 모두)
- **게임 브랜치 `claude/dot-fantasy-management-game-saupju` 에는 절대 푸시하지 않는다.**
  - **병목 때 GPT 가 조율·대리 (주인 결정 2026-11-27 오후)**: Codex 가 늦어 일이 쌓이면, 클라우드는 Codex 일감(`C…`)을 GPT 에게 돌릴 수 있다. 그 줄의 「누구」를 GPT 로 바꾸면, GPT 는 **그 일감에 한해** Codex 처럼 코드를 고치고 시험을 돌린다. 시험 규칙(봇 md5·`battle.js`)은 Codex 와 같다. 고친 사람과 확인한 사람은 달라야 하므로, GPT 가 고친 일은 클라우드가 검토하고 필요하면 Codex 나 다른 확인 일감으로 교차 확인한다. 막히거나 조율이 필요할 때도 클라우드는 GPT 에게 조율·대리를 먼저 부탁한다.
  - **예외 (주인 결정 2026-11-27)**: 주인이 클라우드가 쉬는 동안(사용량 제한 등) **대리 총괄**을 맡긴 에이전트는, 그 기간에 한해 게임 브랜치에 대기열·요청서·일감 문서(`art/requests/dot_queue.md`, `art/requests/phase3/*/README.md`, `docs/agents/queue.md`, `docs/agents/tasks/*`)를 올릴 수 있다. 게임 코드·`assets/`·그림 등록은 하지 않는다. 커밋 메시지에 `(acting lead)` 를 붙이고, 끝낼 때 보고 파일에 대리 시작·끝 시각과 한 일을 적는다. 클라우드는 돌아오면 그 커밋들을 읽고 이어받는다.
  - 그 브랜치에서 갈라 만든 자기 브랜치(`agent/<이름>`)에만 푸시한다.
  - 강제 푸시(`--force`)는 하지 않는다.
  - `art-inbox` 브랜치는 Codex 가 건드리지 않는다. 그곳은 GPT 그림, PC Aseprite, 헤드 Antigravity 의 그림·판정을 받는 곳이다(`art/inbox/` 만).
- 저장소 루트의 `AGENTS.md` 규칙을 지킨다.
  - Aseprite 실행 파일은 올리지 않는다.
  - NovelAI 는 주인이 시킬 때만 쓴다.
  - 남이 만든 완성 에셋이나 코드는 게임에 넣지 않는다.
  - 토큰이나 개인정보는 파일·로그에 남기지 않는다.
- `assets/` 는 고치지 않는다. 그림 등록은 클라우드가 한다(Antigravity 의 그림·판정은 `art-inbox` 의 `art/inbox/` 로만).
- 전투 코드(`js/battle.js`, `js/stats.js`, `js/muster.js`)를 바꾸면 아래 시험을 반드시 돌리고, 결과 줄을 보고에 붙인다. 능력치 전투(그림자)를 건드렸으면 `SIM_SHADOW=1 node tools/sim/bot.js 6 200` 의 md5 도 같아야 하고 `node tools/sim/shadow.js 6 200 --check` 가 0 이어야 한다.
  - `node tools/sim/battle.js 100`
  - `node tools/sim/bot.js`
- 보고와 질문은 한국어로 짧게 쓴다. 코드 주석은 주변 코드의 말을 따른다.
- 막히면 멋대로 방향을 바꾸지 않는다. 보고 파일에 「막힘」으로 적고 멈춘다.

## 도트 애니메이션 헤드 — Antigravity (주인 결정 2026-11-26)
- **판정**: 동작 그림의 통과와 고침은 Antigravity 가 정한다.
  - 대상: 마네킹, GPT 그림, PC 손질, Antigravity 자신의 그림.
  - 게임 속도로 직접 보고 판단한다. 기준은 세 가지다: 자연스러움, 캐릭터다움, 맞는 순간이 읽히는가.
  - 클라우드는 기술 관문만 막는다(검사기 FAIL, 규격, 마네킹 베끼기, 엔진 문제).
  - 판정이 엇갈리면 주인이 정한다.
- **그림**: Antigravity 도 최종 그림을 그릴 수 있다(주인: "최종 그림도 허용").
  - GPT 와 같은 요청서와 규격을 따른다(셀·바닥·열쇠 색).
  - 납품 자리는 GPT 와 같다: `art-inbox` 브랜치의 `art/inbox/`.
  - NovelAI 는 여전히 초안 전용이다.
- **지시**: GPT 와 PC 에게 줄 요청·고칠 점의 *내용*은 헤드가 정한다.
  - 헤드는 그것을 판정 절에 쓴다.
  - 클라우드가 `art/requests/dot_queue.md` 와 요청서에 그대로 옮긴다.
  - 대기열을 고치는 곳을 하나로 둬서 GPT·PC 가 서로 다른 지시를 받지 않게 한다.
- **판정 쓰는 곳**: `art-inbox` 브랜치 `art/inbox/NOTES.md` 에 아래 형식의 절을 단다.
  ```
  ## 판정 — <대기열 id>
  결과: 통과 | 고침 | 다시
  본 방법: (게임 안 1×/4×, 미리보기 GIF, 프레임 — 무엇을 봤는지)
  고칠 점: (누가 — GPT/PC/Antigravity — 무엇을, 프레임 번호와 함께. 통과면 "없음")
  캐릭터 메모: (다음 그림에 이어 갈 방향, 없으면 생략)
  ```
  클라우드의 수령 도구(`receive.py`)가 새 절을 알아채고 대기열에 반영한다.
- **판정 대기 줄**: 클라우드가 납품을 받아 기술 검사를 통과시키면 그 줄을 `HEAD_REVIEW` 로 바꾼다. 헤드는 그 줄들을 판정한다.

## 작업 폴더 (에이전트마다 따로 — 2026-11-26)
- 에이전트마다 **자기 클론을 따로** 쓴다. 같은 폴더를 함께 쓰면 한쪽이 브랜치를 바꾸거나 커밋하지 않은 수정을 남길 때 다른 쪽이 막힌다.
- 폴더는 사용자 홈 아래에 둔다(예: `$HOME\work\pm-codex`, `$HOME\work\pm-antigravity`). `C:\Windows\System32` 아래는 일반 계정에 쓰기 권한이 없어 `git fetch` 가 실패한다.
- PC Aseprite 세션의 `pixel-management-inbox` 폴더(art-inbox)와도 따로 쓴다.
- 만드는 법: `git clone -b claude/dot-fantasy-management-game-saupju https://github.com/allycat92/pixel-management.git <폴더>` 를 실행하고, 에이전트를 그 폴더에서 연다.

## 역할 나누기 (주인 결정 2026-11-26 — 클라우드 Claude = 총괄 기획)
| 누구 | 맡는 일 |
|---|---|
| **클라우드 Claude (총괄 기획)** | 주인과 직접 소통하며 방향을 정리하고 지시한다. 각 에이전트의 보고·피드백을 모아 `docs/agents/STATUS.md` 에 정리한다. 큰 틀의 결정(주인 결정이 필요한 것은 모아서 묻는다)과 **핵심 코딩**(전투 엔진·전술·게임 규칙)을 한다. 밸런싱은 CLI 에게 시험을 시키고 뽑힌 데이터로 판단한다. |
| **Antigravity** | **그림 전담**(주인 2026-11-26): 새 그림·동작 프레임·마네킹·Aseprite 손질을 모두 맡는다(자체 aseprite-mcp). 도트 애니메이션 헤드로서 자기 그림의 통과·다시를 스스로 판정한다. |
| **GPT 계통 — Codex (CLI)** | 버그 수정, 도구 손질, 시험·측정 돌리기(밸런스 데이터 뽑기 포함) |
| **GPT 계통 — GPT (QA)** | 플레이테스트, 화면 QA, 그림의 교차 검수(눈으로 한 번 더 보기). 그림은 더 그리지 않는다. |

- 클라우드는 에셋 제작·QA·자잘한 수정을 직접 하지 않고 일감으로 내린다(`docs/agents/queue.md`, `art/requests/dot_queue.md`).
- 에이전트의 보고는 모두 저장소로 온다. 클라우드가 받아 검토하고, 주인에게는 취합한 결과와 결정할 것만 올린다.

## 그림 전담 — Antigravity (주인 결정 2026-11-26, 위 「도트 애니메이션 헤드」 절을 바꾼다)
주인: "antigravity쪽에도 mcp를 설치해뒀어. 거기서 그림작업 포함해서 전담하는게 낫다고 보니까 gpt계통을 테스트나 버그수정, QA작업 위주로 아예 빼줘."
- **일감**: `art/requests/dot_queue.md` 「지금 차례」의 그림 줄 전부(누구 칸이 Antigravity·PC·GPT 인 줄 모두). 요청서는 그 줄이 가리키는 README.
- **만드는 법·납품 규격**은 그대로다 — 마네킹·손질은 `tools/aseprite-mcp/pc/CLAUDE.md` 의 「납품」 절(파일 이름, `.aseprite` 한 개, 자체 검사 명령), 시트·동작 띠는 요청서 README 의 FORMAT·SELF-CHECK. 납품 자리는 `art-inbox` 브랜치의 `art/inbox/`, 메모는 `art/inbox/NOTES.md`.
- **Aseprite MCP 안전 규칙**(주인의 기존 결정, Antigravity 에도 그대로): 검토를 마친 고정 커밋만 쓰고, 위험 도구 다섯(`run_lua_script`, `audit_animation`, `animation_sanitize`, `start_preview_server`, `stop_preview_server`)은 끈다 — `tools/aseprite-mcp/README.md`. Aseprite 실행 파일은 저장소에 올리지 않는다.
- **판정**: 납품 메모 끝에 「판정 — id」 절로 스스로 통과·다시를 적는다(게임 속도로 본 것을 근거로). 클라우드는 기술 검사(검사기·규격·마네킹 베끼기)를 하고, 필요하면 GPT(QA)에게 교차 검수를 시킨다. 엇갈리면 주인이 정한다.
- 플레이테스트·화면 QA 는 이제 GPT(QA)의 일이다(Antigravity 의 A1 은 GPT 로 옮겼다).

## 자동 반복 (주인 결정 2026-11-26: 에이전트끼리 주기적으로 감지하고 주고받는다)
주인이 매번 「계속」을 보내지 않아도 일이 이어지게 한다.
- **에이전트 쪽**: 자기 일감을 다 하면 대기 명령을 돌린다(상시 지시문 7번). 일감 표가 바뀔 때까지 멈춰 있다가 새 일이 생기면 돌아와 계속한다.
  ```
  git fetch origin; git show origin/claude/dot-fantasy-management-game-saupju:tools/agents/wait_for_work.py | python - --agent antigravity
  ```
  (`codex`, `gpt` 도 같은 방식.) 60초마다 확인하고, 20분 동안 새 일이 없으면 `IDLE` 을 찍고 끝난다 — 그러면 같은 명령을 다시 돌린다. 기다리는 동안은 거의 비용이 들지 않는다.
- **클라우드 쪽**: `tools/art/watch_inbox.sh`(그림 납품)와 `tools/agents/watch_agents.sh`(에이전트 브랜치)를 감시로 걸어 두고, 새 커밋이 오면 받아서 검토·등록하고 일감 표를 고친다. 세션이 쉬는 동안은 한 시간마다 정기 점검이 같은 일을 한다.
- **흐름**: 클라우드가 일감을 올림 → 에이전트의 대기 명령이 깨어남 → 작업·납품 → 클라우드의 감시가 알아챔 → 검토 뒤 다음 일감(또는 고칠 점)을 올림 → 반복.
- **상태 맞추기**: 에이전트가 자기 브랜치에서 `REVIEW` 로 바꾼 줄은 클라우드가 게임 브랜치의 표에도 반영한다(그래야 대기 명령이 같은 일을 다시 깨우지 않는다).
- 멈추려면 그 창에 「멈춰」라고 한다.


## 봇 md5 기준값 (roll 모드)
- **2026-12-10 전투 사기 기본 켬 (주인 12-10, 지금 기준)**: `js/stats.js` `Stats.MOR.ON` 0 → 1 (GPT Q119 실플레이 검수의 두 글을 먼저 고친 뒤 — `docs/plans/2026-12-09_morale.md` 「12-10 기본 켬」). 새 편성이 사기 규칙(`spec.mr`)으로 싸운다. 굴림 판은 판정·금화·명성 그대로(재생만 사기 규칙)라 굴림 넷은 그대로, 전투 판정 줄만 바뀜 (= 앞의 `SIM_MOR_KNOBS='{"on":1}'` 전투 판정 값). 같은 다섯 줄 순서. 켬(기본): `f8b2beb949f935df0053e8a39aeb1799` · `19d399a1e072eb31e32d2277787143c6` · `6d0e98f82ab46ad9bc890b42111e5fad` · `d3532337f40be951bc3bcc8a776d9ddc` · `c420cdf8f6c334b5010755b261b5a18c`. 사기 끔 `SIM_MOR_KNOBS='{"on":0}'` = 바로 앞 기준 다섯 그대로: `f8b2beb949f935df0053e8a39aeb1799` · `19d399a1e072eb31e32d2277787143c6` · `6d0e98f82ab46ad9bc890b42111e5fad` · `09fc548a6807a61fca5f3384985882fe` · `c420cdf8f6c334b5010755b261b5a18c`.
- **2026-12-09 D39 판 소금에서 의뢰 제목 글 뺌 (옛 기준 — 사기 끔 `{"on":0}` 다섯 줄과 같음)**: `Game.unitSaltSeed` 가 첫날 의뢰 제목 글을 세지 않게 됨(제목 틀만 다듬어도 소문·자질 주사위가 바뀌던 것을 끊음 — 새 판만, 옛 저장의 소금은 그대로). 같은 다섯 줄 순서. 켬(기본): `f8b2beb949f935df0053e8a39aeb1799` · `19d399a1e072eb31e32d2277787143c6` · `6d0e98f82ab46ad9bc890b42111e5fad` · `09fc548a6807a61fca5f3384985882fe` · `c420cdf8f6c334b5010755b261b5a18c`. 소문 끔: `475744380a912017af126ec995234ab9` · `dff9fd1663c04618fc366ff7fbb14513` · `53635c6519267dc1314167e906d80647` · `a92c8803257e3c48c2a041ff1def142c` · `36eb065d0d8b9c1fec36b0b50f86f47b` (소금을 안 쓰는 기본·속도·전투 줄은 그대로, 자질·스카우팅 줄만 바뀜).
- **2026-12-09 대장 소문·지부 (기본 켬 `CAP_RUMOR` p 0.75·pity 3) + 이웃 지역 지부 (지금 기준)**: 다섯 줄 = 기본 / `SIM_UNIT_KNOBS={"on":true}` / `SIM_PACE_KNOBS={"on":true}` / `SIM_RESOLVE=battle` / 스카우팅 묶음(`SIM_SCOUT_BOT=base` + 스카우트·자질·속도 켬). 켬(기본): `287c9dbbf06a34b3c31ec23f44438402` · `cd94396c79b364eaa36a4353b43fcc69` · `2179cf0b88d3a3567121574858345a23` · `731654bc9d94efbf97ad64525e6c26fe` · `a583c5d1b410e8a3375fe570fd748642`. 소문 끔 `SIM_CAPRUMOR_KNOBS='{"on":false}'` = 바로 앞 기준 그대로: `475744380a912017af126ec995234ab9` · `14cee56898b0b928e3e5bd1bd21dc90f` · `53635c6519267dc1314167e906d80647` · `a92c8803257e3c48c2a041ff1def142c` · `eb58fa3759705585333b146d32d59f7f`. 바뀐 까닭: 대장 영입이 과제 → 소문 → 지부 → 방문 흐름(봇이 소문 영지에 지부를 엶). 이웃 지역 지부 규칙 전 켬 기본 첫 줄은 `c4ae690f…`(시드 0·1 에서 용의 등뼈 전체가 막혀 본거지 대신 이웃 성광령 지부).
- **2026-12-05 중후반 레벨 속도 (paceRule 6, 새 기본 켬)**: `SIM_PACE_KNOBS='{"on":true}'` = `595e3e4f93dec0b423e19aa83e0392ab`, v2+켬 `6ddea51584f5b4d2f8bf7dfe360c0083`. 끔 `c2d43f76…`·옛 자질 `36ac147c…`·v2 `bb87af8d…`·rule 3 `0aa89a3f…`·rule 4 `44f8201d…`·rule 5 `a1afdbb7…`(`"rule":5`) 그대로. `LEVEL_TUNING.rankCurve.expMul` (L10–19 ×0.5, L20–34 ×0.4, L35+ ×1.4), `docs/plans/2026-12-05_rank_stall.md`.
- **2026-12-05 중후반 대장 단 올림(8명 과제·키트) + 영웅 무작위 등장 뒤 새 기준**: 끔 `c2d43f76…`(그림자·옛 판 재현 같음), 옛 자질 `36ac147c…`, v2 `bb87af8d…`, v2+켬 `bd457902…`, rule 3 `0aa89a3f…`, rule 4 `44f8201d…`, **새 규칙 켬(paceRule 5) `a1afdbb7…`**. 표 전체는 `docs/HANDOFF_2026-12-05.md` §1.2. 아래 값들은 낡음.
- **2026-12-05 영웅 개편 H1–H3 + 최종 결전 사천왕 F1·F2 (같은 스위치, 새 판 `paceRule` 4)**: 끔 `e0c58477…`·자질 켬 `dde2db71…` 그대로. **새 규칙 켬 `SIM_PACE_KNOBS='{"on":true}'` = `eef18cd1e740aa3ae5001075b2c56941`** (영웅 개편 + 사천왕, 새 기준). 12-05 이전 켬 판 재현: `SIM_PACE_KNOBS='{"on":true,"rule":3}'` = `5881352432e6d3f74604b419de77c30e`, 또는 켬 + `SIM_HERO_KNOBS="$(cat tools/sim/profiles/old_hero.json)"` = 같은 값(사천왕은 200일 안 굴림 판정에서 차이 없음). 관문: `node tools/sim/battle.js 100` 에 「four-group raid layout test」(토벌대 4부대 2×2 배치 겹침)가 붙었다.
- **2026-12-04 후반 개편 P1 (꺼 둔 스위치 `PACE_RULES`)**: 끔 md5 는 위 `e0c58477…` 그대로. 새 규칙 켬 `SIM_PACE_KNOBS='{"on":true}'` = `5881352432e6d3f74604b419de77c30e`(P2 시설까지, 새 판 `paceRule` 3). 시설 옛 값(`SIM_FACILITY_KNOBS="$(cat tools/sim/profiles/old_facility.json)"`) = `2247067ac19376f44b3819c542bb12a1`(성장 쪽 + 승급 심사·중반 덤 1.0·봉인 준비 대기·300일 뒷문). 성장 쪽만(P1, `old_rank.json` + `old_facility.json`) = `aad1711a1734fc9bae0797256b417d2e`. 옛 판 재현 = 켬 + `SIM_LEVEL_KNOBS=old_growth.json` + `SIM_RANK_KNOBS=old_rank.json` + `SIM_FACILITY_KNOBS=old_facility.json` + `SIM_PACE_BOT=0` → `e0c58477…`.
- **2026-12-05 패권 섬멸전(paceRule 5) 뒤**: 끔·자질·rule 3 그대로, rule 4 `SIM_PACE_KNOBS='{"on":true,"rule":4}'` = `29885835…`, **새 규칙 켬(paceRule 5) `24758acf…`**. 관문: `node tools/sim/endings.js` 에 `annihilation` 시나리오.
- **2026-12-05 유닛 개성화 v2 (`js/unit_rules.js` `UNIT_RULES.v` 2, 새 판 표시 `s.unitRule = 2`)**: 끔 `9b598612…`·rule 3·새 규칙 켬 `24758acf…` 그대로. `SIM_UNIT_KNOBS='{"on":true}'` 는 이제 v2 (범용 특성 60종 뒤 `ef8a1788…`, 대장 정리 뒤 끔 `c2d43f76…`) (옛 자질은 `{"on":true,"v":1}` = `e20edec3…` 그대로). v2 + 새 규칙 켬 `ecceb910…`. 시안 `plans/2026-12-05_unit_individuality.md`.
- **2026-12-05 지역 보스(`95b980d`) 뒤 새 기준**: 끔 `9b598612…`(그림자·옛 판 재현 같음), 자질 켬 `e20edec3…`, rule 3 켬 `f2f30476…`, 새 규칙 켬(paceRule 4) `29885835…`. 아래 값들은 낡음.
- **2026-12-05 나린 4단 상향(`1a42880`) 뒤 새 기준**: 끔 `c7fb6141…`, 자질 켬 `e0c9bdb1…`, rule 3 켬 `eb4c31d5…`, 새 규칙 켬(paceRule 4) `d359008f…`. 위 값들은 낡음. 전체 표는 `docs/HANDOFF_2026-12-05.md` §1.2.
- **2026-12-04 로어 A7 반영 — 대장 이야기 장 영지 옮김 (지금 기준)**: `SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum` = `e0c584775c2830842607ee74244d8928`(`SIM_SHADOW=1` 도 같음; 자질 켬 `SIM_UNIT_KNOBS='{"on":true}'` = `dde2db712ac8d474f22cfcc9ed1c51f3`). 바뀐 까닭: Antigravity A7 로어 점검을 총괄이 정본과 대조해 반영하면서 대장 이야기 장 24곳의 `province` 를 그 이야기용 에르덴 전용 영지로 옮김(`world_v2.md` §11 rehome 표 방향 — 카이 벌목지·엘프 유적·와이번 절벽, 오스윈·리라 겨울문 요새, 아스텔 마탑 폐허·심문 요새·고대 마력 샘 등). 이야기 의뢰가 뜨는 곳·단계가 바뀌어 난수 흐름이 달라짐. 글만 고친 것(원로회·스포일러 #6·#9·연표·성별·속삭임 소식 문장)은 md5 그대로였음. 아래 `d17b75c5` 는 바로 앞 기준.
- **2026-12-04 교단 대장 둘 더 — 교단 편 대장마다 apart 하나**: `SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum` = `d17b75c54b9e48c1cda3d16283efac56`(`SIM_SHADOW=1` 도 같음). 바뀐 까닭은 주인 12-04 「교단 대장을 늘리는걸로」: 새 교단 대장 둘 — 성전 기사단장 콘라트 `crusader`(3단 중반1)·성녀의 샘 파수대장 힐데가르트 `arbalest`(2단 후반), 둘 다 apart 엘프 하나. 정화의 불꽃·향로를 든 척후는 apart 엘프를 빼 apart 부족 연합 하나. 갈림 교단↔부족 성광 기사·정화의 불꽃·향로를 든 척후 ↔ 해방 검투사·초원의 칸·거인의 피, 교단↔엘프 성전 기사단장·대심문관·성녀의 샘 파수대장 ↔ 엘프 숲지기·달빛 샘의 무녀·세계수의 뿌리지기 (대장마다 맞수 3). 같은 커밋에서 봉인의 속삭임 부장은 맞수가 이미 합류했으면 영입 갈래가 없다(`Game.tbBranches`; 「속삭임 끊기」 중에 맞수가 합류하면 떠남) — 이 6판 200일에는 안 잡힌다. 옛 저장은 `fillNewCaptains` 가 빠진 키를 채움. plan §22.
- **2026-12-04 갈림길 3:3 새 대장 넷 (옛 기준)**: `SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum` = `75707f3cba69274d4c281f26d458a6fb`(`SIM_SHADOW=1` 도 같음). 바뀐 까닭은 주인 12-03 답 「양쪽 모두 3:3」: 새 대장 넷 — 교단 편 정화의 불꽃 레오폴트(3단 중반2)·향로를 든 척후 아그네스(2단 후반, 둘 다 apart 부족 연합 + 엘프), 엘프 편 달빛 샘의 무녀 이슈린(2단 중반2)·세계수의 뿌리지기 아르보렌(2단 후반). 옛 저장은 `fillNewCaptains` 가 빠진 키를 채움. plan §19.
- **2026-12-03 교회 편 대장 동시 영입 불가 (옛 기준)**: `SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum` = `2e94d4c2b9e4a82a155b55d0de7bcccd`(`SIM_SHADOW=1` 도 같음). 바뀐 까닭은 주인 12-03 답: 성광 기사 「부족 연합 평판 −5 이하」 → 부족 연합 편 대장(해방 검투사·초원의 칸·거인의 피)과 동시 영입 불가, 대심문관 「엘프 평판 0 이하」 → 엘프 편 대장(엘프 숲지기)과 동시 영입 불가 (새 조건 `apart(f)`, `Game.apartRivals` — 먼저 합류한 쪽만 남고 다른 쪽은 떠남).
- **2026-12-03 D14 반영: 퇴역 제독 과제 (옛 기준)**: `SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum` = `f8ad1ff1862445ed23631993da1a639a`(`SIM_SHADOW=1` 도 같음). 바뀐 까닭은 의도한 변경 하나: GPT-QA D14 제독 짝 팔 — 영입 과제 금화 12000→10000·도시 평판 50→40 (도시만으로는 md5 그대로, 금화가 바꿈). 같은 커밋의 해적왕 체력 ×1.7 확정은 주석만. 키트 판정 고정 후보 묶음은 `tools/sim/measure/pools/`(옛·새·셋째, `MD5SUMS`) — 다시 모을 수 없으니 이것을 쓴다.
- **2026-12-03 D13 반영: 마검사 과제·도박꾼 셈 시작점 (옛 기준)**: `SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum` = `fb6b55fb26a6a4d82d13075c209e2e44`(`SIM_SHADOW=1` 도 같음). 바뀐 까닭은 의도한 변경 둘이다. (1) GPT-QA D13 §B 전투 표: 마검사 마법 조사 7→6. (2) 도박꾼 과제(`gambles`·`bigGambles`)를 그 대장 과제가 공개된 뒤부터 셈(`Game.capStat`, 공개 때 `cs.gb` 기준점 — 옛 저장의 이미 열린 과제는 처음부터 센 값 그대로). 같은 커밋의 해적왕 자기 체력 ×1.7 은 굴림 md5 에 안 잡힌다. 표는 `docs/agents/tasks/D14-captain-d13-confirm-and-conversion.md`.
- **2026-12-03 D12 반영·도박꾼 기준 ★ (옛 기준)**: `SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum` = `165956d1ea13be095d1a79425a86f874`(`SIM_SHADOW=1` 도 같음). 바뀐 까닭은 의도한 변경 둘이다. (1) GPT-QA D12 §B 전투 표로 영입 과제 숫자 2개(마검사 마법 조사 8→7, 전쟁군주 대규모 결전 11→12). (2) 주인 12-03 답 10: 도박꾼 계열 과제(`gambles`·`hardStreak`·`bigGambles`)를 숨은 예상 단어·성공률 대신 출격 때 굳힌 길드 기준 ★(길드 등급 + 2, `mission.refStar`) 이상 의뢰 성공으로 셈 — 두 모드 같은 규칙이라 굴림도 바뀐다. 같은 커밋의 D12 키트(제독 압박 20%·칸 35%·밤의 여왕 체력 ×1.35·해결사 뒤따르는 일격 3명)는 굴림 md5 에 안 잡힌다. 표는 `docs/agents/tasks/D13-captain-d12-confirm-and-gamble-rule.md`.
- **2026-12-03 D11 반영: 과제 숫자 6명·마귀 사냥꾼 새 과제·대장 키트 7명·창설 난이도 표시 (옛 기준)**: `SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum` = `cade82569310d6a2b211b204825bf036`(`SIM_SHADOW=1` 도 같음). 바뀐 까닭은 의도한 균형 변경이다(GPT-QA D11 §B 전투 표로 영입 과제 6명 다시 맞춤, 마귀 사냥꾼 과제를 재앙 전 사냥으로 새로 씀 — 표는 `docs/agents/tasks/D12-captain-band-trials-and-recruit-pass3.md`).
- **2026-12-03 D10 반영: 과제 숫자 16명·대장 키트 9명·창설 난이도 표시**: `SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum` = `fc50893bb62bf5aac5f31dc811cb04fe`(`SIM_SHADOW=1` 도 같음). 바뀐 까닭은 의도한 균형 변경이다(GPT-QA D10 §C 전투 표로 영입 과제 문턱·기한 16명 다시 맞춤 — 표는 `docs/agents/tasks/D11-captain-trials-and-recruit-pass2.md`). 같은 커밋에서 `tools/sim/endings.js` 결착 두 시나리오가 발동 판 3개에 닿을 때까지 시드를 이어 붙인다(최대 16).
- **2026-12-03 D9 반영: 과제 숫자 17명·대장 키트 11명 (옛 기준)**: `SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum` = `14197e09222b4b03cd5af39fe5e529f5`(`SIM_SHADOW=1` 도 같음). 바뀐 까닭은 의도한 균형 변경이다(GPT-QA D9 §C 자연 합류가 단 목표 밖인 대장 17명의 과제 문턱·기한을 고침 — 표는 `docs/agents/tasks/D10-captain-retune-check.md`; 키트 변경은 굴림 md5 에 안 잡힘).
- **2026-12-03 대장 영입 과제 개편: 공개 후 기한(window)·운 조건 제거 (주인 12-03) (옛 기준)**: `SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum` = `cb0a5641f2885c6da88f907d236dd0c1`(`SIM_SHADOW=1` 도 같음, plain 두 번·`SIM_SHADOW=1` 한 번). 바뀐 까닭은 의도한 규칙 변경이다(주인 12-03 「대장은 4단계로 …」·「백중 연승같은 운에 기대는 조건을 까다롭게 만들거나 하는건 피하는게 맞아보여. 조건 충족 일수도 개방 후부터 세는 것에도 찬성」, `docs/plans/2026-12-03_captain_bands_and_recruit_merit.md` v2.4): `CAPTAIN_CHALLENGES` 24개를 v2 표로 바꿈(항목마다 `tier` 1–4, 엔진은 아직 읽지 않음) — 연승(`hardStreak`)·열세 승(`bigGambles`) 조건 삭제, 백중 이하 누적 승(`gambles`)은 도박꾼 대장 셋에만 2–3, 절대 기한 `dayMax` 를 모두 새 조건 `{ t: 'window', d: N }`(그 대장의 과제가 공개된 날 `s.captains[key].open` 부터 N일; 옛 저장은 첫 판정일이 공개일, 봉인의 속삭임 부장에서 과제로 돌아오면 다시 적음)으로. 과제가 바뀌어 봇의 대장 합류가 달라지므로 굴림 md5 가 바뀐다. `dayMax`·`s.track` 의 streak·hardStreak·bigGambles 는 저장 호환으로 엔진에 남김. `node tools/sim/battle.js 100` 불일치 0·진형 겹침 시험 통과, `node tools/sim/shadow.js 6 200 --check` 0(952전).
- **2026-12-03 D6 시범: 전쟁군주·해방 검투사 키트 뒤 (옛 기준, D8 하한 시범 뒤에도 같음)**: `SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum` = `91b30eb831fff5714a6d75e1b42a83df`(`SIM_SHADOW=1` 도 같음). 바뀐 까닭은 의도한 균형 변경이다(GPT-QA 「D6-company5-outliers」 띠 밖 대장 후보 가운데 위험이 가장 낮은 둘을 시범으로 굳힘, `docs/plans/2026-12-02_company5_captain_lieutenant.md` §0 「D6 반영」): 전쟁군주 전쟁 도끼 ×1.25 → ×1.36, 돌격 나팔 공격 +30%·11초 → +34%·10초, 군세 통솔 시작 10초 용병단 공격 +15% → +18%, 정복자의 함성 공포 1.3 → 1.25초·패주 +12 → +10%; 해방 검투사 사슬 휘두르기 ×1.05 → ×1.18, 족쇄 부수기 ×1.7·8초 → ×1.92·7.5초, 쇠사슬을 끊은 자 기절에서 풀린 아군 3초 +30% → 3.2초 +35%, 쇠사슬의 해방 범위 20 ×2.0 → 범위 22 ×2.05. 굴림에 닿는 것은 전쟁군주 lead.p `opening` 용병단 공격(§6 `passiveRoll` 이 용병단 전투력에 더한다) — 그래서 굴림 md5 가 바뀐다. 다른 대장·D5 시범 키트 3명·예상 보정(`fire`·BM_CAL_*)·`LATE_PAY` 는 그대로. `node tools/sim/battle.js 100` 불일치 0·진형 겹침 시험 통과, `node tools/sim/shadow.js 6 200 --check` 0(802전). D8 하한 시범(2026-12-03, 전쟁군주·퇴역 제독·서리 영주·마귀 사냥꾼·마검사·대심문관 — GPT-QA 「D8-captain-recruit-merit-data」 축 점 가운데 팀 지수 하한 0.90 을 넘고 새 갭 문(+30%p 쉬움·보통, +35%p 어려움)과 백중 켬 승률을 지키는 가장 작은 점, `docs/plans/2026-12-03_captain_bands_and_recruit_merit.md` §10): 전쟁군주 전쟁 도끼 ×1.36 → ×1.65, 서리 영주 서리 도끼 ×1.4 → ×1.7, 마귀 사냥꾼 은탄 ×1.6 → ×1.8, 마검사 마력검 ×1.2 → ×1.5, 대심문관 정화 치유 ×1.4 → ×1.6, 퇴역 제독 D7 재시험 안 전부(석궁 사격 ×1.45 → ×1.75, 함포 지원 ×1.6·10초 → ×1.85·9초, 함포 엄호 포탄 ×0.8 → ×0.9, 함대 일제 포격 범위 28 ×1.6 기절 0.4초 → 범위 26 ×1.3 기절 0.3초·압박 아군 50% → 35%) 뒤에도 같은 값(plain·`SIM_SHADOW=1` 각각 두 번 — 굴림은 기술 수·궁극기 수(계열 `cat` 만)·lead.p `every` 의 크기(있음만 +0.1)를 안 쓴다; 예상 `fire` 는 그대로). `node tools/sim/battle.js 100` 불일치 0·진형 겹침 시험 통과, `node tools/sim/shadow.js 6 200 --check` 0(802전).
- **2026-12-02 5인 용병대 P3 뒤 (옛 기준)**: `SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum` = `d2e71c96153325183150e908f9f16870`(`SIM_SHADOW=1` 도 같음, plain·`SIM_SHADOW=1` 각각 두 번 돌려 같음). 바뀐 까닭은 의도한 균형 변경이다(주인 12-02 「전투에 한번만 발동되는 강력한 액티브 스킬(조건 충족시 발동)」, `docs/plans/2026-12-02_company5_captain_lieutenant.md` P3): 굴림 판정이 대장 궁극기의 굴림 대응(§6 `ultRoll` — 피해·제압·강화 계열 용병단 전투력 +4~5%, 보호 계열 부상 ×0.85·사망 ×0.75, 부활 계열 사망 ×0.5, 강화 계열 대성공 ×1.1, Lv20 각성은 그 몫 ×1.25)을 쓴다 — 대장은 첫날부터 있어 판이 일찍 갈린다. 전투 모드 쪽은 엔진 `VER` 5(대장 궁극기·이름 있는 적 대장 궁극기). `node tools/sim/battle.js 100` 불일치 0, `node tools/sim/shadow.js 6 200 --check` 0. P3 검토 반영(봉인의 속삭임 부장 대장 키트·적에만 ×0.9·우두머리 갈래·조건 글·굴림 보고서 줄, 12-02) 뒤에도 같은 값(plain·`SIM_SHADOW=1` 각각 두 번 돌려 같음 — 굴림은 엔진을 안 쓴다). D3·D4 반영(궁극기 D4 묶음 9명을 `CAPTAIN_ULT` 에 굳힘·끝맺음 컷인 띠·`LATE_PAY` 전투 모드 금화 ×0.95, 12-02) 뒤에도 같은 값(plain·`SIM_SHADOW=1` — 굴림은 궁극기 수(계열 `cat` 만 씀)·`LATE_PAY`(battleOnly) 를 안 쓴다). D5 반영(예상 후보 2 — BM_CAL_*·BM_TIME_*·궁극기 `fire`, 기본 키트 시범 야전 의무관·순례 기사·음유 검객, 12-03) 뒤에도 같은 값(plain·`SIM_SHADOW=1` 각각 두 번 — 굴림은 예상 보정·`fire`·기술 수를 안 쓰고, 굴림에 닿는 음유 검객 행군가 공격 +17% 는 이 6판 200일의 굴림 판정에 들지 않았다).
- **2026-12-02 5인 용병대 P2 뒤 (옛 기준)**: `SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum` = `049217fadd73fa0caa01f35877cd7131`(`SIM_SHADOW=1` 도 같음, 두 번 돌려 같음). 바뀐 까닭은 의도한 균형 변경이다(주인 12-02 「전직시 패시브 스킬 부여」, `docs/plans/2026-12-02_company5_captain_lieutenant.md` P2): 굴림 판정이 전투 패시브의 굴림 대응(§6 `passiveRoll` — 대장 lead.p 는 첫날부터 있어 판이 일찍 갈린다)으로 용병단 전투력·부상·사망 배율을 바꾸고, 정예 부관의 특성 의뢰 효과가 조금 강해졌다. 전투 모드 쪽은 엔진 `VER` 4(전투 패시브 — 대원·부관·대장·외부 용병단). `node tools/sim/battle.js 100` 불일치 0, `node tools/sim/shadow.js 6 200 --check` 0. 검토 반영(지휘 승계·대신 맞기 반경·늑대·노림 순서·화면) 뒤에도 같은 값(plain·`SIM_SHADOW=1` 각각, 두 번 돌려 같음 — 굴림은 엔진을 안 쓴다).
- **2026-12-02 5인 용병대 P1 뒤 (옛 기준)**: `SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum` = `b57134ce0c8b529beaa2798a03b7d574`(`SIM_SHADOW=1` 도 같음, 두 번 돌려 같음; 검토 반영 전 시안 값 `c6cf686e…` 는 쓰지 않는다 — 시작 인원 대장 + 3, 정예 부관 기본기 위쪽 상한이 그 뒤에 들어갔다). 바뀐 까닭은 의도한 균형 변경이다(주인 「추천대로」, `docs/plans/2026-12-02_company5_captain_lieutenant.md` P1): 용병단이 대장 1 + 부관 1 + 대원 3 이 되어 봇이 5명까지 뽑고 부관 칸을 채우며(굴림 판정의 부관 키트 전투력 ×1.25), 의뢰 권장 인원이 1명씩 늘고(결전 slots×4+1, 최종 14), 외부 용병단이 4~5명이 되었고, 시작 용병단이 대장 + 대원 3(옛 + 2)이 되었다. 전투 모드 쪽은 적 무리·지원 부대 4~5명, 5칸 진형, 대장 기본기 상향, 엔진 `VER` 3. `node tools/sim/battle.js 100` 불일치 0 (끝에 진형 겹침 시험 줄이 붙는다).
- **2026-12-02 옛 대륙 정리 뒤 (옛 기준)**: `SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum` = `f37fc4282f27a0d2c46e721e2dfc2970`(`SIM_SHADOW=1` 도 같음). 옛 대륙(세계 1, 13 지방)을 없애 봇이 늘 에르덴으로 돈다 — `SIM_WORLD=2` 는 더는 필요 없다(받기는 한다, 다른 값은 오류). 값은 없애기 전의 `SIM_WORLD=2` 값과 같다(에르덴 동작 그대로 증명). 세계 1 기준값(11-30 `6fa26900…`, 12-02 레벨 속도 뒤 `43c3781b…`)은 이제 쓰지 않는다. `node tools/sim/battle.js 100` 도 이제 에르덴 의뢰로 돈다(mismatch 0 은 그대로 기준).
- **2026-11-30 C35 뒤 (세계 1, 옛 기준)**: `6fa269009ece3d7f6ec7f663111945b4`(`SIM_SHADOW=1` 도 같음). Q35: 보스전 사망(전투 모드)·대장 성장·외부단 레벨·공작 발각·전리품·세력 연쇄·대장 합류·연출 시드를 귀환하는 날 세계 난수 대신 임무 시드(`missionRng`)로 굴린다. `missionRng` 를 `Math.random` 으로 돌리면 옛 값 f1b34f13… 이 그대로 나온다(규칙·확률 동일 증명). 다시 열기·전날 행동 시험 0 차이.
- **2026-11-30 Q33 뒤**: `f1b34f13dc121df3d3eecc79a2931467`(`SIM_SHADOW=1` 도 같음). Q33: 술자리·말다툼 사건과 세력 선전포고 순서가 `sort(() => Math.random() - 0.5)` 로 섞여 JS 엔진마다 난수 쓰는 횟수가 달랐다(같은 시드 Node·Chromium 이 15일에 갈림). `shuffle()`(늘 길이-1번)로 바꿔 난수 흐름이 바뀌었다. 봇 지표는 같은 경향(완료 553→583, 실패 28→26, 사망 0), shadow --check 0, battle.js 100 mismatch 0.
- **2026-11-27 밤**: `f1712f75dd50877f69a65caf254be083`(`SIM_SHADOW=1` 도 같음). GPT 의 C20: roll 외부단 손실 굴림을 임무 난수로 고정했다. Codex C22 교차 확인에서 상관은 없었다(r≈0). 금화 차이는 손실이 한 번 갈라진 뒤의 경로 차이다(쌍별 중앙값 0).
- **2026-11-27 저녁 (지금 기준)**: `11cadc0cceafa5e4262773fdadf780f9`(`SIM_SHADOW=1` 도 같음). 바뀐 까닭은 둘이다. (1) 의뢰주 멸망 정리: 시드 6 의 부족 연합 영웅 이야기가 멸망한 의뢰주 대신 `locals` 로 게시되어 보상이 달라진다(`b41eee9e`). (2) GPT 의 C14: roll 귀환 판정 난수를 출격 때 고정한다. 전투 엔진 변경(멈춤 해소)은 roll md5 에 영향이 없다.
- **2026-11-27 C13 뒤**: `21b6184246abf071a0f40918718244b6`(`SIM_SHADOW=1` 도 같음). 지크린데 영입 조건이 6→5회로 바뀌면서 실제로 합류하게 되어 편제가 달라졌다. 그 기준만 6으로 되돌리면 아래 값과 같다(Codex 확인).
- 2026-11-27 부터 `SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum` = `db19b56ed19e852d5bf78fecf3e729f8` 이다(`SIM_SHADOW=1` 도 같음). 바뀐 까닭은 재앙 토벌 뒤 남은 의뢰를 정리한 수정(Q8 P1)이다. 6판 중 3판이 토벌한 날부터 달라진다. 예전 값은 `ddfdfe7b437fbe9fcf25f166ba542fce` 였다.


## 역할 나눔: 데이터 확보는 QA (주인 2026-12-02)
「초안이나 개편안만 네가 작성하고 데이터 확보는 qa쪽으로 돌려 그게 효율적이잖아」 — 총괄(클라우드)은 초안·개편안·구현을 맡고, 측정·데이터 확보(봇·전투 시뮬 표, 밸런스 수치, 비교 실험)는 GPT 에 `D` 일감으로 돌린다(`GPT_QA_STANDING.md` DATA 절).
