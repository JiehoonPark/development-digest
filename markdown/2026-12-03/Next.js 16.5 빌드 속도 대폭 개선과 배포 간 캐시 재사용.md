---
title: "Next.js 16.5: 빌드 속도 대폭 개선과 배포 간 캐시 재사용"
tags: [dev-digest, tech, nextjs]
type: study
tech:
  - nextjs
level: ""
created: 2026-12-03
aliases: []
---

> [!info] 원문
> [Next.js 16.5](https://nextjs.org/blog/next-16-5) · Next.js Blog

## 핵심 개념

> [!abstract]
> Next.js 16.5는 Turbopack 빌드 속도를 콜드 컴파일 기준 약 4.2배 끌어올리고 메모리와 디스크 캐시 사용량을 크게 줄였습니다. 'use cache: remote' 함수는 코드가 바뀌지 않으면 배포 간 캐시를 재사용할 수 있고, next build --analyze로 빌드 중 번들 리포트를 바로 생성할 수 있습니다. 이 외에 링크별 네비게이션 프리페칭, CI 자동 업그레이드, 실험적 Go Route Handler와 이미지 최적화 Safe Mode도 함께 추가됐습니다.

## 아티클

# Next.js 16.5: 빌드 속도 대폭 개선과 배포 간 캐시 재사용

Next.js 16.5가 공개됐습니다. 이번 릴리스의 핵심은 Turbopack 프로덕션 빌드 속도 개선, 변경되지 않은 리모트 캐시를 배포 간에 재사용하는 기능, 번들 분석 및 Partial Prefetching 개선입니다. 특히 에이전틱 개발 환경에서 한 컴퓨터로 여러 Next.js 서버를 동시에 돌리는 워크플로우가 늘어나면서, 빌드 성능 자체를 끌어올리는 데 공을 들인 흔적이 보입니다.

## Turbopack 빌드 속도 개선

한 개발자가 여러 에이전트를 동원해 동시에 수십 개의 Next.js 서버를 돌리는 작업 방식이 늘어나면서, Next.js 팀은 다음 세 가지에 집중해 Turbopack 빌드 성능을 개선했습니다.

- 빌드 중 가용 CPU 코어를 더 잘 활용하기
- 수천 개의 라우트로 스케일되도록 보장하기
- 메모리와 디스크 공간 오버헤드를 줄여 빌드 컨테이너 제한 안에 들어가게 하기

Vercel 대시보드를 30코어, 60GB 빌드 머신에서 벤치마크한 결과는 다음과 같습니다.

콜드 스타트 컴파일 시간은 16.4.6 대비 16.5.0에서 약 4.2배 빨라졌습니다(183초 → 44초). 콜드 체크아웃으로 작업하는 경우가 많은 에이전트 환경에 특히 유리한 결과입니다. 웜 캐시 상태에서는 약 2.7배 빨라졌습니다(12.0초 → 4.4초).

전체 프로덕션 빌드 역시 개선 폭이 컸습니다. 콜드 빌드는 325초에서 159초로 약 2.0배, 웜 빌드는 134초에서 107초로 약 1.3배 단축됐습니다.

메모리와 디스크 사용량도 함께 줄었습니다.

- 콜드 캐시 컴파일 시 피크 메모리: 24.1GB → 15.0GB (38% 감소)
- 웜 캐시 컴파일 시 피크 메모리: 8.2GB → 5.9GB (28% 감소)
- 디스크 상의 캐시 크기: 2.96GB → 2.56GB (14% 감소)

nextjs.org를 포함한 다른 5개 Vercel 앱에서도 피크 메모리는 6%~27%, 디스크 캐시 크기는 최대 23%까지 줄어드는 결과가 나왔습니다.

## 배포 간 캐시 재사용 (Cross-deployment caching)

기존에는 새 버전을 배포할 때마다 `'use cache: remote'`를 사용하는 모든 함수의 캐시가 사실상 초기화됐습니다. Next.js가 각 함수의 캐시 키에 빌드/배포 ID를 포함시켜, 코드나 의존성이 바뀌었을 때 오래된 데이터가 반환되는 걸 막았기 때문입니다.

예를 들어 다음과 같은 `getProduct` 함수가 있다고 해보겠습니다.

```tsx
// app/catalog/data.ts
import { db } from "@/lib/db";

export async function getProduct(id: string) {
  "use cache: remote";
  return db.product.findUnique({ where: { id } });
}
```

이 함수와 무관한 페이지를 수정하고 재배포하더라도, 새 배포에서 이 함수가 처음 실행될 때는 다시 DB를 조회해야 했습니다.

16.5는 이 문제를 해결합니다. `'use cache: remote'`를 쓰는 함수는 이제 배포 간에 캐시 엔트리를 재사용할 수 있습니다. Turbopack이 캐시 대상 함수와 그 의존성을 스캔해서, 함수 자체·의존하는 코드·읽어들이는 환경값을 기준으로 캐시 키를 생성합니다.

무관한 변경 후 재배포했을 때 `getProduct`의 코드와 의존성이 바뀌지 않았다면, 새 배포는 이전 배포의 캐시 엔트리를 그대로 재사용할 수 있습니다. 엔트리는 기존처럼 그대로 만료·재검증되며, 함수가 참조하는 import 체인이나 환경값이 바뀌면 캐시 재사용은 중단됩니다.

다만 Turbopack이 함수의 의존성을 전부 파악할 수 없는 경우—예를 들어 `process.env[variable]`이나 `parseConfig(process.env)`처럼 `process.env`에 동적으로 접근하는 경우—에는 이전처럼 배포별 전용 키로 되돌아갑니다.

## 빌드 중 번들 리포트 생성

Next.js Bundle Analyzer는 덩치 큰 의존성을 추적해 번들 크기를 최적화하는 데 도움을 줍니다. 기존에는 다음 명령으로 번들 리포트를 디스크에 생성했습니다.

```bash
npx next analyze --output
```

이 리포트는 `.next/diagnostics/analyze`에 기록되며, CI 빌드에서 번들 변화를 추적하는 용도로 쓸 수 있었습니다.

16.5부터는 `--analyze` 옵션으로 일반 프로덕션 빌드 중에 바로 리포트를 생성할 수 있습니다.

```bash
npx next build --analyze
```

이렇게 하면 앱을 두 번 컴파일할 필요가 없어지고, 번들 리포트에 표시되는 JavaScript·CSS·소스맵이 실제 프로덕션 배포본과 정확히 일치한다는 점도 보장됩니다.

## 디스크 캐시 자동 정리

Next.js 16.4에서는 `turbopackGc` 플래그로 긴 개발 세션 동안 쌓이는 불필요한 컴파일 작업물을 정리하는 실험적 가비지 컬렉터를 도입한 바 있습니다. 16.5부터는 이 기능이 모든 앱에서 기본값으로 활성화됩니다. 가비지 컬렉션이 켜지면 Turbopack 캐시는 변경 횟수가 아니라 애플리케이션 크기에 비례해서만 커지기 때문에, 리빌드 시 속도를 빠르게 유지할 수 있습니다.

## 링크 단위 네비게이션 프리페칭

16.4에서는 `navigation()` API가 도입됐습니다. 이 API를 쓰면 실제 네비게이션이 발생하기 전까지 부수적인 콘텐츠가 렌더링되지 않도록 프리페치 대상에서 제외할 수 있습니다. 16.4 블로그 포스트의 예시는 받은편지함(Inbox)을 프리페치할 때 이메일의 답장 스레드는 렌더링하지 않도록 제외하는 패턴이었습니다.

```tsx
import { navigation } from 'next/cache';

async function Message({ id }) {
  const message = await getMessage(id);
  return (
    <>
      <p>{message.subject}</p>
      <div>{message.body}</div>
      <Suspense fallback={<Spinner />}>
        <Thread id={id} />
      </Suspense>
    </>
  );
}

async function Thread({ id }) {
  await navigation(); // Exclude Threads from being prefetched
  const thread = await getThread(id);
  return (
    <>
      {thread.map((message) => (
        <div key={message.id}>{message.body}</div>
      ))}
    </>
  );
}
```

이 덕분에 Inbox는 모든 메시지의 스레드를 완전히 로드하지 않고도 프리페치된 링크들을 렌더링할 수 있었습니다.

```tsx
<nav>
  {messages.map((message) => (
    <Link
      href={`/message/${message.id}`}
      key={message.id}
      prefetch
    >
      {message.subject}
    </Link>
  ))}
</nav>
```

하지만 사용자가 다음에 클릭할 가능성이 매우 높은 특정 링크가 있다면, `await navigation()` 뒤에 가려진 콘텐츠까지 포함해서 더 적극적으로 프리페치하고 싶을 수 있습니다. 이메일 앱 예시라면, 긴 링크 목록에 섞여있지 않은 "다음 읽지 않은 메일" 버튼이 메시지와 스레드 전체를 함께 프리페치할 좋은 후보입니다.

16.5에서는 `<Link prefetch='navigation'>`을 사용해, `await navigation()`으로 지연되던 콘텐츠까지 포함한 대상 페이지의 모든 캐시 콘텐츠를 프리페치할 수 있습니다.

```tsx
<Link href="/message/42" prefetch="navigation">
  Next unread
</Link>
```

"다음 읽지 않은 메일" 링크가 뷰포트에 들어오는 순간 Next.js가 전체 스레드를 프리페치하므로, 사용자가 실제로 클릭할 때는 모든 콘텐츠가 이미 준비돼 있습니다.

## CI에서 앱 자동 업그레이드

`next upgrade --agent`는 필요할 때 코딩 에이전트가 앱을 업그레이드해주는 명령입니다. 16.5에서는 이 업그레이드를 GitHub Actions로 스케줄링해서 CI에서 주기적으로 실행할 수 있게 됐습니다.

```bash
npx next@canary upgrade --ci
```

이 명령을 실행하면 어떤 업그레이드를 확인할지(보안 권고사항만, 또는 모든 새 안정 버전), 어떤 호스티드 에이전트를 쓸지(Codex 또는 Claude Code, OpenAI·Anthropic API 키나 Vercel AI Gateway 키, 혹은 Claude 구독)를 물어봅니다. 그런 다음 워크플로우 파일을 추가하고 자격증명을 레포지토리 시크릿으로 저장하도록 돕는 PR을 엽니다.

이 워크플로우가 머지되면 매일 새 릴리스가 나왔는지 확인하고, 정책에 맞는 업데이트가 있으면 에이전트가 앱을 업그레이드해 리뷰용 PR을 생성합니다. 코딩 에이전트에게 직접 `next upgrade --ci`를 실행해 달라고 요청할 수도 있는데, 이 경우 에이전트가 합리적인 기본값을 골라 별도 프롬프트 없이 설정 PR을 엽니다.

## 실험적 기능

### Go Route Handlers

Next.js 16.5는 실험적으로 네이티브 Route Handler 지원을 도입했으며, 첫 대상 언어는 Go입니다. App Router 어디든 TypeScript 라우트와 나란히 `route.go` 파일을 추가하면, Turbopack이 이를 네이티브 실행 파일로 컴파일해 해당 라우트 경로에서 서빙하고, 앱의 나머지 부분은 TypeScript로 그대로 유지됩니다.

Go 1.24 이상을 설치하고, Turbopack을 사용하는 프로젝트에서 `goRoutes`를 활성화합니다.

```tsx
// next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    goRoutes: true,
  },
};

export default nextConfig;
```

그다음 `GET /api/hello`를 처리하는 `route.go` 파일을 추가합니다.

```go
// app/api/hello/route.go
package route

import (
	"fmt"
	"net/http"
)

func GET(w http.ResponseWriter, r *http.Request) {
	fmt.Fprintln(w, "Hello from Go!")
}
```

`next dev`를 실행하고 `/api/hello`를 열면 "Hello from Go!"가 표시됩니다. 핸들러를 수정하면 Turbopack이 자동으로 재컴파일합니다.

### 이미지 최적화 Safe Mode

Next.js 팀은 보안 관련 블로그 포스트에서 다룬 것처럼, 이미지 최적화의 대안 구현을 작업해왔습니다. 이번에 추가된 새 이미지 최적화 모드는 메모리 안전한 이미지 디코더, 프로세스 격리, Linux seccomp 샌드박싱을 조합해 신뢰할 수 없는 이미지를 처리할 때의 위험을 줄입니다.

```tsx
// next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    imgOptSafeMode: true,
  },
};

export default nextConfig;
```

단, Vercel처럼 배포 플랫폼이 자체 이미지 최적화 서비스를 제공하는 경우에는 이미 유사한 보호 및 완화 조치가 적용돼 있기 때문에 프로덕션에서 이 옵션이 무시될 수 있습니다.

## 정리

Next.js 16.5는 눈에 보이는 신규 기능보다 빌드 인프라 자체의 체감 성능 개선에 방점이 찍힌 릴리스입니다.

- **Turbopack 빌드 속도**: 콜드 컴파일 약 4.2배, 콜드 프로덕션 빌드 약 2.0배 빨라졌고, 메모리는 최대 38%, 디스크 캐시는 14% 줄었습니다. 에이전트가 깨끗한 체크아웃에서 반복적으로 빌드를 돌리는 워크플로우에 특히 효과가 큽니다.
- **`'use cache: remote'` 배포 간 재사용**: 코드와 의존성이 바뀌지 않은 캐시 함수는 재배포 후에도 캐시를 그대로 쓸 수 있어, 불필요한 재검증 비용을 줄여줍니다.
- **`next build --analyze`**: 별도 컴파일 없이 프로덕션 빌드 과정에서 바로 번들 리포트를 생성해, 실제 배포본과 정확히 일치하는 분석 결과를 얻을 수 있습니다.
- **`<Link prefetch="navigation">`**: 클릭 가능성이 높은 특정 링크에 한해 `navigation()`으로 지연된 콘텐츠까지 적극적으로 프리페치할 수 있습니다.
- **`next upgrade --ci`와 실험적 Go Route Handlers, 이미지 Safe Mode**: CI 기반 자동 업그레이드, TypeScript 라우트와 공존하는 네이티브 Go 핸들러, 신뢰할 수 없는 이미지 처리를 위한 샌드박싱 등 운영·보안 측면의 실험적 기능들도 함께 소개됐습니다.

빌드 시간과 메모리 사용량에 민감한 대규모 프로젝트나 에이전트 기반 멀티 프로젝트 워크플로우를 운영 중이라면, `next@latest`로 업그레이드해 체감 성능 변화를 확인해볼 만합니다.

## 참고 자료

- [원문 링크](https://nextjs.org/blog/next-16-5)
- via Next.js Blog

## 관련 노트

- [[2026-12-03|2026-12-03 Dev Digest]]
