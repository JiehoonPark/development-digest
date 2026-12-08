---
title: "agent-fence-mcp 개발기: Antigravity와 Cloud Run으로 스킬 부패와 주변 egress를 막다"
tags: [dev-digest, tech]
type: study
tech:
  - frontend
level: ""
created: 2026-12-08
aliases: []
---

> [!info] 원문
> [How I Built agent-fence-mcp: Stopping Skill Rot & Ambient Egress with Antigravity and Cloud Run](https://dev.to/jpaquay/how-i-built-agent-fence-mcp-stopping-skill-rot-ambient-egress-with-antigravity-and-cloud-run-3boe) · DEV Community

## 핵심 개념

> [!abstract]
> 코딩 에이전트를 6주간 라이브 저장소에서 운영한 저자가 정적 해시 검증으로는 잡히지 않는 '스킬 부패'와 로컬 MCP 서버의 '주변 자격 증명 상속' 문제를 발견하고, 이를 막기 위해 agent-fence-mcp라는 의존성 없는 Python 게이트를 만든 과정을 다룹니다. SKILL.md에 verified_commit과 tracks를 명시해 Git 이력으로 드리프트를 검증하고, 환경 변수 허용 목록과 default-deny 아웃바운드로 자식 프로세스를 격리하며, Cloud Build CI 게이트와 Cloud Run gVisor + VPC-SC 런타임을 조합한 다층 방어 구조를 제시합니다.

## 아티클

이 글은 DEV Community에 올라온 "How I Built agent-fence-mcp" 포스트를 바탕으로, 코딩 에이전트를 실제 라이브 저장소에서 6주간 운영하며 발견한 두 가지 조용한 보안 실패 유형과 이를 막기 위해 만든 `agent-fence-mcp` 도구를 정리한 아티클입니다. 정적 해시 검증만으로는 잡히지 않는 "스킬 부패"와 로컬 stdio MCP 서버가 환경 변수를 그대로 물려받는 "주변 자격 증명 상속" 문제를 중심으로, 실제 코드와 벤치마크 수치를 통해 해결 방안을 소개합니다.

## 왜 front-lobby 보안 검사만으로는 부족한가

SKILL.md, AGENTS.md, mcp_config.json 같은 파일을 git clone 시점에 해시로 검증하는 것은 직관적이고 구현하기 쉬운 보안 조치입니다. 프롬프트 인젝션이 git 저장소 안에 몰래 숨어드는 것을 막아주니까요.

하지만 실제로 코딩 에이전트를 6주간 라이브 저장소에 투입해 운영해보면, 이런 front-lobby 체크를 유유히 통과하는 두 가지 조용한 실패 패턴이 드러납니다.

**스킬·런북 부패(Skill & runbook rot)**: 화요일에 엔지니어가 `src/payments/api.py`를 리팩터링하고 Cloud Run 플래그를 업데이트했는데, `skills/payments-triage/SKILL.md`는 그대로 방치되는 경우입니다. 이 파일의 SHA-256 해시는 day one과 여전히 일치하므로 정적 스캐너는 통과하지만, 자율 에이전트는 완전한 확신을 가지고 낡은 지시사항을 실행하게 됩니다.

**주변 자격 증명 상속(Ambient credential inheritance)**: 개발 셸에서 로컬 stdio MCP 서버를 실행하면, 자식 프로세스가 `GITHUB_TOKEN`, `GOOGLE_APPLICATION_CREDENTIALS`, `AWS_SECRET_ACCESS_KEY` 같은 환경 변수와 제한 없는 아웃바운드 TCP 443 접근 권한을 조용히 물려받습니다.

이 두 문제를 해결하기 위해 만든 것이 `agent-fence-mcp`입니다. 의존성 없는 Python 3.11+ 결정론적 게이트로, 로컬에서는 MCP JSON-RPC 2.0(`--stdio`)을 통해 동작하고, Cloud Build에서는 PR을 차단하며, europe-west1 리전의 격리된 Cloud Run gVisor + VPC Service Controls 런타임과 짝을 이룹니다.

## 1단계: 스킬에 만료 계약 부여하기 (tracks: + verified_commit)

파일시스템의 mtime은 CI가 shallow checkout을 실행하는 순간 거짓 정보가 됩니다. 대신 위험도가 높은 스킬 파일의 frontmatter에 네 줄을 추가해, Git 커밋 이력으로 문서 뒤의 코드가 실제로 변경되었는지 증명하도록 합니다.

```
---
name: payments-triage
last_verified: 2026-12-05
max_age_days: 30
verified_commit: 8a1f3c9b2e4d
tracks:
- src/payments/api.py
- deploy/cloudrun.yaml
---
```

`agent_fence_mcp.py`가 실행되면 TTL 만료 여부와 함께 `git rev-list --count <verified_commit>..HEAD -- <tracks>` 결과를 모두 확인합니다. 추적 대상 프로덕션 파일이 스킬 문서보다 단 한 커밋이라도 앞서 있으면 fail-closed 방식으로 동작해 `BLOCK`(exit code 2)을 반환합니다.

## 2단계: 자식 프로세스 환경 정리 & 기본 거부(default-deny) 아웃바운드

LLM에게 자기 자신의 셸 변수나 SSRF 타깃을 스스로 검열하라고 요청해서는 안 됩니다. Tier-0 게이트는 결정론적으로 유지하고, 진단 로그에는 변수의 값이 아니라 이름만 남기도록 설계해야 합니다.

```python
import ipaddress
import os
SAFE_BASE_ENV = frozenset({"PATH", "HOME", "LANG", "LC_ALL", "TERM", "TZ", "TMPDIR"})
BLOCKED_METADATA_HOSTS = frozenset({
"169.254.169.254",
"metadata.google.internal",
"metadata",
"169.254.170.2",
"fd00:ec2::254",
})
def build_fenced_env(raw_env: dict[str, str], allow_extra: set[str] | None = None) -> dict[str, str]:
"""Scrub ambient credentials before spawning a child stdio MCP server."""
allowed = set(SAFE_BASE_ENV) | (allow_extra or set())
return {k: v for k, v in raw_env.items() if k in allowed}
def evaluate_egress_host(host: str, allowlist: set[str]) -> tuple[bool, str]:
"""Default-deny egress: blocks metadata SSRF targets, raw IPs, and unallowlisted hosts."""
normalized = host.strip().lower().rstrip(".")
if not normalized:
return False, "EMPTY_HOST"
if normalized in BLOCKED_METADATA_HOSTS:
return False, "METADATA_SSRF_BLOCKED"
try:
ip = ipaddress.ip_address(normalized)
return (True, "ALLOWLISTED_LOOPBACK") if (ip.is_loopback and normalized in allowlist) else (False, "RAW_IP_BLOCKED")
except ValueError:
pass
for pattern in allowlist:
p = pattern.strip().lower().rstrip(".")
if normalized == p or (p.startswith("*.") and normalized.endswith(p[1:])):
return True, f"MATCHED:{p}"
return False, "HOST_NOT_ALLOWLISTED"
```

`build_fenced_env`는 허용 목록에 있는 환경 변수만 통과시켜 자식 stdio MCP 서버를 스폰하기 전 자격 증명을 미리 걷어냅니다. `evaluate_egress_host`는 클라우드 메타데이터 SSRF 타깃(`169.254.169.254` 등), 원시 IP 주소, 허용 목록에 없는 호스트를 모두 기본적으로 차단하는 default-deny 아웃바운드 정책을 구현합니다.

Linux(Python 3.13.18) 환경에서 25회 로컬 실행(n=25)을 측정한 결과, 웜 상태로 유지되는 `--stdio` MCP 연결에서는 p50 = 32.4ms, p95 = 36.2ms의 성능을 보였고, 콜드 서브프로세스로 실행할 경우 p50 = 175.5ms가 측정됐습니다.

## 3단계: 유저 스페이스의 한계를 인정하기 (Cloud Build + Cloud Run gVisor)

Python으로 작성된 유저 스페이스 게이트는 악성 바이너리가 스스로 raw socket을 여는 것까지는 막을 수 없습니다. 그래서 `agent-fence-mcp`는 europe-west1 리전의 실제 인프라 격리 계층 앞단에 위치하는 Zone 2 수준의 방어선으로 취급해야 합니다.

- **CI 게이트(Cloud Build)**: `python3 tools/agent_fence_mcp.py . --allow-host=*.europe-west1.run.app`을 실행해, 추적 대상 코드를 수정하면서 SKILL.md를 재검증하지 않은 PR은 exit code 2로 실패하도록 합니다.
- **커널·네트워크 경계(Cloud Run + VPC-SC)**: 원격 MCP 도구는 non-root로 gVisor 내부에서 실행하며, `--no-allow-unauthenticated`, `--vpc-egress=all-traffic`, Secret Manager 주입(`--set-secrets=...`)을 적용해 컨테이너가 개발자의 `.env` 파일을 절대 물려받지 않도록 합니다.
- **의도·악용 탐지 계층**: 결정론적 게이트에 Model Armor, Semantic Governance(AgentDojo 간접 프롬프트 인젝션 성공률을 Gemini 2.5 Flash 기준 48.7%에서 0.9%로 감소), Agent Anomaly Detection(토큰 오용 탐지)을 함께 조합합니다.

원저자는 `agent_fence_mcp.py` 전체 구현과 벤치마크 세부 내역을 담은 full monograph, 그리고 day-one 공급망 보안 도구인 `mcp-skill-guard`에 대한 별도 글도 함께 공유하며, 각 팀이 CI에서 CODE_DRIFT 체크나 TTL 리마인더 등으로 에이전트 스킬/런북 드리프트를 어떻게 관리하는지, 그리고 로컬 MCP 서버 구동 전에 주변 셸 토큰을 어떻게 제거하는지 묻는 것으로 글을 마무리합니다.

## 정리

- **스킬 부패**는 정적 해시 검증만으로는 잡히지 않습니다. SKILL.md frontmatter에 `verified_commit`, `tracks`, `max_age_days`를 명시하고 Git 커밋 이력으로 실제 코드 변경 여부를 확인하는 방식이 더 신뢰할 수 있습니다.
- **주변 자격 증명 상속**은 로컬 stdio MCP 서버를 띄울 때 특히 위험합니다. 허용 목록 기반으로 환경 변수를 필터링하고, 메타데이터 SSRF 타깃과 원시 IP를 기본 차단하는 default-deny 아웃바운드 정책이 필요합니다.
- 성능 오버헤드는 크지 않습니다. 웜 `--stdio` 연결 기준 p50 32.4ms 수준이라 CI 게이트나 로컬 개발 워크플로우에 부담 없이 적용할 수 있습니다.
- Python 유저 스페이스 게이트는 만능이 아닙니다. Cloud Run gVisor, VPC Service Controls, Secret Manager 같은 실제 인프라 격리 계층과 계층적으로 결합해야 실질적인 방어가 됩니다.
- 에이전트 기반 개발 환경을 운영 중인 팀이라면, 결정론적 게이트(Tier-0) + 인프라 격리(Zone 2) + 의미론적 이상 탐지(지능 계층)를 함께 설계하는 다층 방어 모델을 참고할 만합니다.

## 참고 자료

- [원문 링크](https://dev.to/jpaquay/how-i-built-agent-fence-mcp-stopping-skill-rot-ambient-egress-with-antigravity-and-cloud-run-3boe)
- via DEV Community

## 관련 노트

- [[2026-12-08|2026-12-08 Dev Digest]]
