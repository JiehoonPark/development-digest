---
title: "Anthropic, 채팅 제목과 위치 정보를 부정행위 탐지 업체에 잘못 공유"
tags: [dev-digest, hot]
type: study
tech:
  - frontend
level: ""
created: 2027-01-01
aliases: []
---

> [!info] 원문
> [Chat titles and location data erroneously shared with fraud prevention provider](https://support.claude.com/en/articles/19350237-chat-titles-and-location-data-erroneously-shared-with-our-fraud-prevention-provider) · Hacker News (Top)

## 핵심 개념

> [!abstract]
> Anthropic은 부정행위 탐지 업체 Sift에 채팅·프로젝트·아티팩트 제목과 일부 모바일 위치 데이터를 의도치 않게 전송한 사실을 공개했습니다. 전체 대화 내용과 API 트래픽은 영향을 받지 않았지만, 자동 생성 제목이나 URL에 포함된 프롬프트 일부가 노출될 수 있었습니다. 영향 범위는 웹/Desktop Claude, Claude Code, Claude Duet 등 여러 서비스에 걸쳐 있으며, Anthropic은 문제를 수정하고 벤더사와 데이터 삭제를 진행 중입니다.

## 아티클

Anthropic이 자사 Claude 서비스의 일부 사용자 데이터를 부정행위 방지 업체인 Sift에 의도치 않게 전달한 사실을 공식 공지로 밝혔습니다. 채팅 제목, 프로젝트/아티팩트 제목은 물론 일부 경우에는 모바일 위치 정보까지 새어나갔는데요, 어떤 데이터가 어떤 경로로 얼마나 유출되었는지, 그리고 사용자가 지금 무엇을 확인해야 하는지 정리해보겠습니다.

## 무슨 일이 있었나

Anthropic은 가짜 계정과 사기 행위를 탐지하기 위해 Sift라는 외부 벤더를 사용하고 있습니다. 그런데 이 과정에서 Sift가 필요로 하지 않는 수준의 데이터, 즉 채팅(chat), 프로젝트(project), 아티팩트(artifact)의 제목이 의도치 않게 전송된 사실이 발견됐습니다. 일부 제한적인 경우에는 모바일 위치 데이터까지 함께 공유됐습니다.

Anthropic은 "Sift는 이 데이터가 필요 없고, 우리는 이걸 보내지 말았어야 했다"고 명시하며, 모든 사용자를 대상으로 문제를 수정하고 있고 Sift 측도 자사 시스템에서 해당 데이터를 신속히 삭제하는 작업을 함께 진행 중이라고 밝혔습니다.

## 실제로 공유된 데이터는 무엇인가

공지에서 밝힌 유출 항목은 크게 세 가지입니다.

**1. 채팅 제목**
대부분의 경우 Claude가 자동으로 생성한 짧은 요약문이지만, 사용자의 프롬프트를 그대로 인용하는 경우도 있고, 사용자가 직접 수정한 제목일 수도 있습니다. 즉 제목 안에 프롬프트 원문 일부가 그대로 노출될 가능성이 있었다는 뜻입니다. 다만 Sift는 이 제목 데이터를 자사 모델 학습에 사용하지 않는다고 확인해줬다고 합니다. 전체 대화 내용(full conversations) 자체는 공유되지 않았습니다.

제목 데이터가 공유되지 않은 영역은 다음과 같습니다.
- Claude API
- Amazon Bedrock
- Google Vertex AI
- Microsoft Foundry
- 터미널(CLI)의 Claude Code
- 서드파티(3P) 모드의 Claude Desktop
- Claude for Government

**2. 페이지 주소(Page addresses)**
미리 채워진 프롬프트가 담긴 링크로 Claude를 열었을 경우, 해당 주소 자체에 프롬프트 내용이 포함되어 있을 수 있었습니다. Claude Console에서는 검색어, 사용량 필터, 또는 공유된 Playground 링크의 프롬프트 시작 부분이 주소에 포함될 수 있었습니다. 단, API 요청과 응답은 이 유출 범위에 포함되지 않았습니다.

**3. 위치 정보(제한적 케이스)**
사용자가 Claude 모바일 앱에 위치 접근 권한을 부여한 경우, 2025년 9월부터 2026년 7월 사이에 출시된 앱 버전에서 Sift가 기기의 위치 정보를 수집했을 가능성이 있습니다.

## 영향을 받은 서비스와 기간

공지에 명시된 영향 범위는 다음과 같습니다.

- **웹 및 Claude Desktop의 Claude (모든 플랜)**: 2024년 6월 ~ 2026년 12월
- **웹의 Claude Code**: 2026년 1월 ~ 5월
- **Claude Desktop의 Claude Code**: 2026년 1월 ~ 12월
- **웹 및 Claude Desktop의 Claude Duet**: 2025년 9월 ~ 12월

기간 폭이 상당히 넓은 편인데, 특히 웹/Desktop 환경의 Claude 본 서비스는 2년 넘게 영향을 받았다는 점이 눈에 띕니다.

## 사용자가 지금 해야 할 일

Anthropic은 다음과 같은 조치를 안내하고 있습니다.

- **iOS/Android 사용자**: 앱 버전이 1.260709 이상인지 확인할 것
- **웹 또는 Claude Desktop에서 Claude/Claude Duet을 사용하는 경우**: 열려 있는 탭을 새로고침하고, Claude Desktop을 재시작할 것

Anthropic은 계속해서 조사를 진행 중이며, 추가로 잘못된 데이터 공유 사실이 발견되면 해당 공지 페이지를 업데이트하겠다고 밝혔습니다. 아울러 Sift뿐 아니라 다른 모든 벤더와 공유 중인 데이터에 대해서도 감사(audit)를 진행하고 있으며, 후속 업데이트를 공유하겠다고 덧붙였습니다.

## 정리

이번 사안은 "제3의 부정행위 탐지 업체에게 필요 이상의 데이터를 넘겼다"는 전형적인 벤더 데이터 공유 실수 사례입니다. 핵심은 세 가지입니다.

- 채팅/프로젝트/아티팩트 제목이 Sift에 전달됐고, 이 제목에는 자동 요약뿐 아니라 프롬프트 원문이나 사용자 편집 내용이 포함될 수 있었습니다. 다만 전체 대화 내용과 API 트래픽은 유출되지 않았습니다.
- 프롬프트가 URL에 포함되는 구조(프리필 링크, Console 검색/필터, Playground 공유 링크)에서는 주소 자체가 민감 정보를 담을 수 있다는 점이 재확인됐습니다.
- 모바일 위치 권한을 허용한 일부 사용자의 기기 위치가 특정 기간 동안 Sift로 넘어갔습니다.

개발자 입장에서 눈여겨볼 부분은, 자동 생성 요약이나 URL 쿼리 파라미터처럼 "별것 아닌 메타데이터"로 취급하기 쉬운 값들도 결국 원본 입력을 그대로 드러낼 수 있다는 점입니다. 외부 벤더 연동(특히 SDK 기반 분석·부정 탐지 툴)을 붙일 때는 실제로 어떤 필드가 전송되는지, URL 자체가 payload 역할을 하고 있지는 않은지 주기적으로 점검할 필요가 있다는 교훈을 주는 사례입니다.

## 참고 자료

- [원문 링크](https://support.claude.com/en/articles/19350237-chat-titles-and-location-data-erroneously-shared-with-our-fraud-prevention-provider)
- via Hacker News (Top)
- engagement: 42

## 관련 노트

- [[2027-01-01|2027-01-01 Dev Digest]]
