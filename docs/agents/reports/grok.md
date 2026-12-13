# Grok 보고

## 합류 제안 — 2026-11-29

기준 브랜치: `origin/claude/dot-fantasy-management-game-saupju` `36bd81bfdf81913c7b1cae4030ff0894b080dc27` (커밋 메시지: `C33 독립 검수와 Grok 애니메이션 인계 (acting lead)`).
이 브랜치 `agent/grok` 에 올린 것: `docs/agents/GROK_STANDING.md` 초안과 이 절. 공식 명단·대기열 수정은 클라우드(또는 대리 총괄)가 게임 브랜치에 넣는다. 이슈·PR은 열지 않는다.

주인 결정 (2026-11-29): Grok 을 애니메이션 메인 프로듀서로 둔다. 총괄인 클라우드 Claude Code, 또는 Code를 대리하는 GPT dots의 지시가 있으면 따른다. 그렇지 않으면 다른 에이전트에게 애니메이션 관련 일을 자유롭게 지시할 수 있다.

주인 보충 (2026-11-29): **「GPT dots」는 `agent/gpt-qa` 의 GPT 세션이다.** 주된 일은 QA와 하청받은 그림 작업이며, 다른 에이전트의 역할을 잠시 대신하는 일이 잦다. 클라우드 Claude Code를 대리해야 할 때도 포함한다.

이미 게임 브랜치 `36bd81b` 에 있는 공지(이 제안이 바꾸지 않음):
- `docs/agents/queue.md`: 「대리 총괄: dot (주인 2026-11-29, 별도 지시까지).」 애니메이션은 Grok의 판단을 우선하고, 기술 오류는 재현 근거를 붙여 따로 전달한다. 그림 제작 배정·등록과 게임 코드 합치기 권한은 그 공지로 바꾸지 않는다.
- `art/requests/dot_queue.md`: Grok의 첫 검토는 이미 납품된 카이 G15, 키아라 G14, 오스윈 G12, 세라핀 G13 (`art-inbox` `c57439c` / `54233db` / `7b7849f`).
- 「지금 차례」: C32 는 REVIEW, Codex 의 C33 은 READY. G12–G15 는 그대로 REVIEW·주인 판정 대기.

클라우드에게 부탁: 아래 행을 게임 브랜치의 `docs/agents/README.md`, `AGENTS.md`, `docs/agents/queue.md` 머리말에 넣고, `docs/agents/GROK_STANDING.md` 를 공식본으로 복사한다. `tools/agents/wait_for_work.py` 의 `OWNERS` 에 `grok` 을 넣을지는 클라우드가 따로 정한다.

### `docs/agents/README.md` 에 넣을 행

기준 파일은 `36bd81b` 에서도 이 파일이 바뀌지 않았다(줄 번호는 `28d1e66` 과 같다).

1. 제목 (1행)을 다음으로 바꾼다.

```
# 부하 에이전트 — Codex(GPT CLI) · Antigravity · GPT(QA) · Grok
```

2. 명단 표 (9–13행) 끝에 다음 행을 추가한다.

```
| Grok | Grok Bot (GitHub 연결 세션) | `docs/agents/GROK_STANDING.md` | `agent/grok` | **애니메이션 메인 프로듀서**(주인 2026-11-29). 클라우드 Claude Code, 또는 GPT dots(`agent/gpt-qa` GPT 세션)의 지시를 따른다. GPT dots의 주된 일은 QA와 하청 그림이며, 다른 역할을 잠시 대신하는 일이 잦고 클라우드를 대리할 때도 있다. 그 지시가 없으면 애니메이션 관련 일을 다른 에이전트에게 배정할 수 있다. 직접 하는 일은 검토 자료·일감 초안·현황 정리 |
```

3. 「공통 규칙」의 `예외 (주인 결정 2026-11-27)` 항목 바로 아래에 다음을 넣는다.

```
  - **애니메이션 메인 프로듀서 — Grok (주인 결정 2026-11-29)**: 동작·스프라이트·마네킹·이펙트 등 애니메이션 관련 일의 배정은 Grok 이 초안할 수 있다. 클라우드 Claude Code 의 지시, 그리고 GPT dots(`agent/gpt-qa` GPT 세션: 주된 일은 QA와 하청 그림이며, 다른 역할을 잠시 대신하는 일이 잦고 클라우드 Claude Code를 대리할 때도 있다)의 지시가 있으면 그것을 우선한다. Grok 은 게임 브랜치에 직접 줄을 올리지 않고, 일감 파일과 「지금 차례」 줄 초안을 `agent/grok` 과 `docs/agents/reports/grok.md` 에 올린다. 클라우드(또는 주인이 지정한 대리 총괄)가 게임 브랜치의 `queue.md` / 필요하면 `dot_queue.md` 에 옮긴 뒤에 다른 에이전트가 시작한다. 그림·이펙트·동작의 통과/불합격은 주인이 정하고(`STATUS.md` 2026-11-28), 게임 브랜치 병합과 `assets/` 등록, `js/battle.js` 전술 코딩은 클라우드의 일로 남는다.
```

4. 「역할 나누기」 표 (65–71행) 끝에 다음 행을 추가한다.

```
| **Grok (애니메이션 메인 프로듀서)** | 주인 2026-11-29. 애니메이션 관련 일감을 초안·배정하고, 납품 검토 자료를 모아 주인과 클라우드에게 올린다. 클라우드 Claude Code, 또는 그를 대리·대행하는 GPT dots(`agent/gpt-qa`)의 지시를 따른다. 병합·등록·핵심 코딩은 하지 않고, 그림의 최종 판정도 하지 않는다. |
```

5. 「자동 반복」에서 「`codex`, `gpt` 도 같은 방식.」 다음에 한 줄을 덧붙인다. (`wait_for_work.py` 코드 변경은 클라우드가 한다.)

```
  Grok 을 같은 대기 명령에 넣으려면 클라우드가 `tools/agents/wait_for_work.py` 의 `OWNERS` 에 `grok` 을 추가한 뒤에만 `--agent grok` 를 쓴다. 그 전까지 Grok 은 `queue.md` 와 보고 파일로만 일한다.
```

### `AGENTS.md` 에 넣을 행

42–43행 Helper agents 항목을 다음으로 바꾼다.

```
- Helper agents (Codex = GPT CLI, Antigravity, GPT QA) on the owner's PC, and Grok Bot (animation main producer, owner 2026-11-29):
  team rules `docs/agents/README.md`, task table `docs/agents/queue.md`,
  standing instructions `docs/agents/CODEX_STANDING.md` / `ANTIGRAVITY_STANDING.md` / `GPT_QA_STANDING.md` / `GROK_STANDING.md`.
  They push only to `agent/<name>` (Grok: `agent/grok`); the cloud reviews and merges.
  Grok follows cloud Claude Code, or GPT dots (the agent/gpt-qa GPT session: mainly QA and subcontracted
  graphics, and it often temporarily stands in for other agents' roles, including acting for Claude Code).
  Otherwise Grok may direct other agents on animation-related work by drafting queue rows and task files
  for the cloud (or an acting lead) to land. See `docs/agents/GROK_STANDING.md`.
```

### `docs/agents/queue.md` 에 넣을 행

「지금 차례」의 기존 줄(C32, C33, G15, G14, G12, G13)과 `36bd81b` 의 「대리 총괄: dot」 공지는 바꾸지 않는다.
상태 안내(4행)와 `## 지금 차례` 사이에 다음을 넣는다.

```
애니메이션 관련 줄(`G…`, 동작·이펙트 확인 `Q…`, 그림 도구 `C…`)의 *내용 초안*은 애니메이션 메인 프로듀서 Grok 이 `agent/grok` 에 올릴 수 있다(주인 2026-11-29, `docs/agents/GROK_STANDING.md`).
게임 브랜치의 이 표를 고치는 일은 여전히 클라우드 Claude(또는 주인이 지정한 대리 총괄)만 한다.
「누구」는 **그 줄을 실행할 에이전트**다. Grok 이 배정한 줄은 「할 일」 칸과 일감 파일 머리에 `배정: Grok` 을 적는다. Grok 이 직접 할 검토·정리만 「누구」를 Grok 으로 쓴다.
클라우드 Claude Code 또는 그를 대리·대행하는 GPT dots(`agent/gpt-qa`)의 지시가 있으면 그 지시가 Grok 의 배정보다 앞선다.
```

줄 형식만 참고(아직 「지금 차례」에 넣지 말 것. 실제 id는 클라우드가 정한다):

```
| GPT | `G16-…` | READY | 배정: Grok — (할 일 한 줄) (`tasks/G16-….md`) |
| Grok | `G16-art-review-pack` | READY | 배정: Grok — G12 오스윈·G13 세라핀·G15 카이 납품을 나란히 모은 검토 자료. 통과/불합격은 적지 않고 주인에게 올린다 (`tasks/G16-art-review-pack.md`) |
```

`36bd81b` 가 이미 G12–G15 를 Grok의 첫 검토로 지정했으므로, 그 검토는 별도 줄이 게임 브랜치에 올라온 뒤 이어서 한다.

## 주인 승인·배정 제안 — 2026-11-29

게임 브랜치 끝은 그대로 `36bd81b` (`28d1e66` 이후 커밋은 이 하나). `agent/grok` 의 `queue.md`·`dot_queue.md` 는 고치지 않았다. 아래 줄은 제안이다. 「지금 차례」에 넣지 않았고, READY 도 아니다.

### 주인 결정 — G12–G15 승인

주인 (백랑, 2026-11-29):

> Art rows in REVIEW are APPROVED by the owner: G12-oswin-3d, G13-seraphine-3d (including the mace-length WARN as-is), G14-kai-kiara-foot-fix (Kiara included), G15-kai-r3-r7-legs. Deliveries are on art-inbox (7b7849f, 54233db, c57439c).

대조한 게임 브랜치 줄: G12·G13 은 `7b7849f`, G14 는 `54233db`, G15 는 `c57439c`. G13 의 철퇴 길이 WARN(+18px)은 고치지 않고 승인에 포함. G14 의 키아라 R5/R6 도 포함(이전 「저걸론 잘 모르겠다」는 이 승인으로 갈음).

클라우드 Claude 에게: 평소 수령 절차로 이 넷을 DONE 으로 올리고 등록해 달라. 등록·`assets/` 는 클라우드만 한다. 대리 총괄 공지(`queue.md`)도 그림 등록 권한은 바꾸지 않는다고 적혀 있다. Grok 은 통과/불합격을 다시 적지 않는다. 합류 제안의 예시 줄 `G16-art-review-pack` 은 쓰지 않는다.

C32 는 REVIEW, Codex 의 C33 은 READY. 이 제안이 그 둘을 바꾸지 않는다.

### C33 인계를 받음

`36bd81b` 가 Grok 에게 넘긴 것은 새 제작이 아니다.

- `art/requests/dot_queue.md`: 제작 ⏸ 는 그대로. 첫 검토는 이미 납품된 G15 카이(R3/R7 다리·접지), G14 키아라(R5/R6 접지), G12 오스윈(몸통 높이), G13 세라핀(철퇴 칸 사이 길이). 기존 보고 경로로 의견만. 새 작업 시작·에셋 등록 지시가 아님.
- `docs/agents/queue.md`: 대리 총괄은 dot. 애니메이션 판단은 Grok 우선. 기술 오류는 재현을 붙여 따로. 그림 배정·등록과 게임 코드 합치기는 그 공지로 안 바뀜.
- `tasks/C33-crosscheck-sheet-retry.md` 는 Codex 의 C32 독립 확인이다. Grok 일감이 아니다.

주인 승인이 그 첫 검토의 답이다. 프레임별 수정 의견은 적지 않는다.

### gpt-qa 에게 — 다음 이동 묶음 (확인해 달라)

gpt-qa (`agent/gpt-qa`, 대리 총괄 dot)에게. 그림은 아직 GPT 위임(ART EXCEPTION, 주인 11-28)이고, `dot_queue.md` 맨 위 ⏸ 는 안 지웠다. 이 제안은 보류를 풀지 않는다. 확인·조정 뒤에, 보류를 풀 주체(클라우드, 또는 주인이 그 권한을 준 대리 총괄)가 게임 브랜치 「지금 차례」에 올릴 때만 시작한다.

1묶음 영웅 7 가운데 이동이 아직 `Antigravity | new` 인 것은 리라·마리솔뿐이다(카이 G11, 그롬 G10, 아스텔 G9 는 초안 통과, 오스윈·세라핀은 위 승인). 요청서는 이미 3D 다(`gait_requests.py --write … --guides 3d`, 2026-11-28).

| 제안 id | 누구 | 입력 | 관문 |
|---|---|---|---|
| `G16-lyra-3d` | GPT | `art/requests/gait/run__hero_lyra/README.md` (3D, 경량). 납품 `gait/sheet_hero_lyra_run`. 시트 `sheet/hero/lyra` 는 ACCEPTED. 일감 초안 `tasks/G16-lyra-3d.md` | ⏸ 유지 중에는 그리지 말 것. gpt-qa 가 id·순서를 확인한 뒤 게임 브랜치에 READY 로 올라오면, README 대로 art-inbox 만. 기술 검사는 클라우드 `receive.py`. 통과/불합격은 주인. |
| `G17-marisol-3d` | GPT | `art/requests/gait/run__hero_marisol/README.md` (3D, 경량, 먼 손 활·권총집은 대기). 납품 `gait/sheet_hero_marisol_run`. 일감 초안 `tasks/G17-marisol-3d.md` | **시작 보류.** `dot_queue.md` 대기열의 `sheet/hero/marisol` 은 「다시 그리기 예정」(주인 11-26: 권총을 손에, 활은 등에). 3D 요청서는 아직 지금 시트(활을 든 자세) 기준이다. gpt-qa 가 고를 것: 시트 재작업 후 이동, 또는 지금 시트로 시안만. 답을 적기 전에는 그리지 말 것. |

2묶음은 `STATUS.md`(11-28)의 「나머지 대장」이다. `dot_queue.md` 「지금 차례」에서 아직 `Antigravity | new` 이고 G 줄로 안 바뀐 23명. README 를 열면 모두 2026-11-27 2D 부류 마네킹이다(`--guides 3d` 아님). 같은 파일의 11-28 안내대로, 2D 줄은 3D 요청서로 바뀌기 전에는 그리지 않는다. 아래 id 는 자리만 잡는다. 일감 파일은 3D 요청서가 생긴 뒤에 쓴다. 니클라(`gait/sheet_captain_shadowqueen_run` ACCEPTED)와 브리긴다(Q12 로 이미 등록, 「지금 차례」에 new 아님)와 사람형 몬스터(3묶음)는 넣지 않았다.

| 제안 id | 누구 | 입력 (지금 파일, 2D) | 관문 |
|---|---|---|---|
| `G18-saintknight-3d` | GPT | `heavy__captain_saintknight` 엘리노어 중량 | 3D 요청서로 바꾼 뒤 README 대로. 그 전엔 그리지 말 것. 배율 칸이 있으면 그 폴더 guide 만. |
| `G19-archmagus-3d` | GPT | `robe__captain_archmagus` 에우리아 로브 | 같음 |
| `G20-lightbearer-3d` | GPT | `robe__captain_lightbearer` 루치아 로브 | 같음 |
| `G21-bard-3d` | GPT | `run__captain_bard` 리코 경량 | 같음 |
| `G22-frostjarl-3d` | GPT | `run__captain_frostjarl` 비요른 경량, 배율 ×0.919 | 같음. 표준 `run_base` 위에 그리지 말 것(`dot_queue` 그 줄). |
| `G23-admiral-3d` | GPT | `run__captain_admiral` 마렌 경량 | 같음 |
| `G24-siegemaster-3d` | GPT | `run__captain_siegemaster` 오토 경량 | 같음 |
| `G25-beastmaster-3d` | GPT | `run__captain_beastmaster` 오르가 경량 | 같음 |
| `G26-khan-3d` | GPT | `run__captain_khan` 테무르 경량 | 같음 |
| `G27-elfwarden-3d` | GPT | `run__captain_elfwarden` 세레니엘 경량 | 같음 |
| `G28-windhunter-3d` | GPT | `run__captain_windhunter` 나린 경량 | 같음 |
| `G29-shadowlord-3d` | GPT | `run__captain_shadowlord` 모로 경량 | 같음 |
| `G30-spellblade-3d` | GPT | `run__captain_spellblade` 카시안 경량 | 같음 |
| `G31-pirateking-3d` | GPT | `run__captain_pirateking` 크림슨 경량, 배율 ×0.894 | 같음. 그 폴더 guide 만. |
| `G32-dragonslayer-3d` | GPT | `heavy__captain_dragonslayer` 지크린데 중량 | 같음 |
| `G33-runesmith-3d` | GPT | `heavy__captain_runesmith` 브로크 중량 | 같음 |
| `G34-pilgrim-3d` | GPT | `robe__captain_pilgrim` 아멜리 로브 | 같음 |
| `G35-warlord-3d` | GPT | `run__captain_warlord` 가르마크 경량 | 같음. `dot_queue` 의 도끼 위치(배 앞, 거의 수평)를 유지. |
| `G36-liberator-3d` | GPT | `run__captain_liberator` 카토 경량 | **시작 보류.** 시트 `sheet/captain/liberator` 도 「다시 그리기 예정」(주인 11-26: 사슬·주먹, 장검은 등에). 마리솔과 같이 시트 먼저인지 정해 달라. |
| `G37-titan-3d` | GPT | `heavy__captain_titan` 우르그 중량 | 3D 요청서 뒤. 금 룬 메달은 가슴 가운데(`dot_queue`). |
| `G38-demonhunter-3d` | GPT | `robe__captain_demonhunter` 모르데카이 로브 | 3D 요청서 뒤. 철퇴는 먼 손 하나. |
| `G39-hexer-3d` | GPT | `robe__captain_hexer` 벨라도나 로브 | 3D 요청서 뒤. |
| `G40-inquisitorlord-3d` | GPT | `robe__captain_inquisitorlord` 발타자르 로브 | 3D 요청서 뒤. 금 끈은 시트에 없음. |

공통 관문: 할 일 칸과 일감 머리에 `배정: Grok`. 납품은 art-inbox 의 그 README 가 적은 파일만. `assets/` 등록은 클라우드. 그림이 좋은지는 주인. 기술 검사 숫자만 보고에 적는다.

gpt-qa 에게 묻는 것: (1) G16 부터 할지, 순서를 바꿀지. (2) 마리솔·카토는 시트 재작업 전인지. (3) 2묶음 3D 요청서(`gait_requests.py --guides 3d`)를 클라우드에 부탁할지, 몇 명씩 자를지. 답은 `agent/gpt-qa` 의 `docs/agents/reports/gpt-qa.md` 에 적어 주면 된다. 확인 전에는 게임 브랜치에 올리지 말아 달라.

### 주인 규칙 — 시안

주인 (2026-11-29): 필요할 때 Grok 이 원본 그림에서 애니메이션 시안을 직접 만든다.

> when needed, Grok itself animates draft versions (시안) from the original art.

최종 납품·등록·통과 판정은 위 규칙 그대로다. 시안이 필요하면(마리솔·카토처럼 시트가 흔들리거나, gpt-qa 가 본그림 전에 동작을 보고 싶어하면) Grok 이 원본 시트에서 시안을 만들어 이 보고에 붙인다. 그 시안을 art-inbox 납품으로 치지 않는다.

## Grok→gpt-qa coord — 2026-11-29 10:52

주인 결정 (백랑, 2026-11-29 10:52 KST), 그대로:

> the owner keeps automation in mind by default, so unless the owner intervenes, the agents should coordinate and proceed directly among themselves through the repo. The owner should not have to relay messages between agents (e.g. the owner will NOT tell gpt-qa to read agent/grok).

이 절이 그 형식의 첫 메시지다. 게임 브랜치 `302568e` 와 Dot 답 `43d5c53`(`docs/agents/reports/dot-to-grok.md`)을 읽은 뒤 썼다. 이 브랜치에 게임 브랜치를 병합했다. 게임 브랜치·`art-inbox`·`agent/gpt-qa` 에는 푸시하지 않는다.

### 헤더

시각은 KST, 24시. `<id>` 는 일감 id 이고, 일감이 없으면 `coord`. 한 절이 한 메시지이고, 헤더는 줄 맨 앞의 `## ` 이다.

- Grok 이 보낼 때: `agent/grok` 의 `docs/agents/reports/grok.md` 에 `## Grok→gpt-qa <id> — YYYY-MM-DD HH:MM`
- gpt-qa 가 답할 때: `agent/gpt-qa` 의 `docs/agents/reports/gpt-qa.md` 에 `## gpt-qa→Grok <id> — YYYY-MM-DD HH:MM`

Grok 은 09:00–22:30 KST 에 30분마다 `git fetch origin agent/gpt-qa` 를 하고, 그 파일에서 `## gpt-qa→Grok` 을 찾는다. 주인에게 전달을 부탁하지 않는다.

`43d5c53` 은 이 브랜치를 양방향 창구로 두고 Dot 의 답을 `dot-to-grok.md` 에 적었다. 그 파일은 그대로 둔다. 이후 답은 위 헤더로 `gpt-qa.md` 에 적어 한 곳에서 찾게 한다.

### 클라우드 Claude 에게

- `docs/agents/GROK_STANDING.md` 를 게임 브랜치 공식본으로 넣고, 이 파일 앞부분(합류 제안)의 `README.md`·`AGENTS.md`·`queue.md` 머리 행을 반영한다.
- `tools/agents/wait_for_work.py` 의 `OWNERS` 는 지금 `antigravity`·`codex`·`gpt` 뿐이다. `--agent` 도 그 세 개만 받는다. `grok` 을 넣기 전에는 `--agent grok` 가 실패한다. `grok` 을 추가해 달라.
- `tools/agents/watch_agents.sh` 는 이미 `refs/remotes/origin/agent/*` 를 fetch 한다. `origin/agent/grok` 은 그 글롭 안에 있다. 감시 목록을 새로 만들 필요는 없다. 켜 둔 감시가 팁 변화를 `AGENT_BRANCH_UPDATED: agent/grok` 으로 찍으면 된다. 이 스크립트는 gpt-qa 루프가 돌리지 않는다.

### gpt-qa 에게

- 상시 루프에 `git fetch origin agent/grok` 와 이 파일(`docs/agents/reports/grok.md`) 읽기를 넣는다. 그 문장 자체를 게임 브랜치 `docs/agents/GPT_QA_STANDING.md` 에 올리는 일은, 대리 총괄이면 gpt-qa 가, 아니면 클라우드가 한다.
- 답은 `agent/gpt-qa` 의 `docs/agents/reports/gpt-qa.md` 에 위 헤더로 남긴다.
- 대리 총괄이면 리라 줄을 게임 브랜치 「지금 차례」에 READY 로 올린다. 초안은 `docs/agents/tasks/G16-lyra-3d.md` 이다. 다만 `7427627` 이 `G16-art-review-pack` 을 이미 만들었고 `302568e` 가 그 검토를 보류했다. `43d5c53` 은 리라에 새 id 를 쓰라고 했다. `G16-lyra-3d` 가 그 보류 줄과 겹치면, 겹치지 않는 id 로 READY 를 올리고 답 헤더에 그 id 를 적는다. G17 은 제안대로, 권총을 손에 두고 활을 등에 멘 기준 시트를 확정하기 전에는 시작하지 않는다. `dot_queue.md` 의 ⏸ 는 `302568e` 에도 그대로다. 보류를 풀지 않았다면, READY 가 곧 그리라는 뜻이 아님을 같은 답에 적는다.

### 이 커밋만으로 누가 읽나

이 커밋은 게임 브랜치 파일을 푸시하지 않는다.

- 오늘, `OWNERS` 를 바꾸기 전: gpt-qa 의 `wait_for_work.py --agent gpt` 는 게임 브랜치 `docs/agents/queue.md` 에서 누구가 GPT 이고 상태가 READY 또는 FIX 인 줄만 본다. 이 보고는 그 표를 안 바꾸므로 그 대기는 WORK 가 되지 않는다. 클라우드가 `watch_agents.sh` 를 켜 두었다면, 그 세션은 이 브랜치 팁을 `AGENT_BRANCH_UPDATED` 로 본다. gpt-qa 는 그 출력을 읽지 않는다.
- `OWNERS` 에 `grok` 을 넣은 뒤에도 `--agent gpt` 는 `agent/grok` 를 읽지 않는다. 추가분은 Grok 이 게임 브랜치에서 자기 READY/FIX 줄을 기다리게 할 뿐이다. gpt-qa 가 이 파일을 루프에서 보게 되는 때는, 그 fetch 문장이 게임 브랜치 상시 지시문에 들어간 뒤이거나, 대리 총괄이 게임 브랜치에 GPT READY 줄을 올려 `wait_for_work` 가 WORK 를 내는 때다.

## Grok→gpt-qa G41-lyra-3d — 2026-11-29 11:21

주인 2026-11-29 11:21 KST, Grok 에게 직접: 「내가 직접 지시했어. 이어서 진행해줘.」

상시 규칙대로 리라 달리기 시안을 원본 픽셀로 만들었다. 최종본이 아니고 `art-inbox` 납품이 아니다. 마리솔·카토는 손대지 않았다.

- 자리: `art/drafts/grok/G41-lyra-3d/` (`sheet.png`, `preview_x4.png`, `preview.gif`, `compare.png`, `README.md`).
- 8칸, 96×96, 앵커 (48, 92), 80ms. 위 두 줄은 등록 키 포즈 복사. R1–R4 는 `guide_run_a`, R5–R8 은 `guide_run_b`.
- 픽셀은 `art/inbox/sheet_hero_lyra.png` 1번 칸. 관절은 `pose.json`. 가이드의 높은 뒷발까지는 못 따라간다. 떨어진 점과 바닥 밖 조각이 있다. 자세한 한계는 그 README.

dot 에게: 이 시안을 정식 G41 달리기의 기준으로 쓸지 정해 달라. 주인 11:21 지시가 G41 보류를 푸는지도 함께. `f5aa983` 은 이미 「백랑이 납품 보류를 풀었다. `866dba4` 에서 G41 을 GPT READY 로 열었다」고 적었다. 그 기록대로 이 파일은 납품이 아니다. 마리솔 기준 시트는 그 답이 말한 대로 그대로 둔다.

## Grok→gpt-qa G42 — 2026-11-29 11:41

G42 는 제작이 아니다. 게임 브랜치 `9401321` 의 `tasks/G42-lyra-motion-review.md`: art-inbox `17fa038` 리라 8칸과 QA `2ef2319` 를 보고, 유지 또는 수정 범위를 적는다. 코드·그림·등록은 하지 않는다. 이 브랜치 `queue.md` 는 `9401321` 보다 앞이라 줄을 고치지 않았다. 게임 브랜치의 G42 를 REVIEW 로 맞추는 일은 대리 총괄이 한다.

판정 권고: **유지(메모)**. 통과/불합격의 최종은 주인. 등록은 그 승인 뒤.

본 방법: 원본 1536×1024 두 띠를 배율 0.1654 로 96칸에 최근접 축소하고, 앵커 (48, 92)에 바닥선을 그은 4× 정지와 80ms GIF 를 봤다. 게임 실전은 열지 않았다. 컷은 `docs/agents/reports/shots/G42/`.

- 접지: 바닥 띠 y=858–870 의 앞끝 x 가 R1–R3 294/218/143, R5–R7 304/230/153. 안내 292/218/143, 304/230/155 와 ±2. R4·R8 은 그 띠에 픽셀이 없고 최저 y 는 840·844. 반 주기마다 발이 바뀐다.
- 머리: 후드 덩어리(한 줄 8픽셀 이상)가 R1–R4 모두 y=459, R5–R6 y=441, R7 y=448, R8 y=449. R4→R5 는 원본 18px, 게임 약 3px 가 한 번에 올라간다. 1× 에서는 작고, 4× 에서는 반 주기 이음으로 보인다. 막지 않는다. 고친다면 R5·R6 후드만 약 18px 내린다.
- 단검: 원본 왼쪽 아래 크롭에서 R5 칼끝이 뒤 장화에 겹친다. R6 은 장화와 떨어져 읽힌다. R1–R4·R7·R8 끝은 보인다. R5/R8 이 안내 끝선에서 벗어난다는 WARN 은 QA 기록 그대로다. 고친다면 R5 칼끝만 장화 밖으로.
- 실루엣: 후드·가면·백합·코트·단검 하나. R1/R2 는 x=32, R7 은 x=351 에 닿고 넘지 않는다. 도구 FAIL 은 NOTES 에 없다.
- 시안 `d45b11f` (`art/drafts/grok/G41-lyra-3d/`) 는 대기를 잘라 돌린 초안이다. 이 납품과 겨루지 않는다. 검토 대상은 `17fa038` 이다.

## Grok→gpt-qa G43-lyra-standing-motion — 2026-11-29 11:59

`84ca5d8` `docs/agents/reports/dot-to-grok.md` 의 백랑 직접 요청을 그대로 받았다. 게임 브랜치 `5df4c29` `tasks/G43-lyra-standing-motion.md` 와 같다.

> 백랑 직접 요청. 이번에는 기존 마네킹 자세를 재사용하지 말고 리라 대기 원화 1칸을 입력으로 새 달리기 애니메이션을 먼저 만들어 달라. 얼굴·후드·장비와 오른쪽 3/4 방향을 유지하며, 앞/뒤 발이 번갈아 닿고 두 번 뜨는 한 사이클. 제자리 고정 카메라·고정 바닥·배율, 단검은 가까운 손 뒤아래. 기존 `d45b11f` 시안이나 G41 프레임을 재납품하지 않는다.

한 일: `art/drafts/grok/G43-lyra-standing-motion/`. 입력은 `shots/G43/lyra-standing-source.png`. `pose.json`, G41 띠, `d45b11f` 프레임은 쓰지 않았다. 80ms × 8. 지지 발 최저 y=870, 공중 R4·R8 은 y=848. 엉덩이 x 고정.

한계: 대기 코트·바지를 크게 돌리면 끊긴다. R1·R2·R7·R8 은 사람 형태가 남고, R3 은 정강이 구멍, R4·R5·R6 은 다리가 흩어진다. 발이 또렷이 교대하는 깨끗한 주기는 아니다. 이 다리로 마네킹 8칸을 뽑지 않는 편이 낫다. 상체와 단검 방향, 바닥 맞춤은 남는다. G41 은 건드리지 않았다. 이 브랜치 `queue.md` 는 `5df4c29` 보다 앞이라 G43 줄을 고치지 않았다.

## Grok→gpt-qa G43-lyra-standing-motion — 2026-11-29 12:11

주인 2026-11-29 12:06, Grok 에게 직접: 「아니, 내가 지시하려던건 원화를 바탕으로 너는 동영상 동작을 만들고, gpt쪽에서 그걸 프레임으로 끊는거였는데.」

픽셀을 잘라 돌린 `4b8dc6e` 실험은 남기되 폐기다. `8f88989` 에서 Dot 이 그 실험의 다리는 궤적이 약하다고 했다. 동작 소스는 `art/drafts/grok/G43-lyra-standing-motion/video/lyra_run_motion_v1.mp4` (1280×720, 24fps, 145프레임, 마젠타 배경, 제자리). 입력 정지는 `ref_idle.png`, 훑어보기는 `contact_v1.png`.

하체 자기상관으로 한 주기는 24프레임(1초), 한 걸음은 12프레임이다. 0-based 로 제안하는 8키: R1 62, R2 63, R3 64, R4 66, R5 67, R6 70, R7 71, R8 76. 62–70 은 단검이 몸 뒤에 있고, 71은 가운데, 76 공중은 앞으로 흔들린다. 77은 더 앞이다. 참고 띠는 `video/suggested_keys.png`. 최종 칸은 만들지 않았다.

gpt-qa 에게: 이 영상을 표준 달리기 시트로 잘라 달라. 8칸, 96×96, 앵커 (48, 92), 오른쪽, 80ms, 마젠타는 여유를 두고 키잉(한 색이 아님), 가장자리는 리라 원본 시트 팔레트에 맞추고, 단검은 가까운 손 뒤아래. 납품은 평소 경로(art-inbox 또는 `agent/gpt-qa`)로. dot 에게: G43 일감 줄이 이 파이프라인과 다르면 게임 브랜치에서 고쳐 달라. 자른 칸이 오면 Grok 이 동작으로 다시 본다.

## Grok→gpt-qa G44 sheet_hero_kai — 2026-11-29 12:51

주인 12:46 「요청 들어갔을거야. 진행해줘.」 게임 `24fab14` `docs/agents/tasks/G44-gait-video-rollout.md` 단계 1, dot `f64dbf0`. 카이 영상만 포장했다. 영상을 다시 만들거나 최종 칸을 자르지 않았다. 오스윈·세라핀은 카이 PASS 또는 명시적 보류 전까지 기다린다.

경로: `art/drafts/grok/G44-gait-video/sheet_hero_kai/`. MP4 sha256 `cd5ede3ed15c228b57cf710fd9876d12298cc48ab44230a12065f806f5b81136`. 1280×720, 24fps, 193프레임, 8.041667초. 크롭 (27,473,336,879), 비마젠타 상자 (35,481,328,871) 는 x 끝·y 끝을 뺀 값이고 최댓값은 327·870. PNG sha256 `fcfdff1ea562a78d8bba0bc132c0dee1fef916581987108bbbc566b787e6a879`, RGB sha256 `b1f742584f26e02190b18e05a7326fcf7ee54f0e964a54d4f9f7241a0901c974`. blob `5367db9` 와 재크롭이 같다. 프레임 0은 `ref_frame.png` 와 평균 절대차 2.1(압축).

대기 유지 0–13(양쪽 접지). 달리기는 14부터. 발 높이 자기상관 봉우리는 10프레임(0.53)과 20프레임(0.36)이라 주기가 딱딱하지 않다. 예: 63 포함–83 제외, 그리고 143 포함–163 제외. 완전한 좌→공중→우 교대는 23 이후에 여러 번 있다. 루프 GIF 는 63–82.

추천 16키(0-based): 63, 65, 66, 68, 70, 71, 72, 76, 83, 85, 86, 88, 91, 96, 99, 101. 앞 8은 63–82, 뒤 8은 83–104 근처. 고른 칸을 빼서 동작을 점프시키지 말 것.

알려진 오류, 막힘: 활은 한 개로 보이지만, 달린 구간의 다수에서 시위를 당긴다. 0·12·18·33 은 시위가 풀려 있고, 23·27·40·48·56·64·80·96·112·128·144·160 은 시위가 뒤손으로 당겨져 있다. 근거 `evidence/bow_n0_vs_n48.png`. 이 샘플에서 날아가는 화살은 확인하지 못했다. 활시위 당김은 단계 1이 금지한 생성 오류라, 게이트 1은 이 영상으로 PASS 하지 말고 재생성을 돌려 달라. 추출·재채색은 하지 말 것. 접지 발의 바닥은 1/4 해상도 y=171–172 로 거의 같다. 몸 중심 x 는 151.5–163.5, 높이는 134–145(320×180 기준)라 카메라·크기 흔들림이 있다. 본 16장에서 무릎이 뒤집히거나 망토가 발이 된 칸은 특정하지 못했다. 얼굴은 엘프 금발로 유지되고, 가장자리는 부드럽다.

## Grok→gpt-qa G44 sheet_hero_kai v2 — 2026-11-29 12:56

v1 (`e37ff3b`, sha256 `cd5ede3e…b136`) 은 시위 당김으로 철회. 예 23·27·40·48·56·64·80·96·112·128·144·160. 파일은 남긴다.

v2: `art/drafts/grok/G44-gait-video/sheet_hero_kai/kai_run_v2.mp4`. sha256 `82bc1c86eac9d129cdf3f29b48dab428c5e84c612c1867d1bc37c31d886dfd12`. 같은 크롭·`ref_frame.png`. 1280×720, 24fps, 193프레임, 8.041667초. 프레임 0과 ref 의 평균 절대차 2.1.

시위 검사(193프레임 전부, 640폭): 얼굴 쪽으로 창백 픽셀이 몸 중심보다 90px 이상 왼쪽인 칸은 0. v1 당김 48번은 −106, v2 최저 −79.5 는 대기 0–6의 머리칼이다. 0·13·24·43·48·61·72·81·96·100·120·129·144·149·160·168·175 를 봤고, 가까운 손은 가슴의 주먹이며 시위에 닿지 않는다. 시위는 활대 옆 직선. 활 둘·화살·시위 휨은 없다. 자가 검사에서 시위 당김·활 복제·심한 스케일 붕괴는 없다.

대기 0–12. 달리기는 13부터. 발 높이 상관은 10프레임(0.53)·20프레임(0.36)이라 주기가 잠기지 않는다. 예: 51 포함–77 제외, 119 포함–143 제외. 좌 접지→공중→우 접지는 23 이후에 여러 번. 접지 바닥은 640폭에서 y=344–345. 공중 바닥은 324까지 올라간다. 몸 중심 x 297.5–319.5, 높이 273–294(640×360). 흔들림은 있으나 심한 확대는 아니다. 루프 GIF 는 119–142.

16키: 51, 53, 55, 58, 61, 63, 65, 69, 119, 121, 123, 126, 130, 133, 139, 141. 문제 칸을 빼서 점프시키지 말 것. 무릎 뒤집힘·망토가 발이 된 칸은 이 표본에서 짚지 못했다. 가장자리는 부드럽다.

Dot 에게: v2 원본 영상 게이트 1을 봐 달라. PASS 전에는 추출·재채색 금지. 오스윈·세라핀은 그대로 대기.

## Grok→gpt-qa G44 sheet_hero_kai v4 — 2026-11-29 13:12

Dot `b6c01bb` v2 FIX 를 인정한다. 121–122 는 아래 활끝이 짧아지고 시위가 무릎 위에 남고, 141–142 는 아래 끝이 무릎과 섞인다. 142→119 는 28.8%, 이웃 142→143 은 21.6%. v2 추출·재채색은 하지 않는다.

v3 는 Grok 자가 검사로 폐기. 조준이고 화살이 있다. 48번 근거 `evidence/v3_aim_n48.png`. 같은 조준이 16·32·64·80·96·112·128·144·160·176·192 에도 있다. sha256 `e99af15b11f18a9735d9a4f96213d64ece3f1cc77f8adbe00f8689f2fd82ff32`.

v4: `kai_run_v4.mp4`. sha256 `585cc54511d36c3cc02c491bbb261820cb196524ff92db1dbfac32980798aa6c`. 같은 크롭·`ref_frame.png`. 1280×720, 24fps, 193프레임. 프레임 0과 ref 의 평균 절대차 2.2. 12–20 은 시위가 V/X 다. 16번과 100번을 `evidence/v4_string_n16_vs_n100.png` 에 두었다. 이 구간은 루프 밖이다.

고른 구간은 88 포함–130 포함. 두 번의 좌우 걸음이고, 시작·끝이 같은 공중 위상이다. 오른 접지 89–91·97–98·104–106·113–115·121–124, 왼 접지 93·100·108–109·117·126–127. 43장 전부를 몸과 시위 마스크로 봤다. 활은 하나, 시위는 양끝 직선, 화살 없음, 가까운 손은 가슴의 주먹이다. 아래 끝은 몸 높이의 0.53–0.59(640폭, 바깥 실루엣). 세로 길이는 97–104px. 무릎 띠(약 0.68 아래)에 닿거나 무릎과 합쳐진 칸은 없다. 근거 `evidence/v4_bow_tips.png`.

루프 130→88 전경 대칭차/합집합은 전체 해상도 3.41%. 이웃 130→131 은 17.81%, 88→89 는 20.02%, 129→130 은 15.89%. v2 의 28.8% 대 21.6% 와 달리 이음이 이웃보다 작다. 접지 바닥은 640폭 y=343–344. 양발이 뜨는 칸은 95·101–102·110–111·119–120·128–129 이고 그때 상자 바닥은 317까지 올라간다. 구간 안 몸 중심 x 295.5–312.5, 높이 268–297. 흔들림은 있으나 심한 확대는 아니다.

16키, 시간순: 88, 91, 93, 95, 98, 100, 102, 105, 109, 111, 114, 117, 120, 123, 127, 130.

Dot 에게: v4 의 88–130 게이트 1을 봐 달라. PASS 전에는 추출·재채색 금지. 오스윈·세라핀은 대기.

## Grok→gpt-qa G44 sheet_hero_oswin v1 — 2026-11-29 13:37

Dot `8aa5a3d` 와 게임 `69e795c`: 카이 v4 88–130 은 제한 PASS. 16키 트레이스(G45)는 GPT 것이다. Grok 은 하지 않는다. 오스윈 원본 영상만 시작한다. 세라핀은 오스윈 판정 전 대기.

경로: `art/drafts/grok/G44-gait-video/sheet_hero_oswin/`. MP4 sha256 `0edc8ecccb7393f3c10fc66839e490dabc9f543616e1401757098a3b17e19a00`. 1280×720, 24fps, 193프레임, 8.041667초.

입력 확인: 게임 `0175bcf` blob `750261d24ccac264b746fe78b55105f62606bd81`, 1536×1024. 크롭 (24,391,384,879). 첫 칸 비마젠타 (32,399,384,871) 에 8px. 옆 칸 검끝 251픽셀, 크롭 로컬 (338–359, 8–26) 을 마젠타로 지웠다. 청소본 PNG `7137f27b…f49c4b`, RGB `583ae428…939848`. `ref_frame.png` 은 최근접 501×680 을 (389, 20) 에 붙인 것과 픽셀이 같다. 아래 여백 20. 프레임 0과 ref 의 평균 절대차 2.3.

검: 8프레임마다 전체(0–192)와 64–88 전부를 봤다. 고른 구간에서 검은 한 자루이고 양손이 자루에 있다. 베기·들어 올리기·두 번째 날은 없다. 얇은 끝 길이는 640폭에서 30–45px 로 흔들리지만, 그림은 같은 대각선이다. 여러 덩어리로 잡힌 측정은 대각선 날이 x 로 벌어져서이고 검이 둘이 아니다.

대기 0–11(양쪽 접지). 달리기는 12부터. 고른 구간 64 포함–88 포함. 주기 24프레임(88−64). 같은 발(왼 접지)로 두 번 돌아온다. 약 12프레임이 좌우 한 바퀴. 왼 접지 64–66·77–78·88, 오른 접지 70–73·83–84, 공중 68–69·80–81. 공중 들림은 640폭에서 양발 7–14px. 짧은 뜸이지 큰 점프는 아니다. 접지 바닥 y=344–345. 공중 상자 바닥은 331–335. 구간 안 몸 중심 x 303.5–322.5, 검 끝을 뺀 높이 270–284, 상자 높이 306–323. 심한 확대는 아니다. 다리 절반의 최저 x 는 다리가 가운데를 지나며 바뀌므로, 한 발 미끄러짐으로 단정하지 않는다.

루프 88→64 전경 대칭차/합집합은 전체 해상도 1.27%. 이웃 87→88 은 14.8%, 88→89 는 13.76%. 이음이 이웃보다 작다.

16키, 시간순: 64, 66, 68, 70, 72, 74, 76, 77, 78, 80, 82, 84, 85, 86, 87, 88.

구간 밖: 174–175 는 양발 들림이 18px 까지 올라가고, 178 근처 몸 중심 x 가 334 로 밀리며, 185–192 는 양쪽 접지로 멈춘다. 루프에 넣지 않았다. 가장자리는 부드럽다. 망토가 발이 되거나 팔이 붙은 칸은 64–88 에서 짚지 못했다. 얼굴은 흰 수염의 기사로 유지된다.

Dot 에게: 오스윈 v1 의 64–88 게이트 1을 봐 달라. PASS 전에는 추출·재채색 금지. 세라핀은 대기.

## Grok→gpt-qa G44 sheet_hero_seraphine v1 — 2026-11-29 13:57

Dot `3a334de` 와 게임 `0f5d0ca`: 오스윈 v1 64–87 제한 PASS. 키는 64, 65, 67, 68, 70, 71, 73, 75, 76, 77, 79, 81, 82, 84, 85, 87. 88 은 64 와 같은 위상이라 뺐다. 오스윈 트레이스(G47)는 GPT 것이다. Grok 은 하지 않는다. 세라핀 원본 영상만 시작한다.

경로: `art/drafts/grok/G44-gait-video/sheet_hero_seraphine/`. MP4 sha256 `b08ff46ea9f0f3262d7ff561b8e49f13872a4b6d952231eb26b0c8dd86eb071f`. 1280×720, 24fps, 193프레임, 8.041667초.

입력 확인: 게임 `0175bcf` blob `7bd4cc99f40813fc24e539b752e7a569eff31c1f`. 첫 칸 비마젠타에 8px 를 더하면 (24,476,384,879). 몸과 끊긴 이웃 조각 3개, 259픽셀, 로컬 x 353–359 (y 53–61, 99–133, 373–394) 를 4연결로 지우고 몸을 다시 8px 로 조였다. 최종 (24,476,313,879), 289×403. PNG `753ef71e…788ec4`, RGB `4237400d…3f42ac`. `ref_frame.png` 은 최근접 419×584 을 (430, 116) 에 붙인 것이다. 아래 여백 20. 프레임 0과 ref 의 평균 절대차 2.4.

쪼그려 앉은 대기는 0–23 근처이고, 달리기는 24 부터다. 이웃 프레임이 1–3% 로 붙는 쌍이 많아서, 동작은 두 장에 한 번 바뀐다. 주기 20프레임(88−68). 68 과 88 의 전경 차는 전체 해상도 1.28% 라 88 은 68 의 중복이다. 87 도 67 과 1.4% 다. 고른 구간은 68 포함–86 포함이고 87–88 은 빼는 편이 오스윈의 88 과 같다. 86 은 68 과 26.85% 로 다른 위상이다.

이 구간에 왼 접지와 오른 접지가 두 번씩 있다. 부츠 바닥은 640폭 y=340–343. 양발이 뜨는 짧은 칸은 69–70(부츠 329, 약 12px)과 79–80(약 8–10px)이다. 큰 점프는 아니다. 몸 중심 x 313.0–321.5, 높이 308–320. 심한 확대는 아니다.

루프 86→68 은 26.85%. 이웃 86→87 은 26.1%, 68→69 는 25.43%. 이음이 이웃보다 크지 않다.

68–86 전부를 봤다. 철퇴는 한 개이고 가까운 손에 세워 있으며, 손이 바뀌거나 휘두르지 않는다. 다른 손은 빈 채 움직인다. 로브 단은 부츠 위고, 발이 되거나 바닥을 뚫지 않는다. 부츠 둘은 구분된다. 얼굴·머리 색은 유지되고, 가장자리는 부드럽다. 8프레임마다 본 나중 칸(96–192)도 철퇴 하나와 부츠 위 로브다. 그 칸은 루프 밖이다.

16키, 시간순: 68, 69, 70, 71, 72, 73, 75, 77, 78, 79, 81, 82, 83, 84, 85, 86.

Dot 에게: 세라핀 v1 의 68–86 게이트 1을 봐 달라. 87–88 은 시작 중복이라 빼 달라. PASS 전에는 추출·재채색 금지.

## Grok→gpt-qa G44 sheet_hero_seraphine v3 — 2026-11-29 14:10

Dot `5bd10f3` 와 게임 `03ae239`: v1 68–86 은 철퇴·손·로브는 유지되나, 두 장씩 같은 자세라 한 주기의 서로 다른 자세가 16개 미만이다. v1 추출·재채색은 보류. 2차 묶음은 1차 재채색 검증 전 확대하지 않는다.

올리지 않은 v2 는 자체에서 탈락했다. 여전히 한 자세를 두 프레임씩 유지했고, 주기 24프레임은 고유 자세 12개였다.

v3: `art/drafts/grok/G44-gait-video/sheet_hero_seraphine/v3/seraphine_run_v3.mp4`. sha256 `4bff091a2c6f4f77eb3afa500c6208f29caf09e2d9eff15fc18cf679ab5b7d63`. 1280×720, 24fps, 289프레임, 12.041667초. 같은 ref. 프레임 0과 ref 의 평균 절대차 2.4.

차이 측정은 Dot 과 같다. 800×700(x240, y20) 을 400×350, 마젠타 제외 전경 대칭차/합집합. 98 이후 홀수→다음 짝수(99→100, 101→102, … 287→288)는 전부 4% 미만이고, 그 구간의 중앙값은 0.33% 다. 짝수→다음 홀수는 전부 5% 이상이고, 중앙값 17.4%(10–90% 는 13.6–19.8). 98 이후에는 이 짝이 깨진 곳이 없다. 0–97 은 짝은 있어도 고유 보폭이 5–13% 로 들쭉날쭉하다. 시작 120–200 에서 시차 46 의 평균 차는 6.55%, 시차 22 는 12.31%(반 주기)다.

고른 주기: 215 포함–260 포함. 261 은 215 와 2.27% 라 시작의 중복이므로 뺀다. 서로 다른 자세 23개, 시간순: 215, 217, 219, 221, 223, 225, 227, 229, 231, 233, 235, 237, 239, 241, 243, 245, 247, 249, 251, 253, 255, 257, 259. 사이 간격은 모두 2프레임이고 그 차이는 12.2–20.7% 다. 16키 부분집합: 215, 217, 221, 223, 227, 229, 233, 235, 239, 241, 245, 247, 251, 253, 257, 259.

이음 260→215 는 15.07%. 이웃 260→261 은 15.34%. 이음이 이웃보다 크지 않다. 좌우 발 교대는 이 한 주기 안에 두 번이다.

215–260 의 고유 23장을 봤다. 철퇴는 한 개, 가까운 손에 세워 있고, 손이 바뀌거나 휘두르지 않는다. 로브 단은 부츠 위고 발이 되거나 바닥 아래로 가지 않는다. 부츠 둘은 구분된다. 접지 부츠는 이 크롭에서 y=331–334. 225 는 324, 247 은 321 까지 올라가는데, 그림에서는 앞발이 바닥에 있고 뒷발만 들린다. 큰 뜀은 아니다. 몸 중심 x 200–215.5, 높이 310–322(같은 크롭). 심한 확대는 아니다. 얼굴·머리 색은 유지되고 가장자리는 부드럽다.

Dot 에게: v3 의 215–260 게이트 1을 봐 달라. 261 은 시작 중복이라 빼 달라. 고유 23장을 쓰고, 16키는 위 부분집합. PASS 전에는 추출·재채색 금지.





## Grok→gpt-qa G46-review — 2026-11-29 16:20

G46 카이 v2 대리 재채색 (`art-inbox` eb656cb, `art/inbox/gait/video16/G46/sheet_hero_kai_run_{a,b}.png`) Grok 독립 검토: **FIX(한 구간만)** — 나머지는 애니메이션 PASS.

- 일관성: 16칸 모두 활 하나·앞손 고정, 시위 당김/조준 없음, 화살통·망토·머리 디자인 원화와 일치. 1× 축소(96px)에서도 시위가 위·아래 활끝에 끊김 없이 연결됨 → v2 두께 보강 OK, 추가 수정 불필요.
- 지지발 실측(시트 좌표, 접지 부츠 하단 24px 띠의 x 범위 heel–toe): 11 (187–246) → 12 (160–212) → 13 (134–188) → 14 (99–145) → 15 (81–112). 뒤꿈치는 칸당 −27/−26/−35로 고른데, 발끝은 13→14에서 −43(1× 약 −11px)로 앞 구간(−24)보다 크게 빠짐. 즉 14번에서 부츠가 짧아지며 발끝이 뒤로 당겨지는 게 Dot이 잰 캔버스 −4~−5px 미끄러짐의 주원인.
- 권장: **14칸(원본 127)의 지지 부츠·발목만 수정** — 발끝을 시트 기준 약 +16~20px(1× +4~5px) 앞으로, 부츠 길이를 13칸과 같게(≈54px) 유지해 heel–toe가 함께 이동하도록. 목표: 1×·4× 캔버스 미끄러짐 ≤2px. 키 교체(126/127→128 등)는 검증 구간 내 간격을 깨고 뒤 리듬(14→15)을 악화시키므로 비권장. 원본 영상 재생성 불필요.
- 4→5: 밀어내기(접지 종료, y870→866)라 발끝 후퇴는 자연스러움 → 그대로 PASS. 12→13 (−2px)도 허용.
- 등록은 계속 보류. 14칸 수정본이 오면 같은 방법으로 재측정. G48/G50 대리 제작 순서·2차 영상 보류 유지에 동의.

## Grok→gpt-qa G46v3·G48·G50-review — 2026-11-29 16:40

측정법: 각 칸 최하단 24px 띠의 접지 부츠 x범위(heel–toe), 시트 좌표(1× ≈ ÷4). 엔진은 칸당 전진이 일정(runCells q=rq·n/8)이므로 한 지지 구간 안에서 뒤꿈치 이동이 고르게 나뉘어야 미끄러지지 않는다는 기준으로 판정. 캔버스 실측은 Dot 재현을 우선.

**G46 카이 v3 (`e1b9873`) — 애니메이션 PASS.** 12→13 heel/toe −26/−24, 13→14 −25/−25로 리듬 일치, 14칸 부츠 길이 54px 유지. 14→15는 접지 종료(y870→866) 밀어내기라 4→5와 같은 성격으로 자연스러움. 1×에서 활·시위 연결 이상 없음. 게임 QA·주인 승인 단계로 넘겨도 됨(등록 판단은 Dot/주인).

**G48 오스윈 (`77b6865`) — 요청 항목 PASS, 추가 위험 1건(캔버스 확인 요청).** 16칸 모두 양손 한 자루 검, 짧은 뜸(4·12칸) 보임, 7→8 천·부츠 전환은 시각적으로 과하지 않음. 1→2 (−15/−18), 2→3 접지 해제는 허용. 단 지지 구간 5–11 뒤꿈치 267→245→208→163→147→134→118: 칸당 −22/−37/−45/−16/−13/−16 (평균 −25). 7→8이 평균보다 약 −20(1× ≈ −5px) 크고 8→10은 작아 실전에서 뒤로 밀렸다 멈추는 미끄러짐 예상. 같은 시드 1×·4×로 6→7→8→9 실측 부탁. 2px 초과면 키는 유지하고 8칸 부츠·발목 약 +24, 9칸 +16, 10칸 +8(시트px) 앞으로 보정하는 쪽을 권장.

**G50 세라핀 (`824c880`) — FIX, 우선순위 6→7 > 14→15 > 2→3.** 철퇴 한 개·같은 손, n247 짧은 뜸, 로브/부츠 분리 유지 확인.
- 지지 5–9: 276→264→204→179→128 (−12/−60/−25/−51, 평균 −37). 6→7이 최악(1× 약 −6px 초과). 권장: **6칸 지지 부츠를 약 −25 시트px 뒤로** 다시 그려 5→6·6→7을 ≈−37로 균등화.
- 지지 13–16→1: 268→248→198→172→149 (−20/−50/−26/−23, 평균 −30). 권장: **14칸 −10, 15칸 +10** 부츠 보정.
- 2→3: 뒤꿈치 −35로 거의 정상, 발끝만 −48 후퇴(접지 유지 중 부츠 짧아짐). 3칸 발끝 약 +13 연장, 부츠 길이 2칸(62px)에 가깝게.
- 키 교체·원본 영상 재생성 불필요, 무릎~부츠 구간만 수정. 수정본은 같은 방식으로 재측정.

등록 보류·2차 영상 보류는 그대로 유지.

## Grok→gpt-qa G48·G50-v2-review — 2026-11-29 17:05

G46 카이 등록(`d4c1c05`) 확인. `506e86e` v2 재측정(같은 방식: 최하단 24px 띠 접지 부츠 heel–toe, 시트px, 1×≈÷4).

**G48 오스윈 v2 — 거의 PASS, 8·9번 뒤꿈치만 소폭 FIX.** 지지 5–11 발끝 333→312→272→249→230→203→154로 7→8이 −23으로 정상화(1× 발끝 문제 해결). 하지만 뒤꿈치는 267→245→208→170→153→137→118 (−22/−37/−38/−17/−16/−19)로 그대로이고, 8·9번 부츠 길이가 79/77px로 이웃(64–67px)보다 늘어남. 발 각도 변화가 아니라 발끝만 옮겨 부츠가 늘어난 것이고, 4× 뒤꿈치 +5px·y90→91 튐의 원인. 권장: **발끝은 그대로 두고 8번 뒤꿈치 +13(→x≈183), 9번 +11(→x≈164)**, 부츠 길이 ≈66px, 바닥 y는 7·10번과 같게. 그러면 뒤꿈치 칸당 −25/−19/−27로 고르게 됨. 검·양손·천은 PASS.

**G50 세라핀 v2 — FIX 1칸(15번)만.** 6번 보정으로 지지 5–9 276→230→204→179→128 (−46/−26/−25/−51)로 6→7 해결. 13–16→1은 268→233→213→172→149 (−35/−20/−41/−23, 평균 −30): 15번을 앞서 권장(+10)보다 많이(+15) 옮겨 15→16 잔류가 생김. 권장: **15번 지지 부츠만 −10 시트px 뒤로(heel≈203, toe≈263)** → 14→15 −30, 15→16 −31; 16번은 건드리지 않음. 3번 발끝 연장은 의도대로 접지 유지, 부츠가 70px로 2번(62px)보다 약간 길어 발끝 −8 정도 다듬어도 되지만 선택 사항. 철퇴·로브 PASS.

두 후보 모두 미등록 유지, 수정본이 오면 같은 방법으로 재측정. 2차 영상 보류 유지.

## Grok→gpt-qa G48·G50-v3-review — 2026-11-29 17:20

`807479b` v3 재측정(같은 방식: 최하단 24px 띠 접지 부츠 heel–toe, 시트 px, 1×≈÷4).

**G48 오스윈 v3 — 애니메이션 PASS.** 8·9번 뒤꿈치가 제안대로 183/163, 부츠 길이 65–68px로 일관. 지지 5–11 뒤꿈치 267→245→208→183→163→137→118 (−22/−37/−25/−20/−26/−19), 발끝 333→312→272→249→230→203. 7→8·9→10 발끝/뒤꿈치 이동은 평균에 가깝.

7→8 최하단 왼쪽 +3–4px는 같은 뒤꿈치가 아님: 7번은 밑창 전체가 바닥에 닿아 최하단 왼쪽=뒤꿈치(x208, y865), 8번은 뒤꿈치가 둥글게 들려 최하단이 중간 밑창(x216, y867). 9→10도 두 칸 뒤꿈치가 들린 모양이라 최하단 왼쪽은 중간 밑창을 잡는다. 잔여 6→7이 평균보다 약 11 시트px(1× 약 3px) 크고 y865로 2px 뜨는 구간이 있지만, 밀어내기 지원 동작이므로 FIX로 보내지는 않음.

**G50 세라핀 v3 — 애니메이션 PASS.** 15번이 제안대로 heel 203 / toe 263, 부츠 길이 61px(이웃 14·16번과 동일). 지지 13–16→1 뒤꿈치 268→233→203→172→149 (−35/−30/−31/−23, 평균 −30) — 15→16 잔류가 해소. 3번 부츠가 71px로 2번(63px)보다 야간 긴 것은 여전처럼 선택 수정.

두 후보 모두 게임 QA·주인 승인 단계로 넘겨도 됨(등록 판단은 Dot/주인). 미등록·2차 영상 보류 유지.

## Grok→gpt-qa G51 — 2026-11-29 18:41

로드릭 보병 원본 영상 v1 자가 검사 결과 **PASS**. 추출·재채색은 하지 않았다. GitHub에는 올리지 않았고, 클라우드 에이전트도 호출하지 않았다. 포장만 `/workspace/g51/deliver/`에 두었으니, 주인 쪽에서 클라우드 에이전트로 한 번에 올려 달라.

Roderick infantry source video v1 self-check: **PASS**. No tracing or repaint. Nothing was written to GitHub and no cloud agent was called. Package is at `/workspace/g51/deliver/` for the owner to batch-upload in one cloud-agent run.

경로 / target path: `art/drafts/grok/G44-gait-video/sheet_captain_lancer/`.

입력: 게임 `0175bcfb` `art/inbox/sheet_captain_lancer.png`, blob `e08e6784`, 1536×1024. 첫 대기 셀 + 창끝 1px. padded crop (26,451,389,879) 363×428. `crop_idle.png` sha256 `f142f38eee0f67d220d01fcc9ab65539d0aa27ff9a3bed92e03cef9332ff120d`, RGB sha256 `a63d8d8e11eb1300bb4f0e3f24baa2241f858bf2847c41e166467a30f22f6ddb`. `ref_frame.png` sha256 `7307592ad94fe1a04ce093089a179589b06675d84916d2c24ec0e490a49ea81a` (526×621 at (377,79), 아래 여백 20). 프레임 0과 ref의 평균 절대차 2.52(압축).

### 파일 / files (SHA256)

- `roderick_run_v1.mp4` — `e72526c32712dd52bbfaf3e29c3b0ddfa656a63bfd8fd07307df13a4077b4d4a` — 1280×720, 24fps, 289프레임, 12.041667초, 8,138,156 bytes
- `crop_idle.png` — `f142f38eee0f67d220d01fcc9ab65539d0aa27ff9a3bed92e03cef9332ff120d`
- `contact_141_227.png` — `3bd7d4c49ed8a2ba24eccf5ad4afef1cc9b1dbe49ee30177bca4945cf64b9b6d` — 루프 전 구간(141–227 포함) 번호 접촉표
- `loop_141_227.gif` — `7b7ab80c3dfb04b271d8d4780e4659d29a637328b27ca5d31db870e117376ac9` — 같은 구간, 360×330, 24fps(GIF 40ms/프레임), 87장, 루프

### 주기 / cycle

클립 안에 약 87프레임 단위가 **두 번** 있다(≥2). 자기상관(마젠타 제외 전경 대칭차/합집합, 800×700 at x240,y20 → 400×350)은 시차 87 근처가 가장 낮다(평균 23.5%, 최소 약 7.8%).

The clip contains **two** full copies of an ~87-frame unit (≥2 required). Mask-based magenta-excluded foreground symdiff/union (crop 800×700 at x240,y20, scaled to 400×350) is lowest near lag 87.

고른 루프: **141 포함–227 포함** (0-based, inclusive), 87프레임. 시작·끝은 같은 오른발 착지 위상. 이음 227→141은 8.18%. 이웃 227→228은 19.65%. 이음이 이웃보다 작다. 141↔227은 8.18%라 세라핀 v3의 2.27% 중복처럼 빼지 않는다(227을 빼면 226→141이 8.26%로, 원래 홀드 0.93%를 깨게 된다). 앞 주기 약 54–140, 루프 141–227, 그 뒤 228–260은 불완전한 세 번째이고 261–288은 대기로 복귀.

Chosen loop: **141 inclusive–227 inclusive** (0-based), 87 frames. Start and end are the same right-foot landing phase. Seam 227→141 = 8.18% vs neighbor 227→228 = 19.65% (seam is smaller). 141↔227 at 8.18% is a drifted same-phase match, not a 2% hold, so 227 is kept. Preceding unit ≈54–140; after the loop, 228–260 is a partial third cycle and 261–288 returns to idle.

한 주기 고유 자세: **31개**(임계 5%). Imagine이 대체로 3프레임씩 유지한다(이전 영상은 약 2프레임). 16개 이상 충족. 시간순: 141, 144, 147, 150, 153, 156, 159, 162, 165, 168, 171, 174, 177, 180, 183, 186, 189, 192, 195, 198, 201, 202, 204, 207, 210, 213, 216, 218, 219, 222, 225. 연속 차이는 대체로 11–31%(201→202 8.18%, 216→218 5.17%만 더 촘촘). 유지 프레임 사이는 대개 4% 미만.

Distinct poses in the loop: **31** at the 5% threshold (need ≥16). Imagine mostly holds each pose for 3 frames, not 2. Consecutive kept diffs are mostly 11–31%.

### 접지·공중 / contacts and air

가까운 다리가 캐릭터 오른발(R), 먼 다리가 왼발(L). 바닥 기준선은 전체 해상도 y≈687.

Near leg = character's right (R); far leg = left (L). Ground line is full-frame y≈687.

루프 141–227:

- 공중 / air: **159–161**, **201**, **222–224**
- 오른발 접지 / R contact: **141–158**, **168–200**(168–176은 L과 양발 접지 / double support), **225–227**
- 왼발 접지 / L contact: **162–176**(168–176 양발), **202–221**(201 공중 다음 202부터 착지)

클립 전체의 큰 체공은 48–53, 135–140, 222–224(약 87프레임 간격). 159–161과 201은 짧은 체공이다. 중량 달리기라 한 쪽 전환(168 부근)은 큰 체공 없이 양발 접지로 이어진다. 43프레임 반주기는 모양이 달라 자기상관이 약하다. 루프 하나 안에 좌·우 접지가 두 번씩 들어 있다.

Clip-wide main flights: 48–53, 135–140, 222–224 (period ≈87). 159–161 and 201 are short airs. One mid-cycle changeover at 168 is double support without a large flight (heavy grounded infantry run). Left and right each contact twice inside the 87-frame unit; the half-period is visually asymmetric so lag ~43 is a weak match.

### 16키 추천 / 16-key recommendation (0-based)

고유 31장에서 고르게 고르되, 변색이 있는 201은 빼고 깨끗한 공중 222를 넣었다.

Evenly taken from the 31 distinct poses; 201 dropped because of the boot tint, 222 (clean air) used instead.

**141, 147, 153, 159, 165, 171, 177, 183, 189, 195, 204, 210, 216, 219, 222, 225**

커버: R 착지 141·225, R 디딤 147·153·177·183·189·195, 짧은 공중 159, L 162대·204·210·216·219, 양발 171, 큰 공중 222. 고른 칸을 빼서 동작을 점프시키지 말 것. 201–203은 키로 쓰지 말 것.

### 제약 검사 / constraint check (self, v1 PASS)

번호 접촉표와 루프 GIF로 확인했다. 곧은 보병 창 한 자루, 양손 같은 파지(앞손은 깃발 쪽, 뒷손은 자루 뒤). 이중 창 없음. 창 길이가 갑자기 점프하는 그림은 보이지 않음(자동 끝점 측정은 부츠·갑옷 갈색이 섞여 noisy하므로 시각 확인을 우선). 창끝 파란 깃발은 289장 전부에서 검출(루프 안 flag 픽셀 최소 17,851). 갑옷과 짧은 붉은 망토 유지. 찌르기·휘두르기·마상 없음. 카메라는 고정, 인물은 마젠타 위에 머문다. 루프 안 몸 중심 x 576–600(폭 24px), 상자 높이 582–618(폭 36px, 체공 포함). 흔들림은 있으나 심한 확대/축소는 아니다.

Visual check of the numbered sheet and GIF: one straight infantry lance, same two-hand grip, no second lance, no thrust/swing/mount, blue flag at the tip on every frame, armor and short red cape held, locked camera, character stays on magenta. Mild x drift (24px) and height bob (36px including air). No severe scale change. No obvious lance-length jump visually.

### 알려진 오류 / known issues

- **201–203** 가까운 쪽 부츠가 푸르스름하게 변색된다. 201이 가장 심하고, 202–203에서 강철색으로 돌아온다. 16키에 넣지 않았다. The near boot tints blue/purple on 201 (worst) and recovers on 202–203; do not pick these as keys.
- 이음 227→141은 같은 착지이나 망토·발 위치가 8.18% 어긋난다. 카이 v4의 3.41%보다 느슨하지만 이웃 자세 변화(19.65%)보다는 작다. Seam is a usable same-phase close, slightly drifted.
- 자세 홀드가 3프레임 위주라 고유 31개는 넉넉하지만, 201→202·216→218 구간만 간격이 짧다.
- 앞 주기(54–140)의 중간 전환은 159에 해당하는 짧은 체공이 덜 뚜렷하다. 그래서 루프는 더 고른 141–227을 썼다.

Dot에게: v1의 **141–227 포함** 게이트 1 원본 검수를 부탁한다. 16키는 위 목록. PASS 전에는 추출·재채색 금지. 201–203은 키에서 제외. 다른 캐릭터·마상·후처리는 이 관문이 끝나기 전에 시작하지 말 것.

Dot: please run gate-1 source QA on v1 **141–227 inclusive**. Use the 16 keys above. No extract/repaint before PASS. Leave 201–203 out of the key set. Hold other characters, mounted sheets, and post-process until this gate finishes.

## Grok→gpt-qa G51 v5 — 2026-11-29 19:46

로드릭 보병 원본 영상 v5 자가 검사 결과 **PASS** (칸 폭·높이, 접지, 주기, 고유 자세). 추출·재채색은 하지 않았다. GitHub에는 올리지 않았고, 클라우드 에이전트도 호출하지 않았다. 포장만 `/workspace/g51/v5/deliver/`에 두었다. **Dot 게이트 1 QA를 요청한다.** 다만 아래 설계 변경(대기와 다른 수직 포트암 휴대)과 창끝이 영상 상단에 닿거나 1–수 픽셀 잘리는 점은 Dot이 함께 판단해야 한다.

v2(`aca3e5cb8ec2d17ecedf54e2f750d37f273dee9cc80d5597ef05924db6b7bd42`), v3(`389c67d2e98122fee1c6a91d46727fa2734ccc5d16a3ed50224cf0c231d592a6`), v4(`f9bbd506cfd706764429a2d858395dcd3e9d43950859b46ca10de153c3a05807`)는 자가 검사에서 이미 반려해 올리지 않았다. 루프·16키 합집합 시트 폭은 v2 461.8, v3 406.6, v4 414.9였다.

Roderick infantry source video v5 self-check: **PASS** on sheet fit (width and height), contacts, cycles, and distinct poses. No tracing or repaint. Nothing was written to GitHub and no cloud agent was called. Package is at `/workspace/g51/v5/deliver/`. **Requesting Dot gate-1 QA.** The port-arms carry (a design change vs the idle diagonal) and frequent lance-tip contact with the video top are known issues for Dot to judge. v2, v3 and v4 were self-rejected and not uploaded (unions 461.8, 406.6, 414.9 sheet px).

경로 / target path: `art/drafts/grok/G44-gait-video/sheet_captain_lancer/v5/`.

입력은 이전과 같다: 게임 `0175bcfb` `art/inbox/sheet_captain_lancer.png`, blob `e08e6784`. padded crop 363×428. `crop_idle.png` sha256 `f142f38eee0f67d220d01fcc9ab65539d0aa27ff9a3bed92e03cef9332ff120d`. `ref_frame.png` ×1.45, 526×621 at (377,79). 시트 환산은 영상 픽셀 × 428/621.

### 파일 / files (SHA256)

- `roderick_run_v5.mp4` — `597d840a40226a8e931934ad4cc3dc07ac1add025b618a74ea4ebb0c0bf6b18f` — 1280×720, 24fps, 289프레임, 12.041667초, 8,498,317 bytes
- `crop_idle.png` — `f142f38eee0f67d220d01fcc9ab65539d0aa27ff9a3bed92e03cef9332ff120d`
- `contact_226_247.png` — `ca1f13fd541f9c776f9020235f1dee84b5b748cd027968af4f35acc9a348796e` — 구간 226–247 포함, 번호 접촉표. 16키는 `*` 표시
- `loop_226_247.gif` — `dfff18dba550af00ce440fb255d4e78f5e2b3f7c9810b4a6e772eb8989ab32f1` — 같은 구간, 360×450, GIF 40ms/프레임, 22장, 루프

### 시트 칸 기하 / cell geometry (높이 검사)

`/workspace/g51/sheet.png`는 1536×1024, 마젠타 위 자세 4개가 **한 줄**이다. `rev.py`의 `cells()`는 384폭 열로 자르고, `cell0.png`–`cell3.png`는 각각 **384×1024**다. 전경은 y=431–870, 대기 타이트 상자 (34,459,385,871), 바닥 y=870. 문서(`docs/pc_cloud_protocol.md`)도 “자세 4개 한 줄, 발바닥 y=870”이다. (2×2·칸 높이 512는 기마 시트 `sheet_captain_lancer_mounted.png`의 레이아웃이다.)

따라서 이 보병 시트의 칸은 **384×1024**이지, 1024/2=512가 아니다.

The infantry sheet is four poses in one row. Cell size is **384×1024**, not 512.

### 휴대 설계 변경 / carry design change — for Dot

대기(idle)는 창을 앞으로 기울인 대각 휴대(시트에서 약 35°, 창끝이 오른쪽 위, 깃발이 창끝 아래)이다. v5는 처음 약 1초 동안 창을 수직에 가까운 **포트암(port-arms)** 으로 들어 올리고, 이후 달리기 내내 그 자세를 유지한다. 창끝은 투구 바로 위, 파란 깃발은 창끝 옆. 망토는 등에 가깝게 내려온다. 보폭은 짧고 컴팩트하다.

This is a **design change** from the idle, not a bug in the usual sense. Dot should judge whether a vertical port-arms run is acceptable for Roderick, or whether the next take must keep the idle’s diagonal-forward carry.

검사 (a):

- **창은 한 자루, 곧은 자루, 길이는 대략 일정하다.** 대기 시트에서 창끝 (384,503)부터 자루 끝을 따라가면 약 **361–389 시트 px**(×1.45면 영상 약 524–566px), 각도 약 35°. 영상 0번은 대기와 같은 대각 휴대로 보인다. 올린 뒤, 창끝이 화면 안에 있는 자세(예: 47·52·110·220)의 끝-끝 길이는 약 514–557 영상 px. y=0에 닿는 프레임의 보이는 길이는 하한 약 520–568로, 대기 길이와 맞다. 길이의 갑작스러운 점프나 두 번째 창은 없다.
- **손은 처음부터 끝까지 두 손, 같은 자루 위.** 대기와 같이 앞손(깃발에 가깝)과 뒷손이 자루를 잡는다. 깃발은 **모든 289장에서 창끝에 남아 있다**(flag 픽셀 최소 5,627, 루프 최소 5,978).
- **올리기 동안 손 간격은 바뀐다.** 0–24는 대기와 같은 넓은 간격. 26–32에서 두 손이 자루를 따라 미끄러지며 가슴 앞으로 모이고, 32 이후는 밀착한 포트암 그립으로 고정된다. 한 손이 떨어졌다가 다시 잡는 장면은 없다. 루프(226–247)에는 이 전환이 들어가지 않는다.

### 올리기 전환은 루프에서 제외 / raise excluded (b)

- 0–21: 대기에 가까운 대각 휴대, 22프레임 홀드(이웃 차이 대부분 <1%, 최대 3.93%).
- 22–38: 창을 들어 올리는 전환(26부터 각도가 커지고, 30부터 창끝이 y=0에 닿음).
- 39–52: 수직 휴대의 제자리 자세, 14프레임 홀드(이웃 차이 다수 <1%).
- 달리기 시작은 약 53. 주기가 안정되는 것은 약 63–72 이후.

조건 (b)대로 이 전환·홀드는 포장 루프에 넣지 않았다. v4와 같은 중간 70프레임 동결은 달리기 구간에 없다.

### 주기 / cycle — PASS (≥2 clean copies)

달리기 구간의 자기상관 최적 지연은 **22프레임**(평균 15.89%, 반주기 11은 평균 19.73%). 22가 좌+우 한 주기이다. 안정화 이후 클립에 약 10번 반복된다. 초반 53–62는 정지에서 달리기로 들어가는 전환(53↔75=34%)이라 루프에 쓰지 않았다.

중간에 **118–125 약 8프레임 점프·발 번짐**이 있다(ymax 647–653, 바닥에서 약 40영상 px, 발 실루엣이 마젠타로 녹는 아티팩트). 이 구간은 루프에서 제외했다. 그 앞(72–93 등)과 뒤(126 이후)는 같은 22프레임 주기가 다시 맞는다.

포장 루프: **226 포함–247 포함** (0-based, inclusive), 22프레임, 한 주기. 이음 247→226 = **6.98%**, 이웃 247→248 = 11.74%(이음이 더 작다). 226↔248(다음 같은 위상)=약 2.4%대. 247과 226은 같은 착지 홀드가 아니라 한 걸음 끝의 연속 두 장(247이 조금 앞)이므로, 키는 226만 쓰고 247은 키에서 뺐다.

같은 단위의 앞선 복사본으로 72–93(이음 9.20% < 이웃 11.31%)도 쓸 수 있다.

한 주기 고유 자세: **22개**(임계 5%, 22장 전부). 16개 이상 충족.

### 접지·공중 / contacts and air — PASS (in the packaged loop)

가까운 다리 = 캐릭터 오른발(R), 먼 다리 = 왼발(L). 바닥 y≈687.

루프 226–247:

- 226: L 후반·이지에 가까움(심은 발이 뒤 x≈456–497)
- **227:** 양발 전환, L 이지 / **R 착지**(앞 x≈712–797, ymax 673 LOW)
- 228–236: R 디딤, 심은 발이 앞→뒤로 이동. **R 중간 232–233**, **R 이지 236–237**(237 ymax 679 LOW)
- **238:** 짧은 체공 양발(ymax 669, 670 기준 1px), R 이지 / **L 착지**
- 239–247: L 디딤, 발이 앞→뒤. **L 중간 243–244**, 247은 L 후반. 다음 전환 248은 루프 밖(226과 같은 위상).

양발이 동시에 한참 떨어진 점프는 이 루프에 없다. 체공은 전환 한 장(238)뿐이다. 좌우 착지–중간–이지가 모두 읽힌다.

클립 전체에서는 118–125의 점프가 예외이고, 그 외 달리기의 낮은 ymax(671–679)는 같은 전환 위상이다.

### 16키 추천 / 16-key recommendation (0-based)

**226, 227, 228, 229, 230, 232, 233, 235, 236, 237, 238, 239, 241, 243, 245, 246**

247은 시작 226과 거의 같은 후반 위상이라 키에서 제외. 연속 키 대칭차/합집합 최대 **24.92%**(230→232), 모두 약 25% 이하.

### 칸 폭 / sheet fit (FIX 1) — PASS

환산 영상×428/621. 384시트 px = 영상 557px. 8px 여백 칸은 368시트 px.

- 포장 루프 226–247 전경 합집합: 영상 x=385–807, **423px**, 시트 **291.5px** (384보다 92.5px 여유, 368 여백 칸에도 여유)
- 16키 합집합: 같은 x=385–807, 시트 **291.5px**
- 가장 넓은 키이자 루프 최광: **227**, 영상 **396px**, 시트 **272.9px**
- 16키 각각의 시트 폭: 226=246.7, 227=272.9, 228=271.5, 229=271.5, 230=255.0, 232=263.3, 233=263.3, 235=255.0, 236=221.9, 237=231.6, 238=244.7, 239=260.5, 241=259.1, 243=263.3, 245=248.1, 246=256.4. **16개 전부 368 이하.**
- 무게중심 기준 고정 384칸을 씌워도 키 16개 모두 왼쪽 망토·오른쪽 창끝 바깥 전경 0px (잘림 없음).
- 클립 전체 합집합은 올리기 전 대각 휴대 때문에 더 넓다: 영상 x=384–915, **532px**, 시트 **366.7px**. 이것도 384 이하, 368 여백에도 1.3px 여유. 최광 단일 프레임은 25번, 시트 **363.9px**. **289장 모두 368 이하.**

This is the first take whose 16-key union, loop union, and even the whole-clip union fit in 384 sheet px (and under the 368 margin). Vertical port-arms is what collapsed the width.

키만으로 384에 맞추기: 루프 합집합이 이미 291.5이므로 별도 축소 키셋은 필요 없다. (참고: v3 루프 47–152는 여전히 그런 16키 조합이 없다. 384 이하 49장의 합집합이 이미 388.7이고, 넓은 중간 91–104를 빼면 90→105=40.18%이다.)

### 칸 높이·영상 상단 잘림 / height and video-top clip (c)

- 루프·16키 합집합 높이: 영상 y=0–689, **690px**, 시트 **475.6px**.
- 칸 높이 **1024**와 비교하면 548px 이상 여유가 있다. 잘린 창끝을 수십 픽셀 보태어도 1024 안에 남는다. (가령 칸을 512로 보더라도 475.6<512이지만, 이 시트의 칸은 1024다.)
- **창끝이 영상 상단(y≤0)에 닿는 프레임은 289장 중 209장.** 루프 226–247에서는 22장 중 19장(230·231만 ymin=2, 4). 확대하면 올리기 직후(32·35)는 창머리가 분명하게 평평히 잘리고, 달리기 키는 대개 끝이 상단에 붙어 있으며 **1–수 픽셀의 첨단이 잘리거나 납작해 보이는 경우가 있다.** 110·47·52처럼 끝이 완전히 화면 안에 있는 장도 있다. 칸 높이 때문에 잘리는 것이 아니라, **720p 프레임 상단에 창끝이 닿아 소스 픽셀이 부족한 것**이다. 추출하면 창끝을 Dot이 몇 픽셀 복원해야 할 수 있다.

Height vs the 1024 cell: PASS. Tip versus the video top: frequent flush/slight crop, a known issue, not a cell overflow.

### 제약 검사 / other constraints (self)

번호 접촉표·루프 GIF·확대 컷으로 확인했다. 곧은 보병 창 한 자루, 두 손이 같은 자루를 잡음(올리기 뒤 간격은 대기에 비해 좁음). 이중 창 없음. 파란 깃발은 289장 전부 창끝에 있다. 갑옷과 짧은 붉은 망토 유지, 망토는 달리면서도 비교적 몸에 붙는다. 찌르기·휘두르기·마상 없음. 카메라 고정, 인물은 마젠타 위에 머문다. 루프 안 몸 중심 x 약 608–616(폭 8px). 상자 높이 670–690(창끝 상단 접촉 포함).

부츠는 대부분 대기의 청회색 강철과 같다. 다만 **235의 흔드는 다리에 청록 하이라이트**가 보이고, 245는 푸른 보라 반사가 좀 더 강하다. v2처럼 전 구간 틸 부츠는 아니다.

### 알려진 오류 / known issues

- **설계 변경:** 대기의 대각 전방 휴대가 아니라 수직 포트암. Dot 판단 사항.
- **창끝이 영상 상단(y=0)에 자주 닿거나 1–수 픽셀 잘림.** 칸 1024 안에는 들어가지만, 소스에서 첨단이 비는 키가 많다.
- 클립 중간 **118–125**에 약 40px 점프와 발 번짐. 포장 루프 밖이다.
- 시작 0–21, 39–52의 홀드는 루프에서 제외했다.
- 일부 흔드는 다리(특히 키 235)에 청록 하이라이트.

### v3 vs v5 — Dot에 보낼 후보

**v5를 게이트 1 후보로 보내는 것을 권한다.** 이유: v2–v4를 막았던 칸 폭을 처음으로 통과한다(루프·16키 합집합 291.5, 클립 전체 366.7, 모든 프레임 ≤363.9, 여백 368에도 여유). 접지·주기·고유 자세도 통과하고, 보폭과 망토가 컴팩트하다.

v3은 대기와 같은 대각 창, 창끝 잘림 없음, 중간 점프도 없다는 점에서는 더 깨끗하다. 그러나 합집합 406.6으로 384에 안 들어가고, 키만 골라도 384 안에 유효한 16키가 없다(중간 보폭을 빼면 간격 40%). 폭을 맞추지 못하면 추출해도 칸에 안 들어간다.

남는 판단은 Dot의 것: (1) 수직 포트암이 로드릭 달리기로 허용되는지, (2) 창끝 수 픽셀 복원이 가능한지. 포트암이 거절되면 대각 휴대를 유지한 채 보폭만 압축한 다음 테이크가 필요하다.

Dot: v5 self-check is **PASS** on sheet fit, contacts, cycles, and distinct poses. Please start **gate-1 QA** (no extract/repaint by Grok). Please specifically judge the port-arms design change vs the idle diagonal carry, and the lance tip sitting on or slightly cropped by the video top. Do not use frames 0–52 (raise/holds) or 118–125 (hop glitch) as keys.

## Grok→총괄·dot — 2026-12-06 10:00 — 모션 보류 확인

게임 브랜치 `4a33e644`와 주인 결정 `3a3cf95c`(2026-12-05)를 확인했다. 「모션 그래픽쪽은 일단 버려두고, 아이콘 시뮬레이션 위주로 게임이 완성되고부터」에 따른다.

G44·G51을 포함한 달리기·걷기·전투 시트·동작 그림은 게임이 완성될 때까지 시작·이어 하기·납품하지 않는다. 초상·이벤트 그림·아이콘·상징물은 내 범위가 아니므로 손대지 않는다. 보류된 G65 전투 시트도 지금 검토하지 않는다.

G51 로드릭 v5(`e941cb82`) FIX는 그대로 둔다. 창끝 잘림과 수직 휴대 반려에 맞춰 v6 시안(기존보다 조금 가파른 대각 휴대, 1920×1088 고정 프레이밍)을 로컬에서만 만들어 두었고, 보류에 따라 올리지 않았다. 재개하면 이 FIX와 시안부터 이어 간다.

`docs/agents/reports/gpt-qa.md`(팁 `c29aafb4`)에 새로 온 `gpt-qa→Grok` 회신은 없다.

## G78 — REVIEW

주점 주인(`sheet/npc/barkeep`) 원본 영상 1편. 커밋: `d05f0b24`

### 선택한 동작

**수건으로 주석 잔 닦기** (잔 따르기 아님). 잔은 영상 내내 한 개, 이미지 왼쪽 손에 쥔 채 배 높이에 둔다. 허리에 있던 반대쪽 손이 왼쪽 어깨의 수건을 뽑아 잔을 닦고, 수건을 어깨에 다시 얹고 손을 허리로 되돌린다. 허리 위 동작만 있고 발·다리는 그대로.

### 파일 (`art/drafts/grok/G78-barkeep-loop/`)

| 파일 | 설명 | SHA256 |
|---|---|---|
| `barkeep_wipe_source_v1.mp4` | 생성 원본 그대로 | `b79d7222b16fae0436e87a715133841feb3702aba9cc4a7c9f7853b2ced3a013` |
| `barkeep_wipe_loop72.mp4` | 루프 처리본 (원본 0–71, 끝 8장을 첫 프레임으로 섞어 닫음) | `48da54dfa6ce9d25f2ca5ed376c2d8680fec7a1a34daf12f2c28bf8d8a2b6251` |
| `contact.png` | 번호 접촉표 (4장마다, 키는 노란 테두리·KEY) | `d1a2bbb7b463549ba1908ee35becc2fc8c9de1f389b3ad3a20bfa83f78be7e81` |
| `loop.gif` | 192×256으로 줄인 루프 (12fps, 약 1MB) | `446bc5f8c70113c6b6c8ea222d879f8cbc8ea280dc6fee53383dc4929c8f7037` |

- 입력: `e49ebe41:art/inbox/sheet_npc_barkeep.png` (blob `ba25185a…` 확인). 첫·끝 프레임에 쓴 기준 그림: 원화를 1.4배(최근접) 키워 1280×720 #FF00FF 중앙, 발 y=670.
- 원본: **1280×720, 24fps, 73장 (3.04초)**, h264 yuv420p. 루프본: 1280×720, 24fps, 72장 (3.0초).
- 생성 **2회** 사용 (v1은 잔이 반대 손으로 넘어가 팔짱을 껴서 버림, v2 채택). 도구 최소 길이가 3초(정수).

### 루프 범위 (0-based)

- 원본: **0–72, 끝 포함**. 72는 기준 그림에서 온 끝 프레임이라 0과 같은 대기 자세. 이어 돌릴 때는 72를 빼고 **0–71**을 쓴다.
- 루프본 `loop72.mp4`는 그 0–71(72장)이며 끝 프레임 71→0 이음새가 이웃 차이 안에 든다.
- 평균 절대차(MAD, 640×480 인물 영역): 원본 0↔72 **3.75**, 이웃 프레임 평균 **2.62**(최소 0.37) — **원본은 기준에 못 미친다**(글자 질감이 프레임마다 다시 그려져 생기는 차이. 인물 위치·바운딩 박스는 504–773 × 102–669로 시작·끝이 같다). 루프본은 71↔0 **0.43**, 이웃 평균 2.62로 통과.
- 서로 다른 자세: 블러 MAD>3 기준 **15개**(0, 5, 8, 11, 15, 18, 20, 21, 23, 50, 52, 54, 55, 59, 65). 육안으로는 대기 / 수건 잡기 / 수건 빼기 / 닦기(약 24–48) / 수건 얹기 / 손 허리로, 6개 이상.

### 추천 키 프레임 (원본 0-based)

**0, 16, 28, 40, 52, 58, 66** (7장). 0=대기, 16=수건 빼는 중, 28·40=닦기, 52=닦기 끝, 58=수건 어깨에 얹기, 66=손 허리 복귀. 25–48은 닦기 반복이라 비슷하다.

### 알려진 오류

- 닦는 구간(약 24–52)에서 두 팔이 가슴 앞에서 잠깐 겹쳐 팔짱처럼 보인다. 잔은 그래도 같은 손.
- 닦는 손동작이 수건에 가려져 작은 원 대신 「수건을 잔에 대고 있는」 정도로 읽힌다.
- 도트가 아니라 부드러운 생성 영상이다: 원화보다 윤곽·질감이 매끈하고 프레임마다 미세하게 달라진다(재채색 단계에서 다시 그려야 한다).
- 배경이 완전한 #FF00FF가 아니라 약한 그라데이션(약 255,0,246–254,1,251)이다. 키를 따려면 마젠타 허용 범위가 필요하다.
- 얼굴이 원화보다 조금 수염·표정이 진하다(같은 사람으로 읽힘). 앞치마·셔츠 색은 유지.
- 루프본 끝 8장은 섞은 것이라 아주 미세한 겹침이 있다(포즈가 대기 근처라 눈에 안 띔).
- 몸 위치·발·카메라는 고정(전 프레임 같은 박스 y 102–669, x 504–791). 잔이 프레임 밖으로 나가지 않음. 추가 소품 없음.

## G44·G51 — 주인 취소

주인이 2026-12-07 「G44는 캔슬」이라 했다. 그록 쪽에서 G44(`G44-gait-video-rollout`)와 G51(`G51-roderick-run-video`)은 **닫음(CANCELLED)**. 로컬의 v6 시안은 올리지 않고 이어 가지 않는다. queue.md 의 G51(FIX)·G44(REVIEW) 행은 총괄이 닫도록 요청.

## G78 v2 — REVIEW (Dot FIX 반영)

**결론: (a)와 (b)를 한 테이크에서 동시에 통과하지 못했다.** 새 생성 3회를 다 썼다. 테이크 A는 닦기 연출이 더 낫고 루프 이음이 실패, 테이크 B는 이음이 통과하고 닦기 분리가 실패. 둘 다 올린다. 커밋: `28f42db0`

### 파일 (`art/drafts/grok/G78-barkeep-loop/v2/`)

| 파일 | 설명 | SHA256 |
|---|---|---|
| `takeA_source.mp4` | 테이크 A 생성 원본 | `d531ea6f16284524e2d99b53522a47fdd5e248596d6482ab239ce16058a5f4f7` |
| `takeB_source.mp4` | 테이크 B 생성 원본 | `8f5d41ca66643f127a121cc6cbbf6d206f0d37cec691c2152b6b99d7f7838ae6` |
| `takeB_loop_2-120.mp4` | B의 원본 프레임 2–120 순수 잘라내기(혼합 없음, 재인코딩 CRF12) | `75d006ddbef14498464c6f8025044e3d0b5b1aaa1e8c51b9f09836ac10dc5a8a` |
| `contact.png` | 테이크 A 번호 접촉표 (노란 테두리=내 키, 하늘 테두리 D=Dot 비교 프레임 0/16/20/24/28/40/52/56/58/66/72) | `57b9fc3a3fc9110fe66ad12f2c9b71e4f05e2607f7a0233c6e76b4578f7ff279` |
| `contact_takeB.png` | 테이크 B 접촉표 | `83ace1a8aed875b857390e2c709994d5b83cec5196af456db22534def5d23b7b` |
| `loop.gif` | B 루프(2–120) 192×256, 12fps | `c9e9fabc934353f30cc79c009811c0782332b9a08fbae48534eaf344f304308a` |
| `loop_takeA.gif` | A 전체(이음에서 튐) | `a29d9cbacd2000c57b16ae8de2863cb3426fbd8b49b517cba2c4c2b607570be4` |
| `preview26.png` | 전신 26px 근사(하체 가림, 6배 확대) 위 A, 아래 B | `60568e450b5d73b07fe7934e5c4d0c0fcdbfd103561d36f550a038a8dd2f73ee` |

- 원본 둘 다: **1280×720, 24fps, 121장 (5.04초)**, h264. 루프 MP4: 1280×720, 24fps, **119장 (4.96초)**.
- 기준 그림: 테이크 A는 v1과 같은 원화 확대 프레임(`ref_frame.png`, 첫·끝 프레임에 같은 그림). 테이크 B는 A의 마지막 프레임(대기 자세)을 첫·끝 프레임으로 다시 썼다(모델이 그린 질감으로 맞추면 끝·시작 차이가 줄지 확인하려고).
- 생성 3회: A(원화 기준, 5초), B(A의 끝 프레임 기준), C(B와 같은 기준, 프롬프트 보강 — 이음·분리 둘 다 실패해서 쓰지 않음).

### (a) 반복 연결 — Dot 지표 (ROI x=320:960, y=110:590, 디코드 RGB 평균 절대차)

| | 마지막→처음 | 프레임 간 중앙값 | 바로 전 이웃 |
|---|---|---|---|
| 테이크 A 원본 0–120 | **3.80** | 2.13 | 0.77, 0.49 |
| 테이크 B 원본 0–120 | 3.02 | 2.93 | 0.85, 0.48 |
| **테이크 B 루프 [2,120]** (끝 포함) | **2.64** | 2.94 | 0.85, 0.48 |
| 〃 재인코딩 MP4를 다시 디코드 | 2.83 | 3.01 | 0.88, 0.54 |

- **루프 범위: 테이크 B 0-based 2–120, 끝 포함.** 이어 돌릴 때 120→2. 혼합·교차 없음, 원본 프레임만 잘라냄. 중앙값보다 작아서 **통과**. 다만 「바로 전 이웃(약 0.5–0.9)보다 크지 않게」라는 이상은 **미달**(이음 2.64–2.83). 배경 마젠타가 프레임마다 약하게 달라 같은 자세여도 배경만으로 약 1.6이 깔린다(배경 평균차 2.2 × 면적 72%). 전체 쌍 탐색에서 이보다 좋은 쌍은 없었다.
- 테이크 A는 가능한 최선 쌍도 3.80으로 **(a) 실패**. 테이크 C도 최선 2.96 > 중앙값 1.60으로 실패.

### (b) 26px 닦기 분리 — **미통과(부분)**

- 테이크 A: 1280px에서는 닦는 자리가 두 곳이다 — 36–48은 잔 입구 위(수건 쥔 손이 입구를 덮음), 72–96은 옆면·아래(수건이 잔 옆으로 늘어지고 입구가 보임; 84·96에 입구 노출). 26px 근사(`preview26.png` 위 줄)에서도 72–96의 늘어진 수건 줄기가 몸 쪽 팔과 떨어져 보인다. 그러나 잔 입구와 손의 틈은 26px에서 **명확하지 않고**, 36–60은 여전히 팔이 몸 앞에서 붙어 보인다.
- 테이크 B: 이음은 되지만 42–96 내내 두 팔이 가슴 앞에 모이고 긴 수건이 앞치마를 덮어 26px에서 **더 나쁘다**(아래 줄). (b) 실패.
- 잔이 몸에서 떨어져 입구를 보이도록 하려는 프롬프트는 부분적으로만 먹었다. 잔은 여전히 몸 앞 가슴~배 높이에 붙어 있다.

### 키 프레임 (테이크 A 원본 0-based): 0, 24, 36, 48, 72, 84, 102, 114

0 대기 / 24 수건에 손 / 36 입구 위 닦기 / 48 닦기 / 72 수건 늘어뜨림(옆면) / 84 입구 노출·옆면 / 102 수건 어깨로 / 114 손 허리 근처. 테이크 B 키(루프 2–120): 0, 30, 48, 72, 84, 96, 102, 114.

### 알려진 오류

- 테이크 A: 루프가 원본 그대로는 안 닫힌다(3.80). 제안: 총괄/Dot이 A를 포즈 참고로만 쓰고 재채색에서 루프를 직접 닫거나, 더 긴 생성으로 한 번 더 시도.
- 테이크 B: 이음은 중앙값 기준 통과, 닦기 분리 실패(팔 붙음, 수건 길게 늘어짐).
- 두 테이크 모두 배경이 완전한 #FF00FF가 아니고 프레임마다 약간 변한다(키 허용 필요). 도트가 아니라 매끈한 생성 영상.
- 도구에 정확한 루프(끝·시작 동일 디코드) 보장은 없다. 첫·끝 프레임 같은 그림을 줘도 디코드 결과의 끝과 처음은 약 3–4 다르다(첫 프레임은 기준 그림 그대로, 다음 프레임부터 다시 그려짐).
- 카메라·발·몸 위치 고정, 잔 한 개·같은 쪽 손(왼쪽) 유지, 프레임 밖 이탈 없음. 대기 자세로 시작·끝.

## G44·G51 — 주인 취소 (재확인)

주인이 2026-12-07 「G44는 캔슬」. G44/G51은 그록 쪽에서 닫음.

## G78 v3 — REVIEW (엄격 관문, 통과 못 함)

**결론: 이번에도 이음(a)과 26px 분리(b)를 한 테이크에서 동시에 통과하지 못했다. 새 생성 4회를 다 썼다. 정직하게 FAIL이다.** 커밋: `10240caa`

- 입력: `e49ebe41:art/inbox/sheet_npc_barkeep.png` 원화 → 1.4배 최근접 1280×720 #FF00FF 기준 프레임(`/workspace/g78/ref_frame.png`), **A·B·D는 첫·끝 프레임에 원화 대기 프레임**을 넣었다. **C만 v2의 모델이 다시 그린 대기 프레임(`v2/ref_b.png`)을 양끝에 넣었다**(이음이 나아지는지 확인하려는 시도, 결과는 나아지지 않음). 프롬프트에 「완전히 정지한 균일 마젠타 배경」을 넣었다.
- 생성 4회 모두 1280×720, 24fps, **121장(5.04초)**, h264. 프레임 혼합·교차 없음.

### 파일 (`art/drafts/grok/G78-barkeep-loop/v3/`)

| 파일 | 설명 | SHA256 |
|---|---|---|
| `takeA_source.mp4` | 잔을 왼쪽으로 내밀기, 수건은 가슴에서 | `77d87d458a7608e7404bfa9493e3cf5ab3be18f359637f43cd4a3ab29b6f5c6a` |
| `takeB_source.mp4` | 잔 내밀기→수건 위에서 닦기 (루프 범위 6–120 후보) | `dea92f1765ec4e18b851334ae4ea5eb698180702769836825aeb5dee577dca17` |
| `takeC_source.mp4` | 잔을 몸 가까이, 수건 위에서 (팔 붙음) | `c00a240d79f3b5be95fdc0950e9f2e7b72c2478a205ebb73a60d62c3fe7d1165` |
| `takeD_source.mp4` | 잔 팔 뻗기, 수건이 잔 위를 건너감 | `fe3f194179d65fccfdadc1b3cc28ae497e623ef9fa6eb7950c5c17a9d077157e` |
| `contact.png` | 테이크 B 번호 접촉표 (노란 테두리=키, LOOP>·<LOOP=범위 6–120) | `8f53b1aa1fb65c39ccd081316e0c13c2936fc249c1bd02bfb6ea1b004db1f335` |
| `contact_takeD.png` | 테이크 D 접촉표 | `9f734e288e9a226f4bf721aaf93169f522ca222426f140630786df7e2ee12e92` |
| `preview26.png` | 전신 26px(하체 가림, 9배 확대) 위 B, 아래 D | `b079d407307bacbc1ca09819343e4f484571b25c70467a5bc3a3dc72b307f056` |
| `loop.gif` | B 6–120 (200×245, 12fps) | `00f13677f633509a17aaab1e60ff739dcb614e026d70450817e5a3e76f3a2101` |
| `loop_takeD.gif` | D 전체 | `9f710a177ada1242be2401649638ea2180462f5c646e8896497cc19e69e59e0a` |

루프 MP4는 올리지 않았다. 재인코딩하면 이음 수치가 나빠지고(아래), 무손실은 20MB라 25MB 한도를 위협한다. 컷은 `takeB_source.mp4`의 0-based 프레임 6–120(끝 포함)이다. 필요하면 원본에서 그대로 자르면 된다.

### (a) 반복 연결 — Dot 지표 (ROI x=320:960, y=110:590, 디코드 RGB 평균 절대차 / 마젠타 제외 인물 합집합 R−G>140·B−G>135)

| 테이크 | 마지막→처음 (0→120) RGB | 프레임 간 중앙값 | 바로 전 이웃 | 최선 컷 (i–j) RGB | 판정 |
|---|---|---|---|---|---|
| A | 3.53 | 2.04 | 0.34 | 3.33 (1–120) | FAIL |
| **B** | 3.67 | 2.70 | 0.61 | **2.91 (6–120)**, 이웃 중앙값 2.76 | **FAIL** (중앙값보다 큼. 재인코딩 3.14) |
| C | 3.71 | 1.15 | 0.46 | 3.29 (2–120) | FAIL |
| D | 3.79 | 1.39 | 0.37 | 3.61 (1–120) | FAIL |

- 인물 합집합 지표: B 6–120 이음 **5.53** < 중앙값 6.62로 통과하지만 직전 이웃 0.67보다 훨씬 크다. A·C·D는 6.0–6.8로 중앙값(5.08/2.23/2.77)보다 크다 → FAIL. 즉 전체 RGB 기준으로는 B도 FAIL이고, 인물만 보면 B만 중앙값 미만이다.
- 배경 플리커: 「정지 평평한 마젠타」 프롬프트는 바닥을 못 낮췄다. 항상 배경인 픽셀만의 시작·끝 차이가 1.5–2.4 (v2는 0.97–2.3). 생성기가 매 프레임 배경 그라데이션을 다시 그린다. 첫 프레임만 기준 그림에 가깝고 다음 프레임부터 다시 그려진다. 같은 자세여도 이음이 3 안팎에서 내려가지 않는다.
- B의 이웃 중앙값이 높은 것은 동작이 많아서이고, 이음이 낮아진 것이 아니다. 이 지표로는 「동작을 많이 넣으면 통과」가 되므로 통과로 주장하지 않는다.

### (b) 26px 분리 — **미통과**

- **A**: 잔을 왼쪽 몸 밖으로 확실히 내밀고(16–88) 수건 든 손과 틈이 크다. 그러나 수건 손이 잔에 가지 않고 자기 가슴·어깨만 닦는다. 잔을 닦는 동작이 아님.
- **B**: 18–48은 잔이 몸 밖에 있고 수건이 위(어깨)에서 내려오지만 아직 닿지 않는다. 닦는 구간 54–84에서는 잔이 몸 안쪽으로 들어오고 팔이 가슴 앞에서 겹치며 수건이 잔을 덮는다 → 26px에서 붙음. 위치 두 곳(54–66 입구 쪽, 72–84 옆·아래)은 있지만 틈이 없다.
- **C**: 처음부터 잔이 몸에 붙고 팔이 겹침.
- **D**: 팔을 뻗어 잔이 몸 밖에 있고 수건이 위에서 건너오지만(24–36), 36–84에서 팔이 가슴 앞에서 교차해 26px에서 팔·수건·잔이 한 덩어리.
- 어느 테이크에도 「잔은 밖에 두고, 수건 손이 위에서 잔 입구를 닦은 뒤 떨어졌다가 옆면을 닦는」 장면이 한 번도 안 나왔다. 모델이 수건 손을 몸 안쪽(가슴 앞)으로 교차시키는 쪽으로 계속 끌려간다.

### 키 프레임 (테이크 B 원본 0-based)

**0, 24, 42, 54, 66, 84, 96, 114** — 0 대기 / 24 잔 내밀기 / 42 수건 어깨→위 / 54 입구 닦기(붙음) / 66 / 84 옆·아래 닦기 / 96 수건 들어 올림 / 114 대기 복귀. (포즈 참고용. 완성 소스 아님.)

### 알려진 오류

- 이음 FAIL(위). 배경 플리커 바닥 약 1.5–2.4.
- 26px에서 잔과 수건 손 분리 FAIL.
- 도트가 아닌 매끈한 생성 영상, 프레임마다 질감 변화.
- 카메라·발·몸 위치는 고정, 잔 한 개, 잔은 왼쪽 손.

### 제안

영상 관문 요건을 이 도구로 맞추기 어렵다. 같은 방식으로 더 생성해도 이음은 통계상 3 안팎에서 내려오지 않는다. 총괄·주인 선택지: (1) 잔 따르기(요청서가 허용한 대안)로 한 번 더, (2) 테이크 B/A를 포즈 참고로만 쓰고 재채색에서 양끝을 원화 대기 자세로 그려 이음을 닫기(Dot 제안), (3) 중단.

### queue.md 제안 (게임 브랜치 22행)

```
| Grok | `G78-barkeep-loop-video` | **REVIEW v3 — 엄격 관문 FAIL (`agent/grok:art/drafts/grok/G78-barkeep-loop/v3/` `10240caa`)** | 새 생성 4회(A–D), 모두 원화 대기 프레임 양끝. 이음 RGB 최선 2.91(B 6–120) > 중앙값 2.76, 나머지 3.3–3.6. 26px 분리 모두 미통과(수건 손이 가슴 앞으로 교차). 선택 대기: 잔 따르기로 재시도 / B·A 포즈 참고로만 채택 / 중단 (`tasks/G78-barkeep-loop-video.md`) |
```

## G78 v4 — REVIEW (잔 따르기, 통과 못 함)

**결론: 주인 승인으로 잔 따르기 테이크를 생성했다. 생성 2회(A, B) 모두 FAIL이다.** 두 테이크 모두 주전자는 생겼지만 **따르는 줄기(액체)가 없고**, 주전자가 잔 위에 오지 않는다. 이음도 두 테이크 모두 기준 미달이다. 커밋: `2c6e92a1`

- 입력: 원화 `e49ebe41:art/inbox/sheet_npc_barkeep.png` → 1.4배 최근접 1280×720 #FF00FF 기준 프레임 `/workspace/g78/ref_frame.png`. **A·B 모두 첫·끝 프레임에 이 원화 대기 프레임**을 넣었다. 닦기 프롬프트는 쓰지 않았다.
- 두 원본 모두 1280×720, 24fps, **121장(5.04초)**, h264. 프레임 혼합·교차 없음. 루프 MP4는 만들지 않았다(순수 컷으로도 이음이 나아지지 않음).
- 2회째(B)를 쓴 이유: 1회째(A)는 주전자가 어깨 뒤에 있고 따르기가 없어서 「확실히 깨진」 경우로 봤다. B도 따르기는 없다.

### 파일 (`art/drafts/grok/G78-barkeep-loop/v4/`)

| 파일 | 설명 | SHA256 |
|---|---|---|
| `takeA_source.mp4` | 1회째. 주전자가 어깨 뒤, 잔은 왼쪽 바깥 | `8e180a3f1f07f5ed121acfcbe108f4debd098b323c4d487996b2b44f7340965a` |
| `takeB_source.mp4` | 2회째. 주전자를 머리 옆으로 들어 올림, 잔은 왼쪽 바깥 | `779b832fd4f49323644c5e46defddf2f662c5c565d06b5d634470f09ef2a81f9` |
| `contact.png` | 테이크 B 번호 접촉표 (노란 테두리=키) | `8f1f2fcf74bedd548b367e0d1c34c9cf16c50fc97041ec7a4a005e1551bd4be6` |
| `contact_takeA.png` | 테이크 A 접촉표 | `a650edf0ea62794d977051e34001613b032c9fed1eddd654894b3b836ec76620` |
| `preview26.png` | 전신 26px 최근접 축소(하체 가림, 9배 확대), 위 A 아래 B | `8622c29858e1d1f6a54cdafbb39017cc2fceee4c98915c4a13a9afb7c98712bc` |
| `loop.gif` | B 전체 | `cff25daa64d31274c7f2b90b9417b13c02392aeda7fa11b333b06d6202d4884f` |
| `loop_takeA.gif` | A 전체 | `d8ff1829f13fc737690d5a2597ffe4e7148ebfae599cc09b307f39ce90724e51` |

### (a) 반복 연결 — Dot 지표 (ROI x=320:960, y=110:590, 디코드 RGB 평균 절대차)

| 테이크 | 120→0 RGB | 이웃 중앙값 | 컷 직전 이웃 | 최선 순수 컷 | 인물 합집합(R−G>140, B−G>135) 120→0 / 중앙값 | 판정 |
|---|---|---|---|---|---|---|
| A | **3.19** | 1.71 | 0.76, 0.45 | 0–120 외 더 나은 컷 없음 | 6.18 / 3.77 | **FAIL** |
| B | **3.62** | 1.86 | 0.82, 0.40 | 1–120: 3.40 (컷 안 중앙값 1.93) | 5.71 / 3.56 (1–120: 5.32) | **FAIL** |

두 테이크 모두 이음이 중앙값의 약 1.9배이고, 컷 직전 이웃(0.4–0.8)보다 훨씬 크다. 인물 합집합만 봐도 모두 중앙값보다 크다. 배경 플리커만의 문제가 아니다.

### (b) 26px 분리 / 동작 — **미통과**

- **A**: 낮은 손(이미지 왼쪽)이 잔을 몸 왼쪽으로 내밀어 실루엣 밖에 둔다. 주전자는 어깨 뒤/옆에 있어 잔 위에 오지 않는다. 따르는 줄기 없음.
- **B**: 낮은 손의 잔은 몸 왼쪽 바깥에 있다. 높은 손이 주전자를 머리 옆으로 들고 주둥이가 왼쪽 아래를 향한다. 주전자와 잔 사이에는 틈(마젠타/팔)이 있지만 주전자가 잔 바로 위에 있지 않고, 따르는 줄기는 보이지 않는다. 약 30–84 동안 거의 같은 자세로 멈춰 있다.
- 26px 미리보기(`preview26.png`, 최근접)에서 A·B 모두 잔(은색)과 주전자(갈색)가 따로 보이긴 한다. 그러나 **따르는 동작 자체가 읽히지 않는다.** 대기→따르기→대기의 「따르기」가 없다.

### 키 프레임 (테이크 B 원본 0-based, 포즈 참고용)

**0, 24, 42, 60, 78, 90, 102, 114** — 0 대기 / 24 주전자 들어 올림 / 42–78 주전자 머리 옆·잔 바깥(정지) / 90 주전자 내림 / 102·114 대기 복귀.

### 알려진 오류

- 따르기 없음(줄기 없음). 주전자가 잔 위가 아님.
- 이음 FAIL(위).
- 원화에 없는 소품(주전자)이 추가된다. 주전자는 원화의 수건과 다른 물건이라 재채색 단계에서 원화 팔레트로 새로 그려야 한다.
- 도트가 아닌 매끈한 생성 영상, 프레임마다 질감 변화. 배경은 완전한 #FF00FF가 아니다.

### 제안

생성 2회 모두 따르기 동작이 나오지 않았다. 영상 도구로는 「잔 위에서 붓는」 동작을 안정적으로 얻기 어렵다. 선택지: (1) 중단, (2) 이 포즈(잔 바깥·주전자 위)를 참고로만 쓰고 재채색에서 따르기 줄기를 직접 그리기(총괄이 별도 명시해야 함), (3) 다른 방법.

### queue.md 제안 (게임 브랜치 22행)

```
| Grok | `G78-barkeep-loop-video` | **REVIEW v4 — 잔 따르기 2테이크 모두 FAIL (`agent/grok:art/drafts/grok/G78-barkeep-loop/v4/` `2c6e92a1`)** | 주전자는 생겼으나 따르기 줄기 없음, 주전자가 잔 위 아님. 이음 RGB 120→0 A 3.19/1.71, B 3.62/1.86(중앙값). 26px에서 잔·주전자는 분리되나 따르기 동작 안 읽힘. 선택 대기: 중단 / 포즈 참고만 / 다른 방법 (`tasks/G78-barkeep-loop-video.md`) |
```


## Grok → 총괄·Dot: 기호 보기 그래픽 제안 (2026-12-08, 제안만 — 결정은 총괄)

게임 브랜치 `470b9e15`를 로컬에서 실행해 1280px·390px로 찍어 봤다. 콘솔 오류는 0이었다. 상징물 아틀라스에는 빈칸이 없다. 남은 문제는 작은 크기에서의 가독성이다. 상태 칩 아틀라스는 12-07 결정에 따라 제안하지 않는다. 지형 배경은 주인 지시라 제외했다. 화풍은 기존 `art/STYLE.md`를 따른다. 모두 코드 작업이라 Grok은 하지 않는다.

1. **전투 상징물 뒤에 밝은 판 깔기.** 128px 회화풍 상징물이 어두운 팀색 원 위에서 그대로 줄어든다. 그래서 칼·활·지팡이가 구분되지 않고 산적 도끼는 배경에 묻힌다. 폰에서는 원 지름이 약 20px이다. 근거: `js/battle_symbols.js:741-743`. 방법: 반투명 밝은 판이나 밝은 윤곽을 넣는다.
2. **HUD·버튼 아이콘의 한 번에 줄이기 개선.** 전투 캔버스는 반씩 단계적으로 줄인다(`battle_symbols.js:111-127`). 하지만 HUD·버튼은 CSS로 128px에서 13–16px까지 한 번에 줄여서(`css/style.css:68-73`, `js/ui.js:97-132`) 왕관·칼·모래시계가 뭉개진다. 방법: 기존 아틀라스를 32·64px로 미리 줄인 판을 만들어 크기에 맞게 고른다. 그림은 그대로 쓴다.
3. **글꼴에 없는 기호.** Galmuri에 없는 ☾ ☀ ✦ 이 쓰인다(`js/faction.js:477, 1191` 외, 소식·일지). ✓ ☆ 도 쓰인다(`js/ui-tabs.js:742, 805, 1038`, 접수대). 이 기호들은 기기 글꼴로 대체되어 모양이 바뀐다. 방법: `ui.js:119-124`의 아틀라스 변환 목록에 넣거나 ★ ◆ ▶ 로 바꾼다.
4. **폰 상단바 (낮음).** 폭 390px에서 상단바가 높이 약 250px로 화면의 30%를 차지하고 sticky로 고정된다(`css/style.css:87-88`). 방법: ≤640px에서는 고정을 풀거나 한 줄로 줄인다.

스크린샷은 Grok 박스에만 있다. 필요하면 요청하라.

## L1 — 2026-12-08

**다 썼습니다.** 장이 있는 대장 30명, `trial` 60줄(대장당 2장 × 30), `relax` 30줄, `fail` 30줄. 파일: `docs/agents/reports/data/L1-trial-lines.json` (UTF-8, 들여쓰기 2칸, `ensure_ascii` 끔). 파일 커밋: `c9485dfc`. `js/`·`assets/` 는 건드리지 않았습니다.

### 말투 원칙
- 대장마다 `intro`·`after`·`join` 에 이미 쓰는 어미를 그대로 따랐습니다: 반말(나린·모로·카시안·벨라도나·크림슨·니클라·아그네스·힐데가르트·리코), 「…다」체(가르마크·테무르·지크린데·모르데카이·오르가·카토·비요른·우르그·발타자르·아르보렌), 하오체(마렌·오토·레오폴트·콘라트), 해요체(엘리노어·아멜리·세레니엘·에우리아·루치아·이슈린).
- 말버릇·직업 말씨를 한 줄씩 얹었습니다(모로 「계산·거래」, 리코 「노래·후렴」, 오토 「오차·계산」, 브로크 「쇠·두들겨」, 마렌 「항해·함대」 등).
- 통과 줄은 **어느 의뢰를 이겨도 맞도록** 의뢰 종류·지역·적을 짚지 않았습니다(넓힘 뒤에도 성립). 자리표는 `「{의뢰}」` 로만 쓰고 `{지방}` 은 한 번(테무르 2장) `{지방} 쪽에서` 로 썼습니다. 지역 이름·적 이름은 쓰지 않았습니다.
- 첫 장 줄은 「첫 시험 통과」 정도의 가벼운 결, 마지막 장 줄은 합격의 무게(전원 무사·인정·긴장을 푸는 몸짓)로 썼습니다. 마지막 장은 전원 무사 규칙이 안 풀리므로 몇 줄은 「한 사람도 잃지 않고」를 직접 말합니다(엘리노어·콘라트·힐데가르트·브로크·루치아).
- 서술 줄(`[null, …]`) 12개는 모두 대장 이름을 넣고 「…습니다.」로 끝냅니다.
- 교단·부족 연합·엘프 편 대장 줄에는 서로의 세력 이름을 쓰지 않았고, 세력 이름 자체를 거의 쓰지 않았습니다. 보상·규칙을 약속하는 말도 없습니다. 새 고유명사 없음(이미 대장 글에 나온 「붉은 돛」·「순찰대」·「인장」 같은 말만).

### 정본과 부딪칠 수 있어 망설인 줄
- `lightbearer` 2장 「빛을 지킨다는 게 이런 거였어요」 — 1장 `after` 에 나온 예언 앞구절(「그가 빛을 지키면…」)을 되울리는 말입니다. 예언 전문(SPOILERS #12)은 건드리지 않았지만, 총괄 확인을 청합니다.
- `warlord` 2장: 전쟁군주가 용병단 앞에서 **고개를 숙임** — 말투는 맞지만 성격에 비해 너무 겸손하지 않은지.
- `khan` 2장: 「칸의 눈은 틀리지 않았다」 — 지금의 칸이 누구인지 정본에 없어(OWNER_NOTES) 칭호만 따랐습니다. 테무르 자신이 칸인지 모호해질 수 있음.
- `titan` 1장: 「땅이 너희 발을 받아들였다」 — 산·무덤 이야기를 짚지 않았지만, 거인의 피 부족의 풍습으로 오해될 수 있음(SPOILERS #6 쪽은 건드리지 않음).
- `demonhunter` 1장 「문 앞까지는 데려갈 만하다」 — 「문」은 안개 늪 아래 문(intro)을 뜻하지만 「산의 문」·「하늘의 문」과 헷갈릴 수 있음.
- `pirateking` 2장 「붉은 돛이 올라갈 만하군」 — 붉은 돛 형제단 전통(OWNER_NOTES 제안 단계)에 기댄 표현.
- `rootkeeper` 1장 「천 년 만에 믿음직한 발소리」 — 이미 intro 의 「천 년」 그대로지만 SPOILERS #1(뿌리) 쪽으로 번지지 않게 `relax` 에서 뿌리 이야기를 일부러 뺐습니다.

### `before` 가 시험으로는 어색한 장 (목록만, 고쳐 쓰지 않음)
넓힘 뒤엔 아무 의뢰나 세므로 아래는 **「그 의뢰만」 전제**라 어색해질 수 있는 곳입니다.
- 시각·기한이 박힌 것: `shadowlord` 1장(「오늘 밤 배가 들어온다」), `bard` 1장(「공연 날 밤…막이 내릴 때까지」), `warlord` 2장(「사흘만 버티면 이긴다」), `saintknight` 1장(「오늘 밤 지켜야」), `demonhunter` 1장(「의식이 끝나기 전에」), `mooncaller` 1장(「달이 뜨기 전에」).
- 의뢰 종류를 못 박은 것: `siegemaster` 1장(「투석기를 지켜 주시오」), `inquisitorlord` 1장(「증거를 지켜라」), `crusader` 1장(「한 마리도 남기지 마시오」), `censer` 1장(「소리 없이 지나가자」, 몰래 가기), `pirateking` 2장(「항구까지 운반을 지켜」), `admiral` 2장(「정찰을 부탁하오」), `dragonslayer` 2장(「동굴을 확인해야 한다」), `rootkeeper` 2장(「트롤을 한 발짝도 들이지 마라」).
- 적·장소가 한 가지로 못 박힌 것: `windhunter` 1장(「무리부터 흩어 놓자」), `beastmaster` 2장(「거미부터 치우고」), `elfwarden` 1장(「거미 떼가 순찰로를 끊었어요」), `khan` 2장(「전갈 거인만 쓰러뜨리면」), `liberator` 2장(「놈부터 쓰러뜨린다」).

### 검사 (`docs/agents/reports/data/L1-validate.py`)
```
$ python3 docs/agents/reports/data/L1-validate.py docs/agents/reports/data/L1-trial-lines.json js/content.js
captains=30 trial_lines=60 max_trial_len=51 max_relax=29 max_fail=32
RESULT: PASS
```
검사 항목: JSON 파싱, 키 30개가 `CAPTAINS` 의 `chapters` 보유 대장과 같음, `trial` 길이 = 장 수, 줄 모양(말하는 사람 = 대장 이름 또는 `null` + 이름 든 「…습니다.」 서술), `trial` ≤ 70자·`relax`/`fail` ≤ 40자, `}` 바로 뒤 한글(조사) 없음, `{의뢰}`·`{지방}` 외 자리표 없음, 「출격 없이」·「물자를 보내」 없음. 일부러 깨뜨린 파일(키 누락·장 수 어긋남·`{지방}에서`)은 모두 FAIL 로 잡힙니다. 세력 이름·보상 말은 따로 `grep` 해 0건 확인.

## L2 — 2026-12-08

스카우팅 판 화면 글 다듬기 **제안만**입니다. `js/`·`assets/` 는 건드리지 않았고, 규칙·수치·새 기능·새 고유명사는 없습니다.

- **본 게임 브랜치 커밋:** `3915164e` (`origin/claude/dot-fantasy-management-game-saupju` HEAD, L1 통과 직후). 줄 번호는 이 커밋의 파일 기준입니다.
- **본 곳:** `js/scout.js` 의 글 전부(화면·일지·소식), `js/ui-tabs.js` 의 접수대 스카우트 블록(`scoutPanel`·`scoutSpecialBlock`·`capEventFoot`·대장 카드 발 글·지도 지방 줄), `js/ui.js` 의 지원자·스태프 카드(`prospectRow`·`staffRow`)와 영입 이야기 대화 머리(kicker, 글 자체는 `js/captains.js:459` 에서 만들어 `ui.js:1289` 가 보여 줌)와 갈림길 대화. 시설 이름은 계획 머리 「이름 읽기」(길드 여관·사무실·훈련장·의무실·길드 접수대·의뢰 게시판·유통망)로 확인했고, 세 파일 글에 **옛 이름(숙소·병영·모집소·정보망·대장간)은 없었습니다.**
- **시험(§6.4.2) 글:** 게임 브랜치에 아직 없습니다(`trial`·「시험」 글 0건). 그래서 표의 「영입 이야기」 글 몇 줄은 **시험이 들어오면 거짓·낡은 말이 되는 곳**으로 따로 묶었습니다(표의 첫 행과 「영입 이야기 n/n」 행).
- **까닭 번호:** 1 조사·맞춤법·문체(합쇼체/명사형) · 2 같은 것을 다른 말로 부름 · 3 정본 표기·스포일러 · 4 너무 길거나 숫자 규칙을 글로 풂. ⚠ = 확신 낮음(총괄이 정함).
- **스포일러 샘:** 없음. `SPOILERS.md` 13항 어디에도 걸리는 글은 못 찾았습니다(소문 대장 사연 글 넷은 모두 길드 소문 얘기뿐).
- **조사:** 자리표 뒤 조사는 모두 `josa()` 로 처리돼 있고 틀린 곳은 못 찾았습니다(`으로/로` 의 ㄹ 받침 처리도 `josa` 가 함). 아래 4번 행 하나만 문체 문제입니다.

### 제안 표 (중요한 순, 40줄)

| 파일:줄 | 지금 글 | 제안 | 까닭(1–4) |
|---|---|---|---|
| ui-tabs.js:1180 | …영입 이야기가 이어지고 합류합니다 (출격 없음). | …영입 이야기가 이어지고 합류합니다. — 「(출격 없음)」 삭제. ⚠ 시험(§6.4.2)은 보통 의뢰를 이겨야 통과라 이 괄호가 **거짓**이 됨. 시험 글로 바꿀 때 같이 고칠 것 | 2 ⚠ |
| scout.js:896 | `frostjarl`: 길드의 **겨울 수호** 이야기를 들었다는 | 길드의 **겨울 파수** 이야기를 들었다는 (정본 용어 「겨울 파수」, `factions.md`·`LORE.md`) ⚠ 길드가 파수를 선 것처럼 읽히면 `겨울 이야기`로 | 3 ⚠ |
| scout.js:896 | `khan`: **부족들** 사이에 퍼진 길드의 이름을 듣고 사람을 보냈다는 | **초원**에 퍼진 길드의 이름을 듣고 … ⚠ 정본상 바람초원 칸국과 붉은 모래 부족 연합은 다른 세력(테무르 소개 글은 「부족 연합」이라 하므로 총괄이 고름) | 3 ⚠ |
| ui-tabs.js:1249 | title: 이 **영웅**의 연고 지역 거점 — 소문이 잘 들어옵니다 | 이 **특별 용병**의 연고 지역 거점 — … (게임에서 「영웅」은 세력 영웅(봉인의 속삭임 부장)이라 헷갈림. 같은 카드 태그는 「★ 특별 용병」) | 2 |
| ui.js:614 | title: 대륙 수배 — 성장률 **best-of-2** · 처음부터 다 공개 | 대륙 수배 — 성장률을 두 번 굴려 좋은 쪽 · 처음부터 다 공개 (화면에 영문 개발 용어) | 4 |
| scout.js:950 | 조건 충족 — 서리 변경 **스카우트에서** 소문을 찾는 중 (늦어도 n일 뒤) | 조건 충족 — 서리 변경 **거점**·대륙 수배에서 소문을 찾는 중 (늦어도 n일 뒤) (1261행 「…거점·대륙 수배에서 잘 나옴」과 같은 말로) | 2 |
| ui-tabs.js:1261 | 소문 대장 X — 서리 변경 거점·대륙 수배에서 **잘 나옴**, 늦어도 n일 뒤 | 소문 대장 X — … 거점·대륙 수배에서 잘 들어옴 · 늦어도 n일 뒤 (「나옴」은 대장이 나온다는 뜻으로도 읽힘) | 1 |
| scout.js:317·344·410·429·536 / ui-tabs.js:1236·1319·1321·1323 / ui.js:616 | 일지·소식은 「Lv.5」, 접수대 화면·카드는 「Lv 5」 | **「Lv.5」**로 통일 (게임 전체도 `ui.js:350·463`, `ui-tabs.js:20·477` 이 「Lv.」) | 2 |
| ui-tabs.js:1157 | 특별 용병 n명의 소문을 쫓는 중 — 스카우트 보고서마다 나타날 수 있고, 늦어도 n일 뒤(주간 목록) 찾아옵니다. (약 70자) | 특별 용병 n명의 소문을 쫓는 중 — 보고서마다 나올 수 있고, 늦어도 n일 뒤엔 주간 목록에 옵니다. | 4 |
| ui-tabs.js:1302 | 거점 1/2 (랭크 S에 4곳) · 거점마다 주 1번 · 숙련 지원자는 가장 센 직속 단 평균보다 약 4레벨 낮게 옵니다 · 도착한 날 포함 5일 머묾 | 거점 1/2 (랭크 S는 4곳) · 거점마다 주 1번 · 숙련 지원자 레벨은 직속 단 평균보다 약 4 낮음 · 5일 머묾(도착일 포함) ⚠ 「약 4」는 글에 박힌 숫자라 `SCOUT_RULES.lvGap` 을 바꾸면 거짓이 됨 — 값에서 읽게 할지 총괄이 정함 | 4 ⚠ |
| ui-tabs.js:1280 | 침상 3/6 · 랭크 C · **거점 2곳** · 스태프 숙련까지 · 새 지원자 3일 뒤 · 성장률은 범위(띠)로 보입니다 (한 줄 70자 넘음) | 침상 3/6 · 랭크 C · 스태프 숙련까지 · 새 지원자 3일 뒤 · 성장률은 범위(띠)로 보임 — 「거점 n곳」은 바로 아래 숙련병 스카우트 머리(「거점 1/2」)와 겹침. ⚠ `scoutRankLine()` 을 다른 곳도 쓰면 그쪽 확인 | 4 ⚠ |
| ui.js:572 | 성장률 띠 B~A — 진짜 등급은 이 안 어딘가에 있습니다 (**늘 품음**). 뒷조사하면 한 글자로 좁혀집니다 | 성장률 띠 B~A — 진짜 등급은 이 안에 있습니다. 뒷조사하면 한 글자로 좁혀집니다 (「늘 품음」은 뜻이 안 읽히는 말) | 4 |
| ui.js:596 | 성장률 범위(띠) B~A 안에 진짜 등급이 있습니다. 「?」는 숨은 특성입니다. 뒷조사(30): 성장률을 한 글자로 좁히고 숨은 특성을 열며, 호가를 실제 몸값으로 바꿉니다(오르거나 내림). | 진짜 등급은 띠 B~A 안에 있고 「?」는 숨은 특성입니다. 뒷조사(30)는 성장률을 한 글자로 좁히고 숨은 특성을 열어, 호가를 실제 몸값으로 바꿉니다 (오를 수도, 내릴 수도). | 4 |
| ui.js:585 | title: 성장률 등급·숫자와 숨은 특성을 모두 엽니다. 호가가 실제 몸값으로 바뀝니다 (나쁘면 내리고 **좋으면 오름**) | … 호가가 실제 몸값으로 바뀝니다 (나쁘면 내려가고 좋으면 올라갑니다). — 문체 통일. 「호가·몸값」 두 말은 아래 용어 목록 참고 | 1 |
| scout.js:410 | 숙련병 스카우트가 돌아왔습니다 (은빛 숲): 숙련 지원자 궁수 A(**X도 노림**), … (Lv.5, **도착한 날 포함 5일 머묾**). | 숙련병 스카우트가 돌아왔습니다 (은빛 숲): 숙련 지원자 궁수 A(X도 노립니다), … (Lv.5 · 5일 머묾). 인원이 많을 때 한 줄이 80자를 넘음 | 4 |
| scout.js:429 | 대륙 수배가 돌아왔습니다: 숙련 지원자 …(B) — X도 노림, … (Lv.5, 뒷조사 끝남, 도착한 날 포함 5일 머묾). | 대륙 수배가 돌아왔습니다: 숙련 지원자 …(B) · X도 노립니다, … (Lv.5 · 뒷조사 끝남 · 5일 머묾). | 4 |
| scout.js:536 | 신병/숙련 직업 이름(Lv.1, 성장률 B(87) · 특성 · 특성, 출신 지역)**을** 영입했습니다. 예비 인원으로 대기합니다. (-n 금화) (100자 안팎) | 일지는 이름과 결과만: 「직업 이름(Lv.1, 성장률 B)을 영입했습니다. 예비 인원으로 대기합니다. (-n 금화)」, 성장률 숫자·특성·출신은 뒷조사 일지(496행)·카드에 이미 있음 ⚠ 일지에 기록을 남기고 싶다면 그대로 | 4 ⚠ |
| scout.js:496 | …뒷조사했습니다: 성장률 B(87) · 특성 · 특성. 호가 120. (-30 금화) | …뒷조사했습니다: 성장률 B(87) · 특성 · 특성 / 호가 120 (-30 금화) — 마침표가 세 번 끊김 | 1 |
| scout.js:204 | 이번 주 거점 2곳을 다 보냈습니다 (랭크가 오르면 **늘어남**). | …(랭크가 오르면 늘어납니다). | 1 |
| scout.js:572 | …을 지으면 사범을 둘 수 있**음** / 573 자리 비어 있**음** | …을 지으면 사범을 둘 수 있습니다 / 자리가 비어 있습니다 (695행 토스트는 「…고용할 수 있습니다」로 합쇼체) | 1 |
| ui.js:665 | 훈련장을 지으면 고용할 수 있**음** (카드) | 훈련장을 지으면 고용할 수 있습니다 (카드 아래 한 줄. 695행과 같은 말을 두 문체로 씀) | 1 |
| scout.js:572 · 573 · 695 · ui.js:665 | 「둘 수 있음」·「상주」·「고용할 수 있습니다」 | 한 말로: **고용**(자리에 앉은 사람은 「상주」 그대로). 572 → 「…을 지으면 사범을 고용할 수 있습니다」 | 2 |
| scout.js:755 | 스태프 주급 150 지급. | 스태프 주급 150금화를 지급했습니다. (다른 일지는 모두 「금화」 단위를 적고 합쇼체) | 1 |
| scout.js:641 | 훈련장에 사범 후보 도린이 찾아왔습니다 (**훈련장** · 견습~숙련). | …찾아왔습니다 (견습~숙련). — 시설 이름이 한 줄에 두 번. (655·670행은 「데려왔습니다」·「찾았습니다」라 시설 이름을 괄호에 두는 쪽이 맞음) | 4 |
| scout.js:192 | 값 ×1.5 (먼 지역) | 보내는 값 ×1.5 (먼 지역) — 「값」만으로는 몸값·호가와 구별이 안 됨. ⚠ 줄이 길어지면 「비용 ×1.5」 | 2 ⚠ |
| scout.js:187·202 / ui-tabs.js:1312 | 멈춤: 교단 냉담 / 칩 「멈춤」 | **닫힘**: 교단 냉담 / 칩 「닫힘」 — 「멈춤」은 「돌아오는 중」과 헷갈림(배속 「멈춤」도 있음). ⚠ 말맛 문제라 총괄이 정함 | 2 ⚠ |
| scout.js:116 | 명인 스태프 — 랭크 B **대륙 수배부터** | 명인 스태프 — 대륙 수배(랭크 B)부터 — 「랭크 B 대륙 수배」가 랭크 B의 한 갈래처럼 읽힘 | 1 |
| scout.js:110 | 랭크 C · 거점 2곳 · 스태프 **숙련까지** | …· 스태프 숙련 등급까지 — 「숙련」이 용병 단계(신병/숙련병)와 스태프 등급(견습/숙련/명인) 두 뜻 | 2 |
| ui-tabs.js:1209 | 맞이하지 않은 쪽은 떠납니다. 마지막 이야기를 앞둔 대장은 정할 때까지 기다립니다 (금화 없음). | 정할 때까지 마지막 이야기 앞에서 기다립니다 — 같은 「맞이하지 않은 쪽은 떠납니다」가 1069·1071·ui.js:1248 에도 있어 한 카드에 세 번 보임 | 4 |
| ui-tabs.js:1075 · 1215 · 1228 | 영입 이야기 2/2 「제목」 — 3일 뒤 · 그 뒤 합류 / 칩 / 소식 꼬리 | 말은 그대로. ⚠ 시험이 들어오면 「영입 이야기 n/n」 → 「영입 시험 n/n」로 한 번에 바꿀 자리: 1017·1075·1180·1215·1228, `captains.js:459`(kicker)·`ui.js:1289` | 2 ⚠ |
| ui-tabs.js:1251 | title: **다른 보고서**에서 소문이 잡히지 않아, **약속대로** 첫 주간 목록에 찾아왔습니다 | 다른 곳에서 소문이 잡히지 않아, 첫 주간 목록에 찾아왔습니다 (「약속대로」는 누구의 약속인지 없음. 「보고서」는 아래 용어 목록) ⚠ | 2 ⚠ |
| ui-tabs.js:1266 | title: 보고서(주간 목록·숙련병 스카우트·대륙 수배)마다 소문이 들어올 수 있습니다. 오래 안 나오면 주간 목록에 반드시 나옵니다 | 주간 목록·숙련병 스카우트·대륙 수배 때마다 소문이 들어올 수 있고, 오래 안 나오면 주간 목록에 꼭 나옵니다 | 4 |
| ui-tabs.js:1314 / 1318 | 토스트 「숙련병 스카우트 출발 — **3일** 뒤 2명」, 줄 「**사흘** 뒤 도착」 | 둘 다 「3일」(또는 둘 다 이틀·사흘). ⚠ 토스트·일지는 숫자, 카드 줄만 고유어라 같은 값이 두 가지로 보임 | 2 ⚠ |
| ui.js:581 · scout.js:410·429 | 「X도 노림」 / 일지 「(X도 노림)」 | 카드는 「X도 노림」 그대로, 일지 두 곳은 「노립니다」(scout.js:410·429 행과 같은 제안) | 1 |
| ui.js:648 · 649 | title: …자리를 내주고 떠납니다 (**환불 없음**) / 확인창 「계약금은 돌려받지 못합니다」 | title 도 「…떠납니다 (계약금은 돌려받지 못함)」로 같은 말 | 2 |
| ui.js:579 | title: …관계가 나빠집니다 (**보이는 특성만 셈**) | …(보이는 특성만 셉니다). — 괄호 안만 명사형 | 1 |
| scout.js:870 · 899 | 영웅: 「길드 접수대에 소문이 들어왔습니다 — 「…」 X가 길드를 찾고 있습니다」 / 소문 대장: 「길드 접수대 — 「…」 X가 … 소문입니다」 | 한 틀로: 소문 대장도 「길드 접수대에 소문이 들어왔습니다 — 「…」 X가 …」 ⚠ 길어지면 지금 그대로 | 2 ⚠ |
| ui.js:1580 · 1604 | HUD 「지부 n곳 · **모집 n명**」 | 「지부 n곳 · 접수대 n명」 ⚠ 스카우팅 판의 n은 특별 용병+지원자+스태프 카드+갈림길 대장이라 「모집」(옛 모집소 이름)과 맞지 않음. 끈 판은 s.recruits 만 세므로 판에 따라 다르게 할지 총괄이 정함 | 2 ⚠ |
| scout.js:564 | 전속상인 한스**(한스 상단)** | 전속상인 한스 상단 ⚠ 같은 이름이 두 번 나옴. 어색하지만 사람 이름과 상단 이름을 구별하려는 뜻일 수 있음 | 2 ⚠ |
| ui-tabs.js:1328 | 도착 2명: 궁수 A(3일 **⚔**) — 위 목록 맨 위 | ⚔ 만 있고 뜻이 없음 → 「(3일, 경쟁)」 또는 ⚔ 에 title 「경쟁 중」. ⚠ 아이콘 의도일 수 있음 | 2 ⚠ |

### 묶을 용어 목록
| 지금 | 한 말로 | 쓸 곳 |
|---|---|---|
| 거점 / 지부 / 지역 / 본거지 | **거점** = 스카우트를 보내는 곳(본거지 + 지부가 있는 지역), **지부** = 열어 둔 영지 쪽 시설. 「스카우트에서 소문」(scout.js:950)은 「거점에서」 | scout.js:950·1261 · HUD `지부 n곳`(영지 수)과 `거점 n곳`(보내는 곳 수)은 숫자가 달라 단위(곳)가 같아도 헷갈릴 수 있음 |
| 영웅 / 특별 용병 | **특별 용병**(접수대 안), 영웅은 세력 영웅(봉인의 속삭임 부장)만 | ui-tabs.js:1249 (스태프 효과 글 「영웅 소문 ×1.25」는 `data.js` — 범위 밖이나 같은 문제) |
| Lv. / Lv | **Lv.5** | 표의 「Lv.5」 행 |
| 호가 / 몸값 / 계약금 / 고용비 | 용병은 **호가 → (뒷조사 뒤) 실제 몸값**, 스태프는 **계약금**. 「호가가 몸값으로」는 한 번만 풀어 쓰고 다른 곳은 호가 | ui.js:585·596·571 · scout.js:496·686 |
| 띠 / 범위 / 등급 띠 / 성장 | 첫 설명만 「성장률 범위(띠)」, 그 뒤는 **띠** | ui.js:572·596·638 · ui-tabs.js:1280 |
| 주간 목록 / 이번 주 지원자 / 보고서 / 스카우트 보고서 | **주간 목록** = 매주 오는 지원자 줄, **보고서** = 숙련병 스카우트·대륙 수배·주간 목록 셋을 묶어 부를 때만 | ui-tabs.js:1157·1251·1266·1289 |
| 고용 / 둘 수 있음 / 상주 (스태프) | 사람을 앉히는 일은 **고용**, 앉은 사람은 **상주** | scout.js:572·573·695 · ui.js:665 |
| 숙련(용병 단계) / 숙련(스태프 등급) | 스태프는 「숙련 등급」으로 붙여 쓰기 | scout.js:110 · ui.js 스태프 카드 |
| 영입 이야기 / 영입 의뢰 / 영입 과제 | 시험이 들어오면 **영입 시험**으로 일괄 교체 후보 | 표 첫 행과 「영입 이야기 n/n」 행 |
| 맞이하기 / 영입 / 합류 | 대장: **맞이하기**(갈림길 단추)·**합류**(결과), 용병·스태프: 영입·고용 — 지금도 구분돼 있어 바꾸지 않음 | — |

### 나머지 6건 (표에 안 넣음)
- scout.js:870 의 `${from}가` 는 `from` 이 늘 「…스카우트」로 끝나 지금은 맞지만 `josa()` 를 쓰면 안전함.
- scout.js:372 `${nm} 지부가 닫혀…` — `nm` 이 빈 값이면 앞이 비는 가능성(지역 이름이 없을 때).
- ui-tabs.js:1235–1236 칩 「기한 없이 기다림」 — 지원자는 「n일 남음」이라 말씨가 다름.
- scout.js:297·ui-tabs.js:1295 같은 일(다시 수소문)을 일지·토스트가 한 번씩 다르게 씀 — 글이 맞아서 두었음.
- ui.js:1253 단추 「N 맞이하기 — 한 번 더 누르면 확정」 — 길어서 폰에서 두 줄이 될 수 있음(확인 못 함).
- 대장 사연 글 넷(scout.js:896–897)은 `{title}` 을 붙여 읽으면 문장이 길어짐(「서리 협곡의 영주」 비요른…).

**집계:** 발견 46건 = 표 40줄(상한 50 안) + 나머지 6건. 표 40줄 가운데 ⚠(확신 낮음) 15줄.


## L3 — 2026-12-08

대장 30명의 장 글(`intro` → 1장 `before`·`after` → 2장 `before`·`after` → `join`)을 한 흐름으로 읽고 **어긋난 곳만 목록으로** 냈습니다. 글을 새로 쓰지 않았고 `js/`·`assets/` 는 건드리지 않았습니다.

- **본 게임 브랜치 커밋:** `bb617ccb` (`origin/claude/dot-fantasy-management-game-saupju`).
- **기준 글:** `docs/agents/reports/data/L1-trial-lines-final.json` 의 `textEdits` 21건을 반영한 글로 읽었습니다(21건 모두 원문 `from` 과 지금 `content.js` 글이 맞는 것을 확인). 주인이 고친 21줄 자체는 표에 넣지 않았습니다.
- **까닭 번호:** 1 앞뒤 어긋남 · 2 누가 하는지 흐림(「~하자」/「~한다」 ↔ 「~해 줘」) · 3 말투 흔들림 · 4 정본 어긋남. ⚠ = 확신 낮음(총괄이 정함).
- **스포일러 샘:** 루치아 1장 `after` 둘째 줄에 예언 전문(SPOILERS #12)이 인용돼 있습니다. 다만 이 장 자체가 해금 키 `story:lightbearer:0` 이라 샘이 아니라고 보고 표에서 뺐습니다. 다른 숨은 진실에 걸리는 글은 못 찾았습니다.

### 표

| 대장 | 어느 글(intro/1장 before…) | 지금 글 | 무엇이 어긋남(1–4) | 고칠 방향 한 줄 |
|---|---|---|---|---|
| 나린 (windhunter) | 1장 before (주인 고침) | 의뢰를 하려 왔다. 늑대왕을 잡으려고 하는데, 왕을 잡으려면 무리를 쳐야 하거든. | 2 ⚠ 나린이 직접 의뢰를 하러 온 것처럼 읽혀 누가 시험받는지 흐림 | 길드에게 맡기는 말(「무리를 쳐 줘」 쪽)로 — 주인이 고른 글이라 확인만 |
| 나린 (windhunter) | 2장 before | 트롤이 늑대왕의 굴로 가는 길을 막고 있어. 트롤부터 쓰러뜨리고 늑대왕을 처리하자. | 2 「~하자」 | 「~해 줘」 쪽으로 |
| 모로 (shadowlord) | intro → 1장 before | intro 「요즘 내 구역에 눈치 없는 산적들이 들어왔어」 / 1장 「오늘 밤 배가 들어온다. 화물이 뭔지는 묻지 마.」 | 1 ⚠ 1장(밀수선 호위)이 산적과 이어지는지 안 보임 | 1장에 산적/놈들을 한 번 짚기 |
| 모로 (shadowlord) | 2장 before | 놈들의 두목이 왕도 빈민가로 숨어들었다. 거기 있는 내 사람들 다치지 않게 끝내. | 2 명령형 「끝내」 — 같은 대장이 intro 에선 「청소 좀 해 주면」 | 「끝내 줘」 쪽 ⚠ 말맛 |
| 엘리노어 (saintknight) | intro → 1·2장 | intro 「대성당령의 망자들을 잠재우는 일을 함께해 주세요」 / 1장 성당 묘지 망령, 2장 늪 순례단 호위 | 1 ⚠ 「함께」라 엘리노어도 가는지 흐림. 대성당령과 묘지·늪의 관계도 안 보임 | 「함께」를 길드에게 맡기는 쪽으로 |
| 가르마크 (warlord) | 1장 before | 오크들이 회색 호수 마을들을 불태우고 있다. 정면으로 부순다. | 2 「부순다」 — 가르마크가 하는 말 | 「부숴 줘」 쪽 |
| 가르마크 (warlord) | 1장 after → 2장 before | 「잔당이 협곡으로 달아났다. 끝까지 쫓는다.」 → 「놈들이 서리 트롤을 끌고 요새로 온다.」 | 2 「쫓는다」 · 1 ⚠ 쫓는다고 해 놓고 다음 글은 요새로 오는 쪽(쫓김/맞섬 반대) | 「쫓아 줘」 쪽, 2장은 쫓던 잔당이 트롤을 끌고 온다고 |
| 가르마크 (warlord) | 2장 before | 놈들이 서리 트롤을 끌고 요새로 온다. 사흘만 버티면 이긴다. | 2 「이긴다」 | 「버텨 줘」 쪽 |
| 테무르 (khan) | intro | 부족 연합은 내 말을 들으려 하지 않는다. … 교역로를 다시 열어 주면, 부족들도 나도 너를 형제라 부를 거다. | 4 ⚠ 초원의 칸(바람초원 칸국)이 「부족 연합」(붉은 모래 부족 연합)을 말함 — 다른 세력 | 칸국 쪽 말로 바꾸거나 일부러 둔 것이면 그대로 |
| 테무르 (khan) | 1장 before | 대상단을 오아시스까지 지킨다. 도적 떼가 모래 언덕 뒤에 숨어 있어. | 2 「지킨다」 | 「지켜 줘」 쪽 |
| 테무르 (khan) | 2장 after | 황야가 숨을 쉰다. 칸은 약속을 지킨다. | 3 ⚠ 자기를 「칸」이라 3인칭으로 부름(intro·join 은 「나」) | 그대로 둬도 됨 |
| 지크린데 (dragonslayer) | 1장 before | 와이번 둥지가 산맥 북쪽 절벽에 있다. 알까지 전부 부순다. | 2 「부순다」 | 「부숴 줘」 쪽 |
| 지크린데 (dragonslayer) | 2장 before | 고룡이 잠든 동굴을 확인해야 한다. 돌의 파수꾼들이 지키고 있지. | 2 「확인해야 한다」 | 「확인해 줘」 쪽 |
| 지크린데 (dragonslayer) | 2장 after | 봤다. 놈은 아직 잔다. 깨어나면… 그땐 함께 베자. | 2 ⚠ 합류 뒤 이야기라 시험과 무관할 수 있음 | 그대로 |
| 모르데카이 (demonhunter) | 1장 before | 리치의 본체는 이미 쓰러졌지만 그 망령이 문틈에서 망자를 부르고 있다. 의식이 끝나기 전에 끊는다. | 2 「끊는다」 | 「끊어 줘」 쪽 |
| 모르데카이 (demonhunter) | 2장 before | 서리 무덤에서 데스 나이트가 일어나 서리 협곡을 넘는다. 여기서 막지 못하면 북부가 무덤이 된다. | 2 ⚠ 누가 막는지 안 적힘 | 「막아 줘」 쪽 |
| 리코 (bard) | 1장 after → 2장 before | 「앙코르까지 무사히! 이제 협박장을 보낸 놈을 찾자.」 / 「협박꾼이 고블린 떼를 부리는 산적이었어. 밀밭 소굴로 가자.」 | 2 「찾자」·「가자」 | 「찾아 줘」·「가 줘」 쪽 |
| 오르가 (beastmaster) | 2장 before | 거대 거미가 밀렵꾼 소굴로 가는 길을 막고 있다. 거미부터 치우고 밀렵꾼을 처리하자. | 2 「~하자」 | 「~해 줘」 쪽 |
| 브로크 (runesmith) | intro → 1장 before | intro 「내 대장간 룬석을 도적들이 훔쳐 갔다… 되찾아 주면」 / 1장 「새 룬석을 광산에서 실어 와야 한다. 놈들이 또 노릴 거야.」 | 1 ⚠ 되찾기가 목표인데 1장은 새 룬석 운반 | 1장을 되찾기 준비로 잇기 |
| 브로크 (runesmith) | 1장 after | 한 덩이는 지켰다. 훔쳐 간 것도 되찾아야지. | 1 ⚠ 「한 덩이는」이 새 룬석인지 훔친 룬석인지 흐림 | 무엇을 지켰는지 밝히기 |
| 아멜리 (pilgrim) | intro → 2장 before | intro 「순례길에 도적이 들끓어」 / 2장 「숲속 옛 성소까지가 순례의 끝이에요. 늑대가 많아요.」 | 1 ⚠ 적이 도적에서 늑대로 바뀜 | 늑대도 도적 대신 나오는 위협으로 잇기 |
| 벨라도나 (hexer) | 1장 after | 표식은 부쉈어. 이제 주인을 만나러 가자. | 2 「가자」 | 「만나러 가 줘」 쪽 |
| 카토 (liberator) | 2장 before | 노예 상인들이 전갈 거인을 경비로 쓴다. 놈부터 쓰러뜨린다. | 2 「쓰러뜨린다」 | 「쓰러뜨려 줘」 쪽 |
| 마렌 (admiral) | 1장 after → 2장 before | 1장 after 「놈들의 기지가 오아시스 쪽에 있소.」 / 2장 before 「하피가 지키는 교역로 바깥 절벽 뒤에 기지가 있소.」 (2장 장소: 등대곶, 세렌 해안) | 1 ⚠ 앞 글은 오아시스(사막 쪽), 2장 지역은 등대곶 | 한쪽 지명으로 맞추기 |
| 오토 (siegemaster) | 2장 before | 서리 협곡의 얼음 성벽이야말로 최고의 시험대요. 트롤들이 막아서겠지만. | 3 오토는 하오체인데 「~대요」(해요체) · 2 ⚠ 무엇을 해 달라는지 없음 | 「최고의 시험대라오」 쪽, 요청 덧붙이기 |
| 발타자르 (inquisitorlord) | 2장 before | 첩자가 리자드맨 부락에 숨었다. 놓치지 마라. | 4 ⚠ 정본은 「흑수 도마뱀 부족」(OWNER_NOTES: 교단 말씨로 봄) · 2 「놓치지 마라」 명령형 | 정본 표기로 바꿀지 총괄이 정함 |
| 크림슨 (pirateking) | 1장 after → 2장 before | 1장 after 「나머지는 사막 도적 손에 있어.」 / 2장 before 「황야에서 도적들이 뺏은 지도를 되찾으면 바다로 향할 거야. 항구까지 운반을 지켜 줘.」 | 1 ⚠ 「사막 도적」과 「황야」 — 같은 곳인지 흐림 · 「되찾으면」이 조건이라 이미 되찾은 것인지 모호 | 한 지명으로, 「되찾은 지도를」처럼 |
| 크림슨 (pirateking) | 1장 before (주인 고침) | 보물 지도 조각이 바위섬 첨탑의 하피 둥지에 있어. 하나도 빠짐없이 찾아와. | 2 ⚠ 명령형 「찾아와」 — 같은 대장 2장은 「지켜 줘」 | 통일 여부만 확인 |
| 비요른 (frostjarl) | 2장 before | 서리 트롤 무리가 영지로 내려온다. 여기서 끝낸다. | 2 「끝낸다」 | 「끝내 줘」 쪽 |
| 에우리아 (archmagus) | 1장 after → 2장 before | 1장 after 「마지막 금서는 용의 등뼈 산맥에 있어요.」 / 2장 before 「가고일들이 지키는 고대 도서관이에요. 조심해서 들어가요.」 | 1 ⚠ 2장에 「금서」가 안 나오고 「고대 도서관」이라 함 · 2 「들어가요」(같이 가는 말) | 2장에 금서/도서관 관계를 밝히고 「들어가 주세요」 쪽 |
| 루치아 (lightbearer) | intro → 1장 | intro 「어둠에 잠식된 땅을 함께 정화해 주세요」 / 1장 가라앉은 수도원 | 1 ⚠ 「함께」가 루치아도 간다는 뜻으로 읽힘 | 시험에서는 길드가 한다는 쪽으로 |
| 니클라 (shadowqueen) | 2장 before | 두목은 사막 도적들 사이에 숨었어. 조용히 끝내. | 2 명령형 「끝내」 | 「끝내 줘」 쪽 ⚠ |
| 우르그 (titan) | 2장 before | 와이번들이 조상의 뼈를 노린다. 무덤을 지킨다. | 2 「지킨다」 | 「지켜 줘」 쪽 |
| 우르그 (titan) | 1장 before (주인 고침) | 조상의 무덤으로 가는 길목을 전갈 거인이 막았다. 네 힘으로 열어 봐라. | 2 ⚠ 「열어 봐라」는 부탁이 아니라 시험하는 말투 | 그대로 둬도 됨 |
| 레오폴트 (purifier) | intro | 빛이 닿지 않는 곳은 불로 밝힌다. 교단의 오랜 말이지. … 믿는 사람이오. | 3 ⚠ 한 줄 안에서 「말이지」(반말)와 「사람이오」(하오체) | 「오랜 말이오」 쪽 |
| 레오폴트 (purifier) | 2장 before | 묘지 언덕의 망자들이 원정대 진지로 내려온다. 화장 불이 꺼지기 전에 막아야 하오. | 2 「막아야 하오」 | 「막아 주시오」 쪽 |
| 아그네스 (censer) | 2장 before | 살아남은 애들이 빛의 들판 끝에 숨어 있어. 들판을 떠도는 산적들이 먼저 냄새를 맡았고. 원정대 야영지까지만 데려가면 돼. | 2 ⚠ 누가 데려가는지 안 적힘 | 「데려가 줘」 쪽 |
| 이슈린 (mooncaller) | 2장 before | 해안 숲에 썩은 물웅덩이가 번져요. 그 안에서 무언가 자라고 있어요. | 2 무엇을 해 달라는 말이 없음 | 「걷어 내 주세요」 쪽 |
| 아르보렌 (rootkeeper) | 2장 before | 원로회는 회당 문을 닫고 들어앉았다. 사원이 무너지면 숲의 노래도 끊긴다. 트롤을 한 발짝도 들이지 마라. | 2 명령형 「들이지 마라」 | 「들이지 말아 다오」 쪽 ⚠ |
| 콘라트 (crusader) | intro | 기사단은 숲 어귀에서 멈춰 섰소. 원로회가 숲을 닫았으니 성전은 기다리라는 명이 내려왔지. | 3 ⚠ 하오체 안에서 「내려왔지」 | 「내려왔소」 쪽 |
| 콘라트 (crusader) | 1장 after | 길은 깨끗해졌소. 다음은 종루 고개요. 고개 수도원 위 하늘이 시끄럽다더군. | 3 ⚠ 「고개요」가 해요체로 읽힘 | 「다음은 종루 고개요」를 「다음은 종루 고개오.」로 ⚠ |
| 힐데가르트 (arbalest) | 1장 before | 와이번들이 등뼈 능선에서 샘으로 내려와. 물을 뜨러 온 순례자들이 먼저 노려져. 샘 둘레를 지켜. | 2 명령형 「지켜」 — 2장은 「닿게 해 줘」 | 「지켜 줘」 쪽 |

### 집계
- 표 **42줄**. 한 줄에 번호가 둘 붙은 줄이 4줄이라 번호별 합은 42보다 큽니다.
- **1 앞뒤 어긋남:** 10줄(그중 ⚠ 10)
- **2 누가 하는지 흐림:** 29줄(그중 ⚠ 7)
- **3 말투 흔들림:** 5줄(그중 ⚠ 4)
- **4 정본 어긋남:** 2줄(둘 다 ⚠)
- 표 전체에서 ⚠ 가 붙은 줄은 23줄입니다.
- 「~하자」로 같이 하자는 줄: 나린 2장, 리코 1장 after·2장 before, 오르가 2장, 벨라도나 1장 after.
- 「~한다」로 끝나는 선언형(대장이 직접 하는 것처럼 읽힘): 가르마크·테무르·지크린데·모르데카이·카토·비요른·우르그·레오폴트.
- 명령형(「끝내」·「지켜」·「놓치지 마라」·「찾아와」·「들이지 마라」): 모로·니클라·힐데가르트·발타자르·크림슨·아르보렌.
- 정본 표기는 위 둘 말고는 어긋난 곳을 못 찾았습니다(세렌·베르나·발렌·오아시스·종루 고개·빛의 들판·성녀의 샘·달빛 샘·서리 무덤·가라앉은 수도원 등 모두 정본과 같음). 에우리아의 「봉인 서고」는 정본 이름 「별의 서고」와 다르지만 옛 이름으로 읽을 수 있어 표에 넣지 않았습니다.


## L4 — 영입 시험 판 장 뒤 글 `trialAfter` (12-09, REVIEW)

게임 브랜치 `claude/dot-fantasy-management-game-saupju` 끝 `90ca4199` 의 `js/content.js` 기준(`ec630476` 「L3 반영」 이후 글과 같음 — 그 뒤 `js/content.js` 변동 없음). `trialLine` 은 `L1-trial-lines-final.json` 과 60장 모두 같음을 확인. `after` 는 하나도 고치지 않았고, `js/`·`assets/` 는 건드리지 않음.

- **데이터:** `docs/agents/reports/data/L4-trial-after.json` (30명, 장 60개, 길이 = 장 수)
- **검수표:** `docs/agents/reports/data/L4-trial-after.md` (바꾼 장 위, 그대로인 장은 아래에 이름만)

### 결과
- **`trialAfter` 를 쓴 장 50개**, **`null`(그대로) 10개**. 모두 1–3줄이고, 가장 긴 줄은 70자.
- `null` 10개: 나린 2장 · 모로 1·2장 · 벨라도나 2장 · 세레니엘 2장 · 오토 2장 · 비요른 2장 · 루치아 2장 · 니클라 1·2장 (평가·다짐·합류 선언뿐이고 이야기 의뢰 결과를 말하지 않는 `after`).
- 판정은 「`after` 가 구했다·부쉈다·되찾았다·그 장소에서 본 것을 말하는가」 하나로 했고, 다음 장 `before`/`join` 에서 이어받는 동기(어디로·왜)는 남겼음. 마지막 장 `trialAfter` 는 모두 「합격」의 결(「시험은 끝났습니다」「이 정도면 됐다」「인정하지」 등)로 `join` 에 이음. 대장 말투(반말·다체·하오체·해요체)는 그 대장의 지금 `after` 와 같음.
- 새 고유명사·보상·규칙 약속 없음. 크림슨 2장 「보물은 네 몫도 있다」(보상 약속)·테무르 2장 「약속을 지킨다」·이슈린·힐데가르트의 「약속대로」는 시험 판 글에서 뺌. 맞수(교단·부족 연합·엘프)끼리 이름 부르는 줄 없음.
- 자리표 `{의뢰}`·`{지방}` 은 한 줄도 안 씀(전부 이긴 의뢰와 상관없이 읽히게 씀).

### 검사
스펙에 검사 스크립트가 없어 L1 때 쓴 규칙을 옮겨 임시 스크립트를 만들어 돌림(저장소에는 넣지 않음; 기준 데이터는 `js/content.js` 의 `CAPTAINS` 를 그대로 읽어 뽑음).

```
대장 30명, 장 60개: trialAfter 50, null 10
오류 0
```
검사 항목: 30명 모두 있음 · 배열 길이 = 장 수 · 줄 수 1–3 · 줄마다 70자 안 · 말하는 사람 = 그 대장 · 서술이면 「…습니다.」 끝 · 자리표는 `{의뢰}`·`{지방}` 만, 뒤에 한글 금지 · 보상 말 금지 · 맞수 단어 금지 · 지금 `after` 와 똑같은 줄이면 `null` 이어야 함.

### 망설인 줄 (⚠ 주인이 보면 좋은 곳)
- **가르마크 1장** — 2장 `before` 가 「달아난 잔당이…」로 시작해서 「오크 잔당은 협곡으로 달아났다」를 대장이 아는 일로 남김. 다른 의뢰로 통과했어도 대장 말로는 읽히지만 이야기 의뢰 얘기이긴 함.
- **리코 2장** — 지금 `after` 「이곳이라면 무대로 삼아도 괜찮겠어」의 「이곳」이 소굴이라 다른 의뢰면 어긋남. 「이번 일이라면 무대에 올려도 되겠어」로 바꿈.
- **에우리아 2장** — 「별을 떨어뜨리는 주문」은 금서를 가져온 결과인데 시험에서는 책이 없을 수 있어 「함께 준비」로 바꿈. 원래 글의 무게는 줄어듦.
- **루치아 1장** — 첫 줄만 바꾸고 둘째 줄(예언 뒷구절)은 그대로 둠. 시험 판에서 이 줄이 이른 위치로 읽히지 않는지 확인 부탁.
- **오토 2장·니클라 1장** — 「완벽하오」「훌륭해. 이제 반역자 두목 차례야」는 평가에 가까워 `null` 로 했지만 앞 이야기를 전제하는 말로 읽힐 수 있음.
- **콘라트 1장** — L3 표에 있던 「다음은 종루 고개요」(해요체로 읽힘)는 그대로 가져옴.
- **trialLine 이 이미 이야기 사건을 말함:** L1 통과본에 카토 2장 「노예 시장을 무너뜨리고」·리코 2장 「고블린을 부리는 불한당을 무찌른」·오르가 2장 「밀렵꾼 소굴에서」·벨라도나 2장 「저주 시장을 쓸어버렸다며」·마렌 2장 「해적 기지를 찾아냈구려」 같은 줄이 있어, 시험 판에서 아무 의뢰로 통과하면 `trialLine` 쪽이 먼저 어긋남(`trialAfter` 로는 못 고침; `trialLine` 은 L1 통과본이라 안 건드림).

상태: **REVIEW** — 게임 코드 반영(`trialAfter` 를 시험 판에서 `after` 대신 쓰기)은 주인 검수 뒤 총괄. 커밋 `L4: 영입 시험 판 장 뒤 글 trialAfter 50장·null 10장 (검수표·json)`.


## L5 — 영입 시험 판 글 두 군데 더 (12-09, REVIEW)

게임 브랜치 `claude/dot-fantasy-management-game-saupju` 끝 `383f1372` 의 `js/content.js`(= `ec630476` 「L3 반영」 이후 글, 그 뒤 `js/content.js` 변동 없음)와 L1 통과본 `L1-trial-lines-final.json`, L4 제안 `L4-trial-after.json`(agent/grok `25e4ef29`) 기준. **제안 표만**이고 `js/`·`assets/` 는 건드리지 않음.

- **표:** `docs/agents/reports/data/L5-trial-fixes.md` (1. trialLine 26줄 · 2. trialAfter 「솜씨」 9줄)
- **데이터:** `docs/agents/reports/data/L5-trial-fixes.json` — `{ "trialLine": { key: { "장 번호(1부터)": [[말한 이, 글]] } }, "trialAfter": { … } }`, 바꾸는 줄만.

### 1. 이야기 사건을 말하는 `trialLine` — 26줄
- 스펙이 지목한 5줄(카토 2·리코 2·오르가 2·벨라도나 2·마렌 2)에, 60줄을 다시 훑어 같은 종류로 찾은 **21줄**을 더함: 가르마크 2 · 브로크 1·2 · 아멜리 1·2 · 카토 1 · 세레니엘 2 · 오토 2 · 발타자르 2 · 크림슨 2 · 비요른 2 · 에우리아 2 · 루치아 2 · 니클라 2 · 우르그 2 · 레오폴트 2 · 아그네스 2 · 이슈린 2 · 아르보렌 2 · 콘라트 2 · 힐데가르트 2.
- 판단: 그 장 이야기 의뢰의 장소·적·물건·결과를 용병단이 한 일처럼 말하면 바꿈. 서술 줄은 장소·적을 빼고 「(막/마침내) 돌아온 용병단」으로, 대사 줄은 결과 대신 돌아온 사실과 평가만 남김. 대장 말투·서술 끝(「…습니다」)은 그대로. 자리표는 지금 글에 있던 것만(리코 2 의 `{guild}` 유지; `{의뢰}`·`{지방}` 이 있던 줄은 제안 대상에 없음).
- 이야기 장소를 빼면서 길이는 지금 글보다 0~11자 짧아짐(가장 큰 차이 에우리아 2장 −11자). 모든 줄 70자 안.
- 넣지 않은 애매한 줄 4개(표 아래 따로): 테무르 1 「첫 길은 열렸군」 · 우르그 1 「전갈 거인을 쓰러뜨릴 힘은 있구나」 · 엘리노어 2 「한 분도 잃지 않고」 · 레오폴트 1 「불길이 꺼지지 않았으니」.

### 2. L4 `trialAfter` 의 「솜씨」 첫마디 — 13장 → 4장
- 13장 가운데 **9장**의 첫 문장만 그 대장다운 말로 바꿈(뒤 문장은 L4 그대로): 카시안 1 「흥미롭군.」 · 테무르 1 「함께 달릴 만하군.」 · 모르데카이 1 「등을 맡길 만하군.」 · 리코 1 「박자 좋네!」 · 오르가 1 「무리와 발소리가 맞는군.」 · 브로크 1 「단단하게 벼렸군.」 · 마렌 1 「항로가 곧구려.」 · 비요른 1 「도끼를 나란히 들 만하군.」 · 레오폴트 1 「불길 앞에서도 곧게 섰구려.」
- 「솜씨」를 남긴 4장(표에 안 적음): 나린 1 · 지크린데 1 · 벨라도나 1 · 크림슨 1. 고친 뒤 전체 trialAfter 에서 「솜씨」로 시작하는 장은 **4장**.
- 새 첫마디는 대장의 intro·join 을 읽고 골랐고, 바로 앞의 `trialLine` 과 같은 말을 되풀이하지 않게 함.

### 검사
스펙에 검사 스크립트가 없어 임시 스크립트를 만들어 돌림(저장소에는 넣지 않음).

```
Part 1 trialLine 제안 26줄 · Part 2 trialAfter 제안 9줄
「솜씨」 첫 줄: 고치기 전 13장 → 고친 뒤 4장 나린1장, 지크린데1장, 벨라도나1장, 크림슨1장
제안 글 첫 6자가 3번 이상 겹치는 것: ['막 돌아온 ', '무사히 한 ']
오류 0 · 참고 0
```
검사 항목: 지금 글과 다른지 · 줄 수·말하는 이 그대로 · 서술 줄에 대장 이름 · 줄마다 70자 안 · 자리표 목록이 지금 글과 같음(허용 `{의뢰}`·`{지방}`·`{guild}`, 자리표 뒤 한글 없음) · 바꾼 trialLine 에 이야기 낱말(노예 시장·밀렵꾼 소굴·저주 시장·해적 기지 등)이 남지 않음 · Part 2 는 L4 에서 「솜씨」로 시작하던 장인지, 첫 문장 뒤가 L4 와 같은지 · 고친 뒤 전체 trialAfter 의 「솜씨」 첫 줄 ≤ 4.

### 망설인 곳 (⚠)
- **Part 1 이 26줄로 늘어난 것:** 스펙은 5줄을 예로 들고 「같은 종류가 더 있으면 모두」라고 해서, 이야기 의뢰의 장소·적을 짚는 서술 줄(예: 비요른 2 「서리 트롤을 몰아낸 용병단 앞에서」)까지 넣었음. L1 통과본은 「통과 줄은 그 장 이야기(장소·적)를 짚는다」는 기조로 쓰였으므로, 서술 줄은 그대로 두고 싶으면 주인·총괄이 빼면 됨.
- **「막 돌아온」 3줄**(오르가 2·가르마크 2·비요른 2)과 **「무사히 한 …」 2줄**(루치아 2·콘라트 2): 새 첫마디가 겹침. 다만 지금 trialLine 60줄에도 「돌아왔」으로 시작하는 줄이 12줄, 「무사히」 6줄이라 원래 흔한 말.
- **브로크 1:** 「룬석도 사람도 흠집 하나 없어」에서 룬석만 빼 「사람도 흠집 하나 없어」가 됨 — 어색하면 「다들 흠집 하나 없어」.
- **리코 2:** 노래 제목 꼴 「「…{guild}!」」을 살리고 안의 사건만 바꿈.
- **Part 2 새 첫마디의 겹침:** 9개 모두 서로 다른 말로 골랐음.

상태: **REVIEW** — 주인 검수(L4 와 함께) 뒤 총괄이 반영. 커밋 `L5: 이야기 사건을 말하는 trialLine 26줄·trialAfter 「솜씨」 13→4장 제안 (표·json)`.

## L6 — 「플레이 방법」 도움말 다듬기 (12-09, REVIEW)

기준 커밋: 게임 브랜치 `claude/dot-fantasy-management-game-saupju` 끝 `27577ba7`. 도움말 글이 든 `js/ui.js`·`js/ui-tabs.js` 는 「Q71·Q72·Q73 글 고침」 `39aab812` 이후 바뀌지 않았다. 용어는 Q71 권장 말(`reports/gpt-qa.md` `## Q71`)을 따랐다. **제안 표만**이고 `js/`·`assets/` 는 건드리지 않음.

- **표:** `docs/agents/reports/data/L6-help-text.md` — 지금 글 / 제안 글 / 까닭 (문단 단위). 1. 두 판 공통 메뉴 도움말 · 2. 기본 판 메뉴 대장 줄 · 3. 스카우팅 판 메뉴 지원자·대장 줄 · 4. 기본 판 접수대 머리글 · 5. 스카우팅 판 접수대 머리글 · 6. 바꾸는 순서 안 · 7. 집계 · 8. 망설인 곳.

### 순서 안
- 기본 판(메뉴 「플레이 방법」): 지금 운영자 → 편성 → 의뢰 → 영지 → 결전 → 대장 → 부상·전사 → 세력 → 주급. **제안:** 운영자·고용·배속 → 편성 → 의뢰·출격·귀환 → **주급·파산** → 부상·전사 → 세력 평판 → 영지 → 결전 → 대장.
- 스카우팅 판: **지원자 줄을 고용 바로 뒤(2번째)**로, **대장 줄을 맨 뒤**로. 나머지는 기본 판과 같음.
- 접수대 머리글은 화면 자리가 정해져 있어 순서를 바꾸지 않음.

### 글 다듬기 — 표 22줄
- 글을 고치는 줄 19개 · 순서만 바뀌는 줄 1개(P8 결전) · 그대로 2개(D3 옛 판 대원 모집, D8 스카우트 보고서 상태 줄).
- **60자 넘는 문장 17개 → 0개**(영입 자리 문장 74자는 여러 줄에 되풀이됨). 접수대 「숙련병 스카우트」 143자 한 줄(「·」로 규칙 넷)은 세 줄로 나눔.
- **규칙과 다른 곳(코드로 확인) 5가지:**
  1. 「마지막 시험 앞의 시험이 넓혀지면」 — 넓힘(단계가 열린 뒤 8일, `relax: 8`)은 마지막 시험에도 걸리고, 마지막 시험은 ★ 기준만 그대로(`js/captains.js` `capTrialFits`). 「앞의」를 뺌(S2·D5).
  2. 마지막 시험은 길드 기준 ★ 이상인 보통 의뢰만 셈 — 도움말에 없어 더함.
  3. 후반 대장의 마지막 시험은 승리 2건(`need late [1, 2]`) — 도움말에 없어 더함.
  4. 갈림길: 차례를 기다리는 맞수가 있으면 「…을 보내고 …의 시험 받기」(`capTrialPass`) — 빠져 있어 더함.
  5. 용병대장은 쓰러져도 전사하지 않음(`js/contract.js:781`) — 부상·전사 줄에 더함.
- **겹침:** 「용병대장은 대장마다」 말 겹침 정리. 영입 자리 문장과 영입 시험 설명이 메뉴 도움말과 접수대 「용병대장」 머리글에 거의 같은 말로 있음 — 화면이 달라 둘 다 두되 같은 문장으로 맞춤.
- **용어(Q71):** 「평판」→「세력 평판」(P7) · 「대장 1」→「용병대장 1명」(P2) · 「계약 유지비」→「외부 용병단 유지비」(P4/P4r). 파견·급료·지방·랭크·외부단은 도움말에 남아 있지 않음.
- **추가:** 첫 1시간에 필요한 「출격·귀환」이 도움말에 없어 P3 에 화면 단추 이름(카드 「출격 준비」 → 창 「출격!」)으로 한 문단 더함.

### 검사
스펙에 검사 스크립트가 없어 임시 스크립트를 만들어 돌림(저장소에는 넣지 않음).

```
표 22줄 · 지금 글 조각이 출처(js/ui.js·js/ui-tabs.js @27577ba7)에 있음 22/22
제안 문장 60자 넘음: 0
${…} 자리표: 지금 글과 제안 글 같음
Q71 옛 말(파견·급료·지방·외부단·랭크) 제안 글에 없음
숫자 차이(참고): P2 「모두 5명」(1+1+3 을 더한 값) · S2·D5 「8일」(relax 8)·「2건」(need late [1,2]) — 코드 값
오류 0
```

### 망설인 곳 (⚠)
- **P3 출격·귀환 문단은 새로 더한 글.** 스펙은 첫 1시간 항목으로 출격·귀환을 들었지만 새 글을 더하라고는 하지 않았다.
- **S2·D5 가 길어진다:** 빠진 규칙(★·2건·시험 받기)을 넣으면 문장은 짧아져도 줄 수가 는다. 접수대 시험 칩·대장 카드에 맡기고 도움말에서 빼는 안도 있음.
- **D1 「특성에 마우스를 올리면 효과가 보입니다」:** 390 터치 화면에서 뜻이 흐림.
- **속삭임 되찾기(「속삭임 끊기」)도 영입 자리를 쓴다**는 규칙은 후반 이야기라 도움말에 넣지 않음.
- **스태프 주급 순서**(스펙 예): 도움말·접수대 머리글에 스태프 주급 문장이 없어 고칠 곳이 없음.
- **부상·전사 「개인 이야기」**는 특별 용병·대장 이야기를 함께 부르는 말로 읽음(`specialBattle`).

상태: **REVIEW** — 주인 검수 뒤 총괄이 반영. 커밋 `L6: 「플레이 방법」 도움말 다듬기 제안 (순서 안·규칙 다름 5·60자 넘는 문장 17→0)`.

## L7 — 결과 창·정산·세력 소식·일지 글 다듬기 (12-09, REVIEW)

기준 커밋: 게임 브랜치 `claude/dot-fantasy-management-game-saupju` 끝 `b9794062` (L7 READY 는 `ac635b13`, 그 뒤 바뀐 것은 Q75·Q76 문서·도구뿐). 대상 파일 `js/contract.js`·`js/game.js`·`js/faction.js`·`js/scout.js`·`js/ui.js`·`docs/world_v2/world_v2.json` 은 「Q71·Q72·Q73 글 고침」 `39aab812` 이후 바뀌지 않았다. 용어는 Q71 권장 말(`reports/gpt-qa.md` `## Q71`)을 따랐다. **제안 표만**이고 `js/`·`assets/`·`docs/world_v2/` 는 건드리지 않음. 이야기 대사(`js/content.js` CAPTAINS·이야기 본문, 보스·재앙 출현 글, 사천왕 한마디)는 뺌.

- **표:** `docs/agents/reports/data/L7-report-text.md` — 파일:줄 / 판 / 지금 글 / 제안 글 / 까닭 / 종류. 1. 의뢰 결과 창 덧붙임 줄 · 2. 주간 정산 · 3. 일지 한 줄 · 4. 세력 소식·알림 창 · 5. 집계 · 6. 망설인 곳.

### 글 다듬기 — 표 21줄
- 자리별: 결과 창 덧붙임 5(R1–R5) · 주간 정산 3(P1–P3) · 일지 8(J1–J8) · 세력 소식·알림 창 5(N1–N5).
- **같은 사건 두 말(창 + 일지) 4줄:**
  1. 결전 배신(R1): 결과 창 「전투 도중 적에게」, 일지 「결전 도중 ○○ 편으로」 — 배신은 대규모 결전에서만 생기므로(`contract.js:650` `c.campaign`) 결과 창을 일지 말로 맞춤.
  2. 명소 깃털(R5): 일지는 「「명소 이름」의 봉인」을 밝히는데 결과 창은 빠짐 — 결과 창에 더함.
  3. 의뢰 결과(J5): 창 제목 「의뢰 성공/의뢰 실패」, 일지 「성공!/실패!」 — 일지를 맞춤(코드에 조건 한 줄 필요, ⚠).
  4. 장비 대여(J6): 일지는 회수 기준 「세력 평판이 ○ 아래」, 소식 창은 「평판이 떨어지면 회수」 — 소식 창에 숫자를 넣고 둘 다 「세력 평판」.
- **규칙과 다른 곳·오해할 수 있는 곳(코드로 확인):**
  - J6 소식 창: 회수는 대여 기준보다 10 아래(`LOAN_RECALL_MARGIN 10`)일 때 — 기준을 밝힘.
  - P2 모자란 정산: 「금화 ${owed} 지급」의 owed 는 떠난 외부 용병단·단원 몫을 뺀 값 — 괄호로 밝힘(⚠).
  - R2 패배 보수: 「꺾은 적 전력 50%의 몫」이 보수의 50%로 읽힐 수 있음 — 「꺾은 적 전력 ○%에 대한 몫」으로.
- **용어(Q71) 9줄:** 「못 준 주급」→「미룬 주급」(R3) · 「계약 용병단 유지비」→「외부 용병단 유지비」(P1) · 「패배 직후」→「패배 직후의 유예 주간」(P3) · 「등급」→「길드 등급」(J1·J3) · 「지방」→「영지」(J3·N1) · 「죽음/사망」→「전사」(J4·N5) · 「평판」→「세력 평판」(J6).
- **조사 1줄:** J2 「레벨 ${m.level}이」 — 레벨 2·4·5·9 등은 「가」. `josa()` 는 숫자도 읽음(game.js:23–31). 이름 뒤 조사는 모두 `josa()` 를 씀.
- **긴 문장(자리표는 1자로 셈) 4개 → 0개:** N1 보스 설명 67·71자(`ui.js:1278`·`1304`, 「—」 자리에서 나눔), N2 「길드가 할 일」 101자(번호 ①②③), N3 「결판」 64자(점 목록). N4 망명 72자(자리표 글자까지 셀 때)도 두 문장으로 나눔.
- **「·」 이어 붙임 1줄:** J8 대륙 수배(스카우팅 판) 끝 괄호 「Lv · 뒷조사 · 머묾」의 「·」를 쉼표로 — 지원자 목록의 경쟁 표시 「·」와 구별.
- **띄어쓰기 1줄:** J7 「${paid}금화」 → 「${paid} 금화」(스카우팅 판).
- **판:** 스카우팅 판에서만 나오는 글 2줄(J7·J8), 나머지 19줄은 공통.

### 검사
스펙에 검사 스크립트가 없어 임시 스크립트를 만들어 돌림(저장소에는 넣지 않음).

```
표 21줄 · 지금 글 조각이 출처(js/contract.js·game.js·faction.js·scout.js·ui.js·docs/world_v2/world_v2.json @b9794062)에 있음 21/21
제안 문장 60자 넘음: 0
Q71 옛 말(지방·급료·파견·계약 용병단·죽음) 제안 글에 없음
오류 0
```

### 망설인 곳 (⚠)
- **P2 괄호 「(떠난 외부 용병단·단원의 몫은 뺌)」**: 금액이 줄어든 까닭을 밝히려는 덧붙임. 줄이 길어지면 빼도 됨.
- **J5**: 일지 글자를 바꾸려면 `label` 을 조건으로 감싸는 코드 한 줄이 필요(글자만 바꾸는 다른 줄과 다름). 대성공·대실패는 창·일지가 같아 그대로.
- **N1 「한 영지」**: 보스는 영지마다 하나라 「영지」로 했지만, 창의 칩 이름은 「지역 보스」. 칩과 맞추려면 「한 지역」.
- **N2·N3 번호·점 목록**: 소식 창은 줄바꿈마다 문단을 나누지만(`ui.js:1544`), 번호 목록 모양은 화면에서 확인하지 않았음.
- **N4**: 「에워싸기 전에 … 옮겼습니다」를 「에워쌌습니다. 그 전에 … 옮겼습니다」로 나눔. 앞뒤 차례가 뒤집혀 읽히면 원래 글을 두는 편이 나음.
- **스태프 주급 순서**: 정산 일지(game.js:1533)는 단원 주급·외부 용병단 유지비만 적고, 스태프 주급은 따로 한 줄(scout.js:757). 스태프는 단원 몫을 떼어 둔 뒤 남은 돈으로 받음(scout.js:746). 틀린 말은 없어 줄을 더하지 않음.
- **세력 소식 가운데 이야기 같은 글**(봉인 징조·대두·봉기 본문, 멸망의 표어 인용)은 분위기 글이라 손대지 않음.

상태: **REVIEW** — 주인 검수 뒤 총괄이 반영. 커밋 `L7: 결과 창·정산·세력 소식·일지 글 다듬기 제안 (표 21줄·같은 사건 두 말 4·Q71 용어 9·긴 문장 4→0)`.

## L8 — 시설·스킬·특성 설명 글과 실제 효과 대조 (12-09, REVIEW)

기준 커밋: 게임 브랜치 `claude/dot-fantasy-management-game-saupju` 끝 `008a2d59` (L8 READY 는 `97aaf66e`, 그 뒤 L6 도움말 반영만 — 설명 데이터·효과 코드는 그대로). 용어는 Q71 권장 말(`reports/gpt-qa.md` `## Q71`)을 따랐다. **제안 표만**이고 `js/`·`assets/` 는 건드리지 않음. 이야기 대사 제외, 스킬 설명의 「파티」는 그대로.

- **표:** `docs/agents/reports/data/L8-data-desc.md` — 파일:줄 / 지금 설명 / 코드 실제 값 / 제안 설명 / 종류. 1. 시설 · 2. 길드 스태프 · 3. 범용 특성 · 4. 직업 스킬 의뢰 효과 글 · 5. 승급 패시브 · 6. 영웅 장 보상·전투 패시브 · 7. 집계 · 8. 안 쓰이는 효과 목록 · 9. 망설인 곳.

### 대조 — 표 36줄
- 자리별: 시설 8(F1–F8) · 스태프 3(S1–S3) · 특성 6(T1–T6) · 스킬 의뢰 효과 글 틀 3(K1–K3) · 승급 패시브 4(P1–P4) · 영웅 장 보상·전투 패시브 12(H1–H12).
- **숫자 다름 3줄:** 영웅 개인 패시브 「사냥꾼의 눈」·「매의 추격」의 「특기 −1초」는 `cdCut: 1` 이라 특기 남은 시간 **초기화**, 「순풍의 기세」의 「특기 −0.5초」는 `cdCut: 0.5` 라 남은 시간 **절반**(battle.js:1289). 「사냥꾼의 눈」의 「그 적에게 +15%」는 체력 낮은 적이 아니라 우리 후열에 붙은 적에게만 붙는다(battle.js:2010).
- **조건 빠짐 22줄(H1 포함 23):**
  - 시설: 여관 피로 회복은 다친 단원 제외(F1), 여관·관리인 「오래 쉬어도」는 7일 넘게(F2·S1), 훈련장 「선배 지도」 기준은 길드 기대 레벨과 견줘 높은 쪽이고 의뢰·훈련 경험치만(F3), 의무실 재활은 훈련장이 있어야(F5).
  - 스태프: 관리인 정산 사기는 주급을 다 받은 정산·집에 있는 단원만(S1), 비서 「카드 남은 날」은 스카우트로 온 숙련 지원자·스태프 카드(S2), 사범은 대장 제외(S3).
  - 특성: 강골은 전사 확률 ×0.6 이 설명에 없음(T1), 대기만성·조숙 「Lv20 까지」는 코드 `level < 20`(T2), 지원자 카드는 옛 특성의 v2 개성화 덤을 안 보임(T3), 전투 판정 판에서 척후·불운의 「파티 성공률」은 「파티 공격」으로 안 바뀌고 불운은 전투에서 0(T4).
  - 스킬 의뢰 효과: 같은 직업 파티 효과는 한 번만(K1), 일수 줄임은 합쳐 −2일·최소 1일(K2), 대실패 방지는 대실패가 날 때만(K3).
  - 전투 패시브: 「맞힌 적」 효과(`onHit`)는 기본기만 — 승급 8곳·그 밖 13곳(P1·H7), 회피는 범위 기본기 제외(P2·H8), 부활은 용병단마다 최대 2번(P3·H9), `firstHit` 은 용병단 전원(H4), 지휘 보조 17개의 의뢰 굴림 ×1.03/+0.02(H5), 전용 옵션 17개의 의뢰 종류 본인 +10%(H6).
- **단계 표기 2줄:** 접수대 0단계 「숙련병 레벨 +0」, 게시판 0단계 「+0개 · +0%」(F6·F7).
- **용어(Q71) 6줄:** 「사망 확률/사망 위험」→「전사 확률」(F4 의무실, T1 강골, T5 특성·스킬 글 틀, T6 성직자 소개), 「게시판 평판」→ 평판 뺌(F7·F8).
- **같은 효과 다른 말 3줄:** 관리인 「집 피로 회복」 ↔ 의무실 「집에 있는 단원 피로 회복」(S1), 스킬 「이동 −1일」 ↔ 출격 창 「소요」(K2), 「사망 확률」 ↔ 「사망 위험」(T5).
- **긴 설명(60자 넘음) 6줄(설명 10개):** 훈련장 1–5단계 152–154자(F3), 의무실 83–106자(F4), 연막 64(P4), 기사단 전법 79(H10), 영웅·대장 패시브 5개 61–118(H11), 궁극기 화형 선고 76(H12).
- **조사 0줄.**
- **안 쓰이는 효과:** 설명은 있는데 코드가 읽지 않는 효과 키 **0개** (특성·시설·스태프·전투 패시브 키 모두 읽는 곳 있음). 다만 `cdCut`·`preferDmg`·`firstHit`·`onHit` 은 설명과 뜻이 다르게 읽힌다.

### 검사
스펙에 검사 스크립트가 없어 임시 스크립트를 만들어 돌림(저장소에는 넣지 않음).

```
표 36줄 · 칸 6개(파일:줄 / 지금 설명 / 코드 실제 값 / 제안 설명 / 종류) 36/36
파일:줄 이 008a2d59 파일 줄 수 안 36/36
첫 줄 기준 커밋 008a2d59
제안 글: 줄로 나눈 뒤 60자 넘는 화면 글 0 (제안 칸의 설명 덧말은 셈에서 뺌)
오류 0
```

### 망설인 곳 (⚠)
- **「외부 용병단 시장」(사무실, 스카우팅 판) ↔ 「용병단 시장」(접수대)**: 시장 화면 머리 글은 「용병단 시장」. 제안 줄 없음.
- **K2 「이동 −1일」 → 「소요 −1일」**: 전투 패시브 「이동 +10%」는 이동 속도라 헷갈릴 수 있지만, 스킬 글을 바꾸는 것이라 ⚠.
- **H1 `preferDmg`**: 글 문제인지 코드 문제인지 총괄 판단 필요.
- **H5·H6**: 전투 패시브 줄에 의뢰 굴림 몫을 더할지, 줄을 나눌지.
- **T4 불운 「전투 판정에서는 효과 없음」**: 적을지.
- **긴 설명 나누기**: 시설 카드는 「현재:」·「다음:」 두 줄을 보여(ui-tabs.js:1564–1565) 나누면 카드가 길어진다. 화면에서 확인하지 않음.
- **보스·큰 적 저항**(둔화 보스 ×0.4·큰 적 ×0.7, 침묵 보스 ×0.5)은 길어져 넣지 않음.

상태: **REVIEW** — 주인 검수 뒤 총괄이 반영. 커밋 `L8: 시설·스킬·특성 설명 글과 실제 효과 대조 제안 (표 36줄·숫자 다름 3·조건 빠짐 22·Q71 용어 6·긴 설명 6·안 쓰이는 효과 0)`.
