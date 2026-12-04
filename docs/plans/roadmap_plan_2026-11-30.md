# 로드맵 계획 (주인 지시 1~8번, 2026-11-30)

이 문서는 주인이 준 8개 항목을 실제 작업 순서로 나눈 계획이다.
코드는 아무것도 바꾸지 않았다. 읽고 재 보기만 했다.
기호 전투 보기는 이미 들어갔다(커밋 2063e39). 그래서 그 일을 기다리는 단계는 없다.

역할:
- 리드(클라우드 Claude): 게임 규칙, 엔진, 밸런스 결정.
- GPT(Codex 포함): 시험, 봇 시뮬 측정, 플레이 테스트, 화면 QA, 작은 버그 수정.
- 그림: 지금은 GPT 가 대리(주인이 바꾸라고 할 때까지), 캐릭터 모션은 Grok 복귀까지 멈춤. NovelAI는 시안만.

---

> **주인 강조 (2026-11-30, 원문):** 「이미 확률 기반으로 정해진 결과값을 적당히 연출하는 게 아니라 특정 선호를 가진 지휘관 유닛의 용병단 그룹의 배치나 상성, 특정 스킬의 확률성 효과 등에 의해 결과가 사실상 실시간으로 변동 가능한 전투 시뮬레이션이 목표하는 전투 구상이야. 당연히 유닛별로 스탯값은 다 매겨져야 할 거고, 기본 스킬을 포함한 모든 스킬에는 실질적인 배율이나 효과가 붙어야 할 거고.」
> - 지금(전투 판정 기본): 결과는 유닛 단위 전투 시뮬레이션이 정한다(유닛마다 능력치, 모든 스킬에 배율·효과, 치명타·피해 편차는 전투 난수). 관전은 그 시뮬레이션을 그대로 다시 돌린 것이다. 옛 「roll」(주사위 판정 뒤 연출)은 되돌리기용으로만 남아 있다.
> - 빠진 것(→ 전술 단계로 추가): 지휘관 성향에 따른 배치·진형 선택, 병종·괴물 상성, 스킬의 확률성 효과(기절·출혈 확률 등), 전장 특수 구간(이동 속도·버프·피해 지대, 주인 11-30).
> - 「실시간 변동」: 전투 도중 원군 합류나 플레이어 개입이 생기면 결과는 그때 계산해야 한다(5단계 질문 39~41).

## 1. 한눈에 보기

| 단계 | 이름 | 기간(대략) | 다루는 로드맵 항목 | 언제 시작 |
| --- | --- | --- | --- | --- |
| 0 | 기초 공사 + 주인 질문지 | 1주 | 2·3·4·5·7·8의 밑작업 | 바로 |
| 1 | 실시간 시계와 일시정지 | 1~2주 | 1 | 0단계 뒤 |
| 2 | 국력 조율과 엔딩 (핵심) | 2주 | 3, 6 | 0단계 뒤, 1단계와 함께 |
| 3a | 세력 전직 해금 | 1주 | 5 | 1·2단계와 함께 |
| 3b | 지역 이점과 랜드마크 | 1~2주 | 7(일부), 8(글·랜드마크) | 2단계 뒤, 로어 확인 뒤 |
| 4 | 세계 전쟁 전투 시뮬 | 2주 | 7(핵심), 2(밑작업) | 2·3b 뒤 |
| 5 | 여러 전투 동시 관전 | 2주 | 2 | 1단계 뒤 |
| 6 | 악 세력 길과 빛의 진영 | 2주 이상 | 4, 6(전체), 5(어둠 전직) | 2·3a 뒤, 4단계와 함께 |
| T | 전술 — 지휘관 성향·배치·상성·확률 효과·전장 구간 | 2주 | 주인 강조(전투 구상) | 0단계 뒤, 2단계와 함께 |
| 7 | 지도 그림 (그림 쪽 일) | 그림 일정에 따름 | 8 | 0단계 뒤 아무 때나 요청 |

- 주인 게임의 핵심 흐름(의뢰로 세력 조율 → 재앙 대비 → 엔딩)은 **0 → 2 → 6** 순서로 가장 빨리 닫힌다.
- 손맛 쪽(실시간, 동시 관전)은 **0 → 1 → 5** 순서다.
- 3a(세력 전직)는 위험이 적고 눈에 잘 보인다. 일찍 하나 끝내는 용도로 좋다.

모든 단계에 같이 걸리는 규칙:
- 새 기능은 "스위치"를 달아 둔다. 스위치를 끄면 게임이 지금과 똑같이 돈다(md5 그대로).
- 스위치를 켜서 결과가 바뀌는 것은 단계마다 한 번, 주인 확인을 받고 기록한다.
- 결과는 계속 정해진 대로 나온다. 실제 시간(초)은 게임 결과에 절대 들어가지 않는다.
- 저장 파일은 지우지 않는다. 0단계에서 옛 저장을 새 형식으로 고쳐 주는 장치를 만든다.
- 죽음은 거의 없게, 난이도는 넓게 플레이어가 고르게, 전술 비중 30~50%, 경고·자막 군더더기 없이, 한국어 화면.
- 화면에 늘 떠 있는 새 요소는 단계마다 최대 하나. 나머지는 눌러야 보이게 한다. 화면이 바뀌는 단계는 끝날 때 주인이 스크린샷을 보고 확인한다.

---

## 2. 단계별 계획

### 0단계. 기초 공사 + 주인 질문지 (약 1주)

**목표**
- 겉으로는 아무것도 안 바뀐다. 뒤 단계들이 막히지 않게 바닥을 깐다.
- 주인 질문을 한 번에 모아서 묻는다.

**만들 것**
- 지역끼리 붙어 있는 관계를 고정된 표로 저장한다. 지도 그림을 바꿔도 전쟁·이동이 안 바뀌게 하려는 것이다.
- "재앙 편 / 길드 편" 판단을 한곳으로 모은다. 지금은 20곳 넘게 흩어져 있다. 악 세력 길(6단계)의 전제 조건이다.
- 기능 스위치 모음(`s.rules`)과, 세계 전투용 고정 씨앗을 만든다.
- 옛 저장 파일을 단계별로 고쳐 주는 장치를 만든다. 지금은 저장 버전이 바뀌면 저장이 그냥 사라진다.
- 검사 두 개를 추가한다. 전투 모드 봇 md5, 그리고 400일짜리 긴 봇 md5. 지금 검사는 200일 굴림 모드라 재앙·엔딩·전투 쪽 변화를 거의 못 본다.
- 대륙 로어 초안 `docs/LORE.md`. 흩어진 설정(봉인, 마탑 화재, 세계수, 수도원, 노예무역, 사략선)을 모으고, 서로 안 맞는 곳을 적는다.
- 지도 모양 안내 그림(해안선, 지역 경계, 지역 중심점) 내보내기. 그림 요청에 쓴다. (GPT)
- 지금 수치 기록. 24판×365일 봇 결과, 하루 처리 시간, 전투 한 판 시간, 저장 크기와 저장 시간. (GPT)

**관련 로드맵 항목**: 2·3·4·5·7·8의 밑작업.

**확인 방법**
- 기존 md5가 그대로다. 새 검사 두 개의 기준값을 기록한다.
- 고정된 지역 관계표가 지금 지도 계산과 똑같다는 시험이 통과한다.
- 옛 저장 파일(v4)을 불러오는 시험이 통과한다.
- 재앙이 떴다가 격파되는 365일 플레이를 GPT가 한 번 돌려 본다.

### 1단계. 실시간 시계와 일시정지 (1~2주)

**목표**
- 날짜가 저절로 흐른다. 이야기, 선택지, 중요한 소식에서는 멈춘다.
- 결과는 지금 턴 방식과 똑같다.

**만들 것**
- 시계: 재생/정지, 속도 ×1·×2·×4, 「다음 날」 한 칸 넘기기. 턴 방식도 설정으로 남긴다.
- 자동 정지: 이야기 창, 선택지, 결과 보고 재생 중, 창이 숨겨졌을 때. 나머지 멈춤 조건은 주인이 고른다(질문 1-3).
- 작은 보고함: 평범한 귀환 보고는 상단의 숫자로 쌓이고, 원할 때 연다. 이게 없으면 귀환이 하루 걸러 하나씩이라 시계가 계속 멈춘다.
- 전투 계산을 하루 넘기기 밖으로 뺀다. 출발할 때나 한가할 때 미리 계산한다. 지금 하루 넘길 때 0.1~0.18초씩 끊기는 것을 없앤다.
- 화면은 필요한 부분만 바꾼다. 날짜, 금화, 귀환까지 남은 날 정도만 매 틱 바꾼다. 읽고 있는 카드가 갑자기 사라지지 않게 한다.
- 누르는 순간 다시 확인: 파견 창을 연 사이 의뢰가 만료됐으면 파견하지 않고 알려 준다.
- 창 두 개 막기: 같은 저장을 두 창에서 열면 뒤 창은 "다른 창에서 진행 중"으로 멈춘다.
- 저장 횟수 줄이기: 측정해서 느리면 멈출 때, 창을 닫을 때, 몇 날마다 저장한다.

**관련 로드맵 항목**: 1. 2번(동시 전투)의 밑작업.

**확인 방법**
- md5 그대로.
- ×4에서 한 프레임이 50ms를 넘지 않는다. 하루 처리 시간 99% 지점이 30ms 아래.
- 이야기·선택지 창이 열린 동안 날짜가 한 번도 안 넘어간다(GPT 자동 시험).
- 정지 → 새로고침 → 같은 대사, 같은 선택지에서 다시 열린다.
- 파견 창을 연 채 하루를 강제로 넘겨도 사라진 의뢰가 파견되지 않는다.
- 주인 스크린샷 확인.

### 2단계. 국력 조율과 엔딩 (약 2주, 핵심)

**목표**
- 의뢰로 세력의 힘을 키우거나 깎을 수 있다.
- 재앙은 후반에 반드시 온다. 그때 세력 구도가 결과에 실제로 영향을 준다.
- 게임이 엔딩으로 끝난다.

**만들 것**
- 국력 값: 의뢰로 쌓이고 천천히 빠진다. 많이 쌓일수록 덜 오른다. 한 세력 힘의 일정 비율(예: 25%) 이상은 못 넘게 막는다(한 세력이 눈덩이처럼 커지는 것 방지).
- 마물 퇴치·호위 등 치안 의뢰에서 이기면 그 땅 주인 세력의 국력이 오른다. 결과 보고에 한 줄, 세력 탭에 오름/내림 표시. 그 외 자막은 없다.
- 모든 세력에 다 의뢰를 해 주면 다 같이 오르는 문제를 막는다. 국력을 평균 대비로 보거나, 마물 퇴치가 재앙 쪽 힘을 조금 깎게 한다(질문 2-4).
- 재앙 규칙 변경: 지금은 세력이 멸망해야만 재앙이 온다. 그래서 세력을 잘 지키면 재앙이 안 오고, 24판 중 5판은 끝까지 재앙이 없다. 이것을 "봉인이 서서히 약해지는 시계"로 바꾼다. 일정 시기에는 반드시 오고, 세력 멸망과 봉인 방해가 앞당기고, 왕국·교단 일이 조금 늦춘다. 규칙 변경이라 주인 확인이 필요하다.
- 대비의 보상: 재앙이 떴을 때 살아남은 세력이 많고 강할수록 어둠이 느리게 퍼지고, 최종 결전이 쉬워지고, 결전에 강한 세력 한두 곳이 원군을 보낸다. 왕국과 교단 중 어느 쪽이 강한가가 어느 봉인이 깨지는지를 정한다. 이게 의도된 수단임을 밝혀 둔다.
- 엔딩 표: (끝난 이유 × 플레이어 편) 하나의 표로 만든다. 6단계에서는 줄만 더한다.
  - 재앙 격파 → 끝. 가장 큰 세력과 길드의 관계에 따라 "왕국의 대륙 통일", "교단의 시대" 같은 갈래가 붙는다. 이게 사실상의 "제패 엔딩"이다.
  - 재앙이 9곳 차지 → 암흑시대(패배). 지금과 같다.
  - 재앙 전에 한 세력이 13곳을 다 차지 → 드문 보너스 엔딩.
  - 그림은 지금 있는 사건 그림(savior/darkness/win)을 다시 쓴다.
- 새 게임 선택지 하나: 「재앙의 기세」 느긋/보통/가혹. 재앙 시계와 재앙 성장 속도를 바꾼다. "보통"이 지금 값과 같다.
- 시뮬(GPT): 스위치를 켠 24판×365일. 재앙이 뜨는 날, 엔딩이 나오는 날을 잰다. 봇 성향 셋("왕국 밀기", "북부 밀기", "중립")으로 조율이 실제로 결과를 바꾸는지 잰다.

**관련 로드맵 항목**: 3(핵심), 6.

**확인 방법 (목표치는 주인이 정한다)**
- 스위치를 켜면 24판 모두 재앙이 뜨고, 평균 시기가 주인 창(예: 120~200일) 안에 든다. 모든 판이 엔딩에 닿는다.
- "왕국 밀기" 봇에서 왕국이 살아남는 비율이 중립 봇보다 확실히 높다(예: 80% 이상 대 그보다 낮음).
- 엔딩 갈래가 조율 방향에 따라 달라진다.
- 스위치를 끄면 md5 그대로. 켜면 새 기준값을 한 번 기록한다.
- 결과 보고와 세력 탭 문구를 GPT가 한국어로 검토한다. 엔딩 흐름 플레이 테스트.

### 3a단계. 세력 전직 해금 (약 1주, 1·2단계와 함께)

**목표**: 세력과 사이가 좋으면 그 세력만의 전직이 열린다.

**만들 것**
- 세력 전직 표를 기존 전직 표와 따로 만든다. 기존 2갈래는 그대로 둔다.
- 해금 조건은 지금 있는 조건 검사(우호도, 생존 여부 등)를 다시 쓴다.
- 전직 창에 세 번째 카드. 잠긴 갈래를 보여 줄지는 주인이 고른다(기본은 숨김).
- 그림은 색만 바꾼다(옷 색, 장식 색). 새 그림 없음. 스킬은 있는 발사체 종류를 쓴다.
- 해금될 때 소식 한 줄. 세력 정예 용병은 자기 세력 갈래로 나온다.
- 봇이 가끔 세력 갈래를 고르게 해서 측정한다. (GPT)

**관련 로드맵 항목**: 5.

**확인 방법**
- 전투 모드 md5, 전투 100판 불일치 0, 그림자 검사 깨끗.
- 일반 병사·적의 능력치가 안 바뀐다(세력 갈래가 평균 계산에 안 섞인다).
- 전술 비중이 30~50% 안에 있다.
- 전직 창을 데스크톱에서 화면 확인.

### 3b단계. 지역 이점과 랜드마크 (1~2주, 2단계·로어 확인 뒤)

**목표**: 어느 땅을 누가 가졌는지가 실제로 중요해진다.

**만들 것**
- 지역 이점 표와 랜드마크 표. 예: 서리 고개 → 북부 기사, 오아시스 → 금화·용병, 용의 등뼈 → 와이번.
- 이점은 땅 주인의 힘이나 수입에 더해진다. 길드 전투에서는 그 세력의 원군 한 무리로 나올 수 있다(질문 3b-2).
- 지역 패널에 지역 소개 글과 랜드마크 설명. 글은 주인이 확인한 LORE.md에서 가져온다.
- 지도에 랜드마크 표시. 우선 코드로 그린 작은 표시를 임시로 쓰고, 정식 아이콘은 7단계 지도 그림과 같이 Antigravity에 요청한다.
- 전투 모드 보정(GPT): 원군 때문에 승률과 전술 비중이 바뀌는지 잰다.

**관련 로드맵 항목**: 7(일부), 8(글·랜드마크).

**확인 방법**
- 글과 표시만 넣었을 때 md5 그대로. 이점은 스위치를 켜면 새 기준값.
- 전투 100판 불일치 0, 그림자 검사 깨끗. 난이도별 봇 승률이 기존 목표 안. 전술 비중 30~50%.
- 이점 지역을 가진 세력의 힘이 정한 만큼 움직인다(24판 시뮬).
- 320 폭에서 지명과 표시가 겹치지 않는다(스크린샷).

### 4단계. 세계 전쟁 전투 시뮬 (약 2주, 6단계와 함께)

**목표**
- 세력끼리의 전쟁이 실제 전투 엔진으로 결판난다.
- 가진 지역이 추가 병력을 준다.

**만들 것**
- 세력 군대 만들기: 병력 수와 레벨은 기본 힘, 지역 수, 국력, 날짜에서 나온다. 병종은 각 세력 병사, 재앙은 마물. 지형은 그 지역. 지역 이점 무리를 더한다.
- 세계 전투 판정: 길드 없이 엔진을 돌리고, 이긴 쪽과 남은 체력으로 지역 장악도·전쟁 점수·지역 이전을 정한다.
- 얼마나 자주 돌릴지는 주인이 고른다(질문 4-1). 결전 때만 / 매일 모든 전선 / 매일이지만 뒤에서 나눠 계산.
- 세계 전투 한 번에 로그 한 줄. 관전은 주인이 원할 때만.
- 봇에 전투 엔진을 스위치 켤 때만 싣는다. 봇 실행 시간을 잰다. (GPT)
- 보정은 실제 전투 결과로 한다. 지금 예측 공식은 세력 대 세력에 안 맞는다(측정함).

**관련 로드맵 항목**: 7(핵심), 2(길드 없는 전투, 관전의 밑작업).

**확인 방법**
- 같은 상태·같은 날·같은 전쟁이면 같은 전투가 나온다. 저장을 다시 불러도 안 바뀐다.
- ×4 실시간에서 하루 처리 시간이 예산 안. 전투 한 판은 0.02~0.04초로 측정됨.
- 2단계 목표(재앙 시기, 엔딩)를 다시 잰다. 세계가 바뀌면 그 값도 바뀐다.
- 켜면 새 md5 기준값.

### 5단계. 여러 전투 동시 관전 (약 2주)

**목표**: 여러 용병단의 전투를 동시에 보고 따라갈 수 있다(FM 경기 센터 같은 화면).

**만들 것**
- 전투 재생기를 여러 개 동시에 돌 수 있게 바꾼다. 지금은 한 번에 하나만 돈다.
- 1단계 보고함을 키워 "전투 목록"으로 만든다. 진행 중·끝난 전투, 작은 기호 보기 화면. 누르면 크게 본다.
- 결과 미리 새는 것 막기를 보고 하나하나 단위로 다시 짠다. 지금은 한 번에 하나, 차례대로 본다고 가정한다.
- 용병단 수 상한(지금 직영 최대 5)은 주인 답에 따라 본다.
- QA(GPT): 3~6개 동시 귀환, 보는 도중 새로고침, 결과 새는지, 작은 화면 4개일 때 속도.

**관련 로드맵 항목**: 2(핵심). 4단계 세계 전투도 목록에 같이 뜰 수 있다.

**확인 방법**
- 보든 안 보든 전투 결과가 똑같다(해시 검사 통과).
- 결과 새는 곳 0(자동 시험).
- 작은 화면 4개에서 프레임당 16ms 아래.
- 전투 100판, 그림자 검사 깨끗. 주인 스크린샷 확인.

5b(주인이 원할 때만, 각각 큰 일): 전투 도중 원군 합류, 한쪽 3무리 초과 대전투, 하루보다 잘게 나눈 시간과 지도 위 이동.

### 6단계. 악 세력 길, 빛의 진영, 연합군 (2주 이상, 4단계와 함께)

**목표**: 플레이어가 재앙 편에 설 수 있다. 그러면 후반이 뒤집혀서, 재앙 쪽이 천사가 이끄는 빛의 진영이나 연합군과 싸운다.

**만들 것**
- 서약 상태와 서약 사건. 방식은 주인이 고른다(질문 6-1).
- 재앙이 뜨기 전의 길: 봉인 방해 의뢰, 교단 신도 접촉, 전조 단계 선택. 2단계 봉인 시계에 연결된다.
- 재앙이 고용주가 된다: 재앙 의뢰, 재앙 우호도와 보상, 전투에서 마물 원군. 다른 세력은 반응한다(우호도 붕괴, 보복, 빌려준 장비 회수, 정예 이탈).
- 연합군: 이미 있는 "대동맹"(재앙이 뜨면 모든 세력이 손잡는 규칙)을 넓힌다. 맹주를 정하고, 플레이어가 재앙 편이면 최종 결전이 뒤집힌다(플레이어가 맹주의 수도를 친다).
- 빛의 진영: 세력 정보, 행동 성향, 등장 지역(성역이 로어에 맞다), 등장 규칙.
- 천사 유닛은 임시로 교단 성기사 모습을 흰색·금색으로 바꾸고, 원하면 코드로 그린 후광을 단다. 새 캐릭터 그림을 만들지 않는다. 진짜 천사 그림은 그림 작업 재개 뒤 Antigravity가 한다.
- 새 세력·재앙의 인공지능 조정(맹주 고르기, 서약한 재앙의 주간 행동). GPT 시뮬과 함께.
- 엔딩 표에 줄 추가: 악 세력 길에서는 암흑시대가 승리, 재앙 격파가 패배 또는 씁쓸한 결말.
- 어둠 전직(3a 방식 재사용).
- 새 의뢰는 모두 평범한 낮은 사망 경로를 쓴다. 특수 사망 판정이 붙는 의뢰로 만들지 않는다.
- 봇에 "서약" 성향을 넣어 측정한다. (GPT)

**관련 로드맵 항목**: 4, 6(엔딩 전체), 5(어둠·축복 전직).

**확인 방법**
- 두 길 모두 24판 시뮬에서 전부 엔딩에 닿고, 주인이 정한 시기 안에 든다. 재앙은 하루 +0.3씩 강해지고 매일 공격하므로 서약하면 너무 빨리 끝날 수 있다. 이걸 잰다.
- 선한 길의 엔딩이 그대로 나온다.
- 마물 원군이 들어간 전투도 전술 비중 30~50%.
- 말투 검토(죽음 거의 없음 규칙). 두 길 모두 처음부터 끝까지 플레이.

### 7단계. 지도 그림과 소개 (그림 쪽 일, 따로 진행)

**목표**: 양피지 지도 느낌의 대륙 그림, 랜드마크, 짧은 세계 소개.

**만들 것**
- 지도 그림 요청서(리드가 쓰고 Antigravity가 그림): 배경 1장, 1536×864로 그려 640×360으로 줄인다. 0단계 안내 그림 위에 따라 그린다. 글자와 국경선은 넣지 않는다(코드가 그린다). 랜드마크 아이콘 묶음(16~24px)도 같이 요청한다.
- 지도 화면: 그림이 있으면 바닥으로 깔고, 세력 색은 반투명으로 덮는다. 국경, 지명, 움직이는 표시는 코드가 그린다. 그림이 없으면 지금 지도가 그대로 나온다.
- 새 게임의 짧은 세계 소개, 필요하면 도감(질문 7-3).
- 천사·빛의 진영 캐릭터와 사건 그림: 캐릭터 그림 재개 뒤.
- QA(GPT): 그림 위에서 국경이 잘 보이는지, 지명과 아이콘 겹침, 색 줄어들 때 얼룩 생기는지.

**관련 로드맵 항목**: 8. 4번의 그림.

**확인 방법**
- 그림을 넣어도 지역 관계표 시험이 통과하고 md5 그대로.
- 그림 파일을 빼면 예전 지도가 나온다.
- 320·640 폭에서 겹침 없음(스크린샷).

---

## 3. 지금 이미 있는 것과 빠진 것

**1. 실시간 진행**
- 있음: 하루 단위 진행, 「귀환까지」 자동 넘기기, 창이 열리면 날짜 막기, 대사 위치 저장(새로고침해도 같은 곳).
- 빠짐: 시계 자체, 속도 조절, 창 숨김 때 멈춤, 보고함, 부분 화면 갱신, 두 창 막기.

**2. 여러 용병단 동시 파견·전투**
- 있음: 동시 파견(평균 3~4개, 최대 6~7개 나가 있음), 결전에서 3대3 무리 전투, 기호 전투 보기(전투마다 따로 만들 수 있음).
- 빠짐: 여러 전투 동시 재생, 전투 목록 화면, 전투 도중 합류, 3무리 초과 전투.

**3. 의뢰로 세력 구도 조율**
- 있음: 습격·공성·방해·외교 의뢰가 상대 세력을 깎음, 후원 작전, 세력 우호도.
- 빠짐: 세력을 **키우는** 수단이 전혀 없음. 마물 퇴치는 우호도만 조금 올림. 쌓이는 국력 값, 보고와 세력 탭 표시.

**4. 악 세력 길, 빛의 진영**
- 있음: 재앙 두 종(마물, 마족), 재앙이 뜨면 모든 세력이 손잡는 대동맹.
- 빠짐: 플레이어 서약, 재앙 의뢰, 재앙 우호도, 연합군 맹주, 천사·빛의 진영(설정에도 없음), 뒤집힌 엔딩.

**5. 세력 보상으로 전직 해금**
- 있음: 우호도 보상(특전, 장비 대여, 정예 용병, 대장 영입 조건), 전직 나무(기본 5 → 상급 10 → 마스터 20).
- 빠짐: 세력이 여는 전직이 하나도 없음.

**6. 엔딩**
- 있음: 암흑시대(재앙이 9곳 차지, 게임 끝), 파산. 재앙 격파 보고와 S랭크 "승리" 보고(둘 다 게임이 계속됨).
- 빠짐: 재앙 격파가 진짜 끝이 되는 것, 제패 엔딩, 재앙이 반드시 오는 장치(지금 24판 중 5판은 재앙이 안 옴).

**7. 지역이 중요해지기**
- 있음: 지역마다 주인, 장악도, 지형(적 종류, 전투 배경), 수도 보호, 길드 지부, 길드 전투의 세력 원군 자리.
- 빠짐: 지역별 이점, 랜드마크, 전쟁을 전투 엔진으로 판정하는 것(지금은 힘 비율 + 주사위).

**8. 로어, 랜드마크, 지도 그림**
- 있음: 세력·교리·지역 이름, 봉인 설정, 영웅·대장 이야기 속 조각들. 지도는 코드로 그린 그림.
- 빠짐: 정리된 로어 문서, 지역 소개, 랜드마크, 세계 소개 화면, 지도 그림(예전부터 계획만 있고 요청된 적 없음).
- 서로 안 맞는 설정: 세 번째 봉인(고대 숲 봉인석), 마물 소굴 주인(부족 연합인데 맹약은 왕국), 마족이 서리 협곡에도 나옴, 북부 색(문서는 진청, 게임은 보라).

---

## 4. 주인이 정할 것

괄호 안 "권장"은 리드의 추천이다. 그대로 두면 권장대로 간다.

### 0단계 (먼저 답해 주세요)
1. 지도 모양: 지금 13개 지역과 해안선을 유지할까, 새로 짤까? (권장: 유지. 새로 짜면 큰 일이고 세계 결과가 모두 바뀐다.)
2. 봉인: 두 개(왕국의 용의 맹약, 교단의 성광)로 갈까, 고대 숲 봉인석을 진짜 세 번째 봉인으로 만들까?
3. 천사: 원래 역사에 있었을까(예: 성광 봉인의 근원), 아니면 악 세력 길에서만 처음 나타날까?
4. 마물 소굴 용의 등뼈가 부족 연합 땅인 것: 의도한 설정으로 이야기를 붙일까, 왕국 쪽으로 고칠까?
5. 마족이 안개 늪과 서리 협곡 두 곳에서 나오는 것: 서리 협곡도 로어에 넣을까, 안개 늪 하나로 줄일까?
6. 대륙 이름 에르덴, 그대로 확정할까? 북부 색은 진청으로 할까, 지금 보라색으로 할까?
7. 결과가 바뀌는 확인(md5 새 기준): 단계마다 한 번씩 할까, 전부 맞춘 뒤 한 번에 할까? (권장: 단계마다.)
8. 새 기능 스위치: 새 게임에서만 켤까, 진행 중인 저장에서도 켤 수 있게 할까? (권장: 새 게임만. 예외는 따로 안전 확인 후.)

### 1단계
9. 하루 길이(×1 기준): 2초, 4초, 8초 중 무엇? 의뢰는 며칠 뒤 사라지므로, 짧을수록 고를 시간이 줄어든다. (권장: 4초.)
10. 파견 창, 용병 카드, 상점, 다른 탭을 열면: 시계가 계속 갈까, 창을 열면 멈출까? (권장: 창을 열면 멈춤, 탭만 바꾸면 계속.)
11. 이야기·선택지 말고 시계를 멈출 일: 전투 보고, 급료일, 새 특수 의뢰, 전쟁 선포, 재앙 전조·출현, 용병단 귀환. 항상 멈출까, 항목마다 플레이어가 켜고 끌까? (권장: 항목마다 켜고 끄기, 재앙 관련은 기본 켬, 평범한 귀환은 보고함으로.)
12. 새 게임 기본: 실시간으로 할까, 턴 방식으로 할까? (둘 다 고를 수 있음.)
13. 나중에 하루보다 잘게(시간 단위) 나누고 지도 위로 이동이 보이게 할까, 계속 "하루" 단위로 갈까? (권장: 하루 단위 유지. 잘게 나누는 건 5b로.)

### 2단계
14. 국력: 세력마다 하나의 값으로 할까, 지역마다 번영도로 할까, 둘 다 할까? (권장: 세력마다 하나.)
15. 마물 퇴치 한 번의 크기: 지역 하나의 1/10쯤(작게)으로 할까, 1/4쯤(크게)으로 할까?
16. 국력을 올리는 의뢰: 마물·치안 의뢰만 할까, 그 세력의 모든 의뢰로 할까? 의뢰 카드에 "○○에 도움" 표시를 할까, 숨길까? (권장: 마물·치안만, 표시는 숨김.)
17. 모든 세력을 다 도와주면: 다 같이 오르게 둘까, 평균보다 얼마나 앞서는지로 볼까(서로 경쟁)? (권장: 경쟁.)
18. 재앙 규칙: "봉인 시계"로 바꿔서 반드시 오게 할까, 지금처럼 멸망이 있어야만 오게 둘까? 반드시 온다면 대략 몇 일째 쯤? (권장: 반드시, 120~200일.)
19. 재앙 격파 뒤: 바로 엔딩과 새 게임으로 할까, 엔딩을 보여 주고 계속 플레이도 허락할까?
20. 제패 엔딩: "재앙 격파 순간 가장 큰 세력이 대륙을 가진다"로 할까, "한 세력이 13곳을 실제로 다 차지"해야 할까? (권장: 앞의 것을 기본, 13곳 전부는 드문 보너스 엔딩.)
21. 제패한 세력과 길드 사이가 나쁘면: 패배로 할까, 씁쓸한 결말로 할까?
22. 지금 S랭크 "승리" 보고: 엔딩이 아닌 기념 보고로 낮출까, 엔딩으로 둘까? (권장: 기념 보고.)
23. 새 게임 선택 「재앙의 기세」(느긋/보통/가혹)를 넣을까?

### 3a단계 (세력 전직)
24. 세력 전직 개수: 세력마다 1개(6개)로 할까, 기본 병종마다 1개씩(30개)으로 할까? (권장: 6개부터.)
25. 위치: 상급 세 번째 갈래로 할까, 마스터 갈래로 할까? (권장: 상급 세 번째 갈래.)
26. 해금 우호도: 45, 60, 75 중 무엇?
27. 나중에 우호도가 떨어지거나 세력이 멸망하면: 이미 전직한 용병은 유지할까, 회수할까? (권장: 유지, 새 전직만 잠김.)
28. 잠긴 세력 전직을 조건과 함께 보여 줄까, 열릴 때까지 숨길까? (권장: 숨김.)

### 3b단계 (지역·랜드마크)
29. 랜드마크: 이점이 있게 할까, 꾸밈과 로어만으로 할까?
30. 지역 이점: 길드 전투에서도 원군으로 나오게 할까, 세력의 세계 힘에만 쓸까?
31. 재앙 군대도 지역 이점을 받게 할까(예: 안개 속 마족 강화)?
32. 코드로 그린 작은 랜드마크 표시를 "그림"으로 볼까? 그림이라면 임시로만 쓰고 정식 아이콘은 Antigravity에 맡긴다.

### 4단계 (세계 전쟁 시뮬)
33. 전투 시뮬 빈도: 결전 순간만(가볍다), 매일 모든 전선(주인 원문에 가깝지만 하루 최대 0.36초 걸림), 매일이지만 뒤에서 나눠 계산(중간, 확인 필요) 중 무엇?
34. 세계 전투를 플레이어가 관전할 수 있게 할까, 로그 한 줄만 보여 줄까? (권장: 로그만, 원하면 나중에 목록에.)
35. 길드 용병단이 아군 세계 전투에 의뢰로 참전할 수 있게 할까, 세계 전투는 컴퓨터끼리만 할까?

### 5단계 (동시 관전)
36. "여러 용병단 전투"의 뜻: 서로 다른 곳의 여러 전투가 동시에(권장, 먼저), 한 전장에 3무리보다 많이, 둘 다?
37. 직영 용병단 상한 5를 올릴까?
38. 관전: 시계가 가는 동안 여러 개를 동시에 볼까, 지금처럼 멈추고 하나씩 볼까?
39. 전투 시점: 도착했을 때(임무 중간)로 할까, 지금처럼 귀환 때로 둘까?
40. 두 번째 용병단이 전투 도중 원군으로 합류할 수 있게 할까? (큰 일)
41. 전투 중 플레이어가 명령을 내리게 될까? 그렇다면 "출발할 때 결과가 정해진다" 규칙이 끝나고 큰 재설계가 필요하다. (권장: 안 함.)

### 6단계 (악 세력 길)
42. 선택 방식: 되돌릴 수 없는 서약 사건 한 번으로 할까, 행동에 따라 쌓이는 타락 수치로 할까? 다시 돌아올 수 있을까?
43. 어느 재앙을 따를까: 뜨는 쪽을 따를까, 플레이어가 어느 봉인을 깰지 고를 수 있게 할까?
44. 빛의 진영: 악 세력 길에서만 나올까, 선한 길에도 나올까? 자기 영토를 가진 새 세력일까, 교단을 강화하거나 빙의하는 형태일까?
45. 악 세력 길의 상대: 천사가 이끄는 연합군, 천사만, 연합군만 중 무엇? 최종 결전은 어디일까?
46. 악 세력 길 승리: 어둠이 9곳이면 충분할까, 연합군·천사 맹주까지 무너뜨려야 할까? 서약 뒤 여섯 세력은 모두 고용을 끊을까?
47. 재앙 의뢰 내용: 마을 습격, 봉인 방해, 마물 호위 중 무엇까지? 말투 한계는? (권장: 봉인 방해·호위 위주, 마을 습격은 약하게.)
48. 천사 유닛: 성기사 색 바꾼 임시 모습으로 먼저 낼까, 그림이 나올 때까지 빛의 진영을 미룰까?

### 7단계 (지도 그림)
49. 그림 느낌: 양피지 지도 그림으로 할까, 픽셀 지형으로 할까? 크기는 지금 320×180으로 둘까, 640×360으로 올릴까?
50. Antigravity에 지도 그림을 언제 맡길까: 지금, 2~3단계와 함께, 캐릭터 모션 일 뒤?
51. 로어 보여 주기: 새 게임 소개 + 지역 패널만으로 할까, 도감 탭도 만들까? (권장: 소개 + 지역 패널.)

**처음에 한 번에 받고 싶은 답**: 1~23번. 이것으로 3단계까지 막힘 없이 간다.

---

## 5. 하지 않을 것 / 나중으로 미룰 것

- 전투 중 플레이어 명령: 하지 않는다(주인이 원하면 따로 큰 재설계).
- 전투 도중 원군 합류, 한쪽 3무리 초과 대전투, 시간 단위 이동: 5b로 미룬다. 주인이 원할 때만.
- 지도 모양(지역 수, 해안선) 바꾸기: 하지 않는다. 주인이 0단계 1번에서 원할 때만.
- 새 캐릭터 그림(천사 포함), 새 코드 캐릭터 틀: 그림 작업 재개 전까지 하지 않는다. 색 바꾸기로 대신한다.
- NovelAI 그림을 최종 그림으로 쓰기: 하지 않는다(시안만).
- 실제 시간(초)을 게임 결과에 쓰기, 속도에 따라 의뢰 기한 바꾸기: 하지 않는다.
- 저장 버전을 그냥 올려 저장을 지우기: 하지 않는다. 항상 고쳐 주는 장치를 쓴다.
- 새 의뢰를 특수 사망 판정 의뢰로 만들기: 하지 않는다.
- 휴대폰 전용 작업: 하지 않는다(덤).
- 매 단계 경고문이나 안내 자막 추가: 하지 않는다.

---

## Technical appendix (English)

### Verified state
- HEAD 2063e39 already contains the symbol view (js/battle_symbols.js, `BattleSym.create(st, K, names)` called per playback at js/battle.js:3001). `BattleSym.load/save` is a global toggle, which is fine for instances. No phase waits on it.
- Battle player singletons: `raf`, `cancelSheetWait`, `lastSt` at js/battle.js:82-84; `play()` calls `stop()` first. Phase 5 must instance these.

### Gates
- Every change: `SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum`.
- New in P0: `SIM_RESOLVE=battle SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum` and a long run (e.g. `bot.js 2 400`) so calamity → ending code is hashed. The default gate is roll mode and ends before most calamities (mean rise day 116, 5/24 never).
- Battle code: `node tools/sim/battle.js 100` (0 mismatches), `SIM_SHADOW=1 ... bot.js 6 200`, `node tools/sim/shadow.js 6 200 --check`.
- Flags (`s.rules.*`) default off in old saves and in the bot. A flag that is off must not draw Math.random or reorder draws. One recorded re-baseline per phase in docs/agents/STATUS.md with owner OK.

### Touch points by phase
**P0**
- Adjacency: js/world.js:135-172 (`provinceAt`, ADJACENCY), PROV_DIST :280-291, HOPS js/contract.js:29. Freeze to literals + equality test.
- Side abstraction (`sideOf`, `hostileToGuild`, `canEmploy`): js/faction.js:36-40, 61, 73, 173, 177, 196, 201; js/contract.js:67, 103-106, 170, 766, 899-900, 976; js/company.js:110; js/captains.js:50, 149; js/ui-tabs.js:219. Behaviour-neutral. Watch deadIssuer/deadTarget pruning (faction.js:36-46).
- Save migrator: js/game.js:6 (SAVE_VERSION), :90-108 load, :95 returns false on mismatch. Add `MIGRATE = {4: st => ...}` stepping before the check; v4 fixture test. Defaults follow normalizeCompanies.
- World seed: `s.salt` exists only in battle mode (js/muster.js:35). Create lazily only when a flag needs it, or from a source that does not consume the bot's Math.random stream.
- Stats.generic guard: js/stats.js:295-305 walks `PROMOTIONS`/`MASTERS[p.key]` with 0.5/0.25 weights. Only a master-tier faction branch added to MASTERS would inflate generics; keep faction classes in separate tables and add a test.
- Measurements: nextDay p50 29-37 ms / p99 110-137 ms / max 136-180 ms; Battle.run p50 ~25 ms; save 85-115 KB. Add stringify time.

**P1**
- Clock wraps unchanged `Game.nextDay` (js/game.js:693-777). Existing pause hooks: `modalOpen` js/ui.js:9; next-day button ui.js:913, space ui.js:923; skipToReturn stop conditions js/game.js:806-867; reportSlot ui.js:336-352; showReports ui.js:339; render ui.js:790-801 with focus restore ui.js:770-788; map rAF js/map.js:156-164.
- Inbox: routine returns go to a counter; story/choice/calamity stay modal. Spoiler guard `hookResolve`/`shownTop` ui.js:388-450 still assumes in-order viewing; keep reports one at a time in P1.
- Off-tick battle: `battleResolve` js/muster.js:211-227 → `Battle.run(spec)` js/battle.js:1386. Precompute via requestIdleCallback, sync fallback at return; do not persist the record; keep judgedHere/hash check.
- Confirm-time revalidation by id (expiry `c.expires < s.day`, deadTarget pruning) in dispatch (js/contract.js:427-470) and every modal; test by injecting a tick between open and confirm.
- Tab lock: localStorage heartbeat + `storage` event + tab id. Save throttle only if stringify > ~5 ms (save at js/game.js:83, saveManagement :86).
- Equivalence test is trivially true (bot drives nextDay); the real risk is stale-UI actions.

**P2**
- `strength()` js/faction.js:193-198 (base*0.5 + provinces*12 + mod, last-stand ×1.2). Callers: pickAttacker :217, daily press :396, autoResolveCampaign :447, weakerSeal :324-328, lair successor :369, final issuer js/contract.js:846, finalReq :858-861 (strength×33). Exclude the calamity from the power term or move finalReq. Cap power at ~25% of base. Normalise relative to mean or make hunts drain calamity latent power.
- `mod` decay ×0.7/week :508 stays sabotage-only; calamity +0.3/day :423.
- Contract effects: CONTRACT_EFFECTS js/contract.js:15-25, applyContractEffects :752-822 with missionRng (:486, :588). Monster currently standing only. State stacking with sponsor ops (SPONSOR_CAL_MOD :12, :766) to avoid double counting.
- Board bias: pickProvince js/contract.js:72-85 (hegemons ~69% of monster work).
- Seal-strain clock replaces destruction-only trigger in checkCalamity js/faction.js:306-321; omen at 2 destroyed; migrator converts old omen/calamityOrigin into a strain value; mid-save enabling starts the clock at the current day.
- Readiness payoffs: darkness spread (calamity press :422-428) scaled by coalition strength; finalReq scaled by survivors; final-battle support groups from top 1-2 survivors (muster.js:99-113).
- Endings: one table keyed (cause × player side). Today: darkness terminal :429-432 (ui.js:684); savior non-terminal :381 (ui.js:674); win at rank S js/game.js:747 (ui.js:665); legend js/contract.js:1000 (ui.js:693); bankrupt/empty game.js:754-761. Conquest resolved at the savior moment by dominant faction × standing; hegemon capital guard (faction.js:201-203, CAPITAL_FALL_AT :6) stays.
- Difficulty: `s.rules.calamityPace` scales clock + growth; "보통" = current values (md5-neutral).
- UI: faction tab ui-tabs.js:725. Doc drift to fix: DESIGN last-stand ×1.5 vs code ×1.2; DESIGN doctrine defense numbers vs DOCTRINES.

**P3a**
- Data: separate FACTION_PROMOTIONS/FACTION_MASTERS, registered into ADV_CLASSES/MASTER_CLASSES (js/classes.js:158-159, 244-245). Original PROMOTIONS indices 0/1 unchanged (tools/sim/bot.js:181-182, coin :120; tools/sim/collect-calibration.js:124-125).
- Unlock: evalCond js/captains.js:53-79 in canPromote/promote js/game.js:285-310. News line in checkFactionRewards js/faction.js:108-136. makeElite :144 uses faction branch (must not add Math.random draws when off).
- UI: openPromote js/ui.js:245-293 (fixed 2×2 layout at :263-291), faction card ui-tabs.js:735-739, summary ui-tabs.js:828. Art: outfit/accent tint js/sprites.js:105-111, sheet fallback js/art.js:132, gait fallback js/gait_classes.js.

**P3b**
- PROVINCES js/world.js:103-130 gains `desc`, `bonus`, landmark ids; LANDMARKS table. Region panel js/ui-tabs.js:589 (tab js/ui-tabs.js:575-623). Icons in js/map.js like drawStar (:76-144), labels :133-143.
- Regional support group via js/muster.js:99-113 (SUPPORT_K, MAX_GROUPS). Calibrate Stats KN, tactics share.
- Text-only changes assumed md5-neutral (`pick(places)` one draw regardless of content) — verify with the gate.

**P4**
- Army model + resolver: spec builder modelled on js/muster.js:52-158 with no guild units → Battle.run → control/score/transfer via transferProvince js/faction.js:236-247.
- Replace autoResolveCampaign js/faction.js:444-461 first; daily presses (:385-442) per Q33. Seed = mix(salt, day, war id). Real-game world RNG elsewhere (faction.js:219, 408-427, 448, 487, 494, 497, 513, 520) stays unseeded, so the guarantee is "same state/day/war → same battle", not "same salt → same world".
- Bot: load battle.js only when the flag is on; measure md5 run time. Stats.forecast invalid for AI-vs-AI (side-0 bias measured).
- Coupling: battle.js tweaks will rewrite world history; give world specs their own version or document that engine changes re-baseline the world md5.
- Worker option for daily sims needs verification that `Battle.run` has no DOM dependency.

**P5**
- Instance player (js/battle.js:82-84, play at ~2913). Battle log list replaces single reportSlot — additive state via migrator, no wipe. Per-report spoiler gating replaces shownTop/hookResolve. maxCompanies js/company.js:20; MAX_DISPATCH js/company.js:6; dispatchSlots js/contract.js:426; MAX_GROUPS js/muster.js:55; setup bands js/battle.js:20, 638-716 (5b only).

**P6**
- State `s.alignment`/`s.pact` (migrator defaults). Pledge on return takes missionRng (like `riseCalamity(key, r)`).
- Employer path: willHire js/contract.js:65-68, changeStanding js/faction.js:73, standingMul :61, relation :173, contract generation js/contract.js:147-170, 244-258, 899. Monster allied groups instead of factionSoldierLook (js/world.js:68 falls back to crown; js/battle.js:588-621).
- Coalition: extend riseCalamity js/faction.js:330-356 (+30 relations, wars on calamity at :347-352) with a stable leader rule (same as final issuer js/contract.js:846) and an inverted final battle.
- Light faction: FACTIONS (js/world.js:6-64), DOCTRINES (:226-283), INITIAL_RELATIONS, FACTION_MARK js/ui.js:5, pickAttacker, worldWeekly war cap (`s.wars.length >= 3`), retaliation :517. Placeholder = church paladin recolour + optional code halo, no new sprites.js template (art ownership rule, owner 11-26).
- Endings: extend the P2 table; report UI js/ui.js:647-705. New contract kinds are not `special` (fate rolls js/contract.js:605-608).
- Bot pledge policy required to measure "24/24 evil-path runs end".

**P7**
- Art request: kind `background`, 1536×864 → 640×360 (exact 16:9 so process.py centre-crop is harmless; quantize to 48 at tools/art/process.py:86-104 may band parchment). Manifest id `map/continent`, `idOf.map` in js/art.js:66-83. Plus 16-24 px landmark icon sheet on #FF00FF.
- map.js: art base with procedural fallback; translucent owner tint (base build :44-74); owner lookup /2 if 640×360; company flags :118-130.

### Main risks
- md5 gate blindness to battle-mode and late-game code (fixed by P0 gates).
- Save wipes on SAVE_VERSION bump (fixed by P0 migrator; forbid bumps without a migrator).
- Hegemon buffs change both whether and which calamity rises (weakerSeal); treated as an intended lever.
- Power snowball through strength → pickAttacker → province gain; cap + day-365 largest-holder check vs P0 baseline.
- Real-time stale-UI actions and two-tab saves; revalidation + tab lock.
- Performance of daily world sims on the main thread (up to ~360 ms/day at 9 fronts).
- UI clutter: at most one persistent element per phase; owner screenshot exit check.
- Korean writing load (lore, province desc, endings × sides, pledge events, calamity contracts) with josa()/{guild} handling; S-M writing task + GPT Korean QA per phase.
