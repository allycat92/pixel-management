# D24 사천왕: 재현
기준 정본 adbdc4b2c92f3d976b7193961ddb59512bdaeaa3. 게임 코드·에셋·봇 정책 수정 없음. D22가 확인한 1장 보상 배율 오류는 정본에 있는 채로 측정된 것이므로, 오류가 수정된 새 표에 숫자를 그대로 적용하지 않는다.

## A. 편성 고정
- d24-roster-{40,50,60}.json은 시뮬레이터에서 생성한 실제 직속 4개 단의 동결 편성이다. L40 40.1875(시드1 D183)와 L50 49.75(시드1 D208)는 정규 최종 결전 게시보다 전의 구성에 같은 판의 실제 후속 재앙 'blight' 의뢰를 붙였다(가정 편성). L60 60.0(시드4 D291)은 구원 뒤 계속 진행한 'beasts' 편성. 대장 제외 16명의 평균, 장비/피로/부관 등도 함께 유지한다.
- 판정은 생산 Game.kingsSpec, Game.kingsResolve, Game.raidSpec, Battle.run으로 한다. 먼저 각개 전투가 발생하고, 토벌전은 실제 결과로 남은 대원만 최대 체력으로 참여한다. 일반 고정 실험은 c.bseed만 바꾼다.
- 강제 합류 표는 각개 전투 피해를 적용하지 않은 네 용병단, 0~4명씩 자리 순환. 합류 수별 난이도 인과를 따로 보는 시제품이지 첫 도전 실제 결과가 아니다. 1~3명은 seed별 시작 슬롯 순환, 모든 조합을 균등하게 뽑는 실험은 아니다.
- 시간은 엔진 전투 시간(초)과 스크립트 벽시계 시간(ms)을 분리한다. 동시 배치 중 클라우드 ms이며 사용자 휴대폰의 벤치마크는 아니다.
- 직업 표는 보고 행의 기본 직업별 참가·피해·받은 피해·처치·치유·쓰러짐·피해/치유 모두 0을 모은다. 효과량에 나오지 않는 보호·기절·표식 등으로 몫을 추정할 수 없다. 대장도 그 기본 직업에 포함된다.
```bash
p=tools/sim/measure
out=/tmp/d24
mkdir -p "$out"/{out,fixed}
for l in 40 50 60; do
  for m in baseline forced; do
    node "$p/d24-fixed.cjs" "$m" "$p/d24-roster-$l.json" "" 24 1 > "$out/fixed/K0-$m-L$l.json"
    node "$p/d24-fixed.cjs" "$m" "$p/d24-roster-$l.json" "$p/d24-candidate.json" 24 101 > "$out/fixed/K1-$m-L$l.json"
  done
done
node "$p/d24-fixed.cjs" baseline "$p/d24-roster-50.json" "" 24 101 > "$out/fixed/K0-holdout-L50.json"
```
- 각개 격자는 d24-fixed.cjs duels, 토벌 격자는 raidgrid. 전자는 24시드, 후자는 8시드에서 후보를 골랐다. 위 K1은 새 시드 101–124에 평가했다. L55, 토벌 공격을 낮춘 대안은 별도 JSON(고정 L50에서만 실험, 캠페인 미적용).

## B. 캠페인
```bash
bash "$p/d24-campaign-resume.sh" "$out/out" P3,K0 7
bash "$p/d24-campaign-resume.sh" "$out/out" K1 4 "$p/d24-candidate.json"
python3 "$p/d24-summary.py" "$out"
```
- P3 옛 켬 rule3, K0 새 rule4 기본, K1 새 rule4 + 제안 수치. 시드 1–48, 각 500일 한도. P3→K0는 영웅 규칙과 세계 난수도 같이 바뀌므로 사천왕만의 영향으로 보지 않는다.
- 한 판에 재앙이 바뀌어 새로운 결전이 생길 수 있다. 모든 결전 출격 수와 패배 후 다음 출격 수를 따로 세고, 다음 출격 때 살아 있는 간부 수는 결전 의뢰의 기록을 읽는다. 동일 재앙으로 확인하지 않은 연속 출격을 전부 재도전으로 부르지 않는다.
- 구원 분포는 구원한 판만; 짝 비교는 공통 시드끼리 2,000회 부트스트랩, 500일 제한값은 미구원=500.

## 나린 상향 뒤 기준판·독립 편성 재검증 (12-05)
- 핀 `c1b49990e96833d94880290a74afff8be86d7934`의 OFF `c7fb61411d327a95518b439e6d805444`, rule3 `eb4c31d5909f80ed90988b49ca6d3f03`. 본문 위쪽의 기준 핀은 첫 보고에만 해당한다.
- 새 핀에서 `D24_CONTINUATION=1 node tools/sim/measure/d24-campaign.cjs K0 1` 및 `K0 4`를 각각 실행한다. 1번의 levels 40·50, 4번의 levels 60은 첫 보고 동결 편성과 전투 관련 필드가 같다. 새로 추가한 `d24-roster-50-beasts.json`은 4번의 levels 50(L50.4375, D254, beasts, 후속 결전 의뢰를 앞 시점 편성에 붙임) 및 root 4다.
- 추가 확인에서 K0=정본, K1=`d24-candidate.json`, K2=`d24-raid-soft-test.json`. 두 재앙 L50에 고정 시드 101–124를 공통 적용한다. K2는 고정 실험만, 캠페인은 K1만 평가.
- 화면 검증은 시험판에서 221일째 결전 직전 저장을 연 뒤 의뢰 게시판의 최종 결전 카드로 진행. 게임 코드와 사용자 저장에는 변경 없음.
