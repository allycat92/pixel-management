// 전투 능력치 표: 단원의 체력·공격·방어·컨디션, 적 능력치 표(틀 × 등급 × 의뢰 난이도), 예상 전력비, 전투 기록 판정.
// 순수 계산만 한다 — 화면도, Math.random 도, 게임 상태 변경도 없다 (Game 은 읽기만 한다).
// 지금은 '그림자' 단계: 의뢰 결과는 여전히 판정(성공 확률)이 정하고, 이 표로 돌린 전투는 기록만 남긴다.
// 설계: docs/plans/battle_stats/design.md (2~7장), 고친 점: verify_findings.md, 만든 것: stage01_notes.md
'use strict';

const Stats = (() => {
  // ───────── 조정값 ─────────
  // 시작값은 설계서 그대로다. 실제 게임에 맞는 값은 다음 작업(보정)에서 tools/sim/shadow.js 로 재서 정한다.
  // 도구는 스크립트 앞머리에 var STAT_KNOBS = { ENEMY_K: 0.7, KIND_K: { boss: 1.1 }, ARCH: { blob: { hp: 1.6 } } } 처럼 두어 덮어쓴다.
  const KN = {
    K: 0.25,            // 피해 배율 (전투 길이만 바꾼다). 시험: 0.25 는 중앙값 11초 — 목표 18~25초는 0.10~0.12 근처
    HEAL_K: 0.25,       // 치유 배율 (설계: K 와 같은 값)
    ENEMY_K: 0.8,       // 적 전체 배율. 시험: 0.8 은 초반(1~60일) 승률 52~58%, 0.6 은 후반이 너무 쉽다 — 한 값으로는 안 맞는다
    SUPPORT_K: 0.4,     // 지원 부대(의뢰주 병사) 배율. 설계 시작값 0.6 → 검증 3번에 따라 낮춤 (공짜 아군의 몫을 줄인다)
    VILLAGER_K: 0.76,   // 마을 자경단은 지원 병사보다 약하다 (옛 전투의 0.65 / 0.85)
    TRAINEE_K: 0.7,     // 머릿수를 채우는 수습 용병 배율 (레벨은 그 용병단에서 가장 낮은 단원 — 검증 3번)
    EXT_K: 1,           // 외부 용병단 배율
    KIND_K: {},         // 의뢰 갈래별 적 배율: normal / story / capStory / boss / campaign / final (없으면 1)
    CAL_KIND: { monster: 1.291, soldier: 1.1 },   // 예상 전력비 보정 (적 갈래별): 반반 지점(R50) 의 역수 — Codex C7 측정(12판×365일, 8,598전): 괴물 0.774, 병사 0.909
    BANDS: [0.81, 0.93, 1.06, 1.38],        // 예상 단계 경계: 무모 < 열세 < 백중 < 우세 < 압도 (C7: 무모 0.7% · 열세 21% · 백중 52% · 우세 85% · 압도 99.7% 승 — 주인 목표: 우세 85~90, 백중 반반)
    GREAT_HP: 0.65,     // 대성공: 우리 단원 모두 체력이 이 비율 이상 (C7: 우세의 대성공 약 32%)
    GREAT_HEADS: 1,     // 대성공: 의뢰의 권장 인원을 채워 보냈을 때만 (검증 3번). 0 이면 끈다
    RETREAT: 1,         // 후퇴 규칙 (우리 쪽만). 0 이면 끈다
    RETREAT_DOWN: 0.5,  // 우리 단원의 이만큼이 쓰러지고
    RETREAT_RATIO: 0.5, // 남은 체력이 적의 이 비율 아래면 물러난다
    AID_CAP: 0.08,      // 파티 성공률 보정(행운·매의 눈…)이 공격에 주는 덤의 상한 (검증 10번)
    APT_MAX: 1.2,       // 의뢰 유형 적성 상한 (덤만 있다: 1.00~1.20)
    COND_EXP: 1,        // 컨디션 곱을 누르는 지수 (1 = 그대로)
    ELV_SHIFT: 0,       // 적 레벨 전체 이동
    LATE_STEP: 1,       // ★8 부터 별 하나에 오르는 적 레벨
    FINAL_REQ: 3000,    // 최종 결전은 요구 전투력을 이 값으로 나눠 배율을 삼는다 (요구 전투력 공식이 다르다)
    LIMIT: 90,          // 전투 시간 제한(초)
    PIERCE: { fire: 0.5, curse: 0.5, holy: 0.5, bolt: 0.3 },   // 투사체별 방어 관통 (화살·단검·근접은 0)
    // ── 3단계: 전투가 결과를 정하는 모드(Game.RESOLVE === 'battle')에서만 읽는 값. 'roll' 모드에서는 아무 데서도 읽지 않는다 ──
    // 설명과 근거: docs/plans/battle_stats/stage3_notes.md
    BOARD_W: [0.05, 0.12, 0.16, 0.34, 0.33],   // 새 의뢰의 예상 단계 비율 (무모 열세 백중 우세 압도): 쉬운 것부터 벅찬 것까지 늘 보이게
    BOARD_TOP: 3,       // 길드 전력 눈금을 재는 용병단 수 (전력 순 상위). 의뢰마다 그중 하나에 맞춘다 — 약한 용병단에게도 맞는 의뢰가 오른다
    LOSS_PAY: 0.1,      // 실패한 의뢰의 기본 보수 비율 (오늘과 같다)
    LOSS_PAY_SHARE: 0.5,  // + 무찌른 적 전력 비율 × 이 값 (적의 절반을 꺾고 물러나면 보수의 35%)
    RETREAT_MORALE: 0.5,  // 질서 있게 물러난 실패의 사기 하락 배율 (-6 → -3)
    GRACE_DAYS: 7,      // 패배 뒤 이 날수 동안은 주급 탈주·불만 탈주가 없고, 못 준 급료는 빚이 되지 않는다 (유예 주간)
    GRACE_EVERY: 14,    // 유예 주간은 이 날수에 한 번만 새로 열린다
    DEBT_WEEKS: 1,      // 전투 모드의 파산선: 빚이 주급 이만큼(주)을 넘을 때 (최소 300, 오늘의 선). 출격 중인 단원의 주급 한 번으로 파산하지 않게
    // 최종 결전 사천왕 (paceRule >= 4 판, docs/plans/2026-12-05_final_battle_four_kings.md §5·§8 — GPT D24 K7 후보 채택, 12-05 대장·영웅 개편 뒤 재측정):
    // KINGS_LV 간부·정예·수장의 레벨 (봉인 준비 = 5개 단 평균 50 근처 기준), KING_K 자리별 간부 배율(선봉·맹장·주술·사냥꾼), ELITE_K 휘하 정예,
    // RAID_BOSS_K 토벌전 재앙 수장 (RAID_BOSS_HP 는 그 체력에만 더 곱함), RAID_KING_K 토벌전에 합류한 간부 (각개 전투 값에 곱)
    KINGS_LV: 60, KING_K: [2.72, 1.85, 1.38, 2.50], ELITE_K: 1.13, RAID_BOSS_K: 3.45, RAID_BOSS_HP: 1, RAID_KING_K: 1.04,
    // 밸런스 1차 (paceRule >= 8 판만 — Game.kingsKN(), docs/plans/2026-12-06_balance_pass1.md §4): 위 사천왕 값 가운데 덮어쓸 것.
    // rule 8 판은 ★ 재기준(BM_ELV8) 으로 같은 레벨에서도 금화·장비가 얇아, 봉인 준비(네 단 평균 L49+) 결전 편성 25벌 × 12시드에서 위 값은
    // 첫 결전 74% · 각개 전투 선봉 76 · 맹장 71 · 주술 88 · 사냥꾼 87% · 토벌전 합류 2명 17%. 자리를 고르게 (KING_K) 하고 합류 간부를 낮춰 (RAID_KING_K 1.04 → 0.7)
    // 첫 결전 91% · 각개 전투 84/81/93/90 · 토벌전 합류 0명 100 · 1명 88 · 2명 46% (시안 §8.1 띠). 옛 판(rule 4–7)은 위 값 그대로.
    // RAID_CAL: 토벌전 예상(겉 예상 = 봇이 읽는 값, 보고서의 R)의 R 에 곱하는 보정 (raidSpec 의 spec.calK, Stats.forecast). 겉 예상은 수장 + 예상 합류만 보고
    // 각개 전투 위험을 모르므로 없으면 겉 「우세」(R 1.06+) 편성의 실제 첫 결전이 약 70%. 0.45 = 겉 R 약 2.4 를 우세로 — 봇 48판 첫 결전 89%
    KINGS8: { KING_K: [3.9, 2.0, 1.65, 2.5], RAID_BOSS_K: 3.0, RAID_KING_K: 0.7, RAID_CAL: 0.45 },
    // 결전 무게 (paceRule >= 5 판의 세력 결전, 주인 12-05 — 첫 시험값): 적 편 특수 유닛 배율 CHAMP_K [3단 대장급, 4단 대장급], CHAMP_KH 영웅급,
    // CHAMP_ALLY 길드가 주도하지 못하는 결전(A 전·수도 결전은 S 전)에서 아군 쪽 같은 편성의 배율, CAP_K 수도 결전의 나머지 적·아군 병사 배율 (레벨은 KINGS_LV)
    // CHAMP_LV 길드가 주도하는 보통 결전(A 이상)의 적 레벨 바닥 [A, S] — 의뢰 ★ 로 정해지는 레벨은 그 무렵 길드보다 한참 낮다
    CHAMP_K: [1.6, 2.4], CHAMP_KH: 2.0, CHAMP_ALLY: 1.3, CAP_K: 1.5, CHAMP_LV: [30, 42],
    BM_FINAL_K: 0.5,    // 전투 모드: 최종 결전의 적 배율 (재앙이 오늘보다 이른 길드 단계에 일어난다 — 길드 성장이 느려서)
    INJ_WIN: 0.6,       // 이긴 전투에서 쓰러진 단원이 다칠 확률 (설계 6장)
    INJ_LOSE: 0.9,      // 진 전투에서 쓰러진 단원이 다칠 확률
    INJ_LOW: 0.3,       // 서 있었지만 체력이 25% 아래인 단원의 가벼운 부상 확률 (1~2일)
    DEATH_P: 0.3,       // 특별한 전투(보스·최종 결전·이야기의 마지막 장)의 대참사에서 쓰러진 단원의 사망 확률 (오늘 값)
    GUILD_FLOOR: 3,     // 사망으로 길드 인원이 이 아래로 내려가지 않는다
    EXT_KEEP: 0.5,      // 진 전투에서 쓰러진 외부 용병단원이 돌아올 확률 (최대 EXT_LOST_CAP 명 잃는다, 이기면 잃지 않는다)
    EXT_LOST_CAP: 2,
    BM_LATE_STEP: 3.5,  // 전투 모드(일반 의뢰): ★8 부터 별 하나에 오르는 적 레벨 (반올림. 기본 표는 1 — 후반에는 가장 높은 별도 쉬워 어려운 의뢰가 없었다. 3 은 241~365일 게시판의 열세 이하가 26~38%)
    BM_LOW_K: [1, 0.6, 0.75, 0.9],   // 전투 모드(일반 의뢰): ★1·★2·★3 적 배율 (갓 만든 1레벨 용병단도 ★1 은 이길 만하게. ★4 부터 1)
    // 전투 모드의 예상 보정 (CAL_KIND 에 더 곱한다). 2차 맞춤(stage3 fix): 시드 1~24 와 201~212 × 365일 36,855전(보낸 것 + 살펴본 것)에서,
    // 갈래마다 우세 승률 87%·백중 50% (약하게 열세 17%·압도 99%)에 가장 가까운 곱을 차원(머릿수·우리 레벨·적 틀·의뢰 갈래)을 번갈아 맞췄다
    // (표본이 작은 갈래는 1 쪽으로 줄인다). 맞춤 스크립트와 표: stage3_notes.md
    BM_CAL_ARCH: { soldier: 0.98, grunt: 1.091, beast: 1.048, brute: 1.14, armored: 1.185, caster: 0.945, blob: 1.02 },
    // 특별한 의뢰 갈래 (표본: 보스 304, 대장 이야기 499, 이야기 664, 결전 4,206, 최종 38)
    // C21 보정 3판: boss 0.912 → 0.866 (BM_CAL_BOSS 와 함께), capStory 0.952 → 0.967, story 1.021 → 0.956, campaign 1.009 → 0.94 (한 용병단 결전 백중 46%·우세 84%
    // — 여러 용병단 결전은 BM_CAL_GROUPS 가 따로 센다), final 그대로
    // 3판 검토 (stage3_notes.md 「Calibration v3」 Review fixes): 적 원거리·양쪽 치유(BM_CAL_FOE·BM_CAL_HEAL)를 세자 이야기 의뢰의 낙관(우세 71%)은 적 궁수·마법사 몫이었다 —
    // story 0.956 → 1, capStory 0.967 → 0.95, campaign 0.94 → 0.961, boss 0.866 → 0.87 (BM_CAL_BOSS·BM_CAL_HEAL.boss 와 함께)
    BM_CAL_SPECIAL: { boss: 0.87, capStory: 0.95, story: 1, final: 0.966, campaign: 0.961 },
    // 머릿수 보정 (검증 1번): 우리 단원(수습·지원 부대 빼고) 1·2·3명일 때 R 에 곱한다 (4명 이상 1). 후퇴 규칙은 우리 단원의 절반이 쓰러지면 물러나므로
    // 한두 명이 나간 판은 한 명만 쓰러져도 끝난다 — 능력치만 보는 margin 은 그것을 모른다 (맞춤 전 R50: 1명 1.07, 2명 1.14, 3명 1.02, 4명 1.00)
    // 2명 0.984 → 0.94 (주인 결정 7): 대장 방식·레벨과 함께 다시 맞췄다 (아래 BM_CAL_LEAD 의 맞춤). 2명 파티(부상·탈진으로 줄어든 판)가
    // 한 부대 시험에서 백중 39%·우세 88% 였다. stage3_notes.md 「One-company polish」
    // 1명 0.95 → 0.9 (주인 결정 7 검토): 혼자 나간 판(대장만 남은 한 부대)이 새 시드까지 모은 한 부대 시험 1,300전에서 백중 33%·우세 76% 였다 → 53%·85%
    // C21 보정 3판 (stage3_notes.md 「Calibration v3」): 아래 BM_CAL_ROLE·BM_CAL_ALLY 와 함께 다시 맞췄다 (1명 0.9 → 0.965, 2명 0.94 → 0.972).
    // 머릿수의 몫 대부분은 「대원이 근접인가 원거리인가」와 「지원 부대의 몫」이었다 — 줄어든 파티는 보통 원거리·치유 대원이 빠진 판이다
    // 3판 검토: 원거리 몫을 MIN_N(3) 머리 이상으로 나누게 되자(혼자 나간 궁수가 원거리 몫을 다 받지 않는다) 1명 0.965 → 1.048, 2명 0.972 → 1.005
    BM_CAL_HEADS: [1, 1.048, 1.005, 1, 1],
    // 대장의 싸움 방식 보정 (주인 결정 7): margin 은 적을 치는 기술과 치유만 센다 — 근접 대장은 앞줄로 걸어 들어가 먼저 쓰러지고(3~4명 파티에서는
    // 대장 하나가 후퇴 규칙의 절반이다), 아군을 북돋는 기술(전술 지시 공격+25%·방어+20%, 철벽 방진 방어+40%, 노병의 호통 ±20%)은 보이지 않는다.
    // 첫 대장마다 같은 단어가 다르게 맞았다 (한 부대 시험의 백중 승률: 해결사 39%·창기병 48%·검성 51% … 전술가 87%). 용병단마다 대장의 첫 기술이
    // 사거리 RANGE_MIN 이상(활·마법·치유)이면 ranged, 아니면 melee 를 곱하고(창기병의 창 16 은 근접), 자기 쪽을 북돋는 기술(tgt 'self' + buff)이 있으면
    // rally 를 더 곱한다. 대장 없는 용병단·외부 용병단은 1. 여러 용병단은 수습을 뺀 인원으로 평균한다. 모두 1 이면 끈다.
    // 맞춤: 다부대 봇이 살펴본 의뢰 전부(시드 201~212·301~312·401~412 × 365일, 24,383전)와 한 부대 시험 전투(첫 대장 9명, 35,109전)를 같은 무게로,
    // 조각마다 우세 87%·백중 50% 에 가장 가까운 곱 (stage 3 의 calib 방식, 대장 방식·머릿수 2·우리 레벨을 번갈아). 보낸 전투만으로 맞추면 봇이 보내지 않는
    // 열세가 빠져 원거리 대장을 지나치게 올린다 (첫 시안 1.119: 다부대 봇 백중 47 → 41%). 근거: stage3_notes.md 「One-company polish」
    // C21 보정 3판: 대원의 방식(BM_CAL_ROLE)을 따로 세자 대장 몫이 0.98 / 1.082 / 1.035 → 1 / 1.109 / 1.068 이 되었다. heal(새 값): 첫 기술이 치유인 대장
    // (야전 의무관·순례 기사·성광 기사…) — 예전에는 ranged 로 셌다. 맞춤값은 1.117 이지만 새 시드의 성광 기사가 백중 33%·우세 75% 로 낙관이라
    // 예전 값(1.082) 쪽으로 낮췄다 (한 부대 봇의 야전 의무관은 그만큼 조심스럽게 읽힌다: 백중 50 → 60%). 없으면 ranged 를 쓴다
    // 3판 검토: 원거리 몫(BM_CAL_ROLE)이 대장도 함께 세고 치유는 양(BM_CAL_HEAL)으로 세자 melee 1 → 1.029, ranged 1.109 → 1.056, heal 1.08 → 1.066,
    // rally 1.068 → 1.063 (대장 없는 용병단 대비. 다시 맞춘 값 — 새 시드의 성광 기사는 아래 표)
    // aideRally (5인 용병대 P1, 설계안 §7 「leadStyle·roleCal 은 부관도 봄」): 부관 키트로 선 부관(u.aide 1)의 특기가 집결(자기 쪽 버프)이면 그 용병단에 곱한다
    // (정예 부관 왕국·북부·붉은 모래·바람초원). 첫 값은 대장 rally 와 같게 둔 자리 값 — BM_CAL_* 재보정(GPT D)에서 맞춘다. 대장의 rally 와 겹치면 둘 다 곱한다
    // D5 예상 재보정 후보 2 (2026-12-03, GPT-QA D5-company5-combined-check 「후보 2」 — λ=5, 재분류 백중 52.3%·우세 89.5%, 별도 24판 54.1%·86.1%): 이전 값은 was 주석
    // was { melee: 1.029, ranged: 1.056, heal: 1.066, rally: 1.063, aideRally: 1.063 }
    BM_CAL_LEAD: { melee: 1.0935, ranged: 1.1271, heal: 1.1245, rally: 0.9999, aideRally: 1.0281, RANGE_MIN: 40 },
    // 전투 패시브의 몫 (5인 용병대 P2, 설계안 §7 「오라는 forecast 배율」): 우리 용병단마다 굴림 대응(passiveRoll, js/classes.js)의 전투력 곱^pow ×
    // (1 / 부상 배율)^prot, 머릿수로 평균. 자기 능력치 곱(self)은 muster 가 st 에 이미 구웠다. 첫 값은 굴림 대응 그대로 — GPT D3 재보정 자리. pow 0·prot 0 = 끔
    // D5 예상 재보정 후보 2 (2026-12-03, GPT-QA D5-company5-combined-check 「후보 2」 — λ=5, 재분류 백중 52.3%·우세 89.5%, 별도 24판 54.1%·86.1%): 이전 값은 was 주석
    // was { pow: 1, prot: 0.5 }
    BM_CAL_PASSIVE: { pow: 1.018, prot: 0.347 },
    // 대장 궁극기의 몫 (5인 용병대 P3, 설계안 §7 「ultValue」): 우리 용병단마다 대장 궁극기 계열(cat)의 값 × 발동 확률 × 각성(pow)을 R 에 곱한다
    // (적 쪽의 이름 있는 대장 궁극기는 나눈다). 발동 확률 = 표의 fire (js/classes.js CAPTAIN_ULT, 백중 이하에서 잰 값) × band[궁극기를 빼고 본 단어] —
    // 어려운 싸움일수록 조건(아군 쓰러짐·체력 낮음·「압박」)이 잘 맞는다 (33명 평균 백중 이하 80%·우세 68%·압도 24% → band 우세 0.85·압도 0.3).
    // 계열 값은 어림: V 11~16(최상급 대원 15초 몫의 0.5~0.75)이 5명 용병단 화력의
    // 약 10% → R 로 약 5% 를 발동 확률만큼. GPT D4 가 단어별 발동률과 켬/끔 승률로 다시 맞춘다. 모두 0 = 끔
    // D5 예상 재보정 후보 2 (2026-12-03, GPT-QA D5-company5-combined-check 「후보 2」 — λ=5, 재분류 백중 52.3%·우세 89.5%, 별도 24판 54.1%·86.1%): 이전 값은 was 주석
    // was { D: 0.05, C: 0.05, P: 0.04, R: 0.05, B: 0.04, band: [1.1, 1.05, 1, 0.85, 0.3] } (대장별 fire 도 함께 — js/classes.js CAPTAIN_ULT 바로 위 「이전 fire (P3 값)」 주석)
    BM_CAL_ULT: { D: 0.0546, C: 0.0356, P: 0.0271, R: 0.0501, B: 0.051, band: [1.1061, 0.8817, 1, 0.9494, 0.3382] },
    // 대원의 싸움 방식 (C21 보정 3판, 새 값): 대장이 아닌 우리 단원(수습 빼고, 외부 용병단 포함)마다 첫 기술로 melee(사거리 < RANGE_MIN) / ranged / heal(치유)을
    // 고르고, 그 곱을 우리 단원 수로 기하 평균한다 (대장 자리는 1 — BM_CAL_LEAD 가 센다). margin 은 공격력·체력을 어디서 쓰든 똑같이 센다.
    // 실제 전투에서 근접 대원은 앞줄로 걸어 들어가 먼저 맞고 먼저 쓰러지며(후퇴 규칙은 쓰러진 머릿수를 센다), 원거리 대원은 뒤에서 끝까지 친다.
    // 같은 대장도 대원 구성에 따라 다르게 맞았다 — 다부대 봇의 첫 용병단(성직자 둘 + 전사)과 한 부대 봇(전사·성직자·궁수)이 전술가 백중 32% / 68% 로
    // 갈린 까닭이 이것이다 (대장 key 별 상수로는 두 봇을 함께 못 맞춘다). 근거: stage3_notes.md 「Calibration v3」
    // 3판 검토 (새 꼴): 대원마다 곱하던 ranged 1.284·heal 1.101 은 근접 대장 + 근접 1 + 원거리 2(다부대 봇의 후반 주력)를 낙관(우세 76%)으로, 혼자 나간
    // 궁수를 1.284 그대로 읽었다. 이제 원거리 머릿수(대장 포함, 첫 기술 사거리 ≥ RANGE_MIN 이고 치유가 아닌 것)의 몫 s = 원거리 / max(머릿수, MIN_N) 로
    // R × ranged^s × ranged2^(s²) — 원거리가 늘수록 그 몫이 커진다(앞줄이 얇아질수록 적이 걸어오는 동안 맞는 화살이 많다). 혼자인 궁수는 s = 1/3.
    // 치유 대원의 몫은 치유량으로 BM_CAL_HEAL 이 센다. 1 / 1 = 끔
    // D5 예상 재보정 후보 2 (2026-12-03, GPT-QA D5-company5-combined-check 「후보 2」 — λ=5, 재분류 백중 52.3%·우세 89.5%, 별도 24판 54.1%·86.1%): 이전 값은 was 주석
    // was { ranged: 1.1774, ranged2: 1.268 }
    BM_CAL_ROLE: { ranged: 1.1588, ranged2: 1.0999, MIN_N: 3 },
    // 적의 원거리 (3판 검토, 새 값): 적 가운데 첫 기술이 원거리인 몫 e 로 R × ranged2^(e²). 우리 원거리가 margin 보다 센 것과 같은 까닭으로 적 궁수·마법사도
    // margin 보다 세다 — 이야기 의뢰(적 원거리 몫 0.39)가 우세 71% 였던 까닭. 두 봇에서 같은 크기(ln R −0.18 × e)로 보였다. 1 = 끔
    BM_CAL_FOE: { ranged2: 0.7022 },
    // 치유의 양 (3판 검토, 새 값): margin 은 치유를 체력에 조금 더할 뿐이라(rho 의 0.6·T) 실제 전투에서 치유가 막아 내는 몫을 양쪽 모두 적게 센다 (Q25: 적 치유가
    // 받은 피해의 80% 를 되돌렸다). R × ours^(우리 초당 치유 / 적 초당 피해) × foe^(max(0, 적 초당 치유 / 우리 초당 피해 − FREE)) — 둘 다 k = 1 의 sideOf.
    // 적 치유가 우리 피해의 0.4 이상인 병사 의뢰가 백중 5~22%·우세 56~68% 였다 (두 봇 모두). 두 봇의 고레벨 엇갈림도 대부분 이것이다(한 부대 봇은 레벨이 오를수록 치유가
    // 많고 다부대 봇은 적다). 보스 판은 ours 대신 boss (기절·큰 한 방 앞에서 치유가 덜 통한다). 두 비율은 CAP 에서 멈춘다(받는 피해보다 많은 치유는 더 세지 않는다 —
    // 약한 적을 상대로 R 이 수천이 되지 않게). 1 = 끔
    // D5 예상 재보정 후보 2 (2026-12-03, GPT-QA D5-company5-combined-check 「후보 2」 — λ=5, 재분류 백중 52.3%·우세 89.5%, 별도 24판 54.1%·86.1%): 이전 값은 was 주석
    // was { ours: 1.7248, foe: 0.353, boss: 1.18 }
    BM_CAL_HEAL: { ours: 1.7772, foe: 0.4792, FREE: 0.2, boss: 1.1822, CAP: 1 },
    // 지원 부대의 몫 (C21 보정 3판, 새 값): R × ALLY^(아군 쪽 힘(체력 × 공격) 가운데 의뢰주 지원 부대의 몫). 지원 병사는 자기 부대 줄에서 따로 싸우다
    // 부대장이 쓰러지면 무너져 달아나고, 전투는 「우리 단원의 절반이 쓰러지면」 끝난다 — margin 은 그 힘을 우리 힘과 똑같이 센다. 1 = 끔
    // 3판 검토: 다시 맞춰 0.541 → 0.506 (지원 몫 0.3 이상의 비관은 대부분 적 원거리·치유 몫이었다)
    // D5 예상 재보정 후보 2 (2026-12-03, GPT-QA D5-company5-combined-check 「후보 2」 — λ=5, 재분류 백중 52.3%·우세 89.5%, 별도 24판 54.1%·86.1%): 이전 값은 was 주석
    // was 0.506
    BM_CAL_ALLY: 0.5374,
    // 함께 나간 용병단 수(직속 + 외부)별 곱 [-, 1개, 2개, 3개] (C21 보정 3판, 새 값). 세 용병단 결전은 맞춤 전 백중 29%·우세 80%, 새 시드에서도 30%·73%
    // — 세 부대가 세 줄로 나뉘어 가장 약한 용병단의 줄이 먼저 무너진다. 두 용병단은 시드마다 41~69% 로 흔들려 1 로 둔다
    BM_CAL_GROUPS: [1, 1, 1, 0.914],
    // 보스 (C21 보정 3판, 새 값): arch = 보스의 적 틀 보정(BM_CAL_ARCH)에 거는 지수 — 보스는 혼자 적 힘의 절반 가까이를 쥐어 그 틀의 몫이 일반 우두머리보다
    // 크다 (보스마다 R50 이 서리 0.86·오아시스 0.87·밀밭 0.91·은빛 숲 0.96·안개 1.05 로, 틀 보정만큼 한 번 더 어긋나 있었다). sure = 보스 판의 ln R 에 곱하는
    // 확신도 — 체력 7배·기절 광역기의 보스 판은 몇 번의 큰 타격이 승패를 갈라 결과 곡선이 완만하다 (기울기 9, 일반 의뢰 16). 1 / 1 = 끔
    // 3판 검토: sure 0.65 → 0.6 (boss 0.87·HEAL.boss 와 함께, 다부대 봇 백중 51%·우세 88% 에 가장 가까운 칸)
    // 엔진 VER 2 2판(원거리 달리기, 2026-11-28)에서 다시 쟀다: 보스 제안 백중 50.0%(n 970)·우세 88.8%(n 447) — 격자 맞춤의 최선(sure 0.65~0.7)과 잡음 안에서 같아 그대로 둔다
    // (stage3_notes.md 「Engine VER 2」 Round 2)
    BM_CAL_BOSS: { arch: 1.5, sure: 0.6 },
    // 우리 레벨 보정 (검증 4번 초반): [우리 단원 평균 레벨 이하, 곱] 의 계단. 레벨이 낮은 파티는 같은 R 에서 더 졌다
    // (맞춤 전 R50: 1~3레벨 1.08, 4~9레벨 1.02~1.03, 10~16레벨 1.00, 17레벨+ 0.98). 처음에는 적 레벨로 맞췄으나 새 시드의 1~30일이 여전히 우세 78% 였다.
    // 주인 결정 7: BM_CAL_LEAD 와 함께 다시 맞췄다 (3단계 값 0.879 / 0.928 / 0.946 / 1 / 1.005 / 1.034 — 원거리 대장이 많은 후반 파티를 높게 읽던 몫이 레벨 계단에 들어 있었다)
    // 주인 결정 7 검토: ≤9 계단 0.969 → 0.958. 새 시드(다부대 봇 6 × 12판 × 365일, 한 부대 3 × 12판 × 120일)에서 다부대 봇의 61~120일이 백중 45%·
    // 열세 13% 로 낙관이었다 (한 부대는 같은 날 55% 로 오히려 조심). 같은 무게의 맞춤은 0.969 에 머문다 — 두 무리가 같은 레벨에서 엇갈리므로 안전한 쪽으로
    // 반쯤 기울였다 (다부대 61~120일 백중 45 → 47%, 한 부대 51 → 53%). stage3_notes.md 「One-company polish」 Review fixes
    // C21 보정 3판: BM_CAL_ROLE·BM_CAL_ALLY 와 함께 다시 맞췄다 (0.887 / 0.944 / 0.958 / 0.99 / 0.983 / 0.977 → 아래). 원거리 대원이 1.284 로 따로 서면서
    // 계단 전체가 그만큼 낮아졌다 (보통 파티의 곱은 비슷하다)
    // 3판 검토: 치유·원거리 몫과 함께 다시 맞췄다 (… 1.009 / 1.015 / 1.024 → 아래. 고레벨 계단이 1 로 돌아왔다 — 그 몫은 치유량이었다)
    // D5 예상 재보정 후보 2 (2026-12-03, GPT-QA D5-company5-combined-check 「후보 2」 — λ=5, 재분류 백중 52.3%·우세 89.5%, 별도 24판 54.1%·86.1%): 이전 값은 was 주석
    // was [[3, 0.862], [6, 0.915], [9, 0.968], [12, 0.994], [16, 0.988], [999, 0.994]]
    BM_CAL_OWNLV: [[3, 1.0568], [6, 1.0415], [9, 1.0239], [12, 0.956], [16, 1.0114], [999, 0.9379]],
    BM_BOARD_EXTRA: 3,  // 전투 모드: 게시판의 일반 의뢰 칸 + 이만큼 (오늘 3 + 게시판 시설)
    // 중반 경제 (주인 결정 5): 60~120일에 만들어진 마감 있는 의뢰의 보수(금화)와 명성에 1 + 값 × 곡선을 곱한다. 곡선은 BM_MID_DAYS 의 사다리꼴
    // (59일까지·121일부터 0 = 오늘 그대로, 72~110일 1). 등급은 명성만 올리므로 S 시기는 명성이 정한다 — 금화만 ×1.5 로는 S 141 → 140일 (시드 1~12).
    // 마감 없는 의뢰(이야기·대장 이야기·보스·최종)는 덤이 없고, 실패해서 잃는 명성은 덤을 뺀 값으로 센다 (주인 결정 6: 패배의 값은 그대로).
    // 명성 ×3.25·금화 ×1.25 (72~110일): S 141/130 → 105/105일 (시드 1~12 / 13~24). 근거: stage3_notes.md 「Mid-game economy」
    BM_MID_PAY: 0.25,   // 금화: 가장 높을 때 ×1.25 (중반 살림이 조금 낫게. 더 올리면 S 는 그대로이고 후반 금화만 는다)
    BM_MID_REP: 2.25,   // 명성: 가장 높을 때 ×3.25 (S 를 90~110일로 당기는 값. 2 는 S 112/108일, 2.5 는 107/101일 — 시드 1~12 / 13~24)
    //                     후반 성장 개편 판(s.paceRule)은 이 값 대신 RANK_TUNING.pace.midRep (1.0 — js/data.js, Game.midRep())
    BM_MID_DAYS: [59, 72, 110, 121],   // 사다리꼴 [오르기 시작, 다 오름, 내리기 시작, 다 내림] (날짜. 의뢰가 만들어진 날 기준)
    // ── 4단계: 시간 제한과 후반 게시판 (stage3_notes.md 「Stage 4」) ──
    // 시간 보정 (Q5 #224, Q6 #721): margin 은 누가 이기는가만 보고 시간을 모른다. 시간 안에 적을 무너뜨려야 하는 전투(field)에서 두 가지를 센다 —
    //  ① 빠르기 보정: R × (MID·LIMIT / max(killTime, EDGE·LIMIT))^BIAS. 3단계 보정은 모든 field 전투를 한데 맞춰서, 빨리 끝나는 판은 조금 낮게,
    //     느린 판은 높게 읽었다 (같은 R 에서 killTime 9~15초 판은 R 이 2.5~4% 모자랐고, 25~40초 판은 봇 0~5%·소수 부대 시험 7% 넘쳤다). MID 에서 1 이라 평균은 그대로
    //  ② 시간 초과: ①의 R 이 말하는 승률 p0 = R^b / (1 + R^b) (b = SLOPE) 에 시간 안에 끝낼 확률
    //     S = 1 / (1 + ((killTime − EDGE·LIMIT) / (TAU·LIMIT))^K) 를 곱하고 (p = p0·S), 다시 R = (p / (1 − p))^(1/b) 로 돌린다.
    //     이기기 쉬운 판(압도)은 크게, 이미 어려운 판은 조금만 깎인다 — 느린 판에는 압도가 없다
    // 버티는 의뢰(hold)는 그대로. 첫 시안(R × (0.22·LIMIT / killTime)^1.5, 한쪽만)은 압도·우세에 맞추느라 느린 판의 무모·열세·백중을
    // 한 단계 넘게 떨어뜨렸다 (무모 17%·열세 46%·백중 70% 승, 4단계 검토 1번) — 20~30초 판의 패배는 대부분 시간 초과가 아니라 주고받기였다.
    // 맞춤: 소수 부대 시험(시드 8101~8112, 별을 무모까지 고르게, 20,152 field 전투)과 봇 게임(시드 8501~8512, 보낸 것 + 본 것, 9,212)의
    // 같은 무게 최대우도. 근거: stage3_notes.md 「Stage 4」
    BM_TIME_EDGE: 0.13,  // ①의 아래 끝과 ②가 시작하는 곳: LIMIT × 0.13 ≈ 12초
    BM_TIME_MID: 0.2,    // ①이 1 인 곳: LIMIT × 0.2 = 18초 (이보다 빠르면 R 이 조금 오르고 — 12초 이하 ×1.035 — 느리면 내린다: 30초 ×0.96, 45초 ×0.93)
    BM_TIME_BIAS: 0.1344,  // D5 후보 2 (was 0.08). ①의 지수 (0 = ① 끔)
    BM_TIME_TAU: 0.8744,   // D5 후보 2 (was 0.77 ≈ 69초: 30초 ≈ 0.93, 45초 ≈ 0.80, 80초 ≈ 0.51). ② EDGE 를 넘은 시간이 TAU × LIMIT(≈ 79초) 이면 시간 안에 끝낼 확률 반반 (K 와 함께 killTime 30초 ≈ 0.95, 45초 ≈ 0.86, 80초 ≈ 0.57)
    BM_TIME_K: 2.0887,      // D5 후보 2 (was 1.9). ② S 의 가파름. 0 = 시간 보정 ①② 모두 끔 (3단계의 예상 그대로)
    BM_TIME_SLOPE: 13,   // ② b: ①의 R → 승률 곡선의 기울기 (logit 승률 = b · ln R, R 1 = 반반. 같은 시험의 맞춤 12.7~14)
    BM_TIME_HEAL: 0.6,  // killTime: 적의 치유를 이만큼 빼고 센다 (margin 의 rho 와 같은 0.6)
    BM_TOP_STEP: 3.5,   // 전투 모드(일반 의뢰) ★11~14 의 별 하나에 오르는 적 레벨 (BM_LATE_STEP 과 같으면 3단계 그대로)
    BM_LATE_OPEN: [150, 30],   // 재앙 없이 높은 별 열기 (S 등급일 때): [★11 이 열리는 날, 별 하나 더 열리는 간격(일)] — 150·180·210·240일에 ★11~14. 간격 0 = 끔 (3단계: ★10 에서 멈춤)
    // 밸런스 1차 적 ★ 재기준 (paceRule >= 8 판의 전투 모드 일반 의뢰만 — Game.starTab(), plan 2026-12-04 §4 「★10+ = 최상급 5인 파티 기준선」):
    // ★8..14 의 적 레벨 (옛 15·18·22·25·29·32·36). ★10 = 40 은 최상급이 다 찬 5인 파티(L20–30)에게 백중–우세, ★14 = 64 는 L35 단에 우세·L45 단에 압도.
    // 봇 rule 8 판 가장 센 용병단의 실측 백중(R 1.0) 레벨은 L15 → 27 · L25 → 56 · L35 → 67 · L45 → 82. 더 세게(★10 46–55, ★14 72–74) 하면
    // 손실·부상으로 금화가 D250 에 1/3 로 줄고 48판 중 파산·미종료·멸망이 6–9판 (옛 표 1판) 이라 이 값 (48판 중 다른 세력 제패 3). 옛 판은 ELV_BM 그대로 (null = 옛 표)
    BM_ELV8: [22, 30, 40, 46, 52, 58, 64],
    BM_CAP_AHEAD: 4,    // 전투 모드의 별 상한: 길드 등급 + 이 값 (오늘은 +2. 재앙 뒤에는 LATE_MAX_LEVEL 까지) — 상한 안에 벅찬 의뢰가 들게 (검증 3번)
  };
  // 능력치 공식의 계수
  const ATK_W = [1, 0.3, 0.1];            // 공격 = 가장 높은 능력치 + 0.3·둘째 + 0.1·셋째
  const DEF_STR = 0.3, DEF_HP = 0.1;      // 방어 = 0.3·힘 + 0.1·체력 + 방어구
  const ARMOR_DEF = { plate: 3, leather: 1.5, robe: 0.6 };   // 방어구 종류별 방어 (× 등급 배율). 물건에 저장하지 않는다
  // 적 기준 곡선: 레벨 L 의 평균적인 장비 갖춘 병사 [기본, 레벨당, 레벨²당] (n = L - 1)
  const REF = { hp: [28, 5.2, 0.085], atk: [10, 3.2, 0.055], def: [5, 1.25, 0.018] };
  // 괴물 틀 (js/content.js ENEMIES[*].arch)
  const ARCH = {
    grunt:   { hp: 1.0, atk: 1.0,  def: 1.0, speed: 27 },   // 고블린 산적 오크 리자드맨
    beast:   { hp: 0.9, atk: 1.25, def: 0.6, speed: 36 },   // 들늑대 지옥견 하피 거미
    brute:   { hp: 1.3, atk: 0.85, def: 0.7, speed: 22 },   // 트롤 설인 전갈 거인
    armored: { hp: 1.0, atk: 1.0,  def: 2.2, speed: 23 },   // 해골 병사 가고일 데스 나이트
    caster:  { hp: 0.7, atk: 1.15, def: 0.5, speed: 24 },   // 망령 와이번 (원거리, 관통)
    blob:    { hp: 1.9, atk: 0.8,  def: 0.1, speed: 20 },   // 늪 슬라임
  };
  const RANK = {
    minion: { hp: 1,   atk: 1,    def: 1 },
    leader: { hp: 1.6, atk: 1.15, def: 1.1 },   // 병사 부대의 부대장
    big:    { hp: 2.6, atk: 1.4,  def: 1.2 },   // 큰 괴물, 괴물 무리의 우두머리
    boss:   { hp: 7,   atk: 2.0,  def: 1.4 },
  };
  const ELV0 = [0, 1, 2, 3, 5, 7, 9, 11, 12, 13, 14, 15, 16, 17, 18];   // 의뢰 ★ → 적 레벨 (최종 결전 18)
  const GEAR_EQ = { hp: 1.3, atk: 1.3, def: 1.65 };   // 병사의 장비 몫 (레벨 9 에서 다 찬다)
  const BAND_NAMES = ['무모', '열세', '백중', '우세', '압도'];

  const merge = (dst, src) => {
    Object.keys(src || {}).forEach((k) => {
      if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k]) && dst[k] && typeof dst[k] === 'object') merge(dst[k], src[k]);
      else dst[k] = src[k];
    });
  };
  const KNOBS = Object.keys(KN).concat(['REF', 'ARCH', 'RANK']);   // 덮어쓸 수 있는 이름 (도구가 오타를 잡는 데 쓴다)
  if (typeof STAT_KNOBS !== 'undefined' && STAT_KNOBS) {
    const { REF: r, ARCH: a, RANK: k, ...rest } = STAT_KNOBS;
    merge(KN, rest); merge(REF, r); merge(ARCH, a); merge(RANK, k);
  }
  // MOR: 전투 사기 게이지 손잡이 (docs/plans/2026-12-09_morale.md 「구현 순서」 2). KN 밖에 둔다 — 전투 기록의 tab(js/battle.js tablesDigest)이 KN 을 읽으므로
  // MOR_ON=0 판의 기록이 바이트 그대로 남게. 사기 규칙을 쓴 전투(spec.mr)의 tab 에만 이 표가 섞인다.
  // 덮어쓰기: 스크립트 앞머리 var MOR_KNOBS = { ON: 1, FALL: 70 } (bot.js SIM_MOR_KNOBS, "MOR_" 앞글자·{"on":1} 도 받는다).
  // ON 이 켜져 있어야 새 편성(spec)에 mr: 1 이 붙고 사기 규칙으로 싸운다. 꺼져 있으면 아무 데서도 이 표를 읽지 않는다 (옛 규칙·옛 md5 그대로).
  // 기본 켬 (주인 12-10): 10단계(465b6c4)에서 켰다가 12-10 검토로 되돌렸고, 대장 쓰러짐 고침·GPT Q119 실플레이 검수·글 고침(Q119) 뒤 주인 답으로 켬.
  //  {"on":0} (bot.js SIM_MOR_KNOBS, 브라우저 window.MOR_KNOBS = { ON: 0 }) = 옛 규칙·옛 md5
  const MOR = {
    ON: 1,              // MOR: 1 = 새 편성에 spec.mr = 1 (기본 켬 — 주인 12-10). 0 = 옛 규칙 (후퇴·무리 패주 — 옛 md5 그대로)
    START: 60,          // 두 편의 시작 사기 (0~100)
    G0: 1,              // 우리 시작값의 관리 항목(의욕·결속·지휘)을 쓸지 (0 = 모두 끔)
    G0_CLAMP: [55, 66], // 우리 시작값 묶음
    G0_MOR: [65, 0.1, 3],      // 의욕 항목: (출전 단원 평균 의욕 − 65) × 0.1, ±3
    G0_COH: [40, 0.05, 2],     // 결속 항목: (결속도 − 40) × 0.05, ±2
    G0_CMD: 3,          // 오스윈의 특성 「지휘」
    FOE_HERO: 3,        // 적 시작값: 이름 있는 영웅·장군·챔피언이 이끌면 + (한 번만)
    FALL: 115,          // 한 명이 쓰러지면 그 편이 잃는 값 = FALL × 무게 ÷ N × 처치 가중 × 손실 배율 (9단계 맞춤: 첫 값 75)
    FOE_N: 1.35,        // 적 편 N 무게: 적의 N 에 곱한다 (적 한 명 쓰러짐의 몫 = FALL × 무게 ÷ (N × FOE_N)) (9단계 맞춤: 첫 값 1 → 1.2, 12-10 대장 규칙으로 우리 편이 버티는 만큼 1.35 — 같은 편성 백중 패배율을 옛 규칙 ±3 안으로)
    GAIN: 0.25,         // 상대 편이 얻는 값 = 잃은 값 × GAIN × 이득 배율 (9단계 맞춤: 첫 값 0.35)
    W_SUPPORT: 0.5,     // 무게: 신병(수습)·지원군·마을 병사 (단원·외부 용병단·적은 1, 소환수·겁 없는 유닛 0)
    KILLW: 0.15, KILLW_MAX: 5,   // 처치 가중 1 + KILLW × min(K, KILLW_MAX)
    SLAYER: 2.5, SLAYER_MIN: 2,  // 학살자: 처치 K_v ≥ SLAYER_MIN 인 유닛이 쓰러지면 그 편 − / 쓰러뜨린 편 + SLAYER × min(K_v, KILLW_MAX)
    CAPT: [6, 3],       // 본대 대장(★) 쓰러짐: 우리 −, 상대 + (9단계 맞춤: 첫 값 12/5)
    CAPT2: [3, 2],      // 다른 용병단(무리) 대장 (9단계 맞춤: 첫 값 6/3)
    CAPT_AIDE: 0,       // 부관(또는 지휘를 잇는 사람)이 서 있으면 대장 충격 × (주인 12-10 「대장이 죽는 걸 결정적이지 않게 — 부관도 그래서 넣었다」: 첫 값 0.5 → 0)
    // 대장 쓰러짐을 결정적이지 않게 (주인 12-10). 아래 넷은 우리 편만 — 적 대장 쓰러짐(CAPT·CAPT2)은 그대로 (구간 맞춤을 흔들지 않게). 0·1 이면 그 규칙 없음 (12-10 앞 규칙).
    //  CAPT_AIDE 만 두 편 같다 — 적에 부관이 서는 판은 배신한 용병단뿐
    CAPT_US: 0.67,      // 우리 대장 충격 × — 부관도 지휘를 이을 사람도 없을 때 (본대 6/3 → 4/2, 다른 용병단 3/2 → 2/1.3)
    AIDE_FALL: 0.5,     // 부관·지휘를 이을 사람이 서 있으면 우리 대장 자신의 쓰러짐 손실 × (그때 대장은 보통 단원 한 명 몫의 절반만 — 승계자가 같은 틱에 쓰러지면 나머지를 마저 치른다)
    RALLY: [15, 3, 0],  // 부관이 우리 본대의 지휘를 이으면: 이은 사람이 서 있는 동안 우리 사기가 [0] 아래로 [1]초까지 내려가지 않는다 (영웅의 발라드와 같은 바닥) · [2] 1 이면 그 값보다 낮을 때 그 값까지 올림 (대열을 추스름).
                        //  [0] 0 = 없음. 12-10 검토: 올림([2])은 끔 — 시드 201–224 에서 이미 진 판만 늘렸고(0 에서 올린 판 12/12 패배) 대장 지표도 낫지 않았다
    ACT: 1,             // 대리 지휘: 우리 직속·외부 용병단의 신병 아닌 단원이 하나라도 서 있으면 지휘자로 친다 (질서 있는 후퇴·외톨이 물러남). 0 = 대장·부관·지휘를 이은 사람만
    AUX: 1,             // 우리 지원군·마을 병사의 무게(합)가 우리 용병단 몫(단원·신병 무게 합)의 AUX 배를 넘으면, 그들이 쓰러질 때 손실을 그 비율로 줄인다 (N 의 몫은 그대로).
                        //  1인 본대 + 신병 2 + 지원군 10명 판에서 지원군만 쓰러져도 대장이 물러나던 일 (0 = 없음 — 12-10 앞)
    LOYAL_MAX: 3,       // 의리 특성 단원 한 명마다 대장 충격 −1 (최대)
    REVIVE: 0.5, DAWN: 4,        // 되살리기: 잃은 값의 절반을 돌려받음. 새벽의 부활로 2명 이상 일어나면 + 더
    FEARLESS: 6,        // 겁 없는 무리가 머릿수 규칙으로 무너지면 상대 편 +
    FL_W: 1,            // (12-10 검토, 0 = 없음) 겁 없는 유닛(보스 빼고 — 언데드·슬라임)이 쓰러질 때 상대 편 이득만의 무게 (12-10 검토: 그들을 쓰러뜨려도 우리 사기가 오르지 않아 언데드·보스전이 어려웠다).
                        //  이득 = FALL × FL_W ÷ (그 편 N × 적 N 무게 + FL_W × 겁 없는 유닛 수) × 처치 가중 × GAIN — 그 편 저장고는 그대로 (겁 없는 유닛은 사기가 없다)
    BOSS: 25,           // 보스가 쓰러지면 상대 편 +, 보스 편(겁 없지 않은 유닛) −
    BETRAY: [15, 8],    // 배신: 우리 −, 적 +
    LONE: 50, LONE_MIN: 2, LONE_LOSS: 3,   // 외톨이: LONE_MIN 명 이상으로 시작한 무리에 1명만 남으면 물러난다 (그 편 사기 LONE 이상이면 끝까지), 그 편 − (12-10 검토: 첫 값 3 →
                                           //  2 — 단원 2명 편이 마지막 한 명까지 싸우다 대참패가 되던 일, PROBE 같은 편성 2~3인 단원 전멸 62 → 5, 옛 규칙 2)
    MIX_HEADS: 1,       // 섞인 무리(보스 + 사람 호위)의 머릿수 규칙을 옛 규칙처럼 무리 전체 머릿수(쓰러진 수)로 셀지 (12-10 검토: 0 이면 겁 없는 몫만 — 보스전이 어려웠다)
    LONE_REAL: 1,       // (12-10 검토) 외톨이의 「1명만 남음」을 신병을 빼고 셀지 (1 = 단원 하나와 신병들이 남아도 외톨이 — js/morale.js tick)
    WAVER: 20,          // 「흔들림」 (알림·글자색만, 능력치 벌칙 없음)
    HOLD: 0.5,          // 사기 0 에서 버티는 시간(초) — 그 사이에 얻으면 버텨 낸다
    MAX: 100,
    // 기술·특성 (계획서 표의 첫 값)
    VET: 0.85,          // 노병 대장 「노병의 관록」: 서 있는 동안 우리 편 손실 ×
    UNDYING: [8, 10],   // 「서른 번의 전쟁」: 쓸 때 +, 그동안 바닥
    MARCH: [1, 2, 3],   // 「행군가」: + 값, 주기(초), 최근 쓰러짐 없음(초) — 출발값까지만
    BALLAD: [15, 2, 5], // 「영웅의 발라드」: +, 쓰러진 아군 1명마다 +, 그동안 바닥
    SHOUT: { warlord: 12, crusader: 10 },   // 정복자의 함성·성전의 함성: 적 사기 − (×각성)
    WARLORD: [2, 3, 5], // 「군세 통솔」: 그의 처치는 K + 2, 처음 5처치까지 처치마다 적 사기 −3
    PLUNDER: 1,         // 「약탈의 밤」 동안의 처치는 K + 1
    ZEAL: 2,            // 성전사 「성전의 기세」·이반 「전쟁 함성」: 처치마다 우리 +
    OATH: 1.25,         // 성전 기사 대장 「성전의 맹세」: 서 있는 동안 우리 편 이득 ×
    BERSERK: 25,        // 광전사: 우리 사기가 이 값 이하일 때 그의 처치는 온전한 값(GAIN 1)을 준다
    STAND: 0.85,        // 그롬 「끝까지 선다」: 서 있는 동안 우리 손실 ×
    CAPTAIN_CALL: 0.9,  // 마리솔 「선장의 호령」: 서 있는 동안 우리 손실 ×
    CRY: [2, 6],        // 사기형 외침: 쓸 때마다 +, 쓰는 사람마다 전투당 상한
    BOSS_AWE: [1, 5, 8],         // 보스가 서 있는 동안 우리 − 값 / 주기(초) / 전투당 상한
    BOSS_HIT: [2, 2],   // 보스 특기가 우리 n명 이상을 맞히면 −
    ROAR: 1,            // 큰 몬스터 포효가 맞히면 −
    FEAR_RES_MAX: 0.6,  // 공포 저항 (서 있는 아군 평균 기절 저항) 상한
    TRAIT: { coward: [0.04, 0], gloomy: [0.03, 0], brave: [-0.04, 0], cheerful: [0, 0.04] },   // [손실 +, 이득 +] (서 있는 유닛 1명마다)
    TRAIT_CAP: 0.15,    // 한 편 특성 몫 ±
    LOSS_MIN: 0.6,      // 편 손실 배율(기술 × 특성)의 바닥 — 노병·그롬·마리솔·용맹이 겹쳐도 ×0.6 아래로 내려가지 않는다 (D38)
    COWARD: [20, 1],    // 겁쟁이: 편 사기 ≤ 이 값이면 1초 경고 뒤 혼자 달아남 (용병단마다 1명)
    NOTE: [6, 1.5],     // 알림 줄: 변화가 이 값 이상이거나 20·0 을 넘을 때, 편마다 이 초에 한 줄까지
    MLOG: 8,            // 기록(rec.mlog)에 남기는 가장 큰 변화 수
  };
  if (typeof MOR_KNOBS !== 'undefined' && MOR_KNOBS) {
    const o = {};
    Object.keys(MOR_KNOBS).forEach((k) => { o[k === 'on' ? 'ON' : k.replace(/^MOR_/, '')] = MOR_KNOBS[k]; });
    if (o.ON === true) o.ON = 1;
    if (o.ON === false) o.ON = 0;
    merge(MOR, o);
  }
  const ELV = ELV0.map((v, i) => (i <= 7 ? v : ELV0[7] + (i - 7) * KN.LATE_STEP) + (i ? KN.ELV_SHIFT : 0));
  // 전투 모드의 별 → 적 레벨: ★8~10 은 BM_LATE_STEP, ★11~14 는 BM_TOP_STEP 씩 (둘이 같으면 3단계의 표 그대로)
  const ELV_BM = ELV0.map((v, i) => (i <= 7 ? v : ELV0[7] + Math.round(Math.min(i - 7, 3) * KN.BM_LATE_STEP + Math.max(0, i - 10) * KN.BM_TOP_STEP)) + (i ? KN.ELV_SHIFT : 0));
  // 밸런스 1차 (paceRule >= 8 판, BM_ELV8): ★1~7 은 ELV_BM 그대로, ★8~14 는 표 값 (null 이면 없음 — 옛 표)
  const ELV_BM8 = KN.BM_ELV8 ? ELV_BM.map((v, i) => (i <= 7 ? v : (KN.BM_ELV8[i - 8] != null ? KN.BM_ELV8[i - 8] + KN.ELV_SHIFT : v))) : null;

  // ───────── 시드 난수 (전투와 같은 mulberry32) ─────────
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // 정수 여러 개를 섞어 시드 하나로 (FNV-1a). 0 은 내지 않는다.
  function mix(...xs) {
    let h = 0x811c9dc5;
    xs.forEach((x) => {
      const v = Math.round(x) >>> 0;
      for (let i = 0; i < 4; i++) { h ^= (v >>> (i * 8)) & 0xff; h = Math.imul(h, 0x01000193) >>> 0; }
    });
    return h || 1;
  }
  const clampN = (v, a, b) => Math.max(a, Math.min(b, v));

  // ───────── 단원 능력치 표 ─────────
  const atkOf = (str, dex, int) => { const a = [str, dex, int].sort((x, y) => y - x); return a[0] * ATK_W[0] + a[1] * ATK_W[1] + a[2] * ATK_W[2]; };
  // 방어구의 방어: 종류(base)와 등급(tier)에서 그때그때 계산한다 (고유 장비·세력 대여품도 base 와 tier 가 있다)
  const armorDef = (m) => Object.values(m.equip || {}).reduce((s, it) => s + (it ? (ARMOR_DEF[it.base] || 0) * (TIERS[it.tier] ? TIERS[it.tier].mul : 1) : 0), 0);
  // 컨디션을 곱하기 전의 값
  function raw(m) {
    const str = Game.eff(m, 'str'), dex = Game.eff(m, 'dex'), int = Game.eff(m, 'int'), hp = Game.eff(m, 'maxHp');
    return { hp, atk: atkOf(str, dex, int), def: DEF_STR * str + DEF_HP * hp + armorDef(m) };
  }
  // 의뢰 유형 적성: 그 유형이 높이 치는 능력치를 가진 단원에게 주는 덤 (1.00 ~ APT_MAX, 벌은 없다)
  const WAVG = (() => {
    const ks = Object.keys(QUEST_TYPES), o = { str: 0, dex: 0, int: 0 };
    ks.forEach((k) => ['str', 'dex', 'int'].forEach((a) => { o[a] += QUEST_TYPES[k].weights[a] / ks.length; }));
    return o;
  })();
  function aptOf(m, type) {
    const w = QUEST_TYPES[type].weights, a = { str: Game.eff(m, 'str'), dex: Game.eff(m, 'dex'), int: Game.eff(m, 'int') };
    const num = a.str * w.str + a.dex * w.dex + a.int * w.int, den = a.str * WAVG.str + a.dex * WAVG.dex + a.int * WAVG.int;
    return clampN(1 + ((den ? num / den : 1) - 1) * 0.5, 1, KN.APT_MAX);
  }
  // 파티 성공률 보정(행운, 매의 눈, 숲의 가호, 궁수 계통 효과…)을 전투의 덤으로: 공격에만 한 번, 상한이 있다
  const aidOf = (success) => 1 + clampN((success || 0) / 0.9, 0, KN.AID_CAP);
  // 컨디션의 부분들: Game.power() 의 모든 % 보정을 같은 값으로 옮긴다.
  // ctx 가 없으면 개인 몫(특성·사기·피로)만, 있으면 파티(bond)·용병단(lead)·의뢰(apt)·파티 효과(aid)까지.
  function parts(m, ctx = {}) {
    const type = ctx.type || null, party = ctx.party || null, p = {};
    let t = 1;
    if (Game.hasTrait(m, 'brave')) t *= 1.1;
    if (Game.hasTrait(m, 'coward')) t *= 0.9;
    if (Game.hasFx(m)) t *= Game.traitFx(m, 'cat', type);
    if (m.trait === 'berserker') t *= 1.25;
    if (m.trait === 'arcane') t *= type === 'magic' ? 1.35 : 1.1;
    if (m.trait === 'royalguard' && ['defense', 'warDefense', 'battle'].includes(type)) t *= 1.2;
    if (m.trait === 'northknight') t *= 1.05;
    if (m.trait === 'warcry') t *= 1.15;
    // 정예 부관의 특성 강화 (5인 용병대 P2, 설계안 §5.3): 부관 칸에서 부관 키트를 쓰면 왕실 근위 +30%·북부 기사도 +8%·전쟁 함성 +20%
    if (m.elite && ctx.company && ELITE_AIDE_TRAIT[m.trait] && (m.trait !== 'royalguard' || ['defense', 'warDefense', 'battle'].includes(type))
      && Game.isAide(m, ctx.company) && Game.hasAideKit(m)) t *= ELITE_AIDE_TRAIT[m.trait];
    t *= Game.heroBattleMul(m);
    let bonus = 0;
    Game.classChain(m).forEach((c) => {
      const self = c.fx && c.fx.self;
      if (self) bonus += ((self.all || 0) + ((type && self.types && self.types[type]) || 0)) * (c.scale || 1);
    });
    p.trait = t * (1 + bonus);
    p.morale = Game.moraleState(m).mul;
    p.fatigue = Game.fatigueState(m).mul;
    p.bond = 1;
    if (party) {
      const others = party.filter((x) => x.id !== m.id);
      const friends = others.filter((x) => Game.rel(m, x) >= FRIEND_REL).length;
      const rivals = others.filter((x) => Game.rel(m, x) <= RIVAL_REL).length;
      p.bond = (1 + 0.08 * Math.min(friends, 2)) * Math.pow(0.9, rivals) * (party.some((x) => x.trait === 'commander') ? 1.08 : 1);
    }
    p.lead = ctx.company ? Game.cohesionMul(ctx.company) * Game.leaderMul(ctx.company, type, ctx.members, ctx.contract, true) * Game.memberLeadMul(ctx.company, m, ctx.members) : 1;
    p.apt = type ? aptOf(m, type) : 1;
    p.aid = ctx.aid || 1;
    return p;
  }
  // 능력치 표: 체력·공격에는 컨디션(mul)을 한 번 곱하고, 방어에는 곱하지 않는다. aid 는 공격에만 따로 곱한다.
  // -> { hp, atk, def, mul, parts: { trait, morale, fatigue, bond, lead, apt, aid }, raw: { hp, atk, def } }
  function sheet(m, ctx) {
    const r = raw(m), p = parts(m, ctx);
    let mul = p.trait * p.morale * p.fatigue * p.bond * p.lead * p.apt;
    if (KN.COND_EXP !== 1) mul = Math.pow(mul, KN.COND_EXP);
    // 범용 특성(유닛 개성화 v2)의 체력·공격·방어 배율 — 새 특성이 없는 대원은 모두 1
    const fx = Game.hasFx(m)
      ? { hp: Game.traitFx(m, 'hp'), atk: Game.traitFx(m, 'atk'), def: Game.traitFx(m, 'def') } : null;
    if (fx) return { hp: Math.round(r.hp * mul * fx.hp), atk: +(r.atk * mul * p.aid * fx.atk).toFixed(1), def: +(r.def * fx.def).toFixed(1), mul: +mul.toFixed(3), parts: p, raw: r };
    return { hp: Math.round(r.hp * mul), atk: +(r.atk * mul * p.aid).toFixed(1), def: +r.def.toFixed(1), mul: +mul.toFixed(3), parts: p, raw: r };
  }

  // ───────── 적 · 병사 ─────────
  const ref = (L) => { const n = L - 1, q = (c) => c[0] + c[1] * n + c[2] * n * n; return { hp: q(REF.hp), atk: q(REF.atk), def: q(REF.def) }; };
  // 괴물: 기준 곡선(레벨) × 틀 × 등급 × k
  function enemy(arch, L, rank = 'minion', k = 1) {
    const e = ref(L), a = ARCH[arch] || ARCH.grunt, r = RANK[rank] || RANK.minion;
    return { hp: Math.round(e.hp * a.hp * r.hp * k), atk: +(e.atk * a.atk * r.atk * k).toFixed(1), def: +(e.def * a.def * r.def * k).toFixed(1) };
  }
  // 병사(분쟁 의뢰의 적, 지원 부대, 외부 용병단, 수습 용병): 직업의 기본·성장 + 장비 몫. 11레벨부터는 전직 갈래의 평균.
  function generic(cls, L, rank = 'minion', k = 1) {
    const C = CLASSES[cls] || CLASSES.warrior, a = { str: C.base.str, dex: C.base.dex, int: C.base.int, hp: C.base.hp };
    const add = (g, n, w = 1) => Object.keys(a).forEach((key) => { a[key] += (g[key === 'hp' && g.maxHp != null ? 'maxHp' : key] || 0) * n * w; });
    add(C.growth, L - 1);
    if (L > 10 && PROMOTIONS[cls]) {
      PROMOTIONS[cls].forEach((p) => {
        add(p.bonus, 1, 0.5); add(p.growth, Math.min(L, 20) - 10, 0.5);
        if (L > 20) MASTERS[p.key].forEach((m) => { add(m.bonus, 1, 0.25); add(m.growth, L - 20, 0.25); add(p.growth, L - 20, 0.125); });
      });
    }
    const R = RANK[rank] || RANK.minion, g = Math.min(1, (L - 1) / 8), ge = (x) => 1 + (x - 1) * g;
    return { hp: Math.round(a.hp * ge(GEAR_EQ.hp) * R.hp * k), atk: +(atkOf(a.str, a.dex, a.int) * ge(GEAR_EQ.atk) * R.atk * k).toFixed(1),
      def: +((DEF_STR * a.str + DEF_HP * a.hp) * ge(GEAR_EQ.def) * R.def * k).toFixed(1) };
  }
  // 괴물의 공격 방식 (3단계 전투 모드): 그림 틀(tpl)이 아니라 능력치 틀(arch)이 정한다 — 주술(caster)만 원거리.
  // 옛 방식(js/battle.js monsterSkills)은 그림 틀을 따라 하피·가고일(drake)·마족 전사(demon)가 불·저주를 쏘고, 늪의 마녀(ghost 보스)는 근접이었다.
  const SHOT_OF_TPL = { ghost: 'curse', drake: 'fire', demon: 'curse' };   // 원거리일 때 투사체 모양만 그림 틀을 따른다
  function monsterSkills(u) {
    const d = ENEMIES[u.mon] || {}, tpl = d.tpl, arch = u.arch || d.arch || 'grunt';
    const shot = SHOT_OF_TPL[tpl] || 'curse';
    // 보스도 틀을 따른다 (검증 7번): 주술 보스(늪의 마녀)는 기본 공격부터 쏘고 숨결도 쏜다. 주술이 아닌 보스의 큰 기술은 가까이서 휩쓰는 범위 공격이다 —
    // 이름만 그림 틀을 따른다 (고룡 이그니스·마왕 베르녹스는 brute 라 숨결을 멀리서 쏘지 않는다)
    const basic = arch === 'caster' ? SK.shot('공격', shot, 1, 70, 1.4) : SK.melee('공격', 1, 1.0, { range: u.bigMon ? 16 : 11 });
    if (u.boss) return [basic, arch === 'caster' ? SK.shot('파멸의 숨결', shot === 'fire' ? 'fire' : 'curse', 1.6, 70, 7, { aoe: 26, stun: 0.6 })
      : SK.melee(tpl === 'drake' ? '화염 숨결' : tpl === 'demon' ? '마왕의 강타' : tpl === 'serpent' ? '해일 휘감기' : '대지 분쇄', 1.8, 7, { aoe: 24, stun: 0.6, range: 18 })];
    if (u.bigMon) return [basic, SK.melee('포효', 1.1, 9, { aoe: 20, stun: 0.4, range: 16 })];
    if (u.mon === '거대 거미') return [basic, SK.shot('거미줄 뿜기', 'web', 0.4, 70, 8, { slow: 2.5 })];
    return [basic];
  }
  // 의뢰 갈래 (KIND_K, 표 묶음용)
  const kindOf = (q) => (q.final ? 'final' : q.campaign ? 'campaign' : q.boss ? 'boss' : q.story ? 'story' : q.capStory ? 'capStory' : 'normal');
  const nominalReq = (q) => 24 * Math.pow(1.4, q.level - 1) * 1.175 * (q.boss ? 1.3 : 1);
  // 의뢰 → 적 레벨과 배율: ★ 이 레벨을 정하고, 요구 전투력의 나머지(±10% 굴림, 규모, 적대 영토 ×1.2, 결전 ×1.05)가 k 로 간다.
  // bm: 전투 모드 (일반 의뢰만: ★8+ 의 레벨 간격 BM_LATE_STEP, ★1~3 배율 BM_LOW_K)
  // tab: 전투 모드 일반 의뢰의 별 → 적 레벨 표 (없으면 ELV_BM — rule 8 판은 Game.starTab() 이 ELV_BM8 을 준다)
  function scale(q, effReq, bm, tab) {
    const req = effReq || q.req;
    const base = clampN(q.final ? req / KN.FINAL_REQ : req / nominalReq(q), 0.7, 1.6);
    const star = q.final ? 14 : clampN(q.level, 1, 14);
    // 전투 모드의 별 표는 일반 의뢰에만: 특별한 의뢰(이야기·보스·결전·최종)의 별은 등급·지방이 정하므로 옛 표 그대로 둔다
    const normal = bm && kindOf(q) === 'normal';
    const lv = Math.max(1, (normal ? tab || ELV_BM : ELV)[star]);
    const low = normal ? (KN.BM_LOW_K[star] || 1) : bm && q.final ? KN.BM_FINAL_K : 1;
    return { lv, k: base * KN.ENEMY_K * (KN.KIND_K[kindOf(q)] || 1) * low, kraw: base };
  }
  // 이긴 것으로 치는 조건: field = 제한 시간 안에 적을 무너뜨려야 한다, hold = 끝까지 버텨도 이긴다
  const ruleOf = (q) => (q.boss || q.final ? 'field' : (QUEST_TYPES[q.type] && QUEST_TYPES[q.type].rule) || 'field');

  // ───────── 예상 전력비 (전술·위치·시드 없이 능력치와 스킬 빈도만으로) ─────────
  const skillsOf = (u) => u.sk || (u.mon
    ? [{ tgt: 'enemy', dmg: 1, cd: 1.0 }].concat(u.boss ? [{ tgt: 'enemy', dmg: 1.7, cd: 7, aoe: 24 }] : u.bigMon ? [{ tgt: 'enemy', dmg: 1.1, cd: 9, aoe: 20 }] : [])
    : [CLASS_SKILLS[u.cls || 'warrior'].b]);
  function unitRates(u) {
    let dmg = 0, heal = 0, pierce = 0, w = 0;
    skillsOf(u).forEach((sk) => {
      if (sk.tgt === 'enemy') { const r = sk.dmg * (sk.hits || 1) * (sk.aoe ? 1.4 : 1) / sk.cd; dmg += r; pierce += (KN.PIERCE[sk.shot] || 0) * r; w += r; }
      else if (sk.tgt === 'hurt') heal += sk.heal * (sk.aoe ? 1.8 : 1) / sk.cd;
    });
    return { dmg, heal, pierce: w ? pierce / w : 0 };
  }
  function sideOf(us, foes, kFoe, kSelf) {
    const hpF = foes.reduce((a, f) => a + f.st.hp, 0) || 1;
    const defF = foes.reduce((a, f) => a + f.st.def * f.st.hp, 0) / hpF * kFoe;
    const atkF = foes.reduce((a, f) => a + f.st.atk, 0) / (foes.length || 1) * kFoe;
    let dps = 0, ehp = 0, hps = 0;
    us.forEach((u) => {
      const r = u.r, A = u.st.atk * kSelf, D = u.st.def * kSelf;
      dps += KN.K * A * r.dmg * 1.07 * (A / (A + defF * (1 - r.pierce)));
      hps += KN.HEAL_K * A * r.heal;
      ehp += u.st.hp * kSelf / (atkF / (atkF + D));
    });
    return { dps, ehp, hps };
  }
  const sideUnitsOf = (groups, side) => groups.filter((g) => g.side === side).flatMap((g) => g.units).map((u) => ({ st: u.st, r: unitRates(u) }));
  // 적을 몇 배로 키워야 반반이 되는가 (1 보다 크면 우리가 세다)
  function margin(groups) {
    const A = sideUnitsOf(groups, 0), B = sideUnitsOf(groups, 1);
    if (!A.length || !B.length) return A.length ? 20 : 0.05;
    const rho = (k) => {
      const a = sideOf(A, B, k, 1), b = sideOf(B, A, 1, k);
      const T = clampN(Math.min(b.ehp / Math.max(1e-6, a.dps), a.ehp / Math.max(1e-6, b.dps)), 6, 60);
      return (a.dps * (a.ehp + a.hps * T * 0.6)) / (b.dps * (b.ehp + b.hps * T * 0.6));
    };
    let lo = 0.05, hi = 20;
    for (let i = 0; i < 30; i++) { const k = Math.sqrt(lo * hi); if (rho(k) >= 1) lo = k; else hi = k; }
    return Math.sqrt(lo * hi);
  }
  // 용병단 전력 점수 (주인 12-03 「전력점수 숫자, 아주 정확할 필요 없음」): 굳힌 편성의 우리 용병단(직속·외부, 수습 포함, 지원 부대 빼고)
  // 대원마다 √(공격 빈도 × 버티는 체력)을 더해 ×5. 적·승률은 보지 않는다 — 우리 쪽 세기만. 주사위·상태 변경 없음
  function strength(spec) {
    const us = spec.groups.filter((g) => g.kind === 'own' || g.kind === 'ext').flatMap((g) => g.units).filter(Boolean);
    const v = us.reduce((a, u) => {
      const r = unitRates(u), A = u.st.atk, off = KN.K * A * r.dmg + KN.HEAL_K * A * r.heal;
      return a + Math.sqrt(Math.max(0, off) * u.st.hp * (1 + u.st.def / Math.max(20, A)));
    }, 0);
    return Math.round(v * 5);
  }
  // 4단계 (전투 모드): 우리 쪽(지원 부대·수습 포함)이 적 전체의 체력을 깎아 내는 데 걸릴 어림 시간(초). 양쪽 모두 처음 힘 그대로라 치고,
  // 적의 치유는 빼고 센다. margin 은 누가 이기는가만 보고 시간 제한(LIMIT)을 모른다 — 적이 많고 우리가 적으면 이길 싸움도 시간이 다해 진다 (Q5 #224, Q6 #721)
  // 양쪽이 처음 힘 그대로일 때(k = 1)의 sideOf — killTime 과 치유 보정(BM_CAL_HEAL)이 함께 쓴다
  function sidesK1(groups) {
    const A = sideUnitsOf(groups, 0), B = sideUnitsOf(groups, 1);
    if (!A.length || !B.length) return null;
    return { a: sideOf(A, B, 1, 1), b: sideOf(B, A, 1, 1), hpB: B.reduce((s, u) => s + u.st.hp, 0) };
  }
  function killTime(groups, sd) {
    sd = sd === undefined ? sidesK1(groups) : sd;
    if (!sd) return 0;
    return Math.min(999, sd.hpB / Math.max(1e-6, sd.a.dps - KN.BM_TIME_HEAL * sd.b.hps));
  }
  const foeKind = (spec) => (spec.groups.some((g) => g.kind === 'foe' && g.units[0] && g.units[0].mon) ? 'monster' : 'soldier');
  const bandOf = (R) => KN.BANDS.filter((e) => R >= e).length;   // 0 무모 … 4 압도
  // 굳힌 편성 → { R, band }. R = 1 이 '반반'이 되도록 CAL_KIND 로 맞춘다 (보정 전에는 1).
  // 전투 모드의 편성(spec.bm)은 적 틀·의뢰 갈래·머릿수·우리 레벨·대장 방식·양쪽의 원거리 몫·양쪽의 치유량·지원 부대·용병단 수·보스 보정을 더한다
  // (BM_CAL_ARCH, BM_CAL_SPECIAL, BM_CAL_HEADS, BM_CAL_OWNLV, BM_CAL_LEAD, BM_CAL_ROLE, BM_CAL_FOE, BM_CAL_HEAL, BM_CAL_ALLY, BM_CAL_GROUPS, BM_CAL_BOSS)
  // 4단계 시간 보정 ②: R 이 말하는 승률에 시간 안에 끝낼 확률 S 를 곱해 다시 R 로 (BM_TIME_SLOPE). 받은 R 보다 높아지지 않는다
  function fromP(R0, S) {
    const b = KN.BM_TIME_SLOPE, q = Math.pow(Math.max(R0, 1e-6), b), p = (q / (1 + q)) * S;
    const R = +Math.min(R0, Math.pow(p / Math.max(1e-12, 1 - p), 1 / b)).toFixed(3);
    return { R, band: bandOf(R) };
  }
  const timeSurvival = (tk, lim, edge) => 1 / (1 + Math.pow((tk - edge) / (KN.BM_TIME_TAU * lim), KN.BM_TIME_K));
  // 표시는 전투 예상과 같은 시간 보정식에서 온다. 버티는 의뢰에는 해당하지 않는다.
  function timeRisk(spec) {
    if (!spec.bm || spec.rule === 'hold' || KN.BM_TIME_K <= 0) return false;
    const lim = spec.limit || KN.LIMIT, edge = KN.BM_TIME_EDGE * lim, tk = killTime(spec.groups);
    // 현 보정값에서 약 31초: Q11의 2인 거점 공략부터 이유를 표시한다.
    return tk > edge && timeSurvival(tk, lim, edge) <= 0.92;
  }
  // 대장의 싸움 방식 (BM_CAL_LEAD): 'ranged' (첫 기술이 RANGE_MIN 이상: 활·마법·치유) | 'melee', rally = 자기 쪽을 북돋는 기술이 있다
  function leadStyle(sk) {
    if (!sk || !sk.length) return null;
    return { ranged: (sk[0].range || 0) >= KN.BM_CAL_LEAD.RANGE_MIN, heal: sk[0].tgt === 'hurt', rally: sk.some((k) => k.tgt === 'self' && k.buff) };
  }
  // 직속 용병단마다 대장의 방식 곱, 수습을 뺀 인원으로 평균 (대장 없는 용병단·외부 용병단은 1).
  // 부관 키트로 선 부관(u.aide 1)의 특기가 집결이면 aideRally 를 더 곱한다 (대리 부관은 자기 대원 키트라 roleCal 이 이미 센다)
  function leadCal(spec) {
    const L = KN.BM_CAL_LEAD;
    let w = 0, f = 0;
    spec.groups.forEach((g) => {
      if (g.kind !== 'own' && g.kind !== 'ext') return;
      const n = g.units.filter((u) => !u.recruit).length;
      const ld = g.kind === 'own' && g.units.find((u) => u.leader && u.capKey);
      const st = ld && leadStyle(ld.sk);
      const base = st ? (st.heal && L.heal != null ? L.heal : st.ranged ? L.ranged : L.melee) : 1;
      const ad = g.kind === 'own' && g.units.find((u) => u.aide === 1 && !u.leader);
      const ast = ad && leadStyle(ad.sk);
      w += n; f += n * base * (st && st.rally ? L.rally : 1) * (ast && ast.rally && L.aideRally ? L.aideRally : 1);
    });
    return w ? f / w : 1;
  }
  // 원거리 몫 (BM_CAL_ROLE: 우리 머릿수 가운데 원거리, 대장 포함 · BM_CAL_FOE: 적 가운데 원거리) × 지원 부대의 몫 (BM_CAL_ALLY) × 용병단 수 (BM_CAL_GROUPS).
  // 원거리 = 첫 기술이 치유가 아니고 사거리 RANGE_MIN 이상
  function roleCal(spec) {
    const RO = KN.BM_CAL_ROLE, RMIN = KN.BM_CAL_LEAD.RANGE_MIN;
    const ranged = (u) => { const k = skillsOf(u)[0]; return k.tgt !== 'hurt' && (k.range || 0) >= RMIN; };
    let n = 0, nR = 0, nG = 0, p0 = 0, pSup = 0, nF = 0, nFR = 0;
    spec.groups.forEach((g) => {
      if (g.side !== 0) { g.units.forEach((u) => { nF++; if (ranged(u)) nFR++; }); return; }
      const ours = g.kind === 'own' || g.kind === 'ext';
      if (ours) nG++;
      g.units.forEach((u) => {
        const p = u.st.hp * u.st.atk;
        p0 += p; if (g.kind === 'support') pSup += p;
        if (!ours || u.recruit) return;
        n++; if (ranged(u)) nR++;
      });
    });
    const G = KN.BM_CAL_GROUPS, s = nR / Math.max(n, RO.MIN_N, 1), e = nF ? nFR / nF : 0;
    return Math.pow(RO.ranged, s) * Math.pow(RO.ranged2, s * s) * Math.pow(KN.BM_CAL_FOE.ranged2, e * e)
      * (p0 ? Math.pow(KN.BM_CAL_ALLY, pSup / p0) : 1) * (G[Math.min(nG, G.length - 1)] || 1);
  }
  // 전투 패시브의 몫 (BM_CAL_PASSIVE): 굳힌 편성의 u.p 로 (같은 이름은 용병단마다 한 번)
  function passiveCal(spec) {
    const P = KN.BM_CAL_PASSIVE;
    if (!P || (!P.pow && !P.prot) || typeof passiveRoll === 'undefined') return 1;
    const q = { enemy: foeKind(spec) === 'monster', boss: spec.kind === 'boss', campaign: spec.kind === 'campaign', final: spec.kind === 'final' };
    let w = 0, f = 0;
    spec.groups.forEach((g) => {
      if (g.kind !== 'own' && g.kind !== 'ext') return;
      const us = g.units.filter((u) => !u.recruit);
      if (!us.length) return;
      const seen = new Set();
      let grp = 1, inj = 1, selfs = 0;
      us.forEach((u) => {
        const ps = u.p || [];
        selfs += passiveRoll(ps, q).self;
        const fresh = ps.filter((p) => p && !seen.has(p.name));
        fresh.forEach((p) => seen.add(p.name));
        const r = passiveRoll(fresh, q);
        grp += r.group - 1; inj *= r.injury;
      });
      w += us.length;
      f += us.length * Math.pow(grp * selfs / us.length, P.pow) * Math.pow(1 / Math.max(0.4, inj), P.prot);
    });
    return w ? f / w : 1;
  }
  // 대장 궁극기의 기대값 (BM_CAL_ULT, P3): 한 궁극기 = 계열 값 × fire × band[b] × pow (발동 확률은 1 에서 멈춘다).
  // 우리 직속 용병단은 머릿수로 평균한 곱, 적 쪽(봉인의 속삭임 부장)은 나눈다. b: 궁극기를 빼고 본 예상 단어
  function ultValue(u, b) {
    const U = u && u.ult && typeof CAPTAIN_ULT !== 'undefined' && CAPTAIN_ULT[u.ult.key], C = KN.BM_CAL_ULT;
    if (!U || !C) return 0;
    const p = Math.min(1, (U.fire || 0.5) * ((C.band && C.band[b]) || 1));
    return (C[U.cat] || 0) * p * (u.ult.pow || 1);
  }
  function ultCal(spec, b) {
    if (!KN.BM_CAL_ULT) return 1;
    let w = 0, f = 0, foe = 1;
    spec.groups.forEach((g) => {
      if (g.side !== 0) { g.units.forEach((u) => { if (u.ult) foe *= 1 + ultValue(u, 4 - b); }); return; }
      if (g.kind !== 'own') return;
      const n = g.units.filter((u) => !u.recruit).length;
      const ld = g.units.find((u) => u.ult);
      w += n; f += n * (1 + ultValue(ld, b));
    });
    return (w ? f / w : 1) / foe;
  }
  // 치유의 양 (BM_CAL_HEAL): 우리 치유 / 적 피해, 적 치유 / 우리 피해 (k = 1)
  function healCal(sd, boss) {
    if (!sd) return 1;
    const H = KN.BM_CAL_HEAL;
    const ours = Math.min(H.CAP, sd.a.hps / Math.max(1e-6, sd.b.dps)), foe = Math.min(H.CAP, sd.b.hps / Math.max(1e-6, sd.a.dps));
    return Math.pow(boss ? H.boss : H.ours, ours) * Math.pow(H.foe, Math.max(0, foe - H.FREE));
  }
  function forecast(spec) {
    let cal = KN.CAL_KIND[foeKind(spec)] || 1;
    if (spec.bm) {
      const foe = spec.groups.find((g) => g.kind === 'foe'), lead = foe && foe.units[0];
      const boss = spec.kind === 'boss', B = KN.BM_CAL_BOSS;
      cal *= Math.pow(KN.BM_CAL_ARCH[(lead && lead.arch) || 'soldier'] || 1, boss ? B.arch : 1);
      cal *= KN.BM_CAL_SPECIAL[spec.kind] || 1;
      if (spec.calK) cal *= spec.calK;   // 편성이 들고 오는 보정 (rule 8 토벌전 — Game.kingsKN().RAID_CAL)
      const n = spec.groups.filter((g) => g.kind === 'own' || g.kind === 'ext').reduce((a, g) => a + g.units.filter((u) => !u.recruit).length, 0);
      cal *= KN.BM_CAL_HEADS[Math.min(n, KN.BM_CAL_HEADS.length - 1)] || 1;
      const lvs = spec.groups.filter((g) => g.kind === 'own' || g.kind === 'ext').flatMap((g) => g.units.filter((u) => !u.recruit).map((u) => u.level || g.level || 1));
      const olv = lvs.length ? lvs.reduce((a, b) => a + b, 0) / lvs.length : 1;
      const lvStep = KN.BM_CAL_OWNLV.find(([x]) => olv <= x);
      cal *= lvStep ? lvStep[1] : 1;
      const sd = sidesK1(spec.groups);
      cal *= leadCal(spec) * roleCal(spec) * healCal(sd, boss) * passiveCal(spec);
      // 보스 판의 확신도 (BM_CAL_BOSS.sure): ln R 을 줄여 반반 쪽으로 당긴다 (시간 보정 ② 앞)
      const sure = (R) => (boss && B.sure !== 1 ? Math.pow(R, B.sure) : R);
      const m = margin(spec.groups);
      // 궁극기의 기대값 (P3): 궁극기를 빼고 본 단어로 발동 확률을 고른다
      if (spec.groups.some((g) => g.units.some((u) => u.ult))) cal *= ultCal(spec, bandOf(sure(m * cal)));
      // 4단계 시간 보정: 버티는 의뢰가 아니면 적을 다 깎는 어림 시간으로 ① R 을 고치고 ② 시간 초과의 몫만큼 승률을 깎는다
      if (spec.rule !== 'hold' && KN.BM_TIME_K > 0) {
        const lim = spec.limit || KN.LIMIT, T0 = KN.BM_TIME_EDGE * lim, tk = killTime(spec.groups, sd);
        const R1 = sure(m * cal * Math.pow(KN.BM_TIME_MID * lim / Math.max(tk, T0), KN.BM_TIME_BIAS));
        return tk > T0 ? fromP(R1, timeSurvival(tk, lim, T0)) : { R: +R1.toFixed(3), band: bandOf(+R1.toFixed(3)) };
      }
      const R = +sure(m * cal).toFixed(3);
      return { R, band: bandOf(R) };
    }
    const R = +(margin(spec.groups) * cal).toFixed(3);
    return { R, band: bandOf(R) };
  }

  // ───────── 전투 기록 판정 ─────────
  // '우리' = 출격한 직속·외부 용병단의 단원. 지원 부대, 머릿수를 채운 수습 용병, 배신한 용병단은 세지 않는다.
  // rec.units 는 편성(spec) 순서대로 한 줄씩 [결말, 체력%, 쓰러진 틱, 준 피해, 받은 피해, 처치, 치유]. 결말: 0 무사, 1 쓰러짐, 2 물러남
  function oursOf(spec, rec) {
    const out = [];
    let i = 0;
    spec.groups.forEach((g) => g.units.forEach((u) => {
      const row = rec.units[i++];
      if ((g.kind === 'own' || g.kind === 'ext') && !g.betray && !u.recruit) {
        out.push({ id: u.id || 0, companyId: g.companyId, ext: g.kind === 'ext', leader: !!u.leader, fate: row[0], hp: row[1], dealt: row[3] });
      }
    }));
    return out;
  }
  // -> { outcome: 'great'|'success'|'fail'|'disaster', won, ours, down, standing, fled, low, mvp }
  function judge(spec, rec, mods = {}) {
    const ours = oursOf(spec, rec), won = rec.winner === 0;
    const down = ours.filter((o) => o.fate === 1).length, standing = ours.length - down;
    const greatHp = 100 * KN.GREAT_HP / (mods.great || 1);
    const full = !KN.GREAT_HEADS || spec.need == null || spec.heads >= spec.need;
    let outcome;
    if (won) outcome = down === 0 && full && ours.every((o) => o.hp >= greatHp) ? 'great' : 'success';
    else outcome = standing > 0 || mods.noDisaster ? 'fail' : 'disaster';
    const best = ours.filter((o) => o.id).sort((a, b) => b.dealt - a.dealt)[0];
    return { outcome, won, ours: ours.length, down, standing, fled: ours.filter((o) => o.fate === 2).length,
      low: ours.filter((o) => o.fate === 0 && o.hp < 25).length, mvp: best ? best.id : 0 };
  }

  // 무찌른 적 전력 비율 (0~1): 적의 최대 체력 가중, 쓰러진 적은 전부, 서 있거나 달아난 적은 깎인 만큼 (3단계: 실패한 의뢰의 보수)
  function foeShare(spec, rec) {
    let tot = 0, gone = 0, i = 0;
    spec.groups.forEach((g) => g.units.forEach((u) => {
      const row = rec.units[i++];
      if (g.side !== 1) return;   // 적 부대만 (배신한 용병단은 편성에서 아군 쪽이라 세지 않는다)
      const hp = u.st.hp;
      tot += hp; gone += row[0] === 1 ? hp : hp * (1 - row[1] / 100);
    }));
    return tot ? clampN(gone / tot, 0, 1) : 0;
  }

  return { KN, KNOBS, MOR, REF, ARCH, RANK, ELV, ELV_BM, ELV_BM8, ARMOR_DEF, BAND_NAMES, rng, mix, raw, parts, sheet, aptOf, aidOf, armorDef, ref, enemy, generic,
    kindOf, nominalReq, scale, ruleOf, margin, strength, killTime, timeRisk, foeKind, bandOf, forecast, leadStyle, leadCal, roleCal, passiveCal, ultValue, ultCal, oursOf, judge, monsterSkills, foeShare };
})();
