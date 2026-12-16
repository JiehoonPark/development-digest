---
title: "Next.js 2026년 12월 보안 릴리스: 7건 취약점 패치와 미들웨어 인가 정책 변화"
tags: [dev-digest, tech, nextjs]
type: study
tech:
  - nextjs
level: ""
created: 2026-12-16
aliases: []
---

> [!info] 원문
> [December 2026 Security Release](https://nextjs.org/blog/december-2026-security-release) · Next.js Blog

## 핵심 개념

> [!abstract]
> Next.js가 v16.5.2(Active LTS)와 v15.5.31(Maintenance LTS)을 통해 자격 증명 노출, DoS, XSS 등 7건의 보안 이슈를 패치했습니다. 특히 이번 릴리스부터 Proxy(미들웨어) 우회를 더 이상 취약점이 아닌 일반 버그로 재분류하기로 하면서, 인가 로직을 미들웨어가 아닌 데이터에 가까운 곳에서 처리해야 한다는 기존 권고가 공식 정책으로 굳어졌습니다. High 등급 5건, Medium 등급 3건의 이슈가 이번 패치에 포함되었습니다.

## 아티클

Next.js 팀이 2주 전 예고했던 보안 업데이트가 정식으로 공개되었습니다. v16.5.2(Active LTS)와 v15.5.31(Maintenance LTS)에 여러 보안 이슈에 대한 패치가 포함되어 있으며, Next.js를 사용 중인 모든 애플리케이션은 가능한 빨리 의존성을 업데이트해야 합니다.

```
npm install next@15.5.31 # for 15.5
npm install next@16.5.2 # for 16.5
```

이번 릴리스에서 눈여겨볼 점은 단순히 취약점 패치 목록만이 아니라, Next.js 팀이 **Proxy(미들웨어) 우회 이슈의 분류 기준 자체를 변경**했다는 사실입니다. 이 글에서는 그 정책 변화와 함께, 실제로 패치된 7가지 보안 이슈의 내용을 정리해보겠습니다.

## Proxy(미들웨어) 우회, 더 이상 취약점으로 분류하지 않는다

이번 릴리스부터 Next.js 팀은 Proxy(미들웨어) 우회 문제를 보안 취약점이 아니라 일반 버그로 재분류하기로 했습니다. 즉, 앞으로 이런 이슈는 보안 권고(GHSA) 없이 일반적인 릴리스 프로세스를 통해 수정됩니다.

근거는 명확합니다. **Proxy는 애초에 인가(authorization) 경계가 아니라는 것**입니다. Next.js 팀은 지난 1년간 인가 검사를 Proxy 단에서 하지 말고, 데이터에 가까운 지점 — Server Component, Server Action, Route Handler, 혹은 별도의 데이터 접근 계층(data access layer) — 에서 수행하라고 권고해왔습니다. 이 가이드를 따른 애플리케이션이라면 요청이 Proxy를 우회하더라도 실질적인 피해가 발생하지 않습니다. Next.js 팀은 이미 대부분의 애플리케이션이 Proxy에 의존하던 인가 방식에서 이러한 패턴으로 넘어왔을 것으로 보고 있습니다.

이 정책 변경에 따라, 2주 전 예고 발표에서 취약점으로 집계됐던 이슈 2건이 이번에 버그로 재분류되어 이번 릴리스의 보안 권고 목록에서 제외되었습니다.

## 이번에 패치된 보안 이슈들

### Server Action 리다이렉트 체인을 통한 플랫폼 자격 증명 노출 (High)
**GHSA-4f2j-f7g9-g3gf**

App Router에서 Server Action의 리다이렉트 체인이 공격자가 제어하는 origin으로 플랫폼 자격 증명을 노출할 수 있는 문제입니다. Server Action이 앱 내부 라우트로 리다이렉트한 뒤, 그 라우트가 다시 공격자가 제어하는 외부 origin으로 리다이렉트하는 경우에 발생합니다. 실제 영향 범위는 서버가 가진 민감한 커스텀 헤더의 존재 여부와 해당 자격 증명의 권한 범위에 따라 달라집니다.

### 안전하지 않은 distDir 설정으로 인한 빌드 산출물 및 Server Action 암호화 키 노출 (High)
**GHSA-rq6j-fh97-5944**

운영자가 설정한 빌드 출력 디렉터리(distDir)가 정적 파일 서빙 루트와 겹치는 경우, Server Action 암호화 키를 포함한 비공개 빌드 산출물이 노출될 수 있습니다. 기본값인 `.next` 출력 디렉터리를 그대로 사용하는 경우에는 이 설정 문제의 영향을 받지 않습니다. 또한 클로저 비밀 정보를 실제로 복구하려면 대응하는 암호화된 bound-action 값까지 추가로 필요합니다.

### 스트리밍 Route Handler의 자동 HEAD 처리로 인한 미인증 DoS (High)
**GHSA-88fg-wmqf-r2vf**

인증 없이도 스트리밍 Route Handler에 HEAD 요청을 보내면 무제한 메모리 할당을 유발할 수 있습니다. 명시적인 bodyless HEAD 핸들러가 없는 스트리밍 GET Route Handler와, 소비(consumption) 없이도 작업을 계속 진행하는 프로듀서가 있을 때 발생합니다. 반대로 철저하게 수요 기반(demand-driven)으로 동작하는 프로듀서라면 이런 무제한 할당 문제가 생기지 않습니다.

### 조작된 TIFF 이미지로 인한 Image Optimization DoS (High)
**GHSA-8887-pcm3-cj28**

조작된 TIFF 이미지가 Image Optimization 기능에서 서비스 거부(DoS)를 유발할 수 있습니다. 옵티마이저가 허용하는 소스에 공격자가 제어하는 이미지 바이트가 있어야 하는데, 원격 이미지 허용 목록(remote-image allowlist)이 없어도 동일 origin의 사용자 콘텐츠만으로 충분히 악용 가능합니다.

### 극단적인 종횡비(aspect ratio)를 가진 PNG 이미지로 인한 Image Optimization DoS (High)
**GHSA-7v27-pfr2-q832**

극단적인 종횡비를 가진 PNG 이미지 역시 Image Optimization에서 서비스 거부를 유발할 수 있습니다. 마찬가지로 허용된 소스에 공격자가 제어하는 이미지 바이트가 있어야 합니다. 특히 작게 압축된 입력 파일이라도 전체 픽셀 수 제한을 통과하면서 중간 리사이즈 단계에서 거대한 메모리 할당을 일으킬 수 있다는 점이 특징입니다.

### App Router에서 크로스 오리진 링크 프리페치를 통한 XSS (Medium)
**GHSA-v7pf-f7p7-pj9g**

App Router에서 크로스 오리진 `Link` 타겟을 프리페치할 때 크로스 사이트 스크립팅(XSS)이 발생할 수 있습니다. 공격자가 영향을 줄 수 있는 `Link` 타겟을 렌더링하는 애플리케이션에서 segment-cache 프리페치가 활성화되어 있을 때 발생하며, 사용자가 클릭할 필요 없이 페이지를 보기만 해도 악용될 수 있습니다. 다만 CORS와 콘텐츠 보안 정책(CSP) 설정에 따라 악용 가능 여부가 달라질 수 있습니다.

### 중복 쿼리 파라미터를 통한 미들웨어(Proxy) 인가 우회 (Medium)
**GHSA-v3w4-h9c5-whmh**

쿼리 파라미터를 중복으로 보내면 미들웨어(Proxy)에서 강제하는 인가를 우회할 수 있습니다. 쿼리 값에 의존하는 인가 매칭 로직과, 중복된 값 중 첫 번째 값만 독립적으로 읽는 목적지(destination)가 결합될 때 발생합니다. 목적지 쪽에서 실질적인 인가 검사가 이루어진다면 이 문제로 인한 노출을 막을 수 있습니다 — 앞서 언급한 "Proxy는 인가 경계가 아니다"는 원칙이 그대로 적용되는 사례입니다.

### Turbopack의 폰트 페칭이 손상된 인증 기관(CA)을 신뢰하는 문제 (Medium)
**GHSA-ccxq-p9j9-rxm5**

Turbopack의 폰트 페칭 로직이 손상된 인증 기관을 신뢰해, 공격자가 폰트 페칭 과정을 가로챌 수 있는 문제입니다. 이를 악용하려면 공격자가 해당 인증서 발급 능력과 네트워크 위치를 모두 확보해야 하며, 배포된 앱에 대한 인증되지 않은 런타임 요청 공격은 아닙니다.

## Next.js 보안 프로그램

Next.js 팀은 Vercel의 Open Source Bug Bounty를 통해 보안 연구자들과 협력하여 Next.js를 비롯한 오픈소스 프레임워크의 보안을 강화하고 있습니다. 보안 기여에 관심이 있다면 해당 프로그램에 참여할 수 있으며, 보안 프로그램이나 취약점 관리와 관련된 문의는 security@vercel.com으로 보낼 수 있습니다.

## 정리

- v16.5.2(Active LTS), v15.5.31(Maintenance LTS)에 7건의 보안 이슈가 패치되었습니다. High 등급 5건, Medium 등급 3건입니다(단, 미들웨어 중복 쿼리 파라미터 이슈도 Medium으로 Proxy 관련 이슈 중 하나로 포함).
- 가장 중요한 정책 변화는 **Proxy(미들웨어) 우회를 더 이상 보안 취약점으로 다루지 않는다**는 점입니다. 인가 로직은 반드시 Server Component, Server Action, Route Handler, 데이터 접근 계층 등 데이터에 가까운 곳에서 수행해야 하며, 미들웨어는 인가 경계로 설계되어서는 안 됩니다.
- Server Action 리다이렉트 체인, distDir 설정 오류, 스트리밍 Route Handler의 HEAD 처리, Image Optimization의 TIFF/PNG 파싱 등 다양한 지점에서 자격 증명 노출과 DoS 취약점이 발견되었으므로, 커스텀 distDir 설정이나 이미지 최적화 소스 허용 범위를 다시 점검해볼 필요가 있습니다.
- 당장 할 일은 명확합니다: `next@15.5.31` 또는 `next@16.5.2`로 업데이트하고, 인가 로직이 미들웨어에만 의존하고 있지 않은지 코드베이스를 점검하세요.

## 참고 자료

- [원문 링크](https://nextjs.org/blog/december-2026-security-release)
- via Next.js Blog

## 관련 노트

- [[2026-12-16|2026-12-16 Dev Digest]]
