---
title: "Next.js 라우트 핸들러를 MCP 툴과 타입드 클라이언트로 한 번에 — Vovk.ts"
tags: [dev-digest, tech, nextjs, typescript, nodejs]
type: study
tech:
  - nextjs
  - typescript
  - nodejs
level: ""
created: 2026-12-01
aliases: []
---

> [!info] 원문
> [
Vovk.ts – Turn Next.js route handlers into MCP tools and typed clients
](
https://vovk.dev
) · Echo JS

## 핵심 개념

> [!abstract]
> Vovk.ts는 Next.js route handler에 작성한 프로시저 하나로 REST 엔드포인트, MCP 툴, TypeScript/Python/Rust 타입드 클라이언트, OpenAPI 문서, README를 동시에 생성해주는 라이브러리입니다. zod 스키마를 수정하면 curl 예시부터 에이전트 호출 코드, 각 언어별 클라이언트 타입까지 자동으로 동기화됩니다. 커스텀 서버 없이 Node.js, Bun, Deno 위에서 동작하며 스트리밍과 멀티테넌시도 지원합니다. Claude Code, Cursor 등 AI 코딩 도구용 스킬로 제공되어 에이전트에게 바로 API 생성을 요청할 수 있습니다.

## 아티클

# Next.js 라우트 핸들러를 MCP 툴과 타입드 클라이언트로 한 번에 — Vovk.ts

AI 에이전트가 웹 애플리케이션과 직접 상호작용하는 시대가 되면서, API를 "사람용"과 "에이전트용"으로 따로 만들어야 하나 고민하는 개발자들이 늘고 있습니다. Vovk.ts는 이 문제를 "하나의 정의로 모든 걸 생성한다"는 방식으로 풀어낸 Next.js용 라이브러리입니다. 라우트 핸들러 하나를 작성하면 REST 엔드포인트, MCP 툴, 타입드 RPC 클라이언트, OpenAPI 문서까지 동시에 만들어지는 구조인데요, 어떻게 동작하는지 살펴보겠습니다.

## 유니버설 프로시저라는 개념

Vovk.ts의 핵심 아이디어는 "유니버설 프로시저(universal procedure)"입니다. 하나의 코드 정의가 다음 네 가지 역할을 동시에 수행합니다.

- 일반 HTTP 엔드포인트
- 서버 사이드에서 직접 호출 가능한 서버 액션
- AI 에이전트가 사용할 수 있는 MCP 툴
- 타입이 보장된 클라이언트 (TypeScript, Python, Rust)

실행 환경은 Node.js 24.15+, Bun 1.4+, Deno 2.9+를 지원하며, 커스텀 서버 없이 Next.js의 route handler 위에서 그대로 동작합니다. 별도의 서버 프로세스를 띄울 필요 없이 Next.js가 배포되는 곳이면 어디서든 함께 배포됩니다.

## 하나의 프로시저 정의, 전부 자동 생성

공식 데모에 나온 `createTask` 프로시저 예시를 보면 이 개념이 명확해집니다.

```ts
// src/modules/tasks/TaskController.ts
@operation({ description: 'Create a task' })
@post()
static createTask = procedure({
  body: z.object({
    title: z.string(),
    done: z.boolean(),
    priority: z.enum(['low', 'high']),
    dueDate: z.iso.date(),
    estimate: z.int(),
  }),
}).handle(async (req) =>
  TaskService.createTask(await req.vovk.body())
);
```

이렇게 `zod` 스키마로 바디를 정의하고 `@operation`, `@post()` 데코레이터를 붙이면, `vovk dev`가 저장할 때마다 다음 산출물들을 전부 동기화해줍니다.

- **curl 명령어**: `curl -X POST /api/tasks -d '{"title":"Ship it", ...}'`
- **MCP 툴 호출**: 에이전트가 "Create a task called Ship it"이라고 말하면 `TaskRPC_createTask({ body: { title: "Ship it", done: false, priority: "high", ... } })` 형태로 호출됨
- **TypeScript RPC 라이브러리(npm)**: `TaskRPC.createTask({ body: { title: string; done: boolean; priority: 'low' | 'high'; ... } })`
- **서버 액션**: `TaskController.createTask.fn({ body: { ... } })`
- **Python 클라이언트(PyPI)**: `class CreateTaskBody(TypedDict): title: str; done: bool; priority: Literal["low", "high"]; ...`
- **Rust 클라이언트(crates.io)**: `struct body { title: String, done: bool, priority: body_::priority, ... }`
- **OpenAPI 3.1 스펙**: `requestBody: { title: string, done: boolean, priority: enum [low, high], ... }`
- **README 문서**: `### TaskRPC.createTask > Create a task` + `POST /api/tasks`

필드를 추가하거나 이름을 바꾸거나, `@operation`의 `description`을 수정하면 이 모든 산출물이 즉시 반영됩니다. 즉 스키마와 문서, 클라이언트 타입이 어긋나는 흔한 문제를 코드 레벨에서 원천 차단하는 방식입니다.

## 한 엔드포인트, 모든 호출자

Vovk.ts가 제공하는 기능들을 "한 엔드포인트를 누가 어떻게 호출하는가"로 정리하면 다음과 같습니다.

**AI 에이전트용 MCP 툴**
각 프로시저는 `execute()`와 JSON Schema 입력을 가진 AI 툴로 변환됩니다. MCP, AI SDK, 혹은 직접 만든 에이전트 루프 어디서든 사용 가능합니다.

```ts
const tools = deriveTools({ modules: { TaskRPC } });
```

**타입드 클라이언트 (TypeScript / Python / Rust)**
프로시저로부터 패키지 형태로 생성되며 바로 배포할 수 있는 상태입니다.

```ts
TaskRPC.createTask({ body })
```
```py
TaskRPC.create_task(body=body)
```
```rs
task_rpc::create_task(body, (),(), None, None, false).await?
```

**OpenAPI 문서**
OpenAPI 스펙과 문서 페이지가 같은 코드에서 생성되므로, 실제 동작하는 API와 문서가 항상 일치합니다.

**스트리밍**
async generator로 JSON Lines를 전송하고, 클라이언트는 타입이 보장된 상태로 이를 읽습니다.

```ts
.handle(async function* () {
  yield { token: 'Hello' };
})
```
```ts
for await (const item of stream)
```

**멀티테넌시**
Next.js 프록시에서 `multitenant()`를 사용하면 서브도메인마다 각자의 페이지와 API 세그먼트로 라우팅됩니다.

```
admin.example.com → admin 세그먼트
customer.example.com → customer 세그먼트
```

**순수 Next.js 통합**
커스텀 서버 없이 route handler 안에서 Node.js, Bun, Deno 위에 그대로 동작하며, Next.js가 배포되는 어떤 환경에도 함께 배포됩니다.

```ts
// app/api/[[...vovk]]/route.ts
export const { GET, POST } = initSegment({ controllers });
```

## 에이전트로 직접 만들어보기

Vovk.ts는 Claude Code, Cursor, Windsurf, GitHub Copilot, Cline 같은 AI 코딩 도구에 스킬로 추가해 사용하는 것을 전제로 설계되어 있습니다.

```bash
npx skills add finom/vovk
```

이렇게 스킬을 추가한 뒤 에이전트에게 필요한 API를 요청하면 됩니다. 새 프로젝트를 시작할 때는 다음 명령으로 초기화할 수 있습니다.

```bash
npx vovk-cli@latest init
```

## 제공되는 예제

공식 저장소에는 세 가지 예제가 제공됩니다.

- **Hello World**: 모든 클라이언트가 생성되는 최소 구성 앱
- **Realtime Kanban**: AI 툴, MCP, 스트리밍이 실제 앱에서 어떻게 쓰이는지 보여주는 예제
- **Multitenant**: 서브도메인을 세그먼트로 라우팅하는 예제

## 정리

Vovk.ts는 "엔드포인트를 한 번 정의하면 모든 소비자(사람, 코드, AI 에이전트)가 각자의 방식으로 타입 안전하게 호출할 수 있어야 한다"는 문제의식에서 출발한 라이브러리입니다. zod 스키마 기반 프로시저 하나로 REST API, MCP 툴, TypeScript/Python/Rust 클라이언트, OpenAPI 문서, README까지 동시에 생성·동기화되는 점이 가장 큰 특징입니다.

실무 적용 관점에서 눈여겨볼 포인트는 다음과 같습니다.

- 스키마와 문서/클라이언트 타입이 어긋나는 문제를 코드 레벨에서 구조적으로 방지할 수 있습니다.
- MCP 툴 생성이 라이브러리에 내장되어 있어, 기존 Next.js API를 AI 에이전트가 호출 가능한 형태로 노출하는 작업을 별도로 할 필요가 없습니다.
- 커스텀 서버 없이 route handler 위에서 동작하므로 기존 Next.js 배포 파이프라인에 그대로 얹을 수 있습니다.
- 스트리밍, 멀티테넌시 같은 실전 요구사항도 프레임워크 차원에서 지원합니다.

AI 에이전트를 통한 API 소비가 늘어나는 흐름에서, "엔드포인트 = MCP 툴"이라는 전제를 기본값으로 깔고 가는 접근이 앞으로 더 많은 프레임워크에서 등장할 가능성을 시사하는 사례입니다.

## 참고 자료

- [원문 링크](
https://vovk.dev
)
- via Echo JS

## 관련 노트

- [[2026-12-01|2026-12-01 Dev Digest]]
