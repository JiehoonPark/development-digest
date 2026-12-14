---
title: "Remote HTTP MCP로 구축하는 영상-프롬프트 자동화 파이프라인"
tags: [dev-digest, tech]
type: study
tech:
  - frontend
level: ""
created: 2026-12-14
aliases: []
---

> [!info] 원문
> [Building Automated Video-to-Prompt Pipelines with Remote HTTP MCP](https://dev.to/jiaoshuo1997/building-automated-video-to-prompt-pipelines-with-remote-http-mcp-40ia) · DEV Community

## 핵심 개념

> [!abstract]
> 이 글은 로컬 FFmpeg·ASR 글루 코드의 운영 부담을 없애기 위해 JSON-RPC 2.0 기반 Remote HTTP MCP 엔드포인트로 영상을 구조화된 프롬프트로 변환하는 파이프라인을 다룹니다. VFR→CFR 전처리, events/assets/shots/segments로 구성된 4계층 JSON 스키마, 의존성 없는 Python 비동기 폴링 클라이언트, 그리고 실제 운영 시 염두에 둬야 할 한계까지 설명합니다.

## 아티클

영상 기반 AI 워크플로우를 자동화하다 보면 의외로 병목은 다운스트림 비디오 생성기가 아니라, 참고 영상을 일관되고 기계가 읽을 수 있는 프롬프트 구조로 바꾸는 과정에서 생깁니다. 팀원마다 로컬 머신에 FFmpeg와 음성 인식(ASR) 스크립트를 제각각 유지보수하다 보면 금세 깨지기 쉬운 파이프라인이 만들어지죠. 이 글에서는 JSON-RPC 2.0 기반 Remote HTTP MCP(Model Context Protocol) 엔드포인트(`https://promptvv.com/api/mcp`)를 이용해 영상을 구조화된 프롬프트로 변환하는 자동화 파이프라인을 어떻게 구성하는지 정리합니다. VFR→CFR 전처리, 4계층 JSON 출력 스키마, 의존성 없는 Python 비동기 폴링 클라이언트, 그리고 실제 운영 시 염두에 둬야 할 한계까지 다룹니다.

## 로컬 파이프라인이 아니라 Remote HTTP MCP를 쓰는 이유

로컬에서 직접 영상 분석 파이프라인을 운영하면 운영 부담이 빠르게 누적됩니다.

- OS마다 시스템 ffmpeg 버전이 제각각이고
- 모바일 클립은 가변 프레임레이트(VFR)를 가지고 있어 타임스탬프가 흔들리고
- 샷 전환 구간에서 ASR 타임스탬프가 어긋나며
- 스크립트와 에이전트 세션마다 프롬프트 포맷이 달라지는

문제가 쌓이게 됩니다. 영상 분석 기능을 Remote HTTP MCP 엔드포인트(`https://promptvv.com/api/mcp`)로 노출하면 이런 문제들을 깔끔하게 해결할 수 있습니다.

- **에이전트와 배치 잡 모두에 동일한 프로토콜**: 같은 JSON-RPC 2.0 인터페이스가 MCP 호환 AI 어시스턴트 안에서도, 순수 Python CI 스크립트에서도 그대로 동작합니다.
- **무거운 로컬 미디어 바이너리 불필요**: 가벼운 서버리스 함수나 컨테이너는 outbound HTTPS만 있으면 됩니다.
- **예측 가능한 구조화 출력**: 다운스트림 생성·검수 파이프라인이 자유 형식 텍스트가 아니라 검증된 JSON 필드를 소비합니다.

서비스 개요는 promptvv 사이트에서, API/MCP 통합 세부사항은 개발자 문서에서 확인할 수 있습니다.

## 전처리 노트: VFR → CFR 정규화

업로드 전에 로컬에서 클립을 전처리한다면—특히 휴대폰 화면 녹화나 메신저 앱에서 내보낸 영상이라면—가변 프레임레이트(VFR)를 주의해야 합니다. VFR은 ffmpeg의 키프레임 추출 타임스탬프와 실제 발화 구간을 서로 어긋나게 만듭니다.

샷 감지나 타임스탬프 정렬 전에 고정 프레임레이트(CFR)로 정규화해야 합니다.

```
ffmpeg -y -hide_banner -i input_vfr.mp4 \
-vsync cfr -r 30 \
-c:v libx264 -preset fast -crf 22 \
-c:a aac -b:a 128k \
output_cfr.mp4
```

이렇게 하면 샷 타임라인의 `start_sec`과 `end_sec`이 추출된 키프레임, 그리고 실제 발화 구간과 정확히 맞아떨어지게 됩니다.

## 4계층 구조화 JSON 출력 스키마

중간 표현을 표준화하면 영상 이해 단계와 다운스트림 영상 생성기를 분리할 수 있습니다.

```json
{
"events": [
"Subject opens the package on a sunlit desk",
"Close-up demonstration of the core feature",
"Subject delivers the closing takeaway toward camera"
],
"assets": {
"characters": ["Creator wearing a neutral linen shirt, warm natural lighting"],
"scenes": ["Minimal wooden desk next to a bright window, soft depth of field"],
"props": ["Product unit in matte finish, small ceramic mug in background"]
},
"shots": [
{
"shot_id": 1,
"start_sec": 0.0,
"end_sec": 3.4,
"shot_size": "medium close-up",
"camera_move": "slow push-in",
"action": "Subject places the item centered on the desk and looks up",
"dialogue": "Here is the detail most people miss on day one."
}
],
"segments": [
{
"segment_id": 1,
"target_duration_sec": 15,
"prompt": "Ready-to-paste segment prompt combining assets, shots, camera moves, and timing"
}
]
}
```

`events`(전체 이야기 흐름), `assets`(인물·장면·소품), `shots`(카메라·연기·대사), `segments`(생성기 단위 청크)를 분리해 관리하면, 샷 전환 사이에서 캐릭터나 장면이 흐트러지는 문제를 막을 수 있고, 긴 클립도 생성기가 다루기 좋은 크기로 깔끔하게 쪼갤 수 있습니다.

## Remote HTTP MCP용 최소 Python 클라이언트

아래는 Python 3.11+의 `urllib.request`만 사용하는 의존성 없는 클라이언트입니다. `https://promptvv.com/api/mcp`에 JSON-RPC 2.0 요청을 보내며, 작업 제출 시 idempotency key를 붙이고 제한된 지수 백오프로 비동기 폴링을 수행합니다.

```python
#!/usr/bin/env python3
"""Minimal JSON-RPC 2.0 client for Remote HTTP MCP video-to-prompt pipelines."""
from __future__ import annotations
import json
import os
import time
import urllib.error
import urllib.request
import uuid
from typing import Any
DEFAULT_MCP_ENDPOINT = "https://promptvv.com/api/mcp"
class RemoteMCPClient:
def __init__(self, api_key: str, endpoint: str = DEFAULT_MCP_ENDPOINT, timeout: int = 30) -> None:
self.endpoint = endpoint.rstrip("/")
self.api_key = api_key
self.timeout = timeout
def call_tool(
self,
name: str,
arguments: dict[str, Any],
request_id: str | None = None,
) -> dict[str, Any]:
payload = {
"jsonrpc": "2.0",
"id": request_id or str(uuid.uuid4()),
"method": "tools/call",
"params": {"name": name, "arguments": arguments},
}
req = urllib.request.Request(
self.endpoint,
data=json.dumps(payload).encode("utf-8"),
headers={
"Content-Type": "application/json",
"Accept": "application/json",
"Authorization": f"Bearer {self.api_key}",
},
method="POST",
)
try:
with urllib.request.urlopen(req, timeout=self.timeout) as resp:
body = json.loads(resp.read().decode("utf-8"))
except urllib.error.HTTPError as exc:
detail = exc.read().decode("utf-8", errors="replace")
raise RuntimeError(f"MCP HTTP {exc.code}: {detail}") from exc
if "error" in body:
raise RuntimeError(f"MCP RPC error: {body['error']}")
return body["result"]
def list_tools(self) -> dict[str, Any]:
payload = {"jsonrpc": "2.0", "id": "list-1", "method": "tools/list", "params": {}}
req = urllib.request.Request(
self.endpoint,
data=json.dumps(payload).encode("utf-8"),
headers={
"Content-Type": "application/json",
"Accept": "application/json",
"Authorization": f"Bearer {self.api_key}",
},
method="POST",
)
with urllib.request.urlopen(req, timeout=self.timeout) as resp:
return json.loads(resp.read().decode("utf-8"))
def submit_and_poll(self, video_url: str, max_wait_sec: int = 300) -> dict[str, Any]:
idempotency_key = str(uuid.uuid4())
submitted = self.call_tool(
"submit_video_analysis",
{"source_url": video_url, "idempotency_key": idempotency_key},
request_id=idempotency_key,
)
job_id = submitted["job_id"]
deadline = time.monotonic() + max_wait_sec
delay = 2.0
while time.monotonic() < deadline:
status = self.call_tool("get_analysis_status", {"job_id": job_id})
state = status.get("status")
if state == "completed":
return status["result"]
if state == "failed":
raise RuntimeError(f"Job {job_id} failed: {status.get('error')}")
time.sleep(delay)
delay = min(delay * 1.5, 15.0)
raise TimeoutError(f"Job {job_id} timed out after {max_wait_sec}s")
if __name__ == "__main__":
api_key = os.environ["PROMPTVV_API_KEY"]
client = RemoteMCPClient(api_key=api_key)
print(json.dumps(client.list_tools(), ensure_ascii=False, indent=2))
```

### 엔지니어링 모범 사례

- 자동화 스텝에 도구 이름을 하드코딩하기 전에, 먼저 `tools/list`를 호출해 정확히 어떤 도구와 인자 스키마가 제공되는지 확인해야 합니다.
- 네트워크 재시도로 인해 중복 작업이 생기지 않도록, 각 `idempotency_key`를 원본 에셋 ID와 함께 저장해둬야 합니다.
- 결과를 다운스트림으로 넘기기 전에, 반환된 4계층 JSON을 검증해야 합니다. `shots`가 비어있지 않은지, `start_sec < end_sec`이 단조증가하는지, `segments`가 목표 길이 제한 안에 들어오는지 등을 확인합니다.

## 실무에서 지켜야 할 현실적인 한계

영상-프롬프트 워크플로우를 프로덕션에 투입하기 전에, 다음 세 가지 현실적인 경계를 명심해야 합니다.

- **픽셀 단위로 동일한 복제가 아님**: 리버스 엔지니어링은 샷 구조, 카메라 언어, 페이싱, 서사적 비트를 학습과 창작적 응용을 위해 추출하는 것이지, 다운스트림 생성기에서 프레임 단위로 완전히 동일한 복제본이 나온다는 보장은 아닙니다.
- **비공개 또는 로그인 필요 링크**: 원격으로 가져올 수 있는 것은 공개적으로 접근 가능한 공유 URL뿐입니다. 비공개, 보호된, 혹은 인증이 필요한 영상은 로컬에서 다운로드한 뒤 파일로 업로드해야 합니다.
- **긴 영상**: 아주 긴 녹화본은 배치 분석 전에 장면이나 챕터 단위로 분할해야, 샷 단위 디테일이 선명하고 예측 가능하게 유지됩니다.

## 정리

표준화된 4계층 JSON 스키마(`events`, `assets`, `shots`, `segments`)와 가벼운 JSON-RPC 2.0 기반 Remote HTTP MCP 클라이언트를 결합하면, 그때그때 수작업으로 처리하던 클립 분해 작업을 재현 가능한 파이프라인으로 전환할 수 있습니다.

- 로컬 FFmpeg/ASR 글루 코드를 팀원 각자 유지보수하는 대신, 단일 HTTP 엔드포인트로 영상 분석을 노출하면 에이전트와 배치 스크립트 양쪽에서 동일한 인터페이스를 쓸 수 있습니다.
- VFR 클립은 반드시 CFR로 정규화한 뒤 샷 감지·타임스탬프 정렬을 수행해야 타이밍 어긋남을 막을 수 있습니다.
- `events/assets/shots/segments`로 분리된 구조화 출력은 캐릭터·장면 드리프트를 방지하고, 긴 영상을 생성기 단위로 깔끔하게 쪼갤 수 있게 해줍니다.
- 실제 도입 전에는 `tools/list`로 스키마를 먼저 확인하고, idempotency key 저장과 출력 검증 로직을 반드시 넣어야 합니다.
- 픽셀 단위 완전 복제 불가, 비공개 링크 미지원, 장시간 영상의 사전 분할 필요성 등 서비스의 현실적 한계도 함께 고려해야 합니다.

## 참고 자료

- [원문 링크](https://dev.to/jiaoshuo1997/building-automated-video-to-prompt-pipelines-with-remote-http-mcp-40ia)
- via DEV Community

## 관련 노트

- [[2026-12-14|2026-12-14 Dev Digest]]
