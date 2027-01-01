---
title: "자동차 딜러-에이전트 통신의 표준을 만드는 프로젝트, Auto Agent Protocol 4.0"
tags: [dev-digest, tech]
type: study
tech:
  - frontend
level: ""
created: 2027-01-01
aliases: []
---

> [!info] 원문
> [
Auto Agent Protocol (MCP, A2A, PAP are under the hood)
](
https://github.com/auto-agent-protocol/auto-agent-protocol
) · Echo JS

## 핵심 개념

> [!abstract]
> Auto Agent Protocol(AAP)은 MCP, A2A, PAP라는 세 가지 에이전트 통신 프로토콜 위에 자동차 딜러십 도메인 계약을 얹은 오픈소스 프로젝트입니다. 4.0에서는 PAP 1.0 지원, 식별자 snake_case 통일, 리베이트 처리, 중고차 보상판매·대출 신청 선택 스킬이 새로 추가됐습니다. 딜러는 다섯 개 핵심 스킬과 두 개 선택 스킬을 구현해 MCP·A2A·PAP 세 인터페이스 모두에서 동일한 계약을 제공할 수 있습니다.

## 아티클

# 자동차 딜러-에이전트 통신의 표준을 만드는 프로젝트, Auto Agent Protocol 4.0

최근 LLM 기반 에이전트가 실제 업무를 대신 수행하는 사례가 늘면서, 에이전트와 서비스 간 통신 방식을 표준화하려는 프로토콜들(MCP, A2A 등)이 속속 등장하고 있습니다. Auto Agent Protocol(AAP)은 이런 범용 프로토콜들 위에 "자동차 딜러십"이라는 구체적인 도메인 계약을 얹은 오픈소스 프로젝트인데요. 이번에 메이저 버전인 4.0이 공개되면서 PAP(Personal Agent Protocol) 1.0 지원, 리베이트 처리, 중고차 보상판매·대출 신청 같은 선택적 스킬이 추가됐습니다. 이 글에서는 AAP 4.0의 구조와 주요 변경 사항을 정리해보겠습니다.

## AAP가 풀려고 하는 문제

에이전트가 자동차 딜러십의 재고를 검색하고, 차량 정보와 가격(리베이트 포함)을 검증하고, 고객이 승인한 문의를 딜러에게 전달하는 과정은 프로토콜 차원에서 통일돼 있지 않았습니다. AAP는 이 흐름을 하나의 "자동차 도메인 계약"으로 정의하고, 이를 MCP·A2A·PAP라는 세 가지 인터페이스 위에서 동시에 네이티브로 제공합니다.

중요한 점은 AAP가 딜러 측에 LLM이나 새로운 CRM 도입을 요구하지 않는다는 것입니다. 기존 시스템 위에 계약 레이어만 얹으면 됩니다.

## 세 가지 인터페이스, 하나의 계약

AAP 4.0은 아래 세 인터페이스 각각에서 동일한 자동차 도메인 계약을 그대로 노출합니다.

| 인터페이스 | 네이티브 동작 | 자동차 계약 |
|---|---|---|
| MCP | Streamable HTTP 툴; 2026-07-28 및 2025-11-25 호환 | 타입이 지정된 인자, 완전한 스키마와 구조화된 결과 |
| A2A 1.0 | 필수 AAP 확장을 포함한 SendMessage | DataPart.data에 동일한 페이로드 |
| PAP 1.0 | 위임된 Poppy-Session JWT와 모든 요청에 포함되는 Poppy-Version: 1.0, 네이티브 OpenAPI | 동일한 요청/응답 바디 |

완전한 AAP 4.0 딜러 배포는 구현한 스킬 하위집합을 이 세 인터페이스 전부를 통해 제공하며, 구매자 측 클라이언트는 자신이 선택한 바인딩 하나만 쓰면 됩니다. 단, 동작하는 MCP 엔드포인트는 필수입니다 — 생성되는 `mcp.json` 카탈로그는 툴을 기술하는 문서일 뿐 서버가 아니라는 점에 유의해야 합니다.

## 딜러십 탐색(Discovery)은 여기서 시작된다

딜러 도메인에는 아래 세 리소스가 존재하며, 각각 에이전트에게 서로 다른 정보를 제공합니다.

| 딜러 도메인 리소스 | 에이전트에게 알려주는 것 |
|---|---|
| `/.well-known/agent-card.json` | A2A 엔드포인트, 선택된 AAP 계약, 스킬, 검색 기능, MCP/PAP 링크 |
| `/.well-known/poppy.json` | PAP 1.0 신원 정보, 선택적 발급자(issuer), 네이티브 API, 다른 탐색 문서로 연결되는 AAP 확장 엔트리 |
| `/llms.txt` | 정확한 서비스 URL, 접근 요건, 문서, 재고 링크 |

서비스는 제3자 인프라 위에서 동작할 수도 있지만, 모든 진입점은 동일한 딜러십과 실제 기능을 가리킵니다. 다만 탐색 문서가 존재한다고 해서 모든 어시스턴트가 반드시 그 서비스를 선택한다는 보장은 없다는 점도 명시하고 있습니다.

배포 시에는 Agent Card, Poppy 문서, 딜러 `llms.txt`에서 출발해야 하는데, 공개된 템플릿들은 릴리스에 고정된 가상의 딜러 정보를 담고 있으므로 실제 배포 전에 신원·URL·기능을 교체해야 합니다.

## 다섯 개의 핵심 스킬과 두 개의 선택 스킬

AAP는 자동차 구매 여정을 다섯 가지 핵심 스킬로 정의합니다.

- **핵심 스킬**: 딜러 정보 · 패싯(Facets) · 검색 · 차량 상세 · 리드 제출
- **선택 스킬**: 중고차 보상판매 평가(`trade_in_submit`) · 대출 신청(`credit_application_submit`)

구매자 연락처 정보 없이도 재고를 둘러볼 수 있으며, 리드(lead)는 명시적 동의, 허용된 채널, 멱등성 키(idempotency key)가 있을 때만 제출됩니다. "문의가 접수됐다"와 "예약이 확정됐다"는 서로 별개의 결과로 취급됩니다. 딜러는 선택 스킬을 실제로 구현했을 때만 선언하며, 어떤 바인딩을 쓰든 동일한 기능을 제공해야 합니다.

## 4.0의 주요 변경 사항

**PAP 1.0**: 위임된 Poppy-Session JWT를 포함하는 모든 요청에는 `Poppy-Version: 1.0`도 함께 전송해야 하며, 버전이 없거나 호환되지 않으면 HTTP 400 `version_unsupported`를 반환합니다. 확장(Extensions)은 버전별 리스트로 관리되고, 별도였던 태스크 링크들은 선택적 `tasks.endpoint` 하나로 대체됐습니다. Companies는 ES256과 PS384 서명을 모두 허용하며, Sessions는 client, SID, User ID로 조회됩니다.

**snake_case 전면 적용**: 스킬 id와 메시지 타입에서 점(.)이 빠집니다. 예를 들어 `lead.submit` → `lead_submit`, `lead.submit.request` → `lead_submit_request`, `aap.error` → `aap_error`로 바뀝니다. 단, `aap_lead_submit` 같은 MCP 툴 이름은 그대로 유지됩니다.

**리베이트(Rebates)**: 신차는 이제 `rebates[]` 배열을 가질 수 있습니다. 무조건 적용되는(unconditional) 리베이트는 이미 가격에 반영되어 있고, 조건부(conditional) 리베이트는 잠재적 절감액으로 별도 표시됩니다.

**선택 스킬 trade_in_submit**: 동의를 받은 중고차 보상판매 제출로, 리드와 동일한 고객 데이터를 담습니다. 응답에는 금액 또는 범위, 견적(estimate) 또는 제안(offer) 형태의 평가액이 추가될 수 있습니다.

**선택 스킬 credit_application_submit**: 각 신청자의 신용 동의를 포함한 단일 대출 신청으로, soft 또는 hard 조회(inquiry)를 명시하며 민감 데이터는 절대 응답에 되돌려(echo) 보내지 않습니다. 딜러는 이 기능을 반드시 API로만 구현해야 하며, ADF/XML이나 이메일 방식은 허용되지 않습니다.

**기존 동작 보존**: 다섯 개 핵심 스킬, 통화 단위, 주행거리(odometer) 단위, 가격 산정, 장비 근거(equipment evidence), 리드 동의, MCP, A2A 1.0, 브리지 버전 1의 의미는 그대로 유지됩니다. `lead_submit`은 여전히 보상판매 정보를 받을 수 있지만 평가액을 반환하지는 않습니다.

이번 릴리스는 PAP 클라이언트의 마이그레이션이 필수인 메이저 버전입니다. 고정된(frozen) AAP 3.2는 기존에 공개된 PAP 0.3을 그대로 유지하며, 엔드포인트와 아티팩트도 변경되지 않습니다. 마이그레이션 기간 동안 딜러는 `supported_versions`에서 해당 문서를 링크할 수 있습니다.

## 자동차 도메인 공통 규칙

차량 유형과 무관하게 적용되는 규칙도 명확히 정의돼 있습니다.

- 공개된 가격에는 필수 딜러 수수료와 무조건 리베이트가 이미 반영돼 있으며, 정부가 요구하는 소비자 부과금만 제외됩니다.
- 선택적인 수수료 항목 분해(fee itemization)는 기존 총액을 설명하는 용도이며, 조건부 리베이트는 절대 이 총액에서 차감되지 않습니다.
- 알 수 없는 장비와 가격은 "알 수 없음" 상태를 그대로 유지합니다.

관련 규칙은 차량 형상(Vehicle shape), 가격 산정(Pricing), 동의 및 동작(Consent and behavior), CRM/ADF 매핑 문서에서 자세히 다룹니다. 단, 보상판매 평가와 대출 신청 제출은 선택 스킬이며, 결제·체크아웃·예약·구속력 있는 구매 견적은 AAP의 범위 밖입니다.

## 패키지와 빌드

다음 패키지로 스키마와 타입, 검증기를 바로 사용할 수 있습니다.

```
npm install @autoagentprotocol/schemas@4.0.0 @autoagentprotocol/types@4.0.0 @autoagentprotocol/validator@4.0.0
```

| 아티팩트 | 참조 경로 |
|---|---|
| JSON Schema 2020-12 | `spec/v4.0/schemas/` |
| 타입 및 와이어 예제 | `spec/v4.0/examples/` |
| MCP 툴 카탈로그 | `/v4.0/mcp.json` |
| A2A JSON-RPC OpenAPI | `/v4.0/openapi-jsonrpc.yaml` |
| PAP OpenAPI | `/v4.0/openapi-poppy.yaml` |
| 불변 릴리스 레지스트리 | `releases.json` |

빌드와 검증에는 Node.js 22+와 `package.json`에 고정된 pnpm 10 버전을 사용합니다. Corepack이나 최신 pnpm 런처가 해당 버전을 자동으로 선택하며, CI 워크플로도 동일한 버전으로 고정돼 있습니다. 무거운 검사는 한 번에 하나씩 실행하는 것이 권장됩니다.

```
pnpm install --frozen-lockfile
pnpm validate
pnpm test:contract
pnpm typecheck
pnpm build
```

공식 MCP/A2A 클라이언트는 실제 HTTP 계약 픽스처를 실행하고, PAP 검사는 탐색·신원·세션 스키마·생성된 OpenAPI를 다룹니다. 다만 이들은 어디까지나 명세 자체를 검증하는 것이며, 각 프로덕션 배포에서는 실제 인증, 재고, 동의, CRM 동작까지 별도로 검증해야 합니다.

## 저장소 구조

| 경로 | 용도 |
|---|---|
| `spec/latest/`, `docs/` | 수정 가능한 계약과 문서 |
| `docs/img/` | 재현 가능한 SVG 다이어그램, `pnpm generate:images` |
| `spec/v*/`, `versioned_docs/` | 불변 릴리스 스냅샷 |
| `releases/v*/` | 생성된 아티팩트, 출처(provenance), 무결성 정보 |
| `packages/` | 스키마, 타입, 검증기 패키지 |
| `src/` | 웹사이트와 인터랙티브 설명 |
| `tools/` | 생성기, 검증, 릴리스 체크 도구 |

`/latest` 머신 아티팩트는 안정 레지스트리를 따르고, `/docs/latest`는 수정 가능한 문서로서 향후 릴리스 내용을 미리 기술할 수도 있습니다. 실제 통합 시에는 공개된 버전을 명확히 고정(pin)해서 사용해야 합니다.

라이선스는 명세·스키마·코드가 Apache-2.0, 문서 산문은 CC BY 4.0입니다.

## 정리

- AAP 4.0은 MCP, A2A 1.0, PAP 1.0이라는 세 가지 에이전트 통신 프로토콜 위에 "자동차 딜러십"이라는 단일 도메인 계약을 얹어, 딜러가 구현한 스킬을 어느 바인딩으로 접근하든 동일하게 노출합니다.
- 딜러 정보, 재고 검색, 차량 상세, 리드 제출 등 다섯 개 핵심 스킬과 보상판매 평가·대출 신청이라는 두 개 선택 스킬로 자동차 구매 여정을 표준화했습니다.
- 4.0의 핵심 변경은 PAP 1.0 도입(버전 헤더 필수, 400 에러 처리), 식별자의 snake_case 통일, 리베이트 처리 추가, 두 선택 스킬(trade_in_submit, credit_application_submit) 신설이며, 기존 핵심 스킬의 의미와 동작은 그대로 보존됩니다.
- 메이저 버전인 만큼 PAP 클라이언트 마이그레이션이 필요하며, 이전 버전인 AAP 3.2(PAP 0.3)는 동결된 상태로 유지되어 전환 기간 동안 병행 참조가 가능합니다.
- 자동화 검증(스키마 검증, 계약 테스트, 타입체크)은 명세 자체의 정합성만 보장하므로, 실제 프로덕션 배포 시에는 인증·재고·동의·CRM 연동을 별도로 검증해야 합니다.

프론트엔드 개발자 입장에서 AI 에이전트를 위한 서비스를 직접 노출하거나 연동해야 하는 상황이 늘어날 텐데, AAP처럼 도메인별로 프로토콜 계약을 표준화하는 접근 방식은 "에이전트 친화적 API 설계"를 고민할 때 참고할 만한 구조를 보여줍니다.

## 참고 자료

- [원문 링크](
https://github.com/auto-agent-protocol/auto-agent-protocol
)
- via Echo JS

## 관련 노트

- [[2027-01-01|2027-01-01 Dev Digest]]
