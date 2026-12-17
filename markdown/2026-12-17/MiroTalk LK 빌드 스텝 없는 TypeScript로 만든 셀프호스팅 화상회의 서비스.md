---
title: "MiroTalk LK: 빌드 스텝 없는 TypeScript로 만든 셀프호스팅 화상회의 서비스"
tags: [dev-digest, tech, typescript, nodejs]
type: study
tech:
  - typescript
  - nodejs
level: ""
created: 2026-12-17
aliases: []
---

> [!info] 원문
> [MiroTalk LK: self-hosted video meetings on LiveKit, in TypeScript with no build step](https://dev.to/miroslavpejic85/i-open-sourced-mirotalk-lk-self-hosted-video-meetings-on-livekit-in-strict-typescript-with-no-jm1) · Lobste.rs

## 핵심 개념

> [!abstract]
> MiroTalk LK는 LiveKit 미디어 서버 위에 구축된 오픈소스 셀프호스팅 화상회의 앱으로, 호스트 컨트롤·대기실·녹화·실시간 자막·E2EE 등을 제공합니다. 번들러 없이 esbuild로 브라우저용 TypeScript를 즉석 변환하는 방식과, 레이어 구조 및 기능 실행 순서를 node:test로 검증하는 아키텍처 테스트가 특히 눈에 띕니다. 채팅, 파일공유, 화이트보드 등 대부분의 기능이 LiveKit의 기본 요소만으로 구현되어 별도 협업 서버가 필요 없습니다.

## 아티클

# MiroTalk LK: 빌드 스텝 없는 TypeScript로 만든 셀프호스팅 화상회의 서비스

Zoom, Google Meet 같은 상용 화상회의 서비스를 쓰지 않고 직접 서버에 올려서 운영할 수 있는 오픈소스 대안이 등장했습니다. MiroTalk P2P, MiroTalk SFU 등 WebRTC 기반 회의 앱을 수년간 만들어온 개발자 Miroslav Pejic이 이번에 LiveKit 미디어 서버 위에 구축한 새 프로젝트 MiroTalk LK를 공개했는데요, 단순히 기능 소개를 넘어 "빌드 스텝 없는 TypeScript", "아키텍처를 코드로 검증하는 테스트" 같은 흥미로운 기술적 선택들을 담고 있어 소개합니다.

## MiroTalk LK란

MiroTalk LK는 오픈소스 WebRTC 미디어 서버인 LiveKit 위에 구축된 셀프호스팅 화상회의 앱입니다. Docker로 직접 서버에 올리거나 LiveKit Cloud를 사용할 수 있고, 호스트 컨트롤, 대기실, 웨비나 모드, 녹화, 라이브 스트리밍, 실시간 자막 등을 제공합니다. 분당 과금이나 벤더 종속 없이 자신의 서버에서 데이터와 인프라를 완전히 통제할 수 있다는 점을 내세우고 있습니다.

주요 기능은 다음과 같습니다.

- HD 화질의 영상/화면 공유(오디오 포함, 화면 위 드로잉 가능), 그리드/발표자 뷰
- 비공개 메시지와 P2P 파일 공유가 가능한 채팅, 공유 화이트보드, 리액션, 손들기
- 호스트 컨트롤: 공동 호스트, 대기실, 룸 비밀번호, 웨비나 모드, OpenID Connect 기반 SSO
- 녹화(디스크 또는 S3), RTMP 라이브 스트리밍, 셀프호스팅 Whisper를 이용한 실시간 자막
- 회의 단위로 선택 가능한 종단간 암호화(E2EE)
- 19개 언어 지원, PWA 설치 가능, AGPL-3.0 라이선스

## 미디어 처리는 LiveKit에, 서버는 가볍게

Node/Express로 짠 서버는 상당히 단순합니다. 하는 일이라고는 단기 수명의 LiveKit 토큰을 발급하고, 룸 비밀번호를 검사하고, LiveKit 서버 SDK를 통해 음소거·강퇴·잠금 같은 호스트 액션을 실행하고, UI를 서빙하는 정도입니다. 실제 미디어 전송은 전부 LiveKit이 처리하기 때문에 스케일링도 대부분 LiveKit의 몫으로 넘어갑니다.

흥미로운 지점은 대부분의 기능이 별도의 협업 서버 없이 LiveKit이 제공하는 기본 요소(primitive)만으로 구현되었다는 점입니다.

| 기능 | LiveKit 요소 |
|---|---|
| 채팅, 비공개 메시지 | Text streams |
| 파일 공유 (P2P) | Byte streams, 서버에 아무것도 저장하지 않음 |
| 화이트보드 (Excalidraw) | Data messages |
| 리액션, 화면 드로잉 | Data messages |
| 녹화, RTMP 스트리밍 | Egress |
| 실시간 자막 | Agents worker (Whisper, OpenAI, Deepgram) |
| 참가 전 네트워크 테스트 | ConnectionCheck (UDP, TCP, TURN) |

이렇게 LiveKit의 기능을 최대한 활용함으로써 별도의 실시간 협업 인프라를 구축하지 않고도 채팅부터 화이트보드까지 처리할 수 있었다고 합니다.

## 빌드 스텝 없이 돌아가는 브라우저용 TypeScript

서버와 브라우저 앱 모두 strict 모드 TypeScript로 작성되어 있는데, 특이한 점은 번들러가 전혀 없다는 것입니다.

서버 쪽은 Node의 내장 타입 스트리핑 기능을 이용해 `.ts` 파일을 그대로 실행합니다. 브라우저 쪽은 순수 ES 모듈을 로드하는데, 브라우저가 `.ts` 파일을 요청하면 서버가 esbuild로 한 파일씩 타입을 제거해서 내려주고, 그 결과를 파일이 바뀔 때까지 캐싱합니다.

```js
const result = await transform(source, {
  loader: 'ts',
  sourcefile: path.basename(file),
  sourcemap: sourceMaps ? 'inline' : false,
  // Like Node: imports are kept as written, even those of only types.
  tsconfigRaw: { compilerOptions: { verbatimModuleSyntax: true } },
});
```

import 구문은 작성된 그대로 유지됩니다(예: `./chat.ts`). 덕분에 모든 모듈이 정확히 하나의 URL을 가지게 되고, 브라우저가 같은 모듈을 두 번 로드하는 일이 없습니다. 모듈은 `Cache-Control: no-cache`와 ETag 헤더로 전송되기 때문에, 파일이 바뀌지 않았다면 304 응답으로 저렴하게 처리되고, 업데이트 시에도 서로 다른 릴리스의 파일이 섞이는 문제가 생기지 않습니다.

결과적으로 개발자 입장에서는 파일을 수정하고 새로고침만 하면 끝입니다. 다만 CI에서는 여전히 `tsc`로 전체 타입을 검사합니다.

## 아키텍처 자체를 테스트로 검증하기

브라우저 앱은 레이어로 분리되어 있고, 각 레이어는 앞선 레이어만 사용할 수 있도록 제약됩니다.

```
common → infrastructure → core → features/<name> → app
```

`infrastructure/livekit/index.ts`만이 유일하게 LiveKit SDK를 직접 다루는 곳입니다. 채팅, 타일, 호스트, 녹화, 화이트보드 같은 각 기능(feature)은 다른 코드에서 오직 자신의 `index.ts`를 통해서만 사용됩니다.

LiveKit의 룸 이벤트는 `onConnected`, `onParticipantJoined`, `onLeft` 같은 이름이 붙은 미팅 훅으로 변환되고, 각 기능이 어떤 훅에서 무엇을 하는지는 한 파일에서 순서대로 선언됩니다.

```js
// Before connecting, so no message sent right after joining is missed.
register('chat', { onRoomCreated: registerChat, onRoomClosed: unregisterChat });

// Joining.
register('role', {
  // The role attribute comes from the token; it can change during the meeting.
  onConnected: (room, { isHost }) => setRole(roleOf(room.localParticipant) || (isHost ? ROLES.HOST : '')),
});

register('moderation', { onConnected: (room) => setModeration(roomModeration(room)) });
// … the controls, tiles and people come later
```

이 순서는 단순한 코드 배치가 아니라 실제 동작을 좌우합니다. 예를 들어 컨트롤이 렌더링되기 전에 역할(role)이 먼저 정해져야 하고, 타일이 정리되기 전에 PIP(화면 속 화면)가 먼저 닫혀야 합니다. 그래서 `npm test`로 실행되는 아키텍처 테스트가 다음을 검증합니다.

- 모든 import가 정상적으로 해석되고 순환 참조가 없는지
- 레이어 규칙이 지켜지고, 기능들은 반드시 자신의 `index.ts`를 통해서만 사용되는지
- `infrastructure/livekit/` 바깥에서 SDK를 직접 호출하지 않는지
- 미팅 훅들이 테스트에 고정된 순서대로 실행되는지 (순서를 바꾸려면 의도적으로 해야 함)

이 테스트는 400줄 미만의 순수 `node:test`로 작성되어 있고, 별도의 도구는 필요하지 않습니다.

## 종단간 암호화와 그 대가

E2EE는 회의 단위로 선택할 수 있는 옵션입니다. 암호화 키는 초대 링크의 URL 프래그먼트(`#` 뒤 부분)에만 담겨서 전달되는데, 이 부분은 브라우저가 서버로 절대 전송하지 않는 영역입니다. LiveKit은 이 키를 이용해 브라우저 단에서 미디어를 암호화하므로, 서버는 자신이 읽을 수 없는 데이터를 그저 전달만 하게 됩니다.

다만 이에는 대가가 따릅니다. 암호화된 회의에서는 서버 측 녹화, RTMP 스트리밍, 자막 기능이 모두 꺼지는데, 서버가 미디어를 디코딩할 수 없기 때문입니다. 이 제약 사항은 암호화를 켜는 화면(로비)에 바로 안내되어 있다고 합니다.

## 실행 방법

로컬 환경(Node 22.18 이상, Docker 필요)에서는 다음과 같이 실행합니다.

```bash
npm install
cp .env.example .env
npm run livekit:dev # terminal 1: a LiveKit dev server
npm run dev # terminal 2: the app on http://localhost:3030
```

서버에 배포할 때는 세 가지 방법을 제공합니다.

- Ubuntu용 스크립트 하나로 Docker, LiveKit, Nginx, Let's Encrypt 인증서까지 자동 설치
- 자체 리버스 프록시 뒤에서 Docker Compose로 실행
- LiveKit Cloud를 사용하고 작은 Node.js 앱만 직접 운영

필요에 따라 Redis를 활용해 앱 인스턴스를 여러 개로 확장하거나, LiveKit 클러스터로 확장하는 것도 가능합니다.

## 앞으로의 계획

전화 다이얼인(SIP), 브레이크아웃 룸, 투표 기능은 로드맵에 있지만 아직 구현되지 않았습니다. 저자는 이슈와 PR을 환영하며, 레이어 구조와 아키텍처 테스트 덕분에 코드베이스를 탐색하기 쉬울 것이라고 밝혔습니다. 특히 현재 Jitsi나 BigBlueButton을 사용 중인 사람들에게 전환을 고려하려면 무엇이 필요한지 의견을 구하고 있습니다.

- GitHub: https://github.com/miroslavpejic85/mirotalk-lk
- 데모: https://lk.miro.talk

## 정리

MiroTalk LK는 기능 자체도 주목할 만하지만, 그보다 눈에 띄는 것은 두 가지 기술적 선택입니다. 하나는 번들러 없이 esbuild를 이용한 온디맨드 타입 스트리핑으로 "파일 수정 → 새로고침"만으로 개발이 끝나는 워크플로를 만든 것이고, 다른 하나는 레이어 구조와 기능 실행 순서를 npm test로 강제하는 아키텍처 테스트입니다.

- LiveKit의 Text streams, Byte streams, Data messages, Egress, Agents 같은 기본 요소만으로 채팅·파일공유·화이트보드·녹화·자막까지 구현해 별도 협업 서버를 두지 않았습니다.
- 브라우저가 요청하는 `.ts` 파일을 서버가 esbuild로 즉석 변환하고 ETag로 캐싱해, 번들러 없이도 빠른 개발 루프와 안전한 모듈 캐싱을 동시에 확보했습니다.
- 레이어(`common → infrastructure → core → features → app`)와 미팅 훅 실행 순서를 400줄 미만의 node:test로 검증해, 아키텍처 위반이나 의도치 않은 순서 변경을 CI에서 바로 잡아냅니다.
- E2EE는 URL 프래그먼트에만 키를 담아 서버에 노출되지 않게 하는 대신, 서버 측 녹화·스트리밍·자막 기능과는 양립할 수 없다는 트레이드오프를 명확히 안내합니다.

프론트엔드 개발자 입장에서는 특히 "번들러 없는 TypeScript 개발 환경"과 "아키텍처 규칙을 테스트 코드로 강제하는 방식"이 실무에 바로 참고할 만한 아이디어입니다. 복잡한 번들링 설정 없이도 타입 안정성과 빠른 개발 경험을 동시에 챙길 수 있다는 점, 그리고 코드 리뷰에 의존하지 않고 아키텍처 규칙을 자동으로 검증할 수 있다는 점은 규모가 커지는 프로젝트에서 특히 유용한 패턴입니다.

## 참고 자료

- [원문 링크](https://dev.to/miroslavpejic85/i-open-sourced-mirotalk-lk-self-hosted-video-meetings-on-livekit-in-strict-typescript-with-no-jm1)
- via Lobste.rs

## 관련 노트

- [[2026-12-17|2026-12-17 Dev Digest]]
