---
title: "ty 1.0 출시: Rust로 만든 초고속 Python 타입 체커"
tags: [dev-digest, tech]
type: study
tech:
  - frontend
level: ""
created: 2026-12-03
aliases: []
---

> [!info] 원문
> [Ty 1.0: Fast Python type checker and language server](https://astral.sh/blog/ty-1.0) · Hacker News (Top)

## 핵심 개념

> [!abstract]
> Astral이 Rust 기반 Python 타입 체커 겸 언어 서버인 ty의 1.0 버전을 출시했습니다. OpenAI는 이미 ty를 기본 타입 체커로 채택해 중앙값 24배 속도 향상과 메모리 73% 절감을 경험했고, 18개 생태계 프로젝트 중 16개에서 가장 빠른 체크 속도를 기록했습니다. 1.0에서는 새로운 제네릭 솔버, Pydantic/Django/pytest 지원, 반환 타입 추론, 자동 수정(--fix), baseline 기반 마이그레이션 등이 추가되어 mypy, Pyright, Pyrefly 대비 정확성과 실무 적용성을 모두 개선했습니다.

## 아티클

# ty 1.0 출시: Rust로 만든 초고속 Python 타입 체커

Python 패키지 매니저 uv와 린터 Ruff로 잘 알려진 Astral이 새로운 도구 ty의 1.0 버전을 공개했습니다. ty는 mypy, Pyright, Pyrefly 같은 기존 타입 체커를 대체하기 위해 Rust로 작성된 Python 타입 체커 겸 언어 서버인데요, OpenAI에서는 이미 ty를 기본 타입 체커로 채택해 수백만 줄에 달하는 Python 코드베이스에 적용하고 있다고 합니다. 이번 글에서는 ty의 성능, 채택 현황, 그리고 1.0에서 새로 추가된 타입 추론 기능들을 살펴보겠습니다.

## 압도적인 성능

Astral의 다른 도구들과 마찬가지로 ty 역시 성능에 집착적으로 매달려 만들어졌습니다. OpenAI 내부에서 ty로 마이그레이션한 결과 **중앙값 기준 24배의 속도 향상**과 **최대 메모리 사용량 73% 감소**를 달성했다고 합니다.

M3 Max 환경에서 캐싱 없이 커맨드라인으로 타입 체크를 수행하는 벤치마크를 진행한 결과, ty는 18개 생태계 프로젝트 중 16개에서 가장 빠른 속도를 보였습니다. 기하평균 기준으로 (역시 Rust로 작성된) Pyrefly보다 1.46배, Zuban보다 3.56배 빠른 수치입니다.

ty의 아키텍처는 "증분성(incrementality)"을 중심으로 설계되어 있어서, 에디터나 장기 실행 프로세스 환경에서 실시간 업데이트가 매우 빠릅니다. (Astral은 앞으로 이 증분성을 에디터 바깥의 워크플로우에도 활용할 계획이라고 밝혔습니다.) 파일 편집 후 진단 결과를 업데이트하는 데 걸리는 시간을 측정한 에디터 벤치마크에서는, 17개 프로젝트 중 14개에서 ty가 가장 빠른 언어 서버로 나타났습니다. Pyrefly보다 7.73배, Zuban보다 3.22배 빠른 수치입니다.

## 빠르게 늘어나는 채택률

ty는 아직 베타 상태였음에도 지난 몇 달간 빠르게 성장해, FastAPI나 tox 같은 널리 쓰이는 프로젝트에서도 채택되었습니다. PyPI 다운로드 수는 2025년 10월부터 2026년 10월 사이 **29배** 증가했습니다.

지난 11월, 가장 많이 다운로드되는 PyPI 패키지 25,000개를 대상으로 진행한 감사에 따르면 타입 체커를 사용하는 저장소 중 11.6%가 ty를 사용하고 있어, mypy와 Pyright에 이어 3위를 기록했습니다. 특히 최근 1년 내 생성된 저장소만 놓고 보면 ty 22.6%, Pyright 26.0%, mypy 62.9%의 분포를 보였습니다.

## 단순히 빠른 게 아니라 더 나은 타입 체커

ty는 gradual typing과 set-theoretic typing에 기반한 새로운 접근 방식을 취하고 있습니다. Astral은 이 기반이 단순히 "더 빠른 타입 체커"를 넘어 Python의 타입 시스템과 함께 진화할 수 있는 "더 나은 타입 체커"를 만드는 토대가 될 것이라고 설명합니다.

실제 정확성을 간접적으로 보여주는 지표인 Python typing conformance suite에서, ty는 베타 출시 당시 224건의 false positive와 405건의 false negative를 기록했지만 1.0에서는 각각 14건, 13건으로 크게 줄었습니다. 참고로 mypy는 같은 테스트에서 190건의 false positive와 109건의 false negative를 기록합니다.

### 문맥 기반 타입 추론

1.0에서는 핵심 타입 체크 기능이 대폭 개선되었는데, 새로운 제네릭 솔버와 광범위한 양방향(bidirectional) 추론 지원이 포함됩니다. Astral이 테스트한 8개 타입 체커 중, 아래 예제에서 오타가 난 키를 잡아내고 수정 후에는 함수를 정상 승인한 것은 ty뿐이었습니다.

```python
from typing import TypedDict

class Runner(TypedDict):
    name: str
    seconds: float

def podium(runners: list[Runner]) -> list[Runner]:
    ranked = sorted(
        [*runners, {"name": "Ada", "seconds": 53.2}],
        key=lambda runner: runner["second"],
    )
    return ranked[:3]
```

```
$ ty check podium.py
error[invalid-typed-dict-key]: Unknown key "second" for TypedDict `Runner`
 --> podium.py:12:35
   |
12 |     key=lambda runner: runner["second"],
   |                        ------ ^^^^^^^^
   |                        |
   |                        TypedDict `Runner`
   |
   Did you mean "seconds"?

help: Replace with "seconds"

Found 1 diagnostic
```

ty는 Ada의 딕셔너리도 다른 항목들과 마찬가지로 `Runner` 타입임을 추론해, 그 타입을 정렬 키 람다까지 전달하고 오타 `"second"`를 잡아 `"seconds"`로 수정하라고 제안합니다.

더 극단적인 예시로, 임의 개수의 조건자(predicate)를 결합하는 `satisfies_all`을 보면:

```python
from collections.abc import Callable, Iterable, Sized

def satisfies_all[T](
    *predicates: Callable[[T], bool],
) -> Callable[[T], bool]:
    return lambda x: all(p(x) for p in predicates)

def large_enough(batch: Sized) -> bool:
    return len(batch) >= 3

def all_positive(batch: Iterable[int]) -> bool:
    return all(n > 0 for n in batch)

valid_batch = satisfies_all(large_enough, all_positive)
valid_batch([1, 2, 3])
valid_batch(iter([1, 2, 3]))
```

ty는 `valid_batch`가 길이를 가지면서 정수를 산출하는 입력이 필요하다고 추론해, `Sized & Iterable[int]`를 기대 타입으로 잡습니다. 그 결과 `[1, 2, 3]`은 통과시키고 `iter([1, 2, 3])`은 거부합니다.

```
$ ty check batches.py
error[invalid-argument-type]: Argument is incorrect
 --> batches.py:16:13
   |
16 |     valid_batch(iter([1, 2, 3]))  # TypeError: the iterator has no length
   |                 ^^^^^^^^^^^^^^^
   Expected `Sized & Iterable[int]`, found `Iterator[int]`
```

비교하면, mypy는 결합된 조건자의 입력 타입을 `Never`로 추론해 두 호출 모두 거부하고, Pyright는 `large_enough`에서만 `Sized`를 추론해 `satisfies_all` 호출 자체를 에러 처리합니다. Pyrefly는 `Sized | Iterable[int]`로 추론해 실제로는 런타임 에러가 나는 이터레이터 호출을 통과시켜버립니다.

### Pydantic 등 주요 라이브러리 지원

1.0부터 ty는 Pydantic, Django, pytest, attrs 같은 기초적인 Python 라이브러리를 기본 지원합니다.

```python
from pathlib import Path
from pydantic import BaseModel, Field

class Options(BaseModel):
    output: Path
    simulate: bool = Field(
        default=False,
        strict=True,
        alias="dry_run",
    )

Options(output="./exports", dry_run=True)
Options(output="./exports", dry_run="true")
Options(output="./exports", simulate=True)
```

```
$ ty check options.py
error[invalid-argument-type]: Argument is incorrect
 --> options.py:13:29
   |
13 |     Options(output="./exports", dry_run="true")
   |                                 ^^^^^^^^^^^^^^
   Expected `bool`, found `Literal["true"]`

warning[pydantic-discarded-extra-argument]: Extra argument `simulate` is discarded by Pydantic
 --> options.py:14:8
   |
14 |     Options(output="./exports", simulate=True)
   |             ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
```

ty는 Pydantic이 문자열을 `Path`로 변환해준다는 사실을 알고 있어 `output="./exports"`는 그대로 허용하지만, `strict=True`가 걸린 불리언 필드에 문자열이 들어오면 에러를 냅니다. 또한 `alias="dry_run"`이 설정된 필드에 실제 파라미터명인 `simulate`를 넘기면 Pydantic이 이를 무시한다는 점까지 경고로 알려줍니다.

### 반환 타입 추론

반환 타입 애너테이션이 없는 함수에 대해 옵트인 방식으로 반환 타입을 추론하는 기능도 추가됐습니다.

```python
import json
import logging

def decode(line: str):
    record = logging.makeLogRecord(json.loads(line))
    if not hasattr(record, "id"):
        raise ValueError("Missing record id")
    return record

def show(line: str) -> None:
    record = decode(line)
    print(record.id, record.getMessage())
```

기본적으로 ty는 `decode`의 반환 값을 `Unknown`으로 취급해 `record.id` 접근을 그냥 허용합니다. 하지만 반환 타입 추론을 켜면(`ty check -c 'analysis.return-type-inference="always"'`), `id` 속성 존재 여부를 체크하는 분기까지 추적해 `LogRecord`에 `id: object` 속성이 있다는 사실을 호출부까지 전달합니다. 같은 설정에서 Pyright, Pyrefly, Zuban은 `LogRecord`로 추론은 하지만 `record.id` 접근을 에러로 플래그하고, mypy는 아예 `Any`로 추론해버립니다.

## 진단 시스템과 자동 수정

베타 발표 때부터 강조해온 ty의 진단 시스템은 하나의 경고가 그 원인을 (파일을 넘나들어서도) 연결해서 보여주고, 수정안까지 제안합니다.

```python
from dataclasses import dataclass

@dataclass
class QuizResults:
    scores: tuple[int]

    def average(self) -> float | None:
        if self.scores:
            return sum(self.scores) / len(self.scores)
        return None
```

```
$ ty check quiz.py
warning[redundant-condition]: A 1-element tuple is always truthy
 --> quiz.py:9:12
  |
6 |     scores: tuple[int]
  |             ----------
  |             Inferred as a 1-element tuple due to this annotation
  |             Did you mean `tuple[int, ...]`?
7 |
8 |     def average(self) -> float | None:
9 |         if self.scores:
  |            ^^^^^^^^^^^ Inferred type `tuple[int]` is always truthy
10 |            return sum(self.scores) / len(self.scores)
11 |        return None
  |        ----------- This following statement is unreachable

Found 1 diagnostic
```

`tuple[int]`는 정확히 원소 1개짜리 튜플을 의미하기 때문에, ty는 `if self.scores`가 항상 참이고 그 아래 `return None`은 도달 불가능한 코드라는 사실을 애너테이션까지 추적해서 보여줍니다. 빈 튜플도 허용하려면 `tuple[int, ...]`를 써야 합니다.

1.0에서는 이런 수정안을 `ty check --fix`로 자동 적용할 수도 있습니다.

```python
import typing

class Span(typing.NamedTuple):
    start: int
    end: int

    def midpoint(self) -> int:
        return typing.cast(int, self.start + self.end) // 2
```

```
$ ty check span.py
warning[redundant-cast]: Value is already of type `int`

$ ty check --fix span.py
- return typing.cast(int, self.start + self.end) // 2
+ return (self.start + self.end) // 2
Found 1 diagnostic (1 fixed, 0 remaining).

$ ty check span.py
All checks passed!
```

두 엔드포인트가 모두 `int`이므로 `typing.cast`는 불필요한 코드입니다. `--fix`는 이를 제거하면서도 연산 순서를 보존하기 위해 덧셈 부분의 괄호는 그대로 유지합니다.

## 마이그레이션 지원

기존 프로젝트를 ty로 옮길 때는 `ty check --add-ignore` 명령으로 한 번에 억제(suppression) 주석을 추가할 수 있습니다.

또는 diagnostic baseline을 설정하고 `ty check --update-baseline`을 실행해 기존에 존재하던 진단 결과들을 별도 파일로 기록하는 방법도 있습니다. 이 파일을 커밋해두면, CI는 이후 새로 발생하는 에러만 잡아내고 기존 진단들은 시간을 두고 천천히 고칠 수 있습니다.

```python
def invoice_total(cents: int) -> int:
    return str(cents)

invoice_total("1200")
```

baseline은 개별 진단을 저장(`ty-baseline.json`)해두기 때문에, 같은 파일에 새로운 에러가 추가되면 그 호출은 여전히 체크에 실패합니다.

## 스크립트 지원

앞서 uv와 ty 통합 발표에서, PEP 723 인라인 메타데이터로 의존성과 Python 버전 요구사항을 선언하는 독립 실행 스크립트도 타입 체크할 수 있는 기능을 소개한 바 있습니다. uv와의 통합을 통해 ty는 각 스크립트마다 별도의 환경을 자동으로 준비할 수 있어서, 서로 다른 Python 버전이나 충돌하는 의존성을 요구하는 스크립트들까지 프로젝트와 함께 체크할 수 있습니다. 같은 통합 기능이 에디터에서의 자동완성, 코드 탐색, 진단에도 그대로 적용됩니다. 1.0 릴리스부터는 이 통합 기능이 프리뷰로 제공됩니다.

## 정리

- ty는 Rust로 작성된 Python 타입 체커 겸 언어 서버로, 18개 생태계 프로젝트 중 16개에서 가장 빠른 커맨드라인 체크 속도(Pyrefly 대비 1.46배, Zuban 대비 3.56배)와 17개 중 14개에서 가장 빠른 에디터 응답 속도(Pyrefly 대비 7.73배, Zuban 대비 3.22배)를 기록했습니다.
- OpenAI는 이미 ty를 기본 타입 체커로 채택해 중앙값 24배 속도 향상과 메모리 사용량 73% 절감을 경험했고, PyPI 다운로드 수는 1년 사이 29배 증가했습니다.
- 단순한 속도 개선을 넘어, gradual/set-theoretic typing 기반의 새로운 제네릭 솔버와 양방향 추론으로 TypedDict 오타 탐지, 교집합 타입 추론 같은 다른 체커들이 놓치는 오류를 잡아냅니다.
- Pydantic, Django, pytest, attrs 등 주요 라이브러리를 기본 지원하며, 옵트인 반환 타입 추론, `--fix`를 통한 자동 수정, baseline 기반 점진적 마이그레이션, PEP 723 스크립트 타입 체크까지 실무 도입 장벽을 낮추는 기능들을 갖췄습니다.
- Python typing conformance suite 기준으로 베타 대비 false positive는 224건→14건, false negative는 405건→13건으로 줄어 mypy(190/109)보다 정확도가 크게 개선되었습니다.

## 참고 자료

- [원문 링크](https://astral.sh/blog/ty-1.0)
- via Hacker News (Top)
- engagement: 695

## 관련 노트

- [[2026-12-03|2026-12-03 Dev Digest]]
