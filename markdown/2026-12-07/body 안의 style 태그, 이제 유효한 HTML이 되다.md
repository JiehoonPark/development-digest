---
title: "body 안의 style 태그, 이제 유효한 HTML이 되다"
tags: [dev-digest, tech, css]
type: study
tech:
  - css
level: ""
created: 2026-12-07
aliases: []
---

> [!info] 원문
> [Style in body is now valid HTML](https://olliewilliams.xyz/blog/style-in-body-now-valid/) · Hacker News (Top)

## 핵심 개념

> [!abstract]
> HTML 검증기가 최근 업데이트되면서 body 안에 style 요소를 넣는 것이 조건부로 유효한 마크업으로 인정받게 되었습니다. 조건은 style 요소가 부모의 첫 번째 자식이어야 하고, 내부 CSS 규칙이 모두 @scope 안에 감싸져 있어야 한다는 것입니다. 브라우저는 이전부터 이 패턴을 지원해왔지만 명세상 검증기 기준으로는 최근에야 유효해졌습니다.

## 아티클

HTML 명세와 브라우저 동작이 오랫동안 미묘하게 어긋나 있던 부분이 최근 정리됐습니다. `<style>` 요소를 `<body>` 안에 넣는 방식인데요, 브라우저에서는 예전부터 멀쩡하게 동작했지만 HTML 검증기(validator) 기준으로는 줄곧 유효하지 않은 마크업이었습니다. 이번 업데이트로 특정 조건을 만족하면 `<body>` 내부의 `<style>`도 정식으로 유효한 HTML로 인정받게 되었습니다.

## 무엇이 바뀌었나

2026년 12월 1일 업데이트된 HTML 검증기는 `<body>` 안에 `<style>` 요소를 넣는 것을 허용합니다. 단, 아무렇게나 넣어도 되는 건 아니고 다음 두 가지 조건을 모두 충족해야 합니다.

1. `<style>` 요소는 반드시 부모 요소의 **첫 번째 자식(first child)**이어야 합니다.
2. `<style>` 요소 안의 모든 규칙은 반드시 `@scope` 규칙 안에 들어 있어야 합니다.

즉, 단순히 `<style>`을 `<body>` 어딘가에 끼워 넣는 게 아니라, CSS 스코핑(scoping)을 명시적으로 선언한 상태에서만 허용된다는 뜻입니다.

## 유효한 예시

```html
<body>
  <div>
    <style>
      @scope {
        h1 {
          color: yellowgreen;
        }
      }
    </style>
    <h1>Testing</h1>
  </div>
</body>
```

위 코드에서는 `<style>`이 `<div>`의 첫 번째 자식이고, 내부 규칙이 `@scope` 블록 안에 감싸져 있어 조건을 모두 만족합니다.

## 유효하지 않은 예시

```html
<body>
  <div>
    <h1>Testing</h1>
    <style>
      h1 {
        color: yellowgreen;
      }
    </style>
  </div>
</body>
```

이 경우는 두 가지 이유로 무효 처리됩니다. 첫째, `<style>`이 `<div>`의 첫 번째 자식이 아니라 `<h1>` 다음에 위치해 있습니다. 둘째, 내부 CSS 규칙이 `@scope`로 감싸져 있지 않고 전역 선택자(`h1`)를 그대로 사용하고 있습니다.

## 정리

- HTML 검증기가 업데이트되면서 `<body>` 안의 `<style>` 요소가 조건부로 유효한 마크업이 되었습니다.
- 조건은 두 가지입니다: `<style>`이 부모의 첫 번째 자식일 것, 그리고 내부 규칙이 전부 `@scope` 안에 있을 것.
- 브라우저는 예전부터 이런 마크업을 문제없이 렌더링해왔지만, 검증기 차원에서는 이제야 명세와 실제 동작이 일치하게 된 것입니다.
- 컴포넌트 단위로 마크업과 스타일을 묶어서 작성하는 패턴(예: 템플릿 조각, 서버 컴포넌트 등)을 쓰는 경우, `@scope`를 활용하면 전역 CSS 오염 없이 `<body>` 내부에 스타일을 안전하게 배치할 수 있다는 점에서 실무적으로 참고할 만합니다.

## 참고 자료

- [원문 링크](https://olliewilliams.xyz/blog/style-in-body-now-valid/)
- via Hacker News (Top)
- engagement: 46

## 관련 노트

- [[2026-12-07|2026-12-07 Dev Digest]]
