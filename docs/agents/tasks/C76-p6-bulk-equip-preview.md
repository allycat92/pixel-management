# C76-p6-bulk-equip-preview — Claude P6: 창고 장비 일괄 장착 미리보기 모달

- **담당**: Codex (납품 브랜치: `agent/codex-c76`, 보고 브랜치: `agent/codex`)
- **기준 브랜치**: `origin/agent/codex-c75` (`C75` 직후 착수)
- **상세 설계서**: `origin/claude/project-thread-kny3rk` (`e258b9a2`) `docs/agents/reports/claude-p6-management-and-map-qol-spec.md` §1.4 (I-2)
- **허용 수정 파일**: `js/ui.js`, `js/ui-tabs.js`, `css/style.css` 전용 (게임 엔진·저장 스키마·RNG 무변경, MD5 3종 100% 불변)

## 총괄 확정 사양
1. **열기 진입점**: 용병단 탭 I-1 「빈 장비 칸」 칩 옆 `일괄 장착 ▸` 버튼(창고 비었거나 제안 0이면 `disabled` + title `지금 더 나은 장비가 없습니다`).
2. **제안 산출 (읽기 전용 복사본 위에서)**:
   - 대상: 직속 + 예비 단원 중 `status !== 'quest'`, 영웅 전용 `sig` 칸 제외.
   - 점수(총괄 확정): **1단계 보너스 합(`Σ it.bonus`)** 기준. 빈 칸 우선 → 확실한 상향 순, 단원 순서는 대장 → 부관 → 레벨 높은 순(난수 없음).
   - 벗겨진 기존 장비는 pool에 되돌려 물려주기 제안 포함. 세력 대여품(`it.loan`)은 기존 `loanChip` 표시.
3. **미리보기 모달 & 확정**:
   - 머리: `n개 장착 제안 · 빈 칸 a · 상향 b`
   - 줄: `[✓] 단원 · 칸 · 지금 것 → 새 것 · 변화 글` (기존 `openEquip`의 `diffText` 재사용)
   - 하단: `선택한 n개 장착` / `취소`
   - 확정 시 체크 상태로 물려주기 의존성 재검증 후 성립하는 줄만 제안 순서대로 기존 `Game.equip(m.id, it.id)` 호출; 앞 줄을 꺼서 성립하지 않는 뒷 줄이 있으면 건너뛰고 토스트 `n개는 앞 줄을 꺼서 건너뜀`.

## 완료 기준
- 수동 `openEquip` 장착과 동일한 최종 장비/창고 상태, 상태 복사본 산출 단계에서 부작용 0.
- 390/1280px 스크롤·레이아웃 정상, 가로 넘침 0, 콘솔 오류 0.
- `node tools/sim/verify_all.js --quick` 전체 PASS 및 기준판 MD5 3종 일치.
