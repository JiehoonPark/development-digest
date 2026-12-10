---
title: "Node.js 27.0.0-alpha.0.3.0 릴리스: 암호화 진단 채널과 TLS 그룹 제어 API 추가"
tags: [dev-digest, tech, nodejs]
type: study
tech:
  - nodejs
level: ""
created: 2026-12-10
aliases: []
---

> [!info] 원문
> [Node.js 27.0.0-alpha.0.3.0 (Alpha)](https://nodejs.org/en/blog/release/v27.0.0-alpha.0.3.0) · Node.js Blog

## 핵심 개념

> [!abstract]
> Node.js 27.0.0-alpha.0.3.0 알파 릴리스가 공개되었습니다. 비대칭 암호 연산과 TLS 핸드셰이크를 위한 diagnostics channel, tls.getGroups()와 --tls-groups 옵션 등 포스트 퀀텀 암호 대비 기능이 추가되었고, http server.close() 타임아웃, 'sendingHeaders' 이벤트 등 서버 제어 API도 신설되었습니다. OpenSSL 4.1.1을 포함한 다수의 의존성 업데이트와 비공개 보안 패치도 함께 포함되어 있습니다.

## 아티클

Node.js 공식 블로그에 27.0.0-alpha.0.3.0 (Alpha) 릴리스 노트가 올라왔습니다. 아직 알파 단계이긴 하지만, 다음 메이저 버전에서 어떤 기능들이 추가되고 어떤 내부 수정이 이루어지고 있는지 미리 가늠해볼 수 있는 자료인데요. 이번 릴리스에는 암호화 진단, HTTP/TLS 관련 신규 API, 그리고 다수의 버그 수정과 의존성 업데이트가 포함되어 있습니다.

## crypto / tls: 진단 채널과 포스트 퀀텀 암호 지원 강화

이번 릴리스에서 가장 눈에 띄는 변화는 암호화 관련 진단 기능의 대폭 확충입니다.

- **crypto**: 비대칭 암호 연산(asymmetric operations)을 위한 diagnostics channel이 추가되었습니다(#68038). 이를 통해 RSA, EC 등 비대칭 키 연산이 발생할 때 애플리케이션 레벨에서 모니터링과 감사(auditing)가 가능해집니다.
- **tls**: TLS 핸드셰이크와 컨텍스트 생성 과정에 대한 diagnostics channel도 함께 추가되었습니다(#68038). 전통적인 암호 방식뿐 아니라 포스트 퀀텀 암호(post-quantum crypto) 사용 현황까지 감사할 수 있도록 관련 문서도 함께 정리되었습니다.
- **tls**: `tlsSocket.getNegotiatedGroup()`과 `tls.getGroups()`가 추가되어, 협상된 키 교환 그룹(negotiated group)을 조회할 수 있습니다(#67994, #67992). 더불어 `--tls-groups` 커맨드라인 옵션을 통해 사용할 그룹을 직접 지정할 수도 있습니다(#67993).

이 변화들은 커밋 로그에서도 확인되는 DTLS 1.3 지원 강화(`verifyPeerCertificate`에서 DTLS 1.3 PSK 수용, #67837)와 맞물려, Node.js가 최신 암호 표준과 포스트 퀀텀 전환에 대비하고 있다는 신호로 읽힙니다.

## http / http2: 서버 종료와 헤더 조작 제어 강화

HTTP 서버 운영과 관련된 실용적인 API들도 다수 추가되었습니다.

- **http**: `server.close()`에 `timeout` 옵션이 추가되어(#67851), 서버 종료 시 대기 시간을 명시적으로 제어할 수 있습니다.
- **http**: 응답 헤더를 전송하기 직전에 개입할 수 있는 `'sendingHeaders'` 이벤트가 신설되었습니다(#63996). 리스너 호출 타이밍에 대한 문서도 함께 보강되었습니다(#67969).
- **http2**: compat request(즉 `Http2ServerRequest`)에 `AbortSignal`을 전달할 수 있게 되었습니다(#67774). 이 외에도 idle 세션을 가진 cleartext 서버에서 `await using` 처리 버그 수정, 요청 타임아웃 시 compat stream을 제대로 destroy하지 않던 문제 등 안정성 개선 커밋이 여럿 포함되어 있습니다.

## net / fs / esm: 네트워크 보안 범위 확대와 ESM 기능 승격

- **net**: `BlockList.PRIVATE_RANGES`에 `0.0.0.0/8`과 `::/128`이 추가되어(#65204), SSRF 방어 등에 활용되는 사설 IP 대역 목록이 더 넓어졌습니다. 또한 파이프(named pipe) 연결의 피어 이름을 노출하는 기능도 추가되었습니다(#67402).
- **fs**: `Stats.isStats()` 정적 메서드가 추가되어(#67716), 임의 객체가 `fs.Stats` 인스턴스인지 안전하게 판별할 수 있게 되었습니다.
- **esm**: 실험적 기능이었던 `--experimental-import-text` 플래그가 제거(unflag)되었습니다(#67778). 즉 더 이상 플래그 없이 기본적으로 사용 가능한 기능으로 승격되었습니다.
- **url**: 실험적 기능으로 `URLPatternList`가 추가되었습니다(#67807).

## src / v8: 네이티브 레벨 개선

네이티브 애드온 및 진단 도구를 다루는 개발자를 위한 변경도 포함되어 있습니다.

- `node --run`으로 실행한 스크립트에 시그널을 포워딩하는 기능(#67736), `node_report`의 스택 트레이스에 마지막 프레임이 누락되던 문제 수정(#67715), 내부 스택 프레임을 숨기는 옵션 추가(#67715) 등 진단/리포팅 관련 개선이 이루어졌습니다.
- 네이티브 애드온 작성자를 위해 `Environment`를 인자로 받는 `MakeCallback()`이 추가되었습니다(#66510).
- **v8**: 힙 프로파일링에 샘플링 간격을 지정할 수 있는 `setSampleInterval`이 추가되었습니다(#67626).

## 의존성 업데이트

이번 릴리스에는 다음과 같은 번들 의존성 업데이트가 포함되어 있습니다.

- OpenSSL이 **openssl-4.1.1**로 업그레이드되었습니다(#67949).
- zlib → 1.4(두 차례 업데이트, #67858, #68032)
- simdjson → 5.3.0, 5.4.1 (#67860, #68034)
- libffi → 3.8.2, 3.8.3 (#67859, #68033)
- undici → 8.14.0, 8.14.1 (#67862, #68014)
- llhttp → 9.5.0 (#68035)
- corepack → 0.37.0 (#68030)
- googletest 업데이트 (#68031)

## 그 외 주목할 만한 수정 사항

`nodejs-private` 저장소를 통해 비공개로 처리된 보안 관련 수정 커밋도 다수 포함되어 있습니다. HTTP 프록시 URL에서 자격 증명을 redact 처리하는 수정(#1071), HTTP2에서 인플라이트 읽기 중 FileHandle을 살아있게 유지하는 수정(#1067), GOAWAY 전송 후 종료를 감지하는 수정(#1073), HTTPS에서 요청별 identity check 재사용을 방지하는 수정(#1058) 등이 대표적입니다. 이 외에도 DNS 쿼리가 permission audit 모드에서 임의로 거부되지 않도록 수정(#67905), X.509 인증서의 AKI/SKI 생성 시 빈 입력을 일관되게 거부하도록 한 수정(#67781) 등 다양한 안정성·보안 개선이 포함되어 있습니다.

문서 측면에서는 `tls.rootCertificates`가 deprecated 처리되었고(#67827), 처음 기여하는 컨트리뷰터는 PR을 한 번에 하나씩만 올리도록 안내하는 문서 정책이 추가되는 등(#68008, #67275) 프로젝트 운영 관련 변화도 눈에 띕니다.

## 정리

- 이번 알파 릴리스는 **암호화 진단(diagnostics channel)**과 **TLS 그룹 제어 API**를 중심으로, 암호화 사용 현황을 감사하고 포스트 퀀텀 전환에 대비하는 기능이 강화되었습니다.
- HTTP/HTTP2 서버 운영 측면에서는 `server.close()` 타임아웃, `'sendingHeaders'` 이벤트, compat request의 AbortSignal 지원 등 실무에서 바로 쓸 수 있는 세밀한 제어 API가 추가되었습니다.
- `BlockList.PRIVATE_RANGES` 확장이나 `Stats.isStats()` 같은 작은 유틸리티성 추가도 있어, 보안 설정이나 타입 체크 코드를 작성할 때 참고할 만합니다.
- OpenSSL 4.1.1을 비롯해 zlib, undici, llhttp 등 핵심 의존성이 다수 업데이트되었고, 비공개 보안 패치도 여러 건 포함되어 있어 안정성 측면에서도 의미 있는 릴리스입니다.
- 다만 알파 버전인 만큼 API가 아직 변경될 수 있으며, 프로덕션 도입보다는 신규 기능 트렌드 파악과 사전 테스트 용도로 참고하는 것이 적절합니다.

## 참고 자료

- [원문 링크](https://nodejs.org/en/blog/release/v27.0.0-alpha.0.3.0)
- via Node.js Blog

## 관련 노트

- [[2026-12-10|2026-12-10 Dev Digest]]
