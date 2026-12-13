# Q118 — 화면 반응 함수별 프로필

**우선순위:** 기호 전투 부대 테두리 합성 → 3귀환 동기 판정 → 상점 전체 재그리기. 200회 프로필에서 JS 예외·HTTP 오류·조작 실패 0. 본판·에셋 수정 없음.

- **귀환 3건 ‘다음 날’.** 390 기본 911.1ms, 스카우팅 1,141.5ms 중앙, 최악 1,973.7ms. `Battle.step`과 `run` 자기 시간만 두 표본에서 각각 39.79% / 41.7%. 첫 화면의 기호 전투 그리기도 일부 들어가지만 가장 큰 동기 경로는 실제 판정이다. 귀환 없이 진행할 때는 전체 화면 다시 그리기가 가장 크다.
- **기호 전투.** 좁은 화면의 관찰 프레임 간격 중앙 66.7 / 66.6ms(넓은 화면 16.7 / 16.7). 390에서 `battle_symbols.js:783` 콜백의 부대 테두리 전체 캔버스 합성 `drawImage`가 가장 크다(2,322.28 / 2,405.73ms/10초, 게임 귀속 자기 시간의 50.88% / 51.81%). 레이아웃 중앙은 30.3 / 23.58ms라 비교적 작다.
- **상점과 일지.** 기본 D300/390 상점 568.1ms, 요소 626→2,661, 스타일 계산 중앙 155.43ms. 상점은 `atlasIcon`과 `render`가 직접 후보. 좁은 화면의 일지 탭 중앙 89 / 74.3ms, 검색 한 글자는 17.7 / 22.3ms라 입력 필터를 먼저 고칠 이유는 약하다. 같은 지도 영지 클릭은 390 중앙 41.2 / 44.9ms, 측정한 웜 경로에서 50ms 초과 작업 중앙 0(첫 지도 열기와 구분).

## 어떻게 잰 것인가

- 기준 `6dbc1a375373c5078a7c80953fd2d6967c9716df`. 공식 `tools/playtest/build.sh`의 시험판. Chromium (headless, DPR 1, BGM 끔), **390×844 터치·CDP CPU ×4 지연**과 **1280×900 마우스·×1**. 네 조합을 순서대로 돌려 실행끼리 CPU를 경쟁시키지 않았다. 모두 전투 판정/사기 끔. 기본 저장의 pace 0·스카우팅의 pace 8은 그대로이며 판 사이의 차이를 기기 하나만의 효과로 보지 않는다.
- 매번 같은 원본 저장을 로컬 저장소에 되넣고 실제 `Game.load()`로 열었다. 시드 `118000+저장일`로 같은 조작의 RNG를 고정. 탭·창·지도·다음 날은 실제 탭/클릭(검색은 한 글자 `a` 입력). 지도는 D160 전체 지도에서 뿔나팔 고지 좌표를 눌러 선택·확대·선택 상자를 확인. 지도 텍스트와 상점 자산 로딩은 측정 전에 한 번 따뜻하게 열었다. 각 조합의 첫 동작은 여전히 JIT/그리기 캐시 차이가 있을 수 있다.
- 다음 날 3귀환: 원래 저장에 3건이 동시에 돌아오고 정산이 아닌 날. 기본 시드24 D103(524/547/559), 스카우팅 시드2 D108(540/583/584). 임무나 날짜를 조작하지 않았다. 보통 다음 날은 Q112 D300→301(0귀환), 정산은 Q112 D294→295(0귀환). 지도/용병단/상세는 Q117 D160, 상점/일지/검색은 Q112 D300(일지 200줄). 기본 D300 창고 216개, 스카우팅 136개.
- 전투는 Q112의 실제 보고를 해당 저장의 보고 창에 넣고 기호 보기 ×1로 재생했다. 기본 D100 `긴 겨울의 끝` 29명(판정 20.0초, 해시 2522934035), 스카우팅 D300 `흑요석 갱도 피난민 호송 (교단 추격)` 29명(판정 15.4초, 해시 2874302225). 재생 창에 기호 캔버스가 보인 뒤 10초를 쟀다. FPS가 떨어진 표본에서도 ×1 설정·편성·판정 속도를 수정하지 않았다.
- 클릭/입력 중앙·최대는 캡처 이벤트부터 **두 번째 animation frame 콜백**까지다(렌더 반응의 근사, 화면 픽셀 표시 완료나 전투 종료 시간이 아님). 전투는 관찰 시작부터 10초 이후 첫 콜백까지; 프레임 간격을 따로 적었다. `PerformanceObserver`의 50ms 초과 Long Task 중 해당 창과 겹치는 것, CDP `LayoutDuration`·`RecalcStyleDuration`의 전후 차이, 문서 요소 수(전/후) 측정. 레이아웃/스타일은 CPU 표본과 중복될 수 있어 합산해 벽시계로 보지 않는다.
- CDP Profiler 100µs 요청 간격, 실제 `timeDeltas` 사용. 게임 JS 스택이 있는 샘플만 분모로 하여, 함수 **자기 시간**은 다섯 번 합산을 5로 나눈 1회당 평균(ms)이다. 분모에서 idle/program/GC/외부 스택을 뺐다. 파일의 줄은 콜 프레임의 함수 정의 첫 줄; 네이티브는 그 호출자를 적었다. 경로 표는 각 실행의 상위 30 경로를 모아 상위 3개를 표시한다(자식 포함 시간 아님). 타이밍/CPU 비용은 이 시험 환경에 한정한다.

## 재현

```sh
sh tools/playtest/build.sh /tmp/q118-build
python3 -m http.server 18128 --directory /tmp/q118-build
# 별도 터미널, Node/Playwright Chromium 설치:
node Q118-perf-profile.cjs http://127.0.0.1:18128 /path/fixtures /tmp/q118-out both both 5
```

스크립트의 `files`에 적힌 Q112/Q117 저장과 보고를 사용한다. 기본/스카우팅 3귀환 저장은 해당 기준 봇의 `run(24,200,'all',{resolve:'battle',onDay})` 및 `run(2,200,…)`에서 D88 이후 비정산(`day%7!==0`)이고 다음 날 귀환 ≥3인 첫 상태를 행동 전 `JSON.stringify(g.state)`로 저장한다. 스카우팅은 `SIM_UNIT_KNOBS`, `SIM_PACE_KNOBS`, `SIM_SCOUT_KNOBS` 각각 `{"on":true}`. 다른 값은 기본. 특정 동작만 다시 실행할 때 `Q118_ONLY=next3,battle`, 지정 브라우저는 `CHROMIUM_EXECUTABLE`.

원본 `.cpuprofile` 200개, 총 15,511,550바이트(14.79 MiB), 재현 명령의 출력 폴더 `profiles/` 아래 `<판>-<폭>-<동작>-<회차>.cpuprofile`. 커밋하지 않았다. 같은 출력 폴더의 판별 JSON에 비용, 원본 파일명·바이트와 포착된 함수/경로가 들어 있다.

## 동작별 반응·레이아웃

### 기본 390 (각 5회)

| 동작 | 벽시계 중앙 / 최대 ms | Long Task 중앙 / 최대 (5회 합) | 레이아웃 / 스타일 중앙 ms | 문서 요소 앞으로→뒤 | 게임 귀속 CPU 평균 ms |
|---|---:|---:|---:|---:|---:|
| 다음 날: 3귀환 | 911.1 / 1,837.7 | 3 / 3 (15) | 28.96 / 28.29 | 760→745 | 1,119.08 |
| 다음 날: 0귀환 | 275.3 / 324.8 | 1 / 1 (5) | 34.28 / 31.8 | 923→923 | 254.52 |
| 정산일: 0귀환 | 247.3 / 324.7 | 1 / 1 (5) | 32.94 / 29.82 | 930→930 | 242.86 |
| 지도 영지 탭 | 41.2 / 75.8 | 0 / 0 (0) | 10.34 / 1.73 | 466→463 | 30.93 |
| 상점 탭 D300 | 568.1 / 730.9 | 1 / 1 (5) | 51.36 / 155.43 | 626→2,661 | 558.63 |
| 일지 탭 | 89 / 106.1 | 1 / 1 (5) | 23.43 / 15.82 | 626→736 | 78 |
| 일지 검색 a | 17.7 / 22.7 | 0 / 0 (0) | 1.64 / 5.27 | 736→736 | 5.9 |
| 용병단 탭 | 127.9 / 133.3 | 1 / 1 (5) | 19.23 / 22.37 | 668→810 | 107.64 |
| 단원 상세 | 36.5 / 92.1 | 0 / 1 (1) | 5.98 / 5.96 | 737→737 | 38.33 |
| 기호 전투 10초 | 10,045.8 / 10,052.1 | 136 / 145 (682) | 30.3 / 26.08 | 765→767 | 4,564.26 |

### 스카우팅 390 (각 5회)

| 동작 | 벽시계 중앙 / 최대 ms | Long Task 중앙 / 최대 (5회 합) | 레이아웃 / 스타일 중앙 ms | 문서 요소 앞으로→뒤 | 게임 귀속 CPU 평균 ms |
|---|---:|---:|---:|---:|---:|
| 다음 날: 3귀환 | 1,141.5 / 1,973.7 | 3 / 3 (14) | 29.57 / 29.6 | 797→780 | 1,307.76 |
| 다음 날: 0귀환 | 206.1 / 238 | 1 / 1 (5) | 23.32 / 21.34 | 840→840 | 191.51 |
| 정산일: 0귀환 | 235.4 / 307.7 | 1 / 1 (5) | 25.3 / 21.44 | 670→670 | 224.5 |
| 지도 영지 탭 | 44.9 / 71.8 | 0 / 1 (1) | 10.32 / 2.81 | 299→293 | 37.63 |
| 상점 탭 D300 | 444.9 / 523.1 | 1 / 1 (5) | 42.06 / 97.84 | 331→1,569 | 396.76 |
| 일지 탭 | 74.3 / 78.8 | 1 / 1 (5) | 22.94 / 12.89 | 331→561 | 61.73 |
| 일지 검색 a | 22.3 / 23.5 | 0 / 0 (0) | 0.98 / 3.87 | 561→561 | 3.08 |
| 용병단 탭 | 113.9 / 196.1 | 1 / 1 (5) | 20.99 / 19.33 | 330→663 | 113.88 |
| 단원 상세 | 31.4 / 84 | 0 / 1 (1) | 3.87 / 6.99 | 764→764 | 33.94 |
| 기호 전투 10초 | 10,008.9 / 10,047.7 | 145 / 152 (735) | 23.58 / 22.51 | 838→840 | 4,643.2 |

### 기본 1280 (각 5회)

| 동작 | 벽시계 중앙 / 최대 ms | Long Task 중앙 / 최대 (5회 합) | 레이아웃 / 스타일 중앙 ms | 문서 요소 앞으로→뒤 | 게임 귀속 CPU 평균 ms |
|---|---:|---:|---:|---:|---:|
| 다음 날: 3귀환 | 238 / 412.7 | 1 / 2 (6) | 7.27 / 6.9 | 760→745 | 245.76 |
| 다음 날: 0귀환 | 42.9 / 72.4 | 0 / 1 (1) | 4.26 / 5.34 | 923→923 | 44.27 |
| 정산일: 0귀환 | 86 / 178.8 | 1 / 1 (5) | 8.56 / 7.11 | 930→930 | 87.56 |
| 지도 영지 탭 | 25.2 / 27.6 | 0 / 0 (0) | 0.43 / 0.58 | 466→463 | 8.08 |
| 상점 탭 D300 | 154.8 / 329.1 | 1 / 1 (5) | 15.13 / 46.03 | 626→2,661 | 178.63 |
| 일지 탭 | 31.5 / 32.7 | 0 / 0 (0) | 6.42 / 3.04 | 626→736 | 20.03 |
| 일지 검색 a | 24.5 / 28.6 | 0 / 0 (0) | 0.26 / 0.84 | 736→736 | 1.09 |
| 용병단 탭 | 31.6 / 35.2 | 0 / 0 (0) | 4.51 / 5.04 | 668→810 | 23.47 |
| 단원 상세 | 30.5 / 31.2 | 0 / 0 (0) | 1.06 / 1.13 | 737→737 | 7.31 |
| 기호 전투 10초 | 10,007.8 / 10,013.6 | 0 / 1 (1) | 11.76 / 8.21 | 765→767 | 2,349.52 |

### 스카우팅 1280 (각 5회)

| 동작 | 벽시계 중앙 / 최대 ms | Long Task 중앙 / 최대 (5회 합) | 레이아웃 / 스타일 중앙 ms | 문서 요소 앞으로→뒤 | 게임 귀속 CPU 평균 ms |
|---|---:|---:|---:|---:|---:|
| 다음 날: 3귀환 | 264.5 / 606.1 | 1 / 2 (6) | 5.08 / 6.32 | 797→780 | 317.77 |
| 다음 날: 0귀환 | 41.6 / 51.2 | 0 / 0 (0) | 4.69 / 4.33 | 840→840 | 38.1 |
| 정산일: 0귀환 | 50 / 60.2 | 0 / 1 (1) | 4.94 / 4.88 | 670→670 | 45.17 |
| 지도 영지 탭 | 26.5 / 28.4 | 0 / 0 (0) | 0.64 / 0.52 | 299→293 | 6.2 |
| 상점 탭 D300 | 65.5 / 89.3 | 1 / 1 (5) | 5.45 / 18.89 | 331→1,569 | 66.21 |
| 일지 탭 | 29.7 / 30.5 | 0 / 0 (0) | 4.96 / 2.66 | 331→561 | 13.02 |
| 일지 검색 a | 27.7 / 29.7 | 0 / 0 (0) | 0.33 / 0.7 | 561→561 | 0.88 |
| 용병단 탭 | 31.3 / 39.5 | 0 / 0 (0) | 4.31 / 3.75 | 330→663 | 21.99 |
| 단원 상세 | 29.9 / 30.8 | 0 / 0 (0) | 1 / 1.18 | 764→764 | 7.37 |
| 기호 전투 10초 | 10,009.3 / 10,014.2 | 0 / 0 (0) | 10 / 7.14 | 838→840 | 2,364.6 |

### 기호 전투 프레임 (5×10초, 첫 간격 제외)

| 화면 | 간격 수 | 간격 중앙/p90/최대 ms | 50ms 초과 간격 | Long Task 중앙(10초) |
|---|---:|---:|---:|---:|
| 기본 390 | 704 | 66.7 / 83.4 / 200 | 620 | 136 |
| 스카우팅 390 | 801 | 66.6 / 66.8 / 149.9 | 536 | 145 |
| 기본 1280 | 2,992 | 16.7 / 16.7 / 66.6 | 1 | 0 |
| 스카우팅 1280 | 2,992 | 16.7 / 16.7 / 33.4 | 0 | 0 |

프레임 간격은 브라우저 콜백, Long Task는 메인스레드 작업이어서 수가 같을 필요는 없다.

### 반복해서도 같은가

동작마다 원저장·동일 입력의 첫 두 회차를 대조했다. 1위 일치는 32/40; 짧은 동작은 샘플 적음·그리기/포커스 프레임·아틀라스 첫 변환에 민감하다. 특히 3귀환의 첫 시도는 눈에 띄게 더 길어, 한 번의 최댓값을 평상시 예상값으로 쓰지 않는다. 아래 순위표는 첫 두 회차가 아니라 **다섯 회 합산**이다.

| 판/폭 | 1위 일치(10개 동작) | 함수 상위3 중 2개 이상 공통 | 3귀환 첫 회/둘째 ms | 전투 첫 회/둘째 1위 성격 |
|---|---:|---:|---:|---|
| 기본 390 | 9/10 | 8/10 | 1,837.7 / 911.1 | 합성 / 합성 |
| 스카우팅 390 | 9/10 | 7/10 | 1,973.7 / 1,282.8 | 합성 / 합성 |
| 기본 1280 | 6/10 | 7/10 | 412.7 / 238 | 합성 / 합성 |
| 스카우팅 1280 | 8/10 | 7/10 | 606.1 / 309.8 | 합성 / 합성 |

## 함수별 고침 방향 (이번에는 수정하지 않음)

| 우선 | 문제와 조치 | 예상 효과의 범위 / 변하면 안 되는 것 |
|---|---|---|
| 1 | **기호 전투의 부대 테두리:** `js/battle_symbols.js:764–789`는 부대별로 전체 크기 링 캔버스를 지우고 그린 뒤 전체를 `drawImage`로 얹는다. 각 부대의 패딩 포함 경계로 합성 영역을 자르거나, 동일 테두리의 벡터 경로를 비교. 고정 전장 그림·격자도 크기/테마별 한 겹으로 캐시. `fitCanvas:684`의 CSS 폭은 실제 리사이즈 때만 갱신하는 안을 뒤에 검토. | 390의 10초 프로필에서 큰 네이티브 합성 구간이 직접 후보. 지원군, 겹친 테두리, 축소/회전과 구름/피해 효과가 같은지 먼저 눈으로 대조. `Battle.step`, 시뮬레이션 틱·배속·전투 결과/난수는 건드리지 않는다. |
| 2 | **귀환 3건 클릭:** `Game.nextDay:1470 → resolveMission:747 → battleResolve:519 → Battle.run:2567 → step:2166`의 전투 판정이 동기. 판정·재생 준비·화면 합성 비용을 떼어 본 뒤, 판정은 같은 frozen spec/시드·완전한 동일 순서로 유지하고 필요하면 계산 상태를 고정한 채 프레임 사이에 나눠 진행. 결과 보고서/재생 도우미의 이미 구한 결과를 정확한 spec+버전 키로 재사용할 수 있는지 확인. | 클릭 직후 긴 작업을 잘게 나눌 여지가 크지만 총 계산 절감은 별도 측정. 귀환 순서, RNG 호출 순서·해시, 정산/세계 처리·저장 원자성, 연속입력 잠금이 먼저. 귀환마다 독립 병렬 실행하거나 저장 순서를 바꾸지 않는다. |
| 3 | **D300 상점:** `T.shop:1767`의 전체 창고/아이콘과 `render:2549`의 전량 재구축. 가격·상태만 바뀐 행을 갱신하고, 긴 창고는 첫 화면 이후의 목록을 점진 렌더(또는 접근 가능한 페이지). `atlasIcon:130` 공통 CSS/크기별 아틀라스 재사용으로 실제 노드와 스타일 작업을 줄인다. | 읽고 누를 수 있는 첫 화면, 스타일·레이아웃 모두 개선 후보. 정렬·판매/구입 단추의 대상, 키보드 초점, 스크롤 복원 유지. 난수·보상·가격 그대로. |
| 4 | **지도:** `map.js:608 → draw:458 → spreadLabels:378`에서 이름 폭·배치. 글꼴/글자/확대율별 정적인 측정값 캐시, 선택·깃발만 바뀔 때 다시 그리기. | 측정된 따뜻한 지도 클릭은 대형 지연의 최우선은 아님. 첫 지도 열기, 글꼴 로드, 표시 겹침, 클릭 지점의 판정은 별도로 검증. 결과/난수 그대로. |
| 5 | **일지:** `T.log:1889`의 200줄 전체 노드/아이콘 재생성에 비해 한 글자 `apply:1898`는 작다. 최신 몇 줄만 바꾸고 200번째를 내려보내며, 기존 검색 문자열/분류를 보존. | 검색보다 탭 진입 비용이 타깃. ‘없음’ 문구, 새날 이벤트와 글자/종류 필터, 접근성 유지. 저장/난수 그대로. |
| 6 | **용병단/상세:** `memberRow:12`·`ownCompanyPanel:32`의 반복 아이콘/행, `openMerc:841 → openModal:2570`, 첫 상세의 `smallAtlasUrl:103` 크기별 캔버스 변환. 대표 아이콘을 안전한 한가한 프레임에 먼저 준비하고 행 변경만 갱신. | 첫 상세의 큰 튐을 줄일 후보. 상세의 초상과 장비 상태·클릭 대상, 모달 키보드/초점 유지. 계산·난수 그대로. |
| 7 | **귀환 없는 날·정산 날:** `nextDay → emit → render`의 상단+용병단 전체 다시 그림과 저장을 분리해서 보라. 알림이나 실제 상태가 바뀐 구역만 갱신하고 기존 `Game.save` 시점은 그대로. | 우선 그림을 줄인다. 상단 막대 높이·보고 대기, 정산 숫자, 뒤로 가기/재로드, 저장·게임 판정·월드 난수는 그대로. |

검수 조건은 같은 4개 엣지 프로필과 전투 결과/편성 해시 대조, 팀 README의 현행 봇 md5 관문 전부 동일, 같은 저장의 다음 날·정산 후 상태 일치. 현재는 게임 파일에 손대지 않았으므로 최적화 후의 ms·게이트 결과를 주장하지 않는다.


## 부록: 구성별 함수 상위 10과 호출 경로 상위 3

표본이 부족해 게임 스택 함수가 10개 미만이면 잡힌 것만 표시했다. ‘…’는 긴 호출 경로의 중간 생략. 각 값은 위와 같은 1회당 평균 자기 시간이며, 경로는 각 회의 상위 30 안에서 집계한다.

### 기본 390

#### 다음 날: 3귀환

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `step @ js/battle.js:2166` | 279.41 | 24.97% |
| 2 | `run @ js/battle.js:2567` | 165.88 | 14.82% |
| 3 | `drawImage [native] ← (anonymous) @ js/battle_symbols.js:783` | 113.75 | 10.16% |
| 4 | `steer @ js/battle.js:839` | 42.69 | 3.81% |
| 5 | `drawImage [native] ← emblemCanvas @ js/battle_symbols.js:114` | 39.47 | 3.53% |
| 6 | `render @ js/ui.js:2549` | 35.3 | 3.15% |
| 7 | `atlasIcon @ js/ui.js:130` | 18.8 | 1.68% |
| 8 | `passiveTick @ js/battle.js:1156` | 17.68 | 1.58% |
| 9 | `setTransform [native] ← draw @ js/battle_symbols.js:696` | 17.05 | 1.52% |
| 10 | `getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` | 13.66 | 1.22% |

호출 경로 상위 3개:
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → … → wrapped @ js/ui.js:1285 → resolveMission @ js/contract.js:747 → battleResolve @ js/muster.js:519 → run @ js/battle.js:2567 → step @ js/battle.js:2166` · 279.41 ms/24.97%
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → … → (anonymous) @ js/game.js:1480 → wrapped @ js/ui.js:1285 → resolveMission @ js/contract.js:747 → battleResolve @ js/muster.js:519 → run @ js/battle.js:2567` · 165.88 ms/14.82%
- `loop @ js/battle.js:4508 → draw @ js/battle_symbols.js:696 → (anonymous) @ js/battle_symbols.js:783 → drawImage [native] ← (anonymous) @ js/battle_symbols.js:783` · 113.75 ms/10.16%

#### 다음 날: 0귀환

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `render @ js/ui.js:2549` | 51.83 | 20.36% |
| 2 | `atlasIcon @ js/ui.js:130` | 26.08 | 10.25% |
| 3 | `getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` | 8.18 | 3.21% |
| 4 | `sideOf @ js/stats.js:480` | 7.79 | 3.06% |
| 5 | `setItem [native] ← save @ js/game.js:130` | 7.3 | 2.87% |
| 6 | `muster @ js/muster.js:65` | 5.57 | 2.19% |
| 7 | `save @ js/game.js:130` | 5.12 | 2.01% |
| 8 | `el @ js/ui.js:20` | 5 | 1.96% |
| 9 | `drawImage [native] ← mini @ js/ui.js:297` | 4.39 | 1.73% |
| 10 | `getContext [native] ← mini @ js/ui.js:297` | 3.68 | 1.45% |

호출 경로 상위 3개:
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → nextDay @ js/game.js:1470 → emit @ js/game.js:58 → (anonymous) @ js/game.js:58 → render @ js/ui.js:2549` · 51.83 ms/20.36%
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → … → ownCompanyPanel @ js/ui-tabs.js:32 → (anonymous) @ js/ui-tabs.js:61 → memberRow @ js/ui-tabs.js:12 → uiIcon @ js/ui.js:166 → atlasIcon @ js/ui.js:130` · 11.92 ms/4.68%
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → … → T.companies @ js/ui-tabs.js:230 → (anonymous) @ js/ui-tabs.js:258 → memberRow @ js/ui-tabs.js:12 → uiIcon @ js/ui.js:166 → atlasIcon @ js/ui.js:130` · 8.41 ms/3.3%

#### 정산일: 0귀환

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `render @ js/ui.js:2549` | 54.48 | 22.43% |
| 2 | `atlasIcon @ js/ui.js:130` | 23.04 | 9.49% |
| 3 | `setItem [native] ← save @ js/game.js:130` | 9.89 | 4.07% |
| 4 | `drawImage [native] ← clone @ js/sprites.js:444` | 9.13 | 3.76% |
| 5 | `getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` | 8.63 | 3.55% |
| 6 | `el @ js/ui.js:20` | 6.58 | 2.71% |
| 7 | `save @ js/game.js:130` | 6.11 | 2.52% |
| 8 | `getContext [native] ← clone @ js/sprites.js:444` | 6 | 2.47% |
| 9 | `muster @ js/muster.js:65` | 4.24 | 1.75% |
| 10 | `sideOf @ js/stats.js:480` | 4.19 | 1.73% |

호출 경로 상위 3개:
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → nextDay @ js/game.js:1470 → emit @ js/game.js:58 → (anonymous) @ js/game.js:58 → render @ js/ui.js:2549` · 54.48 ms/22.43%
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → … → ownCompanyPanel @ js/ui-tabs.js:32 → (anonymous) @ js/ui-tabs.js:61 → memberRow @ js/ui-tabs.js:12 → uiIcon @ js/ui.js:166 → atlasIcon @ js/ui.js:130` · 10.55 ms/4.34%
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → nextDay @ js/game.js:1470 → save @ js/game.js:130 → setItem [native] ← save @ js/game.js:130` · 9.89 ms/4.07%

#### 지도 영지 탭

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `draw @ js/map.js:458` | 5.05 | 16.32% |
| 2 | `measureText [native] ← (anonymous) @ js/map.js:381` | 2.55 | 8.25% |
| 3 | `atlasIcon @ js/ui.js:130` | 1.97 | 6.38% |
| 4 | `isCapital @ js/faction.js:266` | 1.15 | 3.73% |
| 5 | `drawImage [native] ← (anonymous) @ js/map.js:490` | 1.04 | 3.36% |
| 6 | `measureText [native] ← (anonymous) @ js/map.js:523` | 0.72 | 2.33% |
| 7 | `(anonymous) @ js/map.js:476` | 0.71 | 2.3% |
| 8 | `requestAnimationFrame [native] ← loop @ js/scene.js:97` | 0.71 | 2.29% |
| 9 | `drawImage [native] ← drawPerson @ js/scene.js:205` | 0.71 | 2.28% |
| 10 | `el @ js/ui.js:20` | 0.69 | 2.24% |

호출 경로 상위 3개:
- `(anonymous) @ js/map.js:608 → draw @ js/map.js:458` · 3.68 ms/11.89%
- `(anonymous) @ js/map.js:608 → draw @ js/map.js:458 → spreadLabels @ js/map.js:378 → (anonymous) @ js/map.js:380 → (anonymous) @ js/map.js:381 → measureText [native] ← (anonymous) @ js/map.js:381` · 1.67 ms/5.39%
- `loop @ js/map.js:625 → draw @ js/map.js:458` · 1.35 ms/4.35%

#### 상점 탭 D300

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `atlasIcon @ js/ui.js:130` | 264.68 | 47.38% |
| 2 | `render @ js/ui.js:2549` | 207.08 | 37.07% |
| 3 | `el @ js/ui.js:20` | 11.41 | 2.04% |
| 4 | `append [native] ← (anonymous) @ js/ui.js:28` | 10.95 | 1.96% |
| 5 | `getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` | 7.61 | 1.36% |
| 6 | `itemRow @ js/ui-tabs.js:1755` | 4.58 | 0.82% |
| 7 | `atlasUrlReady @ js/ui.js:61` | 4.56 | 0.82% |
| 8 | `createElement [native] ← el @ js/ui.js:20` | 3.15 | 0.56% |
| 9 | `goldNum @ js/game.js:36` | 2.75 | 0.49% |
| 10 | `(anonymous) @ js/ui-tabs.js:1782` | 2.62 | 0.47% |

호출 경로 상위 3개:
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → render @ js/ui.js:2549` · 207.08 ms/37.07%
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → … → (anonymous) @ js/ui-tabs.js:1782 → itemRow @ js/ui-tabs.js:1755 → icon @ js/ui.js:173 → uiIcon @ js/ui.js:166 → atlasIcon @ js/ui.js:130` · 117.52 ms/21.04%
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → … → T.shop @ js/ui-tabs.js:1767 → (anonymous) @ js/ui-tabs.js:1782 → itemRow @ js/ui-tabs.js:1755 → itemIcon @ js/ui.js:179 → atlasIcon @ js/ui.js:130` · 88.34 ms/15.81%

#### 일지 탭

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `render @ js/ui.js:2549` | 33.97 | 43.55% |
| 2 | `atlasIcon @ js/ui.js:130` | 14.93 | 19.15% |
| 3 | `getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` | 8.14 | 10.44% |
| 4 | `el @ js/ui.js:20` | 3.32 | 4.26% |
| 5 | `T.log @ js/ui-tabs.js:1889` | 1.57 | 2.01% |
| 6 | `replaceChildren [native] ← render @ js/ui.js:2549` | 1.51 | 1.94% |
| 7 | `append [native] ← (anonymous) @ js/ui.js:28` | 1.19 | 1.53% |
| 8 | `append [native] ← el @ js/ui.js:20` | 1.14 | 1.46% |
| 9 | `replaceChildren [native] ← renderTop @ js/ui.js:2273` | 1.04 | 1.33% |
| 10 | `requestAnimationFrame [native] ← loop @ js/scene.js:97` | 0.97 | 1.25% |

호출 경로 상위 3개:
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → render @ js/ui.js:2549` · 33.97 ms/43.55%
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → render @ js/ui.js:2549 → renderTop @ js/ui.js:2273 → syncTopbarOffset @ js/ui.js:2241 → getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` · 8.14 ms/10.44%
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → render @ js/ui.js:2549 → T.log @ js/ui-tabs.js:1889 → renderRichText @ js/ui.js:157 → uiIcon @ js/ui.js:166 → atlasIcon @ js/ui.js:130` · 7.22 ms/9.25%

#### 일지 검색 a

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `(anonymous) @ js/ui-tabs.js:1901` | 2.14 | 36.31% |
| 2 | `drawImage [native] ← drawPerson @ js/scene.js:205` | 0.52 | 8.81% |
| 3 | `requestAnimationFrame [native] ← loop @ js/scene.js:97` | 0.38 | 6.37% |
| 4 | `small @ js/art.js:131` | 0.3 | 5.12% |
| 5 | `document.addEventListener.capture @ js/ui.js:3139` | 0.3 | 5.05% |
| 6 | `drawPerson @ js/scene.js:205` | 0.29 | 4.88% |
| 7 | `cap @ js/scene.js:291` | 0.27 | 4.54% |
| 8 | `drawImage [native] ← draw @ js/scene.js:345` | 0.25 | 4.2% |
| 9 | `standee @ js/sprites.js:350` | 0.24 | 4.03% |
| 10 | `apply @ js/ui-tabs.js:1898` | 0.19 | 3.22% |

호출 경로 상위 3개:
- `oninput @ js/ui-tabs.js:1912 → apply @ js/ui-tabs.js:1898 → (anonymous) @ js/ui-tabs.js:1901` · 2.14 ms/36.31%
- `loop @ js/scene.js:97 → draw @ js/scene.js:345 → (anonymous) @ js/scene.js:363 → drawPerson @ js/scene.js:205 → drawImage [native] ← drawPerson @ js/scene.js:205` · 0.44 ms/7.53%
- `loop @ js/scene.js:97 → requestAnimationFrame [native] ← loop @ js/scene.js:97` · 0.38 ms/6.37%

#### 용병단 탭

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `render @ js/ui.js:2549` | 37.04 | 34.41% |
| 2 | `atlasIcon @ js/ui.js:130` | 18.84 | 17.51% |
| 3 | `drawImage [native] ← mini @ js/ui.js:297` | 6.22 | 5.78% |
| 4 | `getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` | 5.92 | 5.5% |
| 5 | `getContext [native] ← mini @ js/ui.js:297` | 3.64 | 3.38% |
| 6 | `el @ js/ui.js:20` | 2.68 | 2.49% |
| 7 | `append [native] ← (anonymous) @ js/ui.js:28` | 2.56 | 2.38% |
| 8 | `drawImage [native] ← clone @ js/sprites.js:444` | 2.01 | 1.87% |
| 9 | `replaceChildren [native] ← render @ js/ui.js:2549` | 1.69 | 1.57% |
| 10 | `getContext [native] ← clone @ js/sprites.js:444` | 1.42 | 1.32% |

호출 경로 상위 3개:
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → render @ js/ui.js:2549` · 37.04 ms/34.41%
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → … → ownCompanyPanel @ js/ui-tabs.js:32 → (anonymous) @ js/ui-tabs.js:61 → memberRow @ js/ui-tabs.js:12 → uiIcon @ js/ui.js:166 → atlasIcon @ js/ui.js:130` · 10.66 ms/9.9%
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → render @ js/ui.js:2549 → renderTop @ js/ui.js:2273 → syncTopbarOffset @ js/ui.js:2241 → getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` · 5.92 ms/5.5%

#### 단원 상세

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `openModal @ js/ui.js:2570` | 11.68 | 30.47% |
| 2 | `toDataURL [native] ← smallAtlasUrl @ js/ui.js:103` | 7.2 | 18.77% |
| 3 | `atlasIcon @ js/ui.js:130` | 2.7 | 7.04% |
| 4 | `mercCard @ js/ui.js:650` | 1.2 | 3.13% |
| 5 | `requestAnimationFrame [native] ← loop @ js/scene.js:97` | 1.17 | 3.05% |
| 6 | `img @ js/art.js:74` | 0.83 | 2.17% |
| 7 | `el @ js/ui.js:20` | 0.79 | 2.07% |
| 8 | `focus [native] ← focusModal @ js/ui.js:2611` | 0.79 | 2.07% |
| 9 | `isControl @ js/ui.js:2794` | 0.67 | 1.76% |
| 10 | `append [native] ← (anonymous) @ js/ui.js:28` | 0.65 | 1.7% |

호출 경로 상위 3개:
- `onclick @ js/ui-tabs.js:15 → openMerc @ js/ui.js:841 → openModal @ js/ui.js:2570` · 11.68 ms/30.47%
- `onclick @ js/ui-tabs.js:15 → openMerc @ js/ui.js:841 → … → (anonymous) @ js/ui.js:659 → traitIcon @ js/ui.js:193 → atlasIcon @ js/ui.js:130 → smallAtlasUrl @ js/ui.js:103 → toDataURL [native] ← smallAtlasUrl @ js/ui.js:103` · 7.2 ms/18.77%
- `onclick @ js/ui-tabs.js:15 → openMerc @ js/ui.js:841 → mercCard @ js/ui.js:650 → equipRow @ js/ui.js:569 → (anonymous) @ js/ui.js:570 → itemIcon @ js/ui.js:179 → atlasIcon @ js/ui.js:130` · 1.4 ms/3.65%

#### 기호 전투 10초

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `drawImage [native] ← (anonymous) @ js/battle_symbols.js:783` | 2,322.28 | 50.88% |
| 2 | `drawImage [native] ← draw @ js/battle_symbols.js:696` | 268.48 | 5.88% |
| 3 | `step @ js/battle.js:2166` | 183.06 | 4.01% |
| 4 | `draw @ js/battle_symbols.js:696` | 156.02 | 3.42% |
| 5 | `loop @ js/battle.js:4508` | 153.16 | 3.36% |
| 6 | `(anonymous) @ js/battle_symbols.js:845` | 103.69 | 2.27% |
| 7 | `(anonymous) @ js/battle_symbols.js:925` | 54.09 | 1.19% |
| 8 | `measureText [native] ← (anonymous) @ js/battle_symbols.js:1125` | 52.58 | 1.15% |
| 9 | `drawImage [native] ← drawBodyEmblem @ js/battle_symbols.js:134` | 48.42 | 1.06% |
| 10 | `rgba @ js/battle_symbols.js:53` | 48.34 | 1.06% |

호출 경로 상위 3개:
- `loop @ js/battle.js:4508 → draw @ js/battle_symbols.js:696 → (anonymous) @ js/battle_symbols.js:783 → drawImage [native] ← (anonymous) @ js/battle_symbols.js:783` · 2,322.28 ms/50.88%
- `loop @ js/battle.js:4508 → draw @ js/battle_symbols.js:696 → drawImage [native] ← draw @ js/battle_symbols.js:696` · 268.48 ms/5.88%
- `loop @ js/battle.js:4508 → step @ js/battle.js:2166` · 182.75 ms/4%

### 스카우팅 390

#### 다음 날: 3귀환

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `step @ js/battle.js:2166` | 350.37 | 26.79% |
| 2 | `run @ js/battle.js:2567` | 194.97 | 14.91% |
| 3 | `drawImage [native] ← (anonymous) @ js/battle_symbols.js:783` | 109.59 | 8.38% |
| 4 | `steer @ js/battle.js:839` | 74.44 | 5.69% |
| 5 | `drawImage [native] ← emblemCanvas @ js/battle_symbols.js:114` | 38.9 | 2.97% |
| 6 | `render @ js/ui.js:2549` | 34.81 | 2.66% |
| 7 | `atlasIcon @ js/ui.js:130` | 14.94 | 1.14% |
| 8 | `passiveTick @ js/battle.js:1156` | 14.87 | 1.14% |
| 9 | `setItem [native] ← save @ js/game.js:130` | 14.4 | 1.1% |
| 10 | `slotPos @ js/battle.js:816` | 14.31 | 1.09% |

호출 경로 상위 3개:
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → … → wrapped @ js/ui.js:1285 → resolveMission @ js/contract.js:747 → battleResolve @ js/muster.js:519 → run @ js/battle.js:2567 → step @ js/battle.js:2166` · 350.22 ms/26.78%
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → … → (anonymous) @ js/game.js:1480 → wrapped @ js/ui.js:1285 → resolveMission @ js/contract.js:747 → battleResolve @ js/muster.js:519 → run @ js/battle.js:2567` · 194.97 ms/14.91%
- `loop @ js/battle.js:4508 → draw @ js/battle_symbols.js:696 → (anonymous) @ js/battle_symbols.js:783 → drawImage [native] ← (anonymous) @ js/battle_symbols.js:783` · 109.59 ms/8.38%

#### 다음 날: 0귀환

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `render @ js/ui.js:2549` | 35.78 | 18.68% |
| 2 | `atlasIcon @ js/ui.js:130` | 14.12 | 7.37% |
| 3 | `getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` | 6.82 | 3.56% |
| 4 | `save @ js/game.js:130` | 5.72 | 2.99% |
| 5 | `setItem [native] ← save @ js/game.js:130` | 5.27 | 2.75% |
| 6 | `muster @ js/muster.js:65` | 4.27 | 2.23% |
| 7 | `sideOf @ js/stats.js:480` | 3.79 | 1.98% |
| 8 | `drawImage [native] ← mini @ js/ui.js:297` | 3.77 | 1.97% |
| 9 | `(anonymous) @ js/classes.js:1191` | 3.21 | 1.68% |
| 10 | `getContext [native] ← mini @ js/ui.js:297` | 3.15 | 1.65% |

호출 경로 상위 3개:
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → nextDay @ js/game.js:1470 → emit @ js/game.js:58 → (anonymous) @ js/game.js:58 → render @ js/ui.js:2549` · 35.78 ms/18.68%
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → … → (anonymous) @ js/game.js:58 → render @ js/ui.js:2549 → renderTop @ js/ui.js:2273 → syncTopbarOffset @ js/ui.js:2241 → getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` · 6.82 ms/3.56%
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → … → ownCompanyPanel @ js/ui-tabs.js:32 → (anonymous) @ js/ui-tabs.js:61 → memberRow @ js/ui-tabs.js:12 → uiIcon @ js/ui.js:166 → atlasIcon @ js/ui.js:130` · 6.79 ms/3.54%

#### 정산일: 0귀환

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `render @ js/ui.js:2549` | 36.68 | 16.34% |
| 2 | `atlasIcon @ js/ui.js:130` | 13.87 | 6.18% |
| 3 | `save @ js/game.js:130` | 10.03 | 4.47% |
| 4 | `getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` | 8.1 | 3.61% |
| 5 | `setItem [native] ← save @ js/game.js:130` | 7.38 | 3.29% |
| 6 | `focus [native] ← focusModal @ js/ui.js:2611` | 6.31 | 2.81% |
| 7 | `drawImage [native] ← mini @ js/ui.js:297` | 4.71 | 2.1% |
| 8 | `muster @ js/muster.js:65` | 4.58 | 2.04% |
| 9 | `getContext [native] ← mini @ js/ui.js:297` | 4.49 | 2% |
| 10 | `el @ js/ui.js:20` | 4.22 | 1.88% |

호출 경로 상위 3개:
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → nextDay @ js/game.js:1470 → emit @ js/game.js:58 → (anonymous) @ js/game.js:58 → render @ js/ui.js:2549` · 36.68 ms/16.34%
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → … → (anonymous) @ js/game.js:58 → render @ js/ui.js:2549 → renderTop @ js/ui.js:2273 → syncTopbarOffset @ js/ui.js:2241 → getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` · 8.1 ms/3.61%
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → … → ownCompanyPanel @ js/ui-tabs.js:32 → (anonymous) @ js/ui-tabs.js:61 → memberRow @ js/ui-tabs.js:12 → uiIcon @ js/ui.js:166 → atlasIcon @ js/ui.js:130` · 6.81 ms/3.04%

#### 지도 영지 탭

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `draw @ js/map.js:458` | 5.51 | 14.65% |
| 2 | `measureText [native] ← (anonymous) @ js/map.js:381` | 2.47 | 6.57% |
| 3 | `isCapital @ js/faction.js:266` | 2.08 | 5.53% |
| 4 | `atlasIcon @ js/ui.js:130` | 2.06 | 5.46% |
| 5 | `fillText [native] ← (anonymous) @ js/map.js:529` | 1.18 | 3.15% |
| 6 | `drawImage [native] ← (anonymous) @ js/map.js:490` | 1.12 | 2.97% |
| 7 | `outlineOf @ js/map.js:262` | 1.05 | 2.78% |
| 8 | `el @ js/ui.js:20` | 1.01 | 2.69% |
| 9 | `labelLines @ js/map.js:350` | 1.01 | 2.69% |
| 10 | `drawImage [native] ← drawPerson @ js/scene.js:205` | 0.92 | 2.44% |

호출 경로 상위 3개:
- `(anonymous) @ js/map.js:608 → draw @ js/map.js:458` · 4.5 ms/11.97%
- `(anonymous) @ js/map.js:608 → draw @ js/map.js:458 → spreadLabels @ js/map.js:378 → (anonymous) @ js/map.js:380 → (anonymous) @ js/map.js:381 → measureText [native] ← (anonymous) @ js/map.js:381` · 1.76 ms/4.68%
- `loop @ js/map.js:625 → draw @ js/map.js:458 → (anonymous) @ js/map.js:476 → isCapital @ js/faction.js:266` · 1.58 ms/4.19%

#### 상점 탭 D300

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `atlasIcon @ js/ui.js:130` | 184.06 | 46.39% |
| 2 | `render @ js/ui.js:2549` | 135.21 | 34.08% |
| 3 | `el @ js/ui.js:20` | 15.06 | 3.79% |
| 4 | `append [native] ← (anonymous) @ js/ui.js:28` | 9.66 | 2.44% |
| 5 | `getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` | 8.02 | 2.02% |
| 6 | `itemRow @ js/ui-tabs.js:1755` | 4.12 | 1.04% |
| 7 | `smallAtlasUrl @ js/ui.js:103` | 3.05 | 0.77% |
| 8 | `createElement [native] ← el @ js/ui.js:20` | 2.54 | 0.64% |
| 9 | `sellPrice @ js/game.js:1348` | 2.1 | 0.53% |
| 10 | `atlasUrlReady @ js/ui.js:61` | 1.9 | 0.48% |

호출 경로 상위 3개:
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → render @ js/ui.js:2549` · 135.21 ms/34.08%
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → … → (anonymous) @ js/ui-tabs.js:1782 → itemRow @ js/ui-tabs.js:1755 → icon @ js/ui.js:173 → uiIcon @ js/ui.js:166 → atlasIcon @ js/ui.js:130` · 86.12 ms/21.71%
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → … → T.shop @ js/ui-tabs.js:1767 → (anonymous) @ js/ui-tabs.js:1782 → itemRow @ js/ui-tabs.js:1755 → itemIcon @ js/ui.js:179 → atlasIcon @ js/ui.js:130` · 74.85 ms/18.86%

#### 일지 탭

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `render @ js/ui.js:2549` | 30.38 | 49.22% |
| 2 | `atlasIcon @ js/ui.js:130` | 10.42 | 16.89% |
| 3 | `getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` | 5.8 | 9.39% |
| 4 | `el @ js/ui.js:20` | 2.59 | 4.19% |
| 5 | `replaceChildren [native] ← render @ js/ui.js:2549` | 1.35 | 2.19% |
| 6 | `(anonymous) @ js/ui-tabs.js:1890` | 1.3 | 2.11% |
| 7 | `replaceChildren [native] ← renderTop @ js/ui.js:2273` | 0.96 | 1.55% |
| 8 | `append [native] ← el @ js/ui.js:20` | 0.68 | 1.1% |
| 9 | `T.log @ js/ui-tabs.js:1889` | 0.47 | 0.75% |
| 10 | `requestAnimationFrame [native] ← loop @ js/scene.js:97` | 0.42 | 0.68% |

호출 경로 상위 3개:
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → render @ js/ui.js:2549` · 30.38 ms/49.22%
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → render @ js/ui.js:2549 → renderTop @ js/ui.js:2273 → syncTopbarOffset @ js/ui.js:2241 → getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` · 5.8 ms/9.39%
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → … → T.log @ js/ui-tabs.js:1889 → (anonymous) @ js/ui-tabs.js:1890 → renderRichText @ js/ui.js:157 → uiIcon @ js/ui.js:166 → atlasIcon @ js/ui.js:130` · 5.28 ms/8.56%

#### 일지 검색 a

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `(anonymous) @ js/ui-tabs.js:1901` | 1.47 | 47.92% |
| 2 | `apply @ js/ui-tabs.js:1898` | 0.3 | 9.69% |
| 3 | `fillRect [native] ← drawPerson @ js/scene.js:205` | 0.21 | 6.83% |
| 4 | `drawPerson @ js/scene.js:205` | 0.2 | 6.37% |
| 5 | `save [native] ← drawPerson @ js/scene.js:205` | 0.16 | 5.27% |
| 6 | `measureText [native] ← (anonymous) @ js/scene.js:378` | 0.15 | 4.81% |
| 7 | `sheet @ js/art.js:113` | 0.15 | 4.75% |
| 8 | `drawImage [native] ← drawBoard @ js/scene.js:178` | 0.06 | 2.08% |
| 9 | `drawImage [native] ← drawPerson @ js/scene.js:205` | 0.06 | 2.02% |
| 10 | `(anonymous) @ js/ui.js:3124` | 0.06 | 1.95% |

호출 경로 상위 3개:
- `oninput @ js/ui-tabs.js:1912 → apply @ js/ui-tabs.js:1898 → (anonymous) @ js/ui-tabs.js:1901` · 1.47 ms/47.92%
- `oninput @ js/ui-tabs.js:1912 → apply @ js/ui-tabs.js:1898` · 0.3 ms/9.69%
- `loop @ js/scene.js:97 → draw @ js/scene.js:345 → (anonymous) @ js/scene.js:363 → drawPerson @ js/scene.js:205 → fillRect [native] ← drawPerson @ js/scene.js:205` · 0.21 ms/6.83%

#### 용병단 탭

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `render @ js/ui.js:2549` | 34.12 | 29.96% |
| 2 | `atlasIcon @ js/ui.js:130` | 15.13 | 13.29% |
| 3 | `drawImage [native] ← standee @ js/sprites.js:350` | 7.22 | 6.34% |
| 4 | `getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` | 5.83 | 5.12% |
| 5 | `drawImage [native] ← mini @ js/ui.js:297` | 5.64 | 4.95% |
| 6 | `getContext [native] ← mini @ js/ui.js:297` | 4.64 | 4.08% |
| 7 | `append [native] ← (anonymous) @ js/ui.js:28` | 2.6 | 2.28% |
| 8 | `el @ js/ui.js:20` | 2.48 | 2.18% |
| 9 | `raw @ js/stats.js:345` | 1.92 | 1.69% |
| 10 | `recolorKeys @ js/sprites.js:250` | 1.56 | 1.37% |

호출 경로 상위 3개:
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → render @ js/ui.js:2549` · 34.12 ms/29.96%
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → … → ownCompanyPanel @ js/ui-tabs.js:32 → (anonymous) @ js/ui-tabs.js:61 → memberRow @ js/ui-tabs.js:12 → uiIcon @ js/ui.js:166 → atlasIcon @ js/ui.js:130` · 7.95 ms/6.98%
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → render @ js/ui.js:2549 → renderTop @ js/ui.js:2273 → syncTopbarOffset @ js/ui.js:2241 → getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` · 5.83 ms/5.12%

#### 단원 상세

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `openModal @ js/ui.js:2570` | 11.6 | 34.19% |
| 2 | `toDataURL [native] ← smallAtlasUrl @ js/ui.js:103` | 6.12 | 18.03% |
| 3 | `atlasIcon @ js/ui.js:130` | 2.85 | 8.4% |
| 4 | `el @ js/ui.js:20` | 1.45 | 4.27% |
| 5 | `mercCard @ js/ui.js:650` | 0.96 | 2.84% |
| 6 | `drawImage [native] ← smallAtlasUrl @ js/ui.js:103` | 0.88 | 2.59% |
| 7 | `focus [native] ← focusModal @ js/ui.js:2611` | 0.82 | 2.42% |
| 8 | `drawImage [native] ← drawPerson @ js/scene.js:205` | 0.65 | 1.91% |
| 9 | `getClientRects [native] ← (anonymous) @ js/ui.js:2520` | 0.58 | 1.7% |
| 10 | `requestAnimationFrame [native] ← loop @ js/scene.js:97` | 0.53 | 1.55% |

호출 경로 상위 3개:
- `onclick @ js/ui-tabs.js:15 → openMerc @ js/ui.js:841 → openModal @ js/ui.js:2570` · 11.6 ms/34.19%
- `onclick @ js/ui-tabs.js:15 → openMerc @ js/ui.js:841 → … → (anonymous) @ js/ui.js:659 → traitIcon @ js/ui.js:193 → atlasIcon @ js/ui.js:130 → smallAtlasUrl @ js/ui.js:103 → toDataURL [native] ← smallAtlasUrl @ js/ui.js:103` · 6.12 ms/18.03%
- `onclick @ js/ui-tabs.js:15 → openMerc @ js/ui.js:841 → mercCard @ js/ui.js:650 → equipRow @ js/ui.js:569 → (anonymous) @ js/ui.js:570 → itemIcon @ js/ui.js:179 → atlasIcon @ js/ui.js:130` · 1.53 ms/4.51%

#### 기호 전투 10초

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `drawImage [native] ← (anonymous) @ js/battle_symbols.js:783` | 2,405.73 | 51.81% |
| 2 | `drawImage [native] ← draw @ js/battle_symbols.js:696` | 294.52 | 6.34% |
| 3 | `draw @ js/battle_symbols.js:696` | 163.15 | 3.51% |
| 4 | `step @ js/battle.js:2166` | 155.51 | 3.35% |
| 5 | `loop @ js/battle.js:4508` | 126.92 | 2.73% |
| 6 | `(anonymous) @ js/battle_symbols.js:845` | 76.68 | 1.65% |
| 7 | `(anonymous) @ js/battle_symbols.js:925` | 57.44 | 1.24% |
| 8 | `measureText [native] ← (anonymous) @ js/battle_symbols.js:1125` | 50.38 | 1.09% |
| 9 | `drawImage [native] ← drawBodyEmblem @ js/battle_symbols.js:134` | 46.95 | 1.01% |
| 10 | `strokeText [native] ← label @ js/battle_symbols.js:400` | 42.31 | 0.91% |

호출 경로 상위 3개:
- `loop @ js/battle.js:4508 → draw @ js/battle_symbols.js:696 → (anonymous) @ js/battle_symbols.js:783 → drawImage [native] ← (anonymous) @ js/battle_symbols.js:783` · 2,405.73 ms/51.81%
- `loop @ js/battle.js:4508 → draw @ js/battle_symbols.js:696 → drawImage [native] ← draw @ js/battle_symbols.js:696` · 294.52 ms/6.34%
- `loop @ js/battle.js:4508 → draw @ js/battle_symbols.js:696` · 163.15 ms/3.51%

### 기본 1280

#### 다음 날: 3귀환

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `step @ js/battle.js:2166` | 64.04 | 26.06% |
| 2 | `run @ js/battle.js:2567` | 39.84 | 16.21% |
| 3 | `drawImage [native] ← (anonymous) @ js/battle_symbols.js:783` | 23.64 | 9.62% |
| 4 | `drawImage [native] ← emblemCanvas @ js/battle_symbols.js:114` | 9.83 | 4% |
| 5 | `steer @ js/battle.js:839` | 9.64 | 3.92% |
| 6 | `render @ js/ui.js:2549` | 7.83 | 3.18% |
| 7 | `atlasIcon @ js/ui.js:130` | 5.11 | 2.08% |
| 8 | `setTransform [native] ← draw @ js/battle_symbols.js:696` | 4.1 | 1.67% |
| 9 | `passiveTick @ js/battle.js:1156` | 3.26 | 1.32% |
| 10 | `setItem [native] ← save @ js/game.js:130` | 2.95 | 1.2% |

호출 경로 상위 3개:
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → … → wrapped @ js/ui.js:1285 → resolveMission @ js/contract.js:747 → battleResolve @ js/muster.js:519 → run @ js/battle.js:2567 → step @ js/battle.js:2166` · 63.97 ms/26.03%
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → … → (anonymous) @ js/game.js:1480 → wrapped @ js/ui.js:1285 → resolveMission @ js/contract.js:747 → battleResolve @ js/muster.js:519 → run @ js/battle.js:2567` · 39.84 ms/16.21%
- `loop @ js/battle.js:4508 → draw @ js/battle_symbols.js:696 → (anonymous) @ js/battle_symbols.js:783 → drawImage [native] ← (anonymous) @ js/battle_symbols.js:783` · 23.64 ms/9.62%

#### 다음 날: 0귀환

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `render @ js/ui.js:2549` | 9.91 | 22.39% |
| 2 | `atlasIcon @ js/ui.js:130` | 4.93 | 11.13% |
| 3 | `sideOf @ js/stats.js:480` | 1.57 | 3.55% |
| 4 | `setItem [native] ← save @ js/game.js:130` | 1.42 | 3.21% |
| 5 | `drawImage [native] ← mini @ js/ui.js:297` | 1.35 | 3.06% |
| 6 | `getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` | 1.21 | 2.74% |
| 7 | `save @ js/game.js:130` | 0.98 | 2.22% |
| 8 | `getContext [native] ← mini @ js/ui.js:297` | 0.87 | 1.97% |
| 9 | `ultValue @ js/stats.js:619` | 0.85 | 1.93% |
| 10 | `append [native] ← (anonymous) @ js/ui.js:28` | 0.66 | 1.49% |

호출 경로 상위 3개:
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → nextDay @ js/game.js:1470 → emit @ js/game.js:58 → (anonymous) @ js/game.js:58 → render @ js/ui.js:2549` · 9.91 ms/22.39%
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → … → ownCompanyPanel @ js/ui-tabs.js:32 → (anonymous) @ js/ui-tabs.js:61 → memberRow @ js/ui-tabs.js:12 → uiIcon @ js/ui.js:166 → atlasIcon @ js/ui.js:130` · 1.89 ms/4.27%
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → … → T.companies @ js/ui-tabs.js:230 → (anonymous) @ js/ui-tabs.js:258 → memberRow @ js/ui-tabs.js:12 → uiIcon @ js/ui.js:166 → atlasIcon @ js/ui.js:130` · 1.73 ms/3.92%

#### 정산일: 0귀환

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `render @ js/ui.js:2549` | 17.34 | 19.8% |
| 2 | `atlasIcon @ js/ui.js:130` | 9.23 | 10.54% |
| 3 | `getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` | 4.75 | 5.42% |
| 4 | `drawImage [native] ← clone @ js/sprites.js:444` | 4.38 | 5.01% |
| 5 | `el @ js/ui.js:20` | 3.15 | 3.6% |
| 6 | `save @ js/game.js:130` | 2.73 | 3.11% |
| 7 | `setItem [native] ← save @ js/game.js:130` | 2.58 | 2.95% |
| 8 | `getContext [native] ← clone @ js/sprites.js:444` | 2.57 | 2.94% |
| 9 | `sideOf @ js/stats.js:480` | 2.34 | 2.67% |
| 10 | `muster @ js/muster.js:65` | 1.81 | 2.07% |

호출 경로 상위 3개:
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → nextDay @ js/game.js:1470 → emit @ js/game.js:58 → (anonymous) @ js/game.js:58 → render @ js/ui.js:2549` · 17.31 ms/19.77%
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → … → (anonymous) @ js/game.js:58 → render @ js/ui.js:2549 → renderTop @ js/ui.js:2273 → syncTopbarOffset @ js/ui.js:2241 → getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` · 4.75 ms/5.42%
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → … → ownCompanyPanel @ js/ui-tabs.js:32 → (anonymous) @ js/ui-tabs.js:61 → memberRow @ js/ui-tabs.js:12 → uiIcon @ js/ui.js:166 → atlasIcon @ js/ui.js:130` · 4.31 ms/4.93%

#### 지도 영지 탭

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `draw @ js/map.js:458` | 1.13 | 13.99% |
| 2 | `outlineOf @ js/map.js:262` | 0.92 | 11.41% |
| 3 | `atlasIcon @ js/ui.js:130` | 0.62 | 7.72% |
| 4 | `(anonymous) @ js/map.js:476` | 0.59 | 7.33% |
| 5 | `fill @ js/ui-tabs.js:935` | 0.37 | 4.63% |
| 6 | `requestAnimationFrame [native] ← loop @ js/scene.js:97` | 0.37 | 4.61% |
| 7 | `isCapital @ js/faction.js:266` | 0.31 | 3.86% |
| 8 | `spreadLabels @ js/map.js:378` | 0.28 | 3.52% |
| 9 | `drawHearthGlow @ js/scene.js:244` | 0.26 | 3.27% |
| 10 | `setAttribute [native] ← el @ js/ui.js:20` | 0.25 | 3.05% |

호출 경로 상위 3개:
- `(anonymous) @ js/map.js:608 → draw @ js/map.js:458` · 0.94 ms/11.59%
- `(anonymous) @ js/map.js:608 → draw @ js/map.js:458 → outlineOf @ js/map.js:262` · 0.92 ms/11.41%
- `loop @ js/map.js:625 → draw @ js/map.js:458 → (anonymous) @ js/map.js:476` · 0.59 ms/7.33%

#### 상점 탭 D300

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `render @ js/ui.js:2549` | 77.7 | 43.5% |
| 2 | `atlasIcon @ js/ui.js:130` | 75.68 | 42.37% |
| 3 | `el @ js/ui.js:20` | 4.35 | 2.44% |
| 4 | `append [native] ← (anonymous) @ js/ui.js:28` | 2.71 | 1.52% |
| 5 | `getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` | 1.45 | 0.81% |
| 6 | `itemRow @ js/ui-tabs.js:1755` | 1.36 | 0.76% |
| 7 | `ownedItem @ js/game.js:1398` | 1.18 | 0.66% |
| 8 | `atlasUrlReady @ js/ui.js:61` | 1.11 | 0.62% |
| 9 | `(anonymous) @ js/ui.js:28` | 0.94 | 0.53% |
| 10 | `(anonymous) @ js/ui.js:300` | 0.75 | 0.42% |

호출 경로 상위 3개:
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → render @ js/ui.js:2549` · 77.7 ms/43.5%
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → … → (anonymous) @ js/ui-tabs.js:1782 → itemRow @ js/ui-tabs.js:1755 → icon @ js/ui.js:173 → uiIcon @ js/ui.js:166 → atlasIcon @ js/ui.js:130` · 35.16 ms/19.68%
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → … → T.shop @ js/ui-tabs.js:1767 → (anonymous) @ js/ui-tabs.js:1782 → itemRow @ js/ui-tabs.js:1755 → itemIcon @ js/ui.js:179 → atlasIcon @ js/ui.js:130` · 26.02 ms/14.57%

#### 일지 탭

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `render @ js/ui.js:2549` | 9.14 | 45.61% |
| 2 | `atlasIcon @ js/ui.js:130` | 3.7 | 18.45% |
| 3 | `getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` | 1.81 | 9.03% |
| 4 | `requestAnimationFrame [native] ← loop @ js/scene.js:97` | 0.78 | 3.91% |
| 5 | `el @ js/ui.js:20` | 0.61 | 3.04% |
| 6 | `hallPick @ js/scene.js:286` | 0.37 | 1.85% |
| 7 | `append [native] ← (anonymous) @ js/ui.js:28` | 0.3 | 1.51% |
| 8 | `(anonymous) @ js/ui-tabs.js:1890` | 0.3 | 1.48% |
| 9 | `renderTop @ js/ui.js:2273` | 0.29 | 1.44% |
| 10 | `createTextNode [native] ← renderRichText @ js/ui.js:157` | 0.23 | 1.14% |

호출 경로 상위 3개:
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → render @ js/ui.js:2549` · 9.1 ms/45.43%
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → … → T.log @ js/ui-tabs.js:1889 → (anonymous) @ js/ui-tabs.js:1890 → renderRichText @ js/ui.js:157 → uiIcon @ js/ui.js:166 → atlasIcon @ js/ui.js:130` · 2.59 ms/12.94%
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → render @ js/ui.js:2549 → renderTop @ js/ui.js:2273 → syncTopbarOffset @ js/ui.js:2241 → getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` · 1.81 ms/9.03%

#### 일지 검색 a

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `(anonymous) @ js/ui-tabs.js:1901` | 0.42 | 38.31% |
| 2 | `measureText [native] ← (anonymous) @ js/scene.js:378` | 0.15 | 13.81% |
| 3 | `(anonymous) @ js/ui.js:3216` | 0.13 | 11.6% |
| 4 | `small @ js/art.js:131` | 0.08 | 7.18% |
| 5 | `drawImage [native] ← drawBoard @ js/scene.js:178` | 0.06 | 5.52% |
| 6 | `(anonymous) @ js/scene.js:316` | 0.04 | 3.68% |
| 7 | `hallPick @ js/scene.js:286` | 0.04 | 3.68% |
| 8 | `requestAnimationFrame [native] ← loop @ js/scene.js:97` | 0.04 | 3.5% |
| 9 | `apply @ js/ui-tabs.js:1898` | 0.04 | 3.31% |
| 10 | `addColorStop [native] ← drawHearthGlow @ js/scene.js:244` | 0.04 | 3.31% |

호출 경로 상위 3개:
- `oninput @ js/ui-tabs.js:1912 → apply @ js/ui-tabs.js:1898 → (anonymous) @ js/ui-tabs.js:1901` · 0.42 ms/38.31%
- `loop @ js/scene.js:97 → draw @ js/scene.js:345 → (anonymous) @ js/scene.js:378 → measureText [native] ← (anonymous) @ js/scene.js:378` · 0.15 ms/13.81%
- `(anonymous) @ js/ui.js:3216` · 0.13 ms/11.6%

#### 용병단 탭

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `render @ js/ui.js:2549` | 8.17 | 34.82% |
| 2 | `atlasIcon @ js/ui.js:130` | 3.88 | 16.53% |
| 3 | `getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` | 1.79 | 7.64% |
| 4 | `drawImage [native] ← mini @ js/ui.js:297` | 1.09 | 4.64% |
| 5 | `el @ js/ui.js:20` | 0.94 | 4.02% |
| 6 | `getContext [native] ← mini @ js/ui.js:297` | 0.58 | 2.48% |
| 7 | `replaceChildren [native] ← render @ js/ui.js:2549` | 0.52 | 2.2% |
| 8 | `append [native] ← (anonymous) @ js/ui.js:28` | 0.36 | 1.53% |
| 9 | `eff @ js/game.js:1129` | 0.36 | 1.52% |
| 10 | `drawImage [native] ← drawBoard @ js/scene.js:178` | 0.29 | 1.24% |

호출 경로 상위 3개:
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → render @ js/ui.js:2549` · 8.17 ms/34.82%
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → … → ownCompanyPanel @ js/ui-tabs.js:32 → (anonymous) @ js/ui-tabs.js:61 → memberRow @ js/ui-tabs.js:12 → uiIcon @ js/ui.js:166 → atlasIcon @ js/ui.js:130` · 2.33 ms/9.93%
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → render @ js/ui.js:2549 → renderTop @ js/ui.js:2273 → syncTopbarOffset @ js/ui.js:2241 → getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` · 1.79 ms/7.64%

#### 단원 상세

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `openModal @ js/ui.js:2570` | 2.35 | 32.12% |
| 2 | `toDataURL [native] ← smallAtlasUrl @ js/ui.js:103` | 1.47 | 20.14% |
| 3 | `atlasIcon @ js/ui.js:130` | 0.55 | 7.55% |
| 4 | `requestAnimationFrame [native] ← loop @ js/scene.js:97` | 0.31 | 4.3% |
| 5 | `focus [native] ← focusModal @ js/ui.js:2611` | 0.19 | 2.65% |
| 6 | `img @ js/art.js:74` | 0.17 | 2.3% |
| 7 | `drawImage [native] ← drawPerson @ js/scene.js:205` | 0.16 | 2.16% |
| 8 | `mercCard @ js/ui.js:650` | 0.14 | 1.92% |
| 9 | `openMerc @ js/ui.js:841` | 0.12 | 1.61% |
| 10 | `el @ js/ui.js:20` | 0.11 | 1.45% |

호출 경로 상위 3개:
- `onclick @ js/ui-tabs.js:15 → openMerc @ js/ui.js:841 → openModal @ js/ui.js:2570` · 2.35 ms/32.12%
- `onclick @ js/ui-tabs.js:15 → openMerc @ js/ui.js:841 → … → (anonymous) @ js/ui.js:659 → traitIcon @ js/ui.js:193 → atlasIcon @ js/ui.js:130 → smallAtlasUrl @ js/ui.js:103 → toDataURL [native] ← smallAtlasUrl @ js/ui.js:103` · 1.47 ms/20.14%
- `loop @ js/scene.js:97 → requestAnimationFrame [native] ← loop @ js/scene.js:97` · 0.31 ms/4.3%

#### 기호 전투 10초

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `drawImage [native] ← (anonymous) @ js/battle_symbols.js:783` | 926.76 | 39.44% |
| 2 | `drawImage [native] ← draw @ js/battle_symbols.js:696` | 254.81 | 10.85% |
| 3 | `draw @ js/battle_symbols.js:696` | 119.68 | 5.09% |
| 4 | `(anonymous) @ js/battle_symbols.js:845` | 90.68 | 3.86% |
| 5 | `measureText [native] ← (anonymous) @ js/battle_symbols.js:1125` | 45.37 | 1.93% |
| 6 | `loop @ js/battle.js:4508` | 43.71 | 1.86% |
| 7 | `step @ js/battle.js:2166` | 41.8 | 1.78% |
| 8 | `drawImage [native] ← drawBodyEmblem @ js/battle_symbols.js:134` | 38.85 | 1.65% |
| 9 | `(anonymous) @ js/battle_symbols.js:925` | 38.22 | 1.63% |
| 10 | `rgba @ js/battle_symbols.js:53` | 37.06 | 1.58% |

호출 경로 상위 3개:
- `loop @ js/battle.js:4508 → draw @ js/battle_symbols.js:696 → (anonymous) @ js/battle_symbols.js:783 → drawImage [native] ← (anonymous) @ js/battle_symbols.js:783` · 926.76 ms/39.44%
- `loop @ js/battle.js:4508 → draw @ js/battle_symbols.js:696 → drawImage [native] ← draw @ js/battle_symbols.js:696` · 254.81 ms/10.85%
- `loop @ js/battle.js:4508 → draw @ js/battle_symbols.js:696` · 119.47 ms/5.09%

### 스카우팅 1280

#### 다음 날: 3귀환

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `step @ js/battle.js:2166` | 84.53 | 26.6% |
| 2 | `run @ js/battle.js:2567` | 50.22 | 15.81% |
| 3 | `steer @ js/battle.js:839` | 20.48 | 6.45% |
| 4 | `drawImage [native] ← (anonymous) @ js/battle_symbols.js:783` | 17.95 | 5.65% |
| 5 | `drawImage [native] ← emblemCanvas @ js/battle_symbols.js:114` | 9.01 | 2.84% |
| 6 | `render @ js/ui.js:2549` | 6.93 | 2.18% |
| 7 | `setItem [native] ← save @ js/game.js:130` | 5.9 | 1.86% |
| 8 | `atlasIcon @ js/ui.js:130` | 4.76 | 1.5% |
| 9 | `save @ js/game.js:130` | 4.22 | 1.33% |
| 10 | `drawImage [native] ← clone @ js/sprites.js:444` | 3.59 | 1.13% |

호출 경로 상위 3개:
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → … → wrapped @ js/ui.js:1285 → resolveMission @ js/contract.js:747 → battleResolve @ js/muster.js:519 → run @ js/battle.js:2567 → step @ js/battle.js:2166` · 84.53 ms/26.6%
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → … → (anonymous) @ js/game.js:1480 → wrapped @ js/ui.js:1285 → resolveMission @ js/contract.js:747 → battleResolve @ js/muster.js:519 → run @ js/battle.js:2567` · 50.22 ms/15.81%
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → … → resolveMission @ js/contract.js:747 → battleResolve @ js/muster.js:519 → run @ js/battle.js:2567 → step @ js/battle.js:2166 → steer @ js/battle.js:839` · 20.27 ms/6.38%

#### 다음 날: 0귀환

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `render @ js/ui.js:2549` | 7.73 | 20.28% |
| 2 | `atlasIcon @ js/ui.js:130` | 2.92 | 7.66% |
| 3 | `setItem [native] ← save @ js/game.js:130` | 1.52 | 3.98% |
| 4 | `save @ js/game.js:130` | 1.38 | 3.62% |
| 5 | `getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` | 1.12 | 2.93% |
| 6 | `replaceChildren [native] ← render @ js/ui.js:2549` | 1.01 | 2.65% |
| 7 | `sideOf @ js/stats.js:480` | 0.94 | 2.48% |
| 8 | `drawImage [native] ← mini @ js/ui.js:297` | 0.85 | 2.23% |
| 9 | `muster @ js/muster.js:65` | 0.65 | 1.71% |
| 10 | `(anonymous) @ js/classes.js:1191` | 0.62 | 1.63% |

호출 경로 상위 3개:
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → nextDay @ js/game.js:1470 → emit @ js/game.js:58 → (anonymous) @ js/game.js:58 → render @ js/ui.js:2549` · 7.73 ms/20.28%
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → nextDay @ js/game.js:1470 → save @ js/game.js:130 → setItem [native] ← save @ js/game.js:130` · 1.52 ms/3.98%
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → … → ownCompanyPanel @ js/ui-tabs.js:32 → (anonymous) @ js/ui-tabs.js:61 → memberRow @ js/ui-tabs.js:12 → uiIcon @ js/ui.js:166 → atlasIcon @ js/ui.js:130` · 1.39 ms/3.66%

#### 정산일: 0귀환

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `render @ js/ui.js:2549` | 7.54 | 16.7% |
| 2 | `atlasIcon @ js/ui.js:130` | 3.56 | 7.87% |
| 3 | `save @ js/game.js:130` | 2.73 | 6.04% |
| 4 | `setItem [native] ← save @ js/game.js:130` | 1.57 | 3.48% |
| 5 | `getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` | 1.32 | 2.91% |
| 6 | `muster @ js/muster.js:65` | 0.96 | 2.12% |
| 7 | `drawImage [native] ← mini @ js/ui.js:297` | 0.85 | 1.87% |
| 8 | `sideOf @ js/stats.js:480` | 0.81 | 1.8% |
| 9 | `getContext [native] ← mini @ js/ui.js:297` | 0.77 | 1.7% |
| 10 | `openModal @ js/ui.js:2570` | 0.64 | 1.43% |

호출 경로 상위 3개:
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → nextDay @ js/game.js:1470 → emit @ js/game.js:58 → (anonymous) @ js/game.js:58 → render @ js/ui.js:2549` · 7.54 ms/16.7%
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → … → ownCompanyPanel @ js/ui-tabs.js:32 → (anonymous) @ js/ui-tabs.js:61 → memberRow @ js/ui-tabs.js:12 → uiIcon @ js/ui.js:166 → atlasIcon @ js/ui.js:130` · 1.67 ms/3.71%
- `(anonymous) @ js/ui.js:3197 → (anonymous) @ js/ui.js:3204 → nextDay @ js/game.js:1470 → save @ js/game.js:130` · 1.62 ms/3.6%

#### 지도 영지 탭

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `draw @ js/map.js:458` | 0.8 | 12.97% |
| 2 | `measureText [native] ← (anonymous) @ js/map.js:381` | 0.41 | 6.55% |
| 3 | `atlasIcon @ js/ui.js:130` | 0.39 | 6.23% |
| 4 | `getImageData [native] ← recolorKeys @ js/sprites.js:250` | 0.38 | 6.16% |
| 5 | `isCapital @ js/faction.js:266` | 0.37 | 6% |
| 6 | `outlineOf @ js/map.js:262` | 0.27 | 4.29% |
| 7 | `spot @ js/scene.js:72` | 0.24 | 3.84% |
| 8 | `requestAnimationFrame [native] ← loop @ js/scene.js:97` | 0.22 | 3.58% |
| 9 | `labelLines @ js/map.js:350` | 0.2 | 3.26% |
| 10 | `fillText [native] ← (anonymous) @ js/map.js:529` | 0.19 | 3.1% |

호출 경로 상위 3개:
- `(anonymous) @ js/map.js:608 → draw @ js/map.js:458` · 0.68 ms/10.94%
- `(anonymous) @ js/map.js:608 → draw @ js/map.js:458 → spreadLabels @ js/map.js:378 → (anonymous) @ js/map.js:380 → (anonymous) @ js/map.js:381 → measureText [native] ← (anonymous) @ js/map.js:381` · 0.41 ms/6.55%
- `loop @ js/scene.js:97 → draw @ js/scene.js:345 → … → drawPerson @ js/scene.js:205 → standee @ js/sprites.js:350 → paint @ js/sprites.js:362 → recolorKeys @ js/sprites.js:250 → getImageData [native] ← recolorKeys @ js/sprites.js:250` · 0.38 ms/6.16%

#### 상점 탭 D300

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `atlasIcon @ js/ui.js:130` | 31.02 | 46.85% |
| 2 | `render @ js/ui.js:2549` | 25.3 | 38.21% |
| 3 | `el @ js/ui.js:20` | 1.45 | 2.2% |
| 4 | `append [native] ← (anonymous) @ js/ui.js:28` | 1.37 | 2.07% |
| 5 | `getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` | 1.14 | 1.72% |
| 6 | `itemRow @ js/ui-tabs.js:1755` | 0.72 | 1.09% |
| 7 | `atlasUrlReady @ js/ui.js:61` | 0.43 | 0.65% |
| 8 | `(anonymous) @ js/ui.js:28` | 0.29 | 0.44% |
| 9 | `smallAtlasUrl @ js/ui.js:103` | 0.28 | 0.42% |
| 10 | `requestAnimationFrame [native] ← loop @ js/scene.js:97` | 0.28 | 0.42% |

호출 경로 상위 3개:
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → render @ js/ui.js:2549` · 25.3 ms/38.21%
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → … → (anonymous) @ js/ui-tabs.js:1782 → itemRow @ js/ui-tabs.js:1755 → icon @ js/ui.js:173 → uiIcon @ js/ui.js:166 → atlasIcon @ js/ui.js:130` · 14.81 ms/22.37%
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → … → T.shop @ js/ui-tabs.js:1767 → (anonymous) @ js/ui-tabs.js:1782 → itemRow @ js/ui-tabs.js:1755 → itemIcon @ js/ui.js:179 → atlasIcon @ js/ui.js:130` · 12.12 ms/18.31%

#### 일지 탭

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `render @ js/ui.js:2549` | 6.38 | 49.02% |
| 2 | `atlasIcon @ js/ui.js:130` | 2.36 | 18.13% |
| 3 | `getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` | 1.27 | 9.77% |
| 4 | `el @ js/ui.js:20` | 0.43 | 3.3% |
| 5 | `T.log @ js/ui-tabs.js:1889` | 0.29 | 2.24% |
| 6 | `replaceChildren [native] ← render @ js/ui.js:2549` | 0.19 | 1.43% |
| 7 | `(anonymous) @ js/ui-tabs.js:1890` | 0.17 | 1.31% |
| 8 | `append [native] ← (anonymous) @ js/ui.js:28` | 0.15 | 1.12% |
| 9 | `replaceChildren [native] ← renderTop @ js/ui.js:2273` | 0.13 | 1.01% |
| 10 | `apply @ js/ui-tabs.js:1898` | 0.11 | 0.85% |

호출 경로 상위 3개:
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → render @ js/ui.js:2549` · 6.38 ms/49.02%
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → render @ js/ui.js:2549 → renderTop @ js/ui.js:2273 → syncTopbarOffset @ js/ui.js:2241 → getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` · 1.27 ms/9.77%
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → render @ js/ui.js:2549 → T.log @ js/ui-tabs.js:1889 → renderRichText @ js/ui.js:157 → uiIcon @ js/ui.js:166 → atlasIcon @ js/ui.js:130` · 0.92 ms/7.1%

#### 일지 검색 a

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `(anonymous) @ js/ui-tabs.js:1901` | 0.4 | 45.79% |
| 2 | `drawImage [native] ← draw @ js/scene.js:345` | 0.11 | 12.76% |
| 3 | `drawImage [native] ← drawPerson @ js/scene.js:205` | 0.1 | 11.62% |
| 4 | `requestAnimationFrame [native] ← loop @ js/scene.js:97` | 0.08 | 8.66% |
| 5 | `fillRect [native] ← px @ js/scene.js:104` | 0.04 | 4.78% |
| 6 | `draw @ js/scene.js:345` | 0.04 | 4.33% |
| 7 | `loop @ js/scene.js:97` | 0.04 | 4.1% |
| 8 | `measureText [native] ← (anonymous) @ js/scene.js:378` | 0.03 | 3.87% |
| 9 | `standee @ js/sprites.js:350` | 0.03 | 3.87% |

호출 경로 상위 3개:
- `oninput @ js/ui-tabs.js:1912 → apply @ js/ui-tabs.js:1898 → (anonymous) @ js/ui-tabs.js:1901` · 0.4 ms/45.79%
- `loop @ js/scene.js:97 → draw @ js/scene.js:345 → drawImage [native] ← draw @ js/scene.js:345` · 0.11 ms/12.76%
- `loop @ js/scene.js:97 → draw @ js/scene.js:345 → (anonymous) @ js/scene.js:363 → drawPerson @ js/scene.js:205 → drawImage [native] ← drawPerson @ js/scene.js:205` · 0.1 ms/11.62%

#### 용병단 탭

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `render @ js/ui.js:2549` | 6.76 | 30.74% |
| 2 | `atlasIcon @ js/ui.js:130` | 3.08 | 14.02% |
| 3 | `getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` | 1.39 | 6.32% |
| 4 | `drawImage [native] ← mini @ js/ui.js:297` | 1.13 | 5.12% |
| 5 | `drawImage [native] ← standee @ js/sprites.js:350` | 1.08 | 4.9% |
| 6 | `el @ js/ui.js:20` | 0.98 | 4.45% |
| 7 | `getContext [native] ← mini @ js/ui.js:297` | 0.73 | 3.34% |
| 8 | `getImageData [native] ← recolorKeys @ js/sprites.js:250` | 0.48 | 2.17% |
| 9 | `recolorKeys @ js/sprites.js:250` | 0.4 | 1.81% |
| 10 | `getContext [native] ← clone @ js/sprites.js:444` | 0.37 | 1.66% |

호출 경로 상위 3개:
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → render @ js/ui.js:2549` · 6.76 ms/30.74%
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → … → ownCompanyPanel @ js/ui-tabs.js:32 → (anonymous) @ js/ui-tabs.js:61 → memberRow @ js/ui-tabs.js:12 → uiIcon @ js/ui.js:166 → atlasIcon @ js/ui.js:130` · 1.46 ms/6.66%
- `(anonymous) @ js/ui.js:3193 → setTab @ js/ui.js:2726 → render @ js/ui.js:2549 → renderTop @ js/ui.js:2273 → syncTopbarOffset @ js/ui.js:2241 → getBoundingClientRect [native] ← syncTopbarOffset @ js/ui.js:2241` · 1.39 ms/6.32%

#### 단원 상세

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `openModal @ js/ui.js:2570` | 2.45 | 33.29% |
| 2 | `toDataURL [native] ← smallAtlasUrl @ js/ui.js:103` | 1.21 | 16.39% |
| 3 | `atlasIcon @ js/ui.js:130` | 0.58 | 7.84% |
| 4 | `focus [native] ← focusModal @ js/ui.js:2611` | 0.43 | 5.81% |
| 5 | `fillRect [native] ← drawHearthGlow @ js/scene.js:244` | 0.35 | 4.72% |
| 6 | `el @ js/ui.js:20` | 0.24 | 3.28% |
| 7 | `mercCard @ js/ui.js:650` | 0.24 | 3.2% |
| 8 | `requestAnimationFrame [native] ← loop @ js/scene.js:97` | 0.14 | 1.95% |
| 9 | `drawImage [native] ← drawPerson @ js/scene.js:205` | 0.14 | 1.87% |
| 10 | `img @ js/art.js:74` | 0.11 | 1.44% |

호출 경로 상위 3개:
- `onclick @ js/ui-tabs.js:15 → openMerc @ js/ui.js:841 → openModal @ js/ui.js:2570` · 2.45 ms/33.29%
- `onclick @ js/ui-tabs.js:15 → openMerc @ js/ui.js:841 → … → (anonymous) @ js/ui.js:659 → traitIcon @ js/ui.js:193 → atlasIcon @ js/ui.js:130 → smallAtlasUrl @ js/ui.js:103 → toDataURL [native] ← smallAtlasUrl @ js/ui.js:103` · 1.21 ms/16.39%
- `onclick @ js/ui-tabs.js:15 → openMerc @ js/ui.js:841 → openModal @ js/ui.js:2570 → focusModal @ js/ui.js:2611 → focus [native] ← focusModal @ js/ui.js:2611` · 0.43 ms/5.81%

#### 기호 전투 10초

| 순위 | 자기 시간 함수와 파일:줄 | ms | 몫 |
|---:|---|---:|---:|
| 1 | `drawImage [native] ← (anonymous) @ js/battle_symbols.js:783` | 910.21 | 38.49% |
| 2 | `drawImage [native] ← draw @ js/battle_symbols.js:696` | 267.77 | 11.32% |
| 3 | `draw @ js/battle_symbols.js:696` | 130.27 | 5.51% |
| 4 | `(anonymous) @ js/battle_symbols.js:845` | 62.62 | 2.65% |
| 5 | `loop @ js/battle.js:4508` | 45.29 | 1.92% |
| 6 | `step @ js/battle.js:2166` | 44.74 | 1.89% |
| 7 | `measureText [native] ← (anonymous) @ js/battle_symbols.js:1125` | 41.92 | 1.77% |
| 8 | `(anonymous) @ js/battle_symbols.js:925` | 38.38 | 1.62% |
| 9 | `drawImage [native] ← drawBodyEmblem @ js/battle_symbols.js:134` | 36.09 | 1.53% |
| 10 | `rgba @ js/battle_symbols.js:53` | 32.5 | 1.37% |

호출 경로 상위 3개:
- `loop @ js/battle.js:4508 → draw @ js/battle_symbols.js:696 → (anonymous) @ js/battle_symbols.js:783 → drawImage [native] ← (anonymous) @ js/battle_symbols.js:783` · 910.21 ms/38.49%
- `loop @ js/battle.js:4508 → draw @ js/battle_symbols.js:696 → drawImage [native] ← draw @ js/battle_symbols.js:696` · 267.77 ms/11.32%
- `loop @ js/battle.js:4508 → draw @ js/battle_symbols.js:696` · 130.1 ms/5.5%
