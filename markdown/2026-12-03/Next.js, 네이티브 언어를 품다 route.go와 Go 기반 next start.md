---
title: "Next.js, 네이티브 언어를 품다: route.go와 Go 기반 next start"
tags: [dev-digest, tech, nextjs]
type: study
tech:
  - nextjs
level: ""
created: 2026-12-03
aliases: []
---

> [!info] 원문
> [Native Languages in Next.js](https://nextjs.org/blog/native-languages-in-nextjs) · Next.js Blog

## 핵심 개념

> [!abstract]
> Next.js 16.5에서 Go를 시작으로 네이티브 언어 지원이 실험적으로 도입됐습니다. route.go 컨벤션을 통해 App Router 안에서 Go로 백엔드 라우트를 작성할 수 있고, next start 서버 자체도 Go로 재작성되고 있습니다. 벤치마크에서 route.go는 CPU 시간을 81% 줄였고, Go 기반 next start는 처리량을 4.3배 높였습니다. 이러한 변화의 배경에는 코딩 에이전트 확산으로 언어 전환 비용이 줄어든 흐름이 있습니다.

## 아티클

# Next.js, 네이티브 언어를 품다: route.go와 Go 기반 next start

Next.js는 지난 10년간 "하나의 언어, 하나의 런타임"이라는 원칙을 고수해왔습니다. UI, 서버 렌더링, API 라우트, 프록시 로직까지 모두 TypeScript/JavaScript와 Node.js 안에서 돌아갔죠. 그런데 Next.js 16.5에서 이 철학에 큰 변화가 생겼습니다. Go를 시작으로 네이티브 언어를 실험적으로 지원하기 시작한 것인데요, 새로운 App Router 컨벤션인 `route.go`와 함께 `next start` 서버를 Go로 다시 쓰는 작업의 첫 단계가 공개됐습니다. React, TypeScript, Node.js는 여전히 Next.js의 핵심이지만, 이제 백엔드 워크로드가 컴파일 언어의 이점을 누릴 수 있다면 별도 서비스나 인프라를 새로 구축하지 않고도 같은 Next.js 애플리케이션 안에서 그 코드를 작성할 수 있게 됐습니다.

## 왜 지금 네이티브 언어를 도입할까

그동안 풀스택 애플리케이션을 TypeScript 하나로 통일하는 건 대부분의 팀에게 합리적인 선택이었습니다. 고처리량 웹훅 리시버, 스트리밍 프록시, CPU 연산이 많은 데이터 파이프라인처럼 네이티브 언어가 더 빠르고 저렴했을 법한 워크로드가 있어도, 두 번째 언어를 도입하는 순간 다음과 같은 부담이 따라왔기 때문입니다.

- 별도 서비스를 만들고 유지보수해야 함
- 독립적인 빌드 파이프라인, 라우터, 배포 토폴로지를 구성해야 함
- 팀의 모든 엔지니어가 언어와 툴체인을 오가며 컨텍스트 스위칭을 해야 함

이 방정식을 바꾼 건 에이전틱 코딩의 부상입니다. Vercel에서는 코딩 에이전트가 주도한 배포 비중이 2026년 초 3%에서 11월 60%까지 늘었습니다. 첫 10억 건의 배포를 달성하는 데 10년이 걸렸던 Vercel이, 그다음 15억 건은 단 10개월 만에 쌓았습니다.

언어 전환의 비용이 사라졌을 때 어떤 일이 벌어지는지는 업계 전반에서 이미 확인되고 있습니다. Anthropic은 Claude를 활용해 트래픽이 늘어난 고처리량 Python API 경로를 Rust로 마이그레이션한 사례를 공유했는데, 요청당 CPU 사용량을 약 70% 줄이고 중간값(median) TTFT(첫 토큰까지 걸리는 시간)를 약 20% 단축했습니다.

코딩 에이전트는 TypeScript 옆에서 관용적인(idiomatic) Go 코드를 작성, 테스트, 유지보수하는 일을 쉽게 만들어 줬고, 남은 가장 큰 걸림돌은 인프라였습니다. 팀은 애플리케이션 아키텍처를 뜯어고치거나 별도 배포를 운영하지 않고도 특정 백엔드 라우트에 적합한 언어를 고를 수 있어야 합니다.

이는 Next.js 16의 자연스러운 흐름이기도 합니다. Next.js는 Rust로 작성된 Turbopack, Next.js 16.3의 TypeScript 7 기반 Go 타입체킹, Next.js 16.4의 Rust 기반 React Compiler 개선 등 빌드타임과 개발 도구를 꾸준히 네이티브 코드로 옮겨왔습니다. Next.js 16.5는 같은 원칙을 애플리케이션 런타임과 프로덕션 서버로 확장한 것입니다.

## 왜 Go를 먼저 선택했나

Go는 Next.js의 개발·프로덕션 환경 제약을 모두 잘 충족합니다.

- **빠른 증분 빌드**: Go는 `next dev`의 반복 루프를 해치지 않을 만큼 빠르게 컴파일됩니다.
- **표준 라이브러리 HTTP**: `net/http`는 안정적이고 개발자와 코딩 에이전트 모두에게 익숙하며, 별도 웹 프레임워크가 필요 없습니다.
- **정적으로 링크된 바이너리**: Go는 모든 라우트를 런타임 의존성이 없는 단일 실행 파일로 컴파일하는데, 이는 `next start`와 `output: 'standalone'`에 깔끔하게 맞아떨어집니다. Go의 내장 크로스 컴파일 기능은 향후 다양한 배포 아키텍처를 타기팅할 수 있는 길도 열어줍니다.
- **런타임 특성**: Go의 네트워킹 스택과 낮은 메모리 사용량은 애플리케이션 라우트는 물론 프로덕션 서버 자체에도 잘 어울립니다.

## route.go 사용해보기

`experimental.goRoutes`를 활성화하면 `app/` 디렉터리 어디에든 Go 표준 `net/http` 패키지를 사용하는 `route.go` 파일을 추가할 수 있습니다.

```go
// app/api/hello/route.go
package route

import (
	"encoding/json"
	"net/http"
)

func GET(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"message": "Hello from Go!"})
}
```

`route.go`는 `route.ts`와 동일한 파일 시스템 및 HTTP 메서드 컨벤션을 따릅니다.

- **HTTP 메서드**: `(w http.ResponseWriter, r *http.Request)`를 인자로 받는 최상위 `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD`, `OPTIONS` 함수를 선언합니다. `HEAD`는 `GET`으로 폴백되고, `OPTIONS`는 `Allow` 헤더를 자동 생성하며, 매칭되지 않는 메서드는 405를 반환합니다.
- **동적 라우트와 스트리밍**: `r.PathValue("id")` 또는 catch-all 세그먼트를 위한 생성된 헬퍼 `ParamValues(r, "slug")`로 동적 세그먼트를 읽을 수 있습니다. 응답은 `http.Flusher`로 스트리밍하고, `r.Context().Done()`으로 클라이언트 연결 종료를 감지합니다.
- **표준 Go 패키지**: 각 라우트 디렉터리는 일반적인 Go 패키지로 컴파일되며, 같은 디렉터리의 `.go` 파일, 로컬/internal 모듈 import, `go:embed`도 그대로 동작합니다.
- **정적 세그먼트 설정**: `route.go`에 `const MaxDuration = 30`을 선언하면 Turbopack이 애플리케이션 코드를 실행하지 않고도 이를 정적으로 파싱합니다.

`next dev`에서 Turbopack은 `route.go`와 그 하위 파일, 로컬 패키지, 모듈 메타데이터, 임베디드 에셋을 추적해서 변경된 라우트만 다시 컴파일합니다. `next build`에서는 모든 `route.go` 디렉터리를 하나의 공유 Go 실행 파일로 컴파일하므로, 프로덕션에서는 런타임에 Go 컴파일러가 필요 없이 Go 라우트 전체를 위한 단일 컴파일 프로세스가 실행됩니다.

프로덕션 워크로드를 200개 요청으로 측정한 벤치마크에서, 누적 활성 CPU 시간은 `route.ts`의 23.412초에서 `route.go`의 4.546초로 줄었습니다. CPU 시간이 81% 감소한 수치이며, 5배 이상 낮은 결과입니다. 더 자세한 내용과 예제는 route.go API 레퍼런스에서 확인할 수 있습니다.

## next start를 Go로 다시 쓰기

네이티브 라우트라고 해도 Node.js HTTP 서버 뒤에서 동작한다면, 모든 요청이 여전히 Node.js를 거쳐야 하는 문제가 남습니다. 이 작업의 일환으로 `next start` 서버 자체를 Go로 다시 쓰는 작업이 진행 중입니다.

현재 Go 기반 `next start` 서버는 `route.go`를 직접 호출하는 데 초점을 맞추고 있습니다. 이 서버가 공개 포트를 소유하고 애플리케이션의 라우트 테이블을 받아, 매칭되는 Go 요청은 Node.js를 거치지 않고 Go로 바로 전달하며, React 렌더링과 TypeScript/JavaScript 라우트는 Node.js로 포워딩합니다.

Go 기반 `next start` 서버를 테스트해보려면 프로덕션 서버를 시작할 때 `--experimental-new-server` 플래그를 넘기면 됩니다.

```
next start --experimental-new-server
```

초기 벤치마크에서 `route.go` 엔드포인트를 Node.js를 거치지 않고 Go 기반 `next start` 서버에서 직접 호출했을 때, 처리량은 초당 5,956건에서 25,818건으로 4.3배 늘었고, p99 지연 시간은 59% 줄었으며, 요청당 CPU 사용량은 37% 감소했습니다.

`route.go`를 직접 호출하는 것은 첫 단계일 뿐입니다. 현재 Node.js가 여전히 처리하는 요청들(`route.ts` 핸들러, 동적 페이지, `public/` 에셋)은 추가 프록시 홉을 거치고 있습니다. 팀은 성능 개선보다 정확성을 우선시해서 기존 `next start` 동작과의 완전한 호환성을 유지하는 데 집중하고 있습니다. 최종 목표는 `next start`를 완전히 Go로 다시 써서 라우팅, 정적 에셋 서빙, ISR, 캐싱까지 모두 넘겨받는 것으로, Go 라우트를 쓰지 않는 셀프 호스팅 Next.js 애플리케이션도 서버 오버헤드 감소의 혜택을 보게 하려는 것입니다.

## 셀프 호스팅과 어댑터 API

네이티브 언어 지원은 오픈소스 Next.js와 이식 가능한 배포를 중심으로 설계되었습니다.

- **셀프 호스팅**: `route.go`와 Go 기반 `next start` 서버는 `next start`, `output: 'standalone'`과 함께 동작합니다. standalone 빌드는 컴파일된 Go 실행 파일을 권한까지 그대로 복사하므로, 프로덕션 환경에 Go 툴체인을 따로 설치할 필요가 없습니다.
- **어댑터 API**: Next.js 16.2에서 도입된 안정화된 어댑터 API를 기반으로, 어떤 호스팅 제공업체든 `route.go`를 네이티브로 실행할 수 있도록 네이티브 런타임 지원을 어댑터 계약(adapter contract)에 직접 설계해 넣고 있습니다. 네이티브 런타임을 위한 정확한 어댑터 API는 아직 확정되지 않았고, `route.go`가 stable로 전환되기 전에 마무리될 예정입니다.

## 시작하는 법

`next.config.ts`에서 `experimental.goRoutes`를 활성화합니다.

```ts
// next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    goRoutes: true,
  },
};

export default nextConfig;
```

PATH에 Go 1.24 이상을 설치한 다음 `app/api/hello/route.go`를 추가하면 됩니다.

현재 실험 단계의 요구사항과 제약은 다음과 같습니다.

- Turbopack이 필요합니다 (Webpack은 지원되지 않습니다).
- Go 라우트는 항상 동적으로 실행되며, ISR, `generateStaticParams`, `output: 'export'`를 지원하지 않습니다.
- React 렌더링, Server Actions, TypeScript/JavaScript 라우트는 계속 Node.js에서 실행됩니다.
- 빌드는 빌드 호스트의 OS와 아키텍처에 맞춰 CGO를 비활성화한 상태로 컴파일됩니다.

## 앞으로의 계획

`route.go`와 초기 버전의 Go 기반 `next start` 서버는 Next.js 네이티브 언어 지원을 향한 첫걸음일 뿐입니다. 앞으로 프레임워크 내 네이티브 통합을 더 깊이 있게 다듬고, Go를 넘어 Rust 같은 다른 네이티브 언어로도 확장할 계획입니다. 동시에 `next start`의 Go 재작성 작업을 계속 이어가고, 어댑터 API를 위한 네이티브 런타임 계약도 확정할 예정입니다. 의견은 GitHub Discussions에, 버그는 GitHub Issues에 남기면 됩니다.

## 정리

Next.js 16.5는 "하나의 언어, 하나의 런타임"이라는 10년 묵은 원칙에 균열을 내며, Go를 시작으로 네이티브 언어를 애플리케이션 코드와 프로덕션 서버에 끌어들이고 있습니다. 핵심은 세 가지입니다. 첫째, `route.go`라는 새로운 컨벤션으로 CPU 집약적인 백엔드 라우트를 Go로 작성하면서도 같은 App Router 구조 안에 머무를 수 있다는 점(벤치마크상 CPU 시간 81% 감소). 둘째, `next start` 서버를 Go로 다시 써서 Go 라우트 요청이 Node.js를 거치지 않고 직접 처리되도록 만들어 처리량을 4.3배 끌어올렸다는 점. 셋째, 이 모든 변화의 배경에는 코딩 에이전트의 확산이 있다는 점으로, 여러 언어를 오가는 컨텍스트 스위칭 비용이 줄어들면서 적재적소에 맞는 언어를 선택하는 장벽이 낮아졌습니다. 아직 실험 단계이고 ISR·정적 export 미지원, Webpack 미지원 등 제약이 남아있지만, 고처리량 라우트나 CPU 바운드 워크로드를 가진 팀이라면 `experimental.goRoutes`를 눈여겨볼 만합니다.

## 참고 자료

- [원문 링크](https://nextjs.org/blog/native-languages-in-nextjs)
- via Next.js Blog

## 관련 노트

- [[2026-12-03|2026-12-03 Dev Digest]]
