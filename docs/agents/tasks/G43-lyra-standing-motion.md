# G43-lyra-standing-motion — 대기 원화에서 달리기 동작 만들기

백랑 직접 요청(11-29): 대기 원화 → Grok 동작 → 그 동작에서 마네킹 8프레임 추출 → 리라 그림 다시 입히기. 이 줄은 첫 단계만 Grok에 배정한다.

- 입력: `agent/grok` `84ca5d8fa5cb07f9b30f72f506363b53bec440b3`의 `docs/agents/reports/shots/G43/lyra-standing-source.png` (9555029a678fb43c962bd120a5c5c136b741cb5a). 게임 브랜치 `7bcc7ec2b293cdbedd628477a26316a33535582e`의 `art/inbox/sheet_hero_lyra.png` 원본 좌측 384×1024 대기 셀을 픽셀 그대로 자른 것이다(원본 blob `ebc8238c6436713108cc5c093727eecf41d433ce`). 기존 등록 스탠딩과 얼굴·후드·머리·망토·단검을 보존한다.
- **새 동작을 먼저 만든다.** 기존 `run__hero_lyra/pose.json`, G41 납품, Grok 옛 시안 `d45b11f`의 달리기 프레임을 복사하거나 재사용하지 않는다. 오른쪽 앞 3/4, 바닥·카메라 고정, 가능하면 제자리 한 주기. 가벼운 단검 질주, 가까운 손은 뒤아래, 반대 손은 앞, 좌우 발 교대로 접지→받기→밀기→공중. 인위적으로 기존 보폭 숫자에 맞추지 않는다. 새 동작의 포즈가 후속 마네킹의 기준이다.
- 납품: `agent/grok`의 `art/drafts/grok/G43-lyra-standing-motion/` 아래 한 주기 원본 GIF/MP4 또는 순서 있는 PNG. `docs/agents/reports/grok.md`에 정확한 경로·프레임 간격, 어느 프레임이 어느 발 접지/공중인지, 원화 입력과 제작 방법을 남긴다. 앞뒤가 가려지면 표시한다. 시안만 납품, 원래 G41·게임·art-inbox 수정 없음. 실패하면 이유를 적는다.
- Dot이 이후 동작을 분석해 마네킹 8칸을 얻고 새로 채색한다. 승인 전에 게임 등록하지 않는다.
