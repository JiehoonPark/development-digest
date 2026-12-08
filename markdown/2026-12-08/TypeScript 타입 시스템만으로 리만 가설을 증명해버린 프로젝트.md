---
title: "TypeScript 타입 시스템만으로 리만 가설을 증명해버린 프로젝트"
tags: [dev-digest, tech, typescript]
type: study
tech:
  - typescript
level: ""
created: 2026-12-08
aliases: []
---

> [!info] 원문
> [Building a theorem prover in pure TypeScript Types and proving Riemann with it](https://github.com/FrickHazard/typescript-riemann-hypothesis) · Hacker News (Top)

## 핵심 개념

> [!abstract]
> FrickHazard/typescript-riemann-hypothesis는 순수 TypeScript 타입으로 LEAN 스타일 정리 증명 커널을 구현하고, 이를 이용해 리만 가설 증명을 tsc -b 한 번으로 검증하는 괴짜 프로젝트입니다. 1.5GB로 압축된 증명이 펼치면 16GB가 되고 검증에는 16GB RAM, 30GB 디스크, 며칠의 시간과 300 core-hours가 필요하며 LEAN 대비 약 100배 느립니다. TSC의 재귀 제한 패치, 모듈별 선언 복사, 메모리 초과 시 재시도 등 TypeScript 컴파일러의 한계를 극한까지 우회하는 엔지니어링이 집약되어 있습니다.

## 아티클

# TypeScript 타입 시스템만으로 리만 가설을 "증명"한 미친 프로젝트

리만 가설은 수학에서 가장 유명한 미해결 난제 중 하나입니다. 그런데 이걸 증명하는 데 필요한 도구가 하필 TypeScript의 타입 시스템이라면 어떨까요? [FrickHazard/typescript-riemann-hypothesis](https://github.com/FrickHazard/typescript-riemann-hypothesis)라는 프로젝트는 순수 TypeScript 타입만으로 LEAN 스타일 정리 증명기(theorem prover) 커널을 구현하고, 이를 이용해 리만 가설 증명을 `tsc -b` 한 번으로 검증하는 작업을 실제로 해냈습니다. 아이디어는 [jakeroggenbuck](https://github.com/jakeroggenbuck)이 제안했습니다.

## 프로젝트의 핵심 구조

이 프로젝트는 크게 세 부분으로 구성됩니다.

1. **순수 TypeScript 타입으로 만든 LEAN 스타일 커널**: Calculus of Inductive Construction(CIC) 기반 커널을 타입 레벨에서 구현한 것으로, [nano-lean](https://github.com/leanprover/nano-lean)을 많이 참고했습니다.
2. **리만 가설 증명 전체를 TypeScript 타입으로 export**: 저장소에는 약 1.5GB 분량의 TypeScript 코드로 압축 저장되어 있고, `tsc -b`가 실제로 검사할 수 있도록 펼치면(`npm run inflate`) 약 16GB로 불어납니다.
3. **LEAN 증명을 TypeScript로 변환하는 export 도구**: 이론적으로는 어떤 LEAN 증명이든 TypeScript로 옮길 수 있도록 만들어졌습니다.

리만 가설 증명 자체는 [lsernau/grh-lean](https://github.com/lsernau/grh-lean/tree/72fead102f663d5c7a407964a13dc0cf9d977207)의 더 컴팩트하게 정리된 LEAN 버전을 기반으로 합니다.

## 이걸 가능하게 만든 각종 "핵" 들

TypeScript 컴파일러는 애초에 이런 용도로 설계되지 않았기 때문에, 실제로 동작하게 만들기 위해 다음과 같은 편법이 대거 동원되었습니다.

- LEAN 증명을 더 효율적으로 다시 작성
- 독립적인 TypeScript 프로젝트 단위로 증명을 쪼개고, 각 프로젝트의 `d.ts` 파일을 캐싱
- TSC의 재귀 제한(recursion limit)을 패치
- TypeScript 타입 시스템의 동작 방식에 맞춰 커널을 최적화

저장소 설명을 그대로 빌리면, 이 프로젝트는 "20만 개의 메모리 누수 풍선이 있고, 컴퓨터가 불타기 직전에 그 결과를 캐싱하는 것"과 비슷하다고 합니다.

## 왜 이런 걸 만들었나

제작자의 설명은 명료합니다. "가끔 뜬금없는 충동이 바보 같은 짓을 하게 만든다"는 것이죠. TypeScript 컴파일러는 정리 증명을 위해 설계되지 않았지만, 튜링 완전(Turing complete)하기 때문에 이론적으로는 무엇이든 할 수 있습니다(DOOM을 돌리는 것도 포함해서요). 하지만 할 수 있다고 해서 해야 하는 건 아니라며, 이 프로젝트를 "하지 말아야 할 일의 예시"라고 스스로 규정합니다.

## 실행 환경과 소요 시간

이걸 직접 돌려보려면 상당한 각오가 필요합니다.

- **최소 16GB RAM**, 약 30GB의 여유 디스크 공간 필요
- 시스템에 따라 완료까지 **며칠** 소요
- 마지막 실행 기준 총 **300 core-hours** 소요, 병렬화가 썩 좋지 않아 같은 증명을 LEAN으로 검사할 때보다 약 **100배(2자리수)** 느림

실행 절차는 다음과 같습니다.

```
git clone https://github.com/FrickHazard/typescript-riemann-hypothesis.git
cd typescript-riemann-hypothesis
npm install
npm run inflate # expand the proof into tsc -b projects (proof/build/, ~16 GB of disk, ~12 min)
npm run verify # check them with tsc -b
```

`npm run inflate`는 압축된 증명(`proof/ts`, 1.6GB)을 `proof/build/` 아래 실제 `tsc -b` 프로젝트들로 펼칩니다. 모듈마다 선언(declaration)용 프로젝트 하나, 환경용 프로젝트 하나, 그리고 범위 단위(unit)로 쪼갠 작은 프로젝트들, 마지막으로 모든 선언이 어딘가의 unit에 포함되어 있는지 확인하는 커버 프로젝트가 생성됩니다. 이 단위 구분은 `proof/plan.tsv`에서 읽어오는데, 12GB 힙에 맞춰 범위가 측정되어 있습니다. `tsc` 자체는 TypeScript와 tsconfig 파일만 읽습니다. 이 펼치기 작업은 증분(incremental) 방식이라, 증명이 바뀌면 다시 돌려도 변경된 부분만 재작성됩니다.

`npm run verify`가 실제 검사를 수행합니다. `tools/tsc.sh -b proof/build` 하나만 돌리면 모든 걸 순차적으로(한 번에 한 프로젝트씩) 검사할 수 있는데, 메모리 사용량은 전체의 합이 아니라 **가장 무거운 단일 프로젝트의 메모리**(기본 12GB 힙 기준 최대 약 12.7GB)로 결정됩니다. 다만 순차 실행은 느려서(측정 기준 약 290시간), `npm run verify`는 메모리에 맞춰 같은 프로젝트들을 여러 프로세스로 병렬 실행하는 스케줄러 역할을 합니다. 16GB 메모리 머신에서도 (느리더라도) 끝까지 돌아가도록 설계되었고, 각 프로세스는 자신의 전체 힙 크기로 카운트되며 타임아웃은 없습니다. 메모리 부족으로 실패한 unit은 13GB 힙(16GB 머신에서는 12GB)으로 다시 빌드됩니다(`npm run verify -- --big-heap MB`로 조정 가능). 작업은 재개 가능(resumable)해서, 완료된 프로젝트마다 `.tsbuildinfo`가 남기 때문에 언제든 멈췄다가 다시 이어서 돌릴 수 있습니다. 최종 판정은 `tsc -b proof/build` 한 번의 종료 코드(exit status)로 결정됩니다.

진행 상황은 다음 명령으로 모니터링할 수 있습니다(전체 약 2만 개 프로젝트 - 모듈당 하나 + unit당 하나).

```
while true; do date; find proof/build -name '*.tsbuildinfo' | wc -l; sleep 60; done
```

macOS에서는 `tools/tsc.sh`가 스택 확보를 위해 워커 스레드(`tools/tscw.mjs`)에서 `tsc`를 실행하는데, 바쁜 워커의 출력이 터미널에 늦게, 뭉텅이로, 혹은 끝에서야 나타날 수 있습니다. 하지만 `.tsbuildinfo` 카운트는 항상 최신 상태를 반영합니다.

## 디스크 용량이 이렇게 커지는 이유

저장소에는 `proof/ts`에 1.6GB의 TypeScript(LEAN 모듈당 파일 하나)가 압축된 형태로 들어 있습니다. `npm run inflate`로 펼치면 `proof/build/`가 약 16GB(macOS 측정 기준 14.7GB)로 불어나는데, 이는 **각 모듈이 의존하는 선언들의 사본을 자신만의 복사본으로 갖기 때문**입니다(필요한 부분만요). 이후 `tsc -b`가 결과물을 `proof/build/_out`에 또 한 번 비슷한 크기로 써냅니다. 그래서 약 16GB 메모리뿐 아니라 약 30GB의 여유 디스크도 필요합니다. `proof/build/`는 `proof/ts`에서 누구나 재생성할 수 있으므로 저장소에 커밋되지 않습니다.

이런 복사가 필요한 이유는 `tsc`가 import한 파일을 **전체 다** 로드하기 때문입니다. LEAN 모듈 하나의 선언이 수천 개의 다른 모듈에 걸쳐 있을 수 있는데, 실제로 쓰는 건 그중 일부뿐입니다. 만약 모듈 파일 전체를 import하면 그 전부를 로드하게 되어 12GB 힙을 초과하게 됩니다. 선언 하나당 파일 하나를 만들어 복사 대신 import하는 방식이면 `tsc`의 import 메커니즘이 알아서 필요한 것만 골라내 펼쳐진 트리 크기를 `proof/ts`에 가깝게 유지할 수 있을 것으로 보이지만, 이건 아직 측정되지 않았다고 합니다.

일부 정리(theorem)는 LEAN이 export한 그대로는 12GB 힙으로 감당하기 너무 무겁습니다. 이런 경우 `tools/split.sh`와 `tools/split-targets.tsv`를 이용해 큰 하위 증명을 `THM._split_<i>`라는 보조 정리로 재분할하거나, 같은 명제의 대체 증명으로 바꿔서(`tools/alt`) 재export합니다. 예를 들어 `(N + t + 3)^27`을 전개하면 200만 개의 노드가 생기는데, 이런 ring 연산 단계를 대체하는 식입니다. 명제 자체는 변경되지 않고 커널이 모든 조각을 검사하므로, 잘못된 분할은 검사 실패로만 이어질 뿐입니다.

## 참고 자료와 개발 환경

프로젝트 README는 관련 자료들도 함께 소개합니다.

- TypeScript 타입만으로 WASM을 구현한 저장소: [MichiganTypeScript/typescript-types-only-wasm-runtime](https://github.com/MichiganTypeScript/typescript-types-only-wasm-runtime)
- LEAN 커널 목록과 벤치마크: [leanprover/lean-kernel-arena](https://github.com/leanprover/lean-kernel-arena)
- 정리된 LEAN 증명 커뮤니티 저장소: [leanprover-community/riemann-hypothesis](https://github.com/leanprover-community/riemann-hypothesis/tree/main)
- LEAN MathLib: [leanprover-community/mathlib4](https://github.com/leanprover-community/mathlib4)
- 더 짧고 압축된 증명: [lsernau/grh-lean](https://github.com/lsernau/grh-lean)

개발/기여를 위한 명령어도 제공됩니다.

```
npm install # also patches TypeScript's instantiation limits (docs/scaling.md)
npm run check # kernel tests + real Lean exports, ~3 min
npm run check:slow # heavier exports, ~7 min
```

LEAN export는 `tools/export-lean.sh Init Nat.add_comm` 식으로 수행하며, 자세한 내용은 `exports/README.md`에 정리되어 있습니다. 증명 검사를 더 빠르게 만드는 데 기여하고 싶다면 `CONTRIBUTING.md`에서 설정법, 증명 일부분 검사법, A/B 타이밍·프로파일링, 각종 레시피, 파일 구조 맵, 열려 있는 아이디어들을 확인할 수 있습니다.

## 정리

이 프로젝트는 실용적 가치보다는 "할 수 있다는 걸 증명하는" 데 방점이 찍힌 작업입니다. TypeScript의 타입 시스템이 튜링 완전하다는 사실을 극한까지 밀어붙여, LEAN 스타일의 정리 증명 커널을 타입 레벨에서 구현하고 리만 가설 증명(엄밀히는 lsernau/grh-lean의 컴팩트 버전)을 `tsc -b` 검사로 통과시킨 사례입니다.

- 1.5GB로 압축된 증명이 펼치면 16GB, 결과물까지 포함하면 약 30GB의 디스크를 필요로 하며, 16GB RAM과 며칠의 시간, 300 core-hours가 투입됩니다. 같은 검증을 LEAN으로 하면 약 100배 빠릅니다.
- `tsc`가 import한 파일을 전체 로드하는 특성 때문에 모듈별로 필요한 선언만 복사해 독립 프로젝트로 쪼개는 식의 엔지니어링이 핵심 트릭입니다.
- TSC의 재귀 제한 패치, instantiation 제한 패치, 메모리 부족 시 재빌드하는 재시도 로직 등 실무에서 보기 힘든 수준의 컴파일러 한계 우회 기법들이 집약되어 있습니다.
- 프론트엔드 개발자 입장에서는 당장 써먹을 기술이라기보다는, TypeScript 타입 시스템의 표현력과 한계(그리고 `tsc`의 메모리/성능 특성)를 극단적으로 체험해볼 수 있는 흥미로운 레퍼런스로 볼 만합니다. 타입 레벨 프로그래밍이 어디까지 갈 수 있는지 궁금하다면 코드와 커밋 히스토리를 직접 들여다보는 것도 재미있을 것입니다.

## 참고 자료

- [원문 링크](https://github.com/FrickHazard/typescript-riemann-hypothesis)
- via Hacker News (Top)
- engagement: 70

## 관련 노트

- [[2026-12-08|2026-12-08 Dev Digest]]
