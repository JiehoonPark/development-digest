---
title: "Cloudflare CLI (cf) 1.0 정식 출시, Wrangler를 대체하는 통합 CLI"
tags: [dev-digest, tech, vite]
type: study
tech:
  - vite
level: ""
created: 2026-12-09
aliases: []
---

> [!info] 원문
> [Cloudflare CLI (cf) 1.0 is now generally available](https://developers.cloudflare.com/changelog/post/2026-12-08-general-availability/) · Hacker News (Top)

## 핵심 개념

> [!abstract]
> Cloudflare가 자사 플랫폼 전체를 아우르는 통합 CLI 'cf' 1.0을 정식 출시했습니다. 2,900개 이상의 API 명령어를 하나의 CLI로 제공하며, JSON 기반 stdout/stderr 분리와 --dry-run 지원으로 사람과 코딩 에이전트 모두를 겨냥했습니다. wrangler.toml 대신 타입 체크되는 cloudflare.config.ts를 쓰고, Vite 8과 Rolldown 기반 빌드, 표준 Build Output(v1)을 통한 CI 최적화, 그리고 cf migrate 한 번으로 끝나는 Wrangler 마이그레이션이 핵심 변화입니다.

## 아티클

Cloudflare가 자사 플랫폼 전체를 다루는 통합 CLI 도구 `cf` 1.0을 정식 출시했습니다. 기존에는 Workers 배포에 `wrangler`를, 그 외 API 조작에는 대시보드나 개별 API 호출을 사용해야 했는데요, `cf`는 이를 하나의 CLI로 통합하면서 사람뿐 아니라 코딩 에이전트도 함께 쓸 수 있도록 설계됐습니다. 이번 글에서는 `cf` 1.0의 핵심 기능과 설정 파일 변화, 빌드 파이프라인, 마이그레이션 방법, 그리고 release candidate에서 넘어올 때 주의할 breaking change까지 정리합니다.

## 설치 및 업데이트

`cf`는 이제 모든 신규·기존 Cloudflare 프로젝트에 권장되는 기본 CLI입니다. npm, yarn, pnpm 어디서든 설치할 수 있습니다.

```
npm install --global cf@latest
yarn global add cf@latest
pnpm add --global cf@latest
```

이미 최근 release candidate를 설치해둔 상태라면 `cf self-update` 한 번으로 제자리 업데이트가 가능합니다.

## 사람과 에이전트를 함께 겨냥한 하나의 CLI

`cf`는 Cloudflare API 스키마로부터 직접 생성된 2,900개 이상의 명령어를 하나의 일관된 인터페이스로 제공합니다. 모든 API 명령은 구조화된 JSON을 표준 출력(stdout)에 쓰고, 프롬프트·진행 상황·페이지네이션 메타데이터는 표준 에러(stderr)로 보내기 때문에 대화형 터미널, 셸 파이프라인, 코딩 에이전트 환경 모두에서 동일하게 동작합니다. 또한 모든 API 명령은 `--dry-run`을 지원해 실제 요청을 보내기 전에 미리 확인할 수 있습니다.

수천 개 명령어를 외우거나 문서를 찾아 브라우저를 오갈 필요도 없습니다:

```
# Find the right command locally from a plain-language task (no login required)
cf cli search "create a DNS record"

# Inspect the exact API path, parameters, and body fields for a generated command
cf schema dns records create

# Search live Cloudflare documentation from the terminal
cf docs search "proxy a DNS record"

# Pipe structured JSON directly to jq
cf zones list | jq -r '.[].name'
```

## 타입이 붙은 프로그래머블 설정, cloudflare.config.ts

`wrangler.jsonc`나 `wrangler.toml`에서 `cloudflare.config.ts`로 넘어오는 것이 저장소 구조상 가장 큰 변화이면서, 동시에 가장 큰 이득이라고 설명합니다.

- **에디터와 에이전트 모두를 위한 타입 체크**: 배포 전에 에디터 자동완성과 TypeScript 검증이 잘못된 필드, 오타, 옵션 불일치를 잡아주고, 코딩 에이전트의 language server에서도 동일하게 작동합니다.
- **바인딩 타입 추론**: `with { type: "cf-worker" }` 구문으로 Worker 엔트리포인트를 임포트하면 설정이 Worker 타입과 직접 연결됩니다.
- **실제 TypeScript 로직 사용 가능**: 별도 설정 파일이나 커스텀 템플릿 스크립트 대신 import, 헬퍼 함수, 환경 변수, 비동기 값을 그대로 쓸 수 있습니다.
- **중복 env 블록 대신 mode 분기**: 하나의 함수 안에서 `mode`와 `isPreview`로 분기해 staging, production, Preview 오버라이드를 깔끔하게 처리합니다.

```ts
import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig(({ mode, isPreview }) => {
  const isStaging = mode === "staging";
  return {
    worker: {
      name: isStaging ? "api-staging" : "api",
      entrypoint,
      compatibilityDate: "2026-12-08",
      // Inferred in your Worker as env.DB: D1Database and env.LOG_LEVEL: "debug" | "info"
      env: {
        DB: bindings.d1({
          id: isStaging ? "<STAGING_DB_ID>" : "<PROD_DB_ID>",
        }),
        LOG_LEVEL: bindings.text(isPreview ? "debug" : "info"),
      },
    },
  };
});
```

## Vite, Vite+, Build Output v1로 빌드하고 배포하기

`cf`는 기존 프로젝트가 당장 빌드 파이프라인을 다시 짜지 않아도 되도록, 프로젝트 생성·로컬 개발·빌드·배포를 하나로 연결합니다.

- **기본값은 Vite와 Rolldown**: `cf`는 Cloudflare Vite plugin 2.0(이번에 함께 정식 출시)과 통합되며, 이는 Vite 8과 Rust 기반 번들러 Rolldown을 기반으로 합니다. Rolldown 자체 벤치마크 기준 Rollup 대비 10~30배 빠릅니다. 이를 통해 Wrangler 의존 없이 HMR, 자동 타입 생성, Vite 생태계 호환성을 그대로 누릴 수 있습니다. 기존 Worker가 Vite를 쓰지 않는다면 `cf`는 Wrangler의 번들러(esbuild)를 사용해 지금 쓰던 도구 그대로 빌드합니다.
- **cf init으로 프로젝트 스캐폴딩**: `cf init my-worker`를 실행하면 Vite, 포매팅, 린팅, 타입 체크, Workers 런타임에서 실행되는 테스트까지 묶은 Vite+ 기반 Worker가 생성됩니다. 기존 앱에서 `cf init .`을 실행하면 지원되는 프레임워크를 감지해 자동으로 Cloudflare용 설정을 추가합니다.
- **한 번 빌드하고 재빌드 없이 배포하는 더 빠른 CI**: `cf build`는 표준화된 빌드 산출물을 `.cloudflare/output/v1/`에 기록하고, `cf deploy`, `cf previews deploy`, `cf workers versions create`, `cf workers triggers deploy`가 `--prebuilt` 옵션으로 이를 그대로 소비합니다. 덕분에 CI 파이프라인은 한 번만 빌드하고 동일한 산출물을 그대로 배포할 수 있습니다.

```
cf init my-worker
cd my-worker
cf dev

# In CI: build once, validate without credentials, then deploy the exact artifact
cf build
cf deploy --prebuilt --dry-run
cf deploy --prebuilt
```

## 기존 Wrangler 프로젝트 마이그레이션

Wrangler에서 넘어오는 작업은 명령어 하나로 끝납니다. 먼저 변경 사항을 미리 보고, 프로젝트 디렉터리에서 실제 마이그레이션을 실행하면 됩니다.

```
cf migrate --dry-run
cf migrate
```

`cf migrate`는 Wrangler 설정 파일을 `cloudflare.config.ts`로 변환하면서 Worker 이름, 바인딩, 리소스 ID, 라우트, 트리거를 그대로 유지하고, 프레임워크가 감지되면 프로젝트 셋업을 실행하며, 수동으로 마무리해야 할 남은 단계를 목록으로 안내합니다.

코딩 에이전트로 마이그레이션하고 싶다면 아래 프롬프트를 붙여넣어 `package.json` 스크립트나 TODO 코멘트 같은 후속 작업까지 처리하게 할 수 있습니다.

```
Migrate this project from Wrangler to the Cloudflare CLI (cf):
1. Run `cf migrate --dry-run` to inspect the planned changes, then run `cf migrate`.
2. Read the migration output and resolve every TODO comment in `cloudflare.config.ts` (refer to https://developers.cloudflare.com/cf/wrangler/migrate/ for any manual steps).
3. Update `package.json` scripts and CI workflows that call `wrangler dev`, `wrangler deploy`, or `wrangler types` to use `cf`.
4. Verify the migration with `cf build` and `cf deploy --dry-run`.
```

## 새로운 Cloudflare API 문서

`cf` 1.0과 함께 새로운 Cloudflare API 문서도 공개됐습니다. 업데이트된 API 레퍼런스는 로딩 속도가 빨라졌고, 모든 API 엔드포인트마다 대응되는 `cf` CLI 명령어를 함께 문서화하고 있습니다.

## Release candidate/beta에서 업그레이드할 때 주의할 점

`1.0.0-rc.1` 이전 버전에서 업그레이드한다면 다음 breaking change를 확인해야 합니다.

- **배포 시 계정 불일치 방지**: `cf deploy`, `cf previews deploy`, `cf workers versions create`, `cf workers triggers deploy`는 `CLOUDFLARE_ACCOUNT_ID`가 Build Output에 기록된 `accountId`와 다르면 API 요청을 보내기 전에 실패합니다. `CLOUDFLARE_ACCOUNT_ID`를 제거하거나 맞추거나, `cloudflare.config.ts`의 `accountId`를 수정 후 재빌드하세요.
- **cf migrate 옵션 변경**: 기본 경로가 아닌 Wrangler 설정 파일을 지정할 때는 positional argument 대신 `--wrangler-config <PATH>`를 사용합니다. `--bundler`와 `--no-install` 플래그는 제거됐습니다.
- **cf init workers 제거**: Worker 프로젝트 초기화는 `cf init`을 직접 사용합니다.
- **cf self-update**: `cf update`가 `cf self-update`로 이름이 바뀌었습니다(`cf update`는 숨김 호환 별칭으로 남아 있습니다).
- **Observability tail**: `cf o11y telemetry live-tail`과 `cf o11y telemetry heartbeat`가 제거됐습니다. 실시간 로그와 observability 이벤트 스트리밍에는 `cf observability tail`을 사용하세요.
- **API 명령어 이름 변경**: 호환 별칭 없이 동사와 bulk 작업 규칙에 맞춰 여러 명령어가 바뀌었습니다.
  - `cf dns records batch` → `cf dns records bulk-apply`
  - `cf hyperdrive update` → `cf hyperdrive edit`
  - `cf organizations members batch create` → `cf organizations members bulk-create --organization-id <ID>`
  - `cf vectorize insert, upsert, query, get-by-ids, delete-by-ids, list-vectors` → `cf vectorize vectors insert, upsert, query, bulk-get, bulk-delete, list`
  - `cf vectorize metadata-index` → `cf vectorize metadata-indexes`
  - `cf workers deployments create`의 `--code-update-strategy-mode`, `--code-update-strategy-max-delay`가 `--durable-objects-code-update-mode`, `--durable-objects-code-update-max-delay`로 변경

더 이전 beta에서 업그레이드하는 경우, `cf` 1.0은 Node.js LTS 최신 버전 또는 Node.js 최신 active release, Vite 기반 프로젝트라면 `@cloudflare/vite-plugin` 2.0 이상, Wrangler로 빌드하는 프로젝트라면 Wrangler 4.163.0 이상을 요구합니다. 전체 변경 목록은 Cloudflare CLI 릴리스 노트에서 확인할 수 있습니다.

## Release candidate 이후 달라진 점

**배포와 프로젝트**

- `cf deploy`는 활성 Worker 트래픽 스플릿을 100% 롤아웃으로 교체하기 전에 확인을 요구합니다. 자동화 환경에서는 `--force`로 프롬프트를 건너뛸 수 있습니다.
- `cf previews deploy --secrets-file`는 `cf deploy --secrets-file`과 동일한 `.env`/JSON 포맷으로 Preview 배포에 시크릿을 업로드합니다.
- `--mode`를 생략하면 `cf deploy`, `cf previews deploy`, `cf workers versions create`, `cf workers triggers deploy`가 Build Output에 기록된 모드에 맞는 `.env.<MODE>`와 `.env.<MODE>.local`을 자동으로 로드합니다.
- `cf migrate`는 프레임워크가 감지되면 필요한 의존성 설치와 프레임워크 설정 파일 생성/업데이트를 포함한 프로젝트 셋업을 자동으로 실행합니다.
- 마이그레이션되지 않은 Wrangler 설정 파일이 있고 마이그레이션이 실행되지 않은 상태라면 `cf init .`, `cf dev`, `cf build`, `cf deploy`는 파일을 수정하지 않고 중단합니다.
- 위치 인자로 지정한 정적 배포(`cf deploy ./dist`)는 `.assetsignore` 파일이 없을 때 기본 규칙을 적용해 `/package.json`, `/tsconfig.json` 같은 프로젝트 파일이 업로드되지 않도록 합니다.
- Build Output이 참조하는 로컬 컨테이너 이미지가 업로드 후에도 유지되어, `--prebuilt` 배포를 반복해도 표준 컨테이너와 Durable Object 관리 컨테이너 모두 성공합니다.
- 프로젝트 셋업은 기존 스크립트와 컴파일러 설정을 보존하면서 누락된 `package.json`, `tsconfig.json` 파일을 스캐폴딩합니다.

**명령어와 워크플로**

- `cf self-update`는 글로벌 Vite+ 설치를 포함해 전역 또는 프로젝트 단위 `cf` 설치를 해당 패키지 매니저로 업데이트하며, `--dry-run`으로 미리 확인할 수 있습니다.
- `cf complete <SHELL> --install`은 정적 셸 완성 스크립트를 `cf` 설정 디렉터리에 기록해, bash, zsh, fish, PowerShell이 셸을 실행할 때마다 `cf`를 구동하지 않고도 완성 기능을 로드합니다.
- `cf durable-objects export`는 SQLite 기반 Durable Object의 데이터베이스를 객체를 깨우지 않고 단일 SQLite 파일로 다운로드하며, us 관할(jurisdiction) 객체도 지원합니다.
- API 기반 `cf workers` 명령어들(secrets, versions, deployments, get, delete)은 `--worker`를 생략하면 `cloudflare.config.ts`의 `worker.name`을 기본값으로 사용합니다.
- `cf workers delete`는 Worker가 소유한 Container 애플리케이션을 감지해 삭제 여부를 묻거나(`--delete-containers --force`로 비대화형 처리 가능) 안내합니다.
- `cf d1 insights recommendations`와 `cf d1 insights settings`로 인덱스 추천을 가져오고 D1 Insights 설정을 관리할 수 있으며, `cf d1 migrations apply --local`은 큰 SQL 마이그레이션 파일을 원자적 배치로 분할합니다.
- `cf feedback send`로 CLI에서 바로 버그 신고와 기능 요청을 보낼 수 있습니다.

**인증, 스크립트, 에이전트**

- `cf`는 GitHub Copilot CLI, Google Antigravity, Kiro, Junie, Goose, Cline, `AI_AGENT`를 설정하는 하네스를 포함해 더 많은 코딩 에이전트를 자동으로 감지합니다.
- `cf auth login`은 검증 오류 발생 시 잘못된 OAuth 스코프를 이름으로 알려주고, 요청한 스코프가 현재 로그인과 다를 때 `--force` 없이도 새 로그인 흐름을 시작합니다.
- `--dry-run`은 마스킹된 미리보기를 렌더링하기 전에 필수 입력값을 검증하고 파이프로 전달된 시크릿 값을 읽으며, 인증 프로필이 없을 때는 일반적인 토큰 오류 대신 사용 가능한 프로필 목록을 보여줍니다.

## 정리

`cf` 1.0은 Cloudflare의 2,900개 이상 API를 하나의 CLI로 묶으면서, JSON 기반 stdout/stderr 분리와 `--dry-run` 지원으로 사람과 코딩 에이전트 모두가 동일한 경험을 얻도록 설계됐다는 점이 핵심입니다. 설정 파일을 `wrangler.jsonc/toml`에서 `cloudflare.config.ts`로 옮기면서 타입 체크, 바인딩 타입 추론, 실제 TypeScript 로직 작성이 가능해졌고, 빌드 쪽에서는 Vite 8 + Rolldown 기반 Vite plugin 2.0을 기본으로 채택하면서도 기존 Wrangler/esbuild 프로젝트와의 호환성을 유지합니다. `cf build`가 만드는 표준 Build Output(v1)을 여러 배포 명령이 `--prebuilt`로 공유하는 구조는 CI에서 "한 번 빌드, 여러 번 배포"를 실현합니다.

실무 적용 관점에서는 기존 Wrangler 프로젝트라면 `cf migrate --dry-run`으로 변경 사항을 먼저 검토한 뒤 마이그레이션을 진행하는 것이 안전하고, RC 버전을 쓰고 있었다면 계정 불일치 검증, `cf vectorize`/`cf dns records`/`cf organizations members` 등 이름이 바뀐 명령어, `cf update → cf self-update` 같은 breaking change를 CI 스크립트에 반영해야 합니다. 코딩 에이전트를 활용하는 팀이라면 제공된 마이그레이션 프롬프트를 그대로 활용해 TODO 코멘트 해소와 `package.json` 스크립트 업데이트까지 자동화할 수 있습니다.

## 참고 자료

- [원문 링크](https://developers.cloudflare.com/changelog/post/2026-12-08-general-availability/)
- via Hacker News (Top)
- engagement: 156

## 관련 노트

- [[2026-12-09|2026-12-09 Dev Digest]]
