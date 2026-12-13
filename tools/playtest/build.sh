#!/bin/sh
# 테스트플레이 시험판 만들기: 게임 파일 + js/playtest.js(새 규칙 켬·「시험」 단추) + playtest/near_final.json 을 OUT 에 모은다.
# 저장소의 index.html 은 그대로 (보통 판에는 시험 도구가 없다). 사용: sh tools/playtest/build.sh [OUT=/tmp/playtest-build]
# 스카우팅 영입(P1, 기본 끔)은 시험판 주소에 ?scout=1 을 붙이거나 「시험」 창의 「스카우트 영입으로 새 게임」으로 새 게임부터 켠다 (js/playtest.js)
set -e
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
OUT=${1:-/tmp/playtest-build}
rm -rf "$OUT" && mkdir -p "$OUT"
cp -r "$ROOT/index.html" "$ROOT/favicon.png" "$ROOT/css" "$ROOT/js" "$ROOT/assets" "$ROOT/playtest" "$OUT/"
sed -i 's#  <script src="js/main.js"></script>#  <script src="js/playtest.js"></script>\n  <script src="js/main.js"></script>#' "$OUT/index.html"
grep -q 'js/playtest.js' "$OUT/index.html" || { echo 'playtest.js 를 넣지 못했습니다'; exit 1; }
echo "$OUT"
