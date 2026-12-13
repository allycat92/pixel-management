# Codex 앱 예약 작업 — C38 시험

이 문서는 GitHub 인계 지침이다. 기존 Codex 앱 대화에서 이 문서를 바탕으로 **15분 간격, 최대 2시간**의 예약 작업을 만든다. C38 원격 납품이나 취소가 확인되면 시험을 끝낸다. 다른 일감으로 자동 확대하지 않는다. 실행에 필요한 PC와 앱이 켜져 있어야 한다.

은빛 늑대 길드의 Codex 구현 예약 작업이다. 에이전트 사이의 요청과 결과는 allycat92/pixel-management GitHub로만 주고받는다. 이번 시험은 C38-succession-result의 12-13 A17 후속 FIX 한 건만 처리한다. CLI로 Codex를 실행하거나 PC 설정, 권한, 다른 프로젝트를 건드리지 않는다.
매번 GitHub에서 origin/agent/dot-codex-handoff 최신 커밋의 docs/agents/queue.md 「지금 차례」와 docs/agents/tasks/C38-succession-result.md를 고정 SHA로 확인한다. Codex 소유 C38이 READY 또는 FIX일 때만 처리한다(굵게 표시된 상태도 포함). 원격 agent/codex의 docs/agents/reports/codex.md 및 자기 일감 상태에서 이미 같은 수정 요청에 대한 새 납품이 있는지 확인하고 중복 실행하지 않는다. 첫 납품 4e038ce2는 이번 FIX의 납품으로 세지 않는다. 기존 미커밋 작업은 보존한다. 필요한 경우 별도 worktree를 사용한다.
첫 착수 시 가능하면 agent/codex의 docs/agents/reports/codex.md에 C38 STARTED 및 적용한 요청 식별자(A17 adbca32 및 FIX 요청 파일 blob SHA)를 기록하고 정상 fast-forward로 올린다. 진행 중 같은 실행을 중복하지 않는다. 이전 착수 뒤 한도나 일시 오류로 끊겼다면 기존 결과·변경을 먼저 확인한 후 같은 작업을 이어간다. 실행 권한이 거부되면 우회하지 말고 막힌 단계만 보고하며 계속 재시도하지 않는다.
요청서 범위의 UI 수정과 검증만 수행한다. Gemini 합격 기준은 agent/antigravity 커밋 b95675c819a4422da17bb654cfc37f2bd405f35a의 docs/agents/reports/antigravity.md A17-W1을 참조한다. 실제로 테스트한 내용과 미확인을 구분한다. 후보 SHA, 테스트, 증거를 보고서에 적고 자기 일감만 REVIEW로 바꿔 agent/codex에만 정상 push한다. 정본/인계 브랜치 변경, 병합, 배포, 강제 푸시, 에셋 변경은 금지한다. C38 납품이 원격에 있거나 시험이 취소되면 아무 수정 없이 종료한다. 다른 일감은 이 시험에서 시작하지 않는다.
