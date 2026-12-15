---
title: "Perplexity Agent API에 브라우저가 추가됐다: 스크린샷 대신 접근성 트리로 움직이는 에이전트"
tags: [dev-digest, tech]
type: study
tech:
  - frontend
level: ""
created: 2026-12-16
aliases: []
---

> [!info] 원문
> [Perplexity: The Browser in the Agent API](https://www.perplexity.ai/hub/blog/introducing-the-browser-in-the-agent-api) · Hacker News (Top)

## 핵심 개념

> [!abstract]
> Perplexity가 Agent API에 Chromium 기반 브라우저 툴을 추가했다. 스크린샷 대신 접근성 트리를 활용해 모델 호출 없이도 변경사항을 읽고 대응할 수 있으며, Code Mode를 통해 한 번 작성한 추출 코드를 루프로 재사용해 여러 페이지를 빠르게 순회한다. BU Bench V2.1에서 GPT-6.2 Sol, Claude Opus 5.5, Gemini 4 Neon 모두 벤더 자체 브라우저 툴보다 높은 점수를 기록했고, DeepSearchQA에서도 정답률이 개선됐다.

## 아티클

# Perplexity Agent API에 브라우저가 추가됐다: 스크린샷 대신 접근성 트리로 움직이는 에이전트

검색만으로는 웹의 많은 정보에 닿을 수 없습니다. 상품 가격을 보려면 옵션을 먼저 선택해야 하고, 원하는 레코드를 찾으려면 폼을 제출해야 하는 경우가 흔하죠. Perplexity가 자사 Agent API에 브라우저 툴을 추가한 배경도 여기에 있습니다. 이번 글에서는 이 브라우저 툴이 기존 컴퓨터 사용(computer-use) 도구들과 어떻게 다른지, 그리고 실제 벤치마크에서 어떤 성능 차이를 보였는지 정리해봅니다.

## 샌드박스 안의 Chromium, 그리고 Code Mode

새로 추가된 브라우저 툴은 에이전트의 샌드박스 안에서 Chromium을 직접 구동합니다. 여기에 "Code Mode"라는 방식이 결합되는데, 모델이 짧은 스크립트를 작성해서 페이지를 열고, 상호작용하고, 결과를 읽어내는 구조입니다. 즉 모델이 매번 "다음에 뭘 할지"를 판단해서 호출하는 게 아니라, 한 번에 여러 단계를 처리하는 코드를 작성해 실행시키는 방식입니다.

실제 사례로 공개된 작업을 보면 체감이 됩니다. "GitHub 오늘의 트렌딩 레포 20개의 이름, 언어, 총 스타 수, 오늘의 스타 수, 그리고 각 레포 페이지의 라이선스와 최신 릴리스를 정리해서 trending.csv로 저장하고, 1위 레포 README의 첫 이미지가 무엇을 보여주는지 알려줘"라는 작업을 16스텝, 106번의 브라우저 액션, 341초, $0.14의 비용으로 완료했습니다. 이 중 9번째와 12번째 스텝이 각각 40번의 브라우저 액션을 수행했는데, 이는 20개 레포 페이지를 순회하며 정보를 추출하는 반복 작업이었습니다. 최종 결과는 trending.csv 파일과 "1위 레포 README의 첫 이미지는 npm 배지 v1.15.0"이라는 답변이었습니다.

## 스크린샷이 아니라 텍스트 먼저

기존의 컴퓨터 사용 도구들은 대부분 스크린샷에 의존합니다. 모델이 이미지를 보고 어디를 클릭할지 판단한 뒤, 클릭 후 다시 이미지를 보며 결과를 확인하는 식입니다.

Perplexity Agent API의 브라우저는 다르게 접근합니다. 페이지의 구조화된 텍스트 뷰, 즉 "접근성 트리(accessibility tree)"를 모델에게 제공합니다. 스크립트는 이 트리를 이용해 폼을 찾고, Submit을 클릭하고, 변경된 부분만 읽어낼 수 있습니다. 클릭이 실패하면 브라우저가 그 이유를 알려주기 때문에, 추가 모델 호출 없이도 스크립트가 바로 대응할 수 있습니다. 물론 페이지가 실제로 어떻게 보이는지 확인이 필요하면 모델이 스크린샷을 요청할 수도 있습니다.

다음은 Hacker News 메인 페이지에서 첫 번째 댓글 링크를 클릭하고 댓글 스레드 정보를 읽어오는 예시 코드입니다.

```javascript
const { title } = await tools.pplx_browser__browser_navigate({
url: "https://news.ycombinator.com",
});
const { tree } = await tools.pplx_browser__browser_read_tree({
filter_type: "interactive",
});
const link = tree.match(
/link "\d+\scomments" \[ref=(ref_\d+)\]/,
);
if (!link) {
text({ page: title, error: "no comments link in the tree" });
} else {
await tools.pplx_browser__browser_click_ref({ ref: link[1] });
const { found } =
await tools.pplx_browser__browser_wait_for_element({
selector: ".comment-tree",
});
const { tree: thread } =
await tools.pplx_browser__browser_read_tree({});
text({
clicked: link[0],
loaded: found,
thread: thread.match(/RootWebArea "(.+)" \[ref=/)?.[1],
participants: new Set(thread.match(/user\?id=[^"&]+/g))
.size,
treeChars: thread.length,
});
}
```

앞서 언급한 GitHub 트렌딩 작업에서도 이 패턴이 그대로 쓰였습니다. 에이전트는 먼저 한 페이지에 대해 추출 코드를 작성해 실행해보고, 검증이 끝나면 같은 코드를 20개 페이지에 대한 루프로 확장했습니다.

```javascript
// Step 8: 단일 페이지에서 먼저 검증 (1.3초)
await tools.pplx_browser__browser_navigate({url: 'https://github.com/helm/helm',});

// Step 12: 같은 로직을 20개 페이지 루프로 확장 (35초)
async function readRepo(url) {
  await tools.pplx_browser__browser_navigate({ url });
  const page = await tools.pplx_browser__browser_eval_js({
    expression: `({
      license: [...new Set([...document.querySelectorAll('a')]
        .filter(a => /license/i.test(a.textContent) && a.querySelector('.octicon-law'))
        .map(a => a.textContent.trim()))],
      release: document
        .querySelector('a[href*="/releases/tag/"] [class*=releaseName]')
        ?.textContent.trim(),
    })`,
  });
  text(page.value);
  return page.value;
}
const rows = [];
for (const repo of state.repos) {
  rows.push({ name: repo.name, ...(await readRepo(repo.url)) });
}
text(rows);
```

두 번째 패스에서는 페이지 사이에 모델 호출 없이, 40번의 브라우저 액션만으로 20개 페이지를 35초 만에 다시 열었습니다. 그 결과 20개 레포 전부의 라이선스와, 19개 레포의 최신 릴리스를 가져올 수 있었습니다.

## 23개의 함수로 구성된 브라우저 툴

브라우저 툴은 총 23개의 함수를 제공하며, 용도에 따라 다섯 그룹으로 나뉩니다.

- **Read**: `browser_read_tree`(접근성 트리, 재조회 시 변경분만 반환), `browser_eval_js`(JavaScript 실행 후 값 반환), `browser_page_info`(URL, 제목, 스크롤 상태, 열린 다이얼로그 정보)
- **Screenshot**: `browser_screenshot`(현재 탭 뷰포트 이미지), `browser_click_xy`(스크린샷 좌표 기준 클릭)
- **Navigate**: `browser_navigate`, `browser_scroll`, `browser_wait_for_element`, `browser_tabs_create`, `browser_tabs_list`, `browser_tabs_switch`, `browser_tabs_close`, `browser_iframe_target`
- **Act**: `browser_click_ref`(트리 ref 기준 클릭), `browser_fill_input`(텍스트 필드 내용 교체), `browser_type_text`(커서 위치에 텍스트 삽입), `browser_paste_text`(포커스된 요소에 붙여넣기), `browser_press_key`, `browser_dispatch_key`, `browser_select_option`
- **Files**: `browser_downloads`(다운로드 대기 후 워크스페이스로 복사), `browser_upload_file`(워크스페이스 파일을 file input에 설정)
- **Low level**: `browser_cdp`(Chrome DevTools Protocol 원시 명령 전송)

JavaScript를 통해 탭을 열고 전환하거나, 클릭·타이핑·폼 채우기·드롭다운 선택·파일 업로드/다운로드까지 가능하고, 필요하면 스크린샷을 찍어 좌표 클릭을 하거나 응답에 이미지를 포함시킬 수도 있습니다.

## 벤치마크: 벤더 자체 도구보다 높은 점수, 더 높은 비용

Perplexity는 OpenAI, Anthropic, Google 모델들을 대상으로 **BU Bench V2.1**(실제 라이브 웹사이트에서 수행하는 200개 작업 세트)에서 테스트를 진행했습니다. 각 모델은 동일한 작업을 두 번 수행했는데, 한 번은 해당 벤더가 제공하는 자체 브라우저 툴로, 한 번은 Perplexity의 브라우저 툴로 실행했습니다. 두 실행 모두 동일한 Chromium 빌드와 샌드박스 설정을 사용했고, 동일한 모델 저지(judge)가 같은 루브릭으로 채점했습니다.

결과는 다음과 같습니다.

| 모델 | Agent API 브라우저 | 벤더 자체 툴 | 차이 |
|---|---|---|---|
| GPT-6.2 Sol | 75.1% / $0.60 | OpenAI computer use 66.5% / $0.49 | 8.6 ± 1.7점 |
| Claude Opus 5.5 | 67.1% / $1.23 | Anthropic 브라우저 툴 54.3% / $0.86 | 12.8 ± 1.9점 |
| Gemini 4 Neon | 73.5% / $3.05 | Gemini Computer Use 49.5% / $2.60 | 24.0 ± 2.6점 |

세 모델 모두에서 Perplexity의 하니스가 더 높은 점수를 기록했고, 동시에 작업당 비용도 세 경우 모두 더 높았습니다. 모든 차이는 동일 모델 기준으로 작업 단위로 측정된 것입니다.

## 딥 리서치에도 효과가 있다

브라우저 툴은 단순 작업 자동화뿐 아니라 심층 리서치 품질에도 영향을 줍니다. Perplexity는 900개의 리서치 질문으로 구성된 **DeepSearchQA** 벤치마크로 이를 검증했습니다.

예시 질문은 이렇습니다. "2022년 이전에 IUCN 레드리스트에서 '절멸(Extinct)'로 평가된 스페인 종들 중, 가장 최근에 마지막으로 목격된 종은 무엇인가?"

- **검색만 사용**: 에이전트는 "카나리아물떼새(Canarian oystercatcher)"라고 답했고, 1981년까지 목격 기록이 있다고 인용했습니다. 이는 틀린 답이었습니다.
- **브라우저 사용**: 검색 결과에서 해당 새에 대해 여러 다른 날짜가 나오자, 에이전트는 레드리스트 상세 페이지를 열어 접혀 있던 "Assessment Information in detail" 섹션을 펼쳤고, 마지막 목격 연도가 1950년임을 확인했습니다. 이후 에이전트는 "Islamia ateni, 1969년 마지막 목격"이라고 정답을 냈습니다.

전체 900개 중 500개 질문에 대한 측정에서, high effort 레벨 기준 브라우저 없이는 84.2%(질문당 $0.084), 브라우저 사용 시 86.0%(질문당 $0.097)를 기록했습니다. 차이는 1.8 ± 1.2점이었고, 에이전트는 500개 질문 중 53개에서만 브라우저를 열어 사용했습니다. 즉 모든 질문에 브라우저가 필요한 건 아니지만, 필요한 소수의 케이스에서 정답률을 끌어올리는 효과가 있었습니다.

## 실시간으로 브라우저 화면 보기

사용자는 에이전트가 작업하는 동안 브라우저 화면을 실시간으로 볼 수도 있습니다. 라이브 뷰 요청을 보내면 하나의 실행(run)에 한정된 짧은 유효기간의 링크가 반환되고, 이를 iframe에 넣으면 실시간 스트리밍이 가능합니다. 이 페이지는 API 키 없이도 접근 가능합니다.

```
POST /v1/responses/{id}/browser/live_view
```

```json
{
  "url": "https://<api host>/v1/agent/live_view#lv_********",
  "expires_at": 1796666136
}
```

```html
<iframe
  src="https://<api host>/v1/agent/live_view#lv_********"
></iframe>
```

## Agent API에서 브라우저 사용하기

high, xhigh, ultra 레벨의 effort 설정에서는 브라우저가 기본으로 포함되어 있어 별도 설정이 필요 없습니다.

```bash
curl https://api.perplexity.ai/v1/agent \
-H "Authorization: Bearer $PERPLEXITY_API_KEY" \
-H "Content-Type: application/json" \
-d '{
"effort": "high",
"input": "Get prices of Travel books on books.toscrape.com."
}'
```

커스텀 요청에 브라우저를 추가하려면, `tools` 목록에 `browser`를 `allowed_callers: ["programmatic"]`와 함께 `programmatic_tool_calling` 옆에 명시하면 됩니다. 이때 `max_steps`도 반드시 지정해야 하는데, 모델명을 지정한 요청은 기본적으로 1스텝만 실행되기 때문입니다.

```json
{
  "model": "anthropic/claude-opus-5-5",
  "tools": [
    { "type": "programmatic_tool_calling" },
    {
      "type": "web_search",
      "allowed_callers": ["programmatic"]
    },
    {
      "type": "fetch_url",
      "allowed_callers": ["programmatic"]
    },
    {
      "type": "browser",
      "allowed_callers": ["programmatic"]
    },
    {
      "type": "sandbox",
      "allowed_callers": ["programmatic"]
    }
  ],
  "max_steps": 15,
  "input": "Get prices of Travel books on books.toscrape.com."
}
```

```json
{
  "model": "openai/gpt-6.2-sol",
  "tools": [
    { "type": "programmatic_tool_calling" },
    {
      "type": "browser",
      "allowed_callers": ["programmatic"]
    },
    {
      "type": "sandbox",
      "allowed_callers": ["direct", "programmatic"]
    }
  ],
  "max_steps": 500,
  "reasoning": { "effort": "m..." }
}
```

## 정리

Perplexity Agent API에 추가된 브라우저 툴의 핵심은 스크린샷 기반 컴퓨터 사용 방식에서 벗어나, 접근성 트리를 중심으로 한 텍스트 우선 상호작용과 Code Mode를 결합했다는 점입니다. 모델이 매 단계마다 이미지를 보고 판단하는 대신, 한 번 작성한 추출 로직을 루프로 재사용해 여러 페이지를 빠르게 순회할 수 있습니다.

- 접근성 트리 기반 읽기, 클릭 실패 시 이유 반환 등으로 모델 호출 횟수를 줄이고 효율을 높였습니다.
- BU Bench V2.1에서 GPT-6.2 Sol, Claude Opus 5.5, Gemini 4 Neon 세 모델 모두 벤더 자체 브라우저 도구보다 높은 점수(8.6~24.0점 차이)를 기록했지만, 비용은 모두 더 높았습니다.
- DeepSearchQA 테스트에서는 브라우저 사용 시 84.2%→86.0%로 소폭 개선되었으며, 전체 질문의 약 10%(53/500)에서만 브라우저가 실제로 사용됐습니다. 필요한 순간에만 선택적으로 활용되는 구조입니다.
- 실시간 라이브 뷰 iframe과 23개의 세분화된 브라우저 함수(읽기/스크린샷/탐색/조작/파일/저수준 CDP)를 제공해 실무 적용 폭을 넓혔습니다.

프론트엔드 개발자 입장에서는 접근성 트리를 활용한 UI 자동화·테스트 패턴이 이미 익숙한 개념(Playwright의 접근성 스냅샷 등)과 맞닿아 있다는 점에서, 에이전트가 실제 웹 UI와 상호작용하는 방식의 설계 철학을 참고할 만합니다.

## 참고 자료

- [원문 링크](https://www.perplexity.ai/hub/blog/introducing-the-browser-in-the-agent-api)
- via Hacker News (Top)
- engagement: 32

## 관련 노트

- [[2026-12-16|2026-12-16 Dev Digest]]
