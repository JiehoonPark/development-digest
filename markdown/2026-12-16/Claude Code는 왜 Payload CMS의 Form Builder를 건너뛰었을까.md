---
title: "Claude Code는 왜 Payload CMS의 Form Builder를 건너뛰었을까"
tags: [dev-digest, video]
type: study
tech:
  - frontend
level: ""
created: 2026-12-16
aliases: []
---

> [!info] 원문
> [Payload CMS Form Builder: Why Claude Code Skipped It](https://www.youtube.com/watch?v=awEPL4kS6ec) · Cosden Solutions

## 핵심 개념

> [!abstract]
> Payload CMS에서 뉴스레터 폼을 요청했을 때 Claude Code는 공식 Form Builder 플러그인 대신 자체 커스텀 블록과 전용 subscribers 컬렉션을 만들었습니다. 텍스트만 수정 가능하고 필드는 First name, Last name, Email로 고정된 구조였는데, 이는 플러그인 미설치, 프롬프트의 명시성 부족, AI 스킬 문서의 낮은 언급 비중 때문이었습니다. 단일 목적 폼에는 커스텀 블록이, 다양한 폼이 필요할 땐 Form Builder 플러그인을 명시적으로 지시하는 것이 적절합니다.

## 아티클

Payload CMS와 Claude Code를 조합해 작업하다 보면 AI가 늘 "정석대로" 움직이는 건 아니라는 걸 알게 됩니다. 뉴스레터 폼 하나를 만들어달라고 했을 뿐인데, Claude Code는 Payload가 기본 제공하는 Form Builder 플러그인을 쓰지 않고 완전히 다른 방식으로 접근했는데요. 이 글에서는 그 상황을 짚어보고, 언제 커스텀 블록을 쓰고 언제 Form Builder 플러그인을 써야 하는지 정리해보겠습니다.

## Claude Code가 만든 것

Payload CMS 프로젝트에서 뉴스레터 폼을 요청하자, Claude Code는 Form Builder 플러그인을 건드리지 않고 자체적으로 **뉴스레터 가입 블록(newsletter signup block)**을 새로 만들었습니다. 이 블록에서 에디터가 수정할 수 있는 건 텍스트뿐입니다.

- 헤딩(heading)
- 설명(description)
- 버튼 텍스트
- 성공 메시지

반면 폼 필드 자체는 하드코딩되어 있습니다. First name, Last name, Email 세 가지뿐이고, 에디터가 임의로 필드를 추가할 수 없습니다.

가입 데이터는 별도의 **subscribers 컬렉션**에 저장되도록 설계했습니다. 한 사람당 깔끔하게 한 줄, 이메일은 unique 제약으로 중복을 막았고, 읽기 권한은 관리자(admin)만 갖도록 했습니다.

## Form Builder 플러그인은 어떻게 다른가

Payload의 공식 Form Builder 플러그인은 완전히 다른 철학으로 동작합니다. 에디터가 관리자(admin) 화면에서 원하는 형태의 폼을 자유롭게 구성하고, 그 폼을 Form Block으로 페이지에 가져다 붙이는 구조입니다. 즉 필드 개수나 종류를 코드 수정 없이 에디터 선에서 유연하게 바꿀 수 있는 범용 솔루션입니다.

## 왜 Claude Code는 Form Builder를 건너뛰었나

이 선택에는 세 가지 이유가 있었습니다.

1. **플러그인이 설치되어 있지 않았다** — 사용한 빈 템플릿(blank template)에 애초에 Form Builder 플러그인이 포함되어 있지 않았습니다.
2. **프롬프트에 명시적인 요청이 없었다** — "뉴스레터 폼을 만들어달라"고만 했을 뿐, Form Builder를 사용하라고 지시하지 않았습니다.
3. **Payload의 AI 스킬 문서에서 비중이 낮다** — Payload가 제공하는 AI skill 문서에서 Form Builder 플러그인은 단 한 줄만 언급되어 있어, Claude Code가 이를 우선순위 높은 선택지로 인식하지 못했습니다.

## 언제 어떤 방식을 써야 할까

결론은 명확합니다. 용도 하나에 폼 하나, 즉 단일 목적의 폼이라면 커스텀 블록으로 충분합니다. 뉴스레터 가입처럼 필드 구성이 고정적이고 바뀔 일이 거의 없는 경우가 여기 해당합니다.

반면 에디터가 여러 종류의 폼을 상황에 따라 자유롭게 만들어야 한다면, Claude에게 명시적으로 "Form Builder 플러그인을 사용하라"고 지시해야 합니다. AI가 알아서 적절한 플러그인을 골라줄 거라 기대하기보다, 요구사항을 프롬프트에 직접 못 박는 편이 안전합니다.

## 정리

- Claude Code는 뉴스레터 폼 요청에 대해 Payload의 Form Builder 플러그인 대신 자체 커스텀 블록(헤딩/설명/버튼/성공 메시지만 수정 가능, 필드는 First name·Last name·Email로 고정)과 별도의 subscribers 컬렉션(유니크 이메일, admin 전용 읽기 권한)을 만들어냈습니다.
- Form Builder 플러그인은 에디터가 admin에서 폼을 자유롭게 설계하고 Form Block으로 페이지에 삽입하는 범용 방식으로, 커스텀 블록과는 사용 목적이 다릅니다.
- Claude Code가 플러그인을 건너뛴 이유는 (1) 빈 템플릿에 미설치, (2) 프롬프트에 명시적 요청 부재, (3) Payload AI 스킬 문서에서의 낮은 언급 비중 때문입니다.
- 실무 적용 포인트: 폼이 단일 용도로 고정되어 있다면 커스텀 블록으로 충분하지만, 에디터가 다양한 폼을 유연하게 만들어야 하는 요구사항이라면 프롬프트에 "Form Builder 플러그인을 사용하라"고 명시적으로 지시해야 Claude Code가 의도대로 동작합니다.

## 참고 자료

- [원문 링크](https://www.youtube.com/watch?v=awEPL4kS6ec)
- via Cosden Solutions

## 관련 노트

- [[2026-12-16|2026-12-16 Dev Digest]]
