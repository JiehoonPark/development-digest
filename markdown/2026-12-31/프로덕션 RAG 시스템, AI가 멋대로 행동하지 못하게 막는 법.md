---
title: "프로덕션 RAG 시스템, AI가 멋대로 행동하지 못하게 막는 법"
tags: [dev-digest, tech]
type: study
tech:
  - frontend
level: ""
created: 2026-12-31
aliases: []
---

> [!info] 원문
> [Building Production RAG Systems with Human-in-the-Loop Controls](https://dev.to/ogom_adigwe/building-production-rag-systems-with-human-in-the-loop-controls-3n3e) · DEV Community

## 핵심 개념

> [!abstract]
> 헬스케어·보험처럼 실수가 치명적인 도메인에서 AI 시스템을 만들 때 진짜 과제는 모델을 똑똑하게 만드는 게 아니라 멋대로 추측하지 못하게 막는 것입니다. 저자는 MedEx, Megatron CRM 등을 만들며 LLM은 '제안'만 하고 결정론적 규칙 엔진과 사람의 승인을 거쳐야만 실제 액션이 실행되도록 설계한 경험을 공유합니다. 생성과 실행의 분리, 구조화된 규칙 기반 검증, 빠른 승인 UI, 불변 감사 로그가 핵심 장치입니다.

## 아티클

# 프로덕션 RAG 시스템, AI가 멋대로 행동하지 못하게 막는 법

헬스케어나 보험처럼 실수 하나가 치명적인 결과로 이어지는 도메인에서 AI 시스템을 만들 때 진짜 어려운 과제는 "모델을 똑똑하게 만드는 것"이 아닙니다. "모델이 추측하지 못하게 막는 것"입니다. MedEx(의료 보험 청구 처리 플랫폼)와 Megatron CRM 같은 서비스를 만들어온 경험을 바탕으로, LLM을 안전하게 운영하려면 프롬프트 엔지니어링만으로는 부족하다는 걸 배웠습니다. 명확한 하드 바운더리, 엄격한 검증, 그리고 사람이 개입하는 체크포인트(human-in-the-loop)가 반드시 필요합니다. 이 글에서는 추론 능력이 뛰어난 모델과 결정론적(deterministic) 소프트웨어 엔지니어링의 안전성을 결합한 프로덕션 RAG(Retrieval-Augmented Generation) 시스템과 AI 워크플로를 어떻게 설계했는지 소개합니다.

## 프로덕션 환경에서 LLM의 "추측"을 어떻게 막을까

신뢰할 수 있는 RAG나 AI 액션 파이프라인의 핵심 아키텍처는 "생성(generation)"과 "실행(execution)"을 철저히 분리하는 데 있습니다. LLM은 제안(propose)만 해야 하고, 절대 직접 처리(dispose)해서는 안 됩니다. 트레이딩 자문을 제공하는 Megatron Trade Advisor에서 모델이 거래를 제안하면 결정론적 리스크 규칙이 포지션 크기를 계산하는 경우든, 복잡한 보험 청구를 처리하는 MedEx의 경우든 패턴은 동일합니다.

```
Hospital -> MedEx API: claim (FHIR R4)
MedEx API -> Rules engine: payer rules
Rules engine -> LLM: context & document
LLM -> Approval queue: proposed action
Human -> System: one-click approval
```

모델은 구조화된 데이터를 읽고, 벡터 데이터베이스를 조회해 청구 심사 권고안이나 초안 제안 같은 구조화된 페이로드를 생성합니다. 하지만 이 페이로드는 데이터베이스나 외부 API에 바로 실행되지 않고 승인 큐(approval queue)로 먼저 들어갑니다.

Megatron CRM에서는 30분마다 자동화된 워커가 실행되면서 받은편지함을 스캔하고, 모든 딜(deal)을 다시 스코어링한 뒤 작성된 후속 메일 초안을 승인 큐에 넣습니다. 사람 운영자가 이 브리핑을 검토하고 한 번 클릭하면, 그제서야 브랜드화된 제안서나 이메일이 발송됩니다.

## 엔터프라이즈 RAG에서 구조화된 검증이 하는 역할

비정형 문서 검색만으로는 절반의 성공일 뿐입니다. 헬스케어나 금융 같은 도메인에서는 검색된 텍스트를 엄격하게 버전 관리되는 비즈니스 규칙과 반드시 교차 검증해야 합니다. MedEx에서는 FHIR R4 데이터 교환을 통해 청구 건을 보험사(payer)의 자체 보장 규칙과 대조합니다.

LLM이 정책 문서를 검색해 관련 조항을 추출하더라도, 최종적인 보장 범위 판단은 모델과 나란히 돌아가는 결정론적 규칙 엔진에 맡깁니다. 이런 하이브리드 접근 방식 덕분에 모델이 텍스트의 뉘앙스를 잘못 해석하더라도, 시스템 레벨의 제약 조건이 그 논리적 오류를 가입자나 병원 수납 창구에 도달하기 전에 걸러냅니다.

더 나아가, 모든 AI 응답은 반드시 검색된 레코드에 엄격히 근거(grounding)해야 합니다. Adigwe Mail 같은 프로젝트에서는 엄격한 시스템 프롬프트와 멀티 프로바이더 페일오버 체인을 사용해, 1차 모델이 실패하거나 드리프트가 발생해도 폴백 모델이 동일한 그라운딩 제약을 그대로 따르도록 보장합니다.

## 효과적인 사람 승인 워크플로 만들기

human-in-the-loop 제어 메커니즘을 구축하려면 검토 과정이 지루하지 않고 빠르게 느껴지도록 UI를 설계해야 합니다. AI 제안을 검토하는 데 수동으로 작업하는 것보다 더 오랜 시간이 걸린다면, 사용자는 안전장치를 그냥 우회해버릴 것입니다.

내부 CRM과 거래 도구에서는 AI가 하려는 작업을 diff 스타일로 명확하게 보여주는 인터페이스를 사용합니다. 예를 들어 견적서를 브랜드화된 PDF 제안서로 변환할 때, 사용자는 모델이 미리 채워 넣은 가격, 부가세, 결제 플랜을 확인할 수 있습니다. 버튼 한 번만 누르면 발송이 승인되고, 백엔드가 문서를 생성해 전송합니다.

```python
# Simplified example of an approval-gated AI action queue
def queue_ai_proposal(tenant_id, proposed_action):
# Ensure the model never executes directly
assert proposed_action.type in ["send_email", "update_claim", "generate_proposal"]
db.approval_queue.insert({
"tenant_id": tenant_id,
"payload": proposed_action.dict(),
"status": "pending_human_review",
"created_at": datetime.utcnow()
})
```

이 경계를 데이터베이스 스키마 레벨에서 강제합니다. 큐에 들어간 레코드는 반드시 인증된 사용자에 의해 "pending"에서 "approved"로 명시적인 상태 변경이 일어나야 하는데요, 이 구조 덕분에 자율 에이전트가 제멋대로 폭주할 위험을 없앨 수 있습니다.

## 배운 점

실제 비즈니스 운영을 위한 AI 시스템을 만들면서 겸손함을 배웠습니다. 아무리 정교한 신경망이라도 결국은 확률적 텍스트 예측기일 뿐입니다. 실제 비즈니스는 결정론적 보장, 예측 가능한 데이터베이스, 명확한 감사 추적(audit trail) 위에서 돌아갑니다. LLM을 자율적인 의사결정자가 아니라 고속 제안 엔진으로 취급함으로써, 환자 기록이나 인보이스, 금융 포트폴리오를 사용자가 실제로 신뢰할 수 있는 AI 기능으로 출시할 수 있었습니다.

**LLM이 직접 액션을 실행하면 안 되는 이유는?**
LLM은 확률적 모델이기 때문에 환각(hallucination)을 일으키거나 엣지 케이스를 잘못 해석할 수 있습니다. 결정론적 검증 없이 데이터베이스 쓰기나 API 호출을 직접 실행하도록 허용하면 데이터 손상, 금전적 손실, 규제 위반으로 이어질 위험이 있습니다.

**프로덕션 RAG에서 모델 장애는 어떻게 처리하나요?**
실시간 모델 디스커버리, 헤징(hedging), 자동 쿨다운 기능을 갖춘 멀티 프로바이더 AI 체인을 사용합니다. 1차 LLM API가 타임아웃되거나 잘못된 형식의 구조화 데이터를 반환하면, 동일한 엄격한 시스템 프롬프트와 그라운딩 규칙을 유지한 채 보조 모델로 페일오버됩니다.

**AI 액션의 감사 추적은 어떻게 저장하는 게 좋나요?**
모든 AI 제안은 실제로 검색된 청크(chunk)와 승인한 사용자의 ID까지 함께 불변 타임스탬프가 찍힌 관계형 데이터베이스 테이블에 기록되어야 합니다. 이렇게 해야 컴플라이언스 감사와 디버깅에 필요한 완전한 추적성(traceability)을 확보할 수 있습니다.

## 정리

이 글의 핵심은 "LLM은 제안하고, 시스템은 결정한다"는 원칙입니다. 생성과 실행을 분리하는 파이프라인, 결정론적 규칙 엔진과의 교차 검증, 빠르고 명확한 승인 UI, 그리고 불변 타임스탬프 기반의 감사 로그 — 이 네 가지가 프로덕션 RAG 시스템을 신뢰할 수 있게 만드는 핵심 장치입니다. 헬스케어나 금융뿐 아니라 일반적인 비즈니스 자동화 도구를 만드는 프론트엔드/풀스택 개발자라면, AI가 생성한 결과물을 사용자에게 바로 노출시키기 전에 "검증 레이어"와 "승인 게이트"를 어디에 둘지부터 설계에 포함시키는 게 실무적으로 중요합니다.

## 참고 자료

- [원문 링크](https://dev.to/ogom_adigwe/building-production-rag-systems-with-human-in-the-loop-controls-3n3e)
- via DEV Community

## 관련 노트

- [[2026-12-31|2026-12-31 Dev Digest]]
