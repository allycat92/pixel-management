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
