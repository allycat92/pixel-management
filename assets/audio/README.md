# 배경음악 (assets/audio/bgm)

주인이 12-07에 보내 준 4곡 — 「이것들은 배경음악으로 넣자」. 게임에서는 `js/bgm.js`가 섞은 순서로 돌린다(메뉴에서 켜기/끄기·음량·다음 곡, 설정은 이 기기 localStorage `pixel-guild-bgm`).

| 파일 | 받은 파일 | 게임 속 제목 | 길이 |
|---|---|---|---|
| riverbend.mp3 | morning_at_riverbend_1.mp3 | 강가의 아침 | 2:58 |
| willow_gate.mp3 | morning_at_the_willow_gate.mp3 | 버드나무 문의 아침 | 2:59 |
| green_hills.mp3 | morning_over_green_hills.mp3 | 푸른 언덕의 아침 | 2:56 |
| waking_valley.mp3 | waking_the_valley.mp3 | 깨어나는 골짜기 | 2:58 |

받은 파일은 192 kbps(곡당 약 4.2 MB, 넷 다 −11.3~−11.5 LUFS, 봉우리 0 dBFS 언저리). 폰에서 받기 가볍게 128 kbps로 다시 굽고(곡당 약 2.8 MB) 깨짐 막이로 −1 dB, 태그는 지웠다:
`ffmpeg -i IN.mp3 -map_metadata -1 -af volume=-1dB -c:a libmp3lame -b:a 128k OUT.mp3`
원본은 저장소에 넣지 않았다. 곡을 더 받으면 같은 줄로 굽고 `js/bgm.js` TRACKS에 한 줄 더한다.
